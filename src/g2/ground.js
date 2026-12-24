// The ground of Bridge City. new Ground(world,{season,quality,q,renderer}) -> .group .update(x,z,burst) .wet(hour,night) .offsetAt(x,z) .dispose()
// Squares of terrain in a quadtree (half-metre cells underfoot, 32 m on the horizon), cut along the curbs by ground-geo.js, painted by ground-mat.js from the maps ground-bake.js draws.
import * as THREE from 'three/webgpu';
import {Fn,If,attribute,positionWorld,vec2,vec3,vec4,float,mix,smoothstep,step,floor,fract,min,max,abs,dot,sin,clamp,fwidth} from 'three/tsl';
import {inRing,ringBox,Grid,hash} from '../core/data.js';
import {CORE} from '../world/world.js';
import {U} from './env.js';
import {RoadField,buildTile} from './ground-geo.js';
import {Fields} from './ground-bake.js';
import {groundMaterial} from './ground-mat.js';
import {FRAME} from './pool.js';
import {riverFront} from './landmarks/riverlanding.js';
const ROOT=2048,LEAF=32;
// River Landing: these streets are laid in unit pavers from curb to curb (2nd Avenue below 19th, the roundabout, Spadina to the Traffic Bridge, Saunders Place, the market streets)
const UNIT=new Set([58,1156,1164,1165,1155,333,335,1157,1158,1159,1160,1161,1162,1163,428,1407,1408,1235,1236,1237,1238]),LANDING=[[-452,-140,664,876],[-690,-545,600,770]];
const landing=(x0,x1,z0,z1)=>LANDING.some(b=>x1>b[0]&&x0<b[1]&&z1>b[2]&&z0<b[3]);
export class Ground{
  constructor(world,opt){this.w=world;this.season=opt.season;this.winter=opt.season==='winter';this.q=opt.q??{low:0,medium:1,high:2}[opt.quality]??2;this.r=opt.renderer||globalThis.__game?.renderer;
    this.group=new THREE.Group();this.group.name='ground';this.river();this.index();
    this.road=new RoadField(world);this.fields=new Fields(world,this.r,this.q);
    const s=world.streets.find(s=>s.name==='21st Street East')||world.streets[0];this.angle=Math.atan2(s.pts[1][1]-s.pts[0][1],s.pts[1][0]-s.pts[0][0]);
    const h=world.d.bld.find(b=>b.id==='w467673365');let pebble=null; // the Dominion Building: its north half is Seven Sundays, with an exposed-pebble strip along the shop front
    if(h){const[a,b]=h.ring,l=Math.hypot(b[0]-a[0],b[1]-a[1]);pebble=[a[0],a[1],(b[0]-a[0])/l,(b[1]-a[1])/l,l*.56]}
    this.mat=groundMaterial(this.fields,{q:this.q,winter:this.winter,angle:this.angle,pebble,engine:opt.engine});
    this.paving();unitRoad(this.mat);plaza(this.mat);this.front=riverFront(world);this.group.add(this.front);
    this.K=[.27,.39,.58][this.q];this.live=new Map();this.tick=0;this.roots=[];const b=world.bounds;for(let z=b.minZ;z<b.maxZ;z+=ROOT)for(let x=b.minX;x<b.maxX;x+=ROOT)this.roots.push(this.node(x,z,ROOT));
    for(const n of this.roots)this.make(n);this.show=new Set()}
  // the city map calls everything inside the downtown ring pavement; east of Spadina it is really river park
  river(){const w=this.w,d=w.d;if(d.riverPark)return;d.riverPark=true;const o=[];for(const[a,b]of[[71,1],[70,0],[1105,1],[437,1],[436,0],[209,1],[207,1]]){const s=w.streets.find(s=>s.id===a);if(!s)return;const p=b?[...s.pts].reverse():s.pts;s.river=b?-1:1;for(let i=1;i<p.length;i++){const q=p[i-1],r=p[i],l=Math.hypot(r[0]-q[0],r[1]-q[1])||1,h=s.half+2.6;o.push([(q[0]+r[0])/2-(r[1]-q[1])/l*h,(q[1]+r[1])/2+(r[0]-q[0])/l*h])}}
    const l={k:1,name:'Meewasin river park',ring:[...o,[800,-90],[800,420],[300,760],[120,690]]};l.box=ringBox(l.ring);d.land.push(l);w.lgrid.add(d.land.length-1,...l.box)}
  // extra hard ground the map does not have: the paved river walk and squares (field C), the concrete median of 22nd Street (field A)
  paving(){const w=this.w,d=w.d,F=this.fields,C=[[-316,790,-316,790,15],[-276,841,-276,841,10],[-317,839,-317,841,15],[-330,845,-300,846,8]],A=[];const line=(p,h,o)=>{for(let i=1;i<p.length;i++)o.push([...p[i-1],...p[i],h])};
    for(const s of d.paths){const m=s.pts[s.pts.length>>1];if(s.k===1&&m[0]>-445&&m[0]<-136&&m[1]>800&&m[1]<872)line(s.pts,m[1]>850&&m[0]<-186?4.7:m[0]<-280?2.6:1.9,C)}
    for(const s of w.streets){if(!UNIT.has(s.id))continue;if(s.pts[0][0]>-600&&s.pts[0][0]<-150&&/^Spadina/.test(s.name)&&!s.tw)line(s.pts.map(p=>[p[0],p[1]+s.half+3.6]),3.4,C)}
    for(let x=-616;x<-574;x+=6)C.push([x,620,x,680,3.4]); // Market Square
    for(const s of w.streets){if(!/^22nd Street/.test(s.name)||!s.oneway||!s.tw||s.tw-s.half*2<.5)continue;const h=(s.tw-s.half*2)/2+.6;for(let i=1;i<s.pts.length;i++){const a=s.pts[i-1],b=s.pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,x=(b[1]-a[1])/l*s.tw/2,z=-(b[0]-a[0])/l*s.tw/2;A.push([a[0]+x,a[1]+z,b[0]+x,b[1]+z,h])}}
    // the Clubhouse corner is plain concrete walk with one paved patch (plaza below), so the paver bands stop short of it
    const B0=F.bands;F.bands=function(...a){const o=[];for(const q of B0.apply(this,a)){const[ax,az,bx,bz,h]=q,dx=bx-ax,dz=bz-az,A=dx*dx+dz*dz||1,m=((CLUB[0]-ax)*dx+(CLUB[1]-az)*dz)/A,k=CLUB[2]**2-(ax+dx*m-CLUB[0])**2-(az+dz*m-CLUB[1])**2;if(k<=0){o.push(q);continue}const w=Math.sqrt(k/A);if(m-w>.02)o.push([ax,az,ax+dx*Math.min(1,m-w),az+dz*Math.min(1,m-w),h]);if(m+w<.98)o.push([ax+dx*Math.max(0,m+w),az+dz*Math.max(0,m+w),bx,bz,h])}return o};
    const g=F.gather;F.gather=function(k,cx,cz,hx,hz,res){g.call(this,k,cx,cz,hx,hz,res);const l=k==='A'?A:k==='C'?C:null;if(l)for(const q of l){if(Math.min(q[0],q[2])-q[4]>cx+hx||Math.max(q[0],q[2])+q[4]<cx-hx||Math.min(q[1],q[3])-q[4]>cz+hz||Math.max(q[1],q[3])+q[4]<cz-hz)continue;this.L.add(q[0]-cx,q[1]-cz,q[2]-cx,q[3]-cz,q[4],k==='A'?3:0,0,0)}};F.city()}
  // mark the paver streets in a finished tile: a negative parking width (ex.y) says unit pavers; walks around them get the tan stones
  mark(g,n){const X=g.X,R=g.R,P=g.P,w=this.w;for(let i=0;i<P.length/3;i++){if(X[i*4])continue;const x=P[i*3]+n.x,z=P[i*3+2]+n.z;if(!landing(x,x,z,z))continue;const e=R[i*3],twin=e===0&&i&&!X[i*4-4]&&R[i*3-3]===0&&P[i*3]===P[i*3-3]&&P[i*3+2]===P[i*3-1];
      if(e>0||twin){this.road.e(x,z);const q=this.road.o.s;if(q&&UNIT.has(w.streets[q.k].id))X[i*4+1]=128-Math.max(6,X[i*4+1]-128)}else if(X[i*4+3]<128)X[i*4+1]=160}}
  // which streets are where, how wide the crossing is at each end, which ones have corner bulbs and nose-in stalls (scatter and signals read these too)
  index(){const w=this.w,d=w.d;for(const n of w.graph.nodes){const s=new Set([...n.out,...n.inc].map(i=>w.graph.edges[i].name));if(s.has('21st Street East')&&s.has('3rd Avenue South'))n.bar=4.3} // stop lines and traffic lights the map leaves out
    const deg=w.graph.nodes.map(()=>[]);w.streets.forEach(s=>{deg[s.a].push(s);deg[s.b].push(s)});this.deg=deg;const tr=(n,s)=>deg[n].length<3?0:Math.max(...deg[n].filter(o=>o!==s).map(o=>o.half))+1.2;
    w.streets.forEach(s=>{s.tA=tr(s.a,s);s.tB=tr(s.b,s);s.box=ringBox(s.pts);const p=s.pts,q=p[p.length-1];s.core=inRing(p[0][0],p[0][1],CORE)&&inRing(q[0],q[1],CORE)||/^Broadway/.test(s.name)&&Math.min(p[0][1],q[1])>1130;
      const twin=s.oneway&&s.tw,nm=s.name||'';s.angle=!!(s.core&&!s.ys&&/^(2nd Avenue|21st Street)/.test(nm)&&(twin?s.lanes<2&&s.half>=7:!s.oneway&&s.half>=8.2));s.bulb=null;
      s.pave=!s.core||s.ys?0:/^2nd Avenue/.test(nm)?1:/^(21st Street|3rd Avenue|Broadway)/.test(nm)?2:s.river&&s.id!==71&&s.id!==436&&s.id!==209&&s.id!==207?3:0;s.age=hash(s.id*1.7+3);s.park=s.angle?5.3:s.cls>=8||s.ys?0:s.half-s.lanes*(twin?1.7:1.6)>1.6?Math.min(2.4,s.half-s.lanes*1.7):s.half>4.4&&s.cls<5?2.1:.5;
      if(s.angle){const A=s.tA?s.tA+8.5:0,B=s.tB?s.tB+8.5:0;if(s.len>A+B+14&&(A||B))s.bulb={A,B,d:4.1}}});
    const mk=(l,p)=>{const g=new Grid(64);l.forEach((s,i)=>{const b=s.box||(s.box=ringBox(s.pts||s.ring));g.add(i,b[0]-p,b[1]+p,b[2]-p,b[3]+p)});return g};
    w.gS=mk(w.streets,14);w.gV=mk(d.svc,8);w.gP=mk(d.paths,4);w.gC=mk(d.cross,4);w.gL=mk(d.land,2);w.gB=mk(d.bld,2);w.gRl=d.rails.map(p=>({pts:p}));w.gR=mk(w.gRl,5);
    // where a crosswalk meets a nose-in street mid-block, the walk steps out there too
    for(const s of w.streets){if(!s.angle||s.len<60)continue;const M=[];for(const i of w.gC.box(...s.box)){const p=d.cross[i].pts;for(let k=1;k<p.length;k++){let v=0;for(let j=1;j<s.pts.length;j++){const a=s.pts[j-1],b=s.pts[j],c=p[k-1],e=p[k],X=b[0]-a[0],Z=b[1]-a[1],x=e[0]-c[0],z=e[1]-c[1],D=X*z-Z*x,l=Math.hypot(X,Z);if(Math.abs(D)>1e-6){const t=((c[0]-a[0])*z-(c[1]-a[1])*x)/D,u=((c[0]-a[0])*Z-(c[1]-a[1])*X)/D;if(t>=0&&t<1&&u>=0&&u<=1){const m=v+t*l;if(m>(s.tA||0)+26&&m<s.len-(s.tB||0)-26)M.push(m)}}v+=l}}}
      if(M.length){s.bulb=s.bulb||{A:0,B:0,d:4.1};s.bulb.M=M}}}
  node(x,z,s){return{x,z,s,mesh:null,kids:null,split:false,used:0}}
  make(n){if(n.mesh)return;const g=buildTile(this.road,n.s,n.x,n.z,this.winter,this.q?64:32),b=new THREE.BufferGeometry();if(n.s<=256&&landing(n.x,n.x+n.s,n.z,n.z+n.s))this.mark(g,n);b.setAttribute('position',new THREE.BufferAttribute(g.P,3));b.setAttribute('normal',new THREE.BufferAttribute(g.N,3));b.setAttribute('rd',new THREE.BufferAttribute(g.R,3));b.setAttribute('st',new THREE.BufferAttribute(g.S,4,true));b.setAttribute('ex',new THREE.BufferAttribute(g.X,4,true));b.setIndex(new THREE.BufferAttribute(g.I,1));b.computeBoundingBox();b.computeBoundingSphere();
    const m=n.mesh=new THREE.Mesh(b,this.mat);m.position.set(n.x,0,n.z);m.receiveShadow=true;m.matrixAutoUpdate=false;m.updateMatrix();m.visible=false;m.name='ground '+n.s;this.group.add(m);this.live.set(m,n)}
  drop(n){if(!n.mesh)return;this.group.remove(n.mesh);n.mesh.geometry.dispose();this.live.delete(n.mesh);n.mesh=null}
  dist(n,x,z){return Math.hypot(Math.max(n.x-x,0,x-n.x-n.s),Math.max(n.z-z,0,z-n.z-n.s))}
  visit(n,x,z){const d=this.dist(n,x,z),b=this.w.bounds;if(n.x>=b.maxX||n.z>=b.maxZ)return;n.used=this.tick;
    if(n.s>LEAF&&d<n.s*this.K*(n.split?1.15:1)){if(!n.kids){const h=n.s/2;n.kids=[this.node(n.x,n.z,h),this.node(n.x+h,n.z,h),this.node(n.x,n.z+h,h),this.node(n.x+h,n.z+h,h)]}
      let ok=true;for(const k of n.kids){if(k.x>=b.maxX||k.z>=b.maxZ||k.mesh)continue;ok=false;this.want.push([this.dist(k,x,z)/k.s,k])}
      if(ok){n.split=true;for(const k of n.kids)this.visit(k,x,z);return}
      // children not ready: keep this square, but let them get built (their own children follow later)
      if(!n.mesh)this.want.push([-1,n])}
    else n.split=false;
    if(n.mesh)this.show.add(n.mesh);else this.want.push([-1,n])}
  update(x,z,burst=1){const T0=performance.now(),r=this.move(x,z,burst);FRAME.ms+=performance.now()-T0;return r}
  move(x,z,burst){this.tick++;const all=burst>4;if(this.pit!==this.w.pitGrid){const w=this.w;this.pit=w.pitGrid;w.treeAt=(w.props||[]).filter(p=>p&&p.type==='tree').map(p=>[p.x,p.z,p.r]);w.treeGrid=new Grid(32);w.treeAt.forEach((p,i)=>w.treeGrid.add(i,p[0],p[0],p[1],p[1]));this.fields.c0.value.set(1e6,1e6);this.fields.c1.value.set(1e6,1e6)}
    const baked=this.fields.update(x,z,all&&Math.hypot(x-(this.lx??1e9),z-(this.lz??1e9))>20);
    const mv=Math.hypot(x-(this.vx??1e9),z-(this.vz??1e9));if(!all&&(baked||mv<2&&!this.busy))return this.busy?1:0;this.vx=x;this.vz=z;if(all){this.lx=x;this.lz=z}
    for(let pass=0;pass<(all?12:1);pass++){this.want=[];const old=this.show;this.show=new Set();for(const n of this.roots)this.visit(n,x,z);for(const m of old)if(!this.show.has(m))m.visible=false;for(const m of this.show)m.visible=true;
      this.busy=this.want.length>0;if(!this.busy)break;this.want.sort((a,b)=>a[0]-b[0]);const t=performance.now();for(const[,n]of this.want){this.make(n);if(!all&&performance.now()-t>2.5)break}}
    if(this.live.size>190){const l=[...this.live.values()].filter(n=>n.s<ROOT&&!n.mesh.visible&&n.used<this.tick-60).sort((a,b)=>a.used-b.used);for(const n of l.slice(0,this.live.size-170))this.drop(n)}
    return this.busy?1:0}
  // evening showers: from supper on the streets are damp, by day only the low spots hold a little water
  wet(hour,night){const h=(hour+24)%24,k=THREE.MathUtils.smoothstep,e=h>12?k(h,17.2,19.5):1-k(h,6.5,9.5);U.wet.value=this.winter?.18*night:Math.max(e*.8,night*.9)}
  // metres between world.terrain and the drawn surface (never above it): -0.014 in the driving lanes, -0.13 at the gutter, 0 on walks, down to -0.12 on curb ramps
  offsetAt(x,z){return this.road.offset(x,z)}
  dispose(){for(const n of[...this.live.values()])this.drop(n);this.mat.dispose();this.fields.dispose();this.front.traverse(o=>o.geometry?.dispose())}
}
const CLUB=[-46.5,361.5,11];
// the patch behind the chains at the Clubhouse: charcoal pavers with terracotta diamonds, a concrete edge along the curb
function plaza(m){const base=m.colorNode;m.colorNode=Fn(()=>{const c=base.toVar(),q=positionWorld.xz.sub(vec2(-47.1,358.6)).toVar(),e=attribute('rd','vec3').x;
    If(abs(q.x).add(abs(q.y)).lessThan(11),()=>{const p=vec2(q.x.mul(-.842).add(q.y.mul(.539)),q.x.mul(.539).add(q.y.mul(.842))).toVar(),px=max(fwidth(p.x),fwidth(p.y)).toVar(),near=smoothstep(.09,.02,px).toVar();
      const side=min(min(p.x.add(4.3).sub(p.y.max(0).mul(.35)),float(4.9).sub(p.x).sub(p.y.max(0).mul(.55))),float(2.9).sub(p.y)),k=smoothstep(0,px.add(.01),min(side,e.negate().sub(.62))).toVar();
      const t=p.div(.2).toVar(),i=floor(t).toVar(),f=fract(t).toVar(),b=i.x.mod(4).add(4).mod(4),r=i.y.mod(4).add(4).mod(4),red=max(step(b,.5).mul(step(r,.5)),step(abs(b.sub(2)),.5).mul(step(abs(r.sub(2)),.5))).toVar();
      const v=fract(f.y.mul(2)),u=fract(t.x.add(step(.5,f.y).mul(.5))),h=fract(sin(dot(vec3(floor(t.x.add(step(.5,f.y).mul(.5))),i.y,step(.5,f.y)),vec3(12.99,78.23,37.7))).mul(43758.5453));
      const j=mix(min(min(u,u.oneMinus()).mul(.2),min(v,v.oneMinus()).mul(.1)),min(min(f.x,f.x.oneMinus()),min(f.y,f.y.oneMinus())).mul(.2),red),joint=smoothstep(px.mul(.7).add(.006),.001,j).mul(near);
      const grey=mix(vec3(.094,.090,.088),vec3(.150,.143,.138),h),brick=vec3(.330,.150,.082).mul(h.mul(.3).add(.85)),s=mix(mix(vec3(.150,.124,.112),mix(grey,brick,red),smoothstep(.30,.08,px)),vec3(.06,.055,.05),joint.mul(.6));
      const l=clamp(dot(c.rgb,vec3(.2126,.7152,.0722)).div(.27),.8,1.15);c.assign(vec4(mix(c.rgb,s.mul(l),k),c.a))});return c})()}
