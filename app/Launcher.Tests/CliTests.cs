using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Launcher.Cli;
using Launcher.Core;
using Launcher.Web;
using Xunit;

namespace Launcher.Tests;

/// <summary>Runs the real CLI in-process against a throwaway config folder.</summary>
public sealed class CliBox : IDisposable
{
    public TempDir Temp { get; } = new();
    public string Dir => Path.Combine(Temp.Path, "cfg");
    public string ConfigFile => Path.Combine(Dir, "config.json");

    /// <summary>Starts from the example menu.</summary>
    public CliBox() { Directory.CreateDirectory(Dir); File.WriteAllText(ConfigFile, Example.Json); }

    public (int Code, string Out, string Err) Raw(string? input, params string[] args)
    {
        var o = new StringWriter { NewLine = "\n" }; var e = new StringWriter { NewLine = "\n" };
        var code = new CliApp(o, e, new StringReader(input ?? ""), 50).Run([.. args.TakeWhile(a => a != "--"), "--config-dir", Dir, .. args.SkipWhile(a => a != "--")]);
        return (code, o.ToString(), e.ToString());
    }

    public JsonObject Ok(params string[] args) => OkIn(null, args);
    public JsonObject OkIn(string? input, params string[] args)
    {
        var r = Raw(input, [.. args, "--json"]);
        Assert.True(r.Code == 0, r.Out + r.Err);
        return (JsonObject)JsonNode.Parse(r.Out)!;
    }

    public string Fails(int code, params string[] args)
    {
        var before = File.Exists(ConfigFile) ? File.ReadAllText(ConfigFile) : null;
        var r = Raw(null, [.. args, "--json"]);
        Assert.True(r.Code == code, $"exit {r.Code}: {r.Out}{r.Err}");
        if (before is not null) Assert.Equal(before, File.ReadAllText(ConfigFile)); // a failure never changes anything
        var j = JsonNode.Parse(r.Out)!;
        Assert.False((bool)j["ok"]!);
        return (string)j["error"]!;
    }

    public JsonObject Item(string id) => (JsonObject)Ok("show", id)["item"]!;
    public Config Config() => ConfigParser.Parse(File.ReadAllText(ConfigFile));
    public void Dispose() => Temp.Dispose();
}

public class CliMenuTests : IDisposable
{
    private readonly CliBox _c = new();
    public void Dispose() => _c.Dispose();

