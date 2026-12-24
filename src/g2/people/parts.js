// Loads the baked body parts (assets/people/people.bin, gzip inside) and unpacks each on first use. Names starting m. or f. are grown men and women, the rest is the child. part(name,lod) -> [{sub,nv,pos,nor,tan,uv,pp,fold,ao,zone,si,sw,am,lm,idx}], game space, bind pose.
import {B} from './rig.js';
// one file for every host; Node (the smoke tests) reads it from the disk, tools/try-people.js brings it along
const file=globalThis.__people||(typeof document==='undefined'?process.getBuiltinModule('fs').readFileSync(new URL('../../../assets/people/people.bin',import.meta.url)):await fetch('assets/people/people.bin').then(r=>{if(!r.ok)throw Error('people.bin '+r.status);return r.arrayBuffer()}));
const all=new Uint8Array(await new Response(new Blob([file]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),n0=new DataView(all.buffer).getUint32(0,true),parts=JSON.parse(new TextDecoder().decode(all.subarray(4,4+n0))),bin=all.subarray(4+n0);
// undo pack() of the bake: steps between neighbours, one byte plane at a time
const plain=(o,n,w,c)=>{const N=n*c,out=new(w===2?Uint16Array:Uint8Array)(N);let k=o;for(let q=0;q<c;q++){let p=0;for(let i=0;i<n;i++){p=w===2?(p+bin[k+i]+(bin[k+n+i]<<8))&65535:(p+bin[k+i])&255;out[i*c+q]=p}k+=n*w}return out};
const by=new Map(),done=new Map();
for(const h of parts){const k=h[0]+h[2];(by.get(k)||by.set(k,[]).get(k)).push(h)}
export const hasPart=n=>by.has(n+'0');
const ARM={},LEG={};for(const s of['L','R']){for(const n of['upperArm','forearm','hand','fingers','elH'])ARM[B[n+s]]=1;ARM[B['shH'+s]]=.5;for(const n of['thigh','shin','foot','knH'])LEG[B[n+s]]=1;LEG[B['hpH'+s]]=.5}
export function part(name,lod){const k=name+lod;let r=done.get(k);if(r)return r;r=(by.get(k)||[]).map(h=>open(h));done.set(k,r);return r}
const oct=(N,i,nor)=>{let x=N[i*2]/32767,y=N[i*2+1]/32767,z=1-Math.abs(x)-Math.abs(y);if(z<0){const a=(1-Math.abs(y))*(x<0?-1:1),c=(1-Math.abs(x))*(y<0?-1:1);x=a;y=c}const l=Math.hypot(x,y,z)||1;nor[i*3]=x/l;nor[i*3+1]=y/l;nor[i*3+2]=z/l};
// another face on the same head: only places and normals
function shapeOnly(sub,nv,A,N,bb){const pos=new Float32Array(nv*3),nor=new Float32Array(nv*3);for(let i=0;i<nv;i++){for(let k=0;k<3;k++)pos[i*3+k]=bb[k]+A[i*3+k]/65535*(bb[k+3]-bb[k]);oct(N,i,nor)}return{sub,nv,pos,nor}}
function open([name,sub,lod,nv,nt,sk,bb,ub,o]){const A=plain(o[0],nv,2,3),N=new Int16Array(plain(o[1],nv,2,2).buffer);if(sk===2)return shapeOnly(sub,nv,A,N,bb);const UV=plain(o[2],nv,2,2),PP=new Int16Array(plain(o[3],nv,2,2).buffer),C=plain(o[4],nv,1,4),idx=plain(o[7],nt*3,2,1);
 const pos=new Float32Array(nv*3),nor=new Float32Array(nv*3),uv=new Float32Array(nv*2),pp=new Float32Array(nv*2),fold=new Uint8Array(nv),ao=new Uint8Array(nv),zone=new Uint8Array(nv),am=new Float32Array(nv),lm=new Float32Array(nv),tan=new Float32Array(nv*4);
 const si=sk?plain(o[5],nv,1,4):null,sw=sk?plain(o[6],nv,1,4):null,hair=/^(.\.)?(hair|brow|beard)/.test(name),head=name.startsWith('head_');
 for(let i=0;i<nv;i++){for(let k=0;k<3;k++)pos[i*3+k]=bb[k]+A[i*3+k]/65535*(bb[k+3]-bb[k]);oct(N,i,nor);
  for(let k=0;k<2;k++){uv[i*2+k]=ub[k]+UV[i*2+k]/65535*(ub[k+2]-ub[k]);pp[i*2+k]=PP[i*2+k]/2e4}fold[i]=C[i*4];ao[i]=C[i*4+1];zone[i]=C[i*4+2];
  if(head){uv[i*2]=Math.abs(Math.atan2(pos[i*3],-pos[i*3+2]-.008))*.085;uv[i*2+1]=pos[i*3+1]}
  if(sk)for(let k=0;k<4;k++){const w=sw[i*4+k]/255;if(!w)continue;am[i]+=(ARM[si[i*4+k]]||0)*w;lm[i]+=(LEG[si[i*4+k]]||0)*w}}
 if(hair)for(let i=0;i<nv;i++){tan[i*4]=uv[i*2];tan[i*4+1]=uv[i*2+1];tan[i*4+2]=pp[i*2];tan[i*4+3]=1}
 else{const T=new Float32Array(nv*3),Bt=new Float32Array(nv*3);for(let t=0;t<idx.length;t+=3){const a=idx[t],c=idx[t+1],d=idx[t+2],e=[0,1,2].map(k=>pos[c*3+k]-pos[a*3+k]),f=[0,1,2].map(k=>pos[d*3+k]-pos[a*3+k]),u1=uv[c*2]-uv[a*2],v1=uv[c*2+1]-uv[a*2+1],u2=uv[d*2]-uv[a*2],v2=uv[d*2+1]-uv[a*2+1],q=u1*v2-u2*v1,r=q<0?-1:1;
   for(const v of[a,c,d])for(let k=0;k<3;k++){T[v*3+k]+=(e[k]*v2-f[k]*v1)*r;Bt[v*3+k]+=(f[k]*u1-e[k]*u2)*r}}
  for(let i=0;i<nv;i++){const nx=nor[i*3],ny=nor[i*3+1],nz=nor[i*3+2];let x=T[i*3],y=T[i*3+1],z=T[i*3+2],d=x*nx+y*ny+z*nz;x-=nx*d;y-=ny*d;z-=nz*d;let l=Math.hypot(x,y,z);if(l<1e-9){x=nz;y=0;z=-nx;l=Math.hypot(x,z);if(l<1e-6){x=1;l=1}}x/=l;y/=l;z/=l;const bx=ny*z-nz*y,by=nz*x-nx*z,bz=nx*y-ny*x;tan[i*4]=x;tan[i*4+1]=y;tan[i*4+2]=z;tan[i*4+3]=bx*Bt[i*3]+by*Bt[i*3+1]+bz*Bt[i*3+2]<0?-1:1}}
 return{name,sub,nv,pos,nor,tan,uv,pp,fold,ao,zone,si,sw,am,lm,idx}}
