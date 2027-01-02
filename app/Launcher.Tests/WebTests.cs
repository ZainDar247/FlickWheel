using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Launcher.Core;
using Launcher.Web;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.Hosting;
using Xunit;

namespace Launcher.Tests;

/// <summary>Spins up the REAL ASP.NET Core MVC backend on a loopback port with a fake desktop.</summary>
public sealed class WebFixture : IAsyncLifetime
{
    public const string Token = "test-token-123";
    public TempDir Dir { get; } = new();
    public FakeDesktop Desktop { get; } = new();
    public ConfigStore Store { get; private set; } = null!;
    public WebApplication App { get; private set; } = null!;
    public HttpClient Http { get; private set; } = null!;
    public string BaseUrl { get; private set; } = "";

    public async Task InitializeAsync()
    {
        Store = ConfigStore.Open(Path.Combine(Dir.Path, "cfg"));
        var webRoot = Path.Combine(Dir.Path, "wwwroot");
        Directory.CreateDirectory(Path.Combine(webRoot, "ui"));
        File.WriteAllText(Path.Combine(webRoot, "ui", "app.js"), "// js");
        File.WriteAllText(Path.Combine(webRoot, "ui", "app.css"), "/* css */");

        App = LauncherWeb.Create(new LauncherWebOptions(Store, Desktop, Token, webRoot));
        await App.StartAsync();
        BaseUrl = $"http://127.0.0.1:{LauncherWeb.PortOf(App)}";
        Http = new HttpClient { BaseAddress = new Uri(BaseUrl) };
    }

    /// <summary>Back to the starter menu — call before each test so tests can't affect each other.</summary>
    public void Reset()
    {
        Store.Save(Example.Json);
        Desktop.Log.Clear(); Desktop.Ran.Clear(); Desktop.RejectTriggers = false; Desktop.Autostart = false;
        Environment.SetEnvironmentVariable("RDP_DIR", null);
    }

    public HttpRequestMessage Req(HttpMethod m, string path, object? body = null, bool auth = true)
    {
        var r = new HttpRequestMessage(m, path);
        if (auth) r.Headers.Add(LauncherWeb.TokenHeader, Token);
        if (body is not null) r.Content = JsonContent.Create(body);
        return r;
    }

    public async Task DisposeAsync() { await App.StopAsync(); await App.DisposeAsync(); Dir.Dispose(); }
}

public sealed class FakeDesktop : IDesktop
{
    public List<string> Log { get; } = [];
    public List<Prepared> Ran { get; } = [];
    public bool RejectTriggers { get; set; }