    [Fact] public void Adds_every_kind_of_action_and_works_out_the_type()
    {
        _c.Ok("add", "item", "--label", "Srv", "--file", @"C:\a.rdp", "--arg", "/admin", "--arg", "/multimon");
        _c.Ok("add", "item", "--label", "Docs", "--path", @"C:\docs");
        _c.Ok("add", "item", "--label", "Site", "--url", "https://example.com");
        _c.Ok("add", "item", "--label", "Prog", "--command", "notepad.exe", "--arg=--x", "--cwd", @"C:\", "--hidden", "true");
        _c.Ok("add", "item", "--label", "Dev", "--command", "npm run dev", "--terminal", "true", "--shell", "cmd", "--keep-open", "false");
        _c.Ok("add", "item", "--label", "Prefs", "--type", "settings");
        _c.Ok("add", "item", "--label", "Unstick", "--type", "close-stuck");
        var c = _c.Config();
        Assert.Equal(["/admin", "/multimon"], Assert.IsType<RdpAction>(c.FindNode("srv")!.Action).Args);
        Assert.IsType<OpenAction>(c.FindNode("docs")!.Action);
        Assert.IsType<UrlAction>(c.FindNode("site")!.Action);
        var prog = Assert.IsType<RunAction>(c.FindNode("prog")!.Action);
        Assert.Equal(["--x"], prog.Args); Assert.True(prog.Hidden); Assert.Equal(@"C:\", prog.Cwd);
        var dev = Assert.IsType<RunAction>(c.FindNode("dev")!.Action);
        Assert.True(dev.Terminal); Assert.Equal("cmd", dev.Shell); Assert.False(dev.KeepOpen);
        Assert.IsType<SettingsAction>(c.FindNode("prefs")!.Action);
        Assert.IsType<CloseStuckAction>(c.FindNode("unstick")!.Action);
    }

    [Fact] public void Places_items_and_makes_unique_ids()
    {
        Assert.Equal("office", (string)_c.Ok("add", "folder", "--label", "Office")["id"]!);
        Assert.Equal("office-2", (string)_c.Ok("add", "folder", "--label", "Office")["id"]!);
        _c.Ok("add", "item", "--label", "A", "--url", "https://a.b", "--parent", "office");
        _c.Ok("add", "item", "--label", "B", "--url", "https://a.b", "--before", "a");
        _c.Ok("add", "item", "--label", "C", "--url", "https://a.b", "--after", "b");
        Assert.Equal(["b", "c", "a"], _c.Config().FindNode("office")!.Children!.Select(n => n.Id));
        Assert.Contains("not a folder", _c.Fails(1, "add", "folder", "--label", "X", "--parent", "a"));
        Assert.Contains("already used", _c.Fails(1, "add", "folder", "--label", "X", "--id", "a"));
    }

    [Fact] public void Adds_a_whole_subtree_from_json_and_fills_missing_ids()
    {
        var r = _c.OkIn("""[{"label":"Work","children":[{"label":"Mail","action":{"type":"url","url":"https://m.x"}}]},{"label":"Work"}]""", "add", "json", "-", "--before", "rdp");
        Assert.Equal(["work", "work-2"], r["ids"]!.AsArray().Select(x => (string)x!));
        Assert.Equal(["work", "work-2", "rdp"], _c.Config().Menu.Take(3).Select(n => n.Id));
        Assert.NotNull(_c.Config().FindNode("mail"));
        Assert.Contains("duplicate", Assert.Throws<Xunit.Sdk.TrueException>(() => _c.OkIn("""{"id":"rdp"}""", "add", "json", "-")).Message);
    }

    [Fact] public void Set_changes_only_what_was_asked_and_keeps_unknown_keys()
    {
        var root = (JsonObject)JsonNode.Parse(Example.Json)!;
        root["future"] = 1; root["menu"]![2]!["futureKey"] = "keep";
        _c.OkIn(root.ToJsonString(), "config", "apply", "-");
        _c.Ok("set", "web", "--label", "Größe 🙂", "--color", "#ff0000", "--icon", "shield-check");
        var web = _c.Item("web");
        Assert.Equal(("Größe 🙂", "ShieldCheck", "keep"), ((string)web["label"]!, (string)web["icon"]!, (string)web["futureKey"]!));
        Assert.Equal("https://github.com", (string)web["action"]!["url"]!);
        Assert.Contains("\"future\": 1", File.ReadAllText(_c.ConfigFile));
        _c.Ok("set", "web", "--clear", "color,label");
        Assert.False(_c.Item("web").ContainsKey("color"));
    }

    [Fact] public void Switching_action_type_or_run_mode_drops_options_that_no_longer_apply()
    {
        Assert.Contains("add --type", _c.Fails(2, "set", "web", "--path", @"C:\x"));
        _c.Ok("set", "web", "--type", "open", "--path", @"C:\x");
        Assert.False(((JsonObject)_c.Item("web")["action"]!).ContainsKey("url"));
        _c.Ok("set", "app-notepad", "--arg", "a.txt", "--hidden", "true");
        _c.Ok("set", "app-notepad", "--terminal", "true", "--shell", "pwsh");
        var act = (JsonObject)_c.Item("app-notepad")["action"]!;
        Assert.False(act.ContainsKey("args") || act.ContainsKey("hidden"));
        Assert.Contains("--command", _c.Fails(2, "set", "app-notepad", "--arg", "x"));
        _c.Ok("set", "app-notepad", "--terminal", "false");
        Assert.False(((JsonObject)_c.Item("app-notepad")["action"]!).ContainsKey("shell"));
    }

    [Fact] public void Deleting_a_full_folder_needs_force_and_undo_brings_it_back()
    {
        Assert.Contains("--force", _c.Fails(1, "remove", "rdp"));
        Assert.Contains("--force", _c.Fails(1, "set", "rdp", "--kind", "item", "--type", "settings"));
        var before = File.ReadAllText(_c.ConfigFile);
        _c.Ok("remove", "rdp", "--force");
        Assert.Null(_c.Config().FindNode("rdp-admin-1"));
        _c.Ok("undo");
        Assert.Equal(before, File.ReadAllText(_c.ConfigFile));
        _c.Ok("redo");
        Assert.Null(_c.Config().FindNode("rdp"));
        _c.Fails(1, "redo");
    }

    [Fact] public void Undo_walks_back_step_by_step_and_redo_walks_forward()
    {
        string[] Labels() => [.. _c.Config().Menu.Skip(5).Select(n => n.Label!)];
        foreach (var x in new[] { "A", "B", "C" }) _c.Ok("add", "folder", x);
        _c.Ok("undo"); Assert.Equal(["A", "B"], Labels());
        _c.Ok("undo"); Assert.Equal(["A"], Labels());
        _c.Ok("undo", "--dry-run"); Assert.Equal(["A"], Labels());
        _c.Ok("redo"); Assert.Equal(["A", "B"], Labels());
        _c.Ok("undo"); _c.Ok("undo"); Assert.Empty(Labels());
        _c.Fails(1, "undo");
        _c.Ok("redo"); _c.Ok("redo"); _c.Ok("redo"); Assert.Equal(["A", "B", "C"], Labels());
        _c.Ok("undo"); _c.Ok("add", "folder", "D"); // a new change ends the redo chain
        _c.Fails(1, "redo");
        _c.Ok("undo"); Assert.Equal(["A", "B"], Labels());
    }

    [Fact] public void The_very_first_change_to_a_new_menu_can_be_undone()
    {
        Directory.Delete(_c.Dir, recursive: true);
        _c.Ok("add", "folder", "Work");
        _c.Ok("undo");
        Assert.Equal(DefaultConfig.Json, File.ReadAllText(_c.ConfigFile));
    }

    [Fact] public void First_guesses_work_or_point_the_right_way()
    {
        Assert.Equal("work", (string)_c.Ok("add", "folder", "Work")["id"]!);
        _c.Ok("add", "item", "Mail", "--url", "https://a.b", "--parent", "work");
        _c.Ok("ls"); _c.Ok("edit", "mail", "--label", "Post"); _c.Ok("cp", "mail"); _c.Ok("rm", "mail-2");
        _c.Ok("move", "work", "up"); _c.Ok("theme", "ocean"); _c.Ok("theme", "customize", "icon-size", "120%", "centerSize", "90"); _c.Ok("trigger", "add", "Ctrl+Alt+K");
        Assert.Equal(120, (int)_c.Ok("theme", "show")["theme"]!["custom"]!["iconSize"]!);
        _c.Ok("trigger", "rm", "2");
        Assert.Contains("--parent", _c.Fails(2, "add", "item", "X", "--url", "https://a.b", "--folder", "work"));
        Assert.Contains("--label", _c.Fails(2, "set", "mail", "--name", "x"));
        _c.Fails(2, "folder", "x");
    }

    [Fact] public void Adding_something_that_will_not_work_says_so_at_once()
    {
        Assert.Contains("not found", _c.Ok("add", "item", "Doc", "--path", @"C:\nope\nope.txt")["warnings"]![0]!.ToString());
        Assert.Contains("APP_T_NOPE", _c.Ok("set", "web", "--url", "https://${APP_T_NOPE}")["warnings"]![0]!.ToString());
        Assert.False(_c.Ok("add", "folder", "Empty").ContainsKey("warnings"));
    }

    [Fact] public void Moves_like_the_settings_window()
    {
        string[] Top() => [.. _c.Config().Menu.Select(n => n.Id)];
        _c.Ok("move", "web", "--up");
        Assert.Equal(["rdp", "web", "apps", "downloads", "settings"], Top());
        _c.Ok("move", "web", "--down");
        _c.Ok("move", "web", "--into", "rdp-admin");
        Assert.Equal("web", _c.Config().FindNode("rdp-admin")!.Children![^1].Id);
        _c.Ok("move", "web", "--out");
        Assert.Equal(["rdp-admin", "web", "rdp-other"], _c.Config().FindNode("rdp")!.Children!.Select(n => n.Id));
        _c.Ok("move", "web", "--to-root");
        Assert.Equal("web", Top()[^1]);
        _c.Ok("move", "web", "--before", "rdp");
        Assert.Equal("web", Top()[0]);
        Assert.Contains("into or next to itself", _c.Fails(1, "move", "rdp", "--into", "rdp-admin"));
        Assert.Contains("already first", _c.Fails(1, "move", "web", "--up"));
        _c.Fails(2, "move", "web", "--up", "--down");
    }

    [Fact] public void Duplicates_a_subtree_with_fresh_ids()
    {
        var id = (string)_c.Ok("duplicate", "rdp-admin")["id"]!;
        var c = _c.Config();
        Assert.Equal(["rdp-admin", id, "rdp-other"], c.FindNode("rdp")!.Children!.Select(n => n.Id));
        Assert.Equal(2, c.FindNode(id)!.Children!.Count);
    }

    [Fact] public void An_image_is_copied_into_the_config_folder_and_shown()
    {
        var src = Path.Combine(_c.Temp.Path, "logo.png");
        File.WriteAllBytes(src, [1, 2, 3]);
        _c.Ok("set", "web", "--image", src, "--dry-run");
        Assert.False(Directory.Exists(Path.Combine(_c.Dir, "images")));
        _c.Ok("set", "web", "--image", src);
        Assert.Equal(("images/logo.png", "image+text"), ((string)_c.Item("web")["image"]!, (string)_c.Item("web")["display"]!));
        Assert.True(File.Exists(Path.Combine(_c.Dir, "images", "logo.png")));
        _c.Fails(1, "set", "web", "--image", src + ".nope.png");
    }

    [Fact] public void A_folder_can_belong_to_a_program()
    {
        _c.Ok("add", "folder", "--label", "Sheets", "--programs", @"C:\Office\EXCEL.EXE, calc.exe", "--only-there", "true");
        var n = _c.Config().FindNode("sheets")!;
        Assert.Equal(["EXCEL.EXE", "calc.exe"], n.Programs); Assert.True(n.OnlyThere);
        Assert.Contains("is empty", _c.Ok("validate").ToJsonString());
        _c.Ok("add", "item", "--label", "Sum", "--keys", "Alt+F1", "--parent", "sheets");
        _c.Ok("add", "folder", "--label", "More", "--programs", "excel");
        _c.Ok("add", "item", "--label", "Sum 2", "--keys", "Alt+F1", "--parent", "more");
        Assert.Contains("which comes first", _c.Ok("validate").ToJsonString());
        Assert.Contains("only a folder", _c.Fails(2, "set", "sum", "--programs", "excel.exe"));
        _c.Ok("set", "sheets", "--clear", "programs");
        n = _c.Config().FindNode("sheets")!;
        Assert.Empty(n.Programs); Assert.False(n.OnlyThere);
        Assert.Contains("needs --programs", _c.Fails(2, "set", "sheets", "--only-there", "true"));
    }

    [Fact] public void An_item_can_press_keys_or_paste()
    {
        _c.Ok("add", "item", "--label", "Private", "--keys", "Ctrl+Shift+N");
        Assert.Equal("Ctrl+Shift+N", ((KeysAction)_c.Config().FindNode("private")!.Action!).Keys);
        Assert.Contains("unknown key", _c.Fails(2, "add", "item", "--label", "X", "--keys", "Ctrl+Nope"));
        Assert.Contains("only you can press", _c.Ok("add", "item", "--label", "Lock", "--keys", "Win+L")["warnings"]![0]!.ToString());
        var file = Path.Combine(Path.GetTempPath(), "flick-sig-" + Guid.NewGuid().ToString("N") + ".png");
        File.WriteAllBytes(file, [0x89, 0x50, 0x4E, 0x47]);
        try { _c.Ok("add", "item", "--label", "Signature", "--text", "Kind regards,\nSam", "--picture", file); } finally { File.Delete(file); }
        var p = (PasteAction)_c.Config().FindNode("signature")!.Action!;
        Assert.Equal("Kind regards,\nSam", p.Text); Assert.StartsWith("images/", Assert.Single(p.Images));
        _c.Ok("set", "signature", "--text", "Bye"); // the picture stays
        Assert.Single(((PasteAction)_c.Config().FindNode("signature")!.Action!).Images);
        _c.Fails(2, "add", "item", "--label", "X", "--picture", "https://a.b/c.png");
        _c.Fails(2, "add", "item", "--label", "X", "--type", "paste");
    }

    [Fact] public void An_item_can_open_several_others()
    {
        _c.Ok("add", "item", "--label", "Gone", "--path", @"C:\nope\x.exe");
        var j = _c.Ok("add", "item", "--label", "Start my day", "--opens", "web, downloads,gone");
        Assert.Contains("Gone", j["warnings"]![0]!.ToString());
        var day = Assert.IsType<SeveralAction>(_c.Config().FindNode("start-my-day")!.Action);
        Assert.Equal(["GitHub", "Downloads", "Gone"], day.Steps.Select(s => s.Label));
        _c.Ok("remove", "web"); // the list has its own copy
        Assert.IsType<UrlAction>(Assert.IsType<SeveralAction>(_c.Config().FindNode("start-my-day")!.Action).Steps[0].Action);
        _c.Ok("set", "start-my-day", "--opens", "downloads");
        Assert.Single(((SeveralAction)_c.Config().FindNode("start-my-day")!.Action!).Steps);
        Assert.Contains("can't be in the list", _c.Fails(1, "add", "item", "--label", "X", "--opens", "start-my-day"));
        Assert.Contains("say what it opens", _c.Fails(2, "add", "item", "--label", "X", "--type", "several"));
        _c.Fails(1, "add", "item", "--label", "X", "--opens", "nosuch");
    }

    [Fact] public void Warns_about_shortcuts_that_other_programs_need()
    {
        Assert.Contains("Copy", _c.Ok("trigger", "add", "--key", "control+c")["warnings"]![0]!.ToString());
        Assert.Contains("will not open", _c.Ok("trigger", "add", "--key", "Win+L")["warnings"]![0]!.ToString());
        Assert.Null(_c.Ok("trigger", "add", "--key", "Ctrl+Alt+Space")["warnings"]);
        Assert.Contains("Copy", string.Join("\n", _c.Ok("validate")["issues"]!.AsArray().Select(x => x!.ToJsonString())));
    }

    [Fact] public void Folders_can_be_deep_and_too_deep_is_explained()
    {
        var parent = "";
        for (var i = 1; i <= 31; i++) { _c.Ok(["add", "folder", "--label", "L" + i, "--id", "l" + i, .. parent == "" ? Array.Empty<string>() : ["--parent", parent]]); parent = "l" + i; }
        Assert.Contains("31 levels", _c.Fails(1, "add", "folder", "--label", "L32", "--parent", parent));
        _c.Ok("list");
    }

    [Fact] public void Mistakes_are_explained_and_change_nothing()
    {
        _c.Ok("list");
        Assert.Contains("`web`", _c.Fails(1, "show", "github"));
        Assert.Contains("--label", _c.Fails(2, "set", "web", "--lable", "x"));
        Assert.Contains("ServerCog", _c.Fails(2, "set", "web", "--icon", "serverc"));
        Assert.Contains("colour", _c.Fails(2, "set", "web", "--color", "#12"));
        Assert.Contains("https://github.com", _c.Fails(2, "set", "web", "--url", "github.com"));
        Assert.Contains("--label=--icon", _c.Fails(2, "set", "web", "--label", "--icon"));
        Assert.Contains("--file", _c.Fails(2, "add", "item", "--label", "x", "--type", "rdp"));
        _c.Fails(2, "frobnicate");
    }

    [Fact] public void Dry_run_saves_nothing()
    {
        _c.Ok("list");
        var before = File.ReadAllText(_c.ConfigFile);
        Assert.True((bool)_c.Ok("remove", "web", "--dry-run")["dryRun"]!);
        Assert.Equal(before, File.ReadAllText(_c.ConfigFile));
    }

    [Fact] public async Task Parallel_commands_do_not_lose_each_others_changes()
    {
        _c.Ok("list");
        await Task.WhenAll(Enumerable.Range(0, 8).Select(i => Task.Run(() => _c.Ok("add", "item", "--label", $"P{i}", "--url", "https://a.b"))));
        Assert.Equal(8, _c.Config().Menu.Count(n => n.Id.StartsWith('p')));
    }

    [Fact] public void Run_dry_run_checks_variables_but_never_prints_their_values()
    {
        _c.Ok("add", "item", "--label", "S", "--file", @"${APP_T_SECRET}\a.rdp");
        Assert.Contains("APP_T_SECRET", _c.Fails(1, "run", "s", "--dry-run"));
        _c.Ok("env", "set", "APP_T_SECRET", "hunter2");
        var r = _c.Raw(null, "run", "s", "--dry-run");
        Assert.Equal(0, r.Code);
        Assert.DoesNotContain("hunter2", r.Out + r.Err);
        Assert.DoesNotContain("hunter2", _c.Ok("env", "list").ToJsonString());
    }
}

public class CliSettingsTests : IDisposable
{
    private readonly CliBox _c = new();
    public void Dispose() => _c.Dispose();

    [Fact] public void Triggers_can_be_added_changed_and_removed_but_never_all()
    {
        _c.Fails(1, "trigger", "remove", "1");
        _c.Ok("trigger", "add", "--mouse", "middle", "--mode", "hold", "--hold-ms", "500");
        Assert.Equal(new MouseTrigger(MouseButton.Middle, TriggerMode.Hold, 500), _c.Config().Triggers[1]);
        _c.Ok("trigger", "set", "1", "--key", "Alt+F5");
        _c.Ok("trigger", "remove", "2");
        Assert.Equal("Alt+F5", Assert.IsType<KeyboardTrigger>(Assert.Single(_c.Config().Triggers)).Shortcut);
        Assert.IsType<JsonObject>(JsonNode.Parse(File.ReadAllText(_c.ConfigFile))!["trigger"]); // a single one stays a plain object
        _c.Fails(2, "trigger", "add", "--key", "Ctrl+Nope");
        Assert.Contains("typing", _c.Fails(1, "trigger", "add", "--key", "K"));
        Assert.Contains("already trigger 1", _c.Fails(1, "trigger", "add", "--key", "alt+f5"));
        _c.Ok("trigger", "add", "--key", "K", "--force");
        Assert.Contains("typing", _c.Ok("validate").ToJsonString());
        _c.Ok("trigger", "remove", "2");
        _c.Fails(2, "trigger", "set", "1", "--mouse", "middle");
        _c.Fails(2, "trigger", "set", "9", "--key", "F1");
        _c.Fails(2, "trigger", "set", "1", "--hold-ms", "300");
    }

    [Fact] public void Theme_and_behaviour_use_the_same_limits_and_rules_as_settings()
    {
        _c.Ok("theme", "set", "--accent", "#ff0000", "--scale", "85", "--animation", "false");
        var t = JsonNode.Parse(File.ReadAllText(_c.ConfigFile))!["theme"]!;
        Assert.Equal(0.85, (double)t["scale"]!); Assert.Equal("#ff0000", (string)t["custom"]!["quiet"]!["accent"]!);
        Assert.Equal(85, (int)_c.Ok("theme", "show")["theme"]!["scalePercent"]!);
        _c.Fails(2, "theme", "set", "--scale", "10");
        _c.Fails(2, "theme", "set", "--preset", "neon");
        _c.Ok("behavior", "set", "--activation", "click", "--dwell-ms", "300", "--warp-cursor", "off");
        Assert.Equal(new Behavior(300, false), _c.Config().Behavior);
        _c.Fails(2, "behavior", "set", "--dwell-ms", "5000");
    }

    [Fact] public void Every_ring_option_can_be_set_and_undone_and_each_look_keeps_its_own()
    {
        JsonObject Custom() => (JsonObject)_c.Ok("theme", "show")["theme"]!["custom"]!;
        foreach (var look in Catalog.Looks)
        {
            _c.Ok("theme", look);
            Assert.Empty(Custom());
            var options = Catalog.Options.Where(o => o.IsFor(look)).ToList();
            foreach (var o in options)
            {
                var value = o.Type switch { "color" => "#123456", "toggle" => "false", "choice" => o.Choices!.Keys.Last(), _ => $"{o.Max:0}" };
                _c.Ok("theme", "customize", o.Key, value);
            }
            Assert.Equal(options.Count, Custom().Count);
            _c.Fails(2, "theme", "customize", "iconSize", "9999"); _c.Fails(2, "theme", "customize", "ring", "nope nope"); _c.Fails(2, "theme", "customize", "zebra", "1");
            _c.Ok("theme", "customize", "iconSize", "default");
            Assert.Equal(options.Count - 1, Custom().Count);
            Assert.Equal(options.Count, _c.Ok("theme", "options", look)["options"]!.AsArray().Count);
            _c.Ok("theme", "colours", "rose");
            Assert.Equal("#c4305a", (string)Custom()["accent"]!);
        }
        _c.Ok("theme", "reset", "--look", "quiet"); Assert.NotEmpty(Custom()); // the other one
        _c.Ok("theme", "reset"); Assert.Empty(Custom());
        _c.Ok("theme", "quiet"); Assert.Empty(Custom());
    }

    [Fact] public void Someone_who_used_the_removed_classic_look_gets_the_default_one()
    {
        _c.Ok("list"); // writes the starter menu
        var root = (JsonObject)JsonNode.Parse(File.ReadAllText(_c.ConfigFile))!;
        root["theme"] = new JsonObject { ["look"] = "classic", ["preset"] = "neon", ["gap"] = 9 };
        File.WriteAllText(_c.ConfigFile, root.ToJsonString());
        Assert.Equal("quiet", (string)_c.Ok("theme", "show")["theme"]!["look"]!);
        Assert.Contains("classic", _c.Ok("validate").ToJsonString());
        _c.Ok("theme", "set", "--scale", "90");
        _c.Fails(2, "theme", "set", "--look", "classic");
    }

    [Fact] public void Looks_match_the_user_interface()
    {
        var d = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(d.FullName, "src", "lib", "looks.ts"))) d = d.Parent!;
        var looks = Regex.Matches(File.ReadAllText(Path.Combine(d.FullName, "src", "lib", "looks.ts")), "id: \"(\\w+)\".*mode: \"(\\w+)\"").ToList();
        Assert.Equal(looks.Select(m => m.Groups[1].Value), Catalog.Looks);
        Assert.Equal(looks.Where(m => m.Groups[2].Value == "light").Select(m => m.Groups[1].Value), Catalog.LightLooks);
    }

