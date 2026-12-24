// Lawns, weeds and prairie grass around the player. Square metres of blades follow the camera; which ones grow, how tall and what
// colour comes from the same maps the ground is painted from, so blades stop exactly at a walk and fade into the painted lawn.
import * as THREE from 'three/webgpu';
import {Fn,If,attribute,varyingProperty,texture,uniform,int,float,vec2,vec3,vec4,mix,smoothstep,step,sin,cos,fract,floor,abs,max,min,dot,normalize,length,positionPrevious,cameraPosition,cross,select,sign,log2,dFdx,dFdy} from 'three/tsl';
import {U} from './env.js';
import {T as GT,G} from './tex.js';
import {F,PlantMaterial,windAt,viewN,facing,dither,library,VIEW} from './flora.js';
import {Y,rnd} from './flora-tex.js';
import {inRing} from '../core/data.js';
import {leafy} from './ground-geo.js';
const {hypot}=Math,N=96,TAU=Math.PI*2;
const h2=p=>fract(sin(dot(p,vec2(12.9898,78.233))).mul(43758.5453));
const V={n:varyingProperty('vec3','gGN'),c:varyingProperty('vec3','gGC'),k:varyingProperty('vec3','gGK'),uv:varyingProperty('vec3','gGU')};
// the lawn's own colour and health at a spot; the same recipe as ground-mat.js, read once per blade
function turf(fields,xz){
  const rot=(v,a)=>{const c=Math.cos(a),s=Math.sin(a);return vec2(v.x.mul(c).sub(v.y.mul(s)),v.x.mul(s).add(v.y.mul(c)))},nz=(m,a,l)=>{const t=texture(GT.galb,rot(xz,a).div(m)).depth(int(G.noise)).level(l);return vec4(max(t.rgb,vec3(1e-5)).pow(vec3(.4545)),t.a)};
  const n0=nz(410,.5,1).toVar(),n1=nz(63,1.1,1).toVar(),n2=nz(9.1,.3,2).toVar();let bad=float(-3).toVar(),wall=float(-3).toVar(),D=vec4(-16).toVar();
  if(fields){const S0=fields.S0,S1=fields.S1,FS=S1*2,h0=S0*fields.t0/2,q=xz.sub(fields.c0).div(h0).toVar(),s=(x,y)=>texture(fields.F.texture,q.mul(.5).add(.5).mul(S0).add(vec2(x,y)).div(FS)).level(0).sub(.5).mul(6);const A=s(S1,S1).toVar(),B=s(S1+S0,S1).toVar(),C=s(S1,S1+S0).toVar();
    bad.assign(max(max(max(A.x,A.y),max(A.z,A.w)),max(max(max(B.x,B.y),max(B.z,B.w)),max(max(C.x,C.y),max(C.z,C.w)))));bad.assign(mix(float(9),bad,step(max(abs(q.x),abs(q.y)),.985)));wall.assign(B.w);
    const u=xz.sub(vec2(fields.org.x,fields.org.y)).div(vec2(fields.ext.x,fields.ext.y)).clamp(.001,.999);D.assign(texture(fields.W.texture,vec2(u.x,u.y.add(2).div(3))).level(0).sub(.5).mul(32))}
  const park=smoothstep(-6,6,D.x).toVar(),pitch=smoothstep(-1,1.5,D.w),field=smoothstep(-3,3,D.z);
  const dry=n0.x.sub(.42).mul(1.7).add(n1.y.sub(.45).mul(1.5)).add(n2.z.sub(.5).mul(.55)).mul(field.mul(.55).add(.45)).sub(.08).sub(pitch.mul(.12)).add(field.mul(1.08)).clamp().toVar();
  const c=mix(vec3(.082,.108,.036),vec3(.090,.108,.038),smoothstep(.42,.58,n2.w)).mul(mix(vec3(.80,.97,.72),vec3(1.22,1.06,.86),n1.x.mul(.6).add(n2.y.mul(.4)))).mul(n2.x.mul(.35).add(.82)).toVar();
  c.assign(mix(c,vec3(.165,.137,.077),smoothstep(-.18,.18,dry.sub(.62)).mul(.8)).mul(mix(vec3(1),vec3(1.10,1.02,.95),dry)));
  const wear=smoothstep(.62,.86,n1.z.mul(.45).add(n2.z.mul(.55))).mul(.75);return{n1,n2,bad,wall,dry,park,pitch,c,wear,wood:smoothstep(-3,5,D.y)}}
