using System.Runtime.Versioning;
using System.Text.Json;
using Microsoft.Win32;

namespace Launcher.Core;

/// <summary>
/// The app got a new name: what a version under a former name left on this PC moves to where this one looks for it.
/// The former names are in brand/brand.json and nowhere else.
/// </summary>
public static class Former
{
    /// <summary>What the folders, registry entries and locks were called.</summary>
    public static IReadOnlyList<string> Names { get; } = [.. Brand.FormerData, .. Brand.FormerNames];

    /// <summary>Is a version under a former name running? It must not lose its folder, and both would react to the same keys.</summary>
    public static bool IsRunning()
    {
        foreach (var n in Names)
        {
            if (!OperatingSystem.IsWindows() || !Mutex.TryOpenExisting($@"Local\{n}.instance", out var m)) continue;
            m.Dispose();
            return true;
        }
        return false;
    }

    /// <summary>Call before the normal config folder is opened. Throws rather than let anybody start with an empty menu.</summary>
    public static void MoveIn()
    {
        static string Of(Environment.SpecialFolder f) => Environment.GetFolderPath(f);
        MoveIn(Of(Environment.SpecialFolder.ApplicationData), Of(Environment.SpecialFolder.MyDocuments), Brand.Name, Names, IsRunning);
    }

    public static void MoveIn(string appData, string documents, string name, IEnumerable<string> former, Func<bool> running)
    {
        var to = Path.Combine(appData, name);
        if (former.Select(n => Path.Combine(appData, n)).FirstOrDefault(d => File.Exists(Path.Combine(d, "config.json"))) is { } from && !File.Exists(Path.Combine(to, "config.json")))
        {
            if (running()) throw new LauncherException("an older version of this app is still running; quit it from its icon near the clock, then try again");
            try { Move(from, to); Repoint(to, from); }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                throw new LauncherException($"your menu could not be moved from {from} to {to}: {e.Message}. Nothing is lost; close programs that use that folder and try again");
            }
        }
        foreach (var n in former)
        {
            var old = Path.Combine(documents, n, "config-backups");
            if (!Directory.Exists(old)) continue;
            try
            {
                Move(old, Path.Combine(documents, name, "config-backups"));
                if (!Directory.EnumerateFileSystemEntries(Path.Combine(documents, n)).Any()) Directory.Delete(Path.Combine(documents, n));
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException) { /* the menu is there; the next start tries again */ }
        }
    }

    /// <summary>Move a folder; where the new place already has a file of that name, that one stays and the old one too.</summary>
    private static void Move(string from, string to)
    {
        if (!Directory.Exists(to))
        {
            Directory.CreateDirectory(Path.GetDirectoryName(to)!);
            try { Directory.Move(from, to); return; }
            catch (IOException) { /* in use, or on another drive: file by file */ }
        }
        Directory.CreateDirectory(to);
        // config.json goes last: as long as it is at the old place, an interrupted move is simply done again
        foreach (var f in Directory.EnumerateFiles(from).OrderBy(f => Path.GetFileName(f) == "config.json").ToList())
            if (!File.Exists(Path.Combine(to, Path.GetFileName(f)))) File.Move(f, Path.Combine(to, Path.GetFileName(f)));
        foreach (var d in Directory.EnumerateDirectories(from).ToList()) Move(d, Path.Combine(to, Path.GetFileName(d)));
        if (!Directory.EnumerateFileSystemEntries(from).Any()) Directory.Delete(from);
    }

    /// <summary>An item may point at a file in the folder itself, such as a picture.</summary>
    private static void Repoint(string folder, string old)
    {
        var file = Path.Combine(folder, "config.json");
        static string Json(string s) => JsonSerializer.Serialize(s, new JsonSerializerOptions { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping })[1..^1];
        var text = File.ReadAllText(file);
        var now = text.Replace(Json(old), Json(folder), StringComparison.OrdinalIgnoreCase).Replace(old.Replace('\\', '/'), folder.Replace('\\', '/'), StringComparison.OrdinalIgnoreCase);
        if (now != text) File.WriteAllText(file, now);
    }

    /// <summary>"Start with Windows" and the folder on PATH, as a former version noted them.</summary>
    [SupportedOSPlatform("windows")]
    public static void AdoptRegistry(string appExe)
    {
        using var run = Registry.CurrentUser.OpenSubKey(Autostart.RunKey, writable: true);
        using var software = Registry.CurrentUser.OpenSubKey("Software", writable: true);
        if (run is not null && software is not null) AdoptRegistry(run, software, appExe, Brand.Name, Brand.FormerNames, Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs"));
    }

    [SupportedOSPlatform("windows")]
    public static void AdoptRegistry(RegistryKey run, RegistryKey software, string appExe, string name, IReadOnlyList<string> former, string programs)
    {
        var folder = Path.GetDirectoryName(appExe)!;
        foreach (var n in former)
        {
            // the entry is ours if it starts something in this folder, or in the folder the installer used under that name
            if (run.GetValue(n) is string entry && (Inside(entry, folder) || Inside(entry, Path.Combine(programs, n))))
            {
                run.SetValue(name, Autostart.Entry(appExe));
                run.DeleteValue(n);
            }
            using var old = software.OpenSubKey(n);
            if (old?.GetValue(CliOnPath.RememberedValue) is not string path) continue;
            using (var now = software.CreateSubKey(name, writable: true)) if (now.GetValue(CliOnPath.RememberedValue) is null) now.SetValue(CliOnPath.RememberedValue, path);
            software.DeleteSubKeyTree(n, throwOnMissingSubKey: false);
        }
        static bool Inside(string entry, string dir) => entry.Trim().TrimStart('"').StartsWith(dir + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase);
    }
}
