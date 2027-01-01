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
    /// <summary>Fixed, whatever the app is called: the installer and older versions use it too.</summary>
    private const string ValueName = "productivity.larp";

    /// <summary>Is <paramref name="appExe"/> (this copy of the app) registered?</summary>
    public static bool IsEnabled(string appExe)
    {
        using var key = Registry.CurrentUser.OpenSubKey(RunKey);
        return key?.GetValue(ValueName) is string v && v.Contains(appExe, StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>After the app got a new name: an entry that starts this folder's app under a former name now starts <paramref name="appExe"/>.</summary>
    public static void AdoptFormer(string appExe)
    {
        using var key = Registry.CurrentUser.OpenSubKey(RunKey, writable: true);
        if (key is not null) AdoptFormer(key, appExe, Brand.FormerNames);
    }

    public static void AdoptFormer(RegistryKey run, string appExe, IEnumerable<string> formerNames)
    {
        if (run.GetValue(ValueName) is string v && IsFormer(v, appExe, formerNames)) run.SetValue(ValueName, Entry(appExe));
    }

    private static string Entry(string appExe) => $"\"{appExe}\" {BackgroundFlag}";

    private static bool IsFormer(string entry, string appExe, IEnumerable<string> formerNames) =>
        formerNames.Any(n => entry.Contains(Path.Combine(Path.GetDirectoryName(appExe)!, n + ".exe"), StringComparison.OrdinalIgnoreCase));

    /// <summary>Turning it off leaves the entry of another copy of the app alone.</summary>
    public static void Set(string appExe, bool enabled)
    {
        using var key = Registry.CurrentUser.CreateSubKey(RunKey, writable: true);
        if (enabled) key.SetValue(ValueName, Entry(appExe));
        else if (IsEnabled(appExe)) key.DeleteValue(ValueName, throwOnMissingValue: false);
    }
}
