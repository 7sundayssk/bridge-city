import * as THREE from 'three/webgpu';
import {Fn,attribute,varying,varyingProperty,property,textureLoad,instanceIndex,positionGeometry,normalGeometry,normalLocal,positionPrevious,normalView,positionView,positionViewDirection,int,float,vec3,vec4,ivec2,mix,dot,clamp as clampN,fract,floor,length,normalize,smoothstep} from 'three/tsl';
import {ENV} from '../g2/env.js';import {Batch} from '../g2/cull.js';
import {kh,kn} from './critters-paint.js';
// One draw call for a whole crowd of jointed animals or people. Every bone of every instance is a row in a small float
// texture and the vertex stage does the bending, so forty cats cost the same draw as one.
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
  geometry(){const g=new THREE.InstancedBufferGeometry();const f=(n,a,k)=>g.setAttribute(n,new THREE.Float32BufferAttribute(a,k));f('position',this.p,3);f('aBind',this.s,3);f('aPart',this.q,2);g.setIndex(this.i);g.computeVertexNormals();return g}
}
// The bone table is `bones*3 + vecs` texels wide, one row per animal; a second table keeps last frame's row so the temporal AA knows how every hair moved.
// paint({p,part,I,nv}) returns vec4(linear colour, gloss). fur:{len(p,part,I0), lean:[x,y,z], keep(part), freq, layers, near} grows real strands on the animals close to the camera; fur.extra is geometry drawn only on those (toes, claws).
export class Herd{
  constructor(scene,geo,bones,max,{paint,rough=.86,vecs=1,shadow=true,hide=null,grain=.35,fur=null}){
    this.max=max;this.bones=bones;this.S=(bones*3+vecs)*4;const mk=()=>{const d=new Float32Array(max*this.S),t=new THREE.DataTexture(d,bones*3+vecs,max,THREE.RGBAFormat,THREE.FloatType);t.needsUpdate=true;return t};
    this.tex=mk();this.old=mk();this.data=this.tex.image.data;this.inst=Array.from({length:vecs},(_,k)=>({setXYZW:(i,x,y,z,w)=>{const j=i*this.S+(bones*3+k)*4,d=this.data;d[j]=x;d[j+1]=y;d[j+2]=z;d[j+3]=w}}));
    const material=shell=>{const m=new THREE.MeshStandardNodeMaterial(),aB=attribute('aBind','vec3'),aP=attribute('aPart','vec2'),row=shell?int(attribute('aRow','vec2').x.add(.5)):int(instanceIndex),lay=shell?attribute('aLayer','float'):float(0);
      const at=(t,c)=>textureLoad(t,ivec2(c,row)),bend=(t,v)=>{const one=b=>{const c=int(b.add(.5)).mul(3).toVar();return vec3(dot(at(t,c),v),dot(at(t,c.add(1)),v),dot(at(t,c.add(2)),v))};return mix(one(aB.x),one(aB.y),aB.z)};
      const own=Array.from({length:vecs},(_,k)=>at(this.tex,int(bones*3+k))),I=own.map(v=>varying(v)),rest=varying(positionGeometry),part=varying(aP),h=varying(lay),long=varyingProperty('float','vFur');
      m.positionNode=Fn(()=>{const q=positionGeometry.toVar();if(shell){const l=fur.len(q,aP,own[0]).mul(attribute('aRow','vec2').y).toVar();long.assign(lay.lessThan(.001).select(1,l));q.addAssign(normalGeometry.mul(l.mul(lay)).add(vec3(...fur.lean).mul(l.mul(lay).mul(lay))))}
        const v=vec4(q,1).toVar(),o=bend(this.tex,v).toVar(),w=bend(this.old,v).toVar();if(hide){const k=hide(aP,own).toVar();o.y.subAssign(k.mul(9000));w.y.subAssign(k.mul(9000))}
        normalLocal.assign(normalize(bend(this.tex,vec4(normalGeometry,0)).add(1e-6)));positionPrevious.assign(w);return o})();
      const gl=property('float','hG'),cell=rest.mul(shell?fur.freq:1);
      m.colorNode=Fn(()=>{const nv=clampN(dot(normalView,positionViewDirection),0,1),c=vec4(paint({p:rest,part,I,nv})).toVar();gl.assign(c.w);if(shell)c.mulAssign(h.lessThan(.001).select(1,mix(float(.62),float(1.13),h).mul(kh(floor(cell).add(7)).mul(.30).add(.85))));return vec4(c.rgb,1)})();
      m.roughnessNode=mix(float(rough),float(.1),gl);
      if(shell)m.maskNode=Fn(()=>{const d=length(fract(cell).sub(.5));return h.lessThan(.001).or(long.greaterThan(.0006).and(kh(floor(cell)).greaterThan(h.mul(.86))).and(d.lessThan(h.mul(-.42).add(.80))))})();
      else if(grain)m.normalNode=Fn(()=>{const q=rest.mul(vec3(330,330,110)),k=smoothstep(9,2,positionView.z.negate()).mul(grain).mul(gl.oneMinus());return normalize(normalView.add(vec3(kn(q).sub(.5),kn(q.add(17)).sub(.5),0).mul(k)))})();
      return m};
    this.mesh=new THREE.Mesh(geo,material(false));this.mesh.frustumCulled=false;this.mesh.castShadow=shadow;this.mesh.receiveShadow=true;this.geo=geo;geo.instanceCount=0;scene.add(this.mesh);this.o=this.mesh.position;geo.computeBoundingSphere();this.ball=geo.boundingSphere;this.cull=new Batch([this.mesh],max);
    this.fur=null;if(fur&&ENV.quality>0){const N=(fur.layers||12)-(ENV.quality>1?0:4),A=geo.attributes,n=A.position.count,E=fur.extra,m0=E?E.attributes.position.count:0,g=new THREE.InstancedBufferGeometry(),F=this.fur={max:fur.max||6,near:fur.near||9};
      for(const k of['position','normal','aBind','aPart']){const a=A[k],o=new Float32Array(a.array.length*N+m0*a.itemSize);for(let i=0;i<N;i++)o.set(a.array,i*a.array.length);if(E)o.set(E.attributes[k].array,a.array.length*N);g.setAttribute(k,new THREE.BufferAttribute(o,a.itemSize))}
      const L=new Float32Array(n*N+m0),I=[];for(let i=0;i<N;i++)L.fill((i+1)/N,i*n,(i+1)*n);g.setAttribute('aLayer',new THREE.BufferAttribute(L,1));const X=geo.index.array;for(let i=0;i<N;i++)for(let k=0;k<X.length;k+=3)if(fur.keep(A.aPart.getX(X[k])))I.push(X[k]+i*n,X[k+1]+i*n,X[k+2]+i*n);if(E)for(const v of E.index.array)I.push(v+n*N);g.setIndex(I);
      F.row=new THREE.InstancedBufferAttribute(new Float32Array(F.max*2),2);F.row.setUsage(THREE.DynamicDrawUsage);g.setAttribute('aRow',F.row);g.instanceCount=0;const m=F.mesh=new THREE.Mesh(g,material(true));m.frustumCulled=false;m.receiveShadow=true;m.visible=false;this.mesh.add(m)}
  }
  // Coordinates seven kilometres out lose millimetres in 32 bits, so bones are stored relative to an anchor near the camera.
  begin(x,z){this.old.image.data.set(this.data);this.o.set(Math.round(x/32)*32,0,Math.round(z/32)*32);this.mesh.updateMatrixWorld();this.n=0;this.cx=x;this.cz=z}
  bone(i,b,e){const k=i*this.S+b*12,d=this.data,x=this.o.x,z=this.o.z;d[k]=e[0];d[k+1]=e[4];d[k+2]=e[8];d[k+3]=e[12]-x;d[k+4]=e[1];d[k+5]=e[5];d[k+6]=e[9];d[k+7]=e[13];d[k+8]=e[2];d[k+9]=e[6];d[k+10]=e[10];d[k+11]=e[14]-z}
  end(){const D=this.data,c=this.ball.center,o=this.o,far=[36,100,240][ENV.quality]*Math.max(1,this.ball.radius/.7);for(let i=0;i<this.n;i++){const j=i*this.S;if(hypot(D[j+3]+o.x-this.cx,D[j+11]+o.z-this.cz)>far){const l=--this.n*this.S;D.copyWithin(j,l,l+this.S);i--;continue}
      this.cull.set(i,D[j]*c.x+D[j+1]*c.y+D[j+2]*c.z+D[j+3]+o.x,D[j+4]*c.x+D[j+5]*c.y+D[j+6]*c.z+D[j+7]+o.y,D[j+8]*c.x+D[j+9]*c.y+D[j+10]*c.z+D[j+11]+o.z,this.ball.radius*1.35*hypot(D[j],D[j+4],D[j+8]))}this.cull.size(this.n);const F=this.fur;if(!this.n)return;this.tex.needsUpdate=this.old.needsUpdate=true;
    if(F){const d=this.data,S=this.S,R=F.row.array,X=this.o.x-this.cx,Z=this.o.z-this.cz;let k=0;for(let i=0;i<this.n&&k<F.max;i++){const r=hypot(d[i*S+3]+X,d[i*S+11]+Z);if(r<F.near){R[k*2]=i;R[k*2+1]=Math.min(1,(F.near-r)/(F.near*.35));k++}}F.mesh.geometry.instanceCount=k;F.mesh.visible=k>0;F.row.needsUpdate=k>0}}
  dispose(){this.cull.dispose();this.mesh.removeFromParent();this.geo.dispose();this.mesh.material.dispose();if(this.fur){this.fur.mesh.geometry.dispose();this.fur.mesh.material.dispose()}this.tex.dispose();this.old.dispose()}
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
