// River Landing: Remai Modern, 409 East Tower, Alt Hotel, No. 1 River Landing, La Renaissance and the Delta, from ref/photos/riverlanding-*.jpg.
// Local frames of the sites in landmarks-data.js: x east, z south, turned by the site's angle; heights are above the site's own ground level (y0 of the map).
import * as THREE from 'three/webgpu';
import {Geo} from '../geo.js';import {L} from '../tex.js';import {materials} from '../mat.js';import {ENV,hex} from '../env.js';
import {wallFrame,wbox,wbev,holedWall,reveal,glass,doorSet,downlight,panel,mul3,flatPoly} from '../arch/parts.js';
import {letters} from '../arch/signs.js';
const RUST=hex('#673f33'),MESH=hex('#3b2924'),CONC=hex('#d2cabb'),SOFF=hex('#c9c5bc'),CEDAR=hex('#b0743f'),BLK=hex('#17191b'),CHAR=hex('#2f3237'),BLOCK=hex('#55575a'),NAVY=hex('#363d47'),WHITE=hex('#eceae4'),BEIGE=hex('#bfb8a8'),SLAB=hex('#b7b0a3');
const BLUE=[.60,.80,1],TEAL=[.60,.84,.86],DEEP=[.42,.55,.62],DN=[0,-1,0],UP=[0,1,0];
const W=(a,b)=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]),x=(b[0]-a[0])/l,z=(b[1]-a[1])/l;return wallFrame(a[0],a[1],b[0],b[1],-z,x)};
// walls of a map ring, each left to right as seen from outside
const walls=p=>{let A=0;p.forEach((a,i)=>{const b=p[(i+1)%p.length];A+=a[0]*b[1]-b[0]*a[1]});const q=A<0?p:[...p].reverse();return q.map((a,i)=>W(a,q[(i+1)%q.length]))};
const box4=(x0,z0,x1,z1)=>({S:W([x0,z1],[x1,z1]),E:W([x1,z1],[x1,z0]),N:W([x1,z0],[x0,z0]),W:W([x0,z0],[x0,z1]),ring:[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]});
const fold=(w,f)=>({...w,p:(s,y,o=0)=>w.p(s,y,o+f(s,y))});
const inset=(p,k)=>{let x=0,z=0;for(const q of p){x+=q[0]/p.length;z+=q[1]/p.length}return p.map(q=>[x+(q[0]-x)*k,z+(q[1]-z)*k])};
class Kit{
  constructor(hi,seed=51){this.hi=hi;this.g=new Geo(hi?1<<17:1<<13);this.c=new Geo(256);let s=seed*7919;this.r=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)}
  m(l,c,k=1,snow=1){this.g.m(l,mul3(c,k),0,snow);return this.g}
}
// glass wall: panes that each catch the sky a little differently, black caps, floor lines
// one office room for the whole mirror front, without a blind and dark at night (the dice of the glass in mat.js, in the card's 32 bits); a few panes get a lamp instead
const CALM=(()=>{const F=Math.fround,h=n=>{const s=F(F(Math.sin(F(F(n*F(12.9898))+F(4.137))))*F(43758.5453));return s-Math.floor(s)};for(let q=64;q<128;q++){const b=h(q+71),e=h(q+211);if(b>.08&&b<.27&&e>.6&&e<.95)return q}return 64})();
function cw(K,w,s0,s1,y0,y1,{rows=1,pitch=1.5,z=0,tint=BLUE,clear=.04,kind='work',frame=BLK,fw=.028,fd=.07,tr=.03,vary=.16,folded=false,far=4,calm=false}={}){const{g,hi,r}=K,n=Math.max(1,Math.round((s1-s0)/(hi?pitch:pitch*far))),H=(y1-y0)/rows,D=(s1-s0)/n;
  for(let j=0;j<rows;j++)for(let i=0;i<n;i++){const a=s0+D*i,b=a+D,c=y0+H*j,d=c+H,k=1-(hi?vary:vary*.4)*r();if(hi){const e=calm?(r()-.5)*.006:0,lit=calm&&r()<.2?.28:0;glass(g,calm?{...w,p:(s,y,o=0)=>w.p(s,y,o+(s>a+.01?e:-e))}:w,a,b,c,d,z,{tint:mul3(tint,k),clear,lit,kind:calm?CALM>>5:kind,seed:calm?((CALM&31)+.5)/32:r()});continue}g.m(L.glass,mul3(tint,k),0,clear);g.seed=calm?CALM/255:Geo.room(kind,r());g.q(w.p(a,c,z),w.p(b,c,z),w.p(b,d,z),w.p(a,d,z),w.n,0,0,1,1);g.seed=0}
  g.m(L.plain,frame,0,.2);if(hi)for(let i=0;i<=n;i++)for(let j=0;j<(folded?rows:1);j++)wbox(g,w,s0+D*i-fw,s0+D*i+fw,folded?y0+H*j:y0,folded?y0+H*(j+1):y1,z-.03,z+fd,7);
  for(let j=0;j<=rows;j++)wbox(g,w,s0,s1,y0+H*j-tr,y0+H*j+tr,z-.03,z+fd*.6,hi?25:1)}
// upright fins that follow the wall
function fins(K,w,s0,s1,y0,y1,{pitch=1.5,d=.32,t=.035,col=BLK,rows=1,skip=0}={}){if(!K.hi)return;const g=K.m(L.plain,col,1,.2),n=Math.max(1,Math.round((s1-s0)/pitch)),H=(y1-y0)/rows;for(let i=0;i<=n;i++){const s=s0+(s1-s0)*i/n,a=skip?Math.floor(K.r()*skip):0;for(let j=a;j<rows;j++)wbox(g,w,s-t,s+t,y0+H*j,y0+H*(j+1),.02,d,7)}}
// folded rust-red metal: tall sheets that never quite match, thin standing ribs
function rust(K,w,s0,s1,y0,y1,{z=0,col=RUST,seg=1.22,rows=2}={}){const{g,hi,r}=K;if(!hi){K.m(L.panel,col,.6);panel(g,w,s0,s1,y0,y1,z);return}
  const n=Math.max(1,Math.round((s1-s0)/seg)),D=(s1-s0)/n,H=(y1-y0)/rows;for(let i=0;i<n;i++){for(let j=0;j<rows;j++){K.m(L.ribbed,col,.56+r()*.12);panel(g,w,s0+D*i,s0+D*(i+1),y0+H*j,y0+H*(j+1),z)}K.m(L.plain,col,.6);wbox(g,w,s0+D*i-.03,s0+D*i+.03,y0,y1,z,z+.06,7)}
  K.m(L.plain,col,.55);for(let j=1;j<rows;j++)wbox(g,w,s0,s1,y0+H*j-.02,y0+H*j+.02,z,z+.06,25);K.m(L.plain,col,.8);wbox(g,w,s0,s1,y1-.16,y1+.03,z-.3,z+.09,31);wbox(g,w,s0,s1,y0-.02,y0+.14,z-.3,z+.09,31)}
// pierced copper-coloured screen standing in front of dark glass
function mesh(K,w,s0,s1,y0,y1,{z=0,rows=2,pitch=.56}={}){const{g,hi,r}=K;if(!hi){K.m(L.ribbed,MESH,1.05);panel(g,w,s0,s1,y0,y1,z);return}
  cw(K,w,s0,s1,y0,y1,{rows,pitch:2.4,z:z-.6,tint:DEEP,clear:.25,vary:.3});const n=Math.round((s1-s0)/pitch);
  for(let i=0;i<=n;i++){const s=s0+(s1-s0)*i/n;K.m(L.plain,MESH,.85+r()*.45,.3);wbox(g,w,s-.16,s+.16,y0,y1,z-.12,z,7)}
  K.m(L.plain,MESH,.7,.3);for(let y=y0;y<=y1+.01;y+=(y1-y0)/8)wbox(g,w,s0,s1,y-.03,y+.03,z-.16,z-.06,25);K.m(L.plain,MESH,1.1);wbox(g,w,s0-.05,s1+.05,y1-.1,y1+.14,z-.65,z+.05,31);wbox(g,w,s0-.05,s1+.05,y0-.12,y0+.1,z-.65,z+.05,31)}
