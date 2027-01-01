using System.Text.Json;

namespace Larp.Core;

/// <summary>
/// The name people see and the command they type. Both are set in brand/brand.json and nowhere else; see brand/README.md.
/// Where data is kept does not depend on them (<see cref="AppPaths"/>), so a new name never loses anybody's menu.
/// </summary>
public static class Brand
{
    public static string Name { get; }
    public static string Command { get; }
    /// <summary>"owner/name" on GitHub.</summary>
    public static string Repository { get; }
    public static IReadOnlyList<string> FormerNames { get; }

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
        FormerNames = [.. b.GetProperty("former").GetProperty("names").EnumerateArray().Select(n => n.GetString()!)];
    }

    /// <summary>Puts the names into a text written with {{name}}, {{command}}, {{installer}} and {{repository}}.</summary>
    public static string Fill(string text) => text.Replace("{{name}}", Name).Replace("{{command}}", Command)
        .Replace("{{installer}}", Installer).Replace("{{repository}}", Repository);
}
