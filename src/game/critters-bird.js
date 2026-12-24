import * as THREE from 'three';
import {float,select,vec3} from 'three/tsl';
import {birdPaint,goosePaint} from './critters-paint.js';
import {Shape,Herd,joint,place,store,damp,clamp} from './critters-rig.js';
const {sin,cos,PI,max,min,abs}=Math;
// Songbirds: one body, four kinds of feather. Bind pose about the size of a pigeon, beak at -z, feet on y=0.
const R={body:[0,.115,0],head:[0,.155,-.075],tail:[0,.115,.075],w1L:[-.034,.135,-.03],w2L:[-.125,.135,-.03],w1R:[.034,.135,-.03],w2R:[.125,.135,-.03],fold:[0,.13,-.03],legL:[-.02,.075,.01],legR:[.02,.075,.01],hat:[0,.205,-.085]};
const RESTS=Object.values(R),B=Object.fromEntries(Object.keys(R).map((k,i)=>[k,i]));
export const BIRD_BONES=RESTS.length;
export const KINDS=['sparrow','chickadee','magpie','pigeon'];
export const SIZE=[1.0,.88,1.62,1.42];
function birdGeometry(){const s=new Shape();
  s.loft([{c:[0,.150,-.098],r:[.008,.008],b:[0]},{c:[0,.146,-.085],r:[.030,.032],b:[0]},{c:[0,.128,-.055],r:[.044,.048],b:[0]},{c:[0,.114,-.015],r:[.050,.052],b:[0]},{c:[0,.110,.030],r:[.043,.043],b:[0]},{c:[0,.114,.070],r:[.024,.024],b:[0]},{c:[0,.117,.088],r:[.006,.006],b:[0]}],16,0);
  s.ball(0,.170,-.088,.0345,.033,.036,1,B.head,14,11);
  s.loft([{c:[0,.167,-.118],r:[.0105,.0095],b:[B.head]},{c:[0,.164,-.134],r:[.0065,.006],b:[B.head]},{c:[0,.159,-.150],r:[.0012,.0012],b:[B.head]}],7,2);
  for(const k of[-1,1]){s.ball(k*.0275,.176,-.103,.0072,.0078,.0075,3,B.head,8,6);
    s.ball(k*.042,.122,.008,.0125,.032,.062,4,B.fold,9,7,{fn:p=>{if(p.z>0)p.y*=1-.55*p.z}}); // folded wing
    s.loft([{c:[k*.040,.112,.05],r:[.006,.017],b:[B.fold]},{c:[k*.026,.112,.09],r:[.004,.011],b:[B.fold]},{c:[k*.016,.113,.118],r:[.0015,.003],b:[B.fold]}],6,6);
    const b1=k<0?B.w1L:B.w1R,b2=k<0?B.w2L:B.w2R,W=[[.022,.034,-.012,0],[.065,.040,-.010,0],[.125,.043,-.008,.5],[.185,.036,-.002,1],[.240,.022,.012,1],[.268,.006,.022,1]];
    s.loft(W.map(([x,c,z,w],i)=>({c:[k*x,.135,z],r:[c,i>4?.002:.0048],b:[b1,b2,w]})),8,5,{ref:[0,0,1]});
    s.loft([{c:[k*.02,.078,.008],r:[.009,.010],b:[k<0?B.legL:B.legR]},{c:[k*.02,.052,.010],r:[.0042,.0042],b:[k<0?B.legL:B.legR]},{c:[k*.02,.008,.002],r:[.0034,.0034],b:[k<0?B.legL:B.legR]}],5,7);
    for(const a of[-.5,0,.5])s.loft([{c:[k*.02,.0045,.002],r:[.0032,.003],b:[k<0?B.legL:B.legR]},{c:[k*.02+a*.026,.0035,-.026],r:[.0018,.002],b:[k<0?B.legL:B.legR]}],4,7)}
  s.loft([{c:[0,.116,.065],r:[.018,.009],b:[B.tail]},{c:[0,.117,.11],r:[.021,.005],b:[B.tail]},{c:[0,.119,.165],r:[.026,.0035],b:[B.tail]},{c:[0,.119,.172],r:[.018,.002],b:[B.tail]}],8,8);
  s.loft([[.065,.014,.010],[.10,.018,.007],[.165,.0235,.0045],[.23,.021,.0032],[.285,.0125,.0024],[.315,.003,.001]].map(([z,a,b])=>({c:[0,.116+(z-.065)*.04,z],r:[a,b],b:[B.tail]})),8,12); // the magpie's tail, longer than the bird
  s.loft([{c:[0,.190,-.088],r:[.0355,.037],b:[B.hat]},{c:[0,.2005,-.087],r:[.0365,.038],b:[B.hat]},{c:[0,.202,-.086],r:[.031,.033],b:[B.hat]},{c:[0,.224,-.084],r:[.020,.021],b:[B.hat]},{c:[0,.234,-.083],r:[.004,.004],b:[B.hat]}],12,9);s.ball(0,.241,-.083,.0125,.0125,.0125,10,B.hat,8,6);
  return s.geometry()}