    [Fact] public void The_look_can_be_switched_freely()
    {
        string Look() => (string)_c.Ok("theme", "show")["theme"]!["look"]!;
        Assert.Equal("quiet", Look());
        _c.Ok("theme", "fan"); Assert.Equal("fan", Look());
        Assert.Equal("light", (string)_c.Ok("theme", "show")["theme"]!["mode"]!);
        _c.Ok("theme", "set", "--look", "ferro", "--mode", "light"); Assert.Equal("ferro", Look());
        _c.Ok("theme", "ocean"); Assert.Equal("ferro", Look()); // a set of colours, for the look in use
        _c.Ok("theme", "rose"); Assert.Equal("rose", Look()); // the look, not the set of colours of the same name
        _c.Ok("theme", "ferro");
        _c.Fails(2, "theme", "set", "--look", "nope");

        string Window() => (string)_c.Ok("theme", "show")["theme"]!["settingsLook"]!;
        Assert.Equal("same", Window());
        _c.Ok("theme", "set", "--settings-look", "fan"); Assert.Equal("fan", Window()); Assert.Equal("ferro", Look());
        _c.Ok("theme", "set", "--settings-look", "astrolabe"); Assert.Equal("astrolabe", Window());
        _c.Ok("theme", "set", "--settings-look", "mobile"); Assert.Equal("mobile", Window());
        _c.Ok("theme", "set", "--settings-look", "same"); Assert.Equal("same", Window());

        Assert.False((bool)_c.Ok("behavior", "show")["behavior"]!["saveMemory"]!);
        _c.Ok("behavior", "set", "--save-memory", "true");
        Assert.True(_c.Config().Behavior.SaveMemory);
        _c.Ok("behavior", "set", "--server-lights", "true");
        Assert.True(_c.Config().Behavior.ServerLights);
        Assert.False((bool)_c.Ok("behavior", "show")["behavior"]!["moveRing"]!);
        _c.Ok("behavior", "set", "--move-ring", "true");
        Assert.True((bool)_c.Ok("behavior", "show")["behavior"]!["moveRing"]!);
    }

