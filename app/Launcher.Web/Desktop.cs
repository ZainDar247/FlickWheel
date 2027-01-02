using Launcher.Core;

namespace Launcher.Web;

/// <summary>An app from the Start menu. <paramref name="Path"/> is Windows' own name for it (shell:AppsFolder\...), which stays the same when the app is updated.</summary>
public sealed record InstalledApp(string Name, string Path)
{
    public const string Folder = @"shell:AppsFolder\";
}

/// <summary>A program with a window open, and the name of its file, such as "EXCEL.EXE".</summary>
public sealed record OpenProgram(string Name, string File);

/// <summary>
/// Everything the web layer needs from the machine it runs on. The Windows shell implements it
/// for real; the cross-platform dev host fakes it, which is what lets the MVC backend and the
/// React UI be exercised (and tested) without Windows.
/// </summary>
public interface IDesktop
{
    /// <summary>Register the trigger described by <paramref name="config"/>. Throws <see cref="LauncherException"/> if it can't be registered.</summary>
    Task ApplyTriggerAsync(Config config);

    /// <summary>Execute a resolved action (anything except Settings and "close a stuck program", which have their own methods).</summary>
    Task RunAsync(Prepared action);

    Task OpenSettingsAsync();

    /// <summary>Look for programs that stopped responding and ask whether to close them. Doesn't wait for the answers.</summary>
    Task CloseStuckAsync();

    /// <summary>Press keys or paste (<see cref="KeysPrepared"/>, <see cref="PastePrepared"/> with full paths) in the program the user came from. Doesn't wait; tells the user if it went wrong.</summary>
    Task TypeAsync(Prepared what);

    /// <summary>Open several things, and tell the user about those that did not open. Doesn't wait for them.</summary>
    Task RunSeveralAsync(SeveralPrepared all);
    Task CloseOverlayAsync();

    /// <summary>The overlay page has drawn its first frame: reveal the window.</summary>
    Task OverlayReadyAsync();

    /// <summary>The overlay page has loaded and hears the events from now on.</summary>
    Task OverlayListeningAsync() => Task.CompletedTask;

    /// <summary>Move the pointer; coordinates are CSS px inside the overlay.</summary>
    Task WarpCursorAsync(double x, double y);

    Task<string?> PickFileAsync(string? title, IReadOnlyList<string>? extensions);
    /// <summary>The user picks one or more folders; empty if they changed their mind.</summary>
    Task<IReadOnlyList<string>> PickFoldersAsync(string title) => Task.FromResult<IReadOnlyList<string>>([]);
    Task OpenConfigDirAsync();

    Task<IReadOnlyList<OpenProgram>> OpenProgramsAsync() => Task.FromResult<IReadOnlyList<OpenProgram>>([]);

    /// <summary>Everything in the Start menu, by name.</summary>
    Task<IReadOnlyList<InstalledApp>> InstalledAppsAsync() => Task.FromResult<IReadOnlyList<InstalledApp>>([]);
    /// <summary>The paths of the apps that open web pages and write mail on this PC, as in <see cref="InstalledAppsAsync"/>.</summary>
    Task<IReadOnlyList<string>> DefaultAppsAsync() => Task.FromResult<IReadOnlyList<string>>([]);
    /// <summary>The app's own icon as a PNG, or null if it has none.</summary>
    Task<byte[]?> AppIconAsync(string path) => Task.FromResult<byte[]?>(null);

    /// <summary>Is the app registered to start (silently, in the tray) when the user signs in?</summary>
    Task<bool> GetAutostartAsync();
    Task SetAutostartAsync(bool enabled);

    /// <summary>Open the ring at the cursor, as if the trigger had been used.</summary>
    Task OpenMenuAsync();
    /// <summary>Quit and start a fresh copy silently in the tray.</summary>
    Task RestartAsync();
    Task QuitAsync();
}
