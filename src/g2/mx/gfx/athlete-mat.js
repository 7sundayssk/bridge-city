// One uber material for the whole athlete (cloth, shell, lens, skin, rubber, metal, graphics) driven by vertex slots + palette uniforms.
import * as THREE from 'three/webgpu';
import {attribute,uniform,uniformArray,texture,uv,int,float,vec2,vec3,vec4,mix,smoothstep,step,clamp,max,min,abs,normalView,positionViewDirection,normalMap,positionGeometry,normalGeometry,varying,fwidth,mx_noise_float,dot,pow,fract,sin,select} from 'three/tsl';
import {RPX} from './athlete-body.js';
// periodic noise
const prng=s=>()=>((s=Math.imul(s^s>>>15,1|s))^(s+=Math.imul(s^s>>>7,61|s)),((s^s>>>14)>>>0)/4294967296);
function pnoise(seed){const r=prng(seed),G=new Float32Array(4096);for(let i=0;i<4096;i++)G[i]=r()*2-1;const h=(x,y)=>G[(x*57+y*131+((x*y)&63)*17)&4095];return(x,y,p)=>{const xi=Math.floor(x),yi=Math.floor(y);let fx=x-xi,fy=y-yi;fx=fx*fx*fx*(fx*(fx*6-15)+10);fy=fy*fy*fy*(fy*(fy*6-15)+10);const m=a=>((a%p)+p)%p,a=h(m(xi),m(yi)),b=h(m(xi+1),m(yi)),c=h(m(xi),m(yi+1)),d=h(m(xi+1),m(yi+1));return a+(b-a)*fx+(c-a)*fy+(a-b-c+d)*fx*fy}}
function normTex(N,H,str,aux){const d=new Uint8Array(N*N*4),w=i=>(i+N)%N;for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=(y*N+x)*4,dx=(H[y*N+w(x+1)]-H[y*N+w(x-1)])*str,dy=(H[w(y+1)*N+x]-H[w(y-1)*N+x])*str,l=Math.hypot(dx,dy,1);d[i]=127.5-127.5*dx/l;d[i+1]=127.5-127.5*dy/l;d[i+2]=Math.max(0,Math.min(255,H[y*N+x]*255));d[i+3]=aux?aux(x,y)*255:255}
 const t=new THREE.DataTexture(d,N,N,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t}
let T=null;
export function textures(){if(T)return T;const N=512,H=new Float32Array(N*N),n=pnoise(77),n2=pnoise(1234);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N,v=y/N;let wx=n(u*4,v*4,4)*.55+n(u*8+3,v*8,8)*.2,wy=n(u*4+9,v*4+5,4)*.5,h=0,a=1,s=0;
  for(let o=0,f=3;o<4;o++,f*=2){const r=1-Math.abs(n2(u*f+wx*f*.5+o*3,(v*f*2)+wy*f*.5+u*f*(o&1?1:-1)*1,f*(1)*2));h+=a*(o===0?Math.max(r,0)**1.3*.55+.5*(n2(u*4+wx*1.6+1.7,v*8+wy*1.6,8)*.5+.5):o===1?Math.max(r,0)**1.6*.7:n2(u*f+wx*2,v*f*2+wy*2,f*2)*.5+.5);s+=a;a*=.4}H[y*N+x]=h/s}
 const folds=normTex(N,H,9,(x,y)=>.5+.35*n(x/N*8,y/N*8,8)+.25*n2(x/N*32,y/N*32,32));
 const M=128,W=new Float32Array(M*M);for(let y=0;y<M;y++)for(let x=0;x<M;x++){const p=8,a=Math.floor(x/p),b=Math.floor(y/p),u=(x%p)/p-.5,v=(y%p)/p-.5,over=((a+b*3)%4)<2;let h=over?Math.cos(u*Math.PI)*(.75+.25*Math.cos(v*2)):Math.cos(v*Math.PI)*(.75+.25*Math.cos(u*2));if(x%64<8||y%64<8)h=h*.7+.45;W[y*M+x]=h*.75}
 T={folds,weave:normTex(M,W,1.1)};return T}

