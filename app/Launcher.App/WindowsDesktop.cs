using Launcher.Core;
using Launcher.Web;

namespace Launcher.App;

/// <summary>The real <see cref="IDesktop"/>: everything the MVC backend asks of the machine happens here, on the UI thread.</summary>
internal sealed class WindowsDesktop(
    Control ui,
    ConfigStore store,
    Func<TriggerService> triggers,
    Func<OverlayController> overlay,
    Func<SettingsController> settings,
    Action<string> say,
    Action restart,
    Action quit) : IDesktop
{
    public Task ApplyTriggerAsync(Config config) => OnUi(() => triggers().Apply(config));

    public Task RunAsync(Prepared action) => Task.Run(() => ActionRunner.Run(action));

    public Task OpenSettingsAsync() => OnUi(() => { overlay().Close(publish: false); settings().Open(); });

    public Task CloseStuckAsync() => OnUi(() => _ = StuckPrograms.AskAsync(say));

    private readonly Typist _typist = new(ui, () => overlay().Before);

    public Task TypeAsync(Prepared what)
    {
        _ = Task.Run(async () =>
        {
            try
            {
                if (what is KeysPrepared k) await _typist.KeysAsync(k.Keys);
                else if (what is PastePrepared p) await _typist.PasteAsync(p.Text, p.Images);
            }
            catch (LauncherException e) { ui.BeginInvoke(() => say($"{(what is KeysPrepared ? "The keys were not pressed" : "Nothing was pasted")}: {e.Message}.")); }
        });
        return Task.CompletedTask;
    }

    public Task RunSeveralAsync(SeveralPrepared all)
    {
        _ = Task.Run(async () =>
        {
            var failed = await ActionRunner.RunAllAsync(all);
            if (failed.Count == 0) return;
            var text = (failed.Count == all.Steps.Count ? "Nothing opened. " : $"{failed.Count} of {all.Steps.Count} did not open. ") + string.Join(" ", failed.Select(f => $"{f.Label}: {f.Problem}."));
            ui.BeginInvoke(() => say(text.Length > 240 ? text[..239] + "…" : text));
        });
        return Task.CompletedTask;
    }

    public Task CloseOverlayAsync() => OnUi(() => overlay().Close(publish: false)); // the API layer publishes menu:close

    public Task OverlayReadyAsync() => OnUi(() => overlay().Reveal());

    public Task OverlayListeningAsync() => OnUi(() => overlay().Listening());

    public Task WarpCursorAsync(double x, double y) => OnUi(() => overlay().Warp(x, y));

    public Task OpenConfigDirAsync() => Task.Run(() => ActionRunner.Run(new OpenPrepared(store.Dir)));

    public Task<IReadOnlyList<OpenProgram>> OpenProgramsAsync() => Task.Run<IReadOnlyList<OpenProgram>>(FrontProgram.All);
    public Task<IReadOnlyList<InstalledApp>> InstalledAppsAsync() => InstalledApps.ListAsync();

    public Task<IReadOnlyList<string>> DefaultAppsAsync() => InstalledApps.DefaultsAsync();

    public Task<byte[]?> AppIconAsync(string path) => InstalledApps.IconAsync(path);

    public Task<bool> GetAutostartAsync() => Task.Run(() => Autostart.IsEnabled(Environment.ProcessPath!));

    public Task SetAutostartAsync(bool enabled) => Task.Run(() => Autostart.Set(Environment.ProcessPath!, enabled));

    public Task OpenMenuAsync() => OnUi(() => overlay().Open());

    public Task RestartAsync() => OnUi(restart);

    public Task QuitAsync() => OnUi(quit);

    public Task<string?> PickFileAsync(string? title, IReadOnlyList<string>? extensions)
    {
        var tcs = new TaskCompletionSource<string?>();
        ui.BeginInvoke(() =>
        {
            try
            {
                using var dlg = new OpenFileDialog { Title = title ?? "Choose a file", CheckFileExists = true };
                if (extensions is { Count: > 0 })
                    dlg.Filter = $"{string.Join(", ", extensions.Select(e => "*." + e))}|{string.Join(";", extensions.Select(e => "*." + e))}|All files|*.*";
                var owner = settings().Form;
                var result = owner is { IsDisposed: false } ? dlg.ShowDialog(owner) : dlg.ShowDialog();
                tcs.SetResult(result == DialogResult.OK ? dlg.FileName : null);
            }
            catch (Exception e) { tcs.SetException(e); }
        });
        return tcs.Task;
    }

    public Task<IReadOnlyList<string>> PickFoldersAsync(string title)
    {
        var tcs = new TaskCompletionSource<IReadOnlyList<string>>();
        ui.BeginInvoke(() =>
        {
            try
            {
                using var dlg = new FolderBrowserDialog { Description = title, UseDescriptionForTitle = true, ShowNewFolderButton = false, Multiselect = true };
                var owner = settings().Form;
                var result = owner is { IsDisposed: false } ? dlg.ShowDialog(owner) : dlg.ShowDialog();
                tcs.SetResult(result == DialogResult.OK ? dlg.SelectedPaths : []);
            }
            catch (Exception e) { tcs.SetException(e); }
        });
        return tcs.Task;
    }

    private Task OnUi(Action work)
    {
        var tcs = new TaskCompletionSource();
        ui.BeginInvoke(() =>
        {
            try { work(); tcs.SetResult(); }
            catch (Exception e) { tcs.SetException(e); }
        });
        return tcs.Task;
    }
}
