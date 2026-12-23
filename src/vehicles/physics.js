import * as THREE from 'three';
import {NAMES} from './models.js';
import {carPush,contact,level,walker,BODY} from './solid.js';

const H=1/120, G=9.81, DEG=Math.PI/180, clamp=THREE.MathUtils.clamp;
const approach=(v,t,d)=>v+clamp(t-v,-d,d);
const idle={throttle:0,steer:0,handbrake:false};
// kg, launch m/s², wheel W/kg, governor km/h, front torque share,
// CG height, static front load, roll gradient (radians at 1 g).
const tuning={
  pickup:[2440,5.15,83,183,.32,.74,.55,.097],
  sedan: [1515,4.5,73,205,.65,.52,.56,.066],
  hatch: [1260,4.25,64,188,.86,.51,.59,.068],
  suv:   [2020,4.92,78,202,.48,.68,.56,.088],
  van:   [2390,3.56,51,162,.66,.81,.58,.099],
  taxi:  [1680,4.06,66,191,.65,.54,.57,.072],
  police:[2010,5.69,101,239,.43,.56,.55,.059],
  bus:   [11650,1.91,25,112,.04,1.02,.41,.083],
  muscle:[1810,6.54,137,256,.04,.51,.54,.063],
  sport: [1490,8.5,181,292,.34,.431,.48,.046],
  semi:  [9120,2.41,31,128,.08,1.12,.44,.105],
  super: [1470,10.4,215,328,.36,.41,.45,.04],
  gt:    [1640,7.6,162,298,.05,.47,.50,.05],
  tuner: [1390,6.7,128,258,.48,.49,.56,.052],
  hotrod:[1370,7.3,150,240,.04,.55,.50,.07],
  lifted:[3080,5.3,90,176,.42,.96,.55,.11],
  monster:[4700,6.6,104,142,.5,1.15,.51,.13],
  bigsuv:[2690,5.3,87,204,.42,.77,.54,.095],
  offroad:[2460,5.1,86,188,.5,.83,.54,.1],
  // a negative roll gradient leans into the corner
  dirtbike:[195,6.3,92,138,.04,.62,.48,-.85],
  sportbike:[275,8.6,176,284,.04,.52,.50,-.95],
  superbike:[262,12.4,640,420,.04,.40,.50,-1.0], // SUPERBIKE
  cruiser:[395,5.6,92,186,.04,.50,.47,-.72],
  quad:  [360,5.7,70,112,.5,.55,.5,.07],
  sled:  [330,7.2,112,168,.04,.48,.48,-.12]
};
const TYRES={sport:1.19,super:1.27,gt:1.17,tuner:1.15,sportbike:1.13,superbike:1.62};
// Off the pavement and in winter: [grass, snow or winter road]
const DIRT={superbike:[.72,.7],dirtbike:[.94,.72],quad:[.92,.8],sled:[.84,1],monster:[.9,.8],lifted:[.82,.7],offroad:[.84,.72]};
const hit={nx:0,nz:0,depth:0};
const abs=Math.abs;

