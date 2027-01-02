using Launcher.Core;

namespace Launcher.Cli;

public static class Help
{
    private const string Overview = """
        {{command}} - control {{name}} (the radial menu) from the command line

        Usage: {{command}} <command> [options]

        Menu items
          list [folder]          show the menu as a tree, with every item's id
          show <id>              one item in full
          add item|folder|json   add something
          set <id>               change an item
          move <id>              reorder it, or put it in another folder
          duplicate <id>         copy it, with everything inside
          remove <id>            delete it
          run <id>               do what choosing the item does
          icons [word]           search the icon names

        Settings
          trigger                keyboard shortcuts and mouse buttons that open the menu
          theme                  the look of the ring, light or dark, size, colours
          behavior               hover or click, hover time, cursor re-centring
          startup                start with Windows
          path                   type `{{command}}` in any terminal
          env                    values for ${NAME} placeholders (.env)

        Configuration
          validate [file]        check for errors, missing files and missing variables
          config                 show, apply, reload, reset or locate config.json
          undo, redo             step back and forward through your changes
          backup                 list and restore saved versions

        The app
          app                    status, start, restart, quit, settings, menu
          update                 look for a newer version, and install it
          howto [words]          step-by-step guides; --open plays the video in Settings
          docs [ai]              print the full guide, or the short guide for AI assistants
          help <topic>           details on a command, or: help rdp, help quoting

        Everywhere
          --json                 machine-readable result on stdout
          --dry-run              check and report, but change nothing
          --config-dir <folder>  work on another config folder

        Changes apply to the running app at once. Exit code: 0 done, 1 failed (nothing changed), 2 wrong usage.
        """;

