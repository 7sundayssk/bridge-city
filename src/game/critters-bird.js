import * as THREE from 'three';
import {Shape,Herd,joint,place,store,damp,clamp} from './critters-rig.js';
const {sin,cos,PI,max,min,abs}=Math;
// Songbirds: one body, four kinds of feather. Bind pose about the size of a pigeon, beak at -z, feet on y=0.
const R={body:[0,.115,0],head:[0,.155,-.075],tail:[0,.115,.075],w1L:[-.034,.135,-.03],w2L:[-.125,.135,-.03],w1R:[.034,.135,-.03],w2R:[.125,.135,-.03],fold:[0,.13,-.03],legL:[-.02,.075,.01],legR:[.02,.075,.01],hat:[0,.205,-.085]};
const RESTS=Object.values(R),B=Object.fromEntries(Object.keys(R).map((k,i)=>[k,i]));
export const BIRD_BONES=RESTS.length;
export const KINDS=['sparrow','chickadee','magpie','pigeon'];
export const SIZE=[1.0,.88,1.62,1.42];
function birdGeometry(){const s=new Shape();
  s.loft([{c:[0,.150,-.098],r:[.008,.008],b:[0]},{c:[0,.146,-.085],r:[.030,.032],b:[0]},{c:[0,.128,-.055],r:[.044,.048],b:[0]},{c:[0,.114,-.015],r:[.050,.052],b:[0]},{c:[0,.110,.030],r:[.043,.043],b:[0]},{c:[0,.114,.070],r:[.024,.024],b:[0]},{c:[0,.117,.088],r:[.006,.006],b:[0]}],11,0);
  s.ball(0,.170,-.088,.0345,.033,.036,1,B.head,12,9);
  s.loft([{c:[0,.167,-.118],r:[.0105,.0095],b:[B.head]},{c:[0,.164,-.134],r:[.0065,.006],b:[B.head]},{c:[0,.159,-.150],r:[.0012,.0012],b:[B.head]}],7,2);
  for(const k of[-1,1]){s.ball(k*.0275,.176,-.103,.0072,.0078,.0075,3,B.head,8,6);
    s.ball(k*.042,.122,.008,.0125,.032,.062,4,B.fold,9,7,{fn:p=>{if(p.z>0)p.y*=1-.55*p.z}}); // folded wing
    s.loft([{c:[k*.040,.112,.05],r:[.006,.017],b:[B.fold]},{c:[k*.026,.112,.09],r:[.004,.011],b:[B.fold]},{c:[k*.016,.113,.118],r:[.0015,.003],b:[B.fold]}],6,6);
    const b1=k<0?B.w1L:B.w1R,b2=k<0?B.w2L:B.w2R,W=[[.022,.034,-.012,0],[.065,.040,-.010,0],[.125,.043,-.008,.5],[.185,.036,-.002,1],[.240,.022,.012,1],[.268,.006,.022,1]];
    s.loft(W.map(([x,c,z,w],i)=>({c:[k*x,.135,z],r:[c,i>4?.002:.0048],b:[b1,b2,w]})),8,5,{ref:[0,0,1]});
    s.loft([{c:[k*.02,.078,.008],r:[.009,.010],b:[k<0?B.legL:B.legR]},{c:[k*.02,.052,.010],r:[.0042,.0042],b:[k<0?B.legL:B.legR]},{c:[k*.02,.008,.002],r:[.0034,.0034],b:[k<0?B.legL:B.legR]}],5,7);
    for(const a of[-.5,0,.5])s.loft([{c:[k*.02,.0045,.002],r:[.0032,.003],b:[k<0?B.legL:B.legR]},{c:[k*.02+a*.026,.0035,-.026],r:[.0018,.002],b:[k<0?B.legL:B.legR]}],4,7)}
  s.loft([{c:[0,.116,.065],r:[.018,.009],b:[B.tail]},{c:[0,.117,.11],r:[.021,.005],b:[B.tail]},{c:[0,.119,.165],r:[.026,.0035],b:[B.tail]},{c:[0,.119,.172],r:[.018,.002],b:[B.tail]}],8,8);
  s.loft([{c:[0,.190,-.088],r:[.0355,.037],b:[B.hat]},{c:[0,.2005,-.087],r:[.0365,.038],b:[B.hat]},{c:[0,.202,-.086],r:[.031,.033],b:[B.hat]},{c:[0,.224,-.084],r:[.020,.021],b:[B.hat]},{c:[0,.234,-.083],r:[.004,.004],b:[B.hat]}],12,9);s.ball(0,.241,-.083,.0125,.0125,.0125,10,B.hat,8,6);
  return s.geometry()}
