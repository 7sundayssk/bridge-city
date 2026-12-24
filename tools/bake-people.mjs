// PEOPLE_CACHE=<dir> node tools/bake-people.mjs [part-name-filter]   sculpts the child's body parts (2 minutes, plain CPU), adds the grown-ups made by tools/blend/people in <dir>, writes assets/people/people.bin.
// Sculpts are kept in <dir>/child; delete a file there (or pass its name) to sculpt it again.
import {polygonize,simplify,normals,hypot,max,min,abs,ss,ell,smin} from '../src/g2/people/sdf.js';
import {FACE,head,face,DENSE} from '../src/g2/people/sculpt-head.js';
import * as Bd from '../src/g2/people/sculpt-body.js';
import * as Hr from '../src/g2/people/sculpt-hair.js';
import {B} from '../src/g2/people/rig.js';
import {mkdirSync,existsSync,readFileSync,writeFileSync,readdirSync} from 'fs';import {createHash} from 'crypto';import {gzipSync} from 'zlib';import {Worker,isMainThread,parentPort,workerData} from 'worker_threads';
const src=['sdf','rig','sculpt-head','sculpt-body','sculpt-hair'].map(n=>readFileSync(new URL(`../src/g2/people/${n}.js`,import.meta.url),'utf8')),H=(...s)=>createHash('md5').update(s.join('|')).digest('hex').slice(0,10);
const self=readFileSync(new URL(import.meta.url),'utf8');
const body=(p,t0,t1,o={})=>({p,t0,t1,...o});
const LIST={};const add=(n,fn,dep)=>LIST[n]={fn,dep:H(src[0],src[1],...dep.map(i=>src[i]),self,o2s(fn))},o2s=f=>f.toString();
const one=(n,list)=>list.map(q=>({name:n,...q}));
for(const k of['k'])add('head_'+k,()=>one('head_'+k,[{p:{f:head(FACE[k]),mn:[-.13,1.43,-.13],mx:[.13,1.84,.15],h:.0030,dense:DENSE,at:(x,y,z,a,b,c,o)=>{const h=ss(1.50,1.60,y),n=ss(1.45,1.53,y);o.w.push([B.head,h],[B.neck,(1-h)*n],[B.chest,(1-h)*(1-n)]);o.uv=[x,y];o.p0=z;o.p1=0;o.fold=0;o.zone=0}},t0:6400,t1:420,e:.0011,e1:.004,w:(x,y,z)=>(z>.045&&y>1.6&&y<1.715?7:1)*(z>.04&&abs(y-1.689)<.016?2.2:1)*(abs(x)>.062&&abs(y-1.68)<.045&&z<.02?3.5:1)*(y<1.55?.35:1),w1:(x,y,z)=>z>.05&&y>1.6&&y<1.71?4:1}]),[2]);
for(const t of Object.keys(Bd.TOP))add('top_'+t,()=>Bd.top(t).map((p,i)=>({name:'top_'+t,sub:p.name||'body',p,t0:i?(p.name==='hood'?900:p.name==='fur'?900:420):3000,t1:i?(p.name==='hood'?110:90):430,e:p.name==='fur'?.002:.0022,e1:.007})),[3]);
for(const t of Object.keys(Bd.LEGS))add('leg_'+t,()=>Bd.bottom(t).map(p=>({name:'leg_'+t,p,t0:t==='shorts'?1500:2500,t1:t==='shorts'?220:330,e:.0022,e1:.007})),[3]);
add('skin_leg',()=>one('skin_leg',[{p:Bd.legSkin(),t0:900,t1:130,e:.002,e1:.006}]),[3]);add('skin_arm',()=>one('skin_arm',[{p:Bd.foreSkin(),t0:800,t1:110,e:.002,e1:.006}]),[3]);
add('hand',()=>one('hand',[{p:Bd.hand(false),t0:1250,t1:110,e:.0011,e1:.004}]),[3]);add('mitt',()=>one('mitt',[{p:Bd.hand(true),t0:520,t1:90,e:.0018,e1:.005}]),[3]);
add('shoe_sneakers',()=>one('shoe_sneakers',[{p:Bd.shoe(false),t0:950,t1:110,e:.0010,e1:.004}]),[3]);add('shoe_boots',()=>one('shoe_boots',[{p:Bd.shoe(true),t0:1050,t1:120,e:.0010,e1:.004}]),[3]);
const HT={buzz:[900,170],short:[3000,330],fade:[2800,330],messy:[3200,400],cowlick:[3000,400],curls:[5200,480],long:[3400,460],bun:[2600,340],ponytail:[2900,380]};
for(const t of Object.keys(HT))add('hair_'+t,()=>{const F=Hr.HAIR[t]();return[{name:'hair_'+t,field:F,t0:HT[t][0],t1:HT[t][1],long:t==='long'||t==='ponytail'}]},[2,4]);
for(const k of['k'])add('brow_'+k,()=>[{name:'brow_'+k,field:Hr.brows(k),t0:240,t1:40}],[2,4]);
for(const t of['cap','trucker','toque'])add('hat_'+t,()=>(t==='toque'?Hr.HATS.toque():Hr.HATS.cap(t==='trucker')).map((p,i)=>({name:'hat_'+t,sub:p.name||'body',p,t0:i?(p.name==='pom'?420:460):1000,t1:i?60:170,e:.0014,e1:.005})),[4]);
add('glasses',()=>[{name:'glasses',p:Hr.GLASSES.frame(false),t0:640,t1:120,e:.0007,e1:.001},{name:'glasses',sub:'lens',p:Hr.GLASSES.lens(),t0:160,t1:40,e:.0007,e1:.001}],[4]);

