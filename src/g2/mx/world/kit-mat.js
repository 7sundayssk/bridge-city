// Shared TSL materials for the venue kit.
import * as THREE from 'three/webgpu';
import {positionPrevious,attribute,uniform,texture,uv,vec2,vec3,float,mix,smoothstep,sin,cos,abs,fract,floor,step,max,min,pow,clamp,normalize,cross,dot,sign,positionLocal,positionGeometry,normalLocal,normalGeometry,positionView,positionWorld,normalView,normalWorld,normalWorldGeometry,faceDirection,dFdx,dFdy,fwidth,mx_noise_float,mx_worley_noise_float,Fn,varying,cameraPosition,cameraViewMatrix,cameraProjectionMatrix,transformNormalToView,positionViewDirection,vec4,mrt} from 'three/tsl';
export const bump=(h,k=1,N=normalView)=>Fn(()=>{const sx=dFdx(positionView),sy=dFdy(positionView),n=N.toVar(),r1=cross(sy,n),r2=cross(n,sx),d=dot(sx,r1).mul(faceDirection).toVar(),hv=h.mul(k).toVar(),g=sign(d).mul(dFdx(hv).mul(r1).add(dFdy(hv).mul(r2)));return normalize(abs(d).mul(n).sub(g))})();
export function materials(kit){const W=kit.season==='winter'?1:0,T=kit.uTime,U={};
 const aC=attribute('aCol','vec3'),aM=attribute('aMat','vec4');
 // ---- hard: steel, alloy, paint, wood, plastic, glass, straw. pattern id in aMat.z
 {const m=new THREE.MeshStandardNodeMaterial();const pw=positionWorld,q=uv();const n1=mx_noise_float(pw.mul(1.3)),n2=mx_noise_float(pw.mul(9.7)),id=aM.z,is=k=>step(k-.5,id).mul(step(id,k+.5));
  const wood=is(1),tread=is(2),perf=is(3),straw=is(4);
  const fw=fwidth(q.y).mul(28),rib=sin(q.y.mul(157)).mul(.5).add(.5),ribF=float(1).sub(smoothstep(.4,2.2,fwidth(q.y.mul(157))));
  const gr=mx_noise_float(vec3(q.x.mul(26),q.y.mul(1.6),floor(pw.x.add(pw.z)).mul(3.1))),gr2=mx_noise_float(vec3(q.x.mul(7),q.y.mul(.9),2.3));
  const dots=vec2(fract(q.x.mul(40)),fract(q.y.mul(40))).sub(.5).length(),pf=float(1).sub(smoothstep(.3,1.4,fwidth(q.x.mul(40)).add(fwidth(q.y.mul(40)))));
  const st=mx_noise_float(vec3(pw.x.mul(22),pw.y.mul(70),pw.z.mul(22)));
  let c=aC.mul(float(.90).add(n1.mul(.12)).add(n2.mul(.06)));
  c=c.mul(mix(float(1),float(.86).add(gr.mul(.28)).add(gr2.mul(.22)),wood));
  c=c.mul(mix(float(1),mix(float(.8),float(.62).add(rib.mul(.45)),ribF),tread));
  c=c.mul(mix(float(1),mix(float(.55),mix(float(.12),float(1),smoothstep(.24,.36,dots)),pf),perf));
  c=c.mul(mix(float(1),float(.72).add(st.mul(.55)),straw));
  // grime collecting in recesses and on metal, never uniform
  const grime=smoothstep(.15,.75,n1.add(n2.mul(.5))).mul(.35);c=mix(c,vec3(.085,.075,.065),grime.mul(float(1).sub(step(.01,aM.w))).mul(W?.45:.8));
  const up=normalWorldGeometry.y;const sn=W?smoothstep(.62,.86,up.add(n1.mul(.22)).add(n2.mul(.10))).mul(float(1).sub(step(.01,aM.w))).mul(smoothstep(-.35,.15,n1.add(n2.mul(.35)))).mul(float(1).sub(tread.mul(.55))):float(0);
  m.colorNode=mix(c,vec3(.80,.86,.94),sn);m.metalnessNode=aM.x.mul(float(1).sub(sn)).mul(float(1).sub(grime.mul(.5)));m.roughnessNode=clamp(mix(aM.y.add(n2.mul(.10)).add(grime.mul(.35)),float(.85),sn),.04,1);
  const h=n2.mul(.0012).add(rib.mul(tread).mul(ribF).mul(.003)).add(gr.mul(wood).mul(.0012)).add(st.mul(straw).mul(.02)).add(sn.mul(.012));m.normalNode=bump(h);
  m.emissiveNode=aC.mul(aM.w).mul(kit.uLamp);U.hard=m}
 // ---- print: vinyl and cloth. aMat = (wave amplitude 0 fixed .. 1 free, metres from fixed edge, phase, height above ground)
 {const mk=map=>{const m=new THREE.MeshPhysicalNodeMaterial({side:THREE.FrontSide,specularIntensity:.4});const amp=aM.x,s=aM.y,ph=aM.z;
   const wave=Fn(()=>{const a=s.mul(5.2).sub(T.mul(6.4)).add(ph.mul(6.28)),b=s.mul(2.3).sub(T.mul(3.7)).add(ph.mul(11)).add(positionGeometry.y.mul(1.9));const gust=sin(T.mul(.6).add(ph.mul(5))).mul(.3).add(.8);const e=smoothstep(0,.45,s);const d=sin(a).mul(.075).add(sin(b).mul(.13)).mul(e).mul(amp).mul(gust);const dd=cos(a).mul(.39).add(cos(b).mul(.30)).mul(e).mul(amp).mul(gust);return vec2(d,dd)})();
   // cloth stores the front-face normal for both layers, so displacement direction = layer normal * side sign held in the sign of aMat.w
   const sd=sign(aM.w);const nl=normalGeometry,tg=normalize(vec3(nl.z,0,nl.x.negate()));
   m.positionNode=Fn(()=>{const P=positionGeometry.add(nl.mul(wave.x).mul(sd)).toVar();positionPrevious.assign(P);return P})(); // TRAA smears moving cloth without positionPrevious
   const vn=varying(normalize(nl.sub(tg.mul(wave.y))),'vPrintN');const N0=normalize(cameraViewMatrix.transformDirection(vn));
   const pw=positionWorld,hg=abs(aM.w);const n1=mx_noise_float(pw.mul(vec3(2.1,.9,2.1))),n2=mx_noise_float(pw.mul(vec3(9,5,9))),n3=mx_noise_float(pw.mul(1.1));
   m.normalNode=bump(n1.mul(.030).add(n2.mul(.0045)),1,N0);
   let c=map.rgb.mul(aC);const n4=mx_noise_float(pw.mul(vec3(34,21,34)));const sp=smoothstep(.42,.0,hg.sub(n1.mul(.10)).sub(n2.mul(.07)));c=c.mul(float(.92).add(n3.mul(.10)));c=mix(c,W?vec3(.74,.80,.88):vec3(.16,.115,.075),smoothstep(.0,.14,sp.add(n4.mul(.42)).add(n2.mul(.30)).sub(.72)).mul(W?.85:.6));
   m.colorNode=c;m.roughnessNode=mix(float(.40),float(.62),n3.mul(.5).add(.5));m.metalnessNode=float(0);
   // thin cloth lets a little sun through
   m.emissiveNode=c.mul(kit.uThin);return m};
  U.print=mk(texture(kit.atlas,uv()));U.sign=mk(texture(kit.signs.t,uv()))}
 // ---- built-up snow / dirt round bases
 {const m=new THREE.MeshStandardNodeMaterial();const pw=positionWorld,n1=mx_noise_float(pw.mul(1.9)),n2=mx_noise_float(pw.mul(7)),n3=mx_noise_float(pw.mul(31));
  if(W){m.colorNode=mix(vec3(.66,.73,.83),vec3(.88,.91,.95),n1.mul(.5).add(.55)).mul(float(.97).add(n2.mul(.05)));m.roughnessNode=float(.82).add(n3.mul(.1));m.normalNode=bump(n2.mul(.028).add(n3.mul(.007)).add(n1.mul(.05)))}
  else{const st=mx_worley_noise_float(pw.mul(11));m.colorNode=mix(vec3(.105,.072,.045),vec3(.24,.175,.115),n1.mul(.5).add(.5)).mul(float(.72).add(n2.mul(.22)).add(st.mul(.4)));m.roughnessNode=float(.95);m.normalNode=bump(n2.mul(.03).add(st.mul(-.03)).add(n3.mul(.008)))}
  U.mound=m}
 // ---- LED wall
 {const m=new THREE.MeshBasicNodeMaterial();const q=uv(),R=vec2(320,180);const px=q.mul(R),f=fract(px).sub(.5);const fw=fwidth(px.x).add(fwidth(px.y));const near=float(1).sub(smoothstep(.35,1.1,fw));
  const tx=texture(kit.led,mix(q,floor(px).add(.5).div(R),near));const sub=f.x.mul(3).add(1.5);const r=smoothstep(.55,.25,abs(sub.sub(.5))),g=smoothstep(.55,.25,abs(sub.sub(1.5))),b=smoothstep(.55,.25,abs(sub.sub(2.5)));const dot3=vec3(r,g,b).mul(smoothstep(.48,.34,abs(f.y))).mul(3.4);
  const cab=fract(q.mul(vec2(8,4.5))),seam=min(smoothstep(0,.012,cab.x),smoothstep(0,.012,cab.y)).mul(.18).add(.82);
  m.colorNode=tx.rgb.mul(mix(vec3(1),dot3,near)).mul(seam).mul(kit.uLed).add(vec3(.006,.007,.009));U.led=m}
 // ---- lamp glow billboards: position = centre, uv = corner, aMat.x size
 {const m=new THREE.MeshBasicNodeMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});const c=uv().sub(.5).mul(2);
  m.vertexNode=Fn(()=>{const v=cameraViewMatrix.mul(vec4(positionGeometry,1)).toVar();const face=smoothstep(-.05,.45,dot(normalize(cameraPosition.sub(positionGeometry)),normalGeometry));const s=aM.x.mul(face);return cameraProjectionMatrix.mul(vec4(v.xy.add(c.mul(s)),v.z.add(s.mul(.35)),1))})();
  const d=c.length(),core=pow(max(float(0),float(1).sub(d)),4).mul(.8).add(smoothstep(.9,0,d.mul(1)).mul(.05)),streak=smoothstep(.05,0,abs(c.y)).mul(pow(max(float(0),float(1).sub(abs(c.x))),3)).mul(.25);
  m.colorNode=aC.mul(core.add(streak)).mul(kit.uGlow);m.opacityNode=float(1);/* AO reads the normal target, which cannot be blended: write the lamp's own facing */m.mrtNode=mrt({normal:normalize(cameraViewMatrix.transformDirection(varying(normalGeometry,'vGlowN')))});U.glow=m}
 // ---- invisible low-poly stand-ins that only cast shadows, so distant structures still shade the ground for almost nothing
 U.shade=new THREE.MeshBasicNodeMaterial({colorWrite:false,depthWrite:false,side:THREE.DoubleSide});
 return U}