const J=RESTS.map(()=>new THREE.Matrix4()),root=new THREE.Matrix4(),q=new THREE.Quaternion(),q2=new THREE.Quaternion(),v=new THREE.Vector3(),s3=new THREE.Vector3(),X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0),Z=new THREE.Vector3(0,0,1);
export class BirdHerd extends Herd{
  constructor(scene,max){super(scene,birdGeometry(),BIRD_BONES,max,{paint:({p,part,I,nv})=>birdPaint(p,part,I[0],nv),rough:.78,grain:.22,hide:(part,o)=>{const mag=o[0].x.sub(2).abs().lessThan(.5);return select(part.x.sub(8).abs().lessThan(.5).and(mag).or(part.x.sub(12).abs().lessThan(.5).and(mag.not())),float(1),float(0))}})}
  // b: {pos,h,fly 0..1,flap phase,peck,kind,seed,bank,pitch,hat,held}
  draw(b,dt,t,held){
    const i=this.n++,f=b.fly?1:0;b.open=damp(b.open??0,f,dt*16);const o=b.open,S=SIZE[b.kind]*(b.k??1),fl=sin(b.flap),peck=b.peck||0;
    place(J[0],0,R.body[1]-(o*.02),0,-peck*.62-(f?0:0),0,0);
    joint(J[1],J[0],R.head,R.body,peck*-.55+(1-o)*(b.nod||0),(b.turn||0),0,b.kind===3?.82:b.kind===2?.88:1);
    const lt=b.kind===3?1.15:1;joint(J[2],J[0],R.tail,R.body,(1-o)*(b.kind===2?-.10:.10)+peck*.3+o*.06*fl,0,0);{const e=J[2].elements;for(let k=8;k<11;k++)e[k]*=lt;for(let k=0;k<3;k++)e[k]*=1+o*.9}
    const up=fl*(b.kind===2?.75:.95)*(b.glide?.1:1)+.08,tip=(sin(b.flap-.9)*.65)*(b.glide?.1:1),k=max(.001,o),sw=.25*(1-abs(fl));
    joint(J[3],J[0],R.w1L,R.body,0,-sw,-up,k);joint(J[4],J[3],R.w2L,R.w1L,0,sw*1.6,-tip,1);joint(J[5],J[0],R.w1R,R.body,0,sw,up,k);joint(J[6],J[5],R.w2R,R.w1R,0,-sw*1.6,tip,1);
    joint(J[7],J[0],R.fold,R.body,0,0,0,max(.001,1-o));
    const st=b.step||0;for(const g of[0,1])place(J[8+g],(g?R.legR:R.legL)[0],R.legL[1]-(held?.0:0),.01,o*1.2+(g?st:-st)*.5*(1-o),0,0,held?.7:1);
    joint(J[10],J[1],R.hat,R.head,0,0,.12,b.hat?1:.0001);
    q.setFromAxisAngle(Y,-b.h);q2.setFromAxisAngle(X,b.pitch||0);q.multiply(q2);if(b.bank){q2.setFromAxisAngle(Z,b.bank);q.multiply(q2)}
    if(held){root.copy(held)}else{s3.setScalar(S);v.set(b.pos.x,b.pos.y,b.pos.z);root.compose(v,q,s3)}
    for(let n=0;n<BIRD_BONES;n++)store(this,i,n,root,J[n],RESTS[n]);
    this.inst[0].setXYZW(i,b.kind,b.seed,0,0)}
}
const G={body:[0,.52,0],n1:[0,.62,-.24],n2:[0,.80,-.33],n3:[0,.98,-.36],head:[0,1.14,-.36],tail:[0,.56,.33],w1L:[-.14,.64,-.08],w2L:[-.55,.64,-.05],w1R:[.14,.64,-.08],w2R:[.55,.64,-.05],fold:[0,.6,0],legL:[-.095,.34,.05],legR:[.095,.34,.05],hat:[0,1.23,-.38],scarf:[0,.75,-.31]};
// drawn standing .07 too tall, then let down onto its feet; the paint still speaks the old heights
const LOW=.07;for(const k in G)G[k][1]-=LOW;
const GR=Object.values(G),GB=Object.fromEntries(Object.keys(G).map((k,i)=>[k,i]));
function gooseGeometry(){const s=new Shape();
  s.loft([{c:[0,.595,-.335],r:[.03,.035],b:[0]},{c:[0,.58,-.295],r:[.112,.125],b:[0]},{c:[0,.55,-.19],r:[.178,.195],b:[0]},{c:[0,.53,-.02],r:[.204,.210],b:[0]},{c:[0,.538,.15],r:[.186,.178],b:[0]},{c:[0,.562,.30],r:[.128,.112],b:[0]},{c:[0,.585,.41],r:[.062,.050],b:[0]},{c:[0,.595,.46],r:[.012,.012],b:[0]}],20,0);
  s.loft([{c:[0,.575,-.19],r:[.115,.12],b:[0]},{c:[0,.66,-.26],r:[.075,.082],b:[0,1,.8]},{c:[0,.75,-.31],r:[.058,.062],b:[1]},{c:[0,.86,-.342],r:[.048,.051],b:[1,2,.8]},{c:[0,.98,-.36],r:[.044,.047],b:[2,3,.5]},{c:[0,1.09,-.36],r:[.047,.050],b:[3,4,.5]},{c:[0,1.15,-.362],r:[.054,.056],b:[4]}],14,1);
  s.ball(0,1.165,-.385,.068,.066,.088,2,GB.head,14,10);
  s.loft([{c:[0,1.165,-.455],r:[.038,.034],b:[4]},{c:[0,1.152,-.505],r:[.031,.020],b:[4]},{c:[0,1.147,-.552],r:[.021,.011],b:[4]},{c:[0,1.145,-.562],r:[.004,.004],b:[4]}],10,3);
  s.loft([{c:[0,.585,.30],r:[.085,.045],b:[5]},{c:[0,.605,.44],r:[.098,.018],b:[5]},{c:[0,.612,.54],r:[.088,.008],b:[5]},{c:[0,.614,.575],r:[.050,.004],b:[5]}],10,8);
  for(const k of[-1,1]){s.ball(k*.052,1.182,-.418,.0125,.0135,.0125,4,4,9,7);s.loft([{c:[k*.030,1.207,-.45],r:[.012,.008],b:[4]},{c:[k*.062,1.222,-.405],r:[.012,.008],b:[4]}],5,2,{ref:[0,0,1]}); // brows: this bird is always annoyed
    s.ball(k*.172,.600,.075,.046,.118,.355,5,GB.fold,12,8,{fn:p=>{if(p.z<0)p.z*=.72;if(p.z>0){p.y=p.y*(1-.72*p.z)+.16*p.z;p.x-=k*1.75*p.z*p.z}else p.y*=1+.25*p.z}});
    const b1=k<0?GB.w1L:GB.w1R,b2=k<0?GB.w2L:GB.w2R;s.loft([[.10,.17,.02,0],[.30,.20,.03,0],[.55,.21,.04,.5],[.80,.17,.07,1],[1.0,.10,.13,1],[1.10,.03,.19,1]].map(([x,c,z,w],i)=>({c:[k*x,.64,z],r:[c,i>4?.006:.022],b:[b1,b2,w]})),10,6,{ref:[0,0,1]});
    const lb=k<0?GB.legL:GB.legR;s.loft([{c:[k*.095,.42,.05],r:[.058,.075],b:[0,lb,.4]},{c:[k*.095,.335,.055],r:[.040,.046],b:[0,lb,.8]},{c:[k*.095,.27,.065],r:[.021,.023],b:[lb]},{c:[k*.095,.18,.062],r:[.0185,.021],b:[lb]},{c:[k*.095,.085,.03],r:[.0155,.017],b:[lb]}],8,7);
    s.loft([{c:[k*.095,.090,.045],r:[.018,.012],b:[lb]},{c:[k*.095,.083,-.03],r:[.046,.009],b:[lb]},{c:[k*.095,.080,-.105],r:[.070,.005],b:[lb]}],8,7);for(const t of[-1,0,1])s.loft([{c:[k*.095+t*.012,.087,.02],r:[.007,.007],b:[lb]},{c:[k*.095+t*.060,.082,-.118+abs(t)*.012],r:[.005,.0055],b:[lb]}],4,7)}
  s.loft([{c:[0,1.205,-.385],r:[.071,.074],b:[GB.hat]},{c:[0,1.235,-.383],r:[.073,.077],b:[GB.hat]},{c:[0,1.24,-.382],r:[.062,.066],b:[GB.hat]},{c:[0,1.29,-.378],r:[.040,.042],b:[GB.hat]},{c:[0,1.31,-.376],r:[.006,.006],b:[GB.hat]}],14,9);s.ball(0,1.325,-.375,.026,.026,.026,10,GB.hat,9,7);
  s.loft([{c:[0,.715,-.295],r:[.079,.086],b:[GB.scarf]},{c:[0,.745,-.308],r:[.086,.094],b:[GB.scarf]},{c:[0,.785,-.322],r:[.072,.080],b:[GB.scarf]}],14,11);s.loft([{c:[.05,.745,-.39],r:[.034,.012],b:[GB.scarf]},{c:[.075,.63,-.43],r:[.040,.012],b:[GB.scarf]},{c:[.085,.52,-.42],r:[.040,.010],b:[GB.scarf]}],8,11);
  for(let i=1;i<s.p.length;i+=3)s.p[i]-=LOW;return s.geometry()}
