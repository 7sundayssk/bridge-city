import { TAU } from './landmarks-geometry.js';
import { stone, pale, copper } from './landmarks-facades.js';
import { ferrisGroup, carouselGroup, trainGroup } from '../g2/landmarks/playland.js';

const gold=0xeaae38;
export function vimy(b,{p}){
  b.prism(stone,p,0,.61);
  b.post(pale,0,0,.61,.77,4.36,4.36,24);
  for(let i=0;i<10;i++){
    const a=TAU*i/10,x=3.61*Math.cos(a),z=3.61*Math.sin(a);
    b.post(pale,x,z,.77,5.31,.25,.19,10);
    for(const y of [.77,5.04])b.post(stone,x,z,y,y+.28,.35,.35);
    b.post(pale,x,z,1.06,1.21,.29,.26);
  }
  b.post(stone,0,0,5.31,5.99,4.11,4.19,24);
  b.post(pale,0,0,5.99,6.24,4.49,4.49,24);
  for(let i=0;i<7;i++){
    const a=i*Math.PI/14,t=(i+1)*Math.PI/14;
    b.post(copper,0,0,6.24+2.83*Math.sin(a),6.24+2.83*Math.sin(t),4.24*Math.cos(a),4.24*Math.cos(t),24,false);
  }
  b.post(0x627667,0,0,9.04,9.81,.17,.061);
  b.ball(gold,0,9.6,0,.21);
}
// the Kinsmen Park rides are modelled in src/g2/landmarks/playland.js
export function ferrisWheel(b,site){b.group=()=>ferrisGroup(site)}
export function carousel(b){b.group=carouselGroup}
export function trainStation(b,site){b.group=()=>trainGroup(site)}
