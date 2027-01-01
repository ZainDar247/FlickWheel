using System.Text.RegularExpressions;
using Larp.Cli;
using Larp.Core;
using Xunit;

namespace Larp.Tests;

public class BrandTests
{
    [Fact] public void The_app_and_the_command_can_share_a_folder()
    {
        Assert.NotEqual(Brand.Name, Brand.Command, StringComparer.OrdinalIgnoreCase);
        Assert.DoesNotContain(Brand.Name, Brand.FormerNames);
        Assert.Matches(@"^[\w .-]+$", Brand.Name);
        Assert.Matches(@"^[\w.-]+$", Brand.Command);
    }

    /// <summary>These keep the app's first name for ever: people's menus and settings are found by them.</summary>
    [Fact] public void Where_data_is_kept_does_not_follow_the_name()
    {
        var old = Environment.GetEnvironmentVariable(AppPaths.ConfigDirVariable);
        Environment.SetEnvironmentVariable(AppPaths.ConfigDirVariable, null);
        try
        {
            var (dir, backups) = AppPaths.Resolve();
            Assert.EndsWith(Path.DirectorySeparatorChar + "larp.productivity", dir);
            Assert.EndsWith(Path.Combine("productivity.larp", "config-backups"), backups);
        }
        finally { Environment.SetEnvironmentVariable(AppPaths.ConfigDirVariable, old); }
    }

    [Theory]
    [InlineData(@"""C:\x\Old.exe"" --background", true)]
    [InlineData(@"""c:\X\old.exe"" --background", true)]
    [InlineData(@"""C:\x\New.exe"" --background", false)]
    [InlineData(@"""C:\y\Old.exe"" --background", false)] // another copy, in another folder
    public void Startup_follows_the_app_to_its_new_name(string entry, bool adopted)
    {
        if (!OperatingSystem.IsWindows()) return;
        var name = @"Software\larp-test-" + Guid.NewGuid().ToString("N");
        using var key = Microsoft.Win32.Registry.CurrentUser.CreateSubKey(name);
        try
        {
            key.SetValue("productivity.larp", entry);
            Autostart.AdoptFormer(key, @"C:\x\New.exe", ["Old"]);
            Assert.Equal(adopted ? @"""C:\x\New.exe"" --background" : entry, key.GetValue("productivity.larp"));
        }
        finally { Microsoft.Win32.Registry.CurrentUser.DeleteSubKeyTree(name); }
    }

    /// <summary>A name typed into the code or the texts would be missed by the next change of name.</summary>
    [Fact] public void The_names_are_written_down_only_in_the_brand_folder()
    {
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(root.FullName, "brand", "brand.json"))) root = root.Parent!;
        string[] folders = ["app", "src", "scripts", "installer", "docs/src"];
        var skip = new Regex(@"[\\/](bin|obj|wwwroot|Larp\.Tests|fonts)[\\/]");
        var name = new Regex($@"\b{Regex.Escape(Brand.Name)}\b|(?<![\w.-]){Regex.Escape(Brand.Command)}(\.exe)?(?![\w-])");
        var found = folders.SelectMany(f => Directory.EnumerateFiles(Path.Combine(root.FullName, f), "*", SearchOption.AllDirectories))
            .Where(f => !skip.IsMatch(f) && Path.GetExtension(f) is ".cs" or ".csproj" or ".cshtml" or ".ts" or ".tsx" or ".mjs" or ".json" or ".iss" or ".ps1" or ".md")
            .Where(f => !skip.IsMatch(f) && Path.GetFileName(f) is not ("brand.ts" or "Brand.cs"))
            .SelectMany(f => File.ReadLines(f).Where(l => name.IsMatch(l)).Select(l => $"{Path.GetRelativePath(root.FullName, f)}: {l.Trim()}"));
        Assert.Empty(found);
    }
}
