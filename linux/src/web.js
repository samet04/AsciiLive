// Was die App selbst aus dem Netz holt: Wetter (Open-Meteo), Community-Wallpaper (Webseite des Projekts) und die neueste Version (GitHub).
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto"), { net } = require("electron"), { dirs } = require("./env"), { parse } = require("./library");

/** Antwort mit Zeit- und Größenlimit */
async function get(url, max, headers) {
  const r = await net.fetch(url, { headers, redirect: "error", credentials: "omit", cache: "no-store", signal: AbortSignal.timeout(60000), bypassCustomProtocolHandlers: true });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("HTTP " + r.status);
  const parts = []; let n = 0;
  for await (const c of r.body) { n += c.length; if (n > max) throw new Error("zu groß"); parts.push(c); }
  return Buffer.concat(parts);
}
const json = async (url, headers) => { const b = await get(url, 4 << 20, headers); return b && JSON.parse(b.toString("utf8")); };

let place = null; // letzter gefundener Ort, damit nicht jedes Mal gesucht wird
async function weather(city, lang) {
  city = city.trim(); if (!city) return null;
  if (!place || place.city !== city) {
    const hit = ((await json(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=${lang}&name=${encodeURIComponent(city)}`)) || {}).results; if (!hit || !hit[0]) return null;
    place = { city, lat: hit[0].latitude, lon: hit[0].longitude };
  }
  const now = ((await json(`https://api.open-meteo.com/v1/forecast?latitude=${place.lat.toFixed(3)}&longitude=${place.lon.toFixed(3)}&current=weather_code,wind_speed_10m`)) || {}).current;
  return now && Number.isFinite(now.weather_code) ? { type: "weather", code: now.weather_code, wind: +now.wind_speed_10m || 0 } : null;
}

const BASE = "https://samet04.github.io/AsciiLive/community/", TYPES = new Set([".html", ".js", ".json", ".css", ".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".txt", ".md", ".woff2", ".mp4", ".webm"]);
const FILE = /^[A-Za-z0-9_-][A-Za-z0-9._-]*(\/[A-Za-z0-9_-][A-Za-z0-9._-]*){0,4}$/;
/** Das Verzeichnis nennt zu jeder Datei Größe und Prüfsumme; geladen wird nur, was genau passt. Fremder Code bleibt es trotzdem: Er läuft ohne Internetzugriff. */
async function community(slug, progress) {
  if (!/^[a-z0-9][a-z0-9-]{0,50}$/.test(slug)) throw new Error("id");
  const index = await json(BASE + "index.json"), item = index && Array.isArray(index.wallpapers) && index.wallpapers.find((x) => x && x.id === slug), files = item && item.files;
  if (!Array.isArray(files) || !files.length || files.length > 60 || files.some((f) => !(f.size >= 0) || !FILE.test(f.path) || !TYPES.has(path.extname(f.path).toLowerCase()) || !/^[0-9a-f]{64}$/i.test(f.sha256)) || files.reduce((n, f) => n + f.size, 0) > 30 << 20 || !files.some((f) => f.path === "wallpaper.json")) throw new Error("Verzeichnis");
  fs.mkdirSync(dirs.community, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(dirs.community, "_" + slug + "-")), total = Math.max(1, files.reduce((n, f) => n + f.size, 0)); let done = 0;
  try {
    for (const f of files) {
      const b = f.size ? await get(BASE + "wallpapers/" + slug + "/" + f.path, f.size) : Buffer.alloc(0);
      if (!b || b.length !== f.size || crypto.createHash("sha256").update(b).digest("hex") !== f.sha256.toLowerCase()) throw new Error(f.path);
      const to = path.join(tmp, f.path); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, b); done += f.size; progress(Math.floor((done * 100) / total));
    }
    const file = path.join(tmp, "wallpaper.json"), m = parse(fs.readFileSync(file, "utf8")), entry = m.entry || "index.html";
    if (typeof entry !== "string" || !FILE.test(entry) || !fs.existsSync(path.join(tmp, entry))) throw new Error("entry");
    for (const k of ["systemTile", "mediaTile", "pomodoroTile", "audioTile", "audio", "editor", "editorType", "hidden"]) delete m[k]; // Systemdaten bekommen fremde Wallpaper nicht
    if (m.properties) delete m.properties.autoPlace;
    fs.writeFileSync(file, JSON.stringify(m, null, 2));
    const to = path.join(dirs.community, slug); fs.rmSync(to, { recursive: true, force: true }); fs.renameSync(tmp, to); return "community/" + slug;
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

/** Neuere Version auf GitHub oder null */
async function latest(current) {
  const r = await json("https://api.github.com/repos/samet04/AsciiLive/releases/latest", { Accept: "application/vnd.github+json", "User-Agent": "AsciiLive-UpdateCheck/" + current });
  const m = /^v?(\d+)\.(\d+)(?:\.(\d+))?$/.exec((r && r.tag_name) || ""); if (!m) return null;
  const a = [m[1], m[2], m[3] || 0].map(Number), b = current.split(".").map(Number), diff = a.map((x, i) => x - (b[i] || 0)).find((x) => x !== 0) || 0;
  if (diff <= 0) return null;
  const page = "https://github.com/samet04/AsciiLive/releases/"; // im Browser öffnen wir nur Seiten des eigenen Projekts, egal was in der Antwort steht
  return { tag: r.tag_name, version: a.join("."), notes: String(r.body || ""), url: String(r.html_url || "").startsWith(page) ? r.html_url : page + "latest" };
}

module.exports = { weather, community, latest };
