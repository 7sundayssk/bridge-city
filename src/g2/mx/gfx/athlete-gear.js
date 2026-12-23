// Skis, snowboard, skateboard, BMX, wakeboard, luge sled, climbing harness: modelled in place and skinned to gear bones g0..g7.
import * as THREE from 'three/webgpu';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {B,SLOT as S,DX,DY,WR,HIP} from './athlete-rig.js';
import {RECT} from './athlete-body.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z),M=()=>new THREE.Matrix4(),{sin,cos,PI,abs,max,min,hypot}=Math;
const T=(x,y,z,rx=0,ry=0,rz=0)=>M().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),V(1,1,1));
let LO=0;const rb=(w,h,d,r=.004,s=!LO&&max(w,h,d)>.2?2:1)=>LO&&max(w,h,d)<.2?new THREE.BoxGeometry(w,h,d):new RoundedBoxGeometry(w,h,d,s,Math.min(r,w/2.01,h/2.01,d/2.01));
const tube=(pts,r,n=16,m=8,closed=false)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>V(...p)),closed,'catmullrom',.5),n,r,m,closed);
const rod=(a,b,r0,r1=r0,m=8,h=1,open=false)=>{const A=V(...a),C=V(...b),d=C.clone().sub(A),l=d.length(),g=new THREE.CylinderGeometry(r1,r0,l,LO?min(m,5):m,h,open||LO&&r0<.012);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));g.translate((A.x+C.x)/2,(A.y+C.y)/2,(A.z+C.z)/2);return g};
const lathe=(p,n=20)=>new THREE.LatheGeometry(p.map(a=>new THREE.Vector2(a[0],a[1])),n);
// board-like loft: halfWidth(z), y(z) of the base, thickness(z); returns three skins (top, base, edge)
function deck(L,N,hw,yy,th,conc=0,nx=6){const mk=()=>({p:[],n:[],u:[],i:[]}),out=[mk(),mk(),mk()],zs=[];for(let i=0;i<=N;i++){const t=-cos(i/N*PI);zs.push((t*.35+(i/N*2-1)*.65)*L/2)}
 const sl=z=>(yy(z+.004)-yy(z-.004))/.008;
 for(let i=0;i<=N;i++){const z=zs[i],w=max(hw(z),.0015),s=sl(z),l=hypot(1,s);for(let j=0;j<=nx;j++){const x=(j/nx*2-1)*w,c=conc*(x/max(hw(0),.01))**2,cs=2*conc*x/max(hw(0),.01)**2,q=hypot(1,s,cs);out[0].p.push(x,yy(z)+th(z)+c,z);out[0].n.push(-cs/q,1/q,-s/q);out[0].u.push(z,x);out[1].p.push(x,yy(z)+c,z);out[1].n.push(cs/q,-1/q,s/q);out[1].u.push(z,x)}
  const dw=(hw(z+.003)-hw(z-.003))/.006;for(const q of[-1,1]){const c=conc*(w/max(hw(0),.01))**2,k=hypot(1,dw);for(const h of[0,1]){out[2].p.push(q*w,yy(z)+c+th(z)*h,z);out[2].n.push(q/k,0,-dw/k);out[2].u.push(z,h*.01)}}}
 for(let i=0;i<N;i++){const r=nx+1;for(let j=0;j<nx;j++){const a=i*r+j,b=a+1,c=a+r,d=c+1;out[0].i.push(a,c,b,b,c,d);out[1].i.push(a,b,c,b,d,c)}for(const q of[0,2]){const a=i*4+q,b=a+1,c=a+4,d=c+1;q?out[2].i.push(a,b,c,b,d,c):out[2].i.push(a,c,b,b,c,d)}}
 return out.map(o=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(o.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(o.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(o.u,2));g.setIndex(o.i);return g})}
const outline=(L,w,waist,nose,pw=2.3)=>z=>{const t=abs(z)/(L/2),e=1-nose/(L/2);if(t<=e)return (waist+(w-waist)*(t/e)**2)/2;const q=(t-e)/(1-e);return w/2*max(0,1-q**pw)**(1/pw)};
const rocker=(L,flat,h)=>z=>{const t=max(0,(abs(z)-flat)/(L/2-flat));return h*t*t*(1.15-.15*t)};

