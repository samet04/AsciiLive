// Schmetterlinge – bunte Falter flattern im Abendlicht über eine Blumenwiese. Echtes 3D.
(function () {
  "use strict";
  const AW = window.AsciiLive, M = AsciiDeep.M;
  let D, S;
  const LIT = AsciiDeep.NOISE + `uniform vec3 uEye; uniform float uTime; const vec3 SUN=normalize(vec3(-0.45,0.42,-0.80));
  vec3 lit(vec3 c, vec3 n, vec3 p, float thin){ vec3 v=normalize(uEye-p); if(dot(n,v)<0.0) n=-n; float f=max(dot(n,normalize(vec3(0.4,0.8,0.7))),0.0), b=pow(max(dot(-v,SUN),0.0),3.0); vec3 o=c*(0.16+0.62*f)+c*vec3(1.6,1.05,0.55)*thin*(0.35+0.9*b); float d=length(uEye-p); return mix(o,vec3(0.62,0.34,0.24),(1.0-exp(-pow(d/17.0,2.0)))*0.85); }`;
  const BG = AsciiDeep.NOISE + `in vec2 q; out vec4 o; uniform float uTime,uAsp,uYaw; void main(){ float x=q.x*uAsp+uYaw*2.2, y=q.y; vec3 c=mix(vec3(0.95,0.50,0.22),vec3(0.30,0.20,0.42),smoothstep(-0.15,0.75,y)); c=mix(c,vec3(0.10,0.12,0.32),smoothstep(0.55,1.15,y));
    float d=length(vec2(x+0.62,y-0.22)); c+=vec3(1.0,0.55,0.2)*exp(-d*2.4)*0.75; c=mix(c,vec3(1.25,1.05,0.70),smoothstep(0.155,0.145,d)); float w=fbm(vec2(x*1.3+uTime*0.012,y*5.0)); c+=vec3(0.75,0.32,0.22)*smoothstep(0.46,0.72,w)*smoothstep(0.0,0.4,y)*0.55;
    for(int i=0;i<3;i++){ float f=float(i), h=-0.02-f*0.085+0.13*fbm(vec2(x*(1.1+f*0.5)+f*9.0,f))+0.03*fbm(vec2(x*9.0,f+4.0)); c=mix(mix(vec3(0.55,0.28,0.30),vec3(0.13,0.13,0.15),(f+0.6)/3.0),c,smoothstep(h-0.012,h,y)); } c=mix(mix(vec3(0.03,0.05,0.03),vec3(0.20,0.17,0.10),smoothstep(-0.7,-0.1,y)),c,smoothstep(-0.10,-0.07,y)); o=vec4(c*0.82,1.0);} `;
  const GR_VS = `layout(location=0) in vec2 uv; layout(location=1) in vec4 g; layout(location=2) in vec2 k; uniform mat4 uVP; uniform float uTime; out vec3 vP; out vec3 vN; out float vU; out float vR; void main(){ float u=uv.x,h=g.w,sw=(sin(uTime*1.2+g.x*0.8+g.z*0.5)+0.5*sin(uTime*2.6+g.x*2.3))*0.13+(k.x-0.5)*0.8; vec3 d=vec3(cos(k.y),0.0,sin(k.y)); vec3 p=vec3(g.x,u*h,g.z)+vec3(sw,-0.12*u*abs(sw),(k.x-0.5)*0.4)*u*u*h+d*uv.y*0.026*(1.0-u*0.9)*(1.0+h); vP=p; vN=normalize(cross(d,vec3(sw*2.0*u,1.0,0.1))); vU=u; vR=k.x; gl_Position=uVP*vec4(p,1.0);} `;
  const GR_FS = LIT + `in vec3 vP; in vec3 vN; in float vU; in float vR; out vec4 o; void main(){ o=vec4(lit(mix(vec3(0.02,0.05,0.03),mix(vec3(0.16,0.36,0.12),vec3(0.45,0.44,0.14),vR),vU*vU),normalize(vN),vP,0.55*vU),1.0);} `;
  // Blütenkopf: Scheibe, deren Rand in Blütenblätter ausläuft
  const FL_VS = `layout(location=0) in vec2 uv; layout(location=1) in vec4 A; layout(location=2) in vec4 K; layout(location=3) in vec2 Z; uniform mat4 uVP; uniform float uTime; out vec3 vP; out vec3 vN; out vec2 vQ; out vec4 vK; void main(){ float a=uv.y*3.14159,u=uv.x,n=Z.x,m=pow(abs(cos(a*n*0.5)),0.7); float r=u*mix(1.0,0.34+0.66*m,smoothstep(0.25,0.5,u)); vec3 l=vec3(cos(a)*r, Z.y*u*u-0.06*m*u, sin(a)*r)*A.w; float t=0.75; l=vec3(l.x, l.y*cos(t)-l.z*sin(t), l.y*sin(t)+l.z*cos(t)); float sw=(sin(uTime*1.2+A.x*0.8+A.z*0.5)+0.5*sin(uTime*2.6+A.x*2.3))*0.10*A.y; vP=A.xyz+l+vec3(sw,0.0,0.0); vN=normalize(vec3(-cos(a)*Z.y,cos(t),sin(t)-sin(a)*Z.y)); vQ=vec2(u,m); vK=K; gl_Position=uVP*vec4(vP,1.0);} `;
  const FL_FS = LIT + `in vec3 vP; in vec3 vN; in vec2 vQ; in vec4 vK; out vec4 o; void main(){ float u=vQ.x; vec3 c=vK.rgb*(0.45+0.75*u)*(0.6+0.4*vQ.y); c=mix(vec3(1.0,0.72,0.12)*(0.6+0.5*vn(vP.xy*60.0)),c,smoothstep(0.24,0.30,u)); o=vec4(lit(c,normalize(vN),vP,0.5*smoothstep(0.2,0.6,u)),1.0);} `;
  const ST_FS = LIT + `in vec3 vP; in vec3 vN; in vec4 vK; in vec2 vQ; out vec4 o; void main(){ o=vec4(lit(vK.rgb,normalize(vN),vP,0.15),1.0);} `;
  const PATH = `vec3 path(vec4 A,float t){ float s=A.x; return vec3(sin(t*0.21*A.z+s*6.3)*3.6*(0.55+0.45*sin(s*9.0))+(fract(s*7.0)-0.5)*4.2+sin(t*0.9+s*30.0)*0.28, 1.75+(fract(s*13.0)-0.35)*1.35+sin(t*0.37*A.z+s*17.0)*0.42+sin(t*1.7+s*50.0)*0.11, A.y+cos(t*0.17*A.z+s*11.0)*1.3); }
  float flap(vec4 A,float t){ float g=smoothstep(0.35,0.75,sin(t*0.6*A.z+A.x*40.0)); return mix(sin(t*(9.0+3.0*A.z)+A.x*60.0)*0.95+0.30, 0.42+0.10*sin(t*2.0+A.x*9.0), g); }
  void frame3(vec4 A,out vec3 c,out vec3 d,out vec3 s,out vec3 u){ c=path(A,uTime); vec3 v=path(A,uTime+0.2)-path(A,uTime-0.1); d=normalize(vec3(v.x,v.y*0.25+0.10,v.z*0.6)+vec3(1e-4)); d=normalize(d+vec3(0.0,0.55,0.0)); s=normalize(cross(d,vec3(0.0,0.25,1.0))); u=cross(s,d); if(u.y<0.0&&u.z<0.0){u=-u; s=-s;} c.y-=0.07*flap(A,uTime)*A.w; }`;
  const WI_VS = `layout(location=0) in vec2 uv; layout(location=1) in vec4 A; layout(location=2) in vec4 K; uniform mat4 uVP; uniform float uTime;` + PATH + `out vec3 vP; out vec3 vN; out vec2 vQ; out vec4 vK; void main(){ vec3 c,d,s,u; frame3(A,c,d,s,u); float side=K.y, f=flap(A,uTime-0.05*(1.0-uv.y)*0.5), x=uv.x*1.12, y=uv.y*1.05, bend=f+0.35*cos(uTime*(9.0+3.0*A.z)+A.x*60.0)*x*x*0.5; vec3 o=s*side*cos(bend)+u*sin(bend); vP=c+(o*x+d*y*0.95)*A.w; vN=normalize(cross(o,d)); vQ=vec2(x,y); vK=K; gl_Position=uVP*vec4(vP,1.0);} `;
  const WI_FS = LIT + `in vec3 vP; in vec3 vN; in vec2 vQ; in vec4 vK; out vec4 o; float el(vec2 p,vec2 c,vec2 r,float a){ p-=c; p=vec2(cos(a)*p.x+sin(a)*p.y,-sin(a)*p.x+cos(a)*p.y)/r; return length(p); }
    void main(){ vec2 p=vQ; float f=el(p,vec2(0.52,0.40),vec2(0.62,0.33),0.62), h=el(p,vec2(0.38,-0.36),vec2(0.45,0.37),-0.75); h=min(h,el(p,vec2(0.42,-0.80),vec2(0.05,0.22),0.12)+step(vK.x,1.5)*9.0); float e=min(f,h); if(e>1.0) discard;
      float a=atan(p.y,p.x+0.06), r=length(p), vein=smoothstep(0.10,0.02,abs(sin(a*8.0+(f<h?0.4:0.0)))*r), edge=smoothstep(0.72,0.86,e), sp=length(vec2(fract(a*4.6)-0.5,(e-0.90)*7.0)); int k=int(vK.x+0.5); vec3 c;
      if(k==0) c=mix(vec3(1.0,0.36,0.04),vec3(1.0,0.60,0.10),r); else if(k==1) c=mix(vec3(0.02,0.30,1.0),vec3(0.20,0.85,1.0),smoothstep(0.1,0.8,r)); else if(k==2) c=mix(vec3(1.0,0.90,0.35),vec3(1.0,0.75,0.15),r); else if(k==3) c=mix(vec3(0.95,0.95,0.90),vec3(1.0,0.75,0.85),r); else c=mix(vec3(0.75,0.12,0.55),vec3(0.95,0.45,0.90),r);
      if(k==0||k==2) c*=1.0-0.85*vein; else c*=1.0-0.4*vein; c=mix(c,vec3(0.03,0.02,0.03),edge); c=mix(c,vec3(1.0,0.95,0.85),smoothstep(0.30,0.18,sp)*step(0.8,e)*0.9); float ey=length(p-vec2(0.55,-0.42)); if(k==4||k==1) c=mix(mix(vec3(1.0,0.8,0.3),vec3(0.05,0.03,0.12),smoothstep(0.075,0.06,ey)),c,smoothstep(0.10,0.115,ey)); o=vec4(lit(c*1.25,normalize(vN),vP,0.55*(1.0-edge)),1.0);} `;
  const BO_VS = `layout(location=0) in vec2 uv; layout(location=1) in vec4 A; uniform mat4 uVP; uniform float uTime;` + PATH + `out vec3 vP; out vec3 vN; out vec4 vK; out vec2 vQ; void main(){ vec3 c,d,s,u; frame3(A,c,d,s,u); float a=uv.y*3.14159, y=mix(0.52,-0.62,uv.x), r=0.055*pow(sin(3.14159*clamp(uv.x*0.94+0.03,0.0,1.0)),0.6)*(1.0+0.45*exp(-pow((uv.x-0.36)*9.0,2.0))); vN=s*cos(a)+u*sin(a); vP=c+(d*y+vN*r)*A.w; vK=vec4(0.10,0.07,0.06,1.0); vQ=uv; gl_Position=uVP*vec4(vP,1.0);} `;
  const DO_VS = `layout(location=0) in vec4 d; uniform mat4 uVP; uniform float uTime,uPx; out float vA; void main(){ vec3 p=d.xyz+vec3(sin(uTime*0.2+d.w*40.0)*0.8+mod(uTime*0.12+d.w*9.0,2.0),sin(uTime*0.31+d.w*21.0)*0.35,0.0); gl_Position=uVP*vec4(p,1.0); vA=0.35+0.65*pow(0.5+0.5*sin(uTime*(0.7+d.w)+d.w*60.0),2.0); gl_PointSize=max(1.0,uPx/gl_Position.w);} `;
  const DO_FS = `in float vA; out vec4 o; void main(){ float r=length(gl_PointCoord-0.5)*2.0; o=vec4(1.0,0.80,0.45,max(0.0,1.0-r*r)*vA*0.7);} `;

  AW.run({
    colorMode: "rgb", props: { fontSize: 9, glow: 0.4, speed: 1, count: 16 },
    init(s) {
      D = AsciiDeep(s, { gamma: 0.82, gain: 1.05, cut: 0.25 }); if (!D.ok) return;
      const rnd = AW.rng(33), g = [], k = [], fa = [], fk = [], fz = [], st = [], wa = [], wk = [], ba = [], dots = [];
      for (let i = 0; i < 6500; i++) { const z = 3.4 - Math.pow(rnd(), 0.8) * 13; g.push((rnd() * 2 - 1) * (7.2 - z * 0.95), 0, z, 0.25 + rnd() * rnd() * 0.6); k.push(rnd(), rnd() * 6.28); }
      const C = [[1, 0.25, 0.18], [1, 1, 0.95], [0.45, 0.45, 1], [1, 0.45, 0.75], [1, 0.8, 0.2], [0.75, 0.35, 0.95]];
      for (let i = 0; i < 300; i++) { const z = 2.4 - Math.pow(rnd(), 0.7) * 9, x = (rnd() * 2 - 1) * (5.4 - z * 0.95), h = 0.5 + rnd() * 0.75, c = (rnd() * 6) | 0; fa.push(x, h, z, 0.13 + rnd() * 0.12); fk.push(...C[c], rnd()); fz.push([5, 13, 8, 5, 11, 6][c], [0.35, 0.05, 0.3, 0.4, 0.1, 0.45][c]); st.push([[x, 0, z, 0.014], [x, h, z, 0.010], [0.14, 0.32, 0.12, 1]]); }
      const n = Math.round(AW.clamp(+s.props.count || 16, 3, 40));
      for (let i = 0; i < n; i++) { const A = [fr(i * 0.618 + 0.17), i < 4 ? 2.1 + i * 0.35 : 1.6 - rnd() * 5, 0.75 + rnd() * 0.6, (i < 4 ? 0.42 : 0.36) * (0.85 + rnd() * 0.3)], ty = i % 5; ba.push(...A); for (const sd of [-1, 1]) { wa.push(...A); wk.push(ty, sd, 0, 0); } }
      for (let i = 0; i < 150; i++) dots.push((rnd() * 2 - 1) * 7, 0.4 + rnd() * 2.8, 3 - rnd() * 8, rnd());
      S = { gr: D.grid(4, 1, { 1: [g, 4, true], 2: [k, 2, true] }), fl: D.grid(7, 52, { 1: [fa, 4, true], 2: [fk, 4, true], 3: [fz, 2, true] }), st: D.tubes(st, 4), wi: D.grid(8, 10, { 1: [wa, 4, true], 2: [wk, 4, true] }), bo: D.grid(10, 6, { 1: [ba, 4, true] }), dots: D.mesh({ 0: [dots, 4] }),
        B: D.program(AsciiDeep.BG_VS, BG), G: D.program(GR_VS, GR_FS), F: D.program(FL_VS, FL_FS), T: D.program(AsciiDeep.TUBE_VS, ST_FS), W: D.program(WI_VS.replace("uv.x*1.12", "uv.x*1.12"), WI_FS), K: D.program(BO_VS, ST_FS), O: D.program(DO_VS, DO_FS) };
    },
    frame(s, t0) {
      if (!D.ok) return D.begin();
      const t = AsciiDeep.still ? t0 + 5 : t0, P = S, yaw = Math.sin(t * 0.05) * 0.22, eye = [Math.sin(yaw) * 7, 1.55 + Math.sin(t * 0.06) * 0.2, Math.cos(yaw) * 7], b = { uVP: M.mul(M.persp(0.66, D.aspect, 0.2, 40), M.look(eye, [0, 1.42, -0.5])), uEye: eye, uTime: t, uAsp: D.aspect, uYaw: yaw, uSway: 0.05, uPx: D.H * 0.09 };
      D.begin(); P.B.use().set(b); D.fullscreen(); P.G.use().set(b); P.gr.draw(); P.T.use().set(b); P.st.draw(); P.F.use().set(b); P.fl.draw(); P.K.use().set(b); P.bo.draw(); P.W.use().set(b); P.wi.draw();
      D.add(true); P.O.use().set(b); P.dots.draw(D.gl.POINTS); D.add(false); D.end();
    },
  });
  const fr = (v) => v - Math.floor(v);
})();
