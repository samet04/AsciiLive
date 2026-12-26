/* AsciiSketch – Bilder, die vor den Augen entstehen.
 *
 * Jede Szene besteht aus gebogenen Flächen (Blütenblätter, Stiele, Blätter, Federn …). Sie werden einmal fertig berechnet
 * (mit Tiefe, Farbe und Licht); zu jedem Bildpunkt gehört außerdem der Zeitpunkt, zu dem ihn der Stift erreicht, und einer für
 * die Vorzeichnung. Beim Abspielen muss deshalb nur noch erneuert werden, was gerade gemalt wird – das kostet fast nichts.
 *
 *   AsciiSketch({ hold: 25, scene*(k) { k.patch({...}); yield; ... }, warp(k, t) {...}, over(k, t, plot) {...} });
 *
 * Maße: y läuft von 0 (oben) bis 100 (unten), x von -k.hw bis k.hw (Bildmitte = 0), größeres z liegt weiter vorn.
 */
(function () {
  "use strict";
  const AW = window.AsciiLive, clamp = AW.clamp, NEVER = 1e9;
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

  function kit(W, H, rnd, props, layers) {
    const N = W * H, U = H / 100;
    let FI = null, FT, FZ, FC, fn = 0; // Ebenen: jeder gemalte Punkt mit Zeit, Tiefe und Farbe
    const more = () => { const cap = FI ? FI.length * 2 : N * 2, g = (T, o) => { const a = new T(cap); if (o) a.set(o); return a; }; FI = g(Uint32Array, FI); FT = g(Float32Array, FT); FZ = g(Float32Array, FZ); FC = g(Uint32Array, FC); };
    const k = {
      W, H, U, hw: W / U / 2, rnd, props, mix, smooth, clamp, rgb: AW.hexToRgb, noise: AW.noise((rnd() * 1e6) | 0),
      z: new Float32Array(N).fill(-NEVER), T: new Float32Array(N).fill(NEVER), S: new Float32Array(N).fill(NEVER), col: new Uint8ClampedArray(N * 4), pencil: [150, 146, 138],
      time: 0, sketched: 0,
      /** Zeit für den nächsten Schritt belegen; next: Anteil, nach dem schon der folgende beginnt */
      at(dur, next) { const t = k.time; k.time += dur * (next == null ? 1 : next); return t; },
      pre(dur, next) { const t = k.sketched; k.sketched += dur * (next == null ? 1 : next); return t; },

      /**
       * Fläche P(u, v) → [x, y, z], u und v von 0 bis 1.
       * color(u, v, n) → [r, g, b] (n: Normale), time(u, v) → Zeitpunkt, sketch(u, v) → Zeitpunkt der Vorzeichnung oder nichts,
       * alpha(u, v): Fläche an dieser Stelle weglassen, wenn <= 0
       */
      patch(o) {
        const nu = o.nu || 12, nv = o.nv || 6, row = nv + 1, P = new Float32Array((nu + 1) * row * 3), cx = W / 2;
        for (let i = 0, q = 0; i <= nu; i++) for (let j = 0; j <= nv; j++, q += 3) { const p = o.P(i / nu, j / nv); P[q] = cx + p[0] * U; P[q + 1] = p[1] * U; P[q + 2] = (p[2] || 0) * U; }
        for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
          const a = (i * row + j) * 3, b = a + 3, c = a + row * 3, d = c + 3;
          tri(o, P, a, b, c, i / nu, j / nv, 0, 1 / nv, 1 / nu, 0);
          tri(o, P, d, c, b, (i + 1) / nu, (j + 1) / nv, 0, -1 / nv, -1 / nu, 0);
        }
      },
      /** Strich mit Breite w0 → w1 (oder w(u)) entlang von Punkten [x, y]; wächst von Anfang bis Ende */
      ribbon(pts, w0, w1, color, t0, dur, o) {
        o = o || {};
        const f = k.curve(pts), w = typeof w0 === "function" ? w0 : (u) => w0 + (w1 - w0) * u, z = o.z || 0, len = k.length(pts), col = typeof color === "function" ? color : () => color;
        const min = 0.55 / U; // nie dünner als ein Bildpunkt
        k.patch({ nu: o.nu || clamp(Math.ceil(len / 2.2), 3, 60), nv: o.nv || 2, alpha: o.alpha,
          P(u, v) { const p = f(u), q = f(Math.min(1, u + 0.01)), r = f(Math.max(0, u - 0.01)); let dx = q[0] - r[0], dy = q[1] - r[1]; const l = Math.hypot(dx, dy) || 1, e = Math.max(min, w(u)) * (v - 0.5); return [p[0] - dy / l * e, p[1] + dx / l * e, z + (o.round ? Math.sqrt(Math.max(0, 1 - (2 * v - 1) ** 2)) * w(u) * 0.5 : 0) + (o.rise || 0) * u]; },
          color: (u, v, n) => { const c = col(u, v, n); if (o.flat) return c; const s = 0.62 + 0.5 * Math.max(0, 1 - Math.abs(v - 0.38) * 1.9); return [c[0] * s, c[1] * s, c[2] * s]; },
          time: (u) => t0 + dur * u, sketch: o.sketch });
      },
      /** weiche Kurve durch Punkte (Catmull-Rom), u 0..1 */
      curve(pts) {
        const n = pts.length - 1;
        if (n === 1) return (u) => [pts[0][0] + (pts[1][0] - pts[0][0]) * u, pts[0][1] + (pts[1][1] - pts[0][1]) * u];
        return (u) => {
          const x = clamp(u, 0, 1) * n, i = Math.min(n - 1, x | 0), t = x - i, a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(n, i + 2)], t2 = t * t, t3 = t2 * t;
          const q = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
          return [q(0), q(1)];
        };
      },
      length(pts) { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return l; },
      /** ganze Bildfläche einfärben: color(x, y) → [r,g,b] oder null, time(x, y) → Zeitpunkt. Liegt hinter allem. */
      wash(color, time, z) {
        z = z == null ? -900 : z;
        for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { if (k.z[i] > z) continue; const X = (x + 0.5) / U - k.hw, Y = (y + 0.5) / U, c = color(X, Y); if (!c) continue; set(i, z, c, time(X, Y), NEVER); }
      },
      /** Laubblatt: a = Ansatz, b = Spitze, w = halbe Breite; mit Mittelrippe, Adern und gewölbter Fläche */
      leaf(a, b, w, o) {
        o = o || {};
        const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, bend = (o.bend || 0) * l, z = o.z || 0, c0 = o.color || [46, 120, 58], c1 = o.light || mix(c0, [190, 226, 120], 0.55);
        const t0 = o.t0 || 0, dur = o.dur || 1, teeth = o.teeth || 0, veins = o.veins == null ? 7 : o.veins, sk = o.s0;
        const shape = o.shape || ((u) => Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 0.85)), vein = (u, s) => Math.abs((((u * veins - s * 1.1) % 1) + 1) % 1 - 0.5) * 2;
        k.patch({ nu: o.nu || 16, nv: 8,
          P(u, v) { const s = v * 2 - 1, e = shape(u) * w * (1 + teeth * 0.16 * ((u * teeth * 4) % 1 - 0.5) * Math.abs(s)), m = bend * Math.sin(Math.PI * u); return [a[0] + dx * u + nx * (s * e + m), a[1] + dy * u + ny * (s * e + m), z + (1 - s * s) * 0.3 + (s < 0 ? 0.01 : 0)]; },
          color(u, v) { const s = Math.abs(v * 2 - 1), mid = smooth(0.13, 0.02, s), q = vein(u, s), ad = veins ? smooth(0.80, 0.97, q) * 0.55 : 0, side = v < 0.5 ? 0.92 : 0.62, sh = side * (0.72 + 0.28 * Math.sin(Math.PI * u)) * (1 - 0.25 * s); return mix([c0[0] * sh, c0[1] * sh, c0[2] * sh], c1, Math.max(mid * 0.8, ad, smooth(0.86, 1, s) * 0.45)); },
          time(u, v) { const s = Math.abs(v * 2 - 1); return t0 + dur * (s > 0.86 ? 0.35 * u : s < 0.1 ? 0.3 + 0.25 * u : 0.42 + 0.5 * u + 0.08 * s); },
          sketch: sk == null ? null : (u, v) => { const s = Math.abs(v * 2 - 1); return s > 0.88 ? sk + (o.sdur || 0.6) * (v < 0.5 ? u * 0.5 : 1 - u * 0.5) : s < 0.07 ? sk + (o.sdur || 0.6) * (0.4 + 0.4 * u) : NEVER; } });
      },
    };
    /** Punkte für die Wiedergabe: Bildpunkt, Zeit, Tiefe, Farbe. Ohne Ebenen zählt nur, was am Ende zu sehen ist. */
    k.points = (shift) => {
      if (layers) { for (let j = 0; j < fn; j++) FT[j] += shift; return { n: fn, FI, FT, FZ, FC }; }
      let c = 0; for (let i = 0; i < N; i++) if (k.T[i] < NEVER) c++;
      const I = new Uint32Array(c), T = new Float32Array(c), C = new Uint32Array(c), src = new Uint32Array(k.col.buffer); c = 0;
      for (let i = 0; i < N; i++) if (k.T[i] < NEVER) { I[c] = i; T[c] = k.T[i] + shift; C[c++] = src[i]; }
      return { n: c, FI: I, FT: T, FZ: null, FC: C };
    };
    const hidden = (i, z, t) => z <= k.z[i] && (!layers || t >= k.T[i]);
    function set(i, z, c, t, s) {
      if (layers) {
        if (!FI || fn >= FI.length) more();
        const q = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0); FI[fn] = i; FT[fn] = t; FZ[fn] = z; FC[fn++] = q(c[0]) | q(c[1]) << 8 | q(c[2]) << 16 | 0xff000000;
        if (z > k.z[i]) { k.z[i] = z; k.T[i] = t; } if (s != null && s < NEVER && s < k.S[i]) k.S[i] = s; return;
      }
      k.z[i] = z; const o = i * 4; k.col[o + 3] = 255; k.col[o] = c[0]; k.col[o + 1] = c[1]; k.col[o + 2] = c[2]; k.T[i] = t; k.S[i] = s == null ? NEVER : s; }
    const nrm = [0, 0, 1];
    function tri(o, P, a, b, c, u0, v0, ub, vb, uc, vc) {
      const ax = P[a], ay = P[a + 1], az = P[a + 2], bx = P[b] - ax, by = P[b + 1] - ay, bz = P[b + 2] - az, cx = P[c] - ax, cy = P[c + 1] - ay, cz = P[c + 2] - az, det = bx * cy - by * cx;
      if (Math.abs(det) < 1e-6) return;
      const x0 = Math.max(0, Math.ceil(Math.min(ax, ax + bx, ax + cx) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(ax, ax + bx, ax + cx) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(ay, ay + by, ay + cy) - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(ay, ay + by, ay + cy) - 0.5));
      if (x1 < x0 || y1 < y0) return;
      let nx = by * cz - bz * cy, ny = bz * cx - bx * cz, nz = det; const nl = Math.hypot(nx, ny, nz) || 1; nrm[0] = nx / nl; nrm[1] = ny / nl; nrm[2] = nz / nl; if (nrm[2] < 0) { nrm[0] = -nrm[0]; nrm[1] = -nrm[1]; nrm[2] = -nrm[2]; nrm.back = true; } else nrm.back = false;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5 - ax, py = y + 0.5 - ay, s = (px * cy - py * cx) / det, t = (bx * py - by * px) / det;
        if (s < -1e-4 || t < -1e-4 || s + t > 1.0001) continue;
        const i = y * W + x, z = (az + s * bz + t * cz) / U; if (z <= k.z[i] && !layers) continue;
        const u = clamp(u0 + s * ub + t * uc, 0, 1), v = clamp(v0 + s * vb + t * vc, 0, 1);
        if (o.alpha && o.alpha(u, v) <= 0) continue;
        const T = o.time(u, v); if (hidden(i, z, T)) continue;
        set(i, z, o.color(u, v, nrm), T, o.sketch ? o.sketch(u, v) : NEVER);
      }
    }
    return k;
  }

  window.AsciiSketch = function (def) {
    let cells, cur = null, next = null, seed = (Date.now() / 1000) | 0, small = false;
    const still = /[?&](still|preview)=1/.test(location.search);
    if (still) seed = def.seed || 7;

    /** Szene Stück für Stück berechnen, damit nichts ruckelt */
    function* prepare(s, sd) {
      const k = kit(cells.W, cells.H, AW.rng(sd), s.props, def.layers); k.seed = sd; k.preview = s.preview;
      yield* def.scene(k);
      const pre = k.sketched, n = k.W * k.H, pts = k.points(pre * 0.8); let end = 0;
      for (let i = 0; i < pts.n; i++) if (pts.FT[i] > end) end = pts.FT[i];
      yield;
      // nach Zeit ordnen (Fächer von 1/60 s)
      const order = (arr, n) => {
        const m = Math.ceil(end * 60) + 2, head = new Uint32Array(m + 1); let c = 0;
        for (let i = 0; i < n; i++) if (arr[i] < NEVER) { head[clamp((arr[i] * 60) | 0, 0, m - 1) + 1]++; c++; }
        for (let i = 0; i < m; i++) head[i + 1] += head[i];
        const at = head.slice(), out = new Uint32Array(c); for (let i = 0; i < n; i++) if (arr[i] < NEVER) out[at[clamp((arr[i] * 60) | 0, 0, m - 1)]++] = i;
        return { out, head, m };
      };
      k.byT = order(pts.FT, pts.n); yield; k.byS = order(k.S, n); yield; k.pts = pts; k.top = new Int32Array(n).fill(-1);
      k.end = end; k.vis = new Uint8ClampedArray(n * 4); k.iT = k.iS = 0; k.fresh = 0; k.gone = new Float32Array(cells.W / 2 * (cells.H / 4)); const r = AW.rng(sd + 9);
      for (let i = 0; i < k.gone.length; i++) { const x = i % (cells.W / 2) / (cells.W / 2); k.gone[i] = 0.62 * x + 0.38 * r(); }
      k.dirty = new Uint8Array(k.gone.length); k.t = 0; k.sparks = [];
      return k;
    }
    AsciiSketch.cur = () => cur;
    /** Clip-Aufnahme: von vorn beginnen und so schnell malen, dass das fertige Bild noch zu sehen ist */
    let hurry = 0; AW.fitClip = (sec) => { again = true; hurry = Math.max(1, (cur.end + 0.7) / (sec * 0.8)); }; let again = false;
    const finish = (g) => { let r; do r = g.next(); while (!r.done); return r.value; };

    function start(s) { cur = finish(prepare(s, seed)); next = null; cells.clear(); s.alpha.fill(0); }

    AW.run({
      colorMode: "rgb", stillAt: def.stillAt || 1e6, props: Object.assign({ fontSize: 9, fps: 30, glow: 0.35, pace: 1, hold: def.hold || 25 }, def.props),
      init(s) { cells = AsciiCells(s, def); small = s.preview; start(s); if (still) cur.t = cur.end * 0.45; },
      frame(s, simT, dt) {
        if (again) { again = false; start(s); }
        const k = cur, pace = hurry || clamp(+s.props.pace || 1, 0.1, 5) * (still ? 2.2 : 1);
        if (dt > 1e5) k.t = def.stillTime ? def.stillTime * k.end : k.end + 1; // Standbild der Galerie: fertiges Bild
        else k.t += k.t < k.end + 0.7 ? dt * pace : dt;
        const t = k.t, hold = clamp(+s.props.hold || 25, 2, 3600), out = t - k.end - hold, FADE = 4.5;
        const { W, H } = cells, C = W >> 1, vis = k.vis, dirty = k.dirty, { FI, FT, FZ, FC } = k.pts;
        const mark = (i) => { dirty[((i / W) >> 2) * C + ((i % W) >> 1)] = 1; };

        // Vorzeichnung
        const upto = (q, time) => q.head[clamp((time * 60) | 0, 0, q.m)];
        const nS = upto(k.byS, t), nT = upto(k.byT, t), P = k.pencil;
        for (let j = k.iS; j < nS; j++) { const i = k.byS.out[j]; if (k.top[i] >= 0) continue; const o = i * 4; vis[o] = P[0]; vis[o + 1] = P[1]; vis[o + 2] = P[2]; mark(i); }
        k.iS = Math.max(k.iS, nS);
        // Farbe: frische Stellen leuchten kurz nach
        const GLOW = 0.55 * Math.max(1, pace), from = Math.min(k.fresh, k.iT); let sx = 0, sy = 0, sn = 0;
        for (let j = from; j < nT; j++) {
          const f = k.byT.out[j], i = FI[f], was = k.top[i];
          if (j >= k.iT) { if (was >= 0 && FZ && FZ[was] > FZ[f]) continue; k.top[i] = f; } else if (was !== f) continue; // liegt schon etwas darüber
          const c = FC[f], R = c & 255, G = (c >> 8) & 255, B = (c >> 16) & 255, o = i * 4, a = clamp(1 - (t - FT[f]) / GLOW, 0, 1), g = a * a * 0.75;
          vis[o] = R + (255 - R) * g; vis[o + 1] = G + (236 - G) * g; vis[o + 2] = B + (190 - B) * g; mark(i);
          if (j >= k.iT) { sx += i % W; sy += (i / W) | 0; sn++; }
        }
        k.iT = Math.max(k.iT, nT); k.fresh = upto(k.byT, t - GLOW - 0.05);
        // Funken an der Stelle, an der gerade gemalt wird
        if (sn && !still && t < k.end && s.props.sparks !== false && k.sparks.length < 60) for (let q = 0; q < Math.min(2, sn); q++) { const i = FI[k.byT.out[nT - 1 - ((Math.random() * Math.min(sn, 400)) | 0)]]; k.sparks.push({ x: i % W, y: (i / W) | 0, vx: (Math.random() - 0.5) * 14, vy: -8 - Math.random() * 14, l: 0.5 + Math.random() * 0.7 }); }

        const full = def.warp || def.over, live = t > k.end;
        if (full && (live || def.always)) {
          const w = smooth(k.end, k.end + 3, t), px = cells.px;
          if (def.warp && w > 0) { // Bild leicht bewegen: jeder Bildpunkt holt sich seine Farbe von einer verschobenen Stelle
            const M = k.map || (k.map = new Int32Array(W * H)), src = k.vis32 || (k.vis32 = new Uint32Array(vis.buffer)), dst = new Uint32Array(px.buffer), n = W * H;
            def.warp(k, t - k.end, w, M); // M: Versatz in Bildpunkten (dx + dy * W)
            for (let i = 0; i < n; i++) { const q = i + M[i]; dst[i] = q >= 0 && q < n ? src[q] : 0; }
          } else px.set(vis);
          k.out = px; if (def.over && live) def.over(k, t - k.end, w, plot, dt);
          sparks(k, dt); cells.draw(out > 0);
        } else {
          sparks(k, dt, mark);
          const px = cells.px, list = [];
          for (let c = 0; c < dirty.length; c++) if (dirty[c]) {
            dirty[c] = 0; const cx = c % C, cy = (c / C) | 0;
            for (let y = cy * 4; y < cy * 4 + 4; y++) { const o = (y * W + cx * 2) * 4; for (let q = 0; q < 8; q++) px[o + q] = vis[o + q]; }
            list.push(c);
          }
          for (const p of k.sparks) plotPx(p.x | 0, p.y | 0, 255, 214, 130, Math.min(1, p.l * 2.5));
          for (const c of list) cells.drawCell(c % C, (c / C) | 0);
        }
        // Ausblenden: das Bild löst sich von links nach rechts in einzelne Zeichen auf
        if (out > 0) {
          const f = out / FADE * 1.15;
          if (!(full && live)) cells.draw(true);
          for (let i = 0; i < k.gone.length; i++) { const a = clamp((k.gone[i] - f) * 9 + 1, 0, 1); if (a < 1) { s.alpha[i] *= a; if (a > 0 && a < 0.8 && s.chars[i] !== 32) s.chars[i] = 33 + ((i * 7 + t * 24) | 0) % 90; } }
          if (!next) next = { gen: prepare(s, ++seed) };
          if (next.gen) { const until = performance.now() + (small ? 3 : 5); let r; do r = next.gen.next(); while (!r.done && performance.now() < until); if (r.done) next = { k: r.value }; }
          if (out > FADE) { cur = next.k || finish(next.gen); next = null; cells.clear(); s.alpha.fill(0); }
        }

        function plotPx(x, y, r, g, b, a) { if (x < 0 || y < 0 || x >= W || y >= H) return; const o = (y * W + x) * 4, px = cells.px; px[o] += (r - px[o]) * a; px[o + 1] += (g - px[o + 1]) * a; px[o + 2] += (b - px[o + 2]) * a; }
        /** Punkt in Szenenmaßen */
        function plot(x, y, c, a) { plotPx(Math.floor((x + k.hw) * k.U), Math.floor(y * k.U), c[0], c[1], c[2], a == null ? 1 : a); }
        function sparks(k, dt, mark) {
          for (let q = k.sparks.length - 1; q >= 0; q--) {
            const p = k.sparks[q]; if (mark) markAt(p, mark);
            p.l -= dt; p.x += p.vx * dt * k.U; p.y += p.vy * dt * k.U; p.vy += 26 * dt;
            if (p.l <= 0) k.sparks.splice(q, 1); else if (mark) markAt(p, mark); else plotPx(p.x | 0, p.y | 0, 255, 214, 130, Math.min(1, p.l * 2.5));
          }
        }
        function markAt(p, mark) { const x = p.x | 0, y = p.y | 0; if (x >= 0 && y >= 0 && x < W && y < H) mark(y * W + x); }
      },
    });
  };
  AsciiSketch.NEVER = NEVER;
})();
