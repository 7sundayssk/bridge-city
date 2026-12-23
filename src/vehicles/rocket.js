// SUPERBIKE: the Sunday Rocket, always waiting on the street in front of the shop door.
// Left far behind, wrecked or sunk, it goes back to its spot.
import {createCarMesh} from './models.js';
import {Vehicle} from './physics.js';
export function parkRocket(ctx,[sx,sz],door,road){
  const {world,scene}=ctx,s=Math.sin(door),c=Math.cos(door),x=sx+s*2.9-c*1.95,z=sz-c*2.9-s*1.95,yaw=road-.2;
  const v=new Vehicle(ctx,createCarMesh('superbike','#ff4a12'),'superbike',x,z,yaw);
  v.color='#ff4a12';v.engineOn=false;scene.add(v.mesh);ctx.traffic.bodies.push(v);v.render(1);
  let told=false;
  const goHome=()=>{
    const t=ctx.traffic;for(const l of[t.dynamic,t.bodies]){const i=l.indexOf(v);if(i>=0)l.splice(i,1)}
    t._lod(v,false);v.pos.set(x,world.heightAt(x,z),z);v.vel.set(0,0,0);v.heading=v._angle=yaw;
    v.speed=v.steer=v._lock=v.yawRate=v._roll=v._dr=v._pitch=v._dp=v._ax=v._dc=v.compression=0;
    v.health=100;v.sinking=v.occupied=v.engineOn=false;v.grounded=true;
    v._ground();v.pos.y=v._floor;v._prev.copy(v.pos);v._slope=v._roadPitch;v._bank=v._roadRoll;
    v.mesh.userData.setDamage?.(0);scene.add(v.mesh);t.bodies.push(v);v.render(1);
  };
  v.tick=dt=>{
    const p=ctx.player;if(p.vehicle===v||p.transition===v){told=true;return}
    const d=Math.hypot(v.pos.x-p.pos.x,v.pos.z-p.pos.z),away=Math.hypot(v.pos.x-x,v.pos.z-z);
    if(!told&&d<4&&ctx.time>1){told=true;ctx.hud?.toast('Sunday Rocket',matchMedia('(pointer:coarse)').matches?'Your bike is out front. Get on.':'Your bike is out front. Press E to ride.')}
    if(away>3&&d>150||d>25&&(v.health<=0||v.sinking))goHome();
    else if(!ctx.traffic.dynamic.includes(v)&&Math.abs(v.speed)>.02)v.step(dt,{throttle:0,steer:0,handbrake:true});
  };
  return v;
}
