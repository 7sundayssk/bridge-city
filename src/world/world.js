import * as THREE from 'three';
import {Grid,inRing,ringBox,hash} from '../core/data.js';
import {frontEdge,frontGarage} from './lots.js';
import {sculpt,HILL,JUMPS} from './relief.js';
// ---- zones (hand-checked against the street grid; x,z metres)
export const CORE=[[-385,-60],[-60,-255],[330,-215],[740,-175],[640,40],[470,175],[330,330],[235,470],[60,640],[-60,700],[-250,770],[-420,800],[-480,600],[-420,300]];
// what is paved wall to wall: the same outline, but its river side follows the walk along Spadina Crescent East
export const PAVED=[[-385,-60],[-60,-255],[330,-215],[698,-172],[675,-126],[603,-38],[522,40],[420,131],[371,187],[281,302],[233,376],[198,398],[181,420],[178,446],[188,482],[167,560],[60,640],[-60,700],[-250,770],[-420,800],[-480,600],[-420,300]];
const PLACES=[
 ['Downtown',[[-420,-60],[-60,-275],[760,-190],[560,120],[330,380],[60,690],[-420,820],[-500,600]]],
 ['City Park',[[-420,-60],[-60,-275],[760,-190],[960,-700],[1130,-1010],[1000,-1480],[-170,-1480],[-420,-700]]],
 ['River Landing',[[-420,560],[60,560],[60,820],[-520,900]]],
 ['Riversdale',[[-1600,260],[-480,260],[-500,1300],[-1600,1300]]],
 ['Caswell Hill',[[-1600,260],[-1600,-720],[-420,-720],[-420,260]]],
 ['Mayfair',[[-1600,-720],[-1600,-2010],[-400,-2010],[-400,-720]]],
 ['North Park',[[-400,-1480],[1050,-1480],[1050,-2010],[-400,-2010]]],
 ['University of Saskatchewan',[[1010,60],[1850,60],[1850,-2010],[1180,-2010],[1180,-900]]],
 ['Varsity View',[[1010,60],[1850,60],[1850,1300],[900,1300],[700,600]]],
 ['Nutana',[[700,600],[900,1300],[-560,1300],[-100,1040],[300,1000]]]];
