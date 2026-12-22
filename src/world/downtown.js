import {hash} from '../core/data.js';
import {MT,WL,SC} from './facade.js';
import * as THREE from 'three';
// What each building is made of. The table is hand-noted, building by building, from walking the streets; the rest is drawn from the mix each district really has.
const C=h=>{const c=new THREE.Color(h);return[c.r,c.g,c.b]};
const {brick,ashlar,stucco,concrete,metal,ribbed,siding,corduroy,tile,wood}=MT;const W=WL,S=SC;
const D=(col,mt,wl,sc,tr=0,o={})=>({col:C(col),mt,wl,sc,tr,...o});
export const TABLE={
  // 2nd Avenue South, west side, 21st to 20th
  w467673359:D('#8f6a4e',brick,W.pairs,S.classic,0,{co:1}),w467673360:D('#c9b795',ashlar,W.triples,S.modern,0,{co:1}),w467673361:D('#4b4744',metal,W.wide,S.modern,1),
  w467673362:D('#cdb98f',ashlar,W.bank,S.none,0,{co:2,pl:1,st:3,fh:3.9}),w467673363:D('#343a45',stucco,W.blank,S.classic,1),w467673364:D('#3a3a3b',metal,W.wide,S.modern,1),w467673365:D('#3f3f40',metal,W.wide,S.modern,1),w1449267337:D('#6d5a50',brick,W.wide,S.modern,1),
  // east side
  w292387115:D('#b59c74',concrete,W.grid,S.arcade,0,{st:4,fh:3.45}),w469326859:D('#b59c74',concrete,W.blank,S.arcade,0),w469326862:D('#b4743f',brick,W.pairs,S.classic,0,{co:1}),w469326864:D('#7fa9bd',stucco,W.punched,S.small,3),w469326866:D('#7fa9bd',stucco,W.punched,S.small,3),w469326865:D('#27344b',metal,W.wide,S.modern,1),w292387117:D('#c2a273',stucco,W.wide,S.modern,3,{co:1}),
  // 21st Street at 3rd Avenue
  w292386352:D('#c4a878',brick,W.triples,S.arcade,0,{co:2,fh:4}),w467674290:D('#c2a374',brick,W.wide,S.classic,1,{co:1}),w467661659:D('#5d4a40',brick,W.pairs,S.classic,0,{co:2}),w427624847:D('#8d735a',brick,W.wide,S.arcade,0,{co:1}),
  w481918636:D('#a58a63',brick,W.pairs,S.classic,0,{co:1}),w481918635:D('#c8bca4',ashlar,W.triples,S.classic,0,{co:1}),w481918634:D('#7a4a37',brick,W.pairs,S.classic,0,{co:2}),w292387116:D('#b7a78b',stucco,W.ribbon,S.modern,1),w469326861:D('#7c4b3a',brick,W.pairs,S.classic,0,{co:1}),w469326860:D('#b59a70',brick,W.triples,S.classic,0,{co:1}),
  w1394437217:D('#a6794c',brick,W.pairs,S.classic,0,{co:2}),w467673355:D('#7e4636',brick,W.pairs,S.classic,0,{co:2}),w467673357:D('#c3b08c',stucco,W.punched,S.classic,0,{co:1}),w467673358:D('#6f4c3c',brick,W.pairs,S.classic,0,{co:1}),
  // 2nd Avenue, 22nd to 21st
  w467673350:D('#c8c3b7',concrete,W.strips,S.arcade,1,{st:4}),w467671546:D('#d8d3c6',concrete,W.strips,S.none,1,{st:4,fh:3.6}),w467673352:D('#8a3d34',brick,W.ribbon,S.modern,3),w467673353:D('#9b7a56',brick,W.pairs,S.classic,0,{co:1}),w467673354:D('#b9a988',stucco,W.triples,S.modern,1),
  w469856837:D('#d7d3c8',concrete,W.ribbon,S.modern,1),w469856845:D('#d9d6cd',stucco,W.ribbon,S.modern,3),w481918629:D('#99714e',brick,W.pairs,S.classic,0,{co:1}),w481918630:D('#874c39',brick,W.pairs,S.classic,0,{co:1}),w481918631:D('#c2b393',stucco,W.triples,S.classic,0,{co:1}),w481918632:D('#6d4a3a',brick,W.pairs,S.classic,0,{co:2}),
  // 2nd Avenue North
  w467673858:D('#2f5e92',tile,W.ribbon,S.modern,3),w467673859:D('#c6bda9',concrete,W.ribbon,S.modern,1),w467787400:D('#b7a78a',stucco,W.triples,S.modern,1),w467787399:D('#7a4d3b',brick,W.pairs,S.classic,0,{co:1}),w467787398:D('#a8835a',brick,W.punched,S.classic,0,{co:1}),w467787397:D('#5b5450',metal,W.wide,S.modern,1),w467787396:D('#8b5a44',brick,W.pairs,S.classic,0,{co:1}),w467784764:D('#8a4a38',brick,W.pairs,S.classic,0,{co:2}),
  w469846312:D('#8f3f33',brick,W.pairs,S.classic,0,{co:1}),w469846313:D('#b09a77',brick,W.punched,S.classic,0),w469846314:D('#7c4738',brick,W.triples,S.classic,0,{co:2}),w469846315:D('#6e4c3a',brick,W.pairs,S.classic,0,{co:1}),w469846316:D('#cbbd9f',ashlar,W.wide,S.modern,1),w469846317:D('#80503c',brick,W.pairs,S.classic,0,{co:1}),w469847139:D('#a78d69',brick,W.punched,S.classic,0),w469847140:D('#9a5a42',brick,W.triples,S.classic,0,{co:2}),
  w469319573:D('#4d4c4d',brick,W.wide,S.modern,1,{st:4,fh:3.7}),w469319572:D('#575557',brick,W.wide,S.modern,1,{st:4,fh:3.7}),
  // River Landing corner and Broadway
  w292386363:D('#969b9e',metal,W.ribbon,S.modern,1,{st:4,fh:3.55,bay:[-272,655,8.5]}),w1375952164:D('#cdbd9c',stucco,W.pairs,S.arcade,3,{st:2,fh:3.2,man:1}),
  // around
  w261161951:D('#7d7f7f',ribbed,W.blank,S.modern,3),w292387114:D('#b8a583',concrete,W.grid,S.none),w481920862:D('#b49a72',brick,W.ribbon,S.modern,1),w469844402:D('#c9bb9b',concrete,W.strips,S.arcade,0),w427642214:D('#b89f78',concrete,W.ribbon,S.arcade,0,{st:4}),w292386353:D('#a7a39a',concrete,W.ribbon,S.arcade,1,{st:4}),
  w469862066:D('#9c6f4b',brick,W.triples,S.classic,0,{co:2}),w467661661:D('#83503d',brick,W.pairs,S.classic,0,{co:2}),w1396028770:D('#a67f55',brick,W.pairs,S.classic,0,{co:2}),w467662737:D('#7b4636',brick,W.pairs,S.classic,0,{co:2}),w467661964:D('#c7bfae',concrete,W.ribbon,S.modern,1),w467661965:D('#6f4636',brick,W.pairs,S.classic,0,{co:1}),
  w427481995:D('#b9b2a2',concrete,W.strips,S.none,1,{st:4}),w1393744539:D('#9a8f84',concrete,W.ribbon,S.arcade,1,{st:4}),w467673351:D('#d2c6ab',ashlar,W.strips,S.none,0,{co:1}),w467784761:D('#a99b86',concrete,W.ribbon,S.modern,1),w427482005:D('#c5b08c',stucco,W.pairs,S.modern,0),w467787402:D('#8d8a85',concrete,W.ribbon,S.arcade,1),w467787401:D('#b9ab92',concrete,W.ribbon,S.modern,1),
  w427481983:D('#aab4b9',metal,W.curtain,S.modern,1,{st:4}),w467812333:D('#b7a07a',concrete,W.ribbon,S.none,1,{st:4}),r19329200:D('#8f785c',concrete,W.strips,S.modern,3,{st:4,fh:3.5,pl:1}),w292386356:D('#8c6d52',brick,W.ribbon,S.modern,1,{st:4}),w482973397:D('#6b4333',brick,W.pairs,S.none,0,{co:1}),w1489304203:D('#8d5b45',brick,W.pairs,S.none,0),w266899092:D('#a68b66',brick,W.punched,S.classic,0),
};
// east-side public buildings, by name
export const NAMED={'Sasktel Sports Centre':D('#b4b8b8',metal,W.ribbon,S.none,1),'Alice Turner Public Library':D('#b58a62',brick,W.triples,S.none,0),'Forest Park Civic Centre':D('#a9a49a',concrete,W.ribbon,S.none,1),'Cathedral of the Holy Family':D('#cdbf9f',ashlar,W.triples,S.none,0),'Willowgrove School':D('#b98a5e',brick,W.triples,S.none,1),'Holy Family Catholic School':D('#8b5642',brick,W.triples,S.none,1),'Dr. John G. Egnatoff School':D('#a5795a',brick,W.triples,S.none,0),'Safeway':D('#c9b892',stucco,W.blank,S.modern,1),'Co-op':D('#c7b48d',stucco,W.blank,S.modern,1),'RBC Royal Bank':D('#c3b698',ashlar,W.ribbon,S.modern,1),'Landmark Cinema':D('#4d4f52',metal,W.blank,S.modern,1),'Save-On-Foods':D('#b9b2a3',stucco,W.blank,S.modern,1)};
const mixOf=(l,h)=>{let s=0;for(const q of l)s+=q[0];h*=s;for(const q of l)if((h-=q[0])<=0)return q[1];return l[0][1]};
const BUFF=['#b79b6f','#c2a77b','#a98a60','#bba884'],RED=['#7a4737','#87503d','#6a4336','#93604a'],STU=['#c9bfa9','#d3ccbc','#b8ab92','#a9a294','#8f8a80','#d9d5ca'],DARK=['#3b3a39','#4a4744','#2f3540','#55504b'],CON=['#b5ab98','#a29a8b','#c6bfb0','#8e8a83'];
const pick=(l,h)=>C(l[Math.min(l.length-1,h*l.length|0)]);
// styles by district: [weight, material, colours, windows, shopfronts, trims, cornice]
const CORE_MIX=[[24,[brick,BUFF,[1,2,0],[1,1,4],[0,0,1],1]],[22,[brick,RED,[1,0,2],[1,1],[0,0,3],2]],[16,[stucco,STU,[2,6,0],[1,2],[0,1,3],0]],[12,[metal,DARK,[6,6,3],[2],[1],0]],[12,[concrete,CON,[3,2],[2,4],[1,0],0]],[8,[ashlar,['#cbbf9f','#c3b490','#d2c9b2'],[1,2],[1,4],[0],1]],[6,[tile,['#5a7f8d','#8c4a3d','#d9d4c6'],[6,3],[2],[1,3],0]]];
const MALL_MIX=[[34,[stucco,['#cbbda1','#d8cdb6','#b7a588','#a89a86','#c9b48e'],[6,8],[2,2,4],[1,0],0]],[22,[brick,BUFF,[8,6],[2,1],[1,0],0]],[16,[metal,['#6d6f70','#8f8f8c','#44474a'],[8,6],[2],[1],0]],[16,[concrete,CON,[8,3],[2],[1,0],0]],[12,[brick,RED,[8,1],[1,2],[0,1],0]]];
const ERA={0:[[30,siding],[26,stucco],[12,brick],[32,siding]],1:[[34,siding],[44,stucco],[22,brick]],2:[[78,siding],[16,stucco],[6,brick]],3:[[82,siding],[12,stucco],[6,siding]],4:[[1,siding]]};
export function lookOf(b,core,ar){
  const t=TABLE[b.id]||NAMED[b.name];if(t)return t;const h=hash(b.i*131+17),g=hash(b.i*37+11),q=hash(b.i*71+3),r=hash(b.i*97+29);const at=(l,v)=>l[Math.min(l.length-1,v*l.length|0)];
  if(b.k===0){const mt=mixOf(ERA[b.er||0],h);const o={mt,tr:b.er===3&&g>.5?1:3};if(mt===stucco)o.col=pick(['#cfc6b1','#d9d2c1','#bfb59d','#c9c3b6','#b5a98f','#dcd8cd'],q);if(mt===brick)o.col=pick([...BUFF,...RED],q);return o}
  if(b.k===2)return{mt:b.h>18?(h<.5?concrete:brick):h<.62?brick:h<.85?stucco:siding,col:b.h>18&&h<.5?pick(CON,q):h<.62?pick(q<.55?BUFF:RED,g):pick(STU,g),tr:at([0,3,1],r)};
  if(b.k===3){const m=mixOf(core?CORE_MIX:b.x>1845||b.er||ar>700?MALL_MIX:CORE_MIX,h);return{mt:m[0],col:pick(m[1],g),wl:at(m[2],q),sc:at(m[3],r),tr:at(m[4],hash(b.i*7+1)),co:m[5]}}
  if(b.k===4){const cw=h<.34;return cw?{mt:metal,col:pick(['#8a979c','#75868f','#9aa3a4'],g),wl:W.curtain,sc:S.modern,tr:1}:{mt:h<.8?concrete:brick,col:h<.8?pick(CON,g):pick(BUFF,g),wl:at([W.ribbon,W.strips,W.grid],q),sc:S.arcade,tr:at([0,1,1],r)}}
  if(b.k===5)return{mt:h<.7?brick:ashlar,col:h<.7?pick([...BUFF,...RED],g):C('#bfb498')};
  if(b.k===6)return{mt:h<.55?brick:h<.85?concrete:ashlar,col:h<.55?pick(g<.6?BUFF:RED,q):pick(CON,q),wl:g<.5?W.ribbon:W.triples,tr:at([0,1,3],r)};
  return{mt:siding,tr:3}}
