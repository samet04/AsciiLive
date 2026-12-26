/* AsciiCells – macht aus einem kleinen Bild (2 x 4 Bildpunkte pro Zeichen) Zeichen: Für jede Zelle wird das Zeichen
 * gesucht, dessen Form am besten passt. Läuft ohne WebGL und kann einzelne Zellen erneuern.
 *
 *   const cells = AsciiCells(s);            // s aus AsciiLive.run mit colorMode "rgb"
 *   cells.px                                // RGBA, cells.W x cells.H, oben links beginnend
 *   cells.draw(); cells.drawCell(x, y);     // alles bzw. eine Zelle übertragen
 */
(function () {
  "use strict";
  const CH = " .`'\",:;-_~^=+*<>/\\|()[]{}icvlrxzsoeantujJLTYVXCOUAHKNZS0Q8&%B@#MW$";
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  let last = null; // Zeichenformen hängen nur von der Zellgröße ab

  function shapes(cw, ch) {
    const k = 4, c = document.createElement("canvas"); c.width = cw * k; c.height = ch * k;
    const g = c.getContext("2d", { willReadFrequently: true }), out = [];
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff"; g.font = (ch * k) / 1.18 + 'px "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace';
    let max = 0;
    for (const z of CH) {
      g.clearRect(0, 0, c.width, c.height); g.fillText(z, c.width / 2, c.height / 2);
      const d = g.getImageData(0, 0, c.width, c.height).data, v = new Float32Array(8), n = new Float32Array(8);
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const i = Math.min(3, (y * 4 / c.height) | 0) * 2 + (x * 2 >= c.width ? 1 : 0); v[i] += d[(y * c.width + x) * 4 + 3] / 255; n[i]++; }
      let m = 0; for (let i = 0; i < 8; i++) { v[i] /= n[i]; m += v[i] / 8; }
      max = Math.max(max, m); out.push({ code: z.charCodeAt(0), v, m });
    }
    for (const o of out) { for (let i = 0; i < 8; i++) o.v[i] /= max; o.m /= max; }
    return out;
  }

  window.AsciiCells = function (s, opt) {
    opt = opt || {};
    const C = s.cols, R = s.rows, W = C * 2, H = R * 4, id = s.cw + "x" + s.ch;
    if (!last || last.id !== id) last = { id, set: shapes(s.cw, s.ch), cache: new Uint8Array(1 << 24) };
    const { set, cache } = last, lv = new Float32Array(8), px = new Uint8ClampedArray(W * H * 4);
    const gamma = new Uint8Array(256 * 16), gain = 7.3 * (opt.gain || 1.06), pow = opt.gamma || 0.6;
    for (let q = 0; q < 16; q++) for (let i = 0; i < 256; i++) gamma[q * 256 + i] = AsciiLive.clamp(Math.floor(Math.pow(i / 255, pow) * gain + (q + 0.5) / 16 * 0.96), 0, 7);
    const match = (key) => {
      let m = 0; for (let i = 0; i < 8; i++) { lv[i] = ((key >> (i * 3)) & 7) / 7; m += lv[i] / 8; }
      let best = 0, bd = 1e9;
      for (let k = 1; k < set.length; k++) {
        const o = set[k]; let d = (o.m - m) * (o.m - m) * 10;
        for (let i = 0; i < 8; i++) { const e = o.v[i] - lv[i]; d += e * e; }
        if (d < bd) { bd = d; best = k; }
      }
      return best + 1;
    };
    const chars = s.chars, al = s.alpha, rgba = s.rgba, stride = W * 4;
    function drawCell(x, y) {
      const i = y * C + x, lut = BAYER[(y & 3) * 4 + (x & 3)] << 8;
      let r = 0, g = 0, b = 0, key = 0;
      for (let q = 0, sh = 0, o0 = y * 4 * stride + x * 8; q < 4; q++, o0 += stride) for (let k = 0, o = o0; k < 2; k++, o += 4, sh += 3) {
        const a = px[o], c = px[o + 1], d = px[o + 2], hi = a > c ? (a > d ? a : d) : c > d ? c : d;
        r += a; g += c; b += d; key |= gamma[lut | (hi * 2 + a * 0.3 + c * 0.59 + d * 0.11) / 3] << sh;
      }
      if (!key) { chars[i] = 32; al[i] = 0; return; }
      const c = set[(cache[key] || (cache[key] = match(key))) - 1].code;
      const m = Math.max(r, g, b) / 8, f = Math.min(255 / m, opt.boost || 1.35 + 60 / m) / 8, o = i * 4;
      chars[i] = c; al[i] = 1; rgba[o] = r * f; rgba[o + 1] = g * f; rgba[o + 2] = b * f; rgba[o + 3] = 255;
    }
    const now = new Uint32Array(px.buffer), old = new Uint32Array(W * H).fill(1);
    /** Ganzes Bild übertragen. Zellen, in denen sich nichts geändert hat, werden übersprungen; force: alle neu */
    function draw(force) {
      for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
        const a = y * 4 * W + x * 2, b = a + W, c = b + W, d = c + W;
        if (!force && now[a] === old[a] && now[a + 1] === old[a + 1] && now[b] === old[b] && now[b + 1] === old[b + 1] && now[c] === old[c] && now[c + 1] === old[c + 1] && now[d] === old[d] && now[d + 1] === old[d + 1]) continue;
        old[a] = now[a]; old[a + 1] = now[a + 1]; old[b] = now[b]; old[b + 1] = now[b + 1]; old[c] = now[c]; old[c + 1] = now[c + 1]; old[d] = now[d]; old[d + 1] = now[d + 1];
        drawCell(x, y);
      }
    }
    return { W, H, px, drawCell, draw, clear() { px.fill(0); old.fill(1); } };
  };
})();
