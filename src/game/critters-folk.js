import * as THREE from 'three';
import {Shape,Herd,joint,place,store} from './critters-rig.js';
const {sin,cos,PI,max,min,abs}=Math;
// The crowd: a cheap jointed person, about 1500 triangles, all of them in one draw call.
const R={hips:[0,.95,0],chest:[0,1.12,0],head:[0,1.47,0],uaL:[-.20,1.39,0],faL:[-.235,1.12,0],uaR:[.20,1.39,0],faR:[.235,1.12,0],thL:[-.092,.92,0],shL:[-.098,.50,0],thR:[.092,.92,0],shR:[.098,.50,0]};
const RESTS=Object.values(R);export const FOLK_BONES=RESTS.length;
function geometry(){const s=new Shape();
  s.loft([{c:[0,.83,.01],r:[.12,.10],b:[0]},{c:[0,.90,.01],r:[.165,.125],b:[0]},{c:[0,.99,0],r:[.155,.115],b:[0]}],14,2);
  s.loft([{c:[0,.955,0],r:[.163,.122],b:[0,1,.2]},{c:[0,1.08,0],r:[.160,.118],b:[0,1,.6]},{c:[0,1.24,0],r:[.185,.128],b:[1]},{c:[0,1.36,0],r:[.192,.118],b:[1]},{c:[0,1.42,.005],r:[.125,.085],b:[1]},{c:[0,1.45,.005],r:[.06,.06],b:[1]}],14,1);
  s.loft([{c:[0,1.42,.005],r:[.050,.054],b:[1]},{c:[0,1.52,-.005],r:[.048,.052],b:[2]}],9,0);
  s.ball(0,1.615,-.008,.088,.118,.102,0,2,14,11,{fn:p=>{if(p.y<0)p.x*=1+.22*p.y}});
  s.ball(0,1.607,-.112,.014,.020,.018,0,2,7,5);s.ball(0,1.566,-.0965,.027,.024,.010,6,2,10,8); // nose, shouting mouth
  for(const k of[-1,1]){s.ball(k*.034,1.632,-.0985,.0165,.0145,.008,4,2,9,6);s.ball(k*.032,1.630,-.1055,.0075,.0085,.004,5,2,7,5);
    s.loft([{c:[k*.012,1.645,-.110],r:[.006,.0055],b:[2]},{c:[k*.056,1.668,-.094],r:[.006,.0055],b:[2]}],5,3,{ref:[0,0,1]});s.ball(k*.088,1.612,.004,.013,.026,.018,0,2,7,5);
    const u=k<0?3:5,x=k;s.loft([{c:[x*.150,1.392,0],r:[.030,.036],b:[1,u,.2]},{c:[x*.180,1.385,0],r:[.050,.055],b:[1,u,.6]},{c:[x*.208,1.35,0],r:[.054,.057],b:[u]},{c:[x*.222,1.25,0],r:[.048,.050],b:[u]},{c:[x*.235,1.12,0],r:[.042,.043],b:[u,u+1,.5]},{c:[x*.238,1.05,0],r:[.040,.041],b:[u+1]},{c:[x*.24,.93,0],r:[.031,.032],b:[u+1]}],9,1);
    s.ball(x*.241,.875,-.005,.040,.050,.045,0,u+1,9,7); // fist
    const t=k<0?7:9,z=k*.095;s.loft([{c:[z,.915,.005],r:[.088,.100],b:[0,t,.4]},{c:[z,.80,0],r:[.084,.092],b:[t]},{c:[z,.62,0],r:[.066,.072],b:[t]},{c:[z,.50,0],r:[.056,.060],b:[t,t+1,.5]},{c:[z,.36,.008],r:[.055,.060],b:[t+1]},{c:[z,.12,.004],r:[.044,.048],b:[t+1]}],10,2);
    s.ball(z,.052,-.045,.050,.052,.128,7,t+1,10,7,{fn:p=>{if(p.y<-.72)p.y=-.72}})}
  s.ball(0,1.645,.010,.099,.112,.107,3,2,13,9,{fn:p=>{if(p.z<-.25&&p.y<.45)p.z=-.25+(p.z+.25)*.12;if(p.y<-.62)p.y=-.62}});
  s.loft([{c:[0,1.66,.055],r:[.092,.060],b:[2]},{c:[0,1.52,.065],r:[.094,.050],b:[2]},{c:[0,1.42,.075],r:[.078,.034],b:[2]},{c:[0,1.38,.08],r:[.02,.01],b:[2]}],10,8); // long hair
  s.loft([{c:[0,1.655,0],r:[.106,.118],b:[2]},{c:[0,1.70,0],r:[.108,.119],b:[2]},{c:[0,1.76,.005],r:[.086,.094],b:[2]},{c:[0,1.785,.008],r:[.02,.02],b:[2]}],13,9);s.ball(0,1.80,.01,.030,.030,.030,9,2,8,6);
  return s.geometry()}
