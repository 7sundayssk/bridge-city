// Clothing, hands and feet (bake time only). Sculpt space: +Z ahead, person's left is +X. Arms and legs held out as in rig.js.
import {sin,cos,abs,hypot,max,min,atan2,PI,sqrt,cl,mix,ss,gs,smin,smax,ell,cap,rbox,tab,noise,pow} from './sdf.js';
import {B,DX,DY,LX,LY,SHX,SHY,UA,FA,HIPX,HIPY,TH,SN} from './rig.js';
const o4=[0,0,0,0,0];
export const AX=HIPX+LX*(TH+SN),AY=HIPY+LY*(TH+SN);
// limb frames, mirrored in x: s along the limb, c1 outward/up, c2 ahead
const F1={s:0,c1:0,c2:0,r:0,a:0},F2={s:0,c1:0,c2:0,r:0,a:0};
export const arm=(x,y,z)=>{const px=abs(x)-SHX,py=y-SHY;F1.s=px*DX+py*DY;F1.c1=-px*DY+py*DX;F1.c2=z;F1.r=hypot(F1.c1,z);return F1};
export const leg=(x,y,z)=>{const px=abs(x)-HIPX,py=y-HIPY;F2.s=px*LX+py*LY;F2.c1=-px*LY+py*LX;F2.c2=z;F2.r=hypot(F2.c1,z);return F2};
const torso=(x,y,z,T,n)=>{tab(T,y,o4);const w=o4[0],d=o4[1],zz=z-(o4[2]||0),q=(abs(x/w)**n+abs(zz/d)**n)**(1/n),l=hypot(x/(w*w),zz/(d*d))/max(hypot(x/w,zz/d),1e-4);return(q-1)/max(l,1/max(w,d))};
// cloth folds: soft ridges with creased valleys wandering round the limb
export const fold=(s,a,seed,K)=>{const w=sin(a+s*6+seed)*.9+sin(2*a-1.3+seed*2.1)*.55+sin(3*a+s*17+seed*5)*.28,q=sin(s*K*PI+w);return(sqrt(q*q+.02)-.62)*(.62+.5*sin(2*a+s*9+seed*3))};
const crease=(x,y,z,f,seed)=>{const n=noise(x*f+seed,y*f*1.6,z*f+seed*3.1),m=noise(x*f*2.1-seed,y*f*3,z*f*2.1);return .5-sqrt(n*n+.006)*1.25+m*.18};
// ---- measurements. sleeve and leg: [distance along, radius]; T: [height, half width, half depth, centre z]
const T_HOOD=[[.88,.1780,.136,.002],[.925,.1785,.136,.002],[.960,.182,.139,.002],[.995,.196,.152,.002],[1.05,.196,.150,.001],[1.13,.188,.142,-.001],[1.22,.188,.140,-.003],[1.33,.196,.144,-.007],[1.41,.178,.128,-.013],[1.465,.126,.102,-.018],[1.50,.090,.084,-.015],[1.54,.074,.076,-.010]];
export const TOP={
 crew:{sleeve:[[-.06,.040],[0,.0540],[.05,.0665],[.10,.0725],[.17,.0730],[.30,.0685],[.42,.0635],[.485,.0610],[.515,.0500],[.545,.0410],[.60,.0400]],end:.578,cuff:.512,T:T_HOOD,hem:.905,rib:.967,top:1.500,neck:[.0660,.0600,-.0160],fold:1,th:1},
 hoodie:{sleeve:[[-.06,.041],[0,.0560],[.05,.0690],[.10,.0755],[.17,.0760],[.30,.0715],[.42,.0665],[.485,.0640],[.515,.0520],[.545,.0420],[.60,.0410]],end:.580,cuff:.512,T:T_HOOD.map(r=>[r[0],r[1]*1.02,r[2]*1.025,r[3]]),hem:.900,rib:.965,top:1.515,neck:[.0680,.0620,-.0080],fold:1.05,hood:1,pocket:1,th:1.1},
 tee:{sleeve:[[-.06,.038],[0,.0510],[.05,.0630],[.10,.0690],[.15,.0725],[.22,.0755],[.26,.0760]],end:.232,cuff:.9,T:[[.80,.182,.132,.001],[.90,.181,.131,.001],[1.0,.178,.127,.001],[1.1,.170,.121,0],[1.22,.175,.126,-.003],[1.33,.188,.133,-.007],[1.41,.170,.119,-.013],[1.465,.122,.094,-.018],[1.50,.086,.078,-.015],[1.54,.070,.072,-.010]],hem:.868,rib:0,top:1.498,neck:[.0670,.0610,-.0150],fold:.75,th:.5},
 jersey:{sleeve:[[-.06,.044],[0,.0600],[.05,.0755],[.10,.0840],[.17,.0875],[.30,.0840],[.42,.0790],[.50,.0720],[.56,.0640],[.62,.0620]],end:.568,cuff:.9,T:[[.76,.210,.158,.001],[.86,.210,.157,.001],[1.0,.206,.152,0],[1.13,.199,.146,-.001],[1.23,.200,.146,-.003],[1.33,.206,.150,-.007],[1.41,.184,.133,-.013],[1.465,.130,.104,-.018],[1.50,.092,.084,-.015],[1.54,.076,.076,-.010]],hem:.828,rib:0,top:1.498,neck:[.0690,.0630,-.0120],fold:1.1,th:.7},
 plaid:{sleeve:[[-.06,.040],[0,.0530],[.05,.0650],[.10,.0705],[.17,.0705],[.30,.0650],[.42,.0600],[.49,.0580],[.52,.0480],[.56,.0430],[.60,.0430]],end:.575,cuff:.515,T:[[.80,.188,.138,.001],[.90,.187,.137,.001],[1.0,.185,.134,.001],[1.1,.180,.129,0],[1.22,.182,.131,-.003],[1.33,.193,.137,-.007],[1.41,.173,.122,-.013],[1.465,.124,.097,-.018],[1.50,.088,.080,-.015],[1.54,.072,.074,-.010]],hem:.862,rib:0,top:1.500,neck:[.0670,.0610,-.0100],fold:1,collar:1,tail:1,th:.6},
 jacket:{sleeve:[[-.06,.044],[0,.0590],[.05,.0730],[.10,.0800],[.17,.0815],[.30,.0765],[.42,.0715],[.49,.0690],[.518,.0560],[.545,.0450],[.60,.0440]],end:.578,cuff:.515,T:[[.88,.184,.141,.002],[.93,.185,.142,.002],[.965,.190,.146,.002],[1.0,.208,.160,.002],[1.06,.208,.159,.001],[1.15,.200,.150,-.001],[1.24,.200,.149,-.003],[1.33,.208,.152,-.007],[1.41,.185,.135,-.013],[1.465,.134,.108,-.018],[1.50,.098,.090,-.015],[1.54,.082,.082,-.010]],hem:.905,rib:.970,top:1.500,neck:[.0730,.0660,-.0100],fold:1.1,stand:1,zip:1,th:1},
 parka:{sleeve:[[-.06,.050],[0,.0680],[.05,.0850],[.10,.0930],[.17,.0945],[.30,.0900],[.42,.0860],[.50,.0830],[.55,.0780],[.60,.0760]],end:.560,cuff:.9,T:[[.70,.236,.184,.004],[.80,.234,.181,.004],[.92,.228,.176,.003],[1.04,.220,.168,.001],[1.15,.217,.164,-.001],[1.25,.218,.164,-.004],[1.33,.223,.166,-.008],[1.41,.196,.147,-.014],[1.465,.146,.120,-.018],[1.50,.112,.102,-.012],[1.54,.092,.092,-.006]],hem:.770,rib:0,top:1.545,neck:[.0790,.0730,-.0020],fold:.8,puff:1,hood:2,zip:2,th:2}};
