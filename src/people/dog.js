// Dogs on a lead: one jointed body on the same rig as the cats, six breeds that share it (each bone has its own length and girth per breed), fur up close. Metres, nose at -z, feet on y = 0.
import * as THREE from 'three';
import {float,select} from 'three/tsl';
import {Shape,Herd,joint,place} from '../game/critters-rig.js';
import {dogPaint,dogFur} from '../game/critters-paint.js';
const {sin,cos,PI,max,min,abs}=Math;
// Bind pose of a middling dog. Hips and shoulders, then the wrist (front) and the hock (back), as the gait bends them.
const R=[[0,.42,0],[0,.50,-.20],[0,.635,-.295],[0,.485,.265],[0,.55,.42]],LEG=[[-.078,.36,-.172,.150,-.162,-.182],[.078,.36,-.172,.150,-.162,-.182],[-.078,.36,.195,.150,.260,.242],[.078,.36,.195,.150,.260,.242]];
for(const l of LEG)R.push([l[0],l[1],l[2]],[l[0],l[3],l[4]]);R.push([-.055,.705,-.290],[.055,.705,-.290]);
function geometry(){const s=new Shape();
  s.loft([[.43,-.302,.018,.03],[.425,-.28,.064,.08],[.42,-.23,.092,.116],[.412,-.16,.106,.141],[.412,-.07,.110,.138],[.424,.02,.104,.118],[.440,.11,.091,.097],[.440,.19,.096,.101],[.436,.255,.076,.088],[.44,.295,.028,.038]].map(([y,z,a,b],i)=>({c:[0,y,z],r:[a,b],b:i<2?[0,1,.25]:[0]})),18,0,{fn:P=>{const d=(.42-P.y)/.14;if(d>0)P.x*=1-.26*d*d}});
  s.loft([{c:[0,.445,-.185],r:[.080,.112],b:[0,1,.3]},{c:[0,.52,-.243],r:[.068,.084],b:[1]},{c:[0,.585,-.273],r:[.060,.070],b:[1,2,.5]},{c:[0,.640,-.292],r:[.054,.058],b:[2]}],14,0);
  s.loft([{c:[0,.541,-.250],r:[.078,.093],b:[1]},{c:[0,.560,-.259],r:[.076,.090],b:[1]}],18,8,{cap:false});
  // skull, the step down between the eyes, a square muzzle
  s.loft([[.655,-.243,.024,.024],[.662,-.260,.060,.052],[.668,-.294,.074,.062],[.665,-.330,.071,.058],[.652,-.357,.057,.048],[.6415,-.378,.041,.0345],[.6385,-.410,.0355,.0300],[.6365,-.448,.0325,.0275],[.635,-.474,.027,.0235],[.635,-.488,.011,.011]].map(([y,z,a,b])=>({c:[0,y,z],r:[a,b],b:[2]})),16,1,{fn:(P,t,k)=>{if(k>4&&k<9){const c=cos(t),d=sin(t);P.x*=1+.16*c*c*d*d*4;}if(k>1&&k<5&&P.y>.70)P.y-=.10*max(0,.03-abs(P.x))}});
  s.loft([{c:[0,.618,-.345],r:[.036,.021],b:[2]},{c:[0,.6035,-.395],r:[.028,.013],b:[2]},{c:[0,.6015,-.448],r:[.021,.0105],b:[2]},{c:[0,.603,-.466],r:[.007,.005],b:[2]}],10,1);
  s.ball(0,.6415,-.490,.0190,.0145,.0125,5,2,10,7);s.ball(0,.6085,-.458,.0135,.0045,.0235,9,2,8,5);
  for(const k of[-1,1]){const b=k<0?13:14;s.ball(k*.0405,.680,-.3565,.0132,.0132,.0125,4,2,12,8);
    s.loft([{c:[k*.044,.722,-.288],r:[.022,.012],b:[2,b,.4]},{c:[k*.076,.708,-.291],r:[.035,.012],b:[b]},{c:[k*.091,.664,-.298],r:[.038,.011],b:[b]},{c:[k*.093,.622,-.306],r:[.026,.009],b:[b]},{c:[k*.090,.602,-.310],r:[.006,.004],b:[b]}],10,2,{ref:[0,0,1]});
    s.loft([{c:[k*.040,.704,-.284],r:[.031,.016],b:[2,b,.5]},{c:[k*.046,.738,-.287],r:[.030,.012],b:[b]},{c:[k*.052,.772,-.288],r:[.017,.007],b:[b]},{c:[k*.056,.802,-.286],r:[.002,.002],b:[b]}],8,10)}
  s.loft([{c:[0,.478,.245],r:[.032,.034],b:[0,3,.4]},{c:[0,.492,.30],r:[.028,.030],b:[3]},{c:[0,.525,.37],r:[.025,.030],b:[3,4,.3]},{c:[0,.560,.435],r:[.024,.030],b:[3,4,.75]},{c:[0,.600,.495],r:[.021,.027],b:[4]},{c:[0,.635,.545],r:[.014,.018],b:[4]},{c:[0,.655,.57],r:[.003,.003],b:[4]}],11,3);
  LEG.forEach(([x,,,,,az],i)=>{const u=5+i*2,f=i<2,o=x<0?-1:1,A=(m,y,z,a,b,...B)=>({c:[x*m,y,z],r:[a,b],b:B});
    s.loft(f?[A(.74,.455,-.182,.030,.060,0,u,.2),A(1.04,.36,-.172,.040,.055,0,u,.75),A(1.04,.285,-.153,.032,.041,u),A(1,.215,-.157,.0235,.027,u),A(1,.150,-.162,.0225,.0255,u,u+1,.5),A(1,.095,-.166,.0185,.0205,u+1),A(1,.040,-.182,.021,.023,u+1)]
      :[A(.62,.478,.215,.030,.062,0,u,.1),A(.88,.425,.205,.044,.080,0,u,.35),A(1.04,.355,.194,.046,.075,0,u,.8),A(1.08,.295,.172,.041,.060,u),A(1.02,.243,.180,.032,.044,u),A(1,.195,.226,.0215,.030,u),A(1,.150,.260,.0170,.0235,u,u+1,.5),A(1,.095,.255,.0155,.0190,u+1),A(1,.040,.243,.0185,.021,u+1)],11,6);
    s.ball(x,.022,az-.018,.029,.021,.039,6,u+1,11,7,{fn:p=>{if(p.y<-.8)p.y=-.8}});for(const t of[-.0105,.0105])s.ball(x+t,.020,az-.050,.0118,.0148,.0145,6,u+1,7,5)});
  return s.geometry()}
