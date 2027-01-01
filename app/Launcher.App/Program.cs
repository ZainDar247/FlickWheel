using Launcher.Core;

namespace Launcher.App;

internal static class Program
{
    public const string RestartFlag = "--restart";
    /// <summary>Passed by the installer when it starts the app again after an update.</summary>
    private const string UpdatedFlag = "--updated";

    [STAThread]
    private static void Main(string[] args)
    {
        // started by Windows at sign-in: stay quietly in the tray (no Settings window, no first-run popup)
        var background = args.Contains(Autostart.BackgroundFlag, StringComparer.OrdinalIgnoreCase);

        ApplicationConfiguration.Initialize(); // PerMonitorV2 DPI, visual styles

        var (dir, backups) = AppPaths.Resolve();

        // a restart waits for the old instance to finish quitting instead of mistaking it for "already running"
        var restarting = args.Contains(RestartFlag, StringComparer.OrdinalIgnoreCase);
        var mutex = new Mutex(true, AppPaths.InstanceMutex(dir), out var first);
        for (var i = 0; restarting && !first && i < 100; i++)
        {
            mutex.Dispose();
            Thread.Sleep(100);
            mutex = new Mutex(true, AppPaths.InstanceMutex(dir), out first);
        }
        using var _ = mutex;
        using var showSignal = new EventWaitHandle(false, EventResetMode.AutoReset, AppPaths.ShowEvent(dir));
        if (!first)
        {
            if (!background) showSignal.Set(); // already running: just bring up its settings
            return;
        }

        try { Former.AdoptRegistry(Environment.ProcessPath!); }
        catch (Exception e) when (e is UnauthorizedAccessException or System.Security.SecurityException or IOException) { /* Settings shows it as off */ }

        if (!WebView2Runtime.Ensure()) return;

        ConfigStore store;
        try { if (backups is not null) Former.MoveIn(); store = ConfigStore.Open(dir, backups); }
        catch (Exception e)
        {
            MessageBox.Show($"Could not open the config folder:\n{dir}\n\n{e.Message}", Brand.Name, MessageBoxButtons.OK, MessageBoxIcon.Error);
            return;
        }

        Application.Run(new TrayContext(store, showSignal, background, args.Contains(UpdatedFlag, StringComparer.OrdinalIgnoreCase)));
    }
}