    [Fact] public void Env_edits_keep_the_rest_of_the_file()
    {
        _c.Ok("list");
        var file = Path.Combine(_c.Dir, ".env");
        File.WriteAllText(file, "# mine\nA=1\nB=2\n");
        _c.Ok("env", "set", "A", " spaced ");
        _c.OkIn("s3cret\r\n", "env", "set", "C", "--stdin");
        _c.Ok("env", "unset", "B");
        Assert.Equal(["# mine", "A=\" spaced \"", "C=s3cret"], File.ReadAllLines(file));
        _c.Fails(2, "env", "set", "1X", "v");
        _c.Fails(1, "env", "unset", "NOPE");
    }

    [Fact] public void A_broken_config_is_reported_kept_and_repairable()
    {
        Directory.CreateDirectory(_c.Dir);
        File.WriteAllText(_c.ConfigFile, "{ broken");
        Assert.Contains("can't be used", _c.Fails(1, "add", "folder", "--label", "x"));
        _c.Fails(1, "validate");
        Assert.Contains("{ broken", _c.Raw(null, "config", "show").Out);
        _c.OkIn(Example.Json, "config", "apply", "-");
        _c.Ok("validate");
    }

    [Fact] public void Apply_rejects_what_the_app_or_settings_window_could_not_load()
    {
        _c.Ok("list");
        foreach (var bad in new[]
        {
            "{", "[]", """{"trigger":{"type":"keyboard","shortcut":"Ctrl+Nope"},"menu":[]}""",
            """{"trigger":{"type":"keyboard","shortcut":"F1"},"menu":[{"id":"a","display":"big"}]}""",
            """{"trigger":{"type":"keyboard","shortcut":"F1"},"menu":[{"id":"a","label":null}]}""",
            """{"trigger":{"type":"keyboard","shortcut":"F1"},"menu":[{"id":"a","label":"x","label":"y"}]}""",
            """{"trigger":{"type":"keyboard","shortcut":"F1"},"behavior":{"activation":"stare"},"menu":[]}""",
        })
        {
            var before = File.ReadAllText(_c.ConfigFile);
            Assert.Equal(1, _c.Raw(bad, "config", "apply", "-").Code);
            Assert.Equal(before, File.ReadAllText(_c.ConfigFile));
        }
        Assert.Contains("--force", _c.Fails(1, "config", "reset"));
    }

