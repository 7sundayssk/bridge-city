import * as THREE from 'three';
import {texture,uv,positionWorld,vec2,vec3,float,mix,smoothstep,normalMap,mx_noise_float} from 'three/tsl';
import {MeshStandardNodeMaterial} from 'three/webgpu';import {alb,nrm,L} from '../g2/tex.js';import {U} from '../g2/env.js';
// RAMPS: stunt kickers in clear open spots (sites found with tools/ramp-sites.mjs: 60 m run-up, 95 m landing).
// x,z = middle of the low edge; h = heading you drive up it.
const SMALL={L:10,W:6.4,H:2},BIG={L:16,W:8,H:4.6};
export const RAMPS=[
  {x:-391,z:496,h:2.749,...SMALL},{x:-427,z:580,h:3.534,...BIG},{x:-523,z:400,h:3.534,...BIG}, // near the shop, over streets
  {x:188,z:544,h:3.927,...SMALL},{x:778,z:-554,h:2.356,...SMALL},{x:742,z:-206,h:4.712,...BIG},
  {x:1524,z:-568,h:1.178,...BIG},{x:7010,z:-2302,h:.393,...SMALL},{x:6440,z:-2600,h:0,...BIG}
];
// Speed straight into the ground, m/s. Under SAFE is free, DEAD and over is the end.
export const SAFE=15,DEAD=20.5;
const rise=(r,a)=>r.H*(a/r.L)**1.5;
export function installRamps(world){
  for(const r of RAMPS){r.s=Math.sin(r.h);r.c=Math.cos(r.h);r.R=Math.hypot(r.L,r.W/2)+3}
  world.ramps=RAMPS;
  const near=(x,z)=>RAMPS.find(r=>Math.abs(x-r.x)<r.R&&Math.abs(z-r.z)<r.R);
  const along=(r,x,z)=>(x-r.x)*r.s-(z-r.z)*r.c,across=(r,x,z)=>(x-r.x)*r.c+(z-r.z)*r.s;
  const top=(x,z)=>{const r=near(x,z);if(!r)return null;const a=along(r,x,z);return a>=0&&a<=r.L&&Math.abs(across(r,x,z))<=r.W/2?world.terrain(x,z)+rise(r,a):null};
  const {heightAt,surfaceAt,collide}=world;
  world.heightAt=function(x,z,y){const h=heightAt.call(this,x,z,y),t=top(x,z);return t!==null&&t>h&&(y===undefined||t<y+1.3)?t:h};
  world.surfaceAt=function(x,z,y){return top(x,z)!==null?'sidewalk':surfaceAt.call(this,x,z,y)};
  // The two sides and the tall back edge are solid from outside. `rider` is a vehicle already on a ramp: nothing stops it leaving.
  world.collide=function(p,r,y=p.y){
    let hit=collide.call(this,p,r,y);const k=near(p.x,p.z);if(!k)return hit;
    const v=world.rampRider?.();if(v&&Math.abs(v.pos.x-p.x)+Math.abs(v.pos.z-p.z)<14&&top(v.pos.x,v.pos.z)!==null)return hit;
    const a=along(k,p.x,p.z),b=across(k,p.x,p.z),ca=Math.min(k.L,Math.max(0,a)),cb=Math.min(k.W/2,Math.max(-k.W/2,b));
    const da=a-ca,db=b-cb,d=Math.hypot(da,db);
    if(d<1e-6||d>=r||a<0||this.terrain(p.x,p.z)+rise(k,ca)-(y??-1e9)<.3)return hit;
    const nx=(da*k.s+db*k.c)/d,nz=(-da*k.c+db*k.s)/d,depth=r-d;p.x+=nx*depth;p.z+=nz*depth;
    if(!hit||depth>hit.depth){hit=this._cr||(this._cr={});hit.nx=nx;hit.nz=nz;hit.depth=depth;hit.kind='building'}
    return hit;
  };
}
function paint(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
// plywood and planks from the scanned wood, paint worn through where tyres and boots have been, frost on top in winter
function boards(map,deck){
  const m=new MeshStandardNodeMaterial({side:deck?THREE.FrontSide:THREE.DoubleSide}),u=uv(),p=texture(map,u),g=deck?vec2(u.y.mul(6),u.x.mul(3)):u.mul(1.1);
  const w=alb(g,float(L.wood)),n=nrm(g,float(L.wood)),big=mx_noise_float(positionWorld.mul(1.7)),fine=mx_noise_float(positionWorld.mul(11));
  const track=deck?smoothstep(.13,.04,u.x.sub(.5).abs().sub(.2).abs()).mul(.35):smoothstep(.5,0,u.y).mul(.3),wear=smoothstep(.28,-.12,big.mul(.5).add(fine.mul(.4)).add(.42).sub(track)).mul(.85);
  const row=deck?smoothstep(0,.035,u.y.mul(20).fract()).mul(smoothstep(1,.965,u.y.mul(20).fract())).mul(.72).add(.28):float(1),ice=deck?U.snow.mul(smoothstep(-.1,.35,big.add(fine.mul(.4)).sub(track))).mul(.8):float(0);
  const wood=w.rgb.mul(vec3(.52,.42,.32)).mul(big.mul(.22).add(.9));
  m.colorNode=mix(mix(wood,p.rgb.mul(fine.mul(.12).add(.86)),p.a.mul(wear.oneMinus())).mul(row),vec3(.72,.77,.84),ice);
  m.roughnessNode=mix(n.b.clamp(.55,.95),float(.5),p.a.mul(wear.oneMinus()).mul(.7)).sub(U.wet.mul(.18));m.normalNode=normalMap(vec3(n.xy,1),vec2(1));return m}
export class Ramps{
  constructor(ctx){
    this.ctx=ctx;const {world,scene}=ctx;world.rampRider=()=>ctx.player.vehicle;
    const deck=paint(256,512,(g,w,h)=>{
      g.clearRect(0,0,w,h); // clear = bare boards
      g.strokeStyle='#ffd21f';g.lineWidth=26;g.lineJoin='miter';for(const y of[150,280,410]){g.beginPath();g.moveTo(62,y+48);g.lineTo(w/2,y-18);g.lineTo(w-62,y+48);g.stroke()}
      g.fillStyle='#f4f1e8';g.fillRect(0,0,w,20);g.fillStyle='#d8341c';for(let x=0;x<w;x+=64)g.fillRect(x,0,32,20)});
    const side=paint(128,128,(g,w,h)=>{g.fillStyle='#f4f1e8';g.fillRect(0,0,w,h);g.fillStyle='#d8341c';for(let i=-1;i<2;i++){g.beginPath();g.moveTo(i*w,h);g.lineTo(i*w+w/2,h);g.lineTo(i*w+w*1.5,0);g.lineTo(i*w+w,0);g.fill()}});
    side.wrapS=side.wrapT=THREE.RepeatWrapping;
    const mats=[boards(deck,true),boards(side,false)];
    for(const r of RAMPS){
      const pos=[],uv=[],idx=[],n=14,m=4,g=new THREE.BufferGeometry();
      const at=(a,b,up)=>{const x=r.x+r.s*a+r.c*b,z=r.z-r.c*a+r.s*b;return pos.push(x-r.x,world.terrain(x,z)+up,z-r.z)/3-1};
      for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){const a=r.L*i/n;at(a,r.W*(j/m-.5),rise(r,a)+.02);uv.push(j/m,i/n)}
      for(let i=0;i<n;i++)for(let j=0;j<m;j++){const k=i*(m+1)+j;idx.push(k,k+1,k+m+1,k+1,k+m+2,k+m+1)}
      const deckN=idx.length;
      const wall=(p,q,ua,ub)=>{const k=at(p[0],p[1],-.4);at(q[0],q[1],-.4);at(p[0],p[1],rise(r,p[0]));at(q[0],q[1],rise(r,q[0]));
        uv.push(ua/2,-.2,ub/2,-.2,ua/2,rise(r,p[0])/2,ub/2,rise(r,q[0])/2);idx.push(k,k+1,k+2,k+1,k+3,k+2)};
      for(const b of[-r.W/2,r.W/2])for(let i=0;i<n;i++)wall([r.L*i/n,b],[r.L*(i+1)/n,b],r.L*i/n,r.L*(i+1)/n);
      wall([r.L,-r.W/2],[r.L,r.W/2],0,r.W);
      g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);
      g.addGroup(0,deckN,0);g.addGroup(deckN,idx.length-deckN,1);g.computeVertexNormals();
      const o=new THREE.Mesh(g,mats);o.position.set(r.x,0,r.z);o.castShadow=o.receiveShadow=true;o.name='ramp';scene.add(o);
    }
    ctx.events.on('land',e=>this.land(e));
  }
  land({vehicle:v,impact}){
    const p=this.ctx.player;if(v!==p.vehicle||impact<=SAFE)return;
    if(impact<DEAD){p.fall((impact-SAFE)/(DEAD-SAFE)*100);return}
    v.damage(Math.max(0,v.health-6)); // smashed, but it still runs when you come back for it
    p.fall(100);
  }
}
