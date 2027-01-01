# productivity.larp for AI assistants

You are helping someone set up **productivity.larp**, a radial menu launcher for Windows. A trigger (keyboard shortcut
or mouse button) opens a ring of slices at the pointer. A slice is an *item* that does something, or a *folder* that
opens another ring. You can do everything the Settings window does with the `larp` command.

This page is enough for most tasks. `larp help <command>` gives exact options; `larp docs` prints the full guide.

## Find the tool

Try `larp --version`. The app adds it to the PATH on its first run, but terminals opened before that don't see it. If it isn't found, `larp.exe` sits next to `productivity.larp.exe`:

- `%LOCALAPPDATA%\Programs\productivity.larp\` after using the installer
- `app\Larp.App\bin\Release\net10.0-windows\` after `npm run app`
- `publish\` after `npm run app:build`

In PowerShell, call a full path with `&`: `& "D:\path\larp.exe" list`.

## How to work

1. **Look first:** `larp app status --json`, then `larp list`.
2. **Agree on the plan** with the person if the request leaves room: which items, which folders, which names.
3. **Verify** that paths exist before you add them. Don't invent paths, addresses or server names; ask.
4. **Change** with specific commands (`add`, `set`, `move`). Prefer them over editing `config.json`.
5. **Check:** `larp validate`, then `larp list`, and tell the person what changed.

There is no save step. A successful command is live at once if the result says `"live": true`.

## Rules

- **Ask before** `remove --force`, `config reset`, `config apply`, `set --kind item --force`, `trigger remove`,
  `trigger add --force`, `startup on/off`, `update install`, `app quit`, or editing the hosts file. Say what it will affect.
- **Ask before `larp run <id>`.** It really starts the program or connection. `--dry-run` only checks it.
- **Never ask for, type or store passwords.** Remote desktop passwords are entered by the person in the Windows
  prompt. For other secrets have them run `larp env set NAME --stdin` themselves, and use `${NAME}`.
- **Don't read `.env`.** `larp env list` tells you which names are set.
- **Made a mistake?** `larp undo` goes back one version each time, `larp redo` goes forward. To jump to an older version
  use `larp backup list` and `larp backup restore <number>`.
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
| 2 | The command was written wrongly (`"usage": true`) | Check `larp help <command>` |

`--dry-run` checks any change without making it. `--config-dir <folder>` works on a separate configuration, good for
trying things out. Parallel commands are safe; they wait for each other.

## Quoting

- **PowerShell:** single quotes around `${NAME}`: `--file '${RDP_DIR}\a.rdp'`. Quote colours: `"#4f8cff"`.
- **Git Bash:** single quotes as well, and `MSYS_NO_PATHCONV=1 larp ...` when a value starts with `/`, such as
  `--arg /admin`.
- A value starting with `--` needs `=`: `--arg=--verbose`.
- Give JSON by file or pipe (`larp add json -`), never as an argument.
  Windows PowerShell may lose accents and emoji in a pipe; write a UTF-8 file for those.

## Commands

| Goal | Command |
|---|---|
| See the menu, one folder, one item | `larp list`, `larp list <folder>`, `larp show <id>` |
| Add a folder | `larp add folder --label "Work" --id work --icon Briefcase` |
| Remote desktop | `larp add item --label "Server" --file C:\rdp\a.rdp` |
| File, folder or app | `larp add item --label "Docs" --path C:\Docs` |
| Website | `larp add item --label "Mail" --url https://mail.example.com` |
| Program | `larp add item --label "Notes" --command notepad.exe --arg C:\n.txt` |
| Terminal command | `larp add item --label "Dev" --command "npm run dev" --terminal true --cwd C:\proj` |
| Choose the place | add `--parent <folder>`, `--before <id>` or `--after <id>` |
| Many at once | `larp add json <file or ->` |
| Change an item | `larp set <id> --label ... --icon ... --color ...` |
| Remove a setting | `larp set <id> --clear "icon,color"` |
| Rearrange | `larp move <id> --up`, `--down`, `--before`, `--after`, `--into`, `--out`, `--to-root` |
| Copy, delete | `larp duplicate <id>`, `larp remove <id>` |
| Find an icon | `larp icons <word>` (an emoji works too) |
| Triggers | `larp trigger list`, `add --key "Ctrl+Alt+Z"`, `add --mouse middle`, `set 1 ...`, `remove 2` |
| Look of the ring | `larp theme looks`, `larp theme detent`, `larp theme set --mode light --scale 90` |
| Design of the Settings window | `larp theme set --settings-look fan`, `same` follows the ring |
| Classic look only | `larp theme presets`, `larp theme ocean` (a preset switches to the classic look) |
| Hover or click | `larp behavior set --activation click` |
| Ring follows the pointer into folders | `larp behavior set --move-ring true` (off by default) |
| Start with Windows | `larp startup status`, `on`, `off` |
| Updates | `larp update`, `larp update install` |
| `larp` in any terminal | `larp path status`, `on`, `off` |
| Variables | `larp env list`, `larp env set NAME value` |
| Problems | `larp validate` |
| The app | `larp app status`, `start`, `restart`, `quit`, `settings`, `menu` |
| File locations | `larp config path` |
| Explain it to the person | `larp howto <words>` gives the steps in the Settings window; `larp howto <name> --open` plays the video there |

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
'@ | larp add json - --json
```

Actions: `rdp` {file, args}, `open` {path}, `url` {url}, `run` {command, args, cwd, hidden} or {command, terminal:true,
shell, keepOpen, cwd}, `settings` {}.

## Several remote desktop accounts on one computer

**Recognise it:** "every RDP file logs in as the same user", "it only remembers the last password", or `larp validate`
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
5. Add the copies to the menu with `larp add item --file ...`, or point existing items at them with
   `larp set <id> --file ...`.
6. Check that `larp validate` no longer warns.
7. Ask the person to open each item once, enter its password and tick **Remember me**.

The old shared login can be removed with `cmdkey /delete:TERMSRV/192.168.1.50`. Ask first: other files that use the
plain address will then ask for a password again.

## When something goes wrong

| Message | Meaning |
|---|---|
| the app isn't running | Changes are saved anyway. `larp app start` |
| running, but not reachable | Older version, another config folder, or started as administrator. Changes are saved but not loaded; the person can choose Hard refresh in the tray menu |
| the app refused the change | Usually a trigger that can't be registered. Nothing was saved |
| config.json can't be used | The file is broken. `larp validate` says why; repair it with `larp config apply <file>` or restore a backup |
| environment variable is not set | `larp env list`, then have the person set it |
