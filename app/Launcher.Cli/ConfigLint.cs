using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Launcher.Core;

namespace Launcher.Cli;

public sealed record Issue(string Level, string Where, string Message);

/// <summary>
/// Everything that would stop the app or its Settings window from loading a config (errors), plus things
/// that load fine but won't do what was meant, such as a missing file (warnings).
/// </summary>
public static partial class ConfigLint
{
    public const string EmptyFolder = "is an empty folder";

    [GeneratedRegex(@"\$\$|\$\{([^}]*)\}")] private static partial Regex Var();

    /// <summary>Names used as ${NAME} in a value.</summary>
    public static IEnumerable<string> Variables(string text) =>
        Var().Matches(text).Where(m => m.Groups[1].Success).Select(m => m.Groups[1].Value.Trim());

    public static List<Issue> Errors(string json)
    {
        var found = new List<Issue>();
        void Err(string where, string msg) => found.Add(new Issue("error", where, msg));

        Config config;
        JsonObject root;
        try
        {
            config = ConfigParser.Parse(json);
            root = (JsonObject)JsonNode.Parse(json)!;
            _ = MenuTree.Walk((JsonArray)root["menu"]!).Count(); // forces duplicate-key detection
        }
        catch (LauncherException e) { Err("config", e.Message); return found; }
        catch (ArgumentException e) { Err("config", $"a key appears twice: {e.Message}"); return found; }

        var i = 0;
        foreach (var t in config.Triggers)
        {
            i++;
            if (t is not KeyboardTrigger k) continue;
            try { Shortcut.Parse(k.Shortcut); } catch (LauncherException e) { Err($"trigger {i}", e.Message); }
        }
        foreach (var key in new[] { "theme", "behavior" })
            if (root.ContainsKey(key) && root[key] is not JsonObject) Err(key, "must be an object");
        if (root["behavior"] is JsonObject b && b.ContainsKey("activation") && MenuTree.Str(b, "activation") is not ("hover" or "click"))
            Err("behavior.activation", "must be hover or click");

        // the Settings window refuses explicit nulls and unknown display modes
        foreach (var s in MenuTree.Walk((JsonArray)root["menu"]!))
        {
            var id = MenuTree.Id(s.Node);
            foreach (var key in new[] { "label", "icon", "image", "display", "color", "children", "action", "programs", "onlyThere" })
                if (s.Node.ContainsKey(key) && s.Node[key] is null) Err(id, $"{key} is null; remove the key instead");
            if (MenuTree.Str(s.Node, "display") is { } d && !Catalog.Displays.Contains(d))
                Err(id, $"display `{d}` is not one of {string.Join(", ", Catalog.Displays)}");
        }
        return found;
    }

