using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Unicode;
using Launcher.Core;

namespace Launcher.Cli;

/// <summary>
/// The command line front end: everything the Settings window and tray menu can do. Exit codes: 0 done,
/// 1 the operation failed (nothing was changed), 2 the command line was wrong.
/// </summary>
public sealed partial class CliApp(TextWriter stdout, TextWriter stderr, TextReader stdin, int connectMs = 400)
{
    // same layout the Settings window writes, so switching between the two gives no noisy diffs
    private static readonly JsonSerializerOptions FileJson = new() { WriteIndented = true, NewLine = "\n", Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
    // machine output is pure ASCII, so no console code page can garble it
    private static readonly JsonSerializerOptions OutJson = new() { WriteIndented = true, NewLine = "\n", Encoder = JavaScriptEncoder.Create(UnicodeRanges.BasicLatin) };

    private readonly List<string> _warnings = [];
    private readonly HashSet<string> _touched = [];
    private string[] _tokens = [];
    private string? _configDir;

    public int Run(string[] argv)
    {
        var json = argv.TakeWhile(a => a != "--").Contains("--json");
        try
        {
            _tokens = argv;
            Dispatch(argv);
            return 0;
        }
        catch (Exception e) when (e is LauncherException or IOException or UnauthorizedAccessException or JsonException or System.Security.SecurityException)
        {
            var usage = e is UsageException;
            if (json) stdout.WriteLine(new JsonObject { ["ok"] = false, ["error"] = e.Message, ["usage"] = usage }.ToJsonString(OutJson));
            else
            {
                stderr.WriteLine($"error: {e.Message}");
                if (usage) stderr.WriteLine($"Try: {Brand.Command} help {Help.TopicFor(argv)}".TrimEnd());
            }
            return usage ? 2 : 1;
        }
    }

    private void Dispatch(string[] argv)
    {
        // global options may come before the command: --json list
        var skip = 0;
        while (skip < argv.Length && argv[skip].StartsWith('-') && argv[skip] is not ("--help" or "-h" or "--version"))
            skip += argv[skip] == "--config-dir" ? 2 : 1;
        if (skip >= argv.Length) { stdout.WriteLine(Help.For("")); return; }
        var cmd = Help.Canonical(argv[skip]);
        var rest = argv.Take(skip).Concat(argv.Skip(skip + 1)).ToList();

        if (cmd is "--version" or "version") { stdout.WriteLine($"{Brand.Command} {typeof(CliApp).Assembly.GetName().Version!.ToString(3)}"); return; }
        if (cmd is "--help" or "-h" or "help") { stdout.WriteLine(Help.For(rest.Where((r, i) => !r.StartsWith('-') && (i == 0 || rest[i - 1] != "--config-dir")).FirstOrDefault() ?? "")); return; }
        if (rest.TakeWhile(r => r != "--").Any(r => r is "--help" or "-h")) { stdout.WriteLine(Help.For(cmd)); return; }

        switch (cmd)
        {
            case "list": List(rest); break;
            case "show": Show(rest); break;
            case "add": Add(rest); break;
            case "set": Set(rest); break;
            case "remove": Remove(rest); break;
            case "move": Move(rest); break;
            case "duplicate": Duplicate(rest); break;
            case "run": RunItem(rest); break;
            case "trigger": Trigger(rest); break;
            case "theme": Theme(rest); break;
            case "behavior" or "behaviour": BehaviorCmd(rest); break;
            case "startup": Startup(rest); break;
            case "update": Update(rest); break;
            case "path": PathCmd(rest); break;
            case "icons": IconsCmd(rest); break;
            case "env": Env(rest); break;
            case "config": ConfigCmd(rest); break;
            case "backup": Backup(rest); break;
            case "undo": Undo(rest, back: true); break;
            case "redo": Undo(rest, back: false); break;
            case "validate": Validate(rest); break;
            case "app": App(rest); break;
            case "docs": Docs(rest); break;
            case "howto": Howto(rest); break;
            default: throw new UsageException($"unknown command `{cmd}`; `{Brand.Command} help` lists them all");
        }
    }

    // ---------------- plumbing ----------------

    private Args Parse(IEnumerable<string> tokens, string[]? values = null, string[]? flags = null)
    {
        var a = Args.Parse(tokens, values ?? [], flags ?? []);
        _configDir = a.Get("config-dir");
        return a;
    }

    /// <summary>Split "theme set --x" into its sub-command and the rest.</summary>
    private static (string Sub, List<string> Tokens) SubCommand(List<string> rest, string fallback, params string[] allowed)
    {
        // skip leading global options and the value of --config-dir
        var i = 0;
        while (i < rest.Count && rest[i].StartsWith("--", StringComparison.Ordinal)) i += rest[i] == "--config-dir" ? 2 : 1;
        if (i >= rest.Count)
            return fallback != "" ? (fallback, rest) : throw new UsageException($"say what to do: {string.Join(", ", allowed)}");
        var sub = allowed.Contains(rest[i]) ? rest[i] : Help.Canonical(rest[i], allowed);
        if (!allowed.Contains(sub)) throw new UsageException($"unknown sub-command `{sub}`; use one of {string.Join(", ", allowed)}");
        return (sub, [.. rest.Where((_, j) => j != i)]);
    }

    private ConfigStore Open()
    {
        var (dir, backups) = AppPaths.Resolve(_configDir);
        if (backups is not null) Former.MoveIn();
        return ConfigStore.Open(dir, backups);
    }

    private static void RequireHealthy(ConfigStore s)
    {
        if (s.LoadError is { } e)
            throw new LauncherException($"config.json can't be used: {e}. Fix it with `{Brand.Command} config apply <file>`, or go back with `{Brand.Command} backup list` and `{Brand.Command} backup restore`");
    }

    private static JsonObject Root(ConfigStore s) { RequireHealthy(s); return (JsonObject)JsonNode.Parse(s.RawText())!; }

    private void Emit(Args a, JsonObject data, string human)
    {
        if (a.Json)
        {
            var o = new JsonObject { ["ok"] = true };
            foreach (var (k, v) in data.ToList()) { data.Remove(k); o[k] = v; }
            if (_warnings.Count > 0) o["warnings"] = new JsonArray([.. _warnings.Select(w => (JsonNode)w)]);
            stdout.WriteLine(o.ToJsonString(OutJson));
            return;
        }
        foreach (var w in _warnings) stderr.WriteLine($"warning: {w}");
        stdout.WriteLine(human);
    }

    /// <summary>One CLI at a time may read, change and write the config, so parallel commands can't lose each other's edits.</summary>
    private static FileStream Lock(string dir)
    {
        Directory.CreateDirectory(dir);
        var path = Path.Combine(dir, ".cli.lock");
        for (var i = 0; ; i++)
        {
            try { return new FileStream(path, FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None, 1, FileOptions.DeleteOnClose); }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                if (i >= 200) throw new LauncherException($"another {Brand.Command} command is still busy, or {dir} is not writable: {e.Message}");
                Thread.Sleep(100);
            }
        }
    }

