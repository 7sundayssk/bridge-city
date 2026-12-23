// Procedural texture array for everything man-made: one albedo array + one normal/rough/ao array, all layers tileable.
import * as THREE from 'three/webgpu';
import {rng} from '../core/math.js';
export const L={stucco:0,siding:1,brick:2,shingle:3,concrete:4,fence:5,snow:6,asphalt:7,winA:8,winB:9,winC:10,garage:11,door:12,plain:13,stone:14,ribbed:15,crack:16,winFar:17,office:18,tower:19,batten:20,room1:21,room2:22,car:23};
// metres covered by one texture repeat (0 = uv given as 0..1)
export const TILE=[2.4,2,2,2.6,3,2,4,4,0,0,0,0,0,2,2.2,2,9,0,0,0,2.4,0,0,0];
const N=24;let cache=null;
export function cityTextures(quality=2){
  if(cache)return cache;
  const S=quality?512:256,A=new Uint8Array(S*S*4*N),B=new Uint8Array(S*S*4*N),r=rng(77);
  // tileable fbm tables
  const grid=(n,sd)=>{const q=rng(sd),g=new Float32Array(n*n);for(let i=0;i<g.length;i++)g[i]=q();return(u,v)=>{u*=n;v*=n;let i=Math.floor(u),j=Math.floor(v),f=u-i,h=v-j;f=f*f*(3-2*f);h=h*h*(3-2*h);i=((i%n)+n)%n;j=((j%n)+n)%n;const i1=(i+1)%n,j1=(j+1)%n;const a=g[j*n+i],b=g[j*n+i1],c=g[j1*n+i],d=g[j1*n+i1];return a+(b-a)*f+(c-a)*h+(a-b-c+d)*f*h}};
  const T=S,mk=(oct,sd)=>{const f=[];let n=oct[0];for(let i=0;i<oct[1];i++){f.push(grid(n,sd+i));n*=2}const o=new Float32Array(T*T);let mn=9,mx=-9;for(let y=0;y<T;y++)for(let x=0;x<T;x++){let a=.5,s=0;for(const g of f){s+=g(x/T,y/T)*a;a*=.5}o[y*T+x]=s;mn=Math.min(mn,s);mx=Math.max(mx,s)}for(let i=0;i<o.length;i++)o[i]=(o[i]-mn)/(mx-mn);return(u,v)=>o[(((v*T|0)%T+T)%T)*T+(((u*T|0)%T+T)%T)]};
  const big=mk([4,5],1),mid=mk([16,4],21),fine=mk([64,3],41),grit=mk([128,2],61);
  const H=new Float32Array(S*S);const c8=v=>v<0?0:v>1?255:v*255|0;
  // f(u,v,o): v up. set o.r,g,b (srgb 0..1), o.a tint mask, o.h height, o.k rough, o.o ao
  const layer=(id,str,f)=>{const o={r:1,g:1,b:1,a:1,h:0,k:.8,o:1},off=id*S*S*4;for(let y=0;y<S;y++)for(let x=0;x<S;x++){o.r=o.g=o.b=o.a=1;o.h=0;o.k=.8;o.o=1;f((x+.5)/S,(y+.5)/S,o);const i=y*S+x,j=off+i*4;A[j]=c8(o.r);A[j+1]=c8(o.g);A[j+2]=c8(o.b);A[j+3]=c8(o.a);H[i]=o.h;B[j+2]=c8(o.k);B[j+3]=c8(o.o)}
    const s=str*S/512;for(let y=0;y<S;y++)for(let x=0;x<S;x++){const xl=y*S+(x+S-1)%S,xr=y*S+(x+1)%S,yu=((y+1)%S)*S+x,yd=((y+S-1)%S)*S+x;let nx=(H[xl]-H[xr])*s,ny=(H[yd]-H[yu])*s;const l=1/Math.hypot(nx,ny,1),j=off+(y*S+x)*4;B[j]=c8(nx*l*.5+.5);B[j+1]=c8(ny*l*.5+.5)}};
  const g=(o,v)=>{o.r=o.g=o.b=v};const st=(a,b,x)=>{x=(x-a)/(b-a);x=x<0?0:x>1?1:x;return x*x*(3-2*x)};
  const hs=(a,b)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s)};
  layer(L.stucco,2.6,(u,v,o)=>{const n=grit(u,v),m=mid(u,v),b=big(u,v);g(o,.86+.1*(m-.5)+.09*(n-.5)+.08*(b-.5));o.h=n*.7+m*.5;o.k=.92;o.o=.8+.2*n});
  const lap=(rows)=>(u,v,o)=>{const q=v*rows,i=Math.floor(q),f=q-i,j=hs(i,3);const n=fine(u*.25,v*3+j),b=big(u,v);const seam=Math.abs(((u+j)%1)-.5)<.0025?1:0;g(o,.93+.05*(n-.5)+.05*(b-.5)-.4*st(.09,0,f)-.25*seam);o.h=(1-f)*3.2*(f<.05?f/.05:1)+n*.1-seam*.5;o.k=.6+.15*n;o.o=1-.5*st(.86,1,f)*1-.35*st(.08,0,f)};
  layer(L.siding,2.4,lap(13));
  layer(L.brick,4,(u,v,o)=>{const R=26,C=9,q=v*R,i=Math.floor(q),f=q-i,p=u*C+(i&1?.5:0),k=Math.floor(p),e=p-k;const d=Math.min(Math.min(f,1-f)/R,Math.min(e,1-e)/C)*2;const br=st(.004,.0075,d),t=hs(k%C,i),t2=hs(k%C+31,i+7),n=fine(u,v),b=big(u,v);const s=.68+.38*(t-.4)+.16*(n-.5)+.15*(b-.5);const dk=t2>.86?.6:1;o.r=(s*dk)*br+(1-br)*.72;o.g=(s*dk*(.96+.06*t2))*br+(1-br)*.7;o.b=(s*dk*(.93+.1*t2))*br+(1-br)*.66;o.a=br;o.h=br*1.4+n*.5;o.k=.86-.1*t;o.o=.55+.45*br});
  layer(L.shingle,3,(u,v,o)=>{const R=18,C=9,q=v*R,i=Math.floor(q),f=q-i,sh=hs(i,9),p=(u+sh)*C,k=Math.floor(p),e=p-k,t=hs((k%C+C)%C,i),n=grit(u,v),b=big(u,v);const tab=t>.45?1:0;const gap=st(.05,0,Math.min(e,1-e))*(f<.55?1:0);g(o,.64+.3*(t-.5)+.35*(n-.5)+.22*(b-.5)-.35*st(.13,0,f)-.25*gap);o.h=(1-f)*1.1+tab*.5*(f<.5?1:.0)+n*.5-gap;o.k=.93;o.o=1-.45*st(.84,1,f)-.3*gap});
  layer(L.concrete,1.2,(u,v,o)=>{const n=grit(u,v),m=mid(u,v),b=big(u,v);const pit=st(.8,.92,fine(u,v));g(o,.72+.16*(b-.5)+.1*(m-.5)+.09*(n-.5)-.12*pit);o.h=m*.5+n*.3-pit*.7;o.k=.86});
  layer(L.fence,4,(u,v,o)=>{const C=14,p=u*C,k=Math.floor(p),e=p-k,t=hs(k%C,2),gr=mid(u*2+t,v*.12+t),gf=fine(u*2,v*.15+t),gap=st(.045,.0,Math.min(e,1-e));const kn=st(.93,.97,mid(u*1.5+t,v+t));const s=.66+.26*(t-.5)+.26*(gr-.5)+.2*(gf-.5)-.3*kn;o.r=s;o.g=s*.97;o.b=s*.93;if(gap>.1)g(o,s*(1-gap*.8));o.h=gr*.5+gf*.4-gap*3;o.k=.88;o.o=1-.7*gap});
  layer(L.snow,1.5,(u,v,o)=>{const b=big(u,v),m=mid(u,v),n=grit(u,v);const s=.93+.05*(b-.5)+.04*(n-.5);o.r=s*.985;o.g=s*.995;o.b=s*1.02;o.h=b*9+m*1.5+n*.12+fine(u,v)*.35;o.k=.62+.3*n;o.o=1});
  layer(L.asphalt,4,(u,v,o)=>{const n=grit(u,v),f=fine(u,v),b=big(u,v),st1=hs(Math.floor(u*230),Math.floor(v*230));const ag=st1>.9?.28*(st1-.4):0;g(o,.36+.2*(n-.5)+.1*(f-.5)+.12*(b-.5)+ag);o.b*=1.03;o.h=n*1.1+f*.4+ag;o.k=.9-.12*b;o.o=.8+.2*n});
  // windows: curtain layer. a = curtain coverage (0 = see the room)
  const curtain=(kind)=>(u,v,o)=>{let cov=0,s=.9,h=0;
    if(kind===0){const w=.21+.03*Math.sin(v*5),e=Math.min(u,1-u);cov=st(w+.012,w-.012,e);const p=Math.sin(e*120+Math.sin(v*4)*1.2);s=.62+.2*p+.1*(1-e/w);if(v>.9){cov=1;s=.6+.12*Math.sin(u*170)}o.r=s;o.g=s*.94;o.b=s*.84}
    else if(kind===1){const q=v*26,f=q-Math.floor(q);cov=v>.42?(f>.22?1:.35):0;s=.72+.2*f;if(v>.415&&v<.44){cov=1;s=.85}o.r=s;o.g=s*.97;o.b=s*.9}
    else{cov=.0;const e=Math.abs(u-.5);if(e<.34&&v<.2+.09*Math.sin(u*31)+.05*Math.sin(u*77)){cov=1;o.r=.08;o.g=.15;o.b=.06}if(v>.88){cov=.8;g(o,.7)}if(v<.055){cov=1;g(o,.75)}}
    o.a=cov;o.k=.06;o.h=0};
  layer(L.winA,0,curtain(0));layer(L.winB,0,curtain(1));layer(L.winC,0,curtain(2));
  layer(L.garage,3,(u,v,o)=>{const q=v*4,i=Math.floor(q),f=q-i,p=u*4,e=p-Math.floor(p);const jn=st(.035,.012,Math.min(f,1-f));const ix=Math.min(e,1-e)/4*2.2,iy=Math.min(f,1-f)/4;const d=Math.min(ix,iy);const pan=st(.05,.062,d)-st(.075,.095,d)*.75;const n=fine(u,v),b=big(u,v);g(o,.92+.04*(n-.5)-.5*jn-.06*(1-v)*b);if(i===3&&d>.07){const c=.1+.05*b;o.r=c*.8;o.g=c*.95;o.b=c*1.1;o.a=0;o.k=.12}else o.k=.5+.1*n;o.h=-pan*2-jn*3;o.o=1-.5*jn});
  layer(L.door,3,(u,v,o)=>{const p=u*2,e=p-Math.floor(p),rows=[[.08,.42],[.48,.78],[.83,.95]];let pan=0,glass=0;for(let i=0;i<3;i++){const[a,b]=rows[i];const d=Math.min((Math.min(e,1-e)-.14)*.5,Math.min(v-a,b-v)*2.1);if(d>0){pan=Math.max(pan,st(0,.02,d)-st(.03,.05,d)*.7);if(i===2&&d>.015)glass=1}}const n=fine(u*2,v*.3);g(o,.9+.1*(n-.5));o.h=-pan*2.2;o.k=.45;if(glass){o.r=.95;o.g=.75;o.b=.42;o.a=0;o.k=.1}const hx=u-.9,hy=(v-.44)*2.1;if(hx*hx+hy*hy<.0012){o.r=.75;o.g=.62;o.b=.35;o.a=0;o.k=.25;o.h=2}});
  layer(L.plain,1.2,(u,v,o)=>{const n=fine(u,v),b=big(u,v),m=mid(u,v);g(o,.94+.05*(n-.5)+.08*(b-.5));o.h=m*.3;o.k=.5+.25*(b-.5)+.1*n});
  { // ledgestone from jittered rows
    layer(L.stone,6,(u,v,o)=>{const R=12,q=v*R,i=Math.floor(q),f=q-i;const C=4+Math.floor(hs(i,1)*3),p=u*C+hs(i,5),k=Math.floor(p),e=p-k,t=hs((k%C+C)%C,i+20),t2=hs((k%C+C)%C+9,i+3);const d=Math.min(Math.min(f,1-f)/R*1.6,Math.min(e,1-e)/C);const m=st(.003,.014,d),n=mid(u,v),n2=fine(u,v);const s=(.5+.42*(t-.35)+.3*(n-.5)+.18*(n2-.5));o.r=s*(1+.1*t2)*m+(1-m)*.22;o.g=s*m+(1-m)*.21;o.b=s*(.97-.12*t2)*m+(1-m)*.2;o.h=m*(1.5+t*1.6)+n*1.2;o.k=.88;o.o=.4+.6*m})}
  layer(L.ribbed,5,(u,v,o)=>{const p=u*10,e=Math.abs(p-Math.floor(p)-.5)*2,b=big(u,v),n=fine(u,v*.2);const h=st(.35,.6,e);g(o,.86+.08*(b-.5)+.06*(n-.5)-.1*(1-h));o.h=h*2.6;o.k=.45+.2*b;o.o=.75+.25*h});
  { // crack map: r = crack, g = tar seal, b = wear noise
    const pts=[];for(let i=0;i<26;i++)pts.push([r(),r(),r()]);const C=new Float32Array(S*S),Tm=new Float32Array(S*S);
    const draw=(arr,x,y,w,a)=>{const R=Math.ceil(w+1);for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++){const d=Math.hypot(i,j);if(d<w+.7){const k=(((y+j|0)%S+S)%S)*S+(((x+i|0)%S+S)%S);arr[k]=Math.max(arr[k],a*Math.min(1,w+.7-d))}}};
    const walk=(arr,x,y,a,len,w,wob,br)=>{let da=0;for(let i=0;i<len;i++){da=da*.8+(r()-.5)*wob;a+=da*.3;x+=Math.cos(a);y+=Math.sin(a);draw(arr,x,y,w*(.6+.6*r()),1);if(br&&r()<.012)walk(arr,x,y,a+(r()<.5?1:-1)*(.6+r()),len*.35,w*.7,wob,0)}};
    const k=S/512;for(let i=0;i<9;i++)walk(C,r()*S,r()*S,(i&1?0:Math.PI/2)+(r()-.5)*.6,(160+r()*300)*k,.55*k,.5,1);
    for(let i=0;i<4;i++)walk(Tm,r()*S,r()*S,(i&1?0:1.57)+(r()-.5)*.3,(250+r()*250)*k,2.0*k,.35,1);
    layer(L.crack,1,(u,v,o)=>{const i=Math.min(S-1,v*S|0)*S+Math.min(S-1,u*S|0);o.r=C[i];o.g=Tm[i];o.b=mid(u,v)*.6+fine(u,v)*.4;o.a=big(u,v);o.h=-C[i]*2+Tm[i]*.5})}
  layer(L.winFar,1.5,(u,v,o)=>{const e=Math.min(u,1-u),f=Math.min(v,1-v);if(e<.07||f<.09||Math.abs(u-.5)<.025){g(o,.93);o.k=.5;o.h=1}else{const c=st(.24,.22,e);const b=big(u*.3+.1,v*.3);o.r=.07+.05*v+c*.5;o.g=.09+.07*v+c*.46;o.b=.12+.09*v+c*.38;o.a=0;o.k=.1;o.h=0}});
  layer(L.office,2,(u,v,o)=>{const p=u*4,k=Math.floor(p),e=p-k,q=v*2,i=Math.floor(q),f=q-i;const w=e>.1&&e<.9&&f>.3&&f<.85,n=fine(u,v);if(w){const t=hs(k,i),m=Math.abs(e-.5)<.02;const c=.08+.08*t+.1*(f-.3);o.r=c*.9;o.g=c*1.05;o.b=c*1.25;o.a=0;o.k=.1;o.h=0;if(m){g(o,.5);o.k=.4;o.h=1}else if(t>.7){o.r=.55*(f);o.g=.42*f;o.b=.24*f}}else{g(o,.8+.1*(n-.5));o.h=2;o.k=.8}});
  layer(L.tower,1,(u,v,o)=>{const p=u*8,k=Math.floor(p),e=p-k,q=v*8,i=Math.floor(q),f=q-i;if(e>.2&&e<.82&&f>.28&&f<.82){const t=hs(k,i);const c=.13+.14*t;o.r=c*.85;o.g=c;o.b=c*1.2;o.a=.1;o.k=.15;if(t>.8){o.r=.8;o.g=.6;o.b=.32}}else{g(o,.86-.1*st(.3,0,f));o.k=.8}});
  layer(L.batten,3,(u,v,o)=>{const p=u*8,e=p-Math.floor(p),bt=st(.09,.07,Math.abs(e-.5)),n=fine(u*2,v*.2),b=big(u,v);g(o,.9+.08*(n-.5)+.06*(b-.5));o.h=bt*2.2+n*.3;o.k=.68;o.o=1-.3*st(.16,.1,Math.abs(e-.5))*(1-bt)});
  const room=(sd,lx,cr,cg,cb)=>(u,v,o)=>{ // blurred lit living room, seen through parallax
    const wl=st(.24,.26,u)*st(.76,.74,u)*st(.2,.22,v)*st(.8,.78,v);let s=wl?.52:.36;if(v>.78)s=.62;if(v<.22)s=.2;const l=Math.hypot(u-lx,(v-.6)*1.2);const gl=Math.exp(-l*l*22)*1.0+Math.exp(-l*3)*.35;let R=cr*s,G=cg*s,Bb=cb*s;
    if(v<.36&&v>.2&&Math.abs(u-.55)<.17){R*=.35;G*=.35;Bb*=.45}if(Math.abs(u-.62)<.07&&Math.abs(v-.6)<.055){R=.25;G=.3;Bb=.32}if(Math.abs(u-lx)<.008&&v<.55&&v>.22){R*=.3;G*=.3;Bb*=.3}if(Math.abs(u-.36)<.035&&v<.68&&v>.22){R*=.5;G*=.42;Bb*=.35}
    R=R*.55+gl*1.05;G=G*.55+gl*.72;Bb=Bb*.55+gl*.36;const n=1+.1*(mid(u,v)-.5);o.r=R*n;o.g=G*n;o.b=Bb*n;o.k=.1};
  layer(L.room1,0,room(1,.44,.95,.82,.62));layer(L.room2,0,room(2,.63,.62,.7,.72));
  layer(L.car,.6,(u,v,o)=>{const n=grit(u,v);g(o,.97+.03*n);o.h=n*.12;o.k=.36+.05*n});
  const tx=(d,srgb)=>{const t=new THREE.DataArrayTexture(d,S,S,N);t.format=THREE.RGBAFormat;t.type=THREE.UnsignedByteType;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=quality?8:2;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t};
  return cache={alb:tx(A,1),nrm:tx(B,0)};
}
