// Footprint -> walls you can build on. Shared by index.js, commercial.js, houses.js and signs.js.
//   F = frameOf(world,b): {b,i,ring,H (wall height),y0 (ground floor level),lo (lowest ground at the walls),area,cx,cz,obb,walls:[W...],front:W|null,seed}
//   W = one straight wall, seen from OUTSIDE: s runs LEFT -> RIGHT, 0..L. W.p(s,y,o) = world point, y absolute, o metres out of the wall. W.n outward normal, W.r = unit vector to the right.
//       W.dir 'N','NE',..  W.street name of the street it faces ('' = none)  W.sd metres from wall to the road edge  W.alley true when it faces a lane
//       W.party 0..1 how much of it touches a neighbour, W.ptop = height above y0 the neighbour covers over its whole length (0 = open): draw nothing below that
//       W.gap [s0,s1,h] = leave a hole (a walk-in shop is there)  W.garage true = the front garage wall of a newer house  W.idx ring edges merged into it
import {inRing,hash} from '../../core/data.js';
export const DIRS=['N','NE','E','SE','S','SW','W','NW'];
export const dirOf=(nx,nz)=>DIRS[Math.round(((Math.atan2(nx,-nz)*180/Math.PI+360)%360)/45)%8];
export const areaOf=r=>{let s=0;for(let i=0,j=r.length-1;i<r.length;j=i++)s+=r[j][0]*r[i][1]-r[i][0]*r[j][1];return s/2};
export function obbOf(r){let best=null;for(let i=0,j=r.length-1;i<r.length;j=i++){const dx=r[i][0]-r[j][0],dz=r[i][1]-r[j][1],l=Math.hypot(dx,dz);if(l<1)continue;const ax=dx/l,az=dz/l;let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const p of r){const u=p[0]*ax+p[1]*az,v=-p[0]*az+p[1]*ax;if(u<a)a=u;if(u>b)b=u;if(v<c)c=v;if(v>d)d=v}const A=(b-a)*(d-c);if(!best||A<best.A-.01)best={A,ax,az,a,b,c,d}}if(!best)return null;const o=best;let w=o.b-o.a,dd=o.d-o.c,u=(o.a+o.b)/2,v=(o.c+o.d)/2,ax=o.ax,az=o.az;const cx=u*ax-v*az,cz=u*az+v*ax;if(dd>w){[w,dd]=[dd,w];[ax,az]=[-az,ax]}return{cx,cz,w,d:dd,ax,az,A:o.A}}
class Wall{
  constructor(a,c){ // ring runs a -> c with the outside on its left; seen from outside that is right to left
    const dx=c[0]-a[0],dz=c[1]-a[1],L=Math.hypot(dx,dz);this.L=L;this.ox=c[0];this.oz=c[1];this.rx=-dx/L;this.rz=-dz/L;this.nx=dz/L;this.nz=-dx/L;this.n=[this.nx,0,this.nz];this.r=[this.rx,0,this.rz];this.dir=dirOf(this.nx,this.nz);this.street='';this.sd=99;this.alley=false;this.party=0;this.ptop=0;this.gap=null;this.garage=false;this.idx=[]}
  p(s,y,o=0){return[this.ox+this.rx*s+this.nx*o,y,this.oz+this.rz*s+this.nz*o]}
  x(s,o=0){return this.ox+this.rx*s+this.nx*o}
  z(s,o=0){return this.oz+this.rz*s+this.nz*o}
}
export function wallsOf(ring,merge=true){ // straight runs, small jogs kept, collinear pieces joined
  const n=ring.length,A=[];for(let i=0;i<n;i++){const a=ring[i],c=ring[(i+1)%n];if(Math.hypot(c[0]-a[0],c[1]-a[1])<.05)continue;A.push({a,c,idx:[i]})}
  if(merge&&A.length>3){let k=0;while(k<A.length&&A.length>3){const p=A[k],q=A[(k+1)%A.length],ux=p.c[0]-p.a[0],uz=p.c[1]-p.a[1],vx=q.c[0]-q.a[0],vz=q.c[1]-q.a[1],lu=Math.hypot(ux,uz),lv=Math.hypot(vx,vz);if(Math.hypot(p.c[0]-q.a[0],p.c[1]-q.a[1])<.06&&Math.abs(ux*vz-uz*vx)/(lu*lv)<.03&&ux*vx+uz*vz>0){p.c=q.c;p.idx=p.idx.concat(q.idx);A.splice((k+1)%A.length,1);if((k+1)>A.length)k--}else k++}}
  return A.map(e=>{const w=new Wall(e.a,e.c);w.idx=e.idx;return w})}
