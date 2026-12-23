import * as THREE from 'three/webgpu';import {buildFlora} from '../src/g2/flora.js';import {ENV,U} from '../src/g2/env.js';
export default async ctx=>{const o=ctx.opt;ENV.season=o.season||'summer';ENV.quality=o.q??2;U.snow.value=ENV.season==='winter'?1:0;U.sunDir.value.copy(ctx.sun);
 ctx.scene.traverse(m=>{if(m.isSkyMesh)m.visible=false});ctx.scene.background=new THREE.Color(.42,.62,.95).multiplyScalar(2.2);
 const T=[];const S=[];const mode=o.mode||'line';
 if(mode==='line'){const K=o.kinds||['elm0','ash0','maple0','poplar0','aspen0','willow0','spruce0','pine0'];K.forEach((k,i)=>T.push({x:(i-(K.length-1)/2)*(o.gap||12),y:0,z:0,kind:k,s:1,rot:.3}))}
 if(mode==='street'){for(let i=0;i<26;i++)for(const s of[-1,1]){T.push({x:s*8.5+(i%3-1)*.3,y:0,z:12-i*9.5,kind:'elm',s:1});if(i%2)T.push({x:s*24,y:0,z:8-i*9.5,kind:['ash','maple','spruce','elm','crab'][i%5],s:.9});S.push({x:s*17,y:0,z:10-i*8,kind:['lilac','shrub','juniper','hedge'][i%4],s:1})}}
 const t0=performance.now();const f=buildFlora({trees:T,shrubs:S});console.log('LOG build ms',performance.now()-t0|0);ctx.scene.add(f.group);ctx.addUpdate(dt=>f.update(dt,ctx.camera.position,ctx.camera));window.__f=f;
 return o.views||[{pos:[0,5,62],look:[0,7,0],fov:50,frames:40}]}
