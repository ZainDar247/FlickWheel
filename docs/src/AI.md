# {{name}} for AI assistants

You are helping someone set up **{{name}}**, a radial menu launcher for Windows. A trigger (keyboard shortcut
or mouse button) opens a ring of slices at the pointer. A slice is an *item* that does something, or a *folder* that
opens another ring. You can do everything the Settings window does with the `{{command}}` command.

This page is enough for most tasks. `{{command}} help <command>` gives exact options; `{{command}} docs` prints the full guide.

## Find the tool

Try `{{command}} --version`. The app adds it to the PATH on its first run, but terminals opened before that don't see it.
If it isn't found, `{{command}}.exe` sits next to `{{name}}.exe`:

- `%LOCALAPPDATA%\Programs\{{name}}\` after using the installer
- `app\Launcher.App\bin\Release\net10.0-windows\` after `npm run app`
- `publish\` after `npm run app:build`

In PowerShell, call a full path with `&`: `& "D:\path\{{command}}.exe" list`.

## How to work

1. **Look first:** `{{command}} app status --json`, then `{{command}} list`.
2. **Agree on the plan** with the person if the request leaves room: which items, which folders, which names.
3. **Verify** that paths exist before you add them. Don't invent paths, addresses or server names; ask.
4. **Change** with specific commands (`add`, `set`, `move`). Prefer them over editing `config.json`.
5. **Check:** `{{command}} validate`, then `{{command}} list`, and tell the person what changed.

There is no save step. A successful command is live at once if the result says `"live": true`.

## Rules

- **Ask before** `remove --force`, `config reset`, `config apply`, `set --kind item --force`, `trigger remove`,
  `trigger add --force`, `startup on/off`, `update install`, `app quit`, or editing the hosts file. Say what it will affect.
- **Ask before `{{command}} run <id>`.** It really starts the program or connection. `--dry-run` only checks it.
- **Never ask for, type or store passwords.** Remote desktop passwords are entered by the person in the Windows
  prompt. For other secrets have them run `{{command}} env set NAME --stdin` themselves, and use `${NAME}`.
- **Don't read `.env`.** `{{command}} env list` tells you which names are set.
- **Made a mistake?** `{{command}} undo` goes back one version each time, `{{command}} redo` goes forward. To jump to an older version
  use `{{command}} backup list` and `{{command}} backup restore <number>`.
- If the Settings window is open with unsaved changes, the person sees a notice there. Suggest **Revert** to load
  your version, because **Save** would replace it.

## Output

Add `--json` to any command except `help`, `docs` and `version`:

```json
{ "ok": true, "id": "github", "ids": ["github"], "live": true }
{ "ok": false, "error": "no menu item with id `githb`; ...", "usage": false }
```

| Exit code | Meaning | What to do |
|---|---|---|
| 0 | Done. Read `warnings` if present | Continue |
| 1 | Refused or failed, nothing changed | Read `error`; it usually names the fix |
| 2 | The command was written wrongly (`"usage": true`) | Check `{{command}} help <command>` |

`--dry-run` checks any change without making it. `--config-dir <folder>` works on a separate configuration, good for
trying things out. Parallel commands are safe; they wait for each other.

## Quoting

- **PowerShell:** single quotes around `${NAME}`: `--file '${RDP_DIR}\a.rdp'`. Quote colours: `"#4f8cff"`.
- **Git Bash:** single quotes as well, and `MSYS_NO_PATHCONV=1 {{command}} ...` when a value starts with `/`, such as
  `--arg /admin`.
- A value starting with `--` needs `=`: `--arg=--verbose`.
- Give JSON by file or pipe (`{{command}} add json -`), never as an argument.
  Windows PowerShell may lose accents and emoji in a pipe; write a UTF-8 file for those.

## Commands

| Goal | Command |
|---|---|
| See the menu, one folder, one item | `{{command}} list`, `{{command}} list <folder>`, `{{command}} show <id>` |
| Add a folder | `{{command}} add folder --label "Work" --id work --icon Briefcase` |
| Remote desktop | `{{command}} add item --label "Server" --file C:\rdp\a.rdp` |
| File, folder or app | `{{command}} add item --label "Docs" --path C:\Docs` |
| Website | `{{command}} add item --label "Mail" --url https://mail.example.com` |
| Program | `{{command}} add item --label "Notes" --command notepad.exe --arg C:\n.txt` |
| Installed app | `{{command}} add item --label "Slack" --path 'shell:AppsFolder\<AppID>'` (ids: `Get-StartApps` in PowerShell); it survives updates |
| Open several things | `{{command}} add item --label "Morning" --opens <id>,<id>` (copies of items that exist) |
| Press a shortcut in the program in front | `{{command}} add item --label "Private window" --keys "Ctrl+Shift+N"` |
| Paste text or pictures there | `{{command}} add item --label "Signature" --text "Kind regards" --picture C:\logo.png` (never a password: it is stored readable) |
| A ring for a program | `{{command}} add folder "Excel" --programs "excel.exe" --only-there true`, then add items with `--parent excel` |
| Close a frozen program (asks first) | `{{command}} add item --label "Close stuck program" --type close-stuck --icon OctagonX` |
| Terminal command | `{{command}} add item --label "Dev" --command "npm run dev" --terminal true --cwd C:\proj` |
| Choose the place | add `--parent <folder>`, `--before <id>` or `--after <id>` |
| Many at once | `{{command}} add json <file or ->` |
| Change an item | `{{command}} set <id> --label ... --icon ... --color ...` |
| Remove a setting | `{{command}} set <id> --clear "icon,color"` |
| Rearrange | `{{command}} move <id> --up`, `--down`, `--before`, `--after`, `--into`, `--out`, `--to-root` |
| Copy, delete | `{{command}} duplicate <id>`, `{{command}} remove <id>` |
| Find an icon | `{{command}} icons <word>` (an emoji works too) |
| Triggers | `{{command}} trigger list`, `add --key "Ctrl+Alt+Z"`, `add --mouse middle`, `set 1 ...`, `remove 2` |
| Look of the ring | `{{command}} theme looks`, `{{command}} theme detent`, `{{command}} theme set --mode light --scale 90` |
| Design of the Settings window | `{{command}} theme set --settings-look fan`, `same` follows the ring |
| Anything else about the ring | `{{command}} theme options` lists it, `{{command}} theme customize corner 14 ring "#203040"`, `{{command}} theme colours ocean`, `{{command}} theme reset` |
| Hover or click | `{{command}} behavior set --activation click` |
| Ring follows the pointer into folders | `{{command}} behavior set --move-ring true` (off by default) |
| Use less memory when idle | `{{command}} behavior set --save-memory true` (off by default: the next opening takes about half a second) |
| Light on remote desktops: does the server answer | `{{command}} behavior set --server-lights true` (off by default) |
| Start with Windows | `{{command}} startup status`, `on`, `off` |
| Updates | `{{command}} update`, `{{command}} update install` |
| `{{command}}` in any terminal | `{{command}} path status`, `on`, `off` |
| Variables | `{{command}} env list`, `{{command}} env set NAME value` |
| Problems | `{{command}} validate` |
| The app | `{{command}} app status`, `start`, `restart`, `quit`, `settings`, `menu` |
| File locations | `{{command}} config path` |
| Explain it to the person | `{{command}} howto <words>` gives the steps in the Settings window; `{{command}} howto <name> --open` plays the video there |

