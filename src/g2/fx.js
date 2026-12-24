// EFFECTS. Snow, seed fluff, motes and insects round the camera, leaves coming down under the elms, moths at the lamps, and everything a car throws up:
// tyre smoke, sparks, exhaust, dust, powder, splashes. The particle engine is Meewasin X's (mx/gfx/fx.js); this file fits it to Bridge City and its nights.
// emit(kind,pos,vel,count,{size,spread,life,color}) with kind = smoke spark exhaust dust dirt powder splash confetti ice. Looks only: nothing here touches the game.
import * as THREE from 'three/webgpu';
import {Fn,If,attribute,cameraPosition,cameraViewMatrix,cameraWorldMatrix,cos,cross,float,fract,length,max,mix,normalize,positionGeometry,positionPrevious,positionWorld,sin,smoothstep,step,uniform,Discard,varyingProperty,uniformArray,varying,vec2,vec3,vec4,abs,faceDirection} from 'three/tsl';
import {FX as Particles} from './mx/gfx/fx.js';
import {U,ENV} from './env.js';import {airLight,NEAR} from './citylights.js';import {obbOf} from './arch/walls.js';
const R=Math.random,{hypot,sin:ms,cos:mc,max:mx,min}=Math,P=new THREE.Vector3(),W=new THREE.Vector3(),O={};
export class FX extends Particles{
  constructor(world,scene,opt){
    let y0=0;const camera=opt.engine?.camera||new THREE.PerspectiveCamera();
    super({quality:ENV.quality,scene,camera,renderer:opt.renderer,season:ENV.season,sun:U.sunDir.value,world:{height:(x,z)=>world.heightAt(x,z,y0)}});
    this.level=y=>{y0=y+.6};this.w=world;this.cam=camera;this.skyDay=this.u.sky.value.clone();this.gndDay=this.u.gnd.value.clone();this.acc=new WeakMap();this.scan=0;this.trees=0;
    // at night the lamps light what is in the air
    const lamp=varying(airLight(positionWorld,4)),w=ENV.season==='winter';
    for(const o of this.amb[ENV.season]||[])if(o.material.name!=='fx-glitter')o.material.colorNode=o.material.colorNode.add(lamp.mul(w?.34:.2));
    // nothing falls or drifts inside the shop you can walk into: its building's own box is cut out of the air, so snow still falls beyond the glass
    this.rA=uniform(new THREE.Vector4(1e6,1e6,1,0));this.rB=uniform(new THREE.Vector4(1,1,0,0));this.rm=null;const q=positionWorld.xz.sub(this.rA.xy),out=max(max(abs(q.x.mul(this.rA.z).add(q.y.mul(this.rA.w))).sub(this.rB.x),abs(q.y.mul(this.rA.z).sub(q.x.mul(this.rA.w))).sub(this.rB.y)),max(positionWorld.y.sub(this.rB.w),this.rB.z.sub(positionWorld.y)));
    for(const o of this.amb[ENV.season]||[])o.material.opacityNode=o.material.opacityNode.mul(step(0,out));
    for(const o of[this.puffs.m,this.chunks.m])o.material.colorNode=o.material.colorNode.add(lamp.mul(.16));
    if(!w)this.leaves(world);this.moths(w)}
  // snow off a wheel: many thin puffs that grow and fade, plus a few grains. Big bursts (a crash, a jump) keep the thick Meewasin X powder
  _powder(x,y,z,vx,vy,vz,sp,n,cnt,S,Z,L,col,G){if(cnt>3)return super._powder(x,y,z,vx,vy,vz,sp,n,cnt,S,Z,L,col,G);const c=this._col(col,[.90,.93,.975]),r=(a,b)=>a+(b-a)*R();
    for(let i=0;i<Math.max(1,n)*3;i++){const a=R()*6.283,q=r(.1,.55);this._puff(x+mc(a)*.12,y+r(0,.10),z+ms(a)*.12,vx*r(.3,1)+mc(a)*q,r(.25,.95),vz*r(.3,1)+ms(a)*q,r(.55,1.25)*(L||1),c,r(.17,.30),r(.14,.26),r(.9,2.0),r(1.2,2.2),.35,0,0,0,.35,.6)}
    for(let i=0;i<5;i++){const a=R()*6.283,q=r(.2,1.1),b=R();this._chunk(x,y+.03,z,vx*r(.4,1.2)+mc(a)*q,r(.4,1.7),vz*r(.4,1.2)+ms(a)*q,r(.5,1.2),c,1,.005+.014*b*b*b,.4,9.8,0,.8)}}
  // ---------- what floats in summer: cottonwood fluff in thin wisps, a few insects, dust in the low sun. Small, soft, never near the lens, never high above the ground
  _summer(){const u=this.u,m=this._base(new THREE.MeshBasicNodeMaterial(),'summer'),s=attribute('s','vec4'),V=varyingProperty('vec4','fU'),A=varyingProperty('float','fA');this.gyA=uniform(0); // <.2 fluff, <.26 insects, rest motes
    m.positionNode=Fn(()=>{const q=positionGeometry.xy,l=s.w,seed=fract(s.x.mul(91.7).add(s.y.mul(37.1))).toVar(),fl=step(l,.2).toVar(),mo=step(.26,l).toVar(),T=u.t.add(seed.mul(80)),box=mix(mix(float(20),float(12),mo),float(26),fl).toVar();
      const flo=u.drift.mul(seed.mul(.6).add(.5)).add(vec3(sin(T.mul(.7)),sin(T.mul(.53)).mul(.8).add(u.t.mul(-.07)),cos(T.mul(.61))).mul(.5)),bug=vec3(sin(T.mul(2.3)).add(sin(T.mul(5.9)).mul(.4)),sin(T.mul(3.7)).mul(.45).add(sin(T.mul(9.1)).mul(.12)),cos(T.mul(2.9)).add(cos(T.mul(7.3)).mul(.35))).mul(.8),dst=u.drift.mul(.3).add(vec3(sin(T.mul(.4)),sin(T.mul(.33)),cos(T.mul(.47))).mul(.3));
      const p=this._wrap(s.xyz,vec3(box),mix(mix(bug,dst,mo),flo,fl)).toVar(),d=max(cameraViewMatrix.mul(vec4(p,1)).z.negate(),.05).toVar(),r0=mix(mix(float(.007),float(.0035),mo),seed.mul(.007).add(.006),fl),size=max(r0,d.mul(u.pix).mul(.9)).toVar(),k=r0.div(size);
      A.assign(k.mul(k).mul(mix(1,.75,fl)).mul(smoothstep(.5,.34,length(p.sub(cameraPosition)).div(box))).mul(smoothstep(mix(float(1),float(2),fl),mix(float(1.8),float(3.6),fl),length(p.sub(cameraPosition)))).mul(smoothstep(25,14,p.y.sub(this.gyA))).mul(step(fract(seed.mul(7.7)),u.amount.mul(mix(1,.6,fl)))));
      V.assign(vec4(q,fl,mo));size.mulAssign(step(.01,A));const rt=cameraWorldMatrix.mul(vec4(1,0,0,0)).xyz,up=cameraWorldMatrix.mul(vec4(0,1,0,0)).xyz,an=seed.mul(60).add(u.t.mul(seed.sub(.5))),c=cos(an),n=sin(an),P=p.add(rt.mul(q.x.mul(c).sub(q.y.mul(n)).mul(size))).add(up.mul(q.x.mul(n).add(q.y.mul(c)).mul(size))).toVar();positionPrevious.assign(P);return P})();
    const F=Fn(()=>{const r=length(V.xy),mu=max(normalize(positionWorld.sub(cameraPosition)).dot(u.sun),0),fw=mu.mul(mu).mul(mu).mul(mu).toVar(),al=smoothstep(1,0,r).mul(A).mul(mix(1,fw.mul(1.5).add(.14),V.w)).toVar();If(al.lessThan(.01),()=>{Discard()});
      return vec4(mix(mix(mix(vec3(.03,.025,.02),u.sunC.mul(1.3),fw.mul(.8)),u.sunC.mul(vec3(1.2,1,.7)).mul(fw.mul(2).add(.4)),V.w),u.sunC.mul(fw.mul(1.8).add(.4)).add(u.sky.mul(.45)),V.z),al)})();m.colorNode=F.rgb;m.opacityNode=F.a;return this._amb(Math.round(2600*this.sc),m,30)}
  emit(kind,pos,vel,n,o){this.level(pos.y);super.emit(kind,pos,vel,n,o)}
  // ---------- leaves: a few at a time, tumbling and side-slipping, only where big trees stand
  leaves(world){
    const n=[40,120,240][ENV.quality],g=new THREE.InstancedBufferGeometry(),a=.5,p=[0,0,-1,-a,.14,-.1,0,0,1,a,.14,-.1];g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(p),3));g.setIndex([0,1,2,0,2,3]);
    const s=new Float32Array(n*4);for(let i=0;i<s.length;i++)s[i]=R();g.setAttribute('s',new THREE.InstancedBufferAttribute(s,4));g.instanceCount=n;
    const m=new THREE.MeshStandardNodeMaterial({side:THREE.DoubleSide,roughness:.62}),q=attribute('s','vec4'),T=U.time.add(q.w.mul(90)),gy=this.gy=uniform(0),am=this.leafAmt=uniform(0),box=vec3(26,8.5,26);
    const roll=(v,x,y)=>{const cx=cos(x),sx=sin(x),cy=cos(y),sy=sin(y),b=vec3(v.x,v.y.mul(cx).sub(v.z.mul(sx)),v.y.mul(sx).add(v.z.mul(cx)));return vec3(b.x.mul(cy).add(b.z.mul(sy)),b.y,b.z.mul(cy).sub(b.x.mul(sy)))};
    const an=T.mul(q.x.mul(1.6).add(1.1)).add(sin(T.mul(1.9)).mul(.9)),bn=T.mul(q.y.sub(.5).mul(2.4)).add(q.z.mul(6.3));
    m.positionNode=Fn(()=>{const fall=fract(q.y.sub(T.mul(q.z.mul(.05).add(.075)))),sw=sin(T.mul(1.7).add(q.x.mul(40)));
      const drift=vec2(U.wind.x,U.wind.z).mul(T.mul(1.1)).add(vec2(sw,cos(T.mul(1.3).add(q.z.mul(30)))).mul(.55)),h=q.xz.mul(26).add(drift).sub(cameraPosition.xz).div(26).add(.5);const c=fract(h).sub(.5).mul(26).add(cameraPosition.xz);
      const p=vec3(c.x,gy.add(fall.mul(box.y)).add(.03),c.y),d=length(p.sub(cameraPosition)),size=max(q.x.mul(.022).add(.058),d.mul(.0011)).mul(step(q.w,am)).mul(smoothstep(13,9.5,d)).mul(smoothstep(.5,1.2,d));
      const P=p.add(roll(positionGeometry,an,bn).mul(size)).toVar();positionPrevious.assign(P);return P})();
    m.normalNode=normalize(cameraViewMatrix.mul(vec4(roll(vec3(positionGeometry.x.sign().mul(-.27),1,0),an,bn),0)).xyz).mul(faceDirection);
    m.colorNode=mix(mix(vec3(.12,.19,.035),vec3(.42,.33,.06),smoothstep(.15,.6,q.x)),vec3(.23,.11,.035),smoothstep(.82,.95,q.x));m.emissiveNode=m.colorNode.mul(U.sunCol).mul(.22).mul(U.night.oneMinus());
    const o=this.leaf=new THREE.Mesh(g,m);o.frustumCulled=false;o.name='falling leaves';o.castShadow=false;o.receiveShadow=true;this.group.add(o);
    const G=this.tg=new Map();for(const t of world.d.trees||[]){const k=Math.floor(t[0]/24)+','+Math.floor(t[1]/24);G.set(k,(G.get(k)||0)+1)}}
  // ---------- moths, or in winter a sparkle of frost, at the lamps nearest the player
  moths(w){
    const L=this.lampPos=Array.from({length:8},()=>new THREE.Vector4(0,-999,0,0)),A=uniformArray(L,'vec4'),n=8*[4,8,12][ENV.quality],g=new THREE.InstancedBufferGeometry();g.setAttribute('position',this.quad.attributes.position);g.setIndex(this.quad.index);const s=new Float32Array(n*4);for(let i=0;i<n;i++){s[i*4]=R();s[i*4+1]=R();s[i*4+2]=R();s[i*4+3]=i%8}g.setAttribute('s',new THREE.InstancedBufferAttribute(s,4));g.instanceCount=n;
    const m=new THREE.MeshBasicNodeMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});m.fog=false;const q=attribute('s','vec4'),T=U.time.mul(w?.25:1).add(q.x.mul(70)),r=q.y.mul(.75).add(.22);
    m.positionNode=Fn(()=>{const c=A.element(q.w.toInt()),f=T.mul(q.z.mul(3).add(2.2)),p=c.xyz.add(vec3(sin(f).add(sin(f.mul(2.7)).mul(.35)),sin(f.mul(1.31)).mul(.6).sub(.1),cos(f.mul(.87)).add(cos(f.mul(3.1)).mul(.3))).mul(r)),d=length(p.sub(cameraPosition)),z=max(float(w?.006:.013),d.mul(.0009)).mul(smoothstep(60,30,d)),e=positionGeometry.xy,fl=w?float(1):abs(sin(U.time.mul(38).add(q.x.mul(50)))).mul(.6).add(.4);
      return p.add(cameraWorldMatrix.mul(vec4(1,0,0,0)).xyz.mul(e.x.mul(z).mul(fl))).add(cameraWorldMatrix.mul(vec4(0,1,0,0)).xyz.mul(e.y.mul(z)))})();
    m.colorNode=vec3(1,.78,.48).mul(smoothstep(1,.2,length(varying(positionGeometry.xy)))).mul(w?1.3:.9);m.opacityNode=float(1);
    const o=this.moth=new THREE.Mesh(g,m);o.frustumCulled=false;o.renderOrder=25;o.name='moths';o.visible=false;this.group.add(o)}
  update(dt){
    const n=U.night.value,k=1-n,u=this.u,w=ENV.season==='winter';u.sky.value.copy(this.skyDay).multiplyScalar(mx(.035,k));u.gnd.value.copy(this.gndDay).multiplyScalar(mx(.03,k));
    // snow comes and goes over a few minutes; fluff and insects are thin in the city
    const t=this.t;u.amount.value=w?.62+.28*ms(t*.021+1)+.1*ms(t*.057):.3*mx(.25,k);
    if(this.leaf&&(this.scan-=dt)<0){this.scan=.7;const c=this.cam.position,i=Math.floor(c.x/24),j=Math.floor(c.z/24);let q=0;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)q+=this.tg.get((i+a)+','+(j+b))||0;this.trees=min(1,q/9+(ELMS.has(this.w.placeName(c.x,c.z))?.7:0));this.gyT=this.w.terrain(c.x,c.z)}
    if(this.leaf){this.leafAmt.value+=(this.trees*.75-this.leafAmt.value)*min(1,dt*.8);this.gy.value=this.gyT||0;this.leaf.visible=this.leafAmt.value>.02&&this.cam.position.y<(this.gyT||0)+30}
    this.moth.visible=n>.5&&NEAR.length>0;if(this.moth.visible)for(let i=0;i<8;i++){const l=NEAR[i];l?this.lampPos[i].set(l[0],l[1]-.1,l[2],1):this.lampPos[i].set(0,-999,0,0)}
    const c=this.cam.position,rm=this.w.room;if(rm!==this.rm){this.rm=rm;const b=rm?.b,o=b&&obbOf(b.ring);if(o){this.rA.value.set(o.cx,o.cz,o.ax,o.az);this.rB.value.set(o.w/2-.12,o.d/2-.12,b.y0-1,b.y0+b.h)}else this.rB.value.set(1,1,0,0)}
    if(!w){if((this.gyN=(this.gyN||0)-dt)<0){this.gyN=.3;this.gyA.value=this.w.terrain(c.x,c.z)}for(const o of this.amb.summer||[])o.visible=c.y<this.gyA.value+38}
    super.update(dt);if(this.lightT===1)u.sunC.value.multiplyScalar(.6)} // nothing in the air casts or takes shadow, so it gets the light of a half-shaded street
  // ---------- called once a frame with every live car: breath of cold exhaust, dust off the road, powder, water
  cars(dt,list,own){
    const c=this.cam.position,w=ENV.season==='winter';const one=v=>{if(!v?.pos||!v.spec||v.wrecked)return;const dx=v.pos.x-c.x,dz=v.pos.z-c.z,d=dx*dx+dz*dz;if(d>3600)return;const sp=v.speed||0,s=ms(v.heading),k=mc(v.heading),L=v.spec.length*.5,a=this.acc.get(v)||[0,0,99];this.acc.set(v,a);a[2]=v===own||abs_(sp)>.3?0:a[2]+dt; /* parked cars are cold: an engine runs on for 40 s after it last moved */const bike=v.spec.track<.5;
      if(!bike&&a[2]<40&&(w||v===own)&&v.grounded!==false){a[0]+=dt*(w?(abs_(sp)<3?15:9):abs_(sp)<1?0:4)*(d>900?.5:1);if(a[0]>1){a[0]=0;const q=v.spec.track*.3;P.set(v.pos.x-s*L+k*q,v.pos.y+.3,v.pos.z+k*L+s*q);W.set(v.vel.x*.35-s*.9,.12,v.vel.z*.35+k*.9);O.size=w?.2:.1;O.life=w?1.1:.6;O.spread=.18;O.color=undefined;this.emit('exhaust',P,W,1,O)}}
      if(abs_(sp)>5&&v.grounded!==false){a[1]+=dt*min(26,abs_(sp)*1.1);if(a[1]>1){a[1]=0;const f=this.w.surfaceAt(v.pos.x,v.pos.z,v.pos.y),kind=f==='water'?'splash':w?(f==='road'?abs_(sp)>11?'powder':null:'powder'):f==='road'||f==='sidewalk'||f==='lane'||f==='parking'?null:'dust';
        if(kind){const q=(R()-.5)*v.spec.track;P.set(v.pos.x-s*L*.8+k*q,v.pos.y+.08,v.pos.z+k*L*.8+s*q);W.set(v.vel.x*.28,.35,v.vel.z*.28);O.size=kind==='splash'?.8:kind==='powder'?.42:.6;O.life=.8;O.spread=undefined;O.color=undefined;this.emit(kind,P,W,kind==='splash'?3:1,O)}}}};
    if(own)one(own);if(list)for(let i=0;i<list.length;i++)if(list[i]!==own)one(list[i])}
  tyre(x,y,z,dx,dy,dz){P.set(x,y,z);W.set(dx,dy*.7,dz);O.size=.5;O.life=.7;O.spread=.35;O.color=ENV.season==='winter'?0xc3cad3:0x8d8d92;this.emit(ENV.season==='winter'?'powder':'smoke',P,W,1,O)}
  spark(x,y,z,dx,dy,dz){this.level(y);this._ground(x,y,z);this.ox=x;this.oz=z;
    for(let i=0;i<2;i++){const a=dx+(R()-.5)*2.4,b=Math.abs(dy+(R()-.3)*2.4),c=dz+(R()-.5)*2.4,l=.25+R()*.6,h=R();this.sparks.put(x,y+.02,z,this.t,a,b,c,l,1,.52,.16,1,.007+.006*R(),0,.5,9.8,this._hit(x,y+.02,z,a,b,c,.5,9.8,l),0,9+R()*17,.026+.02*h,0,0,0)}
    if(R()<.08)this.sparks.put(x,y,z,this.t,0,0,0,.08,1,.6,.25,1,.12,.26,1,0,1e3,2,4,0,0,0,0)}
}
const abs_=Math.abs,ELMS=new Set(['City Park','Nutana','Varsity View','Caswell Hill','North Park','Buena Vista']);
