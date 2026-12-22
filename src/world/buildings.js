import * as THREE from 'three';
import {hash,mulberry,inRing} from '../core/data.js';
import {CORE} from './world.js';
import {lookOf,TABLE} from './downtown.js';
import {facadeMaterial,facadeUniforms,MT,WL,SC,pack} from './facade.js';
export {facadeUniforms};
const C=h=>{const c=new THREE.Color(h);return[c.r,c.g,c.b]};
const SID=['#e9ecec','#e8e6e0','#e8e3d6','#d9d2c0','#c8cdc9','#b7c2c4','#9fb0b3','#8ea08c','#c9b48f','#a8906c','#7f8b93','#e9e6df','#b5a595','#9c5b48','#6f7f6d','#d8c9a5','#5f6e7c','#efeee9'].map(C);
const BRK=['#6b4a3a','#7c4a38','#9a5a42','#b5824a','#8a5c48','#5e3f34','#b99a78','#a58c72'].map(C);
const COM=['#b7ab98','#9b8f80','#c9c1b1','#8b8d8e','#a79a87','#d5cfc2','#77706a'].map(C);
const GLS=['#8fa3ad','#a9b3b5','#7c8c93','#b8b4aa','#c4bfb3','#99938a'].map(C);
const ROOF=['#4a4643','#5b524b','#3f4245','#6b5a4c','#54504e','#4c3f39','#61666a'].map(C);
const TRIM=C('#e6e2d8'),GRV=['#8b877f','#77746e','#9b968c','#6a6865'].map(C),MET=C('#9da1a3');
class Buf{constructor(){this.p=[];this.n=[];this.c=[];this.u=[];this.s=[];this.i=[]}
  v(x,y,z,nx,ny,nz,c,u,s){this.p.push(x,y,z);this.n.push(nx,ny,nz);this.c.push(c[0],c[1],c[2]);this.u.push(u[0],u[1],u[2],u[3]);this.s.push(s[0],s[1],s[2],s[3]);return this.p.length/3-1}
  quad(a,b,c,d,col,s,U){ // a,b bottom; c,d top (a->b->c->d ccw seen from outside)
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=d[0]-a[0],vy=d[1]-a[1],vz=d[2]-a[2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;const L=Math.hypot(ux,uy,uz),H=Math.hypot(vx,vy,vz);const q=U||[[0,0,L,H],[L,0,L,H],[L,H,L,H],[0,H,L,H]];
    const k=this.v(...a,nx,ny,nz,col,q[0],s);this.v(...b,nx,ny,nz,col,q[1],s);this.v(...c,nx,ny,nz,col,q[2],s);this.v(...d,nx,ny,nz,col,q[3],s);this.i.push(k,k+1,k+2,k,k+2,k+3)}
  tri(a,b,c,col,s,U){const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;const q=U||[[0,0,1,1],[1,0,1,1],[1,1,1,1]];const k=this.v(...a,nx,ny,nz,col,q[0],s);this.v(...b,nx,ny,nz,col,q[1],s);this.v(...c,nx,ny,nz,col,q[2],s);this.i.push(k,k+1,k+2)}
  box(cx,y0,cz,w,h,d,ax,az,col,s=PL,rcol){ // ax,az = unit axis of width; box axis-aligned in that frame
    const bx=-az,bz=ax,W=w/2,D=d/2;const P=(a,b,y)=>[cx+ax*a+bx*b,y,cz+az*a+bz*b];const y1=y0+h;
    const q=[[-W,-D],[W,-D],[W,D],[-W,D]];for(let i=0;i<4;i++){const a=q[(i+1)%4],b=q[i];this.quad(P(a[0],a[1],y0),P(b[0],b[1],y0),P(b[0],b[1],y1),P(a[0],a[1],y1),col,s)}
    this.quad(P(-W,D,y1),P(W,D,y1),P(W,-D,y1),P(-W,-D,y1),rcol||col,PL)}
  geo(){const g=new THREE.BufferGeometry(),n=this.p.length/3,N=new Int8Array(n*4),K=new Uint16Array(n*4);for(let i=0;i<n;i++){for(let j=0;j<3;j++){N[i*4+j]=Math.round(this.n[i*3+j]*127);K[i*4+j]=Math.min(65535,this.c[i*3+j]*65535+.5)}K[i*4+3]=65535}
    const set=(k,a)=>g.setAttribute(k,a);set('position',new THREE.BufferAttribute(new Float32Array(this.p),3));set('normal',new THREE.BufferAttribute(N,4,true));set('color',new THREE.BufferAttribute(K,4,true));set('aU',new THREE.BufferAttribute(new Float32Array(this.u),4));set('aS',new THREE.BufferAttribute(new Float32Array(this.s),4));g.setIndex(n>65535?new THREE.Uint32BufferAttribute(this.i,1):new THREE.Uint16BufferAttribute(this.i,1));g.computeBoundingSphere();return g}}
const lk0=b=>b.lk?.mt===9||b.lk?.mt===0||b.lk?.mt===2?6:b.lk?.mt??6;const PL=[10,0,0,3];const TRM=[[.60,.57,.50],[.035,.036,.04],'x',[.78,.77,.74],[.24,.13,.08]];
function obb(r){let best=null;for(let i=0,j=r.length-1;i<r.length;j=i++){const dx=r[i][0]-r[j][0],dz=r[i][1]-r[j][1],l=Math.hypot(dx,dz);if(l<1)continue;const ax=dx/l,az=dz/l;let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const p of r){const u=p[0]*ax+p[1]*az,v=-p[0]*az+p[1]*ax;if(u<a)a=u;if(u>b)b=u;if(v<c)c=v;if(v>d)d=v}const A=(b-a)*(d-c);if(!best||A<best.A-.01)best={A,ax,az,a,b,c,d}}if(!best)return null;const o=best;let w=o.b-o.a,dd=o.d-o.c,u=(o.a+o.b)/2,v=(o.c+o.d)/2;let ax=o.ax,az=o.az;const cx=u*ax-v*az,cz=u*az+v*ax;if(dd>w){[w,dd]=[dd,w];[ax,az]=[-az,ax]}return{cx,cz,w,d:dd,ax,az,A:o.A}}
const area=r=>{let s=0;for(let i=0,j=r.length-1;i<r.length;j=i++)s+=r[j][0]*r[i][1]-r[i][0]*r[j][1];return s/2};
const CH=224;
export class Buildings{
  constructor(world,opt,heroIds){
    this.w=world;this.group=new THREE.Group();this.group.name='buildings';this.mat=facadeMaterial();facadeUniforms.uSnow.value=opt.season==='winter'?1:0;
    const q=opt.quality;this.Rn=q==='low'?230:q==='high'?560:400;this.Rf=q==='low'?1900:3200;this.chunks=new Map();this.signMats=new Set();this.night=0;this.at=[1e9,1e9];this.todo=true;
    // the map draws some towers twice (outline and part): keep the taller one or the two walls flicker through each other
    const twin=new Map();for(const b of world.d.bld){if(heroIds.has(b.id))continue;const a=Math.abs(area(b.ring)),k=Math.round((b.box[0]+b.box[1])/3)+','+Math.round((b.box[2]+b.box[3])/3)+','+Math.round(a/8),o=twin.get(k);if(!o){twin.set(k,b);continue}const[hi,lo]=b.h>o.h?[b,o]:[o,b];lo.skip=true;if(TABLE[lo.id]&&!TABLE[hi.id])TABLE[hi.id]=TABLE[lo.id];twin.set(k,hi)}
    for(const b of world.d.bld)if(b.k===0&&b.er>=2&&!b.bung){const a=Math.abs(area(b.ring));b.bung=1;if(a>165&&a<420&&hash(b.i*53+7)<.42)b.h=3.25+hash(b.i*61)*.35} // bungalows are common out east
    for(const b of world.d.bld){if(heroIds.has(b.id)){b.hero=true;continue}if(b.skip)continue;const c=this.chunk((b.box[0]+b.box[1])/2,(b.box[2]+b.box[3])/2);c.list.push(b);if(b.h>30)c.tall=true}
    this.shops()}
  chunk(x,z,make=true){const i=Math.floor(x/CH),j=Math.floor(z/CH),k=i+','+j;let c=this.chunks.get(k);if(!c&&make)this.chunks.set(k,c={x:i*CH,z:j*CH,list:[],aw:[],signs:[],near:null,far:null,sign:null,tall:false});return c}
  build(c,lo){this.lo=lo;const B=new Buf();for(const b of c.list)this.make(B,b,(b.box[0]+b.box[1])/2,(b.box[2]+b.box[3])/2);if(!lo)for(const f of c.aw)f(B);const m=new THREE.Mesh(B.geo(),this.mat);m.castShadow=!lo;m.receiveShadow=true;m.matrixAutoUpdate=false;this.group.add(m);return m}
  free(m){if(!m)return null;this.group.remove(m);m.geometry.dispose();if(m.userData.own){this.signMats.delete(m.material);m.material.map.dispose();m.material.dispose()}return null}
  stream(x,z,burst=1){ // full detail close by, plain shells to the haze, nothing beyond it
    if(!this.todo&&Math.hypot(x-this.at[0],z-this.at[1])<18)return;this.at=[x,z];const N=[],F=[];
    for(const c of this.chunks.values()){const D=Math.hypot(Math.max(c.x-x,0,x-c.x-CH),Math.max(c.z-z,0,z-c.z-CH)),R=c.tall?5000:this.Rf;
      if(D<this.Rn){if(!c.near)N.push([D,c])}else if(c.near&&D>this.Rn+90){if(!c.far)F.push([0,c]);else{c.near=this.free(c.near);c.sign=this.free(c.sign);c.far.visible=true}}
      if(D<R){if(!c.far&&!c.near&&D>=this.Rn*.6)F.push([D,c])}else if(D>R+300&&c.far)c.far=this.free(c.far)}
    N.sort((a,b)=>a[0]-b[0]);F.sort((a,b)=>a[0]-b[0]);const T=performance.now(),lim=burst>4?1e9:3.5;let n=0;
    for(const[,c]of N){if(n&&performance.now()-T>lim)break;c.near=this.build(c,false);if(c.signs.length)c.sign=this.signMesh(c.signs);if(c.far)c.far.visible=false;n++}
    for(const[,c]of F){if(n&&performance.now()-T>lim)break;c.far=this.build(c,true);c.far.visible=!c.near;n++}
    this.todo=n<N.length+F.length||F.some(f=>f[0]===0)}
  dispose(){for(const c of this.chunks.values()){this.free(c.near);this.free(c.far);this.free(c.sign)}this.chunks.clear();this.mat.dispose()}
  make(B,b,cx,cz){
    const r=b.ring,sd=hash(b.i*7+3),h2=hash(b.i*13+5),h3=hash(b.i*29+11);const y0=b.y0,base=b.lo-1.6;const core=inRing(cx,cz,CORE);const ar=Math.abs(area(r));
    const lk=lookOf(b,core,ar);let col,fh=3.25,st=b.k;if(b.k===0)col=b.er>1?NEW[b.er][h2*NEW[b.er].length|0]:h3<(b.er?.3:.13)?BRK[h2*BRK.length|0]:SID[h2*SID.length|0],fh=2.8;else if(b.k===1)col=SID[h2*SID.length|0],fh=3;else if(b.k===2)col=h3<.7?BRK[h2*BRK.length|0]:COM[h2*COM.length|0],fh=2.95;else if(b.k===3)col=h3<.55?BRK[h2*BRK.length|0]:COM[h2*COM.length|0],fh=b.h<4.6?b.h-.6:3.7;else if(b.k===4)col=GLS[h2*GLS.length|0],fh=3.5;else if(b.k===5)col=BRK[h2*BRK.length|0],fh=4;else if(b.k===6)col=h3<.5?BRK[(h2*3|0)+3]:COM[h2*COM.length|0],fh=3.6;else col=COM[h2*COM.length|0],fh=4;
    if(b.k===2&&b.h>24)st=h3<.5?2:4;
    if(lk.st!==undefined)st=lk.st;if(lk.col)col=lk.col;if(lk.fh)fh=lk.fh;const code=pack(st,lk.mt||0,lk.wl||0,lk.sc||0,lk.tr||0);b.lk=lk;
    const pitched=(b.k===0||b.k===1||b.k===5)&&ar<900;const top=y0+b.h;
    for(let i=0;i<r.length;i++){const a=r[i],c=r[(i+1)%r.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]);if(L<.05)continue;const fr=i===b.front?1:b.k===3&&L>5&&this.nearRoad(a,c,!core)?.5:0;const s=[code,sd,fr,fh];const v0=base-y0;
      const wall=(u0,u1,v0,v1)=>{const p=u=>[a[0]+(c[0]-a[0])*u/L,a[1]+(c[1]-a[1])*u/L],q0=p(u0),q1=p(u1);B.quad([q1[0],y0+v0,q1[1]],[q0[0],y0+v0,q0[1]],[q0[0],y0+v1,q0[1]],[q1[0],y0+v1,q1[1]],col,s,[[u1,v0,L,b.h],[u0,v0,L,b.h],[u0,v1,L,b.h],[u1,v1,L,b.h]])};
      if(b.gap?.[0]===i){const[,g0,g1,gh]=b.gap;wall(0,g0,v0,b.h);wall(g1,L,v0,b.h);wall(g0,g1,gh,b.h)}else wall(0,L,v0,b.h);
      if(!this.lo&&fr>0&&L>3&&(st===3||st===4||st===6))this.dress(B,b,a,c,L,y0,top,col,lk,fr);
      if(i===b.gf)this.garage(B,b,a,c,L,y0,top,col,sd,h2,h3)}
    if(lk.man||lk.bay)this.extras(B,b,y0,top,col,lk,sd);
    const o=obb(r);
    if(pitched&&o&&ar/o.A>.62){this.pitch(B,b,o,top,col,sd,h2,h3)}
    else{ // flat roof with parapet
      const ry=top-(b.k===1?.05:.55);const cs=r.map(p=>new THREE.Vector2(p[0],p[1]));let f=[];try{f=THREE.ShapeUtils.triangulateShape(cs,[])}catch(e){}
      const g=GRV[h2*GRV.length|0],k0=B.p.length/3;for(const p of r)B.v(p[0],ry,p[1],0,1,0,g,[p[0],p[1],1,1],[9,sd,0,3]);for(const t of f)B.i.push(k0+t[0],k0+t[2],k0+t[1]);
      if(o&&ar>140&&!this.lo){const n=Math.min(7,1+(ar/420|0));for(let i=0;i<n;i++){const a=(hash(b.i*17+i)-.5)*o.w*.6,c=(hash(b.i*19+i)-.5)*o.d*.6,x=o.cx+o.ax*a-o.az*c,z=o.cz+o.az*a+o.ax*c;if(!inRing(x,z,r))continue;const q=hash(b.i+i*5);B.box(x,ry,z,1.6+q*2.4,1+q*1.1,1.4+q*1.4,o.ax,o.az,MET)}
        if(b.h>17&&inRing(o.cx,o.cz,r))B.box(o.cx,ry,o.cz,Math.min(9,o.w*.4),3.4,Math.min(7,o.d*.4),o.ax,o.az,col)}}
  }
  extras(B,b,y0,top,col,lk,sd){const r=b.ring;
    if(lk.man){let x=0,z=0;for(const p of r){x+=p[0]/r.length;z+=p[1]/r.length}const dk=[.055,.062,.075],s=[pack(8,0),sd,0,3];const q=(p,k)=>[x+(p[0]-x)*k,z+(p[1]-z)*k];for(let i=0;i<r.length;i++){const a=r[i],c=r[(i+1)%r.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]);const a0=q(a,1.03),c0=q(c,1.03),a1=q(a,.93),c1=q(c,.93);B.quad([c0[0],top-3.6,c0[1]],[a0[0],top-3.6,a0[1]],[a1[0],top+1.1,a1[1]],[c1[0],top+1.1,c1[1]],dk,s,[[L,0,L,4.8],[0,0,L,4.8],[0,4.8,L,4.8],[L,4.8,L,4.8]])}}
    if(lk.bay){const[X,Z,R]=lk.bay;let m=null;for(const p of r){const d=Math.hypot(p[0]-X,p[1]-Z);if(!m||d<m.d)m={d,p}}const cx=m.p[0]+(m.p[0]<X?-1:1)*R*.45,cz=m.p[1]+(m.p[1]<Z?-1:1)*R*.45,n=20,L=Math.PI*2*R,H=b.h+1.6;const s=[pack(4,4,4,2,1),sd,1,3.55],cl=[.16,.30,.36];for(let i=0;i<n;i++){const a=i/n*6.28318,c=(i+1)/n*6.28318,p=[cx+Math.cos(a)*R,cz+Math.sin(a)*R],q=[cx+Math.cos(c)*R,cz+Math.sin(c)*R],u=L*i/n,v=L*(i+1)/n;B.quad([q[0],y0-1.6,q[1]],[p[0],y0-1.6,p[1]],[p[0],y0+H,p[1]],[q[0],y0+H,q[1]],cl,s,[[v,-1.6,L,H],[u,-1.6,L,H],[u,H,L,H],[v,H,L,H]]);B.tri([cx,y0+H,cz],[q[0],y0+H,q[1]],[p[0],y0+H,p[1]],[.4,.41,.42],PL)}}}
  dress(B,b,a,c,L,y0,top,col,lk,fr){ // real depth on street walls: cornice, parapet cap, fascia, awnings
    const tx=(c[0]-a[0])/L,tz=(c[1]-a[1])/L,nx=tz,nz=-tx;const mx=(a[0]+c[0])/2,mz=(a[1]+c[1])/2;const bar=(u,w,y,h,d,cl,s=PL)=>B.box(a[0]+tx*u+nx*(d/2-.02),y,a[1]+tz*u+nz*(d/2-.02),w,h,d,tx,tz,cl,s);
    const T=TRM[lk.tr||0]||col.map(v=>v*.7);const mt=lk.mt||0,cl=T==='x'?col.map(v=>v*.66):T;
    if(mt<2||lk.co){bar(L/2,L+.3,top-.42,.2,.22,cl);bar(L/2,L+.56,top-.22,.26,.44,cl);if(lk.co>1){bar(L/2,L+.8,top+.04,.3,.62,cl);for(let u=.5;u<L-.2;u+=.62)bar(u,.2,top-.66,.24,.34,cl)}}
    else bar(L/2,L+.1,top-.06,.14,.14,mt===4||mt===5?[.05,.05,.055]:cl);
    if((lk.sc===1||lk.sc===4)&&b.h>4.6){bar(L/2,L,y0+3.86,.16,.3,cl)}
    if(lk.sc===4){const n=Math.max(1,Math.floor(L/4.6+.3)),w=L/n;for(let i=0;i<=n;i++)bar(Math.min(L-.21,Math.max(.21,i*w)),.42,y0-1.2,4.5,.34,cl,[pack(10,0),0,0,3])}
    if(lk.pl){const n=Math.max(2,Math.round(L/4.4));for(let i=0;i<=n;i++){const u=Math.min(L-.3,Math.max(.3,i*L/n));bar(u,.62,y0-1,b.h-.9,.4,cl);bar(u,.86,top-1.6,.4,.52,cl)}}}
  nearRoad(a,c,lot){const w=this.w,mx=(a[0]+c[0])/2,mz=(a[1]+c[1])/2,l=Math.hypot(c[0]-a[0],c[1]-a[1]),nx=(c[1]-a[1])/l,nz=-(c[0]-a[0])/l;for(const i of w.rgrid.at(mx+nx*7,mz+nz*7)){const s=w.rseg[i];if(s.kind==='road'&&(s.ref.cls||lot)&&w.segDist(s,mx+nx*7,mz+nz*7)<s.half+3)return true}return false}
  pitch(B,b,o,top,col,sd,h2,h3){
    const ov=b.k===1?.25:.5,W=o.w/2+ov,D=o.d/2+ov;const P=(a,c,y)=>[o.cx+o.ax*a-o.az*c,y,o.cz+o.az*a+o.ax*c];const rc=b.er>1?NRF[h3*NRF.length|0]:ROOF[h3*ROOF.length|0],S=[8,sd,0,3];
    const pt=b.k===5?1.15:b.k===1?.42:.5+h2*.42;const rise=Math.min(b.k===5?9:4.2,(o.d/2)*pt),drop=ov*rise/(o.d/2);const e=top-drop,R=top+rise;const hip=b.k===0&&h2<.3&&o.w>o.d*1.12;const hi=hip?Math.min(W-.2,D):0;
    const LL=2*W,SL=Math.hypot(D,rise+drop);const uv=(x0,x1,x2,x3)=>[[x0,0,LL,SL],[x1,0,LL,SL],[x2,SL,LL,SL],[x3,SL,LL,SL]];
    B.quad(P(W,-D,e),P(-W,-D,e),P(-W+hi,0,R),P(W-hi,0,R),rc,S,uv(LL,0,hi,LL-hi));B.quad(P(-W,D,e),P(W,D,e),P(W-hi,0,R),P(-W+hi,0,R),rc,S,uv(0,LL,LL-hi,hi));
    if(b.er){const y=top-.03,U=[[0,0,1,1],[1,0,1,1],[1,1,1,1],[0,1,1,1]];B.quad(P(-W+.02,D-.02,y),P(-W+.02,-D+.02,y),P(W-.02,-D+.02,y),P(W-.02,D-.02,y),SOF,PL,U)}
    // fascia + soffit
    const fa=b.er===3&&sd>.55?DRK:TRIM;if(!this.lo)for(const sg of[-1,1]){const a=P(-W*sg,D*sg,e),c=P(W*sg,D*sg,e);B.quad([a[0],e-.2,a[2]],[c[0],e-.2,c[2]],c,a,fa,PL);const i1=P(W*sg,o.d/2*sg,e-.18),i0=P(-W*sg,o.d/2*sg,e-.18);B.quad([a[0],e-.2,a[2]],i0,i1,[c[0],e-.2,c[2]],fa,PL)}
    if(hip){B.tri(P(W,D,e),P(W,-D,e),P(W-hi,0,R),rc,S,[[0,0,2*D,SL],[2*D,0,2*D,SL],[D,SL,2*D,SL]]);B.tri(P(-W,-D,e),P(-W,D,e),P(-W+hi,0,R),rc,S,[[0,0,2*D,SL],[2*D,0,2*D,SL],[D,SL,2*D,SL]])}
    else for(const sg of[-1,1]){const w=o.w/2*sg;const a=P(w,o.d/2*sg,top-.02),c=P(w,-o.d/2*sg,top-.02),t=P(w,0,R-.06);B.tri(a,c,t,col,[b.k===5?10:pack(0,lk0(b),8),sd,0,90],[[0,3,1,3],[1,3,1,3],[.5,4,1,3]]);if(this.lo)continue;
      const q=W*sg;for(const s2 of[-1,1]){const a0=P(q,D*s2,e),a1=P(q,0,R);const f=sg*s2>0;const lo=[a0[0],a0[1]-.24,a0[2]],l1=[a1[0],a1[1]-.24,a1[2]];f?B.quad(lo,l1,a1,a0,fa,PL):B.quad(l1,lo,a0,a1,fa,PL)}}
    if(this.lo&&b.k!==5)return;
    if(b.k===0){if(h3>.45&&b.er<2){const a=(h2-.5)*o.w*.5,c=o.d*.18*(sd>.5?1:-1),p=P(a,c,0);B.box(p[0],top,p[2],.6,rise+.7,.6,o.ax,o.az,BRK[sd*BRK.length|0])}
      // porch
      const r=b.ring,i=b.front,a=r[i],c=r[(i+1)%r.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]);if(L>4.4&&b.fd<30){const nx=(c[1]-a[1])/L,nz=-(c[0]-a[0])/L,tx=(c[0]-a[0])/L,tz=(c[1]-a[1])/L;const n=Math.max(1,Math.floor(L/3.3+.25)),w=L/n,u=(Math.floor(n*.5)+.5)*w;const full=sd<.38&&L<11&&!b.er;const pw=full?L:2.3,pc=full?L/2:L-u;const dp=full?1.9:1.35;const mx=a[0]+tx*pc+nx*dp/2,mz=a[1]+tz*pc+nz*dp/2;const g=this.w.terrain(mx,mz);const fy=Math.max(b.y0+.34,g+.2);
        B.box(mx,Math.min(b.lo,g)-1,mz,pw,fy-Math.min(b.lo,g)+1,dp,tx,tz,C0);const sx=a[0]+tx*(L-u)+nx*(dp+.35),sz=a[1]+tz*(L-u)+nz*(dp+.35);B.box(sx,g-1,sz,1.4,1+(fy-g)*.55,.7,tx,tz,C0);
        if(full||sd<.7){const ph=b.y0+2.62;for(const s of[-1,1]){const px=mx+tx*(pw/2-.12)*s+nx*(dp/2-.12),pz=mz+tz*(pw/2-.12)*s+nz*(dp/2-.12);B.box(px,fy,pz,.16,ph-fy,.16,tx,tz,TRIM);if(full&&pw>6)B.box(mx+tx*pw*.17*s+nx*(dp/2-.12),fy,mz+tz*pw*.17*s+nz*(dp/2-.12),.16,ph-fy,.16,tx,tz,TRIM)}
          const e2=pw/2+.25;const Q=(u,v,y)=>[a[0]+tx*(pc+u)+nx*v,y,a[1]+tz*(pc+u)+nz*v];B.quad(Q(-e2,dp+.3,ph),Q(e2,dp+.3,ph),Q(e2,0,ph+.75),Q(-e2,0,ph+.75),rc,S);B.quad(Q(-e2,dp+.3,ph-.2),Q(e2,dp+.3,ph-.2),Q(e2,dp+.3,ph),Q(-e2,dp+.3,ph),TRIM,PL);
          if(full){for(const[yy,hh]of[[fy+.85,.07],[fy+.12,.06]])for(const s of[-1,1]){const l=(pw-1.6)/2;B.box(mx+tx*(.8+l/2)*s+nx*(dp/2-.12),yy,mz+tz*(.8+l/2)*s+nz*(dp/2-.12),l,hh,.07,tx,tz,TRIM)}}}}}
    if(b.k===5&&b.h<16){const p=P(o.w/2-1.6,0,0);const H=b.h+rise+3;B.box(p[0],b.lo-1,p[2],3.4,H,3.4,o.ax,o.az,col,[pack(5,lk0(b)),sd,0,4]);const y=b.lo-1+H,q=1.9;const T=[p[0],y+6.5,p[2]];const c4=[[-q,-q],[q,-q],[q,q],[-q,q]].map(v=>[p[0]+o.ax*v[0]-o.az*v[1],y,p[2]+o.az*v[0]+o.ax*v[1]]);for(let i=0;i<4;i++)B.tri(c4[(i+1)%4],c4[i],T,rc,S,[[0,0,4,7],[4,0,4,7],[2,7,4,7]])}
  }
  garage(B,b,a,c,L,y0,top,col,sd,h2,h3){ // the front garage: panel door, stone skirt, and usually its own gable
    const tx=(c[0]-a[0])/L,tz=(c[1]-a[1])/L,nx=tz,nz=-tx;const Q=(u,v,y)=>[a[0]+tx*u+nx*v,y,a[1]+tz*u+nz*v];const dc=b.er===3?[[.82,.82,.8],[.16,.14,.12],[.3,.29,.28]][h2*2.99|0]:[.8,.79,.75];
    const w=Math.min(L-.7,4.9),l=(L-w)/2,hd=2.25;B.quad(Q(L-l,.05,y0),Q(l,.05,y0),Q(l,.05,y0+hd),Q(L-l,.05,y0+hd),dc,[11,sd,1,3],[[w,0,w,hd],[0,0,w,hd],[0,hd,w,hd],[w,hd,w,hd]]);
    if(this.lo)return;const st=STN[h3*STN.length|0];if(b.er===3||sd<.4)for(const[u0,u1]of[[0,l-.06],[L-l+.06,L]]){B.quad(Q(u1,.09,y0-.6),Q(u0,.09,y0-.6),Q(u0,.09,y0+1.15),Q(u1,.09,y0+1.15),st,[12,sd,0,3]);}
    if(h2>.22){const rc=NRF[h3*NRF.length|0],e=top-.12,R=top+L*(.24+h3*.12),o=.38,bk=-(L*.55+2.2),S=[8,sd,0,3],m=L/2,SL=Math.hypot(m+o,R-e);B.quad(Q(-o,bk,e),Q(-o,o,e),Q(m,o,R),Q(m,bk,R),rc,S,[[0,0,9,SL],[o-bk,0,9,SL],[o-bk,SL,9,SL],[0,SL,9,SL]]);B.quad(Q(L+o,o,e),Q(L+o,bk,e),Q(m,bk,R),Q(m,o,R),rc,S,[[0,0,9,SL],[o-bk,0,9,SL],[o-bk,SL,9,SL],[0,SL,9,SL]]);
      B.tri(Q(L,.02,top-.05),Q(0,.02,top-.05),Q(m,.02,R-.12),h3>.5?TRIM:col,[b.k===0?pack(0,lk0(b),8):10,sd,0,90],[[0,3,1,3],[1,3,1,3],[.5,4,1,3]]);for(const[u,v]of[[-o,m],[L+o,m]]){const A=Q(u,o+.02,e),D=Q(v,o+.02,R),A0=[A[0],A[1]-.22,A[2]],D0=[D[0],D[1]-.22,D[2]];u<0?B.quad(D0,A0,A,D,TRIM,PL):B.quad(A0,D0,D,A,TRIM,PL)}}
  }
  shops(){ // real business names from OpenStreetMap on the wall that faces the street
    this.signs=[];const w=this.w,skip=new Set(['school','university','college','hospital','place_of_worship','library','office','hotel','apartment','viewpoint','information','social_facility','social_centre','community_centre','police','fire_station','courthouse','townhall','monument','camp_site','kindergarten','childcare']);
    const used=new Map();for(const p of w.pois){if(skip.has(p.kind)||p.name.length>26||p.name==='Seven Sundays')continue;let bb=null,bd=16;for(const i of w.bgrid.box(p.x-14,p.x+14,p.z-14,p.z+14)){const b=w.d.bld[i];if(b.k===0||b.k===1&&b.h<2.5)continue;const ins=inRing(p.x,p.z,b.ring);let m=ins?0:1e9;if(!ins)for(const q of b.ring)m=Math.min(m,Math.hypot(q[0]-p.x,q[1]-p.z));if(m<bd){bd=m;bb=b}}
      if(!bb||bb.hero)continue;const r=bb.ring;let e=-1,ed=1e9;for(let i=0;i<r.length;i++){const a=r[i],c=r[(i+1)%r.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]);if(L<3.2)continue;if(i!==bb.front&&!this.nearRoad(a,c,p.x>1845||p.z<-2004))continue;let t=((p.x-a[0])*(c[0]-a[0])+(p.z-a[1])*(c[1]-a[1]))/L/L;t=Math.min(1,Math.max(0,t));const q=Math.hypot(a[0]+(c[0]-a[0])*t-p.x,a[1]+(c[1]-a[1])*t-p.z);if(q<ed){ed=q;e=i}}
      if(e<0)continue;const a=r[e],c=r[(e+1)%r.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]),tx=(c[0]-a[0])/L,tz=(c[1]-a[1])/L,nx=tz,nz=-tx;const W=Math.min(5.6,L-.5,Math.max(3,p.name.length*.36));let t=(p.x-a[0])*tx+(p.z-a[1])*tz;t=Math.max(W/2+.2,Math.min(L-W/2-.2,t));const key=bb.i+':'+e;const u=used.get(key)||[];let ok=true;for(let k=0;k<6;k++){const hit=u.find(q=>Math.abs(q[0]-t)<(q[1]+W)/2+.15);if(!hit){ok=true;break}ok=false;t=hit[0]+(hit[1]+W)/2+.2;if(t>L-W/2)break}if(!ok)continue;u.push([t,W]);used.set(key,u);
      const y=bb.y0+Math.min(bb.h-1,bb.k===3?3.36:3.2);const x=a[0]+tx*t+nx*.16,z=a[1]+tz*t+nz*.16;this.signs.push({name:p.name,kind:p.kind,x,y,z,nx,nz,W,H:.74,seed:hash(p.name.length*131+(p.x*10|0))});
      const K=this.chunk((bb.box[0]+bb.box[1])/2,(bb.box[2]+bb.box[3])/2);K.signs.push(this.signs[this.signs.length-1]);
      if(hash(bb.i+t*10|0)<.45){const ac=[C('#7c2f2c'),C('#2d4f42'),C('#2b3c55'),C('#c9b892'),C('#3a3a3c')][hash(t*77|0)*5|0];const Q=(u,v,yy)=>[a[0]+tx*(t+u)+nx*v,yy,a[1]+tz*(t+u)+nz*v];const h=W/2;const y1=y-.42;K.aw.push(B=>{B.quad(Q(h,1.25,y1-.62),Q(-h,1.25,y1-.62),Q(-h,.05,y1),Q(h,.05,y1),ac,PL);B.quad(Q(h,1.25,y1-.86),Q(-h,1.25,y1-.86),Q(-h,1.25,y1-.62),Q(h,1.25,y1-.62),ac,PL)})}}
  }
  signMesh(S){S=S.slice(0,292);const CHt=Math.max(64,Math.ceil(S.length/4)*56+8);const cv=document.createElement('canvas');cv.width=S.length<3?1024:2048;cv.height=CHt;const g=cv.getContext('2d');const ch=56,cwid=512;const B=[],N=[],U=[],I=[];const PAL=[['#1d2a36','#f4efe2'],['#f3efe4','#23262a'],['#7a2422','#fff4df'],['#23483a','#f3ead0'],['#111214','#f2c14b'],['#e9e2cf','#8a2f25'],['#28415e','#ffffff'],['#ffffff','#1f4f8b'],['#3b2b22','#eacb94'],['#c8502a','#fff6ea']];const FN=['800 34px "Helvetica Neue",Arial','700 36px Georgia,serif','600 34px "Avenir Next",Futura,sans-serif','700 34px "Trebuchet MS",sans-serif','italic 700 36px Georgia,serif','900 32px "Arial Black",Impact,sans-serif'];
      S.forEach((s,i)=>{const X=(i%4)*cwid,Y=(i/4|0)*ch,pl=PAL[s.seed*PAL.length|0];g.fillStyle=pl[0];g.fillRect(X,Y,cwid,ch);g.strokeStyle=pl[1];g.globalAlpha=.35;g.lineWidth=2;g.strokeRect(X+4,Y+4,cwid-8,ch-8);g.globalAlpha=1;g.fillStyle=pl[1];g.font=FN[hash(s.name.length*17+i)*FN.length|0];g.textAlign='center';g.textBaseline='middle';const asp=cwid/ch/(s.W/s.H);g.save();g.translate(X+cwid/2,Y+ch/2+1);g.scale(asp,1);const mw=(cwid-40)/asp,tw=g.measureText(s.name).width;if(tw>mw)g.scale(mw/tw,mw/tw);g.fillText(s.name,0,0);g.restore();
        const k=B.length/3,h=s.W/2,tx=-s.nz,tz=s.nx;/* viewer facing the wall sees +t to the ... */for(const[u,v,q,w2]of[[-h,-s.H/2,1,1],[h,-s.H/2,0,1],[h,s.H/2,0,0],[-h,s.H/2,1,0]]){B.push(s.x+tx*u,s.y+v,s.z+tz*u);N.push(s.nx,0,s.nz);U.push((X+1.5+q*(cwid-3))/cv.width,(Y+1.5+w2*(ch-3))/CHt)}I.push(k,k+1,k+2,k,k+2,k+3)});
      const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.flipY=false;t.anisotropy=8;const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(B,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));geo.setIndex(I);const m=new THREE.MeshStandardMaterial({map:t,emissiveMap:t,emissive:0xffffff,emissiveIntensity:.04,roughness:.6,side:THREE.DoubleSide});m.emissiveIntensity=.04+this.night*.85;this.signMats.add(m);const o=new THREE.Mesh(geo,m);o.userData.own=true;o.matrixAutoUpdate=false;this.group.add(o);return o}
  link(u){facadeUniforms.uSunW.value=u.uSun.value;facadeUniforms.uZenC.value=u.uZen.value;facadeUniforms.uHorC.value=u.uHor.value}
  update(night){this.night=night;facadeUniforms.uNight.value=night;for(const m of this.signMats)m.emissiveIntensity=.04+night*.85}
}
const SOF=C('#f4f1e8'),C0=C('#a7a398'),DRK=C('#2c2d2f');
const NEW={4:['#d5cfbf','#b9c2c0','#c8b893','#e0ddd3','#9fae9f'].map(C),2:['#c4b697','#b3a384','#a08f73','#cfc8b4','#8f7f69','#b09f8b','#d8cdb4','#878d87','#a58d78'].map(C),3:['#8f9294','#6d7276','#b9b6ae','#4c5a66','#a39a8c','#d9d8d3','#5b5f5c','#3f4a55','#c8c0b2','#77695c','#e7e6e2'].map(C)};
const NRF=['#3b3937','#46413c','#35373a','#504a45','#2f3032'].map(C),STN=['#8a8177','#6f6a65','#a0917d','#5c5a58'].map(C);
