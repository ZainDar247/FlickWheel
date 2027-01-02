using System.Text.RegularExpressions;
using Microsoft.Win32;

namespace Launcher.Core;

/// <summary>
/// Many programs live in a folder with their version in its name ("DataGrip 2026.1", "Slack_4.53.304.0_x64__..."), so an
/// update takes the file away from under the menu item. This finds the same file in the folder of the version that is there now.
/// </summary>
public static partial class MovedPath
{
    [GeneratedRegex(@"\d+(?:\.\d+)+")] private static partial Regex Version();

    private const string Packages = @"Software\Classes\Local Settings\Software\Microsoft\Windows\CurrentVersion\AppModel\Repository\Packages";

    /// <summary>Where <paramref name="path"/> is now, or <paramref name="path"/> itself if it exists or nothing takes its place.</summary>
    public static string Find(string path) => Find(path, StorePackages);

    public static string Find(string path, Func<IEnumerable<string>> packages)
    {
        if (!Path.IsPathFullyQualified(path) || path.StartsWith(@"\\", StringComparison.Ordinal) || File.Exists(path) || Directory.Exists(path)) return path;
        try
        {
            // the outermost folder that is gone is the one that was renamed
            var gone = path;
            while (Path.GetDirectoryName(gone) is { } up && !Directory.Exists(up)) gone = up;
            var parent = Path.GetDirectoryName(gone);
            var name = Path.GetFileName(gone);
            if (parent is null || gone == path || !Version().IsMatch(name)) return path;

            var like = new Regex("^" + string.Join(@"(\d+(?:\.\d+)*)", Version().Split(name).Select(Regex.Escape)) + "$", RegexOptions.IgnoreCase);
            // Windows doesn't let anyone list the folder of the Store apps, but it keeps their names in the registry
            var names = Path.GetFileName(parent).Equals("WindowsApps", StringComparison.OrdinalIgnoreCase) ? packages() : Directory.EnumerateDirectories(parent).Select(d => Path.GetFileName(d)!);
            return names.Select(n => (Name: n, Match: like.Match(n))).Where(x => x.Match.Success)
                .OrderByDescending(x => x.Match.Groups[1].Value, Comparer<string>.Create(Compare))
                .Select(x => Path.Combine(parent, x.Name) + path[gone.Length..])
                .FirstOrDefault(p => File.Exists(p) || Directory.Exists(p)) ?? path;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or System.Security.SecurityException or ArgumentException) { return path; }
    }

    /// <summary>By number, so that 2026.10 is newer than 2026.9.</summary>
    private static int Compare(string? a, string? b)
    {
        string[] x = (a ?? "").Split('.'), y = (b ?? "").Split('.');
        for (var i = 0; i < Math.Max(x.Length, y.Length); i++)
        {
            string p = i < x.Length ? x[i].TrimStart('0') : "", q = i < y.Length ? y[i].TrimStart('0') : "";
            var c = p.Length != q.Length ? p.Length.CompareTo(q.Length) : string.CompareOrdinal(p, q);
            if (c != 0) return c;
        }
        return 0;
    }

    private static IEnumerable<string> StorePackages()
    {
        if (!OperatingSystem.IsWindows()) return [];
        using var key = Registry.CurrentUser.OpenSubKey(Packages);
        return key?.GetSubKeyNames() ?? [];
    }
}