    public Task ApplyTriggerAsync(Config c)
    {
        if (RejectTriggers) throw new LauncherException("shortcut already taken");
        Log.Add("trigger"); return Task.CompletedTask;
    }
    public Task RunAsync(Prepared a) { Ran.Add(a); Log.Add("run"); return Task.CompletedTask; }
    public string[] Folders = [];
    public Task<IReadOnlyList<string>> PickFoldersAsync(string title) => Task.FromResult<IReadOnlyList<string>>(Folders);
    public static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47];
    public Task<IReadOnlyList<OpenProgram>> OpenProgramsAsync() => Task.FromResult<IReadOnlyList<OpenProgram>>([new("Microsoft Excel", "EXCEL.EXE")]);
    public Task<IReadOnlyList<InstalledApp>> InstalledAppsAsync() => Task.FromResult<IReadOnlyList<InstalledApp>>([new("Slack: chat", InstalledApp.Folder + "X!Slack")]);
    public Task<byte[]?> AppIconAsync(string path) { Log.Add("icon:" + path); return Task.FromResult(path.EndsWith("Slack") ? Png : null); }
    public Task TypeAsync(Prepared what) { Log.Add(what is PastePrepared p ? $"paste:{p.Text}:{string.Join(",", p.Images.Select(Path.GetFileName))}" : "keys:" + ((KeysPrepared)what).Keys.Count); return Task.CompletedTask; }
    public Task RunSeveralAsync(SeveralPrepared all) { Log.Add("several:" + string.Join(",", all.Steps.Select(s => s.Label))); return Task.CompletedTask; }
    public Task CloseStuckAsync() { Log.Add("close-stuck"); return Task.CompletedTask; }
    public Task OpenSettingsAsync() { Log.Add("settings"); return Task.CompletedTask; }
    public Task CloseOverlayAsync() { Log.Add("close"); return Task.CompletedTask; }
    public Task OverlayReadyAsync() { Log.Add("ready"); return Task.CompletedTask; }
    public Task WarpCursorAsync(double x, double y) { Log.Add($"warp:{x},{y}"); return Task.CompletedTask; }
    public Task<string?> PickFileAsync(string? t, IReadOnlyList<string>? e) => Task.FromResult<string?>(@"C:\picked.rdp");
    public Task OpenConfigDirAsync() { Log.Add("dir"); return Task.CompletedTask; }
    public bool Autostart { get; set; }
    public Task<bool> GetAutostartAsync() => Task.FromResult(Autostart);
    public Task SetAutostartAsync(bool enabled) { Autostart = enabled; Log.Add($"autostart:{enabled}"); return Task.CompletedTask; }
    public Task OpenMenuAsync() { Log.Add("menu"); return Task.CompletedTask; }
    public Task RestartAsync() { Log.Add("restart"); return Task.CompletedTask; }
    public Task QuitAsync() { Log.Add("quit"); return Task.CompletedTask; }
}

public class WebSecurityTests(WebFixture f) : IClassFixture<WebFixture>
{
    private Task<HttpResponseMessage> Send(HttpRequestMessage r) => f.Http.SendAsync(r);

    [Fact] public async Task Api_without_token_is_401() =>
        Assert.Equal(HttpStatusCode.Unauthorized, (await Send(f.Req(HttpMethod.Get, "/api/config", auth: false))).StatusCode);

    [Fact] public async Task Api_with_wrong_token_is_401()
    {
        var r = new HttpRequestMessage(HttpMethod.Get, "/api/config");
        r.Headers.Add(LauncherWeb.TokenHeader, "nope");
        Assert.Equal(HttpStatusCode.Unauthorized, (await Send(r)).StatusCode);
    }

    [Fact] public async Task Api_with_token_is_200() =>
        Assert.Equal(HttpStatusCode.OK, (await Send(f.Req(HttpMethod.Get, "/api/config"))).StatusCode);

    [Fact] public async Task Pages_need_the_token_too()
    {
        Assert.Equal(HttpStatusCode.Unauthorized, (await f.Http.GetAsync("/settings")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await f.Http.GetAsync("/overlay")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await f.Http.GetAsync($"/settings?t={WebFixture.Token}")).StatusCode);
    }

    [Fact] public async Task Rebinding_style_Host_header_is_refused()
    {
        var r = f.Req(HttpMethod.Get, "/api/config");
        r.Headers.Host = "evil.example.com";
        Assert.Equal(HttpStatusCode.Forbidden, (await Send(r)).StatusCode);
    }

    [Fact] public async Task Static_bundle_is_public_but_nothing_else_is()
    {
        Assert.Equal(HttpStatusCode.OK, (await f.Http.GetAsync("/ui/app.js")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await f.Http.GetAsync("/events")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await f.Http.GetAsync("/api/startup")).StatusCode);
    }

    [Fact] public async Task Server_binds_loopback_only() =>
        Assert.StartsWith("http://127.0.0.1:", f.BaseUrl);

    [Fact] public async Task Page_embeds_the_token_and_the_view_name()
    {
        var html = await f.Http.GetStringAsync($"/overlay?t={WebFixture.Token}");
        Assert.Contains("data-view=\"overlay\"", html);
        Assert.Contains($"window.__APP_TOKEN = \"{WebFixture.Token}\"", html);
        Assert.Contains("/ui/app.js", html);
    }
}

