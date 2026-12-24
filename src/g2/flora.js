// Every tree and shrub in the city. All species share one vertex sheet and one texture array, so thousands of plants
// cost about a dozen draws: close models (real limbs, leaf sprays), street-distance models (these also cast all tree
// shadows) and lit portraits beyond. The three swap by dithered fade on one noise pattern: every pixel belongs to exactly one.
import * as THREE from 'three/webgpu';
import {Fn,If,attribute,varyingProperty,textureLoad,texture,ivec2,int,float,vec2,vec3,vec4,mix,uniform,vertexIndex,cameraViewMatrix,cameraPosition,normalView,positionView,positionViewDirection,positionPrevious,diffuseColor,positionWorld,screenCoordinate,interleavedGradientNoise,smoothstep,step,sin,cos,floor,fract,abs,max,min,dot,cross,normalize,length,log2,dFdx,dFdy,atan,select,pow,sign,faceDirection} from 'three/tsl';
import {U,ENV} from './env.js';import {work} from './pool.js';
import {plantTextures,Y,TILE,NL,BARK0} from './flora-tex.js';
import {growAll,SPEC} from './flora-grow.js';
import {buildBeds} from './flora-beds.js';
export {Grass} from './flora-grass.js';
const {hypot,PI,round,ceil}=Math,TAU=PI*2,cl=(v,a=0,b=1)=>v<a?a:v>b?b:v;
const hash=i=>{let x=(i|0)*374761393+668265263;x=(x^(x>>>13))*1274126177;return((x^(x>>>16))>>>0)/4294967296};
export const KINDS=Object.keys(SPEC);
// old city names -> species
const ALIAS={sapling:'young',shrub:'shrub',cottonwood:'poplar',bluespruce:'blue',scots:'pine',crabapple:'crab',caragana:'shrub',cotoneaster:'shrub',street:'young',linden:'young',tree:'elm'};
// shared per-frame values: the player's eye (shadow passes have their own camera), clocks for wind, dither frame
export const F={eye:uniform(new THREE.Vector3()),t:uniform(0),t0:uniform(0),frame:uniform(0),R0:uniform(56),R1:uniform(168),far:uniform(4200)};
// last frame's view: frustum side planes, camera, picture height. Grass culls with it too
export const VIEW={cam:null,n:0,pl:new Float32Array(16),h:900};
export const dither=()=>interleavedGradientNoise(screenCoordinate.xy.add(F.frame.mul(5.588238)));
export class LeafLight extends THREE.PhysicalLightingModel{
  constructor(tr,leaf){super();this.tr=tr;this.sheen=leaf.mul(-.80).add(1)}
  direct(d,b){const{lightDirection:L,lightColor:C,reflectedLight:R}=d;const back=normalView.dot(L).negate().mul(.62).add(.38).clamp(),fw=positionViewDirection.dot(L).negate().clamp().pow(5);
    R.directDiffuse.addAssign(C.mul(diffuseColor.rgb).mul(vec3(1.30,1.16,.42)).mul(this.tr).mul(back.mul(.68).add(fw.mul(1.42))).mul(1/PI));const s=R.directSpecular.toVar();super.direct(d,b);R.directSpecular.assign(mix(s,R.directSpecular,this.sheen))}
  indirect(b){super.indirect(b);b.context.reflectedLight.indirectSpecular.mulAssign(this.sheen)} // a crown is rough: it never mirrors the sky
}
export class PlantMaterial extends THREE.MeshStandardNodeMaterial{static get type(){return'PlantMaterial'}constructor(p){super(p);this.trans=float(0);this.leaf=float(1)}setupLightingModel(){return new LeafLight(this.trans,this.leaf)}}
// steady lean, travelling gusts, limb sway and leaf flutter. p = metres from the root, already turned; root = world position
export const windAt=(p,root,H,flex,t)=>{const w=U.wind,str=length(w.xz).add(.02),dir=w.xz.div(str),ph=root.x.mul(.052).add(root.z.mul(.041));const g=sin(t.mul(.83).sub(ph)).mul(.5).add(sin(t.mul(1.61).sub(ph.mul(2.3))).mul(.25)).add(.55);
  const y=p.y.max(0),k=y.div(H).pow(1.7).mul(H).mul(.0105),lim=sin(t.mul(2.2).add(p.x.mul(.62)).add(p.z.mul(.81)).add(ph.mul(9))).mul(.055).mul(flex),fl=sin(t.mul(8.3).add(p.x.mul(5.1)).add(p.y.mul(7.3)).add(p.z.mul(4.3))).mul(flex).mul(.013);
  const s=str.mul(1.7);return vec3(dir.x.mul(g.mul(k).add(lim)).add(fl),lim.mul(.45).add(fl),dir.y.mul(g.mul(k).add(lim)).sub(fl)).mul(s)};
