using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Launcher.Core;

namespace Launcher.Cli;

/// <summary>The Menu tab: listing, adding, editing, arranging and running items.</summary>
public sealed partial class CliApp
{
    private static readonly string[] LookOptions = ["label", "icon", "image", "color", "display"];
    private static readonly string[] ActionOptions = ["type", "file", "path", "url", "command", "arg*", "cwd", "hidden", "terminal", "shell", "keep-open", "opens", "keys", "text", "picture*"];
    private static readonly string[] ActionNames = [.. ActionOptions.Select(o => o.TrimEnd('*'))];
    private static readonly string[] FolderOptions = ["programs", "only-there"];
    private static readonly string[] PlaceOptions = ["parent", "before", "after"];

    private static string Kind(JsonNode n) => MenuTree.Children(n) is not null ? "folder" : MenuTree.Str(n["action"], "type") ?? "none";
    private static string Label(JsonNode n) => MenuTree.Str(n, "label") ?? MenuTree.Id(n);

    private void List(List<string> rest)
    {
        var a = Parse(rest);
        var id = a.TakeOptional();
        var tree = new MenuTree(Root(Open()));
        var level = id is null ? tree.Menu : tree.FolderChildren(id);
        var sb = new StringBuilder();
        void Print(JsonArray list, int depth)
        {
            foreach (var n in list.OfType<JsonObject>())
            {
                var c = MenuTree.Children(n);
                var what = n["action"] is JsonObject act && c is null ? ConfigLint.MainValue(act).Value : "";
                sb.Append(' ', depth * 2).Append(MenuTree.Id(n)).Append("  [").Append(Kind(n)).Append("]  ").Append(Label(n));
                if (what != "") sb.Append("  -> ").Append(what);
                sb.Append('\n');
                if (c is not null) Print(c, depth + 1);
            }
        }
        Print(level, 0);
        Emit(a, new JsonObject { ["menu"] = level.DeepClone() }, sb.Length == 0 ? "(empty)" : sb.ToString().TrimEnd('\n'));
    }

    private void Show(List<string> rest)
    {
        var a = Parse(rest);
        var s = new MenuTree(Root(Open())).Find(a.Take("id")[0]);
        Emit(a, new JsonObject
        {
            ["item"] = s.Node.DeepClone(), ["parent"] = s.Parent is null ? null : MenuTree.Id(s.Parent), ["position"] = s.Index + 1,
        }, s.Node.ToJsonString(FileJson));
    }

    private void Add(List<string> rest)
    {
        var (sub, r) = SubCommand(rest, "", "item", "folder", "json");
        var a = sub switch
        {
            "item" => Parse(r, [.. LookOptions, .. ActionOptions, .. PlaceOptions, "id"]),
            "folder" => Parse(r, [.. LookOptions, .. FolderOptions, .. PlaceOptions, "id"]),
            _ => Parse(r, PlaceOptions),
        };
        var (how, target) = Where(a);
        var input = sub == "json" ? ReadInput(a.Take("file or -")[0]) : null;
        if (sub != "json") { a.WordAs("label"); a.Take(); }

        Mutate(a, (store, root) =>
        {
            var tree = new MenuTree(root);
            var added = new List<JsonObject>();
            if (input is not null)
            {
                var parsed = JsonNode.Parse(input);
                var nodes = parsed is JsonArray arr ? arr.ToList() : [parsed];
                if (parsed is JsonArray holder) holder.Clear();
                var taken = tree.Ids();
                foreach (var n in nodes)
                {
                    var o = n as JsonObject ?? throw new LauncherException("expected one item object, or an array of them");
                    tree.FillIds(o, taken);
                    added.Add(o);
                }
                if (added.Count == 0) throw new LauncherException("there is nothing to add");
            }
            else
            {
                var label = a.Get("label");
                if (string.IsNullOrWhiteSpace(label)) throw new UsageException($"give it a label: {Brand.Command} add {sub} \"My label\"{(sub == "item" ? " --path ..." : "")}");
                var node = new JsonObject { ["id"] = tree.NewId(a.Get("id"), label) };
                ApplyLook(node, a, store);
                if (sub == "folder") { node["children"] = new JsonArray(); ApplyPrograms(node, a); }
                else ApplyAction(node, a, tree, store);
                added.Add(node);
            }
            // several nodes keep their order: each one goes after the one before it
            string? last = null;
            foreach (var n in added)
            {
                if (last is null) tree.Place(n, how, target); else tree.Place(n, "after", last);
                last = MenuTree.Id(n);
            }
            var ids = added.Select(MenuTree.Id).ToList();
            _touched.UnionWith(added.SelectMany(n => MenuTree.Walk(new JsonArray(n.DeepClone()))).Select(s => MenuTree.Id(s.Node)));
            return (new JsonObject { ["id"] = ids[0], ["ids"] = new JsonArray([.. ids.Select(x => (JsonNode)x)]) }, $"added {string.Join(", ", ids)}");
        });
    }

