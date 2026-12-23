// Procedural textures for fx.js: a six-way-lit volumetric puff atlas (real 3D density, self-shadowed from six sides) and a tiling noise.
import * as THREE from 'three/webgpu';
const H=new Float32Array(4096);{let s=1234567;for(let i=0;i<4096;i++){s=(s*1103515245+12345)&0x7fffffff;H[i]=s/0x7fffffff}}
const h3=(x,y,z)=>H[(x*73+y*157+z*1013+((x*y)^(z*7)))&4095];
function n3(x,y,z){const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z);let u=x-X,v=y-Y,w=z-Z;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);
 const a=h3(X,Y,Z),b=h3(X+1,Y,Z),c=h3(X,Y+1,Z),d=h3(X+1,Y+1,Z),e=h3(X,Y,Z+1),f=h3(X+1,Y,Z+1),g=h3(X,Y+1,Z+1),h=h3(X+1,Y+1,Z+1);
 const p=a+(b-a)*u,q=c+(d-c)*u,r=e+(f-e)*u,s=g+(h-g)*u;const m=p+(q-p)*v,n=r+(s-r)*v;return m+(n-m)*w}
export const COLS=4,ROWS=2;
export function puffAtlas(N=96,D=28){
 const W=N*COLS,HH=N*ROWS,A=new Uint8Array(W*HH*4),B=new Uint8Array(W*HH*4),den=new Float32Array(N*N*D),Tv=new Float32Array(N*N*D);
 const acc=new Float32Array(N*N),out=[0,1,2,3,4,5].map(()=>new Float32Array(N*N)),col=new Float32Array(N*Math.max(N,D));
 const NN=N*N,ds=2/N,dz=2/D;
 for(let v=0;v<COLS*ROWS;v++){
  const wisp=v>=4,sig=wisp?5:9,ox=v*17.3+3,oy=v*9.1+5,oz=v*5.7+2,fr=wisp?2.1:2.5;
  for(let k=0;k<D;k++)for(let j=0;j<N;j++)for(let i=0;i<N;i++){
   const x=(i+.5)*ds-1,y=(j+.5)*ds-1,z=(k+.5)*dz-1,r=Math.sqrt(x*x+y*y+z*z*(wisp?1.6:1.05));let d=0;
   if(r<.99){let X=(x*.62+y*.55-z*.56)*fr+ox,Y=(-x*.67+y*.74)*fr+oy,Z=(x*.41+y*.38+z*.83)*fr+oz;const wx=n3(X*.9+7,Y*.9,Z*.9)-.5;X+=wx*1.3;Y-=wx*1.1;
    let f=0,am=.5,F=1;for(let o=0;o<4;o++){const n=n3(X,Y,Z);f+=am*(wisp?n:1-Math.abs(n*2-1));am*=.52;const a=(X*.48+Y*.6-Z*.64)*2.13,b=(-X*.8+Y*.6)*2.13,c=(X*.36+Y*.53+Z*.77)*2.13;X=a+3.1;Y=b+7.7;Z=c+1.9}
    d=wisp?(f-.36)*2.4-r*r*1.15+.12:(1-r*1.42)+(f-.46)*1.25;d*=Math.min(1,(.99-r)*6);d=d<=0?0:Math.min(1,d*(wisp?1.6:3))}
   den[k*NN+j*N+i]=d}
  acc.fill(0);for(let k=D-1;k>=0;k--)for(let p=0;p<NN;p++){const d=den[k*NN+p]*dz*sig;Tv[k*NN+p]=Math.exp(-acc[p]-d*.5)*d;acc[p]+=d}
  for(const o of out)o.fill(0);
  const ls=sig*.62;
  // z: front(4) / back(5)
  acc.fill(0);for(let k=D-1;k>=0;k--)for(let p=0;p<NN;p++){const q=k*NN+p,d=den[q]*dz*ls;acc[p]+=d;out[4][p]+=Math.exp(-acc[p])*Tv[q]}
  acc.fill(0);for(let k=0;k<D;k++)for(let p=0;p<NN;p++){const q=k*NN+p,d=den[q]*dz*ls;acc[p]+=d;out[5][p]+=Math.exp(-acc[p])*Tv[q]}
  for(let k=0;k<D;k++)for(let j=0;j<N;j++){let s=0;for(let i=N-1;i>=0;i--){const q=k*NN+j*N+i;s+=den[q]*ds*ls;out[0][j*N+i]+=Math.exp(-s)*Tv[q]}s=0;for(let i=0;i<N;i++){const q=k*NN+j*N+i;s+=den[q]*ds*ls;out[1][j*N+i]+=Math.exp(-s)*Tv[q]}}
  for(let k=0;k<D;k++)for(let i=0;i<N;i++){let s=0;for(let j=N-1;j>=0;j--){const q=k*NN+j*N+i;s+=den[q]*ds*ls;out[2][j*N+i]+=Math.exp(-s)*Tv[q]}s=0;for(let j=0;j<N;j++){const q=k*NN+j*N+i;s+=den[q]*ds*ls;out[3][j*N+i]+=Math.exp(-s)*Tv[q]}}
  const cx=(v%COLS)*N,cy=(v/COLS|0)*N;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const p=j*N+i;let od=0;for(let k=0;k<D;k++)od+=den[k*NN+p];od*=dz*sig;const a=1-Math.exp(-od);let w=0;for(let k=0;k<D;k++)w+=Tv[k*NN+p];
   const o=((cy+j)*W+cx+i)*4,g=c=>w>1e-4?Math.min(255,out[c][p]/w*255):255;A[o]=g(0);A[o+1]=g(1);A[o+2]=g(2);A[o+3]=g(3);B[o]=g(4);B[o+1]=g(5);B[o+2]=a*255;B[o+3]=255*Math.min(1,od/6)}
 }
 const mk=d=>{const t=new THREE.DataTexture(d,W,HH,THREE.RGBAFormat);t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t};
 return[mk(A),mk(B)]}
export function noiseTex(N=256){ // r billow fbm, g soft fbm, b fine grain, a ridged; tiles
 const d=new Uint8Array(N*N*4),tn=(x,y,p,z)=>{const X=Math.floor(x),Y=Math.floor(y);let u=x-X,v=y-Y;u=u*u*(3-2*u);v=v*v*(3-2*v);const m=q=>((q%p)+p)%p,a=h3(m(X),m(Y),z),b=h3(m(X+1),m(Y),z),c=h3(m(X),m(Y+1),z),e=h3(m(X+1),m(Y+1),z);return a+(b-a)*u+(c-a)*v+(a-b-c+e)*u*v};
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){let b=0,s=0,r=0,a=.5,p=6;for(let o=0;o<5;o++){const x=i/N*p,y=j/N*p,n=tn(x,y,p,o+1),m=tn(x,y,p,o+11);b+=a*(1-Math.abs(n*2-1));s+=a*m;r+=a*Math.abs(m*2-1);a*=.5;p*=2}
  const o=(j*N+i)*4;d[o]=b*255;d[o+1]=s*255;d[o+2]=tn(i/N*96,j/N*96,96,31)*255;d[o+3]=r*255}
 const t=new THREE.DataTexture(d,N,N,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t}
