using System.Diagnostics;
using System.Net;
using System.Security.Cryptography;
using System.Text.Json;

namespace Launcher.Core;

/// <summary>A newer version on the releases page: where its installer is, and what it must look like once downloaded.</summary>
public sealed record UpdateInfo(string Version, Uri Download, string Sha256, long Size);

/// <summary>
/// Updates from the project's GitHub releases: looks up the newest release, downloads its installer, checks it against
/// the SHA-256 that GitHub publishes for it, and lets it replace this copy. The installer closes and restarts the app.
/// </summary>
public sealed class Updater(HttpMessageHandler? handler = null, string? currentVersion = null, string? appDir = null)
{
    public static readonly string ReleasesPage = $"https://github.com/{Brand.Repository}/releases";
    private static readonly string LatestRelease = $"https://api.github.com/repos/{Brand.Repository}/releases/latest";
    private static readonly string OwnerPrefix = $"https://github.com/{Brand.Repository.Split('/')[0]}/";
    /// <summary>The app may get a new name one day, so any name in front of this is accepted.</summary>
    private const string InstallerSuffix = "-setup.exe";
    private const string TempPrefix = "launcher-update-";
    private const long MaxSize = 500L * 1024 * 1024;

    private readonly HttpClient _http = Client(handler);

    public string Current { get; } = currentVersion ?? typeof(Updater).Assembly.GetName().Version!.ToString(3);
    public string AppDir { get; } = Path.TrimEndingDirectorySeparator(appDir ?? AppContext.BaseDirectory);

    /// <summary>Only a copy that the installer put there can be replaced by it; one built from source is updated from source.</summary>
    public bool Installed => File.Exists(Path.Combine(AppDir, "unins000.exe"));

    private static HttpClient Client(HttpMessageHandler? handler)
    {
        var c = handler is null ? new HttpClient() : new HttpClient(handler, disposeHandler: false);
        c.DefaultRequestHeaders.Add("User-Agent", Brand.Name.Replace(' ', '-')); // GitHub refuses requests without one
        return c;
    }

