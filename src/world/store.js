import * as THREE from 'three';
import {buildRoom,shopLit,print,level,X0,X1,D,H,DOOR,PORCH,PL} from '../g2/stores/seven.js';import {materials} from '../g2/mat.js';import {Geo} from '../g2/geo.js';import {L} from '../g2/tex.js';
import {createCharacter} from '../people/character.js';
import {Animator} from '../people/anim.js';
import {createCarMesh} from '../vehicles/models.js';
import {RIDES,VICO} from '../game/shop.js';
// Inside Seven Sundays: one real room behind the storefront. Local axes: +x right as seen from the street, +z out to the street, y up from the sidewalk.
const DOOR_H=2.45,WALL=-.06;
// Where you can do something: x, z, reach, then what the key does there.
const STATIONS=[
  {x:-3,z:-4,r:2.7,key:'outfit',label:'V  /  Change outfit'},{x:-3.4,z:-8.4,r:1.9,key:'outfit',label:'V  /  Change outfit'},
  {x:2.6,z:-3.7,r:2.4,key:'shop',part:'rides',label:'B  /  Rides and paint'},{x:2.5,z:-7.9,r:1.6,key:'shop',part:'counter',label:'B  /  Cold Vi-Co'},
  {x:0,z:-9.1,r:2.1,key:'shop',part:'',label:'B  /  Shop'}];
// Solid things: x0, x1, z0, z1.
const SOLID=[[X0-1.5,PL+.05,-.2,WALL],[X0-1.5,-1.2,-1.24,WALL],[PL-.05,-DOOR,PORCH-.1,WALL],[1.25,X1+1,PORCH-.1,WALL],[DOOR,X1+1,PORCH-.1,PORCH+.05], // glass, window stage, porch
  [X0-1,X0,-D,0],[X1,X1+1,-D,0],[X0-1,X1+1,-D-1,-D],
  [X0-1,-3.84,-6.5,-1.3],[X0-1,-3.94,-11.1,-7.68],[-3.02,-1.07,-5.14,-1.96],[2.06,X1+1,-5.38,-2.02],[2.47,X1+1,-8.82,-6.98],[.76,1.74,-6.78,-5.82],[-1.82,1.82,-10.1,-9.4],[-1.82,-1.2,-10.92,-10]];

