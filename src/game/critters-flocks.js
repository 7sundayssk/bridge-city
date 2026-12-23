import * as THREE from 'three';
import {BirdHerd,SIZE} from './critters-bird.js';
import {flock as boids} from './critters-steer.js';
import {wrap,clamp} from './critters-rig.js';
const {sin,cos,atan2,hypot,min,max,abs,PI,random}=Math,V3=THREE.Vector3;
const FLOCKS=14,NUM=[6,5,3,7],out=new V3(),at={x:0,z:0};
// Small birds in loose flocks: hop, peck, burst up together, circle at wire height, come down somewhere else.
export class Flocks{
  constructor(cr){this.cr=cr;this.ctx=cr.ctx;this.herd=new BirdHerd(this.ctx.scene,110);this.flocks=[];this.birds=[];this.time=0;this.tick=0;this.flushes=0;
    for(let i=0;i<FLOCKS;i++)this.flocks.push({id:i,birds:[],x:0,z:0,cx:0,cz:0,air:0,on:false})}
  kind(x,z){const p=this.ctx.world.placeName?.(x,z)||'',r=random();return/Downtown|Riversdale/.test(p)?(r<.55?3:r<.85?0:2):r<.38?0:r<.66?1:r<.92?2:3}
  ground(x,z){const s=this.ctx.world.surfaceAt(x,z);if(s==='road'||s==='water'||s==='lane'||s==='parking')return false;const y=this.ctx.world.heightAt(x,z);at.x=x;at.z=z;at.y=y;return!this.ctx.world.collide(at,.5,y)}
  bird(f,x,z){return{f,kind:f.kind,seed:random(),k:.93+random()*.14,pos:new V3(x,this.ctx.world.heightAt(x,z),z),vel:new V3(),h:random()*6.3,fly:false,flap:random()*6,peck:0,mode:'peck',t:random()*1.5,wait:-1,hop:0,held:null,hunter:null,tx:x,tz:z,turn:0,gone:false}}
  put(f,x,z,kind,n,opt={}){for(const b of f.birds)this.drop(b);f.birds.length=0;f.kind=kind;f.x=f.cx=x;f.z=f.cz=z;f.air=0;f.on=true;f.job=opt.job||false;f.wary=opt.wary??1;f.hat=opt.hat;f.calm=opt.calm||false;
    for(let i=0;i<n;i++){let X=x,Z=z;for(let t=0;t<6;t++){const a=random()*6.3,r=.4+random()*2.6;X=x+cos(a)*r;Z=z+sin(a)*r;if(this.ground(X,Z))break}const b=this.bird(f,X,Z);b.hat=opt.hat;f.birds.push(b);this.birds.push(b)}return f}
  drop(b){b.gone=true;if(b.hunter?.prey===b)b.hunter.prey=null;const i=this.birds.indexOf(b);if(i>=0)this.birds.splice(i,1)}
  remove(b){this.drop(b);const i=b.f.birds.indexOf(b);if(i>=0)b.f.birds.splice(i,1)}
  // One bird takes off and the rest follow within a third of a second.
  flush(f,from,by){if(f.calm)return;const fresh=!f.air;if(fresh){this.flushes++;f.air=5+random()*5;f.by=by;f.byT=this.time;this.cr.voice('alarm',f.birds[0]?.pos??f,{kind:f.kind});this.ctx.audio?.flutter?.({x:f.x,z:f.z});this.choose(f,from)}
    const Z=this.cr.cats.pal;if(f.job&&by==='player'&&Z.on&&!Z.hidden&&Z.state==='follow'&&!Z.air){let q=null,m=7;for(const b of f.birds){const d=hypot(b.pos.x-Z.pos.x,b.pos.z-Z.pos.z);if(!b.held&&!b.hunter&&d<m){m=d;q=b}}if(q){Z.prey=q;q.hunter=Z;Z.chaseT=0;this.cr.cats.set(Z,'chase',1,'run')}} // flushed toward the cat: he goes for it
    for(const b of f.birds)if(!b.fly&&!b.held&&b.wait<0){const d=hypot(b.pos.x-from.x,b.pos.z-from.z);b.wait=min(.42,.02+d*.045+random()*.16);b.fx=from.x;b.fz=from.z}}
  choose(f,from){const J=f.job;for(let t=0;t<14;t++){const a=J?random()*6.3:atan2(f.z-from.z,f.x-from.x)+(random()-.5)*2.4,r=J?12+random()*20:18+random()*26,x=f.x+cos(a)*r,z=f.z+sin(a)*r;if(J&&hypot(x-J.x,z-J.z)>J.r)continue;if(this.ground(x,z)&&this.ground(x+1.5,z)&&this.ground(x-1.5,z+1)){f.nx=x;f.nz=z;return}}f.nx=J?J.x:f.x;f.nz=J?J.z:f.z}
  launch(b){b.wait=-1;b.fly=true;b.peck=0;b.air=0;const a=atan2(b.pos.x-b.fx,-(b.pos.z-b.fz))+(random()-.5)*1.1,s=2.2+random()*1.4;b.h=a;b.vel.set(sin(a)*s,2.5+random()*1.0,-cos(a)*s);b.mode='air'}
  free(b){b.held=null;b.hunter=null;b.fx=b.pos.x;b.fz=b.pos.z+.1;b.f.air=max(b.f.air,4);if(b.f.nx===undefined)this.choose(b.f,b.pos);this.launch(b)}
  update(dt){const{ctx,cr}=this,p=ctx.player,c=p.vehicle?.pos??p.pos;this.time+=dt;
    // keep the flocks around the player, always placed out of sight
    this.tick-=dt;if(this.tick<=0){this.tick=.12;this.spawnNext(c)}
    const cars=ctx.traffic?.bodies??[],ps=p.vehicle?abs(p.vehicle.speed||0):p.speed||0,scare=p.vehicle?(ps>1?9:0):ps<.12?0:ps<1.9?1.35:ps<4.6?5.2:8;
    for(const f of this.flocks){if(!f.on)continue;const n=f.birds.length;if(!n)continue;
      if(!f.air){const d=hypot(f.x-c.x,f.z-c.z);if(d<14&&scare){for(const b of f.birds)if(!b.held&&hypot(b.pos.x-c.x,b.pos.z-c.z)<scare*f.wary){this.flush(f,c,p.vehicle?null:'player');break}}
        if(!f.air&&(this.turn+f.id)%4===0)for(const v of cars){if(abs(v.speed||0)<3)continue;if(hypot(v.pos.x-f.x,v.pos.z-f.z)<8){this.flush(f,v.pos,null);break}}
        if(!f.air&&cr.mob?.on&&cr.mob.list.some(m=>abs(m.pos.x-f.x)<6&&abs(m.pos.z-f.z)<6))this.flush(f,c,null)}
      else{f.air-=dt;const k=min(1,dt*.55);f.cx+=(f.nx-f.cx)*k;f.cz+=(f.nz-f.cz)*k;if(f.air<=0&&!f.birds.some(b=>b.fly&&!b.held)){f.air=0;f.x=f.nx;f.z=f.nz}}
      for(const b of f.birds){if(b.held)continue;if(b.fly)this.air(b,f,dt);else this.walk(b,f,dt)}}}
  spawnNext(c){const f=this.flocks[(this.turn=(this.turn||0)+1)%FLOCKS];if(f.job||f.keep)return;const d=hypot(f.x-c.x,f.z-c.z);if(!f.on||d>(this.cr.visible(f.x,f.z,3)?105:72)||!f.birds.length)this.place(f,c,this.cr.fresh>0)}
  place(f,c,any){const w=this.ctx.world;for(let t=0;t<10;t++){const a=random()*6.3,r=any?9+random()*44:22+random()*44,x=c.x+cos(a)*r,z=c.z+sin(a)*r;if(!any&&this.cr.visible(x,z,1.5))continue;if(!this.ground(x,z)||!this.ground(x+2,z+1)||!this.ground(x-2,z-1))continue;let clash=false;for(const g of this.flocks)if(g!==f&&g.on&&hypot(g.x-x,g.z-z)<9)clash=true;if(clash)continue;const k=this.kind(x,z);this.put(f,x,z,k,NUM[k]-(random()*3|0)+1);return}}
  walk(b,f,dt){const w=this.ctx.world;if(b.wait>=0){b.wait-=dt;b.peck=0;b.nod=-.2;if(b.wait<=0)this.launch(b);return}
    b.t-=dt;if(b.mode==='hop'){b.hop+=dt/b.dur;const u=min(1,b.hop);b.pos.x=b.sx+(b.tx-b.sx)*u;b.pos.z=b.sz+(b.tz-b.sz)*u;const g=w.heightAt(b.pos.x,b.pos.z);if(b.kind===3){b.pos.y=g;b.step=sin(b.hop*b.dur*22);b.nod=.35*sin(b.hop*b.dur*22)}else b.pos.y=g+sin(u*PI)*.055*SIZE[b.kind];b.turn*=.8;if(u>=1){b.mode='peck';b.step=0;b.nod=0;b.t=.25+random()*1.6;b.pk=random()<.62}return}
    b.peck+=((b.pk?.5+.5*sin(this.time*13+b.seed*30):0)-b.peck)*min(1,dt*14);if(!b.pk)b.turn+=((random()<.03?random()*1.6-.8:b.turn)-b.turn)*.5;
    if(b.t<=0){if(f.calm){b.t=.6+random()*2;b.pk=random()<.4;return}const far=hypot(b.pos.x-f.x,b.pos.z-f.z)>3,a=far?atan2(f.x-b.pos.x,-(f.z-b.pos.z))+(random()-.5):b.h+(random()-.5)*2.2,r=b.kind===3?.4+random()*.9:.14+random()*.26,x=b.pos.x+sin(a)*r,z=b.pos.z-cos(a)*r;b.h=a;if(!this.ground(x,z)){b.t=.2;b.h+=2;return}b.sx=b.pos.x;b.sz=b.pos.z;b.tx=x;b.tz=z;b.hop=0;b.dur=b.kind===3?r/.55:.16+r*.25;b.mode='hop'}}
  air(b,f,dt){const w=this.ctx.world;b.air+=dt;const g=w.heightAt(b.pos.x,b.pos.z),land=f.air<=0;let ax=0,ay=0,az=0;
    if(land){if(!b.lx||b.lt!==f.nx){b.lt=f.nx;for(let t=0;t<5;t++){const a=random()*6.3,r=.4+random()*2.4;b.lx=f.nx+cos(a)*r;b.lz=f.nz+sin(a)*r;if(this.ground(b.lx,b.lz))break}}
      const dx=b.lx-b.pos.x,dz=b.lz-b.pos.z,d=hypot(dx,dz),ly=w.heightAt(b.lx,b.lz),s=min(6.2,1.0+d*1.35),want=ly+min(6,d*.42);ax=(dx/(d||1)*s-b.vel.x)*3.4;az=(dz/(d||1)*s-b.vel.z)*3.4;ay=((want-b.pos.y)*2.2-b.vel.y)*4;
      if(d<.35&&b.pos.y-ly<.22){b.fly=false;b.mode='peck';b.t=.3+random();b.pk=false;b.pos.y=ly;b.vel.set(0,0,0);b.pitch=b.bank=0;b.lx=0;return}}
    else if(b.air<.7){ay=2.2;boids(b,f.birds,out,.9,.3,.1);ax=out.x*2+sin(b.h)*7;az=out.z*2-cos(b.h)*7} // the burst: up and away
    else{const a=atan2(b.pos.z-f.cz,b.pos.x-f.cx)+.55,R=7+f.id%3*1.5,tx=f.cx+cos(a)*R,tz=f.cz+sin(a)*R,ty=g+6.2+f.id%4+sin(this.time*.7+b.seed*6)*.8;boids(b,f.birds,out);const dx=tx-b.pos.x,dy=ty-b.pos.y,dz=tz-b.pos.z,l=hypot(dx,dy,dz)||1;ax=(dx/l*7.4-b.vel.x)*1.6+out.x*2.2;ay=(clamp(dy,-2.5,2.5)-b.vel.y)*2.2+out.y;az=(dz/l*7.4-b.vel.z)*1.6+out.z*2.2}
    b.vel.x+=ax*dt;b.vel.y+=ay*dt;b.vel.z+=az*dt;const s=hypot(b.vel.x,b.vel.z);if(s>8.2){b.vel.x*=8.2/s;b.vel.z*=8.2/s}b.pos.addScaledVector(b.vel,dt);if(!land&&b.pos.y<g+.15)b.pos.y=g+.15;
    if((this.turn+b.f.id)%5===0||b.air<1.5)w.collide(b.pos,.2,b.pos.y);
    if(s>.25){const a=atan2(b.vel.x,-b.vel.z),d=wrap(a-b.h);b.h+=d*min(1,dt*9);b.bank=(b.bank||0)+(clamp(-d*1.6,-.8,.8)-(b.bank||0))*min(1,dt*7)}b.pitch=clamp(b.vel.y*.10,-.35,.75);b.glide=b.kind>1&&b.vel.y<.2&&sin(this.time*1.3+b.seed*9)>.45;b.flap+=dt*(b.kind===2?26:b.kind===3?34:46)*(b.air<.8?1.25:1)}
  draw(dt){const h=this.herd,c=this.ctx.camera.position;h.begin(c.x,c.z);for(const b of this.birds){if(h.n>=h.max)break;if(b.hide)continue;const x=b.pos.x-c.x,z=b.pos.z-c.z;if(x*x+z*z>130*130)continue;h.draw(b,dt,this.time,b.held?b.heldAt:null)}h.end()}
  near(x,z,r){let n=0;for(const b of this.birds)if(hypot(b.pos.x-x,b.pos.z-z)<r)n++;return n}
}
