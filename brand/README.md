# The name and the icon

This folder is the only place they are set.

- **Name:** `name` in `brand.json`. Move the old one into `former.names`.
- **Command:** `command` in `brand.json`. Move the old one into `former.commands`. It must differ from the name by more
  than capitals: both become an .exe in the same folder.
- **Icon:** replace `icon.svg` (square).

Then:

```powershell
npm run brand       # makes the .ico and .png, README.md and everything in docs/
npm run howto       # films the guide videos again, because they show the name (about 10 minutes)
npm run installer   # builds the installer
```

Attach both installers that it names to the GitHub release: copies older than 0.3.0 only look for
`productivity.larp-setup.exe`. Newer ones take any name.

`former` keeps the old commands working and carries over "Start with Windows" and the shortcuts.

`repository` is the address on GitHub. Copies from 0.3.0 on accept any repository of the same owner. The project was called
`Productivity-Larp` until 0.3.0 was out; GitHub forwards that address, which 0.3.0 still asks for updates. So never
create another repository with the old name: that ends the forwarding.

Texts elsewhere use `{{name}}`, `{{command}}`, `{{installer}}` and `{{repository}}`. README.md and docs/*.md are made
from `docs/src` and `src/howto/guides.json`: change them there.

What people never see keeps its first name on purpose, so that a new name can't lose anybody's menu: the settings folder
`%APPDATA%\larp.productivity`, the backups in `Documents\productivity.larp`, `LARP_CONFIG_DIR`, the registry entries,
the installer's AppId and the `Larp.*` code.
