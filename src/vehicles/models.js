// Every vehicle in the game: createCarMesh (full detail near, simple far, by itself) and createCarLOD (simple only). Shapes live in src/g2/cars, baked to assets/cars by tools/bake-cars.mjs.
import * as THREE from 'three/webgpu';
import {BUILD, makeCar} from '../g2/cars/index.js';
import {paintMat, miscMat, glassMat, poolMat, livery} from '../g2/cars/mat.js';
import {LIVERY, RUSTY} from '../g2/cars/livery.js';
import {decode} from '../g2/cars/codec.js';
export const NAMES={super:'Bridge City V10',gt:'Broadway GT',tuner:'Circle Drive Turbo',hotrod:'Eighth Street Hot Rod',lifted:'Lifted 4x4',monster:'Grid Road Monster',
  bigsuv:'Lake Season XL',offroad:'Bush Road 4x4',dirtbike:'Dirt bike',sportbike:'Sport bike',superbike:'Sunday Rocket',cruiser:'Cruiser motorcycle',quad:'Quad',sled:'Snowmobile'};
export const CAR_TYPES=Object.keys(BUILD);
// Paint on Canadian roads: white, black, greys and silver, then blue and red. The last two bits are free: they pick the body style.
export const COLS=[0xe8e9e8,0xe8e9e8,0xf0efe8,0xe0e2e4,0xe8e9e8,0x101114,0x101114,0x18191c,0x0c0c0c,0x484c50,0x5c6064,0x34383c,0x484c50,0x8c9090,0xb0b4b8,0xa4a8ac,0xb0b4b8,0x1c3454,0x24508c,0x142438,0x741418,0x981c1c,0x2c3a30,0xa09480];
// One game kind, several bodies: which one goes with the colour, so every copy of a car and every player sees the same. Colours not listed (the shop's paints) get the first.
const STYLES={suv:['suv','crossover','crossover'],van:['van','minivan','minivan'],pickup:['pickup','pickup2','oldtruck'],sedan:['sedan','sedan','beater']},
  STREET=new Map([[0xe0e3de,1],[0xc3cad1,0],[0x5e676c,1],[0x22252a,0],[0x273855,1],[0x7c2028,0],[0xb03727,0],[0x376054,2],[0x356891,1],[0xb6a28c,2],[0xececeb,1],[0x333941,0]]),known=new Set(COLS),_h=new THREE.Color();let cops=0;
export function carModel(type,color){if(color==null)return type==='police'?cops++%2?'policesuv':'police':BUILD[type]?type:'sedan';const l=STYLES[type];if(!l)return BUILD[type]?type:'sedan';const h=typeof color==='number'?color:_h.set(color).getHex();return l[STREET.get(h)??(known.has(h&~3)?h&3:0)]||l[0]}

// ---- geometry: baked files when they are there, built on the spot when not
const packs=new Map(),geos=new Map(),pending=new Map();let base='assets/cars/';const EXT='.bin'; // '.json' in public builds: a claude.ai page does not hand .bin files to public visitors
const KEYS=[['position',Float32Array,3],['normal',Int16Array,4],['uv',Uint16Array,2],['col',Uint8Array,4],['pbr',Uint8Array,4]];
async function unpack(url){const r=await fetch(url);if(!r.ok)throw Error(r.status+' '+url);let b=EXT==='.json'?Uint8Array.from(atob(await r.json()),c=>c.charCodeAt(0)):new Uint8Array(await r.arrayBuffer());if(b[0]===31&&b[1]===139)b=new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());for(const[k,v]of Object.entries(decode(b)))packs.set(k,v)}
// Call once before the first car: reads the simple versions of everything. Without it (or without the files) cars are still built, only slower.
export async function loadCars(dir=base){base=dir;try{await unpack(base+'simple'+EXT);baked=true}catch(e){console.info('cars: no baked files, building here')}}
let baked=false;
const pack=(t,l)=>{const k=t+l;if(!packs.has(k))packs.set(k,makeCar(t,l));return packs.get(k)};
const geo=p=>{const g=new THREE.BufferGeometry();for(const[k,,s]of KEYS)g.setAttribute(k,new THREE.BufferAttribute(p[k],s,k!=='position'));g.setIndex(new THREE.BufferAttribute(p.index,1));g.computeBoundingSphere();return g};
const full=v=>!v?v:v.index?geo(v):Array.isArray(v)?v.map(full):v;
// {D, parts:{paint,misc,glass}, wheels, driver} as BufferGeometry, or null while a baked file is on its way
export function carGeo(type,lod,wait=false){
  const k=type+lod;if(geos.has(k))return geos.get(k);
  if(!packs.has(k)&&baked&&lod===0&&!wait){if(!pending.has(k))pending.set(k,unpack(base+type+EXT).catch(()=>{pack(type,0)}));return null}
  const p=pack(type,lod),g={D:p.D,parts:{},wheels:p.wheels?.map(w=>({spin:full(w.spin),hub:full(w.hub)})),driver:full(p.driver),extra:p.extra&&Object.fromEntries(Object.entries(p.extra).map(([n,v])=>[n,full(v)]))};
  for(const n in p.parts)g.parts[n]=full(p.parts[n]);packs.delete(k);geos.set(k,g);return g}
