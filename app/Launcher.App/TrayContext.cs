using Launcher.Core;
using Launcher.Web;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace Launcher.App;

/// <summary>Owns the whole app: the MVC backend, the hooks, the overlay, the settings window and the tray icon.</summary>
internal sealed class TrayContext : ApplicationContext
{
    private readonly ConfigStore _store;
    private readonly Control _ui = new();
    private readonly NotifyIcon _tray;
    private readonly WebApplication _web;
    private readonly string _token = LauncherWebOptions.NewToken();
    private readonly OverlayController _overlay;
    private readonly SettingsController _settings;
    private readonly TriggerService _triggers;
    private readonly RegisteredWaitHandle _showWait;

    private readonly UpdateService _updates;
    private readonly ToolStripMenuItem _updateItem = new("Check for updates");
    private string? _announced;
    private Action? _balloonClick;

    private readonly bool _background;

    public TrayContext(ConfigStore store, EventWaitHandle showSignal, bool background, bool updated)
    {
        _store = store;
        _background = background;
        _ = _ui.Handle; // a hidden control gives us a UI-thread dispatcher

        using var iconStream = typeof(TrayContext).Assembly.GetManifestResourceStream("icon.ico")!;
        var icon = new Icon(iconStream);

        // forward references: the desktop needs the services that need the web app that needs the desktop
        OverlayController? overlay = null; SettingsController? settings = null; TriggerService? triggers = null;
        var desktop = new WindowsDesktop(_ui, store, () => triggers!, () => overlay!, () => settings!, text => Balloon(text), HardRefresh, ExitThread);

        _web = LauncherWeb.Create(new LauncherWebOptions(store, desktop, _token, Path.Combine(AppContext.BaseDirectory, "wwwroot")));
        _web.Start();
        string Url(string page) => LauncherWeb.PageUrl(_web, page, _token);

        overlay = _overlay = new OverlayController(_web.Services.GetRequiredService<EventBus>(), () => Url("overlay"), () => _store.Current.Behavior.SaveMemory, () => triggers?.Held == true,
            e => Balloon($"The ring could not start: {e.Message}", ToolTipIcon.Warning));
        settings = _settings = new SettingsController(() => Url("settings"), icon, text => Balloon(text, ToolTipIcon.Warning),
            closed: () => _ = _web.Services.GetRequiredService<AppService>().EndPracticeAsync());
        triggers = _triggers = new TriggerService(_ui, () => _overlay.Visible, _overlay.Toggle, _overlay.Open, _overlay.LetGo);

        _updates = _web.Services.GetRequiredService<UpdateService>();

        _tray = new NotifyIcon
        {
            Icon = icon,
            Text = Brand.Name,
            Visible = true,
            ContextMenuStrip = BuildMenu(),
        };
        _tray.DoubleClick += (_, _) => _settings.Open();

        _tray.BalloonTipClicked += (_, _) => _balloonClick?.Invoke();
        _updates.Changed += s => { if (_ui.IsHandleCreated) _ui.BeginInvoke(() => ShowUpdate(s)); };
        if (updated) Balloon($"Updated to version {_updates.State.Current}.");

        // a second launch just asks the running instance to show its settings
        _showWait = ThreadPool.RegisterWaitForSingleObject(showSignal, (_, _) => _ui.BeginInvoke(_settings.Open), null, Timeout.Infinite, false);

        // launched by hand: show Settings right away, don't make the user wait for the menu window to warm up
        if (!_background) _settings.Open();

        _ = StartAsync();
        _ = Task.Run(WebHosting.RemoveOldCache);
        _ = Task.Run(PutCliOnPath); // telling the other windows can take a moment: never hold up the start
    }

    /// <summary>Makes the command line work in any new terminal. A convenience: if it fails, the app itself is unaffected.</summary>
    private void PutCliOnPath()
    {
        try
        {
            if (!AppPaths.IsDefault(_store.Dir)) return; // a second copy on its own config folder doesn't take over the command
            if (!File.Exists(Path.Combine(AppContext.BaseDirectory, Brand.CommandExe)) || !CliOnPath.Register(AppContext.BaseDirectory)) return;
            _ui.BeginInvoke(() => Balloon($"The {Brand.Command} command is ready: open a new terminal and type \"{Brand.Command} help\"."));
        }
        catch (Exception e) when (e is UnauthorizedAccessException or System.Security.SecurityException or IOException or InvalidOperationException) { /* the guide explains how to add it by hand */ }
    }

