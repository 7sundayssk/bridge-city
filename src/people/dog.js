// Dogs on a lead: one jointed body on the same rig as the cats, four coats (golden, black lab, tricolour, cream), fur up close. Metres, nose at -z, feet on y = 0.
import * as THREE from 'three';
import {float,select,smoothstep,vec3} from 'three/tsl';
import {Shape,Herd,joint,place,store} from '../game/critters-rig.js';
import {dogPaint} from '../game/critters-paint.js';
const {sin,cos,PI,max,min,abs}=Math;
const R=[[0,.42,0],[0,.50,-.20],[0,.60,-.31],[0,.47,.25],[0,.52,.40]],LEG=[[-.075,.36,-.17,.19,-.155,.035,-.175],[.075,.36,-.17,.19,-.155,.035,-.175],[-.075,.36,.19,.20,.155,.035,.235],[.075,.36,.19,.20,.155,.035,.235]];
for(const l of LEG)R.push([l[0],l[1],l[2]],[l[0],l[3],l[4]]);R.push([-.06,.655,-.29],[.06,.655,-.29]);
function geometry(){const s=new Shape();
  s.loft([[.40,-.285,.02,.03],[.415,-.265,.062,.085],[.41,-.20,.092,.122],[.405,-.10,.098,.125],[.42,0,.092,.108],[.435,.10,.082,.092],[.43,.19,.086,.100],[.43,.255,.062,.080],[.44,.29,.015,.02]].map(([y,z,a,b],i)=>({c:[0,y,z],r:[a,b],b:i<2?[0,1,.25]:[0]})),18,0);
  s.loft([{c:[0,.44,-.19],r:[.075,.10],b:[0,1,.3]},{c:[0,.50,-.245],r:[.066,.078],b:[1]},{c:[0,.56,-.285],r:[.058,.066],b:[1,2,.5]},{c:[0,.605,-.31],r:[.05,.055],b:[2]}],14,0);
  s.loft([{c:[0,.505,-.232],r:[.074,.086],b:[1]},{c:[0,.522,-.246],r:[.073,.084],b:[1]}],16,8,{cap:false});
  s.loft([{c:[0,.610,-.235],r:[.02,.02],b:[2]},{c:[0,.615,-.255],r:[.066,.060],b:[2]},{c:[0,.612,-.30],r:[.074,.070],b:[2]},{c:[0,.602,-.345],r:[.062,.060],b:[2]},{c:[0,.585,-.38],r:[.043,.044],b:[2]},{c:[0,.575,-.43],r:[.036,.036],b:[2]},{c:[0,.570,-.465],r:[.032,.031],b:[2]},{c:[0,.570,-.480],r:[.012,.012],b:[2]}],16,1);
  s.ball(0,.587,-.481,.020,.016,.015,5,2,10,7);s.ball(0,.543,-.41,.017,.005,.045,9,2,8,5);
  for(const k of[-1,1]){const b=k<0?13:14;s.ball(k*.041,.627,-.361,.0130,.0135,.0115,4,2,12,8);s.loft([{c:[k*.050,.668,-.29],r:[.022,.012],b:[2,b,.4]},{c:[k*.076,.650,-.292],r:[.034,.012],b:[b]},{c:[k*.090,.605,-.295],r:[.037,.011],b:[b]},{c:[k*.092,.565,-.30],r:[.024,.009],b:[b]},{c:[k*.090,.548,-.302],r:[.006,.004],b:[b]}],10,2,{ref:[0,0,1]})}
  s.loft([{c:[0,.455,.235],r:[.030,.032],b:[0,3,.4]},{c:[0,.475,.30],r:[.028,.032],b:[3]},{c:[0,.515,.385],r:[.026,.034],b:[3,4,.6]},{c:[0,.565,.455],r:[.022,.030],b:[4]},{c:[0,.615,.50],r:[.014,.018],b:[4]},{c:[0,.64,.515],r:[.003,.003],b:[4]}],11,3);
  LEG.forEach(([x,y,z,ky,kz,ay,az],i)=>{const u=5+i*2,f=i<2,o=x<0?-1:1;s.loft([{c:[x*.75,y+.075,z],r:[.035,f?.055:.075],b:[0,u,.35]},{c:[x+o*.006,y,z],r:[.036,f?.048:.066],b:[0,u,.75]},{c:[x,(y+ky)/2,(z+kz)/2],r:[.029,f?.034:.044],b:[u]},{c:[x,ky,kz],r:[.023,.026],b:[u,u+1,.5]},{c:[x,(ky+ay)/2,(kz+az)/2],r:[.019,.021],b:[u+1]},{c:[x,ay+.005,az],r:[.020,.022],b:[u+1]}],11,6);
    s.ball(x,.022,az-.018,.027,.021,.040,6,u+1,11,7,{fn:p=>{if(p.y<-.8)p.y=-.8}});for(const t of[-.011,.011])s.ball(x+t,.020,az-.050,.0125,.0145,.013,6,u+1,7,5)});
  return s.geometry()}
