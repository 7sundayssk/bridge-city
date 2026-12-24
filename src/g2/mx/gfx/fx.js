// MEEWASIN X effects. Every particle is closed-form motion with linear drag evaluated in the vertex shader from its spawn data;
// the CPU only writes new particles into ring buffers. At most 8 draw calls: puffs, chunks, sparks, confetti, tracks, weather, glitter.
import * as THREE from 'three/webgpu';
import {Fn,If,Discard,float,vec2,vec3,vec4,uniform,attribute,varyingProperty,texture,mix,smoothstep,clamp,max,min,exp,sin,cos,pow,abs,dot,cross,normalize,length,fract,floor,step,select,sign,sqrt,
 positionGeometry,positionPrevious,positionView,positionWorld,cameraWorldMatrix,cameraViewMatrix,cameraPosition,cameraNear,cameraFar,viewportLinearDepth,instanceIndex,dFdx,dFdy,faceDirection} from 'three/tsl';
import {puffAtlas,noiseTex} from './fx-tex.js';
const R=Math.random,rr=(a,b)=>a+(b-a)*R(),TAU=Math.PI*2;
const V=new THREE.Vector3(),V2=new THREE.Vector3(),C=new THREE.Color(),D=[0,0,0];
function dir(){const z=R()*2-1,a=R()*TAU,s=Math.sqrt(1-z*z);D[0]=s*Math.cos(a);D[1]=z;D[2]=s*Math.sin(a);return D}
const STR=24;
class Pool{ // instanced quads fed by one interleaved ring buffer
 constructor(n,geo){this.n=n;this.head=0;this.from=0;this.dirty=0;this.dead=-1;this.d=new Float32Array(n*STR);for(let i=0;i<n;i++){this.d[i*STR+3]=-1e4;this.d[i*STR+7]=1}
  this.b=new THREE.InstancedInterleavedBuffer(this.d,STR,1);const g=this.geo=new THREE.InstancedBufferGeometry();g.setAttribute('position',geo.attributes.position);g.setIndex(geo.index);if(geo.attributes.normal)g.setAttribute('normal',geo.attributes.normal);
  for(let i=0;i<STR/4;i++)g.setAttribute('a'+i,new THREE.InterleavedBufferAttribute(this.b,4,i*4));g.instanceCount=n;this.r0={start:0,count:0};this.r1={start:0,count:0};this.r2={start:0,count:0}}
 mesh(m,order){const o=this.m=new THREE.Mesh(this.geo,m);o.frustumCulled=false;o.renderOrder=order;o.visible=false;o.castShadow=o.receiveShadow=false;return o}
 put(px,py,pz,t0,vx,vy,vz,life,r,g,b,a,s0,s1,drag,grav,gnd,type,glow,st,turb,wind,lag,seed){const d=this.d,o=this.head*STR;
  d[o]=px;d[o+1]=py;d[o+2]=pz;d[o+3]=t0;d[o+4]=vx;d[o+5]=vy;d[o+6]=vz;d[o+7]=life;d[o+8]=r;d[o+9]=g;d[o+10]=b;d[o+11]=a;d[o+12]=s0;d[o+13]=s1;d[o+14]=drag;d[o+15]=grav;
  d[o+16]=seed===undefined?R():seed;d[o+17]=gnd;d[o+18]=type;d[o+19]=glow;d[o+20]=st;d[o+21]=turb;d[o+22]=wind;d[o+23]=lag;
  this.head=(this.head+1)%this.n;if(this.dirty<this.n)this.dirty++;const e=t0+life;if(e>this.dead)this.dead=e}
 flush(t){const live=t<this.dead;this.m.visible=live;if(!this.dirty)return;const u=this.b.updateRanges,n=this.n,s=(this.head-this.dirty+n)%n;
  if(u.length||this.dirty>=n)u.length=0,this.full=true;
  if(this.dirty<n&&!this.full){if(s+this.dirty<=n){this.r0.start=s*STR;this.r0.count=this.dirty*STR;u.push(this.r0)}else{this.r1.start=s*STR;this.r1.count=(n-s)*STR;this.r2.start=0;this.r2.count=(this.dirty-n+s)*STR;u.push(this.r2,this.r1)}}
  this.full=false;this.b.needsUpdate=true;this.dirty=0}
}
const quad=()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);return g};
// snow/dirt chunk height above the ground plane at age t
const yAt=(y0,vy,k,g,t)=>{const vt=-g/k;return y0+vt*t+(vy-vt)*(1-Math.exp(-k*t))/k};

export class FX{
 constructor(ctx){this.ctx=ctx;const q=this.q=ctx.quality??2,sc=[.35,.65,1][q];this.sc=sc;this.t=0;this.noise=noiseTex();[this.atA,this.atB]=puffAtlas(q?96:64,q?28:20);
  const u=this.u={t:uniform(0),pt:uniform(0),dt:uniform(1/60),sun:uniform(new THREE.Vector3(0,1,0)),sunC:uniform(new THREE.Vector3(2,1.4,.8)),sky:uniform(new THREE.Vector3(.3,.4,.6)),gnd:uniform(new THREE.Vector3(.3,.3,.33)),wind:uniform(new THREE.Vector3(1.1,0,.5)),pix:uniform(.001),cam:uniform(new THREE.Vector3()),amount:uniform(1),drift:uniform(new THREE.Vector3()),trail:uniform(0)};
  this.group=new THREE.Group();this.group.name='fx';ctx.scene.add(this.group);const Q=quad();this.quad=Q;
  this.puffs=new Pool(Math.round(3600*sc),Q);this.chunks=new Pool(Math.round(9000*sc),Q);this.sparks=new Pool(Math.round(7000*sc),Q);this.conf=new Pool(Math.round(2400*sc),Q);this.tracks=new Pool(Math.round(3600*Math.max(.5,sc)),Q);
  this.group.add(this.tracks.mesh(this._trackMat(),1),this.conf.mesh(this._confMat(),0),this.puffs.mesh(this._puffMat(),20),this.chunks.mesh(this._chunkMat(),21),this.sparks.mesh(this._sparkMat(),22));
  this.trails=new Map();this.jets=Array.from({length:12},()=>({x:0,y:0,z:0,h:0,until:-1,acc:0}));this.shells=Array.from({length:24},()=>({on:false,x:0,y:0,z:0,at:0,r:1,g:1,b:1,type:0}));
  this.lights=null;this.lightT=0;this.lastCam=new THREE.Vector3(1e9,0,0);this.season=null;this.amb={};this._season(ctx.season||'winter')}

 _base(m,name){m.name='fx-'+name;m.transparent=true;m.depthWrite=false;m.side=THREE.DoubleSide;
  // the normal buffer is overwritten, not blended: write back the normal of the opaque surface behind (rebuilt from depth) so AO stays right
  let up=cameraViewMatrix.mul(vec4(0,1,0,0)).xyz;
  if(this.q>0){const P=positionView.mul(this._sceneZ().div(positionView.z.negate())),n=cross(dFdx(P),dFdy(P)),l=length(n);up=select(l.greaterThan(1e-7),n.mul(sign(dot(n,P)).negate()).div(max(l,1e-7)),up)}
  m.setupNormal=()=>up;return m}
 _sceneZ(){return viewportLinearDepth.mul(cameraFar.sub(cameraNear)).add(cameraNear)}
 _attr(){return[0,1,2,3,4,5].map(i=>attribute('a'+i,'vec4'))}
 _pos(a,age,k){const vt=vec3(this.u.wind.x.mul(a[5].z),a[3].w.negate().div(k),this.u.wind.z.mul(a[5].z));const e=exp(k.mul(age).negate());return{p:a[0].xyz.add(vt.mul(age)).add(a[1].xyz.sub(vt).mul(float(1).sub(e).div(k))),v:vt.add(a[1].xyz.sub(vt).mul(e))}}