// SAT using the four unique face normals. 'out' receives the translation
// that separates A from B. Both AI and dynamic contacts use this footprint.
export function boxContact(a,b,out=hit,margin=0){
  const x=a.pos.x-b.pos.x,z=a.pos.z-b.pos.z;
  const al=a.spec.length*.5,bl=b.spec.length*.5,aw=a.spec.width*.5,bw=b.spec.width*.5;
  if(abs(x)>al+bl+margin+1||abs(z)>al+bl+margin+1)return false;
  const ac=Math.cos(a.heading),as=Math.sin(a.heading),bc=Math.cos(b.heading),bs=Math.sin(b.heading);
  const c=abs(ac*bc+as*bs),s=abs(ac*bs-as*bc);
  let depth=Infinity,nx=0,nz=0;
  for(let k=0;k<4;k++){
    const u=k===0?ac:k===1?as:k===2?bc:bs;
    const v=k===0?as:k===1?-ac:k===2?bs:-bc;
    const width=k===0?aw+bw*c+bl*s:k===1?al+bl*c+bw*s:k===2?bw+aw*c+al*s:bl+al*c+aw*s;
    const d=x*u+z*v,sep=width+margin-abs(d);
    if(sep<=0)return false;
    if(sep<depth){depth=sep;nx=d<0?-u:u;nz=d<0?-v:v}
  }
  out.nx=nx;out.nz=nz;out.depth=depth;return true;
}
function extent(v,x,z){
  const c=Math.cos(v.heading),s=Math.sin(v.heading);
  return .5*(v.spec.width*abs(x*c+z*s)+v.spec.length*abs(x*s-z*c));
}
function project(v){
  return v.vel.x*Math.sin(v.heading)-v.vel.z*Math.cos(v.heading);
}
function maxSteer(v){
  const kmh=abs(v)*3.6;
  return DEG*(kmh<=15?34:kmh<=50?34-20*(kmh-15)/35:kmh<=100?14-8*(kmh-50)/50:Math.max(2.35,600/kmh));
}
function spring(obj,key,rate,target,freq){
  obj[rate]+=H*((target-obj[key])*freq*freq-1.52*freq*obj[rate]);
  obj[key]+=obj[rate]*H;
}
function gripFor(surface,winter,kind){
  if(surface==='water')return 0;
  const own=DIRT[kind];
  if(surface==='grass')return own?own[winter?1:0]:.65;
  if(surface==='snow'||winter&&(surface==='road'||surface==='lane'||surface==='parking'))return own?own[1]:.55;
  return 1;
}

export class Vehicle {
  constructor(ctx,mesh,type,x=0,z=0,heading=0){
    this.ctx=ctx;this.mesh=mesh;this.type=this.kind=type;this.name=NAMES[type];
    this.spec=mesh.userData.spec;
    this.tune=tuning[type]||tuning.sedan;
    this.mass=this.tune[0];
    this.inertia=this.mass*(this.spec.length**2+this.spec.width**2)*(this.spec.ride?.17:.086);
    this.pos=new THREE.Vector3(x,ctx.world.heightAt(x,z),z);
    this.vel=new THREE.Vector3();this.heading=heading;
    this.speed=this.steer=this.wheelSpin=this.yawRate=this._lock=0;
    this.health=100;this.engineOn=true;this.occupied=false;
    this.skid=new Float32Array(4);this.contact=new Float64Array(4);
    this._prev=this.pos.clone();this._angle=heading;this._time=0;
    this._circle=new THREE.Vector3();this._cool=0;
    this._ax=this._pitch=this._roll=this._dp=this._dr=0;
    this._slope=this._bank=this._dc=this.compression=0;
    this.grounded=true;this.sinking=false;this._braking=false;
    this._ground();this.pos.y=this._floor;this._prev.copy(this.pos);
    this._slope=this._roadPitch;this._bank=this._roadRoll;
    this.render(1);
  }

  _ground(){
    const w=this.ctx.world,p=this.pos,s=Math.sin(this.heading),c=Math.cos(this.heading);
    const a=this.spec.wheelbase/2,b=this.spec.track/2,h=this.contact;
    for(let i=0;i<4;i++){
      const f=i<2?a:-a,r=i%2?b:-b;
      h[i]=w.heightAt(p.x+s*f+c*r,p.z-c*f+s*r,p.y);
    }
    this._floor=(h[0]+h[1]+h[2]+h[3])*.25;
    this._roadPitch=clamp(Math.atan2(h[0]+h[1]-h[2]-h[3],4*a),-.65,.65);
    this._roadRoll=clamp(Math.atan2(h[1]+h[3]-h[0]-h[2],4*b),-.54,.54);
  }

  step(dt,input=idle){
    if(!(dt>0))return;
    this._time+=dt;
    while(this._time>=H-1e-10){
      this._prev.copy(this.pos);this._angle=this.heading;
      this._integrate(input);this._time-=H;
    }
    this.render(clamp(this._time/H,0,1));
  }

