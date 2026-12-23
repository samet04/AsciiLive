// Korallenriff – Fischschwärme ziehen über bunte Korallen, Sonnenlicht tanzt auf dem Sand. Echtes 3D.
(function () {
  "use strict";
  const AW = window.AsciiLive, M = AsciiDeep.M;
  let D, S;
  const FLOOR = `float gy(vec2 p){ return -1.75 + 0.55*fbm(p*0.35) + 0.9*smoothstep(1.0,7.0,abs(p.x)-1.0+p.y*0.15)*0.8 + 0.7*smoothstep(-1.0,-8.0,p.y); }`;
  const WATER = AsciiDeep.NOISE + `uniform vec3 uEye; uniform float uTime; const vec3 SUN=normalize(vec3(0.25,1.0,0.25));
  float caus(vec2 p){ float a=vn(p*1.7+vec2(uTime*0.35,uTime*0.2)), b=vn(p*1.7+vec2(-uTime*0.3,uTime*0.27)+9.0); return pow(1.0-abs(a-b),9.0); }
  vec3 water(vec3 c, vec3 n, vec3 p){ float l=max(dot(n,SUN),0.0)*0.8+0.2; vec3 o=c*(l*1.0+0.30+1.0*caus(p.xz+p.y*0.4)*max(n.y,0.0)); float d=length(uEye-p); o*=exp(-d*vec3(0.040,0.014,0.008)); return mix(o, vec3(0.015,0.16,0.26), 1.0-exp(-pow(d/16.5,2.0))); }`;
  const BG = `in vec2 q; out vec4 o; uniform float uTime,uAsp; void main(){ float y=q.y*0.5+0.5; vec3 c=mix(vec3(0.012,0.13,0.22),vec3(0.05,0.40,0.52),pow(y,1.6)); vec2 p=vec2(q.x*uAsp-0.4,1.7-q.y); float a=atan(p.x,p.y), r=pow(0.5+0.5*sin(a*19.0+uTime*0.21),3.0)+pow(0.5+0.5*sin(a*31.0-uTime*0.27+1.0),4.0); c+=vec3(0.18,0.34,0.32)*r*pow(y,1.6)*exp(-abs(a)*1.1)*0.42; o=vec4(c,1.0);} `;
  const FL_VS = AsciiDeep.NOISE + FLOOR + `layout(location=0) in vec2 uv; uniform mat4 uVP; out vec3 vP; out vec3 vN; void main(){ vec2 p=vec2(uv.y*11.0, mix(6.0,-12.0,uv.x)); float e=0.1; vN=normalize(vec3(gy(p-vec2(e,0))-gy(p+vec2(e,0)),2.0*e,gy(p-vec2(0,e))-gy(p+vec2(0,e)))); vP=vec3(p.x,gy(p),p.y); gl_Position=uVP*vec4(vP,1.0);} `;
  const FL_FS = WATER + `in vec3 vP; in vec3 vN; out vec4 o; void main(){ float r=vn(vP.xz*7.0); vec3 c=mix(vec3(0.44,0.37,0.25),vec3(0.22,0.15,0.19),smoothstep(0.45,0.7,vn(vP.xz*0.9+4.0))); o=vec4(water(c*(0.7+0.5*r),normalize(vN),vP),1.0);} `;
  const CO_FS = WATER + `in vec3 vP; in vec3 vN; in vec4 vK; in vec2 vQ; out vec4 o; void main(){ float r=vn(vP.xy*16.0+vP.z*9.0); o=vec4(water(vK.rgb*(0.55+0.65*r)*(0.55+0.65*vK.w+vQ.x*0.25),normalize(vN),vP),1.0);} `;
  const BR_VS = `layout(location=0) in vec2 uv; layout(location=1) in vec4 A; layout(location=2) in vec4 K; uniform mat4 uVP; out vec3 vP; out vec3 vN; out vec4 vK; out vec2 vQ; void main(){ float a=uv.y*3.14159, f=uv.x*1.75; vec3 n=vec3(sin(f)*cos(a),cos(f),sin(f)*sin(a)); float w=sin(a*7.0+sin(f*9.0)*2.6)*sin(f*13.0+cos(a*5.0)*2.0); vP=A.xyz+n*vec3(1.0,0.72,1.0)*A.w*(1.0+0.035*w); vN=normalize(n+w*0.22*vec3(sin(a*3.0),0.0,cos(a*3.0))); vK=vec4(K.rgb*(0.75+0.45*w),K.w); vQ=vec2(0.5); gl_Position=uVP*vec4(vP,1.0);} `;
  // Seeanemonen und Fächer: Bänder, die in der Strömung schwingen
  const AN_VS = `layout(location=0) in vec2 uv; layout(location=1) in vec4 A; layout(location=2) in vec4 K; uniform mat4 uVP; uniform vec3 uEye; uniform float uTime; out vec3 vP; out vec3 vN; out vec4 vK; out vec2 vQ;
  vec3 f(float u){ float r=0.05+0.34*u*K.w; vec3 p=A.xyz+vec3(cos(A.w)*r,u*0.62*(0.7+0.3*K.w),sin(A.w)*r); p.x+=(sin(uTime*1.1+A.x*2.0+A.w)+0.6)*u*u*0.17; p.z+=cos(uTime*0.9+A.w*2.0)*u*u*0.11; return p; }
  void main(){ vec3 p=f(uv.x),d=normalize(f(uv.x+0.05)-p),s=normalize(cross(d,uEye-p)); vN=normalize(uEye-p+vec3(0,2,0)); vP=p+s*uv.y*0.034*(1.0+0.7*smoothstep(0.8,1.0,uv.x)); vK=vec4(mix(K.rgb,vec3(1.0,0.95,0.8),smoothstep(0.78,1.0,uv.x)),1.0); vQ=uv; gl_Position=uVP*vec4(vP,1.0);} `;
  const FI_VS = `layout(location=0) in vec2 uv; layout(location=1) in vec4 A; layout(location=2) in vec4 K; uniform mat4 uVP; uniform float uTime; out vec3 vP; out vec3 vN; out vec3 vL; out float vS; out float vR;
  vec3 path(float s,float t){ float w=0.16+0.03*s; return vec3(sin(t*w+s*2.5)*4.6, 0.25+sin(t*w*1.7+s*1.3)*0.85+0.22*s*sin(s*5.0), -1.2+cos(t*w*0.9+s*1.7)*1.9-0.35*s); }
  void main(){ float s=K.x, t=uTime-A.x*0.55; vec3 c=path(s,t), d=normalize(path(s,t+0.15)-c), sd=normalize(cross(vec3(0,1,0),d)), up=cross(d,sd);
    float br=1.0+0.25*sin(uTime*0.5+s*3.0); c+=sd*(A.z*br+sin(uTime*1.3+K.z*40.0)*0.05)+vec3(0,1,0)*(A.y*br+cos(uTime*1.1+K.z*33.0)*0.05);
    float u=uv.x,a=uv.y*3.14159, tail=smoothstep(0.74,0.80,u), H=mix(pow(sin(3.14159*pow(min(u/0.80,1.0),0.62)),0.8)*0.33+0.03, 0.04+0.30*smoothstep(0.78,1.0,u), tail)*K.w, W=(1.0-tail*0.92)*0.115*sin(3.14159*pow(min(u/0.82,1.0),0.55))+0.006;
    float fin=0.16*smoothstep(0.92,1.0,sin(a))*smoothstep(0.15,0.4,u)*smoothstep(0.75,0.6,u); vec3 l=vec3(u-0.4, sin(a)*(H+fin), cos(a)*W); l.z+=sin(u*4.2-uTime*(7.0+K.z*3.0)+K.z*50.0)*0.085*u*u; l*=K.y; vP=c-d*l.x+up*l.y+sd*l.z; vN=normalize(sd*cos(a)+up*sin(a)*0.5); vL=vec3(u,sin(a),cos(a)); vS=s; vR=K.z; gl_Position=uVP*vec4(vP,1.0);} `;
  const FI_FS = WATER + `in vec3 vP; in vec3 vN; in vec3 vL; in float vS; in float vR; out vec4 o; void main(){ float u=vL.x,y=vL.y; vec3 c; int k=int(vS+0.5);
    if(k==0){ c=vec3(1.0,0.42,0.06); float b=min(min(abs(u-0.24),abs(u-0.48)),abs(u-0.74)); c=mix(vec3(1.0),c,smoothstep(0.035,0.05,b)); c*=0.25+0.75*smoothstep(0.045,0.075,b)+0.75*(1.0-smoothstep(0.03,0.045,b)); }
    else if(k==1) c=mix(vec3(1.0,0.86,0.12),vec3(1.0,0.97,0.6),smoothstep(0.2,-0.6,y)); else if(k==2) c=mix(vec3(0.05,0.22,0.95),vec3(1.0,0.85,0.1),smoothstep(0.78,0.84,u))*(1.0-0.75*smoothstep(0.14,0.05,abs(y-0.35+u*0.3))*step(u,0.75));
    else if(k==3) c=mix(vec3(0.75,0.9,1.0),vec3(0.35,0.5,0.75),smoothstep(-0.2,0.7,y))+vec3(0.6,0.2,0.3)*smoothstep(0.12,0.0,abs(y)); else c=mix(vec3(1.0,0.3,0.55),vec3(0.55,0.2,0.95),smoothstep(0.2,0.75,u));
    float e=length(vec2((u-0.10)*1.0,(y-0.25)*0.13)); c=mix(vec3(0.0),c,smoothstep(0.016,0.026,e)); vec3 n=normalize(vN); if(dot(n,uEye-vP)<0.0) n=-n; o=vec4(water(c*1.5,normalize(n+vec3(0,0.45,0)),vP),1.0);} `;
  const BU_VS = `layout(location=0) in vec4 d; uniform mat4 uVP; uniform float uTime,uPx; out float vA; void main(){ float l=fract(uTime*(0.06+0.05*d.w)+d.y); vec3 p=vec3(d.x+sin(uTime*1.4+d.w*40.0)*0.10,-1.5+l*5.0,d.z); gl_Position=uVP*vec4(p,1.0); vA=smoothstep(0.0,0.05,l)*smoothstep(1.0,0.8,l); gl_PointSize=max(2.0,uPx*(0.5+d.w)/gl_Position.w);} `;
  const BU_FS = `in float vA; out vec4 o; void main(){ vec2 p=gl_PointCoord-0.5; float r=length(p)*2.0; o=vec4(vec3(0.75,0.97,1.0),(smoothstep(1.0,0.85,r)*smoothstep(0.45,0.85,r)*0.7+smoothstep(0.3,0.0,length(p+vec2(0.15)))*0.9)*vA); }`;

  AW.run({
    colorMode: "rgb", props: { fontSize: 9, glow: 0.4, speed: 1, fish: 1 },
    init(s) {
      D = AsciiDeep(s, { gamma: 0.8, gain: 1.1, cut: 0.2 }); if (!D.ok) return;
      const rnd = AW.rng(12), T = [], B = [[], []], A = [[], []], F = [[], []], bub = [];
      // gleiche Höhe wie im Shader (Wertrauschen nachgebaut)
      const fr = (v) => v - Math.floor(v), h2 = (x, y) => fr(Math.sin(x * 127.1 + y * 311.7) * 43758.5453), vn = (x, y) => { const X = Math.floor(x), Y = Math.floor(y); let u = x - X, v = y - Y; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (h2(X, Y) * (1 - u) + h2(X + 1, Y) * u) * (1 - v) + (h2(X, Y + 1) * (1 - u) + h2(X + 1, Y + 1) * u) * v; };
      const ss = (a, b, x) => { x = AW.clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, gy = (x, z) => -1.75 + 0.55 * (vn(x * 0.35, z * 0.35) * 0.5 + vn(x * 0.35 * 2.03 + 7.1, z * 0.35 * 2.03 + 7.1) * 0.25 + 0.09) + 0.72 * ss(1, 7, Math.abs(x) - 1 + z * 0.15) + 0.7 * ss(-1, -8, z);
      const COL = [[1, 0.28, 0.30], [1, 0.55, 0.18], [0.85, 0.30, 0.85], [0.95, 0.80, 0.30], [0.35, 0.60, 1], [1, 0.45, 0.65], [0.45, 0.85, 0.55]];
      const spot = (i, n) => { const x = ((i + 0.5) / n * 2 - 1) * 8.5 + (rnd() - 0.5) * 0.7, z = 1.1 - rnd() * 6.6 - (Math.abs(x) < 2.2 ? 1.2 : 0); return [x, gy(x, z) - 0.05, z]; };
      const grow = (p, d, len, r, lv, c) => { const q = p.map((v, i) => v + d[i] * len); T.push([[...p, r], [...q, r * 0.72], [...c, lv ? 0.35 : 1]]); if (!lv) return; const n = 2 + (rnd() < 0.45 ? 1 : 0); for (let i = 0; i < n; i++) grow(q, M.norm([d[0] + (rnd() - 0.5) * 1.35, d[1] + 0.12 + rnd() * 0.35, d[2] + (rnd() - 0.5) * 1.35]), len * (0.72 + rnd() * 0.2), r * 0.74, lv - 1, c); };
      for (let i = 0; i < 26; i++) { const p = spot(i, 26), c = COL[(rnd() * 7) | 0]; for (let k = 0; k < 3; k++) grow(p, M.norm([(rnd() - 0.5) * 1.1, 1, (rnd() - 0.5) * 1.1]), 0.27 + rnd() * 0.18, 0.075, 3, c); }
      for (let i = 0; i < 12; i++) { const p = spot(i, 12), c = COL[(rnd() * 7) | 0], n = 5 + (rnd() * 5 | 0); for (let k = 0; k < n; k++) { const a = rnd() * 6.28, r = rnd() * 0.26, h = 0.3 + rnd() * 0.75; T.push([[p[0] + Math.cos(a) * r, p[1], p[2] + Math.sin(a) * r, 0.07 + rnd() * 0.03], [p[0] + Math.cos(a) * r * 1.6, p[1] + h, p[2] + Math.sin(a) * r * 1.6, 0.085 + rnd() * 0.03], [...c, 0.6]]); } } // Röhrenschwämme
      for (let i = 0; i < 17; i++) { const p = spot(i, 17); B[0].push(p[0], p[1], p[2], 0.2 + rnd() * 0.42); B[1].push(...COL[(rnd() * 7) | 0].map((v) => v * 0.85), rnd()); }
      for (let i = 0; i < 11; i++) { const p = spot(i, 11), c = COL[(rnd() * 7) | 0]; for (let k = 0; k < 46; k++) { A[0].push(p[0], p[1], p[2], rnd() * 6.28); A[1].push(...c, 0.2 + rnd() * 0.9); } }
      const f = s.props.fish == null ? 1 : +s.props.fish;
      [[18, 0.36, 0.95, 1.2], [44, 0.30, 1.0, 1.6], [26, 0.36, 0.9, 1.7], [150, 0.20, 0.7, 2.0], [46, 0.27, 0.85, 1.5]].forEach(([n, size, tall, sp], k) => { for (let i = 0; i < n * f; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * sp; F[0].push((rnd() - 0.5) * 3.4 * sp, Math.sin(a) * r * 0.62, Math.cos(a) * r, 0); F[1].push(k, size * (0.8 + rnd() * 0.4), rnd(), tall); } });
      for (let i = 0; i < 70; i++) { const g = i % 5; bub.push(-6 + g * 3 + (rnd() - 0.5) * 0.3, rnd(), -3 + g % 3 * 1.8, rnd()); }
      S = { floor: D.grid(110, 110), tubes: D.tubes(T, 6, 2), brain: D.grid(16, 40, { 1: [B[0], 4, true], 2: [B[1], 4, true] }), an: D.grid(9, 1, { 1: [A[0], 4, true], 2: [A[1], 4, true] }), fish: D.grid(22, 12, { 1: [F[0], 4, true], 2: [F[1], 4, true] }), bub: D.mesh({ 0: [bub, 4] }),
        B: D.program(AsciiDeep.BG_VS, BG), L: D.program(FL_VS, FL_FS), C: D.program(AsciiDeep.TUBE_VS, CO_FS), R: D.program(BR_VS, CO_FS), A: D.program(AN_VS, CO_FS), F: D.program(FI_VS, FI_FS), U: D.program(BU_VS, BU_FS) };
    },
    frame(s, t0) {
      if (!D.ok) return D.begin();
      const t = AsciiDeep.still ? t0 + 6 : t0, P = S, yaw = Math.sin(t * 0.06) * 0.30, eye = [Math.sin(yaw) * 6.6, 0.45 + Math.sin(t * 0.047) * 0.35, Math.cos(yaw) * 6.6 - 0.6], b = { uVP: M.mul(M.persp(0.70, D.aspect, 0.2, 40), M.look(eye, [Math.sin(t * 0.04) * 0.5, -0.25, -1.6])), uEye: eye, uTime: t, uAsp: D.aspect, uSway: 0, uPx: D.H * 0.13 };
      D.begin(); P.B.use().set(b); D.fullscreen();
      P.L.use().set(b); P.floor.draw(); P.C.use().set(b); P.tubes.draw(); P.R.use().set(b); P.brain.draw(); P.A.use().set(b); P.an.draw(); P.F.use().set(b); P.fish.draw();
      D.add(true); P.U.use().set(b); P.bub.draw(D.gl.POINTS); D.add(false); D.end();
    },
  });
})();
