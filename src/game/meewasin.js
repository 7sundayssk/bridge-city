// Meewasin X at Kinsmen Park: the canteen and washroom building is the way in. The games are their own page (data/meewasin-x.html), shown over the city.
import * as THREE from 'three';
import {Geo} from '../g2/geo.js';
import {materials} from '../g2/mat.js';
import {L} from '../g2/tex.js';
const SITE=426;                                   // the washroom building's number on the map
const FACE={x:726.5,z:-471.9,turn:-.03};          // middle of its south wall, the one on the path
const DOOR={x:726.5,z:-469.6};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function board(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return new THREE.MeshStandardMaterial({map:t,emissiveMap:t,emissive:0xffffff,emissiveIntensity:.15,roughness:.6})}
export class Meewasin{
  constructor(ctx){
    this.ctx=ctx;this.inside=false;this.moving=false;this.night=-1;
    this.front();ctx.hud.poi.push({name:'Meewasin X',...DOOR});
    addEventListener('message',e=>{if(!this.frame||e.source!==this.frame.contentWindow)return;if(e.data==='meewasin-x:ready')this.back.hidden=true;else if(e.data==='meewasin-x:exit')this.leave()});
  }
  // sign, doors and canteen window on the plain building
  front(){
    const {world,scene}=this.ctx,g=this.group=new THREE.Group();g.name='meewasin';g.position.set(FACE.x,world.d.bld[SITE].y0,FACE.z);g.rotation.y=FACE.turn;
    const mat=(color,o)=>new THREE.MeshStandardMaterial({color,roughness:.7,...o}),dark=mat('#141c28'),steel=1,glass=2,G=new Geo();G.gy=0;
    const box=(w,h,d,x,y,z,m)=>{if(m===steel||m===dark){m===steel?G.m(L.seam,[.42,.44,.46]):G.m(L.panel,[.012,.018,.030]);G.wear=m===dark?.2:0;G.bbox(x,y-h/2,z,w,h,d,Math.min(.025,w*.2,h*.2,d*.3));G.wear=0;return}
      if(m===glass){const X=x-w/2,Y=y-h/2,Z=z+d/2,n=w>2?3:1;G.box(x,Y,z,w,h,d*.6);for(let i=0;i<n;i++){const a=X+w*i/n+.03,b=X+w*(i+1)/n-.03;G.m(L.glass,[1,.96,.88],.25,0);G.seed=Geo.room(3,.3+i*.2);G.pane([a,Y+.05,Z],[b,Y+.05,Z],[b,Y+h-.05,Z],[a,Y+h-.05,Z],[0,0,1])}return}
      const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;g.add(o);return o};
    const sign=board(2048,384,(c,w,h)=>{c.fillStyle='#101927';c.fillRect(0,0,w,h);c.fillStyle='#ff5a1f';c.fillRect(0,h-26,w,26);c.font='italic 900 250px "Arial Black",Arial,sans-serif';c.textBaseline='middle';c.fillStyle='#fff';const a=c.measureText('MEEWASIN ').width,b=c.measureText('X').width,k=Math.min(1,(w-140)/(a+b));c.setTransform(k,0,0,1,(w-(a+b)*k)/2,0);c.fillText('MEEWASIN ',0,h/2-4);c.fillStyle='#ff5a1f';c.fillText('X',a,h/2-4)});
    const menu=board(512,256,(c,w,h)=>{c.fillStyle='#23303f';c.fillRect(0,0,w,h);c.fillStyle='#fff';c.textAlign='center';c.font='800 84px Arial,sans-serif';c.fillText('CANTEEN',w/2,104);c.font='600 46px Arial,sans-serif';c.fillStyle='#ffce8a';c.fillText('Fries  Pop  Ice cream',w/2,190)});
    const wash=board(512,160,(c,w,h)=>{c.fillStyle='#1d5fa8';c.fillRect(0,0,w,h);c.fillStyle='#fff';c.textAlign='center';c.font='800 72px Arial,sans-serif';c.fillText('WASHROOMS',w/2,106)});
    const stripes=board(512,64,(c,w,h)=>{for(let i=0;i<8;i++){c.fillStyle=i%2?'#fff':'#ff5a1f';c.fillRect(i*64,0,64,h)}});stripes.emissiveIntensity=0;stripes.side=THREE.DoubleSide;
    box(8,1.5,.3,0,4.75,.2,[dark,dark,dark,dark,sign,dark]);for(const x of[-3,3])box(.14,1.2,.14,x,3.75,.12,steel);
    box(3.2,3,.36,0,1.5,.16,dark);for(const s of[-1,1]){box(1.3,2.5,.06,s*.7,1.3,.36,glass);box(.06,1,.1,s*.14,1.25,.43,steel)}
    box(3.1,1.7,.3,4.35,1.95,.15,dark);box(2.7,1.3,.06,4.35,2,.32,glass);box(3.3,.1,.8,4.35,1.08,.45,steel);box(2.3,.7,.1,4.35,3.35,.2,[dark,dark,dark,dark,menu,dark]);
    const aw=new THREE.Mesh(new THREE.PlaneGeometry(3.4,1.25),stripes);aw.position.set(4.35,2.78,.72);aw.rotation.x=-1.05;aw.castShadow=true;g.add(aw);
    box(2.3,.7,.1,-4.35,3.35,.2,[dark,dark,dark,dark,wash,dark]);
    {const m=new THREE.Mesh(G.build(),materials().arch);m.castShadow=m.receiveShadow=true;g.add(m)}
    this.lit=[[sign,.15,2.6],[menu,.1,2],[wash,.1,2]];scene.add(g);
  }
  page(){const {ctx}=this,h=ctx.hour,tod=ctx.night>.5?'night':h<8.5||h>17?'golden':'day';return`meewasin-x.html?from=bridge&season=${ctx.settings.season}&tod=${tod}`}
  async enter(){
    const {ctx}=this;if(this.inside||this.moving||ctx.player.vehicle||ctx.player.mount||ctx.player.transition)return false;
    this.moving=true;ctx.input.setBlocked(true);await ctx.home.black(true);
    const box=this.box=document.createElement('div');box.style.cssText='position:fixed;inset:0;z-index:70;background:#0b111a';
    const f=this.frame=document.createElement('iframe');f.title='Meewasin X';f.allow='gamepad; autoplay; fullscreen';f.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:0';f.onload=()=>f.contentWindow?.focus();f.src=this.page();
    // a way out until the games are up and show their own
    const b=this.back=document.createElement('button');b.textContent='Back to Bridge City';b.style.cssText='position:absolute;left:16px;top:calc(16px + env(safe-area-inset-top));padding:12px 18px;border:0;border-radius:8px;background:#ffce8a;color:#141826;font:700 16px system-ui;touch-action:manipulation';b.onclick=()=>this.leave();
    box.append(f,b);document.body.append(box);
    this.inside=true;ctx.menuOpen=true;ctx.hud.root.hidden=true;ctx.audio.ac?.suspend();
    this.moving=false;ctx.home.black(false);return true;
  }
  async leave(){
    const {ctx}=this;if(!this.inside||this.moving)return;this.moving=true;await ctx.home.black(true);
    this.box.remove();this.box=this.frame=this.back=null;this.inside=false;ctx.menuOpen=false;ctx.input.setBlocked(false);ctx.hud.root.hidden=false;ctx.audio.ac?.resume();focus();
    ctx.player.heading=Math.PI;ctx.followCam.started=false;this.moving=false;ctx.home.black(false);
  }
  update(){ // called every frame out in the city
    const {ctx}=this,p=ctx.player.pos,d=Math.hypot(p.x-DOOR.x,p.z-DOOR.z);this.group.visible=d<900;
    if(Math.abs(this.night-ctx.night)>.02){this.night=ctx.night;for(const[m,a,b]of this.lit)m.emissiveIntensity=a+(b-a)*ctx.night}
    if(d<3.2&&ctx.player.onFoot&&!ctx.player.mount&&!ctx.player.transition&&!ctx.missions.prompt){ctx.missions.prompt='G  /  Enter Meewasin X';if(ctx.input.pressed('interact'))this.enter()}
  }
}
