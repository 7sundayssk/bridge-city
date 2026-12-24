// Scanned material arrays. await loadTextures(quality) once at boot, before the first render; the texture nodes below can be used in materials at any time.
//   alb(uv,layer)  building colour: rgb linear, A = tint mask. Masked pixels average .5 grey, so use tinted(t,colour): the wall then averages exactly `colour`.
//   nrm(uv,layer)  R,G = normal xy (0..1, +y = up the wall / +v), B = roughness, A = ambient occlusion. nEnc(n) gives the vec3 that normalMap() wants.
//   galb / gnrm    same for the ground layers G, but ground colour is the REAL colour (no tint needed) and A = height 0..1 for height blending (snow, puddles in low spots).
//   L.grime masks: r cracks, g streaks running down, b blotch, a fine noise.  G.roadcrack: r cracks, g tar seal, b wear, a blotch.  G.noise: 4 different fbm.
// Files: assets/<set><id>.webp = colour, assets/<set><id>d.webp = data planes, listed in assets/mat.json (see tools/assets.mjs). Missing ones are made by tex-gen.js.
import {work} from './pool.js';
import * as THREE from 'three/webgpu';
import {texture,int,vec3,float,max,mix} from 'three/tsl';
import {L,G,NL,NG,NLN,TILE,GTILE,gen} from './tex-gen.js';
export {L,G,TILE,GTILE};
const mk=(n,srgb)=>{const t=new THREE.DataArrayTexture(new Uint8Array(4*n).fill(128),1,1,n);t.format=THREE.RGBAFormat;t.type=THREE.UnsignedByteType;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t};
export const T={alb:mk(NL,1),nrm:mk(NLN,0),galb:mk(NG,1),gnrm:mk(NG,0),size:1,ready:false};
export const alb=(u,l)=>texture(T.alb,u).depth(int(l)),nrm=(u,l)=>texture(T.nrm,u).depth(int(l)),galb=(u,l)=>texture(T.galb,u).depth(int(l)),gnrm=(u,l)=>texture(T.gnrm,u).depth(int(l));
export const nEnc=n=>{const x=n.x.mul(2).sub(1),y=n.y.mul(2).sub(1);return vec3(n.x,n.y,max(float(.04),float(1).sub(x.mul(x)).sub(y.mul(y))).sqrt().mul(.5).add(.5))};
export const tinted=(t,col)=>t.rgb.mul(mix(vec3(1),vec3(col).mul(2),t.a));
let job=null;
export function loadTextures(quality=2,base='assets/'){return job||(job=load(quality,base))}
async function load(q,base){
  let man=null;try{const r=await fetch(base+'mat.json');if(r.ok&&/json/.test(r.headers.get('content-type')||'json'))man=await r.json()}catch{}
  const S=T.size=man?[256,512,1024][q]:q?512:256,LS=S*S*4,dir=man&&S<1024&&man.small?base+'s/':base;
  const sets=[['L',NL,T.alb,T.nrm,NLN],['G',NG,T.galb,T.gnrm,NG]],jobs=[];
  for(const[s,n,ta,tn,nn]of sets){const A=new Uint8Array(LS*n),N=new Uint8Array(LS*nn);
    for(let i=0;i<n;i++)jobs.push(async()=>{let ok=false;const e=man&&man.layers[s+i];
      if(e)try{await Promise.all([planes(dir+s+i+'.webp',S,e.c,A,i*LS),e.d&&i<nn?planes(dir+s+i+'d.webp',S,e.d,N,i*LS):0]);ok=!!e.d||i>=nn}catch(x){console.warn('texture '+s+i,x)}
      if(!ok){const r=gen(s,i,S);if(!e)A.set(r.a,i*LS);if(i<nn)N.set(r.n,i*LS);await new Promise(r=>setTimeout(r))}});
    for(const[t,d,m]of[[ta,A,n],[tn,N,nn]]){t.image={data:d,width:S,height:S,depth:m};t.anisotropy=q?8:2;t.userData.fill=1}}
  let k=0;await Promise.all(Array.from({length:8},async()=>{while(k<jobs.length)await jobs[k++]()}));
  for(const t of[T.alb,T.nrm,T.galb,T.gnrm]){t.dispose();t.needsUpdate=true;t.onUpdate=()=>{t.image={data:null,width:S,height:S,depth:t.image.depth};t.onUpdate=null}}  // once on the graphics card the CPU copy goes: 440 MB at quality 2
  T.ready=true;return T}
// an image made of planes side by side or stacked: spec = list of [x,y,w,h, channels] in fractions; channels e.g. 'rgb' or one letter meaning "luma goes to that byte"
async function planes(url,S,spec,out,off){const r=await fetch(url);if(!r.ok)throw Error(r.status+' '+url);out.set(await work(unpack,{b:await r.blob(),S,spec}),off)}
// runs on another core (pool.js): no outside names in here
async function unpack({b,S,spec}){const bm=await createImageBitmap(b,{colorSpaceConversion:'none',premultiplyAlpha:'none'}),out=new Uint8Array(S*S*4),me=globalThis;let cx=me.unpackCx;if(!cx||cx.canvas.width!==S){let cv;if(typeof OffscreenCanvas!=='undefined')cv=new OffscreenCanvas(S,S);else{cv=document.createElement('canvas');cv.width=cv.height=S}cx=me.unpackCx=cv.getContext('2d',{willReadFrequently:true});cx.imageSmoothingQuality='high'}
  for(const[x,y,w,h,ch]of spec){cx.drawImage(bm,x*bm.width,y*bm.height,w*bm.width,h*bm.height,0,0,S,S);const d=cx.getImageData(0,0,S,S).data;if(ch==='rgb')for(let i=0;i<d.length;i+=4){out[i]=d[i];out[i+1]=d[i+1];out[i+2]=d[i+2]}else{const c='rgba'.indexOf(ch);for(let i=0;i<d.length;i+=4)out[i+c]=d[i+1]}}
  if(!spec.some(s=>s[4]==='rgb'||s[4]==='a')||(spec.length===1&&spec[0][4]==='rgb'))for(let i=3;i<out.length;i+=4)out[i]=255;bm.close();return{out,move:[out.buffer]}}
