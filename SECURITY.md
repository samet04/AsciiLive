# Security

## Reporting a vulnerability

Please don't open a public issue. Use **Security → Report a vulnerability** in this repository, so that the report stays private until a fix is out. Include the AsciiLive version, your operating system and the steps to reproduce the problem.

## Supported versions

Only the latest release gets security fixes. AsciiLive checks for updates by itself and shows them in an update window.

## How AsciiLive protects you

- It runs without administrator rights and installs only for your user account.
- Wallpapers from other people run without internet access and can only read their own folder. They get no access to camera, microphone, location or clipboard and can't start programs or downloads. Community wallpapers also never receive system sound, system data or the title that is playing.
- Two locks keep wallpapers offline: a rule for every page (Content Security Policy) and a lock in the browser itself that only resolves the few addresses AsciiLive needs. The second lock is off while you allow internet access for wallpapers in your own folder (advanced settings), and on computers that use a proxy, because there the proxy resolves the addresses. The first one always stays on for community wallpapers.
- The gallery, which controls the app, has its own strict rule: it only runs its own scripts and only accepts embedded picture data from wallpapers.
- Community wallpapers are checked against the size and checksum listed in the gallery before they are installed.
- Updates are only downloaded from the releases of this repository and only installed if the SHA-256 checksum reported by GitHub matches.
- “Connect phone and PC” uses no server. A received link can only change favorites and known settings, every value is checked against the wallpaper it belongs to, and nothing is applied before you confirm.
- Logs stay on your computer. The support file is only created when you ask for it, leaves out personal data and is never sent automatically.
- The .NET runtime is part of the app. Security updates for it arrive with a new AsciiLive release. The WebView2 runtime (the browser part) is updated automatically by Microsoft.
- The Linux app follows the same rules: wallpapers from other people have no internet access, only read their own folder and get no permissions. It never needs root. On systems that forbid unprivileged user namespaces to AppImages (Ubuntu 24.04 and later), the AppImage runs without the browser sandbox; the `.deb` keeps it. Security updates for the browser part arrive with a new AsciiLive release.
- The Android app only contains the built-in wallpapers. Wallpapers can only reach the weather service open-meteo.com. The app itself asks GitHub for updates and installs one only if size and SHA-256 checksum match and Android confirms the signature. The WebView is updated through the Play Store.
