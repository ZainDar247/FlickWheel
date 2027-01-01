using System.Text.RegularExpressions;
using Launcher.Cli;
using Launcher.Core;
using Xunit;

namespace Launcher.Tests;

public class BrandTests
{
    [Fact] public void The_app_and_the_command_can_share_a_folder()
    {
        Assert.NotEqual(Brand.Name, Brand.Command, StringComparer.OrdinalIgnoreCase);
        Assert.DoesNotContain(Brand.Name, Brand.FormerNames);
        Assert.Matches(@"^[\w .-]+$", Brand.Name);
        Assert.Matches(@"^[\w.-]+$", Brand.Command);
    }

    [Fact] public void Folders_follow_the_name_and_the_old_variable_still_counts()
    {
        var names = Brand.FormerVariables.Prepend(Brand.ConfigVariable).ToList();
        var before = names.ToDictionary(n => n, Environment.GetEnvironmentVariable);
        try
        {
            foreach (var n in names) Environment.SetEnvironmentVariable(n, null);
            var (dir, backups) = AppPaths.Resolve();
            Assert.EndsWith(Path.DirectorySeparatorChar + Brand.Name, dir);
            Assert.EndsWith(Path.Combine(Brand.Name, "config-backups"), backups);
            Assert.True(AppPaths.IsDefault(dir));
            foreach (var n in names.AsEnumerable().Reverse())
            {
                Environment.SetEnvironmentVariable(n, Path.Combine(Path.GetTempPath(), n));
                Assert.Equal(Path.Combine(Path.GetTempPath(), n), AppPaths.Resolve().Dir); // the new one wins
            }
        }
        finally { foreach (var (n, v) in before) Environment.SetEnvironmentVariable(n, v); }
    }

    private static string Put(string text, params string[] path)
    {
        var f = Path.Combine(path);
        Directory.CreateDirectory(Path.GetDirectoryName(f)!);
        File.WriteAllText(f, text);
        return f;
    }

    [Fact] public void The_menu_and_its_backups_come_along_to_the_new_name()
    {
        using var d = new TempDir();
        string app = Path.Combine(d.Path, "app"), docs = Path.Combine(d.Path, "docs"), picture = Path.Combine(app, "Old", "images", "a.png");
        Put(System.Text.Json.JsonSerializer.Serialize(new { image = picture, other = picture.Replace('\\', '/'), elsewhere = @"D:\Old\x" }), app, "Old", "config.json");
        Put("pic", picture); Put("SECRET=1", app, "Old", ".env"); Put("1", docs, "Older", "config-backups", "1.json"); Put("mine", docs, "Older", "letter.txt");
        void Go(bool running = false) => Former.MoveIn(app, docs, "New", ["Old", "Older"], () => running);

        Assert.Contains("still running", Assert.Throws<LauncherException>(() => Go(running: true)).Message);
        Assert.True(File.Exists(Path.Combine(app, "Old", "config.json"))); // nothing was touched
        Go();
        Assert.False(Directory.Exists(Path.Combine(app, "Old")));
        var config = System.Text.Json.JsonDocument.Parse(File.ReadAllText(Path.Combine(app, "New", "config.json"))).RootElement;
        Assert.Equal(Path.Combine(app, "New", "images", "a.png"), config.GetProperty("image").GetString());
        Assert.Contains("/New/images/", config.GetProperty("other").GetString());
        Assert.Equal(@"D:\Old\x", config.GetProperty("elsewhere").GetString());
        Assert.Equal("SECRET=1", File.ReadAllText(Path.Combine(app, "New", ".env")));
        Assert.True(File.Exists(Path.Combine(docs, "New", "config-backups", "1.json")));
        Assert.True(File.Exists(Path.Combine(docs, "Older", "letter.txt"))); // not ours
        Go(running: true); // done: nothing to do, whatever runs
    }

    [Fact] public void A_menu_under_the_new_name_is_never_replaced()
    {
        using var d = new TempDir();
        Put("new", d.Path, "New", "config.json"); Put("old", d.Path, "Old", "config.json");
        Former.MoveIn(d.Path, Path.Combine(d.Path, "docs"), "New", ["Old"], () => false);
        Assert.Equal("new", File.ReadAllText(Path.Combine(d.Path, "New", "config.json")));
        Assert.Equal("old", File.ReadAllText(Path.Combine(d.Path, "Old", "config.json")));
    }

