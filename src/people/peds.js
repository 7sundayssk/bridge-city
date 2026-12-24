import * as THREE from 'three';
import {Grid,ringBox} from '../core/data.js';
import {createCharacter,randomLook} from './character.js';
import {Animator} from './anim.js';
import {Fauna} from './fauna.js';

const {sin,cos,hypot,atan2,abs}=Math,clamp=THREE.MathUtils.clamp;
const dist2=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
const empty=[];

export class Peds {
  constructor(ctx){
    this.ctx=ctx;this.rng=ctx.rng??Math.random;this.list=[];this.pool=[];this.near=[];
    this.paths=ctx.world.walks??{nodes:[],edges:[]};this.time=this.cooldown=0;
    this.lights=new Map();this.origin=new THREE.Vector3(Infinity,0,0);
    this.fauna=new Fauna(ctx);this.geese=this.fauna.birds;
    this.sources=[];this.refresh(ctx.player?.pos??new THREE.Vector3());
    for(let i=0;i<50;i++){
      const look=this.dress(ctx.settings?.season),low=createCharacter(look,{lod:1});
      const p={id:i,pos:new THREE.Vector3(),heading:0,vel:new THREE.Vector3(),look,low,char:low,
        name:look.name,anim:new Animator(low),slot:null,pace:.89+this.rng()*.82,speed:0,
        pause:0,phone:i%8===1,dog:i%12===0,down:0,angry:0,flee:0,scareX:0,scareZ:0,
        state:{mode:'foot',grounded:true,speed:0,turn:0,vy:0},talk:0,tick:0};
      p.anim.time=8*this.rng();p.anim.phase=this.rng();ctx.scene.add(low.group);
      this.spawn(p,true);this.list.push(p);
    }
    for(let i=0;i<6;i++){
      const char=createCharacter(this.list[i].look);char.group.visible=false;ctx.scene.add(char.group);
      this.pool.push({char,owner:null});
    }
    this.offSettings=ctx.events?.on('settings',e=>{
      if(e?.key!=='season')return;
      for(const p of this.list){
        const outfit=this.dress(e.value);
        const l=p.look;
        l.top=outfit.top;l.topColor=outfit.topColor;l.bottomColor=outfit.bottomColor;l.bottom=outfit.bottom;l.shoes=outfit.shoes;l.hat=outfit.hat;
        p.low.setLook(l);
        if(p.slot)p.char.setLook(l);
      }
    });
    this.offCrime=ctx.events?.on('crime',e=>{
      if(!e)return;
      for(const p of this.list)if(dist2(p.pos,e)<24*24&&!p.angry)this.scare(p,e,5);
    });
    this.offDriver=ctx.events?.on('ejectDriver',e=>this.eject(e));
  }
  // a look nobody else of the last twenty wears: neither the same coat in the same colour nor the same hair over the same coat
  dress(season){
    const seen=this.seen??=[];let l;
    for(let k=0;k<12;k++){l=randomLook(this.rng,season);if(!seen.some(o=>o.top===l.top&&(o.topColor===l.topColor||o.hairStyle===l.hairStyle&&o.hairColor===l.hairColor)))break;}
    seen.push(l);if(seen.length>20)seen.shift();return l;
  }
  refresh(center){
    this.origin.copy(center);this.sources.length=0;
    const place=this.ctx.world.placeName?.(center.x,center.z);this.quota=!place?50:/Downtown|Central Business/.test(place)?50:/Nutana|City Park|Varsity|Riversdale|University of/.test(place)?30:12;
    let nearest, best=Infinity;
    if(!this.pathGrid){
      this.pathGrid=new Grid(64);
      this.paths.edges.forEach((e,i)=>{const b=ringBox(e.pts);this.pathGrid.add(i,b[0],b[1],b[2],b[3]);});
    }
    let ids=[];
    for(const r of [97,600,2400])if(!ids.length)ids=this.pathGrid.box(center.x-r,center.x+r,center.z-r,center.z+r).sort((a,b)=>a-b);
    for(const i of ids){
      const e=this.paths.edges[i];
      for(let j=1;j<e.pts.length;j++){
        const a=e.pts[j-1],b=e.pts[j],dx=b[0]-a[0],dz=b[1]-a[1],len=hypot(dx,dz);
        if(len<.05)continue;
        const t=clamp(((center.x-a[0])*dx+(center.z-a[1])*dz)/(len*len),0,1);
        const d=hypot(a[0]+t*dx-center.x,a[1]+t*dz-center.z);
        if(d<best){best=d;nearest={e,j,t,len};}
        if(d<97)this.sources.push({e,j,t,len,d});
      }
    }
    if(!this.sources.length&&nearest)this.sources.push(nearest);
    this.sources.sort((a,b)=>a.d-b.d);
  }
  spawn(p,initial){
    const r=this.rng, n=this.sources.length,center=this.ctx.player?.pos??this.origin;
    let tries=0;
    do{
      if(n){
        const segment=this.sources[Math.floor(r()*(initial&&p.id<7?Math.min(5,n):n))];
        const {e,j,t,len}=segment,a=e.pts[j-1],b=e.pts[j];
        const f=clamp(t+(r()-.5)*Math.min(1.96,(initial&&p.id<7?25:168)/len),0,1);
        p.edge=e;p.step=r()<.5?1:-1;p.index=p.step===1?j:j-1;
        p.pos.set(a[0]+(b[0]-a[0])*f,0,a[1]+(b[1]-a[1])*f);
        p.heading=atan2((b[0]-a[0])*p.step,(a[1]-b[1])*p.step);
        p.crossed=f>.08&&f<.92;
      }else{
        p.pos.set(center.x+120*r()-60,0,center.z+120*r()-60);
      }
      let valid=dist2(center,p.pos)>(initial?4:this.mad?45*45:32*32)&&!(this.mad&&this.ctx.critters.visible(p.pos.x,p.pos.z));
      for(let i=0;valid&&i<this.list.length;i++)if(this.list[i]!==p&&dist2(this.list[i].pos,p.pos)<1.44)valid=false;
      if(valid)break;
    }while(++tries<22);
    p.pos.y=this.ctx.world.heightAt(p.pos.x,p.pos.z,center.y);
    p.pause=p.phone?this.rng()*8:this.rng()<.17?this.rng()*4:0;
    p.flee=p.down=p.stuck=0;p.angry=this.mad?99:0;p.vel.set(0,0,0);
    p.char.group.position.copy(p.pos);p.char.group.rotation.y=-p.heading;
  }
  say(p,kind,fallback){
    const lines=this.ctx.lines?.peds,choices=Array.isArray(lines)?(kind==='idle'?lines:null):lines?.[kind];
    const text=typeof choices==='string'?choices:choices?.length?choices[Math.floor(this.rng()*choices.length)]:fallback;
    if(text)this.ctx.events?.emit('say',{ped:p,text});
    p.talk=10;this.cooldown=2.5;
  }
  eject(e){
    let p=this.list[0];
    for(const q of this.list)if(dist2(q.pos,e)>dist2(p.pos,e))p=q;
    if(p.off){p.off=false;p.low.group.visible=true;}
    p.pos.set(e.x,this.ctx.world.heightAt(e.x,e.z),e.z);p.heading=e.heading??0;
    p.angry=6;p.pause=p.down=p.flee=0;p.dog=p.phone=false;
    this.rejoin(p);this.say(p,'angry','Hey! That’s my ride!');
  }
  rejoin(p){
    let best=Infinity;
    for(let i=0;i<this.sources.length;i++){
      const {e,j}=this.sources[i];
      const a=e.pts[j-1],b=e.pts[j],dx=b[0]-a[0],dz=b[1]-a[1];
      const t=clamp(((p.pos.x-a[0])*dx+(p.pos.z-a[1])*dz)/(dx*dx+dz*dz),0,1);
      const d=hypot(p.pos.x-a[0]-dx*t,p.pos.z-a[1]-dz*t);
      if(d<best){best=d;p.edge=e;p.step=t<.5?-1:1;p.index=t<.5?j-1:j;p.crossed=false;}
    }
  }
  scare(p,from,seconds){
    p.flee=seconds;p.scareX=from.x;p.scareZ=from.z;p.pause=0;
  }
  knock(p,dx,dz,player){
    if(p.down>0)return;
    p.down=3.7;p.pause=p.angry=0;p.vel.set(dx*3.5,0,dz*3.5);
    p.heading=atan2(-dx,dz);this.scare(p,p.pos,5);
    this.ctx.events?.emit('pedHit',{ped:p,byPlayer:player});
    if(this.cooldown<=0)this.say(p,'hit','Watch it, bud!');
  }
  // Everybody, in the same frame. The crowd itself lives in game/critters-mob.js; it steers these people too.
  rage(on){
    this.mad=on;
    for(const p of this.list){
      if(on){p.angry=99;p.flee=p.pause=0;p.talk=6;}else if(p.angry){p.angry=0;p.flee=0;this.rejoin(p);p.pause=1+this.rng()*4;}
    }
  }
  hit(pos,dir,range=1.45){
    if(this.ctx.school?.inside?.(pos))return null; // nobody swings inside the school
    const cat=this.ctx.critters?.hit(pos,dir,range);if(cat)return cat;
    let target=null,best=range;
    for(const p of this.list){
      const x=p.pos.x-pos.x,z=p.pos.z-pos.z,d=hypot(x,z);
      if(!p.down&&d<best&&abs(p.pos.y-pos.y)<1.5&&x*dir.x+z*dir.z>d*.42){target=p;best=d;}
    }
    if(target){this.knock(target,dir.x,dir.z,true);return target;}
    const cars=this.ctx.traffic?.bodies??empty;
    for(let i=0;i<cars.length;i++){
      const v=cars[i],s=sin(v.heading),c=cos(v.heading),x=pos.x-v.pos.x,z=pos.z-v.pos.z;
      if(v.remote)continue;
      if(abs(pos.y-v.pos.y)>2.5||x*dir.x+z*dir.z>0)continue;
      const gap=hypot(Math.max(0,abs(x*c+z*s)-v.spec.width/2),Math.max(0,abs(x*s-z*c)-v.spec.length/2));
      if(gap>range)continue;
      v.health=Math.max(0,(v.health??100)-2);v.mesh?.userData?.setDamage?.(1-v.health/100);
      this.ctx.events?.emit('crime',{type:'vandalism',x:pos.x,z:pos.z,severity:1});return v;
    }
    return null;
  }
  advance(p){
    p.index+=p.step;
    const e=p.edge;
    if(p.index>=0&&p.index<e.pts.length)return;
    const id=p.step>0?e.b:e.a,out=this.paths.nodes[id]?.out??empty;
    let next=e;
    if(out.length){
      const r=Math.floor(this.rng()*out.length);
      for(let i=0;i<out.length;i++){
        const key=out[(r+i)%out.length];next=typeof key==='number'?this.paths.edges[key]:key;
        if(next&&next!==e)break;
      }
    }
    p.edge=next??e;p.step=p.edge.a===id?1:-1;p.index=p.step>0?1:p.edge.pts.length-2;p.crossed=false;
    if(this.rng()<.12)p.pause=this.rng()*5+1;
  }
  red(p,h){
    if(p.crossed||!p.edge)return false;
    const e=p.edge,world=this.ctx.world;
    if(!this.lights.has(e)){
      const a=e.pts[0],b=e.pts.at(-1),x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
      let light=null,best=22;
      if(e.crossing||world.surfaceAt(x,z)==='road'){
        const nodes=world.graph?.nodes??empty;
        for(let i=0;i<nodes.length;i++){
          const n=nodes[i];if(!n.signal&&!n.cl)continue;
          const d=hypot(x-n.x,z-n.z);
          if(d<best){light=n.id??i;best=d;}
        }
      }
      this.lights.set(e,light);
    }
    const id=this.lights.get(e);
    if(id!=null&&world.signalState(id,h)!=='green')return true;
    p.crossed=true;return false;
  }
  walk(p,dt,center){
    const {world,traffic,player}=this.ctx,pos=p.pos;
    p.pause-=dt;p.talk-=dt;
    if(p.down>0){
      p.down=Math.max(0,p.down-dt);pos.addScaledVector(p.vel,dt);p.vel.multiplyScalar(Math.exp(-5*dt));p.speed=0;
      world.collide(pos,.31,pos.y);pos.y=world.heightAt(pos.x,pos.z,pos.y);
      return;
    }
    let dx=0,dz=0,pace=p.pace;
    if(this.mad&&p.angry<=0)p.angry=99;
    if(p.angry>0){
      if(this.mad){
        const d=this.ctx.critters.mob.steer(pos,this.aim??={x:0,z:0});dx=this.aim.x-pos.x;dz=this.aim.z-pos.z;p.angry=99;pace=d<1.05?0:4.45+p.pace*.45;
      }else{
        dx=center.x-pos.x;dz=center.z-pos.z;p.angry-=dt;pace=hypot(dx,dz)<2?0:3.3;
      }
      if(p.angry<=0)this.rejoin(p);
    }else if(p.flee>0){
      dx=pos.x-p.scareX;dz=pos.z-p.scareZ;pace=4.45;p.flee-=dt;
      if(p.flee<=0)this.rejoin(p);
    }else if(p.edge){
      let pt=p.edge.pts[p.index];
      if(hypot(pt[0]-pos.x,pt[1]-pos.z)<.43){this.advance(p);pt=p.edge.pts[p.index];}
      dx=pt[0]-pos.x;dz=pt[1]-pos.z;
      if(p.pause>0||this.red(p,atan2(dx,-dz)))pace=0;
    }else pace=0;
    const length=hypot(dx,dz)||1;dx*=pace/length;dz*=pace/length;
    for(let i=0;i<this.list.length;i++){
      const q=this.list[i];if(q===p||abs(q.pos.y-pos.y)>2)continue;
      const x=pos.x-q.pos.x,z=pos.z-q.pos.z,d=x*x+z*z;
      if(d<1.44&&d>.00001){
        const k=(1.2-Math.sqrt(d))*1.8/Math.sqrt(d);
        dx+=k*(x+.35*z);dz+=k*(z-.35*x);
      }
    }
    const cars=traffic?.bodies??empty;
    for(let i=-1;i<cars.length;i++){
      const v=i<0?player.vehicle:cars[i];if(!v||abs(pos.y-v.pos.y)>2.5)continue;
      const x=pos.x-v.pos.x,z=pos.z-v.pos.z;if(x*x+z*z>225)continue;
      const s=sin(v.heading),c=cos(v.heading),lat=x*c+z*s,long=x*s-z*c;
      const w=v.spec.width*.5,l=v.spec.length*.5,speed=v.speed??(v.vel.x*s-v.vel.z*c);
      if(abs(lat)<w+.21&&abs(long)<l+.2&&abs(speed)>2.6){
        this.knock(p,s*Math.sign(speed),-c*Math.sign(speed),v===player.vehicle&&!v.remote);return;
      }
      if(abs(speed)>6&&abs(lat)<w+1.8&&long*speed>0&&abs(long)<l+9)this.scare(p,v.pos,3);
      if(abs(lat)<w+1.25&&abs(long)<l+1.35){
        const k=Math.sign(lat||1)*(w+1.25-abs(lat))*2.2;
        dx+=k*c;dz+=k*s;
      }
    }
    const x=pos.x,z=pos.z,lim=Math.min(1,(pace+.85)/(hypot(dx,dz)||1));
    pos.x+=dx*dt*lim;pos.z+=dz*dt*lim;
    if(world.surfaceAt(pos.x,pos.z,pos.y)==='water'){
      pos.x=x;pos.z=z;p.flee=0;this.rejoin(p);
    }
    world.collide(pos,.28,pos.y);pos.y=world.heightAt(pos.x,pos.z,pos.y);
    p.vel.set((pos.x-x)/dt,0,(pos.z-z)/dt);p.speed=hypot(p.vel.x,p.vel.z);
    if(p.speed>.07){
      const diff=atan2(p.vel.x,-p.vel.z)-p.heading;
      p.heading+=clamp(atan2(sin(diff),cos(diff)),-dt*6,dt*6);
    }
    p.stuck=pace>0&&p.speed<.14?p.stuck+dt:0;
    if(p.stuck>2&&p.edge){p.step*=-1;p.index=clamp(p.index+p.step,0,p.edge.pts.length-1);p.stuck=0;}
    if(!this.mad&&!player.vehicle&&p.distance<8&&p.talk<=0&&this.cooldown<=0)this.say(p,'idle','How’s it going?');
  }
  update(dt){
    if(!(dt>0))return;
    const player=this.ctx.player,center=player.vehicle?.pos??player.pos;
    this.time+=dt;this.cooldown-=dt;
    if(dist2(center,this.origin)>32**2)this.refresh(center);
    this.near.length=0;
    for(let i=0;i<this.list.length;i++){
      const p=this.list[i];p.distance=dist2(p.pos,center);
      if(i>=this.quota&&!p.slot&&!p.down&&!p.angry&&!this.mad&&p.distance>40**2){p.off=true;p.low.group.visible=false;p.pos.set(9e5,0,9e5);continue}
      if(p.off){if(i>=this.quota&&!this.mad)continue;p.off=false;p.low.group.visible=true;this.spawn(p,false);p.distance=dist2(p.pos,center);}
      if(p.distance>135**2&&!p.down){this.spawn(p,false);p.distance=dist2(p.pos,center);}
      if(p.distance<14*14){
        let j=this.near.length;
        while(j&&this.near[j-1].distance>p.distance){this.near[j]=this.near[j-1];j--;}
        this.near[j]=p;
      }
    }
    for(let i=0;i<6;i++){
      const slot=this.pool[i],p=slot.owner;
      if(p&&(this.near.indexOf(p)<0||this.near.indexOf(p)>=6)){
        slot.owner=p.slot=null;slot.char.group.visible=false;p.char=p.low;p.low.group.visible=true;
        p.anim.char=p.char;
      }
    }
    for(let i=0;i<Math.min(6,this.near.length);i++){
      const p=this.near[i];if(p.slot)continue;
      for(let j=0;j<6;j++){
        const slot=this.pool[j];if(slot.owner)continue;
        slot.owner=p;p.slot=slot;p.low.group.visible=false;
        p.char=slot.char;p.char.setLook(p.look);p.char.group.visible=true;p.anim.char=p.char;break;
      }
    }
    this.fauna.flock(dt);
    for(let i=0;i<this.list.length;i++){
      const p=this.list[i],g=p.char.group;if(p.off)continue;
      this.walk(p,dt,center);
      g.position.copy(p.pos);g.rotation.y=-p.heading;
      const state=p.state;
      state.mode=p.down>0?'ragdoll':p.phone&&p.pause>0?'phone':'foot';
      state.speed=p.speed;state.world=p.slot?this.ctx.world:null;
      p.tick+=dt;
      if(p.slot||p.tick>=.065||p.down>0){p.anim.update(p.tick,state);p.tick=0;}
      if(state.mode==='phone')this.fauna.phone(p);
      if(p.dog)this.fauna.dog(p);
    }
    this.fauna.finish();
  }
  dispose(){
    for(const off of [this.offCrime,this.offDriver,this.offSettings])if(typeof off==='function')off();
    for(const p of this.list){p.low.group.removeFromParent();p.low.dispose();}
    for(const slot of this.pool){slot.char.group.removeFromParent();slot.char.dispose();}
    this.fauna.dispose();
  }
}
