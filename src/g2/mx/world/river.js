// The South Saskatchewan: living, reflecting water in summer, black ice and wind-drifted snow in winter. river(world) builds world.water.
import * as THREE from 'three/webgpu';
import {waveTex,noiseTex,iceTex,riverMap} from './river-tex.js';import {riverMat,uniforms,NS} from './river-mat.js';import {shore} from './river-shore.js';
let wave,noise,ice;const F=new THREE.Frustum(),PV=new THREE.Matrix4();
// rings of growing radius round the camera: 0.4 m cells at your feet, one flat sheet at the horizon
function disc(A=112,Rn=64){const p=[0,0,0],id=[];for(let i=0;i<Rn;i++){const r=i<44?.5+i*.55+i*i*.045:112*Math.pow(3600/112,(i-44)/(Rn-45));for(let j=0;j<A;j++){const a=(j+(i&1)*.5)/A*Math.PI*2;p.push(Math.sin(a)*r,0,Math.cos(a)*r)}}
  for(let j=0;j<A;j++)id.push(0,1+j,1+(j+1)%A);for(let i=0;i<Rn-1;i++)for(let j=0;j<A;j++){const o=i&1,a=1+i*A+j,b=1+i*A+(j+1)%A,c=a+A,d=b+A;o?id.push(a,c,d,a,d,b):id.push(a,c,b,b,c,d)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));const n=new Float32Array(p.length);for(let i=1;i<n.length;i+=3)n[i]=1;g.setAttribute('normal',new THREE.BufferAttribute(n,3));g.setIndex(id);return g}
export function river(world){const S=world.riv={U:uniforms(),hide:[],on:[],scan:0,n:0,k:0};wave=wave||waveTex();noise=noise||noiseTex();if(world.winter)ice=ice||iceTex();S.map=riverMap(world);
  const{m,refl}=riverMat(world,S.U,{wave,noise,ice,map:S.map});const o=world.water=new THREE.Mesh(disc(),m);o.name='river';o.frustumCulled=false;o.receiveShadow=true;o.renderOrder=-10;world.group.add(o);
  S.refl=refl;if(refl){world.group.add(refl.target);const b=refl.reflector,u=b.updateBefore.bind(b);b.updateBefore=f=>{
    // the mirror is redrawn every second frame, sooner when the camera jumps; the shader looks it up through the camera it was drawn with
    const c=f.camera,E=c.matrixWorld.elements,p=S.pm;if(S.half!==false&&p&&S.skip&&Math.hypot(E[12]-p[12],E[13]-p[13],E[14]-p[14])<2&&E[8]*p[8]+E[9]*p[9]+E[10]*p[10]>.997){S.skip=0;return}
    S.skip=1;(S.pm=p||[]).splice(0,16,...E);S.U.pv.value.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);const L=S.hide,V=S.on;for(let i=0;i<L.length;i++){V[i]=L[i].visible;L[i].visible=false}try{return u(f)}finally{for(let i=0;i<L.length;i++)L[i].visible=V[i]}}}
  world.group.add(shore(world,S.map,noise));
  o.geometry.addEventListener('dispose',()=>{refl?.dispose();m.dispose();S.map.tex.dispose()});
  S.last=-99;world.splash=(x,z,size=1)=>{S.last=S.U.now.value;S.U.ring.array[S.k++%NS].set(x,z,S.U.now.value,Math.min(2.5,size))};
  world.wake=(x,z,yaw,speed)=>{S.U.wk.value.set(x,z,Math.sin(yaw),Math.cos(yaw));S.wake=Math.min(1,speed/9)}}
export function updateRiver(world,dt,cam){const S=world.riv,U=S.U,c=world.ctx.camera;U.now.value+=dt;U.jit.value=(U.jit.value+.61803)%1;U.cam.value.copy(cam);U.env.value=world.ctx.scene.environmentIntensity||1;
  S.wake=Math.max(0,(S.wake||0)-dt*.8);U.wks.value=S.wake;U.busy.value=S.wake>0||U.now.value-S.last<7?1:0;
  // no river on screen: no water, no mirror pass
  c.updateMatrixWorld();F.setFromProjectionMatrix(PV.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse),c.coordinateSystem);let v=false;const B=S.map.boxes;for(let i=0;i<B.length&&!v;i++)v=F.intersectsBox(B[i]);world.water.visible=v;
  if((S.scan-=dt)<=0){S.scan=1.5;S.rings?.();S.hide.length=0;world.ctx.scene.traverse(o=>{if(o.name==='fx'||o.userData.noReflect)S.hide.push(o)})}}
