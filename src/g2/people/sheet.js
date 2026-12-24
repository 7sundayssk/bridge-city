// Textures for people, all made here at first use: `sheet` = garment trims (seams, pockets, stitching, zips) and face make-up maps, `detail` = cloth, denim, skin grain, `grain` = hair noise, `prints` = lettering, badges, photos.
import * as THREE from 'three/webgpu';
import {ENV} from '../env.js';
export const FACES={m:{my:1.6265,mw:.0250,smile:.0034,lip:1,ey:1.6900,ex:.0335,w:.0182,h:.0076},f:{my:1.6270,mw:.0232,smile:.0044,lip:1.50,ey:1.6885,ex:.0338,w:.0200,h:.0098},k:{my:1.6235,mw:.0285,smile:.0086,lip:.85,ey:1.6830,ex:.0355,w:.0219,h:.0112}};
export const TILES=['crew','hoodie','tee','jersey','plaid','jacket','parka','blank','jeans','cargo','joggers','shorts'];
export const COLS=6,TW=1/6,CW=2048,CH=2560,TH=512/CH,FY=2048/CH;
export const TOPR=[.56,.66,.90],LEGR=[.68,.08,.98];                       // width, lowest y, height covered by a tile
const gs=(x,m,s)=>Math.exp(-(((x-m)/s)**2)),ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
const arr=(t,srgb)=>{t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t};
const hash=(x,y,s)=>{let h=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(s|0,1442695041);h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
const vn=(x,y,p,s)=>{const X=Math.floor(x),Y=Math.floor(y);let u=x-X,v=y-Y;u=u*u*(3-2*u);v=v*v*(3-2*v);const m=q=>((q%p)+p)%p,a=hash(m(X),m(Y),s),b=hash(m(X+1),m(Y),s),c=hash(m(X),m(Y+1),s),d=hash(m(X+1),m(Y+1),s);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v};
// cloth grain, 64 mm square each. rg normal, b shade, a roughness change
export const DET={fleece:0,denim:1,nylon:2,rib:3,skin:4,wool:5,leather:6,fold:7};
let _d=null;export function detail(){if(_d)return _d;const S=256,N=8,D=new Uint8Array(S*S*4*N),H=new Float32Array(S*S),{sin,cos,PI,abs,min,max}=Math;
 const fn=[(x,y)=>{const a=x*2*PI/S,b=y*2*PI/S;return(.5+.5*sin(a*44+sin(b*22)*.9))*(.55+.45*cos(b*44))*.7+vn(x/8,y/8,S/8,3)*.5},
  (x,y)=>{const t=((x+y)%4)/4,w=abs(t-.5)*2,s=vn(x/2,y/22*2,S/2,5);return w*.55+s*.45+vn(x/26,y/26,99,6)*.2},
  (x,y)=>{let s=0;for(const[f,k]of[[24,1],[12,.5]]){const n=vn(x/S*f*.5,y/S*f*.5,f*.5,11);s+=(1-abs(n*2-1))**2*k}return s*.8+((x%4<1||y%4<1)?.10:0)},
  (x,y)=>{const t=(x/S*13)%1;return Math.pow(sin(t*PI),.7)*1.7+.12*sin(y*2*PI/S*48)*sin(t*PI)},
  (x,y)=>{let d=9;const f=26,X=x/S*f,Y=y/S*f,a=Math.floor(X),b=Math.floor(Y);for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const p=(a+i+f)%f,q=(b+j+f)%f;d=min(d,Math.hypot(a+i+hash(p,q,1)-X,b+j+hash(p,q,2)-Y))}return min(d,.6)*.9+vn(x/3,y/3,85,7)*.12},
  (x,y)=>{const f=11,X=x/S*f,k=(X%1)*2-1,s=abs(k),v=((y/S*f*1.1+s*.55)%1+1)%1;return(1-Math.pow(abs(v*2-1),2)*.75)*(1-Math.pow(abs(s*2-1),3)*.7)*1.5+vn(x/3,y/3,85,9)*.2},
  (x,y)=>{let d=9,e=9;const f=20,X=x/S*f,Y=y/S*f,a=Math.floor(X),b=Math.floor(Y);for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const p=(a+i+f)%f,q=(b+j+f)%f,r=Math.hypot(a+i+hash(p,q,4)-X,b+j+hash(p,q,5)-Y);if(r<d){e=d;d=r}else e=min(e,r)}return min(1,(e-d)*2.6)*.8},
  (x,y)=>{const u=x/S,v=y/S;let s=0;for(const[f,k,o]of[[4,1,0],[8,.5,9]]){const wx=vn(u*f*.5,v*f*.5,f*.5,20+o)*1.3,wy=vn(u*f*.5,v*f*.5,f*.5,21+o)*1.3,n=vn(u*f+wx,v*f*1+wy,f,22+o);s+=(1-Math.sqrt((n*2-1)**2+.01))*k}return s*5}];
 const K=[1.1,1.3,.8,1.8,.55,1.7,.8,.75];
 for(let l=0;l<N;l++){let m=0;for(let y=0;y<S;y++)for(let x=0;x<S;x++)m+=H[y*S+x]=fn[l](x,y);m/=S*S;for(let y=0;y<S;y++)for(let x=0;x<S;x++){const h=(a,b)=>H[((b+S)%S)*S+(a+S)%S],o=(l*S*S+y*S+x)*4;D[o]=128+max(-127,min(127,(h(x-1,y)-h(x+1,y))*K[l]*90));D[o+1]=128+max(-127,min(127,(h(x,y-1)-h(x,y+1))*K[l]*90));D[o+2]=max(0,min(255,128+(h(x,y)-m)*(l===7?40:110)));D[o+3]=max(0,min(255,128+(m-h(x,y))*60))}}
 const t=new THREE.DataArrayTexture(D,S,S,N);t.format=THREE.RGBAFormat;return _d=arr(t)}
