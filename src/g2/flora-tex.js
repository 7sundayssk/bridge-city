// Every plant picture: twigs in leaf (or bare, or under snow), grass tufts and bark, in two array textures: colour + cut-out, and normal xy + light through + hollows.
// The twigs were modelled leaf by leaf and photographed in Blender (tools/blend/flora), packed as assets/flora/<season>.webp (colour) and <season>d.webp (grey planes).
// Bark is computed here at boot, since it has to repeat.
import * as THREE from 'three/webgpu';
import {work} from './pool.js';
export const rnd=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
// layers of the arrays. A twig lies across its tile from the lower left corner to the upper right one
export const Y={elm:0,elm2:1,ash:2,poplar:3,willow:4,crab:5,lilac:6,hedge:7,spruce:8,pine:9,cedar:10,tuft:11,seed:12,boughs:13,barkElm:15,barkAsh:16,barkPale:17,barkSpruce:18,barkPine:19,barkYoung:20};
export const NL=21,BARK0=15,PAGE=15;
// name -> [layer, left, top, share of the layer, metres from the foot of the twig to its tip]. xC = a whole branch of x, for trees across the street
export const TILE={elm:[0,0,0,1,1.12],elm2:[1,0,0,1,1.12],ash:[2,0,0,1,1.30],poplar:[3,0,0,1,1.02],willow:[4,0,0,1,1.18],crab:[5,0,0,1,.75],lilac:[6,0,0,1,.76],hedge:[7,0,0,1,.47],spruce:[8,0,0,1,1.18],pine:[9,0,0,1,1.02],cedar:[10,0,0,1,.64],
  elmC:[13,0,0,.5,2.78],ashC:[13,.5,0,.5,2.46],poplarC:[13,0,.5,.5,2.57],willowC:[13,.5,.5,.5,2.57],crabC:[14,0,0,.5,1.82],lilacC:[14,.5,0,.5,1.60],spruceC:[14,0,.5,.5,2.46],pineC:[14,.5,.5,.5,2.46]};