const soffit=(K,x0,z0,x1,z1,y,lay=L.wood,col=CEDAR)=>{const{g,hi}=K;K.m(lay,col);g.q([x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1],DN,x0,z0,x1,z1);if(!hi)return;const nx=Math.max(1,Math.round((x1-x0)/3.4)),nz=Math.max(1,Math.round((z1-z0)/2.8));for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const x=x0+(x1-x0)*(i+.5)/nx,z=z0+(z1-z0)*(j+.5)/nz;g.m(L.plain,[1,.82,.56],.7,0);g.q([x-.07,y-.012,z-.07],[x+.07,y-.012,z-.07],[x+.07,y-.012,z+.07],[x-.07,y-.012,z+.07],DN)}};
const roof=(K,ring,y,col=[.62,.62,.6],lay=L.membrane)=>{K.m(lay,col);flatPoly(K.g,ring,y)};
const plant=(K,x,y,z,w,h,d,col=[.5,.52,.54])=>{const{g,hi}=K;K.m(hi?L.ribbed:L.panel,col);hi?g.bbox(x,y,z,w,h,d,.05):g.box(x,y,z,w,h,d);if(hi){K.m(L.plain,[.2,.21,.22]);for(let i=0;i<3;i++)g.lathe(x-w*.3+i*w*.3,y+h,z,[[.62,0],[.62,.35],[.5,.38],[0,.36]],12)}};
function rail(K,w,s0,s1,y,z,h=1.06){const{g,c,hi}=K;if(!hi)return;c.m(L.glass,[.8,.92,.94],0,.8);c.q(w.p(s0,y+.06,z),w.p(s1,y+.06,z),w.p(s1,y+h,z),w.p(s0,y+h,z),w.n);K.m(L.plain,[.32,.34,.35],1,.3);wbox(g,w,s0,s1,y+h,y+h+.04,z-.025,z+.025,31);const n=Math.max(1,Math.round((s1-s0)/1.6));for(let i=0;i<=n;i++){const s=s0+(s1-s0)*i/n;wbox(g,w,s-.02,s+.02,y,y+h,z-.045,z-.015,7)}}
// site frame: a map point in local metres
const toLocal=(S)=>(X,Z)=>{const x=X-S.x,z=Z-S.z,c=Math.cos(S.a),s=Math.sin(S.a);return[x*c+z*s,-x*s+z*c]};

// ---------- Remai Modern
function remaiGeo(hi,S){const K=new Kit(hi,5),{g,r}=K,A=5.2,B=12.6,C=18.8,T=20.5;
  // ground floor: pale cast concrete at both ends, clear glass on the river, grey block at the back
  const base=box4(-37.2,11.4,37.2,31),wing=box4(-30.7,-42.7,-6.3,11.4),mid=box4(-6.3,-24.8,1.5,11.4);
  K.m(L.precast,CONC);const e=base.E,doorS=[12.6,17.4];holedWall(g,e,0,e.l,-3,A,[{s0:doorS[0],s1:doorS[1],y0:.45,y1:A-.5}]);panel(g,base.W,0,base.W.l,-3,A);panel(g,base.S,0,30.4,-3,.25);panel(g,base.S,66,base.S.l,-3,A);panel(g,base.S,0,7,.25,A);panel(g,base.N,0,base.N.l,-3,A);
  if(hi){K.m(L.precast,CONC,.6);reveal(g,e,{s0:doorS[0],s1:doorS[1],y0:.45,y1:A-.5},2.4);doorSet(g,e,doorS[0],doorS[1],.45,A-.5,{o:-2.4,leaves:4,frame:BLK,r,room:'shop',lit:.7});K.m(L.plain,CONC,.55);for(const w of[e,base.W])for(let s=2.45;s<w.l-.5;s+=2.45)if(s<doorS[0]||s>doorS[1])wbox(g,w,s-.012,s+.012,-1,A,0,.004,1);
    letters(g,e,6.3,2.95,1.12,'Remai Modern',{font:'bold',o:.02,depth:.1,col:[.012,.012,.013]});letters(g,base.W,10,3.1,1.05,'Remai Modern',{font:'bold',o:.02,depth:.1,col:[.012,.012,.013]})}
  else{glass(g,e,doorS[0],doorS[1],.45,A-.5,.03,{kind:'shop',seed:.4})}
  const river=W([-30.2,29.4],[29,29.4]);K.m(L.precast,CONC);panel(g,river,0,river.l,-3,.3);cw(K,river,0,river.l,.3,A,{rows:1,pitch:2.1,tint:[.8,.9,1],clear:.62,kind:'eat',fd:.12});K.m(L.precast,CONC);g.q([29,-3,29.4],[29,-3,31],[29,A,31],[29,A,29.4],[-1,0,0]);
  K.m(L.cmu,BLOCK);panel(g,wing.W,0,wing.W.l,-3,A);panel(g,wing.N,0,wing.N.l,-3,A);panel(g,wing.E,0,wing.E.l,-3,A);panel(g,mid.N,0,mid.N.l,-3,8.6);panel(g,mid.E,0,mid.E.l,-3,8.6);roof(K,mid.ring,8.6);
  if(hi){const n=wing.N;K.m(L.garage,[.85,.85,.83]);wbox(g,n,2.4,7,1.6,A-.4,0,.05,31);K.m(L.plain,[.02,.02,.02]);wbox(g,n,9,15.5,1.6,4.6,0,.05,31);K.m(L.plain,WHITE);letters(g,n,12.2,4.68,.32,'RIVER LANDING PARKADE',{o:.04,depth:.03});K.m(L.plain,hex('#e3b52b'));wbox(g,n,9.6,15,3.6,3.8,.5,.56,31)}
  // second floor: dark blue-grey panels and rust metal behind, screen and glass to the river
  const w2=box4(-30.9,-42.8,-6.2,8.6),n2=box4(-37.4,8.5,34,32.8);
  for(const q of[w2.W,w2.N,w2.E]){K.m(L.panel,NAVY);panel(g,q,0,q.l,A,7.6,.04);if(hi){K.m(L.plain,NAVY,.45);for(let s=2.4;s<q.l;s+=2.4)wbox(g,q,s-.012,s+.012,A,7.6,.04,.05,1)}rust(K,q,0,q.l,7.6,B)}
  rust(K,n2.N,0,n2.N.l,A,B);
  cw(K,n2.W,0,n2.W.l,A,B,{rows:2,pitch:1.9,tint:BLUE,clear:.12});
  cw(K,n2.S,0,7,A,B,{rows:2,pitch:1.75,clear:.12});cw(K,shiftIn(n2.S,2.2),7,31.4,A,B,{rows:2,pitch:2,clear:.2,tint:DEEP});for(const q of[W([-30.4,32.8],[-30.4,30.6]),W([-6,30.6],[-6,32.8])])cw(K,q,0,2.2,A,B,{rows:2,pitch:1.1,clear:.15});cw(K,n2.S,31.4,37.4,A,C,{rows:3,pitch:1.5,clear:.08});mesh(K,n2.S,37.4,63.4,A,C,{rows:3});mesh(K,n2.S,63.4,71.4,B,C,{rows:1});
  // the notch at the entrance end: open deck, rust side wall, glass lounge on a cedar soffit
  const side=W([26,32.8],[26,28]);rust(K,side,0,side.l,A,B,{rows:1});const lounge=box4(26,13.6,40.2,28);
  for(const q of[lounge.S,lounge.E,lounge.N])cw(K,q,0,q.l,A+.3,B-.1,{rows:2,pitch:q===lounge.E?2.05:2.35,tint:[.72,.92,.95],clear:.3,kind:'work',fd:.14,fw:.045,tr:.05});K.m(L.plain,BLK);for(const q of[lounge.S,lounge.E,lounge.N]){wbev(g,q,0,q.l,A-.05,A+.34,-.3,.2,.02);wbev(g,q,0,q.l,B-.16,B+.2,-.3,.2,.02)}roof(K,lounge.ring,B+.16,[.3,.3,.31]);
  K.m(L.concrete,CONC,.8);g.box(30.2,A-.25,30.4,8.4,.27,4.8,0,false);if(hi){rail(K,W([26,32.7],[34.3,32.7]),0,8.3,A+.02,0);rail(K,W([34.3,32.7],[34.3,28]),0,4.7,A+.02,0)}
  rust(K,W([34.05,13.6],[34.05,8.5]),0,5.1,A,B,{rows:1});
  soffit(K,26,8.5,40.1,28,A-.03);soffit(K,-37.3,29.4,34.2,32.7,A-.06,L.panel,SOFF);soffit(K,-37.3,8.5,-30.7,32.7,A-.08,L.panel,SOFF);
  K.m(L.membrane,[.5,.5,.5]);flatPoly(g,[[-37.4,8.5],[-31,8.5],[-31,32.8],[-37.4,32.8]],B);
  // upper floor, east-west box over the entrance
  const up=box4(-6.2,8.7,34,32.8);rust(K,up.E,0,7.2,B,C,{rows:1,col:mul3(RUST,.8)});rust(K,up.E,7.2,up.E.l,B,C);rust(K,up.N,0,up.N.l,B,C);roof(K,up.ring,C,[.72,.72,.7]);soffit(K,-6,28,33.9,32.7,B-.04,L.panel,RUST);
  // the long gallery box, sliding out over the bank with a glass end behind white fins
  const lg=box4(-31.4,-30,-6,43.3),gl=9.4;rust(K,lg.W,0,lg.W.l-gl,B,T);rust(K,lg.E,gl,lg.E.l,B,T);rust(K,lg.N,0,lg.N.l,B,T);
  cw(K,lg.W,lg.W.l-gl,lg.W.l,B,T,{rows:2,pitch:1.55,clear:.1});cw(K,lg.E,0,gl,B,T,{rows:2,pitch:1.55,clear:.1});cw(K,lg.S,0,lg.S.l,B,T,{rows:2,pitch:1.7,clear:.22,tint:[.72,.9,1]});if(hi){K.m(L.plain,WHITE,1,.3);for(let i=0;i<=18;i++)wbox(g,lg.S,.2+i*(lg.S.l-.4)/18-.045,.2+i*(lg.S.l-.4)/18+.045,B-.1,T+.25,.1,.62,31)}
  K.m(L.plain,RUST,.7);for(const q of[lg.S])for(const y of[B,T])wbev(g,q,-.1,q.l+.1,y-.2,y+.2,-.3,.64,.03);soffit(K,-31.3,32.8,-6.1,43.2,B-.08,L.panel,mul3(RUST,.8));
  // glass box at the north end and the lantern of clear glass along the roof
  const nb=box4(-30.6,-42.8,-7,-30);for(const q of[nb.W,nb.N,nb.E])cw(K,q,0,q.l,B+1.4,T+.4,{rows:2,pitch:2,clear:.12});roof(K,nb.ring,T+.4);K.m(L.precast,CONC,.7);for(const q of[nb.W,nb.N,nb.E])panel(g,q,0,q.l,B,B+1.4,-.02);
  const la=box4(-30.2,-36,-7.2,27);for(const q of[la.S,la.E,la.N,la.W])cw(K,q,0,q.l,T-.1,22.7,{rows:1,pitch:2.1,tint:[.75,.9,1],clear:.1,fd:.05});roof(K,lg.ring,T-.02,[.6,.6,.6]);roof(K,la.ring,22.7,[.74,.75,.74]);
  plant(K,-18,22.7,-20,7,1.5,5);plant(K,-19,22.7,4,8,1.3,5);plant(K,12,C,16,8,1.8,5);
  if(hi){for(const x of[-34,-24,-14,-6,4,14,24]){K.m(L.concrete,CONC,.9);g.tube([[x,-1,31.6],[x,A,31.6]],[.24],12,false)}
    // Hearth: name on the glass, white umbrellas and tables on the terrace
    letters(g,river,38,3.55,.75,'HEARTH',{font:'western',o:.14,depth:.05,col:[.9,.89,.86]});letters(g,river,38,3.1,.2,'RESTAURANT',{font:'sans',o:.14,depth:.03,col:[.9,.89,.86]});
    K.m(L.pavers??L.concrete,[.6,.55,.5]);g.box(11,-.6,35.2,42,.72,5,0,true);
    for(let i=0;i<10;i++){const x=-7.5+i*4.1,z=35.2+(i%2)*.7,y=.12;K.m(L.plain,WHITE,1,1);g.lathe(x,y,z,[[1.62,2.32],[1.6,2.36],[.85,2.66],[.05,2.98],[0,3.06]],8);g.lathe(x,y,z,[[0,2.86],[1.58,2.31]],8);K.m(L.plain,[.5,.5,.5]);g.tube([[x,y,z],[x,y+2.9,z]],[.028],6,false);K.m(L.plain,WHITE);g.lathe(x,y,z,[[0,.73],[.42,.73],[.42,.76],[0,.765]],12);for(const[a,b]of[[.75,.1],[-.75,-.1],[.05,.78],[-.1,-.78]]){g.box(x+a,y+.42,z+b,.42,.05,.42,a);g.box(x+a*1.27,y+.44,z+b*1.27,Math.abs(a)>.4?.04:.42,.42,Math.abs(a)>.4?.42:.04);for(const[p,q]of[[-.18,-.18],[.18,-.18],[-.18,.18],[.18,.18]])g.box(x+a+p,y,z+b+q,.028,.42,.028)}}
    roundabout(K,toLocal(S))}
  return K}
