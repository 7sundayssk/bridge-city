// The Delta Bessborough, 601 Spadina Crescent East, built from the photos in ref/photos/spadina_s-bess-*.jpg.
// Local frame of the site in landmarks-data.js: -x faces Spadina and 21st Street, +x the river, z runs south. Heights are above the front sidewalk (GRADE lifts them to the map).
import * as THREE from 'three/webgpu';
import {Geo} from '../geo.js';import {L} from '../tex.js';import {materials} from '../mat.js';import {ENV,hex} from '../env.js';
import {wallFrame,wbox,wbev,sweep,PROF,holedWall,reveal,windowUnit,sill,head,glass,lathe,dentils,balustrade,doorSet,downlight,ring,panel,mul3,flatPoly} from '../arch/parts.js';
import {letters} from '../arch/signs.js';
const GRADE=1.08,RIVER=-1.55; // the map drops 1.5 m from Spadina to the garden side
const STONE=hex('#c9bda2'),PALE=hex('#d3c7ab'),BRICK=[hex('#b87a4e'),hex('#b17149'),hex('#bd8257')],BRICK_R=hex('#b0744c'),SLATE=hex('#4a5254'),DARK=hex('#25292a'),SASH=hex('#24372e'),IRON=hex('#16181a'),BRONZE=hex('#2f2a24');
const Y={plinth:1.25,base:10.6,belt:15,eave:33,ridge:43.4,low:[18.45,21.95,25.4],up:[28.75,31.55]};
const UP=[0,1,0],DN=[0,-1,0],TAU=6.28319;
// a wall from a to b, left to right as seen from outside
const W=(a,b)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]),x=(b[0]-a[0])/l,z=(b[1]-a[1])/l;return wallFrame(a[0],a[1],b[0],b[1],-z,x)};
const along=(a,b,d)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]);return[b[0]+(b[0]-a[0])/l*d,b[1]+(b[1]-a[1])/l*d]};
class Kit{
  constructor(hi){this.g=new Geo(hi?1<<18:1<<14);this.hi=hi;let s=77123;this.r=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)}
  st(k=1,c=STONE){this.g.m(L.tyndall,mul3(c,k),0,1);return this.g}
  br(i=0,k=1){this.g.m(L.brick_buff,mul3(BRICK[i%3],k),0,1);return this.g}
  dk(k=1){this.g.m(L.plain,mul3(DARK,k),0,1);return this.g}
  ir(){this.g.m(L.plain,IRON,0,.7);return this.g}
}
// ---------- windows
function opening(K,w,h,o={}){const{g,hi,r}=K,kind=o.kind||'home';if(!hi){glass(g,w,h.s0,h.s1,h.y0,h.y1,.03,{seed:r(),kind});return}
  o.stone?K.st(.94):K.br(0,.9);reveal(g,w,h,o.d||.2);windowUnit(g,w,h,{type:o.type||'sash',frame:o.frame||SASH,d:o.d||.2,det:o.det??2,r,f:o.f||.07,cols:o.cols,rows:o.rows,kind})}
const box=(s,y,ww,hh,rise=0)=>({s0:s-ww/2,s1:s+ww/2,y0:y-hh/2,y1:y+hh/2,rise});
// long-and-short stone jambs, head and sill round a window in brick
function surround(K,w,h,o={}){if(!K.hi){K.st();panel(K.g,w,h.s0-.24,h.s1+.24,h.y0-.2,h.y1+.3,.015);return}const{g}=K,out=.05,H=h.y1-h.y0,n=Math.max(3,Math.round(H/.42)),q=H/n;K.st(1.02);wbev(g,w,h.s0-.36,h.s1+.36,h.y1,h.y1+.34,0,out+.01,.012);
  for(let i=0;i<n;i++){const k=i%2?.2:.38;K.st(.95+K.r()*.1);wbox(g,w,h.s0-k,h.s0,h.y0+i*q,h.y0+i*q+q,0,out,27);wbox(g,w,h.s1,h.s1+k,h.y0+i*q,h.y0+i*q+q,0,out,29)}sill(g,w,h,[L.tyndall,STONE],{over:.3,t:.16,out:.12})}
function quoins(K,w,s,dir,y0,y1,long=.9){const{g,hi}=K;if(!hi){K.st();return panel(g,w,Math.min(s,s+dir*long*.8),Math.max(s,s+dir*long*.8),y0,y1,.03)}const n=Math.round((y1-y0)/.46),q=(y1-y0)/n;for(let i=0;i<n;i++){const k=i%2?long*.58:long;K.st(.93+K.r()*.13);wbox(g,w,dir>0?s-.05:s-k,dir>0?s+k:s+.05,y0+i*q,y0+i*q+q-.012,0,.055,dir>0?29:27)}}
const course=(K,w,s0,s1,y,h,out,o={},prof='flat',c=1)=>{K.st(c);sweep(K.g,w,s0,s1,y,PROF[prof](h,out),{ml:o.ml||0,mr:o.mr||0,capL:!o.ml,capR:!o.mr})};
function toothed(K,w,s0,s1,y){if(!K.hi){K.st();return panel(K.g,w,s0,s1,y,y+.3,.03)}K.st(1.03);dentils(K.g,w,s0,s1,y,{W:.42,gap:.3,h:.27,o0:0,o1:.07});K.br(1,.62);wbox(K.g,w,s0,s1,y+.27,y+.34,0,.05,25)}
// ---------- one tall wall of the hotel. base/cols: window columns, s in metres from the left
function tall(K,w,s0,s1,o){const{g,hi}=K,gy=g.gy=o.gy??0,yb=o.yb??-3,ev=o.eave??Y.eave,big=[],B=[],R=[];
  if(!o.noBase){for(const c of o.base||[]){const[s,t,ww=2.2]=c;if(t==='arch'){B.push({...box(s,6.75,ww,3.7,ww/2),k:'arch'});if(hi)for(const d of[-.62,.62])B.push({...box(s+d*ww/2.2,2.55,.95,1.5),k:'grille'})}else if(t==='rect'){B.push({...box(s,6.6,1.35,2.9),k:'rect'});if(hi)B.push({...box(s,2.55,.95,1.5),k:'grille'})}else if(t==='door')B.push({...box(s,1.35,1.5,2.7),k:'door'})}
    K.st(1);g.wear=hi?.35:0;hi?holedWall(g,w,s0,s1,Y.plinth,Y.base,B.map(h=>h.k==='door'?{...h,y0:Y.plinth}:h)):panel(g,w,s0,s1,yb,Y.base);g.wear=0;
    if(hi){g.m(L.stone_rough,mul3(STONE,.86),0,1);const P=[[.16,yb],[.16,Y.plinth-.12],[.02,Y.plinth]];let a=s0;for(const h of[...B.filter(h=>h.k==='door'),{s0:s1}]){sweep(g,w,a-(a===s0&&o.ml?0:0),h.s0,0,P,{ml:a===s0?o.ml||0:0,mr:h.s1===undefined?o.mr||0:0,capL:true,capR:true});a=h.s1}
      for(const h of B){if(h.k==='grille'){K.st(.9);reveal(g,w,h,.16);g.m(L.plain,[.035,.024,.016],0,.4);panel(g,w,h.s0,h.s1,h.y0,h.y1,-.15);g.m(L.plain,[.09,.06,.035],0,.4);const n=4;for(let i=-n;i<n;i++)for(const d of[1,-1]){const ww=h.s1-h.s0,hh=h.y1-h.y0,a=i/n,b=a+1,A=Math.max(0,a),C=Math.min(1,b);if(C-A<.05)continue;const p=(t,q)=>w.p(d>0?h.s0+t*ww:h.s1-t*ww,h.y0+(t-a)*hh+q,-.12);g.q(p(A,-.022),p(C,-.022),p(C,.022),p(A,.022),w.n,0,0,1,.05)}sill(g,w,h,[L.tyndall,STONE],{t:.12,out:.07})}
        else if(h.k==='door'){K.st(.9);reveal(g,w,{...h,y0:0},.3,false);g.m(L.door,hex('#6b6258'),0,.3);g.q(w.p(h.s0,0,-.28),w.p(h.s1,0,-.28),w.p(h.s1,h.y1,-.28),w.p(h.s0,h.y1,-.28),w.n,0,0,1,1)}
        else{opening(K,w,h,{stone:1,d:.36,kind:'work',type:h.rise?'grid':'casement',cols:h.rise?3:2,rows:h.rise?3:1,f:.09});h.rise?head(g,w,h,'arch',[L.tyndall,mul3(STONE,1.03)],{t:.34,out:.09}):head(g,w,h,'stone',[L.tyndall,STONE],{t:.26,over:.22,out:.06});sill(g,w,h,[L.tyndall,mul3(STONE,1.02)],{over:.35,t:.24,out:.2});if(h.rise){for(const d of[-1,1])wbev(g,w,(d<0?h.s0-.3:h.s1+.08),(d<0?h.s0-.08:h.s1+.3),4.26,4.66,0,.16,.02)}}}
      course(K,w,s0,s1,4.05,.22,.1,o,'flat',.98)}
    else for(const h of B)opening(K,w,h,{kind:'work'});
    course(K,w,s0,s1,Y.base-.5,.62,.36,o,'belt',1.04)}
  // brick floors
  for(const c of o.cols||[]){const[s,t='',bw=2]=c;const f=x=>t.includes(x);if(!f('b'))R.push({...box(s,13.05,bw,2.9),k:'big',cols:bw>1.7?3:2});if(!f('o')){for(const y of Y.low)R.push({...box(s,y,f('p')?2.25:1.25,1.85),k:'low',p:f('p')});R.push({...box(s,Y.up[0],1.2,1.75),k:'up'})}if(!f('c'))R.push({...box(s,Y.up[1],1.2,1.75),k:'up',bal:f('o')&&f('a')})}
  const y0=o.y0??Y.base+.1,H=R.filter(h=>h.y0>y0+.1);g.wear=hi?.3:0;
  if(hi){const cuts=[y0,Y.belt,27.2,ev+.4];for(let i=0;i<3;i++)if(cuts[i+1]>cuts[i]+.01){K.br(o.tone||0,1-i*.015);g.wear=.3;holedWall(g,w,s0,s1,cuts[i],cuts[i+1],H.filter(h=>h.y0>=cuts[i]&&h.y1<=cuts[i+1]))}}else{K.br(o.tone||0);panel(g,w,s0,s1,y0,ev+.4)}g.wear=0;
  for(const h of H){if(h.k==='low'){opening(K,w,h,{type:h.p?'grid':'sash',cols:h.p?2:1,rows:2});if(hi){sill(g,w,h,[L.tyndall,STONE],{over:.12,t:.14,out:.1});K.br(1,.8);wbox(g,w,h.s0-.1,h.s1+.1,h.y1,h.y1+.24,0,.012,1)}}
    else{if(!hi)surround(K,w,h);opening(K,w,h,{type:h.k==='big'?'grid':'sash',cols:h.cols,rows:2,stone:1,kind:h.k==='big'?'work':'home',f:h.k==='big'?.09:.07});if(hi)surround(K,w,h);if(h.bal&&hi)balcony(K,w,(h.s0+h.s1)/2,h.y0-.12)}}
  if(y0<Y.belt)course(K,w,s0,s1,Y.belt-.05,.3,.07,o);toothed(K,w,s0,s1,27.1);
  if(o.ql)quoins(K,w,s0,1,Math.max(y0,Y.base+.12),ev-.1);if(o.qr)quoins(K,w,s1,-1,Math.max(y0,Y.base+.12),ev-.1);g.gy=0}