    [Fact] public void Validate_warns_about_rdp_files_that_share_one_saved_password()
    {
        string Rdp(string name, string address)
        {
            var f = Path.Combine(_c.Temp.Path, name + ".rdp");
            File.WriteAllText(f, $"screen mode id:i:2\nfull address:s:{address}\n", System.Text.Encoding.Unicode);
            _c.Ok("add", "item", "--label", name, "--file", f);
            return f;
        }
        Rdp("one", "10.0.0.5:3390"); Rdp("two", "10.0.0.5"); Rdp("three", "office-anna:3390");
        var issue = Assert.Single(_c.Ok("validate")["issues"]!.AsArray(), i => ((string)i!["message"]!).Contains("10.0.0.5"));
        Assert.Equal("one, two", (string)issue!["where"]!);
    }

    [Fact] public void Howto_finds_guides_by_name_and_by_words()
    {
        Assert.Equal(Catalog.Guides.Count, _c.Ok("howto")["guides"]!.AsArray().Count);
        Assert.Equal("add-website", (string)_c.Ok("howto", "add-website")["guide"]!["id"]!);
        Assert.Equal("add-website", (string)_c.Ok("how", "do", "I", "add", "a", "website?")["guide"]!["id"]!);
        Assert.Equal("rdp-accounts", (string)_c.Ok("howto", "same", "password")["guide"]!["id"]!);
        Assert.True(_c.Ok("howto", "menu")["guides"]!.AsArray().Count > 1);
        Assert.Contains(Brand.Command + " howto", _c.Fails(1, "howto", "zebra"));
        Assert.Contains("1. ", _c.Raw(null, "howto", "arrange").Out);
    }

