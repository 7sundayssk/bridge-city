// CITY LIGHTS. After dark every street lamp, lit shopfront and traffic signal within about 280 m is a real light on every lit material in the city.
// One custom light holds them all: a texture with the lamps, and a texture grid (10 m cells) naming the strongest few that reach each cell. A pixel only ever
// looks at the lamps of its own cell, so hundreds cost about as much as six, and nothing pops because no lamp is ever swapped for another.
// On top: soft glare round each lamp and signal, and the warm dome of light over downtown.
import * as THREE from 'three/webgpu';
import {If,Loop,Fn,attribute,cameraPosition,cameraProjectionMatrix,cameraViewMatrix,cameraWorldMatrix,dot,exp,float,floor,int,ivec2,length,max,mix,normalize,positionGeometry,positionLocal,positionWorld,select,smoothstep,textureLoad,uniform,uv,vec2,vec3,vec4} from 'three/tsl';
import {hash} from '../core/data.js';
import {U,ENV} from './env.js';import {LAMPS} from './scatter.js';import {frameOf,wallsFor} from './arch/walls.js';
import SPEC from '../../data/spec.json';
LAMPS.real=false; // scatter.js keeps its own bulbs off: the lamps are lit here
const {hypot,min,max:mx,floor:fl,ceil,abs,PI}=Math;
const CELL=10,N=64,SLOTS=8,CAP=512,HALOS=760,V=new THREE.Vector3(),M4=new THREE.Matrix4();
const tex=(w,h)=>{const t=new THREE.DataTexture(new Float32Array(w*h*4),w,h,THREE.RGBAFormat,THREE.FloatType);t.minFilter=t.magFilter=THREE.NearestFilter;t.generateMipmaps=false;t.needsUpdate=true;return t};
const tC=tex(N,N*2+CAP*3/N),DL=tC.image.data.subarray(N*N*2*4),org=uniform(new THREE.Vector2(1e6,1e6)),amt=uniform(0);tC.image.data.fill(-1);
// one texture for both (a material has room for 16): rows 0..127 the grid, below it three texels a lamp
// lamp i at the point P: direction to it and how much of it arrives
const lampAt=(i,P)=>{
  const k=i.mul(3),at=j=>{const q=k.add(j);return textureLoad(tC,ivec2(q.mod(N),q.div(N).add(N*2))).toVar()},a=at(0),b=at(1),c=at(2);
  const t=vec2(c.y.negate(),c.x),s=dot(P.xz.sub(a.xz),t).clamp(c.z.negate(),c.z),v=vec3(a.x.add(t.x.mul(s)),a.y,a.z.add(t.y.mul(s))).sub(P).toVar(),d2=dot(v,v).toVar(),dir=v.div(max(d2.sqrt(),.001)).toVar();
  const R2=a.w.mul(a.w),w=d2.div(R2).pow2().oneMinus().clamp(0,1);
  // c.w: 0 lantern, all round. 1 shaded, only below. 2 shopfront or signal, only out from its wall
  const shape=select(c.w.greaterThan(1.5),smoothstep(-.06,.55,dot(dir.xz,c.xy).negate()),mix(float(1),smoothstep(.10,.80,dir.y),c.w.clamp(0,1)));
  return{dir,col:b.rgb.mul(w.mul(w).div(d2.add(R2.mul(.017)))).mul(shape)}};
const eachLamp=(P,max_,fn)=>{const g=floor(P.xz.sub(org).div(CELL)).toVar(),ok=g.x.greaterThanEqual(0).and(g.y.greaterThanEqual(0)).and(g.x.lessThan(N)).and(g.y.lessThan(N));
  If(amt.greaterThan(.01).and(ok),()=>{Loop({start:int(0),end:int(max_),type:'int',condition:'<'},({i})=>{const q=textureLoad(tC,ivec2(int(g.x),int(g.y).add(i.div(4).mul(N)))),k=i.mod(4),id=select(k.equal(0),q.x,select(k.equal(1),q.y,select(k.equal(2),q.z,q.w))).toVar();If(id.greaterThan(-.5),()=>{fn(int(id))})})})};