// how many blades to a square metre, d metres away
const DEN=d=>1/(1+(d/5)**1.7);
export class Grass{
  constructor(world,opt={}){
    this.w=world;const q=this.q=typeof opt.q==='number'?opt.q:{low:0,medium:1,high:2}[opt.quality]??opt.quality??2;this.opt=opt;this.season=opt.season;this.win=opt.season==='winter';this.group=new THREE.Group();this.group.name='grass';this.stats={};
    this.R=[20,30,36][q];this.RL=[30,42,46][q];this.K=[380,820,1250][q];
    this.Yc=new Float32Array(N*N);this.Ec=new Float32Array(N*N);this.Wc=new Float32Array(N*N);this.key=new Int32Array(N*N*2).fill(1e9);this.flag=new Uint8Array(N*N);this.fkey=new Int32Array(N*N*2).fill(1e9);
    this.cells={clear:()=>{this.key.fill(1e9);this.fkey.fill(1e9)}};this.foot=uniform(new THREE.Vector3(0,-99,0));this.px=uniform(.0013);this.made=false}
  build(ground){this.made=true;const f=ground?.fields||null;this.road=ground?.road||null;const lib=library(this.season,this.q);
    if(!this.win){const m=this.lawnMat=this.lawn(f);this.rings=[[0,1],[4.6,DEN(4)],[10.5,DEN(9.6)],[19,DEN(18)]].map(([d,k],i,l)=>{const n=Math.ceil(this.K*k),cap=[90,260,620,1500][i],o=this.mesh('lawn '+i,this.blades(n),cap,m);o.userData.from=d;o.userData.n=n;return o});this.weeds=this.mesh('weeds',weedGeo(),420,this.weedMat=this.weed(f))}else this.rings=[];
    this.tall=this.mesh('tall grass',tallGeo(),2200,this.tallMat=this.tallM(f,lib));this.lib=lib}
  blades(n){if(!this.B){const r=rnd(77),K=this.K,P=new Float32Array(K*9),A=new Float32Array(K*12);// blades stand in clumps, some closer, some loose
      const cl=[];for(let i=0;i<46;i++)cl.push([r(),r(),r()]);for(let i=0;i<K;i++){const c=cl[r()*cl.length|0],w=r()<.72,g=()=>(r()+r()+r()-1.5)*.13;let x=w?c[0]+g():r(),z=w?c[1]+g():r();x-=Math.floor(x);z-=Math.floor(z);const a=r(),b=w?c[2]:r();for(let j=0;j<3;j++){P.set([j===2?0:j?1:-1,j===2?1:0,(i+.5)/K],(i*3+j)*3);A.set([x,z,a,b],(i*3+j)*4)}}
      this.B={p:new THREE.BufferAttribute(P,3),a:new THREE.BufferAttribute(A,4)}}
    const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',this.B.p);g.setAttribute('bl',this.B.a);g.setDrawRange(0,n*3);return g}
  mesh(name,g,cap,mat){for(const[k,s]of[['iC',4],['iY',4],['iE',4]]){const a=new THREE.InstancedBufferAttribute(new Float32Array(cap*s),s);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a)}g.instanceCount=0;g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e6);const m=new THREE.Mesh(g,mat);m.name=name;m.frustumCulled=false;m.receiveShadow=true;m.castShadow=false;m.visible=false;m.matrixAutoUpdate=false;m.userData.cap=cap;this.group.add(m);return m}
  // corner values blended over the square
  spot(l){const i=attribute('iY','vec4'),e=attribute('iE','vec4'),b=v=>mix(mix(v.x,v.y,l.x),mix(v.z,v.w,l.x),l.y);return{y:b(i).toVar(),e:b(e).toVar()}}
  lawn(f){const m=new PlantMaterial({side:THREE.DoubleSide});const R=this.R;
    m.positionNode=Fn(()=>{const C=attribute('iC','vec4'),p=attribute('position','vec3'),b=attribute('bl','vec4'),ch=h2(C.xy.mul(.37)).toVar();const l0=vec2(mix(b.x,b.x.oneMinus(),step(.5,ch)),mix(b.y,b.y.oneMinus(),step(.5,fract(ch.mul(7))))),l=mix(l0,l0.yx,step(.5,fract(ch.mul(31)))).toVar();const xz=C.xy.add(l).toVar(),d=length(xz.sub(F.eye.xz)).toVar();
      const out=vec3(xz.x,-900,xz.y).toVar();positionPrevious.assign(out);const den=float(1).div(d.div(5).pow(1.7).add(1));
      If(p.z.lessThan(den).and(d.lessThan(R)),()=>{const s=this.spot(l),t=turf(f,xz),bad=max(t.bad,s.e.add(.17)).add(b.z.sub(.5).mul(.028)).toVar(),r1=b.z,r2=fract(b.z.mul(17.3).add(ch)),r3=fract(b.z.mul(71.9).add(ch.mul(3)));
        const thin=t.wear.add(t.wood.mul(.75)).add(smoothstep(-.34,-.04,bad).mul(t.n2.x).mul(.55)).add(step(s.y,.9)).toVar();
        If(bad.lessThan(-.014).and(r2.greaterThan(thin)),()=>{const wild=C.z,edge=smoothstep(-.10,-.03,bad);
          // park mowers leave stripes: grass laid one way, then back
          const sx=xz.x.mul(.819).add(xz.y.mul(.574)).div(1.25),st=step(.5,fract(sx.mul(.5))).mul(2).sub(1).mul(t.park.mul(wild.oneMinus())).toVar();
          const H=mix(float(.031).add(r1.mul(.018)).add(b.w.mul(.016)).mul(t.n2.w.mul(.7).add(.66)),float(.09).add(r1.mul(.13)),wild).mul(edge.mul(.55).add(1)).mul(float(1).sub(smoothstep(R*.70,R,d.add(r3.mul(5))))).toVar();
          const fd=length(xz.sub(this.foot.xz)),pr=smoothstep(.36,.10,fd).mul(step(abs(s.y.sub(this.foot.y)),.4));H.mulAssign(pr.mul(-.7).add(1));
          const a=r2.mul(TAU),lean=vec2(cos(a),sin(a)).mul(r3.mul(.62).add(.12)).add(vec2(-.574,.819).mul(st.mul(.52))).toVar(),to=normalize(F.eye.xz.sub(xz)),sd=normalize(mix(vec2(sin(a),cos(a).negate()),vec2(to.y,to.x.negate()),.62)).toVar();
          const w=max(float(.0030).add(r3.mul(.0014)),d.mul(this.px)).mul(mix(float(1),float(1.5),wild)).toVar(),tp=p.y;const base=vec3(xz.x,s.y.sub(.006),xz.y).toVar(),o=vec3(sd.x.mul(p.x).mul(w).mul(.5).add(lean.x.mul(H).mul(tp)),H.mul(tp),sd.y.mul(p.x).mul(w).mul(.5).add(lean.y.mul(H).mul(tp)));
          const wd=t0=>{const g=sin(t0.mul(3.1).sub(xz.x.mul(1.7)).sub(xz.y.mul(1.2)).add(r1.mul(2))).mul(.5).add(sin(t0.mul(1.1).sub(xz.x.mul(.31)).sub(xz.y.mul(.22)))).add(.6);return U.wind.mul(g.mul(H).mul(tp).mul(.38))};
          out.assign(base.add(o).add(wd(F.t)));positionPrevious.assign(base.add(o).add(wd(F.t0)));
          V.n.assign(normalize(vec3(lean.x.mul(.40).add(to.x.mul(.22)),1,lean.y.mul(.40).add(to.y.mul(.22)))));
          const straw=step(.90,r3.add(t.dry.mul(.12))),tone=r1.mul(.50).add(.76).add(b.w.sub(.5).mul(.30));V.c.assign(mix(t.c.mul(mix(vec3(.90,1.03,.74),vec3(1.16,1.05,.92),fract(r3.mul(9)))),vec3(.20,.165,.093),straw.mul(.8)).mul(tone).mul(st.mul(.085).mul(smoothstep(R*.9,R*.4,d)).add(1)));V.k.assign(vec3(tp,mix(float(.42),float(1),smoothstep(0,.9,tp)),0))})});
      return out})();
    m.colorNode=V.c.mul(mix(float(.52),float(1.42),V.k.x));m.normalNode=viewN(normalize(V.n));m.aoNode=V.k.y;m.roughnessNode=U.wet.mul(-.3).add(.72);m.trans=V.k.x.mul(.75);m.leaf=float(.8);return m}
  weed(f){const m=new PlantMaterial({side:THREE.DoubleSide});// dandelions in flower and in seed, clover heads, a few early leaves
    m.positionNode=Fn(()=>{const C=attribute('iC','vec4'),p=attribute('position','vec3'),b=attribute('bl','vec4'),c=attribute('col','vec3'),id=C.xy.add(b.x.mul(37.7)),r=h2(id.mul(.53)).toVar(),r2=fract(r.mul(91.7)),r3=fract(r.mul(311.3)),l=vec2(r2.mul(.9).add(.05),r3.mul(.9).add(.05)).toVar(),xz=C.xy.add(l).toVar(),d=length(xz.sub(F.eye.xz));const out=vec3(xz.x,-900,xz.y).toVar();positionPrevious.assign(out);
      If(r.lessThan(b.y).and(d.lessThan(17)),()=>{const s=this.spot(l),t=turf(f,xz),pat=smoothstep(.44,.60,mix(t.n2.y,t.n1.w,.45));If(max(t.bad,s.e.add(.17)).lessThan(-.09).and(r.div(b.y).lessThan(mix(float(1),pat,b.z))).and(s.y.greaterThan(1)),()=>{const a=r3.mul(TAU),ca=cos(a),sa=sin(a),k=r2.mul(.5).add(.75).mul(float(1).sub(smoothstep(12,17,d))),q=vec3(p.x.mul(ca).add(p.z.mul(sa)),p.y,p.z.mul(ca).sub(p.x.mul(sa))).mul(k);const w=t0=>U.wind.mul(sin(t0.mul(2.7).sub(xz.x.mul(1.7)).add(r2.mul(3))).add(.4).mul(p.y).mul(.22));
        const o=vec3(xz.x,s.y,xz.y).add(q);out.assign(o.add(w(F.t)));positionPrevious.assign(o.add(w(F.t0)));V.c.assign(c.mul(r3.mul(.4).add(.8)));V.n.assign(vec3(q.x.mul(5),1,q.z.mul(5)));V.k.assign(vec3(b.w,float(1),0))})});return out})();
    m.colorNode=V.c;m.normalNode=viewN(normalize(V.n));m.roughnessNode=float(.8);m.trans=float(.4);m.leaf=float(1);return m}
  tallM(f,lib){const T=lib.T,win=this.win,m=new PlantMaterial({side:THREE.DoubleSide}),R=this.RL;
    m.positionNode=Fn(()=>{const C=attribute('iC','vec4'),p=attribute('position','vec3'),b=attribute('bl','vec4'),r=h2(C.xy.mul(.71).add(b.x.mul(13.1))).toVar(),r2=fract(r.mul(57.3)),r3=fract(r.mul(173.9)),l=vec2(r2,r3),xz=C.xy.add(l).toVar(),d=length(xz.sub(F.eye.xz)).toVar();const out=vec3(xz.x,-900,xz.y).toVar();positionPrevious.assign(out);
      If(d.lessThan(R).and(r.lessThan(C.z.mul(1.05))),()=>{const s=this.spot(l),t=turf(f,xz);If(max(t.bad,s.e.add(.17)).lessThan(-.16).and(s.y.greaterThan(.25)),()=>{const a=r3.mul(TAU).add(b.y),H=float(.34).add(r2.mul(.42)).add(t.n2.x.mul(.34)).mul(win?.8:1).mul(float(1).sub(smoothstep(R*.62,R,d.add(r2.mul(6))))).mul(mix(float(1),float(.55),t.wood)).toVar(),W=H.mul(1.05).add(.12);
          const q=vec3(cos(a).mul(p.x).mul(W),p.y.mul(H),sin(a).mul(p.x).mul(W)),root=vec3(xz.x,s.y.sub(.02),xz.y);const w=t0=>{const g=sin(t0.mul(1.9).sub(xz.x.mul(.55)).sub(xz.y.mul(.38))).mul(.5).add(sin(t0.mul(.8).sub(xz.x.mul(.09)).sub(xz.y.mul(.07)))).add(.7);return U.wind.mul(g.add(sin(t0.mul(5).add(r.mul(40))).mul(.12)).mul(p.y.mul(p.y)).mul(H).mul(.62))};
          out.assign(root.add(q).add(w(F.t)));positionPrevious.assign(root.add(q).add(w(F.t0)));V.uv.assign(vec3(p.x.add(.5),p.y.oneMinus(),select(r2.lessThan(.55),float(Y.tuft),float(Y.seed))));const to=normalize(F.eye.xz.sub(xz));V.n.assign(normalize(vec3(to.x.mul(.35),1,to.y.mul(.35))));
          const g=win?vec3(1.05,1.0,.95):mix(vec3(.66,.76,.58),vec3(.88,.80,.70),t.dry.mul(.75).add(r3.mul(.4)).clamp());V.c.assign(g.mul(r2.mul(.4).add(.8)));V.k.assign(vec3(p.y,mix(float(.35),float(1),p.y),0))})});return out})();
    const L=V.uv.z.add(.5).floor().toInt(),smp=texture(T.col,V.uv.xy.clamp(.004,.996)).depth(L);const lm=max(log2(max(dot(dFdx(V.uv.xy),dFdx(V.uv.xy)),dot(dFdy(V.uv.xy),dFdy(V.uv.xy))).mul(T.n*T.n).add(1e-9)).mul(.5),0),n=dither();
    m.maskNode=smp.a.mul(lm.mul(.08).add(1)).greaterThan(float(.42).add(n.sub(.45).mul(lm.sub(.5).mul(.5).clamp()).mul(.7)));m.colorNode=vec4(smp.rgb.mul(V.c).mul(V.k.x.mul(.7).add(.42)),1);m.normalNode=facing(viewN(normalize(V.n)),float(1));m.aoNode=V.k.y;m.roughnessNode=float(.85);m.trans=V.k.x.mul(.8);m.leaf=float(1);return m}
  corner(i,j){const a=((i%N)+N)%N,b=((j%N)+N)%N,k=b*N+a;if(this.key[k*2]===i&&this.key[k*2+1]===j)return k;this.key[k*2]=i;this.key[k*2+1]=j;const w=this.w,y=w.terrain(i,j);this.Yc[k]=y;this.Ec[k]=this.road?this.road.e(i,j):w.surfaceAt(i,j)==='grass'?-3:3;
    const sl=hypot(w.terrain(i+2.5,j)-w.terrain(i-2.5,j),w.terrain(i,j+2.5)-w.terrain(i,j-2.5))/5;let v=y<17&&y>.3?Math.min(1,Math.max(0,(sl-.15)*9)):0;if(y<2.4&&y>.3)v=Math.max(v,.5);for(const q of w.lgrid.at(i,j)){const l=w.d.land[q];if((l.k===7||l.k===10)&&inRing(i,j,l.ring))v=Math.max(v,l.k===7?.75:.9);else if(l.k===1&&sl<.24&&inRing(i,j,l.ring))v=0;else if(l.k===2)v=0}this.Wc[k]=v;return k}
  look(i,j){const a=((i%N)+N)%N,b=((j%N)+N)%N,k=b*N+a;if(this.fkey[k*2]===i&&this.fkey[k*2+1]===j)return this.flag[k];this.fkey[k*2]=i;this.fkey[k*2+1]=j;const w=this.w;let g=0;for(const[u,v]of SPOTS)if(w.surfaceAt(i+u,j+v)==='grass'||leafy(i+u,j+v)){g=1;break}return this.flag[k]=g}
  // x,z = where the player is. p (optional) = feet, so grass gives way underfoot
  update(x,z,dt,p){if(!this.made){const g=this.opt.ground||this.w.ground||globalThis.__game?.vis?.ground;if(!g?.fields&&!this.opt.alone&&(this.tries=(this.tries||0)+1)<3)return;this.build(g?.fields?g:null)}
    if(p?.y!==undefined)this.foot.value.set(p.x,p.y,p.z);const e=F.eye.value,ex=e.x,ez=e.z,all=[...this.rings,this.weeds,this.tall];const gy=this.w.terrain(ex,ez);if(e.y-gy>45||!ex&&!ez){for(const m of all)if(m)m.visible=false;return}
    const c=VIEW.cam;if(c)this.px.value=2.3/(c.projectionMatrix.elements[5]*(VIEW.h||900));const pl=VIEW.pl,R=this.R,RL=this.RL,ci=Math.floor(ex),cj=Math.floor(ez),cn=this.cn||(this.cn=[0,0,0,0]);cn.fill(0);let nw=0,nt=0;const r=Math.ceil(RL);
    for(let dj=-r;dj<=r;dj++)for(let di=-r;di<=r;di++){const i=ci+di,j=cj+dj,dx=i+.5-ex,dz=j+.5-ez,d2=dx*dx+dz*dz;if(d2>RL*RL)continue;let see=true;for(let k=0;k<VIEW.n;k++)if(pl[k*4]*(i+.5)+pl[k*4+1]*gy+pl[k*4+2]*(j+.5)+pl[k*4+3]<-2.6-Math.sqrt(d2)*.35*(k>1?1:0)){see=false;break}if(!see||!this.look(i,j))continue;
      const a=this.corner(i,j),b=this.corner(i+1,j),f=this.corner(i,j+1),g=this.corner(i+1,j+1),W=this.Wc,wild=Math.max(W[a],W[b],W[f],W[g]),d=Math.sqrt(d2);
      const put=(m,n)=>{const t=m.geometry.attributes,o=n*4,C=t.iC.array,Yy=t.iY.array,E=t.iE.array;C[o]=i;C[o+1]=j;C[o+2]=wild;Yy[o]=this.Yc[a];Yy[o+1]=this.Yc[b];Yy[o+2]=this.Yc[f];Yy[o+3]=this.Yc[g];E[o]=this.Ec[a];E[o+1]=this.Ec[b];E[o+2]=this.Ec[f];E[o+3]=this.Ec[g]};
      if(this.rings.length&&d<R+.7){let q=3;const near=d-.75;while(q&&near<this.rings[q].userData.from)q--;if(cn[q]<this.rings[q].userData.cap)put(this.rings[q],cn[q]++);if(d<17&&wild<.6&&nw<this.weeds.userData.cap)put(this.weeds,nw++)}
      if(wild>.12&&nt<this.tall.userData.cap)put(this.tall,nt++)}
    const up=(m,n)=>{if(!m)return;m.visible=n>0;m.geometry.instanceCount=n;if(n)for(const k of['iC','iY','iE']){const a=m.geometry.attributes[k];a.clearUpdateRanges();a.addUpdateRange(0,n*4);a.needsUpdate=true}};this.rings.forEach((m,i)=>up(m,cn[i]));up(this.weeds,nw);up(this.tall,nt);this.stats={lawn:[...cn],weeds:nw,tall:nt,tris:this.rings.reduce((s,m,i)=>s+cn[i]*m.userData.n,0)}}
  dispose(){for(const m of this.group.children)m.geometry.dispose();for(const m of[this.lawnMat,this.weedMat,this.tallMat])m?.dispose();this.group.removeFromParent()}
}
const SPOTS=[[.5,.5],[.1,.1],[.9,.1],[.1,.9],[.9,.9]];
// weed models: position, [seed, chance per square metre, how much it keeps to patches, light through], colour
function weedGeo(){const P=[],B=[],C=[],r=rnd(5);let b;const t=(p,c)=>{for(const q of p){P.push(...q);B.push(...b);C.push(...c)}};
  const rosette=(n,L,c)=>{for(let i=0;i<n;i++){const a=i*TAU/n+r()*.5,l=L*(.7+.5*r()),x=Math.cos(a),z=Math.sin(a),w=l*.17,m=[x*l*.55,.022+.01*r(),z*l*.55];t([[-z*w*.3,.004,x*w*.3],[z*w*.3,.004,-x*w*.3],[m[0]+z*w,m[1],m[2]-x*w],[-z*w*.3,.004,x*w*.3],[m[0]+z*w,m[1],m[2]-x*w],[m[0]-z*w,m[1],m[2]+x*w],[m[0]-z*w,m[1],m[2]+x*w],[m[0]+z*w,m[1],m[2]-x*w],[x*l,.010,z*l]],c.map(v=>v*(.8+.4*r())))}};
  const stem=(x,z,h,c)=>{const w=.0022;for(const[u,v]of[[w,0],[0,w]])t([[x-u,0,z-v],[x+u,0,z+v],[x*1.15+u*.7,h,z*1.15+v*.7],[x-u,0,z-v],[x*1.15+u*.7,h,z*1.15+v*.7],[x*1.15-u*.7,h,z*1.15-v*.7]],c)};
  const ball=(x,y,z,R,sy,c)=>{const n=7;for(let i=0;i<n;i++){const a=i*TAU/n,e=(i+1)*TAU/n,p=[x+Math.cos(a)*R,y,z+Math.sin(a)*R],q=[x+Math.cos(e)*R,y,z+Math.sin(e)*R];t([p,q,[x,y+R*sy,z]],c.map(v=>v*(1+.1*(i%2))));t([q,p,[x,y-R*sy*.7,z]],c.map(v=>v*.6))}};
  const LEAF=[.075,.105,.030];
  b=[.13,.10,1,.4];rosette(8,.13,LEAF);stem(.01,.005,.085,[.16,.14,.05]);ball(.0115,.088,.006,.017,.55,[.80,.50,.02]);stem(-.02,.02,.055,[.16,.14,.05]);ball(-.023,.058,.023,.014,.55,[.80,.50,.02]);
  b=[.37,.06,1,.6];rosette(7,.11,LEAF);stem(.0,.01,.15,[.17,.15,.07]);ball(0,.158,.0115,.019,.95,[.62,.61,.57]);stem(-.025,-.01,.11,[.17,.15,.07]);ball(-.029,.112,-.0115,.006,.8,[.30,.24,.14]);
  for(let k=0;k<2;k++){b=[.51+k*.17,.42,1.0,.5];for(let i=0;i<16;i++){const a=r()*TAU,q=.03+.12*Math.sqrt(r()),x=Math.cos(a)*q,z=Math.sin(a)*q,y=.028+.02*r();for(let j=0;j<3;j++){const g=j*TAU/3+a,s=.011;t([[x,y,z],[x+Math.cos(g-.5)*s,y+.003,z+Math.sin(g-.5)*s],[x+Math.cos(g+.5)*s,y+.003,z+Math.sin(g+.5)*s]],[.060,.110,.034].map(v=>v*(.8+.5*r())))}}for(let i=0;i<4;i++){const x=(r()-.5)*.2,z=(r()-.5)*.2;stem(x,z,.055,[.1,.13,.04]);ball(x*1.15,.058,z*1.15,.009,.9,[.60,.55,.50])}}
  // broadleaf plantain and a fallen leaf
  b=[.83,.10,.4,.4];rosette(6,.10,[.085,.12,.035]);b=[.91,.16,0,.6];{const c=r()<.5?[.36,.25,.06]:[.30,.20,.07];t([[-.032,.035,0],[0,.042,-.018],[.036,.036,0],[-.032,.035,0],[.036,.036,0],[0,.040,.019]],c)}
  const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('bl',new THREE.Float32BufferAttribute(B,4));g.setAttribute('col',new THREE.Float32BufferAttribute(C,3));return g}
function tallGeo(){const P=[],B=[],I=[];for(let k=0;k<4;k++)for(let c=0;c<2;c++){const o=P.length/3;for(const[x,y]of[[-.5,0],[.5,0],[-.5,1],[.5,1]]){P.push(x,y,0);B.push(k,c*1.45,0,0)}I.push(o,o+1,o+2,o+2,o+1,o+3)}const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('bl',new THREE.Float32BufferAttribute(B,4));g.setIndex(I);return g}
