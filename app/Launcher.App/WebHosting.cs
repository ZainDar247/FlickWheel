using Launcher.Core;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Launcher.App;

/// <summary>One shared WebView2 environment, so the overlay and settings windows share a single browser process.</summary>
internal static class WebHosting
{
    /// <summary>A second copy of the app, on a config folder of its own, has its own browser too.</summary>
    private static readonly bool Main = AppPaths.IsDefault(AppPaths.Resolve().Dir);
    private static readonly string Root = Main ? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), Brand.Name) : AppPaths.Resolve().Dir;
    private static Task<CoreWebView2Environment>? _env;
    private static int _crashes;

    /// <summary>
    /// Drawing inside the browser process instead of in one of its own saves about 30 MB. A graphics driver that fails then
    /// takes the browser with it; after two such crashes this run goes on with the normal arrangement. Each has its own
    /// folder, because browsers that share one must have been started with the same arguments.
    /// </summary>
    private static Task<CoreWebView2Environment> EnvironmentAsync() => _env ??= _crashes < 2
        ? CoreWebView2Environment.CreateAsync(userDataFolder: Path.Combine(Root, "webview"), options: new CoreWebView2EnvironmentOptions("--in-process-gpu"))
        : CoreWebView2Environment.CreateAsync(userDataFolder: Path.Combine(Root, "webview-safe"));

    /// <summary>The browser's cache of versions under a former name.</summary>
    public static void RemoveOldCache()
    {
        if (!Main) return;
        foreach (var old in Former.Names.Select(n => Path.Combine(Path.GetDirectoryName(Root)!, n)).Where(Directory.Exists))
            try
            {
                foreach (var d in Directory.GetDirectories(old, "*webview*")) Directory.Delete(d, true);
                if (!Directory.EnumerateFileSystemEntries(old).Any()) Directory.Delete(old);
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException) { /* still in use: next time */ }
    }

    /// <summary>Calls <paramref name="lost"/> (on the UI thread) when the page is gone: its process ended, or the whole browser did.</summary>
    private static void Watch(CoreWebView2 web, CoreWebView2Environment env, Action lost) => web.ProcessFailed += (_, e) =>
    {
        if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited)
        {
            // both windows are told: count it once
            if (_env is { IsCompletedSuccessfully: true } t && t.Result == env) { _env = null; _crashes++; }
        }
        else if (e.ProcessFailedKind != CoreWebView2ProcessFailedKind.RenderProcessExited) return; // the browser deals with the rest itself
        lost();
    };

    /// <summary>Initialise a WebView2 as a locked-down app surface (no devtools, menus, zoom, or browser shortcuts) and open the page.</summary>
    public static async Task InitAsync(WebView2 web, string url, Action lost)
    {
        var env = await EnvironmentAsync();
        await web.EnsureCoreWebView2Async(env);
        Watch(web.CoreWebView2, env, lost);
        var s = web.CoreWebView2.Settings;
        s.AreDevToolsEnabled = false;
        s.AreDefaultContextMenusEnabled = false;
        s.IsZoomControlEnabled = false;
        s.IsStatusBarEnabled = false;
        s.AreBrowserAcceleratorKeysEnabled = false;
        s.IsPasswordAutosaveEnabled = false;
        s.IsGeneralAutofillEnabled = false;
        // The page may only live on our loopback server.
        web.CoreWebView2.NavigationStarting += (_, e) =>
        {
            if (!Uri.TryCreate(e.Uri, UriKind.Absolute, out var u) || u.Host != "127.0.0.1") e.Cancel = true;
        };
        web.CoreWebView2.NewWindowRequested += (_, e) => e.Handled = true;
        web.CoreWebView2.Navigate(url);
    }

    public static readonly string RuntimeHelp =
        Brand.Name + " needs the Microsoft Edge WebView2 Runtime (included in current Windows 10/11).\n" +
        "Download: https://go.microsoft.com/fwlink/p/?LinkId=2124703";
}
