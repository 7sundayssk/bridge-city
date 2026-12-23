// Challenge another player, or spar with the computer: the street zooms away and the arena opens.
import {B,Bout,STEP,Sparring,readSnapshot} from './bout.js'
import {Arena} from './arena.js'
import {BECKETT,DEFAULT_LOOK} from '../people/character.js'
const css=`
.bc.duel{z-index:45}.bc.duel [hidden]{display:none!important}
.duel .bars{position:absolute;top:max(14px,env(safe-area-inset-top));left:3vw;right:3vw;display:grid;grid-template-columns:1fr auto 1fr;gap:14px;align-items:start}
.duel .side{text-shadow:0 2px 6px #000}.duel .side:last-child{text-align:right}.duel .who{font-weight:900;font-size:clamp(14px,1.8vw,24px);letter-spacing:.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.duel .bar{height:clamp(16px,2.4vw,28px);background:#3a1522;border:2px solid #ffe7bd;border-radius:5px;overflow:hidden;position:relative;transform:skewX(-14deg)}
.duel .side:last-child .bar{transform:skewX(14deg)}.duel .bar i{position:absolute;inset:0;transform-origin:right;background:#ff6d5a}
.duel .bar i+i{background:linear-gradient(#ffe48a,#f7a52f)}.duel .side:last-child .bar i{transform-origin:left}.duel .bar i:first-child{transition:transform .5s .25s}
.duel .meter{height:7px;width:46%;margin-top:5px;background:#17182c;border-radius:4px;overflow:hidden}.duel .side:last-child .meter{margin-left:auto}.duel .meter i{display:block;height:100%;background:#82ead8;transform-origin:left}.duel .side:last-child .meter i{transform-origin:right}.duel .meter.full i{background:#d6fff6}
.duel .pips{height:14px;margin-top:5px;letter-spacing:4px;color:#ffcb86;font-size:14px;line-height:1}.duel .clock{font-weight:1000;font-size:clamp(28px,4.4vw,58px);line-height:.95;min-width:1.35em;text-align:center;text-shadow:0 3px 0 #30283c}
.duel .shout{position:absolute;top:19%;left:0;right:0;text-align:center;font-weight:1000;font-size:clamp(38px,min(8vw,15vh),120px);line-height:.95;letter-spacing:-.04em;transform:skewX(-7deg);color:#ffedc7;text-shadow:0 5px 0 #a13a3a,0 10px 30px #000a;overflow-wrap:anywhere;padding:0 4vw}
.duel .shout small{display:block;font-size:.3em;letter-spacing:.06em;margin-top:.4em;color:#ffcb86;text-shadow:0 2px 6px #000}
.duel .combo{position:absolute;top:30%;font-weight:1000;font-size:clamp(20px,3vw,40px);color:#ffcb86;text-shadow:0 3px 0 #30283c}
.duel .help{position:absolute;bottom:14px;left:0;right:0;text-align:center;font-size:13px;text-shadow:0 1px 5px #000}.duel .help b{color:#ffcb86}
.duel .quit{position:absolute;top:calc(max(14px,env(safe-area-inset-top)) + 84px);left:50%;transform:translateX(-50%);pointer-events:auto;font-size:12px;padding:5px 12px}
.duel .after{position:absolute;bottom:46px;left:0;right:0;display:flex;gap:10px;justify-content:center;pointer-events:auto}
.duel .wipe{position:absolute;inset:0;background:#fff4d8;opacity:0;transition:opacity .16s}.duel .wipe.on{opacity:1}
.duel .pads{display:none}.duel .pads button{pointer-events:auto;touch-action:none;position:absolute;width:62px;height:62px;border-radius:50%;padding:0;font-size:13px;background:#302c42b8}
@media(pointer:coarse){.duel .pads{display:block}.duel .help{display:none}}
.duel .spot{position:absolute;left:50%;bottom:16%;transform:translateX(-50%);padding:16px 22px;text-align:center;pointer-events:auto;max-width:92vw}.duel .spot strong{display:block;font-size:20px;margin-bottom:10px;overflow-wrap:anywhere}.duel .spot .actions{justify-content:center}
.duel .list{display:grid;gap:8px;margin:14px 0}.duel .row{display:flex;gap:12px;align-items:center;justify-content:space-between}.duel .row span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.duel .row small{color:#d8cfd8;font-weight:500;margin-left:8px}
`
const html=`<div class="fight" hidden><div class="bars">
<div class="side"><div class="bar"><i></i><i></i></div><div class="who"></div><div class="meter"><i></i></div><div class="pips"></div></div><div class="clock"></div>
<div class="side"><div class="bar"><i></i><i></i></div><div class="who"></div><div class="meter"><i></i></div><div class="pips"></div></div></div>
<button class="quit">Leave fight</button><div class="combo"></div><div class="shout"></div>
<div class="after" hidden><button class="primary again">Rematch</button><button class="leave">Back to the street</button></div>
<div class="help"><b>A D</b> move · <b>W</b> jump · <b>S</b> crouch · <b>J</b> punch · <b>K</b> kick · <b>L</b> block · <b>I</b> slapshot (needs energy) · <b>S+J</b> uppercut · <b>S+K</b> sweep</div>
<div class="pads"></div></div>
<div class="sheet people" hidden><section class="panel glass"><div class="tag">Under the Broadway Bridge</div><h2>Pick a fight</h2><div class="list online"></div><div class="tag">Spar with the computer</div><div class="list cpu"></div><div class="actions"><button class="close">Close</button></div></section></div>
<div class="spot glass" hidden><strong></strong><div class="actions"><button class="primary yes">Fight　K</button><button class="no">Not now　N</button></div></div><div class="wipe"></div>`
const KEYS={KeyA:B.left,ArrowLeft:B.left,KeyD:B.right,ArrowRight:B.right,KeyW:B.up,ArrowUp:B.up,Space:B.up,KeyS:B.down,ArrowDown:B.down,KeyJ:B.punch,KeyK:B.kick,KeyL:B.block,ShiftLeft:B.block,KeyI:B.special,KeyU:B.special}
const PADS=[['◀',B.left,{left:'18px',bottom:'60px'}],['▶',B.right,{left:'142px',bottom:'60px'}],['▲',B.up,{left:'80px',bottom:'108px'}],['▼',B.down,{left:'80px',bottom:'18px'}],['Punch',B.punch,{right:'150px',bottom:'34px'}],['Kick',B.kick,{right:'84px',bottom:'74px'}],['Block',B.block,{right:'18px',bottom:'34px'}],['Shot',B.special,{right:'18px',bottom:'124px'}]]
const RIVALS=[['Carter',DEFAULT_LOOK,.3],['Mister Freeze-up',{...DEFAULT_LOOK,name:'Mister Freeze-up',skin:'#e2b08f',hat:'toque',hatColor:'#2f6fa8',top:'parka',topColor:'#dfe9ef',topText:'',bottomColor:'#2b3a52',shoes:'boots',beard:'full',beardColor:'#e9edf0',hairColor:'#e9edf0'},.62],['The Zamboni',{...DEFAULT_LOOK,name:'The Zamboni',skin:'#a86f50',hat:'none',hairStyle:'bald',top:'jersey',topColor:'#1f5b45',topText:'99',build:1,height:1.98,bottomColor:'#222630',beard:'short'},.92]]
export class Duel {
  constructor(ctx){
    this.ctx=ctx;this.active=false;this.prompt='';this.keys=new Map();this.pending=null;this.offer=null;this.quiet=new Map()
    const n=ctx.rivals,rival=(p,fn)=>{if(this.active&&this.rival?.id===p.id)fn()}
    n.on('challenge',p=>this.challenged(p));n.on('answer',(p,d)=>this.answered(p,d))
    n.on('keys',(p,d)=>rival(p,()=>{if(this.host&&Number.isInteger(d.i))this.remote=d.i&255;this.heard=0}))
    n.on('bout',(p,d)=>rival(p,()=>{if(this.host||d.g!==this.bouts)return;const s=readSnapshot(d.v);if(s&&s.tick>=(this.view?.tick??0)){this.view=s;this.heard=0;for(const e of Array.isArray(d.e)?d.e.slice(0,12):[])this.happen(e)}}))
    n.on('again',p=>rival(p,()=>{this.theirs=true;this.rematch()}))
    n.on('leave',p=>rival(p,()=>this.walkover()));n.on('gone',p=>{if(this.offer===p)this.dismiss();rival(p,()=>this.walkover())})
    if(typeof document==='undefined')return
    const root=this.root=document.createElement('div');root.className='bc duel';root.innerHTML='<style>'+css+'</style>'+html;document.body.append(root)
    this.$=q=>root.querySelector(q)
    this.sides=[...root.querySelectorAll('.side')].map(e=>({bar:e.querySelectorAll('.bar i'),who:e.querySelector('.who'),meter:e.querySelector('.meter'),pips:e.querySelector('.pips')}))
    for(const [label,bit,at] of PADS){const b=document.createElement('button');b.textContent=label;Object.assign(b.style,at);b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);this.keys.set('pad'+bit,bit)};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>this.keys.delete('pad'+bit);this.$('.pads').append(b)}
    this.$('.close').onclick=()=>this.shut();this.$('.yes').onclick=()=>this.accept();this.$('.no').onclick=()=>this.decline()
    this.$('.quit').onclick=this.$('.leave').onclick=()=>this.leave();this.$('.again').onclick=()=>{this.mine=true;if(this.rival)n.send('again',{},this.rival.id);this.$('.again').textContent='Waiting…';this.rematch()}
    addEventListener('keydown',e=>{
      if(!this.active){if(this.listing&&e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();this.shut()}return}
      if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();this.leave();return}
      if(KEYS[e.code]&&!e.metaKey&&!e.ctrlKey){e.preventDefault();e.stopImmediatePropagation();this.keys.set(e.code,KEYS[e.code])}
    },true)
    addEventListener('keyup',e=>this.keys.delete(e.code),true);addEventListener('blur',()=>this.keys.clear())
  }
  // ---- on the street
  update(dt){
    const {ctx}=this,input=ctx.input
    if(this.pending&&(this.pending.t-=dt)<=0){ctx.hud?.toast(this.pending.p.name,'No answer');this.pending=null}
    if(this.offer&&(this.offerTime-=dt)<=0)this.decline()
    const near=!ctx.player.vehicle&&!this.offer?ctx.rivals.near():null
    this.prompt=near?'K  /  Challenge '+near.name:''
    if(input.pressed('fight')){if(this.offer)this.accept();else if(near)this.challenge(near);else this.list()}
    else if(this.offer&&input.pressed('decline'))this.decline()
  }
  list(){
    const {ctx}=this,on=this.$('.online'),cpu=this.$('.cpu'),here=ctx.player.pos;this.listing=true;on.replaceChildren();cpu.replaceChildren()
    const row=(box,name,note,fn,off)=>{const r=document.createElement('div'),s=document.createElement('span'),m=document.createElement('small'),b=document.createElement('button');r.className='row';s.textContent=name;m.textContent=note;s.append(m);b.textContent=off||'Fight';b.disabled=!!off;b.onclick=()=>{this.shut();fn()};r.append(s,b);box.append(r)}
    const people=[...ctx.rivals.peers.values()].filter(p=>p.known).sort((a,b)=>a.pos.distanceTo(here)-b.pos.distanceTo(here))
    for(const p of people)row(on,p.name,Math.round(p.pos.distanceTo(here))+' m away',()=>this.challenge(p),p.busy?'Busy':'')
    if(!people.length){const p=document.createElement('p');p.className='small';p.textContent=ctx.rivals.online?'Nobody else is in the lobby right now.':'You are not connected to a live lobby.';on.append(p)}
    RIVALS.forEach(([name,look,level],i)=>row(cpu,name,['Easy','Hard','Brutal'][i],()=>this.start({look,level})))
    this.$('.people').hidden=false;ctx.input.setBlocked(true)
  }
  shut(){this.listing=false;this.$('.people').hidden=true;this.ctx.input.setBlocked(false)}
  challenge(p){
    if(this.pending||this.active)return
    this.pending={p,t:20};this.ctx.rivals.send('challenge',{},p.id);this.ctx.hud?.toast(p.name,'Challenge sent')
  }
  challenged(p){
    const now=this.ctx.realTime??0
    if(!p.known||now<(this.quiet.get(p.id)??0))return
    if(this.ctx.rivals.busy||this.offer||this.listing){this.ctx.rivals.send('answer',{yes:0},p.id);return}
    if(this.pending?.p===p){if(this.ctx.rivals.link.id<p.id)return;this.pending=null;this.offer=p;this.accept();return} // both asked at once
    this.offer=p;this.offerTime=18;this.$('.spot strong').textContent=p.name+' wants to fight you';this.$('.spot').hidden=false;this.ctx.audio?.click?.()
  }
  dismiss(){this.offer=null;this.$('.spot').hidden=true}
  accept(){const p=this.offer;this.dismiss();if(!p)return;this.pending=null;this.ctx.rivals.send('answer',{yes:1},p.id);this.start({rival:p,host:false})}
  decline(){const p=this.offer;this.dismiss();if(p){this.quiet.set(p.id,(this.ctx.realTime??0)+20);this.ctx.rivals.send('answer',{yes:0},p.id)}}
  answered(p,d){
    if(this.pending?.p!==p){if(d.yes)this.ctx.rivals.send('leave',{},p.id);return}
    this.pending=null
    if(d.yes)this.start({rival:p,host:true});else this.ctx.hud?.toast(p.name,'Not right now')
  }
  // ---- in the arena
  start({rival=null,host=true,look,level}){
    const {ctx}=this;if(this.active)return
    if(this.listing)this.shut();this.dismiss()
    this.active=true;this.bouts=0;this.rival=rival;this.host=host;this.level=level;this.zoom=0;this.fov=ctx.camera.fov;this.keys.clear()
    ctx.input.setBlocked(true);this.arena??=new Arena(ctx.renderer)
    const mine={...ctx.player.look,...(ctx.net?.on&&{name:ctx.net.me})},other=rival?rival.look??{...BECKETT,name:rival.name}:look
    this.me=host?0:1;this.names=host?[mine.name,rival?.name??other.name]:[rival.name,mine.name];this.looks=host?[mine,other]:[other,mine]
    this.arena.cast(this.looks);this.begin()
    this.wide=[innerWidth,innerHeight]
  }
  begin(){
    this.bouts++
    this.bout=this.host?new Bout():null;this.view=this.host?null:{tick:0,state:'intro',time:0,clock:60,round:1,pucks:[],f:new Bout().f}
    this.ai=this.rival?null:new Sparring(this.level);this.acc=this.sendTimer=this.heard=0;this.remote=0;this.sent=-1;this.mine=this.theirs=false;this.over=null;this.outbox=[];this.shout='';this.shoutTime=0;this.verdict=null
    this.$('.after').hidden=true;this.$('.again').hidden=false;this.$('.again').textContent='Rematch';this.sides.forEach((s,i)=>{s.who.textContent=this.names[i]})
  }
  rematch(){if(this.over&&(this.rival?this.mine&&this.theirs:this.mine)&&!this.gone)this.begin()}
  buttons(){
    let k=0;for(const v of this.keys.values())k|=v
    let pad;try{pad=[...(navigator.getGamepads?.()??[])].find(p=>p?.connected)}catch{}
    if(pad){const b=i=>pad.buttons[i]?.pressed,x=pad.axes[0]??0,y=pad.axes[1]??0
      if(b(14)||x<-.4)k|=B.left;if(b(15)||x>.4)k|=B.right;if(b(0)||b(12)||y<-.6)k|=B.up;if(b(13)||y>.5)k|=B.down;if(b(2))k|=B.punch;if(b(1))k|=B.kick;if(b(5)||b(7))k|=B.block;if(b(3))k|=B.special}
    return k
  }
  happen(e){
    if(!e||typeof e!=='object')return
    const {arena:a}=this,ev=this.ctx.events,x=Number.isFinite(e.x)?Math.max(-6,Math.min(6,e.x)):0,y=Number.isFinite(e.y)?Math.max(0,Math.min(5,e.y)):1
    if(e.type==='hit'){a.burst(x,y,e.heavy?14:7,e.heavy?'#ffb03c':'#ffe9a8');a.shake=Math.max(a.shake,e.heavy?.09:.03);ev.emit('thump',null);if(e.combo>1){const c=this.$('.combo');c.textContent=(e.combo|0)+' hits';c.style.left=e.i?'':'5vw';c.style.right=e.i?'5vw':'';this.comboTime=1.1}}
    else if(e.type==='block'){a.burst(x,y,4,'#82ead8');ev.emit('punch')}
    else if(e.type==='swing'||e.type==='shot'||e.type==='jump')ev.emit(e.type==='jump'?'jump':'punch')
    else if(e.type==='fight')this.call('FIGHT!','',.8)
    else if(e.type==='round'){const w=e.winner===0||e.winner===1?e.winner:-1;this.call(e.how==='time'?'TIME!':'K.O.!',w<0?'Draw':this.names[w]+(e.flawless?' wins, untouched':' wins the round'),2.8);a.shake=.13}
  }
  call(text,sub,time){const s=this.$('.shout'),m=document.createElement('small');m.textContent=sub;s.replaceChildren(text,m);this.shoutTime=time}
  walkover(){
    if(!this.active||this.gone)return
    this.gone=true
    if(!this.over){this.over={};this.call('YOU WIN',this.rival.name+' left the fight',1e9)}
    this.$('.after').hidden=false;this.$('.again').hidden=true
  }
  leave(){if(this.rival&&!this.gone)this.ctx.rivals.send('leave',{},this.rival.id);this.end()}
  end(){
    const {ctx}=this;this.active=this.gone=false;this.$('.fight').hidden=true;this.arena.clear();this.rival=null;this.keys.clear()
    ctx.input.setBlocked(false);ctx.camera.fov=this.fov;ctx.camera.updateProjectionMatrix();ctx.followCam.started=false
    if(ctx.hud?.root)ctx.hud.root.hidden=false
    this.$('.wipe').classList.add('on');setTimeout(()=>this.$('.wipe').classList.remove('on'),170)
  }
  frame(dt){
    const {ctx}=this,cam=ctx.camera
    if(this.zoom<1){ // the street rushes in, then a flash cuts to the arena
      this.zoom=Math.min(1,this.zoom+dt/.75)
      cam.fov=this.fov*(1-.86*this.zoom*this.zoom);cam.updateProjectionMatrix();if(ctx.hud?.root)ctx.hud.root.hidden=true
      const p=ctx.player.pos;cam.lookAt(p.x,p.y+ctx.player.look.height*.7,p.z);cam.rotateZ(this.zoom*this.zoom*.5)
      this.$('.wipe').classList.toggle('on',this.zoom>.76);ctx.post.render(ctx.scene,cam,ctx.night)
      if(this.zoom===1){this.$('.fight').hidden=false;setTimeout(()=>this.$('.wipe').classList.remove('on'),60)}
      return
    }
    const keys=this.buttons(),net=ctx.rivals
    if(this.rival&&!this.gone&&(this.heard+=dt)>7)this.walkover()
    if(this.gone&&this.host&&this.bout.state!=='over')this.remote=0
    if(this.host){
      this.acc=Math.min(.1,this.acc+dt)
      while(this.acc>=STEP){
        this.acc-=STEP;if(!(this.gone&&this.over))this.bout.step([keys,this.rival?this.remote:this.ai.think(this.bout,1)])
        for(const e of this.bout.events.splice(0)){this.happen(e);if(this.rival)this.outbox.push(e)}
      }
      const b=this.bout;this.view={tick:b.tick,state:b.state,time:b.time,clock:b.clock,round:b.round,pucks:b.pucks,f:b.f.map(f=>({...f}))}
      if(this.rival&&!this.gone&&(this.sendTimer-=dt)<=0){this.sendTimer=.045;net.send('bout',{g:this.bouts,v:b.snapshot(),e:this.outbox.splice(0,12)},this.rival.id)}
    }else{
      if((this.sendTimer-=dt)<=0||keys!==this.sent){this.sendTimer=.12;this.sent=keys;net.send('keys',{i:keys},this.rival.id)}
      const v=this.view;if(!this.gone){v.time+=dt;for(const f of v.f)f.t+=dt*60;for(const p of v.pucks)p.x+=p.v*dt;if(v.state==='fight')v.clock=Math.max(0,v.clock-dt)}
    }
    const v=this.view
    if(v.state==='intro'&&this.shown!==v.round+':'+v.f[0].wins+v.f[1].wins){this.shown=v.round+':'+v.f[0].wins+v.f[1].wins;this.call('ROUND '+v.round,v.round===1?this.names[0]+' vs '+this.names[1]:'',1.9)}
    if(v.state!=='intro')this.shown=''
    if(v.state==='over'&&!this.over){
      const [a,b]=v.f,w=a.wins===b.wins?-1:a.wins>b.wins?0:1;this.over={winner:w}
      this.call(w<0?'DRAW':w===this.me?'YOU WIN':'YOU LOSE',w<0?'':this.names[w]+' takes it '+Math.max(a.wins,b.wins)+' to '+Math.min(a.wins,b.wins),1e9);this.$('.after').hidden=false
      if(w===this.me)ctx.events.emit('checkpoint')
    }
    if((this.shoutTime-=dt)<=0)this.$('.shout').replaceChildren()
    if((this.comboTime-=dt)<=0)this.$('.combo').textContent=''
    v.f.forEach((f,i)=>{const s=this.sides[i],h='scaleX('+f.hp/100+')';if(s.hp!==h){s.hp=h;for(const e of s.bar)e.style.transform=h}
      s.meter.firstChild.style.transform='scaleX('+f.energy/100+')';s.meter.classList.toggle('full',f.energy>=40);const w='●'.repeat(f.wins)+'○'.repeat(Math.max(0,2-f.wins));if(s.pips.textContent!==w)s.pips.textContent=w})
    const c=String(Math.ceil(v.clock));if(this.$('.clock').textContent!==c)this.$('.clock').textContent=c
    this.arena.draw(v,dt,ctx.post)
  }
}
