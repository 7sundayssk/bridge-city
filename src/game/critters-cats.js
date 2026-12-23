import * as THREE from 'three';
import {CatHerd} from './critters-cat.js';
import {SIZE} from './critters-bird.js';
import {PLACES} from './missions-data.js';
import {lead} from './critters-steer.js';
import {wrap,clamp,place} from './critters-rig.js';
const {sin,cos,atan2,hypot,min,max,abs,PI,random}=Math,V3=THREE.Vector3;
const aim=new V3(),q={x:0,y:0,z:0},M=new THREE.Matrix4(),rnd=(a,b)=>a+random()*(b-a);
// ROAM = share of the cats that wander anywhere near you. The rest stay at the hangouts: butcher's yard, gnome garden, the bandshell park.
const ROAM=.58,HANGOUTS=[['butcher',30],['garden',28],['vimy',34]].filter(([k])=>PLACES[k]).map(([k,r])=>({x:PLACES[k].x,z:PLACES[k].z,r}));
const REST=['sit','sit','lick','lick','loaf','sleep','stand'];
// Every cat is a small state machine: rest, wander, hunt, carry, sulk, visit, flee, tumble. Beckett's own cat adds follow and ride.
const UM=new THREE.Matrix4(),US=new THREE.Vector3();
export class Cats{
  constructor(cr){this.cr=cr;this.ctx=cr.ctx;const n=this.ctx.settings.quality==='low'?24:36;this.herd=new CatHerd(this.ctx.scene,n+1);this.blob(n+1);this.list=[];this.time=0;this.tick=0;
    for(let i=0;i<n;i++)this.list.push(this.make(i));
    this.pal=this.make(n);Object.assign(this.pal,{pal:true,coat:5,crook:true,seed:.99,eye:.5,scale:1.38,name:'Zigzag',on:false});this.list.push(this.pal)}
  make(i){const c=this.herd.make({id:i,pos:new V3(),vel:new V3(),goal:new V3(),h:random()*6.3,speed:0,act:'sit',state:'rest',t:rnd(1,7),coat:i%8===5&&random()<.4?0:i%8,seed:random()*.97,eye:random(),scale:rnd(1.2,1.36),on:false,prey:null,bird:null,stuck:0,cool:rnd(0,8)});return c}
  ok(x,z){const s=this.ctx.world.surfaceAt(x,z);if(s==='road'||s==='water'||s==='lane')return false;q.x=x;q.z=z;q.y=this.ctx.world.heightAt(x,z);return!this.ctx.world.collide(q,.3,q.y)}
  clear(ax,az,bx,bz){const n=Math.ceil(hypot(bx-ax,bz-az)/1.5);for(let i=1;i<=n;i++){const f=i/n;const s=this.ctx.world.surfaceAt(ax+(bx-ax)*f,az+(bz-az)*f);if(s==='road'||s==='water')return false}return this.ctx.world.raycast(ax,this.ctx.world.heightAt(ax,az)+.3,az,bx,this.ctx.world.heightAt(bx,bz)+.3,bz)>=1}
  set(c,state,t=1,act){c.state=state;c.t=t;if(act)c.act=act}
  rest(c,act=REST[random()*REST.length|0]){c.speed=0;this.set(c,'rest',act==='sleep'?rnd(9,22):act==='loaf'?rnd(6,14):rnd(3,9),act)}
  reset(c,x,z){this.let(c);c.on=true;c.pos.set(x,this.ctx.world.heightAt(x,z),z);c.vel.set(0,0,0);c.flip=c.tilt=c.pitch=0;c.air=false;c.h=random()*6.3;c.cool=rnd(1,7);this.rest(c)}
  let(c){if(c.prey){if(c.prey.hunter===c)c.prey.hunter=null;c.prey=null}if(c.bird){const b=c.bird;c.bird=null;b.held=null;this.cr.birds.free(b)}}
  update(dt){const{ctx,cr}=this,p=ctx.player,o=p.vehicle?.pos??p.pos,w=ctx.world;this.time+=dt;this.tick-=dt;
    if(this.tick<=0){this.tick=.08;this.spawnNext(o)}
    const cars=ctx.traffic?.bodies??[];for(const c of this.list){if(!c.on)continue;c.dist=hypot(c.pos.x-o.x,c.pos.z-o.z);if(c.dist>110&&!c.pal)continue;this.think(c,dt,p,o,cars)}
    this.voices(dt)}
  // The first ROAM cats turn up around you anywhere. The rest live only at the hangouts, so the city is quiet and those spots are full of cats.
  spawnNext(o){const{cr}=this,w=this.ctx.world,L=this.list,n=L.length-1,c=L[this.turn=((this.turn||0)+1)%n];if(c.keep||c.on&&hypot(c.pos.x-o.x,c.pos.z-o.z)<=95)return;
    const local=c.id>=Math.round(n*ROAM),spot=local&&HANGOUTS.find(s=>hypot(s.x-o.x,s.z-o.z)<90);if(local&&!spot){if(c.on){this.let(c);c.on=false}return}
    for(let k=0;k<6;k++){const any=cr.fresh>0,a=random()*6.3,r=spot?Math.sqrt(random())*spot.r:any?rnd(7,70):rnd(14,75),m=spot||o,x=m.x+cos(a)*r,z=m.z+sin(a)*r;if(!any&&cr.visible(x,z,.6))continue;if(!this.ok(x,z)||w.surfaceAt(x,z)==='parking')continue;this.reset(c,x,z);break}}
  think(c,dt,p,o,cars){const{cr,ctx}=this,w=ctx.world,B=cr.birds;c.t-=dt;c.cool-=dt;const foot=!p.vehicle,ps=foot?p.speed||0:0;c.look=0;c.gape=max(0,(c.gape||0)-dt*2.2);
    if(c.state==='pose'){c.pos.y=w.heightAt(c.pos.x,c.pos.z);this.mouth(c);return}
    // dangers first
    if(!c.air&&c.state!=='ride'){
      for(const v of cars){const x=c.pos.x-v.pos.x,z=c.pos.z-v.pos.z;if(x*x+z*z>144||abs(v.speed||0)<2)continue;const s=sin(v.heading),k=cos(v.heading),lat=x*k+z*s,lon=(x*s-z*k)*Math.sign(v.speed);if(lon>-3&&abs(lat)<v.spec.width/2+1.6){c.goal.set(c.pos.x+k*(lat<0?-1:1)*7,0,c.pos.z+s*(lat<0?-1:1)*7);this.let(c);this.set(c,'flee',1.1,'run');break}}
      if(!c.pal&&foot&&ps>4.6&&c.dist<3.2&&c.state!=='flee'&&c.state!=='carry'&&!c.keep){this.away(c,o,9);this.set(c,'flee',1.8,'run');if(random()<.4)this.cr.voice('hiss',c.pos,{cat:c})}
      if(cr.mob.on&&!c.pal&&c.state!=='flee'&&cr.mob.nearest<9&&c.dist<9){this.away(c,o,14);this.set(c,'flee',3,'run')}}
    switch(c.state){
      case'rest':{c.speed=0;
        if(foot&&c.dist<9&&c.act!=='sleep'){const d=wrap(atan2(o.x-c.pos.x,-(o.z-c.pos.z))-c.h);if(abs(d)<1.3)c.look=clamp(d,-1,1)} // it watches you
        if(!c.pal&&!c.keep&&foot&&ps<.3&&c.dist<8&&c.dist>1.4&&c.act!=='sleep'&&c.cool<0&&random()<dt*.10&&!cr.mob.on){this.set(c,'visit',14);break}
        if(c.t<=0&&!c.keep){if(w.surfaceAt(c.pos.x,c.pos.z)==='road'&&this.curb(c))break;if(c.cool<0&&this.pick(c,24))break;if(random()<.45)this.rest(c);else{const a=random()*6.3,r=rnd(3,14),x=c.pos.x+cos(a)*r,z=c.pos.z+sin(a)*r;if(this.ok(x,z)&&this.clear(c.pos.x,c.pos.z,x,z)){c.goal.set(x,0,z);c.gait=random()<.3?2.3:.72;this.set(c,'wander',30)}else c.t=.4}}break}
      case'wander':c.act=c.gait>1.5?'happy':'walk';if(this.go(c,c.goal,c.gait,dt)<.3||c.t<=0||c.stuck>.8)this.rest(c);break;
      case'visit':{const d=c.dist;c.act='happy';if(d>9||ps>3||c.t<=0||cr.mob.on){c.cool=rnd(15,30);this.rest(c,'sit');break}if(d>1.05)this.go(c,o,d>3?1.6:.75,dt);else{c.speed=0;c.act=c.t<9?'sit':'happy';this.face(c,o,dt,3);if((c.purr=(c.purr||0)-dt)<=0){c.purr=2.4;cr.voice('purr',c.pos,{cat:c})}}break}
      case'stalk':case'wiggle':case'chase':this.hunt(c,dt,p);break;
      case'leap':this.fly(c,dt);break;
      case'carry':{c.act='carry';const deliver=c.pal&&cr.job.on;if(deliver){const d=c.dist;if(d>1.1)this.go(c,o,clamp(d*1.6,2,6),dt);else{const b=c.bird;c.bird=null;b.held=null;cr.job.basket(b,c);this.set(c,c.pal?'follow':'rest',1);break}}
        else if(c.wait>0){c.wait-=dt;c.speed=0;if(c.wait<=0){const b=c.bird;c.bird=null;b.held=null;B.free(b);cr.fx.feathers(b.pos.x,b.pos.y+.1,b.pos.z,4);cr.voice('chirp',b.pos,{kind:b.kind});this.set(c,'sulk',rnd(2.5,4.5),'sulk');c.cool=rnd(8,18)}}
        else if(this.go(c,c.goal,3.6,dt)<.4||c.t<=0||c.stuck>.6){c.speed=0;c.wait=rnd(1.4,3)}this.mouth(c);break}
      case'tumbled':{c.speed=0;c.flip+=dt*11*c.spin;c.pos.addScaledVector(c.vel,dt);c.vel.multiplyScalar(Math.exp(-5*dt));c.pos.y=w.heightAt(c.pos.x,c.pos.z);if(c.t<=0){c.flip=0;this.set(c,'sulk',rnd(2.2,4),'sulk');c.cool=rnd(7,16)}break}
      case'sulk':c.speed=0;c.act='sulk';if(c.t<=0){if(c.pal)this.set(c,'follow',1);else this.rest(c,'lick')}break;
      case'kicked':{c.act='tumble';c.vel.y-=13*dt;c.pos.addScaledVector(c.vel,dt);c.flip+=dt*13*c.spin;const g=w.heightAt(c.pos.x,c.pos.z);w.collide(c.pos,.2,c.pos.y);if(c.pos.y<=g){c.pos.y=g;if(c.vel.y<-1.6){c.vel.y*=-.42;c.vel.x*=.7;c.vel.z*=.7;cr.fx.puffs(c.pos.x,g+.05,c.pos.z,3,.18)}else{c.flip=0;c.air=false;this.away(c,o,26);this.set(c,'flee',4.5,'run');cr.fx.puffs(c.pos.x,g+.05,c.pos.z,5,.22)}}break}
      case'flee':c.act='run';this.go(c,c.goal,c.kicked?8:6.2,dt,7);if(hypot(c.goal.x-c.pos.x,c.goal.z-c.pos.z)<.6||c.stuck>.5)this.away(c,o,8);if(c.t<=0){c.kicked=false;if(c.pal)this.set(c,'follow',1);else if(w.surfaceAt(c.pos.x,c.pos.z)!=='road'||!this.curb(c)){c.cool=rnd(6,14);this.rest(c,random()<.5?'sulk':'sit')}}break;
      case'follow':this.follow(c,dt,p,o);break;
      case'hiss':c.speed=0;c.act='hiss';if(c.t<=0)this.set(c,'follow',1);break;
    }}
  away(c,o,r){let a=atan2(c.pos.z-o.z,c.pos.x-o.x);for(let k=0;k<9;k++){const b=a+(k%2?1:-1)*Math.ceil(k/2)*.38,x=c.pos.x+cos(b)*r,z=c.pos.z+sin(b)*r;c.goal.set(x,0,z);if(this.ok(x,z)&&this.clear(c.pos.x,c.pos.z,x,z))return}}
  curb(c){for(let r=3;r<16;r+=2.5)for(let k=0;k<10;k++){const a=k*.628+r,x=c.pos.x+cos(a)*r,z=c.pos.z+sin(a)*r;if(this.ok(x,z)){c.goal.set(x,0,z);c.gait=2.3;this.set(c,'wander',12);return true}}return false}
  face(c,o,dt,rate){c.h+=clamp(wrap(atan2(o.x-c.pos.x,-(o.z-c.pos.z))-c.h),-dt*rate,dt*rate)}
  go(c,g,speed,dt,turn=0){const w=this.ctx.world,dx=g.x-c.pos.x,dz=g.z-c.pos.z,d=hypot(dx,dz);if(d<.02){c.speed=0;return d}
    const e=wrap(atan2(dx,-dz)-c.h);const T=turn||(speed>3?6.5:4.2);c.h+=clamp(e,-dt*T,dt*T);const s=min(speed,d/dt)*(abs(e)>1?.35:1),k=min(1,dt*9);c.sp=(c.sp||0)+(s-(c.sp||0))*k;const x=c.pos.x,z=c.pos.z;c.pos.x+=sin(c.h)*c.sp*dt;c.pos.z-=cos(c.h)*c.sp*dt;w.collide(c.pos,.17,c.pos.y);
    for(const o of this.list){if(o===c||!o.on||o.state==='kicked')continue;const a=c.pos.x-o.pos.x,b=c.pos.z-o.pos.z,l=a*a+b*b;if(l<.2&&l>1e-6){const m=(.45-Math.sqrt(l))*.3;c.pos.x+=a/Math.sqrt(l)*m;c.pos.z+=b/Math.sqrt(l)*m}}
    c.pos.y=w.heightAt(c.pos.x,c.pos.z,c.pos.y+.4);const e2=.28,gy=w.heightAt(c.pos.x+sin(c.h)*e2,c.pos.z-cos(c.h)*e2,c.pos.y+.4)-w.heightAt(c.pos.x-sin(c.h)*e2,c.pos.z+cos(c.h)*e2,c.pos.y+.4);c.tilt+=(atan2(gy,e2*2)-c.tilt)*min(1,dt*8);
    c.speed=hypot(c.pos.x-x,c.pos.z-z)/dt;c.stuck=c.speed<speed*.2&&abs(e)<1?c.stuck+dt:max(0,c.stuck-dt);return d}
  pick(c,r,any){let best=null,bd=r;for(const b of this.cr.birds.birds){if(b.fly||b.held||b.hunter||b.wait>=0||b.f.calm||(b.f.job&&!c.pal))continue;const d=hypot(b.pos.x-c.pos.x,b.pos.z-c.pos.z);if(d<bd&&(any||this.clear(c.pos.x,c.pos.z,b.pos.x,b.pos.z))){bd=d;best=b}}if(!best)return false;c.prey=best;best.hunter=c;this.set(c,'stalk',22,'stalk');c.spring=rnd(1.9,3.1);return true}
  hunt(c,dt,p){const{cr}=this,b=c.prey,S=this.cr.stats;
    if(!b||b.gone||b.held){this.let(c);if(c.pal)this.set(c,'follow',1);else this.rest(c,'sit');return}
    const d=hypot(b.pos.x-c.pos.x,b.pos.z-c.pos.z);
    if(c.state==='stalk'){c.act=d>9?'walk':'stalk';if(b.fly||b.wait>=0){if(d<4.5){c.chaseT=0;this.set(c,'chase',.9,'run')}else{this.let(c);c.pal?this.set(c,'follow',1):this.rest(c,'sit')}return}
      this.go(c,b.pos,d>9?(c.pal?4.5:1.5):(c.pal?1.25:.58),dt);
      // the longer it creeps in plain sight the likelier a head comes up
      if(d<5&&random()<dt*(c.pal?.05:.12)*b.f.wary){cr.birds.flush(b.f,c.pos,'cat');return}
      if(d<c.spring)this.set(c,'wiggle',rnd(.6,1.05),'wiggle');else if(c.t<=0||c.stuck>.7){this.let(c);c.pal?this.set(c,'follow',1):this.rest(c,'sit')}return}
    if(c.state==='wiggle'){c.speed=0;this.face(c,b.pos,dt,5);if(b.fly||b.wait>=0||c.t<=0){c.chaseT=0;this.set(c,'chase',1.1,'run')}return}
    // chase: run at where the bird is going to be
    c.act='run';c.chaseT+=dt;lead(c,7.4,b,aim);this.go(c,aim,7.4,dt,11);if(!b.fly&&b.wait<0&&(d<1.7||c.chaseT>.12)&&random()<.5)cr.birds.flush(b.f,c.pos,'cat');
    if(d<1.75||b.fly&&b.pos.y-c.pos.y<1.6&&d<2.3){lead(c,6.5,b,aim,.9);const T=clamp(hypot(aim.x-c.pos.x,aim.z-c.pos.z)/6.5,.12,.36),err=c.pal?.10:.40;aim.x+=(random()-.5)*err*2;aim.z+=(random()-.5)*err*2;const up=clamp(aim.y-c.pos.y-.12,0,1.15);c.vel.set((aim.x-c.pos.x)/T,up/T+.5*13*T,(aim.z-c.pos.z)/T);const s=hypot(c.vel.x,c.vel.z);if(s>8){c.vel.x*=8/s;c.vel.z*=8/s}c.h=atan2(c.vel.x,-c.vel.z);c.air=true;S.pounces++;this.set(c,'leap',2,'leap');return}
    if(c.t<=0||d>7){S.misses++;this.miss(c,false)}}
  fly(c,dt){const{cr}=this,w=this.ctx.world,b=c.prey;c.speed=6;c.vel.y-=13*dt;c.pos.addScaledVector(c.vel,dt);w.collide(c.pos,.17,c.pos.y);c.pitch=clamp(c.vel.y*.14,-.6,.7);
    if(b&&!b.gone&&!b.held){const mx=c.pos.x+sin(c.h)*.3,my=c.pos.y+.33,mz=c.pos.z-cos(c.h)*.3,by=b.pos.y+.12*SIZE[b.kind];if(hypot(b.pos.x-mx,by-my,b.pos.z-mz)<(c.pal?.50:.33)){this.grab(c,b);return}}
    const g=w.heightAt(c.pos.x,c.pos.z);if(c.pos.y<=g&&c.vel.y<0){c.pos.y=g;c.pitch=0;c.air=false;cr.stats.misses++;this.miss(c,true)}}
  grab(c,b){const{cr}=this;c.air=false;c.pitch=0;c.pos.y=this.ctx.world.heightAt(c.pos.x,c.pos.z);b.held=c;b.fly=false;b.wait=-1;b.hunter=null;c.prey=null;c.bird=b;cr.stats.catches++;cr.fx.feathers(b.pos.x,b.pos.y+.1,b.pos.z,6);cr.fx.puffs(c.pos.x,c.pos.y+.05,c.pos.z,4,.2);cr.voice('chirp',b.pos,{kind:b.kind});cr.birds.flush(b.f,c.pos,'cat');
    c.wait=0;this.set(c,'carry',5,'carry');this.away(c,this.ctx.player.pos,rnd(10,17));if(c.pal)cr.job.caught(b,'cat');this.mouth(c)}
  miss(c,roll){const p=c.prey;this.let(c);c.air=false;c.pitch=0;if(p&&c.pal)c.missT=this.time;if(roll){c.spin=random()<.5?-1:1;c.vel.set(sin(c.h)*3,0,-cos(c.h)*3);this.set(c,'tumbled',.57,'tumble');this.cr.fx.puffs(c.pos.x,c.pos.y+.05,c.pos.z,5,.22)}else{this.set(c,'sulk',rnd(1.5,3),'sulk');c.cool=rnd(6,14)}if(random()<.5)this.cr.voice('grumble',c.pos,{cat:c})}
  // The bird rides crosswise in the jaws, wings folded, looking put out about it.
  mouth(c){const b=c.bird;if(!b)return;b.heldAt??=new THREE.Matrix4();const k=SIZE[b.kind]*b.k/c.scale*.86;c.gape=max(c.gape||0,.42);place(M,-.015*k,-.118*k,.012,0,PI/2,0,k);b.heldAt.multiplyMatrices(c.mouth,M);b.pos.setFromMatrixPosition(b.heldAt);b.h=c.h;b.nod=.5*max(0,sin(this.time*8));b.turn=sin(this.time*5+b.seed*7)*.6}
  kick(c,dir){const{cr}=this;this.let(c);c.air=true;c.kicked=true;c.spin=random()<.5?-1:1;c.vel.set(dir.x*4.6,3.6,dir.z*4.6);c.pos.y+=.05;this.set(c,'kicked',3,'tumble');cr.voice('yowl',c.pos,{cat:c});cr.fx.stars(c.pos.x,c.pos.y+.3,c.pos.z,7);cr.fx.puffs(c.pos.x,c.pos.y+.2,c.pos.z,8,.3)}
  // ---- Zigzag
  follow(c,dt,p,o){const w=this.ctx.world,cr=this.cr;
    if(p.vehicle){if(c.dist<7||c.dist>30){this.set(c,'ride',1);c.on=true;c.hidden=true;return}this.go(c,o,7.5,dt);c.act='run';return}
    if(c.dist>38&&!cr.visible(c.pos.x,c.pos.z,.5)){for(let k=0;k<12;k++){const a=random()*6.3,r=rnd(9,16),x=o.x+cos(a)*r,z=o.z+sin(a)*r;if(this.ok(x,z)&&!cr.visible(x,z,.5)){c.pos.set(x,w.heightAt(x,z),z);break}}}
    const s=sin(p.heading),k=cos(p.heading),side=c.side??=1;c.goal.set(o.x-s*.9+k*1.15*side,0,o.z+k*.9+s*1.15*side);const d=hypot(c.goal.x-c.pos.x,c.goal.z-c.pos.z);
    if(d>1.6||(c.moving&&d>.45)){c.moving=true;const v=clamp(d*1.7,1.1,7.8);this.go(c,c.goal,v,dt,7);c.act=v>4.5?'run':cr.sneaking&&d<4?'stalk':'happy';c.idle=0;if(c.stuck>1.2){c.side*=-1;c.stuck=0}}
    else{c.moving=false;c.speed=0;c.idle=(c.idle||0)+dt;c.act=c.idle<1.2?'happy':c.idle%17<11?'sit':'lick';const b=cr.job.on?cr.job.nearest(c.pos):null;if(b)this.face(c,b.pos,dt,4);else if(c.idle<2)this.face(c,o,dt,2)}}
  send(b){const c=this.pal;if(!c.on||c.air||['kicked','flee','carry','stalk','wiggle','chase','tumbled'].includes(c.state))return false;if(!b||b.fly||b.held)return false;if(b.hunter)b.hunter.prey=null;c.prey=b;b.hunter=c;this.set(c,'stalk',16,'stalk');c.spring=rnd(1.9,2.6);this.cr.voice('trill',c.pos,{cat:c});return true}
  voices(dt){this.vt=(this.vt??2)-dt;if(this.vt>0)return;this.vt=rnd(2.2,5.5);if(this.cr.mob.on)return;let a=null,b=null;for(const c of this.list){if(!c.on||c.hidden||c.dist>26)continue;if(!a||c.dist<a.dist){b=a;a=c}else if(!b||c.dist<b.dist)b=c}const c=b&&random()<.4?b:a;if(!c||['stalk','wiggle','chase','leap','carry'].includes(c.state))return;if(c.act==='sleep'||c.act==='loaf')this.cr.voice('purr',c.pos,{cat:c});else{c.gape=.8;this.cr.voice('meow',c.pos,{cat:c})}}
  // a soft dark patch under each cat, so it sits on the ground instead of near it
  blob(n){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,3,32,32,32);r.addColorStop(0,'rgba(0,0,0,.62)');r.addColorStop(.55,'rgba(0,0,0,.34)');r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(0,0,64,64);
    this.under=new THREE.InstancedMesh(new THREE.PlaneGeometry(.34,.62).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-14,polygonOffsetUnits:-60}),n);this.under.frustumCulled=false;this.under.renderOrder=1;this.under.count=0;this.ctx.scene.add(this.under)}
  draw(dt){let u=0;const h=this.herd,c=this.ctx.camera.position,p=this.ctx.player;const Z=this.pal;if(Z.state==='ride'){if(!p.vehicle){Z.hidden=false;const s=sin(p.heading),k=cos(p.heading);Z.pos.set(p.pos.x-k*.8,p.pos.y,p.pos.z-s*.8);Z.h=p.heading;this.set(Z,'follow',1)}else Z.pos.copy(p.vehicle.pos)}
    h.begin(c.x,c.z);for(const a of this.list){if(!a.on||a.hidden)continue;const x=a.pos.x-c.x,z=a.pos.z-c.z;if(x*x+z*z>100*100)continue;h.draw(a,dt,this.time);const k=a.scale;UM.makeRotationY(-a.h).scale(US.set(k,1,k)).setPosition(a.pos.x,this.ctx.world.heightAt(a.pos.x,a.pos.z)+.035,a.pos.z);if(a.pos.y-this.ctx.world.heightAt(a.pos.x,a.pos.z)<.12)this.under.setMatrixAt(u++,UM)}h.end();this.under.count=u;this.under.instanceMatrix.needsUpdate=true;for(const a of this.list)if(a.bird)this.mouth(a)}
  near(x,z,r){let n=0;for(const c of this.list)if(c.on&&!c.hidden&&hypot(c.pos.x-x,c.pos.z-z)<r)n++;return n}
}
