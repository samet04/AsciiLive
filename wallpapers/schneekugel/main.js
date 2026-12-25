// Schneekugel – In der Glaskugel wirbelt Schnee um ein kleines Haus mit warmem Licht, ab und zu wird sie kräftig geschüttelt.
AsciiShader({ still: 13, fragment: `
uniform float snow, shake;
float seg(vec2 p, vec2 a, vec2 b){ vec2 v=b-a, w=p-a; return length(w-v*clamp(dot(w,v)/dot(v,v),0.0,1.0)); }
vec4 pine(vec2 p, float h){ p/=h; if(abs(p.x)<0.045&&p.y>-0.02&&p.y<0.16) return vec4(0.3,0.17,0.08,1.0); for(int i=0;i<3;i++){ float b=0.12+float(i)*0.25, t=b+0.42, w=0.34-float(i)*0.075; if(p.y>b&&p.y<t){ float k=w*(t-p.y)/0.42; if(abs(p.x)<k){ float sn=smoothstep(0.5,0.62,vn(p*vec2(13.0,17.0)+h*30.0)+(p.y-b)*0.5); return vec4(mix(vec3(0.05,0.3,0.15)*(0.8+p.x*1.6),vec3(0.9,0.95,1.0),sn*0.85),1.0); } } } return vec4(0.0); }
vec3 inside(vec2 p, float k){
  vec3 c=mix(vec3(0.2,0.3,0.58),vec3(0.03,0.05,0.17),smoothstep(-0.3,0.5,p.y)); c+=vec3(1.0)*step(0.984,h2(floor(p*58.0)))*0.55*step(0.0,p.y); float dm=length(p-vec2(0.27,0.3)); c=mix(c+vec3(0.5,0.5,0.35)*exp(-dm*9.0)*0.6,vec3(1.0,0.96,0.8),smoothstep(0.065,0.055,dm));
  float hb=-0.18+0.09*sin(p.x*5.0+1.0); if(p.y<hb) c=vec3(0.42,0.54,0.8)*(0.75+0.4*vn(p*22.0));
  float g=-0.3+0.05*sin(p.x*4.0+2.4); vec4 t=pine(p-vec2(-0.37,-0.29),0.4); c=mix(c,t.rgb,t.a); t=pine(p-vec2(0.4,-0.29),0.33); c=mix(c,t.rgb,t.a);
  vec2 h=p-vec2(0.03,-0.3); if(abs(h.x)<0.19&&h.y>0.0&&h.y<0.22){ c=vec3(0.52,0.27,0.15)*(0.68+0.42*step(0.22,fract(h.y*24.0))); vec2 w=abs(vec2(abs(h.x)-0.105,h.y-0.12))-vec2(0.042,0.045); if(max(w.x,w.y)<0.0) c=vec3(1.0,0.76,0.32)*(0.9+0.12*sin(uTime*7.0)*sin(uTime*3.1))*(min(abs(abs(h.x)-0.105),abs(h.y-0.12))<0.006?0.35:1.0); if(abs(h.x)<0.036&&h.y<0.12) c=vec3(0.62,0.1,0.08); }
  if(abs(h.x-0.1)<0.028&&h.y>0.26&&h.y<0.43) c=vec3(0.45,0.2,0.16); float rf=0.24-(h.y-0.2)*1.1; if(h.y>0.2&&h.y<0.42&&abs(h.x)<rf) c=rf-abs(h.x)<0.05||h.y<0.235?vec3(0.72,0.82,0.95):vec3(0.94,0.98,1.0);
  float sm=smoothstep(0.42,0.75,fbm(vec2((h.x-0.1)*9.0-(h.y-0.4)*2.0,h.y*7.0-uTime*0.5)))*smoothstep(0.1,0.0,abs(h.x-0.1-(h.y-0.43)*0.35)-0.02)*smoothstep(0.42,0.46,h.y)*smoothstep(0.75,0.45,h.y); c=mix(c,vec3(0.8,0.82,0.9),sm*0.6);
  if(p.y<g){ c=vec3(0.84,0.91,1.0)*(0.72+0.36*vn(p*vec2(20.0,34.0))); c+=vec3(0.6,0.3,0.05)*exp(-length((p-vec2(0.03,-0.38))*vec2(2.2,6.0)))*0.8; }
  vec2 s=p-vec2(-0.2,-0.3); float b=min(length(s-vec2(0.0,0.045))-0.055,min(length(s-vec2(0.0,0.125))-0.04,length(s-vec2(0.0,0.187))-0.028)); if(b<0.0) c=vec3(0.97,0.99,1.0)*(0.85-s.x*2.0); if(abs(s.x)<0.03&&abs(s.y-0.213)<0.008||abs(s.x)<0.018&&s.y>0.21&&s.y<0.25) c=vec3(0.08); if(abs(s.y-0.16)<0.009&&abs(s.x)<0.033) c=vec3(0.85,0.12,0.12);
  for(int i=0;i<5;i++){ float f=float(i), z=13.0+f*5.0; vec2 q=p; float sw=k*2.6*exp(-dot(p,p)*2.0); q*=rot(sw*sin(uTime*0.9+f)); q+=vec2(0.05*sin(uTime*0.7+f*2.0+p.y*5.0),uTime*(0.05+0.018*f)*(1.0-k*1.6)+f*3.3); vec2 g2=floor(q*z), fr=fract(q*z)-0.5; float r=h2(g2+f*31.0); fr+=0.32*vec2(sin(r*50.0),cos(r*70.0)); c=mix(c,vec3(1.0),smoothstep(0.23,0.1,length(fr))*step(1.0-0.2*snow*(1.0+k*1.4),r)); }
  return c;
}
vec3 scene(vec2 p){
  float ph=mod(uTime,34.0), k=shake>0.5?smoothstep(0.0,0.8,ph)*smoothstep(11.0,2.5,ph):0.0, j=shake>0.5?smoothstep(0.0,0.3,ph)*smoothstep(2.4,1.5,ph):0.0; float table=-0.8;
  vec3 c=vec3(0.075,0.035,0.03)+vec3(0.36,0.15,0.045)*exp(-length(p-vec2(-uAspect*0.95,-0.1))*1.05); for(int i=0;i<16;i++){ float f=float(i); vec2 b=vec2((h1(f)*2.0-1.0)*uAspect,h1(f+20.0)*1.5-0.55); float r=0.035+0.075*h1(f+40.0), d=length(p-b); vec3 q=0.55+0.45*cos(6.283*(h1(f+7.0)*0.5+vec3(0.0,0.35,0.7))); c+=q*(smoothstep(r,r*0.75,d)*0.34+smoothstep(0.013,0.0,abs(d-r))*0.22)*(0.65+0.35*sin(uTime*(0.5+h1(f))+f)); }
  if(p.y<table){ c=vec3(0.24,0.12,0.065)*(0.45+0.85*vn(vec2(p.x*2.6,p.y*44.0))); c+=vec3(0.36,0.45,0.7)*exp(-length((p-vec2(0.0,table))*vec2(1.5,5.0)))*0.45; }
  vec2 q=p; q.x+=j*0.075*sin(uTime*24.0); q=(q-vec2(0.0,-0.8))*rot(j*0.12*sin(uTime*19.0))+vec2(0.0,-0.8);
  float by=(q.y+0.8)/0.27, bw=mix(0.56,0.43,clamp(by,0.0,1.0))+0.03*smoothstep(0.12,0.0,abs(by-0.13)); if(by>0.0&&by<1.0&&abs(q.x)<bw){ float u=q.x/bw; c=vec3(0.42,0.17,0.08)*(0.42+0.9*pow(max(0.0,1.0-abs(u+0.3)),1.5))*(0.8+0.4*vn(vec2(q.x*5.0,q.y*46.0))); if(abs(by-0.52)<0.19&&abs(q.x)<0.24){ c=vec3(0.95,0.72,0.28)*(0.55+0.45*sin(q.x*8.0+1.8)); if(abs(by-0.52)<0.11&&abs(q.x)<0.2) c*=0.5+0.6*step(0.45,vn(vec2(q.x*52.0,3.0))); } }
  vec2 g=q-vec2(0.0,0.1); float R=0.7, r=length(g); if(r<R&&g.y>-0.63){ float z=sqrt(1.0-r*r/(R*R)); vec2 l=g/(0.86+0.24*(1.0-z))*0.93; c=inside(l,k); float rim=pow(1.0-z,2.4); c=mix(c,vec3(0.6,0.78,1.0),rim*0.75); vec2 hl=(g-vec2(-0.3,0.36))*rot(-0.75); c+=vec3(1.0)*smoothstep(1.0,0.4,length(hl/vec2(0.15,0.05)))*0.65; float ar=smoothstep(0.018,0.0,abs(r-R*0.9))*smoothstep(0.2,0.8,dot(normalize(g),normalize(vec2(0.75,-0.55)))); c+=vec3(0.9,0.8,0.6)*ar*0.45; }
  return c;
}` });