const shiftIn=(w,d)=>({...w,p:(s,y,o=0)=>w.p(s,y,o-d)});

// ---------- the white poles at 2nd and Spadina. The map's ground dips in the middle, so the island is a tilted plate laid over it.
const Y0={remai:9.126,alt:10.737,east:11.1};
function roundabout(K,at){const{g,r}=K,cx=-316,cz=790,Y=(x,z)=>9.55-.054*(z-cz)-Y0.remai;const ring=(r0,r1,h0,h1,n=56)=>{for(let i=0;i<n;i++){const a=i/n*6.28319,b=(i+1)/n*6.28319,P=(q,t,h)=>{const X=cx+Math.cos(t)*q,Z=cz+Math.sin(t)*q,l=at(X,Z);return[l[0],Y(X,Z)+h,l[1]]};g.q(P(r0,a,h0),P(r1,a,h1),P(r1,b,h1),P(r0,b,h0),r0===r1?[Math.cos(a),0,Math.sin(a)]:UP,0,a*r1,Math.max(.2,r1-r0),b*r1)}};
  K.m(L.gravel,[.42,.42,.43]);ring(0,7,.2,.2);K.m(L.concrete,CONC,.95);ring(7,8.5,.23,.23);ring(8.5,8.5,-.9,.23);
  for(let i=0,k=0;i<60&&k<20;i++){const row=k%5,line=(k/5)|0,x=cx-4.6+line*3.1+(r()-.5)*1.1+row*.2,z=cz-4.7+row*2.35+(r()-.5)*1.1;if(Math.hypot(x-cx,z-cz)>6.6){k++;continue}k++;const l=at(x,z),y=Y(x,z)+.2,h=14+r()*4;K.m(L.concrete,CONC);g.lathe(l[0],y-.1,l[1],[[.6,0],[.6,.48],[.57,.52],[0,.52]],16);K.m(L.plain,[.9,.9,.9],1,.2);g.tube([[l[0],y+.4,l[1]],[l[0],y+h,l[1]]],[.105,.09],8);g.lathe(l[0],y+.42,l[1],[[.2,0],[.2,.04],[.11,.06]],10)}}