    private static readonly Dictionary<string, string> Topics = new()
    {
        ["list"] = "{{command}} list [folder-id]\n\nShows the menu as a tree: id, kind and label. --json returns the full items.",
        ["show"] = "{{command}} show <id>\n\nPrints one item as it is stored. --json adds its parent folder and position.",
        ["add"] = """
            {{command}} add item   <label> <action options> [look options] [place]
            {{command}} add folder <label> [folder options] [look options] [place]
            {{command}} add json   <file | -> [place]      one item object or an array, folders included

            Action options (the type is worked out from the option you use)
              --file <x.rdp> [--arg /admin ...]     remote desktop
              --path <file, folder or app>          open with the default program
              --url <https://...>                   open in the browser
              --command <program> [--arg <a> ...] [--cwd <folder>] [--hidden true]
              --command <line> --terminal true [--shell powershell|pwsh|cmd] [--keep-open false] [--cwd <folder>]
              --opens <id>,<id>,...                 open several things: copies of these items, in this order
              --keys "Ctrl+Shift+N"                 press a shortcut in the program you came from
              --text <text> [--picture <file> ...]  paste a text, pictures, or both there (not for passwords)
              --type settings                       open the Settings window

            Folder options
              --programs "excel.exe,winword.exe"    the ring opens in this folder while one of them is in front
              --only-there true                     and the folder is hidden in all other programs

            Look options
              --icon <name or emoji>  --image <file or URL>  --color <#rrggbb>
              --display text|icon|image|icon+text|image+text

            Place (default: end of the top level)
              --parent <folder-id> | --before <id> | --after <id>

              --id <id>   choose the id; otherwise it is made from the label
            """,
        ["set"] = """
            {{command}} set <id> [options]

            Takes every action, folder and look option of `{{command}} add item` (see `{{command}} help add`), plus
              --type <type>          switch to another kind of action
              --kind item|folder     turn a folder into an item or back (--force if that deletes items)
              --clear "<a,b>"        remove label, icon, image, color, display, programs, args or cwd

            --arg replaces the whole argument list.
            """,
        ["move"] = "{{command}} move <id> --up | --down | --before <id> | --after <id> | --into <folder-id> | --out | --to-root\n\n--out puts the item right after the folder it is in.",
        ["duplicate"] = "{{command}} duplicate <id>\n\nCopies the item right after itself and prints the new id.",
        ["remove"] = "{{command}} remove <id> [--force]\n\n--force is needed for a folder that isn't empty. `{{command}} undo` brings it back.",
        ["run"] = "{{command}} run <id>\n\nThe running app performs the item's action. --dry-run shows the action and checks its variables instead.",
        ["icons"] = "{{command}} icons [word] [--limit 100]\n\nSearches the icon names, e.g. `{{command}} icons server`.",
        ["trigger"] = """
            {{command}} trigger list
            {{command}} trigger add --key "Ctrl+Alt+Z" [--mode press|hold] [--hold-ms 100-1500]
            {{command}} trigger add --mouse middle|back|forward|right|left [--mode ...] [--hold-ms ...]
            {{command}} trigger set <number> [--key ...] [--mouse ...] [--mode ...] [--hold-ms ...]
            {{command}} trigger remove <number>

            Any trigger opens the menu. The last one can't be removed. A key you type with needs Ctrl, Alt or Win
            (or --force), because a trigger no longer reaches other programs.
            """,
        ["theme"] = """
            {{command}} theme show
            {{command}} theme looks                      quiet (the default), detent, headline, fan, ferro,
                                                         pebble, rose, departures, quest, riot, astrolabe,
                                                         umbra, patch, mobile
            {{command}} theme <look>                     how the ring looks and moves; switch whenever you like
            {{command}} theme set [--look <name>] [--mode dark|light] [--scale 40-150] [--animation true|false] [--accent <colour>]
                           [--settings-look same|<look>]   the design of the Settings window, if not the ring's

            Everything else about a ring. Each look keeps its own choices.
            {{command}} theme options [look]             what can be changed, and what it is now
            {{command}} theme customize <option> <value> [<option> <value> ...]   "default" as a value undoes it
            {{command}} theme colours <set>              midnight, ocean, forest, sunset, neon, contrast, paper, rose
                                                         ("theme ocean" is short for it; "theme rose" is the look)
            {{command}} theme reset                      the ring as it came

            These change the ring in use; add --look <name> for another one.
            """,
        ["behavior"] = "{{command}} behavior show\n{{command}} behavior set [--activation hover|click] [--dwell-ms 0-1000] [--warp-cursor true|false]\n                  [--move-ring true|false] [--check-updates true|false] [--save-memory true|false] [--server-lights true|false]\n\n--move-ring: when a folder opens, the ring moves to the pointer instead of staying where it is (default false).\n--check-updates is the app's own daily look for a new version.\n--save-memory closes the ring's window after 10 minutes without use (about 20 MB instead of 70); the next opening then takes about half a second (default false).\n--server-lights shows on each remote desktop whether its server answers, while the ring is open: one connection to its port and four pings (default false).",
        ["update"] = "{{command}} update [check]     is there a newer version?\n{{command}} update install     download and install it; the app restarts by itself and keeps your menu\n\nOnly for copies installed with the installer. Versions come from the project's GitHub releases.",
        ["startup"] = "{{command}} startup status|on|off\n\nStarts the app silently in the tray when you sign in to Windows.",
        ["path"] = "{{command}} path status|on|off\n\nPuts the folder of this {{command}}.exe on your PATH, so `{{command}}` works in any terminal opened afterwards.\nThe app does this by itself on its first run.",
        ["env"] = """
            {{command}} env list                    names only, never values
            {{command}} env set <NAME> <value>
            {{command}} env set <NAME> --stdin      read the value from standard input (keeps it out of the shell history)
            {{command}} env unset <NAME>

            Use a value in the menu as ${NAME}, e.g. --file '${RDP_DIR}\server1.rdp'.
            """,
        ["config"] = """
            {{command}} config show                 print config.json
            {{command}} config path                 where config, .env, images and backups are
            {{command}} config apply <file | ->     replace the whole configuration, if it is valid
            {{command}} config reload               check config.json after editing it by hand, and load it into the app
            {{command}} config reset --force        back to the starter menu
            {{command}} config open-folder          open the folder in Explorer
            """,
        ["backup"] = "{{command}} backup list\n{{command}} backup restore <number | name>\n\nThe newest 100 saved versions are kept.",
        ["undo"] = "{{command}} undo\n{{command}} redo\n\nundo goes back one saved version each time you run it; redo goes forward again.",
        ["redo"] = "{{command}} undo\n{{command}} redo\n\nundo goes back one saved version each time you run it; redo goes forward again.",
        ["validate"] = "{{command}} validate [file | -]\n\nErrors stop a config from loading (exit code 1). Warnings point at missing files and variables, unknown icons,\nand RDP files that would share one saved password.",
        ["app"] = "{{command}} app status|start|restart|quit|settings|menu\n\nsettings opens the Settings window; menu opens the ring at the cursor.",
        ["docs"] = "{{command}} docs        the full guide\n{{command}} docs ai     the short guide for AI assistants",
        ["howto"] = "{{command}} howto                 all how-to guides\n{{command}} howto <name or words>  the steps, in the Settings window and with this command\n{{command}} howto <name> --open    watch the video in the Settings window\n\nExamples: {{command}} howto website, {{command}} howto rdp-accounts --open\nThe same guides are behind the ? buttons in Settings.",
        ["quoting"] = """
            PowerShell   use single quotes around ${NAME}, or PowerShell replaces it: '${RDP_DIR}\a.rdp'
                         also quote lists: --clear "icon,color"
            Git Bash     use single quotes too, and start the line with MSYS_NO_PATHCONV=1 when a value
                         begins with a slash, or /admin turns into C:/Program Files/Git/admin
            cmd          use double quotes; ${NAME} is left alone

            A value that begins with two dashes needs an equals sign: --arg=--verbose
            """,
        ["rdp"] = """
            Several accounts on one computer
            --------------------------------
            Windows saves one password per computer NAME, not per .rdp file, and it ignores the port.
            Files that share an address therefore share a login: the last one saved wins.
            Give each account its own name for the same IP:

            1. As administrator, add one line per account to C:\Windows\System32\drivers\etc\hosts
                 192.168.1.50 office-admin
                 192.168.1.50 office-anna
            2. Give each account its own .rdp file. The port goes here, not in the hosts file
                 full address:s:office-admin:3390
                 username:s:Administrator
            3. Remove the old shared login:  cmdkey /delete:TERMSRV/192.168.1.50
            4. Add the files to the menu
                 {{command}} add folder --label Office --id office
                 {{command}} add item --parent office --label Admin --file C:\rdp\office-admin.rdp --icon ShieldCheck
                 {{command}} add item --parent office --label Anna  --file C:\rdp\office-anna.rdp --icon User
            5. Open each item once, type its password and tick "Remember me".

            `{{command}} validate` warns about RDP files that still share an address. `{{command}} docs` explains each step.
            """,
    };

