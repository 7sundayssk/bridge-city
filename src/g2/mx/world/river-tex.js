// CPU-baked data for the river: tileable wave slopes with second moments, foam/noise tile, ice fracture tile, and the river map (depth, shore distance).
import * as THREE from 'three/webgpu';
import {rng} from '../core/math.js';
const half=THREE.DataUtils.toHalfFloat;
function fft(re,im,n,inv){for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
  for(let L=2;L<=n;L<<=1){const a=2*Math.PI/L*(inv?1:-1),wr=Math.cos(a),wi=Math.sin(a);for(let i=0;i<n;i+=L){let cr=1,ci=0;for(let k=0;k<L/2;k++){const p=i+k,q=p+L/2,xr=re[q]*cr-im[q]*ci,xi=re[q]*ci+im[q]*cr;re[q]=re[p]-xr;im[q]=im[p]-xi;re[p]+=xr;im[p]+=xi;const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t}}}}
function fft2(re,im,n){const a=new Float64Array(n),b=new Float64Array(n);for(let y=0;y<n;y++){const o=y*n;fft(re.subarray(o,o+n),im.subarray(o,o+n),n,true)}for(let x=0;x<n;x++){for(let y=0;y<n;y++){a[y]=re[y*n+x];b[y]=im[y*n+x]}fft(a,b,n,true);for(let y=0;y<n;y++){re[y*n+x]=a[y];im[y*n+x]=b[y]}}}
// R,G = slope x,z (rms 1 in total), B,A = slope squared. Averaged by the mip chain, B-R*R is the variance hidden inside a pixel: it becomes roughness.
export function waveTex(n=512){const R=rng(7),re=new Float64Array(n*n),im=new Float64Array(n*n),r2=new Float64Array(n*n),i2=new Float64Array(n*n);const g=()=>Math.sqrt(-2*Math.log(R()+1e-9))*Math.cos(6.28318*R());
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const kx=x<n/2?x:x-n,kz=y<n/2?y:y-n,k=Math.hypot(kx,kz);if(k<3||k>n*.36)continue;const c=kz/k,dir=.22+.78*c*c;const A=Math.pow(k,-2.15)*dir*Math.exp(-Math.pow(k/(n*.2),2))*(1-Math.exp(-Math.pow(k/6,2)));const a=g()*A,b=g()*A,i=y*n+x; // slope spectra: packed so one FFT returns both (sx + i sz)
    // h^ = a+ib ; sx^ = i kx h^ ; sz^ = i kz h^ ; take real parts of two transforms
    re[i]=-kx*b;im[i]=kx*a;r2[i]=-kz*b;i2[i]=kz*a}
  fft2(re,im,n);fft2(r2,i2,n);let v=0;for(let i=0;i<n*n;i++)v+=re[i]*re[i]+r2[i]*r2[i];v=1/Math.sqrt(v/(n*n)/2);
  let lv=new Float32Array(n*n*4);for(let i=0;i<n*n;i++){const a=re[i]*v,b=r2[i]*v;lv[i*4]=a;lv[i*4+1]=b;lv[i*4+2]=a*a;lv[i*4+3]=b*b}
  const mips=[];for(let s=n;;s>>=1){const h=new Uint16Array(s*s*4);for(let i=0;i<h.length;i++)h[i]=half(lv[i]);mips.push({data:h,width:s,height:s});if(s===1)break;const t=s>>1,q=new Float32Array(t*t*4);for(let y=0;y<t;y++)for(let x=0;x<t;x++)for(let c=0;c<4;c++)q[(y*t+x)*4+c]=(lv[(2*y*s+2*x)*4+c]+lv[(2*y*s+2*x+1)*4+c]+lv[((2*y+1)*s+2*x)*4+c]+lv[((2*y+1)*s+2*x+1)*4+c])/4;lv=q}
  const T=new THREE.DataTexture(mips[0].data,n,n,THREE.RGBAFormat,THREE.HalfFloatType);T.mipmaps=mips;T.generateMipmaps=false;return tile(T)}