 // ---------- volumetric puffs
 _puffMat(){const u=this.u,a=this._attr(),m=this._base(new THREE.MeshBasicNodeMaterial(),'puff');
  const vUv=varyingProperty('vec4','fUv'),vL=varyingProperty('vec4','fL'),vC=varyingProperty('vec4','fC'),vX=varyingProperty('vec4','fX'),vS=varyingProperty('vec2','fS');
  m.positionNode=Fn(()=>{const q=positionGeometry.xy,age=u.t.sub(a[0].w).toVar(),t=age.div(a[1].w).toVar(),k=max(a[3].z,.01);
   const alive=step(0,t).mul(step(t,1));const seed=a[4].x,ph=vec3(seed.mul(61),seed.mul(173),seed.mul(97));
   const size=mix(a[3].x,a[3].y,float(1).sub(pow(float(1).sub(clamp(t,0,1)),2.4))).mul(alive).toVar();
   const at=(g)=>{const s=this._pos(a,g,k);const w=sin(vec3(g.mul(1.3),g.mul(1.1),g.mul(1.5)).add(ph)).mul(a[5].y).mul(g.mul(.6).min(1.6));const p=s.p.add(w).toVar();const fl=a[4].y.add(size.mul(.5));p.y.assign(max(p.y,mix(fl,p.y,.12)));return{p,v:s.v}};
   const s=at(age),s0=at(age.sub(u.dt));
   const rt=cameraWorldMatrix.mul(vec4(1,0,0,0)).xyz,up=cameraWorldMatrix.mul(vec4(0,1,0,0)).xyz;
   const vs=vec2(dot(s.v,rt),dot(s.v,up)).toVar(),sp=length(vs).toVar();const ang=seed.mul(TAU).add(age.mul(seed.sub(.5)).mul(.9)).toVar();
   const al=vs.div(max(sp,.001));const st=a[5].x.mul(clamp(sp.mul(.12),0,1.6)).toVar();
   const cs=mix(vec2(cos(ang),sin(ang)),al,step(.001,a[5].x)).toVar();
   const e=q.mul(vec2(size.mul(st.add(1)),size)).toVar(),o=vec2(e.x.mul(cs.x).sub(e.y.mul(cs.y)),e.x.mul(cs.y).add(e.y.mul(cs.x)));
   const off=rt.mul(o.x).add(up.mul(o.y)).toVar(),L=cameraViewMatrix.mul(vec4(u.sun,0)).xyz.toVar();
   vL.assign(vec4(L.x.mul(cs.x).add(L.y.mul(cs.y)),L.y.mul(cs.x).sub(L.x.mul(cs.y)),L.z,t));
   const v=floor(fract(seed.mul(37.7)).mul(4)).add(a[4].z.mod(2).mul(4));vUv.assign(vec4(q,v.mod(4),floor(v.div(4))));vC.assign(a[2]);vS.assign(vec2(size,a[4].y));
   // up vector in sprite space for sky/ground ambient, glow, seed
   const U=cameraViewMatrix.mul(vec4(0,1,0,0)).xyz;vX.assign(vec4(U.x.mul(cs.x).add(U.y.mul(cs.y)),U.y.mul(cs.x).sub(U.x.mul(cs.y)),a[4].w,seed));
   positionPrevious.assign(s0.p.add(off));return s.p.add(off)})();
  const F=Fn(()=>{const q=vUv.xy,t=vL.w,seed=vX.w;const uv=q.mul(.5).add(.5).clamp(.01,.99).add(vUv.zw).div(vec2(4,2)).toVar();
   const n=texture(this.noise,q.mul(.21).add(vec2(seed.mul(7.3),seed.mul(3.1).sub(t.mul(.09))))),n2=texture(this.noise,q.mul(.62).add(vec2(seed.mul(1.7).add(t.mul(.05)),seed.mul(9.1))));
   const duv=n.xy.sub(.45).mul(.022);const A=texture(this.atA,uv.add(duv)),B=texture(this.atB,uv.add(duv)).toVar();
   const er=pow(t,1.3).mul(.62).add(.05),dn=B.z.mul(n.x.mul(.75).add(n2.x.mul(.55)).add(.18));const thk=smoothstep(.31,.42,vC.w);let al=smoothstep(er,er.add(mix(1.5,.42,thk)),dn).mul(smoothstep(1,mix(0,.45,thk),length(q)));
   al=al.mul(clamp(t.mul(14),0,1)).mul(pow(float(1).sub(t),.9)).mul(vC.w).toVar();
   const dist=positionView.z.negate();
   if(this.q>0){const sz=this._sceneZ();al.mulAssign(smoothstep(0,1,sz.sub(dist).div(vS.x.mul(.75).add(.12)).add(n2.x.sub(.5).mul(.35))))}
   else al.mulAssign(smoothstep(0,.55,positionWorld.y.sub(vS.y).div(vS.x).add(n2.x.sub(.5).mul(.3))))
   al.mulAssign(smoothstep(.35,2.2,dist).mul(mix(.2,1,smoothstep(4,15,dist))));If(al.lessThan(.012),()=>{Discard()});
   const L=vL.xyz,w=L.mul(L);const li=w.x.mul(select(L.x.greaterThan(0),A.x,A.y)).add(w.y.mul(select(L.y.greaterThan(0),A.z,A.w))).add(w.z.mul(select(L.z.greaterThan(0),B.x,B.y))).toVar();
   const mu=dot(normalize(positionWorld.sub(cameraPosition)),u.sun),fw=pow(clamp(mu,0,1),7);
   const lum=dot(vC.xyz,vec3(.33)),ms=clamp(lum,0,1);const detail=n2.x.sub(.5).mul(.5).add(1);
   const lit=mix(li,pow(max(li,.001),mix(1.05,.45,smoothstep(-.6,.5,mu))).mul(1.12),ms).mul(detail);const sc=mix(u.sunC,vec3(dot(u.sunC,vec3(.4,.45,.15))),ms.mul(.62));
   const thin=float(1).sub(B.z.mul(.75));const phase=float(1.08).add(fw.mul(thin.mul(4.2).add(.75))).add(max(mu,0).mul(.25)).add(max(mu.negate(),0).mul(.75));
   const U=vX.xy,topv=select(U.y.greaterThan(0),A.z,A.w).mul(abs(U.y)).add(select(U.x.greaterThan(0),A.x,A.y).mul(float(1).sub(abs(U.y)))),bot=select(U.y.greaterThan(0),A.w,A.z);
   const amb=u.sky.mul(topv.mul(.75).add(.18)).add(u.gnd.mul(bot.mul(.45)));
   const col=vC.xyz.mul(sc.mul(lit).mul(phase).add(amb)).toVar();
   // fire: density and age drive a blackbody-like ramp
   const h=clamp(dn.mul(1.7).mul(n2.x.mul(1.1).add(.45)).sub(t.mul(1.05)),0,1),fire=mix(vec3(1.5,.16,.006),vec3(3.5,1.35,.16),smoothstep(.38,1,h)).mul(pow(h,1.25)).mul(1.15);
   col.addAssign(fire.mul(vX.z));return vec4(col,al)})();
  m.colorNode=F.rgb;m.opacityNode=F.a;return m}