    // what people type first; each maps to the real name if that is allowed where it is used
    private static readonly Dictionary<string, string[]> Aliases = new()
    {
        ["ls"] = ["list"], ["rm"] = ["remove"], ["delete"] = ["remove"], ["del"] = ["remove"], ["edit"] = ["set"], ["change"] = ["set"],
        ["mv"] = ["move"], ["cp"] = ["duplicate"], ["copy"] = ["duplicate"], ["icon"] = ["icons"], ["triggers"] = ["trigger"],
        ["themes"] = ["theme"], ["behaviour"] = ["behavior"], ["check"] = ["validate"], ["backups"] = ["backup"], ["get"] = ["show"], ["how"] = ["howto"], ["how-to"] = ["howto"], ["guide"] = ["howto"], ["guides"] = ["howto"],
        ["enable"] = ["on"], ["disable"] = ["off"], ["stop"] = ["quit"], ["exit"] = ["quit"], ["folder"] = ["add"], ["item"] = ["add"],
    };

    /// <summary>The real command for a familiar synonym ("rm" gives "remove"); anything else comes back unchanged.</summary>
    public static string Canonical(string word, string[]? allowed = null) =>
        Aliases.TryGetValue(word, out var to) && to.FirstOrDefault(t => allowed?.Contains(t) ?? Topics.ContainsKey(t)) is { } real && (allowed is not null || word is not ("folder" or "item")) ? real : word;

    public static IEnumerable<string> Names => Topics.Keys;

    public static string For(string topic) => Brand.Fill(Find(topic));

    private static string Find(string topic)
    {
        if (topic == "") return Overview;
        if (!Topics.ContainsKey(topic) && Aliases.TryGetValue(topic, out var real)) topic = real[0];
        return Topics.TryGetValue(topic, out var t) ? t
            : throw new UsageException($"no help on `{topic}`; topics: {string.Join(", ", Topics.Keys.Order())}");
    }

    public static string TopicFor(string[] argv) => argv.FirstOrDefault(a => Topics.ContainsKey(a)) ?? "";
}
