// What lies where: the GPU draws the map (walks, lanes, lots, grass, paint, tar seals) into a few distance-field textures around the player.
// A texel holds "metres inside the edge", so an edge stays razor sharp at any distance. Bytes: 0.5 = on the edge, range +-R metres.
//   N  sets A,B,C,D (2x2) at 0.125 m a texel, 128 m wide.   M  one picture with six layers, so that the ground needs few texture slots (16 is the limit):
//   0, 1 = P, paint at 5 cm and 15 cm.   2 = F, the sets of N at 0.54 m, 550 m wide.   3, 4, 5 = W, the whole city at 5 m: sets A, B, D.
//   W  set D once more, small, in the lowest third: the grass (flora-grass.js) reads it there
//   A: road, lot asphalt, gravel lane, open concrete   B: park path, bare dirt, walks and driveways, building   C: unit pavers, rink/pool, mulch bed, rail ballast   D: park, woods, field, pitch
//   P: white, yellow, slab joint sawtooth (walks) or marks of use (roads and lots), tar seal
//   marks of use: up to .3 = polished by turning tyres, .36 to .49 = rubber, oil or the tar rim of a repair, .5 and more = inside a repair (metres in from its edge +.5)
import * as THREE from 'three/webgpu';
import {attribute,vec2,vec4,float,uniform,varying,texture,clamp,min,max,abs,dot,length,step,mix,fract,floor,select,sqrt} from 'three/tsl';
import {hash,mulberry,inRing} from '../core/data.js';
import {inCore,irons,MID} from './ground-geo.js';
const hyp=Math.hypot;
export const RNG={near:3,mid:3,city:16,paint:.5};
class List{constructor(n=1024){this.d=new Float32Array(n*8);this.n=0}reset(){this.n=0}
  add(ax,az,bx,bz,h,ch,type=0,k=0){if(this.n*8+8>this.d.length){const e=new Float32Array(this.d.length*2);e.set(this.d);this.d=e}const i=this.n++*8,d=this.d;d[i]=ax;d[i+1]=az;d[i+2]=bx;d[i+3]=bz;d[i+4]=h;d[i+5]=ch;d[i+6]=type;d[i+7]=k}}
class Tris{constructor(){this.d=new Float32Array(3*3000);this.n=0}reset(){this.n=0}add(x,z,ch){if(this.n*3+3>this.d.length){const e=new Float32Array(this.d.length*2);e.set(this.d);this.d=e}const i=this.n++*3;this.d[i]=x;this.d[i+1]=z;this.d[i+2]=ch}}
// walk along a polyline at a side offset; dash = [on, period]
export function along(p,o,tA,tB,dash,f){let L=0;for(let i=1;i<p.length;i++)L+=hyp(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);const end=L-tB;if(end-tA<.4)return;let s=0;
  for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],l=hyp(b[0]-a[0],b[1]-a[1]);if(l<.01)continue;const dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l,x=a[0]-dz*o,z=a[1]+dx*o;let t0=Math.max(tA,s),t1=Math.min(end,s+l);if(t1>t0){
      if(!dash)f(x+dx*(t0-s),z+dz*(t0-s),x+dx*(t1-s),z+dz*(t1-s),t0);else{const[on,per]=dash;for(let k=Math.floor((t0-tA)/per);k*per+tA<t1;k++){const u=Math.max(t0,tA+k*per),v=Math.min(t1,tA+k*per+on);if(v-u>.02)f(x+dx*(u-s),z+dz*(u-s),x+dx*(v-s),z+dz*(v-s),u)}}}s+=l}}