## Add several items at once

Ids are optional and are made from the labels. In PowerShell:

```powershell
@'
[
  { "label": "Clients", "icon": "Users", "children": [
      { "label": "Acme", "icon": "Server", "action": { "type": "rdp", "file": "C:\\rdp\\acme.rdp" } },
      { "label": "Portal", "icon": "Globe", "action": { "type": "url", "url": "https://portal.example.com" } }
  ] }
]
'@ | {{command}} add json - --json
```

Actions: `rdp` {file, args}, `open` {path}, `url` {url}, `run` {command, args, cwd, hidden} or {command, terminal:true,
shell, keepOpen, cwd}, `settings` {}.

## Several remote desktop accounts on one computer

**Recognise it:** "every RDP file logs in as the same user", "it only remembers the last password", or `{{command}} validate`
warns that RDP files connect to the same address.

**Cause:** Windows saves one login per computer name, ignores the port, and doesn't store it in the `.rdp` file.

**Fix:** one made-up name per account in the hosts file, all with the same IP.

1. Find the address and port in the existing file: the line `full address:s:192.168.1.50:3390`.
2. Agree on names such as `office-admin` and `office-anna`. They must not be real host names.
3. Add them to `C:\Windows\System32\drivers\etc\hosts`. This needs administrator rights, so ask first and let the
   person approve the Windows prompt, or give them the command:

   ```powershell
   Add-Content "$env:windir\System32\drivers\etc\hosts" "`r`n192.168.1.50 office-admin`r`n192.168.1.50 office-anna"
   ```

4. Give each account its own copy of the `.rdp` file, keeping the originals. Change only these lines and keep the
   file's encoding (usually UTF-16). The port belongs here, not in the hosts file:

   ```
   full address:s:office-admin:3390
   username:s:Administrator
   ```

   A signed file (it has `signature:s:` and `signscope:s:` lines) stops matching its signature once edited; remove
   those two lines from the copy.
5. Add the copies to the menu with `{{command}} add item --file ...`, or point existing items at them with
   `{{command}} set <id> --file ...`.
6. Check that `{{command}} validate` no longer warns.
7. Ask the person to open each item once, enter its password and tick **Remember me**.

The old shared login can be removed with `cmdkey /delete:TERMSRV/192.168.1.50`. Ask first: other files that use the
plain address will then ask for a password again.

## When something goes wrong

| Message | Meaning |
|---|---|
| the app isn't running | Changes are saved anyway. `{{command}} app start` |
| running, but not reachable | Older version, another config folder, or started as administrator. Changes are saved but not loaded; the person can choose Hard refresh in the tray menu |
| the app refused the change | Usually a trigger that can't be registered. Nothing was saved |
| config.json can't be used | The file is broken. `{{command}} validate` says why; repair it with `{{command}} config apply <file>` or restore a backup |
| environment variable is not set | `{{command}} env list`, then have the person set it |