const SPON=['MEEWASIN X','SEVEN SUNDAYS','BRIDGE CITY','DIGISOM','RIVERBANK RADIO','PRAIRIE COLA','NORTHERN LIGHTS ENERGY','306 TIRE'];
const css=c=>'#'+c.getHexString(),lum=c=>c.r*.3+c.g*.6+c.b*.1;
export function makeAtlas({number,name,K,sport,size,seed}){const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d'),k=size/1024;g.scale(k,k);const r=prng(seed*7919+13);
 const ink=a=>lum(a)>.3?'#0b0d10':'#f4f3ee',F=(s,w=900)=>`italic ${w} ${s}px "Avenir Next Condensed","Helvetica Neue","Arial Narrow",Arial,sans-serif`;
 const fit=(t,x,y,w,h,col,w8=900,al='center')=>{g.font=F(h,w8);const m=g.measureText(t).width,s=Math.min(1,w/m);g.save();g.translate(al==='center'?x+w/2:x,y);g.scale(s,1);g.fillStyle=col;g.textAlign=al;g.textBaseline='middle';g.fillText(t,0,0);g.restore()};
 const box=(k2,f)=>{const[x,y,w,h]=RPX[k2];g.save();g.beginPath();g.rect(x+1,y+1,w-2,h-2);g.clip();g.translate(x,y);f(w,h);g.restore()};
 const wave=(x,y,s,col)=>{g.strokeStyle=col;g.lineWidth=s*.13;g.lineCap='round';for(let i=0;i<3;i++){g.beginPath();for(let q=0;q<=20;q++){const X=x+(q/20-.5)*s*(1-i*.16),Y=y+i*s*.2+Math.sin(q/20*6.28*1.25+i*.5)*s*.09;q?g.lineTo(X,Y):g.moveTo(X,Y)}g.stroke()}g.fillStyle=col;g.beginPath();g.arc(x,y-s*.24,s*.17,Math.PI,0);g.fill()};
 const it=ink(K.top),ac=css(K.accent);
 box('back',(w,h)=>{fit(String(name||'RIDER').toUpperCase(),20,46,w-40,64,it);g.lineJoin='round';g.font=F(290);g.textAlign='center';g.textBaseline='middle';g.lineWidth=16;g.strokeStyle=it==='#f4f3ee'?'rgba(0,0,0,.85)':'rgba(255,255,255,.9)';const s=Math.min(1,330/g.measureText(String(number)).width);g.save();g.translate(w/2,215);g.scale(s,1);g.strokeText(number,0,0);g.fillStyle=ac;g.fillText(number,0,0);g.restore();fit(SPON[(seed+1)%8],40,360,w-80,30,it,700)});
 box('chest',(w,h)=>{if(sport==='ski'||sport==='snowboard'||sport==='sled'||sport==='foot'){g.fillStyle='#eceae2';g.beginPath();g.roundRect(14,10,w-28,h-20,14);g.fill();g.fillStyle=ac;g.fillRect(14,10,w-28,40);fit('MEEWASIN X',30,31,w-60,32,ink(K.accent));fit(String(number),30,104,w*.48,104,'#14171c');wave(w*.76,96,74,'#14171c');fit(SPON[1+seed%7],30,168,w-60,22,'#14171c',700);g.fillStyle='rgba(60,50,40,.12)';for(let i=0;i<60;i++)g.fillRect(20+r()*(w-40),14+r()*(h-28),r()*22,1.5)}else{fit('MEEWASIN',20,62,w-40,84,it);fit(sport==='moto'?'306 TIRE':'X  '+SPON[1+seed%7],50,140,w-100,44,ac)}});
 box('num',(w,h)=>fit(String(number),8,h/2+6,w-16,170,ink(K.helmet)));
 box('iris',(w,h)=>{g.fillStyle='#e9e4dc';g.fillRect(0,0,w,h);const q=g.createRadialGradient(w/2,h/2,3,w/2,h/2,21);q.addColorStop(0,'#050505');q.addColorStop(.42,'#050505');q.addColorStop(.5,['#5b3a1e','#3f6b7d','#4d6a3a'][seed%3]);q.addColorStop(.88,'#2a2018');q.addColorStop(1,'rgba(233,228,220,1)');g.fillStyle=q;g.beginPath();g.arc(w/2,h/2,21,0,7);g.fill();g.fillStyle='#fff';g.beginPath();g.arc(w/2-5,h/2-6,2.6,0,7);g.fill()});
 box('leg',(w,h)=>fit(SPON[(seed+2)%8],6,h/2+2,w-12,50,ink(K.bottom)));box('leg2',(w,h)=>fit(SPON[(seed+4)%8],6,h/2+2,w-12,50,ink(K.bottom)));
 box('s1',(w,h)=>{fit(SPON[(seed+3)%8],6,h/2+3,w-12,70,ink(sport==='ski'||sport==='snowboard'?K.top:K.top))});box('s2',(w,h)=>{fit(SPON[(seed+5)%8],6,h/2+3,w-12,70,it)});
 box('hs',(w,h)=>{wave(w/2,h/2-4,92,ink(K.helmet))});
 box('plate',(w,h)=>{g.fillStyle='#f0eee6';g.fillRect(0,0,w,h);fit(String(number),6,h/2+4,w-12,112,'#101216')});
 const g1=css(K.gear),g2=css(K.accent),gd=css(K.gear.clone().multiplyScalar(.25));
 box('ski',(w,h)=>{g.fillStyle=g1;g.fillRect(0,0,w,h);for(let i=0;i<26;i++){g.fillStyle=[g2,gd,'#f2efe8','#0d0f12'][i&3];g.globalAlpha=.9;const x=r()*w,l=60+r()*240;g.beginPath();g.moveTo(x,0);g.lineTo(x+l*.4,0);g.lineTo(x+l*.4-70,h);g.lineTo(x-70,h);g.fill()}g.globalAlpha=1;g.fillStyle='#0d0f12';g.fillRect(w*.38,0,w*.25,h);fit('BRIDGE CITY',w*.66,h/2+3,w*.24,70,'#fff');fit('306',w*.1,h/2+3,w*.12,76,'#fff')});
 box('tube',(w,h)=>{fit(SPON[2],6,h/2+2,w-12,52,ink(K.gear))});
 const art=(w,h,dark)=>{const q=g.createLinearGradient(0,0,w,h*.6);q.addColorStop(0,dark?'#101319':g1);q.addColorStop(.55,dark?gd:g2);q.addColorStop(1,dark?'#0c0e12':gd);g.fillStyle=q;g.fillRect(0,0,w,h);for(let i=0;i<9;i++){g.strokeStyle=[g1,g2,'#f3efe6','#0c0d10'][i%4];g.globalAlpha=dark?.5:.85;g.lineWidth=6+r()*26;g.beginPath();const y0=h*(.05+i*.12),am=16+r()*28,fr=1.2+r()*1.6,p0=r()*6;for(let x=-10;x<=w+10;x+=16)g.lineTo(x,y0+Math.sin(x/w*6.28*fr+p0)*am);g.stroke()}g.globalAlpha=1};
 box('base',(w,h)=>{art(w,h,0);g.save();g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=14*k;fit('MEEWASIN X',w*.13,h/2+8,w*.74,200,'#fbf8f0');g.restore();g.globalAlpha=.16;g.strokeStyle='#fff';g.lineWidth=1;for(let i=0;i<90;i++){const x=r()*w,y=r()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+60+r()*200,y+(r()-.5)*14);g.stroke()}});
 box('topd',(w,h)=>{art(w,h,1);fit('SEVEN SUNDAYS',w*.36,h/2+4,w*.28,60,'#f3efe6')});
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.premultiplyAlpha=true;t.anisotropy=8;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;return t}

