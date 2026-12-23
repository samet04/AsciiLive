// Neonstadt – endloser Flug durch eine Stadt bei Nacht: leuchtende Fenster, Reklamen, fliegende Autos und Spiegelungen auf nasser Straße.
(function () {
  "use strict";
  const AW = window.AsciiLive, M = AsciiDeep.M;
  let D, S;
  const L = 72;
  const FOG = AsciiDeep.NOISE + `uniform vec3 uEye; uniform float uTime,uFlip; vec3 fog(vec3 c,vec3 p){ float d=length(uEye-p); vec3 f=mix(vec3(0.085,0.024,0.115),vec3(0.016,0.022,0.065),clamp(abs(p.y)*0.085,0.0,1.0)); return mix(c,f,1.0-exp(-pow(d/40.0,2.0)))*mix(1.0,0.55,uFlip); }`;
  const LOOP = `float lz(float z){ return uEye.z+6.0-mod(uEye.z+6.0-z,${L}.0); }`;
  const BX_VS = `layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 A; layout(location=3) in vec4 K; uniform mat4 uVP; uniform vec3 uEye; uniform float uFlip; out vec3 vP; out vec3 vW; out vec3 vN; out vec3 vL; flat out vec4 vK; flat out vec3 vZ;` + LOOP + `void main(){ vec3 s=vec3(A.z,K.x,A.w); vW=vec3(A.x,0.0,lz(A.y))+p*s*vec3(0.5,1.0,0.5); vP=vW; if(uFlip>0.5) vP.y=-vP.y; vN=n; vL=(p*vec3(0.5,1.0,0.5)+vec3(0.5,0.0,0.5))*s; vK=K; vZ=s; gl_Position=uVP*vec4(vP,1.0);} `;
  const BX_FS = FOG + `in vec3 vP; in vec3 vW; in vec3 vN; in vec3 vL; flat in vec4 vK; flat in vec3 vZ; out vec4 o; vec3 hue(float h){ return clamp(abs(fract(h+vec3(0.0,0.667,0.333))*6.0-3.0)-1.0,0.0,1.0); }
  void main(){ vec3 c=vec3(0.022,0.024,0.050); vec3 nc=mix(vec3(1.0,0.12,0.55),mix(vec3(0.10,0.75,1.0),vec3(1.0,0.55,0.10),step(0.72,vK.z)),step(0.38,vK.z)); if(abs(vN.y)<0.5){ float u=abs(vN.x)>0.5?vL.z:vL.x, w=abs(vN.x)>0.5?vZ.z:vZ.x, y=vL.y; vec2 g=vec2(u/0.34,y/0.42),i=floor(g),f=fract(g); float r=h2(i+vK.w*91.0+vN.xz*7.0), on=step(0.52+0.25*vK.y,r)*step(0.06,sin(uTime*0.15*(0.4+r)+r*60.0)+1.0); float m=step(0.16,f.x)*step(f.x,0.84)*step(0.22,f.y)*step(f.y,0.80); vec3 wc=mix(vec3(1.0,0.72,0.34),mix(vec3(0.55,0.80,1.0),nc,step(0.93,fract(r*17.0))),step(0.62,fract(r*9.0))); c+=wc*m*(on*(0.55+0.45*fract(r*31.0))+0.025);
      float e=min(u,w-u), t=vZ.y-y; c+=nc*(smoothstep(0.10,0.03,e)*step(vK.y,0.45)*0.95+smoothstep(0.12,0.04,t)*1.1);
      // Leuchtreklame an manchen Fassaden zur Straße
      if(vK.y>0.55&&abs(vN.x)>0.5){ vec2 q=vec2((u-w*0.5)/0.62,(y-vZ.y*0.52)/1.55); if(max(abs(q.x),abs(q.y))<1.0){ vec3 sc=hue(vK.w+0.1*sin(uTime*0.2)); float b=smoothstep(0.86,0.90,max(abs(q.x),abs(q.y))), k=floor((q.y+1.0)*3.5), gl=step(0.45,h2(vec2(floor((q.x+1.0)*3.0),k+floor(uTime*0.7+vK.w*9.0)*3.0)))*step(abs(fract((q.y+1.0)*3.5)-0.5),0.33); c=sc*(b*1.1+gl*0.95+0.16)*(0.85+0.15*sin(uTime*13.0+vK.w*40.0)*step(0.8,vK.w)); } } }
    else { c=vec3(0.03,0.03,0.06)+nc*0.12; vec2 b=min(vL.xz,vZ.xz-vL.xz); c+=nc*smoothstep(0.12,0.04,min(b.x,b.y)); }
    o=vec4(fog(c,vP),1.0);} `;
  const ST_VS = `layout(location=0) in vec2 uv; uniform mat4 uVP; uniform vec3 uEye; out vec3 vP; void main(){ vP=vec3(uv.y*26.0,0.0,uEye.z+4.0-uv.x*76.0); gl_Position=uVP*vec4(vP,1.0);} `;
  const ST_FS = FOG + `in vec3 vP; out vec4 o; void main(){ float x=abs(vP.x), w=vn(vP.xz*vec2(2.0,0.9)); vec3 c=vec3(0.012,0.014,0.030)*(0.6+w); c+=vec3(0.10,0.65,1.0)*smoothstep(0.07,0.02,abs(x-2.05))*0.9; c+=vec3(1.0,0.85,0.5)*smoothstep(0.06,0.02,x)*step(fract(vP.z*0.4),0.45)*0.55; o=vec4(fog(c,vP),1.0);} `;
  const CR_VS = `layout(location=0) in vec2 uv; layout(location=1) in vec4 A; layout(location=2) in vec4 K; uniform mat4 uVP; uniform vec3 uEye; uniform float uTime,uFlip; out vec3 vP; out vec3 vC; out vec2 vQ;` + LOOP + `void main(){ float dir=K.y; vec3 c=vec3(A.x,A.y+sin(uTime*0.8+K.x*30.0)*0.08,lz(A.z+uTime*A.w*dir)); float a=uv.y*3.14159, u=uv.x, r=sin(3.14159*pow(clamp(u,0.001,0.999),0.7)); vP=c+vec3(cos(a)*0.26*r,sin(a)*0.13*r+0.05*r*step(0.0,sin(a)),(u-0.5)*1.05*-dir); if(uFlip>0.5) vP.y=-vP.y; vC=mix(vec3(0.10,0.11,0.16),vec3(0.35,0.10,0.14),step(0.6,K.x)); vQ=vec2(u,sin(a)); gl_Position=uVP*vec4(vP,1.0);} `;
  const CR_FS = FOG + `in vec3 vP; in vec3 vC; in vec2 vQ; out vec4 o; void main(){ vec3 c=vC*(0.5+0.5*vQ.y); c=mix(c,vec3(1.0,0.96,0.82)*1.3,smoothstep(0.14,0.06,vQ.x)); c=mix(c,vec3(1.0,0.10,0.14)*1.3,smoothstep(0.86,0.94,vQ.x)); c+=vec3(0.1,0.7,1.0)*smoothstep(-0.55,-0.8,vQ.y)*0.9; c+=vec3(0.25,0.4,0.6)*smoothstep(0.5,0.8,vQ.y)*step(0.25,vQ.x)*step(vQ.x,0.6); o=vec4(fog(c,vP),1.0);} `;
  const TR_VS = CR_VS.replace("out vec3 vC; out vec2 vQ;", "out vec3 vC; out vec2 vQ; uniform float uFront;").replace(/float a=uv\.y[\s\S]*?\*-dir\);/, "float u=uv.x; vP=c+vec3(uv.y*0.17*(1.0-u*0.6),0.02,-dir*(mix(0.45,3.4,u)));").replace("vC=mix(vec3(0.10,0.11,0.16),vec3(0.35,0.10,0.14),step(0.6,K.x)); vQ=vec2(u,sin(a));", "vC=vec3(1.0,0.14,0.18); vQ=uv;");
  const TR_FS = FOG + `in vec3 vP; in vec3 vC; in vec2 vQ; out vec4 o; void main(){ o=vec4(fog(vC,vP),(1.0-vQ.x)*(1.0-abs(vQ.y))*0.55);} `;
  const SK = AsciiDeep.NOISE + `in vec2 q; out vec4 o; uniform float uTime,uAsp; void main(){ float y=q.y*0.5+0.5; vec3 c=mix(vec3(0.12,0.032,0.15),vec3(0.012,0.018,0.060),smoothstep(0.42,0.95,y)); float w=fbm(vec2(q.x*uAsp*1.4+uTime*0.01,q.y*4.0)); c+=vec3(0.12,0.03,0.12)*smoothstep(0.45,0.8,w); o=vec4(c,1.0);} `;

  AW.run({
    colorMode: "rgb", props: { fontSize: 9, glow: 0.6, speed: 1 },
    init(s) {
      D = AsciiDeep(s, { gamma: 0.70, gain: 1.12, cut: 0.25 }); if (!D.ok) return;
      const rnd = AW.rng(2077), A = [], K = [], CA = [], CK = [], p = [], n = [];
      const F = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [1, 0, 0], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, 1]]];
      for (const [N, U, V] of F) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const q = [0, 1, 2].map((i) => N[i] + U[i] * a + V[i] * b); p.push(q[0], (q[1] + 1) / 2, q[2]); n.push(...N); }
      for (const side of [-1, 1]) for (let row = 0; row < 5; row++) for (let z = 0; z < L - 1;) { const d = 2.2 + rnd() * 2.4, w = 2.2 + rnd() * 1.6; if (z + d > L) break; if (rnd() < 0.94) { A.push(side * (4.3 + row * 4.6 + (rnd() - 0.5) * 0.5 + w * 0.12), -z - d / 2, w + 0.6, d); K.push((row ? 6 : 4) + rnd() * rnd() * 13 + row * 1.2, rnd(), rnd(), rnd()); } z += d + 0.35 + (rnd() < 0.14 ? 2.2 : 0); }
      for (let i = 0; i < 34; i++) { const dir = i & 1 ? 1 : -1, lane = (i >> 1) % 4; CA.push(dir * -(0.55 + (lane & 1) * 0.75), [0.95, 1.9, 3.3, 4.6][lane] + rnd() * 0.15, -rnd() * L, dir > 0 ? 3.0 + lane : 5.5 + lane * 0.8); CK.push(rnd(), dir, 0, 0); }
      const at = { 1: [CA, 4, true], 2: [CK, 4, true] };
      S = { bx: D.mesh({ 0: [p, 3], 1: [n, 3], 2: [A, 4, true], 3: [K, 4, true] }), st: D.grid(60, 24), ca: D.grid(10, 10, at), tr: D.grid(5, 2, at), X: D.program(BX_VS, BX_FS), T: D.program(ST_VS, ST_FS), C: D.program(CR_VS, CR_FS), R: D.program(TR_VS, TR_FS), B: D.program(AsciiDeep.BG_VS, SK) };
    },
    frame(s, t0) {
      if (!D.ok) return D.begin();
      const t = AsciiDeep.still ? t0 + 3 : t0, P = S, gl = D.gl, z = -((t * 2.6) % (L * 500)), h = 3.1 + 1.55 * Math.sin(t * 0.09), x = Math.sin(t * 0.13) * 0.75, roll = -Math.cos(t * 0.13) * 0.055;
      const b = { uVP: M.mul(M.persp(1.0, D.aspect, 0.1, 90), M.look([x, h, z], [x * 0.3 + Math.sin(t * 0.05) * 0.9, h - 0.25 + 0.5 * Math.sin(t * 0.07), z - 7], [Math.sin(roll), Math.cos(roll), 0])), uEye: [x, h, z], uTime: t, uAsp: D.aspect };
      D.begin(); P.B.use().set(b); D.fullscreen();
      // erst die Spiegelwelt unter der Straße, darüber durchscheinend der nasse Asphalt
      for (const f of [1, 0]) { P.X.use().set(b).set({ uFlip: f }); P.bx.draw(); P.C.use().set(b).set({ uFlip: f }); P.ca.draw(); if (f) { D.add(true); P.T.use().set(b).set({ uFlip: 0 }); P.st.draw(); D.add(false); } }
      D.add(true); P.R.use().set(b).set({ uFlip: 0 }); P.tr.draw(); D.add(false); D.end();
    },
  });
})();
