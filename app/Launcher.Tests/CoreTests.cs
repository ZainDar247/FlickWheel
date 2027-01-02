using Launcher.Core;
using Xunit;

namespace Launcher.Tests;

public class EnvTests
{
    private static string? Look(string k) => k switch { "A" => "alpha", "DIR" => @"C:\rdp", _ => null };

    [Fact] public void Expands_variables() =>
        Assert.Equal(@"C:\rdp\admin\alpha.rdp", EnvExpander.Expand(@"${DIR}\admin\${A}.rdp", Look));

    [Fact] public void Plain_text_and_escaped_dollar() =>
        Assert.Equal("cost $5 and $x", EnvExpander.Expand("cost $$5 and $x", Look));

    [Fact] public void Missing_variable_throws_and_names_it() =>
        Assert.Equal("NOPE", Assert.Throws<MissingEnvException>(() => EnvExpander.Expand("${NOPE}", Look)).Name);

    [Fact] public void Unterminated_throws() =>
        Assert.Throws<ConfigException>(() => EnvExpander.Expand("${A", Look));

    [Fact] public void Dotenv_parsing()
    {
        var v = DotEnv.Parse("# c\nA=1\nexport B=\"two words\"\n\nC='x'\nbad\r\nD=4\r\n").ToList();
        Assert.Equal([("A", "1"), ("B", "two words"), ("C", "x"), ("D", "4")], v);
    }
}

/// <summary>config.example.json: the menu with every feature that most tests work on.</summary>
public static class Example
{
    public static string Json { get; } = Read();
    private static string Read()
    {
        var d = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(d.FullName, "config.example.json"))) d = d.Parent!;
        return File.ReadAllText(Path.Combine(d.FullName, "config.example.json"));
    }
}

public class ConfigParserTests
{
    [Fact] public void Starter_menu_is_valid_and_needs_nothing_a_new_user_lacks()
    {
        Assert.IsType<KeyboardTrigger>(ConfigParser.Parse(DefaultConfig.Json).Trigger);
        Assert.Equal(["USERPROFILE"], Launcher.Cli.ConfigLint.Variables(DefaultConfig.Json));
        Assert.DoesNotContain(".rdp", DefaultConfig.Json);
    }

    [Theory]
    [InlineData("K", true)] [InlineData("Shift+K", true)] [InlineData("Space", true)] [InlineData("Left", true)]
    [InlineData("Ctrl+K", false)] [InlineData("Win+Space", false)] [InlineData("F1", false)] [InlineData("Shift+F12", false)] [InlineData("Pause", false)]
    public void Knows_which_shortcuts_would_take_over_typing(string s, bool yes) => Assert.Equal(yes, Shortcut.Parse(s).TakesOverTyping);

    [Fact] public void Bundled_example_is_valid()
    {
        var c = ConfigParser.Parse(Example.Json);
        Assert.IsType<KeyboardTrigger>(c.Trigger);
        Assert.NotNull(c.FindNode("rdp-admin-1"));
        Assert.IsType<RdpAction>(c.FindNode("rdp-admin-1")!.Action);
        Assert.NotNull(c.FindNode("rdp")!.Children);
    }

    [Fact] public void Duplicate_ids_rejected() =>
        Assert.Contains("duplicate", Assert.Throws<ConfigException>(() => ConfigParser.Parse(
            """{"trigger":{"type":"keyboard","shortcut":"F1"},"menu":[{"id":"a"},{"id":"a"}]}""")).Message);

    [Fact] public void Duplicate_ids_rejected_across_levels() =>
        Assert.Throws<ConfigException>(() => ConfigParser.Parse(
            """{"trigger":{"type":"keyboard","shortcut":"F1"},"menu":[{"id":"a","children":[{"id":"b"}]},{"id":"b"}]}"""));

    [Fact] public void Mouse_trigger_and_defaults()
    {
        var c = ConfigParser.Parse("""{"trigger":{"type":"mouse","button":"middle","mode":"hold"},"menu":[]}""");
        Assert.Equal(new MouseTrigger(MouseButton.Middle, TriggerMode.Hold, 350), c.Trigger);
        Assert.Equal(Behavior.Default, c.Behavior);
    }

