# How-to guides

Short guides with a video for the things people do most. In the app they are behind the **?** of every Settings page,
and `flick howto` shows them in a terminal. For everything else see the [complete guide](GUIDE.md).

<!-- Made from src/howto/guides.json by `npm run brand`. Change the texts there. -->

**Menu:** [Add a program, file or folder](#add-a-program-file-or-folder) · [Add a website](#add-a-website) · [Group things in a folder](#group-things-in-a-folder) · [Rearrange, copy and delete](#rearrange-copy-and-delete) · [Add a remote desktop](#add-a-remote-desktop) · [Use several accounts on one computer](#use-several-accounts-on-one-computer) · [Run a command in a terminal](#run-a-command-in-a-terminal) · [Change the icon, picture or colour](#change-the-icon-picture-or-colour)

**Trigger:** [Open the ring and choose something](#open-the-ring-and-choose-something) · [Change the shortcut, or use a mouse button](#change-the-shortcut-or-use-a-mouse-button)

**Appearance:** [Change how the ring looks](#change-how-the-ring-looks) · [Make the ring your own](#make-the-ring-your-own) · [Change how the Settings window looks](#change-how-the-settings-window-looks)

**Behaviour:** [Choose by resting or clicking](#choose-by-resting-or-clicking) · [Start with Windows and stay up to date](#start-with-windows-and-stay-up-to-date)

**Advanced:** [Undo a change or restore an older menu](#undo-a-change-or-restore-an-older-menu) · [Set it up by command, or let an AI do it](#set-it-up-by-command-or-let-an-ai-do-it)

## Open the ring and choose something

The basics: open the ring, pick an item, go into a folder and back.

[![Watch: Open the ring and choose something](../public/howto/first-steps.jpg)](../public/howto/first-steps.webm)

1. Press Ctrl+Shift+Z anywhere. The ring opens around the pointer.
2. Move towards an item. The middle tells you what it does.
3. Rest on a folder, or click it, and its contents open.
4. Click the middle to go back.
5. Rest on an item, or click it, and it opens. Or type part of its name and press Enter. Esc closes the ring without choosing.

With the command line:

```powershell
flick app menu
```

## Add a program, file or folder

Put anything that is on your PC in the ring.

[![Watch: Add a program, file or folder](../public/howto/add-app.jpg)](../public/howto/add-app.webm)

1. In Menu, press Item.
2. Give it a name.
3. Keep “File, folder or app”, then press Apps and choose the program; it brings its own icon. For a file press Browse, and for a folder paste its path.
4. Press Save. It is in the ring at once.

With the command line:

```powershell
flick add item --label "Projects" --path C:\Projects --icon Folder
```

## Add a website

Open a page in your browser straight from the ring.

[![Watch: Add a website](../public/howto/add-website.jpg)](../public/howto/add-website.webm)

1. In Menu, press Item and give it a name.
2. Choose Website.
3. Type or paste the address, including https://.
4. Press Save.

With the command line:

```powershell
flick add item --label "GitHub" --url https://github.com --icon Globe
```

## Group things in a folder

A folder opens a ring of its own, so the first ring stays short.

[![Watch: Group things in a folder](../public/howto/make-folder.jpg)](../public/howto/make-folder.webm)

1. In Menu, press Folder and give it a name.
2. Press and hold an item, drag it onto the folder and let go.
3. Anything you add while the folder is selected goes inside it too.
4. Press Save.

With the command line:

```powershell
flick add folder --label "Work" --id work --icon Briefcase
flick move github --into work
```

## Rearrange, copy and delete

Put the things you use most where your hand goes first.

[![Watch: Rearrange, copy and delete](../public/howto/arrange.jpg)](../public/howto/arrange.webm)

1. Press and hold an item, then drag it between two others.
2. Or select it and press Earlier or Later.
3. Duplicate makes a second one to change.
4. Delete removes it. Undo brings it back.
5. Press Save.

With the command line:

```powershell
flick move github --up
flick duplicate github
flick remove github
```

## Add a remote desktop

Connect to a computer with one move.

[![Watch: Add a remote desktop](../public/howto/remote-desktop.jpg)](../public/howto/remote-desktop.webm)

1. You need an .rdp file. To make one, press Start, type mstsc, fill in the computer and user name under Show Options, and choose Save As.
2. In Menu, press Item and give it a name.
3. Choose Remote desktop, press Browse and pick the .rdp file.
4. Press Save. The first time you connect, type the password and tick Remember me.

With the command line:

```powershell
flick add item --label "Server 1" --file C:\rdp\server1.rdp --icon Server
```

## Use several accounts on one computer

When every RDP file signs in as the same user: Windows keeps one password per computer name, so give each account its own name.

[![Watch: Use several accounts on one computer](../public/howto/rdp-accounts.jpg)](../public/howto/rdp-accounts.webm)

1. Open Notepad as administrator and open C:\Windows\System32\drivers\etc\hosts.
2. Add one line per account: the same address, each with a name you make up. Save the file.
3. Edit each .rdp file and put its own name in Computer. A port goes here too, as in office-admin:3390.
4. Add each file to the menu as a remote desktop.
5. Open each one once, type its password and tick Remember me. Now they stay apart.

With the command line:

```powershell
flick add item --label "Admin" --file C:\rdp\admin.rdp --icon ShieldCheck
flick add item --label "Anna" --file C:\rdp\anna.rdp --icon User
flick validate
```

More about this: [the complete guide](GUIDE.md#several-accounts-on-the-same-computer).

## Run a command in a terminal

Start a dev server or a script in the right folder.

[![Watch: Run a command in a terminal](../public/howto/run-command.jpg)](../public/howto/run-command.webm)

1. In Menu, press Item and give it a name.
2. Choose Program or command, then Terminal command.
3. Type the command as you would in the terminal.
4. Fill in the folder it should start in.
5. Press Save.

With the command line:

```powershell
flick add item --label "Dev server" --command "npm run dev" --terminal true --cwd C:\Projects\shop
```

## Change the icon, picture or colour

Make items easy to tell apart.

[![Watch: Change the icon, picture or colour](../public/howto/icons.jpg)](../public/howto/icons.webm)

1. In Menu, select the item.
2. Next to Icon, press Browse and search by word. An emoji works too.
3. Open Picture, colour and id to use a picture instead, such as a logo.
4. Slice colour, just below it, gives the item its own colour.
5. Press Save.

With the command line:

```powershell
flick icons server
flick set github --icon Code --color "#8250df"
```

## Change the shortcut, or use a mouse button

Open the ring with the keys or the button you like.

[![Watch: Change the shortcut, or use a mouse button](../public/howto/shortcut.jpg)](../public/howto/shortcut.webm)

1. Go to Trigger.
2. Press Record, then press the new keys together.
3. To use the mouse as well, press Mouse button. The wheel button is a good choice.
4. Press Save. The new shortcut works everywhere.

With the command line:

```powershell
flick trigger set 1 --key "Ctrl+Alt+Space"
flick trigger add --mouse middle
```

## Change how the ring looks

Fourteen looks, light or dark, in the size you like.

[![Watch: Change how the ring looks](../public/howto/looks.jpg)](../public/howto/looks.webm)

1. Go to Appearance. The looks are on the left.
2. Click one and try it in the preview.
3. Choose light or dark.
4. Drag Overall size until it suits you.
5. Press Save.

With the command line:

```powershell
flick theme looks
flick theme detent
flick theme set --mode dark --scale 90
```

## Make the ring your own

Colours, sizes, text and effects, separately for every look.

[![Watch: Make the ring your own](../public/howto/customize.jpg)](../public/howto/customize.webm)

1. Go to Appearance and find Customize, below the size.
2. The round buttons set all colours at once. You can change each of them below.
3. Open Size and shape, and move a slider. The preview shows it right away.
4. The small arrow next to an option undoes it. Reset undoes everything.
5. Press Save.

With the command line:

```powershell
flick theme options
flick theme colours ocean
flick theme customize corner 14 iconSize 120
flick theme reset
```

More about this: [the complete guide](GUIDE.md#customizing-a-ring).

## Change how the Settings window looks

Settings follows the look of the ring, or gets one of its own.

[![Watch: Change how the Settings window looks](../public/howto/settings-look.jpg)](../public/howto/settings-look.webm)

1. Go to Appearance and find Settings window, below the looks.
2. Pick a design. Only this window changes.
3. Same as the ring makes them match again.
4. Press Save.

With the command line:

```powershell
flick theme set --settings-look fan
flick theme set --settings-look same
```

## Choose by resting or clicking

Decide how the ring reacts to your pointer.

[![Watch: Choose by resting or clicking](../public/howto/behaviour.jpg)](../public/howto/behaviour.webm)

1. Go to Behaviour.
2. With Mouse hover, resting on an item opens it. With Mouse click, only a click does.
3. If items open too soon, make the hover time longer.
4. Under Opening a folder, the second switch lets the ring follow your pointer into folders. It normally stays where it is.
5. Press Save.

With the command line:

```powershell
flick behavior set --activation click
flick behavior set --dwell-ms 400
flick behavior set --move-ring true
```

## Undo a change or restore an older menu

Nothing is lost: every saved version is kept.

[![Watch: Undo a change or restore an older menu](../public/howto/undo.jpg)](../public/howto/undo.webm)

1. Undo takes back your last change. Ctrl+Z does the same.
2. Revert drops everything you haven't saved.
3. To go back further, open a terminal and type flick undo, once for each saved version.
4. flick backup list shows older versions, and flick backup restore brings one back.

With the command line:

```powershell
flick undo
flick backup list
flick backup restore 3
```

## Set it up by command, or let an AI do it

Everything in this window can also be done with the flick command.

[![Watch: Set it up by command, or let an AI do it](../public/howto/command-line.jpg)](../public/howto/command-line.webm)

1. Open a terminal and type flick list to see your menu.
2. flick add item puts something in the ring, without a Save button.
3. flick help explains every command.
4. Using an AI assistant? Tell it to run flick docs ai first. Then just say what you want.

With the command line:

```powershell
flick list
flick add item --label "Notes" --command notepad.exe
flick help
flick docs ai
```

## Start with Windows and stay up to date

Have the ring ready when you sign in, and get new versions with one click.

[![Watch: Start with Windows and stay up to date](../public/howto/startup-updates.jpg)](../public/howto/startup-updates.webm)

1. Go to Behaviour.
2. Turn on Start FlickWheel when I sign in to Windows. This one needs no Save.
3. Under Updates, Check now looks for a new version.
4. When there is one, a bar with an Update button appears at the top. Your menu is kept.

With the command line:

```powershell
flick startup on
flick update
flick update install
```
