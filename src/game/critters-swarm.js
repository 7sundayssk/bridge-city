import * as THREE from 'three';
import {CatHerd} from './critters-cat.js';
import {Cats} from './critters-cats.js';
const {sin,cos,atan2,hypot,min,max,abs,PI,random}=Math,CLING=16;
// Kick three cats and the cats come for you themselves. They only stop when you are out cold; you wake up in rags, for good.
export class Swarm{
  constructor(cr){this.cr=cr;this.ctx=cr.ctx;this.on=false;this.phase='';this.kicks=0;const n=this.ctx.settings.quality==='low'?26:44;this.herd=new CatHerd(this.ctx.scene,n);this.goal={x:0,z:0};
    this.list=Array.from({length:n},(_,i)=>this.herd.make({id:i,pos:new THREE.Vector3(),h:0,speed:0,act:'run',coat:i%8,seed:random()*.97,eye:random(),scale:1.15+random()*.35,stuck:0,cling:-1,pace:7.6+random()*1.8,a:random()*2*PI,on:true}));
    this.herd.begin(0,0);this.herd.end();this.ctx.events.on('knockout',()=>{if(this.on)this.phase='down'})}
  // counts a kick; true once the third one has landed
  kick(){if(this.on)return true;if(++this.kicks<3)return false;this.start();return true}
  start(){this.kicks=0;this.on=true;this.phase='hunt';this.time=this.carT=this.yowl=0;const p=this.ctx.player,o=p.vehicle?.pos??p.pos;for(const c of this.list){c.cling=-1;this.put(c,o,12,30)}}
  end(){this.on=false;this.phase='';this.herd.begin(0,0);this.herd.end()}
  // called by the main loop right after a knockout respawn
  respawned(){if(this.phase!=='down')return;this.end();this.ctx.player.maul();this.ctx.events.emit('toast',{text:'The cats did this to you',sub:'Scratches and rags. This is your look now'})}
  put(c,o,lo,hi){const w=this.ctx.world;for(let k=0;k<12;k++){const a=random()*2*PI,r=lo+random()*(hi-lo),x=o.x+cos(a)*r,z=o.z+sin(a)*r,y=w.heightAt(x,z);if(k<11&&(w.surfaceAt(x,z)==='water'||w.collide({x,y,z},.3,y)))continue;c.pos.set(x,y,z);c.h=atan2(o.x-x,z-o.z);c.speed=c.sp=c.stuck=c.tilt=c.pitch=0;return}}
  update(dt){if(!this.on)return;const{ctx,cr}=this,p=ctx.player,v=p.vehicle,o=v?.pos??p.pos,foot=p.onFoot&&!p.transition;this.time+=dt;
    // a friend helped you up before the respawn: the cats let it go
    if(this.phase==='down'&&p.health>0){this.end();return}
    let held=0,near=0;const used=new Set();for(const c of this.list)if(c.cling>=0){if(foot)used.add(c.cling);else c.cling=-1}
    for(const c of this.list){
      if(c.cling>=0){held++;const k=c.cling,a=k*2.4+this.time*.5,flat=p.health<=0||p.floored&&p.stun>0,y=flat?.12+(k%3)*.13:.25+(k%6)*.22*p.look.height/1.82,r=flat?.25+(k%4)*.18:.34;c.speed=0;c.act=(this.time*3+k|0)%2?'hiss':'run';c.gape=.8;c.tilt=0;c.pitch=flat?.3:1.2;c.pos.set(p.pos.x+cos(a)*r,p.pos.y+y+sin(this.time*17+k)*.03,p.pos.z+sin(a)*r);c.h=atan2(p.pos.x-c.pos.x,c.pos.z-p.pos.z);continue}
      c.pitch=0;c.gape=max(0,(c.gape||0)-dt*2);let d=hypot(c.pos.x-o.x,c.pos.z-o.z);if(d>45||c.stuck>1.5){this.put(c,o,v?22:10,v?34:22);d=hypot(c.pos.x-o.x,c.pos.z-o.z)}
      if(d<4)near++;
      if(foot&&d<1.1&&used.size<CLING){for(let k=0;k<CLING;k++)if(!used.has(k)){used.add(k);c.cling=k;break}continue}
      // spare cats circle the pile
      const r=foot?(used.size>=CLING?1.7:0):2.2;c.a+=dt*1.6;this.goal.x=o.x+cos(c.a)*r;this.goal.z=o.z+sin(c.a)*r;c.act=d<3&&r&&c.id%3===0?'hiss':'run';Cats.prototype.go.call(this,c,this.goal,v?c.pace+4:c.pace,dt,9)}
    if((this.yowl-=dt)<=0){this.yowl=.35+random()*.5;const c=this.list[random()*this.list.length|0];cr.voice(random()<.5?'yowl':'hiss',c.pos,{cat:c})}
    if(this.phase==='down')return;
    if(held){p.damage(min(34,3+held*2.4)*dt);p.vel.multiplyScalar(Math.exp(-held*.5*dt));if(held>=6){if(!p.floored||!(p.stun>0))cr.fx.banner('CAT MASSACRE');p.stun=max(p.stun,.25);p.floored=true}
      if(random()<dt*14){cr.fx.puffs(p.pos.x,p.pos.y+.7,p.pos.z,2,.35);cr.fx.stars(p.pos.x,p.pos.y+1,p.pos.z,1)}if(ctx.followCam)ctx.followCam.shake=max(ctx.followCam.shake,.04)}
    // sitting still in a car does not help
    if(v&&near>=4&&abs(v.speed||0)<2){if((this.carT+=dt)>1.4){this.carT=0;p.exit();ctx.events.emit('toast',{text:'The cats got the door open',sub:'You should not have kicked three'})}}else this.carT=0}
  draw(dt){if(!this.on)return;const h=this.herd,c=this.ctx.camera.position;h.begin(c.x,c.z);for(const a of this.list)if(hypot(a.pos.x-c.x,a.pos.z-c.z)<100)h.draw(a,dt,this.time);h.end()}
}