    [Theory]
    [InlineData("""{"trigger":{"type":"keyboard","shortcut":"F1"},"menu":[{"id":"a","action":{"type":"format-disk"}}]}""")]
    [InlineData("""{"trigger":{"type":"keyboard","shortcut":""},"menu":[]}""")]
    [InlineData("""{"trigger":{"type":"keyboard","shortcut":"F1","mode":"sometimes"},"menu":[]}""")]
    [InlineData("""{"trigger":{"type":"mouse","button":"thumb"},"menu":[]}""")]
    [InlineData("""{"trigger":{"type":"keyboard","shortcut":"F1"},"menu":[{"id":" "}]}""")]
    [InlineData("""{"trigger":{"type":"keyboard","shortcut":"F1"}}""")]
    [InlineData("{ not json")]
    [InlineData("[]")]
    public void Bad_configs_rejected(string json) => Assert.IsAssignableFrom<LauncherException>(Record.Exception(() => ConfigParser.Parse(json)));

    [Fact] public void Unknown_keys_are_tolerated_for_forward_compatibility() =>
        ConfigParser.Parse("""{"trigger":{"type":"keyboard","shortcut":"F1","future":1},"theme":{"x":1},"menu":[{"id":"a","future":true}]}""");
}

public class ActionTests
{
    private static string? Look(string k) => k == "RDP_DIR" ? @"C:\rdp" : null;

    [Fact] public void Rdp_uses_mstsc_with_expanded_path_and_args() =>
        Assert.Equal(new SpawnPrepared("mstsc.exe", [@"C:\rdp\admin.rdp", "/admin"], null, false),
            ActionPreparer.Prepare(new RdpAction(@"${RDP_DIR}\admin.rdp", ["/admin"]), Look),
            new PreparedComparer());

    [Fact] public void Run_expands_every_field()
    {
        var p = Assert.IsType<SpawnPrepared>(ActionPreparer.Prepare(new RunAction("x", ["${RDP_DIR}"], "${RDP_DIR}", true), Look));
        Assert.Equal([@"C:\rdp"], p.Args);
        Assert.Equal(@"C:\rdp", p.Cwd);
        Assert.True(p.Hidden);
    }

    [Fact] public void Terminal_run_is_prepared_with_expanded_command_shell_and_keep_open()
    {
        var p = Assert.IsType<TerminalPrepared>(ActionPreparer.Prepare(new RunAction("dir ${RDP_DIR}", [], "${RDP_DIR}", false, true, "cmd", false), Look));
        Assert.Equal(@"dir C:\rdp", p.CommandLine);
        Assert.Equal("cmd", p.Shell);
        Assert.False(p.KeepOpen);
        Assert.Equal(@"C:\rdp", p.Cwd);
    }

    [Fact] public void Terminal_run_defaults_to_powershell_and_keeps_the_window_open()
    {
        var p = Assert.IsType<TerminalPrepared>(ActionPreparer.Prepare(new RunAction("npm run dev", [], null, false, Terminal: true), Look));
        Assert.Equal("powershell", p.Shell);
        Assert.True(p.KeepOpen);
    }

    [Fact] public void Terminal_launch_uses_a_visible_console_with_the_right_flags()
    {
        var keep = ActionRunner.TerminalStart(new TerminalPrepared("npm run dev", "powershell", true, null));
        Assert.Equal("powershell.exe", keep.FileName);
        Assert.Equal(["-NoExit", "-Command", "npm run dev"], keep.ArgumentList);
        Assert.False(keep.CreateNoWindow);

        var close = ActionRunner.TerminalStart(new TerminalPrepared("npm run dev", "pwsh", false, @"C:\app"));
        Assert.Equal("pwsh.exe", close.FileName);
        Assert.Equal(["-Command", "npm run dev"], close.ArgumentList);
        Assert.Equal(@"C:\app", close.WorkingDirectory);

        var cmdKeep = ActionRunner.TerminalStart(new TerminalPrepared("echo \"hi\"", "cmd", true, null));
        Assert.Equal("cmd.exe", cmdKeep.FileName);
        Assert.Equal("/s /k \"echo \"hi\"\"", cmdKeep.Arguments);
        Assert.Equal("/s /c \"x\"", ActionRunner.TerminalStart(new TerminalPrepared("x", "cmd", false, null)).Arguments);
    }