// ---------- stone arches from the old school, 19th and 2nd
function arch(K,at,X,Z,y,yaw){const{g,r}=K,l=at(X,Z),c=Math.cos(yaw),s=Math.sin(yaw),w=wallFrame(l[0]-c*1.8-s*-.5,l[1]-s*1.8-c*.5+0,l[0]+c*1.8-s*-.5,l[1]+s*1.8-c*.5,s,-c),R=1.1,sp=2.55,H=4.5,ST=hex('#cfc3a6');
  const N=10,front=(v,o,h)=>{K.m(L.tyndall,ST);const q=(s0,s1,y0,y1)=>g.q(v.p(s0,y+y0,o),v.p(s1,y+y0,o),v.p(s1,y+y1,o),v.p(s0,y+y1,o),h,s0,y0,s1,y1);q(0,.7,-.6,sp);q(2.9,3.6,-.6,sp);q(0,.7,sp,H);q(2.9,3.6,sp,H);for(let i=0;i<N;i++){const a=Math.PI*(1-i/N),d=Math.PI*(1-(i+1)/N),x0=1.8+R*Math.cos(a),x1=1.8+R*Math.cos(d),y0=sp+R*Math.sin(a),y1=sp+R*Math.sin(d);g.q(v.p(x0,y+y0,o),v.p(x1,y+y1,o),v.p(x1,y+H,o),v.p(x0,y+H,o),h,x0,y0,x1,H)}};
  front(w,0,w.n);front(w,-1,[-w.nx,0,-w.nz]);K.m(L.tyndall,ST,.95);const deep=(p,q,h)=>g.q(w.p(p[0],y+p[1],0),w.p(q[0],y+q[1],0),w.p(q[0],y+q[1],-1),w.p(p[0],y+p[1],-1),h,0,0,Math.hypot(p[0]-q[0],p[1]-q[1]),1);deep([0,-.6],[0,H],w.nl);deep([3.6,-.6],[3.6,H],w.r);deep([.7,-.6],[.7,sp],w.r);deep([2.9,-.6],[2.9,sp],w.nl);
  for(let i=0;i<N;i++){const a=Math.PI*(1-i/N),d=Math.PI*(1-(i+1)/N),m=(a+d)/2;deep([1.8+R*Math.cos(a),sp+R*Math.sin(a)],[1.8+R*Math.cos(d),sp+R*Math.sin(d)],[-Math.cos(m)*w.rx,-Math.sin(m),-Math.cos(m)*w.rz]);const e0=[1.8+(R+.42)*Math.cos(a),sp+(R+.42)*Math.sin(a)],k=.88+r()*.2;K.m(L.tyndall,ST,k);const a1=a-.012,d1=d+.012,P=(q,t,o)=>w.p(1.8+q*Math.cos(t),y+sp+q*Math.sin(t),o);for(const[o,h]of[[.05,w.n],[-1.05,[-w.nx,0,-w.nz]]])g.q(P(R,a1,o),P(R,d1,o),P(R+.42,d1,o),P(R+.42,a1,o),h,0,0,.35,.42)}
  K.m(L.tyndall,ST,1.05);const top=w.p(1.8,y+H,-.5);g.bbox(top[0],top[1],top[2],3.9,.26,1.3,.03,-Math.atan2(w.rz,w.rx));for(const q of[.35,3.25]){const p=w.p(q,y+sp-.12,-.5);g.bbox(p[0],p[1],p[2],.86,.2,1.16,.02,-Math.atan2(w.rz,w.rx))}}

// ---------- Alt Hotel: charcoal metal, uneven windows, black two-storey base
function altGeo(hi,S,p){const K=new Kit(hi,11),{g,r}=K,Q=walls(p),B=10.6,T=46.4,F=(T-B)/12;
  for(const w of Q){const west=w.nx<-.9,north=w.nz<-.9,big=w.l>20&&!north;
    if(!big){K.m(L.panel,CHAR,.86);panel(g,w,0,w.l,B,T);if(north){for(let j=0;j<12;j++)glass(g,w,w.l*.52,w.l*.52+1.3,B+j*F+.35,B+(j+1)*F-.3,.03,{tint:TEAL,clear:.15,seed:r()});if(hi){letters(g,w,8.2,T-5.2,2.3,'alt',{o:.05,depth:.16,col:[.85,.86,.87],glow:.25});tiles(K,w,2.6,T-5,.62);K.m(L.plain,CHAR,.5);for(let j=1;j<12;j++)wbox(g,w,0,w.l,B+j*F-.012,B+j*F+.012,0,.006,1);for(let s=2.4;s<w.l;s+=2.4)wbox(g,w,s-.012,s+.012,B,T,0,.006,1)}}}
    else for(let j=0;j<12;j++){const y=B+j*F,H=[];let s=.5+r()*.5;while(s<w.l-1.2){const a=[.55,1.1,1.6,1.6][(r()*4)|0],e=Math.min(w.l-.4,s+a);H.push({s0:s,s1:e,y0:y+.42,y1:y+F-.36});s=e+[.32,.4,.62][(r()*3)|0]}
      K.m(L.panel,CHAR,.94+r()*.12);if(hi){holedWall(g,w,0,w.l,y,y+F,H);for(const h of H){K.m(L.plain,CHAR,.6);reveal(g,w,h,.2)}}else panel(g,w,0,w.l,y,y+F);
      for(const h of H){const t=mul3(TEAL,.72+r()*.28);glass(g,w,h.s0,h.s1,h.y0,h.y1,hi?-.17:.03,{tint:t,clear:.2,seed:r()});if(hi&&h.s1-h.s0>1.3){K.m(L.plain,BLK,1,0);wbox(g,w,h.s0+.52,h.s0+.57,h.y0,h.y1,-.17,-.1,7)}}
      if(hi){K.m(L.plain,CHAR,.5);wbox(g,w,0,w.l,y-.015,y+.015,0,.012,1)}}
    // base
    const o=north||west?.9:.25;K.m(L.cmu,hex('#4b4c4f'));if(!west)panel(g,w,0,w.l,-3,4.6,.02);K.m(L.panel,hex('#24262a'));wbox(g,w,west?-.9:0,w.l,4.6,B,-.2,o,31);
    if(west){K.m(L.cmu,hex('#4b4c4f'));panel(g,w,0,13,-3,4.6);panel(g,w,13,w.l,-3,.1);cw(K,w,13,w.l-1.5,.1,4.6,{pitch:1.7,rows:1,clear:.7,kind:'shop',tint:[.9,.95,.95]});K.m(L.plain,BLK);panel(g,w,w.l-1.5,w.l,-3,4.6);cw(K,w,12.4,w.l-.6,5.9,9.7,{z:o+.03,pitch:1.75,rows:1,clear:.03,tint:[.55,.68,.8]});
      if(hi){soffit(K,-19.4,-16.6,-18.7,16.4,4.58,L.panel,[.05,.05,.05]);K.m(L.plain,[.02,.02,.02]);wbox(g,w,4,9,0,3.1,0,.05,31);wbox(g,w,2.2,3.3,0,2.2,0,.05,31);tiles(K,w,2.6,7,1.7/4*1,o);letters(g,w,6.4,7.55,1.25,'alt',{o:o+.03,depth:.1,col:[.8,.81,.82],glow:.3});letters(g,w,10,7.55,.72,'HOTEL',{o:o+.03,depth:.08,col:[.8,.81,.82],glow:.3});letters(g,w,8.2,6.75,.32,'BY LE GERMAIN',{font:'serif',o:o+.03,depth:.04,col:[.7,.71,.72]})}}}
  K.m(L.plain,CHAR,.8);for(const w of Q)wbox(g,w,-.05,w.l+.05,T,T+.35,-.35,.06,31);roof(K,p,T);plant(K,-2,T,-4,14,2.6,8,[.24,.25,.27]);plant(K,9,T,2,5,1.8,4);
  if(hi){const at=toLocal(S);arch(K,at,-294,678,10.46-Y0.alt,.25);arch(K,at,-268,686,11.01-Y0.alt,.25)}
  return K}
const TILES=['#c8372d','#e07b28','#e8b93a','#6da544','#d9534a','#e9a23b','#b4c23c','#3f8f5b','#a63a5b','#e0c04a','#4aa3a2','#3b6fb0','#7c4a8c','#4a8f3f','#3f86c0','#2c5597'];
function tiles(K,w,s,y,q,o=0){for(let i=0;i<4;i++)for(let j=0;j<4;j++){K.m(L.plain,hex(TILES[i+j*4]),1,.2);wbox(K.g,w,s+i*q*.98-q*2,s+i*q*.98-q*2+q*.92,y+(3-j)*q*.98,y+(3-j)*q*.98+q*.92,o,o+.06,31)}}