// Everything in here runs on another core (pool.js) while the game goes on loading: no outside names, only what comes in through the brackets.
async function makePlants({page,data,n,NL,BARK0,PAGE}){
const TAU=Math.PI*2,{sin,cos,min,max,abs,floor,hypot,PI,sqrt,exp}=Math;
const rnd=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const cl=(v,a=0,b=1)=>v<a?a:v>b?b:v;
// ---------- bark: periodic height fields, shaded into colour, normal and cavity
function field(r,w,l){const a=Float32Array.from({length:w*l},r);return(u,v)=>{u=(u%1+1)%1*w;v=(v%1+1)%1*l;const i=floor(u),j=floor(v),x=i%w,z=(i+1)%w,y=j%l*w,b=(j+1)%l*w;let s=u-i,t=v-j;s*=s*(3-2*s);t*=t*(3-2*t);return(a[y+x]*(1-s)+a[y+z]*s)*(1-t)+(a[b+x]*(1-s)+a[b+z]*s)*t}}
function bark(kind,n){
  const r=rnd(911+kind*77),h=new Float32Array(n*n),C=new Float32Array(n*n*3),A=field(r,6,3),B=field(r,14,5),D=field(r,34,9),E=field(r,96,40),F=field(r,180,150),Q=field(r,5,5),P1=field(r,kind?26:19,kind?6:4),P2=field(r,kind?54:44,kind?13:9),P3=field(r,22,17),P4=field(r,150,26);
  const ridge=(x,k,p)=>1-Math.pow(abs(sin(PI*(k*x+p))),.8);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const u=i/n,v=j/n,k=j*n+i;let H,c;const f=F(u,v),e=E(u,v);
    if(kind<2){ // long broken plates between dark furrows, each plate split again and grained along the trunk
      const U=u+.030*(A(u,v)-.5)+.016*(B(u,v)-.5),pn=P1(U,v)*.62+P2(U+.004*(e-.5),v)*.38,br=P3(U,v),k=kind?.45:.47;const pl=cl((pn-k+.085)/.17),pl2=cl((P2(U+.31,v)-.36)/.2),crk=cl((br-.30)/.12);const t=pl*(.62+.38*pl2)*(.72+.28*crk);H=t*.78+.16*P4(U,v)*t+.10*f+.05*e;
      const g=Q(u,v)-.5,lit=cl(.22+t*.62+(P4(U,v)-.5)*.42+(f-.5)*.22),lo=kind?[68,61,51]:[66,57,47],hi=kind?[160,151,134]:[148,135,117];c=lo.map((q,z)=>q+(hi[z]-q)*lit+g*[16,15,10][z]);const li=cl((Q(v,u)*.6+D(u,v)*.5-.72)*4)*pl*.3;c=c.map((q,z)=>q*(1-li)+[150,158,132][z]*li)}
    else if(kind===2){ // aspen: chalky skin, black scars and knots
      H=.62+.12*e+.05*f;const s=D(u,v*1),l=B(v,u);let d=cl((E(u*.25,v)-.66)*5)*cl((D(u,v)-.5)*6);const t=.8+.2*A(u,v);c=[186*t+18*f,184*t+16*f,158*t+14*f];const dk=d*.9;c=c.map((q,z)=>q*(1-dk)+[48,42,36][z]*dk);H-=d*.3}
    else if(kind===3){const s=D(u,v),t=B(u,v),z=cl((abs(E(u*.4,v*.6)-.5)-.04)*9);H=.35+.4*z*(.5+s*.5)+.16*f;c=[74+58*H+22*(t-.5),64+50*H+14*(t-.5),56+44*H]}
    else if(kind===4){const pl=cl((abs(D(u,v)-.5)-.035)*8),t=A(u,v);H=.3+.5*pl+.18*e;c=[112+74*H,72+48*H,44+32*H].map((q,z)=>q*(.86+.2*t)+(f-.5)*18)}
    else{const lz=cl((E(u*.3,v*1.4)-.7)*6);H=.55+.12*e+.10*f-.2*cl((B(u,v)-.62)*5);c=[112+40*H,104+36*H,90+30*H].map(q=>q+(f-.5)*12+lz*24)}
    h[k]=H;C[k*3]=c[0];C[k*3+1]=c[1];C[k*3+2]=c[2]}
  return{h,C}}
  const m=n>>1,col=new Uint8Array(n*n*4*NL).fill(128),nor=new Uint8Array(m*m*4*NL).fill(128);
  // the pages, cut into layers
  const paper=k=>{let c;if(typeof OffscreenCanvas!=='undefined')c=new OffscreenCanvas(k,k);else{c=document.createElement('canvas');c.width=c.height=k}const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';return g};
  if(page&&data){const o={colorSpaceConversion:'none',premultiplyAlpha:'none'},A=await createImageBitmap(page,o),B=await createImageBitmap(data,o),q=A.width/4,h=q/2,gn=paper(n),gm=paper(m),cut=(g,b,x,y,w,k)=>{g.drawImage(b,x,y,w,w,0,0,k,k);return g.getImageData(0,0,k,k).data};
    for(let l=0;l<PAGE;l++){const x=l%4,y=l>>2,o=l*n*n*4,p=l*m*m*4;let d=cut(gn,A,x*q,y*q,q,n);col.set(d,o);d=cut(gn,B,x*q,y*q,q,n);for(let i=0;i<d.length;i+=4)col[o+i+3]=d[i];[[0,0],[1,0],[0,1],[1,1]].forEach(([u,v],c)=>{const d=cut(gm,B,u*A.width/2+x*h,A.width+v*A.width/2+y*h,h,m);for(let i=0;i<d.length;i+=4)nor[p+i+c]=d[i]})}A.close();B.close()}
  for(let b=0;b<6;b++){const{h,C}=bark(b,n),o=(BARK0+b)*n*n*4,p=(BARK0+b)*m*m*4,st=[5.2,4.6,1.6,4,4.5,1.6][b]*n/512;for(let k=0;k<n*n;k++){for(let q=0;q<3;q++)col[o+k*4+q]=cl(C[k*3+q],0,255);col[o+k*4+3]=255}
    const at=(x,y)=>h[((y+n)%n)*n+(x+n)%n];for(let y=0;y<m;y++)for(let x=0;x<m;x++){const X=x*2,Y2=y*2,dx=(at(X-2,Y2)-at(X+2,Y2))*st,dy=(at(X,Y2+2)-at(X,Y2-2))*st*.8,l=1/hypot(dx,dy,1),k=p+(y*m+x)*4;const av=(at(X-6,Y2)+at(X+6,Y2)+at(X,Y2-6)+at(X,Y2+6))/4,ao=cl(.86+(at(X,Y2)-av)*1.6,.25,1);nor[k]=127.5+127.5*dx*l;nor[k+1]=127.5+127.5*dy*l;nor[k+2]=0;nor[k+3]=255*ao}}
  // small linear copies, for painting the far trees: colour weighed by the cut-out and already darkened in the hollows
  const S=64,q=n/S,small=new Float32Array(NL*S*S*4);for(let l=0;l<NL;l++)for(let y=0;y<S;y++)for(let x=0;x<S;x++){let r=0,g=0,b=0,a=0,c=0,w=0;for(let v=0;v<q;v+=2)for(let u=0;u<q;u+=2){const Y2=y*q+v|0,X=x*q+u|0,i=((l*n+Y2)*n+X)*4,k=col[i+3]+1,f=k*(.55+.45*nor[((l*m+(Y2>>1))*m+(X>>1))*4+3]/255);r+=(col[i]/255)**2.2*f;g+=(col[i+1]/255)**2.2*f;b+=(col[i+2]/255)**2.2*f;a+=col[i+3];w+=k;c++}const o=((l*S+y)*S+x)*4;small[o]=r/w;small[o+1]=g/w;small[o+2]=b/w;small[o+3]=a/c/255}
  return{out:{col,nor,small},move:[col.buffer,nor.buffer,small.buffer]}}
export function plantTextures(season,quality){const win=season==='winter',n=quality>1?512:quality?384:256,m=n>>1;
  const T=srgb=>{const t=new THREE.DataArrayTexture(new Uint8Array(4*NL).fill(128),1,1,NL);t.format=THREE.RGBAFormat;t.type=THREE.UnsignedByteType;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=quality>1?8:4;t.needsUpdate=true;return t},col=T(true),nor=T(false);
  const put=(t,d,k)=>{t.dispose();t.image={data:d,width:k,height:k,depth:NL};t.needsUpdate=true;t.onUpdate=()=>{t.image={data:null,width:k,height:k,depth:NL};t.onUpdate=null}}; // once on the graphics card the copy in memory goes
  const get=async f=>{for(let k=0;k<3;k++)try{const r=await fetch('assets/flora/'+f+'.webp');if(r.ok)return r.blob()}catch{}console.warn('plant picture '+f);return null},s=win?'winter':'summer';
  return{col,nor,n,m,win,ready:Promise.all([get(s),get(s+'d')]).then(([page,data])=>work(makePlants,{page,data,n,NL,BARK0,PAGE})).then(r=>{put(col,r.col,n);put(nor,r.nor,m);return r.small})}}