public class WebApiTests : IClassFixture<WebFixture>
{
    private readonly WebFixture f;
    public WebApiTests(WebFixture fixture) { f = fixture; f.Reset(); } // xUnit builds a new instance per test

    private async Task<(HttpStatusCode, JsonElement)> Do(HttpMethod m, string path, object? body = null)
    {
        var res = await f.Http.SendAsync(f.Req(m, path, body));
        var text = await res.Content.ReadAsStringAsync();
        return (res.StatusCode, text.Length > 0 ? JsonDocument.Parse(text).RootElement.Clone() : default);
    }

    [Fact] public async Task Run_resolves_the_action_server_side_and_closes_the_overlay()
    {
        Environment.SetEnvironmentVariable("RDP_DIR", @"D:\rdp");
        try
        {
            f.Desktop.Log.Clear(); f.Desktop.Ran.Clear();
            var (code, _) = await Do(HttpMethod.Post, "/api/run/rdp-admin-1");
            Assert.Equal(HttpStatusCode.NoContent, code);
            var p = Assert.IsType<SpawnPrepared>(Assert.Single(f.Desktop.Ran));
            Assert.Equal("mstsc.exe", p.Program);
            Assert.Equal([@"D:\rdp\admin\server1.rdp"], p.Args);
            Assert.Contains("close", f.Desktop.Log);

            // the ring may stay a moment to confirm the choice, but the program starts first and nobody can keep it open for long
            f.Desktop.Log.Clear();
            var t = System.Diagnostics.Stopwatch.StartNew();
            (code, _) = await Do(HttpMethod.Post, "/api/run/rdp-admin-1?linger=99999");
            Assert.Equal(HttpStatusCode.NoContent, code);
            Assert.InRange(t.ElapsedMilliseconds, 400, 3000);
            Assert.Equal(["run", "close"], f.Desktop.Log);
        }
        finally { Environment.SetEnvironmentVariable("RDP_DIR", null); }
    }

    [Fact] public async Task Unknown_item_is_a_400_with_a_message_and_launches_nothing()
    {
        f.Desktop.Ran.Clear();
        var (code, body) = await Do(HttpMethod.Post, "/api/run/not-a-real-id");
        Assert.Equal(HttpStatusCode.BadRequest, code);
        Assert.Contains("unknown menu item", body.GetProperty("error").GetString());
        Assert.Empty(f.Desktop.Ran);
    }

    [Fact] public async Task A_folder_has_no_action_to_run()
    {
        var (code, body) = await Do(HttpMethod.Post, "/api/run/rdp");
        Assert.Equal(HttpStatusCode.BadRequest, code);
        Assert.Contains("no action", body.GetProperty("error").GetString());
    }

    [Fact] public async Task Missing_env_var_is_reported_and_nothing_runs()
    {
        Environment.SetEnvironmentVariable("RDP_DIR", null);
        f.Desktop.Ran.Clear();
        var (code, body) = await Do(HttpMethod.Post, "/api/run/rdp-admin-1");
        Assert.Equal(HttpStatusCode.BadRequest, code);
        Assert.Contains("RDP_DIR", body.GetProperty("error").GetString());
        Assert.Empty(f.Desktop.Ran);
    }

    [Fact] public async Task Settings_item_opens_settings_instead_of_running_anything()
    {
        f.Desktop.Log.Clear(); f.Desktop.Ran.Clear();
        var (code, _) = await Do(HttpMethod.Post, "/api/run/settings");
        Assert.Equal(HttpStatusCode.NoContent, code);
        Assert.Contains("settings", f.Desktop.Log);
        Assert.Empty(f.Desktop.Ran);
    }

