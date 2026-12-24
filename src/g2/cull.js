// Who gets drawn, by which camera. Three jobs, all on the CPU, all undone after each pass so nobody else has to know:
// 1. Batch: a set of instances (props, cars, trees). Each camera draws only the leading run it can see; a set with nothing in sight costs no draw call.
// 2. small things: a lone mesh smaller than about a pixel on screen, or than a texel of a shadow map, is skipped by that camera.
// 3. mergeStatic: many little still meshes become one per surface.
import * as THREE from 'three/webgpu';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {ENV} from './env.js';
const ALL=new Set(),fr=new THREE.Frustum(),pm=new THREE.Matrix4(),v=new THREE.Vector3();
// p: x,y,z,r of every instance, in drawing order. meshes share that order. front: optional number per shadow map (or 'main') that already knows its run length. tiny: skip in maps whose texel is bigger than this
export class Batch{constructor(meshes,cap,tiny=1e9){this.m=meshes;this.p=new Float32Array(cap*4);this.n=0;this.tiny=tiny;ALL.add(this)}
  set(i,x,y,z,r){const p=this.p,o=i*4;p[o]=x;p[o+1]=y;p[o+2]=z;p[o+3]=r}
  size(k){this.n=k;for(const m of this.m)put(m,k)}
  dispose(){ALL.delete(this)}}
// the shadow maps of the running city, and whether a ball touches what one of them sees
export const MAPS={C:null};
// on for one hidden picture while loading: every set is drawn once by every camera, so no shader is left to compile on the road
export const WARM={on:false};
export const hits=(c,x,y,z,r)=>{const a=c.at.value,X=c.ax.value,Y=c.ay.value,R=c.R+r;x-=a.x;y-=a.y;z-=a.z;return Math.abs(x*X.x+y*X.y+z*X.z)<R&&Math.abs(x*Y.x+y*Y.y+z*Y.z)<R};
// key -> [detailed meshes, plain meshes] of the same buildings, the detailed ones on show: wide shadow maps take the plain ones
export const SWAP=new Map();const wide=c=>c.R>60||c.texel>.1; // the one coarse map of the phone setting counts as wide
// a still picture drawn once: half the width and height on a phone, a quarter of the memory
export const phonePic=c=>{if(ENV.quality||c.width<1024)return c;const h=document.createElement('canvas');h.width=c.width>>1;h.height=c.height>>1;const g=h.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(c,0,0,h.width,h.height);c.width=c.height=1;return h};
const put=(m,k)=>{if(m.isInstancedMesh)m.count=k;else m.geometry.instanceCount=k;m.visible=k>0};
let P=new Float32Array(24),small=[],sm=0,tick=0;
const seen=b=>{const p=b.p;for(let i=b.n-1;i>=0;i--){const o=i*4,x=p[o],y=p[o+1],z=p[o+2],r=-p[o+3];let ok=true;for(let k=0;k<24;k+=4)if(P[k]*x+P[k+1]*y+P[k+2]*z+P[k+3]<r){ok=false;break}if(ok)return i+1}return 0};
const lit=(b,c)=>{const p=b.p,a=c.at.value,X=c.ax.value,Y=c.ay.value,R=c.R,ax=a.dot(X),ay=a.dot(Y);for(let i=b.n-1;i>=0;i--){const o=i*4,x=p[o],y=p[o+1],z=p[o+2],r=R+p[o+3];if(Math.abs(x*X.x+y*X.y+z*X.z-ax)<r&&Math.abs(x*Y.x+y*Y.y+z*Y.z-ay)<r)return i+1}return 0};
// lone meshes, looked up again now and then
function survey(scene){small=[];const walk=o=>{if(!o.visible||o.userData.keep)return;if(o.isMesh&&!o.isInstancedMesh&&!o.isSkinnedMesh&&o.frustumCulled&&!o.children.length){const g=o.geometry;if(g.boundingSphere===null)g.computeBoundingSphere();const e=o.matrixWorld.elements,s=Math.sqrt(Math.max(e[0]*e[0]+e[1]*e[1]+e[2]*e[2],e[4]*e[4]+e[5]*e[5]+e[6]*e[6],e[8]*e[8]+e[9]*e[9]+e[10]*e[10])),r=g.boundingSphere.radius*s;if(r<14)small.push({o,r,c:g.boundingSphere.center,s})}for(const c of o.children)walk(c)};walk(scene)}
const hid=[];const hide=o=>{o.visible=false;hid.push(o)};
// around the main picture. px: radians one pixel covers
export function mainBegin(scene,cam,px){if(tick--<=0){survey(scene);tick=45}cam.updateMatrixWorld();pm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);fr.setFromProjectionMatrix(pm,cam.coordinateSystem,cam.reversedDepth);fr.planes.forEach((q,i)=>{P[i*4]=q.normal.x;P[i*4+1]=q.normal.y;P[i*4+2]=q.normal.z;P[i*4+3]=q.constant});
  for(const b of ALL){b.k=b.main?b.main():seen(b);if(WARM.on)for(const m of b.m)put(m,Math.max(1,b.k));else if(b.n)for(const m of b.m)put(m,b.k)}
  const e=cam.matrixWorld.elements,x=e[12],y=e[13],z=e[14],lim=px*1.3;for(const[a,b,r,end,q]of FAR){const d=Math.hypot(Math.max(q[0]-x,0,x-q[1]),Math.max(q[2]-z,0,z-q[3]));a.visible=d<=r;b.visible=d>r&&d<end;if(b.visible)b.count=Math.ceil(a.count*Math.max(.22,Math.min(1,1000/d)));if(WARM.on)a.visible=b.visible=true}
  if(!WARM.on)for(const q of small){const o=q.o;if(!o.visible)continue;const w=o.matrixWorld.elements,d=Math.hypot(w[12]-x,w[13]-y,w[14]-z)-q.s*(Math.abs(q.c.x)+Math.abs(q.c.y)+Math.abs(q.c.z));if(d>0&&q.r<d*lim)hide(o)}sm=hid.length}
