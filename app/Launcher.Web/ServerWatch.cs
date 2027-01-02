using System.Collections.Concurrent;
using Launcher.Core;

namespace Launcher.Web;

/// <summary>The lights on the remote desktops of the ring. Servers are only looked at while the ring is open, and not again within half a minute.</summary>
public sealed class ServerWatch(ConfigStore store, EventBus bus, Func<RdpAddress, CancellationToken, Task<Light>>? look = null)
{
    private static readonly TimeSpan Fresh = TimeSpan.FromSeconds(30);
    private readonly ConcurrentDictionary<RdpAddress, (Light Light, DateTime At)> _seen = new();
    private readonly ConcurrentDictionary<RdpAddress, byte> _busy = new();
    private readonly SemaphoreSlim _few = new(12); // a hundred servers at once would look like an attack

    /// <summary>What is known now, by menu item; the rest follows as "servers:light" events. Empty when it is switched off.</summary>
    public IReadOnlyDictionary<string, string> Look()
    {
        if (!store.Current.Behavior.ServerLights) return new Dictionary<string, string>();
        var env = store.EnvLookup();
        var byServer = new Dictionary<RdpAddress, List<string>>();
        void Walk(IReadOnlyList<Node> nodes)
        {
            foreach (var n in nodes)
            {
                if (n.Children is { } c) { Walk(c); continue; }
                var file = n.Action switch { RdpAction r => r.File, OpenAction o when o.Path.EndsWith(".rdp", StringComparison.OrdinalIgnoreCase) => o.Path, _ => null };
                if (file is null) continue;
                try { if (RdpAddress.Read(MovedPath.Find(EnvExpander.Expand(file, env))) is { } a) (byServer.TryGetValue(a, out var l) ? l : byServer[a] = []).Add(n.Id); }
                catch (LauncherException) { /* a variable is missing: choosing the item says so */ }
            }
        }
        Walk(store.Current.Menu);

        var now = new Dictionary<string, string>();
        foreach (var (a, ids) in byServer)
        {
            var known = _seen.TryGetValue(a, out var s) && DateTime.UtcNow - s.At < Fresh;
            foreach (var id in ids) now[id] = Name(known ? s.Light : Light.Grey);
            if (!known && _busy.TryAdd(a, 0)) _ = LookAsync(a);
        }
        return now;

        async Task LookAsync(RdpAddress a)
        {
            await _few.WaitAsync();
            try
            {
                var light = await (look ?? ServerCheck.LookAsync)(a, CancellationToken.None);
                _seen[a] = (light, DateTime.UtcNow);
                bus.Publish("servers:light", byServer[a].ToDictionary(id => id, _ => Name(light)));
            }
            finally { _few.Release(); _busy.TryRemove(a, out _); }
        }
    }

    private static string Name(Light l) => l.ToString().ToLowerInvariant();
}
