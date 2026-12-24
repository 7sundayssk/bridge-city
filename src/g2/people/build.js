// The child (look.kid), sculpted, and the parts both kinds of people share; grown-ups are put together in dress.js.
// Puts one person together from the baked parts: fits build and height, paints colours into the vertices, places prints. geometry(look,lod) -> {geo,eye,shoulder,leg}, shared between people who look the same.
import * as THREE from 'three/webgpu';
import {part} from './parts.js';
import {B,NB,JOINTS,HELP,DX,DY,LX,LY} from './rig.js';
import {FACES,TILES,COLS,TW,TH,FY,CH,CW,TOPR,LEGR,DET,cell,free} from './sheet.js';
import {KIND} from './mat.js';
import {dress} from './dress.js';
const {min,max,abs,exp,hypot,sin,cos,PI,round,sqrt,atan2,pow}=Math,cl=x=>x<0?0:x>1?1:x,ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)},gs=(x,m,s)=>exp(-(((x-m)/s)**2));
const names=JOINTS.map(j=>j[0]).concat(HELP),MIR=names.map((n,i)=>/[LR]$/.test(n)&&n!=='hips'?B[n.slice(0,-1)+(n.endsWith('L')?'R':'L')]??i:i);
export const KID_HEAD=1.86,KID_TALL=1.596+.262*KID_HEAD;const BIG=1.10;  // grown-up heads are a little large, like the cartoons
const EYE={m:[.0680,.0165,.05],f:[.0662,.0181,.10],k:[.0640,.0200,.04]};
const HEM={crew:.905,hoodie:.900,tee:.868,jersey:.828,plaid:.862,jacket:.905,parka:.770};
export const C=c=>new THREE.Color(c),mul=(c,k,g=k,b=k)=>new THREE.Color(min(1,c.r*k),min(1,c.g*g),min(1,c.b*b)),mixc=(a,b,t)=>a.clone().lerp(b,t),lum=c=>c.r*.2126+c.g*.7152+c.b*.0722;
export const WHITE=C('#efe9dc'),INK=C('#17171b');
export const leanOf=l=>{const mass=l.build-.45,f=l.body==='f'&&!l.kid;return{mass,f,shoulder:.189*(1+mass*.26-(f?.085:0)-(l.kid?.05:0))+(l.top==='parka'?.014:0),leg:.094*(1+mass*.27+(f?.05:0)-(l.kid?.04:0))}};
// ---- lettering
const fontFor=t=>/^(seven|sundays|seven sundays)$/i.test(t)?'700 {}px Optima, "Gill Sans", Candara, Georgia, serif':'900 {}px "Arial Black", Impact, Arial, sans-serif';
export function letters(g,t,x,y,w,h,ink){g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';const f=fontFor(t);let s=h;g.font=f.replace('{}',s);const m=g.measureText(t).width;if(m>w)s*=w/m;g.font=f.replace('{}',s);g.fillText(t,x,y+s*.04);
 g.globalCompositeOperation='destination-out';g.fillStyle='rgba(0,0,0,.16)';for(let i=0;i<260;i++)g.fillRect(x-w/2+(i*97.13%1)*w+((i*61.7)%w),y-h/2+((i*37.7)%h),1.6,1);g.globalCompositeOperation='source-over';return s}
export function chest(g,w,h,l,ink){const t=l.topText,words=t.trim().split(/\s+/);if(l.topBadge){const pocket=l.top==='tee';g.save();g.translate(w*.745,h*.36);if(pocket){g.strokeStyle='rgba(20,16,14,.42)';g.lineWidth=2.4;g.beginPath();g.moveTo(-52,-62);g.lineTo(52,-62);g.lineTo(52,40);g.lineTo(0,64);g.lineTo(-52,40);g.closePath();g.fillStyle='rgba(0,0,0,.05)';g.fill();g.stroke();g.setLineDash([5,4]);g.lineWidth=1.6;g.strokeStyle='rgba(255,250,240,.6)';g.beginPath();g.moveTo(-46,-50);g.lineTo(46,-50);g.moveTo(-47,-56);g.lineTo(-47,37);g.lineTo(0,58);g.lineTo(47,37);g.lineTo(47,-56);g.stroke();g.setLineDash([])}
   g.fillStyle=l.topBadgeColor||'#232a52';g.textAlign='center';g.textBaseline='middle';g.font='900 74px "Arial Black", Arial, sans-serif';g.fillText(l.topBadge,0,2);g.restore()}
 if(!t)return;const two=words.length>1&&t.length>7,box=l.topBadge?.80:.96;if(two){const k=Math.ceil(words.length/2),a=words.slice(0,k).join(' '),b=words.slice(k).join(' ');letters(g,a,w/2,h*.31,w*box,h*.44,ink);letters(g,b,w/2,h*.71,w*box,h*.44,ink)}else letters(g,t,w/2,h*.52,w*box,h*.62,ink)}
