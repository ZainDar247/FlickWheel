; The installer: a classic setup wizard, for the current user only (no administrator rights).
; Build it with: npm run installer   (scripts/build-installer.mjs passes AppVersion and AppDir, and
; writes build/brand.iss from brand/brand.json: AppName, CommandExe, InstallerName, Repository and the former names)
; Silent use: /SILENT or /VERYSILENT, /DIR="folder", /TASKS="desktopicon,startup", /LOG="file"

#ifndef AppVersion
  #error Build this with: npm run installer
#endif
#include "..\build\brand.iss"
#define AppExe AppName + ".exe"

[Setup]
; never change AppId: it is how a newer installer recognises an installed copy
AppId={{6E0D8C0B-4C53-4B0E-9E6C-6B0F2C1C7A51}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
AppPublisher={#AppName}
AppPublisherURL=https://github.com/{#Repository}
VersionInfoVersion={#AppVersion}
PrivilegesRequired=lowest
MinVersion=10.0
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
DefaultDirName={localappdata}\Programs\{#AppName}
DisableDirPage=no
UsePreviousAppDir=yes
DisableProgramGroupPage=yes
DisableReadyPage=yes
WizardStyle=modern
SetupIconFile=..\assets\icon.ico
UninstallDisplayIcon={app}\{#AppExe}
UninstallDisplayName={#AppName}
OutputDir=..\dist
OutputBaseFilename={#InstallerName}
Compression=lzma2/max
SolidCompression=yes
RestartApplications=no

[Messages]
SelectTasksLabel2=Choose what you want, then click Install.

[Tasks]
Name: desktopicon; Description: "Create a desktop shortcut"
Name: startup; Description: "Start {#AppName} when I sign in to Windows"; Flags: unchecked

[InstallDelete]
; what an older version left under a former name
#emit FormerFiles
Type: filesandordirs; Name: "{app}\wwwroot"

[Files]
Source: "{#AppDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{userprograms}\{#AppName}"; Filename: "{app}\{#AppExe}"
Name: "{userdesktop}\{#AppName}"; Filename: "{app}\{#AppExe}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#CommandExe}"; Parameters: "startup adopt"; Flags: runhidden
Filename: "{app}\{#CommandExe}"; Parameters: "path on"; Flags: runhidden; StatusMsg: "Setting up the {#AppCommand} command..."
Filename: "{app}\{#CommandExe}"; Parameters: "startup on"; Flags: runhidden; Tasks: startup
Filename: "{app}\{#CommandExe}"; Parameters: "startup off"; Flags: runhidden; Check: StartupUnticked
Filename: "{app}\{#AppExe}"; Description: "Start {#AppName} now"; Flags: postinstall nowait skipifsilent; BeforeInstall: QuitAnyCopy
Filename: "{app}\{#AppExe}"; Parameters: "--background --updated"; Flags: nowait; Check: RestartAfterSilentUpdate

[UninstallRun]
Filename: "{app}\{#CommandExe}"; Parameters: "startup off"; Flags: runhidden; RunOnceId: "startup"
Filename: "{app}\{#CommandExe}"; Parameters: "path off"; Flags: runhidden; RunOnceId: "path"

[Code]
const
  { the same names as in app/Launcher.Core: AppPaths.cs, Autostart.cs and CliOnPath.cs }
  RunKey = 'Software\Microsoft\Windows\CurrentVersion\Run';
  AppKey = 'Software\{#AppName}';
  InstanceMutex = 'Local\{#AppName}.instance';

var
  WasRunning, StartupTaskSet: Boolean;
  OldDir: String; { where the app is now, if it moves to a folder with its new name }

{ The folder the installer chose by itself under a former name. A folder that the user chose stays. }
function IsFormerFolder(Dir: String): Boolean;
begin
  Result := {#FormerFolder};
end;

procedure InitializeWizard;
begin
  if not IsFormerFolder(RemoveBackslashUnlessRoot(WizardForm.DirEdit.Text)) then Exit;
  OldDir := RemoveBackslashUnlessRoot(WizardForm.DirEdit.Text);
  WizardForm.DirEdit.Text := ExpandConstant('{localappdata}\Programs\{#AppName}');
end;

{ Windows locks the exe of a running program. }
function IsInUse(Exe: String): Boolean;
var
  F: TFileStream;
begin
  Result := False;
  if not FileExists(Exe) then Exit;
  try
    F := TFileStream.Create(Exe, fmOpenReadWrite or fmShareExclusive);
    F.Free;
  except
    Result := True;
  end;
end;

{ The copy in Dir, and no other. It may still have a former name. }
function IsRunningFrom(Dir: String): Boolean;
begin
  Result := {#AppInUse};
end;

function CommandInUse(Dir: String): Boolean;
begin
  Result := {#CommandInUse};
end;

procedure Quit(Dir: String);
var
  Code: Integer;
begin
  { an older copy has its command under a former name }
  if FileExists(Dir + '\{#CommandExe}') then
    Exec(Dir + '\{#CommandExe}', 'app quit', Dir, SW_HIDE, ewWaitUntilTerminated, Code)
{#QuitFormer};
end;

procedure QuitAnyCopy;
begin
  { e.g. one built from the source code: only one can run, and it should be the one just installed }
  if CheckForMutexes(InstanceMutex) then Quit(ExpandConstant('{app}'));
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  I: Integer;
  From: String;
begin
  Result := '';
  From := ExpandConstant('{app}');
  if (OldDir <> '') and not IsRunningFrom(From) then From := OldDir;
  WasRunning := IsRunningFrom(From);
  if WasRunning then Quit(From);
  { A program that has quit can keep its file locked for a moment, and "update install" on the command line, which started this
    installer, is only just ending: give both time. }
  for I := 1 to 75 do
    if IsRunningFrom(From) or CommandInUse(From) then Sleep(200) else Break;
  if IsRunningFrom(From) then
    Result := '{#AppName} is still running. Right-click its icon near the clock, choose Quit, then try again.';
end;

{ The app has moved: its old folder, which held nothing but the program, goes. }
procedure CurStepChanged(CurStep: TSetupStep);
begin
  if (CurStep = ssPostInstall) and (OldDir <> '') and (CompareText(OldDir, ExpandConstant('{app}')) <> 0) and FileExists(OldDir + '\unins000.exe') then
    DelTree(OldDir, True, True, True);
end;

function StartupUnticked: Boolean;
begin
  { a silent update has nobody ticking boxes: leave the setting as it is }
  Result := (not WizardSilent) and (not WizardIsTaskSelected('startup'));
end;

function RestartAfterSilentUpdate: Boolean;
begin
  Result := WizardSilent and WasRunning;
end;

{ When updating, show what is true now: it may have been changed in Settings since the last install. }
procedure CurPageChanged(CurPageID: Integer);
var
  Value, Dir: String;
begin
  if CurPageID <> wpSelectTasks then Exit;
  { there is no "ready to install" page after this one }
  WizardForm.NextButton.Caption := SetupMessage(msgButtonInstall);
  if StartupTaskSet then Exit;
  StartupTaskSet := True;
  Dir := ExpandConstant('{app}');
  if OldDir <> '' then Dir := OldDir;
  if not FileExists(Dir + '\unins000.exe') then Exit;
  if ({#StartupEntry}) and (Pos(Lowercase(Dir + '\'), Lowercase(Value)) > 0) then
    WizardSelectTasks('startup')
  else
    WizardSelectTasks('!startup');
end;

function InitializeUninstall: Boolean;
var
  I: Integer;
begin
  if IsRunningFrom(ExpandConstant('{app}')) then Quit(ExpandConstant('{app}'));
  for I := 1 to 75 do
    if IsRunningFrom(ExpandConstant('{app}')) then Sleep(200) else Break;
  Result := not IsRunningFrom(ExpandConstant('{app}'));
  if not Result then
    SuppressibleMsgBox('{#AppName} is still running. Right-click its icon near the clock, choose Quit, then try again.', mbError, MB_OK, IDOK);
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  Folder: String;
begin
  if CurUninstallStep <> usPostUninstall then Exit;
  if RegQueryStringValue(HKCU, AppKey, 'CliFolder', Folder) and (CompareText(Folder, ExpandConstant('{app}')) = 0) then
    RegDeleteKeyIncludingSubkeys(HKCU, AppKey);

  { another copy is running and uses the same settings: leave them alone }
  if CheckForMutexes(InstanceMutex) then Exit;
  DelTree(ExpandConstant('{localappdata}\{#AppName}'), True, True, True);
  if DirExists(ExpandConstant('{userappdata}\{#AppName}')) and (not UninstallSilent) then
    if MsgBox('Do you also want to delete your menu and settings?' + #13#10#13#10 + 'Choose No to keep them in case you install {#AppName} again.', mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES then
      DelTree(ExpandConstant('{userappdata}\{#AppName}'), True, True, True);
end;
