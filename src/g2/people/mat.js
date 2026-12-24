// One material for every person (two: near and crowd), so a street of people shares one pipeline. Everything that differs between people is in the vertices (build.js).
// f0 = grain uv or strand, panel distances   f1 = trim sheet uv, print window   c0 colour A + rough   c1 colour B + fuzz   c2 colour C + grain layer   c3 kind, ao, folds, print cell
import * as THREE from 'three/webgpu';
import {Fn,If,attribute,property,float,vec2,vec3,vec4,mix,smoothstep,step,clamp,normalViewGeometry,tangentView,positionViewDirection,positionGeometry,normalWorldGeometry,cameraViewMatrix,positionWorld,cross,dot,max,min,abs,fract,floor,sin,cos,atan,exp,pow,sqrt,normalize,sign,select,dFdx,dFdy,fwidth,length,texture,texture3D,mod,int,frontFacing} from 'three/tsl';
import {sheet,detail,grain,prints} from './sheet.js';
import {U} from '../env.js';
export const KIND={cloth:0,skin:1,hair:2,eye:3,shoe:4,plaid:5,jersey:6,lens:7,fur:8,rag:9,ragskin:10,strand:11};
const PM=property('vec4','pplM'),PN=property('vec3','pplN'),PS=property('vec3','pplS'),PT=property('vec3','pplT'); // PM rough metal skin hair, PS scatter or strand colour
class PeopleLight extends THREE.PhysicalLightingModel{
 direct(o,builder){super.direct(o,builder);const{lightDirection:l,lightColor:c,reflectedLight:r}=o,nl=dot(PN,l).toVar();
  // skin: light creeps past the shadow line and comes back red
  const w=clamp(nl.add(.42).div(1.42),0,1),sc=w.mul(w).sub(clamp(nl,0,1)).max(0);r.directDiffuse.addAssign(c.mul(PS).mul(sc).mul(PM.z).mul(.30));
  // hair: two bands along the strand
  const h=normalize(l.add(positionViewDirection)),th=dot(PT,h),k=smoothstep(-.25,.35,nl).mul(PM.w);const a=sqrt(max(float(1).sub(th.sub(.06).mul(th.sub(.06))),0)),b=sqrt(max(float(1).sub(th.add(.09).mul(th.add(.09))),0));
  r.directSpecular.addAssign(c.mul(k).mul(pow(a,110).mul(.055).add(PS.mul(pow(b,28)).mul(.34))))}}
