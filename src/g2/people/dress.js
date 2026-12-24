// Puts one grown-up together: real body and face shapes (tools/blend/people), eight heads blended by look.face, clothes draped on the body. The child stays in build.js.
import * as THREE from 'three/webgpu';
import {part,hasPart} from './parts.js';
import {B,DX,DY,LX,LY} from './rig.js';
import {TILES,COLS,TW,TH,FY,CH,CW,TOPR,LEGR,DET} from './sheet.js';
import {KIND} from './mat.js';
import {C,WHITE,INK,mul,mixc,lum,chest,letters,photoCell,printer} from './build.js';
const {min,max,abs,hypot,sin,cos,PI,floor,sqrt,exp}=Math,cl=x=>x<0?0:x>1?1:x,ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)},gs=(x,m,s)=>exp(-(((x-m)/s)**2));
// eye place and size, shoulder and hip half widths, brow and lip heights of the two bodies
const BODY={m:{eye:[.0356,1.7012,-.1317],R:.0129,sh:.189,hp:.094,lip:1.6245},f:{eye:[.0365,1.7053,-.1348],R:.0131,sh:.189*.915,hp:.0987,lip:1.6310}};
const HEM={m:{crew:.905,hoodie:.895,tee:.858,jersey:.815,plaid:.850,jacket:.885,parka:.715},f:{crew:.93,hoodie:.915,tee:.90,jersey:.815,plaid:.875,jacket:.93,parka:.66}};
const HAIR={long:'f',bun:'f',ponytail:'f'};
export const frame=l=>{const q=BODY[l.body==='f'?'f':'m'],mass=l.build-.45;return{mass,shoulder:q.sh*(1+mass*.24),leg:q.hp*(1+mass*.25)}};
// a clothes or hair style that is not baked yet falls back to its nearest neighbour
const NEAR={jersey:['crew','hoodie'],crew:['hoodie'],plaid:['crew','hoodie'],jacket:['hoodie'],parka:['jacket','hoodie'],hoodie:['crew'],tee:['crew'],cargo:['jeans'],joggers:['cargo','jeans'],shorts:['jeans'],cowlick:['messy','short'],curls:['messy'],fade:['short'],buzz:['short'],bun:['long'],ponytail:['long']};
const pickPart=(sx,n,pre='')=>{for(const k of[n,...(NEAR[n]||[])])if(hasPart(sx+'.'+pre+k))return k;return n};
// which of the four heads, and what it leans towards. Dark skin, black hair and grey hair decide first, look.face spreads the rest
function heads(l){const s=l.face,hash=k=>{const x=sin(((s??.137)*977.1+k*37.7))*43758.5453;return x-floor(x)},sk=lum(C(l.skin)),h=C(l.hairColor),hl=lum(h),grey=hl>.12&&max(h.r,h.g,h.b)-min(h.r,h.g,h.b)<.12;
 if(s===undefined||s===null)return{a:sk<.12?2:grey?1:0,b:sk<.12?0:3,t:.12,r:()=>0};
 const pool=sk<.12?[2,2,2,3]:sk<.30?[3,0,2,3,1]:hl<.02?[3,0,3,1]:[0,1,0,1,3];const a=grey?1:pool[floor(hash(1)*pool.length)],b=pool[floor(hash(2)*pool.length)];return{a,b,t:hash(3)*.45,r:k=>hash(k+5)*2-1}}