function balcony(K,w,s,y){const{g}=K;K.st(1);wbev(g,w,s-1.15,s+1.15,y-.22,y,0,.75,.03);for(const d of[-.8,.8])sweep(g,w,s+d-.13,s+d+.13,y-.85,[[0,0],[.15,.05],[.25,.3],[.6,.5],[.62,.63]]);K.ir();for(const[a,b,c,e]of[[s-1.1,s+1.1,.68,.71]])for(const q of[.05,.55])wbox(g,w,a,b,y+q,y+q+.05,c,e);for(let i=0;i<=16;i++){const q=s-1.1+2.2*i/16;wbox(g,w,q-.015,q+.015,y,y+.55,.685,.71,7)}for(const d of[-1.1,1.1])wbox(g,w,s+d-.02,s+d+.02,y+.55,y+.6,0,.7)}
// ---------- roofs
const slope=o=>({y0:Y.eave+.42,y1:Y.ridge,ov:.42,ins:5.8,...o}),recess=(R,y)=>R.ov-(R.ins+R.ov)*(y-R.y0)/(R.y1-R.y0);
function roofSide(K,w,s0,s1,R,hl=0,hr=0,gaps=[]){const{g,hi}=K,{y0,y1,ov,ins}=R,a=s0-(hl?ov:0),b=s1+(hr?ov:0),A=w.p(a,y0,ov),B=w.p(b,y0,ov),C=w.p(s1-hr,y1,-ins),D=w.p(s0+hl,y1,-ins),q=Math.hypot(y1-y0,ins+ov),N=[w.nx*(y1-y0),ins+ov,w.nz*(y1-y0)];g.m(L.seam,SLATE,0,1);
  g.t3(A,B,C,N,a,0,b,0,s1-hr,q);g.t3(A,C,D,N,a,0,s1-hr,q,s0+hl,q);
  // eave: dark box gutter, broken where stone gables stand on the wall
  const G=[...gaps].sort((x,y)=>x[0]-y[0]);let s=s0;K.dk();const P=[[0,-.42],[.3,-.36],[.36,-.2],[ov+.1,-.16],[ov+.16,.06],[ov+.04,.12],[-.1,.12]];for(const e of[...G,[s1,s1]]){if(e[0]>s+.05)sweep(g,w,s,e[0],y0,P,{ml:s===s0&&hl?1:0,mr:e[0]===s1&&hr?1:0,capL:!(s===s0&&hl),capR:!(e[0]===s1&&hr)});s=e[1]}
  if(!hi)return;const n=[N[0]/Math.hypot(...N),N[1]/Math.hypot(...N),N[2]/Math.hypot(...N)],at=(s,t,h,d)=>{const p=w.p(s+d,y0+(y1-y0)*t,ov-(ins+ov)*t);return[p[0]+n[0]*h,p[1]+n[1]*h,p[2]+n[2]*h]};g.m(L.plain,mul3(SLATE,.8),0,1);
  const m=Math.round((b-a)/.62);for(let i=1;i<m;i++){const s=a+(b-a)*i/m,t=Math.min(1,hl?(s-a)/(hl+ov):1,hr?(b-s)/(hr+ov):1);if(t<.04)continue;const h=.055,d=.028;g.q(at(s,0,h,-d),at(s,0,h,d),at(s,t,h,d),at(s,t,h,-d),n,0,0,.06,q*t);for(const k of[-1,1])g.q(at(s,0,0,k*d),at(s,0,h,k*d),at(s,t,h,k*d),at(s,t,0,k*d),[w.rx*k,0,w.rz*k],0,0,.05,q*t)}
  K.dk(1.25);if(hl)g.tube([A,D],[.12],6,false);if(hr)g.tube([B,C],[.12],6,false);g.tube([D,C],[.14],6)}
function finial(K,x,y,z,h=1.7){const{g}=K;K.ir();g.tube([[x,y-.2,z],[x,y+h,z]],[.045,.012],K.hi?6:3);if(!K.hi)return;lathe(g,x,y,z,[[.16,0],[.1,.12],[.05,.2]],8);lathe(g,x,y+h*.5,z,[[0,-.12],[.11,0],[0,.12]],8);g.tube([[x-.3,y+h*.72,z],[x+.3,y+h*.72,z]],[.018],4)}
function pinnacle(K,w,s,y,o,h=1.1,r=.15){const{g}=K,p=w.p(s,y,o);K.st(1.03);if(!K.hi)return g.tube([p,[p[0],y+h,p[2]]],[r,.02],4,false);g.box(p[0],y,p[2],r*2,h*.38,r*2,w.yaw);lathe(g,p[0],y+h*.38,p[2],[[r*1.35,0],[r*1.3,.06],[r*.85,.1],[.05,h*.55],[.09,h*.6],[0,h*.7]],6)}
// pointed stone gable standing on the wall line
function gable(K,w,s,R,o={}){const{g,hi}=K,G=o.W||2.6,y0=o.y0??Y.eave-.35,hs=o.hs??36.35,tip=o.tip??39.7,f=o.f??.16,a=s-G/2,b=s+G/2,bk=recess(R,tip)-.2,bs=recess(R,hs)-.3,h=box(s,34.75,1.32,1.85);
  K.st(1);g.wear=.25;hi?holedWall(g,w,a,b,y0,hs,[h],f):panel(g,w,a,b,y0,hs,f);g.wear=0;const wf={...w,p:(q,y,d=0)=>w.p(q,y,d+f)};opening(K,wf,h,{stone:1,d:.24});
  K.st(.93);for(const[q,n]of[[a,w.nl],[b,w.r]])g.q(w.p(q,y0,-.1),w.p(q,y0,f),w.p(q,hs,f),w.p(q,hs,bs),n,0,0,1,hs-y0);
  const t=G*.44,ty=hs+.12;K.st(1.02);g.t3(w.p(s-t,ty,f-.02),w.p(s+t,ty,f-.02),w.p(s,tip,f-.02),w.n,0,0,2*t,0,t,tip-ty);
  g.m(L.seam,mul3(SLATE,.85),0,1);for(const k of[-1,1]){const lo=[w.p(s+k*t,ty,f-.1),w.p(s+k*t,ty,bs-.2)],hiP=[w.p(s,tip-.06,f-.1),w.p(s,tip-.06,bk)];g.q(lo[0],lo[1],hiP[1],hiP[0],[w.rx*k,.5,w.rz*k],0,0,3,3)}
  if(!hi)return;head(g,wf,h,'stone',[L.tyndall,PALE],{t:.2,over:.14,out:.07});sill(g,wf,h,[L.tyndall,PALE],{over:.16,t:.16,out:.12});
  K.st(1.05);sweep(g,wf,a-.02,b+.02,hs-.14,PROF.belt(.26,.17));wbox(g,w,a,b,hs,ty,-.6,f,31);
  // raking copings and carved lozenge
  for(const k of[-1,1]){const p=(u,v,d)=>{const L0=Math.hypot(t,tip-ty),dx=-k*t/L0,dy=(tip-ty)/L0;return w.p(s+k*t+dx*u+k*(dy*v),ty+dy*u+(k*k)*(t/L0)*v,f+d)},LL=Math.hypot(t,tip-ty);const n=[w.rx*k,.5,w.rz*k];g.q(p(-.1,-.03,.1),p(LL,-.03,.1),p(LL,.15,.1),p(-.1,.15,.1),w.n,0,0,LL,.18);g.q(p(-.1,.15,.1),p(LL,.15,.1),p(LL,.15,-.3),p(-.1,.15,-.3),n,0,0,LL,.4);g.q(p(-.1,-.03,.1),p(LL,-.03,.1),p(LL,-.03,-.02),p(-.1,-.03,-.02),[-n[0],-n[1],-n[2]],0,0,LL,.12)}
  K.st(.88);const cy=ty+(tip-ty)*.34;g.q(w.p(s,cy-.42,f+.05),w.p(s+.3,cy,f+.05),w.p(s,cy+.42,f+.05),w.p(s-.3,cy,f+.05),w.n,0,0,.5,.5);
  for(const k of[-1,1])pinnacle(K,w,s+k*(G/2-.17),ty,f-.18,1.15,.14);const p=w.p(s,tip,f-.08);K.st(1.03);lathe(g,p[0],p[1]-.12,p[2],[[.13,0],[.2,.12],[.1,.22],[.15,.36],[.12,.46],[0,.62]],8);
  quoins(K,wf,a,1,y0,hs-.2,.34);quoins(K,wf,b,-1,y0,hs-.2,.34)}