    [Fact] public void Empty_terminal_command_rejected() =>
        Assert.Throws<LauncherException>(() => ActionRunner.Run(new TerminalPrepared("  ", "powershell", true, null)));

    [Fact] public void Parser_reads_terminal_fields_and_rejects_unknown_shells()
    {
        var ok = ConfigParser.Parse("""{"trigger":{"type":"keyboard","shortcut":"F1"},"menu":[{"id":"t","action":{"type":"run","command":"npm run dev","terminal":true,"shell":"cmd","keepOpen":false}}]}""");
        var a = Assert.IsType<RunAction>(ok.Menu[0].Action);
        Assert.True(a.Terminal);
        Assert.Equal("cmd", a.Shell);
        Assert.False(a.KeepOpen);
        Assert.Throws<ConfigException>(() => ConfigParser.Parse("""{"trigger":{"type":"keyboard","shortcut":"F1"},"menu":[{"id":"t","action":{"type":"run","command":"x","terminal":true,"shell":"bash"}}]}"""));
    }

    [Fact] public void Missing_env_fails_before_anything_launches() =>
        Assert.Throws<MissingEnvException>(() => ActionPreparer.Prepare(new OpenAction("${SECRET_PATH}"), Look));

    [Fact] public void Settings_is_left_to_the_host() =>
        Assert.IsType<SettingsPrepared>(ActionPreparer.Prepare(new SettingsAction(), Look));

    [Fact] public void Close_stuck_has_nothing_to_resolve() => Assert.IsType<CloseStuckPrepared>(ActionPreparer.Prepare(new CloseStuckAction(), Look));

    [Fact] public void Keys_and_texts_are_prepared_as_they_are_written()
    {
        var keys = (KeysPrepared)ActionPreparer.Prepare(new KeysAction(" Ctrl+K  ctrl+shift+s "), Look);
        Assert.Equal([new Shortcut(true, false, false, false, 'K'), new Shortcut(true, true, false, false, 'S')], keys.Keys);
        Assert.Throws<ConfigException>(() => ActionPreparer.Prepare(new KeysAction(""), Look));
        Assert.Throws<ConfigException>(() => ActionPreparer.Prepare(new KeysAction("Ctrl+Nope"), Look));
        Assert.Equal("costs $$5 ${X}", ((PastePrepared)ActionPreparer.Prepare(new PasteAction("costs $$5 ${X}", []), Look)).Text); // no variables in a text
        Assert.Contains("nothing to paste", Assert.Throws<LauncherException>(() => ActionPreparer.Prepare(new PasteAction("", []), Look)).Message);
    }

    [Fact] public async Task One_that_fails_does_not_stop_the_others()
    {
        var all = (SeveralPrepared)ActionPreparer.Prepare(new SeveralAction([new("A", new UrlAction("1")), new("B", new UrlAction("2")), new("C", new UrlAction("3"))]), Look);
        var opened = new List<string>();
        var failed = await ActionRunner.RunAllAsync(all, p => { var t = ((OpenPrepared)p).Target; if (t == "2") throw new LauncherException("gone"); opened.Add(t); }, TimeSpan.Zero);
        Assert.Equal(["1", "3"], opened);
        Assert.Equal([("B", "gone")], failed);
    }

    [Theory]
    [InlineData("""{"type":"several"}""", "steps")]
    [InlineData("""{"type":"several","steps":[{"label":"x"}]}""", "steps[0].action")]
    [InlineData("""{"type":"several","steps":[{"action":{"type":"several","steps":[]}}]}""", "must be open, rdp, run or url")]
    public void A_list_has_to_make_sense(string action, string says) =>
        Assert.Contains(says, Assert.Throws<ConfigException>(() => ConfigParser.Parse($$"""{"trigger":{"type":"keyboard","shortcut":"F1"},"menu":[{"id":"t","action":{{action}}}]}""")).Message);

    [Fact] public void Starting_a_missing_program_is_reported() =>
        Assert.Throws<LauncherException>(() => ActionRunner.Run(new SpawnPrepared("definitely-not-a-real-binary-xyz", [], null, false)));

