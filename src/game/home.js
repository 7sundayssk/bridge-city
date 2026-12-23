// The house you can walk into. Outside it stands on its lot in the city; inside it is its own scene (src/house/model.js).
import * as THREE from 'three';
import {buildHouse} from '../house/model.js';
import {Hangout} from './hangout.js';
const LOT=35660;                       // building number on the map
const OX=6924.6,OZ=-2870.7;            // house metres to city metres: x = OX - z, z = OZ + x
const INSIDE=[3.95,.55,-9.0,0,-.03];   // just inside the front door, looking in
const WALK=[3.1,-2.4];                 // front walk, house metres
const toCity=(x,z)=>[OX-z,OZ+x];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
export class Home{
  constructor(ctx){
    this.ctx=ctx;this.house=null;this.inside=false;this.moving=false;this.near=false;this.night=-1;
    const [x,z]=toCity(...WALK);this.door={x,z};
    const [dx,dz]=toCity(3.95,-5.2);this.step={x:dx,z:dz};
    this.phone=matchMedia('(pointer:coarse)').matches;
    this.fade=document.createElement('div');this.fade.style.cssText='position:fixed;inset:0;z-index:60;background:#120e0c;color:#ffe6cc;display:grid;place-items:center;font:600 16px system-ui;opacity:0;pointer-events:none;transition:opacity .3s';document.body.append(this.fade);
    this.hang=new Hangout(ctx,this);
    ctx.hud.poi.push({name:'The hangout',x,z});
    const go=document.createElement('button');go.className='gohome';go.textContent='Go to the hangout';go.onclick=()=>{ctx.hud.open('play');this.enter()};ctx.hud.root.querySelector('.sheet .actions').append(go);
  }
  // before the city is drawn: the plain box on this lot is never built
  static clearLot(world){const b=world.d.bld[LOT];if(!b)return;b.skip=true;b.k=9; // 9 = no yard shrubs from the map
    const g=toCity(8.5,0),w=toCity(3.3,-4.7),e=toCity(3.3,8.6);b.drv=[g[0],g[1],6915.4,g[1],6.8,w[0],w[1],e[0],e[1]]}
  // a way in from the title screen
  onMenu(menu){const a=menu?.element?.querySelector('.title .actions');if(!a)return;const b=document.createElement('button');b.className='gohome';b.textContent='Go to the hangout';b.onclick=()=>{menu.start();this.enter()};a.append(b)}
  build(){
    return this.making??=(async()=>{
      const {ctx}=this;const h=await buildHouse({R:ctx.renderer,post:ctx.post,phone:this.phone,pause:()=>wait(0)});
      const b=ctx.world.d.bld[LOT];h.city.position.set(OX,b?b.y0:ctx.world.terrain(OX+8,OZ+6),OZ);h.city.rotation.y=-Math.PI/2;
      this.house=h;ctx.scene.add(h.city);this.dress();this.hang.place(h);return h})().catch(e=>{this.making=null;throw e})
  }
  dress(){const h=this.house,w=this.ctx.settings.season==='winter';if(!h||this.inside)return;h.setXmas(w);h.city.traverse(o=>{if(o.userData.snow===undefined)o.userData.snow=o.material===h.snow;if(o.userData.snow)o.visible=w});this.season=this.ctx.settings.season;this.night=-1}
  async black(on,text=''){this.fade.textContent=text;this.fade.style.opacity=on?1:0;await wait(on?320:60)}
  async enter(){
    const {ctx}=this;if(this.inside||this.moving||ctx.player.vehicle||ctx.player.transition)return false;
    this.moving=true;ctx.input.setBlocked(true);
    try{
      await this.black(true,this.house?'':'Finding the keys');const h=await this.build();
      const w=ctx.settings.season==='winter';h.enter(INSIDE,ctx.hour,()=>this.leave());h.setXmas(w);h.yard(w);
      this.inside=true;ctx.menuOpen=true;ctx.hud.root.hidden=true;this.hang.open();
      h.tick(performance.now(),.016);
    }catch(e){console.error('home',e);ctx.input.setBlocked(false);ctx.hud.toast('The door is stuck','Try again in a moment')}
    this.moving=false;this.black(false);return this.inside
  }
  async leave(){
    const {ctx,house}=this;if(!this.inside||this.moving)return;this.moving=true;await this.black(true);
    this.hang.close();house.exit(ctx.settings.season==='winter');this.inside=false;ctx.menuOpen=false;ctx.input.setBlocked(false);ctx.hud.root.hidden=false;this.dress();
    ctx.camera.aspect=innerWidth/innerHeight;ctx.camera.fov=58;ctx.camera.updateProjectionMatrix();
    const p=ctx.player,hp=p.health;p.respawn(this.door.x,this.door.z);p.health=hp;p.heading=Math.PI/2;ctx.followCam.started=false;ctx.settle(this.door.x,this.door.z);
    this.moving=false;this.black(false)
  }
  // game controller: sticks walk and look, A or Y uses what is in front, X lights, B closes the board, Start leaves
  pad(dt){
    let p=null;try{p=[...(navigator.getGamepads?.()??[])].find(q=>q?.connected!==false&&q)}catch{}
    const h=this.house,g=this.hang;if(!p){if(this.padMove){h.joy([0,0]);this.padMove=false}this.padWas=null;return}
    const dead=v=>Math.abs(v)>.16?Math.sign(v)*(Math.abs(v)-.16)/.84:0,ax=[0,1,2,3].map(i=>dead(p.axes[i]??0)),on=[0,1,2,3,9].map(i=>!!p.buttons[i]?.pressed),was=this.padWas??on;this.padWas=on;
    if(on.some(Boolean)||ax.some(Boolean))g.padOn=true;
    const hit=i=>on[i]&&!was[i],board=g.boardOpen;
    if(board){if(hit(1)||hit(4))g.act('shut')}else{
      if(hit(0)||hit(3))g.use();else if(hit(2))g.act('lights');else if(hit(4)){this.leave();return}
      const s=this.ctx.settings.sensitivity??1;h.me.yaw-=ax[2]*2.6*dt*s;h.me.pitch=Math.max(-1.35,Math.min(1.35,h.me.pitch-ax[3]*1.9*dt*s));
    }
    const mv=!board&&(ax[0]||ax[1]);if(mv||this.padMove)h.joy(mv?[ax[0],ax[1]]:[0,0]);this.padMove=!!mv;
  }
  tick(now,forced){this.pad(forced||this.house.dt||.016);this.house.tick(now,forced);this.hang.update(forced||this.house.dt)}
  update(dt){ // called every frame out in the city
    const {ctx}=this,p=ctx.player.pos,d=Math.hypot(p.x-this.step.x,p.z-this.step.z);
    this.hang.update(dt);
    if(d<450&&!this.making)this.build().catch(e=>console.error('home',e));
    if(!this.house)return;
    this.house.city.visible=d<900;
    if(this.season!==ctx.settings.season)this.dress();
    if(Math.abs(this.night-ctx.night)>.02){this.night=ctx.night;this.house.cityNight(ctx.night)}
    this.near=d<4&&ctx.player.onFoot&&!ctx.player.transition;
    if(this.near&&!ctx.missions.prompt){ctx.missions.prompt='G  /  Go inside';if(ctx.input.pressed('interact'))this.enter()}
  }
}