export function mainEnd(){for(const b of ALL)if(b.n||WARM.on)for(const m of b.m)put(m,b.n);for(const o of hid)o.visible=true;hid.length=0}
// around one shadow map c (nested in the main picture or alone)
export function shadeBegin(c){for(const b of ALL){if(WARM.on){for(const m of b.m)put(m,m.castShadow?1:0);continue}if(!b.n)continue;const k=c.texel>b.tiny?0:b.shade?b.shade(c):lit(b,c);for(const m of b.m)put(m,m.castShadow?k:0)}
  if(wide(c))for(const[a,b]of SWAP.values()){for(const m of a)m.visible=WARM.on;for(const m of b)m.visible=true} // warm: things of the same kind that have no plain twin do reach the wide maps
  c.hid=hid.length;const lim=c.texel*2.2;if(!WARM.on)for(const q of small)if(q.r<lim&&q.o.castShadow&&q.o.visible)hide(q.o)}
export function shadeEnd(c){if(wide(c))for(const[a,b]of SWAP.values()){for(const m of a)m.visible=true;for(const m of b)m.visible=false}
  for(const b of ALL)if(WARM.on)for(const m of b.m)put(m,Math.max(1,b.k??0));else if(b.n)for(const m of b.m)put(m,b.k??b.n);while(hid.length>c.hid)hid.pop().visible=true}