// Only drawn on the dogs whose fur is drawn: outer toes, claws, the tag on the collar.
function fine(){const s=new Shape();LEG.forEach(([x,,,,,az],i)=>{const b=6+i*2;for(const[t,z]of[[-.0245,-.037],[.0245,-.037]])s.ball(x+t,.0185,az+z,.0098,.0135,.0145,6,b,7,5);
    for(const[t,z]of[[-.0255,-.050],[-.0108,-.064],[.0108,-.064],[.0255,-.050]])s.loft([{c:[x+t,.017,az+z],r:[.0036,.0040],b:[b]},{c:[x+t*1.04,.007,az+z-.0095],r:[.0008,.0008],b:[b]}],4,40)});
  s.ball(0,.494,-.352,.0125,.0145,.0028,41,1,9,6);return s.geometry()}
// Breeds: size, body [wide,high,long], leg length [front,back], leg girth, neck, head [wide,high,long], ears, tail [lift at the root, curl, length, girth], head carried up, back sloping down behind.
export const BREEDS=[
  {name:'golden retriever',k:1,b:[1.04,1.03,1],l:[1,1],g:1.08,n:1,h:[1,1,1],e:1,t:[.40,-.10,1.05,1],up:.04,s:0},
  {name:'black lab',k:.98,b:[1.12,1.06,.98],l:[.96,.96],g:1.16,n:.95,h:[1.08,1.02,.96],e:.88,t:[.55,-.05,.95,.92],up:.02,s:0},
  {name:'german shepherd',k:1.08,b:[.98,1,1.08],l:[1,.965],g:1,n:1.04,h:[.94,.97,1.12],e:1.02,t:[1.50,-.30,1.08,1.05],up:.02,s:.06},
  {name:'husky',k:.95,b:[1.08,1.02,.97],l:[1.02,1.02],g:1.02,n:1,h:[1,.98,.96],e:.82,t:[-.95,-1.70,1.12,1.15],up:.10,s:0},
  {name:'terrier',k:.60,b:[1.12,1.02,.88],l:[.72,.72],g:1.24,n:.96,h:[1.32,1.30,1.05],e:.86,t:[-.55,.15,.72,.9],up:.16,s:0},
  {name:'border collie',k:.88,b:[.98,.98,1.04],l:[1,1],g:.98,n:1,h:[.94,.96,1.02],e:.82,t:[1.05,-.55,1.1,1],up:-.10,s:0}];
