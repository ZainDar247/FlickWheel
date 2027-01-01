using Launcher.Core;
using Microsoft.AspNetCore.Mvc;

namespace Launcher.Web.Controllers;

public sealed record ConfigPayload(string Raw, string? Error, string ConfigDir, bool FirstRun);
public sealed record SaveRequest(string Json);
public sealed record WarpRequest(double X, double Y);
public sealed record AutostartRequest(bool Enabled);
public sealed record ImportRequest(string Path);
public sealed record PickRequest(string? Title, string[]? Extensions);

/// <summary>The JSON API the React UI talks to. Every call is token-protected by <see cref="LocalOnlyMiddleware"/>.</summary>
[ApiController, Route("api")]
public sealed class ApiController(ConfigStore store, IDesktop desktop, AppService app, UpdateService updates) : ControllerBase
{
    [HttpGet("config")]
    public ConfigPayload GetConfig() => new(store.RawText(), store.LoadError, store.Dir, store.FirstRun);

    /// <summary>The newest saved versions, newest first, so Settings can bring one back. Nothing changes until it is saved.</summary>
    [HttpGet("config/history")]
    public IReadOnlyList<SavedVersion> History([FromQuery] int take = 8) => store.History(Math.Clamp(take, 1, 100));

    /// <summary>Validate, register the new trigger, then persist. If the trigger can't be registered the old one stays and nothing is saved.</summary>
    [HttpPut("config")]
    public async Task<IActionResult> SaveConfig([FromBody] SaveRequest req)
    {
        try { await app.SaveAsync(req.Json); }
        catch (LauncherException e) { return Problem400(e); }
        return NoContent();
    }

    /// <summary>
    /// Run a menu item by id. The page only says WHICH item was chosen — the action is looked up in
    /// the server's own copy of the config, so a page can never smuggle in a command of its own.
    /// </summary>
    [HttpPost("run/{id}")]
    public async Task<IActionResult> Run(string id, [FromQuery] int linger = 0)
    {
        try
        {
            await app.RunAsync(id, TimeSpan.FromMilliseconds(Math.Clamp(linger, 0, 500)));
            return NoContent();
        }
        catch (LauncherException e) { return Problem400(e); }
    }

    [HttpPost("overlay/close")]
    public async Task<IActionResult> CloseOverlayRequest() { await app.CloseOverlayAsync(); return NoContent(); }

    [HttpPost("overlay/ready")]
    public async Task<IActionResult> OverlayReady() { await desktop.OverlayReadyAsync(); return NoContent(); }

    [HttpPost("overlay/listening")]
    public async Task<IActionResult> OverlayListening() { await desktop.OverlayListeningAsync(); return NoContent(); }

    [HttpPost("cursor")]
    public async Task<IActionResult> Warp([FromBody] WarpRequest r) { await desktop.WarpCursorAsync(r.X, r.Y); return NoContent(); }

    [HttpPost("settings/open")]
    public async Task<IActionResult> OpenSettings() { await desktop.OpenSettingsAsync(); return NoContent(); }

    [HttpGet("startup")]
    public async Task<object> GetStartup() => new { enabled = await desktop.GetAutostartAsync() };

    [HttpPut("startup")]
    public async Task<IActionResult> SetStartup([FromBody] AutostartRequest r)
    {
        try
        {
            await desktop.SetAutostartAsync(r.Enabled);
            return Ok(new { enabled = await desktop.GetAutostartAsync() });
        }
        catch (Exception e) when (e is UnauthorizedAccessException or System.Security.SecurityException or IOException)
        {
            return Problem400(new LauncherException($"could not change the Windows startup setting: {e.Message}"));
        }
    }

    [HttpPost("guide/take")]
    public object TakeGuide() => new { id = app.TakeGuide() };

    [HttpGet("update")]
    public UpdateState GetUpdate() => updates.State;

    [HttpPost("update/check")]
    public async Task<IActionResult> CheckUpdate()
    {
        try { return Ok(await updates.CheckAsync()); }
        catch (LauncherException e) { return Problem400(e); }
    }

    /// <summary>Installs the version found earlier; the page can't name another one.</summary>
    [HttpPost("update/install")]
    public async Task<IActionResult> InstallUpdate()
    {
        try { await updates.InstallAsync(); return NoContent(); }
        catch (LauncherException e) { return Problem400(e); }
    }

    [HttpPost("config-dir/open")]
    public async Task<IActionResult> OpenConfigDir() { await desktop.OpenConfigDirAsync(); return NoContent(); }

    [HttpPost("pick-file")]
    public async Task<object> PickFile([FromBody] PickRequest r) => new { path = await desktop.PickFileAsync(r.Title, r.Extensions) };

    /// <summary>A local image as a data: URL, for slices that use "image".</summary>
    [HttpGet("image")]
    public IActionResult Image([FromQuery] string path)
    {
        try { return Ok(new { dataUrl = ImageLoader.ToDataUrl(ImageLoader.Resolve(path, store.Dir)) }); }
        catch (LauncherException e) { return Problem400(e); }
    }

    /// <summary>Copy a picked image into the config folder so the config no longer depends on the original file.</summary>
    [HttpPost("image/import")]
    public IActionResult ImportImage([FromBody] ImportRequest r)
    {
        try { return Ok(new { path = ImageLoader.Import(r.Path, store.Dir) }); }
        catch (LauncherException e) { return Problem400(e); }
        catch (IOException e) { return Problem400(new LauncherException($"could not copy the image: {e.Message}")); }
    }

    private BadRequestObjectResult Problem400(LauncherException e) => BadRequest(new { error = e.Message });
}
