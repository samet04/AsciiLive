// Silvester – Countdown bis Neujahr über der Skyline am Fluss. Um Mitternacht großes Feuerwerk mit der neuen Jahreszahl.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  const PIX = {
    0: ["01110", "11011", "11011", "11011", "11011", "11011", "01110"], 1: ["00110", "01110", "00110", "00110", "00110", "00110", "01111"], 2: ["11110", "00011", "00011", "01110", "11000", "11000", "11111"],
    3: ["11110", "00011", "00011", "01110", "00011", "00011", "11110"], 4: ["11011", "11011", "11011", "11111", "00011", "00011", "00011"], 5: ["11111", "11000", "11000", "11110", "00011", "00011", "11110"],
    6: ["01110", "11000", "11000", "11110", "11011", "11011", "01110"], 7: ["11111", "00011", "00110", "00110", "01100", "01100", "01100"], 8: ["01110", "11011", "11011", "01110", "11011", "11011", "01110"],
    9: ["01110", "11011", "11011", "01111", "00011", "00011", "01110"], ":": ["0", "1", "1", "0", "1", "1", "0"],
  };
  const TX = { de: ["Tage bis", "Tag bis", "bis", "Frohes neues Jahr!"], en: ["days to", "day to", "until", "Happy New Year!"], tr: ["gün:", "gün:", "yeni yıla:", "Mutlu Yıllar!"], es: ["días para", "día para", "hasta", "¡Feliz Año Nuevo!"], fr: ["jours avant", "jour avant", "avant", "Bonne année !"] };
  const COLORS = [["#ff4a5a", "#ffd0d4"], ["#4ac8ff", "#e0f6ff"], ["#ffd24a", "#fff6d0"], ["#7aff6a", "#e6ffe0"], ["#c86aff", "#f2e0ff"], ["#ff9a3a", "#ffe6c8"]];
  let S;

  AW.run({
    props: { fontSize: 11, glow: 0.7, fireworks: 1, countdown: true, rehearsal: false },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(31), water = Math.round(R * 0.78);
      const top = new Int16Array(C).fill(water), win = [], tops = [];
      for (let x = 0; x < C;) {
        const near = 1 - Math.abs(x / C - 0.5) * 1.1, w = 5 + (rnd() * 11 | 0), h = R * (0.05 + (0.07 + rnd() * rnd() * 0.3) * near);
        for (let k = 0; k < w && x + k < C; k++) top[x + k] = water - h;
        if (rnd() < 0.3) tops.push([x + (w >> 1), (water - h) | 0, 2 + (rnd() * 4 | 0)]);
        for (let y = (water - h + 1) | 0; y < water - 1; y += 2) for (let k = 1; k < w - 1; k += 2) if (rnd() < 0.42 && x + k < C) win.push([x + k, y, rnd()]);
        x += w + (rnd() < 0.3 ? 1 : 0);
      }
      S = {
        rnd, water, top, win, tops, rockets: [], parts: [], auto: 0.3, flash: 0, flashPal: 0, t0: null,
        pals: COLORS.map((c) => AS.pal(s, ["#200808", AW.shade(c[0], -0.4), c[0], c[1]], 16)), flashCol: COLORS.map((c) => s.color(AW.shade(c[0], -0.84))),
        sky: AS.pal(s, ["#02030a", "#080a1e", "#141230", "#2a1c40"]), bld: s.color("#0b0d18"), edge: s.color("#262c44"), winP: AS.pal(s, ["#4a3412", "#ffcf6a", "#fff2cc"]),
        gold: AS.pal(s, ["#c88a20", "#ffd870", "#fff8dc"]), soft: s.color("#b8b4cc"), red: s.color("#ff4a4a"), trail: s.color("#ffcf8a"), smoke: s.color("#33303e"), wave: s.color("#3a3a60"), star: s.color("#8a90b0"),
      };
      S.stars = AS.makeStars(s, rnd, 0.006, R * 0.55);
    },
    frame(s, t, dt) {
      const C = s.cols, R = s.rows, P = S, rnd = P.rnd, ar = s.ch / s.cw;
      // Zeit bis Neujahr; die ersten zwölf Stunden des Jahres wird gefeiert. "Probe": alle 40 s einmal durchspielen
      const now = new Date();
      let left, year;
      if (s.props.rehearsal || s.preview) { if (P.t0 == null) P.t0 = t; left = 12 - ((t - P.t0) % 40); year = now.getMonth() === 0 && now.getDate() === 1 ? now.getFullYear() : now.getFullYear() + 1; }
      else if (now.getMonth() === 0 && now.getDate() === 1 && now.getHours() < 12) { year = now.getFullYear(); left = -(now - new Date(year, 0, 1)) / 1000 - 0.01; }
      else { year = now.getFullYear() + 1; left = (new Date(year, 0, 1) - now) / 1000; }
      const party = left <= 0, amount = +s.props.fireworks;

      const launch = (big) => {
        const tx = C * (0.06 + rnd() * 0.88), ty = R * (0.08 + rnd() * 0.36);
        P.rockets.push({ x: AW.clamp(tx + (rnd() - 0.5) * C * 0.1, 2, C - 3), y: P.water - 1, tx, ty, pal: (rnd() * COLORS.length) | 0, type: (rnd() * 5) | 0, big });
      };
      P.auto -= dt * (amount || 0);
      if (P.auto <= 0 && amount > 0) { launch(party); P.auto = party ? 0.12 + rnd() * 0.4 : left < 60 ? 0.8 + rnd() : 1.6 + rnd() * 3; }

      s.clear();
      AS.sky(s, { pal: P.sky, density: 0.22, y1: P.water, t, alpha: 0.8 });
      AS.drawStars(s, P.stars, t, P.star, 0.7);
      P.rockets = P.rockets.filter((r) => {
        const dx = (r.tx - r.x) * s.cw, dy = (r.ty - r.y) * s.ch, d = Math.hypot(dx, dy), sp = R * s.ch * 0.9 * dt;
        if (d < sp + s.ch) { burst(r); return false; }
        r.x += dx / d * sp / s.cw; r.y += dy / d * sp / s.ch;
        P.parts.push({ x: r.x, y: r.y + 1, vx: (rnd() - 0.5) * 2, vy: 2, life: 0.5, max: 0.5, pal: -1 });
        s.put(r.x, r.y, "|", P.trail, 1);
        return true;
      });
      function burst(r) {
        P.flash = Math.min(1, P.flash + 0.7); P.flashPal = r.pal;
        const n = (r.type === 1 ? 70 : 130) * (r.big ? 1.25 : 1), sp = (36 + rnd() * 26) * Math.max(0.6, C / 190) * (r.big ? 1.2 : 1);
        for (let k = 0; k < n; k++) {
          const a = rnd() * 6.283, v = r.type === 1 ? sp : r.type === 4 ? sp * (0.55 + 0.45 * Math.abs(Math.cos(a * 2.5))) : sp * Math.sqrt(rnd());
          const life = r.type === 2 ? 2.4 + rnd() : 1.3 + rnd() * 0.9;
          P.parts.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v / ar, life, max: life, pal: r.type === 2 ? 2 : r.pal, crackle: r.type === 3, willow: r.type === 2 });
        }
      }
      P.parts = P.parts.filter((q) => {
        q.life -= dt; if (q.life <= 0) return false;
        const drag = q.willow ? 1.6 : 2.2, e = Math.exp(-drag * dt);
        q.vx *= e; q.vy = q.vy * e + (q.willow ? 3.2 : 4.5) * dt; q.x += q.vx * dt; q.y += q.vy * dt;
        if (q.y >= P.water) return false;
        const f = q.life / q.max;
        if (q.pal < 0) { s.put(q.x, q.y, ".", P.smoke, f); return true; }
        if (q.crackle && f < 0.45 && rnd() < 0.5) return true;
        s.put(q.x, q.y, f > 0.75 ? "*" : f > 0.45 ? "+" : q.willow ? "'" : ".", AS.pick(P.pals[q.pal], f), Math.min(1, f * 1.5));
        return true;
      });
      P.flash = Math.max(0, P.flash - dt * 1.8);

      // Skyline, vom Feuerwerk angeleuchtet
      const lit = P.flash > 0.15 ? P.flashCol[P.flashPal] : P.bld;
      for (let x = 0; x < C; x++) for (let y = P.top[x]; y < P.water; y++) {
        const e = y === P.top[x] || (P.top[x - 1] || 0) > y || (P.top[x + 1] || 0) > y;
        s.put(x, y, y === P.top[x] ? "_" : e ? "|" : "#", e ? P.edge : lit, 1);
      }
      for (const [x, y, h] of P.tops) { for (let k = 0; k < h; k++) s.put(x, y - k - 1, "|", P.edge, 1); if (Math.sin(t * 2.4 + x) > 0) s.put(x, y - h, "o", P.red, 1); }
      for (const w of P.win) if (Math.sin(t * 0.04 + w[2] * 40) > -0.5) s.put(w[0], w[1], w[2] < 0.5 ? "o" : ":", AS.pick(P.winP, 0.35 + w[2] * 0.6), 0.9);

      AS.reflect(s, { line: P.water, t, amp: 1.6, dim: 0.62, waveCol: P.wave });

      if (s.props.countdown === false) return;
      // Anzeige
      const x = AW.text("newyear", TX[AW.lang]) || TX.en;
      let str, sub;
      if (party) { str = String(year); sub = x[3]; }
      else {
        const L = Math.ceil(left), d = Math.floor(L / 86400), p2 = (v) => String(v).padStart(2, "0");
        if (L <= 60) { str = String(L); sub = x[2] + " " + year; }
        else { str = (L >= 3600 ? p2(Math.floor(L / 3600) % 24) + ":" : "") + p2(Math.floor(L / 60) % 60) + ":" + p2(L % 60); sub = d > 0 ? d + " " + x[d === 1 ? 1 : 0] + " " + year : x[2] + " " + year; }
      }
      const widthOf = (sc) => { let w = 0; for (const c of str) w += (PIX[c][0].length + 1) * sc; return w - sc; };
      let sx = Math.max(1, Math.floor(C * (str.length <= 2 ? 0.16 : str.length === 4 ? 0.4 : 0.46) / (widthOf(1) || 1)));
      while (sx > 1 && 7 * Math.max(1, Math.round(sx / ar)) > R * 0.3) sx--;
      const sy = Math.max(1, Math.round(sx / ar)), W = widthOf(sx), H = 7 * sy;
      const pulse = L60(left) ? 1 - (Math.ceil(left) - left) * 0.35 : 1;
      let ox = Math.round((C - W) / 2); const oy = Math.round(R * 0.2);
      // Fläche hinter den Ziffern abdunkeln, damit sie lesbar bleiben
      for (let y = oy - 2; y < oy + H + 5; y++) for (let k = ox - 4; k < ox + W + 4; k++) if (s.inBounds(k, y)) s.alpha[y * C + k] *= 0.22;
      for (const c of str) {
        const gl = PIX[c];
        for (let r = 0; r < 7; r++) for (let k = 0; k < gl[r].length; k++) if (gl[r][k] === "1") for (let yy = 0; yy < sy; yy++) for (let xx = 0; xx < sx; xx++) {
          const gx = ox + k * sx + xx, gy = oy + r * sy + yy;
          const sh = 0.5 + 0.3 * Math.sin(gx * 0.12 + gy * 0.2 - t * 2.2);
          s.put(gx, gy, "#", AS.pick(P.gold, sh + 0.15), pulse);
        }
        ox += (gl[0].length + 1) * sx;
      }
      const sp = sub.toUpperCase().split("").join(" ");
      s.text(Math.round((C - sp.length) / 2), oy + H + 2, sp, party ? AS.pick(P.gold, 0.8) : P.soft, 1);
    },
  });
  const L60 = (l) => l > 0 && l <= 60;
})();