 // ---------- chunks: 0 snow clump, 1 ice shard, 2 dirt clod, 3 droplet
 _chunkMat(){const u=this.u,a=this._attr(),m=this._base(new THREE.MeshBasicNodeMaterial(),'chunk');
  const vUv=varyingProperty('vec4','cUv'),vL=varyingProperty('vec4','cL'),vC=varyingProperty('vec4','cC'),vX=varyingProperty('vec4','cX');
  m.positionNode=Fn(()=>{const q=positionGeometry.xy,age=u.t.sub(a[0].w).toVar(),t=age.div(a[1].w).toVar(),k=max(a[3].z,.01),alive=step(0,t).mul(step(t,1)),hit=a[4].y,seed=a[4].x;
   const s=this._pos(a,min(age,hit),k),s0=this._pos(a,min(age.sub(u.dt),hit),k);const fly=step(age,hit);
   const d=max(cameraViewMatrix.mul(vec4(s.p,1)).z.negate(),.05),mn=d.mul(u.pix).mul(.95),sz=a[3].x.mul(mix(.75,1,fly)),size=max(sz,mn).mul(alive).toVar();
   const rt=cameraWorldMatrix.mul(vec4(1,0,0,0)).xyz,up=cameraWorldMatrix.mul(vec4(0,1,0,0)).xyz;const vs=vec2(dot(s.v,rt),dot(s.v,up)).toVar(),sp=length(vs).toVar();
   const ang=seed.mul(TAU).add(min(age,hit).mul(seed.sub(.5)).mul(26)),st=a[5].x.mul(sp).mul(fly).mul(.011).div(max(size,.001)).min(9).toVar();
   const cs=mix(vec2(cos(ang),sin(ang)),vs.div(max(sp,.001)),smoothstep(.25,.9,st)).toVar();
   const e=q.mul(vec2(size.mul(st.add(1)),size)),o=vec2(e.x.mul(cs.x).sub(e.y.mul(cs.y)),e.x.mul(cs.y).add(e.y.mul(cs.x))),off=rt.mul(o.x).add(up.mul(o.y)).toVar();
   const L=cameraViewMatrix.mul(vec4(u.sun,0)).xyz;vL.assign(vec4(L.x.mul(cs.x).add(L.y.mul(cs.y)),L.y.mul(cs.x).sub(L.x.mul(cs.y)),L.z,t));
   vUv.assign(vec4(q,seed,a[4].z));vC.assign(vec4(a[2].xyz,a[2].w.mul(clamp(sz.div(mn),.12,1)).div(st.mul(.32).add(1))));vX.assign(vec4(age.mul(seed.mul(9).add(5)).add(seed.mul(50)),fly,a[4].w,st));
   positionPrevious.assign(s0.p.add(off));return s.p.add(off)})();
  const F=Fn(()=>{const q=vUv.xy,seed=vUv.z,ty=vUv.w,r=length(q),t=vL.w;const n=texture(this.noise,q.mul(.09).add(seed.mul(vec2(13.1,7.7))));
   const lump=smoothstep(.98,.55,r.add(n.x.sub(.45).mul(1.1)));const shard=smoothstep(1,.8,abs(q.x).mul(1.1).add(abs(q.y).mul(seed.mul(1.3).add(1.2))));const drop=smoothstep(1,.55,r);
   const isI=step(.5,ty).mul(step(ty,1.5)),isW=step(2.5,ty);
   const al=mix(mix(lump,shard,isI),drop.mul(.8),isW).mul(vC.w).mul(smoothstep(1,.72,t)).mul(smoothstep(.15,.7,positionView.z.negate())).toVar();If(al.lessThan(.03),()=>{Discard()});
   const N=normalize(vec3(q.add(n.xy.sub(.45).mul(1.3)),sqrt(max(float(1).sub(r.mul(r)),.06))));const nl=dot(N,vL.xyz);
   const mu=clamp(dot(normalize(positionWorld.sub(cameraPosition)),u.sun),0,1),fw=pow(mu,5);const lum=clamp(dot(vC.xyz,vec3(.33)),0,1);
   const wrap=mix(clamp(nl,0,1),clamp(nl.mul(.35).add(.85),0,1.2),lum);const amb=mix(u.gnd.mul(.7),u.sky,N.y.mul(.5).add(.5));
   const sc=mix(u.sunC,vec3(dot(u.sunC,vec3(.4,.45,.15))),lum.mul(.7));const col=vC.xyz.mul(sc.mul(wrap.add(fw.mul(lum).mul(1.8))).add(amb)).toVar();
   // ice: tumbling facets flash; water: bright core and rim, sky inside
   const fl=pow(abs(sin(vX.x.mul(1.7).add(q.x.mul(.8)))),18).mul(vX.y);col.addAssign(u.sunC.mul(fl).mul(isI).mul(5));
   const rim=smoothstep(.35,.85,r).mul(smoothstep(1,.8,r));const spec=pow(clamp(dot(N,normalize(vL.xyz.add(vec3(0,0,1)))),0,1),40);
   col.assign(mix(col,u.sky.mul(.8).add(u.sunC.mul(rim.mul(fw.mul(2).add(.35)).add(spec.mul(3)))),isW));return vec4(col,al)})();
  m.colorNode=F.rgb;m.opacityNode=F.a;return m}

 // ---------- additive: 0 bouncing spark, 1 firework star with time-lagged tail, 2 glow, 3 ember
 _sparkMat(){const u=this.u,a=this._attr(),m=this._base(new THREE.MeshBasicNodeMaterial(),'spark');m.blending=THREE.AdditiveBlending;m.fog=false;
  const vUv=varyingProperty('vec4','sUv'),vC=varyingProperty('vec4','sC'),vX=varyingProperty('vec4','sX');
  m.positionNode=Fn(()=>{const q=positionGeometry.xy,raw=u.t.sub(a[0].w).toVar(),age=max(raw.sub(a[5].w),0).toVar(),t=age.div(a[1].w).toVar(),k=max(a[3].z,.01),ty=a[4].z,seed=a[4].x,hit=a[4].y;
   const alive=step(0,raw.sub(a[5].w)).mul(step(raw.div(a[1].w),1));
   const at=(g)=>{const s=this._pos(a,min(g,hit),k);const p=s.p.toVar(),v=s.v.toVar();const g2=max(g.sub(hit),0).toVar();
    const vb=vec3(s.v.x.mul(.62),abs(s.v.y).mul(seed.mul(.3).add(.28)),s.v.z.mul(.62)).toVar();const T=vb.y.mul(2).div(max(a[3].w,.1)),g3=min(g2,T);
    p.addAssign(vec3(vb.x.mul(g3),vb.y.mul(g3).sub(a[3].w.mul(.5).mul(g3).mul(g3)),vb.z.mul(g3)));v.assign(select(g.greaterThan(hit),vec3(vb.x,vb.y.sub(a[3].w.mul(g3)),vb.z).mul(step(g2,T)),v));return{p,v}};
   const s=at(age),s0=at(max(age.sub(u.dt),0));const d=max(cameraViewMatrix.mul(vec4(s.p,1)).z.negate(),.05),mn=d.mul(u.pix).mul(.8);
   const glow=step(1.5,ty).mul(step(ty,2.5)),sz=mix(a[3].x,mix(a[3].x,a[3].y,t),glow),size=max(sz,mn).mul(alive).toVar();
   const rt=cameraWorldMatrix.mul(vec4(1,0,0,0)).xyz,up=cameraWorldMatrix.mul(vec4(0,1,0,0)).xyz,vs=vec2(dot(s.v,rt),dot(s.v,up)).toVar(),sp=length(vs).toVar();
   const cs=mix(vec2(1,0),vs.div(max(sp,.001)),float(1).sub(glow)).toVar(),len=max(size,sp.mul(a[5].x).mul(.5).mul(alive)).toVar();
   const e=q.mul(vec2(len,size)),o=vec2(e.x.mul(cs.x).sub(e.y.mul(cs.y)),e.x.mul(cs.y).add(e.y.mul(cs.x))),off=rt.mul(o.x).add(up.mul(o.y)).toVar();
   const lagF=exp(a[5].w.mul(-2.6));const tw=mix(1,step(.45,fract(sin(u.t.mul(23).add(seed.mul(400))).mul(.5).add(.5))),smoothstep(.55,.8,t).mul(step(.5,ty)).mul(step(ty,1.5)));
   vUv.assign(vec4(q,t,ty));vC.assign(vec4(a[2].xyz,a[2].w.mul(a[4].w).mul(lagF).mul(tw).mul(clamp(sz.div(mn),.06,1))));vX.assign(vec4(raw.div(a[1].w),a[5].w,seed,0));
   positionPrevious.assign(s0.p.add(off));return s.p.add(off)})();
  const F=Fn(()=>{const q=vUv.xy,t=vX.x,ty=vUv.w,r=length(q);const glow=step(1.5,ty).mul(step(ty,2.5));
   const line=pow(clamp(float(1).sub(abs(q.y)),0,1),2).mul(smoothstep(1,.3,abs(q.x))),ball=pow(clamp(float(1).sub(r),0,1),2.6);
   const hot=pow(float(1).sub(clamp(t,0,1)),2.2);const isS=step(ty,.5).add(step(2.5,ty));
   const c=mix(mix(vC.xyz,vec3(1,.95,.88),clamp(pow(hot,2).mul(line).mul(float(1).sub(vX.y.mul(5)).max(0)),0,1)),mix(vC.xyz.mul(vec3(1,.38,.12)),mix(vC.xyz,vec3(1,.9,.7),.55),hot),isS);
   const I=mix(line.mul(smoothstep(1,.5,t)),ball.mul(pow(clamp(float(1).sub(t),0,1),2)),glow).mul(vC.w).toVar();If(I.lessThan(.01),()=>{Discard()});return vec4(c.mul(I),1)})();
  m.colorNode=F.rgb;m.opacityNode=float(1);return m}

