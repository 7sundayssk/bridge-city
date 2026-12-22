import { Batch, TAU, random, shade } from './landmarks-geometry.js';

const iron=0x354249, black=0x242b30, metal=0xa6afb2, wood=0xa86c43, red=0xc82e29,
  brass=0xe1a62b, white=0xf0eee3, snow=0xe4ecf3, glass=0x86a7b2;
const make=fn=>{const b=new Batch();fn(b);return b.geometry();};
const polar=(x,y,z,a,r)=>[x+Math.cos(a)*r,y,z+Math.sin(a)*r];

// A vase-shaped skeleton. Each leader forks away from the trunk twice,
// supporting a drooping outer spray and a higher, overlapping inner crown.
export function boulevardElmGeometry(variant=0,season='summer',far=false) {
  const rng=random(8221+variant*931),winter=season==='winter',b=new Batch();
  const bark=0x635448, leaf=[0x62803d,0x50753a,0x718943,0x527338][variant&3];
  const height=14+3*rng(),radius=5.1+1.4*rng(),lean=rng()-.5, twist=rng()*TAU;
  const trunk=[lean,3.45,lean*.4];
  b.rod(bark,[0,0,0],trunk,.53,.34,far?5:9);
  if(!far)for(let i=0;i<6;i++)b.rod(shade(bark,.9),polar(0,.095,0,i*TAU/6,.61),[0,1.6,0],.105,.17,4,false);
  const count=far?5:7;
  for(let i=0;i<count;i++){
    const a=twist+i*TAU/count+(rng()-.5)*.32, r=radius*(.77+.27*rng());
    const elbow=polar(lean,6+rng()*2,0,a+.25,r*.39);
    const fork=polar(lean,height*(.61+rng()*.12),0,a,r*.86);
    const crownY=height*(.78+rng()*.13);
    const top=polar(lean,crownY,0,a,r*.67);
    b.use(0).rod(shade(bark,.85+rng()*.3),trunk,far&&!winter?top:far?fork:elbow,.24,far?.09:.17,far?3:5,false);
    if(!far)b.rod(bark,elbow,fork,.18,.109,5,false);
    if(!winter){
      b.use(1).ball(shade(leaf,.85+rng()*.36),...top,far?4.26:3.6,far?3.81:3.25,far?4.26:3.6,far?5:7,far?3:4,()=>.79+rng()*.42);
    }
    if(far){
      if(winter)for(const sign of [-1,1])b.use(1).rod(bark,fork,polar(...fork,a+sign,3.1).map((v,k)=>k===1?v+3.8:v),.1,.015,3,false);
      continue;
    }
    for(let j=-1;j<=1;j++){
      const angle=a+j*1.18,tip=polar(fork[0],fork[1]+1.8+rng()*2.1,fork[2],angle,1.35+rng()*1.3);
      b.use(0).rod(bark,fork,tip,.106,.045,4,false);
      for(let k=0;k<(winter?5:1);k++){
        const end=polar(tip[0],tip[1]+rng()*3-.45,tip[2],angle+(rng()-.5)*2.9,.6+rng()*1.7);
        b.use(winter?1:0).rod(0x55473f,tip,end,.05,.009,3,false);
        if(winter)b.rod(0x695d54,end,polar(end[0],end[1]+rng()*1.5,end[2],angle-.6,1.1),.022,.004,3,false);
      }
      if(!winter){
        const col=shade(leaf,.72+rng()*.61);
        b.use(1).ball(col,...tip,2.18,2.3,2.12,7,4,()=>.69+rng()*.59);
        const p=polar(tip[0],tip[1]-1.46,tip[2],angle,1.03);
        b.ball(shade(col,.83),...p,1.48,1.84,1.51,5,3,()=>.65+rng()*.71);
      }
    }
  }
  return b.geometry();
}
export const boulevardElmFarGeometry=(variant=0,season='summer')=>boulevardElmGeometry(variant,season,true);
export function spruceGeometry(season='summer'){
  return make(b=>{
    const rng=random(56);
    b.post(0x70523b,0,0,0,10.6,.26,.045);
    for(let j=0;j<9;j++){
      const r=2.51-j*.22,y=1+j*1.1;
      b.use(1).post(0x2e5443,0,0,y,y+2.35,r*.82,.08,9,true,j);
      for(let i=0;i<8;i++){
        const a=i*TAU/8+j,p=polar(0,y-.4*rng(),0,a,r*(.87+rng()*.2));
        b.rod(shade(0x37604b,.81+rng()*.44),[0,y+1.39,0],p,r*.32,.05,5,false);
        if(season==='winter')b.rod(snow,[0,y+1.77,0],[p[0],p[1]+.21,p[2]],r*.24,.04,5,false);
      }
    }
  });
}
export function shrubGeometry(season='summer'){
  return make(b=>{
    const rng=random(212);
    for(let i=0;i<7;i++){
      const [x,y,z]=polar(0,.46+.19*rng(),0,i*2.4,.59*rng());
      b.ball(shade(0x567740,.7+rng()*.5),x,y,z,.53,.5,.52,6,4,()=>.8+rng()*.4);
      if(season==='winter')b.ball(snow,x,y+.31,z,.52,.23,.52,6,3);
    }
  });
}
function plinth(b,c,h,r){
  b.post(c,0,0,0,.16,r*1.6,r*1.6);
  b.post(c,0,0,.16,h,r,r*.67);
}
export function streetLampGeometry(){return make(b=>{
  plinth(b,metal,8.3,.138);
  b.rod(metal,[0,7.88,0],[0,9,-1.4],.083,.06);
  b.rod(metal,[0,9,-1.4],[0,9.29,-3.17],.06,.048);
  b.rod(metal,[0,8.28,0],[0,9,-1.4],.045);
  b.ball(0x788689,0,9.28,-3.47,.26,.16,.58);
  b.ball(0xffedc6,0,9.19,-3.53,.212,.108,.44);
});}
export function heritageLampGeometry(){return make(b=>{
  plinth(b,iron,4.42,.115);
  b.post(iron,0,0,.12,.79,.18,.13);
  for(const h of [.76,.95,4.11,4.24])b.post(iron,0,0,h,h+.09,.15,.14);
  b.post(iron,0,0,4.39,4.63,.13,.27);
  b.ball(0xffebc4,0,4.91,0,.32,.4,.32,10,6);
  b.post(iron,0,0,5.23,5.44,.24,0);
});}

