// Höhle mit Taschenlampe – nur wo die Maus hinleuchtet, wird die Tropfsteinhöhle sichtbar.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  AW.run({
    props: { fontSize: 12, glow: 0.5, radius: 0.26, ambient: 0.05, warm: true },
    init(s) {
      const C = s.cols, R = s.rows, N = C * R, rnd = AW.rng(23);
      const n = AW.noise(44), n2 = AW.noise(45);
      const ch = new Uint32Array(N), col = new Uint16Array(N), lum = new Float32Array(N), glowA = new Float32Array(N), kind = new Uint8Array(N);
      // warmes Licht (Glühbirne) oder kaltes (LED)
      const rock = s.props.warm !== false ? AS.pal(s, ["#1c140c", "#45321f", "#7d5f40", "#bf9a6a", "#f2dcb4"], 24) : AS.pal(s, ["#14161a", "#30363e", "#5c6670", "#9aa6b2", "#e2ecf4"], 24);
      const wet = AS.pal(s, ["#10181c", "#2a3c44", "#5f8090"], 12);
      const crys = [AS.pal(s, ["#102030", "#2a8acc", "#8fe8ff", "#ffffff"]), AS.pal(s, ["#200f30", "#8a3acc", "#e0a0ff", "#ffffff"])];
      const RAMP = " .,:;-=+*#%@";
      // Höhlenumriss: Decke mit Stalaktiten, Boden mit Stalagmiten, Wasserlache
      const ceil = new Float32Array(C), floor = new Float32Array(C);
      for (let x = 0; x < C; x++) {
        ceil[x] = R * (0.06 + 0.1 * n.fbm(x * 0.02, 1, 3));
        floor[x] = R * (0.82 - 0.1 * n.fbm(x * 0.018, 5, 3));
      }
      const tites = [];
      for (let k = 0; k < C / 6; k++) tites.push({ x: rnd() * C, len: R * (0.05 + rnd() * rnd() * 0.35), w: 1 + rnd() * 2.5, up: false });
      for (let k = 0; k < C / 9; k++) tites.push({ x: rnd() * C, len: R * (0.04 + rnd() * rnd() * 0.22), w: 1.5 + rnd() * 3, up: true });
      const pool = { x0: C * (0.3 + rnd() * 0.3), w: C * 0.22, y: 0 };
      pool.y = Math.min(...Array.from({ length: Math.round(pool.w) }, (_, k) => floor[Math.min(C - 1, (pool.x0 + k) | 0)])) | 0;
      for (let y = 0, i = 0; y < R; y++) for (let x = 0; x < C; x++, i++) {
        let solid = y < ceil[x] || y > floor[x];
        for (const st of tites) {
          const dx = Math.abs(x - st.x);
          if (!st.up && y >= ceil[st.x | 0] && y < ceil[st.x | 0] + st.len && dx < st.w * (1 - (y - ceil[st.x | 0]) / st.len)) solid = true;
          if (st.up && y <= floor[st.x | 0] && y > floor[st.x | 0] - st.len && dx < st.w * (1 - (floor[st.x | 0] - y) / st.len)) solid = true;
        }
        const tex = n2.fbm(x * 0.12, y * 0.25, 4);
        const inPool = x >= pool.x0 && x < pool.x0 + pool.w && y >= pool.y && y <= floor[x] + 1;
        if (inPool) { ch[i] = (AS.hash(x, y, 2) < 0.5 ? "~" : "-").codePointAt(0); col[i] = AS.pick(wet, 0.4 + tex * 0.5); lum[i] = 0.5 + tex * 0.3; continue; }
        if (solid) {
          const l = AW.clamp(0.35 + (tex - 0.5) * 1.6, 0.05, 1);
          ch[i] = 1; kind[i] = 1; lum[i] = 0.55 + l * 0.6;
        } else {
          // Rückwand
          const l = AW.clamp(0.4 + (tex - 0.5) * 1.3, 0.05, 0.85);
          ch[i] = 1; kind[i] = 1; lum[i] = 0.25 + l * 0.6;
        }
      }
      // Kristallgruppen an den Wänden
      for (let k = 0; k < Math.max(3, C / 40); k++) {
        const cx = (rnd() * C) | 0, top = rnd() < 0.5;
        const cy = (top ? ceil[cx] + 1 : floor[cx] - 1) | 0;
        const pal = crys[k % 2];
        for (let j = 0; j < 4 + rnd() * 5; j++) {
          const ox = cx + ((rnd() - 0.5) * 8) | 0, h = 1 + (rnd() * 4) | 0;
          for (let q = 0; q < h; q++) {
            const yy = top ? cy + q : cy - q;
            if (ox < 0 || ox >= C || yy < 0 || yy >= R) continue;
            const i = yy * C + ox;
            ch[i] = (q === h - 1 ? (top ? "V" : "A") : "|").codePointAt(0); col[i] = AS.pick(pal, 0.5 + q / h * 0.4); lum[i] = 1; glowA[i] = 0.12 + rnd() * 0.12;
          }
        }
      }
      // Fledermäuse an der Decke
      const bats = [];
      for (let k = 0; k < 3; k++) { const x = (rnd() * C) | 0; bats.push({ x, y: (ceil[x] + 1) | 0 }); }
      const dust = [];
      for (let k = 0; k < 140; k++) dust.push({ x: rnd() * C, y: rnd() * R, vx: (rnd() - 0.5) * 0.6, vy: (rnd() - 0.5) * 0.3, ph: rnd() * 6 });
      S = { ch, col, lum, glowA, kind, rock, ramp: Array.from(RAMP).map((c) => c.codePointAt(0)), bats, dust, rnd, flash: 0, crys, batCol: s.color("#1c1814"), batEye: s.color("#ff5a3a"), dustCol: s.color("#f2e6cf") };
    },
    frame(s, t, dt) {
      const C = s.cols, R = s.rows, P = S, p = s.props;
      const ptr = AS.pointer(s, t, dt, (t) => [0.5 + 0.38 * Math.sin(t * 0.13) + 0.05 * Math.sin(t * 0.8), 0.5 + 0.22 * Math.sin(t * 0.19 + 2)]);
      if (s.mouse.clicks.length) P.flash = 1;
      P.flash = Math.max(0, P.flash - dt * 1.5);
      const unit = Math.min(C * s.cw, R * s.ch);
      const rad = unit * (+p.radius || 0.26) * (1 + P.flash * 0.8) * (1 + 0.015 * Math.sin(t * 13) * Math.sin(t * 3.1));
      const amb = +p.ambient || 0;
      s.clear();
      for (let y = 0, i = 0; y < R; y++) {
        const dy = (y + 0.5) * s.ch - ptr.py;
        for (let x = 0; x < C; x++, i++) {
          const c = P.ch[i];
          if (!c) continue;
          const dx = (x + 0.5) * s.cw - ptr.px;
          const d = Math.sqrt(dx * dx + dy * dy) / rad;
          let light = d < 1 ? Math.pow(1 - d * d, 1.4) : 0;
          light = light * (1 + P.flash) + amb + P.glowA[i] * (0.6 + 0.4 * Math.sin(t * 1.5 + x));
          if (P.kind[i] === 1) {
            // Fels: Zeichen und Farbe hängen von der Helligkeit ab – hell in der Mitte des Lichtkegels
            const v = Math.min(1, light * P.lum[i] * 1.5);
            if (v < 0.04) continue;
            s.chars[i] = P.ramp[Math.min(P.ramp.length - 1, 1 + ((v * (P.ramp.length - 1)) | 0))];
            s.fg[i] = AS.pick(P.rock, Math.min(1, v * 1.1));
            s.alpha[i] = Math.min(1, 0.25 + v);
            continue;
          }
          const a = Math.min(1, light * (0.45 + P.lum[i]) * 1.7);
          if (a < 0.025) continue;
          s.chars[i] = c; s.fg[i] = P.col[i]; s.alpha[i] = a;
        }
      }
      // Fledermäuse: Augen leuchten im Licht
      for (const b of P.bats) {
        const d = Math.hypot((b.x + 0.5) * s.cw - ptr.px, (b.y + 0.5) * s.ch - ptr.py) / rad;
        if (d < 1.4) { s.text(b.x - 1, b.y, "/V\\", P.batCol, 1); if (d < 0.9) { s.put(b.x - 0.4, b.y + 1, ".", P.batEye, 1); s.put(b.x + 1, b.y + 1, ".", P.batEye, 1); } s.put(b.x, b.y + 1, "o", P.batCol, 1); }
      }
      // Staub im Lichtkegel
      for (const f of P.dust) {
        f.x += (f.vx + Math.sin(t * 0.5 + f.ph) * 0.3) * dt; f.y += (f.vy + Math.cos(t * 0.4 + f.ph) * 0.2) * dt;
        if (f.x < 0) f.x += C; if (f.x >= C) f.x -= C; if (f.y < 0) f.y += R; if (f.y >= R) f.y -= R;
        const d = Math.hypot((f.x + 0.5) * s.cw - ptr.px, (f.y + 0.5) * s.ch - ptr.py) / rad;
        if (d < 0.9) s.put(f.x, f.y, "'", P.dustCol, (1 - d) * 0.7 * (0.5 + 0.5 * Math.sin(t * 2 + f.ph)));
      }
    },
  });
})();
