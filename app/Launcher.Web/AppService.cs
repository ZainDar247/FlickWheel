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
            _practice = null;
            _setUp = true;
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
        else if (prepared is CloseStuckPrepared)
        {
            await CloseOverlayAsync(); // the question must not open behind the ring
            await desktop.CloseStuckAsync();
            return;
        }
        else if (prepared is KeysPrepared or PastePrepared)
        {
            if (prepared is PastePrepared p)
            {
                prepared = p with { Images = [.. p.Images.Select(f => ImageLoader.Resolve(f, store.Dir))] };
                if (((PastePrepared)prepared).Images.FirstOrDefault(f => !File.Exists(f)) is { } gone) throw new LauncherException($"the picture is gone: {gone}");
            }
            if (linger > TimeSpan.Zero) await Task.Delay(linger);
            await CloseOverlayAsync(); // the program behind it gets the keyboard back
            await desktop.TypeAsync(prepared);
            return;
        }
        else if (prepared is SeveralPrepared several)
        {
            if (linger > TimeSpan.Zero) await Task.Delay(linger);
            await CloseOverlayAsync(); // it takes a moment, and the ring must not be in the way
            await desktop.RunSeveralAsync(several);
            return;
        }
        else
        {
            await desktop.RunAsync(prepared);
            if (linger > TimeSpan.Zero) await Task.Delay(linger);
        }
        await CloseOverlayAsync();
    }

    // ---------------- first-time setup ----------------
    private volatile bool _setUp;
    private volatile string? _practice;

    /// <summary>Somebody who never had a menu, and hasn't saved or skipped yet. Whoever updates has one, so they never get here.</summary>
    public bool NeedsSetup => store.FirstRun && !_setUp;
    public void SkipSetup() => _setUp = true;

    /// <summary>The menu being put together in the setup, for the ring to show. Nothing is saved and nothing really opens.</summary>
    public string? Practice => _practice;

    public async Task PracticeAsync(string json)
    {
        if (!NeedsSetup) throw new LauncherException("the setup is already done");
        await _saving.WaitAsync();
        try
        {
            var config = ConfigParser.Parse(json);
            try { await desktop.ApplyTriggerAsync(config); }
            catch (LauncherException) { await desktop.ApplyTriggerAsync(store.Current); throw; }
            _practice = json;
        }
        finally { _saving.Release(); }
        bus.Publish("practice:changed");
    }

    /// <summary>The setup went to another step or was closed: the real menu and triggers again.</summary>
    public async Task EndPracticeAsync()
    {
        await _saving.WaitAsync();
        try
        {
            if (_practice is null) return;
            _practice = null;
            await desktop.ApplyTriggerAsync(store.Current);
        }
        finally { _saving.Release(); }
        bus.Publish("practice:changed");
    }

    /// <summary>An item was chosen while practising: say which, open nothing.</summary>
    public async Task PretendAsync(string id, TimeSpan linger)
    {
        var node = _practice is { } json ? ConfigParser.Parse(json).FindNode(id) : null;
        await Task.Delay(linger);
        await CloseOverlayAsync();
        if (node is not null) bus.Publish("practice:chosen", new { label = node.Label ?? node.Id });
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
