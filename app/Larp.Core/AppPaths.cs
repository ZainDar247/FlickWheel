using System.Security.Cryptography;
using System.Text;

namespace Larp.Core;

/// <summary>Names and folders the app and the CLI must agree on.</summary>
public static class AppPaths
{
    public const string ConfigDirVariable = "LARP_CONFIG_DIR";
    public const string InstanceMutex = @"Local\larp.productivity.instance";

    /// <summary>
    /// The config folder (explicit override, then LARP_CONFIG_DIR, then %APPDATA%\larp.productivity) and where its
    /// backups go. Backups of the normal folder live in Documents, so wiping app data can't take them too;
    /// null means "a backups folder inside the config folder".
    /// </summary>
    public static (string Dir, string? Backups) Resolve(string? overrideDir = null)
    {
        var custom = string.IsNullOrWhiteSpace(overrideDir) ? Environment.GetEnvironmentVariable(ConfigDirVariable) : overrideDir;
        if (!string.IsNullOrWhiteSpace(custom)) return (Path.GetFullPath(custom), null);
        return (Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "larp.productivity"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), "productivity.larp", "config-backups"));
    }

    /// <summary>One control pipe per config folder, so a CLI pointed at a scratch folder can never reach the real app.</summary>
    public static string PipeName(string dir)
    {
        var full = Path.TrimEndingDirectorySeparator(Path.GetFullPath(dir)).ToUpperInvariant();
        return "larp.productivity." + Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(full)))[..16];
    }
}
