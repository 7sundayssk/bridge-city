// The rules of an arena fight, with no graphics: 60 steps a second, two fighters, best of three.
// One player's browser runs this and the other one receives snapshots, so both see the same fight.
export const B={left:1,right:2,up:4,down:8,punch:16,kick:32,block:64,special:128}
export const STEP=1/60, WALL=5.2
const G=-26, GAP=.62
// first/last: steps in which the blow can land. lift/push throw the other fighter.
const MOVES={
  punch:{first:5,last:8,end:17,reach:1.02,low:.9,high:1.75,damage:5,stun:15,push:2.4},
  kick:{first:8,last:12,end:25,reach:1.32,low:.5,high:1.6,damage:8,stun:18,push:3.6},
  uppercut:{first:7,last:12,end:36,reach:1,low:.6,high:2.5,damage:14,push:3.2,lift:7.4},
  sweep:{first:7,last:11,end:29,reach:1.4,low:0,high:.5,damage:7,push:1.6,lift:3.4},
  flykick:{first:3,last:30,end:60,reach:1.12,low:-.2,high:1.4,damage:9,stun:20,push:4},
  slapshot:{first:17,last:17,end:34}
}
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const fighter=(x,face)=>({x,y:0,vx:0,vy:0,face,act:'idle',t:0,hp:100,energy:40,held:0,hit:false,wins:0,combo:0,grace:0,taken:0})
export class Bout {
  constructor(){this.f=[fighter(-1.7,1),fighter(1.7,-1)];this.round=1;this.pucks=[];this.events=[];this.tick=0;this.phase('intro')}
  phase(name){this.state=name;this.time=0;if(name==='intro')this.clock=60}
  say(type,data){this.events.push({type,...data})}
  reset(){
    this.f=this.f.map((a,i)=>({...fighter(i?1.7:-1.7,i?-1:1),wins:a.wins,energy:a.energy}))
    this.pucks=[];this.round++;this.phase('intro')
  }
  set(a,act){a.act=act;a.t=0;a.hit=false}
  free(a){return a.act==='idle'||a.act==='walk'||a.act==='crouch'||a.act==='block'||a.act==='crouchblock'}
  step(inputs){
    this.tick++;this.time+=STEP
    if(this.state==='intro'){if(this.time>=2.3){this.phase('fight');this.say('fight')}}
    else if(this.state==='fight'){
      this.clock=Math.max(0,this.clock-STEP)
      if(!this.clock)this.finish('time')
    }else if(this.state==='ko'&&this.time>=3.1){
      if(this.f.some(a=>a.wins>=2)||this.round>=5){this.phase('over');this.say('over',{winner:this.winner})}
      else this.reset()
      return
    }
    const live=this.state==='fight'
    for(let i=0;i<2;i++)this.move(this.f[i],this.f[1-i],live?inputs[i]|0:0,i)
    if(live){this.strike(0);this.strike(1);this.fly();if(this.state==='fight'&&(this.f[0].hp<=0||this.f[1].hp<=0))this.finish('ko')}
    this.separate()
  }
  get winner(){const [a,b]=this.f;return a.wins===b.wins?-1:a.wins>b.wins?0:1}
  finish(how){
    const [a,b]=this.f,win=a.hp===b.hp?-1:a.hp>b.hp?0:1
    if(win>=0)this.f[win].wins++
    this.phase('ko');this.pucks=[]
    this.say('round',{winner:win,how,flawless:win>=0&&this.f[win].hp===100})
  }
  move(a,b,input,i){
    const fresh=input&~a.held;a.held=input;a.t++;if(a.grace>0)a.grace--
    const won=this.state==='ko'||this.state==='over'
    if(a.y>0||a.vy>0){a.vy+=G*STEP;a.y+=a.vy*STEP;if(a.y<=0){a.y=a.vy=0
      if(a.act==='air')this.set(a,'down');else if(a.act==='jump'||a.act==='flykick')this.set(a,'idle')}}
    if(a.act==='jump'&&fresh&(B.punch|B.kick))this.set(a,'flykick'),this.say('swing',{i})
    const m=MOVES[a.act]
    if(m&&a.act!=='flykick'&&a.t>=m.end)this.set(a,'idle')
    if(a.act==='slapshot'&&a.t===m.first){this.pucks.push({x:a.x+a.face*.8,y:1.02,v:a.face*8.8,by:i});this.say('shot',{i})}
    if((a.act==='hurt'||a.act==='guard')&&a.t>=a.stun)this.set(a,'idle'),a.combo=0
    if(a.act==='down'&&a.t>=38&&a.hp>0&&!won)this.set(a,'rise')
    if(a.act==='rise'&&a.t>=20)this.set(a,'idle'),a.grace=16,a.combo=0
    if(this.free(a)){
      a.face=b.x>=a.x?1:-1
      const down=input&B.down,dir=(input&B.right?1:0)-(input&B.left?1:0)
      if(won){const w=this.state==='ko'?this.f[1-i].hp<a.hp:this.winner===i;if(a.act!=='win'&&w&&this.time>.7)this.set(a,'win');else if(!w&&a.act!=='idle')this.set(a,'idle');a.vx*=.7}
      else if(fresh&B.special&&a.energy>=40){a.energy-=40;this.set(a,'slapshot');a.vx=0}
      else if(fresh&B.punch){this.set(a,down?'uppercut':'punch');a.vx=a.face*(down?.8:1.1);this.say('swing',{i})}
      else if(fresh&B.kick){this.set(a,down?'sweep':'kick');a.vx=a.face*.6;this.say('swing',{i})}
      else if(input&B.block){const s=down?'crouchblock':'block';if(a.act!==s)this.set(a,s);a.vx=0}
      else if(fresh&B.up){this.set(a,'jump');a.vy=9.4;a.vx=dir*3.5;a.y=.001;this.say('jump',{i})}
      else if(down){if(a.act!=='crouch')this.set(a,'crouch');a.vx=0}
      else{const s=dir?'walk':'idle';if(a.act!==s)this.set(a,s);a.vx=dir*(dir===a.face?2.9:2.25)}
    }else if(a.y<=0)a.vx*=.86
    a.x=clamp(a.x+a.vx*STEP,-WALL,WALL)
  }
  separate(){
    const [a,b]=this.f
    if(Math.abs(a.y-b.y)>1.15||[a,b].some(q=>q.act==='down'||q.act==='air'))return
    const d=b.x-a.x,over=GAP-Math.abs(d)
    if(over<=0)return
    const s=d>=0?1:-1;a.x=clamp(a.x-s*over/2,-WALL,WALL);b.x=clamp(b.x+s*over/2,-WALL,WALL)
    if(Math.abs(b.x-a.x)<GAP-.001){if(Math.abs(a.x)===WALL)b.x=a.x+s*GAP;else a.x=b.x-s*GAP}
  }
  strike(i){
    const a=this.f[i],b=this.f[1-i],m=MOVES[a.act]
    if(!m?.reach||a.hit||a.t<m.first||a.t>m.last)return
    const d=(b.x-a.x)*a.face
    if(d<-.15||d>m.reach+.24)return
    const top=b.y+(b.act==='crouch'||b.act==='crouchblock'||b.act==='sweep'?1.05:1.75)
    if(a.y+m.low>top||a.y+m.high<b.y)return
    if(this.land(i,m,a.face))a.hit=true
  }
  land(i,m,dir){
    const a=this.f[i],b=this.f[1-i]
    if(b.grace>0||b.act==='down'||b.act==='rise'||b.act==='air'&&b.combo>=3)return false
    const guard=(b.act==='block'||b.act==='crouchblock'||b.act==='guard')&&b.face===-dir
    if(guard){
      b.hp=Math.max(1,b.hp-Math.round(m.damage*.15));this.set(b,'guard');b.stun=11;b.vx=dir*m.push*.8
      a.energy=Math.min(100,a.energy+3);this.say('block',{i,x:b.x-dir*.3,y:b.y+1.2});return true
    }
    const scale=b.combo?Math.max(.4,1-.2*b.combo):1,damage=Math.max(1,Math.round(m.damage*scale))
    b.combo++;b.hp=Math.max(0,b.hp-damage);a.energy=Math.min(100,a.energy+8);b.energy=Math.min(100,b.energy+4)
    const ko=b.hp<=0
    if(m.lift||ko||b.y>.02){this.set(b,'air');b.vy=ko?Math.max(7,m.lift??0):m.lift??4.6;b.y=Math.max(b.y,.01);b.vx=dir*(ko?4.6:m.push)}
    else{this.set(b,'hurt');b.stun=m.stun;b.vx=dir*m.push}
    this.say('hit',{i,x:b.x-dir*.25,y:b.y+(m.low+m.high)/2,damage,heavy:damage>=8||ko,combo:b.combo});return true
  }
  fly(){
    for(const p of this.pucks){
      p.x+=p.v*STEP
      const b=this.f[1-p.by],top=b.y+(b.act==='crouch'||b.act==='crouchblock'?.92:1.75)
      if(Math.abs(p.x-b.x)<.4&&p.y>b.y&&p.y<top&&this.land(p.by,{damage:10,stun:20,push:4,low:.8,high:1.3},Math.sign(p.v)))p.dead=true
      if(Math.abs(p.x)>WALL+1.5)p.dead=true
    }
    if(this.pucks.length>1&&this.pucks[0].by!==this.pucks[1].by&&Math.abs(this.pucks[0].x-this.pucks[1].x)<.35){this.say('block',{i:0,x:this.pucks[0].x,y:1.02});this.pucks.forEach(p=>p.dead=true)}
    this.pucks=this.pucks.filter(p=>!p.dead)
  }
  snapshot(){
    const r=x=>Math.round(x*1000)/1000
    return{n:this.tick,s:this.state,q:r(this.time),c:r(this.clock),r:this.round,p:this.pucks.map(p=>[r(p.x),p.v>0?1:-1,p.by]),
      f:this.f.map(a=>[r(a.x),r(a.y),a.face,a.act,a.t,a.hp,a.energy,a.wins,a.combo])}
  }
}
export const ACTS=new Set(['idle','walk','crouch','block','crouchblock','guard','hurt','air','down','rise','jump','win',...Object.keys(MOVES)])
// A snapshot arrives from someone else's browser: check every field before using it.
export function readSnapshot(s){
  const n=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)?clamp(v,a,b):null
  if(!s||typeof s!=='object'||!['intro','fight','ko','over'].includes(s.s)||!Array.isArray(s.f)||s.f.length!==2||!Array.isArray(s.p))return null
  const f=s.f.map(a=>Array.isArray(a)&&ACTS.has(a[3])?{x:n(a[0],-WALL,WALL),y:n(a[1],0,6),face:a[2]===1?1:-1,act:a[3],t:n(a[4],0,1e5),hp:n(a[5],0,100),energy:n(a[6],0,100),wins:n(a[7],0,9),combo:n(a[8],0,99)}:null)
  if(f.some(a=>!a||Object.values(a).includes(null)))return null
  const out={tick:n(s.n,0,1e9),state:s.s,time:n(s.q,0,1e4),clock:n(s.c,0,60),round:n(s.r,1,9),f,pucks:s.p.slice(0,6).filter(p=>Array.isArray(p)&&n(p[0],-9,9)!==null).map(p=>({x:n(p[0],-9,9),y:1.02,v:p[1]===1?8.8:-8.8,by:p[2]===1?1:0}))}
  return Object.values(out).includes(null)?null:out
}
// Computer opponent. It reacts late and makes mistakes, more of both at a low level.
export class Sparring {
  constructor(level=.5,rng=Math.random){this.level=level;this.rng=rng;this.wait=0;this.keys=0}
  think(bout,i){
    if(--this.wait>0)return this.keys
    const a=bout.f[i],b=bout.f[1-i],d=Math.abs(b.x-a.x),r=this.rng(),L=this.level,toward=b.x>a.x?B.right:B.left,away=toward^3
    const danger=MOVES[b.act]&&d<1.75||bout.pucks.some(p=>p.by!==i&&Math.abs(p.x-a.x)<2.2)
    this.wait=Math.round(5+(1-L)*13+this.rng()*8)
    if(danger&&r<.25+L*.5)return this.keys=B.block
    if(b.act==='jump'&&d<1.5&&r<L*.7)return this.keys=B.down|B.punch
    if(d>2.6)return this.keys=a.energy>=40&&r<.22?B.special:r<.1?B.up|toward:toward
    if(d>1.25)return this.keys=r<.2?B.up|toward:r<.33?0:r<.42?away:toward
    this.wait=Math.max(3,this.wait>>1)
    if(r<.16*(1-L)+.06)return this.keys=0
    return this.keys=r<.42?B.punch:r<.68?B.kick:r<.78?B.down|B.kick:r<.86?B.down|B.punch:r<.94?B.block:away
  }
}
