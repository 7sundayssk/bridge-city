import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createCarMesh,createCarLOD} from '../src/vehicles/models.js';
import {SkidFX,Vehicle} from '../src/vehicles/physics.js';
import {Traffic} from '../src/vehicles/traffic.js';
import {Grid} from '../src/core/data.js';

const ranges={
  pickup:[5.7,9,183],sedan:[6.5,10,205],hatch:[7,12,188],suv:[6,10,202],
  van:[9,15,162],taxi:[7,11,191],police:[4.8,7.4,239],bus:[22,42,112],
  muscle:[4,6.2,256],sport:[2.9,4.5,292],semi:[16,30,128],
  super:[2.4,3.4,328],gt:[3.4,4.6,298],tuner:[4,5.3,258],hotrod:[3.8,5.1,240],lifted:[5.7,7.4,176],monster:[5,6.6,142],
  bigsuv:[5.7,7.4,204],offroad:[5.9,7.6,188],dirtbike:[5.5,7.4,138],sportbike:[3,4.2,284],superbike:[1.6,3,null],
  cruiser:[5.4,7.1,186],quad:[8,12,112],sled:[4.3,6,168]
};
function context(){
  let seed=0x517c14;
  const events=new Map();
  return {rng:()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296),scene:new THREE.Scene(),
    time:0,night:.6,settings:{season:'summer'},player:{pos:new THREE.Vector3()},
    events:{emit(name,data){for(const f of events.get(name)||[])f(data)},
      on(name,f){if(!events.has(name))events.set(name,[]);events.get(name).push(f)}},
    world:{heightAt:()=>0,waterY:0,surfaceAt:()=>'road',collide:()=>null}};
}
function finite(v){
  assert.ok(Number.isFinite(v.pos.x+v.pos.z+v.pos.y+v.speed+v.vel.x+v.vel.y+v.vel.z+
    v.heading+v.steer+v.yawRate+v.wheelSpin+v.health+v.mesh.position.y+v.mesh.quaternion.w));
  for(const a of v.skid)assert.ok(a>=0&&a<=1);
}
function count(m,low){
  let tris=0,calls=0;
  m.updateMatrixWorld(true);
  m.traverse(o=>{
    assert.ok(o.matrixWorld.elements.every(Number.isFinite));
    if(!o.isMesh)return;
    const g=o.geometry;
    for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite));
    if(g.index)assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
    tris+=(g.index?.count??g.attributes.position.count)/3;
    calls+=Array.isArray(o.material)?g.groups.length:1;
    if(o.material.transparent&&o.material.side===THREE.DoubleSide&&!o.material.forceSinglePass)calls++;
  });
  assert.ok(tris<=(low?8600:82000)&&calls<=(low?3:12), // graphics 2: the full model is only drawn within about 14 m
    m.name+' budget '+tris+' / '+calls);
  return [tris,calls];
}
const drive={throttle:1,steer:0},brake={throttle:-1,steer:0};
const results=[];
for(const [kind,[lo,hi,limit]] of Object.entries(ranges)){
  const ctx=context(),mesh=createCarMesh(kind,0x993733),lod=createCarLOD(kind,0x993733);
  const [hero,draw]=count(mesh,false),[far,lodDraw]=count(lod,true);
  const d=mesh.userData;
  if(['dirtbike','sportbike','superbike','cruiser','sled'].includes(kind)){
    assert.ok(d.wheels.every(w=>w.isGroup)&&d.rider?.isObject3D&&!d.rider.visible,kind+' waits without a rider');
  }else assert.equal(d.wheels.length,4),assert.equal(d.frontWheels.length,2),
  assert.ok(d.wheels.every((w,i)=>w.isGroup&&(i%2?w.position.x>0:w.position.x<0)&&
    (i<2?w.position.z<0:w.position.z>0)));
  for(const level of [d,lod.userData]){
    level.setSiren(true,.35);level.setHeadlights(true);level.setBrake(true);level.setDamage(.45);level.setDamage(0);
  }
  const v=new Vehicle(ctx,mesh,kind);
  let time=0;
  for(let i=1;i<=2400;i++){
    v.step(.05,drive);finite(v);
    if(!time&&v.speed*3.6>=100)time=i*.05;
  }
  const top=v.speed*3.6;
  assert.ok(time>=lo&&time<=hi,kind+' acceleration '+time);
  if(limit===null)assert.ok(top>335&&top<520,kind+' top speed '+top);else assert.ok(Math.abs(top-limit)<1.6,kind+' top speed '+top);
  const b=new Vehicle(ctx,lod,kind);
  b.speed=50/3.6;b.vel.z=-b.speed;
  for(let i=0;i<480&&b.speed>0;i++)b.step(1/120,brake);
  const distance=-b.pos.z;
  assert.ok(b.speed<=0&&distance>=(kind==='superbike'?6:10)&&distance<=14,kind+' braking '+distance);
  const test=new Vehicle(ctx,mesh,kind),input={};
  let peak=0;
  for(let i=0;i<3600;i++){
    const t=i/60%12;
    input.throttle=t<5?1:t<7?.37:t<10?-1:.66;
    input.steer=t<3?0:t<5.7?.9:t<7?-.64:t<9?.26:0;
    input.handbrake=t>=5.15&&t<5.69;
    test.step(1/60,input);finite(test);peak=Math.max(peak,test.skid[2]);
  }
  assert.ok(peak>.7,kind+' no rear slip');
  results.push({kind,hero,draw,far,lodDraw,'0–100 s':+time.toFixed(2),'50–0 m':+distance.toFixed(2),'km/h':+top.toFixed(1)});
}
console.table(results);