const oct=e=>{const f=e.mul(2).sub(1).toVar(),z=float(1).sub(abs(f.x)).sub(abs(f.y)).toVar(),t=max(z.negate(),0);return normalize(vec3(f.x.sub(sign(f.x).mul(t)),f.y.sub(sign(f.y).mul(t)),z))};
const un=w=>{const a=floor(w.div(4096));return vec2(a,w.sub(a.mul(4096)))};
const V={uv:varyingProperty('vec2','fUV'),n:varyingProperty('vec3','fN'),k:varyingProperty('vec4','fK'),tint:varyingProperty('vec3','fT'),fade:varyingProperty('vec2','fF')};
// tree-line lighting terms shared by the models and the portraits
function modelNodes(T,sheet,W,lod){
  const pos=shadow=>Fn(()=>{const A=attribute('iA','vec4'),B=attribute('iB','vec4'),C=attribute('iC','vec4');const vi=int(vertexIndex),q=vi.div(4);
    const d=length(A.xyz.sub(F.eye)).toVar(),r0=F.R0.mul(C.w).toVar(),r1=F.R1.mul(C.w).toVar();const near=float(1).sub(smoothstep(r0.mul(.84),r0,d)).toVar(),far=float(1).sub(smoothstep(r1.mul(.88),r1,d)).toVar();
    // near keeps noise < near; mid keeps noise >= near and < far
    V.fade.assign(lod===0?vec2(0,near):shadow?vec2(0,far):vec2(near,far));const live=lod===0?near.greaterThan(0):shadow?far.greaterThan(0):near.lessThan(1).and(far.greaterThan(0));
    const out=vec3(0,-9000,0).toVar();positionPrevious.assign(out);
    If(live.and(float(q).lessThan(B.z)),()=>{const lin=int(B.y).mul(4).add(vi).mul(2).toVar(),xy=ivec2(lin.mod(int(W)),lin.div(int(W))).toVar();const a=textureLoad(sheet,xy).toVar(),b=textureLoad(sheet,xy.add(ivec2(1,0))).toVar();
      const c=cos(B.x),s=sin(B.x),rot=v=>vec3(v.x.mul(c).add(v.z.mul(s)),v.y,v.z.mul(c).sub(v.x.mul(s)));const p=rot(a.xyz).mul(A.w).toVar(),f=un(b.z).div(1023).toVar();
      V.uv.assign(un(a.w).div(512));V.n.assign(rot(oct(un(b.x).div(4095))));const ly=floor(b.y.div(1024));V.k.assign(vec4(ly,b.y.sub(ly.mul(1024)).div(1023),f.y,b.w));V.tint.assign(C.xyz);
      const H=B.w.mul(A.w);out.assign(A.xyz.add(p).add(windAt(p,A.xyz,H,f.x,F.t)));if(!shadow)positionPrevious.assign(A.xyz.add(p).add(windAt(p,A.xyz,H,f.x,F.t0)))});
    return out})();
  const L=V.k.x.add(.5).floor().toInt(),leaf=step(V.k.x,BARK0-.5),solid=step(V.k.w,-.5),smp=texture(T.col,V.uv).depth(L);
  // a card seen on its edge would draw a hard stroke across the crown: thin it out as it turns away
  const gn=normalize(cross(dFdx(positionView),dFdy(positionView))),edge=smoothstep(.03,.46,abs(dot(gn,positionViewDirection)));
  const lm=max(log2(max(dot(dFdx(V.uv),dFdx(V.uv)),dot(dFdy(V.uv),dFdy(V.uv))).mul(T.n*T.n).add(1e-9)).mul(.5),0),far=lm.sub(.4).mul(.5).clamp(),alpha=max((T.win?pow(smp.a,mix(float(.9),float(.50),far)):smp.a.mul(lm.mul(.03).add(1))).mul(edge.mul(.55).add(.45)),max(solid,leaf.oneMinus()));
  // once leaves are smaller than a pixel the cut-out follows real coverage, so a spray stays airy instead of closing into a plate
  const n=dither(),ux=dFdx(V.uv),uy=dFdy(V.uv),lt=max(log2(abs(ux.x.mul(uy.y).sub(ux.y.mul(uy.x))).mul(T.n*T.n).add(1e-9)).mul(.5),0),soft=lt.sub(.6).mul(.55).clamp(),cut=float(.42).add(fract(n.mul(11.3).add(.21)).sub(.42).mul(soft).mul(.86));const mask=alpha.greaterThan(cut).and(n.greaterThanEqual(V.fade.x)).and(n.lessThan(V.fade.y));
  
  // past the distance where single leaves survive filtering, keep their glitter: each leaf-sized cell of a spray has its own tilt and tone
  const cu=vec2(V.uv.x.mul(19).add(V.uv.y.mul(9)),V.uv.y.mul(20).sub(V.uv.x.mul(8))).floor().add(V.k.z.mul(211).floor()),h1=fract(sin(dot(cu,vec2(12.9898,78.233))).mul(43758.5453)),h2=fract(h1.mul(57.31)),h3=fract(h1.mul(131.7));
  const gl=leaf.mul(lt.sub(.8).mul(.6).clamp()).mul(float(1).sub(smoothstep(4.4,6,lm))).mul(edge).mul(T.win?.35:1);
  // light finds its way between leaves: the shadow is cast by fewer of them, so it lands in flecks
  const maskS=max(smp.a.mul(step(h1,T.win?.9:.72)),max(solid,leaf.oneMinus())).greaterThan(T.win?.44:.58).and(n.lessThan(V.fade.y));
  return{pos,smp,leaf,mask,maskS,L,air:T.win?soft.mul(leaf).mul(float(1).sub(smoothstep(.0,.035,smp.g.sub(smp.r)))):float(0),tone:h1.sub(.46).mul(gl).mul(.75).add(1),fleck:step(.72,h2),tilt:vec2(h2,h3).sub(.5).mul(gl).mul(1.5)}
}
export const viewN=n=>normalize(cameraViewMatrix.mul(vec4(n,0)).xyz);
// tilt a normal by a map without stored tangents
export const bend=(N,map,uvn,k)=>{const dx=dFdx(positionView),dy=dFdy(positionView),ux=dFdx(uvn),uy=dFdy(uvn);const t=dx.mul(uy.y).sub(dy.mul(ux.y)),b=dy.mul(ux.x).sub(dx.mul(uy.x)),s=ux.x.mul(uy.y).sub(uy.x.mul(ux.y));const sg=select(s.lessThan(0),float(-1),float(1));const T=t.mul(sg).div(length(t).add(1e-8)),B=b.mul(sg).div(length(b).add(1e-8));return normalize(N.add(T.mul(map.x).mul(k)).sub(B.mul(map.y).mul(k)))};
// leaves are thin: a crown normal that points away from the eye would only mirror the sky, so turn it back toward us
export const facing=(N,k)=>{const v=positionViewDirection,d=dot(N,v);return normalize(N.add(v.mul(max(float(.42).sub(d),0).mul(k))))};
const SNOW=vec3(.80,.86,.95);
// a low sun reaches fewer leaves from above
const HIGH=smoothstep(.0,.55,U.sunDir.y).mul(.6).add(.4);
function treeMaterial(T,sheet,W,lod){
  const m=new PlantMaterial({side:THREE.DoubleSide});const N=modelNodes(T,sheet,W,lod),{leaf}=N;m.positionNode=N.pos(false);if(lod){m.castShadowPositionNode=N.pos(true);m.maskShadowNode=N.maskS}m.maskNode=N.mask;
  const nm=lod===0||ENV.quality>1?texture(T.nor,V.uv).depth(N.L):vec4(.5,.5,.55,.86);const nxy=nm.xy.mul(2).sub(1);
  const nw=normalize(V.n);const up=nw.y;const snow=T.win?smoothstep(.26,.60,up.add(nm.a.sub(.7).mul(.5))).mul(leaf.oneMinus()).mul(U.snow):float(0);
  const hue=V.k.z,ao=V.k.y;const red=step(.9,hue).mul(leaf.oneMinus());
  // the side of the twig we look at: snow lies on top only
  const g0=normalize(cross(dFdx(positionView),dFdy(positionView))),gf=g0.mul(sign(dot(g0,positionViewDirection))),under=T.win?smoothstep(.15,-.25,dot(gf,viewN(vec3(0,1,0)))).mul(smoothstep(.30,.55,N.smp.b)).mul(leaf):float(0);
  const leafC=mix(N.smp.rgb,vec3(.035,.05,.032),under).mul(mix(vec3(.80,.90,.92),vec3(1.24,1.10,.92),hue)).mul(V.tint).mul(ao.mul(.45).add(.55)).mul(nm.a.mul(.42).add(.58)).mul(N.tone);
  const tip=mix(vec3(1),vec3(1.34,1.26,1.06),smoothstep(.45,.95,ao).mul(up.mul(.5).add(.5)).mul(T.win?.2:1)); // the outer, upper leaves are the young, light ones
  const barkC=N.smp.rgb.mul(mix(vec3(1),vec3(1.25,.34,.26),red)).mul(ao.mul(.6).add(.4)).mul(nm.a.mul(.75).add(.25)).mul(U.wet.mul(-.35).add(1));
  m.colorNode=vec4(mix(mix(barkC,T.win?mix(leafC.mul(tip),vec3(.30,.31,.35),N.air.mul(.6)):leafC.mul(tip),leaf),SNOW,snow),1);m.roughnessNode=mix(U.wet.mul(-.32).add(.94),float(.64),leaf);m.aoNode=ao.mul(.65).add(.35).mul(mix(nm.a,nm.a.mul(.5).add(.5),leaf));
  m.normalNode=facing(bend(viewN(nw),nxy.mul(snow.oneMinus()).add(N.tilt),V.uv,mix(float(1.05),float(.9),leaf)),leaf);m.leaf=leaf;const thin=nm.b.mul(1.5).mul(leaf),sh=max(V.k.w,0);m.trans=thin.mul(sh.mul(.7).add(.3)).mul(T.win?.25:1);
  // a little of the sunlight that bounced down through the leaves above, most of it toward the sun: the inside of a crown is dim, never black
  const sd=normalize(cameraViewMatrix.mul(vec4(U.sunDir,0)).xyz),into=positionViewDirection.dot(sd).negate().clamp().pow(3);
  m.emissiveNode=leafC.mul(vec3(1.05,1.15,.45)).mul(U.sunCol).mul(HIGH).mul(ao.mul(.16).add(thin.mul(sh.mul(.75).add(.25)).mul(into.mul(1.1).add(.62))).add(.05)).mul(leaf).mul(T.win?.12:1);if(T.win)m.emissiveNode=m.emissiveNode.add(vec3(.20,.25,.33).mul(U.sunCol).mul(N.air).mul(.55));
  return m}