let _g=null;export function grain(){if(_g)return _g;const n=64,D=new Uint8Array(n*n*n);for(let i=0;i<D.length;i++)D[i]=hash(i,i>>7,77)*255;const t=new THREE.Data3DTexture(D,n,n,n);t.format=THREE.RedFormat;t.unpackAlignment=1;t.wrapS=t.wrapT=t.wrapR=THREE.RepeatWrapping;t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return _g=t}
// ---- sheet. painter works in metres: X = to the viewer's right, y up. r = height (128 flat), g = shade (128 none), b = 0 cloth, 128 thread, 255 metal
let _s=null;export function sheet(){if(_s)return _s;const W=CW,H=CH,D=new Uint8Array(W*H*4);for(let i=0;i<D.length;i+=4){D[i]=D[i+1]=D[i+2]=128;D[i+3]=0}
 if(typeof document!=='undefined'){const c=document.createElement('canvas');c.width=2048;c.height=2048;const g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='rgb(128,128,0)';g.fillRect(0,0,2048,2048);TILES.forEach((n,i)=>{for(const back of[0,1])paint(g,n,back,i*2+back)});
  const I=g.getImageData(0,0,2048,2048).data;for(let y=0;y<2048;y++)for(let x=0;x<2048;x++){const s=((2047-y)*2048+x)*4,o=(y*W+x)*4,L=x?s-4:s,R=x<2047?s+4:s,Dn=y?s+8192:s,Up=y<2047?s-8192:s;D[o]=Math.max(0,Math.min(255,128+(I[L]-I[R])*1.5));D[o+1]=Math.max(0,Math.min(255,128+(I[Dn]-I[Up])*1.5));D[o+2]=I[s+1];D[o+3]=I[s+2]}}
 // faces: u = angle round the head 0..pi, v = 1.50..1.84. r lips, g flush, b beard, a scalp
 const DOT=[];for(let i=0,s=7;i<64;i++){const r=()=>(s=s*16807%2147483647)/2147483647,x=.004+r()**.8*.052,y=1.6600+(r()+r()-1)*.017-(x>.03?.002:0);DOT.push([x,y,.00055+r()*.00075,.45+r()*.55])}
 const freck=(X,Y,f)=>{let m=0;if(f&&Y>1.638&&Y<1.682)for(const d of DOT){const e=Math.hypot(X-d[0],Y-d[1]);if(e<.003)m=Math.max(m,d[3]*ss(d[2]*1.5,d[2]*.5,e))}return m};
 grown(D,W);
 ['m','f','k'].forEach((k,i)=>{if(i<2)return;const P=FACES[k],w=680;for(let y=0;y<512;y++)for(let x=0;x<w;x++){const a=x/(w-1)*Math.PI,Y=1.5+y/511*.34,r=.082,X=Math.sin(a)*r*.93,front=Math.cos(a),o=((2048+y)*W+i*w+x)*4,q=X/P.mw,my=P.my+P.smile*Math.min(1.56,q*q)-.0008*gs(X,0,.005),v=Y-my,f=front>0?1:0;
   const up=(.0074*P.lip)*(1-.22*gs(X,0,.0036))*Math.pow(Math.max(0,1-q*q*.93),.55),lo=(.0098*P.lip)*Math.pow(Math.max(0,1-q*q*.95),.6);
   const lip=f*(v>0?ss(up+.0007,up-.0009,v):ss(lo+.0008,lo-.0012,-v))*ss(1.03,.94,q),ey=(X-P.ex)/P.w,ev=(Y-P.ey)/P.h;
   const fl=f*(.75*gs(X,.043,.017)*gs(Y,1.660,.015)+.55*gs(X,0,.013)*gs(Y,1.655,.011)+.35*gs(X,.004,.02)*gs(Y,1.592,.012)+.5*gs(Math.hypot(ey,ev),1.05,.22))+.75*gs(a,1.62,.20)*gs(Y,1.682,.034);
   const line=1.6430+ss(.55,1.15,a)*.030,jaw=ss(1.560,1.580,Y)*ss(line+.006,line-.006,Y)*ss(1.75,1.55,a),mu=gs(Y,P.my+.0125,.0065)*ss(P.mw*1.30,P.mw*.95,X)*f,bald=(1-ss(1.02,.86,q)*ss(.013,.009,Math.abs(v)))*(1-.75*gs(X,.021,.006)*gs(Y,P.my-.016,.008));
   const hf=1.7880-.0065*gs(X,0,.022)-ss(.70,.95,a)*.045,hl=a<1.35?hf:a<1.95?1.722:1.64;
   D[o]=lip*255;D[o+1]=Math.min(1,fl)*255;D[o+2]=(i===2?freck(X,Y,f):Math.max(jaw*bald,mu*bald))*255*.95;D[o+3]=ss(hl-.004,hl+.012,Y)*255}});
 const t=new THREE.DataTexture(D,W,H,THREE.RGBAFormat);arr(t);t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;return _s=t}
