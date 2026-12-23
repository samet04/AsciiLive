// Quallen in der Tiefsee – leuchtende Quallen pulsieren durchs dunkle Wasser, lange Tentakel ziehen hinterher. Echtes 3D, durchscheinend gezeichnet.
(function () {
  "use strict";
  const AW = window.AsciiLive, M = AsciiDeep.M, rgb = AsciiDeep.rgb;
  let D, S;
  const PULSE = `float pulse(float x){ return 0.5+0.5*sin(x-0.45*sin(x)); }`;
  const BELL_VS = PULSE + `layout(location=0) in vec2 uv; uniform mat4 uVP, uM; uniform float uPh, uIn; out vec3 vP; out vec3 vN; out vec2 vQ;
  vec3 f(float u, float a){ float k = pulse(uPh - u*0.9), an = u*(1.62+0.30*k), r = sin(an)*(0.86+0.20*(1.0-k)*u) , y = cos(an)*(0.70+0.16*k); r *= 1.0+0.035*cos(a*16.0)*smoothstep(0.7,1.0,u); y -= 0.05*cos(a*16.0)*smoothstep(0.8,1.0,u); return vec3(r*cos(a), y, r*sin(a))*uIn; }
  void main(){ float a = uv.y*3.14159; vec3 p=f(uv.x,a), n=cross(f(uv.x,a+0.05)-f(uv.x,a-0.05), f(uv.x+0.02,a)-f(max(uv.x-0.02,0.001),a)); vec4 w=uM*vec4(p,1.0); vP=w.xyz; vN=mat3(uM)*n; vQ=vec2(uv.x,a); gl_Position=uVP*w; }`;
  const BELL_FS = PULSE + `in vec3 vP; in vec3 vN; in vec2 vQ; uniform vec3 uEye, uA, uB; uniform float uPh, uFade, uIn; out vec4 o;
  void main(){ vec3 n=normalize(vN), v=normalize(uEye-vP); float f=1.0-abs(dot(n,v)), rib=pow(0.5+0.5*cos(vQ.y*16.0),10.0)*smoothstep(0.10,0.9,vQ.x), edge=smoothstep(0.90,1.0,vQ.x), wave=exp(-pow((vQ.x-fract(uPh/6.2832))*5.0,2.0));
    float spot = pow(max(0.0,sin(vQ.y*8.0)*sin(vQ.x*19.0)),6.0)*(1.0-vQ.x); vec3 c = mix(uA,uB,vQ.x*0.8+f*0.3); float a = 0.045+0.42*pow(f,2.2)+rib*0.17+edge*0.34+wave*0.13+spot*0.35; o=vec4(c*(1.0+f*0.5), a*uFade); }`;
  // Tentakel und Mundarme: Bänder, deren Punkte der Bewegung verzögert folgen
  const ARM_VS = PULSE + `layout(location=0) in vec2 uv; layout(location=1) in vec4 g; uniform mat4 uVP, uM; uniform vec3 uEye, uDrag; uniform float uPh, uTime, uLen, uWid, uR; out float vU; out float vV; out float vZ;
  vec3 f(float u){ float k = pulse(uPh-0.9-u*3.4), rr = uR*(0.86+0.20*(1.0-pulse(uPh-0.9)))*mix(1.0,g.w,u); vec3 p = vec3(cos(g.x)*rr, -0.08, sin(g.x)*rr); float l=u*uLen*g.z; p.y -= l*(0.92+0.10*k); float am=u*(0.10+0.24*u)*uLen;
    p.x += (sin(u*5.5 - uTime*0.9 + g.y*6.28)+0.4*sin(u*13.0-uTime*1.7+g.y*17.0))*am*0.42 + cos(g.x)*k*0.10*u; p.z += cos(u*4.7 - uTime*0.75 + g.y*9.0)*am*0.42 + sin(g.x)*k*0.10*u; return (uM*vec4(p,1.0)).xyz + uDrag*u*u*uLen; }
  void main(){ float u=uv.x; vec3 p=f(u), d=normalize(f(min(u+0.02,1.0))-f(max(u-0.02,0.0))), s=normalize(cross(d,uEye-p)); float fr=1.0+0.6*sin(u*46.0-uTime*2.0+g.y*30.0)*step(0.05,uWid); p += s*uv.y*uWid*(1.0-u*0.72)*fr; vU=u; vV=uv.y; vZ=g.y; gl_Position=uVP*vec4(p,1.0); }`;
  const ARM_FS = `in float vU; in float vV; in float vZ; uniform vec3 uA,uB; uniform float uFade,uTime,uStr; out vec4 o; void main(){ float r=pow(max(0.0,sin(vU*30.0-uTime*2.2+vZ*40.0)),14.0); o=vec4(mix(uA,uB,vU)*(1.0+r*0.9), (0.38+r*0.6)*uStr*(1.0-vU*0.85)*smoothstep(1.0,0.3,abs(vV))*uFade); }`;
  const BG_VS = `layout(location=0) in vec2 p; out vec2 q; void main(){ q=p; gl_Position=vec4(p,0.0,1.0);} `;
  const BG_FS = `in vec2 q; uniform float uTime,uAsp; out vec4 o; void main(){ float y=q.y*0.5+0.5; vec3 c=mix(vec3(0.004,0.010,0.034),vec3(0.012,0.060,0.115),pow(y,1.8)); vec2 p=vec2(q.x*uAsp+0.35,1.55-q.y); float a=atan(p.x,p.y);
    float r=0.0; r+=pow(0.5+0.5*sin(a*17.0+uTime*0.13),3.0); r+=pow(0.5+0.5*sin(a*29.0-uTime*0.19+2.0),4.0); r+=pow(0.5+0.5*sin(a*9.0+uTime*0.07+4.0),3.0); c+=vec3(0.05,0.17,0.24)*r*pow(y,2.2)*exp(-abs(a)*1.5)*0.75; o=vec4(c,1.0);} `;
  const DOT_VS = `layout(location=0) in vec4 d; uniform mat4 uVP; uniform float uTime,uPx; out float vA; void main(){ vec3 p=d.xyz+vec3(sin(uTime*0.11+d.w*50.0)*0.7, mod(d.y+uTime*(0.05+0.09*d.w)+5.0,10.0)-5.0-d.y, cos(uTime*0.09+d.w*70.0)*0.7); gl_Position=uVP*vec4(p,1.0); vA=(0.25+0.75*pow(0.5+0.5*sin(uTime*(0.4+d.w)+d.w*80.0),3.0)); gl_PointSize=max(1.0,uPx*(0.4+d.w)/gl_Position.w); }`;
  const DOT_FS = `in float vA; out vec4 o; void main(){ float r=length(gl_PointCoord-0.5)*2.0; o=vec4(vec3(0.45,0.85,1.0),max(0.0,1.0-r*r)*vA*0.75); }`;
  const COL = [["#ff5ab4", "#ffc0e8"], ["#4a9aff", "#a8f0ff"], ["#b06aff", "#ffb0f0"], ["#2ae0c8", "#c8fff0"], ["#ff8a4a", "#ffe0a0"]].map((c) => c.map(rgb));

  AW.run({
    colorMode: "rgb",
    props: { fontSize: 9, glow: 0.6, speed: 1, count: 8 },
    init(s) {
      D = AsciiDeep(s, { gamma: 0.72, gain: 1.1, cut: 0.3 }); if (!D.ok) return;
      const rnd = AW.rng(6), arms = [], mouth = [], dots = [], X = 2.6 * D.aspect;
      for (let i = 0; i < 26; i++) arms.push(i / 26 * 6.2832, rnd(), 0.55 + rnd() * 0.55, 0.4 + rnd() * 0.7);
      for (let i = 0; i < 6; i++) mouth.push(i / 6 * 6.2832, rnd(), 0.8 + rnd() * 0.3, 0.8 + rnd());
      for (let i = 0; i < 420; i++) dots.push((rnd() * 2 - 1) * X * 1.3, rnd() * 10 - 5, -7 + rnd() * 11, rnd());
      S = { X, bell: D.grid(26, 64), arms: D.grid(44, 2, { 1: [arms, 4, true] }), mouth: D.grid(44, 4, { 1: [mouth, 4, true] }), dots: D.mesh({ 0: [dots, 4] }), J: [],
        B: D.program(BELL_VS, BELL_FS), A: D.program(ARM_VS, ARM_FS), G: D.program(BG_VS, BG_FS), O: D.program(DOT_VS, DOT_FS) };
      const n = Math.round(AW.clamp(+s.props.count || 8, 2, 14));
      for (let i = 0; i < n; i++) { const big = i < 2; S.J.push({ x: i === 0 ? -X * 0.26 : i === 1 ? X * 0.34 : ((((i * 0.618034 + 0.12) % 1) * 2 - 1) * X * (1.05 + i * 0.03)), y: i === 0 ? 0.35 : i === 1 ? -0.9 : ((i * 0.381966 + 0.2) % 1) * 9 - 4.5, z: big ? 0.9 - i * 1.1 : -1.2 - rnd() * 5.5, k: big ? 1.02 - i * 0.14 : 0.55 + rnd() * 0.4, c: i % COL.length, w: 1.5 + rnd() * 0.7, ph: rnd() * 6, len: 3 + rnd() * 1.8, a: rnd() * 6, r: 0.5 + rnd() * 0.5 }); }
    },
    frame(s, t0) {
      if (!D.ok) return D.begin();
      const t = AsciiDeep.still ? t0 + 4 : t0, P = S, gl = D.gl; D.begin();
      const yaw = Math.sin(t * 0.05) * 0.22, eye = [Math.sin(yaw) * 9, Math.sin(t * 0.043) * 0.6, Math.cos(yaw) * 9], VP = M.mul(M.persp(0.66, D.aspect, 0.3, 40), M.look(eye, [0, 0, -0.5]));
      P.G.use().set({ uTime: t, uAsp: D.aspect }); D.fullscreen();
      D.add(true); gl.disable(gl.DEPTH_TEST);
      P.O.use().set({ uVP: VP, uTime: t, uPx: D.H * 0.075 }); P.dots.draw(gl.POINTS);
      const pos = (j, q) => { // jeder Pulsschlag schiebt ein Stück nach oben
        const p = q * j.w, up = (p - 0.8 * Math.cos(p)) / j.w * 0.17; return [j.x + Math.sin(q * 0.07 * j.r + j.a) * 1.15, ((j.y + up + 7) % 14 + 14) % 14 - 7, j.z + Math.cos(q * 0.06 * j.r + j.a) * 0.6]; };
      for (const j of [...P.J].sort((a, b) => a.z - b.z)) {
        const p = pos(j, t), b = pos(j, t - 0.6), v = [p[0] - b[0], Math.abs(p[1] - b[1]) > 3 ? 0.1 : p[1] - b[1], p[2] - b[2]], tilt = [Math.sin(t * 0.11 * j.r + j.a) * 0.42 + v[0], 1, Math.cos(t * 0.09 + j.a) * 0.32 + v[2]];
        const far = AW.clamp((9 - p[2]) / 9, 0.5, 2), fade = AW.clamp((7 - Math.abs(p[1])) * 0.8, 0, 1) / (far * far * 0.75 + 0.35), m = M.basis(p, tilt, j.k, j.a + t * 0.05), ph = t * j.w + j.ph, C = COL[j.c], base = { uVP: VP, uM: m, uEye: eye, uPh: ph, uTime: t + j.ph * 5, uA: C[0], uB: C[1], uFade: fade };
        P.A.use().set(base).set({ uDrag: [-v[0] * 0.5, 0, -v[2] * 0.5], uLen: j.len, uWid: 0.022, uR: 0.98, uStr: 1 }); P.arms.draw();
        P.A.set({ uLen: j.len * 0.62, uWid: 0.13, uR: 0.16, uStr: 0.42 }); P.mouth.draw();
        P.B.use().set(base).set({ uIn: 0.62, uFade: fade * 0.42 }); P.bell.draw(); P.B.set({ uIn: 1, uFade: fade }); P.bell.draw();
      }
      gl.enable(gl.DEPTH_TEST); D.add(false); D.end();
    },
  });
})();
