// Karawane bei Sonnenuntergang – Kamele ziehen als Silhouetten über die Dünen, die Sonne versinkt am Horizont.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  function seg(px, py, ax, ay, bx, by) {
    const vx = bx - ax, vy = by - ay, wx = px - ax, wy = py - ay;
    const k = AW.clamp((wx * vx + wy * vy) / (vx * vx + vy * vy), 0, 1);
    return Math.hypot(wx - vx * k, wy - vy * k);
  }
  // Kamel als Silhouette in Einheiten (Füße bei y=0, schaut nach rechts); ph = Schrittphase
  function camel(px, py, ph, rider) {
    const ell = (cx, cy, rx, ry) => Math.pow((px - cx) / rx, 2) + Math.pow((py - cy) / ry, 2) < 1;
    if (ell(0, -10, 6, 3)) return true;
    if (ell(-0.5, -12.5, 3, 2.6)) return true;
    if (seg(px, py, 5, -11, 8.5, -16) < 1.1) return true;
    if (ell(9.3, -16.3, 1.9, 1.1)) return true;
    if (seg(px, py, -6, -10, -7.2, -6.5) < 0.4) return true;
    const legs = [[-4.5, 0], [-3, Math.PI], [3.5, Math.PI * 0.5], [5, Math.PI * 1.5]];
    for (const [lx, o] of legs) {
      const sw = Math.sin(ph + o) * 1.6, lift = Math.max(0, Math.cos(ph + o)) * 0.8;
      if (seg(px, py, lx, -8, lx + sw * 0.5, -4) < 0.75 || seg(px, py, lx + sw * 0.5, -4, lx + sw, -lift) < 0.6) return true;
    }
    if (rider) {
      if (seg(px, py, -0.5, -14, 0, -18.5) < 1.1) return true;
      if (ell(0.1, -19.8, 1.1, 1.1)) return true;
      if (seg(px, py, 0, -17, 2.5, -15.5) < 0.5) return true;
    }
    return false;
  }

  AW.run({
    props: { fontSize: 11, glow: 0.5, camels: 5 },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(31);
      const n = AW.noise(6);
      // drei Dünen als sanfte Wellen
      const dune = (base, amp, f, o) => { const a = new Float32Array(C); for (let x = 0; x < C; x++) a[x] = R * base - R * amp * (0.5 + 0.3 * Math.sin(x * f + o) + (n.fbm(x * f * 0.8, o, 3) - 0.5)); return a; };
      const dunes = [dune(0.66, 0.07, 0.025, 1), dune(0.78, 0.09, 0.018, 4), dune(0.92, 0.1, 0.013, 8)];
      const camels = [];
      for (let k = 0; k < Math.max(1, +s.props.camels || 5); k++) camels.push({ off: k * 24, rider: k % 2 === 0, ph: k * 1.3 });
      S = {
        rnd, dunes, camels, sand: [], x: 0, n,
        sky: AS.pal(s, ["#140820", "#3a1240", "#7a2440", "#c84a3a", "#f08a3a", "#ffc860"], 32),
        sun: AS.pal(s, ["#e05a20", "#ff9a3a", "#ffd878", "#fff6d8"]),
        cloud: AS.pal(s, ["#5a1a3a", "#c8505a", "#ff9a7a"]),
        dune: [AS.pal(s, ["#5a2420", "#a84a30", "#e88a4a"]), AS.pal(s, ["#3a1418", "#7a3024", "#b85a34"]), AS.pal(s, ["#1c0a0c", "#4a1c18", "#7a3a24"])],
        crest: [s.color("#ffb070"), s.color("#d87a48"), s.color("#9a4a2c")],
        grain: s.color("#ffc890"),
      };
    },
    frame(s, t, dt) {
      const C = s.cols, R = s.rows, P = S, rnd = P.rnd;
      const W = C * s.cw, H = R * s.ch;
      const sr = Math.min(W, H) * 0.19, sxp = W * 0.6;
      const far = P.dunes[0];
      const syp = far[(sxp / s.cw) | 0] * s.ch - sr * 0.3;
      s.clear();
      // Himmel: jede Zelle gefüllt, damit sich die Kamele als Schatten abheben
      const sky = AS.slowField(s, "himmel", t, 0.25, (f) => {
        for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
          const v = y / (R * 0.66);
          const d = Math.hypot((x + 0.5) * s.cw - sxp, (y + 0.5) * s.ch - syp) / (Math.min(W, H) * 0.9);
          const cl = P.n.fbm(x * 0.018 - t * 0.006, y * 0.35, 3);
          f[y * C + x] = AW.clamp(0.12 + v * 0.62 + Math.exp(-d * 3) * 0.45, 0, 1) + (cl > 0.6 && v < 0.8 ? 10 + (cl - 0.6) * 4 : 0);
        }
      });
      for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
        const l = sky[y * C + x];
        if (l >= 10) { const c = Math.min(1, l - 10); s.put(x, y, c > 0.5 ? "=" : "~", AS.pick(P.cloud, 0.3 + c * 0.7), 0.6 + c * 0.4); continue; }
        const ch = l > 0.8 ? "=" : l > 0.4 ? "-" : AS.hash(x, y, 1) < 0.5 ? "." : " ";
        if (ch !== " ") s.put(x, y, ch, AS.pick(P.sky, l), 0.35 + l * 0.6);
      }
      AS.disc(s, sxp, syp, sr, P.sun, { flat: true, halo: 0.3, chars: " -=+*#%@" });
      // Dünen von hinten nach vorne, mit Sandrippeln und hellem Kamm
      P.dunes.forEach((top, k) => {
        for (let x = 0; x < C; x++) {
          const t0 = Math.max(0, top[x] | 0);
          const slope = top[Math.max(0, x - 1)] - top[Math.min(C - 1, x + 1)];
          for (let y = t0; y < R; y++) {
            const d = y - top[x];
            const l = AW.clamp(0.75 - d / R * 2.4 - slope * 0.5, 0, 1);
            if (y === t0) { s.put(x, y, "~", P.crest[k], 1); continue; }
            const rip = Math.sin(x * 0.35 + d * 1.7 + k * 2) > 0.55;
            s.put(x, y, rip ? "~" : "-", AS.pick(P.dune[k], l), 0.55 + l * 0.45);
          }
        }
        // Karawane auf der hinteren Düne: Silhouette = ausgesparte Zellen vor dem hellen Himmel
        if (k === 0) {
          const u = H * 0.0045;
          P.x -= dt * 2.2;
          const span = W / u + P.camels.length * 24 + 40;
          for (const c of P.camels) {
            const gx = (((P.x + c.off) % span) + span) % span - 20;
            const cx = W - gx * u;
            const col = AW.clamp((cx / s.cw) | 0, 0, C - 1);
            const baseY = top[col] * s.ch + s.ch * 0.6;
            const ph = t * 2.2 + c.ph;
            const x0 = Math.floor((cx - 12 * u) / s.cw), x1 = Math.ceil((cx + 12 * u) / s.cw);
            const y0 = Math.floor((baseY - 22 * u) / s.ch), y1 = Math.ceil(baseY / s.ch);
            for (let y = y0; y < y1; y++) for (let x = x0; x <= x1; x++) {
              if (x < 0 || y < 0 || x >= C || y >= R) continue;
              const lx = -((x + 0.5) * s.cw - cx) / u, ly = ((y + 0.5) * s.ch - baseY) / u;
              if (camel(lx, ly, ph, c.rider)) { const i = y * C + x; s.chars[i] = 32; s.alpha[i] = 0; }
            }
          }
        }
      });
      // Sand weht über die Kämme
      if (rnd() < dt * 25) { const x = rnd() * C, k = 1 + ((rnd() * 2) | 0); P.sand.push({ x, k, y: P.dunes[k][x | 0] - 0.5, v: 5 + rnd() * 8, life: 1 }); }
      P.sand = P.sand.filter((g) => { g.x -= g.v * dt; g.y -= dt * 0.5; g.life -= dt * 0.6; s.put(g.x, g.y, "~", P.grain, g.life * 0.6); return g.life > 0; });
    },
  });
})();