  _integrate(input){
    const p=this.pos,v=this.vel,w=this.ctx.world,wb=this.spec.wheelbase;
    const [,launch,power,limit,drive,cg,bias,roll]=this.tune;
    const s=Math.sin(this.heading),c=Math.cos(this.heading);
    const u=s*v.x-c*v.z,l=c*v.x+s*v.z,spd=abs(u),omega=this.yawRate;
    const gas=clamp(input.throttle||0,-1,1),hand=!!input.handbrake;
    const steering=clamp(input.steer||0,-1,1);
    this._lock=approach(this._lock,steering,H/(abs(steering)<abs(this._lock)?.14:.18));
    this.steer=maxSteer(u)*this._lock;
    const surface=w.surfaceAt(p.x,p.z,p.y);
    const grip=gripFor(surface,this.ctx.settings?.season==='winter',this.kind);
    this.grip=grip;this._cool-=H;
    const braking=gas*u<0&&spd>.095;
    this._braking=braking||hand;
    const top=limit/3.6;
    const throttle=this.engineOn&&this.health>0&&!braking?gas:0;
    const drag=.17+(power/top-.17)*(spd/top)**2;
    const motor=throttle>0?throttle*Math.min(launch,power/Math.max(spd,1)):
      throttle*Math.min(4,launch)*clamp(1-spd/11,0,1);
    const brake=braking?-Math.sign(u)*Math.min(spd/H,8.33*abs(gas)):0;
    const weight=clamp(bias-this._ax*cg/(G*wb),.23,.82);
    const mu=grip*(TYRES[this.kind]||1.078);
    const front=mu*G*weight,rear=mu*G*(1-weight);
    const fa=wb*(1-bias),ra=wb*bias;
    // Resolve contact velocity in the steered wheel frame. The absolute
    // rolling speed in atan2 also gives the correct lateral force in reverse.
    const cs=Math.cos(this.steer),sn=Math.sin(this.steer),latF=l+omega*fa;
    const alphaF=Math.atan2(latF*cs-u*sn,Math.max(2.3,abs(u*cs+latF*sn)));
    const alphaR=Math.atan2(l-omega*ra,Math.max(2.3,spd));
    const demandF=motor*drive+brake*weight;
    const demandR=hand?-Math.sign(u)*Math.min(spd/H,rear*.93):motor*(1-drive)+brake*(1-weight);
    const fxF=clamp(demandF,-front,front),fxR=clamp(demandR,-rear,rear);
    const capF=Math.sqrt(Math.max(0,front*front-fxF*fxF));
    const capR=Math.sqrt(Math.max(0,rear*rear-fxR*fxR));
    const fyF=-capF*Math.tanh(10.5*alphaF);
    const fyR=-capR*Math.tanh(12*alphaR)*(hand?.23:1);
    const lateralF=fyF*cs+fxF*sn;
    let ax=fxF*cs-fyF*sn+fxR-Math.sign(u)*Math.min(spd/H,drag+(!gas?.31:0));
    let ay=lateralF+fyR;
    let yaw=(fa*lateralF-ra*fyR)*this.mass/this.inertia;
    // Blend to geometric steering near walking pace. At speed damp excess
    // yaw and feed a little countersteer back as the rear starts to rotate.
    const creep=clamp(1-spd/5,0,1);
    const target=u*Math.tan(this.steer)/wb;
    const sideSlip=Math.atan2(l,Math.max(spd,3));
    const catchSlide=clamp((abs(sideSlip)-.115)*3,0,1);
    yaw+=creep*(target-omega)*16-omega*(.42+catchSlide*(hand?.6:3.4));
    yaw+=sideSlip*Math.sign(u)*(hand?.8:4.3)*grip;
    ay+=creep*(-l*8+u*omega-ay)-l*catchSlide*(hand?.14:.65)*grip;
    if(this.grounded&&!this.sinking){
      ax-=G*Math.sin(this._roadPitch);ay-=G*Math.sin(this._roadRoll);
      this.yawRate=clamp(omega+yaw*H,-2.82,2.82);
      if(!gas&&spd<.09&&abs(this._roadPitch)<.035)ax=-u/H;
    }else{
      ax=ay=0;this.yawRate*=.998;
    }
    this._ax+=(ax-this._ax)*.083;
    v.x+=(ax*s+ay*c)*H;v.z+=(-ax*c+ay*s)*H;
    this.heading+=this.yawRate*H;
    p.x+=v.x*H;p.z+=v.z*H;
    const oldFloor=this._floor;
    this._ground();
    if(surface==='water'&&p.y<=(w.waterY??this._floor)+.28)this.sinking=true;
    if(this.sinking){
      this.engineOn=false;this.grounded=false;
      v.x*=.983;v.z*=.983;v.y=Math.max(-1.35,v.y-H*3.6);
      p.y=Math.min(p.y,Math.max((w.waterY??this._floor)-this.spec.height-1.2,p.y+v.y*H));
      if(p.y<=(w.waterY??this._floor)-this.spec.height)this.health=0;
    }else{
      v.y-=G*H;p.y+=v.y*H;
      const roadV=(this._floor-oldFloor)/H;
      if(p.y<=this._floor+.00001){
        if(!this.grounded&&roadV-v.y>1){
          this._dc+=Math.min(3,(roadV-v.y)*.53);
          if(roadV-v.y>8){this._crash(roadV-v.y-4,null,Math.min(roadV-v.y-4,.7+Math.max(0,this.health-20)/2.65)); // a landing alone never wrecks the car (a wreck kills the driver)
            this.ctx.events?.emit('land',{vehicle:this,impact:roadV-v.y})} // RAMPS
        }
        p.y=this._floor;v.y=clamp(roadV,-18,18);this.grounded=true;
      }else this.grounded=false;
    }
    if(this.grounded){
      this._slope+=(this._roadPitch-this._slope)*.146;
      this._bank+=(this._roadRoll-this._bank)*.146;
    }else this._slope-=H*.086;
    spring(this,'_roll','_dr',roll<-.5?clamp(ay/G*roll,-.72,.72):clamp(ay/G*roll,-.154,.154),10.9);
    spring(this,'_pitch','_dp',clamp(ax/G*Math.min(.13,abs(roll))*.71,-.11,.11),12.4);
    spring(this,'compression','_dc',0,15);
    const moving=this.grounded?clamp((spd+abs(l)-1)*.3,0,1):0;
    const slipF=moving*clamp((abs(alphaF)-.093)*4.2+Math.max(0,abs(demandF)-front)*.38,0,1);
    const slipR=moving*(hand?1:clamp((abs(alphaR)-.104)*4.3+Math.max(0,abs(demandR)-rear)*.4,0,1));
    this.skid[0]=this.skid[1]=slipF;this.skid[2]=this.skid[3]=slipR;
    this._walls();
    const traffic=this.ctx.traffic?.bodies,vehicles=this.ctx.vehicles;
    if(traffic)this._cars(traffic);
    const others=Array.isArray(vehicles)?vehicles:vehicles?.bodies;
    if(others&&others!==traffic)this._cars(others);
    const player=this.ctx.player?.vehicle;
    if(player&&player!==this)this._pair(player);
    this._person();
    this.speed=project(this);this.wheelSpin-=this.speed*H/this.spec.wheelRadius;
  }