    /// <summary>Only call this on a config without errors.</summary>
    public static List<Issue> Warnings(string json, ConfigStore store)
    {
        var found = new List<Issue>();
        var part = ""; // which thing in a list it is about
        void Warn(string where, string msg) => found.Add(new Issue("warning", where, part + msg));
        var root = (JsonObject)JsonNode.Parse(json)!;
        var env = store.EnvLookup();
        if (root["theme"] is JsonObject theme && MenuTree.Str(theme, "look")?.ToLowerInvariant() is { } look && !Catalog.Looks.Contains(look))
            Warn("theme", $"there is no look called `{look}`{(look is "classic" or "pond" or "draft" or "stitch" ? " any more" : "")}; the ring uses {Catalog.Looks[0]}");

        var owners = new Dictionary<string, string>();
        foreach (var s in MenuTree.Walk((JsonArray)root["menu"]!))
            foreach (var p in (s.Node["programs"] as JsonArray ?? []).Select(x => (string)x!))
            {
                var name = p.Split('\\', '/')[^1].ToLowerInvariant();
                if (name.EndsWith(".exe", StringComparison.Ordinal)) name = name[..^4];
                if (MenuTree.Children(s.Node) is not { Count: > 0 }) Warn(MenuTree.Id(s.Node), $"is empty, so the ring opens as usual in {p}");
                else if (!owners.TryAdd(name, MenuTree.Id(s.Node))) Warn(MenuTree.Id(s.Node), $"{p} opens `{owners[name]}`, which comes first");
            }

        string? Resolve(string id, string value)
        {
            try { return EnvExpander.Expand(value, env); }
            catch (LauncherException e) { Warn(id, e.Message); return null; }
        }

        var n0 = 0;
        foreach (var t in ConfigParser.Parse(json).Triggers)
        {
            n0++;
            if (t is KeyboardTrigger k && Shortcut.Parse(k.Shortcut).TakesOverTyping)
                Warn($"trigger {n0}", $"`{k.Shortcut}` stops working for typing in every program while the app runs");
            else if (t is KeyboardTrigger c && Shortcut.Parse(c.Shortcut).Clash is { } clash) Warn($"trigger {n0}", clash);
        }

        var rdpHosts = new List<(string Host, string File, string Id)>();
        foreach (var s in MenuTree.Walk((JsonArray)root["menu"]!))
        {
            var n = s.Node;
            var id = MenuTree.Id(n);
            var folder = MenuTree.Children(n) is not null;
            if (MenuTree.Str(n, "icon") is { } icon && !Catalog.IconNames.Contains(icon) && !Catalog.IsEmoji(icon))
                Warn(id, $"icon `{icon}` is not a known icon name, so the slice shows text only");
            if (MenuTree.Str(n, "image") is { } img && !IsUrl(img) && !File.Exists(ImageLoader.Resolve(img, store.Dir)))
                Warn(id, $"image not found: {img}");
            if (folder && n["action"] is not null) Warn(id, "has both children and an action; it opens as a folder and the action never runs");
            if (folder && MenuTree.Children(n)!.Count == 0) Warn(id, EmptyFolder);
            if (folder) continue;
            if (n["action"] is not JsonObject a) { Warn(id, "has no action, so choosing it does nothing"); continue; }

            if (MenuTree.Str(a, "type") == "keys")
            {
                try { foreach (var k in Shortcut.ParseAll(MenuTree.Str(a, "keys")!)) if (k is { Ctrl: true, Alt: true, Vk: 0x2E } or { Win: true, Vk: 0x4C }) Warn(id, "only you can press Ctrl+Alt+Delete and Win+L, Windows doesn't let a program do it"); }
                catch (LauncherException e) { Warn(id, e.Message); }
                continue;
            }
            if (MenuTree.Str(a, "type") == "paste")
            {
                var images = (a["images"] as JsonArray ?? []).Select(x => (string)x!).ToList();
                if (images.Count == 0 && string.IsNullOrEmpty(MenuTree.Str(a, "text"))) Warn(id, "has nothing to paste yet");
                foreach (var f in images.Where(f => !File.Exists(ImageLoader.Resolve(f, store.Dir)))) Warn(id, $"picture not found: {f}");
                continue;
            }
            if (MenuTree.Str(a, "type") == "several")
            {
                var steps = (a["steps"] as JsonArray ?? []).OfType<JsonObject>().ToList();
                if (steps.Count == 0) Warn(id, "has nothing in its list, so choosing it does nothing");
                foreach (var step in steps) { part = (MenuTree.Str(step, "label") ?? "a step") + ": "; Check(id, (JsonObject)step["action"]!); part = ""; }
            }
            else Check(id, a);
        }

        void Check(string id, JsonObject a)
        {
            var type = MenuTree.Str(a, "type")!;
            var (key, value) = MainValue(a);
            if (key is null) return;
            if (string.IsNullOrWhiteSpace(value)) { Warn(id, $"{key} is empty"); return; }
            var target = Resolve(id, value);
            foreach (var arg in (a["args"] as JsonArray ?? []).Select(x => (string)x!)) Resolve(id, arg);
            if (MenuTree.Str(a, "cwd") is { } cwd && Resolve(id, cwd) is { } dir && !Directory.Exists(dir)) Warn(id, $"working directory not found: {cwd}");
            if (target is null) return;

            if (type == "rdp")
            {
                if (!File.Exists(target)) Warn(id, $"RDP file not found: {value}");
                else if (RdpHost(target) is { } host) rdpHosts.Add((host, Path.GetFullPath(target).ToUpperInvariant(), id));
            }
            else if (type is "open" or "run" && a["terminal"]?.GetValue<bool>() != true && Path.IsPathFullyQualified(target)
                     && MovedPath.Find(target) is var now && !File.Exists(now) && !Directory.Exists(now))
                Warn(id, $"not found: {value}");
        }

        foreach (var g in rdpHosts.GroupBy(x => x.Host, StringComparer.OrdinalIgnoreCase).Where(g => g.Select(x => x.File).Distinct().Count() > 1))
            Warn(string.Join(", ", g.Select(x => x.Id)),
                $"these RDP files all connect to `{g.Key}`. Windows keeps one saved password per computer name, so different accounts overwrite each other; see `{Brand.Command} help rdp`");
        return found;
    }

    /// <summary>The key that says what an action opens or runs.</summary>
    public static (string? Key, string Value) MainValue(JsonObject action)
    {
        var key = MenuTree.Str(action, "type") switch { "rdp" => "file", "open" => "path", "run" => "command", "url" => "url", _ => null };
        if (MenuTree.Str(action, "keys") is { } keys) return (null, keys);
        if (MenuTree.Str(action, "type") == "paste") return (null, string.Join(" + ", new[] { MenuTree.Str(action, "text")?.ReplaceLineEndings(" ") }.Concat((action["images"] as JsonArray ?? []).Select(x => (string?)x)).Where(x => !string.IsNullOrEmpty(x))));
        if (action["steps"] is JsonArray steps) return (null, string.Join(", ", steps.OfType<JsonObject>().Select(x => MenuTree.Str(x, "label") ?? "?")));
        return (key, key is null ? "" : MenuTree.Str(action, key) ?? "");
    }

    public static bool IsUrl(string v) => v.StartsWith("http://", StringComparison.OrdinalIgnoreCase)
        || v.StartsWith("https://", StringComparison.OrdinalIgnoreCase) || v.StartsWith("data:", StringComparison.OrdinalIgnoreCase);

    /// <summary>The computer name in an .rdp file, without the port (Windows ignores the port when it saves passwords).</summary>
    public static string? RdpHost(string file)
    {
        try
        {
            const string key = "full address:s:";
            var line = File.ReadLines(file).FirstOrDefault(l => l.StartsWith(key, StringComparison.OrdinalIgnoreCase));
            if (line is null) return null;
            var address = line[key.Length..].Trim();
            var colon = address.LastIndexOf(':');
            // "host:3390" has a port; a bare IPv6 address has several colons and none
            if (colon > 0 && (address.IndexOf(':') == colon || address[colon - 1] == ']')) address = address[..colon];
            return address.Length == 0 ? null : address;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { return null; }
    }
}
