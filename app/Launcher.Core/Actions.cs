using System.Diagnostics;

namespace Launcher.Core;

/// <summary>An action with every ${ENV} placeholder resolved, ready to run.</summary>
public abstract record Prepared;

public sealed record OpenPrepared(string Target) : Prepared;

public sealed record SpawnPrepared(string Program, IReadOnlyList<string> Args, string? Cwd, bool Hidden) : Prepared;

/// <summary>A command line to run inside a console window of <paramref name="Shell"/> (powershell, pwsh or cmd).</summary>
public sealed record TerminalPrepared(string CommandLine, string Shell, bool KeepOpen, string? Cwd) : Prepared;

public sealed record SettingsPrepared : Prepared;

public sealed record CloseStuckPrepared : Prepared;

public sealed record KeysPrepared(IReadOnlyList<Shortcut> Keys) : Prepared;

/// <param name="Images">As written: absolute, or relative to the config folder.</param>
public sealed record PastePrepared(string? Text, IReadOnlyList<string> Images) : Prepared;

public sealed record SeveralPrepared(IReadOnlyList<(string Label, Prepared Action)> Steps) : Prepared;

public static class ActionPreparer
{
    public static Prepared Prepare(MenuAction action, Func<string, string?> env)
    {
        string Ex(string s) => EnvExpander.Expand(s, env);
        return action switch
        {
            OpenAction a => new OpenPrepared(Ex(a.Path)),
            UrlAction a => new OpenPrepared(Ex(a.Url)),
            RdpAction a => new SpawnPrepared("mstsc.exe", [Ex(a.File), .. a.Args.Select(Ex)], null, false),
            RunAction { Terminal: true } a => new TerminalPrepared(Ex(a.Command), a.Shell, a.KeepOpen, a.Cwd is null ? null : Ex(a.Cwd)),
            RunAction a => new SpawnPrepared(Ex(a.Command), a.Args.Select(Ex).ToList(), a.Cwd is null ? null : Ex(a.Cwd), a.Hidden),
            SettingsAction => new SettingsPrepared(),
            CloseStuckAction => new CloseStuckPrepared(),
            KeysAction a => new KeysPrepared(Shortcut.ParseAll(a.Keys)),
            PasteAction { Images.Count: 0 } a when string.IsNullOrEmpty(a.Text) => throw new LauncherException("there is nothing to paste yet"),
            PasteAction a => new PastePrepared(a.Text, a.Images), // just text: a dollar sign in it means nothing
            SeveralAction { Steps.Count: 0 } => throw new LauncherException("there is nothing in its list yet"),
            SeveralAction a => new SeveralPrepared([.. a.Steps.Select(s => (s.Label, Prepare(s.Action, env)))]),
            _ => throw new LauncherException($"unsupported action {action.GetType().Name}"),
        };
    }
}

public static class ActionRunner
{
    /// <summary>How a terminal command is launched (a visible console window; kept open or closed afterwards).</summary>
    public static ProcessStartInfo TerminalStart(TerminalPrepared t)
    {
        var psi = new ProcessStartInfo { UseShellExecute = false, CreateNoWindow = false, WorkingDirectory = t.Cwd ?? "" };
        if (t.Shell == "cmd")
        {
            psi.FileName = "cmd.exe";
            // /s strips exactly the outer quotes, so the command line may itself contain quotes
            psi.Arguments = $"/s {(t.KeepOpen ? "/k" : "/c")} \"{t.CommandLine}\"";
        }
        else
        {
            psi.FileName = t.Shell == "pwsh" ? "pwsh.exe" : "powershell.exe";
            if (t.KeepOpen) psi.ArgumentList.Add("-NoExit");
            psi.ArgumentList.Add("-Command");
            psi.ArgumentList.Add(t.CommandLine);
        }
        return psi;
    }

    /// <summary>Perform the side effect. <see cref="SettingsPrepared"/> and <see cref="CloseStuckPrepared"/> are the host's job, not ours.</summary>
    public static void Run(Prepared p)
    {
        switch (p)
        {
            case OpenPrepared o:
                if (string.IsNullOrWhiteSpace(o.Target)) throw new LauncherException("nothing to open (empty path)");
                o = o with { Target = MovedPath.Find(o.Target) };
                try
                {
                    // an .exe is started detached (no console, own process group) so closing a terminal never kills it
                    if (DetachedLauncher.IsExecutable(o.Target)) DetachedLauncher.Start(o.Target);
                    else Process.Start(new ProcessStartInfo(o.Target) { UseShellExecute = true })?.Dispose();
                }
                catch (Exception e) { throw new LauncherException($"could not open `{o.Target}`: {e.Message}"); }
                break;

            case SpawnPrepared s:
                if (string.IsNullOrWhiteSpace(s.Program)) throw new LauncherException("no program to run (empty command)");
                var psi = new ProcessStartInfo(MovedPath.Find(s.Program))
                {
                    UseShellExecute = false,
                    CreateNoWindow = s.Hidden,
                    WorkingDirectory = s.Cwd ?? "",
                };
                foreach (var a in s.Args) psi.ArgumentList.Add(a);
                try { Process.Start(psi)?.Dispose(); }
                catch (Exception e) { throw new LauncherException($"could not start `{s.Program}`: {e.Message}"); }
                break;

            case TerminalPrepared t:
                if (string.IsNullOrWhiteSpace(t.CommandLine)) throw new LauncherException("no command to run (empty command)");
                var tpsi = TerminalStart(t);
                try { Process.Start(tpsi)?.Dispose(); }
                catch (Exception e) { throw new LauncherException($"could not open {tpsi.FileName}: {e.Message}"); }
                break;

            case SettingsPrepared or CloseStuckPrepared or SeveralPrepared or KeysPrepared or PastePrepared:
                break;
        }
    }

    /// <summary>A moment between two, so that the windows come up in their order and the PC isn't asked for everything at once.</summary>
    public static readonly TimeSpan Between = TimeSpan.FromMilliseconds(400);

    /// <summary>Open them one after the other. What fails doesn't stop the rest: the answer says what did, and why.</summary>
    public static async Task<IReadOnlyList<(string Label, string Problem)>> RunAllAsync(SeveralPrepared all, Action<Prepared>? run = null, TimeSpan? between = null)
    {
        var failed = new List<(string, string)>();
        for (var i = 0; i < all.Steps.Count; i++)
        {
            if (i > 0) await Task.Delay(between ?? Between);
            var (label, action) = all.Steps[i];
            try { await Task.Run(() => (run ?? Run)(action)); }
            catch (LauncherException e) { failed.Add((label, e.Message)); }
        }
        return failed;
    }
}
