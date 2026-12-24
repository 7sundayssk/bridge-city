import {CatHerd,COATS} from '../src/game/critters-cat.js';import {BirdHerd,GooseHerd} from '../src/game/critters-bird.js';import {BeastHerd} from '../src/game/quest-beasts.js';import {FolkHerd} from '../src/game/critters-folk.js';
import {DogHerd} from '../src/people/dog.js';
export default async ctx=>{const {THREE,scene}=ctx,V=(x,y,z)=>new THREE.Vector3(x,y,z);
  const C=new CatHerd(scene,20),B=new BirdHerd(scene,20),G=new GooseHerd(scene,4),M=new BeastHerd(scene,'moose',1),K=new BeastHerd(scene,'cow',3),F=new FolkHerd(scene,6);
  const cats=COATS.map((c,i)=>C.make({pos:V((i%4)*.62-.93,0,-Math.floor(i/4)*.75),h:Math.PI+.5-(i%3)*.35,coat:i,seed:(i*.37+.1)%1,eye:(i*.31)%1,speed:0,act:['sit','stand','stand','sit','loaf','stand','sit','stand'][i]}));
  cats.push(C.make({pos:V(1.7,0,-.4),h:-1.2,coat:5,seed:.9,eye:.1,speed:4.2,act:'run'}));
  const birds=[0,1,2,3,3,2,0].map((k,i)=>({pos:V(i*.36-1.1,i>4?.6:0,6-.1*(i%2)),h:Math.PI*.75+i*.5,kind:k,seed:(i*.29+.05)%1,fly:i>4,flap:1+i,peck:0,hat:i===1}));
  const geese=[{pos:V(-1,0,12),h:2.2,speed:0},{pos:V(.4,0,12.2),h:-2.3,speed:.6,wing:1,flap:.6},{pos:V(1.9,0,12),h:3.4,speed:0,neck:.3,hat:true}];
  const mo={pos:V(-3,0,20),h:2.3,speed:0,seed:.3,items:[1,1,1],nest:1},cows=[0,1,2].map(i=>({pos:V(1.2+i*2.2,0,20.5),h:2.4+i*.8,speed:0,seed:[.2,.7,.45][i],graze:i===1?1:0}));
  let r=0;const rng=()=>(r=(r*16807+12345)%2147483647)/2147483647,folk=[0,1,2,3,4].map(i=>({pos:V(i*1-2,0,30),h:Math.PI+.2,speed:i?1.5+i*.4:0,phase:i*.3,look:F.dress(rng,i%2),down:0,near:0,id:i}));
  const D=new DogHerd(scene,6),dogs=[0,1,2,3].map(i=>({x:i*.95-1.4,y:0,z:40,h:2.2+i*.55,t:0,speed:i%2?1.2:0,coat:i,seed:i*.23}));let at=[0,0];ctx.addUpdate((dt,t)=>{C.begin(...at);for(const c of cats)C.draw(c,dt,t);C.end();B.begin(...at);for(const b of birds)B.draw(b,dt,t);B.end();G.begin(...at);for(const g of geese)G.draw(g,dt,t);G.end();M.begin(...at);M.draw(mo,dt,t);M.end();K.begin(...at);for(const c of cows)K.draw(c,dt,t);K.end();F.begin(...at);for(const m of folk)F.draw(m,dt,t);F.end();D.begin(...at);for(const d of dogs){d.t+=dt*11*(d.speed>0);D.draw(d,t)}D.end()});
  const view=(p,l,fov,frames=26)=>({pos:p,look:l,fov,frames,before:()=>{at=[p[0],p[2]]}});
  const all=[view([.1,.75,2.5],[.1,.28,-.35],36),view([-.75,.5,1.05],[-.8,.38,0],32),view([0,.55,8.1],[0,.22,6],34),view([.4,1.1,15.6],[.4,.75,12],38),view([.8,1.7,26.5],[.8,1.2,20],46),view([0,1.5,34],[0,1,30],46),view([0,.95,43],[0,.38,40],38)];return ctx.opt.pick?ctx.opt.pick.map(i=>all[i]):all}
