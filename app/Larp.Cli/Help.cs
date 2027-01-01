namespace Larp.Cli;

public static class Help
{
    private const string Overview = """
        larp - control productivity.larp (the radial menu) from the command line

        Usage: larp <command> [options]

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
          path                   type `larp` in any terminal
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
        ["list"] = "larp list [folder-id]\n\nShows the menu as a tree: id, kind and label. --json returns the full items.",
        ["show"] = "larp show <id>\n\nPrints one item as it is stored. --json adds its parent folder and position.",
        ["add"] = """
            larp add item   <label> <action options> [look options] [place]
            larp add folder <label> [look options] [place]
            larp add json   <file | -> [place]      one item object or an array, folders included

            Action options (the type is worked out from the option you use)
              --file <x.rdp> [--arg /admin ...]     remote desktop
              --path <file, folder or app>          open with the default program
              --url <https://...>                   open in the browser
              --command <program> [--arg <a> ...] [--cwd <folder>] [--hidden true]
              --command <line> --terminal true [--shell powershell|pwsh|cmd] [--keep-open false] [--cwd <folder>]
              --type settings                       open the Settings window

            Look options
              --icon <name or emoji>  --image <file or URL>  --color <#rrggbb>
              --display text|icon|image|icon+text|image+text

            Place (default: end of the top level)
              --parent <folder-id> | --before <id> | --after <id>

              --id <id>   choose the id; otherwise it is made from the label
            """,
        ["set"] = """
            larp set <id> [options]

            Takes every action and look option of `larp add item` (see `larp help add`), plus
              --type <type>          switch to another kind of action
              --kind item|folder     turn a folder into an item or back (--force if that deletes items)
              --clear "<a,b>"        remove label, icon, image, color, display, args or cwd

            --arg replaces the whole argument list.
            """,
        ["move"] = "larp move <id> --up | --down | --before <id> | --after <id> | --into <folder-id> | --out | --to-root\n\n--out puts the item right after the folder it is in.",
        ["duplicate"] = "larp duplicate <id>\n\nCopies the item right after itself and prints the new id.",
        ["remove"] = "larp remove <id> [--force]\n\n--force is needed for a folder that isn't empty. `larp undo` brings it back.",
        ["run"] = "larp run <id>\n\nThe running app performs the item's action. --dry-run shows the action and checks its variables instead.",
        ["icons"] = "larp icons [word] [--limit 100]\n\nSearches the icon names, e.g. `larp icons server`.",
        ["trigger"] = """
            larp trigger list
            larp trigger add --key "Ctrl+Alt+Z" [--mode press|hold] [--hold-ms 100-1500]
            larp trigger add --mouse middle|back|forward|right|left [--mode ...] [--hold-ms ...]
            larp trigger set <number> [--key ...] [--mouse ...] [--mode ...] [--hold-ms ...]
            larp trigger remove <number>

            Any trigger opens the menu. The last one can't be removed. A key you type with needs Ctrl, Alt or Win
            (or --force), because a trigger no longer reaches other programs.
            """,
        ["theme"] = """
            larp theme show
            larp theme looks                 quiet (the default), detent, headline, fan, ferro, classic
            larp theme <look>                how the ring looks and moves; switch whenever you like
            larp theme set [--look <name>] [--mode dark|light] [--scale 40-150] [--animation true|false] [--accent <colour>]
                           [--settings-look same|<look>]   the design of the Settings window, if not the ring's

            Only for the classic look:
            larp theme presets
            larp theme <preset>              a colour theme; switches to the classic look
            larp theme set [--preset <name>] [--inner-radius 30-140] [--thickness 60-320] [--gap 0-24]
                           [--font-size 9-24] [--slice-color <colour>] [--text-color <colour>]
                           [--clear "accent,slice-color,text-color,mode"]
            larp theme reset-colors

            --mode is light or dark, for the ring and the Settings window (with the classic look only for the window).
            --accent is the highlight colour of quiet, detent, ferro and classic. Choosing a preset clears colours and mode set earlier.
            """,
        ["behavior"] = "larp behavior show\nlarp behavior set [--activation hover|click] [--dwell-ms 0-1000] [--warp-cursor true|false]\n                  [--move-ring true|false] [--check-updates true|false]\n\n--move-ring: when a folder opens, the ring moves to the pointer instead of staying where it is (default false; not for the classic look).\n--check-updates is the app's own daily look for a new version.",
        ["update"] = "larp update [check]     is there a newer version?\nlarp update install     download and install it; the app restarts by itself and keeps your menu\n\nOnly for copies installed with the installer. Versions come from the project's GitHub releases.",
        ["startup"] = "larp startup status|on|off\n\nStarts the app silently in the tray when you sign in to Windows.",
        ["path"] = "larp path status|on|off\n\nPuts the folder of this larp.exe on your PATH, so `larp` works in any terminal opened afterwards.\nThe app does this by itself on its first run.",
        ["env"] = """
            larp env list                    names only, never values
            larp env set <NAME> <value>
            larp env set <NAME> --stdin      read the value from standard input (keeps it out of the shell history)
            larp env unset <NAME>

            Use a value in the menu as ${NAME}, e.g. --file '${RDP_DIR}\server1.rdp'.
            """,
        ["config"] = """
            larp config show                 print config.json
            larp config path                 where config, .env, images and backups are
            larp config apply <file | ->     replace the whole configuration, if it is valid
            larp config reload               check config.json after editing it by hand, and load it into the app
            larp config reset --force        back to the starter menu
            larp config open-folder          open the folder in Explorer
            """,
        ["backup"] = "larp backup list\nlarp backup restore <number | name>\n\nThe newest 100 saved versions are kept.",
        ["undo"] = "larp undo\nlarp redo\n\nundo goes back one saved version each time you run it; redo goes forward again.",
        ["redo"] = "larp undo\nlarp redo\n\nundo goes back one saved version each time you run it; redo goes forward again.",
        ["validate"] = "larp validate [file | -]\n\nErrors stop a config from loading (exit code 1). Warnings point at missing files and variables, unknown icons,\nand RDP files that would share one saved password.",
        ["app"] = "larp app status|start|restart|quit|settings|menu\n\nsettings opens the Settings window; menu opens the ring at the cursor.",
        ["docs"] = "larp docs        the full guide\nlarp docs ai     the short guide for AI assistants",
        ["howto"] = "larp howto                 all how-to guides\nlarp howto <name or words>  the steps, in the Settings window and with this command\nlarp howto <name> --open    watch the video in the Settings window\n\nExamples: larp howto website, larp howto rdp-accounts --open\nThe same guides are behind the ? buttons in Settings.",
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
                 larp add folder --label Office --id office
                 larp add item --parent office --label Admin --file C:\rdp\office-admin.rdp --icon ShieldCheck
                 larp add item --parent office --label Anna  --file C:\rdp\office-anna.rdp --icon User
            5. Open each item once, type its password and tick "Remember me".

            `larp validate` warns about RDP files that still share an address. `larp docs` explains each step.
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

    public static string For(string topic)
    {
        if (topic == "") return Overview;
        if (!Topics.ContainsKey(topic) && Aliases.TryGetValue(topic, out var real)) topic = real[0];
        return Topics.TryGetValue(topic, out var t) ? t
            : throw new UsageException($"no help on `{topic}`; topics: {string.Join(", ", Topics.Keys.Order())}");
    }

    public static string TopicFor(string[] argv) => argv.FirstOrDefault(a => Topics.ContainsKey(a)) ?? "";
}
