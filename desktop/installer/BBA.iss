; BBA v0.1.0 release candidate. Inno Setup 6.3+.
; Compile only from a freshly built and reviewed Windows x64 package.
#ifndef Payload
  #error Supply /DPayload=absolute-path-to-approved-build
#endif
#define Version "0.1.0"
[Setup]
AppId={{DC901FC2-3B52-47E2-87B9-4B05A07AC7FE}
AppName=BBA — PC Black Box AI
AppVersion={#Version}
AppPublisher=BBA
AppPublisherURL=https://bbasaker.com/
AppSupportURL=https://bbasaker.com/
DefaultDirName={autopf}\BBA
DisableDirPage=yes
UsePreviousAppDir=no
DisableProgramGroupPage=yes
PrivilegesRequired=admin
ArchitecturesAllowed=x64os
ArchitecturesInstallIn64BitMode=x64os
MinVersion=10.0
WizardStyle=modern
Compression=lzma2
SolidCompression=yes
OutputBaseFilename=BBA-Setup-{#Version}-x64
OutputDir=output
UninstallDisplayIcon={app}\Desktop\bba-desktop.exe
CloseApplications=no
RestartApplications=no
SetupIconFile=..\src-tauri\icons\icon.ico
InfoBeforeFile=permissions.txt

[Files]
Source: "{#Payload}\bba-desktop.exe"; DestDir: "{app}\Desktop"; Flags: ignoreversion
Source: "{#Payload}\engine\*"; DestDir: "{app}\Desktop\engine"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#Payload}\engine\hardware\*"; DestDir: "{app}\AdvancedSensors"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#Payload}\README.md"; DestDir: "{app}\Desktop"; Flags: ignoreversion
Source: "permissions.txt"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{commonprograms}\BBA"; Filename: "{app}\Desktop\bba-desktop.exe"; WorkingDir: "{app}\Desktop"

[Code]
// First-install candidate only. Never overwrite an unknown or development
// helper tree with an elevated installer. No automatic launch under elevation.
function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  Expected: String;
  VersionValue: String;
begin
  Result := '';
  Expected := ExpandConstant('{autopf}\BBA');
  if CompareText(ExpandConstant('{app}'), Expected) <> 0 then
  begin
    Result := 'BBA requires its fixed protected Program Files location.';
    exit;
  end;
  if DirExists(Expected) or FileExists(Expected) then
  begin
    Result := 'An existing BBA folder was found. This first-install candidate does not support upgrades. Close BBA and use a clean Windows test environment.';
    exit;
  end;
  if not RegQueryStringValue(HKLM32, 'SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}', 'pv', VersionValue) or
     (VersionValue = '') or (VersionValue = '0.0.0.0') then
    Result := 'Install the Microsoft Edge WebView2 Evergreen Runtime (machine-wide) from Microsoft, then run this setup again.';
end;
