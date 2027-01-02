# FlickWheel

https://github.com/user-attachments/assets/f78c2ef8-1faa-487d-94f5-df5dbd354b10

[<img src="docs/download.svg" alt="Download for Windows" width="330">](https://github.com/ZainDar247/FlickWheel/releases/latest/download/FlickWheel-setup.exe)

Free, for Windows 10 and 11. No account and no administrator rights needed.
<sub>The installer isn't signed yet, so Windows may say "Windows protected your PC": choose **More info**, then **Run anyway**.</sub>

**Press a shortcut, and everything you use appears in a ring around your pointer.** Point at what you want, and it opens.
No digging through the Start menu, the desktop or folders in folders.

- **Everything in one place:** apps, files, folders, websites, remote desktops and commands
- **Folders inside the ring,** as many and as deep as you like
- **Fourteen looks,** each with its own colours, sizes, text and effects to change
- **Your menu stays on your PC.** It is an ordinary file, and the last 100 versions you saved can be brought back

**New here?** Install it, press **Ctrl+Shift+Z**, and point. The [short guides with videos](docs/HOWTO.md) show the rest; they are also
behind every **?** in Settings.

## Guides

- **[How-to guides with videos](docs/HOWTO.md)**: the most common tasks, step by step
- **[The complete guide](docs/GUIDE.md)**: everything it does and every command, including
  [several remote desktop accounts on one computer](docs/GUIDE.md#several-accounts-on-the-same-computer)
- **[Guide for AI assistants](docs/AI.md)**: hand this to your AI and let it build your menu

Everything can be set up in the Settings window, or from the command line with `flick`.

## How it behaves

- **Trigger:** keyboard shortcut, or a mouse button — each in *press* or *hold* mode. The trigger is swallowed,
  so the app underneath never receives your `Ctrl+Shift+Z` (or your middle-click).
- **Hover = select.** A slice fires after a short, configurable dwell (default 300 ms). Clicking a slice fires it instantly.
- **The pointer can't leave the menu:** selection depends on the *angle* from the centre, so every direction maps to a slice.
- **Looks:** Quiet (the default), Detent, Headline, Fan, Ferro, Pebble, Rose, Departures, Quest, Riot, Astrolabe, Umbra, Patch or Mobile. Switch any time in Settings > Appearance, and change the colours, sizes, text and effects of each.
- **Layers:** a folder slice opens the next ring and re-centres the cursor. The centre (or `Backspace`) goes back.
- **Close:** click the centre of the first ring, press `Esc`, or let an action finish — the menu closes itself.
- **Flick:** keep the trigger down, move to an item and let go.
- **A ring per program:** a folder can belong to a program; the ring opens in it while that program is in front.
- **Server lights:** each remote desktop can show whether its server answers (off by default).
- **Keyboard:** type to search the whole menu; `←`/`↑` `→`/`↓`/`Tab` move around the ring, `Enter` selects, `Backspace` goes back.
- **No limits:** unlimited items and depth. A crowded ring paginates itself with a "More" slice.
- **Per-slice look:** icon, emoji, image, text, or icon/image + text; optional colour per slice.
- **See-through:** the ring floats over your live desktop, and clicks can't leak through to the apps underneath.

## Stack

| Layer | Choice |
|---|---|
| Backend | **ASP.NET Core MVC** (.NET 10, C#) — controllers = the JSON API + live event stream; Razor views host the UI |
| Windows shell | **C# WinForms** + **WebView2** — tray icon, low-level keyboard/mouse hooks, the overlay and settings windows |
| Frontend | **React 19 + TypeScript + Vite** — the ring is plain SVG |
| Core logic | `Launcher.Core` — config model, `${ENV}` expansion, action runner, shortcut parser, trigger state machine (no Windows APIs) |

```
React UI (WebView2) ──HTTP + SSE──▶ ASP.NET Core MVC (Kestrel, 127.0.0.1) ──▶ Launcher.Core
                                              ▲
                          Windows shell (hooks, windows, tray) implements IDesktop
```

### Security of the local server

The MVC backend can launch programs, so it is locked down: it listens on **127.0.0.1 only**, on a **random port**;
every request except the static bundle needs a **secret token generated at each launch** (only the app's own
windows know it); a **Host-header check** blocks DNS-rebinding from web pages. The UI never sends commands — it only
says *which menu item id* was chosen, and the server looks the action up in its own copy of the config.

## Install it

**[Download the installer](https://github.com/ZainDar247/FlickWheel/releases/latest/download/FlickWheel-setup.exe)**, run it and follow the wizard. It installs for your Windows account only, needs no
administrator rights, and brings everything the app needs. If the PC has no WebView2 Runtime (current Windows has it),
the app gets it from Microsoft the first time it starts. Uninstall it from Windows Settings > Apps.

The installer isn't signed, so Windows may say "Windows protected your PC": choose **More info**, then **Run anyway**.

## Run it from the source code

Double-click `start.cmd`. It installs the .NET 10 SDK and Node.js with winget if they are missing (Windows may ask for
your permission; by running it you accept their licences), then builds and starts the app. Or do it yourself with the
[.NET 10 SDK](https://dotnet.microsoft.com/download) and [Node 20+](https://nodejs.org):

```powershell
npm install
copy .env.example .env      # then edit it — .env is git-ignored
npm run app                 # builds the UI, then runs the app (tray icon appears)
npm run app:build           # publishes to ./publish
npm run installer           # builds dist/FlickWheel-setup.exe
```

`npm run installer` needs [Inno Setup](https://jrsoftware.org/isinfo.php) (`winget install JRSoftware.InnoSetup`). The
version comes from `package.json`: raise it for each release. Running a newer installer updates the app and keeps the menu.
Installed copies offer the newest [release](https://github.com/ZainDar247/FlickWheel/releases) by themselves. To publish one, make a
release tagged `v` plus the version (`v0.2.0`) with `FlickWheel-setup.exe` from `dist` attached. To change the app's name, command or icon, see [brand/README.md](brand/README.md).
For a silent install use `/VERYSILENT`, with `/DIR="folder"` and `/TASKS="desktopicon,startup"` if you want them.

On first launch two pages make a ring from the apps, websites and remote desktops of that PC, in folders of your own; skipping them gives a
small starter menu. Nobody who already has a menu sees them. The app then lives in the tray.
If the foreground window is an *elevated* (run-as-administrator) program, Windows doesn't let a normal app's hooks
see its keys — run FlickWheel as administrator if you need the trigger to work over those.

### Command line

`flick.exe` is built into the same folder as the app and can do everything the Settings window and tray menu can.
The app adds that folder to your PATH the first time it runs, so open a new terminal and type:

```powershell
flick list
flick add item --label "Projects" --path C:\Projects --icon Folder
flick theme detent
flick help
```

It hands changes to the running app over a named pipe that only your own Windows account can open, so they are live at
once. Without a running app it edits `config.json` directly.

### Your files

| What | Where |
|---|---|
| Config | `%APPDATA%\FlickWheel\config.json` (override the folder with `FLICKWHEEL_CONFIG_DIR`) |
| Secrets | `.env` in that folder, or `./.env` when running from the repo, or real environment variables |

Use secrets in the config as `${NAME}`, e.g. `"file": "${RDP_DIR}\\admin\\server1.rdp"`. A missing variable
aborts the action with a clear error instead of launching something half-formed.
`.env`, `node_modules`, build output and `*.rdp` files are in `.gitignore` — never commit them.

## Action types

```jsonc
{ "type": "rdp",      "file": "${RDP_DIR}\\admin\\server1.rdp", "args": ["/admin"] }  // mstsc.exe <file>
{ "type": "open",     "path": "${USERPROFILE}\\Downloads" }                          // default handler
{ "type": "run",      "command": "wt.exe", "args": [], "cwd": "...", "hidden": false }
{ "type": "url",      "url": "https://github.com" }
{ "type": "several",  "steps": [{ "label": "Mail", "action": { "type": "url", "url": "https://mail.example.com" } }] }
{ "type": "keys",     "keys": "Ctrl+Shift+N" }                                       // pressed in the program you came from
{ "type": "paste",    "text": "Kind regards", "images": ["images/logo.png"] }         // pasted there; not for passwords
{ "type": "settings" }
{ "type": "close-stuck" }                                                            // asks before it ends a frozen program
```

A node with `children` is a sub-menu; a node with an `action` runs it. See [`config.example.json`](config.example.json); new users start with
[`config.starter.json`](config.starter.json).

## Develop & test

```bash
npm test                         # vitest: looks and their options, tree editing, guides
dotnet test app/Launcher.sln         # config, env, actions, shortcuts, trigger machine, store + the MVC API & security, the CLI
npm run dev                      # UI alone in a browser, mock backend: http://localhost:1420/?view=overlay
npm run build && dotnet run --project app/Launcher.DevHost   # REAL MVC backend + fake desktop, on any OS
```

`Launcher.DevHost` runs the actual MVC backend with a fake desktop, so the full stack (React → HTTP/SSE → controllers →
core) can be developed and tested on Linux/macOS. Only the Windows shell (hooks, windows, tray) needs Windows to run;
it compiles anywhere (`EnableWindowsTargeting`).

## Layout

```
src/                    React UI  (overlay/ = the ring, settings/ = the editor, lib/ = pure logic)
app/Launcher.Core/          config, env expansion, actions, shortcut + trigger logic   (net10.0)
app/Launcher.Web/           ASP.NET Core MVC: controllers, Razor views, SSE, security   (net10.0)
app/Launcher.Cli/           flick.exe, the command line                                 (net10.0)
app/Launcher.App/           Windows shell: hooks, overlay, settings, tray               (net10.0-windows)
app/Launcher.DevHost/       MVC backend + fake desktop for dev/tests on any OS
app/Launcher.Tests/         xUnit
installer/              the setup wizard (Inno Setup)
docs/                   GUIDE.md (people), AI.md (AI assistants), both built into flick.exe (`flick docs`); HOWTO.md (guides with videos)
src/howto/              the how-to guides (texts, page, when each step starts); videos are in public/howto
scripts/howto/          records those videos from the real UI: npm run howto
src/looks/              the looks of the ring: one engine, one file per look
brand/                  the name, the command and the icon: the one place to change them (npm run brand)
docs/src/               the texts README.md and docs/ are made from
assets/                 app icon (made from brand/icon.svg), icon names for the CLI (npm run icons)
config.example.json  config.starter.json  .env.example
```

## Licence

Copyright (C) 2026-2027 ZainDar247

FlickWheel is free software. You may use, study, change and share it under the terms of the
[GNU General Public License, version 3](LICENSE). Whoever passes on a changed version has to share its source code under the
same licence. It comes without any warranty.

The software of others inside it keeps its own licence: those texts are in `THIRD-PARTY-NOTICES.txt` and
`FONT-LICENSES.txt` next to the installed app.

<!-- Made from docs/src/README.md by `npm run brand`. Change the text there. -->
