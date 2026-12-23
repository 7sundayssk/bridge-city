import * as THREE from 'three';
import {createCarMesh,createCarLOD} from './models.js';
import {Vehicle,boxContact} from './physics.js';
import {Grid} from '../core/data.js';
import {CurbCars} from './curb.js';
import {carPush,level,walker,BODY,Solid} from './solid.js';

const {abs,hypot,sin,cos,atan2,min,max}=Math;
const {clamp,lerp}=THREE.MathUtils;
const colors=[0xe0e3de,0xc3cad1,0x5e676c,0x22252a,0x273855,0x7c2028,0xb03727,0x376054,0x356891,0xb6a28c,0xececeb,0x333941];
const types=['pickup','sedan','suv','hatch','van','sedan','taxi','suv','pickup','sedan','pickup','suv','muscle','sport','super','super','gt','gt','tuner','tuner','hotrod',
  'lifted','lifted','lifted','bigsuv','bigsuv','bigsuv','offroad','offroad','sportbike','sportbike','cruiser','cruiser','dirtbike','quad'];
const winterTypes=types.map(t=>t==='sportbike'||t==='cruiser'||t==='dirtbike'?'sled':t);
// Settings > Cars. 'rush' is how busy the first release was; the default is a quarter of it (Beckett: fewer cars).
export const CARS={few:.12,normal:.25,more:.5,rush:1};
const major=e=>typeof e.cls==='number'?e.cls>=4:/^(primary|secondary|tertiary|trunk|arterial|major|motorway)/.test(e.cls);
const sq=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
const busiest=45;
const curveSteps=16;
const lacksStorage=(l,v)=>l.len<Math.max(13.5,v.spec.length+10);
const blank=()=>({x:0,z:0,heading:0});
const normalInput={throttle:0,steer:0,handbrake:false};

// Construct the directed lane once. Bisecting adjacent segment normals
// prevents lateral jumps at the vertices of a curved OSM way.
function lane(edge,node){
  const pts=edge.pts,n=pts.length,points=[];
  const offset=edge.rev===-1?(edge.lanes%2===0?min(1.62,edge.half/edge.lanes):0):
    min(1.71,max(1.25,min(edge.half*.46,edge.half-3.35)));
  let len=0,ox=0,oz=0;
  for(let i=0;i<n;i++){
    const [x,z]=pts[i],a=pts[max(0,i-1)],b=pts[min(n-1,i+1)];
    if(i)len+=hypot(x-ox,z-oz);
    const u=hypot(x-a[0],z-a[1])||1,v=hypot(b[0]-x,b[1]-z)||1;
    const dx=(x-a[0])/u+(b[0]-x)/v,dz=(z-a[1])/u+(b[1]-z)/v;
    const h=atan2(dx,-dz);
    points.push({x,z,t:len,rx:cos(h),rz:sin(h)});
    ox=x;oz=z;
  }
  return {edge,node,points,len,offset,exits:[],turns:new Map(),major:major(edge)};
}
function pointAt(l,t,out,offset=l.offset){
  const p=l.points;
  let i=1;
  while(i<p.length-1&&p[i].t<t)i++;
  const a=p[i-1],b=p[i],k=clamp((t-a.t)/(b.t-a.t||1),0,1);
  const rx=lerp(a.rx,b.rx,k),rz=lerp(a.rz,b.rz,k);
  out.x=lerp(a.x,b.x,k)+rx*offset;out.z=lerp(a.z,b.z,k)+rz*offset;
  out.heading=atan2(rz,rx);
  return out;
}
function bezier(q,t,out){
  const a=1-t,b=a*a,c=t*t;
  out.x=b*a*q.x0+3*b*t*q.x1+3*a*c*q.x2+c*t*q.x3;
  out.z=b*a*q.z0+3*b*t*q.z1+3*a*c*q.z2+c*t*q.z3;
  out.heading=atan2(b*(q.x1-q.x0)+2*a*t*(q.x2-q.x1)+c*(q.x3-q.x2),
    -b*(q.z1-q.z0)-2*a*t*(q.z2-q.z1)-c*(q.z3-q.z2));
  return out;
}
function connector(l,next){
  if(l.turns.has(next))return l.turns.get(next);
  const trim=min(6.1,max(4.8,l.node.r||l.edge.half));
  const entry=l.len-min(trim,l.len*.43),exit=min(trim,next.len*.43);
  const a=pointAt(l,entry,blank()),b=pointAt(next,exit,blank());
  const bend=Math.acos(clamp(cos(a.heading-b.heading),-1,1));
  const h=bend>2.65?min(trim*1.18,7.2):Math.sqrt(sq(a,b))*(.333+bend*.045);
  const q={entry,exit,next,bend,x0:a.x,z0:a.z,x3:b.x,z3:b.z,
    x1:a.x+sin(a.heading)*h,z1:a.z-cos(a.heading)*h,
    x2:b.x-sin(b.heading)*h,z2:b.z+cos(b.heading)*h,
    incoming:a.heading,dist:new Float64Array(curveSteps+1),length:0};
  let x=a.x,z=a.z;
  for(let i=1;i<=curveSteps;i++){
    bezier(q,i/curveSteps,a);q.length+=hypot(a.x-x,a.z-z);q.dist[i]=q.length;
    x=a.x;z=a.z;
  }
  l.turns.set(next,q);return q;
}
function along(v,t,out){
  const q=v.turn;
  if(!q||t<q.entry)return pointAt(v.lane,t,out);
  const d=t-q.entry;
  if(d>=q.length)return pointAt(q.next,q.exit+d-q.length,out);
  let i=1;
  while(i<curveSteps&&q.dist[i]<d)i++;
  return bezier(q,(i-1+(d-q.dist[i-1])/(q.dist[i]-q.dist[i-1]||1))/curveSteps,out);
}

