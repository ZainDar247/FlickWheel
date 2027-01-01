using Launcher.Core;
using Microsoft.Extensions.Hosting;

namespace Launcher.Web;

/// <param name="Installed">False for a copy built from source, which can't update itself.</param>
/// <param name="Percent">Download progress while <paramref name="Installing"/>.</param>
public sealed record UpdateState(string Current, bool Installed, string? Available = null, bool Installing = false, int Percent = 0, string? Error = null);

/// <summary>Looks for a new version shortly after the start and then once a day, and installs it when the user says so.</summary>
public sealed class UpdateService(Updater updater, ConfigStore store, EventBus bus) : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromDays(1);
    private readonly SemaphoreSlim _busy = new(1, 1);
    private UpdateInfo? _found;

    public UpdateState State { get; private set; } = new(updater.Current, updater.Installed);
    /// <summary>Raised on a background thread.</summary>
    public event Action<UpdateState>? Changed;

    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        if (!updater.Installed) return;
        var next = DateTime.UtcNow.AddSeconds(20); // let the PC finish starting up first
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(20));
        try
        {
            while (await timer.WaitForNextTickAsync(ct))
            {
                // by the clock, not by a day-long timer: a sleeping PC would stretch that
                if (DateTime.UtcNow < next || !store.Current.Behavior.CheckForUpdates || State.Installing) continue;
                next = DateTime.UtcNow + Interval;
                try { await CheckAsync(ct); }
                catch (LauncherException) { next = DateTime.UtcNow.AddHours(1); } // offline, probably: nobody asked, so nobody is bothered
            }
        }
        catch (OperationCanceledException) { /* the app is quitting */ }
    }

    public async Task<UpdateState> CheckAsync(CancellationToken ct = default)
    {
        await _busy.WaitAsync(ct);
        try
        {
            _found = await updater.CheckAsync(ct);
            Set(State with { Available = _found?.Version, Error = null });
            return State;
        }
        finally { _busy.Release(); }
    }

    /// <summary>Returns once the installer has started; it then closes this app and starts the new version.</summary>
    public async Task InstallAsync()
    {
        if (!await _busy.WaitAsync(0)) throw new LauncherException("an update is already being checked or installed");
        try
        {
            var update = _found ?? throw new LauncherException("there is no update to install; check for updates first");
            Set(State with { Installing = true, Percent = 0, Error = null });
            await updater.InstallAsync(update, p => Set(State with { Percent = p }));
        }
        catch (Exception e)
        {
            Set(State with { Installing = false, Error = e.Message });
            throw;
        }
        finally { _busy.Release(); }
        // Should the installer be cancelled, the app is still here: offer the update again.
        _ = Task.Delay(TimeSpan.FromMinutes(2)).ContinueWith(_ => Set(State with { Installing = false }), TaskScheduler.Default);
    }

    private void Set(UpdateState next)
    {
        State = next;
        bus.Publish("update:changed", next);
        Changed?.Invoke(next);
    }
}
