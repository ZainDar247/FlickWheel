using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Launcher.Core;

namespace Launcher.Cli;

/// <summary>Where a menu item lives: its sibling list, position and parent folder (null = top level).</summary>
public sealed record Spot(JsonArray Siblings, int Index, JsonObject Node, JsonObject? Parent);

/// <summary>Edits on the raw JSON tree, so keys this version doesn't know survive (same rules as src/lib/treeOps.ts).</summary>
public sealed partial class MenuTree(JsonObject root)
{
    public JsonArray Menu { get; } = root["menu"] as JsonArray ?? throw new LauncherException("config has no menu");

    public static string Id(JsonNode n) => (string)n["id"]!;
    public static string? Str(JsonNode? n, string key) => n?[key] is JsonValue v && v.TryGetValue<string>(out var s) ? s : null;
    public static JsonArray? Children(JsonNode n) => n["children"] as JsonArray;

    public static IEnumerable<Spot> Walk(JsonArray list, JsonObject? parent = null)
    {
        for (var i = 0; i < list.Count; i++)
        {
            var n = (JsonObject)list[i]!;
            yield return new Spot(list, i, n, parent);
            if (Children(n) is { } c) foreach (var s in Walk(c, n)) yield return s;
        }
    }

    public Spot Find(string id)
    {
        var all = Walk(Menu).ToList();
        if (all.FirstOrDefault(s => Id(s.Node) == id) is { } hit) return hit;
        var near = all.Where(s => Id(s.Node).Equals(id, StringComparison.OrdinalIgnoreCase)
            || (Str(s.Node, "label") ?? "").Contains(id, StringComparison.OrdinalIgnoreCase)).Select(s => $"`{Id(s.Node)}`").Take(5).ToList();
        throw new LauncherException($"no menu item with id `{id}`" + (near.Count > 0 ? $"; did you mean {string.Join(", ", near)}?" : $"; `{Brand.Command} list` shows every id"));
    }

    public JsonArray FolderChildren(string id) =>
        Children(Find(id).Node) ?? throw new LauncherException($"`{id}` is not a folder");

    public HashSet<string> Ids() => [.. Walk(Menu).Select(s => Id(s.Node))];

    [GeneratedRegex("[^a-z0-9]+")] private static partial Regex NotSlug();
    [GeneratedRegex(@"-\d+$")] private static partial Regex NumberSuffix();
    [GeneratedRegex("^[A-Za-z0-9._-]+$")] private static partial Regex GoodId();

    public static string UniqueId(HashSet<string> taken, string text)
    {
        var slug = NotSlug().Replace(text.ToLowerInvariant(), "-").Trim('-');
        if (slug == "") slug = "item";
        var id = slug;
        for (var i = 2; taken.Contains(id); i++) id = $"{slug}-{i}";
        return id;
    }

    public string NewId(string? wanted, string label)
    {
        var taken = Ids();
        if (wanted is null) return UniqueId(taken, label);
        if (!GoodId().IsMatch(wanted)) throw new UsageException("--id may only contain letters, digits, dot, dash and underscore");
        return taken.Contains(wanted) ? throw new LauncherException($"the id `{wanted}` is already used") : wanted;
    }

    /// <summary>Give every node of a new subtree an id if it has none.</summary>
    public void FillIds(JsonObject node, HashSet<string> taken)
    {
        if (Str(node, "id") is null) node.Insert(0, "id", UniqueId(taken, Str(node, "label") ?? "item"));
        taken.Add(Id(node));
        foreach (var c in Children(node)?.OfType<JsonObject>() ?? []) FillIds(c, taken);
    }

    /// <summary>Copy an item (and everything in it) right after itself, with fresh ids.</summary>
    public JsonObject Duplicate(string id)
    {
        var s = Find(id);
        var copy = (JsonObject)s.Node.DeepClone();
        var taken = Ids();
        void Reid(JsonObject n)
        {
            var fresh = UniqueId(taken, NumberSuffix().Replace(Id(n), ""));
            taken.Add(fresh);
            n["id"] = fresh;
            foreach (var c in Children(n)?.OfType<JsonObject>() ?? []) Reid(c);
        }
        Reid(copy);
        s.Siblings.Insert(s.Index + 1, copy);
        return copy;
    }

    /// <summary>Put a detached node next to / into another one.</summary>
    public void Place(JsonObject node, string how, string? target)
    {
        switch (how)
        {
            case "root": Menu.Add(node); break;
            case "into": FolderChildren(target!).Add(node); break;
            case "before": { var t = Find(target!); t.Siblings.Insert(t.Index, node); break; }
            case "after": { var t = Find(target!); t.Siblings.Insert(t.Index + 1, node); break; }
            default: throw new ArgumentOutOfRangeException(nameof(how));
        }
    }

    public void Move(string id, string how, string? target)
    {
        var s = Find(id);
        if (target is not null)
        {
            Find(target); // must exist before anything is detached
            if (target == id || (Children(s.Node) is { } c && Walk(c).Any(x => Id(x.Node) == target)))
                throw new LauncherException("an item can't be moved into or next to itself");
            if (how == "into") FolderChildren(target);
        }
        switch (how)
        {
            case "up" or "down":
                var to = s.Index + (how == "up" ? -1 : 1);
                if (to < 0 || to >= s.Siblings.Count) throw new LauncherException($"`{id}` is already {(how == "up" ? "first" : "last")} in its list");
                s.Siblings.RemoveAt(s.Index);
                s.Siblings.Insert(to, s.Node);
                return;
            case "out":
                if (s.Parent is null) throw new LauncherException($"`{id}` is already at the top level");
                target = Id(s.Parent);
                how = "after";
                break;
        }
        s.Siblings.RemoveAt(s.Index);
        Place(s.Node, how, target);
    }
}
