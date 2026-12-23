// Sculpted body + clothing for every outfit. Each piece is a signed-distance function; pieces overlap like real garments.
import * as THREE from 'three/webgpu';
import {cl,mix,ss,smin,smax,ell,cap,rbox,tab,polygonize,Builder} from './athlete-mesh.js';
import {DX,DY,SH,UA,FA,HIP,TH,B,SLOT as S,HAT,EL,WR,KN,AN} from './athlete-rig.js';
const {sin,cos,abs,hypot,max,min,atan2,PI,sqrt}=Math,o4=[0,0,0,0],gs=(x,m,s)=>Math.exp(-(((x-m)/s)**2));
const LL=hypot(AN[0]-HIP[0],AN[1]-HIP[1]),LX=(AN[0]-HIP[0])/LL,LY=(AN[1]-HIP[1])/LL;
// cloth folds: soft ridges with creased valleys, wandering round the limb
const fold=(s,a,seed,K)=>{const w=sin(a+s*6+seed)*.9+sin(2*a-1.3+seed*2.1)*.55+sin(3*a+s*17+seed*5)*.28,q=sin(s*K*PI+w);return(sqrt(q*q+.02)-.62)*(.62+.5*sin(2*a+s*9+seed*3))};
// ---- limb frames (mirrored in x)
const A={s:0,c1:0,c2:0,a:0,r:0},G={s:0,c1:0,c2:0,a:0,r:0};
const arm=(x,y,z)=>{const px=abs(x)-SH[0],py=y-SH[1];A.s=px*DX+py*DY;A.c1=-px*DY+py*DX;A.c2=z-SH[2];A.r=hypot(A.c1,A.c2);return A};
const leg=(x,y,z)=>{const px=abs(x)-HIP[0],py=y-HIP[1];G.s=px*LX+py*LY;G.c1=-px*LY+py*LX;G.c2=z-HIP[2];G.r=hypot(G.c1,G.c2);return G};
const torso=(x,y,z,T,n)=>{tab(T,y,o4);const w=o4[0],d=o4[1],zz=z-o4[2],q=(abs(x/w)**n+abs(zz/d)**n)**(1/n),l=hypot(x/(w*w),zz/(d*d))/max(hypot(x/w,zz/d),1e-4);return (q-1)/max(l,1/max(w,d))};
const O={ // outfit measurements
 snow:{sleeve:[[-.05,.083],[.05,.09],[.16,.082],[.29,.077],[.4,.07],[.5,.06],[.55,.057]],sEnd:.545,cloth:1,
  T:[[.78,.212,.165,-.008],[.86,.212,.163,-.01],[.96,.204,.155,-.008],[1.06,.193,.145,-.006],[1.2,.2,.152,-.004],[1.33,.205,.156,-.008],[1.42,.186,.136,-.014],[1.475,.128,.108,-.016],[1.52,.094,.094,-.006],[1.575,.09,.092,.004]],hem:.795,top:1.572,hood:1,
  leg:[[-.05,.096],[.1,.1],[.22,.1],[.43,.096],[.55,.095],[.7,.098],[.78,.104],[.85,.1]],lEnd:.80,P:[[.8,.12,.09,0],[.88,.166,.116,-.012],[.94,.16,.112,-.012],[1.05,.14,.1,-.006]]},
 tee:{sleeve:[[-.05,.066],[.05,.074],[.14,.078],[.22,.08],[.25,.081]],sEnd:.235,cloth:.8,
  T:[[.78,.195,.14,-.006],[.88,.192,.136,-.006],[1.0,.18,.126,-.004],[1.1,.172,.12,-.004],[1.22,.178,.128,-.004],[1.34,.188,.134,-.008],[1.42,.172,.118,-.014],[1.465,.128,.095,-.018],[1.495,.078,.077,-.012]],hem:.86,top:1.492,hood:0,
  leg:[[-.05,.084],[.06,.09],[.16,.094],[.27,.088],[.43,.079],[.55,.074],[.7,.072],[.78,.076],[.85,.076]],lEnd:.80,P:[[.8,.11,.085,0],[.88,.158,.11,-.012],[.94,.154,.108,-.012],[1.05,.135,.095,-.006]]},
 jersey:{sleeve:[[-.05,.066],[.05,.075],[.16,.07],[.29,.064],[.4,.058],[.5,.045],[.55,.042]],sEnd:.53,cloth:.85,
  T:[[.78,.186,.135,-.006],[.88,.186,.134,-.006],[1.0,.178,.126,-.004],[1.1,.172,.12,-.004],[1.22,.18,.13,-.004],[1.34,.19,.138,-.008],[1.42,.174,.12,-.014],[1.468,.13,.095,-.018],[1.505,.078,.079,-.012]],hem:.885,top:1.5,hood:0,
  leg:[[-.05,.1],[.1,.102],[.25,.096],[.43,.09],[.52,.082],[.6,.076],[.75,.066],[.85,.06]],lEnd:.62,P:[[.8,.11,.09,0],[.88,.172,.124,-.012],[.96,.176,.124,-.012],[1.05,.16,.114,-.006]]},
 suit:{sleeve:[[-.05,.058],[.05,.064],[.16,.058],[.29,.051],[.4,.048],[.5,.038],[.55,.036]],sEnd:.54,cloth:.4,
  T:[[.86,.15,.12,-.01],[.95,.176,.124,-.012],[1.06,.156,.112,-.006],[1.2,.166,.12,-.004],[1.33,.182,.13,-.008],[1.42,.168,.112,-.014],[1.468,.128,.09,-.018],[1.5,.082,.076,-.016],[1.53,.069,.069,-.014]],hem:.93,top:1.53,hood:0,
  leg:[[-.05,.098],[.1,.095],[.25,.08],[.43,.066],[.55,.064],[.7,.054],[.78,.05],[.85,.05]],lEnd:.79,P:[[.8,.11,.09,0],[.88,.168,.12,-.012],[.96,.172,.122,-.012],[1.05,.155,.112,-.006]]}};
