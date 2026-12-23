// Blütentraum – Blumen wachsen aus dem Boden, öffnen Blatt für Blatt ihre Blüten, wiegen sich im Wind und schließen sich wieder. Echtes 3D.
(function () {
  "use strict";
  const AW = window.AsciiLive, M = AsciiDeep.M, rgb = AsciiDeep.rgb;
  let D, S;

  // Blütenblatt: Die Mittellinie wird vom Winkel "open" (Knospe -> offen) aufgebogen, quer dazu wölbt es sich um die Achse
  const PETAL_VS = `
  layout(location=0) in vec2 uv; layout(location=1) in vec4 pet; // Winkel, Lage 0..1 (innen..außen), Zufall, Größe
  uniform mat4 uVP, uM; uniform float uBloom, uLen, uWid, uOpenIn, uOpenOut, uCurl, uTip, uRuffle, uTime, uBase, uWrap;
  out vec3 vP; out vec3 vN; out vec4 vD; out float vLay;
  vec3 shape(float u, float v){
    float lay = pet.y;
    float b = clamp(uBloom * 1.35 - (1.0 - lay) * 0.35, 0.0, 1.0); b = b*b*(3.0-2.0*b);
    float a0 = mix(0.10 + 0.08*lay, mix(uOpenIn, uOpenOut, lay) + (pet.z-0.5)*0.16, b);
    float c = mix(-0.55 - 0.25*lay, uCurl * (0.6 + 0.7*lay) + (pet.z-0.5)*0.3, b);
    a0 += sin(uTime*1.3 + pet.x*2.0 + pet.z*9.0) * 0.025 * b;
    float L = uLen * pet.w * mix(0.62, 1.0, b);
    if (abs(c) < 0.02) c = 0.02;
    float r = L * (cos(a0) - cos(a0 + c*u)) / c, z = L * (sin(a0 + c*u) - sin(a0)) / c;
    float w = uWid * pet.w * pow(max(u, 0.0), 0.55) * pow(max(1.0 - pow(u, uTip), 0.0), 0.62) * mix(0.55, 1.0, b);
    float an = a0 + c*u; vec2 nrm = vec2(-cos(an), sin(an)); // zur Achse hin
    float k = mix(1.0 / (r + 0.07), uWrap, b);
    float s = v * w, across = sin(s*k)/k, inn = (1.0 - cos(s*k))/k;
    float ruf = uRuffle * b * u*u * sin(v*5.0 + pet.z*20.0 + u*3.0) * abs(v);
    vec2 q = vec2(r + uBase, z) + nrm * (inn + ruf + (pet.z-0.5)*0.03);
    float ca = cos(pet.x), sa = sin(pet.x);
    return vec3(q.x*ca - across*sa, q.y, q.x*sa + across*ca);
  }
  void main(){
    vec3 p = shape(uv.x, uv.y), du = shape(min(uv.x+0.02,1.0), uv.y) - shape(max(uv.x-0.02,0.0), uv.y), dv = shape(uv.x, uv.y+0.05) - shape(uv.x, uv.y-0.05);
    vec3 n = cross(dv, du); if (dot(n,n) < 1e-12) n = vec3(0.0,1.0,0.0);
    vec4 w = uM * vec4(p, 1.0); vP = w.xyz; vN = mat3(uM) * normalize(n); vD = vec4(uv, pet.z, uBloom); vLay = pet.y;
    gl_Position = uVP * w;
  }`;
  const LIGHT = `
  uniform vec3 uEye, uFog; uniform float uTime;
  const vec3 KEY = normalize(vec3(-0.55, 0.75, 0.55)), BACK = normalize(vec3(0.65, 0.45, -0.75));
  vec3 lit(vec3 c, vec3 n, vec3 p, float thin){
    vec3 v = normalize(uEye - p); if (dot(n, v) < 0.0) n = -n;
    float d = dot(n, KEY)*0.5+0.5, t = pow(max(dot(-n, BACK)*0.5+0.5, 0.0), 2.0), rim = pow(1.0 - max(dot(n,v),0.0), 3.0);
    vec3 h = normalize(KEY + v); float sp = pow(max(dot(n,h),0.0), 24.0);
    vec3 o = c * (0.05 + 0.74*d*d*d) + c*vec3(1.1,0.85,0.75) * t * thin * 0.75 + vec3(0.55,0.6,1.0)*rim*0.08 + vec3(1.0,0.95,0.85)*sp*0.10;
    float dist = length(uEye - p); return mix(o, uFog, clamp((dist-7.5)/11.0, 0.0, 0.85));
  }`;
  const PETAL_FS = LIGHT + `
  in vec3 vP; in vec3 vN; in vec4 vD; in float vLay; uniform vec3 uA, uB, uC; uniform float uSpots; out vec4 o;
  void main(){
    float u = vD.x, v = vD.y;
    vec3 c = mix(uA, uB, smoothstep(0.05, 0.95, u + (vD.z-0.5)*0.12)); c = mix(uC, c, smoothstep(0.02, 0.30, u));
    c = pow(c, vec3(1.35)); c *= 0.82 + 0.18*cos(v*16.0) * (1.0-u*0.5); c *= 1.0 - 0.28*exp(-v*v*60.0)*(1.0-u);
    if (uSpots > 0.0) { vec2 q = vec2(u*13.0, v*4.0), f = fract(q)-0.5; c = mix(c, uC*0.45, uSpots*step(dot(f,f),0.055)*smoothstep(0.75,0.3,u)); }
    float ao = mix(0.16, 1.0, smoothstep(0.0, 0.8, u)) * mix(0.62, 1.0, vLay) * mix(0.8, 1.0, 1.0 - v*v*0.2);
    c *= 1.0 + 0.75*smoothstep(0.80,1.0,abs(v)) + 0.6*smoothstep(0.86,1.0,u);
    o = vec4(lit(c*ao, normalize(vN), vP, 0.55), 1.0);
  }`;
  const STEM_VS = `
  layout(location=0) in vec2 uv; uniform mat4 uVP; uniform vec3 P0,P1,P2; uniform float uGrow, uRad; out vec3 vP; out vec3 vN; out float vU;
  void main(){ float t = uv.x*uGrow, a = uv.y*3.14159; vec3 p = mix(mix(P0,P1,t),mix(P1,P2,t),t), d = normalize(mix(P1-P0,P2-P1,t)+vec3(0.0,1e-4,0.0));
    vec3 x = normalize(cross(d, vec3(0.0,0.0,1.0))), z = cross(x,d); vN = x*cos(a)+z*sin(a); vP = p + vN*uRad*(1.15-0.45*t); vU = t; gl_Position = uVP*vec4(vP,1.0); }`;
  const STEM_FS = LIGHT + `in vec3 vP; in vec3 vN; in float vU; uniform vec3 uCol; out vec4 o; void main(){ o = vec4(lit(uCol*(0.45+0.75*vU), normalize(vN), vP, 0.2), 1.0); }`;
  const HEART_VS = `layout(location=0) in vec2 uv; uniform mat4 uVP, uM; uniform float uR, uH; out vec3 vP; out vec3 vN; out vec2 vQ;
  void main(){ float a = uv.y*3.14159, f = uv.x*1.5708; vec3 n = vec3(sin(f)*cos(a), cos(f), sin(f)*sin(a)); vec4 w = uM*vec4(n*vec3(uR,uH,uR),1.0); vP=w.xyz; vN=mat3(uM)*n; vQ = vec2(uv.x, a); gl_Position=uVP*w; }`;
  const HEART_FS = LIGHT + `in vec3 vP; in vec3 vN; in vec2 vQ; uniform vec3 uA, uB; out vec4 o;
  void main(){ float k = sin(vQ.y*8.0 + vQ.x*26.0)*sin(vQ.y*-13.0 + vQ.x*22.0); vec3 c = mix(uA, uB, smoothstep(0.25,1.0,vQ.x)); o = vec4(lit(c*(0.75+0.55*k), normalize(vN), vP, 0.1),1.0); }`;
  const GRASS_VS = `layout(location=0) in vec2 uv; layout(location=1) in vec4 g; layout(location=2) in vec2 g2; uniform mat4 uVP; uniform float uWind; out vec3 vP; out vec3 vN; out float vU; out float vR; uniform float uTime;
  void main(){ float h = g.w, u = uv.x; float sw = (sin(uTime*1.1 + g.x*0.9 + g.z*0.7) + 0.5*sin(uTime*2.3+g.x*2.0))*0.10*uWind + (g2.x-0.5)*0.7; vec3 d = vec3(cos(g2.y),0.0,sin(g2.y));
    vec3 p = vec3(g.x, u*h*(1.0-0.18*abs(sw)*u), g.z) + vec3(sw,0.0,(g2.x-0.5)*0.4)*u*u*h + d*uv.y*0.028*(1.0-u*0.9)*(1.0+h); vP=p; vN = normalize(cross(d, vec3(sw*2.0*u,1.0,0.0))); vU=u; vR=g2.x; gl_Position=uVP*vec4(p,1.0); }`;
  const GRASS_FS = LIGHT + `in vec3 vP; in vec3 vN; in float vU; in float vR; out vec4 o; void main(){ vec3 c = mix(vec3(0.02,0.07,0.05), mix(vec3(0.13,0.42,0.20),vec3(0.30,0.50,0.20),vR), vU*vU); o = vec4(lit(c, normalize(vN), vP, 0.5),1.0); }`;
  const BG_VS = `layout(location=0) in vec2 p; out vec2 q; void main(){ q=p; gl_Position=vec4(p,0.999,1.0);} `;
  const BG_FS = `in vec2 q; uniform float uTime, uAsp; out vec4 o; float h(float n){ return fract(sin(n)*43758.5453); }
  void main(){ float y=q.y*0.5+0.5; vec3 c = mix(vec3(0.020,0.036,0.046), vec3(0.014,0.016,0.042), y); vec2 p=vec2(q.x*uAsp,q.y);
    float m=length(p-vec2(-uAsp*0.62,0.62)); c += vec3(0.30,0.26,0.34)*exp(-m*2.0)*0.42;
    for(int i=0;i<16;i++){ float f=float(i); vec2 b=vec2((h(f+1.0)*2.0-1.0)*uAsp*1.05+sin(uTime*0.05+f)*0.12, h(f+7.3)*1.6-0.62+sin(uTime*0.07+f*2.0)*0.06); float r=0.06+0.15*h(f+3.1), d=length(p-b);
      vec3 k = mix(mix(vec3(0.95,0.45,0.65),vec3(0.35,0.55,0.95),h(f+9.0)),vec3(1.0,0.75,0.4),step(0.7,h(f+5.0))); c += k*(smoothstep(r,r*0.82,d)*0.05+smoothstep(0.02,0.0,abs(d-r*0.9))*0.035)*(0.6+0.4*sin(uTime*0.4+f*1.7)); }
    o=vec4(c,1.0);} `;
  const DOT_VS = `layout(location=0) in vec4 d; uniform mat4 uVP; uniform float uTime, uPx; out float vA; out float vK;
  void main(){ float t=uTime*(0.05+0.06*d.w)+d.w*9.0, l=fract(t); vec3 p=vec3(d.x+sin(uTime*0.35+d.w*40.0)*0.5+l*0.8, 0.25+l*(2.6+d.y*2.2), d.z+cos(uTime*0.28+d.w*31.0)*0.4); gl_Position=uVP*vec4(p,1.0); vA=sin(l*3.14159)*(0.55+0.45*sin(uTime*2.0+d.w*60.0)); vK=d.w; gl_PointSize=max(1.0,uPx/gl_Position.w); }`;
  const DOT_FS = `in float vA; in float vK; out vec4 o; void main(){ float r=length(gl_PointCoord-0.5)*2.0; o=vec4(mix(vec3(1.0,0.85,0.5),vec3(1.0,0.65,0.8),step(0.6,vK)), max(0.0,1.0-r*r)*vA); }`;

  // Blumenarten: Lagen = [Anzahl, Radiuslage 0..1, Größe]
  const KINDS = {
    rose: { rows: [[3, 0, 0.62], [4, 0.2, 0.74], [5, 0.42, 0.86], [6, 0.68, 0.97], [7, 1, 1.05]], len: 0.74, wid: 0.44, oi: 0.10, oo: 1.12, curl: 0.55, tip: 5, ruf: 0.05, wrap: 2.2, base: 0.02 },
    lotus: { rows: [[6, 0, 0.78], [8, 0.34, 0.92], [9, 0.68, 1.02], [10, 1, 1.06]], len: 0.86, wid: 0.25, oi: 0.34, oo: 1.28, curl: -0.5, tip: 2, ruf: 0, wrap: 2.6, base: 0.05, heart: [0.15, 0.13, "#ffd84a", "#c88a1a"] },
    dahlia: { rows: [[7, 0, 0.42], [10, 0.2, 0.58], [13, 0.42, 0.74], [15, 0.7, 0.9], [17, 1, 1.02]], len: 0.80, wid: 0.135, oi: 0.32, oo: 1.52, curl: 0.12, tip: 2.4, ruf: 0, wrap: 5, base: 0.03 },
    lily: { rows: [[3, 0.7, 1], [3, 1, 1.02]], len: 1.12, wid: 0.215, oi: 0.62, oo: 0.74, curl: 1.45, tip: 1.8, ruf: 0.05, wrap: 2, base: 0.015, stamen: 6, spots: 0.8 },
    daisy: { rows: [[13, 0.85, 0.96], [14, 1, 1.02]], len: 0.72, wid: 0.115, oi: 1.2, oo: 1.36, curl: 0.22, tip: 6, ruf: 0, wrap: 3, base: 0.16, heart: [0.21, 0.12, "#ffdc4a", "#d0801a"] },
    poppy: { rows: [[3, 0.6, 0.94], [4, 1, 1.05]], len: 0.78, wid: 0.60, oi: 0.72, oo: 1.0, curl: 0.30, tip: 7, ruf: 0.10, wrap: 1.4, base: 0.03, heart: [0.13, 0.15, "#3a5a2a", "#1a1220"], stamen: 14 },
  };
  // Farben: innen, außen, Grund
  const COLORS = {
    rose: [["#c0143c", "#ff4a6a", "#5a0a20"], ["#ff8a9a", "#ffd4d0", "#c04a5a"], ["#e87a2a", "#ffc890", "#a03a10"]], lotus: [["#ff9ac8", "#ffe0f0", "#ffe8a0"], ["#8a7aff", "#dcd8ff", "#ffe08a"], ["#ffffff", "#ffd8ea", "#ffe8a0"]],
    dahlia: [["#7a1ab0", "#e070ff", "#3a0a5a"], ["#ff5a1a", "#ffc84a", "#a0200a"], ["#e01a6a", "#ff9ac0", "#6a0a30"]], lily: [["#ff5a9a", "#ffe0ec", "#fff0b0"], ["#ff7a1a", "#ffb45a", "#8a2a0a"], ["#fff4e0", "#ffffff", "#d8e88a"]],
    daisy: [["#ffffff", "#f0f4ff", "#ffe8a0"], ["#5a8aff", "#b8d4ff", "#e8e0ff"], ["#ffb0d8", "#fff0f8", "#ffe0a0"]], poppy: [["#e8201a", "#ff6a3a", "#2a0810"], ["#ff8a2a", "#ffcc6a", "#5a1a0a"], ["#d83a7a", "#ff9ab8", "#3a0a24"]],
  };
  const NAMES = Object.keys(KINDS), ease = (x) => { x = AW.clamp(x, 0, 1); return x * x * (3 - 2 * x); };

  AW.run({
    colorMode: "rgb",
    props: { fontSize: 9, glow: 0.45, speed: 1, flowers: 11, always: false },
    init(s) {
      D = AsciiDeep(s, { gamma: 0.8, gain: 1.05, cut: 0.35 }); if (!D.ok) return;
      const rnd = AW.rng(20), gr = [], gr2 = [], dots = [];
      const span = Math.min(6.2, 2.55 * D.aspect);
      for (let i = 0; i < 2600; i++) { const z = -4.5 + rnd() * 7.2; gr.push((rnd() * 2 - 1) * span * (1.5 - z * 0.08), 0, z, 0.22 + rnd() * rnd() * 0.75); gr2.push(rnd(), rnd() * 6.28); }
      for (let i = 0; i < 130; i++) dots.push((rnd() * 2 - 1) * span * 1.2, rnd(), -3 + rnd() * 5, rnd());
      S = { rnd, span, grass: D.grid(4, 1, { 1: [gr, 4, true], 2: [gr2, 2, true] }), dots: D.mesh({ 0: [dots, 4] }), stem: D.grid(18, 6), heart: D.grid(8, 20), petals: {}, flowers: [],
        P: D.program(PETAL_VS, PETAL_FS), T: D.program(STEM_VS, STEM_FS), H: D.program(HEART_VS, HEART_FS), G: D.program(GRASS_VS, GRASS_FS), B: D.program(BG_VS, BG_FS), O: D.program(DOT_VS, DOT_FS) };
      for (const k of NAMES) { const a = []; KINDS[k].rows.forEach(([n, lay, size], r) => { for (let i = 0; i < n; i++) a.push((i + (r % 2) * 0.5) / n * 6.2832 + (rnd() - 0.5) * 0.14 + r * 0.21, lay, rnd(), size * (0.95 + rnd() * 0.1)); }); S.petals[k] = D.grid(12, 8, { 1: [a, 4, true] }); }
      S.leaf = D.grid(10, 6, { 1: [[0, 1, 0.5, 1], 4, true] });
      const sa = []; for (let i = 0; i < 14; i++) sa.push(i * 2.4, 0.5 + rnd() * 0.5, rnd(), 0.85 + rnd() * 0.25); S.stam = D.grid(8, 2, { 1: [sa, 4, true] });
      const n = Math.round(AW.clamp(+s.props.flowers || 11, 3, 20)), order = [3, 0, 1, 2, 5, 4];
      for (let i = 0; i < n; i++) {
        // vorn in der Mitte die größten, nach außen und hinten kleiner
        const f = n > 1 ? i / (n - 1) * 2 - 1 : 0, row = i % 3;
        S.flowers.push({ x: f * span * 0.86 + (rnd() - 0.5) * 0.35, z: [0.9, -0.7, -2.1][row] + (rnd() - 0.5) * 0.4, h: [1.25, 2.15, 3.0][row] + rnd() * 0.45, k: NAMES[order[(i * 5 + (i / 6 | 0)) % 6]], c: (rnd() * 3) | 0, size: 0.86 + rnd() * 0.24, lean: (rnd() - 0.5) * 0.7, spin: rnd() * 6, delay: Math.abs(f) * 5 + rnd() * 3.5, per: 62 + rnd() * 36, n: 0, ph: rnd() * 6 });
      }
    },
    frame(s, t0) {
      if (!D.ok) return D.begin();
      const t = AsciiDeep.still ? t0 + 27 : t0, P = S, gl = D.gl;
      D.begin();
      const yaw = Math.sin(t * 0.085) * 0.34, eye = [Math.sin(yaw) * 7.4, 2.35 + Math.sin(t * 0.061) * 0.45, Math.cos(yaw) * 7.4];
      const VP = M.mul(M.persp(0.62, D.aspect, 0.3, 40), M.look(eye, [0, 1.62, -0.4])), base = { uVP: VP, uEye: eye, uFog: [0.028, 0.04, 0.062], uTime: t };
      P.B.use().set({ uTime: t, uAsp: D.aspect }); D.fullscreen();
      P.G.use().set(base).set({ uWind: 1 }); P.grass.draw();

      for (const f of P.flowers) {
        // Lebenslauf: wachsen, Knospe, aufblühen, stehen, schließen, einziehen – jede Blume in eigenem Takt
        const a = t - f.delay; if (a < 0) continue;
        const n = Math.floor(a / f.per), q = a - n * f.per, e = f.per; if (n !== f.n) { f.n = n; f.c = (f.c + 1) % 3; }
        const keep = s.props.always && true;
        const end = keep && n >= 0 ? 0 : ease((q - (e - 7)) / 7), grow = (n > 0 && keep ? 1 : ease(q / 9)) * (1 - end), bloom = (n > 0 && keep ? 1 : ease((q - 7.5) / 11)) * (1 - ease((q - (e - 15)) / 8) * (keep ? 0 : 1)), swell = n > 0 && keep ? 1 : ease((q - 5) / 5);
        if (grow < 0.01) continue;
        const K = KINDS[f.k], col = COLORS[f.k][f.c].map(rgb), sway = Math.sin(t * 0.7 + f.ph) * 0.10 + Math.sin(t * 1.6 + f.x) * 0.035;
        const P0 = [f.x, 0, f.z], P1 = [f.x + f.lean * 0.1, f.h * 0.62, f.z + 0.05], P2 = [f.x + f.lean * 0.55 + sway * f.h * 0.55, f.h, f.z + 0.42 + Math.cos(t * 0.6 + f.ph) * 0.06];
        const at = (u) => P0.map((v, i) => (1 - u) * (1 - u) * v + 2 * u * (1 - u) * P1[i] + u * u * P2[i]), dir = (u) => P0.map((v, i) => (1 - u) * (P1[i] - v) + u * (P2[i] - P1[i]));
        P.T.use().set(base).set({ P0, P1, P2, uGrow: grow, uRad: 0.034 * f.size, uCol: [0.20, 0.50, 0.22] }); P.stem.draw();
        // Blätter am Stiel
        P.P.use().set(base).set({ uA: [0.10, 0.36, 0.16], uB: [0.30, 0.62, 0.26], uC: [0.07, 0.24, 0.12], uSpots: 0, uLen: 0.95, uWid: 0.17, uOpenIn: 0.7, uOpenOut: 0.7, uCurl: 0.95, uTip: 1.7, uRuffle: 0.02, uBase: 0, uWrap: 3 });
        for (let k = 0; k < (f.h > 2 ? 4 : 2); k++) { const u = 0.16 + k * 0.17, g = ease((grow - u) * 3.2); if (g > 0.03) { P.P.set({ uBloom: 0.3 + 0.7 * g, uM: M.basis(at(u), dir(u), g * f.size * (1 - k * 0.12), f.spin + k * 2.4) }); P.leaf.draw(); } }
        // Blüte: Blume neigt den Kopf beim Öffnen zur Kamera
        const d = M.norm(dir(grow)), tip = 0.25 + bloom * 0.62, look = M.norm([eye[0] * 0.10 - f.x * 0.05 + f.lean * 0.25, 0.55, 1]), hd = M.norm(d.map((v, i) => v * (1 - tip * 0.6) + look[i] * tip)), head = at(grow), size = f.size * (0.12 + 0.88 * swell) * (0.35 + 0.65 * grow), m = M.basis(head, hd, size, f.spin + t * 0.012);
        // Kelchblätter
        P.P.set({ uM: m, uBloom: 0.25 + bloom * 0.75, uLen: K.len * 0.52, uWid: 0.13, uOpenOut: 1.75, uOpenIn: 1.75, uCurl: 0.5, uBase: K.base * 0.5 }); for (let k = 0; k < 5; k++) { P.P.set({ uM: M.basis(head, hd, size, f.spin + k * 1.2566) }); P.leaf.draw(); }
        P.P.set({ uM: m, uBloom: bloom, uA: col[0], uB: col[1], uC: col[2], uSpots: K.spots || 0, uLen: K.len, uWid: K.wid, uOpenIn: K.oi, uOpenOut: K.oo, uCurl: K.curl, uTip: K.tip, uRuffle: K.ruf, uBase: K.base, uWrap: K.wrap }); P.petals[f.k].draw();
        if (K.stamen && bloom > 0.15) { P.P.set({ uA: [0.95, 0.85, 0.45], uB: K.stamen > 6 ? [0.12, 0.08, 0.14] : [0.75, 0.30, 0.08], uC: [0.6, 0.8, 0.4], uSpots: 0, uLen: (K.stamen > 6 ? 0.34 : 0.74) * bloom, uWid: 0.035, uOpenIn: 0.2, uOpenOut: K.stamen > 6 ? 0.9 : 0.5, uCurl: 0.35, uTip: 9, uRuffle: 0, uWrap: 1 }); P.stam.draw(null, K.stamen); }
        if (K.heart) { P.H.use().set(base).set({ uM: m, uR: K.heart[0] * (0.4 + 0.6 * bloom), uH: K.heart[1] * (0.6 + 0.4 * bloom), uA: rgb(K.heart[2]), uB: rgb(K.heart[3]) }); P.heart.draw(); }
      }
      D.add(true); P.O.use().set({ uVP: VP, uTime: t, uPx: D.H * 0.10 }); P.dots.draw(gl.POINTS); D.add(false);
      D.end();
    },
  });
})();
