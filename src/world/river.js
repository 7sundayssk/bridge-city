// The South Saskatchewan as a node material: stands in until src/g2/water.js exists. One small tiling ripple map, three scrolling scales, sky reflection, sun glint, weir foam, winter ice.
import * as THREE from 'three';
import {MeshBasicNodeMaterial} from 'three/webgpu';
import {Fn,uniform,texture,positionWorld,cameraPosition,vec2,vec3,float,normalize,length,dot,mix,max,pow,exp,smoothstep,reflect,abs,step,clamp} from 'three/tsl';
let MAP=null;
function ripples(){ // slope x, slope z, height; periodic, so it tiles without a seam
  if(MAP)return MAP;const N=256,W=[],D=new Uint8Array(N*N*4);let s=77;const r=()=>(s=s*16807%2147483647)/2147483647,sx=new Float32Array(N*N),sz=new Float32Array(N*N),h=new Float32Array(N*N);
  for(let i=0;i<34;i++){const k=2+r()*r()*26,a=-.9+(r()-.5)*2.5,x=Math.round(Math.cos(a)*k),z=Math.round(Math.sin(a)*k),l=Math.hypot(x,z);if(l)W.push([x,z,1/Math.pow(l,1.15),r()*6.283])}
  const C=new Float32Array(N),S=new Float32Array(N);for(let i=0;i<N;i++){C[i]=Math.cos(i/N*6.2831853);S[i]=Math.sin(i/N*6.2831853)}
  let m=0,mh=0;for(const[x,z,A,p]of W){const cp=Math.cos(p),sp=Math.sin(p);for(let j=0;j<N;j++)for(let i=0;i<N;i++){const t=((x*i+z*j)%N+N)%N,c=C[t]*cp-S[t]*sp,q=S[t]*cp+C[t]*sp,n=j*N+i;sx[n]+=A*x*c;sz[n]+=A*z*c;h[n]+=A*q}}
  for(let n=0;n<N*N;n++){m=Math.max(m,Math.abs(sx[n]),Math.abs(sz[n]));mh=Math.max(mh,Math.abs(h[n]))}
  for(let n=0;n<N*N;n++){D[n*4]=127.5+127.5*sx[n]/m;D[n*4+1]=127.5+127.5*sz[n]/m;D[n*4+2]=127.5+127.5*h[n]/mh;D[n*4+3]=255}
  const t=MAP=new THREE.DataTexture(D,N,N);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t}
export function riverMaterial(sky,wn){
  const u=sky.u,T=uniform(0),night=uniform(0),sun=uniform(u.uSun.value),zen=uniform(u.uZen.value),hor=uniform(u.uHor.value),glow=uniform(u.uGlow.value),sunC=uniform(u.uSunC.value),map=ripples();
  const m=new MeshBasicNodeMaterial();m.name='river';
  m.colorNode=Fn(()=>{const p=positionWorld.xz,fl=vec2(.62,-.78),V=cameraPosition.sub(positionWorld).toVar(),d=length(V).toVar();V.assign(V.div(d));
    const at=(m,v,x)=>texture(map,p.sub(fl.mul(T.mul(v))).add(x).div(m)),a=at(47,1.1,0).toVar(),b=at(13,1.5,7).toVar(),c=at(3.7,.8,3).toVar(),near=smoothstep(70,4,d);
    const sl=a.xy.sub(.5).mul(.10).add(b.xy.sub(.5).mul(.13)).add(c.xy.sub(.5).mul(near.mul(.16))).toVar(),N=normalize(vec3(sl.x.negate(),1,sl.y.negate())).toVar(),R=reflect(V.negate(),N).toVar();R.y.assign(abs(R.y));
    const F=pow(max(dot(N,V),0).oneMinus(),5).mul(.97).add(.03),s0=mix(hor,zen,pow(smoothstep(0,.75,R.y),.62)),az=max(dot(normalize(R.xz.add(1e-5)),normalize(sun.xz.add(1e-5))),0);
    const s=mix(s0,glow,exp(R.y.mul(-7)).mul(pow(az,3).mul(.75).add(.25)).mul(.5)),amb=dot(mix(hor,zen,.5),vec3(.25,.6,.15));
    const deep=mix(vec3(.10,.15,.125),vec3(.19,.20,.135),at(410,.6,0).z).mul(amb.mul(1.1)),col=mix(deep,s,clamp(F.add(.05),0,1)).toVar();
    col.addAssign(sunC.mul(pow(max(dot(R,sun),0),260).mul(1.6)).mul(step(0,sun.y)).mul(night.oneMinus()));
    const r=p.sub(vec2(1231,-1258)),L=305.6,wd=vec2(298/L,68/L),al=dot(r,wd),ac=dot(r,vec2(wd.y,wd.x.negate())),fo=exp(abs(ac.sub(6)).mul(-.06)).mul(step(-1.5,ac)).mul(step(-4,al)).mul(step(al,L+4)); // the weir: white water just downstream
    col.assign(mix(col,vec3(.93,.95,.94).mul(amb),clamp(fo.mul(at(9,4,0).z.add(at(4,5,2).z).mul(.95).sub(.25)),0,1)));
    if(wn){const ice=at(130,0,11).z.mul(.6).add(at(23,0,5).z.mul(.4)),open=smoothstep(520,60,length(p.sub(vec2(1420,-1330)))),k=smoothstep(.40,.46,ice).mul(open.oneMinus());col.assign(mix(col,mix(vec3(.72,.79,.84),vec3(.90,.93,.96),at(9,0,1).z).mul(amb),k))}
    return col})();
  m.tick=t=>{T.value=t;night.value=u.uNight.value};return m}
