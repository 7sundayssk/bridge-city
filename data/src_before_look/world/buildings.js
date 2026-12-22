import * as THREE from 'three';
import {hash,mulberry,inRing} from '../core/data.js';
import {CORE} from './world.js';
export const facadeUniforms={uNight:{value:0},uSnow:{value:0}};
const GL_HEAD=`
varying vec4 vU;varying vec4 vS;varying vec3 vWN;varying vec3 vWP;uniform float uNight;uniform float uSnow;
float fGlass;vec3 fEmit;float fRough;
float h1(float n){return fract(sin(n*127.1)*43758.5453);}float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float bx(float x,float a,float b){float w=fwidth(x)*.75+1e-4;return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}
float ln(float x,float p,float t){float w=fwidth(x);float f=abs(fract(x/p+.5)-.5)*p;return (1.-smoothstep(t,t+w,f))*(1.-smoothstep(p*.25,p*.6,w));}
vec3 brick(vec3 c,vec2 p){float r=floor(p.y/.085);vec2 q=vec2(p.x/.26+mod(r,2.)*.5,r);float far=smoothstep(.02,.12,fwidth(p.x));float v=h2(floor(q));c*=mix(.82+.34*v,1.,far*.75);float m=max(ln(p.y,.085,.006),ln(p.x+mod(r,2.)*.13,.26,.006));return mix(c,c*1.25+.05,m*.55);}
void win(inout vec3 c,float m,vec2 id,vec2 p,float lit){ // m mask, p 0..1 in window
  if(m<.003)return;float h=h2(id+vS.y*91.);vec3 g=mix(vec3(.075,.095,.115),vec3(.12,.145,.165),h);
  float bl=step(.62,h1(h*17.))*step(1.-.15-.5*h1(h*31.),p.y);g=mix(g,vec3(.42,.40,.36),bl*.6);
  g*=.75+.25*smoothstep(1.,.82,p.y);c=mix(c,g,m);fGlass=max(fGlass,m*(1.-bl*.6));
  float on=step(h1(h*53.),lit);fEmit+=m*on*uNight*mix(vec3(1.,.66,.32),vec3(.62,.74,.9),step(.86,h1(h*7.)))*(.28+.5*h)*(1.-.35*bl);}
void facade(inout vec3 c){
  fGlass=0.;fEmit=vec3(0.);fRough=.9;float s=vS.x,sd=vS.y,fr=vS.z,fh=vS.w;float u=vU.x,v=vU.y,L=vU.z,H=vU.w;
  if(s>7.5&&s<8.5){ // shingles
    float r=floor(v/.17);c*=.86+.2*h2(vec2(floor(u/.3+mod(r,2.)*.5),r));c*=1.-.28*ln(v,.17,.012);c*=.93+.14*h2(floor(vWP.xz*.6));return;}
  if(s>8.5&&s<9.5){c*=.86+.2*h2(floor(vWP.xz*3.))*(1.-smoothstep(.1,.5,fwidth(vWP.x)))+.12*h2(floor(vWP.xz*.23));return;}
  if(s>10.5&&s<11.5){c*=(1.-.3*ln(v,.55,.02))*(1.-.16*ln(u-L*.5,.61,.015));return;}
  if(s>11.5){float r=floor(v/.16);vec2 q=vec2(u/.34+mod(r,2.)*.5,r);c*=.7+.6*h2(floor(q))*(1.-smoothstep(.05,.3,fwidth(u)));c*=1.-.4*max(ln(v,.16,.012),ln(u+mod(r,2.)*.17,.34,.012));return;}
  if(s>9.5)return;
  float nf=max(1.,floor((H-.5)/fh+.35));float fl=floor(v/fh),fv=v-fl*fh;if(fl>=nf){fl=nf;fv=-9.;}
  float cw=s<.5?3.3:s<1.5?9.:s<2.5?3.6:s<3.5?3.:s<4.5?(sd<.45?1.6:3.2):s<5.5?3.8:s<6.5?2.6:5.2;
  float n=max(1.,floor(L/cw+.25)),w=L/n,ci=floor(u/w),cu=u-ci*w;vec2 id=vec2(ci+floor(vWN.x*7.)*13.+floor(vWN.z*5.)*3.,fl+sd*77.);
  if(s<.5){
    c*=1.-.2*ln(v,.17,.012);if(v<.42){c=vec3(.5,.49,.46)*(.9+.2*h2(floor(vec2(u,v)*8.)));}
    float ww=clamp(w*.42,.8,1.7);float a=(w-ww)*.5;float mid=floor(n*.5);bool door=fr>.5&&fl<.5&&ci==mid;
    if(L>2.6&&!door&&fv>-1.&&h1(ci*3.1+fl*7.+sd*19.)>.13){float t=bx(cu,a-.12,a+ww+.12)*bx(fv,.93,2.36);c=mix(c,vec3(.86,.85,.82),t);float m=bx(cu,a,a+ww)*bx(fv,1.05,2.24);m*=1.-bx(cu,a+ww*.5-.03,a+ww*.5+.03);win(c,m,id,vec2((cu-a)/ww,(fv-1.05)/1.2),.42);}
    if(door&&L>2.){float t=bx(cu,w*.5-.62,w*.5+.62)*bx(v,.35,2.66);c=mix(c,vec3(.88,.87,.84),t);float dk=h1(sd*3.);vec3 dc=dk<.2?vec3(.6,.59,.55):dk<.42?vec3(.045):dk<.56?vec3(.26,.035,.03):dk<.68?vec3(.04,.075,.15):dk<.8?vec3(.05,.11,.075):dk<.92?vec3(.2,.105,.05):vec3(.24,.25,.26);float m=bx(cu,w*.5-.48,w*.5+.48)*bx(v,.4,2.52);c=mix(c,dc,m);float gm=bx(cu,w*.5-.26,w*.5+.26)*bx(v,1.7,2.3);win(c,gm,id,vec2(.5),.7);}
  }else if(s<1.5){
    c*=1.-.18*ln(v,.17,.012);if(fr>.5&&L>2.6){float dw=min(L-.7,L>5.?4.9:2.6)*.5;float m=bx(u,L*.5-dw,L*.5+dw)*bx(v,.02,2.2);vec3 d=vec3(.83,.82,.79)*(1.-.22*ln(v,.55,.02))*(1.-.12*ln(u-L*.5,.61,.015));c=mix(c,d,m);}
  }else if(s<2.5){
    c=brick(c,vec2(u,v));if(v<.6)c=mix(c,vec3(.55,.54,.51),.8);c=mix(c,vec3(.72,.70,.65),bx(fv,fh-.28,fh)*.55*step(.5,h1(sd*4.)));
    bool bal=mod(ci,3.)==1.&&fl>.5;if(fv>-1.){float ww=min(w*.62,2.3),a=(w-ww)*.5;float lo=bal?.12:.95;float t=bx(cu,a-.08,a+ww+.08)*bx(fv,lo-.1,2.42);c=mix(c,vec3(.8,.79,.76),t);float m=bx(cu,a,a+ww)*bx(fv,lo,2.34);m*=1.-bx(cu,a+ww*.5-.035,a+ww*.5+.035);win(c,m,id,vec2((cu-a)/ww,(fv-lo)/(2.34-lo)),.5);if(bal){float r=bx(cu,a-.25,a+ww+.25)*bx(fv,.05,1.08);c=mix(c,vec3(.24,.24,.25),r*(.35+.65*max(ln(cu,.13,.018),bx(fv,1.,1.08))));fGlass*=1.-r*.6;}}
    if(fr>.5&&v<2.7&&abs(u-L*.5)<1.5){float m=bx(u,L*.5-1.2,L*.5+1.2)*bx(v,.05,2.5);m*=1.-ln(u-L*.5,1.2,.05);win(c,m,id,vec2(.5),1.);}
  }else if(s<3.5){
    vec3 b=c;c=h1(sd*11.)<.72?brick(c,vec2(u,v)):c*(.94+.1*h2(floor(vec2(u,v)*3.)));
    if(v<3.75&&fr>.2&&L>3.){ // storefront with parallax interior
      float shop=floor(ci/3.);float sg=h1(shop*7.7+sd*31.);float pier=1.-bx(cu,.16,w-.16);c=mix(c,b*.8,.4);float gl=(1.-pier)*bx(v,.42,2.95);float dr=0.;if(ci==floor(n*.5)){gl=(1.-pier)*bx(v,.08,2.95);dr=ln(cu-w*.5,w*.5-.2,.05);}gl*=1.-bx(v,2.28,2.34);
      vec3 V=normalize(vWP-cameraPosition);vec3 Tn=normalize(vec3(-vWN.z,0.,vWN.x));float dn=max(.12,-dot(V,vWN));float dz=2.6;float iu=u+dot(V,Tn)/dn*dz,iv=v+V.y/dn*dz;vec3 in0;
      if(iv<.05){float k=(v-.05)/max(.001,v-iv);in0=vec3(.36,.31,.25)*(1.1-k*.5);}else if(iv>3.){in0=vec3(.44,.42,.38);}else{float ds=h1(floor(iu/1.9)+sg*13.);float sh=1.-smoothstep(.28,.42,length(vec2(fract(iu/1.9)-.5,(iv-1.05)*.42+.0*ds)));vec3 mer=mix(vec3(.5,.42,.33),.2+.5*vec3(h1(ds*5.),h1(ds*7.),h1(ds*11.)),.45);in0=mix(vec3(.235,.205,.17),vec3(.33,.29,.24),smoothstep(0.,3.,iv));in0=mix(in0,mer,sh*step(.35,ds)*step(.35,iv));in0+=vec3(.9,.72,.45)*exp(-20.*pow(length(vec2(fract(iu/2.4)-.5,(iv-2.72)*.8)),2.))*.55;}
      float day=mix(.40,1.,uNight);vec3 gc=in0*day;c=mix(c,vec3(.13,.13,.14),(1.-pier)*bx(v,.05,3.));c=mix(c,gc,gl*(1.-dr));fGlass=max(fGlass,gl*.55);fEmit+=in0*gl*uNight*1.25;
      float sb=bx(v,3.02,3.7);vec3 bc=mix(vec3(h1(sg*2.3),h1(sg*4.7),h1(sg*8.9)),vec3(h1(sg*3.3)),.55);c=mix(c,.07+.42*bc*bc,sb);if(sg>.62)c=mix(c,c*.78,step(.5,fract(u*2.2))*bx(v,2.62,3.02));
    }else if(fv>-1.&&fl>-.5&&L>2.4){float ww=w*.46,a=(w-ww)*.5;float t=bx(cu,a-.1,a+ww+.1)*max(bx(fv,.72,.86),bx(fv,2.45,2.68));c=mix(c,vec3(.74,.71,.64),t);float m=bx(cu,a,a+ww)*bx(fv,.86,2.45);m*=1.-bx(fv,1.62,1.68);win(c,m,id,vec2((cu-a)/ww,(fv-.86)/1.6),.34);}
    float co=bx(v,H-.75,H-.1);c=mix(c,vec3(.68,.65,.58),co*.75);c*=1.-.35*bx(v,H-.84,H-.72);
  }else if(s<4.5){
    if(sd<.45){float mu=ln(cu,w,.04);float sp=bx(fv,.0,.85);vec3 g=c;win(g,1.,id,vec2(cu/w,.2),.36);c=mix(g,c*.34,sp*.45);c=mix(c,vec3(.32,.34,.36),max(mu,ln(v,fh,.05))*.8);fGlass*=1.-max(mu,0.)*.6;}
    else if(sd<.75){float m=bx(fv,.95,2.55);c*=.92+.12*h2(floor(vec2(u/w*2.,fl)));vec3 g=c;if(m>0.&&fv>-1.)win(g,m,id,vec2(cu/w,(fv-.95)/1.6),.4);g=mix(g,vec3(.2),m*ln(cu,w,.03));c=g;}
    else{c=mix(c,c*.88,bx(cu,0.,.18)+bx(cu,w-.18,w));float m=bx(cu,w*.2,w*.8)*bx(fv,.8,2.6);if(fv>-1.)win(c,m,id,vec2(cu/w,(fv-.8)/1.8),.4);}
    if(v<3.9&&L>5.){float m=bx(cu,.1,w-.1)*bx(v,.15,3.4);vec3 g=vec3(.12,.14,.16);win(g,1.,vec2(ci,99.),vec2(.5,.4),.95);c=mix(c,g,m);}
    if(v>H-1.1)c*=.8;
  }else if(s<5.5){c=brick(c,vec2(u,v));if(v<.9)c=mix(c,vec3(.62,.6,.55),.8);float x=cu-w*.5;float top=H*.72;float r=min(w*.24,1.);float arch=v<top?1.-smoothstep(r-.03,r+.03,abs(x)):1.-smoothstep(r-.03,r+.03,length(vec2(x,(v-top)*.62)));float m=arch*smoothstep(1.3,1.36,v);if(L>4.){vec3 g=vec3(.15)+.4*vec3(h2(floor(vec2(x,v)*3.4)),h2(floor(vec2(x,v)*3.4)+5.),h2(floor(vec2(x,v)*3.4)+9.))*vec3(.7,.5,.9);float o=v<top?abs(x):length(vec2(x,(v-top)*.62));c=mix(c,vec3(.72,.69,.62),(1.-smoothstep(r+.16,r+.2,o))*step(1.15,v));c=mix(c,g,m);fGlass=m*.4;fEmit+=g*m*uNight*1.1;}
  }else if(s<6.5){c=h1(sd*3.)<.5?brick(c,vec2(u,v)):c*(1.-.12*ln(v,1.2,.012)-.12*ln(u,1.6,.012));if(fv>-1.&&L>3.){float m=bx(fv,.9,2.6)*bx(cu,.14,w-.14);c=mix(c,vec3(.62,.62,.6),bx(fv,.8,2.7)*.35);win(c,m*(1.-bx(fv,1.9,1.95)),id,vec2(cu/w,(fv-.9)/1.7),.32);}
  }else{c*=1.-.16*ln(u,.3,.03);if(v<.5)c*=.75;if(fr>.5&&L>7.){if(mod(ci,2.)==0.){float m=bx(cu,w*.14,w*.86)*bx(v,.05,min(3.6,H-1.));vec3 d=mix(vec3(.7,.7,.68),vec3(.35,.4,.45),h1(sd+ci));c=mix(c,d*(1.-.2*ln(v,.5,.02)),m);}else{float m=bx(cu,w*.18,w*.82)*bx(v,.7,2.7)*(1.-ln(cu-w*.18,w*.32,.03));win(c,m,id,vec2(.5),.8);}}}
  c*=.72+.28*smoothstep(0.,2.4,v);
}`;
export function facadeMaterial(){
  const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,metalness:0,side:THREE.DoubleSide,envMapIntensity:1});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,facadeUniforms);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aU;attribute vec4 aS;varying vec4 vU;varying vec4 vS;varying vec3 vWN;varying vec3 vWP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvU=aU;vS=aS;vWN=normal;vWP=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+GL_HEAD)
     .replace('#include <color_fragment>','#include <color_fragment>\nfacade(diffuseColor.rgb);if(uSnow>.5&&vWN.y>.35){diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.91,.95),.93);fGlass=0.;}')
     .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness,.07,fGlass);')
     .replace('#include <metalnessmap_fragment>','float metalnessFactor=fGlass*.62;')
     .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=fEmit*1.15;')
     // metal tint: let glass reflect the sky
     .replace('#include <lights_physical_fragment>','diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.6+vec3(.34,.38,.42),fGlass*.62);\n#include <lights_physical_fragment>')};
  return m}
