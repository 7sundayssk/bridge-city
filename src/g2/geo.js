// Growing mesh builder for everything static. Every vertex carries: uv (in tiles), tint = sqrt colour + glow, aux = (layer, height above ground, snow catch, seed or wear).
//   const g=new Geo();g.gy=groundY;g.m(L.brick_red,hex('#7a4030'));g.q(a,b,c,d,out,0,0,widthM,heightM);mesh=new THREE.Mesh(g.build(),M.arch)
// brush: g.m(layer,[r,g,b] LINEAR,glow 0..1,snow 0..1). glow: lamps and lit signs; on L.glass 1 = this room is always lit.
//   g.seed 0..1: windows (which room, curtains, lit or not; use Geo.room()). In geometry for M.inst: seed 1 = this part takes the per-instance colour `icol`.
//   g.wear 0..1: rain streaks and dirt on the next wall pieces, strongest at the TOP edge of each quad. Set it for the wall right under a window sill, a parapet cap or a sign, then back to 0.
//   g.gy: ground height under the thing, needed for the dirt line and snow drift at the foot of walls.
// L.glass: uv 0..1 spans the WHOLE window opening (one room). Panes of a split window: g.pane(a,b,c,d,out,u0,v0,u1,v1) with their share of 0..1, same seed. Rooms behind are drawn by M.arch in true metres.
import * as THREE from 'three/webgpu';
import earcut from 'earcut';
import {TILE,L} from './tex.js';
const HOME=[0,1,7],WORK=[2,3,6],SHOP=[4,5],h1=(x,y,z)=>{const s=Math.sin(x*12.9898+y*78.233+z*37.719)*43758.5453;return s-Math.floor(s)};
export class Geo{
  constructor(n=4096){this.v=0;this.i=0;this.cap=n;this.P=new Float32Array(n*3);this.N=new Float32Array(n*3);this.U=new Float32Array(n*2);this.C=new Uint8Array(n*4);this.A=new Uint8Array(n*4);this.I=new Uint32Array(n*2);this.lay=L.plain;this.col=[1,1,1];this.glow=0;this.snow=1;this.seed=0;this.wear=0;this.gy=0;this._w=0}
  grow(nv,ni){if(this.v+nv>this.cap){const c=this.cap=Math.max(this.cap*2,this.v+nv);for(const[k,T,s]of[['P',Float32Array,3],['N',Float32Array,3],['U',Float32Array,2],['C',Uint8Array,4],['A',Uint8Array,4]]){const a=new T(c*s);a.set(this[k].subarray(0,this.v*s));this[k]=a}}if(this.i+ni>this.I.length){const a=new Uint32Array(Math.max(this.I.length*2,this.i+ni));a.set(this.I.subarray(0,this.i));this.I=a}}
  m(lay,col,glow=0,snow=1){this.lay=lay;if(col)this.col=col;this.glow=glow;this.snow=snow;return this}
  /** seed for a window: kind 'home' | 'work' | 'shop' | 0..7 (which room picture), r = random 0..1 */
  static room(kind,r){const s=kind==='home'?HOME:kind==='work'?WORK:kind==='shop'?SHOP:null,k=s?s[Math.floor(r*s.length)%s.length]:kind|0,f=s?(r*s.length)%1:r;return(k*32+Math.min(31,Math.floor(f*32)))/255}
  vert(x,y,z,nx,ny,nz,u,v,sh=1){this.grow(1,0);const i=this.v++,p=i*3,q=i*4,c=this.col,P=this.P,N=this.N,C=this.C,A=this.A;P[p]=x;P[p+1]=y;P[p+2]=z;N[p]=nx;N[p+1]=ny;N[p+2]=nz;this.U[i*2]=u;this.U[i*2+1]=v;
    for(let k=0;k<3;k++){const s=Math.sqrt(Math.max(0,c[k]*sh))*255+.5;C[q+k]=s>255?255:s}C[q+3]=Math.min(255,this.glow*255+.5);
    const h=y-this.gy,w=this.wear>0&&this.lay!==L.glass&&this.lay!==L.winfar;A[q]=this.lay+(w?64:0);A[q+1]=h<=0?0:h>12.7?255:h*20;A[q+2]=this.snow*255;A[q+3]=(w?this._w:this.seed)*255+.5;return i}
  tri(a,b,c){this.grow(0,3);const I=this.I;I[this.i++]=a;I[this.i++]=b;I[this.i++]=c}
  // points are [x,y,z]; h = hint for outward normal; uv in metres (or 0..1 for layers with TILE 0). a,b = bottom edge left to right, c,d = top right, top left
  q(a,b,c,d,h,u0=0,v0=0,u1=1,v1=1){let ax=b[0]-a[0],ay=b[1]-a[1],az=b[2]-a[2],bx=d[0]-a[0],by=d[1]-a[1],bz=d[2]-a[2];let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;let l=Math.hypot(nx,ny,nz);if(l<1e-9){ax=c[0]-a[0];ay=c[1]-a[1];az=c[2]-a[2];nx=ay*bz-az*by;ny=az*bx-ax*bz;nz=ax*by-ay*bx;l=Math.hypot(nx,ny,nz);if(l<1e-9)return}nx/=l;ny/=l;nz/=l;const f=nx*h[0]+ny*h[1]+nz*h[2]<0;if(f){nx=-nx;ny=-ny;nz=-nz}
    if(this.lay===L.glass)return this.pane(a,b,c,d,[nx,ny,nz],u0,v0,u1,v1);
    const t=TILE[this.lay]||1;u0/=t;v0/=t;u1/=t;v1/=t;this.grow(4,6);const w=this.wear;this._w=w*.12;
    const i=this.vert(a[0],a[1],a[2],nx,ny,nz,u0,v0);this.vert(b[0],b[1],b[2],nx,ny,nz,u1,v0);this._w=w;this.vert(c[0],c[1],c[2],nx,ny,nz,u1,v1);this.vert(d[0],d[1],d[2],nx,ny,nz,u0,v1);if(f){this.tri(i,i+2,i+1);this.tri(i,i+3,i+2)}else{this.tri(i,i+1,i+2);this.tri(i,i+2,i+3)}}
  /** one sheet of glass: tilted a hair and slightly bowed like a sealed unit, so every pane catches a different piece of sky. bow in radians at the edges */
  pane(a,b,c,d,h,u0=0,v0=0,u1=1,v1=1,bow=.010,tilt=.006){this.lay=L.glass;const r=k=>(h1(a[0]+k,a[1]*1.7,a[2])-.5)*2;let ex=b[0]-a[0],ey=b[1]-a[1],ez=b[2]-a[2],l=Math.hypot(ex,ey,ez)||1;ex/=l;ey/=l;ez/=l;let ux=d[0]-a[0],uy=d[1]-a[1],uz=d[2]-a[2];l=Math.hypot(ux,uy,uz)||1;ux/=l;uy/=l;uz/=l;
    let nx=ey*uz-ez*uy,ny=ez*ux-ex*uz,nz=ex*uy-ey*ux;const f=nx*h[0]+ny*h[1]+nz*h[2]<0;if(f){nx=-nx;ny=-ny;nz=-nz}const tx=r(1)*tilt,ty=r(2)*tilt,bw=bow*(.4+.6*Math.abs(r(3)))*(r(4)>-.4?1:-1);this.grow(4,6);
    const V=(p,i,j,u,v)=>{const s=tx+i*bw,q=ty+j*bw;let x=nx+ex*s+ux*q,y=ny+ey*s+uy*q,z=nz+ez*s+uz*q;const m=Math.hypot(x,y,z);return this.vert(p[0],p[1],p[2],x/m,y/m,z/m,u,v)};
    const i=V(a,-1,-1,u0,v0);V(b,1,-1,u1,v0);V(c,1,1,u1,v1);V(d,-1,1,u0,v1);if(f){this.tri(i,i+2,i+1);this.tri(i,i+3,i+2)}else{this.tri(i,i+1,i+2);this.tri(i,i+2,i+3)}}
  t3(a,b,c,h,ua,va,ub,vb,uc,vc){let ax=b[0]-a[0],ay=b[1]-a[1],az=b[2]-a[2],bx=c[0]-a[0],by=c[1]-a[1],bz=c[2]-a[2];let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;const l=Math.hypot(nx,ny,nz);if(l<1e-9)return;nx/=l;ny/=l;nz/=l;const f=nx*h[0]+ny*h[1]+nz*h[2]<0;if(f){nx=-nx;ny=-ny;nz=-nz}const t=TILE[this.lay]||1;this._w=this.wear*.5;const i=this.vert(a[0],a[1],a[2],nx,ny,nz,ua/t,va/t);this.vert(b[0],b[1],b[2],nx,ny,nz,ub/t,vb/t);this.vert(c[0],c[1],c[2],nx,ny,nz,uc/t,vc/t);f?this.tri(i,i+2,i+1):this.tri(i,i+1,i+2)}
  // upright box: centre cx,cz on the ground plane, bottom y0, full sizes
  box(cx,y0,cz,sx,h,sz,yaw=0,noBottom=true){const s=Math.sin(yaw),c=Math.cos(yaw),X=[c*sx/2,-s*sx/2],Z=[s*sz/2,c*sz/2],y1=y0+h;const p=(i,j,y)=>[cx+X[0]*i+Z[0]*j,y,cz+X[1]*i+Z[1]*j];
    const xn=[c,0,-s],zn=[s,0,c],ng=a=>[-a[0],-a[1],-a[2]];
    this.q(p(-1,1,y0),p(1,1,y0),p(1,1,y1),p(-1,1,y1),zn,0,0,sx,h);this.q(p(1,-1,y0),p(-1,-1,y0),p(-1,-1,y1),p(1,-1,y1),ng(zn),0,0,sx,h);
    this.q(p(1,1,y0),p(1,-1,y0),p(1,-1,y1),p(1,1,y1),xn,0,0,sz,h);this.q(p(-1,-1,y0),p(-1,1,y0),p(-1,1,y1),p(-1,-1,y1),ng(xn),0,0,sz,h);
    this.q(p(-1,1,y1),p(1,1,y1),p(1,-1,y1),p(-1,-1,y1),[0,1,0],0,0,sx,sz);if(!noBottom)this.q(p(-1,1,y0),p(1,1,y0),p(1,-1,y0),p(-1,-1,y0),[0,-1,0],0,0,sx,sz)}
  // bevelled box (44 tris). Bevels are smooth-shaded into the faces and a touch lighter, as worn edges are
  bbox(cx,y0,cz,sx,h,sz,b=.03,yaw=0,edge=1.18){const s=Math.sin(yaw),c=Math.cos(yaw),hx=sx/2,hy=h/2,hz=sz/2,cy=y0+hy;b=Math.min(b,hx*.95,hy*.95,hz*.95);const W=(x,y,z)=>[cx+x*c+z*s,cy+y,cz-x*s+z*c],D=(x,y,z)=>[x*c+z*s,y,-x*s+z*c];const S=[-1,1];
    const face=(a,B,C,d,n,u,v)=>this.q(a,B,C,d,n,b,b,u-b,v-b);
    for(const k of S){face(W(-k*(hx-b),-hy+b,k*hz),W(k*(hx-b),-hy+b,k*hz),W(k*(hx-b),hy-b,k*hz),W(-k*(hx-b),hy-b,k*hz),D(0,0,k),sx,h);face(W(k*hx,-hy+b,k*(hz-b)),W(k*hx,-hy+b,-k*(hz-b)),W(k*hx,hy-b,-k*(hz-b)),W(k*hx,hy-b,k*(hz-b)),D(k,0,0),sz,h);face(W(-hx+b,k*hy,hz-b),W(hx-b,k*hy,hz-b),W(hx-b,k*hy,-hz+b),W(-hx+b,k*hy,-hz+b),D(0,k,0),sx,sz)}
    const col=this.col;this.col=[Math.min(1,col[0]*edge),Math.min(1,col[1]*edge),Math.min(1,col[2]*edge)];
    // bevel strips carry the normals of the two faces they join
    const nn=(i,n)=>{const p=i*3;this.N[p]=n[0];this.N[p+1]=n[1];this.N[p+2]=n[2]},strip=(a,B,C,d,n1,n2,len)=>{const i=this.v;this.q(a,B,C,d,[n1[0]+n2[0],n1[1]+n2[1],n1[2]+n2[2]],0,0,len,b*1.4);if(this.v===i)return;nn(i,n1);nn(i+1,n1);nn(i+2,n2);nn(i+3,n2)};
    for(const k of S)for(const j of S){strip(W(-hx+b,k*(hy-b),j*hz),W(hx-b,k*(hy-b),j*hz),W(hx-b,k*hy,j*(hz-b)),W(-hx+b,k*hy,j*(hz-b)),D(0,0,j),D(0,k,0),sx);strip(W(k*(hx-b),-hy+b,j*hz),W(k*(hx-b),hy-b,j*hz),W(k*hx,hy-b,j*(hz-b)),W(k*hx,-hy+b,j*(hz-b)),D(0,0,j),D(k,0,0),h);strip(W(k*(hx-b),j*hy,-hz+b),W(k*(hx-b),j*hy,hz-b),W(k*hx,j*(hy-b),hz-b),W(k*hx,j*(hy-b),-hz+b),D(0,j,0),D(k,0,0),sz);
      for(const i of S){const v=this.v;this.t3(W(i*(hx-b),j*(hy-b),k*hz),W(i*hx,j*(hy-b),k*(hz-b)),W(i*(hx-b),j*hy,k*(hz-b)),D(i,j,k),0,0,b,0,0,b);if(this.v>v){nn(v,D(0,0,k));nn(v+1,D(i,0,0));nn(v+2,D(0,j,0))}}}
    this.col=col}
  // tube along points with radii
  tube(pts,rad,seg=8,cap=true){const n=pts.length;let base=this.v,len=0;const t=TILE[this.lay]||1;let ux=0,uy=0,uz=0;this._w=this.wear*.5;for(let k=0;k<n;k++){const a=pts[Math.max(0,k-1)],b=pts[Math.min(n-1,k+1)];let dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];const l=Math.hypot(dx,dy,dz)||1;dx/=l;dy/=l;dz/=l;if(k===0){if(Math.abs(dy)<.9){ux=-dz;uy=0;uz=dx}else{ux=1;uy=0;uz=0}}const d=ux*dx+uy*dy+uz*dz;ux-=dx*d;uy-=dy*d;uz-=dz*d;const m=Math.hypot(ux,uy,uz)||1;ux/=m;uy/=m;uz/=m;const vx=dy*uz-dz*uy,vy=dz*ux-dx*uz,vz=dx*uy-dy*ux;const r=rad[k]??rad[0];if(k)len+=Math.hypot(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1],pts[k][2]-pts[k-1][2]);
      for(let j=0;j<=seg;j++){const a=j/seg*6.28318,c=Math.cos(a),s=Math.sin(a),nx=ux*c+vx*s,ny=uy*c+vy*s,nz=uz*c+vz*s;this.vert(pts[k][0]+nx*r,pts[k][1]+ny*r,pts[k][2]+nz*r,nx,ny,nz,j/seg*r*6.28/t,len/t)}
      if(k)for(let j=0;j<seg;j++){const p=base+(k-1)*(seg+1)+j,q=p+seg+1;this.tri(p,p+1,q+1);this.tri(p,q+1,q)}}
    if(cap)for(const k of[0,n-1]){const a=pts[k],b=pts[k?n-2:1];const dx=a[0]-b[0],dy=a[1]-b[1],dz=a[2]-b[2],l=Math.hypot(dx,dy,dz)||1;const c=this.vert(a[0],a[1],a[2],dx/l,dy/l,dz/l,0,0),s=this.v;for(let j=0;j<=seg;j++){const p=(base+k*(seg+1)+j)*3;this.vert(this.P[p],this.P[p+1],this.P[p+2],dx/l,dy/l,dz/l,(j%2)*.1,.1)}for(let j=0;j<seg;j++)k?this.tri(c,s+j,s+j+1):this.tri(c,s+j+1,s+j)}}
  // turned shape (posts, hydrants, bollards, urns): profile = [[radius,height],...] bottom to top; hard edges where a point is repeated
  lathe(cx,y0,cz,prof,seg=16){const t=TILE[this.lay]||1,n=prof.length,base=this.v;let len=0;this._w=this.wear*.5;for(let k=0;k<n;k++){const a=k&&(prof[k-1][0]!==prof[k][0]||prof[k-1][1]!==prof[k][1])?prof[k-1]:prof[k],b=k<n-1&&(prof[k+1][0]!==prof[k][0]||prof[k+1][1]!==prof[k][1])?prof[k+1]:prof[k];let dr=b[0]-a[0],dy=b[1]-a[1];const l=Math.hypot(dr,dy)||1;dr/=l;dy/=l;if(k)len+=Math.hypot(prof[k][0]-prof[k-1][0],prof[k][1]-prof[k-1][1]);
      for(let j=0;j<=seg;j++){const w=j/seg*6.28318,c=Math.cos(w),s=Math.sin(w);this.vert(cx+c*prof[k][0],y0+prof[k][1],cz-s*prof[k][0],c*dy,-dr,-s*dy,j/seg*6.28*Math.max(.05,prof[k][0])/t,len/t)}
      if(k)for(let j=0;j<seg;j++){const p=base+(k-1)*(seg+1)+j,q=p+seg+1;this.tri(p,p+1,q+1);this.tri(p,q+1,q)}}}
  // flat polygon [[x,z],...] (holes = more rings) at height y, facing up or down; uv = world metres
  poly(ring,y,up=true,holes=[]){const pts=[...ring],hi=holes.map(h=>{const i=pts.length;pts.push(...h);return i}),t=TILE[this.lay]||1,b=this.v,Y=typeof y==='function'?y:()=>y;this._w=0;for(const[x,z]of pts)this.vert(x,Y(x,z),z,0,up?1:-1,0,x/t,-z/t);const id=earcut(pts.flat(),hi,2);for(let k=0;k<id.length;k+=3){const[a,c,d]=[id[k],id[k+1],id[k+2]],A=pts[a],C=pts[c],D=pts[d],w=(C[0]-A[0])*(D[1]-A[1])-(C[1]-A[1])*(D[0]-A[0]);(w<0)===up?this.tri(b+a,b+c,b+d):this.tri(b+a,b+d,b+c)}}
  // surface grid of fn(i,j)->[x,y,z,u,v,shade?] (u,v already in tiles) with smooth normals, facing hint
  sheet(nu,nv,fn,hint=[0,1,0]){const b=this.v;this._w=this.wear*.5;for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const p=fn(i,j);this.vert(p[0],p[1],p[2],0,1,0,p[3],p[4],p[5]??1)}const P=this.P,NN=this.N,g=(i,j)=>(b+Math.max(0,Math.min(nv-1,j))*nu+Math.max(0,Math.min(nu-1,i)))*3;let sgn=0;
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=g(i-1,j),c=g(i+1,j),d=g(i,j-1),e=g(i,j+1),x1=P[c]-P[a],y1=P[c+1]-P[a+1],z1=P[c+2]-P[a+2],x2=P[e]-P[d],y2=P[e+1]-P[d+1],z2=P[e+2]-P[d+2];let nx=y1*z2-z1*y2,ny=z1*x2-x1*z2,nz=x1*y2-y1*x2;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;const o=nx*hint[0]+ny*hint[1]+nz*hint[2];if(i===(nu>>1)&&j===(nv>>1))sgn=o;const s=o<0?-1:1,k=g(i,j);NN[k]=nx*s;NN[k+1]=ny*s;NN[k+2]=nz*s}
    for(let j=0;j<nv-1;j++)for(let i=0;i<nu-1;i++){const p=b+j*nu+i,q=p+nu;const A=(i<nu/2)===(j<nv/2);if(sgn>=0){if(A){this.tri(p,p+1,q+1);this.tri(p,q+1,q)}else{this.tri(p,p+1,q);this.tri(p+1,q+1,q)}}else{if(A){this.tri(p,q+1,p+1);this.tri(p,q,q+1)}else{this.tri(p,q,p+1);this.tri(p+1,q,q+1)}}}}
  /** copy another Geo in, turned by yaw and moved (heights above ground are kept from the source) */
  add(o,x=0,y=0,z=0,yaw=0,sc=1){this.grow(o.v,o.i);const c=Math.cos(yaw),s=Math.sin(yaw),v0=this.v,P=this.P,N=this.N;for(let i=0;i<o.v;i++){const p=i*3,q=(v0+i)*3,X=o.P[p]*sc,Z=o.P[p+2]*sc,A=o.N[p],B=o.N[p+2];P[q]=x+X*c+Z*s;P[q+1]=y+o.P[p+1]*sc;P[q+2]=z-X*s+Z*c;N[q]=A*c+B*s;N[q+1]=o.N[p+1];N[q+2]=-A*s+B*c}this.U.set(o.U.subarray(0,o.v*2),v0*2);this.C.set(o.C.subarray(0,o.v*4),v0*4);this.A.set(o.A.subarray(0,o.v*4),v0*4);for(let i=0;i<o.i;i++)this.I[this.i+i]=o.I[i]+v0;this.v+=o.v;this.i+=o.i;return this}
  build(){const g=new THREE.BufferGeometry(),v=this.v;g.setAttribute('position',new THREE.BufferAttribute(this.P.slice(0,v*3),3));g.setAttribute('normal',new THREE.BufferAttribute(this.N.slice(0,v*3),3));g.setAttribute('uv',new THREE.BufferAttribute(this.U.slice(0,v*2),2));g.setAttribute('tint',new THREE.BufferAttribute(this.C.slice(0,v*4),4,true));g.setAttribute('aux',new THREE.BufferAttribute(this.A.slice(0,v*4),4,true));g.setIndex(new THREE.BufferAttribute(v<65536?new Uint16Array(this.I.subarray(0,this.i)):this.I.slice(0,this.i),1));if(v){g.computeBoundingSphere();g.computeBoundingBox()}return g}
}
// spreads geometry over world cells so off-screen blocks are culled
export class Chunks{constructor(size,mk){this.s=size;this.mk=mk||(()=>new Geo());this.m=new Map()}at(x,z){const k=Math.floor(x/this.s)+','+Math.floor(z/this.s);let g=this.m.get(k);if(!g)this.m.set(k,g=this.mk());return g}}
