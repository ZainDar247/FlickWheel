using System.Text.Json;

namespace Launcher.Core;

/// <summary>
/// The name people see and the command they type. Both are set in brand/brand.json and nowhere else; see brand/README.md.
/// Folders and registry entries follow the name; <see cref="Former"/> brings along what is there under a former one.
/// </summary>
public static class Brand
{
    public static string Name { get; }
    public static string Command { get; }
    /// <summary>"owner/name" on GitHub.</summary>
    public static string Repository { get; }
    public static IReadOnlyList<string> FormerNames { get; }

    /// <summary>Folders, variables and registry entries that older versions used instead of the app's name.</summary>
    public static IReadOnlyList<string> FormerData { get; }
    public static IReadOnlyList<string> FormerVariables { get; }

    /// <summary>Like MY_APP_CONFIG_DIR for "My App": names another config folder.</summary>
    public static string ConfigVariable => string.Concat(Name.Select(c => char.IsAsciiLetterOrDigit(c) ? char.ToUpperInvariant(c) : '_')) + "_CONFIG_DIR";
    public static string AppExe => Name + ".exe";
    public static string CommandExe => Command + ".exe";
    public static string Installer => Name.Replace(' ', '-') + "-setup.exe";

    static Brand()
    {
        using var s = typeof(Brand).Assembly.GetManifestResourceStream("brand.json")!;
        using var doc = JsonDocument.Parse(s);
        var b = doc.RootElement;
        Name = b.GetProperty("name").GetString()!;
        Command = b.GetProperty("command").GetString()!;
        Repository = b.GetProperty("repository").GetString()!;
        IReadOnlyList<string> Old(string key) => [.. b.GetProperty("former").GetProperty(key).EnumerateArray().Select(n => n.GetString()!)];
        (FormerNames, FormerData, FormerVariables) = (Old("names"), Old("data"), Old("variables"));
    }

    /// <summary>Puts the names into a text written with {{name}}, {{command}}, {{installer}}, {{variable}} and {{repository}}.</summary>
    public static string Fill(string text) => text.Replace("{{name}}", Name).Replace("{{command}}", Command)
        .Replace("{{installer}}", Installer).Replace("{{variable}}", ConfigVariable).Replace("{{repository}}", Repository);
}
