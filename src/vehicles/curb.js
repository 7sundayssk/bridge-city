import * as THREE from 'three';
import {createCarMesh,createCarLOD} from './models.js';
import {Vehicle} from './physics.js';
import {Grid,hash,inRing} from '../core/data.js';
import {CORE} from '../world/world.js';
// Cars parked at the curb, in lots and on driveways. All of them are instanced; the few within reach become real vehicles you can bump, shoot or take.
const KINDS=['pickup','suv','sedan','hatch','van','lifted','bigsuv','offroad','muscle','gt','super','tuner','hotrod','sportbike','cruiser','dirtbike','quad','sport','monster','sled'],
  MIX=[.22,.40,.53,.60,.63,.70,.77,.82,.855,.885,.91,.935,.95,.965,.98,.99,1,2,2,2];
// The toys always parked nearest the front door at 249 2nd Ave S.
export const LINEUP=['super','monster','dirtbike','quad','sportbike','sled','lifted','hotrod','gt','cruiser','offroad','tuner'];
const PAINT={super:0xf26a12,monster:0x5b2fd0,dirtbike:0x2fbf4b,quad:0xc8191d,sportbike:0x1767e0,sled:0xd7262e,lifted:0x14171b,hotrod:0x8e1420,gt:0xb9c2c9,cruiser:0x1b1d22,offroad:0x4d6b46,tuner:0xf2f2ef};
const COL=[0xe9eae6,0xe9eae6,0xf2f2ef,0x17191c,0x17191c,0x2b2f34,0x4b5157,0x4b5157,0x7d8489,0xa9aeb1,0xa9aeb1,0x1f3050,0x274a78,0x6d1a1c,0x8b2320,0x3f4a3a,0x6b5a48,0x9a8a72];
export const curbGap=1.1,step=6.52;
const lotStep=2.76;
export class CurbCars{
  constructor(traffic){
    this.t=traffic;this.ctx=traffic.ctx;this.w=this.ctx.world;this.done=new Set();this.slots=[];this.grid=new Grid(48);this.live=new Set();this.at=[1e9,1e9];this.dirty=true;this._c=0;this._m=new THREE.Matrix4();this._q=new THREE.Quaternion();this._y=new THREE.Vector3(0,1,0);this._s=new THREE.Vector3(1,1,1);this._v=new THREE.Vector3();
    const w=this.w;this.lane=new Map();for(const e of w.graph.edges){const l=traffic.lanes.get(e.id);if(!l)continue;const q=this.lane.get(e.street)||[];q.push(l);this.lane.set(e.street,q)}
    this.sg=new Grid(96);w.streets.forEach((s,i)=>{let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const p of s.pts){a=Math.min(a,p[0]);b=Math.max(b,p[0]);c=Math.min(c,p[1]);d=Math.max(d,p[1])}this.sg.add(i,a,b,c,d)});
    this.vg=new Grid(96);this.lots=w.d.svc.filter(s=>!s.alley&&s.half===2.9);this.lots.forEach((s,i)=>{let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const p of s.pts){a=Math.min(a,p[0]);b=Math.max(b,p[0]);c=Math.min(c,p[1]);d=Math.max(d,p[1])}this.vg.add(i,a,b,c,d)});
    this.dg=new Grid(48);this.drv=w.d.bld.filter(b=>b.drv);this.drv.forEach((b,i)=>this.dg.add(i,Math.min(b.drv[0],b.drv[2]),Math.max(b.drv[0],b.drv[2]),Math.min(b.drv[1],b.drv[3]),Math.max(b.drv[1],b.drv[3])));
    if(this.ctx.scene?.isScene)this.meshes();
  }
  meshes(){
    this.g=new THREE.Group();this.g.name='curb';this.m={};const low=this.ctx.settings?.quality==='low';this.near=low?0:44;this.far=low?150:250;
    for(const k of KINDS)for(const lo of[false,true]){if(!lo&&low)continue;const car=(lo?createCarLOD:createCarMesh)(k,0xffffff,{shadows:false});car.updateMatrixWorld(true);const by=new Map();
      car.traverse(o=>{if(!o.isMesh||!o.visible)return;const paint=o.material.isMeshStandardMaterial&&!o.material.transparent&&o===car.children[0];const key=paint?'paint':o.material.uuid;if(!by.has(key))by.set(key,{mat:o.material,paint,geo:[]});by.get(key).geo.push(o.geometry.clone().applyMatrix4(o.matrixWorld))});
      const max=lo?260:70,list=[];for(const q of by.values()){const g=merge(q.geo);const m=new THREE.InstancedMesh(g,q.mat,max);m.count=0;m.frustumCulled=false;m.castShadow=!q.mat.transparent&&(!lo||q.paint);m.receiveShadow=true;if(q.paint){m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(max*3),3)}this.g.add(m);list.push(m)}this.m[k+lo]={list,max,n:0}}
    this.ctx.scene.add(this.g);
  }
  push(x,z,h,id,lane,t,lot){const r=hash(id*7.13+3),k=KINDS[MIX.findIndex(v=>r<=v)]||'suv';const w=this.w;
    const y=w.terrain(x,z),s=Math.sin(h),c=Math.cos(h),e=1.5,g=w.terrain(x+s*e,z-c*e),b=w.terrain(x-s*e,z+c*e),q=w.terrain(x+c*.8,z+s*.8),u=w.terrain(x-c*.8,z-s*.8);
    this.grid.add(this.slots.length,x,x,z,z);this.slots.push({x,z,y:(g+b+q+u)/4,h,kind:k,color:COL[hash(id*3.7+11)*COL.length|0],pitch:Math.atan2(g-b,2*e),roll:Math.atan2(q-u,1.6),lane,t,lot,q:hash(id*1.9+5),d:hash(id*2.3+17),live:null,gone:false})}
  street(s){
    if(s.ys||s.cls>5||s.cls<2)return;const w=this.w,mid=s.pts[s.pts.length>>1],inC=inRing(mid[0],mid[1],CORE),pn=w.placeName(...mid),east=mid[0]>1845||mid[1]<-2004;
    const P=inC?.86:pn==='City Park'?.8:pn==='Nutana'||pn==='Varsity View'?.62:pn==='Caswell Hill'||pn==='North Park'||pn==='Riversdale'||pn==='Mayfair'?.42:pn==='University of Saskatchewan'?.3:east?(s.cls<=3?.17:0):.28;if(!P||!inC&&s.cls===5&&pn!=='City Park')return;
    const lanes=this.lane.get(s.id);if(!lanes)return;const fw=lanes.find(l=>!l.back)||lanes[0];const rv=lanes.length>1?lanes[1]:null;const a0=(s.tA||0)+7.4,end=s.len-(s.tB||0)-7.4;const truck=this.ctx.truck?.pos;
    for(const sg of[1,-1]){if(sg<0&&!rv&&s.tw)continue;const l=sg>0?fw:rv||fw;if(s.half-curbGap-(l.offset||0)<2.2)continue;let acc=0,k=0;
      for(let i=1;i<s.pts.length;i++){const a=s.pts[i-1],b=s.pts[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.01)continue;const dx=(b[0]-a[0])/L,dz=(b[1]-a[1])/L;
        for(;;){const t=a0+step*(k+.5);if(t>acc+L||t>end-step*.45)break;k++;const id=s.id*91+k*2+(sg>0?0:1);if(hash(id*5.3)>P)continue;const o=(s.half-curbGap-.02-hash(id)*.1)*sg,f=t-acc,x=a[0]+dx*f-dz*o,z=a[1]+dz*f+dx*o;
          if(this.mouth(s,x-dz*2.1*sg,z+dx*2.1*sg,x,z))continue;if(truck&&Math.hypot(truck.x-x,truck.z-z)<7||Math.hypot(x+212,z-419)<8)continue;const rev=sg<0&&!!rv;const h=Math.atan2(dx,-dz)+(rev||sg<0&&!rv&&false?Math.PI:0);this.push(x,z,h+(hash(id+4)-.5)*.03,id,l,rev?s.len-t:t)}
        acc+=L}}
  }
  mouth(s,x,z,cx,cz){const w=this.w;for(const i of w.rgrid.box(x-5,x+5,z-5,z+5)){const q=w.rseg[i];if(q.ref!==s&&(q.kind==='road'||q.kind==='lane')&&(!q.ref.cls||q.ref.name!==s.name)&&w.segDist(q,x,z)<q.half+2.6)return true}
    for(const i of this.dg.box(x-5,x+5,z-5,z+5)){const d=this.drv[i].drv;if(w.segDist({ax:d[0],az:d[1],bx:d[2],bz:d[3]},x,z)<d[4]/2+2.4)return true}
    for(const i of w.bgrid.at(cx,cz))if(inRing(cx,cz,w.d.bld[i].ring))return true;return false}
  lotRow(s,i0){const w=this.w;let len=0;for(let i=1;i<s.pts.length;i++)len+=Math.hypot(s.pts[i][0]-s.pts[i-1][0],s.pts[i][1]-s.pts[i-1][1]);if(len<14)return;
    for(const sg of[1,-1]){let acc=0,k=0;for(let i=1;i<s.pts.length;i++){const a=s.pts[i-1],b=s.pts[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.01)continue;const dx=(b[0]-a[0])/L,dz=(b[1]-a[1])/L;
      for(;;){const t=4+lotStep*(k+.5)+.05;if(t>acc+L||t>len-4)break;k++;const id=700000+i0*211+k*2+(sg>0?0:1);if(hash(id*5.3)>.46)continue;const f=t-acc,o=5.6*sg,x=a[0]+dx*f-dz*o,z=a[1]+dz*f+dx*o;let ok=w.surfaceAt(x,z)!=='water';
        if(ok)for(const j of w.rgrid.box(x-3,x+3,z-3,z+3)){const q=w.rseg[j];if(q.ref!==s&&(q.kind==='road'||q.kind==='lane')&&w.segDist(q,x,z)<q.half+2.3){ok=false;break}}
        if(ok){const v=this._v.set(x,w.terrain(x,z),z);const nx=-dz*sg,nz=dx*sg;for(const e of[-1.9,0,1.9]){v.set(x+nx*e,w.terrain(x,z),z+nz*e);if(w.collide(v,1.05,v.y)){ok=false;break}}}
        if(ok)this.push(x,z,Math.atan2(-dz*sg,-dx*sg)+(hash(id+2)<.3?Math.PI:0)+(hash(id+4)-.5)*.05,id,null,0,true)}
      acc+=L}}}
  gen(x,z,R){for(const i of this.sg.box(x-R,x+R,z-R,z+R)){if(this.done.has(i))continue;this.done.add(i);this.street(this.w.streets[i])}
    for(const i of this.vg.box(x-R,x+R,z-R,z+R)){const k=-1-i;if(this.done.has(k))continue;this.done.add(k);this.lotRow(this.lots[i],i)}
    for(const i of this.dg.box(x-R,x+R,z-R,z+R)){const k=1e7+i;if(this.done.has(k))continue;this.done.add(k);const b=this.drv[i],d=b.drv,L=Math.hypot(d[2]-d[0],d[3]-d[1]);if(L<6.6||hash(b.i*17+2)>.5)continue;const dx=(d[2]-d[0])/L,dz=(d[3]-d[1])/L,w2=d[4]>4.6,o=w2?(hash(b.i)<.5?-1.3:1.3):0;const e=3.3;this.push(d[0]+dx*e-dz*o,d[1]+dz*e+dx*o,Math.atan2(-dx,dz)+(hash(b.i*3)<.15?Math.PI:0),b.i*13+5,null,0,true)}}
  lineup(){const p=this.ctx.spawnPoint;if(this.stars||!p)return;const near=this.slots.filter(s=>!s.lot&&!s.live&&Math.hypot(s.x-p[0],s.z-p[1])<130).sort((a,b)=>Math.hypot(a.x-p[0],a.z-p[1])-Math.hypot(b.x-p[0],b.z-p[1]));if(!near.length)return;
    this.stars=[];for(const kind of LINEUP){const i=near.findIndex(s=>kind!=='monster'||!s.lane||s.lane.edge.half-curbGap-s.lane.offset>2.5);if(i<0)continue;const s=near.splice(i,1)[0];s.kind=kind;s.color=PAINT[kind];s.star=true;this.stars.push(s)}this.dirty=true}
  // Keep a straight stretch of curb free (the lobby's start line). Show cars parked there move to the next open spot.
  clear([ax,az],[bx,bz]){
    const p=this.ctx.player.pos,L=Math.hypot(bx-ax,bz-az),s=(bx-ax)/L,c=(bz-az)/L;this.update(p,1);
    for(const q of this.slots){const x=q.x-ax,z=q.z-az,u=x*s+z*c;if(u>-3&&u<L+3&&Math.abs(x*c-z*s)<2.6)q.gone=true}
    for(const q of this.stars||[]){if(!q.gone)continue;let to=null,d=130;for(const r of this.slots){if(r.gone||r.star||r.live||r.lot||q.kind==='monster'&&r.lane&&r.lane.edge.half-curbGap-r.lane.offset<=2.5)continue;const k=Math.hypot(r.x-p.x,r.z-p.z);if(k<d){d=k;to=r}}if(to){to.kind=q.kind;to.color=q.color;to.star=true;q.star=false;this.stars[this.stars.indexOf(q)]=to}}
    this.dirty=true;this.update(p,1)}
  spec(k){const m=this._sp||(this._sp={});return m[k]||(m[k]=createCarLOD(k,0xffffff).userData.spec)}
  shown(s){return!s.gone&&(s.star||s.d<this.t.density)&&(s.star||s.lot||!(this.ctx.night>.5)||s.q<.55)}
  fill(px,pz){if(!this.g)return;this.at=[px,pz];this.dirty=false;for(const k in this.m)this.m[k].n=0;const F=this.far;const l=this.grid.box(px-F,px+F,pz-F,pz+F).map(i=>this.slots[i]);const c=[];for(const s of l){if(!this.shown(s)||s.live&&s.live.free)continue;const d=Math.hypot(s.x-px,s.z-pz);if(d<F)c.push([d,s])}c.sort((a,b)=>a[0]-b[0]);
    const E=this._e||(this._e=new THREE.Euler(0,0,0,'YXZ')),C=this._cl||(this._cl=new THREE.Color());
    for(const[d,s]of c){let b=this.m[s.kind+(d>=this.near)];if(b.n>=b.max)b=this.m[s.kind+true];if(b.n>=b.max)continue;E.set(s.pitch,-s.h,-s.roll);this._q.setFromEuler(E);this._m.compose(this._v.set(s.x,s.y,s.z),this._q,this._s);C.set(s.color);for(const m of b.list){m.setMatrixAt(b.n,this._m);if(m.instanceColor)m.setColorAt(b.n,C)}b.n++}
    for(const k in this.m)for(const m of this.m[k].list){m.count=this.m[k].n;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}}
  update(p,dt,speed=0){
    this._c-=dt;const R=Math.min(74,27+speed*1.25);if(this._c>0&&!this.dirty)return;this._c=speed>8?.1:.2;const nt=this.ctx.night>.5;if(nt!==this._nt){this._nt=nt;this.dirty=true}
    this.gen(p.x,p.z,this.g?300:120);this.lineup();const T=this.t;
    for(const i of this.grid.box(p.x-R,p.x+R,p.z-R,p.z+R)){const s=this.slots[i];if(s.live||!this.shown(s)||(s.x-p.x)**2+(s.z-p.z)**2>R*R)continue;
      const mesh=T._mesh(s.kind,s.color,true),v=new Vehicle(this.ctx,mesh,s.kind,s.x,s.z,s.h);v.color=s.color;v.parked=true;v.ai=v.driver=v.engineOn=false;v.lane=s.lane;v.edge=s.lane?.edge||null;v.t=s.t;v.turn=null;v.serial=++T._serial;v.blocked=v.flee=v.dodge=v.offset=v.hornTime=v.clearance=0;v.factor=1;v.slot=s;v.free=!this.g;
      if(T._overlaps(v,.05)){T._poolMesh(v);continue}s.live=v;mesh.userData.setDamage(0);mesh.userData.setBrake(false);T._pose(v);mesh.visible=!this.g;this.ctx.scene?.add?.(mesh);T.parked.push(v);T.bodies.push(v)}
    for(let i=T.parked.length-1;i>=0;i--){const v=T.parked[i],s=v.slot;if(!s)continue;if(v.health<100&&!v.free)this.release(v);if((s.x-p.x)**2+(s.z-p.z)**2>(R+16)**2&&!v.free){s.live=null;v.mesh.visible=true;T._remove(v,T.parked,i)}else if(!this.shown(s)&&!v.free){s.live=null;v.mesh.visible=true;T._remove(v,T.parked,i)}}
    if(this.dirty||Math.hypot(p.x-this.at[0],p.z-this.at[1])>9)this.fill(p.x,p.z);
  }
  release(v){const s=v.slot;if(!s||v.free&&this.g)return;v.free=true;s.gone=true;v.mesh.visible=true;this.dirty=true} // it moved, burned or was taken: the drawn copy goes away
}
function merge(l){const n={},c=l.reduce((s,g)=>s+g.attributes.position.count,0);for(const k in l[0].attributes){const z=l[0].attributes[k].itemSize,a=new Float32Array(c*z);let o=0;for(const g of l){a.set(g.attributes[k].array,o);o+=g.attributes[k].array.length}n[k]=new THREE.BufferAttribute(a,z)}const I=[];let b=0;for(const g of l){for(const i of g.index.array)I.push(i+b);b+=g.attributes.position.count}const g=new THREE.BufferGeometry();for(const k in n)g.setAttribute(k,n[k]);g.setIndex(I);g.computeBoundingSphere();return g}
