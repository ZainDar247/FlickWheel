using System.Globalization;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Larp.Core;

namespace Larp.Cli;

/// <summary>The Trigger, Appearance, Behaviour and Advanced tabs, plus the tray menu.</summary>
public sealed partial class CliApp
{
    // ---------------- trigger ----------------
    private static List<JsonObject> Triggers(JsonObject root) =>
        root["trigger"] is JsonArray l ? [.. l.OfType<JsonObject>()] : [(JsonObject)root["trigger"]!];

    private static void StoreTriggers(JsonObject root, List<JsonObject> list)
    {
        var copies = list.Select(t => t.DeepClone()).ToArray();
        root["trigger"] = copies.Length == 1 ? copies[0] : new JsonArray(copies); // one trigger is kept as a plain object
    }

    private static string Describe(JsonObject t)
    {
        var hold = MenuTree.Str(t, "mode") == "hold";
        var what = MenuTree.Str(t, "type") == "keyboard" ? $"keyboard {MenuTree.Str(t, "shortcut")}" : $"mouse {MenuTree.Str(t, "button")}";
        return $"{what}, {(hold ? $"hold {t["holdMs"]?.ToString() ?? "350"} ms" : "press")}";
    }

    private void Trigger(List<string> rest)
    {
        var (sub, r) = SubCommand(rest, "list", "list", "add", "set", "remove");
        var a = sub is "add" or "set" ? Parse(r, ["key", "mouse", "mode", "hold-ms"], ["force"]) : Parse(r);
        if (sub == "list")
        {
            a.Take();
            var list = Triggers(Root(Open()));
            Emit(a, new JsonObject { ["triggers"] = new JsonArray([.. list.Select(t => t.DeepClone())]) }, string.Join("\n", list.Select((t, i) => $"{i + 1}. {Describe(t)}")));
            return;
        }

        var number = sub == "add" ? null : a.Take("number")[0];
        if (sub == "add") { if (!a.Has("mouse")) a.WordAs("key"); a.Take(); }
        if (a.Get("key") is { } k)
        {
            Shortcut parsed;
            try { parsed = Shortcut.Parse(k); } catch (LarpException e) { throw new UsageException(e.Message); }
            if (parsed.TakesOverTyping && !a.Flag("force"))
                throw new LarpException($"`{k}` would stop working for typing in every program while the app runs. Combine it with Ctrl, Alt or Win, or add --force if you really want this");
        }
        var button = a.OneOf("mouse", Catalog.MouseButtons);
        var mode = a.OneOf("mode", "press", "hold");
        var hold = a.Int("hold-ms", 100, 1500);

        Mutate(a, (_, root) =>
        {
            var list = Triggers(root);
            JsonObject t;
            int index;
            if (sub == "add")
            {
                if (a.Has("key") == a.Has("mouse")) throw new UsageException("give either --key \"Ctrl+Alt+Z\" or --mouse middle");
                t = a.Has("key") ? new JsonObject { ["type"] = "keyboard", ["shortcut"] = a.Get("key") } : new JsonObject { ["type"] = "mouse", ["button"] = button };
                t["mode"] = "press";
                list.Add(t);
                index = list.Count;
            }
            else
            {
                if (!int.TryParse(number, out index) || index < 1 || index > list.Count) throw new UsageException($"there is no trigger `{number}`; `larp trigger list` shows the numbers (1 to {list.Count})");
                t = list[index - 1];
            }

            if (sub == "remove")
            {
                if (list.Count == 1) throw new LarpException("this is the only trigger; add another one first, or the menu could no longer be opened");
                list.RemoveAt(index - 1);
                StoreTriggers(root, list);
                return (new JsonObject { ["removed"] = t.DeepClone() }, $"removed trigger {index}: {Describe(t)}");
            }
            if (sub == "set")
            {
                if (!a.AnyValue("key", "mouse", "mode", "hold-ms")) throw new UsageException("nothing to change; give --key, --mouse, --mode or --hold-ms");
                var keyboard = MenuTree.Str(t, "type") == "keyboard";
                if (keyboard ? a.Has("mouse") : a.Has("key")) throw new UsageException($"trigger {index} is a {(keyboard ? "keyboard shortcut" : "mouse button")}; add a new trigger and remove this one instead");
                if (a.Has("key")) t["shortcut"] = a.Get("key");
                if (button is not null) t["button"] = button;
            }
            if (mode is not null) t["mode"] = mode;
            if (hold is not null)
            {
                if (MenuTree.Str(t, "mode") != "hold") throw new UsageException("--hold-ms only matters with --mode hold");
                t["holdMs"] = hold;
            }
            static object Same(JsonObject x) => MenuTree.Str(x, "type") == "mouse" ? MenuTree.Str(x, "button")!.ToLowerInvariant() : Shortcut.Parse(MenuTree.Str(x, "shortcut")!);
            for (var i = 0; i < list.Count; i++)
                if (i != index - 1 && Same(list[i]).Equals(Same(t))) throw new LarpException($"that is already trigger {i + 1}: {Describe(list[i])}");
            if (button is "left" or "right") _warnings.Add($"the {button} button is used constantly; while the app runs, that click goes to the menu instead of other programs");
            StoreTriggers(root, list);
            return (new JsonObject { ["number"] = index, ["trigger"] = t.DeepClone() }, $"trigger {index}: {Describe(t)}");
        });
    }