// ---------- No. 1 River Landing: dark glass, long pale balcony slabs
function no1Geo(hi,S,p){const K=new Kit(hi,17),{g,r}=K,Q=walls(p),B=4.8,T=62.4,n=18,F=(T-B)/n;
  for(const w of Q){const far=w.nz<-.9&&w.l<16;K.m(L.granite,[.2,.21,.22]);panel(g,w,0,w.l,-3,.35,.04);cw(K,w,0,w.l,.35,B,{pitch:1.75,clear:.6,kind:'shop',tint:[.75,.82,.86],fd:.12});K.m(L.panel,hex('#24272b'));wbox(g,w,-.1,w.l+.1,B-.35,B+.35,-.1,.45,31);
    if(far){K.m(L.panel,CHAR);panel(g,w,0,w.l,B,T);continue}
    cw(K,w,0,w.l,B,T,{rows:n,pitch:1.6,tint:[.50,.60,.70],clear:.14,kind:'home',vary:.35,fd:.06,far:3});K.m(L.panel,hex('#26292d'));for(let j=0;j<n;j++)wbox(g,w,0,w.l,B+F*j-.05,B+F*j+.5,-.02,.09,hi?25:1);if(hi){for(let i=1;i<w.l/3.3;i++){K.m(L.panel,CHAR,.8);wbox(g,w,i*3.3-.28,i*3.3+.28,B,T,0,.1,7)}}
    const b=w.nz>.9?[5.2,w.l-4.4]:w.nx<-.9?[2,w.l-5.4]:w.nx>.9&&w.l>20?[7,w.l-6.5]:null;if(!b)continue;
    for(let j=0;j<n;j++){const y=B+F*j;K.m(L.concrete,SLAB,.9+r()*.15);hi?wbev(g,w,b[0],b[1],y-.1,y+.14,0,1.85,.02):wbox(g,w,b[0],b[1],y-.1,y+.14,0,1.85,31);if(hi){rail(K,w,b[0]+.05,b[1]-.05,y+.14,1.78);for(let q=1,m=Math.round((b[1]-b[0])/6);q<m;q++){K.m(L.panel,CHAR,1.1);const s=b[0]+(b[1]-b[0])*q/m;wbox(g,w,s-.04,s+.04,y+.14,y+2.5,0,1.6,7)}}else{K.m(L.panel,[.2,.25,.28]);panel(g,w,b[0],b[1],y+.2,y+1.15,1.78)}}}
  const top=inset(p,.9);for(const w of walls(top))cw(K,w,0,w.l,T,65.3,{pitch:1.8,tint:[.5,.6,.7],clear:.15});roof(K,p,T,[.4,.4,.4]);K.m(L.panel,hex('#1f2225'));for(const w of Q)wbox(g,w,-.5,w.l+.5,65.2,65.75,-1.6,.5,31);roof(K,p,65.6,[.3,.3,.31]);plant(K,4,65.6,1,9,1.8,7,[.22,.23,.25]);
  if(hi){const w=Q.find(q=>q.nz>.9);letters(g,w,w.l*.85,3.75,.42,'THE SHOPPE',{o:.2,depth:.05,col:[.9,.9,.88]});K.m(L.concrete,CONC,.8);for(let i=0;i<4;i++)g.box(-15.6-i*.36,-.9,9,.4,.9-.17*i+.1,6)}
  return K}

// ---------- 409 East Tower: three blocks of blue mirror glass that slide past each other, folded skin, black and cedar portal
function eastGeo(hi,S,p){const K=new Kit(hi,23),{g,r}=K,Q=walls(p),F=3.95,G=11.9;
  const skin=(w,y0,rows,seed,dark)=>{const T=y0+rows*F,k=seed%2?1:-1,f=(s,y)=>{const u=k>0?s/w.l:1-s/w.l,v=(y-y0)/(T-y0);return w.l<9?0:1.15*Math.max(0,Math.min(1,(v-.12)*.9)-Math.abs(u-.28-.5*v)*1.5)},v=fold(w,f);cw(K,v,0,w.l,y0,T,{rows,pitch:1.5,tint:dark||BLUE,clear:.03,vary:.015,fd:.05,folded:true,calm:true});return[v,T]};
  Q.forEach((w,i)=>{K.m(L.granite,[.3,.31,.32]);panel(g,w,0,w.l,-3,.2,.02);cw(K,w,0,w.l,.2,G,{rows:3,pitch:1.5,tint:[.42,.58,.55],clear:.2,vary:.3});const[v,T]=skin(w,G,10,i);const east=w.nx>.85;if(w.l>40)for(const[a,b,o,k,h]of[[0,.3,.55,1,9],[.36,.72,1.1,2,10],[.78,1,.5,3,9]]){const m=wallFrame(w.x+w.rx*w.l*a+w.nx*o,w.z+w.rz*w.l*a+w.nz*o,w.x+w.rx*w.l*b+w.nx*o,w.z+w.rz*w.l*b+w.nz*o,w.nx,w.nz),[mv,mt]=skin(m,G-(k===2?0:7.9),k===2?10:h+2,k);if(k!==2)fins(K,mv,0,m.l,G,mt-F,{rows:9,pitch:1.5,skip:6});for(const e of[0,m.l]){K.m(L.plain,[.12,.15,.18]);wbox(g,m,e-.04,e+.04,G-(k===2?0:7.9),mt,-o-.05,.05,31)}if(k===2){K.m(L.panel,BLK,1.4);wbev(g,m,-2,m.l+6,G-.5,G+.6,-.4,3.4,.03);K.m(L.wood,CEDAR);g.q(m.p(-1.9,G-.52,-.3),m.p(m.l+5.9,G-.52,-.3),m.p(m.l+5.9,G-.52,3.3),m.p(-1.9,G-.52,3.3),DN,0,0,m.l+7.8,3.6)}}if(east)fins(K,v,0,w.l,G,T,{rows:10,d:.36,pitch:1.5,skip:5});K.m(L.plain,[.2,.22,.24]);wbox(g,w,-.03,w.l+.03,T,T+.3,-.3,.05,31)});
  roof(K,p,G+10*F-.6,[.55,.55,.54]);
  // the middle block stands higher
  const up=[[-18.4,-21.6],[-1,-28.8],[16.7,-26.1],[16.7,11],[-18.4,11]],U=walls(up),yb=G+10*F;U.forEach((w,i)=>{const[v,T]=skin(shiftIn(w,.05),yb-.2,1.55,i+1);if(w.nx>.85)fins(K,v,0,w.l,yb,T,{rows:1});K.m(L.plain,[.2,.22,.24]);wbox(g,w,-.03,w.l+.03,T,T+.3,-.3,.05,31)});roof(K,up,yb+5.4,[.5,.5,.5]);plant(K,-3,yb+5.4,-8,14,1.6,10,[.35,.38,.4]);
  // portal on 3rd Avenue and the canopy that runs round to Spadina
  const w=Q.filter(q=>q.nx>.85).sort((a,b)=>b.l-a.l)[0],px=w.x+w.nx*.1;K.m(L.panel,BLK,1.4);wbev(g,w,-1.2,w.l+2.4,10.9,12.4,-.4,4.2,.03);for(const s of[[-1.2,-.5],[w.l+1.7,w.l+2.4]])wbev(g,w,s[0],s[1],-2,10.9,0,1.2,.02);const q=(s0,s1,o0,o1,y)=>{K.m(L.wood,CEDAR);g.q(w.p(s0,y,o0),w.p(s1,y,o0),w.p(s1,y,o1),w.p(s0,y,o1),DN,s0,o0,s1,o1)};q(-1.1,w.l+2.3,0,4.1,10.88);
  if(hi){for(let i=0;i<8;i++){const a=w.p(1+i*w.l/8,10.86,2.1);g.m(L.plain,[1,.82,.56],.8,0);g.q([a[0]-.08,a[1],a[2]-.08],[a[0]+.08,a[1],a[2]-.08],[a[0]+.08,a[1],a[2]+.08],[a[0]-.08,a[1],a[2]+.08],DN)}letters(g,w,w.l*.62,11.2,.86,'409 EAST TOWER',{font:'bold',o:4.22,depth:.12,col:[.9,.9,.88],glow:.2});K.m(L.wood,CEDAR,.8);wbev(g,w,4,4.7,0,10.8,.1,.7,.02);wbev(g,w,8.6,9.3,0,10.8,.1,.7,.02);doorSet(g,w,4.9,8.4,.2,3.4,{o:.12,leaves:4,frame:BLK,r,lit:.7});
    // leaning pale stone slabs beside the garage gate
    K.m(L.tyndall,CONC,.85);const e=Q.filter(q=>q.nx>.85).at(-1);wbev(g,e,1.5,8,-1,5.6,.05,.5,.02);K.m(L.plain,[.03,.03,.03]);wbox(g,e,9,16,-1,4.2,0,.1,31);
    // white tube frames over the benches in the plaza
    const at=toLocal(S);for(const[X,Z,a]of[[-222,766,.5],[-213,779,.5],[-231,781,-.6]]){const y=10.15-Y0.east,L0=7,c=Math.cos(a),s=Math.sin(a),P=(u,v,h)=>{const l=at(X+c*u-s*v,Z+s*u+c*v);return[l[0],y+h,l[1]]};K.m(L.plain,WHITE,1,.4);for(const v of[-1.3,1.3]){g.tube([P(-L0/2,v,-1),P(-L0/2,v,3)],[.06],6);g.tube([P(L0/2,v,-1),P(L0/2,v,3)],[.06],6);g.tube([P(-L0/2,v,3),P(L0/2,v,3)],[.06],6)}for(let i=0;i<=6;i++)g.tube([P(-L0/2+i*L0/6,-1.3,3),P(-L0/2+i*L0/6,1.3,3)],[.045],6);K.m(L.wood,CEDAR,.7);const b=P(0,0,.42);g.bbox(b[0],b[1],b[2],5,.08,.6,.02,S.a-a)}}
  return K}

