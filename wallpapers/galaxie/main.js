// Galaxie – Zehntausende Sterne kreisen in einer Spiralgalaxie, die Kamera taucht langsam hinein und wieder heraus. Echtes 3D.
(function () {
  "use strict";
  const AW = window.AsciiLive, M = AsciiDeep.M;
  let D, S;
  const BG = AsciiDeep.NOISE + `in vec2 q; out vec4 o; uniform float uTime,uAsp; uniform vec3 uF,uR,uU; void main(){ vec3 d=normalize(uF*1.6+uR*q.x*uAsp+uU*q.y); vec2 p=vec2(atan(d.x,-d.z)*2.0,d.y*2.4); float a=fbm(p*1.3+3.0),b=fbm(p*1.7+vec2(a*2.0,9.0)); vec3 c=vec3(0.006,0.008,0.024)+vec3(0.10,0.03,0.17)*smoothstep(0.42,0.85,a)*0.38+vec3(0.02,0.09,0.17)*smoothstep(0.42,0.85,b)*0.38; vec2 g=p*26.0,i=floor(g),f=fract(g)-0.5; float r=h2(i); c+=mix(vec3(0.7,0.8,1.0),vec3(1.0,0.8,0.6),h2(i+4.0))*step(0.80,r)*smoothstep(0.13,0.0,length(f-(vec2(h2(i+1.0),h2(i+2.0))-0.5)*0.6))*(0.5+0.5*sin(uTime*(0.5+r*2.0)+r*70.0))*0.9; o=vec4(c,1.0);} `;
  const VS = `layout(location=0) in vec4 A; layout(location=1) in vec4 K; uniform mat4 uVP; uniform vec3 uEye; uniform float uTime,uPx,uBright; out vec4 vC; void main(){ float r=A.x, a=A.y-uTime*0.045; vec3 p=vec3(cos(a)*r,A.z,sin(a)*r); gl_Position=uVP*vec4(p,1.0); float w=max(gl_Position.w,0.05), px=uPx*A.w/w; float tw=0.75+0.25*sin(uTime*(1.0+K.w*3.0)+K.w*80.0); vC=vec4(K.rgb,uBright*tw*min(1.0,px*px*0.35+0.10)*smoothstep(0.05,0.5,w)); gl_PointSize=clamp(px,1.0,uPx*0.5); }`;
  const FS = `in vec4 vC; out vec4 o; void main(){ float r=length(gl_PointCoord-0.5)*2.0; o=vec4(vC.rgb,max(0.0,1.0-r)*max(0.0,1.0-r)*1.6*vC.a+(r<0.35?vC.a*0.35:0.0)); }`;
  const FN = `in vec4 vC; out vec4 o; void main(){ float r=length(gl_PointCoord-0.5)*2.0; o=vec4(vC.rgb,exp(-r*r*3.2)*smoothstep(1.0,0.7,r)*vC.a); }`;
  const CO_VS = `layout(location=0) in vec2 uv; uniform mat4 uVP; uniform vec3 uR,uU; uniform float uS; out vec2 q; void main(){ q=vec2(uv.x*2.0-1.0,uv.y); gl_Position=uVP*vec4((uR*q.x+uU*q.y)*uS,1.0);} `;
  const CO_FS = `in vec2 q; uniform float uTime; out vec4 o; void main(){ float r=length(q); o=vec4(mix(vec3(1.0,0.62,0.30),vec3(1.0,0.95,0.82),exp(-r*7.0)),(exp(-r*4.6)*0.85+exp(-r*17.0)*1.2)*smoothstep(1.0,0.6,r)); }`;

  AW.run({
    colorMode: "rgb", props: { fontSize: 9, glow: 0.55, speed: 1, stars: 1 },
    init(s) {
      D = AsciiDeep(s, { gamma: 0.66, gain: 1.12, cut: 0.25 }); if (!D.ok) return;
      const rnd = AW.rng(99), gs = () => { let u = 0; for (let i = 0; i < 4; i++) u += rnd(); return (u - 2) * 0.86; }, A = [], K = [], NA = [], NK = [], N = Math.round(30000 * (+s.props.stars || 1));
      const arm = (r, k, w) => Math.log(r * 1.6 + 0.25) * 2.25 + k * Math.PI + gs() * w;
      for (let i = 0; i < N; i++) {
        const u = rnd(); let r, a, y, c, z = 0.6 + rnd() * rnd() * 1.3;
        if (u < 0.22) { r = Math.abs(gs()) * 0.75 + 0.02; a = rnd() * 6.283; y = gs() * 0.34 * Math.exp(-r * 0.9); c = [1, 0.70 + rnd() * 0.2, 0.40 + rnd() * 0.25]; }
        else if (u < 0.86) { r = 0.35 + Math.pow(rnd(), 0.72) * 4.2; a = arm(r, i & 1, 0.20 + 0.07 * r); y = gs() * 0.07; const h = rnd(); c = h < 0.09 ? [1, 0.32, 0.55] : h < 0.68 ? [0.42 + rnd() * 0.2, 0.62 + rnd() * 0.15, 1] : [1, 0.92, 0.80]; if (h < 0.05) z = 2.1; }
        else { r = Math.sqrt(rnd()) * 5; a = rnd() * 6.283; y = gs() * 0.16; c = [0.85, 0.80, 0.75]; }
        A.push(r, a, y, z); K.push(...c, rnd());
      }
      for (let i = 0; i < 520; i++) { const r = 0.5 + Math.pow(rnd(), 0.8) * 3.7, h = rnd(); NA.push(r, arm(r, i & 1, 0.24), gs() * 0.05, 26 + rnd() * 34); NK.push(...(h < 0.28 ? [0.95, 0.25, 0.50] : h < 0.8 ? [0.18, 0.36, 0.95] : [0.55, 0.30, 0.95]), rnd()); }
      S = { st: D.mesh({ 0: [A, 4], 1: [K, 4] }), ne: D.mesh({ 0: [NA, 4], 1: [NK, 4] }), co: D.grid(1, 1), B: D.program(AsciiDeep.BG_VS, BG), P: D.program(VS, FS), N: D.program(VS, FN), C: D.program(CO_VS, CO_FS) };
    },
    frame(s, t0) {
      if (!D.ok) return D.begin();
      const t = AsciiDeep.still ? t0 + 4 : t0, P = S, gl = D.gl, w = 0.5 - 0.5 * Math.cos(t * 0.052), R = 6.4 - 4.3 * w, el = 0.80 - 0.42 * Math.sin(t * 0.037 + 0.1), a = t * 0.035;
      const eye = [Math.sin(a) * Math.cos(el) * R, Math.sin(el) * R, Math.cos(a) * Math.cos(el) * R], at = [Math.sin(a + 1.2) * w * 1.1, 0, Math.cos(a + 1.2) * w * 1.1], up = M.norm([Math.sin(t * 0.03) * 0.35, 1, 0]), V = M.look(eye, at, up), VP = M.mul(M.persp(0.80, D.aspect, 0.03, 60), V), uR = [V[0], V[4], V[8]], uU = [V[1], V[5], V[9]], uF = [-V[2], -V[6], -V[10]];
      const b = { uVP: VP, uEye: eye, uTime: t, uAsp: D.aspect, uR, uU, uF, uPx: D.H * 0.017, uS: 1.25 };
      D.begin(); P.B.use().set(b); D.fullscreen(); D.add(true); gl.disable(gl.DEPTH_TEST);
      P.N.use().set(b).set({ uBright: 0.17 }); P.ne.draw(gl.POINTS); P.C.use().set(b); P.co.draw(); P.P.use().set(b).set({ uBright: 1.25 }); P.st.draw(gl.POINTS);
      gl.enable(gl.DEPTH_TEST); D.add(false); D.end();
    },
  });
})();