    [Fact] public void The_commands_in_the_guides_are_correct()
    {
        foreach (var guide in Catalog.Guides)
        {
            _c.Ok("config", "reset", "--force"); // every guide stands on its own
            _c.Ok("add", "item", "GitHub", "--url", "https://github.com", "--id", "github");
            foreach (var command in guide.Commands)
            {
                var words = Regex.Matches(command, "\"([^\"]*)\"|\\S+").Select(m => m.Groups[1].Success ? m.Groups[1].Value : m.Value).ToList();
                Assert.Equal(Brand.Command, words[0]);
                if (words[1] is "app" or "startup" or "update") continue; // these would act on this PC
                var r = _c.Raw(null, [.. words.Skip(1)]);
                Assert.True(r.Code == 0, $"{command}: {r.Out}{r.Err}");
            }
        }
    }

    [Fact] public void Every_command_has_help_and_the_docs_are_built_in()
    {
        foreach (var t in Help.Names) Assert.Equal(0, _c.Raw(null, "help", t).Code);
        foreach (var text in Help.Names.Select(t => _c.Raw(null, "help", t).Out).Append(_c.Raw(null, "docs").Out).Append(_c.Raw(null, "docs", "ai").Out))
        {
            Assert.Contains(Brand.Command, text + Brand.Command);
            Assert.DoesNotContain("{{", text);
            foreach (var word in Brand.FormerNames.Concat(Brand.FormerData)) Assert.DoesNotContain(word, text, StringComparison.OrdinalIgnoreCase);
        }
        Assert.Equal(0, _c.Raw(null, "docs", "ai").Code);
        Assert.Equal(2, _c.Raw(null, "help", "nope").Code);
    }
}

