// Controller control of the two store screens: The Shop and the outfit screen. Stick or D-pad moves, A picks, B leaves.
const A=0,B=1,START=9,UP=12,DOWN=13,LEFT=14,RIGHT=15
const CLOTH='#f4eddb #e0a52a #d98c78 #d9472b #8c3b33 #722737 #6b4fa8 #2f6fb0 #415979 #2c3a4f #3f7d4e #263b32 #86745d #725f85 #a3b3b2 #545965 #1d1f24'.split(' ')
const COLOURS={
  skin:'#f0c9ac #e6b793 #dda782 #cc936a #c58a69 #b67754 #a2684c #79442d #59372b'.split(' '),
  eyes:'#4c3328 #755331 #597766 #68856f #76919a #3f6fa0'.split(' '),
  hairColor:'#17171a #241914 #35251f #573623 #884129 #b38650 #d6be92 #a39a90 #6b4fa8 #2f6fb0'.split(' ')
}
COLOURS.beardColor=COLOURS.hairColor
const css=`
.bc .padpick{outline:3px solid var(--mint)!important;outline-offset:2px;opacity:1!important;scroll-margin:9px}
.padhint{z-index:60}.padhint div{position:absolute;left:18px;bottom:18px;white-space:nowrap;padding:10px 14px}`
export class PadNav {
  constructor(ctx) {
    this.ctx=ctx;this.was=new Set();this.root=null
    ctx.events.on('shop',part=>{this.part=part})
    const h=this.hint=document.createElement('div')
    h.className='bc padhint';h.hidden=true;h.innerHTML=`<style>${css}</style><div class="glass"></div>`
    document.body.append(h)
  }
  screen() {
    const {ctx}=this
    if(ctx.menuOpen) return ctx.menu?.element?.isConnected&&ctx.creating?ctx.menu.element:null
    return ctx.hud.mode==='shop'?ctx.shop.root:null
  }
  // Typing, file and camera pickers need a keyboard or a mouse, so they are left out.
  items() {
    return [...this.root.querySelectorAll('button,select,input:not([type=text]):not([type=file])')].filter(e=>e.offsetParent&&!e.matches('.file,.camera,.remove'))
  }
  key(e) {return e.dataset.buy||e.name||e.className.replace(/ ?padpick/,'')}
  pick(e) {
    for(const o of this.root.querySelectorAll('.padpick')) o.classList.remove('padpick')
    this.at=this.key(e);e.classList.add('padpick');e.scrollIntoView({block:'nearest'})
  }
  // Up and down go row by row; things side by side make one row.
  move(list,now,dx,dy) {
    const rows=[];let last
    for(const e of list) {
      const r=e.getBoundingClientRect(),y=r.top+r.height/2
      if(last&&last.parent===e.parentNode&&Math.abs(last.y-y)<8) last.push(e)
      else {last=[e];last.y=y;last.parent=e.parentNode;rows.push(last)}
    }
    const i=rows.findIndex(r=>r.includes(now)),row=rows[i]
    if(dx) return row[Math.max(0,Math.min(row.length-1,row.indexOf(now)+dx))]
    const x=e=>{const r=e.getBoundingClientRect();return r.left+r.width/2},to=rows[(i+dy+rows.length)%rows.length]
    return to.reduce((a,b)=>Math.abs(x(b)-x(now))<Math.abs(x(a)-x(now))?b:a)
  }
  change(e,d) {
    if(e.tagName==='SELECT') e.selectedIndex=(e.selectedIndex+d+e.length)%e.length
    else if(e.type==='range') e.value=+e.value+d*(e.max-e.min)/20
    else {const c=COLOURS[e.name]??CLOTH,i=c.indexOf(e.value);e.value=c[i<0?(d>0?0:c.length-1):(i+d+c.length)%c.length]}
    e.dispatchEvent(new Event('input',{bubbles:true}))
  }
  update(dt) {
    const {input}=this.ctx,root=this.screen(),pad=input.device,held=new Set()
    pad?.buttons.forEach((b,i)=>{if(b?.pressed) held.add(i)})
    const [x,y]=pad?.axes??[0,0]
    if(Math.max(Math.abs(x),Math.abs(y))>.55) held.add(Math.abs(x)>Math.abs(y)?(x<0?LEFT:RIGHT):y<0?UP:DOWN)
    const hit=new Set([...held].filter(i=>!this.was.has(i)));this.was=held
    this.hint.hidden=!root||!input.padUsed
    if(root!==this.root) {
      this.root?.querySelectorAll('.padpick').forEach(e=>e.classList.remove('padpick'))
      this.root=root;this.at=null;this.hold=0
      if(root) {
        this.shop=root===this.ctx.shop.root
        this.hint.lastElementChild.innerHTML=this.shop?'<b>A</b> Buy　 <b>B</b> Leave':'<b>◀ ▶</b> Change　 <b>Start</b> Wear this　 <b>B</b> Cancel'
      }
    }
    if(!root||!input.padUsed) return
    const list=this.items();let now=list.find(e=>this.key(e)===this.at)
    if(!now) {
      const head=root.querySelector(`[data-part="${this.part}"]`)
      now=this.shop?this.part==='counter'?list.find(e=>e.dataset.buy==='vico'):head&&list.find(e=>head.compareDocumentPosition(e)&4):null
      now??=list[0]
    }
    if(!now.classList.contains('padpick')) this.pick(now)
    // Hold a direction to repeat it.
    let go=[UP,DOWN,LEFT,RIGHT].find(i=>hit.has(i))
    if(go!==undefined) this.hold=.4
    else if((go=[UP,DOWN,LEFT,RIGHT].find(i=>held.has(i)))!==undefined&&(this.hold-=dt)<=0) this.hold=.11
    else go=undefined
    const side=go===LEFT?-1:go===RIGHT?1:0
    if(side&&now.tagName!=='BUTTON') this.change(now,side)
    else if(go!==undefined) this.pick(this.move(list,now,side,go===UP?-1:go===DOWN?1:0))
    else if(hit.has(B)) this.shop?this.ctx.hud.open('play'):root.querySelector('.cancel').click()
    else if(hit.has(START)&&!this.shop) root.querySelector('.accept').click()
    else if(hit.has(A)) now.tagName==='BUTTON'?now.click():this.change(now,1)
  }
}