const make=(ctx,type='pickup',x=0,z=0,h=0)=>new Vehicle(ctx,createCarMesh(type),type,x,z,h);
{
  const ctx=context(),v=make(ctx),fx=new SkidFX(ctx);
  let impacts=0,sparks=0,front=-Infinity;const put=fx.sparks.put;fx.sparks.put=function(...a){sparks++;return put.apply(this,a)};
  ctx.events.on('crash',()=>impacts++);
  ctx.world.collide=(p,r)=>{
    if(p.z-r>=-24||p.z<-24)return null;
    const depth=-24-p.z+r;p.z+=depth;
    return {kind:'building',nx:0,nz:1,depth};
  };
  v.vel.z=-50;v.speed=50;
  for(let i=0;i<40;i++){
    v.step(.05,{});finite(v);front=Math.max(front,-v.pos.z+v.spec.length/2);
    fx.update(.05,v);
  }
  assert.ok(impacts&&v.health<100&&front<=24.0001&&sparks>0);
  console.log('180 km/h wall, front travel',front.toFixed(3),'m, impacts',impacts);
}
{
  const ctx=context(),a=make(ctx,'sport',.8,7),b=make(ctx,'van');
  ctx.traffic={bodies:[b]};a.vel.z=-16;
  for(let i=0;i<14;i++)a.step(1/60,{});
  assert.ok(b.vel.z<0&&Math.abs(b.yawRate)>.05&&a.health<100&&b.health<100);
  const fx=new SkidFX(ctx);ctx.traffic=null;
  let puffs=0;const puff=fx.smoke.put;fx.smoke.put=function(...q){puffs++;return puff.apply(this,q)};
  a.pos.set(0,0,0);a.vel.set(0,0,-18);a.heading=0;
  for(let i=0;i<80;i++){a.step(1/60,{steer:.8,handbrake:true});fx.update(1/60,a)}
  assert.ok(fx.next>0&&puffs>0&&fx.marks.geometry.attributes.position.array.every(Number.isFinite));
}
{
  const ctx=context();
  ctx.world.heightAt=(x,z)=>Math.min(0,(-z-10)*.24)+.047*x;
  const v=make(ctx);v.vel.z=-27;
  let air=0,compression=0;
  for(let i=0;i<400;i++){
    v.step(1/120,{});if(!v.grounded)air++;
    compression=Math.max(compression,v.compression);finite(v);
  }
  assert.ok(air>30&&compression>.015&&v.grounded&&v.mesh.rotation.z>.02);
  console.log('crest airtime',(air/120).toFixed(2),'s, landing compression',compression.toFixed(3),'m');
  for(const [surface,season,grip] of [['grass','summer',.65],['road','winter',.55],['water','summer',0]]){
    ctx.settings.season=season;ctx.world.surfaceAt=()=>surface;
    v.step(.025,drive);assert.equal(v.grip,grip);
  }
  ctx.world.waterY=10;for(let i=0;i<100;i++)v.step(.025,{});
  assert.ok(v.sinking&&!v.engineOn);
}
{
  const ctx=context(),a=make(ctx),b=make(ctx);
  const input={throttle:.82,steer:.33};
  for(let i=0;i<12*20;i++)a.step(.05,input);
  for(let i=0;i<12*120;i++)b.step(1/120,input);
  assert.ok(a.pos.distanceTo(b.pos)<1e-7&&Math.abs(a.heading-b.heading)<1e-8);
}