export const printer=cells=>(key,draw,box,zone,tall)=>{if(typeof document==='undefined')return null;const c=cell(key,draw,tall);if(c===255)return null;cells.push(c);return{c,x:box[0],y:box[1],w:box[2],h:box[3],zone}};
// ---- pieces for a look
function plan(l,lod){const P=[],cells=[],F=l.kid?'k':l.body==='f'?'f':'m',skin=C(l.skin),hair=C(l.hairColor),beard=C(l.beardColor||l.hairColor),top=C(l.topColor),bot=C(l.bottomColor),shoe=C(l.shoeColor),hatC=C(l.hatColor||'#263b32'),hat=l.hat&&l.hat!=='none'?l.hat:'',rags=!!l.rags,cloth=rags?KIND.rag:KIND.cloth,flesh=rags?KIND.ragskin:KIND.skin;
 const print=printer(cells);
 const lipc=F==='f'?mul(mixc(skin,C('#a83a44'),.45),.80,.62,.64):mul(skin,.78,.46,.46),add=(name,o)=>{for(const p of part(name,lod))P.push({p,...o,...(o.sub?.[p.sub]||{})})};
 // head
 const lined=['buzz','fade','short'].includes(l.hairStyle)?.80:l.kid?0:l.hairStyle==='bald'?(l.kid||F==='f'?0:.10):.30,photo=l.faceImage?.width?print('face'+(l.faceImage.__id||=(Math.random()*1e9|0)),(g,w,h)=>photoCell(g,w,h,l),[0,1.68,.232,.266],-1,true):null;
 add('head_'+F,{a:skin,b:lipc,c:mixc(l.beard==='none'?hair:beard,INK,.35),kind:flesh,rough:.50,sheen:0,lay:DET.skin,w:'head',face:F,stub:photo?0:l.beard==='stubble'?1:l.beard==='short'||l.beard==='full'?.85:0,scalp:photo?0:lined,freck:l.kid&&l.freckles!==0?.85:0,photo,hue:hair});
 P.push({eyes:F,a:C(l.eyes),b:skin,c:mul(hair,.35),w:'head',lash:F==='f'?1:.55});
 if(!photo)add('brow_'+F,{a:mul(mixc(hair,INK,F==='k'?.05:.25),.85),kind:KIND.hair,rough:.6,w:'head',lay:7,pole:2});
 const under=hat==='cap'||hat==='trucker'||hat==='backcap'?1:hat==='toque'?2:0;
 if(l.hairStyle!=='bald')add('hair_'+l.hairStyle,{a:hair,kind:KIND.hair,rough:.6,w:'head',lay:7,under,kidhair:l.kid,back:hat==='backcap',pony:l.hairStyle==='ponytail',pole:l.hairStyle==='bun'||l.hairStyle==='ponytail'?1:0,hood:l.hairStyle==='long'||l.hairStyle==='ponytail'?({hoodie:.050,parka:.085,jacket:.022,crew:.006}[l.top]||0):0});
 if(!l.kid&&F==='m'&&['short','full','moustache'].includes(l.beard)&&!photo)add('beard_'+l.beard,{a:beard,kind:KIND.hair,rough:.6,w:'head',lay:7});
 // hats
 if(hat){const tq=hat==='toque',tr=hat==='trucker',txt=l.hatText??(/seven/i.test(l.topText||'')||l.topBadge==='7'?'7':''),ink=lum(hatC)>.35?'#20242c':'#f3ecdc';
  const pr=txt&&!tq?print('hat'+hat+txt+ink,(g,w,h)=>{if(tr){g.fillStyle='#e9e1cf';g.beginPath();g.roundRect(w*.14,h*.06,w*.72,h*.88,26);g.fill();g.strokeStyle='#8d7f63';g.lineWidth=7;g.setLineDash([13,7]);g.stroke();g.setLineDash([]);letters(g,txt,w/2,h/2,w*.60,h*.66,'#20242c')}else{letters(g,txt,w/2,h/2,w*.8,h*.86,ink)}},[0,1.7975,.084,.042],1):null;
  const pat=tq?{a:hatC,c:mul(hatC,.86),lay:DET.wool,sheen:.5,rough:.92}:{a:hatC,b:mul(hatC,1.5),c:tr?mixc(WHITE,hatC,.15):hatC,lay:tr?DET.denim:DET.denim,sheen:.12,rough:.82};
  add('hat_'+(hat==='backcap'?'cap':hat),{...pat,kind:KIND.cloth,w:'head',hat:1,spin:hat==='backcap',print:pr,mesh:tr,sub:{brim:{a:tr?mul(hatC,.9):hatC,print:null},pom:{kind:KIND.fur,a:mixc(hatC,WHITE,.55)}}})}
 if(l.glasses&&l.glasses!=='none')add('glasses',{a:l.glasses==='shades'?C('#0d0d0f'):C('#1c1714'),kind:KIND.shoe,rough:.25,w:'head',lay:6,gl:1,sub:{lens:l.glasses==='shades'?{kind:KIND.lens,a:C('#0a0c10')}:{skip:1}}});
 // upper body
 const T=TILES.includes(l.top)?l.top:'hoodie',dark=lum(top)<.16,ink=l.topInk||(lum(top)>.30?(/seven/i.test(l.topText||'')?'#1b2a55':'#23262e'):'#f4eddd');let fp=null,bp=null;
 if(l.topText||l.topBadge){const bx=l.topBadge?[0,1.300,.36,.18]:[0,T==='hoodie'?1.290:1.315,T==='tee'?.27:.28,T==='tee'?.135:.14];if(T!=='parka'&&T!=='jacket')fp=print(['top',T,l.topText,l.topBadge,ink,l.topBadgeColor].join('|'),(g,w,h)=>chest(g,w,h,l,ink),bx,1);else fp=print(['tops',l.topText,ink].join('|'),(g,w,h)=>chest(g,w,h,{...l,topBadge:''},ink),[.115,1.335,.10,.05],1)}
 if(T==='jersey'){const n=l.topBadge||String(1+(abs(round(top.r*997+bot.g*631))%97));bp=print('num'+n+ink,(g,w,h)=>{g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';g.font='900 270px "Arial Black", Arial, sans-serif';g.strokeStyle=lum(top)>.3?'#e8e2d2':'#20232b';g.lineWidth=16;g.strokeText(n,w/2,h*.54,w*.94);g.fillText(n,w/2,h*.54,w*.94)},[0,1.255,.34,.17],2)}
 const mats={crew:{lay:DET.fleece,sheen:.42,rough:.90,b:mul(top,.8),c:mul(top,.90)},hoodie:{lay:DET.fleece,sheen:.42,rough:.90,b:dark?WHITE:mixc(top,WHITE,.6),c:mul(top,.90)},tee:{lay:DET.fleece,sheen:.18,rough:.86,b:rags?skin:mul(top,.75),c:mul(top,.93)},
  jersey:{lay:DET.nylon,sheen:.15,rough:.66,b:lum(top)>.35?C('#22315c'):WHITE,c:lum(top)>.35?C('#b3262b'):mixc(top,INK,.6)},plaid:{lay:DET.wool,sheen:.30,rough:.88,b:mul(mixc(top,INK,.72),1),c:mixc(WHITE,top,.25)},jacket:{lay:DET.nylon,sheen:.10,rough:.55,b:mul(top,1.3),c:mul(mixc(top,INK,.45),.9)},parka:{lay:DET.nylon,sheen:.08,rough:.50,b:mul(top,.7),c:mul(top,.6)}}[T];
 add('top_'+T,{a:top,...mats,kind:rags?cloth:T==='plaid'?KIND.plaid:T==='jersey'?KIND.jersey:cloth,w:'body',tile:TILES.indexOf(T),print:fp,print2:bp,jag:rags,sub:{hood:{print:null,print2:null},fur:{kind:KIND.fur,a:C('#8b7355'),print:null},collar:{print:null},stand:{print:null,a:mats.c},pocket:{print:null}}});
 if(T==='tee')add('skin_arm',{a:skin,b:lipc,c:hair,kind:flesh,rough:.52,lay:DET.skin,w:'body'});
 const mitt=T==='parka'&&!l.bare;for(const m of[false,true])add(mitt?'mitt':'hand',{a:mitt?mul(mixc(hatC,INK,.35),1):skin,b:lipc,c:mitt?mul(hatC,.5):hair,kind:mitt?KIND.cloth:flesh,rough:mitt?.8:.5,sheen:mitt?.3:0,lay:mitt?DET.leather:DET.skin,w:'body',mirror:m,hand:1});
 // lower body
 const L=['jeans','cargo','joggers','shorts'].includes(l.bottom)?l.bottom:'jeans',hem=HEM[T],bm={jeans:{lay:DET.denim,rough:.84,sheen:.10,b:C('#b9803f'),c:bot},cargo:{lay:DET.denim,rough:.86,sheen:.14,b:mul(bot,1.35),c:bot},joggers:{lay:DET.fleece,rough:.90,sheen:.38,b:lum(bot)<.2?WHITE:mul(bot,.5),c:mul(bot,.88)},shorts:{lay:DET.fleece,rough:.86,sheen:.2,b:rags?skin:lum(bot)<.35?WHITE:mul(bot,.5),c:mul(bot,.88)}}[L];
 add('leg_'+L,{a:bot,...bm,kind:cloth,w:'body',tile:TILES.indexOf(L),leg:1,hem,jag:rags});
 const boots=l.shoes==='boots',cut=boots?.655:l.kid?.70:.735;
 if(L==='shorts'){add('skin_leg',{a:skin,b:lipc,c:hair,kind:flesh,rough:.52,lay:DET.skin,w:'body',below:cut+.03});add('skin_leg',{a:C(l.socks||'#ece7dc'),b:C(l.socks||'#ece7dc'),c:C(l.socks||'#ece7dc'),kind:KIND.cloth,rough:.92,sheen:.4,lay:DET.rib,w:'body',sock:cut})}
 const sc=boots?{a:shoe,b:mul(mixc(shoe,INK,.8),1),c:mixc(shoe,C('#d9b46a'),.6)}:{a:shoe,b:lum(shoe)>.5?C('#f1ece0'):C('#e9e4d8'),c:lum(shoe)>.4?C('#fbf8f0'):C('#f0ece2')};
 for(const m of[false,true])add(boots?'shoe_boots':'shoe_sneakers',{...sc,kind:KIND.shoe,rough:.62,lay:DET.leather,w:'body',mirror:m,shoe:1,shaft:boots&&L!=='shorts'});
 return{P:P.filter(q=>!q.skip),cells,F}}
export function photoCell(g,w,h,l){const s=document.createElement('canvas');s.width=s.height=512;const c=s.getContext('2d',{willReadFrequently:true});c.drawImage(l.faceImage,0,0,512,512);const I=c.getImageData(0,0,512,512),d=I.data;for(let y=0;y<512;y++)for(let x=0;x<512;x++){const u=(x-256)/(y>315?183-(y-315)*.24:183),v=(y-259)/223,e=1-ss(.80,1.0,hypot(u,v)),o=(y*512+x)*4;d[o+3]*=e}c.putImageData(I,0,0);g.drawImage(s,0,0)}
// ---- assembly
const cache=new Map();let tick=0;
const keyOf=(l,lod)=>[lod,l.kid?1:0,l.rags?1:0,l.body,l.build.toFixed(2),l.skin,l.hairStyle,l.hairColor,l.beard,l.beardColor,l.eyes,l.top,l.topColor,l.topText,l.topBadge,l.topInk,l.topBadgeColor,l.bottom,l.bottomColor,l.shoes,l.shoeColor,l.socks,l.hat,l.hatColor,l.hatText,l.glasses,l.face,l.freckles,l.bare,l.faceImage?.width?(l.faceImage.__id||=(Math.random()*1e9|0)):0].join('~');
// a player's own photo: hands and neck take the tone of the cheeks
const tones=new WeakMap();
function photoSkin(l){let t=tones.get(l.faceImage);if(t===undefined){const s=document.createElement('canvas');s.width=s.height=512;const c=s.getContext('2d',{willReadFrequently:true});c.drawImage(l.faceImage,0,0,512,512);const d=c.getImageData(0,0,512,512).data;let r=0,g=0,b=0,n=0;for(let y=265;y<300;y++)for(let x=148;x<365;x++){if(x>180&&x<332)continue;const i=(y*512+x)*4;if(d[i+3]&&d[i]>35){r+=d[i];g+=d[i+1];b+=d[i+2];n++}}t=n?Math.round(r/n)<<16|Math.round(g/n)<<8|Math.round(b/n):null;tones.set(l.faceImage,t)}if(t!=null)l.skin=t}
export function take(l,lod){if(l.faceImage?.width)photoSkin(l);const k=keyOf(l,lod);let e=cache.get(k);if(!e){e=l.kid?make(l,lod):dress(l,lod);e.key=k;e.n=0;cache.set(k,e)}e.n++;e.t=++tick;return e}
export function drop(e){if(!e)return;e.n--;if(cache.size<70)return;let o=null;for(const q of cache.values())if(q.n<=0&&(!o||q.t<o.t))o=q;if(o){cache.delete(o.key);o.cells.forEach(free);o.geo.dispose()}}
function make(l,lod){const{P,cells,F}=plan(l,lod),lean=leanOf(l),{mass,f,shoulder,leg}=lean,kid=!!l.kid,fat=max(0,mass),EY=EYE[F],FP=FACES[F];
 let nv=0,ni=0;for(const q of P){if(q.eyes){nv+=lod?120:760;ni+=lod?600:3800}else{nv+=q.p.nv;ni+=q.p.idx.length}}
 const pos=new Float32Array(nv*3),nor=new Int16Array(nv*4),tan=new Int8Array(nv*4),si=new Uint8Array(nv*4),sw=new Uint8Array(nv*4),fl=new Float32Array(nv*8),cb=new Uint8Array(nv*16),idx=new Uint16Array(ni);let v0=0,i0=0;
 const dS=shoulder-.202,dL=leg-.094,ka=1+mass*.34-(f?.07:0)+(kid?.05:0),kl=1+mass*.28+(f?.02:0)+(kid?.07:0),hk=f?.92:kid?1.14:1+mass*.08,fk=f?.93:kid?1.13:1;
 const s=l.face,R=k=>{if(s===undefined||s===null)return 0;const x=sin((s*977.1+k*37.7))*43758.5453;return(x-Math.floor(x))*2-1},fv=[R(1)*.045,R(2)*.085,R(3)*.0060,R(4)*.0045,R(5)*.20,R(6)*.0030],bust=f?(l.top==='parka'?.012:.026)*(1+mass*.8):0;
 const o=[0,0,0];
 // space warps, the same for everything worn on the head or body
 const head=(x,y,z)=>{const jaw=ss(1.660,1.600,y);x*=1+fv[0]+fv[1]*jaw+mass*(.05+.13*ss(1.70,1.62,y));if(y<1.60){const n=ss(1.60,1.55,y);z*=1+mass*.22*n;x*=1+mass*.12*n}z-=fat*.010*ss(1.62,1.585,y)*ss(0,-.04,z);y-=fv[2]*jaw*ss(1.52,1.58,y);
  if(z<-.07){const g=gs(y,1.660,.020)*ss(-.075,-.092,z);z-=fv[3]*g;x*=1+fv[4]*g}
  if(kid){const k=1+(KID_HEAD-1)*ss(1.525,1.600,y);x*=k;z*=k;y=1.596+(y-1.596)*k}else{const k=1+(BIG-1)*ss(1.500,1.60,y);x*=k;z*=k;y=1.636+(y-1.636)*k}o[0]=x;o[1]=y;o[2]=z};
 const body=(x,y,z,am,lm)=>{const sg=x<0?-1:1,ax=abs(x);let dx=0,dy=0,dz=0;if(am>0){const px=ax-.202,py=y-1.455,c=-px*DY+py*DX,k=ka-1;dx+=am*sg*(dS+k*c*-DY);dy+=am*k*c*DX;dz+=am*k*z}
  if(lm>0){const px=ax-.094,py=y-.972,c=-px*LY+py*LX,k=kl-1;dx+=lm*sg*(dL+k*c*-LY);dy+=lm*k*c*LX;dz+=lm*k*z}
  const tw=1-am-lm;if(tw>0){const be=gs(y,1.08,.15);let kx=1+mass*.27+fat*.20*be,kz=1+mass*.25;if(f)kx*=1-.085*ss(1.2,1.4,y)-.10*gs(y,1.17,.09)+.045*gs(y,.95,.10);if(kid){kx*=.95;kz*=1.06}if(y>1.44){const n=ss(1.44,1.50,y);kx+=(1+mass*.14-kx)*n;kz+=(1+mass*.18-kz)*n}
   let ddz=z*(kz-1);if(z<0){ddz+=z*fat*.62*be;if(bust)ddz-=bust*gs(ax,.074,.052)*gs(y,1.312,.056)*ss(0,-.05,z)}dx+=tw*x*(kx-1);dz+=tw*ddz}
  o[0]=x+dx;o[1]=y+dy;o[2]=z+dz};
 const put=(i,x,y,z,nx,ny,nz,tx,ty,tz,tw)=>{pos[i*3]=x;pos[i*3+1]=y;pos[i*3+2]=z;const l=32767/(hypot(nx,ny,nz)||1);nor[i*4]=nx*l;nor[i*4+1]=ny*l;nor[i*4+2]=nz*l;const m=127/(hypot(tx,ty,tz)||1);tan[i*4]=tx*m;tan[i*4+1]=ty*m;tan[i*4+2]=tz*m;tan[i*4+3]=tw*127};
 const col=(i,q,ao,fo,cl2=255)=>{const c=i*16,E=x=>sqrt(max(0,x))*255;const a=q.a,b=q.b||a,d=q.c||a;cb[c]=E(a.r);cb[c+1]=E(a.g);cb[c+2]=E(a.b);cb[c+3]=(q.rough??.8)*255;cb[c+4]=E(b.r);cb[c+5]=E(b.g);cb[c+6]=E(b.b);cb[c+7]=(q.sheen||0)*255;cb[c+8]=E(d.r);cb[c+9]=E(d.g);cb[c+10]=E(d.b);cb[c+11]=(q.lay||0)/16*255+.5;cb[c+12]=q.kind/16*255+.5;cb[c+13]=ao;cb[c+14]=fo;cb[c+15]=cl2};
 for(const q of P){if(q.eyes){eyes(q);continue}
  const p=q.p,mir=q.mirror,sx=mir?-1:1,rigid=!p.si,hd=q.w==='head',tile=q.tile!==undefined&&p.sub!=='hood'&&p.sub!=='fur'&&p.sub!=='collar'&&p.sub!=='stand'?q.tile:-1,TR=q.leg?LEGR:TOPR,hair=q.kind===KIND.hair,keep=q.below||q.sock||q.under||q.hem||q.shaft?new Uint8Array(p.nv):null,ph=q.photo;
  for(let j=0;j<p.nv;j++){const i=v0+j;let x=p.pos[j*3],y=p.pos[j*3+1],z=p.pos[j*3+2],nx=p.nor[j*3],ny=p.nor[j*3+1],nz=p.nor[j*3+2],tx=p.tan[j*4],ty=p.tan[j*4+1],tz=p.tan[j*4+2],tw=p.tan[j*4+3],p0=p.pp[j*2],p1=p.pp[j*2+1],u=p.uv[j*2],w=p.uv[j*2+1],ao=p.ao[j],fo=p.fold[j],zn=p.zone[j];const X0=-x,Y0=y;
   if(mir){x=-x;nx=-nx;tx=-tx;tw=-tw}
   if(hd){
    if(q.hood&&z>-.02){const t=ss(1.60,1.51,y)*ss(-.02,.05,z);z+=q.hood*t;y+=q.hood*.25*t}
    if(q.kidhair){x*=1.085;z=(z-.0135)*1.02+.0135}
    if(q.under){let zz=q.back?-z:z;const r=q.under===2?1.7260-ss(-.03,.08,z)*.040+.004:1.7480-(zz>0?.010*ss(0,.09,zz):0)+.004,t=q.pony&&z>.105&&y<1.79?0:ss(r-.022,r+.002,y);if(t>0){const Z=z-.0135,Y=y-1.7340,kx=.0755*(q.kidhair?1.085:1)+.0035,e=1/(hypot(x/kx,Y/.0845,Z/.1005)||1);const k=1+(min(1,e)-1)*t;x*=k;y=1.7340+Y*k;z=.0135+Z*k}keep[j]=y>r+.016&&t>0?1:0}
    if(q.hat){if(q.spin){x=-x;z=.024-z;nx=-nx;nz=-nz;tx=-tx;tz=-tz}if(kid){x*=1.10;z=(z-.012)*1.03+.012;y+=.001}if(q.kind!==KIND.fur){x*=1.012}}
    if(q.gl&&kid){y-=.0065;z+=.002;x*=1.04}
    head(x,y,z)}
   else{const am=p.am[j],lm=p.lm[j];
    if(q.hand){const cx=-(.202+DX*.564)*sx,cy=1.455+DY*.564;x=cx+(x-cx)*hk;y=cy+(y-cy)*hk;z*=hk;o[0]=x+(x<0?-1:1)*dS;o[1]=y;o[2]=z}
    else if(q.shoe){const cx=-.1632*sx;let X=x-cx,Z=z;if(q.shaft&&y>.115){const k=1-.17*ss(.115,.15,y);X*=k;Z=(Z-.012)*k+.012;keep[j]=y>.175?1:0}o[0]=cx+X*fk*(1+mass*.08)+(x<0?-1:1)*dL;o[1]=y*fk;o[2]=Z*fk}
    else{if(q.below)keep[j]=p0>q.below?1:0;
     if(q.sock){keep[j]=p0<q.sock-.0001?1:0;const sg=x<0?-1:1;if(p0<q.sock){const d=q.sock-p0;x+=sg*LX*d;y+=LY*d}x+=nx*.0036;y+=ny*.0036;z+=nz*.0036;p1=-1;fo=60}
     if(q.leg){const t=ss(q.hem-.012,q.hem+.022,y);if(t>0){x*=1-.105*t;z*=1-.12*t}keep[j]=y>q.hem+.045?1:0}
     if(q.jag){const e=q.leg?ss(.66,.60,y):p.sub==='body'?max(ss(.90,.875,y)*(1-am),am*ss(.19,.225,p0<1?p0:0)):0;if(e>0)y+=e*(.018*sin(x*140+z*90)+.022*max(0,sin(x*61-z*47)))}
     body(x,y,z,am,lm)}
    if(bust&&am<.6&&nz<0&&!q.leg){const g=bust*gs(abs(x),.074,.052)*gs(y,1.312,.056)*(1-am),gx=-2*(abs(x)-.074)/.0027*(x<0?-1:1)*g,gy=-2*(y-1.312)/.00314*g;nx+=gx*nz;ny+=gy*nz}}
   put(i,o[0],o[1],o[2],nx,ny,nz,tx,ty,tz,tw);
   if(tile>=0&&!q.leg&&p1>-.004&&y>1.42&&zn<3)u*=.39;const F8=i*8;let c255=255;fl[F8]=u;fl[F8+1]=w;fl[F8+2]=p0;fl[F8+3]=p1;fl[F8+4]=0;fl[F8+5]=.5;fl[F8+6]=-9;fl[F8+7]=-9;
   if(hair){fl[F8]=fl[F8+1]=fl[F8+2]=0;fl[F8+3]=p1;fl[F8+4]=q.pole||0}
   else if(q.face){fl[F8+2]=q.scalp;fl[F8+3]=q.stub;fo=q.freck*255;const a=abs(atan2(x,-(z-.010)))/PI,fi=q.face==='m'?0:q.face==='f'?1:2;fl[F8+4]=(fi*680+2+cl(a)*675)/CW;fl[F8+5]=FY+(2+cl((y-1.5)/.34)*507)/CH;if(ph&&z<-.012){fl[F8+6]=(-p.pos[j*3])/.232+.5;fl[F8+7]=(y-1.68)/.266+.5;c255=ph.c}else if(ph)c255=ph.c}
   else if(tile>=0&&(zn===1||zn===2)){const t=tile*2+zn-1,X=zn===1?X0:-X0;fl[F8+4]=((t%COLS)+min(.997,max(.003,X/TR[0]+.5)))*TW;fl[F8+5]=(4-Math.floor(t/COLS)-1+min(.997,max(.003,(Y0-TR[1])/TR[2])))*TH}
   const pr=zn===1?q.print:zn===2?q.print2:null;if(pr){const X=zn===1?X0:-X0;fl[F8+6]=(X-pr.x)/pr.w+.5;fl[F8+7]=(Y0-pr.y)/pr.h+.5;c255=pr.c}
   col(i,q,ao,fo,c255);
   if(rigid){si[i*4]=B.head;sw[i*4]=255}else for(let k=0;k<4;k++){const b=p.si[j*4+k];si[i*4+k]=mir?MIR[b]:b;sw[i*4+k]=p.sw[j*4+k]}}
  const I=p.idx,fw=!mir;for(let t=0;t<I.length;t+=3){const a=I[t],b=I[t+1],c=I[t+2];if(keep&&keep[a]&&keep[b]&&keep[c])continue;idx[i0++]=v0+a;idx[i0++]=v0+(fw?b:c);idx[i0++]=v0+(fw?c:b)}
  v0+=p.nv}
 // eyeballs, blinking lids, lashes
 function eyes(q){const[ez,R,tilt]=EY,{ex,ey,w,h}=FP,seg=lod?8:18,rings=lod?3:9;for(const s of[-1,1]){const bone=B[s<0?'eyeL':'eyeR'],lid=B[s<0?'lidL':'lidR'];head(s*ex,ey,-ez);const cx=o[0],cy=o[1],cz=o[2],r=R*(kid?KID_HEAD:BIG),E={a:q.a,kind:KIND.eye,rough:.1};let b=v0;
   for(let i=0;i<=rings;i++)for(let j=0;j<seg;j++){const a=i/rings*1.75,t=j/seg*2*PI,nx=sin(a)*cos(t),ny=sin(a)*sin(t),nz=-cos(a),n=v0++;put(n,cx+nx*r,cy+ny*r,cz+nz*r,nx,ny,nz,1,0,0,1);fl.set([nx,ny,0,0,0,.5,-9,-9],n*8);col(n,E,255,0);si[n*4]=bone;sw[n*4]=255}
   for(let i=0;i<rings;i++)for(let j=0;j<seg;j++){const a=b+i*seg+j,c=b+i*seg+(j+1)%seg,d=a+seg,e=c+seg;idx[i0++]=a;idx[i0++]=c;idx[i0++]=d;idx[i0++]=c;idx[i0++]=e;idx[i0++]=d}
   if(lod)continue;
   const G={a:mul(q.b,.86,.80,.78),b:q.b,c:q.b,kind:KIND.skin,rough:.5};b=v0;const m=12,k=8,r2=r*1.035;for(let i=0;i<=k;i++)for(let j=0;j<=m;j++){const el=.48+i/k*1.5,az=(j/m-.5)*2.9,nx=sin(az)*cos(el-0)*(el<1.5708?1:-1)*0+sin(az)*abs(cos(el)),nz=-cos(az)*cos(el),ny=sin(el),n=v0++;put(n,cx+nx*r2,cy+ny*r2,cz+nz*r2,nx,ny,nz,1,0,0,1);fl.set([0,0,0,0,0,.5,-9,-9],n*8);col(n,G,230,0);si[n*4]=lid;sw[n*4]=255}
   for(let i=0;i<k;i++)for(let j=0;j<m;j++){const a=b+i*(m+1)+j,c=a+1,d=a+m+1,e=d+1;idx[i0++]=a;idx[i0++]=c;idx[i0++]=d;idx[i0++]=c;idx[i0++]=e;idx[i0++]=d}
   // lashes: a thin dark strip along the upper lid
   const H={a:q.c,kind:KIND.hair,rough:.6};b=v0;const N=14,Ls=q.lash,K=kid?KID_HEAD:BIG;for(let j=0;j<=N;j++){const t=j/N*2-1,U=t*w*.97,S=1-abs(t*.97)**2.2,V=h*S**.7*(1-.14*t)-.0002+U*tilt,fz=sqrt(max(1e-6,(R+.0030)**2-min(U*U+V*V,R*R*.98))),ln=(.0018+.0042*Ls*(.55+.45*t))*(S*.6+.4);
     for(let e=0;e<2;e++){const n=v0++,q1=e*ln,yy=V+q1*.55-(1-e)*.0011,zz=fz+q1*.75,xx=U*(1+e*.05*Ls);put(n,cx+s*xx*K,cy+yy*K,cz-zz*K,0,.5,-1,s,0,0,1);fl.set([0,0,-1,.2,0,.5,-9,-9],n*8);col(n,H,120,128);si[n*4]=B.head;sw[n*4]=255}}
   for(let j=0;j<N;j++){const a=b+j*2,c=a+1,d=a+2,e=a+3;for(const t of[[a,c,d],[c,e,d],[a,d,c],[c,d,e]])for(const n of t)idx[i0++]=n}}}
 const g=new THREE.BufferGeometry(),A=(a,n,z)=>new THREE.BufferAttribute(a,n,z);g.setAttribute('position',A(pos.subarray(0,v0*3),3));g.setAttribute('normal',A(nor.subarray(0,v0*4),4,true));g.setAttribute('tangent',A(tan.subarray(0,v0*4),4,true));g.setAttribute('skinIndex',A(si.subarray(0,v0*4),4));g.setAttribute('skinWeight',A(sw.subarray(0,v0*4),4,true));
 const ib=new THREE.InterleavedBuffer(fl.subarray(0,v0*8),8),ic=new THREE.InterleavedBuffer(cb.subarray(0,v0*16),16);['f0','f1'].forEach((n,k)=>g.setAttribute(n,new THREE.InterleavedBufferAttribute(ib,4,k*4)));['c0','c1','c2','c3'].forEach((n,k)=>g.setAttribute(n,new THREE.InterleavedBufferAttribute(ic,4,k*4,true)));
 g.setIndex(A(idx.subarray(0,i0),1));g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.95,0),1.7);g.boundingBox=new THREE.Box3(new THREE.Vector3(-1,-.4,-1),new THREE.Vector3(1,2.6,1));
 head(-FP.ex,FP.ey,-EY[0]);return{geo:g,cells,eye:[-o[0],o[1],o[2]],shoulder,leg,tris:i0/3}}