// ---------- the two beige slabs on 4th Avenue: bands of low windows, ends of dark glass between concrete ribs
function slabTower(K,ring,y0,rows,F,cap){const{g,hi,r}=K,T=y0+rows*F;for(const w of walls(ring)){
    if(w.l>20){for(let j=0;j<rows;j++){const y=y0+j*F;K.m(L.precast,BEIGE,.95+r()*.08);wbox(g,w,0,w.l,y,y+F*.6,-.3,.22,hi?25:1);const n=Math.round(w.l/(hi?1.5:6));for(let i=0;i<n;i++){const h=hi&&r()<.16;glass(g,w,w.l*i/n,w.l*(i+1)/n,y+F*.6,y+F,0,{tint:[.24,.27,.30],clear:h?.5:.2,kind:'work',seed:r()})}if(hi){K.m(L.plain,hex('#5a5650'));for(let i=0;i<=n;i++)wbox(g,w,w.l*i/n-.03,w.l*i/n+.03,y+F*.6,y+F,-.02,.05,7);K.m(L.precast,BEIGE,.62);for(let s=6;s<w.l-1;s+=6)wbox(g,w,s-.012,s+.012,y,y+F*.6,.22,.225,1)}}K.m(L.precast,BEIGE);for(const s of[.35,w.l-.35])wbox(g,w,s-.35,s+.35,y0,T,0,.4,7)}
    else{cw(K,w,0,w.l,y0,T,{rows,pitch:1.5,z:-.25,tint:[.22,.26,.30],clear:.16,kind:'work',vary:.4,far:2});if(hi){K.m(L.panel,hex('#2f3438'));for(let j=0;j<rows;j++)wbox(g,w,0,w.l,y0+j*F,y0+j*F+.9,-.25,-.12,17)}K.m(L.precast,BEIGE,.98);const n=Math.max(1,Math.round(w.l/3.3));for(let i=0;i<=n;i++){const s=w.l*i/n;wbox(g,w,Math.max(0,s-.3),Math.min(w.l,s+.3),y0,T,-.3,.4,7)}}
    K.m(L.precast,BEIGE,1.03);hi?wbev(g,w,-.1,w.l+.1,T,T+cap,-.4,.42,.04):wbox(g,w,-.1,w.l+.1,T,T+cap,-.4,.42,31)}
  roof(K,ring,T+.2,[.5,.49,.47],L.gravel);return T+cap}
function blankBase(K,ring,h,skip){const{g,hi}=K;for(const w of walls(ring)){K.m(L.precast,hex('#bab3a3'));panel(g,w,0,w.l,-3,h);if(!hi)continue;K.m(L.plain,hex('#bab3a3'),.5);for(let s=3;s<w.l-.5;s+=3)wbox(g,w,s-.015,s+.015,-1,h,0,.005,1);K.m(L.precast,BEIGE,1.05);wbev(g,w,-.05,w.l+.05,h-.12,h+.45,-.3,.12,.03);for(let s=4.5;s<w.l-2;s+=9){K.m(L.plain,[.1,.1,.1]);wbox(g,w,s-.12,s+.12,3.5,3.85,0,.2,31);g.m(L.plain,[1,.8,.55],.8,0);panel(g,w,s-.08,s+.08,3.52,3.56,.205)}}roof(K,ring,h,[.55,.53,.5],L.gravel)}
function renGeo(hi,S,p){const K=new Kit(hi,31),{g}=K;blankBase(K,p,8);const y=slabTower(K,p,8,20,2.9,1);K.m(L.precast,BEIGE,.95);const q=inset(p,.5);for(const w of walls(q))panel(g,w,0,w.l,y-1,y+1.6);roof(K,q,y+1.6);if(hi){K.m(L.plain,[.3,.3,.3]);for(const[x,z]of[[0,0],[2,3],[-2,-4]])g.tube([[x,y+1.4,z],[x,y+7,z]],[.05,.03],5)}return K}
function deltaGeo(hi,S,p,parts){const K=new Kit(hi,37),{g,r}=K;blankBase(K,p,9);const y=slabTower(K,parts[0],9,16,3.05,1);K.m(L.precast,BEIGE,.95);const q=inset(parts[0],.45);for(const w of walls(q))panel(g,w,0,w.l,y-1,y+2.2);roof(K,q,y+2.2);
  // green glass corner on the parking side, plant on the podium roof
  const w=walls(p).filter(q=>q.nz>.2).sort((a,b)=>b.l-a.l)[0];if(w)cw(K,w,w.l*.35,w.l*.8,1,6.4,{rows:2,pitch:1.6,z:.06,tint:[.5,.85,.68],clear:.3});plant(K,10,9,-18,8,2.4,5,[.6,.58,.54]);plant(K,8,9,6,5,2,4,[.6,.58,.54]);if(hi&&parts[0]){const f=walls(parts[0]).sort((a,b)=>b.l-a.l)[0];letters(g,f,f.l/2,y-.95,.0001+1.1,'DELTA',{font:'bold',o:.44,depth:.12,col:[.12,.13,.15]})}return K}