const liveries=new Map();
export function carPaint(type,{inst=false,far=false}={}){const id=LIVERY[type]?type:null;if(id&&!liveries.has(id))liveries.set(id,livery(id,carGeo(type,far?1:1).D,LIVERY[type]));return paintMat({inst,far,livery:id?liveries.get(id):null,rust:RUSTY.has(type)})}
export const wheelInfo=D=>new THREE.Vector4(D.R,-D.wb/2,D.wb/2,D.track/2);

const specs=new Map();
export function carSpec(type){let s=specs.get(type);if(!s){const D=carGeo(type,1).D,[x,y,z]=D.seat;s={length:D.len,width:D.wid,height:D.hgt,wheelbase:D.wb,track:D.track,wheelRadius:D.R,seat:{x:-x,y,z:-z},doorL:{x:-D.wid/2-.42,z:-z}};if(D.ride)s.ride=D.ride;specs.set(type,s)}return s}

// Where the eye is. curb.js keeps it current; until then every car shows full detail.
export const carEye={pos:new THREE.Vector3(),on:false,shade:false};
// Layer that only the sun's shadow cameras see: the simple body stands in for the detailed one there.
export const SHADE=2;
const NEAR=20,view=new THREE.Vector3(),still={value:0};let count=0;
const pool=(()=>{let g;return()=>{if(!g){g=new THREE.PlaneGeometry(1,1,1,1).rotateX(-Math.PI/2)}return g}})();
function fan(D){const g=new THREE.BufferGeometry(),P=[],Uv=[],I=[],zf=-D.len/2+.15,zr=D.len/2-.1;const quad=(z0,w0,z1,w1,v0,v1)=>{const n=8;for(let i=0;i<=n;i++){const b=P.length/3,t=i/n;for(const u of[0,1]){P.push((u-.5)*(w0+(w1-w0)*t),.045+(i?.02*t:0),z0+(z1-z0)*t);Uv.push(u,v0+(v1-v0)*t)}if(i<n)I.push(b,b+2,b+1,b+1,b+2,b+3,b,b+1,b+2,b+1,b+3,b+2)}};
  quad(zf,D.wid*1.1,zf-15,8.5,0,.819);quad(zr,D.wid*.95,zr+3.4,3.4,.821,1);g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(Uv,2));g.setAttribute('normal',new THREE.Float32BufferAttribute(P.map((_,i)=>i%3===1?1:0),3));g.setIndex(I);return g}
const fans=new Map();

// the same skin pulled 25 mm inwards, so it never shades the detailed body standing around it
const insets=new Map();export function inset(g){let q=insets.get(g);if(!q){const P=g.attributes.position.array.slice(),N=g.attributes.normal,n=N.itemSize,a=N.array;for(let i=0;i<P.length/3;i++)for(let k=0;k<3;k++)P[i*3+k]-=a[i*n+k]/32767*.025;q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.BufferAttribute(P,3));q.setIndex(g.index);q.boundingSphere=g.boundingSphere;insets.set(g,q)}return q}
let _shade;export const shadeMat=()=>_shade||=new THREE.MeshBasicNodeMaterial();

