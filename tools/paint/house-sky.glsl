float sh(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
float sn(vec2 p){vec2 i=floor(p);vec2 g=fract(p);vec2 f=g*g*(3.-2.*g);return mix(mix(sh(vec3(i,0.)),sh(vec3(i+vec2(1.,0.),0.)),f.x),mix(sh(vec3(i+vec2(0.,1.),0.)),sh(vec3(i+vec2(1.,1.),0.)),f.x),f.y);}
float fb(vec2 p){return .5*sn(p)+.25*sn(p*2.03)+.125*sn(p*4.12)+.0625*sn(p*8.36)+.031*sn(p*17.);}
vec3 houseSky(vec3 d,vec3 top,vec3 mid,vec3 hor,float stars,float clouds,float aur,float t){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,mid,smoothstep(0.,.22,y));c=mix(c,top,smoothstep(.15,.75,y));
  if(stars>0.){vec3 q=floor(v*150.);float s=sh(q);vec3 f=fract(v*150.)-.5;c+=stars*step(.9965,s)*smoothstep(.36,.0,length(f))*(.6+.6*sh(q+3.))*smoothstep(.02,.2,y);}
  vec2 p=v.xz/(y+.12);if(clouds>0.){float k=smoothstep(.42,.78,fb(p*.9+t*.004));float under=smoothstep(.42,.9,fb(p*.9+t*.004+vec2(.10,.16)));c=mix(c,mix(hor*1.12,vec3(1.),.35)*clamp(length(hor),.25,1.05)*(1.06-.30*under),k*clouds*smoothstep(.0,.16,y));}
  if(aur>0.){float w=fb(vec2(v.x*3.+t*.02,t*.03));float e=(y-.26-.16*w)*7.;float b=exp(-e*e);float r=.5+.5*fb(vec2(atan(v.x,v.z)*22.,t*.09));c+=aur*b*r*mix(vec3(.05,.7,.38),vec3(.35,.2,.7),smoothstep(.25,.48,y))*smoothstep(.1,.6,.35-v.z);}
  return c;}
