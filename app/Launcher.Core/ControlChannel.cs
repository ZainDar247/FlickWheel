using System.IO.Pipes;
using System.Text;
using System.Text.Json;

namespace Launcher.Core;

/// <summary>What the CLI may ask of the running app. One JSON line each way over a named pipe.</summary>
public sealed record ControlRequest(string Cmd, string? Json = null, string? Id = null);

public sealed record ControlResponse(bool Ok, string? Error = null, int Pid = 0, string? ConfigDir = null, string? LoadError = null);

public static class ControlProtocol
{
    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    public static readonly UTF8Encoding Utf8 = new(false);
}

public static class ControlClient
{
    /// <summary>
    /// Send one request to the app that owns <paramref name="dir"/>. Returns null if no such app is listening.
    /// CurrentUserOnly makes the client refuse a pipe that another account created.
    /// </summary>
    public static ControlResponse? Send(string dir, ControlRequest request, int connectMs = 400, int replyMs = 20_000) =>
        SendAsync(dir, request, connectMs, replyMs).GetAwaiter().GetResult();

    private static async Task<ControlResponse?> SendAsync(string dir, ControlRequest request, int connectMs, int replyMs)
    {
        await using var pipe = new NamedPipeClientStream(".", AppPaths.PipeName(dir), PipeDirection.InOut,
            PipeOptions.Asynchronous | PipeOptions.CurrentUserOnly);
        try { await pipe.ConnectAsync(connectMs).ConfigureAwait(false); }
        catch (TimeoutException) { return null; }
        catch (UnauthorizedAccessException)
        {
            throw new LauncherException("the running app can't be reached: it was started by another account or as administrator (run this from the same kind of terminal)");
        }

        using var limit = new CancellationTokenSource(replyMs);
        try
        {
            var line = JsonSerializer.Serialize(request, ControlProtocol.Json) + "\n";
            await pipe.WriteAsync(ControlProtocol.Utf8.GetBytes(line), limit.Token).ConfigureAwait(false);
            await pipe.FlushAsync(limit.Token).ConfigureAwait(false);
            using var reader = new StreamReader(pipe, ControlProtocol.Utf8, leaveOpen: true);
            var reply = await reader.ReadLineAsync(limit.Token).ConfigureAwait(false);
            return reply is null
                ? throw new LauncherException("the app closed the connection without answering")
                : JsonSerializer.Deserialize<ControlResponse>(reply, ControlProtocol.Json);
        }
        catch (OperationCanceledException) { throw new LauncherException("the app did not answer in time"); }
        catch (IOException e) { throw new LauncherException($"lost the connection to the app: {e.Message}"); }
    }
}
