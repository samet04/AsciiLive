; AsciiLive – Installer (Inno Setup 7)
;
; Bauen (Windows):
;   1. dotnet publish src/AsciiLive/AsciiLive.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -o dist/AsciiLive
;   2. ISCC.exe /DAppVersion=1.3.0 installer\AsciiLive.iss
; Ergebnis: dist\AsciiLive-Setup-win-x64.exe
;
; Installiert pro Benutzer nach %LOCALAPPDATA%\Programs\AsciiLive – ohne Adminrechte.
; Einstellungen und eigene Wallpaper liegen weiter unter %APPDATA%\AsciiLive.

#ifndef AppVersion
  #define AppVersion "1.3.0"
#endif
#ifndef SourceDir
  #define SourceDir "..\dist\AsciiLive"
#endif
#ifndef OutDir
  #define OutDir "..\dist"
#endif

[Setup]
AppId={{6B0F3C1E-4A57-4C8E-9C2D-AC11E5A1B0F7}
AppName=AsciiLive
AppVersion={#AppVersion}
AppVerName=AsciiLive {#AppVersion}
AppPublisher=samet04
AppPublisherURL=https://github.com/samet04/AsciiLive
AppSupportURL=https://github.com/samet04/AsciiLive/issues
AppUpdatesURL=https://github.com/samet04/AsciiLive/releases
AppCopyright=CC BY-NC-SA 4.0
VersionInfoVersion={#AppVersion}
DefaultDirName={autopf}\AsciiLive
DefaultGroupName=AsciiLive
DisableProgramGroupPage=yes
DisableDirPage=auto
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
OutputDir={#OutDir}
OutputBaseFilename=AsciiLive-Setup-win-x64
SetupIconFile=..\src\AsciiLive\app.ico
UninstallDisplayIcon={app}\AsciiLive.exe
UninstallDisplayName=AsciiLive
Compression=lzma2/max
SolidCompression=yes
; Aussehen: dunkel wie die Galerie, Bernstein-Akzent, ASCII-Szene als Seitenbild (erzeugt mit tools/installer-art.py)
WizardStyle=modern dark hidebevels includetitlebar
WizardBackColor=#0f0f10
WizardImageFile=wizard-side.png,wizard-side-small.png
WizardSmallImageFile=wizard-logo.png,wizard-logo-small.png
CloseApplications=no
RestartApplications=no

[Languages]
Name: "german"; MessagesFile: "compiler:Languages\German.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"
Name: "turkish"; MessagesFile: "compiler:Languages\Turkish.isl"
Name: "spanish"; MessagesFile: "compiler:Languages\Spanish.isl"
Name: "french"; MessagesFile: "compiler:Languages\French.isl"

[CustomMessages]
german.Autostart=Mit Windows starten
english.Autostart=Start with Windows
turkish.Autostart=Windows ile başlat
spanish.Autostart=Iniciar con Windows
french.Autostart=Lancer avec Windows
german.WebView2Missing=Für AsciiLive wird die Microsoft Edge WebView2 Runtime benötigt, sie wurde aber nicht gefunden.%n%nJetzt die Download-Seite öffnen?
english.WebView2Missing=AsciiLive needs the Microsoft Edge WebView2 Runtime, which was not found.%n%nOpen the download page now?
turkish.WebView2Missing=AsciiLive için Microsoft Edge WebView2 Runtime gerekiyor ancak bulunamadı.%n%nİndirme sayfası şimdi açılsın mı?
spanish.WebView2Missing=AsciiLive necesita Microsoft Edge WebView2 Runtime, que no se encontró.%n%n¿Abrir ahora la página de descarga?
french.WebView2Missing=AsciiLive nécessite Microsoft Edge WebView2 Runtime, introuvable sur ce PC.%n%nOuvrir la page de téléchargement ?
german.RemoveData=Sollen auch deine Einstellungen und eigenen Wallpaper gelöscht werden?%n%n(%APPDATA%\AsciiLive)
english.RemoveData=Also delete your settings and custom wallpapers?%n%n(%APPDATA%\AsciiLive)
turkish.RemoveData=Ayarların ve özel duvar kâğıtların da silinsin mi?%n%n(%APPDATA%\AsciiLive)
spanish.RemoveData=¿Eliminar también tus ajustes y fondos propios?%n%n(%APPDATA%\AsciiLive)
french.RemoveData=Supprimer aussi vos paramètres et vos fonds personnels ?%n%n(%APPDATA%\AsciiLive)

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked
Name: "autostart"; Description: "{cm:Autostart}"

[InstallDelete]
; mitgelieferte Wallpaper und Oberfläche vollständig ersetzen (entfernt alte Dateien bei Updates)
Type: filesandordirs; Name: "{app}\wallpapers"
Type: filesandordirs; Name: "{app}\ui"

[Files]
Source: "{#SourceDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\AsciiLive"; Filename: "{app}\AsciiLive.exe"
Name: "{autodesktop}\AsciiLive"; Filename: "{app}\AsciiLive.exe"; Tasks: desktopicon

[Registry]
; derselbe Eintrag, den auch der Schalter "Mit Windows starten" in der App setzt
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: string; ValueName: "AsciiLive"; ValueData: """{app}\AsciiLive.exe"" --tray"; Tasks: autostart

[Run]
Filename: "{app}\AsciiLive.exe"; Description: "{cm:LaunchProgram,AsciiLive}"; Flags: nowait postinstall skipifsilent

[Code]
const
  WebView2Guid = '{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}';

function WebView2Installed(): Boolean;
var
  V: String;
begin
  Result :=
    (RegQueryStringValue(HKLM, 'SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\' + WebView2Guid, 'pv', V) and (V <> '') and (V <> '0.0.0.0')) or
    (RegQueryStringValue(HKLM, 'SOFTWARE\Microsoft\EdgeUpdate\Clients\' + WebView2Guid, 'pv', V) and (V <> '') and (V <> '0.0.0.0')) or
    (RegQueryStringValue(HKCU, 'Software\Microsoft\EdgeUpdate\Clients\' + WebView2Guid, 'pv', V) and (V <> '') and (V <> '0.0.0.0'));
end;

{ Laufende AsciiLive-Instanz beenden, damit die Dateien ersetzt werden können }
procedure StopAsciiLive();
var
  Code: Integer;
begin
  Exec(ExpandConstant('{sys}\taskkill.exe'), '/F /T /IM AsciiLive.exe', '', SW_HIDE, ewWaitUntilTerminated, Code);
  Sleep(800);
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  StopAsciiLive();
  Result := '';
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  Code: Integer;
begin
  if (CurStep = ssPostInstall) and (not WebView2Installed()) and (not WizardSilent()) then
    if MsgBox(CustomMessage('WebView2Missing'), mbConfirmation, MB_YESNO) = IDYES then
      ShellExec('open', 'https://developer.microsoft.com/microsoft-edge/webview2/', '', '', SW_SHOWNORMAL, ewNoWait, Code);
end;

function InitializeUninstall(): Boolean;
begin
  StopAsciiLive();
  Result := True;
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if CurUninstallStep = usUninstall then
  begin
    { Autostart-Eintrag entfernen – auch wenn er in der App gesetzt wurde }
    RegDeleteValue(HKCU, 'Software\Microsoft\Windows\CurrentVersion\Run', 'AsciiLive');
  end;
  if (CurUninstallStep = usPostUninstall) and (not UninstallSilent()) then
    if MsgBox(CustomMessage('RemoveData'), mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDNO then
      Exit
    else
      DelTree(ExpandConstant('{userappdata}\AsciiLive'), True, True, True);
end;
