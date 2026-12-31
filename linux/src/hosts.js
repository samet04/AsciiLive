// Ein Wallpaper auf einem Monitor. Zwei Bauarten mit denselben Methoden: ein Electron-Fenster (X11, XWayland) oder eine Ebene
// in layer.py (Sway, Hyprland, COSMIC …).
"use strict";
const fs = require("fs"), path = require("path"), { spawn, execFileSync } = require("child_process"), { BrowserWindow } = require("electron"), desktop = require("./desktop"), { log, debug, clean, support } = require("./env"), { HOST } = require("./library");

const PREFS = (extra = []) => ({ preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: false, spellcheck: false, backgroundThrottling: false, additionalArguments: extra, devTools: !!process.env.ASCIILIVE_DEV });
const isPage = (url, only) => { try { const u = new URL(url); if (u.protocol === "about:") return true; return u.protocol === "https:" && (only ? u.hostname === only : Object.values(HOST).includes(u.hostname) && u.hostname !== HOST.media); } catch { return false; } };

/** Keine Seite kommt aus AsciiLive heraus: keine fremden Adressen, neuen Fenster, Downloads oder Rechte. */
function guard(wc, only, who) {
  wc.setWindowOpenHandler(() => ({ action: "deny" }));
  wc.on("will-frame-navigate", (e) => { if (!isPage(e.url, e.isMainFrame ? only : null)) e.preventDefault(); });
  wc.on("will-attach-webview", (e) => e.preventDefault());
  wc.setWebRTCIPHandlingPolicy("disable_non_proxied_udp");
  // Skriptfehler und blockierte Anfragen aus der Seite, nur mit Debug-Protokoll. Ohne ?…, denn dort stehen eigene Werte
  wc.on("console-message", (e) => { if (support.detail && (e.level === "error" || e.level === "warning") && !String(e.message).includes("escape its sandboxing")) debug(who + ", page: " + support.plain(String(e.message)).slice(0, 500) + " (" + support.plain(String(e.sourceId || "")) + ":" + e.lineNumber + ")"); });
  wc.on("render-process-gone", (_, d) => { if (d.reason === "clean-exit") return; log(who + ": " + d.reason + " (" + d.exitCode + ")"); setTimeout(() => { if (!wc.isDestroyed()) wc.reload(); }, 1500); });
}

class WindowHost {
  constructor(slot, id, { test = false, below = false, onLoad, onMenu }) {
    this.slot = slot; this.id = id; this.url = null; this.paused = false; this.test = test; this.ready = false;
    const b = slot.dip; // frame: true, weil Electron rahmenlosen Fenstern einen eigenen Schattenrand gibt; den echten Rahmen schaltet desktop.prepare ab
    const w = (this.win = new BrowserWindow({
      show: false, title: "ascii live wallpaper", backgroundColor: "#000000", webPreferences: PREFS(), autoHideMenuBar: true,
      ...(test ? { x: b.x + (b.width >> 3), y: b.y + (b.height >> 3), width: (b.width * 3) >> 2, height: (b.height * 3) >> 2 }
        : { ...b, type: "desktop", frame: true, resizable: false, movable: false, minimizable: false, maximizable: false, skipTaskbar: true, focusable: false, enableLargerThanScreen: true }),
    }));
    w.on("page-title-updated", (e) => e.preventDefault());
    this.xid = desktop.windowId(w);
    guard(w.webContents, null, "Wallpaper " + slot.label);
    w.webContents.on("did-finish-load", () => { debug(() => slot.key + ": " + this.id + " loaded after " + (Date.now() - this.at) + " ms"); this.ready = true; this.settled(); onLoad(this); });
    w.webContents.on("context-menu", () => onMenu(this));
    this.shown = this.show(b, below);
  }
  /** Erst zeigen, wenn das erste Bild da ist, sonst blitzt es schwarz */
  async show(b, below) {
    const w = this.win, { area } = this.slot;
    await Promise.all([this.test ? null : desktop.prepare(this.xid), new Promise((ok) => { w.once("ready-to-show", ok); setTimeout(ok, 5000); })]);
    if (w.isDestroyed()) return; if (this.test) { w.show(); return; }
    w.showInactive(); w.setBounds(b); await desktop.settle(this.xid, area, below);
    setTimeout(() => { if (!w.isDestroyed()) desktop.settle(this.xid, area, below); }, 1200);
  }
  get alive() { return !this.win.isDestroyed(); }
  navigate(url) { this.at = Date.now(); this.url = url; this.ready = false; this.win.loadURL(url).catch((e) => { if (e.errno !== -3) log("Loading: " + (e.code || "") + " " + support.plain(e.message)); }); }
  reload() { if (this.alive) this.win.webContents.reload(); }
  post(o) { if (this.alive && this.ready && !this.paused) this.win.webContents.send("msg", o); }
  pause(p) { if (this.paused === p) return; this.paused = p; if (this.ready) this.applyPause(); }
  /** Auch wer angehalten startet, soll ein Bild sehen: erst nach dem Aufbau der Szene anhalten */
  settled() { clearTimeout(this.late); this.fresh = true; this.late = setTimeout(() => { this.fresh = false; if (this.paused) this.applyPause(); }, 3000); }
  applyPause() { if (this.alive && !this.fresh) this.win.webContents.executeJavaScript(`window.AsciiLive && AsciiLive.setPaused && AsciiLive.setPaused(${this.paused})`).catch(() => {}); }
  close() { if (this.alive) this.win.destroy(); }
}