 // ---------- confetti: tumbling foil and paper, PBR-lit, lands and stays
 _confMat(){const u=this.u,a=this._attr(),m=new THREE.MeshStandardNodeMaterial({side:THREE.DoubleSide,roughness:.42,metalness:.15});m.name='fx-confetti';
  const vN=varyingProperty('vec3','kN'),vC=varyingProperty('vec4','kC');
  m.positionNode=Fn(()=>{const q=positionGeometry.xy,age=u.t.sub(a[0].w).toVar(),t=age.div(a[1].w),k=max(a[3].z,.01),seed=a[4].x,hit=a[4].y,alive=step(0,t).mul(smoothstep(1,.94,t));
   const ax=normalize(vec3(sin(seed.mul(77)),cos(seed.mul(131)).mul(.5),sin(seed.mul(211).add(1)))).toVar(),f=clamp(hit.sub(age).mul(3),0,1).toVar();
   const at=g0=>{const g=min(g0,hit);const p=this._pos(a,g,k).p;return p.add(vec3(sin(g.mul(3.1).add(seed.mul(90))),sin(g.mul(6.2).add(seed.mul(50))).mul(.3),cos(g.mul(2.7).add(seed.mul(70)))).mul(min(g.mul(.35),.32)).mul(vec3(1,f,1)))};
   const an=min(age,hit).mul(seed.mul(9).add(5)).add(seed.mul(80)).toVar(),c=cos(an),s=sin(an);const rot=v=>v.mul(c).add(cross(ax,v).mul(s)).add(ax.mul(dot(ax,v)).mul(float(1).sub(c)));
   const yaw=seed.mul(50),fx=vec3(cos(yaw),.04,sin(yaw)),fz=vec3(sin(yaw).negate(),.02,cos(yaw));const X=normalize(mix(fx,rot(vec3(1,0,0)),f)),Z=normalize(mix(fz,rot(vec3(0,0,1)),f));
   const w=a[3].x.mul(alive);const off=X.mul(q.x.mul(w)).add(Z.mul(q.y.mul(w).mul(a[3].y))).toVar();vN.assign(normalize(cross(Z,X)));vC.assign(a[2]);
   positionPrevious.assign(at(age.sub(u.dt)).add(off));return at(age).add(off)})();
  m.normalNode=normalize(cameraViewMatrix.mul(vec4(vN,0)).xyz).mul(faceDirection);m.colorNode=vC.xyz;m.emissiveNode=vC.xyz.mul(u.sunC.mul(.2).add(u.sky.mul(.12)));m.metalnessNode=vC.w;m.roughnessNode=mix(float(.6),.26,vC.w);return m}

 // ---------- tracks pressed into the ground. per segment: A,tA | B,tB | sideA*halfwidth,kind | sideB*halfwidth,v0 | normal,len | alpha,rand
 _trackMat(){const u=this.u,a=this._attr(),m=new THREE.MeshStandardNodeMaterial({transparent:true,depthWrite:false,roughness:.85,metalness:0,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6});m.name='fx-tracks';
  const vU=varyingProperty('vec4','tU'),vN=varyingProperty('vec3','tN'),vS=varyingProperty('vec4','tS'),vA=varyingProperty('float','tA');
  const W=1.75;
  m.positionNode=Fn(()=>{const q=positionGeometry.xy,f=q.y.mul(.5).add(.5);const S=mix(a[2].xyz,a[3].xyz,f).toVar(),P=mix(a[0].xyz,a[1].xyz,f).add(a[4].xyz.mul(.025)).toVar();
   const born=mix(a[0].w,a[1].w,f),age=u.t.sub(born);const back=fract(u.trail.sub(float(instanceIndex)).div(this.tracks.n).add(1));
   const on=step(0,a[0].w);vU.assign(vec4(q.x.mul(W),a[3].w.add(f.mul(a[4].w)),a[2].w,length(S)));vN.assign(a[4].xyz);vS.assign(vec4(normalize(S.add(vec3(1e-5,0,0))),0));
   vA.assign(mix(a[5].x,a[5].y,f).mul(smoothstep(1,.85,back)).mul(smoothstep(95,60,age)));const p=P.add(S.mul(q.x.mul(W)).mul(on)).toVar();positionPrevious.assign(p);return p})();
  const F=(()=>{const x=vU.x,v=vU.y,kd=vU.z,hw=vU.w,ax=abs(x);
   // kinds: +0 snow, +1 ice, +2 dirt, +3 grass, +4 asphalt; +8 when treaded
   const tread=step(7.5,kd),k=kd.sub(tread.mul(8)).toVar();const wp=positionWorld.xz,n=texture(this.noise,wp.mul(.55)),n2=texture(this.noise,wp.mul(2.3));
   const isSnow=step(k,.5),isIce=step(.5,k).mul(step(k,1.5)),isDirt=step(1.5,k).mul(step(k,2.5)),isGr=step(2.5,k).mul(step(k,3.5)),isAs=step(3.5,k);
   const wob=n.y.sub(.5).mul(.3).add(n2.x.sub(.5).mul(.22)),e=ax.add(wob.mul(isSnow.add(isDirt).add(isGr).min(1)));
   const groove=smoothstep(1.02,.86,e),ridge=smoothstep(.92,1.1,e).mul(smoothstep(1.62,1.2,e)).mul(n2.x.mul(.9).add(.35));
   const bars=abs(fract(v.div(.085).add(ax.mul(.55))).sub(.5)).mul(2),rib=smoothstep(.1,.24,abs(fract(x.mul(1.5).add(.25)).sub(.5)).mul(2));
   const tr=smoothstep(.3,.62,bars).mul(rib).mul(tread).mul(groove).toVar();
   // the sunward wall shades the groove floor
   const ss=dot(u.sun,vS.xyz).div(max(u.sun.y,.12)),reach=abs(ss).mul(.05).div(hw).min(1.4);const shade=smoothstep(float(1).sub(reach).sub(.25),float(1.05).sub(reach),x.mul(sign(ss))).mul(groove);
   const slope=smoothstep(.72,.95,e).mul(smoothstep(1.12,.95,e)).sub(smoothstep(1.1,1.3,e).mul(smoothstep(1.6,1.35,e)).mul(.7));
   const dv=smoothstep(.3,.5,fract(v.div(.085).add(ax.mul(.55)))).sub(.5).mul(tread).mul(groove);
   const T=cross(vN,vS.xyz);const N=normalize(vN.sub(vS.xyz.mul(sign(x).mul(slope).mul(.95))).add(T.mul(dv.mul(.55))).add(vec3(n2.x.sub(.5),0,n2.w.sub(.4)).mul(.45)));
   const snowA=mix(vec3(.60,.68,.80),vec3(.74,.80,.88),tr).mul(float(1).sub(shade.mul(.5)));
   let col=mix(vec3(.90,.92,.95),snowA,groove);col=mix(col,vec3(.74,.84,.92),isIce);
   col=mix(col,mix(vec3(.17,.115,.07),mix(vec3(.052,.034,.022),vec3(.085,.056,.036),tr),groove).mul(float(1).sub(shade.mul(.45))),isDirt);col=mix(col,mix(vec3(.10,.085,.04),vec3(.055,.045,.022),groove),isGr);col=mix(col,vec3(.013,.013,.014),isAs);
   const oS=max(groove.mul(.82),ridge.mul(.9)),oI=groove.mul(smoothstep(.3,.75,n2.w.add(tr.mul(.2)))).mul(.6),oD=max(groove.mul(.88),ridge.mul(.7)),oG=groove.mul(.7).mul(smoothstep(.2,.6,n.x)),oA=smoothstep(1.02,.8,ax).mul(n2.x.mul(.5).add(.35)).mul(tr.mul(.35).add(.65));
   const o=oS.mul(isSnow).add(oI.mul(isIce)).add(oD.mul(isDirt)).add(oG.mul(isGr)).add(oA.mul(isAs)).mul(vA);
   return{col,o,N:mix(N,vN,max(isAs,isIce).mul(.85))}});
  const g=F();const G=g; m.colorNode=G.col;m.opacityNode=G.o;m.normalNode=normalize(cameraViewMatrix.mul(vec4(G.N,0)).xyz);return m}

