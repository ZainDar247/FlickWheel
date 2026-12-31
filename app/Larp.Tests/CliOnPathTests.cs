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
        }
        finally { Registry.CurrentUser.DeleteSubKeyTree(name, throwOnMissingSubKey: false); }
    }
}
