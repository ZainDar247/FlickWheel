using System.Text.RegularExpressions;

namespace Larp.Cli;

/// <summary>Fixed choices the Settings window offers. Tests keep these in step with the TypeScript originals.</summary>
public static partial class Catalog
{
    public static readonly string[] Presets = ["dark", "light", "midnight", "ocean", "sunset", "glass", "neon", "gradient", "flat"];
    public static readonly string[] Looks = ["quiet", "detent", "headline", "fan", "ferro", "classic"];
    public static readonly string[] LightLooks = ["detent", "fan"];
    public static readonly string[] Displays = ["text", "icon", "image", "icon+text", "image+text"];
    public static readonly string[] ActionTypes = ["rdp", "open", "run", "url", "settings"];
    public static readonly string[] Shells = ["powershell", "pwsh", "cmd"];
    public static readonly string[] MouseButtons = ["middle", "back", "forward", "right", "left"];
    public static readonly string[] ColorKeys = ["accent", "sliceColor", "textColor", "mode"];

    private static readonly Lazy<string[]> Icons = new(() => Text("icon-names.txt").Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));
    public static IReadOnlyList<string> IconNames => Icons.Value;

    public static string Text(string resource)
    {
        using var r = new StreamReader(typeof(Catalog).Assembly.GetManifestResourceStream(resource)!);
        return r.ReadToEnd();
    }

    private static string Fold(string s) => s.Replace("-", "").Replace("_", "").Replace(" ", "").ToLowerInvariant();

    public static IEnumerable<string> SearchIcons(string q) => IconNames.Where(n => Fold(n).Contains(Fold(q)));

    /// <summary>Best matches for a wrong name: shorten it until something fits ("Building2" finds "Building").</summary>
    public static IEnumerable<string> SimilarIcons(string q)
    {
        for (var s = Fold(q); s.Length >= 3; s = s[..^1])
            if (SearchIcons(s).ToList() is { Count: > 0 } hits) return hits;
        return [];
    }

    [GeneratedRegex("^[A-Za-z0-9_-]+$")] private static partial Regex Plain();
    /// <summary>Same rule as the ring: up to four characters that aren't plain letters or digits.</summary>
    public static bool IsEmoji(string v) => v.Length > 0 && v.EnumerateRunes().Count() <= 4 && !Plain().IsMatch(v);

    /// <summary>The exact icon name for loose input ("shield-check" gives "ShieldCheck"), the emoji itself, or null.</summary>
    public static string? ResolveIcon(string v) =>
        IconNames.Contains(v) || IsEmoji(v) ? v : IconNames.FirstOrDefault(n => Fold(n) == Fold(v));

    [GeneratedRegex(@"^(#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})|[a-z]+|(rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch)\([^()]*\))$", RegexOptions.IgnoreCase)]
    private static partial Regex Css();
    public static bool IsColor(string v) => Css().IsMatch(v);
}
