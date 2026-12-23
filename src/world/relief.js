import {hash,ringBox} from '../core/data.js';
import {CORE} from './world.js';
// Beckett's bumps and ridges. The survey grid is 8 m, too coarse for a bump you can feel, so it is split to 4 m first
// (same triangles, same surface) and the relief is added to that one grid. The drawn ground and World.terrain() both read it.
export const HILL={x:6830,z:-2014,top:5.9}; // the sledding hill in Wallace Park: run up from the south, slide or jump north
// Natural kickers for a bike: run up the long side along the compass heading (degrees), leave off the sharp end. [x, z, heading, height]
export const JUMPS=[[6830,-1936,345,2.6],[820,-616,285,3],[688,-312,285,3],[764,-202,210,2.6],[1220,-282,195,2.8],[974,-1162,165,3],[1708,-1224,270,3.4],[2784,-340,0,3.4],[5528,-2668,90,3.4],[-1000,1060,255,3]]
  .map(([x,z,a,top])=>({x,z,top,heading:a*Math.PI/180,s:Math.sin(a*Math.PI/180),c:Math.cos(a*Math.PI/180)}));
const FLAT=[[6884,7066,-2162,-1888]]; // school site: rink, playgrounds, spray pad, courts, parking (x0,x1,z0,z1)
const KEEP=[[186,610,30],[774,-474,30],[746,-456,26],[721,-444,30],[879,-538,34]]; // bandshell, wheel, carousel, park train, gallery (x,z,r)
const {min,max,abs,hypot,floor,ceil}=Math;
const sm=(a,b,v)=>{v=(v-a)/(b-a);v=v<0?0:v>1?1:v;return v*v*(3-2*v)};
const G=new Float32Array(512);for(let i=0;i<256;i++){const a=hash(i*7+3)*6.28318;G[i*2]=Math.cos(a);G[i*2+1]=Math.sin(a)}
const P=new Uint8Array(65536);for(let i=0;i<65536;i++)P[i]=hash(i+911)*256;
const dot=(i,j,x,z)=>{const k=P[(i&255)<<8|j&255]*2;return G[k]*x+G[k+1]*z};
function noise(x,z){const i=floor(x),j=floor(z),f=x-i,g=z-j,u=f*f*(3-2*f),v=g*g*(3-2*g);const a=dot(i,j,f,g),b=dot(i+1,j,f-1,g),c=dot(i,j+1,f,g-1),d=dot(i+1,j+1,f-1,g-1);return(a+(b-a)*u+(c-a+(a-b-c+d)*u)*v)*1.5} // about -1..1
function split(d){
  const n=d.nx,m=d.nz,H=d.H,N=2*n-1,M=2*m-1,O=new Float32Array(N*M);
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){const k=j*n+i,o=2*j*N+2*i,a=H[k],r=i<n-1,b=j<m-1;O[o]=a;if(r)O[o+1]=(a+H[k+1])/2;if(b)O[o+N]=(a+H[k+n])/2;if(r&&b)O[o+N+1]=(a+H[k+n+1])/2}
  d.H=O;d.nx=N;d.nz=M;d.cs/=2}
// height of the sledding hill at a point, before it is trimmed near paths
function hill(x,z){const s=HILL.z-z,u=abs(x-HILL.x);if(s<-28||s>22||u>25)return 0; // s runs north
  const back=(s+28)/26,p=s<-2?5.3*(back<.2?back*back*2.5:back-.1)/.9:s<4?5.3+(HILL.top-5.3)*(s+2)/6:HILL.top*(1-sm(3,20,s));
  return p*(1-sm(8,25,u))}
