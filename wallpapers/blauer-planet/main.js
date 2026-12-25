// Blauer Planet – Blick aus der Umlaufbahn: Kontinente, ziehende Wolken, funkelnde Städte auf der Nachtseite und ein ferner Mond.
AsciiShader({ still: 26, fragment: `
uniform float planet, clouds; uniform vec3 ocean;
float h3(vec3 p){ p=fract(p*0.3183+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float f3(vec3 p){ return n3(p)*0.5+n3(p*2.03+3.1)*0.25+n3(p*4.1+7.7)*0.125+n3(p*8.3+1.9)*0.07+n3(p*16.5)*0.035; }
vec3 stars(vec2 p){ vec3 c=vec3(0.0); for(int i=0;i<2;i++){ float k=34.0+float(i)*38.0; vec2 q=p*k+uTime*0.03, g=floor(q), f=fract(q)-0.5; float s=h2(g+float(i)*7.0); c+=mix(vec3(0.7,0.8,1.0),vec3(1.0,0.85,0.65),h2(g+3.0))*step(0.965,s)*smoothstep(0.42,0.0,length(f))*(0.6+0.4*sin(uTime*1.5+s*600.0)); }
  float m=fbm(vec2(p.x+p.y*0.8,p.y*2.4-p.x*1.6)*1.3+3.0); return c+vec3(0.13,0.1,0.22)*smoothstep(0.42,0.8,m); }
vec3 scene(vec2 p){
  vec3 L=normalize(vec3(cos(uTime*0.035)*0.85,0.32,0.55+0.3*sin(uTime*0.035))), c=stars(p); float R=0.78*planet; vec2 o=vec2(-uAspect*0.12,-0.06), s=(p-o)/R; float r=length(s);
  float ma=uTime*0.045+0.7; vec2 mp=vec2(cos(ma)*1.45,0.52+sin(ma)*0.24); vec2 ms=(p-mp)/0.12; float mr=length(ms); bool front=sin(ma)<0.0;
  vec3 moon=vec3(0.0); float mk=0.0; if(mr<1.0){ vec3 n=vec3(ms,sqrt(1.0-mr*mr)); mk=1.0; moon=vec3(0.82,0.8,0.76)*(0.55+0.7*f3(n*3.5+5.0))*(0.03+max(dot(n,L),0.0)*1.15); }
  if(!front) c=mix(c,moon,mk);
  if(r<1.0){
    vec3 n=vec3(s,sqrt(1.0-r*r)); vec3 q=n; q.xy=rot(0.38)*q.xy; q.xz=rot(uTime*0.05)*q.xz;
    float e=f3(q*1.75+4.2), lat=abs(q.y), land=smoothstep(0.492,0.51,e), hgt=smoothstep(0.5,0.68,e); float l=dot(n,L), day=smoothstep(-0.12,0.22,l);
    vec3 g=mix(vec3(0.12,0.42,0.13),vec3(0.72,0.56,0.3),smoothstep(0.42,0.6,f3(q*2.6+9.0)-lat*0.12)); g=mix(g,vec3(0.45,0.36,0.28),smoothstep(0.25,0.8,hgt)); g=mix(g,vec3(0.95,0.98,1.0),smoothstep(0.74,0.84,lat+0.12*(e-0.5)*4.0));
    vec3 w=ocean*(0.35+0.95*smoothstep(0.36,0.5,e)); w=mix(w,vec3(0.9,0.96,1.0),smoothstep(0.87,0.93,lat)); vec3 k=mix(w,g*(0.65+0.7*f3(q*9.0)),land);
    k*=0.02+1.15*max(l,0.0); vec3 hv=normalize(L+vec3(0.0,0.0,1.0)); k+=vec3(1.0,0.9,0.7)*pow(max(dot(n,hv),0.0),70.0)*(1.0-land)*0.8;
    vec3 cq=q; cq.xz=rot(uTime*0.012)*cq.xz; float wp=f3(cq*2.2+uTime*0.01), cl=smoothstep(0.62-0.22*clouds,0.78-0.16*clouds,f3(cq*vec3(2.6,4.4,2.6)+wp*1.8))*step(0.01,clouds);
    vec3 cg=floor(q*46.0); float city=step(0.86,h3(cg))*smoothstep(0.47,0.6,f3(q*5.0+2.0))*land*smoothstep(0.75,0.6,lat); k+=vec3(1.0,0.72,0.3)*city*(1.0-day)*(1.0-cl)*1.1;
    k=mix(k,vec3(1.0)*(0.035+1.05*max(l+0.06,0.0)),cl*0.92); float rim=pow(1.0-n.z,2.6); k+=vec3(0.3,0.62,1.0)*rim*(0.1+1.0*day)*0.95; c=mix(k,c,smoothstep(0.994,1.0,r));
  } else { float at=exp(-(r-1.0)*15.0)*smoothstep(-0.55,0.6,dot(normalize(vec3(s,0.0)),L)); c+=vec3(0.28,0.58,1.0)*at*0.85; }
  if(front) c=mix(c,moon,mk);
  return c;
}` });
