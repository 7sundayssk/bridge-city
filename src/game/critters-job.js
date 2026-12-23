import * as THREE from 'three';
import {createCharacter} from '../people/character.js';
import {Animator} from '../people/anim.js';
import {GooseHerd} from './critters-bird.js';
import {wrap,clamp} from './critters-rig.js';
import {PLACES} from './missions-data.js';
const {sin,cos,atan2,hypot,min,max,abs,PI,random}=Math,V3=THREE.Vector3;
const SHOP={x:PLACES.butcher.x,z:PLACES.butcher.z-6};      // the stall; the talk spot is six metres in front of it
const ARENA={x:7167,z:-2022,r:44};
const ROUND={1:{need:4,kind:0,n:5,wary:1,name:'sparrows'},2:{need:5,kind:3,n:5,wary:1.4,name:'pigeons'},3:{need:3}};
const pick=a=>a[random()*a.length|0];
const LINES={
  me:['Carter — Got one! Sorry, sir. Into the basket.','Carter — Ha! It’s lighter than my toque.','Carter — I have grass in my teeth and a bird in my hands.','Carter — Gotcha. Nobody saw the first six tries.'],
  cat:['Orsen — The cat has better hands than you, and he has no hands.','Orsen — Textbook. He read the textbook. He sat on it.','Orsen — Gentle mouth on that cat. My aunt has less manners.'],
  team:['Orsen — THAT is teamwork! Extra for the pair of you.','Orsen — You flush, he snatches. Somebody write this down.'],
  miss:['Orsen — You are diving like a dropped couch.','Orsen — The bird is up there now. You are down there.','Orsen — Slower on the feet! You walk like a hockey bag.'],
};
function sign(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
export class Job{
  constructor(cr){this.cr=cr;this.ctx=cr.ctx;this.on=false;this.done=false;this.prompt='';this.time=0;this.goose=null;this.geese=new GooseHerd(this.ctx.scene,2);this.combo=0;this.last=-99;this.held=[];this.count=0;this.need=0;this.round=0;this.build()
    this.ctx.events.on('missionDone',j=>{if(j?.id==='birds')this.party()})}
  get saved(){return this.ctx.missions?.completed?.has('birds')}
  build(){const g=this.group=new THREE.Group(),M=(c,o)=>new THREE.MeshStandardMaterial({color:c,roughness:.82,...o}),wood=M(0x9a6a3f),dark=M(0x5b3b22),white=M(0xf3ead9),red=M(0xb5302b),mesh=(geo,mat,x,y,z,ry=0,rx=0)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.set(rx,ry,0);m.castShadow=m.receiveShadow=true;g.add(m);return m},box=(a,b,c)=>new THREE.BoxGeometry(a,b,c);
    mesh(box(3.4,.92,.75),wood,0,.46,0);mesh(box(3.7,.09,1.0),dark,0,.96,0);for(let i=-4;i<5;i++)mesh(box(.03,.86,.02),dark,i*.38,.47,.385);
    for(const x of[-1.75,1.75])for(const z of[-1.7,.72])mesh(box(.10,2.5+(z<0?.42:0),.10),dark,x,(2.5+(z<0?.42:0))/2,z);
    for(let i=0;i<10;i++){const x=-1.9+i*.422;mesh(box(.422,.05,2.95),i%2?white:red,x,2.72,-.45,0,.155);mesh(new THREE.CylinderGeometry(.211,.211,.05,12,1,false,0,PI),i%2?white:red,x,2.50,1.03,0,0).rotation.set(PI/2,PI/2,0)}
    const T=sign(1024,220,(c,w,h)=>{c.fillStyle='#f6ead2';c.fillRect(0,0,w,h);c.strokeStyle='#8f2723';c.lineWidth=14;c.strokeRect(12,12,w-24,h-24);c.fillStyle='#8f2723';c.textAlign='center';c.font='900 96px Georgia';c.fillText('The Wobbly Cleaver',w/2,118);c.font='italic 44px Georgia';c.fillStyle='#4b2d1c';c.fillText('Orsen, butcher. Mostly.',w/2,178)});
    mesh(box(3.3,.70,.07),[dark,dark,dark,dark,new THREE.MeshStandardMaterial({map:T,roughness:.7}),dark],0,3.32,.66);
    for(const x of[-1.4,1.4])mesh(box(.07,.6,.07),dark,x,2.85,.60);
    this.board=sign(512,640,(c)=>this.chalk(c));const bd=mesh(box(.86,1.08,.05),[dark,dark,dark,dark,new THREE.MeshStandardMaterial({map:this.board,roughness:.95}),dark],2.55,.60,.95,-.32,-.16);
    // sausages on a rail. Look closely: they are a very suspicious pink
    const beet=M(0xa3214f,{roughness:.5});mesh(new THREE.CylinderGeometry(.02,.02,3.3,8),dark,0,2.25,-1.0).rotation.z=PI/2;for(let i=0;i<9;i++)for(let k=0;k<2+i%2;k++)mesh(new THREE.CapsuleGeometry(.05,.17,4,9),beet,-1.3+i*.325,2.10-k*.26,-1.0);
    const wick=M(0xb98a4e),basket=this.basketAt=new V3(-1.05,1.0,.05);mesh(new THREE.CylinderGeometry(.34,.27,.34,18,1,true),new THREE.MeshStandardMaterial({color:0xb98a4e,side:2,roughness:1}),basket.x,1.18,basket.z);mesh(new THREE.TorusGeometry(.34,.035,7,20),wick,basket.x,1.35,basket.z,0,PI/2);mesh(new THREE.CylinderGeometry(.27,.27,.02,18),wick,basket.x,1.02,basket.z);
    const wool=[0xc02222,0x2b6cb0,0xf0e6d2,0x2f855a];for(let i=0;i<4;i++)mesh(new THREE.SphereGeometry(.105,12,9),M(wool[i],{roughness:1}),.72+(i%2)*.22,1.10,-.12+(i>>1)*.23); // balls of wool: the other clue
    const blade=mesh(box(.30,.17,.012),M(0xcfd6da,{metalness:.8,roughness:.3}),.25,1.12,.12,.4);blade.rotation.z=.35;mesh(new THREE.CylinderGeometry(.022,.022,.18,8),dark,.42,1.19,.05,.4).rotation.z=1.2;
    const w=this.ctx.world,y=min(w.heightAt(SHOP.x-1.8,SHOP.z),w.heightAt(SHOP.x+1.8,SHOP.z),w.heightAt(SHOP.x,SHOP.z+1));g.position.set(SHOP.x,y,SHOP.z);this.ctx.scene.add(g);
    const o=this.orsen=createCharacter({skin:'#e0a988',hairStyle:'bald',hair:'#8b8078',beard:'full',beardColor:'#8b8078',hat:'none',top:'tee',topColor:'#f1ece2',bottomColor:'#39424f',height:1.9,build:1.25,glasses:false});o.group.position.set(SHOP.x+.1,y,SHOP.z-.85);o.group.rotation.y=PI;this.ctx.scene.add(o.group);this.anim=new Animator(o);
    // striped apron and a paper hat, hung on his own bones
    const st=sign(256,256,(c,W,H)=>{for(let i=0;i<8;i++){c.fillStyle=i%2?'#f4efe4':'#8f2030';c.fillRect(i*32,0,32,H)}c.fillStyle='#c98b8f55';c.beginPath();c.arc(90,150,18,0,7);c.fill()});const am=new THREE.MeshStandardMaterial({map:st,roughness:.9,side:2});
    const curve=(r,h,a)=>new THREE.CylinderGeometry(r,r*1.06,h,18,1,true,PI-a/2,a);const lower=new THREE.Mesh(curve(.235,.58,2.5),am);lower.position.set(0,-.17,0);lower.scale.z=.92;const bib=new THREE.Mesh(curve(.225,.34,1.5),am);bib.position.set(0,.16,.0);lower.castShadow=bib.castShadow=true;o.bones.hips.add(lower);(o.bones.spine??o.bones.hips).add(bib);
    const hat=new THREE.Mesh(new THREE.CylinderGeometry(.125,.112,.10,16),white);hat.position.set(0,.215,.0);hat.scale.z=1.15;o.bones.head.add(hat);
    this.props=-1}
  chalk(c){const party=this.saved||this.partyOn;c.fillStyle='#22302b';c.fillRect(0,0,512,640);c.strokeStyle='#8a6238';c.lineWidth=20;c.strokeRect(0,0,512,640);c.fillStyle='#f4f1e6';c.textAlign='center';c.font='700 62px Chalkboard SE,Comic Sans MS,cursive';const L=party?['TODAY','beet sausage','beet loaf','beet beet','toques: free','(birds only)']:['TODAY','sausage','(pink)','(do not ask)','BIRDS','WANTED'];L.forEach((t,i)=>c.fillText(t,256,110+i*92))}
  repaint(){const i=this.board.image;this.chalk(i.getContext('2d'));this.board.needsUpdate=true}
  // called by the mission system for every step of type 'hunt'
  begin(step){this.round=step.round;this.on=true;this.done=false;this.count=0;const r=ROUND[step.round];this.need=r.need;this.r=r;const B=this.cr.birds,Z=this.cr.cats.pal;Z.keep=false;if(!Z.on)this.cr.cats.reset(Z,SHOP.x+2,SHOP.z+3);if(!['follow','ride'].includes(Z.state))this.cr.cats.set(Z,'follow',1);
    this.flocks=B.flocks.slice(-4);if(r.kind!==undefined){this.flocks.forEach((f,i)=>this.seed(f,i));this.goose=null}else{this.release();const y=this.ctx.world.heightAt(ARENA.x+6,ARENA.z-10);this.goose={pos:new V3(ARENA.x+6,y,ARENA.z-10),h:2.6,speed:0,state:'graze',t:2,neck:0,wing:0,flap:0,peck:0,hugs:0,scale:1.5,dizzy:0};this.cr.fx.banner('OLD THUNDERHONK','the goose nobody talks about');this.ctx.events.emit('goose',this.goose.pos)}
    if(step.round===1)this.cr.fx.pop('ROUND 1  ·  SPARROWS');if(step.round===2)this.cr.fx.pop('ROUND 2  ·  PIGEONS');this.text()}
  seed(f,i){const p=this.ctx.player.pos,B=this.cr.birds;for(let t=0;t<30;t++){const a=i*1.57+random()*1.4,d=10+random()*26,x=ARENA.x+cos(a)*d,z=ARENA.z+sin(a)*d;if(hypot(x-p.x,z-p.z)<9||!B.ground(x,z)||!B.ground(x+2,z)||!B.ground(x-2,z))continue;B.put(f,x,z,this.r.kind,this.r.n,{job:ARENA,wary:this.r.wary});return}}
  release(){for(const f of this.flocks??[]){f.job=false;f.wary=1}}
  text(){const m=this.ctx.missions;if(!m?.active)return;m.objective(this.round<3?`Catch ${this.r.name}: ${this.count} / ${this.need}`:`Hug Old Thunderhonk while he is dizzy: ${this.count} / ${this.need}`)}
  nearest(pos){if(this.round===3)return this.goose;let b=null,d=1e9;for(const f of this.flocks??[])for(const q of f.birds){if(q.held)continue;const e=hypot(q.pos.x-pos.x,q.pos.z-pos.z)+(q.fly?25:0);if(e<d){d=e;b=q}}return b}
  caught(b,by){if(!this.on||!b.f.job)return;const f=b.f,B=this.cr.birds,now=this.time,team=f.by&&f.by!==by&&B.time-f.byT<6;const say=t=>this.ctx.missions.say(t);
    if(by==='player'){this.held.push({b,t:0});b.held='player';b.heldAt??=new THREE.Matrix4();b.fly=false}
    this.combo=now-this.last<12?this.combo+1:1;this.last=now;this.count++;if(team){this.teams=(this.teams||0)+1;const n=15*this.combo;this.cr.fx.pop(`TEAM CATCH  x${this.combo}   +$${n}`);this.ctx.events.emit('cash',{amount:n,reason:'Team catch'});say(pick(LINES.team))}else{this.cr.fx.pop(this.combo>1?`CATCH  x${this.combo}`:'CAUGHT!');say(pick(by==='player'?LINES.me:LINES.cat))}
    this.text();if(this.count>=this.need)this.win()}
  basket(b,c){b.hide=true;this.cr.fx.puffs(b.pos.x,b.pos.y+.1,b.pos.z,4,.16);this.cr.birds.remove(b);c.gape=.8;this.cr.voice('trill',c.pos,{cat:c})}
  win(){this.done=true;this.on=false;this.ctx.events.emit('checkpoint');this.ctx.missions.say(this.round===1?'Orsen — Four sparrows, not a feather bent. Now pigeons. Pigeons have street smarts.':this.round===2?'Orsen — Five! Now the big one. Every spring he takes my hat. Bring me THE GOOSE.':'Carter — He’s… purring? Do geese purr? Come on, big fella.');this.release()}
  // the mission ended some other way
  stop(){this.on=false;this.done=false;this.release();if(!this.partyOn)this.goose=null;this.round=0;this.prompt='';const Z=this.cr.cats.pal;if(!this.saved&&Z.on&&Z.state==='follow')Z.lost=true}
  send(){const Z=this.cr.cats.pal,g=this.goose,p=this.ctx.player.pos;if(!Z.on||Z.hidden)return;if(this.round===3&&g){if(this.palCool>0||g.state==='tame'||Z.state==='pounceGoose')return;this.cr.cats.set(Z,'pounceGoose',5,'run');this.palCool=11;this.cr.voice('trill',Z.pos,{cat:Z});return}
    // the bird nearest to where you are looking
    let b=null,s=1e9;const h=this.ctx.followCam?.yaw??this.ctx.player.heading;for(const q of this.cr.birds.birds){if(q.fly||q.held||q.f.calm||this.on&&!q.f.job)continue;const dx=q.pos.x-p.x,dz=q.pos.z-p.z,d=hypot(dx,dz);if(d>34)continue;const e=d*(1.6-(dx*sin(h)-dz*cos(h))/(d||1));if(e<s){s=e;b=q}}if(this.cr.cats.send(b))this.sent=(this.sent||0)+1;else if(!b&&this.on)this.ctx.events.emit('say',{text:'Zigzag looks around, then looks at you. No birds down here.'})}
  dive(){const p=this.ctx.player;if(this.lunge||!p.onFoot||p.transition||p.swimming||p.stun>0||!p.grounded)return;this.lunge={t:0,got:0,h:p.heading};p.stun=.78;p.floored=false;this.ctx.events.emit('jump',p.pos);this.dives=(this.dives||0)+1}
  lunging(dt){const L=this.lunge,p=this.ctx.player,g=p.char.group;L.t+=dt;const s=sin(L.h),c=cos(L.h);if(L.t<.36&&!L.hit){p.vel.x=s*6.6;p.vel.z=-c*6.6}
    const k=L.t<.16?L.t/.16:L.t<.62?1:max(0,1-(L.t-.62)/.3),b=p.char.bones,arc=L.t<.36?sin(L.t/.36*PI)*.42:0;g.rotation.order='YXZ';g.rotation.x=-1.38*k;g.position.y+=.13*k+arc;for(const S of['L','R']){const u=b['upperArm'+S],f=b['forearm'+S],t=b['thigh'+S],n=b['shin'+S];u.quaternion.identity();u.rotation.set(2.7*k,0,(S==='L'?-.12:.12));f.quaternion.identity();f.rotation.set(.25*k,0,0);t.rotation.set(-.12*k,0,0);n.rotation.set(-.35*k*(S==='L'?1:.4),0,0)}if(b.head)b.head.rotation.x=.75*k;
    if(L.t<.5){const hx=p.pos.x+s*1.15,hz=p.pos.z-c*1.15,y=p.pos.y;if(this.round!==3)for(const q of this.cr.birds.birds)if(!q.held&&!q.f.calm&&q.f.job&&hypot(q.pos.x-hx,q.pos.z-hz)<1.0&&q.pos.y-y<1.35){L.got++;this.cr.fx.feathers(q.pos.x,q.pos.y+.1,q.pos.z,6);if(q.hunter){q.hunter.prey=null;q.hunter=null}this.caught(q,'player');break}
      if(!this.round&&!L.got){}}
    if(L.t>=.34&&!L.land){L.land=true;this.cr.fx.puffs(p.pos.x+s*.7,p.pos.y+.05,p.pos.z-c*.7,7,.3);this.ctx.audio?.bonk?.(p.pos)}
    if(L.t>=.92){g.rotation.x=0;if(!L.got&&this.on&&this.round<3&&random()<.4)this.ctx.missions.say(pick(LINES.miss));this.lunge=null}}
  update(dt){const{ctx,cr}=this,p=ctx.player,w=ctx.world,Z=cr.cats.pal,m=ctx.missions,input=ctx.input;this.time+=dt;this.palCool=(this.palCool||0)-dt;const d=hypot(p.pos.x-SHOP.x,p.pos.z-SHOP.z),show=d<260;this.group.visible=this.orsen.group.visible=show;
    if(this.props<0||w.props.length<=this.props)for(this.props=w.props.length,[-1.35,-.45,.45,1.35].forEach(x=>w.addProp(SHOP.x+x,SHOP.z,.5,2)),w.addProp(SHOP.x+2.55,SHOP.z+.95,.35,1);0;);
    if((this.on||this.done)&&m.active?.id!=='birds'){this.stop()}
    if(show){this.anim.update(dt,{mode:'foot',speed:0,vy:0,grounded:true,turn:0,world:null});const o=this.orsen;if(d<9){const a=clamp(wrap(atan2(p.pos.x-o.group.position.x,-(p.pos.z-o.group.position.z))-PI),-.9,.9);if(o.bones.neck)o.bones.neck.rotation.y=-a*.7}if(d<9||this.partyOn){o.bones.upperArmR.rotation.set(2.6,0,.35);o.bones.forearmR.rotation.set(.4+.4*sin(this.time*7),0,0)}}
    // Zigzag waits by the stall until he is hired, and stays for good afterwards
    const hired=this.on||this.done||m.active?.id==='birds'&&m.index>0||this.saved;
    if(this.saved&&!Z.on&&!p.vehicle){for(let k=0;k<20;k++){const a=random()*6.3,r=cr.fresh>0?3:12,x=p.pos.x+cos(a)*r,z=p.pos.z+sin(a)*r;if(cr.cats.ok(x,z)){cr.cats.reset(Z,x,z);cr.cats.set(Z,'follow',1);Z.keep=false;break}}}
    if(!hired){if(d<140){if(!Z.on||Z.lost&&!cr.visible(Z.pos.x,Z.pos.z,.5)||Z.keep&&hypot(Z.pos.x-SHOP.x,Z.pos.z-SHOP.z)>12&&Z.state==='rest'){cr.cats.reset(Z,SHOP.x+1.5,SHOP.z+1.9);Z.h=PI+.3;Z.keep=true;Z.lost=false;Z.hidden=false}if(Z.state==='follow'&&!Z.lost)cr.cats.set(Z,'rest',5,'sit')}else Z.on=false}
    const near=this.goose;if(near)this.gooseBrain(near,dt,p);
    for(let i=this.held.length-1;i>=0;i--){const q=this.held[i];q.t+=dt;const h=p.heading,r=this.lunge?1.42:.42;q.b.pos.set(p.pos.x+sin(h)*r,p.pos.y+(this.lunge?.12:.98),p.pos.z-cos(h)*r);q.b.heldAt.makeRotationY(-h+PI/2).scale(new V3(1.2,1.2,1.2)).setPosition(q.b.pos);q.b.nod=.4*sin(this.time*9);if(q.t>1.5){this.cr.fx.puffs(q.b.pos.x,q.b.pos.y,q.b.pos.z,4,.16);cr.birds.remove(q.b);this.held.splice(i,1)}}
    if(this.lunge)this.lunging(dt);
    this.prompt='';if(this.on&&p.onFoot){for(const f of this.flocks)if(this.round<3&&!f.birds.length)this.seed(f,random()*4|0);
      const g=this.goose,hug=g&&g.dizzy>0&&hypot(g.pos.x-p.pos.x,g.pos.z-p.pos.z)<2.5;this.prompt=this.round===3?(hug?'G  /  HUG THE GOOSE':'Dodge the charge, then hug him  ·  R  /  Send Zigzag'):'Q  /  Sneak  ·  G  /  Dive  ·  R  /  Send Zigzag';
      if(input.pressed('interact')){if(hug)this.hug(g,p);else this.dive()}
      const t=this.nearest(p.pos);if(t&&m.target){m.target.x=t.pos.x;m.target.z=t.pos.z}
      if(t&&!cr.mob.on&&(this.callT=(this.callT??3)-dt)<=0&&Z.state==='follow'&&!Z.moving){this.callT=5+random()*4;cr.voice('meow',Z.pos,{cat:Z});Z.gape=.8}}
    if(this.partyOn){this.scene(dt,d,p,Z)}
    else if(this.saved&&d<90&&!this.regulars){const f=cr.birds.flocks[0];f.keep=true;this.regulars=f;this.perch(f,3)}else if(this.regulars&&d>110&&!this.partyOn){this.regulars.keep=false;this.regulars.calm=false;this.regulars=null}
    this.touch()}
  // On a phone the car-radio button does nothing on foot, so during the job it is the cat button.
  touch(){const h=this.ctx.hud,want=(this.on||this.saved)&&!this.ctx.player.vehicle;if(!h?.$||want===this.tw)return;this.tw=want;const b=h.$('[data-control=radio]');if(!b)return;b.textContent=want?'Cat':'Radio';b.hidden=!want&&!this.ctx.player.vehicle}
  hug(g,p){this.count++;g.dizzy=0;this.cr.fx.pop(`HUG ${this.count} / ${this.need}`);this.cr.fx.feathers(g.pos.x,g.pos.y+.9,g.pos.z,14,0x8a7a66);this.ctx.audio?.sting?.([523,659,784],.07);p.heading=atan2(g.pos.x-p.pos.x,-(g.pos.z-p.pos.z));this.hugT=.7;this.text();
    if(this.count>=this.need){g.state='tame';g.t=0;g.wing=g.neck=0;this.win();return}g.state='shake';g.t=.8;this.ctx.missions.say(this.count===1?'Orsen — He hates that! Do it again!':'Orsen — He is wavering! I can see it in the neck!');this.ctx.events.emit('goose',g.pos)}
  gooseBrain(g,dt,p){const w=this.ctx.world,cr=this.cr,dx=p.pos.x-g.pos.x,dz=p.pos.z-g.pos.z,d=hypot(dx,dz),a=atan2(dx,-dz),E=(v,k)=>v;g.t-=dt;let sp=0,neck=0,wing=0,peck=0;const turn=r=>{g.h+=clamp(wrap(a-g.h),-dt*r,dt*r)};const Z=cr.cats.pal;
    if(Z.state==='pounceGoose'){const e=cr.cats.go(Z,g.pos,7.4,dt,10);Z.act='run';if(e<1.25){g.state='dizzy';g.dizzy=3.6;g.t=3.6;cr.fx.pop('ZIGZAG BONK!');cr.fx.stars(g.pos.x,g.pos.y+1.6,g.pos.z,9);cr.fx.feathers(g.pos.x,g.pos.y+1,g.pos.z,9,0x8a7a66);this.ctx.audio?.bonk?.(g.pos);cr.cats.set(Z,'follow',1)}else if(Z.t<=0)cr.cats.set(Z,'follow',1)}
    switch(g.state){
      case'graze':peck=.5+.5*sin(this.time*2.4)>.35?1:0;if(d<17&&g.t<=0&&this.on){g.state='warn';g.t=1.05;this.ctx.events.emit('goose',g.pos)}break;
      case'warn':neck=1;wing=1;turn(4.5);if(g.t<=0){if(d>26){g.state='graze';g.t=1}else{g.state='charge';g.t=1.9;g.hit=false;g.h=a;this.ctx.events.emit('goose',g.pos)}}break;
      case'charge':neck=1;wing=1;sp=7.4+this.count*.7;turn(.55);if(d<1.35&&!g.hit&&p.onFoot&&!p.transition){g.hit=true;cr.fx.stars(p.pos.x,p.pos.y+1.2,p.pos.z,9);cr.fx.feathers(p.pos.x,p.pos.y+1,p.pos.z,8,0x8a7a66);this.ctx.audio?.bonk?.(p.pos);cr.rumble(1,1);const s=sin(g.h),c=cos(g.h);if(p.health>25)p.struck?.(s*7,-c*7,false);p.vel.x=s*6;p.vel.z=-c*6;this.bonks=(this.bonks||0)+1;g.state='strut';g.t=1.8;if(random()<.5)this.ctx.missions.say(pick(['Orsen — He got you! He gets everybody!','Orsen — Sideways! Step SIDEWAYS!','Orsen — That is how I lost the hat.']))}
        else if(g.t<=0||g.wall>.12){g.state='dizzy';g.dizzy=3.1;g.t=3.1;cr.fx.puffs(g.pos.x,g.pos.y+.1,g.pos.z,9,.4)}break;
      case'dizzy':g.dizzy=max(0,g.t);cr.fx.halo(g.pos.x+sin(g.h)*.45,g.pos.y+1.95,g.pos.z-cos(g.h)*.45,dt);if(g.t<=0){g.dizzy=0;g.state='warn';g.t=1.0-this.count*.12}break;
      case'shake':wing=1;turn(6);if(g.t<=0){g.state='back';g.t=1.3}break;
      case'back':wing=.5;g.h+=clamp(wrap(a+PI-g.h),-dt*6,dt*6);sp=5;if(g.t<=0){g.state='warn';g.t=1.1}break;
      case'strut':sp=1.6;g.h+=dt*.7;if(g.t<=0){g.state='warn';g.t=1.1}break;
      case'tame':{const t=this.partyOn?this.gooseSpot:p.pos,x=t.x-g.pos.x,z=t.z-g.pos.z,e=hypot(x,z);if(e>(this.partyOn?.25:2)){g.h+=clamp(wrap(atan2(x,-z)-g.h),-dt*5,dt*5);sp=min(6.5,e*1.4)}else if(this.partyOn)g.h+=clamp(wrap(PI-g.h),-dt*3,dt*3);else turn(2);break}}
    g.speed+=(sp-g.speed)*min(1,dt*7);const x=g.pos.x,z=g.pos.z;g.pos.x+=sin(g.h)*g.speed*dt;g.pos.z-=cos(g.h)*g.speed*dt;w.collide(g.pos,.35,g.pos.y);const e=hypot(g.pos.x-ARENA.x,g.pos.z-ARENA.z);if(g.state!=='tame'&&e>ARENA.r){g.pos.x+=(ARENA.x-g.pos.x)/e*(e-ARENA.r);g.pos.z+=(ARENA.z-g.pos.z)/e*(e-ARENA.r)}
    g.wall=g.speed>3&&hypot(g.pos.x-x,g.pos.z-z)/dt<g.speed*.3?(g.wall||0)+dt:0;g.pos.y=w.heightAt(g.pos.x,g.pos.z);const k=min(1,dt*9);g.neck+=(neck-g.neck)*k;g.wing+=(wing-g.wing)*k;g.peck+=(peck-g.peck)*k*.6;g.flap+=dt*(g.state==='charge'?22:11);
    if(this.hugT>0){this.hugT-=dt;const b=p.char.bones;for(const S of['L','R']){b['upperArm'+S].rotation.set(1.5,0,0);b['forearm'+S].rotation.set(.3,0,S==='L'?-.8:.8)}}}
  // ---- the ending: nobody was ever going to be eaten
  perch(f,n){const B=this.cr.birds,y=this.group.position.y+1.005;B.put(f,SHOP.x,SHOP.z+3,0,0,{calm:true,hat:true});for(let i=0;i<n;i++){const b=B.bird(f,SHOP.x-.35+i*.30,SHOP.z+.36);b.kind=[0,3,1,2][i%4];b.pos.y=y;b.h=PI+(random()-.5)*.5;b.hat=true;b.pk=false;f.birds.push(b);B.birds.push(b)}}
  party(){const{cr}=this,B=cr.birds;this.partyOn=true;this.pt=0;this.said=0;this.repaint();this.gooseSpot={x:SHOP.x-2.7,z:SHOP.z+1.9};if(!this.goose){this.goose={pos:new V3(SHOP.x-8,0,SHOP.z+8),h:PI,speed:0,state:'tame',t:0,neck:0,wing:0,flap:0,peck:0,hugs:0,scale:1.5,dizzy:0}}this.goose.state='tame';this.goose.hat=true;
    const f=B.flocks[0];f.keep=true;this.regulars=f;this.perch(f,4);for(let i=0;i<8;i++){const b=B.bird(f,SHOP.x-1.55+i*.44,SHOP.z+1.35+(i%2)*.16);b.kind=i%2?3:[0,1,2][i%3];b.h=PI+(random()-.5)*.6;b.hat=true;f.birds.push(b);B.birds.push(b);cr.fx.puffs(b.pos.x,b.pos.y+.1,b.pos.z,2,.15)}
    const Z=cr.cats.pal;cr.cats.let(Z);cr.cats.reset(Z,SHOP.x+1.5,SHOP.z+1.9);Z.h=PI+.4;Z.keep=true;cr.cats.set(Z,'pose',1,'sleep');cr.fx.banner('NOBODY GETS EATEN','the Wobbly Cleaver is a toque shop with a sausage problem')}
  scene(dt,d,p,Z){this.pt+=dt;const L=[[4.5,'Orsen — These sausages? Beets. All beets. I faint if I see a paper cut.'],[9.5,'Orsen — I knit. Winter is coming, small heads get cold, and nobody will stand still for a fitting.'],[15,'Orsen — The goose took my hat every spring because he wanted ONE OF HIS OWN.'],[20.5,'Orsen — And the cat? He says he works for you now. Be good to him.']];while(this.said<L.length&&this.pt>L[this.said][0])this.ctx.missions.say(L[this.said++][1]);
    if((this.purrT=(this.purrT||0)-dt)<=0){this.purrT=2.4;this.cr.voice('purr',Z.pos,{cat:Z})}
    if(d>14&&this.pt>12||this.pt>60){if(Z.state==='pose'){Z.keep=false;this.cr.cats.set(Z,'follow',1)}}if(d>70&&this.pt>12){this.partyOn=false;this.goose=null;const f=this.regulars;for(const b of f.birds.slice(4))this.cr.birds.remove(b)}}
  draw(dt){const g=this.geese,c=this.ctx.camera.position;g.begin(c.x,c.z);if(this.goose)g.draw(this.goose,dt,this.time);g.end()}
}
export {SHOP,ARENA};