  _walls(){
    const probe=this._circle,p=this.pos,v=this.vel,s=Math.sin(this.heading),c=Math.cos(this.heading);
    const radius=this.spec.width*.5,offset=this.spec.length*.5-radius;
    for(let i=-1;i<=1;i++){
      const f=i*offset;
      const x=p.x+s*f,z=p.z-c*f;
      probe.set(x,p.y,z);
      const h=this.ctx.world.collide(probe,radius,p.y);
      if(!h)continue;
      const {nx,nz,depth}=h;
      // A corner may resolve several contacts in one world query. Apply
      // its combined correction, using the deepest normal for the impulse.
      if(probe.x!==x||probe.z!==z){p.x+=probe.x-x;p.z+=probe.z-z}
      else{p.x+=nx*depth;p.z+=nz*depth}
      const arm=f*(c*nx+s*nz);
      const inward=-(v.x*nx+v.z*nz+this.yawRate*arm);
      if(inward>0){
        const impulse=inward*1.12/(1+arm*arm*this.mass/this.inertia);
        v.x+=nx*impulse;v.z+=nz*impulse;
        this.yawRate=clamp(this.yawRate+arm*impulse*this.mass/this.inertia,-3.8,3.8);
        this._crash(inward,h);
      }
    }
  }
  // Nobody on foot ends up inside a body that is being driven or is rolling: shove them clear, or stop dead if they are pinned.
  _person(){
    const m=walker(this.ctx);
    if(!m||m.vehicle===this||m.transition===this||m.transition)return;
    const p=m.pos,q=this.pos;
    if(abs(p.x-q.x)>8||abs(p.z-q.z)>8||!level(p.y,this)||!carPush(p.x,p.z,BODY,q.x,q.z,this.heading,this.spec))return;
    const nx=contact.nx,nz=contact.nz,push=this.vel.x*nx+this.vel.z*nz;
    p.x+=nx*contact.depth;p.z+=nz*contact.depth;
    this.ctx.world.collide(p,BODY,p.y);
    if(push>0){
      const have=m.vel.x*nx+m.vel.z*nz;
      if(have<push){m.vel.x+=nx*(push-have);m.vel.z+=nz*(push-have)}
    }
    if(carPush(p.x,p.z,BODY,q.x,q.z,this.heading,this.spec)>.002){
      q.x-=contact.nx*contact.depth;q.z-=contact.nz*contact.depth;
      this.vel.x=this.vel.z=this.yawRate=0;
    }
  }
  _cars(list){
    for(let i=0;i<list.length;i++){
      const b=list[i];
      if(b&&b!==this&&b.spec&&abs(b.pos.x-this.pos.x)<13&&abs(b.pos.z-this.pos.z)<13)this._pair(b);
    }
  }
  _pair(b){
    if(abs(this.pos.y-b.pos.y)>Math.min(this.spec.height,b.spec.height)||!boxContact(this,b,hit))return;
    const {nx,nz,depth}=hit;
    const ma=1/this.mass,mb=1/(b.mass||1600),ia=1/this.inertia,ib=1/(b.inertia||3200);
    const share=ma/(ma+mb);
    const delta=(b.pos.x-this.pos.x)*(-nz)+(b.pos.z-this.pos.z)*nx;
    const ea=extent(this,-nz,nx),eb=extent(b,-nz,nx);
    const armA=-(Math.max(-ea,delta-eb)+Math.min(ea,delta+eb))*.5,armB=armA+delta;
    const rel=(this.vel.x-b.vel.x)*nx+(this.vel.z-b.vel.z)*nz+this.yawRate*armA-(b.yawRate||0)*armB;
    this.pos.x+=nx*depth*share;this.pos.z+=nz*depth*share;
    b.pos.x-=nx*depth*(1-share);b.pos.z-=nz*depth*(1-share);
    if(rel>=0)return;
    const j=-1.19*rel/(ma+mb+armA*armA*ia+armB*armB*ib);
    this.vel.x+=j*nx*ma;this.vel.z+=j*nz*ma;
    b.vel.x-=j*nx*mb;b.vel.z-=j*nz*mb;
    this.yawRate=clamp(this.yawRate+j*armA*ia,-4,4);
    b.yawRate=clamp((b.yawRate||0)-j*armB*ib,-4,4);
    b.speed=project(b);
    if(-rel>.25)this.ctx.traffic?.activate?.(b,this,-rel);
    this._crash(-rel,b,j*ma);
    if(-rel>1.25)b.damage?.(Math.max(0,j*mb-.7)*2.65);
  }
  damage(amount){
    this.health=clamp(this.health-amount,0,100);
    if(!this.health)this.engineOn=false;
    this.mesh.userData.setDamage?.(1-this.health/100);
  }
  _crash(force,other,change=force){
    if(force<1.25||this._cool>0)return;
    this._cool=.18;this.damage(Math.max(0,change-.7)*2.65);
    this.ctx.events?.emit('crash',{x:this.pos.x,z:this.pos.z,force,vehicle:this,other});
  }
  render(t=1){
    const m=this.mesh,d=m.userData;
    m.position.lerpVectors(this._prev,this.pos,t);
    m.position.y-=this.compression;
    m.rotation.set(this._slope+this._pitch,-(this._angle+(this.heading-this._angle)*t),this._bank+this._roll,'YXZ');
    const wheels=d.wheels;
    for(let i=0;i<wheels?.length;i++){
      const wheel=wheels[i];
      wheel.rotation.set(d.slide?0:this.wheelSpin,i<2?-this.steer:0,0,'YXZ');
      const ground=this.contact[i]-this.pos.y+wheel.position.z*Math.sin(m.rotation.x)-wheel.position.x*Math.sin(m.rotation.z);
      wheel.position.y=this.spec.wheelRadius+(this.grounded?clamp(ground+this.compression,-.175,.175):-.074);
    }
    if(d.rider)d.rider.visible=!!this.driver;
    d.setBrake?.(this._braking);d.setHeadlights?.(this.engineOn&&this.ctx.night>.35);
  }
}

