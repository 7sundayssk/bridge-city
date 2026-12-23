// Head sculpts (bake time only). Sculpt space: face looks along +Z, person's left is +X, metres, adult standing height 1.82.
import {sin,cos,abs,hypot,max,min,atan2,PI,sqrt,cl,mix,ss,gs,smin,smax,ell,cap,rbox,noise} from './sdf.js';
// Landmarks per head. Everything the runtime needs to know about a face (eye centres and so on) comes from here too.
export const FACE={
 m:{ex:.0335,ey:1.6900,ez:.0680,R:.0165,w:.0182,hu:.0076,hl:.0066,tilt:.05,cr:[.0755,.0810,.0970],cy:1.7340,jw:.0500,jy:1.6370,jr:.0165,chin:[.0215,.0150,.0150],chy:1.5905,chz:.0785,brow:.0042,browy:1.7135,cheek:.0150,nose:1,nw:1,lip:1,mw:.0250,smile:.0034,my:1.6265,neck:.0485,ear:.95,fw:.0650},
 f:{ex:.0338,ey:1.6885,ez:.0662,R:.0181,w:.0200,hu:.0098,hl:.0072,tilt:.10,cr:[.0745,.0805,.0955],cy:1.7345,jw:.0410,jy:1.6390,jr:.0140,chin:[.0145,.0130,.0125],chy:1.5945,chz:.0745,brow:.0018,browy:1.7150,cheek:.0155,nose:.74,nw:.74,lip:1.50,mw:.0232,smile:.0044,my:1.6270,neck:.0430,ear:.85,fw:.0630},
 k:{ex:.0355,ey:1.6830,ez:.0640,R:.0200,w:.0219,hu:.0112,hl:.0094,tilt:.04,cr:[.0830,.0830,.0970],cy:1.7340,jw:.0480,jy:1.6330,jr:.0200,chin:[.0170,.0130,.0130],chy:1.5945,chz:.0690,brow:.0010,browy:1.7150,cheek:.0240,nose:.70,nw:.86,lip:.85,mw:.0285,smile:.0086,my:1.6235,open:.0054,neck:.0400,ear:1.05,fw:.0730}};
// eye opening in eye space: u to the outside, v up. <0 inside the opening
export const almond=(P,u,v)=>{v-=u*P.tilt;const q=u/P.w,s=1-min(1,abs(q))**2.2,up=P.hu*(s**.70)*(1-.14*q)-.0007,lo=-P.hl*(s**.80)*(1+.20*q)+.0004;return max(max(v-up,lo-v)*.86,abs(u)-P.w)};
export const mouthY=(P,x)=>P.my+P.smile*(min(1.25,abs(x)/P.mw)**2)-.0008*gs(x,0,.005);
export function face(P,{ears=true}={}){const N=P.nose,NW=P.nw,L=P.lip,ny=.0345*(.84+.16*N),nY=P.ey-ny;
 return(x,y,z)=>{const ax=abs(x);
  let d=ell(x,y-P.cy,z+.0135,...P.cr);                                   // skull
  d=smin(d,ell(x,y-1.662,z-.0165,P.fw,.0830,.0705),.034);                  // face mass
  d=smin(d,cap(ax,y,z,P.jw,P.jy,-.0140,.0150,P.chy+.0035,.0610,P.jr,.0165),.034); // jaw line
  d=smin(d,ell(x,y-P.chy,z-P.chz,...P.chin),.026);
  d=smin(d,ell(ax-.0430,y-1.6680,z-.0590,.0225,P.cheek,.0195),.026);       // cheekbones
  d=smin(d,ell(ax-.0360,y-1.6430,z-.0560,.0210,.0200,.0230),.032);         // cheeks
  d=smin(d,ell(x,y-P.my-.0010,z-.0660,.0345,.0270,.0235),.028);              // muzzle
  // sockets, then brow ridge
  d=smax(d,-ell(ax-P.ex-.0010,y-P.ey-.0015,z-.0990,.0245,.0115+P.hu*.40,.0170),.017);
  if(z>.02){const bl=P.browy+.0035*gs(ax,.036,.018);d-=P.brow*gs(y,bl-.002,.0075)*ss(.066,.040,ax)*(1-.45*gs(x,0,.008))+.0012*gs(y,bl+.02,.02)*0}
  // nose
  const bz=.0815,tz=.0985+.0100*N;
  d=smin(d,cap(x,y,z,0,1.7060,bz-.001,0,nY+.0040,tz-.0010,.0058*NW,.0086*NW),.017);
  d=smin(d,ell(x,y-nY,z-tz,.0110*NW,.0096,.0110),.009);
  d=smin(d,ell(ax-.0120*NW,y-nY+.0030,z-tz+.0115,.0076*NW,.0074,.0100),.0070);
  d=smax(d,-ell(ax-.0060*NW,y-nY+.0100,z-tz+.0050,.0034*NW,.0036,.0056),.0035);
  // lips: relief on the muzzle
  if(z>.05&&y<1.66&&y>1.59){const v=y-mouthY(P,x),q=min(1,ax/P.mw),t=ss(1.04,.30,ax/P.mw),tw=ss(1.16,.80,ax/P.mw);
   d-=.0044*L*gs(v,.0036*L,.0034*L)*t*(1-.20*gs(x,0,.0034)*ss(.001,.006,v));                                 // upper
   d-=.0058*L*gs(v,-.0052*L,.0050*L)*t*(1-.08*gs(x,0,.004));                                                  // lower
   d+=.0036*gs(v,0,.0009)*tw+.0014*gs(v,0,.0026)*tw;                                                         // parting
   d+=.0022*gs(v,-.0150,.0050)*gs(x,0,.017);                                                                  // under the lip
   d+=.0012*gs(x,0,.0034)*gs(v,.0100,.0036)-.0005*gs(ax,.0064,.0028)*gs(v,.0090,.0042);                         // philtrum
   d+=.0024*gs(ax,P.mw*1.13,.0040)*gs(v,.0006,.0052);                                                         // corners
   d+=.0010*gs(ax,.0300+.20*(1.655-y),.0045)*gs(y,1.6430,.012)}                                                 // smile fold
  if(P.open&&z>.05&&y<1.66&&y>1.59){const v=y-mouthY(P,x),q=ax/(P.mw*.86),h=q<1?P.open*(1-q*q)**.62:0;if(h>0){const m=max(abs(v+.0028)-h,ax-P.mw*.86);d=smax(d,-max(m,-.0135-d),.0016)}}
  // lids: a shell round the eyeball, then the almond opening
  const eu=ax-P.ex,ev=y-P.ey,ew=z-P.ez,er=hypot(eu,ev,ew);
  if(er<.05){const op=almond(P,eu,ev),sh=er-P.R-.0038-.0004*gs(op,.0008,.0016);d=smin(d,smax(sh,-ew+.0015,.004),.0085);
   const cr2=almond(P,eu,ev-.0060);if(ev>0&&ew>0)d+=.0011*gs(cr2,.0002,.0016);                                 // crease above the lid
   if(ev<0&&ew>0)d+=.0007*gs(almond(P,eu,ev+.0060),0,.0022);
   d=smax(d,-(er-P.R-.0009),.0008);if(ew>0)d=smax(d,-max(op,.0015-ew),.0010);
   d=smin(d,smax(ell(eu+P.w*.93,ev+.0012,ew-P.R*.70,.0026,.0024,.0030),-(er-P.R-.0004),.001),.0022);
   d=smin(d,smax(ell(eu-P.w*.985,ev-P.w*P.tilt+.0006,ew-P.R*.34,.0034,.0036,.0068),-(er-P.R-.0004),.001),.0022)}      // inner corner
  if(ears&&ax>.05)d=smin(d,ear(P,ax,y,z),.0070);
  return d}}