const PAINT=`
vec3 paint(){float pt=vPart.x,k=floor(vI0.x+.5),sd=vI0.y;vec3 p=vRest;float n=kn(p*90.+sd*9.),ax=abs(p.x);
  if(pt==9.){float h=fract(sd*7.3);vec3 c=h<.34?vec3(.75,.09,.08):h<.67?vec3(.07,.30,.62):vec3(.12,.48,.22);return p.y<.2015?mix(vec3(.93,.90,.82),c,.12):mix(c,vec3(.95),step(.62,fract(p.y*62.)));}
  if(pt==10.)return vec3(.96,.94,.88);
  if(pt==3.){gloss=1.;vec3 v=vec3(sign(p.x)*.0275,.176,-.103);if(k==3.)return mix(vec3(.85,.25,.05),vec3(.01),step(length((p-v).yz+vec2(-.0002,.0006)),.0045));return vec3(.012)+vec3(.9)*step(length((p-v).yz-vec2(.003,-.002)),.0018);}
  if(pt==2.)return k==3.?mix(vec3(.12,.12,.13),vec3(.8),step(-.121,p.z)*step(.166,p.y)):k==0.?vec3(.30,.24,.18):vec3(.055);
  if(pt==7.)return k==3.?vec3(.72,.20,.18):k==0.?vec3(.62,.44,.36):vec3(.09);
  float back=smoothstep(.118,.135,p.y),head=pt==1.?1.:0.;vec3 c;
  if(k==0.){vec3 br=vec3(.36,.225,.13);float st=smoothstep(.35,.7,sin(p.x*330.+n*3.)*.5+.5);c=mix(vec3(.66,.60,.52),mix(br,vec3(.085,.06,.045),st*.75),back);if(head>.5){c=mix(vec3(.62,.58,.52),vec3(.33,.33,.34),step(.185,p.y));c=mix(c,vec3(.40,.19,.09),smoothstep(.013,.018,ax)*step(.172,p.y)*step(-.105,p.z));c=mix(c,vec3(.03),step(p.y,.163)*step(p.z,-.10)*step(ax,.017));}
    if(pt==4.||pt==5.||pt==6.){c=mix(br,vec3(.07,.05,.04),smoothstep(.45,.7,fract(p.z*46.+n*.4)));if(pt==4.)c=mix(c,vec3(.85,.80,.72),step(.0,p.z)*step(p.z,.010)*step(.11,p.y));}if(pt==8.)c=vec3(.20,.14,.10);if(pt==0.&&p.z<-.07&&p.y<.15&&ax<.02)c=vec3(.05);}
  else if(k==1.){c=mix(vec3(.74,.62,.47),vec3(.36,.38,.40),back);if(head>.5){c=vec3(.90);c=mix(c,vec3(.018),max(step(.1785,p.y-ax*.12),step(p.y,.158)*step(ax,.024)));}if(pt==4.||pt==6.||pt==5.)c=mix(vec3(.17,.18,.20),vec3(.80),step(.72,fract(p.z*38.)));if(pt==8.)c=vec3(.14,.15,.17);}
  else if(k==2.){c=mix(vec3(.90),vec3(.018,.02,.028),max(back*step(.0,.05-ax),max(step(p.z,-.052),step(.055,p.z))));if(head>.5)c=vec3(.015,.016,.022);if(pt==4.)c=mix(vec3(.02,.04,.09),vec3(.92),step(p.z,-.004)*step(.118,p.y));if(pt==6.)c=vec3(.02,.07,.14);if(pt==5.)c=mix(vec3(.02,.05,.11),vec3(.93),step(.14,ax)*step(p.z,.012));if(pt==8.){c=mix(vec3(.02,.10,.10),vec3(.05,.03,.12),n);gloss=.5;}}
  else{c=mix(vec3(.47,.50,.56),vec3(.36,.385,.44),back);if(head>.5)c=vec3(.215,.235,.29);if(pt==0.&&p.z<-.035){float m=smoothstep(-.035,-.065,p.z);c=mix(c,mix(vec3(.07,.30,.20),vec3(.33,.10,.33),smoothstep(.12,.16,p.y+n*.03)),m);gloss=m*.55;}if(pt==4.)c=mix(vec3(.56,.59,.64),vec3(.055),max(step(.014,p.z)*step(p.z,.024),step(.036,p.z)*step(p.z,.046)));if(pt==6.)c=vec3(.10);if(pt==5.)c=mix(vec3(.55,.58,.63),vec3(.08),step(.022,p.z)*step(ax,.2)+step(.225,ax));if(pt==8.)c=mix(vec3(.38,.41,.47),vec3(.06),step(.145,p.z));}
  return c*(.88+.24*n);}`;
