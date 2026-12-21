// Piratenschiff im Sturm – ein Segelschiff kämpft sich durch hohe Wellen, Blitze zucken, Regen peitscht.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  AW.run({
    props: { fontSize: 11, glow: 0.5, storm: 1, rain: true, lightning: true },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(1715);
      S = {
        rnd, rain: new AS.Rain(s, rnd, 0.9), flash: 0, bolt: null, nextBolt: 3, n: AW.noise(99),
        sky: AS.pal(s, ["#020308", "#060a14", "#0c1422", "#162232"]),
        cloud: AS.pal(s, ["#0a0e18", "#1c2636", "#3a4a60", "#8a9ab0"]),
        sea: AS.pal(s, ["#01060c", "#04121e", "#0a2232", "#18394a", "#2e5a6a"], 24),
        foam: AS.pal(s, ["#4a6a78", "#a8c4cc", "#f0f8fa"]),
        hull: AS.pal(s, ["#1a0e08", "#4a2c18", "#7a5030", "#a87448"]),
        sail: AS.pal(s, ["#2a2a2a", "#6a6458", "#b0a690", "#e8e0cc"]),
        flag: s.color("#0a0a0a"), skull: s.color("#e8e8e8"), lantern: AS.pal(s, ["#5a2a08", "#ffb04a", "#fff0b0"]),
        rainCol: s.color("#5a7080"), boltCol: s.color("#f0f4ff"),
        moon: AS.pal(s, ["#3a4050", "#a8b0c0", "#e8ecf4"]),
      };
    },
    frame(s, t, dt) {
      const C = s.cols, R = s.rows, P = S, p = s.props, rnd = P.rnd;
      const W = C * s.cw, H = R * s.ch;
      const storm = +p.storm || 1;
      // Wellenhöhe pro Spalte (Pixel), mehrere Wellenzüge
      const sea0 = H * 0.62;
      const wave = (px) => sea0 + Math.sin(px * 0.006 - t * 0.9) * H * 0.06 * storm + Math.sin(px * 0.013 + t * 1.4) * H * 0.025 * storm + Math.sin(px * 0.031 - t * 2.1) * H * 0.01;
      // Blitz
      P.nextBolt -= dt;
      if (p.lightning !== false && P.nextBolt <= 0) {
        P.flash = 1; P.bolt = { pts: AS.bolt(rnd, (rnd() * C) | 0, 0, (sea0 / s.ch) | 0, 1), life: 0.35 };
        P.nextBolt = (2 + rnd() * 7) / storm;
      }
      P.flash = Math.max(0, P.flash - dt * 3);
      const fl = P.flash > 0.5 || (P.flash > 0.2 && Math.sin(t * 60) > 0);
      s.clear();
      AS.sky(s, { y1: (sea0 / s.ch) | 0, pal: P.sky, density: 0.2, clouds: 0.75, cloudPal: P.cloud, t, wind: 0.05 * storm });
      // Mond hinter Wolken
      AS.disc(s, W * 0.8, H * 0.16, Math.min(W, H) * 0.05, P.moon, { craters: true });
      if (fl) for (let i = 0, N = C * ((sea0 / s.ch) | 0); i < N; i++) if (s.alpha[i] > 0) s.alpha[i] = Math.min(1, s.alpha[i] * 2.2);
      if (P.bolt) {
        for (const [x, y, c] of P.bolt.pts) s.put(x, y, c, P.boltCol, 1);
        P.bolt.life -= dt; if (P.bolt.life <= 0) P.bolt = null;
      }
      // Meer
      for (let x = 0; x < C; x++) {
        const top = wave((x + 0.5) * s.cw) / s.ch;
        const crestNext = wave((x + 1.5) * s.cw) / s.ch;
        for (let y = Math.max(0, Math.floor(top)); y < R; y++) {
          const d = y - top;
          if (d < 1.2) {
            const foam = crestNext - top;
            s.put(x, y, foam > 0.15 ? "~" : foam < -0.15 ? "^" : "~", AS.pick(P.foam, AW.clamp(0.5 - foam, 0, 1)), 0.95);
            continue;
          }
          const l = AW.clamp(0.55 - d / R * 1.5 + Math.sin(x * 0.4 + y * 0.9 - t * 2) * 0.12 + (fl ? 0.25 : 0), 0, 1);
          const h = AS.hash(x, y, (t * 2) | 0);
          s.put(x, y, h < 0.08 ? "'" : l > 0.5 ? "~" : l > 0.3 ? "-" : ".", AS.pick(P.sea, l), 0.35 + l * 0.6);
          if (h > 0.992) s.put(x, y, "*", AS.pick(P.foam, 0.5), 0.6); // Gischt
        }
      }
      // Schiff: schaukelt auf der Welle (Lage aus der Steigung)
      const shx = W * 0.42 + Math.sin(t * 0.07) * W * 0.04;
      const u = Math.min(W, H) * 0.0125;
      const yl = wave(shx - 20 * u), yr = wave(shx + 20 * u);
      const ang = Math.atan2(yr - yl, 40 * u) * 0.9;
      const shy = (yl + yr) / 2 - 1.5 * u;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const reach = 34 * u;
      const billow = 1 + 0.08 * Math.sin(t * 2.3);
      for (let y = Math.floor((shy - reach * 1.1) / s.ch); y <= Math.ceil((shy + 8 * u) / s.ch); y++) for (let x = Math.floor((shx - reach) / s.cw); x <= Math.ceil((shx + reach) / s.cw); x++) {
        const px = (x + 0.5) * s.cw - shx, py = (y + 0.5) * s.ch - shy;
        const lx = (px * ca + py * sa) / u, ly = (-px * sa + py * ca) / u; // lokal: y nach unten, Wasserlinie bei 0
        let ch = null, col = 0;
        // Rumpf: Trapez mit hohem Heck links
        const sternH = lx < -14 ? 3 + (-14 - lx) * 0.6 : 0;
        if (ly < 5 && ly > -2.5 - sternH && Math.abs(lx) < 22 - Math.max(0, ly) * 1.6 && lx > -21 + Math.max(0, ly)) {
          const plank = Math.abs((ly + 20) % 1.6) < 0.35;
          ch = plank ? "=" : "#"; col = AS.pick(P.hull, ly < -2 ? 0.75 : 0.35 + (ly < 0 ? 0.2 : 0));
          if (ly > -2 && ly < -0.8 && Math.abs(lx % 4) < 0.8 && lx > -16 && lx < 16) { ch = "o"; col = AS.pick(P.hull, 0.05); } // Kanonenluken
        }
        // Bugspriet
        if (!ch && lx > 19 && lx < 30 && Math.abs(ly + 3 + (lx - 19) * 0.35) < 0.45) { ch = "/"; col = AS.pick(P.hull, 0.6); }
        // Masten
        for (const [mx, mh] of [[-6, 30], [7, 26]]) if (!ch && Math.abs(lx - mx) < 0.55 && ly < -2 && ly > -mh) { ch = "|"; col = AS.pick(P.hull, 0.7); }
        // Segel (zwei pro Mast, im Wind gewölbt)
        if (!ch) for (const [mx, top, bot, w] of [[-6, -28, -18, 8], [-6, -16, -5, 9.5], [7, -24, -15, 7], [7, -13, -4, 8.5]]) {
          if (ly < top || ly > bot) continue;
          const q = (ly - top) / (bot - top);
          const bulge = Math.sin(q * Math.PI) * 2.2 * billow;
          if (Math.abs(lx - mx - bulge * 0.5) < w * (0.8 + q * 0.2) + bulge * 0.3) {
            const shade = 0.5 + Math.sin(q * Math.PI) * 0.3 + (lx - mx) / w * 0.12 + (fl ? 0.3 : 0);
            ch = Math.abs(ly - top) < 0.6 || Math.abs(ly - bot) < 0.6 ? "=" : shade > 0.7 ? "%" : "#"; col = AS.pick(P.sail, AW.clamp(shade, 0, 1));
            break;
          }
        }
        // Flagge am vorderen Mast mit Totenkopf
        if (!ch && ly > -30 && ly < -26.5 && lx > -6 && lx < -6 + 6 + Math.sin(t * 6 + lx) * 0.5) { ch = Math.abs(lx + 3) < 0.8 && Math.abs(ly + 28.3) < 0.8 ? "x" : "#"; col = ch === "x" ? P.skull : P.flag; }
        // Laterne am Heck
        if (!ch && Math.abs(lx + 20) < 0.8 && Math.abs(ly + 7.5) < 0.8) { ch = "@"; col = AS.pick(P.lantern, 0.7 + 0.3 * Math.sin(t * 9)); }
        if (ch) s.put(x, y, ch, col, 1);
      }
      // Gischt am Bug
      for (let k = 0; k < 6 * storm; k++) if (rnd() < 0.5) {
        const bx = shx + 20 * u * ca, by = shy + 20 * u * sa;
        s.put(bx / s.cw + (rnd() - 0.3) * 6, by / s.ch - rnd() * 3, rnd() < 0.5 ? "*" : "'", AS.pick(P.foam, 0.8), 0.8);
      }
      // Regen
      if (p.rain !== false) P.rain.draw(s, dt, { col: P.rainCol, wind: -0.8 * storm, speed: 50, alpha: 0.5 });
    },
  });
})();
