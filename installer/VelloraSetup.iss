; Vellora Rent A Car - Inno Setup 6 Kurulum Betiği
; Önce installer\build_setup.ps1 çalıştırılmalı veya Visual Studio'dan
; Vellora.Desktop projesi win-x64 / Self-contained olarak yayımlanmalıdır.

#define MyAppName "Vellora Rent A Car"
#define MyAppVersion "1.0.0"
#define MyAppPublisher "Mustafa Sahingoz"
#define MyAppExeName "Vellora.Desktop.exe"
#ifndef PublishDir
  #define PublishDir "..\Vellora.Desktop\bin\Release\net8.0-windows\win-x64\publish"
#endif

[Setup]
AppId={{8F6A2A7B-3D9E-4B14-9C4D-250542008001}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={autopf}\{#MyAppName}
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
OutputDir=output
OutputBaseFilename=Vellora_Setup
Compression=lzma
SolidCompression=yes
WizardStyle=modern
ArchitecturesInstallIn64BitMode=x64compatible
UninstallDisplayIcon={app}\{#MyAppExeName}

[Languages]
Name: "turkish"; MessagesFile: "compiler:Languages\Turkish.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
Source: "{#PublishDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent
