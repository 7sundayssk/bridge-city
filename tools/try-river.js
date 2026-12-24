// River Landing towers alone: node tools/view.mjs tools/try-river.js river '{"season":"summer","range":120,"el":40,"az":200,"key":"remai","views":[[x,y,z,tx,ty,tz,fov],...]}'
import * as THREE from 'three/webgpu';
import {LANDMARKS} from '../src/world/landmarks.js';import {loadTextures} from '../src/g2/tex.js';import {materials} from '../src/g2/mat.js';
export default async ctx=>{const O=ctx.opt||ctx.O||window.__opt||{};await loadTextures(ctx.quality??2);materials();const gr=new THREE.Mesh(new THREE.PlaneGeometry(1600,1600),new THREE.MeshStandardMaterial({color:0x77756f,roughness:.95}));gr.rotation.x=-Math.PI/2;gr.receiveShadow=true;ctx.scene.add(gr);
  for(const k of['remai','eastTower','alt','no1','renaissance','radisson']){const l=LANDMARKS.find(l=>l.key===k),g=l.build({season:'summer',THREE});g.position.set(l.x+300,0,l.z-770);ctx.scene.add(g);g.traverse(o=>{if(o.geometry)console.log('LOG',o.name,o.geometry.index.count/3+' tris')});if(O.far){const d=g.children[0];d.autoUpdate=false;d.levels[0].object.visible=false;d.levels[1].object.visible=true}}
  return(O.views||[[60,4,40,-60,10,15,60]]).map(v=>({pos:v.slice(0,3),look:v.slice(3,6),fov:v[6]}))}