 // ---------- weather around the camera
 _season(s){if(this.season===s)return;this.season=s;for(const k in this.amb)for(const o of this.amb[k])o.visible=k===s;
  const w=s==='winter';this.u.sky.value.set(...(w?[.74,.88,1.16]:[.50,.60,.78]));this.u.gnd.value.set(...(w?[.78,.74,.76]:[.26,.23,.14]));this.u.wind.value.set(...(w?[1.5,0,.7]:[1.1,0,.45]));
  if(!this.amb[s]){const l=w?[this._snow(),this._glit()]:[this._summer()];this.amb[s]=l;this.group.add(...l)}}
 _amb(n,mat,order){const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',this.quad.attributes.position);g.setIndex(this.quad.index);const d=new Float32Array(n*4);for(let i=0;i<d.length;i++)d[i]=R();for(let i=0;i<n;i++)d[i*4+3]=(i+.5)/n;g.setAttribute('s',new THREE.InstancedBufferAttribute(d,4));g.instanceCount=n;const o=new THREE.Mesh(g,mat);o.frustumCulled=false;o.renderOrder=order;return o}
 _wrap(s,box,vel){const c=cameraPosition,p=s.mul(box).add(vel);return fract(p.sub(c).div(box).add(.5)).sub(.5).mul(box).add(c)}
 _snow(){const u=this.u,m=this._base(new THREE.MeshBasicNodeMaterial(),'snow'),s=attribute('s','vec4');const vU=varyingProperty('vec4','wU'),vA=varyingProperty('vec2','wA');
  m.positionNode=Fn(()=>{const q=positionGeometry.xy,l=s.w,seed=fract(s.x.mul(91.7).add(s.y.mul(37.1))).toVar();
   const box=select(l.lessThan(.16),float(7),select(l.lessThan(.58),float(26),float(90))).toVar();
   const fall=u.drift.mul(seed.mul(.5).add(.75)).add(vec3(0,u.t.mul(seed.mul(.7).add(.75)).negate(),0));const sw=vec3(sin(u.t.mul(seed.mul(1.4).add(.6)).add(seed.mul(60))),sin(u.t.mul(1.7).add(seed.mul(20))).mul(.2),cos(u.t.mul(seed.add(.5)).add(seed.mul(90)))).mul(.22);
   const p=this._wrap(s.xyz,vec3(box),fall.add(sw)).toVar(),d=max(cameraViewMatrix.mul(vec4(p,1)).z.negate(),.05).toVar();
   const r0=seed.mul(seed).mul(.0085).add(.0042).mul(select(box.greaterThan(60),float(2.1),float(1))),coc=smoothstep(2.2,.3,d).mul(.0085),mn=d.mul(u.pix).mul(1.05),size=max(r0.add(coc),mn).toVar();
   // streak from apparent motion over the shutter
   const rv=vec3(u.wind.x,-1.1,u.wind.z).sub(u.cam).mul(.011),rt=cameraWorldMatrix.mul(vec4(1,0,0,0)).xyz,up=cameraWorldMatrix.mul(vec4(0,1,0,0)).xyz,vs=vec2(dot(rv,rt),dot(rv,up)).toVar(),sp=length(vs).toVar(),cs=vs.div(max(sp,1e-4)),len=size.add(min(sp,.55));
   const e=q.mul(vec2(len,size)),o=vec2(e.x.mul(cs.x).sub(e.y.mul(cs.y)),e.x.mul(cs.y).add(e.y.mul(cs.x)));
   const al=clamp(r0.div(size).mul(r0.div(size)).mul(1.5),.05,1).mul(size.div(len).mul(1.6).min(1)).mul(smoothstep(.5,.4,length(p.sub(cameraPosition)).div(box))).mul(smoothstep(.45,1,d)).mul(step(fract(seed.mul(7.7)),u.amount));
   vU.assign(vec4(q,seed,coc.div(size)));vA.assign(vec2(al,0));const P=p.add(rt.mul(o.x)).add(up.mul(o.y)).toVar();positionPrevious.assign(P.sub(vec3(u.wind.x,-1.1,u.wind.z).mul(u.dt)));return P})();
  const F=Fn(()=>{const r=length(vU.xy);const soft=smoothstep(1,.15,r),disc=smoothstep(1,.45,r).mul(.55),al=mix(soft,disc,clamp(vU.w.mul(1.3),0,1)).mul(vA.x).toVar();If(al.lessThan(.015),()=>{Discard()});
   const mu=clamp(dot(normalize(positionWorld.sub(cameraPosition)),u.sun),0,1);return vec4(vec3(dot(u.sunC,vec3(.33))).mul(.5).add(u.sunC.mul(.5)).mul(float(.8).add(pow(mu,6).mul(1.9))).add(u.sky.mul(.9)),al)})();m.colorNode=F.rgb;m.opacityNode=F.a;return this._amb(Math.round(9000*this.sc),m,30)}
 _glit(){const u=this.u,m=this._base(new THREE.MeshBasicNodeMaterial(),'glitter'),s=attribute('s','vec4');m.blending=THREE.AdditiveBlending;m.fog=false;const vU=varyingProperty('vec4','gU');
  m.positionNode=Fn(()=>{const q=positionGeometry.xy,seed=s.w,box=select(fract(s.w.mul(977)).lessThan(.45),float(9),float(26));const p=this._wrap(s.xyz,vec3(box),u.drift.mul(.35).add(vec3(sin(u.t.mul(.7).add(s.x.mul(40))).mul(.1),u.t.mul(-.16),0))).toVar(),d=max(cameraViewMatrix.mul(vec4(p,1)).z.negate(),.05);
   const size=max(float(.0045),d.mul(u.pix).mul(1.5)),mu=clamp(dot(normalize(p.sub(cameraPosition)),u.sun),0,1);
   const tw=pow(abs(sin(u.t.mul(fract(seed.mul(531)).mul(2.6).add(1.1)).add(seed.mul(700)))),42);const I=tw.mul(pow(mu,3).mul(2.4).add(.22)).mul(smoothstep(.5,.35,length(p.sub(cameraPosition)).div(box))).mul(smoothstep(.4,1.2,d));
   vU.assign(vec4(q,I,fract(seed.mul(313))));const rt=cameraWorldMatrix.mul(vec4(1,0,0,0)).xyz,up=cameraWorldMatrix.mul(vec4(0,1,0,0)).xyz,g=size.mul(1.9).mul(step(.02,I));const P=p.add(rt.mul(q.x.mul(g))).add(up.mul(q.y.mul(g))).toVar();positionPrevious.assign(P);return P})();
  const F=Fn(()=>{const q=vU.xy,r=length(q),core=pow(clamp(float(1).sub(r),0,1),3),star=pow(clamp(float(1).sub(abs(q.x).mul(6)),0,1),2).mul(float(1).sub(abs(q.y))).add(pow(clamp(float(1).sub(abs(q.y).mul(6)),0,1),2).mul(float(1).sub(abs(q.x)))).mul(.35),I=core.add(star).mul(vU.z).toVar();If(I.lessThan(.01),()=>{Discard()});
   return vec4(mix(vec3(1,.86,.62),vec3(.75,.9,1),vU.w).mul(u.sunC.x).mul(I).mul(4.5),1)})();m.colorNode=F.rgb;m.opacityNode=float(1);return this._amb(Math.round(2600*this.sc),m,31)}
 _summer(){const u=this.u,m=this._base(new THREE.MeshBasicNodeMaterial(),'summer'),s=attribute('s','vec4');const vU=varyingProperty('vec4','mU'),vA=varyingProperty('vec2','mA'); // <.32 fluff, <.38 insects, rest dust motes
  m.positionNode=Fn(()=>{const q=positionGeometry.xy,l=s.w,seed=fract(s.x.mul(91.7).add(s.y.mul(37.1))).toVar(),ty=select(l.lessThan(.32),float(0),select(l.lessThan(.38),float(1),float(2))).toVar();
   const box=select(ty.lessThan(.5),float(24),select(ty.lessThan(1.5),float(20),float(12))).toVar();const T=u.t.add(seed.mul(80));
   const flo=u.drift.mul(seed.mul(.6).add(.5)).add(vec3(sin(T.mul(.7)),sin(T.mul(.53)).mul(.8).add(u.t.mul(-.07)),cos(T.mul(.61))).mul(.5));
   const bug=vec3(sin(T.mul(2.3)).add(sin(T.mul(5.9)).mul(.4)),sin(T.mul(3.7)).mul(.45).add(sin(T.mul(9.1)).mul(.12)),cos(T.mul(2.9)).add(cos(T.mul(7.3)).mul(.35))).mul(.8);
   const dst=u.drift.mul(.3).add(vec3(sin(T.mul(.4)),sin(T.mul(.33)),cos(T.mul(.47))).mul(.3));const mv=select(ty.lessThan(.5),flo,select(ty.lessThan(1.5),bug,dst));
   const p=this._wrap(s.xyz,vec3(box),mv).toVar(),d=max(cameraViewMatrix.mul(vec4(p,1)).z.negate(),.05).toVar();
   const r0=select(ty.lessThan(.5),seed.mul(.022).add(.016),select(ty.lessThan(1.5),float(.009),float(.0042))),coc=smoothstep(2.2,.3,d).mul(.014),mn=d.mul(u.pix).mul(1.1),size=max(r0.add(coc),mn).toVar();
   const al=clamp(r0.div(size).mul(r0.div(size)).mul(2.6),.1,1).mul(smoothstep(.5,.38,length(p.sub(cameraPosition)).div(box))).mul(smoothstep(.6,1.3,d)).mul(step(fract(seed.mul(7.7)),u.amount));
   const rt=cameraWorldMatrix.mul(vec4(1,0,0,0)).xyz,up=cameraWorldMatrix.mul(vec4(0,1,0,0)).xyz,an=seed.mul(60).add(u.t.mul(seed.sub(.5))),c=cos(an),k=sin(an),o=vec2(q.x.mul(c).sub(q.y.mul(k)),q.x.mul(k).add(q.y.mul(c))).mul(size);
   vU.assign(vec4(q,seed,ty));vA.assign(vec2(al,coc.div(size)));const P=p.add(rt.mul(o.x)).add(up.mul(o.y)).toVar();positionPrevious.assign(P);return P})();
  const F=Fn(()=>{const q=vU.xy,r=length(q),ty=vU.w,mu=clamp(dot(normalize(positionWorld.sub(cameraPosition)),u.sun),0,1),fw=pow(mu,5);const n=texture(this.noise,q.mul(.13).add(vU.z.mul(vec2(17.3,5.1))));
   const an=n.w.mul(2.2),tuft=smoothstep(1,.0,r).mul(smoothstep(.1,.75,an.add(float(.5).sub(r)))),wing=smoothstep(1,.5,length(q.mul(vec2(1,2.2)))),mote=smoothstep(1,.1,r);
   const sh=mix(select(ty.lessThan(.5),tuft,select(ty.lessThan(1.5),wing,mote)),smoothstep(1,.8,r).mul(.8),clamp(vA.y.mul(1.2),0,1));const al=sh.mul(vA.x).mul(select(ty.greaterThan(1.5),fw.mul(1.6).add(.16),float(1))).toVar();If(al.lessThan(.012),()=>{Discard()});
   const fl=u.sunC.mul(fw.mul(2.4).add(.55)).add(u.sky.mul(.7)),bg=mix(vec3(.03,.025,.02),u.sunC.mul(1.6),fw.mul(.8)),mt=u.sunC.mul(vec3(1.2,1,.7)).mul(fw.mul(2.2).add(.5));
   return vec4(select(ty.lessThan(.5),fl,select(ty.lessThan(1.5),bg,mt)),al)})();m.colorNode=F.rgb;m.opacityNode=F.a;return this._amb(Math.round(3400*this.sc),m,30)}

 // ---------- API
 setWeather(k){this.u.amount.value=k}
 _ground(x,y,z){const w=this.ctx.world;let h=w?.height?w.height(x,z):0;if(w&&w.waterY!==undefined&&h<w.waterY)h=w.waterY;this.gh=h;const e=2;this.gx=w?.height?(Math.max(w.height(x+e,z),w.waterY??-1e9)-h)/e:0;this.gz=w?.height?(Math.max(w.height(x,z+e),w.waterY??-1e9)-h)/e:0;if(Math.abs(this.gx)>1.2||Math.abs(this.gz)>1.2)this.gx=this.gz=0;
  if(y<h-.6){this.gh=y-.1}} // spawned below the terrain (on a structure or in a cut): use its own level
 _hit(px,py,pz,vx,vy,vz,k,g,life){const f=t=>{const e=(1-Math.exp(-k*t))/k;return yAt(py,vy,k,g,t)-(this.gh+this.gx*(px+vx*e-this.ox)+this.gz*(pz+vz*e-this.oz))};let a=0,b=life,s=life/14,ok=false;if(f(.02)<0&&vy<=0)return .02;for(let t=s;t<=life+.001;t+=s){if(f(t)<0){a=t-s;b=t;ok=true;break}}if(!ok)return 1e3;for(let i=0;i<6;i++){const m=(a+b)/2;if(f(m)<0)b=m;else a=m}return b}
 _col(c,def){if(c===undefined||c===null)C.setRGB(def[0],def[1],def[2]);else C.set(c);return C}
 _puff(x,y,z,vx,vy,vz,life,c,a,s0,s1,drag,grav,style,glow,st,turb,wind,dl=0){const v=rr(.93,1.07);this.puffs.put(x,y,z,this.t+dl,vx,vy,vz,life,c.r*v,c.g*v,c.b*v,a,s0,s1,drag,grav,this.gh+this.gx*(x-this.ox)+this.gz*(z-this.oz),style,glow,st,turb,wind,0)}
 _chunk(x,y,z,vx,vy,vz,life,c,a,s,drag,grav,type,st){const v=rr(.8,1.12),h=this._hit(x,y,z,vx,vy,vz,drag,grav,life);this.chunks.put(x,y,z,this.t,vx,vy,vz,Math.min(life,h+rr(.25,.8)),c.r*v,c.g*v,c.b*v,a,s,s,drag,grav,h,type,0,st,0,0,0)}
 emit(kind,pos,vel,count=1,o){o=o||E0;let n=count*(.55+.45*this.sc);n=Math.floor(n)+(R()<n%1?1:0);const x=pos.x,y=pos.y,z=pos.z,vx=vel?vel.x:0,vy=vel?vel.y:0,vz=vel?vel.z:0,sp=Math.hypot(vx,vy,vz),L=o.life||1,G=o.grav;
  this._ground(x,y,z);this.ox=x;this.oz=z;if(!KINDS.has(kind))return;this['_'+kind](x,y,z,vx,vy,vz,sp,n,count,o.spread,o.size,L,o.color,G)}
 _powder(x,y,z,vx,vy,vz,sp,n,cnt,S=1.6+sp*.16,Z=.7,L,col,G=1){const c=this._col(col,[.93,.95,.985]);const j=Z*.35;
  for(let i=0;i<n;i++){let d=dir(),k=rr(.45,1.12);const r=S*Math.sqrt(R());this._puff(x+d[0]*j,y+Math.abs(d[1])*j*.6,z+d[2]*j,vx*k+d[0]*r,vy*k+Math.abs(d[1])*r*.8,vz*k+d[2]*r,rr(1.2,2.7)*L,c,rr(.6,.92),Z*rr(.18,.34),Z*rr(1.1,2.3),rr(1.3,2.2),1.5*G,R()<.45?1:0,0,0,.22,.5);
   {d=dir();k=rr(.85,1.6);const q=S*.6;this._puff(x,y,z,vx*k+d[0]*q,vy*k+Math.abs(d[1])*q,vz*k+d[2]*q,rr(.5,1.05)*L,c,rr(.6,.95),Z*rr(.07,.15),Z*rr(.32,.7),rr(.6,1),8*G,1,0,1.9,.05,.2)}
   for(let m=0;m<13;m++){d=dir();k=rr(.55,1.65);const q=S*rr(.4,1.5),b=R();this._chunk(x+d[0]*j*.6,y+.03,z+d[2]*j*.6,vx*k+d[0]*q,vy*k+Math.abs(d[1])*q*1.2,vz*k+d[2]*q,rr(1,2.6),c,1,.007+.03*b*b*b*Math.min(1.6,.6+Z*.6),rr(.2,.7),9.8*G,0,.8)}}
  if(cnt>=24)for(let i=0;i<cnt*.5;i++){const a=R()*TAU,q=S*rr(1.1,2.1),cx=Math.cos(a),cz=Math.sin(a);this._puff(x+cx*Z*.4,y+.1,z+cz*Z*.4,vx*.35+cx*q,rr(.2,1.4),vz*.35+cz*q,rr(1.3,2.6)*L,c,rr(.4,.65),Z*.3,Z*rr(1.3,2.5),rr(1.6,2.4),.4,R()<.5?1:0,0,0,.25,.5)}}
 _ice(x,y,z,vx,vy,vz,sp,n,cnt,S=1.5+sp*.2,Z=.35,L,col,G=1){const c=this._col(col,[.82,.91,.98]);
  for(let i=0;i<n;i++){let d=dir();if(i%2===0)this._puff(x,y,z,vx*rr(.4,.9)+d[0]*S*.6,vy*.7+Math.abs(d[1])*S*.5,vz*rr(.4,.9)+d[2]*S*.6,rr(.5,1.1)*L,c,rr(.25,.42),Z*.25,Z*rr(1,2),2,2*G,1,0,.6,.1,.4);
   for(let m=0;m<6;m++){d=dir();const k=rr(.5,1.4),q=S*rr(.3,1.3),b=R();this._chunk(x,y+.02,z,vx*k+d[0]*q,vy*k+Math.abs(d[1])*q,vz*k+d[2]*q,rr(.8,2)*L,c,.95,.004+.018*b*b,.3,9.8*G,m<4?1:0,.45)}}}
 _dust(x,y,z,vx,vy,vz,sp,n,cnt,S=1+sp*.1,Z=.8,L,col,G=1){const c=this._col(col,[.42,.33,.235]);
  for(let i=0;i<n;i++){const d=dir(),k=rr(.3,1),r=S*R();this._puff(x+d[0]*Z*.3,y+Math.abs(d[1])*Z*.2,z+d[2]*Z*.3,vx*k+d[0]*r,vy*k+Math.abs(d[1])*r*.6,vz*k+d[2]*r,rr(1.6,3.8)*L,c,rr(.26,.48),Z*rr(.25,.4),Z*rr(1.5,3),rr(1.4,2.4),.12*G,R()<.35?1:0,0,0,.3,.9)}}
 _dirt(x,y,z,vx,vy,vz,sp,n,cnt,S=1.4+sp*.15,Z=.6,L,col,G=1){const c=this._col(col,[.36,.265,.175]);
  for(let i=0;i<n;i++){let d=dir(),k=rr(.4,1);this._puff(x,y,z,vx*k+d[0]*S*.7,vy*k*.8+Math.abs(d[1])*S*.5,vz*k+d[2]*S*.7,rr(.9,2.4)*L,c,rr(.32,.6),Z*rr(.2,.35),Z*rr(1.1,2.3),rr(1.4,2.3),.6*G,R()<.35?1:0,0,0,.2,.8)}
  this._col(col,[.36,.265,.175]).multiplyScalar(.34);for(let i=0;i<n*8;i++){const d=dir(),k=rr(.5,1.45),q=S*rr(.3,1.4),b=R();this._chunk(x+d[0]*Z*.2,y+.04,z+d[2]*Z*.2,vx*k+d[0]*q,vy*k+Math.abs(d[1])*q*1.3,vz*k+d[2]*q,rr(1.2,2.8),C,1,.005+.042*b*b*b*b*b*Math.min(1.4,Z*1.5),.18,9.8*G,2,.7)}}
 _smoke(x,y,z,vx,vy,vz,sp,n,cnt,S=.7+sp*.08,Z=.7,L,col,G=1){const c=this._col(col,[.66,.66,.68]);
  for(let i=0;i<n;i++){const d=dir(),k=rr(.2,.7),r=S*R();this._puff(x+d[0]*Z*.2,y+Math.abs(d[1])*Z*.15,z+d[2]*Z*.2,vx*k+d[0]*r,vy*k+Math.abs(d[1])*r*.5,vz*k+d[2]*r,rr(1.5,3.4)*L,c,rr(.26,.46),Z*rr(.22,.36),Z*rr(1.4,2.9),rr(1.8,2.8),-.7*G,R()<.4?1:0,0,0,.3,.8)}}
 _exhaust(x,y,z,vx,vy,vz,sp,n,cnt,S=.25,Z=.14,L,col,G=1){const w=this.season==='winter',c=this._col(col,w?[.8,.82,.86]:[.3,.3,.32]);
  for(let i=0;i<n;i++){const d=dir();this._puff(x,y,z,vx*rr(.6,1)+d[0]*S,vy+d[1]*S,vz*rr(.6,1)+d[2]*S,rr(.5,1.3)*L*(w?1.5:1),c,w?rr(.2,.36):rr(.08,.18),Z*.4,Z*rr(2,4.2),3,-1.1*G,1,0,0,.12,.8)}}
 _spark(x,y,z,vx,vy,vz,sp,n,cnt,S=1.5+sp*.25,Z=.009,L,col,G=1){const c=this._col(col,[1,.52,.16]);
  for(let i=0;i<n*2;i++){const d=dir(),k=rr(.4,1.25),q=S*rr(.2,1.2),ax=vx*k+d[0]*q,ay=vy*k+Math.abs(d[1])*q,az=vz*k+d[2]*q,l=rr(.25,1)*L,b=R();this.sparks.put(x,y+.02,z,this.t,ax,ay,az,l,c.r,c.g,c.b,1,Z*rr(.6,1.3),0,.5,9.8*G,this._hit(x,y+.02,z,ax,ay,az,.5,9.8*G,l),0,rr(9,26),.026+.02*b,0,0,0)}
  if(n)this.sparks.put(x,y,z,this.t,0,0,0,.09,1,.6,.25,1,.12+.02*Math.min(n,20),.3,1,0,1e3,2,5,0,0,0,0)}
 _confetti(x,y,z,vx,vy,vz,sp,n,cnt,S=2.5+sp*.35,Z=.032,L,col,G=1){for(let i=0;i<n;i++){const d=dir(),k=rr(.3,1.15),q=S*R(),h=col!==undefined&&col!==null?C.set(col):C.setHex(PAPER[Math.floor(R()*PAPER.length)]),ax=vx*k+d[0]*q,ay=vy*k+d[1]*q,az=vz*k+d[2]*q,l=rr(9,15)*L,dr=rr(1.5,2.4),g=dr*rr(.8,1.35)*G;
   const w=this.u.wind.value,hx=this._hit(x,y,z,ax+w.x*.4*dr,ay,az+w.z*.4*dr,dr,g,l);this.conf.put(x,y,z,this.t+(R()*.05),ax,ay,az,l,h.r,h.g,h.b,R()<.3?.75:0,Z*rr(.7,1.25),R()<.3?.35:rr(.6,.95),dr,g,hx-.02,0,0,0,0,.3,0)}}
 _splash(x,y,z,vx,vy,vz,sp,n,cnt,S=1.8+sp*.2,Z=.6,L,col,G=1){const c=this._col(col,[.80,.87,.92]);
  for(let i=0;i<n;i++){let d=dir(),k=rr(.6,1.2);this._puff(x+d[0]*Z*.3,y,z+d[2]*Z*.3,vx*k+d[0]*S*.8,vy*k+Math.abs(d[1])*S*.8,vz*k+d[2]*S*.8,rr(.6,1.15)*L,c,rr(.5,.85),Z*rr(.16,.3),Z*rr(.7,1.5),rr(.5,.9),9*G,1,0,1.7,.04,.1);
   if(i%2===0){d=dir();this._puff(x+d[0]*Z*.4,y+.1,z+d[2]*Z*.4,vx*.5+d[0]*S*.7,vy*.55+Math.abs(d[1])*S*.4,vz*.5+d[2]*S*.7,rr(.9,2)*L,c,rr(.2,.36),Z*.4,Z*rr(1.4,2.6),1.8,1.5*G,0,0,0,.2,.7)}
   for(let m=0;m<9;m++){d=dir();k=rr(.6,1.4);const q=S*rr(.3,1.5),b=R();this._chunk(x+d[0]*Z*.3,y+.02,z+d[2]*Z*.3,vx*k+d[0]*q,vy*k+Math.abs(d[1])*q*1.3,vz*k+d[2]*q,rr(.8,2.2),c,1,.006+.028*b*b*b,.22,9.8*G,3,1)}}}

 trail(id,pos,normal,width=.2,o){let s=this.trails.get(id);if(!s){s={on:false,x:0,y:0,z:0,t:0,sx:0,sy:0,sz:0,al:0,v:0,seg:-1};this.trails.set(id,s)}
  if(s.on&&(pos.x-s.x)**2+(pos.y-s.y)**2+(pos.z-s.z)**2>36)s.on=false;
  if(!s.on){s.on=true;s.x=pos.x;s.y=pos.y;s.z=pos.z;s.t=this.t;s.al=0;s.sx=s.sy=s.sz=0;s.seg=-1;return}
  V.set(pos.x-s.x,pos.y-s.y,pos.z-s.z);const len=V.length();if(len<.1)return;V.multiplyScalar(1/len);const nx=normal?normal.x:0,ny=normal?normal.y:1,nz=normal?normal.z:0;
  V2.set(V.y*nz-V.z*ny,V.z*nx-V.x*nz,V.x*ny-V.y*nx).normalize().multiplyScalar(width*.5);
  let kn=o&&o.kind,tread=width>=.11;if(kn==='ski'||kn==='board'||kn==='blade'){tread=false;kn=null}if(!(kn in SURF))kn=this.ctx.world?.surface?this.ctx.world.surface(pos.x,pos.z):'snow';const k=SURF[kn];if(k===undefined||k<0){s.on=false;return}
  const p=this.tracks,al=(o&&o.alpha)??1,j=s.seg;if(j>=0&&((p.head-j+p.n)%p.n)<=p.n>>1){const q=j*STR;p.d[q+12]=V2.x;p.d[q+13]=V2.y;p.d[q+14]=V2.z;const back=(p.head-j+p.n)%p.n;if(back>p.dirty)p.dirty=back}
  if(s.seg<0){s.sx=V2.x;s.sy=V2.y;s.sz=V2.z}
  s.seg=p.head;p.put(s.x,s.y,s.z,s.t,pos.x,pos.y,pos.z,this.t,s.sx,s.sy,s.sz,k+(tread?8:0),V2.x,V2.y,V2.z,s.v%8.5,ny,nz,len,s.al,al,0,0,nx);
  p.dead=this.t+100;s.v+=len;s.x=pos.x;s.y=pos.y;s.z=pos.z;s.t=this.t;s.sx=V2.x;s.sy=V2.y;s.sz=V2.z;s.al=al}
 endTrail(id){const s=this.trails.get(id);if(s){if(s.on&&s.seg>=0){this.tracks.d[s.seg*STR+21]=0;const b=(this.tracks.head-s.seg+this.tracks.n)%this.tracks.n;if(b>this.tracks.dirty)this.tracks.dirty=b}s.on=false}}
 clearTrails(){this.trails.clear();const p=this.tracks;for(let i=0;i<p.n;i++){p.d[i*STR+3]=-1e4;p.d[i*STR+20]=p.d[i*STR+21]=0}p.dirty=p.n;p.dead=-1}

 firework(pos,color){this._ground(pos.x,pos.y,pos.z);const low=pos.y-this.gh<18;const c=this._col(color,[1,.62,.22]);for(const s of this.shells)if(!s.on){s.on=true;s.x=pos.x+(low?rr(-6,6):0);s.z=pos.z+(low?rr(-6,6):0);const H=low?rr(48,78):0;s.y=pos.y+H;s.r=c.r**1.5;s.g=c.g**1.5;s.b=c.b**1.5;s.type=Math.floor(R()*3);s.at=this.t+(low?1.15:0);
   if(low){const T=1.15,vy=H/T*1.45;for(let i=0;i<14;i++)this.sparks.put(pos.x,pos.y,pos.z,this.t,(s.x-pos.x)/T,vy,(s.z-pos.z)/T,T,1,.7,.35,1,.1,0,.65,2,1e3,1,i?5:14,.04,0,0,i*.03,.5)}break}}
 _burst(s){const n=Math.round(110*(.5+.5*this.sc)),T=Math.round(9*(.4+.6*this.sc)),{x,y,z,r,g,b}=s,wil=s.type===2;this.gh=y-1e3;this.gx=this.gz=0;this.ox=x;this.oz=z;
  for(let i=0;i<n;i++){const d=dir(),v=(wil?rr(30,46):rr(50,58))*(s.type===1&&i%3===0?.5:1),l=(wil?rr(2.8,4):rr(1.7,2.6)),alt=s.type===1&&i%3===0,cr=alt?1:r,cg=alt?.85:g,cb=alt?.6:b,sd=R();const dt=wil?.075:.045;
   for(let j=0;j<T;j++)this.sparks.put(x,y,z,this.t,d[0]*v,d[1]*v+2,d[2]*v,l,cr,cg,cb,1,.24-.012*j,0,1.4,wil?7:5,1e3,1,j?5.5:12,dt*1.35,0,.3,j*dt,sd)}
  this.sparks.put(x,y,z,this.t,0,0,0,.5,r*.6+.4,g*.6+.4,b*.6+.4,1,60,80,1,0,1e3,2,1.1,0,0,0,0);this.sparks.put(x,y,z,this.t,0,0,0,.16,1,1,1,1,7,11,1,0,1e3,2,40,0,0,0,0);
  C.setRGB(.5,.5,.53);for(let i=0;i<14;i++){const d=dir(),v=rr(4,16);this._puff(x,y,z,d[0]*v,d[1]*v,d[2]*v,rr(3,6),C,.16,2,rr(6,11),1.6,.1,1,0,0,.8,1.6,.15)}}
 flame(pos,height=5){let j=null;for(const k of this.jets){if(k.until>this.t&&(k.x-pos.x)**2+(k.z-pos.z)**2<1){j=k;break}if(k.until<=this.t)j=j||k}if(!j)return;if(j.until<=this.t)j.acc=1;j.x=pos.x;j.y=pos.y;j.z=pos.z;j.h=height;j.until=this.t+.55}
 _jet(j,dt){j.acc+=dt*110*(.4+.6*this.sc);const h=j.h;this._ground(j.x,j.y,j.z);this.ox=j.x;this.oz=j.z;while(j.acc>1){j.acc--;const d=dir(),a=R(),v=h*rr(2.5,3.9),dl=-R()*dt;C.setRGB(.06,.05,.05);this._puff(j.x+d[0]*.07*h*.3,j.y,j.z+d[2]*.07*h*.3,d[0]*h*.24,v,d[2]*h*.24,rr(.34,.78),C,rr(.5,.9),h*.022,h*rr(.07,.17),2.4,-h*.9,a<.7?1:0,rr(1.1,3.2),1.5,.25,.4,dl);
   if(a<.22)this.sparks.put(j.x,j.y,j.z,this.t,d[0]*h*.5,v*rr(.8,1.2),d[2]*h*.5,rr(.6,1.5),1,.45,.1,1,.012,0,1.4,-1,1e3,3,14,.02,0,1,0);if(a>.93){C.setRGB(.12,.11,.11);this._puff(j.x+d[0]*.3,j.y+h*.8,j.z+d[2]*.3,d[0],h*.7,d[2],rr(1,2.2),C,.2,h*.12,h*rr(.35,.6),1.5,-1,1,0,0,.4,1)}}
  this.sparks.put(j.x,j.y+h*.38,j.z,this.t,0,0,0,.09,1,.42,.12,1,h*.8,h*.85,1,0,1e3,2,.16,0,0,0,0)}

 update(dt){dt=Math.min(dt,.1);this.t+=dt;const u=this.u,c=this.ctx,cam=c.camera;u.t.value=this.t;u.dt.value=Math.max(dt,1e-4);u.sun.value.copy(c.sun).normalize();if(c.season&&c.season!==this.season)this._season(c.season);
  if((this.lightT-=dt)<=0){this.lightT=1;for(const l of c.scene.children)if(l.isDirectionalLight&&l.intensity>0){const k=l.intensity/Math.PI;u.sunC.value.set(l.color.r*k,l.color.g*k,l.color.b*k);break}}
  const w=u.wind.value,g=1+.45*Math.sin(this.t*.23)*Math.sin(this.t*.071+1);u.drift.value.x+=w.x*g*dt;u.drift.value.z+=w.z*g*dt;
  V.setFromMatrixPosition(cam.matrixWorld);V2.subVectors(V,this.lastCam).multiplyScalar(1/Math.max(dt,1e-4));if(V2.lengthSq()>9e3)V2.set(0,0,0);u.cam.value.lerp(V2,.4);this.lastCam.copy(V);
  const H=c.renderer?.domElement?.height||1080;u.pix.value=Math.tan((cam.fov||50)*Math.PI/360)/H;
  for(const j of this.jets)if(j.until>this.t)this._jet(j,dt);for(const s of this.shells)if(s.on&&this.t>=s.at){s.on=false;this._burst(s)}
  u.trail.value=this.tracks.head-1;this.puffs.flush(this.t);this.chunks.flush(this.t);this.sparks.flush(this.t);this.conf.flush(this.t);this.tracks.flush(this.t)}
 dispose(){this.ctx.scene.remove(this.group);this.group.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});this.noise.dispose();this.atA.dispose();this.atB.dispose()}
}
const E0={},KINDS=new Set(['powder','ice','dust','dirt','smoke','spark','confetti','splash','exhaust']);
const SURF={snow:0,ice:1,dirt:2,grass:3,asphalt:4,concrete:4,water:-1,steel:-1,wood:-1};
const PAPER=[0xff2b3a,0xffc21a,0x18a7ff,0x19c96b,0xff5cc0,0xffffff,0x7a3cff,0xff7a12,0xd8b24a];