    /// <summary>The newest release if it is newer than this copy, otherwise null.</summary>
    public async Task<UpdateInfo?> CheckAsync(CancellationToken ct = default)
    {
        using var limit = CancellationTokenSource.CreateLinkedTokenSource(ct);
        limit.CancelAfter(TimeSpan.FromSeconds(20));
        try
        {
            using var reply = await _http.GetAsync(LatestRelease, limit.Token);
            if (reply.StatusCode == HttpStatusCode.NotFound) return null; // nothing published yet
            if (!reply.IsSuccessStatusCode) throw new LauncherException($"could not check for updates: GitHub answered {(int)reply.StatusCode}; try again later");
            return Parse(await reply.Content.ReadAsStringAsync(limit.Token), Current);
        }
        catch (HttpRequestException e) { throw new LauncherException($"could not check for updates: {e.Message}"); }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested) { throw new LauncherException("could not check for updates: GitHub did not answer in time"); }
    }

    public static UpdateInfo? Parse(string json, string current)
    {
        try
        {
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;
            var tag = root.GetProperty("tag_name").GetString() ?? "";
            if (!Version.TryParse(tag.TrimStart('v', 'V'), out var newest) || newest.Build < 0) return null; // not one of our version tags
            if (newest <= Version.Parse(current)) return null;

            foreach (var asset in root.GetProperty("assets").EnumerateArray())
            {
                if (asset.GetProperty("name").GetString()?.EndsWith(InstallerSuffix, StringComparison.Ordinal) != true) continue;
                var url = asset.GetProperty("browser_download_url").GetString() ?? "";
                var digest = asset.TryGetProperty("digest", out var d) ? d.GetString() : null;
                var size = asset.GetProperty("size").GetInt64();
                if (!IsOurs(url) || size is <= 0 or > MaxSize
                    || digest is not { Length: 71 } || !digest.StartsWith("sha256:", StringComparison.Ordinal) || !digest[7..].All(char.IsAsciiHexDigit))
                    throw new LauncherException($"version {newest} can't be installed automatically; get it from {ReleasesPage}");
                return new UpdateInfo(newest.ToString(3), new Uri(url), digest[7..], size);
            }
            return null; // published, but its installer isn't there (yet)
        }
        catch (Exception e) when (e is JsonException or KeyNotFoundException or InvalidOperationException or FormatException)
        {
            throw new LauncherException("could not check for updates: GitHub's answer was not understood");
        }
    }

    /// <summary>A release file of the same owner. The repository may be renamed: GitHub then forwards the old address.</summary>
    private static bool IsOurs(string url) => url.StartsWith(OwnerPrefix, StringComparison.Ordinal)
        && url[OwnerPrefix.Length..].Split('/') is [{ Length: > 0 }, "releases", "download", { Length: > 0 }, { Length: > 0 }];

    /// <summary>Download, verify and start the installer. It waits for this process to be gone, so the caller can finish normally.</summary>
    public async Task InstallAsync(UpdateInfo update, Action<int>? progress = null, CancellationToken ct = default)
    {
        if (!Installed) throw new LauncherException($"this copy was built from the source code: get the newer source code and run start.cmd, or use the installer from {ReleasesPage}");
        RemoveOldDownloads();
        var dir = Directory.CreateTempSubdirectory(TempPrefix).FullName; // ours alone, so nothing else can be loaded from next to the installer
        var setup = Path.Combine(dir, Brand.Installer);
        try
        {
            await DownloadAsync(update, setup, progress, ct);
            // keep the verified file open: until the installer runs, nobody can swap it
            using var held = new FileStream(setup, FileMode.Open, FileAccess.Read, FileShare.Read);
            if (!Convert.ToHexString(await SHA256.HashDataAsync(held, ct)).Equals(update.Sha256, StringComparison.OrdinalIgnoreCase))
                throw new LauncherException("the download is damaged, so it was not installed; try again");
            var start = new ProcessStartInfo(setup) { UseShellExecute = false, WorkingDirectory = dir };
            foreach (var a in new[] { "/SILENT", "/SP-", "/NORESTART", $"/DIR={AppDir}" }) start.ArgumentList.Add(a);
            Process.Start(start)!.Dispose();
        }
        catch (Exception e)
        {
            TryDelete(dir);
            if (e is HttpRequestException or IOException or UnauthorizedAccessException or System.ComponentModel.Win32Exception)
                throw new LauncherException($"the update could not be installed: {e.Message}");
            throw;
        }
    }

    private async Task DownloadAsync(UpdateInfo update, string file, Action<int>? progress, CancellationToken ct)
    {
        using var reply = await _http.GetAsync(update.Download, HttpCompletionOption.ResponseHeadersRead, ct);
        reply.EnsureSuccessStatusCode();
        await using var from = await reply.Content.ReadAsStreamAsync(ct);
        await using var to = File.Create(file);
        var buffer = new byte[128 * 1024];
        long done = 0;
        var last = -1;
        while (true)
        {
            // a stalled connection must not leave "downloading" up forever
            using var stall = CancellationTokenSource.CreateLinkedTokenSource(ct);
            stall.CancelAfter(TimeSpan.FromSeconds(60));
            int n;
            try { n = await from.ReadAsync(buffer, stall.Token); }
            catch (OperationCanceledException) when (!ct.IsCancellationRequested) { throw new LauncherException("the update could not be downloaded: the connection stalled"); }
            if (n == 0) break;
            done += n;
            if (done > update.Size) break; // more than announced: the check below refuses it
            await to.WriteAsync(buffer.AsMemory(0, n), ct);
            var percent = (int)(done * 100 / update.Size);
            if (percent != last) progress?.Invoke(last = percent);
        }
        if (done != update.Size) throw new LauncherException("the download is incomplete, so it was not installed; try again");
    }

    /// <summary>The installer can't delete itself, so earlier downloads are cleared before the next one.</summary>
    private static void RemoveOldDownloads()
    {
        foreach (var d in Directory.EnumerateDirectories(Path.GetTempPath(), TempPrefix + "*")) TryDelete(d);
    }

    private static void TryDelete(string dir)
    {
        try { Directory.Delete(dir, true); } catch (Exception e) when (e is IOException or UnauthorizedAccessException) { /* in use: next time */ }
    }
}
