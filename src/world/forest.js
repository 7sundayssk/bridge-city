import * as THREE from 'three';
import {Grid} from '../core/data.js';
import {makeTreeTextures,buildTree,treeMaterials,bakeImpostors} from './trees.js';
// Every tree in the city: full models close by, light models across the street, lit cut-outs beyond.
export const KIND=['elm0','elm1','elm2','elm3','ash0','ash1','ash2','spruce0','spruce1','sapling0','sapling1','shrub0','shrub1'];
export class Forest{
  constructor(world,opt,renderer,uT){
    this.w=world;this.items=[];this.group=new THREE.Group();this.group.name='trees';const q=opt.quality;this.R0=q==='low'?20:q==='high'?62:44;this.R1=q==='low'?75:q==='high'?165:128;this.R2=q==='low'?650:1100;this.at=[1e9,1e9];this.fa=[1e9,1e9];
    if(!renderer)return;const tex=makeTreeTextures(opt.season);const mt=treeMaterials(tex,uT);this.set=KIND.map(k=>buildTree(k.slice(0,-1),+k.slice(-1),opt.season));
    const I=(g,m,n,sh)=>{const o=new THREE.InstancedMesh(g,m,n);o.count=0;o.frustumCulled=false;o.castShadow=sh;o.receiveShadow=true;if(m===mt.leaves)o.customDepthMaterial=mt.leavesDepth;this.group.add(o);return o};
    this.m=this.set.map((t,i)=>{const s=i>=11,a=s?160:48,b=s?420:260;return{n0:a,n1:b,near:[I(t.wood,mt.wood,a,true),I(t.leaves,mt.leaves,a,true)],mid:[I(t.mid.wood,mt.wood,b,!s),I(t.mid.leaves,mt.leaves,b,!s)]}});
    const im=bakeImpostors(renderer,this.set.slice(0,11),tex,mt);this.frames=im.frames;const u=this.u={uC:{value:new THREE.Vector2(1e9,1e9)},uR:{value:this.R1}};
    im.material.uniforms.uC=u.uC;im.material.uniforms.uR=u.uR;im.material.vertexShader=im.material.vertexShader.replace('attribute float aFrame;','attribute float aFrame;uniform vec2 uC;uniform float uR;').replace('#include <fog_vertex>','#include <fog_vertex>\n if(distance(centre.xz,uC)<uR)gl_Position=vec4(2.,2.,2.,1.);');
    const N=this.nf=q==='low'?2600:7000,g=im.geometry.clone();g.setAttribute('aFrame',new THREE.InstancedBufferAttribute(new Float32Array(N),1));g.setAttribute('aSize',new THREE.InstancedBufferAttribute(new Float32Array(N*2),2));this.far=new THREE.InstancedMesh(g,im.material,N);this.far.count=0;this.far.frustumCulled=false;this.far.name='trees-far';this.group.add(this.far)}
  add(kind,x,z,h,s){const it={k:kind,x,z,y:this.w.terrain(x,z)-.05,h,s,dead:false};this.items.push(it);return it}
  done(){const n=this.items.length;this.mx=new Float32Array(n*16);this.grid=new Grid(64);const M=new THREE.Matrix4(),q=new THREE.Quaternion(),Y=new THREE.Vector3(0,1,0),p=new THREE.Vector3(),s=new THREE.Vector3();this.items.forEach((o,i)=>{q.setFromAxisAngle(Y,o.h);s.setScalar(o.s);M.compose(p.set(o.x,o.y,o.z),q,s).toArray(this.mx,i*16);this.grid.add(i,o.x,o.x,o.z,o.z)})}
  fill(px,pz,all){
    if(!this.m||!all&&Math.hypot(px-this.at[0],pz-this.at[1])<9)return;this.at=[px,pz];this.u.uC.value.set(px,pz);const R1=this.R1,R0=this.R0,I=this.items,mx=this.mx;const c0=KIND.map(()=>0),c1=KIND.map(()=>0);
    for(const i of this.grid.box(px-R1,px+R1,pz-R1,pz+R1)){const o=I[i],d=Math.hypot(o.x-px,o.z-pz);if(d>=R1)continue;const m=this.m[o.k];let l,n;if(d<R0*(o.k>10?.7:1)&&c0[o.k]<m.n0){l=m.near;n=c0[o.k]++}else if(c1[o.k]<m.n1){l=m.mid;n=c1[o.k]++}else continue;const a=mx.subarray(i*16,i*16+16);l[0].instanceMatrix.array.set(a,n*16);l[1].instanceMatrix.array.set(a,n*16)}
    this.m.forEach((m,k)=>{for(const o of m.near){o.count=c0[k];o.instanceMatrix.needsUpdate=true}for(const o of m.mid){o.count=c1[k];o.instanceMatrix.needsUpdate=true}});
    if(all||Math.hypot(px-this.fa[0],pz-this.fa[1])>80){this.fa=[px,pz];const F=this.far,A=F.geometry.attributes,R=this.R2;let n=0;const l=this.grid.box(px-R,px+R,pz-R,pz+R);let c=[];for(const i of l){const o=I[i];if(o.k>10)continue;const d=(o.x-px)**2+(o.z-pz)**2;if(d<(R1-85)**2||d>R*R)continue;c.push(i)}if(c.length>this.nf){c=c.map(i=>[(I[i].x-px)**2+(I[i].z-pz)**2,i]).sort((a,b)=>a[0]-b[0]).slice(0,this.nf).map(q=>q[1])}
      for(const i of c){const o=I[i],f=this.frames[o.k];F.instanceMatrix.array.set(mx.subarray(i*16,i*16+16),n*16);A.aFrame.array[n]=o.k;A.aSize.array[n*2]=f.size.x;A.aSize.array[n*2+1]=f.size.y;n++}
      F.count=n;F.instanceMatrix.needsUpdate=A.aFrame.needsUpdate=A.aSize.needsUpdate=true}}
}
