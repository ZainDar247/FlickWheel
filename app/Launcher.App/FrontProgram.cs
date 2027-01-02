using System.Diagnostics;
using System.Runtime.InteropServices;
using Launcher.Web;

namespace Launcher.App;

/// <summary>Which program a window belongs to, so that the ring can show what goes with it.</summary>
internal static class FrontProgram
{
    /// <summary>The file name of the window's program, such as "EXCEL.EXE"; null if Windows doesn't tell.</summary>
    public static string? FileOf(nint window) => PathOf(window) is { } p ? Path.GetFileName(p) : null;

    /// <summary>The programs that have a window open now, by name.</summary>
    public static List<OpenProgram> All()
    {
        var found = new Dictionary<string, OpenProgram>(StringComparer.OrdinalIgnoreCase);
        EnumWindows((h, _) =>
        {
            // what Alt+Tab shows: visible, with a title, no small helper window, not parked out of sight by Windows
            if (!IsWindowVisible(h) || GetWindowTextLength(h) == 0 || GetWindow(h, 4) != 0 || (GetWindowLong(h, -20) & 0x80) != 0) return true;
            if (DwmGetWindowAttribute(h, 14, out var cloaked, 4) == 0 && cloaked != 0) return true;
            if (PathOf(h) is { } path && !path.Equals(Environment.ProcessPath, StringComparison.OrdinalIgnoreCase)) found.TryAdd(Path.GetFileName(path), new OpenProgram(NameOf(path), Path.GetFileName(path)));
            return true;
        }, 0);
        return [.. found.Values.OrderBy(p => p.Name, StringComparer.CurrentCultureIgnoreCase)];
    }

    private static string NameOf(string path)
    {
        if (Path.GetFileName(path).Equals("explorer.exe", StringComparison.OrdinalIgnoreCase)) return "File Explorer";
        try { if (FileVersionInfo.GetVersionInfo(path).FileDescription is { } d && !string.IsNullOrWhiteSpace(d)) return d.Trim(); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { /* its file name will do */ }
        return Path.GetFileNameWithoutExtension(path);
    }

    private static string? PathOf(nint window)
    {
        _ = Native.GetWindowThreadProcessId(window, out var pid);
        var path = ByPid(pid);
        if (path is null || !path.EndsWith(@"\ApplicationFrameHost.exe", StringComparison.OrdinalIgnoreCase)) return path;
        // apps such as Calculator live in a frame of Windows; the window inside it is their own
        string? inside = null;
        EnumChildWindows(window, (c, l) => { _ = Native.GetWindowThreadProcessId(c, out var p); if (p != pid) inside = ByPid(p); return inside is null; }, 0);
        return inside ?? path;
    }

    private static string? ByPid(uint pid)
    {
        var p = OpenProcess(0x1000 /* only its name; also allowed for programs that run as administrator */, false, pid);
        if (p == 0) return null;
        try { var text = new char[1024]; var n = text.Length; return QueryFullProcessImageName(p, 0, text, ref n) ? new string(text, 0, n) : null; }
        finally { CloseHandle(p); }
    }

    private delegate bool Each(nint h, nint l);
    [DllImport("user32.dll")] private static extern bool EnumWindows(Each f, nint l);
    [DllImport("user32.dll")] private static extern bool EnumChildWindows(nint h, Each f, nint l);
    [DllImport("user32.dll")] private static extern bool IsWindowVisible(nint h);
    [DllImport("user32.dll", EntryPoint = "GetWindowTextLengthW")] private static extern int GetWindowTextLength(nint h);
    [DllImport("user32.dll")] private static extern nint GetWindow(nint h, uint what);
    [DllImport("user32.dll", EntryPoint = "GetWindowLongW")] private static extern int GetWindowLong(nint h, int what);
    [DllImport("dwmapi.dll")] private static extern int DwmGetWindowAttribute(nint h, int what, out int value, int size);
    [DllImport("kernel32.dll")] private static extern nint OpenProcess(uint access, bool inherit, uint pid);
    [DllImport("kernel32.dll")] private static extern bool CloseHandle(nint h);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, EntryPoint = "QueryFullProcessImageNameW")] private static extern bool QueryFullProcessImageName(nint p, uint flags, [Out] char[] text, ref int size);
}
