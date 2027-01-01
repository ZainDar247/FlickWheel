# The name and the icon

This folder is the only place they are set.

- **Name:** `name` in `brand.json`. Add the one it had to `former.names`.
- **Command:** `command` in `brand.json`. Add the one it had to `former.commands`. It must differ from the name by more
  than capitals: both become an .exe in the same folder.
- **Icon:** replace `icon.svg` (square).

Then:

```powershell
npm run brand       # makes the .ico and .png, README.md and everything in docs/
npm run howto       # films the guide videos again, because they show the name (about 10 minutes)
npm run installer   # builds the installer, to attach to the GitHub release
```

Everything on a PC follows the name: the settings folder in `%APPDATA%`, the backups in Documents, the registry entries,
the program's folder and the environment variable. `former` is how an update finds what is there under a former name and
moves it (app/Launcher.Core/Former.cs, installer/setup.iss). Take something out of it only when nobody can have
that version any more: their menu would seem to be gone.

`repository` is the address on GitHub. Installed copies accept any repository of the same owner. After renaming one, never
create another with its old name: GitHub forwards the old address, which installed copies still ask for updates.

Texts elsewhere use `{{name}}`, `{{command}}`, `{{installer}}`, `{{variable}}` and `{{repository}}`. README.md and docs/*.md
are made from `docs/src` and `src/howto/guides.json`: change them there. The code itself is called `Launcher.*`, so that it
never has to be renamed.