const _s=[];
export function frameOf(world,b,deep=true){
  let ring=b.ring;if(areaOf(ring)<0)ring=[...ring].reverse();const F={b,i:b.i,ring,H:b.h,y0:b.y0,lo:b.lo,area:Math.abs(areaOf(ring)),cx:(b.box[0]+b.box[1])/2,cz:(b.box[2]+b.box[3])/2,obb:obbOf(ring),walls:wallsOf(ring),front:null,seed:hash(b.i*7+3)};
  const flip=ring!==b.ring;for(const w of F.walls){if(!flip){if(w.idx.includes(b.front))F.front=w;if(b.gf!==undefined&&w.idx.includes(b.gf))w.garage=true;if(b.gap&&w.idx.includes(b.gap[0])){const[i,g0,g1,gh]=b.gap;let off=0;for(const k of[...w.idx].reverse()){const a=ring[k],c=ring[(k+1)%ring.length],l=Math.hypot(c[0]-a[0],c[1]-a[1]);if(k===i){w.gap=[off+l-g1,off+l-g0,gh];break}off+=l}}}}
  if(!F.front)F.front=F.walls.reduce((m,w)=>!m||w.L>m.L?w:m,null);
  if(!deep)return F;
  const segs=world.rgrid.box(b.box[0]-34,b.box[1]+34,b.box[2]-34,b.box[3]+34,(_s.length=0,_s)).map(i=>world.rseg[i]);const nb=world.bgrid.box(b.box[0]-1,b.box[1]+1,b.box[2]-1,b.box[3]+1).map(i=>world.d.bld[i]).filter(q=>q!==b&&!q.skip&&!q.nosolid);
  for(const w of F.walls){const mx=w.x(w.L/2,6),mz=w.z(w.L/2,6);let bd=26,al=14;for(const s of segs){const named=s.kind==='road'&&s.ref.cls;if(!named&&s.kind!=='lane'&&s.kind!=='road')continue;const d=world.segDist(s,mx,mz)-s.half;if(named){if(d<bd){bd=d;w.street=s.ref.name||' ';w.sd=d+6}}else if(d<al){al=d;w.alley=true}}if(w.street&&w.sd<22)w.alley=false;
    if(nb.length&&w.L>.5){const n=Math.max(2,Math.min(12,Math.ceil(w.L/2.5)));let hit=0,top=1e9;for(let k=0;k<n;k++){const s=w.L*(k+.5)/n,x=w.x(s,.45),z=w.z(s,.45);let t=0;for(const q of nb)if(x>q.box[0]&&x<q.box[1]&&z>q.box[2]&&z<q.box[3]&&inRing(x,z,q.ring))t=Math.max(t,q.y0+q.h-b.y0);if(t>1){hit++}top=Math.min(top,t)}w.party=hit/n;w.ptop=Math.max(0,Math.min(top,b.h))}}
  return F}
// which wall a spec face belongs to: exact compass match first, then the one next to it; longest first
export function wallsFor(F,face){const k=DIRS.indexOf(face.dir);const key=s=>(s||'').toLowerCase().replace(/[^a-z0-9]/g,'').replace(/(street|avenue|st|ave|boulevard|blvd|crescent|drive)/g,'');let l=F.walls.filter(w=>w.dir===face.dir&&w.L>1.5);if(!l.length||Math.max(...l.map(w=>w.L))<4){const m=F.walls.filter(w=>{const d=Math.abs(DIRS.indexOf(w.dir)-k);return(d===1||d===7)&&w.L>3});if(m.length)l=l.concat(m)}
  if(face.street){const m=l.filter(w=>w.street&&key(w.street)===key(face.street));if(m.length)l=m.concat(l.filter(w=>!m.includes(w)&&w.party<.5&&w.L>2))}return l.sort((a,b)=>(b.party<.5)-(a.party<.5)||b.L-a.L)}
