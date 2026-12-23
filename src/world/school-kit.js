import * as THREE from 'three';
// Building kit for the school: one merged-geometry buffer, one patterned material, and small rotated collision frames.
const cc=new Map();export const lin=h=>{if(Array.isArray(h))return h;let c=cc.get(h);if(!c){const q=new THREE.Color(h);cc.set(h,c=[q.r,q.g,q.b])}return c};
export const M={plain:0,brick:1,block:2,ribs:3,panel:4,conc:5,gym:6,vinyl:7,carpet:8,ceil:9,wall:10,lamp:11,wood:12,rubber:13,asphalt:14,ice:15,books:16,snow:17,link:19,net:20,locker:22,tile:23,steel:24};
export class Buf{
  constructor(light=0){this.p=[];this.n=[];this.c=[];this.s=[];this.i=[];this.L=light}
  v(x,y,z,n,c,m,u,w,l){this.p.push(x,y,z);this.n.push(n[0],n[1],n[2]);this.c.push(c[0],c[1],c[2]);this.s.push(m,u,w,l)}
  // four corners in order round the face; n says which way it looks
  face(a,b,c,d,n,col,m,uv,l){const k=this.p.length/3,C=lin(col);for(const[q,t]of[[a,uv[0]],[b,uv[1]],[c,uv[2]],[d,uv[3]]])this.v(q[0],q[1],q[2],n,C,m,t[0],t[1],l);
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=d[0]-a[0],vy=d[1]-a[1],vz=d[2]-a[2];const f=(uy*vz-uz*vy)*n[0]+(uz*vx-ux*vz)*n[1]+(ux*vy-uy*vx)*n[2];f>=0?this.i.push(k,k+1,k+2,k,k+2,k+3):this.i.push(k,k+2,k+1,k,k+3,k+2)}
  box(x0,x1,y0,y1,z0,z1,col,m=0,l=this.L,skip=''){
    if(x1<x0)[x0,x1]=[x1,x0];if(z1<z0)[z0,z1]=[z1,z0];
    if(!skip.includes('n'))this.face([x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[0,0,-1],col,m,[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],l);
    if(!skip.includes('s'))this.face([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1],col,m,[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],l);
    if(!skip.includes('w'))this.face([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[-1,0,0],col,m,[[z0,y0],[z1,y0],[z1,y1],[z0,y1]],l);
    if(!skip.includes('e'))this.face([x1,y0,z0],[x1,y0,z1],[x1,y1,z1],[x1,y1,z0],[1,0,0],col,m,[[z0,y0],[z1,y0],[z1,y1],[z0,y1]],l);
    if(!skip.includes('t'))this.face([x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1],[0,1,0],col,m,[[x0,z0],[x1,z0],[x1,z1],[x0,z1]],l);
    if(!skip.includes('b'))this.face([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[0,-1,0],col,m,[[x0,z0],[x1,z0],[x1,z1],[x0,z1]],l)}
  // box in a wall's own frame: t along the wall, y up, d out along its normal
  ebox(E,t0,t1,y0,y1,d0,d1,col,m=0,l=this.L){const P=(t,y,d)=>[E.o[0]+E.d[0]*t+E.n[0]*d,y,E.o[1]+E.d[1]*t+E.n[1]*d],D=[E.d[0],0,E.d[1]],N=[E.n[0],0,E.n[1]],neg=v=>[-v[0],-v[1],-v[2]];
    this.face(P(t0,y0,d1),P(t1,y0,d1),P(t1,y1,d1),P(t0,y1,d1),N,col,m,[[t0,y0],[t1,y0],[t1,y1],[t0,y1]],l);this.face(P(t0,y0,d0),P(t1,y0,d0),P(t1,y1,d0),P(t0,y1,d0),neg(N),col,m,[[t0,y0],[t1,y0],[t1,y1],[t0,y1]],l);
    this.face(P(t0,y0,d0),P(t0,y0,d1),P(t0,y1,d1),P(t0,y1,d0),neg(D),col,m,[[d0,y0],[d1,y0],[d1,y1],[d0,y1]],l);this.face(P(t1,y0,d0),P(t1,y0,d1),P(t1,y1,d1),P(t1,y1,d0),D,col,m,[[d0,y0],[d1,y0],[d1,y1],[d0,y1]],l);
    this.face(P(t0,y1,d0),P(t1,y1,d0),P(t1,y1,d1),P(t0,y1,d1),[0,1,0],col,m,[[t0,d0],[t1,d0],[t1,d1],[t0,d1]],l);this.face(P(t0,y0,d0),P(t1,y0,d0),P(t1,y0,d1),P(t0,y0,d1),[0,-1,0],col,m,[[t0,d0],[t1,d0],[t1,d1],[t0,d1]],l)}
  equad(E,t0,t1,y0,y1,d,out,col,m=0,l=this.L){const P=(t,y)=>[E.o[0]+E.d[0]*t+E.n[0]*d,y,E.o[1]+E.d[1]*t+E.n[1]*d];this.face(P(t0,y0),P(t1,y0),P(t1,y1),P(t0,y1),[E.n[0]*out,0,E.n[1]*out],col,m,[[t0,y0],[t1,y0],[t1,y1],[t0,y1]],l)}
  rbox(x,y,z,w,h,d,r,col,m=0,l=this.L){const c=Math.cos(r),s=Math.sin(r);this.ebox({o:[x,z],d:[c,s],n:[-s,c]},-w/2,w/2,y,y+h,-d/2,d/2,col,m,l)}
  tube(a,b,r,col,n=8,m=0,l=this.L,r1=r,caps=true){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),D=B.clone().sub(A),L=D.length();D.normalize();const X=(Math.abs(D.y)>.9?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0)).cross(D).normalize(),Y=D.clone().cross(X),C=lin(col),k=this.p.length/3;
    for(let i=0;i<=n;i++){const t=i/n*6.28318,N=X.clone().multiplyScalar(Math.cos(t)).addScaledVector(Y,Math.sin(t)),nn=[N.x,N.y,N.z];this.v(A.x+N.x*r,A.y+N.y*r,A.z+N.z*r,nn,C,m,i/n*r*6.28,0,l);this.v(B.x+N.x*r1,B.y+N.y*r1,B.z+N.z*r1,nn,C,m,i/n*r*6.28,L,l)}
    for(let i=0;i<n;i++){const q=k+i*2;this.i.push(q,q+2,q+3,q,q+3,q+1)}
    if(caps)for(const[P,R,s]of[[A,r,-1],[B,r1,1]]){if(R<.005)continue;const nn=[D.x*s,D.y*s,D.z*s],k=this.p.length/3;this.v(P.x,P.y,P.z,nn,C,m,0,0,l);for(let i=0;i<=n;i++){const t=i/n*6.28318;const e=[P.x+(X.x*Math.cos(t)+Y.x*Math.sin(t))*R,P.y+(X.y*Math.cos(t)+Y.y*Math.sin(t))*R,P.z+(X.z*Math.cos(t)+Y.z*Math.sin(t))*R];this.v(e[0],e[1],e[2],nn,C,m,Math.cos(t)*R,Math.sin(t)*R,l)}for(let i=0;i<n;i++)s>0?this.i.push(k,k+1+i,k+2+i):this.i.push(k,k+2+i,k+1+i)}}
  post(x,z,y0,y1,r,col,n=8,m=0,l=this.L){this.tube([x,y0,z],[x,y1,z],r,col,n,m,l)}
  blob(x,y,z,rx,ry,rz,col,seed=0,m=0,l=this.L,nu=9,nv=6){ // boulders, beanbags, balls
    const C=lin(col),k=this.p.length/3,h=(a,b)=>{const s=Math.sin(a*12.9898+b*78.233+seed*3.7)*43758.5453;return s-Math.floor(s)};for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const a=i/nu*6.28318,b=j/nv*3.14159,q=seed?.84+.3*h(i%nu,j===0||j===nv?0:j):1,nx=Math.sin(b)*Math.cos(a),ny=Math.cos(b),nz=Math.sin(b)*Math.sin(a);const L=Math.hypot(nx/rx,ny/ry,nz/rz);this.v(x+nx*rx*q,y+ny*ry*q,z+nz*rz*q,[nx/rx/L,ny/ry/L,nz/rz/L],C,m,a,b,l)}
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const q=k+j*(nu+1)+i,w=nu+1;this.i.push(q,q+1,q+w+1,q,q+w+1,q+w)}}
  poly(ring,y,up,col,m=0,l=this.L){ // flat polygon; y number or function
    if(ring.length<3)return;const cs=ring.map(p=>new THREE.Vector2(p[0],p[1]));let f=[];try{f=THREE.ShapeUtils.triangulateShape(cs,[])}catch(e){return}const C=lin(col),k=this.p.length/3,Y=typeof y==='function'?y:()=>y;for(const p of ring)this.v(p[0],Y(p[0],p[1]),p[1],[0,up?1:-1,0],C,m,p[0],p[1],l);
    for(const t of f){const[a,b,c]=t.map(i=>ring[i]);const s=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);(s<0)===!!up?this.i.push(k+t[0],k+t[1],k+t[2]):this.i.push(k+t[0],k+t[2],k+t[1])}}
  line(a,b,w,y,col,l=this.L){const dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz)||1,nx=-dz/L*w/2,nz=dx/L*w/2;this.poly([[a[0]+nx,a[1]+nz],[b[0]+nx,b[1]+nz],[b[0]-nx,b[1]-nz],[a[0]-nx,a[1]-nz]],y,true,col,0,l)}
  arc(x,z,r,a0,a1,w,y,col,l=this.L,n=Math.max(6,Math.ceil(Math.abs(a1-a0)*r*1.1+6))){for(let i=0;i<n;i++){const a=a0+(a1-a0)*i/n,b=a0+(a1-a0)*(i+1)/n,p=(t,R)=>[x+Math.cos(t)*R,z+Math.sin(t)*R];this.poly([p(a,r-w/2),p(b,r-w/2),p(b,r+w/2),p(a,r+w/2)],y,true,col,0,l)}}
  get empty(){return!this.i.length}
  geo(){const g=new THREE.BufferGeometry(),n=this.p.length/3;g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(this.p),3));const N=new Int8Array(n*4),K=new Uint8Array(n*4);for(let i=0;i<n;i++)for(let k=0;k<3;k++){N[i*4+k]=Math.max(-127,Math.min(127,Math.round(this.n[i*3+k]*127)));K[i*4+k]=Math.max(0,Math.min(255,Math.round(Math.sqrt(this.c[i*3+k])*255)))}
    g.setAttribute('normal',new THREE.BufferAttribute(N,4,true));g.setAttribute('aK',new THREE.BufferAttribute(K,4,true));g.setAttribute('aS',new THREE.BufferAttribute(new Float32Array(this.s),4));g.setIndex(n>65535?new THREE.Uint32BufferAttribute(this.i,1):new THREE.Uint16BufferAttribute(this.i,1));g.computeBoundingSphere();return g}
}
export class Pic{ // quads cut from the picture atlas
  constructor(){this.p=[];this.n=[];this.u=[];this.i=[]}
  quad(E,t0,t1,y0,y1,d,cell){const k=this.p.length/3;for(const[t,y,a,b]of[[t0,y0,0,1],[t1,y0,1,1],[t1,y1,1,0],[t0,y1,0,0]]){this.p.push(E.o[0]+E.d[0]*t+E.n[0]*d,y,E.o[1]+E.d[1]*t+E.n[1]*d);this.n.push(E.n[0],0,E.n[1]);this.u.push((cell[0]+a*cell[2]),(cell[1]+b*cell[3]))}
    // d x up must point along n for the picture to read the right way round
    const f=-E.d[1]*E.n[0]+E.d[0]*E.n[1];f>0?this.i.push(k,k+1,k+2,k,k+2,k+3):this.i.push(k,k+2,k+1,k,k+3,k+2);if(f<=0)for(let q=0;q<4;q++)this.u[(k+q)*2]=2*cell[0]+cell[2]-this.u[(k+q)*2]}
  geo(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));g.setIndex(this.i);return g}
}
export const U={uIn:{value:.3},uLamp:{value:1.2}};
const GL=`varying vec4 vS;uniform float uIn,uLamp;
float hh(vec2 p){p=fract(p*vec2(.1031,.1137)+.13);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*17.3);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
float ln(float x,float w){float f=fwidth(x)+1e-5,W=max(w,f*.6),d=abs(fract(x-.5)-.5);return(1.-smoothstep(W-f*.6,W+f*.6,d))*min(1.,w/W);}
float fd(float s){return 1.-smoothstep(.25*s,.9*s,max(fwidth(vS.y),fwidth(vS.z)));}
float gR=.82,gM=0.;`;
const PAT=`{int id=int(vS.x+.5);vec2 q=vS.yz;vec3 c=diffuseColor.rgb;
if(id==1){vec2 b=q/vec2(.22,.075);float r=floor(b.y+.0);b.x+=.5*mod(r,2.);float k=hh(floor(b)+3.);c*=mix(1.,.74+.5*k,fd(.22));c=mix(c,vec3(.44,.41,.37),max(ln(b.x,.03),ln(b.y,.085))*.6);c*=.92+.16*vn(q*.6);gR=.9;}
else if(id==2){vec2 b=q/vec2(.6,.3);b.x+=.5*mod(floor(b.y),2.);c*=.88+.24*hh(floor(b))*fd(.6);c*=.9+.2*vn(q*26.)*fd(.05);c=mix(c,c*.42,max(ln(b.x,.012),ln(b.y,.022)));gR=.82;}
else if(id==3){float r=fract(q.x/.3);c*=.93+.1*smoothstep(.06,.12,r)*(1.-smoothstep(.5,.56,r))-.32*ln(q.x/.3,.02);gR=.42;gM=.45;}
else if(id==4){c*=1.-.45*max(ln(q.x/2.4,.004),ln(q.y/1.05,.009));c*=.96+.08*hh(floor(q/vec2(2.4,1.05)));gR=.5;gM=.15;}
else if(id==5){c*=.9+.12*vn(q*1.3)+.1*vn(q*11.)*fd(.1);c*=1.-.4*max(ln(q.x/1.8,.006),ln(q.y/1.8,.006));gR=.88;}
else if(id==6){float r=floor(q.y/.065);float a=q.x/1.7+hh(vec2(r,4.))*7.;float k=hh(vec2(r,floor(a)));c*=mix(1.,.86+.26*k,fd(.13));c*=.95+.1*vn(vec2(q.x*2.,q.y*46.))*fd(.05);c*=1.-.3*max(ln(q.y/.065,.03),ln(a,.002));gR=.24;}
else if(id==7){vec2 t=floor(q/.6);c*=.965+.05*hh(t);c*=.96+.08*step(.62,vn(q*46.))*fd(.05);c*=1.-.16*max(ln(q.x/.6,.006),ln(q.y/.6,.006));gR=.36;}
else if(id==8){vec2 t=floor(q/.5);c*=.8+.34*vn(q*vec2(90.,70.)*mix(.5,1.,mod(t.x+t.y,2.)))*fd(.03)+.06*(1.-fd(.03));c*=.95+.1*mod(t.x+t.y,2.);gR=.98;}
else if(id==9){c*=1.-.34*max(ln(q.x/.6,.02),ln(q.y/1.2,.012));c*=.97+.05*step(.7,vn(q*60.))*fd(.03);gR=.95;}
else if(id==10){float h=mod(q.y+.0005,4.2);c*=.985+.03*vn(q*3.);c=mix(c,vec3(.075,.08,.09),1.-smoothstep(.11,.115,h));gR=.8;}
else if(id==12){c*=.84+.2*vn(vec2(q.x*2.2,q.y*34.))+.12*vn(vec2(q.x*.7,q.y*9.));gR=.5;}
else if(id==13){float a=vn(q*34.),b=vn(q*31.+9.);c*=mix(1.,.82+.3*step(.55,a)+.12*step(.7,b),fd(.06));c*=.94+.1*vn(q*.5);gR=.96;}
else if(id==14){c*=.84+.3*vn(q*40.)*fd(.05)+.15*(1.-fd(.05));c*=.9+.2*vn(q*.35);gR=.95;}
else if(id==15){float a=vn(q*.8),s=ln(q.x*.31+vn(q*.35)*1.7+q.y*.13,.003)+ln(q.x*.12-q.y*.29+vn(q*.27+5.)*1.9,.002);c*=.93+.1*a;c=mix(c,vec3(.97),clamp(s,0.,1.)*.5);c=mix(c,vec3(.93,.95,.97),smoothstep(.55,.85,vn(q*.45+3.))*.4);gR=.14+.3*a;}
else if(id==16){vec2 b=vec2(q.x/.042,mod(q.y+.0005,4.2)/.36);float s=floor(b.y);float k=hh(vec2(floor(b.x),s+2.)),t=fract(b.y);vec3 bk=.14+.5*(.5+.5*cos(6.283*(k*1.7+vec3(0.,.33,.62))));bk*=.55+.7*hh(vec2(floor(b.x)+7.,s));float g=step(t,.62+.26*hh(vec2(floor(b.x*.5),s+5.)))*step(.06,t);vec3 d=mix(vec3(.05,.04,.035),bk*(1.-.5*ln(b.x,.07)),g);d=mix(d,vec3(.42,.29,.17),step(t,.06));c=mix(vec3(.2,.15,.12),d,fd(.12));}
else if(id==17){c*=.95+.07*vn(q*1.7)+.03*vn(q*19.);gR=.85;}
else if(id==19||id==20){float s=id==19?.075:.055;vec2 b=id==19?vec2(q.x+q.y,q.x-q.y)/s:q/s;float f=max(fwidth(b.x),fwidth(b.y));float a=max(ln(b.x,.055),ln(b.y,.055));if(f<.55){if(a<.3)discard;}else{vec2 k=mod(floor(gl_FragCoord.xy),2.);if(k.x+k.y>.5)discard;}gR=.5;}
else if(id==22){vec2 b=q/vec2(.31,.92);float t=fract(b.y),x=abs(fract(b.x)-.5);c*=1.-.55*max(ln(b.x,.014),ln(b.y,.006));c*=1.-.45*step(.74,t)*step(t,.9)*step(x,.26)*step(.5,fract(t*46.))*fd(.05);c*=1.+.5*step(abs(t-.5),.045)*step(abs(fract(b.x)-.84),.05)*fd(.1);gR=.45;gM=.25;}
else if(id==23){c*=.94+.08*hh(floor(q/.15));c*=1.-.3*max(ln(q.x/.15,.02),ln(q.y/.15,.02));gR=.25;}
else if(id==24){gR=.3;gM=.75;}
diffuseColor.rgb=c;}`;
export function kitMaterial(extra={}){const m=new THREE.MeshStandardMaterial({roughness:.8,metalness:0,envMapIntensity:.7,...extra});m.onBeforeCompile=s=>{s.uniforms.uIn=U.uIn;s.uniforms.uLamp=U.uLamp;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 aS;attribute vec4 aK;varying vec4 vS;varying vec3 vK;').replace('#include <begin_vertex>','#include <begin_vertex>\nvS=aS;vK=aK.rgb*aK.rgb;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vK;\n'+GL).replace('#include <color_fragment>','diffuseColor.rgb*=vK;\n'+PAT).replace('#include <roughnessmap_fragment>','float roughnessFactor=gR;').replace('#include <metalnessmap_fragment>','float metalnessFactor=gM;').replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=diffuseColor.rgb*vS.w*uIn;if(int(vS.x+.5)==11)totalEmissiveRadiance+=vK*uLamp;').replace('#include <aomap_fragment>','#include <aomap_fragment>\nif(vS.w>0.){float ik=1.-.38*min(vS.w,1.);reflectedLight.indirectDiffuse*=ik;reflectedLight.indirectSpecular*=ik*ik;}')};m.customProgramCacheKey=()=>'schoolkit';return m}

// ---- collision: axis-aligned boxes and thick segments in a rotated local frame
export const STEP=.55;const CS=3,HEAD=1.55;
export class Frame{
  constructor(x,y,z,a=0,name=''){this.x=x;this.y=y;this.z=z;this.a=a;this.c=Math.cos(a);this.s=Math.sin(a);this.name=name;this.b=[];this.g=[];this.m=new Map();this.R=[1e9,-1e9,1e9,-1e9];this.q=0}
  L(x,z,o=[0,0]){const dx=x-this.x,dz=z-this.z;o[0]=dx*this.c-dz*this.s;o[1]=dx*this.s+dz*this.c;return o}
  W(u,v){return[this.x+u*this.c+v*this.s,this.z-u*this.s+v*this.c]}
  reg(o,u0,u1,v0,v1){const R=this.R;R[0]=Math.min(R[0],u0);R[1]=Math.max(R[1],u1);R[2]=Math.min(R[2],v0);R[3]=Math.max(R[3],v1);o.t=0;for(let i=Math.floor(u0/CS);i<=Math.floor(u1/CS);i++)for(let j=Math.floor(v0/CS);j<=Math.floor(v1/CS);j++){const k=(i+500)*1000+j+500;let l=this.m.get(k);if(!l)this.m.set(k,l=[]);l.push(o)}return o}
  box(u0,u1,v0,v1,y0,y1,o={}){if(u1<u0)[u0,u1]=[u1,u0];if(v1<v0)[v0,v1]=[v1,v0];const b={u0,u1,v0,v1,y0,y1,...o};this.b.push(b);return this.reg(b,u0,u1,v0,v1)}
  seg(a,b,h,y0,y1,o={}){const s={seg:true,ax:a[0],az:a[1],bx:b[0],bz:b[1],h,y0,y1,...o};this.g.push(s);return this.reg(s,Math.min(a[0],b[0])-h,Math.max(a[0],b[0])+h,Math.min(a[1],b[1])-h,Math.max(a[1],b[1])+h)}
  top(b,u,v){if(!b.ramp)return b.y1;const[ax,y0,y1]=b.ramp;let t=ax==='u'?(u-b.u0)/(b.u1-b.u0):(v-b.v0)/(b.v1-b.v0);t=t<0?0:t>1?1:t;return y0+(y1-y0)*t}
  *near(u0,u1,v0,v1){const q=++this.q;for(let i=Math.floor(u0/CS);i<=Math.floor(u1/CS);i++)for(let j=Math.floor(v0/CS);j<=Math.floor(v1/CS);j++){const l=this.m.get((i+500)*1000+j+500);if(l)for(const o of l)if(o.t!==q){o.t=q;yield o}}}
  hits(u,v,r){const R=this.R;return u>R[0]-r&&u<R[1]+r&&v>R[2]-r&&v<R[3]+r}
  // highest thing to stand on that is no more than a step above y (all heights are world heights)
  height(x,z,y,out){const p=this.L(x,z,_l),u=p[0],v=p[1];if(!this.hits(u,v,0))return null;const l=this.m.get((Math.floor(u/CS)+500)*1000+Math.floor(v/CS)+500);if(!l)return null;const free=y===undefined||y>1e3,Y=free?STEP:y-this.y+STEP;let best=null,bo=null;
    for(const b of l){if(b.seg||b.nowalk||free&&!b.base||u<b.u0||u>b.u1||v<b.v0||v>b.v1||b.in&&!inside(u,v,this.ring))continue;const t=this.top(b,u,v);if(t<=Y&&(best===null||t>best)){best=t;bo=b}}
    if(out)out.box=bo;return best===null?null:best+this.y}
  push(p,r,y,res){ // slides p{x,z} out of everything it touches
    const q=this.L(p.x,p.z,_l);let u=q[0],v=q[1];if(!this.hits(u,v,r))return false;const Y=y-this.y;let any=false,nu=0,nv=0,dep=0;
    for(let pass=0;pass<3;pass++){let hit=false;for(const b of this.near(u-r,u+r,v-r,v+r)){if(b.ghost||b.y0>=Y+HEAD||b.in&&!inside(u,v,this.ring))continue;let du,dv,rr=r;
        if(b.seg){if(b.y1<=Y+STEP)continue;const ex=b.bx-b.ax,ez=b.bz-b.az,L=ex*ex+ez*ez;let t=L?((u-b.ax)*ex+(v-b.az)*ez)/L:0;t=t<0?0:t>1?1:t;du=u-b.ax-ex*t;dv=v-b.az-ez*t;rr=r+b.h}
        else{const cu=u<b.u0?b.u0:u>b.u1?b.u1:u,cv=v<b.v0?b.v0:v>b.v1?b.v1:v;if(this.top(b,cu,cv)<=Y+STEP)continue;du=u-cu;dv=v-cv;
          if(!du&&!dv){const a=u-b.u0,c=b.u1-u,d=v-b.v0,e=b.v1-v,m=Math.min(a,c,d,e);if(m===a){du=-1;u=b.u0-r}else if(m===c){du=1;u=b.u1+r}else if(m===d){dv=-1;v=b.v0-r}else{dv=1;v=b.v1+r}hit=any=true;if(m+r>dep){dep=m+r;nu=du;nv=dv}continue}}
        const l=Math.hypot(du,dv);if(l>=rr)continue;const k=l>1e-5?1/l:0,a=k?du*k:1,c=k?dv*k:0,e=rr-l;u+=a*e;v+=c*e;hit=any=true;if(e>dep){dep=e;nu=a;nv=c}}
      if(!hit)break}
    if(!any)return false;const w=this.W(u,v);p.x=w[0];p.z=w[1];res.nx=nu*this.c+nv*this.s;res.nz=-nu*this.s+nv*this.c;res.depth=dep;res.kind='building';return true}
  ray(ax,ay,az,bx,by,bz){const p=this.L(ax,az,[0,0]),q=this.L(bx,bz,[0,0]);const u0=Math.min(p[0],q[0]),u1=Math.max(p[0],q[0]),v0=Math.min(p[1],q[1]),v1=Math.max(p[1],q[1]),R=this.R;if(u1<R[0]||u0>R[1]||v1<R[2]||v0>R[3])return 1;const du=q[0]-p[0],dv=q[1]-p[1],dy=by-ay,y=ay-this.y;let best=1;
    const slab=(o,d,a,b)=>{if(Math.abs(d)<1e-9)return o>=a&&o<=b?[-1e9,1e9]:null;const i=(a-o)/d,j=(b-o)/d;return i<j?[i,j]:[j,i]};
    for(const b of this.near(Math.max(u0,R[0]),Math.min(u1,R[1]),Math.max(v0,R[2]),Math.min(v1,R[3]))){if(b.see)continue;if(b.seg){const ex=b.bx-b.ax,ez=b.bz-b.az,den=du*ez-dv*ex;if(Math.abs(den)<1e-9)continue;const t=((b.ax-p[0])*ez-(b.az-p[1])*ex)/den,w=((b.ax-p[0])*dv-(b.az-p[1])*du)/den;if(t>0&&t<best&&w>=0&&w<=1){const h=y+dy*t;if(h>b.y0&&h<b.y1)best=t}continue}
      const A=slab(p[0],du,b.u0,b.u1);if(!A)continue;const B=slab(p[1],dv,b.v0,b.v1);if(!B)continue;const C=slab(y,dy,b.y0,b.ramp?Math.min(b.ramp[1],b.ramp[2]):b.y1);if(!C)continue;const t0=Math.max(A[0],B[0],C[0]),t1=Math.min(A[1],B[1],C[1]);if(t0<=t1&&t1>0&&t0<best&&t0>0&&(!b.in||inside(p[0]+du*t0,p[1]+dv*t0,this.ring)))best=t0}
    return best}
}
const _l=[0,0];
export function clip(ring,rect){ // ring cut to a rectangle [u0,u1,v0,v1]
  let r=ring;const cut=(ax,k,s)=>{const o=[];for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],A=(a[ax]-k)*s,B=(b[ax]-k)*s;if(A>=0)o.push(a);if(A>=0!==B>=0){const t=A/(A-B);o.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}}r=o.filter((p,i)=>{const q=o[(i+1)%o.length];return Math.hypot(p[0]-q[0],p[1]-q[1])>1e-4})};
  cut(0,rect[0],1);cut(0,rect[1],-1);cut(1,rect[2],1);cut(1,rect[3],-1);return r}
export const inside=(x,z,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