    [Fact] public async Task Installed_apps_come_with_an_icon_that_is_kept_in_the_config_folder()
    {
        var (_, apps) = await Do(HttpMethod.Get, "/api/apps");
        Assert.Equal("Slack: chat", apps[0].GetProperty("name").GetString());
        var path = apps[0].GetProperty("path").GetString()!;
        var (_, icon) = await Do(HttpMethod.Get, "/api/apps/icon?path=" + Uri.EscapeDataString(path));
        Assert.Equal("data:image/png;base64," + Convert.ToBase64String(FakeDesktop.Png), icon.GetProperty("dataUrl").GetString());

        var (_, kept) = await Do(HttpMethod.Post, "/api/apps/icon/import", new { path, name = "Slack: chat" });
        Assert.Equal("images/app-Slack chat.png", kept.GetProperty("path").GetString());
        Assert.Equal(FakeDesktop.Png, File.ReadAllBytes(Path.Combine(f.Store.Dir, "images", "app-Slack chat.png")));

        // only apps: this is no way to read other files
        f.Desktop.Log.Clear();
        var (_, other) = await Do(HttpMethod.Get, "/api/apps/icon?path=" + Uri.EscapeDataString(@"C:\Windows\notepad.exe"));
        Assert.Equal(JsonValueKind.Null, other.GetProperty("dataUrl").ValueKind);
        Assert.Empty(f.Desktop.Log);
    }

    private static async Task<(WebApplication App, HttpClient Http, FakeDesktop Desktop, ConfigStore Store)> Fresh(string dir)
    {
        var store = ConfigStore.Open(dir);
        var desktop = new FakeDesktop();
        var web = LauncherWeb.Create(new LauncherWebOptions(store, desktop, WebFixture.Token, Path.Combine(dir, "www")));
        await web.StartAsync();
        var http = new HttpClient { BaseAddress = new Uri($"http://127.0.0.1:{LauncherWeb.PortOf(web)}") };
        http.DefaultRequestHeaders.Add(LauncherWeb.TokenHeader, WebFixture.Token);
        return (web, http, desktop, store);
    }
    private static async Task<JsonElement> Config(HttpClient http, bool ring = false) => await http.GetFromJsonAsync<JsonElement>("/api/config" + (ring ? "?ring=true" : ""));
    private const string Trial = """{"version":1,"trigger":[{"type":"keyboard","shortcut":"F9"},{"type":"mouse","button":"middle"}],"menu":[{"id":"m","label":"Mail","action":{"type":"open","path":"x"}}]}""";

    [Fact] public async Task The_setup_is_only_for_somebody_who_never_had_a_menu()
    {
        using var dir = new TempDir();
        var (web, http, _, store) = await Fresh(dir.Path);
        Assert.True((await Config(http)).GetProperty("needsSetup").GetBoolean());
        var starter = store.RawText();
        await web.StopAsync();

        // the same PC later, after an update for instance: there is a menu, so it never comes back
        var (again, http2, _, store2) = await Fresh(dir.Path);
        Assert.False((await Config(http2)).GetProperty("needsSetup").GetBoolean());
        Assert.Equal(HttpStatusCode.BadRequest, (await http2.PutAsJsonAsync("/api/setup/practice", new { json = Trial })).StatusCode);
        Assert.Equal(starter, store2.RawText());
        await again.StopAsync();

        // the menu is gone but its backups are there: they are used, and no setup
        File.Delete(store2.ConfigPath);
        var (third, http3, _, _) = await Fresh(dir.Path);
        Assert.False((await Config(http3)).GetProperty("needsSetup").GetBoolean());
        await third.StopAsync();
    }

