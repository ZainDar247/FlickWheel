using Launcher.Core;

namespace Launcher.Cli;

/// <summary>The command line itself is wrong (exit code 2), as opposed to an operation that failed (exit code 1).</summary>
public sealed class UsageException(string message) : LauncherException(message);

/// <summary>Parsed options of one command. Unknown options are errors: a typo must never be silently ignored.</summary>
public sealed class Args
{
    private static readonly string[] GlobalValues = ["config-dir"];
    private static readonly string[] GlobalFlags = ["json", "dry-run", "help"];

    private static readonly Dictionary<string, string[]> Synonyms = new()
    {
        ["name"] = ["label"], ["title"] = ["label"], ["text"] = ["label"], ["folder"] = ["parent", "into"], ["in"] = ["parent", "into"],
        ["into"] = ["parent"], ["parent"] = ["into"], ["colour"] = ["color"], ["args"] = ["arg"], ["cmd"] = ["command"], ["link"] = ["url"],
        ["rdp"] = ["file"], ["shortcut"] = ["key"], ["hotkey"] = ["key"], ["button"] = ["mouse"], ["dir"] = ["cwd"], ["size"] = ["scale"],
    };

    private readonly Dictionary<string, List<string>> _values = new(StringComparer.Ordinal);
    private readonly HashSet<string> _flags = new(StringComparer.Ordinal);
    private readonly List<string> _positional = [];

    public IReadOnlyList<string> Positional => _positional;

    /// <param name="values">Options that take a value; a trailing * marks one that may be repeated.</param>
    public static Args Parse(IEnumerable<string> tokens, string[] values, string[] flags)
    {
        var repeat = values.Where(v => v.EndsWith('*')).Select(v => v[..^1]).ToHashSet();
        var takesValue = values.Select(v => v.TrimEnd('*')).Concat(GlobalValues).ToHashSet();
        var isFlag = flags.Concat(GlobalFlags).ToHashSet();
        var r = new Args();
        var list = tokens.ToList();
        for (var i = 0; i < list.Count; i++)
        {
            var t = list[i];
            if (t == "-h") t = "--help";
            if (t == "--") { r._positional.AddRange(list.Skip(i + 1)); break; }
            if (!t.StartsWith("--", StringComparison.Ordinal)) { r._positional.Add(t); continue; }

            var eq = t.IndexOf('=');
            var name = eq < 0 ? t[2..] : t[2..eq];
            if (isFlag.Contains(name))
            {
                if (eq >= 0) throw new UsageException($"--{name} does not take a value");
                r._flags.Add(name);
                continue;
            }
            if (!takesValue.Contains(name))
            {
                var known = takesValue.Concat(isFlag).Where(k => !GlobalFlags.Contains(k) && !GlobalValues.Contains(k)).Order().Select(k => "--" + k);
                if (Synonyms.TryGetValue(name, out var meant) && meant.FirstOrDefault(takesValue.Contains) is { } better)
                    throw new UsageException($"unknown option --{name}; did you mean --{better}?");
                throw new UsageException($"unknown option --{name}. This command takes: {string.Join(", ", known.DefaultIfEmpty("no options"))}");
            }

            string value;
            if (eq >= 0) value = t[(eq + 1)..];
            else if (i + 1 >= list.Count) throw new UsageException($"--{name} needs a value");
            else
            {
                value = list[++i];
                if (value.StartsWith("--", StringComparison.Ordinal))
                    throw new UsageException($"--{name} needs a value but is followed by {value} (if that really is the value, write --{name}={value})");
            }
            if (!r._values.TryGetValue(name, out var l)) r._values[name] = l = [];
            else if (!repeat.Contains(name)) throw new UsageException($"--{name} was given more than once");
            l.Add(value);
        }
        return r;
    }

    public bool Json => Flag("json");
    public bool DryRun => Flag("dry-run");
    public bool Flag(string name) => _flags.Contains(name);
    public bool Has(string name) => _values.ContainsKey(name);
    public string? Get(string name) => _values.TryGetValue(name, out var v) ? v[^1] : null;
    public IReadOnlyList<string> All(string name) => _values.TryGetValue(name, out var v) ? v : [];
    /// <summary>Accept a bare word for an option ("add folder Work" for "--label Work"), unless the option was given too.</summary>
    public void WordAs(string option)
    {
        if (_positional.Count != 1 || Has(option)) return;
        _values[option] = [_positional[0]];
        _positional.Clear();
    }

    public bool AnyValue(params string[] names) => names.Any(Has);

    public bool? Bool(string name) => Get(name)?.ToLowerInvariant() switch
    {
        null => null,
        "true" or "on" or "yes" => true,
        "false" or "off" or "no" => false,
        var v => throw new UsageException($"--{name} must be true or false, not `{v}`"),
    };

    public int? Int(string name, int min, int max)
    {
        if (Get(name) is not { } v) return null;
        return int.TryParse(v, out var n) && n >= min && n <= max ? n
            : throw new UsageException($"--{name} must be a whole number from {min} to {max}, not `{v}`");
    }

    public string? OneOf(string name, params string[] allowed)
    {
        if (Get(name) is not { } v) return null;
        return allowed.FirstOrDefault(a => a.Equals(v, StringComparison.OrdinalIgnoreCase))
            ?? throw new UsageException($"--{name} must be one of {string.Join(", ", allowed)}, not `{v}`");
    }

    /// <summary>Exactly the named positionals, e.g. Take("id").</summary>
    public string[] Take(params string[] names)
    {
        if (_positional.Count < names.Length) throw new UsageException($"missing <{names[_positional.Count]}>");
        if (_positional.Count > names.Length) throw new UsageException($"unexpected `{_positional[names.Length]}` (options start with --, and a value with spaces needs quotes)");
        return [.. _positional];
    }

    /// <summary>All the bare words, for commands that take a phrase.</summary>
    public IReadOnlyList<string> Words => _positional;

    public string? TakeOptional()
    {
        if (_positional.Count > 1) throw new UsageException($"unexpected `{_positional[1]}` (options start with --, and a value with spaces needs quotes)");
        return _positional.FirstOrDefault();
    }
}