export const LEGS={
 jeans:{L:[[-.05,.0780,.0],[.06,.0855,.002],[.16,.0865,.003],[.30,.0835,.003],[.43,.0730,.002],[.55,.0700,-.003],[.68,.0680,-.006],[.80,.0665,-.004],[.88,.0670,.0]],end:.866,fold:1},
 cargo:{L:[[-.05,.0790,.0],[.06,.0895,.002],[.16,.0930,.003],[.30,.0920,.003],[.43,.0840,.002],[.55,.0800,-.003],[.68,.0770,-.005],[.80,.0750,-.003],[.88,.0750,.0]],end:.862,fold:1.15,cargo:1},
 joggers:{L:[[-.05,.0790,.0],[.06,.0880,.002],[.16,.0905,.003],[.30,.0890,.003],[.43,.0800,.002],[.55,.0760,-.003],[.68,.0700,-.006],[.76,.0650,-.005],[.800,.0590,-.003],[.830,.0455,-.002],[.88,.0440,-.002]],end:.850,cuff:.806,fold:1.15},
 shorts:{L:[[-.05,.0790,.0],[.06,.0900,.002],[.16,.0950,.003],[.30,.0980,.003],[.42,.0960,.002],[.55,.0950,.0]],end:.405,fold:.9}};
