// Online play. Off until the player joins a lobby; solo play never touches the network.
import {createCarMesh} from '../vehicles/models.js'
import {VERSION,COLORS,MODES,cleanLook,cityHour} from '../../shared/online.js'
import {Remote,rideSeats} from './remote.js'
import {LENGTH} from './emotes.js'
import {NetUI} from './ui.js'
import {CrewQuest} from './quest.js'

const DELAY=170,SEND=100,HEARTBEAT=2500
const WHY={full:'That lobby is full. Pick another one.',version:'The game was updated. Reload the page.',elsewhere:'You joined from another tab.',idle:'You were away for 15 minutes, so you left the lobby.'}
const colour=c=>typeof c==='number'?'#'+c.toString(16).padStart(6,'0'):c?.isColor?'#'+c.getHexString():typeof c==='string'?c:'#7d1f1c'
export class Net {
  constructor(ctx) {
    this.ctx=ctx;this.on=false;this.players=new Map();this.muted=new Set();this.board=[];this.prompt='';this.offset=null;this.carNumber=0
    this.quest=new CrewQuest(this);this.ui=new NetUI(this)
    ctx.events.on('knockout',()=>{if(this.on) this.ui.toast('You’re down','A friend can help you up')})
    // Keeps the seat warm while the tab is in the background and the game loop sleeps.
    setInterval(()=>{if(this.on) this.send({t:'ping',n:performance.now()})},15e3)
  }
  get hour() {return this.on&&this.offset!==null?cityHour(performance.now()+this.offset):null}
  async lobbies() {const r=await fetch('/api/lobbies',{cache:'no-store'});if(!r.ok) throw Error('lobbies '+r.status);return r.json()}