// ---------- far portraits, rasterised here from the street-distance models
function portraits(set,T,TW,TH,VW){
  const cnt=set.length*VW,cols=ceil(Math.sqrt(cnt*TH/TW)),rows=ceil(cnt/cols),AW=cols*TW,AH=rows*TH,col=new Uint8Array(AW*AH*4),nor=new Uint8Array(AW*AH*4);
  const tx=(d,srgb)=>{const t=new THREE.DataTexture(d,AW,AH,THREE.RGBAFormat,THREE.UnsignedByteType);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t};
  const I={col:tx(col,true),nor:tx(nor,false),cols,rows,VW,TW,TH};
  // drawn on other cores while the game goes on loading; each job takes every fourth tree
  const parts=[0,1,2,3].map(j=>{const mine=set.map((t,i)=>i).filter(i=>i%4===j),trees=mine.map(i=>{const t=set[i],Q=t.mid,P=Q.p;let R=.1,H=.1;for(let k=0;k<P.length;k+=3){R=Math.max(R,hypot(P[k],P[k+2]));H=Math.max(H,P[k+1])}R*=.97;t.fw=R*2*TW/(TW-4);t.fh=H*TH/(TH-3);t.tile=i*VW;return{p:P,n:Q.n,uv:Q.uv,k:Q.k,count:Q.count,R,H}});
    return small=>work(paintTrees,{trees,small,TW,TH,VW,BARK0,win:T.win}).then(r=>mine.forEach((i,m)=>{for(let v=0;v<VW;v++){const q=i*VW+v,ox=(q%cols)*TW,oy=(q/cols|0)*TH;for(let y=0;y<TH;y++){const a=((m*VW+v)*TH+y)*TW*4,b=((oy+y)*AW+ox)*4;col.set(r.col.subarray(a,a+TW*4),b);nor.set(r.nor.subarray(a,a+TW*4),b)}}}))});
  I.ready=T.ready.then(small=>Promise.all(parts.map(f=>f(small)))).then(()=>{I.col.needsUpdate=I.nor.needsUpdate=true}).catch(e=>console.error('tree pictures',e));return I}
