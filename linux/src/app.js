// Herz der Linux-App: Einstellungen, ein Wallpaper pro Monitor, Galerie-Fenster und Menü. Entspricht TrayApp.cs unter Windows
// und spricht mit der Galerie dieselben Nachrichten.
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), { execFile } = require("child_process");
const { app, BrowserWindow, Menu, Notification, Tray, dialog, globalShortcut, ipcMain, nativeImage, nativeTheme, powerMonitor, screen, session, shell, systemPreferences } = require("electron");
const env = require("./env"), store = require("./settings"), lib = require("./library"), server = require("./server"), desktop = require("./desktop"), sensors = require("./sensors"), { WindowHost, LayerHost, Layer, PREFS, guard } = require("./hosts");
const { weather, community, latest } = require("./web"), importer = require("./importer"), { dirs, log, info, debug, support } = env;
const TEXTS = require("./texts.json"), ORDER = ["Neon", "Pixel-Art", "Aufwendig (3D)", "Spiele", "Zeichnungen", "Landschaften", "Gemütlich", "Japan", "Stadt & Sci-Fi", "Natur", "Terminal", "Festlich", "Live & Interaktiv", "Maus-Interaktiv", "Animationen", "Community", "Eigene Videos", "Eigene Fotos", "Eigene"];
const REPO = "https://github.com/samet04/AsciiLive", SPAN = "*", icon = path.join(__dirname, "..", "icons", "icon.png");

const mode = env.mode(), { s, first } = store.load();
let gallery = null, tray = null, lang = "en", hosts = new Map(), hiddenOn = new Set(), layer = null, web = null, exiting = false, snoozed = null, checking = false, updating = false;
/** GNOME zeichnet die Symbole in ein durchsichtiges Fenster: Dort passt das Wallpaper dahinter. Xfce, KDE und MATE malen ihr Hintergrundbild mit hinein. */
const hasIcons = mode === "x11" && /gnome|ubuntu|unity|budgie|pantheon|pop/.test(env.desktop) && !/xubuntu|kubuntu|lubuntu|mate/.test(env.desktop);
const save = () => store.save(s), text = (k, ...a) => { let t = (TEXTS[lang] || TEXTS.en)[k] || TEXTS.en[k] || k; a.forEach((x, i) => { t = t.replaceAll("{" + i + "}", x); }); return t; };
const setLang = () => { const c = s.language === "auto" ? (app.getPreferredSystemLanguages()[0] || app.getLocale() || "en").slice(0, 2).toLowerCase() : s.language; lang = TEXTS[c] ? c : "en"; };
const every = (ms, f) => { let t = null; return { start() { if (!t) t = setInterval(() => { try { f(); } catch (e) { log(e.stack || String(e)); } }, ms); }, stop() { clearInterval(t); t = null; }, get on() { return !!t; } }; };

// ================================================================== Monitore
function monitors() {
  if (mode === "layer") return ((layer && layer.monitors) || []).map((m, i) => { const r = { x: m.x, y: m.y, width: m.w, height: m.h }; return { key: "wl-" + (m.name || "monitor") + "@" + m.x + "," + m.y, index: m.index, label: text("monitor", i + 1), primary: m.primary || (i === 0 && !layer.monitors.some((x) => x.primary)), dip: r, area: r, work: r }; });
  const main = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays().sort((a, b) => a.bounds.x - b.bounds.x || a.bounds.y - b.bounds.y).map((d, i) => {
    const k = d.scaleFactor, o = d.nativeOrigin || { x: Math.round(d.bounds.x * k), y: Math.round(d.bounds.y * k) }, w = d.workArea, b = d.bounds;
    return { key: String(d.id), label: text("monitor", i + 1), primary: d.id === main, dip: b, area: { x: o.x, y: o.y, width: Math.round(b.width * k), height: Math.round(b.height * k) }, work: { x: o.x + Math.round((w.x - b.x) * k), y: o.y + Math.round((w.y - b.y) * k), width: Math.round(w.width * k), height: Math.round(w.height * k) } };
  });
}
/** Ein Fenster pro Monitor oder, wenn gewünscht, eins über alle. Über Ebenen hinweg geht das unter Wayland nicht. */
function slots() {
  const all = monitors();
  if (!s.span || all.length < 2 || mode !== "x11") return all;
  const join = (k) => { const x = Math.min(...all.map((m) => m[k].x)), y = Math.min(...all.map((m) => m[k].y)); return { x, y, width: Math.max(...all.map((m) => m[k].x + m[k].width)) - x, height: Math.max(...all.map((m) => m[k].y + m[k].height)) - y }; };
  return [{ ...all.find((m) => m.primary) || all[0], key: SPAN, dip: join("dip"), area: join("area") }];
}
const wallpaperFor = (key) => (key !== SPAN && key in s.monitorWallpapers ? s.monitorWallpapers[key] || null : s.defaultWallpaper);