// ---- a crowd of instances kept in quarters, with rich and plain models under one name: far quarters all use the plainest one
// a tree a few pixels high: eight sides around the same middle
function crown(g){g.computeBoundingBox();const b=g.boundingBox,c=b.getCenter(new THREE.Vector3()),s=b.getSize(new THREE.Vector3()).multiplyScalar(.56),o=new THREE.OctahedronGeometry(1,0),P=o.attributes.position,N=o.attributes.normal;for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i),l=Math.hypot(x,y*.9,z);N.setXYZ(i,x/l,y*.9/l,z/l);P.setXYZ(i,c.x+x*s.x,c.y+y*s.y,c.z+z*s.z)}o.deleteAttribute('uv');return o}
// mixed order, so that drawing only the first part of a crowd thins it evenly
function shuffle(o){const n=o.count,L=[o.instanceMatrix,...Object.values(o.geometry.attributes).filter(a=>a.isInstancedBufferAttribute)];let r=7;for(let i=n-1;i>0;i--){r=Math.imul(r^r>>>13,0x5bd1e995)+0x3c6ef372|0;const j=(r>>>0)%(i+1);if(i!==j)for(const a of L){const A=a.array,k=a.itemSize;for(let e=0;e<k;e++){const t=A[i*k+e];A[i*k+e]=A[j*k+e];A[j*k+e]=t}}}for(const a of L)a.needsUpdate=true}
// one huge still mesh (the land round the city) becomes squares of `cell` metres that share its corner points, so only what lies in front of the camera is drawn
function carve(o,cell=5000){const g=o.geometry,I=g.index,p=g.attributes.position,by=new Map();for(let i=0;i<I.count;i+=3){const a=I.getX(i),b=I.getX(i+1),c=I.getX(i+2),k=Math.floor((p.getX(a)+p.getX(b)+p.getX(c))/3/cell)+'_'+Math.floor((p.getZ(a)+p.getZ(b)+p.getZ(c))/3/cell);let l=by.get(k);if(!l)by.set(k,l=[]);l.push(a,b,c)}
  for(const l of by.values()){const q=new THREE.BufferGeometry(),b=new THREE.Box3();for(const a in g.attributes)q.setAttribute(a,g.attributes[a]);q.setIndex(new THREE.BufferAttribute(p.count>65535?new Uint32Array(l):new Uint16Array(l),1));for(const i of l)b.expandByPoint(v.fromBufferAttribute(p,i));q.boundingBox=b;q.boundingSphere=b.getBoundingSphere(new THREE.Sphere());q.boundingSphere.radius+=20;
    const m=new THREE.Mesh(q,o.material);m.name=o.name;m.receiveShadow=o.receiveShadow;m.castShadow=o.castShadow;m.renderOrder=o.renderOrder;m.matrix.copy(o.matrix);m.matrixAutoUpdate=false;o.parent.add(m);m.updateMatrixWorld(true)}o.parent.remove(o)}
const FAR=[];export function plainFar(group,reach=650,end=1e9){for(const o of[...group.children])if(o.name==='outskirts-land'&&o.geometry.index)carve(o);const by={};for(const o of group.children)if(o.isInstancedMesh&&o.name)(by[o.name]??=[]).push(o);const tri=o=>(o.geometry.index||o.geometry.attributes.position).count/3;
  for(const k in by){const low=by[k].reduce((a,b)=>tri(b)<tri(a)?b:a),mini=/trees/.test(k)?crown(low.geometry):null;for(const o of by[k])shuffle(o);for(const o of by[k]){if(!mini&&tri(o)<tri(low)*1.4)continue;const g=new THREE.BufferGeometry(),A=(mini||low.geometry).attributes,B=o.geometry.attributes;for(const a in A)if(!A[a].isInstancedBufferAttribute)g.setAttribute(a,A[a]);for(const a in B)if(B[a].isInstancedBufferAttribute)g.setAttribute(a,B[a]);if(!mini&&low.geometry.index)g.setIndex(low.geometry.index);
    const m=new THREE.InstancedMesh(g,o.material,1);m.instanceMatrix=o.instanceMatrix;m.count=o.count;m.name=k;m.receiveShadow=o.receiveShadow;m.castShadow=o.castShadow;m.matrixAutoUpdate=o.matrixAutoUpdate;if(!o.boundingSphere)o.computeBoundingSphere();m.boundingSphere=o.boundingSphere;m.visible=false;group.add(m);m.updateMatrixWorld();const q=o.instanceMatrix.array,x=[1e9,-1e9,1e9,-1e9];for(let i=0;i<o.count;i++){const a=q[i*16+12],b=q[i*16+14];x[0]=Math.min(x[0],a);x[1]=Math.max(x[1],a);x[2]=Math.min(x[2],b);x[3]=Math.max(x[3],b)}FAR.push([o,m,reach,end,x])}}}
