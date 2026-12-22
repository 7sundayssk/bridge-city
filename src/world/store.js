import * as THREE from 'three';
import {createCharacter} from '../people/character.js';
import {Animator} from '../people/anim.js';
import {createCarMesh} from '../vehicles/models.js';
import {RIDES,VICO} from '../game/shop.js';
// Inside Seven Sundays: one real room behind the storefront. Local axes: +x right as seen from the street, +z out to the street, y up from the sidewalk.
const X=4.55,D=11.5,H=3.3,DOOR=1.13,DOOR_H=2.45,WALL=-.06;
// Where you can do something: x, z, reach, then what the key does there.
const STATIONS=[
  {x:-3,z:-4,r:2.7,key:'outfit',label:'V  /  Change outfit'},{x:-3.4,z:-8.4,r:1.9,key:'outfit',label:'V  /  Change outfit'},
  {x:2.7,z:-3.7,r:2.5,key:'shop',part:'rides',label:'B  /  Rides and paint'},{x:3.6,z:-7.9,r:1.6,key:'shop',part:'counter',label:'B  /  Cold Vi-Co'},
  {x:0,z:-9.1,r:2.1,key:'shop',part:'',label:'B  /  Shop'}];
// Solid things: x0, x1, z0, z1.
const SOLID=[[DOOR,X+1,-.2,WALL],[-X-1,-DOOR,-.2,WALL],[X,X+1,-D,0],[-X-1,-X,-D,0],[-X,X,-D-1,-D],
  [-X,-3.75,-6.6,-1.3],[-2.75,-1.75,-4.9,-2.9],[1.95,3.45,-5.4,-2],[3.7,X,-8.9,-6.9],[-1.8,1.8,-10.1,-9.4],[-X,-3.9,-9.4,-7.5]];