// small dark hipped dormer lying in the slope
function dormer(K,w,s,yb,R,D=1.55,H=1.5){const{g,hi}=K,f=recess(R,yb)+.1,bk=recess(R,yb+H+.7)-.1,a=s-D/2,b=s+D/2,wf={...w,p:(q,y,d=0)=>w.p(q,y,d+f)},h={s0:a+.24,s1:b-.24,y0:yb+.2,y1:yb+H-.12};
  g.m(L.plain,mul3(DARK,1.5),0,1);ring3(g,wf,a,b,yb-.12,yb+H,h);for(const[q,n]of[[a,w.nl],[b,w.r]])g.q(w.p(q,yb-.15,f-.05),w.p(q,yb-.15,f),w.p(q,yb+H,f),w.p(q,yb+H,bk),n,0,0,1,1);
  if(hi)windowUnit(g,wf,h,{type:'sash',frame:SASH,d:.1,det:1,r:K.r,f:.06,kind:'home'});else glass(g,wf,h.s0,h.s1,h.y0,h.y1,-.02,{seed:K.r(),kind:'home'});
  const e=.26,y=yb+H,t=y+.68;K.dk(1.1);wbox(g,w,a-e,b+e,y,y+.1,bk,f+e,hi?31:1);g.m(L.seam,mul3(SLATE,.9),0,1);const p1=w.p(a-e,y+.1,f+e),p2=w.p(b+e,y+.1,f+e),q1=w.p(a-e,y+.1,bk),q2=w.p(b+e,y+.1,bk),r1=w.p(s,t,f-.45),r2=w.p(s,t,bk-.4);g.t3(p1,p2,r1,[w.nx,.6,w.nz],0,0,2,0,1,1);g.q(q1,p1,r1,r2,[-w.rx,.8,-w.rz],0,0,1.6,1);g.q(p2,q2,r2,r1,[w.rx,.8,w.rz],0,0,1.6,1);
  if(hi){K.dk();lathe(g,r1[0],t-.08,r1[2],[[.09,0],[.05,.12],[.09,.22],[0,.42]],6)}}
function ring3(g,w,a,b,y0,y1,h){panel(g,w,a,h.s0,y0,y1);panel(g,w,h.s1,b,y0,y1);panel(g,w,h.s0,h.s1,y0,h.y0);panel(g,w,h.s0,h.s1,h.y1,y1)}
// ---------- stone oriel hung on the wall: three faces, corbelled foot, carved crest
function oriel(K,w,s,{WW=3.5,out=1.2,fw=1.7,rows=Y.low,y1=27.55}={}){const{g,hi}=K,yb=16.75,P=(k,o=1)=>[[s-WW/2*k,0],[s-fw/2*k,out*o],[s+fw/2*k,out*o],[s+WW/2*k,0]].map(q=>{const p=w.p(q[0],0,q[1]);return[p[0],p[2]]});const faces=pts=>[0,1,2].map(i=>W(pts[i],pts[i+1])),mt=Math.tan(Math.atan2(out,(WW-fw)/2)/2);
  const n=hi?6:2;for(let i=0;i<n;i++){const t=(i+1)/(n+.4),k=.22+.78*Math.pow(t,.75),pt=P(k,k),a=yb-2.05+2.05*i/n,b=yb-2.05+2.05*(i+1)/n;K.st(.9+.12*i/n);for(const f of faces(pt)){panel(g,f,0,f.l,a,b);if(hi)wbox(g,f,-.02,f.l+.02,b-.1,b,-.01,.045,25)}const q=[...pt.map(p=>[p[0],a,p[1]])];g.q(q[0],q[1],q[2],q[3],DN,0,0,2,1)}
  const F=faces(P(1));F.forEach((f,i)=>{const hs=rows.map(y=>box(f.l/2,y,i===1?1.12:Math.min(.8,f.l-.5),1.8));K.st(1.02);g.wear=.35;hi?holedWall(g,f,0,f.l,yb,y1,hs):panel(g,f,0,f.l,yb,y1);g.wear=0;for(const h of hs){opening(K,f,h,{stone:1,d:.16,det:2});if(hi)sill(g,f,h,[L.tyndall,PALE],{over:.1,t:.13,out:.08})}
    const o={ml:i?mt:0,mr:i<2?mt:0,capL:!i,capR:i===2};K.st(1.05);sweep(g,f,0,f.l,yb-.02,PROF.belt(.24,.1),o);sweep(g,f,0,f.l,y1-.1,PROF.belt(.36,.2),o);if(hi)for(const y of rows.slice(1))sweep(g,f,0,f.l,y-1.28,PROF.flat(.1,.035),o)});
  K.st(.98);const T=P(1,1).map(p=>[p[0],y1+.24,p[1]]);g.q(T[0],T[1],T[2],T[3],UP,0,0,3,1);if(!hi)return;
  // shield under the first window, scrolled crest over the cornice
  const f=F[1],c=f.l/2;K.st(.86);wbev(g,f,c-.34,c+.34,16.98,17.36,0,.08,.03);K.st(1.04);wbev(g,f,-.05,f.l+.05,y1+.24,y1+.62,-.32,.02,.03);wbev(g,f,c-.55,c+.55,y1+.62,y1+1.05,-.3,.03,.04);wbev(g,f,c-.28,c+.28,y1+1.05,y1+1.38,-.26,.03,.05);for(const d of[-1,1])for(const[q,r]of[[.72,.2],[.95,.13]]){const p=f.p(c+d*q,y1+.66,-.14);g.tube([p,[p[0]+f.nx*.16,p[1],p[2]+f.nz*.16]],[r],10)}for(const q of[.06,f.l-.06])pinnacle(K,f,q,y1+.24,-.16,1,.12)}
// ---------- turrets
function curvedWin(K,x,z,r,a,y,ww,hh,o={}){const{g,hi}=K,n=[Math.cos(a),Math.sin(a)],e=[n[1],-n[0]],c=[x+n[0]*r,z+n[1]*r],m=ww/2+.4,w=W([c[0]-e[0]*m,c[1]-e[1]*m],[c[0]+e[0]*m,c[1]+e[1]*m]),h=box(m,y,ww,hh);if(!hi){glass(g,w,h.s0,h.s1,h.y0,h.y1,.05,{seed:K.r()});return}
  const t=o.t??.26;K.st(o.k||1.02);ring(g,w,h.s0-t,h.s1+t,h.y0-t*.6,h.y1+t,t*.98,-.1,.13,1);wbox(g,w,h.s0-t-.08,h.s1+t+.08,h.y0-.16,h.y0,-.1,.2);windowUnit(g,w,{...h,s0:h.s0-.02,s1:h.s1+.02},{type:o.cols?'grid':'sash',cols:o.cols,rows:o.cols?2:1,frame:SASH,d:-.03,det:1,r:K.r,f:.06,kind:'home'})}
function cone(K,x,z,r,y,tip,seg){const{g,hi}=K;K.dk();lathe(g,x,y,z,[[r-.1,-.32],[r+.2,-.2],[r+.34,-.1],[r+.36,.08],[r+.3,.14]],seg);g.m(L.seam,SLATE,0,1);lathe(g,x,y,z,[[r+.32,.12],[r*.86,(tip-y)*.17],[r*.42,(tip-y)*.58],[.05,tip-y]],seg);if(!hi)return;g.m(L.plain,mul3(SLATE,.8),0,1);const n=Math.round(r*6);for(let i=0;i<n;i++){const a=i/n*TAU,c=Math.cos(a),s=Math.sin(a);g.tube([[r+.33,.14],[r*.86,(tip-y)*.17],[r*.42,(tip-y)*.58],[.06,tip-y]].map(p=>[x+c*(p[0]+.01),y+p[1],z+s*(p[0]+.01)]),[.032,.03,.028,.02],3,false)}K.dk();lathe(g,x,tip-.1,z,[[.1,0],[.16,.14],[.06,.26],[.12,.46],[.03,.62],[0,1.3]],8)}
// small stone turret corbelled out of the wall
function bartizan(K,x,z,{r=1.18,y0=25.5,y1=35.5,tip=39.1,ang=[],ys=[30.2,33.4]}={}){const{g,hi}=K,seg=hi?20:8,d0=y0+2.5;K.st(1);if(hi){const p=[[.12,0]];for(let i=1;i<=6;i++){const q=.2+(r-.1)*Math.pow(i/6,.8);p.push([q-.09,(i-1)*.36+.1],[q,(i-1)*.36+.16],[q,(i-1)*.36+.34])}p.push([r+.12,2.2],[r+.14,2.38],[r,2.5]);lathe(g,x,y0,z,p,seg)}else lathe(g,x,y0,z,[[.1,0],[r,2.4]],seg);
  K.st(1.02);lathe(g,x,0,z,[[r,d0],[r,y1-.5]],seg);if(hi){K.st(1.05);lathe(g,x,y1-.7,z,[[r,0],[r+.08,.08],[r+.1,.22],[r+.02,.3],[r+.06,.4]],seg);lathe(g,x,y0+3.1,z,[[r,0],[r+.05,.03],[r+.05,.14],[r,.17]],seg)}
  for(const a of ang)for(const y of ys)curvedWin(K,x,z,r,a,y,.42,1.5,{t:.1,k:.92});cone(K,x,z,r,y1,tip,seg)}
// the round brick towers where the wings meet the front
function tower(K,x,z,r,a,R){const{g,hi}=K,seg=hi?40:14,e=35;K.st(1);lathe(g,x,0,z,[[r+.12,-3],[r+.12,Y.plinth-.12],[r,Y.plinth],[r,Y.base-.45]],seg);K.st(1.04);lathe(g,x,Y.base-.5,z,[[r,0],[r+.16,.1],[r+.22,.2],[r+.36,.22],[r+.36,.48],[r+.3,.55],[r,.62]],seg);K.br(1);lathe(g,x,0,z,[[r,Y.base+.1],[r,e]],seg);K.st(1.02);lathe(g,x,Y.belt-.05,z,[[r,0],[r+.07,0],[r+.07,.3],[r,.33]],seg);lathe(g,x,26.7,z,[[r,0],[r+.09,.05],[r+.09,.75],[r+.16,.8],[r+.16,.98],[r,1.05]],seg);
  if(hi){K.br(2,.7);for(let i=0;i<36;i++){const q=i/36*TAU;g.box(x+Math.cos(q)*(r+.1),26.95,z+Math.sin(q)*(r+.1),.05,.24,.22,-q)}}
  curvedWin(K,x,z,r,a,6.6,1.4,2.8,{t:.2});curvedWin(K,x,z,r,a,13.05,1.7,2.9,{cols:2,t:.32});for(const y of[...Y.low,...Y.up])curvedWin(K,x,z,r,a,y,1.9,1.8,{cols:2,t:.24});cone(K,x,z,r+.05,e,43.6,hi?32:12);
  // the stone gable that breaks its eave
  const n=[Math.cos(a),Math.sin(a)],u=[n[1],-n[0]],c=[x+n[0]*r,z+n[1]*r];gable(K,W([c[0]-u[0]*2,c[1]-u[1]*2],[c[0]+u[0]*2,c[1]+u[1]*2]),2,{y0:33.4,y1:43.6,ov:.2,ins:3.2},{W:2.3,y0:33.1,hs:36.6,tip:39.9,f:.12})}
