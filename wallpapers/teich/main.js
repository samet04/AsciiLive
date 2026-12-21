// Teich bei Nacht – die Maus zieht Wellen durchs Wasser, ein Klick lässt einen Tropfen fallen.
// Wellengleichung auf dem Zeichenraster; der Mond spiegelt sich und wird von den Wellen verzerrt.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  AW.run({
    props: { fontSize: 11, glow: 0.45, pads: true, rain: 0.4, color: "#4fb3c8" },
    init(s) {
      const C = s.cols, R = s.rows, N = C * R, rnd = AW.rng(77);
      const W = C * s.cw, H = R * s.ch;
      const pads = [];
      if (s.props.pads !== false) for (let k = 0; k < Math.max(3, Math.round(N / 1600)); k++) {
        pads.push({ x: rnd() * W, y: (0.15 + rnd() * 0.8) * H, r: Math.min(W, H) * (0.025 + rnd() * 0.035), rot: rnd() * 6.28, flower: rnd() < 0.4, vx: 0, vy: 0, hx: 0, hy: 0 });
      }
      for (const p of pads) { p.hx = p.x; p.hy = p.y; }
      const base = s.props.color || "#4fb3c8";
      S = {
        rnd, pads,
        cur: new Float32Array(N), prev: new Float32Array(N),
        ay: Math.pow(s.cw / s.ch, 2), // Zellen sind höher als breit: Wellen in Pixeln rund halten
        water: AS.pal(s, ["#020a10", AW.shade(base, -0.82), AW.shade(base, -0.55), AW.shade(base, -0.15), base, "#e8fbff"], 32),
        moon: AS.pal(s, ["#5a6a70", "#c9d6d8", "#fffbe8"]),
        pad: AS.pal(s, ["#0e2e14", "#24662a", "#5aa94a"]),
        flower: s.color("#ffc2dc"), flowerC: s.color("#ffe17a"),
        star: s.color("#9fc4d0"),
        last: null, auto: 0, n: AW.noise(31),
      };
    },
    frame(s, t, dt) {
      const C = s.cols, R = s.rows, P = S, cur = P.cur, prev = P.prev, ay = P.ay;
      const W = C * s.cw, H = R * s.ch;
      const ptr = AS.pointer(s, t, dt);

      // Anregung: Maus- bzw. Zeigerbewegung schiebt Wasser, Klicks und Regen lassen Tropfen fallen
      const drop = (x, y, amp, rad) => {
        const r = rad || 2;
        for (let dy = -r; dy <= r; dy++) for (let dx = -r * 2; dx <= r * 2; dx++) {
          const xx = (x + dx) | 0, yy = (y + dy) | 0;
          if (xx < 1 || yy < 1 || xx >= C - 1 || yy >= R - 1) continue;
          const d = Math.hypot(dx / 2, dy) / r;
          if (d <= 1) cur[yy * C + xx] += amp * (0.5 + 0.5 * Math.cos(d * Math.PI));
        }
      };
      if (P.last) {
        const sp = Math.hypot((ptr.x - P.last[0]) / 2, ptr.y - P.last[1]);
        if (sp > 0.05) {
          const steps = Math.min(8, Math.ceil(sp));
          for (let k = 1; k <= steps; k++) drop(P.last[0] + (ptr.x - P.last[0]) * k / steps, P.last[1] + (ptr.y - P.last[1]) * k / steps, Math.min(1.2, sp * (ptr.real ? 0.35 : 0.5)) / steps, 1);
        }
      }
      P.last = [ptr.x, ptr.y];
      for (const c of s.mouse.clicks) drop(c.x, c.y, 6, 3);
      if (P.rnd() < dt * (+s.props.rain || 0) * 3) drop(P.rnd() * C, P.rnd() * R, 0.6 + P.rnd() * 0.8, 1);
      // Ohne echte Maus ab und zu ein größerer Tropfen
      P.auto -= dt;
      if (!ptr.real && P.auto <= 0) { drop(P.rnd() * C, P.rnd() * R, 5, 2); P.auto = 2 + P.rnd() * 3; }

      // Wellengleichung (2 Teilschritte pro Frame)
      for (let step = 0; step < 2; step++) {
        for (let y = 1; y < R - 1; y++) {
          for (let x = 1, i = y * C + 1; x < C - 1; x++, i++) {
            const c0 = cur[i];
            const lap = (cur[i - 1] + cur[i + 1] - 2 * c0) + (cur[i - C] + cur[i + C] - 2 * c0) * ay;
            prev[i] = (2 * c0 - prev[i] + lap * 0.45) * 0.988;
          }
        }
        const tmp = P.prev; P.prev = P.cur; P.cur = tmp;
      }
      const h = P.cur;

      // Mondspiegelung (Pixelkoordinaten)
      const mx = W * 0.72, my = H * 0.3, mr = Math.min(W, H) * 0.07;
      s.clear();
      const n = P.n;
      const calm = AS.slowField(s, "ruhig", t, 0.08, (f) => { for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) f[y * C + x] = n.fbm(x * 0.035 + t * 0.05, y * 0.22 - t * 0.12, 3); });
      for (let y = 1; y < R - 1; y++) {
        for (let x = 1, i = y * C + 1; x < C - 1; x++, i++) {
          const gx = h[i + 1] - h[i - 1], gy = h[i + C] - h[i - C];
          // Licht von links oben
          let l = 0.24 + (calm[i] - 0.5) * 0.55 + (-gx * 0.9 - gy * 0.7) * 1.3 + h[i] * 0.12;
          // verschobener Blick auf den Mond
          const dx = ((x + 0.5) * s.cw + gx * 60 - mx) / mr, dy = ((y + 0.5) * s.ch + gy * 60 - my) / (mr * 1.2);
          const dm = dx * dx + dy * dy;
          let moon = 0;
          if (dm < 1) moon = 0.9 - dm * 0.3;
          else if (dm < 4) moon = (4 - dm) / 3 * 0.18;
          // langgezogener Glitzerpfad unter dem Mond
          const path = Math.max(0, 1 - Math.abs((x + 0.5) * s.cw + gx * 80 - mx) / (mr * 1.4)) * (y * s.ch > my ? 1 : 0);
          if (path > 0 && AS.hash(x, y, (t * 4) | 0) < 0.25 * path) moon = Math.max(moon, 0.35 * path);
          l = AW.clamp(l, 0, 1);
          if (moon > 0.05) {
            s.put(x, y, moon > 0.7 ? "@" : moon > 0.45 ? "O" : moon > 0.25 ? "o" : "~", AS.pick(P.moon, moon), Math.min(1, 0.35 + moon));
            continue;
          }
          if (l < 0.18) { if (AS.hash(x, y, 3) < 0.004) s.put(x, y, ".", P.star, 0.4); continue; }
          const ch = l > 0.8 ? "*" : l > 0.62 ? "=" : l > 0.45 ? "~" : l > 0.3 ? "-" : ".";
          s.put(x, y, ch, AS.pick(P.water, l), 0.25 + l * 0.75);
        }
      }

      // Seerosen treiben mit den Wellen und kehren langsam an ihren Platz zurück
      for (const pd of P.pads) {
        const cx = AW.clamp((pd.x / s.cw) | 0, 1, C - 2), cy = AW.clamp((pd.y / s.ch) | 0, 1, R - 2);
        const i = cy * C + cx;
        pd.vx += (-(h[i + 1] - h[i - 1]) * 120 + (pd.hx - pd.x) * 0.15) * dt;
        pd.vy += (-(h[i + C] - h[i - C]) * 120 + (pd.hy - pd.y) * 0.15) * dt;
        pd.vx *= 0.97; pd.vy *= 0.97;
        pd.x += pd.vx * dt * 10; pd.y += pd.vy * dt * 10;
        pd.rot += (pd.vx - pd.vy) * dt * 0.01;
        const bob = h[i] * 0.3;
        for (let y = Math.floor((pd.y - pd.r) / s.ch); y <= Math.ceil((pd.y + pd.r) / s.ch); y++) for (let x = Math.floor((pd.x - pd.r) / s.cw); x <= Math.ceil((pd.x + pd.r) / s.cw); x++) {
          const dx = (x + 0.5) * s.cw - pd.x, dy = (y + 0.5) * s.ch - pd.y;
          const d = Math.hypot(dx, dy) / pd.r;
          if (d > 1) continue;
          let ang = Math.atan2(dy, dx) - pd.rot;
          ang = ((ang % 6.283) + 6.283) % 6.283;
          if (ang < 0.5) continue;
          s.put(x, y, d > 0.85 ? "o" : "#", AS.pick(P.pad, AW.clamp(0.3 + (1 - d) * 0.5 + bob, 0, 1)), 1);
        }
        if (pd.flower) {
          const fx = pd.x / s.cw, fy = pd.y / s.ch;
          s.text(fx - 1, fy - 1, "\\|/", P.flower, 1); s.text(fx - 1, fy, "-@-", P.flower, 1); s.put(fx, fy, "@", P.flowerC, 1); s.text(fx - 1, fy + 1, "/|\\", P.flower, 1);
        }
      }
    },
  });
})();
