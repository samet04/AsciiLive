/* AsciiTui – Oberflächen aus Text: Fenster, Tabellen, Terminals.
 * Lizenz: CC BY-NC-SA 4.0
 *
 *   AsciiTui.run("network");              ein Fenster, mittig
 *   AsciiTui.run(["terminal", "code"]);   mehrere nebeneinander (Arbeitsplatz)
 *
 * Jede Szene ist eine Funktion (p, t, s) und hängt nur von der Zeit t ab. p ist ein Fensterausschnitt mit
 * put, rich, box, line. In rich() wechselt "^x" die Farbe: w weiß, f normal, d gedämpft, k dunkel, b blau, g grün,
 * r rot, o orange, c türkis, v violett, y gelb. Standard ist reines ASCII; mit charset "unicode" kommen echte Linien dazu.
 * Alle Namen, Pfade und Messwerte sind erfunden.
 */
(function () {
  "use strict";
  const AW = window.AsciiLive;
  const COLORS = { w: "#f4f4f6", f: "#c4c6ce", d: "#83868f", k: "#4a4c55", b: "#6cb2ff", g: "#74e07c", r: "#ff7370", o: "#ffa348", c: "#5fdfe6", v: "#c8a2ff", y: "#ffd866" };
  const TINT = { gruen: "#37ff6b", bernstein: "#ffb020", eis: "#8fd0ff" };
  const LIGHT = { w: 0.45, f: 0, d: -0.38, k: -0.66, b: 0.1, g: 0.15, r: 0.35, o: 0.3, c: 0.1, v: 0.1, y: 0.35 };
  const ASCII = { h: "-", v: "|", tl: "+", tr: "+", bl: "+", br: "+", l: "+", r: "+", H: "=", V: "|", c: "+", dot: "o", ring: ".", fill: "#", cur: "_", up: "^", down: "v", right: ">", diamond: "*", bullet: "*", mid: "-", spark: " .:-=+*#" };
  const UNICODE = { h: "─", v: "│", tl: "╭", tr: "╮", bl: "╰", br: "╯", l: "├", r: "┤", H: "═", V: "║", c: "╬", dot: "●", ring: "○", fill: "■", cur: "█", up: "▲", down: "▼", right: "►", diamond: "◆", bullet: "•", mid: "·", spark: " ▁▂▃▄▅▆█" };
  const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const wave = (x) => 0.5 + 0.5 * Math.sin(x), pad = (v, n) => String(v).padStart(n), padR = (v, n) => String(v).padEnd(n), p2 = (v) => String(v).padStart(2, "0");
  let G = ASCII, col = {};

  function pane(s, x0, y0, w, h) {
    const p = {
      w, h, x0, y0,
      put(x, y, c, k, a) { if (x >= 0 && y >= 0 && x < w && y < h) s.put(x0 + x, y0 + y, c, col[k || "f"], a); },
      text(x, y, str, k, a) { let i = x; for (const c of String(str)) { if (c !== " ") p.put(i, y, c, k, a); i++; } return i; },
      rich(x, y, str, k) { let cur = k || "f", i = x; for (let n = 0; n < str.length; n++) { if (str[n] === "^" && COLORS[str[n + 1]]) { cur = str[++n]; continue; } if (str[n] !== " ") p.put(i, y, str[n], cur); i++; } return i; },
      right(x, y, str, k) { p.rich(x - str.replace(/\^[a-z]/g, "").length, y, str, k); },
      line(y, k) { p.put(0, y, G.l, k || "k"); for (let x = 1; x < w - 1; x++) p.put(x, y, G.h, k || "k"); p.put(w - 1, y, G.r, k || "k"); },
      box(title, info, k, dbl) {
        const c = k || "k", h1 = dbl ? G.H : G.h, v1 = dbl ? G.V : G.v;
        for (let x = 1; x < w - 1; x++) { p.put(x, 0, h1, c); p.put(x, h - 1, h1, c); }
        for (let y = 1; y < h - 1; y++) { p.put(0, y, v1, c); p.put(w - 1, y, v1, c); }
        p.put(0, 0, G.tl, c); p.put(w - 1, 0, G.tr, c); p.put(0, h - 1, G.bl, c); p.put(w - 1, h - 1, G.br, c);
        const label = (x, str, kk) => { const n = str.replace(/\^[a-z]/g, "").length; for (let i = -1; i <= n; i++) p.clear(x + i, 0); p.rich(x, 0, str, kk); };
        if (title) label(3, title, "w");
        if (info) { const n = info.replace(/\^[a-z]/g, "").length; if (n + (title || "").length + 10 < w) label(w - 4 - n, info, "d"); }
      },
      clear(x, y) { if (x >= 0 && y >= 0 && x < w && y < h) s.put(x0 + x, y0 + y, 32, col.f, 0); },
      sub(x, y, ww, hh) { return pane(s, x0 + x, y0 + y, Math.max(0, Math.min(ww, w - x)), Math.max(0, Math.min(hh, h - y))); },
    };
    return p;
  }

  // ------------------------------------------------------------------ Terminal
  const SESSION = [
    ["ls projects", ["^bengine/^f    ^bgallery/^f   ^bnotes/^f    todo.txt    ^gbuild.sh^f"]],
    ["cat todo.txt", ["^d[x]^f water the plants", "^d[x]^f fix the flicker on the second screen", "^d[ ]^f call grandma", "^d[ ]^f go outside"]],
    ["cd projects/engine && ./build.sh", ["^dscanning^f 128 files", "^dcompile^f  renderer ........ ^gok", "^dcompile^f  scenes .......... ^gok", "^dcompile^f  audio ........... ^gok", "^dlink^f     engine-2.8", "^gdone^f in 3.41 s, 0 warnings"]],
    ["./engine --selftest", ["glyph atlas      ^gpass^d   0.4 ms", "color themes     ^gpass^d   0.1 ms", "mouse input      ^gpass^d   0.2 ms", "shader fallback  ^yskip^d   no gpu", "monitors         ^gpass^d   1.1 ms", "^w5 checks^f, ^g4 passed^f, ^y1 skipped"]],
    ["ping -c 4 moonbase", ["reply from moonbase: time=^y1282 ms", "reply from moonbase: time=^y1279 ms", "reply from moonbase: time=^y1284 ms", "reply from moonbase: time=^y1281 ms", "^d4 sent, 4 received, 0% loss"]],
    ["du -h --top 5", ["^o 18.2G^f  photos", "^y  6.4G^f  music", "^f  2.1G^f  projects", "^d  312M^f  documents", "^d   48K^f  secrets"]],
    ["uptime", ["up 42 days, 7:13, load ^g0.21^f 0.18 0.16"]],
    ["fortune", ["^cThe computer is quiet today. So could you be."]],
  ];
  const timeline = (() => { // Zeitpunkt jeder Zeile vorab ausrechnen
    const ev = []; let t = 0.8;
    for (const [cmd, out] of SESSION) { ev.push({ t, cmd, end: t + cmd.length / 13 }); t += cmd.length / 13 + 0.45; for (const o of out) { ev.push({ t, out: o }); t += 0.16; } t += 1.9; }
    return { ev, len: t + 1.5 };
  })();
  function terminal(p, t, s, o) {
    p.box("terminal", "^gmira@lantern", o.focus);
    const T = t % timeline.len, L = [], prompt = "^gmira@lantern^f:^b~^f$ "; let typing = null;
    for (const e of timeline.ev) {
      if (e.t > T) break;
      if (e.cmd) { const n = Math.floor((T - e.t) * 13); if (n < e.cmd.length) { typing = prompt + "^w" + e.cmd.slice(0, n); break; } L.push(prompt + "^w" + e.cmd); } else L.push("  " + e.out);
    }
    if (!typing) typing = prompt;
    L.push(typing);
    const h = p.h - 2, from = Math.max(0, L.length - h), inner = p.sub(2, 1, p.w - 4, h); let end = 0;
    L.slice(from).forEach((l, i) => { end = inner.rich(0, i, l); });
    if (t % 1.06 < 0.6) inner.put(end, L.length - from - 1, G.cur, "w");
  }

  // ------------------------------------------------------------------ Netzwerk
  const PATHS = ["/api/stars?limit=20", "/api/session/refresh", "/api/scenes/1204/tiles", "/api/notes/88", "/api/search?q=aurora", "/api/uploads", "/api/notes/88/history", "/api/sessions/old", "/api/reports/weekly", "/img/moon.webp", "/api/weather?city=bergen", "/js/engine.js", "/api/scenes/1204", "/api/themes", "/api/likes", "/img/fjord.webp", "/api/health", "/api/queue"];
  const METHOD = ["GET", "POST", "GET", "PATCH", "GET", "POST", "GET", "DELETE", "GET", "GET", "GET", "GET", "PUT", "GET", "POST", "GET", "GET", "GET"], MC = { GET: "b", POST: "g", PATCH: "o", PUT: "o", DELETE: "r" };
  function network(p, t, s, o) {
    const n = Math.min(PATHS.length, p.h - 6), cyc = 22, run = Math.floor(t / cyc), T = t % cyc, wide = p.w > 74, wf = wide ? Math.max(59, Math.floor(p.w * 0.62)) : 0, span = p.w - wf - 3; let err = 0, done = 0;
    const rows = []; for (let i = 0; i < n; i++) { const r = hash(i, run), at = i * 0.75 + r * 0.5, ms = Math.round(20 + Math.pow(hash(i, run + 50), 3) * 900), dur = 0.35 + ms / 420, e = hash(i, run + 9), st = e > 0.93 ? 500 : e > 0.84 ? 404 : METHOD[i] === "POST" ? 201 : METHOD[i] === "DELETE" ? 204 : 200; rows.push({ at, ms, dur, st, size: st === 204 ? "0 B" : hash(i, run + 3) > 0.5 ? (1 + hash(i, 7) * 40).toFixed(1) + " KB" : Math.round(60 + hash(i, 8) * 900) + " B" }); if (T > at + dur) { done++; if (st >= 400) err++; } }
    p.box("network", `^o${done} requests ^d${G.mid} ${err ? "^r" : "^g"}${err} ${err === 1 ? "error" : "errors"} ^d${G.mid} ${t % 1.4 < 0.8 ? "^r" + G.dot : " "} ^drec`, o.focus);
    p.rich(2, 1, "^dfilter: ^w/api/   ^wall  ^kdata  scripts  images");
    const c = wide ? [2, 10, 34, 42, 50] : [2, 10, p.w - 15, p.w - 8, 999]; p.text(c[0], 3, "method", "d"); p.text(c[1], 3, "path", "d"); p.text(c[2], 3, "code", "d"); p.text(c[3], 3, "time", "d"); p.text(c[4], 3, "size", "d"); if (wide) p.text(wf, 3, "waterfall", "d"); p.line(4);
    rows.forEach((r, i) => {
      const y = 5 + i; if (T < r.at) return; const ok = T > r.at + r.dur, m = METHOD[i];
      p.text(c[0], y, m, MC[m]); p.text(c[1], y, PATHS[i].slice(0, c[2] - c[1] - 2), ok ? "w" : "d");
      if (ok) { p.text(c[2], y, r.st, r.st >= 500 ? "r" : r.st >= 400 ? "o" : "g"); p.text(c[3] - 1, y, pad(r.ms, 4) + (wide ? " ms" : ""), r.ms > 500 ? "o" : "d"); p.text(c[4], y, pad(r.size, 7), "d"); } else p.text(c[2], y, "...".slice(0, 1 + Math.floor(t * 4) % 3), "d");
      if (wide) { const x0 = Math.floor(r.at / 20 * span), len = Math.max(1, Math.round(Math.min(T - r.at, r.dur) / 20 * span * 2.2)); for (let k = 0; k < len && x0 + k < span; k++) p.put(wf + x0 + k, y, k < len * 0.3 ? G.h : G.fill, k < len * 0.3 ? "d" : r.st >= 400 && ok ? "o" : MC[m]); }
    });
  }

  // ------------------------------------------------------------------ Benchmark
  const BENCH = [["atlas", "upload/512", 1.8], ["atlas", "lookup/hot", 0.04], ["scene", "rain/dense", 412], ["scene", "aurora/4k", 960], ["scene", "city/lights", 238], ["glyph", "match/2x4", 7.6], ["glyph", "sort/ink", 22], ["mouse", "ripple/256", 64], ["audio", "bands/64", 11], ["json", "layout/parse", 5.2], ["theme", "recolor/all", 31], ["noise", "fbm/8", 0.9]];
  const unit = (us) => (us >= 100 ? us.toFixed(1) + " us" : us >= 1 ? us.toFixed(2) + " us" : (us * 1000).toFixed(0) + " ns");
  function bench(p, t, s, o) {
    const n = Math.min(BENCH.length, p.h - 7), each = 2.6, cyc = n * each + 9, run = Math.floor(t / cyc), T = t % cyc, at = Math.min(n, Math.floor(T / each)), f = (T % each) / each, wide = p.w > 66, bx = wide ? 54 : 999, bw = p.w - bx - 3;
    p.box(`bench ^d${G.mid} engine ${G.mid} baseline 2.7`, at < n ? `^yrunning ${at + 1}/${n}` : "^gfinished", o.focus);
    p.text(2, 1, "benchmark", "w"); p.text(24, 1, "time/iter", "w"); if (p.w > 48) p.text(39, 1, "change", "w"); if (wide) p.text(bx, 1, "relative", "w"); p.line(2);
    for (let i = 0; i < n; i++) {
      const [g, name, us] = BENCH[i], y = 3 + i, j = us * (0.94 + hash(i, run) * 0.12), ch = (hash(i, run + 20) - 0.62) * 24;
      p.text(2, y, g + "/", i > at ? "k" : "d"); p.text(3 + g.length, y, name, i > at ? "k" : i === at ? "b" : "w");
      if (i < at) { p.text(23, y, pad(unit(j), 10), "f"); if (p.w > 48) p.text(38, y, pad((ch > 0 ? "+" : "") + ch.toFixed(1) + "%", 7) + " " + (ch < -6 ? G.down : ch > 4 ? G.up : G.mid), ch < -6 ? "g" : ch > 4 ? "r" : "d"); if (wide) { const L = Math.max(1, Math.round((Math.log10(j * 1000) - 1) / 5 * bw)); for (let k = 0; k < L && k < bw; k++) p.put(bx + k, y, G.fill, ch < -6 ? "g" : ch > 4 ? "o" : "b"); } }
      else if (i === at) { p.text(23, y, pad(Math.floor(f * 864000).toLocaleString("en-US"), 10), "b"); if (wide) for (let k = 0; k < bw; k++) p.put(bx + k, y, k < f * bw ? G.dot : ".", k < f * bw ? "b" : "k"); }
      else p.text(24, y, ". . . . .", "k");
    }
    p.line(3 + n); p.text(2, 4 + n, at < n ? "two quiet rounds first, then it counts" : "all done, " + "fastest build so far", at < n ? "d" : "g");
  }

  // ------------------------------------------------------------------ Firmware
  const BIOS = [
    ["Main", [["System Time", () => new Date().toTimeString().slice(0, 8)], ["System Date", () => { const d = new Date(); return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()); }], ["Processor", "Quartz 8-Core"], ["Memory", "32768 MB"], ["Storage", "Comet NVMe 1 TB"], ["Language", "[English]"]], "Shows the parts this machine is made of."],
    ["Advanced", [["Virtualization", "[Enabled]"], ["Hyper Threads", "[Enabled]"], ["Fan Profile", "[Quiet]"], ["Wake on Network", "[Disabled]"], ["Case Lighting", "[Stars]"], ["Coffee Heater", "[Enabled]"]], "Quiet keeps the fans slow until it really gets warm."],
    ["Boot", [["Boot Option 1", "[Comet NVMe]"], ["Boot Option 2", "[USB Drive]"], ["Boot Option 3", "[Network]"], ["Fast Boot", "[Enabled]"], ["Boot Logo", "[ASCII]"]], "Moves an entry up or down with + and -."],
    ["Security", [["Admin Password", "Not Set"], ["User Password", "Not Set"], ["Secure Boot", "[Enabled]"], ["Security Chip", "[Enabled]"], ["Case Opened", "[Never]"]], "Protects these settings from curious people."],
    ["Exit", [["Save and Exit", ""], ["Discard Changes", ""], ["Load Defaults", ""]], "Nothing here is real. Your PC is safe."],
  ];
  function bios(p, t, s, o) {
    let T = t % 60, tab = 0, row = 0; for (let i = 0, a = 0; i < BIOS.length; i++) { const d = BIOS[i][1].length * 2.1; if (T % 60 < a + d || i === BIOS.length - 1) { tab = i; row = Math.min(BIOS[i][1].length - 1, Math.floor((T - a) / 2.1)); break; } a += d; }
    const title = "SYSTEM SETUP UTILITY"; p.text((p.w - title.length) >> 1, 0, title, "w");
    let x = 2; const narrow = p.w < 60; BIOS.forEach(([n], i) => { if (i === tab) { p.put(x - 1, 1, "[", "b"); p.text(x, 1, n, "w"); p.put(x + n.length, 1, "]", "b"); } else p.text(x, 1, n, "c"); x += n.length + (narrow ? 2 : 5); });
    const q = p.sub(0, 2, p.w, p.h - 5), hx = Math.floor(p.w * 0.68); q.box("", "", "b", true); for (let y = 1; y < q.h - 1; y++) q.put(hx, y, G.V, "b");
    BIOS[tab][1].forEach(([k, v], i) => { const on = i === row, y = 2 + i, val = typeof v === "function" ? v() : v; if (on) q.put(2, y, G.right, "y"); q.text(4, y, k, on ? "w" : "b"); q.text(Math.floor(hx * 0.55), y, val.slice(0, hx - Math.floor(hx * 0.55) - 1), on ? "y" : "f"); });
    q.text(hx + 2, 1, "Help", "c"); for (let i = hx + 1; i < p.w - 1; i++) q.put(i, 2, G.h, "k");
    let ln = "", y = 4; for (const w of (BIOS[tab][2] + " ").split(" ")) { if ((ln + w).length > p.w - hx - 5 || !w) { q.text(hx + 2, y++, ln, "d"); ln = ""; } ln += w + " "; }
    const keys = [["F1", "Help"], [G.up + G.down, "Select Item"], ["+/-", "Change Value"], ["F9", "Defaults"], ["Esc", "Exit"], ["<>", "Select Menu"], ["Enter", "Open"], ["F10", "Save"]], cw = Math.floor(p.w / 4);
    keys.forEach(([a, b], i) => { const xx = 2 + (i % 4) * cw, yy = p.h - 2 + (i >> 2); p.text(xx, yy, a, "w"); p.text(xx + a.length + 1, yy, b.slice(0, cw - a.length - 2), "c"); });
  }

  // ------------------------------------------------------------------ Startvorgang
  const UNITS = ["Mounted /home", "Started Device Manager", "Started Clock Synchronization", "Reached target Local Files", "Started Night Light", "Started Sound Service", "Started Network Manager", "Reached target Network", "Started Font Cache", "Started Printer that never works", "Started Update Checker", "Started Login Service", "Started Cat Detection", "Reached target Graphical Session", "Started ASCII Live"];
  const LOGO = ["                 _ _    ____ ___               ", "  __ _ ___  ___ (_|_)  / / _/ (_)_   _____     ", " / _` / __|/ __|| | | / / / | | \\ \\ / / _ \\ ", "| (_| \\__ \\ (__ | | |/ / /  | | |\\ V /  __/ ", " \\__,_|___/\\___||_|_/_/_/   |_|_| \\_/ \\___| "];
  function boot(p, t) {
    const cyc = 27, T = t % cyc, run = Math.floor(t / cyc), L = []; let tt = 0.2, stamp = 0;
    for (const m of ["lantern-os 6.2, console 1", "detected 8 cores, 32768 MB memory", "display: 2 screens found", "keyboard: ready, mouse: ready, coffee: missing", "checking /dev/comet0 ... clean, 412308 files", "loading initial image"]) { L.push([tt, `^d[${pad((stamp += hash(tt * 10, 3) * 0.3).toFixed(6), 11)}]^f ${m}`]); tt += 0.32; }
    UNITS.forEach((u, i) => { const bad = i === 9; L.push([tt, `^d[${bad ? "^rFAILED" : "^g  OK  "}^d]^f ${u}`]); tt += 0.25 + hash(i, run) * 0.75; });
    if (T < tt + 1.2) { const v = L.filter((l) => l[0] <= T), from = Math.max(0, v.length - p.h + 1); v.slice(from).forEach((l, i) => p.rich(0, i, l[1])); const next = v.length - from; if (T % 0.5 < 0.3) p.put(0, next, G.cur, "f"); return; }
    const k = AW.clamp((T - tt - 1.2) / 5, 0, 1), y = (p.h >> 1) - 5, big = p.w > 52, w = 44;
    if (big) LOGO.forEach((l, i) => p.text((p.w - w) >> 1, y + i, l.slice(0, 48), i < 2 ? "w" : "f")); else p.rich((p.w - 11) >> 1, y + 3, "^wascii^y//^wlive");
    const bw = Math.min(40, p.w - 8), bx = (p.w - bw) >> 1; for (let i = 0; i < bw; i++) p.put(bx + i, y + 8, i < k * bw ? G.fill : G.h, i < k * bw ? "y" : "k"); const m = k < 1 ? "preparing your desktop" : "welcome back"; p.text((p.w - m.length) >> 1, y + 10, m, "d");
  }

  // ------------------------------------------------------------------ Fehlersuche per Halbierung
  function bisect(p, t, s, o) {
    const N = Math.min(64, Math.floor((p.w - 8) / 2)), step = 3.4; let run = 0, a = 0, plan;
    const make = (r) => { const bad = 3 + Math.floor(hash(r, 41) * (N - 6)); let lo = 0, hi = N - 1; const st = []; while (hi - lo > 1) { const m = (lo + hi) >> 1, b = m >= bad; st.push([m, b]); if (b) hi = m; else lo = m; } return { bad: hi, st, len: 2 + st.length * step + 9 }; };
    let T = t; for (;;) { plan = make(run); if (T < a + plan.len || run > 400) break; a += plan.len; run++; if (run > 400) { T = t % 400; a = 0; run = 0; } } T -= a;
    const id = (i) => (0x1000000 + Math.floor(hash(i + run * 97, 5) * 0xffffff)).toString(16).slice(1, 8), k = Math.floor((T - 2) / step), done = plan.st.slice(0, Math.max(0, k)), cur = k >= 0 && k < plan.st.length ? plan.st[k][0] : -1, over = k >= plan.st.length;
    p.box(`bug hunt ^d${G.mid} engine ${G.mid} frame time`, over ? "^rfound" : `^y${Math.max(0, plan.st.length - Math.max(0, k))} steps left`, o.focus);
    const x0 = (p.w - N * 2) >> 1, y = 4, mark = new Map([[0, "g"], [N - 1, "r"]]); done.forEach(([m, b]) => mark.set(m, b ? "r" : "g")); let lo = 0, hi = N - 1; done.forEach(([m, b]) => { if (b) hi = m; else lo = m; });
    p.text(x0, 2, "v2.7", "g"); p.text(x0 + N * 2 - 4, 2, "HEAD", "r");
    for (let i = 0; i < N; i++) { const inR = i >= lo && i <= hi, c = mark.get(i); p.put(x0 + i * 2, y, c ? G.dot : G.ring, c || (inR ? "f" : "k")); if (i < N - 1) p.put(x0 + i * 2 + 1, y, G.h, inR && i < hi ? "d" : "k"); }
    const f = over ? plan.bad : cur; if (f >= 0) { p.put(x0 + f * 2, y, G.diamond, over ? "r" : "y"); p.put(x0 + f * 2, y - 1, G.down, over ? "r" : "y"); p.text(Math.min(x0 + f * 2 - 2, p.w - 10), y + 1, over ? "here" : "now", over ? "r" : "y"); }
    p.line(7); const L = [];
    plan.st.forEach(([m, b], i) => { const u = T - 2 - i * step; if (u < 0) return; L.push(`^d[${id(m)}]^f ${["tidy up shaders", "bigger glyph cache", "smoother rain", "new color themes", "faster startup", "less memory", "rename things again"][Math.floor(hash(m, run) * 7)]}`); L.push("^g$^w ./measure --limit 16ms".slice(0, 6 + Math.floor(u * 26))); if (u > 1.7) L.push(`  frame ${b ? "^r" + (19 + hash(m, 2) * 9).toFixed(1) + " ms  too slow" : "^g" + (7 + hash(m, 2) * 5).toFixed(1) + " ms  ok"}`); if (u > 2.2) L.push(`^g$^w mark ${b ? "^rslow" : "^gfast"}`); });
    if (over) { L.push(""); L.push(`^r${id(plan.bad)}^w is where it got slow`); L.push("  ^ysomeone removed the cache ^d(it was late)"); }
    const room = p.h - 10; L.slice(-room).forEach((l, i) => p.sub(2, 8, p.w - 4, room).rich(0, i, l));
    p.rich(2, p.h - 2, `^g${G.dot} fast  ^r${G.dot} slow  ^y${G.diamond} measuring  ^d${G.ring} open`);
  }

  // ------------------------------------------------------------------ Code-Editor
  const SOURCE = `// lantern.js - a small light in the dark
const ramp = " .:-=+*#%@";

function noise(x, y) {
  const n = Math.sin(x * 12.98 + y * 78.23) * 43758.5;
  return n - Math.floor(n);
}

class Lantern {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.sparks = [];
  }

  // the flame leans with the wind
  flame(x, y, time) {
    const wind = Math.sin(time * 1.7) * 0.2;
    const dx = x - this.width / 2 - wind * y;
    const heat = 1 - Math.hypot(dx, y * 0.6) / 9;
    return Math.max(0, heat + noise(x, time) * 0.15);
  }

  spark(time) {
    if (Math.random() < 0.3) {
      this.sparks.push({ x: 0, y: 0, born: time });
    }
    this.sparks = this.sparks.filter((s) => time - s.born < 2);
  }

  draw(time) {
    let out = "";
    for (let y = this.height; y > 0; y--) {
      for (let x = 0; x < this.width; x++) {
        const v = this.flame(x, y, time);
        out += ramp[Math.floor(v * 9)];
      }
      out += "\\n";
    }
    return out;
  }
}

const lamp = new Lantern(48, 20);
setInterval(() => {
  const now = Date.now() / 1000;
  lamp.spark(now);
  screen.write(lamp.draw(now));
}, 33);`.split("\n");
  const TOKEN = /(\/\/.*$)|("(?:[^"\\]|\\.)*"?)|\b(const|let|function|return|class|constructor|for|if|new|this)\b|\b(\d+(?:\.\d+)?)\b|(\w+)(?=\()|([\w$]+|\s+|.)/g;
  const CODE = SOURCE.map((l) => { const out = []; for (const m of l.matchAll(TOKEN)) { const k = m[1] ? "d" : m[2] ? "g" : m[3] ? "v" : m[4] ? "o" : m[5] ? "b" : "f"; for (const c of m[0]) out.push([c, k]); } return out; });
  const TOTAL = CODE.reduce((a, l) => a + Math.max(3, l.filter((c) => c[0] !== " ").length + 3), 0);
  function code(p, t, s, o) {
    p.box("lantern.js", "^dengine ^b(main)", o.focus);
    const speed = 17, cyc = TOTAL / speed + 9, n0 = Math.min(TOTAL, (t % cyc + 9) * speed), tree = p.w > 92 ? 22 : 0; let n = n0, row = CODE.length - 1, colm = CODE[row].length;
    for (let i = 0; i < CODE.length; i++) { const w = Math.max(3, CODE[i].filter((c) => c[0] !== " ").length + 3); if (n < w) { row = i; let k = 0; colm = 0; for (const c of CODE[i]) { if (c[0] !== " ") { if (k >= n) break; k++; } colm++; } break; } n -= w; }
    if (tree) { ["^dengine", "^b> ^fscenes", "^b> ^fshaders", "^bv ^fsrc", "    atlas.js", "    ^wlantern.js ^y*", "    mouse.js", "    rain.js", "  readme.md", "  todo.txt"].forEach((l, i) => p.sub(2, 1, tree - 3, p.h - 3).rich(0, 1 + i, l, "f")); for (let y = 1; y < p.h - 2; y++) p.put(tree, y, G.v, "k"); }
    const h = p.h - 3, from = AW.clamp(row - Math.floor(h * 0.7), 0, Math.max(0, CODE.length - h)), q = p.sub(tree + 1, 1, p.w - tree - 2, h);
    for (let y = 0; y < h && from + y <= row; y++) { const i = from + y; q.text(1, y, pad(i + 1, 3), i === row ? "y" : "k"); const L = i === row ? colm : CODE[i].length; for (let x = 0; x < L; x++) if (CODE[i][x][0] !== " ") q.put(6 + x, y, CODE[i][x][0], CODE[i][x][1]); if (i === row && (t % 1.06 < 0.65 || n0 < TOTAL)) q.put(6 + L, y, G.cur, "w"); }
    p.rich(2, p.h - 2, `^gINSERT ^d${G.mid} line ${row + 1}, col ${colm + 1} ${G.mid} ${n0 < TOTAL ? "^ymodified" : "^gsaved"}`);
  }

  // ------------------------------------------------------------------ Prozesse (erfundene Werte)
  const PROC = ["ascii-live", "browser", "music", "compositor", "editor", "terminal", "indexer", "updater", "bluetooth", "clock", "mail", "cat-detector", "backup", "fonts", "printer", "shell", "network", "sound", "power", "night-light"];
  function processes(p, t, s, o) {
    p.box("processes", `^dup 42 days ${G.mid} ^f${new Date().toTimeString().slice(0, 5)}`, o.focus);
    const cores = 8, cw = Math.floor((p.w - 4) / 2), rows = p.h > 20 ? 4 : 2;
    for (let i = 0; i < rows * 2; i++) { const v = AW.clamp(wave(t * 0.35 + i * 2.1) * 0.45 + wave(t * 1.3 + i * 5) * 0.28 + hash(i, Math.floor(t * 1.5)) * 0.14, 0.02, 0.98), x = 2 + (i % 2) * cw, y = 1 + (i >> 1), bw = cw - 11; p.text(x, y, "cpu" + (i + 1), "c"); for (let k = 0; k < bw; k++) p.put(x + 5 + k, y, k < v * bw ? G.fill : ".", k < v * bw ? (k > bw * 0.8 ? "r" : k > bw * 0.55 ? "y" : "g") : "k"); p.text(x + cw - 5, y, pad(Math.round(v * 100), 3) + "%", "f"); }
    const y1 = 1 + rows, mem = 0.41 + 0.05 * Math.sin(t * 0.1), bw = p.w - 22; p.text(2, y1, "mem", "c"); for (let k = 0; k < bw; k++) p.put(7 + k, y1, k < mem * bw ? G.fill : ".", k < mem * bw ? "b" : "k"); p.right(p.w - 2, y1, (mem * 32).toFixed(1) + " / 32 GB", "f");
    const sp = p.w - 9; p.text(2, y1 + 1, "load", "c"); for (let x = 0; x < sp; x++) { const u = Math.floor(t * 3) - (sp - x), v = wave(u * 0.21) * 0.4 + wave(u * 0.077) * 0.35 + hash(u, 2) * 0.24; p.put(7 + x, y1 + 1, G.spark[1 + Math.floor(v * 6.99)], v > 0.75 ? "o" : "g"); }
    const y2 = y1 + 3; p.line(y2 - 1); p.text(2, y2, "pid", "d"); p.text(9, y2, "name", "d"); p.right(p.w - 22, y2, "cpu %", "d"); p.right(p.w - 12, y2, "memory", "d"); p.right(p.w - 3, y2, "time", "d");
    const u = Math.floor(t / 2.5), list = PROC.map((n, i) => ({ n, i, c: Math.max(0, (i < 7 ? 26 - i * 3 : 2) * (0.35 + 1.1 * hash(i, u))), m: 18 + hash(i, 77) * (i < 7 ? 900 : 90) })).sort((a, b) => b.c - a.c), sel = Math.floor(t / 1.7) % 6;
    list.slice(0, p.h - y2 - 3).forEach((r, k) => { const y = y2 + 1 + k, on = k === sel; if (on) p.put(1, y, G.right, "y"); p.text(2, y, 400 + r.i * 137, "k"); p.text(9, y, r.n, on ? "y" : "w"); p.right(p.w - 22, y, r.c.toFixed(1), r.c > 20 ? "r" : r.c > 10 ? "o" : "f"); p.right(p.w - 12, y, Math.round(r.m) + " MB", "d"); p.right(p.w - 3, y, Math.floor(hash(r.i, 5) * 60) + ":" + p2(Math.floor(t + r.i * 17) % 60), "d"); });
    p.rich(2, p.h - 2, "^wF5^d tree  ^wF6^d sort  ^wF9^d stop  ^wF10^d quit");
  }

  // ------------------------------------------------------------------ Taschenrechner: mit der Maus bedienbar
  const FONT = { 0: "###,# #,# #,# #,###", 1: " # ,## , # , # ,###", 2: "###,  #,###,#  ,###", 3: "###,  #,###,  #,###", 4: "# #,# #,###,  #,  #", 5: "###,#  ,###,  #,###", 6: "###,#  ,###,# #,###", 7: "###,  #,  #,  #,  #", 8: "###,# #,###,# #,###", 9: "###,# #,###,  #,###", "-": "   ,   ,###,   ,   ", ".": " , , , ,#", e: "   ,###,###,#  ,###", E: "###,#  ,## ,#  ,###", r: "   ,###,#  ,#  ,#  ", o: "   ,###,# #,# #,###" };
  const KEYS = [["AC", "+-", "%", "/"], ["7", "8", "9", "x"], ["4", "5", "6", "-"], ["1", "2", "3", "+"], ["0", ".", "DEL", "="]];
  const calc = { cur: "0", acc: null, op: "", fresh: true, trail: "", press: null, at: -9, used: -1e9, demo: 7, next: 4 };
  const show = (v) => { if (!isFinite(v)) return "Error"; for (let n = 10; n > 5; n--) { const r = String(+v.toPrecision(n)); if (r.length <= 11 && !r.includes("e")) return r; } return v.toExponential(4).replace("+", ""); };
  function key(k, t) {
    const c = calc; c.press = k; c.at = t; if (c.cur === "Error" && k !== "AC") return key("AC", t);
    const apply = () => { const a = c.acc, b = +c.cur; return c.op === "+" ? a + b : c.op === "-" ? a - b : c.op === "x" ? a * b : a / b; };
    if (/^\d$/.test(k)) { if (c.fresh) { c.cur = k; c.fresh = false; } else if (c.cur.replace(/\D/g, "").length < 10) c.cur = c.cur === "0" ? k : c.cur + k; }
    else if (k === ".") { if (c.fresh) { c.cur = "0."; c.fresh = false; } else if (!c.cur.includes(".")) c.cur += "."; }
    else if (k === "AC") { c.cur = "0"; c.acc = null; c.op = ""; c.trail = ""; c.fresh = true; }
    else if (k === "DEL") { if (!c.fresh) c.cur = c.cur.length > 1 && !/^-\d$/.test(c.cur) ? c.cur.slice(0, -1) : "0"; }
    else if (k === "+-") { if (c.cur !== "0") c.cur = c.cur[0] === "-" ? c.cur.slice(1) : "-" + c.cur; }
    else if (k === "%") { c.cur = show(+c.cur / 100); }
    else if (k === "=") { if (c.op) { const a = show(c.acc), b = c.cur; c.trail = `${a} ${c.op} ${b} =`; c.cur = show(apply()); c.acc = null; c.op = ""; c.fresh = true; } }
    else { if (c.op && !c.fresh) c.cur = show(apply()); if (c.cur === "Error") { c.op = ""; c.acc = null; return; } c.acc = +c.cur; c.op = k; c.trail = show(c.acc) + " " + k; c.fresh = true; }
  }
  const DEMO = ["AC", "4", "2", "x", "1", "2", "=", "/", "7", "=", "-", "1", "9", ".", "5", "=", "AC", "3", ".", "1", "4", "1", "5", "9", "x", "2", "="];
  function calculator(p, t, s, o) {
    if (calc.press === null) { for (const k of DEMO.slice(0, 7)) key(k, -9); } else if (t < calc.at) { calc.at = -9; calc.next = t + 2; if (calc.used > 0) calc.used = t; } // Uhr wurde neu gestartet
    const W = Math.min(p.w, Math.max(34, Math.min(64, Math.floor(p.h * 1.55)))), c = calc, tall = p.h >= 26, dh = tall ? 9 : 4, bh = Math.max(1, Math.floor((p.h - dh - 2) / 5)), H = Math.min(p.h, dh + 2 + bh * 5), q = p.sub((p.w - W) >> 1, (p.h - H) >> 1, W, H); q.box("calculator", "", o.focus);
    const bw = Math.floor((W - 4) / 4), m = s.mouse, mx = Math.floor(m.x) - q.x0, my = Math.floor(m.y) - q.y0; let hover = null;
    const at = (x, y) => { const i = Math.floor((x - 2) / bw), j = Math.floor((y - dh - 1) / bh); return x >= 2 && y > dh && i < 4 && j < 5 && KEYS[j] ? KEYS[j][i] : null; };
    if (m.inside) hover = at(mx, my);
    for (const k of m.clicks) { const b = at(Math.floor(k.x) - q.x0, Math.floor(k.y) - q.y0); if (b) { if (c.used < 0) key("AC", t); key(b, t); c.used = t; } }
    if (t - c.used > 45 && t > c.next) { c.used = -1e9; key(DEMO[c.demo++ % DEMO.length], t); c.next = t + (c.press === "=" ? 2.6 : 0.62); } // eine Weile unbenutzt: rechnet von selbst weiter
    q.right(W - 4, 1, c.trail, "d");
    const glyphs = [...c.cur].map((ch) => (FONT[ch] || FONT[0]).split(",")), size = (z) => glyphs.reduce((a, g) => a + g[0].length * z + 1, 0), z = size(2) <= W - 6 ? 2 : 1; // lange Zahlen schmaler, nie abgeschnitten
    if (tall && size(z) <= W - 6) { let x = W - 3 - size(z); for (const g of glyphs) { g.forEach((l, y) => { for (let k = 0; k < l.length * z; k++) if (l[Math.floor(k / z)] === "#") q.put(x + k, 3 + y, G.fill, "w"); }); x += g[0].length * z + 1; } } else q.right(W - 4, tall ? 5 : 2, c.cur, "w");
    q.line(dh);
    KEYS.forEach((r, j) => r.forEach((k, i) => { const b = q.sub(2 + i * bw, dh + 1 + j * bh, bw - (bw > 8 ? 1 : 0), bh), on = c.press === k && t - c.at < 0.22, kk = i === 3 ? "o" : j === 0 ? "v" : "w", hv = hover === k; if (bh >= 3) b.box("", "", on ? "w" : hv ? "y" : i === 3 ? "o" : "k"); if (on) for (let y = 1; y < b.h - 1; y++) for (let x = 1; x < b.w - 1; x++) b.put(x, y, ".", kk); b.text((b.w - k.length) >> 1, bh >> 1, k, on || hv ? "y" : kk); }));
  }

  // ------------------------------------------------------------------ Start
  const SCENES = { terminal, network, bench, bios, boot, bisect, code, processes, calculator };
  const FIT = { network: 25, bench: 19, bios: 25 }; // Höhe, die der Inhalt braucht
  function run(what) {
    const multi = Array.isArray(what);
    AW.run({
      stillAt: { boot: 9, network: 17, bench: 26, bisect: 19, terminal: 21, code: 22 }[what] || 24,
      props: { fontSize: 18, glow: 0.3, charset: "ascii", scheme: "bunt", speed: 1, fps: 20 },
      init(s) {
        G = s.props.charset === "unicode" ? UNICODE : ASCII; const tint = TINT[s.props.scheme]; col = {};
        for (const k in COLORS) col[k] = s.color(s.props.scheme === "grau" ? AW.shade("#a6a8b0", LIGHT[k]) : tint ? AW.shade(tint, LIGHT[k]) : COLORS[k]);
      },
      frame(s, t) {
        s.clear(); const C = s.cols, R = s.rows;
        if (!multi) { const small = C < 90, w = small ? C - 4 : Math.min(C - 8, Math.max(92, Math.round(C * 0.72))), h = Math.min(FIT[what] || 999, small ? R - 2 : Math.min(R - 4, Math.max(30, Math.round(R * 0.76)))); SCENES[what](pane(s, (C - w) >> 1, (R - h) >> 1, w, h), t, s, {}); return; }
        // Arbeitsplatz: links groß, rechts gestapelt, unten eine Leiste
        const H = R - 2, names = what, wl = Math.round(C * 0.52), focus = Math.floor(t / 9) % names.length, small = C < 90;
        const boxes = small ? [[0, 0, wl, H], [wl, 0, C - wl, H >> 1], [wl, H >> 1, C - wl, H - (H >> 1)]] : [[0, 0, wl, Math.round(H * 0.6)], [wl, 0, C - wl, Math.round(H * 0.42)], [0, Math.round(H * 0.6), wl, H - Math.round(H * 0.6)], [wl, Math.round(H * 0.42), C - wl, H - Math.round(H * 0.42)]];
        boxes.forEach(([x, y, w, h], i) => SCENES[names[i]](pane(s, x + 1, y + 1, w - (x + w >= C ? 2 : 1), h), t + i * 5, s, { focus: i === focus ? "y" : "k" }));
        const bar = pane(s, 1, R - 1, C - 2, 1), d = new Date(); bar.rich(0, 0, names.map((n, i) => (i === focus ? `^y[${i + 1}]` : `^d ${i + 1} `)).join("") + "  ^f" + names[focus]); bar.right(C - 2, 0, `^dcpu ^g${Math.round(12 + 9 * wave(t * 0.4))}%^d  mem ^b41%^d  ^w${p2(d.getHours())}:${p2(d.getMinutes())}`);
      },
    });
  }
  window.AsciiTui = { run, scenes: SCENES };
})();
