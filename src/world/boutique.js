import * as THREE from 'three';
import SPEC from '../../data/spec.json';
import {fitOut} from './store.js';
import {buildFront,spill,escapeSign} from '../g2/stores/seven.js';
// Seven Sundays, 249 2nd Ave S: the middle of the Dominion Building. The city builds the rest of that building from its spec; this puts the real shop front into the opening it leaves.
export function buildBoutique(world){
  const b=world.d.bld.find(b=>b.id==='w467673365');if(!b)return null;const a=[-220.3,411],r=b.ring;let i=0,bd=1e9;r.forEach((p,k)=>{const q=r[(k+1)%r.length],d=Math.min(Math.hypot(p[0]-a[0],p[1]-a[1]),Math.hypot(q[0]-a[0],q[1]-a[1]));const nx=q[1]-p[1];if(nx>6&&d<bd){bd=d;i=k}});
  const p=r[i],q=r[(i+1)%r.length],L=Math.hypot(q[0]-p[0],q[1]-p[1]),tx=(q[0]-p[0])/L,tz=(q[1]-p[1])/L,nx=tz,nz=-tx;
  // the spec measures the front in bays from the south end; the door stands 3.2 m from the north end
  const face=SPEC[b.id]?.faces?.find(f=>f.dir==='E'),bays=face?.ground?.bays||[],W=bays.reduce((s,q)=>s+q.w,0)||15.2,k=L/W,at=n=>bays.slice(0,n).reduce((s,q)=>s+q.w,0)*k,c=3.2,xa=(bays.length?at(7):7.1*k)-L+c,xb=(bays.length?at(10):14.7*k)-L+c;
  if(face)face.signs=face.signs.filter(s=>s.text!=='SEVEN SUNDAYS'); // drawn here, in the shop's own letters
  if(face)for(const o of[face.ground,...face.upper])if(o.col==='#4a4740')o.col='#625d54'; // the panels as the photo shows them in open shade
  const G=new THREE.Group();G.name='boutique';G.position.set(p[0]+tx*c,b.y0,p[1]+tz*c);G.rotation.y=Math.atan2(nx,nz);
  const F=buildFront(xa,xb);G.add(F.group,spill());b.gap=[i,c-xb,c-xa,face?.ground?.h||2.8];
  { // Escape Manor next door: its board is drawn here too, for the thin letters and the ringed monogram
    const e=world.d.bld.find(b=>b.id==='w467673364'),f=SPEC.w467673364?.faces?.find(f=>f.dir==='E');let s=null,bl=0;e?.ring.forEach((p,i)=>{const q=e.ring[(i+1)%e.ring.length],l=Math.hypot(q[0]-p[0],q[1]-p[1]),d=((q[1]-p[1])*nx-(q[0]-p[0])*nz)/l;if(d>.9&&l>bl){bl=l;s=[(p[0]+q[0])/2,(p[1]+q[1])/2]}});
    if(s&&f){f.signs=f.signs.filter(s=>s.text!=='ESCAPE MANOR');const E=escapeSign(),x=s[0]-G.position.x,z=s[1]-G.position.z,c=Math.cos(G.rotation.y),n=Math.sin(G.rotation.y);E.position.set(x*c-z*n,e.y0-b.y0,x*n+z*c+.03);G.add(E)}}
  G.userData.pane=F.pane;G.userData.leaf=F.leaf;fitOut(G,world,b);
  G.userData.door=[G.position.x+nx*2.2,G.position.z+nz*2.2,Math.atan2(nx,-nz)];return G}
