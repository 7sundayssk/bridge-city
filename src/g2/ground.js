// The ground of Bridge City. new Ground(world,{season,quality,q,renderer}) -> .group .update(x,z,burst) .wet(hour,night) .offsetAt(x,z) .dispose()
// Squares of terrain in a quadtree (half-metre cells underfoot, 32 m on the horizon), cut along the curbs by ground-geo.js, painted by ground-mat.js from the maps ground-bake.js draws.
import * as THREE from 'three/webgpu';
import {inRing,ringBox,Grid,hash} from '../core/data.js';
import {CORE} from '../world/world.js';
import {U} from './env.js';
import {RoadField,buildTile} from './ground-geo.js';
import {Fields} from './ground-bake.js';
import {groundMaterial} from './ground-mat.js';
import {FRAME} from './pool.js';
const ROOT=2048,LEAF=32;
export class Ground{
  constructor(world,opt){this.w=world;this.season=opt.season;this.winter=opt.season==='winter';this.q=opt.q??{low:0,medium:1,high:2}[opt.quality]??2;this.r=opt.renderer||globalThis.__game?.renderer;
    this.group=new THREE.Group();this.group.name='ground';this.river();this.index();
    this.road=new RoadField(world);this.fields=new Fields(world,this.r,this.q);
    const s=world.streets.find(s=>s.name==='21st Street East')||world.streets[0];this.angle=Math.atan2(s.pts[1][1]-s.pts[0][1],s.pts[1][0]-s.pts[0][0]);
    const h=world.d.bld.find(b=>b.id==='w467673365');let pebble=null; // the Dominion Building: its north half is Seven Sundays, with an exposed-pebble strip along the shop front
    if(h){const[a,b]=h.ring,l=Math.hypot(b[0]-a[0],b[1]-a[1]);pebble=[a[0],a[1],(b[0]-a[0])/l,(b[1]-a[1])/l,l*.56]}
    this.mat=groundMaterial(this.fields,{q:this.q,winter:this.winter,angle:this.angle,pebble});
    this.K=[.27,.39,.58][this.q];this.live=new Map();this.tick=0;this.roots=[];const b=world.bounds;for(let z=b.minZ;z<b.maxZ;z+=ROOT)for(let x=b.minX;x<b.maxX;x+=ROOT)this.roots.push(this.node(x,z,ROOT));
    for(const n of this.roots)this.make(n);this.show=new Set()}
  // the city map calls everything inside the downtown ring pavement; east of Spadina it is really river park
  river(){const w=this.w,d=w.d;if(d.riverPark)return;d.riverPark=true;const o=[];for(const[a,b]of[[71,1],[70,0],[1105,1],[437,1],[436,0],[209,1],[207,1]]){const s=w.streets.find(s=>s.id===a);if(!s)return;const p=b?[...s.pts].reverse():s.pts;s.river=b?-1:1;for(let i=1;i<p.length;i++){const q=p[i-1],r=p[i],l=Math.hypot(r[0]-q[0],r[1]-q[1])||1,h=s.half+2.6;o.push([(q[0]+r[0])/2-(r[1]-q[1])/l*h,(q[1]+r[1])/2+(r[0]-q[0])/l*h])}}
    const l={k:1,name:'Meewasin river park',ring:[...o,[800,-90],[800,420],[300,760],[120,690]]};l.box=ringBox(l.ring);d.land.push(l);w.lgrid.add(d.land.length-1,...l.box)}
  // which streets are where, how wide the crossing is at each end, which ones have corner bulbs and nose-in stalls (scatter and signals read these too)
  index(){const w=this.w,d=w.d,deg=w.graph.nodes.map(()=>[]);w.streets.forEach(s=>{deg[s.a].push(s);deg[s.b].push(s)});this.deg=deg;const tr=(n,s)=>deg[n].length<3?0:Math.max(...deg[n].filter(o=>o!==s).map(o=>o.half))+1.2;
    w.streets.forEach(s=>{s.tA=tr(s.a,s);s.tB=tr(s.b,s);s.box=ringBox(s.pts);const p=s.pts,q=p[p.length-1];s.core=inRing(p[0][0],p[0][1],CORE)&&inRing(q[0],q[1],CORE);
      const twin=s.oneway&&s.tw,nm=s.name||'';s.angle=!!(s.core&&!s.ys&&/^(2nd Avenue|21st Street)/.test(nm)&&(twin?s.lanes<2&&s.half>=7:!s.oneway&&s.half>=8.2));s.bulb=null;
      s.pave=!s.core||s.ys?0:/^2nd Avenue/.test(nm)?1:/^(21st Street|3rd Avenue)/.test(nm)?2:s.river&&s.id!==71&&s.id!==436&&s.id!==209&&s.id!==207?3:0;s.age=hash(s.id*1.7+3);s.park=s.angle?5.3:s.cls>=8||s.ys?0:s.half-s.lanes*(twin?1.7:1.6)>1.6?Math.min(2.4,s.half-s.lanes*1.7):s.half>4.4&&s.cls<5?2.1:.5;
      if(s.angle){const A=s.tA?s.tA+8.5:0,B=s.tB?s.tB+8.5:0;if(s.len>A+B+14&&(A||B))s.bulb={A,B,d:4.1}}});
    const mk=(l,p)=>{const g=new Grid(64);l.forEach((s,i)=>{const b=s.box||(s.box=ringBox(s.pts||s.ring));g.add(i,b[0]-p,b[1]+p,b[2]-p,b[3]+p)});return g};
    w.gS=mk(w.streets,14);w.gV=mk(d.svc,8);w.gP=mk(d.paths,4);w.gC=mk(d.cross,4);w.gL=mk(d.land,2);w.gB=mk(d.bld,2);w.gRl=d.rails.map(p=>({pts:p}));w.gR=mk(w.gRl,5);
    // where a crosswalk meets a nose-in street mid-block, the walk steps out there too
    for(const s of w.streets){if(!s.angle||s.len<60)continue;const M=[];for(const i of w.gC.box(...s.box)){const p=d.cross[i].pts;for(let k=1;k<p.length;k++){let v=0;for(let j=1;j<s.pts.length;j++){const a=s.pts[j-1],b=s.pts[j],c=p[k-1],e=p[k],X=b[0]-a[0],Z=b[1]-a[1],x=e[0]-c[0],z=e[1]-c[1],D=X*z-Z*x,l=Math.hypot(X,Z);if(Math.abs(D)>1e-6){const t=((c[0]-a[0])*z-(c[1]-a[1])*x)/D,u=((c[0]-a[0])*Z-(c[1]-a[1])*X)/D;if(t>=0&&t<1&&u>=0&&u<=1){const m=v+t*l;if(m>(s.tA||0)+26&&m<s.len-(s.tB||0)-26)M.push(m)}}v+=l}}}
      if(M.length){s.bulb=s.bulb||{A:0,B:0,d:4.1};s.bulb.M=M}}}
  node(x,z,s){return{x,z,s,mesh:null,kids:null,split:false,used:0}}
  make(n){if(n.mesh)return;const g=buildTile(this.road,n.s,n.x,n.z,this.winter,this.q?64:32),b=new THREE.BufferGeometry();b.setAttribute('position',new THREE.BufferAttribute(g.P,3));b.setAttribute('normal',new THREE.BufferAttribute(g.N,3));b.setAttribute('rd',new THREE.BufferAttribute(g.R,4));b.setAttribute('ex',new THREE.BufferAttribute(g.X,4,true));b.setIndex(new THREE.BufferAttribute(g.I,1));b.computeBoundingBox();b.computeBoundingSphere();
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
  dispose(){for(const n of[...this.live.values()])this.drop(n);this.mat.dispose();this.fields.dispose()}
}