const tile=(T,an=8)=>{T.wrapS=T.wrapT=THREE.RepeatWrapping;T.minFilter=THREE.LinearMipmapLinearFilter;T.magFilter=THREE.LinearFilter;T.anisotropy=an;T.needsUpdate=true;return T};
// R = foam lace (cell walls), G = soft fbm, B = second fbm, A = fine grain
export function noiseTex(n=512){const R=rng(23),d=new Uint8Array(n*n*4);const F=new Float32Array(n*n);
  const cells=(c,wt)=>{const p=new Float32Array(c*c*2);for(let i=0;i<p.length;i++)p[i]=R();const s=c/n;for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=x*s,v=y*s,a=Math.floor(u),b=Math.floor(v);let f=9,g=9;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const q=(((b+j+c)%c)*c+(a+i+c)%c)*2,e=a+i+p[q]-u,h=b+j+p[q+1]-v,D=e*e+h*h;if(D<f){g=f;f=D}else if(D<g)g=D}F[y*n+x]+=wt*Math.exp(-Math.pow((Math.sqrt(g)-Math.sqrt(f))*4.2,2))}};
  cells(12,.55);cells(29,.4);cells(61,.25);
  const val=(ch,c0,oct)=>{const o=new Float32Array(n*n);let w=1,tot=0;for(let k=0,c=c0;k<oct;k++,c*=2,w*=.52){tot+=w;const p=new Float32Array(c*c);for(let i=0;i<c*c;i++)p[i]=R();for(let y=0;y<n;y++){let v=y*c/n,b=v|0,g=v-b;g=g*g*(3-2*g);const b1=(b+1)%c;for(let x=0;x<n;x++){let u=x*c/n,a=u|0,f=u-a;f=f*f*(3-2*f);const a1=(a+1)%c;o[y*n+x]+=w*((p[b*c+a]*(1-f)+p[b*c+a1]*f)*(1-g)+(p[b1*c+a]*(1-f)+p[b1*c+a1]*f)*g)}}}
    for(let i=0;i<n*n;i++){let q=(o[i]/tot-.5)*1.9+.5;d[i*4+ch]=Math.max(0,Math.min(255,q*255))}};
  val(1,5,6);val(2,7,5);for(let i=0;i<n*n;i++){d[i*4]=Math.min(255,F[i]*215);d[i*4+3]=R()*255}
  const T=new THREE.DataTexture(d,n,n);T.generateMipmaps=true;return tile(T)}
// ice, 40 m tile: R = long fractures, G = hairlines, B = trapped bubbles
export function iceTex(n=1024){const c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d'),R=rng(91);g.fillStyle='#000';g.fillRect(0,0,n,n);g.globalCompositeOperation='lighter';g.lineCap='round';g.lineJoin='round';
  const poly=(p,w,col)=>{g.strokeStyle=col;g.lineWidth=w;let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const q of p){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1])}for(let i=-Math.floor(x1/n);i<=Math.ceil(-x0/n);i++)for(let j=-Math.floor(y1/n);j<=Math.ceil(-y0/n);j++){g.beginPath();p.forEach((q,k)=>k?g.lineTo(q[0]+i*n,q[1]+j*n):g.moveTo(q[0]+i*n,q[1]+j*n));g.stroke()}};
  const crack=(x,y,a,len,w,ch,dep)=>{const p=[[x,y]];let b=(R()-.5)*.012;for(let s=0;s<len;){const st=7+R()*18;b+=(R()-.5)*.02;b*=.9;a+=b+(R()<.12?(R()-.5)*.5:0);x+=Math.cos(a+(R()-.5)*.22)*st;y+=Math.sin(a+(R()-.5)*.22)*st;p.push([x,y]);s+=st;if(dep&&R()<.09)crack(x,y,a+(R()<.5?-1:1)*(.45+R()*.9),len*(.12+R()*.3),w*.6,ch,dep-1)}
    const v=ch==='r'?[1,0]:[0,1];const col=k=>`rgb(${255*v[0]*k|0},${255*v[1]*k|0},0)`;const m=p.length;for(let i=0;i<m-1;i+=6){const t=i/m,k=Math.sin(Math.PI*Math.min(1,t*1.1+.06));poly(p.slice(i,i+7),w*(.45+k*.7),col(.45+.5*k))}};
  for(let i=0;i<5;i++)crack(R()*n,R()*n,R()*6.28,n*(.6+R()*.9),1.5+R()*R()*3,'r',2);for(let i=0;i<40;i++)crack(R()*n,R()*n,R()*6.28,n*(.08+R()*.3),1.1,'g',1);
  for(let k=0;k<13;k++){const cx=R()*n,cy=R()*n,m=10+R()*40;for(let i=0;i<m;i++){const r=(.8+R()*R()*R()*6),x=cx+(R()+R()-1)*75,y=cy+(R()+R()-1)*75;for(const[i2,j2]of[[0,0],[n,0],[-n,0],[0,n],[0,-n]]){g.fillStyle=`rgba(0,0,${150+R()*100|0},.8)`;g.beginPath();g.ellipse(x+i2,y+j2,r,r*(.75+R()*.25),R()*3,0,6.3);g.fill()}}}
  const T=new THREE.CanvasTexture(c);T.colorSpace=THREE.NoColorSpace;return tile(T)}