// ================================================================== Wallpaper-Fenster abgleichen
function urlFor(w, slot) {
  const v = s.values[w.id], q = [], pet = s.pet && slot.primary;
  if (v && Object.keys(v).length) q.push("p=" + encodeURIComponent(JSON.stringify(v)));
  q.push("fpsMax=" + store.fps(s), "lang=" + lang);
  const theme = s.colorTheme === "accent" ? accent() : s.colorTheme; if (theme) q.push("theme=" + encodeURIComponent(theme));
  if (pet) q.push("pet=" + encodeURIComponent(s.pet), "petFloor=" + Math.max(0, slot.area.y + slot.area.height - slot.work.y - slot.work.height));
  if (s.depth > 0) q.push("depth=" + s.depth);
  if (s.seasonAll) q.push("rs=1");
  if (s.trueBlack) q.push("bk=1");
  if (s.weatherAll) q.push("wx=1");
  return w.url + "?" + q.join("&");
}
const same = (a, b) => a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
function sync(rebuild) {
  if (exiting || (mode === "layer" && !(layer && layer.monitors))) return;
  const old = [];
  if (rebuild) { old.push(...hosts.values()); hosts = new Map(); }
  const want = slots().map((slot) => ({ slot, w: lib.find(wallpaperFor(slot.key)) }));
  for (const [key, h] of [...hosts]) { const e = want.find((x) => x.slot.key === key); if (!e || !e.w || !h.alive || !same(h.slot.area, e.slot.area)) { hosts.delete(key); old.push(h); } }
  if (mode === "layer") while (old.length) old.pop().close(); // dort ersetzt jede Ebene die vorige selbst
  for (const { slot, w } of want) {
    if (!w) continue;
    const url = urlFor(w, slot); let h = hosts.get(slot.key);
    if (h) { if (h.id !== w.id) debug(() => slot.key + ": " + h.id + " -> " + w.id); h.id = w.id; h.slot = slot; if (h.url !== url) h.navigate(url); continue; }
    const on = { onLoad: loaded, onMenu: (x) => popup(x) };
    h = mode === "layer" ? new LayerHost(slot, w.id, { ...on, layer, map: web.url }) : new WindowHost(slot, w.id, { ...on, test: mode === "window", below: hasIcons });
    info(slot.key + ": new " + (mode === "layer" ? "layer" : "window") + " with " + w.id + ", " + slot.area.width + "x" + slot.area.height + " at " + slot.area.x + "," + slot.area.y);
    hosts.set(slot.key, h); h.navigate(url);
  }
  if (old.length) Promise.race([Promise.all([...hosts.values()].map((h) => h.shown)), new Promise((ok) => setTimeout(ok, 8000))]).then(() => setTimeout(() => old.forEach((h) => h.close()), 700)); // die alten laufen weiter, bis die neuen stehen
  updatePause(); status();
}
/** Was ein frisch geladenes Wallpaper wissen muss */
function loaded(h) {
  if (s.focus) h.post({ type: "focus", focus: s.focus });
  if (wx.last && wantsWeather()) h.post(wx.last);
  mediaKey = null; pushPomodoro();
}
const shown = () => [...hosts.values()].filter((h) => h.alive && !h.paused);
function updatePause() {
  for (const [key, h] of hosts) h.pause(s.paused || (key === SPAN ? monitors().every((m) => hiddenOn.has(m.key)) : hiddenOn.has(key)));
  feeds();
}

// ================================================================== Wo sieht man den Desktop gerade nicht?
let looking = false;
const watch = every(1000, async () => {
  if (looking || exiting) return; looking = true;
  try {
    let hid = new Set(); const all = monitors();
    if (s.pauseOnBattery && desktop.onBattery()) all.forEach((m) => hid.add(m.key));
    else if (mode === "x11" && (s.pauseOnFullscreen || s.pauseWhenCovered)) {
      const own = new Set([...hosts.values()].map((h) => h.xid)); if (parent()) own.add(desktop.windowId(gallery)); // sonst stünde in der Galerie „angehalten“, sobald sie groß ist
      const rects = await desktop.windows(own);
      if (rects) hid = desktop.hidden(all.map((m) => ({ key: m.key, bounds: m.area, work: m.work })), rects, { fullscreen: s.pauseOnFullscreen, covered: s.pauseWhenCovered });
    }
    if (hid.size !== hiddenOn.size || [...hid].some((k) => !hiddenOn.has(k))) { hiddenOn = hid; debug(() => "Covered or on battery: " + ([...hid].join(", ") || "none")); updatePause(); status(); }
  } finally { looking = false; }
});

// ================================================================== Datenquellen, nur solange sie jemand braucht
const own = (w) => !!w && w.source !== "community"; // Ton, Systemdaten und laufende Titel bekommen Community-Wallpaper nie, egal was in ihrem Manifest steht
const needs = (h, key) => { const w = lib.find(h.id); return own(w) && lib.hasTile(w, key, s.values[w.id]); };
const wantsAudio = (h) => { const w = lib.find(h.id); return own(w) && (w.manifest.audio === true || needs(h, "audioTile")); };
const audioTimer = every(33, () => { sensors.audioStart(); const msg = { type: "audio", bands: sensors.audioBands() }; for (const h of shown()) if (wantsAudio(h)) h.post(msg); });
const systemTimer = every(2000, () => { const o = sensors.system(); for (const h of shown()) if (needs(h, "systemTile")) h.post(o); });
let mediaKey = null, mediaBusy = false;
const mediaTimer = every(1000, async () => {
  if (mediaBusy) return; mediaBusy = true;
  try { const o = await sensors.media(), key = o.title + "|" + o.artist + "|" + (o.art || "").length; if (key === mediaKey) delete o.art; mediaKey = key; for (const h of shown()) if (needs(h, "mediaTile")) h.post(o); } finally { mediaBusy = false; }
});
let mouseLast = new Map(), mouseBusy = false;
const wantsMouse = (h) => { const w = lib.find(h.id), v = s.values[h.id] || {}; return !!w && (w.manifest.mouse === true || !!s.pet || s.depth > 0 || s.weatherAll || (!!v.layer && v.layer !== "none") || !!v.mix); };
const mouseTimer = every(33, async () => {
  if (mouseBusy) return; mouseBusy = true;
  try {
    const m = await desktop.pointer(); if (!m) return;
    for (const h of shown()) {
      if (!wantsMouse(h)) continue; const a = h.slot.area, inside = m.over && m.x >= a.x && m.y >= a.y && m.x < a.x + a.width && m.y < a.y + a.height;
      const o = inside ? { type: "mouse", inside: true, down: m.down, x: m.x - a.x, y: m.y - a.y } : { type: "mouse", inside: false, down: false }, k = JSON.stringify(o); if (mouseLast.get(h) !== k) { mouseLast.set(h, k); h.post(o); }
    }
  } finally { mouseBusy = false; }
});
function feeds() {
  const list = exiting ? [] : shown(), turn = (t, on, stop) => { if (on && !t.on) t.start(); else if (!on && t.on) { t.stop(); if (stop) stop(); } };
  turn(audioTimer, list.some(wantsAudio), sensors.audioStop);
  if (list.some((h) => needs(h, "systemTile")) && !systemTimer.on) sensors.system();
  turn(systemTimer, list.some((h) => needs(h, "systemTile")));
  turn(mediaTimer, list.some((h) => needs(h, "mediaTile")), () => { mediaKey = null; });
  turn(mouseTimer, hasIcons && !env.wayland && list.some(wantsMouse), () => { mouseLast = new Map(); });
  pushPomodoro();
}