    [Fact] public void Empty_open_target_rejected() =>
        Assert.Throws<LauncherException>(() => ActionRunner.Run(new OpenPrepared("  ")));

    // records holding lists compare lists by reference; compare structurally here
    private sealed class PreparedComparer : IEqualityComparer<Prepared>
    {
        public bool Equals(Prepared? a, Prepared? b) => a is SpawnPrepared x && b is SpawnPrepared y
            && x.Program == y.Program && x.Args.SequenceEqual(y.Args) && x.Cwd == y.Cwd && x.Hidden == y.Hidden;
        public int GetHashCode(Prepared p) => 0;
    }
}

public class ShortcutTests
{
    [Fact] public void Parses_the_default() => Assert.Equal(new Shortcut(true, true, false, false, 'Z'), Shortcut.Parse("Ctrl+Shift+Z"));

    [Theory]
    [InlineData("alt+f5", false, false, true, false, 0x74)]
    [InlineData("Win+Space", false, false, false, true, 0x20)]
    [InlineData("Ctrl+Alt+ArrowUp", true, false, true, false, 0x26)]
    [InlineData("Super+KeyQ", false, false, false, true, 'Q')]
    [InlineData("Ctrl+Digit7", true, false, false, false, '7')]
    [InlineData("F12", false, false, false, false, 0x7B)]
    [InlineData("Ctrl+Backquote", true, false, false, false, 0xC0)]
    public void Parses_variants(string text, bool ctrl, bool shift, bool alt, bool win, int vk) =>
        Assert.Equal(new Shortcut(ctrl, shift, alt, win, vk), Shortcut.Parse(text));

    [Theory]
    [InlineData("Ctrl+Shift")]            // no key
    [InlineData("Ctrl+Shift+Nonsense")]   // unknown key
    [InlineData("Ctrl+A+B")]              // two keys
    [InlineData("")]
    public void Rejects_unusable(string text) => Assert.Throws<ConfigException>(() => Shortcut.Parse(text));
}

public class MultiTriggerTests
{
    private const string Menu = "\"menu\": [{\"id\":\"a\",\"action\":{\"type\":\"settings\"}}]";

    [Fact]
    public void Trigger_array_keeps_keyboard_and_mouse_together()
    {
        var c = ConfigParser.Parse("{\"trigger\": [{\"type\":\"keyboard\",\"shortcut\":\"Ctrl+Shift+Z\"},{\"type\":\"mouse\",\"button\":\"middle\",\"mode\":\"hold\"}]," + Menu + "}");
        Assert.Equal(2, c.Triggers.Count);
        Assert.IsType<KeyboardTrigger>(c.Triggers[0]);
        Assert.Equal(new MouseTrigger(MouseButton.Middle, TriggerMode.Hold, 350), c.Triggers[1]);
        Assert.Same(c.Triggers[0], c.Trigger);
    }

    [Fact]
    public void Single_trigger_object_still_works()
    {
        var c = ConfigParser.Parse("{\"trigger\": {\"type\":\"mouse\",\"button\":\"back\"}," + Menu + "}");
        Assert.Single(c.Triggers);
    }

    [Fact]
    public void Empty_or_bad_trigger_array_is_rejected_with_the_entry_path()
    {
        Assert.Contains("at least one", Assert.Throws<ConfigException>(() => ConfigParser.Parse("{\"trigger\": []," + Menu + "}")).Message);
        Assert.Contains("trigger[1].button", Assert.Throws<ConfigException>(() => ConfigParser.Parse("{\"trigger\": [{\"type\":\"keyboard\",\"shortcut\":\"F1\"},{\"type\":\"mouse\",\"button\":\"nope\"}]," + Menu + "}")).Message);
    }
}

public class TriggerMachineTests
{
    [Fact] public void Press_mode_toggles_once_per_physical_press_and_ignores_auto_repeat()
    {
        var m = new TriggerMachine(TriggerMode.Press);
        Assert.Equal(TriggerOutcome.Toggle, m.Down());
        Assert.Equal(TriggerOutcome.None, m.Down());
        Assert.Equal(TriggerOutcome.None, m.Down());
        Assert.Equal(TriggerOutcome.LetGo, m.Up());
        Assert.Equal(TriggerOutcome.None, m.Up()); // it was only down once
        Assert.Equal(TriggerOutcome.Toggle, m.Down());
    }