const J=RESTS.map(()=>new THREE.Matrix4()),root=new THREE.Matrix4(),q=new THREE.Quaternion(),q2=new THREE.Quaternion(),v=new THREE.Vector3(),s3=new THREE.Vector3(),X=new THREE.Vector3(1,0,0),Y=new THREE.Vector3(0,1,0),Z=new THREE.Vector3(0,0,1);
export class BirdHerd extends Herd{
  constructor(scene,max){super(scene,birdGeometry(),BIRD_BONES,max,{paint:PAINT,rough:.8})}
  // b: {pos,h,fly 0..1,flap phase,peck,kind,seed,bank,pitch,hat,held}
  draw(b,dt,t,held){
    const i=this.n++,f=b.fly?1:0;b.open=damp(b.open??0,f,dt*16);const o=b.open,S=SIZE[b.kind]*(b.k??1),fl=sin(b.flap),peck=b.peck||0;
    place(J[0],0,R.body[1]-(o*.02),0,-peck*.62-(f?0:0),0,0);
    joint(J[1],J[0],R.head,R.body,peck*-.55+(1-o)*(b.nod||0),(b.turn||0),0);
    const lt=b.kind===2?2.35:b.kind===3?1.15:1;joint(J[2],J[0],R.tail,R.body,(1-o)*(b.kind===2?-.10:.10)+peck*.3+o*.06*fl,0,0);{const e=J[2].elements;for(let k=8;k<11;k++)e[k]*=lt;for(let k=0;k<3;k++)e[k]*=1+o*.9}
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
const GR=Object.values(G),GB=Object.fromEntries(Object.keys(G).map((k,i)=>[k,i]));
function gooseGeometry(){const s=new Shape();
  s.loft([{c:[0,.60,-.31],r:[.03,.03],b:[0]},{c:[0,.59,-.27],r:[.12,.13],b:[0]},{c:[0,.55,-.16],r:[.19,.205],b:[0]},{c:[0,.52,.0],r:[.215,.225],b:[0]},{c:[0,.53,.16],r:[.185,.18],b:[0]},{c:[0,.56,.30],r:[.10,.095],b:[0]},{c:[0,.58,.38],r:[.02,.02],b:[0]}],18,0);
  s.loft([{c:[0,.575,-.19],r:[.115,.12],b:[0]},{c:[0,.66,-.26],r:[.075,.082],b:[0,1,.8]},{c:[0,.75,-.31],r:[.058,.062],b:[1]},{c:[0,.86,-.342],r:[.052,.055],b:[1,2,.8]},{c:[0,.98,-.36],r:[.050,.052],b:[2,3,.5]},{c:[0,1.09,-.36],r:[.053,.055],b:[3,4,.5]},{c:[0,1.15,-.362],r:[.054,.056],b:[4]}],14,1);
  s.ball(0,1.165,-.385,.068,.066,.088,2,GB.head,16,11);
  s.loft([{c:[0,1.165,-.455],r:[.038,.034],b:[4]},{c:[0,1.152,-.505],r:[.031,.020],b:[4]},{c:[0,1.147,-.552],r:[.021,.011],b:[4]},{c:[0,1.145,-.562],r:[.004,.004],b:[4]}],10,3);
  s.loft([{c:[0,.565,.28],r:[.10,.05],b:[5]},{c:[0,.60,.42],r:[.115,.018],b:[5]},{c:[0,.615,.52],r:[.07,.006],b:[5]}],10,8);
  for(const k of[-1,1]){s.ball(k*.052,1.182,-.418,.0125,.0135,.0125,4,4,9,7);s.loft([{c:[k*.030,1.207,-.45],r:[.012,.008],b:[4]},{c:[k*.062,1.222,-.405],r:[.012,.008],b:[4]}],5,2,{ref:[0,0,1]}); // brows: this bird is always annoyed
    s.ball(k*.185,.585,.05,.045,.125,.30,5,GB.fold,12,8,{fn:p=>{if(p.z>0)p.y*=1-.5*p.z}});
    const b1=k<0?GB.w1L:GB.w1R,b2=k<0?GB.w2L:GB.w2R;s.loft([[.10,.17,.02,0],[.30,.20,.03,0],[.55,.21,.04,.5],[.80,.17,.07,1],[1.0,.10,.13,1],[1.10,.03,.19,1]].map(([x,c,z,w],i)=>({c:[k*x,.64,z],r:[c,i>4?.006:.022],b:[b1,b2,w]})),10,6,{ref:[0,0,1]});
    const lb=k<0?GB.legL:GB.legR;s.loft([{c:[k*.095,.38,.05],r:[.05,.055],b:[0,lb,.7]},{c:[k*.095,.26,.06],r:[.022,.022],b:[lb]},{c:[k*.095,.03,.03],r:[.017,.017],b:[lb]}],8,7);
    s.loft([{c:[k*.095,.016,.05],r:[.02,.014],b:[lb]},{c:[k*.095,.013,-.04],r:[.052,.010],b:[lb]},{c:[k*.095,.010,-.115],r:[.072,.006],b:[lb]}],8,7)}
  s.loft([{c:[0,1.205,-.385],r:[.071,.074],b:[GB.hat]},{c:[0,1.235,-.383],r:[.073,.077],b:[GB.hat]},{c:[0,1.24,-.382],r:[.062,.066],b:[GB.hat]},{c:[0,1.29,-.378],r:[.040,.042],b:[GB.hat]},{c:[0,1.31,-.376],r:[.006,.006],b:[GB.hat]}],14,9);s.ball(0,1.325,-.375,.026,.026,.026,10,GB.hat,9,7);
  s.loft([{c:[0,.715,-.295],r:[.079,.086],b:[GB.scarf]},{c:[0,.745,-.308],r:[.086,.094],b:[GB.scarf]},{c:[0,.785,-.322],r:[.072,.080],b:[GB.scarf]}],14,11);s.loft([{c:[.05,.745,-.39],r:[.034,.012],b:[GB.scarf]},{c:[.075,.63,-.43],r:[.040,.012],b:[GB.scarf]},{c:[.085,.52,-.42],r:[.040,.010],b:[GB.scarf]}],8,11);
  return s.geometry()}
const GPAINT=`
vec3 paint(){float pt=vPart.x;vec3 p=vRest;float n=kn(p*26.),f=kn(p*vec3(90.,90.,40.));vec3 blk=vec3(.022,.022,.028),c;
  if(pt==9.)return p.y<1.236?vec3(.95,.92,.85):mix(vec3(.75,.07,.07),vec3(.95),step(.6,fract(p.y*28.)));if(pt==10.)return vec3(.97,.95,.9);if(pt==11.)return mix(vec3(.75,.07,.07),vec3(.95,.92,.85),step(.62,fract(p.y*17.)));
  if(pt==4.){gloss=1.;return vec3(.012)+step(1.187,p.y)*step(p.z,-.420)*vec3(.9);}if(pt==3.||pt==7.)return p.y>.27&&pt==7.?vec3(.60,.52,.42):vec3(.05,.05,.055);
  if(pt==1.)c=mix(vec3(.80,.74,.64),blk,smoothstep(.645,.675,p.y+n*.02));
  else if(pt==2.){float ch=smoothstep(.036,.044,abs(p.x))*step(p.y,1.178)*step(-.415,p.z)*step(p.z,-.345);c=mix(blk,vec3(.93),max(ch,step(p.y,1.118)*step(p.z,-.37)*step(-.43,p.z)));}
  else if(pt==8.)c=mix(vec3(.93),blk,step(.40,p.z));
  else{float bar=smoothstep(.35,.75,sin(p.z*58.+n*3.)*.5+.5);c=mix(vec3(.36,.28,.20),vec3(.62,.52,.40),bar*.75);if(pt==0.){c=mix(vec3(.80,.74,.65),c,smoothstep(.44,.56,p.y+n*.05));c=mix(c,vec3(.93),smoothstep(.24,.30,p.z)*step(p.y,.60));}if(pt==6.)c=mix(c,vec3(.10,.085,.075),max(step(.13,p.z),step(.86,abs(p.x))));}
  return c*(.82+.34*f);}`;
const GJ=GR.map(()=>new THREE.Matrix4());
export class GooseHerd extends Herd{
  constructor(scene,max=2){super(scene,gooseGeometry(),GR.length,max,{paint:GPAINT,rough:.85})}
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
