import * as THREE from 'three';
import {FolkHerd} from './critters-folk.js';
import {Flow} from './critters-flow.js';
import {wrap,clamp} from './critters-rig.js';
const {sin,cos,atan2,hypot,min,max,abs,PI,random}=Math;
const SHOUT=['HEY! That was a CAT!','Get back here!','Who DOES that?','That cat has a NAME!','You monster!','After them!','She was just sitting there!','Not on my street!','I left my supper for this!','Somebody hold my coffee!','For the cats of Saskatoon!','Oh, you are in SO much trouble!','I was in the BATH!','Say sorry to the cat!','Get the kicker!'];
const at=new THREE.Vector3(),tgt={x:0,z:0};
// Everyone in the city, at once. Close people are the usual pedestrians; the rest are drawn as one crowd.
export class Mob{
  constructor(cr){this.cr=cr;this.ctx=cr.ctx;this.on=false;this.size=this.ctx.settings.quality==='low'?70:112;this.herd=new FolkHerd(this.ctx.scene,this.size+8);this.flow=new Flow(this.ctx.world);this.list=[];this.time=0;this.stats={kicks:0,angryFrames:0,koAfter:null,peak:0};
    this.head=new Int32Array(1024);this.nextI=new Int32Array(this.size+8);this.herd.begin(0,0);this.herd.end();
    this.ctx.events.on('knockout',()=>{if(this.on){this.stats.koAfter=+this.time.toFixed(2);this.phase='down'}})}
  get count(){return this.on?this.list.length+this.crowdPeds:0}
  start(cat){const{ctx}=this,p=ctx.player,o=p.vehicle?.pos??p.pos;this.stats.kicks++;
    this.lost=0;this.last=null;this.shout=.05;this.pile=0;this.carT=0;this.phase='hunt';this.seen=true;this.tick=0;
    ctx.peds.rage(true);
    if(!this.on){this.on=true;this.time=0;this.list.length=0;this.goal(o);this.flow.build(at.x,at.z);const winter=ctx.settings.season==='winter';for(let i=0;i<this.size;i++){const m={id:i,pos:new THREE.Vector3(),vel:new THREE.Vector3(),h:0,speed:0,phase:random(),look:this.herd.dress(random,winter),pace:4.55+random()*.75,down:0,near:0,stuck:0,side:random()<.5?-1:1};if(this.put(m,i<this.size*.5?46:55,i<this.size*.5?80:125))this.list.push(m)}this.want=this.size}
    this.stats.peak=max(this.stats.peak,this.list.length)}
  // where the crowd is heading: the player, or the school's front plaza while the player hides inside
  goal(o){const s=this.ctx.school;this.inside=!!s?.inside?.(o)&&s.exit;if(this.inside)at.set(s.exit.x,o.y,s.exit.z);else if(!this.last||(this.lost||0)<2.5||hypot(o.x-this.last.x,o.z-this.last.z)<6)at.copy(this.last=(this.last??new THREE.Vector3()).copy(o));else at.copy(this.last);return at}
  put(m,lo,hi){const w=this.ctx.world;for(let t=0;t<14;t++){const d=this.flow.random(random,lo,hi,tgt);if(!d)return false;const straight=hypot(tgt.x-this.flow.cx,tgt.z-this.flow.cz);if(straight<min(lo,45)*.98)continue;if(this.cr.visible(tgt.x,tgt.z,1))continue;if(w.surfaceAt(tgt.x,tgt.z)==='water')continue;m.pos.set(tgt.x,w.heightAt(tgt.x,tgt.z),tgt.z);if(w.collide(m.pos,.3,m.pos.y))continue;m.h=atan2(this.flow.cx-tgt.x,tgt.z-this.flow.cz);m.vel.set(0,0,0);m.down=0;m.stuck=0;return true}return false}
  // direction for a regular pedestrian: same field as the crowd
  steer(pos,out){const d=hypot(at.x-pos.x,at.z-pos.z);if(d<7||!this.flow.next(pos.x,pos.z,out,3)){out.x=at.x;out.z=at.z}return d}
  end(kind){if(!this.on)return;this.on=false;this.phase='';this.cr.fx.brawl=null;this.cr.fx.heat(null);this.ctx.peds.rage(false);this.list.length=0;this.herd.begin(0,0);this.herd.end();this.ctx.audio?.mob?.(0);this.cr.rumble(0,0);
    if(kind==='forgiven'){this.ctx.events.emit('toast',{text:'The city forgives you',sub:'The cat is fine. Be nice to cats.'});this.cr.lastEnd='forgiven'}else this.cr.lastEnd=kind}
  update(dt){const{ctx,cr}=this;if(!this.on)return;const{world,player:p,camera}=ctx,o=p.vehicle?.pos??p.pos,fx=cr.fx;this.time+=dt;
    // the respawn after a knockout moves the player across town: the lesson is over
    if(this.phase==='down'){this.downT=(this.downT||0)+dt;if(p.health>0||this.downT>6){this.downT=0;this.end('ko');return}}
    const hidden=this.goal(o);
    this.tick-=dt;if(this.tick<=0||hypot(at.x-this.flow.cx,at.z-this.flow.cz)>5){this.tick=.4;this.flow.build(at.x,at.z)}
    // neighbour grid, 1.5 m cells, rebuilt every frame
    const L=this.list,H=this.head,N=this.nextI;H.fill(-1);const key=(x,z)=>((Math.floor(x/1.5)*73856093)^(Math.floor(z/1.5)*19349663))&1023;for(let i=0;i<L.length;i++){const k=key(L[i].pos.x,L[i].pos.z);N[i]=H[k];H[k]=i}
    const cars=ctx.traffic?.bodies??[],near=[];for(const v of cars)if(hypot(v.pos.x-o.x,v.pos.z-o.z)<70)near.push(v);if(p.vehicle&&!near.includes(p.vehicle))near.push(p.vehicle);
    const tire=1-min(.16,max(0,this.time-45)/260);let close=0,touching=0,nearest=1e9,sight=false;const foot=p.onFoot&&!p.transition;const winding=this.phase==='down';this.frame=(this.frame||0)+1;
    for(let i=0;i<L.length;i++){const m=L[i],dx=at.x-m.pos.x,dz=at.z-m.pos.z,d=hypot(dx,dz);const dr=hypot(o.x-m.pos.x,o.z-m.pos.z);nearest=min(nearest,this.inside?d:dr);if(dr<2.1)close++;
      if(m.down>0){m.down-=dt;m.speed=0;m.vel.multiplyScalar(Math.exp(-4*dt));m.pos.addScaledVector(m.vel,dt);continue}
      let tx=at.x,tz=at.z;if(d>6&&this.flow.next(m.pos.x,m.pos.z,tgt,d>14?3:2)){tx=tgt.x;tz=tgt.z}
      let vx=tx-m.pos.x,vz=tz-m.pos.z;const l=hypot(vx,vz)||1,stop=1.0;let pace=d<stop?0:d<2?2.6:m.pace*(d>45?1.12:1)*tire;vx=vx/l*pace;vz=vz/l*pace;
      if(m.stuck>0){const s=m.side;[vx,vz]=[vx*.3-vz*s,vz*.3+vx*s];m.stuck-=dt}
      const gx=Math.floor(m.pos.x/1.5),gz=Math.floor(m.pos.z/1.5);let px=0,pz=0;
      for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(let j=H[((gx+a)*73856093^(gz+b)*19349663)&1023];j>=0;j=N[j]){if(j===i)continue;const q=L[j],x=m.pos.x-q.pos.x,z=m.pos.z-q.pos.z,e=x*x+z*z;if(e<.72&&e>1e-5){const s=Math.sqrt(e),k=(.85-s)*5/s;px+=x*k+z*k*.25;pz+=z*k-x*k*.25}}
      if(foot&&d<.75&&!winding){px-=dx/d*3;pz-=dz/d*3}
      for(const v of near){const x=m.pos.x-v.pos.x,z=m.pos.z-v.pos.z;if(x*x+z*z>90)continue;const s=sin(v.heading),c=cos(v.heading),lat=x*c+z*s,lon=x*s-z*c,w=v.spec.width/2,le=v.spec.length/2,sp=v.speed||0;
        if(abs(sp)>4&&lon*sp>0&&abs(lon)<le+7&&abs(lat)<w+1.2){const k=(lat<0?-1:1)*7;px+=c*k;pz+=s*k} // jump out of the way
        if(abs(lat)<w+.3&&abs(lon)<le+.3){if(abs(sp)>3){m.down=2.2;m.vel.set(s*sp*.5+c*(lat<0?-1:1)*2,0,-c*sp*.5+s*(lat<0?-1:1)*2);fx.puffs(m.pos.x,m.pos.y+.4,m.pos.z,5,.4);break}const ox=w+.3-abs(lat),oz=le+.3-abs(lon);if(ox<oz){m.pos.x+=c*ox*(lat<0?-1:1);m.pos.z+=s*ox*(lat<0?-1:1)}else{m.pos.x+=s*oz*(lon<0?-1:1);m.pos.z-=c*oz*(lon<0?-1:1)}}}
      vx+=px;vz+=pz;const cap=min(1,(pace+1.2)/(hypot(vx,vz)||1)),k=min(1,dt*7);m.vel.x+=(vx*cap-m.vel.x)*k;m.vel.z+=(vz*cap-m.vel.z)*k;
      const ox=m.pos.x,oz=m.pos.z;m.pos.x+=m.vel.x*dt;m.pos.z+=m.vel.z*dt;if(d<60||(i+this.frame)%3===0)world.collide(m.pos,.27,m.pos.y);if(world.isWater(m.pos.x,m.pos.z)&&world.surfaceAt(m.pos.x,m.pos.z,m.pos.y)==='water'){m.pos.x=ox;m.pos.z=oz}
      m.pos.y=world.heightAt(m.pos.x,m.pos.z,m.pos.y+.5);m.speed=hypot(m.pos.x-ox,m.pos.z-oz)/dt;
      if(pace>3&&m.speed<.7){m.slow=(m.slow||0)+dt;if(m.slow>.8){m.slow=0;m.stuck=.5+random()*.6;m.side*=-1}}else m.slow=0;
      if(d<2.2||m.speed>.3){const a=d<2.2?atan2(dx,-dz):atan2(m.vel.x,-m.vel.z);m.h+=clamp(wrap(a-m.h),-dt*9,dt*9)}
      m.near+=(((dr<1.9&&foot)?1:0)-m.near)*min(1,dt*8);if(dr<1.45)touching++;
      if(dr<48&&!sight&&(i+this.frame)%9===0&&world.raycast(m.pos.x,m.pos.y+1.5,m.pos.z,o.x,o.y+1,o.z)>=1)sight=true}
    this.crowdPeds=0;for(const q of ctx.peds.list){if(q.off)continue;this.crowdPeds++;const d=this.inside?hypot(q.pos.x-at.x,q.pos.z-at.z):hypot(q.pos.x-o.x,q.pos.z-o.z);nearest=min(nearest,d);if(q.down>0)continue;if(d<2.1)close++;if(d<1.5)touching++;if(d<40&&!sight&&(q.id+this.frame)%7===0&&world.raycast(q.pos.x,q.pos.y+1.5,q.pos.z,o.x,o.y+1,o.z)>=1)sight=true}
    this.nearest=nearest;this.close=close;this.stats.peak=max(this.stats.peak,L.length+this.crowdPeds);
    // --- losing them: nobody has eyes on you for a good while
    this.sightT=sight?1:max(0,(this.sightT||0)-dt);const eyes=this.sightT>0&&!this.inside&&this.time<75||nearest<9;const away=p.vehicle&&abs(p.vehicle.speed||0)>5&&nearest>3.5;this.lost=away?this.lost+dt*(eyes?.6:1.25):eyes||winding?max(0,this.lost-dt*2):this.lost+dt;
    if(this.lost>=20&&!this.inside){this.end('forgiven');return}
    fx.heat(L.length+this.crowdPeds,this.lost>1?min(1,this.lost/20):0);
    // people who fell far behind come round by another street, never in view, and only while the chase is hot
    if(!p.vehicle&&this.lost<4&&!winding&&this.frame%6===0){const m=L[(this.frame/6|0)%max(1,L.length)];if(m){const d=this.flow.metres(m.pos.x,m.pos.z);if(d>150&&!cr.visible(m.pos.x,m.pos.z,1))this.put(m,55,120)}if(L.length<this.want&&this.time<6){const q={id:L.length,pos:new THREE.Vector3(),vel:new THREE.Vector3(),h:0,speed:0,phase:random(),look:this.herd.dress(random,ctx.settings.season==='winter'),pace:4.55+random()*.75,down:0,near:0,stuck:0,side:1};if(this.put(q,48,125))L.push(q)}}
    // --- shouting, horns, rumble
    ctx.audio?.mob?.(winding?.9:clamp(1.15-nearest/60,.12,1)*min(1,.35+(L.length+this.crowdPeds)/110));cr.rumble(clamp(1-nearest/16,0,1)*.7,dt);
    this.shout-=dt;if(this.shout<=0){this.shout=1.5+random()*1.3;const s=SHOUT[random()*SHOUT.length|0];ctx.events.emit('say',{text:s});ctx.audio?.shout?.(L[random()*L.length|0]?.pos??o);if(random()<.6){const v=near[random()*near.length|0];if(v&&v!==p.vehicle&&v.occupied!==false)ctx.events.emit('horn',{vehicle:v})}}
    if(winding){fx.brawl&&(fx.brawl.pos=p.pos);return this.draw(dt)}
    // --- the school: two people walk you out by the arms, and the pile-on is on the street side
    if(this.inside){this.escort(dt,nearest);return this.draw(dt)}this.esc=0;
    // --- pile on
    if(foot){this.carT=0;
      const fast=hypot(p.vel.x,p.vel.z)>4.6;if(this.pile>0||touching>=(fast?5:3)||(!fast&&touching>=2&&p.health<45)){if(!this.pile){fx.brawl={pos:p.pos,r:1.25,t:0};fx.banner('PILE ON!');ctx.audio?.thumpUp?.()}this.pile+=dt;p.stun=max(p.stun,.25);p.floored=true;p.vel.multiplyScalar(Math.exp(-9*dt));fx.brawl.pos=p.pos;fx.brawl.r=min(1.7,1.0+this.pile*.5);
        this.bonk=(this.bonk||0)-dt;if(this.bonk<=0){this.bonk=.13+random()*.12;ctx.audio?.bonk?.(p.pos);if(ctx.followCam)ctx.followCam.shake=max(ctx.followCam.shake,.05)}p.damage(58*dt)}
      else if(touching){this.hitT=(this.hitT||0)-dt;if(this.hitT<=0){this.hitT=.62;p.damage(7);ctx.audio?.bonk?.(p.pos);fx.stars(p.pos.x,p.pos.y+1.1,p.pos.z,3);p.vel.multiplyScalar(fast?.88:.72)}}}
    else if(p.vehicle){const v=p.vehicle;if(abs(v.speed||0)<1.6&&close+touching>=4||nearest<2.6&&abs(v.speed||0)<1.2&&this.around(v)>=4){this.carT+=dt;if(this.carT>2.4){this.carT=0;p.exit();ctx.events.emit('toast',{text:'Dragged out of your own ride',sub:'Keep the wheels turning next time'})}}else this.carT=0}
    this.draw(dt)}
  around(v){let n=0;for(const m of this.list)if(hypot(m.pos.x-v.pos.x,m.pos.z-v.pos.z)<3.6)n++;return n}
  escort(dt,nearest){const{ctx,cr}=this,p=ctx.player,e=ctx.school.exit;if(!this.esc&&nearest<4)this.esc=.001;if(!this.esc)return;const t0=this.esc;this.esc+=dt;const two=this.list.slice().sort((a,b)=>hypot(a.pos.x-p.pos.x,a.pos.z-p.pos.z)-hypot(b.pos.x-p.pos.x,b.pos.z-p.pos.z)).slice(0,2);
    if(t0<3)for(const m of two){const dx=p.pos.x-m.pos.x,dz=p.pos.z-m.pos.z,d=hypot(dx,dz)||1;if(d>1){m.pos.x+=dx/d*dt*5;m.pos.z+=dz/d*dt*5;m.h=atan2(dx,-dz);m.speed=5}}
    if(t0<3&&this.esc>=3){cr.fx.fade(true);ctx.events.emit('say',{text:'Not in the school. Outside, you.'})}
    if(t0<3.45&&this.esc>=3.45){p.pos.set(e.x,ctx.world.heightAt(e.x,e.z),e.z);p.vel.set(0,0,0);p.heading=e.heading??0;if(ctx.followCam)ctx.followCam.started=false;const s=sin(p.heading),c=cos(p.heading);two.forEach((m,i)=>{const k=i?1:-1;m.pos.set(e.x+c*k*1.05,p.pos.y,e.z+s*k*1.05);m.h=p.heading});cr.fx.fade(false);this.esc=0}}
  draw(dt){const h=this.herd,c=this.ctx.camera.position;h.begin(c.x,c.z);const t=this.time;for(const m of this.list){const x=m.pos.x-c.x,z=m.pos.z-c.z;if(x*x+z*z>190*190)continue;h.draw(m,dt,t)}h.end()}
}
