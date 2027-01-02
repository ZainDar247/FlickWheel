# {{name}}: the complete guide

{{name}} is a launcher for Windows. You press a shortcut, a ring of your own choices appears around the
mouse pointer, and you pick one: open a remote desktop, start a program, run a command, open a website or a folder.

You can set it up in two ways, and mix them freely:

- **The Settings window**, with your mouse.
- **The `{{command}}` command**, from a terminal or a script, or by an AI assistant working for you.

Prefer to watch? The [how-to guides](HOWTO.md) show the most common tasks as short videos. They are also behind the **?**
of every page in the Settings window.

Setting it up with an AI assistant? Give it [AI.md](AI.md), or tell it to run `{{command}} docs ai`.

**Contents**

1. [How it works](#1-how-it-works)
2. [Get started](#2-get-started)
3. [Ideas for your menu](#3-ideas-for-your-menu)
4. [The Settings window](#4-the-settings-window)
5. [The {{command}} command](#5-the-{{command}}-command)
6. [Remote desktop](#6-remote-desktop), including [several accounts on one computer](#several-accounts-on-the-same-computer)
7. [Variables and secrets](#7-variables-and-secrets)
8. [Files and backups](#8-files-and-backups)
9. [config.json reference](#9-configjson-reference)
10. [Troubleshooting](#10-troubleshooting)

---

## 1. How it works

**The ring.** The app waits in the tray, next to the clock. When you use a *trigger* (Ctrl+Shift+Z at first), the
ring opens around the pointer. Each part of the ring is a *slice*.

**Choosing.** Rest the pointer on a slice for a moment and it fires; clicking fires it at once. You can switch to
click-only. Only the direction from the centre counts, so you don't have to aim precisely.

**Folders.** A slice is either an *item*, which does something, or a *folder*, which opens another ring. Folders can
hold folders. To go back, click the centre, and a crowded ring gets a More slice. How the ring looks and moves is up to
you: see [Appearance](#appearance).

**Flick.** Press the shortcut or mouse button and keep it down, move to an item, and let go: it opens. Rest on a folder on
the way and it opens as well, so you can go on to what is inside. A short tap works as before, and letting go in the middle
leaves the ring open.

**Searching.** With the ring open, type part of a name. The ring then shows everything in your menu with that name, also from
inside folders, and a label above it says which folder the marked item is in. When the results come from
different folders, each has a small tag with its folder, so you can tell them apart at a glance. Enter opens it, the arrow keys go to the next
one, and when you have taken all letters away you are back where you were.

**Closing.** Click the centre of the first ring, press Esc, or pick something.

| Key, while the ring is open | What it does |
|---|---|
| Arrow keys, Tab | Move around the ring |
| Enter, Space | Choose |
| Backspace | Back one level; while you search, it takes away a letter |
| Letters | Search the whole menu |
| Esc | Close |

**What an item can do**

| Kind | Does | Example |
|---|---|---|
| `rdp` | Opens a remote desktop file | `C:\rdp\server.rdp` |
| `open` | Opens a file, folder or app the way double-clicking does | `C:\Projects` |
| `run` | Starts a program, or runs a command in a terminal window | `notepad.exe`, `npm run dev` |
| `url` | Opens a website in your browser | `https://github.com` |
| `several` | Opens several things, one after the other | your mail, calendar and chat |
| `keys` | Presses a shortcut in the program you are working in | `Ctrl+Shift+N` |
| `paste` | Pastes a text, pictures, or both there | your signature |
| `settings` | Opens the Settings window | |
| `close-stuck` | Finds programs that stopped responding and asks whether to close them | |

**Behind the scenes.** Everything except "start with Windows" and your `.env` values is stored in one file,
`config.json`. The Settings window and the `{{command}}` command both edit that file. When the app is running, `{{command}}` hands
the change to the app, which checks it, activates it and saves it. When the app isn't running, `{{command}}` writes the file
itself. Either way an invalid change is refused and the old configuration stays.

Only programs running under your own Windows account can talk to the app this way, and nothing is reachable from the
network.

## 2. Get started

You need Windows 10 or 11 (64-bit).

**With the installer.** Run `{{installer}}`, choose a folder and whether you want a desktop shortcut and
start with Windows, and finish. Nothing else needs to be installed first, and no administrator rights are needed. Windows
may warn that it doesn't know the installer, because it isn't signed: choose **More info**, then **Run anyway**.

**From the source code.** Double-click `start.cmd` in the project folder. It installs the .NET 10 SDK and Node.js if they
are missing (Windows may ask for your permission), then builds and starts the app. If you have both already, this does
the same:

```powershell
npm install
npm run app
```

If the PC has no Microsoft Edge WebView2 Runtime, the app installs it by itself the first time it starts.

**The first time,** two pages make a ring from what is on your PC. On the first you make folders, such as Work or Chat, and
click the apps that belong in them; your browser and mail are on the ring already. Websites and remote desktops go in the same
way: choose as many folders with .rdp files as you like, and each becomes a folder on the ring. Everything can be dragged to
another place, a click on an item gives it a small x to remove it, **Selected** shows only the apps you chose, and there is undo
(Ctrl+Z) and redo (Ctrl+Y). The second page is how you want to open the ring: a shortcut, mouse buttons, or several of them together.
There you can practise with the real ring; nothing opens while you do.
Skip it, or close the window, and you get a small general menu instead. Who already has a menu, for example after an update,
never sees these steps.

The app starts in the tray and the Settings window opens. The command line tool, `{{command}}.exe`, is in the same folder as
the app:

| You ran | `{{command}}.exe` is in |
|---|---|
| The installer | `%LOCALAPPDATA%\Programs\{{name}}\`, unless you chose another folder |
| `start.cmd` or `npm run app` | `app\Launcher.App\bin\Release\net10.0-windows\` |
| `npm run app:build` | `publish\` |

The first time it runs, the app adds that folder to your PATH, so you can type just `{{command}}` from anywhere. Open a **new**
terminal (ones that were already open don't know the command yet) and check:

```powershell
{{command}} list
```

If you move the project, start the app once from its new place and the entry is updated. To turn it off, use
`{{command}} path off`; the app doesn't put it back. `{{command}} path on` does.

If `{{command}}` isn't recognized, use the full path with `&` in front: `& "D:\path\to\{{command}}.exe" list`. The same with
`path on` at the end adds it to your PATH.

**Updating.** An installed app looks for a new version once a day and tells you when there is one. Click the message, or
choose **Update** in Settings or in the tray menu: it downloads the new version, installs it and starts again. Your menu
is kept. `{{command}} update` checks right away and `{{command}} update install` installs. To stop the daily check, use Settings >
Behaviour or `{{command}} behavior set --check-updates false`.

New versions come from the project's GitHub page, and a download is only installed if it matches the checksum published
there. The check sends nothing about you or your menu; GitHub sees your internet address, as any website does.

If you run the source code, get the newer source code and run `start.cmd` again.

**Uninstalling.** Open Windows Settings > Apps, find {{name}} and choose Uninstall. It asks whether to delete
your menu and settings too; the backups in Documents always stay.

## 3. Ideas for your menu

- **IT and support:** a folder per customer or site, with its servers inside, one item per account.
- **Developers:** "Start dev server" as a terminal command in the right folder, plus the repository, the logs folder
  and the issue tracker.
- **Office work:** the folders, spreadsheets and web apps you open every day.
- **Anyone:** Downloads, a calculator, a notes file, and your three most-used websites.

Six to eight slices per ring are quick to hit. Beyond that, group things in folders.

A small work menu, built from the command line:

```powershell
{{command}} add folder --label "Work" --id work --icon Briefcase
{{command}} add item --parent work --label "Projects" --path C:\Projects --icon Folder
{{command}} add item --parent work --label "Dev server" --command "npm run dev" --terminal true --cwd C:\Projects\shop --icon Terminal
{{command}} add item --parent work --label "Issues" --url https://github.com/issues --icon Bug
```

## 4. The Settings window

Double-click the tray icon to open it. Nothing is stored until you press **Save** (Ctrl+S), except "Start
{{name}} when I sign in to Windows", which applies immediately.

**Need help with something?** Press the **?** next to Undo. It shows the how-to guides for the page you are on, each with a
short video and its steps; click a step to jump to it. **All guides** lists every guide and has a search box, and
**Try it now** takes you to the right page. A small **?** next to a setting opens the guide about it.

| Tab | What you do there |
|---|---|
| **Menu** | Add items and folders, drag to rearrange, pick what each one opens (file, website, remote desktop, program) and how it looks |
| **Trigger** | Set the keyboard shortcuts and mouse buttons that open the ring |
| **Appearance** | Pick a look for the ring (left), and for this window; light or dark, size and colours, with a live preview |
| **Behaviour** | Hover or click, hover time, whether the ring follows the pointer into folders, start with Windows, updates |
| **Advanced** | Edit the raw configuration, open its folder, reset to the starter menu |

Right-click the tray icon for Settings, the config folder, start with Windows, updates, Hard refresh (restart) and Quit.

**Undo** (Ctrl+Z) takes back your last change, and **Revert** drops everything you haven't saved. An orange **!** marks an
item that isn't finished, for example because no file is chosen yet.

If something else changes the configuration while Settings is open, the window follows along. If you have unsaved
changes it tells you instead: **Revert** loads the outside version, **Save** replaces it with yours.

## 5. The {{command}} command

`{{command}} help` lists everything and `{{command}} help <command>` explains one command.

### Everything the Settings window does, as a command

| In the window | Command |
|---|---|
| See the menu | `{{command}} list` |
| + Item, + Folder | `{{command}} add item`, `{{command}} add folder` |
| Edit an item | `{{command}} set <id>` |
| Drag, or Earlier and Later | `{{command}} move <id>` |
| Duplicate, Delete | `{{command}} duplicate <id>`, `{{command}} remove <id>` |
| Browse icons | `{{command}} icons <word>` |
| Pick an image | `--image <file>` (copied into the config folder, as in the window) |
| Trigger tab | `{{command}} trigger` |
| Appearance tab | `{{command}} theme` |
| Behaviour tab | `{{command}} behavior`, `{{command}} startup`, `{{command}} update` |
| (no equivalent) | `{{command}} path`: type `{{command}}` in any terminal |
| Edit the JSON, reset | `{{command}} config apply`, `{{command}} config reset --force` |
| Open config folder | `{{command}} config open-folder` |
| Undo | `{{command}} undo`, `{{command}} redo` |
| Go back to an older save | `{{command}} backup` (in the window: **Save** in the Quest design) |
| Tray: Settings, Hard refresh, Quit | `{{command}} app settings`, `{{command}} app restart`, `{{command}} app quit` |
| Trigger the ring | `{{command}} app menu` |
| The **?** guides | `{{command}} howto`, `{{command}} howto website`; add `--open` to watch the video in the window |

Two things only exist in the window: the live preview, because it is a picture, and the list of installed apps. In PowerShell
`Get-StartApps` shows that list; add one with `--path 'shell:AppsFolder\<AppID>'`.

### Rules that apply to every command

- **Every item has an id**, such as `web`. `{{command}} list` shows them, and commands use the id rather than the label.
- **Changes are live at once** when the app is running. There is no separate save step.
- **A command that fails changes nothing.**
- **Familiar words work too:** `ls`, `rm`, `delete`, `edit`, `mv` and `copy`.
- **Not sure how?** `{{command}} howto` followed by what you want to do, as in `{{command}} howto add a website`, shows the steps.
- `--dry-run` checks a change and reports what would happen, without doing it.
- `--json` prints a machine-readable result.
- `--config-dir <folder>` works on a different configuration, handy for experiments.
- **Exit codes:** 0 done, 1 failed, 2 the command was written wrongly.

### Menu items

```powershell
{{command}} list                         # the whole menu
{{command}} list work                    # one folder
{{command}} show web                     # one item in full
```

**Add.** The option you use decides what kind of item it is:

```powershell
{{command}} add item "Server 1" --file C:\rdp\server1.rdp --arg /admin
{{command}} add item --label "Projects" --path C:\Projects
{{command}} add item --label "GitHub" --url https://github.com
{{command}} add item --label "Notes" --command notepad.exe --arg C:\notes.txt
{{command}} add item --label "Dev server" --command "npm run dev" --terminal true --cwd C:\Projects\shop
{{command}} add item --label "Morning" --opens mail,calendar,chat
{{command}} add item --label "Private window" --keys "Ctrl+Shift+N"
{{command}} add item --label "Signature" --text "Kind regards, Sam" --picture C:\Pictures\logo.png
{{command}} add item --label "Settings" --type settings
{{command}} add item --label "Close stuck program" --type close-stuck --icon OctagonX
```

| Option | For | Meaning |
|---|---|---|
| `--label` | all | The text on the slice. You can also write it without `--label`, right after `add item` or `add folder` |
| `--file` | rdp | The `.rdp` file |
| `--path` | open | File, folder or app |
| `--url` | url | Full address, including `https://` |
| `--command` | run | A program, or a whole command line with `--terminal true` |
| `--arg` | rdp, run | One argument; repeat it for more. Not with `--terminal true` |
| `--cwd` | run | Folder to start in |
| `--hidden true` | run | Hide the program's console window |
| `--terminal true` | run | Run the command in a visible terminal window |
| `--shell` | run in a terminal | `powershell` (default), `pwsh` or `cmd` |
| `--keep-open false` | run in a terminal | Close the window when the command finishes |
| `--opens` | several | The ids of the items to open, with commas between them, in this order. They are copied: changing one later doesn't change the list |
| `--keys` | keys | The shortcut to press. Several after each other have a space between them: `"Ctrl+K Ctrl+S"` |
| `--text` | paste | The text to paste |
| `--picture` | paste | A PNG, JPG, GIF or BMP file to paste; repeat it for more. It is copied, so the original may move |
| `--type` | all | Name the kind yourself: `rdp`, `open`, `run`, `url`, `several`, `keys`, `paste`, `settings`, `close-stuck` |

Where it goes: at the end of the top level, unless you add `--parent <folder-id>`, `--before <id>` or `--after <id>`.
The id is made from the label; choose your own with `--id`.

**Shortcuts and texts** go to the program you were in when you opened the ring. If another window comes to the front
meanwhile, nothing is typed. A text is pasted first, then each picture, and what you had copied before is back on the
clipboard afterwards. Don't use this for passwords: the text is stored in `config.json`, where it can be read. Ctrl+Alt+Delete
and Win+L can only be pressed by you, and programs that run as administrator don't accept keys from normal apps.

**A ring for a program.** A folder can belong to one or more programs. While one of them is in front, the ring opens with
what is in that folder, and its centre leads to your normal ring:

```powershell
{{command}} add folder "Excel" --programs "excel.exe" --only-there true
{{command}} add item "Paste values" --keys "Ctrl+Shift+V" --parent excel
```

| Option | Meaning |
|---|---|
| `--programs` | File names of the programs, with commas between them. `{{command}} set <id> --clear programs` undoes it |
| `--only-there true` | The folder is hidden in all other programs |

In Settings, select the folder and use **A ring for a program** (in some designs under **All options**); it lists the
programs that are open. An empty folder is skipped, and if two folders name the same program, the first one counts.

**Looks**, for items and folders:

| Option | Meaning |
|---|---|
| `--icon` | An icon name (`{{command}} icons server` searches them) or an emoji |
| `--image` | A picture file, up to 8 MB, or a web address |
| `--color` | Slice colour, such as `#4f8cff` |
| `--display` | `text`, `icon`, `image`, `icon+text` or `image+text` |

**Change.** `{{command}} set` takes the same options and leaves everything else as it was:

```powershell
{{command}} set web --label "My GitHub" --color "#8250df"
{{command}} set web --type open --path C:\Projects    # do something else entirely
{{command}} set web --clear "color,icon"              # remove settings
{{command}} set work --kind item --type settings --force   # folder to item; deletes what was inside
```

**Arrange.**

```powershell
{{command}} move web --up
{{command}} move web --after downloads
{{command}} move web --into work
{{command}} move web --out          # out of the folder it is in, right after it
{{command}} move web --to-root
```

**Copy, delete, try out.**

```powershell
{{command}} duplicate web
{{command}} remove web
{{command}} remove work --force     # a folder that isn't empty
{{command}} run web                 # does what choosing the slice does; the app must be running
{{command}} run web --dry-run       # only checks it
```

**Add many at once** from a JSON file (the format is in [section 9](#9-configjson-reference)). Ids are filled in if
you leave them out:

```powershell
{{command}} add json servers.json --parent work
```

### Triggers

```powershell
{{command}} trigger list
{{command}} trigger add --key "Ctrl+Alt+Space"
{{command}} trigger add --mouse middle --mode hold --hold-ms 400
{{command}} trigger set 1 --key "Alt+F1"
{{command}} trigger remove 2
```

`press` opens the ring immediately; `hold` waits until you have held the key or button for `--hold-ms` (100 to 1500).
You can have several triggers. While the app runs, a trigger no longer reaches other programs, so avoid shortcuts you
use elsewhere, and the left and right mouse buttons. For the same reason a key you type with, such as plain `K`, is
refused unless you add `--force`.

Keys: letters, digits, `F1` to `F24`, `Space`, `Tab`, `Enter`, `Esc`, `Home`, `End`, `PageUp`, `PageDown`, `Insert`,
`Delete`, arrow keys (`Up`, `Down`, `Left`, `Right`), `Numpad0` to `Numpad9` and punctuation, combined with `Ctrl`,
`Shift`, `Alt` and `Win`.

### Appearance

```powershell
{{command}} theme quiet
{{command}} theme set --look detent --mode light --scale 90
{{command}} theme set --accent "#ff9040"
{{command}} theme show
{{command}} theme looks
```

The **look** is how the ring is drawn and how it moves. Change it whenever you like; the menu stays the same.

| Look | What it is like |
|---|---|
| `quiet` | Calm, like part of Windows 11. The default |
| `detent` | A dial: a needle snaps to the item, and its key sinks and lights up |
| `headline` | One big word in the middle, in the item's colour. The items themselves are icons only |
| `fan` | Cards. A folder opens around the ring, so you keep seeing where you are; move inwards to go back |
| `ferro` | A liquid that bulges towards the pointer |
| `pebble` | No bigger than a coin. The name and what it does grow out of it in a bubble |
| `rose` | A rose window: every item is a pane of stained glass that lights up |
| `departures` | A station: every item is a gate, and the board in the middle clatters to its name |
| `quest` | The menu of a 16-bit game, with a pointing hand and a message window |
| `riot` | A torn punk magazine: cut-out letters and shards that jump |
| `astrolabe` | A brass instrument. A pointer turns with you, and a window in the middle shows what is in a folder |
| `umbra` | A plaster slab. Your pointer is the light, and every shadow turns away from it |
| `patch` | A synthesizer panel: a springy cable plugs into what you point at |
| `mobile` | A hanging sculpture that tips towards you; the shape you choose drops off |

The Settings window takes on the same look, each with its own layout. All looks from `pebble` on go further and have a way of working of
their own:

| Look | Its Settings window |
|---|---|
| `pebble` | The menu hangs on a big pebble. How it works is one text, and the underlined words can be changed |
| `rose` | The ring is a rose window, and every folder on it is a tall window below, with the folders inside it in the same window. The shortcut is a bell, the time to rest a candle |
| `departures` | A departures board; choosing a row prints its ticket. The time to rest is the hand of the station clock |
| `quest` | An inventory with chests for folders. The arrow keys work, and **Save** lists earlier versions you can load |
| `riot` | A poster with the menu as a numbered bill, and rules where the wrong answers are crossed out |
| `astrolabe` | Everything on one screen: the menu as a star map that unfolds the folder you choose, and the options as dials below it |
| `umbra` | A plaster model with a courtyard for every folder. What stands up is on, and the length of a shadow is the time to rest |
| `patch` | A rack on one screen: every folder is a module, and cables along the top show which item leads to which |
| `mobile` | The menu hangs from the ceiling and keeps its balance. The folder you choose hangs out below |

In all of them you drag items to sort them or to put them in a folder, **All options** shows everything about an item, and
the looks and `config.json` have a place of their own. Every other option is behind **Show every option** (or a link like it).

To give it another one, choose it under **Settings
window** in the Appearance tab, or use `--settings-look`.

**Back** is the centre of the ring: click it, or rest on it. Backspace and the right mouse
button go back too. Typing searches the whole menu, 1 to 9 chooses an item, and the mouse wheel turns the page when a level
has more than 12 items.

| Option | Values | Default |
|---|---|---|
| `--look` | quiet, detent, headline, fan, ferro, pebble, rose, departures, quest, riot, astrolabe, umbra, patch, mobile | quiet |
| `--settings-look` | `same` (as the ring) or any look: the design of the Settings window | same |
| `--mode` | dark, light: the ring and the Settings window | what suits the look |
| `--scale` | 40 to 150 percent | 100 |
| `--animation` | true, false | true |
| `--accent` | the highlight colour of the look in use; `default` undoes it | from the look |

An item's own colour (`--color`) is used by every look.

### Customizing a ring

Every look can be changed to your taste, and keeps its own choices when you switch to another one. In Settings it is all under
**Appearance > Customize**, with a preview; the round buttons are ready-made colours, and the small arrow next to an
option undoes it.

```powershell
{{command}} theme options
{{command}} theme customize corner 14 iconSize 120
{{command}} theme customize ring "#203040"
{{command}} theme colours ocean
{{command}} theme customize corner default
{{command}} theme reset
```

These change the ring in use; `--look fan` changes another one. The sets of colours are midnight, ocean, forest, sunset,
neon, contrast, paper and rose (`theme rose` is the look, `theme colours rose` the colours). If you choose a ring colour but no text colour, the text turns black or white by itself.

| Option | What it is | Values | Default | Looks |
|---|---|---|---|---|
| `ring` | Ring | a colour | from the look | all |
| `centre` | Centre | a colour | from the look | all except ferro, pebble, quest |
| `text` | Icons and text | a colour | from the look | all |
| `accent` | Highlight | a colour | from the look | all |
| `border` | Outline | a colour | from the look | all |
| `dial` | Dial | a colour | from the look | detent |
| `keys` | Buttons | a colour | from the look | detent, umbra |
| `vivid` | Colour strength | 0 to 200 percent | 100 | fan, rose |
| `centreSize` | Centre size | 60 to 160 percent | 100 | all |
| `ringWidth` | Ring width | 70 to 160 percent | 100 | all |
| `gap` | Space between items | 0 to 24 px | 10 (fan 3) | quiet, fan |
| `corner` | Roundness | 0 to 24 px | 7 | quiet, fan |
| `borderWidth` | Outline thickness | 0 to 6 px | 1 | all |
| `rotation` | Turn the ring | -180 to 180 degrees | 0 | all |
| `show` | Show | item, both, icons, names | item | all except headline, pebble |
| `iconSize` | Icon size | 60 to 180 percent | 100 | all |
| `iconStroke` | Icon line thickness | 50 to 200 percent | 100 | all |
| `folderMarks` | Mark folders | true, false | true | all |
| `font` | Typeface | look, segoe, barlow, archivo, bricolage, rubik, georgia, consolas, grenze, jersey, marcellus, redhat, b612, jost | look | all |
| `textSize` | Names | 70 to 180 percent | 100 | all except headline, pebble |
| `centreText` | Text in the centre | 60 to 160 percent | 100 | all |
| `weight` | Boldness of names | 300 to 800 | 400 (detent 500, fan 600, ferro 500, rose 500, departures 600, riot 800, umbra 600, mobile 600) | all except headline, pebble |
| `capitals` | Names in capitals | true, false | false | all |
| `details` | Say what an item does | true, false | true | all except fan |
| `idle` | Centre at rest | time, date, nothing | time | headline, departures |
| `opacity` | Solidity | 30 to 100 percent | 100 | all |
| `shadow` | Shadow | 0 to 250 percent | 100 | all |
| `speed` | Animation speed | 40 to 250 percent | 100 | all |
| `line` | Highlight line | 0 to 300 percent | 100 | all except detent, pebble, departures, quest, astrolabe |
| `lamps` | Lamps around the edge | true, false | true | detent, departures, patch |
| `ticks` | Marks on the dial | true, false | true | detent, astrolabe |
| `pull` | Pull towards the pointer | 0 to 180 percent | 100 | ferro, mobile |
| `shine` | Shine | 0 to 100 percent | 100 | ferro |

### Behaviour and startup

```powershell
{{command}} behavior set --activation click
{{command}} behavior set --activation hover --dwell-ms 200
{{command}} behavior set --warp-cursor false
{{command}} behavior set --move-ring true
{{command}} behavior set --save-memory true
{{command}} behavior set --server-lights true
{{command}} startup on
```

`--dwell-ms` (0 to 1000, default 300) is how long the pointer must rest on a slice. Folders open after 180 ms at most, and
a quick pass over an item doesn't count as resting.

When a folder opens, the ring stays where it is and the pointer goes back to its middle (`--warp-cursor`, on by default).
With `--move-ring true` it is the other way round: the pointer stays and the ring moves to it.

**Memory.** The app keeps the ring ready, so it opens instantly. That takes about 70 MB, and more while Settings is open. With
`--save-memory true` (or **Save memory when I don't use the ring** in Settings > Behaviour) it closes the ring's window after
10 minutes without use and shrinks to about 20 MB. The next opening then takes about half a second; after that it is
instant again.

### Checking and undoing

```powershell
{{command}} validate
{{command}} undo
{{command}} redo
{{command}} backup list
{{command}} backup restore 3
```

`{{command}} validate` finds missing files, missing variables, unknown icons, empty folders, and RDP files that would
overwrite each other's password. `{{command}} undo` goes back one version each time you run it, and `{{command}} redo` goes
forward again. `{{command}} backup list` shows when each version was saved and how many items it had.

### Quoting

| Terminal | Watch out for |
|---|---|
| PowerShell | Put `${NAME}` in **single** quotes. In double quotes PowerShell replaces it itself. |
| PowerShell | Quote colours: `"#4f8cff"`. A bare `#` can start a comment. |
| PowerShell | Quote lists: `--clear "icon,color"`. Without quotes PowerShell splits them at the comma. |
| Git Bash | Single quotes too. Put `MSYS_NO_PATHCONV=1` before the command if a value starts with `/`, or `/admin` becomes a file path. |
| All | A value that starts with `--` needs an equals sign: `--arg=--verbose`. |
| All | Pass JSON through a file or a pipe (`-`), not as an argument. |
| Windows PowerShell | Piped text can lose accents and emoji. Save JSON that contains them as a UTF-8 file and pass the file. |

## 6. Remote desktop

An `.rdp` file holds the computer, the user name and the display settings of one connection. To make one, press Start,
type **mstsc**, choose **Show Options**, fill in **Computer** and **User name**, and use **Save As**. Then add it:

```powershell
{{command}} add item --label "Server 1" --file C:\rdp\server1.rdp --icon Server
```

If the server doesn't use the standard port 3389, put the port after the name: `server1:3390`.

Useful extra arguments: `--arg /admin` (administrative session), `--arg /multimon` (all monitors), `--arg /f`
(full screen).

### Several accounts on the same computer

**The problem.** You have two or more `.rdp` files for the same server, say one for the administrator and one for a
normal user. You save the password in each, but every file signs in with the login you saved last.

**Why.** The password is not in the `.rdp` file. Windows keeps it in Credential Manager under the *computer name*,
and allows one per name:

```
admin.rdp  -> 192.168.1.50 -\
                             >- one saved login for "192.168.1.50": the last one wins
anna.rdp   -> 192.168.1.50 -/
```

The port doesn't help, because Windows leaves it out: `192.168.1.50:3390` and `192.168.1.50:3391` share a login too.

**The solution.** Give the same IP address a different name for each account:

```
admin.rdp  -> office-admin -> Administrator's password -\
                                                         >- 192.168.1.50
anna.rdp   -> office-anna  -> Anna's password ----------/
```

The names come from the *hosts file*, a small list on your PC that says which IP address a name stands for. Nothing
changes on the server.

**Step 1: add the names.** Press Start, type **Notepad**, right-click it and choose **Run as administrator**. Open
`C:\Windows\System32\drivers\etc\hosts` (choose **All files** to see it) and add one line per account:

```
192.168.1.50 office-admin
192.168.1.50 office-anna
```

- The IP comes first, then a space, then the name. No port and no `http://`.
- Use letters, digits and hyphens. Invent names that aren't real computers or websites, because your entry wins over
  the real one.

Or run this in PowerShell **as administrator**:

```powershell
Add-Content "$env:windir\System32\drivers\etc\hosts" "`r`n192.168.1.50 office-admin`r`n192.168.1.50 office-anna"
```

Check it with `ping office-admin`. It should show your IP address. A "Request timed out" is fine, since many servers
don't answer pings.

**Step 2: use one name per file.** Right-click each `.rdp` file, choose **Edit**, and change two fields:

| File | Computer | User name |
|---|---|---|
| `admin.rdp` | `office-admin:3390` | `Administrator` |
| `anna.rdp` | `office-anna:3390` | `anna` |

This is where the port goes. Leave it out if the server uses 3389. If the server rejects the user name, write it as
`SERVERNAME\anna`, or `DOMAIN\anna` for a domain account.

In a text editor the same lines are:

```
full address:s:office-admin:3390
username:s:Administrator
```

**Step 3: remove the old shared login.**

```powershell
cmdkey /delete:TERMSRV/192.168.1.50
```

Any other file that still uses the plain IP address will ask for its password again.

**Step 4: add both to the menu.**

```powershell
{{command}} add folder --label "Office" --id office --icon Building
{{command}} add item --parent office --label "Admin" --file C:\rdp\admin.rdp --icon ShieldCheck
{{command}} add item --parent office --label "Anna" --file C:\rdp\anna.rdp --icon User
```

If the files were already in your menu and you edited them in place, there is nothing to do.

**Step 5: save each password once.** Open each item, type its password and tick **Remember me**. From then on each
one signs in with its own account.

**Check the result.** `{{command}} validate` warns about RDP files that still share an address. This lists the saved logins:

```powershell
cmdkey /list | Select-String TERMSRV -Context 0,3
```

**Good to know**

- You may see a certificate warning the first time, because the server doesn't know its new name. Check that it is
  your server before accepting.
- If the server's IP address changes, update the hosts file. The `.rdp` files stay as they are.
- The hosts file belongs to one PC. On another PC, add the same lines there.
- An edition of Windows without Remote Desktop Services allows only one person at a time, so signing in as Anna can
  disconnect the administrator. Separate logins don't change that.

### Is the server on?

With `{{command}} behavior set --server-lights true` (or **Show whether the server answers** in Settings > Behaviour) every
remote desktop in the ring has a light:

| Light | Means |
|---|---|
| Green | The server answers |
| Yellow | It answers, but some packets got lost on the way |
| Red | No answer. Choosing it says so first; choose it again to try anyway |
| Grey | Still checking |

The check is one connection to the remote desktop port and, if that works, four pings. A server that gives no answer gets
a second try and no pings. Nobody is signed in. Only servers whose lights you can see are checked, four at a time at most,
and only opening the ring starts a check. After a check a server is left alone for 5 minutes if it was green and for 1
minute otherwise, however often you open the ring. It is off until you switch it on, because some company
networks don't welcome such checks. A server that never answers pings but accepts the connection is green. Behind a VPN, a
server is red until you are connected. Connections through a remote desktop gateway have no light, because only Remote
Desktop itself gets through there.

## 7. Variables and secrets

Write `${NAME}` anywhere in a path, address, command or argument and the app fills in the value when you use the item.
That keeps private details out of `config.json`, and lets you change a folder in one place.

```powershell
{{command}} env set RDP_DIR C:\Users\me\rdp
{{command}} add item --label "Server 1" --file '${RDP_DIR}\server1.rdp'
{{command}} env list
```

Values are looked up in this order:

1. `.env` in the config folder, which `{{command}} env` edits
2. `.env` in the folder the app was started from (when you run it from the project)
3. Windows environment variables, such as `${USERPROFILE}`

If a value is missing, the item shows an error and starts nothing. For a real dollar sign write `$$`.

`{{command}} env list` shows names but never values. To keep a value out of your terminal history, pipe it in:

```powershell
Read-Host "Value" | {{command}} env set API_TOKEN --stdin
```

`.env` is an ordinary text file, so anyone who can read your files can read it. Don't put remote desktop passwords
there; let Windows remember them, as described above.

## 8. Files and backups

`{{command}} config path` prints the exact locations.

| What | Where |
|---|---|
| Configuration | `%APPDATA%\{{name}}\config.json` |
| Variables | `.env` in the same folder |
| Pictures you picked | `images` in the same folder |
| Backups | `Documents\{{name}}\config-backups` |

The newest 100 versions of `config.json` are kept. If the file disappears, the app restores the newest backup by
itself. `.env` and pictures are not backed up.

Set the environment variable `{{variable}}` to use another folder. Backups then go in a `backups` folder inside it.

**Moving to another PC:** copy the config folder, then run `{{command}} validate` there to find paths that don't exist.

## 9. config.json reference

You rarely need this, because `{{command}}` and the Settings window write the file for you. If you do edit it by hand, run
`{{command}} config reload` afterwards to check it and load it into the app.

```json
{
  "version": 1,
  "trigger": { "type": "keyboard", "shortcut": "Ctrl+Shift+Z", "mode": "press" },
  "behavior": { "activation": "hover", "dwellMs": 300, "warpCursor": true, "moveRing": false },
  "theme": { "look": "quiet", "scale": 1 },
  "menu": [
    {
      "id": "work", "label": "Work", "icon": "Briefcase",
      "children": [
        { "id": "server", "label": "Server", "icon": "Server",
          "action": { "type": "rdp", "file": "${RDP_DIR}\\server.rdp", "args": ["/admin"] } }
      ]
    },
    { "id": "web", "label": "GitHub", "icon": "Globe", "action": { "type": "url", "url": "https://github.com" } }
  ]
}
```

Backslashes are doubled in JSON.

**Top level**

| Key | Required | Meaning |
|---|---|---|
| `trigger` | yes | One trigger, or a list of them |
| `menu` | yes | The items of the first ring |
| `behavior`, `theme`, `version` | no | See below |

**Trigger**

| Key | Values |
|---|---|
| `type` | `keyboard` or `mouse` |
| `shortcut` | for `keyboard`, such as `"Ctrl+Shift+Z"` |
| `button` | for `mouse`: `left`, `right`, `middle`, `back`, `forward` |
| `mode` | `press` (default) or `hold` |
| `holdMs` | milliseconds, default 350 |

**Item**

| Key | Meaning |
|---|---|
| `id` | Required and unique in the whole menu |
| `label`, `icon`, `image`, `color`, `display` | How it looks, all optional |
| `children` | A list of items; makes it a folder |
| `programs` | For a folder: the ring opens in it while one of these is in front, such as `["excel.exe"]` |
| `onlyThere` | `true` hides that folder in all other programs |
| `action` | What it does, if it isn't a folder |

**Action**

| `type` | Required | Optional |
|---|---|---|
| `rdp` | `file` | `args` |
| `open` | `path` | |
| `url` | `url` | |
| `run`, a program | `command` | `args`, `cwd`, `hidden` |
| `run`, in a terminal | `command`, `"terminal": true` | `shell`, `keepOpen`, `cwd` |
| `several` | `steps`: a list of `{ "label", "action" }`; each action is `rdp`, `open`, `url` or `run` | |
| `keys` | `keys` | |
| `paste` | `text`, `images`, or both | |
| `settings`, `close-stuck` | | |

**Behaviour:** `activation` (`hover` or `click`), `dwellMs`, `warpCursor`, `moveRing`, `checkForUpdates`, `saveMemory`, `serverLights`
(the last five are `true` or `false`).

**Theme:** `look`, `settingsLook` (leave it out to follow the ring), `mode`, `scale` (1 is 100 percent), `animation`, and `custom`:
what you changed about each look, such as `"custom": { "quiet": { "corner": 14, "ring": "#203040" } }`. The options are in
[Customizing a ring](#customizing-a-ring).

Keys the app doesn't know are ignored and kept.

## 10. Troubleshooting

**The shortcut does nothing.** Run `{{command}} app status`. If the app isn't running, use `{{command}} app start`. If it only fails
over one particular program, that program probably runs as administrator, and Windows hides its key presses from normal
apps. Running {{name}} as administrator solves that; you then need an administrator terminal for `{{command}}` too.

**`{{command}}` says the app is running but not reachable.** The running app is an older version, uses another config folder,
or was started as administrator. Changes are still saved. Right-click the tray icon and choose Hard refresh (restart)
to load them, or quit it and start the current version.

**An item shows an error.** The reason appears next to the ring. `{{command}} validate` lists missing files and variables.

**An icon is missing.** The name is probably wrong; search with `{{command}} icons <word>`. If there is an image or icon but
you only see text, check `display` with `{{command}} show <id>`.

**The configuration can't be used.** The app falls back to the starter menu and leaves your file alone. See the reason
with `{{command}} validate`, then use `{{command}} backup list` and `{{command}} backup restore <number>`, or correct the file and run
`{{command}} config reload`.

**Every RDP file signs in as the same user.** See
[Several accounts on the same computer](#several-accounts-on-the-same-computer).

**I deleted something by accident.** `{{command}} undo`.