    // ---------------- appearance ----------------
    private static readonly (string Option, string Key, int Min, int Max, int Default)[] Sizes =
    [
        ("inner-radius", "innerRadius", 30, 140, 64), ("thickness", "thickness", 60, 320, 150),
        ("gap", "gap", 0, 24, 6), ("font-size", "fontSize", 9, 24, 13),
    ];

    private static JsonObject Section(JsonObject root, string key)
    {
        if (root[key] is JsonObject o) return o;
        o = [];
        root[key] = o;
        return o;
    }

    private static string LookOf(JsonObject theme) => MenuTree.Str(theme, "look")?.ToLowerInvariant() is { } l && Catalog.Looks.Contains(l) ? l : Catalog.Looks[0];

    private void Theme(List<string> rest)
    {
        // "theme ocean" and "theme set ocean" mean the preset; in Settings, flat is called Minimal
        rest = [.. rest.Select(x => x.Equals("minimal", StringComparison.OrdinalIgnoreCase) ? "flat" : x)];
        if (rest.Count > 0 && Catalog.Presets.Contains(rest[0].ToLowerInvariant())) rest.Insert(0, "set");
        else if (rest.Count > 0 && Catalog.Looks.Contains(rest[0].ToLowerInvariant())) rest.InsertRange(0, ["set", "--look"]);
        var (sub, r) = SubCommand(rest, "show", "show", "set", "looks", "presets", "reset-colors");
        var a = sub == "set"
            ? Parse(r, ["look", "settings-look", "preset", "mode", "scale", "animation", "accent", "slice-color", "text-color", "clear*", .. Sizes.Select(s => s.Option)])
            : Parse(r);
        if (sub == "set") a.WordAs("preset");
        a.Take();
        switch (sub)
        {
            case "looks":
                Emit(a, new JsonObject { ["looks"] = new JsonArray([.. Catalog.Looks.Select(p => (JsonNode)p)]) }, string.Join("\n", Catalog.Looks));
                return;
            case "presets":
                Emit(a, new JsonObject { ["presets"] = new JsonArray([.. Catalog.Presets.Select(p => (JsonNode)p)]) }, string.Join("\n", Catalog.Presets));
                return;
            case "show":
                var t = Root(Open())["theme"] as JsonObject ?? [];
                var preset = MenuTree.Str(t, "preset")?.ToLowerInvariant() is { } p && Catalog.Presets.Contains(p) ? p : "dark";
                var look = LookOf(t);
                var view = new JsonObject
                {
                    ["look"] = look,
                    ["settingsLook"] = MenuTree.Str(t, "settingsLook") is { } sl ? LookOf(new JsonObject { ["look"] = sl }) : "same",
                    ["preset"] = preset,
                    ["mode"] = MenuTree.Str(t, "mode") ?? ((look == "classic" ? preset is "light" or "flat" : Catalog.LightLooks.Contains(look)) ? "light" : "dark"),
                    ["scalePercent"] = t["scale"] is JsonValue sv && sv.TryGetValue<double>(out var sc) ? Math.Round(sc * 100) : 100,
                };
                foreach (var s in Sizes) view[s.Key] = t[s.Key]?.DeepClone() ?? s.Default;
                view["animation"] = t["animation"]?.DeepClone() ?? true;
                foreach (var c in new[] { "accent", "sliceColor", "textColor" }) view[c] = t[c]?.DeepClone();
                var text = string.Join("\n", view.Select(kv => $"{kv.Key}: {kv.Value?.ToString() ?? (look == "classic" ? "(from the preset)" : "(from the look)")}"))
                    + (look == "classic" ? "" : "\npreset, innerRadius, thickness, gap, fontSize, sliceColor and textColor only apply to the classic look");
                Emit(a, new JsonObject { ["theme"] = view }, text);
                return;
        }

        Mutate(a, (_, root) =>
        {
            var t = Section(root, "theme");
            if (sub == "reset-colors")
            {
                foreach (var k in Catalog.ColorKeys) t.Remove(k);
                return (new JsonObject { ["theme"] = t.DeepClone() }, "colours are back to the preset's own");
            }

            var before = t.ToJsonString();
            var any = false;
            void Put(string key, JsonNode? v) { if (v is null) return; t[key] = v; any = true; }
            var look = a.OneOf("look", Catalog.Looks);
            Put("look", look);
            if (a.OneOf("settings-look", ["same", .. Catalog.Looks]) is { } window)
            {
                if (window == "same") { t.Remove("settingsLook"); any = true; } else Put("settingsLook", window);
            }
            if (a.OneOf("preset", Catalog.Presets) is { } preset)
            {
                if (look is null && LookOf(t) != "classic")
                {
                    Put("look", "classic"); // the colour themes are part of it, so that is what was asked for
                    _warnings.Add("switched to the classic look, which the colour themes belong to; `larp theme quiet` goes back");
                }
                foreach (var k in Catalog.ColorKeys) t.Remove(k); // a preset starts from its own colours, as in Settings
                Put("preset", preset);
            }
            Put("mode", a.OneOf("mode", "dark", "light"));
            if (a.Int("scale", 40, 150) is { } scale) Put("scale", scale / 100m);
            foreach (var s in Sizes) if (a.Int(s.Option, s.Min, s.Max) is { } n) Put(s.Key, n);
            if (a.Bool("animation") is { } anim) Put("animation", anim);
            foreach (var (option, key) in new[] { ("accent", "accent"), ("slice-color", "sliceColor"), ("text-color", "textColor") })
                if (a.Get(option) is { } c) Put(key, CheckColor(option, c));
            foreach (var c in a.All("clear").SelectMany(v => v.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)))
            {
                t.Remove(c switch
                {
                    "accent" => "accent", "slice-color" => "sliceColor", "text-color" => "textColor", "mode" => "mode",
                    _ => throw new UsageException($"--clear takes accent, slice-color, text-color or mode, not `{c}`"),
                });
                any = true;
            }
            if (!any) throw new UsageException("nothing to change; give at least one option");
            return (new JsonObject { ["theme"] = t.DeepClone() }, before == t.ToJsonString() ? "the theme already looks like that" : "theme changed");
        });
    }

    // ---------------- behaviour ----------------
    private void BehaviorCmd(List<string> rest)
    {
        var (sub, r) = SubCommand(rest, "show", "show", "set");
        var a = sub == "set" ? Parse(r, ["activation", "dwell-ms", "warp-cursor", "move-ring", "check-updates"]) : Parse(r);
        a.Take();

        static JsonObject View(JsonObject root)
        {
            var b = root["behavior"] as JsonObject;
            return new JsonObject
            {
                ["activation"] = MenuTree.Str(b, "activation") ?? "hover",
                ["dwellMs"] = b?["dwellMs"]?.DeepClone() ?? 300,
                ["warpCursor"] = b?["warpCursor"]?.DeepClone() ?? true,
                ["moveRing"] = b?["moveRing"]?.DeepClone() ?? false,
                ["checkForUpdates"] = b?["checkForUpdates"]?.DeepClone() ?? true,
            };
        }
        static string Text(JsonObject v) => string.Join("\n", v.Select(kv => $"{kv.Key}: {kv.Value}"));

        if (sub == "show")
        {
            var v = View(Root(Open()));
            var text = Text(v);
            Emit(a, new JsonObject { ["behavior"] = v }, text);
            return;
        }
        if (!a.AnyValue("activation", "dwell-ms", "warp-cursor", "move-ring", "check-updates")) throw new UsageException("nothing to change; give --activation, --dwell-ms, --warp-cursor, --move-ring or --check-updates");
        Mutate(a, (_, root) =>
        {
            var b = Section(root, "behavior");
            if (a.OneOf("activation", "hover", "click") is { } act) b["activation"] = act;
            if (a.Int("dwell-ms", 0, 1000) is { } ms)
            {
                b["dwellMs"] = ms;
                if (ms == 0) _warnings.Add("with a hover time of 0, any pointer movement can start an action");
            }
            if (a.Bool("warp-cursor") is { } warp) b["warpCursor"] = warp;
            if (a.Bool("move-ring") is { } move) b["moveRing"] = move;
            if (a.Bool("check-updates") is { } check) b["checkForUpdates"] = check;
            var v = View(root);
            return (new JsonObject { ["behavior"] = v }, Text(v));
        });
    }

    // ---------------- start with Windows ----------------
    private static string AppExe => Path.Combine(AppContext.BaseDirectory, "productivity.larp.exe");
    private static string RequireAppExe() => File.Exists(AppExe) ? AppExe
        : throw new LarpException($"productivity.larp.exe is not next to this CLI ({AppContext.BaseDirectory}); use the larp.exe in the app's own folder");

    private void Startup(List<string> rest)
    {
        var (sub, r) = SubCommand(rest, "status", "status", "on", "off");
        var a = Parse(r);
        a.Take();
        if (!OperatingSystem.IsWindows()) throw new LarpException("starting at sign-in is only available on Windows");
        if (sub != "status" && a.DryRun) { Emit(a, new JsonObject { ["dryRun"] = true }, $"would turn start at sign-in {sub}"); return; }
        if (sub != "status") Autostart.Set(RequireAppExe(), sub == "on");
        var on = Autostart.IsEnabled(AppExe);
        Emit(a, new JsonObject { ["enabled"] = on }, on ? "starts when you sign in to Windows" : "does not start when you sign in");
    }

    /// <summary>Works without the running app: the installer closes and restarts it.</summary>
    private void Update(List<string> rest)
    {
        var (sub, r) = SubCommand(rest, "check", "check", "install");
        var a = Parse(r);
        a.Take();
        var updater = new Updater();
        var found = updater.CheckAsync().GetAwaiter().GetResult();
        var data = new JsonObject { ["current"] = updater.Current, ["available"] = found?.Version, ["installed"] = updater.Installed };
        if (found is null) { Emit(a, data, $"you have the newest version ({updater.Current})"); return; }
        if (sub == "check")
        {
            Emit(a, data, $"version {found.Version} is available (you have {updater.Current})\n" + (updater.Installed ? "install it with `larp update install`"
                : "this copy was built from the source code: get the newer source code and run start.cmd"));
            return;
        }
        if (a.DryRun) { data["dryRun"] = true; Emit(a, data, $"would install version {found.Version}"); return; }
        updater.InstallAsync(found).GetAwaiter().GetResult();
        data["installing"] = true;
        Emit(a, data, $"installing version {found.Version}; if the app was running, it restarts by itself in a moment");
    }

    /// <summary>Whether `larp` can be typed in any terminal. The app and the installer turn it on; this is for changing it.</summary>
    private void PathCmd(List<string> rest)
    {
        var (sub, r) = SubCommand(rest, "status", "status", "on", "off");
        var a = Parse(r);
        a.Take();
        if (!OperatingSystem.IsWindows()) throw new LarpException("changing the PATH is only available on Windows");
        var folder = Path.TrimEndingDirectorySeparator(AppContext.BaseDirectory);
        if (sub != "status" && a.DryRun) { Emit(a, new JsonObject { ["dryRun"] = true, ["folder"] = folder }, $"would turn {sub} typing `larp` in any terminal"); return; }
        if (sub == "on") CliOnPath.Register(folder, force: true);
        if (sub == "off") CliOnPath.Unregister(folder);
        var on = CliOnPath.IsRegistered(folder);
        Emit(a, new JsonObject { ["onPath"] = on, ["folder"] = folder },
            on ? $"on: type `larp` in any terminal opened from now on\n{folder}" : $"off: use the full path\n{Path.Combine(folder, "larp.exe")}");
    }

    // ---------------- .env ----------------
    [GeneratedRegex("^[A-Za-z_][A-Za-z0-9_]*$")] private static partial Regex EnvName();

    private void Env(List<string> rest)
    {
        var (sub, r) = SubCommand(rest, "list", "list", "set", "unset");
        var a = sub == "set" ? Parse(r, flags: ["stdin"]) : Parse(r);
        var store = Open();
        var file = Path.Combine(store.Dir, ".env");
        var lines = File.Exists(file) ? [.. File.ReadAllLines(file)] : new List<string>();
        static string? KeyOf(string line) => DotEnv.Parse(line).Select(x => x.Key).FirstOrDefault();

        if (sub == "list")
        {
            a.Take();
            var mine = lines.Select(KeyOf).OfType<string>().Distinct().ToList();
            var look = store.EnvLookup();
            var used = store.LoadError is null ? ConfigLint.Variables(store.RawText()).Distinct().ToList() : [];
            var rows = mine.Union(used, StringComparer.OrdinalIgnoreCase).Order(StringComparer.OrdinalIgnoreCase)
                .Select(n => (Name: n, Set: look(n) is not null, InFile: mine.Contains(n, StringComparer.OrdinalIgnoreCase), Used: used.Contains(n, StringComparer.OrdinalIgnoreCase))).ToList();
            Emit(a, new JsonObject
            {
                ["file"] = file,
                ["variables"] = new JsonArray([.. rows.Select(x => (JsonNode)new JsonObject { ["name"] = x.Name, ["set"] = x.Set, ["inEnvFile"] = x.InFile, ["usedInConfig"] = x.Used })]),
            }, rows.Count == 0 ? "no variables" : string.Join("\n", rows.Select(x =>
                $"{x.Name}  {(x.Set ? x.InFile ? "set in .env" : "set outside .env" : "MISSING")}{(x.Used ? "" : ", not used by the menu")}")) + "\n(values are never shown)");
            return;
        }

        string name, value = "";
        if (sub == "unset") name = a.Take("name")[0];
        else if (a.Flag("stdin")) { name = a.Take("name")[0]; value = stdin.ReadToEnd().TrimStart('\uFEFF').TrimEnd('\r', '\n'); }
        else { var p = a.Take("name", "value"); (name, value) = (p[0], p[1]); }
        if (!EnvName().IsMatch(name)) throw new UsageException("a variable name may only contain letters, digits and underscore, and can't start with a digit");
        if (value.Contains('\n') || value.Contains('\r')) throw new UsageException("a value must be a single line");
        if (a.DryRun) { Emit(a, new JsonObject { ["name"] = name, ["dryRun"] = true }, $"would {sub} {name}"); return; }

        using var _ = Lock(store.Dir);
        lines = File.Exists(file) ? [.. File.ReadAllLines(file)] : [];
        bool Same(string l) => string.Equals(KeyOf(l), name, StringComparison.OrdinalIgnoreCase);
        var at = lines.FindIndex(l => Same(l));
        if (sub == "unset" && at < 0) throw new LarpException($"`{name}` is not in {file}");
        lines.RemoveAll(l => Same(l));
        if (sub == "set")
        {
            // the reader trims blanks and one pair of quotes, so wrap a value that would lose something
            var wrap = value != value.Trim() || (value.Length > 1 && value[0] is '"' or '\'' && value[^1] == value[0]);
            lines.Insert(at < 0 ? lines.Count : at, $"{name}={(wrap ? $"\"{value}\"" : value)}");
        }
        var tmp = file + ".tmp";
        File.WriteAllLines(tmp, lines);
        File.Move(tmp, file, overwrite: true);
        Emit(a, new JsonObject { ["name"] = name, ["file"] = file }, sub == "set" ? $"{name} is set" : $"{name} is removed");
    }

    // ---------------- whole config ----------------
    private void ConfigCmd(List<string> rest)
    {
        var (sub, r) = SubCommand(rest, "show", "show", "path", "apply", "reset", "reload", "open-folder");
        var a = sub == "reset" ? Parse(r, flags: ["force"]) : Parse(r);
        if (sub != "apply") a.Take();
        switch (sub)
        {
            case "show":
                var s = Open();
                if (a.Json) Emit(a, new JsonObject { ["config"] = Root(s) }, "");
                else stdout.WriteLine(s.RawText()); // as stored, even when broken, so it can be repaired
                break;
            case "path":
                var o = Open();
                Emit(a, new JsonObject { ["configDir"] = o.Dir, ["config"] = o.ConfigPath, ["env"] = Path.Combine(o.Dir, ".env"), ["images"] = Path.Combine(o.Dir, ImageLoader.FolderName), ["backups"] = o.BackupDir },
                    $"config:  {o.ConfigPath}\nenv:     {Path.Combine(o.Dir, ".env")}\nimages:  {Path.Combine(o.Dir, ImageLoader.FolderName)}\nbackups: {o.BackupDir}");
                break;
            case "apply": Replace(a, ReadInput(a.Take("file or -")[0]), "applied the new configuration"); break;
            case "reload": Replace(a, null, "checked and reloaded config.json"); break;
            case "reset":
                if (!a.Flag("force") && !a.DryRun) throw new LarpException("this replaces your whole menu and settings with the starter example; add --force to do it (`larp undo` brings yours back)");
                Replace(a, DefaultConfig.Json, "back to the starter menu");
                break;
            case "open-folder":
                var dir = Open().Dir;
                if (!a.DryRun) ActionRunner.Run(new OpenPrepared(dir));
                Emit(a, new JsonObject { ["configDir"] = dir }, dir);
                break;
        }
    }

    /// <summary>Replace the whole file (null = re-save what is on disk). Works on a broken config too: that is how it gets repaired.</summary>
    private void Replace(Args a, string? json, string done)
    {
        using var _ = Lock(AppPaths.Resolve(_configDir).Dir);
        var store = Open();
        Commit(a, store, json ?? store.RawText(), [], done);
    }

    private void Validate(List<string> rest)
    {
        var a = Parse(rest);
        var source = a.TakeOptional();
        var store = Open();
        var json = source is null ? store.RawText() : ReadInput(source);
        var issues = ConfigLint.Errors(json);
        var bad = issues.Count > 0;
        if (!bad) issues = ConfigLint.Warnings(json, store);
        var text = string.Join("\n", issues.Select(i => $"{i.Level}: {i.Where}: {i.Message}"));
        if (bad && !a.Json) throw new LarpException("the config has errors\n" + text);
        if (bad)
        {
            throw new LarpException(string.Join("; ", issues.Select(i => $"{i.Where}: {i.Message}")));
        }
        Emit(a, new JsonObject { ["issues"] = new JsonArray([.. issues.Select(i => (JsonNode)new JsonObject { ["level"] = i.Level, ["where"] = i.Where, ["message"] = i.Message })]) },
            issues.Count == 0 ? "the config is valid, no problems found" : $"the config is valid, with {issues.Count} warning(s)\n{text}");
    }

    // ---------------- backups ----------------
    private void Backup(List<string> rest)
    {
        var (sub, r) = SubCommand(rest, "list", "list", "restore");
        var a = Parse(r);
        var pick = sub == "restore" ? a.Take("number or name")[0] : null;
        if (pick is null) a.Take();
        using var _ = pick is null ? null : Lock(AppPaths.Resolve(_configDir).Dir);
        var store = Open();
        var files = store.Backups();
        if (pick is null)
        {
            var now = store.RawText();
            Emit(a, new JsonObject
            {
                ["folder"] = store.BackupDir,
                ["backups"] = new JsonArray([.. files.Select((f, i) => (JsonNode)new JsonObject { ["number"] = i + 1, ["name"] = Path.GetFileName(f), ["saved"] = SavedAt(f), ["items"] = CountItems(f), ["current"] = File.ReadAllText(f) == now })]),
            }, files.Count == 0 ? "no backups yet" : string.Join("\n", files.Select((f, i) => $"{i + 1}. {SavedAt(f)}  {CountItems(f)} items{(File.ReadAllText(f) == now ? "  (same as now)" : "")}")));
            return;
        }
        var file = int.TryParse(pick, NumberStyles.None, CultureInfo.InvariantCulture, out var n) && n >= 1 && n <= files.Count
            ? files[n - 1]
            : files.FirstOrDefault(f => Path.GetFileName(f).Equals(pick, StringComparison.OrdinalIgnoreCase))
              ?? throw new LarpException($"no backup `{pick}`; `larp backup list` shows them");
        Commit(a, store, File.ReadAllText(file), new JsonObject { ["restored"] = Path.GetFileName(file) }, $"restored {Path.GetFileName(file)}");
    }

    private static string SavedAt(string file) =>
        DateTime.TryParseExact(Path.GetFileNameWithoutExtension(file), "'config-'yyyyMMdd-HHmmss-fff", CultureInfo.InvariantCulture, DateTimeStyles.None, out var t)
            ? t.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture) : Path.GetFileName(file);

    private static int CountItems(string file)
    {
        try { return MenuTree.Walk((JsonArray)JsonNode.Parse(File.ReadAllText(file))!["menu"]!).Count(); }
        catch (Exception e) when (e is System.Text.Json.JsonException or InvalidCastException or NullReferenceException or IOException) { return 0; }
    }

    /// <summary>
    /// Step through the saved versions. A restored version is itself saved again, so where we are in the history is
    /// remembered in a small file; it only counts while the config is still exactly what the last step restored.
    /// </summary>
    private void Undo(List<string> rest, bool back)
    {
        var a = Parse(rest);
        a.Take();
        using var _ = Lock(AppPaths.Resolve(_configDir).Dir);
        var store = Open();
        var now = store.RawText();
        var files = store.Backups().ToList();
        var stateFile = Path.Combine(store.Dir, ".larp-undo");
        var at = -1;
        var redo = new List<string>();
        if (File.Exists(stateFile))
        {
            var names = File.ReadAllLines(stateFile);
            var i = names.Length == 0 ? -1 : files.FindIndex(f => Path.GetFileName(f) == names[0]);
            if (i >= 0 && File.ReadAllText(files[i]) == now) { at = i; redo = [.. names.Skip(1)]; }
        }

        string? target;
        if (back)
        {
            target = files.Skip(at + 1).FirstOrDefault(f => File.ReadAllText(f) != now) ?? throw new LarpException("there is no earlier version to go back to");
            var here = at >= 0 ? files[at] : files.FirstOrDefault(f => File.ReadAllText(f) == now);
            if (here is not null) redo.Insert(0, Path.GetFileName(here));
        }
        else
        {
            target = redo.Count == 0 ? null : files.FirstOrDefault(f => Path.GetFileName(f) == redo[0]);
            if (target is null) throw new LarpException("there is nothing to redo");
            redo.RemoveAt(0);
        }
        Commit(a, store, File.ReadAllText(target), new JsonObject { ["restored"] = Path.GetFileName(target), ["saved"] = SavedAt(target) },
            $"{(back ? "went back" : "went forward")} to the version of {SavedAt(target)} ({CountItems(target)} items). {(back ? "`larp undo` goes back further, `larp redo` returns" : "`larp undo` goes back again")}");
        if (!a.DryRun) File.WriteAllLines(stateFile, [Path.GetFileName(target), .. redo]);
    }

    // ---------------- the app itself ----------------
    private void App(List<string> rest)
    {
        var (sub, r) = SubCommand(rest, "status", "status", "start", "restart", "quit", "settings", "menu");
        var a = Parse(r);
        a.Take();
        var reply = Ask("ping");
        if (sub == "status")
        {
            var some = reply is not null || AppIsRunning();
            Emit(a, new JsonObject { ["running"] = some, ["reachable"] = reply is not null, ["pid"] = reply?.Pid, ["configDir"] = AppPaths.Resolve(_configDir).Dir, ["configError"] = reply?.LoadError },
                reply is not null ? $"running (process {reply.Pid})" + (reply.LoadError is { } e ? $"\nit is using the starter menu because: {e}" : "")
                : some ? "running, but not reachable: it is an older version or uses another config folder" : "not running");
            return;
        }
        if (a.DryRun) { Emit(a, new JsonObject { ["dryRun"] = true }, $"would {sub} the app"); return; }

        switch (sub)
        {
            case "start":
                if (reply is null) reply = Start(background: true);
                Emit(a, new JsonObject { ["pid"] = reply.Pid }, $"running in the tray (process {reply.Pid})");
                break;
            case "settings":
                if (reply is null) reply = Start(background: false); else Ask("settings");
                Emit(a, new JsonObject { ["pid"] = reply.Pid }, "the Settings window is open");
                break;
            case "menu":
                if (Ask("menu") is null) throw NotRunning();
                Emit(a, [], "the menu is open at the cursor");
                break;
            case "restart":
                if (Ask("restart") is null) throw NotRunning();
                var old = reply!.Pid;
                reply = WaitFor(p => p is not null && p.Pid != old) ?? throw new LarpException("the app did not come back within 30 seconds");
                Emit(a, new JsonObject { ["pid"] = reply.Pid }, $"restarted (process {reply.Pid})");
                break;
            case "quit":
                if (Ask("quit") is null) throw NotRunning();
                if (WaitFor(p => p is null && !AppIsRunning(), out var gone) is not null || !gone) throw new LarpException("the app did not quit within 30 seconds");
                Emit(a, [], "the app has quit");
                break;
        }
    }

    private ControlResponse Start(bool background)
    {
        if (AppIsRunning()) throw NotRunning();
        var exe = RequireAppExe();
        // the app reads its config folder from the environment, which the new process inherits
        if (_configDir is not null) Environment.SetEnvironmentVariable(AppPaths.ConfigDirVariable, Path.GetFullPath(_configDir));
        if (!OperatingSystem.IsWindows()) throw new LarpException("the app only runs on Windows");
        try { DetachedLauncher.Start(exe, null, background ? Autostart.BackgroundFlag : ""); }
        catch (System.ComponentModel.Win32Exception e) { throw new LarpException($"could not start {exe}: {e.Message}"); }
        return WaitFor(p => p is not null) ?? throw new LarpException("the app was started but did not answer within 30 seconds");
    }

    private ControlResponse? WaitFor(Func<ControlResponse?, bool> ready) => WaitFor(ready, out _);

    private ControlResponse? WaitFor(Func<ControlResponse?, bool> ready, out bool met)
    {
        var until = DateTime.UtcNow.AddSeconds(30);
        while (DateTime.UtcNow < until)
        {
            ControlResponse? p = null;
            try { p = Ask("ping"); } catch (LarpException) { /* starting up or shutting down */ }
            if (ready(p)) { met = true; return p; }
            Thread.Sleep(200);
        }
        met = false;
        return null;
    }

    /// <summary>The guides behind the ? buttons in Settings, as text; --open shows one there, with its video.</summary>
    private void Howto(List<string> rest)
    {
        var a = Parse(rest, flags: ["open"]);
        var query = string.Join(' ', a.Words);
        static JsonObject Brief(Catalog.Guide g) => new() { ["id"] = g.Id, ["title"] = g.Title, ["summary"] = g.Summary };
        static string Line(Catalog.Guide g) => $"  {g.Id,-17} {g.Title}";

        if (query == "")
        {
            if (a.Flag("open")) { OpenGuide("list"); Emit(a, [], "the guides are open in the Settings window"); return; }
            Emit(a, new JsonObject { ["guides"] = new JsonArray([.. Catalog.Guides.Select(g => (JsonNode)Brief(g))]) },
                string.Join("\n", Catalog.Guides.Select(Line)) + "\n\n`larp howto <name or words>` shows the steps; add --open to watch the video in Settings.");
            return;
        }
        var found = Catalog.Guides.FirstOrDefault(g => g.Id.Equals(query, StringComparison.OrdinalIgnoreCase)) is { } exact ? [exact] : Catalog.SearchGuides(query).ToList();
        if (found.Count == 0) throw new LarpException($"no guide about `{query}`; `larp howto` lists them all");
        if (found.Count > 1 && !a.Flag("open"))
        {
            Emit(a, new JsonObject { ["guides"] = new JsonArray([.. found.Select(g => (JsonNode)Brief(g))]) }, $"{found.Count} guides:\n" + string.Join("\n", found.Select(Line)));
            return;
        }
        var guide = found[0];
        if (a.Flag("open")) { OpenGuide(guide.Id); Emit(a, new JsonObject { ["id"] = guide.Id }, $"\"{guide.Title}\" is open in the Settings window"); return; }
        var data = Brief(guide);
        data["steps"] = new JsonArray([.. guide.Steps.Select(s => (JsonNode)s)]);
        data["commands"] = new JsonArray([.. guide.Commands.Select(s => (JsonNode)s)]);
        Emit(a, new JsonObject { ["guide"] = data }, $"{guide.Title}\n{guide.Summary}\n\nIn the Settings window\n" + string.Join("\n", guide.Steps.Select((s, i) => $"  {i + 1}. {s}"))
            + "\n\nWith this command\n" + string.Join("\n", guide.Commands.Select(c => "  " + c)) + $"\n\nWatch it: larp howto {guide.Id} --open");
    }

    private void OpenGuide(string id)
    {
        if (Ask("ping") is null) Start(background: false);
        if (Ask("guide", id) is null) throw NotRunning();
    }

    private void Docs(List<string> rest)
    {
        var a = Parse(rest);
        stdout.WriteLine(Catalog.Text(a.TakeOptional() switch
        {
            null or "guide" => "GUIDE.md",
            "ai" => "AI.md",
            var other => throw new UsageException($"there is no `{other}` document; use guide or ai"),
        }));
    }
}
