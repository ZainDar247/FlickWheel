using System.Security.Cryptography;
using System.Text;

namespace Launcher.Core;

/// <summary>Names and folders the app and the CLI must agree on. They follow the app's name (<see cref="Brand"/>).</summary>
public static class AppPaths
{
    private static string Roaming => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), Brand.Name);

    /// <summary>
    /// The config folder (explicit override, then the environment variable, then %APPDATA%\[name]) and where its
    /// backups go. Backups of the normal folder live in Documents, so wiping app data can't take them too;
    /// null means "a backups folder inside the config folder".
    /// </summary>
    public static (string Dir, string? Backups) Resolve(string? overrideDir = null)
    {
        var custom = string.IsNullOrWhiteSpace(overrideDir)
            ? Brand.FormerVariables.Prepend(Brand.ConfigVariable).Select(Environment.GetEnvironmentVariable).FirstOrDefault(v => !string.IsNullOrWhiteSpace(v)) : overrideDir;
        if (custom is not null) return (Path.GetFullPath(custom), null);
        return (Roaming, Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), Brand.Name, "config-backups"));
    }

    /// <summary>Is this the folder the app uses when nobody chose another one?</summary>
    public static bool IsDefault(string dir) => Normal(dir) == Normal(Roaming);

    /// <summary>One running app per config folder. installer/setup.iss knows the name for the normal folder.</summary>
    public static string InstanceMutex(string dir) => $@"Local\{Brand.Name}." + "instance" + Suffix(dir);

    /// <summary>Signalled to make the running app show its Settings.</summary>
    public static string ShowEvent(string dir) => $@"Local\{Brand.Name}." + "show" + Suffix(dir);

    private static string Suffix(string dir) => IsDefault(dir) ? "" : "." + Hash(dir);
    private static string Normal(string dir) => Path.TrimEndingDirectorySeparator(Path.GetFullPath(dir)).ToUpperInvariant();
    private static string Hash(string dir) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(Normal(dir))))[..16];

    /// <summary>One control pipe per config folder, so a CLI pointed at a scratch folder can never reach the real app.</summary>
    public static string PipeName(string dir) => Brand.Name + "." + Hash(dir);
}