// ================================================================== Pomodoro und Fokus-Modus
const pomo = { sum: 0, at: 0, phase: 0, get running() { return this.at > 0; }, get ms() { return this.sum + (this.at ? Date.now() - this.at : 0); } };
const pomoTimer = every(1000, () => { const p = pomoPhase(); if (p.i !== pomo.phase) { pomo.phase = p.i; notify(text({ focus: "pomodoroFocus", long: "pomodoroLong" }[p.kind] || "pomodoroShort"), true); } });
const pomoWall = () => monitors().map((m) => wallpaperFor(m.key)).find((id) => { const w = lib.find(id); return w && lib.hasTile(w, "pomodoroTile", s.values[id]); }) || null;
function pomoPhase() {
  let t = {}; try { t = JSON.parse(s.values[pomoWall()].layout).tiles.find((x) => x.type === "pomodoro") || {}; } catch { /* Standardzeiten */ }
  const n = (k, d) => (Number.isFinite(t[k]) ? Math.max(1, Math.min(180, Math.round(t[k]))) : d), work = n("work", 25), short = n("short", 5), long = n("long", 15), rounds = n("rounds", 4);
  const total = (rounds * work + (rounds - 1) * short + long) * 60, el = pomo.ms / 1000; let r = el % total, i = Math.floor(el / total) * rounds * 2;
  for (let k = 0; k < rounds; k++) { if (r < work * 60) return { i, kind: "focus" }; r -= work * 60; i++; const last = k === rounds - 1, b = (last ? long : short) * 60; if (r < b) return { i, kind: last ? "long" : "short" }; r -= b; i++; }
  return { i, kind: "focus" };
}
function pomodoro(action) {
  if (action === "reset") { pomo.sum = 0; pomo.at = 0; } else {
    if (!pomoWall() && !pomo.running) { notify(text("pomodoroNoTile")); return; }
    if (pomo.running) { pomo.sum = pomo.ms; pomo.at = 0; } else pomo.at = Date.now();
  }
  pomo.phase = pomoPhase().i; if (pomo.running) pomoTimer.start(); else pomoTimer.stop(); pushPomodoro(); menu();
}
function pushPomodoro() { for (const h of shown()) if (needs(h, "pomodoroTile")) h.post({ type: "pomodoro", running: pomo.running, elapsed: Math.round(pomo.ms) }); }

let focusPhase = 0;
const phaseOf = (f) => { const el = Math.max(0, f.held || Date.now() - f.start), w = f.work * 60000, r = f.rest * 60000; return Math.floor(el / (w + r)) * 2 + (el % (w + r) < w ? 0 : 1); };
const focusTimer = every(1000, () => { if (!s.focus) return; const p = phaseOf(s.focus); if (p !== focusPhase) { focusPhase = p; notify(text(p % 2 ? "pomodoroShort" : "pomodoroFocus"), true); } });
function setFocus(o) {
  const n = (k, lo, hi) => (o && Number.isFinite(o[k]) ? Math.max(lo, Math.min(hi, Math.floor(o[k]))) : lo);
  s.focus = o && o.start > 0 ? { start: n("start", 0, 1e15), work: n("work", 1, 180), rest: n("rest", 1, 180), held: n("held", 0, 1e15) } : null;
  focusPhase = s.focus ? phaseOf(s.focus) : 0; if (s.focus && !s.focus.held) focusTimer.start(); else focusTimer.stop();
  for (const h of hosts.values()) h.post({ type: "focus", focus: s.focus });
  menu();
}

// ================================================================== Wetter, Tag und Nacht
const wx = { last: null, at: 0, busy: false }, wantsWeather = () => s.weatherAll || Object.values(s.values).some(lib.wantsWeather);
async function updateWeather(force) {
  if (!wantsWeather()) { wx.last = null; wx.at = 0; return; }
  if (wx.busy || exiting || (!force && (Date.now() - wx.at < 900000 || !shown().length))) return;
  wx.busy = true; wx.at = Date.now();
  try { const o = await weather(s.weatherCity, lang); if (o && !exiting) { wx.last = o; for (const h of hosts.values()) h.post(o); } } catch (e) { log("Weather: " + e.message); } finally { wx.busy = false; }
}
let dayNow = null;
function dayNight(force) {
  const d = s.dayNight; if (!d.enabled || exiting) return;
  const at = (v, f) => { const m = /^(\d{1,2}):(\d\d)$/.exec(v || ""); return m ? +m[1] + m[2] / 60 : f; }, now = new Date(), h = now.getHours() + now.getMinutes() / 60, a = at(d.dayStart, 7), b = at(d.nightStart, 19), day = a === b || (a < b ? h >= a && h < b : h >= a || h < b);
  if (!force && dayNow === day) return; dayNow = day;
  const id = day ? d.day : d.night; if (!lib.find(id)) return;
  s.defaultWallpaper = id; s.monitorWallpapers = {}; save(); sync();
}
const minute = every(20000, () => { dayNight(); updateWeather(); });
function setDayNight(o) {
  const d = s.dayNight;
  if (typeof o.enabled === "boolean") d.enabled = o.enabled;
  for (const k of ["day", "night"]) if (lib.find(o[k])) d[k] = o[k];
  for (const k of ["dayStart", "nightStart"]) if (/^\d{1,2}:\d\d$/.test(o[k] || "")) d[k] = o[k];
  if (d.enabled && s.playlist.enabled) { s.playlist.enabled = false; playlistTimer(); } // nur eines von beiden kann das Wallpaper bestimmen
  save(); if (d.enabled) dayNight(true); state();
}
const accent = () => { try { const c = systemPreferences.getAccentColor(); if (/^[0-9a-f]{6}/i.test(c || "")) return "#" + c.slice(0, 6); } catch { /* nicht verfügbar */ } return "#3584e4"; };