// R = depth below the surface (m, + is water), G = signed distance to the shore (m, + is water), B = metres across from the mid-channel line
export function riverMap(world){const x0=-690,z0=-1590,c=4,nx=376,nz=826,D=new Float32Array(nx*nz),S=new Float32Array(nx*nz);const wy=world.waterY;for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)D[j*nx+i]=wy-world.base(x0+i*c,z0+j*c);
  // chamfer distance with a sub-cell start from the depth zero crossing
  const run=sg=>{const d=new Float32Array(nx*nz).fill(1e4);for(let j=1;j<nz-1;j++)for(let i=1;i<nx-1;i++){const k=j*nx+i,a=D[k]*sg;if(a<=0){d[k]=0;continue}for(const n of[k-1,k+1,k-nx,k+nx]){const b=D[n]*sg;if(b<=0)d[k]=Math.min(d[k],c*a/(a-b))}}const r2=c*1.4142;
    for(let j=1;j<nz;j++)for(let i=1;i<nx-1;i++){const k=j*nx+i;d[k]=Math.min(d[k],d[k-1]+c,d[k-nx]+c,d[k-nx-1]+r2,d[k-nx+1]+r2)}for(let j=nz-2;j>=0;j--)for(let i=nx-2;i>0;i--){const k=j*nx+i;d[k]=Math.min(d[k],d[k+1]+c,d[k+nx]+c,d[k+nx+1]+r2,d[k+nx-1]+r2)}return d};
  const w=run(1),l=run(-1);const mid=new Float32Array(nz);let pc=null;for(let j=Math.round((60-z0)/c),o=[j,1],k=0;k<2;k++){let y=o[0];const step=k?-1:1;pc=k?mid[o[0]]:60;for(;y>=0&&y<nz;y+=step){let i=Math.max(0,Math.min(nx-1,Math.round((pc-x0)/c)));if(D[y*nx+i]<=0){let b=1;while(b<40&&!(D[y*nx+i-b]>0)&&!(D[y*nx+i+b]>0))b++;i=D[y*nx+i-b]>0?i-b:i+b}let a=i,b=i;while(a>0&&D[y*nx+a]>0)a--;while(b<nx-1&&D[y*nx+b]>0)b++;pc=mid[y]=x0+(a+b)/2*c}}
  for(let q=0;q<6;q++)for(let j=2;j<nz-2;j++)mid[j]=(mid[j-2]+mid[j-1]+mid[j]+mid[j+1]+mid[j+2])/5;
  const h=new Uint16Array(nx*nz*4);const cl=(v,m)=>v>m?m:v<-m?-m:v;for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const k=j*nx+i;S[k]=w[k]>0?Math.min(w[k],400):-l[k];h[k*4]=half(cl(D[k],8));h[k*4+1]=half(cl(S[k],400));h[k*4+2]=half(cl(x0+i*c-mid[j],900));h[k*4+3]=half(1)}
  const T=new THREE.DataTexture(h,nx,nz,THREE.RGBAFormat,THREE.HalfFloatType);T.minFilter=T.magFilter=THREE.LinearFilter;T.generateMipmaps=false;T.needsUpdate=true;
  const at=(x,z)=>{const i=Math.round((x-x0)/c),j=Math.round((z-z0)/c);return i<0||j<0||i>=nx||j>=nz?-99:S[j*nx+i]};
  // 64 m tiles that hold water, for a quick "is any river on screen" test
  const boxes=[];for(let j=0;j<nz-16;j+=16)for(let i=0;i<nx-16;i+=16){let any=false;for(let b=0;b<=16&&!any;b+=2)for(let a=0;a<=16;a+=2)if(D[(j+b)*nx+i+a]>-.1){any=true;break}if(any)boxes.push(new THREE.Box3(new THREE.Vector3(x0+i*c,wy-.1,z0+j*c),new THREE.Vector3(x0+(i+16)*c,wy+.1,z0+(j+16)*c)))}
  return{tex:T,x0,z0,w:nx*c,h:nz*c,c,mid:z=>mid[Math.max(0,Math.min(nz-1,Math.round((z-z0)/c)))],dist:at,boxes}}