// ---------- the lantern: eight-sided brick and stone drum with a steep spire
function lantern(K,cx,cz){const{g,hi}=K,t=Math.tan(Math.PI/8),oct=a=>[0,1,2,3,4,5,6,7].map(k=>{const q=k*Math.PI/4,n=[Math.cos(q),Math.sin(q)],e=[n[1],-n[0]],c=[cx+n[0]*a,cz+n[1]*a];return W([c[0]-e[0]*a*t,c[1]-e[1]*a*t],[c[0]+e[0]*a*t,c[1]+e[1]*a*t])}),M={ml:t,mr:t,capL:false,capR:false};
  for(const w of oct(3.75)){K.br(1);panel(g,w,0,w.l,38,48.4);quoins(K,w,0,1,42,48.2,.62);quoins(K,w,w.l,-1,42,48.2,.62)}
  for(const w of oct(3.75)){K.st(1);sweep(g,w,0,w.l,48.1,[[0,0],[.14,.1],[.14,.3],[.3,.34],[.3,.5]],M);if(hi)dentils(g,w,-.1,w.l+.1,48.55,{W:.26,gap:.24,h:.5,o0:.1,o1:.62});K.st(.7);sweep(g,w,0,w.l,48.6,[[.2,0],[.24,.42]],M);K.st(1.06);sweep(g,w,0,w.l,49.02,[[.24,0],[.68,.04],[.8,.12],[.8,.3],[.74,.36]],M)}
  for(const[i,w]of oct(4.5).entries()){K.br(2);panel(g,w,0,w.l,49.35,51.3);quoins(K,w,0,1,49.4,51.2,.75);quoins(K,w,w.l,-1,49.4,51.2,.75);K.st(1.05);sweep(g,w,0,w.l,51.2,PROF.belt(.4,.14),M);sweep(g,w,0,w.l,51.55,[[.05,0],[-.75,.5]],M);if(i%2===0){K.st(.96);wbev(g,w,w.l/2-.62,w.l/2+.62,49.5,51.15,0,.1,.03);if(hi){K.st(.8);wbev(g,w,w.l/2-.3,w.l/2+.3,49.9,50.75,.1,.17,.05)}}}
  const R={y0:54.1,y1:60.2,ov:.3,ins:2.6};for(const[i,w]of oct(3.75).entries()){K.br(2,.97);panel(g,w,0,w.l,51.9,53.8);quoins(K,w,0,1,52,53.6,.6);quoins(K,w,w.l,-1,52,53.6,.6);K.st(1);sweep(g,w,0,w.l,53.4,PROF.belt(.35,.16),M);K.dk();sweep(g,w,0,w.l,53.72,[[0,0],[.3,.06],[.42,.14],[.42,.34],[.3,.42]],M);
    if(i%2===0){const c=w.l/2,h=box(c,52.85,.82,1.35),f=.22,wf={...w,p:(q,y,d=0)=>w.p(q,y,d+f)};K.st(1.03);if(hi)holedWall(g,w,c-.72,c+.72,51.7,54.5,[h],f);else panel(g,w,c-.72,c+.72,51.7,54.5,f);for(const[q,n]of[[c-.72,w.nl],[c+.72,w.r]])g.q(w.p(q,51.7,0),w.p(q,51.7,f),w.p(q,54.5,f),w.p(q,54.5,-.6),n,0,0,.4,2.8);opening(K,wf,h,{stone:1,d:.14,det:1});K.st(1.05);g.t3(w.p(c-.8,54.45,f+.03),w.p(c+.8,54.45,f+.03),w.p(c,57.3,f+.03),w.n,0,0,1.6,0,.8,2.8);for(const k of[-1,1])g.q(w.p(c+k*.8,54.45,f+.03),w.p(c+k*.8,54.45,-.9),w.p(c,57.3,-1.5),w.p(c,57.3,f+.03),[w.rx*k,.4,w.rz*k],0,0,1.4,2.9);pinnacle(K,w,c,57.1,f-.05,.9,.09)}
    else{pinnacle(K,w,w.l/2,53.9,.25,2.1,.16)}}
  // spire: flared foot, steep sides, straight neck with a small crown
  const S=[[4.12,54.1],[3.35,55],[1.3,60.1],[1.12,60.6],[1.16,62.3]];for(let k=0;k<8;k++){for(let i=0;i<4;i++){const A=oct(S[i][0])[k],B=oct(S[i+1][0])[k];g.m(L.seam,SLATE,0,1);g.q(A.p(0,S[i][1]),A.p(A.l,S[i][1]),B.p(B.l,S[i+1][1]),B.p(0,S[i+1][1]),[A.nx,.3,A.nz],0,S[i][1],A.l,S[i+1][1]);if(hi){K.dk(1.3);g.tube([A.p(0,S[i][1],.02),B.p(0,S[i+1][1],.02)],[.09,.07],5,false);for(const q of[.33,.67])g.tube([A.p(A.l*q,S[i][1],.01),B.p(B.l*q,S[i+1][1],.01)],[.035],3,false)}}const T=oct(1.16)[k];K.dk(1.1);wbox(g,T,-.1,T.l+.1,62.1,62.65,-.4,.22);if(hi){wbox(g,T,T.l/2-.2,T.l/2+.2,62.65,62.95,-.1,.2);wbox(g,T,-.02,T.l+.02,60.4,60.6,0,.12)}}
  K.dk();lathe(g,cx,62.6,cz,[[1.2,0],[.5,.25],[.3,.4],[.22,.7],[.42,.85],[.46,1.1],[.3,1.35],[0,1.5]],hi?12:6)}
// ---------- the square brick block beside it
function keep(K,x0,x1,z0,z1){const{g,hi}=K,T=48.4,F=[W([x1,z1],[x1,z0]),W([x0,z1],[x1,z1]),W([x0,z0],[x0,z1]),W([x1,z0],[x0,z0])],C={ml:1,mr:1,capL:false,capR:false};
  F.forEach((w,i)=>{const c=w.l/2,river=i<2,yb=river?10:36,hs=[];if(i===0)for(const y of[...Y.low,...Y.up,34.7,37.7])for(const d of[-3.1,0,3.1])hs.push(box(c+d,y,d?.8:1.2,d?1.3:1.75));if(river)hs.push(...[-.72,.72].map(d=>({...box(c+d,42.6,1.05,2.2),k:1})));
    K.br(i?1:0);g.wear=.25;hi?holedWall(g,w,0,w.l,yb,45.6,hs):panel(g,w,0,w.l,yb,45.6);g.wear=0;for(const h of hs){opening(K,w,h,{stone:h.k,d:.22,det:h.k?2:1});if(hi&&!h.k)sill(g,w,h,[L.tyndall,STONE],{over:.1,t:.13,out:.08})}
    if(river){K.st(1.02);const a=c-1.75,b=c+1.75;if(hi){for(const[p,q]of[[a,c-1.25],[c-.195,c+.195],[c+1.25,b]])wbev(g,w,p,q,40.9,44.2,0,.16,.03);wbev(g,w,a-.2,b+.2,40.55,40.95,0,.34,.03);sweep(g,w,a-.2,b+.2,44.1,PROF.crown(.45,.36));wbev(g,w,c-1,c+1,44.6,45.3,0,.2,.05);wbev(g,w,c-.45,c+.45,45.3,46.2,0,.2,.06);for(const d of[-1.6,1.6])pinnacle(K,w,c+d,44.6,.14,1.7,.13);for(const d of[-1.2,1.2])sweep(g,w,c+d-.16,c+d+.16,39.7,[[0,0],[.12,.1],[.2,.5],[.3,.85]])}else{wbox(g,w,a,c-1.25,40.6,44.6,0,.16);wbox(g,w,c+1.25,b,40.6,44.6,0,.16);wbox(g,w,c-1,c+1,44.4,46,0,.2)}}
    course(K,w,0,w.l,38.9,.3,.1,C);K.st(1);sweep(g,w,0,w.l,45.5,[[0,0],[.16,.1],[.16,.34],[.3,.4],[.3,.5]],C);if(hi)dentils(g,w,0,w.l,45.98,{W:.26,gap:.26,h:.42,o0:.1,o1:.42});K.st(1.03);panel(g,w,0,w.l,45.9,T,.12);sweep(g,w,0,w.l,46.4,[[.1,0],[.5,.05],[.56,.12],[.56,.3],[.12,.42]],C);sweep(g,w,0,w.l,T-.3,PROF.stonecap(.36,.34),C);quoins(K,w,0,1,yb,45.4,1);quoins(K,w,w.l,-1,yb,45.4,1)});
  g.m(L.gravel,hex('#8a6a58'),0,1);flatPoly(g,[[x0,z0],[x1,z0],[x1,z1],[x0,z1]],T-.5);
  // tall pinnacled bartizan at the river corner, a small one opposite
  const bz=(x,z,y0,y1,k)=>{const seg=hi?16:8,r=1.05*k;K.st(1.03);lathe(g,x,y0,z,[[.15,0],[.5*r,.5],[.5*r,.62],[.8*r,1],[.8*r,1.12],[r,1.6],[r+.12,1.7],[r+.12,1.95],[r,2.05],[r,y1-y0-.5],[r+.16,y1-y0-.36],[r+.2,y1-y0-.05],[r,y1-y0]],seg);lathe(g,x,y1,z,[[r*.72,0],[r*.7,1.2*k],[r*.9,1.3*k],[r*.9,1.5*k],[r*.45,1.9*k],[r*.3,2.6*k],[r*.55,2.8*k],[r*.5,3.3*k],[r*.2,3.7*k],[0,4.3*k]],seg);if(hi)for(let i=0;i<8;i++){const a=i*TAU/8;g.box(x+Math.cos(a)*r*.98,y1,z+Math.sin(a)*r*.98,.2,.5,.2,-a)}for(const a of[0,Math.PI/2,Math.PI/4])curvedWin(K,x,z,r,a,y0+4.4,.4,1.7,{t:.1})};
  bz(x1-.1,z1-.1,38.6,49.3,1);bz(x1-.05,z0+.05,43.6,49,.62)}
