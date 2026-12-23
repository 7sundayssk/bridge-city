import * as THREE from 'three';
import {fitOut} from './store.js';
import {Geo} from '../g2/geo.js';import {materials} from '../g2/mat.js';import {L as LAY} from '../g2/tex.js';import {hex} from '../g2/env.js';import {letters} from '../g2/arch/signs.js';import {wallFrame} from '../g2/arch/parts.js';
// Seven Sundays, 249 2nd Ave S, in the Dominion Building: olive-charcoal metal panels with black joints, pale aluminium shop glass almost to the ground,
// raised silver flare letters straight on the panel, small black-framed window groups upstairs (Street View, May 2026). Sits on the real OSM wall.
// The door stays in the middle of the shop's 9.4 m, where the game's store expects it.
export function buildBoutique(world){
  const b=world.d.bld.find(b=>b.id==='w467673365');if(!b)return null;const a=[-220.3,411],r=b.ring;let i=0,bd=1e9;r.forEach((p,k)=>{const q=r[(k+1)%r.length],d=Math.min(Math.hypot(p[0]-a[0],p[1]-a[1]),Math.hypot(q[0]-a[0],q[1]-a[1]));const nx=q[1]-p[1];if(nx>6&&d<bd){bd=d;i=k}});
  const p=r[i],q=r[(i+1)%r.length],L=Math.hypot(q[0]-p[0],q[1]-p[1]),tx=(q[0]-p[0])/L,tz=(q[1]-p[1])/L,nx=tz,nz=-tx;const W=9.4,H=Math.max(6.6,b.h+.12),near=Math.hypot(p[0]-a[0],p[1]-a[1])<Math.hypot(q[0]-a[0],q[1]-a[1]);const c=near?W/2+.1:L-W/2-.1;
  const G=new THREE.Group();G.name='boutique';G.position.set(p[0]+tx*c+nx*.06,b.y0,p[1]+tz*c+nz*.06);G.rotation.y=Math.atan2(nx,nz);
  const pan=new THREE.MeshStandardMaterial({color:0x34363a,roughness:.46,metalness:.25}),band=new THREE.MeshStandardMaterial({color:0x17181a,roughness:.5,metalness:.2}),dark=new THREE.MeshStandardMaterial({color:0x101113,roughness:.5}),white=new THREE.MeshStandardMaterial({color:0xf2f1ec,roughness:.5}),gls=new THREE.MeshPhysicalMaterial({color:0x9fb2bb,roughness:.05,metalness:0,transparent:true,opacity:.2,depthWrite:false,envMapIntensity:1.6});
  const box=(x,y,z,w,h,d,m)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;G.add(o);return o};
  const g2=new Geo(6000),CH=hex('#4c493f'),INK=hex('#131312'),AL=hex('#b4b3b0'),BK=hex('#1b1b1c'),F=wallFrame(-W/2,0,W/2,0,0,1),X=x=>x+W/2;
  // one metal panel: bevelled sheet standing off a black backing, so every joint is a real 2 cm gap
  const panel=(x0,x1,y0,y1,z=.36)=>{if(x1-x0<.05||y1-y0<.05)return;g2.m(LAY.plain,CH,0,1);g2.bbox((x0+x1)/2,y0+.011,z-.045,x1-x0-.022,y1-y0-.022,.05,.008)};
  const bar=(x,y,z,w,h,d,c)=>{g2.m(LAY.plain,c,0,.6);g2.bbox(x,y-h/2,z,w,h,d,.008)};
  g2.m(LAY.plain,INK,0,0);for(const[x0,x1,y0,y1]of[[-W/2,W/2,2.93,4.36],[-W/2,W/2,5.39,H],[-W/2,-2.74,4.36,5.39],[.34,1.68,4.36,5.39],[3.42,W/2,4.36,5.39],[-W/2,-W/2+.34,0,2.93],[W/2-.34,W/2,0,2.93]])g2.box((x0+x1)/2,y0,.15,x1-x0,y1-y0,.3); // backing
  const js=[-W/2,-2.35,0,2.35,W/2],cut=(y0,y1,holes=[])=>{for(let i=0;i<4;i++){let a=js[i];const e=js[i+1];for(const[h0,h1]of holes){if(h1<=a||h0>=e)continue;panel(a,Math.max(a,h0),y0,y1);a=Math.min(e,h1)}panel(a,e,y0,y1)}};
  cut(2.93,4.1);cut(4.1,4.36);cut(4.36,5.39,[[-2.74,.34],[1.68,3.42]]);cut(5.39,5.6);cut(5.6,H-.06);panel(-W/2,-W/2+.34,0,2.93);panel(W/2-.34,W/2,0,2.93);
  bar(0,H-.02,.17,W+.06,.07,.46,INK);bar(0,2.9,.28,W-.68,.05,.14,AL);
  // shop glass: aluminium frames, one level bar at 0.85 m, a pale strip along the top, a 10 cm sill
  for(const sg of[-1,1]){const x0=1.3,x1=W/2-.34,w=x1-x0,x=sg*(x0+x1)/2;bar(x,.05,.24,w,.1,.2,AL);bar(x,.85,.26,w,.05,.09,AL);bar(x,2.62,.26,w,.05,.09,AL);bar(x,2.84,.26,w,.09,.12,AL);for(const u of[-.5,0,.5])bar(x+u*(w-.06),1.45,.26,.06,2.86,.1,AL);const q=new THREE.Mesh(new THREE.PlaneGeometry(w,2.74),gls);q.position.set(x,1.47,.25);G.add(q)}
  const alu=new THREE.MeshStandardMaterial({color:0xb4b3b0,roughness:.38,metalness:.55});
  const leaf=[-1,1].map(sg=>{const l=new THREE.Group();l.position.set(sg*1.18,0,.2);G.add(l);const put=(x,...a)=>{const o=box(x-sg*1.18,...a);o.position.z-=.2;l.add(o)};put(sg*.62,.06,.2,1.04,.12,.06,alu);put(sg*.62,2.45,.2,1.04,.08,.06,alu);for(const u of[.09,1.14])put(sg*u,1.24,.2,.075,2.48,.06,alu);put(sg*.2,1.12,.27,.035,.62,.035,dark);const q=new THREE.Mesh(new THREE.PlaneGeometry(1,2.36),gls);q.position.set(-sg*.56,1.26,0);l.add(q);return l});
  bar(0,2.53,.2,2.5,.07,.1,AL);{const q=new THREE.Mesh(new THREE.PlaneGeometry(2.4,.3),gls);q.position.set(0,2.71,.22);G.add(q)}
  // upstairs: a group of four and a pair, black frames, a few lights split by a level bar
  const up=(x0,x1,n)=>{const w=(x1-x0)/n;for(let k=0;k<n;k++){g2.m(LAY.glass,hex('#aeb9bd'),0,0);const a=x0+k*w+.03,e=a+w-.06;g2.seed=k*.31+x1;g2.pane([a,4.4,.2],[e,4.4,.2],[e,5.35,.2],[a,5.35,.2],[0,0,1],0,0,(e-a)/3,.32);if(k%3===1)bar((a+e)/2,4.95,.22,w,.04,.06,BK)}for(let k=0;k<=n;k++)bar(x0+k*w,4.875,.24,.06,1.03,.16,BK);bar((x0+x1)/2,4.38,.25,x1-x0,.05,.2,BK);bar((x0+x1)/2,5.37,.24,x1-x0,.05,.16,BK)};up(-2.72,.32,4);up(1.7,3.4,2);
  // the cafe half of the same building (no. 255): same panels, a group of five windows upstairs, black-framed glass and doors below
  {const x0=-W/2-(L-W-.1)+.02,x1=-W/2,S=x1-x0,at=u=>x0+u*S/5.7,wy0=4.36,wy1=5.39,w0=at(1.0),w1=at(4.9);g2.m(LAY.plain,INK,0,0);for(const[a,e,y0,y1]of[[x0,x1,2.93,wy0],[x0,x1,wy1,H],[x0,w0,wy0,wy1],[w1,x1,wy0,wy1],[x0,x0+.3,0,2.93],[x1-.3,x1,0,2.93]])g2.box((a+e)/2,y0,.15,e-a,y1-y0,.3);
    const mid=(x0+x1)/2;for(const[y0,y1]of[[2.93,4.1],[4.1,4.36],[5.39,5.6],[5.6,H-.06]]){panel(x0,mid,y0,y1);panel(mid,x1,y0,y1)}panel(x0,w0,wy0,wy1);panel(w1,x1,wy0,wy1);bar(mid,H-.02,.17,S+.04,.07,.46,INK);up(w0+.02,w1-.02,5);
    for(const x of[x0+.15,x1-.15])bar(x,1.46,.24,.3,2.93,.22,BK);const d0=at(2.0),d1=at(3.7),pn=(a,e,y0,y1,z)=>{g2.m(LAY.glass,hex('#a9b3b6'),0,0);g2.seed=a;g2.pane([a,y0,z],[e,y0,z],[e,y1,z],[a,y1,z],[0,0,1],0,0,(e-a)/3.4,(y1-y0)/3.2)};
    for(const[a,e]of[[x0+.3,d0],[d1,x1-.3]]){pn(a,e,.42,2.85,.2);g2.m(LAY.wood,hex('#b98f63'),0,0);g2.bbox((a+e)/2,.06,.2,e-a,.36,.08,.01);bar((a+e)/2,.03,.22,e-a,.08,.14,BK);bar((a+e)/2,2.86,.22,e-a,.1,.12,BK);for(const x of[a,e])bar(x,1.46,.23,.06,2.86,.1,BK)}
    pn(d0+.06,d1-.06,.1,2.45,.06);pn(d0+.06,d1-.06,2.52,2.85,.06);for(const x of[d0+.03,(d0+d1)/2,d1-.03])bar(x,1.28,.08,.08,2.4,.07,BK);bar((d0+d1)/2,2.49,.08,d1-d0,.08,.08,BK);bar((d0+d1)/2,.1,.08,d1-d0,.16,.06,BK);for(const sg of[-1,1])bar((d0+d1)/2+sg*.13,1.1,.14,.03,.5,.03,AL);letters(g2,F,X((d0+d1)/2),2.62,.13,'255',{font:'sans',o:.08,depth:.004,col:hex('#eceae4')});
    // two gooseneck lamps on a black bar over the door
    g2.m(LAY.plain,INK,0,.5);for(const u of[-.55,.55]){const x=(d0+d1)/2+u;g2.tube([[x,3.35,.36],[x,3.55,.5],[x,3.6,.72],[x,3.5,.86]],[.014],6,false);g2.lathe(x,3.3,.88,[[.13,0],[.11,.07],[.05,.14],[.02,.2]],12)}}
  // lettering: raised metal, no board behind it
  letters(g2,F,X(0),3.26,.4,'SEVEN SUNDAYS',{font:'flare',o:.345,depth:.07,col:hex('#eceae4'),side:hex('#8f8d88'),glow:.35,width:4.7});
  letters(g2,F,X(-2.5),5.76,.15,'DOMINION BUILDING',{font:'sans',o:.342,depth:.02,col:hex('#b9b4a8'),width:4.2});
  // the tall white board on the pier by the door, and its black letters
  bar(W/2-.17,1.75,.385,.24,1.3,.03,hex('#efede7'));'ANTIQUES'.split('').forEach((t,i)=>letters(g2,F,X(W/2-.17),2.26-i*.148,.1,t,{font:'bold',o:.402,depth:.004,col:INK}));
  const front=new THREE.Mesh(g2.build(),materials().arch);front.castShadow=front.receiveShadow=true;G.add(front);
  // window displays: painted interior behind glass
  const cv=document.createElement('canvas');cv.width=1320;cv.height=700;const g=cv.getContext('2d');const gr=g.createLinearGradient(0,0,0,700);gr.addColorStop(0,'#fff1d8');gr.addColorStop(.7,'#e4cda6');gr.addColorStop(1,'#a98a62');g.fillStyle=gr;g.fillRect(0,0,1320,700);
  const hood=(x,y,k,col,t)=>{g.save();g.translate(x,y);g.scale(k,k);g.fillStyle=col;g.beginPath();g.moveTo(-34,-60);g.quadraticCurveTo(0,-86,34,-60);g.lineTo(66,-34);g.lineTo(78,66);g.lineTo(54,70);g.lineTo(46,-2);g.lineTo(46,92);g.lineTo(-46,92);g.lineTo(-46,-2);g.lineTo(-54,70);g.lineTo(-78,66);g.lineTo(-66,-34);g.closePath();g.fill();g.fillStyle='rgba(0,0,0,.12)';g.fillRect(-26,38,52,34);g.fillStyle=t;g.font='800 13px Arial';g.textAlign='center';g.fillText('SEVEN',0,0);g.fillText('SUNDAYS',0,15);g.restore()};
  [[150,360,'#efe9dc','#222'],[330,370,'#2c3a4f','#f3ead8'],[1010,360,'#8c3b33','#fff'],[1180,372,'#3f5a49','#f3ead8']].forEach(h=>hood(h[0],h[1],1.25,h[2],h[3]));g.fillStyle='#6d5339';g.fillRect(70,560,360,16);g.fillRect(900,560,360,16);for(let k=0;k<6;k++){g.fillStyle=['#d9d2c3','#38485c','#a4574a'][k%3];g.fillRect(90+k*54,534-(k%2)*18,44,26+(k%2)*18);g.fillRect(920+k*54,534-(k%2)*18,44,26+(k%2)*18)}
  g.fillStyle='#4b3a2c';g.fillRect(556,120,208,580);g.fillStyle='#d8c39d';g.fillRect(572,136,176,470);g.fillStyle='#caa96a';g.fillRect(726,400,10,70);for(let k=0;k<9;k++){const y=g.createRadialGradient(80+k*145,66,2,80+k*145,66,60);y.addColorStop(0,'rgba(255,250,225,1)');y.addColorStop(1,'rgba(255,240,200,0)');g.fillStyle=y;g.fillRect(k*145,0,180,140)}
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;const inside=new THREE.MeshStandardMaterial({map:t,emissiveMap:t,emissive:0xffffff,emissiveIntensity:.18,roughness:.25});const pane=new THREE.Mesh(new THREE.PlaneGeometry(W-.3,3.1),inside);pane.position.set(0,1.6,.04);G.add(pane);
  // the wall behind the shopfront is left out of the building mesh, so the room shows through the glass
  b.gap=[i,c-W/2,c+W/2,3.9];G.userData.pane=pane;G.userData.leaf=leaf;fitOut(G,world,b);
  G.userData.night=n=>{inside.emissiveIntensity=.24+n*.95;};G.userData.door=[G.position.x+nx*2.2,G.position.z+nz*2.2,Math.atan2(nx,-nz)];return G}
