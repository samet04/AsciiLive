// Drache über Bergen – ein langer Drache schlängelt sich durch Wolken und Gipfel und speit ab und zu Feuer.
(function () {
  "use strict";
  const AW = window.AsciiLive, AS = window.AsciiScene;
  let S;

  AW.run({
    props: { fontSize: 11, glow: 0.5, speed: 1, color: "#d8402a", fire: true },
    init(s) {
      const C = s.cols, R = s.rows, rnd = AW.rng(77), c = s.props.color || "#d8402a";
      S = {
        rnd,
        sky: AS.pal(s, ["#0a0c22", "#1e1c44", "#5a3460", "#c8685a", "#f2b070"]), cloud: AS.pal(s, ["#3a2c50", "#a0687a", "#f0b890"]),
        moon: AS.pal(s, ["#a86a50", "#ffd8a0", "#fff6dc"]), star: s.color("#d8d4f0"),
        r1: AS.peaks(s, 11, R * 0.8, R * 0.2, R * 0.42, 5), r2: AS.peaks(s, 23, R * 0.94, R * 0.14, R * 0.34, 7), r3: AS.ridge(s, 5, R * 1.0, R * 0.2, 0.016),
        p1: AS.pal(s, ["#2a2248", "#5a4672", "#c89aa0", "#ffe6d8"]), p2: AS.pal(s, ["#14142e", "#33305a", "#7a6488"]), p3: AS.pal(s, ["#070a16", "#141c2c", "#2a3a44"]), mist: s.color("#b088a0"),
        body: AS.pal(s, [AW.shade(c, -0.8), AW.shade(c, -0.35), c, AW.shade(c, 0.55)], 24), belly: AS.pal(s, ["#6a4a1c", "#e0b050", "#fff0c0"], 16), gold: s.color("#ffd060"), eye: s.color("#fffbd0"), mouth: s.color("#3a0c0c"),
        fire: AS.pal(s, ["#3a0a04", "#d83a10", "#ffb030", "#fff8d0"], 24), pine: s.color("#060a12"),
        trail: [], len: 0, parts: [], burn: 0, next: 7, u: 0, pines: [],
      };
      S.stars = AS.makeStars(s, rnd, 0.01, R * 0.35);
      for (let k = 0; k < C / 5; k++) { const x = (rnd() * C) | 0; S.pines.push([x, 3 + (rnd() * 6 | 0)]); }
      // Spur vorab füllen, damit der Drache sofort ganz zu sehen ist
      for (let k = 0; k < 1400; k++) step(s, 0.012);
    },
    frame(s, t, dt) {
      const C = s.cols, R = s.rows, P = S;
      s.clear();
      AS.sky(s, { pal: P.sky, density: 0.5, y1: Math.round(R * 0.72), t, clouds: 0.42, cloudPal: P.cloud, wind: 0.035, chars: ".:-=" });
      AS.drawStars(s, P.stars, t, P.star, 0.8);
      AS.disc(s, C * s.cw * 0.7, R * s.ch * 0.3, Math.min(C * s.cw, R * s.ch) * 0.15, P.moon, { craters: true, halo: 0.5, lx: 0.1, ly: 0.2 });
      AS.fillRidge(s, P.r1, { pal: P.p1, chars: ".:;=+%", light: (x, y, d) => 0.5 + ((P.r1[x - 1] || 0) - (P.r1[x + 1] || 0)) * 0.24 - d / (R * 0.8) + (d < R * 0.07 ? 0.4 : 0) });
      AS.mist(s, Math.round(R * 0.5), Math.round(R * 0.84), t, P.mist, 0.9, 0.05);

      step(s, dt);
      // Der hintere Teil des Körpers verschwindet hinter dem mittleren Bergkamm, wenn er tief fliegt
      const seg = segments(s);
      drawBody(s, t, seg, false);
      AS.fillRidge(s, P.r2, { pal: P.p2, chars: ".:;+x", light: (x, y, d) => 0.62 + ((P.r2[x - 1] || 0) - (P.r2[x + 1] || 0)) * 0.2 - d / (R * 0.5) });
      AS.mist(s, Math.round(R * 0.78), Math.round(R * 0.96), t + 40, P.mist, 0.7, 0.08);
      drawBody(s, t, seg, true);
      drawFire(s, t, dt, seg);
      AS.fillRidge(s, P.r3, { pal: P.p3, chars: ".:;x", light: (x, y, d) => 0.6 - d * 0.05 });
      for (const [x, h] of P.pines) AS.pine(s, x, Math.round(P.r3[x]) - h + 1, h, P.pine, P.pine, 1);
    },
  });

  /** Kopf auf einer ruhigen Bahn bewegen und die Spur (Pixelkoordinaten) fortschreiben. z: >0 vorn, <0 hinten */
  function step(s, dt) {
    const P = S, W = s.cols * s.cw, H = s.rows * s.ch;
    P.u += dt * 0.17;
    const u = P.u;
    const x = W * (0.5 + 0.43 * Math.sin(u * 1.0) + 0.05 * Math.sin(u * 3.1));
    const y = H * (0.4 + 0.2 * Math.sin(u * 1.63 + 0.6) + 0.055 * Math.sin(u * 5.2));
    const z = Math.sin(u * 0.815 + 1.1);
    const l = P.trail[P.trail.length - 1];
    if (!l || Math.hypot(x - l[0], y - l[1]) > 2) P.trail.push([x, y, z]);
    if (P.trail.length > 3000) P.trail.splice(0, 600);
  }
  /** gleichmäßig verteilte Glieder entlang der Spur, Kopf zuerst; dazu eine Schlängelbewegung quer zur Bahn */
  function segments(s) {
    const P = S, H = s.rows * s.ch, gap = H * 0.0135, N = 96, out = [];
    let i = P.trail.length - 1, acc = 0, a = P.trail[i];
    if (!a) return out;
    out.push([a[0], a[1], a[2]]);
    while (i > 0 && out.length < N) {
      const b = P.trail[i - 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (acc + d >= gap) { const f = (gap - acc) / d; a = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, b[2]]; out.push(a); acc = 0; }
      else { acc += d; a = b; i--; }
    }
    return out.map((p, k) => {
      const q = out[Math.min(out.length - 1, k + 1)], r = out[Math.max(0, k - 1)], dx = r[0] - q[0], dy = r[1] - q[1], n = Math.hypot(dx, dy) || 1;
      const w = Math.sin(k * 0.24 - P.u * 26) * H * 0.02 * Math.min(1, k / 14);
      return { x: p[0] - dy / n * w, y: p[1] + dx / n * w, z: p[2], dx: dx / n, dy: dy / n, k };
    });
  }
  const radius = (s, k, N) => { const v = k / N; return s.rows * s.ch * 0.037 * (v < 0.1 ? 0.72 + v * 2.8 : Math.pow(1 - (v - 0.1) / 0.9, 0.62)); };

  function drawBody(s, t, seg, front) {
    const P = S, N = seg.length, cw = s.cw, ch = s.ch;
    for (let k = N - 1; k >= 0; k--) {
      const g = seg[k];
      if (g.z >= 0 !== front) continue;
      const r = Math.max(cw * 0.6, radius(s, k, N)), nx = -g.dy, ny = g.dx, up = ny < 0 ? 1 : -1; // "oben" am Körper
      // Rückenkamm
      if (k % 3 === 0 && k > 3 && k < N - 4) for (let q = 0; q < 3; q++) { const d = r + q * ch * 0.45; s.put((g.x + nx * up * d - g.dx * q * 5) / cw, (g.y + ny * up * d - g.dy * q * 5) / ch, q === 2 ? "'" : "^", P.gold, 1); }
      // Beine
      if (k === 20 || k === 24 || k === 56 || k === 60) {
        const sw = Math.sin(t * 2.6 + k) * 0.5;
        for (let q = 0; q < 6; q++) { const a = 1.15 + sw * q / 6, d = r * 0.6 + q * ch * 0.62; const lx = g.x - nx * up * d * Math.cos(a - 1.15) - g.dx * q * ch * 0.4, ly = g.y - ny * up * d * Math.cos(a - 1.15) - g.dy * q * ch * 0.4; s.put(lx / cw, ly / ch, q > 4 ? "w" : "%", q > 4 ? P.gold : AS.pick(P.body, 0.5), 1); s.put(lx / cw + 1, ly / ch, q > 4 ? "w" : "#", q > 4 ? P.gold : AS.pick(P.body, 0.4), 1); }
      }
      // Körperquerschnitt
      const x0 = Math.floor((g.x - r) / cw), x1 = Math.ceil((g.x + r) / cw), y0 = Math.floor((g.y - r) / ch), y1 = Math.ceil((g.y + r) / ch);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const dx = (x + 0.5) * cw - g.x, dy = (y + 0.5) * ch - g.y;
        if (dx * dx + dy * dy > r * r) continue;
        const side = (dx * nx + dy * ny) * up / r; // 1 = Rücken, -1 = Bauch
        if (side < -0.42) { s.put(x, y, (k >> 1) & 1 ? "=" : "-", AS.pick(P.belly, 0.75 + side * 0.4), 1); continue; }
        const l = 0.42 + side * 0.36 - dy / r * 0.16 + ((k % 4) < 2 ? 0.1 : -0.06);
        s.put(x, y, (k + x) % 3 === 0 ? "S" : (k + y) & 1 ? "(" : "8", AS.pick(P.body, l), 1);
      }
      // Schwanzquaste
      if (k === N - 1) for (let q = 0; q < 14; q++) { const a = Math.atan2(-g.dy, -g.dx) + (q / 13 - 0.5) * 1.3, d = ch * (1.2 + 1.6 * AS.hash(q, 1, 1)) * 1.4; s.put((g.x + Math.cos(a) * d) / cw, (g.y + Math.sin(a) * d) / ch, "~", q & 1 ? P.gold : AS.pick(P.body, 0.9), 1); }
    }
    if (seg[0] && seg[0].z >= 0 === front) drawHead(s, t, seg);
  }

  function drawHead(s, t, seg) {
    const P = S, h = seg[0], n = seg[4] || h, cw = s.cw, ch = s.ch, H = s.rows * ch, r = H * 0.056;
    let ax = h.x - n.x, ay = h.y - n.y; const al = Math.hypot(ax, ay) || 1; ax /= al; ay /= al;
    const flip = ax < 0 ? -1 : 1, nx = -ay * flip, ny = ax * flip; // n zeigt nach unten
    const at = (f, d) => [h.x + ax * f * r + nx * d * r, h.y + ay * f * r + ny * d * r];
    const put = (f, d, c, col, a) => { const p = at(f, d); s.put(p[0] / cw, p[1] / ch, c, col, a == null ? 1 : a); };
    const open = P.burn > 0 ? 0.55 : 0.14 + 0.08 * Math.sin(t * 2);
    // Mähne
    for (let k = 0; k < 40; k++) { const a = AS.hash(k, 3, 1), b = AS.hash(k, 4, 1), w = Math.sin(t * 5 + k) * 0.12; put(-0.4 - a * 1.7, -0.9 + b * 1.7 + w * (1 + a), a < 0.5 ? "~" : "-", k % 3 ? P.gold : AS.pick(P.body, 0.95), 0.95); }
    // Hörner und Barteln
    for (let q = 0; q < 9; q++) { const v = q / 8; put(-0.1 - v * 1.9, -0.75 - v * 0.75 + v * v * 0.35, v > 0.85 ? "'" : "/", P.gold); put(0.15 - v * 1.6, -0.8 - v * 1.05 + v * v * 0.45, v > 0.85 ? "'" : "/", P.gold); }
    for (let q = 0; q < 14; q++) { const v = q / 13, w = Math.sin(t * 3 + v * 5) * 0.35 * v; put(1.75 - v * 2.3, 0.2 + v * 1.4 + w, "~", P.gold, 1 - v * 0.4); put(1.8 - v * 1.1, -0.15 - v * 0.9 + w, "~", P.gold, 1 - v * 0.5); }
    // Schädel, Ober- und Unterkiefer als gefüllte Flächen
    const R0 = r * 2.4;
    for (let y = Math.floor((h.y - R0) / ch); y <= (h.y + R0) / ch; y++) for (let x = Math.floor((h.x - R0) / cw); x <= (h.x + R0) / cw; x++) {
      const px = ((x + 0.5) * cw - h.x) / r, py = ((y + 0.5) * ch - h.y) / r, f = px * ax + py * ay, d = px * nx + py * ny;
      const skull = (f * f) / 1.0 + (d * d) / 0.8 < 1;
      const upper = f > 0 && f < 2.05 && d > -0.62 + f * 0.17 && d < 0.12 - open * f * 0.2;
      const dd = d - open * f * 0.75, lower = f > -0.2 && f < 1.75 && dd > 0.16 && dd < 0.55 - f * 0.12;
      if (!skull && !upper && !lower) { if (f > 0.2 && f < 1.6 && d > 0 && dd < 0.2) s.put(x, y, ":", P.mouth, 1); continue; }
      const l = lower ? 0.35 : 0.68 - d * 0.35;
      s.put(x, y, lower ? "=" : skull ? "@" : "#", lower && dd > 0.36 ? AS.pick(P.belly, 0.6) : AS.pick(P.body, l), 1);
    }
    for (let q = 0; q < 4; q++) put(0.7 + q * 0.34, 0.17 - open * (0.7 + q * 0.34) * 0.2, "v", P.eye);
    put(0.42, -0.3, "O", P.eye); put(1.9, -0.26, "o", P.mouth);
    P.mouthAt = at(1.9, 0.12 + open * 0.6); P.dir = [ax + nx * 0.12, ay + ny * 0.12]; P.headFront = true;
  }

  function drawFire(s, t, dt, seg) {
    const P = S, rnd = P.rnd, H = s.rows * s.ch;
    if (s.props.fire !== false) {
      P.next -= dt;
      if (P.next <= 0 && seg[0] && seg[0].z > 0.1) { P.burn = 1.9; P.next = 11 + rnd() * 9; }
    }
    if (P.burn > 0 && P.mouthAt) {
      P.burn -= dt;
      const n = Math.round(260 * dt);
      for (let k = 0; k < n; k++) { const a = Math.atan2(P.dir[1], P.dir[0]) + (rnd() - 0.5) * 0.42, v = H * (0.5 + rnd() * 0.45), l = 0.5 + rnd() * 0.75; P.parts.push({ x: P.mouthAt[0], y: P.mouthAt[1], vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: l, max: l }); }
    }
    P.parts = P.parts.filter((q) => {
      q.life -= dt; if (q.life <= 0) return false;
      const e = Math.exp(-1.5 * dt); q.vx *= e; q.vy = q.vy * e - H * 0.1 * dt; q.x += q.vx * dt; q.y += q.vy * dt;
      const f = q.life / q.max;
      s.put(q.x / s.cw, q.y / s.ch, f > 0.7 ? "#" : f > 0.45 ? "*" : f > 0.2 ? "+" : ".", AS.pick(P.fire, f), Math.min(1, f * 1.6));
      return true;
    });
  }
})();
