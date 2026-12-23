import * as THREE from 'three';
import {Shape,Herd,joint,place,store,damp,clamp} from './critters-rig.js';
const {sin,cos,atan2,acos,hypot,PI,exp,abs,max,min}=Math;
// Bind pose, metres, nose at -z. Big head and big paws on purpose: a cat has to read as a cat from across a street.
const R={pelvis:[0,.235,.125],chest:[0,.24,-.10],neck:[0,.295,-.165],head:[0,.365,-.205],jaw:[0,.352,-.262],earL:[-.046,.43,-.232],earR:[.046,.43,-.232]};
const LEG=[[-.046,.215,-.105,.118,-.092,.032,-.112],[.046,.215,-.105,.118,-.092,.032,-.112],[-.05,.215,.115,.13,.07,.034,.142],[.05,.215,.115,.13,.07,.034,.142]]; // x, hip y z, knee y z, ankle y z
const TAIL=Array.from({length:6},(_,i)=>[0,.268+i*.002,.185+i*.066]);
const RESTS=[R.pelvis,R.chest,R.neck,R.head,R.jaw,R.earL,R.earR];
for(const l of LEG)RESTS.push([l[0],l[1],l[2]],[l[0],l[3],l[4]],[l[0],l[5],l[6]]);RESTS.push(...TAIL);
export const CAT_BONES=RESTS.length; // 25
export const COATS=['tabby','black','white','calico','grey','orange','tuxedo','siamese'];
function catGeometry(){
  const s=new Shape(),sm=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
  // trunk
  const spine=[[.206,.252,.014,.014],[.19,.248,.045,.052],[.15,.24,.068,.078],[.09,.234,.071,.083],[.03,.23,.069,.083],[-.03,.231,.067,.08],[-.085,.236,.066,.081],[-.13,.246,.058,.072],[-.165,.262,.044,.052],[-.185,.275,.012,.014]];
  s.loft(spine.map(([z,y,a,b])=>({c:[0,y,z],r:[a,b],b:[0,1,1-sm(-.09,.10,z)]})),14,0);
  // neck and head
  s.loft([{c:[0,.262,-.115],r:[.054,.056],b:[1,2,.1]},{c:[0,.292,-.155],r:[.052,.052],b:[1,2,.6]},{c:[0,.33,-.186],r:[.05,.049],b:[2,3,.35]},{c:[0,.366,-.21],r:[.05,.048],b:[2,3,.9]}],12,0);
  s.ball(0,.383,-.238,.083,.069,.071,0,3,18,12,{fn:p=>{const low=max(0,-p.y);p.x*=1+.10*low;if(p.z<-.3){p.z=-.3+(p.z+.3)*(.86)}p.y*=p.y>0?.96:1.04}});
  for(const k of[-1,1]){s.ball(k*.0175,.3595,-.301,.0235,.0175,.0195,3,3,10,7); // muzzle pads
    s.ball(k*.0335,.3945,-.2855,.0225,.0245,.0135,1,3,14,10,{aux:k});           // eyes
    const b=k<0?5:6,ear=(w,d,z,part,tip)=>s.loft([{c:[k*.044,.400,z+.004],r:[w*.92,d*1.2],b:[3,b,.15]},{c:[k*.0475,.423,z],r:[w*.95,d],b:[3,b,.7]},{c:[k*.051,.445,z],r:[w*.80,d*.8],b:[b]},{c:[k*.056,.472,z+.002],r:[w*.44,d*.5],b:[b]},{c:[k*.061,tip,z+.004],r:[.002,.002],b:[b]}],8,part,{ref:[1,.18*k,0]});
    ear(.038,.015,-.226,0,.499);ear(.0255,.008,-.2365,2,.484);
    for(let j=0;j<3;j++){const y=.363-j*.006;s.tri([k*.03,y,-.312],[k*.03,y+.0016,-.312],[k*.105,y+.012-j*.012,-.292],5,3)}}
  s.ball(0,.3745,-.3185,.0098,.0068,.0065,2,3,8,6);                                              // nose
  s.ball(0,.3505,-.293,.0145,.008,.016,6,3,8,5);                                              // inside of the mouth
  s.ball(0,.3435,-.288,.0185,.0105,.0195,3,4,10,6);                                               // chin, on the jaw
  // legs
  LEG.forEach((l,k)=>{const b=7+k*3,x=l[0],o=x<0?-1:1,front=k<2;
    if(front)s.loft([{c:[x*.8,.252,-.10],r:[.026,.038],b:[1,b,.35]},{c:[x,.215,-.104],r:[.029,.036],b:[1,b,.8]},{c:[x,.165,-.098],r:[.0245,.028],b:[b]},{c:[x,.118,-.092],r:[.0215,.0235],b:[b,b+1,.5]},{c:[x,.075,-.10],r:[.0195,.021],b:[b+1]},{c:[x,.032,-.112],r:[.0205,.0215],b:[b+1,b+2,.5]}],10,0);
    else s.loft([{c:[x*.75,.258,.12],r:[.026,.05],b:[0,b,.3]},{c:[x+o*.004,.215,.112],r:[.036,.057],b:[0,b,.75]},{c:[x+o*.004,.17,.09],r:[.0335,.045],b:[b]},{c:[x,.13,.074],r:[.0265,.032],b:[b,b+1,.5]},{c:[x,.085,.107],r:[.0195,.022],b:[b+1]},{c:[x,.034,.142],r:[.0185,.020],b:[b+1,b+2,.5]}],10,0);
    const z=front?-.131:.115;s.ball(x,.0205,z,.0285,.0205,front?.036:.046,4,b+2,12,7,{fn:p=>{if(p.y<-.75)p.y=-.75;if(p.z<-.4)p.y*=1.0;}});
    for(const t of[-.5,.5])s.ball(x+t*.0215,.0225,z-(front?.027:.036),.0125,.0145,.0125,4,b+2,7,5)});
  // tail
  const tr=[.0185,.0185,.0185,.019,.0195,.019,.012];s.loft(tr.map((r,i)=>({c:[0,.268+i*.002,.168+i*.066+(i===6?-.012:0)],r:[r,r],b:i===0?[0,19,.4]:[18+min(6,i),18+min(6,i+1),.5]})).concat([{c:[0,.28,.565],r:[.003,.003],b:[24]}]),9,7);
  return s.geometry();
}
// part: 0 fur 1 eye 2 pink skin 3 muzzle 4 paw 5 whisker 6 mouth 7 tail.  vI0 = coat, seed, eyelid, eye colour
const PAINT=`
float str(float x){return smoothstep(.15,.75,sin(x)*.5+.5);}
vec3 paint(){float pt=vPart.x,k=floor(vI0.x+.5),sd=vI0.y;vec3 p=vRest;
  if(pt>4.5&&pt<5.5)return vec3(.93);
  if(pt>5.5&&pt<6.5)return vec3(.30,.05,.06);
  if(pt>1.5&&pt<2.5)return k==1.?vec3(.20,.13,.14):vec3(.86,.47,.45);
  vec3 q=p*vec3(1.,1.,1.)+sd*7.;float n=kn(q*26.),f=kn(q*vec3(170.,170.,90.));vec3 c;float head=step(p.z,-.17)*step(.31,p.y);
  float leg=(pt==4.||(p.y<.17&&pt<.5))?1.:0.,belly=smoothstep(.20,.165,p.y)*(1.-leg);float bz=p.z*92.+abs(p.x)*22.+(n-.5)*3.4;
  float st=leg>.5?str(p.y*175.+n*2.):pt==7.?str(p.z*98.+n):head>.5?max(step(.405,p.y)*str(p.x*190.+1.57)*step(-.29,p.z),str((p.y*150.+abs(p.x)*95.)+n*2.)*smoothstep(.045,.07,abs(p.x))):str(bz)*smoothstep(.185,.225,p.y);
  if(pt==7.&&p.z>.51)st=1.;
  float spine=smoothstep(.030,.012,abs(p.x))*smoothstep(.29,.31,p.y)*(1.-head);st=max(st,spine*.8);
  float muz=pt==3.?1.:head*smoothstep(.052,.03,length((p.xy-vec2(0.,.352))*vec2(1.,1.15)))*step(p.z,-.25);
  float bib=smoothstep(.050,.036,abs(p.x))*smoothstep(-.12,-.15,p.z)*smoothstep(.315,.285,p.y)*(1.-head);float sock=pt==4.||(leg>.5&&p.y<.062)?1.:0.;
  if(k==0.){c=mix(vec3(.50,.385,.265),vec3(.115,.082,.06),st);c=mix(c,vec3(.80,.72,.60),max(muz,max(bib,belly*.8))*.9);}
  else if(k==1.){c=vec3(.030,.028,.034);}
  else if(k==2.){c=vec3(.88,.86,.82);c=mix(c,vec3(.36,.36,.38),head*smoothstep(.44,.46,p.y)*step(0.,p.x*(sd>.5?1.:-1.)));if(pt==7.)c=mix(c,vec3(.36,.36,.38),step(.35,p.z)*step(.6,sd));}
  else if(k==3.){float a=kn(vec3(p.x*11.,p.y*7.,p.z*12.)+sd*31.),b=kn(vec3(p.x*10.,p.y*8.,p.z*10.)+sd*53.+9.);c=vec3(.88,.85,.79);if(pt==7.){a=.3+p.z*.9;b=.45;}float w=smoothstep(.13,.19,p.y);c=mix(c,vec3(.78,.33,.075),smoothstep(.50,.53,a)*w);c=mix(c,vec3(.045,.038,.04),smoothstep(.56,.59,b)*w);if(head>.5&&pt<.5){c=mix(vec3(.88,.85,.79),p.x>0.?vec3(.78,.33,.075):vec3(.05,.042,.044),smoothstep(.385,.40,p.y+abs(p.x)*.22));}c=mix(c,vec3(.9,.87,.82),max(muz,max(bib,sock)));}
  else if(k==4.){c=mix(vec3(.245,.262,.30),vec3(.185,.20,.235),st*.45);c=mix(c,vec3(.55,.56,.58),muz*.5);}
  else if(k==5.){c=mix(vec3(.88,.42,.115),vec3(.60,.205,.035),st*.85);c=mix(c,vec3(.95,.84,.68),max(muz,max(bib,belly*.9)));if(sd>.985)c=mix(c,vec3(.96,.93,.87),sock);}
  else if(k==6.){c=vec3(.035,.033,.038);c=mix(c,vec3(.90,.88,.84),max(muz,max(bib,max(sock,belly))));if(head>.5&&pt<.5)c=mix(c,vec3(.90,.88,.84),smoothstep(.016,.008,abs(p.x))*step(p.z,-.27)*step(p.y,.425));if(pt==7.&&p.z>.52)c=vec3(.9,.88,.84);}
  else{c=vec3(.76,.66,.53);float d=max(max(sock,pt==7.?1.:0.),max(leg*smoothstep(.15,.05,p.y),head*smoothstep(.075,.035,length((p.xy-vec2(0.,.372))*vec2(1.,.9)))*step(p.z,-.24)));d=max(d,head*smoothstep(.435,.455,p.y));c=mix(c,vec3(.115,.075,.06),d);}
  c*=.86+.28*f;
  if(pt==1.){float s=vPart.y;vec2 e=(p.xy-vec2(s*.0335,.3945))/vec2(.0225,.0245);float lid=vI0.z;float up=e.y+abs(e.x)*.10;
    if(up>mix(-1.1,1.22,lid)||e.y<mix(-.55,-1.05,lid))return c*.72;
    gloss=1.;vec3 ir=vI0.w<.33?vec3(.80,.60,.08):vI0.w<.66?vec3(.30,.62,.20):vec3(.22,.55,.75);float r=length(e);
    float pu=smoothstep(.10,.0,length(e*vec2(1./max(.20,vI1.x),1.05))-.70);c=mix(ir*(1.25-.55*r),vec3(.008),pu);c=mix(c,vec3(.02),smoothstep(.86,.98,r));
    c+=vec3(1.6)*smoothstep(.20,.10,length(e-vec2(-.28,.36)))+vec3(.5)*smoothstep(.12,.05,length(e-vec2(.30,-.30)));return c;}
  return c;}`;