export function buildGear(sport,lod,bl,opt){LO=lod?1:0;
 const piv=Array.from({length:8},()=>[0,0,0]),K={piv,feet:null,grip:null,att:{}},lo=lod?.45:1,n=v=>max(4,Math.round(v*lo*(v>20?.8:1))),g=(geo,slot,bone='g0',o={})=>bl.geo(geo,{slot,bone:typeof bone==='string'?B[bone]:bone,...o});
 const flat=(L,W)=>(x,y,z)=>[z/L+.5,x/W+.5],flatB=(L,W)=>(x,y,z)=>[.5+z/L,.5-x/W];
 const side=[['L',1],['R',-1]];
 if(sport==='ski'){const L=1.72,hw=outline(L,.122,.09,.2),yy=rocker(L,.55,.12),th=z=>.004+.012*max(0,1-(abs(z)/.7)**2);
  side.forEach(([c,q],i)=>{const X=q*.125,b='g'+i,D=deck(L,lod?10:28,hw,yy,th,0,lod?1:3),m=T(X,0,0);piv[i]=[X,0,0];const art=(x,y,z)=>[z/L+.5,(x-X)*q/.124+.5];
   g(D[0],S.gear,b,{m,rect:RECT.ski,dec:art});g(D[1],S.gear2,b,{m,rect:RECT.ski,dec:(x,y,z)=>[.5-z/L,.5-(x-X)*q/.124]});g(D[2],S.steel,b,{m});
   g(rb(.066,.014,.33,.005),S.blk,b,{m:T(X,.022,.02)});g(rb(.066,.042,.08,.012,3),S.blk,b,{m:T(X,.046,.225)});g(rb(.04,.012,.05,.005),S.acc,b,{m:T(X,.068,.228)});g(rb(.052,.03,.05,.01),S.rub,b,{m:T(X,.066,.185)});g(rb(.066,.062,.075,.014,3),S.blk,b,{m:T(X,.056,-.135)});g(rb(.05,.02,.075,.008),S.rub,b,{m:T(X,.1,-.15,-.3)});
   if(!lod){for(const s of[1,-1]){g(rod([X+s*.052,.02,-.03],[X+s*.052,.075,-.105],.0045,.0035,6),S.steel,b);g(rb(.012,.02,.05,.004),S.wht,b,{m:T(X+s*.036,.05,.2)})}for(const z of[.225,-.135])g(rod([X,.08,z+.03],[X,.08,z+.044],.011,.011,12),S.steel,b)}
   // pole held in the fist
   const hx=WR[0]+DX*.083+DY*.026,hy=WR[1]+DY*.083-DX*.026,hz=WR[2],a=.42,dz=-cos(a),P=t=>[q*(hx-DX*t*sin(a)),hy-DY*t*sin(a),hz+dz*t],hb='hand'+c;
   g(rod(P(-.075),P(.07),.0165,.0145,n(12)),S.rub,hb);g(rod(P(-.09),P(-.072),.013,.021,n(12)),S.rub,hb);g(rod(P(.07),P(1.02),.0085,.0055,n(10)),S.gear,hb);g(rod(P(1.02),P(1.07),.0055,.002,6),S.steel,hb);{const k=lathe([[.004,.012],[.028,.004],[.03,0],[.026,-.003],[.004,.002]],n(18)),d=V(...P(1)).sub(V(...P(0))).normalize();k.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,-1,0),d));k.translate(...P(.985));g(k,S.blk,hb)}
   if(!lod){const w=tube([P(-.07),[q*(hx-.02),hy+.05,hz+.05],[q*(hx-.09),hy+.08,hz-.005],[q*(hx-.07),hy+.03,hz-.05],P(-.05)],.0045,14,4);g(w,S.acc,hb)}
  });K.feet={y:.128,L:[0,0,.0,0],R:[0,0,.0,0],own:1};K.top=.128}
 if(sport==='snowboard'||sport==='wake'){const wk=sport==='wake',L=wk?1.38:1.56,W=wk?.42:.3,wa=wk?.415:.252,hw=outline(L,W,wa,wk?.3:.19,wk?2.1:2.3),yy=wk?z=>.075*(abs(z)/(L/2))**2.4:rocker(L,.56,.085),th=wk?()=>.02:z=>.0065+.004*max(0,1-(abs(z)/.6)**2),D=deck(L,lod?12:52,hw,yy,th,wk?.004:0,lod?2:8);piv[0]=[0,.02,0];
  g(D[0],S.gear,'g0',{rect:RECT.topd,dec:flat(L,W*1.7)});g(D[1],S.gear2,'g0',{rect:RECT.base,dec:flatB(L,W*1.04)});g(D[2],wk?S.gear:S.steel,'g0');
  if(wk)for(const z of[-.6,.6])for(const x of[-.11,.11])g(rb(.012,.03,.13,.005),S.blk,'g0',{m:T(x,.038,z,z>0?-.1:.1)});
  const fz=wk?.29:.265,ang=wk?.21:.24,ty=wk?.03:.018;side.forEach(([c,q])=>{const z=q*fz,ry=-PI/2+(q>0?ang:-ang*.65),m=(x,y,zz,a=0,bb=0,cc=0)=>T(0,ty,z,0,ry,0).multiply(T(x,y,zz,a,bb,cc));
   if(wk){g(rb(.15,.02,.33,.009),S.blk,'g0',{m:m(0,.006,.03)});g(rb(.03,.05,.16,.012),S.gear,'g0',{m:m(.06,.03,.02)});g(rb(.03,.05,.16,.012),S.gear,'g0',{m:m(-.06,.03,.02)});return}
   g(rb(.115,.02,.3,.008),S.blk,'g0',{m:m(0,.012,.02)});g(lathe([[0,.012],[.05,.012],[.055,.006],[.055,-.004]],n(22)),S.gear2,'g0',{m:m(0,.013,.02)});
   for(const s of[1,-1]){g(rb(.014,.055,.2,.006),S.gear,'g0',{m:m(s*.06,.035,.0,.12)});g(rb(.012,.02,.07,.004),S.steel,'g0',{m:m(s*.066,.05,.02,-.7)})}
   const hb=new THREE.CylinderGeometry(.084,.07,.21,n(18),n(5),true,PI*.62,PI*.76);g(hb,S.gear,'g0',{m:m(0,.15,-.012,-.04)});const hi=new THREE.CylinderGeometry(.08,.066,.21,n(18),1,true,PI*.62,PI*.76);hi.index.array.reverse();const NN=hi.attributes.normal.array;for(let i=0;i<NN.length;i++)NN[i]*=-1;if(!lod)g(hi,S.blk,'g0',{m:m(0,.15,-.012,-.04)});
   const st=(y,zz,r,rz,w,t)=>{const o=new THREE.TorusGeometry(r,1,lod?3:6,n(20),PI);const P=o.attributes.position,N=o.attributes.normal;for(let i=0;i<P.count;i++){const nx=N.getX(i),ny=N.getY(i),nz=N.getZ(i),cx=P.getX(i)-nx,cy=P.getY(i)-ny;P.setXYZ(i,(cx+nx*t),(cy+ny*t)*rz,nz*w)}return[o,m(0,y,zz,PI*.5-.95)]};
   {const[o,mm]=st(.085,.0,.072,1.28,.022,.007);g(o,S.gear2,'g0',{m:mm})}{const[o,mm]=st(.03,.105,.066,.98,.018,.0065);g(o,S.gear2,'g0',{m:mm})}
   if(!lod){g(rb(.018,.03,.045,.005),S.steel,'g0',{m:m(-.074,.1,.03,-.6)});g(rb(.018,.026,.04,.005),S.steel,'g0',{m:m(-.069,.05,.13,-.6)})}});
  K.feet={y:ty+.022+.08,L:[0,0,fz,-PI/2+ang],R:[0,0,-fz,-PI/2-ang*.65]};
  if(wk){piv[7]=[0,1,.5];const h='g7';g(rod([-.17,1,.5],[.17,1,.5],.0145,.0145,n(12)),S.rub,h);for(const s of[1,-1]){g(rod([s*.17,1,.5],[s*.185,1,.5],.019,.019,n(12)),S.gear,h);g(rod([s*.178,1,.5],[0,1,.95],.005,.005,6),S.acc,h)}g(rb(.03,.03,.09,.012),S.wht,h,{m:T(0,1,.95)});g(rod([0,1,.95],[0,1.02,1.9],.0055,.0055,6),S.acc,h);K.handle=1}
 }
 if(sport==='skate'){const L=.81,dl=.225,hw=outline(L,.208,.206,.13,2.15),yy=z=>.083+(abs(z)>dl?.055*((abs(z)-dl)/(L/2-dl))**1.35:0),D=deck(L,lod?14:44,hw,yy,()=>.011,.0075,lod?2:8);piv[0]=[0,.08,0];
  g(D[0],S.grip,'g0',{uvs:1});g(D[1],S.gear,'g0',{rect:RECT.base,dec:flatB(L,.212)});g(D[2],S.wood,'g0');
  for(const s of[1,-1]){const z=s*.178;g(rb(.054,.007,.085,.003),S.steel,'g0',{m:T(0,.0795,z)});g(rod([0,.076,z+s*.012],[0,.05,z-s*.004],.02,.013,n(12)),S.steel,'g0');g(rb(.1,.022,.026,.009,3),S.steel,'g0',{m:T(0,.034,z)});g(rod([-.105,.0275,z],[.105,.0275,z],.0042,.0042,n(8)),S.steel,'g0');g(rod([0,.05,z],[0,.064,z],.0145,.0125,n(12)),S.acc,'g0');
   for(const x of[1,-1]){const w=lathe([[.0,-.012],[.011,-.012],[.012,-.015],[.022,-.016],[.0265,-.011],[.0275,0],[.0265,.011],[.022,.016],[.012,.015],[.011,.012],[0,.012]],n(26));g(w,S.wht,s>0?'g2':'g3',{m:T(x*.086,.0275,z,0,0,PI/2),rect:RECT.plate,dec:null});g(rod([x*.0985,.0275,z],[x*.1005,.0275,z],.0095,.0095,n(12)),S.steel,s>0?'g2':'g3')}piv[s>0?2:3]=[0,.0275,z];
   if(!lod)for(const x of[-1,1])for(const zz of[-1,1])g(rod([x*.02,.094,z+zz*.031],[x*.02,.0958,z+zz*.031],.0045,.0045,8),S.steel,'g0')}
  K.feet={y:.095+.08,L:[0,0,.135,-1.12],R:[.0,.032,-.285,-1.6]}}
 if(sport==='bmx'){const RA=[0,.255,-.46],FA_=[0,.255,.485],BB=[0,.29,-.075],ST=[0,.5,-.17],HT=[0,.665,.293],HB=[0,.555,.327];piv[0]=[0,.3,0];piv[1]=[0,.61,.31];piv[2]=FA_;piv[3]=RA;piv[4]=BB;piv[5]=[.15,.29,.1];piv[6]=[-.15,.29,-.25];
  const F=(a,b,r,r1,sl=S.gear,bo='g0',o={})=>g(rod(a,b,r,r1,n(r>.015?11:7),1),sl,bo,o);
  F([0,.655,.297],ST,.0165);g(rod([0,.575,.318],BB,.021,.021,n(16)),S.gear,'g0',{rect:RECT.tube,dec:(x,y,z)=>abs(x)<.0?null:[.5-(z-.12)/.3*(x>0?1:-1),.5+(y-(.29+(z+.075)*.725))/.036]});F(BB,[0,.545,-.183],.0155);F(HB,HT,.023,.023);F([0,.548,.329],[0,.556,.327],.027,.027,S.blk);F([0,.664,.293],[0,.674,.29],.027,.027,S.blk);F([-.036,.29,-.075],[.036,.29,-.075],.024,.024);
  for(const q of[1,-1]){F([q*.02,.292,-.09],[q*.058,.26,-.45],.0095,.008);F([q*.014,.49,-.172],[q*.058,.262,-.452],.008,.007);g(rb(.007,.035,.05,.003),S.gear,'g0',{m:T(q*.06,.257,-.462)});F([q*.064,.255,-.46],[q*.115,.255,-.46],.019,.019,S.gear2);
   F([q*.028,.54,.333],[q*.052,.45,.355],.0145,.0145,S.gear,'g1');F([q*.052,.45,.355],[q*.058,.257,.487],.0145,.009,S.gear,'g1');F([q*.064,.255,.485],[q*.115,.255,.485],.019,.019,S.gear2,'g1');
   g(tube([[0,.705,.325],[q*.07,.708,.323],[q*.15,.8,.304],[q*.205,.905,.288],[q*.24,.928,.28],[q*.365,.94,.255]],.0112,lod?12:22,lod?4:8),S.gear2,'g1');F([q*.15,.868,.294],[0,.868,.294],.009,.009,S.gear2,'g1');F([q*.255,.93,.277],[q*.37,.941,.254],.0165,.0165,S.rub,'g1');F([q*.25,.929,.278],[q*.256,.93,.277],.026,.026,S.acc,'g1')}
  g(rb(.045,.034,.05,.008,3),S.gear2,'g1',{m:T(0,.69,.29,-.3)});g(rb(.05,.034,.04,.008,3),S.gear2,'g1',{m:T(0,.704,.324,-.3)});g(rb(.07,.03,.03,.01),S.gear,'g1',{m:T(0,.538,.334,-.3)});
  if(!lod)g(rb(.16,.13,.008,.004),S.wht,'g1',{m:T(0,.8,.318,-.22),rect:RECT.plate,dec:(x,y,z,nx,ny,nz)=>nz>.5?[x/.14+.5,(y-.8)/.12+.5]:null});
  g(new THREE.CapsuleGeometry(.032,.15,lod?2:4,lod?6:12),S.blk,'g0',{m:T(0,.6,-.22,PI/2-.22).multiply(M().makeScale(1.35,1.25,.62)),fold:.1});F(ST,[0,.585,-.2],.0125,.0125,S.steel);
  for(const[a,bo]of[[FA_,'g2'],[RA,'g3']]){const m=T(a[0],a[1],a[2],0,PI/2,0);g(new THREE.TorusGeometry(.228,.027,lod?4:8,lod?12:32),S.rub,bo,{m});if(!lod){for(let i=0;i<30;i++){const t=i/30*2*PI;for(const x of[-.012,.012])g(new THREE.BoxGeometry(.017,.007,.013),S.rub,bo,{m:T(a[0]+x,a[1]+cos(t+(x>0?.07:0))*.2545,a[2]+sin(t+(x>0?.07:0))*.2545,t+(x>0?.07:0))})}}
   const rim=lathe([[.2,-.017],[.207,-.018],[.209,-.012],[.204,0],[.209,.012],[.207,.018],[.2,.017],[.193,.008],[.193,-.008],[.2,-.017]],lod?14:32);g(rim,S.gear2,bo,{m:T(a[0],a[1],a[2],0,0,PI/2)});g(rod([-.036,a[1],a[2]],[.036,a[1],a[2]],.02,.02,n(14)),S.gear2,bo);for(const x of[-.034,.034])g(rod([x-.003,a[1],a[2]],[x+.003,a[1],a[2]],.031,.031,n(16)),S.gear2,bo);
   const ns=lod?6:32;for(let i=0;i<ns;i++){const t=i/ns*2*PI,t2=t+(i%4<2?1:-1)*1.05,x=i%2?.034:-.034;g(rod([x,a[1]+cos(t2)*.028,a[2]+sin(t2)*.028],[x*.1,a[1]+cos(t)*.197,a[2]+sin(t)*.197],.0016,.0016,3,1,true),S.steel,bo)}}
  // cranks + chainring + chain
  g(lathe([[.05,-.003],[.068,-.003],[.072,0],[.068,.003],[.05,.003],[.05,-.003]],n(30)),S.gear2,'g4',{m:T(-.045,BB[1],BB[2],0,0,PI/2)});for(let i=0;i<4;i++)g(rb(.005,.05,.012,.002),S.gear2,'g4',{m:T(-.045,BB[1],BB[2],i*PI/2).multiply(T(0,.03,0))});
  for(const q of[1,-1]){const z=BB[2]+q*.175;g(rod([q*.05,BB[1],BB[2]],[q*.074,BB[1],BB[2]],.016,.016,n(12)),S.steel,'g4');g(rod([q*.072,BB[1],BB[2]-q*.012],[q*.08,BB[1],z+q*.012],.013,.0105,n(10)),S.steel,'g4');g(rb(.1,.018,.098,.006),S.blk,q>0?'g5':'g6',{m:T(q*.148,BB[1],z)});if(!lod)for(const xx of[-.04,.04])for(const zz of[-.036,.036])for(const yy of[-1,1])g(rod([q*.148+xx,BB[1]+yy*.008,z+zz],[q*.148+xx,BB[1]+yy*.0135,z+zz],.0025,.0025,5),S.steel,q>0?'g5':'g6')}
  if(!lod)g(tube([[-.045,.36,-.06],[-.045,.32,-.3],[-.045,.283,-.44],[-.045,.262,-.487],[-.045,.228,-.455],[-.045,.222,-.3],[-.045,.219,-.09],[-.045,.25,-.012],[-.045,.33,-.012]],.0048,30,3,true),S.rub,'g0');
  K.feet={y:.298+.08,ped:1};K.grip=[[.315,.936,.268],[-.315,.936,.268]];K.steer={p:[0,.61,.31],a:[0,.951,-.309]}}
 if(sport==='luge'){piv[0]=[0,.1,0];g(rb(.27,.022,1.2,.01,3),S.gear,'g0',{m:T(0,.1,-.05),rect:RECT.topd,dec:(x,y,z,nx,ny)=>ny>.5?[z/1.2+.54,x/.5+.5]:null});g(rb(.24,.012,1.0,.005),S.foam,'g0',{m:T(0,.116,-.08)});g(rb(.19,.07,.17,.03,3),S.foam,'g0',{m:T(0,.165,-.72,.5)});g(rb(.2,.02,.26,.008),S.gear,'g0',{m:T(0,.118,-.66,.3)});g(rb(.2,.05,.03,.012),S.blk,'g0',{m:T(0,.115,.56)});
  for(const s of[1,-1]){const z=s*.42;g(rb(.17,.028,.045,.01,3),S.steel,'g0',{m:T(0,.05,z)});g(rb(.07,.03,.1,.008),S.steel,'g0',{m:T(0,.078,z)});for(const x of[1,-1]){g(lathe([[0,-.03],[.014,-.03],[.03,-.028],[.043,-.022],[.044,0],[.043,.022],[.03,.028],[.014,.03],[0,.03]],n(26)),S.wht,s>0?'g2':'g3',{m:T(x*.12,.044,z,0,0,PI/2)});g(rod([x*.149,.044,z],[x*.153,.044,z],.013,.013,n(12)),S.steel,s>0?'g2':'g3');g(tube([[x*.13,.105,.08],[x*.2,.1,.09],[x*.215,.1,-.0],[x*.2,.1,-.09],[x*.13,.105,-.08]],.01,n(16),n(8)),S.blk,'g0')}piv[s>0?2:3]=[0,.044,z]}
  K.grip=[[.213,.1,0],[-.213,.1,0]]}
 if(sport==='climb'){const wW=()=>[[B.hips,.75],[B.sp1,.25]],ring=(cx,cy,cz,a,c,w,t,tilt=0)=>{const o=new THREE.TorusGeometry(1,.1,lod?4:8,n(40));const P=o.attributes.position,N=o.attributes.normal;for(let i=0;i<P.count;i++){const nx=N.getX(i),ny=N.getY(i),nz=N.getZ(i),x=P.getX(i)-nx*.1,y=P.getY(i)-ny*.1;P.setXYZ(i,cx+x*a+nx*t,cy+nz*w+y*tilt,cz+y*c+ny*t);N.setXYZ(i,nx,nz*.4,ny)}o.computeVertexNormals();return o};
  g(ring(0,1.035,-.004,.183,.131,.024,.008),S.gear,B.hips,{w:wW,fold:.2});g(ring(0,1.035,-.004,.185,.133,.009,.01),S.blk,B.hips,{w:wW});for(const[c,q]of side){g(ring(q*.1,.835,0,.098,.098,.02,.008,.12),S.gear,B.hips,{w:()=>[[B['th'+c],1]],fold:.2});g(tube([[q*.09,.85,.11],[q*.05,.93,.135],[0,1.02,.142]],.009,10,5),S.blk,B.hips,{w:(x,y)=>[[B.hips,(y-.8)/.24],[B['hipH'+c],1-(y-.8)/.24]]});g(tube([[q*.09,.83,-.108],[q*.1,.93,-.135],[q*.08,1.03,-.135]],.007,10,5),S.blk,B.hips,{w:(x,y)=>[[B.hips,(y-.8)/.24],[B['hipH'+c],1-(y-.8)/.24]]});
   if(!lod){g(tube([[q*.185,1.03,.02],[q*.2,.985,.01],[q*.2,.975,-.05],[q*.17,1.03,-.07]],.004,14,5),S.acc,B.hips);for(let i=0;i<3;i++)g(tube([[q*.199,.99,-.0-i*.022],[q*.207,.955,.0-i*.022],[q*.205,.92,-.004-i*.022],[q*.197,.955,-.006-i*.022]],.0042,18,6,true),[S.steel,S.gear,S.acc][i],B.hips)}}
  g(tube([[0,1.035,.145],[.012,.985,.165],[0,.95,.16],[-.012,.985,.165]],.007,18,6,true),S.acc,B.hips);g(lathe([[0,-.075],[.045,-.07],[.05,0],[.052,.05],[.044,.055],[.04,.04]],n(18)),S.gear2,B.hips,{m:T(0,.965,-.175,-.15)});if(!lod)g(tube([[0,.985,.17],[0,.93,.19],[.02,.92,.18],[.0,1.0,.175],[-.01,1.3,.2],[0,2.4,.26],[0,7,.3]],.0055,40,5),S.acc,B.hips,{w:(x,y)=>[[B.hips,1]]})}
 return K}
