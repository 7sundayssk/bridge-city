import * as THREE from 'three';
import { Geo } from '../g2/geo.js';
import { L, TILE } from '../g2/tex.js';
import { materials } from '../g2/mat.js';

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
  constructor(glazing=false){ this.bins=[]; this.mat=0; this.glazing=glazing; this.layer=null; this.room='work'; }
  use(mat){ this.mat=mat; return this; }
  // name a scanned layer for the faces that follow (null = picked from the colour)
  lay(layer=null){ this.layer=layer; return this; }
  // uv (glass only) = share of one opening per corner, seed = which room is behind it
  face(c,a,b,d,e,pane=false,uv=null,seed=0) {
    const bin=this.bins[this.mat]??={pos:[],col:[],idx:[],f:[]};
    bin.f.push(e?4:3,pane,this.layer,uv,seed);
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
  /** the scanned materials: masonry, brick and glass in one Geo, lamps in another */
  geos(gy=0) {
    const g=new Geo(4096),lamp=new Geo(64);g.gy=lamp.gy=gy;
    this.bins.forEach((bin,mat)=>{
      let v=0;
      for(let k=0;k<bin.f.length;k+=5){
        const n=bin.f[k],P=[];
        for(let i=0;i<n;i++)P.push(bin.pos.slice((v+i)*3,(v+i)*3+3));
        this.emit(mat===2?lamp:g,mat,bin.col.slice(v*3,v*3+3),P,bin.f[k+1],bin.f[k+2],bin.f[k+3],bin.f[k+4]);
        v+=n;
      }
    });
    return [g,lamp];
  }
  emit(g,mat,col,P,pane,layer,uv,seed) {
    const [a,b,d,e]=P,A=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],D=[d[0]-a[0],d[1]-a[1],d[2]-a[2]];
    const n=[A[1]*D[2]-A[2]*D[1],A[2]*D[0]-A[0]*D[2],A[0]*D[1]-A[1]*D[0]],l=Math.hypot(...n);
    if(l<1e-9)return;
    n[0]/=l;n[1]/=l;n[2]/=l;
    const flat=Math.abs(n[1])>.95,h=Math.hypot(n[0],n[2])||1,r=flat?[1,0,0]:[n[2]/h,0,-n[0]/h],
      t=flat?[0,0,-1]:[n[1]*r[2]-n[2]*r[1],n[2]*r[0]-n[0]*r[2],n[0]*r[1]-n[1]*r[0]],dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2];
    let Q=P.map(p=>[dot(p,r),dot(p,t)]);
    const us=Q.map(q=>q[0]),vs=Q.map(q=>q[1]),u0=Math.min(...us),v0=Math.min(...vs),w=Math.max(...us)-u0,H=Math.max(...vs)-v0;
    if(mat===1&&n[1]<.9){
      const m=Math.max(...col,.02),s=seed||Math.abs(Math.sin(a[0]*57.33+a[1]*81.217+a[2]*32.7)*4151)%1;
      g.m(L.glass,col.map(k=>.45+.55*k/m),0,Math.abs(n[1])>.3?.2:pane?.7:.5);g.seed=Geo.room(this.room,s);
      if(pane&&e&&!uv){g.pane(a,e,d,b,n);return}
      if(uv)Q=uv;else Q=Q.map(q=>[(q[0]-u0)/(w||1),(q[1]-v0)/(H||1)]);
    } else {
      const lay=layer??pickLayer(mat,col,n[1],Math.min(w,H),w*H,this.glazing),k=lay===L.membrane||lay===L.gravel;
      const grey=(col[0]+col[1]+col[2])/3,c=k?col.map(q=>Math.min(.42,grey*.7+q*.2)):col;
      g.m(lay,c,mat===2?.6:0,1);g.seed=0;
      const s=TILES(lay);Q=Q.map(q=>[q[0]/s,q[1]/s]);
    }
    const i=g.v;P.forEach((p,j)=>g.vert(p[0],p[1],p[2],n[0],n[1],n[2],Q[j][0],Q[j][1]));
    g.tri(i,i+1,i+2);if(e)g.tri(i,i+2,i+3);
  }
  group() {
    const M=materials(),group=new THREE.Group(),[g,lamp]=this.geos(this.glazing?0:-1000);
    for(const [q,m] of [[g,M.arch],[lamp,M.emit]])if(q.v){
      const mesh=new THREE.Mesh(q.build(),m);
      mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
    }
    return group;
  }
}
const TILES=lay=>TILE[lay]||1;
// Which scan suits a colour of the older hand-made models. town = a building (else a bridge: concrete and painted steel).
function pickLayer(mat,[r,g,b],ny,small,area,town){
  const lum=r*.21+g*.72+b*.07,hi=Math.max(r,g,b),sat=(hi-Math.min(r,g,b))/(hi||1);
  if(mat===2)return L.plain;
  if(mat===3)return r>b*2.6?L.brick_red:L.brick_buff;
  if(!town)return lum<.09||sat>.7?L.plain:L.concrete;
  if(ny>.9&&area>14&&small>1.5)return lum>.16?L.membrane:L.gravel;
  if(ny>.25&&small>1.2)return g>r*1.2?L.copper:lum>.2?L.membrane:L.seam;
  if(sat>.78||small<.13||lum<.075)return L.plain;
  if(g>r*1.25&&lum<.35)return L.copper;
  return sat>.3?(lum>.42?L.tyndall:L.precast):lum>.5?L.precast:L.concrete;
}
