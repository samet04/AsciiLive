// Regen im Café – Blick von der nassen Straße auf ein warm erleuchtetes Café, Passanten mit Schirmen, Spiegelungen im Asphalt.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  const SIGN = { C: ["0111", "1000", "1000", "1000", "0111"], A: ["0110", "1001", "1111", "1001", "1001"], F: ["1111", "1000", "1110", "1000", "1000"], E: ["1111", "1000", "1110", "1000", "1111"] };
  let S;

  AW.run({
    props: { fontSize: 11, glow: 0.6, rain: 1, people: 1 },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(12), g = Math.round(R * 0.76);
      const cw = Math.round(Math.min(C * 0.62, R * 2.0)), x0 = Math.round((C - cw) / 2), h = Math.round(R * 0.42);
      S = {
        rnd, g, cw, x0, h, walkers: [], next: 0, car: null, nextCar: 5, rings: [], bolt: 0,
        sky: AS.pal(s, ["#04050c", "#0a0e1c", "#141a2c"]), wall: AS.pal(s, ["#0a0a10", "#1c1c28", "#343446"]), brick: AS.pal(s, ["#1a0e0c", "#3c201a", "#6a3a2c"]), frame: AS.pal(s, ["#1a0f0a", "#4a2c1a", "#8a5a34"]),
        warm: AS.pal(s, ["#3a1c08", "#a85c1c", "#ffb85a", "#fff0cc"], 32), lamp: s.color("#fff2c8"), neon: AS.pal(s, ["#5a1020", "#ff4a5a", "#ffd8d8"]), awnA: AS.pal(s, ["#4a1414", "#b83a32"]), awnB: AS.pal(s, ["#5a5048", "#d8ccb8"]),
        dark: ["#120a08", "#1a0e0a", "#0e0a10"].map(s.color), skin: s.color("#5a3018"), rain: AS.pal(s, ["#2a3448", "#8aa0c0"]), street: AS.pal(s, ["#06070c", "#12141e", "#242a3a"]), wave: s.color("#3a4660"), win: AS.pal(s, ["#1a2030", "#6a7a98", "#e0c080"]),
        umb: [["#7a1a24", "#ff5a6a"], ["#1a4a7a", "#5ab0ff"], ["#6a5a14", "#ffd84a"], ["#2a2a34", "#7a7a8c"], ["#1a5a3a", "#5ae09a"]].map((c) => AS.pal(s, c, 8)), coat: ["#1c2030", "#2a1c24", "#202a24", "#2c2620"].map(s.color), steam: s.color("#c8a888"), pole: s.color("#2a2e3c"), green: AS.pal(s, ["#0e2414", "#3a7a42"]), head: s.color("#fff8e0"), tail: s.color("#ff3a30"),
      };
      // Gäste an Tischen, abwechselnd links und rechts eines Tisches
      const P = S; P.tables = [];
      const inner = cw - 8, door = Math.round(cw * 0.5);
      for (let x = 7; x < inner - 6; x += 15) if (Math.abs(x + 4 - door) > 10) P.tables.push({ x, l: rnd() < 0.85, r: rnd() < 0.7, ph: rnd() * 6 });
      P.lamps = []; for (let x = 10; x < cw - 6; x += 13) P.lamps.push([x, 2 + (rnd() * 2 | 0)]);
      // Nachbarhäuser
      P.blocks = []; for (let x = -4; x < C;) { const w = 14 + (rnd() * 14 | 0); P.blocks.push([x, w, Math.round(g - R * (0.5 + rnd() * 0.26))]); x += w + 1; }
      P.winL = []; for (const [bx, w, y] of P.blocks) for (let yy = y + 3; yy < g - 6; yy += 5) for (let k = 3; k < w - 4; k += 5) P.winL.push([bx + k, yy, rnd()]);
      P.drops = new AS.Rain(s, rnd, 1.5 * (s.props.rain == null ? 1 : +s.props.rain));
    },
    frame(s, t, dt) {
      const C = s.cols, R = s.rows, P = S, rnd = P.rnd, { g, cw, x0, h } = P, rainAmt = s.props.rain == null ? 1 : +s.props.rain;
      s.clear();
      AS.sky(s, { pal: P.sky, density: 0.2, y1: g, t, clouds: 0.3, wind: 0.02 });
      // Häuser hinten
      for (const [bx, w, y] of P.blocks) for (let yy = y; yy < g; yy++) for (let k = 0; k < w; k++) { const hh = AS.hash(bx + k, yy, 3); s.put(bx + k, yy, yy === y ? "_" : k === 0 || k === w - 1 ? "|" : hh < 0.5 ? ":" : ".", AS.pick(P.wall, 0.3 + hh * 0.35), 0.75); }
      for (const [x, y, r] of P.winL) { const on = r < 0.3; for (let yy = 0; yy < 2; yy++) for (let k = 0; k < 2; k++) s.put(x + k, y + yy, "#", on ? AS.pick(P.win, 0.75 + 0.1 * Math.sin(t * 0.7 + r * 50)) : AS.pick(P.win, 0.08), on ? 0.85 : 0.6); }

      // Fassade
      const top = g - h, awn = Math.round(top + h * 0.24), glassT = awn + 3, glassB = g - 3;
      for (let y = top - 3; y < g; y++) for (let x = 0; x < cw; x++) { const row = (y & 1) * 2, m = (x + row) % 5 === 0; s.put(x0 + x, y, y === top - 3 ? "=" : m ? "|" : "_", AS.pick(P.brick, 0.35 + 0.35 * AS.hash(x, y, 2)), 0.95); }
      // Innenraum: warmes Licht, heller unter den Lampen
      for (let y = glassT; y < glassB; y++) for (let x = 3; x < cw - 3; x++) {
        let l = 0.2; for (const [lx, ly] of P.lamps) { const d = Math.hypot((x - lx) * 0.55, y - glassT - ly); l += 0.62 / (1 + d * d * 0.09); }
        l = Math.min(0.78, l * 0.72) + 0.02 * Math.sin(t * 2.2 + x * 0.2);
        const shelf = y < glassT + (glassB - glassT) * 0.45 && (y - glassT) % 3 === 2, hh = AS.hash(x, y, 7);
        s.put(x0 + x, y, shelf ? (hh < 0.35 ? "i" : hh < 0.6 ? "u" : "_") : hh < 0.4 ? ":" : hh < 0.7 ? "-" : ".", AS.pick(P.warm, l * (shelf ? 1.05 : 0.85)), 0.9);
      }
      for (const [lx, ly] of P.lamps) { for (let k = 0; k < ly; k++) s.put(x0 + lx, glassT + k, "|", P.dark[0], 1); s.text(x0 + lx - 1, glassT + ly, "/_\\", AS.pick(P.frame, 0.9), 1); s.put(x0 + lx, glassT + ly + 1, "O", P.lamp, 1); }
      // Gäste und Tische
      const by = glassB - 1;
      const guest = (x, dir, ph) => {
        const nod = Math.sin(t * 0.9 + ph) > 0.86 ? 1 : 0;
        s.put(x, by - 5 + nod, "_", P.dark[1], 1); s.put(x - 1, by - 4, "(", P.dark[0], 1); s.put(x, by - 4, "@", P.dark[0], 1); s.put(x + 1, by - 4, ")", P.dark[0], 1);
        s.text(x - 1, by - 3, "###", P.dark[1], 1); s.text(x - 1, by - 2, "###", P.dark[1], 1); s.text(x - 1, by - 1, "###", P.dark[1], 1); s.put(x + dir * 2, by - 2, dir > 0 ? "\\" : "/", P.dark[1], 1); s.text(x - 1, by, "| |", P.dark[1], 1);
      };
      for (const tb of P.tables) {
        const x = x0 + tb.x;
        if (tb.l) guest(x, 1, tb.ph); if (tb.r) guest(x + 9, -1, tb.ph + 2);
        s.text(x + 2, by - 1, "______", P.dark[0], 1); s.put(x + 4, by, "|", P.dark[0], 1); s.put(x + 5, by, "|", P.dark[0], 1);
        s.put(x + 3, by - 2, "u", P.lamp, 1); s.put(x + 6, by - 2, "u", P.lamp, 1);
        for (let k = 0; k < 3; k++) { const v = (t * 0.7 + k / 3 + tb.ph) % 1; s.put(x + 3 + Math.sin(v * 6 + tb.ph) * 0.8, by - 3 - v * 3, v < 0.5 ? "s" : "'", P.steam, 0.8 * (1 - v)); }
      }
      // Tür in der Mitte
      const dx = x0 + Math.round(cw * 0.5) - 5;
      for (let y = glassT; y < g; y++) for (let k = 0; k < 11; k++) { const e = k === 0 || k === 10 || y === glassT || k === 5; s.put(dx + k, y, e ? (y === glassT ? "=" : "|") : "/", e ? AS.pick(P.frame, 0.8) : AS.pick(P.warm, 0.62 - (y - glassT) / h * 0.3), e ? 1 : 0.8); }
      s.put(dx + 4, g - 5, "o", P.lamp, 1); s.put(dx + 6, g - 5, "o", P.lamp, 1);
      const op = { de: "OFFEN", en: "OPEN", tr: "AÇIK", es: "ABIERTO", fr: "OUVERT" }[AW.lang] || AW.text("open") || "OPEN"; s.text(dx + 5 - (op.length >> 1), glassT + 3, op, AS.pick(P.neon, 0.85), 1);
      // Fensterrahmen und Sockel
      for (let x = 3; x < cw - 3; x++) { s.put(x0 + x, glassT - 1, "=", AS.pick(P.frame, 0.7), 1); if (Math.abs(x0 + x - dx - 5) > 5) { s.put(x0 + x, glassB, "=", AS.pick(P.frame, 0.7), 1); s.put(x0 + x, glassB + 1, "#", AS.pick(P.frame, 0.35), 1); s.put(x0 + x, glassB + 2, "#", AS.pick(P.frame, 0.25), 1); } }
      for (let y = glassT; y < glassB; y++) for (const f of [0, 0.25, 0.75, 1]) s.put(x0 + 3 + Math.round((cw - 7) * f), y, "|", AS.pick(P.frame, 0.75), 1);
      // Markise
      for (let r = 0; r < 3; r++) for (let x = 1 - r; x < cw - 1 + r; x++) { const st = Math.floor((x + 40) / 4) & 1; s.put(x0 + x, awn - 1 + r, r === 2 ? (x & 1 ? "v" : "U") : "/", AS.pick(st ? P.awnA : P.awnB, 0.45 + r * 0.22), 1); }
      // Leuchtschrift CAFE
      const fl = Math.sin(t * 1.7) > -0.97 ? 1 : 0.35, sc = Math.max(1, Math.round(cw / 70)), sw = 4 * 4 * sc * 2 + 3 * 2 * sc; let lx = x0 + Math.round((cw - sw) / 2); const ly = Math.round((top - 2 + awn - 1) / 2 - 2.5);
      for (const c of "CAFE") { const gl = SIGN[c]; for (let r = 0; r < 5; r++) for (let k = 0; k < 4; k++) if (gl[r][k] === "1") for (let q = 0; q < 2 * sc; q++) s.put(lx + k * 2 * sc + q, ly + r, "#", AS.pick(P.neon, 0.8), fl); lx += (4 * 2 + 2) * sc; }
      // Pflanzen
      for (const px of [x0 - 1, x0 + cw - 5]) { s.text(px, g - 1, "[___]", AS.pick(P.frame, 0.6), 1); for (let k = 0; k < 14; k++) { const a = AS.hash(k, px, 1), b = AS.hash(k, px, 2); s.put(px + a * 5 + Math.sin(t * 1.4 + k) * 0.4, g - 2 - b * 4, "%", AS.pick(P.green, 0.3 + b * 0.7), 1); } }

      // Straßenlaterne
      for (const lxp of [Math.round(x0 * 0.55), Math.round(C - x0 * 0.55)]) {
        const lh = Math.round(R * 0.42);
        for (let k = 0; k < lh; k++) s.put(lxp, g - k, "|", P.pole, 1);
        s.text(lxp - 2, g - lh, "/###\\", P.lamp, 1); s.put(lxp, g - lh - 1, "^", P.pole, 1);
        for (let y = 1; y < lh; y++) { const w = y * 0.42; for (let x = -Math.round(w); x <= w; x++) if (x && AS.hash(lxp + x, y, 4) < 0.16 * (1 - y / lh) + 0.03 && s.get(lxp + x, g - lh + y) !== 35) s.put(lxp + x, g - lh + y, ".", AS.pick(P.warm, 0.55), 0.6 * (1 - y / lh)); }
      }

      // Gehweg und Passanten
      for (let x = 0; x < C; x++) { s.put(x, g, "_", AS.pick(P.street, 0.95), 1); s.put(x, g + 1, x % 9 ? "." : "/", AS.pick(P.street, 0.8), 0.9); }
      P.next -= dt * (s.props.people == null ? 1 : +s.props.people);
      if (P.next <= 0 && P.walkers.length < 9) { const d = rnd() < 0.5 ? 1 : -1; P.walkers.push({ x: d > 0 ? -8 : C + 8, d, v: 3.5 + rnd() * 3.5, u: (rnd() * 5) | 0, c: (rnd() * 4) | 0, ph: rnd() * 6 }); P.next = 2.5 + rnd() * 5; }
      P.walkers = P.walkers.filter((w) => {
        w.x += w.d * w.v * dt; if (w.x < -10 || w.x > C + 10) return false;
        const x = Math.round(w.x), y = g + 1, st = Math.floor(w.x * 0.7 + w.ph) & 1, u = P.umb[w.u], b = st ? 0 : 0;
        const um = ["  _.-^-._  ", " /_______\\ "]; um.forEach((l, k) => { for (let i = 0; i < l.length; i++) if (l[i] !== " ") s.put(x - 5 + i, y - 10 + k + b, l[i] === "_" && k ? "#" : l[i], AS.pick(u, k ? 0.5 : 0.95), 1); });
        s.put(x + w.d, y - 8, "|", P.pole, 1); s.put(x + w.d, y - 7, "|", P.pole, 1);
        s.put(x, y - 7, "@", P.skin, 1); s.put(x - 1, y - 7, "(", P.coat[w.c], 1);
        for (let k = 0; k < 4; k++) s.text(x - 1, y - 6 + k, k === 3 ? "/#\\" : "###", P.coat[w.c], 1);
        s.put(x + w.d * 2, y - 6, w.d > 0 ? "/" : "\\", P.coat[w.c], 1);
        s.text(x - 1, y - 2, st ? "/ \\" : " | ", P.coat[w.c], 1); s.text(x - 1, y - 1, st ? "/ \\" : " |>", P.coat[w.c], 1);
        return true;
      });

      // nasser Asphalt mit Spiegelung
      const road = g + 2;
      AS.reflect(s, { line: road, t, amp: 1.5, dim: 0.6, waveCol: P.wave, squash: 1.7 });
      for (let y = road; y < R; y++) for (let x = 0; x < C; x++) if (s.get(x, y) === 32 && AS.hash(x, y, 6) < 0.35) s.put(x, y, ".", AS.pick(P.street, 0.6), 0.7);
      // Auto
      P.nextCar -= dt;
      if (!P.car && P.nextCar <= 0) { const d = rnd() < 0.5 ? 1 : -1; P.car = { x: d > 0 ? -30 : C + 30, d }; }
      if (P.car) {
        const c = P.car; c.x += c.d * dt * C * 0.16; const x = Math.round(c.x), y = R - 3;
        const art = ["     ________      ", "   _/__|___|_\\___  ", " |_  _       _  _| ", "   (o)-------(o)   "];
        art.forEach((l, k) => { const L = c.d > 0 ? l : l.split("").reverse().map((q) => ({ "/": "\\", "\\": "/", "(": ")", ")": "(" }[q] || q)).join(""); for (let i = 0; i < L.length; i++) if (L[i] !== " " || (k > 0 && k < 3 && i > 2 && i < 16)) s.put(x - 9 + i, y - 4 + k, L[i] === " " ? "#" : L[i], L[i] === " " ? P.coat[0] : P.pole, 1); });
        s.put(x + c.d * 9, y - 2, "O", P.head, 1); s.put(x - c.d * 9, y - 2, "o", P.tail, 1);
        for (let k = 1; k < 26; k++) for (let q = -Math.round(k * 0.14); q <= k * 0.14 + 1; q++) if (AS.hash(k, q, (t * 12) | 0) < 0.5 * (1 - k / 26)) s.put(x + c.d * (9 + k), y - 2 + q, "-", P.head, 0.55 * (1 - k / 26));
        for (let k = 1; k < 8; k++) s.put(x - c.d * (8 + k), y - (rnd() < 0.4 ? 1 : 0), rnd() < 0.5 ? "~" : "'", P.wave, 0.8);
        if ((c.d > 0 && x > C + 40) || (c.d < 0 && x < -40)) { P.car = null; P.nextCar = 9 + rnd() * 14; }
      }

      // Regen: unter der Markise und im Lokal bleibt es trocken
      if (rainAmt > 0) {
        P.drops.draw(s, dt, { col: AS.pick(P.rain, 0.8), wind: 0.32, speed: 42, alpha: 0.5, floor: P.fl || (P.fl = Array.from({ length: C }, (_, x) => (x > x0 && x < x0 + cw ? awn - 1 : g + 1 + ((x * 7) % Math.max(1, R - g - 2))))), splash: (x, y) => { if (y > g) P.rings.push({ x, y, a: 1 }); } });
        if (rnd() < dt * 30 * rainAmt) P.rings.push({ x: rnd() * C, y: road + rnd() * (R - road), a: 1 });
        for (let x = x0; x < x0 + cw; x += 6) { const v = (t * 1.3 + AS.hash(x, 1, 1)) % 1; s.put(x, awn + 2 + v * (g - awn), "'", AS.pick(P.rain, 0.9), 0.7 * (1 - v * 0.5)); }
        P.rings = P.rings.filter((q) => { q.a -= dt * 2.6; if (q.a <= 0) return false; const w = Math.round((1 - q.a) * 3); s.put(q.x - w, q.y, "(", P.wave, q.a); s.put(q.x + w, q.y, ")", P.wave, q.a); return true; });
      }
    },
  });
})();