// ================================================================== Aktionen
function apply(id, values, monitor) {
  if (!lib.find(id)) return;
  if (store.isObj(values)) s.values[id] = values;
  s.span = monitor === "span";
  if (!monitor || monitor === "all" || monitor === "span") { s.defaultWallpaper = id; s.monitorWallpapers = {}; } else s.monitorWallpapers[monitor] = id;
  s.paused = false; save();
  for (const [key, h] of hosts) if (h.id === id && (!monitor || monitor === "all" || monitor === "span" || monitor === key)) h.reload();
  sync(); playlistTimer(); menu(); updateWeather();
}
function setValues(id, values) {
  if (!store.isObj(values)) return; s.values[id] = values; save();
  const w = lib.find(id); if (!w) return;
  for (const h of hosts.values()) if (h.id === id) { const u = urlFor(w, h.slot); if (h.url !== u) h.navigate(u); }
  updateWeather(); feeds();
}
function stop(monitor) { if (!monitor || monitor === "all" || monitor === "span") { s.defaultWallpaper = null; s.monitorWallpapers = {}; } else s.monitorWallpapers[monitor] = ""; save(); sync(); menu(); }
function setPaused(p) { s.paused = !!p; save(); updatePause(); status(); menu(); }
const items = () => [...new Set(s.playlist.items)].filter((id) => lib.find(id));
let plTimer = null;
function playlistTimer() { clearInterval(plTimer); plTimer = null; const p = s.playlist; if (!exiting && p.enabled && p.interval > 0 && items().length > 1) plTimer = setInterval(() => { if (!s.paused) step(1); }, Math.min(2 ** 31 - 1, p.interval * 60000)); }
function step(dir, quiet) {
  const list = items(), n = list.length, p = s.playlist; if (!n) return;
  const cur = ((p.position % n) + n) % n;
  if (dir > 0 && p.shuffle && n > 1) { let k; do k = Math.floor(Math.random() * n); while (k === cur); p.position = k; } else p.position = (((cur + dir) % n) + n) % n;
  s.monitorWallpapers = {}; s.defaultWallpaper = list[p.position];
  const all = monitors(); if (p.perMonitor && all.length > 1) all.forEach((m, i) => { s.monitorWallpapers[m.key] = list[(p.position + i) % n]; });
  save(); if (quiet) return; sync(); playlistTimer();
}
function setPlaylist(o) {
  const p = s.playlist, was = p.enabled;
  if (Array.isArray(o.items)) p.items = [...new Set(o.items.filter((x) => typeof x === "string" && x))];
  for (const k of ["enabled", "shuffle", "perMonitor"]) if (typeof o[k] === "boolean") p[k] = o[k];
  if (Number.isFinite(o.interval)) p.interval = Math.max(0, Math.floor(o.interval));
  if (p.enabled && !was && s.dayNight.enabled) { s.dayNight.enabled = false; state(); }
  save(); menu(); if (p.enabled && !was && items().length) step(0); else playlistTimer();
}
function next(dir) {
  if (items().length > 1) { step(dir); return; }
  const cat = (w) => w.manifest.category || "Eigene", rank = (w) => { const i = ORDER.indexOf(cat(w)); return i < 0 ? 100 : i; };
  const list = [...lib.all()].sort((a, b) => rank(a) - rank(b) || cat(a).localeCompare(cat(b)) || lib.nameOf(a, lang).localeCompare(lib.nameOf(b, lang), lang)).map((w) => w.id); if (!list.length) return;
  const i = list.indexOf(s.defaultWallpaper || monitors().map((m) => wallpaperFor(m.key)).find(Boolean));
  apply(list[i < 0 ? (dir > 0 ? 0 : list.length - 1) : (i + dir + list.length) % list.length], null, "all");
}

const DO = { next: () => next(1), prev: () => next(-1), pause: () => setPaused(!s.paused), gallery: () => showGallery(), pomodoro: () => pomodoro("toggle") };
let hkStatus = {};
function hotkeys(off) {
  globalShortcut.unregisterAll(); hkStatus = {}; if (off || !s.hotkeysEnabled || env.wayland) return;
  for (const k of Object.keys(DO)) { const c = s.hotkeys[k]; if (!c) continue; try { hkStatus[k] = globalShortcut.register(c.replace(/\b(Win|Meta)\b/, "Super"), DO[k]); } catch { hkStatus[k] = false; } }
}
const postHotkeys = () => post({ type: "hotkeys", hotkeys: s.hotkeys, hotkeyStatus: hkStatus, hotkeysEnabled: s.hotkeysEnabled });

