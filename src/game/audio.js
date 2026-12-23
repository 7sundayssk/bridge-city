import {Radio} from './radio.js'
// cylinders, idle, redline, metres/sec at the top of first, exhaust cutoff
const engines={
  pickup:[8,630,5400,13,490],muscle:[8,740,6500,17,750],sport:[6,940,8300,20,1200],
  sedan:[4,780,6300,13,680],police:[8,750,6700,16,890],hatch:[4,875,7100,12,980],
  suv:[6,710,5800,14,560],van:[6,690,5600,12,505],taxi:[4,720,6100,13,630],
  bus:[6,535,2400,8,320],semi:[6,510,2200,7,290],
  super:[10,980,8800,22,1350],gt:[8,760,7200,19,900],tuner:[4,950,8000,16,1250],hotrod:[8,820,6400,16,980],
  lifted:[8,600,5000,13,520],monster:[8,780,6200,11,1000],bigsuv:[8,620,5600,15,480],offroad:[6,680,5600,13,600],
  dirtbike:[1,1500,9800,9,1500],sportbike:[4,1300,12500,22,1500],superbike:[4,1400,14500,26,1750],cruiser:[2,850,5200,14,760],quad:[1,1300,7600,8,1000],sled:[2,1600,8200,13,1400]
}
const clamp=x=>Math.max(0,Math.min(1,x))
const bankTiming=[0,.04,-.03,0]
const ratios=[1,1.58,2.25,3.04,3.88,4.75]
export class AudioSys {
  constructor(ctx) {
    this.ctx=ctx;this.radio=new Radio(this)
    this.volume=ctx.settings?.volume??.78; this.muted=!!ctx.settings?.muted
    this.gear=1;this.rpm=0;this.shift=0;this.nextBird=2;this.foot=0;this.spatial=0
    this.go=()=>this.start()
    if(typeof window!=='undefined') for(const e of ['pointerdown','keydown','touchstart']) window.addEventListener(e,this.go,true)
    const on=(e,fn)=>ctx.events.on(e,data=>{if(this.ac) fn(data??{})})
    on('crash',e=>this.crash(e.force,this.distance(e)))
    on('doorOpen',()=>this.door());on('exitVehicle',()=>this.door())
    on('horn',e=>this.horn(this.distance(e.vehicle?.pos??e)))
    on('goose',e=>this.goose(this.distance(e)));on('honk',e=>this.goose(this.distance(e)))
    on('footstep',e=>this.footstep(e.surface))
    on('cash',()=>this.sting([880,1318,1760],.065))
    on('wanted',e=>{if(e.level>this.previous) this.sting([196,233,174,147],.115,'sawtooth');this.previous=e.level})
    this.previous=0
    on('missionDone',()=>this.sting([293.66,369.99,440,587.33,659.25,880,1174.66],.108))
    on('checkpoint',()=>this.sting([659,988],.06))
    on('ui',()=>this.click()); on('radio',()=>this.click())
    on('splash',()=>this.noise(this.ac.currentTime,.62,.26,1200))
    on('thump',e=>{const v=.42/(1+this.distance(e)*.07);this.noise(this.ac.currentTime,.09,v,1500);this.note(this.ac.currentTime,'sine',150,.16,v,this.fx,46)})
    on('punch',()=>this.noise(this.ac.currentTime,.13,.115,530))
    on('jump',()=>this.noise(this.ac.currentTime,.13,.07,880))
  }
  distance(p) {
    const pos=this.ctx.player?.pos
    return pos && Number.isFinite(p?.x)&&Number.isFinite(p?.z)?Math.hypot(p.x-pos.x,p.z-pos.z):0
  }
  start() {
    const AC=globalThis.AudioContext??globalThis.webkitAudioContext
    if(!AC) return
    if(!this.ac) {
      try {this.ac=new AC()} catch {return}
      this.init()
    }
    if(this.ac.state==='suspended') this.ac.resume()?.catch?.(()=>{})
  }
  gain(level,dest) {
    const n=this.ac.createGain();n.gain.value=level;n.connect(dest);return n
  }
  filter(type,f,q,dest) {
    const n=this.ac.createBiquadFilter()
    n.type=type;n.frequency.value=f;n.Q.value=q;n.connect(dest);return n
  }
  smooth(param,v,t=.046) { param.setTargetAtTime(v,this.ac.currentTime,t) }
  setVolume(v) {
    this.volume=clamp(v)
    if(this.ctx.settings) this.ctx.settings.volume=this.volume
    if(this.master) this.smooth(this.master.gain,this.muted?0:this.volume)
  }
  mute(m=!this.muted) {
    this.muted=m
    if(this.ctx.settings) this.ctx.settings.muted=m
    this.setVolume(this.volume)
  }
  loop(type,dest,level,f) {
    const amp=this.gain(level,dest), ac=this.ac
    const n=type==='noise'?ac.createBufferSource():ac.createOscillator()
    if(type==='noise') {n.buffer=this.white;n.loop=true}
    else {n.type=type;n.frequency.value=f}
    n.connect(amp); n.start()
    return {n,amp}
  }
  init() {
    const ac=this.ac, sr=ac.sampleRate, limiter=ac.createDynamicsCompressor()
    limiter.threshold.value=-8;limiter.knee.value=4;limiter.ratio.value=16
    limiter.attack.value=.003;limiter.release.value=.16
    limiter.connect(ac.destination)
    this.master=this.gain(this.muted?0:this.volume,limiter)
    this.fx=this.gain(.88,this.master)
    this.music=this.gain(.72,this.master)
    const ir=ac.createBuffer(2,Math.floor(sr*.96),sr)
    for(let i=0;i<2;i++) {
      const ch=ir.getChannelData(i)
      for(let n=0;n<ch.length;n++) ch[n]=(Math.random()*2-1)*(1-n/ch.length)**3
    }
    const verb=ac.createConvolver();verb.buffer=ir;verb.connect(this.master)
    this.fx.connect(this.gain(.14,verb));this.music.connect(this.gain(.075,verb))
    this.white=ac.createBuffer(1,sr*3,sr)
    const noise=this.white.getChannelData(0)
    for(let i=0;i<noise.length;i++) noise[i]=Math.random()*2-1
    this.motor=this.gain(0,this.master)
    this.exhaust=this.filter('lowpass',600,1,this.motor)
    this.bank=this.loop('sawtooth',this.exhaust,.18,40)
    this.harm=this.loop('triangle',this.exhaust,.14,80)
    this.crank=this.loop('sine',this.exhaust,.21,30)
    this.intake=this.filter('bandpass',450,1.1,this.motor)
    this.air=this.loop('noise',this.intake,.18)
    this.tire=this.gain(0,this.fx)
    this.scrub=this.filter('bandpass',1750,7,this.tire)
    this.loop('noise',this.scrub,.52)
    this.squeak=this.loop('triangle',this.tire,.042,1040)
    this.wind=this.loop('noise',this.filter('lowpass',430,.5,this.master),.08)
    this.river=this.loop('noise',this.filter('bandpass',1550,.45,this.master),0)
    this.grass=this.loop('noise',this.filter('highpass',4400,.5,this.master),.006)
    this.pan=ac.createStereoPanner();this.pan.connect(this.fx)
    this.sirenBus=this.gain(0,this.pan)
    this.wail=this.loop('triangle',this.sirenBus,.24,720)
    this.overtone=this.loop('sine',this.sirenBus,.052,1440)
    this.hornBus=this.gain(0,this.fx)
    this.loop('sawtooth',this.hornBus,.086,349);this.loop('square',this.hornBus,.065,440)
  }
  note(t,type,hz,len,vol,dest=this.fx,end=hz,attack=.005) {
    const osc=this.ac.createOscillator(), amp=this.gain(0,dest)
    osc.type=type;osc.frequency.setValueAtTime(hz,t)
    if(end!==hz) osc.frequency.exponentialRampToValueAtTime(end,t+len*.52)
    amp.gain.setValueAtTime(0,t);amp.gain.linearRampToValueAtTime(vol,t+attack)
    amp.gain.exponentialRampToValueAtTime(.0001,t+len)
    osc.connect(amp);osc.start(t);osc.stop(t+len+.01)
  }
  noise(t,len,vol,f,type='bandpass',dest=this.fx,q=1) {
    const n=this.ac.createBufferSource(), g=this.gain(0,dest)
    n.buffer=this.white
    n.connect(this.filter(type,f,q,g))
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.004)
    g.gain.exponentialRampToValueAtTime(.0001,t+len)
    n.start(t,Math.random());n.stop(t+len+.01)
  }
  // Fourier coefficients of a two-revolution firing cycle. Alternating banks
  // have unequal pulse strengths and a small timing offset on cross-plane V8s.
  firing(cyl) {
    const real=new Float32Array(65), imag=new Float32Array(65)
    for(let h=1;h<65;h++) for(let j=0;j<cyl;j++) {
      const a=2*Math.PI*h*(j+(cyl===8?bankTiming[j%4]:0))/cyl
      const level=(j%2 ? 0.64:1)*(j===0?1.28:1)/(1+.032*h)
      real[h]+=level*Math.cos(a);imag[h]+=level*Math.sin(a)
    }
    this.bank.n.setPeriodicWave(this.ac.createPeriodicWave(real,imag))
  }
  engine(speed,throttle,type='sedan',on=true) {
    if(!this.ac) return
    const [cyl,idle,red,first,cut]=engines[type]??engines.sedan
    if(type!==this.type) {this.type=type;this.firing(cyl);this.gear=1}
    const v=Math.abs(speed),load=clamp(Math.abs(throttle)), now=this.ac.currentTime
    let g=Math.max(1,this.gear)
    if(speed<-.5) g=-1
    else if(v>first*ratios[g-1]*(.67+.31*load) && g<6) g++
    else if(g>1 && v<first*ratios[g-2]*.58) g--
    if(g!==this.gear && on && now>this.shift) {
      this.gear=g;this.shift=now+.17
      this.noise(now,.145,.16,295);this.note(now,'sine',93,.19,.13,this.fx,48)
    }
    const ratio=ratios[Math.max(0,this.gear-1)]
    const rpm=idle+(red-idle)*clamp(v/(first*ratio)+load*.076)+Math.sin(now*13)*14
    this.rpm=on?rpm:0
    const f=rpm/120, firing=f*cyl
    this.smooth(this.bank.n.frequency,f,.067)
    this.smooth(this.crank.n.frequency,f*(cyl===8?4:2),.064)
    this.smooth(this.harm.n.frequency,firing*1.997,.073)
    this.smooth(this.exhaust.frequency,cut*(.45+rpm/red+load*.86))
    this.smooth(this.air.amp.gain,.07+.38*load)
    this.smooth(this.intake.frequency,205+firing*2.7)
    this.smooth(this.motor.gain,on?(now<this.shift ? 0.26:.52+load*.43+v*.002):0)
  }
  tyre(amount) {
    if(!this.ac) return
    this.smooth(this.tire.gain,clamp(amount))
    this.smooth(this.squeak.n.frequency,910+amount*220+Math.sin(this.ac.currentTime*44)*39)
  }
  crash(force=7,d=0) {
    if(!this.ac || d>105 || force<1) return
    const size=force<5?0:force<12?1:2,t=this.ac.currentTime,v=[.18,.4,.68][size]/(1+d/18)
    this.noise(t,.22+size*.19,v,430)
    this.note(t,'sine',128,.22+.09*size,v*.77,this.fx,36)
    for(let i=0;i<=size*3;i++) this.noise(t+.014+i*.038,.14,v*.7,1200+Math.random()*4800)
  }
  door() {
    if(!this.ac) return
    const t=this.ac.currentTime
    this.noise(t,.08,.21,2900);this.noise(t+.083,.26,.33,255)
    this.note(t+.08,'sine',117,.18,.16,this.fx,54)
  }
  horn(d=0) {
    if(!this.ac || d>120) return
    for(const f of [349,440]) this.note(this.ac.currentTime,'sawtooth',f,.48,.098/(1+d/16))
  }
  siren(pos,yelp=false) {
    if(!this.ac) return
    const d=this.distance(pos),t=this.ac.currentTime
    this.smooth(this.sirenBus.gain,pos?1/(1+d/24):0,.1)
    if(!pos) return
    const p=this.ctx.player.pos,h=this.ctx.followCam?.yaw??this.ctx.player.heading
    this.smooth(this.pan.pan,Math.max(-1,Math.min(1,((pos.x-p.x)*Math.cos(h)+(pos.z-p.z)*Math.sin(h))/(d+1))))
    const f=920+340*Math.sin(t*(yelp?11:1.85))
    this.smooth(this.wail.n.frequency,f,.02);this.smooth(this.overtone.n.frequency,f*2.01,.02)
  }
  footstep(surface='road') {
    if(!this.ac) return
    const t=this.ac.currentTime,soft=surface==='grass'||surface==='path',wet=surface==='water'
    this.noise(t,wet ? 0.35:soft ? 0.21:.108,wet ? 0.24:.14,wet?1700:soft?970:620)
    this.note(t,'sine',111,.099,.078,this.fx,57)
    if(soft||this.ctx.settings?.season==='winter') this.noise(t+.034,.18,.07,3600)
  }
  goose(d=0) {
    if(!this.ac || d>100) return
    const t=this.ac.currentTime
    for(let i=0;i<2;i++) this.note(t+i*.26,'sawtooth',435-i*41,.235,.071/(1+d/14),this.fx,267)
  }
  // ---- cats, small birds and the crowd (critters.js). All synthesised.
  place(pos,near=9) {
    const p=this.ctx.player.pos,d=this.distance(pos),h=this.ctx.followCam?.yaw??this.ctx.player.heading
    const pan=this.ac.createStereoPanner();pan.pan.value=Math.max(-.9,Math.min(.9,((pos.x-p.x)*Math.cos(h)+(pos.z-p.z)*Math.sin(h))/(d+1.5)));pan.connect(this.fx)
    return this.gain(1/(1+(d/near)**1.6),pan)
  }
  // A buzzing throat through two moving mouth resonances: m-ee-ah-oo.
  meow(t,out,{hz=520,len=.62,vol=.34,shape=[.75,1.25,1.1,.72],mouth=[[420,900],[900,2300],[1000,1500],[480,900]],rough=0}) {
    const ac=this.ac,o=ac.createOscillator(),o2=ac.createOscillator(),amp=this.gain(0,out),steps=shape.length
    o.type='sawtooth';o2.type='triangle'
    const a=this.filter('bandpass',mouth[0][0],3.2,amp),b=this.filter('bandpass',mouth[0][1],4.5,this.gain(.6,amp)),low=this.gain(.16,amp)
    for(let i=0;i<steps;i++) {
      const at=t+len*i/(steps-1)*.94
      for(const q of [o,o2]) i?q.frequency.linearRampToValueAtTime(hz*shape[i],at):q.frequency.setValueAtTime(hz*shape[0],t)
      const [x,y]=mouth[Math.min(i,mouth.length-1)]
      i?a.frequency.linearRampToValueAtTime(x,at):a.frequency.setValueAtTime(x,t)
      i?b.frequency.linearRampToValueAtTime(y,at):b.frequency.setValueAtTime(y,t)
    }
    const vib=ac.createOscillator(),dep=ac.createGain();vib.frequency.value=rough?34:6.2;dep.gain.value=hz*(rough||.018);vib.connect(dep);dep.connect(o.frequency);dep.connect(o2.frequency)
    amp.gain.setValueAtTime(0,t);amp.gain.linearRampToValueAtTime(vol,t+len*.16);amp.gain.setValueAtTime(vol,t+len*.55);amp.gain.exponentialRampToValueAtTime(.0001,t+len)
    o.connect(a);o.connect(b);o2.connect(low);for(const q of [o,o2,vib]) {q.start(t);q.stop(t+len+.02)}
  }
  critter(kind,pos,{pitch=1,kind:bird=0}={}) {
    if(!this.ac) return
    const t=this.ac.currentTime+.005,r=Math.random,out=this.place(pos,kind==='yowl'?26:kind==='purr'?2.4:9)
    if(kind==='meow') this.meow(t,out,{hz:(430+r()*190)*pitch,len:.42+r()*.42,shape:r()<.35?[.8,1.1,1.35,1.3]:[.78,1.22,1.08,.7]})
    else if(kind==='trill') for(let i=0;i<4;i++) this.meow(t+i*.055,out,{hz:(480+i*62)*pitch,len:.09,vol:.2,shape:[1,1.15],mouth:[[700,1500],[900,1900]]})
    else if(kind==='grumble') this.meow(t,out,{hz:270*pitch,len:.5,vol:.24,shape:[1,1.1,.8],mouth:[[380,800],[520,1000],[360,700]],rough:.05})
    else if(kind==='yowl') {this.meow(t,out,{hz:640*pitch,len:.95,vol:.5,shape:[.9,1.7,1.9,1.35,.8],mouth:[[700,1800],[1300,2800],[1400,3000],[1000,2200],[600,1200]],rough:.045});this.noise(t+.75,.35,.12,4200,'bandpass',out,.8)}
    else if(kind==='hiss') {this.noise(t,.72,.26,5200,'bandpass',out,.7);this.noise(t+.03,.6,.13,8200,'highpass',out,.5)}
    else if(kind==='purr') {
      const n=this.ac.createBufferSource(),am=this.gain(0,out),f=this.filter('lowpass',310,1.4,am),beat=this.ac.createOscillator(),depth=this.ac.createGain(),env=am.gain
      n.buffer=this.white;n.loop=true;n.connect(f);beat.type='sawtooth';beat.frequency.value=24.5*pitch;depth.gain.value=.34;beat.connect(depth);depth.connect(env)
      env.setValueAtTime(0,t);env.linearRampToValueAtTime(.4,t+.3);env.linearRampToValueAtTime(.3,t+1.1);env.linearRampToValueAtTime(.42,t+1.5);env.linearRampToValueAtTime(0,t+2.2)
      n.start(t,r());beat.start(t);n.stop(t+2.2);beat.stop(t+2.2)
    }
    else if(kind==='chirp'||kind==='alarm') {
      const many=kind==='alarm'?5:2+(r()*2|0)
      if(bird===2) for(let i=0;i<many+1;i++) this.noise(t+i*.085,.06,.24,2300+r()*300,'bandpass',out,5)            // magpie rattle
      else if(bird===3) for(let i=0;i<2;i++) this.note(t+i*.3,'sine',330+r()*30,.28,.13,out,270,.05)                // pigeon coo
      else if(bird===1&&kind==='chirp') {this.note(t,'sine',3900,.34,.07,out,3860,.02);this.note(t+.36,'sine',3350,.42,.07,out,3300,.02)} // chickadee, two notes down
      else for(let i=0;i<many;i++) this.note(t+i*(.07+r()*.05),'sine',3100+r()*1300,.07,.09,out,4300+r()*700,.004)  // sparrow
    }
  }
  flutter(pos) {
    if(!this.ac) return
    const t=this.ac.currentTime,out=this.place(pos,8)
    for(let i=0;i<13;i++) this.noise(t+i*.041+Math.random()*.02,.045,.2*(1-i/15),900+Math.random()*900,'bandpass',out,.8)
  }
  bonk(pos) {
    if(!this.ac) return
    const t=this.ac.currentTime,out=this.place(pos,14),f=170+Math.random()*190
    this.note(t,'sine',f*1.8,.16,.4,out,f*.55);this.noise(t,.05,.2,900+Math.random()*900,'bandpass',out,.8)
    if(Math.random()<.4) this.note(t+.02,'triangle',700+Math.random()*500,.2,.09,out,1500)
  }
  thumpUp() {if(this.ac) this.sting([98,147,196,294],.07,'sawtooth')}
  // One angry voice in the crowd: no words, just the shape of a shout.
  shout(pos) {
    if(!this.ac) return
    const t=this.ac.currentTime,out=this.place(pos,20),hz=125+Math.random()*150
    for(let i=0;i<2;i++) this.meow(t+i*.24,out,{hz:hz*(1+i*.12),len:.26,vol:.42,shape:[.9,1.25,.85],mouth:[[500,1100],[820,1500],[600,1200]],rough:.03})
  }
  mob(level) {
    if(!this.ac) return
    if(!this.roar) {
      if(!level) return
      this.roar=this.gain(0,this.fx);const a=this.filter('bandpass',560,.9,this.roar),b=this.filter('bandpass',1150,1.3,this.roar),c=this.filter('lowpass',190,.8,this.roar)
      this.loop('noise',a,.5);this.loop('noise',b,.24);this.feet=this.loop('noise',c,.5)
    }
    const t=this.ac.currentTime
    this.smooth(this.roar.gain,level*(.34+.07*Math.sin(t*3.1)+.06*Math.sin(t*7.7+1)),level?.09:.6)
    this.smooth(this.feet.amp.gain,.45+.4*Math.abs(Math.sin(t*9)),.02)
  }
  click() {if(this.ac) this.note(this.ac.currentTime,'triangle',850,.072,.097,this.fx,550)}
  sting(notes,beat,wave='triangle') {
    if(!this.ac) return
    const t=this.ac.currentTime
    notes.forEach((f,i)=>this.note(t+i*beat,wave,f,beat*4,wave==='triangle' ? 0.136:.054))
  }
  update(dt) {
    const {player:p,input,world,police,night=0}=this.ctx
    if(!p) return
    const car=p.vehicle
    if(car && input?.pressed('radio')) this.radio.next()
    if(car && input?.pressed('radioPrev')) this.radio.next(-1)
    if(!this.ac) return
    const t=this.ac.currentTime, speed=car?Math.abs(car.speed):Math.hypot(p.vel.x,p.vel.z)
    const live=!this.ctx.paused && !this.ctx.menuOpen
    this.engine(car?.speed??0,input?.moveY??0,car?.kind,live && !!car && car.engineOn!==false)
    let slip=0
    if(car?.skid) for(let i=0;i<4;i++) slip=Math.max(slip,Number(car.skid[i]?.slip??car.skid[i])||0)
    this.tyre(live && car && speed>4?Math.max(slip,input?.handbrake ? 0.79:0):0)
    this.smooth(this.hornBus.gain,car && input?.horn?1:0,.018)
    this.radio.update(!!car)
    let near=null,d=180
    if(live && police) for(const unit of police.units) {
      const a=unit.car.pos, gap=this.distance(a)
      if(gap<d) {d=gap;near=a}
    }
    this.siren(near,d<32 && Math.sin(t*.91)>-.3)
    this.smooth(this.music.gain,near && d<34 ? 0.47:.78,.12)
    if(live && !car && speed>.65 && p.grounded!==false && (this.foot-=dt)<=0) {
      this.footstep(world.surfaceAt(p.pos.x,p.pos.z,p.pos.y));this.foot=Math.max(.235,.57-speed*.056)
    }
    if((this.spatial-=dt)<=0) {
      this.spatial=.45
      let river=0
      for(let i=0;i<8;i++) {
        const a=i*Math.PI/4
        if(world.surfaceAt(p.pos.x+Math.cos(a)*48,p.pos.z+Math.sin(a)*48)==='water') river+=.026
      }
      if(world.surfaceAt(p.pos.x,p.pos.z)==='water') river=.23
      this.smooth(this.river.amp.gain,river,.5)
      this.smooth(this.grass.amp.gain,.004+.003*Math.sin(t*.46),.4)
      this.smooth(this.wind.amp.gain,.074+.035*Math.sin(t*.33)+speed*.004,.4)
      this.byRiver=river>0
    }
    if((this.nextBird-=dt)<=0) {
      const dark=night>.5, f=dark?4350:1600+Math.random()*1150
      for(let i=0;i<(dark?5:3);i++) this.note(t+i*(dark ? 0.066:.128),'sine',f+i*33,dark ? 0.051:.127,dark ? 0.011:.023,this.fx,dark?f+80:f*(i===1 ? 0.85:1.52))
      if(this.byRiver && !dark && Math.random()<.26) this.goose(28)
      this.nextBird=(dark ? 0.65:2.8)+Math.random()*(dark?1.2:5)
    }
  }
  dispose() {
    if(typeof window!=='undefined') for(const e of ['pointerdown','keydown','touchstart']) window.removeEventListener(e,this.go,true)
    this.ac?.close();this.ac=null
  }
}
