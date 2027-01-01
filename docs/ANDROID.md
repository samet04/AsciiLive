# AsciiLive for Android

The Android app puts the same wallpapers on your phone's home screen as real live wallpapers. They react to your finger instead of the mouse. The code is in [`android/`](../android).

[Install](#install) · [Recent apps view](#the-default-picture-in-the-recent-apps-view) · [Updates](#updates) · [What is different on the phone](#what-is-different-on-the-phone) · [Build](#build) · [How it works](#how-it-works) · [Signing](#signing)

> [!NOTE]
> The Android version is new. If a wallpaper runs badly on your phone, please open an issue with the phone model and the name of the wallpaper.

## Install

1. Download **`AsciiLive-android.apk`** from the [latest release](https://github.com/samet04/AsciiLive/releases/latest) on your phone and open it.
2. Android asks whether your browser may install apps. Allow it for this one time.
3. Open **ascii live**, pick a wallpaper, tap **Set as wallpaper** and choose the home screen or home and lock screen.

Requires Android 8.0 or later. The app draws with *Android System WebView*, so keep that up to date in the Play Store.

## The default picture in the recent apps view

Some phones, mostly from Samsung, do not show live wallpapers behind the recent apps and the app drawer. They show the picture that lies underneath in the system, and without one of your own, that is the default picture of the phone.

Open **Settings → Picture in the recent apps view**. The app then puts a still of your current wallpaper underneath, and you confirm ascii live once more. Your old wallpaper photo is replaced by this, so keep a copy if you still need it. The still does not change when you choose another wallpaper later; just do it again.

Since a later update of Android 14, the system deletes this picture as soon as a live wallpaper is set. Whether the fix still works there depends on the manufacturer. If it doesn't, only the maker of the phone can fix it.

## Updates

Once a day, when you open the app, it asks GitHub for the latest release. If there is a new one, you can install it from the app: it downloads the APK, compares size and SHA-256 checksum with what GitHub reports, and hands it to Android, which asks you once more and only accepts a file with the same signature. You can skip a version or turn the check off in the settings. The first time, Android asks you to allow ascii live to install apps.

## What is different on the phone

- Wallpapers run in portrait with smaller characters. The large creatures are scaled down so that they fit.
- A short tap on the home screen is a click, holding and swiping move the pointer. This can be turned off in the settings.
- **Depth:** tilt the phone and the scene moves in space, near things more than far ones. Four levels, on by default. The app reads the gyroscope (or gravity, if there is none) only while the wallpaper is visible.
- **Focus mode, mixing, weather in every scene** and **Connect phone and PC** work as in the Windows app, see the [README](../README.md#focus-mode).
- **Performance** has three levels that limit resolution and frame rate. When the home screen is not visible, the wallpaper stops completely. In battery saver mode it stays as a still image, if you want.
- **Change automatically** picks another wallpaper every time the screen turns on, every hour or every day, from all wallpapers or only from your favorites.
- *My desktop* comes with four finished arrangements for portrait. The tile editor is only in the apps for the PC.
- The music visualizer shows its demo animation, because the app does not ask for access to the microphone.
- Pets, clips, the screen saver, photo and video import and the community gallery are only in the apps for the PC.

## Build

Requires JDK 17 or later and the Android SDK (platform 36). Android Studio works too: open the `android` folder.

```bash
cd android
./gradlew assembleDebug        # app/build/outputs/apk/debug/app-debug.apk
./gradlew assembleRelease      # signed if keystore.properties exists
```

There is no second copy of the wallpapers. The build takes them from `wallpapers/` and the texts from `ui/i18n.js`, so a new wallpaper is automatically in the app. Only the portrait preview has to be created once:

```bash
python tools/build_android_thumbs.py <id>
```

A wallpaper can set its own starting values for the phone in `wallpaper.json`, next to `properties`:

```json
"mobile": { "size": 0.6 }
```

## How it works

| File | |
|---|---|
| `WallService.kt` | the live wallpaper: a virtual display on the wallpaper surface with a WebView on it, touch, pausing, colors for Material You |
| `MainActivity.kt` | the gallery and the bridge to it |
| `Web.kt` | serves the files from the app and blocks everything else |
| `Tilt.kt` | gyroscope for the depth effect |
| `Under.kt` | the still for the recent apps view |
| `Updater.kt` | asks GitHub for a new version, downloads, checks and installs it |
| `Store.kt` | settings, favorites, automatic change |
| `assets/app/` | the gallery (HTML, CSS, JavaScript) |

The app has three permissions: internet access, used for the weather from open-meteo.com and for updates from GitHub, installing apps, used only for its own updates, and setting the wallpaper, used only when you ask for the [picture in the recent apps view](#the-default-picture-in-the-recent-apps-view). Wallpapers can only reach open-meteo.com, everything else is blocked. There are no ads, no accounts and no tracking.

## Signing

Android only installs an update if it is signed with the same key as the installed version. The key is not in the repository. For a local build, create `android/keystore.properties`:

```properties
storeFile=/path/to/asciilive.jks
storePassword=…
keyAlias=asciilive
keyPassword=…
```

The GitHub Action builds a signed APK and attaches it to the release if the repository has the secrets `ANDROID_KEYSTORE_BASE64` and `ANDROID_KEYSTORE_PASSWORD`. Without them it only checks that everything builds.

For a new version, raise `versionCode` and `versionName` in `android/app/build.gradle.kts`.
