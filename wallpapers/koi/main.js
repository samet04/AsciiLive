// Koi-Teich von oben – Fische ziehen ihre Kreise, Seerosen treiben, Wasserringe breiten sich aus.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  const COLORS = [["#ff7a1a", "#ffffff"], ["#ffffff", "#ff3a20"], ["#ffb020", "#ffe9b0"], ["#1a1a1a", "#ff7a1a"], ["#ff4a2a", "#ffffff"]];

  AW.run({
    props: { fontSize: 11, glow: 0.4, count: 7, pads: true },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(101);
      const W = C * s.cw, H = R * s.ch;
      const fish = [];
      for (let k = 0; k < (s.props.count | 0); k++) {
        const c = COLORS[k % COLORS.length];
        fish.push({
          x: rnd() * W, y: rnd() * H, a: rnd() * 6.28, v: 25 + rnd() * 30, turn: 0, len: Math.min(W, H) * (0.16 + rnd() * 0.08),
          body: s.color(c[0]), spot: s.color(c[1]), ph: rnd() * 6, hist: [],
        });
      }
      const pads = [];
      for (let k = 0; k < Math.round(C * R / 1400); k++) pads.push({ x: rnd() * W, y: rnd() * H, r: Math.min(W, H) * (0.03 + rnd() * 0.04), rot: rnd() * 6, flower: rnd() < 0.35, vx: (rnd() - 0.5) * 3 });
      S = {
        rnd, fish, pads, ripples: [], n: AW.noise(6),
        water: AS.pal(s, ["#03141a", "#0a2a34", "#145060", "#3a8a8a"]),
        pad: AS.pal(s, ["#123a14", "#2e7a2a", "#6ac04a"]),
        flower: s.color("#ffb8d8"), flowerC: s.color("#ffe066"),
        ring: s.color("#7ac8c8"), shadow: s.color("#021015"),
      };
    },
    frame(s, t, dt) {
      const C = s.cols, R = s.rows, P = S, n = P.n;
      const W = C * s.cw, H = R * s.ch;
      s.clear();
      // Wasser mit Kaustik
      const caus = AS.slowField(s, "kaustik", t, 0.1, (f) => { for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) f[y * C + x] = 1 - Math.min(1, Math.abs(n(x * 0.06 + t * 0.12, y * 0.12 - t * 0.08) - n(x * 0.06 - t * 0.1, y * 0.12 + t * 0.1)) * 6); });
      const hf = AS.hashField(s, 2);
      for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
        const v = caus[y * C + x];
        if (v < 0.4 && hf[y * C + x] > 0.25) continue;
        s.put(x, y, v > 0.8 ? "~" : v > 0.6 ? "-" : ".", AS.pick(P.water, 0.15 + v * 0.6), 0.25 + v * 0.45);
      }
      // Koi: weiche Kurven, Schwanz schlägt, Körper als Kette von Segmenten
      for (const f of P.fish) {
        f.turn += (P.rnd() - 0.5) * dt * 2;
        f.turn *= 0.98;
        // vom Rand weg lenken
        let cx = W / 2 - f.x, cy = H / 2 - f.y;
        let edge = Math.max(0, Math.hypot(cx / W, cy / H) - 0.3);
        // Maus über dem Teich: Koi schwimmen neugierig hin (wie beim Füttern)
        if (s.mouse.active) { cx = s.mouse.px - f.x; cy = s.mouse.py - f.y; edge = Math.max(edge, Math.min(0.6, Math.hypot(cx, cy) / Math.min(W, H) * 0.8)); }
        const want = Math.atan2(cy, cx);
        let da = ((want - f.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        f.a += (f.turn + da * edge * 2) * dt;
        f.x += Math.cos(f.a) * f.v * dt; f.y += Math.sin(f.a) * f.v * dt;
        f.hist.unshift([f.x, f.y]);
        if (f.hist.length > 80) f.hist.pop();
        // Segmente entlang der Spur
        const seg = 10;
        let dist = 0, j = 0;
        for (let k = 0; k < seg; k++) {
          const target = (k / seg) * f.len;
          while (j < f.hist.length - 1 && dist < target) { dist += Math.hypot(f.hist[j][0] - f.hist[j + 1][0], f.hist[j][1] - f.hist[j + 1][1]); j++; }
          const [px, py] = f.hist[j] || f.hist[f.hist.length - 1];
          const wag = Math.sin(t * 6 + f.ph - k * 0.6) * (k / seg) * f.len * 0.08;
          const w = (k < 3 ? 0.13 + k * 0.03 : 0.22 - (k - 3) * 0.028) * f.len;
          const nx = -Math.sin(f.a), ny = Math.cos(f.a);
          for (let o = -w; o <= w; o += s.cw * 0.9) {
            const gx = (px + nx * (o + wag)) / s.cw, gy = (py + ny * (o + wag)) / s.ch;
            const spot = n(k * 0.7 + f.ph, o * 0.05 + f.ph) > 0.55;
            s.put(gx, gy, k === seg - 1 ? (Math.sin(t * 6 + f.ph) > 0 ? ">" : "<") : k === 0 ? "@" : "%", spot ? f.spot : f.body, 0.95);
            s.put(gx + 1, gy + 1, ".", P.shadow, 0.6);
          }
        }
        if (P.rnd() < dt * 0.15) P.ripples.push({ x: f.x / s.cw, y: f.y / s.ch, r: 0 });
      }
      // Seerosenblätter
      if (s.props.pads !== false) for (const pd of P.pads) {
        pd.x += pd.vx * dt; if (pd.x < -pd.r) pd.x = W + pd.r; if (pd.x > W + pd.r) pd.x = -pd.r;
        for (let y = Math.floor((pd.y - pd.r) / s.ch); y <= Math.ceil((pd.y + pd.r) / s.ch); y++) for (let x = Math.floor((pd.x - pd.r) / s.cw); x <= Math.ceil((pd.x + pd.r) / s.cw); x++) {
          const dx = (x + 0.5) * s.cw - pd.x, dy = (y + 0.5) * s.ch - pd.y;
          const d = Math.hypot(dx, dy) / pd.r;
          if (d > 1) continue;
          let ang = Math.atan2(dy, dx) - pd.rot - t * 0.03;
          ang = ((ang % 6.283) + 6.283) % 6.283;
          if (ang < 0.45) continue; // Kerbe
          s.put(x, y, d > 0.85 ? "o" : "#", AS.pick(P.pad, 0.3 + (1 - d) * 0.5), 1);
        }
        if (pd.flower) { const fx = pd.x / s.cw, fy = pd.y / s.ch; s.text(fx - 1, fy - 1, "\\|/", P.flower, 1); s.text(fx - 1, fy, "-@-", P.flower, 1); s.put(fx, fy, "@", P.flowerC, 1); s.text(fx - 1, fy + 1, "/|\\", P.flower, 1); }
      }
      // Ringe
      P.ripples = P.ripples.filter((r) => {
        r.r += dt * 6;
        const a = Math.max(0, 1 - r.r / 12);
        for (let k = 0; k < 24; k++) {
          const an = k / 24 * 6.283;
          s.put(r.x + Math.cos(an) * r.r * 2, r.y + Math.sin(an) * r.r, "o", P.ring, a * 0.6);
        }
        return a > 0;
      });
      if (P.rnd() < dt * 0.6) P.ripples.push({ x: P.rnd() * C, y: P.rnd() * R, r: 0 });
    },
  });
})();
