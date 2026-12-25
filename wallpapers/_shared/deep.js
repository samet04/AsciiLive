/* AsciiDeep – echtes 3D für aufwendige Wallpaper.
 * Die Szene wird per WebGL2 in ein unsichtbares Bild gerendert (2 x 4 Bildpunkte pro Zeichen). Für jede Zelle wird
 * das Zeichen gesucht, dessen Form am besten passt, dadurch bleiben Kanten von Blättern oder Bergen erkennbar.
 *
 *   AsciiLive.run({ colorMode: "rgb", props: {...},
 *     init(s) { D = AsciiDeep(s, { background: [0,0,0] }); },
 *     frame(s, t) { if (!D.begin()) return; ... D.gl zeichnen ...; D.end(s); } });
 */
(function () {
  "use strict";
  const SX = 2, SY = 4, CH = " .`'\",:;-_~^=+*<>/\\|()[]{}icvlrxzsoeantujJLTYVXCOUAHKNZS0Q8&%B@#MW$";
  let shared = null; // ein Kontext, auch wenn sich die Fenstergröße ändert

  function context() {
    if (shared) return shared;
    const c = document.createElement("canvas"); c.width = c.height = 4;
    const gl = c.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance" });
    if (!gl) return null;
    c.addEventListener("webglcontextlost", (e) => { e.preventDefault(); if (!shared.parked) setTimeout(() => location.reload(), 2500); });
    shared = { gl, progs: new Map(), parked: false };
    if (/[?&]still=1/.test(location.search)) parking(c, gl);
    return shared;
  }

  /** Kacheln der Galerie: Browser erlauben nur etwa 16 WebGL-Flächen. Standbilder geben ihre zurück und holen sie beim Abspielen wieder. */
  function parking(c, gl) {
    const AW = window.AsciiLive, ext = gl.getExtension("WEBGL_lose_context"), set = AW.setPaused; if (!ext) return;
    const park = () => { if (shared.parked || !AW.paused || !shared.drawn) return; shared.parked = true; ext.loseContext(); };
    c.addEventListener("webglcontextrestored", () => { shared.progs.clear(); shared.free = null; shared.parked = false; shared.drawn = false; window.dispatchEvent(new Event("resize")); });
    AW.setPaused = (p) => { set(p); if (!p && shared.parked) setTimeout(() => ext.restoreContext(), 0); };
    window.addEventListener("resize", (e) => { if (shared.parked) e.stopImmediatePropagation(); }); // ohne Fläche nichts neu aufbauen
    setInterval(() => { park(); if (shared.parked && !AW.paused) ext.restoreContext(); }, 700);
  }

  /** Form jedes Zeichens als Deckung in 2 x 4 Feldern messen */
  function shapes(cw, ch) {
    const k = 4, c = document.createElement("canvas"); c.width = cw * k; c.height = ch * k;
    const g = c.getContext("2d", { willReadFrequently: true }), out = [];
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff"; g.font = (ch * k) / 1.18 + 'px "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace';
    let max = 0;
    for (const z of CH) {
      g.clearRect(0, 0, c.width, c.height); g.fillText(z, c.width / 2, c.height / 2);
      const d = g.getImageData(0, 0, c.width, c.height).data, v = new Float32Array(8), n = new Float32Array(8);
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const i = Math.min(3, (y * SY / c.height) | 0) * 2 + (x * 2 >= c.width ? 1 : 0); v[i] += d[(y * c.width + x) * 4 + 3] / 255; n[i]++; }
      let m = 0; for (let i = 0; i < 8; i++) { v[i] /= n[i]; m += v[i] / 8; }
      max = Math.max(max, m); out.push({ code: z.charCodeAt(0), v, m });
    }
    for (const o of out) { for (let i = 0; i < 8; i++) o.v[i] /= max; o.m /= max; }
    return out;
  }

  window.AsciiDeep = function (s, opt) {
    opt = opt || {};
    const ctx = context();
    if (!ctx) return { ok: false, begin() { s.clear(); s.text(2, 1, "3D: WebGL2 is not available", s.color("#ffffff"), 1); return false; }, end() {} };
    const gl = ctx.gl, W = s.cols * SX, H = s.rows * SY, C = s.cols, R = s.rows;
    if (ctx.free) ctx.free();
    const fb = gl.createFramebuffer(), tex = gl.createTexture(), depth = gl.createRenderbuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W, H);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    // zwei Lesepuffer im Wechsel: Das Bild vom letzten Frame ist schon fertig, die CPU muss nicht auf die GPU warten
    const pbo = [gl.createBuffer(), gl.createBuffer()];
    for (const b of pbo) { gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, W * H * 4, gl.STREAM_READ); }
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    const trash = []; ctx.free = () => { trash.forEach((f) => f()); gl.deleteFramebuffer(fb); gl.deleteTexture(tex); gl.deleteRenderbuffer(depth); pbo.forEach((b) => gl.deleteBuffer(b)); };

    const px = new Uint8Array(W * H * 4), set = shapes(s.cw, s.ch), cache = new Uint8Array(1 << 24), lv = new Float32Array(8);
    let n = 0;
    // 16 leicht versetzte Helligkeitskurven: jede Zelle nimmt eine davon, so entstehen weiche Verläufe statt Stufen
    const gamma = new Uint8Array(256 * 16), pick = new Uint8Array(C * R);
    for (let q = 0; q < 16; q++) for (let i = 0; i < 256; i++) gamma[q * 256 + i] = AsciiLive.clamp(Math.floor(Math.pow(i / 255, opt.gamma || 0.8) * 7.3 * (opt.gain || 1) + (q + 0.5) / 16 * 0.96 - (opt.cut || 0)), 0, 7);
    for (let i = 0; i < pick.length; i++) pick[i] = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][(((i / C) | 0) & 3) * 4 + (i % C & 3)];
    const match = (key) => {
      let m = 0; for (let i = 0; i < 8; i++) { lv[i] = ((key >> (i * 3)) & 7) / 7; m += lv[i] / 8; }
      let best = 0, bd = 1e9;
      for (let k = 0; k < set.length; k++) {
        const o = set[k]; let d = (o.m - m) * (o.m - m) * 10;
        for (let i = 0; i < 8; i++) { const e = o.v[i] - lv[i]; d += e * e; }
        if (d < bd) { bd = d; best = k; }
      }
      return best + 1;
    };

    const D = {
      get ok() { return !(ctx.parked || gl.isContextLost()); }, gl, W, H, aspect: (C * s.cw) / (R * s.ch),
      program(vs, fs) {
        const key = vs + "\0" + fs; if (ctx.progs.has(key)) return ctx.progs.get(key);
        const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, "#version 300 es\nprecision highp float;\n" + src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
        const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
        const u = {}, types = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i), nm = a.name.replace("[0]", ""); u[nm] = gl.getUniformLocation(p, a.name); types[nm] = a.type; }
        const o = {
          p, use() { gl.useProgram(p); return o; },
          set(vals) {
            for (const k in vals) { const l = u[k], v = vals[k]; if (!l) continue;
              switch (types[k]) { case gl.FLOAT: typeof v === "number" ? gl.uniform1f(l, v) : gl.uniform1fv(l, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(l, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(l, false, v); break; default: gl.uniform1i(l, v); } }
            return o;
          },
        };
        ctx.progs.set(key, o); return o;
      },
      /** attrs: { ort: [Daten, Größe, pro Instanz?] }, index optional */
      mesh(attrs, index) {
        const vao = gl.createVertexArray(), bufs = [], buf = () => { const b = gl.createBuffer(); bufs.push(b); return b; }; trash.push(() => { bufs.forEach((b) => gl.deleteBuffer(b)); gl.deleteVertexArray(vao); }); gl.bindVertexArray(vao); let count = 0, inst = 0;
        for (const k in attrs) { const [d, size, per] = attrs[k]; gl.bindBuffer(gl.ARRAY_BUFFER, buf()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); gl.enableVertexAttribArray(+k); gl.vertexAttribPointer(+k, size, gl.FLOAT, false, 0, 0); if (per) { gl.vertexAttribDivisor(+k, 1); inst = d.length / size; } else count = d.length / size; }
        if (index) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW); count = index.length; }
        gl.bindVertexArray(null);
        return { inst, draw(mode, num) { gl.bindVertexArray(vao); const m = mode == null ? gl.TRIANGLES : mode, q = num == null ? inst : num; if (index) q ? gl.drawElementsInstanced(m, count, gl.UNSIGNED_SHORT, 0, q) : gl.drawElements(m, count, gl.UNSIGNED_SHORT, 0); else q ? gl.drawArraysInstanced(m, 0, count, q) : gl.drawArrays(m, 0, count); } };
      },
      /** Gitter (u 0..1, v -1..1) für Blätter, Röhren und Rotationskörper; per = weitere Instanz-Attribute */
      grid(nu, nv, per) {
        const v = [], ix = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) v.push(i / nu, j / nv * 2 - 1);
        for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
        return D.mesh(Object.assign({ 0: [v, 2] }, per || {}), ix);
      },
      /** viele Röhren auf einmal (Äste, Korallen, Kristalle): list = [[x,y,z,r], [x,y,z,r], [4 freie Werte]] */
      tubes(list, sides, rings) { const a = [], b = [], c = []; for (const q of list) { a.push(...q[0]); b.push(...q[1]); c.push(...q[2]); } return D.grid(rings || 1, sides || 6, { 1: [a, 4, true], 2: [b, 4, true], 3: [c, 4, true] }); },
      fullscreen() { if (!D.fs) D.fs = D.mesh({ 0: [[-1, -1, 3, -1, -1, 3], 2] }); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); D.fs.draw(); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); },
      begin(bg) {
        if (ctx.parked || gl.isContextLost()) return false;
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, W, H);
        const b = bg || [0, 0, 0]; gl.clearColor(b[0], b[1], b[2], 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); return true;
      },
      add(on) { if (on) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false); } else { gl.disable(gl.BLEND); gl.depthMask(true); } },
      end() {
        gl.bindVertexArray(null);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo[n & 1]); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, 0);
        if (n > 0 && !window.AsciiLive.paused) gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo[(n + 1) & 1]);
        gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); n++; ctx.drawn = true;
        const chars = s.chars, al = s.alpha, rgba = s.rgba, stride = W * 4;
        for (let y = 0, i = 0; y < R; y++) {
          const top = (H - 1 - y * SY) * stride; // GL liest von unten nach oben
          for (let x = 0; x < C; x++, i++) {
            let r = 0, g = 0, b = 0, key = 0; const lut = pick[i] << 8;
            for (let q = 0, sh = 0; q < SY; q++) {
              let o = top - q * stride + x * 8;
              for (let k = 0; k < 2; k++, o += 4, sh += 3) { const R1 = px[o], G1 = px[o + 1], B1 = px[o + 2]; r += R1; g += G1; b += B1; const hi = R1 > G1 ? (R1 > B1 ? R1 : B1) : G1 > B1 ? G1 : B1; key |= gamma[lut | (hi * 2 + R1 * 0.3 + G1 * 0.59 + B1 * 0.11) / 3] << sh; }
            }
            if (!key) { chars[i] = 32; al[i] = 0; continue; }
            const c = cache[key] || (cache[key] = match(key));
            chars[i] = set[c - 1].code; al[i] = 1;
            // Helligkeit steckt im Zeichen, die Farbe wird deshalb kräftiger gesetzt
            const m = Math.max(r, g, b) / 2040, f = (0.42 + 0.58 * Math.sqrt(m)) / Math.max(m, 0.02) / 8, o = i * 4;
            rgba[o] = r * f; rgba[o + 1] = g * f; rgba[o + 2] = b * f; rgba[o + 3] = 255;
          }
        }
      },
    };
    return D;
  };

  // ---------------------------------------------------------------- kleine Matrizen-Hilfe (spaltenweise wie in GL)
  const M = (AsciiDeep.M = {
    mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
    persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); },
    look(e, c, u) { const z = M.norm(M.sub(e, c)), x = M.norm(M.cross(u || [0, 1, 0], z)), y = M.cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -M.dot(x, e), -M.dot(y, e), -M.dot(z, e), 1]); },
    /** Koordinatensystem mit y-Achse in Richtung d */
    basis(p, d, k, spin) { const y = M.norm(d), a = Math.abs(y[1]) > 0.99 ? [1, 0, 0] : [0, 1, 0]; let x = M.norm(M.cross(a, y)), z = M.cross(x, y); const c = Math.cos(spin || 0), s = Math.sin(spin || 0), X = x.map((v, i) => v * c + z[i] * s), Z = z.map((v, i) => v * c - x[i] * s); return new Float32Array([X[0] * k, X[1] * k, X[2] * k, 0, y[0] * k, y[1] * k, y[2] * k, 0, Z[0] * k, Z[1] * k, Z[2] * k, 0, p[0], p[1], p[2], 1]); },
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm(a) { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  });
  AsciiDeep.still = /[?&](still|preview)=1/.test(location.search);
  // Bausteine für Shader
  AsciiDeep.NOISE = `float h1(float n){ return fract(sin(n*127.1)*43758.5453); } float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ return vn(p)*0.5+vn(p*2.03+7.1)*0.25+vn(p*4.1+3.7)*0.125+vn(p*8.2+1.3)*0.0625; }`;
  AsciiDeep.BG_VS = "layout(location=0) in vec2 p; out vec2 q; void main(){ q=p; gl_Position=vec4(p,0.0,1.0);}";
  AsciiDeep.TUBE_VS = `layout(location=0) in vec2 uv; layout(location=1) in vec4 A; layout(location=2) in vec4 B; layout(location=3) in vec4 K;
  uniform mat4 uVP; uniform float uTime, uSway; out vec3 vP; out vec3 vN; out vec4 vK; out vec2 vQ;
  void main(){ float a=uv.y*3.14159265; vec3 d=normalize(B.xyz-A.xyz+vec3(0.0,1e-5,0.0)), x=normalize(cross(d,vec3(0.13,0.02,1.0))), z=cross(x,d); vN=x*cos(a)+z*sin(a); vP=mix(A.xyz,B.xyz,uv.x)+vN*mix(A.w,B.w,uv.x);
    float h=max(vP.y,0.0); vP.x+=uSway*h*h*(sin(uTime*0.9+A.x*0.5)+0.4*sin(uTime*2.1+A.z*2.0+A.x)); vK=K; vQ=uv; gl_Position=uVP*vec4(vP,1.0); }`;
  AsciiDeep.rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
})();
