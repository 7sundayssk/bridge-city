// node tools/view.mjs tools/try-people.js people '{"season":"summer","range":10,"el":35,"az":140,"set":"line"}' 1600 900     sets: line, faces, hats, winter, crowd, kid, poses
import './blend/people/embed.js';import * as THREE from 'three/webgpu';import {createCharacter,DEFAULT_LOOK,BECKETT,RAGS,randomLook} from '../src/people/character.js';import {U} from '../src/g2/env.js';import {Animator} from '../src/people/anim.js';
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const G='#c58a69',L=(o)=>({...DEFAULT_LOOK,beard:'none',hat:'none',topText:'',...o});
export const CAST=[
 L({name:'Hero',hat:'cap',beard:'stubble',topText:'SEVEN SUNDAYS'}),
 L({top:'crew',topColor:'#2343a4',topText:'SEVEN SUNDAYS',hairStyle:'messy',hairColor:'#5a3a22',beard:'moustache',skin:'#e6b793',bottomColor:'#23304a',shoeColor:'#efe6d2'}),
 L({body:'f',height:1.68,top:'plaid',topColor:'#9c2f2c',hairStyle:'long',hairColor:'#573623',skin:'#f0c9ac',bottomColor:'#28405f',shoes:'boots',shoeColor:'#7a4a28',build:.35}),
 L({top:'tee',topColor:'#efe6d6',topText:'7S',hairStyle:'curls',hairColor:'#17171a',skin:'#79442d',bottom:'shorts',bottomColor:'#4b5a45',beard:'short',beardColor:'#17171a',shoeColor:'#22252c'}),
 L({body:'f',height:1.72,top:'jersey',topColor:'#1f5a3f',hairStyle:'ponytail',hairColor:'#b38650',skin:'#dda782',bottom:'joggers',bottomColor:'#2b2d33',topText:'BRIDGE CITY'}),
 L({top:'jacket',topColor:'#6d5a35',hairStyle:'short',hairColor:'#544737',beard:'full',beardColor:'#6b4a30',skin:'#e6b793',bottom:'cargo',bottomColor:'#4e4a3a',shoes:'boots',shoeColor:'#40342b',build:.95,glasses:'clear',hat:'trucker',hatColor:'#22334e'}),
 {...BECKETT}];
export default async ctx=>{const set=ctx.opt.set||'line',cs=[],put=(l,x,z,ry=0,lod=0)=>{const c=createCharacter(l,{lod});c.group.position.set(x,0,z);c.group.rotation.y=ry;ctx.scene.add(c.group);cs.push(c);c.setPose({forearmL:[.22,0,0],forearmR:[.22,0,0],fingersL:[0,0,.35],fingersR:[0,0,-.35]});return c};
 U.snow.value=ctx.season==='winter'?1:0;const F=(i,d=.95,y=1.62,s=0)=>({pos:[i*.9+s,y+.03,-d],look:[i*.9,y,0],fov:26});
 if(set==='line'){CAST.forEach((l,i)=>put(l,(i-3)*.95,0));return[{pos:[0,1.35,-6.6],look:[0,.92,0],fov:36},{pos:[-3.0,1.5,-3.0],look:[-1.9,1.05,0],fov:40},{pos:[2.9,1.4,-3.1],look:[1.9,1.0,0],fov:40},{pos:[0,1.5,5.6],look:[0,.95,0],fov:42}]}
 if(set==='faces'){CAST.forEach((l,i)=>put(l,(i-3)*.9,0));return[-3,-2,-1,0,1,2,3].map(i=>F(i,1.05,i===3?1.06:i===-1||i===1?1.53:1.68,i%2?.35:-.12))}
 if(set==='kid'){put(BECKETT,0,0);put({...BECKETT,...RAGS},1.0,0);put(L({...RAGS,hat:'none',topText:''}),2,0);return[{pos:[-.5,1.0,-2.4],look:[0,.68,0],fov:32},{pos:[.1,1.02,-1.0],look:[0,1.0,0],fov:30},{pos:[1.5,1.1,-3.2],look:[1.5,.85,0],fov:36}]}
 if(set==='winter'){const r=rng(5);for(let i=0;i<7;i++)put({...randomLook(r,'winter'),...(i===2?{hairStyle:'long',body:'f'}:{})},(i-3)*.95,0);return[{pos:[0,1.35,-6.6],look:[0,.92,0],fov:36},{pos:[-1.6,1.6,-2.6],look:[-1.2,1.2,0],fov:40},{pos:[0,1.5,5.0],look:[0,1.0,0],fov:42}]}
 if(set==='hats'){['cap','trucker','toque','backcap','cap','toque','cap'].forEach((h,i)=>put({...CAST[i],hat:h,hatColor:['#263b32','#b73829','#c28b32','#22334e','#efe0c4','#722737','#22334e'][i]},(i-3)*.9,0));return[-3,-2,-1,0,1,2,3].map(i=>F(i,1.1,i===3?1.08:i===-1||i===1?1.55:1.70,i%2?.5:-.4))}
 if(set==='lod'){CAST.forEach((l,i)=>{put(l,(i-3)*.95,0,0,1)});return[{pos:[0,1.35,-6.6],look:[0,.92,0],fov:36},{pos:[0,1.6,-14],look:[0,.9,0],fov:36}]}
 if(set==='poses'){const M=[['foot',1.5],['foot',5.2],['sit',0],['drive',0],['handsup',0],['punch',0],['ragdoll',0],['swim',1]];const as=M.map(([m,v],i)=>{const c=put(CAST[i%7],(i-3.5)*1.25,0,i%2?.7:-.7);const a=new Animator(c);a.mm=m;a.vv=v;return a});
  ctx.addUpdate(dt=>as.forEach(a=>{if(a.mm==='punch'&&a.elapsed>.3)return;a.update(Math.min(dt,.016),{mode:a.mm,speed:a.vv,grounded:true})}));return[{pos:[-3.1,1.5,-4.2],look:[-2.5,.85,0],fov:46,frames:40},{pos:[3.1,1.5,-4.2],look:[2.6,.85,0],fov:46},{pos:[-2.5,1.4,4.2],look:[-2.5,.85,0],fov:46}]}
 if(set==='crowd'){const r=rng(9);const t0=performance.now();for(let i=0;i<60;i++)put(randomLook(r,ctx.season),(i%10-4.5)*1.1+r()*.4,Math.floor(i/10)*1.5-2+r()*.5,r()*6.3,i<6?0:1);console.log('LOG build ms '+(performance.now()-t0).toFixed(0)+' tris '+cs.reduce((s,c)=>s+c.mesh.geometry.index.count/3,0));ctx.addUpdate((dt,t)=>cs.forEach((c,i)=>{const a=Math.sin(t*5+i)*.5;c.setPose({thighL:[a,0,0],thighR:[-a,0,0],upperArmL:[-a*.7,0,-.13],upperArmR:[a*.7,0,.13],shinL:[-Math.max(0,-a)*1.2-.1,0,0],shinR:[-Math.max(0,a)*1.2-.1,0,0]})}));return[{pos:[0,2.2,-9],look:[0,.9,1],fov:45},{pos:[5,1.6,-5],look:[0,1,1],fov:45}]}
};