    [Fact] public async Task Practising_shows_the_new_ring_but_saves_and_opens_nothing()
    {
        using var dir = new TempDir();
        var (web, http, desktop, store) = await Fresh(dir.Path);
        var starter = store.RawText();
        Assert.Equal(HttpStatusCode.NoContent, (await http.PutAsJsonAsync("/api/setup/practice", new { json = Trial })).StatusCode);
        Assert.Equal(Trial, (await Config(http, ring: true)).GetProperty("raw").GetString());
        Assert.Equal(starter, (await Config(http)).GetProperty("raw").GetString()); // only the ring sees it
        await http.PostAsync("/api/run/m", null);
        Assert.Empty(desktop.Ran);
        Assert.Contains("close", desktop.Log);
        Assert.Equal(starter, store.RawText());

        await http.DeleteAsync("/api/setup/practice");
        Assert.Equal(starter, (await Config(http, ring: true)).GetProperty("raw").GetString());
        await http.PostAsync("/api/run/web", null);
        Assert.Single(desktop.Ran); // the real thing again

        // saving ends the practice and the setup
        await http.PutAsJsonAsync("/api/setup/practice", new { json = Trial });
        await http.PutAsJsonAsync("/api/config", new { json = Trial });
        Assert.False((await Config(http)).GetProperty("needsSetup").GetBoolean());
        await http.PostAsync("/api/run/m", null);
        Assert.Equal(2, desktop.Ran.Count);
        await web.StopAsync();
    }

    [Fact] public async Task Skipping_the_setup_keeps_the_simple_menu()
    {
        using var dir = new TempDir();
        var (web, http, _, store) = await Fresh(dir.Path);
        var starter = store.RawText();
        await http.PostAsync("/api/setup/skip", null);
        Assert.False((await Config(http)).GetProperty("needsSetup").GetBoolean());
        Assert.Equal(starter, store.RawText());
        await web.StopAsync();
    }

    [Fact] public void Finds_remote_desktop_files_with_the_folder_they_are_in()
    {
        using var dir = new TempDir();
        foreach (var f in new[] { "b.rdp", "a.RDP", "notes.txt", "Office/x/deep.rdp", "Office/c.rdp" }) { var p = Path.Combine(dir.Path, f); Directory.CreateDirectory(Path.GetDirectoryName(p)!); File.WriteAllText(p, ""); }
        Assert.Equal([(null, "a"), (null, "b"), ("Office", "c"), ("Office", "deep")], RdpFolder.Find(dir.Path).Select(f => (f.Group, f.Name)));
        Assert.Throws<LauncherException>(() => RdpFolder.Find(Path.Combine(dir.Path, "gone")));
    }

    private sealed class Clock : TimeProvider { public DateTimeOffset Now = new(2030, 1, 1, 0, 0, 0, TimeSpan.Zero); public override DateTimeOffset GetUtcNow() => Now; }

    [Fact] public async Task Servers_are_looked_at_once_and_only_when_it_is_switched_on()
    {
        using var dir = new TempDir();
        var file = Path.Combine(dir.Path, "a.rdp"); File.WriteAllText(file, "full address:s:srv1");
        var store = ConfigStore.Open(Path.Combine(dir.Path, "cfg"));
        string Json(bool on) => JsonSerializer.Serialize(new { version = 1, trigger = new { type = "keyboard", shortcut = "F9" }, behavior = new { serverLights = on }, menu = new object[] { new { id = "one", action = new { type = "rdp", file } }, new { id = "f", children = new object[] { new { id = "two", action = new { type = "open", path = file } } } }, new { id = "site", action = new { type = "url", url = "https://x" } } } });
        var asked = 0;
        var bus = new EventBus();
        using var sub = bus.Subscribe();
        var clock = new Clock();
        var light = Light.Green;
        var watch = new ServerWatch(store, bus, (a, _) => { Interlocked.Increment(ref asked); Assert.Equal("srv1", a.Host); return Task.FromResult(light); }, clock);
        store.Save(Json(false));
        Assert.Empty(watch.Look(["one"]));
        store.Save(Json(true));
        Assert.Equal(["one", "two"], watch.Look([]).Keys.Order());
        watch.Look(["site", "f"]);
        Assert.Equal(0, asked); // nobody sees a light yet: the server hears nothing
        watch.Look(["two"]);
        var m = await sub.Reader.ReadAsync(new CancellationTokenSource(5000).Token);
        Assert.Equal("servers:light", m.Event);
        Assert.Contains("\"two\":\"green\"", m.DataJson);
        for (var i = 0; i < 500; i++) Assert.Equal("green", watch.Look(["one", "two"])["one"]);
        Assert.Equal(1, asked); // the same server, twice in the menu, and the ring opened 500 times
        clock.Now += TimeSpan.FromMinutes(4.9); watch.Look(["one"]); Assert.Equal(1, asked);
        light = Light.Red;
        clock.Now += TimeSpan.FromMinutes(0.2); watch.Look(["one"]); Assert.Equal(2, asked);
        clock.Now += TimeSpan.FromSeconds(59); Assert.Equal("red", watch.Look(["one"])["one"]); Assert.Equal(2, asked);
        clock.Now += TimeSpan.FromSeconds(2); watch.Look(["one"]); Assert.Equal(3, asked); // one that is off is asked again after a minute
    }

