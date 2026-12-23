// Another player: their character, their car, and smooth motion between the updates that arrive.
import * as THREE from 'three'
import {createCharacter} from '../people/character.js'
import {Animator} from '../people/anim.js'
import {createCarMesh} from '../vehicles/models.js'
import {COLORS,MODES} from '../../shared/online.js'
import {applyEmote} from './emotes.js'

const mix=(a,b,f)=>a+(b-a)*f
const turn=(a,b,f)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*f
// Car seats a friend can take, in order: front passenger, then the back row where there is one.
export function rideSeats(kind,spec) {
  if(spec.ride) return [] // bikes, quads and sleds carry one
  const s=spec.seat,out=[{x:-s.x,y:s.y,z:s.z}]
  if(['pickup','sedan','hatch','suv','taxi','police'].includes(kind)) out.push({x:-s.x,y:s.y,z:s.z+.87},{x:s.x,y:s.y,z:s.z+.87})
  return out
}
export function seatOn(group,mesh,seat,scale) {
  group.quaternion.copy(mesh.quaternion)
  group.position.set(seat.x,seat.y-.565*scale,seat.z).applyQuaternion(group.quaternion).add(mesh.position)
}
export class Remote {
  constructor(ctx,p) {
    this.ctx=ctx;this.id=p.id;this.slot=p.slot;this.name=p.name;this.done=p.done;this.away=p.away;this.room=p.in??null;this.color=COLORS[p.slot%COLORS.length]
    this.char=createCharacter({...p.look,name:p.name,faceImage:null});this.anim=new Animator(this.char);this.char.group.visible=false
    ctx.scene.add(this.char.group)
    this.buf=[];this.pos=new THREE.Vector3();this.heading=0;this.mode='foot';this.ride=null;this.car=null;this.emote=null
    this.pose={mode:'foot',speed:0,vy:0,grounded:true,turn:0}
    if(p.s) this.push(0,p.s)
  }
  setLook(look) {this.char.setLook({...look,name:this.name,faceImage:null})}
  push(n,s) {
    this.buf.push({n,s});if(this.buf.length>30) this.buf.shift()
  }
  get driving() {return (this.mode==='drive'||this.mode==='ride')&&!!this.car}
  // Step 1, before the local player moves: put their car where it was a moment ago.
  move(dt,time) {
    const B=this.buf
    if(!B.length) return
    while(B.length>1&&B[1].n<=time) B.shift()
    const a=B[0].s,q=B[1],b=q?.s??a
    let f=q?Math.min(1,Math.max(0,(time-B[0].n)/Math.max(1,q.n-B[0].n))):0
    // After a quiet spell the last update is old. Start moving only over the final stretch.
    if(q&&q.n-B[0].n>400) f=Math.max(0,1-(q.n-time)/120)
    if(Math.hypot(b[0]-a[0],b[2]-a[2])>30) f=f<1?0:1
    const s=f<.5?a:b,y=this.pos.y
    this.pos.set(mix(a[0],b[0],f),mix(a[1],b[1],f),mix(a[2],b[2],f));const h=turn(a[3],b[3],f)
    this.pose.turn=dt>0?Math.max(-1,Math.min(1,Math.atan2(Math.sin(h-this.heading),Math.cos(h-this.heading))/dt/4)):0
    this.heading=h;this.mode=MODES[s[4]];this.pose.speed=q?mix(a[5],b[5],f):0;this.pose.grounded=!!s[6];this.pose.vy=dt>0?(this.pos.y-y)/dt:0;this.health=s[7]
    this.ride=s[9]||null
    const c=s[8]
    if(!c) this.dropCar()
    else {
      if(!this.car||this.car.kind!==c[0]||this.car.color!==c[1]||this.car.number!==c[12]) this.makeCar(c)
      const C=this.car,d=a[8]&&b[8]&&a[8][12]===b[8][12]&&Math.hypot(b[8][2]-a[8][2],b[8][4]-a[8][4])<30?[a[8],b[8],f]:[c,c,0],[u,v,g]=d,m=C.mesh
      C.pos.set(mix(u[2],v[2],g),mix(u[3],v[3],g),mix(u[4],v[4],g));C.heading=turn(u[5],v[5],g);C.speed=q||Math.abs(v[9])<.3?mix(u[9],v[9],g):0;C.steer=mix(u[8],v[8],g)
      C.vel.set(Math.sin(C.heading)*C.speed,0,-Math.cos(C.heading)*C.speed);C.yawRate=0;C.health=100;C._braking=!!c[10]
      m.position.copy(C.pos);m.rotation.set(mix(u[6],v[6],g),-C.heading,mix(u[7],v[7],g),'YXZ')
      C.wheelSpin-=C.speed*dt/C.spec.wheelRadius
      const w=m.userData.wheels;for(let i=0;i<w?.length;i++) w[i].rotation.set(C.wheelSpin,i<2?-C.steer:0,0,'YXZ')
      m.userData.setBrake?.(C._braking);m.userData.setHeadlights?.(this.driving&&this.ctx.night>.35)
      if(C.damage!==c[11]) m.userData.setDamage?.((C.damage=c[11])/9)
    }
  }
  // Step 2, after the local player moved: seat or walk their character.
  show(dt,ridden,distance) {
    const g=this.char.group,p=this.pose
    g.visible=!!this.buf.length&&!this.away&&!this.room&&distance<320
    if(!g.visible) return
    const car=this.mode==='sit'?ridden:this.driving?this.car:null
    if(car) {
      const seats=rideSeats(car.kind,car.spec),seat=this.driving?car.spec.seat:seats[this.ride[1]]??seats[0]
      const ride=this.driving&&car.spec.ride
      if(distance<120) this.anim.update(dt,{mode:ride?'ride':this.driving?'drive':this.mode,ride:ride&&{...ride,seatY:seat.y,seatZ:seat.z},speed:0,turn:this.driving?Math.max(-1,Math.min(1,(car.steer||0)/.52)):0})
      seatOn(g,car.mesh,seat,this.char.scale);return
    }
    g.position.copy(this.pos);g.rotation.set(0,-this.heading,0)
    if(distance>120) return
    p.mode=this.mode==='drive'||this.mode==='ride'?'foot':this.mode;p.world=distance<45?this.ctx.world:null
    if(p.mode==='ragdoll') this.anim.elapsed=Math.min(this.anim.elapsed,1.9)
    this.anim.update(dt,p)
    if(this.emote&&(p.mode!=='foot'||p.speed>.6||!applyEmote(this.anim,this.emote,dt))) this.emote=null
  }
  makeCar(c) {
    this.dropCar()
    const mesh=createCarMesh(c[0],c[1]),spec=mesh.userData.spec,mass=1800
    // Looks like a normal car to traffic and collisions, but only the network moves it.
    this.car={remote:true,owner:this,mesh,spec,kind:c[0],type:c[0],color:c[1],number:c[12],pos:new THREE.Vector3(),vel:new THREE.Vector3(),heading:0,speed:0,steer:0,yawRate:0,wheelSpin:0,mass,inertia:mass*(spec.length**2+spec.width**2)*.086,health:100,occupied:true,grounded:true,damage:0,step() {}}
    this.ctx.scene.add(mesh);this.ctx.traffic.bodies.push(this.car)
  }
  dropCar() {
    const c=this.car
    if(!c) return
    this.car=null;this.ctx.scene.remove(c.mesh)
    const L=this.ctx.traffic.bodies,i=L.indexOf(c);if(i>=0) L.splice(i,1)
    this.onDropCar?.(c)
  }
  dispose() {this.dropCar();this.char.group.removeFromParent();this.char.dispose()}
}