const C=(v,d)=>{const c=new THREE.Color();c.set(v??d);return c};
export function makeMaterial({kit={},number=7,name='',sport,season,lod,seed=0}){
 const K={top:C(kit.top,0xc8321e),bottom:C(kit.bottom,0x1d2a38),helmet:C(kit.helmet,0xe9e6de),accent:C(kit.accent,0xf2b01e),skin:C(kit.skin,0xb9805c),gear:C(kit.gear,0x1f7f86)};
 const dk=(c,m)=>c.clone().multiplyScalar(m),P=[],M=[],put=(c,r,m,coat,cloth)=>{P.push(new THREE.Vector4(c.r,c.g,c.b,1));M.push(new THREE.Vector4(r,m,coat,cloth))},bk=C(0x15171b);
 const t2=lum(K.top)>.35?dk(K.bottom,1).lerp(bk,.35):dk(K.top,.28).lerp(bk,.25);
 put(K.top,.78,0,0,1);put(t2,.82,0,0,1);put(K.bottom,.8,0,0,1);put(sport==='moto'?K.accent:dk(K.bottom,.42),.72,0,0,1);put(K.helmet,sport==='ski'||sport==='snowboard'?.42:.28,0,sport==='ski'||sport==='snowboard'?.35:1,0);put(sport==='moto'||sport==='driver'||sport==='luge'?K.accent:C(0x191b20),.38,0,.6,0);put(K.accent,.7,0,0,.9);put(K.skin,.52,0,0,0);
 put(C(0x17181b),.86,0,0,.9);put(C(0x101113),.88,0,0,0);put(C(0xb9bdc2),.3,1,0,0);put(C(0xff7a1e),.07,.92,1,0);put(K.gear,.32,.25,.9,0);put(dk(K.gear,.35),.4,.4,.5,0);put(C(0xe6e4dc),.4,0,.2,0);put([C(0x1d130c),C(0x54331a),C(0x0f0d0c),C(0x8a6233)][seed%4],.62,0,0,.35);
 put(C(0xa9774a),.55,0,.25,0);put(C(0x1b1b1d),.97,0,0,0);put(C(0x33363b),.95,0,0,.6);put(C(0xe9e4dc),.12,0,1,0);put(sport==='moto'||sport==='bmx'||sport==='driver'||sport==='luge'?K.accent.clone().lerp(bk,.25):C(0x1c1e23),.76,0,0,.8);
 put({ski:C(0xdedbd2),sbb:bk,mx:C(0xe4e2dc)}[{ski:'ski',moto:'mx',sled:'mx'}[sport]]||(sport==='snowboard'||sport==='foot'?C(0x3a332b):sport==='wake'?dk(K.accent,.5):C(0x22262c)),{ski:.34,moto:.46}[sport]||.8,0,sport==='ski'?.5:0,sport==='ski'||sport==='moto'||sport==='sled'?0:.6);put(sport==='skate'||sport==='bmx'||sport==='foot'?C(0xd9d4c6):C(0x16171a),.85,0,0,0);put(C(0x2a2c30),.2,1,0,0);
 const pal=uniformArray(P,'vec4'),mp=uniformArray(M,'vec4'),tx=textures(),atlas=makeAtlas({number,name,K,sport,size:lod?512:2048,seed});
 const m=lod?new THREE.MeshStandardNodeMaterial():new THREE.MeshPhysicalNodeMaterial(),s=attribute('aSlots','vec4'),pn=attribute('aPanel','vec4'),dc=attribute('aDecal','vec2'),rc=attribute('aRect','vec4'),bp=varying(positionGeometry),bn=varying(normalGeometry);
 const ix=v=>int(v.add(.5)),kind=s.w,isK=k=>step(abs(kind.sub(k)),.25);
 const aa=v=>{const w=fwidth(v).mul(.75).add(.0006);return smoothstep(w.negate(),w,v)},isSkin=isK(4);
 const p1=aa(pn.x),p2=aa(pn.y),c0=pal.element(ix(s.x)).rgb,m0=mp.element(ix(s.x));
 let col=mix(mix(c0,pal.element(ix(s.y)).rgb,p1),pal.element(ix(s.z)).rgb,p2),mt=mix(mix(m0,mp.element(ix(s.y)),p1),mp.element(ix(s.z)),p2);
 const fo=texture(tx.folds,uv().mul(2.1)),fo2=texture(tx.folds,uv().mul(5.3).add(.37)),we=texture(tx.weave,uv().mul(26)),cloth=mt.w,foldA=max(pn.z,0).mul(isSkin.oneMinus());
 // seams, zips and pocket lines are drawn in garment space so they stay sharp
 const ln=(d,w)=>smoothstep(w,w*.35,abs(d));
 const ax=abs(bp.x),jk=isK(1),pk=isK(2),front=step(.02,bn.z);
 const seamP=ln(pn.x.sub(.0035),.0022).mul(jk.add(pk));
 const zip=jk.mul(front).mul(smoothstep(.0075,.006,ax)).mul(step(bp.y,1.565)).mul(sport==='skate'||sport==='climb'||sport==='bmx'||sport==='moto'?0:1);
 const bx=(cx,cy,hw,hh)=>max(abs(ax.sub(cx)).sub(hw),abs(bp.y.sub(cy)).sub(hh));
 const snowy=sport==='ski'||sport==='snowboard'||sport==='sled'||sport==='foot';
 const pocket=snowy?jk.mul(front).mul(ln(bx(.115,.99,.05,.03),.0022).add(ln(bx(.115,1.018,.05,.0005),.004))):float(0);
 const side=jk.mul(ln(bn.z.mul(.12).add(.004),.0022)).mul(step(bp.y,1.36)).mul(step(ax,.24)).add(pk.mul(ln(bp.z.add(.01),.0022)).mul(step(.0,bn.x.mul(bp.x))));
 const seam=(clamp(seamP.add(pocket).add(side.mul(.7)),0,1));
 col=col.mul(seam.mul(.55).oneMinus());
 col=(mix(col,mix(vec3(.012),vec3(.35),step(.5,fract(bp.y.mul(170))).mul(smoothstep(.0045,.003,ax))),zip));mt=(mix(mt,vec4(.4,.6,0,0),zip));
 // graphics
 const ins=step(0,dc.x).mul(step(dc.x,1)).mul(step(0,dc.y)).mul(step(dc.y,1)).mul(step(.001,rc.z.sub(rc.x))),at=texture(atlas,mix(rc.xy,rc.zw,clamp(dc,0,1))),al=at.a.mul(ins);
 const wear=smoothstep(.12,.3,fo2.a);const alw=al.mul(mix(1,mix(.8,1,wear),step(kind,2.5)));col=(col.mul(alw.oneMinus()).add(at.rgb.mul(ins).mul(alw.div(max(al,.001)))));
 // skin: lips, flush, stubble
 const lip=smoothstep(-.001,.0015,pn.z).mul(isSkin),fz=mx_noise_float(bp.mul(260)).mul(.5).add(.5);
 if(sport!=='moto'){col=(mix(col,col.mul(vec3(.82,.52,.5)),lip.mul(.75)));const fl=smoothstep(.05,.0,abs(ax.sub(.045))).mul(smoothstep(.05,.0,abs(bp.y.sub(1.64)))).mul(isSkin).mul(step(1.5,bp.y));col=(mix(col,col.mul(vec3(1.12,.82,.78)),fl.mul(.6)));col=col.mul(mix(float(1),fz.mul(.12).add(.92),isSkin));if(seed%2===0){const sb=smoothstep(1.63,1.6,bp.y).mul(step(1.545,bp.y)).mul(step(.0,bp.z)).mul(isSkin).mul(lip.oneMinus());col=(mix(col,col.mul(vec3(.62,.6,.62)),sb.mul(fz).mul(.55)))}}
 // cloth response: fold shading, grime, fuzz
 const ndv=clamp(dot(normalView,positionViewDirection),0,1),rim=pow(ndv.oneMinus(),3);
 col=col.mul(mix(float(1),fo.b.mul(.5).add(.66).mul(fo2.a.mul(.28).add(.86)),foldA.mul(cloth).min(1)));col=col.mul(mix(1,we.b.mul(.35).add(.8),cloth));
 const low=smoothstep(.95,.05,bp.y),grime=smoothstep(.3,.95,fo.a.mul(.6).add(fo2.a.mul(.25)).add(low.mul(.42))).mul(low.mul(.75).add(.12)).mul(sport==='moto'?.75:sport==='bmx'||sport==='skate'?.42:.2).mul(isSkin.oneMinus()).mul(isK(6).oneMinus());col=(mix(col,sport==='moto'?vec3(.16,.105,.065):vec3(.11,.1,.09),grime.mul(cloth.mul(.7).add(.3)).mul(step(kind,5.5))));
 col=(col.add(col.mul(.9).add(.02).mul(rim).mul(cloth)));
 col=col.mul(pn.w.mul(.55).add(.45));
 let rough=clamp(mt.x.add(fo2.a.sub(.5).mul(mix(.22,.1,cloth))).add(seam.mul(.1)),.04,1);
 // lens: mirrored two-tone coating
 const L=isK(6).mul(step(.5,mt.y)),lt=clamp(ndv.mul(.72).add(bp.y.sub(1.67).mul(5)).add(fo2.a.mul(.08)),0,1);col=(mix(col,mix(mix(vec3(.10,.10,.55),vec3(.62,.05,.22),smoothstep(.1,.42,lt)),vec3(.95,.26,.03),smoothstep(.42,.9,lt)),L));
 // snow caught in the clothing
 const winter=season==='winter'||(season===undefined&&(sport==='ski'||sport==='snowboard'||sport==='sled'));
 if(winter){const fs=texture(tx.folds,uv().mul(13)).a,sn=fo2.a.mul(.62).add(fo.a.mul(.5)).add(fs.mul(.26)).add(bn.y.mul(.3)).add(smoothstep(.6,.05,bp.y).mul(.36)).sub(isK(6).mul(2)).sub(isSkin.mul(2)).sub(step(kind,.5).mul(step(cloth,.1)).mul(.42)),q=smoothstep(1.06,1.34,sn).mul(.9);col=(mix(col,vec3(.82,.87,.94),q));rough=(mix(rough,.9,q));mt=mix(mt,vec4(mt.x,0,0,mt.w),q)}
 m.colorNode=vec4(col,1);m.roughnessNode=rough;m.metalnessNode=mt.y;m.aoNode=pn.w;
 if(!lod){m.clearcoatNode=mt.z.mul(grime.oneMinus());m.clearcoatRoughnessNode=float(.12).add(fo2.a.mul(.08))}
 const n1=fo.rg.mul(2).sub(1).mul(foldA.mul(1.05)).add(fo2.rg.mul(2).sub(1).mul(foldA.mul(.5))).add(we.rg.mul(2).sub(1).mul(cloth.mul(.55)));
 m.normalNode=normalMap(vec3(n1.mul(.5).add(.5),1));m.userData={atlas,K};return m}