// make-up of the grown faces, same layout: u = angle round the head seen from 5 cm behind the face, v = height on the plain head. b also holds the brows and the lash line (above the eyes)
export const GROWN={m:{lip:1.6245,top:1.6354,low:1.6116,mw:.285,ey:1.7012,brow:1.7178,bt:.0055,sub:1.6468,lash:.5},f:{lip:1.6310,top:1.6438,low:1.6168,mw:.258,ey:1.7053,brow:1.7245,bt:.0034,sub:1.6525,lash:1}};
export const lerpAt=(x,X,Y)=>{let i=1;while(i<X.length-1&&x>X[i])i++;const t=Math.min(1,Math.max(0,(x-X[i-1])/(X[i]-X[i-1])));return Y[i-1]+(Y[i]-Y[i-1])*t};
function grown(D,W){const w=680;['m','f'].forEach((k,i)=>{const G=GROWN[k],m=i?0:1;for(let y=0;y<512;y++)for(let x=0;x<w;x++){const a=x/(w-1)*Math.PI,Y=1.5+y/511*.34,o=((2048+y)*W+i*w+x)*4,q=a/G.mw,v=Y-G.lip+.0006*q*q;
   const up=(G.top-G.lip)*(1-.17*gs(a,0,.032))*Math.pow(Math.max(0,1-q*q),.62),lo=(G.lip-G.low)*Math.pow(Math.max(0,1-q*q),.55),lip=q<1.05?(v>0?ss(up+.0010,up-.0012,v):ss(lo+.0012,lo-.0016,-v)):0;
   const e=(a-.365)/.158,ev=Y-G.ey,rim=Math.sqrt(Math.max(0,1-e*e)),t=(a-.140)/(i?.575:.605),yc=G.brow+.0072*Math.sin(Math.PI*Math.min(1,Math.max(0,t)*.80))-.0045*t*t,n1=vn(a*120+Y*900*(t<.25?.5:1.2),Y*700,997,31+i),n2=vn(a*300,Y*2200,997,41+i),th=G.bt*(1-.62*Math.max(0,t))*(t<0?.6:1);
   const brow=ss(1.15,.45,Math.abs(Y-yc)/th)*ss(-.07,.10,t)*ss(1.06,.86,t)*Math.min(1,.62+.75*n1*(.4+n2)),lash=G.lash*Math.max(ss(.0017,.0004,Math.abs(ev-.0058*rim+.0004))*(Math.abs(e)<1.12?1:0)*(.55+.45*ss(-1,1,e)),.35*ss(.0012,.0003,Math.abs(ev+.0050*rim))*(Math.abs(e)<1?1:0));
   const line=lerpAt(a,[0,.35,.60,.9,1.25,1.45,1.62],[G.sub-.0005,G.sub-.001,G.lip+.005,1.650,1.670,1.692,1.705]),low=lerpAt(a,[0,.6,1.2,1.7],[1.548,1.550,1.572,1.610]),mouth=Math.hypot(a/(G.mw+.03),(Y-G.lip+.001)/.0135)-1,nose=Math.hypot(a/.15,(Y-G.sub-.003)/.0055)-1,sp=vn(x*.9,y*1.1,997,51);
   const beard=ss(line+.004,line-.005,Y)*ss(low-.004,low+.010,Y)*ss(1.66,1.52,a)*ss(-.06,.16,mouth)*ss(-.1,.4,nose)*(1-.55*gs(a,.52,.10)*gs(Y,G.lip+.010,.010))*(.62+.5*sp);
   const hl=lerpAt(a,[0,.50,.80,1.02,1.25,1.40,1.60,1.66,2.12,2.24,2.55,3.15],[1.7830,1.7850+.004*m,1.772+.004*m,1.748,1.728,1.700-.006*m,1.700-.006*m,1.7260,1.7260,1.680,1.640,1.634]);
   const fl=.50*gs(a,.52,.17)*gs(Y,G.sub+.016,.015)+.55*gs(a,.03,.13)*gs(Y,G.sub+.014,.009)+.6*gs(a,1.9,.22)*gs(Y,1.690,.028)+.45*gs(a,.365,.2)*gs(Y,G.ey+.001,.010)+.22*gs(a,0,.16)*gs(Y,G.lip-.030,.010);
   D[o]=lip*235;D[o+1]=Math.min(1,fl)*255;D[o+2]=(Y>G.ey-.012?Math.max(brow*1,lash):beard)*255;D[o+3]=ss(hl-.003,hl+.012,Y+(vn(a*90,Y*160,997,61)-.5)*.010)*255}})}
