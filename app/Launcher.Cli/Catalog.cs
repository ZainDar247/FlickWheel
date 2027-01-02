using System.Text.RegularExpressions;
using System.Text.Json;
using Launcher.Core;

namespace Launcher.Cli;

/// <summary>Fixed choices the Settings window offers. Tests keep these in step with the TypeScript originals.</summary>
public static partial class Catalog
{
    public static readonly string[] Looks = ["quiet", "detent", "headline", "fan", "ferro", "pebble", "rose", "departures", "quest", "riot", "astrolabe",
        "umbra", "patch", "pond", "draft", "mobile", "stitch"];
    public static readonly string[] LightLooks = ["detent", "fan", "umbra", "pond", "mobile", "stitch"];
    public static readonly string[] Displays = ["text", "icon", "image", "icon+text", "image+text"];
    public static readonly string[] ActionTypes = ["rdp", "open", "run", "url", "settings"];
    public static readonly string[] Shells = ["powershell", "pwsh", "cmd"];
    public static readonly string[] MouseButtons = ["middle", "back", "forward", "right", "left"];

    private static readonly Lazy<string[]> Icons = new(() => Text("icon-names.txt").Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));
    public static IReadOnlyList<string> IconNames => Icons.Value;

    public static string Text(string resource)
    {
        using var r = new StreamReader(typeof(Catalog).Assembly.GetManifestResourceStream(resource)!);
        return r.ReadToEnd();
    }

    /// <summary>Something that can be changed about a ring (src/looks/options.json, which Settings uses too).</summary>
    public sealed record RingOption(string Key, string Group, string Type, string Label, Dictionary<string, string>? Labels, string[]? Looks, double Min, double Max, string? Unit,
        Dictionary<string, string>? Choices, JsonElement? Default, Dictionary<string, JsonElement>? Defaults)
    {
        public bool IsFor(string look) => Looks is null || Looks.Contains(look);
        public string NameFor(string look) => Labels?.GetValueOrDefault(look) ?? Label;
        public string DefaultFor(string look) => (Defaults is not null && Defaults.TryGetValue(look, out var d) ? d : Default)?.ToString().ToLowerInvariant() ?? "the look's own";
        public string Takes => Type switch { "color" => "a colour", "toggle" => "true, false", "choice" => string.Join(", ", Choices!.Keys), _ => $"{Min:0.#} to {Max:0.#}{(Unit is null or "" ? "" : Unit == "%" ? " percent" : Unit == "°" ? " degrees" : Unit)}" };
    }
    public sealed record ColourSet(string Id, string Label, Dictionary<string, string> Colours);
    private sealed record RingOptions(RingOption[] Options, ColourSet[] Sets);
    private static readonly Lazy<RingOptions> Ring = new(() => JsonSerializer.Deserialize<RingOptions>(Text("options.json"), new JsonSerializerOptions(JsonSerializerDefaults.Web))!);
    public static IReadOnlyList<RingOption> Options => Ring.Value.Options;
    public static IReadOnlyList<ColourSet> ColourSets => Ring.Value.Sets;
    /// <summary>"corner", "icon-size" and "iconSize" all work, and "center" like "centre".</summary>
    public static RingOption? FindOption(string name, string look) => Options.FirstOrDefault(o => o.IsFor(look) && Fold(o.Key) == Fold(name.Replace("center", "centre", StringComparison.OrdinalIgnoreCase)));

    /// <summary>A how-to guide: the steps in Settings, and the same with this command.</summary>
    public sealed record Guide(string Id, string Title, string Summary, string Tab, string Words, string[] Steps, string[] Commands);
    private static readonly Lazy<Guide[]> Howto = new(() => System.Text.Json.JsonSerializer.Deserialize<Guide[]>(Brand.Fill(Text("guides.json")), new System.Text.Json.JsonSerializerOptions(System.Text.Json.JsonSerializerDefaults.Web))!);
    public static IReadOnlyList<Guide> Guides => Howto.Value;

    /// <summary>Guides in which every word occurs; those with the words in their title come first.</summary>
    public static IEnumerable<Guide> SearchGuides(string query)
    {
        string[] filler = ["how", "to", "do", "i", "can", "a", "an", "the", "my", "in"]; // "how do I add a website"
        var words = query.ToLowerInvariant().Split([' ', '?'], StringSplitOptions.RemoveEmptyEntries).Except(filler).ToArray();
        int Score(Guide g) => words.Sum(w => g.Id.Contains(w) || g.Title.Contains(w, StringComparison.OrdinalIgnoreCase) ? 3 : g.Words.Contains(w) ? 2 : g.Summary.Contains(w, StringComparison.OrdinalIgnoreCase) || g.Steps.Any(s => s.Contains(w, StringComparison.OrdinalIgnoreCase)) ? 1 : -1000);
        return Guides.Select(g => (g, Score: Score(g))).Where(x => x.Score > 0).OrderByDescending(x => x.Score).Select(x => x.g);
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