const C=h=>{const c=new THREE.Color(h);return[c.r,c.g,c.b]};
const SID=['#e9ecec','#e8e6e0','#e8e3d6','#d9d2c0','#c8cdc9','#b7c2c4','#9fb0b3','#8ea08c','#c9b48f','#a8906c','#7f8b93','#e9e6df','#b5a595','#9c5b48','#6f7f6d','#d8c9a5','#5f6e7c','#efeee9'].map(C);
const BRK=['#6b4a3a','#7c4a38','#9a5a42','#b5824a','#8a5c48','#5e3f34','#b99a78','#a58c72'].map(C);
const COM=['#b7ab98','#9b8f80','#c9c1b1','#8b8d8e','#a79a87','#d5cfc2','#77706a'].map(C);
const GLS=['#8fa3ad','#a9b3b5','#7c8c93','#b8b4aa','#c4bfb3','#99938a'].map(C);
const ROOF=['#4a4643','#5b524b','#3f4245','#6b5a4c','#54504e','#4c3f39','#61666a'].map(C);
const TRIM=C('#e6e2d8'),GRV=['#8b877f','#77746e','#9b968c','#6a6865'].map(C),MET=C('#9da1a3');
class Buf{constructor(){this.p=[];this.n=[];this.c=[];this.u=[];this.s=[];this.i=[]}
  v(x,y,z,nx,ny,nz,c,u,s){this.p.push(x,y,z);this.n.push(nx,ny,nz);this.c.push(c[0],c[1],c[2]);this.u.push(u[0],u[1],u[2],u[3]);this.s.push(s[0],s[1],s[2],s[3]);return this.p.length/3-1}
  quad(a,b,c,d,col,s,U){ // a,b bottom; c,d top (a->b->c->d ccw seen from outside)
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=d[0]-a[0],vy=d[1]-a[1],vz=d[2]-a[2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;const L=Math.hypot(ux,uy,uz),H=Math.hypot(vx,vy,vz);const q=U||[[0,0,L,H],[L,0,L,H],[L,H,L,H],[0,H,L,H]];
    const k=this.v(...a,nx,ny,nz,col,q[0],s);this.v(...b,nx,ny,nz,col,q[1],s);this.v(...c,nx,ny,nz,col,q[2],s);this.v(...d,nx,ny,nz,col,q[3],s);this.i.push(k,k+1,k+2,k,k+2,k+3)}
  tri(a,b,c,col,s,U){const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;const q=U||[[0,0,1,1],[1,0,1,1],[1,1,1,1]];const k=this.v(...a,nx,ny,nz,col,q[0],s);this.v(...b,nx,ny,nz,col,q[1],s);this.v(...c,nx,ny,nz,col,q[2],s);this.i.push(k,k+1,k+2)}
  box(cx,y0,cz,w,h,d,ax,az,col,s=PL,rcol){ // ax,az = unit axis of width; box axis-aligned in that frame
    const bx=-az,bz=ax,W=w/2,D=d/2;const P=(a,b,y)=>[cx+ax*a+bx*b,y,cz+az*a+bz*b];const y1=y0+h;
    const q=[[-W,-D],[W,-D],[W,D],[-W,D]];for(let i=0;i<4;i++){const a=q[(i+1)%4],b=q[i];this.quad(P(a[0],a[1],y0),P(b[0],b[1],y0),P(b[0],b[1],y1),P(a[0],a[1],y1),col,s)}
    this.quad(P(-W,D,y1),P(W,D,y1),P(W,-D,y1),P(-W,-D,y1),rcol||col,PL)}
  geo(){const g=new THREE.BufferGeometry(),n=this.p.length/3,N=new Int8Array(n*4),K=new Uint16Array(n*4);for(let i=0;i<n;i++){for(let j=0;j<3;j++){N[i*4+j]=Math.round(this.n[i*3+j]*127);K[i*4+j]=Math.min(65535,this.c[i*3+j]*65535+.5)}K[i*4+3]=65535}
    const set=(k,a)=>g.setAttribute(k,a);set('position',new THREE.BufferAttribute(new Float32Array(this.p),3));set('normal',new THREE.BufferAttribute(N,4,true));set('color',new THREE.BufferAttribute(K,4,true));set('aU',new THREE.BufferAttribute(new Float32Array(this.u),4));set('aS',new THREE.BufferAttribute(new Float32Array(this.s),4));g.setIndex(n>65535?new THREE.Uint32BufferAttribute(this.i,1):new THREE.Uint16BufferAttribute(this.i,1));g.computeBoundingSphere();return g}}
const PL=[10,0,0,3];
function obb(r){let best=null;for(let i=0,j=r.length-1;i<r.length;j=i++){const dx=r[i][0]-r[j][0],dz=r[i][1]-r[j][1],l=Math.hypot(dx,dz);if(l<1)continue;const ax=dx/l,az=dz/l;let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const p of r){const u=p[0]*ax+p[1]*az,v=-p[0]*az+p[1]*ax;if(u<a)a=u;if(u>b)b=u;if(v<c)c=v;if(v>d)d=v}const A=(b-a)*(d-c);if(!best||A<best.A-.01)best={A,ax,az,a,b,c,d}}if(!best)return null;const o=best;let w=o.b-o.a,dd=o.d-o.c,u=(o.a+o.b)/2,v=(o.c+o.d)/2;let ax=o.ax,az=o.az;const cx=u*ax-v*az,cz=u*az+v*ax;if(dd>w){[w,dd]=[dd,w];[ax,az]=[-az,ax]}return{cx,cz,w,d:dd,ax,az,A:o.A}}
const area=r=>{let s=0;for(let i=0,j=r.length-1;i<r.length;j=i++)s+=r[j][0]*r[i][1]-r[i][0]*r[j][1];return s/2};
const CH=224;
export class Buildings{
  constructor(world,opt,heroIds){
    this.w=world;this.group=new THREE.Group();this.group.name='buildings';this.mat=facadeMaterial();facadeUniforms.uSnow.value=opt.season==='winter'?1:0;
    const q=opt.quality;this.Rn=q==='low'?230:q==='high'?560:400;this.Rf=q==='low'?1900:3200;this.chunks=new Map();this.signMats=new Set();this.night=0;this.at=[1e9,1e9];this.todo=true;
    for(const b of world.d.bld){if(heroIds.has(b.id)){b.hero=true;continue}if(b.skip)continue;const c=this.chunk((b.box[0]+b.box[1])/2,(b.box[2]+b.box[3])/2);c.list.push(b);if(b.h>30)c.tall=true}
    this.shops()}
  chunk(x,z,make=true){const i=Math.floor(x/CH),j=Math.floor(z/CH),k=i+','+j;let c=this.chunks.get(k);if(!c&&make)this.chunks.set(k,c={x:i*CH,z:j*CH,list:[],aw:[],signs:[],near:null,far:null,sign:null,tall:false});return c}
  build(c,lo){this.lo=lo;const B=new Buf();for(const b of c.list)this.make(B,b,(b.box[0]+b.box[1])/2,(b.box[2]+b.box[3])/2);if(!lo)for(const f of c.aw)f(B);const m=new THREE.Mesh(B.geo(),this.mat);m.castShadow=!lo;m.receiveShadow=true;m.matrixAutoUpdate=false;this.group.add(m);return m}
  free(m){if(!m)return null;this.group.remove(m);m.geometry.dispose();if(m.userData.own){this.signMats.delete(m.material);m.material.map.dispose();m.material.dispose()}return null}
  stream(x,z,burst=1){ // full detail close by, plain shells to the haze, nothing beyond it
    if(!this.todo&&Math.hypot(x-this.at[0],z-this.at[1])<18)return;this.at=[x,z];const N=[],F=[];
    for(const c of this.chunks.values()){const D=Math.hypot(Math.max(c.x-x,0,x-c.x-CH),Math.max(c.z-z,0,z-c.z-CH)),R=c.tall?5000:this.Rf;
      if(D<this.Rn){if(!c.near)N.push([D,c])}else if(c.near&&D>this.Rn+90){if(!c.far)F.push([0,c]);else{c.near=this.free(c.near);c.sign=this.free(c.sign);c.far.visible=true}}
      if(D<R){if(!c.far&&!c.near&&D>=this.Rn*.6)F.push([D,c])}else if(D>R+300&&c.far)c.far=this.free(c.far)}
    N.sort((a,b)=>a[0]-b[0]);F.sort((a,b)=>a[0]-b[0]);const T=performance.now(),lim=burst>4?1e9:3.5;let n=0;
    for(const[,c]of N){if(n&&performance.now()-T>lim)break;c.near=this.build(c,false);if(c.signs.length)c.sign=this.signMesh(c.signs);if(c.far)c.far.visible=false;n++}
    for(const[,c]of F){if(n&&performance.now()-T>lim)break;c.far=this.build(c,true);c.far.visible=!c.near;n++}
    this.todo=n<N.length+F.length||F.some(f=>f[0]===0)}
  dispose(){for(const c of this.chunks.values()){this.free(c.near);this.free(c.far);this.free(c.sign)}this.chunks.clear();this.mat.dispose()}
  make(B,b,cx,cz){
    const r=b.ring,sd=hash(b.i*7+3),h2=hash(b.i*13+5),h3=hash(b.i*29+11);const y0=b.y0,base=b.lo-1.6;const core=inRing(cx,cz,CORE);const ar=Math.abs(area(r));
    let col,fh=3.25,st=b.k;if(b.k===0)col=b.er>1?NEW[b.er][h2*NEW[b.er].length|0]:h3<(b.er?.3:.13)?BRK[h2*BRK.length|0]:SID[h2*SID.length|0],fh=2.8;else if(b.k===1)col=SID[h2*SID.length|0],fh=3;else if(b.k===2)col=h3<.7?BRK[h2*BRK.length|0]:COM[h2*COM.length|0],fh=2.95;else if(b.k===3)col=h3<.55?BRK[h2*BRK.length|0]:COM[h2*COM.length|0],fh=b.h<4.6?b.h-.6:3.7;else if(b.k===4)col=GLS[h2*GLS.length|0],fh=3.5;else if(b.k===5)col=BRK[h2*BRK.length|0],fh=4;else if(b.k===6)col=h3<.5?BRK[(h2*3|0)+3]:COM[h2*COM.length|0],fh=3.6;else col=COM[h2*COM.length|0],fh=4;
    if(b.k===2&&b.h>24)st=h3<.5?2:4;
    const pitched=(b.k===0||b.k===1||b.k===5)&&ar<900;const top=y0+b.h;
    for(let i=0;i<r.length;i++){const a=r[i],c=r[(i+1)%r.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]);if(L<.05)continue;const fr=i===b.front?1:b.k===3&&L>5&&this.nearRoad(a,c,!core)?.5:0;const s=[st,sd,fr,fh];const v0=base-y0;
      B.quad([c[0],base,c[1]],[a[0],base,a[1]],[a[0],top,a[1]],[c[0],top,c[1]],col,s,[[L,v0,L,b.h],[0,v0,L,b.h],[0,b.h,L,b.h],[L,b.h,L,b.h]])
      if(i===b.gf)this.garage(B,b,a,c,L,y0,top,col,sd,h2,h3)}
    const o=obb(r);
    if(pitched&&o&&ar/o.A>.62){this.pitch(B,b,o,top,col,sd,h2,h3)}
    else{ // flat roof with parapet
      const ry=top-(b.k===1?.05:.55);const cs=r.map(p=>new THREE.Vector2(p[0],p[1]));let f=[];try{f=THREE.ShapeUtils.triangulateShape(cs,[])}catch(e){}
      const g=GRV[h2*GRV.length|0],k0=B.p.length/3;for(const p of r)B.v(p[0],ry,p[1],0,1,0,g,[p[0],p[1],1,1],[9,sd,0,3]);for(const t of f)B.i.push(k0+t[0],k0+t[2],k0+t[1]);
      if(o&&ar>140&&!this.lo){const n=Math.min(7,1+(ar/420|0));for(let i=0;i<n;i++){const a=(hash(b.i*17+i)-.5)*o.w*.6,c=(hash(b.i*19+i)-.5)*o.d*.6,x=o.cx+o.ax*a-o.az*c,z=o.cz+o.az*a+o.ax*c;if(!inRing(x,z,r))continue;const q=hash(b.i+i*5);B.box(x,ry,z,1.6+q*2.4,1+q*1.1,1.4+q*1.4,o.ax,o.az,MET)}
        if(b.h>17&&inRing(o.cx,o.cz,r))B.box(o.cx,ry,o.cz,Math.min(9,o.w*.4),3.4,Math.min(7,o.d*.4),o.ax,o.az,col)}}
  }
  nearRoad(a,c,lot){const w=this.w,mx=(a[0]+c[0])/2,mz=(a[1]+c[1])/2,l=Math.hypot(c[0]-a[0],c[1]-a[1]),nx=(c[1]-a[1])/l,nz=-(c[0]-a[0])/l;for(const i of w.rgrid.at(mx+nx*7,mz+nz*7)){const s=w.rseg[i];if(s.kind==='road'&&(s.ref.cls||lot)&&w.segDist(s,mx+nx*7,mz+nz*7)<s.half+3)return true}return false}
  pitch(B,b,o,top,col,sd,h2,h3){
    const ov=b.k===1?.25:.5,W=o.w/2+ov,D=o.d/2+ov;const P=(a,c,y)=>[o.cx+o.ax*a-o.az*c,y,o.cz+o.az*a+o.ax*c];const rc=b.er>1?NRF[h3*NRF.length|0]:ROOF[h3*ROOF.length|0],S=[8,sd,0,3];
    const pt=b.k===5?1.15:b.k===1?.42:.5+h2*.42;const rise=Math.min(b.k===5?9:4.2,(o.d/2)*pt),drop=ov*rise/(o.d/2);const e=top-drop,R=top+rise;const hip=b.k===0&&h2<.3&&o.w>o.d*1.12;const hi=hip?Math.min(W-.2,D):0;
    const LL=2*W,SL=Math.hypot(D,rise+drop);const uv=(x0,x1,x2,x3)=>[[x0,0,LL,SL],[x1,0,LL,SL],[x2,SL,LL,SL],[x3,SL,LL,SL]];
    B.quad(P(W,-D,e),P(-W,-D,e),P(-W+hi,0,R),P(W-hi,0,R),rc,S,uv(LL,0,hi,LL-hi));B.quad(P(-W,D,e),P(W,D,e),P(W-hi,0,R),P(-W+hi,0,R),rc,S,uv(0,LL,LL-hi,hi));
    if(b.er){const y=top-.03,U=[[0,0,1,1],[1,0,1,1],[1,1,1,1],[0,1,1,1]];B.quad(P(-W+.02,D-.02,y),P(-W+.02,-D+.02,y),P(W-.02,-D+.02,y),P(W-.02,D-.02,y),SOF,PL,U)}
    // fascia + soffit
    const fa=b.er===3&&sd>.55?DRK:TRIM;if(!this.lo)for(const sg of[-1,1]){const a=P(-W*sg,D*sg,e),c=P(W*sg,D*sg,e);B.quad([a[0],e-.2,a[2]],[c[0],e-.2,c[2]],c,a,fa,PL);const i1=P(W*sg,o.d/2*sg,e-.18),i0=P(-W*sg,o.d/2*sg,e-.18);B.quad([a[0],e-.2,a[2]],i0,i1,[c[0],e-.2,c[2]],fa,PL)}
    if(hip){B.tri(P(W,D,e),P(W,-D,e),P(W-hi,0,R),rc,S,[[0,0,2*D,SL],[2*D,0,2*D,SL],[D,SL,2*D,SL]]);B.tri(P(-W,-D,e),P(-W,D,e),P(-W+hi,0,R),rc,S,[[0,0,2*D,SL],[2*D,0,2*D,SL],[D,SL,2*D,SL]])}
    else for(const sg of[-1,1]){const w=o.w/2*sg;const a=P(w,o.d/2*sg,top-.02),c=P(w,-o.d/2*sg,top-.02),t=P(w,0,R-.06);B.tri(a,c,t,col,[b.k===5?10:0,sd,0,90],[[0,3,1,3],[1,3,1,3],[.5,4,1,3]]);if(this.lo)continue;
      const q=W*sg;for(const s2 of[-1,1]){const a0=P(q,D*s2,e),a1=P(q,0,R);const f=sg*s2>0;const lo=[a0[0],a0[1]-.24,a0[2]],l1=[a1[0],a1[1]-.24,a1[2]];f?B.quad(lo,l1,a1,a0,fa,PL):B.quad(l1,lo,a0,a1,fa,PL)}}
    if(this.lo&&b.k!==5)return;
    if(b.k===0){if(h3>.45&&b.er<2){const a=(h2-.5)*o.w*.5,c=o.d*.18*(sd>.5?1:-1),p=P(a,c,0);B.box(p[0],top,p[2],.6,rise+.7,.6,o.ax,o.az,BRK[sd*BRK.length|0])}
      // porch
      const r=b.ring,i=b.front,a=r[i],c=r[(i+1)%r.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]);if(L>4.4&&b.fd<30){const nx=(c[1]-a[1])/L,nz=-(c[0]-a[0])/L,tx=(c[0]-a[0])/L,tz=(c[1]-a[1])/L;const n=Math.max(1,Math.floor(L/3.3+.25)),w=L/n,u=(Math.floor(n*.5)+.5)*w;const full=sd<.38&&L<11&&!b.er;const pw=full?L:2.3,pc=full?L/2:L-u;const dp=full?1.9:1.35;const mx=a[0]+tx*pc+nx*dp/2,mz=a[1]+tz*pc+nz*dp/2;const g=this.w.terrain(mx,mz);const fy=Math.max(b.y0+.34,g+.2);
        B.box(mx,Math.min(b.lo,g)-1,mz,pw,fy-Math.min(b.lo,g)+1,dp,tx,tz,C0);const sx=a[0]+tx*(L-u)+nx*(dp+.35),sz=a[1]+tz*(L-u)+nz*(dp+.35);B.box(sx,g-1,sz,1.4,1+(fy-g)*.55,.7,tx,tz,C0);
        if(full||sd<.7){const ph=b.y0+2.62;for(const s of[-1,1]){const px=mx+tx*(pw/2-.12)*s+nx*(dp/2-.12),pz=mz+tz*(pw/2-.12)*s+nz*(dp/2-.12);B.box(px,fy,pz,.16,ph-fy,.16,tx,tz,TRIM);if(full&&pw>6)B.box(mx+tx*pw*.17*s+nx*(dp/2-.12),fy,mz+tz*pw*.17*s+nz*(dp/2-.12),.16,ph-fy,.16,tx,tz,TRIM)}
          const e2=pw/2+.25;const Q=(u,v,y)=>[a[0]+tx*(pc+u)+nx*v,y,a[1]+tz*(pc+u)+nz*v];B.quad(Q(-e2,dp+.3,ph),Q(e2,dp+.3,ph),Q(e2,0,ph+.75),Q(-e2,0,ph+.75),rc,S);B.quad(Q(-e2,dp+.3,ph-.2),Q(e2,dp+.3,ph-.2),Q(e2,dp+.3,ph),Q(-e2,dp+.3,ph),TRIM,PL);
          if(full){for(const[yy,hh]of[[fy+.85,.07],[fy+.12,.06]])for(const s of[-1,1]){const l=(pw-1.6)/2;B.box(mx+tx*(.8+l/2)*s+nx*(dp/2-.12),yy,mz+tz*(.8+l/2)*s+nz*(dp/2-.12),l,hh,.07,tx,tz,TRIM)}}}}}
    if(b.k===5&&b.h<16){const p=P(o.w/2-1.6,0,0);const H=b.h+rise+3;B.box(p[0],b.lo-1,p[2],3.4,H,3.4,o.ax,o.az,col,[5,sd,0,4]);const y=b.lo-1+H,q=1.9;const T=[p[0],y+6.5,p[2]];const c4=[[-q,-q],[q,-q],[q,q],[-q,q]].map(v=>[p[0]+o.ax*v[0]-o.az*v[1],y,p[2]+o.az*v[0]+o.ax*v[1]]);for(let i=0;i<4;i++)B.tri(c4[(i+1)%4],c4[i],T,rc,S,[[0,0,4,7],[4,0,4,7],[2,7,4,7]])}
  }
  garage(B,b,a,c,L,y0,top,col,sd,h2,h3){ // the front garage: panel door, stone skirt, and usually its own gable
    const tx=(c[0]-a[0])/L,tz=(c[1]-a[1])/L,nx=tz,nz=-tx;const Q=(u,v,y)=>[a[0]+tx*u+nx*v,y,a[1]+tz*u+nz*v];const dc=b.er===3?[[.82,.82,.8],[.16,.14,.12],[.3,.29,.28]][h2*2.99|0]:[.8,.79,.75];
    const w=Math.min(L-.7,4.9),l=(L-w)/2,hd=2.25;B.quad(Q(L-l,.05,y0),Q(l,.05,y0),Q(l,.05,y0+hd),Q(L-l,.05,y0+hd),dc,[11,sd,1,3],[[w,0,w,hd],[0,0,w,hd],[0,hd,w,hd],[w,hd,w,hd]]);
    if(this.lo)return;const st=STN[h3*STN.length|0];if(b.er===3||sd<.4)for(const[u0,u1]of[[0,l-.06],[L-l+.06,L]]){B.quad(Q(u1,.09,y0-.6),Q(u0,.09,y0-.6),Q(u0,.09,y0+1.15),Q(u1,.09,y0+1.15),st,[12,sd,0,3]);}
    if(h2>.22){const rc=NRF[h3*NRF.length|0],e=top-.12,R=top+L*(.24+h3*.12),o=.38,bk=-(L*.55+2.2),S=[8,sd,0,3],m=L/2,SL=Math.hypot(m+o,R-e);B.quad(Q(-o,bk,e),Q(-o,o,e),Q(m,o,R),Q(m,bk,R),rc,S,[[0,0,9,SL],[o-bk,0,9,SL],[o-bk,SL,9,SL],[0,SL,9,SL]]);B.quad(Q(L+o,o,e),Q(L+o,bk,e),Q(m,bk,R),Q(m,o,R),rc,S,[[0,0,9,SL],[o-bk,0,9,SL],[o-bk,SL,9,SL],[0,SL,9,SL]]);
      B.tri(Q(L,.02,top-.05),Q(0,.02,top-.05),Q(m,.02,R-.12),h3>.5?TRIM:col,[b.k===0?0:10,sd,0,90],[[0,3,1,3],[1,3,1,3],[.5,4,1,3]]);for(const[u,v]of[[-o,m],[L+o,m]]){const A=Q(u,o+.02,e),D=Q(v,o+.02,R),A0=[A[0],A[1]-.22,A[2]],D0=[D[0],D[1]-.22,D[2]];u<0?B.quad(D0,A0,A,D,TRIM,PL):B.quad(A0,D0,D,A,TRIM,PL)}}
  }
  shops(){ // real business names from OpenStreetMap on the wall that faces the street
    this.signs=[];const w=this.w,skip=new Set(['school','university','college','hospital','place_of_worship','library','office','hotel','apartment','viewpoint','information','social_facility','social_centre','community_centre','police','fire_station','courthouse','townhall','monument','camp_site','kindergarten','childcare']);
    const used=new Map();for(const p of w.pois){if(skip.has(p.kind)||p.name.length>26||p.name==='Seven Sundays')continue;let bb=null,bd=16;for(const i of w.bgrid.box(p.x-14,p.x+14,p.z-14,p.z+14)){const b=w.d.bld[i];if(b.k===0||b.k===1&&b.h<2.5)continue;const ins=inRing(p.x,p.z,b.ring);let m=ins?0:1e9;if(!ins)for(const q of b.ring)m=Math.min(m,Math.hypot(q[0]-p.x,q[1]-p.z));if(m<bd){bd=m;bb=b}}
      if(!bb||bb.hero)continue;const r=bb.ring;let e=-1,ed=1e9;for(let i=0;i<r.length;i++){const a=r[i],c=r[(i+1)%r.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]);if(L<3.2)continue;if(i!==bb.front&&!this.nearRoad(a,c,p.x>1845||p.z<-2004))continue;let t=((p.x-a[0])*(c[0]-a[0])+(p.z-a[1])*(c[1]-a[1]))/L/L;t=Math.min(1,Math.max(0,t));const q=Math.hypot(a[0]+(c[0]-a[0])*t-p.x,a[1]+(c[1]-a[1])*t-p.z);if(q<ed){ed=q;e=i}}
      if(e<0)continue;const a=r[e],c=r[(e+1)%r.length],L=Math.hypot(c[0]-a[0],c[1]-a[1]),tx=(c[0]-a[0])/L,tz=(c[1]-a[1])/L,nx=tz,nz=-tx;const W=Math.min(5.6,L-.5,Math.max(3,p.name.length*.36));let t=(p.x-a[0])*tx+(p.z-a[1])*tz;t=Math.max(W/2+.2,Math.min(L-W/2-.2,t));const key=bb.i+':'+e;const u=used.get(key)||[];let ok=true;for(let k=0;k<6;k++){const hit=u.find(q=>Math.abs(q[0]-t)<(q[1]+W)/2+.15);if(!hit){ok=true;break}ok=false;t=hit[0]+(hit[1]+W)/2+.2;if(t>L-W/2)break}if(!ok)continue;u.push([t,W]);used.set(key,u);
      const y=bb.y0+Math.min(bb.h-1,bb.k===3?3.36:3.2);const x=a[0]+tx*t+nx*.16,z=a[1]+tz*t+nz*.16;this.signs.push({name:p.name,kind:p.kind,x,y,z,nx,nz,W,H:.74,seed:hash(p.name.length*131+(p.x*10|0))});
      const K=this.chunk((bb.box[0]+bb.box[1])/2,(bb.box[2]+bb.box[3])/2);K.signs.push(this.signs[this.signs.length-1]);
      if(hash(bb.i+t*10|0)<.45){const ac=[C('#7c2f2c'),C('#2d4f42'),C('#2b3c55'),C('#c9b892'),C('#3a3a3c')][hash(t*77|0)*5|0];const Q=(u,v,yy)=>[a[0]+tx*(t+u)+nx*v,yy,a[1]+tz*(t+u)+nz*v];const h=W/2;const y1=y-.42;K.aw.push(B=>{B.quad(Q(h,1.25,y1-.62),Q(-h,1.25,y1-.62),Q(-h,.05,y1),Q(h,.05,y1),ac,PL);B.quad(Q(h,1.25,y1-.86),Q(-h,1.25,y1-.86),Q(-h,1.25,y1-.62),Q(h,1.25,y1-.62),ac,PL)})}}
  }
  signMesh(S){S=S.slice(0,292);const CHt=Math.max(64,Math.ceil(S.length/4)*56+8);const cv=document.createElement('canvas');cv.width=S.length<3?1024:2048;cv.height=CHt;const g=cv.getContext('2d');const ch=56,cwid=512;const B=[],N=[],U=[],I=[];const PAL=[['#1d2a36','#f4efe2'],['#f3efe4','#23262a'],['#7a2422','#fff4df'],['#23483a','#f3ead0'],['#111214','#f2c14b'],['#e9e2cf','#8a2f25'],['#28415e','#ffffff'],['#ffffff','#1f4f8b'],['#3b2b22','#eacb94'],['#c8502a','#fff6ea']];const FN=['800 34px "Helvetica Neue",Arial','700 36px Georgia,serif','600 34px "Avenir Next",Futura,sans-serif','700 34px "Trebuchet MS",sans-serif','italic 700 36px Georgia,serif','900 32px "Arial Black",Impact,sans-serif'];
      S.forEach((s,i)=>{const X=(i%4)*cwid,Y=(i/4|0)*ch,pl=PAL[s.seed*PAL.length|0];g.fillStyle=pl[0];g.fillRect(X,Y,cwid,ch);g.strokeStyle=pl[1];g.globalAlpha=.35;g.lineWidth=2;g.strokeRect(X+4,Y+4,cwid-8,ch-8);g.globalAlpha=1;g.fillStyle=pl[1];g.font=FN[hash(s.name.length*17+i)*FN.length|0];g.textAlign='center';g.textBaseline='middle';const asp=cwid/ch/(s.W/s.H);g.save();g.translate(X+cwid/2,Y+ch/2+1);g.scale(asp,1);const mw=(cwid-40)/asp,tw=g.measureText(s.name).width;if(tw>mw)g.scale(mw/tw,mw/tw);g.fillText(s.name,0,0);g.restore();
        const k=B.length/3,h=s.W/2,tx=-s.nz,tz=s.nx;/* viewer facing the wall sees +t to the ... */for(const[u,v,q,w2]of[[-h,-s.H/2,1,1],[h,-s.H/2,0,1],[h,s.H/2,0,0],[-h,s.H/2,1,0]]){B.push(s.x+tx*u,s.y+v,s.z+tz*u);N.push(s.nx,0,s.nz);U.push((X+1.5+q*(cwid-3))/cv.width,(Y+1.5+w2*(ch-3))/CHt)}I.push(k,k+1,k+2,k,k+2,k+3)});
      const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.flipY=false;t.anisotropy=8;const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(B,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));geo.setIndex(I);const m=new THREE.MeshStandardMaterial({map:t,emissiveMap:t,emissive:0xffffff,emissiveIntensity:.04,roughness:.6,side:THREE.DoubleSide});m.emissiveIntensity=.04+this.night*.85;this.signMats.add(m);const o=new THREE.Mesh(geo,m);o.userData.own=true;o.matrixAutoUpdate=false;this.group.add(o);return o}
  update(night){this.night=night;facadeUniforms.uNight.value=night;for(const m of this.signMats)m.emissiveIntensity=.04+night*.85}
}
const SOF=C('#f4f1e8'),C0=C('#a7a398'),DRK=C('#2c2d2f');
const NEW={4:['#d5cfbf','#b9c2c0','#c8b893','#e0ddd3','#9fae9f'].map(C),2:['#c4b697','#b3a384','#a08f73','#cfc8b4','#8f7f69','#b09f8b','#d8cdb4','#878d87','#a58d78'].map(C),3:['#8f9294','#6d7276','#b9b6ae','#4c5a66','#a39a8c','#d9d8d3','#5b5f5c','#3f4a55','#c8c0b2','#77695c','#e7e6e2'].map(C)};
const NRF=['#3b3937','#46413c','#35373a','#504a45','#2f3032'].map(C),STN=['#8a8177','#6f6a65','#a0917d','#5c5a58'].map(C);