O.wet={...O.suit,cloth:.3};
O.mx={...O.jersey,hem:.955,T:[[.88,.155,.108,-.008],[.97,.157,.11,-.008],[1.06,.166,.118,-.005],...O.jersey.T.slice(3)],P:[[.8,.11,.09,0],[.88,.17,.122,-.012],[.96,.172,.122,-.012],[1.05,.17,.122,-.006]]};O.bmx={...O.jersey,hem:.865,T:[[.78,.194,.142,-.006],[.88,.192,.14,-.006],...O.jersey.T.slice(2)],leg:O.tee.leg,lEnd:.8,P:O.tee.P};O.cl={...O.tee,hem:.985,T:[[.86,.182,.13,-.008],[.93,.176,.122,-.008],[1.0,.165,.113,-.006],[1.05,.163,.112,-.005],[1.12,.17,.119,-.004],...O.tee.T.slice(4)]};for(const k in O)O[k].cut=k==='mx'||k==='bmx'?'jersey':k==='cl'?'tee':k;
export const FIT={ski:['snow','ski','snow','open'],snowboard:['snow','sbb','snow','open'],skate:['tee','shoe','bare','half'],bmx:['bmx','shoe','thin','half',1],moto:['mx','mx','thin','full'],sled:['snow','mx','snow','full'],driver:['suit','race','thin','race'],climb:['cl','climb','bare','climb'],luge:['suit','shoe','thin','race'],wake:['wet','wake','bare','half'],foot:['snow','sbb','snow','beanie']};

const armW=(s,W,k,noHand)=>{if(s<.09)HAT(s,.0,.085,B.sp3+0,W.sh,W.ua,W.out,k);else if(s<UA+.09||noHand)HAT(s,UA,.075,W.ua,W.el,W.fa,W.out,k);else HAT(s,UA+FA+.005,.03,W.fa,W.fa,W.ha,W.out,k)};
const side=x=>x>=0?'L':'R',W={};for(const c of 'LR')W[c]={sh:B['shH'+c],ua:B['ua'+c],el:B['elH'+c],fa:B['fa'+c],ha:B['hand'+c],fi:B['fin'+c],cl:B['clav'+c],hh:B['hipH'+c],th:B['th'+c],kn:B['knH'+c],sn:B['sh'+c],ft:B['foot'+c],to:B['toe'+c],out:null};
const spine=(y,w,k)=>{const Y=[.98,1.1,1.22,1.35],I=[B.hips,B.sp1,B.sp2,B.sp3];if(y<=Y[0]){w.push([I[0],k]);return}for(let i=0;i<3;i++)if(y<Y[i+1]){const t=ss(Y[i],Y[i+1],y);w.push([I[i],k*(1-t)],[I[i+1],k*t]);return}const n=ss(1.5,1.6,y);w.push([I[3],k*(1-n)],[B.neck,k*n])};
const legW=(s,c,out,k)=>{if(s<.2)HAT(s,.0,.12,B.hips,c.hh,c.th,out,k);else HAT(s,TH,.085,c.th,c.kn,c.sn,out,k)};
const upperW=(x,y,z,arms,out,hem)=>{const a=arm(x,y,z),c=W[side(x)];c.out=out;const k=arms*ss(-.06,.03,a.s);if(k>.01)armW(a.s,c,k,1);const r=1-k;if(r<.01)return;const cw=ss(.05,.16,abs(x))*ss(1.33,1.45,y)*.65*r;if(cw>0)out.push([c.cl,cw]);let q=r-cw;
 if(hem&&y<1){const t=ss(1.04,.84,y)*.8*q,l=ss(-.1,.1,x),m=ss(1,.85,y)*.3*(q-t);out.push([B.hipHL,t*l],[B.hipHR,t*(1-l)],[B.hem,m]);q-=t+m}spine(y,out,q)};

