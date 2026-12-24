float hh(vec2 a){vec2 p=fract(a*vec2(.1031,.1137)+.13);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*17.3);}
float vn(vec2 p){vec2 i=floor(p);vec2 g=fract(p);vec2 f=g*g*(3.-2.*g);return mix(mix(hh(i),hh(i+vec2(1.,0.)),f.x),mix(hh(i+vec2(0.,1.)),hh(i+vec2(1.,1.)),f.x),f.y);}
float ln(float x,float w){float f=fwidth(x)+1e-5;float W=max(w,f*.6);float d=abs(fract(x-.5)-.5);return (1.-smoothstep(W-f*.6,W+f*.6,d))*min(1.,w/W);}
float fd(float s,vec2 q){return 1.-smoothstep(.25*s,.9*s,max(fwidth(q.x),fwidth(q.y)));}
float schoolLay(float id){return id==1.?0.:id==2.?18.:id==3.?10.:id==5.?7.:id==6.?27.:id==8.?28.:id==10.?30.:id==12.?17.:id==14.?20.:id==23.?14.:24.;}
float schoolBump(float id){return id==1.?1.:id==2.?.8:id==3.?.9:id==5.?.7:id==6.?.18:id==8.?1.:id==10.?.35:id==12.?.4:id==14.?.8:id==23.?.5:0.;}
float schoolMetal(float id){return id==3.?.45:id==4.?.15:id==22.?.25:id==24.?.75:0.;}
float schoolKeep(float id,vec2 q,vec2 fc){float r=1.;if(id==19.||id==20.){float s=id==19.?.075:.055;vec2 b=id==19.?vec2(q.x+q.y,q.x-q.y)/s:q/s;float f=max(fwidth(b.x),fwidth(b.y));float a=max(ln(b.x,.055),ln(b.y,.055));if(f<.55){r=step(.3,a);}else{vec2 k=mod(floor(fc),2.);r=step(k.x+k.y,.5);}}return r;}
vec4 schoolPaint(float id,vec2 q,vec3 k0,vec4 t){vec3 c=k0;float gR=.82;float sc=0.;
if(id==1.){sc=1.;c*=.92+.16*vn(q*.6);gR=t.w;}
else if(id==2.){sc=.8;c*=.95+.1*vn(q*.5);c*=1.-.25*max(ln(q.x/.4,.012),ln(q.y/.2,.024));gR=.75;}
else if(id==3.){sc=.7;c*=.95+.08*vn(q*.4);gR=.42;}
else if(id==4.){c*=1.-.45*max(ln(q.x/2.4,.004),ln(q.y/1.05,.009));c*=.96+.08*hh(floor(q/vec2(2.4,1.05)));c*=.97+.06*vn(q*vec2(9.,.7));gR=.45;}
else if(id==5.){sc=1.;c*=.9+.12*vn(q*1.3);c*=1.-.4*max(ln(q.x/1.8,.006),ln(q.y/1.8,.006));gR=t.w;}
else if(id==6.){sc=.75;float r=floor(q.y/.065);float a=q.x/1.7+hh(vec2(r,4.))*7.;float k=hh(vec2(r,floor(a)));c*=mix(1.,.86+.26*k,fd(.13,q));c*=1.-.3*max(ln(q.y/.065,.03),ln(a,.002));gR=.16+.10*vn(q*3.);}
else if(id==7.){vec2 s=floor(q/.6);c*=.965+.05*hh(s);c*=.95+.09*step(.62,vn(q*46.))*fd(.05,q)+.05*vn(q*7.);c*=1.-.16*max(ln(q.x/.6,.006),ln(q.y/.6,.006));gR=.20+.14*vn(q*2.3);}
else if(id==8.){sc=1.;vec2 s=floor(q/.5);c*=.93+.1*mod(s.x+s.y,2.);gR=.98;}
else if(id==9.){c*=1.-.34*max(ln(q.x/.6,.02),ln(q.y/1.2,.012));c*=.95+.08*step(.62,vn(q*70.))*fd(.03,q);gR=.95;}
else if(id==10.){sc=.5;float h=mod(q.y+.0005,4.2);c*=.985+.03*vn(q*3.);c=mix(c,vec3(.075,.08,.09),1.-smoothstep(.11,.115,h));c*=.93+.07*smoothstep(.1,1.1,h+vn(q*2.)*.4);gR=.62;}
else if(id==12.){sc=.9;gR=.42;}
else if(id==13.){float a=vn(q*34.);float b=vn(q*31.+9.);c*=mix(1.,.82+.3*step(.55,a)+.12*step(.7,b),fd(.06,q));c*=.94+.1*vn(q*.5);gR=.96;}
else if(id==14.){sc=.8;c*=.88+.2*vn(q*.35);gR=.93;}
else if(id==15.){float a=vn(q*.8);float s=ln(q.x*.31+vn(q*.35)*1.7+q.y*.13,.003)+ln(q.x*.12-q.y*.29+vn(q*.27+5.)*1.9,.002);c*=.93+.1*a;c=mix(c,vec3(.97),clamp(s,0.,1.)*.5);c=mix(c,vec3(.93,.95,.97),smoothstep(.55,.85,vn(q*.45+3.))*.4);gR=.14+.3*a;}
else if(id==16.){vec2 b=vec2(q.x/.042,mod(q.y+.0005,4.2)/.36);float s=floor(b.y);float k=hh(vec2(floor(b.x),s+2.));float u=fract(b.y);vec3 bk=.14+.5*(.5+.5*cos(6.283*(k*1.7+vec3(0.,.33,.62))));bk*=.45+.6*hh(vec2(floor(b.x)+7.,s));float g=step(u,.62+.26*hh(vec2(floor(b.x*.5),s+5.)))*step(.06,u);vec3 d=mix(vec3(.05,.04,.035),bk*(1.-.6*ln(b.x,.07))*(1.+.5*step(.40,u)*step(u,.46)),g);d=mix(d,vec3(.42,.29,.17),step(u,.06));c=mix(vec3(.2,.15,.12),d,fd(.12,q));}
else if(id==17.){c*=.95+.07*vn(q*1.7)+.03*vn(q*19.);gR=.85;}
else if(id==19.||id==20.){gR=.5;}
else if(id==22.){vec2 b=q/vec2(.31,.92);float u=fract(b.y);float x=abs(fract(b.x)-.5);c*=1.-.62*max(ln(b.x,.014),ln(b.y,.006));c*=1.-.45*step(.74,u)*step(u,.9)*step(x,.26)*step(.5,fract(u*46.))*fd(.05,q);c*=1.+.5*step(abs(u-.5),.045)*step(abs(fract(b.x)-.84),.05)*fd(.1,q);c*=.93+.10*vn(q*4.);gR=.36;}
else if(id==23.){sc=.35;c*=.94+.08*hh(floor(q/.15));c*=1.-.3*max(ln(q.x/.15,.02),ln(q.y/.15,.02));gR=.16;}
else if(id==24.){gR=.26+.1*vn(q*30.);}
c*=mix(vec3(1.),t.rgb,sc);return vec4(c,gR);}
