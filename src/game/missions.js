import * as THREE from 'three/webgpu'
import {uniform,uv,vec3,fract,time} from 'three/tsl'
import MISSIONS,{PLACES} from './missions-data.js'
import {route,snap} from './roads.js'
import {createCarMesh} from '../vehicles/models.js'

const SAVE='bridge.city.progress.1'
const driving=new Set(['drive','race','stunt'])
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function beacon() {
  const group=new THREE.Group()
  const mat=new THREE.MeshBasicMaterial({color:0xffc479,transparent:true,opacity:.8,depthWrite:false,side:THREE.DoubleSide})
  const ring=new THREE.Mesh(new THREE.RingGeometry(1.32,1.4,64),mat)
  ring.rotation.x=-Math.PI/2
  const geo=new THREE.CylinderGeometry(.45,.95,8,32,1,true)
  const near=uniform(1),glow=new THREE.MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending})
  const rise=fract(uv().y.mul(3).sub(time.mul(.35))),v=uv().y.oneMinus()
  glow.colorNode=vec3(1.3,.72,.24).mul(near).mul(v.mul(v)).mul(rise.mul(rise).mul(.35).add(.3));glow.uniforms={near}
  const column=new THREE.Mesh(geo,glow)
  column.position.y=4
  const gem=new THREE.Mesh(new THREE.OctahedronGeometry(.3),mat)
  gem.position.y=3
  group.add(ring,column,gem)
  return group
}
function thief() {
  const g=new THREE.Group(), sphere=new THREE.SphereGeometry(1,10,7)
  function part(color,x,y,z,w,h,d) {
    const m=new THREE.Mesh(sphere,new THREE.MeshStandardMaterial({color}))
    m.scale.set(w,h,d); m.position.set(x,y,z); g.add(m)
  }
  part(0x8d8070,0,.34,0,.24,.24,.44)
  part(0x211f27,0,.62,-.28,.085,.36,.09)
  part(0x211f27,0,.96,-.32,.13,.13,.17)
  part(0xf7ead7,0,.93,-.32,.135,.065,.11)
  part(0x17181d,0,.96,-.51,.095,.05,.12)
  part(0xf25832,0,.83,-.63,.14,.2,.11)
  for(const side of [-1,1]) {
    const wing=new THREE.Group()
    const feather=new THREE.Mesh(sphere,new THREE.MeshStandardMaterial({color:0x52483f}))
    wing.position.set(side*.12,.45,0)
    feather.position.x=side*.36;feather.scale.set(.42,.053,.17)
    wing.add(feather);g.add(wing)
  }
  return g
}
export class Missions {
  constructor(ctx) {
    this.ctx=ctx; this.jobs=MISSIONS; this.active=null; this.failed=null
    this.places={}
    for(const [id,p] of Object.entries(PLACES)) this.places[id]=p.exact?{name:p.name,x:p.x,z:p.z}:{name:p.name,...snap(ctx.world,p.x,p.z)}
    let save
    try { save=JSON.parse(localStorage.getItem(SAVE)) } catch {}
    this.completed=new Set(Array.isArray(save?.done)?save.done:[])
    this.cash=Number.isFinite(save?.cash)?save.cash:0
    this.marker=beacon(); this.markers=[]; this.blips=[]
    ctx.scene.add(this.marker)
    this.elapsed=0; this.prompt=''; this.remaining=null
    this.refresh()
    ctx.events.on('cash',e=>{
      if(Number.isFinite(e?.amount)) { this.cash+=e.amount; this.save() }
    })
    for(const name of ['knockout','booked']) ctx.events.on(name,()=>{if(this.active) this.fail('Run interrupted')})
    ctx.events.on('retry',()=>this.retry())
  }
  save() {
    try { localStorage.setItem(SAVE,JSON.stringify({done:[...this.completed],cash:this.cash})) } catch {}
  }
  refresh() {
    this.marker.visible=!!this.active
    this.blips.length=0
    let next=false
    for(const job of MISSIONS) {
      if(this.active || (!job.side && (next || this.completed.has(job.id)))) continue
      if(!job.side) next=true
      this.blips.push({...this.places[job.start],job,name:job.name,kind:job.side?'side':'story'})
    }
    while(this.markers.length<this.blips.length) {
      const m=beacon(); this.markers.push(m); this.ctx.scene.add(m)
    }
    this.markers.forEach((m,i)=>{
      m.visible=i<this.blips.length
      if(m.visible) {
        const b=this.blips[i]
        m.position.set(b.x,this.ctx.world.heightAt(b.x,b.z,1e4)+.14,b.z)
        m.children[0].material.color.setHex(b.job.side?0x79ded1:0xffc479)
      }
    })
    if(this.active && this.target) this.blips.push(this.target)
  }
  start(id) {
    const job=typeof id==='object'?id:MISSIONS.find(m=>m.id===id||m.name===id)
    if(this.active || !job) return false
    this.active=job; this.failed=null; this.index=-1
    this.ctx.events.emit('missionStart',job)
    this.next()
    return true
  }
  retry() { return this.failed?this.start(this.failed):false }
  // The jobs were written for Carter. Whoever is playing hears their own name.
  named(text) {const n=this.ctx.player?.look?.name;return n&&text?text.replaceAll('Carter',n):text}
  say(text) {if(text) this.ctx.events.emit('say',{text:this.named(text),mission:true})}
  objective(text) {
    this.text=text
    this.ctx.events.emit('objective',{text})
  }
  navigate(p) {
    this.target=p
    this.refresh()
    if(p) {
      this.marker.position.set(p.x,this.ctx.world.heightAt(p.x,p.z,1e4)+.15,p.z)
      this.ctx.hud?.setWaypoint(p.x,p.z,'mission')
    } else this.ctx.hud?.clearWaypoint?.('mission')
  }
  next() {
    this.clearLead()
    this.step=this.active.steps[++this.index]
    if(!this.step) {
      const job=this.active
      this.completed.add(job.id)
      this.finish()
      this.ctx.events.emit('cash',{amount:job.reward,reason:job.name})
      this.ctx.events.emit('missionDone',job)
      return
    }
    const s=this.step
    this.stepTime=this.lost=this.checkpoint=0
    this.remaining=s.time??null
    if(s.type==='evade') {
      this.navigate(null)
      this.ctx.events.emit('crime',{type:'parade',severity:s.level,...this.ctx.player.pos})
    } else if(s.type==='race') return this.gate()
    else if(s.type==='quest') return this.ctx.quests.begin(s)
    else if(s.type==='hunt') {
      this.navigate({name:'Birds',kind:'follow',x:this.ctx.player.pos.x,z:this.ctx.player.pos.z})
      this.ctx.hud?.clearWaypoint?.('mission')
      this.marker.visible=false
      return this.ctx.critters.job.begin(s)
    }
    else {
      const at=s.choices?s.choices[Math.floor((this.ctx.rng??Math.random)()*s.choices.length)]:s.at
      this.navigate(this.places[at])
      if(s.type==='follow') this.beginLead()
    }
    this.objective(s.type==='talk'?'Meet the crew at '+this.target.name:s.text+(s.choices?' • '+this.target.name:''))
  }
  gate() {
    const list=this.step.via, p=this.places[list[this.checkpoint]]
    this.navigate(p)
    this.objective('Drive through gate '+(this.checkpoint+1)+' / '+list.length+' • '+p.name)
  }
  beginLead() {
    const {ctx,step}=this, p=ctx.player.vehicle?.pos??ctx.player.pos
    this.path=step.goose?[{x:p.x,z:p.z}]:route(ctx.world,p,this.target)
    if(!this.path.length) this.path=[snap(ctx.world,p.x,p.z)]
    this.path.push(this.target)
    this.segment=1; this.leadDist=step.goose?4:11
    this.lead=step.goose?(this.goose??=thief()):(this.van??=createCarMesh('van',0x3586ba))
    ctx.scene.add(this.lead)
    this.lead.position.set(this.path[0].x,p.y,this.path[0].z)
    this.moving={x:this.path[0].x,z:this.path[0].z,name:step.goose?'Toque thief':'Sound van',kind:'follow'}
    this.blips[0]=this.moving
    this.follow(0,p)
    if(step.goose) ctx.events.emit('goose',this.lead.position)
  }
  follow(dt,p) {
    const path=this.path, g=this.lead, goose=this.step.goose
    const gap=distance(p,g.position), max=goose?48:85
    if((this.stepTime>3 || dt===0) && this.segment<path.length) {
      this.leadDist+=dt*(goose?3.25:9)*(gap>max*.72 ? 0.65:1)
      while(this.segment<path.length) {
        const a=path[this.segment-1], b=path[this.segment], d=distance(a,b)
        if(d<=this.leadDist) {
          this.leadDist-=d; this.segment++
          g.position.x=b.x;g.position.z=b.z
          continue
        }
        const f=this.leadDist/d
        g.position.x=a.x+(b.x-a.x)*f; g.position.z=a.z+(b.z-a.z)*f
        g.rotation.y=-Math.atan2(b.x-a.x,a.z-b.z)
        break
      }
    }
    const {x,z}=g.position
    g.position.y=this.ctx.world.heightAt(x,z,g.position.y)
    if(goose) {
      const air=Math.min(1,this.stepTime/4,distance(g.position,this.target)/9)
      g.position.y+=.06*Math.abs(Math.sin(this.elapsed*10))+.92*air
      const flap=.74*air*Math.sin(this.elapsed*12)-1.18*(1-air)
      g.children[6].rotation.z=-flap;g.children[7].rotation.z=flap
      if(Math.floor(this.stepTime/9)!==Math.floor((this.stepTime-dt)/9)) this.ctx.events.emit('goose',g.position)
    } else {
      const wheels=g.userData.wheels
      if(wheels && this.stepTime>3 && this.segment<path.length) for(const wheel of wheels) wheel.rotation.x-=dt*24
    }
    this.moving.x=x;this.moving.z=z
    this.marker.position.set(x,g.position.y+.15,z)
    this.lost=gap>max?this.lost+dt:0
    if(this.lost>=8) return this.fail('Lost sight of the '+(goose?'goose':'van'))
    if(dt && this.segment===path.length && gap<14) this.next()
  }
  clearLead() {
    if(this.lead) this.ctx.scene.remove(this.lead)
    this.lead=null; this.lost=0
  }
  finish() {
    this.clearLead()
    this.active=this.step=null; this.remaining=null; this.prompt=''
    this.navigate(null); this.objective(''); this.save()
  }
  fail(text) {
    this.failed=this.active
    this.finish()
    this.ctx.events.emit('toast',{text,sub:'Y  /  Retry '+this.failed.name})
  }
  update(dt) {
    const {player,input,events}=this.ctx
    const pos=player.vehicle?.pos??player.pos
    this.elapsed+=dt
    this.prompt=''
    for(let i=-1;i<this.markers.length;i++) {
      const m=i<0?this.marker:this.markers[i]
      if(!m.visible) continue
      const eye=this.ctx.camera?.position
      if(eye) m.children[1].material.uniforms.near.value=Math.max(0,Math.min(1,(Math.hypot(eye.x-m.position.x,eye.z-m.position.z)-5)/9))
      m.children[2].position.y=3.5+.35*Math.sin(this.elapsed*2)
      m.children[2].rotation.y+=dt*1.5
    }
    if(!this.active && this.failed && input.pressed('retry')) return this.retry()
    const at=!player.vehicle && this.ctx.vis.shop?.userData.station(pos)
    if(at) {
      this.prompt=at.label
      // On a controller Y does what the sign says, unless a job wants it right here.
      const job=this.active && this.target && distance(pos,this.target)<=8
      if(input.pressed(at.key) || input.padUsed && !job && input.pressed('interact')) { if(at.key==='outfit') this.ctx.vis.shop.userData.mirror(player); events.emit(at.key,at.part); return }
    } else if(distance(pos,this.places.home)<15 && !player.vehicle && !this.ctx.world.room?.inside(pos.x,pos.z)) {
      this.prompt='Shop inside. Walk in the door'
    }
    if(!this.active) {
      let near=null,range=14
      for(const b of this.blips) {
        const d=distance(pos,b)
        if(d<range) {near=b;range=d}
      }
      if(near && !(at && input.padUsed)) {
        this.prompt='G  /  '+near.name+(this.prompt?'    ·    '+this.prompt:'')
        if(input.pressed('interact')) this.start(near.job)
      } else if(this.failed && !this.prompt) this.prompt='Y  /  Retry '+this.failed.name
      return
    }
    this.stepTime+=dt
    if(this.remaining!==null && (this.remaining-=dt)<=0) return this.fail('Time ran out')
    const s=this.step, car=player.vehicle
    if(s.type==='evade') {
      if(this.stepTime>.8 && !this.ctx.police?.level) this.next()
      return
    }
    if(s.type==='follow') return this.follow(dt,pos)
    if(s.type==='quest') {
      const q=this.ctx.quests
      this.prompt=q.prompt
      if(q.now.done) {q.now.done=false;this.next()}
      return
    }
    if(s.type==='hunt') {
      const job=this.ctx.critters.job
      this.prompt=job.prompt
      if(job.done) {job.done=false;this.next()}
      return
    }
    if(driving.has(s.type) && !car) {
      this.prompt='Find a vehicle  ·  E  /  Get in'
      return
    }
    const d=distance(pos,this.target)
    if(d>(s.type==='race'||s.type==='stunt'?16:car?12:8)) return
    if(s.type==='talk'||s.type==='collect'||s.type==='deliver') {
      this.prompt=s.type==='talk'?'G  /  Talk':s.type==='collect'?'G  /  Pick up':'G  /  Deliver'
      if(!input.pressed('interact')) return
      this.say(s.line)
    }
    if(s.type==='stunt' && Math.abs(car.speed)<s.speed) {this.prompt='Circle back  ·  47 km/h minimum';return}
    if(s.type==='race' && ++this.checkpoint<s.via.length) {
      events.emit('checkpoint'); this.gate();return
    }
    this.next()
  }
}
