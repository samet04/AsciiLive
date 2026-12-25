// Wasserfall – Ein breiter Wasserfall stürzt zwischen moosigen Felsen in einen See, Gischt und Regenbogen inklusive.
AsciiShader({ still: 11, fragment: `
uniform float flow, rainbow;
vec3 scene(vec2 p){
  float w=0.42*sqrt(flow)*(1.0+0.16*(1.0-p.y)), pool=-0.55, x=p.x+0.05*sin(p.y*3.0);
  vec3 c=mix(vec3(0.7,0.88,0.95),vec3(0.28,0.56,0.82),smoothstep(0.55,1.0,p.y));
  float far=0.72+0.12*fbm(vec2(p.x*2.2,4.0)); if(p.y<far) c=vec3(0.26,0.45,0.42)*(0.75+0.5*vn(p*vec2(30.0,18.0)));
  float edge=w+0.05*(fbm(vec2(p.y*5.0,sign(p.x)*7.0+3.0))-0.4), top=0.6+0.5*smoothstep(0.35,1.5,abs(p.x))+0.14*fbm(vec2(p.x*3.5,1.0));
  if(p.y<top){
    float a=abs(x), bed=fbm(vec2(p.x*1.4,p.y*5.5)), rough=fbm(p*vec2(7.0,11.0)+3.0), side=smoothstep(edge,edge+0.9,a);
    vec3 r=mix(vec3(0.2,0.2,0.22),vec3(0.44,0.4,0.36),smoothstep(0.25,0.7,bed))*(0.5+0.95*rough);
    float ms=smoothstep(0.42,0.58,fbm(p*vec2(3.2,5.0)+11.0)+0.18*side); r=mix(r,vec3(0.16,0.42,0.14)*(0.55+1.0*vn(p*vec2(40.0,34.0))),ms); r*=0.6+0.5*smoothstep(1.7,0.4,a); r*=0.55+0.45*smoothstep(edge,edge+0.16,a); c=r;
    if(a<edge){ float d=(0.62-p.y), sp=uTime*(0.9+0.25*d); vec2 q=vec2(x*9.0/w*0.42+0.25*sin(d*4.0+x*7.0),sqrt(max(d,0.0)+0.05)*3.0-sp*1.25);
      float s=fbm(q*vec2(1.6,1.0)), s2=fbm(q*vec2(4.2,1.3)+5.0), v=0.35+0.95*(s*0.62+s2*0.55); v*=0.75+0.25*smoothstep(edge,edge*0.5,a); c=mix(vec3(0.16,0.42,0.58),vec3(0.96,1.0,1.0),smoothstep(0.55,1.02,v)); c=mix(c,vec3(0.2,0.5,0.55),smoothstep(0.05,0.0,d)*0.7);
      float rk=smoothstep(0.1,0.07,length((vec2(x,p.y)-vec2(0.12,0.05))*vec2(1.0,1.5))); c=mix(c,vec3(0.17,0.18,0.17)*(0.6+rough),rk*0.9); }
  }
  if(p.y<pool){
    float d=pool-p.y, z=0.3/(d+0.06); vec2 q=vec2(p.x*z*1.2,z*3.2); float r=length(vec2(p.x,d*2.6)), wv=sin(r*34.0-uTime*4.2)*exp(-r*1.6)+1.3*(fbm(q*2.2+vec2(0.0,uTime*0.5))-0.45);
    c=mix(vec3(0.03,0.2,0.24),vec3(0.12,0.48,0.5),0.5+0.5*wv); c+=vec3(0.85,1.0,1.0)*smoothstep(0.42,0.75,wv)*0.55; c=mix(c,vec3(0.05,0.16,0.1),smoothstep(0.8,1.7,abs(p.x))*0.65);
    float st=fbm(vec2(p.x*3.0,8.0)); if(d>0.25+0.32*(1.0-smoothstep(0.7,1.5,abs(p.x)))+0.12*st) c=vec3(0.1,0.13,0.11)*(0.5+1.3*fbm(p*9.0))+vec3(0.05,0.16,0.04)*vn(p*30.0);
  }
  float g=exp(-pow(abs(p.x)/(w*1.5),2.0))*exp(-pow((p.y-pool-0.05)/0.24,2.0)), m=fbm(p*vec2(2.6,3.4)+vec2(0.1*sin(uTime*0.3),-uTime*0.32)); c=mix(c,vec3(0.93,0.98,1.0),clamp(g*(0.35+1.25*m),0.0,0.95));
  if(rainbow>0.5){ float r=length(p-vec2(0.35,-0.85)), k=(r-0.74)/0.13; if(k>0.0&&k<1.0) c+=(0.5+0.5*cos(6.283*(k*0.8+vec3(0.5,0.17,0.83))))*sin(k*3.1416)*0.34*smoothstep(-0.65,-0.2,p.y); }
  float fr=smoothstep(0.0,0.03,abs(p.x)-uAspect*0.86-0.16*sin(p.y*3.0+0.4)-0.1*vn(vec2(p.y*16.0,sign(p.x)*4.0+uTime*0.25))); c=mix(c,vec3(0.03,0.11,0.05)*(0.4+1.5*vn(p*26.0)),fr);
  return c;
}` });