// runs on another core (pool.js): no outside names in here
function paintTrees({trees,small,TW,TH,VW,BARK0,win}){const S=64,TAU=Math.PI*2,hypot=Math.hypot,SS=2,w=TW*SS,h=TH*SS,cnt=trees.length*VW,col=new Uint8Array(cnt*TW*TH*4),nor=new Uint8Array(cnt*TW*TH*4),Z=new Float32Array(w*h),C=new Float32Array(w*h*3),N=new Float32Array(w*h*4),M=new Uint8Array(w*h);let rs=1;const rand=()=>{rs=Math.imul(rs^rs>>>15,0x2c1b3c6d)+0x9e3779b9|0;return(rs>>>0)/4294967296};
  trees.forEach((Q,ti)=>{const P=Q.p,R=Q.R,H=Q.H;const sx=(w-4*SS)/(2*R),sy=(h-3*SS)/H;
    for(let vw=0;vw<VW;vw++){Z.fill(-1e9);M.fill(0);const A=vw*TAU/VW,ca=Math.cos(A),sa=Math.sin(A);const X=[0,0,0,0],Yy=[0,0,0,0],D=[0,0,0,0];
      for(let k=0;k<Q.count;k++){for(let j=0;j<4;j++){const i=(k*4+j)*3,x=P[i]*ca-P[i+2]*sa,z=P[i]*sa+P[i+2]*ca;X[j]=w/2+x*sx;Yy[j]=h-SS-P[i+1]*sy;D[j]=z}const kk=k*20,layer=Q.k[kk],hue=Q.k[kk+3],sh=Q.k[kk+4],wood=layer>=BARK0||sh<0;
        for(const[a,b,c]of[[0,1,2],[2,1,3]]){const x0=X[a],y0=Yy[a],x1=X[b],y1=Yy[b],x2=X[c],y2=Yy[c],det=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);if(Math.abs(det)<1e-4)continue;const mx=Math.max(0,Math.floor(Math.min(x0,x1,x2)-.3)),Mx=Math.min(w-1,Math.ceil(Math.max(x0,x1,x2)+.3)),my=Math.max(0,Math.floor(Math.min(y0,y1,y2))),My=Math.min(h-1,Math.ceil(Math.max(y0,y1,y2)));const eps=wood?-.02:-1e-4;
          for(let y=my;y<=My;y++)for(let x=mx;x<=Mx;x++){const px=x+.5,py=y+.5,l1=((px-x0)*(y2-y0)-(x2-x0)*(py-y0))/det,l2=((x1-x0)*(py-y0)-(px-x0)*(y1-y0))/det,l0=1-l1-l2;if(l0<eps||l1<eps||l2<eps)continue;const z=D[a]*l0+D[b]*l1+D[c]*l2,o=y*w+x;if(z<=Z[o])continue;const ia=(k*4+a)*2,ib=(k*4+b)*2,ic=(k*4+c)*2;let u=Q.uv[ia]*l0+Q.uv[ib]*l1+Q.uv[ic]*l2,v=Q.uv[ia+1]*l0+Q.uv[ib+1]*l1+Q.uv[ic+1]*l2;u-=Math.floor(u);v-=Math.floor(v);const s=((layer*S+Math.min(S-1,v*S|0))*S+Math.min(S-1,u*S|0))*4;if(!wood&&(win?Math.sqrt(small[s+3]):small[s+3])<rand()*.86+.07)continue;
            Z[o]=z;M[o]=1;const A0=Q.k[kk+a*5+1]*l0+Q.k[kk+b*5+1]*l1+Q.k[kk+c*5+1]*l2,g=wood?A0*.6+.4:A0*.55+.45,hv=wood?[1,1,1]:[.80+.44*hue,.90+.20*hue,.92];for(let e=0;e<3;e++)C[o*3+e]=small[s+e]*g*hv[e];const na=(k*4+a)*3,nb=(k*4+b)*3,nc=(k*4+c)*3,nx=Q.n[na]*l0+Q.n[nb]*l1+Q.n[nc]*l2,ny=Q.n[na+1]*l0+Q.n[nb+1]*l1+Q.n[nc+1]*l2,nz=Q.n[na+2]*l0+Q.n[nb+2]*l1+Q.n[nc+2]*l2;N[o*4]=nx*ca-nz*sa;N[o*4+1]=ny;N[o*4+2]=nx*sa+nz*ca;N[o*4+3]=wood?0:Math.max(0,sh)}}}
      const at=(ti*VW+vw)*TH*TW;let mr=0,mg=0,mb=0,mc=0;for(let o=0;o<w*h;o++)if(M[o]){mr+=C[o*3];mg+=C[o*3+1];mb+=C[o*3+2];mc++}mc=mc||1;mr/=mc;mg/=mc;mb/=mc;
      for(let y=0;y<TH;y++)for(let x=0;x<TW;x++){let r=0,g=0,b=0,nx=0,ny=0,nz=0,tr=0,c=0;for(let v=0;v<SS;v++)for(let u=0;u<SS;u++){const o=(y*SS+v)*w+x*SS+u;if(!M[o])continue;r+=C[o*3];g+=C[o*3+1];b+=C[o*3+2];nx+=N[o*4];ny+=N[o*4+1];nz+=N[o*4+2];tr+=N[o*4+3];c++}const o=(at+y*TW+x)*4,z=c||1,G=v=>Math.min(255,255*Math.pow(v,1/2.2));if(!c){r=mr;g=mg;b=mb;nz=1;ny=.2}
        col[o]=G(r/z);col[o+1]=G(g/z);col[o+2]=G(b/z);col[o+3]=255*c/(SS*SS);const l=hypot(nx,ny,nz)||1;nor[o]=127.5+127.5*nx/l;nor[o+1]=127.5+127.5*ny/l;nor[o+2]=127.5+127.5*nz/l;nor[o+3]=255*tr/z}}});
  return{out:{col,nor},move:[col.buffer,nor.buffer]}}