const J=R.map(()=>new THREE.Matrix4()),root=new THREE.Matrix4();
export class DogHerd extends Herd{
  constructor(scene,max){super(scene,geometry(),R.length,max,{paint:({p,part,I,nv})=>dogPaint(p,part,I[0],nv),rough:.82,grain:.4,
    fur:{len:(p,part)=>{const t=part.x;return select(t.lessThan(.5),smoothstep(.62,.30,p.y).mul(.014).add(.010),select(t.lessThan(1.5),smoothstep(.018,.042,p.sub(vec3(p.x.sign().mul(.041),.627,-.361)).length()).mul(smoothstep(-.47,-.30,p.z).mul(.0045).add(.0022)),select(t.lessThan(2.5),float(.008),select(t.lessThan(3.5),float(.026),select(t.greaterThan(5.5).and(t.lessThan(6.5)),smoothstep(.03,.2,p.y).mul(.009).add(.003),float(0))))))},lean:[0,-.55,.75],keep:k=>k<4||k===6,freq:300,layers:14,max:4,near:9}})}
  // d: x,y,z,h heading,t gait phase,speed,coat 0..3,seed
  draw(d,time){if(this.n>=this.max)return;const i=this.n++,w=min(1,d.speed/.6),g=d.t,run=min(1,max(0,d.speed-1.8)/2);
    place(J[0],0,R[0][1]+.010*w*abs(sin(g*2)),0,.02*w*sin(g*2),0,.02*w*sin(g));joint(J[1],J[0],R[1],R[0],-.05*w*sin(g*2)-(1-w)*.05,.12*sin(time*.6+d.seed*9)*(1-w*.6),0);joint(J[2],J[1],R[2],R[1],.05*w*sin(g*2+1),.35*sin(time*.5+d.seed*20)*(1-w*.7),.06*sin(time*.9+d.seed*4));
    const wag=sin(time*9+d.seed*7);joint(J[3],J[0],R[3],R[0],.25,.42*wag,0);joint(J[4],J[3],R[4],R[3],.25,.35*sin(time*9+d.seed*7-.8),0);
    for(let k=0;k<4;k++){const ph=g+(k===0||k===3?0:PI)+(k>1?.5*run:0),a=sin(ph)*w*(.42+.2*run),b=max(0,cos(ph))*w*(.75+.4*run),f=k<2;joint(J[5+k*2],J[0],R[5+k*2],R[0],a,0,0);joint(J[6+k*2],J[5+k*2],R[6+k*2],R[5+k*2],f?-b*.95:b*.5-a*.3,0,0)}
    for(const k of[0,1])joint(J[13+k],J[2],R[13+k],R[2],.12*w*sin(g*2),0,(k?-1:1)*.10*w*abs(sin(g*2)));
    place(root,d.x,d.y,d.z,0,-d.h,0,1);for(let b=0;b<R.length;b++)store(this,i,b,root,J[b],R[b]);this.inst[0].setXYZW(i,d.coat,d.seed,0,0)}
}
