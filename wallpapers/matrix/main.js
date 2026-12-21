// Digitaler Regen – fallende Zeichenkolonnen im Stil des bekannten Film-Effekts.
(function () {
  "use strict";
  const AW = window.AsciiLive;
  let S;

  function glyphs(p) {
    let g = "0123456789Z:=*+-<>¦|".split("");
    if (p.katakana) for (let c = 0xff66; c <= 0xff9d; c++) g.push(String.fromCodePoint(c));
    else g = g.concat("ABCDEFGHIJKLMNOPQRSTUVWXYZ$#@%&".split(""));
    return g.map((c) => c.codePointAt(0));
  }

  AW.run({
    props: { fontSize: 15, color: "#38ff7a", density: 1, katakana: true, glow: 0.55 },
    init(s) {
      const p = s.props, rnd = AW.rng(42);
      const g = glyphs(p);
      const pal = AW.gradient([AW.shade(p.color, -0.92), AW.shade(p.color, -0.5), p.color, AW.shade(p.color, 0.55)], 32).map(s.color);
      const head = s.color(AW.shade(p.color, 0.88));
      const N = s.cols * s.rows;
      const glyph = new Uint32Array(N);
      for (let i = 0; i < N; i++) glyph[i] = g[(rnd() * g.length) | 0];
      const drops = [];
      for (let x = 0; x < s.cols; x++) if (rnd() < 0.6) drops.push(newDrop(x, rnd, s, true));
      S = { rnd, g, pal, head, glyph, heat: new Float32Array(N), drops, mr: 0, edge: s.color(AW.shade(p.color, 0.7)) };
    },
    frame(s, t, dt) {
      const p = s.props, C = s.cols, R = s.rows, rnd = S.rnd;
      s.clear();
      // neue Tropfen
      const want = C * 0.9 * (+p.density || 1);
      if (S.drops.length < want && rnd() < 0.6) S.drops.push(newDrop((rnd() * C) | 0, rnd, s, false));
      const keep = [];
      for (const d of S.drops) {
        const prev = d.y | 0;
        d.y += d.v * dt;
        for (let y = Math.max(0, prev); y <= Math.min(R - 1, d.y | 0); y++) {
          const i = y * C + d.x;
          S.heat[i] = 1;
          S.glyph[i] = S.g[(rnd() * S.g.length) | 0];
        }
        if (d.y - d.len < R) keep.push(d);
      }
      S.drops = keep;
      // Maus: der Regen teilt sich in einem Kreis um den Zeiger
      const m = s.mouse;
      const target = m.active ? Math.min(C * s.cw, R * s.ch) * 0.09 : 0;
      S.mr += (target - S.mr) * Math.min(1, dt * 5);
      const mr = S.mr, mr2 = (mr + s.cw * 1.5) * (mr + s.cw * 1.5), mx = m.px, my = m.py;
      for (let i = 0, n = C * R; i < n; i++) {
        let h = S.heat[i];
        if (h <= 0) continue;
        const x = i % C;
        h -= dt * (0.45 + (x % 7) * 0.05);
        S.heat[i] = h;
        if (h <= 0) continue;
        if (rnd() < 0.015) S.glyph[i] = S.g[(rnd() * S.g.length) | 0];
        const isHead = h > 0.97;
        if (mr > 2) {
          const dx = ((i % C) + 0.5) * s.cw - mx, dy = (((i / C) | 0) + 0.5) * s.ch - my, d2 = dx * dx + dy * dy;
          if (d2 < mr * mr) continue;
          if (d2 < mr2) { s.chars[i] = S.glyph[i]; s.fg[i] = S.edge; s.alpha[i] = Math.min(1, 0.5 + h); continue; }
        }
        s.chars[i] = S.glyph[i];
        s.fg[i] = isHead ? S.head : S.pal[Math.min(31, (h * h * 31.99) | 0)];
        s.alpha[i] = isHead ? 1 : 0.15 + h * 0.85;
      }
    },
  });

  function newDrop(x, rnd, s, scatter) {
    return { x, y: scatter ? -rnd() * s.rows * 1.5 : -rnd() * 10, v: (8 + rnd() * 22) * (s.preview ? 0.7 : 1), len: 6 + rnd() * s.rows };
  }
})();
