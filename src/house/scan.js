// Scanned materials for things that keep their own colour: the scan gives grain, roughness and relief, the owner gives the hue.
import * as THREE from 'three/webgpu';
import {texture,vec2,vec4,int,float,uv,clamp,normalMap,mix,vec3,Fn} from 'three/tsl';
import {T,L,G,TILE,GTILE,nEnc} from '../g2/tex.js';
export {L,G,TILE,GTILE,nEnc};
const at=(t,u,l)=>texture(t,u).depth(int(l));
// colour of the scan divided by its own average, so 1 = no change; w = roughness
export const ratio=(u,l,ground)=>{const A=ground?T.galb:T.alb;return clamp(at(A,u,l).rgb.div(at(A,vec2(.5),l).level(int(12)).rgb.max(.02)),0,2.6)};
export const relief=(u,l,ground)=>at(ground?T.gnrm:T.nrm,u,l);
// a standard material on a scan. o: ground, tint (keep = 0..1 how much of the scan's own colour), bump, rough (multiplier), size = metres per uv unit
export function scanned(layer,{ground=false,own=1,bump=1,rough=1,size=[1,1],mul=[1,1,1],turn=false,...rest}={}){
  const m=new THREE.MeshStandardNodeMaterial({vertexColors:true,...rest}),t=(ground?GTILE:TILE)[layer]||1,q=uv().mul(vec2(size[0]/t,size[1]/t)),u=turn?q.yx:q,n=relief(u,layer,ground);
  m.colorNode=vec4((own?at(ground?T.galb:T.alb,u,layer).rgb:mix(vec3(1),ratio(u,layer,ground),1)).mul(vec3(...mul)).mul(n.a.mul(.4).add(.6)),1);m.roughnessNode=clamp(n.b.mul(rough),.05,1);m.aoNode=n.a;m.normalNode=normalMap(nEnc(n),vec2(turn?-bump:bump,bump));m.userData.size=size;return m}