    [Fact] public void Hold_mode_opens_only_if_still_held_when_the_timer_fires()
    {
        var m = new TriggerMachine(TriggerMode.Hold);
        Assert.Equal(TriggerOutcome.StartHoldTimer, m.Down());
        Assert.Equal(TriggerOutcome.Open, m.HoldElapsed(m.Generation, menuVisible: false));
    }

    [Fact] public void Hold_mode_released_early_does_nothing()
    {
        var m = new TriggerMachine(TriggerMode.Hold);
        m.Down(); var gen = m.Generation;
        m.Up();
        Assert.Equal(TriggerOutcome.None, m.HoldElapsed(gen, false));
    }

    [Fact] public void A_stale_timer_from_an_earlier_press_cannot_open_a_later_one()
    {
        var m = new TriggerMachine(TriggerMode.Hold);
        m.Down(); var old = m.Generation; m.Up();
        m.Down();
        Assert.Equal(TriggerOutcome.None, m.HoldElapsed(old, false));
    }

    [Fact] public void Hold_does_not_reopen_a_visible_menu()
    {
        var m = new TriggerMachine(TriggerMode.Hold);
        m.Down();
        Assert.Equal(TriggerOutcome.None, m.HoldElapsed(m.Generation, menuVisible: true));
    }
}

public class ServerCheckTests
{
    private static RdpAddress? Read(string text, System.Text.Encoding? how = null)
    {
        using var t = new TempDir();
        var f = Path.Combine(t.Path, "a.rdp");
        File.WriteAllText(f, text, how ?? System.Text.Encoding.Unicode); // Windows writes them like this
        return RdpAddress.Read(f);
    }

    [Fact] public void Reads_where_an_rdp_file_goes()
    {
        Assert.Equal(new RdpAddress("srv1", 3389), Read("screen mode id:i:2\r\nfull address:s:srv1\r\n"));
        Assert.Equal(new RdpAddress("10.0.0.5", 3390), Read("full address:s:10.0.0.5:3390"));
        Assert.Equal(new RdpAddress("srv1", 4000), Read("server port:i:4000\nfull address:s:srv1", System.Text.Encoding.UTF8));
        Assert.Equal(new RdpAddress("fe80::1", 3389), Read("full address:s:fe80::1"));
        Assert.Null(Read("full address:s:\n"));
        Assert.Null(Read("full address:s:srv1\ngatewayhostname:s:gw.example.com\ngatewayusagemethod:i:1")); // only Remote Desktop itself gets through
        Assert.Equal("srv1", Read("full address:s:srv1\ngatewayhostname:s:\ngatewayusagemethod:i:2")!.Host);
        Assert.Null(RdpAddress.Read(@"C:\nope\x.rdp"));
    }

    [Theory]
    [InlineData(true, true, 4, Light.Green)] [InlineData(true, true, 0, Light.Green)] // no ping at all: it just doesn't answer those
    [InlineData(true, true, 3, Light.Yellow)] [InlineData(true, true, 1, Light.Yellow)] [InlineData(false, true, 4, Light.Yellow)] [InlineData(false, true, 0, Light.Yellow)]
    [InlineData(false, false, 4, Light.Red)] [InlineData(false, false, 0, Light.Red)] // on, but no remote desktop
    public void Judges_what_came_back(bool first, bool second, int pings, Light light) => Assert.Equal(light, ServerCheck.Judge(first, second, pings));

    [Fact] public async Task Looks_at_a_real_port()
    {
        var door = new System.Net.Sockets.TcpListener(System.Net.IPAddress.Loopback, 0);
        door.Start();
        var port = ((System.Net.IPEndPoint)door.LocalEndpoint).Port;
        Assert.Equal(Light.Green, await ServerCheck.LookAsync(new RdpAddress("127.0.0.1", port)));
        door.Stop();
        Assert.Equal(Light.Red, await ServerCheck.LookAsync(new RdpAddress("127.0.0.1", port)));
    }
}

