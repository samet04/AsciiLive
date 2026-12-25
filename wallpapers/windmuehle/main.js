// Windmühle im Tulpenfeld – Eine alte Mühle dreht ihre Flügel über endlosen bunten Tulpenreihen, Wolken ziehen vorbei.
AsciiShader({ still: 9, fragment: `
uniform float wind, evening;
float box(vec2 p, vec2 b){ vec2 d=abs(p)-b; return max(d.x,d.y); }
vec4 mill(vec2 p, float a){
  vec4 c=vec4(0.0);
  float w=mix(0.17,0.085,clamp(p.y/0.62,0.0,1.0));
  if(p.y>0.0 && p.y<0.62 && abs(p.x)<w){ float u=p.x/w; vec3 k=mix(vec3(0.62,0.36,0.24),vec3(0.42,0.22,0.16),step(0.86,fract(p.y*26.0)))*(0.65+0.45*(u*0.5+0.5));
    if(box(p-vec2(0.0,0.07),vec2(0.035,0.07))<0.0) k=vec3(0.12,0.24,0.18); if(box(p-vec2(0.03,0.36),vec2(0.018,0.03))<0.0||box(p-vec2(-0.035,0.25),vec2(0.018,0.03))<0.0) k=mix(vec3(0.75,0.85,0.95),vec3(1.0,0.75,0.3),evening); c=vec4(k,1.0); }
  if(abs(p.y-0.2)<0.014 && abs(p.x)<0.21) c=vec4(0.85,0.82,0.74,1.0);
  if(p.y>=0.62 && length((p-vec2(0.0,0.62))*vec2(1.0,0.82))<0.1) c=vec4(vec3(0.24,0.3,0.27)*(0.8+p.x*4.0),1.0);
  vec2 q=(p-vec2(0.0,0.655))*rot(a);
  for(int i=0;i<4;i++){ q=vec2(-q.y,q.x); if(q.x>0.0&&q.x<0.47){ if(abs(q.y)<0.009) c=vec4(0.93,0.88,0.78,1.0); else if(q.x>0.09&&q.y>0.0&&q.y<0.095){ float g=max(step(0.72,fract(q.x*22.0)),step(0.7,fract(q.y*22.0))); c=mix(c,vec4(0.96,0.92,0.84,1.0),0.35+0.6*g); } } }
  if(length(p-vec2(0.0,0.655))<0.02) c=vec4(0.2,0.15,0.12,1.0);
  return c;
}
vec3 scene(vec2 p){
  float hz=-0.18, h=(p.y-hz)/(1.0-hz);
  vec3 lo=mix(vec3(0.78,0.9,1.0),vec3(1.0,0.6,0.34),evening), hi=mix(vec3(0.2,0.48,0.88),vec3(0.24,0.2,0.48),evening), c=mix(lo,hi,pow(clamp(h,0.0,1.0),0.65));
  vec2 q=vec2(p.x/(0.35+h),1.6/(0.25+h)); float n=fbm(q*1.1+vec2(uTime*0.03*wind,0.0)), n2=fbm(q*1.1+vec2(uTime*0.03*wind+0.12,-0.1));
  c=mix(c,mix(vec3(1.0),vec3(1.0,0.78,0.66),evening)*(0.8+0.8*(n-n2+0.12)),smoothstep(0.42,0.62,n)*0.92);
  if(p.y<hz){
    float z=0.16/(hz-p.y+0.012), x=p.x*z, row=x*2.6+0.6, id=floor(row), f=fract(row);
    vec3 t=0.5+0.5*cos(6.283*(h1(mod(id,7.0)+2.0)+vec3(0.0,0.33,0.67))); t=mix(t,vec3(0.95,0.14,0.18),step(0.62,h1(mod(id,7.0)+9.0))); t=mix(t,vec3(1.0,0.82,0.15),step(0.8,h1(mod(id,7.0)+5.0)));
    float sway=0.08*sin(uTime*1.6*wind+z*9.0+x*3.0)*wind; vec2 g=vec2((f+sway*0.4)*5.0,z*13.0); float fl=smoothstep(0.62,0.2,length(fract(g)-0.5)), far=smoothstep(0.5,2.4,z);
    c=mix(vec3(0.1,0.3,0.1)*(0.7+0.6*vn(vec2(x*30.0,z*40.0))),t,mix(fl,0.75,far)*step(0.12,f)*step(f,0.92)); c=mix(c,vec3(0.16,0.12,0.08),step(0.94,f)*(1.0-far));
    c*=mix(vec3(1.0),vec3(1.0,0.72,0.58),evening)*(0.72+0.36*vn(vec2(p.x*0.8-uTime*0.05*wind,z*0.6))); c=mix(c,lo,smoothstep(1.2,9.0,z)*0.7);
  }
  float tr=hz+0.035+0.05*fbm(vec2(p.x*7.0,2.0)); if(p.y>hz-0.004&&p.y<tr) c=mix(vec3(0.14,0.3,0.2),lo,0.25)*(0.7+0.6*vn(p*60.0));
  vec4 m=mill((p-vec2(-uAspect*0.62,hz))*3.4,-uTime*0.5*wind+1.0); c=mix(c,mix(m.rgb,lo,0.25),m.a);
  m=mill((p-vec2(uAspect*0.36,hz-0.1))*0.72,uTime*0.42*wind); c=mix(c,m.rgb*mix(vec3(1.0),vec3(1.0,0.75,0.62),evening),m.a);
  return c;
}` });
