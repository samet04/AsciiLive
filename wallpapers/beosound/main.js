// BeoSound 9000 – ASCII-Nachbau des Bang-&-Olufsen-CD-Turms: sechs CDs übereinander
// hinter schwarzer Glasfront, schlanker Lesearm auf einer Führung an der Seite, der auf
// der spielenden CD ruht. Gebürstetes Aluminium, skandinavische Zurückhaltung.
//
// Wiedergabe von der App ({"type":"media"}: Titel, Künstler, Album, Cover, Fortschritt,
// Play/Pause). Optional (Eigenschaft "queue") liest die Szene alle 5 s queue.json aus
// ihrem Ordner (Brücke von Spicetify/Spotify): die nächsten Titel belegen die
// Scheibenplätze von oben nach unten; ist der Vorrat am Ende, öffnet sich die Glasfront,
// die alten CDs werden ausgeworfen, neue eingeladen, die Front schließt.
//
// Die CD-Flächen entstehen mit der vorhandenen Bild-zu-ASCII-Umsetzung der Engine
// (AsciiCells aus _shared/cells.js, dieselbe Kette wie beim Foto-Wallpaper): ein Cover
// wird einmal in Zeichen umgesetzt, das Ergebnis wird je Bild animiert (Drehglanz,
// wandernde Rillen, Kamerafahrt, Auswahl). Die Kamera zeigt zuerst den ganzen Turm,
// fährt beim Plattenwechsel heraus und zoomt zum Start der Wiedergabe auf die CD.
(function () {
  "use strict";
  const AW = window.AsciiLive;
  const { sin, cos, atan2, hypot, min, max, abs, floor, ceil, round, pow, exp, PI } = Math;
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - pow(-2 * u + 2, 3) / 2);
  const hash = (x, y) => { const v = sin(x * 12.9898 + y * 78.233) * 43758.5453; return v - floor(v); };

  // ---- Welt (Längeneinheiten, Hochformat): der Turm steht fest, die Kamera fährt
  const W0 = 110, H0 = 200;
  const M = {
    LX: 13, RX: 97, TY: 3, BY: 197,          // Gehäuse (dominiert die Höhe, Breite ~ 1:2,3)
    GX0: 19, GX1: 66, GY0: 17, GY1: 183,     // Glasfront
    discX: 42, r: 13.5, pitch: 26.5, top: 34.5, // Scheiben (i von oben: y = top + pitch*i)
    railX: 62, park: 19,                     // Führung (hinter dem Glas, rechts der Platten) und Parkposition
  };
  const discY = (i) => M.top + M.pitch * i;

  // ---- Palette: gebürstetes Aluminium, schwarzes Glas, warme Anzeige
  const ALU_HI = [190, 196, 202], ALU_MID = [138, 144, 150], ALU_LO = [92, 97, 103], ALU_DK = [54, 58, 63];
  const INK = [234, 230, 220], DIM = [116, 118, 122];
  const RAMP = " .:-=+*#%@";
  const rampCh = (l) => RAMP[1 + max(0, min(8, (l * 9) | 0))].codePointAt(0);   // feine Abstufung
  const METAL = " ..--==";                            // gebürstetes Aluminium: waagerechte Striche
  const metalCh = (l) => METAL[1 + max(0, min(5, (l * 6) | 0))].codePointAt(0);
  let ACC = [217, 164, 65], accHex = "";
  const alu = (l) => [lerp(ALU_DK[0], ALU_HI[0], l), lerp(ALU_DK[1], ALU_HI[1], l), lerp(ALU_DK[2], ALU_HI[2], l)];
  function parseAccent(v) {
    if (v === accHex) return ACC;
    accHex = v;
    const m = /^#?([0-9a-f]{6})$/i.exec(String(v || ""));
    if (m) { const n = parseInt(m[1], 16); ACC = [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
    return ACC;
  }

  // ---- Base64 → Bytes (die native Szene kennt kein atob)
  function b64(t) {
    const T = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/", out = [];
    let a = 0, n = 0;
    for (let i = 0; i < t.length; i++) {
      const v = T.indexOf(t[i]); if (v < 0) continue;
      a = (a << 6) | v; n += 6;
      if (n >= 8) { n -= 8; out.push((a >> n) & 255); }
    }
    return out;
  }
  function enc64(d) {
    const T = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let out = "";
    for (let i = 0; i < d.length; i += 3) {
      const v = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
      out += T[(v >> 18) & 63] + T[(v >> 12) & 63] + T[(v >> 6) & 63] + T[v & 63];
    }
    return out;
  }

  // ---- Cover: quadratische RGB-Rohdaten (24x24 von der App, 64x64 von der Brücke) –
  // die Kantenlänge wird aus der Bytezahl abgeleitet, einmal je Titel dekodiert
  const artCache = new Map();
  function decodeArt(b) {
    if (!b) return null;
    let a = artCache.get(b);
    if (a) return a;
    const d = b64(b);
    const side = round(Math.sqrt(d.length / 3));
    if (side < 8 || side * side * 3 !== d.length) return null;
    const n = side * side;
    a = { side, r: new Float32Array(n), g: new Float32Array(n), b: new Float32Array(n), m: 1, avg: [0, 0, 0] };
    let m = 0, sr = 0, sg = 0, sb = 0;
    for (let i = 0; i < n; i++) {
      const r = d[i * 3], g = d[i * 3 + 1], q = d[i * 3 + 2];
      a.r[i] = r; a.g[i] = g; a.b[i] = q;
      sr += r; sg += g; sb += q;
      if (r > m) m = r; if (g > m) m = g; if (q > m) m = q;
    }
    a.avg = [sr / n, sg / n, sb / n];
    a.m = m > 60 ? min(1.7, 236 / m) : 1.5;
    artCache.set(b, a);
    if (artCache.size > 20) artCache.delete(artCache.keys().next().value);
    return a;
  }

  // ---- Sammlung (Ersatz für freie Plätze) bleibt über Neuladen hinweg
  const STORE = "beosound9000";
  let discs = [], lru = 1, cur = null, armSlot = 0;
  const SLT = [];                      // je Platz: Umsetzung, Ausblenden, Drehzustand
  for (let i = 0; i < 6; i++) SLT[i] = { rec: null, old: null, rot: 0, gp: 0, vel: 0 };
  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify({
        discs: discs.filter((d) => d && !d.demo).map((d) => ({ key: d.key, akey: d.akey, title: d.title, artist: d.artist, album: d.album, art: d.art, lru: d.lru })),
        lru,
      }));
    } catch (e) { /* ohne Speicher geht es auch */ }
  }
  function load() {
    try {
      const v = JSON.parse(localStorage.getItem(STORE) || "null");
      if (v && Array.isArray(v.discs)) {
        discs = v.discs.filter((d) => d && d.key).slice(0, 6);
        lru = max(1, +v.lru || discs.length);
      }
    } catch (e) { discs = []; }
  }
  load();

  // ---- Kamera, Arm, Mechanik
  const cam = { z: 1, x: W0 / 2, y: H0 / 2, tz: 1, tx: W0 / 2, ty: H0 / 2 };
  const camFull = () => { cam.tz = 0.92; cam.tx = W0 / 2; cam.ty = H0 / 2; };
  const camDisc = (i) => { cam.tz = 2; cam.tx = M.discX + 2; cam.ty = discY(i); };
  const arm = { y: M.park, from: 0, to: 0, t: 1, dur: 1 };
  function startArm(to) {
    arm.from = arm.y; arm.to = to; arm.t = 0;
    arm.dur = min(2.8, max(0.8, abs(to - arm.from) * 0.06));
  }
  // Magazinwechsel: 0 Glas öffnen, 1 auswerfen, 2 einlegen, 3 schließen
  const mech = { ph: -1, t: 0, pend: null, after: null, afterDemo: false };
  let lastMedia = null, lastDemo = false;   // letztes Media-Event: zum Wiedereinordnen nach Queue-Wechsel
  const MECH_D = [1.1, 1.5, 1.5, 1.1];

  // ---- Wiedergabe von der App: {"type":"media", title, artist, album, playing, pos, dur, art}
  function makeDisc(title, artist, album, art, demo) {
    return {
      key: (artist || "") + "|" + (title || "") + "|" + (album || ""),   // Titel-Identität
      akey: (artist || "") + "|" + (album || title),                     // Platten-Identität: Album
      title: title || "", artist: artist || "", album: album || "",
      art: art || null, from: null, fade: 1, lru: ++lru, demo: !!demo,
    };
  }
  function putDisc(i, d, prev) {
    d.lru = ++lru;
    if (prev && prev.art) { d.from = prev.art; d.fade = 0; }
    discs[i] = d;
    save();
  }
  function handleMedia(d, demo, force) {
    if (!d || d.type !== "media") return;
    if (!d.title) { cur = null; return; }
    const nd = makeDisc(d.title, d.artist, d.album, d.art, demo);
    if (cur && cur.key === nd.key) {         // gleicher Titel: nur Fortschritt/Pause
      cur.playing = !!d.playing; cur.pos = +d.pos || 0; cur.dur = +d.dur || 0; cur.at = performance.now();
      return;
    }
    lastMedia = d; lastDemo = !!demo;
    if (mech.ph >= 0) { mech.after = d; mech.afterDemo = !!demo; return; }   // kein Eingriff in laufenden Magazinwechsel
    let moved = false, mechGo = false;
    const here = discs[armSlot];
    if (here && here.akey === nd.akey) {
      // gleiches Album, neuer Titel: Information erneuern, Arm bleibt stehen
      here.title = d.title; here.artist = d.artist || ""; here.lru = ++lru; save();
    } else {
      let found = -1;
      for (let q = 0; q < 6; q++) if (discs[q] && discs[q].akey === nd.akey) { found = q; break; }
      if (found >= 0) { armSlot = found; moved = true; }   // Album liegt schon im Magazin: Arm dorthin
      else if (armSlot >= 5) {
        // Platz vorbei: von oben weitermachen – mit Queue als Magazinwechsel
        armSlot = 0;
        if (queueFresh()) { startMech(buildMagazine(nd)); mechGo = true; }
        else { putDisc(0, nd, discs[0]); moved = true; }
      } else {
        putDisc(armSlot + 1, nd, discs[armSlot + 1]);
        armSlot++; moved = true;
      }
    }
    if (moved) { camFull(); startArm(discY(armSlot)); fillBelow(5); }
    cur = { key: nd.key, akey: nd.akey, title: nd.title, artist: nd.artist, album: nd.album, playing: !!d.playing, pos: +d.pos || 0, dur: +d.dur || 0, at: performance.now(), demo: !!demo, arrived: !moved && !mechGo };
  }
  if (window.chrome && window.chrome.webview) window.chrome.webview.addEventListener("message", (e) => handleMedia(e.data));

  // ---- Spotify-Brücke (Spicetify schreibt queue.json in diesen Ordner)
  const queue = { data: null, at: 0, poll: 0, sig: undefined };
  const queueOn = (s) => !!s.props.queue && !AW.preview;
  function queueFresh() { return queue.data && Date.now() - queue.data.at < 60000; }
  async function pollQueue() {
    try {
      const r = await fetch("queue.json?" + Date.now());
      if (!r.ok) { queue.data = null; return; }
      const j = await r.json();
      if (j && Array.isArray(j.queue) && j.updated) {
        queue.data = { at: +j.updated || Date.now(), list: j.queue.filter((t) => t && t.title).slice(0, 24) };
        const sig = queue.data.list.map((t) => (t.artist || "") + "|" + (t.album || t.title)).join(",");
        if (sig !== queue.sig) { const first = queue.sig === undefined; queue.sig = sig; if (!first && mech.ph < 0) fillBelow(5); }
      } else queue.data = null;
    } catch (e) { queue.data = null; }
  }
  function nextUpcoming(used) {               // nächster Queue-Titel mit noch freiem Album
    if (!queueFresh()) return null;
    for (const t of queue.data.list) {
      const k = (t.artist || "") + "|" + (t.album || t.title);
      if (!used[k]) { used[k] = 1; return t; }
    }
    return null;
  }
  function fillBelow(upto) {                  // kommende Alben auf die Plätze unter dem Arm
    const used = {};
    if (cur) used[cur.akey] = 1;
    for (let i = 0; i <= armSlot; i++) if (discs[i]) used[discs[i].akey] = 1;
    for (let s2 = armSlot + 1; s2 <= upto; s2++) {
      const t = nextUpcoming(used);
      if (!t) break;
      const d = makeDisc(t.title, t.artist, t.album, t.art, false);
      putDisc(s2, d, discs[s2]);
    }
  }
  function buildMagazine(playing) {           // sechs frische Plätze: laufendes Album + die nächsten fünf
    const pend = [], used = {};
    pend.push(playing); used[playing.akey] = 1;
    for (let k = 1; k < 6; k++) {
      const t = nextUpcoming(used);
      if (t) pend.push(makeDisc(t.title, t.artist, t.album, t.art, false));
    }
    const rest = discs.filter((d) => d && !d.demo && !used[d.akey]).sort((a, b) => b.lru - a.lru);
    for (let k = pend.length; k < 6; k++) {
      const d = rest.shift();
      if (d) { used[d.akey] = 1; pend.push(d); }
    }
    for (let k = pend.length; k < 6; k++) pend.push(null);
    return pend;
  }
  function startMech(pend) { mech.ph = 0; mech.t = 0; mech.pend = pend; mech.committed = false; startArm(M.park); camFull(); }

  // ---- Zeichen setzen (Echtfarben: jede Zelle hat eigenes RGB in s.rgba)
  let CS = null, SX = 1, SY = 1, CXM = 0, CYM = 0;   // Kamera: Zellen je Einheit, Ursprung
  const wcx = (wx) => (wx - cam.x) * SX + CXM;
  const wcy = (wy) => (wy - cam.y) * SY + CYM;
  const cellW = (cx) => (cx - CXM) / SX + cam.x;
  const cellH = (cy) => (cy - CYM) / SY + cam.y;
  function put(s, x, y, cp, c, a) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= s.cols || y >= s.rows) return;
    const i = y * s.cols + x, o = i * 4;
    s.chars[i] = cp; s.alpha[i] = a > 1 ? 1 : a;
    s.rgba[o] = c[0]; s.rgba[o + 1] = c[1]; s.rgba[o + 2] = c[2]; s.rgba[o + 3] = 255;
  }
  function putW(s, wx, wy, cp, c, a) { put(s, wcx(wx), wcy(wy), cp, c, a); }
  function txt(s, x, y, str, c, a) {
    let i = 0;
    for (const ch of str) {
      if (ch !== " ") put(s, x + i, y, ch.codePointAt(0), c, a);
      i++;
    }
  }

  // ---- CD-Fläche: Pixel malen, dann die bestehende Umsetzung (AsciiCells) laufen lassen.
  // Läuft bei neuem Cover oder wenn die Kamera die Zellgröße merklich ändert.
  const recCache = new Map();
  function discRCells() { return M.r * SY; }
  function paintDisc(s, art, rR) {
    const cx = wcx(M.discX), cy = wcy(discY(0));
    const rr = M.r * 0.93, ringF = 10;
    const half = rR * (SX / SY) + 1;
    const x0 = max(0, floor(cx - half)), x1 = min(s.cols - 1, ceil(cx + half));
    const y0 = max(0, floor(cy - rR - 1)), y1 = min(s.rows - 1, ceil(cy + rR + 1));
    const W2 = CS.W, px = CS.px;
    const artD = decodeArt(art);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        for (let j = 0; j < 4; j++) {
          const o0 = ((y * 4 + j) * W2 + x * 2) * 4;
          for (let k = 0; k < 2; k++) {
            const wx = M.discX + (x + (k + 0.5) / 2 - cx) / SX;
            const wy = discY(0) + (y + (j + 0.5) / 4 - cy) / SY;
            const dxu = wx - M.discX, dyu = wy - discY(0);
            const dist = hypot(dxu, dyu);
            const o = o0 + k * 4;
            if (dist > M.r) { px[o] = px[o + 1] = px[o + 2] = 0; continue; }
            const aa = clamp01((M.r - 0.12 - dist) / 0.55);
            let R = 0, G = 0, B = 0;
            if (dist < M.r * 0.17) {                    // Nabe mit Spindel
              if (dist >= M.r * 0.065) {
                const c = alu(min(1, 0.5 + 0.12 * sin(dist * 30)));
                R = c[0]; G = c[1]; B = c[2];
              }
            } else if (dist > rr) {                     // Silverrim
              const c = alu(min(1, 0.36 + 0.42 * max(0, -dyu / M.r)));
              R = c[0]; G = c[1]; B = c[2];
            } else if (artD) {                          // Coverdruck
              const sd = artD.side;
              const u = clamp01(0.5 + 0.5 * dxu / rr), v = clamp01(0.5 + 0.5 * dyu / rr);
              const q = ((v * (sd - 0.01)) | 0) * sd + ((u * (sd - 0.01)) | 0);
              const gr = 1 - 0.07 * (0.5 + 0.5 * sin(dist * ringF));
              R = min(255, artD.r[q] * artD.m) * gr;
              G = min(255, artD.g[q] * artD.m) * gr;
              B = min(255, artD.b[q] * artD.m) * gr;
            } else {                                    // unbespielte CD
              const band = max(0, 1 - abs(dist / M.r - 0.55) * 1.8);
              const l = clamp01(0.42 + 0.26 * band + 0.06 * sin(dist * ringF) + 0.06 * max(0, -dyu / M.r));
              const c = alu(l);
              R = c[0]; G = c[1]; B = c[2];
            }
            px[o] = R * aa; px[o + 1] = G * aa; px[o + 2] = B * aa;
          }
        }
      }
    }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) CS.drawCell(x, y);
    // Momentaufnahme relativ zum Scheibenmittelpunkt (Zellen sind höher als breit: eigener Radius je Achse)
    const RV = ceil(rR) + 1, RH = ceil(half) + 1, w2 = 2 * RH + 1, h2 = 2 * RV + 1, n = w2 * h2;
    const rec = { art: art || "", r: rR, RH, RV, w: w2, ch: new Uint32Array(n), rg: new Float32Array(n * 3), al: new Float32Array(n) };
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const si = y * s.cols + x, o = si * 4;
      const rx = round(x - cx), ry = round(y - cy);
      if (abs(rx) > RH || abs(ry) > RV) continue;
      const di = (ry + RV) * w2 + (rx + RH);
      rec.ch[di] = s.chars[si];
      rec.rg[di * 3] = s.rgba[o]; rec.rg[di * 3 + 1] = s.rgba[o + 1]; rec.rg[di * 3 + 2] = s.rgba[o + 2];
      rec.al[di] = s.alpha[si];
    }
    return rec;
  }
  function getRec(s, art) {
    const rR = round(discRCells() * 2) / 2;
    const k = (art || "") + "|" + rR;
    let rec = recCache.get(k);
    if (!rec) {
      rec = paintDisc(s, art, rR);
      recCache.set(k, rec);
      if (recCache.size > 30) recCache.delete(recCache.keys().next().value);
    }
    return rec;
  }
  function ensureSlots(s, dt) {
    for (let i = 0; i < 6; i++) {
      const d = discs[i];
      const rec = getRec(s, d ? d.art : null);
      if (SLT[i].rec !== rec) { SLT[i].old = SLT[i].rec; SLT[i].rec = rec; }
      if (d && d.fade < 1) d.fade = min(1, d.fade + dt * 0.9);
    }
  }

  // ---- CD je Bild: Momentaufnahme mit Drehglanz, wandernden Rillen und Auswahl
  function drawDisc(s, i, offW, alpha, recO, oldO) {
    const rec = recO || (SLT[i] && SLT[i].rec);
    if (!rec) return;
    const old = oldO !== undefined ? oldO : SLT[i].old;
    const d = discs[i], f = SLT[i];
    const fa = d && old && d.fade < 1 ? d.fade : 1;
    const selD = i === armSlot && !!cur;
    const cx = wcx(M.discX + (offW || 0)), cy = wcy(discY(i));
    const ringF = 10, rot = f.rot;
    for (let ry = -rec.RV; ry <= rec.RV; ry++) {
      for (let rx = -rec.RH; rx <= rec.RH; rx++) {
        const n = (ry + rec.RV) * rec.w + (rx + rec.RH);
        let ch = rec.ch[n];
        if (!ch || ch === 32) continue;
        let R = rec.rg[n * 3], G = rec.rg[n * 3 + 1], B = rec.rg[n * 3 + 2], a = rec.al[n];
        if (old && fa < 1 && old.RH === rec.RH && old.RV === rec.RV) {
          const oc = old.ch[n];
          if (oc && oc !== 32) {
            ch = fa < 0.5 ? oc : ch;
            R = lerp(old.rg[n * 3], R, fa); G = lerp(old.rg[n * 3 + 1], G, fa); B = lerp(old.rg[n * 3 + 2], B, fa);
            a = lerp(old.al[n], a, fa);
          }
        }
        const wxu = (rx + 0.5) / SX, wyu = (ry + 0.5) / SY;
        const dist = hypot(wxu, wyu), ang = atan2(wyu, wxu);
        const gr = 1 - 0.08 * (0.5 + 0.5 * sin(dist * ringF - f.gp));         // Rillen wandern
        const sheen = pow(max(0, cos(ang - rot + 2.3)), 20) * 0.6;            // Schleifglanz dreht
        const back = pow(max(0, cos(ang - rot - 0.9 + PI)), 14) * 0.32;       // Gegenlicht
        const spec = sheen + back + pow(max(0, cos(ang + 2.35)), 8) * 0.22 * (0.3 + 0.7 * sin(PI * min(1, dist / M.r)));
        R *= gr; G *= gr; B *= gr;
        R += (255 - R) * spec; G += (255 - G) * spec; B += (255 - B) * spec;
        a = min(1, a * gr + spec * 0.25);
        if (!selD) {
          const gray = (R + G + B) / 3;
          R = (R + (gray - R) * 0.4) * 0.62; G = (G + (gray - G) * 0.4) * 0.62; B = (B + (gray - B) * 0.4) * 0.62;
          a *= 0.9;
        }
        a *= alpha;
        if (a < 0.02) continue;
        put(s, cx + rx, cy + ry, ch, [R, G, B], a);
      }
    }
    if (!offW && selD && f.vel > 0.05) {               // drehende Markierung auf der Spindel
      const hr = M.r * 0.12;
      putW(s, M.discX + cos(rot) * hr, discY(i) + sin(rot) * hr, 42, [235, 228, 214], 0.85 * f.vel);
    }
  }

  // ---- Gehäuse: Fasen, Glas, Bodenschein (alles in Weltkoordinaten)
  function drawMachine(s) {
    const x0 = max(0, floor(wcx(M.LX - 2))), x1 = min(s.cols - 1, ceil(wcx(M.RX + 2)));
    const y0 = max(0, floor(wcy(M.TY - 1))), y1 = min(s.rows - 1, ceil(wcy(M.BY + 2)));
    for (let y = y0; y <= y1; y++) {
      const wy = cellH(y);
      for (let x = x0; x <= x1; x++) {
        const wx = cellW(x);
        if (wx < M.LX - 1.6 || wx > M.RX + 1.6 || wy < M.TY - 1 || wy > M.BY + 1) {
          if (wy > M.BY + 1.5 && wy < M.BY + 5 && hash(x, y * 3) < 0.3) put(s, x, y, 46, ALU_DK, 0.09);
          continue;
        }
        const side = 1 - max(0, abs(wx - (M.LX + M.RX) / 2) - (M.RX - M.LX) / 2 + 2.4) * 0.06;
        if (wy < M.GY0) {                              // oberer Balken
          const l = clamp01((0.86 - (wy - M.TY) / 12 * 0.3 + (hash(x >> 3, y * 7) - 0.5) * 0.10) * side);
          put(s, x, y, metalCh(l), alu(l), 0.8);
        } else if (wy > M.GY1) {                       // unterer Balken
          const l = clamp01((0.30 + (M.BY - wy) / 12 * 0.30 + (hash(x >> 3, y * 7) - 0.5) * 0.08) * side);
          put(s, x, y, metalCh(l), alu(l), 0.72);
        } else if (wx < M.GX0) {                       // linke Aluminiumkante
          const l = clamp01(0.62 - (wx - M.LX) / 3 * 0.4 + (hash(y >> 2, x) - 0.5) * 0.06);
          put(s, x, y, l > 0.52 ? 124 : l > 0.3 ? 58 : 46, alu(l), 0.75);
        } else if (wx > M.GX1) {                       // rechte Leiste mit Führung
          const l = clamp01(0.55 - (wx - M.GX1) / 10 * 0.32 + (hash(y >> 2, x + 7) - 0.5) * 0.06);
          put(s, x, y, l > 0.42 ? 124 : 46, alu(l), 0.62);
        } else if (wy < M.GY0 + 0.9) {                 // Glaskante oben
          put(s, x, y, 45, [150, 158, 168], 0.11);
        } else if (wx < M.GX0 + 0.8 || wx > M.GX1 - 0.8) {  // Glas-Kanten
          put(s, x, y, 124, [120, 128, 138], 0.14);
        } else if (hash(x, y) < 0.045) {               // Glas: nahezu leer
          put(s, x, y, 46, [64, 72, 84], 0.09);
        }
      }
    }
    if (cam.z < 1.4) txt(s, round(wcx((M.LX + M.RX) / 2) - 6.5), round(wcy(M.TY + 5.5)), "BeoSound 9000", ALU_DK, 0.55);
  }

  // ---- Glasfront (lässt sich für den Magazinwechsel absenken): sichtbare Scheibe mit
  // Kanten und Reflexstreifen, Inhalt dahinter liegt hinter dem Glas
  let glassOff = 0;
  function drawGlass(s) {
    const span = M.GX1 - M.GX0, vspan = M.GY1 - M.GY0;
    const gy0 = M.GY0 + glassOff, gy1 = M.GY1 + glassOff;
    const x0 = max(0, floor(wcx(M.GX0))), x1 = min(s.cols - 1, ceil(wcx(M.GX1)));
    const y0 = max(0, floor(wcy(gy0) + 1)), y1 = min(s.rows - 1, ceil(wcy(gy1) - 1));
    for (let y = y0; y <= y1; y++) {
      const wy = cellH(y);
      if (wy < gy0 || wy > gy1) continue;
      const vert = 1 - (wy - gy0) / vspan * 0.55;
      const edge = min(wy - gy0, gy1 - wy) < 0.7;              // Kanten der Scheibe
      for (let x = x0; x <= x1; x++) {
        const wx = cellW(x);
        if (wx < M.GX0 || wx > M.GX1) continue;
        const u = (wx - M.GX0) + (gy1 - wy) * 0.55;
        const i = y * s.cols + x, o = i * 4;
        if (edge) {
          s.rgba[o] += (ALU_HI[0] - s.rgba[o]) * 0.3; s.rgba[o + 1] += (ALU_HI[1] - s.rgba[o + 1]) * 0.3; s.rgba[o + 2] += (ALU_HI[2] - s.rgba[o + 2]) * 0.3;
          s.alpha[i] = min(1, s.alpha[i] + 0.25);
          continue;
        }
        const k = (max(0, 1 - abs(u - span * 0.3) / 4.5) * 0.16 + max(0, 1 - abs(u - span * 0.72) / 11) * 0.09 + 0.05) * vert;
        if (s.chars[i] === 32) put(s, x, y, 46, [160, 168, 180], k);
        else {
          s.rgba[o] += (215 - s.rgba[o]) * k * 0.6; s.rgba[o + 1] += (222 - s.rgba[o + 1]) * k * 0.6; s.rgba[o + 2] += (235 - s.rgba[o + 2]) * k * 0.6;
          s.alpha[i] = min(1, s.alpha[i] + k * 0.55);
        }
      }
    }
  }

  // ---- Raum: warmes Ambientlicht, Lichtpool und Spiegelung am Boden
  function drawRoom(s) {
    const mcxw = (M.LX + M.RX) / 2;
    const glowY = (M.TY + M.BY) / 2 + 14;
    const rxu = 78, ryu = 122;                     // Reichweite in Welt-Einheiten
    const cx = wcx(mcxw), cy = wcy(glowY);
    const x0 = max(0, floor(cx - rxu * SX)), x1 = min(s.cols - 1, ceil(cx + rxu * SX));
    const y0 = max(0, floor(cy - ryu * SY)), y1 = min(s.rows - 1, ceil(cy + ryu * SY));
    const warm = [ACC[0] * 0.5 + 74, ACC[1] * 0.4 + 52, ACC[2] * 0.32 + 32];
    for (let y = y0; y <= y1; y++) {
      const wy = cellH(y);
      for (let x = x0; x <= x1; x++) {
        const wx = cellW(x);
        const dx = (wx - mcxw) / rxu, dy = (wy - glowY) / ryu;
        let g = exp(-(dx * dx + dy * dy) * 0.95);
        if (wy > M.BY) {                           // Lichtpool auf dem Boden
          const fx = (wx - mcxw) / 64, fy = (wy - M.BY) / 40;
          g = max(g, exp(-(fx * fx + fy * fy) * 0.8));
        }
        const a = g * 0.55;
        if (a < 0.02 || hash(x, y) > 0.8) continue;
        const ch = a > 0.24 ? 61 : a > 0.12 ? 45 : a > 0.05 ? 58 : 46;
        put(s, x, y, ch, warm, a);
      }
    }
    // Bodenlinie
    const fy2 = wcy(M.BY + 1.6);
    if (fy2 >= 0 && fy2 < s.rows) {
      const xa = max(0, floor(wcx(mcxw - 40))), xb = min(s.cols - 1, ceil(wcx(mcxw + 40)));
      for (let x = xa; x <= xb; x++) if (hash(x, 3) < 0.85) put(s, x, round(fy2), 45, warm, 0.2);
    }
  }

  // ---- Spiegelung des Geräts im Boden (weich gekippt, warm abgedunkelt)
  function drawReflection(s) {
    const base = wcy(M.BY + 1.6);
    if (base < 0 || base > s.rows - 2) return;
    const rows = min(34, s.rows - 1 - base);
    const wob = performance.now() * 0.0005;
    for (let dy = 1; dy <= rows; dy++) {
      const y = floor(base) + dy;
      const wy = cellH(y);
      const sy = round(wcy(2 * (M.BY + 1.6) - wy));
      if (sy < 0 || sy >= s.rows) break;
      const fade = 0.48 * (1 - dy / (rows + 2));
      const off = round(sin(wy * 0.8 + wob) * (0.5 + dy * 0.08));
      for (let x = 0; x < s.cols; x++) {
        const sx2 = x + off;
        if (sx2 < 0 || sx2 >= s.cols) continue;
        const si = sy * s.cols + sx2, di = y * s.cols + x;
        if (s.chars[si] === 32) continue;
        const a = s.alpha[si] * fade;
        if (a < 0.02) continue;
        s.chars[di] = s.chars[si];
        s.rgba[di * 4] = s.rgba[si * 4] * 0.8 + ACC[0] * 0.16;
        s.rgba[di * 4 + 1] = s.rgba[si * 4 + 1] * 0.74 + ACC[1] * 0.14;
        s.rgba[di * 4 + 2] = s.rgba[si * 4 + 2] * 0.66 + ACC[2] * 0.12;
        s.alpha[di] = a;
      }
    }
  }

  // ---- Sanfter Schein hinter der spielenden CD
  let glowK = 0;  function drawGlow(s) {
    if (glowK < 0.03) return;
    const pulse = 0.85 + 0.15 * sin(performance.now() * 0.002);
    const cx = wcx(M.discX), cy = wcy(discY(armSlot));
    const x0 = max(0, floor(cx - M.r * 1.7 * SX / (s.cw / s.ch))), x1 = min(s.cols - 1, ceil(cx + M.r * 1.7 * SX / (s.cw / s.ch)));
    const y0 = max(0, floor(cy - M.r * 1.7 * SY)), y1 = min(s.rows - 1, ceil(cy + M.r * 1.7 * SY));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const wxu = (x + 0.5 - cx) / SX, wyu = (y + 0.5 - cy) / SY;
        const dist = hypot(wxu, wyu);
        if (dist < M.r || dist > M.r * 1.55) continue;
        const k = glowK * 0.16 * pulse * max(0, 1 - (dist - M.r) / (0.55 * M.r));
        if (k < 0.015) continue;
        const i = y * s.cols + x;
        if (s.chars[i] === 32) put(s, x, y, 46, [214, 208, 196], k);
      }
    }
  }

  // ---- Lesewagen (wie das Original): breite gebürstete Aluminium-Platte auf der Führung,
  // die laufende CD liegt in der runden Öffnung. Wird HINTER den Platten gezeichnet.
  function drawCarriage(s) {
    const cyw = arm.y;
    const px0 = M.discX - M.r - 7, px1 = M.discX + M.r + 4;
    const py0 = cyw - 28, py1 = cyw + 28;
    const ap = M.r + 1.3;
    const x0 = max(0, floor(wcx(px0))), x1 = min(s.cols - 1, ceil(wcx(px1)));
    const y0 = max(0, floor(wcy(py0))), y1 = min(s.rows - 1, ceil(wcy(py1)));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const wx = cellW(x), wy = cellH(y);
        if (hypot(wx - M.discX, wy - cyw) < ap) continue;      // runde Öffnung: CD zeigt durch
        const cr = 5, cxr = min(wx - px0, px1 - wx), cyr = min(wy - py0, py1 - wy);
        if (cxr < cr && cyr < cr && hypot(cr - cxr, cr - cyr) > cr) continue;   // abgerundet
        const u = (wx - px0) / (px1 - px0);
        const l = max(0, min(1, 0.28 + 0.52 * u + 0.07 * sin(wy * 2.1)));
        put(s, x, y, metalCh(l), [ALU_MID[0] * (0.55 + 0.6 * u), ALU_MID[1] * (0.55 + 0.6 * u), ALU_MID[2] * (0.55 + 0.6 * u)], 0.88);
      }
    }
  }

  // ---- Lesering und Laserpunkt ueber der spielenden CD
  function drawArm(s, t) {
    const cyw = arm.y;
    const px0 = M.discX - M.r - 7;
    const pulse = 0.5 + 0.5 * sin(t * 2.3);
    for (let a = 0; a < 72; a++) {                             // warmer Lichtring, rechts am stärksten
      const ang = a / 72 * 2 * PI;
      const side = 0.3 + 0.7 * max(0, cos(ang - 0.3));
      putW(s, M.discX + cos(ang) * (M.r + 1.2), cyw + sin(ang) * (M.r + 1.2), 43, ACC, side * (0.45 + 0.2 * pulse));
    }
    put(s, round(wcx(px0 + 3.5)), round(wcy(cyw - 2)), 46, [255, 60, 50], 0.9);   // Laserpunkt
  }

  // ---- Anzeige unten im Bild (bildschirmfest, bleibt beim Zoomen lesbar)
  const fmt = (v) => { v = max(0, v | 0); return ((v / 60) | 0) + ":" + ("0" + (v % 60)).slice(-2); };
  const cut = (str, n) => { str = String(str || ""); return str.length > n ? str.slice(0, n - 1).trimEnd() + "..." : str; };
  function wrapTxt(str, n) {                    // Wortumbruch, höchstens zwei Zeilen
    const words = String(str || "").split(" "), out = [];
    let line = "";
    for (const w of words) {
      if (line && (line + " " + w).length > n) { out.push(line); line = w; }
      else line = line ? line + " " + w : w;
      if (out.length === 2) break;
    }
    if (line && out.length < 2) out.push(line);
    if (out.length === 2 && out.join(" ").length < String(str).length - 1) out[1] = cut(out[1], n - 1);
    return out;
  }
  function drawHud(s, panelK) {
    const R = s.rows, C = s.cols, y = max(6, R - 7);   // über der Taskleiste bleiben
    const live = AW.hasAudio() && cur && cur.playing;
    if (s.props.eq !== false && panelK < 0.6) {      // Balken: nur in der Totale (zoomt die Spalte)
      const eqK = 1 - panelK;
      const b = live && AW.audio && AW.audio.length ? AW.audio : null;
      const n = min(28, max(8, floor(C * 0.18))), x0 = round(C / 2 - n), base = y - 1, hmax = min(3, R - y - 1);
      for (let i = 0; i < n; i++) {
        const x = x0 + i * 2;
        let v = 0;
        if (b) {
          const f = (i + 0.5) / n * (b.length - 1), q = floor(f);
          v = clamp01(pow(b[q] + (b[min(b.length - 1, q + 1)] - b[q]) * (f - q), 1.2) * 1.15);
        }
        const h = round(v * hmax), k = min(1, 0.25 + v * 0.75);
        const c = [lerp(DIM[0], ACC[0], k), lerp(DIM[1], ACC[1], k), lerp(DIM[2], ACC[2], k)];
        for (let q = 0; q < h; q++) put(s, x, base - q, q === h - 1 ? 43 : 58, c, (0.3 + 0.5 * v) * eqK);
        if (!h && (i & 1) === 0) put(s, x, base, 46, DIM, 0.10 * eqK);
      }
    }
    const xa = 2, xb = C - 3, infoK = 1 - panelK;
    if (cur) {
      const pos = cur.playing ? min(cur.dur, cur.pos + (performance.now() - cur.at) / 1000) : cur.pos;
      const right = (cur.playing ? "" : "II ") + fmt(pos) + " / " + fmt(cur.dur);
      let left = cur.title + " - " + cur.artist;
      const maxw = xb - xa - right.length - 3;
      if (left.length > maxw) left = left.slice(0, max(0, maxw - 2)).trimEnd() + "...";
      if (infoK > 0.03) {                        // beim Heranzoomen übernehmen die Seitenflächen
        txt(s, xa, y, left, INK, (cur.playing ? 0.9 : 0.5) * infoK);
        txt(s, xb - right.length + 1, y, right, cur.playing ? INK : DIM, (cur.playing ? 0.75 : 0.55) * infoK);
        const py = y + 1, w = xb - xa, f = cur.dur > 0 ? clamp01(pos / cur.dur) : 0;
        for (let x = xa; x <= xb; x++) put(s, x, py, 45, (x - xa) <= f * w ? ACC : DIM, ((x - xa) <= f * w ? 0.55 : 0.16) * infoK);
        put(s, round(xa + f * w), py, 42, ACC, 0.95 * infoK);
      }
    } else {
      txt(s, xa, y, "BeoSound ASCII", DIM, 0.35);
      txt(s, xb - 3, y, "9000", DIM, 0.35);
    }
  }

  // ---- Seitenflächen (vertikale Spalten, oben nach unten):
  // links Mini-Cover, Titel (groß), Interpret, Album und die kommenden Titel;
  // rechts Zustand, Zeit (groß), senkrechter Fortschrittsbalken und der Equalizer.
  // Im Zoom voll, in der Totale gedimmt stehen sie weiter – im Leerlauf zeigt die
  // linke Spalte die Platte, auf der der Arm ruht.
  // 3x5-Zeichensatz für die großen Zeilen (Titel, Zeit): 3 Bit je Zeile, MSB links
  const FONT3 = {
    A: [7, 5, 7, 5, 5], B: [6, 5, 6, 5, 6], C: [7, 4, 4, 4, 7], D: [6, 5, 5, 5, 6], E: [7, 4, 6, 4, 7],
    F: [7, 4, 6, 4, 4], G: [7, 4, 5, 5, 7], H: [5, 5, 7, 5, 5], I: [7, 2, 2, 2, 7], J: [1, 1, 1, 5, 7],
    K: [5, 5, 6, 5, 5], L: [4, 4, 4, 4, 7], M: [5, 7, 5, 5, 5], N: [6, 5, 5, 5, 5], O: [7, 5, 5, 5, 7],
    P: [7, 5, 7, 4, 4], Q: [7, 5, 5, 7, 1], R: [7, 5, 6, 5, 5], S: [7, 4, 7, 1, 7], T: [7, 2, 2, 2, 2],
    U: [5, 5, 5, 5, 7], V: [5, 5, 5, 5, 2], W: [5, 5, 7, 7, 5], X: [5, 5, 2, 5, 5], Y: [5, 5, 2, 2, 2],
    Z: [7, 1, 2, 4, 7], "0": [7, 5, 5, 5, 7], "1": [2, 6, 2, 2, 7], "2": [7, 1, 7, 4, 7], "3": [7, 1, 7, 1, 7],
    "4": [5, 5, 7, 1, 1], "5": [7, 4, 7, 1, 7], "6": [7, 4, 7, 5, 7], "7": [7, 1, 2, 2, 2], "8": [7, 5, 7, 5, 7],
    "9": [7, 5, 7, 1, 7], ":": [0, 2, 0, 2, 0], "/": [1, 1, 2, 4, 4], "-": [0, 0, 7, 0, 0], ".": [0, 0, 0, 0, 2],
    ",": [0, 0, 0, 2, 4], "'": [2, 2, 0, 0, 0], "&": [6, 5, 6, 5, 7], "!": [2, 2, 2, 0, 2], "?": [7, 1, 3, 0, 2],
    "(": [1, 2, 2, 2, 1], ")": [4, 2, 2, 2, 4], "+": [0, 2, 7, 2, 0], ">": [4, 2, 1, 2, 4], " ": [0, 0, 0, 0, 0],
  };
  function drawBig(s, x, y, str, c, a) {          // 3x5: 4 Spalten je Zeichen (3 + Abstand)
    let px = x;
    for (const ch0 of String(str).toUpperCase()) {
      const g = FONT3[ch0];
      if (g) for (let ry = 0; ry < 5; ry++) for (let rx = 0; rx < 3; rx++) if (g[ry] >> (2 - rx) & 1) put(s, px + rx, y + ry, 35, c, a);
      px += 4;
    }
    return px - x - 1;
  }
  function drawPanels(s, t) {
    const k = max(0.45, clamp01((cam.z - 1.35) / 0.55));   // Totale: gedimmt sichtbar, Zoom: voll
    const d0 = cur || discs[armSlot];                       // Leerlauf: die Platte unter dem Arm
    if (!d0 || s.cols < 110) return;
    const C = s.cols, R = s.rows, y0 = round(R * 0.13), A = s.cw / s.ch;
    const pos = cur ? (cur.playing ? min(cur.dur, cur.pos + (performance.now() - cur.at) / 1000) : cur.pos) : 0;
    const playing = !!cur && cur.playing, dur = cur ? cur.dur : 0;
    // ---------- linke Spalte
    const lx = 4;
    const ad = decodeArt(d0.art);
    const mc = ad ? [min(255, ad.avg[0] * 1.2 + 34), min(255, ad.avg[1] * 1.2 + 26), min(255, ad.avg[2] * 1.2 + 20)] : ALU_MID;
    const mcx = lx + 10, mcy = y0 + 7, mr = 6.4, rot = SLT[armSlot].rot;
    const x0 = max(0, floor(mcx - mr / A)), x1 = min(C - 1, ceil(mcx + mr / A));
    const yy0 = max(0, floor(mcy - mr)), yy1 = min(R - 1, ceil(mcy + mr));
    for (let y = yy0; y <= yy1; y++) for (let x = x0; x <= x1; x++) {
      const d = hypot((x - mcx) * A, y - mcy);
      if (d > mr || d < 1) continue;               // runde Mini-CD mit Spindel
      let ch, c, a;
      if (d < 2.4) { ch = 43; c = mc; a = 0.9; }
      else if (d < mr * 0.82) {
        const g = 0.7 + 0.3 * sin(d * 3.1 - rot * 2);
        ch = rampCh(0.3 + 0.35 * g); c = [mc[0] * g, mc[1] * g, mc[2] * g]; a = 0.8;
      } else { ch = 46; c = ALU_HI; a = 0.65; }
      put(s, x, y, ch, c, a * k);
    }
    const tw = min(11, floor((s.cols * 0.3) / 4));   // Titelbreite in Zeichen
    const tl = wrapTxt(d0.title, tw);
    let ty = y0 + 16;
    for (const ln of tl) { drawBig(s, lx, ty, ln, INK, 0.95 * k); ty += 6; }
    txt(s, lx, ty + 1, cut(d0.artist, 30), DIM, 0.7 * k);
    txt(s, lx, ty + 2, cut(d0.album, 30), DIM, 0.45 * k);
    if (queueFresh()) {                               // kommende Titel von der Brücke
      const list = queue.data.list;
      for (let q = 0; q < 4 && q < list.length; q++) {
        const e = list[q];
        txt(s, lx, ty + 5 + q * 2, "-> " + cut(e.title, 24), DIM, (0.52 - q * 0.08) * k);
      }
    }
    // ---------- rechte Spalte
    const xr = C - 5, f = dur > 0 ? clamp01(pos / dur) : 0, bh = 14;
    drawBig(s, xr - 9, y0, playing ? ">" : "II", ACC, 0.9 * k);
    const t1 = cur ? fmt(pos) : "--:--", t2 = cur ? fmt(dur) : "--:--";
    drawBig(s, xr - (t1.length * 4 - 1), y0 + 7, t1, INK, 0.9 * k);
    for (let j = 0; j < bh; j++) {                    // senkrechter Fortschritt, von unten voll
      const on = (bh - 1 - j) / bh <= f;
      put(s, xr, y0 + 15 + j, on ? 35 : 46, on ? ACC : DIM, (on ? 0.8 : 0.18) * k);
    }
    txt(s, xr - t2.length - 1, y0 + 15 + bh + 1, "/ " + t2, DIM, 0.5 * k);
    const b = AW.hasAudio() && playing && AW.audio && AW.audio.length ? AW.audio : null;
    const n = 10, ex0 = xr - (n - 1) * 2, base = y0 + 15 + bh + 6;
    for (let i = 0; i < n; i++) {
      let v = 0;
      if (b) {
        const f2 = (i + 0.5) / n * (b.length - 1), q2 = floor(f2);
        v = clamp01(pow(b[q2] + (b[min(b.length - 1, q2 + 1)] - b[q2]) * (f2 - q2), 1.2) * 1.15);
      }
      const h = round(v * 6), kk = min(1, 0.25 + v * 0.75);
      const c = [lerp(DIM[0], ACC[0], kk), lerp(DIM[1], ACC[1], kk), lerp(DIM[2], ACC[2], kk)];
      for (let q3 = 0; q3 < h; q3++) put(s, ex0 + i * 2, base - q3, q3 === h - 1 ? 43 : 58, c, (0.3 + 0.5 * v) * k);
      if (!h && (i & 1) === 0) put(s, ex0 + i * 2, base, 46, DIM, 0.1 * k);
    }
  }

  // ---- Physik je Bild: Kamera, Arm, Drehzahl, Mechanik
  function step(s, t, dt) {
    // Kamera in Richtung Ziel gleiten lassen
    const k = min(1, dt * 2.6);
    cam.z += (cam.tz - cam.z) * k; cam.x += (cam.tx - cam.x) * k; cam.y += (cam.ty - cam.y) * k;
    // Arm
    if (arm.t < 1) {
      arm.t = min(1, arm.t + dt / max(0.2, arm.dur));
      arm.y = lerp(arm.from, arm.to, ease(arm.t));
    }
    const arrived = arm.t >= 1;
    const wantSpin = !!(cur && cur.playing && arrived && mech.ph < 0);
    const wantHere = !!cur && arrived && mech.ph < 0;
    if (wantHere && !cur.arrived) { cur.arrived = true; camDisc(armSlot); }   // Wiedergabe beginnt: heranzoomen
    if (!cur) camFull();
    for (let i = 0; i < 6; i++) {
      const f = SLT[i], on = i === armSlot && wantSpin;
      f.vel += ((on ? 1 : 0) - f.vel) * min(1, dt * (on ? 1.2 : 0.5));
      f.rot += f.vel * 2.4 * dt;
      f.gp += (f.vel * 15 + 0.6) * dt;
    }
    glowK += ((wantSpin ? 1 : 0) - glowK) * min(1, dt * 1.5);
    const d = discs[armSlot];
    if (d && d.fade < 1) d.fade = min(1, d.fade + dt * 0.9);
    // Magazinwechsel
    if (mech.ph >= 0) {
      mech.t += dt;
      const ph = mech.ph, u = mech.t / MECH_D[ph];
      glassOff = ph === 0 ? ease(clamp01(u)) * (M.GY1 - M.GY0 + 6) : ph === 3 ? (1 - ease(clamp01(u))) * (M.GY1 - M.GY0 + 6) : M.GY1 - M.GY0 + 6;
      if (ph === 1) { for (let i = 0; i < 6; i++) { const dd = discs[i]; if (dd) dd.eject = clamp01((mech.t - i * 0.1) / 0.9); } }
      if (ph === 2 && mech.committed) { for (let i = 0; i < 6; i++) { const dd = discs[i]; if (dd) dd.insert = clamp01((mech.t - (5 - i) * 0.12) / 0.8); } }
      if (u >= 1) {
        mech.t = 0; mech.ph++;
        if (mech.ph === 2 && !mech.committed) {   // neue Plätze einsetzen
          mech.committed = true;
          discs = mech.pend; mech.pend = null;
          for (let i = 0; i < 6; i++) {
            SLT[i].rec = discs[i] ? getRec(s, discs[i].art) : null;
            SLT[i].old = null; SLT[i].vel = 0; SLT[i].rot = 0;
            if (discs[i]) discs[i].insert = 0;
          }
          save();
        }
        if (mech.ph > 3) { mech.ph = -1; mech.committed = false; glassOff = 0; startArm(discY(armSlot)); fillBelow(5); if (mech.after) { const d2 = mech.after, dm2 = mech.afterDemo; mech.after = null; handleMedia(d2, dm2); } }
      }
    } else {
      glassOff = 0;
      // Arm ruht oben, wenn nichts läuft
      const want = cur ? discY(armSlot) : M.park;
      if (arm.t >= 1 && abs(arm.to - want) > 0.5) startArm(want);
    }
  }

  // ---- Demo (Eigenschaft "demo"): simuliert die Wiedergabe, wenn nichts läuft
  const demoArts = [], demoNames = ["Nordlicht", "Morgenrot", "Tiefsee", "Schachbrett", "Wellen", "Wüstenwind"];
  const demoTracks = ["Erstes Licht", "Horizont", "Stille Wasser", "Weißes Rauschen", "Flut", "Passat", "Zweites Licht", "Rückkehr"];
  function demoArt(k) {
    if (demoArts[k]) return demoArts[k];
    const b = new Uint8Array(1728);
    for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
      const u = x / 23, v = y / 23;
      let r, g, q;
      if (k === 0) { r = 40 + 200 * v; g = 60 + 120 * v; q = 90; }
      else if (k === 1) { const sc = ((x + y) >> 2) & 1; r = sc ? 230 : 40; g = sc ? 150 : 60; q = sc ? 60 : 160; }
      else if (k === 2) { const dd = hypot(u - 0.5, v - 0.5); r = 250 - 180 * dd; g = 140; q = 60 + 200 * dd; }
      else if (k === 3) { const sc = (x >> 2) & 1, t2 = (y >> 2) & 1; r = sc === t2 ? 30 : 200; g = sc === t2 ? 180 : 70; q = sc === t2 ? 150 : 40; }
      else if (k === 4) { r = 30; g = 90 + 150 * sin(x * 0.6); q = 120 + 100 * cos(y * 0.5); }
      else { r = 220 - 8 * x; g = 60 + 8 * y; q = 40 + 4 * x; }
      const o = (y * 24 + x) * 3;
      b[o] = r; b[o + 1] = g; b[o + 2] = q;
    }
    return (demoArts[k] = enc64(b));
  }
  let demoPhase = -1;
  let perfMs = 4, degradeAt = 0;        // Leistungshüter (Arbeitszeit je Bild)

  AW.run({
    colorMode: "rgb",
    props: { fontSize: 8, glow: 0.15, fps: 30, background: "#04060a", accent: "#d9a441", eq: true, queue: false, demo: false },
    init(s) {
      CS = window.AsciiCells ? AsciiCells(s) : null;
      camFull();
      recCache.clear();
      for (let i = 0; i < 6; i++) { SLT[i].rec = null; SLT[i].old = null; }
    },
    frame(s, t, dt) {
      const frameStart = performance.now();
      if (!CS || !G2(s)) return;
      parseAccent(s.props.accent);
      // Spotify-Brücke: alle 5 s nachsehen, nur wenn zugeschaltet
      if (queueOn(s)) { queue.poll += dt; if (queue.poll > 5) { queue.poll = 0; pollQueue(); } }
      // Demo-Wiedergabe, solange keine echte läuft; mit "queue" auch die Warteschlange
      if (s.props.demo && (!cur || cur.demo)) {
        const per = max(2, 12 / (+s.props.demoRate || 1));
        const ph = floor(t / per) % 8, idx = ph < 6 ? ph : ph - 6, on = ph !== 7;
        if (s.props.queue && !queue.data) {
          const list = [];
          for (let k = 0; k < 6; k++) list.push({ title: demoTracks[k], artist: "Ascii Demo", album: demoNames[k], art: demoArt(k) });
          queue.data = { at: Date.now(), list };
        }
        if (s.props.queue && queue.data) queue.data.at = Date.now();   // frisch halten
        if (ph !== demoPhase) {
          demoPhase = ph;
          handleMedia({ type: "media", title: demoTracks[ph], artist: "Ascii Demo", album: demoNames[idx], playing: on, pos: t % 37, dur: 37, art: demoArt(idx) }, true);
        } else if (cur) { cur.playing = on; cur.pos = t % 37; cur.at = performance.now(); }
      }
      step(s, t, dt);
      ensureSlots(s, dt);
      s.clear();
      drawRoom(s);
      drawMachine(s);
      drawGlow(s);
      // Magazin: auswerfen (alte Plätze nach links) und einlegen (neue von links)
      if (mech.ph === 1) {
        for (let i = 0; i < 6; i++) { const dd = discs[i]; if (dd && dd.eject > 0) drawDisc(s, i, -ease(dd.eject) * 55, 1 - dd.eject * 0.85); }
      } else if (mech.ph === 2) {
        for (let i = 0; i < 6; i++) { const dd = discs[i]; if (dd && dd.insert > 0) drawDisc(s, i, -55 + ease(dd.insert) * 55, dd.insert); }
      } else {
        for (let i = 0; i < 6; i++) drawDisc(s, i, 0, 1);
      }
      drawArm(s, t);
      drawGlass(s);
      drawReflection(s);
      const panelK = clamp01((cam.z - 1.35) / 0.55);
      drawHud(s, panelK);
      drawPanels(s, t);
      // Leistungshüter: wird die Zeichnung teurer als das Bildbudget, grobere Zellen
      const work = performance.now() - frameStart;
      perfMs += (work - perfMs) * 0.06;
      const nowMs = frameStart;
      if (perfMs > 900 / (+s.props.fps || 30) && nowMs - degradeAt > 2500 && +s.props.fontSize > 6 && !s.preview) {
        degradeAt = nowMs;
        s.props.fontSize = max(6, round(s.props.fontSize * 0.85));
        window.dispatchEvent(new Event("resize"));
      }
    },
  });

  // Kamera-Größen je Frame (Zellen je Welt-Einheit)
  function G2(s) {
    const A = s.cw / s.ch;
    SX = s.cols / (H0 / cam.z * (s.cols * A) / s.rows);
    SY = s.rows / (H0 / cam.z);
    SX = SY / A;
    CXM = s.cols / 2; CYM = s.rows / 2;
    cam.x = clampX(s, A); cam.y = clampY(s);
    return !!CS;
  }
  function clampX(s, A) {
    const vw = (H0 / cam.z) * (s.cols * A) / s.rows;
    return vw >= W0 ? W0 / 2 : AW.clamp(cam.x, vw / 2 - 6, W0 - vw / 2 + 6);
  }
  function clampY(s) {
    const vh = H0 / cam.z;
    return vh >= H0 ? H0 / 2 : AW.clamp(cam.y, vh / 2 - 6, H0 - vh / 2 + 6);
  }
})();