const GJ=GR.map(()=>new THREE.Matrix4());
export class GooseHerd extends Herd{
  constructor(scene,max=2){super(scene,gooseGeometry(),GR.length,max,{paint:({p,part,I,nv})=>goosePaint(p.add(vec3(0,LOW,0)),part,I[0],nv),rough:.8,grain:.25})}
  // g: {pos,h,speed,neck (0 tall .. 1 stretched low and forward),wing 0..1,flap,roll,hat,scale}
  draw(g,dt,t){const i=this.n++,k=g.neck||0,w=max(.001,g.wing||0),fl=sin(g.flap||0),w8=min(1,(g.speed||0)/.5);g.gait=(g.gait||0)+dt*(3+g.speed*3.2);const a=sin(g.gait)*w8,wob=.10*sin(t*1.7);
    place(GJ[0],0,G.body[1]+.012*abs(a),0,(g.peck||0)*-.12,0,a*.09);
    joint(GJ[1],GJ[0],G.n1,G.body,-k*.62-(g.peck||0)*.9,wob*.3,0);joint(GJ[2],GJ[1],G.n2,G.n1,-k*.70-(g.peck||0)*.9,wob*.5,0);joint(GJ[3],GJ[2],G.n3,G.n2,k*.15-(g.peck||0)*.35,(g.dizzy||0)*.5*sin(t*6),0);
    joint(GJ[4],GJ[3],G.head,G.n3,k*1.05+(g.peck||0)*1.3,(g.dizzy||0)*.4*cos(t*6),(g.dizzy||0)*.5*sin(t*6));joint(GJ[5],GJ[0],G.tail,G.body,.12*sin(t*9)*(k>.3?1:.2),0,0);
    const up=.25+fl*.75,tip=sin((g.flap||0)-.8)*.6;joint(GJ[6],GJ[0],G.w1L,G.body,.2,0,-up,w);joint(GJ[7],GJ[6],G.w2L,G.w1L,0,0,-tip);joint(GJ[8],GJ[0],G.w1R,G.body,.2,0,up,w);joint(GJ[9],GJ[8],G.w2R,G.w1R,0,0,tip);
    joint(GJ[10],GJ[0],G.fold,G.body,0,0,0,max(.001,1-w));place(GJ[11],G.legL[0],G.legL[1],G.legL[2],a*.62,0,0);place(GJ[12],G.legR[0],G.legR[1],G.legR[2],-a*.62,0,0);
    joint(GJ[13],GJ[4],G.hat,G.head,0,0,.1,g.hat?1:.0001);joint(GJ[14],GJ[1],G.scarf,G.n1,0,0,0,g.hat?1:.0001);
    q.setFromAxisAngle(Y,-g.h);if(g.roll){q2.setFromAxisAngle(Z,g.roll);q.multiply(q2)}s3.setScalar(g.scale??1.35);v.set(g.pos.x,g.pos.y,g.pos.z);root.compose(v,q,s3);
    for(let n=0;n<GR.length;n++)store(this,i,n,root,GJ[n],GR[n])}
}