// ---------- Nutrien Tower: two blocks of folded sky-blue glass, white fins on the west half, bank podium on the corner, cedar portal on 19th
function nutrienGeo(hi){const K=new Kit(hi,43),{g,r}=K,F=4.15,G=9.4,SKY=[.66,.84,1],GREEN=hex('#3f9a45');
  const skin=(w,y0,rows,k)=>{const T=y0+rows*F,f=(s,y)=>{const u=k>0?s/w.l:1-s/w.l,v=(y-y0)/(T-y0);return w.l<9?0:1.3*Math.max(0,Math.min(1,(v-.08)*.9)-Math.abs(u-.25-.55*v)*1.4)},v=fold(w,f);cw(K,v,0,w.l,y0,T,{rows,pitch:1.5,tint:SKY,clear:.03,vary:.015,fd:.05,folded:true,calm:true});K.m(L.plain,[.35,.4,.44]);wbox(g,w,-.03,w.l+.03,T,T+1.3,-.3,.05,31);return v};
  const tall=box4(-16.5,-17.4,22.9,1.2),low=box4(-18.6,1.2,22.4,18.7),east=box4(22.4,-19.1,31.1,-.4);
  const block=(b,rows,k)=>{for(const n of['S','E','N','W']){const w=b[n];if(b===low&&n==='N'){cw(K,w,0,w.l,G,G+rows*F,{rows,pitch:3,tint:SKY,clear:.03});continue}const v=skin(w,G,rows,k*(n==='N'||n==='S'?1:-1));if(n==='W'||n==='N'&&b===tall||n==='S'&&b===low){const s0=n==='N'?w.l*.45:0,s1=n==='S'?w.l*.5:w.l;fins(K,v,s0,s1,G,G+rows*F,{rows,pitch:1.5,d:.4,t:.04,col:hex('#dfe5e8'),skip:6})}}roof(K,b.ring,G+rows*F+.9,[.6,.61,.62])};
  block(tall,18,1);block(low,15,-1);block(east,16,1);plant(K,2,G+18*F+.9,-8,20,2,9,[.45,.5,.53]);plant(K,2,G+15*F+.9,10,16,1.8,8,[.45,.5,.53]);
  for(const b of[tall,low,east])for(const n of['S','E','N','W']){const w=b[n];K.m(L.panel,BLK,1.6);panel(g,w,0,w.l,-3,.4,.02);cw(K,w,0,w.l,.4,G,{rows:2,pitch:1.6,tint:[.45,.55,.58],clear:.3,vary:.3})}
  // bank at 2nd and 19th: green glass under a black roof edge with a grass-green line, glass rail on the terrace
  const pod=box4(-30.9,-17.3,-16.5,7);for(const n of['S','N','W']){const w=pod[n];K.m(L.granite,[.2,.2,.2]);panel(g,w,0,w.l,-3,.4);cw(K,w,0,w.l,.4,6.4,{rows:2,pitch:1.6,tint:[.45,.95,.6],clear:.45,kind:'work',fd:.12});K.m(L.panel,GREEN,1.1);wbox(g,w,-1.6,w.l+1.6,6.4,6.85,-.2,1.6,31);K.m(L.panel,BLK,1.5);wbox(g,w,-1.7,w.l+1.7,6.85,8.1,-.2,1.7,31);rail(K,w,-1.4,w.l+1.4,8.1,1.4,1.1)}roof(K,pod.ring,8.12,[.45,.45,.45]);
  if(hi){for(const w of[pod.N,pod.W]){const s=w===pod.N?w.l-1.2:2;K.m(L.plain,GREEN,1.25);wbev(g,w,s-1,s+1,4.6,6.6,1.5,1.9,.04);letters(g,w,s,5.15,.95,'TD',{font:'bold',o:1.9,depth:.05,col:[.95,.95,.95],glow:.3})}K.m(L.panel,[.05,.05,.05]);for(let i=0;i<9;i++)g.box(-26.5+i*.9,10.6,-6,.12,.2,8,0,false);for(const x of[-27,-18.8])for(const z of[-9.8,-2.2])g.box(x,8.1,z,.2,2.6,.2)}
  // three-storey portal on 19th Street
  const w=tall.N,q=(s0,s1,o0,o1,y)=>{K.m(L.wood,CEDAR);g.q(w.p(s0,y,o0),w.p(s1,y,o0),w.p(s1,y,o1),w.p(s0,y,o1),DN,s0,o0,s1,o1)};K.m(L.panel,BLK,1.5);wbev(g,w,3,29,10,11.6,-.4,5,.03);for(const s of[3,27.9])wbev(g,w,s,s+1.1,-2,10,0,1.5,.02);q(3.1,28.9,0,4.9,9.98);
  if(hi){for(let i=0;i<9;i++){const a=w.p(4.5+i*2.9,9.96,2.4);g.m(L.plain,[1,.82,.56],.8,0);g.q([a[0]-.8,a[1],a[2]-.05],[a[0]+.8,a[1],a[2]-.05],[a[0]+.8,a[1],a[2]+.05],[a[0]-.8,a[1],a[2]+.05],DN)}letters(g,w,16,10.35,.9,'NUTRIEN TOWER',{font:'bold',o:5.02,depth:.12,col:[.92,.92,.9],glow:.2});doorSet(g,w,13,18,.2,3.4,{o:.14,leaves:4,frame:BLK,r,lit:.7});K.m(L.tyndall,CONC,.85);const e=east.N;wbev(g,e,1,7.6,-1,7,.05,.6,.03);
    for(const[v,s]of[[tall.N,6.5],[tall.S,33]])letters(g,v,s,G+18*F-3.4,2.5,'Nutrien',{font:'bold',o:.35,depth:.2,col:hex('#1f3a33'),glow:.12})}
  return K}

const GEO={nutrien:nutrienGeo,remai:remaiGeo,alt:altGeo,no1:no1Geo,eastTower:eastGeo,renaissance:renGeo,radisson:deltaGeo};
export const riverGroup=(key,site)=>()=>{const M=materials(),out=new THREE.Group(),lod=new THREE.LOD();out.name=key;lod.name=key+'-lod';const far=ENV.quality>0?430:210;
  for(const[hi,d]of[[true,0],[false,far]]){const K=GEO[key](hi,site,site.p,site.parts),m=new THREE.Mesh(K.g.build(),M.arch);m.name=key+(hi?'-near':'-far');m.castShadow=m.receiveShadow=true;if(K.c.i){const c=new THREE.Mesh(K.c.build(),M.glassClear);c.name=key+'-rails';c.renderOrder=2;m.add(c)}lod.addLevel(m,d,.04)}
  out.add(lod);return out};

