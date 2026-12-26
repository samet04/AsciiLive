# Microsoft Store: Eintrag für AsciiLive

Alles zum Kopieren ins Partner Center.

## Grunddaten

| Feld | Eintrag |
|---|---|
| Produktname | AsciiLive |
| Kategorie | Personalisierung (Personalization) |
| Preis | Kostenlos |
| Datenschutz-URL | https://samet04.github.io/AsciiLive/privacy/ |
| Website | https://samet04.github.io/AsciiLive/ |
| Support | https://github.com/samet04/AsciiLive/issues |
| Greift die App auf persönliche Daten zu? | Ja (importierte Fotos und Videos, optional Standort fürs Wetter) |

## Beschreibung (Englisch)

Requires the Microsoft Edge WebView2 Runtime, which is already part of Windows 11 and most Windows 10 PCs.

AsciiLive turns your desktop into a moving picture made entirely of text. Pick one of 90 live wallpapers, from a dragon over the mountains to a neon city, a coral reef or a black hole, and it runs quietly behind your icons.

- 90 live wallpapers in eleven categories
- Import your own photos and videos and turn them into ASCII, with 18 looks and a before/after view
- A different wallpaper on every monitor
- Some wallpapers react to your mouse or to music, and the calculator really works
- "My Desktop": build your own layout with clock, weather, notes, system info and more
- Pauses in full-screen games and on battery
- 13 languages

No account, no ads.

## Beschreibung (Deutsch)

Benötigt die Microsoft Edge WebView2 Runtime. Sie ist in Windows 11 und auf den meisten PCs mit Windows 10 bereits enthalten.

AsciiLive macht aus deinem Desktop ein bewegtes Bild, das nur aus Text besteht. Such dir einen von 90 Live-Hintergründen aus, vom Drachen über den Bergen bis zur Neonstadt, zum Korallenriff oder zum Schwarzen Loch. Er läuft ruhig hinter deinen Symbolen.

- 90 Live-Hintergründe in elf Kategorien
- Eigene Fotos und Videos importieren und in ASCII verwandeln, mit 18 Looks und Vorher-Nachher-Ansicht
- Auf jedem Monitor ein anderer Hintergrund
- Manche Hintergründe reagieren auf die Maus oder auf Musik, und der Taschenrechner rechnet wirklich
- „Mein Desktop“: eigenes Layout aus Uhr, Wetter, Notizen, Systeminfos und mehr
- Pausiert bei Spielen im Vollbild und im Akkubetrieb
- 13 Sprachen

Kein Konto, keine Werbung.

## Suchbegriffe (höchstens 7)

live wallpaper, ascii, animated wallpaper, desktop background, video wallpaper, personalization, terminal

## Begründung für runFullTrust (Englisch einfügen)

AsciiLive is a classic Windows desktop app (.NET, WinForms). It needs runFullTrust to place its window behind the desktop icons, to show a tray icon, to detect full-screen apps so it can pause, and to read the audio output level for wallpapers that react to music. It does not need administrator rights and installs no drivers or services.

## Hinweise für die Prüfer (Englisch einfügen)

No account is needed. Start the app, pick a wallpaper in the gallery and click "Set on all monitors". The wallpaper then runs behind the desktop icons. Closing the gallery keeps the app in the notification area; right-click the icon and choose "Exit" to quit and restore the normal wallpaper. Autostart, location and lock screen are off until the user turns them on.

## Altersfreigabe (IARC-Fragebogen)

Wahrheitsgemäß ausfüllen. Gewalt, Sexualität, Glücksspiel, Käufe und Kontakt zwischen Nutzern gibt es in der App nicht. Beim Standort „Ja“ (freiwillig, nur fürs Wetter, wird nicht mit anderen Nutzern geteilt).

## Paket bauen

1. `store/identity.json` mit den drei Werten aus dem Partner Center füllen (Produktverwaltung → Produktidentität).
2. Auf GitHub: Actions → Store package → Run workflow.
3. Das Artefakt `AsciiLive-Store` herunterladen, entpacken und `AsciiLive.msix` im Partner Center hochladen.