const PAINT=`vec3 paint(){float pt=vPart.x;vec3 p=vRest;float w=kn(p*60.);if(pt==0.)return vI2.rgb;if(pt==1.){vec3 c=vI0.rgb;if(vI0.a>.75)c=mix(c,vec3(.88,.86,.8),step(.6,fract(p.y*11.)));else if(vI0.a>.6)c=mix(c,c*.45,max(step(.6,fract(p.y*13.)),step(.6,fract(p.x*13.)))*.7);return c*(.88+.22*w);}
  if(pt==2.)return vI1.rgb*(.86+.26*w);if(pt==4.)return vec3(.93);if(pt==5.)return vec3(.03);if(pt==6.)return p.y>1.578?vec3(.80):vec3(.085,.018,.02);if(pt==7.)return mix(vec3(.85),vec3(.10),step(.03,p.y)*step(.35,vI1.a));if(pt==9.)return vI0.rgb*.7+vec3(.12,.05,.05);vec3 h=vI3.rgb;return h*(.8+.4*w);}`;
const HIDE='{float pp=part.x;if((pp==8.&&iv3.a<.5)||(pp==9.&&iv2.a<.5))transformed=vec3(0.,-1e4,0.);}';
const SKIN=[0x79442d,0xb67754,0xe6b793,0xf0c9ac,0xcc936a,0x59372b,0xa2684c,0xdda782],TOP=[0x415650,0x722737,0x293c55,0xc28b32,0xb73829,0xa3b3b2,0xefddc8,0x725f85,0x447d95,0x303038,0x82786a,0x2f7d4f],LEG=[0x22334e,0x545965,0x434439,0x86745d,0x28333b,0x66819b],HAIR=[0x241914,0x573623,0x17171a,0xb38650,0x884129,0xd6be92,0x544737,0xa39a90];
const col=new THREE.Color(),J=RESTS.map(()=>new THREE.Matrix4()),root=new THREE.Matrix4();
export class FolkHerd extends Herd{
  constructor(scene,max){super(scene,geometry(),FOLK_BONES,max,{paint:PAINT,vecs:4,rough:.85,hide:HIDE})}
  dress(rng,winter){const p=a=>a[Math.floor(rng()*a.length)],c=h=>{col.setHex(h);return[col.r,col.g,col.b]};return{top:[...c(p(TOP)),rng()],leg:[...c(p(LEG)),rng()],skin:[...c(p(SKIN)),winter||rng()<.18?1:0],hair:[...c(p(HAIR)),rng()<.45?1:0],k:.90+rng()*.17}}
  // m: {pos,h,speed,phase,look,down (seconds left on the ground),near 0..1 swinging}
  draw(m,dt,t){const i=this.n++,sp=m.speed,run=min(1,sp/3.6),L=m.look;m.phase+=dt*(sp*.36+.15);const a=m.phase*2*PI,s=sin(a),c=cos(a),swing=m.near||0,rage=1-swing;
    let fall=0;if(m.down>0){const e=2.2-m.down;fall=e<.35?e/.35:m.down<.7?m.down/.7:1}
    place(J[0],0,.95+.035*run*abs(c)-.015-fall*.72,0,-.16*run-fall*1.35,s*.10*run,0);
    joint(J[1],J[0],R.chest,R.hips,-.10*run-swing*.2,-s*.22*run+swing*.45*sin(t*11+m.id),0);joint(J[2],J[1],R.head,R.chest,.22*run,s*.1*run,.06*sin(t*3+m.id));
    for(const k of[0,1]){const g=k?1:-1,sw=s*g*run;
      // one fist up and shaking, the other pumping; at the pile both arms windmill
      const fist=(m.id%3!==2&&k===m.id%2)?rage:0,wm=swing*(1.7+1.1*sin(t*17+m.id*1.7+k*PI));
      joint(J[3+k*2],J[1],k?R.uaR:R.uaL,R.chest,fist*(2.5+.22*sin(t*13+m.id))+(1-fist)*rage*(.95*sw+.1)+wm,0,g*(.12+.18*fist));joint(J[4+k*2],J[3+k*2],k?R.faR:R.faL,k?R.uaR:R.uaL,fist*(.55+.35*sin(t*13+m.id))+(1-fist)*rage*(.35+1.2*run)+swing*.7,0,0);
      const th=-sw*.92,kn=-(max(0,cos(a+(k?0:PI)-.4))*1.35*run+.12*run);joint(J[7+k*2],J[0],k?R.thR:R.thL,R.hips,th+.12*run+.10*run,0,0);joint(J[8+k*2],J[7+k*2],k?R.shR:R.shL,k?R.thR:R.thL,kn,0,0)}
    place(root,m.pos.x,m.pos.y,m.pos.z,0,-m.h,0,L.k);for(let b=0;b<FOLK_BONES;b++)store(this,i,b,root,J[b],RESTS[b]);
    this.inst[0].setXYZW(i,...L.top);this.inst[1].setXYZW(i,...L.leg);this.inst[2].setXYZW(i,...L.skin);this.inst[3].setXYZW(i,...L.hair)}
}