    [Fact] public async Task Lists_the_programs_that_are_open()
    {
        var (_, all) = await Do(HttpMethod.Get, "/api/programs");
        Assert.Equal("EXCEL.EXE", all[0].GetProperty("file").GetString());
    }

    [Fact] public async Task Typing_waits_until_the_ring_is_gone()
    {
        await Do(HttpMethod.Put, "/api/config", new { json = """{"version":1,"trigger":{"type":"keyboard","shortcut":"F9"},"menu":[{"id":"k","action":{"type":"keys","keys":"Ctrl+Shift+N"}},{"id":"p","action":{"type":"paste","text":"Hi","images":["images/sig.png"]}}]}""" });
        f.Desktop.Log.Clear();
        await Do(HttpMethod.Post, "/api/run/k");
        Assert.Equal(["close", "keys:1"], f.Desktop.Log);
        var (code, body) = await Do(HttpMethod.Post, "/api/run/p");
        Assert.Equal(HttpStatusCode.BadRequest, code);
        Assert.Contains("the picture is gone", body.GetProperty("error").GetString());
        Directory.CreateDirectory(Path.Combine(f.Store.Dir, "images")); File.WriteAllBytes(Path.Combine(f.Store.Dir, "images", "sig.png"), FakeDesktop.Png);
        f.Desktop.Log.Clear();
        await Do(HttpMethod.Post, "/api/run/p");
        Assert.Equal(["close", "paste:Hi:sig.png"], f.Desktop.Log);
    }

    [Fact] public async Task Several_things_open_after_the_ring_is_gone()
    {
        await Do(HttpMethod.Put, "/api/config", new { json = """{"version":1,"trigger":{"type":"keyboard","shortcut":"F9"},"menu":[{"id":"day","action":{"type":"several","steps":[{"label":"Mail","action":{"type":"open","path":"a"}},{"label":"Shop","action":{"type":"url","url":"https://b"}}]}},{"id":"none","action":{"type":"several","steps":[]}}]}""" });
        f.Desktop.Log.Clear();
        Assert.Equal(HttpStatusCode.NoContent, (await Do(HttpMethod.Post, "/api/run/day")).Item1);
        Assert.Equal(["close", "several:Mail,Shop"], f.Desktop.Log);
        var (code, body) = await Do(HttpMethod.Post, "/api/run/none");
        Assert.Equal(HttpStatusCode.BadRequest, code);
        Assert.Contains("nothing in its list", body.GetProperty("error").GetString());
    }

    [Fact] public async Task Several_folders_can_be_picked_at_once()
    {
        using var dir = new TempDir();
        string Put(string folder, string file) { var d = Directory.CreateDirectory(Path.Combine(dir.Path, folder)).FullName; File.WriteAllText(Path.Combine(d, file), ""); return d; }
        f.Desktop.Folders = [Put("Work", "a.rdp"), Put("Home", "b.rdp"), Put("Empty", "notes.txt")];
        var (_, found) = await Do(HttpMethod.Post, "/api/setup/rdp");
        Assert.Equal(f.Desktop.Folders, found.EnumerateArray().Select(x => x.GetProperty("dir").GetString()!));
        Assert.Equal([1, 1, 0], found.EnumerateArray().Select(x => x.GetProperty("files").GetArrayLength()));
        Assert.Equal("b", found[1].GetProperty("files")[0].GetProperty("name").GetString());

        f.Desktop.Folders = []; // changed their mind
        Assert.Equal(0, (await Do(HttpMethod.Post, "/api/setup/rdp")).Item2.GetArrayLength());
    }