// Front lens centres in local coordinates. A controller can attach lit discs here.
export const trafficSignalLenses={red:[0,6.98,-.202],amber:[0,6.57,-.202],green:[0,6.16,-.202]};
export const signalLensPositions=trafficSignalLenses;
export const trafficSignalLensPositions=trafficSignalLenses;
export function trafficSignalGeometry(){return make(b=>{
  b.post(metal,3.65,0,0,7.61,.147,.083);
  b.post(iron,3.65,0,0,.47,.216,.18);
  b.rod(metal,[3.65,7.35,0],[-.45,7.35,0],.085,.06);
  b.rod(metal,[3.65,6.34,0],[2.23,7.35,0],.05);
  b.box(brass,0,6.57,0,.65,1.55,.095);
  b.box(black,0,6.57,-.09,.444,1.32,.17);
  for(const [key,[x,y,z]] of Object.entries(trafficSignalLenses)){
    b.rod({red:0x721c18,amber:0x77451d,green:0x114733}[key],[x,y,-.16],[x,y,z],.154,.154,12);
    b.box(black,x,y+.166,-.283,.335,.035,.235);
    for(const s of [-1,1])b.box(black,s*.17,y+.077,-.268,.025,.174,.21);
  }
});}
const post=b=>b.post(metal,0,0,0,2.82,.054,.043,6);
export function stopSignGeometry(){return make(b=>{
  post(b);
  for(const [c,r,z] of [[white,.422,-.08],[red,.389,-.091]])
    b.rod(c,[0,2.45,-.05],[0,2.45,z],r,r,8,true,Math.PI/8);
  const letters=[['111','100','111','001','111'],['111','010','010','010','010'],['111','101','101','101','111'],['111','101','111','100','100']];
  letters.forEach((rows,k)=>rows.forEach((row,j)=>[...row].forEach((v,i)=>{
    if(v==='1')b.box(white,(7-k*4-i)*.038,2.45+(2-j)*.041,-.095,.039,.042,.007);
  })));
});}
export function streetSignGeometry(){return make(b=>{
  post(b);
  for(const [y,a] of [[2.7,0],[2.43,Math.PI/2]]){
    b.box(white,0,y,0,1.22,.242,.046,a);
    b.box(0x176953,0,y,0,1.18,.209,.054,a);
  }
});}
export function parkingMeterGeometry(){return make(b=>{
  plinth(b,iron,1.62,.135);
  b.box(iron,0,.9,0,.46,1.65,.34);
  b.box(0x315f75,0,1.68,0,.48,.28,.36);
  b.box(black,0,1.31,-.178,.35,.36,.04);
  b.box(0x88aaad,0,1.36,-.205,.26,.16,.025);
  b.box(metal,0,1,-.18,.23,.18,.05);
  b.box(black,0,.99,-.212,.152,.042,.025);
  b.box(0x27394d,0,1.84,0,.51,.045,.41);
});}
export const payStationGeometry=parkingMeterGeometry;
export function benchGeometry(){return make(b=>{
  for(const x of [-.73,.73]){
    for(const z of [-.2,.2])b.box(iron,x,.225,z,.082,.45,.085);
    b.box(iron,x,.414,0,.105,.074,.59);
    b.rod(iron,[x,.4,.2],[x,1,.31],.047);
    b.box(iron,x,.67,0,.06,.061,.5);
    b.box(iron,x,.55,-.19,.06,.24,.06);
  }
  for(let i=0;i<5;i++)b.box(i%2?wood:0x98613f,0,.478,i*.11-.22,1.91,.056,.095);
  for(let i=0;i<3;i++)b.box(wood,0,.66+.134*i,.19+.026*i,1.91,.114,.06);
});}
export function garbageBinGeometry(){return make(b=>{
  b.post(iron,0,0,0,.9,.306,.35,12);
  for(let i=0;i<12;i++){
    const a=TAU*i/12;
    b.box(0x496056,.327*Math.cos(a),.46,.327*Math.sin(a),.034,.75,.12,a);
  }
  b.post(black,0,0,.87,.98,.38,.36,12);
  b.post(iron,0,0,.98,1.06,.36,.23,12);
  b.post(black,0,0,1.06,1.064,.21,.21,12);
});}
export function bikeRackGeometry(){return make(b=>{
  for(const x of [-.42,.42])b.post(metal,x,0,0,.61,.034);
  for(let i=0;i<10;i++){
    const p=j=>[.42*Math.cos(Math.PI*j/10),.61+.42*Math.sin(Math.PI*j/10),0];
    b.rod(metal,p(i),p(i+1),.035,.035,6,false);
  }
});}
export function busShelterGeometry(){return make(b=>{
  for(const x of [-1.81,0,1.81])for(const z of [-.69,.69])if(x||z>0)b.box(iron,x,1.24,z,.076,2.48,.076);
  for(const y of [.25,1.12,2.31]){
    b.box(iron,0,y,.69,3.64,.062,.061);
    for(const x of [-1.81,1.81])b.box(iron,x,y,0,.06,.06,1.38);
  }
  // Open sight lines above the frit band, even with opaque instance materials.
  b.box(glass,0,.685,.69,3.61,.746,.024);
  b.box(0x426579,1.81,1.26,0,.052,1.94,1.24);
  b.box(0xe4c472,1.774,1.26,0,.023,1.74,1.06);
  b.box(iron,0,2.46,0,3.91,.19,1.64);
  b.box(0x7b928f,0,2.57,0,3.74,.071,1.51);
  b.box(wood,0,.48,.32,2.77,.088,.42);
  for(const x of [-1,1])b.box(iron,x,.23,.32,.1,.46,.39);
});}
export function busStopSignGeometry(){return make(b=>{
  post(b);b.box(0x194d81,0,2.54,-.06,.46,.61,.044);
  b.box(white,0,2.59,-.09,.31,.251,.02);b.box(0x254e70,0,2.62,-.105,.256,.12,.02);
  for(const x of [-.1,.1])b.box(white,x,2.434,-.09,.054,.07,.022);
  b.box(0x82b943,0,2.293,-.092,.46,.063,.02);
});}
export function planterGeometry(season='summer'){return make(b=>{
  b.post(0x978976,0,0,0,.57,.39,.598,10);
  b.post(0xc5b8a3,0,0,.57,.67,.63,.63,10);
  b.post(0x4d382b,0,0,.67,.68,.551,.551,10);
  for(let i=0;i<12;i++){
    const [x,y,z]=polar(0,.75+.04*(i%3),0,i*2.4,.16+i*.028);
    b.ball(season==='winter'?snow:0x598043,x,y,z,.195,.163,.19,5,3);
    if(season!=='winter')b.ball([0xc43758,0xffbb28,0xee816c][i%3],x,y+.142,z,.098,.09,.11,5,3);
  }
});}
export function hydrantGeometry(){return make(b=>{
  b.post(red,0,0,0,.83,.162,.15);
  for(const y of [.1,.69,.81])b.post(0xb42925,0,0,y,y+.061,.201,.201,10);
  b.ball(red,0,.87,0,.176,.136,.176);
  b.post(metal,0,0,.99,1.05,.045,.045,5);
  for(const [x,z] of [[0,-1],[-1,0],[1,0]]){
    b.rod(red,[0,.52,0],[x*.241,.52,z*.241],.114,.109,8);
    b.rod(brass,[x*.241,.52,z*.241],[x*.285,.52,z*.285],.113,.111,8);
    b.rod(iron,[x*.285,.52,z*.285],[x*.32,.52,z*.32],.05,.05,5);
  }
});}
export function newspaperBoxGeometry(){return make(b=>{
  b.box(iron,0,.05,0,.56,.1,.47);b.box(0x365684,0,.57,0,.46,1.06,.39);
  b.box(0x41649a,0,.847,0,.536,.621,.472);
  b.box(black,0,.843,-.246,.441,.437,.036);
  b.box(white,0,.821,-.272,.371,.342,.03);
  for(let i=0;i<4;i++)b.box(0x555956,0,.92-i*.066,-.29,.31,i?.016:.042,.008);
  b.box(metal,0,1.08,-.28,.28,.05,.082);
});}
export function powerPoleGeometry(){return make(b=>{
  b.post(0x836647,0,0,0,10.7,.19,.121,9);
  b.box(wood,0,9.94,-.16,3.6,.191,.171);
  for(const x of [-1.56,-.51,.51,1.56]){
    b.post(iron,x,-.16,10,10.32,.041);
    b.post(0x779c91,x,-.16,10.18,10.4,.108,.091);
    b.rod(metal,[0,9.02,0],[x,9.93,-.16],.031);
  }
  b.post(0x949b94,.46,0,7.52,8.66,.334,.334,10);
  b.post(metal,.46,0,8.66,8.73,.376,.376,10);
  for(const x of [.32,.63])b.post(iron,x,0,8.73,8.92,.052);
  for(const y of [7.58,8.57])b.box(iron,.28,y,0,.551,.09,.181);
  b.rod(black,[.63,8.91,0],[.51,10.34,-.16],.018);
});}
export function mailboxGeometry(){return make(b=>{
  b.box(iron,0,.101,0,.66,.202,.51);
  b.box(red,0,.73,0,.74,1.17,.57);
  b.rod(red,[-.37,1.31,0],[.37,1.31,0],.285,.285,12);
  b.box(black,0,1.205,-.296,.584,.09,.042);
  b.box(0xf03732,0,1.291,-.333,.64,.081,.129);
  b.box(0x24457b,0,.805,-.292,.64,.29,.026);
  for(let i=0;i<3;i++)b.box(white,0,.744+.06*i,-.311,.45-i*.06,.026,.014);
});}
export function picnicTableGeometry(){return make(b=>{
  for(const x of [-.68,.68]){
    for(const s of [-1,1])b.rod(iron,[x,.029,.67*s],[x,.77,-.21*s],.058,.058,4);
    b.box(iron,x,.41,0,.09,.08,1.62);
  }
  for(let i=-2;i<=2;i++)b.box(wood,0,.786,.166*i,1.94,.089,.153);
  for(const s of [-1,1])for(const z of [.63,.795])b.box(wood,0,.485,z*s,1.94,.076,.15);
});}
export function bollardGeometry(){return make(b=>{
  plinth(b,black,.9,.1);b.post(black,0,0,.7,.78,.092,.088);b.ball(black,0,.9,0,.088,.08,.088);
});}
export function dumpsterGeometry(){return make(b=>{
  for(const x of [-.77,.77])for(const z of [-.44,.44])b.ball(black,x,.109,z,.11,.109,.08);
  b.box(0x386552,0,.8,0,1.94,1.253,1.19);
  for(const x of [-1,1]){
    b.box(0x254f41,x,.982,0,.136,.22,1.28);
    b.box(black,x*.5,1.467,0,.969,.13,1.29);
  }
  for(let i=-3;i<=3;i++)b.box(iron,i*.278,1.54,0,.045,.05,1.25);
  b.box(0xe8d8ad,0,.876,-.605,.58,.34,.025);
});}
export function fenceGeometry(length=2.5){return make(b=>{
  for(const x of [-length/2,length/2])b.post(iron,x,0,0,1.33,.057);
  for(const h of [.18,1.12])b.box(iron,0,h,0,length,.059,.056);
  const n=Math.ceil(length/.17);
  for(let j=1;j<n;j++)b.box(iron,length*(j/n-.5),.67,0,.028,1.16,.033);
});}
export const fenceSectionGeometry=fenceGeometry;
export function snowPileGeometry(){return make(b=>{
  const rng=random(341);
  for(let i=-3;i<=3;i++){
    const h=.24+rng()*.46;
    b.ball(shade(snow,.92+rng()*.08),i*.39,.013,rng()*.45-.225,.8,h,.75,7,4,()=>.82+rng()*.36);
  }
  const pos=b.bins[0].pos;
  for(let j=1;j<pos.length;j+=3)pos[j]=Math.max(0,pos[j]);
});}
export function blockHeaterPostGeometry(){return make(b=>{
  b.post(brass,0,0,0,1.03,.057);
  b.box(metal,0,1.013,0,.231,.237,.162);
  b.box(iron,0,1.145,0,.265,.052,.211);
  for(const x of [-.053,.053])b.box(black,x,1.01,-.091,.071,.12,.035);
});}
export function patioTableGeometry(){return make(b=>{
  b.post(iron,0,0,0,.065,.34);
  b.post(iron,0,0,0,2.66,.044);
  b.post(wood,0,0,.742,.812,.64,.64,12);
  for(let j=0;j<12;j++){
    const c=j%2?0xa3342e:0xf4deac,p=polar(0,2.15,0,j*TAU/12,1.421),q=polar(0,2.15,0,(j+1)*TAU/12,1.421);
    b.face(c,[0,2.65,0],q,p);b.face(c,[0,2.63,0],p,q);
    b.face(c,p,q,[q[0],2.03,q[2]],[p[0],2.03,p[2]]);
  }
  for(const s of [-1,1]){
    b.box(iron,s*.904,.461,0,.441,.052,.47);
    b.box(iron,s*1.104,.72,0,.044,.52,.47);
    for(const x of [.734,1.08])for(const z of [-.19,.19])b.box(iron,s*x,.222,z,.041,.444,.041);
  }
});}
export const patioGeometry=patioTableGeometry;
export const patioTableUmbrellaGeometry=patioTableGeometry;