export const at=(p,t)=>{let s=0;for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],l=hyp(b[0]-a[0],b[1]-a[1]);if(l<.01)continue;if(s+l>=t||i===p.length-1){const dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l;return[a[0]+dx*(t-s),a[1]+dz*(t-s),dx,dz]}s+=l}};
// nose-in stalls: 60 degrees to the curb, as on 2nd Avenue and 21st Street
export const ANGLE={deg:58,deg21:70,pitch:2.75,depth:5.1};
// what is painted or skinned on a playing field: sport 1 ball, 2 soccer, 3 tennis, 4 basketball
export function field(l){if(l._f)return l._f;const r=l.ring,n=r.length,o=l._f={lines:[],home:null};let bl=0,ux=1,uz=0;for(let i=0;i<n;i++){const a=r[i],b=r[(i+1)%n],q=hyp(b[0]-a[0],b[1]-a[1]);if(q>bl){bl=q;ux=(b[0]-a[0])/q;uz=(b[1]-a[1])/q}}
  let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9;for(const p of r){const a=p[0]*ux+p[1]*uz,b=-p[0]*uz+p[1]*ux;a0=Math.min(a0,a);a1=Math.max(a1,a);b0=Math.min(b0,b);b1=Math.max(b1,b)}
  const L=(a,b,c,d,w=.1)=>o.lines.push([a*ux-b*uz,a*uz+b*ux,c*ux-d*uz,c*uz+d*ux,w]),rect=(x0,y0,x1,y1,w)=>{L(x0,y0,x1,y0,w);L(x1,y0,x1,y1,w);L(x1,y1,x0,y1,w);L(x0,y1,x0,y0,w)},arc=(x,y,R,f0,f1,w)=>{const k=Math.max(6,Math.ceil(R*(f1-f0)/.8));for(let i=0;i<k;i++){const f=f0+(f1-f0)*i/k,g=f0+(f1-f0)*(i+1)/k;L(x+Math.cos(f)*R,y+Math.sin(f)*R,x+Math.cos(g)*R,y+Math.sin(g)*R,w)}};
  const LL=a1-a0,WW=b1-b0,mx=(a0+a1)/2,my=(b0+b1)/2;
  if(l.sport===1&&n>4){let best=-1e9,h=null;for(let i=0;i<n;i++){const p=r[(i+n-1)%n],a=r[i],b=r[(i+1)%n],x=p[0]-a[0],z=p[1]-a[1],X=b[0]-a[0],Z=b[1]-a[1],q=hyp(x,z),Q=hyp(X,Z),c=Math.abs((x*X+z*Z)/(q*Q)),s=Math.min(q,Q,45)-c*60;if(s>best){best=s;h=[a[0],a[1],x/q,z/q,X/Q,Z/Q]}}
    const[hx,hz,ax,az,bx,bz]=h,D=hyp(ax+bx,az+bz)||1,cx=(ax+bx)/D,cz=(az+bz)/D,x=hx+cx*3,z=hz+cz*3;o.home=[x+cx*13,z+cz*13,19.5];for(const[u,v]of[[ax,az],[bx,bz]]){o.lines.push([x,z,x+u*55,z+v*55,.09]);const px=x+u*18.3,pz=z+v*18.3;o.lines.push([px-u*.2,pz-v*.2,px+u*.2,pz+v*.2,.4])}o.lines.push([x+(ax+bx)*18.3-cx*.2,z+(az+bz)*18.3-cz*.2,x+(ax+bx)*18.3+cx*.2,z+(az+bz)*18.3+cz*.2,.4],[x-cx*.2,z-cz*.2,x+cx*.2,z+cz*.2,.42])}
  else if(l.sport===2&&LL>60&&WW>34){const i=2.5,x0=a0+i,x1=a1-i,y0=b0+i,y1=b1-i;rect(x0,y0,x1,y1,.12);L(mx,y0,mx,y1,.12);arc(mx,my,Math.min(9.15,WW*.14),0,6.2832,.12);for(const[g,s]of[[x0,1],[x1,-1]]){const A=Math.min(16.5,LL*.16),H=Math.min(20.15,WW*.3);rect(Math.min(g,g+s*A),my-H,Math.max(g,g+s*A),my+H,.12);rect(Math.min(g,g+s*A/3),my-H*.45,Math.max(g,g+s*A/3),my+H*.45,.12)}}
  else if(l.sport===3){const k=Math.max(1,Math.round(LL/18.3)),long=LL/k>28||LL/k<13,N=long?Math.max(1,Math.round(WW/18.3)):k;for(let i=0;i<N;i++){const[cx,cy]=long?[mx,b0+WW*(i+.5)/N]:[a0+LL*(i+.5)/N,my];const R=(x0,y0,x1,y1)=>long?L(cx+x0,cy+y0,cx+x1,cy+y1,.06):L(cx+y0,cy+x0,cx+y1,cy+x1,.06),H=11.885,V=5.485,S=4.115,T=6.4;for(const s of[-1,1]){R(-H,s*V,H,s*V);R(-H,s*S,H,s*S);R(s*H,-V,s*H,V);R(s*T,-S,s*T,S)}R(-T,0,T,0)}}
  else if(l.sport===4){const x0=Math.max(a0+.8,mx-14),x1=Math.min(a1-.8,mx+14),y0=Math.max(b0+.8,my-7.5),y1=Math.min(b1-.8,my+7.5);rect(x0,y0,x1,y1,.06);L(mx,y0,mx,y1,.06);arc(mx,my,1.8,0,6.2832,.06);for(const[g,s]of[[x0,1],[x1,-1]]){rect(Math.min(g,g+s*5.8),my-2.45,Math.max(g,g+s*5.8),my+2.45,.06);arc(g+s*1.5,my,Math.min(6.75,(y1-y0)/2-.4),s>0?-1.5708:1.5708,s>0?1.5708:4.7124,.06)}}
  return o}