// skin tones were picked for the old clay look: light ones a little deeper, all of them less orange, reads as skin in sunlight
const tan=c=>{const k=.20*ss(.25,.60,lum(c));const r=new THREE.Color(c.r**(1+k),c.g**(1+k*1.15),c.b**(1+k*1.3)),g=lum(r);return r.lerp(new THREE.Color(g,g,g),.15)};
function plan(l,lod){const F=l.body==='f'?'f':'m',P=[],cells=[],skin=tan(C(l.skin)),hair=C(l.hairColor),beard=C(l.beardColor||l.hairColor),top=C(l.topColor),bot=C(l.bottomColor),shoe=C(l.shoeColor),hatC=C(l.hatColor||'#263b32'),hat=l.hat&&l.hat!=='none'?l.hat:'',rags=!!l.rags,cloth=rags?KIND.rag:KIND.cloth,flesh=rags?KIND.ragskin:KIND.skin,print=printer(cells);
 const add=(name,o)=>{for(const p of part(name,lod))if(p.idx)P.push({p,...o,...(o.sub?.[p.sub]||{})})},own=(n,o)=>add(F+'.'+n,{fit:1,...o});
 const lipc=F==='f'?mul(mixc(skin,C('#8f3a40'),.30),.80,.50,.50):mul(skin,.80,.54,.52);
 const scalp={buzz:.92,fade:.80,short:.55,bald:.12}[l.hairStyle]??.45,photo=l.faceImage?.width?print('face'+(l.faceImage.__id||=(Math.random()*1e9|0)),(g,w,h)=>photoCell(g,w,h,l),[0,1.68,.2465,.262],-1,true):null;
 own('head',{a:skin,b:lipc,c:mul(mixc(l.beard==='none'?hair:beard,INK,.35),.62),kind:flesh,rough:.56,lay:DET.skin,w:'head',face:F,sheen:1,stub:photo?0:{stubble:.62,short:.80,full:.85,moustache:.18}[l.beard]||(F==='m'?.10:0),scalp:photo?0:scalp,photo,morph:heads(l)});
 P.push({eyes:F,a:mul(C(l.eyes),.55),b:skin,c:mul(hair,.35)});
 const under=hat==='cap'||hat==='trucker'||hat==='backcap'?1:hat==='toque'?2:0;
 if(l.hairStyle!=='bald'){const h=pickPart(HAIR[l.hairStyle]||'m',l.hairStyle,'hair_');add((HAIR[h]||'m')+'.hair_'+h,{a:hair,kind:KIND.strand,rough:.6,w:'head',lay:7,under,back:hat==='backcap',tail:l.hairStyle==='ponytail'||l.hairStyle==='long',out:h==='long'||h==='ponytail'?({hoodie:.030,parka:.050,jacket:.016}[l.top]||.004):0})}
 if(F==='m'&&['short','full','moustache'].includes(l.beard)&&!photo)add('m.beard_'+l.beard,{a:beard,kind:KIND.strand,rough:.6,w:'head',lay:7,ride:1});
 if(hat){const tq=hat==='toque',tr=hat==='trucker',txt=l.hatText??(/seven/i.test(l.topText||'')||l.topBadge==='7'?'7':''),ink=lum(hatC)>.35?'#20242c':'#f3ecdc';
  const pr=txt&&!tq?print('hat'+hat+txt+ink,(g,w,h)=>{if(tr){g.fillStyle='#e9e1cf';g.beginPath();g.roundRect(w*.14,h*.06,w*.72,h*.88,26);g.fill();g.strokeStyle='#8d7f63';g.lineWidth=7;g.setLineDash([13,7]);g.stroke();g.setLineDash([]);letters(g,txt,w/2,h/2,w*.60,h*.66,'#20242c')}else letters(g,txt,w/2,h/2,w*.8,h*.86,ink)},[0,1.7975,.084,.042],1):null;
  add('hat_'+(hat==='backcap'?'cap':hat),{...(tq?{a:hatC,c:mul(hatC,.86),lay:DET.wool,sheen:.35,rough:.92}:{a:hatC,b:mul(hatC,1.5),c:tr?mixc(WHITE,hatC,.15):hatC,lay:DET.denim,sheen:.1,rough:.85}),kind:KIND.cloth,w:'head',hat:1,spin:hat==='backcap',print:pr,old:1,sub:{brim:{a:tr?mul(hatC,.9):hatC,print:null},pom:{kind:KIND.fur,a:mixc(hatC,WHITE,.55)}}})}
 if(l.glasses&&l.glasses!=='none')add('glasses',{a:l.glasses==='shades'?C('#0d0d0f'):C('#1c1714'),kind:KIND.shoe,rough:.25,w:'head',lay:6,gl:1,old:1,sub:{lens:l.glasses==='shades'?{kind:KIND.lens,a:C('#0a0c10')}:{skip:1}}});
 const T=TILES.includes(l.top)?l.top:'hoodie',Tp=pickPart(F,T),dark=lum(top)<.16,ink=l.topInk||(lum(top)>.30?(/seven/i.test(l.topText||'')?'#1b2a55':'#23262e'):'#f4eddd');let fp=null,bp=null;
 if(l.topText||l.topBadge){const w=F==='f'?.84:1;if(T!=='parka'&&T!=='jacket')fp=print(['top',T,l.topText,l.topBadge,ink,l.topBadgeColor].join('|'),(g,w,h)=>chest(g,w,h,l,ink),l.topBadge?[0,1.300,.36*w,.18*w]:[0,1.300,.27*w,.135*w],1);else fp=print(['tops',l.topText,ink].join('|'),(g,w,h)=>chest(g,w,h,{...l,topBadge:''},ink),[.115,1.335,.10,.05],1)}
 if(T==='jersey'){const n=l.topBadge||String(1+(abs(Math.round(top.r*997+bot.g*631))%97));bp=print('num'+n+ink,(g,w,h)=>{g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';g.font='900 270px "Arial Black", Arial, sans-serif';g.strokeStyle=lum(top)>.3?'#e8e2d2':'#20232b';g.lineWidth=16;g.strokeText(n,w/2,h*.54,w*.94);g.fillText(n,w/2,h*.54,w*.94)},[0,1.255,.34,.17],2)}
 const mats={crew:{lay:DET.fleece,sheen:.26,rough:.93,b:mul(top,.8),c:mul(top,.88)},hoodie:{lay:DET.fleece,sheen:.26,rough:.93,b:dark?WHITE:mixc(top,WHITE,.6),c:mul(top,.88)},tee:{lay:DET.fleece,sheen:.12,rough:.90,b:rags?skin:mul(top,.75),c:mul(top,.93)},jersey:{lay:DET.nylon,sheen:.1,rough:.72,b:lum(top)>.35?C('#22315c'):WHITE,c:lum(top)>.35?C('#b3262b'):mixc(top,INK,.6)},plaid:{lay:DET.wool,sheen:.2,rough:.92,b:mul(mixc(top,INK,.72),1),c:mixc(WHITE,top,.25)},jacket:{lay:DET.nylon,sheen:.05,rough:.58,b:mul(top,1.3),c:mul(mixc(top,INK,.45),.9)},parka:{lay:DET.nylon,sheen:.05,rough:.60,b:mul(top,.7),c:mul(top,.75)}}[T];
 own(Tp,{a:top,...mats,kind:rags?cloth:T==='plaid'?KIND.plaid:T==='jersey'?KIND.jersey:cloth,tile:TILES.indexOf(T),print:fp,print2:bp,jag:rags,hem:HEM[F][Tp],sub:{hood:{print:null,print2:null,tile:-1,...(T==='parka'?{kind:KIND.fur,a:C('#8b7355')}:{})},collar:{print:null,tile:-1},stand:{print:null,tile:-1,a:mats.c}}});
 const glove=T==='parka'&&!l.bare,bareArm=T==='tee'&&Tp==='tee',sk={a:skin,b:lipc,c:hair,kind:flesh,rough:.60,lay:DET.skin,sheen:1};own(bareArm?'arm':'hand',glove?{a:mixc(mul(hatC,.5),INK,.5),kind:KIND.cloth,rough:.7,lay:DET.leather,puff:.0022}:sk);
 const L=['jeans','cargo','joggers','shorts'].includes(l.bottom)?l.bottom:'jeans',Lp=pickPart(F,L),bm={jeans:{lay:DET.denim,rough:.88,sheen:.05,b:C('#b9803f'),c:bot},cargo:{lay:DET.denim,rough:.90,sheen:.08,b:mul(bot,1.35),c:bot},joggers:{lay:DET.fleece,rough:.93,sheen:.22,b:lum(bot)<.2?WHITE:mul(bot,.5),c:mul(bot,.88)},shorts:{lay:DET.fleece,rough:.9,sheen:.12,b:rags?skin:lum(bot)<.35?WHITE:mul(bot,.5),c:mul(bot,.88)}}[L];
 own(Lp,{a:bot,...bm,kind:cloth,tile:TILES.indexOf(L),leg:1,under:0,hide:HEM[F][Tp]+.05,jag:rags});
 const boots=l.shoes==='boots',cut=boots?.30:.215;
 if(Lp==='shorts'){own('shin',{...sk,below:cut-.02});own('shin',{a:C(l.socks||'#ece7dc'),kind:KIND.cloth,rough:.95,sheen:.25,lay:DET.rib,sock:cut})}
 const sc=boots?{a:shoe,b:mul(mixc(shoe,INK,.8),1),c:mixc(shoe,C('#d9b46a'),.6)}:{a:shoe,b:lum(shoe)>.5?C('#f1ece0'):C('#e9e4d8'),c:lum(shoe)>.4?C('#fbf8f0'):C('#f0ece2')};
 for(const m of[false,true])add(boots?'shoe_boots':'shoe_sneakers',{...sc,kind:KIND.shoe,rough:.70,lay:DET.leather,mirror:m,shoe:1,old:1,shaft:boots&&Lp!=='shorts'});
 return{P:P.filter(q=>!q.skip),cells,F}}
const MIR=(()=>{const r=[];for(const[n,i]of Object.entries(B))r[i]=/[LR]$/.test(n)?B[n.slice(0,-1)+(n.endsWith('L')?'R':'L')]??i:i;return r})();
export function dress(l,lod){const{P,cells,F}=plan(l,lod),Q=BODY[F],{mass,shoulder,leg}=frame(l),fat=max(0,mass),f=F==='f',dS=shoulder-Q.sh,dL=leg-Q.hp,ka=1+mass*.30,kl=1+mass*.26,fk=f?.93:1;
 let nv=0,ni=0;for(const q of P){if(q.eyes){nv+=lod?80:360;ni+=lod?400:2000}else{nv+=q.p.nv;ni+=q.p.idx.length}}
 const pos=new Float32Array(nv*3),nor=new Int16Array(nv*4),tan=new Int8Array(nv*4),si=new Uint8Array(nv*4),sw=new Uint8Array(nv*4),fl=new Float32Array(nv*8),cb=new Uint8Array(nv*16),idx=new Uint16Array(ni);let v0=0,i0=0;const o=[0,0,0];
 const mo=P.find(q=>q.morph),M=mo.morph,HP=part(F+'.head',lod),Ha=HP.find(p=>p.sub===''+M.a),Hb=HP.find(p=>p.sub===''+M.b),H0=HP[0],wj=1+M.r(1)*.028,wh=1+M.r(2)*.014,ln=M.r(3)*.0025;
 const headAt=(x,y,z)=>{const jaw=ss(1.675,1.60,y);x*=wh*(1+(wj-1)*jaw)*(1+mass*(.02+.07*jaw));y-=ln*jaw*ss(1.52,1.57,y);if(y<1.60){const n=ss(1.60,1.55,y)*ss(1.44,1.50,y);x*=1+mass*.12*n;z=-.02+(z+.02)*(1+mass*.14*n)}o[0]=x;o[1]=y;o[2]=z};
 const body=(x,y,z,am,lm)=>{const sg=x<0?-1:1,ax=abs(x);let dx=0,dy=0,dz=0;if(am>0){const px=ax-Q.sh,py=y-1.455,c=-px*DY+py*DX,k=ka-1;dx+=am*sg*(dS+k*c*-DY);dy+=am*k*c*DX;dz+=am*k*z}
  if(lm>0){const px=ax-Q.hp,py=y-.972,c=-px*LY+py*LX,k=kl-1;dx+=lm*sg*(dL+k*c*-LY);dy+=lm*k*c*LX;dz+=lm*k*z}
  const tw=1-am-lm;if(tw>0){const be=gs(y,1.08,.16),n=ss(1.42,1.50,y),kx=1+(mass*.24+fat*.16*be)*(1-n)+mass*.12*n,kz=1+mass*.20*(1-n)+mass*.12*n;dx+=tw*x*(kx-1);dz+=tw*(z*(kz-1)+(z<0?z*fat*.60*be:0))}o[0]=x+dx;o[1]=y+dy;o[2]=z+dz};
 const put=(i,x,y,z,nx,ny,nz,tx,ty,tz,tw)=>{pos[i*3]=x;pos[i*3+1]=y;pos[i*3+2]=z;const l=32767/(hypot(nx,ny,nz)||1);nor[i*4]=nx*l;nor[i*4+1]=ny*l;nor[i*4+2]=nz*l;const m=127/(hypot(tx,ty,tz)||1);tan[i*4]=tx*m;tan[i*4+1]=ty*m;tan[i*4+2]=tz*m;tan[i*4+3]=tw*127};
 const col=(i,q,ao,fo,c255=255)=>{const c=i*16,E=x=>sqrt(max(0,x))*255,a=q.a,b=q.b||a,d=q.c||a;cb[c]=E(a.r);cb[c+1]=E(a.g);cb[c+2]=E(a.b);cb[c+3]=(q.rough??.8)*255;cb[c+4]=E(b.r);cb[c+5]=E(b.g);cb[c+6]=E(b.b);cb[c+7]=(q.sheen||0)*255;cb[c+8]=E(d.r);cb[c+9]=E(d.g);cb[c+10]=E(d.b);cb[c+11]=(q.lay||0)/16*255+.5;cb[c+12]=q.kind/16*255+.5;cb[c+13]=ao;cb[c+14]=fo;cb[c+15]=c255};
 for(const q of P){if(q.eyes){eyes(q);continue}
  const p=q.p,mir=q.mirror,sx=mir?-1:1,rigid=!p.si,strand=q.kind===KIND.strand,TR=q.leg?LEGR:TOPR,tile=q.tile??-1,keep=q.below!==undefined||q.sock||q.under||q.hide||q.shaft?new Uint8Array(p.nv):null,ph=q.photo;
  // a beard follows the face it grows on
  let near=null;if(q.ride){near=p.near||=nearest(p,H0)}
  for(let j=0;j<p.nv;j++){const i=v0+j;let x=p.pos[j*3],y=p.pos[j*3+1],z=p.pos[j*3+2],nx=p.nor[j*3],ny=p.nor[j*3+1],nz=p.nor[j*3+2],tx=p.tan[j*4],ty=p.tan[j*4+1],tz=p.tan[j*4+2],tw=p.tan[j*4+3],p0=p.pp[j*2],p1=p.pp[j*2+1],u=p.uv[j*2],w=p.uv[j*2+1],ao=p.ao[j],fo=p.fold[j],zn=p.zone[j];const X0=-x,Y0=y;
   if(mir){x=-x;nx=-nx;tx=-tx;tw=-tw}
   if(q.w==='head'){
    if(q.morph){const a=Ha.pos,b=Hb.pos,t=M.t,A=Ha.nor,Bn=Hb.nor;x=a[j*3]*(1-t)+b[j*3]*t;y=a[j*3+1]*(1-t)+b[j*3+1]*t;z=a[j*3+2]*(1-t)+b[j*3+2]*t;nx=A[j*3]*(1-t)+Bn[j*3]*t;ny=A[j*3+1]*(1-t)+Bn[j*3+1]*t;nz=A[j*3+2]*(1-t)+Bn[j*3+2]*t}
    if(near){const k=near[j]*3,t=M.t;x+=Ha.pos[k]*(1-t)+Hb.pos[k]*t-H0.pos[k];y+=Ha.pos[k+1]*(1-t)+Hb.pos[k+1]*t-H0.pos[k+1];z+=Ha.pos[k+2]*(1-t)+Hb.pos[k+2]*t-H0.pos[k+2]}
    if(strand){if(f&&!q.tail)y+=.001;if(q.out){const t=ss(1.60,1.50,y);z+=q.out*t*(z>0?1:-1);x*=1+q.out*t*1.6}
     if(q.under){const zz=q.back?-(z+.056)-.056:z,r=(q.under===2?1.7300-ss(-.10,.02,zz)*.034:1.7540-(zz>-.05?.012*ss(-.05,.04,zz):0)),t=q.tail&&z>.05&&y<1.77?0:ss(r-.020,r+.002,y);if(t>0){const e=1/(hypot(x/.0885,(y-1.736)/.0870,(z+.056)/.1030)||1),k=1+(min(1,e)-1)*t;x*=k;y=1.736+(y-1.736)*k;z=-.056+(z+.056)*k}keep[j]=y>r+.014&&t>0?1:0}}
    if(q.hat){if(q.spin){x=-x;z=.024-z;nx=-nx;nz=-nz;tx=-tx;tz=-tz}x*=1.125;y=1.739+(y-1.734)*1.02;z=-.056+(z-.0135)*1.01;if(l.hairStyle==='bald'||l.hairStyle==='buzz'){x*=.985}}
    if(q.gl){x*=1.085;y+=f?.0150:.0112;z=z*1.03-.0565}
    if(q.morph&&p.sw)for(let k=0;k<4;k++){const b=p.si[j*4+k];if(b===B.lidL||b===B.lidR)y-=(.0014+M.r(4)*.0005)*p.sw[j*4+k]/255}
    headAt(x,y,z)}
   else{const am=p.am[j],lm=p.lm[j];
    if(q.shoe){const cx=-.1632*sx;let X=x-cx,Z=z;if(q.shaft&&y>.115){const k=1-.17*ss(.115,.15,y);X*=k;Z=(Z-.012)*k+.012;keep[j]=y>.175?1:0}o[0]=(x<0?-1:1)*(leg+LX*.882)+X*fk*(1+mass*.08);o[1]=y*fk;o[2]=Z*fk}
    else{if(q.puff){x+=nx*q.puff;y+=ny*q.puff;z+=nz*q.puff}
     if(q.below!==undefined)keep[j]=p0<q.below?1:0;
     if(q.sock){keep[j]=p0>q.sock+.0001?1:0;const sg=x<0?-1:1;if(p0>q.sock){const d=p0-q.sock;x+=sg*LX*d;y+=LY*d}x+=nx*.0038;y+=ny*.0038;z+=nz*.0038;p1=-1;fo=60}
     if(q.hide){const t=ss(q.hide-.05,q.hide-.01,y);x*=1-.07*t;z*=1-.09*t;keep[j]=y>q.hide?1:0}
     if(q.jag){const e=q.leg?ss(.62,.56,y):p.sub==='body'?max(ss(q.hem+.03,q.hem+.008,y)*(1-am),am*ss(.19,.225,p0<1?p0:0)):0;if(e>0)y+=e*(.018*sin(x*140+z*90)+.022*max(0,sin(x*61-z*47)))}
     body(x,y,z,am,lm)}}
   put(i,o[0],o[1],o[2],nx,ny,nz,tx,ty,tz,tw);
   const F8=i*8;let c255=255;fl[F8]=u;fl[F8+1]=w;fl[F8+2]=p0;fl[F8+3]=p1;fl[F8+4]=0;fl[F8+5]=.5;fl[F8+6]=-9;fl[F8+7]=-9;
   if(strand){fl[F8]=fl[F8+1]=fl[F8+2]=0;c255=zn}
   else if(q.morph){fl[F8+2]=q.scalp;fl[F8+3]=Y0>Q.eye[1]-.012?1:q.stub;fo=0;const a=min(PI,abs(u)/.085);fl[F8+4]=((f?1:0)*680+2+cl(a/PI)*675)/CW;fl[F8+5]=FY+(2+cl((w-1.5)/.34)*507)/CH;if(ph&&z<-.075){fl[F8+6]=X0/ph.w+.5;fl[F8+7]=(Y0-Q.eye[1])/ph.h+.5376;c255=ph.c}else if(ph)c255=ph.c}
   else if(tile>=0&&(zn===1||zn===2)){const X=zn===1?-u:u,t=tile*2+zn-1;fl[F8+4]=((t%COLS)+min(.997,max(.003,X/TR[0]+.5)))*TW;fl[F8+5]=(4-floor(t/COLS)-1+min(.997,max(.003,(w-TR[1])/TR[2])))*TH}
   const pr=zn===1?q.print:zn===2?q.print2:null;if(pr&&!strand){const X=q.old?(zn===1?X0:-X0):zn===1?-u:u;fl[F8+6]=(X-pr.x)/pr.w+.5;fl[F8+7]=(Y0-pr.y)/pr.h+.5;c255=pr.c}
   col(i,q,ao,fo,c255);
   if(rigid){si[i*4]=q.w==='head'?B.head:0;sw[i*4]=255}else for(let k=0;k<4;k++){const b=p.si[j*4+k];si[i*4+k]=mir?MIR[b]:b;sw[i*4+k]=p.sw[j*4+k]}}
  const I=p.idx,fw=!mir;for(let t=0;t<I.length;t+=3){const a=I[t],b=I[t+1],c=I[t+2];if(keep&&(keep[a]&&keep[b]&&keep[c]))continue;idx[i0++]=v0+a;idx[i0++]=v0+(fw?b:c);idx[i0++]=v0+(fw?c:b)}
  v0+=p.nv}
 function eyes(q){const seg=lod?6:12,rings=lod?2:6,R=Q.R,E={a:q.a,kind:KIND.eye,rough:.1};for(const s of[-1,1]){const bone=B[s<0?'eyeL':'eyeR'];headAt(s*Q.eye[0],Q.eye[1],Q.eye[2]);const cx=o[0],cy=o[1],cz=o[2],b=v0;
   for(let i=0;i<=rings;i++)for(let j=0;j<seg;j++){const a=i/rings*1.6,t=j/seg*2*PI,nx=sin(a)*cos(t),ny=sin(a)*sin(t),nz=-cos(a),n=v0++;put(n,cx+nx*R,cy+ny*R,cz+nz*R,nx,ny,nz,1,0,0,1);fl.set([nx,ny,1,0,0,.5,-9,-9],n*8);col(n,E,255,0);si[n*4]=bone;sw[n*4]=255}
   for(let i=0;i<rings;i++)for(let j=0;j<seg;j++){const a=b+i*seg+j,c=b+i*seg+(j+1)%seg,d=a+seg,e=c+seg;for(const n of[a,c,d,c,e,d])idx[i0++]=n}}}
 const g=new THREE.BufferGeometry(),A=(a,n,z)=>new THREE.BufferAttribute(a,n,z);g.setAttribute('position',A(pos.subarray(0,v0*3),3));g.setAttribute('normal',A(nor.subarray(0,v0*4),4,true));g.setAttribute('tangent',A(tan.subarray(0,v0*4),4,true));g.setAttribute('skinIndex',A(si.subarray(0,v0*4),4));g.setAttribute('skinWeight',A(sw.subarray(0,v0*4),4,true));
 const ib=new THREE.InterleavedBuffer(fl.subarray(0,v0*8),8),ic=new THREE.InterleavedBuffer(cb.subarray(0,v0*16),16);['f0','f1'].forEach((n,k)=>g.setAttribute(n,new THREE.InterleavedBufferAttribute(ib,4,k*4)));['c0','c1','c2','c3'].forEach((n,k)=>g.setAttribute(n,new THREE.InterleavedBufferAttribute(ic,4,k*4,true)));
 g.setIndex(A(idx.subarray(0,i0),1));g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.95,0),1.7);g.boundingBox=new THREE.Box3(new THREE.Vector3(-1,-.4,-1),new THREE.Vector3(1,2.6,1));
 headAt(...Q.eye);return{geo:g,cells,eye:[o[0],o[1],o[2]],shoulder,leg,tris:i0/3}}
function nearest(p,H){const r=new Uint16Array(p.nv);for(let i=0;i<p.nv;i++){let b=9,k=0;for(let j=0;j<H.nv;j++){const d=(p.pos[i*3]-H.pos[j*3])**2+(p.pos[i*3+1]-H.pos[j*3+1])**2+(p.pos[i*3+2]-H.pos[j*3+2])**2;if(d<b){b=d;k=j}}r[i]=k}return r}
