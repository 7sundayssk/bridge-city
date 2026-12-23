// Downtown landmarks alone: node tools/view.mjs tools/try-lmdown.js lmd '{"season":"summer","range":120,"el":42,"az":150,"keys":["midtown"],"views":[[az,dist,up,lookUp,fov],...]}'
import * as THREE from 'three/webgpu';
import {LANDMARKS} from '../src/world/landmarks.js';import {loadTextures} from '../src/g2/tex.js';import {materials} from '../src/g2/mat.js';
export default async ctx=>{const O=ctx.opt||ctx.O||window.__opt||{},keys=O.keys||['cityHall'],out=[];await loadTextures(ctx.quality??2);materials();
  const gr=new THREE.Mesh(new THREE.PlaneGeometry(1600,1600),new THREE.MeshStandardMaterial({color:0x77756f,roughness:.95}));gr.rotation.x=-Math.PI/2;gr.receiveShadow=true;ctx.scene.add(gr);let X=0;
  for(const k of keys){const l=LANDMARKS.find(l=>l.key===k);if(!l){console.error('no landmark '+k);continue}const t=performance.now(),g=l.build({season:ctx.season||'summer',THREE});g.position.set(X,0,0);g.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});ctx.scene.add(g);let tri=0;g.traverse(o=>{if(o.geometry)tri+=o.geometry.index.count/3});console.log('LOG',k,Math.round(performance.now()-t)+'ms',tri+' tris');
    for(const[az,d,up,lu,fov,ox=0,oz=0]of O.views||[[20,70,2,14,55],[200,70,2,14,55]]){const a=az*Math.PI/180;out.push({pos:[X+ox+Math.sin(a)*d,up,oz-Math.cos(a)*d],look:[X+ox,lu,oz],fov})}X+=400}
  return out};
