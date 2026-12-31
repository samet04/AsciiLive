// Einstellungen unter ~/.config/AsciiLive/settings.json. Gleiche Namen wie in der Windows-App.
"use strict";
const fs = require("fs"), path = require("path"), { dirs, log } = require("./env");

const HOTKEYS = { next: "Ctrl+Alt+PageDown", prev: "Ctrl+Alt+PageUp", pause: "Ctrl+Alt+P", gallery: "Ctrl+Alt+G", pomodoro: "Ctrl+Alt+M" };
const DEFAULTS = () => ({
  defaultWallpaper: "builtin/kirschbluete", monitorWallpapers: {}, paused: false,
  pauseOnFullscreen: true, pauseWhenCovered: true, pauseOnBattery: true,
  language: "auto", theme: "system", checkUpdates: true, skippedVersion: null, performance: "ausgewogen",
  playlist: { enabled: false, items: [], interval: 30, shuffle: false, perMonitor: false, position: 0 },
  hotkeysEnabled: true, hotkeys: { ...HOTKEYS },
  colorTheme: "", pet: "", depth: 0, trueBlack: false, seasonAll: false, weatherAll: false, weatherCity: "", focus: null, focusWork: 25, focusRest: 5, span: false, userNetwork: false, debugLog: false,
  dayNight: { enabled: false, day: "builtin/bergsee", night: "builtin/polarlicht", dayStart: "07:00", nightStart: "19:00" },
  values: {},
});
const file = () => path.join(dirs.data, "settings.json");
const isObj = (o) => !!o && typeof o === "object" && !Array.isArray(o);

function load() {
  const s = DEFAULTS();
  let first = true;
  try {
    const d = JSON.parse(fs.readFileSync(file(), "utf8")); first = false;
    for (const k of Object.keys(s)) {
      if (!(k in d)) continue;
      if (isObj(s[k]) && isObj(d[k])) Object.assign(s[k], d[k]);
      else if (s[k] === null || d[k] === null || typeof d[k] === typeof s[k]) s[k] = d[k];
    }
    if (!Array.isArray(s.playlist.items)) s.playlist.items = [];
  } catch (e) { if (e.code !== "ENOENT") { first = false; log("Settings could not be read, using defaults: " + e.message); } }
  return { s, first };
}
function save(s) {
  try {
    fs.mkdirSync(dirs.data, { recursive: true });
    fs.writeFileSync(file() + ".tmp", JSON.stringify(s, null, 2)); fs.renameSync(file() + ".tmp", file());
  } catch (e) { log("Settings could not be saved: " + e.message); }
}
const fps = (s) => ({ sparsam: 15, fluessig: 30, maximal: 60 })[s.performance] || 24;

module.exports = { load, save, fps, HOTKEYS, isObj };