// light in the air at a world position, for snow, smoke and dust (works in the vertex stage)
export const airLight=(P,n=4)=>Fn(()=>{const o=vec3(0).toVar(),p=vec3(P).toVar();eachLamp(p,n,i=>{o.addAssign(lampAt(i,p).col)});return o.mul(amt)})();
// the lamps near the player, for anything that wants to gather round them (moths)
export const NEAR=[];
class LampsNode extends THREE.AnalyticLightNode{
  static get type(){return'CityLampsNode'}
  setup(builder){
    if(/river|water/.test(builder.material?.name||''))return; // already at the 16 texture limit
    const{lightingModel,reflectedLight,ao}=builder.context,D=vec3(0).toVar(),S=vec3(0).toVar(),P=positionWorld.toVar(),n=[3,6,SLOTS][ENV.quality]??6;
    const occ=ao?float(ao).mul(.85).add(.15).toVar():float(1);
    eachLamp(P,n,i=>{const l=lampAt(i,P);const lightColor=l.col.mul(amt).mul(occ).toVar();
      If(lightColor.r.greaterThan(.002),()=>{lightingModel.direct({lightDirection:cameraViewMatrix.mul(vec4(l.dir,0)).xyz.normalize(),lightColor,lightNode:this,reflectedLight:{directDiffuse:D,directSpecular:S}},builder)})});
    reflectedLight.directDiffuse.addAssign(D);reflectedLight.directSpecular.addAssign(S)}
}
class CityLamps extends THREE.Light{constructor(){super(0xffffff,1);this.name='city lamps';this.matrixAutoUpdate=false}}
CityLamps.prototype._lightNode=LampsNode;
const LIGHT=new CityLamps();
// where the bulbs hang on each kind of lamp (props.js), size of the glare
const BULBS={hlamp:[[-.4,3.62,0,.8],[.4,3.62,0,.8],[0,6.1,0,1]],plamp:[[0,4.42,0,1]],lamp2:[[0,7.5,0,1.15]],lampb:[[0,8.02,-1.8,1.3]],lamp:[[0,9.1,-3.2,1.1]],llamp:[[0,5.15,0,1]],lampt:[[-1.5,7.68,0,1.2],[1.5,7.68,0,1.2]],sqlamp:[[0,4.86,-.18,.9]],shade:[[0,4.62,0,1]],disc:[[0,4.42,0,.9]]};
const GLASS={shop:1,recess:1,doors2:1,arcade:1,entry:1};
// shopfronts: warm bulbs, office white, cold tubes, now and then a neon sign
const WARM=[[1,.60,.28],[1,.72,.44],[1,.86,.68],[.86,.95,1],[1,.66,.36],[.74,.90,1],[1,.80,.56],[1,.26,.30],[.30,.86,1]];
// street lamps: most are warm LED, some whiter, a few old orange sodium ones. Lamps close together are of one kind
const KINDS=[[1,.70,.40],[1,.70,.40],[1,.86,.66],[1,.50,.16],[1,.76,.48],[.94,.97,1]],lampKind=(x,z)=>KINDS[fl(hash(fl(x/70)*131+fl(z/70)*17+5)*KINDS.length)];
export class CityLights{
  constructor(world,scene,opt){this.w=world;this.scene=scene;this.opt=opt;this.fronts=new Map();this.queue=[];this.at=[1e9,1e9];this.ver=-1;this.sigSum=0;this.shops=[];this.k=1;this.dirty=true;scene.add(LIGHT);opt.engine.bounce.world=world;
    this.group=new THREE.Group();this.group.name='city glow';scene.add(this.group);this.buildHalos();this.buildDome()}
  // ---------- glare: a quad per bulb that faces the eye
  buildHalos(){
    const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);
    this.hp=new THREE.InstancedBufferAttribute(new Float32Array(HALOS*4),4).setUsage(THREE.DynamicDrawUsage);this.hc=new THREE.InstancedBufferAttribute(new Float32Array(HALOS*4),4).setUsage(THREE.DynamicDrawUsage);g.setAttribute('hp',this.hp);g.setAttribute('hc',this.hc);g.instanceCount=0;
    const m=new THREE.MeshBasicNodeMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});m.fog=false;const p=attribute('hp','vec4'),c=attribute('hc','vec4').toVarying('vHalo'),e=positionGeometry.xy;
    m.positionNode=Fn(()=>{const v=p.xyz.sub(cameraPosition).toVar(),d=length(v).toVar(),s=p.w.mul(d.mul(.0075).add(.9)),rt=cameraWorldMatrix.mul(vec4(1,0,0,0)).xyz,up=cameraWorldMatrix.mul(vec4(0,1,0,0)).xyz;
      return p.xyz.sub(v.div(max(d,.01)).mul(.35)).add(rt.mul(e.x.mul(s))).add(up.mul(e.y.mul(s).mul(U.snow.mul(.55).add(1))))})();
    const d=positionWorld.sub(cameraPosition).length(),r=length(uv2(e)),glow=exp(r.mul(-7)).mul(.6).add(exp(r.mul(-2.8)).mul(.06)).mul(smoothstep(1,.35,r));
    m.colorNode=c.rgb.mul(glow).mul(amt).mul(smoothstep(1.2,5,d)).mul(smoothstep(900,350,d));m.opacityNode=float(1);
    const o=this.halo=new THREE.Mesh(g,m);o.frustumCulled=false;o.renderOrder=24;o.name='lamp glare';o.castShadow=o.receiveShadow=false;this.group.add(o)}
  // ---------- the light of the city on the air above it
  buildDome(){const m=new THREE.MeshBasicNodeMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.BackSide});m.fog=false;this.city=uniform(new THREE.Vector4(-60,350,1,0));const v=normalize(positionWorld.sub(cameraPosition)),h=max(v.y,0);
    // strongest toward downtown when you stand outside it, all round when you are in it
    const to=this.city.xy.sub(cameraPosition.xz),dist=length(to),side=mix(float(1),smoothstep(-.2,1,dot(normalize(v.xz.add(1e-5)),to.div(max(dist,1)))),smoothstep(300,1800,dist));
    m.colorNode=vec3(.085,.046,.020).mul(exp(h.mul(-5.5))).mul(side).mul(amt).mul(mix(float(1),float(.35),smoothstep(1500,6000,dist)));m.opacityNode=float(1);
    const o=this.dome=new THREE.Mesh(new THREE.SphereGeometry(5200,24,12,0,PI*2,0,PI*.56),m);o.frustumCulled=false;o.renderOrder=-5;o.name='city glow dome';this.group.add(o)}
  // ---------- lit shopfronts: from the photographed fronts where we have them, else the street side of a shop
  frontOf(b){let o=this.fronts.get(b.i);if(o)return o;o=[];this.fronts.set(b.i,o);if(b.k===0||b.k===1||b.skip)return o;const S=SPEC[b.id];let F;
    const add=(W,s0,s1,r)=>{const n=mx(1,Math.round((s1-s0)/9)),l=(s1-s0)/n;for(let i=0;i<n;i++){const s=s0+l*(i+.5),q=hash(b.i*31+i*7+W.i0);if(q>r)continue;const c=WARM[fl(hash(b.i*17+3)*(b.k===3&&S?.faces?.length?WARM.length:5))],e=(.75+q*.6)*min(1,l/3.5);o.push({x:W.x(s,.45),y:b.y0+2.05,z:W.z(s,.45),nx:W.nx,nz:W.nz,half:mx(0,l/2-.5),R:11.5,c:[c[0]*e,c[1]*e,c[2]*e]})}};
    if(S?.faces?.length&&!b.hero){F=frameOf(this.w,b);F.walls.forEach((W,i)=>W.i0=i);for(const f of S.faces){const B=f.ground?.bays;if(!B?.length)continue;const W=(f.wi!==undefined&&F.walls[f.wi]?.dir===f.dir?F.walls[f.wi]:wallsFor(F,f)[0]);if(!W||W.party>.6)continue;const T=B.reduce((s,q)=>s+(q.w||1),0),k=W.L/T;let s=0,a=null;
        const end=()=>{if(a!==null&&s-a>.8)add(W,a,s,.92);a=null};for(const q of B){const w=(q.w||1)*k,lit=GLASS[q.type]||q.type==='door'&&(!q.door||q.door==='glass')||q.type==='window'&&q.w>1.2&&(q.sill??1)<1;if(lit){if(a===null)a=s}else if(w>.7)end();s+=w}end()}}
    else if(!S&&b.k===3&&b.h<40){F=frameOf(this.w,b);const W=F.front;if(W&&W.L>4&&W.party<.6&&(W.street||W.alley===false)){W.i0=0;add(W,.6,W.L-.6,.55)}}
    return o}
  gather(px,pz,all){const w=this.w,l=w.bgrid.box(px-150,px+150,pz-150,pz+150),t=performance.now(),lim=all?120:.7;let miss=false;this.shops.length=0;for(const i of l){const b=w.d.bld[i];let f=this.fronts.get(b.i);if(!f){if(performance.now()-t>lim){miss=true;continue}f=this.frontOf(b)}for(const s of f)this.shops.push(s)}
    const own=this.own||(this.own=[{x:-215.6,y:mx(0,w.terrain(-215,411))+2.2,z:411.6,nx:1,nz:0,half:4.2,R:13,c:[1.25,1.02,.78]}]);for(const s of own)if(abs(s.x-px)<150&&abs(s.z-pz)<150)this.shops.push(s);return miss}
  // ---------- write every lamp and the grid
  fill(px,pz){
    const L=DL,C=tC.image.data,P=this.pools,IM=P.instanceMatrix.array,A=P.geometry.attributes.pa.array;const ox=(fl(px/CELL)-N/2)*CELL,oz=(fl(pz/CELL)-N/2)*CELL;org.value.set(ox,oz);C.fill(-1,0,N*N*8);const W=this.wt||(this.wt=new Float32Array(N*N*SLOTS));W.fill(0);let n=0;NEAR.length=0;
    const put=(x,y,z,R,r,g,b,nx,nz,half,kind,h)=>{if(n>=CAP)return;const i=n++*12,j=i+4,k=i+8;L[i]=x;L[i+1]=y;L[i+2]=z;L[i+3]=R;L[j]=r;L[j+1]=g;L[j+2]=b;L[k]=nx;L[k+1]=nz;L[k+2]=half;L[k+3]=kind;const I=r+g+b,q=R+half,x0=mx(0,fl((x-q-ox)/CELL)),x1=min(N-1,fl((x+q-ox)/CELL)),z0=mx(0,fl((z-q-oz)/CELL)),z1=min(N-1,fl((z+q-oz)/CELL)),id=n-1;
      for(let cz=z0;cz<=z1;cz++)for(let cx=x0;cx<=x1;cx++){const mxx=ox+cx*CELL,mz=oz+cz*CELL,dx=mx(mxx-x,0,x-mxx-CELL),dz=mx(mz-z,0,z-mz-CELL),d2=mx(0,hypot(dx,dz)-half)**2;if(d2>R*R)continue;if(kind===2&&(mxx+CELL/2-x)*nx+(mz+CELL/2-z)*nz<-CELL*.75)continue;const e=I*(1-(d2/(R*R))**2)**2/(d2+h*h*.6+4),c=(cz*N+cx)*SLOTS;let s=SLOTS-1;if(e<=W[c+s])continue;const at=k=>(k<4?cz*N+cx:(cz+N)*N+cx)*4+(k&3);while(s>0&&W[c+s-1]<e){W[c+s]=W[c+s-1];C[at(s)]=C[at(s-1)];s--}W[c+s]=e;C[at(s)]=id}};
    for(let i=0;i<P.count;i++){const m=i*16,a=i*4,x=IM[m+12],y=IM[m+13],z=IM[m+14],h=A[a+1],R=min(27,mx(15,h*3.3)),shade=A[a]>9.6&&h>5.5||A[a]===12?1:.25,E=3.1*h*h*(shade>.5?1.2:1.1),T=lampKind(x,z);
      put(x,y+h-.1,z,R,E*T[0],E*T[1],E*T[2],0,1,0,shade,h);if(NEAR.length<10)NEAR.push([x,y+h,z])}
    for(const s of this.shops){const E=27;put(s.x,s.y,s.z,s.R,s.c[0]*E,s.c[1]*E,s.c[2]*E,s.nx,s.nz,s.half,2,2)}
    this.base=n;this.signals(put);this.count=n;tC.needsUpdate=true}
  // signals throw a little of their colour on the road and the poles
  signals(put){const S=this.lens;if(!S)return;const I=S.instanceMatrix.array,K=S.geometry.attributes.lc.array;for(let i=0;i<S.count;i++){if(K[i*4+3]>.4)continue;const m=i*16,s=hypot(I[m+8],I[m+10])||1,nx=-I[m+8]/s,nz=-I[m+10]/s,E=20;put(I[m+12]+nx*.3,I[m+13],I[m+14]+nz*.3,14,K[i*4]*E,K[i*4+1]*E,K[i*4+2]*E*.8,nx,nz,0,2,4)}}
  sum(){const S=this.lens;if(!S)return 0;const K=S.geometry.attributes.lc.array,I=S.instanceMatrix.array;let s=S.count;for(let i=0;i<S.count;i++)if(K[i*4+3]<.4)s+=(K[i*4]*3+K[i*4+1]*7)*(i+1)+I[i*16+12]*.01;return s}
  fillHalos(){const P=this.hp.array,K=this.hc.array;let n=0;
    for(const[m,B]of this.bulbs){if(!m.visible)continue;const I=m.instanceMatrix.array;for(let i=0;i<m.count;i++)for(const b of B){if(n>=HALOS-80)break;const a=i*16;P[n*4]=I[a]*b[0]+I[a+4]*b[1]+I[a+8]*b[2]+I[a+12];P[n*4+1]=I[a+1]*b[0]+I[a+5]*b[1]+I[a+9]*b[2]+I[a+13];P[n*4+2]=I[a+2]*b[0]+I[a+6]*b[1]+I[a+10]*b[2]+I[a+14];P[n*4+3]=b[3]*1.5;const T=lampKind(P[n*4],P[n*4+2]);K[n*4]=1.5*T[0];K[n*4+1]=1.5*T[1];K[n*4+2]=1.5*T[2];n++}}
    this.lampHalos=n}
  signalHalos(){const P=this.hp.array,K=this.hc.array,S=this.lens;let n=this.lampHalos||0;if(S){const I=S.instanceMatrix.array,A=S.geometry.attributes.lc.array,c=this.eye;for(let i=0;i<S.count&&n<HALOS;i++){if(A[i*4+3]>.4)continue;const a=i*16,s=hypot(I[a+8],I[a+10])||1,dx=c.x-I[a+12],dz=c.z-I[a+14],f=(-I[a+8]*dx-I[a+10]*dz)/(s*(hypot(dx,dz)||1));if(f<.1)continue;const e=min(1,f*1.6)*1.5;P[n*4]=I[a+12];P[n*4+1]=I[a+13];P[n*4+2]=I[a+14];P[n*4+3]=1.05;K[n*4]=A[i*4]*e;K[n*4+1]=A[i*4+1]*e;K[n*4+2]=A[i*4+2]*e;n++}}
    this.halo.geometry.instanceCount=n;this.hp.needsUpdate=this.hc.needsUpdate=true}
  find(){this.pools=this.scene.getObjectByName('lamp pools');if(!this.pools)return false;const G=this.pools.parent;this.lens=G.children.find(o=>o.name==='signal lenses');return true}
  bulbList(){const G=this.pools.parent;this.bulbs=[];for(const o of G.children){const q=/^(\w+?)( far)?\+$/.exec(o.name);if(q&&BULBS[q[1]]&&o.material.name!=='x'&&!this.bulbs.some(b=>b[0].name===o.name))this.bulbs.push([o,BULBS[q[1]]])}}
  update(cam,dt){
    const n=U.night.value;amt.value=THREE.MathUtils.smoothstep(n,.08,.85);const on=amt.value>.01;this.group.visible=on;
    if(!this.pools?.parent&&!this.find())return;this.pools.visible=false;this.moon(on);if(!on)return;
    this.eye=cam.position;const p=cam.position,v=this.pools.instanceMatrix.version,far=hypot(p.x-this.at[0],p.z-this.at[1])>30;
    if(v!==this.ver||far||this.miss){const first=this.ver<0||hypot(p.x-this.at[0],p.z-this.at[1])>120;this.ver=v;this.at=[p.x,p.z];this.miss=this.gather(p.x,p.z,first);this.fill(p.x,p.z);this.bulbList();this.fillHalos();this.sigSum=this.sum();
      let q=0;for(let i=0;i<this.pools.count;i++){const m=i*16,I=this.pools.instanceMatrix.array;if(hypot(I[m+12]-p.x,I[m+14]-p.z)<130)q++}this.lit=min(1,q/22)}
    this.tick=(this.tick||0)+1;if(this.tick%6===0){const s=this.sum();if(s!==this.sigSum){this.sigSum=s;this.fill(p.x,p.z)}}
    if(this.tick%3===0||this.halo.geometry.instanceCount===0)this.signalHalos()}
  // among street lamps the eye stops down and moonlight all but disappears; out of town it keeps its full strength
  moon(on){const s=this.opt.engine?.sun;if(!s)return;if(s.intensity!==this.set)this.raw=s.intensity;const t=on?1-.78*(this.lit||0)*amt.value:1;this.k+=(t-this.k)*(this.moved?.05:1);this.moved=true;s.intensity=this.set=this.raw*this.k}
  dispose(){LIGHT.removeFromParent();this.group.removeFromParent();for(const o of this.group.children){o.geometry.dispose();o.material.dispose()}}
}
function uv2(e){return e.toVarying('vHaloUv')}
