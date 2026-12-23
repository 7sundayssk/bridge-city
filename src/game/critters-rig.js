import * as THREE from 'three';
// One draw call for a whole crowd of jointed animals or people. Every bone of every instance is a row in a small float
// texture and the vertex shader does the bending, so forty cats cost the same draw as one.
const {sin,cos,PI,hypot}=Math;
export class Shape{
  constructor(){this.p=[];this.s=[];this.q=[];this.i=[]}
  // rings: {c:[x,y,z], r:[side,up], b:[boneA,boneB,weightB]}; ref = the axis that stays "side" for every ring
  loft(rings,n,part,{ref=[1,0,0],aux=0,cap=true,fn}={}){
    const base=this.p.length/3,T=new THREE.Vector3(),U=new THREE.Vector3(),V=new THREE.Vector3(),R=new THREE.Vector3(...ref),P=new THREE.Vector3();
    rings.forEach((g,k)=>{const a=rings[Math.max(0,k-1)].c,b=rings[Math.min(rings.length-1,k+1)].c;T.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();U.copy(R).addScaledVector(T,-R.dot(T)).normalize();V.crossVectors(T,U);
      for(let j=0;j<n;j++){const t=j/n*2*PI;P.set(...g.c).addScaledVector(U,cos(t)*g.r[0]).addScaledVector(V,sin(t)*g.r[1]);fn?.(P,t,k);this.p.push(P.x,P.y,P.z);this.s.push(g.b[0],g.b[1]??g.b[0],g.b[2]??0);this.q.push(part,aux)}});
    const I=[];for(let k=1;k<rings.length;k++)for(let j=0;j<n;j++){const a=base+(k-1)*n+j,b=base+(k-1)*n+(j+1)%n,c=a+n,d=b+n;I.push(a,b,c,b,d,c)}
    if(cap)for(const k of[0,rings.length-1]){const c=this.p.length/3,g=rings[k];this.p.push(...g.c);this.s.push(g.b[0],g.b[1]??g.b[0],g.b[2]??0);this.q.push(part,aux);for(let j=0;j<n;j++){const a=base+k*n+j,b=base+k*n+(j+1)%n;k?I.push(a,b,c):I.push(b,a,c)}}
    this.face(I,rings);return this}
  face(I,rings){ // turn the winding outward if it came out inside out
    let s=0;const p=this.p,m=rings[rings.length>>1].c;for(let k=0;k<I.length;k+=3){const[a,b,c]=[I[k]*3,I[k+1]*3,I[k+2]*3];const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2];s+=(uy*vz-uz*vy)*(p[a]-m[0])+(uz*vx-ux*vz)*(p[a+1]-m[1])+(ux*vy-uy*vx)*(p[a+2]-m[2])}
    if(s<0)for(let k=0;k<I.length;k+=3)[I[k+1],I[k+2]]=[I[k+2],I[k+1]];this.i.push(...I)}
  ball(x,y,z,a,b,c,part,bone,n=10,m=7,{aux=0,fn}={}){const base=this.p.length/3,P=new THREE.Vector3(),I=[];
    for(let k=0;k<=m;k++)for(let j=0;j<n;j++){const v=k/m*PI,t=j/n*2*PI;P.set(sin(v)*cos(t),cos(v),sin(v)*sin(t));fn?.(P);this.p.push(x+P.x*a,y+P.y*b,z+P.z*c);const B=Array.isArray(bone)?bone:[bone,bone,0];this.s.push(...B);this.q.push(part,aux)}
    for(let k=0;k<m;k++)for(let j=0;j<n;j++){const a0=base+k*n+j,b0=base+k*n+(j+1)%n;if(k)I.push(a0,b0,a0+n);if(k<m-1)I.push(b0,b0+n,a0+n)}
    this.face(I,[{c:[x,y,z]}]);return this}
  tri(a,b,c,part,bone,aux=0){const base=this.p.length/3;for(const q of[a,b,c]){this.p.push(...q);this.s.push(bone,bone,0);this.q.push(part,aux)}this.i.push(base,base+1,base+2,base+2,base+1,base);return this}
  geometry(){const g=new THREE.InstancedBufferGeometry();const f=(n,a,k)=>g.setAttribute(n,new THREE.Float32BufferAttribute(a,k));f('position',this.p,3);f('bind',this.s,3);f('part',this.q,2);g.setIndex(this.i);g.computeVertexNormals();return g}
}
export class Herd{
  constructor(scene,geo,bones,max,{paint,rough=.86,vecs=1,uniforms={},shadow=true,hide=''}){
    this.max=max;this.bones=bones;this.data=new Float32Array(max*bones*12);this.tex=new THREE.DataTexture(this.data,bones*3,max,THREE.RGBAFormat,THREE.FloatType);this.tex.needsUpdate=true;
    this.inst=[];for(let i=0;i<vecs;i++){const a=new THREE.InstancedBufferAttribute(new Float32Array(max*4),4);a.setUsage(THREE.DynamicDrawUsage);geo.setAttribute('iv'+i,a);this.inst.push(a)}
    this.u={uB:{value:this.tex},...uniforms};
    const decl=Array.from({length:vecs},(_,i)=>`attribute vec4 iv${i};varying vec4 vI${i};`).join(''),pass=Array.from({length:vecs},(_,i)=>`vI${i}=iv${i};`).join('');
    const head=`attribute vec3 bind;attribute vec2 part;uniform highp sampler2D uB;varying vec3 vRest;varying vec2 vPart;${decl}
vec3 bend(float b,vec4 v){int c=int(b+.5)*3,r=gl_InstanceID;return vec3(dot(texelFetch(uB,ivec2(c,r),0),v),dot(texelFetch(uB,ivec2(c+1,r),0),v),dot(texelFetch(uB,ivec2(c+2,r),0),v));}`;
    const pos=`vec3 transformed=mix(bend(bind.x,vec4(position,1.)),bend(bind.y,vec4(position,1.)),bind.z);${hide}`;
    const patch=(m,colour)=>{m.onBeforeCompile=s=>{Object.assign(s.uniforms,this.u);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+head).replace('#include <begin_vertex>',pos+`vRest=position;vPart=part;${pass}`);
      if(colour){s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>','vec3 objectNormal=normalize(mix(bend(bind.x,vec4(normal,0.)),bend(bind.y,vec4(normal,0.)),bind.z)+vec3(1e-6));');
        s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vRest;varying vec2 vPart;${Array.from({length:vecs},(_,i)=>`varying vec4 vI${i};`).join('')}
float kh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float kn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(kh(i),kh(i+vec3(1,0,0)),f.x),mix(kh(i+vec3(0,1,0)),kh(i+vec3(1,1,0)),f.x),f.y),mix(mix(kh(i+vec3(0,0,1)),kh(i+vec3(1,0,1)),f.x),mix(kh(i+vec3(0,1,1)),kh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float gloss=0.;${paint}`).replace('#include <color_fragment>','diffuseColor.rgb=paint();').replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness,.12,gloss);')}};
      m.customProgramCacheKey=()=>'herd'+bones+'_'+vecs+'_'+paint.length+colour};
    const mat=new THREE.MeshStandardMaterial({roughness:rough});patch(mat,true);
    this.mesh=new THREE.Mesh(geo,mat);const dep=new THREE.MeshDepthMaterial();patch(dep,false);this.mesh.customDepthMaterial=dep;this.mesh.frustumCulled=false;this.mesh.castShadow=shadow;this.mesh.receiveShadow=true;this.geo=geo;geo.instanceCount=0;scene.add(this.mesh);
    this.o=this.mesh.position;
  }
  // Coordinates seven kilometres out lose millimetres in 32 bits, so bones are stored relative to an anchor near the camera.
  begin(x,z){this.o.set(Math.round(x/32)*32,0,Math.round(z/32)*32);this.mesh.updateMatrixWorld();this.n=0}
  bone(i,b,e){const k=(i*this.bones+b)*12,d=this.data,x=this.o.x,z=this.o.z;d[k]=e[0];d[k+1]=e[4];d[k+2]=e[8];d[k+3]=e[12]-x;d[k+4]=e[1];d[k+5]=e[5];d[k+6]=e[9];d[k+7]=e[13];d[k+8]=e[2];d[k+9]=e[6];d[k+10]=e[10];d[k+11]=e[14]-z}
  end(){this.geo.instanceCount=this.n;this.mesh.visible=this.n>0;if(!this.n)return;this.tex.needsUpdate=true;for(const a of this.inst)a.needsUpdate=true}
  dispose(){this.mesh.removeFromParent();this.geo.dispose();this.mesh.material.dispose();this.mesh.customDepthMaterial.dispose();this.tex.dispose()}
}
// Joint maths shared by cats, birds, geese and people. A joint is a matrix in the animal's own space; `rest` is where that joint sits in the bind pose.
const _r=new THREE.Matrix4(),_q=new THREE.Quaternion(),_e=new THREE.Euler(0,0,0,'YXZ'),_s=new THREE.Vector3(1,1,1),_v=new THREE.Vector3();
export function joint(out,parent,rest,parentRest,x,y=0,z=0,k=1){_e.set(x,y,z);_q.setFromEuler(_e);_v.set(rest[0]-parentRest[0],rest[1]-parentRest[1],rest[2]-parentRest[2]);_s.setScalar(k);_r.compose(_v,_q,_s);_s.setScalar(1);return out.multiplyMatrices(parent,_r)}
export function place(out,x,y,z,rx,ry,rz,k=1){_e.set(rx,ry,rz);_q.setFromEuler(_e);_v.set(x,y,z);_s.setScalar(k);out.compose(_v,_q,_s);_s.setScalar(1);return out}
const _u=new THREE.Matrix4(),_w=new THREE.Matrix4();
export function store(herd,i,b,root,m,rest){_u.multiplyMatrices(root,m);_w.makeTranslation(-rest[0],-rest[1],-rest[2]);_u.multiply(_w);herd.bone(i,b,_u.elements)}
export const damp=(a,b,t)=>a+(b-a)*(1-Math.exp(-t));
export const wrap=a=>Math.atan2(sin(a),cos(a));
export const clamp=(x,a,b)=>x<a?a:x>b?b:x;