const kicker=(J,f,u)=>f<-24||f>10?0:J.top*(f<-2?.88*(f+24)/22*sm(-26,-17,f):f<2?.88+.12*(f+2)/4:1-sm(1.5,10,f))*(1-sm(6,15,u));
// Long crests that run for a hundred metres and more, sharp on top, with a dip between each pair.
function ridges(x,z){const u=x*.906+z*.423,v=z*.906-x*.423,w=noise(u/150+3,v/150)*26,n=abs(noise(u/165+40,(v+w)/54)),r=max(0,1-n/.38);return 4.9*r**1.25*(.8+.35*noise(x/120,z/120+60))-1.15}
export function sculpt(d){
  split(d);const{nx,nz,cs,H}=d,x0=d.b[0],z0=d.b[2],D=new Float32Array(nx*nz).fill(99),A=new Float32Array(nx*nz).fill(.34);
  const I=v=>max(0,min(nx-1,v)),J=v=>max(0,min(nz-1,v)),R=9;
  // metres to the nearest thing that must stay level
  const seg=(ax,az,bx,bz,h)=>{const r=R+h,dx=bx-ax,dz=bz-az,L=dx*dx+dz*dz||1e-6,i1=I(floor((max(ax,bx)+r-x0)/cs)),j1=J(floor((max(az,bz)+r-z0)/cs));
    for(let j=J(ceil((min(az,bz)-r-z0)/cs));j<=j1;j++)for(let i=I(ceil((min(ax,bx)-r-x0)/cs));i<=i1;i++){let x=x0+i*cs-ax,z=z0+j*cs-az,t=(x*dx+z*dz)/L;t=t<0?0:t>1?1:t;x-=dx*t;z-=dz*t;const q=Math.sqrt(x*x+z*z)-h,k=j*nx+i;if(q<D[k])D[k]=q}};
  const line=(p,h)=>{for(let i=1;i<p.length;i++)seg(p[i-1][0],p[i-1][1],p[i][0],p[i][1],h)};
  const inside=(r,f)=>{const b=ringBox(r),j1=J(floor((b[3]-z0)/cs)),X=[];for(let j=J(ceil((b[2]-z0)/cs));j<=j1;j++){const z=z0+j*cs;X.length=0;
    for(let k=0,l=r.length-1;k<r.length;l=k++){const a=r[k],c=r[l];if((a[1]>z)!==(c[1]>z))X.push((c[0]-a[0])*(z-a[1])/(c[1]-a[1])+a[0])}X.sort((a,c)=>a-c);
    for(let q=1;q<X.length;q+=2){const i1=I(floor((X[q]-x0)/cs));for(let i=I(ceil((X[q-1]-x0)/cs));i<=i1;i++)f(j*nx+i)}}};
  const area=(r,h=0)=>{line(r,h);line([r[r.length-1],r[0]],h);inside(r,k=>{D[k]=0})};
  for(const e of d.edges)line(e.pts,e.half+(e.ys?6:1));for(const s of d.svc)line(s.pts,s.half+.5);for(const s of d.paths)line(s.pts,s.half+.3);for(const s of d.we)line(s.pts,1);for(const r of d.rails)line(r,4);for(const r of d.raildeck)line(r.pts,8);
  for(const b of d.bld)area(b.ring,1);for(const p of d.ponds)area(p.ring,2);
  for(const l of d.land)if([2,3,4,5,6,8,9].includes(l.k))area(l.ring,1);else if(l.k===1||l.k===7||l.k===10)inside(l.ring,k=>{A[k]=1});
  for(const[a,b,c,e]of FLAT)area([[a,c],[b,c],[b,e],[a,e]]);area(CORE);for(const[x,z,r]of KEEP)seg(x,z,x+.1,z,r);
  for(let k=0;k<H.length;k++)if(H[k]<.4)D[k]=0;
  const g=cs*1.4142;for(let j=1;j<nz;j++)for(let i=1;i<nx-1;i++){const k=j*nx+i;let v=D[k],q;if((q=D[k-1]+cs)<v)v=q;if((q=D[k-nx]+cs)<v)v=q;if((q=D[k-nx-1]+g)<v)v=q;if((q=D[k-nx+1]+g)<v)v=q;D[k]=v}
  for(let j=nz-2;j>=0;j--)for(let i=nx-2;i>0;i--){const k=j*nx+i;let v=D[k],q;if((q=D[k+1]+cs)<v)v=q;if((q=D[k+nx]+cs)<v)v=q;if((q=D[k+nx+1]+g)<v)v=q;if((q=D[k+nx-1]+g)<v)v=q;D[k]=v}
  // metres from the river, for the stepped bank
  const V=new Float32Array(nx*nz).fill(999);for(let k=0;k<H.length;k++)if(H[k]<.4)V[k]=0;const near=(a,b)=>{if(V[b]+cs<V[a])V[a]=V[b]+cs};
  for(let j=1;j<nz;j++)for(let i=1;i<nx;i++){const k=j*nx+i;near(k,k-1);near(k,k-nx)}for(let j=nz-2;j>=0;j--)for(let i=nx-2;i>=0;i--){const k=j*nx+i;near(k,k+1);near(k,k+nx)}
  const B=H.slice(); // ground before relief
  // full relief in parks, riverbank and open land, a hint of it on lawns; no step where one meets the other
  for(let k=0;k<A.length;k++)if(D[k]>24)A[k]=max(A[k],.34+.66*sm(24,60,D[k]));
  const row=new Float32Array(max(nx,nz)),W=3,blur=(n,m,a,b)=>{for(let j=0;j<m;j++){let s=0;const o=j*b;for(let i=0;i<n;i++)row[i]=A[o+i*a];for(let i=-W;i<=W;i++)s+=row[max(0,i)];for(let i=0;i<n;i++){A[o+i*a]=s/(2*W+1);s+=row[min(n-1,i+W+1)]-row[max(0,i-W)]}}};
  blur(nx,nz,1,nx);blur(nz,nx,nx,1);
  const M=new Uint8Array(nx*nz);
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*nx+i,q=D[k];if(q<6)continue;const x=x0+i*cs,z=z0+j*cs;let m=A[k]*sm(6,15,q)*sm(8,50,min(i,j,nx-1-i,nz-1-j)*cs)*sm(.4,3,H[k]),e=0;
    const dh=hypot(x-HILL.x,z-HILL.z+4);if(dh<62){e=hill(x,z)*sm(5.8,8.5,q);m*=sm(32,62,dh)} // a clean run-up and run-out
    for(const J of JUMPS){const a=x-J.x,b=z-J.z;if(abs(a)>60||abs(b)>60)continue;const f=a*J.s-b*J.c,u=abs(a*J.c+b*J.s);e+=kicker(J,f,u)*sm(5.8,9,q);m*=sm(14,34,hypot(max(0,abs(f)-24),u))}
    if(V[k]<190&&i>2&&j>2&&i<nx-3&&j<nz-3){ // benches and risers, 4.5 m apiece, along the river; never steeper than about 35 degrees
      const t=B[k]/4.5,f=t-floor(t),sl=hypot(B[k+2]-B[k-2],B[k+2*nx]-B[k-2*nx])/(4*cs);e+=4.5*(sm(.3,.7,f)-f)*sm(5.8,10,q)*(1-sm(130,190,V[k]))*max(0,min(1,(.7/(sl+.001)-1)/2.75));m*=1-.45*sm(.12,.25,sl)}
    if(m>.01)e+=m*(ridges(x,z)+1.1*noise(x/92,z/92)+.8*noise(x/41+5,z/41)+.6*noise(x/18,z/18+7))
    H[k]+=e;M[k]=1}
  // crest (+) or hollow (-), so the paint can dry out the tops and green up the dips
  const C=d.crest=new Int8Array(nx*nz),q=4;for(let j=q;j<nz-q;j++)for(let i=q;i<nx-q;i++){const k=j*nx+i;if(M[k])C[k]=max(-127,min(127,(H[k]*4-H[k-q]-H[k+q]-H[k-q*nx]-H[k+q*nx])*42*sm(6,14,D[k])))}
}
