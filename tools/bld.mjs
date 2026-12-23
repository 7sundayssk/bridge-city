// node tools/bld.mjs x0 x1 z0 z1 | id <wid> | ll <lat> <lon> [r]   : real footprints with street-facing walls. x east, z south, metres.
import {gunzipSync} from 'zlib';import {readFileSync} from 'fs';import {decodeFile,ringArea} from '../src/core/data.js';
const d=decodeFile(new Uint8Array(gunzipSync(readFileSync(new URL('../data/city.bin.gz',import.meta.url)))));
const K=Math.cos(52.13*Math.PI/180)*111320,ll=(x,z)=>[(52.13-z/111320).toFixed(6),(-106.662+x/K).toFixed(6)];let a=process.argv.slice(2);let pick;
if(a[0]==='id')pick=b=>a.slice(1).includes(b.id);else{let q;if(a[0]==='ll'){const x=(+a[2]+106.662)*K,z=-(+a[1]-52.13)*111320,r=+(a[3]||40);q=[x-r,x+r,z-r,z+r];console.log('at x,z',x.toFixed(1),z.toFixed(1))}else q=a.map(Number);pick=b=>{let x=0,z=0;for(const p of b.ring){x+=p[0];z+=p[1]}x/=b.ring.length;z/=b.ring.length;return x>q[0]&&x<q[1]&&z>q[2]&&z<q[3]}}
const near=(x,z)=>{let B=[1e9,''];for(const e of d.edges)for(let i=1;i<e.pts.length;i++){const[p,q]=[e.pts[i-1],e.pts[i]],dx=q[0]-p[0],dz=q[1]-p[1],t=Math.max(0,Math.min(1,((x-p[0])*dx+(z-p[1])*dz)/(dx*dx+dz*dz||1))),D=Math.hypot(x-p[0]-dx*t,z-p[1]-dz*t);if(D<B[0])B=[D,e.name]}return B};
const dir=(nx,nz)=>['N','NE','E','SE','S','SW','W','NW'][Math.round(((Math.atan2(nx,-nz)*180/Math.PI+360)%360)/45)%8];
let n=0;for(const b of d.bld){if(!pick(b))continue;n++;const r=b.ring;let s=0;for(let i=0,j=r.length-1;i<r.length;j=i++)s+=r[j][0]*r[i][1]-r[i][0]*r[j][1];const sg=s>0?1:-1;let x=0,z=0;for(const p of r){x+=p[0];z+=p[1]}x/=r.length;z/=r.length;
const w=[];for(let i=0,j=r.length-1;i<r.length;j=i++){const A=r[j],B=r[i],dx=B[0]-A[0],dz=B[1]-A[1],L=Math.hypot(dx,dz);if(L<3)continue;const nx=dz/L*sg,nz=-dx/L*sg,mx=(A[0]+B[0])/2,mz=(A[1]+B[1])/2,[D,nm]=near(mx+nx*8,mz+nz*8);w.push(`${dir(nx,nz)} ${L.toFixed(1)}m${D<26&&nm?' faces '+nm+' '+D.toFixed(0)+'m':''}`)}
const P=d.poi.filter(p=>Math.hypot(p.x-x,p.z-z)<Math.sqrt(ringArea(r))*.75).map(p=>p.name).slice(0,5);
console.log(`${b.id} "${b.name||''}" kind=${b.k} h=${b.h} area=${ringArea(r).toFixed(0)} xz=${x.toFixed(0)},${z.toFixed(0)} latlon=${ll(x,z)}${P.length?' pois='+P.join('; '):''}\n    walls: ${w.join(' | ')}`)}
console.log(n,'buildings');
