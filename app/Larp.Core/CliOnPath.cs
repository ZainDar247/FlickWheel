using System.Runtime.InteropServices;
using System.Runtime.Versioning;
using Microsoft.Win32;

namespace Larp.Core;

/// <summary>
/// Lets people type the command in any terminal: the app adds its own folder to the user's PATH (no admin rights needed).
/// It does so once per folder and remembers it, so someone who removes the entry doesn't get it back at every start,
/// and a moved app replaces its old entry instead of leaving a dead one behind.
/// </summary>
public static class CliOnPath
{
    private const string EnvironmentKey = "Environment";
    /// <summary>Fixed, whatever the app is called: the installer and older versions use it too.</summary>
    private const string AppKey = @"Software\productivity.larp";
    private const string RememberedValue = "CliFolder";

    /// <summary>The new PATH, or null if it should stay as it is. <paramref name="force"/>: add it even if it was removed before.</summary>
    public static string? Plan(string path, string folder, string? remembered, bool force = false)
    {
        var known = remembered is not null && Same(remembered, folder);
        if (folder.Contains(';') || (known && !force)) return null;
        var entries = path.Split(';').ToList();
        if (remembered is not null && !known) entries.RemoveAll(e => Same(e, remembered));
        if (!entries.Exists(e => Same(e, folder)))
        {
            while (entries.Count > 0 && entries[^1].Trim().Length == 0) entries.RemoveAt(entries.Count - 1);
            entries.Add(folder);
        }
        var result = string.Join(';', entries);
        return result == path ? null : result;
    }

    /// <summary>PATH without <paramref name="folder"/>, or null if it isn't in there.</summary>
    public static string? Without(string path, string folder)
    {
        var entries = path.Split(';').ToList();
        return entries.RemoveAll(e => Same(e, folder)) > 0 ? string.Join(';', entries) : null;
    }

    private static bool Same(string a, string b) => Normal(a).Equals(Normal(b), StringComparison.OrdinalIgnoreCase);
    private static string Normal(string s) => Environment.ExpandEnvironmentVariables(s.Trim().Trim('"')).TrimEnd('\\', '/');

    /// <summary>Registers <paramref name="folder"/>. True if PATH changed; terminals opened from now on know the command.</summary>
    [SupportedOSPlatform("windows")]
    public static bool Register(string folder, bool force = false) => Change((environment, app) => Register(environment, app, folder, force));

    /// <summary>Takes <paramref name="folder"/> off PATH again. It is still remembered, so the app won't put it back.</summary>
    [SupportedOSPlatform("windows")]
    public static bool Unregister(string folder) => Change((environment, app) => Unregister(environment, app, folder));

    [SupportedOSPlatform("windows")]
    public static bool IsRegistered(string folder)
    {
        using var environment = Registry.CurrentUser.OpenSubKey(EnvironmentKey);
        return environment?.GetValue("Path", null, RegistryValueOptions.DoNotExpandEnvironmentNames) is string path && Without(path, folder) is not null;
    }

    [SupportedOSPlatform("windows")]
    private static bool Change(Func<RegistryKey, RegistryKey, bool> change)
    {
        using var environment = Registry.CurrentUser.CreateSubKey(EnvironmentKey, writable: true);
        using var app = Registry.CurrentUser.CreateSubKey(AppKey, writable: true);
        if (!change(environment, app)) return false;
        // tell Explorer, so new terminals get the new PATH without signing out
        SendMessageTimeout(0xffff, 0x001A /* WM_SETTINGCHANGE */, 0, "Environment", 0x0002 /* SMTO_ABORTIFHUNG */, 1000, out _);
        return true;
    }

    [SupportedOSPlatform("windows")]
    public static bool Register(RegistryKey environment, RegistryKey app, string folder, bool force = false)
    {
        folder = Path.TrimEndingDirectorySeparator(folder);
        // read and write the raw text: entries such as %USERPROFILE%\bin must survive unexpanded
        var raw = environment.GetValue("Path", null, RegistryValueOptions.DoNotExpandEnvironmentNames);
        if (raw is not (null or string)) return false; // not something we understand: leave it alone
        var kind = raw is null ? RegistryValueKind.ExpandString : environment.GetValueKind("Path");

        var updated = Plan(raw as string ?? "", folder, app.GetValue(RememberedValue) as string, force);
        if (updated is not null) environment.SetValue("Path", updated, kind);
        app.SetValue(RememberedValue, folder);
        return updated is not null;
    }

    [SupportedOSPlatform("windows")]
    public static bool Unregister(RegistryKey environment, RegistryKey app, string folder)
    {
        folder = Path.TrimEndingDirectorySeparator(folder);
        app.SetValue(RememberedValue, folder);
        if (environment.GetValue("Path", null, RegistryValueOptions.DoNotExpandEnvironmentNames) is not string path || Without(path, folder) is not { } updated) return false;
        environment.SetValue("Path", updated, environment.GetValueKind("Path"));
        return true;
    }

    [DllImport("user32.dll", CharSet = CharSet.Unicode, EntryPoint = "SendMessageTimeoutW")]
    private static extern nint SendMessageTimeout(nint window, uint message, nuint wParam, string lParam, uint flags, uint timeout, out nuint result);
}
