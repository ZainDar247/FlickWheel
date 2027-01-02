using System.Net.NetworkInformation;
using System.Net.Sockets;

namespace Launcher.Core;

/// <summary>Grey: still checking. Green: answers. Yellow: answers, but something got lost on the way. Red: no answer.</summary>
public enum Light { Grey, Green, Yellow, Red }

/// <summary>The computer an .rdp file connects to.</summary>
public sealed record RdpAddress(string Host, int Port)
{
    /// <summary>Null if it can't be told from here: no address in it, or it goes through a gateway that only Remote Desktop itself can pass.</summary>
    public static RdpAddress? Read(string file)
    {
        try
        {
            string? host = null, gateway = null;
            int port = 3389, method = 0;
            foreach (var line in File.ReadLines(file))
            {
                var p = line.Split(':', 3);
                if (p.Length < 3) continue;
                var v = p[2].Trim();
                switch (p[0].Trim().ToLowerInvariant())
                {
                    case "full address": host = v; break;
                    case "server port": if (int.TryParse(v, out var n) && n is > 0 and < 65536) port = n; break;
                    case "gatewayhostname": gateway = v; break;
                    case "gatewayusagemethod": _ = int.TryParse(v, out method); break;
                }
            }
            if (string.IsNullOrWhiteSpace(host) || method is 1 or 2 && !string.IsNullOrWhiteSpace(gateway)) return null;
            var colon = host.LastIndexOf(':');
            // "host:3390" has a port; a bare IPv6 address has several colons and none
            if (colon > 0 && (host.IndexOf(':') == colon || host[colon - 1] == ']') && int.TryParse(host[(colon + 1)..], out var own)) { port = own; host = host[..colon]; }
            return new RdpAddress(host.Trim('[', ']').ToLowerInvariant(), port); // one server, however it is written
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { return null; }
    }
}

/// <summary>Knocks on a server's door: one connection to its remote desktop port, closed at once, and four pings if that worked. Two connections at most, and it never signs in.</summary>
public static class ServerCheck
{
    public const int Pings = 4;
    private static readonly TimeSpan Knock = TimeSpan.FromMilliseconds(1500);

    /// <param name="first">The port answered.</param>
    /// <param name="second">It answered when asked again.</param>
    /// <param name="answered">How many of the pings came back. None at all only means that the server, or a firewall, doesn't answer pings.</param>
    public static Light Judge(bool first, bool second, int answered) =>
        !first && !second ? Light.Red : first && answered is 0 or Pings ? Light.Green : Light.Yellow;

    public static async Task<Light> LookAsync(RdpAddress a, CancellationToken ct = default)
    {
        // one thing after the other, so that nothing is sent that can't change the answer any more
        var first = await OpensAsync(a, ct);
        if (first is null) return Light.Red;
        if (first is false) return Judge(false, await OpensAsync(a, ct) is true, 0);
        return Judge(true, true, await PingAsync(a.Host, ct));
    }

    /// <summary>False: no answer in time, which may be bad luck. Null: a clear no (refused, or no such name), so asking again is no use.</summary>
    private static async Task<bool?> OpensAsync(RdpAddress a, CancellationToken ct)
    {
        using var limit = CancellationTokenSource.CreateLinkedTokenSource(ct);
        limit.CancelAfter(Knock);
        try
        {
            using var c = new TcpClient();
            await c.ConnectAsync(a.Host, a.Port, limit.Token);
            return true;
        }
        catch (SocketException e) when (e.SocketErrorCode is SocketError.ConnectionRefused or SocketError.HostNotFound or SocketError.NoData) { return null; }
        catch (Exception e) when (e is SocketException or OperationCanceledException or ArgumentException or ObjectDisposedException) { return false; }
    }

    private static async Task<int> PingAsync(string host, CancellationToken ct)
    {
        var all = Enumerable.Range(0, Pings).Select(async i =>
        {
            try
            {
                await Task.Delay(i * 150, ct);
                using var p = new Ping();
                return (await p.SendPingAsync(host, TimeSpan.FromMilliseconds(900), cancellationToken: ct)).Status == IPStatus.Success;
            }
            catch (Exception e) when (e is PingException or OperationCanceledException or ArgumentException or InvalidOperationException) { return false; }
        });
        return (await Task.WhenAll(all)).Count(x => x);
    }
}
