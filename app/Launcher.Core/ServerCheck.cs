using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;

namespace Launcher.Core;

/// <summary>Grey: still checking. Green: answers. Yellow: answers, but something got lost on the way. Red: no answer.</summary>
public enum Light { Grey, Green, Yellow, Red }

/// <summary>The computer an .rdp file connects to.</summary>
public static class RdpAddress
{
    /// <summary>Its name or number, without the port. Null if it can't be told from here: no address in it, or it goes through a gateway that only Remote Desktop itself can pass.</summary>
    public static string? Read(string file)
    {
        try
        {
            string? host = null, gateway = null;
            var method = 0;
            foreach (var line in File.ReadLines(file))
            {
                var p = line.Split(':', 3);
                if (p.Length < 3) continue;
                var v = p[2].Trim();
                switch (p[0].Trim().ToLowerInvariant())
                {
                    case "full address": host = v; break;
                    case "gatewayhostname": gateway = v; break;
                    case "gatewayusagemethod": _ = int.TryParse(v, out method); break;
                }
            }
            if (string.IsNullOrWhiteSpace(host) || method is 1 or 2 && !string.IsNullOrWhiteSpace(gateway)) return null;
            var colon = host.LastIndexOf(':');
            // "host:3390" has a port; a bare IPv6 address has several colons and none
            if (colon > 0 && (host.IndexOf(':') == colon || host[colon - 1] == ']') && int.TryParse(host[(colon + 1)..], out _)) host = host[..colon];
            return host.Trim('[', ']').ToLowerInvariant(); // one server, however it is written
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { return null; }
    }
}

/// <summary>Pings a server a few times, and does nothing else: no connection, no signing in.</summary>
public static class ServerCheck
{
    public const int Pings = 5;
    private static readonly TimeSpan Wait = TimeSpan.FromSeconds(1);

    /// <param name="answered">How many of the pings came back. None can also mean that the server, or a firewall, ignores pings.</param>
    public static Light Judge(int answered) => answered >= Pings ? Light.Green : answered > 0 ? Light.Yellow : Light.Red;

    public static async Task<Light> LookAsync(string host, CancellationToken ct = default)
    {
        if (await AddressAsync(host, ct) is not { } at) return Light.Red; // no such name: nobody to ping
        var all = Enumerable.Range(0, Pings).Select(async i =>
        {
            try
            {
                await Task.Delay(i * 150, ct);
                using var p = new Ping();
                return (await p.SendPingAsync(at, Wait, cancellationToken: ct)).Status == IPStatus.Success;
            }
            catch (Exception e) when (e is PingException or OperationCanceledException or ArgumentException or InvalidOperationException) { return false; }
        });
        return Judge((await Task.WhenAll(all)).Count(x => x));
    }

    /// <summary>The name is looked up once, not for every ping.</summary>
    private static async Task<IPAddress?> AddressAsync(string host, CancellationToken ct)
    {
        using var limit = CancellationTokenSource.CreateLinkedTokenSource(ct);
        limit.CancelAfter(TimeSpan.FromSeconds(3));
        try { return (await Dns.GetHostAddressesAsync(host, limit.Token)).OrderBy(a => a.AddressFamily == AddressFamily.InterNetwork ? 0 : 1).FirstOrDefault(); }
        catch (Exception e) when (e is SocketException or OperationCanceledException or ArgumentException) { return null; }
    }
}
