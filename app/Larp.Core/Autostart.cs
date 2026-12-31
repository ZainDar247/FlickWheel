using System.Runtime.Versioning;
using Microsoft.Win32;

namespace Larp.Core;

/// <summary>
/// "Start with Windows": a per-user Run-key entry (no admin rights needed). The app is started with
/// <see cref="BackgroundFlag"/> so it comes up silently in the tray instead of opening Settings.
/// </summary>
[SupportedOSPlatform("windows")]
public static class Autostart
{
    public const string BackgroundFlag = "--background";
    private const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
    private const string ValueName = "productivity.larp";

    /// <summary>Is <paramref name="appExe"/> (this copy of the app) registered?</summary>
    public static bool IsEnabled(string appExe)
    {
        using var key = Registry.CurrentUser.OpenSubKey(RunKey);
        return key?.GetValue(ValueName) is string v && v.Contains(appExe, StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>Turning it off leaves the entry of another copy of the app alone.</summary>
    public static void Set(string appExe, bool enabled)
    {
        using var key = Registry.CurrentUser.CreateSubKey(RunKey, writable: true);
        if (enabled) key.SetValue(ValueName, $"\"{appExe}\" {BackgroundFlag}");
        else if (IsEnabled(appExe)) key.DeleteValue(ValueName, throwOnMissingValue: false);
    }
}