{
  // Isolate the steering rack from the moving chassis at the three design speeds.
  for(const [kmh,angle] of [[15,34],[50,14],[100,6]]){
    const v=make(context());
    const advance=steer=>{
      v.vel.set(Math.sin(v.heading)*kmh/3.6,0,-Math.cos(v.heading)*kmh/3.6);
      v.step(1/120,{steer});
    };
    for(let i=0;i<21;i++)advance(1);
    assert.ok(v.steer*180/Math.PI<angle);
    advance(1);assert.ok(Math.abs(v.steer*180/Math.PI-angle)<1e-5);
    for(let i=0;i<16;i++)advance(0);
    assert.ok(v.steer>0);advance(0);assert.equal(v.steer,0);
  }
}
function grid(ctx){
  const nodes=[],edges=[],size=11,streets=[],rseg=[],rgrid=new Grid(32),none=new Grid(32);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const id=nodes.length;
    nodes.push({id,x:(i-5)*80,z:(j-5)*80,y:0,out:[],inc:[],signal:id%3===0,stop:id%3===1});
  }
  function street(a,b,major){
    const id=edges.length,half=major?6.8:5.65,pts=[[a.x,a.z],[b.x,b.z]],st={id,pts,half,cls:3,len:80,tA:9,tB:9,name:'Grid '+id,oneway:false,tw:0};
    streets.push(st);rgrid.add(rseg.length,Math.min(a.x,b.x)-half,Math.max(a.x,b.x)+half,Math.min(a.z,b.z)-half,Math.max(a.z,b.z)+half);
    rseg.push({kind:'road',ref:st,half,ax:a.x,az:a.z,bx:b.x,bz:b.z});
    for(const [from,to,rev] of [[a,b,id+1],[b,a,id]]){
      const e={id:edges.length,street:id,a:from.id,b:to.id,pts:[[from.x,from.z],[to.x,to.z]],len:80,
        cls:major?'primary':'residential',name:'Grid '+id,lanes:1,half:major?6.8:5.65,speed:major?15:11.1,rev,bridge:false};
      from.out.push(e.id);to.inc.push(e.id);edges.push(e);
    }
  }
  for(const n of nodes){
    if(n.id%size!==size-1)street(n,nodes[n.id+1],n.z%160===0);
    if(n.id<nodes.length-size)street(n,nodes[n.id+size],n.x%160===0);
  }
  Object.assign(ctx.world,{streets,rseg,rgrid,bgrid:none,d:{svc:[],bld:[]},terrain:()=>0,placeName:()=>'City Park',
    segDist(q,x,z){const u=q.bx-q.ax,v=q.bz-q.az,t=THREE.MathUtils.clamp(((x-q.ax)*u+(z-q.az)*v)/(u*u+v*v),0,1);return Math.hypot(x-q.ax-u*t,z-q.az-v*t)}});
  ctx.world.graph={nodes,edges};
  ctx.world.signalState=(id,h)=>{
    const phase=(ctx.time+id*1.7+(Math.abs(Math.cos(h))>.7?0:15))%30;
    return phase<12?'green':phase<14?'amber':'red';
  };
}
// Independent distance to the finite grid lane, including each connector's
// approach and departure. No comparison to the simulated Bezier itself.
function laneError(v,l){
  const [[x,z],[u,w]]=l.edge.pts,dx=(u-x)/80,dz=(w-z)/80;
  const t=THREE.MathUtils.clamp((v.pos.x-x)*dx+(v.pos.z-z)*dz,0,80);
  const right=v.parked?l.edge.half-1.17:l.offset??1.71; // curb cars sit 1.12-1.22 m in from the curb
  return Math.hypot(v.pos.x-x+dz*right-dx*t,v.pos.z-z-dx*right-dz*t);
}
// Independent rectangle projections, with no collision margins.
function overlaps(a,b){
  const dx=b.pos.x-a.pos.x,dz=b.pos.z-a.pos.z;
  if(Math.abs(dx)>13||Math.abs(dz)>13)return false;
  const ah=a.heading,bh=b.heading;
  for(let i=0;i<4;i++){
    const h=(i<2?ah:bh)+(i%2)*Math.PI/2;
    const d=Math.abs(dx*Math.sin(h)-dz*Math.cos(h));
    const ra=a.spec.length*Math.abs(Math.cos(h-ah))+a.spec.width*Math.abs(Math.sin(h-ah));
    const rb=b.spec.length*Math.abs(Math.cos(h-bh))+b.spec.width*Math.abs(Math.sin(h-bh));
    if(d*2>=ra+rb-1e-6)return false;
  }
  return true;
}
{
  const ctx=context();grid(ctx);
  const t=ctx.traffic=new Traffic(ctx);
  assert.equal(t.cars.length,11);
  for(const v of t.cars)assert.ok(v.pos.length()>=120&&v.pos.length()<=260);
  let curb=0,sum=0,n=0,error=0,turns=0,overlap=0,stops=0,minimum=Infinity,block=0;
  for(let i=0;i<6000;i++){
    ctx.time+=.05;t.update(.05);
    const all=t.bodies;
    for(let j=0;j<all.length;j++){
      const v=all[j];finite(v);
      if(v.ai){
        sum+=v.speed;block+=v.speed;n++;
        if(v.stopTime>.7)stops++;
        if(v.turn?.bend>.8&&v.t>v.turn.entry)turns++;
        if(v.kind==='bus')assert.ok(v.lane.major);
      }
      let dist=v.lane?laneError(v,v.lane):0;if(v.parked){assert.ok(dist<.35,'parked car off the curb '+dist);curb=Math.max(curb,t.parked.length)}
      if(v.turn)dist=Math.min(dist,laneError(v,v.turn.next));
      error=Math.max(error,dist);
      for(let k=0;k<j;k++)if(overlaps(v,all[k]))overlap++;
    }
    if(i%600===599){minimum=Math.min(minimum,block/(600*11));block=0}
  }
  console.log('300 s traffic',t.cars.length,'moving',t.parked.length,'parked, mean',(sum/n).toFixed(3),
    'm/s, slowest 30 s',minimum.toFixed(3),'m/s, max lane error',error.toFixed(3),'m, overlaps',overlap,'turn samples',turns,'stop samples',stops);
  assert.ok(sum/n>2&&minimum>2&&turns>0&&stops>0&&error<=3&&overlap===0);
  assert.equal(t.cars.length,11);assert.ok(curb>=1,'cars at the curb '+curb);
  const car=t.cars[0],park=t.parked[0];let ejected=0;
  ctx.events.on('ejectDriver',()=>ejected++);
  assert.equal(t.nearestEnterable(car.pos,.01),car);
  assert.equal(t.take(car),car);assert.equal(ejected,1);assert.ok(!car.mesh.userData.low&&!t.bodies.includes(car));
  assert.equal(t.take(park),park);assert.equal(ejected,1);
  ctx.events.emit('exitVehicle',{vehicle:car});
  assert.ok(t.dynamic.includes(car)&&t.nearestEnterable(car.pos,.01)===car);
  assert.equal(t.take(car),car);assert.equal(ejected,1);
  ctx.events.emit('shot',t.cars[0].pos);assert.ok(t.cars[0].flee>0);
  const victim=t.cars[0];
  car.heading=victim.heading;
  const d=(car.spec.length+victim.spec.length)/2+.02;
  car.pos.copy(victim.pos);car.pos.x-=Math.sin(car.heading)*d;car.pos.z+=Math.cos(car.heading)*d;
  car.vel.set(Math.sin(car.heading)*20,0,-Math.cos(car.heading)*20);
  car.step(1/120,drive);
  assert.ok(!victim.ai&&t.dynamic.includes(victim)&&victim instanceof Vehicle);
}
{
  const ctx=context();grid(ctx);const t=ctx.traffic=new Traffic(ctx);
  const v=t.cars.find(v=>v.t<31&&v.kind!=='bus');
  const a=v.pos.clone(),s=Math.sin(v.heading),c=Math.cos(v.heading);
  const ped={pos:new THREE.Vector3(a.x+18*s,0,a.z-18*c)};
  let horns=0;
  ctx.events.on('horn',e=>{if(e.vehicle===v)horns++});
  ctx.peds={list:[ped]};
  ctx.player.pos.copy(a);ctx.player.pos.x+=8*c;ctx.player.pos.z+=8*s;
  for(let i=0;i<200;i++)t.update(.05);
  assert.ok(!v.mesh.userData.low&&v.speed<.4&&v.pos.distanceTo(ped.pos)>v.spec.length*.5&&horns);
  ctx.peds.list.length=0;
  ctx.player.pos.set(0,0,0);
  for(let i=0;i<50;i++)t.update(.05);
  assert.ok(v.mesh.userData.low&&v.speed>1);
  ctx.player.pos.set(-320,0,320);
  for(let i=0;i<25;i++)t.update(.05);
  assert.ok(t.bodies.every(v=>v.pos.distanceTo(ctx.player.pos)<=321));
}
{
  // The Cars setting: a quarter of the first release unless someone asks for more or fewer, and it takes effect while playing.
  for(const [cars,moving] of [[undefined,11],['few',5],['more',22],['rush',45]]){
    const ctx=context();grid(ctx);ctx.settings.cars=cars;const t=ctx.traffic=new Traffic(ctx);
    assert.ok(Math.abs(t.cars.length-moving)<=1,cars+' cars '+t.cars.length);
    ctx.settings.cars='few';ctx.events.emit('settings',{key:'cars',value:'few'});for(let i=0;i<400;i++){ctx.time+=.05;t.update(.05)}
    assert.ok(t.cars.length<=12,'fewer cars after the change '+t.cars.length);
    ctx.settings.cars='rush';ctx.events.emit('settings',{key:'cars',value:'rush'});for(let i=0;i<900;i++){ctx.time+=.05;t.update(.05)}
    assert.ok(t.cars.length>=40,'rush hour fills up '+t.cars.length);
  }
}
console.log('Vehicle smoke checks passed.');