class Car extends THREE.Group{
  constructor(type,color,low,opts){
    super();this.name=type;const S=carSpec(type),D=carGeo(type,1).D;let seed=opts.seed??(++count*.6180339887)%1;const c=new THREE.Color(D.fixed??color??0x903832);
    const vs=this.vs={a:new THREE.Vector4(c.r,c.g,c.b,seed),b:new THREE.Vector4(opts.dirt??.25+.75*((seed*7.31)%1)**2,0,0,0),c:new THREE.Vector4(0,0,0,0),d:new THREE.Vector4(0,0,0,0),e:wheelInfo(D)};
    this.D=D;this.low=low;this.shadows=opts.shadows!==false;this.near=null;this.far=null;this.bodyColor=c.clone();this.at=new THREE.Vector3(1e9,0,0);this.hot=0;this.head=false;this.brk=false;
    const wheels=[];if(!low)for(let i=0;i<4;i++){const n=new THREE.Group();n.position.set(D.two?0:(i%2?.5:-.5)*(i>1?D.trackR||S.track:S.track),S.wheelRadius,(i<2?-.5:.5)*S.wheelbase);wheels.push(n)}
    const me=this;this.userData={spec:S,type,low,wheels,frontWheels:wheels.slice(0,2),slide:!!D.sled,vs,
      get rider(){return me.rider||(me.rider=me.driver())},
      setBrake(on){me.brk=!!on;me.lights()},setHeadlights(on){me.head=!!on;me.lights()},
      setSiren(on,t=0){const p=t%.62,a=on&&(p<.05||p>.09&&p<.14||p>.18&&p<.25),q=p-.31,b=on&&(q>0&&q<.05||q>.09&&q<.14||q>.18&&q<.25);vs.d.x=a?1:on?.06:0;vs.d.y=b?1:on?.06:0},
      setSignal(side){vs.d.z=side?1:0},setSnow(v){vs.b.y=v},setDirt(v){vs.b.x=v},
      setDamage(v){v=THREE.MathUtils.clamp(v,0,1);vs.b.z=v;const k=1-.3*v;vs.a.set(c.r*k,c.g*k,c.b*k,seed)},
      setSeed(v){seed=v;vs.a.w=v;vs.b.x=.25+.75*((v*7.31)%1)**2},setColor(v){c.set(v);this.setDamage(vs.b.z)},dispose(){}};
    this.sees=false;if(low)this.simple();else{const g=carGeo(type,0,opts.now);if(g)this.detail(g);else this.simple()}this.lights()}
  mesh(g,m,p,cast=true){if(!g)return null;const o=new THREE.Mesh(g,m);o.castShadow=cast&&this.shadows;o.receiveShadow=true;o.userData.vs=this.vs;p.add(o);return o}
  driver(){const d=new THREE.Group();d.visible=false;this.add(d);return d}
  detail(g){
    const n=this.near=new THREE.Group(),t=this.name;this.mesh(g.parts.paint,carPaint(t),n);this.mesh(g.parts.misc,miscMat(),n);const gl=this.mesh(g.parts.glass,glassMat(),n,false);if(gl)gl.renderOrder=2;
    this.hubs=[];if(g.wheels)this.userData.wheels.forEach((w,i)=>{const q=g.wheels[i<2?0:1];if(!q||this.D.two&&i%2)return;const s=i%2;this.mesh(q.spin?.[s],miscMat(),w);const h=this.mesh(q.hub?.[s],miscMat(),w);if(h)this.hubs.push([w,h]);n.add(w)});
    if(g.driver){this.person=this.mesh(g.driver,miscMat(),n);this.person.visible=false}
    if(carEye.shade&&this.shadows){n.traverse(o=>{if(o!==this.person)o.castShadow=false});const s=carGeo(t,1).parts;for(const k of['paint','misc'])this.mesh(inset(s[k]),shadeMat(),n).layers.set(SHADE)}this.add(n)}
  simple(){const f=this.far=new THREE.Group(),g=carGeo(this.name,1);this.mesh(g.parts.paint,carPaint(this.name,{far:true}),f);this.mesh(g.parts.misc,miscMat({wheels:true}),f);if(g.driver){this.person1=this.mesh(g.driver,miscMat(),f);this.person1.visible=false}this.add(f)}
  lights(){const run=this.head||this.hot>0||this.rider?.visible?1:0,c=this.vs.c;c.set(this.head?1:0,this.head?.8:run*.7,this.head?.8:run*.14,this.brk&&(run||this.head)?1:0);if(this.vs.b.z>.72)c.multiplyScalar(.25);
    if(this.head&&!this.wash&&!this.D.noWash){const k=this.name;if(!fans.has(k))fans.set(k,fan(this.D));this.wash=this.mesh(fans.get(k),poolMat(),this,false);this.wash.receiveShadow=false;this.wash.renderOrder=1}if(this.wash)this.wash.visible=this.head}
  // runs once per drawn frame, before anything is drawn: which version shows, wheels, running lamps
  updateMatrixWorld(f){
    const p=this.position,d=p.distanceToSquared(this.at);if(d>1e-6){if(d<9){this.hot=90;const w=this.vs.b;w.w-=(Math.sin(this.rotation.y)*(p.x-this.at.x)+Math.cos(this.rotation.y)*(p.z-this.at.z))*-1/this.D.R*-1}this.at.copy(p)}else if(this.hot>0)this.hot--;
    if(!this.low){let near=true;if(carEye.on&&this.parent){const s=this.scale.x,q=NEAR+(this.near?.visible?2:0);near=view.setFromMatrixPosition(this.matrixWorld).distanceTo(carEye.pos)<q*Math.min(s*3,1)}
      if(near&&!this.near){const g=carGeo(this.name,0);if(g)this.detail(g);else near=false}
      if(near&&!this.near)near=false;if(!near&&!this.far)this.simple();if(this.near)this.near.visible=near;if(this.far)this.far.visible=!near;
      if(near)for(const[w,h]of this.hubs)h.rotation.x=-w.rotation.x;else{const w=this.userData.wheels[0];if(w){this.vs.d.w=w.rotation.y}}}
    const r=this.rider?.visible||false;if(this.person)this.person.visible=r;if(this.person1)this.person1.visible=r;
    if((this.hot>0||r)!==this.run){this.run=this.hot>0||r;this.lights()}
    super.updateMatrixWorld(f)}
}
export function createCarMesh(type,color,opts={}){return new Car(carModel(type,color),color,false,opts||{})}
export function createCarLOD(type,color,opts={}){return new Car(carModel(type,color),color,true,opts||{})}
