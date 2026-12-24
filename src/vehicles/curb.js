import * as THREE from 'three/webgpu';
import {Batch} from '../g2/cull.js';
import {createCarLOD,carGeo,carPaint,carModel,carEye,wheelInfo,inset,shadeMat,SHADE,COLS} from './models.js';
import {miscMat,glassMat} from '../g2/cars/mat.js';import {BUILD} from '../g2/cars/index.js';
import {ANGLE,at} from '../g2/ground-bake.js';
import {prof} from '../g2/ground-geo.js';
import {Vehicle} from './physics.js';
import {Grid,hash,inRing} from '../core/data.js';
import {CORE} from '../world/world.js';
// Cars parked at the curb, in lots and on driveways. All of them are instanced; the few within reach become real vehicles you can bump, shoot or take.
// What stands on a Saskatoon street: trucks and crossovers first. [kind, look, share of all parked cars]; the look is one of the kind's body styles in models.js.
const MIX=[['pickup',0,17],['pickup',1,7],['suv',1,16],['suv',0,13],['sedan',0,13.5],['hatch',0,7],['van',1,5],['bigsuv',0,5],['van',0,3.5],['sedan',2,2.6],['pickup',2,2.2],['lifted',0,2],['offroad',0,2.4],['muscle',0,1],['tuner',0,.8],['gt',0,.7],['sport',0,.5],['super',0,.3],['hotrod',0,.3],['cruiser',0,.9],['sportbike',0,.7],['dirtbike',0,.3],['quad',0,.3]],
  TOTAL=MIX.reduce((s,m)=>s+m[2],0),BIKES=new Set(['cruiser','sportbike','dirtbike','quad']);
