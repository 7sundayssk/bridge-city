import * as THREE from 'three';
import {Cats} from './critters-cats.js';
import {Flocks} from './critters-flocks.js';
import {Mob} from './critters-mob.js';
import {Swarm} from './critters-swarm.js';
import {Fx} from './critters-fx.js';
import {Job,SHOP,ARENA} from './critters-job.js';
const {sin,cos,atan2,hypot,min,max,abs}=Math;
// Cats, birds, the crowd that defends the cats, and the butcher's job. Everything here is invented and made in code.
export class Critters{
  constructor(ctx){this.ctx=ctx;this.stats={cats:0,birds:0,mob:0,catches:0,misses:0,pounces:0};this.frustum=new THREE.Frustum();this.pm=new THREE.Matrix4();this.sphere=new THREE.Sphere();this.fresh=1;this.voicesOn=[];this.time=0;this.last={x:1e9,z:1e9};
    this.fx=new Fx(ctx);this.mob=new Mob(this);this.birds=new Flocks(this);this.cats=new Cats(this);this.job=new Job(this);this.swarm=new Swarm(this);
    ctx.events.on('punch',()=>{const c=this.ahead(1.95);if(c&&!ctx.school?.inside?.(ctx.player.pos))this.kickT=.0001});
    this.debug=this.tools()}
  // Is a spot on the ground in the camera's view, with nothing standing in the way?
  visible(x,z,r=1){const c=this.ctx.camera,w=this.ctx.world,y=w.heightAt(x,z);this.sphere.center.set(x,y+.9,z);this.sphere.radius=r+.6;if(!this.frustum.intersectsSphere(this.sphere))return false;const p=c.position;if(hypot(p.x-x,p.z-z)>260)return false;return w.raycast(p.x,p.y,p.z,x,y+1.4,z)>=.99}
  look(){const c=this.ctx.camera;c.updateMatrixWorld();this.pm.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);this.frustum.setFromProjectionMatrix(this.pm)}
  ahead(range){const p=this.ctx.player,s=sin(p.heading),k=-cos(p.heading);let best=null,bd=range;for(const c of this.cats.list){if(!c.on||c.hidden||c.state==='kicked')continue;const x=c.pos.x-p.pos.x,z=c.pos.z-p.pos.z,d=hypot(x,z);if(d<bd&&abs(c.pos.y-p.pos.y)<1&&(d<.5||x*s+z*k>d*.45)){bd=d;best=c}}return best}
  // peds.hit() asks here first: did that kick land on a cat?
  hit(pos,dir,range){const c=this.ahead(range+.35);if(!c)return null;this.cats.kick(c,dir);const n=this.swarm.kicks+1;if(this.swarm.on);else if(this.swarm.kick()){this.mob.end('cats');this.fx.banner('YOU KICKED 3 CATS','now the cats are coming for you')}else{this.mob.start(c);this.fx.banner('YOU KICKED A CAT',n===2?'that is two. do not kick a third':'the cat is fine. you will not be')}this.ctx.events.emit('catKicked',{cat:c});return c}
  voice(kind,pos,o={}){const p=this.ctx.player?.pos;if(!p)return;const d=hypot(pos.x-p.x,pos.z-p.z);if(d>(kind==='purr'?7:kind==='yowl'?80:42))return;
    if(o.cat){const now=this.time;this.voicesOn=this.voicesOn.filter(v=>v>now);if(this.voicesOn.length>=2&&kind!=='yowl')return;this.voicesOn.push(now+(kind==='purr'?2.2:kind==='yowl'?1.1:.75));this.said=(this.said||0)+1}
    this.ctx.audio?.critter?.(kind,pos,{pitch:o.cat?.88+o.cat.seed*.34+(o.cat.pal?.08:0):1,...o})}
  rumble(level,dt){this.rT=(this.rT||0)-dt;if(level<.03||this.rT>0)return;this.rT=.12;let pads;try{pads=navigator.getGamepads?.()}catch{}for(const g of pads??[])if(g?.connected&&g.vibrationActuator?.playEffect){g.vibrationActuator.playEffect('dual-rumble',{duration:170,strongMagnitude:min(1,level),weakMagnitude:min(1,level*.7)})?.catch?.(()=>{});return}}
  kickPose(dt){this.kickT+=dt;const t=this.kickT;if(t>.46){this.kickT=0;return}const b=this.ctx.player.char.bones,k=t<.13?-t/.13:t<.23?-1+(t-.13)/.10*2.25:1.25*(1-(t-.23)/.23);b.thighR.quaternion.identity();b.shinR.quaternion.identity();b.thighR.rotation.set(k<0?k*.75:k*1.05,0,0);b.shinR.rotation.x=k<0?k*1.35:-.12;for(const[S,g]of[['L',1],['R',-1]]){b['upperArm'+S].quaternion.identity();b['upperArm'+S].rotation.set(g*k*.7,0,S==='L'?-.45:.45);b['forearm'+S].quaternion.identity();b['forearm'+S].rotation.set(.45,0,0)}}
  update(dt){if(!(dt>0))return;const{ctx}=this,p=ctx.player,o=p.vehicle?.pos??p.pos,input=ctx.input;this.time+=dt;this.look();
    if(hypot(o.x-this.last.x,o.z-this.last.z)>45){this.fresh=1;for(let i=0;i<50;i++){this.cats.tick=0;this.cats.spawnNext(o)}for(let i=0;i<16;i++)this.birds.spawnNext(o)}this.last.x=o.x;this.last.z=o.z;this.fresh-=dt;
    // sneak: hold Q or LB, or push the stick only halfway
    input.walk=p.onFoot&&!!input.radioPrev;this.sneaking=p.onFoot&&p.speed>.1&&p.speed<1.95;
    if(p.onFoot&&input.pressed('radio')&&(this.job.on||this.job.saved))this.job.send();
    if(this.mob.on&&input.sprint&&p.onFoot&&p.stamina>0)p.stamina=min(100,p.stamina+6*dt); // adrenaline
    this.mob.update(dt);this.swarm.update(dt);this.birds.update(dt);this.cats.update(dt);this.job.update(dt);if(this.kickT)this.kickPose(dt);this.fx.update(dt);
    this.cats.draw(dt);this.swarm.draw(dt);this.birds.draw(dt);this.job.draw(dt);
    const s=this.stats;s.cats=this.cats.near(o.x,o.z,60);s.birds=this.birds.near(o.x,o.z,60);s.mob=this.mob.count}
  tools(){const g=this,ctx=this.ctx,pt=(d,side=0)=>{const p=ctx.player,s=sin(p.heading),c=cos(p.heading);return[p.pos.x+s*d+c*side,p.pos.z-c*d+s*side]};const xyz=c=>({x:c.pos.x,y:c.pos.y,z:c.pos.z,h:c.h});
    return{
      // a cat 2.2 m in front of the player, holding a pose: sit lick loaf sleep stand stalk wiggle happy carry sulk hiss run
      catNear(act='sit',o={}){const L=g.cats.list,c=o.pal?g.cats.pal:L.filter(q=>!q.pal&&!q.posed).sort((a,b)=>b.dist-a.dist)[0]??L[0],[x,z]=pt(o.d??2.2,o.side??0);g.cats.reset(c,x,z);c.hidden=false;c.keep=true;c.posed=true;if(o.coat!==undefined)c.coat=o.coat;c.h=o.h??ctx.player.heading+Math.PI;g.cats.set(c,'pose',1,act);c.blink=4;if(act==='carry'){const f=g.birds.flocks[1];g.birds.put(f,x,z,o.kind??0,1);const b=f.birds[0];b.held=c;b.fly=false;c.bird=b}return xyz(c)},
      letGo(){for(const c of g.cats.list)if(c.posed){c.posed=c.keep=false;g.cats.let(c);c.pal?g.cats.set(c,'follow',1):g.cats.rest(c)}},
      birdsNear(kind=0,d=5,n=6){const[x,z]=pt(d);const f=g.birds.put(g.birds.flocks[2],x,z,kind,n);return{x,z,flush:()=>g.birds.flush(f,ctx.player.pos,'player')}},
      hunt(d=9){const[x,z]=pt(d),f=g.birds.put(g.birds.flocks[3],x,z,0,5),c=g.cats.list[0],[a,b]=pt(d+5,3);g.cats.reset(c,a,b);c.cool=-1;c.prey=f.birds[0];c.prey.hunter=c;g.cats.set(c,'stalk',20,'stalk');c.spring=2.4;return xyz(c)},
      kickNearestCat(){const c=g.cats.list.find(q=>q.on&&!q.pal&&q.state!=='kicked'),[x,z]=pt(1.1);g.cats.reset(c,x,z);const p=ctx.player;g.kickT=.14;return!!g.hit(p.pos,{x:sin(p.heading),z:-cos(p.heading)},1.45)},
      startButcher(){const m=ctx.missions,p=ctx.player;if(p.vehicle)return false;p.respawn(SHOP.x,SHOP.z+5.5);p.heading=0;ctx.settle?.(SHOP.x,SHOP.z);if(ctx.followCam)ctx.followCam.started=false;return m.start('birds')},
      round(n){const m=ctx.missions;if(m.active?.id!=='birds')return false;m.index=n-1;m.next();return true},
      forgive(){g.mob.end('forgiven')},
      info(){const j=g.job,m=ctx.missions;return{step:m.active?.id==='birds'?m.index:-1,type:m.step?.type,round:j.round,count:j.count,need:j.need,remaining:m.remaining,goose:j.goose&&{...xyz(j.goose),state:j.goose.state},cat:{...xyz(g.cats.pal),state:g.cats.pal.state,on:g.cats.pal.on},party:!!j.partyOn,combo:j.combo,teams:j.teams||0}},
      shop:SHOP,arena:ARENA}}
}
