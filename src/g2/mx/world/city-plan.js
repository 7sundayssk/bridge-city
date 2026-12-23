// Map helpers: 1 m occupancy raster, nearest road, footprint fitting.
import {rng} from '../core/math.js';
export const R={x0:-1260,z0:-1530,w:2700,h:3200};
export function plan(park){
  const m=new Uint8Array(R.w*R.h);const at=(x,z)=>{x=Math.floor(x-R.x0);z=Math.floor(z-R.z0);return x<0||z<0||x>=R.w||z>=R.h?0:m[z*R.w+x]};
  const poly=(p,bit)=>{let z0=1e9,z1=-1e9;for(let i=1;i<p.length;i+=2){z0=Math.min(z0,p[i]);z1=Math.max(z1,p[i])}const n=p.length/2;for(let z=Math.floor(z0);z<=z1;z++){const xs=[];const zc=z+.5;for(let i=0,j=n-1;i<n;j=i++){const za=p[i*2+1],zb=p[j*2+1];if(za>zc!==zb>zc)xs.push(p[i*2]+(zc-za)/(zb-za)*(p[j*2]-p[i*2]))}xs.sort((a,b)=>a-b);for(let k=0;k+1<xs.length;k+=2)for(let x=Math.floor(xs[k]);x<=xs[k+1];x++){const i=(z-R.z0)*R.w+x-R.x0;if(x>=R.x0&&x<R.x0+R.w&&i>=0&&i<m.length)m[i]|=bit}}};
  const strip=(p,hw,bit)=>{for(let i=0;i+3<p.length;i+=2){const ax=p[i],az=p[i+1],bx=p[i+2],bz=p[i+3],l=Math.hypot(bx-ax,bz-az)||1,dx=(bx-ax)/l,dz=(bz-az)/l;for(let s=0;s<=l;s+=.7)for(let o=-hw;o<=hw;o+=.7){const x=Math.floor(ax+dx*s-dz*o-R.x0),z=Math.floor(az+dz*s+dx*o-R.z0);if(x>=0&&z>=0&&x<R.w&&z<R.h)m[z*R.w+x]|=bit}}};
  for(const b of park.bld)poly(b.p,1);for(const r of park.roads)strip(r.p,r.w/2,2);for(const r of park.paths)strip(r.p,r.w/2,4);
  // road segments in a 60 m hash
  const H=new Map(),K=(a,b)=>a*4096+b;park.roads.forEach((r,ri)=>{for(let i=0;i+3<r.p.length;i+=2){const L=Math.hypot(r.p[i+2]-r.p[i],r.p[i+3]-r.p[i+1]);const n=Math.max(1,Math.ceil(L/30));const seen=new Set();for(let k=0;k<=n;k++){const x=r.p[i]+(r.p[i+2]-r.p[i])*k/n,z=r.p[i+1]+(r.p[i+3]-r.p[i+1])*k/n;const q=K(Math.floor(x/60)+99,Math.floor(z/60)+99);if(!seen.has(q)){seen.add(q);(H.get(q)||H.set(q,[]).get(q)).push([ri,i])}}}});
  const near=(x,z,skip)=>{let best=null,bd=1e9;const a=Math.floor(x/60)+99,b=Math.floor(z/60)+99;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const[ri,k]of H.get(K(a+i,b+j))||[]){const r=park.roads[ri];if(skip&&skip(r))continue;const p=r.p,ax=p[k],az=p[k+1],dx=p[k+2]-ax,dz=p[k+3]-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1))),px=ax+dx*t,pz=az+dz*t,d=Math.hypot(x-px,z-pz);if(d<bd){bd=d;best={r,ri,x:px,z:pz,d}}}return best};
  return {at,near,m};
}
// rectilinear footprint -> frame + snapped polygon + roof rectangles
export function fit(p){let n=p.length/2;if(p[0]===p[n*2-2]&&p[1]===p[n*2-1])n--;let A=0;let pts=[];for(let i=0;i<n;i++)pts.push([p[i*2],p[i*2+1]]);for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n];A+=a[0]*b[1]-b[0]*a[1]}if(A<0)pts.reverse();A=Math.abs(A)/2;
  // dominant direction weighted by edge length (mod 90)
  let sx=0,sy=0;for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1]),t=Math.atan2(b[1]-a[1],b[0]-a[0])*4;sx+=Math.cos(t)*l;sy+=Math.sin(t)*l}const th=Math.atan2(sy,sx)/4,ex=Math.cos(th),ez=Math.sin(th);let ox=0,oz=0;for(const q of pts){ox+=q[0]/n;oz+=q[1]/n}
  let loc=pts.map(([x,z])=>[(x-ox)*ex+(z-oz)*ez,-(x-ox)*ez+(z-oz)*ex]);
  const snap=k=>{const v=loc.map(q=>q[k]).sort((a,b)=>a-b),c=[];for(const x of v){const g=c[c.length-1];if(g&&x-g[0]<.75){g[1]+=x;g[2]++}else c.push([x,x,1])}const cs=c.map(g=>g[1]/g[2]);for(const q of loc){let b=0;for(let i=1;i<cs.length;i++)if(Math.abs(cs[i]-q[k])<Math.abs(cs[b]-q[k]))b=i;q[k]=cs[b]}return cs};
  const X=snap(0),Y=snap(1);let q=loc.filter((a,i)=>{const b=loc[(i+1)%loc.length];return a[0]!==b[0]||a[1]!==b[1]});q=q.filter((b,i)=>{const a=q[(i+q.length-1)%q.length],c=q[(i+1)%q.length];return Math.abs((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]))>1e-6});
  { // square off chamfers and bays so every house gets real roofs
    const o=[];for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length];o.push(a);if(a[0]!==b[0]&&a[1]!==b[1]){const z=q[(i+q.length-1)%q.length];o.push(z[0]===a[0]?[a[0],b[1]]:[b[0],a[1]])}}q=o.filter((a,i)=>{const b=o[(i+1)%o.length];return a[0]!==b[0]||a[1]!==b[1]});for(let k=0;k<2;k++)q=q.filter((b,i)=>{const a=q[(i+q.length-1)%q.length],c=q[(i+1)%q.length];return Math.abs((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]))>1e-6})}
  let rect=q.length>=4;for(let i=0;i<q.length;i++){const a=q[i],b=q[(i+1)%q.length];if(a[0]!==b[0]&&a[1]!==b[1])rect=false}
  const inside=(x,y)=>{let c=false;for(let i=0,j=q.length-1;i<q.length;j=i++)if(q[i][1]>y!==q[j][1]>y&&x<(q[j][0]-q[i][0])*(y-q[i][1])/(q[j][1]-q[i][1])+q[i][0])c=!c;return c};
  const rects=[];if(rect){const nx=X.length-1,ny=Y.length-1,cell=[];for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)cell.push(inside((X[i]+X[i+1])/2,(Y[j]+Y[j+1])/2)?1:0);const left=cell.slice();for(let g=0;g<5;g++){let best=null,bs=0;for(let j0=0;j0<ny;j0++)for(let i0=0;i0<nx;i0++)if(cell[j0*nx+i0])for(let j1=j0;j1<ny;j1++)for(let i1=i0;i1<nx;i1++){let ok=1,nw=0,ar=0;for(let j=j0;j<=j1&&ok;j++)for(let i=i0;i<=i1;i++){if(!cell[j*nx+i]){ok=0;break}const a=(X[i+1]-X[i])*(Y[j+1]-Y[j]);ar+=a;if(left[j*nx+i])nw+=a}if(!ok)break;const s=nw+ar*.05;if(nw>3&&s>bs){bs=s;best=[i0,i1,j0,j1]}}if(!best)break;const[i0,i1,j0,j1]=best;for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)left[j*nx+i]=0;rects.push({a0:X[i0],a1:X[i1+1],b0:Y[j0],b1:Y[j1+1]})}
    const M=rects[0];if(M)for(const r of rects.slice(1)){const ca=(M.a0+M.a1)/2,cb=(M.b0+M.b1)/2;if(r.a1>M.a1+.3&&r.a0>=M.a0-.1)r.a0=Math.max(r.a0,ca);else if(r.a0<M.a0-.3&&r.a1<=M.a1+.1)r.a1=Math.min(r.a1,ca);if(r.b1>M.b1+.3&&r.b0>=M.b0-.1)r.b0=Math.max(r.b0,cb);else if(r.b0<M.b0-.3&&r.b1<=M.b1+.1)r.b1=Math.min(r.b1,cb)}}
  return {ox,oz,ex,ez,q,rects,rect:rect&&rects.length>0,area:A,X,Y,pts}}
export const seedOf=(x,z)=>rng(Math.round(x*7)*73856093^Math.round(z*7)*19349663);
