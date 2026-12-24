import * as THREE from 'three';
import {buildBridge,deckMaterial,deckStyle} from '../g2/landmarks/bridges.js';
export function buildBridges(world,opt){
  const G=new THREE.Group();G.name='bridges';
  for(const k of world.decks){
    const L=[];let len=0;for(let i=1;i<k.line.length;i++){const a=k.line[i-1],b=k.line[i],d=Math.hypot(b.x-a.x,b.z-a.z);if(d<.2)continue;const n=Math.max(1,Math.ceil(d/8));for(let j=(L.length?1:0);j<=n;j++){const t=j/n;L.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t})}}
    let gap=0;for(const p of L)gap=Math.max(gap,p.y-world.terrain(p.x,p.z));if(k.rail&&gap<2)continue;
    const P=[],U=[],D=[],dk=deckStyle(k),I=[],SP=[],SI=[];for(let i=0;i<L.length;i++){const a=L[Math.max(0,i-1)],b=L[Math.min(L.length-1,i+1)];let dx=b.x-a.x,dz=b.z-a.z;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;if(i)len+=Math.hypot(L[i].x-L[i-1].x,L[i].z-L[i-1].z);
      for(const s of[-1,1]){const x=L[i].x-dz*k.half*s,z=L[i].z+dx*k.half*s;P.push(x,L[i].y+.03,z);U.push(s*k.half,len);D.push(...dk);const t=Math.min(L[i].y-.5,Math.max(world.terrain(x,z)-.6,L[i].y-(gap>2?1.1:9)));SP.push(x,L[i].y+.02,z,x,t,z)}
      if(i){const q=i*2;I.push(q-2,q-1,q,q-1,q+1,q);const r=i*4;SI.push(r-4,r,r-3,r-3,r,r+1,r-2,r-1,r+2,r-1,r+3,r+2)}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();g.setAttribute('dk',new THREE.Float32BufferAttribute(D,4));
    if(k.kind==='over'&&!k.rail)overpass(world,k,L,G);
    if(!k.rail||gap<2.2){const m=new THREE.Mesh(g,deckMaterial());m.receiveShadow=true;m.castShadow=gap>2;G.add(m)}
    const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute(SP,3));sg.setIndex(SI);sg.computeVertexNormals();G.add(new THREE.Mesh(sg,this_conc||(this_conc=new THREE.MeshStandardMaterial({color:0xa49d8e,roughness:.95,side:THREE.DoubleSide}))));
    if(k.kind!=='over'&&gap>2.2){try{const o=buildBridge(k,world);if(o)G.add(o)}catch(e){console.error('bridge',k.key,e)}}
  }return G}
// Concrete highway overpass: barriers, underside, abutments, round piers kept clear of the road below.
function overpass(world,k,L,G){const P=[],I=[];const H=k.half;const fr=L.map((p,i)=>{const a=L[Math.max(0,i-1)],b=L[Math.min(L.length-1,i+1)];const l=Math.hypot(b.x-a.x,b.z-a.z)||1;return[(b.x-a.x)/l,(b.z-a.z)/l]});
  const strip=(o0,y0,o1,y1)=>{for(let i=0;i<L.length;i++){const p=L[i],[dx,dz]=fr[i];const n=P.length/3;P.push(p.x-dz*o0,p.y+y0,p.z+dx*o0,p.x-dz*o1,p.y+y1,p.z+dx*o1);if(i)I.push(n-2,n-1,n,n-1,n+1,n)}};
  for(const s of[-1,1]){const a=s*H,b=s*(H-.32);strip(a,-1.15,a,.86);strip(a,.86,b,.86);strip(b,.86,b,0)}strip(-H,-1.15,H,-1.15);
  const box=(p,d,w,y0,y1,t)=>{const[dx,dz]=d,n=P.length/3;for(const y of[y0,y1])for(const[u,v]of[[-t,-w],[t,-w],[t,w],[-t,w]])P.push(p.x+dx*u-dz*v,y,p.z+dz*u+dx*v);for(let i=0;i<4;i++){const j=(i+1)%4;I.push(n+i,n+j,n+i+4,n+j,n+j+4,n+i+4)}};
  for(const i of[0,L.length-1]){const p=L[i],q=L[i?i-1:1];const e={x:p.x+(q.x-p.x)*.25,z:p.z+(q.z-p.z)*.25};box(e,fr[i],H,world.terrain(e.x,e.z)-3,p.y-1,1.1)}
  const onRoad=(x,z)=>{for(const i of world.rgrid.box(x-3,x+3,z-3,z+3)){const s=world.rseg[i];if(s.kind==='road'&&!s.ref.ys&&world.segDist(s,x,z)<s.half+1.3)return true}return false};
  let last=-99;for(let i=2;i<L.length-2;i++){const p=L[i],d=fr[i];const g=world.terrain(p.x,p.z);if(p.y-g<4||i-last<3)continue;const n=Math.max(2,Math.round(H/2.4));let ok=true;const O=[];for(let j=0;j<n;j++){const o=-H*.78+H*1.56*j/(n-1),x=p.x-d[1]*o,z=p.z+d[0]*o;O.push([x,z]);if(onRoad(x,z)){ok=false;break}}if(!ok)continue;last=i;
    for(const[x,z]of O){const c=new THREE.Mesh(new THREE.CylinderGeometry(.55,.55,p.y-1.9-g+2,12),this_conc||conc());c.position.set(x,(p.y-1.9+g-2)/2,z);c.castShadow=c.receiveShadow=true;G.add(c)}box(p,d,H*.9,p.y-2,p.y-1.1,.75)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);const f=g.toNonIndexed();f.computeVertexNormals();const m=new THREE.Mesh(f,this_conc||conc());m.castShadow=m.receiveShadow=true;G.add(m)}
const conc=()=>this_conc=new THREE.MeshStandardMaterial({color:0xa49d8e,roughness:.95,side:THREE.DoubleSide});
let this_conc=null;