export function buildBody(sport,lod,bld,opt={}){
 const [fit0,boot,hand,head]=FIT[sport]||FIT.foot,F=O[fit0],fit=F.cut,fk=F.cloth*(lod?.6:1),P=[],hk=lod?2.65:1,winter=fit==='snow',v=opt.variant||0;
 const add=(f,mn,mx,h,A,decals=[],o={})=>P.push({f,mn,mx,h:h*(o.k?1+(hk-1)*o.k:hk),A,decals});
 const uvLimb=(o,a,R,s)=>{o.ang=a;o.per=2*PI*R;o.uv[0]=a*R;o.uv[1]=s};
 // ---------- upper garment
 const torsoD=(x,y,z)=>torso(x,y,z,F.T,2.35);
 const sleeveD=(x,y,z)=>{const a=arm(x,y,z);tab(F.sleeve,a.s,o4);let r=o4[0],f=0;if(a.r<.16&&a.s>-.05){const an=atan2(a.c2,a.c1),sd=x>0?0:2.7;f=fold(a.s,an,sd+1,fit==='snow'?15:19)*fk*(.0035+.0085*gs(a.s,UA,.075)+.006*gs(a.s,F.sEnd-.05,.06)+.004*gs(a.s,.07,.07));if(fit==='snow'){f-=.005*gs(a.s,F.sEnd-.045,.006);f+=.004*ss(F.sEnd-.03,F.sEnd-.02,a.s)}}
  return smax(a.r-r-f,max(a.s-F.sEnd,-.06-a.s),.012)};
 const jacket=(x,y,z)=>{let dT=torsoD(x,y,z);const dA=sleeveD(x,y,z);
  if(abs(dT)<.05){const an=atan2(x,z),ax=abs(x);let f=fold(y*.8+ax*.55,an,3.1,11)*(.003+.0075*gs(y,1.04,.09)+.004*gs(y,1.32,.08)*ss(.05,.16,ax));f+=fold(y*.35-ax*1.3,an,7.7,9)*.004*gs(y,1.2,.12);dT-=f*fk;
   if(fit==='snow'){if(z>0){const p=rbox(x+.095,y-1.29,0,.05,.055,1,.01),q=rbox(ax-.115,y-(.99+(ax-.115)*.5),0,.055,.035,1,.01);dT-=.005*ss(.004,-.004,p)+.006*ss(.004,-.004,q);dT-=.004*ss(.022,.016,ax)}dT+=.006*gs(y,F.hem+.035,.007);if(!lod){const sn=gs(y,1.075,.02);dT+=.008*sn}}}
  let d=smin(dT,dA,fit==='snow'?.07:.048);if(fit!=='snow')d=smin(d,cap(abs(x),y,z,.02,1.515,-.035,.15,1.455,-.025,.036,.03),.045);
  d=smax(d,max(F.hem-y,y-F.top),.022);
  if(F.hood){const f=(y-1.47)*.5,hd=smax(ell(x,y-1.468-abs(x)*.12,z+.112,.142,.088,.066),-ell(x,y-1.555,z+.07,.085,.06,.05),.03)-fold(x*1.2+y*.7,f*9+x*8,2,13)*.007*fk;d=smin(d,hd,.018);const cg=ell(x,y-1.5,z-.02,.125,.045,.105);d=smin(d,cg,.03)}
  if(F.hood)d=smax(d,y-min(1.572,1.492+hypot(x,(z+.008)*.95)*.95),.012);
  return d};
 const upSlots=fit==='tee'?[S.top,S.acc,S.blk,1]:[S.top,S.top2,S.blk,1];
 const dec=(rect,o,u,v,su,sv,n,mn=.9,r)=>({rect,o,u,v,su,sv,n,min:mn,r}),R=RECT;
 const uD=[dec(R.back,[0,1.2,-.15],[-1,0,0],[0,1,0],.29,.29,[0,0,-1],1.2),dec(R.chest,[0,fit==='snow'?1.2:1.27,.13],[1,0,0],[0,1,0],.27,.135,[0,0,1],1.2)];
 for(const q of[1,-1])uD.push(dec(q>0?R.s1:R.s2,[q*(SH[0]+DX*.17+.04),SH[1]+DY*.17+.05,-.01],[q*DX,DY,0],[0,0,-q],fit==='tee'?.12:.2,fit==='tee'?.045:.07,[q*-DY,DX,0],1.5,.09));
 add(jacket,[-.68,F.hem-.04,-.26],[.68,1.62,.24],.0242,(x,y,z,nx,ny,nz,o)=>{o.slots=[...upSlots];const dT=torsoD(x,y,z),dA=sleeveD(x,y,z),am=ss(-.015,.05,dT-dA),a=arm(x,y,z),ax=abs(x);upperW(x,y,z,am,o.w,F.hem<.9);
  const slv=am*ss(0,.06,a.s);if(slv>.5)uvLimb(o,atan2(a.c2,a.c1),.075,a.s);else uvLimb(o,atan2(-x,-z),.17,y);
  // colour blocking
  const y1=v===0?y-(1.315+.28*ax*(z>0?1:.6)):v===1?(y-1.18+x*.9)*(1):(y-1.24)*(y<1.24?1:1);let p=slv>.5?(v===1?(x>0?.05:-.05):v===2?.16-a.s:.2-a.s):y1;if(v===2&&slv<=.5)p=min(y-1.22,1.6-y);if(fit==='tee')p=slv>.5?a.s-(F.sEnd-.03):min(y-1.45,.09-hypot(x,z+.012));if(fit==='suit'||fit==='wet')p=slv>.5?.03-abs(a.c2-.0)+(a.c1<0?-.1:0):ax-(.105+.05*gs(y,1.05,.08));if(fit==='jersey'&&v===0)p=slv>.5?a.s-.2:max(y-1.36-ax*.2,ax-.13-.02*cos(y*20));
  o.panel[0]=p;o.panel[1]=winter?max(F.hem+.034-y,slv>.5?a.s-(F.sEnd-.042):-1):fit==='tee'?-1:max(slv>.5?a.s-(F.sEnd-.03):-1,y-(F.top-.022));o.panel[2]=F.cloth*(.55+.9*gs(y,1.03,.13)*(1-slv)+slv*(.35+.7*gs(a.s,UA,.12)))},uD);
 // ---------- trousers
 const pelvis=(x,y,z)=>torso(x,y,z,F.P,2.3),cargo=fit==='tee'||sport==='bmx',lEnd=F.lEnd,LT=F.leg;
 const legD=(x,y,z)=>{const g=leg(x,y,z);tab(LT,g.s,o4);let f=0;if(g.r<.17&&g.s>-.02){const an=atan2(g.c2,g.c1),sd=x>0?.7:4.1;f=fold(g.s,an,sd,fit==='suit'||fit==='wet'?17:12.5)*fk*(.0035+.009*gs(g.s,TH+.01,.08)+.006*gs(g.s,.06,.09)+(.0115*gs(g.s,lEnd-.05,.085)));if(!lod){const kp=rbox(g.c1,g.s-TH+.01,0,.062,.085,1,.03);if(g.c2>0&&(winter||fit==='jersey'))f+=.007*ss(.006,-.006,kp);if(cargo||winter){const cp=rbox(g.c2+.005,g.s-(winter?.2:.27),0,.05,.07,1,.012);if(g.c1>0)f+=.009*ss(.005,-.005,cp)-.003*gs(g.s,(winter?.2:.27)-.035,.005)*(cp<0)}}}
  return smax(g.r*(1+.0*g.c1)-o4[0]-f,max(g.s-lEnd,-.12-g.s),.014)};
 const pants=(x,y,z)=>{const l=legD(x,y,z);let p=pelvis(x,y,z)-(fold(y*.8+abs(x),atan2(x,z),5,12)*.004*fk);p=smax(p,max(y-1.035,.845-y),.03);let d=smin(l,p,.05);const sp=.006-abs(x);if(y<.86)d=smax(d,sp,.012);return d};
 add(pants,[-.32,.07,-.2],[.32,1.07,.2],.0245,(x,y,z,nx,ny,nz,o)=>{const g=leg(x,y,z),c=W[side(x)],lg0=ss(-.03,.05,pelvis(x,y,z)-legD(x,y,z))*ss(-.06,.06,g.s);const lg=max(lg0,ss(.875,.8,y));leg(x,y,z);o.slots=[S.bot,S.bot2,S.acc,2];legW(G.s,c,o.w,lg);if(lg<1){const t=ss(.0,.09,G.s)*.4*(1-lg);o.w.push([B.hips,1-lg-t],[c.hh,t])}const an=atan2(G.c2,G.c1);uvLimb(o,an,.1,G.s);
  o.panel[0]=fit==='tee'?-1:fit==='jersey'&&sport!=='bmx'?min(.066-abs(G.c1),.12-abs(G.s-TH-.0),G.c2):fit==='snow'?(v===1?G.s-.52:min(.052-abs(G.c2),G.c1,.7-G.s)):min(.03-abs(G.c2),G.c1);o.panel[1]=fit==='snow'?G.s-(lEnd-.045):-1;
  o.panel[2]=F.cloth*(.5+.8*gs(G.s,TH,.12)+.7*gs(G.s,lEnd-.05,.12))},[dec(R.leg,[.2,HIP[1]-.33,0],[0,-1,0],[0,0,-1],.3,.09,[1,0,0],1.4),dec(R.leg2,[-.2,HIP[1]-.33,0],[0,-1,0],[0,0,1],.3,.09,[-1,0,0],1.4)]);
 // ---------- bare arms / wetsuit handled by the suit; tee needs skin
 const skin=(o,p=-1)=>{o.slots=[S.skin,S.skin,S.hair,4];o.panel[1]=p;o.panel[2]=.05};
 if(fit==='tee')add((x,y,z)=>{const a=arm(x,y,z);tab([[.1,.05],[.2,.05],[.27,.042],[.33,.045],[.42,.039],[.5,.029],[.56,.027]],a.s,o4);const an=atan2(a.c2,a.c1);return smax(hypot(a.c1,a.c2*(1-.12*ss(.4,.52,a.s)))-o4[0]-.0025*sin(an*2+.6)*gs(a.s,.36,.07)-.003*gs(a.s,UA,.03)*max(0,cos(an-1.5)),max(a.s-.57,.13-a.s),.01)},[-.66,1.02,-.09],[.66,1.4,.08],.0125,(x,y,z,nx,ny,nz,o)=>{const a=arm(x,y,z);skin(o);W[side(x)].out=o.w;armW(a.s,W[side(x)],1);uvLimb(o,atan2(a.c2,a.c1),.04,a.s)},[],{k:1.6});
 // ---------- hands
 {const g=hand==='snow'?.0062:hand==='thin'?.0022:0,fr=.0098+g,zs=[.033+g*1.2,.011+g*.4,-.011-g*.4,-.032-g*1.2],ln=[.98,1.06,1,.84];
 const hd=(x,y,z)=>{const a=arm(x,y,z),s=a.s-UA-FA,c1=a.c1,c2=a.c2;if(s<-.12)return .1;let d=rbox(s-.047,c1-.001*0,c2,.056,.0155+g,.043+g*1.4,.015+g*.6);d=smin(d,ell(s-.03,c1+.012,c2-.026,.034,.017+g,.02+g),.012);
  if(lod)d=smin(d,smin(cap(s,c1,c2*.55,.095,0,0,.13,-.018,0,.022+g,.021+g),cap(s,c1,c2*.55,.13,-.018,0,.138,-.055,0,.02+g,.018+g),.01),.01);
  else for(let i=0;i<4;i++){const L=ln[i],zz=zs[i],k1=.093+.043*L,tz=zz*.93;const f=min(cap(s,c1,c2,.088,.002,zz,k1,-.012,tz,fr+.0012,fr),cap(s,c1,c2,k1,-.012,tz,k1+.012*L,-.05*L,tz*.92,fr,fr-.0012));d=smin(d,f,i?.0065:.0065)}
  d=smin(d,min(cap(s,c1,c2,.022,-.008,.035,.062,-.022,.062+g,fr+.004,fr+.0015),cap(s,c1,c2,.062,-.022,.062+g,.094,-.042,.056+g,fr+.0015,fr-.001)),.012);
  if(hand==='snow'){const cu=smax(hypot(c1,c2)-(.047+.012*ss(.0,-.09,s)),max(s-.012,-.085-s),.01)+.006*gs(s,-.022,.006)-fold(s,atan2(c2,c1),2,20)*.003;d=smin(d,cu,.018)}else if(hand==='thin')d=smin(d,smax(hypot(c1*1.12,c2)-.033,max(s-.01,-.03-s),.006),.012);else d=smin(d,smax(hypot(c1*1.25,c2)-.028,max(s-.02,-.03-s),.006),.02);return d};
 add(hd,[-.8,.92,-.1],[.8,1.2,.11],hand==='snow'?.0144:.0112,(x,y,z,nx,ny,nz,o)=>{const a=arm(x,y,z),s=a.s-UA-FA,c=W[side(x)];if(hand==='bare')skin(o);else{o.slots=[S.glove,S.acc,S.blk,5];o.panel[0]=hand==='snow'?min(.03-abs(s+.022)-.012,1):-1;o.panel[1]=-a.c1-.006+(s<0?-.05:0);o.panel[2]=.35}uvLimb(o,atan2(a.c2,a.c1),.035,s);HAT(s,-.005,.035,c.fa,c.ha,c.ha,o.w,1);const t=ss(.082,.108,s);if(t>0&&a.c2<.047+g){o.w=[[c.ha,1-t],[c.fi,t]]}},[],{k:hand==='snow'?1.1:1.35})}
 // ---------- footwear
 {const hi={ski:.36,sbb:.31,mx:.41,race:.17,shoe:.2,climb:.2,wake:.2}[boot],gk={ski:1.14,sbb:1.2,mx:1.1,race:1,shoe:1.08,climb:.96,wake:1.12}[boot],c2=(x,z,az,ar,bz,br)=>{const h=cl((z-az)/(bz-az),0,1);return hypot(x,z-mix(az,bz,h))-mix(ar,br,h)};
 const bt=(x,y,z)=>{let X=abs(x)-AN[0],q=min(c2(X,z,-.045*gk,.036*gk,.1*gk,.048*gk),c2(X-.002,z,.1*gk,.048*gk,.152*gk,.036*gk));const th=z<.02?.13:z<.17?mix(.13,.068,ss(.02,.17,z)):.068,so=boot==='climb'?.008:boot==='mx'||boot==='sbb'||boot==='ski'?.032:.026;
  let d=smax(q+.003,y-th*(boot==='climb'?.8:1),.04);d=smax(d,.004-y,.008);const sole=smax(q-.004-(boot==='sbb'?.003:0),max(y-so,-y),.006);d=min(d,sole);d=smin(d,sole,.004);
  const lean=boot==='ski'||boot==='sbb'?.0:0,rs=boot==='ski'?.071:boot==='sbb'?.07:boot==='mx'?.066:boot==='wake'?.056:boot==='race'?.048:.047,sr0=mix(rs*.92,rs*1.1,ss(.1,hi,y));let rs2=0;if((boot==='shoe'||boot==='climb')&&y>.09)rs2=.041;let sh=smax(hypot(X,z+.012-(y>.1?(y-.1)*lean:0))-(rs2?mix(sr0,rs2,ss(.09,.1,y)):sr0),max(y-hi,.05-y),.016);
  if(boot==='sbb'||boot==='wake'){const w=fold(y,atan2(X,z),1,24)*.0025;sh-=w;if(z>0){d-=.003*max(0,sin(y*190))*ss(.055,.03,abs(X))*ss(.07,.1,y+z*.3)*ss(hi+.02,hi-.05,y)}}
  if(boot==='ski'||boot==='mx'){for(const yb of boot==='ski'?[.12,.2,.28]:[.13,.2,.27,.34]){sh-=.0055*ss(.013,.009,abs(y-yb-(z>0?.0:.01)))}if(boot==='mx'){const pl=rbox(X,y-.26,0,.036,.13,1,.02);if(z>0)sh-=.01*ss(.004,-.004,pl)}}
  if(boot==='ski'||boot==='mx')d-=.006*ss(.012,.008,abs(z-.085))*ss(.03,.045,y);d=smin(d,sh,boot==='shoe'||boot==='climb'?.02:.03);if((boot==='shoe'||boot==='race')&&z>.02&&z<.11)d-=.0035*max(0,sin(z*300))*ss(.032,.02,abs(X))*ss(.05,.06,y);return d};
 add(bt,[-.26,-.02,-.14],[.26,hi+.04,.27],boot==='shoe'||boot==='climb'||boot==='race'?.0135:.0165,(x,y,z,nx,ny,nz,o)=>{const c=W[side(x)];o.slots=[S.shoe,boot==='shoe'||boot==='climb'?S.wht:S.acc,S.sole,0];const so=boot==='climb'?.008:boot==='shoe'||boot==='race'?.024:.03;o.panel[1]=so-y;o.panel[0]=boot==='mx'?(z>0?-rbox(abs(x)-AN[0],y-.26,0,.034,.125,1,.02):-1):boot==='ski'?(y>.05?.011-abs(((y-.12+.04)%.08+.08)%.08-.04)-(z<-.03?1:0):-1):boot==='sbb'?.02-abs(y-hi+.045):boot==='shoe'||boot==='climb'?max(y-.098,boot==='climb'?-1:.011-abs(y-.05-z*.12)-(z>.1||z<-.03?.1:0)):-1;o.panel[2]=boot==='ski'?0:.2;uvLimb(o,atan2(abs(x)-AN[0],-z),.06,y);if(boot==='wake'&&opt.bareLeg)o.slots[0]=S.shoe;
  const u=ss(.07,.15,y);const t=boot==='shoe'||boot==='climb'||boot==='race'?ss(.09,.14,z)*(1-u):0;o.w.push([c.sn,u],[c.ft,(1-u)*(1-t)],[c.to,t*(1-u)])},[],{k:1.05})}
 // ---------- head
 headPieces(head,sport,add,S,lod,dec,opt);
 // ---------- mesh it all
 for(const p of P){const m=polygonize(p.f,p.mn,p.mx,p.h),A2=p.A;
  bld.sculpt(m,(x,y,z,nx,ny,nz,o)=>{A2(x,y,z,nx,ny,nz,o);let ao=1;if(!lod)for(const e of[.022,.07]){const X=x+nx*e,Y=y+ny*e,Z=z+nz*e;let d=e;for(const q of P)if(X>q.mn[0]&&X<q.mx[0]&&Y>q.mn[1]&&Y<q.mx[1]&&Z>q.mn[2]&&Z<q.mx[2])d=min(d,q.f(X,Y,Z));ao*=mix(.45,1,cl(d/e*1.05,0,1))}o.panel[3]=ao;for(const q of P)if(q!==p&&x>q.mn[0]&&x<q.mx[0]&&y>q.mn[1]&&y<q.mx[1]&&z>q.mn[2]&&z<q.mx[2]&&q.f(x,y,z)<-.02)o.hide=1},p.decals);if(globalThis.__athStats)console.log('LOG piece',p.f.toString().slice(0,60).replace(/\n/g,' '),'h',p.h.toFixed(4),'tris',m.idx.length/3)}
}
// atlas rectangles in 1024 px space (x,y,w,h from the top left) -> uv rects
const px=(x,y,w,h)=>[(x+2)/1024,1-(y+h-2)/1024,(x+w-2)/1024,1-(y+2)/1024];
export const RPX={back:[0,0,384,384],chest:[384,0,384,192],num:[384,192,192,192],iris:[576,192,64,64],flat:[640,192,64,64],leg:[576,256,192,64],leg2:[576,320,192,64],s1:[768,0,256,90],s2:[768,96,256,90],hs:[768,192,128,128],plate:[896,192,128,128],ski:[0,384,1024,96],tube:[768,320,256,60],base:[0,512,1024,256],topd:[0,768,1024,256]};
export const RECT={};for(const k in RPX)RECT[k]=px(...RPX[k]);

