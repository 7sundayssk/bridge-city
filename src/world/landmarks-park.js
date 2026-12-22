import { TAU, rect } from './landmarks-geometry.js';
import { stone, pale, copper, roof, windows } from './landmarks-facades.js';

const steel=0x42636b,cream=0xf7e8c6,red=0xb3392b,gold=0xeaae38,black=0x343334;
const colours=[red,gold,0x287c93,0x78a840,0xdf7442,0x5781bd];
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
export function ferrisWheel(b,{p}){
  b.prism(0x858783,p,0,.26);
  const axis=9.12,r=7.48;
  for(const sign of [-1,1]){
    for(const side of [-1,1])b.rod(steel,[sign*3.17,.23,side*4.41],[sign*1.51,axis,0],.24,.167);
    const point=(j,radius)=>[sign*1.12,axis+Math.sin(TAU*j/24)*radius,Math.cos(TAU*j/24)*radius];
    for(let j=0;j<24;j++){
      const q=point(j,r);
      b.rod(cream,point(j,1.06),q,.074,.05,4,false);
      b.rod(red,q,point(j+1,r),.139,.139,5,false);
      b.rod(cream,point(j,r-.89),point(j+1,r-.89),.077,.077,4,false);
      b.rod(gold,q,point(j+1,r-.89),.045,.045,4,false);
      if(sign===1&&j%2===0){
        const [,y,z]=q,c=colours[(j/2)%6];
        b.rod(gold,[-1.29,y,z],[1.29,y,z],.092);
        b.box(c,0,y-.99,z,2.04,.64,1.27);
        b.box(cream,0,y-.63,z,2.09,.098,1.31);
        for(const k of [-1,1])b.rod(steel,[k*.94,y,z],[k*.94,y-.76,z],.057);
      }
    }
    b.rod(gold,[sign*.95,axis,0],[sign*1.55,axis,0],1.12,1.12,16);
  }
  b.rod(steel,[-2.07,axis,0],[2.07,axis,0],.355);
}
export function carousel(b){
  b.post(0x8d5540,0,0,0,.46,5.87,5.87,24);
  b.post(gold,0,0,.46,.57,5.99,5.99,24);
  b.post(red,0,0,.57,4.14,1.37,1.79,12);
  for(let i=0;i<24;i++){
    const a=i*TAU/24,t=(i+1)*TAU/24,c=i%2?cream:red;
    const p=[6.03*Math.cos(a),4.07,6.03*Math.sin(a)],q=[6.03*Math.cos(t),4.07,6.03*Math.sin(t)];
    b.face(c,p,[0,6.44,0],q);b.face(c,q,[0,6.4,0],p);
    b.face(c,[p[0],3.56,p[2]],p,q,[q[0],3.56,q[2]]);
    b.rod(gold,p,q,.087,.087,5,false);
    const r=i%2?3.24:4.81,x=r*Math.cos(a),z=r*Math.sin(a),y=1.55+.23*Math.sin(a*5);
    b.post(gold,x,z,.57,4.54,.049);
    const horse=[cream,0x7c4e35,0xc99769][i%3];
    const pt=(d,h)=>[x-d*Math.sin(a),y+h,z+d*Math.cos(a)];
    b.box(horse,x,y,z,.42,.49,1.18,a);
    b.box(colours[i%6],x,y+.216,z,.49,.17,.62,a);
    b.rod(horse,pt(.34,0),pt(.61,.67),.23,.148);
    b.box(horse,...pt(.74,.63),.32,.329,.5,a);
    for(const s of [-1,1])b.rod(horse,pt(s*.38,-.18),pt(s*.6,-.69),.117,.081,5);
  }
  b.post(gold,0,0,6.34,7.37,.1,.056);
  b.box(red,.48,7.09,0,.96,.49,.041);
}
export function trainStation(b,{p}){
  b.prism(0x958778,p,0,.18);
  const kiosk=rect(-13,-.11,11.88,6.51);
  b.prism(0xb64932,kiosk,.18,3.64);
  windows(b,kiosk,.31,3.41,1,2.41,{border:cream,sill:cream});
  roof(b,steel,-13,-.11,13.49,8.01,3.64,5.83,0,1.8,cream);
  for(const x of [-5,1,7,13,19])for(const z of [-3.74,3.21])b.post(cream,x,z,.18,3.61,.121);
  roof(b,steel,7.18,-.29,26.07,8.42,3.59,5.16,0,2.27,cream);
  // Narrow gauge display train at the platform.
  for(const z of [-2.54,-1.65])b.box(black,7,.25,z,26,.14,.087);
  for(let i=0;i<4;i++){
    const x=16.84-i*5.86,c=colours[i];
    b.box(black,x,.71,-2.09,5.34,.23,1.72);
    for(const s of [-1,1])for(const z of [-2.74,-1.43])b.rod(black,[x+1.71*s,.56,z-.09],[x+1.71*s,.56,z+.09],.36,.36,10);
    if(i===0){
      b.rod(steel,[x-.5,1.46,-2.09],[x+2.54,1.46,-2.09],.71,.71,12);
      b.post(black,x+1.73,-2.09,1.97,2.85,.2,.32);
      b.box(red,x-1.44,1.47,-2.09,1.88,1.37,1.79);
    }else b.box(c,x,1.09,-2.09,5.14,.62,1.63);
    for(const s of [-1,1])for(const z of [-2.86,-1.32])b.post(cream,x+(i?2.37*s:s*.91-1.44),z,1.3,2.72,.058);
    b.box(i?c:black,x-(i?0:1.44),2.74,-2.09,i?5.41:2.42,.14,1.91);
  }
}