// ---- still groups: one mesh per surface. Plain painted materials that differ only in colour share one.
const plain=m=>m.type==='MeshStandardMaterial'&&!m.map&&!m.normalMap&&!m.roughnessMap&&!m.emissiveMap&&!m.alphaMap&&!m.transparent&&!m.vertexColors&&m.emissive.getHex()===0&&!m.alphaTest;
// skyline.js may be hiding a part just now (layers 0, the true value kept in userData.ly): the welded mesh must not stay hidden
const shown=o=>o.userData.ly??o.layers.mask;
export function mergeStatic(root,big=9000,only=null,cell=1e6){root.updateMatrixWorld(true);const inv=root.matrixWorld.clone().invert(),by=new Map(),gone=[],at=o=>{const g=o.geometry;if(cell>9e5)return'';if(!g.boundingSphere)g.computeBoundingSphere();v.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);return Math.floor(v.x/cell)+'_'+Math.floor(v.z/cell)};
  const walk=o=>{if(!o.visible||o.userData.keep)return;if(o.isMesh&&(!only||o.name===only)&&!o.isInstancedMesh&&!o.isSkinnedMesh&&!o.children.length&&!Array.isArray(o.material)&&o.onBeforeRender===THREE.Object3D.prototype.onBeforeRender){const g=o.geometry,n=(g.index||g.attributes.position)?.count/3;if(n>0&&n<big&&!Object.keys(g.morphAttributes).length&&g.drawRange.count===Infinity){const m=o.material,p=plain(m),k=[p?'p'+[m.roughness.toFixed(1),m.metalness.toFixed(1),m.side,m.flatShading,m.envMapIntensity]:m.uuid,p?'':Object.keys(g.attributes).sort().map(a=>{const q=g.attributes[a];return a+q.itemSize+q.array.constructor.name+q.normalized}),o.castShadow,o.receiveShadow,o.renderOrder,shown(o),at(o)].join();(by.get(k)||by.set(k,{p,m,l:[]}).get(k)).l.push(o)}}for(const c of o.children)walk(c)};walk(root);
  for(const{p,m,l}of by.values()){if(l.length<2)continue;const gs=l.map(o=>{let g=o.geometry.clone();if(p){for(const a in g.attributes)if(a!=='position'&&a!=='normal')g.deleteAttribute(a);if(!g.attributes.normal)g.computeVertexNormals();const n=g.attributes.position.count,c=new Float32Array(n*3),q=o.material.color;for(let i=0;i<n;i++){c[i*3]=q.r;c[i*3+1]=q.g;c[i*3+2]=q.b}g.setAttribute('color',new THREE.BufferAttribute(c,3))}if(!g.index){const n=g.attributes.position.count,I=new Uint32Array(n);for(let i=0;i<n;i++)I[i]=i;g.setIndex(new THREE.BufferAttribute(I,1))}const M=new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld);g.applyMatrix4(M);if(M.determinant()<0){const I=g.index.array;for(let i=0;i<I.length;i+=3){const t=I[i];I[i]=I[i+2];I[i+2]=t}}return g});
    const g=mergeGeometries(gs);for(const q of gs)q.dispose();if(!g)continue;let mat=m;if(p){mat=m.clone();mat.color.set(0xffffff);mat.vertexColors=true}const o=l[0],k=new THREE.Mesh(g,mat);k.name=o.name||root.name+' merged';k.castShadow=o.castShadow;k.receiveShadow=o.receiveShadow;k.renderOrder=o.renderOrder;k.layers.mask=shown(o);k.matrixAutoUpdate=false;root.add(k);k.updateMatrixWorld(true);gone.push(...l)}
  for(const o of gone)o.parent.remove(o);return gone.length}