function farMaterial(T,I){
  const m=new PlantMaterial({side:THREE.DoubleSide});const yawV=varyingProperty('float','fY'),tileV=varyingProperty('float','fI'),rt=varyingProperty('vec3','fR'),fr=varyingProperty('vec3','fW');
  const pos=shadow=>Fn(()=>{const A=attribute('iA','vec4'),B=attribute('iB','vec4'),C=attribute('iC','vec4'),g=attribute('position','vec3');const e=A.xyz.sub(F.eye),d=length(e).toVar(),r1=F.R1.mul(C.w).toVar(),end=F.far.mul(C.w).toVar();
    const vis=smoothstep(r1.mul(.88),r1,d).toVar(),out=float(1).sub(smoothstep(end.mul(.8),end,d)).toVar();V.fade.assign(vec2(vis,out));const P=vec3(0,-9000,0).toVar();
    If(vis.mul(out).mul(step(.001,A.w)).greaterThan(0),()=>{const to=shadow?U.sunDir:normalize(e.negate()),f=normalize(vec3(to.x,0,to.z.add(1e-5))).toVar(),r=vec3(f.z,0,f.x.negate()).toVar(),tilt=shadow?float(0):to.y.clamp(0,1).mul(.62),u=normalize(vec3(f.x.negate().mul(tilt),float(1),f.z.negate().mul(tilt)));rt.assign(r);fr.assign(f);
      const lean=windAt(vec3(0,g.y.mul(C.z.fract().mul(0).add(B.w)).mul(A.w),0),A.xyz,B.w.mul(A.w),float(0),F.t);
      V.uv.assign(vec2(g.x.add(.5),g.y.oneMinus()));tileV.assign(B.y);V.k.assign(vec4(B.z.mul(A.w).mul(.62),0,0,0));yawV.assign(atan(f.x,f.z).sub(B.x).div(TAU));V.tint.assign(C.xyz);P.assign(A.xyz.add(r.mul(g.x.mul(B.z).mul(A.w))).add(u.mul(g.y.mul(B.w).mul(A.w))).add(lean))});
    positionPrevious.assign(P);return P})();
  m.positionNode=pos(false);m.castShadowPositionNode=pos(true);const n=dither();
  m.receivedShadowPositionNode=positionWorld.add(U.sunDir.mul(V.k.x)); // a flat portrait stands across its own sun-facing shadow card: read the shadow in front of the crown
  // the nearest two portraits blend over a narrow seam, so turning around a tree never snaps
  const vw=float(I.VW),k=fract(yawV.negate().add(1)).mul(vw).add(n.sub(.5).mul(.5)).add(.5).floor().mod(vw),id=tileV.add(k),cell=vec2(id.mod(I.cols),floor(id.div(I.cols))),guv=cell.add(V.uv.clamp(.004,.996)).div(vec2(I.cols,I.rows));
  const g1=dFdx(V.uv).div(vec2(I.cols,I.rows)),g2=dFdy(V.uv).div(vec2(I.cols,I.rows)),c=texture(I.col,guv).grad(g1,g2),q=texture(I.nor,guv).grad(g1,g2);
  const lm=max(log2(max(dot(dFdx(V.uv),dFdx(V.uv)),dot(dFdy(V.uv),dFdy(V.uv))).mul(I.TW*I.TH).add(1e-9)).mul(.5),0),al=c.a.mul(lm.mul(.10).add(1.06));
  const n2=fract(n.mul(7.31).add(.37));// winter: bare crowns are haze, not balls. Evergreens keep their body
  const twig=T.win?float(1).sub(smoothstep(.02,.09,c.g.sub(c.r))).mul(smoothstep(.3,2.0,lm)):float(0);
  const cut=al.greaterThan(T.win?mix(n2.mul(.62).add(.14),n2.mul(1.75).add(.04),twig):n2.mul(.70).add(.12));
  m.maskNode=cut.and(n.greaterThanEqual(V.fade.x.oneMinus())).and(n.lessThan(V.fade.y));m.maskShadowNode=al.greaterThan(.4).and(n.greaterThanEqual(V.fade.x.oneMinus()));
  m.colorNode=vec4(mix(c.rgb,c.rgb.mul(vec3(1.25,1.32,1.5)).add(.035),twig).mul(V.tint).mul(T.win?1:.88),1);m.roughnessNode=float(.85);const w=q.xyz.mul(2).sub(1);m.normalNode=facing(viewN(normalize(rt.mul(w.x).add(vec3(0,1,0).mul(w.y)).add(fr.mul(w.z)))),float(1));m.trans=q.a.mul(T.win?.2:.9);
  m.emissiveNode=c.rgb.mul(V.tint).mul(vec3(1.10,1.10,.40)).mul(U.sunCol).mul(HIGH).mul(q.a.mul(.38).add(smoothstep(.0,.2,q.a).mul(.16)).add(.06)).mul(T.win?.12:1);return m}
