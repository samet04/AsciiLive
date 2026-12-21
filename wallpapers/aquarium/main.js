// Aquarium – Fische ziehen durchs Becken, Pflanzen wiegen sich, Luftblasen steigen auf.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  // Fischarten: Sprite nach rechts (nach links wird gespiegelt), Farben, Größe der Gruppe
  const SPECIES = [
    { r: "><>", col: ["#ff7a2a", "#ffd0a0"], school: 1, v: 6 },
    { r: ">=>", col: ["#3ad0ff", "#ff3a5a"], school: 6, v: 9 },       // Neonsalmler im Schwarm
    { r: "><(((°>", col: ["#ffd23a", "#ffffff"], school: 1, v: 5 },
    { r: "<°)))><", flip: true, col: ["#c86aff", "#ffffff"], school: 1, v: 4 },
    { r: "><)))°>", col: ["#ff5a8a", "#ffe0ec"], school: 1, v: 5 },
    { r: ">)°>", col: ["#7aff8a", "#e8ffe8"], school: 3, v: 7 },
  ];
  const mirror = (str) => Array.from(str).reverse().map((c) => ({ ">": "<", "<": ">", "(": ")", ")": "(" }[c] || c)).join("");

  AW.run({
    props: { fontSize: 11, glow: 0.4, count: 14, bubbles: true },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(8);
      const fish = [];
      let left = +s.props.count || 14;
      while (left > 0) {
        const sp = SPECIES[(rnd() * SPECIES.length) | 0];
        const y = R * (0.15 + rnd() * 0.6), x = rnd() * C, dir = rnd() < 0.5 ? -1 : 1;
        for (let k = 0; k < sp.school && left > 0; k++, left--) {
          const sprite = sp.flip ? mirror(sp.r) : sp.r;
          fish.push({ sp, right: sprite, left: mirror(sprite), x: x + (rnd() - 0.5) * 10, y: y + (rnd() - 0.5) * 4, dir, v: sp.v * (0.8 + rnd() * 0.4), ph: rnd() * 6, body: s.color(sp.col[0]), fin: s.color(sp.col[1]), turn: 0 });
        }
      }
      const sand = new Float32Array(C), n = AW.noise(4);
      for (let x = 0; x < C; x++) sand[x] = R * (0.9 - 0.04 * n.fbm(x * 0.04, 0, 3));
      const plants = [];
      for (let k = 0; k < C / 7; k++) plants.push({ x: rnd() * C, h: R * (0.15 + rnd() * 0.45), ph: rnd() * 6, kind: (rnd() * 3) | 0 });
      const rocks = [];
      for (let k = 0; k < C / 25; k++) rocks.push({ x: rnd() * C, w: 3 + rnd() * 7, h: 1 + rnd() * 3 });
      const bubblers = [C * (0.15 + rnd() * 0.2), C * (0.65 + rnd() * 0.2)];
      S = {
        rnd, fish, sand, plants, rocks, bubblers, bubbles: [], n,
        water: AS.pal(s, ["#06202e", "#0a3448", "#0e4a60"]),
        ray: s.color("#4aa8c0"), surf: AS.pal(s, ["#2a7a90", "#9ae0f0"]),
        sandCol: AS.pal(s, ["#3a3020", "#8a7650", "#d8c08a"]),
        plant: [AS.pal(s, ["#0e3a1a", "#2a8a3a", "#7ad05a"]), AS.pal(s, ["#2a3a0e", "#6a9a2a", "#b8e05a"]), AS.pal(s, ["#3a1a2a", "#9a3a5a", "#e07a9a"])],
        rock: AS.pal(s, ["#1a1c20", "#4a4e58", "#7a808c"]),
        bubble: s.color("#bfefff"),
      };
    },
    frame(s, t, dt) {
      const C = s.cols, R = s.rows, P = S, rnd = P.rnd;
      s.clear();
      // Wasser mit leichtem Schimmer und Lichtstrahlen von oben
      const hf = AS.hashField(s, 4);
      for (let y = 1; y < R; y++) for (let x = 0; x < C; x++) {
        const i = y * C + x;
        const ray = Math.max(0, Math.sin(x * 0.07 - y * 0.035 + t * 0.15) * Math.sin(x * 0.023 + t * 0.07)) * (1 - y / R);
        if (ray > 0.35 && hf[i] < ray * 0.5) { s.put(x, y, "/", P.ray, ray * 0.35); continue; }
        if (hf[i] < 0.06) s.put(x, y, ".", AS.pick(P.water, y / R), 0.4);
      }
      // Wasseroberfläche
      for (let x = 0; x < C; x++) { const w = Math.sin(x * 0.3 + t * 2) + Math.sin(x * 0.11 - t * 1.3); s.put(x, w > 0.8 ? 0 : 1, w > 0 ? "~" : "-", AS.pick(P.surf, 0.5 + w * 0.25), 0.8); }
      // Pflanzen
      for (const pl of P.plants) {
        const base = P.sand[AW.clamp(pl.x | 0, 0, C - 1)];
        const pal = P.plant[pl.kind];
        for (let k = 0; k < pl.h; k++) {
          const q = k / pl.h;
          const sway = Math.sin(t * 0.8 + pl.ph + q * 2.5) * q * q * 3;
          const ch = pl.kind === 2 ? (k % 2 ? "(" : ")") : sway > 0.4 ? "/" : sway < -0.4 ? "\\" : "|";
          s.put(pl.x + sway, base - k, ch, AS.pick(pal, 0.3 + q * 0.6), 0.9);
          if (pl.kind === 1 && k % 3 === 1) { s.put(pl.x + sway - 1, base - k, "<", AS.pick(pal, 0.6), 0.8); s.put(pl.x + sway + 1, base - k, ">", AS.pick(pal, 0.6), 0.8); }
        }
      }
      // Fische
      for (const f of P.fish) {
        f.x += f.dir * f.v * dt;
        f.y += Math.sin(t * 0.7 + f.ph) * dt * 0.8;
        if ((f.dir > 0 && f.x > C + 4) || (f.dir < 0 && f.x < -10)) {
          // am Rand wenden, manchmal mit neuer Höhe
          f.dir *= -1;
          if (rnd() < 0.3) f.y = R * (0.15 + rnd() * 0.6);
        }
        const spr = f.dir > 0 ? f.right : f.left;
        const len = spr.length;
        let k = 0;
        for (const c of spr) {
          const tailEnd = f.dir > 0 ? k < 1 : k >= len - 1;
          s.put(f.x - len + k, f.y, c, (tailEnd || c === "°") ? f.fin : f.body, 1);
          k++;
        }
      }
      // Luftblasen
      if (s.props.bubbles !== false) {
        for (const bx of P.bubblers) if (rnd() < dt * 6) P.bubbles.push({ x: bx + (rnd() - 0.5), y: P.sand[bx | 0] - 1, v: 4 + rnd() * 4, ph: rnd() * 6 });
        if (rnd() < dt * 0.8) P.bubbles.push({ x: rnd() * C, y: R - 3, v: 3 + rnd() * 3, ph: rnd() * 6 });
        P.bubbles = P.bubbles.filter((b) => {
          b.y -= b.v * dt; b.x += Math.sin(t * 3 + b.ph) * dt * 1.5;
          s.put(b.x, b.y, b.y < R * 0.3 ? "O" : b.y < R * 0.6 ? "o" : ".", P.bubble, 0.8);
          return b.y > 1;
        });
      }
      // Steine und Sand
      for (const r of P.rocks) {
        const base = P.sand[AW.clamp(r.x | 0, 0, C - 1)];
        for (let y = 0; y < r.h; y++) for (let x = -r.w / 2; x < r.w / 2; x++) {
          if (Math.pow(x / (r.w / 2), 2) + Math.pow((y) / r.h, 2) > 1) continue;
          s.put(r.x + x, base - y, y === Math.floor(r.h - 1) ? "_" : "@", AS.pick(P.rock, 0.3 + y / r.h * 0.6), 1);
        }
      }
      for (let x = 0; x < C; x++) for (let y = P.sand[x] | 0; y < R; y++) {
        const h = AS.hash(x, y, 3);
        s.put(x, y, h < 0.3 ? "." : h < 0.6 ? ":" : h < 0.85 ? "," : "o", AS.pick(P.sandCol, 0.3 + h * 0.6 - (y - P.sand[x]) / R), 0.9);
      }
    },
  });
})();
