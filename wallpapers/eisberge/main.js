// Eisberge – Leuchtend blaue Eisberge treiben im Abendlicht durch ein stilles Polarmeer und spiegeln sich im Wasser.
AsciiShader({ still: 9, fragment: `
uniform float waves, night;
float shape(float x, float id){ float a=1.0-abs(x); if(a<=0.0) return 0.0; float n=vn(vec2(x*2.6+id*13.0,id)), m=abs(fract(x*1.7+id*0.37)-0.5)*2.0; return smoothstep(0.0,0.42,a)*(0.32+0.55*n+0.32*m*a); }
vec3 sky(vec2 p){
  float h=clamp(p.y*0.8+0.1,0.0,1.0);
  vec3 d=mix(vec3(1.0,0.66,0.5),vec3(0.42,0.42,0.74),smoothstep(0.0,0.42,h)); d=mix(d,vec3(0.12,0.2,0.48),smoothstep(0.35,0.95,h));
  float ds=length(p-vec2(-0.55,0.06)); d+=vec3(1.0,0.6,0.25)*exp(-ds*3.0)*0.7; d=mix(d,vec3(1.0,0.94,0.74),smoothstep(0.095,0.075,ds));
  float cl=fbm(vec2(p.x*0.9+uTime*0.01,p.y*7.0)); d=mix(d,vec3(1.0,0.6,0.62),smoothstep(0.48,0.7,cl)*0.6*smoothstep(0.02,0.25,p.y));
  vec3 n=mix(vec3(0.05,0.12,0.2),vec3(0.01,0.02,0.07),h); vec2 g=floor(p*70.0); float st=h2(g); n+=step(0.988,st)*(0.5+0.5*sin(uTime*2.0+st*900.0))*step(0.0,p.y);
  float x=p.x+0.3*fbm(vec2(p.x*1.2,uTime*0.08)), cu=0.3+0.2*sin(x*1.7+uTime*0.12)+0.12*sin(x*3.9-uTime*0.2), b=smoothstep(cu-0.03,cu+0.05,p.y)*exp(-(p.y-cu)*2.8)*(0.45+0.75*vn(vec2(x*14.0,uTime*0.35)));
  n+=mix(vec3(0.15,1.0,0.55),vec3(0.55,0.25,0.95),clamp((p.y-cu)*1.7,0.0,1.0))*b*0.95; return mix(d,n,night);
}
vec3 world(vec2 p){
  vec3 c=sky(p);
  for(int i=0;i<7;i++){ float id=float(i), z=id/6.0, s=mix(0.2,0.72,z*z), sp=mix(0.003,0.011,z), W=2.0*(uAspect+s);
    float x=mod(fract(id*0.618+0.32)*W+uTime*sp,W)-uAspect-s, by=0.006*sin(uTime*0.6+id*2.0)*(0.4+z); vec2 q=vec2((p.x-x)/s,(p.y-by)/s); float t=shape(q.x,id+1.0);
    if(q.y>=0.0&&q.y<t){ vec2 k=q*vec2(5.0,4.0)+id*7.0; k.x+=k.y*0.6; vec2 g=floor(k), f=fract(k); float tri=step(f.x+f.y,1.0), fc=h2(g+tri*17.0); float dx=(shape(q.x+0.05,id+1.0)-shape(q.x-0.05,id+1.0))*4.0;
      float l=clamp(0.58+0.26*dx+0.4*(fc-0.5),0.0,1.0); vec3 ice=mix(vec3(0.1,0.36,0.62),vec3(0.93,0.98,1.0),l); ice=mix(ice,vec3(0.16,0.75,0.86),smoothstep(0.22,0.0,q.y)*0.6);
      ice+=vec3(0.5,0.2,0.08)*(1.0-night)*max(0.0,dx)*0.35; ice*=mix(1.0,0.42,night); if(t-q.y<0.05) ice+=0.18*(1.0-night*0.6); c=mix(ice,mix(vec3(0.75,0.6,0.66),vec3(0.05,0.14,0.22),night),(1.0-z)*0.38); } }
  return c;
}
vec3 scene(vec2 p){
  float hz=-0.12; p.y-=hz; if(p.y>=0.0) return world(p);
  float d=-p.y, z=0.12/(d+0.015), w=(fbm(vec2(p.x*z*4.0+uTime*0.12,z*9.0+uTime*0.3))-0.45)*waves; vec2 r=vec2(p.x+w*0.16*(0.2+d),d+w*0.22*(0.12+d));
  vec3 c=world(vec2(r.x,abs(r.y)))*mix(vec3(0.55,0.7,0.82),vec3(0.62,0.8,0.86),night); c=mix(c,mix(vec3(0.05,0.2,0.36),vec3(0.01,0.05,0.1),night),smoothstep(0.1,1.0,d)*0.65);
  c+=mix(vec3(1.0,0.75,0.5),vec3(0.2,0.9,0.6),night)*smoothstep(0.17,0.32,w)*0.35; float gl=exp(-pow((p.x+0.55)/(0.08+d*0.35),2.0)); c+=vec3(1.0,0.66,0.35)*gl*(1.0-night)*smoothstep(0.0,0.2,w+0.06)*0.55;
  vec2 fl=vec2(p.x*z*2.4+uTime*0.02,z*5.0); vec2 g=floor(fl), f=fract(fl)-0.5; float hh=h2(g+5.0); if(hh>0.86&&length(f+0.2*(vn(fl*4.0)-0.5))<0.3*hh) c=mix(vec3(0.86,0.95,1.0),vec3(0.2,0.34,0.44),night)*(0.8+0.3*f.x);
  return c;
}` });
