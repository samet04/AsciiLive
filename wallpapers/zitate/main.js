// Eigener Text – Zeichen fallen herab und setzen sich zu deinen Texten zusammen, halten kurz und rieseln wieder davon.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  // Ohne eigenen Text erscheint dieser Hinweis (in der Sprache der App)
  const HINT = [
    "Eigenen Text in der Galerie eintragen.",
    "Add your own text in the gallery.",
    "Kendi metninizi galeride ekleyin.",
    "Añade tu propio texto en la galería.",
    "Ajoutez votre texte dans la galerie.",
  ];
  const LANGS = ["de", "en", "tr", "es", "fr"];
  const NOISE = "abcdefghijklmnopqrstuvwxyz0123456789#%&*+=?!<>/\\";

  function wrap(text, width) {
    const out = []; let line = "";
    for (const w of text.split(/\s+/)) {
      if ((line + " " + w).trim().length > width && line) { out.push(line); line = w; }
      else line = (line + " " + w).trim();
    }
    if (line) out.push(line);
    return out;
  }

  AW.run({
    props: { fontSize: 22, glow: 0.4, text: "", hold: 10, color: "#f0e6d2" },
    init(s) {
      const col = s.props.color || "#f0e6d2";
      const li = LANGS.indexOf(AW.lang);
      const own = String(s.props.text || "").split("|").map((x) => x.trim()).filter(Boolean);
      const list = own.length ? own.map((q) => ({ q, a: "" })) : [{ q: AW.text("hint", HINT[li]) || HINT[1], a: "" }];
      S = {
        rnd: AW.rng(Date.now() % 1000), list, idx: (Date.now() / 60000 | 0) % list.length, phase: "build", pt: 0, glyphs: [],
        pal: AS.pal(s, [AW.shade(col, -0.7), AW.shade(col, -0.3), col, "#ffffff"]),
        author: s.color(AW.shade(col, -0.35)), noise: s.color(AW.shade(col, -0.6)), dust: s.color(AW.shade(col, -0.85)),
      };
      layout(s);
    },
    frame(s, t, dt) {
      const C = s.cols, R = s.rows, P = S, rnd = P.rnd;
      const hold = Math.max(3, +s.props.hold || 10);
      P.pt += dt;
      if (P.phase === "build" && P.pt > 4) { P.phase = "hold"; P.pt = 0; }
      else if (P.phase === "hold" && P.pt > hold) { P.phase = "fall"; P.pt = 0; for (const g of P.glyphs) { g.fallDelay = rnd() * 1.2; g.v = 0; } }
      else if (P.phase === "fall" && P.pt > 3.5) { P.idx = (P.idx + 1) % P.list.length; layout(s); }
      s.clear();
      // feiner Staub im Hintergrund
      for (let k = 0; k < C * R * 0.004; k++) {
        const x = AS.hash(k, 1, 1) * C, y = (AS.hash(k, 2, 1) * R + t * (0.3 + AS.hash(k, 3, 1))) % R;
        s.put(x, y, ".", P.dust, 0.5);
      }
      for (const g of P.glyphs) {
        if (P.phase === "build") {
          const age = P.pt - g.delay;
          if (age < 0) continue;
          g.y = Math.min(g.ty, g.y0 + age * age * 14 + age * 6);
          const landed = g.y >= g.ty;
          if (!landed) { s.put(g.tx, g.y, NOISE[(rnd() * NOISE.length) | 0], P.noise, 0.7); continue; }
          if (g.land == null) g.land = P.pt;
          const flash = Math.max(0, 1 - (P.pt - g.land) * 2.5);
          s.put(g.tx, g.ty, g.c, AS.pick(P.pal, 0.66 + flash * 0.34), 1);
        } else if (P.phase === "hold") {
          const sh = 0.62 + 0.08 * Math.sin(t * 1.3 + g.tx * 0.3);
          s.put(g.tx, g.ty, g.c, AS.pick(P.pal, sh), 1);
        } else {
          const age = P.pt - g.fallDelay;
          if (age > 0) { g.v += 30 * dt; g.y += g.v * dt; }
          else g.y = g.ty;
          if (g.y < R) s.put(g.tx, g.y, age > 0.2 ? NOISE[(rnd() * NOISE.length) | 0] : g.c, age > 0 ? P.noise : AS.pick(P.pal, 0.66), Math.max(0, 1 - Math.max(0, age) * 0.5));
        }
      }
      // Autor blendet ein
      const q = P.list[P.idx];
      if (q.a) {
        const a = P.phase === "build" ? Math.max(0, (P.pt - 3) / 1) : P.phase === "hold" ? 1 : Math.max(0, 1 - P.pt * 1.5);
        const txt = "— " + q.a;
        if (a > 0) s.text(P.ax - txt.length, P.ay, txt, P.author, a);
      }
    },
  });

  function layout(s) {
    const P = S, C = s.cols, R = s.rows, rnd = P.rnd;
    const q = P.list[P.idx];
    const width = Math.max(12, Math.min(Math.floor(C * 0.62), 56));
    const lines = wrap(q.q, width);
    const total = lines.length * 2 - 1;
    const top = Math.floor((R - total) / 2) - 1;
    P.glyphs = [];
    let maxLen = 0;
    lines.forEach((line, li) => {
      maxLen = Math.max(maxLen, line.length);
      const x0 = Math.floor((C - line.length) / 2);
      Array.from(line).forEach((c, k) => {
        if (c === " ") return;
        const ty = top + li * 2;
        P.glyphs.push({ c, tx: x0 + k, ty, y0: ty - 4 - rnd() * R * 0.6, y: -10, delay: rnd() * 2.2, land: null });
      });
    });
    P.ax = Math.floor((C + maxLen) / 2);
    P.ay = top + total + 2;
    P.phase = "build"; P.pt = 0;
  }
})();