// herringbone pavers over the finished street colour: water, dust and paint of the street stay, its cracks and tar almost go
function unitRoad(m){const base=m.colorNode;m.colorNode=Fn(()=>{const c=base.toVar(),rd=attribute('rd','vec3'),ex=attribute('ex','vec4'),w=step(ex.x,.01).mul(step(0,rd.x)).mul(step(rd.x,50)).mul(smoothstep(.499,.485,ex.y)).toVar();
    const p=positionWorld.xz.div(.115).toVar(),px=max(fwidth(p.x),fwidth(p.y)).toVar(),i=floor(p).toVar(),f=fract(p).toVar(),k=i.x.sub(i.y).mod(4).toVar(),hz=step(k,1.5),b=mix(step(k,2.5),step(.5,k),hz).toVar();
    const u=mix(f.y,f.x,hz).add(b),v=mix(f.x,f.y,hz),id=i.sub(mix(vec2(0,1),vec2(1,0),hz).mul(b)).toVar(),e=min(min(u,float(2).sub(u)),min(v,v.oneMinus())),h=fract(sin(dot(id.mod(512),vec2(12.9898,78.233))).mul(43758.5453)).toVar();
    const near=smoothstep(.9,.25,px),joint=smoothstep(px.add(.055),.02,e).mul(near),edge=smoothstep(.55,.35,rd.x);
    const stone=mix(vec3(.166,.150,.128),mix(mix(vec3(.128,.119,.107),vec3(.205,.184,.154),h),vec3(.178,.140,.112),step(.86,h)),near).mul(joint.mul(.42).oneMinus()).mul(mix(vec3(1),vec3(1.18,1.18,1.2),edge));
    const l=dot(c.rgb,vec3(.2126,.7152,.0722)).toVar(),keep=smoothstep(.26,.36,l),shade=clamp(l.div(.112),.72,1.25);
    return vec4(mix(c.rgb,stone.mul(mix(shade,float(1),.45)).mul(clamp(l.div(.075),.35,1)),w.mul(keep.oneMinus())),1)})()}