    private async Task StartAsync()
    {
        try
        {
            await _overlay.ReadyAsync();
        }
        catch (Exception e)
        {
            MessageBox.Show($"The menu window could not start.\n\n{e.Message}\n\n{WebHosting.RuntimeHelp}", Brand.Name, MessageBoxButtons.OK, MessageBoxIcon.Error);
            ExitThread();
            return;
        }

        try
        {
            _triggers.Apply(_store.Current);
        }
        catch (LauncherException e)
        {
            // e.g. the shortcut is invalid or the hook couldn't be installed: let the user fix it in Settings
            Balloon($"The trigger isn't active: {e.Message}", ToolTipIcon.Warning);
            if (!_background) _settings.Open();
        }
    }

    private void Balloon(string text, ToolTipIcon icon = ToolTipIcon.Info, Action? click = null)
    {
        _balloonClick = click;
        _tray.ShowBalloonTip(6000, Brand.Name, text, icon);
    }

    private void ShowUpdate(UpdateState s)
    {
        _updateItem.Enabled = !s.Installing;
        _updateItem.Text = s.Installing ? $"Updating... {s.Percent}%" : s.Available is not null && s.Installed ? $"Update to {s.Available}" : "Check for updates";
        // say it once per version; after that the tray menu and Settings show it
        if (s.Available is null || !s.Installed || s.Available == _announced) return;
        _announced = s.Available;
        Balloon($"Version {s.Available} is available. Click here to update; your menu is kept.", click: () => _ = UpdateAsync());
    }

    /// <summary>The tray's one entry: installs the version that was found, or looks for one.</summary>
    private async Task UpdateAsync()
    {
        try
        {
            if (_updates.State.Installing) return;
            if (_updates.State is { Available: not null, Installed: true })
            {
                // Settings has the same button and warns about unsaved edits, so don't close it behind the user's back
                if (_settings.Form is { IsDisposed: false, Visible: true }) { _settings.Open(); return; }
                await _updates.InstallAsync();
                return;
            }
            var s = await _updates.CheckAsync();
            if (s.Available is null) Balloon($"You have the newest version ({s.Current}).");
            else if (!s.Installed) Balloon($"Version {s.Available} is available. This copy was built from the source code: get the newer source and run start.cmd.");
        }
        catch (LauncherException e) { Balloon(e.Message, ToolTipIcon.Warning); }
    }

    private ContextMenuStrip BuildMenu()
    {
        var menu = new ContextMenuStrip();
        menu.Items.Add("Settings", null, (_, _) => _settings.Open());
        menu.Items.Add("Open config folder", null, (_, _) => ActionRunner.Run(new OpenPrepared(_store.Dir)));
        var startup = new ToolStripMenuItem("Start with Windows") { CheckOnClick = false };
        startup.Click += (_, _) =>
        {
            try { Autostart.Set(Environment.ProcessPath!, !Autostart.IsEnabled(Environment.ProcessPath!)); }
            catch (Exception e) when (e is UnauthorizedAccessException or System.Security.SecurityException or IOException)
            {
                Balloon($"Couldn't change the startup setting: {e.Message}", ToolTipIcon.Warning);
            }
        };
        menu.Opening += (_, _) => startup.Checked = Autostart.IsEnabled(Environment.ProcessPath!); // may have been changed from Settings
        menu.Items.Add(startup);
        _updateItem.Click += (_, _) => _ = UpdateAsync();
        menu.Items.Add(_updateItem);
        menu.Items.Add("Hard refresh (restart)", null, (_, _) => HardRefresh());
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("Quit", null, (_, _) => ExitThread());
        return menu;
    }

    /// <summary>Quit and start a fresh copy (silently, in the tray): reloads the config, the menu and Settings windows from scratch.</summary>
    private void HardRefresh()
    {
        try
        {
            System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(Environment.ProcessPath!, $"{Autostart.BackgroundFlag} {Program.RestartFlag}") { UseShellExecute = false });
        }
        catch (Exception e)
        {
            Balloon($"Couldn't restart: {e.Message}", ToolTipIcon.Warning);
            return;
        }
        ExitThread();
    }

    protected override void ExitThreadCore()
    {
        _showWait.Unregister(null);
        _triggers.Dispose();
        _tray.Visible = false;
        _tray.Dispose();
        try { _web.StopAsync().Wait(TimeSpan.FromSeconds(2)); } catch (Exception) { /* exiting anyway */ }
        base.ExitThreadCore();
    }
}