// ---------- centre of the front: tall carved gable over the great oriel
function centre(K,w,s,R){const{g,hi}=K,a=s-1.85,b=s+1.85,f=.32,wf={...w,p:(q,y,d=0)=>w.p(q,y,d+f)},hs=[];for(const y of[32.4,35.75])for(const d of[-.62,.62])hs.push(box(s+d,y,1,1.85));hs.push(box(s-.62,29.45,1,1.5),box(s+.62,29.45,1,1.5));K.st(1.02);g.wear=.25;hi?holedWall(g,w,a,b,27.6,37.7,hs,f):panel(g,w,a,b,27.6,37.7,f);g.wear=0;for(const h of hs)opening(K,wf,h,{stone:1,d:.24});
  K.st(.96);for(const[q,n]of[[a,w.nl],[b,w.r]])g.q(w.p(q,27.6,0),w.p(q,27.6,f),w.p(q,37.7,f),w.p(q,37.7,recess(R,37.7)-.3),n,0,0,1,10);K.st(1.05);
  if(hi){for(const y of[31.05,34.4]){sweep(g,wf,a,b,y-.32,PROF.belt(.3,.14));K.st(.86);wbev(g,wf,s-1.3,s+1.3,y-.86,y-.42,0,.05,.02);for(let i=0;i<7;i++){const p=wf.p(s-1.1+i*.367,y-.64,.05);g.tube([p,[p[0]+w.nx*.06,p[1],p[2]+w.nz*.06]],[.11],8)}K.st(1.05)}for(const q of[a+.02,s-.09,b-.2])for(const y of[32.4,35.75])wbev(g,wf,q,q+.18,y-1.1,y+1.1,0,.13,.03);for(const h of hs)sill(g,wf,h,[L.tyndall,PALE],{over:.06,t:.12,out:.1});for(const d of[-1.72,1.72])sweep(g,wf,s+d-.2,s+d+.2,30.1,[[0,0],[.15,.08],[.24,.5],[.42,.62]])}
  sweep(g,wf,a-.05,b+.05,37.45,PROF.crown(.55,.34));
  // scrolled head: outline cut from one slab
  const o=[[-1.7,0],[-1.68,.5],[-1.3,.85],[-1.12,1.4],[-1.05,2],[-.98,2.35],[-.9,2.4],[-.8,2.9],[-.5,3.3],[0,3.45]],P=[...o,...o.slice(0,-1).reverse().map(p=>[-p[0],p[1]])],y0=38,bk=recess(R,40.5)-.2;K.st(1.03);for(let i=0;i<P.length-1;i++){const p=P[i],q=P[i+1];g.t3(w.p(s,y0,f),w.p(s+p[0],y0+p[1],f),w.p(s+q[0],y0+q[1],f),w.n,0,0,p[0],p[1],q[0],q[1]);const nx=q[1]-p[1],ny=-(q[0]-p[0]);g.q(w.p(s+p[0],y0+p[1],f),w.p(s+q[0],y0+q[1],f),w.p(s+q[0],y0+q[1],bk),w.p(s+p[0],y0+p[1],bk),[-w.rx*nx,-ny,-w.rz*nx].map((v,k)=>k===1?Math.abs(v)+.01:v),0,0,.6,3)}
  const c=w.p(s,y0,f-.1);if(hi){K.st(.88);wbev(g,wf,s-.42,s+.42,y0+.45,y0+1.45,0,.12,.05);wbev(g,wf,s-.6,s+.6,y0+1.75,y0+1.95,0,.1,.03);K.st(1.05);sweep(g,wf,s-1.02,s+1.02,y0+2.28,PROF.belt(.22,.14));for(const d of[-1,1]){pinnacle(K,w,s+d*1.62,y0,f-.2,1.9,.17);const p=wf.p(s+d*.72,y0+.95,0);g.tube([p,[p[0]+w.nx*.1,p[1],p[2]+w.nz*.1]],[.26],12)}}
  K.st(1.05);lathe(g,c[0],y0+3.35,c[2],[[.34,0],[.4,.12],[.2,.22],[.36,.5],[.3,.8],[.1,.95],[.05,1.3],[0,1.6]],hi?12:5)}
// ---------- entrance pavilion, canopy, urns, flagpoles
function entrance(K){const{g,hi,r}=K,w=W([-25.95,-12.2],[-26.15,9.5]),c=w.l/2,a=c-7.5,b=c+7.5,T=9.7,F=.55,wc={...w,p:(q,y,d=0)=>w.p(q,y,d+F)};
  const ends=[[W([-19,-12.2],[-25.95,-12.2]),7],[W([-26.15,9.5],[-19,9.5]),7.2]];
  const cross=(f,s,y=6.3,ww=2.1,hh=2.8)=>{const h=box(s,y,ww,hh);if(!hi)return opening(K,f,h,{kind:'work'});opening(K,f,h,{stone:1,d:.3,type:'grid',cols:4,rows:5,frame:BRONZE,kind:'work',f:.05});K.st(1.04);wbev(g,f,s-.1,s+.1,h.y0,h.y1,-.26,-.02,.03);wbev(g,f,h.s0,h.s1,y+.42,y+.6,-.26,-.03,.03);head(g,f,h,'stone',[L.tyndall,PALE],{t:.22,over:.24,out:.06});sill(g,f,h,[L.tyndall,PALE],{over:.28,t:.2,out:.16});K.st(.84);wbev(g,f,s-.36,s+.36,8.05,8.75,0,.06,.03)};
  const plinth=(f,s0,s1,o={})=>{g.m(L.stone_rough,mul3(STONE,.86),0,1);sweep(g,f,s0,s1,0,[[.13,-3],[.13,1],[.02,1.12]],{ml:o.ml||0,mr:o.mr||0})};
  const side=(f,s0,s1,s,o)=>{K.st(1);g.wear=.35;hi?holedWall(g,f,s0,s1,-3,T,[box(s,6.3,2.1,2.8)]):panel(g,f,s0,s1,-3,T);g.wear=0;cross(f,s);plinth(f,s0,s1,o);course(K,f,s0,s1,8.95,.26,.16,o,'belt',1.05);course(K,f,s0,s1,T-.28,.32,.12,o,'stonecap',1.05)};
  side(w,0,a,a/2+.1,{ml:1});side(w,b,w.l,(b+w.l)/2-.1,{mr:1});for(const[i,[f]]of ends.entries())side(f,0,f.l,i?3.4:f.l-3.4,i?{ml:1}:{mr:1});
  // centre: three wide doorways under two arched windows and a triple light
  const D=[[c-6.4,c-2.95],[c-1.9,c+1.9],[c+2.95,c+6.4]].map(([s0,s1])=>({s0,s1,y0:0,y1:3.95})),A=[-4.7,4.7].map(d=>box(c+d,6.95,2.3,3.3,1.15)),t3=[-1.25,0,1.25].map(d=>box(c+d,6.8,1,2.2)),T2=10.5;K.st(1.02);g.wear=.35;hi?holedWall(g,w,a,b,0,T2,[...D,...A,...t3],F):panel(g,w,a,b,0,T2,F);g.wear=0;for(const[q,n]of[[a,w.nl],[b,w.r]])g.q(w.p(q,-1,-3),w.p(q,-1,F),w.p(q,T2,F),w.p(q,T2,-3),n,0,0,3.5,T2);
  K.st(1);panel(g,w,a,b,-3,0,F);for(const h of A){opening(K,wc,h,{stone:1,d:.34,type:'grid',cols:3,rows:3,kind:'work',f:.08});if(hi){head(g,wc,h,'arch',[L.tyndall,PALE],{t:.34,out:.1});sill(g,wc,h,[L.tyndall,PALE],{over:.25,t:.2,out:.16})}}for(const h of t3)opening(K,wc,h,{stone:1,d:.3,type:'grid',cols:2,rows:4,frame:BRONZE,kind:'work',f:.05});
  if(hi){K.st(1.05);head(g,wc,{s0:c-1.75,s1:c+1.75,y1:7.9,rise:0},'stone',[L.tyndall,PALE],{t:.24,out:.09});sill(g,wc,{s0:c-1.75,s1:c+1.75,y0:5.7},[L.tyndall,PALE],{over:.15,t:.2,out:.14});for(const h of D){K.st(.95);reveal(g,wc,h,1.7,false);g.m(L.pavers,hex('#8f8a80'),0,.3);g.q(wc.p(h.s0,.02,0),wc.p(h.s1,.02,0),wc.p(h.s1,.02,-1.7),wc.p(h.s0,.02,-1.7),UP,0,0,3.6,1.7);doorSet(g,wc,h.s0,h.s1,0,3.95,{o:-1.6,leaves:4,frame:BRONZE,head:2.5,lit:.8,r,room:'work'});for(const q of[.3,.7])downlight(g,wc,h.s0+(h.s1-h.s0)*q,3.94,-.85)}
    letters(g,wc,c,8.42,.46,'DELTA BESSBOROUGH',{font:'serif',o:.06,depth:.1,col:hex('#241f1b'),width:7.4});K.ir();for(const d of[-3,3]){wbox(g,wc,c+d-.13,c+d+.13,8.7,9.7,.05,.4)}}
  const X={ml:1,mr:1};course(K,wc,a,b,9.15,.3,.2,X,'belt',1.06);course(K,wc,a,b,T2-.24,.34,.14,X,'stonecap',1.06);g.m(L.membrane,[.16,.15,.14],0,1);flatPoly(g,[[-26.4,-12.1],[-19.4,-12.1],[-19.6,9.4],[-26.5,9.4]],T-.5);K.st(.95);wbox(g,w,a,b,T-.6,T2,-.1,F,8+4+2);panel(g,{...w,n:w.n.map(v=>-v)},a,b,T-.6,T2,0);
  if(hi){// carved panels, coat of arms, two seated beasts
    K.st(.84);for(const d of[-4.7,4.7])wbev(g,wc,c+d-.75,c+d+.75,9.55,10.1,0,.07,.03);K.st(.98);wbev(g,wc,c-1.05,c+1.05,9.5,10.9,-.3,.1,.05);wbev(g,wc,c-.8,c+.8,10.9,11.55,-.28,.08,.08);wbev(g,wc,c-.42,c+.42,11.55,12.1,-.25,.06,.1);K.st(.82);wbev(g,wc,c-.42,c+.42,9.85,10.95,.1,.24,.08);for(const d of[-1,1])for(const[q,y,R2]of[[.72,10.2,.22],[.62,10.75,.17],[.3,11.3,.17]]){const p=wc.p(c+d*q,y,.08);g.tube([p,[p[0]+w.nx*.13,p[1],p[2]+w.nz*.13]],[R2],10)}
    for(const s of[a+.55,b-.55]){const p=wc.p(s,T2+.1,-.3);K.st(.95);g.bbox(p[0],T2+.08,p[2],.75,.3,.95,.04,w.yaw);lathe(g,p[0],T2+.38,p[2],[[.34,0],[.38,.25],[.3,.7],[.2,1],[.13,1.1]],10);const h=wc.p(s,0,-.18);lathe(g,h[0],T2+1.32,h[2],[[0,0],[.2,.08],[.25,.24],[.2,.42],[.08,.52],[0,.54]],9);const m=wc.p(s,T2+1.5,.02);g.bbox(m[0],m[1]-.02,m[2],.2,.18,.24,.05,w.yaw);for(const d of[-.17,.17]){const q=wc.p(s+d,T2+.38,.05);g.tube([[q[0],q[1],q[2]],[q[0],q[1]+.75,q[2]]],[.09,.08],6);const e=wc.p(s+d*.8,T2+1.8,-.2);g.tube([e,[e[0],e[1]+.16,e[2]]],[.05,.01],5)}}}
  // flat iron canopy: X fret round the edge, boarded soffit with lamps, four rods
  const O=F+3.4,y=4.12,h=.56,s0=c-7.5,s1=c+7.5;K.dk(.8);wbox(g,w,s0,s1,y,y+h,F,O,15);g.m(L.wood,hex('#a5703f'),.03,0);wbox(g,w,s0+.08,s1-.08,y-.01,y,F,O-.08,16);K.dk(1.3);
  if(hi){const fr=[[W2(w,s0,s1,O),s1-s0],[W2s(w,s1,O,F),O-F],[W2s(w,s0,F,O),O-F]];for(const[f,l]of fr){const n=Math.round(l/.5),q=l/n;g.m(L.plain,[.055,.06,.062],0,.6);wbev(g,f,0,l,y-.03,y+.06,0,.05,.012);wbev(g,f,-.05,l+.05,y+h-.07,y+h+.06,0,.08,.015);for(let i=0;i<n;i++){const u=i*q;for(const k of[0,1]){const P=(t,e)=>f.p(u+q*t,y+.06+(h-.13)*(k?1-t:t)+e,.03);g.q(P(0,-.025),P(1,-.025),P(1,.025),P(0,.025),f.n,0,0,.5,.05)}wbox(g,f,u-.02,u+.02,y+.05,y+h-.06,0,.045,7)}}
    for(let i=0;i<7;i++)for(const o of[1.1,2.4])downlight(g,w,s0+1.05+i*(s1-s0-2.1)/6,y-.01,F+o);K.ir();for(const d of[-6.6,-2.6,2.6,6.6]){g.tube([w.p(c+d,7.55,F),w.p(c+d*1.02,y+h,O-.35)],[.035],6);const p=w.p(c+d,7.55,F);g.tube([p,w.p(c+d,7.55,F+.12)],[.14],8)}}
  // urns beside the middle door, flagpoles on the roof
  if(hi)for(const d of[-2.42,2.42]){const p=w.p(c+d,0,F+.62);K.ir();g.box(p[0],0,p[2],.66,.12,.66,w.yaw);g.bbox(p[0],.12,p[2],.52,.62,.52,.03,w.yaw);lathe(g,p[0],.74,p[2],[[.3,0],[.3,.06],[.12,.16],[.1,.28],[.2,.38],[.33,.6],[.36,.8],[.46,.92],[.47,.98],[.4,.98],[.32,.9]],16);g.m(L.mulch??L.plain,[.03,.05,.016],0,1);lathe(g,p[0],1.62,p[2],[[.4,0],[.36,.22],[.2,.36],[0,.42]],8)}
  g.m(L.plain,[.82,.82,.8],0,.2);for(const[d,k]of[[-4.9,0],[0,1],[4.9,2]]){const p=w.p(c+d,T-.5,-1.3);g.tube([p,[p[0],19.4,p[2]]],[.075,.04],hi?8:4);if(hi){lathe(g,p[0],19.35,p[2],[[0,0],[.1,.08],[.1,.16],[0,.24]],8);
    const col=[[[.02,.2,.05],[.75,.5,.02]],[[.6,.012,.016],[.8,.8,.8],[.6,.012,.016]],[[.02,.05,.28],[.8,.8,.8]]][k],n=col.length*4;for(let i=0;i<n;i++){g.m(L.plain,col[i>>2],0,.2);const q=j=>{const u=j/n;return[p[0]+w.rx*(.06+u*.62)+w.nx*Math.sin(u*13)*.13,0,p[2]+w.rz*(.06+u*.62)+w.nz*Math.sin(u*13)*.13,19-u*.55]},A=q(i),B=q(i+1),lo=j=>j[3]-1.55-(j[3]-19)*-.35;for(const s of[1,-1])g.q([A[0],lo(A),A[2]],[B[0],lo(B),B[2]],[B[0],B[3],B[2]],[A[0],A[3],A[2]],[w.nx*s,0,w.nz*s],0,0,.2,1.5)}g.m(L.plain,[.82,.82,.8],0,.2)}}}
