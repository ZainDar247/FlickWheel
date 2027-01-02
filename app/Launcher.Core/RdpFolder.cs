namespace Launcher.Core;

/// <summary>A remote desktop file that was found. <paramref name="Group"/>: the folder it was in, directly below the one that was searched.</summary>
public sealed record RdpFile(string Name, string Path, string? Group);

public static class RdpFolder
{
    public const int Most = 200;

    /// <summary>All .rdp files in a folder and the folders in it, by name. Not too deep: somebody may pick a whole drive.</summary>
    public static IReadOnlyList<RdpFile> Find(string dir)
    {
        try
        {
            var how = new EnumerationOptions { RecurseSubdirectories = true, MaxRecursionDepth = 3, IgnoreInaccessible = true };
            return [.. Directory.EnumerateFiles(dir, "*.rdp", how).Take(Most).Select(f =>
            {
                var at = Path.GetRelativePath(dir, f).Split(Path.DirectorySeparatorChar);
                return new RdpFile(Path.GetFileNameWithoutExtension(f), f, at.Length > 1 ? at[0] : null);
            }).OrderBy(f => f.Group, StringComparer.OrdinalIgnoreCase).ThenBy(f => f.Name, StringComparer.OrdinalIgnoreCase)];
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { throw new LauncherException($"could not look in {dir}: {e.Message}"); }
    }
}