public class MovedPathTests
{
    private static string Make(TempDir t, params string[] parts)
    {
        var f = Path.Combine([t.Path, .. parts]);
        Directory.CreateDirectory(Path.GetDirectoryName(f)!);
        File.WriteAllText(f, "");
        return f;
    }

    [Fact] public void Finds_the_same_file_in_the_folder_of_the_newest_version()
    {
        using var t = new TempDir();
        Make(t, "DataGrip 2026.2", "bin", "datagrip.exe");
        var newest = Make(t, "DataGrip 2026.10.1", "bin", "datagrip.exe");
        Make(t, "DataGrip 2027.1", "bin", "other.exe"); // no such program in there
        Make(t, "PyCharm 2028.1", "bin", "datagrip.exe"); // another product
        Assert.Equal(newest, MovedPath.Find(Path.Combine(t.Path, "DataGrip 2026.1.4", "bin", "datagrip.exe")));
    }

    [Fact] public void Leaves_everything_else_alone()
    {
        using var t = new TempDir();
        var here = Make(t, "Tool 1.0", "a.exe");
        Make(t, "Tool 2.0", "a.exe");
        Assert.Equal(here, MovedPath.Find(here)); // still there: the user's choice stands
        foreach (var p in new[] { Path.Combine(t.Path, "Tool 1.0", "b.exe"), Path.Combine(t.Path, "Gone", "a.exe"), "notepad.exe", "https://a.b/1.2/c", @"shell:AppsFolder\Some.App_1!App", "" })
            Assert.Equal(p, MovedPath.Find(p));
    }

    [Fact] public void Asks_the_registry_about_Store_apps()
    {
        using var t = new TempDir();
        var now = Make(t, "WindowsApps", "X.Slack_4.60.1.0_x64__abc", "app", "Slack.exe");
        var old = Path.Combine(t.Path, "WindowsApps", "X.Slack_4.53.304.0_x64__abc", "app", "Slack.exe");
        Assert.Equal(now, MovedPath.Find(old, () => ["X.Slack_4.60.1.0_x64__abc", "X.Slack_4.70.0.0_x64__other"]));
        Assert.Equal(old, MovedPath.Find(old, () => []));
    }
}

public sealed class TempDir : IDisposable
{
    public string Path { get; } = System.IO.Path.Combine(System.IO.Path.GetTempPath(), "launcher-test-" + Guid.NewGuid().ToString("N"));
    public TempDir() => Directory.CreateDirectory(Path);
    public void Dispose() { try { Directory.Delete(Path, true); } catch (IOException) { } }
}

public class ConfigStoreTests
{
    [Fact] public void First_run_writes_the_starter_menu()
    {
        using var d = new TempDir();
        var s = ConfigStore.Open(Path.Combine(d.Path, "cfg"));
        Assert.True(s.FirstRun);
        Assert.Null(s.LoadError);
        Assert.True(File.Exists(s.ConfigPath));
        Assert.NotNull(s.Current.FindNode("rdp"));
    }

    [Fact] public void A_broken_file_is_never_overwritten_and_the_app_falls_back_to_defaults()
    {
        using var d = new TempDir();
        File.WriteAllText(Path.Combine(d.Path, "config.json"), "{ broken");
        var s = ConfigStore.Open(d.Path);
        Assert.False(s.FirstRun);
        Assert.NotNull(s.LoadError);
        Assert.NotNull(s.Current.FindNode("rdp")); // running on defaults
        Assert.Equal("{ broken", File.ReadAllText(s.ConfigPath)); // the user's file is untouched
        Assert.Equal("{ broken", s.RawText());
    }

    [Fact] public void Save_persists_the_UIs_json_verbatim_and_updates_current()
    {
        using var d = new TempDir();
        var s = ConfigStore.Open(d.Path);
        const string json = """{ "trigger": {"type":"keyboard","shortcut":"F9"}, "theme": {"accent":"#fff","futureKey":1}, "menu": [{"id":"x"}] }""";
        s.Save(json);
        Assert.Equal(json, File.ReadAllText(s.ConfigPath)); // unknown/theme keys survive: never re-serialised
        Assert.NotNull(s.Current.FindNode("x"));
        Assert.Null(s.LoadError);
        Assert.False(File.Exists(s.ConfigPath + ".tmp"));
    }

