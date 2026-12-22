import * as THREE from 'three';
// Every wall in the city is drawn by this one shader. Per wall: style, material, window layout, shopfront and trim, packed in aS.x.
export const facadeUniforms={uNight:{value:0},uSnow:{value:0},uSunW:{value:new THREE.Vector3(0,1,0)},uZenC:{value:new THREE.Color('#1c5cae')},uHorC:{value:new THREE.Color('#c4dcea')}};
export const MT={brick:0,ashlar:1,stucco:2,concrete:3,metal:4,ribbed:5,siding:6,corduroy:7,tile:8,wood:9};
export const WL={punched:0,pairs:1,triples:2,ribbon:3,curtain:4,grid:5,wide:6,bank:7,blank:8,strips:9};
export const SC={none:0,classic:1,modern:2,small:3,arcade:4,blank:5};
export const pack=(st,mt=0,wl=0,sc=0,tr=0)=>st+mt*16+wl*256+sc*4096+tr*65536;
const HEAD=`
varying vec4 vU;flat varying vec4 vS;varying vec3 vWN;varying vec3 vWP;uniform float uNight,uSnow;uniform vec3 uSunW,uZenC,uHorC;
float gPx,fGlass,fH,fRough;vec3 fEmit;vec2 gV,gS;float gLit,gDay;vec3 gR,gVd;
float h1(float n){return fract(sin(n*127.1)*43758.5453);}float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float bx(float x,float a,float b){float w=gPx*.45+1e-4;return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}
float hb(float x,float a,float b){return step(a,x)*step(x,b);}
float ln(float x,float p,float t){float w=gPx*.6;float f=abs(fract(x/p+.5)-.5)*p;return (1.-smoothstep(t,t+w,f))*(1.-smoothstep(p*.25,p*.6,w));}
vec3 pal(float h){return h<.16?vec3(.55,.50,.42):h<.3?vec3(.62,.60,.56):h<.42?vec3(.30,.34,.36):h<.55?vec3(.46,.30,.22):h<.66?vec3(.36,.42,.34):h<.8?vec3(.66,.62,.52):h<.9?vec3(.24,.27,.36):vec3(.5,.22,.2);}
void wall(inout vec3 c,float mt,vec2 p,float sd){
  float px=gPx;float n=vn(p*.55+sd*40.),g=vn(p*vec2(5.,.45)+sd*9.);
  if(mt<.5){float r=floor(p.y/.076);vec2 q=vec2(p.x/.225+mod(r,2.)*.5,r);float f=smoothstep(.03,.16,px);float v=h2(floor(q));c*=mix(.74+.5*v,1.,f*.8);c=mix(c,c*vec3(.78,.70,.72),step(.86,h2(floor(q)+7.))*(1.-f)*.7);float m=max(ln(p.y,.076,.0055),ln(p.x+mod(r,2.)*.1125,.225,.0055));c=mix(c,vec3(.50,.47,.42)*(.6+.5*dot(c,vec3(.6))),m*.55);fH-=m*.006;}
  else if(mt<1.5){float r=floor(p.y/.42);vec2 q=vec2(p.x/.86+mod(r,2.)*.5,r);float f=smoothstep(.1,.5,px);c*=mix(.9+.2*h2(floor(q)),1.,f);c*=.94+.12*vn(p*7.);float m=max(ln(p.y,.42,.007),ln(p.x+mod(r,2.)*.43,.86,.006));c*=1.-m*.38;fH-=m*.012;fRough=.82;}
  else if(mt<2.5){c*=.93+.12*vn(p*2.1+sd*7.)+.05*(vn(p*24.)-.5);float m=max(ln(p.y,3.4,.008),ln(p.x,4.2,.008));c*=1.-m*.22;fH+=vn(p*38.)*.0016-m*.006;}
  else if(mt<3.5){vec2 q=floor(p/vec2(1.5,1.75));c*=.91+.15*h2(q+sd);c*=.93+.12*vn(p*3.);float m=max(ln(p.x,1.5,.009),ln(p.y,1.75,.009));c*=1.-m*.4;fH-=m*.012;vec2 t=abs(fract(p/vec2(1.5,1.75))-.5)*vec2(1.5,1.75)-vec2(.48,.6);c*=1.-.35*(1.-smoothstep(.02,.032,length(t)))*(1.-smoothstep(.02,.06,px));}
  else if(mt<4.5){vec2 z=vec2(1.55,.78);vec2 q=floor(p/z);c*=.9+.2*h2(q+sd*3.);float m=max(ln(p.x,z.x,.008),ln(p.y,z.y,.008));c*=1.-m*.55;fH-=m*.012;fRough=.42;}
  else if(mt<5.5){float w=abs(fract(p.x/.2)-.5)*2.;c*=mix(.82+.3*smoothstep(.3,.6,w),1.,smoothstep(.05,.18,px));fH+=smoothstep(.35,.55,w)*.02;fRough=.5;}
  else if(mt<6.5){float r=p.y/.155,k=fract(r);c*=mix(1.-.42*smoothstep(.86,1.,k)+.05*k,1.,smoothstep(.05,.2,px));c*=.97+.05*h1(floor(r)+sd*9.);fH+=(1.-k)*.013*smoothstep(0.,.1,k);float j=floor(r);c*=1.-.25*(1.-smoothstep(.004,.004+px*.5,abs(mod(p.x+h1(j)*3.6,3.6)-1.8)))*(1.-smoothstep(.02,.07,px));fRough=.7;}
  else if(mt<7.5){float w=abs(fract(p.x/.16)-.5)*2.;c*=mix(.62+.5*smoothstep(.12,.7,w),.97,smoothstep(.05,.16,px));c*=.92+.14*vn(p*vec2(9.,1.4));fH+=smoothstep(.1,.7,w)*.03;}
  else if(mt<8.5){vec2 q=floor(p/vec2(.2,.1));c*=.88+.24*h2(q);float m=max(ln(p.x,.2,.004),ln(p.y,.1,.004));c=mix(c,vec3(.6,.58,.54),m*.4);fH-=m*.004;fRough=.32;}
  else{float r=floor(p.y/.14);c*=.72+.5*h2(vec2(r,floor(p.x/2.4+h1(r)*3.)));c*=1.-.6*ln(p.y,.14,.007);c*=.9+.2*vn(vec2(p.x*2.,p.y*44.));fH-=ln(p.y,.14,.007)*.012;fRough=.62;}
  c*=.90+.17*n;c*=1.-.13*smoothstep(.5,.95,g)*smoothstep(0.,2.,p.y);}
vec3 street(float gl){ // what the glass sees: sky, or the far side of the street
  float dn=max(.08,dot(gR,vWN));vec3 T=vec3(-vWN.z,0.,vWN.x);float D=24.;vec3 q=vWP+gR*(D/dn);float s=dot(q,T),b=floor(s/13.+h1(floor(dot(vWP,vWN)*.02))*7.);float H=5.+15.*h1(b*3.7)*h1(b*1.3+2.);float y=q.y-(vWP.y-vU.y);
  vec3 sky=mix(uHorC,uZenC,pow(clamp(gR.y,0.,1.),.6))*(1.+.12*vn(gR.xz*4./(gR.y+.25)));float e=smoothstep(-.6,.6,H-y);
  vec3 bc=pal(h1(b*9.1))*.34*(.55+.6*h1(b*5.))*gDay;float w=hb(fract(s/2.7),.28,.72)*hb(fract(y/3.4),.28,.75);bc=mix(bc,uHorC*.32,w*.55);bc+=w*uNight*vec3(.5,.34,.16)*step(.6,h2(floor(vec2(s/2.7,y/3.4))));if(y<0.)bc=vec3(.17,.165,.155)*gDay;return mix(sky,bc,e);}
vec3 room(vec2 p,vec2 id,float rw,float x0,float fh,float dp,float lit,float shop){ // box behind the glass
  float h=h2(id+vS.y*91.);vec3 d=vec3(gV,1.);float tx=(d.x>0.?x0+rw-p.x:x0-p.x)/(abs(d.x)<1e-3?1e-3*sign(d.x+1e-6):d.x);float ty=((d.y>0.?fh:0.)-p.y)/(abs(d.y)<1e-3?1e-3*sign(d.y+1e-6):d.y);float t=min(dp,min(tx,ty));vec3 q=vec3(p,0.)+d*t;
  vec3 wc=mix(vec3(.62,.58,.51),pal(h1(h*7.)),.35),r;float up=0.;
  if(t==ty){if(d.y>0.){float f=hb(fract((q.x-x0)/1.6),.3,.7)*hb(fract(q.z/2.2),.38,.62);r=vec3(.60,.59,.56);up=f*(lit>0.?1.:.12);}else r=mix(vec3(.30,.23,.16),vec3(.36,.35,.33),step(.5,h1(h*3.)))*(.85+.2*vn(q.xz*3.));}
  else if(t==tx)r=wc*.82;else{r=wc;if(shop>.5){float sh=fract(q.y/.52);r=mix(r,pal(h2(floor(vec2(q.x/.23,q.y/.52))+id))*(.5+.6*h2(floor(vec2(q.x/.23,q.y/.52)))),hb(sh,.1,.1+.55*h2(floor(vec2(q.x/.23,q.y/.52))+3.)+.2)*hb(q.y,.4,2.5)*step(.25,h1(floor(q.x/2.1)+h*9.)));r*=1.-.5*hb(sh,.0,.07)*hb(q.y,.4,2.6);}else{float pc=floor(q.x/1.3);r=mix(r,pal(h1(pc+h*31.))*.8,hb(fract(q.x/1.3),.25,.75)*hb(q.y,1.2,1.95)*step(.55,h1(pc*3.+h)));}}
  if(shop>.5){float z1=1.05;if(t>z1){vec2 k=p+d.xy*z1;float ce=floor(k.x/.82),cx=fract(k.x/.82)-.5,hh=h1(ce*3.3+h*17.);if(hh>.34){float H=.55+hh*1.15;float bd=1.-smoothstep(.17+.1*h1(ce*5.),.19+.1*h1(ce*5.),abs(cx)*.82*(1.+.7*smoothstep(H*.6,H,k.y)));float m=bd*hb(k.y,.32,H);if(m>.5){r=pal(h1(ce*7.7+h*5.))*(.7+.5*vn(k*9.));t=z1;up=0.;}else if(k.y<.32){r=vec3(.42,.36,.29);t=z1;up=0.;}}}}
  float fall=mix(1.,.38,clamp(t/dp,0.,1.));vec3 day=r*(mix(.17,.32,shop)*exp(-t*.42)+.03)*gDay;vec3 L=mix(vec3(1.,.74,.44),vec3(.88,.92,1.),step(shop>.5?.45:.84,h1(h*7.)));return day+(r*fall*1.15+up*2.4)*L*lit*mix(.16,.95,uNight);}
void winx(inout vec3 c,float u,float v,vec4 b,vec2 id,float lit,vec2 mul,vec3 fc,float dp,float coat,float fh,float shop){
  float m=bx(u,b.x,b.y)*bx(v,b.z,b.w);if(m<.004)return;float px=gPx;float fa=1.-smoothstep(.10,.34,px);vec2 s=gV*dp*fa;float ui=u+s.x,vi=v+s.y;float W=b.y-b.x,H=b.w-b.z;
  float gl=step(b.x,ui)*step(ui,b.y)*step(b.z,vi)*step(vi,b.w);vec3 wc=c;
  float sh=1.;if(gLit>0.){vec2 k=vec2(ui,vi)+gS*dp;sh=hb(k.x,b.x,b.y)*hb(k.y,b.z,b.w);}sh=mix(1.,sh,fa);
  vec3 rv=c*(vi>b.w?.42:vi<b.z?1.05:.72);if(vi<b.z&&uSnow>.5)rv=vec3(.86,.89,.93);
  float fw=min(.06,W*.08)+px*.25;float ix=(ui-b.x)/W,iy=(vi-b.z)/H;float fr=1.-hb(ui,b.x+fw,b.y-fw)*hb(vi,b.z+fw,b.w-fw);if(mul.x>1.)fr=max(fr,1.-smoothstep(fw*.42,fw*.42+px*.5,abs(fract(ix*mul.x+.5)-.5)/mul.x*W)*1.);if(mul.y>1.)fr=max(fr,1.-smoothstep(fw*.42,fw*.42+px*.5,abs(fract(iy*mul.y+.5)-.5)/mul.y*H));
  fr*=step(0.,ix)*step(ix,1.);float h=h2(id+vS.y*91.);float on=step(h1(h*53.),lit);if(shop>.5)on=1.;
  vec3 in0=room(vec2(ui,vi),id,W+1.7,b.x-.85,max(fh-.3,b.w+.12),shop>.5?5.5:3.6,on,shop);
  if(shop<.5){float bl=step(.42,h1(h*17.))*(.15+.7*h1(h*31.));float bm=step(1.-bl,iy);vec3 bc=mix(vec3(.62,.60,.55),vec3(.72,.71,.68),h)*(.86+.14*step(.35,fract(vi*22.))*(1.-smoothstep(.015,.05,px)));vec3 bk=bc*(.21*gDay+.05)+bc*on*uNight*vec3(.7,.48,.25);in0=mix(in0,bk,bm);float cu=step(.7,h1(h*71.))*step(abs(ix-.5),.5)*step(.30,abs(ix-.5));in0=mix(in0,mix(vec3(.55,.5,.43),pal(h1(h*3.)),.4)*(.18*gDay+.05+on*uNight*.3),cu*(1.-bm)*(.8+.2*sin(ui*60.)));}
  float co=max(.0,dot(-gVd,vWN));float F=clamp(.05+.95*pow(1.-co,5.)+coat,0.,1.);vec3 g=mix(in0,street(1.),F);g*=mix(.72,1.,sh);
  vec3 f2=fc*mix(.5,1.,sh);
  float G=gl*(1.-fr);c=mix(c,mix(rv,f2,gl),m);c=mix(c,vec3(0.),m*G);fEmit+=g*m*G;fGlass=max(fGlass,m*G);fRough=mix(fRough,.5,m*fr*gl);}
void lint(inout vec3 c,float u,float v,float a,float b,float y0,float y1,vec3 tc,float k){float m=bx(u,a,b)*bx(v,y0,y1);c=mix(c,tc*(.93+.1*vn(vec2(u,v)*6.)),m*k);fH+=m*.03;}
// one window per pixel: layouts only choose it, winx draws it once
float qU,qV,qL,qDp,qCo,qFh,qSh,qOn;vec4 qB;vec2 qId,qM;vec3 qF;
void W(float u,float v,vec4 b,vec2 id,float lit,vec2 mul,vec3 fc,float dp,float co,float fh,float sh){if(u<b.x-.02||u>b.y+.02||v<b.z-.02||v>b.w+.02)return;qU=u;qV=v;qB=b;qId=id;qL=lit;qM=mul;qF=fc;qDp=dp;qCo=co;qFh=fh;qSh=sh;qOn=1.;}
void facade(inout vec3 c){
  fGlass=0.;fEmit=vec3(0.);fRough=.9;fH=0.;qOn=0.;float code=floor(vS.x+.5);float s=mod(code,16.),mt=mod(floor(code/16.),16.),wl=mod(floor(code/256.),16.),sc=mod(floor(code/4096.),16.),tr=floor(code/65536.);
  float sd=vS.y,fr=vS.z,fh=vS.w,u=vU.x,v=vU.y,L=vU.z,H=vU.w;gVd=normalize(vWP-cameraPosition);gPx=fwidth(u)+fwidth(v);
  if(s>7.5&&s<8.5){float r=floor(v/.145),k=fract(v/.145);float f=smoothstep(.05,.3,gPx);vec2 q=vec2(floor(u/.31+mod(r,2.)*.5+h1(r)*.3),r);c*=mix(.70+.55*h2(q),1.,f*.85);c*=mix(1.-.5*smoothstep(.0,.16,.16-k),1.,f);c*=.88+.22*vn(vWP.xz*.55);fH+=(1.-k)*.014*(1.-f);fRough=.95;return;}
  if(s>8.5&&s<9.5){float f=1.-smoothstep(.05,.4,fwidth(vWP.x));c*=.8+.32*h2(floor(vWP.xz*16.))*f+.16*(1.-f);c*=.84+.28*vn(vWP.xz*.32);c=mix(c,c*.62,smoothstep(.62,.72,vn(vWP.xz*.17+9.))*.55);return;}
  if(s>9.5&&s<10.5){c*=.95+.08*vn(vWP.xz*2.+vWP.y);return;}
  vec3 N=normalize(vWN),T=vec3(-N.z,0.,N.x);float dn=max(.10,-dot(gVd,N));gV=clamp(vec2(dot(gVd,T),gVd.y)/dn,-5.,5.);float sn=dot(uSunW,N);gLit=sn;gS=sn>.02?vec2(dot(uSunW,T),uSunW.y)/sn:vec2(0.);gR=reflect(gVd,N);gDay=1.-uNight*.94;
  if(s>10.5&&s<11.5){float py=fract(v/.55),px2=fract((u-L*.5)/.61);c*=.94+.08*vn(vec2(u,v)*3.);float m=1.-hb(py,.12,.88)*hb(px2,.1,.9);c*=1.-.12*m;fH-=ln(v,.55,.012)*.02+m*.006;c*=1.-.35*ln(v,.55,.008);fRough=.6;return;}
  if(s>11.5){float r=floor(v/.17);vec2 q=vec2(u/.36+mod(r,2.)*.5+h1(r)*.4,r);c*=.62+.72*h2(floor(q));c*=.85+.3*vn(vec2(u,v)*11.);float m=max(ln(v,.17,.01),ln(u+(mod(r,2.)*.5+h1(r)*.4)*.36,.36,.01));c*=1.-.5*m;fH+=h2(floor(q))*.02-m*.02;return;}
  vec3 TR=tr<.5?vec3(.60,.57,.50):tr<1.5?vec3(.035,.036,.04):tr<2.5?c*.62:tr<3.5?vec3(.78,.77,.74):vec3(.24,.13,.08);vec3 FC=tr>.5&&tr<1.5?vec3(.03):tr>2.5&&tr<3.5?vec3(.74,.73,.70):vec3(.10,.095,.09);
  bool shopW=sc>.5&&fr>.2&&L>2.6&&v<3.9&&s>2.5&&s<4.5;float nf=max(1.,floor((H-.5)/fh+.35));float gf=s>2.5&&s<4.5&&nf>1.5?max(0.,H-.6-(nf-1.)*fh):0.;
  float fl,fv;if(gf>0.){if(v<gf){fl=0.;fv=v;}else{fl=1.+floor((v-gf)/fh);fv=(v-gf)-(fl-1.)*fh;}}else{fl=floor(v/fh);fv=v-fl*fh;}if(fl>=nf){fl=nf;fv=-9.;}
  float base=.72+.28*smoothstep(-.3,1.7,v);vec3 c0=c;float N7=floor(N.x*7.)*13.+floor(N.z*5.)*3.;
  float cw=wl<.5?3.:wl<1.5?3.7:wl<2.5?5.2:wl<3.5?1.9:wl<4.5?1.55:wl<5.5?1.62:wl<6.5?4.3:wl<7.5?4.4:wl<8.5?5.:2.7;if(s<.5)cw=3.1;else if(s>1.5&&s<2.5)cw=3.7;else if(s>4.5&&s<5.5)cw=3.8;else if(s>5.5&&s<6.5&&wl<.5)cw=3.;else if(s>6.5)cw=5.4;
  float n=max(1.,floor(L/cw+.3)),w=L/n,ci=floor(u/w),cu=u-ci*w;vec2 id=vec2(ci+N7,fl+sd*77.);
  // --- wall first, once
  float wm=s<.5?mt:s<1.5?6.:s>6.5?5.:mt;if(s<.5&&mt>1.5&&mt<2.5&&v<1.05&&h1(sd*23.)<.5&&fr>.5){c*=.62;wm=h1(sd*29.)<.5?0.:1.;}if(shopW&&sc>1.5&&sc<2.5&&v>3.05){c=c0*(dot(c0,vec3(.33))>.3?.35:1.);wm=4.;}
  wall(c,wm,vec2(u,v),sd);
  if(s<.5){ // houses
    if(v<.38)c=vec3(.46,.45,.42)*(.85+.25*vn(vec2(u,v)*5.));
    vec3 wt=tr>.5&&tr<1.5?vec3(.05):vec3(.80,.79,.76);float mid=floor(n*.5);bool door=fr>.5&&fl<.5&&ci==mid;bool pic=fr>.5&&fl<.5&&!door&&w>2.4&&h1(ci+sd*41.)<.7;
    if(wl<7.5&&L>2.4&&!door&&fv>-1.&&h1(ci*3.1+fl*7.+sd*19.)>.12){float ww=pic?min(w-.7,2.5):clamp(w*.36,.75,1.35);float a=(w-ww)*.5,y0=pic?.82:1.02,y1=2.2;lint(c,cu,fv,a-.11,a+ww+.11,y0-.13,y1+.13,wt,1.);W(cu,fv,vec4(a,a+ww,y0,y1),id,.45,vec2(pic?3.:h1(ci+sd)<.5?2.:1.,pic?1.:h1(ci*3.+sd)<.4?2.:1.),wt,.09,.06,2.75,0.);}
    if(door&&L>2.){float m=w*.5;lint(c,cu,v,m-.60,m+.60,.32,2.58,wt,1.);float dk=h1(sd*3.);vec3 dc=dk<.2?vec3(.6,.59,.55):dk<.42?vec3(.045):dk<.56?vec3(.26,.035,.03):dk<.68?vec3(.04,.075,.15):dk<.8?vec3(.05,.11,.075):dk<.92?vec3(.2,.105,.05):vec3(.24,.25,.26);float dm=bx(cu,m-.47,m+.47)*bx(v,.38,2.46);vec2 dp=vec2((cu-m)/.94+.5,(v-.38)/2.08);float pn=(1.-hb(abs(dp.x-.5),.06,.38)*(hb(dp.y,.07,.42)+hb(dp.y,.48,.93)));c=mix(c,dc*(.8+.2*pn),dm);fRough=mix(fRough,.45,dm);c=mix(c,vec3(.5,.42,.25),bx(cu,m+.33,m+.39)*bx(v,1.3,1.46));W(cu,v,vec4(m-.3,m+.3,1.62,2.24),id,.8,vec2(3.,1.),dc,.03,.05,2.7,0.);}
  }else if(s<1.5){if(fr>.5&&L>2.6){float dw=min(L-.7,L>5.?4.9:2.6)*.5;float m=bx(u,L*.5-dw,L*.5+dw)*bx(v,.02,2.2);lint(c,u,v,L*.5-dw-.1,L*.5+dw+.1,0.,2.32,vec3(.72,.71,.68),1.);vec3 d=mix(vec3(.72,.71,.67),pal(h1(sd*13.))*.9,step(.7,h1(sd*5.)))*(1.-.3*ln(v,.55,.012));c=mix(c,d,m);fH-=ln(v,.55,.012)*.015*m;}
  }else if(s<2.5){ // apartments
    if(v<.7)c=mix(c,vec3(.5,.49,.46),.8);lint(c,u,fv,-1.,L+1.,fh-.26,fh,TR*.95,step(.45,h1(sd*4.)));
    bool bal=mod(ci,3.)==1.&&fl>.5;if(fv>-1.&&L>2.4){float ww=min(w*.6,2.4),a=(w-ww)*.5,lo=bal?.1:.88;W(cu,fv,vec4(a,a+ww,lo,2.3),id,.5,vec2(bal?2.:3.,1.),FC,.12,.08,fh,0.);}
    if(fr>.5&&v<2.75&&abs(u-L*.5)<1.7)W(u,v,vec4(L*.5-1.3,L*.5+1.3,.05,2.55),id,1.,vec2(2.,1.),vec3(.12),.35,.08,3.,0.);
  }else if(s<4.5){ // shops and offices
    if(shopW){
      float bn=max(1.,floor(L/(sc<1.5?5.6:sc<2.5?6.4:4.6)+.3)),bw=L/bn,bi=floor(u/bw),bu=u-bi*bw,sg=h1(bi*7.7+sd*31.);float dr=mod(bi,2.);vec2 si=vec2(bi+N7,sg*50.);
      if(sc<1.5){float pw=.26;vec3 bk=mix(c0*.5,pal(h1(sg*3.1))*.5,step(.5,sg));float m=1.-bx(bu,pw,bw-pw);if(v<.52)c=mix(bk*(.9+.15*vn(vec2(u,v)*8.)),c,m);
        W(bu,v,vec4(pw,bw-pw,.52,2.62),si,1.,vec2(max(2.,floor(bw/1.7)),1.),vec3(.07),.16,.03,3.5,1.);W(bu,v,vec4(pw,bw-pw,2.72,3.12),si,1.,vec2(max(3.,floor(bw/.85)),1.),vec3(.07),.1,.08,3.5,1.);
        vec3 sb=h1(sg*2.3)<.45?vec3(.045,.047,.05):mix(pal(h1(sg*4.7)),vec3(.08),.45);lint(c,bu,v,pw*.6,bw-pw*.6,3.2,3.84,sb,1.);float dx=bw*(.3+.4*sg);if(dr<.5&&hb(bu,dx-.58,dx+.58)*hb(v,.03,2.62)>.5){c=vec3(.07);qOn=0.;W(bu,v,vec4(dx-.5,dx+.5,.1,2.5),si,1.,vec2(1.,1.),vec3(.06),.5,.03,3.5,1.);}}
      else if(sc<2.5)W(bu,v,vec4(.12,bw-.12,.12,3.05),si,1.,vec2(max(2.,floor(bw/1.9)),1.),vec3(.035),.14,.05,3.7,1.);
      else if(sc<3.5){float dx=bw*.25;lint(c,bu,v,dx-.62,dx+.62,.0,2.5,TR,.9);W(bu,v,vec4(bw*.5+.1,bw-.5,.85,2.5),si,1.,vec2(2.,1.),FC,.14,.04,3.4,1.);W(bu,v,vec4(dx-.5,dx+.5,.08,2.35),si,1.,vec2(1.,1.),vec3(.05),.22,.04,3.4,1.);}
      else if(sc<4.5){W(bu,v,vec4(.42,bw-.42,.05,3.2),si,1.,vec2(3.,1.),vec3(.05),1.1,.05,3.6,1.);lint(c,u,v,-1.,L+1.,3.35,3.75,TR,.8);}
      else if(dr<.5){lint(c,bu,v,bw*.5-.6,bw*.5+.6,.0,2.4,vec3(.12),1.);c=mix(c,vec3(.16,.17,.18),bx(bu,bw*.5-.48,bw*.5+.48)*bx(v,.03,2.2));}
      base=mix(base,1.,.6);
    }else if(fv>-1.&&L>2.2){float k=fl<.5&&gf>4.2?gf-fh:0.,m=w*.5;
      if(wl<.5){float ww=clamp(w*.42,.9,1.5),a=(w-ww)*.5;lint(c,cu,fv,a-.1,a+ww+.1,.66,.8,TR,1.);lint(c,cu,fv,a-.12,a+ww+.12,2.45,2.72,TR,mt<.5?1.:.4);W(cu,fv,vec4(a,a+ww,.8,2.45),id,.36,vec2(1.,2.),FC,.18,.07,fh,0.);}
      else if(wl<2.5){float ct=wl<1.5?2.:3.,ww=wl<1.5?1.05:.98,g=.2,P=ww+g,h0=ct*.5*P;lint(c,cu,fv,m-h0-.1,m+h0+.1,.62,.78,TR,1.);float e=floor((cu-m+h0)/P);if(e>-.5&&e<ct-.5){float a=m-h0+e*P+g*.5;W(cu,fv,vec4(a,a+ww,.78,2.55),id+e*3.,.36,vec2(1.,2.),FC,.2,.07,fh,0.);}}
      else if(wl<3.5)W(u,fv,vec4(.35,L-.35,.95,2.6),id,.42,vec2(n,1.),FC,.16,.16,fh,0.);
      else if(wl<4.5)W(cu,fv,vec4(.0,w,.0,fh),id,.42,vec2(1.,1.),vec3(.12,.125,.13),.03,fv<.75?.9:.34,fh,0.);
      else if(wl<5.5){float ww=w*.42,a=(w-ww)*.5;c*=1.-.14*bx(fv,fh-.5,fh);W(cu,fv,vec4(a,a+ww,.75,2.35),id,.36,vec2(1.,1.),FC,.42,.06,fh,0.);}
      else if(wl<6.5)W(cu,fv,vec4(.45,w-.45,.72,2.62),id,.45,vec2(max(2.,floor((w-.9)/1.15)),1.),FC,.12,.1,fh,0.);
      else if(wl<7.5){float a=w*.24;lint(c,abs(cu-m),v,m-a+.32,m+.01,.9,H-1.7,TR,.75);W(cu,fv,vec4(a,w-a,fl<.5?1.2:.12,fl<.5?fh+k-.55:fh-.75),id,.4,vec2(3.,3.),vec3(.08,.07,.06),.45,.06,fh+k,0.);}
      else if(wl>8.5){float a=.42;c=mix(c,TR*.55,bx(cu,a,w-a));W(cu,fv,vec4(a,w-a,.95,2.75),id,.4,vec2(2.,1.),FC,.24,.1,fh,0.);}}
    if(mt<3.5&&wl!=4.){lint(c,u,v,-1.,L+1.,H-.62,H-.08,TR,mt<1.5?.85:.0);c*=1.-.4*bx(v,H-.72,H-.6);}
  }else if(s<5.5){if(v<.9)c=mix(c,vec3(.5,.48,.43),.8);float x=cu-w*.5,top=H*.7,r=min(w*.24,1.);if(L>4.){float o=v<top?abs(x):length(vec2(x,(v-top)*.62));c=mix(c,vec3(.62,.59,.51),(1.-smoothstep(r+.17,r+.2,o))*step(1.1,v));float m=(1.-smoothstep(r-.02,r+.01,o))*smoothstep(1.3,1.34,v);vec2 q=floor(vec2(x,v)*3.6);vec3 g=mix(vec3(.05,.07,.16),pal(h2(q)),.6)*vec3(.9,.7,1.1);float ld=max(ln(x,.42,.014),ln(v,.55,.014));g*=1.-ld;c=mix(c,g*.35,m);fEmit+=g*m*(uNight*1.2+.03);fRough=mix(fRough,.2,m);}
  }else if(s<6.5){if(fv>-1.&&L>3.){if(wl<3.5&&wl>2.5)W(u,fv,vec4(.4,L-.4,.95,2.7),id,.36,vec2(n,2.),FC,.14,.12,fh,0.);else{lint(c,cu,fv,.35,w-.35,.68,.84,TR,.9);W(cu,fv,vec4(.45,w-.45,.84,2.6),id,.36,vec2(max(2.,floor((w-.9)/1.)),2.),FC,.16,.08,fh,0.);}}lint(c,u,v,-1.,L+1.,H-.4,H-.02,TR,.7);
  }else{if(v<.6)c=mix(c,vec3(.46,.45,.42),.9);if(fr>.5&&L>7.){if(mod(ci,2.)==0.){float m=bx(cu,w*.14,w*.86)*bx(v,.05,min(3.7,H-.9));vec3 d=mix(vec3(.66,.66,.63),vec3(.3,.34,.38),h1(sd+ci));c=mix(c,d*(1.-.3*ln(v,.5,.014)),m);}else W(cu,v,vec4(w*.16,w*.84,.7,2.6),id,.8,vec2(3.,1.),vec3(.1),.1,.08,3.,0.);}}
  c*=base;
  if(qOn>.5)winx(c,qU,qV,qB,qId,qL,qM,qF,qDp,qCo,qFh,qSh);
  if(s>1.5&&s<2.5&&mod(ci,3.)==1.&&fl>.5&&fv>-1.){float ww=min(w*.6,2.4),a=(w-ww)*.5;float r=bx(cu,a-.35,a+ww+.35)*bx(fv,.0,1.08)*max(ln(cu,.12,.014),max(bx(fv,1.,1.08),bx(fv,.0,.12)));c=mix(c,vec3(.09),r);fEmit*=1.-r;fGlass*=1.-r;}
}`;
export function facadeMaterial(){
  const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,metalness:0,side:THREE.DoubleSide,envMapIntensity:.8});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,facadeUniforms);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aU;attribute vec4 aS;varying vec4 vU;flat varying vec4 vS;varying vec3 vWN;varying vec3 vWP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvU=aU;vS=aS;vWN=normal;vWP=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+HEAD)
     .replace('#include <color_fragment>','#include <color_fragment>\nfacade(diffuseColor.rgb);if(uSnow>.5&&vWN.y>.35){diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.91,.95),.93);fGlass=0.;fH=0.;}')
     .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(fRough,.06,fGlass);')
     .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{vec3 X=dFdx(-vViewPosition),Y=dFdy(-vViewPosition);float px=length(X)+length(Y);float hx=clamp(dFdx(fH),-.02,.02),hy=clamp(dFdy(fH),-.02,.02);vec3 r1=cross(Y,normal),r2=cross(normal,X);float dt=dot(X,r1);vec3 g=sign(dt)*(hx*r1+hy*r2);float k=1.-smoothstep(.03,.12,px);normal=normalize(abs(dt)*normal-g*k*(1.-fGlass));}`)
     .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=fEmit;')};
  m.customProgramCacheKey=()=>'facade2';return m}
