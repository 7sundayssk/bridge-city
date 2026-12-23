// City materials: one array-textured PBR material (static + instanced), roads, far haze, vapour, wires.
import * as THREE from 'three/webgpu';
import {attribute,uv,texture,int,float,vec2,vec3,vec4,mix,smoothstep,step,clamp,normalMap,normalWorldGeometry,positionWorld,cameraPosition,cross,dot,max,min,abs,fract,floor,sin,exp,time,uniform,positionLocal,mx_noise_float,select,modelWorldMatrix,cameraViewMatrix,cameraProjectionMatrix,varying,length,normalize,pow} from 'three/tsl';
import {cityTextures,L} from './city-tex.js';
export function cityMaterials(ctx){
  const T=cityTextures(ctx.quality??2),W=ctx.season==='winter',hq=(ctx.quality??2)>0;
  const hazeCol=uniform(new THREE.Color(...(W?[.62,.7,.84]:[.66,.74,.86]))),hazeOn=uniform(1);
  const alb=(u,l)=>texture(T.alb,u).depth(int(l)),nrm=(u,l)=>texture(T.nrm,u).depth(int(l));
  const nEnc=n=>{const x=n.x.mul(2).sub(1),y=n.y.mul(2).sub(1);return vec3(n.x,n.y,max(float(.05),float(1).sub(x.mul(x)).sub(y.mul(y))).sqrt().mul(.5).add(.5))};
  const hz=(k=5200)=>{const d=length(positionWorld.sub(cameraPosition));return float(1).sub(exp(d.div(k).pow(1.35).negate())).mul(hazeOn)};
  const haze=(m,c,e,k)=>{const f=hz(k).toVar();m.colorNode=c.mul(f.oneMinus());m.emissiveNode=(e?e.mul(f.oneMinus()):vec3(0)).add(hazeCol.mul(f))};
  const std=o=>new THREE.MeshStandardNodeMaterial(o||{});
  const city=(inst)=>{
    const m=std();const a=attribute('aux','vec4'),tn=attribute('tint','vec4'),lay=a.x.mul(255).add(.5).floor().toVar(),U=uv();
    const t=alb(U,lay).toVar(),n=nrm(U,lay).toVar(),pw=positionWorld,ng=normalWorldGeometry;
    let tint=tn.rgb.mul(tn.rgb);const glow=tn.a;let snowK=a.z;
    if(inst){const ic=attribute('icol','vec4');tint=tint.mul(mix(vec3(1),ic.rgb,step(.5,a.w)));snowK=snowK.mul(ic.a)}
    const w=alb(vec2(pw.x.add(pw.z.mul(.93)),pw.y.mul(.8)).mul(.12),float(L.crack)).toVar();
    let c=t.rgb.mul(mix(vec3(1),tint,t.a));
    const gl=inst?float(0):step(7.5,lay).mul(step(lay,10.5)).toVar();
    // weathering: ground splash, streaks, broad value drift
    const hag=a.y.mul(12.75),gr=smoothstep(.9,0,hag).mul(w.b.mul(.9).add(.25)).mul(gl.oneMinus());
    c=c.mul(mix(float(1),w.a.mul(.36).add(.82),gl.oneMinus()));
    c=(mix(c,c.mul(vec3(.52,.47,.42)).add(vec3(.02,.016,.012)),gr.mul(W?.45:.7)));
    let em=c.mul(glow).mul(9).mul(gl.oneMinus());let rough=n.b,metal=float(0),nk=float(1);
    if(!inst){
      const V=normalize(cameraPosition.sub(pw)),r=normalize(cross(vec3(0,1,0),ng.add(vec3(1e-4,0,0)))),dn=max(dot(V,ng),.22);
      const ru=clamp(U.sub(.5).mul(.46).add(.5).sub(vec2(dot(V,r),V.y).div(dn).mul(.13)),.03,.97);
      const room=alb(ru,select(a.w.greaterThan(.5),float(L.room1),float(L.room2)));
      const cov=t.a;const inside=mix(room.rgb.mul(glow.mul(2.6).add(.04)),t.rgb.mul(glow.mul(.75).add(.02)),cov);
      c=(mix(c,mix(vec3(.2,.23,.27),t.rgb.mul(.5),cov),gl));metal=gl.mul(mix(float(.55),float(.12),cov));
      em=mix(em,inside,gl);rough=mix(rough,w.b.mul(.05).add(.05),gl);nk=gl.oneMinus();
    }else{c=mix(c,vec3(.012,.015,.018),step(abs(lay.sub(L.winC)),.5));rough=mix(rough,float(.06),step(abs(lay.sub(L.winC)),.5));metal=step(abs(lay.sub(L.winC)),.5).mul(.18)}
    if(W){const s=smoothstep(.42,.68,ng.y.add(w.b.sub(.5).mul(.55))).mul(snowK).toVar();const drift=(inst?float(0):smoothstep(.34,.05,hag.add(w.b.mul(.3)))).mul(gl.oneMinus()).mul(snowK).mul(.85);const sn=max(s,drift).mul(step(abs(lay.sub(L.snow)),.5).oneMinus());
      c=(mix(c,vec3(.80,.845,.91).mul(w.a.mul(.12).add(.92)),sn));rough=mix(rough,float(.7),sn);nk=nk.mul(sn.mul(.75).oneMinus());em=em.mul(sn.oneMinus());metal=metal.mul(sn.oneMinus())}
    haze(m,c,em);m.roughnessNode=rough;m.metalnessNode=metal;m.normalNode=normalMap(nEnc(n),vec2(nk));m.aoNode=n.a;return m};
  // roads: uv=(metres across, metres along) aux2=(half width/20, kind/16, seed, fade)
  const road=()=>{const m=std();m.polygonOffset=true;m.polygonOffsetFactor=-3;m.polygonOffsetUnits=-6;const x=attribute('rd','vec4'),hw=x.x.mul(20),kind=x.y.mul(16).add(.5).floor().toVar(),sd=x.z,U=uv().toVar(),ac=U.x,al=U.y,pw=positionWorld.xz;
    const is=k=>step(abs(kind.sub(k)),.5);const hero=is(1),trail=is(2),walk=is(3),dirt=is(4),drive=is(5);const street=step(kind,1.5);
    const conc=max(max(walk,drive),smoothstep(.44,.41,hw.sub(abs(ac))).mul(street)).toVar(); // walks, driveways and the concrete gutter
    const big=alb(pw.div(37),float(L.crack)).toVar(),md=alb(pw.div(9.3),float(L.crack)).toVar();
    const base=mix(alb(pw.div(1.7),float(L.asphalt)),alb(pw.div(3),float(L.concrete)),conc).toVar(),nn0=mix(nrm(pw.div(1.7),float(L.asphalt)),nrm(pw.div(3),float(L.concrete)),conc).toVar();
    let nn=nn0;const edge=hw.sub(abs(ac)).toVar();
    // lanes: polished wheel tracks, oil line
    const lane=abs(abs(ac).sub(hw.mul(.36))).toVar(),track=smoothstep(.48,.12,abs(lane.sub(.82))).mul(street).toVar(),oil=smoothstep(.45,0,lane).mul(street);
    let c=base.rgb.mul(mix(vec3(.60,.63,.68),vec3(.9,.88,.84),conc)).mul(big.a.mul(.5).add(.75)).toVar();
    // repair patches
    const cell=floor(vec2(ac.add(20).div(2.7),al.div(5.3))),h1=fract(sin(dot(cell,vec2(12.9,78.2)).add(sd.mul(40))).mul(43758.5)),fc=fract(vec2(ac.add(20).div(2.7),al.div(5.3))),pe=min(min(fc.x,fc.x.oneMinus()).mul(2.7),min(fc.y,fc.y.oneMinus()).mul(5.3)).sub(h1.mul(.35));
    const patch=step(.8,h1).mul(smoothstep(.0,.03,pe)).mul(street),seam=step(.8,h1).mul(smoothstep(.07,.03,abs(pe.sub(.02)))).mul(street);
    c=(mix(c,c.mul(.58),patch));c=(mix(c,vec3(.012),seam.mul(.8)));
    c=c.mul(track.mul(.16).oneMinus().sub(oil.mul(.22).mul(md.b)));
    const cr=alb(U.div(11).add(sd),float(L.crack)).toVar();const old=smoothstep(.3,.62,big.a).mul(conc.mul(.6).oneMinus());c=(mix(c,vec3(.02),cr.r.mul(old).mul(.85)));const tar=cr.g.mul(street).mul(smoothstep(.35,.6,big.b));c=(mix(c,vec3(.014,.014,.015),tar));
    // concrete joints
    const jt=smoothstep(.02,.008,abs(fract(al.div(1.5)).sub(.5)).mul(1.5)).mul(conc);c=c.mul(jt.mul(.45).oneMinus());
    // edge grit
    c=(mix(c,vec3(.17,.14,.105),smoothstep(.85,.0,edge.add(md.b.mul(.6))).mul(.55)));c=(mix(c,vec3(.21,.155,.1).mul(md.b.mul(.6).add(.7)),dirt));
    // paint
    const worn=smoothstep(.28,.6,md.b.add(big.b.mul(.35)).sub(track.mul(.12)));const dash=step(fract(al.div(9)),.4),dashT=step(fract(al.div(4)),.45);
    const yl=smoothstep(.075,.055,abs(ac)).mul(hero.mul(dash).add(trail.mul(dashT).mul(step(1.3,hw)))),wl=smoothstep(.065,.045,abs(edge.sub(2.35))).mul(hero);
    c=(mix(c,vec3(.72,.42,.05),yl.mul(worn).mul(.88)));c=(mix(c,vec3(.66),wl.mul(worn).mul(.75)));
    let rough=mix(nn.b,float(.62),track.mul(.5)).sub(tar.mul(.4)).toVar(),ns=float(1);
    if(W){ // packed snow, wheel ruts to wet asphalt, polished ice
      const wob=md.b.sub(.5).mul(.55).add(big.b.sub(.5).mul(.9)).toVar();const rut=smoothstep(.75,.1,abs(lane.add(wob.mul(.6)).sub(.82))).mul(street).toVar();
      const cen=smoothstep(1.2,.1,abs(ac.add(wob))).mul(street),crown=smoothstep(4.6,3.2,abs(ac).add(wob)).mul(street);
      // how far this stretch has been scraped and salted down
      const worn2=smoothstep(.22,.72,big.a.mul(.75).add(md.a.mul(.3)).add(hero.mul(.05))).toVar();
      const bare=clamp(rut.mul(worn2.mul(1.05).add(hero.mul(.32))).add(crown.mul(hero).mul(worn2.sub(.55)).mul(.9)),0,1);
      const fl=alb(pw.div(2.7),float(L.crack)).b.toVar();const tr=max(trail,walk).max(drive);
      const cover=mix(bare.oneMinus(),smoothstep(.15,.6,abs(ac).div(hw).add(big.b.mul(.8)).sub(.1)).mul(.7).add(.3),tr);
      const cv=smoothstep(.12,.88,cover.add(fl.sub(.5).mul(.95)).add(md.b.sub(.5).mul(.35))).toVar();
      const dirtk=clamp(street.mul(.42).add(rut.mul(.45)).add(cen.mul(.2)).mul(md.b.mul(.8).add(.3)).mul(hero.mul(.3).add(.75)),0,1);
      const ps=alb(pw.div(5),float(L.snow)).rgb;const sc=mix(vec3(.80,.845,.91),vec3(.36,.335,.315),dirtk).mul(ps).mul(fl.mul(.16).add(.9));
      c=mix(mix(c.mul(vec3(.62,.59,.55)),vec3(.36,.35,.34),fl.mul(.3).add(.04)),sc,cv);const icy=smoothstep(.5,.8,big.b.mul(.7).add(rut.mul(.35)).add(fl.mul(.1))).mul(street);
      rough=mix(mix(float(.42),float(.85),fl),mix(float(.82),float(.34),icy.mul(.7)),cv);
      nn=mix(nn,mix(nrm(pw.div(3.1),float(L.snow)),vec4(.5,.5,1,1),icy.mul(.6)),smoothstep(.2,.7,cv));
    }
    haze(m,c,null);m.roughnessNode=rough;m.metalnessNode=float(0);m.normalNode=normalMap(nEnc(nn),vec2(mix(float(W?.42:.26),float(.8),conc)));return m};
  const far=(k=5200)=>{const m=std({roughness:.95});const tn=attribute('tint','vec4'),a=attribute('aux','vec4');const lay=a.x.mul(255).add(.5).floor(),t=alb(uv(),lay);let c=t.rgb.mul(mix(vec3(1),tn.rgb.mul(tn.rgb),t.a)).toVar();let sn=float(0);if(W){sn=smoothstep(.55,.8,normalWorldGeometry.y).mul(a.z);c=(mix(c,vec3(.8,.845,.91),sn))}haze(m,c,c.mul(tn.a).mul(9),k);m.roughnessNode=mix(float(.9),float(.25),t.a.oneMinus());return m};
  return {T,W,hazeCol,hazeOn,alb,nrm,hz,haze,city:city(false),inst:city(true),road:road(),far:far()};
}
