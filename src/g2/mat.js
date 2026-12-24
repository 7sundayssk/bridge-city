// The shared materials. const M=materials() (same object every time). All geometry comes from geo.js.
//   M.arch  static merged buildings and props      M.inst  the same for InstancedMesh: geometry needs an InstancedBufferAttribute `icol` vec4 = LINEAR colour as hex() gives it (parts with g.seed=1 take it), snow amount
//   M.glassClear  see-through shop glass (model the inside yourself)      M.emit  lamps: tint colour, g.glow = strength, g.seed 1 = on by day too, 0 = only at night
//   M.sign  sign faces drawn on the shared canvas M.atlas: const r=M.atlas.add(w,h,(ctx,w,h)=>draw) -> {u0,v0,u1,v1}; quads with TILE-free uv from r (Geo layer L.door keeps uv as given); g.glow 0..1 = lit from inside at night.  M.signMat(texture) makes one for your own canvas.
// Weather and night come from env.js uniforms, nothing is baked. No haze here: scene.fogNode does it.
import * as THREE from 'three/webgpu';
import {Fn,If,attribute,property,uv,float,vec2,vec3,vec4,mix,smoothstep,step,clamp,normalMap,normalWorldGeometry,positionWorld,cameraPosition,cross,dot,max,min,abs,fract,floor,sin,exp,pow,normalize,reflect,sign,select,dFdx,dFdy,fwidth,length,texture,mod} from 'three/tsl';
import {T,L,alb,nrm,nEnc} from './tex.js';
import {U,ENV} from './env.js';
let M=null;
const hash=n=>fract(sin(n.mul(12.9898).add(4.137)).mul(43758.5453));
const is=(a,k)=>step(abs(a.sub(k)),.5);
// What a window sees behind you, painted in: parked cars at the curb, the road, the fronts or trees on the other side, below the roof line; above it the sky comes from the environment.
// Returns occ (0 = sky, 1 = covered) and col (light from that thing, already times occ).
const street=({pw,ng,V,hag,ax})=>{const R=reflect(V.negate(),ng).toVar(),rn=max(dot(R,ng),.05).toVar(),dd=float(21).div(rn).toVar(),day=U.night.oneMinus(),at=d=>{const h=pw.add(R.mul(d));return vec2(mix(h.z,h.x,ax),hag.add(R.y.mul(d)))};
  const h=at(dd).toVar(),hx=h.x,hy=h.y,b=floor(hx.div(13.7)).toVar(),hh=hash(b.add(floor(mix(pw.x,pw.z,ax).div(45)).mul(13))).toVar(),top=hh.mul(hh).mul(9).add(4.2).add(hash(floor(hx.div(3.1)).add(b)).mul(.5));
  const blur=dd.mul(.006).add(.05),wv=abs(sin(hx.mul(.42).add(b))).mul(1.9).add(abs(sin(hx.mul(1.1).add(b.mul(3)))).mul(.6)).add(abs(sin(hx.mul(3.3))).mul(.16)),tree=step(.66,hash(b.add(57))),tp=mix(top,top.mul(.5).add(1.6).add(wv),tree).toVar(),occ=smoothstep(tp.add(blur),tp.sub(blur),hy).mul(smoothstep(400,120,dd)).toVar();
  const sky=vec3(.34,.38,.45),win=smoothstep(.16,.22,abs(fract(hx.div(2.9)).sub(.5))).oneMinus().mul(smoothstep(.2,.26,abs(fract(hy.div(3.4)).sub(.55))).oneMinus()).mul(tree.oneMinus()).toVar(),sunB=clamp(dot(U.sunDir,ng).negate(),0,1).mul(2.1).mul(U.sunCol).add(sky),sunG=clamp(U.sunDir.y,0,1).mul(1.9).mul(U.sunCol).add(sky).toVar();
  const wall=mix(mix(vec3(.21,.12,.085),vec3(.33,.28,.215),hash(b.add(9))),vec3(.075,.10,.04),tree),c=mix(mix(wall,vec3(.07,.085,.10),win).mul(hash(b.add(31)).mul(.6).add(.55)).mul(sunB),mix(vec3(.15,.15,.148),vec3(.75,.78,.82),U.snow).mul(sunG).mul(.8),smoothstep(.12,-.05,hy)).toVar();
  c.assign(c.mul(day.add(.010)).add(vec3(1,.7,.4).mul(win.mul(step(hash(floor(hx.div(2.9)).add(floor(hy.div(3.4)).mul(7))),.35)).mul(U.night).mul(.4))));
  // parked cars, about seven metres in front of the glass
  const k=at(float(7).div(rn)).toVar(),id=floor(k.x.div(6.1)).toVar(),q=vec2(fract(k.x.div(6.1)).sub(.5).mul(6.1).add(hash(id.add(3)).sub(.5).mul(.8)),k.y).toVar(),e=float(.035).div(rn).toVar(),tall=hash(id.add(21)).mul(.42).toVar();
  const x4=q.x.mul(q.x).div(5.1),bt=tall.mul(.45).add(.94).sub(x4.mul(x4).mul(.16)),body=smoothstep(2.28,float(2.28).sub(e),abs(q.x)).mul(smoothstep(bt.add(e),bt.sub(e),q.y)).mul(smoothstep(.24,.30,q.y)).toVar(),ch=tall.add(1.40),cx=abs(q.x.add(.2)),cw=float(1.62).add(tall.mul(.5)).sub(q.y.sub(.9).mul(.85)),cab=smoothstep(cw.add(e),cw.sub(e),cx).mul(smoothstep(ch.add(e),ch.sub(e),q.y)).mul(step(.6,q.y)).toVar();
  const gls=smoothstep(cw.sub(.10).add(e),cw.sub(.10).sub(e),cx).mul(smoothstep(ch.sub(.07).add(e),ch.sub(.07).sub(e),q.y)).mul(smoothstep(bt.add(.02),bt.add(.05),q.y)),wh=smoothstep(.35,.31,length(vec2(abs(q.x).sub(1.42),q.y.sub(.33)))),h1=hash(id.add(77)),paint=mix(mix(vec3(.62,.63,.64),vec3(.025,.026,.03),step(.38,h1)),mix(vec3(.23,.24,.25),mix(vec3(.30,.03,.025),vec3(.04,.09,.22),step(.88,h1)),step(.8,h1)),step(.62,h1));
  const on=step(.34,hash(id.add(5))).mul(smoothstep(60,30,float(7).div(rn))).toVar(),car=max(max(body,cab),wh).mul(on),under=smoothstep(2.2,1.7,abs(q.x)).mul(smoothstep(.30,.22,q.y)).mul(smoothstep(-.5,-.05,q.y)).mul(on).toVar();
  const cc=mix(mix(paint.mul(smoothstep(.2,1,q.y).mul(.8).add(.25)).mul(sunG).add(sky.mul(smoothstep(.72,.9,q.y)).mul(.18)),vec3(.05,.06,.07).add(sky.mul(q.y.sub(.9).mul(.35))),gls.mul(cab)),vec3(.02),wh.mul(gls.oneMinus())).mul(day.add(.012));
  c.assign(mix(c.mul(under.mul(.85).oneMinus()),cc,car));occ.assign(max(occ,car));return{occ,col:c.mul(occ)}};