class PeopleMaterial extends THREE.MeshStandardNodeMaterial{setupLightingModel(){return new PeopleLight()}}
let M=[];
export function peopleMaterial(lod){if(M[lod])return M[lod];const hq=!lod,m=new PeopleMaterial();const is=(a,k)=>step(abs(a.sub(k)),.5);const sh=sheet(),dt=detail(),gr=grain(),pr=prints();
 m.colorNode=Fn(()=>{const f0=attribute('f0','vec4').toVar(),f1=attribute('f1','vec4').toVar(),c0=attribute('c0','vec4'),c1=attribute('c1','vec4'),c2=attribute('c2','vec4'),c3=attribute('c3','vec4');
  const A=c0.rgb.mul(c0.rgb).toVar(),Bc=c1.rgb.mul(c1.rgb).toVar(),Cc=c2.rgb.mul(c2.rgb).toVar(),kind=floor(c3.x.mul(16).add(.5)).toVar(),ao=c3.y.toVar(),fold=c3.z,lay=floor(c2.a.mul(16).add(.5));
  const n0=normalViewGeometry.toVar(),t0=tangentView.toVar(),v=positionViewDirection,nv=clamp(dot(n0,v),0,1).toVar();const col=A.toVar(),rough=c0.a.toVar(),metal=float(0).toVar(),bump=vec2(0).toVar(),shade=float(1).toVar(),skin=float(0).toVar(),hairK=float(0).toVar(),sc=vec3(0).toVar(),strand=t0.toVar();
  const S=texture(sh,f1.xy).toVar(),px=max(length(fwidth(positionGeometry)),1e-6).toVar(),near=smoothstep(.0030,.0006,px).toVar();
  const isSkin=is(kind,KIND.skin).add(is(kind,KIND.ragskin)).toVar(),isHair=is(kind,KIND.hair).toVar(),isEye=is(kind,KIND.eye).toVar(),isShoe=is(kind,KIND.shoe).toVar(),isLens=is(kind,KIND.lens).toVar(),isFur=is(kind,KIND.fur).toVar(),isStr=is(kind,KIND.strand).toVar();
  const cloth=float(1).sub(isSkin).sub(isStr).sub(isHair).sub(isEye).sub(isShoe).sub(isLens).sub(isFur).toVar();
  const edge=(d,w=.0006)=>smoothstep(float(w).negate(),float(w),d);
  If(isEye.greaterThan(.5),()=>{const r=length(f0.xy).toVar(),ir=mix(float(.53),float(.49),f0.z).toVar(),an=f0.y.div(max(r,1e-4)),streak=sin(an.mul(31).add(f0.x.div(max(r,1e-4)).mul(23))).mul(.5).add(.5);
    const iris=A.mul(mix(float(.70),float(.22),smoothstep(.24,.52,r))).mul(streak.mul(.45).add(.75)).add(A.mul(smoothstep(.05,-.42,f0.y)).mul(.55));
    const white=mix(vec3(.70,.665,.64),vec3(.47,.435,.41),f0.z).mul(mix(vec3(1),vec3(.93,.72,.68),smoothstep(.62,1.02,r)));
    col.assign(mix(mix(iris,vec3(.012,.009,.008),smoothstep(.270,.235,r.add(f0.z.mul(.03)))),white,smoothstep(ir.sub(.035),ir.add(.025),r)));col.mulAssign(mix(float(1),float(.38),exp(r.sub(ir.sub(.015)).div(.05).pow(2).negate())));
    // the upper lid throws a shadow
    shade.assign(mix(float(.50),float(1),smoothstep(.52,.02,f0.y)).mul(ao));
    // catch light: the bright sky seen in the wet surface
    const rv=v.negate().reflect(n0);col.addAssign(smoothstep(.955,.985,dot(rv,normalize(vec3(-.42,.62,.66)))).mul(1.6));rough.assign(.07);skin.assign(.25);sc.assign(vec3(.5,.3,.26))})
  .ElseIf(isSkin.greaterThan(.5),()=>{
    const lip=S.r,fl=S.g,be=S.b.mul(f0.w),scalp=S.a.mul(f0.z),fq=texture3D(gr,positionGeometry.mul(9.7)).r,fr=texture3D(gr,positionGeometry.mul(3.1)).r;
    const face=step(.001,f1.x);
    col.assign(mix(col,Bc,lip.mul(face).mul(.86)));col.mulAssign(mix(vec3(1),vec3(1.10,.70,.66),fl.mul(face)));
    col.mulAssign(mix(vec3(1),vec3(.74,.52,.40),S.b.mul(fold).mul(smoothstep(.25,.45,fr)).mul(face)));
    if(hq){const g=texture3D(gr,positionGeometry.mul(46)).r;col.assign(mix(col,Cc.mul(.8),be.mul(face).mul(g.mul(.55).add(.40))));col.assign(mix(col,Cc.mul(.7),scalp.mul(face).mul(g.mul(.4).add(.6))));const d=texture(dt,f0.xy.div(.040)).depth(int(4));bump.addAssign(d.rg.sub(.5).mul(.55).mul(near).mul(float(1).sub(lip)));rough.addAssign(d.b.sub(.5).mul(.25).mul(near))}
    else{col.assign(mix(col,Cc.mul(.8),be.mul(face).mul(.62)));col.assign(mix(col,Cc.mul(.7),scalp.mul(face).mul(.8)))}
    col.mulAssign(fq.sub(.5).mul(.07).add(1));col.mulAssign(mix(vec3(1),vec3(1.05,.95,.93),fr.sub(.35).mul(2).clamp(0,1).mul(c1.a)));rough.assign(mix(rough,float(.34),lip.mul(face)));const grown=c1.a.toVar();col.assign(mix(vec3(dot(col,vec3(.3,.6,.1))),col,mix(float(1.28),float(1.04),grown)).mul(.93).max(.002));skin.assign(1);sc.assign(col.mul(vec3(1.9,.60,.36)).add(vec3(.07,.010,.004)));
    // cavities glow warm, never grey
    col.mulAssign(mix(vec3(.80,.52,.44),vec3(1),ao));shade.assign(ao.mul(.35).add(.65));
    const ph=step(c3.w,.9);If(ph.greaterThan(.5),()=>{const q=print(pr,f1.zw,c3.w,2);col.assign(col.mul(float(1).sub(q.a)).add(q.rgb));rough.assign(mix(rough,float(.55),q.a))})})
  .ElseIf(isHair.greaterThan(.5),()=>{
    // strands run out from the crown (f1.x 0), towards the knot of a bun or ponytail (1), or sideways (2, brows)
    const q=positionGeometry.sub(vec3(0,1.734,.0135)).toVar(),pole=f1.x,an=mix(atan(q.x,q.z),atan(q.x,q.z.mul(.43).sub(q.y.mul(.90))),step(.5,pole)).div(6.2832),U1=mix(an,q.y.mul(1.7),step(1.5,pole)).toVar(),V1=q.y.mul(1.3).add(q.z.mul(.7)).add(q.x.abs().mul(.7));
    const s=hq?texture3D(gr,vec3(U1.mul(6),V1.mul(.35),.13)).r.mul(.45).add(texture3D(gr,vec3(U1.mul(15),V1.mul(.6),.61)).r.mul(.55)).toVar():float(.5),tip=f0.w;
    const dep=smoothstep(.0,.8,ao);col.mulAssign(mix(float(.30),float(1.02),dep).mul(mix(float(.72),float(1.20),tip)).mul(fold.sub(.5).mul(.34).add(1)));if(hq)col.mulAssign(s.sub(.5).mul(near.mul(1.2).add(.3)).mul(1.6).add(1).max(.18));
    shade.assign(ao.mul(.75).add(.25));rough.assign(.78);hairK.assign(dep.mul(hq?s.mul(1.3).add(.35):float(.8)));if(hq){strand.assign(normalize(t0.add(n0.mul(s.sub(.5).mul(.80)))));bump.assign(vec2(0,s.sub(.5).mul(near).mul(.8)))}sc.assign(col.mul(2.6).add(.012))})
  .ElseIf(isStr.greaterThan(.5),()=>{
    // ribbons of strands (c3.w runs across, f0.w from root to tip, folds = which ribbon) over a dark shell
    const sh2=step(.998,c3.w),q=positionGeometry.sub(vec3(.012,1.70,-.05)).toVar(),ac=mix(c3.w.mul(.16).add(fold.mul(5.3)),atan(q.x,q.z).mul(.75),sh2).toVar(),al=mix(f0.w.mul(.05).add(fold.mul(2.1)),q.y.mul(1.4),sh2).toVar();
    const s=hq?texture3D(gr,vec3(ac,al,.13)).r.mul(.6).add(texture3D(gr,vec3(ac.mul(2.7),al.mul(1.6),.61)).r.mul(.4)).toVar():float(.5);
    const dep=smoothstep(.05,.95,ao);col.mulAssign(mix(float(.45),float(1.12),dep).mul(mix(float(.72),float(1.12),mix(f0.w,float(.45),sh2))).mul(fold.sub(.5).mul(.42).add(1)));if(hq)col.mulAssign(s.sub(.5).mul(mix(float(.7),float(1.5),near)).add(1).max(.25));
    shade.assign(ao.mul(.7).add(.3));rough.assign(.72);hairK.assign(dep.mul(hq?s.mul(1.2).add(.25):float(.7)));if(hq)strand.assign(normalize(t0.add(n0.mul(s.sub(.5).mul(.7)))));sc.assign(col.mul(2.2).add(.010))})
  .ElseIf(isShoe.greaterThan(.5),()=>{
    const so=edge(f0.w),la=edge(f0.z,.0005);col.assign(mix(col,Cc,la.mul(float(1).sub(so))));col.assign(mix(col,Bc,so));col.mulAssign(float(1).sub(exp(f0.w.div(.0016).pow(2).negate()).mul(.45)));col.mulAssign(float(1).sub(exp(f0.z.div(.0012).pow(2).negate()).mul(.35).mul(float(1).sub(so))));
    if(hq){const g=sin(f0.y.mul(1900)).mul(so).mul(near);col.mulAssign(g.mul(.05).add(1));const d=texture(dt,f0.xy.div(.05)).depth(int(6));bump.assign(d.rg.sub(.5).mul(float(1).sub(so)).mul(1.1).mul(near));col.mulAssign(d.b.sub(.5).mul(.3).mul(float(1).sub(so)).add(1))}
    // street dust on the edge of the sole and the toe
    const dirt=texture3D(gr,positionGeometry.mul(2.3)).r;col.assign(mix(col,vec3(.16,.13,.10),smoothstep(.034,.0,f0.y).mul(dirt.mul(.5).add(.12))));rough.assign(mix(rough,float(.72),so));shade.assign(ao.mul(.7).add(.3))})
  .ElseIf(isLens.greaterThan(.5),()=>{col.assign(A);rough.assign(.06);metal.assign(.35)})
  .ElseIf(isFur.greaterThan(.5),()=>{const g=texture3D(gr,positionGeometry.mul(15)).r;col.mulAssign(g.mul(.9).add(.45).mul(ao.mul(.6).add(.4)));rough.assign(.95);if(hq){const g2=texture3D(gr,positionGeometry.mul(15).add(.31)).r;bump.assign(vec2(g.sub(.5),g2.sub(.5)).mul(1.5).mul(near))}})
  .Else(()=>{
    // woven patterns
    const pl=is(kind,KIND.plaid),je=is(kind,KIND.jersey);
    If(pl.greaterThan(.5),()=>{const q=fract(f0.xy.mul(13.107)).toVar(),w=fwidth(f0.xy).mul(13.107).add(.012),bar=(c,h)=>{const e=abs(q.sub(c));return smoothstep(vec2(h).add(w),vec2(h).sub(w),e)};const b=bar(.30,.20),l=bar(.75,.022),l2=bar(.86,.022);
      col.assign(mix(col,Bc,b.x.add(b.y).mul(.5)));col.assign(mix(col,Bc.mul(.55),b.x.mul(b.y).mul(.6)));col.assign(mix(col,Cc,max(l.x,l.y).mul(.62)));col.assign(mix(col,Bc.mul(1.6),max(l2.x,l2.y).mul(.4)))});
    If(je.greaterThan(.5),()=>{const y=f0.z,i=(a,b)=>smoothstep(a-.0008,a+.0008,y).mul(smoothstep(b+.0008,b-.0008,y));col.assign(mix(col,Bc,max(max(i(.375,.402),i(.470,.497)),max(i(.868,.898),i(.972,1.002)))));col.assign(mix(col,Cc,max(i(.408,.464),i(.906,.964))))});
    const rib=edge(f0.w).mul(pl.oneMinus()).toVar();col.assign(mix(col,Cc,rib));col.mulAssign(float(1).sub(exp(f0.w.div(.0022).pow(2).negate()).mul(.38)));
    const th=smoothstep(.22,.48,S.a).mul(smoothstep(.93,.72,S.a)).toVar(),me=smoothstep(.72,.95,S.a).toVar(),sheetK=step(.001,f1.x);
    if(hq){const L=mix(lay,float(3),step(.5,rib)),d=texture(dt,f0.xy.div(.06283)).depth(L.toInt()).toVar(),w=texture(dt,f0.xy.div(vec2(.5341,.55))).depth(int(7));
      const sg=sign(dot(vec2(dFdx(f1.x),dFdy(f1.x)),vec2(dFdx(f0.x),dFdy(f0.x)))),flat=float(1).sub(max(th,me));
      bump.assign(d.rg.sub(.5).mul(near).mul(flat).mul(1.7));bump.addAssign(w.rg.sub(.5).mul(fold.mul(1.7).add(.30)).mul(flat).mul(float(1).sub(rib)));bump.addAssign(vec2(S.r.sub(.5).mul(sg),S.g.sub(.5)).mul(2.1).mul(sheetK));
      col.mulAssign(d.b.sub(.5).mul(mix(float(.35),float(1.0),near)).add(1));col.mulAssign(w.b.sub(.5).mul(.7).mul(fold).add(1));
      // denim: worn white on raised thread
      col.assign(mix(col,col.mul(1.55).add(.018),is(lay,1).mul(smoothstep(.55,.95,d.b)).mul(near).mul(.55)))}
    const p=c3.w;If(p.lessThan(.9),()=>{const q=print(pr,f1.zw,p,1);col.assign(col.mul(float(1).sub(q.a)).add(q.rgb.mul(hq?bump.x.mul(.3).add(1):1)));rough.assign(mix(rough,float(.62),q.a.mul(.8)));bump.mulAssign(float(1).sub(q.a.mul(.55)))});
    col.mulAssign(mix(float(1),S.b.mul(1.9922),sheetK));col.assign(mix(col,Bc,th.mul(sheetK)));col.assign(mix(col,vec3(.52,.50,.46),me.mul(sheetK)));metal.assign(me.mul(sheetK).mul(.85));rough.assign(mix(rough,float(.32),me.mul(sheetK)));
    // fuzz catches light at the rim
    col.mulAssign(pow(float(1).sub(nv),3).mul(c1.a).mul(2.4).add(1));shade.assign(ao.mul(.80).add(.20));col.mulAssign(mix(float(.72),float(1.04),smoothstep(.15,.85,ao)));
  });
  // rags: holes, frayed dirt, scratches
  const rg=is(kind,KIND.rag).add(is(kind,KIND.ragskin)).toVar();If(rg.greaterThan(.5),()=>{const p=positionGeometry,n=texture3D(gr,p.mul(.21)).r.mul(.65).add(texture3D(gr,p.mul(.55)).r.mul(.35)).toVar(),rs=is(kind,KIND.ragskin);
    const hole=smoothstep(.655,.675,n).mul(float(1).sub(rs)),rim=smoothstep(.61,.655,n).mul(float(1).sub(hole)).mul(float(1).sub(rs));col.assign(mix(col,col.mul(.45),rim.mul(.8)));col.assign(mix(col,Bc.mul(.8),hole));skin.assign(max(skin,hole.mul(.8)));sc.assign(mix(sc,Bc.mul(vec3(1.4,.5,.35)),hole));
    col.mulAssign(mix(float(1),texture3D(gr,p.mul(1.1)).r.mul(.7).add(.5),float(1).sub(rs).mul(.8)));
    const cl=fract(p.x.mul(38).add(p.y.mul(24)).add(p.z.mul(17))),ln=smoothstep(.10,.03,abs(cl.sub(.5))).mul(smoothstep(.60,.70,texture3D(gr,p.mul(.42).add(.37)).r)).mul(max(rs,hole));col.assign(mix(col,vec3(.42,.030,.022),ln.mul(.85)))});
  // weather
  const wet=U.wet.mul(cloth.add(isShoe).add(isHair.add(isStr).mul(.6))).mul(.55);col.mulAssign(float(1).sub(wet.mul(.42)));rough.assign(mix(rough,rough.mul(.62),wet));
  const up=normalWorldGeometry.y,sn=U.snow.mul(smoothstep(.62,.95,up).mul(cloth.add(isHair.add(isStr).mul(.5)).add(isFur)).mul(smoothstep(.45,.75,texture3D(gr,positionGeometry.mul(4.3)).r)).mul(.55).add(isShoe.mul(smoothstep(.055,.012,f0.y)).mul(.75)));col.assign(mix(col,vec3(.78,.82,.88),sn));rough.assign(mix(rough,float(.75),sn));
  const N=hq?normalize(n0.add(t0.mul(bump.x)).add(cross(n0,t0).mul(bump.y))).toVar():n0.toVar();N.assign(normalize(N.sub(v.mul(min(dot(N,v),0)).mul(isStr).mul(1.25)))); // seen from behind, a ribbon shades like its edge
  PM.assign(vec4(clamp(rough,.05,1),metal,skin,hairK));PN.assign(N);PS.assign(sc);PT.assign(strand);
  return vec4(col.mul(mix(shade,float(1),.25)),1).toVar()})();
 // ribbons cast no shadow, the shell under them does: thin crossing strips would black each other out
 m.maskShadowNode=Fn(()=>{const c3=attribute('c3','vec4');return abs(floor(c3.x.mul(16).add(.5)).sub(KIND.strand)).greaterThan(.5).or(c3.w.greaterThan(.998))})();
 // ribbons of hair thin out towards the tip and the sides
 if(hq)m.maskNode=Fn(()=>{const c3=attribute('c3','vec4'),tip=attribute('f0','vec4').w,k=floor(c3.x.mul(16).add(.5)),card=step(abs(k.sub(KIND.strand)),.5).mul(step(c3.w,.998)),x=c3.w.mul(1.004);
  const n=texture3D(gr,vec3(x.mul(.16).add(c3.z.mul(5.3)),tip.mul(.05).add(c3.z.mul(2.1)),.13)).r,th=tip.mul(tip).mul(.60).add(.10).add(smoothstep(.30,.52,abs(x.sub(.5))).mul(.42));return card.lessThan(.5).or(n.greaterThan(th))})();
 m.roughnessNode=PM.x;m.metalnessNode=PM.y;m.normalNode=PN;m.aoNode=attribute('c3','vec4').y.mul(.8).add(.2);return M[lod]=m}
const gauss=(x,s)=>exp(x.div(s).mul(x.div(s)).negate());
const print=(pr,p,cell,span)=>{const c=floor(cell.mul(255).add(.5)),i=smoothstep(vec2(0),vec2(.012),p).mul(smoothstep(vec2(1),vec2(.988),p)),q=clamp(p,0,1);return texture(pr,vec2(mod(c,4).add(q.x).div(4),float(1).sub(floor(c.div(4)).add(float(1).sub(q.y).mul(span)).div(8)))).mul(i.x.mul(i.y))};
