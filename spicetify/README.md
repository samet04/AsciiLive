# Spicetify: BeoSound-Queue-Brücke

Die Extension `beosound-queue.js` liest die Spotify-Warteschlange (`Spicetify.Queue`) und
postet sie per `fetch` an den Loopback-Server der AsciiLive-App (`127.0.0.1:32123/beosound-queue`).
Der neue Spotify-Client hat kein NodeFS, deshalb schreibt nicht die Extension selbst, sondern die
App: sie legt die Queue als `queue.json` in ihren BeoSound-Ordner (`wallpapers/beosound/`).
Das BeoSound-Wallpaper liest die Datei per `fetch("queue.json")` und zeigt die Warteschlange als
kommende CDs — nur wenn im Wallpaper-Setzing `queue` aktiviert ist und die Datei frisch ist
(≤ 60 s alt). Ohne die Extension oder mit ausgeschaltetem Setzing verhält sich das Wallpaper
wie bisher (nur zuletzt gespielte Alben).

## Installieren

1. `Copy-Item beosound-queue.js "$env:APPDATA\spicetify\Extensions\" -Force`
2. `spicetify config extensions beosound-queue.js`
3. `spicetify apply` und Spotify neu starten.

Deaktivieren: `spicetify config extensions` leeren (bzw. `spicetify config extensions ""`),
`spicetify apply`, Spotify neu starten.

## Format von queue.json

```json
{
  "updated": 1735689600000,
  "playing": { "title": "...", "artist": "...", "album": "..." },
  "queue": [ { "title": "...", "artist": "...", "album": "...", "art": "<base64 24x24 RGB>" } ]
}
```

`art` sind rohe RGB-Bytes von 64x64 in Base64 (die App-Medienabdeckung nutzt 24x24; hier feiner
für detaljierte CD-Kunst). `queue` enthält höchstens sechs Einträge, in der Reihenfolge von Spotify.