    [Fact] public async Task Close_stuck_closes_the_ring_before_it_asks()
    {
        var before = f.Store.RawText();
        await Do(HttpMethod.Put, "/api/config", new { json = """{"version":1,"trigger":{"type":"keyboard","shortcut":"F9"},"menu":[{"id":"u","action":{"type":"close-stuck"}}]}""" });
        f.Desktop.Log.Clear();
        var (code, _) = await Do(HttpMethod.Post, "/api/run/u");
        Assert.Equal(HttpStatusCode.NoContent, code);
        Assert.Equal(["close", "close-stuck"], f.Desktop.Log);
        await Do(HttpMethod.Put, "/api/config", new { json = before });
    }

    [Fact] public async Task Save_persists_json_verbatim_registers_trigger_and_announces_the_change()
    {
        using var sse = await OpenSseAsync();
        const string json = """{"trigger":{"type":"keyboard","shortcut":"Ctrl+Alt+K"},"theme":{"accent":"#123456"},"menu":[{"id":"only","label":"Only"}]}""";
        f.Desktop.Log.Clear();
        var (code, _) = await Do(HttpMethod.Put, "/api/config", new { json });
        Assert.Equal(HttpStatusCode.NoContent, code);
        Assert.Equal(json, File.ReadAllText(f.Store.ConfigPath));
        Assert.Contains("trigger", f.Desktop.Log);
        Assert.Contains("event: config:changed", await ReadUntilAsync(sse, "config:changed"));
    }

    [Fact] public async Task A_trigger_the_desktop_rejects_means_400_and_nothing_is_saved()
    {
        var before = File.ReadAllText(f.Store.ConfigPath);
        f.Desktop.RejectTriggers = true;
        try
        {
            var (code, body) = await Do(HttpMethod.Put, "/api/config", new { json = """{"trigger":{"type":"keyboard","shortcut":"F2"},"menu":[]}""" });
            Assert.Equal(HttpStatusCode.BadRequest, code);
            Assert.Contains("already taken", body.GetProperty("error").GetString());
            Assert.Equal(before, File.ReadAllText(f.Store.ConfigPath));
        }
        finally { f.Desktop.RejectTriggers = false; }
    }

    [Fact] public async Task Invalid_config_is_refused_before_the_trigger_is_touched()
    {
        f.Desktop.Log.Clear();
        var (code, _) = await Do(HttpMethod.Put, "/api/config", new { json = """{"trigger":{"type":"keyboard","shortcut":"F1"},"menu":[{"id":"a"},{"id":"a"}]}""" });
        Assert.Equal(HttpStatusCode.BadRequest, code);
        Assert.DoesNotContain("trigger", f.Desktop.Log);
    }

    [Fact] public async Task Close_and_ready_and_warp_reach_the_desktop()
    {
        f.Desktop.Log.Clear();
        await Do(HttpMethod.Post, "/api/overlay/ready");
        await Do(HttpMethod.Post, "/api/cursor", new { x = 640.5, y = 400 });
        await Do(HttpMethod.Post, "/api/overlay/close");
        Assert.Equal(["ready", "warp:640.5,400", "close"], f.Desktop.Log);
    }

    [Fact] public async Task Close_tells_every_page_to_reset_via_SSE()
    {
        using var sse = await OpenSseAsync();
        await Do(HttpMethod.Post, "/api/overlay/close");
        Assert.Contains("event: menu:close", await ReadUntilAsync(sse, "menu:close"));
    }

    [Fact] public async Task File_picker_result_is_returned()
    {
        var (_, body) = await Do(HttpMethod.Post, "/api/pick-file", new { title = "t", extensions = new[] { "rdp" } });
        Assert.Equal(@"C:\picked.rdp", body.GetProperty("path").GetString());
    }

