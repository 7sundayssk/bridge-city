// Meewasin Park: real terrain, river, sky, ground materials, course registry.
import * as THREE from 'three/webgpu';
import {materials,groundMat} from './materials.js';import {sky,updateSky} from './sky.js';import {river,updateRiver} from './river.js';
import PARK from '../../data/park.json';
import {clamp as cl,smooth,noise2,lerp} from '../core/math.js';
let G=null;function grid(){if(G)return G;const{nx,nz,dh}=PARK,h=new Float32Array(nx*nz);const q=new Int32Array(nx*nz);for(let i=0;i<nx*nz;i++){q[i]=dh[i]+(i%nx?q[i-1]:i?q[i-nx]:0);h[i]=q[i]/10}return G=h}
export class World{
  constructor(ctx){this.ctx=ctx;this.park=PARK;this.H=grid();this.waterY=.35;this.winter=ctx.season==='winter';this.courses=[];this.solids=[];this.group=new THREE.Group();ctx.scene.add(this.group)}
  base(x,z){const P=PARK,H=this.H,nx=P.nx;let u=(x-P.x0)/P.cs,v=(z-P.z0)/P.cs;u=u<1?1:u>nx-2.01?nx-2.01:u;v=v<1?1:v>P.nz-2.01?P.nz-2.01:v; // quadratic B-spline: smooth slopes from the 8 m survey grid
    const i=Math.round(u),j=Math.round(v),f=u-i,g=v-j,a0=.5*(.5-f)*(.5-f),a1=.75-f*f,a2=.5*(.5+f)*(.5+f),b0=.5*(.5-g)*(.5-g),b1=.75-g*g,b2=.5*(.5+g)*(.5+g);const k=j*nx+i;
    const y=b0*(a0*H[k-nx-1]+a1*H[k-nx]+a2*H[k-nx+1])+b1*(a0*H[k-1]+a1*H[k]+a2*H[k+1])+b2*(a0*H[k+nx-1]+a1*H[k+nx]+a2*H[k+nx+1]);
    return y+(y>1?(noise2(x*.06,z*.06)-.5)*.5*cl((y-1)/3):0)}
  ground(x,z){const b=this.base(x,z);return this.winter&&b<this.waterY?this.waterY:b}
  height(x,z){const b=this.ground(x,z);for(let i=this.courses.length-1;i>=0;i--){const c=this.courses[i],r=c.bounds;if(x>=r[0]&&x<=r[1]&&z>=r[2]&&z<=r[3]){const h=c.height(x,z,b);if(h!==null&&h!==undefined)return h}}return b}
  normal(x,z,o,e=.35){const a=this.height(x-e,z),b=this.height(x+e,z),c=this.height(x,z-e),d=this.height(x,z+e);return o.set(a-b,2*e,c-d).normalize()}
  surface(x,z){for(let i=this.courses.length-1;i>=0;i--){const c=this.courses[i],r=c.bounds;if(x>=r[0]&&x<=r[1]&&z>=r[2]&&z<=r[3]&&c.surface){const s=c.surface(x,z);if(s)return s}}const b=this.base(x,z);if(b<this.waterY)return this.winter?'ice':'water';return this.winter?'snow':b<1?'dirt':'grass'}
  addCourse(c){this.courses.push(c);this.dirty=true;return c}
  addSolid(s){this.solids.push(s)}
  clearCourses(){this.courses.length=0;this.solids.length=0;this.dirty=true}
  build(){materials(this);sky(this);this.terrain();river(this)}
  update(dt,cam){updateSky(this,dt,cam);updateRiver(this,dt,cam)}
  terrain(){
    const mk=(x0,x1,z0,z1,c,hole)=>{const nx=Math.round((x1-x0)/c)+1,nz=Math.round((z1-z0)/c)+1,g=new THREE.BufferGeometry(),p=new Float32Array(nx*nz*3),id=[];for(let j=0,k=0;j<nz;j++)for(let i=0;i<nx;i++,k+=3){p[k]=x0+i*c;p[k+2]=z0+j*c}
      for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){const cx=x0+(i+.5)*c,cz=z0+(j+.5)*c;if(hole&&cx>hole[0]+c&&cx<hole[1]-c&&cz>hole[2]+c&&cz<hole[3]-c)continue;const a=j*nx+i;id.push(a,a+nx,a+1,a+1,a+nx,a+nx+1)}
      g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('mask',new THREE.BufferAttribute(new Float32Array(nx*nz*3),3));g.setIndex(id);return{g,nx,nz,c,hole}};
    const N=[-420,560,-760,760];this.near=mk(...N,4);this.far=mk(-1190,1390,-1464,1584,12,N);
    const m=groundMat(this);for(const t of [this.near,this.far]){t.mesh=new THREE.Mesh(t.g,m);t.mesh.receiveShadow=true;t.mesh.castShadow=t===this.near;this.group.add(t.mesh)}this.refresh()}
  refresh(){ // re-seat terrain under active courses
    for(const t of [this.near,this.far]){const p=t.g.attributes.position.array,k=t.g.attributes.mask.array;for(let i=0;i<p.length;i+=3){const x=p[i],z=p[i+2];let b=this.base(x,z);const b0=b;if(b<this.waterY)b=this.winter?Math.min(b,-.4):b-1.2;for(const c of this.courses){const r=c.bounds;if(x>r[0]&&x<r[1]&&z>r[2]&&z<r[3]){const y=c.height(x,z,this.ground(x,z));if(y!==null&&y!==undefined&&c.hide!==false){const d=c.inset??1;b=Math.min(b,y-d)}}}
        if(t.hole){const h=t.hole;if(x>h[0]&&x<h[1]&&z>h[2]&&z<h[3])b-=3}p[i+1]=b;const e=4;k[i]=cl(1-(b0-.4)/1.6);k[i+1]=cl(Math.hypot(this.base(x+e,z)-this.base(x-e,z),this.base(x,z+e)-this.base(x,z-e))/8*2.2)}
      t.g.attributes.position.needsUpdate=t.g.attributes.mask.needsUpdate=true;t.g.computeVertexNormals();t.g.computeBoundingSphere()}this.dirty=false}
  // ---- course surface builder. f=frame, s0..s1, hw or [l0,l1], cell sizes; opts: mat, side:'mat', skirt(m or 'ground'), edge raise
  surfaceMesh(f,{s0,s1,l0,l1,ds=.5,dl=.5,mat,sideMat,skirt=1,lift=.02,h}){
    const ns=Math.max(1,Math.round((s1-s0)/ds)),nl=Math.max(1,Math.round((l1-l0)/dl)),w=nl+1,p=[],u=[],id=[];const H=h||((s,l)=>this.height(f.x(s,l),f.z(s,l)));
    for(let i=0;i<=ns;i++)for(let j=0;j<=nl;j++){const s=s0+(s1-s0)*i/ns,l=l0+(l1-l0)*j/nl;const e=1e-3,ss=Math.min(s1-e,Math.max(s0+e,s)),ll=Math.min(l1-e,Math.max(l0+e,l));p.push(f.x(s,l),H(ss,ll)+lift,f.z(s,l));u.push(l,s)}
    for(let i=0;i<ns;i++)for(let j=0;j<nl;j++){const a=i*w+j;id.push(a,a+w,a+1,a+1,a+w,a+w+1)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setIndex(id);g.computeVertexNormals();const top=new THREE.Mesh(g,mat);top.castShadow=top.receiveShadow=true;const grp=new THREE.Group();grp.add(top);
    if(skirt){const q=[],v=[],k=[];const run=(list,flip)=>{const b=q.length/3;let d=0;list.forEach((a,i)=>{const x=p[a*3],y=p[a*3+1],z=p[a*3+2];if(i){const c=list[i-1]*3;d+=Math.hypot(x-p[c],z-p[c+2])}const yb=skirt==='ground'?Math.min(y-.05,this.ground(x,z)-.6):y-skirt;q.push(x,y,z,x,yb,z);v.push(d,y,d,yb);if(i){const c=b+i*2;flip?k.push(c-2,c,c-1,c,c+1,c-1):k.push(c-2,c-1,c,c,c-1,c+1)}})};
      const A=[],B=[],C=[],D=[];for(let i=0;i<=ns;i++){A.push(i*w);B.push(i*w+nl)}for(let j=0;j<=nl;j++){C.push(j);D.push(ns*w+j)}run(A,false);run(B,true);run(C,true);run(D,false);
      const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute(q,3));sg.setAttribute('uv',new THREE.Float32BufferAttribute(v,2));sg.setIndex(k);sg.computeVertexNormals();const sm=new THREE.Mesh(sg,sideMat||mat);sm.castShadow=sm.receiveShadow=true;grp.add(sm)}
    return grp}
  dispose(){this.ctx.scene.remove(this.group,this.skyMesh);this.group.traverse(o=>o.geometry?.dispose());this.env?.dispose()}
}
