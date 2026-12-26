/* AsciiPet – ein Haustier, das über jedem Wallpaper lebt. Es folgt der Maus, freut sich über Klicks und schläft nachts.
 * Die App hängt ?pet=<Art>-<Farbe> an, z. B. cat-orange oder fish-gold, dazu petFloor = Höhe der Taskleiste in Bildpunkten. */
(function () {
  "use strict";
  const PI = Math.PI, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
  const COATS = {
    "cat-orange": { a: "#e8913c", b: "#a34e12", c: "#ffe2bd", eye: "#8fe05a", nose: "#ff9aa2" }, "cat-grey": { a: "#8f97a8", b: "#525a6e", c: "#e4e8f0", eye: "#ffd24a", nose: "#f0a0aa" },
    "cat-white": { a: "#eef0f4", b: "#a2adc0", c: "#ffffff", eye: "#6cc4ff", nose: "#ff9fb0" }, "cat-black": { a: "#454a60", b: "#2a2d3c", c: "#7d849c", eye: "#ffe04a", nose: "#c07a86" },
    "fish-gold": { a: "#ff8a1c", b: "#d8480c", c: "#ffd87a", eye: "#101010" }, "fish-blue": { a: "#2c8cff", b: "#1a48c8", c: "#9fe8ff", eye: "#101010" },
  };

  window.AsciiPet = function (kind, opt) {
    const coat = COATS[kind] || COATS["cat-orange"], fish = kind.startsWith("fish"), saved = { i: [], c: [], f: [], a: [], rgb: [] };
    const canvas = document.createElement("canvas"), g = canvas.getContext("2d", { willReadFrequently: true });
    let box = null, pal = null, size = 0, p = null, T = Math.random() * 100;
    const night = () => { if (opt.night != null) return opt.night; const h = new Date().getHours(); return h >= 22 || h < 6; };
    const pets = {
      kind, get state() { return p; }, opt,
      reset() { box = null; pal = null; saved.i.length = 0; },
      restore(s) {
        const q = saved; for (let n = 0; n < q.i.length; n++) { const i = q.i[n]; s.chars[i] = q.c[n]; s.fg[i] = q.f[n]; s.alpha[i] = q.a[n]; if (s.rgba && q.rgb.length) { const o = i * 4, m = n * 3; s.rgba[o] = q.rgb[m]; s.rgba[o + 1] = q.rgb[m + 1]; s.rgba[o + 2] = q.rgb[m + 2]; } }
        q.i.length = q.c.length = q.f.length = q.a.length = q.rgb.length = 0;
      },
      draw(s, dt, rgb) {
        const W = s.cols * s.cw, H = s.rows * s.ch;
        if (!box) {
          size = clamp(H * (fish ? 0.115 : 0.155), 28, 240) * (opt.preview ? 1.35 : 1);
          const bw = Math.min(s.cols, Math.ceil(size * 2.7 / s.cw)), bh = Math.min(s.rows, Math.ceil(size * 2.1 / s.ch)), n = bw * bh;
          const fake = { cw: s.cw, ch: s.ch, cols: bw, rows: bh, chars: new Uint32Array(n), alpha: new Float32Array(n), rgba: new Uint8ClampedArray(n * 4) };
          box = { bw, bh, s: fake, cells: AsciiCells(fake, { gamma: 0.30, gain: 1.05, boost: 1.12 }) }; canvas.width = bw * 2; canvas.height = bh * 4;
          if (!p) p = { x: W * (0.25 + Math.random() * 0.5), y: fish ? H * 0.5 : 0, vx: 0, vy: 0, dir: 1, face: 1, mode: "sit", until: 3, idle: 0, walk: 0, bits: [], happy: 0, hop: 0, lookX: 0, lookY: 0 };
          p.x = clamp(p.x, 0, W); p.y = clamp(p.y, 0, H);
        }
        dt = Math.min(dt, 0.1); T += dt; (fish ? moveFish : moveCat)(s, dt, W, H - opt.floor);
        // Ausschnitt um das Tier, am Raster ausgerichtet
        const { bw, bh, cells } = box, cx = clamp(Math.round(p.x / s.cw - bw / 2), -bw, s.cols), top = fish ? p.y - size * 1.05 : p.y - size * 1.85, cy = Math.round(top / s.ch);
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height);
        g.setTransform(2 / s.cw * size, 0, 0, 4 / s.ch * size, (p.x - cx * s.cw) * 2 / s.cw, (p.y - cy * s.ch) * 4 / s.ch); // Einheit = Größe des Tiers, Ursprung = Tier
        g.lineJoin = g.lineCap = "round"; (fish ? drawFish : drawCat)(g);
        const d = g.getImageData(0, 0, canvas.width, canvas.height).data, px = cells.px, stride = bw * 8;
        for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; px[i] = d[i] * a; px[i + 1] = d[i + 1] * a; px[i + 2] = d[i + 2] * a; }
        for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
          const X = x + cx, Y = y + cy; if (X < 0 || Y < 0 || X >= s.cols || Y >= s.rows) continue;
          let cover = 0; for (let q = 0, o = y * 4 * stride + x * 8 + 3; q < 4; q++, o += stride) cover += d[o] + d[o + 4]; if (cover < 330) continue;
          cells.drawCell(x, y); const i = Y * s.cols + X, j = y * bw + x, o = j * 4, f = box.s; keep(s, i, rgb);
          s.chars[i] = f.chars[j] === 32 ? 46 : f.chars[j]; s.alpha[i] = f.chars[j] === 32 ? 0.35 : 1; color(s, i, f.rgba[o], f.rgba[o + 1], f.rgba[o + 2], rgb);
        }
        for (let n = p.bits.length - 1; n >= 0; n--) { // Herzen, Zzz, Luftblasen, Futter
          const b = p.bits[n]; b.l -= dt; b.x += (b.vx + (b.w || 0) * Math.sin(T * 3 + b.s)) * dt; b.y += b.vy * dt; if (b.l <= 0) { p.bits.splice(n, 1); continue; }
          const x = Math.round(b.x / s.cw), y = Math.round(b.y / s.ch); if (x < 0 || y < 0 || x >= s.cols || y >= s.rows) continue; const i = y * s.cols + x; keep(s, i, rgb); s.chars[i] = b.c; s.alpha[i] = Math.min(1, b.l * 1.6); color(s, i, b.rgb[0], b.rgb[1], b.rgb[2], rgb);
        }
      },
    };
    function keep(s, i, rgb) { const q = saved; q.i.unshift(i); q.c.unshift(s.chars[i]); q.f.unshift(s.fg[i]); q.a.unshift(s.alpha[i]); if (rgb) { const o = i * 4; q.rgb.unshift(s.rgba[o], s.rgba[o + 1], s.rgba[o + 2]); } }
    function color(s, i, r, g, b, rgb) {
      if (rgb) { const o = i * 4; s.rgba[o] = r; s.rgba[o + 1] = g; s.rgba[o + 2] = b; s.rgba[o + 3] = 255; return; }
      if (!pal) pal = new Map(); const q = (v) => Math.min(255, Math.round(v / 24) * 24), k = q(r) << 16 | q(g) << 8 | q(b); let c = pal.get(k); if (c === undefined) pal.set(k, c = s.color("#" + k.toString(16).padStart(6, "0"))); s.fg[i] = c;
    }
    const bit = (c, x, y, vx, vy, l, rgb, w) => { if (p.bits.length < 40) p.bits.push({ c: c.codePointAt(0), x, y, vx, vy, l, rgb, w: w || 0, s: Math.random() * 6 }); };
    const hearts = (n) => { for (let i = 0; i < n; i++) bit("♥", p.x + (Math.random() - 0.5) * size, p.y - size * (fish ? 0.4 : 0.9 + Math.random() * 0.4), (Math.random() - 0.5) * size * 0.3, -size * (0.35 + Math.random() * 0.3), 1.6 + Math.random(), [255, 92, 128], size * 0.12); };

    // ================================================================ Katze
    function moveCat(s, dt, W, floor) {
      const m = s.mouse, mx = m.px, my = m.py, near = m.inside && Math.hypot(mx - p.x, my - (floor - size * 0.6)), dark = night(); p.y = floor;
      const over = m.inside && Math.abs(mx - p.x) < size * 0.75 && my > floor - size * 1.35 && my < floor;
      p.happy = Math.max(0, p.happy - dt); p.idle = m.active ? 0 : p.idle + dt; p.until -= dt;
      const go = (mode, t) => { if (p.mode !== mode) p.t0 = T; p.mode = mode; p.until = t; };
      for (const c of m.clicks) if (over || Math.hypot(c.x * s.cw - p.x, c.y * s.ch - floor + size * 0.6) < size) { hearts(4); p.happy = 4; if (p.mode === "sleep") go("sit", 6); } else if (!dark) { p.goal = c.x * s.cw; go("run", 9); }
      if (over && p.happy <= 0 && Math.random() < dt * 0.9) { hearts(1); p.happy = 1.6; }
      if (p.mode === "sleep") {
        if (Math.random() < dt * 0.7) bit(Math.random() < 0.5 ? "z" : "Z", p.x + p.face * size * 0.5, p.y - size * 0.5, size * 0.12, -size * 0.22, 2.6, [170, 190, 255], size * 0.06);
        if ((!dark && m.active && near && near < size * 5) || (dark && over && Math.random() < dt * 0.6)) go("stretch", 1.6);
      } else if (p.mode === "stretch") { if (p.until < 0) go("sit", dark ? 5 : 3); }
      else if (dark && p.idle > 6 && p.until < 0) go("sleep", 1e9);
      else if (p.mode === "hop") { p.hop += dt * 2.1; p.x += p.vx * dt; if (p.hop >= 1) { p.hop = 0; go("sit", 1.5); } }
      else if (m.active && !(dark && near > size * 4)) { // der Maus nach
        const d = mx - p.x; p.goal = p.mode === "run" && p.until > 0 ? p.goal : mx;
        if (Math.abs(p.goal - p.x) > size * (p.mode === "sit" ? 1.5 : 0.75)) { if (p.mode !== "run") go(Math.abs(d) > size * 6 ? "run" : "walk", 2); }
        else if (p.mode === "walk" || p.mode === "run") go("sit", 1.2);
        else if (near < size * 1.7 && my < floor - size * 1.1 && Math.random() < dt * 0.55) { p.vx = clamp(d, -size, size) * 1.6; go("hop", 1); }
      } else if (p.until < 0) { // sich selbst beschäftigen
        const r = Math.random(); if (p.idle > 70 && r < 0.5) go("sleep", 1e9); else if (r < 0.4) { p.goal = W * (0.06 + 0.88 * Math.random()); go("walk", 30); } else if (r < 0.65) go("wash", 4 + Math.random() * 3); else go("sit", 4 + Math.random() * 6);
      }
      if (p.mode === "walk" || p.mode === "run") {
        const sp = size * (p.mode === "run" ? 3.4 : 1.15), d = p.goal - p.x; if (Math.abs(d) < size * 0.12) go("sit", 2 + Math.random() * 4); else { p.vx = lerp(p.vx, Math.sign(d) * sp, Math.min(1, dt * 5)); p.x += p.vx * dt; p.dir = Math.sign(d); p.walk += Math.abs(p.vx) * dt / size * 5.6; }
      } else if (p.mode !== "hop") p.vx *= Math.max(0, 1 - dt * 8);
      if (p.mode === "sit" && m.active) p.dir = mx < p.x - size * 0.2 ? -1 : mx > p.x + size * 0.2 ? 1 : p.dir;
      p.face = clamp(p.face + Math.sign(p.dir - p.face) * dt * 7, -1, 1); p.x = clamp(p.x, size * 0.6, W - size * 0.6);
      const tx = m.active ? clamp((mx - p.x) / size, -3, 3) * p.dir : Math.sin(T * 0.6) * 0.8, ty = m.active ? clamp((my - (floor - size)) / size, -4, 1) : Math.sin(T * 0.41) * 0.3;
      p.lookX = lerp(p.lookX, tx, Math.min(1, dt * 6)); p.lookY = lerp(p.lookY, ty, Math.min(1, dt * 6));
    }
    const oval = (g, x, y, rx, ry, c, rot) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, 7); g.fill(); };
    const limb = (g, w, c, ...q) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(q[0], q[1]); if (q.length === 4) g.lineTo(q[2], q[3]); else if (q.length === 6) g.quadraticCurveTo(q[2], q[3], q[4], q[5]); else g.bezierCurveTo(q[2], q[3], q[4], q[5], q[6], q[7]); g.stroke(); };
    function head(g, x, y, r, tilt, eyes) { // Kopf, blickt nach rechts vorn
      const { a, b, c, eye, nose } = coat; g.save(); g.translate(x, y); g.rotate(tilt); g.scale(r, r);
      for (const [q, k] of [[-0.58, b], [0.52, a]]) { g.fillStyle = k; g.beginPath(); g.moveTo(q - 0.42, -0.42); g.lineTo(q - 0.06 + q * 0.18, -1.42); g.lineTo(q + 0.42, -0.46); g.fill(); g.fillStyle = nose; g.beginPath(); g.moveTo(q - 0.20, -0.62); g.lineTo(q - 0.03 + q * 0.16, -1.12); g.lineTo(q + 0.20, -0.62); g.fill(); }
      oval(g, 0, 0, 1, 0.88, a); for (const q of [-0.3, 0, 0.3]) limb(g, 0.10, b, q, -0.82, q * 0.8, -0.5); oval(g, 0.12, 0.38, 0.50, 0.36, c);
      const lx = clamp(p.lookX, -1, 1) * 0.10, ly = clamp(p.lookY, -1, 1) * 0.10;
      for (const q of [-0.32, 0.50]) { if (eyes === "open") { oval(g, q, -0.08, 0.215, 0.25, eye); oval(g, q + lx, -0.08 + ly, 0.10 + 0.05 * Math.min(1, p.happy), 0.19, "#0a0a0c"); oval(g, q + lx + 0.05, -0.16 + ly, 0.05, 0.06, "#ffffff"); } else limb(g, 0.09, "#15151a", q - 0.17, -0.04, q, eyes === "happy" ? -0.22 : 0.10, q + 0.17, -0.04); }
      oval(g, 0.13, 0.22, 0.10, 0.075, nose); limb(g, 0.05, "#33292c", 0.13, 0.28, 0.02, 0.46, -0.08, 0.38); limb(g, 0.05, "#33292c", 0.13, 0.28, 0.24, 0.46, 0.34, 0.38);
      for (const e of [-1, 1]) for (const v of [0, 0.12]) limb(g, 0.035, "#f4f4f8", 0.12 + e * 0.45, 0.34 + v, 0.12 + e * 1.15, 0.24 + v * 2.2); g.restore();
    }
    function drawCat(g) {
      const { a, b, c } = coat, f = p.face || 0.01, m = p.mode, blink = (T % 4.3) < 0.13, eyes = p.happy > 0.3 ? "happy" : blink ? "closed" : "open", sw = Math.sin(T * 1.9);
      g.scale((Math.abs(f) < 0.15 ? 0.15 * Math.sign(f) : f), 1); // Ursprung: Boden unter der Katze, 1 = Schulterhöhe, blickt nach rechts
      if (m === "sleep") {
        const br = 1 + 0.035 * Math.sin(T * 1.6); limb(g, 0.15, b, -0.62, -0.12, -0.3, 0.02, 0.2, 0.0, 0.52, -0.07); oval(g, -0.08, -0.29, 0.70, 0.31 * br, a); for (let i = 0; i < 4; i++) limb(g, 0.055, b, -0.48 + i * 0.22, -0.56 * br + Math.abs(i - 1.3) * 0.04, -0.44 + i * 0.22, -0.36); oval(g, 0.12, -0.16, 0.42, 0.13, c); limb(g, 0.16, b, 0.10, -0.40, 0.30, -0.12); head(g, 0.56, -0.38, 0.29, 0.22, "closed"); limb(g, 0.14, c, 0.24, -0.07, 0.62, -0.06); return;
      }
      if (m === "sit" || m === "wash") {
        const q = m === "wash" ? Math.sin(T * 8) : 0; limb(g, 0.13, b, -0.42, -0.10, -0.82, -0.02, -0.98, -0.30 - sw * 0.10, -0.80 - sw * 0.10, -0.52); oval(g, -0.18, -0.34, 0.36, 0.36, a); g.fillStyle = a; g.beginPath(); g.moveTo(-0.50, -0.22); g.bezierCurveTo(-0.42, -0.80, -0.08, -1.02, 0.12, -0.96); g.bezierCurveTo(0.34, -0.80, 0.30, -0.30, 0.26, -0.04); g.lineTo(-0.30, -0.04); g.fill();
        for (let i = 0; i < 3; i++) limb(g, 0.055, b, -0.46 + i * 0.09, -0.40 - i * 0.17, -0.26 + i * 0.08, -0.36 - i * 0.17); oval(g, 0.16, -0.56, 0.13, 0.30, c, -0.12); oval(g, -0.20, -0.07, 0.25, 0.085, a); limb(g, 0.15, a, 0.08, -0.42, 0.10, -0.08); if (m === "wash") limb(g, 0.15, a, 0.22, -0.48, 0.44, -0.62 + q * 0.05, 0.36, -0.88 + q * 0.07); else { limb(g, 0.15, a, 0.22, -0.42, 0.24, -0.08); oval(g, 0.28, -0.06, 0.12, 0.07, c); } oval(g, 0.13, -0.06, 0.12, 0.07, c);
        head(g, 0.16 + p.lookX * 0.015, -1.13 + (m === "wash" ? 0.10 + q * 0.03 : 0), 0.33, m === "wash" ? 0.28 : clamp(p.lookY * 0.07, -0.25, 0.2), m === "wash" ? "closed" : eyes); return;
      }
      const run = m === "run", hop = m === "hop" ? Math.sin(p.hop * PI) : 0, st = m === "stretch" ? Math.sin(clamp((T - p.t0) / 1.6, 0, 1) * PI) : 0, w = p.walk, bob = Math.sin(w * 2) * (run ? 0.045 : 0.02); g.translate(0, -hop * 0.95 + bob); g.rotate(-hop * 0.35 * Math.cos(p.hop * PI) + st * 0.18);
      const leg = (x, ph, col) => { const s = hop ? (x > 0 ? 0.32 : -0.34) : Math.sin(w + ph) * (run ? 0.34 : 0.20), up = hop ? 0.14 : Math.max(0, Math.cos(w + ph)) * (run ? 0.15 : 0.09); limb(g, 0.145, col, x, -0.46, x + s * 0.35, -0.24 - up * 0.6, x + s + (x > 0 ? st * 0.28 : 0), -0.06 - up); };
      leg(-0.40, PI, b); leg(0.34, 0, b); limb(g, 0.12, b, -0.58, -0.62, -0.90, -0.70, -0.92 - sw * 0.05, -1.05, -0.74 + sw * 0.10, -1.20 + (run ? 0.42 : 0));
      oval(g, -0.02, -0.58, 0.64, 0.27, a, st * 0.12); oval(g, 0.02, -0.42, 0.44, 0.12, c); for (let i = 0; i < 5; i++) limb(g, 0.055, b, -0.48 + i * 0.19, -0.82 + Math.abs(i - 2) * 0.02, -0.46 + i * 0.19, -0.58); leg(-0.32, 0, a); leg(0.42, PI, a);
      head(g, 0.66 + st * 0.06, -0.86 + st * 0.28, 0.31, run ? 0.08 : clamp(p.lookY * 0.05, -0.2, 0.15), hop ? "open" : eyes);
    }

    // ================================================================ Goldfisch
    function moveFish(s, dt, W, H) {
      const m = s.mouse, dark = night(); p.happy = Math.max(0, p.happy - dt); p.until -= dt;
      for (const c of m.clicks) { const x = c.x * s.cw, y = c.y * s.ch; if (Math.hypot(x - p.x, y - p.y) < size * 0.9) { hearts(4); p.happy = 3; } else for (let i = 0; i < 4; i++) { bit("•", x + (Math.random() - 0.5) * size * 0.7, y + (Math.random() - 0.5) * size * 0.2, 0, size * (0.16 + Math.random() * 0.1), 14, [232, 168, 84], size * 0.08); p.bits[p.bits.length - 1].food = true; } }
      const food = p.bits.filter((b) => b.food).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; let gx, gy, sp = 1.0; p.sleep = dark && !food && !(m.active && Math.hypot(m.px - p.x, m.py - p.y) < size * 3);
      if (food) { gx = food.x; gy = food.y; sp = 2.6; if (Math.hypot(gx - p.x - p.dir * size * 0.4, gy - p.y) < size * 0.32) { food.l = 0; food.food = false; p.happy = 1; bit("o", p.x + p.dir * size * 0.5, p.y, 0, -size * 0.5, 1.6, [190, 230, 255], size * 0.1); } }
      else if (p.sleep) { gx = p.x + p.dir * size * 0.02; gy = H * 0.86 + Math.sin(T * 0.7) * size * 0.05; sp = 0.35; if (Math.random() < dt * 0.35) bit("z", p.x + p.dir * size * 0.4, p.y - size * 0.3, size * 0.08, -size * 0.2, 2.6, [170, 190, 255], size * 0.06); }
      else if (m.active) { const a = T * 0.9; gx = m.px + Math.cos(a) * size * 1.1; gy = m.py + Math.sin(a) * size * 0.6; sp = 1.9; }
      else { if (p.until < 0 || !p.gx) { p.gx = W * (0.08 + 0.84 * Math.random()); p.gy = H * (0.15 + 0.7 * Math.random()); p.until = 5 + Math.random() * 7; } gx = p.gx; gy = p.gy + Math.sin(T * 0.8) * size * 0.3; }
      const dx = gx - p.x, dy = gy - p.y, d = Math.hypot(dx, dy) || 1, v = size * sp * Math.min(1, d / (size * 0.8)); p.vx += (dx / d * v - p.vx) * Math.min(1, dt * 2.4); p.vy += (dy / d * v * 0.8 - p.vy) * Math.min(1, dt * 2.4); p.x = clamp(p.x + p.vx * dt, size * 0.6, W - size * 0.6); p.y = clamp(p.y + p.vy * dt, size * 0.5, H - size * 0.5);
      if (Math.abs(p.vx) > size * 0.08) p.dir = Math.sign(p.vx); p.face = clamp(p.face + Math.sign(p.dir - p.face) * dt * 4.5, -1, 1); p.walk += dt * (3 + Math.hypot(p.vx, p.vy) / size * 5); if (Math.random() < dt * 0.45) bit(Math.random() < 0.5 ? "o" : "°", p.x + p.dir * size * 0.55, p.y - size * 0.05, 0, -size * (0.35 + Math.random() * 0.3), 2 + Math.random() * 2, [170, 220, 255], size * 0.12);
    }
    function drawFish(g) {
      const { a, b, c, eye } = coat, f = p.face || 0.01, w = Math.sin(p.walk), k = 0.55 + 0.45 * Math.cos(p.walk); g.scale((Math.abs(f) < 0.18 ? 0.18 * Math.sign(f) : f), 1); g.rotate(clamp(p.vy / size * 0.35, -0.5, 0.5));
      const tail = (e, len) => { g.fillStyle = e > 0 ? c : a; g.beginPath(); g.moveTo(-0.36, 0); g.bezierCurveTo(-0.60, -0.10 + e * 0.12, -0.78 - 0.1 * k, e * 0.52 + w * 0.10, -0.92 * len, e * 0.44 + w * 0.16); g.bezierCurveTo(-0.80, e * 0.16 + w * 0.10, -0.62, 0.02, -0.36, 0.06); g.fill(); }; tail(-1, 1); tail(1, 0.94);
      g.fillStyle = c; g.beginPath(); g.moveTo(-0.22, -0.24); g.bezierCurveTo(-0.22, -0.60, 0.04, -0.62, 0.16, -0.30); g.fill(); g.beginPath(); g.moveTo(-0.12, 0.24); g.quadraticCurveTo(-0.26, 0.50 + w * 0.04, -0.30, 0.44); g.lineTo(0.04, 0.26); g.fill();
      oval(g, 0.05, 0, 0.47, 0.32, a); oval(g, 0.07, 0.13, 0.36, 0.17, c); g.fillStyle = a; oval(g, 0.05, -0.04, 0.43, 0.20, a); for (let i = 0; i < 3; i++) for (let j = -1; j <= 1; j++) limb(g, 0.028, b, -0.26 + i * 0.15 + (j & 1) * 0.07, j * 0.11 - 0.07, -0.20 + i * 0.15 + (j & 1) * 0.07, j * 0.11, -0.26 + i * 0.15 + (j & 1) * 0.07, j * 0.11 + 0.06);
      g.fillStyle = c; g.save(); g.translate(0.02, 0.08); g.rotate(0.5 + w * 0.45); g.beginPath(); g.ellipse(-0.13, 0.05, 0.17, 0.08, 0.2, 0, 7); g.fill(); g.restore();
      if (p.sleep) limb(g, 0.035, "#201410", 0.24, -0.06, 0.32, 0.01, 0.40, -0.06); else { oval(g, 0.32, -0.08, 0.105, 0.115, "#ffffff"); oval(g, 0.345, -0.08, 0.058, 0.07, eye); oval(g, 0.365, -0.105, 0.022, 0.025, "#ffffff"); } const o = p.happy > 0.2 ? 0.05 : 0.02 + 0.02 * Math.max(0, Math.sin(T * 2)); oval(g, 0.505, 0.055, 0.03, o, b);
    }
    return pets;
  };
})();