    private static (string How, string? Target) Where(Args a)
    {
        var given = PlaceOptions.Where(a.Has).ToList();
        if (given.Count > 1) throw new UsageException("use only one of --parent, --before, --after");
        if (given.Count == 0) return ("root", null);
        return (given[0] == "parent" ? "into" : given[0], a.Get(given[0]));
    }

    private void Set(List<string> rest)
    {
        var a = Parse(rest, [.. LookOptions, .. ActionOptions, .. FolderOptions, "kind", "clear*"], ["force"]);
        var id = a.Take("id")[0];
        var kind = a.OneOf("kind", "item", "folder");
        if (!a.AnyValue([.. LookOptions, .. ActionNames, .. FolderOptions, "kind", "clear"])) throw new UsageException("nothing to change; give at least one option");
        Mutate(a, (store, root) =>
        {
            var tree = new MenuTree(root);
            var node = tree.Find(id).Node;
            if (kind == "folder" && MenuTree.Children(node) is null) { node.Remove("action"); node["children"] = new JsonArray(); }
            if (kind == "item" && MenuTree.Children(node) is { } c)
            {
                if (c.Count > 0 && !a.Flag("force")) throw new LauncherException($"`{id}` still holds {MenuTree.Walk(c).Count()} item(s) that would be deleted; move them first, or add --force");
                foreach (var key in new[] { "children", "programs", "onlyThere" }) node.Remove(key);
            }

            foreach (var key in a.All("clear").SelectMany(v => v.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)))
            {
                switch (key)
                {
                    case "label" or "icon" or "image" or "color" or "display": node.Remove(key); break;
                    case "programs": node.Remove(key); node.Remove("onlyThere"); break;
                    case "args" or "cwd": (node["action"] as JsonObject)?.Remove(key); break;
                    default: throw new UsageException($"--clear takes label, icon, image, color, display, programs, args or cwd, not `{key}`");
                }
            }
            ApplyLook(node, a, store);
            ApplyPrograms(node, a);
            if (a.AnyValue(ActionNames) || kind == "item")
            {
                if (MenuTree.Children(node) is not null) throw new UsageException($"`{id}` is a folder and has no action; add --kind item to turn it into one");
                ApplyAction(node, a, tree, store);
            }
            _touched.Add(id);
            return (new JsonObject { ["id"] = id, ["item"] = node.DeepClone() }, $"changed {id}");
        });
    }

    private static void ApplyPrograms(JsonObject node, Args a)
    {
        if (!a.AnyValue(FolderOptions)) return;
        if (MenuTree.Children(node) is null) throw new UsageException("only a folder can belong to a program; --programs and --only-there don't fit an item");
        if (a.Get("programs") is { } list)
        {
            var names = list.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).Select(p => p.Split('\\', '/')[^1]).ToList();
            if (names.Count == 0) throw new UsageException("say which programs: --programs \"excel.exe,winword.exe\" (or --clear programs)");
            node["programs"] = new JsonArray([.. names.Select(n => (JsonNode)n)]);
        }
        if (a.OneOf("only-there", "true", "false") is { } only)
        {
            if (only == "true" && node["programs"] is null) throw new UsageException("--only-there needs --programs");
            if (only == "true") node["onlyThere"] = true; else node.Remove("onlyThere");
        }
    }

    private static void ApplyLook(JsonObject node, Args a, ConfigStore store)
    {
        if (a.Get("label") is { } label)
        {
            if (string.IsNullOrWhiteSpace(label)) throw new UsageException("--label is empty; use --clear label to remove it");
            node["label"] = label;
        }
        if (a.Get("icon") is { } icon)
        {
            var name = Catalog.ResolveIcon(icon);
            if (name is null)
            {
                var near = Catalog.SimilarIcons(icon).Take(8).ToList();
                throw new UsageException($"unknown icon `{icon}`" + (near.Count > 0 ? $"; similar: {string.Join(", ", near)}" : $"; search with `{Brand.Command} icons <word>`, or use an emoji"));
            }
            node["icon"] = name;
            // an explicit image mode would hide the icon that was just chosen
            if (!a.Has("image") && MenuTree.Str(node, "display") is "image" or "image+text") node["display"] = MenuTree.Str(node, "display")!.Replace("image", "icon");
        }
        if (a.Get("image") is { } image)
        {
            node["image"] = AdoptImage(image, store, a.DryRun);
            if (MenuTree.Str(node, "display") is "icon" or "icon+text") node["display"] = MenuTree.Str(node, "display")!.Replace("icon", "image");
        }
        if (a.Get("color") is { } color) node["color"] = CheckColor("color", color);
        if (a.OneOf("display", Catalog.Displays) is { } display) node["display"] = display;
    }

    private static string CheckColor(string option, string v) =>
        Catalog.IsColor(v) ? v : throw new UsageException($"--{option} must be a colour such as #4f8cff, not `{v}`");

    /// <summary>Like the Settings window: a local image is copied into the config folder, so the original may move or vanish.</summary>
    private static string AdoptImage(string v, ConfigStore store, bool dryRun)
    {
        if (ConfigLint.IsUrl(v)) return v;
        // "images/x.png" means the config folder's own copy; anything else is relative to where the command runs
        var own = ImageLoader.Resolve(v, store.Dir);
        var src = !Path.IsPathRooted(v) && v.StartsWith(ImageLoader.FolderName, StringComparison.OrdinalIgnoreCase) && File.Exists(own) ? own : Path.GetFullPath(v);
        if (!dryRun) return ImageLoader.Import(src, store.Dir);
        ImageLoader.ToDataUrl(src); // same checks, no copy
        return $"{ImageLoader.FolderName}/{Path.GetFileName(src)}";
    }

    /// <summary>A picture to paste: the same, but it has to be a file that can be put on the clipboard.</summary>
    private static string ImportPicture(string v, ConfigStore store, bool dryRun) =>
        ConfigLint.IsUrl(v) || Path.GetExtension(v).ToLowerInvariant() is not (".png" or ".jpg" or ".jpeg" or ".gif" or ".bmp")
            ? throw new UsageException("--picture takes a PNG, JPG, GIF or BMP file") : AdoptImage(v, store, dryRun);

    /// <summary>A relative path is only meaningful here and now, so store it in full. ${NAME} and plain program names stay as typed.</summary>
    private static string FullPath(string v) =>
        !v.Contains("${") && !Path.IsPathRooted(v) && (File.Exists(v) || Directory.Exists(v)) ? Path.GetFullPath(v) : v;

    private static void ApplyAction(JsonObject node, Args a, MenuTree tree, ConfigStore store)
    {
        var old = node["action"] as JsonObject;
        var type = a.OneOf("type", Catalog.ActionTypes) ?? MenuTree.Str(old, "type")
            ?? (a.Has("file") ? "rdp" : a.Has("path") ? "open" : a.Has("url") ? "url" : a.Has("command") ? "run" : a.Has("opens") ? "several" : a.Has("keys") ? "keys" : a.Has("text") || a.Has("picture") ? "paste"
                : throw new UsageException("say what the item does: --type rdp|open|run|url|settings|close-stuck|several|keys|paste with --file, --path, --command, --url, --opens, --keys, --text or --picture"));

        string[] allowed = type switch
        {
            "rdp" => ["file", "arg"],
            "open" => ["path"],
            "url" => ["url"],
            "run" => ["command", "arg", "cwd", "hidden", "terminal", "shell", "keep-open"],
            "several" => ["opens"],
            "keys" => ["keys"],
            "paste" => ["text", "picture"],
            _ => [],
        };
        if (ActionNames.FirstOrDefault(o => o != "type" && a.Has(o) && !allowed.Contains(o)) is { } wrong)
            throw new UsageException($"--{wrong} doesn't fit a `{type}` action" + (allowed.Length > 0 ? $", which takes {string.Join(", ", allowed.Select(x => "--" + x))}" : "") + (a.Has("type") ? "" : "; add --type to switch the action"));

        var act = old is not null && MenuTree.Str(old, "type") == type ? old : new JsonObject { ["type"] = type };
        if (!ReferenceEquals(act, old)) node["action"] = act;

        if (a.Get("file") is { } file) act["file"] = FullPath(file);
        if (a.Get("path") is { } path) act["path"] = FullPath(path);
        if (a.Get("command") is { } command) act["command"] = a.Bool("terminal") ?? IsTrue(act, "terminal") ? command : FullPath(command);
        if (a.Get("keys") is { } keys)
        {
            try { Shortcut.ParseAll(keys); } catch (LauncherException e) { throw new UsageException(e.Message); }
            act["keys"] = keys.Trim();
        }
        if (a.Get("text") is { } text) { if (text.Length > 0) act["text"] = text; else act.Remove("text"); }
        if (a.Has("picture")) act["images"] = new JsonArray([.. a.All("picture").Where(x => x != "").Select(x => (JsonNode)ImportPicture(x, store, a.DryRun))]);
        if (type == "keys" && MenuTree.Str(act, "keys") is null) throw new UsageException("say which shortcut: --keys \"Ctrl+Shift+N\"");
        if (type == "paste" && MenuTree.Str(act, "text") is null && (act["images"] as JsonArray ?? []).Count == 0) throw new UsageException("say what to paste: --text \"...\", --picture <file>, or both");
        if (a.Get("opens") is { } opens)
        {
            // copies of items that are there: the list keeps working when those are changed or deleted
            var steps = new JsonArray();
            foreach (var id in opens.Split([',', ' '], StringSplitOptions.RemoveEmptyEntries))
            {
                var from = tree.Find(id).Node;
                if (from["action"] is not JsonObject what || MenuTree.Str(what, "type") is not ("open" or "rdp" or "run" or "url")) throw new LauncherException($"`{id}` can't be in the list: only items that open an app, file, website, remote desktop or program can");
                var step = new JsonObject { ["label"] = Label(from) };
                foreach (var look in new[] { "icon", "image" }) if (MenuTree.Str(from, look) is { } v) step[look] = v;
                step["action"] = what.DeepClone();
                steps.Add(step);
            }
            act["steps"] = steps;
        }
        if (type == "several" && (act["steps"] as JsonArray ?? []).Count == 0) throw new UsageException("say what it opens: --opens <id>,<id>,... with the ids of items in your menu");
        if (a.Get("url") is { } url)
        {
            if (!url.Contains("${") && !Uri.TryCreate(url, UriKind.Absolute, out _)) throw new UsageException($"--url must be a full address such as https://{url}");
            act["url"] = url;
        }

        if (type == "run")
        {
            // program and terminal mode have different options; switching drops the ones that no longer apply
            if (a.Bool("terminal") is { } terminal)
            {
                if (terminal) { act["terminal"] = true; act.Remove("args"); act.Remove("hidden"); }
                else { act.Remove("terminal"); act.Remove("shell"); act.Remove("keepOpen"); }
            }
            if (IsTrue(act, "terminal"))
            {
                if (a.Has("arg") || a.Has("hidden")) throw new UsageException("--arg and --hidden are for programs; with --terminal true put the whole command line in --command");
            }
            else if (a.Has("shell") || a.Has("keep-open")) throw new UsageException("--shell and --keep-open need --terminal true");

            if (a.Get("cwd") is { } cwd) act["cwd"] = FullPath(cwd);
            if (a.Bool("hidden") is { } hidden) { if (hidden) act["hidden"] = true; else act.Remove("hidden"); }
            if (a.OneOf("shell", Catalog.Shells) is { } shell) { if (shell == "powershell") act.Remove("shell"); else act["shell"] = shell; }
            if (a.Bool("keep-open") is { } keep) { if (keep) act.Remove("keepOpen"); else act["keepOpen"] = false; }
        }
        if (a.Has("arg")) act["args"] = new JsonArray([.. a.All("arg").Select(x => (JsonNode)x)]);

        var (key, value) = ConfigLint.MainValue(act);
        if (key is not null && string.IsNullOrWhiteSpace(value)) throw new UsageException($"a `{type}` action needs --{key}");
    }

    private static bool IsTrue(JsonObject o, string key) => o[key] is JsonValue v && v.TryGetValue<bool>(out var b) && b;

    private void Remove(List<string> rest)
    {
        var a = Parse(rest, flags: ["force"]);
        var id = a.Take("id")[0];
        Mutate(a, (_, root) =>
        {
            var s = new MenuTree(root).Find(id);
            var inside = MenuTree.Children(s.Node) is { } c ? MenuTree.Walk(c).Count() : 0;
            if (inside > 0 && !a.Flag("force")) throw new LauncherException($"`{id}` is a folder holding {inside} item(s); add --force to delete them all");
            s.Siblings.RemoveAt(s.Index);
            return (new JsonObject { ["id"] = id, ["removed"] = s.Node }, $"removed {id}{(inside > 0 ? $" and {inside} item(s) in it" : "")} (`{Brand.Command} undo` brings it back)");
        });
    }

    private void Move(List<string> rest)
    {
        var a = Parse(rest, ["before", "after", "into"], ["up", "down", "out", "to-root"]);
        string? word = a.Positional.Count == 2 && a.Positional[1] is "up" or "down" or "out" ? a.Positional[1] : null; // "move web up"
        var id = word is null ? a.Take("id")[0] : a.Positional[0];
        var ways = new[] { "before", "after", "into" }.Where(a.Has).Concat(new[] { "up", "down", "out", "to-root" }.Where(f => f == word || a.Flag(f))).ToList();
        if (ways.Count != 1) throw new UsageException("use exactly one of --up, --down, --before <id>, --after <id>, --into <folder>, --out, --to-root");
        Mutate(a, (_, root) =>
        {
            var tree = new MenuTree(root);
            tree.Move(id, ways[0] == "to-root" ? "root" : ways[0], a.Get(ways[0]));
            var s = tree.Find(id);
            var parent = s.Parent is null ? null : MenuTree.Id(s.Parent);
            return (new JsonObject { ["id"] = id, ["parent"] = parent, ["position"] = s.Index + 1 }, $"moved {id}: now number {s.Index + 1} in {parent ?? "the top level"}");
        });
    }

    private void Duplicate(List<string> rest)
    {
        var a = Parse(rest);
        var id = a.Take("id")[0];
        Mutate(a, (_, root) =>
        {
            var copy = MenuTree.Id(new MenuTree(root).Duplicate(id));
            return (new JsonObject { ["id"] = copy, ["copyOf"] = id }, $"copied {id} to {copy}");
        });
    }

    private void RunItem(List<string> rest)
    {
        var a = Parse(rest);
        var id = a.Take("id")[0];
        var store = Open();
        var node = new MenuTree(Root(store)).Find(id).Node;
        if (MenuTree.Children(node) is not null) throw new LauncherException($"`{id}` is a folder; run one of its items");
        if (node["action"] is not JsonObject act) throw new LauncherException($"`{id}` has no action");

        if (a.DryRun)
        {
            // show the placeholders, never their values: this output often ends up in logs and chats
            ActionPreparer.Prepare(store.Current.FindNode(id)!.Action!, store.EnvLookup());
            Emit(a, new JsonObject { ["id"] = id, ["action"] = act.DeepClone(), ["dryRun"] = true }, $"would run: {act.ToJsonString(new JsonSerializerOptions(FileJson) { WriteIndented = false })}\nAll its variables are set.");
            return;
        }
        if (Ask("run", id) is null) throw NotRunning();
        Emit(a, new JsonObject { ["id"] = id }, $"started {id}");
    }

    private LauncherException NotRunning() => new(AppIsRunning()
        ? "the app is running but can't be reached: it is an older version. Restart it from its tray icon"
        : $"the app isn't running; start it with `{Brand.Command} app start`");

    private void IconsCmd(List<string> rest)
    {
        var a = Parse(rest, ["limit"]);
        var q = a.TakeOptional() ?? "";
        var all = Catalog.SearchIcons(q).ToList();
        var shown = all.Take(a.Int("limit", 1, 5000) ?? 100).ToList();
        Emit(a, new JsonObject { ["total"] = all.Count, ["icons"] = new JsonArray([.. shown.Select(x => (JsonNode)x)]) },
            shown.Count == 0 ? $"no icon matches `{q}`" : string.Join("\n", shown) + (shown.Count < all.Count ? $"\n({shown.Count} of {all.Count}; narrow the search or use --limit)" : ""));
    }
}
