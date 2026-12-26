/* AsciiClip – nimmt ein Wallpaper als MP4 oder GIF auf. Läuft in der Seite des Wallpapers (?clip=1), gesteuert von der Galerie:
 *   {asciilive:"clipStart", format:"mp4"|"gif", seconds, fps}  →  {asciilive:"clip", state:"progress"|"done"|"error", …}
 * Jedes Bild wird einzeln berechnet, der Clip ist deshalb flüssig, auch wenn das Aufnehmen länger dauert.
 * Unten rechts steht immer das Logo ascii//live. */
(function () {
  "use strict";
  const AW = window.AsciiLive, post = (m, t) => parent.postMessage(Object.assign({ asciilive: "clip" }, m), "*", t || []);
  let stop = false, busy = false;

  function logo(g, W, H) {
    const s = Math.max(15, Math.round(Math.min(W, H) * 0.034)), font = s + 'px "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', parts = [["ascii", "#ffffff"], ["//", "#e9be43"], ["live", "#ffffff"]];
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.filter = "none"; g.font = "bold " + font; g.textBaseline = "middle"; g.textAlign = "left";
    const w = parts.reduce((a, p) => a + g.measureText(p[0]).width, 0), px = s * 0.62, h = s * 1.75, m = Math.round(s * 0.9); let x = W - m - w - px * 2, y = H - m - h;
    g.fillStyle = "rgba(10,10,12,0.62)"; g.beginPath(); g.roundRect(x, y, w + px * 2, h, h / 2); g.fill(); x += px; for (const [t, c] of parts) { g.fillStyle = c; g.fillText(t, x, y + h / 2 + s * 0.04); x += g.measureText(t).width; }
    g.restore();
  }

  // ================================================================== MP4 (H.264, ohne Ton)
  function mp4(track) {
    const enc = new TextEncoder(), u32 = (v) => [v >>> 24 & 255, v >>> 16 & 255, v >>> 8 & 255, v & 255], u16 = (v) => [v >> 8 & 255, v & 255], str = (s) => [...enc.encode(s)];
    const box = (type, ...parts) => { let n = 8; for (const p of parts) n += p.length; const o = new Uint8Array(n); o.set(u32(n)); o.set(str(type), 4); let at = 8; for (const p of parts) { o.set(p, at); at += p.length; } return o; }, full = (type, v, f, ...p) => box(type, [v, f >> 16 & 255, f >> 8 & 255, f & 255], ...p), list = (a) => { const o = new Uint8Array(a.length * 4), d = new DataView(o.buffer); a.forEach((v, i) => d.setUint32(i * 4, v)); return o; };
    const { W, H, samples, avcC } = track, TS = 90000, durs = samples.map((s, i) => Math.max(1, Math.round(((i + 1 < samples.length ? samples[i + 1].t : s.t + (s.d || 33333)) - s.t) * TS / 1e6))), total = durs.reduce((a, b) => a + b, 0), matrix = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].flatMap(u32);
    const stts = []; for (const d of durs) { const l = stts[stts.length - 1]; if (l && l[1] === d) l[0]++; else stts.push([1, d]); }
    const size = samples.reduce((a, s) => a + s.data.length, 0), ftyp = box("ftyp", str("isom"), u32(512), str("isomiso2avc1mp41"));
    const moov = (off) => box("moov", full("mvhd", 0, 0, u32(0), u32(0), u32(TS), u32(total), u32(0x10000), u16(0x100), new Uint8Array(10), matrix, new Uint8Array(24), u32(2)),
      box("trak", full("tkhd", 0, 3, u32(0), u32(0), u32(1), u32(0), u32(total), new Uint8Array(16), matrix, u32(W * 65536), u32(H * 65536)),
        box("mdia", full("mdhd", 0, 0, u32(0), u32(0), u32(TS), u32(total), u16(0x55c4), u16(0)), full("hdlr", 0, 0, u32(0), str("vide"), new Uint8Array(12), str("AsciiLive\0")),
          box("minf", full("vmhd", 0, 1, new Uint8Array(8)), box("dinf", full("dref", 0, 0, u32(1), full("url ", 0, 1))),
            box("stbl", full("stsd", 0, 0, u32(1), box("avc1", new Uint8Array(6), u16(1), new Uint8Array(16), u16(W), u16(H), u32(0x480000), u32(0x480000), u32(0), u16(1), new Uint8Array(32), u16(24), u16(0xffff), box("avcC", avcC), box("colr", str("nclx"), u16(1), u16(1), u16(1), [0]))),
              full("stts", 0, 0, u32(stts.length), list(stts.flat())), full("stss", 0, 0, u32(samples.filter((s) => s.key).length), list(samples.map((s, i) => (s.key ? i + 1 : 0)).filter(Boolean))), full("stsc", 0, 0, u32(1), list([1, samples.length, 1])),
              full("stsz", 0, 0, u32(0), u32(samples.length), list(samples.map((s) => s.data.length))), full("stco", 0, 0, u32(1), u32(off)))))));
    const head = moov(0).length, out = new Uint8Array(ftyp.length + head + 8 + size); let at = 0; for (const b of [ftyp, moov(ftyp.length + head + 8)]) { out.set(b, at); at += b.length; } out.set(u32(size + 8), at); out.set(str("mdat"), at + 4); at += 8; for (const s of samples) { out.set(s.data, at); at += s.data.length; } return out;
  }
  async function videoWriter(W, H, fps) {
    if (!window.VideoEncoder) throw new Error("WebCodecs");
    let cfg = null; for (const codec of ["avc1.640028", "avc1.4d0028", "avc1.42e028", "avc1.42001f"]) { const c = { codec, width: W, height: H, bitrate: 14e6, framerate: fps, latencyMode: "quality", avc: { format: "avc" } }; try { if ((await VideoEncoder.isConfigSupported(c)).supported) { cfg = c; break; } } catch (e) { /* nächstes Profil */ } }
    if (!cfg) throw new Error("H.264"); const samples = []; let avcC = null, fail = null;
    const e = new VideoEncoder({ output(c, meta) { if (meta && meta.decoderConfig && meta.decoderConfig.description) { const d = meta.decoderConfig.description; avcC = new Uint8Array(d.buffer ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d.slice(0)); } const data = new Uint8Array(c.byteLength); c.copyTo(data); samples.push({ data, t: c.timestamp, d: c.duration, key: c.type === "key" }); }, error(x) { fail = x; } }); e.configure(cfg);
    return { ext: "mp4", async add(canvas, i, us) { if (fail) throw fail; const f = new VideoFrame(canvas, { timestamp: us, duration: Math.round(1e6 / fps) }); e.encode(f, { keyFrame: i % (fps * 2) === 0 }); f.close(); while (e.encodeQueueSize > 4) await new Promise((r) => setTimeout(r, 4)); }, async end() { await e.flush(); if (fail) throw fail; e.close(); samples.sort((a, b) => a.t - b.t); return mp4({ W, H, samples, avcC }); } };
  }

  // ================================================================== GIF (eigene Farbtabelle, nur veränderte Bildpunkte)
  function gifWriter(W, H, fps) {
    const out = []; let n = 0; const w8 = (...a) => { for (const v of a) out.push(v & 255); }, w16 = (v) => out.push(v & 255, v >> 8 & 255); let pal = null, lut = null, prev = null; const parts = [], c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d", { willReadFrequently: true }), pre = [];
    const flush = () => { parts.push(Uint8Array.from(out)); out.length = 0; };
    function palette(frames) { // Mittelschnitt über Farbwürfel mit 5 Bit pro Kanal
      const cnt = new Uint32Array(32768); for (const d of frames) for (let i = 0; i < d.length; i += 4) cnt[(d[i] >> 3) << 10 | (d[i + 1] >> 3) << 5 | d[i + 2] >> 3]++;
      const cols = []; for (let i = 0; i < 32768; i++) if (cnt[i]) cols.push([i >> 10, i >> 5 & 31, i & 31, Math.pow(cnt[i], 0.6)]);
      const info = (b) => { const lo = [31, 31, 31], hi = [0, 0, 0]; let w = 0; for (const q of b) { for (let k = 0; k < 3; k++) { if (q[k] < lo[k]) lo[k] = q[k]; if (q[k] > hi[k]) hi[k] = q[k]; } w += q[3]; } const r = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]], ax = r.indexOf(Math.max(...r)); return { b, ax, s: r[ax] * Math.sqrt(w), w }; };
      const boxes = [info(cols)]; while (boxes.length < 255) { boxes.sort((a, b) => b.s - a.s); const q = boxes[0]; if (q.b.length < 2 || !q.s) break; q.b.sort((a, b) => a[q.ax] - b[q.ax]); let a = 0, i = 0; while (i < q.b.length - 1 && a < q.w / 2) a += q.b[i++][3]; i = Math.max(1, i); boxes.splice(0, 1, info(q.b.slice(0, i)), info(q.b.slice(i))); }
      pal = boxes.map(({ b, w }) => [0, 1, 2].map((k) => Math.round(b.reduce((a, q) => a + q[k] * q[3], 0) / w * 255 / 31))); while (pal.length < 255) pal.push([0, 0, 0]); pal.push([0, 0, 0]); lut = new Int16Array(32768).fill(-1);
    }
    const near = (k) => { const r = (k >> 10) * 8.226, gg = (k >> 5 & 31) * 8.226, b = (k & 31) * 8.226; let best = 0, bd = 1e9; for (let i = 0; i < 255; i++) { const p = pal[i], d = (p[0] - r) ** 2 * 0.3 + (p[1] - gg) ** 2 * 0.59 + (p[2] - b) ** 2 * 0.11; if (d < bd) { bd = d; best = i; } } return (lut[k] = best); };
    function lzw(ix) {
      const MIN = 8, bytes = []; let bits = 0, nb = 0, size = MIN + 1, next = 258; const put = (v) => { bits |= v << nb; nb += size; while (nb >= 8) { bytes.push(bits & 255); bits >>>= 8; nb -= 8; } }; const tab = new Map(); put(256); let cur = ix[0];
      for (let i = 1; i < ix.length; i++) { const k = cur << 8 | ix[i], f = tab.get(k); if (f !== undefined) { cur = f; continue; } put(cur); if (next < 4096) { tab.set(k, next++); if (next > 1 << size && size < 12) size++; } else { put(256); tab.clear(); size = MIN + 1; next = 258; } cur = ix[i]; } put(cur); put(257); if (nb) bytes.push(bits & 255); return bytes;
    }
    function frame(d) {
      const ix = new Uint8Array(W * H); for (let i = 0, o = 0; i < ix.length; i++, o += 4) { const k = (d[o] >> 3) << 10 | (d[o + 1] >> 3) << 5 | d[o + 2] >> 3; ix[i] = lut[k] < 0 ? near(k) : lut[k]; } const send = prev ? ix.map((v, i) => (v === prev[i] ? 255 : v)) : ix; prev = ix;
      const delay = Math.round((n + 1) * 100 / fps) - Math.round(n * 100 / fps); n++; w8(0x21, 0xf9, 4, 0x05); w16(delay); w8(255, 0, 0x2c); w16(0); w16(0); w16(W); w16(H); w8(0, 8); const b = lzw(send); for (let i = 0; i < b.length; i += 255) { const m = Math.min(255, b.length - i); w8(m); for (let j = 0; j < m; j++) out.push(b[i + j]); } w8(0); flush();
    }
    const head = () => { palette(pre.filter((_, i) => i % 3 === 0)); for (const ch of "GIF89a") w8(ch.charCodeAt(0)); w16(W); w16(H); w8(0xf7, 0, 0); for (const p of pal) w8(...p); w8(0x21, 0xff, 11); for (const ch of "NETSCAPE2.0") w8(ch.charCodeAt(0)); w8(3, 1, 0, 0, 0); flush(); for (const d of pre) frame(d); pre.length = 0; };
    return { ext: "gif", async add(canvas) { g.imageSmoothingQuality = "high"; g.drawImage(canvas, 0, 0, W, H); logo(g, W, H); const d = g.getImageData(0, 0, W, H).data; if (pal) frame(d); else { pre.push(d); if (pre.length >= 24) head(); } }, async end() { if (!pal) head(); w8(0x3b); flush(); const all = new Uint8Array(parts.reduce((a, p) => a + p.length, 0)); let at = 0; for (const p of parts) { all.set(p, at); at += p.length; } return all; } };
  }

  // ================================================================== Aufnahme
  async function record(o) {
    if (busy) return; busy = true; stop = false; const was = AW.paused; AW.setPaused(!AW.realtime);
    try {
      const { main } = AW._surface(), W = main.width & ~1, H = main.height & ~1, gif = o.format === "gif", fps = gif ? 15 : 30, n = Math.round(Math.max(1, Math.min(60, +o.seconds || 10)) * fps), k = gif ? Math.min(1, 720 / Math.max(W, H)) : 1;
      const writer = gif ? gifWriter(Math.round(W * k / 2) * 2, Math.round(H * k / 2) * 2, fps) : await videoWriter(W, H, fps), c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d", { alpha: false }); if (AW.fitClip) AW.fitClip(n / fps); const t0 = performance.now(); let last = 0;
      for (let i = 0; i < n; i++) {
        if (stop) throw new Error("cancel"); let us = Math.round(i * 1e6 / fps);
        if (AW.realtime) { // Video-Wallpaper laufen in Echtzeit mit
          const due = i * 1000 / fps, now = performance.now() - t0; if (now < due) await new Promise((r) => setTimeout(r, due - now)); us = Math.round((performance.now() - t0) * 1000); if (us <= last) us = last + 1; if (us > n * 1e6 / fps) break; AW._step(1, 0.0005); last = us;
        } else AW._step(1, 1 / fps);
        const { main, glow, amount, blur } = AW._surface(); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.filter = "none"; g.drawImage(main, 0, 0);
        if (glow && amount > 0.01) { g.globalCompositeOperation = "screen"; g.globalAlpha = Math.min(1, amount); g.filter = "blur(" + blur + "px) brightness(1.5)"; g.drawImage(glow, 0, 0, W, H); g.filter = "none"; g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; }
        if (!gif) logo(g, W, H); await writer.add(c, i, us); if (i % 3 === 0) { post({ state: "progress", p: i / n }); await new Promise((r) => setTimeout(r, 0)); }
      }
      const data = await writer.end(); post({ state: "done", ext: writer.ext, data: data.buffer }, [data.buffer]);
    } catch (e) { post({ state: e.message === "cancel" ? "cancel" : "error", text: e.message }); }
    busy = false; AW.setPaused(was);
  }
  window.addEventListener("message", (e) => { const d = e.data; if (!d) return; if (d.asciilive === "clipStart") record(d); if (d.asciilive === "clipStop") stop = true; });

  // Das Logo ist schon in der Vorschau zu sehen
  const show = document.createElement("canvas"); show.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9"; document.body.appendChild(show); const paint = () => { const r = window.devicePixelRatio || 1; show.width = innerWidth * r; show.height = innerHeight * r; logo(show.getContext("2d"), show.width, show.height); }; paint(); window.addEventListener("resize", paint);
  post({ state: "ready" });
})();