/// <summary>The CLI talking to the real backend (with a fake desktop) through the control pipe.</summary>
public class CliLiveTests(WebFixture f) : IClassFixture<WebFixture>
{
    private (int Code, JsonNode Json) Cli(params string[] args)
    {
        var o = new StringWriter();
        var code = new CliApp(o, TextWriter.Null, TextReader.Null, 3000).Run([.. args, "--json", "--config-dir", f.Store.Dir]);
        return (code, JsonNode.Parse(o.ToString())!);
    }

    [Fact] public async Task Howto_open_shows_the_guide_in_settings_once()
    {
        f.Reset();
        Assert.Equal(0, Cli("howto", "website", "--open").Code);
        Assert.Contains("settings", f.Desktop.Log);
        async Task<string> Take() => await (await f.Http.SendAsync(f.Req(HttpMethod.Post, "/api/guide/take"))).Content.ReadAsStringAsync();
        Assert.Contains("add-website", await Take());
        Assert.DoesNotContain("add-website", await Take());
    }

    [Fact] public void A_change_goes_through_the_running_app_and_is_live()
    {
        f.Reset();
        var (code, j) = Cli("add", "folder", "--label", "Live");
        Assert.Equal(0, code);
        Assert.True((bool)j["live"]!);
        Assert.NotNull(f.Store.Current.FindNode("live"));
        Assert.Contains("trigger", f.Desktop.Log);
    }

