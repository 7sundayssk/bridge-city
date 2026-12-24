// A 700 m stretch of made-up river with one bridge pier row, for looking at the water alone. node tools/view.mjs tools/try-water.js water '{"season":"summer"}' 1280 720
import * as THREE from 'three/webgpu';import {Water} from '../src/g2/water.js';import {U,ENV} from '../src/g2/env.js';import {loadTextures} from '../src/g2/tex.js';
export default async ctx=>{await loadTextures(2);ENV.season=ctx.season;const R=[];for(let z=1600;z>=-6800;z-=40)R.push([1300+Math.sin(z*.004)*30,z]);for(let z=-6800;z<=1600;z+=40)R.push([1100+Math.sin(z*.004)*30,z]);
  const deck={key:'t',kind:'univ',half:7,line:[{x:1060,y:14,z:-600},{x:1360,y:14,z:-600}]},mid=z=>1200+Math.sin(z*.004)*30;
  const world={d:{river:[R],bld:[],trees:[],lamps:[],ponds:[]},decks:[deck],bounds:{minX:0,maxX:2600,minZ:-6400,maxZ:1280},terrain:(x,z)=>{const e=Math.abs(x-mid(z))-100;return e<0?-3.2:Math.min(14,e*.4)}};
  const c=h=>({value:new THREE.Color(h)}),sky={env:ctx.scene.environment,u:{uHor:c('#b9cde0'),uGlow:c('#ffe9c8'),uZen:c('#3b6fb5')}};
  const w=new Water(world,sky,{season:ctx.season,q:2,engine:{scene:ctx.scene,sun:ctx.sun}});ctx.scene.add(w.mesh);ctx.addUpdate((dt,t)=>{U.time.value=t;w.update(t)});
  return[{pos:[1105,2.4,-560],look:[1200,0,-620],fov:55},{pos:[1200,14,-520],look:[1200,0,-640],fov:55},{pos:[1200,140,-450],look:[1200,0,-640],fov:55}]}
