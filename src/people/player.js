import * as THREE from 'three';
import { createCharacter, RAGS } from './character.js';
import { Animator } from './anim.js';
import { applyEmote } from '../net/emotes.js';
import { Solid } from '../vehicles/solid.js';

const {sin,cos,hypot,atan2}=Math, clamp=THREE.MathUtils.clamp;
const wrap=a=>atan2(sin(a),cos(a));
const ease=t=>t*t*(3-2*t);

// Mauled by the cats (critters-swarm.js): rags and scratches over any look, for good on this device.
const MAULED='bridge.city.mauled';

export class Player {
  constructor(ctx){
    try{this.mauled=localStorage.getItem(MAULED)==='1'}catch{}
    this.ctx=ctx; this.pos=new THREE.Vector3();this.vel=new THREE.Vector3();this.heading=0;
    this.onFoot=true; this.vehicle=null; this.health=this.stamina=100;
    this.char=createCharacter(ctx.settings?.look); this.look=this.char.look;
    ctx.scene.add(this.char.group); this.anim=new Animator(this.char);
    this.grounded=true;this.swimming=false;this.speed=0;
    this.dir=new THREE.Vector3();this.target=new THREE.Vector3();this.from=new THREE.Vector3();
    this.controls={throttle:0,steer:0,handbrake:false};
    this.state={mode:'foot',speed:0,vy:0,grounded:true,turn:0,world:ctx.world};
    this.transition=null;this.attack=0;this.stun=0; this.combo=0;this.comboWindow=0;this.exhausted=false;
    this.keys={};
    this.respawn(0,0);
  }
  get heading(){return this._heading;}
  set heading(angle){
    this._heading=angle;
    if(this.char)this.char.group.rotation.set(0,-angle,0);
  }
  setLook(look){
    this.char.setLook(this.mauled?{...look,...RAGS}:look);this.look=this.char.look;
    if(this.ctx.settings)this.ctx.settings.look=this.look;
  }
  maul(){
    this.mauled=true;try{localStorage.setItem(MAULED,'1')}catch{}
    this.setLook(this.look);
  }
  press(name){
    const input=this.ctx.input,down=!!input[name],was=this.keys[name];
    this.keys[name]=down;
    return input.pressed?.(name)||down&&!was;
  }
  emit(event,data){this.ctx.events?.emit(event,data);}
  damage(n,why){ // RAMPS: why
    if(this.health<=0)return;
    this.health=Math.max(0,this.health-n);
    if(!this.health)this.emit('knockout',{why});
  }
  // Landings: only one truly hard hit (100) kills. Smaller ones never finish you off, however many you take.
  fall(n){this.damage(n<100?Math.min(n,Math.max(0,this.health-10)):100,'fall');}
  // A blow from another player: a stagger, or a knockdown for the hook that ends a combination.
  struck(dx,dz,hard){
    if(this.stun>0||this.health<=0)return false;
    this.stun=hard?3.7:.34;this.floored=hard;this.attack=0;
    this.vel.x+=dx*(hard?4.6:2.6);this.vel.z+=dz*(hard?4.6:2.6);
    this.damage(hard?11:6);return true;
  }
  respawn(x,z){
    if(this.vehicle)this.release(this.vehicle);
    this.vehicle=this.transition=this.mount=null;this.onFoot=true;this.grounded=true;this.swimming=false;
    this.health=this.stamina=100;this.exhausted=false;this.speed=this.attack=this.stun=this.comboWindow=0;
    this.vel.set(0,0,0);this.pos.set(x,this.ctx.world.heightAt(x,z),z);
    this.anim.air=this.anim.land=this.anim.speed=0;
    this.char.group.position.copy(this.pos);this.char.group.rotation.y=-this.heading;
    this.char.resetPose();
    this.pose(0,'foot',0,0);
  }
  // Vehicle coordinates are right, up, back, with compass yaw around -Y.
  local(v,x,y,z,out){
    const s=sin(v.heading),c=cos(v.heading);
    return out.set(v.pos.x+x*c-z*s,v.pos.y+y,v.pos.z+x*s+z*c);
  }
  door(v,side,out){
    const spec=v.spec??v.mesh?.userData?.spec,door=spec?.doorL;
    this.local(v,side*Math.abs(door?.x??((spec?.width??2)/2+.45)),0,door?.z??0,out);
    out.y=this.ctx.world.heightAt(out.x,out.z,v.pos.y);
    return out;
  }
  seat(v,out){
    const p=this.seatAt??(v.spec??v.mesh?.userData?.spec)?.seat;
    return this.local(v,p?.x??-.39,(p?.y??.52)-.565*this.char.scale,p?.z??0,out);
  }
  enter(vehicle){
    if(!this.onFoot||this.transition||!vehicle||this.swimming||Math.abs(vehicle.speed||0)>5)return false;
    const d=this.door(vehicle,-1,this.target).distanceToSquared(this.pos);
    this.side=this.door(vehicle,1,this.target).distanceToSquared(this.pos)<d?1:-1;
    this.from.copy(this.pos); this.transition=vehicle;this.timer=0;this.attack=0;
    // From the bumper the way to the door goes round the corner.
    const spec=vehicle.spec??vehicle.mesh?.userData?.spec??{width:2,length:4.4},c=cos(vehicle.heading),s=sin(vehicle.heading);
    const lx=(this.pos.x-vehicle.pos.x)*c+(this.pos.z-vehicle.pos.z)*s,lz=(this.pos.z-vehicle.pos.z)*c-(this.pos.x-vehicle.pos.x)*s;
    const out=spec.width/2+.45,end=spec.length/2+.4;
    this.corner=lx*this.side<spec.width/2+.3?[this.side*out,Math.abs(lz)<end?(lz<0?-end:end):lz]:null;
    this.door(vehicle,this.side,this.target);
    const lap=this.corner?this.local(vehicle,this.corner[0],0,this.corner[1],this.dir).distanceTo(this.pos)+this.dir.distanceTo(this.target):this.target.distanceTo(this.pos);
    this.duration=clamp(lap/4.6,.22,.86);
    this.vel.set(0,0,0);
    return true;
  }
  release(v){
    if(v.remote){this.seatAt=null;return;}
    v.occupied=false;
    this.emit('exitVehicle',{vehicle:v});
    const traffic=this.ctx.traffic;
    if(traffic?.dynamic&&traffic.bodies&&!traffic.bodies.includes(v)){
      traffic.bodies.push(v);
      if(v!==this.ctx.truck)traffic.dynamic.push(v);
    }
  }
  exit(){
    const v=this.vehicle;
    if(!v||this.transition)return false;
    this.side=this.seatAt?.x>0?1:-1;
    const p=this.door(v,this.side,this.target);
    const shut=()=>this.ctx.world.collide(p,.35,p.y)||this.cars&&this.cars.deepest(p,.3,v)>.05;
    if(shut()){this.door(v,-this.side,p);if(!shut())this.side*=-1;}
    this.transition=v;this.timer=0;this.duration=.46;
    this.from.copy(this.seat(v,this.target));this.emit('doorOpen',{vehicle:v,side:this.side});
    return true;
  }
  approach(dt){
    const v=this.transition,g=this.char.group,t=this.timer+=dt;
    const door=this.door(v,this.side,this.target);
    this.ctx.world.collide(door,.35,door.y);
    if(this.onFoot){
      if(t<=this.duration){
        let a=this.from,b=door,f=t/this.duration,L=a.distanceTo(b);
        if(this.corner){
          const q=this.local(v,this.corner[0],0,this.corner[1],this.dir),u=a.distanceTo(q),w=q.distanceTo(b);
          L=u+w;f*=L;
          if(f<u){b=q;f/=u;}else{a=q;f=(f-u)/(w||1);}
        }
        this.pos.lerpVectors(a,b,f);
        this.pos.y=this.ctx.world.heightAt(this.pos.x,this.pos.z,this.pos.y);
        this.heading=atan2(b.x-a.x,a.z-b.z);
        this.cars?.push(this.pos,.3,v);
        this.pose(dt,'foot',L/this.duration,0);
        return;
      }
      if(t-dt<=this.duration)this.emit('doorOpen',{vehicle:v,side:this.side});
      const f=clamp((t-this.duration)/.36,0,1);
      this.pos.copy(door).lerp(this.seat(v,this.dir),ease(f));this.heading=v.heading+this.side*(f-1)*1.57;
      this.pose(dt,'sit',0,0);
      g.position.y+=.37*(1-f);
      if(f<1)return;
      const car=v.remote?null:this.ctx.traffic?.take?.(v);
      this.vehicle=car?.pos?car:v;this.vehicle.occupied=true;this.vehicle.engineOn=true;
      this.onFoot=false;this.transition=null;this.swimming=false;this.pos.copy(this.vehicle.pos);
      this.emit('enterVehicle',{vehicle:this.vehicle});
    }else{
      const f=clamp(t/this.duration,0,1);
      this.heading=v.heading+this.side*f*1.57;this.pos.lerpVectors(this.from,door,ease(f));
      this.pose(dt,f<.6?'sit':'foot',0,0);
      if(f<.6)g.position.y+=.36*f;
      if(f<1)return;
      this.vehicle=this.transition=null;this.onFoot=true;this.grounded=true;
      this.vel.set(0,0,0);this.speed=0;this.release(v);
    }
  }
  get cars(){const t=this.ctx.traffic;return t?.curb?t.solid??=new Solid(this.ctx,t):null;}
  // Short steps, so a sprint cannot carry anyone through a door or a fender.
  move(dt){
    const {pos:p,vel,ctx}=this,cars=this.cars,n=Math.max(1,Math.ceil(hypot(vel.x,vel.z)*dt/.12)),h=dt/n;
    const slide=hit=>{
      if(!hit||!Number.isFinite(hit.nx)||!Number.isFinite(hit.nz))return;
      const inward=Math.min(0,vel.x*hit.nx+vel.z*hit.nz);
      vel.x-=hit.nx*inward;vel.z-=hit.nz*inward;
    };
    for(let i=0;i<n;i++){
      const x=p.x,z=p.z;
      p.x+=vel.x*h;p.z+=vel.z*h;
      slide(ctx.world.collide(p,.35,p.y));
      if(!cars)continue;
      slide(cars.push(p));
      // Wedged between a car and something else: stay where there was room.
      const left=cars.deepest(p,.35);
      if(left>.004){
        const px=p.x,pz=p.z;p.x=x;p.z=z;
        if(cars.deepest(p,.35)>=left){p.x=px;p.z=pz;}
        vel.x=vel.z=0;break;
      }
    }
  }
  pose(dt,mode,speed,turn){
    const s=this.state,g=this.char.group;
    s.mode=mode;s.speed=speed;s.turn=turn;s.grounded=this.grounded;s.vy=this.vel.y;
    const cam=this.ctx.followCam;
    s.aim=cam?.orbit>0?clamp(wrap(cam.yaw-this.heading),-.88,.88):0;
    g.position.copy(this.pos);g.rotation.y=-this.heading;
    this.anim.update(dt,s);
    if(this.emote&&(mode!=='foot'||speed>.6||!applyEmote(this.anim,this.emote,dt)))this.emote=null;
  }
  update(dt){
    if(!(dt>0))return;
    const {ctx,pos:p,vel,controls}=this,{input,world}=ctx;
    const enter=this.press('enter'),jump=this.press('jump'),action=this.press('action');
    if(this.health<=0){if(ctx.net?.on)this.anim.elapsed=Math.min(this.anim.elapsed,1.9);this.pose(dt,'ragdoll',0,0);return;}
    if(enter&&!this.transition&&!(this.stun>0)){
      if(this.mount)this.mount.off();
      else if(this.onFoot){if(!ctx.net?.use()&&!ctx.quests?.tryMount(this))this.enter(ctx.traffic?.nearestEnterable?.(p,3.6));}
      else this.exit();
    }
    if(this.transition){this.approach(dt);return;}
    if(!this.onFoot){
      const v=this.vehicle;
      controls.throttle=input.moveY||0;controls.steer=input.moveX||0;controls.handbrake=!!input.handbrake;
      v.step(dt,controls);p.copy(v.pos);this.heading=v.heading;vel.copy(v.vel);this.speed=Math.abs(v.speed);
      if(this.press('horn'))this.emit('horn',{vehicle:v});
      const ride=this.seatAt?null:v.spec?.ride,seat=this.seatAt??v.spec?.seat;
      if(ride){const r=this.state.ride??={};r.grip=ride.grip;r.peg=ride.peg;r.lean=ride.lean;r.seatY=seat.y;r.seatZ=seat.z}
      this.pose(dt,this.seatAt?'sit':ride?'ride':'drive',0,clamp((v.steer||0)/.52,-1,1));
      const g=this.char.group;
      if(seat&&v.mesh?.isObject3D){
        // Use the interpolated chassis transform, including suspension and bank.
        g.quaternion.copy(v.mesh.quaternion);
        g.position.set(seat.x,seat.y-.565*this.char.scale,seat.z).applyQuaternion(g.quaternion).add(v.mesh.position);
      }else this.seat(v,g.position);
      if(v.health<=0)this.damage(100);
      return;
    }
    if(this.mount){ctx.quests.drive(dt,this);return;}
    const dazed=this.stun>0;if(dazed)this.stun-=dt;
    let x=dazed?0:input.moveX||0,y=dazed?0:input.moveY||0;
    const mag=hypot(x,y),amount=Math.min(1,mag);
    if(mag>0){x/=mag;y/=mag;}
    let yaw=ctx.followCam?.yaw??ctx.cam?.yaw;
    if(yaw==null&&ctx.camera?.getWorldDirection){
      ctx.camera.getWorldDirection(this.dir);yaw=atan2(this.dir.x,-this.dir.z);
    }
    yaw??=0;
    const dx=x*cos(yaw)+y*sin(yaw),dz=x*sin(yaw)-y*cos(yaw);
    const sprint=input.sprint&&!this.exhausted&&amount>.4&&!this.swimming;
    this.stamina=clamp(this.stamina+(sprint?-16*(this.lungs??1):10)*dt,0,100);
    if(!this.stamina)this.exhausted=true;else if(this.stamina>20)this.exhausted=false;
    const walk=input.walk||amount<=.55;
    const target=this.swimming?2.15*amount:sprint?7.2:walk?1.7*Math.min(1,amount*2):1.7+2.5*(amount-.55)/.45;
    let turn=0;
    if(amount>.01){
      const delta=wrap(atan2(dx,-dz)-this.heading), max=(this.swimming?3.1:Math.max(3.2,9.4-this.speed*.52))*dt;
      turn=clamp(delta/max,-1,1); this.heading=wrap(this.heading+turn*max);
    }
    const vx=dx*target-vel.x,vz=dz*target-vel.z;
    const acc=Math.min(1,(this.grounded?12:this.swimming?6:4)*dt/Math.max(1e-6,hypot(vx,vz)));
    vel.x+=vx*acc;vel.z+=vz*acc;
    const ox=p.x,oz=p.z;
    this.move(dt);
    this.speed=hypot(p.x-ox,p.z-oz)/dt;
    const h=world.heightAt(p.x,p.z,p.y), water=world.waterY;
    const river=world.surfaceAt(p.x,p.z,p.y)==='water'&&Number.isFinite(water)&&h<=water+.1;
    if(river&&p.y<=water+.11){
      if(!this.swimming)this.emit('splash',p);
      this.swimming=true;this.grounded=false;vel.y=0;
      p.y=water-1.058*this.char.scale+.036*sin(this.anim.time*3.4);
    }else{
      if(this.swimming){this.swimming=false;this.grounded=true;p.y=h;}
      if(jump&&!dazed&&this.grounded&&this.stamina>=7){
        this.stamina-=7;vel.y=5.45;this.grounded=false;this.emit('jump',p);
      }
      if(this.grounded&&p.y-h<.37){p.y=h;vel.y=0;}
      else{
        this.grounded=false;vel.y-=15.5*dt;p.y+=vel.y*dt;
        if(p.y<=h&&!river){
          const impact=-vel.y;p.y=h;vel.y=0;this.grounded=true;
          if(impact>14)this.fall((impact-14)*8);
        }
      }
    }
    this.comboWindow-=dt;
    if(action&&!dazed&&this.attack<=0&&this.grounded){
      this.combo=this.comboWindow>0?(this.combo+1)%3:0;this.comboWindow=.86;
      this.attack=.43;this.anim.punch(this.combo);this.emit('punch',p);
    }
    if(this.attack>0){
      if(this.attack>.23&&this.attack-dt<=.23){
        this.dir.set(sin(this.heading),0,-cos(this.heading));
        ctx.rivals?.hit(p,this.dir,1.45)||ctx.peds?.hit(p,this.dir,1.45);
      }
      this.attack-=dt;
    }
    this.pose(dt,this.swimming?'swim':dazed&&this.floored?'ragdoll':dazed?'hurt':this.attack>0?'punch':'foot',this.speed,turn);

  }
  dispose(){this.char.group.removeFromParent();this.char.dispose();}
}