export function fitOut(G,world,b){
  const c=Math.cos(G.rotation.y),s=Math.sin(G.rotation.y),gx=G.position.x,gz=G.position.z,y0=G.position.y;
  const lx=(x,z)=>(x-gx)*c-(z-gz)*s,lz=(x,z)=>(x-gx)*s+(z-gz)*c;
  const inside=(x,z)=>{const u=lx(x,z),v=lz(x,z);return Math.abs(u)<X&&v<WALL&&v>-D};
  world.room={b,inside,
    // People only (cars are wider than .5): walls, doorway and furniture. True when the room has answered for the building.
    hold(p,r,push){if(r>=.5||Math.abs(lx(p.x,p.z))>X+.2)return false;const v=lz(p.x,p.z);if(v>.3||v<-D-.3)return false;
      for(const[x0,x1,z0,z1]of SOLID){const x=lx(p.x,p.z),z=lz(p.x,p.z),dx=x-Math.min(x1,Math.max(x0,x)),dz=z-Math.min(z1,Math.max(z0,z)),d=Math.hypot(dx,dz);if(d>=r)continue;let nx,nz,q;
        if(d>1e-5){nx=dx/d;nz=dz/d;q=r-d}else{const e=[x-x0,x1-x,z-z0,z1-z],k=e.indexOf(Math.min(...e));nx=[-1,1,0,0][k];nz=[0,0,-1,1][k];q=e[k]+r}
        push(nx*c+nz*s,-nx*s+nz*c,q)}
      return true},
    open(x,y,z){return Math.abs(lx(x,z))<DOOR-.05&&y<y0+DOOR_H}, // the one hole in the front wall
    ray(ax,ay,az,bx,by,bz,best){const x=lx(ax,az),z=lz(ax,az),dx=lx(bx,bz)-x,dz=lz(bx,bz)-z,y=ay-y0,dy=by-ay;
      const hit=(t,u,v)=>{if(t>0&&t<best&&Math.abs(u)<=X&&v<=0&&v>=-D)best=t};
      for(const w of[-X,X]){const t=(w-x)/dx;hit(t,w,z+dz*t)}let t=(-D-z)/dz;hit(t,x+dx*t,-D);t=(H-y)/dy;hit(t,x+dx*t,z+dz*t);return best}};

  const R=new THREE.Group();R.name='store';G.add(R);
  const glow={value:.4},selfLit=m=>{m.onBeforeCompile=q=>{q.uniforms.glow=glow;q.fragmentShader=q.fragmentShader.replace('void main() {','uniform float glow;\nvoid main() {').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*glow;')};m.customProgramCacheKey=()=>'store';return m},lit=o=>selfLit(new THREE.MeshStandardMaterial({roughness:.75,...o}));
  const own=g=>g.traverse(o=>{if(o.isMesh)o.material=Array.isArray(o.material)?o.material.map(m=>m.isMeshStandardMaterial?selfLit(m.clone()):m):o.material.isMeshStandardMaterial?selfLit(o.material.clone()):o.material})
  const blocks=[],box=(x,y,z,w,h,d,col)=>blocks.push([x,y,z,w,h,d,col]);
  const add=(geo,m,x,y,z,ry=0,rx=0)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.rotation.set(rx,ry,0,'YXZ');R.add(o);return o};
  const paint=(w,h,k,draw)=>{const v=document.createElement('canvas');v.width=w*k;v.height=h*k;const g=v.getContext('2d');g.scale(k,k);draw(g,w,h);const t=new THREE.CanvasTexture(v);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
  const sign=(text,x,y,z,w,h,ry,ink='#f7f1e4',back=null,sub='')=>add(new THREE.PlaneGeometry(w,h),lit({transparent:!back,map:paint(w*100,h*100,2,(g,W,Q)=>{if(back){g.fillStyle=back;g.fillRect(0,0,W,Q)}g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';const line=(t,y,px,wt)=>{g.font=`${wt} ${px}px "Helvetica Neue",Arial,sans-serif`;g.fillText(t,W/2,y,W-8)};line(text,sub?Q*.36:Q*.53,Q*(sub?.42:.6),700);if(sub)line(sub,Q*.76,Q*.3,500)})}),x,y,z,ry);

  // shell: plank floor, warm walls, dark ceiling with light strips
  const planks=paint(X*200,D*100,1,(g,W,Q)=>{for(let i=0;i<14;i++)for(let j=-1;j<5;j++){const h=Math.abs(Math.sin(i*91.7+j*37.3)*43758)%1;g.fillStyle=`hsl(${28+h*5} ${30+h*8}% ${41+h*9}%)`;g.fillRect(i*W/14,(j+(i%3)/3)*Q/4,W/14-1.4,Q/4-1.4)}});
  add(new THREE.PlaneGeometry(X*2,D),lit({map:planks,roughness:.5}),0,.03,-D/2,0,-Math.PI/2);
  const cream='#e9dfcb',char='#2b2c30',oak='#b98d5c',dark='#1b1c1f';
  box(-X-.04,H/2,-D/2,.08,H,D,cream);box(X+.04,H/2,-D/2,.08,H,D,cream);box(0,H/2,-D-.04,X*2,H,.08,char);box(0,H+.04,-D/2,X*2,.08,D,'#3a3733');box(0,(H+3.15)/2,-.03,X*2,H-3.15,.06,char);
  for(const x of[-X+.03,X-.03])box(x,.09,-D/2,.05,.16,D,dark);
  const strip=new THREE.MeshBasicMaterial({color:0xfff0d6});for(const x of[-2.5,2.5])for(const z of[-2.4,-6,-9.4])add(new THREE.BoxGeometry(.12,.05,2.5),strip,x,H-.05,z);

  // clothes, left: a rail of bunnyhugs, more on the wall, a table of folded ones, a mirror and a fitting room
  const hug=new THREE.Shape();hug.moveTo(-.17,.3);hug.quadraticCurveTo(0,.43,.17,.3);[[.33,.17],[.4,-.36],[.27,-.38],[.235,.0],[.235,-.42],[-.235,-.42],[-.235,.0],[-.27,-.38],[-.4,-.36],[-.33,.17]].forEach(p=>hug.lineTo(...p));
  const COL=['#efe9dc','#2c3a4f','#8c3b33','#3f5a49','#caa45a','#5a5560','#d98c78','#1f2126'],n=30,rail=new THREE.InstancedMesh(new THREE.ExtrudeGeometry(hug,{depth:.07,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:1,curveSegments:5}),lit({}),n);
  const M=new THREE.Matrix4(),Qn=new THREE.Quaternion(),V=new THREE.Vector3(),K=new THREE.Vector3(1,1,1),C=new THREE.Color(),UP=new THREE.Vector3(0,1,0);
  for(let i=0;i<n;i++){rail.setMatrixAt(i,M.compose(V.set(-4.08,1.12,-1.55-i*.168),Qn.setFromAxisAngle(UP,Math.sin(i*7.3)*.12),K));rail.setColorAt(i,C.set(COL[(i/4|0)%COL.length]))}rail.frustumCulled=false;R.add(rail);
  box(-4.08,1.56,-3.95,.035,.035,5.2,dark);for(const z of[-1.4,-3.95,-6.5])box(-4.08,.78,z,.035,1.56,.035,dark);
  const print=paint(200,200,2,g=>{g.translate(100,108);g.scale(200,-200);g.fillStyle='#fff';g.beginPath();for(const[i,p]of hug.getPoints(8).entries())i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y);g.fill();g.scale(1/200,-1/200);g.fillStyle='rgba(0,0,0,.13)';g.fillRect(-26,28,52,30);g.beginPath();g.ellipse(0,-58,25,11,0,0,7);g.fill();g.fillStyle='rgba(20,20,22,.85)';g.textAlign='center';g.font='800 12px Arial';g.fillText('SEVEN',0,-14);g.fillText('SUNDAYS',0,0)});
  COL.slice(0,5).forEach((k,i)=>add(new THREE.PlaneGeometry(1,1),lit({map:print,color:k,transparent:true}),-X+.05,2.32,-1.9-i*1.02,Math.PI/2));
  sign('BUNNYHUGS',-X+.05,2.95,-3.95,2.6,.34,Math.PI/2,'#2b2c30');
  box(-2.25,.4,-3.9,1,.8,2,oak);box(-2.25,.82,-3.9,1.06,.05,2.06,'#d6b184');for(let i=0;i<10;i++)for(let j=0;j<2+(i*7%3);j++)box(-2.5+(i%2)*.5,.88+j*.07,-3.06-(i>>1)*.42,.38,.06,.32,COL[(i*3+(j>>1))%COL.length]);
  box(-X+.05,1.35,-7,.06,2,.75,dark);add(new THREE.PlaneGeometry(.65,1.9),new THREE.MeshStandardMaterial({color:0xcfd8dc,metalness:1,roughness:.06}),-X+.1,1.35,-7,Math.PI/2);
  box(-4.2,2.45,-8.45,.7,.06,1.96,dark);for(let i=0;i<9;i++)box(-3.92+(i%2)*.05,1.24,-7.62-i*.21,.06,2.36,.2,i%2?'#7f2f2b':'#943934');sign('FITTING ROOM',-3.86,2.62,-8.45,1.5,.22,Math.PI/2,'#2b2c30');

  // rides, right: the whole line-up in miniature, with the real prices
  box(2.7,.36,-3.7,1.5,.72,3.4,char);box(2.7,.74,-3.7,1.56,.05,3.46,oak);
  const cars=Object.entries(RIDES).filter(([,r])=>r.price);cars.forEach(([k,r],i)=>{const z=-2.32-i*.69,m=createCarMesh(k,k==='sport'?'#e0a52a':k==='muscle'?'#2f6fb0':'#7d1f1c'),q=k==='bus'?.1:.17;m.scale.setScalar(q);m.position.set(2.82,.77,z);m.rotation.y=Math.PI/2;m.traverse(o=>{o.castShadow=false});own(m);R.add(m);sign(r.name,2.03,.86,z,.52,.17,-Math.PI/2,'#22232a','#f3ead8','$'+r.price.toLocaleString('en-CA'))});
  sign('RIDES',X-.05,2.75,-3.7,1.6,.42,-Math.PI/2,'#2b2c30');sign('Keys at the till. Parked out front.',X-.05,2.4,-3.7,2.6,.2,-Math.PI/2,'#5b5148');
  ['#7d1f1c','#d9472b','#e0a52a','#3f7d4e','#2f6fb0','#6b4fa8','#f1ede2','#1d1f24'].forEach((k,i)=>box(X-.03,1.85,-2.5-i*.34,.05,.3,.3,k));sign('PAINT',X-.05,1.52,-3.7,.9,.22,-Math.PI/2,'#2b2c30');

  // Vi-Co cooler
  box(4.12,1.05,-7.9,.8,2.1,2,'#7a4a2b');box(4.1,1.1,-7.9,.8,1.72,1.84,'#fff4dc');for(let j=0;j<4;j++){box(3.72,.32+j*.42,-7.9,.1,.025,1.82,'#c9c2b2');for(let i=0;i<9;i++){box(3.73,.45+j*.42,-7.1-i*.2,.09,.2,.1,'#6b3a1e');box(3.73,.57+j*.42,-7.1-i*.2,.06,.05,.06,'#f4ead6')}}
  add(new THREE.PlaneGeometry(1.84,1.72),new THREE.MeshStandardMaterial({color:0xbfd6de,transparent:true,opacity:.16,roughness:.05}),3.66,1.1,-7.9,-Math.PI/2);sign('COLD VI-CO',3.7,2.26,-7.9,1.7,.3,-Math.PI/2,'#fff4dc','#7a4a2b','$'+VICO);

  // the till
  box(0,.5,-9.75,3.5,1,.62,oak);box(0,1.03,-9.75,3.6,.06,.74,dark);box(.95,1.2,-9.8,.42,.28,.3,char);box(.95,1.4,-9.88,.44,.26,.04,dark);
  box(-.95,1.1,-9.7,.62,.08,.42,'#f3d9d2');for(let i=0;i<6;i++){const o=add(new THREE.TorusGeometry(.055,.03,8,14),lit({color:['#c98a4b','#e79aa8','#5a3524'][i%3]}),-1.13+(i%3)*.18,1.17,-9.8+(i/3|0)*.18,0,Math.PI/2);o.castShadow=false}
  sign('DONUTS FOR THE COPS',-.95,.86,-9.42,1.3,.16,0,'#22232a','#f3ead8');sign('SEVEN SUNDAYS',0,2.55,-D+.02,4.6,.6,0);sign('249 2ND AVE S',0,2.08,-D+.02,1.9,.2,0,'#caa45a');
  sign('OPEN',3.9,2.55,-.02,.8,.3,0,'#ffb36b','#1b1c1f');

  const inst=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),lit({}),blocks.length);blocks.forEach(([x,y,z,w,h,d,k],i)=>{inst.setMatrixAt(i,M.compose(V.set(x,y,z),Qn.identity(),K.set(w,h,d)));inst.setColorAt(i,C.set(k))});inst.frustumCulled=false;R.add(inst);

  // two mannequins in the windows and a clerk
  const person=(look,x,y,z,ry,lod)=>{const q=createCharacter(look,{lod});q.group.position.set(x,y,z);q.group.rotation.y=ry;own(q.group);R.add(q.group);return q};
  const bare={skin:'#d8d2c6',hairStyle:'bald',beard:'none',hat:'none',eyes:'#d8d2c6',name:'Mannequin'};
  box(-3.2,.3,-.75,1.6,.6,.9,oak);box(3.2,.3,-.75,1.6,.6,.9,oak);
  const dolls=[person({...bare,topColor:'#8c3b33',bottomColor:'#2b2c30'},-3.2,.6,-.75,Math.PI-.3,1),person({...bare,body:'f',height:1.7,topColor:'#2c3a4f',bottomColor:'#a89a80'},3.2,.6,-.75,Math.PI+.3,1)];
  const clerk=person({name:'Clerk',skin:'#b67754',hairStyle:'bun',hairColor:'#2a1c17',beard:'none',body:'f',height:1.7,topColor:'#3f5a49',hat:'toque',hatColor:'#caa45a',glasses:'clear'},.15,.03,-10.6,Math.PI,0);
  const anim=new Animator(clerk),idle={mode:'foot',speed:0,vy:0,grounded:true,turn:0,aim:0};

  R.traverse(o=>{o.castShadow=false}); // the building already shades the room
  let swing=0,was=false,quiet=0;
  const U=G.userData;
  U.station=p=>{if(!inside(p.x,p.z))return null;const u=lx(p.x,p.z),v=lz(p.x,p.z);let best=null,m=1;for(const q of STATIONS){const d=Math.hypot(q.x-u,q.z-v)/q.r;if(d<m){m=d;best=q}}return best};
  // Trying clothes on: by the mirror, facing the room, so the outfit camera has space.
  U.mirror=p=>{const u=-2.7,v=-7;p.pos.set(gx+u*c+v*s,p.pos.y,gz-u*s+v*c);p.vel.set(0,0,0);p.heading=Math.atan2(c,s);p.char.group.position.copy(p.pos)};
  U.update=(ctx,dt,head)=>{const p=ctx.player.pos,e=ctx.camera.position,near=Math.hypot(e.x-gx,e.z-gz)<45;R.visible=near;U.pane.visible=!near;if(!near)return;
    let q=Math.hypot(lx(p.x,p.z),lz(p.x,p.z));if(!ctx.player.onFoot)q=9;for(const o of ctx.net.players.values())if(o.pos)q=Math.min(q,Math.hypot(lx(o.pos.x,o.pos.z),lz(o.pos.x,o.pos.z)));
    if(ctx.player.onFoot&&inside(p.x,p.z)&&lz(p.x,p.z)>-4.6)q=0; // the camera trails 3.4 m behind you
    swing+=((q<2.4?1:0)-swing)*(1-Math.exp(-dt*7));U.leaf.forEach((l,i)=>{l.rotation.y=(i?-1:1)*swing*1.45});
    const now=ctx.player.onFoot&&inside(p.x,p.z);quiet-=dt;
    if(now){const u=lx(p.x,p.z),v=lz(p.x,p.z);idle.aim=Math.max(-.8,Math.min(.8,Math.atan2(.15-u,v+10.6)));if(!was&&quiet<=0){quiet=45;ctx.events.emit('say',{text:'Welcome in. Clothes on your left, rides on your right.'})}
      head.angle=1.25;head.intensity=9;head.position.set(e.x,y0+H-.2,e.z);head.target.position.set(p.x,y0+.9,p.z)} // shop light from over your shoulderelse{idle.aim=0;head.angle=.52}
    was=now;anim.update(dt,idle)};
  U.dispose=()=>{clerk.dispose();for(const d of dolls)d.dispose()};
}
