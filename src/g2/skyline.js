// What the houses hide. Down in the streets the far town, the river, the bridges and the ground behind the next blocks cannot be seen, but the graphics card still draws them.
// Skyline looks round from the eye over a map of the building heights (4 m squares) and takes whatever lies wholly below the roof line off the drawing list. Nothing else changes: it only uses layers.
import {inRing} from '../core/data.js';
import {U} from './env.js';
const CELL=4,X0=-900,Z0=-500,NX=380,NZ=380,RAYS=720,STEP=3,REACH=[190,420],TAU=Math.PI*2;
export class Skyline{
  constructor(world){this.w=world;this.at=[1e9,0,0];this.items=null;this.boxes=new WeakMap();this.h=REACH.map(()=>new Float32Array(RAYS));this.t=0;
    // a square counts only when the whole of it is inside one house, and houses count a little lower than they are
    const H=this.H=new Float32Array(NX*NZ),I=this.I=new Int32Array(NX*NZ);world.d.bld.forEach((b,n)=>{if(b.skip||!(b.h>=6)||b.box[1]<X0||b.box[0]>X0+NX*CELL||b.box[3]<Z0||b.box[2]>Z0+NZ*CELL)return;let y=1e9;for(const p of b.ring)y=Math.min(y,world.terrain(p[0],p[1]));y+=b.h*.8;
      for(let j=Math.max(0,Math.ceil((b.box[2]-Z0)/CELL));j<Math.min(NZ,Math.floor((b.box[3]-Z0)/CELL));j++)for(let i=Math.max(0,Math.ceil((b.box[0]-X0)/CELL));i<Math.min(NX,Math.floor((b.box[1]-X0)/CELL));i++){const x=X0+i*CELL,z=Z0+j*CELL;if(H[j*NX+i]<y&&inRing(x,z,b.ring)&&inRing(x+CELL,z,b.ring)&&inRing(x,z+CELL,b.ring)&&inRing(x+CELL,z+CELL,b.ring)){H[j*NX+i]=y;I[j*NX+i]=n+1}}})}
  // the things that may be hidden, each with its box: [meshes, x0,x1,z0,z1, top]
  survey(scene){const L=this.items=[],B=this.boxes,add=(m,o,f)=>{let b=B.get(o);if(!b)B.set(o,b=f(o));if(b[1]-b[0]<2500&&b[3]-b[2]<2500)L.push([m,...b,false])};
    const box=o=>{o.updateWorldMatrix(true,false);const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();const b=g.boundingBox.clone().applyMatrix4(o.matrixWorld);return[b.min.x,b.max.x,b.min.z,b.max.z,b.max.y]};
    for(const c of scene.children){if(c.name==='outskirts')for(const o of c.children){if(!o.isInstancedMesh){if(o.isMesh)add([o],o,box);continue}add([o],o,()=>{const q=o.instanceMatrix.array,b=[1e9,-1e9,1e9,-1e9,-1e9];if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();const s=o.geometry.boundingSphere;let k=0;for(let i=0;i<Math.max(o.count,q.length/16);i++){const e=i*16,x=q[e+12],y=q[e+13],z=q[e+14];if(!q[e+15])continue;k=Math.max(k,Math.hypot(q[e],q[e+1],q[e+2]),Math.hypot(q[e+4],q[e+5],q[e+6]));b[0]=Math.min(b[0],x);b[1]=Math.max(b[1],x);b[2]=Math.min(b[2],z);b[3]=Math.max(b[3],z);b[4]=Math.max(b[4],y)}const r=(s.radius+s.center.length())*k;return[b[0]-r,b[1]+r,b[2]-r,b[3]+r,b[4]+r]})}
      else if(c.name==='bridges'||c.name==='landmarks')for(const o of c.children){const m=[];o.updateMatrixWorld(true);o.traverse(q=>{if(q.isMesh&&!q.isInstancedMesh)m.push(q)});if(m.length)add(m,o,()=>{const b=[1e9,-1e9,1e9,-1e9,-1e9];for(const q of m){const e=box(q);b[0]=Math.min(b[0],e[0]);b[1]=Math.max(b[1],e[1]);b[2]=Math.min(b[2],e[2]);b[3]=Math.max(b[3],e[3]);b[4]=Math.max(b[4],e[4])}return b})}
      else if(c.name==='water')c.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh)add([o],o,box)});
      else if(c.name==='buildings')c.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&U.sunDir.value.y>.2)add([o],o,box)});
      else if(c.name==='ground')for(const o of c.children)if(o.isMesh)add([o],o,box)}}
  look(x,y,z){const{H,I,h}=this,i0=Math.floor((x-X0)/CELL),j0=Math.floor((z-Z0)/CELL),own=i0>=0&&j0>=0&&i0<NX&&j0<NZ?I[j0*NX+i0]:0;for(let k=0;k<RAYS;k++){const a=k/RAYS*TAU,c=Math.cos(a)*STEP,s=Math.sin(a)*STEP;let m=-9,n=0,px=x,pz=z;for(let q=1,d=STEP;n<REACH.length;q++,d+=STEP){if(d>REACH[n]){h[n++][k]=m;continue}px=x+c*q;pz=z+s*q;const i=(px-X0)/CELL|0,j=(pz-Z0)/CELL|0;if(px<X0||pz<Z0||i>=NX||j>=NZ)continue;const o=j*NX+i,t=H[o];if(t>0&&I[o]!==own){const e=(t-y)/(d+STEP);if(e>m)m=e}}}
    // a gap between two rays must not count as closed
    for(const l of h){const f=l[0],e=l[RAYS-1];let p=e;for(let k=0;k<RAYS;k++){const c=l[k],n=k+1<RAYS?l[k+1]:f;l[k]=Math.min(p,c,n);p=c}}}
  hidden(q,x,y,z){const dx=Math.max(q[1]-x,0,x-q[2]),dz=Math.max(q[3]-z,0,z-q[4]),d=Math.hypot(dx,dz);if(d<REACH[0])return false;const l=this.h[d<REACH[1]?0:1],e=(q[5]-y)/(q[5]>y?d:Math.hypot(Math.max(Math.abs(q[1]-x),Math.abs(q[2]-x)),Math.max(Math.abs(q[3]-z),Math.abs(q[4]-z))))+.012;
    const c=Math.atan2((q[3]+q[4])/2-z,(q[1]+q[2])/2-x);let lo=0,hi=0;for(let i=0;i<4;i++){let a=Math.atan2(q[3+(i>>1)]-z,q[1+(i&1)]-x)-c;a-=Math.round(a/TAU)*TAU;lo=Math.min(lo,a);hi=Math.max(hi,a)}
    for(let k=Math.floor((c+lo)/TAU*RAYS)-1,n=Math.ceil((c+hi)/TAU*RAYS)+1;k<=n;k++)if(l[((k%RAYS)+RAYS)%RAYS]<e)return false;return true}
  put(q,on){if(q[6]===on)return;q[6]=on;for(const m of q[0])if(on){m.userData.ly??=m.layers.mask;m.layers.mask=0}else m.layers.mask=m.userData.ly??1}
  update(scene,cam){if(!scene||!cam)return;const e=cam.matrixWorld.elements,x=e[12],y=e[13],z=e[14],a=this.at,mv=Math.hypot(x-a[0],y-a[1],z-a[2]);this.t++;const old=this.t%40===0;if(mv<.35&&!old)return;
    if(old||!this.items){for(const q of this.items||[])this.put(q,false);this.survey(scene)}
    this.at=[x,y,z];const near=x>X0+150&&x<X0+NX*CELL-150&&z>Z0+150&&z<Z0+NZ*CELL-150&&y-this.w.terrain(x,z)<14;if(near)this.look(x,y,z);let n=0;for(const q of this.items){const h=near&&this.hidden(q,x,y,z);this.put(q,h);n+=h?1:0}this.n=n}
  dispose(){for(const q of this.items||[])this.put(q,false);this.items=null}}