function paint(g,n,back,i){const leg=TILES.indexOf(n)>7,[w,y0,h]=leg?LEGR:TOPR,cx=(i%COLS)*2048/COLS,cy=Math.floor(i/COLS)*512,tw=2048/COLS,sx=tw/w,sy=512/h,X=x=>cx+(x/w+.5)*tw,Y=y=>cy+512-(y-y0)/h*512;
 g.save();g.beginPath();g.rect(cx,cy,tw,512);g.clip();g.lineCap='round';g.lineJoin='round';
 const path=P=>{g.beginPath();P.forEach((p,k)=>p.length>2?g.quadraticCurveTo(X(p[0]),Y(p[1]),X(p[2]),Y(p[3])):k?g.lineTo(X(p[0]),Y(p[1])):g.moveTo(X(p[0]),Y(p[1])))};
 const col=(a,b,c)=>`rgb(${a},${b},${c})`,line=(P,mm,s,dash)=>{path(P);g.lineWidth=mm/1000*sx;g.strokeStyle=s;g.setLineDash(dash?dash.map(q=>q/1000*sx):[]);g.stroke();g.setLineDash([])};
 const seam=(P,mm=3)=>{line(P,mm*2.8,col(140,108,0));line(P,mm,col(84,70,0))},st=(P,d=0)=>line(P,2.3,col(160,124,150),[4.6,2.0]);
 const both=(P,f)=>{f(P);f(P.map(p=>p.map((v,k)=>k%2?v:-v)))},off=(P,dx,dy)=>P.map(p=>p.map((v,k)=>k%2?v+dy:v+dx));
 const blob=(x,y,rx,ry,s)=>{g.save();g.translate(X(x),Y(y));g.scale(rx*sx,ry*sy);const q=g.createRadialGradient(0,0,0,0,0,1);q.addColorStop(0,s);q.addColorStop(1,s.replace(/[\d.]+\)$/,'0)'));g.fillStyle=q;g.fillRect(-1,-1,2,2);g.restore()};
 const dot=(x,y,r,s)=>{g.beginPath();g.arc(X(x),Y(y),r/1000*sx,0,7);g.fillStyle=s;g.fill()},btn=(x,y,r=5.5,m=255)=>{dot(x,y,r+1.6,col(100,78,0));dot(x,y,r,col(190,132,m));dot(x,y,r*.45,col(150,96,m))};
 const patch=(P,s=col(150,126,0))=>{path(P);g.closePath();g.fillStyle=s;g.fill();seam([...P,P[0]],2.2)};
 const cord=(P)=>{line(P,8.5,col(112,92,0));line(P,5.2,col(196,134,128));line(P,1.6,col(220,146,128))};
 if(n==='crew'&&!back){line([[-.026,1.452],[0,1.420],[.026,1.452]],2.6,col(96,92,0));line([[-.026,1.456],[0,1.424],[.026,1.456]],1.8,col(150,122,0),[3,2])}
 if((n==='crew'||n==='hoodie')&&back)seam([[-.15,1.436],[0,1.425,.15,1.436]],2);
 if(n==='tee'||n==='jersey'){const y=n==='tee'?.886:.846;line([[-.27,y],[.27,y]],2,col(104,108,0));st([[-.27,y+.003],[.27,y+.003]]);}
 if(n==='hoodie'&&!back){both([[.030,1.442],[.034,1.36,.028,1.268]],cord);both([[.028,1.270],[.028,1.250]],P=>line(P,6,col(200,128,255)));for(const s of[1,-1]){dot(s*.030,1.447,5.5,col(180,126,255));dot(s*.030,1.447,2.6,col(70,50,0))}
  both([[.127,.985],[.127,1.045],[.074,1.150],[0,1.150]],P=>st(off(P,-.004,-.004)))}
 if(n==='plaid'){st([[-.28,.880],[.28,.880]]);if(back)seam([[-.19,1.372],[0,1.366,.19,1.372]],2.6);else{line([[.0155,.80],[.0155,1.50]],2.6,col(92,84,0));st([[-.013,.80],[-.013,1.5]]);st([[.011,.80],[.011,1.5]]);for(let y=.915;y<1.47;y+=.088)btn(0,y,5.2,200);
   both([[.052,1.350],[.052,1.250],[.090,1.234],[.128,1.250],[.128,1.350]],P=>{patch(P);st(P.map(p=>[p[0]+(p[0]<.09&&p[0]>-.09&&p[0]>0?.004:0),p[1]]))});both([[.050,1.352],[.050,1.322],[.090,1.306],[.130,1.322],[.130,1.352]],P=>patch(P,col(162,130,0)));btn(.090,1.320,4.6,200);btn(-.090,1.320,4.6,200)}}
 if(n==='jacket'){if(back)seam([[-.2,1.385],[.2,1.385]],2.6);else{line([[0,.88],[0,1.52]],13,col(140,108,0));line([[0,.88],[0,1.52]],6.5,col(120,110,255));line([[0,.88],[0,1.52]],6.5,col(230,150,255),[1.8,1.8]);both([[.0085,.88],[.0085,1.52]],P=>seam(P,1.6));both([[.014,.96],[.014,1.52]],st);
   both([[.070,1.130],[.112,1.010]],P=>{line(P,17,col(152,124,0));line(P,2.6,col(70,58,0));both([[.060,1.128],[.102,1.004]],st);});dot(0,1.468,5,col(225,140,255));line([[0,1.464],[0,1.440]],4,col(225,140,255))}}
 if(n==='parka'){if(!back){both([[.027,.70],[.027,1.55]],P=>seam(P,3));st([[-.022,.70],[-.022,1.55]]);for(let y=.80;y<1.46;y+=.105)btn(.004,y,7,255);both([[.060,1.040],[.060,.890],[.172,.890],[.172,1.040]],P=>patch(P,col(158,126,0)));both([[.056,1.046],[.056,.990],[.176,.990],[.176,1.046]],P=>patch(P,col(176,130,0)));btn(.116,1.004,6.5,255);btn(-.116,1.004,6.5,255);
   both([[.062,1.285],[.120,1.262]],P=>line(P,6,col(100,90,255)))}st([[-.28,.782],[.28,.782]])}
 if(leg){const top=n==='jeans'||n==='cargo'?1.006:1.004;for(const s of[1,-1])seam([[s*.012,.905],[s*.110,.10]],2.2);                                  // inseams
  if(n==='jeans'||n==='cargo'){seam([[-.2,top],[.2,top]],2.6);st([[-.2,top-.004],[.2,top-.004]]);st([[-.2,1.038],[.2,1.038]]);for(const x of back?[0,.085,-.085]:[.058,-.058,.125,-.125]){path([[x-.006,1.044],[x+.006,1.044],[x+.006,1.0],[x-.006,1.0]]);g.fillStyle=col(170,128,0);g.fill();seam([[x-.006,1.0],[x-.006,1.044]],1.4);seam([[x+.006,1.0],[x+.006,1.044]],1.4)}
   if(back){seam([[-.17,.972],[0,.944],[.17,.972]],2.4);st([[-.17,.968],[0,.940],[.17,.968]]);seam([[0,.944],[0,.84]],2.4);st([[.004,.944],[.004,.84]]);both([[.034,.930],[.118,.944],[.120,.866],[.078,.838],[.032,.854]],P=>{patch(P,col(146,132,0));const c=[.077,.888];const Q=P.map(p=>[(p[0]-Math.sign(p[0])*c[0])*.93+Math.sign(p[0])*c[0],(p[1]-c[1])*.93+c[1]]);st([...Q,Q[0]]);line([Q[0],Q[1]],1.9,col(150,122,128),[4.2,2.2])});if(n==='jeans')patch([[.060,1.034],[.112,1.034],[.112,.994],[.060,.994]],col(160,96,60));blob(-.10,.52,.07,.05,'rgba(120,108,0,.6)');blob(.10,.52,.07,.05,'rgba(120,108,0,.6)')}
   else{seam([[0,1.004],[0,.905]],2.2);st([[.0275,1.0],[.0290,.93,.0050,.905]]);st([[.0315,1.0],[.0330,.925,.0050,.899]]);both([[.066,1.002],[.074,.952,.158,.944]],P=>{line(P,3,col(72,66,0));st(off(P,.003,-.005));st(off(P,.004,-.010))});btn(0,1.022,7.5,255);
    for(const s of[1,-1]){blob(s*.088,.74,.062,.17,'rgba(128,176,0,.75)');blob(s*.108,.50,.055,.085,'rgba(128,168,0,.65)');for(let k=0;k<4;k++)line([[s*.030,.895-k*.017],[s*.075,.885-k*.026,s*.120,.905-k*.030]],5,'rgba(140,160,0,.35)')}}
   both([[.070,.128],[.175,.128]],P=>{seam(P,1.8);st(off(P,0,-.004))});if(n==='cargo'&&!back)both([[.080,.55],[.150,.545]],P=>seam(P,1.8))}
  else{for(let x=-.2;x<.2;x+=.0052)line([[x,1.012],[x,1.044]],2.2,col(100,98,0));if(back){seam([[0,1.0],[0,.85]],2.2);if(n==='shorts')patch([[.040,.930],[.112,.930],[.112,.848],[.040,.848]])}else{seam([[0,1.0],[0,.90]],2.2);both([[.128,1.0],[.152,.905]],P=>{line(P,3,col(70,62,0));st(off(P,-.006,0))});cord([[.009,1.026],[.022,.96,.014,.895]]);cord([[-.009,1.026],[-.020,.97,-.018,.880]]);cord([[.009,1.026],[0,1.022],[-.009,1.026]])}
   if(n==='shorts')both([[.055,.588],[.215,.580]],P=>{seam(P,1.8);st(off(P,0,-.004))})}}
 g.restore()}