function headPieces(kind,sport,add,S,lod,dec,opt){
 const inside=(x,y,z,nx,ny,nz,o)=>{const Y=y-1.68;if((x*nx+Y*ny+z*nz)/hypot(x,Y,z)<-.45&&(y>1.75||z<(full?-.06:.03)))o.hide=1},HW=o=>o.w.push([B.head,1]),full=kind==='full'||kind==='race',R=RECT;
 // face
 const face=(x,y,z)=>{const ax=abs(x);let d=smin(ell(x,y-1.672,z+.006,.075,.1,.094),ell(x,y-1.602,z-.026,.06,.052,.064),.05);d=smin(d,ell(x,y-1.565,z-.07,.027,.017,.018),.03);
  d=smax(d,-ell(ax-.0325,y-1.6665,z-.101,.0185,.0078,.02),.009);d=smin(d,smax(hypot(ax-.032,y-1.6675,z-.0735)-.0148,1.6705-y+(ax-.032)*.12,.002),.006);d=smin(d,cap(ax,y,z,.011,1.6845,.0905,.052,1.684,.068,.0075,.006),.013);
  d=smin(d,smin(cap(x,y,z,0,1.678,.09,0,1.64,.108,.0075,.0105),ell(ax-.011,y-1.6365,z-.1,.009,.0075,.011),.008),.013);d=smin(d,ell(ax-.045,y-1.638,z-.062,.022,.018,.018),.03);
  d=smin(d,ell(x,y-1.612,z-.087,.026,.0062,.0095),.006);d=smin(d,ell(x,y-1.6005,z-.0845,.021,.0072,.0098),.006);d=smax(d,-ell(x,y-1.6065,z-.099,.022,.0012,.008),.003);
  d=smin(d,smax(ell(ax-.082,y-1.655,z+.006,.009,.031,.019),-ell(ax-.092,y-1.657,z-.0,.007,.02,.011),.006),.008);d=smin(d,cap(x,y,z,0,1.44,-.02,0,1.6,-.02,.062,.054),.03);d=smin(d,cap(ax,y,z,.03,1.46,.03,.055,1.6,-.02,.014,.012),.02);return d};
 const showFace=!full||1,low=full?1.6:1.44;
 if(!(lod&&full))add(full?(x,y,z)=>smax(face(x,y,z),1.6-y,.01):face,full?[-.11,1.58,-.0]:[-.12,1.43,-.13],[.12,full?1.73:kind==='open'?1.72:1.79,.14],full?.013:kind==='open'?.0105:.0085,(x,y,z,nx,ny,nz,o)=>{const ax=abs(x);o.slots=[S.skin,S.hel2,S.hair,4];const lip=min(.0085-abs(y-1.6065)*1.0,.024-ax,z-.08),brow=min(.0042-abs(y-1.692-ax*.05+(ax>.045?(ax-.045)*.5:0)),.022-abs(ax-.034),z-.05);o.panel[1]=kind==='open'?-1:max(brow*1.4,-1);o.panel[0]=-1;o.slots[1]=S.hair;o.panel[2]=lip;if(full){o.slots=[S.blk,S.blk,S.blk,0];o.panel[1]=-1;o.panel[2]=.3}o.uv=[x,y];const n=ss(1.5,1.585,y-(z>.02?.0:0));o.w.push([B.neck,(1-n)*.8],[B.sp3,(1-n)*.2],[B.head,n])},[],{k:1.3});
 if(full)add((x,y,z)=>smax(cap(x,y,z,0,1.44,-.02,0,1.6,-.02,.066,.062)-fold(y*1.2,atan2(x,z),2,20)*.004,max(1.45-y,y-1.62),.01),[-.09,1.43,-.11],[.09,1.64,.07],.015,(x,y,z,nx,ny,nz,o)=>{o.slots=[S.blk,S.blk,S.blk,0];o.panel[2]=.5;const n=ss(1.49,1.585,y);o.w.push([B.neck,(1-n)*.8],[B.sp3,(1-n)*.2],[B.head,n]);o.uv=[atan2(x,-z)*.06,y]});
 if(kind==='open'||kind==='full'){ // goggles
  const gy=full?1.672:1.668,Rg=full?.112:.108,cz=-.006,nb=(x,y)=>ell(x,y-gy+.05,0,.024,.022,1e3),g=(x,y,z,m)=>{const r=hypot(x*.98,z-cz),a=atan2(x,z-cz)*Rg;let q=rbox(a,y-gy,0,.092-m,.0465-m,1e3,.034-m*.5);return smax(q,-(nb(a,y)-m),.012)+0*r};
  add((x,y,z)=>{const r=hypot(x*.98,z-cz);return smax(g(x,y,z,0),abs(r-Rg+.004)-.0165,.01)},[-.14,1.6,-.03],[.14,1.74,.15],.0092,(x,y,z,nx,ny,nz,o)=>{HW(o);o.slots=[S.hel2,S.blk,S.foam,0];o.panel[1]=Rg-.012-hypot(x,z-cz);o.panel[2]=.05},[],{k:.95});
  add((x,y,z)=>{const r=hypot(x*.98,z-cz);return smax(g(x,y,z,.0095),abs(r-Rg-(lod?.013:.0065))-.0085,.006)},[-.14,1.6,-.03],[.14,1.74,.15],.0078,(x,y,z,nx,ny,nz,o)=>{HW(o);o.slots=[S.lens,S.lens,S.lens,6];o.panel[2]=0;o.uv=[x,y]},[],{k:.95});
 }
 if(!full&&kind!=='open'&&!lod)for(const q of[1,-1]){const e=new THREE.SphereGeometry(.0125,14,10);e.translate(q*.032,1.6665,.0738);opt.bld.geo(e,{slot:S.eye,bone:B.head,rect:R.iris,dec:(x,y)=>[(x-q*.032)/.0125*.5+.5,(y-1.6675)/.0125*.5+.5],kind:6})}
 const vent=(x,y,z,L)=>{let d=1;for(const[a,b,c,e,f,g,r]of L)d=min(d,cap(abs(x),y,z,a,b,c,e,f,g,r));return d};
 if(kind==='open'){const V=[[.03,1.8,.05,.03,1.81,-.02,.011],[.068,1.785,.03,.066,1.788,-.05,.01],[.04,1.77,-.125,.04,1.735,-.14,.01]];
  const hl=(x,y,z)=>{let d=ell(x,y-1.682,z+.01,.118,.12,.142);const st=.021-abs(y-1.672+(z+.0)*.05);d-=.0045*ss(-.004,.004,st)*ss(.085,.06,z);d-=.0035*ss(.0,.012,y-1.745-abs(z)*.02);const yc=z>.05?1.712:mix(1.6,1.712,ss(-.02,.07,z));d=smax(d,yc-(z<-.06?.0:0)-y,.012);d=smin(d,smax(ell(x,y-1.712,z-.085,.098,.013,.062),-z,.02),.012);d=smax(d,-(ell(x,y-1.664,z+.006,.09,.105,.112)),.006);d=smax(d,-vent(x,y,z,V),.004);return d};
  add(hl,[-.14,1.56,-.17],[.14,1.83,.17],.0118,(x,y,z,nx,ny,nz,o)=>{HW(o);inside(x,y,z,nx,ny,nz,o);o.slots=[S.hel,S.hel2,S.blk,3];o.panel[1]=max(z<.09?.0195-abs(y-1.672+z*.05):-1,.004-vent(x,y,z,V));o.panel[0]=opt.variant===1?.018-abs(x):y-1.79+abs(z+.02)*.1;o.panel[2]=0},[dec(R.hs,[.12,1.725,-.045],[0,0,-1],[0,1,0],.07,.07,[1,0,0],1.6),dec(R.hs,[-.12,1.725,-.045],[0,0,1],[0,1,0],.07,.07,[-1,0,0],1.6),dec(R.num,[0,1.735,-.14],[-1,0,0],[0,1,0],.07,.07,[0,0,-1],1.6)],{k:1.15});
  add((x,y,z)=>{const ax=abs(x);let d=smin(ell(ax-.089,y-1.615,z+.012,.02,.045,.042),cap(ax,y,z,.085,1.59,.0,.03,1.555,.055,.009),.012);return smin(d,cap(ax,y,z,.03,1.555,.055,0,1.553,.062,.009),.01)},[-.13,1.53,-.08],[.13,1.68,.09],.0095,(x,y,z,nx,ny,nz,o)=>{HW(o);o.slots=[S.blk,S.blk,S.blk,0];o.panel[2]=.2},[],{k:.9});
  // neck tube bunched under the chin
  add((x,y,z)=>{const a=atan2(x,z),r=hypot(x,(z+.01)*.95),f=fold(y*1.3+.05*sin(a*2),a,3,22)*.007;return smax(r-.078-f-.006*gs(y,1.545,.02),max(y-1.572-z*.06,1.48-y),.014)},[-.12,1.46,-.12],[.12,1.6,.12],.014,(x,y,z,nx,ny,nz,o)=>{o.slots=[S.acc,S.acc,S.acc,0];o.panel[2]=.7;const n=ss(1.5,1.57,y);o.w.push([B.neck,1-n*.5],[B.head,n*.5]);const a=atan2(x,-z);o.ang=a;o.per=.48;o.uv=[a*.076,y]},[],{k:.9})}
 if(kind==='half'||kind==='climb'){const cb=kind==='climb',V=cb?[[.05,1.78,.06,.055,1.8,-.03,.009],[.09,1.75,.03,.09,1.755,-.05,.009]]:[[.022,1.805,.06,.022,1.82,.0,.0085],[.022,1.81,-.05,.022,1.785,-.1,.0085],[.066,1.79,.05,.068,1.8,-.01,.0085],[.066,1.785,-.05,.062,1.76,-.095,.0085]];
  const hl=(x,y,z)=>{let d=ell(x,y-1.694,z+.012,.112,.118,cb?.138:.134);const yc=z>0?mix(1.70,1.722,ss(0,.09,z)):mix(1.70,cb?1.66:1.625,ss(0,-.11,z));d=smax(d,yc-y,.012);if(cb)d=smin(d,smax(ell(x,y-1.722,z-.1,.09,.009,.05),-z,.02),.01);d=smax(d,-(ell(x,y-1.672,z+.01,.088,.107,.112)),.006);return smax(d,-vent(x,y,z,V),.004)};
  add(hl,[-.14,1.59,-.17],[.14,1.83,.17],.0116,(x,y,z,nx,ny,nz,o)=>{HW(o);inside(x,y,z,nx,ny,nz,o);o.slots=[S.hel,S.hel2,S.blk,3];o.panel[1]=.004-vent(x,y,z,V);o.panel[0]=opt.variant===1?.016-abs(x):.012-abs(y-1.722);o.panel[2]=0},[dec(R.hs,[.12,1.755,-.02],[0,0,-1],[0,1,0],.06,.06,[1,0,0],1.4),dec(R.hs,[-.12,1.755,-.02],[0,0,1],[0,1,0],.06,.06,[-1,0,0],1.4),dec(R.num,[0,1.72,-.14],[-1,0,0],[0,1,0],.065,.065,[0,0,-1],1.4)],{k:1.15});
  add((x,y,z)=>{const ax=abs(x),f=.004*sin(x*190+y*60)+.003*sin(y*230+x*50);return smax(ell(x,y-1.655,z+.03,.084,.092,.086)-f,max(z-.012+(1.7-y)*.25,y-1.72),.02)},[-.11,1.54,-.14],[.11,1.74,.04],.0095,(x,y,z,nx,ny,nz,o)=>{HW(o);o.slots=[S.hair,S.hair,S.hair,0];o.panel[2]=.3;o.uv=[x,y]},[],{k:1.4});
  const st=new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.092,1.7,.03],[.084,1.65,.03],[.062,1.58,.045],[.0,1.548,.068],[-.062,1.58,.045],[-.084,1.65,.03],[-.092,1.7,.03]].map(p=>new THREE.Vector3(...p))),lod?10:28,.0055,5);opt.bld.geo(st,{slot:S.blk,bone:B.head})}
 if(kind==='beanie')add((x,y,z)=>{const a=atan2(x,z+.01);let d=ell(x,y-1.7,z+.01,.092,.112,.112)-.0022*sin(a*46);d-=.007*ss(1.735,1.725,y);return smax(d,mix(1.695,1.65,ss(.05,-.06,z))-y,.012)},[-.13,1.62,-.15],[.13,1.83,.14],.0098,(x,y,z,nx,ny,nz,o)=>{HW(o);o.slots=[S.acc,S.blk,S.blk,0];o.panel[2]=.5;o.uv=[atan2(x,-z)*.1,y]},[],{k:.8});
 if(full){const mx=kind==='full',pt=(x,y,z)=>smax(rbox(x,y-(mx?1.676:1.683),0,.112,mx?.052:.042,1e3,.035),.0-z,.02);
  const hl=(x,y,z)=>{const ax=abs(x);let d=ell(x,y-1.69,z+.014,.125,.124,.15);const ch=mx?smin(ell(x,y-1.603,z-.052,.1,.05,.13),cap(ax,y,z,.0,1.6,.172,.085,1.605,.09,.031,.036),.03):ell(x,y-1.612,z-.03,.11,.06,.125);d=smin(d,ch,mx?.035:.06);if(mx){d-=.006*ss(-.004,.006,y-1.735-abs(z)*.15)*ss(.1,.06,ax);d-=.004*ss(.012,.004,abs(y-1.63+z*.25-.02))*ss(.05,.08,ax)}
   d=smax(d,mix(1.567,1.555,ss(-.1,.1,z))-y,.018);d=smax(d,-pt(x,y,z),.008);const inn=ell(x,y-1.668,z-.006,.093,.1,.116);d=smax(d,-inn,.006);if(mx)d=smax(d,-(rbox(x,y-1.601,z-.2,.034,.013,.035,.012)),.005);return d};
  add(hl,[-.15,1.52,-.19],[.15,1.84,.22],.0128,(x,y,z,nx,ny,nz,o)=>{HW(o);inside(x,y,z,nx,ny,nz,o);o.slots=[S.hel,S.hel2,S.blk,3];const ax=abs(x);o.panel[0]=mx?(y-1.6+z*.42-(opt.variant===1?.03:0)>0?-(y-1.655+z*.42):.03-(1.6-y)):opt.variant?.02-abs(ax-.045):-(y-1.64+z*.18);o.panel[1]=max(.007-pt(x,y,z),-ell(x,y-1.668,z-.006,.1,.104,.122)+.001);o.panel[2]=0},[dec(R.hs,[.12,1.705,-.05],[0,0,-1],[0,1,0],.09,.09,[1,0,0],1.6),dec(R.hs,[-.12,1.705,-.05],[0,0,1],[0,1,0],.09,.09,[-1,0,0],1.6),dec(R.num,[0,1.7,-.15],[-1,0,0],[0,1,0],.09,.09,[0,0,-1],1.6)],{k:1.15});
  if(!mx)add((x,y,z)=>{let d=ell(x,y-1.688,z+.012,.1235,.119,.1545);return smax(abs(d+(lod?-.003:.004))-.0085,pt(x,y,z)-.004,.005)},[-.15,1.6,-.02],[.15,1.76,.18],.0095,(x,y,z,nx,ny,nz,o)=>{HW(o);o.slots=[S.lens,S.lens,S.lens,6];o.panel[2]=0},[],{k:.6});
  else{const pk=(x,y,z)=>{const t=(z-.04)/.24,yy=1.782+.03*t-.55*x*x*(6-2*t)/2+.006*ss(.028,.02,abs(x)),w=.1-.03*ss(.4,1,t);return smax(abs(y-yy)-.0062,smax(rbox(x,0,z-.155,w,1,.125,.045),0*x-.05,.01),.004)};add(pk,[-.13,1.7,.0],[.13,1.85,.3],.0095,(x,y,z,nx,ny,nz,o)=>{HW(o);o.slots=[S.hel,S.hel2,S.acc,3];o.panel[0]=ny<-.2?.1:abs(x)-.052;o.panel[2]=0},[],{k:.8})}
 }
}