// ------------------------------------------------------------------ Autostart (freedesktop.org: ~/.config/autostart)
const startFile = path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config"), "autostart", "asciilive.desktop");
const target = () => process.env.APPIMAGE || process.execPath; // TryExec: Ist das Programm gelöscht, übergeht der Desktop den Eintrag
const program = () => { const q = (x) => '"' + x.replace(/(["\\$`])/g, "\\$1") + '"'; return process.env.APPIMAGE ? q(process.env.APPIMAGE) : q(process.execPath) + (app.isPackaged ? "" : " " + q(app.getAppPath())); };
function autostart(on) {
  if (!on) { fs.rmSync(startFile, { force: true }); return; }
  fs.mkdirSync(path.dirname(startFile), { recursive: true });
  fs.writeFileSync(startFile, "[Desktop Entry]\nType=Application\nName=AsciiLive\nComment=ASCII live wallpapers\nExec=" + program().replace(/%/g, "%%") + " --hidden\nIcon=asciilive" + (/["\\]/.test(target()) ? "" : "\nTryExec=" + target()) + "\nTerminal=false\nX-GNOME-Autostart-enabled=true\nX-GNOME-Autostart-Delay=3\n");
}

function setting(key, v) {
  debug(() => "Setting " + key + " = " + JSON.stringify(support.clean(key, v)));
  const bool = (d) => (typeof v === "boolean" ? v : d), str = (d) => (typeof v === "string" ? v : d);
  switch (key) {
    case "autostart": try { autostart(v === true); } catch (e) { toast(text("autostartFailed") + e.message); } return;
    case "pauseOnFullscreen": case "pauseWhenCovered": case "pauseOnBattery": case "checkUpdates": s[key] = bool(true); break;
    case "performance": case "colorTheme": case "pet": s[key] = str(""); save(); sync(); return;
    case "theme": s.theme = str("system"); nativeTheme.themeSource = ["dark", "light"].includes(s.theme) ? s.theme : "system"; break;
    case "language": s.language = str("auto"); setLang(); save(); state(); sync(); menu(); return;
    case "hotkeysEnabled": s.hotkeysEnabled = bool(true); save(); hotkeys(); postHotkeys(); return;
    case "depth": s.depth = Math.max(0, Math.min(1.5, parseFloat(v) || 0)); save(); sync(); return;
    case "trueBlack": s.trueBlack = bool(false); save(); sync(); return;
    case "seasonAll": s.seasonAll = bool(false); save(); sync(); return;
    case "weatherAll": s.weatherAll = bool(false); save(); sync(); updateWeather(true); return;
    case "weatherCity": s.weatherCity = str("").trim().slice(0, 80); save(); updateWeather(true); return;
    case "debugLog": s.debugLog = support.detail = bool(false); if (s.debugLog) sampleTimer.start(); else sampleTimer.stop(); break;
    case "focus": setFocus(v); break;
    case "focusWork": case "focusRest": s[key] = Math.max(1, Math.min(180, Math.floor(+v) || 25)); break;
    case "userNetwork": s.userNetwork = bool(false); save(); app.once("quit", () => env.restart(process.argv.slice(app.isPackaged ? 1 : 2).filter((a) => a !== "--hidden"))); quit(); return; // die Netzsperre ist eine Startoption
    default: return;
  }
  save();
}

// ================================================================== Dateien
const parent = () => (gallery && !gallery.isDestroyed() ? gallery : undefined);
const rescan = (select) => { lib.scan(); state(select); sync(); menu(); };
let importing = null;
const progress = (name, percent, done) => post({ type: "import", name, percent, done });
async function importFiles(files) {
  if (!files.length || importing) return; const ctl = (importing = new AbortController()); let photo = null, video = null; const errors = [];
  for (const f of files) {
    if (ctl.signal.aborted) break; const name = path.basename(f);
    try {
      if (!importer.isVideo(f)) { photo = photo || importer.photo(f); continue; }
      progress(name, 0, false); const id = await importer.video(f, (p) => progress(name, p, false), ctl.signal, text("videoUnsupported")); video = video || id;
    } catch (e) { if (ctl.signal.aborted) break; errors.push(name + ": " + e.message); }
  }
  importing = null; progress("", 100, true);
  if (video || photo) rescan(video || photo);
  if (video) post({ type: "openEditor", id: video }); else if (photo) toast(text("imported1"));
  if (errors.length) dialog.showMessageBox(parent(), { type: "warning", title: "ascii live", message: text("importErrorsAny"), detail: errors.join("\n") });
}
async function pick(title, name, ext) {
  const r = await dialog.showOpenDialog(parent(), { title, properties: ["openFile", "multiSelections"], filters: [{ name, extensions: ext }, { name: text("allFiles"), extensions: ["*"] }] });
  if (!r.canceled) importFiles(r.filePaths);
}
async function remove(id) {
  const w = lib.find(id); if (!w || w.source === "builtin" || path.dirname(path.resolve(w.folder)) !== path.resolve(dirs[w.source])) return;
  const r = await dialog.showMessageBox(parent(), { type: "question", title: "ascii live", message: text("confirmTrash", lib.nameOf(w, lang)), buttons: [text("trash"), text("cancel")], defaultId: 1, cancelId: 1 }); if (r.response !== 0) return;
  if (s.defaultWallpaper === id) s.defaultWallpaper = null;
  for (const k of Object.keys(s.monitorWallpapers)) if (s.monitorWallpapers[k] === id) s.monitorWallpapers[k] = "";
  delete s.values[id]; save(); post({ type: "release", id });
  try { await shell.trashItem(w.folder); } catch (e) { toast(text("deleteFailed") + e.message); }
  rescan();
}
async function saveAs(title, name, ext, label, write) {
  const r = await dialog.showSaveDialog(parent(), { title, defaultPath: name.replace(/[/\0]/g, "-") + "." + ext, filters: [{ name: label, extensions: [ext] }] }); if (r.canceled || !r.filePath) return null;
  try { write(r.filePath); return r.filePath; } catch (e) { toast(text("exportFailed") + e.message); return null; }
}
let clip = null;
async function clipData(m) {
  try {
    if (m.op === "begin") { if (clip) fs.closeSync(clip.fd); const file = path.join(app.getPath("temp"), "asciilive-" + process.pid + "-" + Date.now()); clip = { file, fd: fs.openSync(file, "wx", 0o600) }; } else if (m.op === "data" && clip && m.data) fs.writeSync(clip.fd, Buffer.from(m.data, "base64"));
    else if (m.op === "end" && clip) {
      const c = clip, ext = m.ext === "gif" ? "gif" : "mp4"; clip = null; fs.closeSync(c.fd);
      const dir = path.join(app.getPath("videos"), "AsciiLive"); fs.mkdirSync(dir, { recursive: true });
      const out = await saveAs(text("clipTitle"), path.join(dir, "AsciiLive " + String(m.name || "clip").replace(/[/\0]/g, "-")), ext, ext.toUpperCase(), (f) => fs.copyFileSync(c.file, f)); fs.rmSync(c.file, { force: true }); if (out) shell.showItemInFolder(out);
    }
  } catch (e) { clip = null; toast(text("exportFailed") + e.message); }
}
let fetching = false;
async function install(id, name) {
  if (fetching || importing) return; fetching = true; progress(name, 0, false);
  try { const full = await community(id, (p) => progress(name, p, false)); progress("", 100, true); for (const h of hosts.values()) if (h.id === full) h.reload(); rescan(full); toast(text("communityDone")); } catch (e) { log("Community: " + e.message); progress("", 100, true); toast(text("communityFailed")); } finally { fetching = false; }
}

// ================================================================== Leistung, Updates, Meldungen
const perfTimer = every(1000, async () => {
  if (!parent()) { perfTimer.stop(); return; }
  let cpu = 0, own = 0, ram = 0, ownRam = 0, procs = 0;
  for (const p of app.getAppMetrics()) { const c = p.cpu.percentCPUUsage, m = pss(p.pid) || p.memory.workingSetSize / 1024; procs++; cpu += c; ram += m; if (p.type === "Browser") { own += c; ownRam += m; } }
  if (layer && layer.proc) for (const pid of tree(layer.proc.pid)) { procs++; ram += pss(pid); cpu += ticks(pid); }
  const r = (v) => Math.round(v * 10) / 10; post({ type: "perf", cpu: r(cpu), appCpu: r(own), webCpu: r(cpu - own), ram: r(ram), appRam: r(ownRam), webRam: r(ram - ownRam), procs, running: shown().length, total: hosts.size, fps: store.fps(s) });
});
/** Anteiliger Speicher in MB: gemeinsam benutzte Seiten zählen nicht mehrfach */
const pss = (pid) => { try { return +/^Pss:\s+(\d+)/m.exec(fs.readFileSync("/proc/" + pid + "/smaps_rollup", "utf8"))[1] / 1024; } catch { return 0; } };
const seen = new Map();
const ticks = (pid) => { try { const f = fs.readFileSync("/proc/" + pid + "/stat", "utf8").split(") ")[1].split(" "), t = (+f[11] + +f[12]) / 100, now = Date.now() / 1000, l = seen.get(pid); seen.set(pid, [t, now]); return l ? Math.max(0, ((t - l[0]) / (now - l[1])) * 100 / os.cpus().length) : 0; } catch { return 0; } };
const tree = (pid) => { const out = [pid]; try { for (const t of fs.readdirSync("/proc/" + pid + "/task")) for (const c of fs.readFileSync("/proc/" + pid + "/task/" + t + "/children", "utf8").trim().split(/\s+/)) if (c) out.push(...tree(+c)); } catch { /* beendet */ } return out; };

// ------------------------------------------------------------------ Debug-Protokoll und Support-Datei
const memory = () => { const list = app.getAppMetrics(); return Math.round(list.reduce((n, p) => n + (pss(p.pid) || p.memory.workingSetSize / 1024), 0)) + " MB in " + list.length + " processes"; };
/** Einmal pro Minute, nur mit Debug-Protokoll. Die CPU-Werte von Electron gelten seit der letzten Abfrage; mit offener Leistungsanzeige also nur kurz. */
const sampleTimer = every(60000, () => debug(() => "CPU " + app.getAppMetrics().reduce((n, p) => n + p.cpu.percentCPUUsage, 0).toFixed(1) + " %, memory " + memory() + ", " + shown().length + " of " + hosts.size + " wallpapers running"));
async function supportFile() {
  const live = ["Mode: " + mode + (hasIcons ? ", below the icon window" : ""), "Paused by hand: " + s.paused + ", hidden monitors: " + ([...hiddenOn].join(", ") || "none"), "Hotkeys taken by other programs: " + (Object.keys(hkStatus).filter((k) => !hkStatus[k]).join(", ") || "none"), "Tray icon: " + (tray ? "yes" : "no")];
  for (const [key, h] of hosts) live.push(key + ": " + h.id + ", " + (!h.alive ? "closed" : !h.ready ? "starting" : h.paused ? "paused" : "running") + ", " + h.slot.area.width + "x" + h.slot.area.height + " at " + h.slot.area.x + "," + h.slot.area.y);
  live.push("Memory: " + memory());
  const f = await support.file(s, live); shell.showItemInFolder(f); if (path.dirname(f) !== support.folder) notify(text("supportDone"));
}

async function checkUpdates(manual) {
  if (checking || updating || exiting) return; checking = true; let rel;
  try { rel = await latest(app.getVersion()); } catch (e) { log("Update check: " + e.message); if (manual) notify(text("updateFailed")); return; } finally { checking = false; }
  if (!rel) { if (manual) notify(text("upToDate", app.getVersion())); return; }
  if (!manual && (rel.tag === s.skippedVersion || rel.tag === snoozed)) return;
  updating = true;
  try {
    const notes = rel.notes.replace(/[*_`#>]/g, "").replace(/\n{3,}/g, "\n\n").trim();
    const r = await dialog.showMessageBox(parent(), { type: "info", title: text("updateTitle"), message: text("updateText", rel.version, app.getVersion()), detail: notes.length > 900 ? notes.slice(0, 900).replace(/\s+\S*$/, "") + " …" : notes, buttons: [text("updateDownload"), text("updateLater"), text("updateSkip")], defaultId: 0, cancelId: 1, noLink: true });
    if (r.response === 0) shell.openExternal(rel.url); else if (r.response === 2) { s.skippedVersion = rel.tag; save(); } else snoozed = rel.tag;
  } finally { updating = false; }
}
const toast = (t) => post({ type: "toast", text: t });
function notify(t, always) { if (!always && parent() && gallery.isVisible()) toast(t); else if (Notification.isSupported()) new Notification({ title: "ascii live", body: t, icon }).show(); }

// ================================================================== Galerie
const post = (o) => { if (parent()) gallery.webContents.send("msg", o); };
const monitorList = () => monitors().map((m) => ({ id: m.key, label: m.label, primary: m.primary, x: m.area.x, y: m.area.y, w: m.area.width, h: m.area.height, wallpaper: (lib.find(wallpaperFor(m.key)) || {}).id || null, paused: s.paused || hiddenOn.has(m.key) }));
const status = () => post({ type: "status", monitors: monitorList(), paused: s.paused, span: s.span });
function state(select) {
  post({
    type: "state", platform: "linux", select: select || null, version: app.getVersion(), lang, paused: s.paused, span: s.span, monitors: monitorList(), store: false, accent: accent(), loc: null,
    linux: { hotkeys: !env.wayland, span: mode === "x11" },
    wallpapers: lib.all().map((w) => ({ id: w.id, source: w.source, url: w.url, manifest: w.manifest, values: s.values[w.id] || {} })),
    settings: { autostart: fs.existsSync(startFile), ...Object.fromEntries(["pauseOnFullscreen", "pauseWhenCovered", "pauseOnBattery", "performance", "language", "theme", "checkUpdates", "hotkeysEnabled", "colorTheme", "pet", "trueBlack", "seasonAll", "weatherAll", "weatherCity", "focus", "focusWork", "focusRest", "userNetwork", "debugLog"].map((k) => [k, s[k]])), depth: String(s.depth) },
    dayNight: { ...s.dayNight, bySun: false }, hotkeys: s.hotkeys, hotkeyStatus: hkStatus, playlist: { ...s.playlist, items: items() },
  });
}
const CMD = {
  init: () => state(), apply: (m) => apply(m.id, m.values, m.monitor), values: (m) => setValues(m.id, m.values), stop: (m) => stop(m.monitor), pause: (m) => setPaused(m.value), setting: (m) => setting(m.key, m.value),
  importPhoto: () => pick(text("pickPhotos"), text("images"), importer.PHOTO), importVideo: () => pick(text("pickVideos"), text("videos"), importer.VIDEO), importCancel: () => importing && importing.abort(),
  importFiles: (m, files) => importFiles(files.filter((f) => { try { return fs.statSync(f).isFile(); } catch { return false; } })), delete: (m) => remove(m.id), rescan: () => rescan(), checkUpdates: () => checkUpdates(true),
  openFolder: (m) => { const p = m.target === "user" ? dirs.user : m.target === "clips" ? path.join(app.getPath("videos"), "AsciiLive") : (lib.find(m.target) || {}).folder; if (p && fs.existsSync(p)) shell.openPath(p); },
  playlist: (m) => store.isObj(m.playlist) && setPlaylist(m.playlist), playlistStep: (m) => step(m.dir === -1 ? -1 : 1), dayNight: (m) => store.isObj(m.dayNight) && setDayNight(m.dayNight), pomodoro: (m) => pomodoro(m.action),
  supportFile, openLogs: () => { fs.mkdirSync(support.folder, { recursive: true }); shell.openPath(support.folder); },
  hotkey: (m) => { if (m.action in DO) { s.hotkeys[m.action] = String(m.combo || "").trim(); save(); hotkeys(); postHotkeys(); } }, hotkeyRecord: (m) => { hotkeys(!!m.on); if (!m.on) postHotkeys(); }, hotkeysReset: () => { s.hotkeys = { ...store.HOTKEYS }; save(); hotkeys(); postHotkeys(); },
  perf: (m) => { if (m.on) perfTimer.start(); else perfTimer.stop(); }, clip: clipData, community: () => shell.openExternal("https://samet04.github.io/AsciiLive/" + (lang === "de" ? "de/" : "") + "community/"), communityInstall: (m) => install(String(m.id), String(m.name || m.id)),
  exportLayout: async (m) => { if (await saveAs(text("exportTitle"), path.join(app.getPath("documents"), String(m.name || "layout")), "asciilive", text("layoutFiles"), (f) => fs.writeFileSync(f, String(m.json)))) toast(text("exported")); },
};
ipcMain.on("cmd", (e, json, files) => {
  const f = e.senderFrame; if (!parent() || e.sender !== gallery.webContents || !f || f.parent || !f.url.startsWith("https://" + lib.HOST.ui + "/")) return; // Befehle nimmt die App nur von der Galerie an
  let m; try { m = JSON.parse(json); } catch { return; }
  const run = m && Object.prototype.hasOwnProperty.call(CMD, m.cmd) && CMD[m.cmd]; if (run && !["clip", "perf", "values"].includes(m.cmd)) debug(() => ["Gallery:", m.cmd, m.id, m.monitor].filter((x) => typeof x === "string").join(" ")); // nie den Inhalt der Nachricht
  if (run) Promise.resolve().then(() => run(m, files || [])).catch((x) => log(m.cmd + ": " + (x.stack || x)));
});
function showGallery() {
  if (parent()) { if (gallery.isMinimized()) gallery.restore(); gallery.show(); gallery.focus(); return; }
  const wa = screen.getPrimaryDisplay().workArea;
  gallery = new BrowserWindow({ width: Math.min(1320, wa.width), height: Math.min(840, wa.height), minWidth: 720, minHeight: 480, title: "ascii live", icon, backgroundColor: nativeTheme.shouldUseDarkColors ? "#0f0f10" : "#f7f7f8", autoHideMenuBar: true, webPreferences: PREFS(["--asciilive-gallery"]) });
  gallery.setMenu(null); gallery.on("page-title-updated", (e) => e.preventDefault()); guard(gallery.webContents, lib.HOST.ui, "Gallery");
  const quiet = (p) => () => gallery.webContents.executeJavaScript(`document.documentElement.toggleAttribute("data-away",${p})`).catch(() => {});
  gallery.on("minimize", quiet(true)); gallery.on("restore", quiet(false)); gallery.on("closed", () => { gallery = null; perfTimer.stop(); hotkeys(); });
  gallery.loadURL("https://" + lib.HOST.ui + "/gallery.html").catch((e) => log("Gallery: " + e.message));
}

// ================================================================== Menü: am Symbol in der Leiste und per Rechtsklick auf das Wallpaper
function entries(full) {
  const any = monitors().some((m) => wallpaperFor(m.key)), sep = { type: "separator" };
  const choose = (monitor) => { const cur = monitor === "span" ? (s.span ? s.defaultWallpaper : null) : s.span ? null : monitor === "all" ? s.defaultWallpaper : wallpaperFor(monitor); return [...lib.all()].sort((a, b) => lib.nameOf(a, lang).localeCompare(lib.nameOf(b, lang), lang)).map((w) => ({ label: lib.nameOf(w, lang), type: "checkbox", checked: w.id === cur, click: () => apply(w.id, null, monitor) })).concat([sep, { label: text("off"), type: "checkbox", checked: !cur, click: () => stop(monitor) }]); };
  const all = monitors(), list = [{ label: text("openGallery"), click: showGallery }, { label: text(s.paused ? "resume" : "pause"), enabled: any, click: () => setPaused(!s.paused) }, { label: text("nextWallpaper"), click: () => next(1) }];
  if (full && s.playlist.items.length) list.push({ label: text("playlist"), type: "checkbox", checked: s.playlist.enabled, click: () => { setPlaylist({ enabled: !s.playlist.enabled }); state(); } });
  if (pomoWall() || pomo.ms) { list.push({ label: text(pomo.running ? "pomodoroPause" : "pomodoroStart"), click: () => pomodoro("toggle") }); if (pomo.ms) list.push({ label: text("pomodoroReset"), click: () => pomodoro("reset") }); }
  list.push({ label: text(s.focus ? "focusStop" : "focusStart"), enabled: any || !!s.focus, click: () => { setFocus(s.focus ? null : { start: Date.now(), work: s.focusWork, rest: s.focusRest }); save(); state(); } });
  if (full) {
    if (all.length < 2) list.push({ label: text("wallpaper"), submenu: choose("all") });
    else { list.push({ label: text("allMonitors"), submenu: choose("all") }); if (mode === "x11") list.push({ label: text("spanMonitors"), submenu: choose("span") }); for (const m of all) list.push({ label: m.label + (m.primary ? " (" + text("primary") + ")" : ""), submenu: choose(m.key) }); }
    list.push({ label: text("reembed"), click: () => sync(true) }, { label: text("checkUpdates"), click: () => checkUpdates(true) }, { label: text("supportFile"), click: () => supportFile().catch((e) => log("Support file: " + e.message)) }); // auch hier, falls sich die Galerie nicht öffnet
  }
  return list.concat([sep, { label: text("exit"), click: quit }]);
}
function menu() { if (tray) tray.setContextMenu(Menu.buildFromTemplate(entries(true))); }
let picks = [];
function popup(h) {
  if (h.menu) { picks = entries(false); h.menu(picks.map((e, id) => (e.type === "separator" ? { sep: true } : { id, label: e.label, on: e.enabled !== false }))); return; }
  Menu.buildFromTemplate(entries(false)).popup({ window: h.win });
}

// ================================================================== Start und Ende
async function missingLayer() {
  const r = await dialog.showMessageBox({ type: "info", title: "ascii live", message: text("layerMissing"), buttons: [text("guide"), text("cancel")], defaultId: 0, cancelId: 1 });
  if (r.response === 0) shell.openExternal(REPO + "/blob/main/docs/LINUX.md#sway-hyprland-cosmic-and-similar");
}
function quit() {
  if (exiting) return; exiting = true; save(); globalShortcut.unregisterAll(); sensors.audioStop();
  support.end(); sampleTimer.stop();
  for (const t of [mouseTimer, watch, minute, audioTimer, systemTimer, mediaTimer, pomoTimer, focusTimer, perfTimer]) t.stop(); clearInterval(plTimer);
  for (const h of hosts.values()) h.close(); hosts.clear(); if (layer) layer.stop(); if (web) web.close(); app.quit(); setTimeout(() => app.exit(0), 1500).unref();
}

async function start(args) {
  setLang(); nativeTheme.themeSource = ["dark", "light"].includes(s.theme) ? s.theme : "system";
  const ses = session.defaultSession;
  server.install(ses, s.userNetwork);
  ses.setPermissionRequestHandler((_, p, done) => done(false)); ses.setPermissionCheckHandler(() => false); ses.on("will-download", (e) => e.preventDefault()); ses.setSpellCheckerEnabled(false);
  lib.scan(); if (s.debugLog) sampleTimer.start();
  info(lib.all().length + " wallpapers, mode " + mode + (mode === "layer" ? "" : ", " + monitors().length + " monitor(s): " + monitors().map((m) => m.key + " " + m.area.width + "x" + m.area.height + " " + Math.round((m.area.width / m.dip.width) * 100) + " %").join("; ")));
  if (mode === "layer") {
    web = await server.local(s.userNetwork); let fails = 0;
    layer = new Layer({
      onMonitors: () => { sync(true); status(); menu(); }, onPick: (i) => { if (picks[i] && picks[i].click) picks[i].click(); },
      onExit: (code) => { for (const h of hosts.values()) h.closed = true; hosts.clear(); if (exiting) return; if (code === 3 || code === 4 || code === -1) { missingLayer(); return; } if (fails++ < 5) setTimeout(() => layer.start(), 2000); },
    });
    layer.start();
  } else {
    let t = 0; const change = () => { info("Monitors changed"); clearTimeout(t); t = setTimeout(() => { sync(true); status(); menu(); }, 1200); };
    screen.on("display-added", change); screen.on("display-removed", change); screen.on("display-metrics-changed", (_, d, what) => { if (what.some((x) => x !== "workArea")) change(); });
    if (mode === "x11") await desktop.connect();
  }
  app.on("child-process-gone", (_, d) => { if (d.type === "GPU" && d.reason !== "clean-exit") { log("GPU: " + d.reason); setTimeout(() => { for (const h of hosts.values()) h.reload(); if (parent()) gallery.reload(); }, 1500); } });
  if (s.playlist.enabled && s.playlist.interval <= 0 && items().length > 1) step(1, true);
  dayNight(); sync(); playlistTimer(); setFocus(s.focus); hotkeys(); watch.start(); minute.start(); updateWeather();
  powerMonitor.on("resume", () => { updateWeather(true); dayNight(); });
  try { tray = new Tray(nativeImage.createFromPath(path.join(path.dirname(icon), "tray.png"))); tray.setToolTip("ascii live"); tray.on("click", showGallery); menu(); } catch (e) { log("Tray icon: " + e.message); }
  setTimeout(() => { if (s.checkUpdates) checkUpdates(false); setInterval(() => { if (s.checkUpdates) checkUpdates(false); }, 6 * 3600000); }, 15000);
  if (first || !args.includes("--hidden")) showGallery();
  if (first) save();
}

module.exports = { start, quit, showGallery, settings: s, mode, sync, hosts: () => hosts, monitors };
