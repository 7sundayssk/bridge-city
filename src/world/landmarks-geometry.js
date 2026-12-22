import * as THREE from 'three';

export const TAU = Math.PI * 2;
export function random(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}
const colours = new Map();
function rgb(c) {
  if (c.isColor) return c;
  if (!colours.has(c)) colours.set(c, new THREE.Color(c));
  return colours.get(c);
}
export const shade = (c, s) => rgb(c).clone().multiplyScalar(s);
export const rect = (x,z,w,d,a=0) => {
  const u=Math.cos(a)*w/2,v=Math.sin(a)*w/2,s=Math.sin(a)*d/2,t=Math.cos(a)*d/2;
  return [[x-u+s,z-v-t],[x+u+s,z+v-t],[x+u-s,z+v+t],[x-u-s,z-v+t]];
};
export function edges(p, fn) {
  const sign = THREE.ShapeUtils.isClockWise(p.map(([x,z])=>new THREE.Vector2(x,z))) ? -1 : 1;
  for(let i=0;i<p.length;i++) {
    const [x,z]=p[i], [u,v]=p[(i+1)%p.length], l=Math.hypot(u-x,v-z);
    if(l<.001) continue;
    const dx=(u-x)/l,dz=(v-z)/l;
    fn({l,a:Math.atan2(dz,dx),i,at:(s,h=0)=>[x+dx*s+sign*dz*h,z+dz*s-sign*dx*h],sign});
  }
}

// Flat-shaded indexed faces. Keep material bins separate until final packing.
export class Batch {
  constructor(glazing=false){ this.bins=[]; this.mat=0; this.glazing=glazing; }
  use(mat){ this.mat=mat; return this; }
  face(c,a,b,d,e,pane=false) {
    const bin=this.bins[this.mat]??={pos:[],col:[],idx:[]};
    const {pos,col,idx}=bin, n=pos.length/3, {r,g,b:blue}=rgb(c);
    if(this.glazing && this.mat===1){
      const panes=bin.panes??=[];
      // One stable random value for the entire pane, shared by both triangles.
      const seed=pane?Math.abs(Math.sin(a[0]*57.33+a[1]*81.217+a[2]*32.7)*4151)%1:-1;
      panes.push(0,0,seed, 0,1,seed, 1,1,seed);
      if(e)panes.push(1,0,seed);
    }
    pos.push(...a,...b,...d);
    col.push(r,g,blue,r,g,blue,r,g,blue);
    idx.push(n,n+1,n+2);
    if(e){pos.push(...e);col.push(r,g,blue);idx.push(n,n+2,n+3);}
  }
  // box centre, full dimensions, clockwise rotation on the map
  box(c,x,y,z,w,h,d,a=0) {
    const [A,B,C,D]=rect(x,z,w,d,a),lo=y-h/2,hi=y+h/2;
    const p=[A[0],lo,A[1]],q=[B[0],lo,B[1]],r=[C[0],lo,C[1]],s=[D[0],lo,D[1]],
      P=[A[0],hi,A[1]],Q=[B[0],hi,B[1]],R=[C[0],hi,C[1]],S=[D[0],hi,D[1]];
    this.face(c,p,P,Q,q);this.face(c,q,Q,R,r);this.face(c,r,R,S,s);this.face(c,s,S,P,p);
    this.face(c,P,S,R,Q);this.face(c,p,q,r,s);
  }
  prism(c,ring,lo,hi,cap=true) {
    const p=ring.map(([x,z])=>new THREE.Vector2(x,z));
    if(THREE.ShapeUtils.isClockWise(p)) p.reverse();
    const bot=p.map(({x,y})=>[x,lo,y]),top=p.map(({x,y})=>[x,hi,y]);
    for(let i=0;i<p.length;i++){
      const j=(i+1)%p.length;
      this.face(c,bot[i],top[i],top[j],bot[j]);
    }
    if(cap) for(const [i,j,k] of THREE.ShapeUtils.triangulateShape(p,[])) {
      this.face(c,top[k],top[j],top[i]); this.face(c,bot[i],bot[j],bot[k]);
    }
  }
  // Tapered strut with an arbitrary axis. Four sides give a square section.
  rod(c,a,b,r,t=r,n=6,caps=true,phase=0) {
    const dir=new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a));
    if(dir.lengthSq()<1e-10) return;
    dir.normalize();
    const x=new THREE.Vector3(Math.abs(dir.y)>.92?1:0,Math.abs(dir.y)>.92?0:1,0);
    const z=new THREE.Vector3().crossVectors(dir,x).normalize();
    x.crossVectors(z,dir);
    let p,q;
    for(let i=0;i<=n;i++){
      const f=phase+i*TAU/n, v=x.clone().multiplyScalar(Math.cos(f)).addScaledVector(z,Math.sin(f));
      const l=[a[0]+v.x*r,a[1]+v.y*r,a[2]+v.z*r],h=[b[0]+v.x*t,b[1]+v.y*t,b[2]+v.z*t];
      if(i){
        if(!t) this.face(c,p,l,h);
        else if(!r) this.face(c,p,h,q);
        else this.face(c,p,l,h,q);
        if(caps && r)this.face(c,a,l,p);
        if(caps && t)this.face(c,b,q,h);
      }
      p=l;q=h;
    }
  }
  post(c,x,z,lo,hi,r,t=r,n=8,caps=true,phase=0) {
    this.rod(c,[x,lo,z],[x,hi,z],r,t,n,caps,phase);
  }
  ball(c,x,y,z,w,h=w,d=w,n=8,m=5,jitter=null) {
    let prev;
    for(let j=0;j<=m;j++){
      const lat=Math.PI*(j/m-.5),next=[];
      for(let i=0;i<n;i++){
        const a=TAU*(i+.37*(j%2))/n, s=j===0||j===m?1:jitter?.()??1;
        next.push([x+w*s*Math.cos(lat)*Math.cos(a),y+h*s*Math.sin(lat),z+d*s*Math.cos(lat)*Math.sin(a)]);
      }
      if(prev) for(let i=0;i<n;i++){
        const k=(i+1)%n;
        if(j<m) this.face(c,prev[i],next[i],next[k]);
        if(j>1) this.face(c,prev[i],next[k],prev[k]);
      }
      prev=next;
    }
  }
  geometry(bins=this.bins) {
    const g=new THREE.BufferGeometry(),pos=[],col=[],idx=[];
    bins.forEach((b,i)=>{
      if(!b)return;
      const start=idx.length,base=pos.length/3;
      for(const v of b.pos)pos.push(v);
      for(const v of b.col)col.push(v);
      for(const v of b.idx)idx.push(base+v);
      if(bins.length>1)g.addGroup(start,idx.length-start,i);
    });
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
    if(bins.length===1&&bins[0].panes)g.setAttribute('pane',new THREE.Float32BufferAttribute(bins[0].panes,3));
    g.setIndex(idx);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
    return g;
  }
  group(materials) {
    const group=new THREE.Group();
    this.bins.forEach((b,i)=>{
      const mesh=new THREE.Mesh(this.geometry([b]),materials[i]);
      mesh.castShadow=mesh.receiveShadow=true;
      group.add(mesh);
    });
    return group;
  }
}
