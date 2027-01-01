using Launcher.Core;

namespace Launcher.Web;

/// <summary>The operations shared by the Settings window (HTTP API) and the CLI (control pipe), so both behave the same.</summary>
public sealed class AppService(ConfigStore store, IDesktop desktop, EventBus bus)
{
    private readonly SemaphoreSlim _saving = new(1, 1);

    /// <summary>Validate, register the new trigger, then persist. If the trigger can't be registered the old one stays and nothing is saved.</summary>
    public async Task SaveAsync(string json)
    {
        await _saving.WaitAsync();
        try
        {
            var next = ConfigParser.Parse(json);
            var previous = store.Current;
            try { await desktop.ApplyTriggerAsync(next); }
            catch (LauncherException)
            {
                try { await desktop.ApplyTriggerAsync(previous); } catch (LauncherException) { /* keep going: report the original error */ }
                throw;
            }
            store.Save(json);
        }
        finally { _saving.Release(); }
        bus.Publish("config:changed");
    }

    /// <summary>Run a menu item by id. The action always comes from the app's own copy of the config, never from the caller.</summary>
    /// <param name="linger">How long the menu stays visible once the item has started, so it can show what was chosen.</param>
    public async Task RunAsync(string id, TimeSpan linger = default)
    {
        var node = store.Current.FindNode(id) ?? throw new LauncherException($"unknown menu item `{id}`");
        var action = node.Action ?? throw new LauncherException("this item has no action yet");
        var prepared = ActionPreparer.Prepare(action, store.EnvLookup());

        if (prepared is SettingsPrepared) await desktop.OpenSettingsAsync();
        else
        {
            await desktop.RunAsync(prepared);
            if (linger > TimeSpan.Zero) await Task.Delay(linger);
        }
        await CloseOverlayAsync();
    }

    private string? _guide;

    /// <summary>Open Settings with a how-to guide on top. The page may still be loading, so it picks the guide up itself.</summary>
    public async Task OpenGuideAsync(string id)
    {
        Interlocked.Exchange(ref _guide, id);
        await desktop.OpenSettingsAsync();
        bus.Publish("guide:open");
    }

    /// <summary>The guide that was asked for, once.</summary>
    public string? TakeGuide() => Interlocked.Exchange(ref _guide, null);

    /// <summary>Hide the window (desktop) and tell the page to reset (event).</summary>
    public async Task CloseOverlayAsync()
    {
        await desktop.CloseOverlayAsync();
        bus.Publish("menu:close");
    }
}
