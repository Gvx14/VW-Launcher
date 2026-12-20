; VW Launcher installer (Inno Setup 6)
; Modern dark UI (WizardStyle=modern) like VS Code.

#define MyAppName "VW Launcher"
#define MyAppVersion "1.0.11"
#define MyAppPublisher "VW Launcher"
#define MyAppExeName "vw-launcher.exe"

[Setup]
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={localappdata}\{#MyAppName}
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
OutputDir=..\target\release\bundle\inno
OutputBaseFilename=VW.Launcher_{#MyAppVersion}_x64-setup
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
SetupIconFile=..\icons\icon.ico
UninstallDisplayIcon={app}\{#MyAppExeName}
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
WizardImageFile=sidebar.bmp
WizardSmallImageFile=header.bmp

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
Source: "..\..\target\release\vw-launcher.exe"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Run]
; Silent updates relaunch the app from its update script after cleanup.
Filename: "{app}\{#MyAppExeName}"; Description: "Launch {#MyAppName}"; Flags: nowait skipifsilent

[Code]
var
  FiveMPage: TWizardPage;
  FiveMLabel: TLabel;
  FiveMEdit: TEdit;
  FiveMBrowseBtn: TButton;

procedure FiveMBrowseClick(Sender: TObject);
var
  Dir: String;
begin
  Dir := FiveMEdit.Text;
  if BrowseForFolder('Select the FiveM folder', Dir, False) then
    FiveMEdit.Text := Dir;
end;

procedure InitializeWizard;
var
  RegValue: String;
begin
  FiveMPage := CreateCustomPage(wpSelectDir,
    'FiveM folder', 'Select the folder that holds the FiveM files.');
  FiveMLabel := TLabel.Create(WizardForm);
  FiveMLabel.Parent := FiveMPage.Surface;
  FiveMLabel.Left := 0;
  FiveMLabel.Top := 0;
  FiveMLabel.Width := FiveMPage.Surface.Width;
  FiveMLabel.Caption := 'The launcher reads game files and logs from this folder. It contains FiveM.app.';
  FiveMLabel.WordWrap := True;
  FiveMLabel.AutoSize := True;

  FiveMEdit := TEdit.Create(WizardForm);
  FiveMEdit.Parent := FiveMPage.Surface;
  FiveMEdit.Left := 0;
  FiveMEdit.Top := FiveMLabel.Top + FiveMLabel.Height + 8;
  FiveMEdit.Width := FiveMPage.Surface.Width - 100;
  if RegQueryStringValue(HKCU, 'Software\VWLauncher', 'FiveMRoot', RegValue) and (Trim(RegValue) <> '') then
    FiveMEdit.Text := RegValue
  else
    FiveMEdit.Text := ExpandConstant('{localappdata}\FiveM');

  FiveMBrowseBtn := TButton.Create(WizardForm);
  FiveMBrowseBtn.Parent := FiveMPage.Surface;
  FiveMBrowseBtn.Left := FiveMPage.Surface.Width - 90;
  FiveMBrowseBtn.Top := FiveMEdit.Top;
  FiveMBrowseBtn.Width := 90;
  FiveMBrowseBtn.Caption := 'Browse...';
  FiveMBrowseBtn.OnClick := @FiveMBrowseClick;
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssPostInstall then
  begin
    if FiveMEdit.Text <> '' then
      RegWriteStringValue(HKCU, 'Software\VWLauncher', 'FiveMRoot', FiveMEdit.Text);
  end;
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  exePath: String;
  resultCode: Integer;
begin
  if CurUninstallStep = usUninstall then
  begin
    // Close the app if it is running so its files are not locked.
    Exec('taskkill.exe', '/F /IM vw-launcher.exe', '', SW_HIDE, ewWaitUntilTerminated, resultCode);
    RegDeleteKeyIncludingSubkeys(HKCU, 'Software\VWLauncher');
    DelTree(ExpandConstant('{userappdata}\VWLauncher\update'), True, True, True);
    DeleteFile(ExpandConstant('{app}\vw-launcher.exe.bak'));
    // The main exe can be locked (e.g. by an antivirus scan), so a normal
    // delete fails. Move it out of the install folder instead so the folder
    // can be removed and nothing is left behind.
    exePath := ExpandConstant('{app}\vw-launcher.exe');
    if FileExists(exePath) then
    begin
      if not DeleteFile(exePath) then
        RenameFile(exePath, ExpandConstant('{tmp}\vw-launcher.exe.old'));
    end;
  end;
end;
