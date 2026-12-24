// The Clubhouse alone (room, counter, wall, signs), without the Avenue Building round it: node tools/view.mjs tools/try-club.js club '{"season":"summer","range":30,"el":35,"az":300,"noGround":true}' 1280 720
import {materials} from '../src/g2/mat.js';import {loadTextures} from '../src/g2/tex.js';import {U,ENV} from '../src/g2/env.js';import {buildClubhouse} from '../src/g2/stores/clubhouse.js';
const ring=[[-30.8,412.7],[-60.5,404.2],[-48.4,364.8],[-18.7,373.8]];
export default async ctx=>{ENV.season=ctx.season;ENV.quality=2;await loadTextures(2);materials();U.night.value=ctx.opt.night||0;U.sunDir.value.copy(ctx.sun);
  const b={id:'w427624847',i:1,ring,h:19.8,y0:0,lo:-.3,top:19.8,box:[-60.5,-18.7,364.8,412.7]},G=buildClubhouse({d:{bld:[b]}});ctx.scene.add(G);const v=(x,y,z,X,Y,Z,fov=62)=>{const c=Math.cos(G.rotation.y),s=Math.sin(G.rotation.y),p=(x,y,z)=>[G.position.x+x*c+z*s,G.position.y+y,G.position.z-x*s+z*c];return{pos:p(x,y,z),look:p(X,Y,Z),fov}};
  return[v(26.2,1.6,-3.2,26.2,1.75,-8.7,70),v(19.3,1.65,-6.4,28,1.9,-2.6,80),v(20.4,1.65,-2.2,11,1.7,-6,75),v(24.4,1.5,-4.2,24.3,1.1,-2.3,60),v(29.5,1.7,-3.8,18,2.7,-6.5,75)]};
