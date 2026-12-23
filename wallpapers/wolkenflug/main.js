// Flug über den Wolken – ruhiger 3D-Flug über Wolkenmeer und Berggipfel. Der Grafikprozessor tastet das Gelände für jeden Punkt ab.
(function () {
  "use strict";
  const AW = window.AsciiLive;
  let D, S;
  const N = 512;

  /** kachelbares Höhenfeld: r = Berge, g = Wolken, b = feine Wolken */
  function heights() {
    const rnd = AW.rng(8), lat = (p) => { const g = new Float32Array(p * p); for (let i = 0; i < g.length; i++) g[i] = rnd(); return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10); const a = xi % p, b = (xi + 1) % p, c = (yi % p) * p, d = ((yi + 1) % p) * p; return (g[c + a] * (1 - u) + g[c + b] * u) * (1 - v) + (g[d + a] * (1 - u) + g[d + b] * u) * v; }; };
    const out = new Float32Array(N * N * 4), A = [5, 10, 20, 40, 80, 160].map(lat), B = [6, 12, 24, 48, 96].map(lat), Q = [16, 32, 64, 128].map(lat);
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i += 4) {
      const u = x / N, v = y / N; let h = 0, w = 0.62, pr = 1;
      A.forEach((f, k) => { const p = 5 << k, q = f(u * p, v * p); if (k === 0) { h += q * 0.55; } else { const r = 1 - Math.abs(q * 2 - 1); h += r * r * w * pr * 0.62; pr = Math.min(1, r * 1.5); w *= 0.5; } });
      let c = 0, a = 0.5; B.forEach((f, k) => { const p = 6 << k; c += f(u * p, v * p) * a; a *= 0.5; });
      let e = 0; a = 0.5; Q.forEach((f, k) => { const p = 16 << k; e += f(u * p, v * p) * a; a *= 0.5; });
      out[i] = h; out[i + 1] = c; out[i + 2] = e; out[i + 3] = 1;
    }
    return out;
  }

  const VS = `layout(location=0) in vec2 p; out vec2 q; void main(){ q=p; gl_Position=vec4(p,0.0,1.0);} `;
  const FS = `
  in vec2 q; out vec4 o; uniform sampler2D uH; uniform float uTime, uAsp, uNight, uLow, uRoll; uniform vec3 uPos, uSun, uSunC, uZen, uHor, uCloud, uShade; uniform vec2 uDir;
  float land(vec2 p){ return texture(uH, p/64.0).r * 9.6 - 6.9; }
  float cloud(vec2 p){ vec2 d = vec2(uTime*0.10, uTime*0.04); return (texture(uH, (p+d)/46.0).g - 0.5) * 3.6 + (texture(uH, (p*1.0-d*1.7)/30.0).b - 0.5) * 1.5; }
  float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
  vec3 sky(vec3 d){ float y = max(d.y, 0.0), s = max(dot(d,uSun),0.0); vec3 c = mix(uHor, uZen, pow(y, 0.5)*1.25 > 1.0 ? 1.0 : pow(y,0.5)*1.25);
    c += uSunC * (pow(s, 6.0)*0.18*uLow + pow(s, 40.0)*0.16 + 0.0); c = mix(c, uSunC*0.8+vec3(0.85,0.68,0.35), smoothstep(0.9986,0.9991,s));
    float ci = texture(uH, d.xz/(d.y+0.12)*0.045 + uTime*0.0004).g; c += (uSunC*0.35+uCloud*0.12) * smoothstep(0.52,0.76,ci) * smoothstep(0.03,0.3,d.y) * 0.6;
    vec2 g = vec2(atan(d.x,-d.z)*46.0, d.y*46.0), id = floor(g); float r = hash(id); vec2 f = fract(g)-0.5-(vec2(hash(id+3.0),hash(id+7.0))-0.5)*0.6;
    c += vec3(0.9,0.95,1.1) * uNight * step(0.86,r) * smoothstep(0.17,0.0,length(f)) * (0.55+0.45*sin(uTime*(1.0+r*2.0)+r*90.0)) * smoothstep(0.02,0.2,d.y);
    return c; }
  void main(){
    float cr=cos(uRoll), sr=sin(uRoll); vec2 k = mat2(cr,sr,-sr,cr)*vec2(q.x*uAsp, q.y);
    vec3 f = normalize(vec3(uDir.x,-0.20,uDir.y)), r = normalize(cross(f, vec3(0.0,1.0,0.0))), u = cross(r,f), d = normalize(f*1.75 + r*k.x + u*k.y);
    vec3 bg = sky(normalize(vec3(d.x, max(d.y,0.004), d.z))), c = bg; float t = 0.4, hit = 0.0, pt = 0.0; vec3 p; float cl = 0.0;
    if (d.y < 0.24) for (int i=0;i<110;i++){ p = uPos + d*t; float a = p.y - land(p.xz), b = p.y - cloud(p.xz)*smoothstep(75.0,20.0,t), m = min(a,b); cl = step(b,a);
      if (m < 0.0015*t) { hit = 1.0; break; } pt = t; t += max(m*0.52, 0.012*t); if (t > 85.0) break; }
    if (hit > 0.5) {
      float lo = pt, hi = t; for (int i=0;i<5;i++){ float m = (lo+hi)*0.5; p = uPos+d*m; if (min(p.y-land(p.xz), p.y-cloud(p.xz)*smoothstep(75.0,20.0,m)) < 0.0) hi = m; else lo = m; } t = hi; p = uPos+d*t;
      float e = 0.05 + t*0.006; vec3 n;
      float day = max(uSun.y*1.4+0.35, 0.0);
      if (cl > 0.5) { e *= 3.0; n = normalize(vec3(cloud(p.xz-vec2(e,0.0))-cloud(p.xz+vec2(e,0.0)), 2.0*e, cloud(p.xz-vec2(0.0,e))-cloud(p.xz+vec2(0.0,e))));
        float l = dot(n,uSun)*0.5+0.5, top = smoothstep(-0.9,1.0,p.y); c = mix(uShade, uCloud, l*l*0.62+top*0.34) + uSunC*pow(max(dot(n,uSun),0.0),2.0)*0.38 + uSunC*pow(max(dot(d,uSun),0.0),8.0)*0.30*uLow; 
        float near = land(p.xz) - p.y; c *= 1.0 - 0.32*smoothstep(-0.9,0.0,near); }
      else { n = normalize(vec3(land(p.xz-vec2(e,0.0))-land(p.xz+vec2(e,0.0)), 2.0*e, land(p.xz-vec2(0.0,e))-land(p.xz+vec2(0.0,e))));
        float l = max(dot(n,uSun),0.0), sh = 1.0, st = 0.12; for (int i=0;i<12;i++){ vec3 w = p+uSun*st; sh = min(sh, 7.0*(w.y-land(w.xz))/st+0.15); st *= 1.55; } sh = clamp(sh,0.0,1.0);
        float snow = smoothstep(0.50,0.74,n.y + (p.y-1.4)*0.10 + (texture(uH,p.xz/9.0).b-0.5)*0.35); vec3 rock = mix(vec3(0.17,0.14,0.15),vec3(0.34,0.27,0.24),texture(uH,p.xz/5.0).b), al = mix(rock, vec3(0.86,0.90,1.0), snow);
        c = al * (uSunC*l*sh*1.05 + mix(uShade,uZen,0.5)*(0.45+0.45*n.y)); c = mix(c, uCloud*0.75, smoothstep(0.45,0.0,p.y-cloud(p.xz))*0.55); }
      c = mix(c, bg, 1.0 - exp(-pow(t/46.0, 2.0)));
    }
    c = c/(1.0+max(c.r,max(c.g,c.b))*0.35)*1.12; o = vec4(pow(max(c,0.0),vec3(1.12)),1.0);
  }`;
  // Himmelsfarben nach Sonnenhöhe: Zenit, Horizont, Sonne, Wolke hell, Wolke Schatten
  const KEYS = [[-0.30, "#03040f", "#0a1026", "#3a4a78", "#26304e", "#070a18"], [-0.10, "#0a0e2a", "#2c2448", "#54406e", "#3c3a62", "#10122a"], [0.02, "#1c2a5c", "#d86a4a", "#ff7a3a", "#c4788a", "#2a2450"], [0.13, "#2f5a9c", "#f0b484", "#ffc27a", "#e8c4b8", "#4a4a7a"], [0.38, "#2a68b8", "#a8cce8", "#fff0d8", "#eef4fa", "#6a86ae"]].map((k) => [k[0], ...k.slice(1).map((h) => AsciiDeep.rgb(h))]);
  const mood = (e) => { let i = 0; while (i < KEYS.length - 2 && e > KEYS[i + 1][0]) i++; const a = KEYS[i], b = KEYS[i + 1], f = AW.clamp((e - a[0]) / (b[0] - a[0]), 0, 1); return a.slice(1).map((c, k) => c.map((v, j) => v + (b[k + 1][j] - v) * f)); };

  AW.run({
    colorMode: "rgb",
    props: { fontSize: 9, glow: 0.45, speed: 1, cycle: "cycle" },
    init(s) {
      D = AsciiDeep(s, { gamma: 0.85, gain: 1.02, cut: 0.2 }); if (!D.ok) return;
      const gl = D.gl; if (!S) { S = { tex: gl.createTexture(), h: heights() }; gl.bindTexture(gl.TEXTURE_2D, S.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, N, N, 0, gl.RGBA, gl.FLOAT, S.h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); }
      S.P = D.program(VS, FS);
    },
    frame(s, t0, dt) {
      if (!D.ok) return D.begin();
      const t = AsciiDeep.still ? t0 + 14 : t0, gl = D.gl, c = s.props.cycle;
      // ein Tag dauert acht Minuten und beginnt kurz nach Sonnenaufgang
      const el = c === "dawn" ? 0.085 + Math.sin(t * 0.02) * 0.03 : c === "day" ? 0.42 : c === "night" ? -0.26 : 0.07 + 0.40 * Math.sin(t * 0.0131);
      const [zen, hor, sun, cl, shade] = mood(el), night = AW.clamp((0.02 - el) * 7, 0, 1);
      // nachts übernimmt der Mond als Lichtquelle
      const moon = el < -0.08, y = moon ? 0.34 : Math.max(el, 0.015), a = 0.62 + Math.sin(t * 0.017) * 0.10, h = Math.sqrt(1 - y * y), head = Math.sin(t * 0.031) * 0.35;
      const way = (q) => [q * 0.18 + Math.sin(q * 0.05) * 3, -q * 0.95], [x, z] = way(t);
      // vorausschauende Flughöhe: weich über alle Gipfel auf dem Weg
      let up = 0; for (let k = -10; k <= 14; k++) { const [a1, b1] = way(t + k * 0.8); let m = -9; for (const dx of [-0.7, 0, 0.7]) { const w = (v) => ((Math.floor(v / 64 * N) % N) + N) % N; m = Math.max(m, S.h[(w(b1) * N + w(a1 + dx)) * 4] * 9.6 - 6.9); } up = Math.max(up, (m + 1.15) * Math.pow(Math.cos(k / 15 * 1.5708), 0.5)); }
      const ty = Math.max(2.75, up);
      S.y = S.y == null || dt > 0.2 ? ty : S.y + (ty - S.y) * Math.min(1, dt * 0.8);
      D.begin();
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, S.tex);
      S.P.use().set({ uH: 0, uTime: t, uAsp: D.aspect, uNight: night, uLow: AW.clamp(1.3 - Math.abs(el) * 2.6, 0.2, 1), uRoll: Math.cos(t * 0.031) * 0.10, uPos: [x, S.y + Math.sin(t * 0.09) * 0.2, z], uDir: [Math.sin(head), -Math.cos(head)], uSun: [Math.sin(a) * h, y, -Math.cos(a) * h], uSunC: moon ? [0.42, 0.52, 0.85] : sun, uZen: zen, uHor: hor, uCloud: cl, uShade: shade });
      D.fullscreen(); D.end();
    },
  });
})();
