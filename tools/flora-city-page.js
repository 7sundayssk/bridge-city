// in-game light and real streets, without waiting for the rest of the game: engine + sky + map ground + flora
import * as THREE from 'three/webgpu';import {attribute,mix,vec3,positionWorld,mx_noise_float} from 'three/tsl';
import {Engine} from '../src/g2/engine.js';import {Sky} from '../src/g2/sky.js';import {U,ENV} from '../src/g2/env.js';import {loadTextures,galb,G} from '../src/g2/tex.js';
import {loadCity} from '../src/core/data.js';import {World} from '../src/world/world.js';import {buildFlora,Grass} from '../src/g2/flora.js';import {Ground} from '../src/g2/ground.js';import {cityPlants} from '../src/g2/flora-city.js';
const O=window.__opt,q=O.q??2;(async()=>{ENV.quality=q;ENV.season=O.season||'summer';U.snow.value=ENV.season==='winter'?1:0;
 const en=await new Engine({quality:q,fixed:true,webgl:!!O.webgl}).init();document.body.appendChild(en.renderer.domElement);en.renderer.domElement.style.cssText='position:fixed;inset:0;width:100vw;height:100vh';await loadTextures(q);
 const w=new World(await loadCity()),sky=new Sky(en.scene,en.renderer,{q,season:ENV.season},en);sky.set(O.hour??15);
 let t0=performance.now();const T=[];const pits=cityPlants(w,(kind,x,z,rot,s)=>T.push({kind,x,z,y:w.terrain(x,z),rot,s}));console.log('LOG plants',T.length,(performance.now()-t0|0)+'ms',JSON.stringify(T.reduce((a,t)=>(a[t.kind]=(a[t.kind]||0)+1,a),{})));
 for(const t of O.add||[])T.push({...t,y:t.y??w.terrain(t.x,t.z)});
 t0=performance.now();const f=buildFlora({trees:T,world:w,beds:O.beds});console.log('LOG flora ms',performance.now()-t0|0);en.scene.add(f.group);const g=O.nograss?null:new Grass(w,{quality:['low','medium','high'][q],q,season:ENV.season});if(g)en.scene.add(g.group);
 const gr=new Ground(w,{season:ENV.season,q,quality:['low','medium','high'][q],renderer:en.renderer,engine:en});en.scene.add(gr.group);w.ground=gr;const ground=(x,z)=>gr.update(x,z,30);
 let tt=0;const c=en.camera;const frame=async dt=>{tt+=dt;sky.update(c.position,tt);f.update(dt,c.position,c);g?.update(c.position.x,c.position.z,dt);en.render(en.scene,c,dt);await new Promise(r=>requestAnimationFrame(r))};
 window.__views=O.views;window.__show=async i=>{const v=O.views[i];const[x,z,tx,tz,up=1.7,tup=4,fov=60]=v;const y=w.heightAt(x,z,1e9);if(!v.still)ground(x+(tx-x)*.3,z+(tz-z)*.3);c.position.set(x,y+up,z);c.fov=fov;c.updateProjectionMatrix();c.lookAt(tx,w.terrain(tx,tz)+tup,tz);for(let k=0;k<(O.frames||70);k++)await frame(1/60);const t=performance.now();for(let k=0;k<30;k++)await frame(1/60);return{...en.info,ms:+((performance.now()-t)/30).toFixed(1),...f.stats,g:g?.stats,cpu:window.__cpu}};
 window.__ready=1})().catch(e=>{console.error('FATAL '+(e.stack||e));window.__err=1});
