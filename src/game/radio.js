// 64 bars per arrangement. The fastest, at 148 bpm, runs for 103.8 seconds.
const stations=[
  ['Bridge City FM',104,45,'sawtooth','triangle',[0,-4,-2,-5,0,3,-2,-4], [0,7,12,10,7,3,5,7],.01],
  ['The Bunkhouse 92',116,43,'triangle','square',[0,0,5,0,7,5,0,7],[4,7,9,7,4,2,0,-3],.08],
  ['Paris of the Prairies Jazz',128,41,'sine','triangle',[2,7,0,9,2,7,0,0],[2,5,9,12,10,9,5,4],.16],
  ['Lo-Fi Meewasin',78,48,'sine','sine',[0,5,-2,3,0,-4,-2,-5],[7,10,14,12,7,3,2,0],.105],
  ['Rink Rock',148,40,'sawtooth','sawtooth',[0,3,5,0,-2,3,5,7],[0,0,12,10,7,5,3,5],.01]
]
const major=[0,4,7], minor=[0,3,7], maj7=[0,4,7,11], min7=[0,3,7,10], dom7=[0,4,7,10], fifth=[0,7,12]
const turnarounds=[min7,dom7,maj7,dom7,min7,dom7,maj7,maj7]
const hz=n=>440*2**((n-69)/12)
export class Radio {
  constructor(sys) {
    this.sys=sys; this.index=-1; this.station='Off'; this.playing=false
    this.stations=stations.map(s=>s[0])
  }
  off() { this.select(-1) }
  next(direction=1) { this.select((this.index+1+direction+6)%6-1) }
  select(index) {
    this.stop()
    this.index=index
    this.station=stations[index]?.[0]??'Off'
    this.sys.ctx.events.emit('radio',{station:this.station})
  }
  stop() {
    if(this.playing) {
      const t=this.sys.ac.currentTime
      this.bus.gain.setTargetAtTime(0,t,.022)
      this.playing=false
    }
  }
  update(inCar) {
    const s=this.sys, ac=s.ac
    if(!inCar || this.index<0 || !ac) return this.stop()
    if(!this.playing) {
      this.bus=s.gain(.63,s.music)
      this.pad=s.gain(1,this.bus)
      this.eq=s.filter('lowpass',[3100,4600,3900,1700,3400][this.index],.46,this.pad)
      this.step=0; this.when=ac.currentTime+.025; this.playing=true
    }
    const config=stations[this.index], beat=60/config[1]
    if(this.when<ac.currentTime-.2) this.when=ac.currentTime+.01
    while(this.when<ac.currentTime+.2) {
      this.compose(config,this.when+(this.step%2)*beat*config[7],beat)
      this.when+=beat/2
      this.step=(this.step+1)%512
    }
  }
  compose(config,t,b) {
    const s=this.sys, [, ,key,chordWave,leadWave,progression,motif]=config
    const j=this.index, bar=this.step>>3, k=this.step%8, section=bar>>3, fill=bar%8===7
    const root=key+progression[(bar+(section===3||section===6?4:0))%8]
    const jazz=j===2, dusty=j===3, rock=j===4, folk=j===1
    const verse=section===0||section===4, breakdown=section===5
    const shape=jazz?turnarounds[bar%8]:
      dusty?(bar%2?maj7:min7):rock?fifth:folk?major:root===key?minor:major
    // An integer hash makes ornamentation stable across playback and independent of game RNG.
    const chance=((Math.imul(this.step+111,1664525)+1013904223)>>>8)%101
    const kick=(!breakdown||k===0) && (j===0?k%2===0:jazz?k===0||k===5:folk?k%4===0:
      dusty?k===0||k===5||(bar%2 && k===3):k===0||k===4||k===5||(!verse&&k===3))
    if(kick) {
      s.note(t,'sine',142,.21,.33,this.bus,42,.003)
      const env=this.pad.gain
      env.setValueAtTime(.48,t); env.exponentialRampToValueAtTime(1,t+b*.41)
    }
    if(!breakdown && (k===2||k===6||(fill&&k>=5))) {
      s.noise(t,jazz ? 0.26:.135,jazz ? 0.05:.13,rock?2100:3100,'bandpass',this.bus,.65)
      s.note(t,'triangle',188,.105,jazz ? 0.023:.082,this.bus,114)
    }
    if(!breakdown && (!verse||k%2||rock||jazz)) {
      s.noise(t,fill&&k===7 ? 0.24:.052,(k%2 ? 0.037:.02)*(rock?1.5:1),dusty?5300:7600,'highpass',this.bus,.5)
    }
    if(!k && bar%8===0) s.noise(t,.78,.067,6100,'highpass',this.bus,.6)
    if(k%2===0 || (j===0 && k%2) || (rock&&k===5) || (dusty&&k===5)) {
      const offset=jazz?[0,shape[1],7,fill?10:9][k>>1]:folk?(k===4?-5:0):j===0?(k%2?12:0):k===6&&fill?7:0
      if(!folk || k%4===0) s.note(t,rock?'triangle':'sine',hz(root-12+offset),b*(j===0 ? 0.48:.94),.2,this.pad)
    }
    const hit=folk?k===2||k===6||k===7:jazz?k===1||k===4||(!verse&&k===7):
      rock?k%2===0||(!verse&&k===5):dusty?k===0||k===5:k===0||k===4
    if(hit) {
      if(folk) s.noise(t,.055,.049,3900,'bandpass',this.pad,.9)
      const len=b*(folk ? 0.42:rock ? 0.72:jazz ? 0.88:dusty?2.3:1.9)
      for(let i=0;i<shape.length;i++) {
        const f=hz(root+12+shape[i])
        s.note(t+i*(folk ? 0.012:.004),chordWave,f,len,rock ? 0.044:j===0 ? 0.034:.062,this.eq,f,folk ? 0.003:.02)
        if(j===0 || rock) s.note(t,'sawtooth',f*1.006,len,.018,this.eq)
        // The upper partial dies before the fundamental on a struck tine or plucked string.
        if(jazz || dusty) s.note(t+i*.004,'sine',f*3.012,len*.28,.022,this.eq,f*3,.002)
        if(folk) s.note(t+i*.012,'triangle',f*2.016,len*.56,.025,this.eq,f*2,.002)
      }
    }
    const pick=(k+2*(section%4)+(bar%2?3:0))%8
    if(bar>=2 && (!verse||bar%2) && (breakdown||chance>(jazz?27:40)||k===0)) {
      let interval=motif[pick]
      if(bar%4===3 && k>=5) interval=shape[(k+section)%shape.length]+(fill?12:0)
      const f=hz(root+24+interval+(section===7 && k===0?12:0))
      s.note(t,leadWave,f*(folk||rock ? 0.966:1),b*(k===7 ? 0.44:chance>70 ? 0.89:.52),
        folk ? 0.028:rock ? 0.042:.09,this.eq,f,.009)
      if(folk && k%2) s.note(t+.018,'triangle',f*2,.093,.04,this.eq)
      if(jazz && k%2) s.note(t+.021,'sine',f*2,b*.36,.022,this.eq)
      if(rock && k===0) s.note(t+.008,'triangle',f/2,b*.68,.069,this.eq)
      if(dusty && k===0) s.note(t+b*.75,'sine',f,b,.033,this.eq)
    }
  }
}
