// Player against player: street punches and fight challenges. Two ways to know who else is here:
//   borrow(lobby)  the online lobby (src/net/net.js) owns the players and draws them; this only adds hits and duels.
//   attach(link)   no lobby: this file also shares positions and draws the others. Used by ?lobby=local for testing.
import * as THREE from 'three'
import {createCharacter,cleanLook} from '../people/character.js'
import {Animator} from '../people/anim.js'
const {sin,cos,hypot,atan2,exp}=Math
const num=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)?Math.min(b,Math.max(a,v)):null
const MODES=new Set(['foot','punch','ragdoll','hurt','swim','sit','drive','ride'])
export const cleanName=s=>String(s??'').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f]/g,'').trim().slice(0,20)||'Someone'
export class Rivals {
  constructor(ctx){
    this.ctx=ctx;this.peers=new Map();this.handlers={};this.link=null;this.timer=0;this.hello=0;this.dir=new THREE.Vector3()
    this.on('punch',(p,d)=>this.punched(p,d))
    ctx.events.on('look',()=>{this.hello=0})
  }
  get online(){return!!this.link}
  attach(link){this.link=link;this.hello=0;return this}
  // lobby: {on, id, players: Map of {id, name, pos, heading, mode, away, char}, send(message)}. Its server
  // must pass {t:'pvp', to, d} on to that player as {t:'pvp', from, d}, and its client calls heard(message).
  borrow(lobby){this.lobby=lobby;this.link=null;this.peers.clear();return this}
  heard(m){if(this.lobby?.on&&this.lobby.players.has(m?.from))this.follow(),this.receive(m.from,m.d)}
  follow(){
    const l=this.lobby
    if(!l.on){for(const id of [...this.peers.keys()])this.drop(id);this.link=null;return}
    if(this.link?.id!==l.id)this.link={id:l.id,send:({to,...d})=>{if(to)l.send({t:'pvp',to,d})}}
    for(const [id,p] of this.peers)if(l.players.get(id)!==p.body)this.drop(id)
    for(const q of l.players.values()){
      let p=this.peers.get(q.id)
      if(!p)this.peers.set(q.id,p={id:q.id,body:q,pos:q.pos,goal:q.pos,busy:false,get look(){return cleanLook({...q.char?.look,name:this.name})}})
      p.name=cleanName(q.name);p.mode=q.mode;p.heading=q.heading;p.known=!q.away&&!q.room&&q.mode!=='sit'
    }
  }
  detach(){for(const id of [...this.peers.keys()])this.drop(id);this.link=null}
  on(type,fn){(this.handlers[type]??=[]).push(fn)}
  send(type,data={},to){this.link?.send({...data,k:type,to})}
  receive(from,m){
    if(!m||typeof m!=='object'||!['string','number'].includes(typeof from)||from===this.link?.id||m.to&&m.to!==this.link?.id)return
    if(m.k==='bye'){this.drop(from);return}
    let p=this.peers.get(from)
    if(this.lobby){if(p)for(const f of this.handlers[m.k]??[])f(p,m);return}
    if(!p){
      if(this.peers.size>=24)return
      this.peers.set(from,p={id:from,name:'Someone',pos:new THREE.Vector3(),goal:new THREE.Vector3(),heading:0,turn:0,speed:0,mode:'foot',busy:false,known:false,seen:0})
      this.hello=0
    }
    p.seen=0
    if(m.k==='me')this.state(p,m);else if(m.k==='look'){p.name=cleanName(m.look?.name);p.look=cleanLook(m.look);if(p.char){p.char.setLook(p.look)}}
    else for(const f of this.handlers[m.k]??[])f(p,m)
  }
  state(p,m){
    const v=[num(m.x,-2e4,2e4),num(m.y,-50,400),num(m.z,-2e4,2e4),num(m.h,-10,10)]
    if(v.includes(null))return
    p.goal.set(v[0],v[1],v[2]);p.turn=v[3];p.speed=num(m.s,0,120)??0;p.mode=MODES.has(m.m)?m.m:'foot';p.combo=num(m.c,0,2)??0;p.busy=!!m.b
    if(!p.known||p.pos.distanceToSquared(p.goal)>400){p.pos.copy(p.goal);p.heading=p.turn}
    p.known=true
  }
  drop(id){
    const p=this.peers.get(id);if(!p)return
    this.peers.delete(id);if(p.char){p.char.group.removeFromParent();p.char.dispose()}
    for(const f of this.handlers.gone??[])f(p)
  }
  // Called when the local player's fist arrives. Tells that player's own game; it decides what happens to them.
  hit(pos,dir,range=1.45){
    let best=range,target=null
    for(const p of this.peers.values()){
      const x=p.pos.x-pos.x,z=p.pos.z-pos.z,d=hypot(x,z)
      if(p.known&&!p.busy&&p.mode!=='ragdoll'&&p.mode!=='drive'&&p.mode!=='ride'&&d<best&&Math.abs(p.pos.y-pos.y)<1.5&&x*dir.x+z*dir.z>d*.42){best=d;target=p}
    }
    if(!target)return null
    this.send('punch',{dx:dir.x,dz:dir.z,c:this.ctx.player.combo},target.id)
    this.ctx.events.emit('thump',{x:target.pos.x,z:target.pos.z})
    return target
  }
  punched(p,d){
    const me=this.ctx.player,now=this.ctx.realTime??0
    if(!p.known||p.busy||this.busy||me.health<=0||!me.onFoot||me.transition||now-(p.last??-9)<.3)return
    if(p.goal.distanceTo(me.pos)>3.2)return
    p.last=now
    const x=me.pos.x-p.goal.x,z=me.pos.z-p.goal.z,l=hypot(x,z)||1
    if(!me.struck(x/l,z/l,d.c===2))return
    this.ctx.events.emit('thump',me.pos)
    if(now-(p.told??-9)>6){p.told=now;this.ctx.hud?.toast(p.name,'Punched you')}
  }
  get busy(){return!!(this.ctx.duel?.active||this.ctx.menuOpen||this.ctx.busy||this.ctx.home?.inside)}
  // Nearest player on foot, for the challenge prompt.
  near(range=4.5){
    let best=range,t=null;const a=this.ctx.player.pos
    for(const p of this.peers.values()){const d=p.pos.distanceTo(a);if(p.known&&!p.busy&&d<best){best=d;t=p}}
    return t
  }
  update(dt){
    if(this.lobby)return this.follow()
    if(!this.link)return
    const me=this.ctx.player
    if((this.hello-=dt)<=0){this.hello=8;const{faceImage,...look}=me.look??{};this.send('look',{look})}
    if((this.timer-=dt)<=0){
      this.timer=.09;const p=me.vehicle?.pos??me.pos,r=v=>Math.round(v*100)/100
      this.send('me',{x:r(p.x),y:r(p.y),z:r(p.z),h:r(atan2(sin(me.heading),cos(me.heading))),s:r(Math.abs(me.speed||0)),m:me.state.mode,c:me.combo,b:this.busy?1:0})
    }
    for(const p of [...this.peers.values()]){
      if((p.seen+=dt)>12){this.drop(p.id);continue}
      if(!p.known)continue
      const k=1-exp(-dt*11);p.pos.lerp(p.goal,k)
      p.heading+=atan2(sin(p.turn-p.heading),cos(p.turn-p.heading))*k
      const close=hypot(p.pos.x-me.pos.x,p.pos.z-me.pos.z)<130
      if(close&&!p.char){p.char=createCharacter(p.look??{});p.anim=new Animator(p.char);p.view={world:this.ctx.world};this.ctx.scene.add(p.char.group);p.char.group.add(tag(p))}
      if(!p.char)continue
      const g=p.char.group,hidden=p.mode==='drive'||p.mode==='ride'
      g.visible=close&&!hidden;if(!g.visible)continue
      if(p.label!==p.name){const old=g.getObjectByName('tag');old?.material.map.dispose();old?.material.dispose();old?.removeFromParent();g.add(tag(p))}
      g.position.copy(p.pos);g.rotation.set(0,-p.heading,0)
      const v=p.view;v.mode=p.mode;v.speed=p.speed;v.grounded=true;v.turn=0
      if(p.mode==='punch'&&p.anim.mode!=='punch')p.anim.punch(p.combo)
      p.anim.update(dt,v)
    }
  }
}
function tag(p){
  p.label=p.name
  const c=document.createElement('canvas');c.width=512;c.height=96;const g=c.getContext('2d')
  g.font='800 50px system-ui';g.textAlign='center';g.textBaseline='middle';g.lineWidth=11;g.lineJoin='round';g.strokeStyle='#151729cc';g.fillStyle='#ffedc7'
  g.strokeText(p.name,256,48,490);g.fillText(p.name,256,48,490)
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map,depthWrite:false,transparent:true}));s.name='tag';s.scale.set(1.6,.3,1).divideScalar(p.char.scale);s.position.y=(p.char.look.height+.3)/p.char.scale
  return s
}
// ?lobby=local joins every tab of this browser together. For testing without an online lobby.
export function localLink(net,name='bridge.city.lobby'){
  const ch=new BroadcastChannel(name),id=Math.random().toString(36).slice(2,10)
  net.attach({id,send:m=>ch.postMessage({from:id,m})});ch.onmessage=e=>net.receive(e.data?.from,e.data?.m)
  addEventListener('pagehide',()=>ch.postMessage({from:id,m:{k:'bye'}}))
}
