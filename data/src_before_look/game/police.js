import {Vehicle} from '../vehicles/physics.js'
import {createCarMesh} from '../vehicles/models.js'
import {route,snap,sample} from './roads.js'

const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
const counts=[0,1,2,3,4,5]
export class Police {
  constructor(ctx) {
    this.ctx=ctx
    this.level=this.heat=this.arrest=this.time=this.blind=this.spawnIn=this.cooldown=0
    this.searching=false; this.radius=0; this.last={x:0,y:0,z:0}
    this.units=[]; this.meshPool=[]
    this.bridges=ctx.world.graph.edges.filter(e=>e.bridge && (e.rev<0||e.id<e.rev||e.rev==null))
    ctx.events.on('crime',e=>this.crime(e?.severity??1,e))
    ctx.events.on('pedHit',e=>{if(e?.byPlayer) this.crime(this.heat<1?.9:.6)})
    ctx.events.on('crash',e=>{
      const car=ctx.player?.vehicle
      if(!car || (e.vehicle!==car && e.other!==car) || this.cooldown>0) return
      const other=e.vehicle===car?e.other:e.vehicle
      if(e.force>6 && other?.kind==='police') this.crime(.65)
      else if(e.force>13 && other?.pos) this.crime(.4)
      else return
      this.cooldown=2
    })
    ctx.events.on('knockout',()=>this.clear())
    ctx.events.on('booked',()=>this.clear())
  }
  get stars() { return this.level }
  crime(amount=1,where) {
    if(!(amount>0)) return
    const p=this.ctx.player.vehicle?.pos??this.ctx.player.pos
    this.last.x=where?.x??p.x; this.last.z=where?.z??p.z; this.last.y=p.y
    this.blind=0; this.searching=false
    this.setHeat(this.heat+amount)
  }
  setHeat(value) {
    this.heat=clamp(value,0,5)
    const next=Math.ceil(this.heat)
    if(next===this.level) return
    this.level=next; this.spawnIn=0
    this.ctx.events.emit('wanted',{level:next})
  }
  remove(i) {
    const unit=this.units[i], v=unit.car
    this.ctx.scene.remove(v.mesh)
    v.mesh.userData.setSiren?.(false,this.time)
    this.meshPool.push(v.mesh)
    const list=this.ctx.traffic?.bodies
    const j=list?.indexOf(v)
    if(j>=0) list.splice(j,1)
    this.units.splice(i,1)
  }
  clear() {
    this.setHeat(0)
    this.searching=false; this.radius=this.arrest=this.blind=0
    while(this.units.length) this.remove(this.units.length-1)
  }
  spawn(p,h,block=false) {
    const ctx=this.ctx
    if(dist(p,ctx.player.vehicle?.pos??ctx.player.pos)<34) return false
    for(const u of this.units) if(dist(p,u.car.pos)<6) return false
    const list=ctx.traffic?.bodies
    if(list) for(const b of list) if(b.pos && dist(p,b.pos)<5) return false
    const mesh=this.meshPool.pop()??createCarMesh('police')
    mesh.userData.setDamage?.(0)
    const car=new Vehicle(ctx,mesh,'police',p.x,p.z,h)
    car.pos.y=ctx.world.heightAt(p.x,p.z,1e4)
    car.occupied=true; car.engineOn=true
    ctx.scene.add(mesh)
    if(list && !list.includes(car)) list.push(car)
    this.units.push({car,block,seen:false,age:0,stuck:0,reverse:0,refresh:0,points:[],cursor:0,
      aim:{x:0,z:0},input:{throttle:0,steer:0,handbrake:false}})
    return true
  }
  dispatch(p) {
    const {world,rng=Math.random}=this.ctx
    let block=false,n=0
    for(const u of this.units) if(u.block) block=true; else n++
    if(n<counts[this.level]) {
      for(let i=0;i<10;i++) {
        const a=rng()*Math.PI*2+i*2.4,r=68+65*rng()
        const q=snap(world,this.last.x+Math.sin(a)*r,this.last.z+Math.cos(a)*r)
        if(dist(p,q)>200) continue
        let h=q.heading
        if((p.x-q.x)*Math.sin(h)-(p.z-q.z)*Math.cos(h)<0 && world.nearestEdge(q.x,q.z)?.edge.rev>=0) h+=Math.PI
        q.x+=Math.cos(h)*1.9; q.z+=Math.sin(h)*1.9
        if(this.spawn(q,h)) break
      }
    }
    if(this.level<4 || block) return
    let where=null,best=500
    for(const e of this.bridges) {
      for(let i=0;i<2;i++) {
        const q=sample(e,i?e.len:0), d=dist(q,p)
        if(d>60 && d<best) {where=q;best=d}
      }
    }
    if(where) this.spawn(where,where.heading+Math.PI/2,true)
  }
  drive(u,i,p,dt) {
    const car=u.car, a=car.pos, aim=u.aim, input=u.input
    const player=this.ctx.player, target=player.vehicle, v=Math.abs(car.speed), gap=dist(a,p)
    let desired=14+this.level*3
    if(u.block) {
      input.handbrake=true; input.throttle=0; input.steer=0
      if(gap<20 || u.age>45 || this.level<4) u.block=false
    } else {
      aim.x=this.last.x; aim.z=this.last.z
      if(u.seen && gap<58) {
        // The inside unit aims for the rear quarter. Outside units cut off the exit.
        const heading=target?.heading??player.heading
        const side=i%2?1:-1, boxing=this.level>=4 && i%3!==0
        const pit=this.level>=3 && i%3===0
        const lead=target?(boxing?6:pit?-1.65:0):0
        const flank=target?(boxing?2.35:pit ? 0.85:0)*side:0
        const t=target?Math.min(.95,gap/44):0
        aim.x=p.x+Math.sin(heading)*lead+Math.cos(heading)*flank+(target?.vel.x??0)*t
        aim.z=p.z-Math.cos(heading)*lead+Math.sin(heading)*flank+(target?.vel.z??0)*t
        if(!target) desired=clamp((gap-3)*1.35,0,13)
        else if(boxing && gap<9) desired=Math.max(2,Math.abs(target.speed)-3)
        else if(this.level<3) desired=Math.max(0,Math.abs(target.speed)+clamp((gap-7)*.9,-6,7))
        else desired=Math.min(36,Math.abs(target.speed)+8)
        u.refresh=0
      } else {
        if(this.searching && dist(a,this.last)<this.radius) {
          const angle=i*2.4+Math.floor(this.blind/5)*1.7
          aim.x+=Math.sin(angle)*this.radius*.75; aim.z+=Math.cos(angle)*this.radius*.75
        }
        u.refresh-=dt
        if(u.refresh<=0) {
          u.points=route(this.ctx.world,a,aim); u.cursor=0
          u.refresh=.9+i*.087
        }
        const look=5+v*.52
        while(u.cursor<u.points.length && dist(a,u.points[u.cursor])<look) u.cursor++
        if(u.cursor<u.points.length) {
          const q=u.points[u.cursor]
          const f=look/Math.max(look,dist(a,q))
          aim.x=a.x+(q.x-a.x)*f; aim.z=a.z+(q.z-a.z)*f
        }
        if(this.searching) desired=12
      }
      const dx=aim.x-a.x, dz=aim.z-a.z, length=Math.hypot(dx,dz)
      const alpha=Math.atan2(dx,-dz)-car.heading
      const bend=Math.abs(Math.atan2(Math.sin(alpha),Math.cos(alpha)))
      desired=Math.min(desired,Math.max(5,33/(1+bend*3)))
      if(v<.85 && desired>3) u.stuck+=dt
      else u.stuck=0
      if(u.stuck>1.5 || (bend>2.5 && v<3 && u.reverse<=0 && desired>3)) {
        u.reverse=1.1; u.stuck=0; u.refresh=0
      }
      u.reverse-=dt
      const steer=Math.atan2(5.8*Math.sin(alpha),Math.max(3,length))
      input.steer=clamp(steer/(.53-.01*Math.min(v,35)),-1,1)
      input.handbrake=desired<.8 || (bend>1.65 && v>11)
      input.throttle=clamp((desired-car.speed)*.36,-1,1)
      if(u.reverse>0) {input.steer=-Math.sign(input.steer||1); input.throttle=-.7}
    }
    car.step(dt,input)
    car.mesh.userData.setSiren?.(true,this.time+i*.16)
    car.mesh.userData.setHeadlights?.(true)
  }
  update(dt) {
    this.time+=dt; this.cooldown-=dt
    if(!this.level) return
    const {player,world,traffic}=this.ctx, p=player.vehicle?.pos??player.pos
    let seen=false, close=false
    this.radius=42+13*this.level
    for(let i=this.units.length-1;i>=0;i--) {
      const u=this.units[i], car=u.car,a=car.pos,d=dist(a,p)
      u.age+=dt
      if(car.health<=0 || d>(u.block?560:310) || (u.block && this.level<4)) {this.remove(i);continue}
      if(traffic?.bodies && !traffic.bodies.includes(car)) traffic.bodies.push(car)
      u.seen=d<(player.vehicle?106:62)+this.level*7 && Math.abs(a.y-p.y)<12 &&
        world.raycast(a.x,a.y+1.35,a.z,p.x,p.y+1.2,p.z)>=.995
      if(u.seen) {
        seen=true
        if(d<5.6 && Math.abs(car.speed)<4) close=true
      }
    }
    if(seen) {
      this.last.x=p.x;this.last.y=p.y;this.last.z=p.z
      this.blind=0
    } else this.blind+=dt
    this.searching=this.blind>2.5
    if(this.blind>5) {
      this.setHeat(this.heat-dt/(dist(p,this.last)>this.radius?3.8:8))
      if(!this.level) {this.clear();return}
    }
    if(!this.searching && (this.spawnIn-=dt)<=0) {
      this.dispatch(p); this.spawnIn=1.8
    }
    for(let i=0;i<this.units.length;i++) this.drive(this.units[i],i,p,dt)
    this.arrest=close && !player.vehicle && Math.hypot(player.vel.x,player.vel.z)<1.6?this.arrest+dt:0
    if(this.arrest>=2.5) this.ctx.events.emit('booked')
  }
}