const W2=(w,s0,s1,o)=>{const a=w.p(s0,0,o),b=w.p(s1,0,o);return W([a[0],a[2]],[b[0],b[2]])},W2s=(w,s,o0,o1)=>{const a=w.p(s,0,o0),b=w.p(s,0,o1);return W([a[0],a[2]],[b[0],b[2]])};
// ---------- concrete lift shaft on the end of a wing
function shaft(K,w,tan){const{g,hi}=K,c=w.l/2+.4,a=c-3.9,b=c+3.9,o=2.3,T=36.2,m=c+.6;g.gy=-1;const f=hex('#b9b3a4');g.m(L.concrete,f,0,1);g.wear=.5;wbox(g,w,a,m-1.35,-3,T,0,o,15);wbox(g,w,m+1.35,b,-3,T,0,o,15);g.wear=0;g.m(L.concrete,mul3(f,.8),0,1);wbox(g,w,m-1.35,m+1.35,T-.35,T,0,o-.3,9);
  g.m(L.ribbed,hex('#40332b'),0,.4);panel(g,w,m-1.35,m+1.35,tan?8:-3,T-.3,o-.35);if(tan){g.m(L.ribbed,hex('#9a7f5a'),0,.4);panel(g,w,m-1.35,m+1.35,-3,8,o-.35)}
  if(hi){g.m(L.plain,tan?[.03,.025,.02]:[.045,.034,.028],0,.3);const n=11;for(let i=1;i<n;i++){const s=m-1.35+2.7*i/n;g.m(L.plain,mul3(hex('#40332b'),1.1),0,.2);wbox(g,w,s-.035,s+.035,tan?8:-3,T-.3,o-.35,o-.27,7);if(tan){g.m(L.plain,mul3(hex('#9a7f5a'),.9),0,.2);wbox(g,w,s-.035,s+.035,-3,8,o-.35,o-.27,7)}}g.m(L.plain,mul3(f,.42),0,0);for(let y=1.6;y<T-1;y+=3.45)for(const[p,q]of[[a,m-1.35],[m+1.35,b]])wbox(g,w,p,q,y,y+.035,o,o+.004,1);
    if(!tan){g.m(L.ribbed,hex('#2c2621'),0,.6);wbox(g,w,m-2.1,m+1.8,-3,2.9,o,o+2.2);g.m(L.plain,[.03,.026,.024],0,.8);wbev(g,w,m-2.2,m+1.9,2.9,3.05,o-.1,o+2.35,.02);wbox(g,w,m-2.1,m+1.8,.35,2.3,o+2.2,o+2.24,1)}}g.gy=0}
