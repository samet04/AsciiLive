// Lavalampe – Zähe, leuchtende Blasen steigen auf, verschmelzen und sinken wieder. Drumherum glimmt das Zimmer mit.
AsciiShader({ still: 17, fragment: `
uniform vec3 lava, liquid; uniform float blobs;
float width(float y){ return y>0.0 ? mix(0.36,0.2,pow(clamp(y/0.72,0.0,1.0),1.15)) : mix(0.36,0.27,pow(clamp(-y/0.5,0.0,1.0),1.4)); }
float field(vec2 p){
  float s=0.0; for(int i=0;i<14;i++){ if(float(i)>=blobs) break; float k=float(i), a=uTime*(0.10+0.09*h1(k))+k*2.4, y=0.1+0.57*sin(a+0.5*sin(a*0.7)), r=(0.062+0.055*h1(k+5.0))*(1.0+0.12*sin(uTime*0.6+k)); vec2 c=vec2((width(y)-r*0.9)*0.72*sin(uTime*(0.11+0.05*h1(k+9.0))+k*4.1),y), d=(p-c)*vec2(1.0,0.84); s+=r*r/(dot(d,d)+0.0006); }
  s+=0.02/(0.0008+pow(max(p.y+0.5,0.0),2.0)*2.2+0.02); s+=0.006/(0.0008+pow(max(0.72-p.y,0.0),2.0)*2.6+0.012); return s;
}
vec3 scene(vec2 p){
  p.y+=0.02; float table=-0.79; vec3 gl=mix(lava,liquid,0.35); float d=length((p-vec2(0.0,0.12))*vec2(0.8,0.75));
  float wall=0.8+0.2*step(0.5,fract(p.x*2.4)); wall*=0.86+0.22*vn(vec2(p.x*36.0,p.y*3.0)); vec3 c=(vec3(0.05,0.035,0.055)+gl*0.62*exp(-d*1.75)*(0.92+0.08*sin(uTime*0.4)))*wall;
  vec2 f=p-vec2(uAspect*0.6,0.38); if(max(abs(f.x)-0.24,abs(f.y)-0.3)<0.0){ bool in1=max(abs(f.x)-0.2,abs(f.y)-0.26)<0.0; vec3 v=vec3(0.03,0.04,0.11)+vec3(0.8,0.85,1.0)*step(0.975,h2(floor(p*48.0)))*0.7; float dm=length(f-vec2(0.07,0.11)); v=mix(v,vec3(0.9,0.88,0.75),smoothstep(0.055,0.045,dm)); if(f.y<-0.14+0.05*sin(f.x*17.0)) v=vec3(0.04,0.03,0.07); if(min(abs(f.x),abs(f.y))<0.01) v=vec3(0.16,0.09,0.06); c=in1?v:vec3(0.2,0.11,0.07)+gl*0.08; }
  float bx=p.x+uAspect*0.62; if(p.y>table&&p.y<table+0.5&&abs(bx)<0.3){ float k=floor((bx+0.3)*13.0), h=0.3+0.17*h1(k+3.0); if(p.y<table+h){ vec3 b=0.35+0.3*cos(6.283*(h1(k)+vec3(0.0,0.3,0.6))); float e=fract((bx+0.3)*13.0); c=b*(0.35+0.65*sin(e*3.1416))*(0.25+gl*0.75); if(abs(p.y-table-h*0.75)<0.014) c+=0.16; } }
  if(p.y<table){ float t=vn(vec2(p.x*3.0,p.y*42.0)); c=vec3(0.2,0.11,0.065)*(0.5+0.7*t); c+=gl*exp(-abs(p.x)*1.9)*(0.42+0.3*t)*exp((p.y-table)*2.2); }
  float w=width(p.y-0.0), ax=abs(p.x);
  if(p.y>-0.5&&p.y<0.72&&ax<w){ float s=field(p), e=0.012, u=ax/w; vec2 g=vec2(field(p+vec2(e,0.0))-s,field(p+vec2(0.0,e))-s)/e; float in_=smoothstep(0.94,1.1,s), heat=smoothstep(0.75,-0.55,p.y);
    vec3 bg=liquid*(0.42+0.75*heat)*(1.0-0.3*u*u)+lava*0.3*smoothstep(0.35,1.0,s); vec3 n=normalize(vec3(-g*0.09,1.0)); float df=clamp(dot(n,normalize(vec3(-0.45,0.5,0.75))),0.0,1.0); vec3 lv=mix(lava,vec3(1.0,0.9,0.45),0.5*heat)*(0.5+0.72*df)+vec3(1.0,0.9,0.75)*pow(df,14.0)*0.4;
    c=mix(bg,lv,in_); c+=vec3(1.0)*smoothstep(0.035,0.0,abs(p.x+w*0.72))*0.28*smoothstep(-0.45,0.1,p.y)+vec3(1.0)*smoothstep(0.014,0.0,abs(p.x-w*0.84))*0.16; c*=1.0-0.45*smoothstep(0.86,1.0,u); }
  float cap=mix(0.2,0.13,(p.y-0.72)/0.2); if(p.y>=0.72&&p.y<0.92&&ax<cap){ float u=p.x/cap; c=vec3(0.75,0.72,0.74)*(0.22+0.55*pow(max(0.0,1.0-abs(u+0.35)*1.4),2.0)+0.25*pow(max(0.0,1.0-abs(u-0.7)*4.0),2.0))+gl*0.2*smoothstep(0.82,0.72,p.y); }
  float bs=p.y>-0.64?mix(0.17,0.27,(p.y+0.64)/0.14):mix(0.3,0.17,(p.y-table)/(-0.64-table)); if(p.y<=-0.5&&p.y>table&&ax<bs){ float u=p.x/bs; c=vec3(0.75,0.72,0.74)*(0.2+0.6*pow(max(0.0,1.0-abs(u+0.35)*1.4),2.0)+0.25*pow(max(0.0,1.0-abs(u-0.7)*4.0),2.0))+gl*0.35*smoothstep(-0.62,-0.5,p.y); }
  return c;
}` });
