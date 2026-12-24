// The Shop, inside Seven Sundays (src/world/store.js is the room). What the cash is for: rides you keep, paint, and counter goods.
import {createCarMesh} from '../vehicles/models.js'
import {Vehicle,boxContact} from '../vehicles/physics.js'

const SAVE='bridge.city.shop.1',RED='#7d1f1c'
// Taxi, cruiser and bus have fixed liveries in models.js, so only the others take paint.
export const RIDES={
  pickup:{name:'Your old pickup',note:'Never let you down. Never went fast.',price:0,paint:true},
  taxi:{name:'Taxi',note:'Meter included. Nobody pays it.',price:300},
  muscle:{name:'Muscle car',note:'All go. Winter tires not included.',price:900,paint:true},
  police:{name:'Retired cruiser',note:'The real cops are not impressed.',price:1500},
  bus:{name:'City bus',note:'Twelve metres of bad decisions.',price:2000},
  sport:{name:'Sports car',note:'The fastest thing in Saskatoon.',price:2500,paint:true}
}
export const PAINTS=[[RED,'Barn red'],['#d9472b','Rink orange'],['#e0a52a','Canola'],['#3f7d4e','Riverbank'],['#2f6fb0','Prairie sky'],['#6b4fa8','Northern lights'],['#f1ede2','Snowbank'],['#1d1f24','Black ice']]
export const PAINT=60,FIX=50,VICO=5,DONUTS=50
// Metres along the curb, nearest the shop door first.
const DOOR=[21.8,20,24,17,27,13,11,31,8,36,0,44,-14,52]
const money=n=>'$'+n.toLocaleString('en-CA')
const css=`
.bc.shop .panel{width:min(94vw,680px);padding:clamp(16px,3vw,32px);display:flex;flex-direction:column;overflow:hidden}
.bc.shop .goods{overflow:auto;overscroll-behavior:contain;touch-action:pan-y;min-height:0;padding:0 12px 18px 4px;-webkit-mask-image:linear-gradient(#000 calc(100% - 26px),#0000);mask-image:linear-gradient(#000 calc(100% - 26px),#0000);scrollbar-width:thin;scrollbar-color:#ffffff40 #0000}
.bc.shop header{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;padding-bottom:14px}.bc.shop h2{margin:3px 0 0}
.bc.shop .wallet{font:900 clamp(32px,4vw,48px)/.95 var(--disp);color:var(--gold)}
.bc.shop h3{margin:18px 0 7px;font-size:15px}.bc.shop h3:first-child{margin-top:2px}
.bc.shop .row{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:9px 0;border-top:1px solid var(--line);font:700 21px/1.15 var(--lab);letter-spacing:.015em}
.bc.shop .row small{display:block;font:500 13px/1.35 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;letter-spacing:0;color:var(--dim);margin-top:2px}
.bc.shop .row button{flex:none;min-width:124px;font-size:19px;background:var(--gold);color:var(--ink)}
.bc.shop .row button:hover,.bc.shop .row button:focus-visible{background:#ffd37f}
.bc.shop .row button:disabled{opacity:.5;background:#ffffff17;color:var(--paper);outline:0}
.bc.shop .paints{display:flex;flex-wrap:wrap;gap:10px;padding:8px 0 4px 4px}
.bc.shop .paints button{width:46px;height:46px;padding:0;border-radius:4px;box-shadow:inset 0 0 0 1px #ffffff57,inset 0 14px 14px -8px #ffffff4d}
.bc.shop .paints button[aria-pressed=true]{opacity:1;outline:3px solid var(--gold);outline-offset:2px}
.bc.shop .paints button:disabled{background:var(--c)}
.bc.shop .paints button{background:var(--c)!important}
.bc.shop footer{border-top:1px solid #ffffff38;display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:14px}.bc.shop footer button{padding:13px 30px;font-size:19px}
.bc.shop .said{color:var(--gold);font-weight:600}
`
export class Shop {
  constructor(ctx) {
    this.ctx=ctx
    let s;try {s=JSON.parse(localStorage.getItem(SAVE))} catch {}
    this.owned=new Set(['pickup',...(Array.isArray(s?.owned)?s.owned:[]).filter(k=>Object.hasOwn(RIDES,k))])
    this.ride=this.owned.has(s?.ride)?s.ride:'pickup'
    this.paint={}
    for(const k in RIDES) if(RIDES[k].paint&&PAINTS.some(p=>p[0]===s?.paint?.[k])) this.paint[k]=s.paint[k]
    ctx.truck.color=RED
    if(this.ride!=='pickup'||this.paint.pickup) this.bring(this.ride)
    ctx.events.on('shop',part=>{this.part=part;if(!ctx.menuOpen) ctx.hud.open('shop')})
    ctx.events.on('pause',e=>this.show(e.mode==='shop'))
    if(typeof document==='undefined') return
    const root=this.root=document.createElement('div')
    root.className='bc shop';root.hidden=true
    root.innerHTML=`<style>${css}</style><div class="sheet"><section class="panel glass" role="dialog" aria-label="The Shop">
<header><div><div class="tag">Seven Sundays / 249 2nd Ave S</div><h2>The Shop</h2></div><div class="wallet"></div></header>
<div class="goods"></div><footer><span class="said" role="status"></span><button class="primary done">Done</button></footer></section></div>`
    document.body.append(root)
    root.querySelector('.done').onclick=()=>ctx.hud.open('play')
    root.addEventListener('click',e=>{const b=e.target.closest('[data-buy]');if(b) this.buy(...b.dataset.buy.split(' '))})
  }
  get cash() {return this.ctx.missions.cash}
  save() {try {localStorage.setItem(SAVE,JSON.stringify({owned:[...this.owned],ride:this.ride,paint:this.paint}))} catch {}}
  // Swap the player's own vehicle for a fresh one, parked in the first clear stretch of curb by the shop.
  bring(kind,color=this.paint[kind]??RED) {
    const {ctx}=this,old=ctx.truck,list=ctx.traffic.bodies
    const v=new Vehicle(ctx,createCarMesh(kind,color),kind),side=-Math.max(1.25,v.spec.width/2+.2)
    v.color=color;v.heading=v._angle=ctx.curbHeading
    // Curb cars far from the player are only drawn, not in the traffic list, so check their spots too.
    const spots=ctx.traffic.curb.slots.filter(s=>!s.live&&!s.gone).map(s=>({pos:s,heading:s.h,spec:{length:5.9,width:2.05}}))
    const at=a=>{[v.pos.x,v.pos.z]=ctx.curb(side,a);return ![...list,...spots].some(b=>b!==old&&boxContact(v,b,undefined,.3))}
    if(!DOOR.some(at)) at(DOOR[0])
    v._ground();v.pos.y=v._floor;v._prev.copy(v.pos);v._slope=v._roadPitch;v._bank=v._roadRoll;v.render(1)
    ctx.scene.remove(old.mesh);ctx.scene.add(v.mesh)
    const i=list.indexOf(old);if(i<0) list.push(v);else list[i]=v
    ctx.truck=v
  }
  // What each line costs right now, or why it can't be bought.
  offer(what,id) {
    const {ctx}=this,car=ctx.truck,p=ctx.player
    if(what==='ride') return car.kind===id?{no:'Driving it'}:this.owned.has(id)?{price:0,label:'Switch, free'}:{price:RIDES[id].price}
    if(what==='paint') return car.color===id||!RIDES[car.kind].paint?{no:'—'}:{price:PAINT}
    if(what==='fix') return car.health>99&&Math.hypot(car.pos.x-p.pos.x,car.pos.z-p.pos.z)<45?{no:'Runs fine'}:{price:FIX}
    if(what==='vico') return p.health>99&&p.stamina>99?{no:'Feeling fine'}:{price:VICO}
    return ctx.police.level?{price:DONUTS*ctx.police.level}:{no:'No cops'}
  }
  buy(what,id) {
    const {ctx}=this,o=this.offer(what,id)
    if(o.no||this.cash<o.price) return false
    const kind=ctx.truck.kind;let said
    if(what==='ride') {this.owned.add(id);this.ride=id;this.bring(id);said=RIDES[id].name+' is parked out front.'}
    else if(what==='paint') {this.ride=kind;this.paint[kind]=id;this.bring(kind);said='Fresh paint. Parked out front.'}
    else if(what==='fix') {this.bring(kind,ctx.truck.color);said='Good as new. Parked out front.'}
    else if(what==='vico') {ctx.player.health=ctx.player.stamina=100;said='Cold and chocolatey.'}
    else {ctx.police.clear();said='They forgot why they came.'}
    if(o.price) ctx.events.emit('cash',{amount:-o.price,reason:'The Shop'})
    this.save();this.draw(said)
    return true
  }
  show(open) {
    if(!this.root||this.root.hidden===!open) return
    this.root.hidden=!open
    if(open) {this.draw('');const g=this.root.querySelector('.goods'),h=g.querySelector(`[data-part="${this.part}"]`);g.scrollTop=h?h.offsetTop-g.offsetTop:0}
  }
  draw(said) {
    if(!this.root) return
    const $=q=>this.root.querySelector(q),kind=this.ctx.truck.kind,focus=document.activeElement?.dataset?.buy
    const button=(key,extra='')=>{
      const o=this.offer(...key.split(' ')),short=!o.no&&o.price-this.cash
      return `<button data-buy="${key}" ${o.no||short>0?'disabled':''} ${extra}>${o.no??(short>0?`${money(o.price)}`:o.label??money(o.price))}</button>`
    }
    const row=(key,name,note)=>{
      const o=this.offer(...key.split(' ')),short=o.no?0:o.price-this.cash
      return `<div class="row"><div>${name}<small>${short>0?`Need ${money(short)} more.`:note}</small></div>${button(key)}</div>`
    }
    $('.wallet').textContent=money(this.cash)
    $('.goods').innerHTML='<h3 class="tag" data-part="rides">Rides you keep</h3>'+Object.entries(RIDES).map(([k,r])=>row('ride '+k,r.name,r.note)).join('')
      +`<h3 class="tag">Paint · ${money(PAINT)}</h3>`+(RIDES[kind].paint
        ?'<div class="paints">'+PAINTS.map(([c,n])=>{const o=this.offer('paint',c);return `<button data-buy="paint ${c}" style="--c:${c}" title="${n}" aria-label="${n}" aria-pressed="${this.ctx.truck.color===c}" ${o.no||this.cash<o.price?'disabled':''}></button>`}).join('')+'</div>'
        :'<div class="row"><small>This ride keeps its own colours.</small></div>')
      +'<h3 class="tag" data-part="counter">At the counter</h3>'
      +row('fix','Fix and fetch','Repairs your ride and brings it to the door.')
      +row('vico','Cold Vi-Co','Full health. Full legs.')
      +row('donuts','Donuts for the cops',money(DONUTS)+' a star. They stop looking for you.')
    $('.said').textContent=said
    if(focus) this.root.querySelector(`[data-buy="${focus}"]:not(:disabled)`)?.focus()
  }
}
