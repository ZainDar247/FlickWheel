using System.ComponentModel;
using System.Diagnostics;
using System.Runtime.InteropServices;
using Launcher.Core;

namespace Launcher.App;

/// <summary>Finds programs with a window that no longer responds, and ends them when the user agrees. A healthy program is never touched.</summary>
internal static class StuckPrograms
{
    public sealed record Stuck(int Pid, string Name, string Title);

    /// <summary>Windows itself, and what draws the desktop: ending these would do more harm than the freeze.</summary>
    private static readonly string[] Never = ["dwm", "csrss", "winlogon", "wininit", "services", "lsass", "smss", "svchost", "explorer", "sihost", "ShellExperienceHost", "StartMenuExperienceHost", "SearchHost", "TextInputHost", "ApplicationFrameHost", "LockApp"];

    public static List<Stuck> Find()
    {
        var windows = new List<nint>();
        EnumWindows((h, _) => { if (IsWindowVisible(h)) windows.Add(h); return true; }, 0);
        var found = new List<Stuck>();
        foreach (var h in windows)
        {
            // Windows puts a stand-in over a frozen window, which belongs to Windows: what matters is the one behind it
            var real = HungWindowFromGhostWindow(h) is var behind and not 0 ? behind : h;
            if (real == h && !IsHungAppWindow(h)) continue;
            // two different questions have to agree, because a busy program can look frozen for a moment
            if (SendMessageTimeout(real, 0, 0, 0, 0x2 /* ABORTIFHUNG */, 1000, out _) != 0) continue;
            _ = Native.GetWindowThreadProcessId(real, out var pid);
            if (pid == 0 || pid == Environment.ProcessId || found.Any(f => f.Pid == pid)) continue;
            try
            {
                using var p = Process.GetProcessById((int)pid);
                if (Never.Contains(p.ProcessName, StringComparer.OrdinalIgnoreCase)) continue;
                found.Add(new Stuck((int)pid, NameOf(p), TitleOf(real)));
            }
            catch (Exception e) when (e is ArgumentException or InvalidOperationException) { /* it has just ended */ }
        }
        return found;
    }

    private static string NameOf(Process p)
    {
        try { if (p.MainModule?.FileVersionInfo.FileDescription is { } d && !string.IsNullOrWhiteSpace(d)) return d.Trim(); }
        catch (Exception e) when (e is Win32Exception or InvalidOperationException or IOException) { /* not allowed to look: its plain name will do */ }
        return p.ProcessName;
    }

    /// <summary>GetWindowText doesn't ask another program's window, so this can't get stuck itself.</summary>
    private static string TitleOf(nint h)
    {
        var text = new char[200];
        return new string(text, 0, GetWindowText(h, text, text.Length)).Trim();
    }

    /// <summary>Ask about each one. UI thread; <paramref name="say"/> shows a message from the tray.</summary>
    public static async Task AskAsync(Action<string> say)
    {
        var stuck = await Task.Run(Find);
        if (stuck.Count == 0) { say("No program is stuck right now."); return; }
        foreach (var s in stuck)
        {
            using var owner = new Form { TopMost = true, ShowInTaskbar = false, FormBorderStyle = FormBorderStyle.None, StartPosition = FormStartPosition.CenterScreen, Size = new Size(1, 1), Opacity = 0 };
            owner.Show();
            Native.ForceForeground(owner.Handle);
            var close = new TaskDialogButton("Close it");
            var leave = new TaskDialogButton("Leave it");
            var page = new TaskDialogPage
            {
                Caption = Brand.Name,
                Heading = $"{s.Name} is not responding",
                Text = (s.Title.Length > 0 && s.Title != s.Name ? $"“{s.Title}”\n\n" : "") + "If you close it, anything not saved in it is lost. It may also recover by itself if you wait.",
                Icon = TaskDialogIcon.Warning,
                Buttons = { close, leave },
                DefaultButton = leave,
                AllowCancel = true,
            };
            if (TaskDialog.ShowDialog(owner, page) != close) continue;
            try { say(await Task.Run(() => End(s)) ? $"{s.Name} was closed." : $"{s.Name} had already recovered or ended, so it was left alone."); }
            catch (Exception e) when (e is Win32Exception or InvalidOperationException or NotSupportedException)
            {
                say($"{s.Name} could not be closed: {e.Message} If it runs as administrator, use the Task Manager.");
            }
        }
    }

    /// <summary>False if it isn't stuck any more: the question may have been open for a while.</summary>
    private static bool End(Stuck s)
    {
        if (!Find().Any(f => f.Pid == s.Pid && f.Name == s.Name)) return false;
        using var p = Process.GetProcessById(s.Pid);
        p.Kill();
        p.WaitForExit(5000);
        return true;
    }

    private delegate bool EachWindow(nint h, nint l);
    [DllImport("user32.dll")] private static extern bool EnumWindows(EachWindow each, nint l);
    [DllImport("user32.dll")] private static extern bool IsWindowVisible(nint h);
    [DllImport("user32.dll")] private static extern bool IsHungAppWindow(nint h);
    [DllImport("user32.dll")] private static extern nint HungWindowFromGhostWindow(nint h);
    [DllImport("user32.dll")] private static extern nint SendMessageTimeout(nint h, uint msg, nint w, nint l, uint flags, uint ms, out nint result);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetWindowText(nint h, [Out] char[] text, int max);
}