// ---------- the low brick ranges and terrace on the garden side
function garden(K){const{g,hi,r}=K,gb=()=>{g.m(L.brick_buff,BRICK_R,0,1);return g},T=10.7,G=RIVER,C={ml:1,mr:1};g.gy=G;
  const low=(w,cols,T,o={})=>{const hs=[],bl=[];for(const[s,t]of cols){if(t.includes('w'))hs.push({...box(s,6.65,t.includes('W')?3:1.9,3.1,t.includes('W')?.7:.95),k:'w',W:t.includes('W')});if(t.includes('a'))hs.push({...box(s,.55,3.5,4.2,1.45),k:'a'});if(t.includes('d'))hs.push({...box(s,.1,2.2,3.3),k:'d'});if(t.includes('b'))bl.push(s)}
    gb();g.wear=.35;hi?holedWall(g,w,0,w.l,G-1.6,T,hs):panel(g,w,0,w.l,G-1.6,T);g.wear=0;for(const h of hs){if(h.k==='d'){if(!hi)continue;gb();reveal(g,w,h,.35,false);g.m(L.garage,hex('#a49c90'),0,.3);g.q(w.p(h.s0,h.y0,-.3),w.p(h.s1,h.y0,-.3),w.p(h.s1,h.y1,-.3),w.p(h.s0,h.y1,-.3),w.n,0,0,1,1);continue}
      if(hi){gb();reveal(g,w,h,h.k==='a'?.7:.3)}hi?windowUnit(g,w,h,{type:'grid',cols:h.k==='a'||h.W?4:2,rows:h.k==='a'?2:3,frame:SASH,d:h.k==='a'?.65:.28,r,f:.09,kind:h.k==='a'?'eat':'work'}):glass(g,w,h.s0,h.s1,h.y0,h.y1,.03,{seed:r(),kind:'work'});if(hi){head(g,w,h,'arch',h.k==='a'?[L.brick_buff,mul3(BRICK_R,.82)]:[L.brick_buff,mul3(BRICK_R,.85)],{t:.36,out:.05});if(h.k==='w')sill(g,w,h,[L.tyndall,PALE],{over:.25,t:.22,out:.2})}}
    if(hi)for(const s of bl){const h=box(s,6.7,2.1,3.6,1.05);gb();g.m(L.brick_buff,mul3(BRICK_R,.88),0,1);head(g,w,h,'arch',[L.brick_buff,mul3(BRICK_R,1.1)],{t:.3,out:.09});for(const q of[h.s0-.3,h.s1])wbox(g,w,q,q+.3,h.y0,h.y1-1.05,0,.09);sill(g,w,h,[L.tyndall,PALE],{over:.35,t:.24,out:.22});K.st(.95);wbev(g,w,s-.32,s+.32,6.9,7.7,0,.1,.05)}
    course(K,w,0,w.l,3.6,.22,.09,o);course(K,w,0,w.l,9.05,.26,.12,o,'belt');course(K,w,0,w.l,T-.3,.36,.16,o,'stonecap',1.05)};
  const piers=(w,L0,T)=>{for(const s of L0){gb();g.m(L.brick_buff,mul3(BRICK_R,1.04),0,1);wbox(g,w,s-.42,s+.42,G-1.6,T-.3,0,.22,hi?15:7);if(!hi)continue;K.st(1);for(const y of[8.2,3.9])wbev(g,w,s-.24,s+.24,y,y+.6,.22,.32,.03);wbev(g,w,s-.5,s+.5,T-.3,T+.14,-.3,.3,.04)}};
  const w2=W([20.8,28],[20.8,-30.2]),Z=z=>28-z;low(w2,[[3.5,'b'],[10.6,'wd'],[17.2,'wd'],[30,'wa'],[36.2,'wa'],[43,'Wwa'],[49.6,'wa'],[55.3,'ba']].map(([s,t])=>[s,t]),T,C);piers(w2,[.5,7,14,19.4,27,33.1,39.5,46.4,52.6,57.7],T);
  low(W([10.8,28],[20.8,28]),[[6,'b']],T,{mr:1});low(W([20.8,-30.2],[13,-30.2]),[[2.6,'b']],T,{ml:1});
  // projecting bay with the big archway
  const p=[W([26.1,8.3],[26.1,1.8]),W([20.8,8.3],[26.1,8.3]),W([26.1,1.8],[20.8,1.8])];low(p[0],[[3.25,'ba']],11.5,C);low(p[1],[],11.5,{mr:1});low(p[2],[],11.5,{ml:1});piers(p[0],[.45,6.05],11.5);
  const red=hex('#94705d');g.m(L.gravel,red,0,1);flatPoly(g,[[9.7,-30],[20.7,-30.1],[20.7,27.9],[9.7,27.9]],T-.75);flatPoly(g,[[20.5,1.9],[26,1.9],[26,8.2],[20.5,8.2]],10.8);
  // upper range behind, a strip of small windows under a stone cornice
  const w1=W([9.7,27.2],[9.7,-26]),T1=14.9,hs=[];for(let i=0;i<13;i++){const s=2.6+i*4;hs.push(box(s-.62,12.5,.95,1.5),box(s+.62,12.5,.95,1.5))}gb();g.gy=T-.7;hi?holedWall(g,w1,0,w1.l,T-1,T1,hs):panel(g,w1,0,w1.l,T-1,T1);for(const h of hs){opening(K,w1,h,{det:1});if(hi)sill(g,w1,h,[L.tyndall,PALE],{over:.08,t:.12,out:.08})}course(K,w1,0,w1.l,T1-1.25,.24,.1);course(K,w1,0,w1.l,T1-.32,.4,.24,{},'stonecap',1.05);g.gy=G;g.m(L.gravel,mul3(red,.95),0,1);flatPoly(g,[[-1,-26],[9.6,-26],[9.6,27.2],[-1,27.2]],T1-.5);
  // green-framed glass roof over the garden court
  const sk=(z0,z1,x0,x1,y0,y1)=>{const n=hi?12:1,N=[y0-y1,x1-x0,0];for(let i=0;i<n;i++){const a=z1-(z1-z0)*i/n,b=z1-(z1-z0)*(i+1)/n;g.m(L.glass,[.8,1,.95],.25,.65);g.seed=Geo.room('eat',r());g.q([x1,y1,a],[x1,y1,b],[x0,y0,b],[x0,y0,a],N,0,0,1,1);g.seed=0}g.m(L.plain,hex('#5f8f7c'),0,.6);if(hi){for(let i=0;i<=n;i++){const z=z1-(z1-z0)*i/n;g.tube([[x0,y0+.03,z],[x1,y1+.03,z]],[.06],4)}for(const t of[0,.33,.66,1])g.tube([[x0+(x1-x0)*t,y0+(y1-y0)*t+.03,z0],[x0+(x1-x0)*t,y0+(y1-y0)*t+.03,z1]],[.06],4)}for(const[z,s]of[[z0,-1],[z1,1]]){g.t3([x1,y1,z],[x0,y1,z],[x0,y0,z],[0,0,s],0,0,3,0,3,2)}g.m(L.plain,hex('#4d7565'),0,1);g.box((x0+x1)/2,T-.8,(z0+z1)/2,x1-x0+.2,y1-T+.8,z1-z0+.2)};sk(-20.5,-9,10.6,18.6,13.2,11.2);
  if(!hi)return;g.m(L.plain,[.42,.43,.43],0,1);for(const[x,z]of[[12.5,-3],[14.2,14],[17,20],[12,-26]])g.bbox(x,T-.75,z,2.1,1.1,1.5,.04,.05);
  // terrace: low stone-capped wall, piers with globe lamps, steps to the garden
  const X=25.6,y=G+.32,w=W([X,1.6],[X,-26]);g.m(L.concrete,hex('#aaa396'),0,1);g.box((20.8+X)/2,G-1.4,(1.6-26)/2,X-20.8,1.72,27.6);const gap=[2.2,5.4];for(const[a,b]of[[0,gap[0]],[gap[1],w.l]]){gb();wbox(g,w,a,b,G-1.6,y+.1,0,.3,15);balustrade(g,w,a,b,y+.1,.85,[L.tyndall,PALE],{pier:4.2,out:.28,th:.3,pitch:.34})}
  for(const s of[0,gap[0],gap[1],11,17,23,w.l]){const p=w.p(s,0,.14);gb();g.bbox(p[0],G-1.6,p[2],.7,2.95,.7,.02);K.st(1.05);g.bbox(p[0],G+1.35,p[2],.86,.16,.86,.04);K.ir();lathe(g,p[0],G+1.51,p[2],[[.13,0],[.06,.12],[.045,.2],[.045,.95],[.1,1],[.12,1.06]],8);g.m(L.plain,[1,.9,.7],.3,0);lathe(g,p[0],G+2.55,p[2],[[.1,0],[.2,.1],[.24,.24],[.18,.4],[0,.48]],10)}
  g.m(L.concrete,hex('#b2ab9d'),0,1);for(let i=0;i<4;i++)wbox(g,w,gap[0]+.35,gap[1]-.35,G-1.6,y-.17*(i+1),.0+i*.34,.34+i*.34,15);g.gy=0}
// ---------- low brick wall with stone-capped posts along each wing
function streetWall(K,w,s0,s1,o,turn){const{g,hi}=K;const run=(f,a,b)=>{g.m(L.brick_buff,mul3(BRICK_R,1.02),0,1);wbox(g,f,a,b,-1.4,.58,-.17,.17,15);const back=W([f.p(b,0,-.17)[0],f.p(b,0,-.17)[2]],[f.p(a,0,-.17)[0],f.p(a,0,-.17)[2]]);panel(g,back,0,back.l,-1.4,.58);K.st(.96);wbev(g,f,a,b,.58,.68,-.22,.22,.02);const n=Math.max(1,Math.round((b-a)/3));for(let i=0;i<=n;i++){const p=f.p(a+(b-a)*i/n,0,0);g.m(L.brick_buff,BRICK_R,0,1);g.box(p[0],-1.4,p[2],.48,2.24,.48,f.yaw);K.st(1);g.bbox(p[0],.84,p[2],.62,.14,.62,.03,f.yaw)}};if(!hi)return;const f=W2(w,s0,s1,o);run(f,0,f.l);const q=turn>0?W2s(w,s1,o,.2):W2s(w,s0,.2,o);run(q,0,q.l);
  g.m(L.mulch??L.gravel,[.07,.05,.035],0,1);g.q(w.p(s0,.03,0),w.p(s1,.03,0),w.p(s1,.03,o),w.p(s0,.03,o),UP,0,0,s1-s0,o)}