// The toys always parked nearest the front door at 249 2nd Ave S.
export const LINEUP=['super','monster','dirtbike','quad','sportbike','sled','lifted','hotrod','gt','cruiser','offroad','tuner'];
const PAINT={super:0xc8440c,monster:0x3b2391,dirtbike:0x1f56c4,quad:0x9c1417,sportbike:0x1552b8,sled:0xc81d24,lifted:0x101215,hotrod:0x7a0f19,gt:0xb0b8be,cruiser:0x111316,offroad:0x46603f,tuner:0xe9e9e6};
export const curbGap=1.1,step=6.52;
const lotStep=2.76;
export class CurbCars{
  constructor(traffic){
    this.t=traffic;this.ctx=traffic.ctx;this.w=this.ctx.world;this.done=new Set();this.slots=[];this.grid=new Grid(48);this.live=new Set();this.at=[1e9,1e9];this.dirty=true;this._c=0;this._m=new THREE.Matrix4();this._q=new THREE.Quaternion();this._y=new THREE.Vector3(0,1,0);this._s=new THREE.Vector3(1,1,1);this._v=new THREE.Vector3();
    const w=this.w;this.lane=new Map();const angled=new Set(w.streets.filter(s=>s.angle).map(s=>s.id));for(const e of w.graph.edges){const l=traffic.lanes.get(e.id);if(!l)continue;if(angled.has(e.street))l.offset=e.oneway||e.rev===-1?-.7:1.3;const q=this.lane.get(e.street)||[];q.push(l);this.lane.set(e.street,q)}
    this.sg=new Grid(96);w.streets.forEach((s,i)=>{let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const p of s.pts){a=Math.min(a,p[0]);b=Math.max(b,p[0]);c=Math.min(c,p[1]);d=Math.max(d,p[1])}this.sg.add(i,a,b,c,d)});
    this.vg=new Grid(96);this.lots=w.d.svc.filter(s=>!s.alley&&s.half===2.9);this.lots.forEach((s,i)=>{let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const p of s.pts){a=Math.min(a,p[0]);b=Math.max(b,p[0]);c=Math.min(c,p[1]);d=Math.max(d,p[1])}this.vg.add(i,a,b,c,d)});
    this.dg=new Grid(48);this.drv=w.d.bld.filter(b=>b.drv);this.drv.forEach((b,i)=>this.dg.add(i,Math.min(b.drv[0],b.drv[2]),Math.max(b.drv[0],b.drv[2]),Math.min(b.drv[1],b.drv[3]),Math.max(b.drv[1],b.drv[3])));
    if(this.ctx.scene?.isScene)this.meshes();
  }
  meshes(){
    const q=({low:0,medium:1})[this.ctx.settings?.quality]??2;this.g=new THREE.Group();this.g.name='curb';this.b=new Map();[this.near,this.mid,this.far]=[[0,26,95],[11,48,190],[14,60,260]][q];this.ctx.scene.add(this.g);
    // near cars throw the shadow of their simple body: the shadow cameras get a layer of their own
    const e=this.ctx.engine;if(e?.sun?.shadow){for(const s of[e.sun.shadow,...(e.csm?.C||[]).map(c=>c.lamp?.shadow)])s?.camera.layers.enable(SHADE);carEye.shade=true}this.warm()}
  // every body style at every distance, made behind the loading screen
  warm(){if(!this.g)return;for(const k of new Set([...LINEUP,...MIX.flatMap(m=>COLS.map(c=>carModel(m[0],c)))]))for(const l of[...this.near?[0]:[],1,2,...carEye.shade?['s']:[]])this.bucket(k,l);
    // moving cars wear the same paint without the instancing: one hidden body of each, only there for engine.warm
    // (a detailed file still on its way is stood in for by the simple body: the shader is the same)
    const h=new THREE.Group();h.visible=false;h.name='car kinds';const put=(m,vs,cast)=>{m.userData.vs=vs;m.castShadow=cast;m.receiveShadow=true;h.add(m)};
    for(const k of Object.keys(BUILD)){const vs=createCarLOD(k,0xffffff).vs,g1=carGeo(k,1),g0=carGeo(k,0)||g1;for(const[g,far]of[[g0,false],[g1,true]]){if(!g?.parts?.paint)continue;put(new THREE.Mesh(g.parts.paint,carPaint(k,{far})),vs,far);if(!far&&g.parts.glass)put(new THREE.Mesh(g.parts.glass,glassMat()),vs,false);if(!far&&g.parts.misc)put(new THREE.Mesh(g.parts.misc,miscMat()),vs,false)}
      if(this.near&&!this.b.get(k+0)&&g1?.parts?.paint){const f=new THREE.BufferGeometry();for(const n in g1.parts.paint.attributes)f.setAttribute(n,g1.parts.paint.attributes[n]);f.setIndex(g1.parts.paint.index);f.setAttribute('ic',new THREE.InstancedBufferAttribute(new Float32Array(4),4));put(new THREE.InstancedMesh(f,carPaint(k,{inst:true}),1),{e:wheelInfo(g1.D)},false)}}
    this.g.add(h)}
  // the drawn copies of one body style at one level of detail
  bucket(k,l){const id=k+l;let b=this.b.get(id);if(b)return b;if(l==='s'){const g=carGeo(k,2),m=new THREE.InstancedMesh(inset(solid(k,g)),shadeMat(),160);m.count=0;m.visible=m.frustumCulled=false;m.castShadow=true;m.layers.set(SHADE);this.g.add(m);b={max:160,list:[m],items:[],at:new Map(),want:new Set(),cull:new Batch([m],160,.2)};b.cull.main=()=>0;this.b.set(id,b);return b}
    const g=l?carGeo(k,l):whole(k);if(!g)return null;const max=l?200:24,e=wheelInfo(g.D),ic=new THREE.InstancedBufferAttribute(new Float32Array(max*4),4);b={max,ic,list:[],items:[],at:new Map(),want:new Set()};
    for(const n of['paint','misc','glass']){if(!g.parts[n])continue;const f=new THREE.BufferGeometry();for(const a in g.parts[n].attributes)f.setAttribute(a,g.parts[n].attributes[a]);f.setIndex(g.parts[n].index);f.setAttribute('ic',ic);
      const m=new THREE.InstancedMesh(f,n==='paint'?carPaint(k,{inst:true,far:l>0}):n==='misc'?miscMat({inst:true}):glassMat({inst:true}),max);m.count=0;m.visible=m.frustumCulled=false;m.castShadow=carEye.shade?l>1&&n==='paint':n==='paint'||n==='misc'&&l<2;m.receiveShadow=true;m.userData.vs={e};if(n==='glass')m.renderOrder=2;this.g.add(m);b.list.push(m)}
    b.cull=new Batch(b.list,max,l?1e9:.2);this.b.set(id,b);return b}
  // side = [metres right of the centre line, right vector x, z, half width] on a street: the drawn road dips toward the gutter
  push(x,z,h,id,lane,t,lot,side){let r=hash(id*7.13+3)*TOTAL,m=MIX[2];for(const q of MIX)if((r-=q[2])<0){m=q;break}if(BIKES.has(m[0])&&this.ctx.settings?.season==='winter')m=MIX[2];const w=this.w;
    const Y=(a,b)=>w.terrain(a,b)-(side?prof(side[3]-Math.abs(side[0]+(a-x)*side[1]+(b-z)*side[2])):0),s=Math.sin(h),c=Math.cos(h),e=1.5,g=Y(x+s*e,z-c*e),b=Y(x-s*e,z+c*e),q=Y(x+c*.8,z+s*.8),u=Y(x-c*.8,z-s*.8);
    this.grid.add(this.slots.length,x,x,z,z);this.slots.push({x,z,y:(g+b+q+u)/4,h,kind:m[0],color:COLS[hash(id*3.7+11)*COLS.length|0]|m[1],pitch:Math.atan2(g-b,2*e),roll:Math.atan2(q-u,1.6),lane,t,lot,q:hash(id*1.9+5),d:hash(id*2.3+17),live:null,gone:false})}
  street(s){
    if(s.ys||s.cls>5||s.cls<2)return;const w=this.w,mid=s.pts[s.pts.length>>1],inC=inRing(mid[0],mid[1],CORE),pn=w.placeName(...mid),east=mid[0]>1845||mid[1]<-2004;
    const P=inC?.86:pn==='City Park'?.8:pn==='Nutana'||pn==='Varsity View'?.62:pn==='Caswell Hill'||pn==='North Park'||pn==='Riversdale'||pn==='Mayfair'?.42:pn==='University of Saskatchewan'?.3:east?(s.cls<=3?.17:0):.28;if(!P||!inC&&s.cls===5&&pn!=='City Park')return;
    const lanes=this.lane.get(s.id);if(!lanes)return;const fw=lanes.find(l=>!l.back)||lanes[0];const rv=lanes.length>1?lanes[1]:null;const T=s.tA?s.tA+3.4:0,U=s.tB?s.tB+3.4:0,a0=T+4.4,end=s.len-U-4.4;const truck=this.ctx.truck?.pos;if(s.angle)return this.nose(s,fw,rv,T,U,P);
    for(const sg of[1,-1]){if(sg<0&&!rv&&s.tw)continue;const l=sg>0?fw:rv||fw;if(s.half-curbGap-(l.offset||0)<2.2)continue;let acc=0,k=0;
      for(let i=1;i<s.pts.length;i++){const a=s.pts[i-1],b=s.pts[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.01)continue;const dx=(b[0]-a[0])/L,dz=(b[1]-a[1])/L;
        for(;;){const t=a0+step*(k+.5);if(t>acc+L||t>end-step*.45)break;k++;const id=s.id*91+k*2+(sg>0?0:1);if(hash(id*5.3)>P)continue;const o=(s.half-curbGap-.02-hash(id)*.1)*sg,f=t-acc,x=a[0]+dx*f-dz*o,z=a[1]+dz*f+dx*o;
          if(this.mouth(s,x-dz*2.1*sg,z+dx*2.1*sg,x,z))continue;if(truck&&Math.hypot(truck.x-x,truck.z-z)<7||Math.hypot(x+212,z-419)<8)continue;const rev=sg<0&&!!rv;const h=Math.atan2(dx,-dz)+(rev||sg<0&&!rv&&false?Math.PI:0);this.push(x,z,h+(hash(id+4)-.5)*.03,id,l,rev?s.len-t:t,false,[o,-dz,dx,s.half])}
        acc+=L}}
  }
  // the shopping streets: noses to the curb at 60 degrees, one car to a painted stall
  nose(s,fw,rv,T,U,P){const q=Math.sin(ANGLE.deg*Math.PI/180),c=Math.cos(ANGLE.deg*Math.PI/180),st=ANGLE.pitch/q,truck=this.ctx.truck?.pos,A=Math.max(T+3.4,s.bulb?.A?s.bulb.A+.6:0),B=Math.max(U+3.4,s.bulb?.B?s.bulb.B+.6:0);
    for(const sg of[1,-1]){if(sg<0&&s.oneway&&s.tw)continue;const l=sg>0?fw:rv||fw;for(let k=0;;k++){const t=A+st*(k+.5);if(t+st*.5>s.len-B)break;const id=s.id*91+k*2+(sg>0?0:1);if(hash(id*5.3)>P)continue;const g=at(s.pts,t);if(!g)break;const[px,pz,dx,dz]=g,nx=-dz*sg,nz=dx*sg,ux=nx*q+dx*sg*c,uz=nz*q+dz*sg*c,back=3.18+hash(id)*.35,x=px+nx*(s.half-.12)-ux*back,z=pz+nz*(s.half-.12)-uz*back,o=((x-px)*-dz+(z-pz)*dx);
      if(this.mouth(s,x-ux*2.4,z-uz*2.4,x,z)||truck&&Math.hypot(truck.x-x,truck.z-z)<6.4)continue;this.push(x,z,Math.atan2(ux,-uz)+(hash(id+4)-.5)*.05,id,l,rv&&sg<0?s.len-t:t,false,[o,-dz,dx,s.half])}}}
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
    this.stars=[];for(const kind of LINEUP){const i=near.findIndex(s=>kind!=='monster'||!s.lane||s.lane.edge.half-curbGap-s.lane.offset>2.5);if(i<0)continue;const s=near.splice(i,1)[0];s.kind=kind;s.color=PAINT[kind];s.star=s.fresh=true;this.stars.push(s)}this.dirty=true}
  // Keep a straight stretch of curb free (the lobby's start line). Show cars parked there move to the next open spot.
  clear([ax,az],[bx,bz]){
    const p=this.ctx.player.pos,L=Math.hypot(bx-ax,bz-az),s=(bx-ax)/L,c=(bz-az)/L;this.update(p,1);
    for(const q of this.slots){const x=q.x-ax,z=q.z-az,u=x*s+z*c;if(u>-3&&u<L+3&&Math.abs(x*c-z*s)<2.6)q.gone=true}
    for(const q of this.stars||[]){if(!q.gone)continue;let to=null,d=130;for(const r of this.slots){if(r.gone||r.star||r.live||r.lot||q.kind==='monster'&&r.lane&&r.lane.edge.half-curbGap-r.lane.offset<=2.5)continue;const k=Math.hypot(r.x-p.x,r.z-p.z);if(k<d){d=k;to=r}}if(to){to.kind=q.kind;to.color=q.color;to.star=to.fresh=true;q.star=false;this.stars[this.stars.indexOf(q)]=to}}
    this.dirty=true;this.update(p,1)}
  spec(k){const m=this._sp||(this._sp={});return m[k]||(m[k]=createCarLOD(k,0xffffff).userData.spec)}
  shown(s){return!s.gone&&(s.star||s.d<this.t.density)&&(s.star||s.lot||!(this.ctx.night>.5)||s.q<.55)}
  // Which copies stand where. A car keeps its place in the buffer from one fill to the next, so the motion vectors stay true.
  fill(px,pz){if(!this.g)return;this.at=[px,pz];this.dirty=false;for(const b of this.b.values())b.want.clear();const F=this.far,E=this._e||(this._e=new THREE.Euler(0,0,0,'YXZ')),C=this._cl||(this._cl=new THREE.Color()),l=[];
    for(const i of this.grid.box(px-F,px+F,pz-F,pz+F)){const s=this.slots[i];if(!this.shown(s)||s.live&&s.live.free)continue;const d=Math.hypot(s.x-px,s.z-pz);if(d<F)l.push([d,s])}l.sort((a,b)=>a[0]-b[0]);
    for(const[d,s]of l){const k=carModel(s.kind,s.color),h=s.lod??3;let n=d<this.near+(h<1?2:0)?0:d<this.mid+(h<2?4:0)?1:2,b=this.bucket(k,n);if(!b){this.dirty=true;b=this.bucket(k,n=1)}if(b.want.size>=b.max)b=this.bucket(k,n=n<2?n+1:2);if(b.want.size<b.max){b.want.add(s);s.lod=n;if(n<2&&carEye.shade)this.bucket(k,'s').want.add(s)}}
    for(const b of this.b.values()){const it=b.items,put=(s,i)=>{it[i]=s;b.at.set(s,i);E.set(s.pitch,-s.h,-s.roll);this._q.setFromEuler(E);this._m.compose(this._v.set(s.x,s.y,s.z),this._q,this._s);C.set(s.color);for(const m of b.list)m.setMatrixAt(i,this._m);b.ic?.setXYZW(i,C.r,C.g,C.b,s.q);b.cull.set(i,s.x,s.y+.8,s.z,3.4);ch=true};let ch=false;const free=[];
      for(let i=0;i<it.length;i++){const s=it[i];if(!b.want.has(s)){b.at.delete(s);free.push(i)}else if(s.fresh){s.fresh=false;put(s,i)}}
      for(const s of b.want)if(!b.at.has(s))put(s,free.length?free.shift():it.length);
      while(free.length){const i=free.pop();if(i===it.length-1){it.pop();ch=true;continue}const s=it.pop();put(s,i)}
      b.cull.size(it.length);if(ch)for(const m of b.list)m.instanceMatrix.needsUpdate=true;if(ch&&b.ic)b.ic.needsUpdate=true}}
  update(p,dt,speed=0){
    if(this.g&&this.ctx.camera){carEye.pos.copy(this.ctx.camera.position);carEye.on=true}
    this._c-=dt;const R=Math.min(74,27+speed*1.25);if(this._c>0&&!this.dirty)return;this._c=speed>8?.1:.2;const nt=this.ctx.night>.5;if(nt!==this._nt){this._nt=nt;this.dirty=true}
    this.gen(p.x,p.z,this.g?300:120);this.lineup();const T=this.t;
    for(const i of this.grid.box(p.x-R,p.x+R,p.z-R,p.z+R)){const s=this.slots[i];if(s.live||!this.shown(s)||(s.x-p.x)**2+(s.z-p.z)**2>R*R)continue;
      const mesh=T._mesh(s.kind,s.color,true),v=new Vehicle(this.ctx,mesh,s.kind,s.x,s.z,s.h);v.color=s.color;v.parked=true;v.ai=v.driver=v.engineOn=false;v.lane=s.lane;v.edge=s.lane?.edge||null;v.t=s.t;v.turn=null;v.serial=++T._serial;v.blocked=v.flee=v.dodge=v.offset=v.hornTime=v.clearance=0;v.factor=1;v.slot=s;v.free=!this.g;
      if(T._overlaps(v,.05)){T._poolMesh(v);continue}s.live=v;mesh.userData.setSeed(s.q);mesh.userData.setDamage(0);mesh.userData.setBrake(false);T._pose(v);mesh.visible=!this.g;this.ctx.scene?.add?.(mesh);T.parked.push(v);T.bodies.push(v)}
    for(let i=T.parked.length-1;i>=0;i--){const v=T.parked[i],s=v.slot;if(!s)continue;if(v.health<100&&!v.free)this.release(v);if((s.x-p.x)**2+(s.z-p.z)**2>(R+16)**2&&!v.free){s.live=null;v.mesh.visible=true;T._remove(v,T.parked,i)}else if(!this.shown(s)&&!v.free){s.live=null;v.mesh.visible=true;T._remove(v,T.parked,i)}}
    if(this.dirty||Math.hypot(p.x-this.at[0],p.z-this.at[1])>3)this.fill(p.x,p.z);
  }
  release(v){const s=v.slot;if(!s||v.free&&this.g)return;v.free=true;s.gone=true;v.mesh.visible=true;this.dirty=true} // it moved, burned or was taken: the drawn copy goes away
}
// paint and parts of the far version in one piece
const solids=new Map();
function solid(k,g){if(!solids.has(k)){const a=g.parts.paint,b=g.parts.misc,j=(n)=>{const x=a.attributes[n],y=b.attributes[n],o=new x.array.constructor(x.array.length+y.array.length);o.set(x.array);o.set(y.array,x.array.length);return new THREE.BufferAttribute(o,x.itemSize,x.normalized)},f=new THREE.BufferGeometry(),c=a.attributes.position.count;f.setAttribute('position',j('position'));f.setAttribute('normal',j('normal'));f.setIndex([...a.index.array,...Array.from(b.index.array,i=>i+c)]);f.computeBoundingSphere();solids.set(k,f)}return solids.get(k)}
// the detailed car with its wheels on, as one set of parts; null while its file is on the way
const wholes=new Map();
function whole(k){if(wholes.has(k))return wholes.get(k);const g=carGeo(k,0);if(!g)return null;const D=g.D,l=[[g.parts.misc,0,0,0]];g.wheels?.forEach((w,i)=>{for(const s of D.two?[0]:[0,1])for(const p of[w.spin,w.hub])if(p?.[s])l.push([p[s],D.two?0:(s?.5:-.5)*(i&&D.trackR||D.track),D.R,(i?.5:-.5)*D.wb])});
  const n=l.reduce((s,q)=>s+q[0].attributes.position.count,0),f=new THREE.BufferGeometry(),I=[];for(const a in l[0][0].attributes){const A=l[0][0].attributes[a],o=new A.array.constructor(n*A.itemSize);let b=0;for(const[p]of l){o.set(p.attributes[a].array,b);b+=p.attributes[a].array.length}f.setAttribute(a,new THREE.BufferAttribute(o,A.itemSize,A.normalized))}
  let b=0;const P=f.attributes.position.array;for(const[p,x,y,z]of l){const c=p.attributes.position.count;if(b)for(let i=b;i<b+c;i++){P[i*3]+=x;P[i*3+1]+=y;P[i*3+2]+=z}for(const i of p.index.array)I.push(i+b);b+=c}f.setIndex(new THREE.BufferAttribute(new Uint32Array(I),1));
  const r={D,parts:{...g.parts,misc:f}};wholes.set(k,r);return r}
