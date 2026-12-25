// Uhrwerk – Messingzahnräder greifen exakt ineinander und drehen sich gemächlich, mittendrin schwingt die Unruh.
// Räder so setzen, dass jedes genau ein anderes berührt; Drehsinn und Zahnstellung ergeben sich daraus.
const uhrwerk = (function () {
  const M = 0.0115, gears = []; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const teeth = [12, 16, 20, 24, 30, 36, 44];
  gears.push({ x: -0.35, y: 0.05, n: 44, par: -1, dir: 1, a0: 0 });
  for (let tries = 0; tries < 9000 && gears.length < 30; tries++) {
    const i = (rnd() * gears.length) | 0, g = gears[i], n = teeth[(rnd() * teeth.length) | 0], phi = rnd() * 6.2832, d = (g.n + n) * M, x = g.x + Math.cos(phi) * d, y = g.y + Math.sin(phi) * d;
    if (Math.abs(x) > 2.15 || Math.abs(y) > 1.15) continue;
    if (gears.some((o, k) => k !== i && Math.hypot(o.x - x, o.y - y) < (o.n + n) * M + 0.035)) continue;
    gears.push({ x, y, n, par: i, phi });
  }
  return { M, gears, at(t) {
    const out = new Float32Array(120), th = [];
    gears.forEach((g, i) => { // Zahn trifft Lücke: n1*(phi-a1) + n2*(phi+pi-a2) = pi (mod 2 pi)
      if (g.par < 0) th[i] = t; else { const q = gears[g.par]; th[i] = g.phi + Math.PI - (Math.PI - q.n * (g.phi - th[g.par])) / g.n; }
      out.set([g.x, g.y, g.n, th[i] % 6.283185307], i * 4);
    });
    return out;
  } };
})();
AsciiShader({ still: 6, values: (p, t) => ({ uG: uhrwerk.at(t * 0.16 * (+p.spin || 1)), uN: uhrwerk.gears.length }), fragment: `
uniform vec4 uG[30]; uniform int uN; uniform vec3 metal; uniform float spin;
vec3 scene(vec2 p){
  vec3 c=metal*vec3(0.12,0.1,0.13)*(0.55+0.5*vn(vec2(p.x*2.0,p.y*70.0))); float gr=length(fract(p*3.2)-0.5); c+=metal*0.05*smoothstep(0.03,0.0,abs(gr-0.42)); float sh=1.0;
  for(int i=0;i<30;i++){ if(i>=uN) break; float r=uG[i].z*0.0115; vec2 d=p-uG[i].xy-vec2(0.028,-0.036); sh*=mix(0.38,1.0,smoothstep(r-0.02,r+0.05,length(d))); } c*=sh;
  for(int i=0;i<30;i++){ if(i>=uN) break; vec4 g=uG[i]; vec2 d=p-g.xy; float r=length(d), R=g.z*0.0115, id=float(i); if(r>R+0.02) continue; float a=atan(d.y,d.x), v=cos(g.z*(a-g.w)), e=R+0.0125*clamp(v*2.6,-1.0,1.0); if(r>e) continue;
    float la=a-g.w; int sp=int(mod(id,3.0))+4; float rim=R*0.8, hub=R*0.24+0.015, sa=abs(mod(la+3.1416/float(sp),6.2832/float(sp))-3.1416/float(sp))*r; bool hole=R>0.2&&r<rim&&r>hub&&sa>0.022+0.02*(rim-r)/rim; if(hole) continue;
    vec3 k=mix(metal,mix(vec3(0.78,0.78,0.82),vec3(0.8,0.42,0.25),step(0.66,h1(id+2.0))),step(0.45,h1(id+7.0))*0.75); float br=0.5+0.5*cos(2.0*(a-0.9)+0.35*sin(r*90.0)), l=0.34+0.62*br*br; l*=0.86+0.2*vn(vec2(r*130.0,id)); float bev=smoothstep(0.013,0.0,e-r); vec2 n=d/max(r,1e-4); l+=bev*0.42*dot(n,normalize(vec2(-0.6,0.8)));
    if(R>0.2){ float b2=min(abs(r-rim),abs(r-hub)); l+=smoothstep(0.012,0.0,b2)*(r<R*0.5?1.0:-1.0)*0.3*dot(n,normalize(vec2(-0.6,0.8))); } else l+=smoothstep(0.01,0.0,abs(r-R*0.62))*0.2;
    float ax=0.022+R*0.05; if(r<ax){ k=vec3(0.85,0.12,0.22); l=0.45+0.65*smoothstep(ax,0.0,length(d-ax*vec2(-0.35,0.4))); } else if(r<ax*1.45) { l=0.95; k=metal; } c=k*l; }
  vec2 b=p-vec2(uAspect*0.5,-0.25); float w=1.9*sin(uTime*3.2*spin), r=length(b); vec2 q=b*rot(w); float a=atan(q.y,q.x);
  if(r<0.375) c*=0.22;
  if(r<0.36){ float ring=abs(r-0.31), sp=abs(r-(0.03+0.026*mod(a+w*0.55+6.2832*floor((r-0.03)/0.026/6.2832*6.2832),6.2832)/1.0)); if(ring<0.028) c=metal*(0.55+0.65*pow(0.5+0.5*cos(atan(b.y,b.x)*2.0-1.2),2.0))+smoothstep(0.012,0.0,abs(ring-0.02))*0.12; else if(abs(q.y)<0.014) c=metal*0.95; else { float s=fract((r-0.03)/0.04-(atan(b.y,b.x)+w*0.4)/6.2832); if(r<0.22&&r>0.03&&s<0.24) c=vec3(0.45,0.62,0.95)*(0.6+0.4*cos(a)); } for(int i=0;i<8;i++){ float an=float(i)*0.7854; if(length(q-0.345*vec2(cos(an),sin(an)))<0.017) c=vec3(1.0,0.85,0.5); } if(r<0.03) c=vec3(0.95,0.15,0.25)*(0.7+0.5*step(length(b-vec2(-0.008,0.01)),0.012)); }
  return c*(1.0-0.28*smoothstep(0.9,2.0,length(p)));
}` });