export function fitOut(G,world,b){
  const c=Math.cos(G.rotation.y),s=Math.sin(G.rotation.y),gx=G.position.x,gz=G.position.z,y0=G.position.y;
  const lx=(x,z)=>(x-gx)*c-(z-gz)*s,lz=(x,z)=>(x-gx)*s+(z-gz)*c;
  const inside=(x,z)=>{const u=lx(x,z),v=lz(x,z);return u>X0-.4&&u<X1&&v<WALL&&v>-D};
  world.room={b,inside,
    // People only (cars are wider than .5): walls, doorway and furniture. True when the room has answered for the building.
    hold(p,r,push){const u=lx(p.x,p.z);if(r>=.5||u>X1+.2||u<X0-.6)return false;const v=lz(p.x,p.z);if(v>.3||v<-D-.3)return false;
      for(const[x0,x1,z0,z1]of SOLID){const x=lx(p.x,p.z),z=lz(p.x,p.z),dx=x-Math.min(x1,Math.max(x0,x)),dz=z-Math.min(z1,Math.max(z0,z)),d=Math.hypot(dx,dz);if(d>=r)continue;let nx,nz,q;
        if(d>1e-5){nx=dx/d;nz=dz/d;q=r-d}else{const e=[x-x0,x1-x,z-z0,z1-z],k=e.indexOf(Math.min(...e));nx=[-1,1,0,0][k];nz=[0,0,-1,1][k];q=e[k]+r}
        push(nx*c+nz*s,-nx*s+nz*c,q)}
      return true},
    open(x,y,z){return Math.abs(lx(x,z))<DOOR-.05&&y<y0+DOOR_H}, // the one hole in the front wall
    ray(ax,ay,az,bx,by,bz,best){const x=lx(ax,az),z=lz(ax,az),dx=lx(bx,bz)-x,dz=lz(bx,bz)-z,y=ay-y0,dy=by-ay;
      const hit=(t,u,v)=>{if(t>0&&t<best&&u>=X0-.01&&u<=X1+.01&&v<=0&&v>=-D)best=t};
      for(const w of[X0,X1]){const t=(w-x)/dx;hit(t,w,z+dz*t)}let t=(-D-z)/dz;hit(t,x+dx*t,-D);t=(H-y)/dy;hit(t,x+dx*t,z+dz*t);return best}};

  const R=new THREE.Group();R.name='store';G.add(R);const M=materials();
  const room=buildRoom({x:gx,y:y0,z:gz,yaw:G.rotation.y});R.add(room);
  // the whole line-up in miniature on the stone display, with the real prices
  const toys=new THREE.Group();R.add(toys);const tg=new Geo(200),cars=Object.entries(RIDES).filter(([,r])=>r.price);cars.forEach(([k,r],i)=>{const z=-2.24-i*2.92/Math.max(1,cars.length-1),m=createCarMesh(k,k==='sport'?'#e0a52a':k==='muscle'?'#2f6fb0':'#7d1f1c'),q=k==='bus'?.075:.125;m.scale.setScalar(q);m.position.set(2.60,.737,z);m.rotation.y=Math.PI/2;toys.add(m);
    const R2=print('ride'+k,300,110,(g,w,h)=>{g.fillStyle='#f6f1e6';g.fillRect(0,0,w,h);g.fillStyle='#24252a';g.textAlign='center';g.textBaseline='middle';g.font=`600 ${h*.36}px "Helvetica Neue",Arial,sans-serif`;g.fillText(r.name,w/2,h*.32,w*.92);g.font=`500 ${h*.30}px "Helvetica Neue",Arial,sans-serif`;g.fillText('$'+r.price.toLocaleString('en-CA'),w/2,h*.72)}),n=.105;tg.m(L.sign,[1,1,1],.5,0);tg.q([2.115,.738,z-n],[2.115,.738,z+n],[2.155,.800,z+n],[2.155,.800,z-n],[-1,.5,0],R2.u0,R2.v0,R2.u1,R2.v1)});
  toys.add(new THREE.Mesh(tg.build(),M.sign));

  // two mannequins in the window and a clerk
  const person=(look,x,y,z,ry,lod)=>{const q=createCharacter(look,{lod});q.group.position.set(x,y,z);q.group.rotation.y=ry;q.mesh.material=shopLit(q.mesh.material);R.add(q.group);return q};
  const bare={skin:'#d8d2c6',hairStyle:'bald',beard:'none',hat:'none',eyes:'#d8d2c6',name:'Mannequin'};
  const dolls=[person({...bare,topColor:'#7a8a5e',bottomColor:'#2b2c30'},-3.72,.2,-.66,Math.PI-.25,1),person({...bare,body:'f',height:1.7,topColor:'#ece6d8',bottomColor:'#46566b'},-1.98,.2,-.52,Math.PI+.2,1)];
  const clerk=person({name:'Clerk',skin:'#b67754',hairStyle:'bun',hairColor:'#2a1c17',beard:'none',body:'f',height:1.7,topColor:'#3f5a49',hat:'toque',hatColor:'#caa45a',glasses:'clear'},.15,.01,-10.6,Math.PI,0);
  const anim=new Animator(clerk),idle={mode:'foot',speed:0,vy:0,grounded:true,turn:0,aim:0};

  R.traverse(o=>{o.castShadow=o.name==='shade'}); // one plain box shades the room
  let swing=0,was=false,quiet=0,night=0,eye=0;
  const U=G.userData;
  // by day the lamps only have to hold their own against the street; your eye opens up once you are in
  const light=()=>{level.lamp.value=.68+.42*eye*(1-night)+.55*night;level.day.value=(1-night)*(1+.25*eye);level.warm.value=night};U.night=n=>{night=n;light()};light();
  U.station=p=>{if(!inside(p.x,p.z))return null;const u=lx(p.x,p.z),v=lz(p.x,p.z);let best=null,m=1;for(const q of STATIONS){const d=Math.hypot(q.x-u,q.z-v)/q.r;if(d<m){m=d;best=q}}return best};
  // Trying clothes on: by the mirror, facing the room, so the outfit camera has space.
  U.mirror=p=>{const u=-2.7,v=-7;p.pos.set(gx+u*c+v*s,p.pos.y,gz-u*s+v*c);p.vel.set(0,0,0);p.heading=Math.atan2(c,s);p.char.group.position.copy(p.pos)};
  U.update=(ctx,dt,head)=>{const p=ctx.player.pos,e=ctx.camera.position,far=Math.hypot(e.x-gx,e.z-gz),near=far<60;R.visible=near;U.pane.visible=!near;if(!near){if(was){was=false;head.angle=.52}return}
    const cam=inside(e.x,e.z)?1:0;toys.visible=far<26;if(eye!==cam){eye+=(cam-eye)*(1-Math.exp(-dt*3));if(Math.abs(eye-cam)<.01)eye=cam;light()}
    let q=Math.hypot(lx(p.x,p.z),lz(p.x,p.z));if(!ctx.player.onFoot)q=9;for(const o of ctx.net.players.values())if(o.pos)q=Math.min(q,Math.hypot(lx(o.pos.x,o.pos.z),lz(o.pos.x,o.pos.z)));
    if(ctx.player.onFoot&&inside(p.x,p.z)&&lz(p.x,p.z)>-5.2)q=0; // the camera trails 3.4 m behind you
    swing+=((q<2.6?1:0)-swing)*(1-Math.exp(-dt*7));U.leaf.forEach((l,i)=>{l.rotation.y=(i?1:-1)*swing*1.5});
    const now=ctx.player.onFoot&&inside(p.x,p.z);quiet-=dt;
    if(now){const u=lx(p.x,p.z),v=lz(p.x,p.z);idle.aim=Math.max(-.8,Math.min(.8,Math.atan2(.15-u,v+10.6)));if(!was&&quiet<=0){quiet=45;ctx.events.emit('say',{text:'Welcome in. Clothes on your left, rides on your right.'})}
      head.angle=1.25;head.intensity=9;head.position.set(e.x,y0+H-.2,e.z);head.target.position.set(p.x,y0+.9,p.z)} // shop light from over your shoulder
    else{idle.aim=0;if(was)head.angle=.52}
    was=now;anim.update(dt,idle)};
  U.dispose=()=>{clerk.dispose();for(const d of dolls)d.dispose();room.userData.dispose()};
}