const P=[[.80,.120,.090,-.002],[.88,.155,.116,-.008],[.94,.162,.119,-.010],[1.0,.156,.112,-.004],[1.05,.148,.106,0],[1.10,.146,.104,0]];
// ---- weights
export const HAT=(s,s0,w,A,H,C,W,k=1)=>{const t=(s-s0)/w;if(t<=-1)W.push([A,k]);else if(t>=1)W.push([C,k]);else{const q=1-abs(t),h=q*q*(3-2*q);W.push([H,k*h],[t<0?A:C,k*(1-h)])}};
const K=x=>x>=0?'L':'R';
export const armW=(s,x,W,k,parent='chest')=>{const c=K(x);if(s<.10)HAT(s,.005,.085,B[parent],B['shH'+c],B['upperArm'+c],W,k);else if(s<UA+.09)HAT(s,UA,.075,B['upperArm'+c],B['elH'+c],B['forearm'+c],W,k);else W.push([B['forearm'+c],k])};
export const legW=(s,x,W,k)=>{const c=K(x);if(s<.2)HAT(s,.01,.115,B.hips,B['hpH'+c],B['thigh'+c],W,k);else HAT(s,TH,.085,B['thigh'+c],B['knH'+c],B['shin'+c],W,k)};
export const spine=(y,W,k)=>{const Y=[1.005,1.15,1.35],I=[B.hips,B.spine,B.chest];if(y<=Y[0]){W.push([I[0],k]);return}for(let i=0;i<2;i++)if(y<Y[i+1]){const t=ss(Y[i],Y[i+1],y);W.push([I[i],k*(1-t)],[I[i+1],k*t]);return}const n=ss(1.50,1.60,y)*.6;W.push([I[2],k*(1-n)],[B.neck,k*n])};
const upperW=(x,y,z,am,W,F)=>{const a=arm(x,y,z),k=am*ss(-.07,.03,a.s);if(k>.01)armW(a.s,x,W,k);const r=1-k;if(r<.01)return;const cw=ss(.05,.16,abs(x))*ss(1.33,1.45,y)*.62*r;if(cw>0)W.push([B['clavicle'+K(x)],cw]);let q=r-cw;
 if(y<1.02){const long=F.hem<.88,t=ss(1.0,.82,y)*(long?.85:.35)*q,l=ss(-.09,.09,x);W.push([B.hpHL,t*l],[B.hpHR,t*(1-l)]);q-=t;if(long){const m=ss(.96,.80,y)*.5*q;W.push([B.hem,m]);q-=m}}spine(y,W,q)};