// ---------- the river front below the Remai: walk edge, seat blocks, riprap, amphitheatre, spray park, shade sails, Market Square lamps. Looks only, nothing here is solid.
const WALK=[[-441,869],[-428,869],[-389.5,864],[-363,867.5],[-335,867],[-324,866],[-284,858],[-262,853],[-252.5,852],[-227.5,854],[-198,860],[-188,857]];
export function riverFront(world){const T=(x,z)=>world.terrain(x,z),OX=-300,OZ=840,out=new THREE.Group(),lod=new THREE.LOD();out.name='riverfront';
  for(const[hi,far]of[[true,0],[false,ENV.quality>1?170:110]]){const K=new Kit(hi,77),{g,r}=K,P=(x,z,h=0)=>[x-OX,T(x,z)+h,z-OZ],GR=hex('#b9b1a4'),PALE=hex('#cbc5b8');
    // a block that sits on the slope, long side along yaw
    const block=(x,z,sx,h,sz,yaw,b=.03)=>{const y=T(x,z);g.gy=y;hi?g.bbox(x-OX,y-.35,z-OZ,sx,h+.35,sz,b,yaw):g.bbox(x-OX,y-.35,z-OZ,sx,h+.35,sz,.001,yaw)};
    const rock=(x,z,s,c,sq=.62)=>{const y=T(x,z);g.gy=y-.3;g.m(L.granite,mul3(c,.78+r()*.45),0,1);const a=r()*6.28,lx=s*(.42+r()*.2),lz=s*(.34+r()*.16),h=s*sq*(.85+r()*.4),n=hi?6:5,V=[[],[],[]];for(let i=0;i<n;i++){const t=a+(i+(r()-.5)*.5)/n*6.28319,m=.86+r()*.28;for(const[k,q,v]of[[0,.95,-.25],[1,1.02,.38+r()*.2],[2,.56+r()*.14,.86+r()*.2]]){const u=Math.cos(t-a)*lx*q*m,w=Math.sin(t-a)*lz*q*m;V[k].push([x-OX+u*Math.cos(a)-w*Math.sin(a),y+h*v,z-OZ+u*Math.sin(a)+w*Math.cos(a)])}}
      const top=[x-OX,y+h*(1+r()*.12),z-OZ];for(let i=0;i<n;i++){const j=(i+1)%n,p=V[0][i],q=V[0][j],o=[(p[0]+q[0])/2-x+OX,.15,(p[2]+q[2])/2-z+OZ];g.q(p,q,V[1][j],V[1][i],o,0,0,lx,h*.6);g.q(V[1][i],V[1][j],V[2][j],V[2][i],[o[0],lx*.7,o[2]],0,0,lx,h*.5);g.q(V[2][i],V[2][j],top,top,UP,0,0,lx,lx*.6)}};
    const sheet=(cx,cz,rx,rz,dy,wob=0,n=hi?26:12,yaw=0)=>{const R=hi?4:2,q=(k,i)=>{const a=i/n*6.28319,m=k/R*(1+wob*(Math.sin(a*3+cx)*.6+Math.sin(a*5+cz)*.4)),u=Math.cos(a)*rx*m,v=Math.sin(a)*rz*m,x=cx+u*Math.cos(yaw)-v*Math.sin(yaw),z=cz+u*Math.sin(yaw)+v*Math.cos(yaw);return[P(x,z,dy),u,v]};g.gy=T(cx,cz)-.5;for(let k=0;k<R;k++)for(let i=0;i<n;i++){const a=q(k,i),b=q(k+1,i),c=q(k+1,i+1),d=q(k,i+1);g.q(a[0],b[0],c[0],d[0],UP,a[1],a[2],c[1],c[2])}};
    const arc=(cx,cz,R,w,h,a0,a1)=>{const n=Math.max(2,Math.round((a1-a0)*R/(hi?.8:4)));for(let i=0;i<n;i++){const a=a0+(a1-a0)*(i+.5)/n;block(cx+Math.cos(a)*R,cz+Math.sin(a)*R,(a1-a0)*R/n+(hi?.01:.2),h,w,-a-Math.PI/2,.025)}};
    // along the walk: seat blocks on the river side, a low lit wall on the land side, granite riprap down to the water
    let L0=0;for(let i=1;i<WALK.length;i++){const[ax,az]=WALK[i-1],[bx,bz]=WALK[i],l=Math.hypot(bx-ax,bz-az),dx=(bx-ax)/l,dz=(bz-az)/l,yaw=-Math.atan2(dz,dx);
      for(let t=2.5;t<l;t+=5){const x=ax+dx*t-dz*4.3,z=az+dz*t+dx*4.3;if(world.terrain(x,z)<1)continue;K.m(L.concrete,PALE,.88+r()*.12);block(x,z,2.4,.5,.72,yaw,.04)}
      const x0=Math.min(ax,bx);if(x0>-364&&x0<-195)for(let t=1;t<l;t+=2){const x=ax+dx*t+dz*4.1,z=az+dz*t-dx*4.1;if(x>-296&&x<-279||x>-345&&x<-337||x<-360)continue;K.m(L.concrete,PALE,.92);block(x,z,2.02,.5,.42,yaw,.03);if(hi&&(t|0)%4===1){const p=P(x-dz*.215,z+dx*.215,.26);g.m(L.plain,[1,.86,.62],.35,0);const e=.11;g.q([p[0]-dx*e,p[1]-e,p[2]-dz*e],[p[0]+dx*e,p[1]-e,p[2]+dz*e],[p[0]+dx*e,p[1]+e,p[2]+dz*e],[p[0]-dx*e,p[1]+e,p[2]-dz*e],[-dz,0,dx])}}
      const st=hi?.86:2.1;for(let t=st/2;t<l;t+=st)for(let o=5.1;o<24;o+=st*.86){const x=ax+dx*(t+(r()-.5)*st*.7)-dz*(o+(r()-.5)*.5),z=az+dz*t+dx*(o+(r()-.5)*.5),y=world.terrain(x,z);if(y<-.45||y>4.2)break;rock(x,z,st*(1.05+r()*.55),r()<.12?[.42,.31,.25]:[.44,.41,.36],.5)}L0+=l}
    // tan boulders along the river side of Spadina Crescent
    for(let x=-284;x<-166;x+=4.6+r()*2.2){const k=(x+287.3)/128.4,z=(x<-213?806.7-(x+287.3)*.012:805.8-(x+213)*.37)+7+r();if(!world.isWater(x,z))rock(x,z,1.0+r()*.7,[.52,.42,.32],.78)}
    // amphitheatre: pale blue round stage, five rows of concrete seats in the bank, a stair with steel rails up the middle
    {const cx=-276,cz=841;K.m(L.concrete,PALE,.72);sheet(cx,cz,7.3,7.3,.07);K.m(L.concrete,hex('#8fb0c2'),.72);sheet(cx,cz,6.3,6.3,.085);
      for(let i=0;i<5;i++)for(const[a,b]of[[3.25,4.71-1.35/(8.2+i*1.55)],[4.71+1.35/(8.2+i*1.55),6.15]]){K.m(L.concrete,PALE,.86+r()*.1);arc(cx,cz,8.2+i*1.55,i<2?1.1:.55,.40,a,b)}
      K.m(L.concrete,CONC,.95);for(let i=0;i<(hi?20:7);i++){const d=hi?.4:1.15,z=cz-7.4-i*d;block(cx,z,2.3,.07,d+.02,0,.012)}
      if(hi){g.m(L.plain,[.42,.44,.46],0,.2);for(const s of[-1.1,1.1]){const q=[];for(let i=0;i<=5;i++){const z=cz-7.6-i*1.55;q.push(P(cx+s,z,.95));g.gy=T(cx+s,z);g.tube([P(cx+s,z,-.1),P(cx+s,z,.95)],[.022],7,false)}g.tube(q,[.024],7)}}}
    // spray park: the river valley in coloured concrete, boulders to sit on, thin spray posts
    {const cx=-317,cz=840.5;for(const[x,z,a,b,c,y,w]of[[cx,cz,20.5,10,'#a9a596',.03,-.1],[cx-7,cz-1,8.5,5.6,'#7fa394',.042,.35],[cx+2,cz-.5,7,4.6,'#b8936c',.05,-.3],[cx+9.5,cz+.5,6,4.2,'#9a9c98',.046,.5],[cx-1,cz+1.8,4.4,2.4,'#a5634b',.058,.2],[cx-8,cz+.6,3.6,2.1,'#c6b48f',.058,-.4],[cx+10,cz-1,3.0,1.7,'#86a7a8',.058,.4]]){K.m(L.concrete,hex(c),.66);sheet(x,z,a,b,y,a<17?.16:.07,hi?34:14,w)}
      for(let i=0;i<9;i++){const a=i*.7+.3;rock(cx+Math.cos(a)*(15+r()*2),cz+Math.sin(a)*(7+r()),.7+r()*.5,[.52,.44,.40],.6)}
      if(hi)for(const[x,z,h]of[[-6,-1,1.25],[-3.5,1.6,1.1],[-.5,-2,1.3],[2.6,.8,1.2],[5.2,-1.4,1.15],[7.8,1.5,1.3],[-9.5,1.2,1.2]]){g.m(L.plain,hex('#c8452a'),0,.2);g.gy=T(cx+x,cz+z);g.tube([P(cx+x,cz+z,-.05),P(cx+x,cz+z,h),P(cx+x+.18,cz+z,h+.13),P(cx+x+.32,cz+z,h+.02)],[.034],8)}}
    // stacked concrete terraces between the Sugar Shack and the walk
    for(const[x,z,l,a]of[[-352,858.6,9,-.05],[-306,853,8,.2],[-240,846.5,10,-.03]])for(let i=0;i<3;i++){K.m(L.concrete,PALE,.9+r()*.08);const c=Math.cos(a),s=Math.sin(a);block(x-s*-i*-.9,z-i*.9,l-i*1.2,.42+i*.10,.86,-a,.03)}
    // two square shade sails, blue, white and yellow, high and low corners in turn
    for(const[x,z,a]of[[-307,857.5,.35],[-236,849.5,.12]]){const c=[0,1,2,3].map(i=>{const t=a+.785+i*1.5708,q=P(x+Math.cos(t)*3.7,z+Math.sin(t)*3.7,0),h=T(x,z)+(i&1?2.7:4.1);g.gy=q[1];g.m(L.plain,WHITE,0,.2);g.tube([[q[0],q[1]-.2,q[2]],[q[0]+Math.cos(t)*.25,h+.1,q[2]+Math.sin(t)*.25]],[.075,.06],hi?9:5);return[q[0],h,q[2]]}),m=[x-OX,T(x,z)+3.35,z-OZ];c.forEach((p,i)=>{const q=c[(i+1)%4],e=[(p[0]+q[0])/2*.88+m[0]*.12,(p[1]+q[1])/2,(p[2]+q[2])/2*.88+m[2]*.12];for(const[u,v,k]of[[p,e,i&1?'#f0b929':'#1f56a8'],[e,q,i&1?'#1f56a8':'#efeeea']]){g.m(L.plain,hex(k),0,.6);g.q(u,v,m,m,UP);g.q(u,v,m,m,DN)}})}
    // Market Square: two rows of black lantern lamps, slat benches
    for(let i=0;i<4;i++)for(const s of[0,1]){const x=-601+i*7,z=657.5+s*6.5,p=P(x,z);g.gy=p[1];g.m(L.plain,[.035,.037,.04],0,.2);g.lathe(p[0],p[1]-.05,p[2],[[.17,0],[.17,.12],[.11,.2],[.09,.6],[.055,.7],[.045,3.1],[.1,3.16],[.1,3.22]],hi?12:5);g.m(L.plain,[.93,.91,.85],.3,.2);g.lathe(p[0],p[1]+3.17,p[2],[[.08,0],[.17,.12],[.19,.26],[.14,.42],[.03,.5]],hi?14:6);if(hi&&(i+s)&1){g.m(L.plain,[.05,.05,.052],0,.6);for(const o of[-.17,-.06,.05,.16])g.bbox(p[0]+2.4,p[1]+.42,p[2]+o,1.8,.035,.085,.008);for(const o of[.18,.27,.36])g.bbox(p[0]+2.4,p[1]+.16+o*1.6+.2,p[2]+.24,1.8,.075,.03,.008);for(const o of[-.8,.8])g.bbox(p[0]+2.4+o,p[1]-.05,p[2]+.03,.05,.48,.42,.008)}}
    const m=new THREE.Mesh(g.build(),materials().arch);m.name='riverfront'+(hi?'':'-far');m.castShadow=hi;m.receiveShadow=true;lod.addLevel(m,far,.06)}
  lod.position.set(OX,0,OZ);out.add(lod);return out}
