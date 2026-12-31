// Läuft ohne Electron und ohne Bildschirm: npm test
"use strict";
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), os = require("os"), path = require("path"), Module = require("module");
const home = fs.mkdtempSync(path.join(os.tmpdir(), "asciilive-")), load = Module._load;
Module._load = (n, ...a) => (n === "electron" ? { app: { isPackaged: false, getPath: (k) => path.join(home, k) } } : load(n, ...a)); // Attrappe: nur die Pfade
const lib = require("../src/library"), server = require("../src/server"), desktop = require("../src/desktop"), settings = require("../src/settings"), sensors = require("../src/sensors"), { dirs, log, debug, support } = require("../src/env"), texts = require("../src/texts.json");
test.after(() => fs.rmSync(home, { recursive: true, force: true }));

test("alle mitgelieferten Wallpaper werden gefunden und lassen sich ausliefern", () => {
  const all = lib.scan().filter((w) => w.source === "builtin"); assert.ok(all.length >= 128, String(all.length));
  for (const w of all) { const r = server.serve("builtin", new URL(w.url).pathname, null, { base: "https://x" }); assert.equal(r.status, 200, w.id); assert.match(r.headers["Content-Type"], /^text\/html/); }
});
test("Ausliefern bleibt im Ordner des Wallpapers", () => {
  const dir = path.join(dirs.user, "meins"); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, "index.html"), "hallo"); fs.writeFileSync(path.join(dirs.user, "geheim.txt"), "x"); fs.symlinkSync("/etc/passwd", path.join(dir, "link.txt"));
  const get = (p, range) => server.serve("user", p, range, { base: "https://user.asciilive.example", media: null, network: false });
  assert.equal(get("/meins/index.html").status, 200);
  for (const p of ["/geheim.txt", "/meins/../geheim.txt", "/meins/%2e%2e/geheim.txt", "/meins/..%2f..%2f..%2fetc/passwd", "/../../etc/passwd", "/meins/link.txt", "/", "/meins", "/%00", "/%E0%A4%A"]) assert.equal(get(p).status, 404, p);
  assert.equal(get("/_shared/ascii.js").file, path.join(dirs.builtin, "_shared", "ascii.js")); // immer die Engine aus dem Programm
  const csp = get("/meins/index.html").headers["Content-Security-Policy"]; assert.match(csp, /connect-src https:\/\/user\.asciilive\.example\/meins\/ /); assert.doesNotMatch(csp, / https: | https:;/);
  const r = get("/meins/index.html", "bytes=1-2"); assert.deepEqual([r.status, r.from, r.to, r.headers["Content-Range"]], [206, 1, 2, "bytes 1-2/5"]); assert.equal(get("/meins/index.html", "bytes=9-").status, 416); assert.equal(get("/meins/index.html", "bytes=-3").from, 2);
});
test("verdeckte Monitore werden erkannt", () => {
  const m = (key, x) => ({ key, bounds: { x, y: 0, width: 1920, height: 1080 }, work: { x, y: 32, width: 1920, height: 1048 } }), two = [m("a", 0), m("b", 1920)], both = { fullscreen: true, covered: true };
  const hid = (rects, o = both) => [...desktop.hidden(two, rects, o)];
  assert.deepEqual(hid([]), []); assert.deepEqual(hid([{ x: 0, y: 32, width: 1920, height: 1048 }]), ["a"]); assert.deepEqual(hid([{ x: 200, y: 100, width: 1200, height: 800 }]), []);
  assert.deepEqual(hid([{ x: 1920, y: 32, width: 960, height: 1048 }, { x: 2880, y: 32, width: 960, height: 1048 }]), ["b"]); // zwei Fenster nebeneinander
  assert.deepEqual(hid([{ x: 1930, y: 42, width: 900, height: 1028 }, { x: 2930, y: 42, width: 900, height: 1028 }]), []); // mit Lücken bleibt das Wallpaper an
  assert.deepEqual(hid([{ x: 0, y: 0, width: 1920, height: 1080 }], { fullscreen: true, covered: false }), ["a"]);
});
test("Manifeste mit Kommentaren und Kommas am Ende", () => assert.deepEqual(lib.parse('{ // Name\n "a": "x // kein Kommentar, }", /* b */ "c": [1, 2,], }'), { a: "x // kein Kommentar, }", c: [1, 2] }));
test("Einstellungen überstehen Speichern, Laden und falsche Typen", () => {
  const { s, first } = settings.load(); assert.equal(first, true); s.depth = 0.9; s.monitorWallpapers["60"] = "builtin/koi"; settings.save(s); const again = settings.load(); assert.equal(again.first, false); assert.deepEqual(again.s, s);
  fs.writeFileSync(path.join(dirs.data, "settings.json"), '{"performance":5,"playlist":{"items":"x"},"unbekannt":1}'); const bad = settings.load().s; assert.equal(bad.performance, "ausgewogen"); assert.deepEqual(bad.playlist.items, []); assert.ok(!("unbekannt" in bad));
});
test("Texte sind in allen 13 Sprachen vollständig", () => { const keys = Object.keys(texts.en); assert.equal(Object.keys(texts).length, 13); for (const [l, t] of Object.entries(texts)) for (const k of keys) assert.ok(t[k], l + "." + k); });
test("Systemdaten", () => { const o = sensors.system(); assert.ok(o.ram > 0 && o.ram <= 1 && o.ramTotal > 0 && o.disk > 0); });
test("Community-Wallpaper bekommen weder Ton noch Systemdaten", () => { const src = fs.readFileSync(path.join(__dirname, "../src/web.js"), "utf8"); for (const k of ["audio", "audioTile", "systemTile", "mediaTile"]) assert.ok(src.includes('"' + k + '"'), k); });
test("Protokoll und Einstellungen ohne Persönliches", () => {
  support.own(["foto-Oma Erna"]); let built = false; debug(() => { built = true; return ""; }); assert.equal(built, false); support.detail = true;
  debug(() => "1: user/foto-Oma Erna -> builtin/koi"); log("ENOENT: '" + os.homedir() + "/Bilder/Kind Lisa.jpg' fehlt"); log("user/geloescht-hans und foto-peter/main.js"); for (let i = 0; i < 100; i++) log("gleich");
  const t = fs.readFileSync(path.join(support.folder, "asciilive.log"), "utf8"); for (const x of ["Oma", "Erna", "Lisa", "hans", "peter", os.homedir() + "/"]) assert.ok(!t.includes(x), x + "\n" + t); assert.ok(t.includes("builtin/koi") && t.includes("(x64)") && !t.includes("(x3)"), t);
  const c = JSON.stringify(support.clean("", { defaultWallpaper: "user/foto-Oma Erna", weatherCity: "Hamburg", colorTheme: "amber", values: { "user/foto-Oma Erna": { color: "#ff0000", caption: "Oma" }, "builtin/schriftzug": { text: "Geheim", style: "feuer", fontSize: 9 }, "builtin/kacheln": { layout: "{Arzt}" } }, playlist: { items: ["user/foto-Oma Erna", "builtin/koi"] } }));
  for (const x of ["Oma", "Hamburg", "Geheim", "Arzt"]) assert.ok(!c.includes(x), x + c); for (const x of ["amber", "#ff0000", "feuer", "9", "builtin/koi"]) assert.ok(c.includes(x), x + c);
  assert.equal(support.plain("lade https://a/b.html?p=geheim nicht"), "lade https://a/b.html?… nicht"); support.detail = false;
});