    [Fact] public void An_interrupted_move_is_finished_the_next_time()
    {
        using var d = new TempDir();
        Put("menu", d.Path, "Old", "config.json"); Put("b", d.Path, "Old", "images", "b.png"); Put("a", d.Path, "New", "images", "a.png");
        Former.MoveIn(d.Path, Path.Combine(d.Path, "docs"), "New", ["Old"], () => false);
        Assert.Equal(["a.png", "b.png"], Directory.GetFiles(Path.Combine(d.Path, "New", "images")).Select(Path.GetFileName).Order());
        Assert.Equal("menu", File.ReadAllText(Path.Combine(d.Path, "New", "config.json")));
        Assert.False(Directory.Exists(Path.Combine(d.Path, "Old")));
    }

    [Theory]
    [InlineData(@"""C:\x\Old.exe"" --background", true)]
    [InlineData(@"""c:\X\New.exe"" --background", true)]        // the same folder, noted under the old name
    [InlineData(@"""C:\programs\Old\New.exe"" --background", true)] // the folder the installer used before
    [InlineData(@"""C:\y\Old.exe"" --background", false)]       // another copy, in another folder
    [InlineData(@"""C:\xy\Old.exe"" --background", false)]
    public void Startup_and_the_folder_on_path_come_along(string entry, bool adopted)
    {
        if (!OperatingSystem.IsWindows()) return;
        var name = @"Software\launcher-test-" + Guid.NewGuid().ToString("N");
        using var run = Microsoft.Win32.Registry.CurrentUser.CreateSubKey(name + @"\run");
        using var software = Microsoft.Win32.Registry.CurrentUser.CreateSubKey(name + @"\software");
        try
        {
            run.SetValue("Old", entry);
            using (var old = software.CreateSubKey("Old")) old.SetValue("CliFolder", @"C:\programs\Old");
            Former.AdoptRegistry(run, software, @"C:\x\New.exe", "New", ["Old"], @"C:\programs");
            Assert.Equal(adopted ? @"""C:\x\New.exe"" --background" : null, run.GetValue("New"));
            Assert.Equal(adopted ? null : entry, run.GetValue("Old"));
            using var now = software.OpenSubKey("New");
            Assert.Equal(@"C:\programs\Old", now!.GetValue("CliFolder")); // `path on` replaces that folder on PATH by the new one
            Assert.Null(software.OpenSubKey("Old"));
        }
        finally { Microsoft.Win32.Registry.CurrentUser.DeleteSubKeyTree(name); }
    }

    /// <summary>A name typed into the code or the texts would be missed by the next change of name.</summary>
    [Fact] public void The_names_are_written_down_only_in_the_brand_folder()
    {
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(root.FullName, "brand", "brand.json"))) root = root.Parent!;
        string[] folders = ["app", "src", "scripts", "installer", "docs/src"];
        var skip = new Regex(@"[\\/](bin|obj|wwwroot|fonts)[\\/]");
        string[] former = [.. Brand.FormerNames, .. Brand.FormerData, .. Brand.FormerVariables];
        var name = new Regex($@"(?i:{string.Join('|', former.Select(Regex.Escape))})|\b{Regex.Escape(Brand.Name)}\b|(?<![\w.-]){Regex.Escape(Brand.Command)}(\.exe)?(?![\w-])");
        var found = folders.SelectMany(f => Directory.EnumerateFiles(Path.Combine(root.FullName, f), "*", SearchOption.AllDirectories))
            .Where(f => !skip.IsMatch(f) && Path.GetExtension(f) is ".cs" or ".csproj" or ".cshtml" or ".ts" or ".tsx" or ".mjs" or ".json" or ".iss" or ".ps1" or ".md")
            .Where(f => !skip.IsMatch(f) && Path.GetFileName(f) is not ("brand.ts" or "Brand.cs"))
            .SelectMany(f => File.ReadLines(f).Where(l => name.IsMatch(l)).Select(l => $"{Path.GetRelativePath(root.FullName, f)}: {l.Trim()}"));
        Assert.Empty(found);
    }
}