const ear=(P,ax,y,z)=>{const k=P.ear,X=(ax-.0775)/k,Y=(y-1.6790)/k,Z=(z+.0140)/k,t=.20,y1=Y*cos(t)-Z*sin(t)*1,z1=Y*sin(t)+Z*cos(t),out=X-.0045+z1*.42;
 const w=.0180+.004*ss(-.01,.02,y1),body=ell(out,y1-.0010,z1,.0058,.0320,w);let d=body;
 d=smax(d,-ell(out-.0065,y1-.0030,z1-.0006,.0060,.0235,w-.0058),.0030);                                      // bowl
 d=smin(d,smax(abs(ell(out*0,y1-.0010,z1,1,.0195,w-.0095))-.0016,abs(out+.0002)-.0030,.002)+(z1>.003?.004:0),.0025); // inner fold
 d=smin(d,ell(out+.0010,y1+.0250,z1-.0045,.0050,.0085,.0085),.006);                                          // lobe
 d=smin(d,ell(out+.0005,y1+.0030,z1-.0150,.0042,.0070,.0045),.004);                                          // tragus
 return smin(d,smin(cap(ax,y,z,.0600,1.681,-.0100,.0755*(k*.2+.8),1.681,-.0120,.0150,.0100),ell(ax-.066,y-1.656,z+.004,.012,.014,.012),.01),.007)*k};
// neck down to the collar
export const neck=P=>(x,y,z)=>{const ax=abs(x),r=P.neck;let d=cap(x,y,z,0,1.4300,-.0300,0,1.6300,-.0200,r*1.06,r*.92);
 d=smin(d,ell(x,y-1.440,z+.022,.125*(r/.0565)**.5,.050,.070),.060);
 d=smin(d,cap(ax,y,z,.0130,1.462,.0230,.0500,1.630,-.0240,.0070,.0090),.024);                 // neck muscles
 if(r>.048)d=smin(d,ell(x,y-1.548,z-.0205,.0090,.0130,.0095),.020);return d};
export const head=P=>{const f=face(P),n=neck(P);return(x,y,z)=>y<1.52?n(x,y,z):smin(f(x,y,z),n(x,y,z),.024)};
// finer sampling where lids, nose and lips are
export const DENSE=[[[.034,.030,2.6],[-.034,.030,2.6],[0,.030,2]],[[1.690,.020,2.8],[1.630,.030,2]],[[.085,.030,2]]];
// upper teeth behind parted lips
export const teeth=P=>{const f=face({...P,open:0},{ears:false});return{f:(x,y,z)=>{const v=y-mouthY(P,x);return smax(abs(f(x,y,z)+.0066)-.0016-.0004*abs(sin(x*430)),max(abs(x)-P.mw*.80,v-.0060,-.0030-v-.0012*abs(sin(x*430))),.0010)},mn:[-.03,1.605,.05],mx:[.03,1.65,.11],h:.0011,at:(x,y,z,a,b,c,o)=>{o.uv=[x,y];o.zone=0;o.p0=0;o.p1=-1;o.fold=0}}};