// ---- upper garments. returns {f, at}
export function top(name){const F=TOP[name],fk=F.fold,puff=F.puff;
 const T=F.T,cuffS=F.cuff,R0=F.neck;
 const torsoD=(x,y,z)=>torso(x,y,z,T,2.35);
 const sleeveD=(x,y,z)=>{const a=arm(x,y,z);tab(F.sleeve,a.s,o4);let r=o4[0],f=0;const dn=.0200*ss(.17,.0,a.s);a.c1+=dn;a.r=hypot(a.c1,a.c2);if(a.r<.17&&a.s>-.06){const an=atan2(a.c2,a.c1),sd=x>0?0:2.7,sB=min(F.end,cuffS);
   f=fold(a.s,an,sd+1,puff?9:17)*fk*(.0030+.0085*gs(a.s,UA,.075)+.0062*gs(a.s,sB-.045,.055)+.0042*gs(a.s,.07,.07));f+=crease(a.c1,a.s,a.c2,17,sd+5)*fk*.0040*ss(.02,.12,a.s);
   if(puff){const q=(a.s+.02)/.098,b=abs(q-Math.round(q));f+=.0085*(1-gs(b,0,.10))-.006}
   if(a.s>cuffS){f*=.12;f+=.0011*sin(an*30)*0;}
   if(cuffS<.8)f-=.0040*gs(a.s,cuffS+.004,.005)}
  return smax(a.r-r-f,max(a.s-F.end,-.06-a.s),.008)};
 const f=(x,y,z)=>{const ax=abs(x);let dT=torsoD(x,y,z);const dA=sleeveD(x,y,z);
  if(abs(dT)<.06){const an=atan2(x,z);let f=fold(y*.8+ax*.55,an,3.1,10)*(.0026+.0068*gs(y,(F.rib||F.hem)+.075,.075)+.0040*gs(y,1.33,.08)*ss(.05,.16,ax));f+=fold(y*.35-ax*1.3,an,7.7,9)*.0042*gs(y,1.2,.13);f+=crease(x,y,z,9,2.2)*.0055*ss(1.46,1.38,y);
   f*=fk*ss(1.49,1.42,y);if(puff){const q=(y-.80)/.105,b=abs(q-Math.round(q));f=f*.6+.0125*(1-gs(b,0,.085))*ss(1.50,1.44,y)-.008}
   if(F.rib&&y<F.rib)f*=.10;dT-=f;if(F.rib)dT+=.0050*gs(y,F.rib-.003,.006);
   if(F.zip&&z>0&&y<1.47){dT-=(F.zip>1?.0050*ss(.030,.024,ax):.0026*ss(.017,.012,ax));if(F.zip<2)dT+=.0016*gs(ax,.0,.0022)}
   if(F.collar&&z>0)dT-=.0020*ss(.0175,.0150,abs(x-.002))}
  let d=smin(dT,dA,puff?.060:.050);
  d=smin(d,cap(ax,y,z,.030,1.506,-.030,.165,1.440,-.012,.030*F.th*.3+.024,.026),.050);           // trapezius
  const tail=F.tail?.022*ss(.05,.19,ax)*1-.010:0;
  // collar opening
  const slope=y-F.top-(-.070*0)-(-z-.02)*.16;
  d=smax(d,max(F.hem+tail-y,-9),.007);d=smax(d,slope,.010);
  if(!F.hood&&!F.stand&&!F.collar){const r=hypot(x/R0[0],(z-R0[2])/R0[1])*min(R0[0],R0[1]);const rb=hypot(r-R0[1]-.0045,(slope+.006)*.62)-.0085;d=smin(d,max(rb,-.03-slope),.0035);d=smax(d,-(r-R0[1]+.0025),.005)}
  else d=smax(d,-(hypot(x/R0[0],(z-R0[2])/R0[1])*R0[1]-R0[1]+.004+(F.hood?0:0)),.006);
  // hollow it so that openings read as cloth, not plugs
  return d};
 const parts=[];
 const slopeOf=(y,z)=>y-F.top+(z+.02)*.16;
 parts.push({f,mn:[-.72,F.hem-.05,-.27],mx:[.72,1.60,.27],h:.0068,at:(x,y,z,nx,ny,nz,o)=>{const dT=torsoD(x,y,z),dA=sleeveD(x,y,z),am=ss(-.012,.045,dT-dA),a=arm(x,y,z),ax=abs(x),as=a.s,slv=o.force?+(o.force>2):am*ss(-.01,.05,as);upperW(x,y,z,am,o.w,F);arm(x,y,z);
   if(slv>.5){o.ang=atan2(F1.c2,F1.c1);o.per=2*PI*.075;o.uv=[o.ang*.075,as];o.zone=x>0?3:4}else{o.ang=atan2(-x,-z);o.per=2*PI*.17;o.uv=[o.ang*.17,y];o.zone=nz>=0||0?1:2;if(abs(nz)<.12)o.zone=z>-.01?1:2}
   const cu=slv>.5?as-cuffS:F.rib?F.rib-y:-1,ck=slv>.5?-1:(!F.hood&&!F.stand&&!F.collar?min(slopeOf(y,z)+.0195,.0205-(hypot(x/R0[0],(z-R0[2])/R0[1])*R0[1]-R0[1])):-1);
   o.p1=max(cu,ck);if(slv<=.5&&F.collar)o.p1=-1;
   o.p0=slv>.5?as:y;                                              // distance used for stripes and seams
   o.fold=(slv>.5?.35+.7*gs(as,UA,.12)+.5*gs(as,min(F.end,cuffS)-.04,.06):.45+.8*gs(y,(F.rib||F.hem)+.07,.09))*(cu>0?.1:1)}});
 if(F.hood===1)parts.push(hoodDown());if(F.hood===2)parts.push(...parkaHood());if(F.pocket)parts.push(kanga(f));if(F.collar)parts.push(collar());if(F.stand)parts.push(stand());
 return parts}
const rigid=(o,y,nw=0)=>{const n=ss(1.50,1.60,y)*nw;o.w.push([B.chest,1-n],[B.neck,n])};
// hood lying on the back, open at the throat
function hoodDown(){const f=(x,y,z)=>{const ax=abs(x),t=(y-1.47);
  let d=smax(ell(x,y-1.458-ax*.10,z+.108,.145,.100,.070),-ell(x,y-1.560,z+.066,.088,.085,.058),.026);         // the bag
  // rolled edge round the neck, crossing low at the front
  const a=atan2(x,z+.018),fr=max(0,cos(a)),R=.0855+.010*max(0,-cos(a)),cy=1.512-.052*pow(fr,2.2)+.018*max(0,-cos(a)),q=hypot(x*.98,z+.018)-R-.004*fr;
  const roll=hypot(q*1.0,(y-cy)*.62)-.0205-.003*noise(a*2.2,y*9,3);d=smin(d,roll,.030);
  d-=fold(x*1.2+y*.7,t*4+x*8,2,12)*.0065+crease(x,y,z,13,8)*.0045;
  d=smax(d,-(hypot(x,(z+.012)*1.04)-.0660),.008);return d};
 return{name:'hood',f,mn:[-.17,1.33,-.20],mx:[.17,1.60,.13],h:.0062,at:(x,y,z,nx,ny,nz,o)=>{rigid(o,y,.35);o.ang=atan2(-x,-z);o.per=2*PI*.1;o.uv=[o.ang*.1,y];o.zone=0;const r=hypot(x,z+.018);o.p1=.0800-r-(y-1.50)*.2;o.p0=0;o.fold=.8;o.hid=0}}}