// Downtown details: pole banners, bollards, the 21st Street clock, long raised planters.
export function bannerGeometry(v=0){return make(b=>{const C=[[0x1f6f8b,0xf2b632,0xf4efe2],[0xb8402f,0xf4efe2,0x23415f],[0x3f7a4a,0xf4efe2,0xe0a02c],[0x5c3f7d,0xf2b632,0xf4efe2]][v%4];
  for(const s of[-1,1]){const x=s*.5;b.rod(iron,[s*.08,4.02,0],[s*.86,4.02,0],.018);b.rod(iron,[s*.08,2.72,0],[s*.86,2.72,0],.018);b.box(C[0],x,3.37,0,.62,1.26,.02);b.box(C[1],x,3.02,0,.62,.2,.026);b.box(C[2],x,3.2,0,.62,.07,.027);b.ball(C[1],x+.04*s,3.66,0,.15,.15,.02,10,6);b.box(C[2],x,2.84,0,.5,.05,.028)}});}
export function streetClockGeometry(){return make(b=>{const g=0x1d3a30,face=0xf6f1df,gold=0xc9a24a;b.post(g,0,0,0,.5,.36,.32,8);b.post(g,0,0,.5,.62,.4,.36,8);b.post(g,0,0,.62,3.1,.14,.11);b.post(gold,0,0,1.5,1.56,.16,.16);b.post(g,0,0,3.1,3.3,.2,.34,8);b.box(g,0,3.85,0,1.06,1.1,.62);b.box(gold,0,4.43,0,1.16,.08,.72);b.post(g,0,0,4.46,4.78,.44,.1,4);b.ball(gold,0,4.86,0,.08,.1,.08,8,5);
  for(const s of[-1,1]){const z=s*.33;for(let i=0;i<24;i++){const a=i*TAU/24,c=(i+1)*TAU/24;b.tri?.(face,[0,3.85,z],[Math.cos(a)*.42,3.85+Math.sin(a)*.42,z],[Math.cos(c)*.42,3.85+Math.sin(c)*.42,z])}b.ball(face,0,3.85,z*.94,.43,.43,.035,20,6);for(let i=0;i<12;i++){const a=i*TAU/12;b.box(black,Math.cos(a)*.35,3.85+Math.sin(a)*.35,z+s*.03,i%3?.025:.05,i%3?.05:.05,.012)}b.rod(black,[0,3.85,z+s*.04],[.12,4.03,z+s*.04],.016);b.rod(black,[0,3.85,z+s*.045],[-.2,4.02,z+s*.045],.011)}});}