// ---- pose: a small list of numbers per cat, eased toward the target pose, then solved into joints
export const P={y:0,pit:1,z:2,yaw:3,cp:4,np:5,hp:6,hy:7,hr:8,f0:9,l0:10,f1:11,l1:12,f2:13,l2:14,f3:15,l3:16,t0:17,t1:18,t2:19,jaw:20,ear:21,lid:22,roll:23,puff:24,sw:25};
const N=26,base=(o)=>{const a=new Float32Array(N);a[P.y]=.235;a[P.t0]=.5;a[P.t1]=.10;a[P.lid]=.95;a[P.puff]=1;for(const k in o)a[P[k]]=o[k];return a};
export const POSE={
  stand:base({}),walk:base({t0:.85,t1:.12}),happy:base({t0:1.42,t1:.02,hp:.08}),
  sit:base({y:.098,pit:.80,z:-.01,cp:.06,np:-.30,hp:.04,f0:.012,f1:-.012,f2:-.075,f3:-.075,t0:.70,t1:-.03,t2:.50}),
  lick:base({y:.098,pit:.80,z:-.01,cp:-.02,np:-.55,hp:-.55,hy:.32,l1:.135,f1:-.075,f2:-.075,f3:-.075,t0:.70,t1:-.03,t2:.50,lid:.42,jaw:.10}),
  loaf:base({y:.074,pit:.02,cp:.06,np:-.10,hp:.02,f0:.05,f1:.05,f2:-.03,f3:-.03,t0:-.28,t1:.06,t2:.42,lid:.45}),
  sleep:base({y:.067,pit:-.02,yaw:.95,cp:-.10,np:-1.25,hp:-.16,hy:.85,hr:.22,f0:.05,f1:.03,f2:-.06,f3:-.05,t0:-.25,t1:.04,t2:.62,lid:0,ear:.25}),
  stalk:base({y:.142,pit:-.035,cp:.02,np:-.62,hp:.03,t0:-.12,t1:.05,ear:-.12,lid:1}),
  wiggle:base({y:.168,pit:-.20,cp:-.04,np:-.40,hp:.10,f0:-.045,f1:-.03,t0:.10,t1:.03,ear:-.12,lid:1}),
  run:base({y:.215,pit:0,np:-.35,hp:.02,t0:.12,t1:.05,ear:.25,lid:1}),
  leap:base({y:.235,pit:.10,cp:.12,np:-.05,hp:.10,f0:-.11,f1:-.10,l0:.085,l1:.075,f2:.12,f3:.11,l2:.03,l3:.04,t0:.35,t1:.10,ear:.1,lid:1}),
  carry:base({y:.238,cp:.05,np:.22,hp:.20,t0:1.25,t1:.06,lid:1}),
  sulk:base({y:.092,pit:.62,cp:-.10,np:-.52,hp:-.42,f2:-.075,f3:-.075,t0:.60,t1:-.01,t2:.18,ear:.95,lid:.42}),
  hiss:base({y:.262,pit:-.05,cp:-.35,np:.05,hp:.02,f0:.03,f1:.03,f2:-.03,f3:-.03,t0:1.15,t1:.12,ear:1,lid:1,jaw:.62,puff:1.45}),
  tumble:base({y:.17,pit:.2,cp:.3,np:.1,hp:.1,f0:-.05,f1:-.02,l0:.08,l1:.06,f2:.02,f3:.05,l2:.07,l3:.09,t0:.6,t1:.3,ear:1,lid:1,jaw:.5,puff:1.5}),
};
const J=RESTS.map(()=>new THREE.Matrix4()),I4=new THREE.Matrix4(),O=[0,0,0],root=new THREE.Matrix4(),q=new THREE.Quaternion(),qa=new THREE.Quaternion(),va=new THREE.Vector3(),vs=new THREE.Vector3(),ax=new THREE.Vector3(1,0,0),ay=new THREE.Vector3(0,1,0),az=new THREE.Vector3(0,0,1),mouthRest=new THREE.Vector3(0,.352,-.325),tmp=new THREE.Matrix4();
const ang=(y,z)=>atan2(z,y);
export class CatHerd extends Herd{
  constructor(scene,max){super(scene,catGeometry(),CAT_BONES,max,{paint:PAINT,vecs:2,rough:.9});this.time=0}
  make(o){return Object.assign({pose:POSE.stand.slice(),phase:Math.random(),scale:1.32,flip:0,tilt:0,mouth:new THREE.Matrix4(),twitch:0,blink:Math.random()*4,look:0},o)}
  // cat: {pos,h,speed,target pose name `act`,coat,seed,eye,crook,flip,tilt}
  draw(c,dt,t){
    const i=this.n++,g=c.pose,T=POSE[c.act]||POSE.stand,sp=c.speed,S=c.scale;
    const k=c.act==='leap'||c.act==='tumble'?18:c.act==='sleep'||c.act==='sit'?5:9;for(let j=0;j<N;j++)g[j]=damp(g[j],T[j],dt*k);
    // gait: feet move under the body; the stance leg goes backward exactly as fast as the cat goes forward
    let bob=0,flex=0;const F=[0,0,0,0],L=[0,0,0,0];const low=c.act==='stalk';
    if(sp>.05&&c.act!=='leap'&&c.act!=='tumble'){
      const gal=sp>3.4,trot=!gal&&sp>1.25,duty=gal?.34:trot?.50:.64,amp=gal?.125:trot?.078:low?.05:.062,hz=min(gal?4.6:7,sp*duty/(2*amp*S));c.phase=(c.phase+dt*hz)%1;
      const off=gal?[0,.10,.52,.60]:trot?[0,.5,.5,0]:[.25,.75,0,.5],ease=min(1,sp/.5);
      for(let n=0;n<4;n++){const u=(c.phase+off[n])%1;if(u<duty)F[n]=amp*(2*u/duty-1)*ease;else{const w=(u-duty)/(1-duty);F[n]=amp*cos(PI*w)*ease;L[n]=sin(PI*w)*(gal?.075:trot?.045:low?.022:.032)*ease}}
      if(gal){flex=sin((c.phase+.12)*2*PI);bob=.022*sin((c.phase-.1)*2*PI)}else bob=(trot?.010:.004)*abs(sin(c.phase*2*PI));
    }
    const br=sin(t*(c.act==='sleep'?1.9:3.1)+c.seed*9),idle=sp<.05?1:0;
    let wag=0,tip=0;if(c.act==='wiggle'){wag=.10*sin(t*27)}
    c.blink-=dt;if(c.blink<-.13)c.blink=1.5+Math.random()*5;const shut=c.blink<0?0:1;
    const lickT=c.act==='lick'?sin(t*7.5):0;
    // spine
    const y=g[P.y]+bob+(idle?.0022*br:0);
    place(J[0],wag*.35,y,R.pelvis[2]+g[P.z],g[P.pit]-flex*.20,wag,0);
    joint(J[1],J[0],R.chest,R.pelvis,g[P.cp]+flex*.34,-g[P.yaw]-wag*1.2,0,1);
    joint(J[2],J[1],R.neck,R.chest,g[P.np]-flex*.1,-g[P.hy]*.35-c.look*.4,0);
    // head keeps itself level: its pitch is set in world terms, whatever the neck is doing
    const lean=g[P.pit]-flex*.2+g[P.cp]+flex*.34+g[P.np]-flex*.1;
    joint(J[3],J[2],R.head,R.neck,g[P.hp]-lean+lickT*.10,-g[P.hy]*.65-c.look*.6,g[P.hr],1.2);
    const jaw=max(g[P.jaw]+(c.act==='lick'?.12*max(0,lickT):0),c.gape||0);joint(J[4],J[3],R.jaw,R.head,-jaw*.75);
    c.twitch-=dt;if(c.twitch<-.12)c.twitch=1+Math.random()*6;const tw=c.twitch<0?.35:0,ea=g[P.ear];
    joint(J[5],J[3],R.earL,R.head,ea*.55,0,ea*.85+tw);joint(J[6],J[3],R.earR,R.head,ea*.55,0,-ea*.85);
    // legs: two bones and a paw, solved in the plane the leg hangs in
    for(let n=0;n<4;n++){const l=LEG[n],front=n<2,b=7+n*3,par=J[front?1:0],pr=front?R.chest:R.pelvis;
      va.set(l[0]-pr[0],l[1]-pr[1],l[2]-pr[2]).applyMatrix4(par);const hx=va.x,hy=va.y,hz=va.z,yaw=front?-g[P.yaw]-wag*.2:0;
      const lift=g[P.l0+n*2]+L[n],tz=(l[6]-l[2])+g[P.f0+n*2]+F[n],ty=l[5]+lift-hy;const free=c.act==='leap'||c.act==='tumble';
      const uy=l[3]-l[1],uz=l[4]-l[2],wy=l[5]-l[3],wz=l[6]-l[4],a=hypot(uy,uz),d=hypot(wy,wz),yy=free?-(l[1]-l[5])+lift:ty,r=clamp(hypot(yy,tz),.045,a+d-.0005);
      const dir=atan2(tz,-yy),cosA=clamp((a*a+r*r-d*d)/(2*a*r),-1,1),bend=acos(cosA)*(front?1:-1),A=dir+bend; // measured from straight down toward +z
      const ky=-a*cos(A),kz=a*sin(A),ey=-r*cos(dir),ez=r*sin(dir);
      const ra=ang(uy,uz)-ang(ky,kz),rb=ang(wy,wz)-ang(ey-ky,ez-kz);const cy=cos(yaw),sy=sin(yaw);
      place(J[b],hx,hy,hz,-ra,yaw,0);place(J[b+1],hx+kz*sy,hy+ky,hz+kz*cy,-rb,yaw,0);
      const toe=lift>.004||free?-min(.9,(lift+(free?.03:0))*(front?9:7)):0;place(J[b+2],hx+ez*sy,hy+ey,hz+ez*cy,toe,yaw,0);
      if(c.act==='lick'&&n===1)place(J[b+2],hx+ez*sy,hy+ey,hz+ez*cy,1.0,yaw,0)}
    // tail
    const sway=sin(t*(sp>.3?4.2:1.5)+c.seed*20)*(sp>.3?.10:.13)*(c.act==='sleep'?.1:1),flick=low||c.act==='wiggle'||c.act==='sulk'?.34*sin(t*9+c.seed*5):0;
    for(let n=0;n<6;n++){let yaw=g[P.t2]+sway*(.5+n*.22)+(n>3?flick:0),pit=n===0?g[P.t0]:g[P.t1]*(1+n*.25);if(c.crook){if(n===2){yaw+=1.0;pit+=.12}if(n===3)yaw-=1.75;if(n===4)yaw+=.95}
      joint(J[19+n],n?J[18+n]:J[0],TAIL[n],n?TAIL[n-1]:R.pelvis,-pit,yaw,0,n===0?g[P.puff]:1)}
    // whole animal
    q.setFromAxisAngle(ay,-c.h);qa.setFromAxisAngle(ax,c.tilt+(c.pitch||0));q.multiply(qa);if(c.flip){qa.setFromAxisAngle(az,c.flip);q.multiply(qa)}
    vs.setScalar(S);va.set(c.pos.x,c.pos.y,c.pos.z);if(c.flip){const h=.17*S;va.y+=h;tmp.makeTranslation(0,-.17,0);root.compose(va,q,vs).multiply(tmp)}else root.compose(va,q,vs);
    for(let b=0;b<CAT_BONES;b++)store(this,i,b,root,J[b],RESTS[b]);
    c.mouth.multiplyMatrices(root,J[3]).multiply(tmp.makeTranslation(mouthRest.x-R.head[0],mouthRest.y-R.head[1],mouthRest.z-R.head[2]));
    this.inst[0].setXYZW(i,c.coat,c.seed,g[P.lid]*shut,c.eye);this.inst[1].setXYZW(i,low||c.act==='wiggle'||c.act==='tumble'?1.:.56,0,0,0);
  }
}