const oct=(x,y,z)=>{const l=abs(x)+abs(y)+abs(z)||1;x/=l;y/=l;if(z<0){const a=(1-abs(y))*(x<0?-1:1),b=(1-abs(x))*(y<0?-1:1);x=a;y=b}return[x,y]};
function finish(d,lod){const f=d.p?d.p.f:d.field.f(),h=d.p?d.p.h:d.field.h;let m=d.p?polygonize(f,d.p.mn,d.p.mx,h,d.p.dense||null):(d.mesh||=d.field.mesh());m=simplify(m,lod?d.t1:d.t0,{w:(lod?d.w1:d.w)||null});
 if(d.p&&d.p.cull){const I=[];for(let i=0;i<m.idx.length;i+=3){let c=0;for(let k=0;k<3;k++){const v=m.idx[i+k]*3;c+=d.p.cull(m.pos[v],m.pos[v+1],m.pos[v+2])?1:0}if(c<3)I.push(m.idx[i],m.idx[i+1],m.idx[i+2])}m.idx=Int32Array.from(I)}
 const N=normals(f,m,(lod?d.e1:d.e)||(lod?h*2:h*1.7)),P=m.pos,V=[],map=new Map(),idx=[];
 const ao=(x,y,z,a,b,c)=>{let o=0,k=1;for(const q of[.006,.014,.03,.055]){o+=max(0,q-f(x+a*q,y+b*q,z+c*q))/q*k*.42;k*=.72}return min(1,max(0,1-o))};
 const vert=(v,zone,wrap)=>{const x=P[v*3],y=P[v*3+1],z=P[v*3+2],a=N[v*3],b=N[v*3+1],c=N[v*3+2],c0=c,o={w:[],force:zone,uv:[0,0],p0:0,p1:-1,fold:0,zone:0,seed:0};
  if(d.field){const F=d.field,g=k=>F.at(F.D,x,y,z,3,k),D=[g(0),g(1),g(2)],l=hypot(...D)||1;o.uv=[-D[0]/l,D[1]/l];o.p0=-D[2]/l;o.p1=F.at(F.T,x,y,z);o.fold=F.at(F.S,x,y,z);{const c=[0,1,2].map(k=>F.at(F.C,x,y,z,3,k)),bx=b*D[2]-c0*D[1],by=c0*D[0]-a*D[2],bz=a*D[1]-b*D[0],q=hypot(bx,by,bz)||1;const U=c[1]>.5?((x-c[0])*bx+(y-c[1])*by+(z-c[2])*bz)/q:((Math.atan2(x,z)*.08+1)%.03)-.015;o.lat=Math.round(max(0,min(255,(U/.034+.5)*255)))}if(d.long)Hr.hairW(y,o.w)}
  else{d.p.at(x,y,z,a,b,c,o);if(wrap)o.uv=[o.uv[0]+wrap*o.per,o.uv[1]];if(o.dir){o.uv=[-o.dir[0],o.dir[1]];o.p0=-o.dir[2]}}
  let W=new Map();for(const[i,k]of o.w)if(k>0)W.set(i,(W.get(i)||0)+k);W=[...W].sort((p,q)=>q[1]-p[1]).slice(0,4);const s=W.reduce((t,q)=>t+q[1],0)||1;
  return{x:-x,y,z:-z,n:oct(-a,b,-c),uv:o.uv,p0:o.p0,p1:o.p1,fold:o.fold,zone:o.lat??zone??o.zone,ao:ao(x,y,z,a,b,c),w:W.map(q=>[q[0],q[1]/s])}};
 for(let i=0;i<m.idx.length;i+=3){const t=[m.idx[i],m.idx[i+1],m.idx[i+2]];let zone,U=[0,0,0];if(d.p){const c=[0,0,0],n=[0,0,0];for(const v of t)for(let k=0;k<3;k++){c[k]+=P[v*3+k]/3;n[k]+=N[v*3+k]/3}const o={w:[],uv:[0,0]};d.p.at(...c,...n,o);zone=o.zone;if(o.per&&!o.dir){for(let k=0;k<3;k++){const q={w:[],uv:[0,0],force:zone},v=t[k];d.p.at(P[v*3],P[v*3+1],P[v*3+2],N[v*3],N[v*3+1],N[v*3+2],q);U[k]=q.uv[0]<o.uv[0]-o.per/2?1:q.uv[0]>o.uv[0]+o.per/2?-1:0}}}
  t.forEach((v,k)=>{const key=v+'_'+zone+'_'+U[k];let j=map.get(key);if(j===undefined){j=V.length;map.set(key,j);V.push(vert(v,zone,U[k]))}idx.push(j)})}
 // pack
 const nv=V.length,bb=[1e9,1e9,1e9,-1e9,-1e9,-1e9],ub=[1e9,1e9,-1e9,-1e9];for(const v of V){['x','y','z'].forEach((a,i)=>{bb[i]=min(bb[i],v[a]);bb[i+3]=max(bb[i+3],v[a])});for(let i=0;i<2;i++){ub[i]=min(ub[i],v.uv[i]);ub[i+2]=max(ub[i+2],v.uv[i])}}
 const sk=V.some(v=>v.w.length>0),q=(v,a,b)=>Math.round((v-a)/((b-a)||1)*65535),i16=v=>Math.max(-32767,Math.min(32767,Math.round(v)));
 const A=new Uint16Array(nv*3),Nn=new Int16Array(nv*2),UV=new Uint16Array(nv*2),PP=new Int16Array(nv*2),C=new Uint8Array(nv*4),SI=new Uint8Array(sk?nv*4:0),SW=new Uint8Array(sk?nv*4:0);
 V.forEach((v,i)=>{A[i*3]=q(v.x,bb[0],bb[3]);A[i*3+1]=q(v.y,bb[1],bb[4]);A[i*3+2]=q(v.z,bb[2],bb[5]);Nn[i*2]=i16(v.n[0]*32767);Nn[i*2+1]=i16(v.n[1]*32767);UV[i*2]=q(v.uv[0],ub[0],ub[2]);UV[i*2+1]=q(v.uv[1],ub[1],ub[3]);PP[i*2]=i16(v.p0*2e4);PP[i*2+1]=i16(v.p1*2e4);C[i*4]=Math.round(min(1,max(0,v.fold))*255);C[i*4+1]=Math.round(v.ao*255);C[i*4+2]=v.zone||0;
  if(sk){let s=0;v.w.forEach(([b,k],j)=>{SI[i*4+j]=b;SW[i*4+j]=Math.round(k*255);s+=SW[i*4+j]});SW[i*4]+=255-s}});
 return{h:{n:d.name,s:d.sub||'',l:lod,v:nv,t:idx.length/3,b:bb,u:ub,k:sk?1:0},bufs:[A,Nn,UV,PP,C,SI,SW,Uint16Array.from(idx)].map(a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength))}}