export function materials(){if(M)return M;const hq=ENV.quality>0;
  const attrs=()=>{const a=attribute('aux','vec4'),raw=a.x.mul(255).add(.5).floor();return{a,lay:mod(raw,64).toVar(),wf:step(63.5,raw),tn:attribute('tint','vec4')}};
  const make=inst=>{const m=new THREE.MeshStandardNodeMaterial();const pE=property('vec3','mE'),pR=property('vec4','mR'),pN=property('vec3','mN'); // mR = rough, metal, normal strength, ao
    m.colorNode=Fn(()=>{const{a,lay,wf,tn}=attrs(),u=uv(),pw=positionWorld,ng=normalWorldGeometry.toVar();const c=vec3(.5).toVar();pE.assign(vec3(0));pR.assign(vec4(.8,0,1,1));pN.assign(vec3(.5,.5,1));
      let tint=tn.rgb.mul(tn.rgb),snowK=a.z;if(inst){const ic=attribute('icol','vec4');tint=tint.mul(mix(vec3(1),ic.rgb,step(.5,a.w)));snowK=snowK.mul(ic.a)}
      const wear=inst?float(0):a.w.mul(wf),glow=tn.a,hag=a.y.mul(12.75).toVar(),up=smoothstep(.55,.85,ng.y).toVar();
      const right=normalize(cross(vec3(0,1,0),ng.add(vec3(1e-4,0,2e-4)))).toVar(),flat=step(.8,abs(ng.y));
      const ax=step(abs(ng.x),abs(ng.z)).toVar(),gp=mix(vec2(mix(pw.z,pw.x,ax),pw.y),pw.xz,flat).toVar();const g2=alb(gp.div(33).add(.37),float(L.grime)).toVar();
      If(lay.equal(float(L.glass)),()=>{
        if(inst){c.assign(vec3(.16,.18,.2).mul(tint));pR.assign(vec4(.06,.5,0,1))}
        else glass({c,pE,pR,a,tint,glow,u,pw,ng,right,hag,g2,ax})
      }).Else(()=>{
        const t=alb(u,lay).toVar(),n=nrm(u,select(lay.lessThan(32),lay,float(L.plain))).toVar(),g1=alb(gp.div(vec2(7.3,8.1)),float(L.grime)).toVar();
        c.assign(t.rgb.mul(mix(vec3(1),tint.mul(2),t.a)));
        // two scales of value drift hide the repeat; a little of the texture's own shadow goes into direct light too
        c.mulAssign(g2.b.sub(.5).mul(.34).add(g1.b.sub(.5).mul(.20)).add(g1.a.sub(.5).mul(.10)).add(1));c.mulAssign(n.a.mul(.4).add(.6));
        const dirt=vec3(.55,.50,.44),wall=up.oneMinus(),porous=smoothstep(.3,.75,n.b).toVar();
        // rain streaks: faint everywhere on masonry, strong where the builder set g.wear (under sills, caps, signs)
        const stk=g1.g.mul(porous.mul(.34).add(wear.mul(1.5))).add(wear.mul(wear).mul(.35).mul(g1.b)).mul(wall);c.assign(mix(c,c.mul(dirt),clamp(stk,0,.85)));
        // splash line and grime at the foot of walls
        const foot=smoothstep(.95,0,hag.add(g1.b.sub(.5).mul(.7))).mul(wall).toVar();c.assign(mix(c,c.mul(vec3(.50,.44,.37)).add(vec3(.018,.014,.010)),foot.mul(g1.a.mul(.5).add(.45)).mul(mix(.35,1,porous))));
        // dust settles on ledges and flat tops
        c.assign(mix(c,c.mul(.6).add(vec3(.060,.054,.044)),up.mul(g1.b).mul(.35)));
        const em=c.mul(glow).mul(mix(float(1.1),float(8),U.night)).toVar();
        // far windows: every whole uv cell is one window, some lit at night
        const wfar=is(lay,L.winfar).mul(t.a.oneMinus()),cell=floor(u),hc=hash(cell.x.mul(3.7).add(cell.y.mul(17.3)).add(floor(a.w.mul(255).add(.5)))),lit=step(hc,.36);em.addAssign(mix(vec3(1,.66,.34),vec3(.8,.86,.9),step(.24,hc)).mul(wfar.mul(lit).mul(U.night).mul(1.1)));
        const rough=n.b.add(g1.b.sub(.5).mul(.12)).toVar();const metal=max(is(lay,L.tread),is(lay,L.tinceiling)).mul(.6).toVar();
        const w=U.wet.mul(mix(float(.45),float(1),up)).toVar();const pud=smoothstep(.55,.72,g2.b.add(g1.b.mul(.25))).mul(up);
        c.mulAssign(mix(float(1),mix(float(.86),float(.56),porous),w));rough.assign(mix(rough,mix(rough.mul(.55),float(.09),pud),w));
        pR.assign(vec4(clamp(rough,.05,1),metal,pud.mul(w).mul(.85).oneMinus(),n.a));pN.assign(nEnc(n));pE.assign(em)});
      // snow: lies on what faces up, clings in the grain, drifts against the foot of walls
      If(U.snow.greaterThan(.5),()=>{const gs=alb(gp.div(3.1),float(L.grime)).toVar();const gl=is(lay,L.glass).oneMinus();const s=smoothstep(.40,.66,ng.y.add(gs.b.sub(.5).mul(.45))),dh=gs.b.mul(gs.b).mul(.42).add(gs.a.mul(.06)).add(.02),dr=smoothstep(dh.add(.035),dh.sub(.03),hag).mul(gl),dust=smoothstep(.62,.8,gs.a.add(g2.b.sub(.5).mul(.5))).mul(smoothstep(-.1,.25,ng.y)).mul(gl).mul(.35);
        const sn=max(max(s,dr),dust).mul(snowK).mul(U.snow).toVar();c.assign(mix(c,vec3(.80,.845,.91).mul(gs.a.mul(.14).add(.91)),sn));pR.assign(vec4(mix(pR.x,float(.68),sn),pR.y.mul(sn.oneMinus()),pR.z.mul(sn.mul(.8).oneMinus()),mix(pR.w,float(1),sn)));pE.mulAssign(sn.oneMinus())});
      return vec4(c,1)})();
    m.roughnessNode=pR.x;m.metalnessNode=pR.y;m.normalNode=normalMap(pN,vec2(pR.z));m.aoNode=pR.w;m.emissiveNode=pE;return m};
  // a window: one box room in true metres behind the pane, curtains or blinds just inside, a street reflected in the glass
  const glass=({c,pE,pR,a,tint,glow,u,pw,ng,right,hag,g2,ax})=>{
    const sd=floor(a.w.mul(255).add(.5)).toVar(),kind=floor(sd.div(32)).toVar(),ha=hash(sd).toVar(),hb=hash(sd.add(71)).toVar(),hd=hash(sd.add(137)).toVar(),he=hash(sd.add(211)).toVar();
    const shop=max(max(is(kind,4),is(kind,5)),is(kind,6)).toVar(),work=max(is(kind,2),is(kind,3)).toVar(),home=max(shop,work).oneMinus();
    const dux=vec2(dFdx(u.x),dFdy(u.x)),dvy=vec2(dFdx(u.y),dFdy(u.y));
    const mu=dot(vec2(dot(dFdx(pw),right),dot(dFdy(pw),right)),dux).div(max(dot(dux,dux),1e-12)).toVar(),mv=dot(vec2(dFdx(pw.y),dFdy(pw.y)),dvy).div(max(dot(dvy,dvy),1e-12)).toVar(); // metres per uv, signed
    const ww=clamp(abs(mu),.3,30).toVar(),wh=clamp(abs(mv),.3,30).toVar(),p=vec2(u.x.sub(.5).mul(ww).mul(sign(mu)),u.y.sub(.5).mul(wh)).toVar(); // metres from the middle of the opening
    const d=pw.sub(cameraPosition).toVar(),V=normalize(d).negate().toVar(),dz=max(dot(d,ng).negate(),length(d).mul(.06)).toVar(),k=vec2(dot(d,right),d.y).div(dz).toVar(); // slope of the eye ray per metre into the room
    const W=max(ww.mul(1.12),mix(ha.mul(1.6).add(3.2),float(6),shop)).toVar(),H=max(wh.add(.35),mix(float(2.75),float(3.3),shop)).toVar(),D=mix(hb.mul(2).add(3.4),float(7),shop).toVar();
    const off=W.sub(ww).mul(.5).mul(hd.mul(1.6).sub(.8)),sill=min(H.sub(wh).sub(.08),mix(float(.85),float(.12),shop)),yf=wh.mul(-.5).sub(sill).toVar(),q=vec2(p.x.add(off),p.y.sub(yf)).toVar(); // q.y = height over the floor
    const ks=sign(k).toVar(),ak=max(abs(k),1e-4),tx=W.mul(.5).sub(q.x.mul(ks.x)).div(ak.x),ty=select(k.y.greaterThan(0),H.sub(q.y),q.y).div(ak.y),tt=min(min(tx,ty),D).toVar();
    const X=q.x.add(k.x.mul(tt)).div(W.mul(.5)),Y=q.y.add(k.y.mul(tt)).div(H).mul(2).sub(1),Z=tt.div(D).toVar(),ps=Z.add(1).reciprocal(),fl=step(.5,he).mul(2).sub(1);
    const gx=dFdx(u).mul(.62),gy=dFdy(u).mul(.62),ru=vec2(X.mul(fl),Y).mul(ps).mul(.496).add(.5),room=texture(T.alb,ru).depth(kind.add(32).toInt()).grad(gx,gy).rgb.toVar();
    // curtains (home), roller or slat blinds (home and work), nothing in shops
    const fp=max(fwidth(p.y),fwidth(p.x)).toVar(),cp=p.add(k.mul(.10)).toVar(),e=ww.mul(.5).sub(abs(cp.x)).toVar(),wob=sin(cp.x.mul(43).add(ha.mul(20)).add(sin(cp.y.mul(1.7).add(hb.mul(9))).mul(1.1))).mul(smoothstep(.05,.012,fp)).toVar();
    const cw=ww.mul(mix(float(.10),float(.30),hb.mul(hb))).add(.05).add(sin(cp.y.mul(2.1).add(hd.mul(7))).mul(.02)).add(wob.mul(.012)),hasC=home.mul(step(.22,ha)),shut=home.mul(step(.86,he));
    const cur=max(smoothstep(-.012,.012,cw.sub(e)).mul(hasC),shut).toVar(),bh=mix(wh.mul(mix(float(-.35),float(.42),hd)),wh.mul(mix(float(-.5),float(.5),hd)),work),hasB=max(home.mul(step(.55,hb)).mul(step(ha,.22)),work.mul(step(.38,hb))),slat=mix(float(.8),smoothstep(.2,.42,abs(fract(cp.y.mul(26)).sub(.5))).mul(.75).add(.25),smoothstep(.016,.006,fp));
    const bl=smoothstep(bh.sub(.006),bh.add(.006),cp.y).mul(hasB).mul(mix(float(.96),slat,step(.5,ha.mul(7.3).fract()))).toVar(),cov=max(cur,bl).mul(shop.oneMinus()).mul(a.z.oneMinus().mul(step(.004,a.z)).mul(.8).oneMinus()).toVar();
    const cloth=mix(mix(vec3(.62,.56,.46),vec3(.42,.44,.46),step(.5,hd)),mix(vec3(.30,.20,.15),vec3(.66,.65,.62),step(.35,hd)),step(.6,he)).mul(wob.mul(.22).add(.82)),cc=mix(vec3(.66,.64,.59),cloth,cur).toVar();
    // light: by day the room gets what falls through the window; at night some rooms are on
    const lit=clamp(step(he.mul(.83).add(hd.mul(.17)),mix(mix(float(.40),float(.34),work),float(.8),shop)).add(glow.mul(1.5)),0,1).toVar(),warm=mix(mix(vec3(1,.67,.38),vec3(1,.80,.58),ha),vec3(.86,.93,1),work.mul(step(.3,ha))).toVar();
    const day=U.night.oneMinus(),inside=mix(vec3(dot(room,vec3(.3,.59,.11))),room,.55).mul(mix(vec3(1),warm,.25)),near=exp(Z.mul(-1.5));
    const lum=day.mul(near.mul(.16).add(.05).add(max(glow,shop.mul(.45)).mul(.22))),nt=U.night.mul(lit).mul(mix(float(1.15),float(1.7),shop)).add(U.night.mul(.006));
    const em=inside.mul(lum).add(room.mul(warm).mul(nt)).mul(tint).toVar();em.assign(mix(em,cc.mul(warm).mul(U.night.mul(lit).mul(.55)).add(cc.mul(day.mul(.02))),cov));
    // reflection: sky from the environment, the other side of the street painted in below the roof line
    const nv=clamp(dot(V,ng),0,1),mir=a.z.oneMinus().mul(step(.004,a.z)).toVar(),F=mix(mix(float(.10),float(.34),mir),float(1),pow(nv.oneMinus(),5)).toVar(),occ=float(0).toVar();
    if(hq){const r=street({pw,ng,V,hag,ax});occ.assign(r.occ);em.assign(em.mul(F.mul(.8).oneMinus()).add(r.col.mul(F)))}
    const dust=g2.b.mul(.05).add(.02).add(smoothstep(.06,.0,min(min(u.x,u.x.oneMinus()).mul(ww),min(u.y,u.y.oneMinus()).mul(wh))).mul(.05));
    c.assign(mix(mix(vec3(.095,.10,.105),vec3(.42,.44,.46).mul(tint),mir),cc.mul(.52),cov).add(dust.mul(.25)));
    pE.assign(em);pR.assign(vec4(g2.a.mul(.03).add(.035),mix(float(.94),float(.10),cov),0,max(occ.mul(.97).oneMinus(),cov.mul(.8))))};
  // shop glass you can look through: reflection = sky + the painted street; a little is lost in the glass by day, so rooms sit back as they do in life
  const clear=()=>{const m=new THREE.MeshStandardNodeMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide});const pE=property('vec3','gE'),pR=property('vec3','gR');
    m.colorNode=Fn(()=>{const pw=positionWorld,V=normalize(cameraPosition.sub(pw)).toVar(),n0=normalWorldGeometry,ng=n0.mul(sign(dot(V,n0))).toVar(),front=step(0,dot(V,n0)),nv=clamp(dot(V,ng),0,1),a=attribute('aux','vec4'),tn=attribute('tint','vec4'),ax=step(abs(ng.x),abs(ng.z)).toVar(),g=alb(vec2(mix(pw.z,pw.x,ax),pw.y).div(5),float(L.grime)).toVar();
      const F=mix(float(.13),float(1),pow(nv.oneMinus(),5)).toVar(),dirt=g.g.mul(.05).add(g.b.mul(.02)).toVar(),A=F.oneMinus().mul(mix(float(.80),float(.95),U.night)).oneMinus().add(dirt).clamp(0,1).toVar(),k=F.div(A).toVar(),occ=float(0).toVar();pE.assign(vec3(0));
      if(hq)If(front.greaterThan(.5),()=>{const r=street({pw,ng,V,hag:a.y.mul(12.75),ax});occ.assign(r.occ);pE.assign(r.col.mul(k))});
      pR.assign(vec3(A,occ.mul(.98).oneMinus(),g.a.mul(.03).add(.03)));return vec4(mix(vec3(1),tn.rgb.mul(tn.rgb),.4).mul(k).add(dirt.mul(.2)),1)})();
    m.metalnessNode=float(1);m.opacityNode=pR.x;m.aoNode=pR.y;m.roughnessNode=pR.z;m.emissiveNode=pE;return m};
  const emit=()=>{const m=new THREE.MeshStandardNodeMaterial({roughness:.35});const tn=attribute('tint','vec4'),a=attribute('aux','vec4'),col=tn.rgb.mul(tn.rgb),on=max(U.night,step(.5,a.w));m.colorNode=col.mul(.35).add(.12);m.emissiveNode=col.mul(tn.a).mul(on).mul(mix(float(3.2),float(9),U.night));return m};
  const signMat=(tex,o={})=>{const m=new THREE.MeshStandardNodeMaterial({transparent:!!o.transparent,alphaTest:o.transparent?0:.4});const tn=attribute('tint','vec4'),a=attribute('aux','vec4'),t=texture(tex,uv()),pw=positionWorld,g=alb(vec2(pw.x.add(pw.z),pw.y).div(6),float(L.grime)),sn=smoothstep(.5,.75,normalWorldGeometry.y).mul(U.snow).mul(a.z);
    const c=t.rgb.mul(tn.rgb.mul(tn.rgb)).mul(g.b.mul(.14).add(.92)).mul(g.g.mul(.18).oneMinus());m.colorNode=vec4(mix(c,vec3(.8,.845,.91),sn),t.a);m.roughnessNode=mix(g.b.mul(.15).add(.38),float(.2),U.wet.mul(.6));m.emissiveNode=c.mul(tn.a).mul(mix(float(.25),float(2.6),U.night)).mul(sn.oneMinus());return m};
  M={arch:make(false),inst:make(true),glassClear:clear(),emit:emit(),atlas:new Atlas(ENV.quality?4096:2048,ENV.quality?4096:2048),signMat,sign:null,hash,is};M.sign=signMat(M.atlas.texture);return M}
/** shelf-packed canvas for sign faces. add() returns the uv rectangle; call before or after the first frame. */
export class Atlas{constructor(w,h){const c=this.canvas=document.createElement('canvas');c.width=w;c.height=h;this.ctx=c.getContext('2d');const t=this.texture=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;this.x=this.y=this.row=0;this.k=w/4096}
  add(w,h,draw){const P=6;w=Math.ceil(w*this.k);h=Math.ceil(h*this.k);const c=this.canvas;if(this.x+w+P*2>c.width){this.x=0;this.y+=this.row;this.row=0}if(this.y+h+P*2>c.height){console.warn('sign atlas full');return{u0:0,v0:0,u1:.001,v1:.001}}const x=this.x+P,y=this.y+P,g=this.ctx;g.save();g.beginPath();g.rect(x-P/2,y-P/2,w+P,h+P);g.clip();g.translate(x,y);draw(g,w,h);g.restore();this.x+=w+P*2;this.row=Math.max(this.row,h+P*2);this.texture.needsUpdate=true;return{u0:x/c.width,v0:1-(y+h)/c.height,u1:(x+w)/c.width,v1:1-y/c.height}}}
