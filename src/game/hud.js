import css from './hud-style.js'
import {route} from './roads.js'
import {showMenu} from './menu.js'
import {PLACES} from './missions-data.js'
import {PRIZES} from './prizes.js'
const markup=`
<div class="play">
  <div class="stats glass"><div class="stars"></div><div class="tag search"></div><span class="clock"></span><span class="cash"></span></div>
  <div class="objective glass" hidden><div class="tag">On the move</div><div class="goal"></div><div class="timer"></div></div>
  <div class="nav"><div class="place"><div class="tag area"></div><div class="street"></div></div><canvas class="mini" aria-label="Open map"></canvas></div>
  <div class="speed glass" hidden><b></b><div><div class="tag">km/h</div><div class="gear"></div></div></div>
  <div class="center toast glass" hidden><span class="tag"></span><strong></strong></div>
  <div class="center say" hidden></div><div class="center prompt glass" hidden></div>
  <div class="center pass" hidden><div class="tag">Job done</div><strong></strong><span></span></div>
  <div class="touch"><div data-control="look" class="look"></div><div class="stick" data-control="stick"><i></i></div>
  <div class="bank"><button data-control="sprint">Run</button><button data-control="jump">Jump</button><button data-control="enter">Enter</button>
  <button data-control="action">Punch</button><button data-control="interact">Use</button><button data-control="camera">View</button>
  <button data-control="radio">Radio</button><button data-control="outfit" hidden>Style</button><button data-control="shop" hidden>Shop</button><button data-control="fight">Fight</button><button data-control="retry" hidden>Retry</button></div>
  <button class="touchmenu" data-control="pause">Ⅱ</button></div>
  <div class="cinema" hidden><b></b><div class="tag"></div></div>
</div>
<div class="atlas" hidden><canvas class="bigmap"></canvas><div class="maptitle glass"><div class="tag">Bridge City / Saskatoon</div>Drag to pan · Tap to route</div>
<div class="mapkeys glass"><span style="color:#ffcb86">◆ Story</span>　<span style="color:#82ead8">◆ Side job</span>　<span style="color:#f78b9e">● Police</span>　<span class="distance"></span></div>
<div class="zoom glass"><button data-map="close">Close</button><button data-map="plus">＋</button><button data-map="minus">−</button><button data-map="home">Locate</button><button data-map="clear">Clear</button><button data-map="cab">Cab there</button></div></div>
<div class="sheet" hidden><section class="panel glass">
<div class="tag">Bridge City / Saskatoon</div><h2>Taking five</h2>
<label>Season<select name="season"><option value="summer">Summer</option><option value="winter">Winter</option></select></label>
<label>Time of day<input name="hour" type="range" min="0" max="23.75" step=".25"></label>
<label>Quality<select name="quality"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
<label>Cars<select name="cars"><option value="few">Very few</option><option value="normal">Normal</option><option value="more">More</option><option value="rush">Rush hour</option></select></label>
<label>Volume<input type="range" name="volume" min="0" max="1" step=".01"></label>
<label>Mute<input type="checkbox" name="muted"></label>
<label>Look sensitivity<input name="sensitivity" type="range" min=".2" max="3" step=".1"></label>
<div class="controls"><strong>WASD / arrows</strong> Move or drive　 <strong>Shift</strong> Sprint<br>
<strong>Space</strong> Jump / handbrake　 <strong>E / F</strong> Enter or exit<br>
<strong>Drag / mouse</strong> Look　 <strong>Click / X</strong> Punch　 <strong>C</strong> Camera<br>
<strong>Q / R</strong> Radio　 <strong>H</strong> Horn / whistle　 <strong>T</strong> Phone &amp; time<br>
<strong>G</strong> Interact　 <strong>V</strong> Outfit, <strong>B</strong> Shop, inside Seven Sundays　 <strong>Y</strong> Retry<br>
<strong>K</strong> Fight: challenge a player or spar　 <strong>M</strong> City map　 <strong>Esc / P</strong> Pause<br>
<strong>Gamepad</strong> Sticks move/look · A jump · B enter · X punch · Y interact, shop, outfit · triggers drive · bumpers tune · View map · Start pause</div>
<div class="actions"><button class="primary resume">Resume</button><button class="openmap">City map</button><button class="retry">Retry job</button></div>
<p class="credit">Streets, buildings and business names © OpenStreetMap contributors (ODbL). Elevation: Terrain Tiles on AWS, incl. data © Government of Canada. Fan-made city; the people and jobs are invented.</p>
</section></div>`
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const two=n=>String(n).padStart(2,'0')
const clock=h=>two(Math.floor(h)%24)+':'+two(Math.floor(h*60)%60)
const gold='#ffcb86',mint='#82ead8',ink='#191a2d'
function set(el,value) { if(el.textContent!==value) el.textContent=value }
function arc(g,x,y,r,a,b,colour,w) {
  g.beginPath();g.arc(x,y,r,a,b);g.strokeStyle=colour;g.lineWidth=w;g.stroke()
}
function badge(g,x,y,r,color,diamond) {
  g.beginPath()
  if(diamond) {g.moveTo(x,y-r);g.lineTo(x+r,y);g.lineTo(x,y+r);g.lineTo(x-r,y);g.closePath()}
  else g.arc(x,y,r,0,Math.PI*2)
  g.fillStyle=color;g.fill();g.lineWidth=1.8;g.strokeStyle=ink;g.stroke()
}
const touchText=s=>s.replace('G  /  ','Use  ·  ').replace('K  /  ','Fight  ·  ').replace('V  /  ','Style  ·  ').replace('B  /  ','').replace('Y  /  ','').replace(/E  [\/—]  /,'Enter  ·  ')
const padText=s=>s.replace(/\b([GVBE])  ([\/—])/g,(m,k,d)=>(k==='E'?'B':'Y')+'  '+d)
const police_busy=c=>(c.police?.level??0)>0||!!c.missions?.active
export class HUD {
  constructor(ctx) {
    this.touch=!!globalThis.matchMedia?.('(pointer:coarse)').matches
    this.ctx=ctx;this.mode='play';this.zoom=.6;this.cx=this.cz=0
    this.waypoint=null;this.route=[];this.tick=this.navTick=this.time=0
    this.money=ctx.missions?.cash??0;this.goal='';this.lastStreet=''
    this.deadlines={};this.loc={x:0,z:0};this.poi=Object.values(PLACES).concat(ctx.world.pois??[])
    this.mapPointers=new Map()
    const on=(name,fn)=>ctx.events.on(name,fn)
    on('cash',e=>{this.money+=e.amount})
    on('objective',e=>{this.goal=e.text})
    on('enterVehicle',e=>this.toast(e.vehicle.name??e.vehicle.kind?.toUpperCase(),e.vehicle.remote?'Riding along':'Now driving'))
    on('toast',e=>this.toast(e.text,e.sub))
    on('radio',e=>this.toast(e.station,'◖  Car radio  ◗    /    Q   R'))
    on('say',e=>{
      if(!this.root || (!e.mission && this.dialogueUntil>this.time)) return
      if(e.mission) this.dialogueUntil=this.time+4.8
      set(this.ui.say,e.text);this.flash('say',e.mission?4.8:2.8)
    })
    on('missionStart',e=>this.toast(e.name,e.side?'Side job':'Story'))
    on('missionDone',e=>{
      if(!this.root) return
      set(this.$('.pass strong'),e.name);set(this.$('.pass span'),'+ $'+e.reward+(PRIZES[e.id]?'  and  '+PRIZES[e.id].name:''));this.flash('pass',4)
    })
    for(const name of ['booked','knockout']) on(name,e=>{
      if(!this.root) return
      const fell=e?.why==='fall' // RAMPS
      set(this.$('.cinema b'),fell?'You died':name==='knockout'?'Out cold':'Picked up')
      set(this.$('.cinema .tag'),fell?ctx.net?.on?'Landed too hard. A friend can help you up':'Landed too hard':name==='knockout'?ctx.net?.on?'Hang on for a friend, or City Hospital':'Patched up at City Hospital':'Booked, then let go')
      this.flash('cinema',4.1)
    })
    on('outfit',()=>this.outfit())
    if(typeof document==='undefined') return
    if(!ctx.world.minimap) ctx.world.makeMinimap?.()
    const root=this.root=document.createElement('div')
    root.className='bc';root.innerHTML='<style>'+css+'</style>'+markup
    document.body.append(root)
    this.$=s=>root.querySelector(s)
    this.ui={}
    for(const el of root.querySelectorAll('[class]')) for(const k of el.classList) this.ui[k]=el
    this.ui.kmh=this.$('.speed b')
    this.ui.styleButton=this.$('[data-control=outfit]')
    this.ui.shopButton=this.$('[data-control=shop]')
    this.ui.retryButton=this.$('[data-control=retry]')
    this.ui.mini.onclick=()=>this.open('map')
    this.ui.resume.onclick=()=>this.open('play')
    this.ui.openmap.onclick=()=>this.open('map')
    this.ui.retry.onclick=()=>{this.open('play');ctx.missions?.retry()}
    this.bindMap()
    this.bindSettings()
    ctx.input?.bindTouch?.(root)
    this.key=e=>{
      if(ctx.menuOpen || ctx.net?.ui.typing || ctx.duel?.active || ctx.duel?.listing || e.repeat || !['Escape','KeyP','KeyM'].includes(e.code)) return
      if(e.target?.closest?.('input,select') && e.code!=='Escape') return
      e.preventDefault(); e.stopImmediatePropagation()
      this.open(this.mode==='play'?(e.code==='KeyM'?'map':'pause'):e.code==='KeyM'&&this.mode==='pause'?'map':'play')
    }
    window.addEventListener('keydown',this.key,true)
    this.resize=()=>{if(this.mode==='map') this.draw(true)}
    window.addEventListener('resize',this.resize)
  }
  get hour() {return this.ctx.hour??this.ctx.timeOfDay??this.ctx.settings?.hour??(17+(this.ctx.time??0)/120)%24}
  bindSettings() {
    const ctx=this.ctx, settings=ctx.settings??={}
    for(const el of this.root.querySelectorAll('[name]')) {
      const k=el.name
      if(k==='muted') el.checked=!!settings[k]
      else el.value=settings[k]??({quality:'high',season:'summer',cars:'normal',hour:this.hour,volume:.78,sensitivity:1})[k]
      el.oninput=()=>{
        const val=el.type==='checkbox'?el.checked:el.type==='range'?+el.value:el.value
        if(k==='season') ctx.world.setSeason?.(val)
        settings[k]=val
        if(k==='hour') {
          ctx.hour=ctx.timeOfDay=val
          ctx.world.setTime?.(val)
          this.$('h2').textContent='Taking five · '+clock(val)
        }
        if(k==='quality') {
          ctx.renderer?.setPixelRatio?.(Math.min(window.devicePixelRatio||1,{low:1,medium:1.35,high:2}[val]))
          if(ctx.renderer?.shadowMap) ctx.renderer.shadowMap.enabled=val!=='low'
        }
        if(k==='volume') ctx.audio?.setVolume(val)
        if(k==='muted') ctx.audio?.mute(val)
        ctx.events.emit('settings',{key:k,value:val,settings})
      }
    }
  }
  outfit() {
    const ctx=this.ctx
    if(ctx.menuOpen || !this.root) return
    if(ctx.player.mauled) return this.toast('No new clothes for you','The cats picked this look. It stays')
    ctx.paused=true;this.root.hidden=true
    const original=ctx.player.look
    ctx.menu=showMenu(ctx,{wardrobe:true,look:original,onLook:look=>ctx.player.setLook(look),
      onStart:look=>{ctx.player.setLook(look);this.root.hidden=false;this.open('play');if(ctx.followCam) ctx.followCam.started=false}})
  }
  open(mode) {
    const ctx=this.ctx, u=this.ui
    this.mode=mode
    ctx.paused=mode!=='play'
    ctx.input?.setBlocked?.(ctx.paused)
    ctx.events.emit('pause',{paused:ctx.paused,mode})
    if(!u) return
    ctx.audio?.click()
    u.play.hidden=mode!=='play';u.sheet.hidden=mode!=='pause';u.atlas.hidden=mode!=='map'
    if(mode==='map') {
      this.center(); this.mapPointers.clear()
      this.draw(true)
    } else if(mode==='pause') {
      u.retry.hidden=!ctx.missions?.failed
      this.$('[name=hour]').value=this.hour
      this.$('h2').textContent='Taking five · '+clock(this.hour)
    }
  }
  center() {
    const p=this.ctx.player.vehicle?.pos??this.ctx.player.pos
    this.cx=p.x; this.cz=p.z
  }
  bindMap() {
    const el=this.ui.bigmap, pointers=this.mapPointers
    const zoom=(factor,x=el.clientWidth/2,y=el.clientHeight/2)=>{
      const old=this.zoom
      this.zoom=clamp(old*factor,.07,5)
      this.cx+=(x-el.clientWidth/2)*(1/old-1/this.zoom)
      this.cz+=(y-el.clientHeight/2)*(1/old-1/this.zoom)
      this.draw(true)
    }
    el.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0015),e.offsetX,e.offsetY)}
    el.onpointerdown=e=>{
      el.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
      this.dragged=pointers.size>1?10:0
    }
    el.onpointermove=e=>{
      const p=pointers.get(e.pointerId)
      if(!p) return
      const dx=e.clientX-p.x,dy=e.clientY-p.y
      this.dragged+=Math.hypot(dx,dy)
      if(pointers.size===1) {
        this.cx-=dx/this.zoom;this.cz-=dy/this.zoom
      } else for(const other of pointers.values()) if(other!==p) {
        zoom(Math.hypot(other.x-e.clientX,other.y-e.clientY)/Math.max(1,Math.hypot(other.x-p.x,other.y-p.y)),(p.x+other.x)/2,(p.y+other.y)/2)
        break
      }
      p.x=e.clientX;p.y=e.clientY;this.draw(true)
    }
    el.onpointercancel=e=>pointers.delete(e.pointerId)
    el.onpointerup=e=>{
      if(pointers.delete(e.pointerId) && this.dragged<6) {
        const x=this.cx+(e.offsetX-el.clientWidth/2)/this.zoom,z=this.cz+(e.offsetY-el.clientHeight/2)/this.zoom
        this.setWaypoint(x,z);this.draw(true)
      }
    }
    for(const b of this.root.querySelectorAll('[data-map]')) b.onclick=()=>{
      switch(b.dataset.map) {
        case 'close':return this.open('play')
        case 'plus':return zoom(1.4)
        case 'minus':return zoom(1/1.4)
        case 'home':this.center();break
        case 'clear':this.clearWaypoint();break
        case 'cab':
          if(!this.waypoint) return this.toast('Tap the map first','Pick where the cab should take you')
          if(police_busy(this.ctx)) return this.toast('No cab will stop for you','Lose the police or finish the job first')
          {const q=this.waypoint;this.clearWaypoint('user');this.open('play');return this.ctx.cab?.(q.x,q.z)}
      }
      this.draw(true)
    }
  }
  setWaypoint(x,z,source='user') {
    this.waypoint={x,z,source}
    this.reroute()
  }
  clearWaypoint(source) {
    if(source && source!==this.waypoint?.source) return
    this.waypoint=null;this.route=[];this.metres=0
  }
  reroute() {
    const p=this.ctx.player.vehicle?.pos??this.ctx.player.pos
    this.route=route(this.ctx.world,p,this.waypoint)
    this.metres=0
    let last=p
    for(const q of this.route) {this.metres+=Math.hypot(q.x-last.x,q.z-last.z);last=q}
    this.loc.x=p.x;this.loc.z=p.z;this.navTick=.65
  }
  flash(id,duration) {
    this.deadlines[id]=(id==='cinema'?this.ctx.realTime??this.time:this.time)+duration
    this.ui[id].hidden=false
  }
  toast(text,sub='') {
    if(!this.root) return
    set(this.$('.toast strong'),text);set(this.$('.toast .tag'),sub??'')
    this.flash('toast',3)
  }
  dispose() {
    if(!this.root) return
    window.removeEventListener('keydown',this.key,true);window.removeEventListener('resize',this.resize)
    this.root.remove()
  }
  draw(full=false) {
    if(!this.ui) return
    const {world,player,missions,police}=this.ctx, car=player.vehicle
    const p=car?.pos??player.pos, h=car?.heading??player.heading
    const el=full?this.ui.bigmap:this.ui.mini
    const w=el.clientWidth,H=el.clientHeight
    if(!w||!H) return
    const dpr=Math.min(2,window.devicePixelRatio||1)
    if(el.width!==Math.round(w*dpr) || el.height!==Math.round(H*dpr)) {
      el.width=Math.round(w*dpr);el.height=Math.round(H*dpr)
    }
    const g=el.getContext('2d'), x=full?this.cx:p.x,z=full?this.cz:p.z
    const scale=full?this.zoom:w/(235+Math.abs(car?.speed??0)*4),r=full?0:-h
    const B=world.bounds,S=world.minimapScale
    g.setTransform(dpr,0,0,dpr,0,0)
    g.fillStyle=ink;g.fillRect(0,0,w,H)
    g.save();g.translate(w/2,H/2);g.rotate(r);g.scale(scale,scale);g.translate(-x,-z)
    if(world.minimap) g.drawImage(world.minimap,B.minX,B.minZ,world.minimap.width/S,world.minimap.height/S)
    else {
      g.lineWidth=5;g.strokeStyle='#c7bbae';g.beginPath()
      for(const e of world.graph.edges) {
        g.moveTo(...e.pts[0]);for(let i=1;i<e.pts.length;i++) g.lineTo(...e.pts[i])
      }
      g.stroke()
    }
    if(police?.searching) {
      g.fillStyle='#f6809840';g.beginPath();g.arc(police.last.x,police.last.z,police.radius,0,Math.PI*2);g.fill()
    }
    if(this.route.length) {
      g.lineCap=g.lineJoin='round'
      // Trim travelled segments between replans to avoid drawing a tail behind the car.
      let i=0
      while(i+1<this.route.length) {
        const a=this.route[i],b=this.route[i+1]
        if((p.x-a.x)*(b.x-a.x)+(p.z-a.z)*(b.z-a.z)<=0) break
        i++
      }
      g.beginPath();g.moveTo(p.x,p.z)
      for(;i<this.route.length;i++) g.lineTo(this.route[i].x,this.route[i].z)
      g.lineWidth=7/scale;g.strokeStyle='#392044';g.stroke()
      g.lineWidth=3.8/scale;g.strokeStyle='#ffa658';g.stroke()
    }
    if(this.waypoint) badge(g,this.waypoint.x,this.waypoint.z,8/scale,'#ed92f3',true)
    for(const r of this.ctx.world.ramps??[]) badge(g,r.x,r.z,6/scale,'#ff7a2f',false) // RAMPS
    if(missions) for(const b of missions.blips) badge(g,b.x,b.z,8/scale,b.kind==='side'?mint:gold,true)
    if(police) for(const u of police.units) badge(g,u.car.pos.x,u.car.pos.z,5/scale,this.time%1>.5?'#fa8190':'#7eaaff',false)
    for(const r of this.ctx.net?.players.values()??[]) if(!r.away) badge(g,r.pos.x,r.pos.z,(full?7:6)/scale,r.color,false)
    g.translate(p.x,p.z);g.rotate(h);g.scale(1/scale,1/scale)
    g.beginPath();g.moveTo(0,-12);g.lineTo(-8,8);g.lineTo(0,5);g.lineTo(8,8);g.closePath()
    g.fillStyle='#fff9ef';g.fill();g.strokeStyle=ink;g.lineWidth=2;g.stroke()
    g.restore()
    if(full) {
      g.font='600 13px system-ui';g.lineWidth=3.5;g.strokeStyle=ink;g.lineJoin='round'
      const labels=[]
      const friends=[...this.ctx.net?.players.values()??[]].map(r=>({name:r.name,x:r.pos.x,z:r.pos.z}))
      for(const list of [friends,missions?.blips??[],this.poi]) for(const q of list) {
        if(!q.name) continue
        const X=(q.x-x)*scale+w/2+10,Y=(q.z-z)*scale+H/2+4
        if(X<0||X>w||Y<0||Y>H) continue
        const right=X+g.measureText(q.name).width
        if(right>w-4 || Y<16 || labels.some(l=>Math.abs(l.y-Y)<19 && X<l.right+10 && right>l.x-10)) continue
        labels.push({x:X,y:Y,right})
        g.fillStyle=q.job?gold:'#fff7e2'
        g.strokeText(q.name,X,Y);g.fillText(q.name,X,Y)
      }
      set(this.ui.distance,this.waypoint?(this.route.length?Math.round(this.metres)+' m':'Off road'):'')
    } else {
      const a=w/2,b=H/2
      g.lineCap='round'
      for(let i=0;i<2;i++) {
        const start=i?-.99:2.15, value=i?player.stamina:player.health
        arc(g,a,b,18,start,start+1.98,ink,5)
        arc(g,a,b,18,start,start+1.98*clamp(value/100,0,1),i?mint:'#ff8c88',3)
      }
      g.font='800 12px system-ui';g.textAlign='center'
      const X=a+Math.sin(r)*(a-16),Y=b-Math.cos(r)*(b-16)
      badge(g,X,Y,10,ink,false);g.fillStyle=gold;g.fillText('N',X,Y+4)
      const q=this.waypoint
      if(q) {
        const dx=(q.x-x)*scale,dz=(q.z-z)*scale
        const u=Math.cos(r)*dx-Math.sin(r)*dz,v=Math.sin(r)*dx+Math.cos(r)*dz
        const ratio=Math.max(Math.abs(u)/(a-14),Math.abs(v)/(b-14))
        if(ratio>1) badge(g,a+u/ratio,b+v/ratio,6,gold,true)
      }
    }
  }
  update(dt) {
    const {player,input,missions,police,world,traffic,audio}=this.ctx
    if(this.root) this.root.hidden=!!this.ctx.menuOpen
    if(this.ctx.menuOpen || !player) return
    if(input?.pressed('map')) this.open(this.mode==='map'?'play':'map')
    else if(input?.pressed('pause')) this.open(this.mode==='play'?'pause':'play')
    if(this.mode!=='play') return
    this.time+=dt
    const car=player.vehicle,p=car?.pos??player.pos
    if(input?.pressed('phone')) this.toast(clock(this.hour)+'   ·   $'+(missions?.cash??this.money),missions?.active?.name??(player.look?.name??'Beckett')+'’s phone')
    if(this.waypoint) {
      this.navTick-=dt
      if(this.waypoint.source==='user' && Math.hypot(p.x-this.waypoint.x,p.z-this.waypoint.z)<9) this.clearWaypoint()
      else if(this.navTick<=0 && Math.hypot(p.x-this.loc.x,p.z-this.loc.z)>9) this.reroute()
    }
    const u=this.ui
    if(!u) return
    this.draw()
    if((this.tick-=dt)>0) return
    this.tick=.09
    for(const id in this.deadlines) {
      if((id==='cinema'?this.ctx.realTime??this.time:this.time)>=this.deadlines[id]) {u[id].hidden=true;delete this.deadlines[id]}
    }
    const level=police?.level??0
    if(this._lv!==level){this._lv=level;u.stars.innerHTML='<span>Police</span>'+[1,2,3,4,5].map(i=>`<i${i<=level?' class="on"':''}></i>`).join('');u.stars.setAttribute?.('aria-label',`Police attention ${level} of 5`)}
    u.stars.classList.toggle('seek',!!police?.searching)
    set(u.search,police?.arrest?'Arrest '+Math.ceil(100*police.arrest/2.5)+'%':police?.searching?'Searching':'')
    set(u.cash,'$'+(missions?.cash??this.money).toLocaleString('en-CA'))
    set(u.clock,clock(this.hour))
    u.objective.hidden=!this.goal
    set(u.goal,this.goal)
    const t=missions?.remaining
    set(u.timer,missions?.lost?'Losing sight · '+Math.ceil(8-missions.lost)+' s':t!=null?Math.floor(Math.ceil(t)/60)+':'+two(Math.ceil(t)%60):'')
    u.speed.hidden=!car
    if(car) {
      set(u.kmh,String(Math.round(Math.abs(car.speed)*3.6)))
      set(u.gear,car.speed<-.4?'R':'D '+(audio?.gear??car.gear??1))
    }
    const street=world.streetName(p.x,p.z),area=world.placeName(p.x,p.z)
    if(street!==this.lastStreet || area!==this.lastArea) {
      set(u.street,street);set(u.area,area);this.lastArea=area;this.lastStreet=street;this.placeUntil=this.time+4.5
    }
    u.place.style.opacity=this.time<this.placeUntil?'1':'0'
    const job=this.ctx.net?.prompt || missions?.prompt||this.ctx.quests?.hint,rival=this.ctx.duel?.prompt||''
    const prompt=job?(rival?rival+'    ·    '+job:job):rival || (!car && !player.mount && !player.transition && traffic?.nearestEnterable?.(p,3.6)?'E  —  Get in':'')
    u.prompt.hidden=!prompt;set(u.prompt,this.touch?touchText(prompt):this.ctx.input?.padUsed?padText(prompt):prompt)
    this.ui.styleButton.hidden=!prompt.includes('Change outfit');this.ui.shopButton.hidden=!prompt.includes('B  /')
    this.ui.retryButton.hidden=!missions?.failed
    if(this.wasDriving!==!!car) {
      this.wasDriving=!!car
      set(this.$('[data-control=jump]'),car?'Brake':'Jump')
      set(this.$('[data-control=enter]'),car?'Exit':'Enter')
      this.$('[data-control=radio]').hidden=!car
      this.$('[data-control=sprint]').hidden=!!car
      const action=this.$('[data-control=action], [data-control=horn]')
      action.dataset.control=car?'horn':'action';set(action,car?'Horn':'Punch')
    }
  }
}
