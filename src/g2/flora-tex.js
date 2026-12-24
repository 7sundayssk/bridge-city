// Leaf sprays, bark, flowers and grass tufts: every plant texture is drawn here once at boot, twice over:
// colour + cut-out into one array texture, leaf tilt + depth into a second one. Seasons redraw the same twigs.
import * as THREE from 'three/webgpu';
import {work} from './pool.js';
export const rnd=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
// layer ids. x = twig seen up close, x+1 = a whole bough for the middle distance
export const Y={elm:0,elm2:1,elmC:2,ash:3,ashC:4,maple:5,mapleC:6,poplar:7,poplarC:8,aspen:9,aspenC:10,willow:11,willowC:12,crab:13,crabC:14,lilac:15,lilacC:16,dogwood:17,hedge:18,spruce:19,spruceC:20,pine:21,pineC:22,cedar:23,
  flowerA:24,flowerB:25,flowerC:26,flowerD:27,tuft:28,seed:29,barkElm:30,barkAsh:31,barkPale:32,barkSpruce:33,barkPine:34,barkYoung:35};
export const NL=36,BARK0=30;
// Everything in here runs on another core (pool.js) while the game goes on loading: no outside names, only what comes in through the brackets.
function paintPlants({win,n,NL,BARK0,Y}){
const TAU=Math.PI*2,{sin,cos,min,max,abs,floor,hypot,PI,sqrt,exp}=Math;
const rnd=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const cl=(v,a=0,b=1)=>v<a?a:v>b?b:v;
const rgb=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
// Draws in unit card space (0,0 top left, base of the twig at .5,1) into both sheets, turning the leaf normals with the card.
class Pen{
  constructor(n,m){const mk=k=>{let c;if(typeof document==='undefined')c=new OffscreenCanvas(k,k);else{c=document.createElement('canvas');c.width=c.height=k}const g=c.getContext('2d',{willReadFrequently:true});g.lineCap='round';g.lineJoin='round';return g};this.n=n;this.m=m;this.c=mk(n);this.d=mk(m);this.x=0;this.y=0;this.r=0;this.s=1;this.st=[];this.puff=.55;this.sh=1;this.dep=1}
  clear(){this.c.clearRect(0,0,this.n,this.n);this.d.clearRect(0,0,this.m,this.m);this.x=this.y=this.r=0;this.s=1;this.st.length=0;this.sh=this.dep=1}
  push(x,y,r,s,sh=1,dep=1){this.st.push([this.x,this.y,this.r,this.s,this.sh,this.dep]);const[X,Y]=this.at(x,y);this.x=X;this.y=Y;this.r+=r;this.s*=s;this.sh*=sh;this.dep*=dep}
  pop(){[this.x,this.y,this.r,this.s,this.sh,this.dep]=this.st.pop()}
  at(x,y){const c=cos(this.r)*this.s,s=sin(this.r)*this.s;return[this.x+x*c-y*s,this.y+x*s+y*c]}
  col(c,k=1){k*=this.sh;return`rgb(${cl(c[0]*k,0,255)|0},${cl(c[1]*k,0,255)|0},${cl(c[2]*k,0,255)|0})`}
  nrm(nx,ny,X,Y,dep=1){const c=cos(this.r),s=sin(this.r);let x=nx*c+ny*s,y=-nx*s+ny*c;x+=(X-.5)*this.puff*1.3;y+=(.5-Y)*this.puff;const l=max(1,hypot(x,y)*1.05);return`rgb(${127.5+127.5*x/l|0},${127.5+127.5*y/l|0},${cl(dep*this.dep)*255|0})`}
  poly(p,col,k,nx,ny,dep){for(const[g,n,a]of[[this.c,this.n,0],[this.d,this.m,1]]){g.beginPath();let X=0,Y=0;for(let i=0;i<p.length;i+=2){const q=this.at(p[i],p[i+1]);X+=q[0];Y+=q[1];i?g.lineTo(q[0]*n,q[1]*n):g.moveTo(q[0]*n,q[1]*n)}g.closePath();const N=p.length/2;const st=a?this.nrm(nx,ny,X/N,Y/N,dep):this.col(col,k);g.fillStyle=st;g.fill();if(a){g.strokeStyle=st;g.lineWidth=1.2;g.stroke()}}}
  line(x,y,u,v,w,col,k=1,dep=.7){const a=this.at(x,y),b=this.at(u,v);const L=hypot(b[0]-a[0],b[1]-a[1])||1,nx=0,ny=0;for(const[g,n,q]of[[this.c,this.n,0],[this.d,this.m,1]]){g.strokeStyle=q?this.nrm(nx,ny,a[0],a[1],dep):this.col(col,k);g.lineWidth=max(q?1:.9,w*this.s*n);g.beginPath();g.moveTo(a[0]*n,a[1]*n);g.lineTo(b[0]*n,b[1]*n);g.stroke()}}
  dot(x,y,r,col,k=1,nx=0,ny=0,dep=1){const a=this.at(x,y);for(const[g,n,q]of[[this.c,this.n,0],[this.d,this.m,1]]){g.fillStyle=q?this.nrm(nx,ny,a[0],a[1],dep):this.col(col,k);g.beginPath();g.arc(a[0]*n,a[1]*n,max(.6,r*this.s*n),0,TAU);g.fill()}}
}
// one leaf: two folded halves with their own tilt, a paler midrib, side veins when large enough
const PROFILE={ovate:t=>Math.pow(sin(PI*Math.pow(t,.78)),.86)*(1.16-.5*t),lance:t=>Math.pow(sin(PI*Math.pow(t,.86)),1.05),heart:t=>Math.pow(sin(PI*Math.pow(t,.52)),.8)*(1.12-.42*t),round:t=>Math.pow(sin(PI*Math.pow(t,.7)),.62)*(1.06-.24*t),strap:t=>Math.pow(sin(PI*t),.55)};
function leaf(P,r,x,y,a,L,o,k,dep){
  const W=L*o.w*(.82+.36*r()),f=PROFILE[o.shape],N=o.n||9,c=o.col[min(3,r()*4|0)],pit=(r()-.5)*1.1,rl=(r()-.5)*1.2,sx=sin(a),sy=-cos(a),cv=(r()-.5)*.22*L;
  const pt=(t,s)=>{const w=W*f(t)*s*(o.serr?(1+o.serr*((t*N*2|0)%2?-1:.6)):1),b=cv*sin(t*PI);return[x+sx*L*t-sy*(w+b),y+sy*L*t+sx*(w+b)]};
  for(const s of[-1,1]){const p=[x,y];for(let i=1;i<N;i++)p.push(...pt(i/N,s));p.push(...pt(1,0));if(o.lobe)for(let i=0;i<p.length;i+=2);
    // fold: each half leans away from the midrib; tilt: the whole leaf hangs its own way
    const fx=-sy*s*.42+sx*pit-sy*rl*.5,fy=-(sx*s*.42)-sy*pit-sx*rl*.5;P.poly(p,c,k*(s<0?.93:1.06)*(.9+.2*r()),fx,fy,dep)}
  if(P.s*L*P.n>9){P.line(x,y,x+sx*L*.9,y+sy*L*.9,L*.028,o.rib||[176,184,116],k*.82,dep);if(P.s*L*P.n>26)for(let i=2;i<7;i++)for(const s of[-1,1]){const t=i*.115,q=pt(min(.97,t+.17),s*.82);P.line(x+sx*L*t,y+sy*L*t,q[0],q[1],L*.012,o.rib||[160,170,100],k*.7,dep)}}
}
const SP={ // l = leaf length as a share of the card, w = half width / length
  elm:{shape:'ovate',l:.105,w:.29,serr:.10,lat:11,per:9,spread:1,col:['#3b5020','#485e27','#587030','#6a803b'],wood:'#4c4236'},
  ash:{shape:'lance',l:.094,w:.18,serr:.04,compound:7,lat:7,per:3.3,spread:1,col:['#43572a','#526a30','#637b3a','#768c48'],wood:'#645c4c'},
  maple:{shape:'ovate',l:.105,w:.27,serr:.2,compound:5,lat:7,per:3.4,spread:1,col:['#4a5e2b','#5a7034','#6c813f','#83954f'],wood:'#5d5a41'},
  poplar:{shape:'heart',l:.10,w:.46,serr:.05,lat:10,per:7,spread:.95,pet:.6,col:['#3f5628','#4f6931','#617c3c','#7b9150'],wood:'#6b6450'},
  aspen:{shape:'round',l:.074,w:.47,serr:.04,lat:11,per:9,spread:.9,pet:.75,col:['#4c6231','#5d763b','#718a49','#8a9f5d'],wood:'#8b8a70'},
  willow:{shape:'lance',l:.125,w:.105,lat:12,per:12,spread:.72,droop:1,col:['#53663b','#65784a','#7a8c5c','#93a077'],wood:'#8a7a4a'},
  crab:{shape:'ovate',l:.082,w:.29,serr:.1,lat:10,per:8,spread:1,fruit:1,col:['#394c24','#475b2b','#576c35','#698043'],wood:'#54433a'},
  lilac:{shape:'heart',l:.115,w:.37,lat:9,per:7,spread:1,col:['#35502b','#415e32','#50703c','#628048'],wood:'#5b5347'},
  dogwood:{shape:'ovate',l:.12,w:.27,lat:9,per:7,spread:.9,col:['#465e30','#56703a','#698547','#7f9757'],wood:'#8c3427'},
  hedge:{shape:'round',l:.058,w:.37,lat:15,per:12,spread:1.15,col:['#374b25','#445b2c','#536c36','#668043'],wood:'#54493c'}};
for(const k in SP){const s=SP[k];s.col=s.col.map(rgb);s.wood=rgb(s.wood);s.rib=s.col[3].map((v,i)=>v*[1.25,1.18,1.2][i])}
const SNOW=[232,239,247],SNOWD=[178,194,216];
function spray(P,r,o,win,dens=1){
  const lean=(r()-.5)*.13,dr=o.droop||0,tw=(x,y,u,v,w,dep=.75)=>{P.line(x,y,u,v,w,o.wood,win?.82:.95,dep);if(win){const hz=abs(u-x)/(hypot(u-x,v-y)+1e-6);if(r()<.10+.42*hz){const f0=r()*.3,f1=.6+r()*.4;P.line(x+(u-x)*f0,y+(v-y)*f0-w*.5,x+(u-x)*f1,y+(v-y)*f1-w*.5,w*(.45+hz*.35),SNOW,.92,1)}}};
  const stem=t=>[.5+lean*sin(t*2.4)+.012*sin(t*9),.995-.76*t];for(let i=0;i<10;i++)tw(...stem(i/10),...stem((i+1)/10),.0125*(1-i*.075));
  const L=[];const nl=max(4,o.lat*dens|0);
  for(let i=0;i<nl+2;i++){const t=.1+.86*(i+.4*r())/nl;if(t>.99)continue;const sg=i%2?1:-1,[x,y]=stem(t);const len=(.13+.31*sin(PI*min(1,t*.86+.12)))*(.75+.4*r())*o.spread,a=sg*(.62+.5*r())*(1-.45*t)+(dr?sg*.5:0);
    let px=x,py=y,aa=a;const seg=5;const pts=[[x,y]];for(let k=1;k<=seg;k++){aa+=(r()-.5)*.24+(dr?sg*.17:-sg*.045);px+=sin(aa)*len/seg;py-=cos(aa)*len/seg;pts.push([cl(px,.03,.97),cl(py,.03,.97),aa])}
    L.push({pts,sg,t,b:.76+.42*r()})}
  // back leaves dark, front leaves bright: three passes give the spray depth
  if(win){const fine=(x,y,g,l,w,d)=>{const m=3;let u=x,v=y,a=g;for(let k=0;k<m;k++){a+=(r()-.5)*.35+(dr?.12*sin(a):-.05*sin(a));const U=cl(u+sin(a)*l/m,.01,.99),V=cl(v-cos(a)*l/m,.01,.99);P.line(u,v,U,V,w*(1-k*.18),o.wood,.8+.35*r(),d?.95:.8);if(d&&r()<.62)fine(U,V,a+(r()<.5?-1:1)*(.4+.4*r()),l*.55,w*.72,d-1);u=U;v=V}};
    for(const q of L)for(let k=1;k<q.pts.length;k++){const a=q.pts[k-1],b=q.pts[k];tw(a[0],a[1],b[0],b[1],.0064-.0008*k);for(let j=0;j<3;j++){const f=r();fine(a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,b[2]+(j%2?1:-1)*(.32+r()*.5),.07+r()*.09,.0034,1)}}
    if(o.fruit)for(let i=0;i<16;i++){const q=L[r()*L.length|0],b=q.pts[1+(r()*5|0)];P.dot(b[0]+(r()-.5)*.03,b[1]+.02,.0085,[112,32,26],.9+r()*.3)}return}
  for(let pass=0;pass<3;pass++){const kk=[.56,.82,1.05][pass],dep=[.42,.74,1][pass];
    for(const q of L){if(pass===1)for(let k=1;k<q.pts.length;k++){const a=q.pts[k-1],b=q.pts[k];tw(a[0],a[1],b[0],b[1],.008-.001*k)}
      const n=max(2,(o.per*dens)/(pass===2?2.4:2.0)|0);for(let k=0;k<=n;k++){const f=(k+r()*.8)/(n+.6),u=f*(q.pts.length-1),i=min(q.pts.length-2,u|0),a=q.pts[i],b=q.pts[i+1],x=a[0]+(b[0]-a[0])*(u-i),y=a[1]+(b[1]-a[1])*(u-i),A=b[2];const s=(k+pass)%2?1:-1;let g=k===n?A:A+s*(.55+r()*.75);if(dr)g+=(PI*.9*Math.sign(g||1)-g)*.35;
        const l=o.l*(.72+.5*r())*(1-.25*f);if(o.compound){const R=l*1.9,m=o.compound,ex=sin(g)*R,ey=-cos(g)*R;P.line(x,y,x+ex,y+ey,.0038,o.rib,.8*kk,dep);for(let j=0;j<m;j++){const h=(j>>1)/((m-1)/2),sd=j%2?1:-1,tip=j===m-1,z=tip?1:.32+.62*h;leaf(P,r,x+ex*z,y+ey*z,tip?g:g+sd*(.78+r()*.3),l*(.72+.3*r()),o,kk*q.b*(.88+.24*r()),dep)}}
        else{const e=(o.pet||.18)*l;leaf(P,r,cl(x+sin(g)*e,.05,.95),cl(y-cos(g)*e,.05,.95),g+(r()-.5)*.5,l,o,kk*q.b*(.88+.24*r()),dep)}}}
    if(pass){const[x,y]=stem(.97);for(let k=-1;k<2;k++)if(o.compound){for(let j=0;j<3;j++)leaf(P,r,x+k*.02,y,k*.7+(j-1)*.5,o.l,o,kk,dep)}else leaf(P,r,x,y+.02,k*.75+(r()-.5)*.3,o.l,o,kk,dep)}}
  if(o.fruit)for(let i=0;i<13;i++){const q=L[r()*L.length|0],b=q.pts[1+(r()*5|0)],x=b[0]+(r()-.5)*.05,y=b[1]+.02+r()*.02;P.dot(x,y,.0105,[134,44,30],.8+r()*.4,0,0,.9);P.dot(x-.003,y-.003,.003,[220,150,110],1,0,0,1)}
}
// a bough of many twigs: same leaves, half the size, so colour and grain agree when the models swap
function bough(P,r,o,win,draw){
  const N=win?16:20,z=win?.42:.34,D=[];for(let i=0;i<N;i++){const f=(i+.5)/N,q=sqrt(f),a=i*2.39996+.6,u=sin(a)*q*.40,v=cos(a)*q*.40;D.push([.5+u,.50-v,atan2(u,v+.62)*.95+(r()-.5)*.55])}
  D.sort((p,q)=>q[1]-p[1]+(r()-.5)*.5);if(!win)for(const[x,y,a]of D)P.line(.5,.99,x-sin(a)*z*.3,y+cos(a)*z*.3,.007,o.wood,.66,.4);else for(const[x,y,a]of D)P.line(.5,.99,x-sin(a)*z*.45,y+cos(a)*z*.45,.0065,o.wood,.8,.5);
  D.forEach(([x,y,a],i)=>{const f=i/N,k=f<.35?.62:.80+.24*f;P.push(x,y,a,z*(.86+.28*r()),k,f<.35?.5:.75+.25*f);P.push(-.5,-.52,0,1);draw();P.pop();P.pop()})}
const {atan2}=Math;
const SC=['#212e1f','#2c3d29','#3b5035','#536a47'].map(rgb),PC=['#33442a','#435636','#566a45','#6e8158'].map(rgb),CC=['#2b3c22','#384b2a','#485d35','#5b7244'].map(rgb);
// a flat spruce frond: shoots leave the stem in pairs, each one a bottle brush of short needles, with air between them
function spruceTwig(P,r,win,dens=1){const wood=[74,58,42];const nd=(x,y,a,l,k,dep)=>P.line(x,y,x+sin(a)*l,y-cos(a)*l,.0026,SC[min(3,r()*4|0)],k,dep);
  const shoot=(x,y,a,L,k,dep)=>{const n=max(6,(L*210*dens)|0);let px=x,py=y;const bow=(r()-.5)*.5,at=f=>[x+sin(a+bow*f*.5)*L*f,y-cos(a+bow*f*.5)*L*f];const[ex,ey]=at(1);P.line(x,y,...at(.5),.0052,wood,k*.8,dep*.7);P.line(...at(.5),ex,ey,.0044,SC[1],k*.8,dep*.7);
    for(let i=0;i<n;i++){const f=(i+r())/n;[px,py]=at(f);const A=a+bow*f,l=.0155+.006*r(),q=k*(.72+.5*r())*(.86+.24*f);nd(px,py,A+.55+r()*.75,l,q,dep);nd(px,py,A-.55-r()*.75,l,q,dep)}for(let i=0;i<4;i++)nd(ex,ey,a+bow+(i-1.5)*.35,.017,k*1.2,dep);
    if(win&&r()<.8){const m=3+L*30|0;for(let i=0;i<m;i++){const[u,v]=at(.05+.85*r()),w=.008+.010*r();P.dot(u,v+.004,w,SNOWD,.94,0,-.4,.8);P.dot(u,v-.003,w*.9,SNOW,1,0,.5,1)}}};
  P.line(.5,1,.5,.10,.011,wood,.8,.4);for(let pass=0;pass<2;pass++){const n=max(5,(pass?15:9)*(dens<1?.75:1)|0);for(let i=0;i<n;i++)for(const sg of[-1,1]){const t=(i+.25+.5*r())/n,y=.96-.80*t,L=(.36*pow(1-t,.75)+.075)*(.74+.4*r())*(t<.12?.7:1),a=sg*(.92+.22*r())*(1-.28*t),k=pass?1:.55,dep=pass?.95:.4,ex=sin(a)*L,ey=-cos(a)*L;shoot(.5,y,a,L,k,dep);const m=L*11|0;for(let j=1;j<=m;j++){const f=(j+.2*r())/(m+.6),s=(j%2?1:-1);if(r()<.9)shoot(.5+ex*f,y+ey*f,a+s*(.62+.2*r()),(.055+.05*r())*(1.15-f*.5),k*(.9+.2*r()),dep)}}}shoot(.5,.20,0,.16,1.05,1)}
const {pow}=Math;
function pineTuft(P,r,win,short=false){const wood=short?[74,56,40]:[104,76,50];for(let pass=0;pass<3;pass++){const N=[7,8,7][pass],k=[.58,.84,1.06][pass],dep=[.4,.75,1][pass];for(let i=0;i<N;i++){const a=((i*.618+pass*.27)%1-.5)*2.7,R=.10+.30*sqrt((i*.41+pass*.3)%1),x=.5+sin(a)*R*1.05,y=.62-cos(a)*R;if(pass<2)P.line(short?x*.45+.275:.5,short?y*.45+.528:.96,x,y,short?.009:.013,wood,k,.5);const n=win?58:72;for(let j=0;j<n;j++){const b=a*.5+(j/n-.5)*4.6+(r()-.5)*.2,L=.085+.05*r();P.line(x,y,x+sin(b)*L,y-cos(b)*L,.0034,PC[min(3,r()*4|0)],k*(.8+.4*r()),dep)}if(win&&pass&&r()<.8)for(let j=0;j<9;j++){const u=x+(r()-.5)*.11,v=y+(r()-.5)*.05-.01;P.dot(u,v+.008,.021,SNOWD,.95,0,-.4,.8);P.dot(u,v,.019,SNOW,1,0,.5,1)}}}}
function cedarFan(P,r,win){const fan=(x,y,a,L,k,dep,d)=>{if(L<.018)return;const ex=x+sin(a)*L,ey=y-cos(a)*L;P.line(x,y,ex,ey,.011-.002*d,CC[min(3,r()*4|0)],k*(.85+.3*r()),dep);const n=d<2?5:3;for(let i=1;i<=n;i++){const f=i/(n+.4),s=i%2?1:-1;fan(x+(ex-x)*f,y+(ey-y)*f,a+s*(.45+.25*r()),L*(.52-.12*f),k,dep,d+1)}};for(let p=0;p<3;p++)for(let i=0;i<7;i++){const a=((i*.618+p*.2)%1-.5)*2.3;fan(.5+sin(a)*.04,.97-r()*.35,a*.8,.42+.16*r(),[.55,.82,1.06][p],[.4,.75,1][p],0)}if(win)for(let i=0;i<34;i++){const x=.16+.68*r(),y=.10+.62*r(),w=.006+.012*r()*r();for(let j=0;j<4;j++){const u=x+(r()-.5)*.05,v=y+(r()-.5)*.016;P.dot(u,v+.004,w,SNOWD,.95,0,-.3,.8);P.dot(u,v,w*.9,SNOW,1,0,.5,1)}}}
function flower(P,r,i,win){ // bedding plants: petunia mounds, marigold, salvia spikes, silver foliage
  const G=[[62,86,42],[74,100,48],[90,116,58],[52,72,36]];if(win){for(let j=0;j<26;j++){const x=.2+.6*r(),h=.15+.35*r();P.line(x,1,x+(r()-.5)*.2,1-h,.006,[112,92,66],.7+.4*r())}return}
  const o={shape:i===3?'strap':'ovate',l:.13,w:i===3?.1:.3,col:i===3?[[126,138,118],[146,156,134],[168,176,154],[108,122,100]]:G,rib:[130,150,90]};for(let p=0;p<3;p++)for(let j=0;j<26;j++){const x=.08+.84*r(),y=1-.60*r()*(1-1.3*abs(x-.5));leaf(P,r,x,y,(x-.5)*2+(r()-.5)*1.6,o.l*(.7+.6*r()),o,[.5,.78,1][p],[.35,.7,1][p])}
  const pet=(x,y,R,c,n,k,ce)=>{const q=r()*TAU;for(let j=0;j<n;j++){const a=q+j*TAU/n;leaf(P,r,x,y,a,R*(.9+.2*r()),{shape:'round',l:R,w:.44,n:7,col:[c,c,c,c],rib:c.map(v=>v*.82)},k*(.86+.2*r()),1)}P.dot(x,y,R*.22,ce,1,0,.2,1)};
  const C=[[[196,62,122],[224,214,222],[150,52,142]],[[226,140,30],[232,176,44],[196,74,26]],[[86,70,160],[112,92,184],[150,38,48]],[[214,206,190],[214,206,190],[190,150,176]]][i];
  if(i===2)for(let j=0;j<17;j++){const x=.12+.76*r(),y=.62-.2*r(),h=.30+.16*r(),c=C[j%7===0?1:0];for(let k=0;k<26;k++){const f=k/26;P.dot(x+(r()-.5)*.045*(1-f*.7)+(x-.5)*f*.2,y-h*f,.0125*(1-f*.5),c,.72+.5*r(),(r()-.5),.3,1)}}
  else for(let j=0;j<(i===3?9:24);j++){const x=.1+.8*r(),y=.86-.62*r()*(1-1.2*abs(x-.5));pet(x,y,i===1?.042:.052,C[j%5===0?1:j%11===0?2:0],i===1?9:5,.78+.3*r(),i===1?[150,86,16]:[240,226,150])}}
function tuft(P,r,win,seed){const G=win?[[150,122,78],[176,148,98],[196,170,120],[128,102,64]]:[[88,96,50],[112,112,62],[140,128,82],[164,146,100]];for(let i=0;i<190;i++){const x=.5+(r()-.5)*.52*(.4+r()),h=(.42+.55*r()*r())*(1-abs(x-.5)*.6),dx=(x-.5)*1.1+(r()-.5)*.28,w=.0030+.0036*r(),k=.6+.55*i/150,b=dx*.35;const c=G[min(3,r()*4|0)];const p=[];for(let j=0;j<=6;j++){const t=j/6;p.push(x+dx*t*t-w*(1-t),1-h*t)}for(let j=6;j>=0;j--){const t=j/6;p.push(x+dx*t*t+w*(1-t),1-h*t)}P.poly(p,c,k,b,.5,min(1,.35+.65*i/150));
    if(seed&&i%5===0){const u=x+dx,v=1-h,s=win?[186,160,112]:[186,164,112];for(let j=0;j<18;j++)P.poly([u-dx*.012*j,v+j*.0065,u-dx*.012*j+(j%2?.013:-.013),v+j*.0065-.006,u-dx*.012*j,v+j*.0065+.010],s,.75+.45*r(),(j%2?.5:-.5),.3,1)}}}
// ---------- bark: periodic height fields, shaded into colour, normal and cavity
function field(r,w,l){const a=Float32Array.from({length:w*l},r);return(u,v)=>{u=(u%1+1)%1*w;v=(v%1+1)%1*l;const i=floor(u),j=floor(v),x=i%w,z=(i+1)%w,y=j%l*w,b=(j+1)%l*w;let s=u-i,t=v-j;s*=s*(3-2*s);t*=t*(3-2*t);return(a[y+x]*(1-s)+a[y+z]*s)*(1-t)+(a[b+x]*(1-s)+a[b+z]*s)*t}}
function bark(kind,n){
  const r=rnd(911+kind*77),h=new Float32Array(n*n),C=new Float32Array(n*n*3),A=field(r,6,3),B=field(r,14,5),D=field(r,34,9),E=field(r,96,40),F=field(r,180,150),Q=field(r,5,5),P1=field(r,kind?26:19,kind?6:4),P2=field(r,kind?54:44,kind?13:9),P3=field(r,22,17),P4=field(r,150,26);
  const ridge=(x,k,p)=>1-Math.pow(abs(sin(PI*(k*x+p))),.8);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const u=i/n,v=j/n,k=j*n+i;let H,c;const f=F(u,v),e=E(u,v);
    if(kind<2){ // long broken plates between dark furrows, each plate split again and grained along the trunk
      const U=u+.030*(A(u,v)-.5)+.016*(B(u,v)-.5),pn=P1(U,v)*.62+P2(U+.004*(e-.5),v)*.38,br=P3(U,v),k=kind?.45:.47;const pl=cl((pn-k+.085)/.17),pl2=cl((P2(U+.31,v)-.36)/.2),crk=cl((br-.30)/.12);const t=pl*(.62+.38*pl2)*(.72+.28*crk);H=t*.78+.16*P4(U,v)*t+.10*f+.05*e;
      const g=Q(u,v)-.5,lit=cl(.22+t*.62+(P4(U,v)-.5)*.42+(f-.5)*.22),lo=kind?[68,61,51]:[66,57,47],hi=kind?[160,151,134]:[148,135,117];c=lo.map((q,z)=>q+(hi[z]-q)*lit+g*[16,15,10][z]);const li=cl((Q(v,u)*.6+D(u,v)*.5-.72)*4)*pl*.3;c=c.map((q,z)=>q*(1-li)+[150,158,132][z]*li)}
    else if(kind===2){ // aspen: chalky skin, black scars and knots
      H=.62+.12*e+.05*f;const s=D(u,v*1),l=B(v,u);let d=cl((E(u*.25,v)-.66)*5)*cl((D(u,v)-.5)*6);const t=.8+.2*A(u,v);c=[186*t+18*f,184*t+16*f,158*t+14*f];const dk=d*.9;c=c.map((q,z)=>q*(1-dk)+[48,42,36][z]*dk);H-=d*.3}
    else if(kind===3){const s=D(u,v),t=B(u,v),z=cl((abs(E(u*.4,v*.6)-.5)-.04)*9);H=.35+.4*z*(.5+s*.5)+.16*f;c=[74+58*H+22*(t-.5),64+50*H+14*(t-.5),56+44*H]}
    else if(kind===4){const pl=cl((abs(D(u,v)-.5)-.035)*8),t=A(u,v);H=.3+.5*pl+.18*e;c=[112+74*H,72+48*H,44+32*H].map((q,z)=>q*(.86+.2*t)+(f-.5)*18)}
    else{const lz=cl((E(u*.3,v*1.4)-.7)*6);H=.55+.12*e+.10*f-.2*cl((B(u,v)-.62)*5);c=[112+40*H,104+36*H,90+30*H].map(q=>q+(f-.5)*12+lz*24)}
    h[k]=H;C[k*3]=c[0];C[k*3+1]=c[1];C[k*3+2]=c[2]}
  return{h,C}}
  const m=n>>1,P=new Pen(n,m),col=new Uint8Array(n*n*4*NL),nor=new Uint8Array(m*m*4*NL);
  const store=(id,fade)=>{const a=P.c.getImageData(0,0,n,n).data,b=P.d.getImageData(0,0,m,m).data;
    // empty texels carry the mean leaf colour, so smaller mips never turn dark or white at the rims
    let R=0,G=0,B=0,W=0;for(let i=0;i<a.length;i+=4)if(a[i+3]>200){R+=a[i];G+=a[i+1];B+=a[i+2];W++}W=W||1;R/=W;G/=W;B/=W;const o=id*n*n*4;for(let i=0;i<a.length;i+=4){const q=a[i+3];const k=q>110?1:q/110;col[o+i]=R+(a[i]-R)*k;col[o+i+1]=G+(a[i+1]-G)*k;col[o+i+2]=B+(a[i+2]-B)*k;col[o+i+3]=q}
    const p=id*m*m*4;for(let i=0;i<b.length;i+=4){const k=b[i+3]>90?1:0;nor[p+i]=k?b[i]:128;nor[p+i+1]=k?b[i+1]:128;nor[p+i+2]=k?b[i+2]:200;nor[p+i+3]=255}};
  const go=(id,s,f)=>{P.clear();f(rnd(s));store(id)};
  for(const k in SP){const id=Y[k],o=SP[k];go(id,100+id*31,r=>spray(P,r,o,win));if(k==='elm')go(Y.elm2,733,r=>spray(P,r,o,win));if(Y[k+'C']!==undefined)go(Y[k+'C'],500+id,r=>bough(P,r,o,win,()=>spray(P,r,o,win,win?.62:.62)))}
  go(Y.spruce,61,r=>spruceTwig(P,r,win));go(Y.spruceC,62,r=>{for(let i=0;i<15;i++){const t=i/15,g=i%2?1:-1;P.push(.5+g*.02,1.0-.66*t,g*(1.02-.55*t)+(r()-.5)*.2,.46*(1-.42*t),.66+.4*t,.55+.45*t);P.push(-.5,-1,0,1);spruceTwig(P,r,win,.6);P.pop();P.pop()}P.push(.5,.42,0,.42,1.05,1);P.push(-.5,-1,0,1);spruceTwig(P,r,win,.6);P.pop();P.pop()});
  go(Y.pine,71,r=>pineTuft(P,r,win));go(Y.pineC,72,r=>bough(P,r,{wood:[122,84,52]},false,()=>pineTuft(P,r,win,true)));go(Y.cedar,73,r=>cedarFan(P,r,win));
  for(let i=0;i<4;i++)go(Y.flowerA+i,80+i,r=>flower(P,r,i,win));go(Y.tuft,91,r=>tuft(P,r,win,false));go(Y.seed,92,r=>tuft(P,r,win,true));
  const N3=[0,0,0];for(let b=0;b<6;b++){const{h,C}=bark(b,n),o=(BARK0+b)*n*n*4,p=(BARK0+b)*m*m*4,st=[5.2,4.6,1.6,4,4.5,1.6][b]*n/512;for(let k=0;k<n*n;k++){for(let q=0;q<3;q++)col[o+k*4+q]=cl(C[k*3+q],0,255);col[o+k*4+3]=255}
    const at=(x,y)=>h[((y+n)%n)*n+(x+n)%n];for(let y=0;y<m;y++)for(let x=0;x<m;x++){const X=x*2,Y2=y*2,dx=(at(X-2,Y2)-at(X+2,Y2))*st,dy=(at(X,Y2+2)-at(X,Y2-2))*st*.8,l=1/hypot(dx,dy,1),k=p+(y*m+x)*4;const av=(at(X-6,Y2)+at(X+6,Y2)+at(X,Y2-6)+at(X,Y2+6))/4,ao=cl(.86+(at(X,Y2)-av)*1.6,.25,1);nor[k]=127.5+127.5*dx*l;nor[k+1]=127.5+127.5*dy*l;nor[k+2]=255*ao;nor[k+3]=255}}
  // small linear copies, for painting the far trees
  const S=64,q=n/S,small=new Float32Array(NL*S*S*4),c=Math.ceil(q/2)**2;for(let l=0;l<NL;l++)for(let y=0;y<S;y++)for(let x=0;x<S;x++){let r=0,g=0,b=0,a=0;for(let v=0;v<q;v+=2)for(let u=0;u<q;u+=2){const i=((l*n+(y*q+v|0))*n+(x*q+u|0))*4;r+=col[i];g+=col[i+1];b+=col[i+2];a+=col[i+3]}const o=((l*S+y)*S+x)*4;small[o]=(r/c/255)**2.2;small[o+1]=(g/c/255)**2.2;small[o+2]=(b/c/255)**2.2;small[o+3]=a/c/255}
  return{out:{col,nor,small},move:[col.buffer,nor.buffer,small.buffer]}}
export function plantTextures(season,quality){const win=season==='winter',n=quality>1?512:quality?384:256,m=n>>1;
  const T=srgb=>{const t=new THREE.DataArrayTexture(new Uint8Array(4*NL).fill(128),1,1,NL);t.format=THREE.RGBAFormat;t.type=THREE.UnsignedByteType;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=quality>1?8:4;t.needsUpdate=true;return t},col=T(true),nor=T(false);
  const put=(t,d,k)=>{t.dispose();t.image={data:d,width:k,height:k,depth:NL};t.needsUpdate=true};
  return{col,nor,n,m,win,ready:work(paintPlants,{win,n,NL,BARK0,Y}).then(r=>{put(col,r.col,n);put(nor,r.nor,m);return r.small})}}