function kanga(body){const shape=(x,y)=>{const ax=abs(x);return max(ax-(.128-.055*ss(1.045,1.150,y)),y-1.152,.972-y)};
 return{name:'pocket',f:(x,y,z)=>{const s=shape(x,y),b=body(x,y,z);return smax(smax(b-.0068-.0035*gs(x,0,.09)*gs(y,1.05,.07),s,.004),-z,.01)},mn:[-.15,.95,.05],mx:[.15,1.17,.20],h:.0050,cull:(x,y,z)=>body(x,y,z)<.0008,at:(x,y,z,nx,ny,nz,o)=>{upperW(x,y,z,0,o.w,TOP.hoodie);o.uv=[-x,y];o.zone=1;o.p1=-1;o.p0=y;o.fold=.5}}}
function collar(){const leafs=(x,y,z)=>{const a=atan2(x,z+.010),fr=max(0,cos(a)),cy=1.512-.030*pow(fr,1.6)+.012*max(0,-cos(a)),q=hypot(x*.96,z+.010)-.0730,h=y-cy;
   const fall=rbox(q-.0070-.30*max(0,-h-.0),h+.004,0,.0030,.0220+.013*pow(fr,3),1,.0025);let d=smin(fall,rbox(q,h-.004,0,.0026,.0200,1,.002),.006);const op=.0065+max(0,-h+.012)*.42;if(z>0)d=smax(d,op-abs(x),.004);return d};
 return{name:'collar',f:leafs,mn:[-.13,1.43,-.13],mx:[.13,1.56,.13],h:.0042,at:(x,y,z,nx,ny,nz,o)=>{rigid(o,y,.25);o.ang=atan2(-x,-z);o.per=2*PI*.075;o.uv=[o.ang*.075,y];o.zone=0;o.p1=-1;o.p0=0;o.fold=.25}}}
function stand(){const f=(x,y,z)=>{const a=atan2(x,z+.010),fr=max(0,cos(a)),cy=1.500-.018*pow(fr,1.5),q=hypot(x*.96,z+.010)-.0790-.10*(y-1.50)*(1-fr*.4),h=y-cy;let d=rbox(q,h-.018,0,.0060,.0330,1,.0055)-crease(x,y,z,20,4)*.0012;if(z>0)d=smax(d,.0045+max(0,h)*.30-abs(x),.004);return d};
 return{name:'stand',f,mn:[-.13,1.44,-.13],mx:[.13,1.58,.13],h:.0044,at:(x,y,z,nx,ny,nz,o)=>{rigid(o,y,.3);o.ang=atan2(-x,-z);o.per=2*PI*.08;o.uv=[o.ang*.08,y];o.zone=0;o.p1=1;o.p0=0;o.fold=.2}}}
function parkaHood(){const bag=(x,y,z)=>{const ax=abs(x);let d=smax(ell(x,y-1.470-ax*.08,z+.120,.168,.125,.086),-ell(x,y-1.580,z+.070,.100,.100,.066),.03);const a=atan2(x,z+.012),fr=max(0,cos(a)),cy=1.535-.050*pow(fr,1.6),q=hypot(x*.98,z+.012)-.0980;d=smin(d,hypot(q,(y-cy)*.55)-.0245,.03);d-=fold(x*1.2+y*.7,(y-1.47)*4+x*8,2,11)*.0070+crease(x,y,z,12,6)*.005;return smax(d,-(hypot(x,(z+.008)*1.04)-.0760),.01)};
 const rim=(x,y,z)=>{const a=atan2(x,z+.030),bk=max(0,-cos(a)),fr=max(0,cos(a)),cy=1.560-.062*pow(fr,1.5)+.016*bk,q=hypot(x*.95,(z+.030)*(bk>0?.86:1.02))-.1080-.018*bk;let d=hypot(q,(y-cy))-.0250;d-=.0060*noise(x*60,y*60,z*60)+.0045*noise(x*120,y*120,z*120);return smax(d,-(hypot(x,(z+.008)*1.04)-.0800),.01)};
 return[{name:'hood',f:bag,mn:[-.20,1.31,-.23],mx:[.20,1.63,.14],h:.0070,at:(x,y,z,nx,ny,nz,o)=>{rigid(o,y,.3);o.ang=atan2(-x,-z);o.per=2*PI*.1;o.uv=[o.ang*.1,y];o.zone=0;o.p1=-1;o.p0=0;o.fold=.7}},
 {name:'fur',f:rim,mn:[-.17,1.44,-.21],mx:[.17,1.63,.12],h:.0050,at:(x,y,z,nx,ny,nz,o)=>{rigid(o,y,.35);const a=atan2(-x,-z);o.uv=[a*.1,y];o.zone=0;o.p1=-1;o.p0=0;o.fold=0;const q=hypot(x,z+.03)||1;o.dir=[x/q*.8,.6,(z+.03)/q*.8]}}]}

