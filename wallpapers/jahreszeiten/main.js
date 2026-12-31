// Jahreszeiten-Baum – ein großer Baum auf einem Hügel, der sich mit dem echten Datum verändert:
// Blüten im Frühling, sattes Grün im Sommer, buntes Laub im Herbst, kahle Äste und Schnee im Winter.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  // Jahresverlauf als Stützpunkte (Tag im Jahr → Zustand), dazwischen wird weich überblendet
  // dens = Laubdichte, bloom = Blüten, colors = Laubfarben
  const KEYS = [
    { d: 0,   dens: 0,    bloom: 0,   leaf: ["#3a2a1a", "#5a4030"], sky: ["#1a2438", "#3a4a68", "#8a9ab8"], ground: "#e8eef8", snow: 1 },
    { d: 75,  dens: 0.15, bloom: 0.2, leaf: ["#6aa040", "#a8d870"], sky: ["#2a4878", "#5a88c0", "#b8d8f0"], ground: "#5a8a3a", snow: 0 },
    { d: 115, dens: 0.75, bloom: 1,   leaf: ["#7ab84a", "#c8f08a"], sky: ["#3a70c0", "#78a8e0", "#d8ecff"], ground: "#6aa040", snow: 0 },
    { d: 170, dens: 1,    bloom: 0,   leaf: ["#1e6a2a", "#5aa84a"], sky: ["#2a68d0", "#5a98f0", "#c8e4ff"], ground: "#4a8a30", snow: 0 },
    { d: 250, dens: 0.95, bloom: 0,   leaf: ["#3a7a2a", "#9ab04a"], sky: ["#3a6ab0", "#7aa0d0", "#e0d8c0"], ground: "#7a8a3a", snow: 0 },
    { d: 290, dens: 0.8,  bloom: 0,   leaf: ["#c84a1a", "#f0b030"], sky: ["#5a5a78", "#a08a80", "#f0c890"], ground: "#8a5a2a", snow: 0 },
    { d: 325, dens: 0.2,  bloom: 0,   leaf: ["#8a3a1a", "#c87a30"], sky: ["#3a4058", "#6a7088", "#a8a8b0"], ground: "#5a4a30", snow: 0 },
    { d: 366, dens: 0,    bloom: 0,   leaf: ["#3a2a1a", "#5a4030"], sky: ["#1a2438", "#3a4a68", "#8a9ab8"], ground: "#e8eef8", snow: 1 },
  ];
  const SEASON_DAY = { fruehling: 115, sommer: 190, herbst: 292, winter: 15 };

  function mixHex(a, b, f) { const A = AW.hexToRgb(a), B = AW.hexToRgb(b); return AW.rgbToHex(AW.lerp(A[0], B[0], f), AW.lerp(A[1], B[1], f), AW.lerp(A[2], B[2], f)); }
  function stateFor(day) {
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1].d <= day) i++;
    const a = KEYS[i], b = KEYS[i + 1], f = AW.clamp((day - a.d) / (b.d - a.d), 0, 1);
    const sm = f * f * (3 - 2 * f);
    return {
      dens: AW.lerp(a.dens, b.dens, sm), bloom: AW.lerp(a.bloom, b.bloom, sm), snow: AW.lerp(a.snow, b.snow, sm),
      leaf: [mixHex(a.leaf[0], b.leaf[0], sm), mixHex(a.leaf[1], b.leaf[1], sm)],
      sky: a.sky.map((c, k) => mixHex(c, b.sky[k], sm)), ground: mixHex(a.ground, b.ground, sm),
    };
  }

  AW.run({
    props: { fontSize: 12, glow: 0.45, season: "auto", particles: 1 },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(1234);
      const W = C * s.cw, H = R * s.ch;
      const hill = new Float32Array(C);
      for (let x = 0; x < C; x++) { const u = (x / C - 0.5) * 2; hill[x] = R * 0.86 - Math.exp(-u * u * 2.5) * R * 0.1; }
      // Baumskelett
      const N = C * R, kind = new Uint8Array(N), seed = new Uint16Array(N);
      for (let i = 0; i < N; i++) seed[i] = (rnd() * 65535) | 0;
      const tips = [];
      const scale = Math.min(H * 0.55, W * 0.28);
      const mark = (px, py, w) => {
        const y = Math.floor(py / s.ch);
        for (let x = Math.floor((px - w / 2) / s.cw); x <= Math.floor((px + w / 2) / s.cw); x++) if (x >= 0 && x < C && y >= 0 && y < R) kind[y * C + x] = 2;
      };
      const seg = (x0, y0, x1, y1, w0, w1) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (s.ch * 0.3)); for (let k = 0; k <= n; k++) { const t = k / n; mark(AW.lerp(x0, x1, t), AW.lerp(y0, y1, t), AW.lerp(w0, w1, t)); } };
      const branch = (x, y, a, len, w, d) => {
        const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
        seg(x, y, x2, y2, w, w * 0.65);
        if (d <= 0) { tips.push([x2, y2]); return; }
        if (d <= 2) tips.push([x2, y2]);
        const kids = 2 + (rnd() < 0.5 ? 1 : 0);
        for (let k = 0; k < kids; k++) branch(x2, y2, a + (k / (kids - 1) - 0.5) * (0.9 + rnd() * 0.4) + (rnd() - 0.5) * 0.3, len * (0.66 + rnd() * 0.12), w * 0.64, d - 1);
      };
      const tx = W / 2, ty = hill[Math.round(C / 2)] * s.ch;
      const tw = Math.max(s.cw * 3, scale * 0.07);
      seg(tx, ty, tx, ty - scale * 0.38, tw * 1.4, tw);
      for (const a of [-2.4, -1.95, -1.57, -1.2, -0.75]) branch(tx, ty - scale * 0.38, a + (rnd() - 0.5) * 0.15, scale * (0.28 + rnd() * 0.06), tw * 0.7, 4);
      // zusätzliche Laubmasse in der Kronenmitte, damit die Krone voll wirkt
      for (let k = 0; k < 14; k++) {
        const a = -Math.PI / 2 + (rnd() - 0.5) * 2.2, d = scale * (0.35 + rnd() * 0.45);
        tips.push([tx + Math.cos(a) * d, ty - scale * 0.38 + Math.sin(a) * d * 0.9]);
      }
      // Laubwolken um die Astspitzen (Dichte-Feld; was sichtbar ist, entscheidet die Jahreszeit)
      const leaf = new Float32Array(N);
      const n = AW.noise(5);
      for (const [px, py] of tips) {
        const r = scale * (0.11 + rnd() * 0.07);
        for (let y = Math.floor((py - r) / s.ch); y <= Math.ceil((py + r) / s.ch); y++) for (let x = Math.floor((px - r) / s.cw); x <= Math.ceil((px + r) / s.cw); x++) {
          if (x < 0 || y < 0 || x >= C || y >= R) continue;
          const d = Math.hypot((x + 0.5) * s.cw - px, (y + 0.5) * s.ch - py) / r;
          if (d > 1) continue;
          leaf[y * C + x] = Math.max(leaf[y * C + x], (1 - d) * 0.6 + n(x * 0.3, y * 0.5) * 0.6);
        }
      }
      const spawn = [];
      for (let i = 0; i < N; i++) if (leaf[i] > 0.4) spawn.push(i);
      S = { rnd, hill, kind, seed, leaf, spawn, falling: [], fireflies: new AS.Fireflies(s, rnd, 25, [0, R * 0.4, C, R * 0.9]), n, cache: null, cacheKey: "", groundCover: new Float32Array(C), top: Math.floor((ty - scale * 1.1) / s.ch), rows: scale / s.ch };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, P = S, n = P.n;
      const now = new Date();
      let day = p.season && p.season !== "auto" ? SEASON_DAY[p.season] : (Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 864e5) + (AW.south ? 182 : 0)) % 366;
      const st = stateFor(day);
      const key = day + "|" + p.season;
      if (key !== P.cacheKey) {
        P.cacheKey = key;
        P.cache = {
          sky: AS.pal(s, [AW.shade(st.sky[0], -0.3), st.sky[0], st.sky[1], st.sky[2]]),
          leaf: AS.pal(s, [AW.shade(st.leaf[0], -0.5), st.leaf[0], st.leaf[1], AW.shade(st.leaf[1], 0.3)]),
          bloom: AS.pal(s, ["#c86a98", "#ffb8d8", "#fff0f6"]),
          bark: AS.pal(s, ["#1a0e08", "#3a2414", "#6a4a2e"]),
          ground: AS.pal(s, [AW.shade(st.ground, -0.6), AW.shade(st.ground, -0.2), st.ground]),
          snowC: s.color("#f4f8ff"), snowCap: s.color("#e8f0ff"),
          fly: AS.pal(s, ["#2a3a10", "#d8ff6a", "#ffffe0"]),
          leafC: [st.leaf[0], st.leaf[1], "#ffb8d8"].map((c) => s.color(c)),
        };
      }
      const pal = P.cache;
      s.clear();
      AS.sky(s, { pal: pal.sky, density: 0.7, y1: R, chars: "-=:+", alpha: 1.6, clouds: 0.25 + st.snow * 0.3, cloudPal: AS.pal(s, ["#a8b0c0", "#ffffff"]), t });
      // Hügel
      for (let x = 0; x < C; x++) for (let y = Math.floor(P.hill[x]); y < R; y++) {
        const h = AS.hash(x, y, 2);
        const cover = P.groundCover[x] > 0.3 && y < P.hill[x] + 2;
        s.put(x, y, y === Math.floor(P.hill[x]) ? (st.snow > 0.5 ? "~" : "\"") : ".,;:"[(h * 4) | 0], cover ? pal.leafC[(h * 2) | 0] : AS.pick(pal.ground, 0.4 + h * 0.5), 0.85);
      }
      // Baum: Laub nur, wo die Dichte der Jahreszeit es zulässt
      const wind = (Math.sin(t * 0.4) * 0.6 + Math.sin(t * 1.1) * 0.3);
      for (let y = 0; y < R; y++) {
        const rel = AW.clamp(1 - (y - P.top) / (P.rows * 1.3), 0, 1);
        const off = Math.round(wind * rel * rel * 1.2);
        for (let x = 0; x < C; x++) {
          const sx = x - off;
          if (sx < 0 || sx >= C) continue;
          const i = y * C + sx, h = P.seed[i], lv = P.leaf[i];
          if (lv > 0 && (h / 65535) < st.dens * lv * 1.4) {
            const isBloom = (h & 7) < st.bloom * 6;
            const l = AW.clamp(lv + (n(x * 0.2 + t * 0.3, y * 0.3) - 0.5) * 0.4 - (y - P.top) / (P.rows * 3), 0, 1);
            s.put(x, y, isBloom ? "*o@"[(h >> 3) % 3] : "&%#@8o"[(h >> 3) % 6], isBloom ? AS.pick(pal.bloom, l) : AS.pick(pal.leaf, l), 0.65 + l * 0.35);
            continue;
          }
          if (P.kind[i] === 2) {
            s.put(x, y, "|/\\()"[(h >> 2) % 5], AS.pick(pal.bark, 0.4 + (h & 255) / 512), 0.95);
            if (st.snow > 0.4 && y > 0 && P.kind[i - C] !== 2 && (h & 3) === 0) s.put(x, y - 1, "_", pal.snowCap, 0.9);
          }
        }
      }
      // Teilchen der Jahreszeit
      const amount = +p.particles || 0;
      if (st.snow > 0.3) {
        if (!P.snowSys) P.snowSys = new AS.Snow(s, P.rnd, 1);
        P.snowSys.draw(s, t, dt, { col: pal.snowC, wind: 0.2, speed: amount });
      } else if (P.spawn.length && P.rnd() < dt * 6 * amount * (st.bloom > 0.3 ? 1.5 : st.dens < 0.85 ? 2 : 0.3)) {
        const i = P.spawn[(P.rnd() * P.spawn.length) | 0];
        P.falling.push({ x: i % C, y: (i / C) | 0, c: st.bloom > 0.4 ? 2 : (P.rnd() * 2) | 0, ph: P.rnd() * 6, vy: 1.5 + P.rnd() * 2 });
      }
      P.falling = P.falling.filter((f) => {
        f.y += f.vy * dt; f.x += (Math.sin(t * 1.5 + f.ph) * 1.8 + wind) * dt;
        const col = Math.round(f.x);
        if (col >= 0 && col < C && f.y >= P.hill[col]) { if (f.c !== 2) P.groundCover[col] = Math.min(1, P.groundCover[col] + 0.2); return false; }
        s.put(f.x, f.y, Math.sin(t * 5 + f.ph) > 0 ? "*" : "~", pal.leafC[f.c], 0.95);
        return true;
      });
      for (let x = 0; x < C; x++) P.groundCover[x] *= 1 - dt * 0.01;
      // Sommerabende: Glühwürmchen
      const hour = now.getHours();
      if (st.dens > 0.9 && st.bloom < 0.2 && (hour >= 21 || hour < 5 || p.season === "sommer")) P.fireflies.draw(s, t, dt, pal.fly);
    },
  });
})();
