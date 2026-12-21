// Kirschblüte & Fuji – blühender Kirschbaum vor dem Berg, Blütenblätter tanzen im Wind.
(function () {
  "use strict";
  const AW = window.AsciiLive;

  const BLOSSOM = ["*o.", "o*%x", "%&o8*", "&8@%B", "@&8#"];
  const PETAL = ["*", "'", ",", ".", "~", "`", "o"];
  const SNOW = "@#%&8";
  const ROCK = ".:;=+x";
  const BARK = ["|", "/", "\\", "(", ")", "l", "I"];

  let S = null;

  function build(s) {
    const p = s.props, C = s.cols, R = s.rows, N = C * R;
    const rnd = AW.rng((p.seed | 0) || 3);
    const noise = AW.noise(((p.seed | 0) || 3) * 17 + 1);
    const W = C * s.cw, H = R * s.ch;

    const bloom = p.blossomColor || "#ff9ec7";
    const pal = {
      bloom: AW.gradient([AW.shade(bloom, -0.6), AW.shade(bloom, -0.25), bloom, AW.shade(bloom, 0.55), "#fff4fa"], 24).map(s.color),
      bark: AW.gradient(["#140a0c", "#3d2226", "#6e4447"], 8).map(s.color),
      sky: AW.gradient(["#25204d", "#4a3a7a", "#a3609a", "#f08fae", "#ffc9b8"], 24).map(s.color),
      fuji: AW.gradient(["#141a33", "#2a3563", "#4a5c96", "#7d8fc4"], 16).map(s.color),
      snow: AW.gradient(["#7d86b8", "#c9d0f0", "#fff5fb"], 12).map(s.color),
      sun: AW.gradient(["#5c1630", "#c23b5c", "#ff7a8a", "#ffd2c4"], 16).map(s.color),
      hill: AW.gradient(["#0c0a16", "#241d3d", "#3e3160"], 8).map(s.color),
      mist: s.color("#d9c4e6"),
      star: s.color("#e8e4ff"),
    };

    const horizon = Math.round(R * 0.78);
    // Fuji (in Pixeln, damit die Form auf jedem Bildschirm stimmt)
    const fx = W * 0.62, fBase = horizon * s.ch, fH = Math.min(H * 0.52, W * 0.3), fW = fH * 2.3;
    const crater = fW * 0.055;
    function fujiTop(px) {
      const d = Math.abs(px - fx);
      if (d < crater) return fBase - fH + Math.sin(px * 0.05) * s.ch * 0.25;
      const t = (d - crater) / (fW - crater);
      if (t >= 1) return Infinity;
      return fBase - fH * Math.pow(1 - t, 1.75);
    }
    // Sonne hinter dem Berg
    const sun = { x: W * 0.75, y: fBase - fH * 1.15, r: Math.min(W, H) * 0.11 };

    // Hügel im Vordergrund (links höher, dort steht der Baum)
    const hillTop = new Float32Array(C);
    for (let x = 0; x < C; x++) {
      const u = x / C;
      hillTop[x] = (R - 1) - (R * 0.1) * Math.exp(-Math.pow((u - 0.2) / 0.28, 2)) - R * 0.03 - noise(x * 0.06, 1) * 1.5;
    }

    // Kirschbaum: Äste rekursiv, Blütenwolken an den Astenden
    const kind = new Uint8Array(N);       // 0 leer, 1 Blüte, 2 Ast
    const bright = new Float32Array(N);
    const seed = new Uint16Array(N);
    for (let i = 0; i < N; i++) seed[i] = (rnd() * 65535) | 0;

    const tx = W * 0.17, ty = hillTop[Math.round(C * 0.17)] * s.ch;
    const scale = Math.min(H * 0.5, W * 0.21);
    const blobs = [];
    function mark(px, py, w) {
      const x0 = Math.floor((px - w / 2) / s.cw), x1 = Math.floor((px + w / 2) / s.cw), y = Math.floor(py / s.ch);
      if (y < 0 || y >= R) return;
      for (let x = x0; x <= x1; x++) if (x >= 0 && x < C) kind[y * C + x] = 2;
    }
    function seg(x0, y0, x1, y1, w0, w1) {
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (s.ch * 0.3));
      for (let k = 0; k <= n; k++) { const t = k / n; mark(AW.lerp(x0, x1, t), AW.lerp(y0, y1, t), AW.lerp(w0, w1, t)); }
    }
    function branch(x, y, ang, len, w, depth) {
      // leicht gebogene Äste: in zwei Teilstücken
      const midA = ang + (rnd() - 0.5) * 0.5;
      const xm = x + Math.cos(midA) * len * 0.5, ym = y + Math.sin(midA) * len * 0.5;
      const x2 = xm + Math.cos(ang) * len * 0.5, y2 = ym + Math.sin(ang) * len * 0.5;
      seg(x, y, xm, ym, w, w * 0.8); seg(xm, ym, x2, y2, w * 0.8, w * 0.6);
      if (depth <= 0) { blobs.push({ x: x2, y: y2, r: scale * (0.07 + rnd() * 0.05) }); return; }
      if (depth <= 2) blobs.push({ x: xm, y: ym, r: scale * (0.045 + rnd() * 0.035) });
      const kids = 2 + (rnd() < 0.4 ? 1 : 0);
      for (let k = 0; k < kids; k++) {
        const spread = (k / (kids - 1) - 0.5) * (1.0 + rnd() * 0.4);
        branch(x2, y2, ang + spread + (rnd() - 0.5) * 0.25, len * (0.68 + rnd() * 0.12), w * 0.62, depth - 1);
      }
    }
    const trunkW = Math.max(s.cw * 2.5, scale * 0.06);
    const forkX = tx + scale * 0.05, forkY = ty - scale * 0.5;
    seg(tx - scale * 0.02, ty, tx + scale * 0.04, ty - scale * 0.25, trunkW * 1.3, trunkW);
    seg(tx + scale * 0.04, ty - scale * 0.25, forkX, forkY, trunkW, trunkW * 0.85);
    // Krone neigt sich nach rechts, Richtung Berg
    for (const a of [-2.25, -1.85, -1.5, -1.15, -0.8]) branch(forkX, forkY, a + (rnd() - 0.5) * 0.15, scale * (0.26 + rnd() * 0.08), trunkW * 0.7, 3);

    for (const b of blobs) {
      const x0 = Math.floor((b.x - b.r * 1.4) / s.cw), x1 = Math.ceil((b.x + b.r * 1.4) / s.cw);
      const y0 = Math.floor((b.y - b.r * 1.4) / s.ch), y1 = Math.ceil((b.y + b.r * 1.4) / s.ch);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        if (x < 0 || y < 0 || x >= C || y >= R) continue;
        const dx = ((x + 0.5) * s.cw - b.x) / b.r, dy = ((y + 0.5) * s.ch - b.y) / b.r;
        const d = dx * dx + dy * dy;
        const edge = 1 + (noise.fbm(x * 0.15, y * 0.3, 3) - 0.5) * 0.9;
        if (d > edge) continue;
        const i = y * C + x;
        if (kind[i] === 2 && rnd() < 0.6) continue; // Äste schimmern durch
        const lit = 0.78 - dy * 0.22 - dx * 0.12 + (noise.fbm(x * 0.2 + 9, y * 0.35, 3) - 0.5) * 0.9;
        const b2 = AW.clamp(Math.max(bright[i], lit + (rnd() - 0.5) * 0.15), 0.05, 1);
        kind[i] = 1; bright[i] = b2;
      }
    }

    const spawn = [];
    for (let i = 0; i < N; i++) if (kind[i] === 1 && rnd() < 0.5) spawn.push(i);

    // Sterne oben, Nebelband am Bergfuß
    const stars = [];
    for (let k = 0; k < C * R * 0.006; k++) {
      const x = (rnd() * C) | 0, y = (rnd() * horizon * 0.45) | 0;
      stars.push({ x, y, ph: rnd() * 6.28, sp: 0.5 + rnd() * 2 });
    }
    const groundPetals = new Float32Array(C);
    for (let x = 0; x < C; x++) groundPetals[x] = Math.max(0, rnd() * 0.8 - 0.2 + 0.9 * Math.exp(-Math.pow((x / C - 0.25) / 0.2, 2)));

    S = { rnd, noise, pal, horizon, fujiTop, fx, fH, fBase, sun, hillTop, kind, bright, seed, spawn, stars, petals: [], acc: 0, groundPetals, topRow: Math.floor((forkY - scale * 0.7) / s.ch), treeRows: scale / s.ch };
  }

  AW.run({
    props: { fontSize: 13, glow: 0.45, petals: 1, wind: 1, blossomColor: "#ff9ec7", sun: true, seed: 3 },
    init: build,
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, P = S, n = P.noise;
      s.clear();
      const W = C * s.cw;

      // --- Himmel: lockeres Zeichenraster mit Farbverlauf
      for (let y = 0; y < P.horizon; y++) {
        const v = y / P.horizon;
        const ci = P.pal.sky[Math.min(23, (Math.pow(v, 1.4) * 23.99) | 0)];
        for (let x = 0; x < C; x++) {
          const h = P.seed[y * C + x];
          const cloud = n.fbm(x * 0.03 - t * 0.02, y * 0.12, 3);
          const dens = 0.14 + v * v * 0.7 + Math.max(0, cloud - 0.5) * 1.2;
          if ((h & 1023) / 1023 > dens) continue;
          s.put(x, y, cloud > 0.62 ? "~" : (h & 3) === 0 ? "-" : (h & 1) ? "." : ":", ci, 0.3 + v * 0.6 + Math.max(0, cloud - 0.5));
        }
      }
      for (const st of P.stars) s.put(st.x, st.y, ".", P.pal.star, 0.3 + 0.5 * (0.5 + 0.5 * Math.sin(t * st.sp + st.ph)));

      // --- Sonne
      if (p.sun !== false) {
        const sn = P.sun;
        const y0 = Math.floor((sn.y - sn.r) / s.ch), y1 = Math.ceil((sn.y + sn.r) / s.ch);
        for (let y = y0; y <= y1; y++) for (let x = Math.floor((sn.x - sn.r) / s.cw); x <= Math.ceil((sn.x + sn.r) / s.cw); x++) {
          const dx = ((x + 0.5) * s.cw - sn.x) / sn.r, dy = ((y + 0.5) * s.ch - sn.y) / sn.r;
          const d = Math.hypot(dx, dy);
          if (d > 1) continue;
          // waagrechte Streifen wie bei klassischen Sonnen-Motiven
          const stripe = dy > 0.15 && Math.sin(dy * 22 + t * 0.6) > 0.55;
          if (stripe) continue;
          const l = 1 - d * 0.6;
          s.put(x, y, d < 0.85 ? "@" : "o", P.pal.sun[Math.min(15, (l * 15.99) | 0)], 0.55 + l * 0.4);
        }
      }

      // --- Fuji
      for (let x = 0; x < C; x++) {
        const px = (x + 0.5) * s.cw;
        const top = P.fujiTop(px);
        if (top === Infinity) continue;
        const y0 = Math.max(0, Math.floor(top / s.ch));
        for (let y = y0; y < P.horizon; y++) {
          const py = (y + 0.5) * s.ch;
          const depth = (py - top) / P.fH;              // 0 an der Kante, wächst nach unten
          const rel = (P.fBase - py) / P.fH;           // 1 am Gipfel, 0 am Fuß
          const side = (px - P.fx) / (P.fH * 2.3);     // links Licht, rechts Schatten
          const h = P.seed[y * C + x];
          // Schneekappe mit Rinnen nach unten
          const snowLine = 0.62 + Math.sin(px * 0.035) * 0.05 + (n(x * 0.25, 3) - 0.5) * 0.12 - Math.abs(Math.sin(px * 0.011)) * 0.06;
          if (rel > snowLine) {
            const l = AW.clamp(0.9 - side * 1.6 - depth * 0.6, 0.1, 1);
            s.put(x, y, SNOW[(h + (y > y0 ? 0 : 3)) % SNOW.length], P.pal.snow[Math.min(11, (l * 11.99) | 0)], 0.6 + l * 0.4);
          } else {
            const l = AW.clamp(0.55 - side * 1.3 + (n(x * 0.2, y * 0.15) - 0.5) * 0.5 - (1 - rel) * 0.3, 0, 1);
            if (l < 0.08) continue;
            s.put(x, y, ROCK[Math.min(ROCK.length - 1, (l * ROCK.length) | 0)], P.pal.fuji[Math.min(15, (l * 15.99) | 0)], 0.45 + l * 0.5);
          }
        }
      }

      // --- Nebelband am Horizont
      for (let y = P.horizon - 3; y < P.horizon + 2; y++) for (let x = 0; x < C; x++) {
        const m = n.fbm(x * 0.04 - t * 0.15, y * 0.4, 3);
        if (m < 0.5) continue;
        s.put(x, y, m > 0.62 ? "~" : "-", P.pal.mist, (m - 0.5) * 1.6);
      }

      // --- Hügel im Vordergrund
      for (let x = 0; x < C; x++) for (let y = Math.max(0, Math.floor(P.hillTop[x])); y < R; y++) {
        const h = P.seed[y * C + x];
        const top = y === Math.floor(P.hillTop[x]);
        s.put(x, y, top ? ((h & 1) ? "_" : "-") : ".,;:"[h & 3], P.pal.hill[top ? 7 : 3 + (h & 3)], top ? 0.9 : 0.6);
      }
      // gefallene Blüten auf dem Hügel
      for (let x = 0; x < C; x++) {
        const g = P.groundPetals[x];
        if (g < 0.15) continue;
        const y = Math.floor(P.hillTop[x]);
        const h = P.seed[(y * C + x) % P.seed.length];
        s.put(x, y, PETAL[h % PETAL.length], P.pal.bloom[10 + (h % 10)], Math.min(1, g));
        if (g > 1.3) s.put(x, y - 1, PETAL[(h >> 3) % PETAL.length], P.pal.bloom[12 + (h % 8)], Math.min(1, g - 1));
      }

      // --- Baum mit Wiegen im Wind
      const windStr = +p.wind || 1;
      const wind = (Math.sin(t * 0.31) * 0.7 + Math.sin(t * 0.87 + 1) * 0.3) * windStr;
      for (let y = 0; y < R; y++) {
        const rel = AW.clamp(1 - (y - P.topRow) / (P.treeRows * 1.1), 0, 1);
        const off = Math.round((Math.sin(t * 0.6 + y * 0.05) * 0.8 + wind * 0.6) * rel * rel * 1.5);
        for (let x = 0; x < C; x++) {
          const sx = x - off;
          if (sx < 0 || sx >= C) continue;
          const i = y * C + sx, k = P.kind[i];
          if (!k) continue;
          const h = P.seed[i];
          if (k === 1) {
            const b = AW.clamp(P.bright[i] + 0.08 * Math.sin(t * (0.7 + (h & 7) * 0.2) + h), 0, 1);
            const set = BLOSSOM[Math.min(BLOSSOM.length - 1, (b * BLOSSOM.length) | 0)];
            s.put(x, y, set[(h + Math.floor(t * 0.5 + (h & 15))) % set.length], P.pal.bloom[Math.min(23, (5 + b * 15) | 0)], 0.6 + b * 0.4);
          } else {
            s.put(x, y, BARK[h % BARK.length], P.pal.bark[2 + (h % 6)], 0.9);
          }
        }
      }

      // --- Fallende Blütenblätter
      P.acc += dt * (+p.petals || 0) * C / 10;
      while (P.acc >= 1 && P.spawn.length) {
        P.acc -= 1;
        const i = P.spawn[(P.rnd() * P.spawn.length) | 0];
        P.petals.push({ x: i % C, y: (i / C) | 0, vy: 1.5 + P.rnd() * 2.5, vx: 2 + P.rnd() * 4, ph: P.rnd() * 6.28, sw: 0.8 + P.rnd() * 2, c: 8 + ((P.rnd() * 15) | 0), ch: PETAL[(P.rnd() * PETAL.length) | 0] });
      }
      // ab und zu ein Blatt von links ins Bild wehen lassen
      if (P.rnd() < dt * 2 * (+p.petals || 0)) P.petals.push({ x: -1, y: P.rnd() * R * 0.7, vy: 1 + P.rnd() * 2, vx: 4 + P.rnd() * 5, ph: P.rnd() * 6.28, sw: 1 + P.rnd() * 2, c: 10 + ((P.rnd() * 12) | 0), ch: PETAL[(P.rnd() * PETAL.length) | 0] });
      const keep = [];
      for (const q of P.petals) {
        q.x += (q.vx * (0.5 + wind * 0.6) + Math.sin(t * 1.7 + q.ph) * q.sw) * dt;
        q.y += (q.vy + Math.sin(t * 2.3 + q.ph) * 0.8) * dt;
        const col = Math.round(q.x);
        if (col >= C || q.y >= R) continue;
        if (col >= 0 && q.y >= P.hillTop[col]) {
          P.groundPetals[col] = Math.min(2.2, P.groundPetals[col] + 0.15);
          continue;
        }
        const flip = Math.sin(t * 6 + q.ph) > 0.5 ? "'" : q.ch;
        s.put(col, q.y, flip, P.pal.bloom[q.c], 0.95);
        keep.push(q);
      }
      P.petals = keep.length > 2500 ? keep.slice(-2500) : keep;
      for (let x = 0; x < C; x++) P.groundPetals[x] = Math.max(0, P.groundPetals[x] - dt * 0.01 * P.groundPetals[x]);
    },
  });
})();