// ---------- the forest
let LIB=null;
export function library(season,q){ // textures and models are kept between rebuilds of the same season
  if(LIB&&LIB.season===season&&LIB.q===q)return LIB;LIB?.dispose();const T=plantTextures(season,q),set=growAll(season);let n=0;for(const t of set){t.b0=n;n+=t.near.count;t.b1=n;n+=t.mid.count}
  const W=2048,rows=ceil(n*8/W),D=new Float32Array(W*rows*4),o8=v=>round(cl(v)*4095);
  const pack=(Q,b)=>{for(let i=0;i<Q.count*4;i++){const o=(b*4+i)*8,p=i*3,k=i*5;let x=Q.n[p],y=Q.n[p+1],z=Q.n[p+2];const s=Math.abs(x)+Math.abs(y)+Math.abs(z)||1;x/=s;y/=s;z/=s;if(z<0){const a=(1-Math.abs(y))*(x<0?-1:1),c=(1-Math.abs(x))*(y<0?-1:1);x=a;y=c}
    D[o]=Q.p[p];D[o+1]=Q.p[p+1];D[o+2]=Q.p[p+2];D[o+3]=cl(round(Q.uv[i*2]*512),0,4095)*4096+cl(round(Q.uv[i*2+1]*512),0,4095);D[o+4]=o8(x*.5+.5)*4096+o8(y*.5+.5);D[o+5]=Q.k[k]*1024+round(cl(Q.k[k+1])*1023);D[o+6]=round(cl(Q.k[k+2])*1023)*4096+round(cl(Q.k[k+3])*1023);D[o+7]=Q.k[k+4]}};
  for(const t of set){pack(t.near,t.b0);pack(t.mid,t.b1)}
  const sheet=new THREE.DataTexture(D,W,rows,THREE.RGBAFormat,THREE.FloatType);sheet.minFilter=sheet.magFilter=THREE.NearestFilter;sheet.generateMipmaps=false;sheet.needsUpdate=true;
  const I=portraits(set,T,q?96:80,q?112:92,4);const by={};for(const t of set)(by[t.kind]??=[]).push(t);for(const t of set){t.nq=t.near.count;t.mq=t.mid.count;t.near=t.mid=null}
  LIB={season,q,T,set,by,sheet,W,I,near:treeMaterial(T,sheet,W,0),mid:treeMaterial(T,sheet,W,1),far:farMaterial(T,I),dispose(){for(const x of[T.col,T.nor,sheet,I.col,I.nor,this.near,this.mid,this.far])x.dispose();LIB=null}};return LIB}
function instanced(name,quads,cap,mat,shadow,billboard){
  const g=new THREE.InstancedBufferGeometry();if(billboard){g.setAttribute('position',new THREE.Float32BufferAttribute([-.5,0,0,.5,0,0,-.5,1,0,.5,1,0],3));g.setIndex([0,1,2,2,1,3])}else{g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(quads*12),3));const I=quads*4>65535?new Uint32Array(quads*6):new Uint16Array(quads*6);for(let i=0;i<quads;i++)I.set([i*4,i*4+1,i*4+2,i*4+2,i*4+1,i*4+3],i*6);g.setIndex(new THREE.BufferAttribute(I,1))}
  for(const k of['iA','iB','iC']){const a=new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a)}g.instanceCount=0;g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e6);
  const m=new THREE.Mesh(g,mat);m.name=name;m.frustumCulled=false;m.castShadow=shadow;m.receiveShadow=true;m.visible=false;m.userData.cap=cap;m.matrixAutoUpdate=false;return m}
