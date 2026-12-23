// Raketenstart – Countdown an der Rampe, Zündung, Aufstieg durch die Wolken bis ins All, Stufentrennung, dann von vorn.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  const T0 = 12, T_END = 62; // Sekunden: Abheben, Ende des Ablaufs
  let S;

  AW.run({
    props: { fontSize: 11, glow: 0.65, speed: 1, info: true },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(9);
      S = {
        rnd, tc: s.preview ? 9 : 0, smoke: [], sparks: [], clouds: [], fade: 0,
        skyA: ["#0c1434", "#2a2f66", "#8a5080", "#f08a60", "#ffd090"], skyB: ["#010106", "#02030c", "#050a1e", "#0a1838", "#123060"], skyPal: new Map(),
        hull: AS.pal(s, ["#3a3e4a", "#9aa2b2", "#f4f6fa"], 16), band: s.color("#d8402e"), dark: s.color("#20242e"), win: s.color("#7ac8ff"), ice: s.color("#dce8f4"),
        flame: AS.pal(s, ["#5a1404", "#f0601a", "#ffc850", "#fffbe8"], 24), smokeP: AS.pal(s, ["#2c2830", "#7a7078", "#d8c8c0", "#fff2e4"], 24),
        steel: AS.pal(s, ["#2a1c20", "#8a4a3a", "#e08a5a"], 12), lamp: s.color("#fff0c0"), red: s.color("#ff4030"), ground: AS.pal(s, ["#0a0a12", "#1e1a26", "#4a3a40"]), sea: AS.pal(s, ["#141a38", "#5a4a70", "#f0a070"]),
        star: s.color("#e8eeff"), text: s.color("#ffcf8a"), cloud: AS.pal(s, ["#5a4668", "#c88a88", "#ffe0c4"]), earth: AS.pal(s, ["#061430", "#1a5ab0", "#8ad0ff", "#ffffff"]),
      };
      S.stars = AS.makeStars(s, rnd, 0.02, R);
      for (let k = 0; k < 26; k++) S.clouds.push({ x: rnd() * C, h: 1.1 + rnd() * 3.4, w: 12 + rnd() * 26, z: 0.6 + rnd() * 0.8, seed: k });
    },
    frame(s, t, dt) {
      const C = s.cols, R = s.rows, P = S, rnd = P.rnd, ar = s.ch / s.cw;
      P.tc += dt;
      if (P.tc > T_END) { P.tc = 0; P.smoke = []; P.sparks = []; }
      const tc = P.tc, up = Math.max(0, tc - T0);
      // Höhe in Bildschirmhöhen; Kamera folgt der Rakete, sobald sie die Rampe verlässt
      const alt = 0.012 * up * up * (1 + up * 0.012), cam = Math.max(0, alt - 0.22) * (up > 0 ? 1 : 0);
      const space = AW.clamp((cam - 2.2) / 3.2, 0, 1), sep = up > 32, stage2 = up > 34.5;
      const groundY = R * 0.84 + cam * R;
      const shake = up > 0 && up < 5 ? (1 - up / 5) : 0;
      const sx = Math.round((rnd() - 0.5) * 2 * shake), H = Math.round(R * 0.4), hw = Math.max(2, Math.round(H * 0.085 * ar));
      const cx = Math.round(C * 0.5) + sx, base = Math.round(groundY - 3 - alt * R); // Unterkante der Rakete

      s.clear();
      // Himmel: Morgenrot → Weltall
      const key = Math.round(space * 24);
      let sky = P.skyPal.get(key);
      if (!sky) { sky = AS.pal(s, P.skyA.map((c, i) => { const a = AW.hexToRgb(c), b = AW.hexToRgb(P.skyB[i]), f = key / 24; return AW.rgbToHex(AW.lerp(a[0], b[0], f), AW.lerp(a[1], b[1], f), AW.lerp(a[2], b[2], f)); })); P.skyPal.set(key, sky); }
      AS.sky(s, { pal: sky, density: 0.55 - space * 0.45, t, chars: ".:-", y1: Math.min(R, Math.max(0, Math.round(groundY))) });
      const vis = 0.25 + 0.75 * space;
      for (const st of P.stars) { const y = (st.y + cam * R * 0.05) % R; if (y > groundY - R * 0.3 && cam < 0.4) continue; s.put(st.x, y, st.c, P.star, st.b * vis * (0.5 + 0.5 * Math.sin(t * st.sp + st.ph))); }

      // Erdkrümmung am Ende
      if (space > 0.35) {
        const er = C * 1.5, ey = R * (1.55 - 0.42 * (space - 0.35)), n = AS._noise || AW.noise(9001);
        for (let y = Math.floor(R * 0.6); y < R; y++) for (let x = 0; x < C; x++) {
          const dx = (x - C / 2) / ar, dy = y - ey - er / ar * 0.62, d = er / ar * 0.8 - Math.hypot(dx, dy);
          if (d < -1.5) continue;
          if (d < 0.6) { s.put(x, y, "-", AS.pick(P.earth, 0.75), 0.9); continue; }
          const c = n.fbm(x * 0.035 + t * 0.01, y * 0.09, 4);
          s.put(x, y, c > 0.56 ? "@" : c > 0.5 ? "%" : "~", AS.pick(P.earth, c > 0.52 ? 0.9 : 0.25 + 0.3 / (1 + d * 0.2)), 0.85);
        }
      }

      // Wolken, an denen die Rakete vorbeizieht
      const n = AS._noise || AW.noise(9001);
      for (const c of P.clouds) {
        const y0 = R * 0.84 - (c.h - cam) * R * c.z - R * 0.2;
        if (y0 < -8 || y0 > R + 8 || cam < 0.02 && c.h < 1.2) continue;
        for (let y = -4; y <= 4; y++) for (let x = -c.w; x <= c.w; x++) {
          const v = 1 - (x * x) / (c.w * c.w) - (y * y) / 14 + (n.fbm((x + c.seed * 50) * 0.13, y * 0.35 + c.seed, 3) - 0.5) * 1.6;
          if (v < 0.35) continue;
          s.put(c.x + x + t * 0.3 * c.z, y0 + y, v > 0.9 ? "@" : v > 0.65 ? "%" : "~", AS.pick(P.cloud, 0.35 + v * 0.4 - y * 0.06), Math.min(0.9, v) * (1 - space * 0.8));
        }
      }

      // Boden, Meer, Rampe
      if (groundY < R + 30) {
        for (let y = Math.round(groundY); y < R; y++) for (let x = 0; x < C; x++) { const h = AS.hash(x, y - Math.round(groundY), 5), d = (y - groundY) / (R * 0.16); s.put(x, y, y === Math.round(groundY) ? "_" : h < 0.4 ? "." : h < 0.7 ? "-" : ":", AS.pick(P.ground, 0.75 - d * 0.6), 0.9); }
        for (let x = 0; x < C; x++) { const y = Math.round(groundY) - 1; if (Math.abs(x - C / 2) > C * 0.2) s.put(x, y, Math.sin(x * 0.7 + t * 2) > 0.3 ? "~" : "-", AS.pick(P.sea, 0.5 + 0.4 * Math.sin(x * 0.2 + t)), 0.9); }
        tower(s, P, Math.round(C * 0.5) + hw + 5, Math.round(groundY) - 1, H, up, t, -1);
        // Startplattform und Lampen
        for (let x = -hw - 6; x <= hw + 14; x++) { s.put(C / 2 + x, groundY - 1, "=", AS.pick(P.steel, 0.4), 1); s.put(C / 2 + x, groundY - 2, x % 4 ? "_" : "|", AS.pick(P.steel, 0.55), 1); }
        for (const side of [-1, 1]) { const lx = Math.round(C / 2 + side * (hw + 24)); for (let k = 0; k < H * 0.6; k++) s.put(lx, groundY - 1 - k, "|", AS.pick(P.steel, 0.3), 1); s.text(lx - 1, groundY - 1 - Math.round(H * 0.6), "ooo", P.lamp, 1); }
      }

      const ign = tc > T0 - 2.2, thrust = !ign ? 0 : up < 0.01 ? (tc - T0 + 2.2) / 2.2 : (sep && !stage2 ? 0 : 1);
      // Rauch und Dampf
      if (!ign && rnd() < dt * 9) P.smoke.push(puff(cx + (rnd() < 0.5 ? -hw - 1 : hw + 1), base - H * (0.25 + rnd() * 0.45), (rnd() - 0.5) * 5, 1.4, 1.3, 0.55));
      if (thrust > 0 && base > -5 && cam < 1.6) {
        const cnt = Math.round(dt * 110 * (up < 9 ? 1 : 0.35));
        for (let k = 0; k < cnt; k++) {
          const near = groundY - base < R * 0.35, dir = rnd() < 0.5 ? -1 : 1;
          if (near) P.smoke.push(puff(cx + (rnd() - 0.5) * hw * 2, groundY - 1.5 - cam * 0, dir * (10 + rnd() * 46), -rnd() * 5, 3.5 + rnd() * 3.5, 1, cam));
          else P.smoke.push(puff(cx + (rnd() - 0.5) * hw * 1.6, base + H * 0.35 + rnd() * 4, (rnd() - 0.5) * 7, 4 + rnd() * 6, 2.6 + rnd() * 2, 0.9, cam));
        }
      }
      if (P.smoke.length > 1500) P.smoke.splice(0, P.smoke.length - 1500);
      P.smoke = P.smoke.filter((q) => {
        q.life -= dt; if (q.life <= 0) return false;
        q.vx *= Math.exp(-1.0 * dt); q.vy = q.vy * Math.exp(-1.2 * dt) - 0.5 * dt;
        q.x += q.vx * dt; q.y += q.vy * dt;
        const f = q.life / q.max, y = q.y + (cam - q.cam) * R, r = (1 - f) * 2.4 * q.sz + 0.6;
        const glow = thrust > 0 ? Math.max(0, 1 - Math.hypot((q.x - cx) / ar, y - base - 3) / (R * 0.28)) : 0;
        const col = AS.pick(P.smokeP, 0.25 + f * 0.35 + glow * 0.5);
        const ch = f > 0.7 ? "@" : f > 0.45 ? "%" : f > 0.2 ? "o" : ".";
        for (let k = 0; k < (q.sz > 0.8 ? 3 : 1); k++) s.put(q.x + (AS.hash(k, q.id, 1) - 0.5) * r * 2 * ar, y + (AS.hash(k, q.id, 2) - 0.5) * r, ch, col, Math.min(1, f * 1.5) * 0.95);
        return true;
      });

      // Flamme
      const sepY = sep ? (up - 32) * (up - 32) * R * 0.035 : 0, H1 = Math.round(H * 0.6), top = base - H;
      if (thrust > 0) {
        const fy = stage2 ? base - H1 : base, fl = Math.round(H * (stage2 ? 0.4 : 0.62) * thrust * (0.9 + 0.1 * Math.sin(t * 40))), fw = (stage2 ? 0.7 : 1) * hw;
        for (let y = 0; y < fl; y++) { const v = y / fl, w = fw * (0.75 + 0.5 * Math.sin(Math.min(1, v * 2.2) * Math.PI * 0.6) + (space * 1.2) * v) * (1 - v * 0.75);
          for (let x = -Math.ceil(w); x <= Math.ceil(w); x++) { const e = Math.abs(x) / (w + 0.01), k = (1 - v * 0.85) * (1 - e * 0.55) + (rnd() - 0.5) * 0.25; if (k < 0.1) continue; if (fy + y >= groundY - 1) continue; s.put(cx + x, fy + y, k > 0.75 ? "#" : k > 0.5 ? "*" : k > 0.3 ? "+" : ":", AS.pick(P.flame, k), Math.min(1, 0.4 + k)); } }
      }
      // Rakete
      const drawTube = (yA, yB, w, fins) => {
        for (let y = Math.round(yA); y < Math.round(yB); y++) for (let x = -w; x <= w; x++) {
          const l = 0.85 - (x + w) / (2 * w + 1) * 0.7, v = (y - yA) / (yB - yA);
          const b = fins && v > 0.44 && v < 0.52;
          s.put(cx + x, y, x === -w || x === w ? "|" : b ? "=" : AS.hash(x, y - Math.round(yA), 8) < 0.12 ? ":" : "#", b ? P.band : AS.pick(P.hull, l), 1);
        }
        if (fins) for (let k = 0; k < Math.max(3, H * 0.13); k++) { for (let q = 1; q <= k * 0.55 + 1; q++) { s.put(cx - w - q, yB - Math.max(3, H * 0.13) + k, q > k * 0.55 ? "/" : "#", P.band, 1); s.put(cx + w + q, yB - Math.max(3, H * 0.13) + k, q > k * 0.55 ? "\\" : "#", P.band, 1); } }
        for (let x = -w + 1; x < w; x += 2) s.put(cx + x, yB, "U", P.dark, 1);
      };
      drawTube(base - H1 + sepY, base + sepY, hw, true);                 // erste Stufe
      const w2 = Math.max(1, hw - (hw > 3 ? 1 : 0)), nose = Math.round(H * 0.18);
      drawTube(top + nose, base - H1, w2, false);                        // zweite Stufe
      for (let y = 0; y < nose; y++) { const w = Math.round(w2 * Math.sqrt((y + 0.5) / nose)); for (let x = -w; x <= w; x++) s.put(cx + x, top + y, x === -w ? "/" : x === w ? "\\" : "#", AS.pick(P.hull, 0.9 - (x + w) / (2 * w + 1) * 0.6), 1); }
      s.put(cx, top - 1, "|", P.band, 1); s.put(cx, top + nose + 1, "O", P.win, 1);
      if (sep && up < 33.2) for (let k = 0; k < 14; k++) s.put(cx + (rnd() - 0.5) * hw * 5, base - H1 + (rnd() - 0.5) * 4, "*", P.lamp, rnd());

      // Anzeige
      if (s.props.info !== false && !s.preview) {
        const sg = tc - T0, abs = Math.abs(sg), clock = "T" + (sg < 0 ? "-" : "+") + "00:" + String(Math.floor(abs)).padStart(2, "0");
        s.text(3, R - 3, clock, P.text, 0.95);
        s.text(3, R - 2, sg < 0 ? (ign ? "IGNITION" : "HOLD-DOWN ARMS LOCKED") : up < 3 ? "LIFTOFF" : sep ? (stage2 ? "STAGE 2" : "STAGE SEPARATION") : "ALT " + Math.round(alt * 9).toString().padStart(3, " ") + " KM", P.text, 0.7);
      }
      // weich aus- und einblenden
      const fd = Math.min(1, tc / 1.5, (T_END - tc) / 2);
      if (fd < 1) for (let i = 0; i < s.alpha.length; i++) s.alpha[i] *= Math.max(0, fd);
    },
  });
  let pid = 0;
  const puff = (x, y, vx, vy, life, sz, cam) => ({ x, y, vx, vy, life, max: life, sz, cam: cam || 0, id: pid++ });
  function tower(s, P, x, y, H, up, t) {
    const h = Math.round(H * 1.08);
    for (let k = 0; k < h; k++) { s.put(x, y - k, "|", AS.pick(P.steel, 0.6), 1); s.put(x + 5, y - k, "|", AS.pick(P.steel, 0.4), 1); const m = k % 4; s.put(x + 1 + m, y - k, m % 2 ? "\\" : "/", AS.pick(P.steel, 0.5), 0.9); if (k % 5 === 0) for (let q = 1; q < 5; q++) s.put(x + q, y - k, "-", AS.pick(P.steel, 0.7), 1); }
    // Schwenkarme klappen beim Start weg
    const open = AW.clamp(up * 0.9, 0, 1);
    for (const f of [0.42, 0.78]) { const ay = y - Math.round(h * f), len = Math.round(4 * (1 - open)); for (let q = 1; q <= len; q++) { s.put(x - q, ay, "=", AS.pick(P.steel, 0.8), 1); s.put(x - q, ay + 1, "-", AS.pick(P.steel, 0.5), 1); } }
    if (Math.sin(t * 3) > 0) s.put(x + 2, y - h - 1, "o", P.red, 1);
    s.put(x + 2, y - h, "^", AS.pick(P.steel, 0.8), 1);
  }
})();
