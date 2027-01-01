using System.Security.Cryptography;
using System.Text;

namespace Larp.Core;

/// <summary>
/// Names and folders the app and the CLI must agree on. They keep the app's first name on purpose, whatever it is called
/// now (<see cref="Brand"/>): with a new folder people would lose their menu.
/// </summary>
public static class AppPaths
{
    public const string ConfigDirVariable = "LARP_CONFIG_DIR";
    private const string InstancePrefix = @"Local\larp.productivity.";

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

    /// <summary>Is this the folder the app uses when nobody chose another one?</summary>
    public static bool IsDefault(string dir) => Normal(dir) ==
        Normal(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "larp.productivity"));

    /// <summary>One running app per config folder. The installer (installer/larp.iss) knows the name for the normal folder.</summary>
    public static string InstanceMutex(string dir) => InstancePrefix + "instance" + Suffix(dir);

    /// <summary>Signalled to make the running app show its Settings.</summary>
    public static string ShowEvent(string dir) => InstancePrefix + "show" + Suffix(dir);

    private static string Suffix(string dir) => IsDefault(dir) ? "" : "." + Hash(dir);
    private static string Normal(string dir) => Path.TrimEndingDirectorySeparator(Path.GetFullPath(dir)).ToUpperInvariant();
    private static string Hash(string dir) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(Normal(dir))))[..16];

    /// <summary>One control pipe per config folder, so a CLI pointed at a scratch folder can never reach the real app.</summary>
    public static string PipeName(string dir) => "larp.productivity." + Hash(dir);
}