// ---- trousers
export function bottom(name){const F=LEGS[name],fk=F.fold,E=F.end;
 const pelvis=(x,y,z)=>torso(x,y,z,P,2.3)-.004*(fk>1?1:0)-.010*gs(y,.90,.06)*gs(z,-.115,.05)*gs(abs(x),.075,.055);
 const legD=(x,y,z)=>{const g=leg(x,y,z);tab(F.L,g.s,o4);const r=o4[0],zc=o4[1],R=hypot(g.c1,g.c2-zc);let f=0;if(R<.18&&g.s>-.03){const an=atan2(g.c2,g.c1),sd=x>0?.7:4.1;
   f=fold(g.s,an,sd,11.5)*fk*(.0026+.0082*gs(g.s,TH+.01,.08)*(E>.5?1:0)+.0050*gs(g.s,.06,.09)+(F.cuff?.0095*gs(g.s,F.cuff-.035,.05):E>.5?.0110*gs(g.s,E-.045,.075):.004*gs(g.s,E-.03,.05)));f+=crease(g.c1,g.s,g.c2,12,sd+9)*.0045*fk*ss(-.02,.08,g.s);
   if(F.cuff&&g.s>F.cuff){f*=.12}if(F.cuff)f-=.0038*gs(g.s,F.cuff+.003,.005);
   if(F.cargo){const cp=rbox(g.c2+.004,g.s-.285,0,.062,.080,1,.010),fl=rbox(g.c2+.004,g.s-.216,0,.064,.024,1,.006);if(g.c1>0)f+=.0115*ss(.004,-.004,cp)+.0040*ss(.003,-.003,fl)-.0028*gs(abs(g.c2+.004),0,.006)*ss(.004,-.004,cp)}}
  return smax(R-r-f,max(g.s-E-(E<.5?.012*g.c1/.1:0),-.12-g.s),.008)};
 const f=(x,y,z)=>{const l=legD(x,y,z);let p=pelvis(x,y,z)-(fold(y*.8+abs(x),atan2(x,z),5,11)*.0036+crease(x,y,z,12,1)*.004)*fk;p=smax(p,max(y-1.046,.850-y),.012);
  if(name==='jeans'||name==='cargo')p-=.0018*ss(1.004,1.008,y);if(F.cuff||name==='shorts')p-=.0030*ss(1.005,1.012,y)+.0012*sin(atan2(x,z)*44)*ss(1.005,1.012,y)*0;
  let d=smin(l,p,.050);if(y<.88)d=smax(d,.0035-abs(x),.008);return d};
 return[{f,mn:[-.33,HIPY+LY*E-.04,-.20],mx:[.33,1.07,.20],h:.0068,at:(x,y,z,nx,ny,nz,o)=>{const g=leg(x,y,z),lg=max(ss(-.03,.05,pelvis(x,y,z)-legD(x,y,z))*ss(-.06,.06,g.s),ss(.885,.81,y));leg(x,y,z);const s=F2.s;legW(s,x,o.w,lg);if(lg<1){const t=ss(0,.09,s)*.4*(1-lg);o.w.push([B.hips,1-lg-t],[B['hpH'+K(x)],t])}
   if(E>.6&&s>.80)o.w=o.w.map(([b,k])=>[b,k*(1-.35*ss(.80,.88,s))]).concat([[B['foot'+K(x)],.35*ss(.80,.88,s)]]);
   o.ang=atan2(F2.c2,F2.c1);o.per=2*PI*.1;o.uv=[o.ang*.1,s];o.zone=nz>=0?1:2;if(abs(nz)<.10)o.zone=z>-.004?1:2;
   o.p1=F.cuff?max(s-F.cuff,y-1.006):name==='shorts'?y-1.006:-1;o.p0=y;
   o.fold=(.45+.7*gs(s,TH,.12)*(E>.5?1:0)+.7*gs(s,min(E,F.cuff||9)-.05,.10))*(o.p1>0?.1:1)}}]}
