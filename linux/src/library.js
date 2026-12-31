// Wallpaper finden und ihre Adresse bauen. Jeder Ordner mit einer wallpaper.json ist ein Wallpaper; "_…" wird übersprungen.
"use strict";
const fs = require("fs"), path = require("path"), { dirs, log, support } = require("./env");
const HOST = { builtin: "builtin.asciilive.example", user: "user.asciilive.example", community: "community.asciilive.example", media: "media.asciilive.example", ui: "ui.asciilive.example" };

let items = [];
/** Kommentare und Kommas am Ende sind in den Manifesten erlaubt */
function parse(text) {
  try { return JSON.parse(text); } catch { /* dann nachsichtig */ }
  const out = text.replace(/"(?:[^"\\]|\\.)*"|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m) => (m[0] === '"' ? m : "")).replace(/"(?:[^"\\]|\\.)*"|,(\s*[}\]])/g, (m, end) => (m[0] === '"' ? m : end));
  return JSON.parse(out);
}
function scan() {
  prepareUser();
  items = [];
  for (const source of ["builtin", "user", "community"]) {
    const root = dirs[source]; let names = [];
    try { names = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() || d.isSymbolicLink()).map((d) => d.name).sort(); } catch { continue; }
    for (const name of names) {
      if (name[0] === "_" || name[0] === ".") continue;
      try {
        const manifest = parse(fs.readFileSync(path.join(root, name, "wallpaper.json"), "utf8"));
        if (!manifest || manifest.hidden === true) continue;
        if (manifest.properties) delete manifest.properties.autoPlace; // den Standort ermittelt unter Linux niemand, dort zählt der Ortsname
        items.push({ id: source + "/" + name, source, folder: path.join(root, name), manifest, url: "https://" + HOST[source] + "/" + encodeURIComponent(name) + "/" + (typeof manifest.entry === "string" ? manifest.entry : "index.html") });
      } catch (e) { if (e.code !== "ENOENT" && e.code !== "ENOTDIR") log(source + "/" + name + ": " + e.message); }
    }
  }
  support.own(items.filter((w) => w.source === "user").map((w) => path.basename(w.folder)));
  return items;
}
const find = (id) => (id ? items.find((w) => w.id === id) || null : null);
const nameOf = (w, lang) => { const n = w.manifest.i18n || {}; return (lang !== "de" && ((n[lang] || n.en || {}).name)) || w.manifest.name || path.basename(w.folder); };
/** Steckt eine Kachel (z. B. "audioTile") im Layout von „Mein Desktop“? */
const hasTile = (w, key, values) => typeof w.manifest[key] === "string" && !!values && typeof values.layout === "string" && values.layout.includes('"type":"' + w.manifest[key] + '"');
const wantsWeather = (v) => !!v && v.layer === "live";

/** Eigener Ordner samt Kopie der Engine, damit eigene Wallpaper genauso "../_shared/ascii.js" einbinden können */
function prepareUser() {
  try {
    const src = path.join(dirs.builtin, "_shared"), dst = path.join(dirs.user, "_shared");
    fs.mkdirSync(dst, { recursive: true });
    for (const f of fs.readdirSync(src)) if (fs.statSync(path.join(src, f)).isFile()) fs.copyFileSync(path.join(src, f), path.join(dst, f));
    const readme = path.join(dirs.user, "README.txt");
    if (!fs.existsSync(readme)) fs.writeFileSync(readme, "AsciiLive: custom wallpapers\n\nEvery subfolder with a wallpaper.json shows up in the gallery. Easiest: copy one of the bundled folders\nfrom https://github.com/samet04/AsciiLive/tree/main/wallpapers here, rename it and edit main.js.\nThen press \"Reload\" in the gallery settings. Please don't change the _shared folder, it is updated on every start.\n");
  } catch (e) { log("Folder for own wallpapers: " + e.message); }
}

module.exports = { HOST, scan, find, nameOf, hasTile, wantsWeather, parse, all: () => items };
