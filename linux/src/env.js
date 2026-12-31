// Woran läuft AsciiLive gerade? Pfade, Desktop-Umgebung und der Weg, ein Fenster hinter alles andere zu legen.
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), { execFileSync, spawn } = require("child_process");
const { app } = require("electron");

const root = app.isPackaged ? process.resourcesPath : path.join(__dirname, "..", "..");
const documents = () => { try { return app.getPath("documents"); } catch { return path.join(os.homedir(), "Documents"); } };
const dirs = {
  ui: path.join(root, "ui"),
  builtin: path.join(root, "wallpapers"),
  get data() { return app.getPath("userData"); },
  get user() { return path.join(documents(), "AsciiLive", "wallpapers"); },
  get community() { return path.join(documents(), "AsciiLive", "community"); },
};

const wayland = !!process.env.WAYLAND_DISPLAY || process.env.XDG_SESSION_TYPE === "wayland";
const desktop = ((process.env.XDG_CURRENT_DESKTOP || "") + ":" + (process.env.XDG_SESSION_DESKTOP || "")).toLowerCase();

/**
 * "x11":   Fenster vom Typ "Desktop" (_NET_WM_WINDOW_TYPE_DESKTOP). Unter GNOME und KDE mit Wayland geht das über XWayland genauso.
 * "layer": Sway, Hyprland, COSMIC und Verwandte kennen keine Desktop-Fenster, dafür Ebenen (wlr-layer-shell). Electron kann das
 *          nicht; dort zeigt ein kleines Hilfsprogramm (layer.py) die Wallpaper.
 */
function mode() {
  const forced = process.env.ASCIILIVE_MODE;
  if (forced === "x11" || forced === "layer" || forced === "window") return forced;
  if (!wayland) return "x11";
  if (process.env.SWAYSOCK || process.env.HYPRLAND_INSTANCE_SIGNATURE || process.env.NIRI_SOCKET) return "layer";
  return /sway|hyprland|river|niri|cosmic|labwc|wayfire|wlroots|miracle/.test(desktop) ? "layer" : "x11";
}

/** Steht im System ein Proxy? Dann löst er die Namen auf, und die Namenssperre des Browsers würde ihn selbst aussperren. */
function proxy() {
  for (const k of ["https_proxy", "HTTPS_PROXY", "all_proxy", "ALL_PROXY", "http_proxy", "HTTP_PROXY"]) if (process.env[k]) return true;
  try { const m = execFileSync("gsettings", ["get", "org.gnome.system.proxy", "mode"], { env: clean(), timeout: 700, stdio: ["ignore", "pipe", "ignore"] }).toString(); if (/manual|auto/.test(m)) return true; } catch { /* kein GNOME */ }
  try { const m = /ProxyType=(\d)/.exec(fs.readFileSync(path.join(os.homedir(), ".config/kioslaverc"), "utf8")); if (m && m[1] !== "0") return true; } catch { /* kein KDE */ }
  return false;
}

/** Das AppImage stellt seine eigenen Bibliotheken voran. Programme des Systems (python3, ffmpeg, parec …) sollen die nicht bekommen. */
function clean() {
  const e = { ...process.env }, dir = process.env.APPDIR; if (!dir) return e;
  for (const k of ["LD_LIBRARY_PATH", "PATH", "XDG_DATA_DIRS", "GSETTINGS_SCHEMA_DIR"]) if (e[k]) { e[k] = e[k].split(":").filter((x) => x && !x.startsWith(dir)).join(":"); if (!e[k]) delete e[k]; }
  return e;
}

/** Neu starten. Nicht mit app.relaunch: Dessen Helfer läuft aus dem AppImage heraus, das mit dem Beenden verschwindet. */
function restart(args) {
  app.releaseSingleInstanceLock();
  const image = process.env.APPIMAGE, env = clean(); if (image) { delete env.APPDIR; delete env.APPIMAGE; }
  spawn(image || process.execPath, app.isPackaged ? args : [app.getAppPath(), ...args], { detached: true, stdio: app.isPackaged ? "ignore" : "inherit", env }).unref();
}

module.exports = { clean, restart, root, dirs, wayland, desktop, mode, proxy, ...require("./support")(dirs, documents) };