    [Fact] public async Task Image_endpoint_returns_a_data_url_and_rejects_non_images()
    {
        var png = Path.Combine(f.Dir.Path, "i.png");
        File.WriteAllBytes(png, [1, 2, 3]);
        var (ok, body) = await Do(HttpMethod.Get, $"/api/image?path={Uri.EscapeDataString(png)}");
        Assert.Equal(HttpStatusCode.OK, ok);
        Assert.Equal("data:image/png;base64,AQID", body.GetProperty("dataUrl").GetString());
        var (bad, _) = await Do(HttpMethod.Get, $"/api/image?path={Uri.EscapeDataString(Path.Combine(f.Dir.Path, "cfg", "config.json"))}");
        Assert.Equal(HttpStatusCode.BadRequest, bad); // a config/secret file is not an image
    }

    [Fact] public async Task Saved_versions_can_be_read_newest_first()
    {
        f.Reset();
        var one = Example.Json.Replace("\"version\": 1", "\"version\":  1");
        f.Store.Save(one);
        var (ok, list) = await Do(HttpMethod.Get, "/api/config/history?take=2");
        Assert.Equal(HttpStatusCode.OK, ok);
        Assert.InRange(list.GetArrayLength(), 1, 2);
        Assert.Equal(File.ReadAllText(f.Store.Backups()[0]), list[0].GetProperty("raw").GetString());
        Assert.True(list[0].GetProperty("saved").GetDateTime() > DateTime.Now.AddMinutes(-5));
        Assert.Single((await Do(HttpMethod.Get, "/api/config/history?take=-3")).Item2.EnumerateArray()); // never nothing, never everything
        Assert.NotEqual(HttpStatusCode.OK, (await f.Http.SendAsync(f.Req(HttpMethod.Get, "/api/config/history", auth: false))).StatusCode);
    }

    [Fact] public async Task Startup_setting_round_trips_through_the_desktop()
    {
        f.Reset();
        var (s0, before) = await Do(HttpMethod.Get, "/api/startup");
        Assert.Equal(HttpStatusCode.OK, s0);
        Assert.False(before.GetProperty("enabled").GetBoolean());

        var (s1, on) = await Do(HttpMethod.Put, "/api/startup", new { enabled = true });
        Assert.Equal(HttpStatusCode.OK, s1);
        Assert.True(on.GetProperty("enabled").GetBoolean());
        Assert.Contains("autostart:True", f.Desktop.Log);

        var (_, off) = await Do(HttpMethod.Put, "/api/startup", new { enabled = false });
        Assert.False(off.GetProperty("enabled").GetBoolean());
    }

    [Fact] public async Task Screenshot_backdrop_is_gone()
    {
        // the overlay is see-through now; nothing serves a frozen desktop picture any more
        Assert.Equal(HttpStatusCode.NotFound, (await f.Http.SendAsync(f.Req(HttpMethod.Get, "/shot/1"))).StatusCode);
    }

    // ---- SSE helpers ----
    private async Task<Stream> OpenSseAsync()
    {
        var res = await f.Http.SendAsync(f.Req(HttpMethod.Get, "/events"), HttpCompletionOption.ResponseHeadersRead);
        Assert.Equal("text/event-stream", res.Content.Headers.ContentType?.MediaType);
        var s = await res.Content.ReadAsStreamAsync();
        await ReadUntilAsync(s, ": connected"); // the server is now subscribed
        return s;
    }

    private static async Task<string> ReadUntilAsync(Stream s, string needle)
    {
        var sb = new StringBuilder();
        var buf = new byte[1024];
        using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(5));
        while (!sb.ToString().Contains(needle))
        {
            var n = await s.ReadAsync(buf, cts.Token);
            if (n == 0) break;
            sb.Append(Encoding.UTF8.GetString(buf, 0, n));
        }
        return sb.ToString();
    }
}