const _v=new THREE.Vector3();
export class World{
  constructor(d){
    this.d=d;this.waterY=0;this.bounds={minX:d.b[0],maxX:d.b[1],minZ:d.b[2],maxZ:d.b[3]};
    this.solid=[];this.hidden=new Set();
    if(!d.sculpted){d.sculpted=true;sculpt(d)}this.sledHill=HILL;this.jumps=JUMPS; // relief first: buildings, decks and props all read the ground
    this.buildGraph();this.buildIndexes();this.buildDecks();this.buildWalks();
    this.pois=d.poi;this.time=0;
  }
  terrain(x,z){const d=this.d;let u=(x-d.b[0])/d.cs,v=(z-d.b[2])/d.cs;u=u<0?0:u>d.nx-1.001?d.nx-1.001:u;v=v<0?0:v>d.nz-1.001?d.nz-1.001:v;
    const i=u|0,j=v|0,f=u-i,g=v-j,k=j*d.nx+i,H=d.H; // matches the mesh's triangle split (diagonal i,j -> i+1,j+1)
    const a=H[k],b=H[k+1],c=H[k+d.nx],e=H[k+d.nx+1];return f>g?a+(b-a)*f+(e-b)*g:a+(e-c)*f+(c-a)*g}
  deckAt(x,z,pad=0){ // {y, half, lat, deck} best deck under point
    let best=null;const l=this.deckGrid.at(x,z);
    for(const i of l){const s=this.deckSeg[i];const dx=s.bx-s.ax,dz=s.bz-s.az,L2=dx*dx+dz*dz;let t=((x-s.ax)*dx+(z-s.az)*dz)/L2;if(t<-.02||t>1.02)continue;
      const q=(x-s.ax)*-dz+(z-s.az)*dx,lat=q/Math.sqrt(L2);if(Math.abs(lat)>s.half+pad)continue;
      const y=s.ya+(s.yb-s.ya)*t;if(!best||y>best.y){best=this._db;best.y=y;best.half=s.half;best.lat=lat;best.s=s}}
    return best}
  heightAt(x,z,y){const h=this.terrain(x,z);if(y===undefined)return h;const k=this.deckAt(x,z);return k&&y>=k.y-2.5&&k.y>h-.6?k.y:h}
  normalAt(x,z,y,out=new THREE.Vector3()){const e=.6;const a=this.heightAt(x-e,z,y),b=this.heightAt(x+e,z,y),c=this.heightAt(x,z-e,y),d=this.heightAt(x,z+e,y);return out.set(a-b,2*e,c-d).normalize()}
  buildGraph(){
    const d=this.d;const nodes=d.nodes.map((n,i)=>({id:i,x:n[0],z:n[1],y:n[2],out:[],inc:[],signal:!!n[3],stop:!!n[4],r:0}));
    const edges=[];this.streets=[];
    d.edges.forEach((e,si)=>{
      const len=e.pts.reduce((s,p,i)=>i?s+Math.hypot(p[0]-e.pts[i-1][0],p[1]-e.pts[i-1][1]):0,0);if(len<.5)return;
      e.len=len;e.id=si;this.streets.push(e);
      const lf=e.oneway?e.lanes:Math.max(1,Math.floor(e.lanes/2)),lb=Math.max(1,e.lanes-lf);
      const mk=(a,b,pts,ys,lanes)=>{const o={id:edges.length,a,b,pts,ys,len,name:e.name,cls:e.cls,lanes,half:e.half,speed:e.speed/3.6,rev:-1,bridge:!!ys,street:si};edges.push(o);nodes[a].out.push(o.id);nodes[b].inc.push(o.id);return o};
      const f=mk(e.a,e.b,e.pts,e.ys,lf);
      if(!e.oneway){const r=mk(e.b,e.a,[...e.pts].reverse(),e.ys&&[...e.ys].reverse(),lb);f.rev=r.id;r.rev=f.id}
      nodes[e.a].r=Math.max(nodes[e.a].r,e.half);nodes[e.b].r=Math.max(nodes[e.b].r,e.half);
    });
    // signal clusters: shared phase, shared axis
    const cl=[];for(const n of nodes){if(!n.signal)continue;let c=cl.find(c=>Math.hypot(c.x-n.x,c.z-n.z)<34);if(!c)cl.push(c={x:n.x,z:n.z,n:[],ax:0,az:0,off:hash(n.id)*46});c.n.push(n);n.cl=c;
      for(const ei of n.out){const p=edges[ei].pts,k=Math.min(1,p.length-1);let a=Math.atan2(p[k][0]-p[0][0],-(p[k][1]-p[0][1]));c.ax+=Math.cos(4*a)*1;c.az+=Math.sin(4*a)}}
    for(const c of cl)c.axis=Math.atan2(c.az,c.ax)/4;
    this.clusters=cl;this.graph={nodes,edges};
  }
  signalState(id,heading){const n=this.graph.nodes[id];if(!n||!n.cl)return'green';const c=n.cl,ns=Math.abs(Math.cos(heading-c.axis))>.7071;const P=46,t=(this.time+c.off)%P;const u=ns?t:(t+P/2)%P;return u<18?'green':u<21.2?'amber':'red'}
  buildIndexes(){
    const d=this.d;
    this.bgrid=new Grid(16);d.bld.forEach((b,i)=>{b.box=ringBox(b.ring);const m0=b.er>1?3:1;this.bgrid.add(i,b.box[0]-m0,b.box[1]+m0,b.box[2]-m0,b.box[3]+m0);let m=1e9;for(const p of b.ring)m=Math.min(m,this.terrain(p[0],p[1]));let s=0;for(const p of b.ring)s+=this.terrain(p[0],p[1]);b.lo=m;b.y0=Math.min(m+.6,s/b.ring.length);b.top=b.y0+b.h});
    this.rseg=[];this.rgrid=new Grid(24);
    const add=(pts,half,kind,ref)=>{for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i];if(Math.hypot(a[0]-b[0],a[1]-b[1])<.05)continue;const k=this.rseg.length;this.rseg.push({ax:a[0],az:a[1],bx:b[0],bz:b[1],half,kind,ref});this.rgrid.add(k,Math.min(a[0],b[0])-half,Math.max(a[0],b[0])+half,Math.min(a[1],b[1])-half,Math.max(a[1],b[1])+half)}};
    this.streets.forEach(s=>add(s.pts,s.half,'road',s));d.svc.forEach(s=>add(s.pts,s.half,s.alley?'lane':'road',s));d.paths.forEach(s=>add(s.pts,s.half,s.k===0?'sidewalk':'path',s));
    for(const b of d.bld)b.front=frontEdge(this,b);for(const b of d.bld)if(b.k===0&&b.er)frontGarage(this,b);
    // canopies and arches mapped over a street: never block it, and in the newer data leave them out
    for(const s of this.streets){if(s.ys)continue;for(let i=1;i<s.pts.length;i++){const a=s.pts[i-1],b=s.pts[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/3));for(let k=0;k<=n;k++){const x=a[0]+(b[0]-a[0])*k/n,z=a[1]+(b[1]-a[1])*k/n;for(const q of this.bgrid.at(x,z)){const c=d.bld[q];if(!c.nosolid&&inRing(x,z,c.ring)){c.nosolid=true;if(!c.id)c.skip=true}}}}}
    this.lgrid=new Grid(40);d.land.forEach((l,i)=>{l.box=ringBox(l.ring);this.lgrid.add(i,...l.box)});
    // divided streets are mapped as two one-way halves: note how far left the other half runs
    for(const s of this.streets){if(!s.oneway||s.ys)continue;const n=s.pts.length,i=Math.max(1,n>>1),a=s.pts[i-1],b=s.pts[i],L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,dx=(b[0]-a[0])/L,dz=(b[1]-a[1])/L,x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;let m=1e9;for(const k of this.rgrid.box(x-34,x+34,z-34,z+34)){const q=this.rseg[k];if(q.kind!=='road'||!q.ref.oneway||q.ref===s||q.ref.name!==s.name)continue;const l=Math.hypot(q.bx-q.ax,q.bz-q.az)||1;if(((q.bx-q.ax)*dx+(q.bz-q.az)*dz)/l>-.8)continue;const f=this.segDist(q,x,z),lt=(q.ax-x)*-dz+(q.az-z)*dx;if(lt<0&&f<m)m=f}if(m<34)s.tw=m}
    this.pgrid=new Grid(8);this.props=[];
    this.wetGrid=null;
  }
  isWater(x,z){return this.terrain(x,z)<-.05}
  segDist(s,x,z){const dx=s.bx-s.ax,dz=s.bz-s.az,L=dx*dx+dz*dz;let t=((x-s.ax)*dx+(z-s.az)*dz)/L;t=t<0?0:t>1?1:t;return Math.hypot(x-s.ax-dx*t,z-s.az-dz*t)}
  surfaceAt(x,z,y){
    if(y!==undefined){const k=this.deckAt(x,z);if(k&&y>=k.y-2.5)return'road'}
    if(this.isWater(x,z))return'water';let r=null;
    for(const i of this.rgrid.at(x,z)){const s=this.rseg[i];if(this.segDist(s,x,z)<=s.half){if(s.kind==='road')return'road';r=r==='lane'?r:s.kind}}
    if(r)return r;
    for(const i of this.lgrid.at(x,z)){const l=this.d.land[i];if((l.k===3||l.k===1||l.k===6)&&inRing(x,z,l.ring)){r=l.k===3?'parking':l.k===6?'sidewalk':'grass';if(l.k!==1)return r}}
    if(r)return r;return inRing(x,z,PAVED)?'sidewalk':'grass'}
  nearestEdge(x,z){let bd=1e9,be=null,bt=0;const G=this.graph;for(let R=0;R<=6&&!be;R++){const w=20+R*60;
      const l=this.rgrid.box(x-w,x+w,z-w,z+w);for(const i of l){const s=this.rseg[i];if(!s.ref.name===undefined||s.ref.id===undefined)continue;const q=this.segDist(s,x,z);if(q<bd){bd=q;be=s}}}
    if(!be)return null;if(!this._s2e){this._s2e=new Map();for(const e of G.edges){if(!this._s2e.has(e.street))this._s2e.set(e.street,e)}}
    const e=this._s2e.get(be.ref.id);let acc=0;bt=0;let m=1e9;for(let i=1;i<e.pts.length;i++){const a=e.pts[i-1],b=e.pts[i],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);if(L<1e-6)continue;let t=((x-a[0])*dx+(z-a[1])*dz)/L/L;t=t<0?0:t>1?1:t;const q=Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);if(q<m){m=q;bt=acc+L*t}acc+=L}
    return{edge:e,t:bt,dist:bd}}
  streetName(x,z){let bd=22,n='';for(const i of this.rgrid.box(x-14,x+14,z-14,z+14)){const s=this.rseg[i];if(!s.ref.name)continue;const q=this.segDist(s,x,z)-s.half*.5;if(q<bd){bd=q;n=s.ref.name}}return n}
  hood(x,z){for(const p of this.d.places){const b=p.box||(p.box=ringBox(p[1]));if(x>b[0]&&x<b[1]&&z>b[2]&&z<b[3]&&inRing(x,z,p[1]))return p[0]}return''}
  placeName(x,z){for(const p of PLACES)if(inRing(x,z,p[1]))return p[0];let h=this.hood(x,z);for(let r=90;!h&&r<400&&(x>1845||z<-2004);r+=120)for(let a=0;a<8&&!h;a++)h=this.hood(x+Math.cos(a*.785)*r,z+Math.sin(a*.785)*r);if(h==='Central Business District')return'Downtown';if(h)return h.replace('Lands ','').replace(/ (North |South )?Management Area/,' lands').replace('Urban Centre','Centre');return z>300&&x>500&&x<1850?'Varsity View':'Saskatoon'}
  buildDecks(){
    this.decks=[];const S=this.streets.filter(s=>s.ys);
    const by=n=>S.filter(s=>s.name===n);
    const merge=(list,key,kind,half)=>{ // two one-way carriageways -> one structure
      if(!list.length)return;const c=list.map(s=>({p:s.pts,y:s.ys}));let A=c[0],B=c[1];if(B&&Math.hypot(A.p[0][0]-B.p[0][0],A.p[0][1]-B.p[0][1])>100)B={p:[...B.p].reverse(),y:[...B.y].reverse()};
      const smp=(o,t)=>{let L=0;const l=[0];for(let i=1;i<o.p.length;i++){L+=Math.hypot(o.p[i][0]-o.p[i-1][0],o.p[i][1]-o.p[i-1][1]);l.push(L)}const q=t*L;let i=1;while(i<l.length-1&&l[i]<q)i++;const f=(q-l[i-1])/((l[i]-l[i-1])||1);return[o.p[i-1][0]+(o.p[i][0]-o.p[i-1][0])*f,o.p[i-1][1]+(o.p[i][1]-o.p[i-1][1])*f,o.y[i-1]+(o.y[i]-o.y[i-1])*f]};
      const line=[];const n=24;for(let i=0;i<=n;i++){const a=smp(A,i/n),b=B?smp(B,i/n):a;line.push({x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,y:(a[2]+b[2])/2})}
      this.decks.push({key,kind,half,line,lanes:4,drive:true})};
    merge(by('University Bridge'),'univ','univ',11.2);
    merge(S.filter(s=>s.name==='Broadway Avenue'),'broadway','broadway',10.4);
    const done=new Set([...by('University Bridge'),...by('Broadway Avenue')]);
    const tb=by('Traffic Bridge').sort((a,b)=>Math.min(...a.pts.map(p=>p[1]))-Math.min(...b.pts.map(p=>p[1])));
    if(tb.length){const line=[];for(const s of tb){done.add(s);let q=s.pts.map((p,i)=>({x:p[0],z:p[1],y:s.ys[i]}));if(q[0].z>q[q.length-1].z)q.reverse();for(const p of q)if(!line.length||Math.hypot(line[line.length-1].x-p.x,line[line.length-1].z-p.z)>1)line.push(p)}this.decks.push({key:'traffic',kind:'traffic',half:7.4,line,lanes:2,drive:true})}
    for(const s of S)if(!done.has(s))this.decks.push({key:'idy'+s.id,kind:s.pts[0][0]>1845||s.pts[0][1]<-2004?(s.pts.some((p,i)=>i&&[.25,.5,.75].some(f=>this.isWater(p[0]+(s.pts[i-1][0]-p[0])*f,p[1]+(s.pts[i-1][1]-p[1])*f)))?'girder':'over'):'girder',half:s.half+.9,line:s.pts.map((p,i)=>({x:p[0],z:p[1],y:s.ys[i]})),lanes:s.lanes,drive:true,oneway:!!s.oneway});
    for(const k of this.decks)if(k.kind==='over'){const l=k.line,ext=(p,q)=>{const L=Math.hypot(p.x-q.x,p.z-q.z)||1;return{x:p.x+(p.x-q.x)/L*7,z:p.z+(p.z-q.z)/L*7,y:p.y}};k.line=[ext(l[0],l[1]),...l,ext(l[l.length-1],l[l.length-2])]} // lap the joint where fill meets deck
    // river bridges: lift the ends to meet the bank at a drivable grade, then lap 18 m of approach slab onto it
    for(const k of this.decks)if(k.kind!=='over'&&!k.rail){const l=k.line;const S=[0];for(let i=1;i<l.length;i++)S.push(S[i-1]+Math.hypot(l[i].x-l[i-1].x,l[i].z-l[i-1].z));const len=S[S.length-1],D=18,add=[];
      for(const e of[0,1]){const p=l[e?l.length-1:0],q=l[e?l.length-2:1],L=Math.hypot(p.x-q.x,p.z-q.z)||1,x=p.x+(p.x-q.x)/L*D,z=p.z+(p.z-q.z)/L*D,y=this.terrain(x,z);if(y<p.y-.6||y>p.y+7)continue;const up=Math.max(0,y-.065*D-p.y);l.forEach((o,i)=>{const t=1-(e?len-S[i]:S[i])/(len*.6);if(t>0)o.y+=up*t*t});add.push([e,{x,z,y:y+.03}])}
      for(const[e,o]of add)e?l.push(o):l.unshift(o)}
    this.d.raildeck.forEach((r,i)=>this.decks.push({key:'rail'+i,kind:'rail',half:3.6,line:r.pts.map((p,j)=>({x:p[0],z:p[1],y:r.ys[j]})),rail:true}));
    this.deckSeg=[];this.deckGrid=new Grid(24);this._db={y:0,half:0,lat:0,s:null};
    for(const k of this.decks)for(let i=1;i<k.line.length;i++){const a=k.line[i-1],b=k.line[i];if(Math.hypot(a.x-b.x,a.z-b.z)<.1)continue;const id=this.deckSeg.length;this.deckSeg.push({ax:a.x,az:a.z,bx:b.x,bz:b.z,ya:a.y,yb:b.y,half:k.half,deck:k});this.deckGrid.add(id,Math.min(a.x,b.x)-k.half,Math.max(a.x,b.x)+k.half,Math.min(a.z,b.z)-k.half,Math.max(a.z,b.z)+k.half)}
  }
  buildWalks(){const d=this.d;const nodes=d.wn.map(p=>({x:p[0],z:p[1],out:[]}));const edges=[];for(const e of d.we){let len=0;for(let i=1;i<e.pts.length;i++)len+=Math.hypot(e.pts[i][0]-e.pts[i-1][0],e.pts[i][1]-e.pts[i-1][1]);if(len<.3)continue;const id=edges.length;edges.push({id,a:e.a,b:e.b,pts:e.pts,len,crossing:e.crossing});nodes[e.a].out.push(id);nodes[e.b].out.push(id)}this.walks={nodes,edges}}
  addProp(x,z,r,h=6,kind='prop'){const i=this.props.length;this.props.push({x,z,r,h,y:this.terrain(x,z),kind,dead:false});this.pgrid.add(i,x-r,x+r,z-r,z+r);return i}
  collide(p,r,y=p.y){
    let hit=null;const res=this._cr||(this._cr={nx:0,nz:0,depth:0,kind:''});
    const push=(nx,nz,dep,kind)=>{p.x+=nx*dep;p.z+=nz*dep;if(!hit||dep>hit.depth){res.nx=nx;res.nz=nz;res.depth=dep;res.kind=kind;hit=res}};
    const y0=y===undefined?this.terrain(p.x,p.z):y;
    const dk=this.deckAt(p.x,p.z,r+.6),on=dk&&y0>dk.y-2.2;
    if(on&&!dk.s.deck.rail){const lim=dk.half-r-.35;if(Math.abs(dk.lat)>lim){const s=dk.s;let dx=s.bx-s.ax,dz=s.bz-s.az;const L=Math.hypot(dx,dz);dx/=L;dz/=L;const near=this.terrain(p.x,p.z)>dk.y-1;const sg=Math.sign(dk.lat);if(!near)push(dz*sg,-dx*sg,Math.abs(dk.lat)-lim,'building')}}
    if(!on)for(let pass=0;pass<2;pass++)for(const i of this.bgrid.box(p.x-r,p.x+r,p.z-r,p.z+r,this._bl?(this._bl.length=0,this._bl):this._bl=[])){const b=this.d.bld[i];if(b.nosolid||y0>b.top-.3||this.room?.b===b&&this.room.hold(p,r,push))continue;if(p.x<b.box[0]-r||p.x>b.box[1]+r||p.z<b.box[2]-r||p.z>b.box[3]+r)continue;
      const R=b.ring;let bd=1e9,bx=0,bz=0;const ins=inRing(p.x,p.z,R);
      for(let k=0,j=R.length-1;k<R.length;j=k++){const a=R[j],c=R[k],dx=c[0]-a[0],dz=c[1]-a[1],L=dx*dx+dz*dz;if(L<1e-6)continue;let t=((p.x-a[0])*dx+(p.z-a[1])*dz)/L;t=t<0?0:t>1?1:t;const qx=a[0]+dx*t,qz=a[1]+dz*t,q=Math.hypot(p.x-qx,p.z-qz);if(q<bd){bd=q;bx=qx;bz=qz}}
      if(ins||bd<r){let nx=p.x-bx,nz=p.z-bz;const l=Math.hypot(nx,nz)||1;nx/=l;nz/=l;if(ins){nx=-nx;nz=-nz}push(nx,nz,ins?bd+r:r-bd,'building')}}
    for(const i of this.pgrid.box(p.x-r,p.x+r,p.z-r,p.z+r,this._pl?(this._pl.length=0,this._pl):this._pl=[])){const q=this.props[i];if(q.dead||y0>q.y+q.h||y0<q.y-3)continue;const dx=p.x-q.x,dz=p.z-q.z,l=Math.hypot(dx,dz);if(l<r+q.r){if(q.brk&&r>.55){q.dead=true;(this.broken??=[]).push({prop:q,vx:-dx*6+(p._vx||0),vz:-dz*6+(p._vz||0)});this.onBreak?.(q);continue}push(l>1e-4?dx/l:1,l>1e-4?dz/l:0,r+q.r-l,'prop');res.prop=i}}
    const B=this.bounds,m=6;if(p.x<B.minX+m)push(1,0,B.minX+m-p.x,'edge');if(p.x>B.maxX-m)push(-1,0,p.x-B.maxX+m,'edge');if(p.z<B.minZ+m)push(0,1,B.minZ+m-p.z,'edge');if(p.z>B.maxZ-m)push(0,-1,p.z-B.maxZ+m,'edge');
    return hit}
  raycast(ax,ay,az,bx,by,bz){
    let best=1;const l=this.bgrid.box(Math.min(ax,bx),Math.max(ax,bx),Math.min(az,bz),Math.max(az,bz));const dx=bx-ax,dz=bz-az;
    for(const i of l){const b=this.d.bld[i];if(b.nosolid&&!b.hero)continue;const R=b.ring;for(let k=0,j=R.length-1;k<R.length;j=k++){const p=R[j],q=R[k],ex=q[0]-p[0],ez=q[1]-p[1],den=dx*ez-dz*ex;if(Math.abs(den)<1e-9)continue;const t=((p[0]-ax)*ez-(p[1]-az)*ex)/den,u=((p[0]-ax)*dz-(p[1]-az)*dx)/den;if(t>0&&t<best&&u>=0&&u<=1&&ay+(by-ay)*t<b.top&&!(this.room?.b===b&&this.room.open(ax+dx*t,ay+(by-ay)*t,az+dz*t)))best=t}
      if(this.room?.b===b)best=this.room.ray(ax,ay,az,bx,by,bz,best)}
    return best}
  makeMinimap(S=.34){const B=this.bounds,W=Math.ceil((B.maxX-B.minX)*S),H=Math.ceil((B.maxZ-B.minZ)*S);const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');g.setTransform(S,0,0,S,-B.minX*S,-B.minZ*S);
    const poly=(r)=>{g.beginPath();r.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath()};
    g.fillStyle='#2b3138';g.fillRect(B.minX,B.minZ,B.maxX-B.minX,B.maxZ-B.minZ);
    g.fillStyle='#35503f';for(const l of this.d.land)if(l.k===1||l.k===2||l.k===7){poly(l.ring);g.fill()}
    g.fillStyle='#4a4632';for(const l of this.d.land)if(l.k===10){poly(l.ring);g.fill()}g.fillStyle='#2f6f93';for(const l of this.d.ponds){poly(l.ring);g.fill()}
    g.fillStyle='#2f6f93';g.beginPath();for(const r of this.d.river){r.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath()}g.fill('evenodd');
    g.fillStyle='#454c55';for(const b of this.d.bld)if(b.k!==1){poly(b.ring);g.fill()}
    g.lineCap=g.lineJoin='round';const ln=(p,w,s)=>{g.lineWidth=w;g.strokeStyle=s;g.beginPath();p.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.stroke()};
    for(const s of this.d.svc)ln(s.pts,4,'#555d67');for(const s of this.streets)ln(s.pts,s.half*2+3,'#1c2126');for(const s of this.streets)ln(s.pts,Math.max(9,s.half*2),s.cls>=5?'#e9d9b4':'#aeb6bf');for(const r of this.d.rails)ln(r,3,'#777');
    this.minimap=c;this.minimapScale=S}
}