export function longPlanterGeometry(season='summer'){return make(b=>{const c=0xb9b1a1;b.box(c,0,.36,0,3.4,.72,1.15);b.box(0xcac3b4,0,.75,0,3.56,.09,1.3);b.box(0x4d382b,0,.8,0,3.2,.02,.95);if(season==='winter'){b.ball(snow,-.5,.79,0,1.15,.17,.46,14,6);b.ball(snow,.62,.79,.03,.98,.13,.44,14,6);return}for(let i=0;i<18;i++){const x=-1.45+i*.17,z=((i*7)%5-2)*.16,h=.16+((i*13)%7)*.028;b.ball(season==='winter'?snow:[0x5b7f3e,0x6f8f48,0x4d6e39][i%3],x,.84+h*.6,z,.2,h,.2,6,4);if(season!=='winter'&&i%2)b.ball([0xd64f6d,0xf4c23c,0xf3efe6,0xa44fb0][i%4],x,.9+h*1.3,z+.05,.07,.06,.07,5,3)}});}

export function lanternLampGeometry(){return make(b=>{ // tall black post with a lantern head: the newer neighbourhoods
  b.post(black,0,0,0,.9,.13,.11);b.post(black,0,0,.9,6.3,.075,.055);b.post(black,0,0,6.3,6.42,.12,.2);b.post(0xffebc4,0,0,6.42,6.92,.15,.22,8);b.post(black,0,0,6.92,7.18,.31,.04,8);b.ball(black,0,7.24,0,.04,.07,.04,6,4);for(let i=0;i<4;i++){const a=i*TAU/4+.78;b.rod(black,[Math.cos(a)*.16,6.42,Math.sin(a)*.16],[Math.cos(a)*.24,6.94,Math.sin(a)*.24],.014)}
});}
export function brickFenceGeometry(){return make(b=>{ // perimeter wall along the arterials: brick piers, panel between
  const br=[0x8a5644,0x7f4e3e,0x96604c];for(const x of[-3,0]){b.box(br[0],x,.95,0,.5,1.9,.5);b.box(0xb7ab98,x,1.95,0,.62,.12,.62)}
  for(const x of[-1.5,1.5]){for(let i=0;i<9;i++)b.box(br[i%3],x,.1+i*.18,0,2.56,.168,.2);b.box(0xb7ab98,x,1.72,0,2.6,.09,.3)}
});}
export function gatepostGeometry(){return make(b=>{const c=0xb9ae98,e=0xa3987f;for(const s of[-1,1]){b.box(e,s*1.15,.4,0,1.0,.8,1.3);b.box(c,s*1.15,2.1,0,.82,2.7,1.1);b.box(e,s*1.15,3.5,0,1.0,.24,1.3)}b.box(c,0,4.0,0,3.4,.8,1.15);b.box(e,0,4.5,0,3.7,.24,1.45);b.box(c,0,4.72,0,2.6,.24,1.1);for(let i=0;i<5;i++)b.box(e,-.68+i*.34,3.5+.1*(2-Math.abs(i-2)),0,.3,.3,1.0)});}
