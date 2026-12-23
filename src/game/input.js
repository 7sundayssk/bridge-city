const keys = {
  KeyW:'forward',ArrowUp:'forward',KeyS:'back',ArrowDown:'back',
  KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',
  ShiftLeft:'sprint',ShiftRight:'sprint',Space:'jump',KeyE:'enter',KeyF:'enter',
  KeyQ:'radioPrev',KeyR:'radio',KeyH:'horn',KeyC:'camera',KeyM:'map',
  KeyB:'shop',KeyT:'phone',Escape:'pause',KeyG:'interact',KeyV:'outfit',KeyY:'retry',
  KeyX:'action',KeyK:'fight',KeyN:'decline',Enter:'confirm',KeyP:'pause'
}
const buttons=['jump','enter','action','interact','radioPrev','radio','brake','gas','map','pause','sprint','horn','forward','back','left','right','phone','camera']
const pulses=['jump','action','enter','horn','interact']
const actions=[...new Set([...Object.values(keys),'gas','brake'])]
const dead=v=>Math.abs(v)>.16 ? Math.sign(v)*(Math.abs(v)-.16)/.84 : 0
const clamp=v=>Math.max(-1,Math.min(1,v))
export class Input {
  constructor(ctx={},canvas) {
    this.ctx=ctx
    this.canvas=canvas??ctx.renderer?.domElement??(ctx.tagName?ctx:null)
    this.held=new Map()
    this.pending=new Set()
    this.frame=new Set()
    this.pad=new Set()
    this.mute=new Set()
    this.listeners=[]
    this.reset()
    if(typeof document==='undefined') return
    const bind=(obj,name,fn,opts)=>{
      obj?.addEventListener(name,fn,opts)
      this.listeners.push(()=>obj?.removeEventListener(name,fn,opts))
    }
    const editable=e=>e.target?.closest?.('input,textarea,select,[contenteditable]')
    bind(window,'blur',()=>this.reset())
    bind(window,'keydown',e=>{
      const a=keys[e.code]
      if(!a || e.altKey || e.ctrlKey || e.metaKey || (editable(e)&&e.code!=='Escape')) return
      if(ctx.menuOpen) return
      if(this.blocked && !['map','pause','phone'].includes(a)) return
      e.preventDefault()
      if(!e.repeat) this.down(e.code,a)
    })
    bind(window,'keyup',e=>this.up(e.code))
    const el=this.canvas??document.querySelector('canvas')
    this.canvas=el
    bind(el,'pointerdown',e=>{
      if(this.blocked || ctx.menuOpen || e.pointerType==='touch') return
      if(document.pointerLockElement===el) {
        if(!e.button) this.down('mouse','action')
        return
      }
      this.drag=e.pointerId
      this.lastX=e.clientX; this.lastY=e.clientY
      el.setPointerCapture?.(e.pointerId)
      if(!e.button) {
        try { el.requestPointerLock?.()?.catch?.(()=>{}) } catch {}
      }
    })
    bind(document,'pointerlockchange',()=>{this.drag=null; this.up('mouse')})
    bind(document,'pointerlockerror',()=>{})
    bind(document,'mousemove',e=>{
      if(!this.blocked && document.pointerLockElement===el) {
        this.dx+=e.movementX; this.dy+=e.movementY
      }
    })
    bind(window,'pointermove',e=>{
      if(this.drag!==e.pointerId || document.pointerLockElement || this.blocked) return
      this.dx+=e.clientX-this.lastX; this.dy+=e.clientY-this.lastY
      this.lastX=e.clientX; this.lastY=e.clientY
    })
    const release=e=>{if(e.pointerId===this.drag) this.drag=null; this.up('mouse')}
    bind(window,'pointerup',release)
    bind(window,'pointercancel',release)
  }
  down(id,a) {
    if(!this.held.has(id)) this.pending.add(a)
    this.held.set(id,a)
  }
  up(id) { this.held.delete(id) }
  reset(keepPad=false) {
    this.drag=null
    this.held.clear(); this.pending.clear(); this.frame.clear(); if(!keepPad) this.pad.clear()
    this.dx=this.dy=this.lookX=this.lookY=this.moveX=this.moveY=this.stickX=this.stickY=0
    for(const a of actions) this[a]=false
    this.handbrake=false
  }
  setBlocked(state) {
    this.blocked=state
    // The A or B that closed a screen must not also jump or grab a car.
    if(!state) this.mute=new Set([...this.pad].filter(i=>i<4))
    this.reset(true)
    if(state && typeof document!=='undefined' && document.pointerLockElement) document.exitPointerLock?.()
  }
  pressed(name) {
    return this.frame.has(keys[name]??name) || (name==='handbrake' && this.frame.has('jump'))
  }
  update(dt=1/60) {
    const tmp=this.frame
    this.frame=this.pending; this.pending=tmp; tmp.clear()
    for(const a of actions) this[a]=false
    for(const a of this.held.values()) this[a]=true
    let pads
    try {pads=globalThis.navigator?.getGamepads?.()} catch {}
    let pad=null
    if(this.held.size) this.padUsed=false
    if(pads) for(let i=0;i<pads.length;i++) if(pads[i]?.connected!==false && pads[i]) {pad=pads[i];break}
    this.device=pad
    if(pad?.buttons.some(b=>b?.pressed) || pad?.axes.some(dead)) this.padUsed=true
    for(let i=0;i<buttons.length;i++) {
      const a=buttons[i], b=pad?.buttons[i]
      if(b?.pressed) {
        if(!this.pad.has(i)) this.frame.add(a)
        this.pad.add(i); if(!this.mute.has(i)) this[a]=true
      } else {this.pad.delete(i);this.mute.delete(i)}
    }
    if(this.blocked || this.ctx.menuOpen) {
      for(const a of actions) if(a!=='pause' && a!=='map' && a!=='phone') {
        this[a]=false; this.frame.delete(a)
      }
      this.moveX=this.moveY=this.lookX=this.lookY=this.dx=this.dy=0
    } else {
      const ax=pad?.axes, b=pad?.buttons, s=this.ctx.settings?.sensitivity??1
      this.moveX=clamp(this.right-this.left+this.stickX+dead(ax?.[0]??0))
      this.moveY=clamp(this.forward-this.back+this.stickY-dead(ax?.[1]??0)+(b?.[7]?.value??0)-(b?.[6]?.value??0))
      this.lookX=(this.dx+dead(ax?.[2]??0)*900*dt)*s
      this.lookY=(this.dy+dead(ax?.[3]??0)*720*dt)*s
      this.dx=this.dy=0
    }
    for(const a of pulses) if(this.frame.has(a)) this[a]=true
    this.handbrake=this.jump
  }
  bindTouch(root) {
    for(const el of root.querySelectorAll('[data-control]')) {
      const a=el.dataset.control
      let id=null,x=0,y=0
      const move=e=>{
        if(e.pointerId!==id) return
        const dx=e.clientX-x,dy=e.clientY-y
        if(a==='stick') {
          const r=Math.max(40,Math.hypot(dx,dy))
          this.stickX=dx/r; this.stickY=-dy/r
          el.firstElementChild.style.transform='translate('+40*dx/r+'px,'+40*dy/r+'px)'
        } else if(a==='look') {
          this.dx+=dx*1.6; this.dy+=dy*1.6; x=e.clientX;y=e.clientY
        }
      }
      el.onpointerdown=e=>{
        if(id!==null) return
        e.preventDefault(); id=e.pointerId
        el.setPointerCapture(id); x=e.clientX; y=e.clientY
        if(a!=='stick' && a!=='look') this.down(id,el.dataset.control)
      }
      el.onpointermove=move
      el.onlostpointercapture=el.onpointerup=el.onpointercancel=e=>{
        if(id!==e.pointerId) return
        if(a==='stick') {
          this.stickX=this.stickY=0; el.firstElementChild.style.transform=''
        }
        this.up(id); id=null
      }
    }
  }
  dispose() {for(const off of this.listeners) off(); this.reset()}
}