    [Fact] public void A_deleted_config_is_restored_from_the_newest_backup_not_reset()
    {
        using var d = new TempDir();
        var cfg = Path.Combine(d.Path, "cfg");
        var backups = Path.Combine(d.Path, "backups");
        var s = ConfigStore.Open(cfg, backups);
        const string json = """{ "trigger": {"type":"keyboard","shortcut":"F9"}, "menu": [{"id":"mine"}] }""";
        s.Save(json);
        Directory.Delete(cfg, recursive: true); // the whole config folder is wiped

        var again = ConfigStore.Open(cfg, backups);
        Assert.False(again.FirstRun);
        Assert.NotNull(again.Current.FindNode("mine"));
        Assert.Equal(json, File.ReadAllText(again.ConfigPath));
    }

    [Fact] public void Invalid_save_writes_nothing()
    {
        using var d = new TempDir();
        var s = ConfigStore.Open(d.Path);
        var before = File.ReadAllText(s.ConfigPath);
        Assert.Throws<ConfigException>(() => s.Save("""{"trigger":{"type":"keyboard","shortcut":"F1"},"menu":[{"id":"a"},{"id":"a"}]}"""));
        Assert.Equal(before, File.ReadAllText(s.ConfigPath));
    }

    [Fact] public void Env_lookup_reads_dotenv_then_the_process_environment()
    {
        using var d = new TempDir();
        var s = ConfigStore.Open(d.Path);
        File.WriteAllText(Path.Combine(d.Path, ".env"), "APP_TEST_FROM_FILE=file\nAPP_TEST_BOTH=file\n");
        Environment.SetEnvironmentVariable("APP_TEST_BOTH", "process");
        Environment.SetEnvironmentVariable("APP_TEST_ONLY_PROC", "proc");
        try
        {
            var look = s.EnvLookup();
            Assert.Equal("file", look("APP_TEST_FROM_FILE"));
            Assert.Equal("file", look("APP_TEST_BOTH"));       // .env wins over the process environment
            Assert.Equal("proc", look("APP_TEST_ONLY_PROC"));
            Assert.Null(look("APP_TEST_NOT_DEFINED"));
        }
        finally { Environment.SetEnvironmentVariable("APP_TEST_BOTH", null); Environment.SetEnvironmentVariable("APP_TEST_ONLY_PROC", null); }
    }
}

public class ImageTests
{
    [Fact] public void Import_copies_into_config_images_once_and_resolves_relative()
    {
        using var d = new TempDir();
        var cfg = Path.Combine(d.Path, "cfg");
        var src = Path.Combine(d.Path, "a.png");
        File.WriteAllBytes(src, new byte[] { 1, 2, 3 });
        var rel = ImageLoader.Import(src, cfg);
        Assert.Equal("images/a.png", rel);
        Assert.Equal(rel, ImageLoader.Import(src, cfg));                       // same file: no duplicate
        Assert.Equal(rel, ImageLoader.Import(Path.Combine(cfg, rel), cfg));    // already imported
        File.Delete(src);                                                       // original gone: the copy still works
        Assert.Equal("data:image/png;base64,AQID", ImageLoader.ToDataUrl(ImageLoader.Resolve(rel, cfg)));
        var other = Path.Combine(d.Path, "sub"); Directory.CreateDirectory(other);
        File.WriteAllBytes(Path.Combine(other, "a.png"), new byte[] { 9 });
        Assert.Equal("images/a-2.png", ImageLoader.Import(Path.Combine(other, "a.png"), cfg)); // same name, different content
    }

    [Fact] public void Rejects_unknown_extension() => Assert.Throws<LauncherException>(() => ImageLoader.ToDataUrl("x.exe"));
    [Fact] public void Rejects_missing_file() => Assert.Throws<LauncherException>(() => ImageLoader.ToDataUrl("/nope/missing.png"));

    [Fact] public void Encodes_a_file()
    {
        using var d = new TempDir();
        var f = Path.Combine(d.Path, "a.PNG");
        File.WriteAllBytes(f, [1, 2, 3]);
        Assert.Equal("data:image/png;base64,AQID", ImageLoader.ToDataUrl(f));
    }
}
