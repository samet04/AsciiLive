// Kirschbaum im Jahreslauf – ein 3D-Baum blüht, trägt Laub, färbt sich bunt, wirft die Blätter ab und steht dann im Schnee.
(function () {
  "use strict";
  const AW = window.AsciiLive, M = AsciiDeep.M, rgb = AsciiDeep.rgb;
  let D, S;
  const LIT = AsciiDeep.NOISE + `uniform vec3 uEye,uFog,uSunC,uAmb; uniform float uTime,uSnow; const vec3 SUN=normalize(vec3(0.6,0.65,0.45));
  vec3 lit(vec3 c,vec3 n,vec3 p,float thin){ float l=max(dot(n,SUN),0.0), b=pow(max(dot(normalize(p-uEye),normalize(vec3(0.5,0.35,-0.8))),0.0),4.0); vec3 o=c*(uSunC*l*0.95+uAmb*(0.6+0.4*n.y))+c*uSunC*thin*(0.22+0.7*b); return mix(o,uFog,(1.0-exp(-pow(length(uEye-p)/19.0,2.0)))*0.9); }`;
  const BG = AsciiDeep.NOISE + `in vec2 q; out vec4 o; uniform float uTime,uAsp,uYaw; uniform vec3 uTop,uFog,uSunC; void main(){ float x=q.x*uAsp+uYaw*1.6,y=q.y; vec3 c=mix(uFog,uTop,smoothstep(-0.25,1.0,y)); float d=length(vec2(x-0.95,y-0.52)); c+=uSunC*exp(-d*2.6)*0.35; c=mix(c,uSunC*1.25,smoothstep(0.125,0.115,d)); float w=fbm(vec2(x*1.1+uTime*0.015,y*2.6)); c=mix(c,uSunC*0.9,smoothstep(0.45,0.75,w)*0.42);
    for(int i=0;i<2;i++){ float f=float(i),h=-0.02-f*0.10+(0.42-f*0.2)*pow(fbm(vec2(x*(0.8+f*0.5)+f*5.0+2.0,f)),1.2); vec3 m=mix(uFog,uTop*0.55,0.45+0.35*f); m=mix(m,vec3(0.92),smoothstep(0.10,0.02,h-y)*(1.0-f)*step(0.12,h)*0.7); c=mix(m,c,smoothstep(h-0.01,h,y)); } o=vec4(c,1.0);} `;
  const HILL = `float gy(vec2 p){ return -0.045*dot(p,p)*0.55+0.10*sin(p.x*0.7+1.0)*cos(p.y*0.6)-0.02; }`;
  const GR_VS = HILL + `layout(location=0) in vec2 uv; uniform mat4 uVP; out vec3 vP; out vec3 vN; void main(){ float r=uv.x*uv.x*11.0,a=uv.y*3.14159; vec2 p=vec2(cos(a),sin(a))*r; float e=0.1; vN=normalize(vec3(gy(p-vec2(e,0))-gy(p+vec2(e,0)),2.0*e,gy(p-vec2(0,e))-gy(p+vec2(0,e)))); vP=vec3(p.x,gy(p),p.y); gl_Position=uVP*vec4(vP,1.0);} `;
  const GR_FS = LIT + `in vec3 vP; in vec3 vN; uniform vec3 uGrass,uLitter; uniform float uCover; out vec4 o; void main(){ float r=vn(vP.xz*9.0),k=vn(vP.xz*vec2(14.0,17.0)+3.0),d=length(vP.xz); vec3 c=uGrass*(0.55+0.7*r); c=mix(c,uLitter*(0.7+0.5*r),step(1.0-uCover*smoothstep(4.2,0.8,d)*0.95,k)); c=mix(c,vec3(0.90,0.94,1.0)*(0.86+0.14*r),smoothstep(0.0,0.35,uSnow*1.35-r*0.35)); float sh=smoothstep(0.2,2.6,length((vP.xz-vec2(-0.9,-0.7))*vec2(1.0,1.25))); o=vec4(lit(c,normalize(vN),vP,0.0)*(0.55+0.45*sh),1.0);} `;
  const GA_VS = HILL + `layout(location=0) in vec2 uv; layout(location=1) in vec4 g; uniform mat4 uVP; uniform float uTime,uSnow; out vec3 vP; out vec3 vN; out float vU; void main(){ float u=uv.x,h=g.z*(1.0-uSnow*0.75),sw=sin(uTime*1.3+g.x+g.y*0.7)*0.10+(g.w-0.5)*0.7; vP=vec3(g.x+sw*u*u*h+uv.y*0.022*(1.0-u*0.9)*(1.5),gy(g.xy)+u*h,g.y+(g.w-0.5)*0.3*u*h); vN=normalize(vec3(sw,0.8,0.6)); vU=u; gl_Position=uVP*vec4(vP,1.0);} `;
  const GA_FS = LIT + `in vec3 vP; in vec3 vN; in float vU; uniform vec3 uGrass; out vec4 o; void main(){ o=vec4(lit(mix(uGrass*(0.4+0.9*vU),vec3(0.9,0.94,1.0),uSnow*0.85),normalize(vN),vP,0.3*vU),1.0);} `;
  const BR_FS = LIT + `in vec3 vP; in vec3 vN; in vec4 vK; in vec2 vQ; out vec4 o; void main(){ float r=vn(vec2(vQ.y*7.0,vP.y*5.0)); vec3 n=normalize(vN),c=mix(vec3(0.16,0.09,0.08),vec3(0.36,0.24,0.20),r); c=mix(c,vec3(0.92,0.95,1.0),smoothstep(0.15,0.55,n.y+uSnow*0.5-0.35)*uSnow); o=vec4(lit(c,n,vP,0.0),1.0);} `;
  // Blüten und Blätter: kleine Flächen an den Zweigspitzen; jede hat ihren eigenen Zeitpunkt zum Erscheinen und Abfallen
  const LE_VS = `layout(location=0) in vec2 uv; layout(location=1) in vec4 A; layout(location=2) in vec4 K; uniform mat4 uVP; uniform float uTime,uAmt,uSize,uDrop; out vec3 vP; out vec3 vN; out vec2 vQ; out float vR; void main(){ float on=smoothstep(A.w*0.85,A.w*0.85+0.15,uAmt), y=uv.x*2.0-1.0, x=uv.y; vec3 n=normalize(K.xyz), a=normalize(cross(n,vec3(0.3,1.0,0.2))), b=cross(n,a); float f=sin(uTime*2.2+A.w*60.0+A.x)*0.25; vec3 p=A.xyz; float h=max(p.y,0.0); p.x+=0.006*h*h*(sin(uTime*0.9+A.x*0.3)+0.4*sin(uTime*2.1+A.z)); p+=(a*x*0.72+b*y+n*f*x)*uSize*(0.7+0.6*K.w)*on; vP=p; vN=normalize(n+normalize(A.xyz-vec3(0.0,2.6,0.0))*1.3); vQ=vec2(x,y); vR=K.w; gl_Position=uVP*vec4(p,1.0);} `;
  const LE_FS = LIT + `in vec3 vP; in vec3 vN; in vec2 vQ; in float vR; uniform vec3 uA,uB,uC; out vec4 o; void main(){ if(dot(vQ,vQ)>1.0) discard; vec3 c=mix(uA,mix(uB,uC,step(0.72,vR)),fract(vR*7.3)); float in1=clamp(length(vP-vec3(0.0,2.5,0.0))/2.0,0.0,1.0); o=vec4(lit(pow(c,vec3(1.5))*(0.22+0.56*in1),normalize(vN),vP,0.22),1.0);} `;
  const PA_VS = HILL + `layout(location=0) in vec4 d; uniform mat4 uVP; uniform float uTime,uPx,uFall,uKind; out float vA; out float vR; void main(){ float sp=mix(0.075,0.12,uKind)*(0.7+0.6*d.w), l=fract(uTime*sp+d.y); float R=mix(2.3,7.5,uKind); vec3 p=vec3(d.x*R+l*(1.0-uKind)*2.2+sin(uTime*1.2+d.w*50.0)*0.28, 0.0, d.z*R+cos(uTime*0.9+d.w*37.0)*0.25); p.y=mix(mix(3.6,6.0,uKind)-abs(d.x)*(1.0-uKind),gy(p.xz),l); gl_Position=uVP*vec4(p,1.0); vA=step(d.w,uFall)*smoothstep(0.0,0.06,l)*smoothstep(1.0,0.95,l); vR=d.w; gl_PointSize=max(2.0,uPx*(0.7+0.6*fract(d.w*7.0))/gl_Position.w)*step(0.01,vA);} `;
  const PA_FS = `in float vA; in float vR; uniform vec3 uA,uB,uSunC; out vec4 o; void main(){ float r=length((gl_PointCoord-0.5)*vec2(1.0,1.3))*2.0; if(r>1.0||vA<0.05) discard; o=vec4(mix(uA,uB,fract(vR*9.0))*(0.35+0.65*uSunC),1.0);} `;
  // Jahreszeiten: Himmel oben, Dunst, Sonne, Umgebung, Gras, Blatt A/B/C, Menge, Größe, fallend, Schnee, Bodendecke, Art (1 = Schnee)
  const Y = [
    ["#3a78c8", "#f4c8d4", "#fff0dc", "#8088a8", "#4a8a3a", "#ffb8d4", "#ff8ab8", "#fff0f6", 1, 0.105, 0.45, 0, 0.55, 0],
    ["#1f68c4", "#b8dcec", "#fff4cc", "#7088a0", "#3f8a2c", "#4aa83a", "#2f8a34", "#a8d04a", 1, 0.115, 0.03, 0, 0, 0],
    ["#4a5a9a", "#f0a868", "#ffd49a", "#7a6a80", "#8a7a34", "#ff7a1e", "#e0341e", "#ffc832", 0.95, 0.12, 0.8, 0, 0.8, 0],
    ["#22305c", "#8a9cc0", "#dce6ff", "#6a7698", "#6a7050", "#c89060", "#a06040", "#d8b080", 0, 0.1, 0.95, 1, 0, 1]];

  AW.run({
    colorMode: "rgb", props: { fontSize: 9, glow: 0.4, speed: 1, season: "cycle" },
    init(s) {
      D = AsciiDeep(s, { gamma: 0.82, gain: 1.04, cut: 0.25 }); if (!D.ok) return;
      const rnd = AW.rng(7), T = [], A = [], K = [], g = [], pa = [];
      const grow = (p, d, len, r, lv) => {
        const n = lv > 5 ? 3 : 2; let q = p, e = d;
        for (let i = 0; i < n; i++) { const z = q.map((v, k) => v + e[k] * len / n), r1 = r * (1 - 0.13 * (i + 1) / n * 2); T.push([[...q, i ? r * (1 - 0.13 * i / n * 2) : r], [...z, r1], [lv, rnd(), 0, 0]]); q = z; e = M.norm([e[0] + (rnd() - 0.5) * 0.42, e[1] + (rnd() - 0.42) * 0.22, e[2] + (rnd() - 0.5) * 0.42]); if (lv < 3) tuft(q, lv ? 5 : 8); }
        if (!lv) return;
        const m = lv > 5 ? 4 : lv > 3 ? 3 : 2 + (rnd() < 0.4 ? 1 : 0), a0 = rnd() * 6.28;
        for (let i = 0; i < m; i++) { const a = a0 + i / m * 6.28 + (rnd() - 0.5) * 0.7, w = lv > 5 ? 0.95 : 0.72; grow(q, M.norm([e[0] * 0.75 + Math.cos(a) * w, e[1] * 0.66 + (lv > 4 ? 0.38 : 0.20) - (lv < 3 ? 0.12 : 0), e[2] * 0.75 + Math.sin(a) * w]), len * (0.70 + rnd() * 0.14), r * 0.62, lv - 1); }
      };
      const tuft = (p, n) => { for (let i = 0; i < n; i++) { A.push(p[0] + (rnd() - 0.5) * 0.36, p[1] + (rnd() - 0.5) * 0.30, p[2] + (rnd() - 0.5) * 0.36, rnd()); K.push(rnd() - 0.5, rnd() * 0.7, rnd() - 0.5, rnd()); } };
      grow([0, -0.1, 0], M.norm([0.10, 1, 0.03]), 1.25, 0.24, 6);
      for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.3; T.push([[0, 0.28, 0, 0.17], [Math.cos(a) * 0.75, -0.10, Math.sin(a) * 0.75, 0.03], [6, 0, 0, 0]]); }
      for (let i = 0; i < 2600; i++) { const a = rnd() * 6.28, r = 0.5 + Math.sqrt(rnd()) * 6.5; g.push(Math.cos(a) * r, Math.sin(a) * r, 0.10 + rnd() * rnd() * 0.32, rnd()); }
      for (let i = 0; i < 420; i++) pa.push(rnd() * 2 - 1, rnd(), rnd() * 2 - 1, rnd());
      S = { tr: D.tubes(T, 7), le: D.grid(2, 2, { 1: [A, 4, true], 2: [K, 4, true] }), gr: D.grid(60, 90), ga: D.grid(3, 1, { 1: [g, 4, true] }), pa: D.mesh({ 0: [pa, 4] }),
        B: D.program(AsciiDeep.BG_VS, BG), G: D.program(GR_VS, GR_FS), H: D.program(GA_VS, GA_FS), T: D.program(AsciiDeep.TUBE_VS, BR_FS), L: D.program(LE_VS, LE_FS), P: D.program(PA_VS, PA_FS), Y: Y.map((r) => r.map((v) => (typeof v === "string" ? rgb(v) : v))) };
    },
    frame(s, t0) {
      if (!D.ok) return D.begin();
      const t = AsciiDeep.still ? t0 + 5 : t0, P = S, set = { spring: 0, summer: 1, autumn: 2, winter: 3 }[s.props.season], fix = set != null ? set : s.props.season === "echt" || AW.realSeason ? Math.floor(AW.season()) : null;
      // ein Jahr dauert zwei Minuten: jede Jahreszeit steht eine Weile, dann geht sie weich über
      const y = t / 30, i = fix != null ? fix : Math.floor(y) % 4, q = fix != null ? 0 : AW.clamp((y - Math.floor(y) - 0.62) / 0.38, 0, 1), f = q * q * (3 - 2 * q), a = P.Y[i], b = P.Y[(i + 1) % 4];
      const v = a.map((c, k) => (typeof c === "number" ? c + (b[k] - c) * f : c.map((w, j) => w + (b[k][j] - w) * f)));
      // Laubwechsel: alte Blätter fallen zuerst, dann kommen die neuen
      let L = [v[5], v[6], v[7]], amt = v[8], part = i;
      if (f > 0) { if (i === 0) { amt = f < 0.5 ? 1 - f * 1.7 : 0.15 + (f - 0.5) * 1.7; const n = f < 0.5 ? a : b; L = [n[5], n[6], n[7]]; } else if (i === 3) { amt = AW.clamp((f - 0.45) * 1.9, 0, 1); L = [b[5], b[6], b[7]]; } else if (i === 2) L = [a[5], a[6], a[7]]; part = f < 0.55 ? i : (i + 1) % 4; }
      const pr = P.Y[part], kind = pr[13], fall = kind ? v[11] * 0.95 : pr[10] * (kind === b[13] || f < 0.5 ? 1 : 0.4), snow = AW.clamp(i === 3 && f > 0 ? 1 - f * 1.6 : v[11], 0, 1);
      const yaw = t * 0.045, eye = [Math.sin(yaw) * 8.2, 1.7 + Math.sin(t * 0.05) * 0.5, Math.cos(yaw) * 8.2], base = { uVP: M.mul(M.persp(0.62, D.aspect, 0.2, 50), M.look(eye, [0, 2.15, 0])), uEye: eye, uTime: t, uAsp: D.aspect, uYaw: Math.sin(yaw * 0.5) * 2, uTop: v[0], uFog: v[1], uSunC: v[2], uAmb: v[3], uGrass: v[4], uLitter: P.Y[i === 3 ? 2 : i][6], uCover: v[12], uSnow: snow, uSway: 0.006, uA: L[0], uB: L[1], uC: L[2], uAmt: amt, uSize: v[9] };
      D.begin(); P.B.use().set(base); D.fullscreen(); P.G.use().set(base); P.gr.draw(); P.H.use().set(base); P.ga.draw(); P.T.use().set(base); P.tr.draw(); if (amt > 0.01) { P.L.use().set(base); P.le.draw(); }
      P.P.use().set(base).set({ uPx: D.H * (kind ? 0.075 : 0.13), uFall: fall, uKind: kind, uA: kind ? [1, 1, 1] : pr[5], uB: kind ? [0.9, 0.95, 1] : pr[7] }); P.pa.draw(D.gl.POINTS); D.end();
    },
  });
})();
