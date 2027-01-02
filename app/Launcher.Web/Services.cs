using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Threading.Channels;
using Launcher.Core;

namespace Launcher.Web;

public sealed record LauncherWebOptions(
    ConfigStore Store,
    IDesktop Desktop,
    /// <summary>Secret required on every request except static assets.</summary>
    string Token,
    /// <summary>Folder containing <c>ui/app.js</c> and <c>ui/app.css</c> (the built React bundle).</summary>
    string WebRoot,
    /// <summary>0 = pick a free port.</summary>
    int Port = 0,
    /// <summary>Where new versions come from; tests pass their own.</summary>
    Updater? Updater = null,
    /// <summary>How a server is looked at; tests pass their own.</summary>
    Func<RdpAddress, CancellationToken, Task<Light>>? Look = null)
{
    public static string NewToken() => Convert.ToHexString(RandomNumberGenerator.GetBytes(24));
}

public sealed record BusMessage(string Event, string DataJson);

/// <summary>Fan-out of server-sent events (menu:open, menu:close, config:changed) to every connected page.</summary>
public sealed class EventBus
{
    private readonly ConcurrentDictionary<Guid, Channel<BusMessage>> _subs = new();

    public int SubscriberCount => _subs.Count;

    public void Publish(string name, object? payload = null)
    {
        var msg = new BusMessage(name, System.Text.Json.JsonSerializer.Serialize(payload ?? new { }, JsonOpts));
        foreach (var ch in _subs.Values) ch.Writer.TryWrite(msg);
    }

    public Subscription Subscribe()
    {
        var id = Guid.NewGuid();
        var ch = Channel.CreateBounded<BusMessage>(new BoundedChannelOptions(64) { FullMode = BoundedChannelFullMode.DropOldest });
        _subs[id] = ch;
        return new Subscription(ch.Reader, () => _subs.TryRemove(id, out _));
    }

    internal static readonly System.Text.Json.JsonSerializerOptions JsonOpts = new(System.Text.Json.JsonSerializerDefaults.Web);

    public sealed class Subscription(ChannelReader<BusMessage> reader, Action onDispose) : IDisposable
    {
        public ChannelReader<BusMessage> Reader { get; } = reader;
        public void Dispose() => onDispose();
    }
}