const M=()=>new THREE.Matrix4();
for(const q of BREEDS){const[W,H,Z]=q.b,y0=.36*q.l[0]+.06*H,off=p=>[p[0]*W,(p[1]-.42)*H+y0,p[2]*Z],to=(p,a,b,s)=>p.map((v,i)=>v+(b[i]-a[i])*s[i]),P=q.p=[[0,y0,0],off(R[1])];P[2]=to(P[1],R[1],R[2],[q.n,q.n,q.n]);P[3]=off(R[3]);P[4]=to(P[3],R[3],R[4],[1,q.t[2],q.t[2]]);
  for(let i=0;i<4;i++){P[5+i*2]=off(R[5+i*2]);P[6+i*2]=to(P[5+i*2],R[5+i*2],R[6+i*2],[1,q.l[i>>1],1])}for(const i of[13,14])P[i]=to(P[2],R[2],R[i],q.h);
  q.m=R.map((r,i)=>{const e=q.e,S=!i?q.b:i===1?[q.n*(W+1)/2,q.n,q.n*(W+1)/2]:i===2?q.h:i<5?[q.t[3],q.t[3],q.t[2]]:i<13?[q.g,q.l[i>6+2?1:0],q.g]:[q.h[0]*e,q.h[1]*e,q.h[2]*e];return M().makeScale(...S).multiply(M().makeTranslation(-r[0],-r[1],-r[2]))});
  q.collar=[(P[1][1]+.06)*q.k,(-P[1][2]+.05)*q.k]}
const erect=k=>k.greaterThan(1.5).and(k.lessThan(4.5));
const J=R.map(()=>new THREE.Matrix4()),root=new THREE.Matrix4(),_u=new THREE.Matrix4();
export class DogHerd extends Herd{
  constructor(scene,max){super(scene,geometry(),R.length,max,{paint:({p,part,I,nv})=>dogPaint(p,part,I[0],nv),rough:.82,grain:.4,
    hide:(part,o)=>select(part.x.greaterThan(1.5).and(part.x.lessThan(2.5)).and(erect(o[0].x)).or(part.x.greaterThan(9.5).and(part.x.lessThan(10.5)).and(erect(o[0].x).not())),float(1),float(0)),
    fur:{len:(p,part,a)=>dogFur(p,part,a),lean:[0,-.55,.75],keep:k=>k<4||k===6||k===10,freq:300,layers:14,max:4,near:9,extra:fine()}})}
  // d: x,y,z,h heading,t gait phase,speed,coat = index in BREEDS,seed
  draw(d,time){if(this.n>=this.max)return;const i=this.n++,w=min(1,d.speed/.6),g=d.t,run=min(1,max(0,d.speed-1.8)/2),q=BREEDS[d.coat]||BREEDS[0],P=q.p,T=q.t;
    place(J[0],0,P[0][1]+.010*w*abs(sin(g*2)),0,q.s+.02*w*sin(g*2),0,.02*w*sin(g));joint(J[1],J[0],P[1],P[0],q.up-q.s-.05*w*sin(g*2)-(1-w)*.05,.12*sin(time*.6+d.seed*9)*(1-w*.6),0);joint(J[2],J[1],P[2],P[1],.05*w*sin(g*2+1)-q.up,.35*sin(time*.5+d.seed*20)*(1-w*.7),.06*sin(time*.9+d.seed*4));
    const wag=sin(time*9+d.seed*7),still=T[0]>1?.45:1;joint(J[3],J[0],P[3],P[0],T[0]-.12*w,.42*wag*still,0);joint(J[4],J[3],P[4],P[3],T[1],.35*sin(time*9+d.seed*7-.8)*still,0);
    for(let k=0;k<4;k++){const ph=g+(k===0||k===3?0:PI)+(k>1?.5*run:0),a=sin(ph)*w*(.42+.2*run),b=max(0,cos(ph))*w*(.75+.4*run),f=k<2;joint(J[5+k*2],J[0],P[5+k*2],P[0],a-q.s,0,0);joint(J[6+k*2],J[5+k*2],P[6+k*2],P[5+k*2],f?-b*.95:b*.5-a*.3,0,0)}
    for(const k of[0,1])joint(J[13+k],J[2],P[13+k],P[2],.12*w*sin(g*2),0,(k?-1:1)*.10*w*abs(sin(g*2)));
    place(root,d.x,d.y,d.z,0,-d.h,0,q.k);for(let b=0;b<R.length;b++)this.bone(i,b,_u.multiplyMatrices(root,J[b]).multiply(q.m[b]).elements);this.inst[0].setXYZW(i,d.coat,d.seed,0,0)}
}
