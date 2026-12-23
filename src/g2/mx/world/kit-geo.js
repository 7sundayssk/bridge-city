// Fast merged-mesh writer. One Geo = one draw call. Every primitive is written in the current frame (o, yaw).
import * as THREE from 'three/webgpu';
export const rng=(s=1)=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const lin=new Map();
export const col=h=>{if(Array.isArray(h))return h;let c=lin.get(h);if(!c){const k=new THREE.Color(h);c=[k.r,k.g,k.b];lin.set(h,c)}return c};
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],nrm=a=>{const l=Math.hypot(...a)||1;return[a[0]/l,a[1]/l,a[2]/l]};
export const lerp=(a,b,t)=>a+(b-a)*t;
export {sub,cross,nrm,dot};
export class Geo{
 constructor(){this.p=[];this.n=[];this.c=[];this.m=[];this.u=[];this.i=[];this.v=0;this.color=[1,1,1];this.mat=[0,.6,0,0];this.at(0,0,0,0)}
 at(x,y,z,yaw=0){this.ox=x;this.oy=y;this.oz=z;this.cy=Math.cos(yaw);this.sy=Math.sin(yaw);this.yaw=yaw;return this}
 // hex colour, metalness, roughness, pattern id, emissive strength
 set(c,metal=0,rough=.6,pat=0,emi=0){this.color=col(c);this.mat=[metal,rough,pat,emi];return this}
 // siblings take the small stuff so it can be hidden or stop casting with distance
 like(g){this.ox=g.ox;this.oy=g.oy;this.oz=g.oz;this.cy=g.cy;this.sy=g.sy;this.yaw=g.yaw;this.color=g.color;this.mat=g.mat;return this}
 vert(p,n,u=0,w=0){const{cy,sy}=this;this.p.push(this.ox+p[0]*cy+p[2]*sy,this.oy+p[1],this.oz-p[0]*sy+p[2]*cy);this.n.push(n[0]*cy+n[2]*sy,n[1],-n[0]*sy+n[2]*cy);this.c.push(...this.color);this.m.push(...this.mat);this.u.push(u,w);return this.v++}
 tri(a,b,c){this.i.push(a,b,c)}
 quad(a,b,c,d,uv=null){ // ccw seen from outside
  const n=nrm(cross(sub(b,a),sub(d,a)));const L=Math.hypot(...sub(b,a)),H=Math.hypot(...sub(d,a));const q=uv||[0,0,L,H];
  const i=this.vert(a,n,q[0],q[1]);this.vert(b,n,q[2],q[1]);this.vert(c,n,q[2],q[3]);this.vert(d,n,q[0],q[3]);this.i.push(i,i+1,i+2,i,i+2,i+3)}
 tube(a,b,r=.024,k=6,r2=r,caps=false){const R0=Math.max(r,r2);if(this.fine&&R0<.0115)return this.fine.like(this).tube(a,b,r,k,r2,caps);if(this.thin&&R0<.036)return this.thin.like(this).tube(a,b,r,Math.min(k,5),r2,caps);const d=nrm(sub(b,a)),L=Math.hypot(...sub(b,a));const up=Math.abs(d[1])>.9?[1,0,0]:[0,1,0];const s=nrm(cross(up,d)),t=cross(d,s);const o=this.v;
  for(let j=0;j<=k;j++){const A=j/k*Math.PI*2,c=Math.cos(A),e=Math.sin(A),n=[s[0]*c+t[0]*e,s[1]*c+t[1]*e,s[2]*c+t[2]*e];this.vert([a[0]+n[0]*r,a[1]+n[1]*r,a[2]+n[2]*r],n,A*r,0);this.vert([b[0]+n[0]*r2,b[1]+n[1]*r2,b[2]+n[2]*r2],n,A*r,L)}
  for(let j=0;j<k;j++){const q=o+j*2;this.i.push(q,q+2,q+1,q+1,q+2,q+3)}
  if(caps)for(const[e,dir,R]of[[a,-1,r],[b,1,r2]]){const n=[d[0]*dir,d[1]*dir,d[2]*dir],q=this.vert(e,n);for(let j=0;j<=k;j++){const A=j/k*Math.PI*2*dir,c=Math.cos(A)*R,f=Math.sin(A)*R;this.vert([e[0]+s[0]*c+t[0]*f,e[1]+s[1]*c+t[1]*f,e[2]+s[2]*c+t[2]*f],n);if(j)this.i.push(q,q+j,q+j+1)}}}
 // chamfered box, centre c, size s, optional tilt about local x (rx) and local yaw (ry)
 box(c,s,b=.012,rx=0,ry=0){if(this.fine&&Math.max(...s)<.42)return this.fine.like(this).box(c,s,b,rx,ry);const h=[s[0]/2,s[1]/2,s[2]/2];b=b<=.009?0:Math.min(b,h[0]*.8,h[1]*.8,h[2]*.8);const cx=Math.cos(rx),sx=Math.sin(rx),ca=Math.cos(ry),sa=Math.sin(ry);
  const R=v=>{const y=v[1]*cx-v[2]*sx,z=v[1]*sx+v[2]*cx,x=v[0];return[x*ca+z*sa,y,-x*sa+z*ca]};const T=v=>{const q=R(v);return[c[0]+q[0],c[1]+q[1],c[2]+q[2]]};
  const F=[];for(let ax=0;ax<3;ax++)for(const sg of[1,-1]){const a1=(ax+1)%3,a2=(ax+2)%3;const P=(u,v)=>{const q=[0,0,0];q[ax]=sg*h[ax];q[a1]=u*(h[a1]-b);q[a2]=v*(h[a2]-b);return q};const n=[0,0,0];n[ax]=sg;const N=R(n);const o=this.v;for(const[u,v]of sg>0?[[-1,-1],[1,-1],[1,1],[-1,1]]:[[-1,1],[1,1],[1,-1],[-1,-1]]){const long=s[a1]>=s[a2];const U=(u+1)*h[a1],V=(v+1)*h[a2];this.vert(T(P(u,v)),N,long?V:U,long?U:V)}this.i.push(o,o+1,o+2,o,o+2,o+3)}
  if(b<=0)return;const E=(p,q,r2,s2)=>{const o=this.v;const n=nrm(cross(sub(q,p),sub(s2,p)));const m=nrm([(p[0]+r2[0])/2,(p[1]+r2[1])/2,(p[2]+r2[2])/2]);const fl=dot(n,m)<0;const N=R(fl?[-n[0],-n[1],-n[2]]:n);for(const v of[p,q,r2,s2])this.vert(T(v),N);fl?this.i.push(o,o+2,o+1,o,o+3,o+2):this.i.push(o,o+1,o+2,o,o+2,o+3)};
  for(let ax=0;ax<3;ax++){const a1=(ax+1)%3,a2=(ax+2)%3;for(const i of[1,-1])for(const j of[1,-1]){const P=(t,k)=>{const q=[0,0,0];q[ax]=t*(h[ax]-b);q[a1]=i*(h[a1]-(k?b:0));q[a2]=j*(h[a2]-(k?0:b));return q};E(P(-1,0),P(1,0),P(1,1),P(-1,1))}}}
 // plain 5/6 sided box, cheap
 bar(c,s,ry=0){const[hx,hy,hz]=[s[0]/2,s[1]/2,s[2]/2],ca=Math.cos(ry),sa=Math.sin(ry),P=(x,y,z)=>[c[0]+x*hx*ca+z*hz*sa,c[1]+y*hy,c[2]-x*hx*sa+z*hz*ca];
  this.quad(P(-1,-1,1),P(1,-1,1),P(1,1,1),P(-1,1,1));this.quad(P(1,-1,-1),P(-1,-1,-1),P(-1,1,-1),P(1,1,-1));this.quad(P(1,-1,1),P(1,-1,-1),P(1,1,-1),P(1,1,1));this.quad(P(-1,-1,-1),P(-1,-1,1),P(-1,1,1),P(-1,1,-1));this.quad(P(-1,1,1),P(1,1,1),P(1,1,-1),P(-1,1,-1));this.quad(P(-1,-1,-1),P(1,-1,-1),P(1,-1,1),P(-1,-1,1))}
 // smooth grid from f(i/nu, j/nv)->[x,y,z]; normals by central difference
 grid(nu,nv,f,uvf=null,flip=false){const o=this.v,e=1e-3;for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const s=i/nu,t=j/nv,p=f(s,t),a=f(Math.min(1,s+e),t),b=f(Math.max(0,s-e),t),c=f(s,Math.min(1,t+e)),d=f(s,Math.max(0,t-e));let n=cross(sub(a,b),sub(c,d));if(Math.hypot(...n)<1e-14)n=[0,1,0];n=nrm(n);if(flip)n=[-n[0],-n[1],-n[2]];const u=uvf?uvf(s,t):[s,t];this.vert(p,n,u[0],u[1])}
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=o+j*(nu+1)+i,b=a+1,c=a+nu+1,d=c+1;flip?this.i.push(a,c,b,b,c,d):this.i.push(a,b,c,b,d,c)}}
 // surface of revolution round y: prof [[r,y],...] bottom to top
 lathe(c,prof,k=12){for(let j=0;j<prof.length-1;j++){const[r0,y0]=prof[j],[r1,y1]=prof[j+1],o=this.v,ny=r0-r1,nl=y1-y0,l=Math.hypot(ny,nl)||1;for(let i=0;i<=k;i++){const A=i/k*Math.PI*2,x=Math.sin(A),z=Math.cos(A),n=[x*nl/l,ny/l,z*nl/l];this.vert([c[0]+x*r0,c[1]+y0,c[2]+z*r0],n,A*r0,y0);this.vert([c[0]+x*r1,c[1]+y1,c[2]+z*r1],n,A*r0,y1)}for(let i=0;i<k;i++){const q=o+i*2;this.i.push(q,q+2,q+1,q+1,q+2,q+3)}}}
 // aluminium box truss from a to b
 truss(a,b,w=.3,step=.45,r=.024){const d=nrm(sub(b,a)),L=Math.hypot(...sub(b,a)),up=Math.abs(d[1])>.9?[0,0,1]:[0,1,0],s=nrm(cross(up,d)),t=cross(d,s),h=w/2;const P=(k,i,j)=>[a[0]+d[0]*k+s[0]*i*h+t[0]*j*h,a[1]+d[1]*k+s[1]*i*h+t[1]*j*h,a[2]+d[2]*k+s[2]*i*h+t[2]*j*h];const C=[[-1,-1],[1,-1],[1,1],[-1,1]];
  for(const[i,j]of C)this.tube(P(0,i,j),P(L,i,j),r,6);const n=Math.max(1,Math.round(L/step)),q=L/n;for(let k=0;k<n;k++)for(let f=0;f<4;f++){const A=C[f],B=C[(f+1)%4],z=(k+f)&1;this.tube(P(k*q,...(z?A:B)),P((k+1)*q,...(z?B:A)),r*.5,4)}
  for(const e of[0,L])for(let f=0;f<4;f++)this.tube(P(e,...C[f]),P(e,...C[(f+1)%4]),r*.7,4)}
 build(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));g.setAttribute('aCol',new THREE.Float32BufferAttribute(this.c,3));g.setAttribute('aMat',new THREE.Float32BufferAttribute(this.m,4));g.setIndex(this.v>65535?new THREE.Uint32BufferAttribute(this.i,1):new THREE.Uint16BufferAttribute(this.i,1));g.computeBoundingSphere();return g}
}
