// Water and ice shading. No bumpMap here: r188 bumpMap() only works on textures, so slopes come from baked slope tiles or screen derivatives.
import * as THREE from 'three/webgpu';
import {Fn,If,texture,uniform,uniformArray,vec2,vec3,vec4,float,mix,smoothstep,clamp,max,min,abs,sin,cos,exp,pow,sqrt,dot,normalize,length,fract,step,sign,reflect,positionWorld,positionGeometry,positionPrevious,cameraPosition,cameraViewMatrix,cameraWorldMatrix,screenCoordinate,time,reflector,pmremTexture,roughness as matRough} from 'three/tsl';
export const NS=6;
export const uniforms=()=>({jit:uniform(0),env:uniform(1),cam:uniform(new THREE.Vector3()),pv:uniform(new THREE.Matrix4()),ring:uniformArray(Array.from({length:NS},()=>new THREE.Vector4(0,0,-99,0)),'vec4'),now:uniform(0),wk:uniform(new THREE.Vector4()),wks:uniform(0),busy:uniform(0)});
// different answers for the mirror part and the ambient part of the environment light
class SplitEnv extends THREE.Node{static get type(){return'RiverEnvNode'}constructor(rad,irr){super('vec3');this.rad=rad;this.irr=irr}context(c){return(c.getTextureLevel()===matRough?this.rad:this.irr).context({})}setup(){return this.irr}}
const toView=n=>normalize(cameraViewMatrix.mul(vec4(n,0)).xyz);
export const swell=(p,t,near)=>{const a=p.x.mul(.31).add(p.y.mul(.62)).add(t.mul(1.5)),b=p.x.mul(-.52).add(p.y.mul(.40)).add(t.mul(1.27)),c=p.x.mul(.95).add(p.y.mul(.71)).add(t.mul(1.9));return{h:sin(a).mul(.022).add(sin(b).mul(.017)).add(sin(c).mul(.009)).sub(.048).mul(near),s:vec2(cos(a).mul(.0068).sub(cos(b).mul(.0088)).add(cos(c).mul(.0086)),cos(a).mul(.0136).add(cos(b).mul(.0068)).add(cos(c).mul(.0064))).mul(near)}};
export function riverMat(world,U,T){
  const W=world.winter,q=world.ctx.quality,M=world.mat,wy=world.waterY,m=new THREE.MeshPhysicalNodeMaterial({metalness:0,ior:W?1.31:1.333});m.name='river';
  const P=positionWorld,p=P.xz,t=time,toC=cameraPosition.sub(vec3(P.x,wy,P.z)),dist=length(toC),V=toC.div(dist),vh=V.xz.div(max(length(V.xz),1e-4)).negate();
  const map=texture(T.map.tex,p.sub(vec2(T.map.x0-T.map.c/2,T.map.z0-T.map.c/2)).div(vec2(T.map.w,T.map.h))),depth=map.r,shore=map.g,lat=map.b;
  // ---- vertex: the disc of water travels with the camera; tell the velocity buffer that the water itself stands still
  m.positionNode=Fn(()=>{const g=positionGeometry,w=vec2(g.x.add(U.cam.x).clamp(-690,810),g.z.add(U.cam.z).clamp(-1590,1710)).toVar();const h=W?float(0):swell(w,t,smoothstep(150,30,length(g.xz))).h;const o=vec3(w.x,h.add(wy),w.y).toVar();positionPrevious.assign(o);return o})();
  // ---- mirror
  let refl=null;const envT=world.env.texture;
  if(q>0){refl=reflector({resolutionScale:q>1?.5:.36,bounces:false,generateMipmaps:W});refl.target.rotation.x=-Math.PI/2;refl.target.position.y=wy}
  const ign=fract(fract(dot(screenCoordinate.xy,vec2(.06711056,.00583715))).mul(52.9829189).add(U.jit)),reach=dist.mul(.35).add(22);
  const ray=s=>{const r0=reflect(V.negate(),normalize(vec3(s.x.negate(),1,s.y.negate())));return normalize(vec3(r0.x,max(abs(r0.y),.012),r0.z))},skyAt=s=>min(pmremTexture(envT,ray(s),float(.12)),vec3(2.2)).toVar();
  const tap=(s,sky,lv)=>{if(!refl)return sky;const R=ray(s);
    const c=U.pv.mul(vec4(P.x.add(R.x.mul(reach)),float(wy).sub(R.y.mul(reach)),P.z.add(R.z.mul(reach)),1)),k=c.xy.div(max(c.w,.01)),u=vec2(k.x.mul(-.5).add(.5),k.y.mul(-.5).add(.5));
    const e=min(min(u.x,u.x.oneMinus()),min(u.y,u.y.oneMinus())),uvc=clamp(u,.002,.998);const s2=refl.sample(uvc);return mix(sky,min((lv?s2.level(lv):s2).rgb,vec3(2.6)).div(U.env),smoothstep(-.01,.07,e))};
  const layer=(tile,vx,vz,an,w)=>{const c=Math.cos(an),s=Math.sin(an),x=p.x.sub(t.mul(vx)),z=p.y.sub(t.mul(vz));const k=texture(T.wave,vec2(x.mul(c).add(z.mul(s)),z.mul(c).sub(x.mul(s))).div(tile));return{s:vec2(k.r.mul(c).sub(k.g.mul(s)),k.r.mul(s).add(k.g.mul(c))).mul(w),v:max(k.b.add(k.a).sub(k.r.mul(k.r)).sub(k.g.mul(k.g)),0).mul(.5).mul(w).mul(w)}};
  const sum=L=>({s:L.slice(1).reduce((a,b)=>a.add(b.s),L[0].s),v:L.slice(1).reduce((a,b)=>a.add(b.v),L[0].v)});
  const N=T.noise,irr=pmremTexture(envT,vec3(0,1,0),float(1));
  if(!W){
    // ruffled and slick lanes drifting north with the current
    const fl=t.mul(.62),pat=texture(N,vec2(lat.div(150),p.y.add(fl).div(420))).g.mul(.65).add(texture(N,vec2(lat.div(43).add(.3),p.y.add(fl).div(118))).b.mul(.35)),ruf=mix(float(.30),float(1.25),smoothstep(.34,.66,pat)).mul(smoothstep(0,9,shore).mul(.65).add(.35));
    const Ls=[layer(57,.12,-.72,.35,.030),layer(21,-.24,-.95,-.5,.044),layer(7.7,.3,-1.05,1.1,.050)];if(q>0)Ls.push(layer(2.6,-.2,-.85,2.3,.042));const w=sum(Ls);
    let s=w.s.mul(ruf).add(swell(p,t,smoothstep(150,30,dist)).s);const va=w.v.mul(ruf).mul(ruf).add(1e-5);
    // splash rings and the V behind a boat
    let foamX=float(0);
    if(q>0){const fx=Fn(()=>{const o=vec3(0).toVar(); // xy slope, z foam; costs nothing while the water is undisturbed
      If(U.busy.greaterThan(0),()=>{for(let i=0;i<NS;i++){const e=U.ring.element(i),d=p.sub(e.xy),r=length(d),a=U.now.sub(e.z),x=r.sub(a.mul(2.1)),wd=a.mul(.35).add(.45),xw=x.div(wd);const k=exp(xw.mul(xw).negate()).mul(exp(a.mul(-.62))).mul(e.w).mul(step(0,a));o.addAssign(vec3(d.div(max(r,.05)).mul(sin(x.mul(4.6)).mul(k).mul(.30)),smoothstep(a.mul(.9).add(.5).mul(e.w),0,r).mul(exp(a.mul(-1.1))).mul(step(0,a)).mul(min(e.w,1))))}
      const b=p.sub(U.wk.xy),qz=b.x.mul(U.wk.z).add(b.y.mul(U.wk.w)).negate(),ql=b.x.mul(U.wk.w).sub(b.y.mul(U.wk.z)),al=abs(ql),y=al.sub(qz.mul(.35)),on=step(0,qz).mul(U.wks).mul(exp(qz.div(-70))),yw=y.div(qz.max(0).mul(.045).add(.7)),aw=al.div(qz.max(0).mul(.03).add(.7));const vk=exp(yw.mul(yw).negate()).mul(cos(y.mul(2.4))).mul(.42).mul(on);
      o.addAssign(vec3(vec2(U.wk.w,U.wk.z.negate()).mul(sign(ql)).mul(vk),exp(aw.mul(aw).negate()).mul(on).mul(exp(qz.div(-26)))))});return o})().toVar();s=s.add(fx.xy);foamX=fx.z}
    // bed, sandbars and silt
    const bn=texture(N,p.div(61)).g,bar=smoothstep(.50,.66,texture(N,vec2(lat.div(88).add(.17),p.y.div(260))).g.add(bn.mul(.16)).sub(.06)).mul(smoothstep(70,16,shore)),dp=max(depth.sub(bar.mul(2.6).mul(smoothstep(0,1.4,depth))),bar.mul(.16).add(-.2)).max(.0);
    const n3=texture(N,p.div(37).add(.21)).b.sub(.5).mul(2.4).clamp(-1,1),mud=mix(vec3(.11,.085,.055),vec3(.30,.25,.18),n3.mul(.5).add(.5)),rip=sin(p.y.mul(5.2).add(bn.mul(16)).add(p.x.mul(1.7))).mul(.12).add(.94);
    const silt=mix(vec3(.040,.050,.026),vec3(.066,.066,.034),smoothstep(.3,.7,pat)),bedc=mix(vec3(.052,.046,.038),mud.mul(rip).mul(.60),smoothstep(.02,.42,dp.add(bn.sub(.5).mul(.3))));const see=exp(vec3(1.05,1.25,2.1).mul(dp.mul(1.5).div(max(V.y,.32)).mul(.6)).negate());
    let col=mix(silt,bedc,see);
    // foam: contact with whatever stands in the water, lines along the shore, flecks riding the seams
    const lp=vec2(p.x.add(s.x.mul(2)),p.y.add(fl).add(s.y.mul(2))),lace=texture(N,lp.div(5.3)).r,lace2=texture(N,lp.div(17).add(.4)).r,gr=texture(N,p.div(9)).b;
    let edge=float(0);if(q>0){const c=depth,brk=gr.sub(.5).mul(.30).add(sin(t.mul(1.1).add(p.x.add(p.y).mul(.5))).mul(.035));edge=smoothstep(.15,.02,abs(c.add(brk).sub(.05))).mul(smoothstep(.12,.62,lace.add(gr.mul(.35)).sub(.1))).mul(.8).mul(smoothstep(260,120,dist));
      s=s.add(vh.mul(cos(c.mul(17).sub(t.mul(3.4))).mul(exp(c.max(0).mul(-2.2))).mul(smoothstep(0,.05,c)).mul(.05)).mul(smoothstep(60,20,dist)))}
    const line=texture(N,vec2(shore.div(13).add(gr.mul(.22)),p.y.add(fl.mul(.5)).div(75))).b,lines=smoothstep(.60,.76,line).mul(smoothstep(26,3,shore)).mul(smoothstep(-.5,1,shore)),fleck=smoothstep(.66,.80,texture(N,vec2(lat.div(31),p.y.add(fl).div(190))).b).mul(.55);
    const foam=clamp(edge.add(smoothstep(.42,.95,lace.mul(.62).add(lace2.mul(.5))).mul(lines.mul(.95).add(fleck.mul(.6)))).add(smoothstep(.55,.95,lace.add(gr.mul(.3)).add(foamX.mul(.45))).mul(clamp(foamX.mul(1.4),0,1.2))),0,1);
    m.colorNode=mix(col,vec3(.70,.68,.60),foam.mul(.88));
    const N3=normalize(vec3(s.x.negate(),1,s.y.negate()));m.normalNode=toView(N3);m.roughnessNode=mix(clamp(pow(va.mul(2).add(.00006),.25),.09,.62),float(.75),foam);
    const sg=sqrt(va),taps=q>1?4:q?2:1,sky=skyAt(s.sub(vh.mul(sg.mul(V.y.oneMinus().mul(.75)))));let rad=null;for(let i=0;i<taps;i++){const x=ign.add(i).div(taps).mul(3).sub(1.5),k=tap(s.add(vh.mul(sg.mul(x.mul(1.15).sub(V.y.oneMinus().mul(.75))))),sky);rad=rad?rad.add(k):k}
    m.envNode=new SplitEnv(rad.div(taps).mul(foam.mul(.7).oneMinus()),irr)}
  else{
    // starts from the shared ice (world.mat.ice), so river and course ice match; adds the mirror, long fracture sheets, snow against the banks and the open lead
    const I=M.ice,R0=float(I.roughnessNode),g1=texture(N,p.div(31)).g,g4=texture(N,p.div(23)).b;
    const bank=smoothstep(.42,.62,smoothstep(20,1,shore).mul(.75).add(g4.mul(.42)).sub(.12)),md=abs(lat.add(texture(N,p.div(240)).g.sub(.5).mul(46))).toVar();
    const lead=smoothstep(3,-3,md.sub(smoothstep(560,680,P.z).mul(smoothstep(1330,1180,P.z)).mul(36)).add(g1.sub(.5).mul(9))).mul(step(560,P.z)),rim=smoothstep(12,1,md.sub(36)).mul(step(600,P.z)).mul(step(P.z,1280)).mul(lead.oneMinus()),cover=max(bank,rim),snow=max(smoothstep(.34,.62,R0),cover);
    // fractures run down into the ice: the same crack seen at several depths along the refracted ray reads as a hanging sheet
    const sn=length(V.xz).div(1.31),tn=sn.div(sqrt(sn.mul(sn).oneMinus())),DS=q>1?[0,.08,.2,.38]:q?[0,.1,.26]:[0],WS=q>1?[.95,.66,.46,.28]:q?[.95,.7,.4]:[1];let fr=float(0),bub=float(0);
    const jd=ign.sub(.5);DS.forEach((d,i)=>{const pd=p.add(vh.mul(tn.min(2.2).mul(i?jd.mul(d-DS[i-1]).mul(1.1).add(d):float(0)))),k=texture(T.ice,pd.div(40)).rgb;let f=smoothstep(.08,.9,k.r);if(i<2)f=f.add(smoothstep(.12,1,texture(T.ice,vec2(pd.y,pd.x.negate()).div(67).add(.37)).r).mul(.8));fr=fr.add(f.mul(WS[i]));if(i)bub=bub.add(k.b.mul(WS[i]))});
    const hair=texture(T.ice,p.div(40)).g.add(texture(T.ice,vec2(p.y,p.x).div(17)).g.mul(.7)),milk=smoothstep(.38,.76,g1.mul(.6).add(texture(N,p.div(83)).b.mul(.4))),dst=smoothstep(.08,.32,R0);
    let ice=mix(vec3(.008,.030,.040),vec3(.055,.155,.19),milk);ice=mix(ice,vec3(.52,.68,.76),clamp(fr.mul(.50),0,.86));ice=mix(ice,vec3(.62,.74,.80),clamp(hair.mul(.36).add(bub.mul(.45)),0,.75));ice=mix(ice,vec3(.80,.855,.90),dst.mul(.22));ice=mix(ice,I.colorNode,smoothstep(.22,.55,R0));
    // light snow for the banks and the lead's rim: wind ripple slopes and a soft blue-white, no second full snow material
    const rp=(d,a)=>{const c=Math.cos(a),n=Math.sin(a),k=texture(T.wave,vec2(p.x.mul(c).add(p.y.mul(n)),p.y.mul(c).sub(p.x.mul(n)).mul(.45)).div(d));return vec2(k.r.mul(c).sub(k.g.mul(n)),k.r.mul(n).add(k.g.mul(c)))},ss=rp(5.2,.5).mul(.10).add(rp(1.3,1.2).mul(.07)),sc=mix(vec3(.76,.82,.90),vec3(.90,.92,.945),g4.mul(.6).add(g1.mul(.4))),snN=toView(vec3(ss.x.negate(),1,ss.y.negate()));
    const Nv=normalize(mix(mix(vec3(I.normalNode),snN,cover),toView(vec3(layer(9,.1,-.5,.2,.04).s.negate(),1).xzy),lead)),nw=cameraWorldMatrix.mul(vec4(Nv,0)).xyz,s=nw.xz.div(max(nw.y,.3)).negate();m.normalNode=Nv;
    m.colorNode=mix(mix(ice,sc,cover),vec3(.012,.022,.026),lead);const rI=R0.add(fr.mul(.10).min(.16)).clamp(.07,.34);m.roughnessNode=mix(mix(mix(rI,R0,smoothstep(.3,.5,R0)),float(.86),cover),float(.09),lead);
    const rl=mix(rI,float(.09),lead),lv=rl.mul(7).add(ign.sub(.5)).clamp(0,4),taps=q>1?3:1,sp=rl.mul(rl).mul(.9),sky=skyAt(s.mul(.6));let rad=null;for(let i=0;i<taps;i++){const x=ign.add(i).div(taps).mul(2).sub(1),k=tap(s.mul(.6).add(vh.mul(sp.mul(x))),sky,lv);rad=rad?rad.add(k):k}
    m.envNode=new SplitEnv(mix(rad.div(taps),irr,snow.mul(lead.oneMinus())),irr)}
  return{m,refl}}
