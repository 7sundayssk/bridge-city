// Scanned materials for things that keep their own colour: the scan gives grain, roughness and relief, the owner gives the hue.
import * as THREE from 'three/webgpu';
import {texture,vec2,vec4,int,float,uv,clamp,normalMap,mix,vec3,modelViewMatrix,cameraProjectionMatrix,positionGeometry,attribute,smoothstep,length,max} from 'three/tsl';
import {T,L,G,TILE,GTILE,nEnc} from '../g2/tex.js';
export {L,G,TILE,GTILE,nEnc};
const at=(t,u,l)=>texture(t,u).depth(int(l));
// colour of the scan divided by its own average, so 1 = no change; w = roughness
export const ratio=(u,l,ground)=>{const A=ground?T.galb:T.alb;return clamp(at(A,u,l).rgb.div(at(A,vec2(.5),l).level(int(12)).rgb.max(.02)),0,2.6)};
export const relief=(u,l,ground)=>at(ground?T.gnrm:T.nrm,u,l);
// a standard material on a scan. o: ground, tint (keep = 0..1 how much of the scan's own colour), bump, rough (multiplier), size = metres per uv unit
export function scanned(layer,{ground=false,own=1,bump=1,rough=1,size=[1,1],mul=[1,1,1],vary=1,turn=false,...rest}={}){
  const m=new THREE.MeshStandardNodeMaterial({vertexColors:true,...rest}),t=(ground?GTILE:TILE)[layer]||1,q=uv().mul(vec2(size[0]/t,size[1]/t)),u=turn?q.yx:q,n=relief(u,layer,ground);
  m.colorNode=vec4((own?at(ground?T.galb:T.alb,u,layer).rgb:mix(vec3(1),ratio(u,layer,ground),vary)).mul(vec3(...mul)).mul(mix(float(1),n.a.mul(.4).add(.6),Math.min(1,bump))),1);m.roughnessNode=clamp(n.b.mul(rough),.05,1);m.aoNode=n.a;m.normalNode=normalMap(nEnc(n),vec2(turn?-bump:bump,bump));m.userData.size=size;return m}
// soft round dots (snow, spray): an instanced card per point that always faces the camera. attr = InstancedBufferAttribute xyz, moved by the owner
export function dots(attr,{size=.05,color=[1,1,1],opacity=.8}={}){
  const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setAttribute('normal',new THREE.Float32BufferAttribute([0,0,1,0,0,1,0,0,1,0,0,1],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));g.setIndex([0,1,2,0,2,3]);g.setAttribute('iAt',attr);g.instanceCount=attr.count;
  const m=new THREE.MeshBasicNodeMaterial({transparent:true,depthWrite:false});const c=modelViewMatrix.mul(vec4(attribute('iAt','vec3'),1)),s=max(float(size*.5),c.z.negate().mul(.0011));
  m.vertexNode=cameraProjectionMatrix.mul(vec4(c.xy.add(positionGeometry.xy.mul(s)),c.zw));m.colorNode=vec3(...color);m.opacityNode=smoothstep(1,.25,length(uv().sub(.5)).mul(2)).mul(opacity).mul(float(size*.5).div(s));
  const o=new THREE.Mesh(g,m);o.frustumCulled=false;return o}