const G=process.env.PEOPLE_CACHE;if(!G)throw Error('PEOPLE_CACHE: folder with the parts from tools/blend/people');const DIR=new URL('file://'+G+'/child/');
const SIZE=[[2,3,16],[2,2,64],[2,2,32],[2,2,32],[1,4],[1,4],[1,4],[2,1]];
// neighbours are alike: store steps from point to point, one byte plane at a time. parts.js undoes this
// a tenth of a millimetre is plenty: the last bits only cost bytes. Works for signed numbers too
const coarse=(v,q)=>{const s=Math.round(v/q)*q;return s>65535?65536-q:s===32768&&v<32768?32768-q:s};
function pack(b,[w,n,q]){const N=b.length/w,out=Buffer.alloc(b.length);let k=0;for(let c=0;c<n;c++){const m=N/n;let p=0;for(let i=0;i<m;i++){const o=(i*n+c)*w,v=w===2?q?coarse(b.readUInt16LE(o),q):b.readUInt16LE(o):b[o],d=(v-p)&(w===2?65535:255);p=v;out[k+i]=d&255;if(w===2)out[k+m+i]=d>>8}k+=m*w}return out}
function bake(n){const parts=LIST[n].fn(),out=[];for(const d of parts)for(const lod of[0,1])out.push(finish(d,lod));writeFileSync(new URL(n+'-'+LIST[n].dep+'.json',DIR),JSON.stringify(out.map(o=>({h:o.h,b:o.bufs.map(b=>b.toString('base64'))}))))}
if(!isMainThread){parentPort.on('message',n=>{if(!n)process.exit(0);const t=Date.now();bake(n);parentPort.postMessage([n,Date.now()-t])});parentPort.postMessage(null)}
else{mkdirSync(DIR,{recursive:true});const flt=process.argv[2],todo=Object.keys(LIST).filter(n=>(flt&&n.includes(flt))||!existsSync(new URL(n+'-'+LIST[n].dep+'.json',DIR)));
 await Promise.all(Array.from({length:Math.min(+process.env.JOBS||4,todo.length)},()=>new Promise((ok,no)=>{const w=new Worker(new URL(import.meta.url));w.on('error',no);w.on('exit',ok);w.on('message',m=>{if(m)console.log(m[0],m[1]+'ms');w.postMessage(todo.shift()||0)})})));
 const heads=[],bufs=[];let off=0;const put=b=>{while(off%4){bufs.push(Buffer.alloc(1));off++}const o=off;bufs.push(b);off+=b.length;return o};let t0=0,t1=0;
 for(const n of Object.keys(LIST)){for(const o of JSON.parse(readFileSync(new URL(n+'-'+LIST[n].dep+'.json',DIR)))){const p=o.b.map((s,i)=>put(pack(Buffer.from(s,'base64'),SIZE[i])));heads.push([o.h.n,o.h.s,o.h.l,o.h.v,o.h.t,o.h.k,o.h.b.map(x=>+x.toFixed(5)),o.h.u.map(x=>+x.toFixed(5)),p]);if(o.h.l)t1+=o.h.t;else t0+=o.h.t}}
 for(const f of readdirSync(G).filter(f=>/^part_.*\.json$/.test(f)).sort()){const sex=f[5],b=readFileSync(G+'/'+f.replace('.json','.bin')),len=h=>[h[3]*6,h[3]*4,h[3]*4,h[3]*4,h[3]*4,h[3]*4,h[3]*4,h[4]*6];for(const h of JSON.parse(readFileSync(G+'/'+f))){h[0]=sex+'.'+h[0];h[8]=h[8].map((o,i)=>put(pack(b.subarray(o,o+len(h)[i]),SIZE[i])));heads.push(h)}}
 const hd=Buffer.from(JSON.stringify(heads)),n4=Buffer.alloc(4);n4.writeUInt32LE(hd.length);const bin=Buffer.concat([n4,hd,...bufs]),gz=gzipSync(bin,{level:9});mkdirSync(new URL('../assets/people/',import.meta.url),{recursive:true});writeFileSync(new URL('../assets/people/people.bin',import.meta.url),gz);console.log('parts',heads.length,'child tris',t0,t1,'bytes',bin.length,'file',gz.length)}
