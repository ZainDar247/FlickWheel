using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Launcher.Core;
using Launcher.Web;
using Microsoft.Extensions.Hosting;
using Xunit;

namespace Launcher.Tests;

/// <summary>Stands in for GitHub: one release with one installer.</summary>
public sealed class FakeGitHub : HttpMessageHandler
{
    public byte[] Installer { get; set; } = Encoding.UTF8.GetBytes("not really an installer");
    public string? Sha { get; set; }
    public string Tag { get; set; } = "v0.2.0";
    public string Name { get; set; } = Brand.Installer;
    public string Url { get; set; } = Updater.ReleasesPage + "/download/v0.2.0/" + Brand.Installer;
    public long? Size { get; set; }
    public HttpStatusCode Status { get; set; } = HttpStatusCode.OK;

    public string Json => JsonSerializer.Serialize(new
    {
        tag_name = Tag,
        assets = new[] { new { name = Name, size = Size ?? Installer.Length, browser_download_url = Url, digest = Sha ?? "sha256:" + Convert.ToHexString(SHA256.HashData(Installer)).ToLowerInvariant() } },
    });

    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage r, CancellationToken ct) => Task.FromResult(
        r.RequestUri!.Host == "api.github.com" ? new HttpResponseMessage(Status) { Content = new StringContent(Json) }
        : new HttpResponseMessage(HttpStatusCode.OK) { Content = new ByteArrayContent(Installer) });
}

public class UpdaterTests
{
    private readonly FakeGitHub _hub = new();
    private UpdateInfo? Parse(string current = "0.1.0") => Updater.Parse(_hub.Json, current);

    [Theory]
    [InlineData("0.1.0", true)] [InlineData("0.1.9", true)] [InlineData("0.2.0", false)] [InlineData("0.10.0", false)] [InlineData("1.0.0", false)]
    public void Offers_only_newer_versions(string current, bool offered) => Assert.Equal(offered ? "0.2.0" : null, Parse(current)?.Version);

    [Theory]
    [InlineData("nightly")] [InlineData("v3")] [InlineData("v0.3.0-beta")]
    public void Ignores_tags_that_are_not_versions(string tag) { _hub.Tag = tag; Assert.Null(Parse()); }

    [Fact] public void Waits_until_the_installer_is_uploaded() { _hub.Name = "source.zip"; Assert.Null(Parse()); }

    [Theory]
    [InlineData("https://example.com/Other-setup.exe", null)]
    [InlineData("https://github.com/someone/else/releases/download/v0.2.0/Other-setup.exe", null)]
    [InlineData(null, "")] [InlineData(null, "md5:abc")]
    public void Refuses_other_sources_and_missing_checksums(string? url, string? sha)
    {
        if (url is not null) _hub.Url = url;
        if (sha is not null) _hub.Sha = sha;
        Assert.Contains("can't be installed automatically", Assert.Throws<LauncherException>(() => Parse()).Message);
    }

    [Fact] public void A_new_name_for_the_app_or_the_repository_does_not_stop_updates()
    {
        _hub.Name = "Something-Else-setup.exe";
        _hub.Url = $"https://github.com/{Brand.Repository.Split('/')[0]}/Something-Else/releases/download/v0.2.0/Something-Else-setup.exe";
        Assert.Equal("0.2.0", Parse()?.Version);
    }

    [Fact] public void Reports_an_answer_it_does_not_understand() => Assert.Throws<LauncherException>(() => Updater.Parse("[]", "0.1.0"));

    [Fact] public async Task No_release_is_not_an_error_but_a_refusal_is()
    {
        _hub.Status = HttpStatusCode.NotFound;
        Assert.Null(await new Updater(_hub, "0.1.0").CheckAsync());
        _hub.Status = HttpStatusCode.Forbidden;
        await Assert.ThrowsAsync<LauncherException>(() => new Updater(_hub, "0.1.0").CheckAsync());
    }

    [Fact] public async Task A_copy_built_from_source_does_not_install()
    {
        using var dir = new TempDir();
        var u = new Updater(_hub, "0.1.0", dir.Path);
        Assert.Contains("start.cmd", (await Assert.ThrowsAsync<LauncherException>(async () => await u.InstallAsync((await u.CheckAsync())!))).Message);
    }

    [Theory]
    [InlineData(true, "damaged")] [InlineData(false, "incomplete")]
    public async Task Never_starts_a_download_that_does_not_match(bool wrongHash, string reason)
    {
        using var dir = new TempDir();
        File.WriteAllText(Path.Combine(dir.Path, "unins000.exe"), "");
        if (wrongHash) _hub.Sha = "sha256:" + new string('0', 64); else _hub.Size = 5;
        var u = new Updater(_hub, "0.1.0", dir.Path);
        var found = (await u.CheckAsync())!;
        Assert.Contains(reason, (await Assert.ThrowsAsync<LauncherException>(() => u.InstallAsync(found))).Message);
    }

    [Fact] public async Task The_app_finds_an_update_and_reports_why_it_failed()
    {
        using var dir = new TempDir();
        File.WriteAllText(Path.Combine(dir.Path, "unins000.exe"), "");
        _hub.Sha = "sha256:" + new string('0', 64);
        var app = LauncherWeb.Create(new LauncherWebOptions(ConfigStore.Open(Path.Combine(dir.Path, "cfg")), new FakeDesktop(), "t", Path.Combine(dir.Path, "www"), Updater: new Updater(_hub, "0.1.0", dir.Path)));
        await app.StartAsync();
        try
        {
            using var http = new HttpClient { BaseAddress = new Uri($"http://127.0.0.1:{LauncherWeb.PortOf(app)}") };
            Assert.Equal(HttpStatusCode.Unauthorized, (await http.PostAsync("/api/update/install", null)).StatusCode);
            http.DefaultRequestHeaders.Add(LauncherWeb.TokenHeader, "t");
            Task<UpdateState?> State() => http.GetFromJsonAsync<UpdateState>("/api/update");

            Assert.Null((await State())!.Available);
            Assert.Equal(HttpStatusCode.BadRequest, (await http.PostAsync("/api/update/install", null)).StatusCode); // nothing found yet
            Assert.True((await http.PostAsync("/api/update/check", null)).IsSuccessStatusCode);
            Assert.Equal("0.2.0", (await State())!.Available);
            Assert.Equal(HttpStatusCode.BadRequest, (await http.PostAsync("/api/update/install", null)).StatusCode);
            var s = (await State())!;
            Assert.False(s.Installing);
            Assert.Contains("damaged", s.Error);
        }
        finally { await app.StopAsync(); await app.DisposeAsync(); }
    }

    [Fact] public void The_daily_check_can_be_turned_off()
    {
        using var c = new CliBox();
        Assert.True(c.Config().Behavior.CheckForUpdates);
        c.Ok("behavior", "set", "--check-updates", "false");
        Assert.False(c.Config().Behavior.CheckForUpdates);
    }
}