export class Traffic {
  constructor(ctx){
    this.ctx=ctx;this.rng=ctx.rng||Math.random;this.bodies=[];this.cars=[];this.parked=[];
    this.dynamic=[];this.lanes=new Map();this.nodes=new Map();this.slots=[];this.local=[];
    this.origin={x:Infinity,z:Infinity};this.forward=new THREE.Vector3();this.probe=new THREE.Vector3();
    this._target=blank();this._trial={pos:new THREE.Vector3(),heading:0,spec:null};
    this._cool=0;this._serial=0;this._pool=new Map();
    const graph=ctx.world.graph;
    for(const n of graph.nodes)this.nodes.set(n.id,{...n,owner:null});
    for(const e of graph.edges){
      if(e.pts.length<2||e.len<.25||!this.nodes.has(e.b))continue;
      const l=lane(e,this.nodes.get(e.b));
      if(l.len>.25)this.lanes.set(e.id,l);
    }
    for(const l of this.lanes.values()){
      for(const id of l.node.out){
        const next=this.lanes.get(id);
        if(next&&id!==l.edge.rev)l.exits.push(next);
      }
      if(!l.exits.length&&this.lanes.has(l.edge.rev))l.exits.push(this.lanes.get(l.edge.rev));
      const count=Math.floor((l.len-14)/7.5);
      for(let i=0;i<count;i++){
        const t=7+(i+.5)*(l.len-14)/count;
        const a=pointAt(l,t,blank());a.lane=l;a.t=t;
        this.slots.push(a);
      }
    }
    this.slotGrid=new Grid(96);this.slots.forEach((s,i)=>this.slotGrid.add(i,s.x,s.x,s.z,s.z));
    const scare=e=>{
      const p=e?.pos||e?.vehicle?.pos||e;
      if(!p)return;
      for(const v of this.cars)if(sq(v.pos,p)<32*32){
        v.flee=4+this.rng()*3;v.dodge=this.rng()<.5?-1:1;
      }
    };
    // Player owns integration while driving. Restore the physical car to
    // queries on exit, including the separately stepped home pickup.
    ctx.events?.on('exitVehicle',({vehicle:v})=>{
      if(!v||this.bodies.includes(v))return;
      v.occupied=false;v.engineOn=false;v.flee=0;
      this.bodies.push(v);
      if(v!==ctx.truck)this.dynamic.push(v);
    });
    ctx.events?.on('shot',scare);ctx.events?.on('gunshot',scare);
    ctx.events?.on('crash',e=>{if(e.force>4)scare(e)});
    ctx.events?.on('settings',e=>{if(e?.key==='cars'){this._thin(0);this.curb.dirty=true;this._cool=0}});
    this.curb=new CurbCars(this);this.solid=new Solid(ctx,this);this._spot=blank();
    const p=ctx.player?.vehicle?.pos||ctx.player?.pos;
    if(p){this._populate(p);this.curb.update(p,1)}
  }
  get density(){return CARS[this.ctx.settings?.cars]??CARS.normal}
  get target(){return Math.floor(busiest*this.density)}
  // Fewer cars asked for: the farthest leave first.
  _thin(near){
    const p=this.ctx.player?.vehicle?.pos||this.ctx.player?.pos;if(!p)return;
    while(this.cars.length>this.target){
      let k=-1,d=near*near;for(let i=0;i<this.cars.length;i++){const q=sq(this.cars[i].pos,p);if(q>=d&&this.cars[i]!==this.ctx.player.transition){d=q;k=i}}
      if(k<0)return;this._remove(this.cars[k],this.cars,k);
    }
  }
  _choose(v){
    const l=v.lane;
    let best=-1,pick=null;
    for(const next of l.exits){
      const q=connector(l,next);
      if(v.kind==='bus'&&!next.major)continue;
      // Weighted exponential race, so turns remain possible on through streets.
      const w=(q.bend<.51?3.6:1)*(next.edge.name===l.edge.name?1.28:1);
      const score=this.rng()**(1/w);
      if(score>best){best=score;pick=q}
    }
    v.turn=pick;v.stopTime=0;v.permission=false;
  }
  _mesh(type,color,low){
    const key=type+'-'+color+'-'+low,pool=this._pool.get(key);
    return pool?.pop()||(low?createCarLOD(type,color):createCarMesh(type,color));
  }
  _poolMesh(v){
    const m=v.mesh,key=v.kind+'-'+v.color+'-'+m.userData.low;
    m.removeFromParent();
    if(!this._pool.has(key))this._pool.set(key,[]);
    const pool=this._pool.get(key);
    if(pool.length<2)pool.push(m);else m.userData.dispose?.();
  }
  _lod(v,low){
    if(v.mesh.userData.low===low)return;
    this._poolMesh(v);v.mesh=this._mesh(v.kind,v.color,low);
    v.mesh.userData.setDamage(1-v.health/100);
    this.ctx.scene.add(v.mesh);v._prev.copy(v.pos);v._angle=v.heading;
    v.render();
  }
  _populate(p){
    if(sq(p,this.origin)>24**2){
      this.origin.x=p.x;this.origin.z=p.z;this.local.length=0;
      for(const i of this.slotGrid.box(p.x-292,p.x+292,p.z-292,p.z+292).sort((m,n)=>m-n)){
        const slot=this.slots[i],d=sq(slot,p);if(d>88**2&&d<292**2)this.local.push(slot);
      }
    }
    if(!this.local.length)return;
    const camera=this.ctx.camera;
    camera?.getWorldDirection?.(this.forward);
    let hasBus=this.cars.some(v=>v.kind==='bus');
    {
      const list=this.cars,target=this.target,mix=this.ctx.settings?.season==='winter'?winterTypes:types;
      const tries=min(3200,80+(target-list.length)*32);
      for(let k=0;k<tries&&list.length<target;k++){
        const slot=this.local[Math.floor(this.rng()*this.local.length)],l=slot.lane,e=l.edge;
        if(!l.exits.length)continue;
        const bus=!hasBus&&l.major&&l.len>42&&l.exits.some(n=>n.major)&&slot.t>15&&l.len-slot.t>15;
        const a=pointAt(l,slot.t,this._target,l.offset);
        const dist=sq(a,p);
        if(dist<120**2||dist>260**2)continue;
        if(k<tries*.63&&camera&&(a.x-p.x)*this.forward.x+(a.z-p.z)*this.forward.z>.51*Math.sqrt(dist))continue;
        let valid=true;
        for(const b of this.bodies){
          const near=bus||b.kind==='bus'?13:8.2;
          if(!b.parked&&sq(a,b.pos)<near*near){valid=false;break}
        }
        if(!valid)continue;
        const kind=bus?'bus':l.major&&this.rng()<.023?'semi':mix[Math.floor(this.rng()*mix.length)];
        const color=colors[Math.floor(this.rng()*colors.length)],w=this.ctx.world;
        const y=w.heightAt(a.x,a.z,e.bridge?Infinity:undefined);
        if(w.surfaceAt(a.x,a.z,y)==='water')continue;
        const mesh=this._mesh(kind,color,true);
        const v=new Vehicle(this.ctx,mesh,kind,a.x,a.z,a.heading);
        v.color=color;v.pos.y=y;v.parked=false;v.ai=v.driver=v.engineOn=true;
        v.lane=l;v.edge=e;v.t=slot.t;v.turn=null;v.serial=++this._serial;
        v.blocked=v.flee=v.dodge=v.offset=v.hornTime=v.clearance=0;
        v.factor=.82+this.rng()*.18;
        this._choose(v);
        if(this._overlaps(v,.42)){this._poolMesh(v);continue}
        v.speed=min((e.speed||12)*.76,Math.sqrt(max(0,l.len-v.t-10)*4));
        v.vel.set(sin(a.heading)*v.speed,0,-cos(a.heading)*v.speed);
        v.mesh.userData.setDamage(0);v.mesh.userData.setBrake(false);
        this._pose(v);list.push(v);this.bodies.push(v);this.ctx.scene.add(v.mesh);
        if(bus)hasBus=true;
      }
    }
  }
  _overlaps(v,margin,except=v){
    const list=this.bodies;
    for(let i=0;i<list.length;i++){
      const b=list[i];
      if(b===except||abs(v.pos.x-b.pos.x)>14||abs(v.pos.z-b.pos.z)>14||abs(v.pos.y-b.pos.y)>2.7)continue;
      if(boxContact(v,b,undefined,margin))return true;
    }
    return false;
  }
  _release(v,advance=false){
    if(v.reserved?.owner===v&&!advance)v.reserved.owner=null;
    v.reserved=null;
    if(v.lane?.node.owner===v)v.lane.node.owner=null;
    v.permission=false;
  }
  _remove(v,list,i){
    this._release(v);list.splice(i,1);
    const index=this.bodies.indexOf(v);if(index>=0)this.bodies.splice(index,1);
    this._poolMesh(v);
  }
  _pose(v){
    const m=v.mesh,d=m.userData;
    m.position.copy(v.pos);
    if(d.rider)d.rider.visible=!!v.driver;
    if(!d.low){
      if(v.spec.ride&&v.ai)v._roll+=(-clamp(atan2(v.speed*v.speed*Math.tan(v.steer||0)/v.spec.wheelbase,9.81),-.6,.6)*(v.kind==='quad'||v.kind==='sled'?.1:1)-v._roll)*.12;
      v._ground();v._slope=v._roadPitch;v._bank=v._roadRoll;
      v.pos.y=v._floor;v.render(1);
    }else m.rotation.set(0,-v.heading,0);
    d.setBrake(v._braking);d.setHeadlights(v.engineOn&&this.ctx.night>.35);
  }
  _permit(v,dt,distance){
    if(v.permission)return true;
    const n=v.lane.node;
    if(!v.turn)return false;
    // Short connectors between split carriageways can be shorter than a
    // truck. Reserve the downstream crossing before entering such a link.
    const through=lacksStorage(v.lane,v)&&n.owner===v;
    if(n.signal&&!through){
      const phase=this.ctx.world.signalState(n.id,v.turn.incoming);
      if(phase==='red'||(phase==='amber'&&distance>v.speed*.45))return false;
    }else if(n.stop&&!through&&v.stopTime<.78){
      if(distance<2.1&&v.speed<.25)v.stopTime+=dt;
      return false;
    }
    if(n.owner&&n.owner!==v)return false;
    if(distance>max(2.8,v.speed*1.13))return true;
    // Avoid entering a blocked exit. At uncontrolled junctions a vehicle
    // arriving on the minor street yields to approaching through traffic.
    for(let i=0;i<this.cars.length;i++){
      const b=this.cars[i];
      if(b===v)continue;
      if(b.lane===v.turn.next&&b.t<v.turn.exit+(v.spec.length+b.spec.length)*.5+1.6)return false;
      if(!n.signal&&!n.stop&&!v.lane.major&&b.lane.major&&b.lane.node===n&&
          b.speed>1&&b.lane.len-b.t<b.speed*2.1)return false;
    }
    const next=v.turn.next;
    if(lacksStorage(next,v)){
      const owner=next.node.owner;
      if(owner&&owner!==v)return false;
      next.node.owner=v;
      v.reserved=next.node;
    }
    n.owner=v;v.permission=true;return true;
  }
  _hazard(v,p,radius,s,c){
    if(!p||abs(p.y-v.pos.y)>2.6)return;
    const dx=p.x-v.pos.x,dz=p.z-v.pos.z,d=dx*s-dz*c;
    if(d<=0||d>37||abs(dx*c+dz*s)>v.spec.width*.5+radius+.27)return;
    const gap=d-radius-v.spec.length*.5;
    if(gap<v.gap){v.gap=gap;v.leader=0}
  }
  // Room before the front, side or tail of this car would touch a spot, following the line it will really drive, bends included.
  _reach(v,x,z,look){
    const a=this._spot,hw=v.spec.width*.5,hl=v.spec.length*.5;
    for(let d=0;d<=look;d+=.9){
      along(v,v.t+d,a);
      const c=cos(a.heading),s=sin(a.heading),dx=x-a.x-c*v.offset,dz=z-a.z-s*v.offset,f=dx*s-dz*c,side=abs(dx*c+dz*s);
      if(f>hl-.3?side<hw+BODY+.35&&f<hl+BODY+.1:side<hw+BODY+.04&&f>-hl-BODY){
        if(!d&&f<hl)return Infinity; // already alongside: the guard on the step itself decides
        return max(0,d-.9);
      }
    }
    return Infinity;
  }
  _person(v,m){
    const p=m.pos,q=v.pos,dx=p.x-q.x,dz=p.z-q.z;
    if(dx*dx+dz*dz>46*46||!(p.y<q.y+3&&p.y>q.y-2.6))return;
    const look=min(37,8+v.speed*1.2+v.speed*v.speed/7);
    let gap=this._reach(v,p.x,p.z,look);
    const w=hypot(m.vel.x,m.vel.z);
    if(w>.5)for(const t of [.6,1.2])gap=min(gap,this._reach(v,p.x+m.vel.x*t,p.z+m.vel.z*t,look)); // about to step out
    if(gap<v.gap){v.gap=gap;v.leader=0;v.person=true}
  }
  _drive(v,dt){
    const l=v.lane,q=v.turn,p=v.pos,s=sin(v.heading),c=cos(v.heading);
    const head=v.spec.length*.5,stop=(q?q.entry:l.len)-v.t-head;
    const allow=this._permit(v,dt,stop);
    let desired=(l.edge.speed||12)*v.factor*(v.flee>0?1.38:1);
    if(q&&q.bend>.33)desired=min(desired,Math.sqrt(max(stop,0)*4.5+(q.bend>2.57?3.1:5.85)**2));
    v.gap=allow?Infinity:stop;v.leader=0;
    v.clearance=max(0,v.clearance-dt);
    for(let i=0;i<this.bodies.length;i++){
      const b=this.bodies[i];
      if(v===b||abs(p.x-b.pos.x)>47||abs(p.z-b.pos.z)>47||abs(p.y-b.pos.y)>2.6)continue;
      const dx=b.pos.x-p.x,dz=b.pos.z-p.z;
      // On narrow curves, give the oncoming body room before the corners
      // of the two oriented footprints can meet.
      if(b.ai&&l.edge.rev===b.edge.id&&dx*dx+dz*dz<17*17&&q&&v.t<q.entry-2)
        v.clearance=1.3;
      const d=b.ai&&b.lane===l?b.t-v.t:dx*s-dz*c;
      if(d<=0||d>47)continue;
      if(!(b.ai&&b.lane===l)){
        // Kerbside vehicles on the exit often lie in the tangent of a
        // sweeping turn. Compare their lane offset, not that tangent.
        if(b.parked&&(b.lane===l||b.lane===q?.next))continue;
        if(b.ai&&b.lane.node===l.node&&v.permission&&!b.permission)continue;
        if(abs(dx*c+dz*s)>(v.spec.width+b.spec.width)*.5+.17)continue;
        if(b.ai&&cos(b.heading-v.heading)<-.45)continue;
      }
      const gap=d-head-b.spec.length*.5;
      if(gap<v.gap){v.gap=gap;v.leader=max(0,b.vel.x*s-b.vel.z*c)}
    }
    const player=this.ctx.player;
    const foot=walker(this.ctx);v.person=false;
    if(foot)this._person(v,foot);
    else this._hazard(v,player?.vehicle?.pos||player?.pos,player?.vehicle?player.vehicle.spec.width*.56:.42,s,c);
    const peds=this.ctx.peds,list=Array.isArray(peds)?peds:peds?.list||peds?.people||peds?.peds;
    for(let i=0;i<list?.length;i++)this._hazard(v,list[i].pos,.37,s,c);
    // Intelligent Driver Model with a hard stop-line guard for long frames.
    const a=v.kind==='bus'?1.49:v.flee>0?4.5:2.26;
    const gap=max(.01,v.gap),u=v.speed;
    const safe=1.22+max(0,u*(v.flee>0?.73:1.21)+u*(u-v.leader)/(2*Math.sqrt(a*3.12)));
    const acc=clamp(a*(1-(u/max(.1,desired))**4-(safe/gap)**2),v.person?-11:-8.6,a);
    let speed=max(0,u+acc*dt);
    if(!allow)speed=min(speed,max(0,stop-.1)/dt);
    if(speed<.065&&gap<1.28)speed=0;
    const travel=speed*dt,t=v.t+travel;
    const at=along(v,t,this._target);
    v.flee=max(0,v.flee-dt);
    const room=clamp(l.edge.half-l.offset-v.spec.width*.5-2.3,0,.47);
    const side=v.flee>0?sin(min(1,v.flee)*Math.PI*.5)*v.dodge*.69:min(1,v.clearance)*room;
    const offset=v.offset+clamp(side-v.offset,-dt*1.56,dt*1.56);
    const trial=this._trial;
    trial.pos.set(at.x+offset*cos(at.heading),p.y,at.z+offset*sin(at.heading));
    trial.heading=at.heading;trial.spec=v.spec;
    let blocked=this._overlaps(trial,.055,v);
    // Last guard: hold rather than move any part of the body further into the person.
    if(!blocked&&foot&&level(foot.pos.y,v)){
      const f=foot.pos,d=carPush(f.x,f.z,BODY,trial.pos.x,trial.pos.z,trial.heading,v.spec);
      if(d>1e-4&&d>carPush(f.x,f.z,BODY,p.x,p.z,v.heading,v.spec))blocked=true;
    }
    if(blocked)speed=0;
    else{
      const dh=at.heading-v.heading;
      v.steer=clamp(atan2(sin(dh),cos(dh))*v.spec.wheelbase/max(.15,travel),-.54,.54);
      v.offset=offset;v.t=t;p.copy(trial.pos);v.heading=at.heading;
      if(q&&t>=q.entry+q.length){
        this._release(v,true);
        v.t=q.exit+t-q.entry-q.length;v.lane=q.next;v.edge=q.next.edge;
        this._choose(v);
      }
      p.y=this.ctx.world.heightAt(p.x,p.z,v.edge.bridge?Infinity:p.y);
    }
    v.speed=speed;v.vel.set(sin(v.heading)*speed,0,-cos(v.heading)*speed);
    v.wheelSpin-=speed*dt/v.spec.wheelRadius;v._braking=acc<-.72||speed<.28;
    v.blocked=speed<.25?v.blocked+dt:0;v.hornTime-=dt;
    if(v.blocked>3.7&&v.hornTime<=0&&(allow||v.gap<stop-.5)){
      this.ctx.events?.emit('horn',{x:p.x,z:p.z,vehicle:v});v.hornTime=8+this.rng()*5;
    }
    this._pose(v);
  }
  activate(v,by,force){
    if(!v?.ai&&!v?.parked)return;
    const list=v.ai?this.cars:this.parked,i=list.indexOf(v);
    if(i<0)return;
    this._release(v);list.splice(i,1);this.dynamic.push(v);if(v.slot)this.curb.release(v);
    v.ai=v.parked=false;v._prev.copy(v.pos);v._angle=v.heading;v._ground();
    v.flee=v.driver&&force>1?3.1:0;
    v._escape={throttle:0,steer:0,handbrake:false};
    v.dodge=by&&sin(v.heading-by.heading)>0?1:-1;
  }
  nearestEnterable(pos,maxDist=4){
    let closest=null,d=maxDist*maxDist;
    for(const v of this.bodies){
      if(v.occupied||v.sinking||v.health<=0||abs(pos.y-v.pos.y)>2.8)continue;
      const {x,z}=v.spec.doorL,dx=pos.x-v.pos.x,dz=pos.z-v.pos.z,c=cos(v.heading),s=sin(v.heading);
      const dist=min(dx*dx+dz*dz,(dx*c+dz*s-x)**2+(-dx*s+dz*c-z)**2);
      if(dist<=d){d=dist;closest=v}
    }
    return closest;
  }
  take(v){
    if(!v)return null;
    this._release(v);if(v.slot)this.curb.release(v);
    for(const list of [this.cars,this.parked,this.dynamic,this.bodies]){
      const i=list.indexOf(v);if(i>=0)list.splice(i,1);
    }
    if(v.driver){
      const d=v.spec.doorL,c=cos(v.heading),s=sin(v.heading);
      this.ctx.events?.emit('ejectDriver',{x:v.pos.x+d.x*c-d.z*s,z:v.pos.z+d.x*s+d.z*c,heading:v.heading});
    }
    v.ai=v.parked=v.driver=false;v.occupied=true;v.engineOn=v.health>0;
    v.flee=0;
    this._lod(v,false);v._prev.copy(v.pos);v._angle=v.heading;v._ground();
    return v;
  }
  update(dt){
    const p=this.ctx.player?.vehicle?.pos||this.ctx.player?.pos;
    if(!p||!(dt>0))return;
    for(let k=0;k<3;k++){
      const list=k===0?this.cars:k===1?this.parked:this.dynamic;
      for(let i=list.length-1;i>=0;i--){
        const v=list[i],dist=sq(p,v.pos);
        if(dist>320**2||(!v.turn&&v.ai&&v.blocked>2&&dist>100**2)){
          this._remove(v,list,i);continue;
        }
        if(!v.slot||v.free)this._lod(v,dist>60**2);
        if(v===this.ctx.player?.transition){
          v.speed=0;v.vel.set(0,0,0);v.mesh.userData.setBrake(true);
          continue;
        }
        if(v.ai)this._drive(v,dt);
        else if(!v.parked){
          let input=normalInput;
          if(v.flee>0){
            v.flee-=dt;input=v._escape;input.throttle=.79;
            input.steer=v.dodge*(v.flee>2.48?.68:v.flee>1.9?-.46:0);
          }
          v.step(dt,input);
        }
      }
    }
    this._cool-=dt;
    if(this._cool<=0){
      this._cool=.47;
      if(this.cars.length<this.target)this._populate(p);
    }
    this.curb.update(p,dt,abs(this.ctx.player?.vehicle?.speed||0));
    // A car that was shunted by another one may have been knocked against the player.
    const foot=walker(this.ctx);if(foot&&!foot.transition)this.solid.push(foot.pos);
  }
}