// One dynamic points buffer per particle family. Inactive slots have zero
// size. No sprites, individual meshes, texture downloads or DOM dependencies.
class Particles {
  constructor(scene,n,sparks){
    this.n=n;this.spark=sparks;this.next=0;this.life=new Float32Array(n);
    this.v=new Float32Array(n*3);
    const g=new THREE.BufferGeometry();
    this.p=new THREE.BufferAttribute(new Float32Array(n*3),3).setUsage(THREE.DynamicDrawUsage);
    this.a=new THREE.BufferAttribute(new Float32Array(n),1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position',this.p);g.setAttribute('life',this.a);
    const mat=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,blending:sparks?THREE.AdditiveBlending:THREE.NormalBlending,
      vertexShader:`attribute float life; varying float fade;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*p; fade=life;
          gl_PointSize=clamp(${sparks?'39.':'(590.-490.*life)'}/max(1.,-p.z),1.,124.);
        }`,
      fragmentShader:`varying float fade;
        void main(){
          float d=length(gl_PointCoord-.5);
          gl_FragColor=vec4(${sparks?'1.,.49,.09,fade':'.52,.54,.56,.19*fade'}*(1.-smoothstep(.04,.5,d)));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    this.mesh=new THREE.Points(g,mat);this.mesh.frustumCulled=false;scene.add(this.mesh);
  }
  put(x,y,z,dx,dy,dz){
    const n=this.next++%this.n,i=n*3;
    this.p.setXYZ(n,x,y,z);this.life[n]=1;
    this.v[i]=dx;this.v[i+1]=dy;this.v[i+2]=dz;
  }
  step(dt){
    const p=this.p.array,v=this.v;
    let alive=false;
    for(let n=0;n<this.n;n++)if(this.life[n]>0){
      alive=true;
      const i=n*3;
      this.life[n]=Math.max(0,this.life[n]-dt*(this.spark?2.3:.81));
      p[i]+=v[i]*dt;p[i+1]+=v[i+1]*dt;p[i+2]+=v[i+2]*dt;
      if(this.spark)v[i+1]-=dt*G;
      this.a.setX(n,this.life[n]);
    }
    this.mesh.visible=alive;
    if(alive)this.p.needsUpdate=this.a.needsUpdate=true;
  }
}

export class SkidFX {
  constructor(ctx){
    this.ctx=ctx;this.rand=ctx.rng||Math.random;
    this.smoke=new Particles(ctx.scene,160,false);this.sparks=new Particles(ctx.scene,96,true);
    const n=1536,g=new THREE.BufferGeometry(),indices=[];
    this.next=0;this.age=new Float32Array(n);this.last=new WeakMap();
    this.positions=new THREE.BufferAttribute(new Float32Array(n*12),3).setUsage(THREE.DynamicDrawUsage);
    this.colors=new THREE.BufferAttribute(new Float32Array(n*16),4).setUsage(THREE.DynamicDrawUsage);
    for(let i=0;i<4*n;i+=4)indices.push(i,i+1,i+2,i+1,i+3,i+2);
    g.setIndex(indices);g.setAttribute('position',this.positions);g.setAttribute('color',this.colors);
    const mat=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
      side:THREE.DoubleSide,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
    this.marks=new THREE.Mesh(g,mat);this.marks.frustumCulled=false;ctx.scene.add(this.marks);
    ctx.events?.on('crash',e=>{
      const a=e.vehicle;
      if(!a||e.force<3)return;
      const f=Math.sign(a.speed||1)*a.spec.length*.43;
      for(let i=0;i<Math.min(24,e.force*2);i++)
        this.sparks.put(e.x+Math.sin(a.heading)*f,a.pos.y+.48,e.z-Math.cos(a.heading)*f,
          this.rand()*9-4.5,this.rand()*4,this.rand()*9-4.5);
    });
  }
  sample(v){
    if(!v?.skid)return;
    let last=this.last.get(v);
    if(!last){
      if(!(v.skid[0]||v.skid[1]||v.skid[2]||v.skid[3]))return;
      this.last.set(v,last=new Float64Array(24));
    }
    const c=Math.cos(v.heading),s=Math.sin(v.heading);
    for(let i=0;i<4;i++){
      const k=i*6,slip=v.skid[i];
      if(slip<.09||!v.grounded){last[k+5]=0;continue}
      const f=(i<2?.5:-.5)*v.spec.wheelbase,r=(i%2?.5:-.5)*v.spec.track;
      const x=v.pos.x+s*f+c*r,z=v.pos.z-c*f+s*r;
      const d=(x-last[k])**2+(z-last[k+2])**2;
      if(last[k+5]&&d<.032)continue;
      const y=this.ctx.world.heightAt(x,z,v.pos.y)+.019;
      const h=v.heading+(i<2?v.steer:0),dx=.094*Math.cos(h),dz=.094*Math.sin(h);
      if(last[k+5]&&d<16){
        const n=this.next++%this.age.length,j=n*4,p=this.positions;
        this.age[n]=16;
        p.setXYZ(j,last[k]-last[k+3],last[k+1],last[k+2]-last[k+4]);
        p.setXYZ(j+1,last[k]+last[k+3],last[k+1],last[k+2]+last[k+4]);
        p.setXYZ(j+2,x-dx,y,z-dz);p.setXYZ(j+3,x+dx,y,z+dz);
        for(let a=j;a<j+4;a++)this.colors.setXYZW(a,.014,.012,.013,slip*.68);
        this.positions.needsUpdate=this.colors.needsUpdate=true;
      }
      last[k]=x;last[k+1]=y;last[k+2]=z;last[k+3]=dx;last[k+4]=dz;last[k+5]=1;
      if(this.rand()<slip*.56)this.smoke.put(x,y+.09,z,this.rand()-.5,.54+this.rand()*.66,this.rand()-.5);
    }
  }
  update(dt,vehicle=this.ctx.player?.vehicle){
    this.sample(vehicle);
    const list=this.ctx.traffic?.bodies;
    for(let i=0;i<list?.length;i++)if(list[i]!==vehicle)this.sample(list[i]);
    let active=false;
    for(let i=0;i<this.age.length;i++)if(this.age[i]>0){
      active=true;
      const t=this.age[i];this.age[i]-=dt;
      if(t<3){
        for(let k=i*4;k<i*4+4;k++)this.colors.setW(k,this.colors.getW(k)*Math.max(0,1-dt/t));
        this.colors.needsUpdate=true;
      }
    }
    this.marks.visible=active;this.smoke.step(dt);this.sparks.step(dt);
  }
}