function wing(K,A,B,out0,riv0,north){const w=north?W(A,out0):W(out0,A),e=north?W(B,A):W(A,B),v=north?W(riv0,B):W(B,riv0),FL=s=>north?s:w.l-s,FR=s=>north?v.l-s:s,{g,hi}=K,R=slope(),Re=slope({ins:6.8});
  // street side: c = distance from the far end
  const C=[2.5,6.3,10.1,13.9,17.7,21.5,25.2],m=north?{ml:1,ql:1}:{mr:1,qr:1};
  tall(K,w,0,w.l,{...m,base:C.map((c,i)=>[FL(c),i===0||i===6?'rect':'arch',2.5]),cols:C.map((c,i)=>[FL(c),i===1||i===5?'oa':i===3?'':'',i===0||i===6?1.5:2.3]),tone:0});
  for(const c of[C[1],C[5]])oriel(K,w,FL(c));const G=[C[1],C[3],C[5]].map(FL),gp=G.map(s=>[s-1.3,s+1.3]),lo=north?[-0,w.l+6]:[-6,w.l];roofSide(K,w,north?0:-6,north?w.l+6:w.l,R,north?6.8:0,north?0:6.8,gp);for(const s of G)gable(K,w,s,R);
  for(const i of[0,2,4,6])dormer(K,w,FL(C[i]),33.9,R);for(const c of[4.6,8.2,12,15.8,19.6,23.4])dormer(K,w,FL(c),37.5,R,1.35,1.25);
  // far end: one column each side of the lift shaft
  tall(K,e,0,e.l,{ml:1,mr:1,ql:1,qr:1,gy:-.9,base:[[2.4,'rect'],[e.l-2.2,'rect']],cols:[[2.4,'',1.4],[e.l-2.2,'',1.4]],tone:1});roofSide(K,e,0,e.l,Re,5.8,5.8,[[e.l/2-1.3,e.l/2+1.3]]);gable(K,e,e.l/2,Re,{tip:40.4});for(const s of[4.6,e.l-4.6])dormer(K,e,s,33.9,Re);for(const s of[6.6,e.l-6.6])dormer(K,e,s,37.5,Re,1.35,1.25);shaft(K,e,!north);
  // garden side
  const Q=(north?[2.6,6.5,10.4,14.3,18.2,22.1,26,29.9]:[2.6,6.5,10.4,14.3,18.2,22.1]),mr=north?{mr:1,qr:1}:{ml:1,ql:1};tall(K,v,0,v.l,{...mr,gy:RIVER,base:Q.slice(0,2).map((c,i)=>[FR(c),i?'arch':'rect']),cols:Q.map((c,i)=>[FR(c),i%3===1?'p':'',2]),tone:2});
  const H=[Q[1],Q[4]].map(FR);roofSide(K,v,north?-6:0,north?v.l:v.l+6,R,north?0:6.8,north?6.8:0,H.map(s=>[s-1.3,s+1.3]));for(const s of H)gable(K,v,s,R);Q.forEach((c,i)=>{if(i!==1&&i!==4)dormer(K,v,FR(c),33.9,R);if(i<Q.length-1)dormer(K,v,FR(c+1.95+(i?0:.4)),37.5,R,1.35,1.25)});
  const a0=Math.atan2(w.nz+e.nz,w.nx+e.nx),a1=Math.atan2(v.nz+e.nz,v.nx+e.nx);bartizan(K,A[0]-(w.nx+e.nx)*.25,A[1]-(w.nz+e.nz)*.25,{ang:[a0-.75,a0+.75]});bartizan(K,B[0]-(v.nx+e.nx)*.25,B[1]-(v.nz+e.nz)*.25,{ang:[a1-.75,a1+.75]});
  const top=[w.p(north?6.8:-6,0,-5.8),w.p(north?w.l+6:w.l-6.8,0,-5.8),v.p(north?-6:6.8,0,-5.8),v.p(north?v.l-6.8:v.l+6,0,-5.8)].map(p=>[p[0],p[2]]);g.m(L.gravel,hex('#8d6452'),0,1);flatPoly(g,north?[top[0],top[1],top[2],top[3]]:[top[0],top[1],top[2],top[3]],Y.ridge-(north?.03:.06));
  for(const s of[5.8,e.l-5.8]){const p=e.p(s,Y.ridge,-6.8);finial(K,p[0],p[1],p[2])}
  if(north){streetWall(K,w,.4,26.4,2.7,-1)}else streetWall(K,w,w.l-26.4,w.l-.4,2.7,1);return{w,e,v}}
export function buildBessborough(hi=true){const K=new Kit(hi),{g}=K;
  // front block
  const fN=[-19.3,-28.3],fS=[-19.8,27.6],w=W(fN,fS),R=slope(),cS=28.2,t0=21.1,t1=35.1;
  tall(K,w,0,t0,{ml:1,ql:1,base:[[3.3,'rect'],[6.9,'arch',2],[10.6,'arch',2],[14.2,'arch',2]],cols:[[3.4,'',1.7],[6.95],[11.15,'oa'],[15.2],[19,'',1.5]]});
  tall(K,w,t1,w.l,{mr:1,qr:1,base:[[39.4,'door'],[41.6,'arch',2],[45.3,'arch',2],[49,'arch',2],[52.7,'rect']],cols:[[37.2,'',1.5],[41.1],[45.3,'oa'],[49.4],[53,'',1.7]]});
  tall(K,w,t0,t1,{noBase:1,eave:33.6,cols:[[cS-4.4,'p',2.2],[cS+4.2,'p',2.2]]});for(const s of[t0,t1]){quoins(K,w,s,1,10.7,25.8,.75);quoins(K,w,s,-1,10.7,25.8,.75);const p=w.p(s,0,.35);bartizan(K,p[0],p[2],{r:1.2,ang:[Math.PI-.75,Math.PI+.75]})}
  for(const s of[11.15,45.3])oriel(K,w,s,{WW:3.8,fw:1.8});oriel(K,w,cS,{WW:4.7,fw:2.1,out:1.45,y1:27.7});
  const GL=[7,11.15,15.2],GR=[41.1,45.3,49.4],gp=a=>a.map(s=>[s-1.3,s+1.3]);roofSide(K,w,0,w.l,R,6.8,6.8,[...gp(GL),[t0-1,t1+1],...gp(GR)]);for(const s of[...GL,...GR])gable(K,w,s,R);
  for(const s of[3.2,19,37.3,53])dormer(K,w,s,33.9,R);for(const s of[5,9.1,13.2,17.3,39.2,43.2,47.4,51.4])dormer(K,w,s,37.5,R,1.35,1.25);
  // high roof over the centre
  const H=slope({y0:34,y1:49.6,ins:8.2,ov:.42}),hw=W([w.p(t0,0,0)[0],w.p(t0,0,0)[2]],[w.p(t1,0,0)[0],w.p(t1,0,0)[2]]);roofSide(K,hw,0,hw.l,H,4.5,4.5,[[-1,1.1],[cS-t0-1.85,cS-t0+1.85],[hw.l-1.1,hw.l+1]]);
  const hb=W([-2,7.2],[-2,-7.2]),HS=slope({y0:34,y1:49.6,ins:4.5,ov:.42}),sN=W([-2,-7.2],[-19.4,-7.2]),sS=W([-19.6,6.8],[-2,6.8]);roofSide(K,sN,0,sN.l,HS,5,8.2);roofSide(K,sS,0,sS.l,HS,8.2,5);roofSide(K,hb,0,hb.l,slope({y0:34,y1:49.6,ins:5}),4.5,4.5);
  centre(K,w,cS,H);for(const d of[-4,4])dormer(K,w,cS+d,34.5,H);for(const d of[-2.9,2.9])dormer(K,w,cS+d,38.2,H,1.35,1.25);
  {const p=[[-11.5,-2.7],[-7,-2.7],[-7,2.3],[-11.5,2.3]];K.dk(1.2);flatPoly(g,p,49.65);for(const[x,z]of[[-11.4,-2.7],[-11.5,2.3]])finial(K,x,49.6,z,1.1)}
  // returns, back of the front block, river bay
  tall(K,W([-12.9,-28.35],fN),0,6.4,{mr:1,qr:1,cols:[[3,'',1.3]],base:[]});tall(K,W(fS,[-13,27.6]),0,6.8,{ml:1,ql:1,cols:[],base:[]});roofSide(K,W([-12,-28.35],fN),0,7.3,slope({ins:6.8}),0,5.8);roofSide(K,W(fS,[-12,27.6]),0,7.8,slope({ins:6.8}),5.8,0);
  {const bk=W([-1.1,-10.6],[-1.1,-17]);tall(K,bk,0,bk.l,{gy:RIVER,cols:[[1.5],[4]],base:[],tone:2});roofSide(K,W([-1.1,20],[-1.1,-22]),0,42,R)}
  const by=W([3.2,7],[3.2,-10.6]),bn=W([3.2,-10.6],[-1.1,-10.6]);tall(K,by,0,by.l,{noBase:1,mr:1,qr:1,cols:[[3.6,'p'],[8.8],[14,'p']],tone:2});tall(K,bn,0,bn.l,{noBase:1,ml:1,ql:1,cols:[],tone:2});roofSide(K,by,0,by.l,R,0,5.8,[[7.5,10.1]]);roofSide(K,W([3.2,-10.6],[-8,-10.6]),0,11.2,R,5.8,0);gable(K,by,8.8,R);for(const s of[3.6,14])dormer(K,by,s,33.9,R);for(const s of[6.2,11.4])dormer(K,by,s,37.5,R,1.35,1.25);
  g.m(L.gravel,hex('#8d6452'),0,1);flatPoly(g,[[-13.6,-21.4],[-6.9,-21.4],[-6.9,-4.8],[-2.6,-4.8],[-2.6,20.8],[-13.9,20.8]],Y.ridge);for(const z of[-21.5,20.8])finial(K,-13.7,Y.ridge,z,2);
  keep(K,-8.8,3.6,6.9,19.1);lantern(K,-8.1,7.3);
  // wings bent back to the river
  const N=[[10.38,-51.24],[22.8,-38.43]],S=[[8.98,51.24],[21.64,38.83]];wing(K,N[0],N[1],[-12.75,-29],[-1,-15.4],true);wing(K,S[0],S[1],[-13.1,29.15],[3.1,20.3],false);
  tower(K,-12.9,-28.95,3.3,Math.PI+.62,R);tower(K,-13.2,28.6,3.3,Math.PI-.62,R);
  // plant on the south wing roof, brick chimneys
  g.m(L.panel,[.62,.62,.6],0,1);g.bbox(8.6,Y.ridge-.2,38,4.2,3.3,3.4,.05,-.78);g.m(L.plain,[.12,.12,.12],0,1);if(hi)for(const[x,z]of[[6.2,35.4],[7.7,34],[5,34.2],[6.4,32.8]])g.tube([[x,Y.ridge-.2,z],[x,Y.ridge+3.4,z]],[.05],5);for(const[x,z,a]of[[3.6,-35.5,.77],[-9.5,-17.5,0]]){K.br(1,.9);g.box(x,Y.ridge-2,z,1.7,4.4,1.2,a);K.st(1);g.bbox(x,Y.ridge+2.3,z,2,.3,1.5,.05,a);if(hi){g.m(L.plain,[.3,.15,.09],0,.6);for(const d of[-.45,.45])g.tube([[x+Math.cos(a)*d,Y.ridge+2.6,z-Math.sin(a)*d],[x+Math.cos(a)*d,Y.ridge+3.2,z-Math.sin(a)*d]],[.2,.17],8)}}
  entrance(K);garden(K);return g}
export function bessGroup(){const M=materials(),out=new THREE.Group(),lod=new THREE.LOD();out.name='bess';lod.position.y=GRADE;lod.name='bess-lod';const far=ENV.quality>0?450:230;[[true,0],[false,far]].forEach(([hi,d])=>{const m=new THREE.Mesh(buildBessborough(hi).build(),M.arch);m.name=hi?'bess-near':'bess-far';m.castShadow=m.receiveShadow=true;lod.addLevel(m,d,.04)});out.add(lod);return out}