/**
 * Im Normalfall die unterste Ebene; ein neues Fenster liegt dort über Programmen wie swaybg oder hyprpaper. Bis Sway 1.9 war es
 * umgekehrt: Dort eine Ebene höher, die Reihenfolge in dieser Ebene sorgt dafür, dass Leisten sichtbar bleiben.
 */
function level() {
  if (process.env.ASCIILIVE_LAYER) return process.env.ASCIILIVE_LAYER;
  if (process.env.SWAYSOCK) try { const v = JSON.parse(execFileSync("swaymsg", ["-t", "get_version", "-r"], { timeout: 2000, env: clean() })); if (v.major === 1 && v.minor < 10) return "bottom"; } catch { /* dann die unterste */ }
  return "background";
}

/** Das Hilfsprogramm: ein Prozess für alle Monitore, gesprochen wird mit JSON-Zeilen. */
class Layer {
  constructor({ onMonitors, onExit, onPick }) { this.hosts = new Map(); this.onMonitors = onMonitors; this.onExit = onExit; this.onPick = onPick; this.monitors = null; }
  start() {
    const file = path.join(__dirname, "layer.py").replace("app.asar" + path.sep, "app.asar.unpacked" + path.sep);
    const p = (this.proc = spawn(process.env.ASCIILIVE_PYTHON || (fs.existsSync("/usr/bin/python3") ? "/usr/bin/python3" : "python3"), ["-u", file], { stdio: ["pipe", "pipe", "pipe"], env: { ...clean(), GDK_BACKEND: "wayland", ASCIILIVE_LAYER: level() } })); let buf = "", err = "";
    p.stdout.on("data", (d) => { buf += d; let i; while ((i = buf.indexOf("\n")) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); try { this.event(JSON.parse(l)); } catch { /* keine Nachricht */ } } });
    p.stderr.on("data", (d) => { err = (err + d).slice(-2000); });
    p.stdin.on("error", () => {});
    const end = (code) => { if (this.proc !== p) return; this.proc = null; if (err.trim()) log("layer.py: " + err.trim()); this.onExit(code); };
    p.on("error", () => end(-1)); p.on("exit", end);
  }
  stop() { const p = this.proc; this.proc = null; if (p) p.kill(); this.hosts.clear(); }
  send(o) { if (this.proc) this.proc.stdin.write(JSON.stringify(o) + "\n"); }
  event(e) {
    if (e.ev === "monitors") { this.monitors = e.list; this.onMonitors(e.list); return; }
    if (e.ev === "pick") return this.onPick(e.id);
    const h = this.hosts.get(e.key); if (!h) return;
    if (e.ev === "loaded") { h.ready = true; h.settled(); h.onLoad(h); } else if (e.ev === "menu") h.onMenu(h);
  }
}
class LayerHost {
  constructor(slot, id, { layer, map, onLoad, onMenu }) {
    Object.assign(this, { slot, id, layer, map, onLoad, onMenu, url: null, paused: false, ready: false, closed: false });
    layer.hosts.set(slot.key, this); this.send("open", { monitor: slot.index });
  }
  get alive() { return !this.closed && !!this.layer.proc; }
  send(op, o) { this.layer.send({ op, key: this.slot.key, ...o }); }
  navigate(url) { this.url = url; this.ready = false; this.send("url", { url: this.map(url) }); }
  reload() { this.ready = false; this.send("reload"); }
  post(o) { if (this.alive && this.ready && !this.paused) this.send("msg", { data: o }); }
  settled() { clearTimeout(this.late); this.fresh = true; this.late = setTimeout(() => { this.fresh = false; if (this.paused && this.alive) this.send("pause", { on: true }); }, 3000); }
  pause(p) { if (this.paused === p) return; this.paused = p; if (this.ready && !this.fresh) this.send("pause", { on: p }); }
  menu(items) { this.send("menu", { items }); }
  close() { if (this.closed) return; this.closed = true; this.send("close"); if (this.layer.hosts.get(this.slot.key) === this) this.layer.hosts.delete(this.slot.key); }
}

module.exports = { WindowHost, LayerHost, Layer, PREFS, guard };
