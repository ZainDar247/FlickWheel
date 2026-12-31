using Larp.Core;
using Microsoft.Win32;
using Xunit;

namespace Larp.Tests;

public class CliOnPathTests
{
    [Theory]
    [InlineData("", null, @"C:\larp")]
    [InlineData(@"C:\a;%USERPROFILE%\bin", null, @"C:\a;%USERPROFILE%\bin;C:\larp")]
    [InlineData(@"C:\a;", null, @"C:\a;C:\larp")]
    [InlineData(@"C:\a;c:\LARP\;C:\b", null, null)]            // already there, written differently
    [InlineData(@"C:\a", @"C:\larp", null)]                    // the user removed it: stays removed
    [InlineData(@"C:\old;C:\a", @"C:\old", @"C:\a;C:\larp")]   // the app moved
    [InlineData(@"C:\older;C:\a", @"C:\old", @"C:\older;C:\a;C:\larp")]
    public void Plans_the_new_path(string path, string? remembered, string? expected) =>
        Assert.Equal(expected, CliOnPath.Plan(path, @"C:\larp", remembered));

    [Theory]
    [InlineData(@"C:\a", @"C:\a;C:\larp")]         // asked for explicitly: comes back
    [InlineData(@"C:\larp;C:\a", null)]            // already there: order untouched
    public void Can_be_forced_back(string path, string? expected) =>
        Assert.Equal(expected, CliOnPath.Plan(path, @"C:\larp", @"C:\larp", force: true));

    [Theory]
    [InlineData(@"C:\a;c:\larp\;%X%", @"C:\a;%X%")]
    [InlineData(@"C:\a;C:\larp2", null)]
    public void Removes_only_its_own_entry(string path, string? expected) => Assert.Equal(expected, CliOnPath.Without(path, @"C:\larp"));

    [Fact] public void Copies_on_different_config_folders_do_not_share_a_lock()
    {
        Assert.Equal(@"Local\larp.productivity.instance", AppPaths.InstanceMutex(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "larp.productivity")));
        Assert.NotEqual(AppPaths.InstanceMutex("one"), AppPaths.InstanceMutex("two"));
    }

    [Fact] public void A_folder_that_would_split_the_path_is_refused() => Assert.Null(CliOnPath.Plan(@"C:\a", @"C:\x;y", null));

    [Fact] public void Registers_once_and_keeps_the_other_entries_unexpanded()
    {
        if (!OperatingSystem.IsWindows()) return;
        var name = @"Software\larp-test-" + Guid.NewGuid().ToString("N");
        try
        {
            using var env = Registry.CurrentUser.CreateSubKey(name + @"\env");
            using var app = Registry.CurrentUser.CreateSubKey(name + @"\app");
            string Raw() => (string)env.GetValue("Path", null, RegistryValueOptions.DoNotExpandEnvironmentNames)!;
            env.SetValue("Path", @"%USERPROFILE%\bin", RegistryValueKind.ExpandString);

            Assert.True(CliOnPath.Register(env, app, @"C:\larp\"));
            Assert.Equal(@"%USERPROFILE%\bin;C:\larp", Raw());
            Assert.Equal(RegistryValueKind.ExpandString, env.GetValueKind("Path"));
            Assert.False(CliOnPath.Register(env, app, @"C:\larp\"));

            env.SetValue("Path", @"%USERPROFILE%\bin", RegistryValueKind.ExpandString); // removed by hand
            Assert.False(CliOnPath.Register(env, app, @"C:\larp\"));
            Assert.Equal(@"%USERPROFILE%\bin", Raw());

            Assert.True(CliOnPath.Register(env, app, @"C:\larp", force: true));
            Assert.True(CliOnPath.Unregister(env, app, @"C:\larp\"));
            Assert.Equal(@"%USERPROFILE%\bin", Raw());
            Assert.False(CliOnPath.Register(env, app, @"C:\larp")); // turned off: the app respects that
        }
        finally { Registry.CurrentUser.DeleteSubKeyTree(name, throwOnMissingSubKey: false); }
    }
}
