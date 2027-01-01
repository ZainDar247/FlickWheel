using Launcher.Core;
using System.Diagnostics;
using Microsoft.Web.WebView2.Core;

namespace Launcher.App;

/// <summary>
/// The app draws its windows with the Microsoft Edge WebView2 Runtime. Windows 11 and most Windows 10 PCs have it;
/// where it is missing, Microsoft's own installer is fetched and run, without the user having to do anything.
/// </summary>
internal static class WebView2Runtime
{
    private const string Download = "https://go.microsoft.com/fwlink/p/?LinkId=2124703";

    private static bool Installed()
    {
        try { return !string.IsNullOrEmpty(CoreWebView2Environment.GetAvailableBrowserVersionString()); }
        catch (WebView2RuntimeNotFoundException) { return false; }
    }

    /// <summary>True once the runtime is there. Shows a small window while it installs, and explains a failure.</summary>
    public static bool Ensure()
    {
        if (Installed()) return true;

        Exception? error = null;
        using (var window = Window())
        {
            window.Shown += async (_, _) =>
            {
                try { await InstallAsync(); }
                catch (Exception e) { error = e; }
                window.Close();
            };
            Application.Run(window);
        }
        if (error is null && Installed()) return true;

        MessageBox.Show($"Microsoft Edge WebView2 could not be installed automatically.\n\n{error?.Message ?? "Its installer did not finish."}\n\nCheck your internet connection and start {Brand.Name} again, or install it yourself:\n{Download}",
            Brand.Name, MessageBoxButtons.OK, MessageBoxIcon.Error);
        return false;
    }

    private static async Task InstallAsync()
    {
        // a new folder of our own: an installer run from a shared one could pick up files somebody else left there
        var dir = Directory.CreateTempSubdirectory("launcher-webview2-").FullName;
        try
        {
            var setup = Path.Combine(dir, "MicrosoftEdgeWebview2Setup.exe");
            using (var http = new HttpClient { Timeout = TimeSpan.FromMinutes(3) })
            using (var from = await http.GetStreamAsync(Download))
            using (var to = File.Create(setup)) await from.CopyToAsync(to);

            using var p = Process.Start(new ProcessStartInfo(setup, "/silent /install") { UseShellExecute = false })!;
            await p.WaitForExitAsync();
            if (p.ExitCode != 0 && !Installed()) throw new InvalidOperationException($"Microsoft's installer reported error 0x{p.ExitCode:X8}.");
        }
        finally
        {
            try { Directory.Delete(dir, true); } catch (Exception e) when (e is IOException or UnauthorizedAccessException) { /* Windows cleans up its temp folder */ }
        }
    }

    private static Form Window()
    {
        var form = new Form
        {
            Text = Brand.Name, FormBorderStyle = FormBorderStyle.FixedDialog, ControlBox = false,
            StartPosition = FormStartPosition.CenterScreen, AutoScaleMode = AutoScaleMode.Dpi, ClientSize = new Size(380, 92),
        };
        form.Controls.Add(new Label { Text = "Getting things ready. This happens only once.", AutoSize = true, Location = new Point(18, 18) });
        form.Controls.Add(new ProgressBar { Style = ProgressBarStyle.Marquee, Bounds = new Rectangle(18, 50, 344, 18) });
        return form;
    }
}
