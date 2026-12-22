// Shows the crew quest the server is running: markers, map dots, goal text, timer and reward.
import {beacon} from '../game/missions.js'
export class CrewQuest {
  constructor(net) {this.net=net;this.q=null;this.marks=[]}
  get canCab() {return !this.q||this.q.phase==='forming'||this.q.index===0}
  start(id) {if(this.free()) this.net.send({t:'q',a:'start',id})}
  join(id) {if(this.free()) this.net.send({t:'q',a:'join',id})}
  go() {this.net.send({t:'q',a:'go'})}
  leave() {this.net.send({t:'q',a:'leave'})}
  free() {
    if(this.q) return false
    if(this.net.ctx.missions.active) {this.net.ui.toast('Finish your solo job first','Then join the crew');return false}
    return true
  }
  invite() {return this.q?null:this.net.board.find(b=>b.open&&b.host!==this.net.id)}
  set(q,m) {
    const {ctx,ui}=this.net,had=this.q,ms=ctx.missions
    this.q=q
    if(!q) {
      if(!had) return
      for(const b of this.marks) b.visible=false
      ms.remaining=null;ms.prompt='';ms.refresh();ctx.events.emit('objective',{text:''});ctx.hud.clearWaypoint('crew')
      if(m?.won) {ctx.events.emit('cash',{amount:m.reward,reason:m.name});ctx.events.emit('missionDone',{name:m.name,reward:m.reward})}
      else if(m?.why) ui.toast(m.why,m.name)
      return
    }
    if(q.phase==='run'&&(had?.index!==q.index||had.phase!==q.phase)) {ui.toast(q.text,q.name+' · '+(q.index+1)+' of '+q.total);if(q.index) ctx.events.emit('checkpoint')}
    else if(had) for(const [i,s] of q.spots?.entries()??[]) if(q.type!=='hold'&&s.by&&!had.spots?.[i]?.by) {ctx.events.emit('checkpoint');ui.system(this.net.nameOf(s.by)+(q.type==='gates'?' cleared ':' found one at ')+s.name)}
    this.place()
  }
  place() {
    const {q}=this,{ctx}=this.net,ms=ctx.missions
    for(const b of ms.markers) b.visible=false
    ms.marker.visible=false;ms.blips.length=0
    const spots=q.phase==='run'?q.type==='gates'?q.spots.filter(s=>!s.by).slice(0,1):q.type==='collect'?q.spots.filter(s=>!s.by):q.spots:[]
    while(this.marks.length<spots.length) {const b=beacon();this.marks.push(b);ctx.scene.add(b)}
    this.marks.forEach((b,i)=>{const s=spots[i];b.visible=!!s;if(s) {b.position.set(s.x,ctx.world.heightAt(s.x,s.z,1e4)+.15,s.z);b.children[0].material.color.setHex(s.by?0x79ded1:0xffc479)}})
    for(const s of spots) ms.blips.push({x:s.x,z:s.z,name:s.name,kind:s.by?'side':'story'})
    this.spots=spots
  }
  update(dt) {
    const {q}=this,{ctx}=this.net
    if(!q) return
    ctx.missions.prompt=''
    const left=q.until?Math.max(0,(q.until-performance.now()-this.net.offset)/1000):null
    ctx.missions.remaining=q.phase==='run'?left:null
    this.t=(this.t??0)+dt
    for(const b of this.marks) if(b.visible) {b.children[2].position.y=3.5+.35*Math.sin(this.t*2);b.children[2].rotation.y+=dt*1.5}
    if((this.tick=(this.tick??0)-dt)>0) return
    this.tick=.25
    const p=ctx.player.vehicle?.pos??ctx.player.pos,n=q.crew.length
    let text
    if(q.phase==='forming') text=q.name+' starts in '+Math.ceil(left)+' s · crew of '+n+(n<q.min?' · needs '+q.min:'')
    else {
      const got=q.spots.filter(s=>s.by).length
      text=q.text+(q.type==='collect'?' · '+got+' / '+q.spots.length:q.type==='gates'?' · '+(got+1)+' / '+q.spots.length+' · '+this.spots[0]?.name:q.type==='hold'?' · '+got+' / '+q.spots.length+' held':' · '+q.arrived.length+' / '+n+' there')
      if(q.share&&n>2) text+=' · '+q.share+' cars at most'
      if(q.type==='hold'&&q.held) text+=' · hold…'
    }
    if(text!==this.goal||ctx.hud.goal!==text) {this.goal=text;ctx.events.emit('objective',{text})}
    // Point at the closest open spot. A place the player picked on the map wins.
    const dist=s=>Math.hypot(s.x-p.x,s.z-p.z),mine=q.spots?.find(s=>s.by===this.net.id),to=q.phase==='run'?(q.type==='hold'?mine??this.spots.filter(s=>!s.by).sort((a,b)=>dist(a)-dist(b))[0]:[...this.spots].sort((a,b)=>dist(a)-dist(b))[0]):null
    const w=ctx.hud.waypoint
    if(!to) ctx.hud.clearWaypoint('crew')
    else if(!w||w.source==='crew'&&(w.x!==to.x||w.z!==to.z)) ctx.hud.setWaypoint(to.x,to.z,'crew')
  }
}
