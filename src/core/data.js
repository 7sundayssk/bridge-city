// City data loader: inlined base64 gzip (built page) or fetch (dev).
export function undelta(a){const n=a.length>>1,o=new Array(n);let x=0,z=0;for(let i=0;i<n;i++){x+=a[2*i];z+=a[2*i+1];o[i]=[x/10,z/10]}return o}
const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u}
export async function loadCity(){
  const el=document.getElementById('city-data');
  let raw;
  if(el&&el.textContent.trim().length>100){raw=b64(el.textContent.trim())}
  else raw=new Uint8Array(await(await fetch('../data/city.bin.gz')).arrayBuffer());
  const st=new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'));
  return decodeFile(new Uint8Array(await new Response(st).arrayBuffer()));
}
export function decodeFile(u){ // [u32 json length][json][heights: low bytes, then high bytes; 4 cm steps, zigzag, planar predictor]
  const n=new DataView(u.buffer,u.byteOffset).getUint32(0,true),d=JSON.parse(new TextDecoder().decode(u.subarray(4,4+n)));const nx=d.nx,N=nx*d.nz,a=4+n,q=new Int32Array(N),H=new Float32Array(N);
  for(let i=0;i<N;i++){const z=u[a+i]|u[a+N+i]<<8,v=z&1?-(z+1>>1):z>>1;const x=i%nx;q[i]=v+(i<nx?(x?q[i-1]:0):x?q[i-1]+q[i-nx]-q[i-nx-1]:q[i-nx]);H[i]=q[i]/25}
  return decode(d,H)}
export function decode(d,H){
  d.H=H;d.places=(d.places||[]).map(p=>[p[0],undelta(p[1])]);d.ponds=(d.ponds||[]).map(p=>({ring:undelta(p[0]),y:p[1]}));
  d.river=d.river.map(undelta);
  d.edges=d.edges.map(e=>({a:e[0],b:e[1],pts:undelta(e[2]),ys:e[3]||null,half:e[4],lanes:e[5],oneway:e[6],name:e[7],cls:e[8],speed:e[9]}));
  d.svc=d.svc.map(s=>({pts:undelta(s[0]),half:s[1],alley:s[2]}));
  d.paths=d.paths.map(s=>({pts:undelta(s[0]),half:s[1],k:s[2]}));
  d.cross=d.cross.map(s=>({pts:undelta(s[0]),zebra:s[1]}));
  d.rails=d.rails.map(undelta);
  d.raildeck=d.raildeck.map(r=>({pts:undelta(r[0]),ys:r[1]}));
  d.bld=d.bld.map((b,i)=>({i,ring:undelta(b[0]),h:b[1],k:b[2],id:b[3],name:b[4],er:b[5]||0}));for(const b of d.bld)if(b.id==='w1375911378'||b.id==='w1456298818'||b.id==='w544575637'){b.skip=true;b.nosolid=true;b.k=9;b.er=0}
  d.land=d.land.map(l=>({k:l[0],ring:undelta(l[1]),sport:l[2]}));
  const pr=a=>{const o=[];for(let i=0;i<a.length;i+=2)o.push([a[i]/10,a[i+1]/10]);return o};
  d.trees=pr(d.trees);d.lamps=pr(d.lamps);d.bus=pr(d.bus);
  d.poi=d.poi.map(p=>({name:p[0],kind:p[1],x:p[2],z:p[3]}));
  d.we=d.we.map(e=>({a:e[0],b:e[1],pts:undelta(e[2]),crossing:!!e[3]}));
  return d;
}
export function hash(i){let x=(i|0)*374761393+668265263;x=(x^(x>>>13))*1274126177;return((x^(x>>>16))>>>0)/4294967296}
export function mulberry(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export function inRing(x,z,r){let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
export function ringBox(r){let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const p of r){if(p[0]<a)a=p[0];if(p[0]>b)b=p[0];if(p[1]<c)c=p[1];if(p[1]>d)d=p[1]}return[a,b,c,d]}
export function ringArea(r){let s=0;for(let i=0,j=r.length-1;i<r.length;j=i++)s+=r[j][0]*r[i][1]-r[i][0]*r[j][1];return Math.abs(s/2)}
export class Grid{ // uniform hash of item indexes
  constructor(cs){this.cs=cs;this.m=new Map()}
  add(i,x0,x1,z0,z1){const c=this.cs;for(let a=Math.floor(x0/c);a<=Math.floor(x1/c);a++)for(let b=Math.floor(z0/c);b<=Math.floor(z1/c);b++){const k=(a+5000)*10000+b+5000;let l=this.m.get(k);if(!l)this.m.set(k,l=[]);l.push(i)}}
  at(x,z){return this.m.get((Math.floor(x/this.cs)+5000)*10000+Math.floor(z/this.cs)+5000)||E0}
  box(x0,x1,z0,z1,out=[]){const c=this.cs;const s=new Set();for(let a=Math.floor(x0/c);a<=Math.floor(x1/c);a++)for(let b=Math.floor(z0/c);b<=Math.floor(z1/c);b++){const l=this.m.get((a+5000)*10000+b+5000);if(l)for(const i of l)s.add(i)}for(const i of s)out.push(i);return out}
}
const E0=[];