// ---- prints: 32 cells of 512 x 256 on one canvas (a photo takes two, one above the other)
const CELLS=32;let A=null;
export function prints(){if(A)return A.tex;const c=document.createElement('canvas');c.width=c.height=2048;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.premultiplyAlpha=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;A={c,g:c.getContext('2d'),tex:t,use:Array(CELLS).fill(null),tick:0};return t}
export function cell(key,draw,tall=false){prints();for(let i=0;i<CELLS;i++)if(A.use[i]&&A.use[i].key===key&&!A.use[i].low){A.use[i].n++;A.use[i].t=++A.tick;return i}
 let best=-1,bt=1e9;for(let i=0;i<CELLS;i++){const r=i>>2;if(tall&&(r&1))continue;const q=[i,...(tall?[i+4]:[])].map(j=>A.use[j]);if(q.some(u=>u&&u.n>0))continue;const t=Math.max(...q.map(u=>u?u.t:0));if(t<bt){bt=t;best=i}}
 if(best<0)return 255;const x=(best&3)*512,y=(best>>2)*256,h=tall?512:256;A.g.save();A.g.setTransform(1,0,0,1,x,y);A.g.clearRect(0,0,512,h);A.g.beginPath();A.g.rect(0,0,512,h);A.g.clip();draw(A.g,512,h);A.g.restore();A.tex.needsUpdate=true;A.use[best]={key,n:1,t:++A.tick};if(tall)A.use[best+4]={key,n:1,t:A.tick,low:1};return best}
export function free(i){if(i>=CELLS||!A?.use[i])return;const u=A.use[i];u.n=Math.max(0,u.n-1);const v=A.use[i+4];if(v&&v.low&&v.key===u.key)v.n=u.n}
