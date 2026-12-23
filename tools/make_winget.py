#!/usr/bin/env python3
"""
winget-Manifeste für ein veröffentlichtes Release erzeugen.

  python tools/make_winget.py 1.4.1 dist/AsciiLive-Setup-win-x64.exe [Ausgabeordner]

Der Installer muss genau die Datei sein, die im GitHub-Release liegt (die Prüfsumme steht im Manifest).
Ergebnis: manifests/s/samet04/AsciiLive/<Version>/ – prüfen mit  winget validate <Ordner>,
testen mit  winget install --manifest <Ordner>, danach Pull Request an microsoft/winget-pkgs.
"""
import datetime, hashlib, os, re, sys

if len(sys.argv) < 3 or not re.fullmatch(r"\d+\.\d+\.\d+", sys.argv[1]):
    sys.exit(__doc__)
ver, exe = sys.argv[1], sys.argv[2]
ID, REPO, MV = "samet04.AsciiLive", "https://github.com/samet04/AsciiLive", "1.6.0"
sha = hashlib.sha256(open(exe, "rb").read()).hexdigest().upper()
out = os.path.join(sys.argv[3] if len(sys.argv) > 3 else ".", "manifests", "s", "samet04", "AsciiLive", ver)
os.makedirs(out, exist_ok=True)


def write(name, kind, body):
    text = f"# yaml-language-server: $schema=https://aka.ms/winget-manifest.{kind}.{MV}.schema.json\n\nPackageIdentifier: {ID}\nPackageVersion: {ver}\n{body.strip()}\nManifestType: {kind}\nManifestVersion: {MV}\n"
    open(os.path.join(out, name), "w", encoding="utf-8", newline="\n").write(text)


write(f"{ID}.yaml", "version", "DefaultLocale: en-US")
write(f"{ID}.installer.yaml", "installer", f"""
InstallerLocale: en-US
Platform:
- Windows.Desktop
MinimumOSVersion: 10.0.19041.0
InstallerType: exe
Scope: user
InstallModes:
- interactive
- silent
InstallerSwitches:
  Silent: /S
  SilentWithProgress: /S
UpgradeBehavior: install
Dependencies:
  PackageDependencies:
  - PackageIdentifier: Microsoft.EdgeWebView2Runtime
ProductCode: AsciiLive
AppsAndFeaturesEntries:
- DisplayName: AsciiLive
  Publisher: samet04
  ProductCode: AsciiLive
ReleaseDate: {datetime.date.today().isoformat()}
Installers:
- Architecture: x64
  InstallerUrl: {REPO}/releases/download/v{ver}/AsciiLive-Setup-win-x64.exe
  InstallerSha256: {sha}
""")
write(f"{ID}.locale.en-US.yaml", "defaultLocale", f"""
PackageLocale: en-US
Publisher: samet04
PublisherUrl: https://github.com/samet04
PublisherSupportUrl: {REPO}/issues
PackageName: AsciiLive
PackageUrl: https://samet04.github.io/AsciiLive/
License: CC BY-NC-SA 4.0
LicenseUrl: {REPO}/blob/main/LICENSE
ShortDescription: Animated desktop wallpapers for Windows, drawn entirely with ASCII characters.
Description: |-
  Free live wallpapers made of ASCII characters: landscapes, cozy rooms, space, rain and more.
  Includes a tile editor for your own desktop (clock, weather, notes, music), color themes,
  a playlist, day and night switching and a different wallpaper on every monitor.
Moniker: asciilive
Tags:
- ascii
- ascii-art
- desktop
- live-wallpaper
- wallpaper
- widgets
ReleaseNotesUrl: {REPO}/releases/tag/v{ver}
""")
write(f"{ID}.locale.de-DE.yaml", "locale", f"""
PackageLocale: de-DE
PackageUrl: https://samet04.github.io/AsciiLive/de/
ShortDescription: Animierte Desktop-Hintergründe für Windows, komplett aus ASCII-Zeichen.
""")
print(out, sha)