const q0=(s,b,sg)=>sg*(s.half-b.d+.22+(b.d+.75)/2);
// gravel lots the map does not know: south of the Flint, west of the Bessborough, by the red tower
const GRAVEL=[[-229.5,452,-262,442.5,15],[104,452,146,464,17],[122,443,150,451,16]];
export class Fields{
  constructor(w,r,q){this.w=w;this.r=r;this.q=q;const SP=this.SP=q?2048:1024,S1=this.S1=SP/2,S0=this.S0=q?1024:512;this.t1=q?.54:.8;this.t0=.125*1024/S0;
    const mk=(a,b,depth=1)=>{const t=new THREE.RenderTarget(a,b,{depth,depthBuffer:false,format:THREE.RGBAFormat,type:THREE.UnsignedByteType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false});t.texture.colorSpace=THREE.NoColorSpace;return t};
    const b=w.bounds,cw=b.maxX-b.minX,ch=b.maxZ-b.minZ;
    this.N=mk(S0*2,S0*2);this.M=mk(SP,SP,6);this.W=mk(SP*3/8,SP*27/32);this.E=mk(S1,S1);this.I=mk(S1,S1);
    this.c0=uniform(new THREE.Vector2(1e6,1e6));this.c1=uniform(new THREE.Vector2(1e6,1e6));this.p0=uniform(new THREE.Vector2(1e6,1e6));this.p1=uniform(new THREE.Vector2(1e6,1e6));this.org=new THREE.Vector2(b.minX,b.minZ);this.ext=new THREE.Vector2(cw,ch);
    this.sp0=.05*2048/SP;this.sp1=.15*2048/SP;
    this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);this.uH=uniform(new THREE.Vector2(1,1));this.uR=uniform(3);this.uS=uniform(new THREE.Vector2(1,1));
    this.L=new List();this.X=new List();this.T=new Tris();this.build();this.city()}
  build(){
    const blend=m=>{m.transparent=true;m.depthTest=m.depthWrite=false;m.blending=THREE.CustomBlending;m.blendEquation=m.blendEquationAlpha=THREE.MaxEquation;m.blendSrc=m.blendDst=m.blendSrcAlpha=m.blendDstAlpha=THREE.OneFactor;m.side=THREE.DoubleSide;m.fog=false;m.toneMapped=false;return m};
    const mask=c=>vec4(step(abs(c),.5),step(abs(c.sub(1)),.5),step(abs(c.sub(2)),.5),step(abs(c.sub(3)),.5));
    const stroke=()=>{const A=attribute('iA','vec4'),B=attribute('iB','vec4'),k=attribute('position','vec3');const d=A.zw.sub(A.xy),l=max(length(d),1e-4),u=select(l.greaterThan(2e-4),d.div(l),vec2(1,0)),e=B.x.add(this.uR);const p=mix(A.xy.sub(u.mul(e)),A.zw.add(u.mul(e)),k.x).add(vec2(u.y.negate(),u.x).mul(e.mul(k.y)));
      const m=blend(new THREE.NodeMaterial());m.vertexNode=vec4(p.x.div(this.uH.x),p.y.div(this.uH.y).negate(),0,1);const vp=varying(p.sub(A.xy)),vu=varying(u),vl=varying(l),vb=varying(B);
      const t=dot(vp,vu),n=abs(vp.y.mul(vu.x).sub(vp.x.mul(vu.y))),c=clamp(t,0,vl),rnd=vb.x.sub(length(vec2(t.sub(c),n))),box=min(vb.x.sub(n),min(t,vl.sub(t)));
      const sd=select(vb.z.greaterThan(.5),box,rnd),v=clamp(sd.div(this.uR.mul(2)).add(.5),0,1).mul(select(vb.w.greaterThan(0),step(vb.w.negate(),sd),float(1))); // w > 0: nothing further out than w
      const at=t.add(vb.w).div(1.5),inS=step(n,vb.x.add(.12)).mul(step(-.02,t)).mul(step(t,vl.add(.02))),saw=abs(fract(at).sub(.5)).mul(1.9).add(.03).mul(inS),slab=fract(floor(at).mul(.6180339)).mul(.40).add(.03).mul(inS); // walks: 1 at a joint to 0 at the middle of a slab, and a tone for each slab in the white channel
      m.fragmentNode=select(vb.z.greaterThan(1.5),vec4(slab,0,saw,0),mask(vb.y).mul(v));return m};
    const quad=(attr)=>{const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,-1,0,1,-1,0,1,1,0,0,1,0],3));g.setIndex([0,1,2,0,2,3]);return g};
    const sm=stroke();this.mk=()=>{const g=quad(),m=new THREE.Mesh(g,sm);m.frustumCulled=false;m.userData.cap=0;return m};
    this.ms=this.mk();this.me=this.mk();
    // polygons: which side of the edge
    const fg=this.fg=new THREE.BufferGeometry(),fm=blend(new THREE.NodeMaterial()),pa=attribute('position','vec3');fm.vertexNode=vec4(pa.x.div(this.uH.x),pa.y.div(this.uH.y).negate(),0,1);fm.fragmentNode=mask(varying(pa.z));this.mf=new THREE.Mesh(fg,fm);this.mf.frustumCulled=false;this.mf.userData.cap=0;
    // put side and distance together, strokes go on top
    const rm=new THREE.NodeMaterial();rm.depthTest=rm.depthWrite=false;rm.blending=THREE.NoBlending;rm.fog=false;rm.side=THREE.DoubleSide;const pq=attribute('position','vec3');rm.vertexNode=vec4(pq.xy,0,1);const uv=varying(vec2(pq.x.mul(.5).add(.5),pq.y.mul(-.5).add(.5))).mul(this.uS);const e=texture(this.E.texture,uv).level(0),i=texture(this.I.texture,uv).level(0);rm.fragmentNode=mix(e,vec4(1).sub(e),step(.5,i));
    const full=()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);return g};
    this.mr=new THREE.Mesh(full(),rm);this.mr.frustumCulled=false;this.mr.renderOrder=-1;const bm=new THREE.NodeMaterial();bm.depthTest=bm.depthWrite=false;bm.blending=THREE.NoBlending;bm.fog=false;bm.side=THREE.DoubleSide;bm.vertexNode=vec4(attribute('position','vec3').xy,0,1);bm.fragmentNode=vec4(0);this.mb=new THREE.Mesh(full(),bm);this.mb.frustumCulled=false;this.mb.renderOrder=-1;
    const sc=(...o)=>{const s=new THREE.Scene();s.add(...o);return s};this.sE=sc(this.me);this.sI=sc(this.mf);this.sR=sc(this.mr,this.ms);this.sP=sc(this.mb,this.mp=this.mk())}
  load(m,l){m.visible=l.n>0;if(!l.n)return;if(m.userData.cap<l.n){const c=m.userData.cap=Math.ceil(l.n*1.5/256)*256,g=m.geometry.clone();m.geometry.dispose();m.geometry=g;const ib=new THREE.InstancedInterleavedBuffer(new Float32Array(c*8),8,1);ib.setUsage(THREE.DynamicDrawUsage);m.userData.ib=ib;g.setAttribute('iA',new THREE.InterleavedBufferAttribute(ib,4,0));g.setAttribute('iB',new THREE.InterleavedBufferAttribute(ib,4,4))}
    const ib=m.userData.ib;ib.array.set(l.d.subarray(0,l.n*8));ib.needsUpdate=true;m.geometry.instanceCount=l.n}
  loadT(m,l){m.visible=l.n>0;if(!l.n)return;if(m.userData.cap<l.n){const c=m.userData.cap=Math.ceil(l.n*1.5/999)*999;const g=new THREE.BufferGeometry();m.geometry.dispose();m.geometry=g;const a=new THREE.BufferAttribute(new Float32Array(c*3),3);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute('position',a)}const a=m.geometry.attributes.position;a.array.set(l.d.subarray(0,l.n*3));a.needsUpdate=true;m.geometry.setDrawRange(0,l.n)}
  draw(scene,rt,x,y,w,h,clear,layer=0){const r=this.r,o=r.getRenderTarget(),ac=r.autoClear,mrt=r.getMRT(),cc=r.getClearColor(this._cc||(this._cc=new THREE.Color())).getHex(),ca=r.getClearAlpha();r.setMRT(null);r.setClearColor(0,0);rt.viewport.set(x,y,w,h);rt.scissor.set(x,y,w,h);rt.scissorTest=!clear;r.setRenderTarget(rt,layer);r.autoClear=clear;r.render(scene,this.cam);r.setRenderTarget(o);r.autoClear=ac;r.setMRT(mrt);r.setClearColor(cc,ca)}
  // one set of four channels into its place
  set(k,rt,x,y,w,h,cx,cz,hx,hz,R,res,layer=0){this.uH.value.set(hx,hz);this.uR.value=R;this.uS.value.set(w/this.E.width,h/this.E.height);const L=this.L,X=this.X,T=this.T;L.reset();X.reset();T.reset();this.gather(k,cx,cz,hx+R,hz+R,res);
    this.load(this.ms,L);this.load(this.me,X);this.loadT(this.mf,T);this.draw(this.sE,this.E,0,0,w,h,true);this.draw(this.sI,this.I,0,0,w,h,true);this.draw(this.sR,rt,x,y,w,h,false,layer)}
  tris(o){if(o._t)return o._t;const c=o.ring.map(p=>new THREE.Vector2(p[0],p[1]));let f=[];try{f=THREE.ShapeUtils.triangulateShape(c,[])}catch{}return o._t=f}
  poly(o,ch,cx,cz){const r=o.ring,n=r.length;for(let i=0;i<n;i++){const a=r[i],b=r[(i+1)%n];this.X.add(a[0]-cx,a[1]-cz,b[0]-cx,b[1]-cz,0,ch)}for(const t of this.tris(o))for(const i of t)this.T.add(r[i][0]-cx,r[i][1]-cz,ch)}
  ring(o,h,ch,cx,cz){const r=o.ring,n=r.length;for(let i=0;i<n;i++){const a=r[i],b=r[(i+1)%n];this.L.add(a[0]-cx,a[1]-cz,b[0]-cx,b[1]-cz,h,ch)}}
  path(p,h,ch,cx,cz){for(let i=1;i<p.length;i++)this.L.add(p[i-1][0]-cx,p[i-1][1]-cz,p[i][0]-cx,p[i][1]-cz,h,ch)}
  gather(k,cx,cz,hx,hz,res){const w=this.w,d=w.d,L=this.L,far=res>2,box=(g,m=0)=>g.box(cx-hx-m,cx+hx+m,cz-hz-m,cz+hz+m),wide=h=>Math.max(h,res*.32);const rel=(ax,az,bx,bz,h,ch,t=0,q=0)=>L.add(ax-cx,az-cz,bx-cx,bz-cz,h,ch,t,q);
    if(k==='A'){for(const i of box(w.gS)){const s=w.streets[i];if(!s.ys)this.path(s.pts,s.half,0,cx,cz)}
      for(const i of box(w.gV)){const s=d.svc[i];this.path(s.pts,s.half,s.alley?2:1,cx,cz)}
      for(const i of box(w.gB,10)){const b=d.bld[i];if(b.k===7)this.ring(b,9,1,cx,cz);else if(b.k===3||b.k===4)this.ring(b,5,3,cx,cz);else if(b.k===5||b.k===6)this.ring(b,2.5,3,cx,cz)}
      for(const i of box(w.gL)){const l=d.land[i];if(l.k===3||l.k===2&&l.sport>2)this.poly(l,1,cx,cz)}
      }
    else if(k==='B'){for(const i of box(w.gP)){const s=d.paths[i];this.path(s.pts,wide(s.half),[2,0,1][s.k],cx,cz)}
      for(const i of box(w.gB)){const q=d.bld[i].drv;if(q){rel(q[0],q[1],q[2],q[3],q[4]/2,2,1);if(!far&&q[5]!==undefined)rel(q[5],q[6],q[7],q[8],.55,2,1)}}
      for(const i of box(w.gL)){const l=d.land[i];if(l.k===5)this.poly(l,1,cx,cz);else if(l.k===2&&l.sport===1){const h=field(l).home;if(h)rel(h[0],h[1],h[0],h[1],h[2],1)}}
      if(!far){for(const i of box(w.gB)){const b=d.bld[i];if(!b.skip)this.poly(b,3,cx,cz)}if(w.treeGrid)for(const i of w.treeGrid.box(cx-hx,cx+hx,cz-hz,cz+hz)){const t=w.treeAt[i];if(!inCore(t[0],t[1]))rel(t[0],t[1],t[0]+.01,t[1],t[2]+.55,1)}}}
    else if(k==='C'){for(const s of this.bands(cx,cz,hx,hz))rel(s[0],s[1],s[2],s[3],s[4],0,1);
      for(const i of box(w.gL)){const l=d.land[i];if(l.k===8||l.k===6)this.poly(l,1,cx,cz);else if(l.k===4)this.poly(l,2,cx,cz);else if(l.k===2&&l.sport>2)this.poly(l,1,cx,cz)}
      if(w.pitGrid)for(const i of w.pitGrid.box(cx-hx,cx+hx,cz-hz,cz+hz)){const q=w.pits[i],c=Math.cos(q[2]),n=Math.sin(q[2]);rel(q[0]-c*.62,q[1]-n*.62,q[0]+c*.62,q[1]+n*.62,.62,2,1)}
      for(const q of GRAVEL)rel(q[0],q[1],q[2],q[3],q[4],3,1);for(const i of box(w.gR)){this.path(w.gRl[i].pts,2.2,3,cx,cz)}}
    else for(const i of box(w.gL)){const l=d.land[i],ch=l.k===1?0:l.k===7?1:l.k===10?2:l.k===2?3:-1;if(ch>=0)this.poly(l,ch,cx,cz)}}
  // unit pavers: the corner bulbs, and the strip behind the curb on 21st Street
  bands(cx,cz,hx,hz){const w=this.w,o=[];for(const i of w.gS.box(cx-hx,cx+hx,cz-hz,cz+hz)){const s=w.streets[i];if(s.ys||!s.core)continue;const b=s.bulb;for(const sg of[-1,1]){if(sg<0&&s.oneway&&s.tw)continue;if(b){const h=(b.d+.75)/2,q=sg*(s.half-b.d+.22+h);for(const e of[0,1]){const T=e?b.B:b.A;if(!T)continue;const tr=e?s.tB:s.tA;e?along(s.pts,q,s.len-T,tr*.5,null,(a,c,d,f)=>o.push([a,c,d,f,h])):along(s.pts,q,tr*.5,s.len-T,null,(a,c,d,f)=>o.push([a,c,d,f,h]))}}
        if(b?.M)for(const m of b.M)along(s.pts,q0(s,b,sg),m-MID+.35,s.len-m-MID+.35,null,(a,c,d,f)=>o.push([a,c,d,f,(b.d+.75)/2]));
        if(s.pave&&s.pave<3){const h=[0,.9,1][s.pave];along(s.pts,sg*(s.half+.19+h),(s.tA||0)*.6,(s.tB||0)*.6,null,(a,c,d,f)=>o.push([a,c,d,f,h]))}else if(s.pave===3&&sg===s.river)along(s.pts,sg*(s.half+2.7),2,2,null,(a,c,d,f)=>o.push([a,c,d,f,2.5]))}}return o}
  city(){const b=this.w.bounds,S=this.SP,S1=this.S1,hx=(b.maxX-b.minX)/2,hz=(b.maxZ-b.minZ)/2,cx=(b.minX+b.maxX)/2,cz=(b.minZ+b.maxZ)/2;['A','B','D'].forEach((k,i)=>{for(let j=0;j<4;j++)this.set(k,this.M,(j&1)*S1,(j>>1)*S1,S1,S1,cx+((j&1)-.5)*hx,cz+((j>>1)-.5)*hz,hx/2,hz/2,RNG.city,(b.maxX-b.minX)/S,3+i)});const g=this.W.width,k=this.W.height/3;this.set('D',this.W,0,k*2,g,k,cx,cz,hx,hz,RNG.city,(b.maxX-b.minX)/g)}
  update(x,z,force){const S1=this.S1,S0=this.S0,snap=(v,t)=>Math.round(v/(t*8))*t*8;let n=0;const go=(c,tex,S,slack,f)=>{const h=tex*S/2;if(!force&&Math.max(Math.abs(x-c.value.x),Math.abs(z-c.value.y))<slack||n&&!force)return;n++;const cx=snap(x,tex),cz=snap(z,tex);c.value.set(cx,cz);f(cx,cz,h)};
    go(this.p0,this.sp0,this.SP,9,(a,b,h)=>this.paint(0,a,b,h,this.sp0));
    go(this.c0,this.t0,S0,14,(a,b,h)=>['A','B','C','D'].forEach((k,i)=>this.set(k,this.N,(i&1)*S0,(i>>1)*S0,S0,S0,a,b,h,h,RNG.near,this.t0)));
    go(this.p1,this.sp1,this.SP,34,(a,b,h)=>this.paint(1,a,b,h,this.sp1));
    go(this.c1,this.t1,S1,60,(a,b,h)=>['A','B','C','D'].forEach((k,i)=>this.set(k,this.M,(i&1)*S1,(i>>1)*S1,S1,S1,a,b,h,h,RNG.mid,this.t1,2)));return n}
  paint(lv,cx,cz,h,res){const L=this.L;L.reset();const R=RNG.paint;this.uH.value.set(h,h);this.uR.value=R;const wd=v=>v<0?v/2:Math.max(v/2,res*.62),P=(ax,az,bx,bz,hw,ch,t=1,k=0)=>L.add(ax-cx,az-cz,bx-cx,bz-cz,hw,ch,t,k);const w=this.w,d=w.d,nd=w.graph.nodes;const B=[cx-h-1,cx+h+1,cz-h-1,cz+h+1];const hit=(a,b,c,e)=>!(Math.max(a,c)<B[0]||Math.min(a,c)>B[1]||Math.max(b,e)<B[2]||Math.min(b,e)>B[3]);
    const mark=(ax,az,bx,bz,hw,t=0,k=0)=>{if(hit(ax,az,bx,bz))P(ax,az,bx,bz,hw,2,t,k)},clip=res*1.6;
    // what drips from a parked car: a few spots under the engine
    const drip=(x,z,dx,dz,id)=>{const h=hash(id*1.31);if(h<.35)return;for(let k=0;k<1+h*2.6;k++){const a=(hash(id+k*7.7)-.5)*1.1,b=(hash(id+k*3.1)-.5)*.6;mark(x+dx*b-dz*a,z+dz*b+dx*a,x+dx*b-dz*a+.02,z+dz*b+dx*a,-.09+.06*hash(id+k*5.3))}};
    const ln=(s,o,a,b,wdt,ch,dash)=>along(s.pts,o,a,b,dash,(x0,z0,x1,z1)=>{if(hit(x0,z0,x1,z1))P(x0,z0,x1,z1,wd(wdt),ch)});
    for(const i of w.gS.box(...B)){const s=w.streets[i];if(s.ys)continue;const T=s.tA?s.tA+3.4:0,U=s.tB?s.tB+3.4:0,ang=s.angle;
      if(s.cls>=4||ang){
        if(!s.oneway){if(ang);else if(s.cls<5)ln(s,0,T,U,.11,1,s.core?null:[3,4.5]);else{ln(s,-.12,T,U,.1,1);ln(s,.12,T,U,.1,1)}
          if(!ang){const lf=Math.max(1,s.lanes>>1);for(let k=1;k<lf;k++){ln(s,k*3.4,T,U,.11,0,[3,6]);ln(s,-k*3.4,T,U,.11,0,[3,6])}}}
        else{for(let k=1;k<s.lanes;k++)ln(s,(k-s.lanes/2)*3.5,T,U,.11,0,[3,6]);if(s.cls>=8){ln(s,s.half-.7,0,0,.12,0);ln(s,-s.half+.7,0,0,.12,1)}else if(s.tw){const m=s.tw/2;ln(s,m<s.half-.7?-m+(ang?.75:.15):-s.half+.45,T,U,.12,1)}}}
      // stalls: nose-in at 60 degrees on the shopping streets, ticks for the parallel ones
      if(s.core&&s.half>5.2&&s.cls<8)for(const sg of[-1,1]){if(sg<0&&s.oneway&&s.tw)continue;const a=Math.max(T+3.4,s.bulb?.A?s.bulb.A+.6:0),b=Math.max(U+3.4,s.bulb?.B?s.bulb.B+.6:0);
        if(ang){const dg=(/^21st/.test(s.name)?ANGLE.deg21:ANGLE.deg)*Math.PI/180,c=Math.cos(dg),q=Math.sin(dg),D=ANGLE.depth,D0=D;for(let t=a;t<s.len-b;t+=ANGLE.pitch/q){if(s.bulb?.M?.some(m=>Math.abs(t-m)<MID+1.5||Math.abs(t+(sg>0?-1:1)*D0/q*c-m)<MID+1))continue;const g=at(s.pts,t);if(!g)break;const[x,z,dx,dz]=g,nx=-dz*sg,nz=dx*sg,f=sg>0?-1:1;const x0=x+nx*(s.half-.5),z0=z+nz*(s.half-.5),x1=x0-nx*D+dx*f*D*c/q,z1=z0-nz*D+dz*f*D*c/q;if(hit(x0,z0,x1,z1)){P(x0,z0,x1,z1,wd(.1),0);const H=hash(t*3.7+s.id*sg);if(!lv&&H>.55){const o=(H-.75)*.8;P(x0+dx*o,z0+dz*o,x1+dx*o,z1+dz*o,-.03,0)}drip(x0-nx*(1+H)-dx*f*ANGLE.pitch/2/q,z0-nz*(1+H)-dz*f*ANGLE.pitch/2/q,dx,dz,t+s.id*sg)}}}
        else for(let t=a+1;t<s.len-b;t+=6.52){const g=at(s.pts,t);if(!g)break;const[x,z,dx,dz]=g,nx=-dz*sg,nz=dx*sg,x0=x+nx*(s.half-.45),z0=z+nz*(s.half-.45),x1=x+nx*(s.half-2.35),z1=z+nz*(s.half-2.35);if(hit(x0,z0,x1,z1)){P(x0,z0,x1,z1,wd(.1),0);drip(x0-nx*.9+dx*sg*2,z0-nz*.9+dz*sg*2,dx,dz,t+s.id*sg)}}}
      // a line painted a hand beside the old one, which never quite went away
      if(!lv&&s.cls>=4&&!ang&&hash(s.id*23)>.45){const o=(hash(s.id*29)<.5?-1:1)*(.17+.08*hash(s.id*37));if(!s.oneway)ln(s,o+(s.cls>4?.12*Math.sign(o):0),T,U,-.06,1);else for(let k=1;k<s.lanes;k++)ln(s,(k-s.lanes/2)*3.5+o,T+1.3,U,-.06,0,[3,6])}
      this.repairs(s,mark,clip);
      // stop bars
      const bar=(n,A)=>{if(!(n.signal||n.stop||n.bar))return;const tr=A?s.tA:s.tB;if(!tr||s.oneway&&A)return;const m=tr+3.1+(n.bar||0);if(s.len<m+4)return;const g=at(s.pts,A?m:s.len-m);if(!g)return;const k=A?-1:1,rx=-g[3]*k,rz=g[2]*k,H=Math.min(s.half-(s.bulb?s.bulb.d+.3:.4),ang?5.6:s.lanes*1.75+.2),l0=s.oneway?-H:.2;P(g[0]+rx*l0,g[1]+rz*l0,g[0]+rx*H,g[1]+rz*H,Math.max(.25,res*.5),0)};bar(nd[s.a],true);bar(nd[s.b],false);
      // sealed cracks: across the lanes every few metres, a wandering seam along some of them
      const lim=s.half-.12;let t=(s.tA||0)*.4+2+hash(s.id*3.3)*8;const wob=(k,q)=>hash(s.id*7+k*13+q*1.7)-.5;
      for(let k=0;t<s.len-1&&k<200;k++){const h0=hash(s.id*17+k*31),g=at(s.pts,t);if(g&&Math.max(Math.abs(g[0]-cx),Math.abs(g[1]-cz))<h+s.half+2){const l0=h0<.6?-lim:-lim*h0*.5,l1=h0>.25?lim:lim*(.2+h0),n=Math.ceil((l1-l0)/.7);let e=0,px,pz;for(let q=0;q<=n;q++){const u=l0+(l1-l0)*q/n;e+=wob(k,q)*.42;const x=g[0]+g[2]*e-g[3]*u,z=g[1]+g[3]*e+g[2]*u;if(q)P(px,pz,x,z,Math.max(.018+h0*.03,res*.45),3,0);px=x;pz=z}}t+=5+hash(s.id*5+k)*15}
      if(hash(s.id*11)>.35){const o0=(hash(s.id*13)<.5?-1:1)*(s.half*.5+(hash(s.id*19)-.5));let e=0,px,pz,q=0;for(let v=(s.tA||0)*.5;v<s.len-(s.tB||0)*.5;v+=1.1,q++){e=e*.94+wob(977,q)*.2;const g=at(s.pts,v);if(!g)break;const x=g[0]-g[3]*(o0+e),z=g[1]+g[2]*(o0+e);if(q&&hash(s.id+(v/14|0)*7)>.3&&hit(px,pz,x,z))P(px,pz,x,z,Math.max(.022,res*.45),3,0);px=x;pz=z}}}
    for(const n of this.ends(w.gS.box(...B)))for(const m of this.turns(n))mark(m[0],m[1],m[2],m[3],m[4]);
    for(const i of w.gC.box(...B)){const c=d.cross[i],p=c.pts;if(p.length<2)continue;const core=inCore(p[0][0],p[0][1]);if(c.zebra&&!core){along(p,0,.2,.2,[.5,1.12],(a,b,e,f)=>{const mx=(a+e)/2,mz=(b+f)/2,l=hyp(e-a,f-b)||1,nx=-(f-b)/l*1.35,nz=(e-a)/l*1.35;P(mx-nx,mz-nz,mx+nx,mz+nz,l/2,0)})}else if(core)for(const o of[-1.55,1.55]){along(p,o,.25,.25,null,(a,b,e,f)=>P(a,b,e,f,wd(.24),0));if(!lv&&i%3)along(p,o+(i%2?.3:-.3),.25,.25,null,(a,b,e,f)=>P(a,b,e,f,.03,0,1,0))}}
    for(const i of w.gV.box(...B)){const s=d.svc[i];if(s.alley||s.half!==2.9)continue;for(const o of[-1,1])for(let t=4,L=slen(s);t<L-4;t+=2.76){const g=at(s.pts,t);if(!g)break;const nx=-g[3]*o,nz=g[2]*o;P(g[0]+nx*3,g[1]+nz*3,g[0]+nx*8,g[1]+nz*8,wd(.1),0);drip(g[0]+nx*6.7+g[2]*1.38,g[1]+nz*6.7+g[3]*1.38,g[2],g[3],t+i*o)}}
    for(const i of w.gL.box(...B)){const l=d.land[i];if(l.k===2)for(const[a,b,c,e,q]of field(l).lines)if(hit(a,b,c,e))P(a,b,c,e,wd(q),0)}
    if(!lv)for(const i of w.gP.box(...B)){const s=d.paths[i];if(s.k)continue;let v=0;for(let j=1;j<s.pts.length;j++){const a=s.pts[j-1],b=s.pts[j],l=hyp(b[0]-a[0],b[1]-a[1]);if(l>.02&&hit(a[0],a[1],b[0],b[1])&&!inCore((a[0]+b[0])/2,(a[1]+b[1])/2))P(a[0],a[1],b[0],b[1],s.half,2,2,v+1.5*(i*37%701));v+=l}}
    this.load(this.mp,L);this.draw(this.sP,this.M,0,0,this.SP,this.SP,false,lv)}
  // ---- forty winters of digging: trenches from the curb, strips along a pipe, a ring round every manhole, cold patch in the holes
  repairs(s,mark,clip){const L=s.mk||(s.mk=this.dig(s));for(const m of L)mark(m[0],m[1],m[2],m[3],m[4],m[5]===1?1:0,m[5]===2?0:clip)}
  dig(s){const o=[],I=irons(s),h=k=>hash(s.id*1.73+k*9.17),lim=s.half,box=(ax,az,bx,bz,w)=>o.push([ax,az,bx,bz,w,1]);
    for(const[t,q]of I.holes){const g=at(s.pts,t);if(!g)continue;const x=g[0]-g[3]*q,z=g[1]+g[2]*q,r=h(t);if(r<.42)o.push([x,z,x+.02,z,.74+r*.3,0]);else{const w=.72+r*.25;box(x-g[2]*w,z-g[3]*w,x+g[2]*w,z+g[3]*w,w)}}
    for(const[t,q]of I.drains){const g=at(s.pts,t);if(!g)continue;const e=q-Math.sign(q)*.12,x=g[0]-g[3]*e,z=g[1]+g[2]*e;box(x-g[2]*.72,z-g[3]*.72,x+g[2]*.72,z+g[3]*.72,.52)}
    if(s.cls>=8||s.len<24)return o;const a=(s.tA||0)+3,b=s.len-(s.tB||0)-3;
    for(let k=0,t=a+h(1)*26;t<b-3;k++,t+=16+h(k+2)*52){const r=h(k+40),g=at(s.pts,t),sg=r<.5?-1:1;if(!g)break;const[x,z,dx,dz]=g,P2=(v,u)=>[x+dx*v-dz*u,z+dz*v+dx*u];
      if(r<.36){const w=.42+h(k+60)*.45,u=(h(k+80)-.35)*lim*1.3,A=P2(0,sg*(lim-.02)),B=P2((h(k+90)-.5)*.8,sg*-u);box(...A,...B,w)} // service trench from the curb
      else if(r<.62){const w=.38+h(k+61)*.55,l=5+h(k+81)*17,u=sg*(1.2+h(k+91)*(lim-2.6)),g2=at(s.pts,Math.min(b,t+l));if(g2){const A=P2(0,u);box(...A,g2[0]-g2[3]*u,g2[1]+g2[2]*u,w)}} // along a pipe
      else{const u=sg*h(k+92)*(lim-1);for(let q=0,n=2+(h(k+62)*3|0);q<n;q++){const A=P2(hash(q+k*5+s.id)*1.5,u+hash(q*3+k+s.id)*.9),l=hash(q*7+k+s.id)*.7;o.push([...A,A[0]+dx*l,A[1]+dz*l,.16+.24*hash(q*9+k+s.id),0])}}} // cold patch, thrown in and rolled flat
    // brakes: two black lines, sometimes a little curved
    if(h(200)<.3+(s.cls>=4?.25:0)){const t=a+h(201)*(b-a-16),u=(h(202)<.5?-1:1)*(s.oneway?0:1.7),l=5+h(203)*11,c=(h(204)-.5)*.02;if(t>a)for(const q of[-.78,.78]){let p=null;for(let v=0;v<=l;v+=l/4){const g=at(s.pts,t+v),e=u+q+c*v*v;if(!g)break;const n=[g[0]-g[3]*e,g[1]+g[2]*e];if(p)o.push([...p,...n,-.05,2]);p=n}}}
    return o}
  // ---- crossings: the way tyres go through, straight on and round the corners, and rubber behind the stop lines
  ends(l){const o=new Set();for(const i of l){const s=this.w.streets[i];if(s.ys)continue;if(s.tA)o.add(s.a);if(s.tB)o.add(s.b)}return o}
  turns(n){const C=this.tc||(this.tc=new Map());let o=C.get(n);if(o)return o;C.set(n,o=[]);if(!this.at){this.at=new Map();for(const s of this.w.streets){if(s.ys||s.cls>=8)continue;for(const[k,A]of[[s.a,1],[s.b,0]]){let l=this.at.get(k);if(!l)this.at.set(k,l=[]);l.push([s,A])}}}
    const N=this.w.graph.nodes[n],In=[],Out=[];for(const[s,A]of this.at.get(n)||[]){const tr=(A?s.tA:s.tB)+2.2;if(s.len<tr+3)continue;const g=at(s.pts,A?tr:s.len-tr);if(!g)continue;const k=A?1:-1,ox=g[2]*k,oz=g[3]*k,m=s.oneway?(s.lanes%2?[0]:[-1.7,1.7]):s.lanes>3?[1.7,5.1]:[1.7];
      // f = the way traffic goes, right of it = (-fz, fx)
      const put=(l,fx,fz)=>l.push({s,A,fx,fz,ox,oz,c:Math.max(s.cls,s.core?4:0),p:m.map(q=>[g[0]-fz*q,g[1]+fx*q])});if(!s.oneway||!A)put(In,-ox,-oz);if(!s.oneway||A)put(Out,ox,oz)}
    const two=(P,hw)=>{let p=null;for(let i=0;i<P.length;i++){const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],l=hyp(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l*.78,nz=(b[0]-a[0])/l*.78,q=[P[i][0]+nx,P[i][1]+nz,P[i][0]-nx,P[i][1]-nz];if(p){o.push([p[0],p[1],q[0],q[1],hw],[p[2],p[3],q[2],q[3],hw])}p=q}};
    In.forEach((i,I)=>{const H=k=>hash(n*3.1+I*17+k*5.9);
      Out.forEach((j,J)=>{const dot=i.fx*j.fx+i.fz*j.fz,cr=i.fx*j.fz-i.fz*j.fx;if(dot<-.6)return;
        if(Math.abs(cr)<.35){if(j.c+i.c>5)i.p.forEach((a,k)=>{const b=j.p[Math.min(k,j.p.length-1)];two([[a[0]-i.fx*2,a[1]-i.fz*2],a,b,[b[0]+j.fx*2,b[1]+j.fz*2]],-.2)});return}
        const a=cr>0?i.p[i.p.length-1]:i.p[0],b=cr>0?j.p[j.p.length-1]:j.p[0],X=b[0]-a[0],Z=b[1]-a[1],u=(X*j.fz-Z*j.fx)/cr;if(u<.5)return;const c=[a[0]+i.fx*u,a[1]+i.fz*u],P=[];for(let k=0;k<=6;k++){const t=k/6,q=1-t;P.push([a[0]*q*q+2*c[0]*q*t+b[0]*t*t,a[1]*q*q+2*c[1]*q*t+b[1]*t*t])}
        if(i.c+j.c>5||cr>0)two(P,i.c+j.c>7?-.2:-.28);if(H(J+2)<.09)two(P.slice(0,4),-.07)});
      if(N.signal||N.stop)for(const p of i.p)if(H(p[0]|0)<.42){const l=3+H(9)*9,x=p[0]-i.fx*(1+H(8)*3),z=p[1]-i.fz*(1+H(8)*3);two([[x-i.fx*l,z-i.fz*l],[x,z]],-.055)}});
    return o}
  dispose(){for(const t of[this.N,this.M,this.W,this.E,this.I])t.dispose();for(const m of[this.ms,this.me,this.mf,this.mp,this.mr,this.mb]){m.geometry.dispose();m.material.dispose()}}
}
const slen=s=>{if(s.L)return s.L;let L=0;for(let i=1;i<s.pts.length;i++)L+=hyp(s.pts[i][0]-s.pts[i-1][0],s.pts[i][1]-s.pts[i-1][1]);return s.L=L};
