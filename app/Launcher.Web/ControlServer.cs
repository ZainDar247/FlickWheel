using System.IO.Pipes;
using System.Text;
using System.Text.Json;
using Launcher.Core;
using Microsoft.Extensions.Hosting;

namespace Launcher.Web;

/// <summary>
/// Lets the CLI drive the running app: a named pipe only the current Windows user can open (CurrentUserOnly),
/// one JSON line in, one JSON line out. It accepts a fixed set of commands; like the HTTP API it can run a menu
/// item by id but never an arbitrary command.
/// </summary>
public sealed class ControlServer(AppService app, ConfigStore store, IDesktop desktop) : BackgroundService
{
    private const int MaxRequestChars = 8 * 1024 * 1024;

    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        await Task.Yield();
        while (!ct.IsCancellationRequested)
        {
            NamedPipeServerStream? pipe = null;
            try
            {
                pipe = new NamedPipeServerStream(AppPaths.PipeName(store.Dir), PipeDirection.InOut,
                    NamedPipeServerStream.MaxAllowedServerInstances, PipeTransmissionMode.Byte,
                    PipeOptions.Asynchronous | PipeOptions.CurrentUserOnly);
                await pipe.WaitForConnectionAsync(ct);
                _ = ServeAsync(pipe, ct);
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException or OperationCanceledException)
            {
                // the CLI is a convenience: trouble with its pipe must never take the app down
                if (pipe is not null) await pipe.DisposeAsync();
                if (ct.IsCancellationRequested) return;
                try { await Task.Delay(1000, ct); } catch (OperationCanceledException) { return; }
            }
        }
    }

    private async Task ServeAsync(NamedPipeServerStream pipe, CancellationToken ct)
    {
        await using var owned = pipe;
        try
        {
            using var limit = CancellationTokenSource.CreateLinkedTokenSource(ct);
            limit.CancelAfter(TimeSpan.FromSeconds(10));
            var line = await ReadLineAsync(pipe, limit.Token);

            ControlResponse reply;
            Func<Task>? afterReply = null;
            try
            {
                var req = JsonSerializer.Deserialize<ControlRequest>(line, ControlProtocol.Json) ?? throw new LauncherException("empty request");
                afterReply = await HandleAsync(req);
                reply = new ControlResponse(true, null, Environment.ProcessId, store.Dir, store.LoadError);
            }
            catch (JsonException) { reply = new ControlResponse(false, "malformed request"); }
            catch (Exception e) when (e is not OperationCanceledException) { reply = new ControlResponse(false, e.Message); }

            await pipe.WriteAsync(ControlProtocol.Utf8.GetBytes(JsonSerializer.Serialize(reply, ControlProtocol.Json) + "\n"), ct);
            await pipe.FlushAsync(ct);
            // quitting tears this pipe down, so let the CLI read its answer (it then hangs up) first
            if (afterReply is not null)
            {
                using var hangUp = CancellationTokenSource.CreateLinkedTokenSource(ct);
                hangUp.CancelAfter(TimeSpan.FromSeconds(2));
                try { _ = await pipe.ReadAsync(new byte[1], hangUp.Token); } catch (Exception e) when (e is IOException or OperationCanceledException) { }
                await afterReply();
            }
        }
        catch (Exception) { /* client went away, or the app is exiting */ }
    }

    /// <summary>Do the work; anything that ends the process is returned, to run after the reply was sent.</summary>
    private async Task<Func<Task>?> HandleAsync(ControlRequest r)
    {
        switch (r.Cmd)
        {
            case "ping": return null;
            case "save": await app.SaveAsync(r.Json ?? throw new LauncherException("nothing to save")); return null;
            case "run": await app.RunAsync(r.Id ?? throw new LauncherException("no menu item given")); return null;
            case "settings": await desktop.OpenSettingsAsync(); return null;
            case "guide": await app.OpenGuideAsync(r.Id ?? throw new LauncherException("no guide given")); return null;
            case "menu": await desktop.OpenMenuAsync(); return null;
            case "restart": return desktop.RestartAsync;
            case "quit": return desktop.QuitAsync;
            default: throw new LauncherException($"unknown command `{r.Cmd}` (is the app older than the CLI?)");
        }
    }

    private static async Task<string> ReadLineAsync(Stream s, CancellationToken ct)
    {
        using var reader = new StreamReader(s, ControlProtocol.Utf8, leaveOpen: true);
        var sb = new StringBuilder();
        var buf = new char[8192];
        while (sb.Length <= MaxRequestChars)
        {
            var n = await reader.ReadAsync(buf, ct);
            if (n == 0) return sb.ToString();
            var end = Array.IndexOf(buf, '\n', 0, n);
            if (end >= 0) return sb.Append(buf, 0, end).ToString();
            sb.Append(buf, 0, n);
        }
        throw new LauncherException("request too large");
    }
}