// ---- skin: lower legs under shorts, forearms under a tee
export const legSkin=()=>({f:(x,y,z)=>{const g=leg(x,y,z);tab([[.30,.066,.004],[.40,.0575,.004],[.455,.0545,.003],[.51,.0510,-.002],[.58,.0555,-.010],[.66,.0505,-.011],[.76,.0385,-.008],[.84,.0325,-.006],[.90,.0340,-.004]],g.s,o4);const r=o4[0],zc=o4[1],an=atan2(g.c2-zc,g.c1);
   let d=hypot(g.c1*1.03,g.c2-zc)-r;d-=.0050*gs(g.s,.455,.024)*gs(an,PI/2,.6);d+=.0022*gs(g.s,.415,.018)*gs(an,PI/2,.7);d-=.0035*gs(g.s,.60,.06)*gs(abs(an+PI/2),.55,.4);d-=.0030*gs(g.s,.865,.015)*max(gs(an,0,.5),gs(abs(an),PI,.5));return smax(d,max(g.s-.905,.30-g.s),.006)},
  mn:[-.28,.05,-.12],mx:[.28,.70,.12],h:.0055,at:(x,y,z,nx,ny,nz,o)=>{const g=leg(x,y,z),s=g.s;legW(s,x,o.w,1-ss(.84,.90,s));o.w.push([B['foot'+K(x)],ss(.84,.90,s)]);o.uv=[atan2(g.c2,g.c1)*.05,s];o.zone=0;o.p0=s;o.p1=-1;o.fold=0}});
export const foreSkin=()=>({f:(x,y,z)=>{const a=arm(x,y,z);tab([[.10,.0480],[.20,.0475],[.27,.0410],[.315,.0400],[.37,.0430],[.44,.0385],[.51,.0305],[.555,.0272],[.60,.0270]],a.s,o4);const an=atan2(a.c2,a.c1);return smax(hypot(a.c1,a.c2*(1-.14*ss(.42,.54,a.s)))-o4[0]-.0028*sin(an*2+.6)*gs(a.s,.37,.08)-.0030*gs(a.s,UA,.03)*max(0,cos(an-1.2))-.0035*gs(a.s,.17,.06)*max(0,-cos(an)),max(a.s-.590,.10-a.s),.006)},
  mn:[-.62,.95,-.08],mx:[.62,1.40,.08],h:.0050,at:(x,y,z,nx,ny,nz,o)=>{const a=arm(x,y,z);armW(a.s,x,o.w,1);o.uv=[atan2(a.c2,a.c1)*.04,a.s];o.zone=0;o.p0=a.s;o.p1=-1;o.fold=0}});
// ---- hands (mitt: winter)
export function hand(mitt){const fr=.0096,zs=[.0325,.0110,-.0108,-.0315],ln=[.95,1.04,.98,.80];
 const f=(x,y,z)=>{const a=arm(x,y,z),s=a.s-UA-FA,c1=a.c1,c2=a.c2;if(s<-.12)return .1;
  if(mitt){let d=smin(rbox(s-.052,c1+.004,c2,.062,.0250,.0490,.024),smin(cap(s,c1,c2*.62,.100,-.006,0,.150,-.030,0,.0300,.0265),cap(s,c1,c2*.62,.13,-.022,0,.150,-.050,0,.026,.022),.02),.018);d=smin(d,cap(s,c1,c2,.026,-.008,.036,.094,-.026,.070,.0225,.0185),.016);const cu=smax(hypot(c1,c2)-(.0480+.004*sin(s*70)),max(s-.008,-.080-s),.008);d=smin(d,cu,.012);return d-fold(s,atan2(c2,c1),2,16)*.0030-crease(s,c1,c2,24,3)*.0025}
  let d=rbox(s-.046,c1,c2-.0005,.053,.0150,.0425,.0145);d=smin(d,ell(s-.030,c1+.011,c2-.024,.033,.0160,.0190),.012);d=smin(d,ell(s-.050,c1+.010,c2+.026,.036,.0125,.0140),.012); // palm pads
  for(let i=0;i<4;i++){const L=ln[i],zz=zs[i],k0=.086-.004*abs(i-1.3),k1=k0+.042*L,k2=k1+.026*L,k3=k2+.020*L,tz=zz*.93,b=.0045+.0010*i;
   let g=min(cap(s,c1,c2,k0,.0020,zz,k1,-.0100-b,tz,fr+.0010,fr-.0004),cap(s,c1,c2,k1,-.0100-b,tz,k2,-.0270-b*1.6,tz*.96,fr-.0002,fr-.0012));g=smin(g,cap(s,c1,c2,k2,-.0270-b*1.6,tz*.96,k3-.006,-.0440-b*2,tz*.94,fr-.0010,fr-.0024),.003);
   g-=.0008*gs(s,k1,.006)*ss(-.02,.004,c1+(s-k0)*.3);d=smin(d,g,.0058)}
  for(let i=0;i<4;i++)d-=.0014*gs(s,.086,.009)*gs(c2,zs[i],.007)*ss(0,.010,c1);                                                   // knuckles
  for(let i=0;i<3;i++)d+=.0010*gs(c2,(zs[i]+zs[i+1])/2,.0022)*ss(.020,.075,s)*ss(.003,.013,c1);                                   // tendons
  const th=smin(cap(s,c1,c2,.016,-.006,.030,.054,-.0200,.0560,.0150,.0118),smin(cap(s,c1,c2,.054,-.0200,.0560,.083,-.0340,.0560,.0115,.0104),cap(s,c1,c2,.083,-.0340,.0560,.102,-.0450,.0500,.0102,.0085),.003),.004);d=smin(d,th,.014);
  d=smin(d,smax(hypot(c1*1.22,c2)-.0272+.0*s,max(s-.02,-.060-s),.006),.022);return d};
 return{f,mn:mitt?[.30,.83,-.09]:[.33,.86,-.06],mx:mitt?[.76,1.20,.12]:[.72,1.16,.085],h:mitt?.0052:.0034,one:1,at:(x,y,z,nx,ny,nz,o)=>{const a=arm(x,y,z),s=a.s-UA-FA,c1=a.c1,c2=a.c2,fA=B.forearmL,ha=B.handL,fi=B.fingersL;const u=ss(-.028,.028,s);const t=(c2<.043||s>.115)&&!(c2>.040&&s<.125)?ss(.078,.108,s):0;o.w.push([fA,1-u],[ha,u*(1-t)],[fi,u*t]);o.uv=[atan2(c2,c1)*.035,s];o.zone=0;o.p0=s;o.p1=mitt?-.010-s:-1;o.fold=mitt?.5:0}}}
