import * as THREE from 'three';
import {hash,inRing} from '../core/data.js';
// Blades of prairie lawn around your feet, on real grass only. Cells are cached and recycled as you walk.
const C=4,R=26;
export class Grass{
  constructor(world,opt,uT){
    this.w=world;this.group=new THREE.Group();this.on=opt.season!=='winter'&&opt.quality!=='low';if(!this.on)return;this.per=opt.quality==='high'?46:30;this.max=7200;this.cells=new Map();this.at=[1e9,1e9];
    const P=[],N=[],K=[],I=[];for(let b=0;b<7;b++){const a=b*2.4,r=.05+.11*(b%3)/2,x=Math.cos(a)*r,z=Math.sin(a)*r,h=.10+.09*((b*5)%7)/7,w=.011,dx=Math.cos(a+1.3)*w,dz=Math.sin(a+1.3)*w,lx=Math.cos(a)*h*.45,lz=Math.sin(a)*h*.45,k=P.length/3;P.push(x-dx,0,z-dz,x+dx,0,z+dz,x+lx*.35+dx*.7,h*.6,z+lz*.35+dz*.7,x+lx*.35-dx*.7,h*.6,z+lz*.35-dz*.7,x+lx,h,z+lz);for(let i=0;i<5;i++){N.push(lx*.4,1,lz*.4);const t=[.62,.62,.95,.95,1.25][i];K.push(t,t,t)}I.push(k,k+1,k+2,k,k+2,k+3,k+3,k+2,k+4)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('color',new THREE.Float32BufferAttribute(K,3));g.setIndex(I);
    const u=this.u={uP:{value:new THREE.Vector2()},uR:{value:R}};const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,side:THREE.DoubleSide});m.onBeforeCompile=s=>{s.uniforms.uT=uT;Object.assign(s.uniforms,u);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uT,uR;uniform vec2 uP;').replace('#include <begin_vertex>',`#include <begin_vertex>
vec2 o=instanceMatrix[3].xz;float gd=1.-smoothstep(uR*.55,uR,distance(o,uP));transformed*=gd;float wv=sin(uT*1.7+o.x*.5+o.y*.37)*.5+sin(uT*3.1+o.x*1.9)*.2;transformed.xz+=wv*.05*(transformed.y*6.)*vec2(.8,.5);`);s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;')};
    this.m=new THREE.InstancedMesh(g,m,this.max);this.m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(this.max*3),3);this.m.count=0;this.m.frustumCulled=false;this.m.receiveShadow=true;this.group.add(this.m)}
  cell(i,j){const w=this.w,o=[],x0=i*C,z0=j*C;const mid=w.surfaceAt(x0+C/2,z0+C/2);if(mid==='water')return o;
    for(let k=0;k<this.per;k++){const s=i*7919+j*104729+k*31,x=x0+hash(s)*C,z=z0+hash(s+1)*C;if(w.surfaceAt(x,z)!=='grass'||w.surfaceAt(x+.42,z+.42)!=='grass'||w.surfaceAt(x-.42,z-.42)!=='grass'||w.surfaceAt(x+.42,z-.42)!=='grass'||w.surfaceAt(x-.42,z+.42)!=='grass')continue;let bad=false;for(const q of w.bgrid.at(x,z))if(inRing(x,z,w.d.bld[q].ring)){bad=true;break}if(bad)continue;const t=hash(s+2),e=.75+hash(s+3)*.75;o.push(x,w.terrain(x,z)-.01,z,hash(s+4)*6.28,e,t)}return o}
  update(x,z){
    if(!this.on)return;this.u.uP.value.set(x,z);if(Math.hypot(x-this.at[0],z-this.at[1])<2.2)return;this.at=[x,z];const a0=Math.floor((x-R)/C),a1=Math.floor((x+R)/C),b0=Math.floor((z-R)/C),b1=Math.floor((z+R)/C);let n=0,made=0;const A=this.m.instanceMatrix.array,K=this.m.instanceColor.array;
    for(let j=b0;j<=b1;j++)for(let i=a0;i<=a1;i++){if(Math.hypot((i+.5)*C-x,(j+.5)*C-z)>R+2)continue;const k=i+','+j;let c=this.cells.get(k);if(!c){if(made++>60){this.at=[1e9,1e9];continue}c=this.cell(i,j);this.cells.set(k,c)}
      for(let q=0;q<c.length&&n<this.max;q+=6){const s=c[q+4],h=c[q+3],co=Math.cos(h)*s,sn=Math.sin(h)*s,e=n*16,t=c[q+5];A[e]=co;A[e+1]=0;A[e+2]=-sn;A[e+3]=0;A[e+4]=0;A[e+5]=s;A[e+6]=0;A[e+7]=0;A[e+8]=sn;A[e+9]=0;A[e+10]=co;A[e+11]=0;A[e+12]=c[q];A[e+13]=c[q+1];A[e+14]=c[q+2];A[e+15]=1;K[n*3]=.125+t*.10;K[n*3+1]=.19+t*.07;K[n*3+2]=.045+t*.02;n++}}
    if(this.cells.size>900){for(const k of this.cells.keys()){this.cells.delete(k);if(this.cells.size<500)break}}
    this.m.count=n;this.m.instanceMatrix.needsUpdate=true;this.m.instanceColor.needsUpdate=true}
}