const COLD={cedar:[.66,.66,.60],juniper:[.72,.70,.62],spruce:[.86,.86,.84],blue:[.82,1.0,1.2],pine:[.85,.82,.76]};
import {Batch,MAPS,hits} from './cull.js';
// linden and other young street trees are fresh green, ash and aspen lean to yellow, elm and maple stay deep
const TINT={elm:[.97,1,.92],youngelm:[1,1.04,.92],ash:[1.17,1.12,.86],maple:[1.10,1.05,.85],young:[.98,1.12,1.02],poplar:[1.05,1.08,1],aspen:[1.12,1.12,.95],blue:[.98,1.16,1.42],spruce:[1,1,.94],pine:[1.04,1,.92]};
export function buildFlora({trees=[],shrubs=[],beds=[],world=null,season=ENV.season,quality=ENV.quality}={}){
  const lib=library(season,quality),group=new THREE.Group();group.name='flora';const q=quality;F.R0.value=[20,38,58][q];F.R1.value=[74,125,176][q];
  const max3=(f)=>Math.max(1,...lib.set.filter(f).map(t=>t.nq)),c0=max3(t=>t.nq<=900),c1=max3(t=>t.nq<=1900),c2=max3(()=>true),lim=[900,1900,1e9];
  const nears=[instanced('plants small near',c0,q?150:50,lib.near,false),instanced('trees slim near',c1,q?70:20,lib.near,false),instanced('trees large near',c2,q?56:14,lib.near,false)];
  const mid=instanced('trees street',Math.max(...lib.set.map(t=>t.mq)),q?900:320,lib.mid,q>0);let far=null;group.add(...nears,mid);
  // which maps the street trees go into: [near maps' trees, + trees in the picture, all]
  const shades=[mid,...nears].map(m=>new Batch([m],1));let c0n=0,c1n=0,seeN=0;const farB=[],cells=[];F.far.value=[1400,3200,4200][q];shades[0].main=()=>seeN;shades[0].shade=c=>!MAPS.C?shades[0].n:c.R<30?c0n:c.R<100?c1n:shades[0].n;for(const b of shades.slice(1)){b.main=()=>b.n;b.shade=()=>0}
  const budget=[42e3,190e3,620e3][q],midBudget=[30e3,85e3,250e3][q];
  let n=0,slot,where,A,B,C,Ty,Dead,LK,items=[],bedGroup=null;
  const api={group,kinds:KINDS,stats:{},lib,F};
  // one record per plant; shared by all distances
  function load(){n=items.length;A=new Float32Array(n*4);B=new Float32Array(n*4);C=new Float32Array(n*4);Ty=new Uint16Array(n);LK=new Float32Array(n);Dead=new Uint8Array(n);
    if(far)for(const m of far){group.remove(m);m.geometry.dispose()}for(const b of farB)b.dispose();farB.length=cells.length=0;far=[];slot=new Uint32Array(n);const E=new Float32Array(n*4);
    // the far pictures stand in big squares, so what is behind the camera or past the haze is never drawn
    const S=q?2500:1250,by=new Map();items.forEach((o,i)=>{const k=Math.floor(o.x/S)+','+Math.floor(o.z/S);let c=by.get(k);if(!c)by.set(k,c={i:[],a:1e9,b:-1e9,c:1e9,d:-1e9});slot[i]=c.i.length;c.i.push(i);c.a=Math.min(c.a,o.x);c.b=Math.max(c.b,o.x);c.c=Math.min(c.c,o.z);c.d=Math.max(c.d,o.z)});cells.push(...by.values());
    items.forEach((o,i)=>{let k=String(o.kind??'elm'),v=null;const m=/^([a-z]+)(\d)$/.exec(k);if(m){k=m[1];v=+m[2]}k=lib.by[k]?k:ALIAS[k]||'elm';if(k==='elm'&&(o.s??1)<.3)k='youngelm';const l=lib.by[k],h=hash(i*7+(o.x*13|0)*31+(o.z*17|0)),h2=hash(i*11+(o.z*29|0)),h3=hash(i*17+(o.x*7|0)),t=l[(v??(h*97|0))%l.length];Ty[i]=lib.set.indexOf(t);
      const s=(o.s??1)*(.94+.12*h2),y=o.y??world?.terrain?.(o.x,o.z)??0,b=.88+.30*h2,w=(h3-.5)*.27,c=(season==='winter'&&COLD[k])||TINT[k]||[1,1,1],e=o.tint||[1,1,1];
      A.set([o.x,y-.03,o.z,s],i*4);B.set([-(o.rot??h3*TAU),0,0,t.H],i*4);LK[i]=cl(t.H*s/13,.26,1);C.set([b*(1+w)*c[0]*e[0],b*c[1]*e[1],b*(1-w)*c[2]*e[2],LK[i]],i*4);
      E.set([B[i*4],t.tile,t.fw,t.fh],i*4)});
    for(const c of cells){const m=c.m=instanced('trees far',0,c.i.length,lib.far,q>0,true),a=m.geometry.attributes,cy=A[c.i[0]*4+1];c.i.forEach((i,j)=>{for(let k=0;k<4;k++){a.iA.array[j*4+k]=A[i*4+k];a.iB.array[j*4+k]=E[i*4+k];a.iC.array[j*4+k]=C[i*4+k]}});c.r=Math.hypot(c.b-c.a,c.d-c.c)/2+20;m.geometry.boundingSphere.set(new THREE.Vector3((c.a+c.b)/2,cy,(c.c+c.d)/2),c.r+40);m.frustumCulled=true;group.add(m);far.push(m);
      const b=new Batch([m],1);b.main=()=>{const o=F.eye.value,s=m.geometry.boundingSphere;return Math.hypot(o.x-s.center.x,o.z-s.center.z)-c.r<F.far.value?b.n:0};b.shade=k=>k.R<100?0:b.main();b.size(c.i.length);farB.push(b)}
    where=new Uint32Array(n);cells.forEach((c,k)=>{for(const i of c.i)where[i]=k})}
  api.setTrees=(t,s)=>{trees=t||[];if(s)shrubs=s;items=[...trees,...shrubs];load()};api.setShrubs=s=>api.setTrees(trees,s);
  api.setBeds=b=>{if(bedGroup){group.remove(bedGroup.group);bedGroup.dispose()}bedGroup=b?.length?buildBeds(b,world,lib,{season,quality}):null;if(bedGroup)group.add(bedGroup.group)};
  // take single plants out (knocked down, building site); hit(x,z,i) -> true removes
  api.removeWhere=f=>{let k=0;for(let i=0;i<n;i++)if(!Dead[i]&&f(A[i*4],A[i*4+2],i)){Dead[i]=1;const a=cells[where[i]].m.geometry.attributes.iA;a.array[slot[i]*4+3]=0;a.needsUpdate=true;k++}return k};
  api.items=()=>items;api.dispose=()=>{for(const b of[...shades,...farB])b.dispose();for(const m of[...nears,mid,...far])m.geometry.dispose();bedGroup?.dispose()};
  const row=[0,1,2,3].map(()=>new Int32Array(mid.userData.cap)),rn=[0,0,0,0];let cam=null;const grab=(r,s,c)=>{if(c.isPerspectiveCamera){cam=c;VIEW.h=r.domElement?.height||900}};mid.onBeforeRender=grab;const pm=new THREE.Matrix4(),fr=new THREE.Frustum(),pl=VIEW.pl,hist=new Float32Array(64),hist2=new Float32Array(64);let k0=1,k1=1,first=true;const R00=F.R0.value,R10=F.R1.value;
  api.update=(dt=0,eye,camera)=>{
    F.t0.value=F.t.value;F.t.value+=Math.min(dt,.1);F.frame.value=(F.frame.value+1)%64;const c=camera||cam;if(!eye){if(!c)return;eye=c.position}F.eye.value.copy(eye);bedGroup?.update(dt,eye);
    let np=0;if(c){c.updateMatrixWorld();pm.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);fr.setFromProjectionMatrix(pm,c.coordinateSystem,c.reversedDepth);for(let i=0;i<4;i++){const p=fr.planes[i];pl[i*4]=p.normal.x;pl[i*4+1]=p.normal.y;pl[i*4+2]=p.normal.z;pl[i*4+3]=p.constant}VIEW.n=np=4;VIEW.cam=c}
    if(!n)return;const ex=eye.x,ey=eye.y,ez=eye.z,set=lib.set;hist.fill(0);hist2.fill(0);const inside=(i,x,y,z,r)=>{for(let k=0;k<np;k++)if(pl[k*4]*x+pl[k*4+1]*y+pl[k*4+2]*z+pl[k*4+3]<-r)return false;return true};
    // how much there is to draw at each distance decides how far the good models reach; the reach eases, never jumps
    const cn=[0,0,0];let cm=0,r0=R00*k0,r1=R10*k1;const M=MAPS.C,S0=M&&M[0].R<30?M[0]:null,S1=M&&M[1]?.R<100?M[1]:null;let both=0;rn.fill(0);const nA=nears.map(m=>m.geometry.attributes),mA=mid.geometry.attributes;
    for(const Q of cells){if(Math.max(Q.a-ex,ex-Q.b,Q.c-ez,ez-Q.d)>R10)continue;for(const i of Q.i){const o=i*4,x=A[o],z=A[o+2],dx=x-ex,dz=z-ez,lk=LK[i],R=R10*lk,q2=dx*dx+dz*dz;if(q2>R*R||Dead[i])continue;const y=A[o+1],d=Math.sqrt(q2+(y-ey)*(y-ey));if(d>R)continue;const t=set[Ty[i]],s=A[o+3],h=t.H*s,rad=Math.max(h*.55,t.R*s*1.2);const see=inside(i,x,y+h*.5,z,rad);
      if(see&&d<R00*lk)hist[d/(R00*lk)*63.9|0]+=t.nq*2;const cast=see||inside(i,x,y+h*.5,z,rad+h*1.7);if(!cast)continue;hist2[d/R*63.9|0]+=t.mq*2;
      if(see&&d<r0*lk){const g=t.nq<=lim[0]?0:t.nq<=lim[1]?1:2,a=nA[g],e=cn[g]*4;if(cn[g]<nears[g].userData.cap){for(let k=0;k<4;k++){a.iA.array[e+k]=A[o+k];a.iB.array[e+k]=B[o+k];a.iC.array[e+k]=C[o+k]}a.iB.array[e+1]=t.b0;a.iB.array[e+2]=t.nq;cn[g]++}}
      if(d<r1*lk&&cm<mid.userData.cap){const v=see&&d>r0*lk*.8,k=S0&&hits(S0,x,y+h*.5,z,rad+7)?0:S1&&hits(S1,x,y+h*.5,z,rad+11)?1:v?2:3;row[k][rn[k]++]=i;if(v&&k<2)both=1;cm++}}}
    let w=0;for(let r=0;r<4;r++){for(let j=0;j<rn[r];j++){const i=row[r][j],o=i*4,e=w++*4,t=set[Ty[i]];for(let k=0;k<4;k++){mA.iA.array[e+k]=A[o+k];mA.iB.array[e+k]=B[o+k];mA.iC.array[e+k]=C[o+k]}mA.iB.array[e+1]=t.b1;mA.iB.array[e+2]=t.mq}if(r===0)c0n=w;if(r===1)c1n=w;if(r===2)seeN=rn[2]?w:both?c1n:0}
    const reach=(H,lim)=>{let s=0;for(let i=0;i<64;i++){s+=H[i];if(s>lim)return Math.max(.3,i/64)}return 1};const g0=reach(hist,budget),g1=reach(hist2,midBudget),ez2=first?1:1-Math.exp(-dt*1.2);k0+=(g0-k0)*ez2;k1+=(g1-k1)*ez2;F.R0.value=R00*k0;F.R1.value=R10*k1;if(first&&(g0<1||g1<1)){first=false;return api.update(0,eye,camera)}first=false;
    const up=(m,k)=>{const g=m.geometry;g.instanceCount=k;m.visible=k>0;if(k)for(const u of['iA','iB','iC']){const a=g.attributes[u];a.clearUpdateRanges();a.addUpdateRange(0,k*4);a.needsUpdate=true}};nears.forEach((m,i)=>up(m,cn[i]));up(mid,cm);shades[0].n=cm;shades.forEach((b,i)=>{if(i)b.n=cn[i-1]});api.stats.near=cn;api.stats.mid=cm;api.stats.reach=[F.R0.value|0,F.R1.value|0]};
  api.setTrees(trees,shrubs);api.setBeds(beds);return api}