// ---- shoes. x is measured from the ankle; one shoe, mirrored at run time
export function shoe(boot){const c2=(x,z,az,ar,bz,br)=>{const h=cl((z-az)/(bz-az));return hypot(x,z-mix(az,bz,h))-mix(ar,br,h)},hi=boot?.215:.118;
 const f=(x,y,z)=>{const X=x-AX;const q=smin(c2(X+.001,z,-.050,.0345,.100,.0450),c2(X-.0035+.0,z,.095,.0450,.153,.0355),.02);const so=boot?.034:.027;
  const top=z<.02?.150:z<.18?mix(.150,.063,pow(ss(.005,.175,z),.85)):.063-.05*ss(.18,.21,z);
  let d=smax(q+.0025+.10*max(0,y-.03)*ss(.06,-.06,z)*.5,y-top,.030);                                                                 // upper
  d-=.0030*gs(X,0,.020)*ss(.015,.05,z)*ss(.150,.10,z);                                                                              // tongue ridge
  const spring=.010*ss(.10,.20,z)**2;const sole=smax(q-.0040-(boot?.0025:.0008),max(y-so-spring*.6,spring-y),.005);
  // ankle
  const col=boot?mix(.0520,.0560,ss(.10,.21,y)):mix(.0470,.0440,ss(.08,.12,y));let sh=smax(hypot(X,(z+.012)*.92)-col-(boot?crease(X,y,z,22,2)*.004:0),max(y-hi-(boot?0:.014*ss(.0,-.05,z)+.010*ss(.01,.05,z)),.040-y),.008);
  d=smin(d,sh,.024);
  if(boot){d-=.0032*ss(.012,.006,abs(y-hi+.014));d-=.0022*ss(.142,.150,z)*ss(.030,.040,y)}
  else{d-=.0018*ss(.132,.139,z)*ss(.060,.050,y);                                                                                      // toe cap
   d-=.0016*ss(.003,-.003,abs(z+.062+.2*(y-.05))-.020)*ss(.09,.08,y)}                                                                 // heel counter
  if(z>.030&&z<.128){const lk=(z-.030)/.0165,b=abs(lk-floor(lk)-.5);d-=.0034*ss(.24,.12,b)*ss(.0265,.0215,abs(X))*ss(.055,.065,y)}   // laces
  d=smin(d,sole,.0030);
  if(boot){const tr=abs(((z+.2)%.024)-.012);d=smax(d,-max(.0045-tr,y-.011),.002)}
  d=smax(d,-smax(hypot(X,(z+.012)*.92)-col+.0065,hi-.012-y,.004),.004);return d};
 const floor=Math.floor;
 return{f,mn:[AX-.075,-.015,-.115],mx:[AX+.075,hi+.045,.225],h:.0042,one:1,at:(x,y,z,nx,ny,nz,o)=>{const so=boot?.034:.027,sp=.010*ss(.10,.20,z)**2,X=x-AX,u=ss(.095,.175,y);o.w.push([B.shinL,u],[B.footL,1-u]);o.uv=[z,y];o.zone=0;o.p1=so+sp*.6-.0005-y;const la=z>.030&&z<.128?min(.0245-abs(X),y-.060):-1;const lk=(z-.030)/.0165,b=abs(lk-floor(lk)-.5);
   o.p0=max(min(la,(.2-b)*.0165),boot?-1:min(.034-abs(X),y-.105,z+.004));o.fold=.15}}}