    /// <summary>Change the config: read, edit, check, save. <paramref name="edit"/> returns what to report.</summary>
    private void Mutate(Args a, Func<ConfigStore, JsonObject, (JsonObject Data, string Human)> edit)
    {
        using var _ = Lock(AppPaths.Resolve(_configDir).Dir);
        var store = Open();
        var root = Root(store);
        var (data, human) = edit(store, root);
        string json;
        try { json = root.ToJsonString(FileJson); }
        catch (InvalidOperationException) { throw new ConfigException(ConfigParser.TooDeep); } // the writer's own limit
        Commit(a, store, json, data, human);
    }

    /// <summary>Save through the running app if there is one (the change is live at once), otherwise write the file.</summary>
    private void Commit(Args a, ConfigStore store, string json, JsonObject data, string human)
    {
        var errors = ConfigLint.Errors(json);
        if (errors.Count > 0) throw new LauncherException("nothing was saved. " + string.Join("; ", errors.Select(e => $"{e.Where}: {e.Message}")));

        // tell about problems with what was just added or changed right away, not only in `validate`
        if (_touched.Count > 0)
            _warnings.AddRange(ConfigLint.Warnings(json, store).Where(w => w.Where.Split(", ").Any(_touched.Contains) && w.Message != ConfigLint.EmptyFolder).Select(w => $"{w.Where}: {w.Message}"));

        if (a.DryRun)
        {
            data["dryRun"] = true;
            Emit(a, data, $"{human}\n(dry run: nothing was saved)");
            return;
        }
        var reply = ControlClient.Send(store.Dir, new ControlRequest("save", json), connectMs);
        if (reply is { Ok: false }) throw new LauncherException($"the app refused the change, nothing was saved: {reply.Error}");
        if (reply is null)
        {
            store.Save(json);
            // with a config folder of its own, a running app is most likely somebody else's: nothing to warn about
            if (AppPaths.Resolve(_configDir).Backups is not null && AppIsRunning())
                _warnings.Add("saved, but the running app didn't pick it up (it is an older version or uses another config folder). Right-click its tray icon and choose Hard refresh (restart)");
        }
        data["live"] = reply is not null;
        Emit(a, data, human);
    }

    private ControlResponse? Ask(string cmd, string? id = null)
    {
        var r = ControlClient.Send(AppPaths.Resolve(_configDir).Dir, new ControlRequest(cmd, null, id), connectMs);
        return r is { Ok: false } ? throw new LauncherException(r.Error ?? "the app reported an error") : r;
    }

    /// <summary>Some instance holds the single-instance lock, whether or not we can talk to it.</summary>
    private bool AppIsRunning()
    {
        if (!OperatingSystem.IsWindows()) return false;
        try
        {
            if (!Mutex.TryOpenExisting(AppPaths.InstanceMutex(AppPaths.Resolve(_configDir).Dir), out var m)) return false;
            m.Dispose();
            return true;
        }
        catch (UnauthorizedAccessException) { return true; }
    }

    private string ReadInput(string source)
    {
        if (source == "-") return stdin.ReadToEnd().TrimStart('\uFEFF');
        return File.Exists(source) ? File.ReadAllText(source) : throw new LauncherException($"file not found: {source}");
    }
}
