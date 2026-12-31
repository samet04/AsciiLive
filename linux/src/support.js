// Protokoll und Support-Datei, wie Support.cs unter Windows. Wichtiges und Fehler stehen immer im Protokoll, mit dem Debug-Protokoll auch,
// was die App im Einzelnen tut. Nie hinein gehören: Ort des Wetters, eigene Texte und Notizen, laufende Titel, Adressen der Wallpaper (darin
// stehen die Werte). Benutzername und Namen eigener Wallpaper werden beim Schreiben ersetzt.
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), { app } = require("electron");

const LIMIT = 2 << 20, t0 = Date.now();
const FREE = new Set(["text", "layout", "weatherCity", "city", "city1", "city2", "city3", "city4", "city5", "place", "name", "title", "label", "note", "notes", "src", "url", "date", "customChars"]);
const tag = (n) => { let h = 5381; for (const c of n) h = (Math.imul(h, 33) ^ c.codePointAt(0)) >>> 0; return "#" + (h & 0xffff).toString(16).padStart(4, "0"); };
const id = (x) => (x.startsWith("user/") ? "user/" + tag(x.slice(5)) : x);

module.exports = (dirs, documents) => {
  let own = [], last = { text: "", n: 0 }, detail = false;
  const folder = () => path.join(dirs.data, "logs"), file = () => path.join(folder(), "asciilive.log"), old = () => path.join(folder(), "asciilive.1.log"), marker = () => path.join(folder(), "running");
  const base = () => [[documents(), "%DOCUMENTS%"], [os.homedir(), "~"]].filter(([d]) => d && d.length > 3);

  function hide(t) {
    for (const [from, to] of base()) t = t.replaceAll(from, to);
    let user = ""; try { user = os.userInfo().username; } catch { /* unbekannt */ }
    if (user.length > 2) t = t.replace(new RegExp("(?<=/)" + user.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?=/)", "g"), "<user>");
    t = t.replace(/((?:~|%DOCUMENTS%))\/(?!\.|AsciiLive)[^\r\n"'|<>]+/g, "$1/…"); // Namen eigener Dateien, etwa beim Importieren
    for (const [from, to] of own) t = t.replaceAll(from, to);
    return t.replace(/((?<!\w)user\/|(?<![\w-])(?:foto|video)-(?!editor|template))(?!#)([^\s"'?&,;:/\\)<>|]+)/g, (_, a, b) => a + tag(b));
  }
  function write(kind, t) {
    if (!app.isPackaged || process.env.ASCIILIVE_DEBUG) console.error(t);
    try {
      t = hide(String(t)); last = last.text === t ? { text: t, n: last.n + 1 } : { text: t, n: 1 };
      if (last.n & (last.n - 1)) return; // immer dieselbe Meldung: nur beim 1., 2., 4., 8. … Mal schreiben
      fs.mkdirSync(folder(), { recursive: true });
      try { if (fs.statSync(file()).size > LIMIT) fs.renameSync(file(), old()); } catch { /* noch keins da */ }
      const d = new Date(), local = new Date(d - d.getTimezoneOffset() * 60000).toISOString().replace("T", " ").slice(0, 23);
      fs.appendFileSync(file(), local + " +" + ((d - t0) / 1000).toFixed(1) + "s " + kind + " " + t.replace(/\n/g, "\n    ") + (last.n > 1 ? " (x" + last.n + ")" : "") + "\n", { mode: 0o600 });
    } catch { /* Platte voll, kein Zugriff … */ }
  }
  const log = (t) => write("E", t), info = (t) => write("I", t);
  /** Nur mit eingeschaltetem Debug-Protokoll; der Text wird sonst gar nicht erst gebaut */
  const debug = (t) => { if (detail) try { write("D", typeof t === "function" ? t() : t); } catch { /* ein Protokoll darf nie stören */ } };

  /** Einstellungen ohne Persönliches: Schalter, Zahlen, Farben und kurze Schlüsselwörter bleiben, eigene Texte nicht */
  function clean(key, v, foreign = false) {
    if (Array.isArray(v)) return v.map((x) => clean(key, x, foreign));
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [id(k), clean(k, x, foreign || /^(user|community)\//.test(k))]));
    if (typeof v !== "string" || !v || /^#[0-9a-f]{3,8}$/i.test(v)) return v;
    if (!foreign && !FREE.has(key)) { if (/^(builtin|user|community)\//.test(v)) return id(v); if (/^[\w.:+-]{1,32}$/.test(v)) return v; }
    return "<" + v.length + " characters>";
  }

  const read = (f) => { try { return fs.readFileSync(f, "utf8"); } catch { return ""; } };
  async function facts() {
    const { screen } = require("electron"), env = require("./env"), e = process.env, out = [], add = async (k, f) => { let v; try { v = await f(); } catch (x) { v = "? (" + x.message + ")"; } out.push((k + ":").padEnd(20) + v); };
    await add("AsciiLive", () => app.getVersion() + " (" + process.arch + ", " + (e.APPIMAGE ? "AppImage" : app.isPackaged ? "package" : "source") + "), Electron " + process.versions.electron + ", Chromium " + process.versions.chrome);
    await add("System", () => ((/^PRETTY_NAME="?([^"\n]+)/m.exec(read("/etc/os-release")) || [])[1] || "Linux") + ", kernel " + os.release());
    await add("Desktop", () => (e.XDG_CURRENT_DESKTOP || "?") + ", " + (e.XDG_SESSION_TYPE || "?") + ", mode " + env.mode() + (e.ASCIILIVE_MODE ? " (forced)" : "") + (e.SWAYSOCK ? ", Sway" : e.HYPRLAND_INSTANCE_SIGNATURE ? ", Hyprland" : ""));
    await add("Language", () => app.getLocale());
    await add("Processor", () => ((os.cpus()[0] || {}).model || "?").trim() + ", " + os.cpus().length + " threads");
    await add("Memory", () => (os.totalmem() / 2 ** 30).toFixed(1) + " GB");
    await add("Graphics", async () => { const g = await app.getGPUInfo("basic"); return (g.gpuDevice || []).map((d) => "0x" + d.vendorId.toString(16) + ":0x" + d.deviceId.toString(16) + (d.driverVendor ? " " + d.driverVendor : "") + (d.driverVersion ? " " + d.driverVersion : "") + (d.active ? " (active)" : "")).join("; "); });
    await add("Acceleration", () => Object.entries(app.getGPUFeatureStatus()).filter(([k]) => ["gpu_compositing", "webgl", "webgl2", "rasterization"].includes(k)).map((x) => x.join(" ")).join(", "));
    await add("Proxy", () => (env.proxy() ? "yes" : "no"));
    let i = 0; for (const d of screen.getAllDisplays()) await add("Monitor " + ++i, () => d.bounds.width + "x" + d.bounds.height + " at " + d.bounds.x + "," + d.bounds.y + ", " + Math.round(d.scaleFactor * 100) + " %, " + Math.round(d.displayFrequency || 0) + " Hz");
    const has = (n) => (env.clean().PATH || "").split(":").some((d) => d && fs.existsSync(path.join(d, n)));
    await add("Helpers", () => ["python3", "parec", "pw-record", "busctl", "ffmpeg"].map((n) => n + " " + (has(n) ? "yes" : "no")).join(", "));
    return out;
  }
  const tail = (f, max) => { const t = read(f); return t.length > max ? t.slice(-max).replace(/^[^\n]*\n/, "") : t; };

  const support = {
    get folder() { return folder(); },
    get detail() { return detail; },
    set detail(on) { on = !!on; if (on === detail) return; detail = on; info(on ? "Debug log on" : "Debug log off"); },
    clean, hide,
    /** Hinter dem ? einer Wallpaper-Adresse stehen Einstellungen des Nutzers */
    plain: (t) => t.replace(/\?[^\s'"]*/g, "?…"),
    /** Namen eigener Wallpaper stammen oft von Fotos und Videos: durch eine Kennung ersetzen, an der man sie wiedererkennt */
    own: (names) => { own = names.filter((n) => n.length > 2).sort((a, b) => b.length - a.length).flatMap((n) => [[n, tag(n)], [encodeURIComponent(n), tag(n)]]); },
    begin(args) {
      try {
        fs.mkdirSync(folder(), { recursive: true });
        const legacy = path.join(dirs.data, "error.log"); if (fs.existsSync(legacy)) { if (fs.existsSync(old())) fs.rmSync(legacy); else fs.renameSync(legacy, old()); } // bis 1.9.0
        const ended = !fs.existsSync(marker()); fs.writeFileSync(marker(), "");
        info("--- AsciiLive " + app.getVersion() + ", " + (process.env.XDG_CURRENT_DESKTOP || "?") + " " + (process.env.XDG_SESSION_TYPE || "") + (args.length ? ", started with " + args.filter((a) => a.startsWith("--")).join(" ") : ""));
        if (!ended) info("The last session did not end normally (crash, power loss or ended by the system)");
      } catch { /* ohne Protokoll läuft die App genauso */ }
    },
    end() { info("Ended"); try { fs.rmSync(marker(), { force: true }); } catch { /* egal */ } },
    /** Erst die Angaben zum Rechner, dann die Protokolle, das neueste zuletzt. Liefert den Pfad. */
    async file(settings, live) {
      let t = "ascii live support file\n=======================\nCreated " + new Date().toString().replace(/ \(.*/, "") + "\nThis file contains no location, no notes or texts of yours, no media titles and no user name. Please have a look before you send it.\n\n" + (await facts()).join("\n") + "\n";
      if (live) t += "\n----- right now -----\n" + live.join("\n") + "\n";
      t += "\n----- settings -----\n" + JSON.stringify(clean("", settings), null, 2) + "\n";
      for (const f of [old(), file()]) if (fs.existsSync(f)) t += "\n----- " + path.basename(f) + " -----\n" + tail(f, 1 << 20);
      t = hide(t); let err;
      for (const dir of [app.getPath("desktop"), folder()]) try { if (dir === folder()) fs.mkdirSync(dir, { recursive: true }); const to = path.join(dir, "AsciiLive-Support.txt"); fs.writeFileSync(to, t, { mode: 0o600 }); return to; } catch (e) { err = e; }
      throw err;
    },
  };
  return { log, info, debug, support };
};
