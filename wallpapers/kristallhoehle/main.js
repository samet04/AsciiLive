// Kristallhöhle – langsamer Flug durch eine Höhle voller leuchtender Kristalle, die sich im Wasser spiegeln. Echtes 3D.
(function () {
  "use strict";
  const AW = window.AsciiLive, M = AsciiDeep.M;
  let D, S;
  const L = 44, WY = -1.05; // Länge der Schleife, Wasserspiegel
  const WAY = `vec2 way(float z){ return vec2(sin(z*0.142800)*1.5+sin(z*0.285599+1.0)*0.55, sin(z*0.142800+2.0)*0.25); }`; // Periode = L
  const FOG = AsciiDeep.NOISE + `uniform vec3 uEye; uniform float uTime; vec3 fog(vec3 c,vec3 p){ return mix(c,vec3(0.030,0.022,0.070),1.0-exp(-pow(length(uEye-p)/13.5,2.0))); }`;
  const CA_VS = AsciiDeep.NOISE + WAY + `layout(location=0) in vec2 uv; uniform mat4 uVP; uniform vec3 uEye; uniform float uFlip; out vec3 vP; out vec3 vW; void main(){ float z=uEye.z+2.0-uv.x*uv.x*32.0-uv.x*2.0,a=uv.y*3.14159265; vec2 d=vec2(cos(a),sin(a)); float r=2.35+0.75*(fbm(vec2(abs(uv.y)*7.0,z*0.55))-0.45)*2.0+0.35*vn(vec2(abs(uv.y)*19.0,z*2.1)); vec2 c=way(z)*vec2(1.0,0.0); vW=vec3(c+d*r*vec2(1.25,0.92),z); vP=vW; if(uFlip>0.5) vP.y=2.0*${WY.toFixed(3)}-vP.y; gl_Position=uVP*vec4(vP,1.0);} `;
  const CA_FS = FOG + `in vec3 vP; in vec3 vW; uniform float uFlip; uniform vec4 uL[6]; uniform vec3 uLC[6]; out vec4 o; void main(){ if(vW.y<${WY.toFixed(3)}) discard; vec3 n=normalize(cross(dFdx(vP),dFdy(vP))); if(dot(n,uEye-vP)<0.0) n=-n; vec3 c=vec3(0.0); for(int i=0;i<6;i++){ vec3 l=uL[i].xyz-vW; float d=length(l); vec3 m=n; if(uFlip>0.5) m.y=-m.y; c+=uLC[i]*(max(dot(m,l/d),0.0)*0.8+0.2)*uL[i].w/(0.5+d*d*0.55); }
    float r=vn(vW.xy*5.0+vW.z*4.0); vec3 e=normalize(uEye-vP); c+=vec3(0.30,0.28,0.42)*max(dot(n,e),0.0)*exp(-length(uEye-vP)*0.42)*0.55; c*=vec3(0.52,0.46,0.58)*(0.6+0.8*r); float g=pow(vn(vW.zy*23.0+vW.x*17.0),18.0)*step(0.5,fract(uTime*0.7+r*9.0)); c+=vec3(0.6,0.8,1.0)*g*0.8; o=vec4(fog(c,vP)*mix(1.0,0.42,uFlip),1.0);} `;
  const CR_VS = WAY + `layout(location=0) in vec2 uv; layout(location=1) in vec4 A; layout(location=2) in vec4 B; layout(location=3) in vec4 K; uniform mat4 uVP; uniform vec3 uEye; uniform float uFlip; out vec3 vP; out vec3 vW; out vec4 vK; out float vU; void main(){ float z0=A.z, nz=uEye.z+2.5-mod(uEye.z+2.5-z0,${L}.0); vec3 of=vec3(way(nz)*vec2(1.0,0.0),nz-z0); vec3 a=A.xyz+of,b=B.xyz+of,d=normalize(b-a),x=normalize(cross(d,vec3(0.2,0.1,1.0))),y=cross(x,d); float u=uv.x, r=A.w*(u<0.72?mix(0.86,1.0,u/0.72):(1.0-u)/0.28), t=uv.y*3.14159265+K.w*6.0; vW=mix(a,b,u)+(x*cos(t)+y*sin(t))*r; vP=vW; if(uFlip>0.5) vP.y=2.0*${WY.toFixed(3)}-vP.y; vK=K; vU=u; gl_Position=uVP*vec4(vP,1.0);} `;
  const CR_FS = FOG + `in vec3 vP; in vec3 vW; in vec4 vK; in float vU; uniform float uFlip; out vec4 o; void main(){ if(vW.y<${WY.toFixed(3)}) discard; vec3 n=normalize(cross(dFdx(vP),dFdy(vP))),v=normalize(uEye-vP); if(dot(n,v)<0.0) n=-n; float f=pow(1.0-max(dot(n,v),0.0),1.6), pu=0.62+0.38*sin(uTime*0.8+vK.w*25.0+vW.z*0.6), sp=pow(max(dot(reflect(-v,n),normalize(vec3(0.3,0.8,0.5))),0.0),18.0); float w=pow(0.5+0.5*sin(vU*9.0-uTime*1.3+vK.w*30.0),6.0);
    vec3 c=vK.rgb*(0.20+0.55*pu*(0.35+vU*0.9)+0.75*f+0.35*w)+vec3(1.0)*(sp*0.85+f*0.10)+vK.rgb*max(dot(n,vec3(0.4,0.7,0.5)),0.0)*0.45; o=vec4(fog(c,vP)*mix(1.0,0.45,uFlip),1.0);} `;
  const WA_VS = `layout(location=0) in vec2 uv; uniform mat4 uVP; uniform vec3 uEye; out vec3 vP; void main(){ vP=vec3(uEye.x+uv.y*8.0,${WY.toFixed(3)},uEye.z+2.0-uv.x*34.0); gl_Position=uVP*vec4(vP,1.0);} `;
  const WA_FS = FOG + `in vec3 vP; out vec4 o; void main(){ float w=vn(vP.xz*vec2(3.0,6.0)+vec2(uTime*0.4,uTime*0.25))+vn(vP.xz*vec2(5.0,9.0)-uTime*0.33); float d=length(uEye-vP); o=vec4(vec3(0.35,0.60,0.85)*(0.05+smoothstep(1.18,1.5,w)*0.55)*exp(-d*0.16),1.0);} `;
  const DO_VS = WAY + `layout(location=0) in vec4 d; uniform mat4 uVP; uniform vec3 uEye; uniform float uTime,uPx; out float vA; out float vR; void main(){ float z=uEye.z+1.0-mod(uEye.z+1.0-d.z,22.0); vec3 p=vec3(way(z).x+d.x+sin(uTime*0.3+d.w*40.0)*0.3,d.y+sin(uTime*0.4+d.w*70.0)*0.25,z); gl_Position=uVP*vec4(p,1.0); vA=pow(0.5+0.5*sin(uTime*(0.6+d.w)+d.w*90.0),3.0); vR=d.w; gl_PointSize=max(1.0,uPx/gl_Position.w);} `;
  const DO_FS = `in float vA; in float vR; out vec4 o; void main(){ float r=length(gl_PointCoord-0.5)*2.0; o=vec4(mix(vec3(0.5,0.9,1.0),vec3(1.0,0.6,1.0),step(0.5,vR)),max(0.0,1.0-r*r)*vA*0.85);} `;
  const COL = [[0.15, 0.75, 1], [0.75, 0.25, 1], [1, 0.25, 0.65], [0.15, 1, 0.65], [1, 0.65, 0.15], [0.3, 0.4, 1]];

  AW.run({
    colorMode: "rgb", props: { fontSize: 9, glow: 0.65, speed: 1 },
    init(s) {
      D = AsciiDeep(s, { gamma: 0.74, gain: 1.1, cut: 0.25 }); if (!D.ok) return;
      const rnd = AW.rng(5), T = [], dots = [], lights = [], N = 30;
      for (let i = 0; i < N; i++) {
        const z = -i / N * L - rnd() * 0.6, up = i % 4 === 3, side = i % 2 ? 1 : -1, a = up ? 1.57 + (rnd() - 0.5) * 1.6 : side > 0 ? -0.55 + rnd() * 0.45 : Math.PI + 0.55 - rnd() * 0.45, dir = [Math.cos(a), Math.sin(a)], c = COL[(i * 5 + (i / 7 | 0)) % 6], bx = dir[0] * 3.15, by = dir[1] * 2.35, n = 6 + (rnd() * 6 | 0), big = 0.7 + rnd() * 0.65;
        for (let k = 0; k < n; k++) { const l = (k ? 0.5 + rnd() * 0.9 : 1.75) * big, d = M.norm([-dir[0] + (rnd() - 0.5) * 1.25, -dir[1] * 0.9 + (up ? 0 : 0.35) + (rnd() - 0.5) * 0.9, (rnd() - 0.5) * 1.3]), q = [bx + (rnd() - 0.5) * 0.55, by + (rnd() - 0.5) * 0.35, z + (rnd() - 0.5) * 0.8]; T.push([[...q, (0.09 + rnd() * 0.09) * big * (k ? 1 : 1.35)], [q[0] + d[0] * l, q[1] + d[1] * l, q[2] + d[2] * l, 0], [...c.map((v) => AW.clamp(v + (rnd() - 0.5) * 0.18, 0, 1)), rnd()]]); }
        lights.push({ x: dir[0] * 1.9, y: dir[1] * 1.4, z, c, k: big });
      }
      for (let i = 0; i < 160; i++) dots.push((rnd() * 2 - 1) * 2.4, rnd() * 2.6 - 0.9, -rnd() * 22, rnd());
      S = { cr: D.tubes(T, 6, 7), ca: D.grid(150, 120), wa: D.grid(1, 1), dots: D.mesh({ 0: [dots, 4] }), lights, C: D.program(CA_VS, CA_FS), K: D.program(CR_VS, CR_FS), W: D.program(WA_VS, WA_FS), O: D.program(DO_VS, DO_FS) };
    },
    frame(s, t0) {
      if (!D.ok) return D.begin();
      const t = AsciiDeep.still ? t0 + 3 : t0, P = S, gl = D.gl, way = (z) => Math.sin(z * 0.1428) * 1.5 + Math.sin(z * 0.285599 + 1) * 0.55;
      const z = -((t * 0.55) % L), eye = [way(z) + Math.sin(t * 0.21) * 0.25, 0.05 + Math.sin(t * 0.17) * 0.22, z], look = [way(z - 4.2), -0.05 + Math.sin(t * 0.13) * 0.18, z - 4.2], roll = Math.sin(t * 0.11) * 0.06;
      // die sechs nächsten Kristallgruppen beleuchten die Höhlenwand
      const near = P.lights.map((l) => { const nz = z + 2 - ((((z + 2 - l.z) % L) + L) % L); return { l, nz, d: z - nz }; }).sort((a, b) => a.d - b.d).slice(0, 6), uL = [], uLC = [];
      for (const { l, nz } of near) { uL.push(way(nz) + l.x, l.y, nz, l.k * (0.9 + 0.35 * Math.sin(t * 0.8 + l.z))); uLC.push(...l.c); }
      const b = { uVP: M.mul(M.persp(0.95, D.aspect, 0.08, 50), M.look(eye, look, [Math.sin(roll), Math.cos(roll), 0])), uEye: eye, uTime: t, uL, uLC, uPx: D.H * 0.035 };
      D.begin([0.03, 0.022, 0.07]);
      for (const f of [1, 0]) { P.C.use().set(b).set({ uFlip: f }); P.ca.draw(); P.K.use().set(b).set({ uFlip: f }); P.cr.draw(); }
      D.add(true); P.W.use().set(b); P.wa.draw(); P.O.use().set(b); P.dots.draw(gl.POINTS); D.add(false); D.end();
    },
  });
})();
