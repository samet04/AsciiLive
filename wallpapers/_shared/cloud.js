/* AsciiCloud – Formen in echtem 3D aus einzelnen Zeichen (braucht rig.js mit loose: true): Blätter, Röhren, Punktwolken.
 *
 *   C = AsciiCloud(R, 14);                       // im init; 14 = Sichtweite
 *   C.cam([x, y, z], [zielX, zielY, zielZ], fov) // in jedem Bild, nach N.begin
 *   C.put(x, y, z, größe, drehung, zeichen, r, g, b, a)           // ein Zeichen, verdeckt andere
 *   C.sheet(nu, nv, (u, v, P) => …, (u, v, licht, seite, O) => …) // gewölbte Fläche; P = [x, y, z], O = [r, g, b, a, zeichen]
 *   C.tube([[x, y, z, radius], …], farbe)                         // Stängel, Stamm, Ast
 */
(function () {
  "use strict";
  const AW = window.AsciiLive, { sin, cos, hypot, min, max, atan2, abs, sqrt, tan } = Math;
  window.AsciiCloud = function (R, far) {
    const E = [0, 0, 0], F = [0, 0, 1], X = [1, 0, 0], Y = [0, 1, 0], W = R.W, id = (c) => (typeof c === "string" ? R.idx[c] : c); let k = 800, mid = 500;
    let sx = new Float32Array(4096), sy = new Float32Array(4096), sz = new Float32Array(4096), wx = new Float32Array(12288); const P = [0, 0, 0], O = [0, 0, 0, 1, 0];
    const C = {
      E, F, X, Y, light: [-0.45, 0.62, 0.64], get k() { return k; }, q: [0, 0, 0, 0],
      cam(eye, to, fov, y) {
        let ex = eye[0], ey = eye[1], ez = eye[2]; mid = y || 500; if (AW.depth) { const l = hypot(to[0] - ex, to[1] - ey, to[2] - ez), m = hypot(to[0] - ex, to[2] - ez) || 1, a = AW.tilt.x * l * 0.12; ex -= (to[2] - eye[2]) / m * a; ez += (to[0] - eye[0]) / m * a; ey -= AW.tilt.y * l * 0.06; }
        E[0] = ex; E[1] = ey; E[2] = ez; let x = to[0] - ex, yy = to[1] - ey, z = to[2] - ez, l = hypot(x, yy, z) || 1; F[0] = x / l; F[1] = yy / l; F[2] = z / l; l = hypot(F[0], F[2]) || 1; X[0] = -F[2] / l; X[1] = 0; X[2] = F[0] / l; Y[0] = X[1] * F[2] - X[2] * F[1]; Y[1] = X[2] * F[0] - X[0] * F[2]; Y[2] = X[0] * F[1] - X[1] * F[0]; if (Y[1] < 0) { for (let i = 0; i < 3; i++) Y[i] = -Y[i]; } k = 500 / tan(fov / 2);
      },
      /** Punkt → C.q = [x, y, Maßstab, Abstand]; false, wenn er hinter der Kamera liegt */
      at(x, y, z) { x -= E[0]; y -= E[1]; z -= E[2]; const d = x * F[0] + y * F[1] + z * F[2], q = C.q; if (d < 0.12) return false; const s = k / d; q[0] = W / 2 + (x * X[0] + y * X[1] + z * X[2]) * s; q[1] = mid - (x * Y[0] + y * Y[1] + z * Y[2]) * s; q[2] = s; q[3] = d; return true; },
      dep: (d) => 0.02 + 0.93 * min(1, d / far),
      put(x, y, z, size, rot, ch, r, g, b, a) { if (!C.at(x, y, z)) return; const q = C.q; if (q[0] < -30 || q[0] > W + 30 || q[1] < -30 || q[1] > 1030) return; const s = size * q[2]; if (s < 2.2) a *= s / 2.2; R.body(q[0], q[1], C.dep(q[3]), id(ch), max(5.5, min(46, s)) * R.small, rot, r, g, b, a); },
      /** Leuchtendes Zeichen, das vor allem liegt und nichts verdeckt */
      glow(x, y, z, size, rot, ch, r, g, b, a) { if (!C.at(x, y, z)) return; const q = C.q; if (q[0] < -200 || q[0] > W + 200 || q[1] < -200 || q[1] > 1200) return; R.glow(q[0], q[1], 0, id(ch), max(5, size * q[2]) * R.small, rot, r, g, b, a); },
      sheet(nu, nv, pos, col, size) {
        const n = nu * nv; if (n > sx.length) { sx = new Float32Array(n); sy = new Float32Array(n); sz = new Float32Array(n); wx = new Float32Array(n * 3); }
        for (let i = 0, m = 0; i < nu; i++) for (let j = 0; j < nv; j++, m++) { pos(i / (nu - 1), nv === 1 ? 0 : j / (nv - 1) * 2 - 1, P); wx[m * 3] = P[0]; wx[m * 3 + 1] = P[1]; wx[m * 3 + 2] = P[2]; if (C.at(P[0], P[1], P[2])) { sx[m] = C.q[0]; sy[m] = C.q[1]; sz[m] = C.q[3]; } else sz[m] = -1; }
        const L = C.light; for (let i = 0, m = 0; i < nu; i++) for (let j = 0; j < nv; j++, m++) {
          if (sz[m] < 0 || sx[m] < -20 || sx[m] > W + 20 || sy[m] < -20 || sy[m] > 1020) continue; const a = i ? m - nv : m, b = i < nu - 1 ? m + nv : m, c = j ? m - 1 : m, d = j < nv - 1 ? m + 1 : m;
          // Wo die Fläche schmal oder schräg zu sehen ist, lägen die Zeichen übereinander: dort Reihen und Spalten auslassen
          const s = size * k / sz[m], ux = sx[b] - sx[a], uy = sy[b] - sy[a], vx = sx[d] - sx[c], vy = sy[d] - sy[c], du = sqrt(ux * ux + uy * uy) / ((b - a) / nv || 1), dv = sqrt(vx * vx + vy * vy) / (d - c || 1), su = min(9, Math.ceil(0.62 * s / (du + 0.01))), sv = min(9, Math.ceil(0.58 * s / (dv + 0.01))), rim = j === 0 || j === nv - 1; if (i % su && i < nu - 1) continue; if (sv > 1 && !rim && ((j - (nv >> 1)) % sv || min(j, nv - 1 - j) < sv * 0.7)) continue;
          const ax = wx[b * 3] - wx[a * 3], ay = wx[b * 3 + 1] - wx[a * 3 + 1], az = wx[b * 3 + 2] - wx[a * 3 + 2], bx = wx[d * 3] - wx[c * 3], by = wx[d * 3 + 1] - wx[c * 3 + 1], bz = wx[d * 3 + 2] - wx[c * 3 + 2];
          let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l; const side = nx * (E[0] - wx[m * 3]) + ny * (E[1] - wx[m * 3 + 1]) + nz * (E[2] - wx[m * 3 + 2]) > 0 ? 1 : -1, lit = max(0, side * (nx * L[0] + ny * L[1] + nz * L[2]));
          O[3] = 1; O[5] = 0; col(i / (nu - 1), nv === 1 ? 0 : j / (nv - 1) * 2 - 1, lit, side, O); if (O[3] <= 0.01) continue; R.body(sx[m], sy[m], C.dep(sz[m]), id(O[4]), max(6, min(40, s)) * R.small, atan2(uy, ux) + O[5], O[0], O[1], O[2], O[3]);
        }
      },
      /** Röhre auf dem Bildschirm: gleichmäßig dichte Zeichen quer und längs; col(u, v, O) mit v = -1…1 quer */
      tube(pts, col, step) {
        step = step || 8; let run = 0; for (let i = 1; i < pts.length; i++) { const p = pts[i - 1], q = pts[i]; if (!C.at(p[0], p[1], p[2])) continue; const x0 = C.q[0], y0 = C.q[1], r0 = p[3] * C.q[2], z0 = C.q[3]; if (!C.at(q[0], q[1], q[2])) continue; const x1 = C.q[0], y1 = C.q[1], r1 = q[3] * C.q[2], z1 = C.q[3], l = hypot(x1 - x0, y1 - y0) || 1, n = max(1, Math.round(l / step)), rot = atan2(y1 - y0, x1 - x0), nx = -(y1 - y0) / l, ny = (x1 - x0) / l, m = max(1, Math.round((r0 + r1) / step));
          for (let j = 0; j < n; j++) { const f = j / n, r = r0 + (r1 - r0) * f, x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f, d = z0 + (z1 - z0) * f; for (let h = 0; h < m; h++) { const v = m === 1 ? 0 : (h + 0.5) / m * 2 - 1; O[3] = 1; O[5] = 0; col((i - 1 + f) / (pts.length - 1), v * (nx * -0.6 + ny * -0.8 > 0 ? 1 : -1), O, run + j); if (O[3] > 0.01) R.body(x + nx * v * r, y + ny * v * r, C.dep(d - sqrt(max(0, 1 - v * v)) * r / k * d), id(O[4]), step * 1.42 * R.small, rot + O[5], O[0], O[1], O[2], O[3]); } } run += n; }
      },
    };
    return C;
  };
})();