  // where: {lobby} or {crew}. Resolves once the lobby lets us in.
  join(where,name) {
    this.leave();this.where=where;this.name=name
    this.key=[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('')
    return new Promise((yes,no)=>{this.settle={yes,no};this.open()})
  }
  open() {
    const url=new URL('/ws',location.href);url.protocol=url.protocol==='https:'?'wss:':'ws:'
    for(const k in this.where) url.searchParams.set(k,this.where[k])
    const ws=this.ws=new WebSocket(url);let why=null
    ws.onopen=()=>ws.send(JSON.stringify({t:'hi',v:VERSION,name:this.name,look:cleanLook(this.ctx.player.look),key:this.key}))
    ws.onmessage=e=>{if(ws!==this.ws) return;const m=JSON.parse(e.data);if(m.t==='bye') why=m.why;else this.receive(m)}
    ws.onclose=()=>{
      if(ws!==this.ws) return
      this.ws=null
      if(this.settle) {const s=this.settle;this.settle=null;return s.no(Error(WHY[why]??'Can’t reach the lobby. Check your connection and try again.'))}
      if(!this.on) return
      if(why) {this.leave();return this.ui.toast(WHY[why]??'You left the lobby','Back to solo play')}
      if((this.tries=(this.tries??0)+1)>9) {this.leave();return this.ui.toast('Lost the lobby','Back to solo play. Join again from the menu')}
      this.ui.status('Reconnecting…');this.retry=setTimeout(()=>this.open(),Math.min(6000,600*this.tries))
    }
  }
  send(m) {if(this.ws?.readyState===1) this.ws.send(JSON.stringify(m))}
  leave() {
    clearTimeout(this.retry);const ws=this.ws;this.ws=null
    if(ws) {try {if(ws.readyState===1) ws.send('{"t":"leave"}');ws.close()} catch {}}
    if(!this.on) return
    this.on=false;this.unride();for(const r of this.players.values()) r.dispose()
    this.players.clear();this.quest.set(null);this.board=[];this.prompt='';this.ctx.player.emote=null;this.ui.close();this.ctx.home.hang.lobby(null)
  }
  add(p) {
    this.players.get(p.id)?.dispose()
    const r=new Remote(this.ctx,p);r.onDropCar=c=>{if(this.ctx.player.vehicle===c||this.ctx.player.transition===c) this.unride()}
    this.players.set(p.id,r);return r
  }
  receive(m) {
    const r=this.players.get(m.id)
    switch(m.t) {
      case 'hi': {
        const first=!m.back
        for(const q of this.players.values()) q.dispose()
        this.players.clear();this.on=true;this.tries=0;this.id=m.id;this.slot=m.slot;this.me=m.name;this.color=COLORS[m.slot];this.lobby=m.lobby;this.done=m.done;this.board=m.board
        this.offset=m.now-performance.now();this.sent='';this.pins=[];this.sentLook=JSON.stringify(cleanLook(this.ctx.player.look))
        for(const p of m.players) this.add(p)
        if(first) this.arrive()
        const s=this.settle;this.settle=null;s?.yes(m);this.ui.open(first);this.ctx.home.hang.lobby(this)
        break
      }
      case 'join':this.add(m.p);this.ui.system(m.p.name+' joined');break
      case 'back':this.add(m.p);break
      case 'away':if(r) r.away=true;break
      case 'left':if(r) {this.ui.system(r.name+' left');r.dispose();this.players.delete(m.id)} break
      case 's':
        {const off=m.n-performance.now();this.offset+=(off-this.offset)*(off>this.offset?.5:.02)}
        for(const [id,...s] of m.p) this.players.get(id)?.push(m.n,s)
        break
      case 'pong':this.ping=performance.now()-m.n;break
      case 'look':r?.setLook(m.look);break
      case 'in':if(r) r.room=m.p;break
      case 'pins':this.pins=m.pins;this.ctx.home.hang.drawBoard();break
      case 'chat':if(!this.muted.has(m.id)) this.ctx.home.hang.heard(m.id,m.text),this.ui.chat(m.id,m.id===this.id?this.me:r?.name??'?',m.text);break
      case 'note':this.ui.system(m.text);if(this.ctx.home.inside) this.ctx.home.hang.note(m.text);break
      case 'emote':if(r&&!this.muted.has(m.id)) r.emote={e:m.e,t:0};break
      case 'pvp':this.ctx.rivals.heard(m);break
      case 'helped':if(this.ctx.revive()) this.ui.toast((r??this.players.get(m.by))?.name+' helped you up','Back on your feet');break
      case 'board': {
        const known=new Set(this.board.map(b=>b.id));this.board=m.board
        for(const b of m.board) if(b.open&&!known.has(b.id)&&b.host!==this.id) this.ui.system(this.nameOf(b.host)+' is starting '+b.name+' · press J to join')
        break
      }
      case 'quest':this.quest.set(m.q,m);break
      case 'won': {const names=m.crew.map(i=>this.nameOf(i));for(const i of m.crew) {const q=this.players.get(i);if(q) q.done++;else if(i===this.id) this.done++};this.ui.system(names.join(', ')+' finished '+m.name);break}
    }
    this.ui.dirty=true
  }
  nameOf(id) {return id===this.id?this.me:this.players.get(id)?.name??'Someone'}

  // Everyone starts outside the shop, side by side, each with a truck in their own colour.
  arrive() {
    const {ctx,slot}=this,row=slot%8,free=[]
    // The first 16 clear steps of sidewalk, nearest the shop door first.
    for(let i=0;free.length<=slot&&i<60;i++) {const [x,z]=ctx.curb(2.3,(i%2?1:-1)*Math.ceil(i/2)*1.2),y=ctx.world.heightAt(x,z);if(!ctx.world.collide({x,y,z},.55,y)) free.push([x,z])}
    ctx.spawnPoint=free[slot]??ctx.spawnPoint
    if(!ctx.player.vehicle&&!ctx.player.transition) {ctx.player.heading=ctx.curbHeading;ctx.player.respawn(...ctx.spawnPoint);ctx.followCam.started=false}
    if([ctx.player.vehicle,ctx.player.transition].includes(ctx.truck)) return
    if(ctx.truck.kind!=='pickup') ctx.shop.bring('pickup')
    const t=ctx.truck
    const mesh=createCarMesh('pickup',this.color),[x,z]=ctx.curb(-1.25,-8-7*row);ctx.scene.remove(t.mesh);ctx.scene.add(mesh)
    t.mesh=mesh;t.color=this.color;t.health=100;t.engineOn=true;t.sinking=false;t.pos.set(x,ctx.world.heightAt(x,z),z);t.heading=ctx.curbHeading;t.speed=t.steer=0;t.vel.set(0,0,0);t._prev.copy(t.pos);t._angle=t.heading;t._ground();t.grounded=true;t.render(1)
    this.car=t;ctx.traffic.curb.clear(ctx.curb(-1.25,-60),ctx.curb(-1.25,3))
  }

  // ---- abilities
  near(range,test) {
    const p=this.ctx.player.pos;let best=null,d=range
    for(const r of this.players.values()) {const at=test(r);if(!at||r.away||r.room) continue;const k=Math.hypot(at.x-p.x,at.z-p.z);if(k<d&&Math.abs(at.y-p.y)<2.8) {best=r;d=k}}
    return best
  }
  downed() {return this.near(2.8,r=>r.mode==='ragdoll'&&r.pos)}
  freeSeat(r) {
    const used=new Set([...this.players.values()].filter(q=>q.mode==='sit'&&q.ride?.[0]===r.id).map(q=>q.ride[1]))
    return rideSeats(r.car.kind,r.car.spec).findIndex((s,i)=>!used.has(i))
  }
  rideable() {const r=this.near(3.9,r=>r.driving&&Math.abs(r.car.speed)<5&&r.car.pos);return r&&this.freeSeat(r)>=0?r:null}
  // The E key, before the game looks for a car to drive.
  use() {
    if(!this.on) return false
    const down=this.downed()
    if(down) {this.send({t:'help',id:down.id});return true}
    const r=this.rideable(),p=this.ctx.player
    if(!r) return false
    this.seat=this.freeSeat(r);p.seatAt=rideSeats(r.car.kind,r.car.spec)[this.seat];r.car.name=r.name+'’s ride'
    if(!p.enter(r.car)) p.seatAt=null
    return true
  }
  unride() {
    const p=this.ctx.player,v=p.vehicle?.remote?p.vehicle:p.transition?.remote?p.transition:null
    if(!v) return
    p.door(v,p.seatAt?.x>0?1:-1,p.pos);p.seatAt=p.vehicle=p.transition=null;p.onFoot=p.grounded=true;p.vel.set(0,0,0)
  }
  doEmote(e) {
    const p=this.ctx.player
    if(!this.on||!LENGTH[e]||!p.onFoot||p.transition||p.health<=0) return
    p.emote={e,t:0};this.send({t:'emote',e})
  }
  cabTo(id) {
    const r=this.players.get(id),c=this.ctx
    if(!r?.buf.length) return
    if(c.police.level||c.missions.active||!this.quest.canCab) return this.ui.toast('No cab right now','Lose the police or finish the job first')
    this.unride();c.cab(r.pos.x,r.pos.z)
  }

  state() {
    const {ctx}=this,p=ctx.player,v=p.vehicle,riding=v?.remote,g=v&&!riding?v.pos:p.pos
    if(v&&!riding&&v!==this.car) {this.car=v;this.carNumber++}
    if(this.car&&this.car!==v&&this.car!==ctx.truck&&!ctx.traffic.bodies.includes(this.car)) {this.car=ctx.truck;this.carNumber++}
    const mode=riding?'sit':v?v.spec?.ride?'ride':'drive':p.health<=0?'ragdoll':p.transition||p.state.mode==='ride'?'foot':p.state.mode,c=this.car,r=x=>Math.round(x*100)/100
    const m=c?.mesh
    return [r(g.x),r(g.y),r(g.z),r(p.heading),Math.max(0,MODES.indexOf(mode)),r(v?0:p.speed),p.grounded?1:0,Math.round(p.health),
      c?[c.kind,colour(c.color),r(m.position.x),r(m.position.y),r(m.position.z),r(c.heading),r(m.rotation.x),r(m.rotation.z),r(c.steer||0),r(c.speed),c._braking?1:0,Math.round((100-Math.max(0,c.health))*.09),this.carNumber]:0,
      riding?[v.owner.id,this.seat]:0]
  }
  // Runs every frame before the local player, paused or not: the others keep moving.
  before(dt) {
    if(!this.on) return
    const t=performance.now()+this.offset-DELAY
    for(const r of this.players.values()) r.move(dt,t)
    const v=this.ctx.player.vehicle
    if(v?.remote&&v.owner.away) this.unride()
  }
  after(dt) {
    if(!this.on) return
    const {ctx}=this,p=ctx.player,now=performance.now(),eye=ctx.camera.position
    for(const r of this.players.values()) {
      const host=r.ride&&(r.ride[0]===this.id?(p.vehicle&&!p.vehicle.remote?p.vehicle:this.car):this.players.get(r.ride[0])?.car)
      r.distance=Math.hypot(r.pos.x-eye.x,r.pos.z-eye.z);r.show(dt,host,r.distance)
    }
    if(now-(this.lastSend??0)>=SEND) {
      const s=JSON.stringify(this.state())
      if(s!==this.sent||now-this.lastSend>HEARTBEAT) {this.lastSend=now;this.sent=s;this.send({t:'p',s:JSON.parse(s)})}
    }
    if(now-(this.lastLook??0)>1000&&!ctx.menuOpen) {
      this.lastLook=now;const l=JSON.stringify(cleanLook(p.look));if(l!==this.sentLook) {this.sentLook=l;this.send({t:'look',look:JSON.parse(l)})}
    }
    this.prompt=''
    if(!p.vehicle&&!p.transition&&p.health>0) {
      const d=this.downed(),r=d?null:this.rideable()
      if(d) this.prompt='E  —  Help '+d.name+' up';else if(r) this.prompt='E  —  Ride with '+r.name
    }
    this.ctx.home.hang.crowd(this);this.quest.update(dt);this.ui.update(dt)
  }
}