    [Fact] public void When_the_app_refuses_a_trigger_nothing_is_saved()
    {
        f.Reset();
        f.Desktop.RejectTriggers = true;
        var before = f.Store.RawText();
        var (code, j) = Cli("trigger", "add", "--key", "F9");
        Assert.Equal(1, code);
        Assert.Contains("already taken", (string)j["error"]!);
        Assert.Equal(before, f.Store.RawText());
    }

    [Fact] public void Run_settings_menu_and_status_reach_the_app()
    {
        f.Reset();
        Assert.Equal(0, Cli("run", "web").Code);
        Assert.Equal(new OpenPrepared("https://github.com"), Assert.Single(f.Desktop.Ran));
        Assert.Equal(0, Cli("app", "settings").Code);
        Assert.Equal(0, Cli("app", "menu").Code);
        Assert.Contains("settings", f.Desktop.Log); Assert.Contains("menu", f.Desktop.Log);
        Assert.True((bool)Cli("app", "status").Json["reachable"]!);
    }

    [Fact] public async Task Quit_and_restart_answer_before_they_act_and_unknown_commands_are_refused()
    {
        f.Reset();
        Assert.True(ControlClient.Send(f.Store.Dir, new ControlRequest("quit"), 3000)!.Ok);
        Assert.True(ControlClient.Send(f.Store.Dir, new ControlRequest("restart"), 3000)!.Ok);
        for (var i = 0; i < 50 && f.Desktop.Log.Count < 2; i++) await Task.Delay(50);
        Assert.Contains("quit", f.Desktop.Log); Assert.Contains("restart", f.Desktop.Log);
        Assert.False(ControlClient.Send(f.Store.Dir, new ControlRequest("format-disk"), 3000)!.Ok);
    }

    [Fact] public void Another_config_folder_never_reaches_this_app()
    {
        using var d = new TempDir();
        Assert.Null(ControlClient.Send(d.Path, new ControlRequest("ping"), 50));
        Assert.NotEqual(AppPaths.PipeName(d.Path), AppPaths.PipeName(f.Store.Dir));
        Assert.Equal(AppPaths.PipeName(d.Path), AppPaths.PipeName(d.Path + Path.DirectorySeparatorChar));
    }
}
