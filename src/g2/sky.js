// Sky, clouds, sun or moon, haze, environment light, night floodlights.
// sky(world) sets world.skyMesh, world.env, ctx.sun, scene.fogNode, scene.environment and the engine look.
// Time of day: ctx.tod = 'day' | 'golden' | 'night' (or ?tod= in the address). Read once per sky(world) call.
import * as THREE from 'three/webgpu';
import {Fn,If,Loop,Break,output,positionWorld,positionLocal,cameraPosition,vec2,vec3,vec4,float,int,mix,smoothstep,mx_noise_float,time,uv,uniform,texture,abs,max,min,pow,clamp,dot,normalize,fract,floor,sin,exp,length,asin,acos,atan,sqrt,step,hash,screenCoordinate,interleavedGradientNoise} from 'three/tsl';
const RAD=Math.PI/180,C=(r,g,b)=>new THREE.Color(r,g,b);
// el/az: key light. I: key strength. env: ambient strength. sky: sky brightness. cover: cumulus amount. fog: extinction per metre, H fog height
const LOOK={
 golden:{winter:{el:11,az:30,I:10.5,glow:[1.12,.92,.93],tint:[1,.80,.58],env:.52,sky:1,cover:.24,cirrus:.8,alto:.5,fog:1.7e-4,H:150,mist:3.2e-4,exposure:.80,contrast:1.07,sat:1.05,lo:[.90,.98,1.14],hi:[1.02,1.0,.97],bloom:.07,bloomT:2.6,shaft:.38,flare:1,key:.34},
         summer:{el:11.5,az:-62,I:11,glow:[1.18,.92,.86],tint:[1,.75,.48],env:.58,sky:1,cover:.27,cirrus:.9,alto:.5,fog:1.5e-4,H:170,mist:2.2e-4,exposure:.92,contrast:1.06,sat:1.03,lo:[.93,.99,1.10],hi:[1.03,1.0,.95],bloom:.07,bloomT:2.6,shaft:.40,flare:1,key:.26}},
 day:{winter:{el:27,az:30,I:7.6,tint:[1,.90,.76],env:.52,sky:1,cover:.27,cirrus:.6,alto:.2,fog:1.1e-4,H:160,mist:1e-4,exposure:.70,contrast:1.07,sat:1.05,lo:[.93,.99,1.10],hi:[1.03,1.0,.97],bloom:.06,bloomT:3,shaft:.35,flare:.7,key:.42},
      summer:{el:46,az:-62,I:7.8,tint:[1,.92,.80],env:.62,sky:1,cover:.30,cirrus:.5,alto:.15,fog:1.0e-4,H:200,mist:0,exposure:.84,contrast:1.06,sat:1.03,lo:[.95,1.0,1.08],hi:[1.03,1.0,.96],bloom:.06,bloomT:3,shaft:.35,flare:.6,key:.30}},
 night:{winter:{el:34,az:30,I:.62,tint:[.50,.68,1],env:1.0,sky:1,cover:.06,cirrus:.35,alto:.25,fog:1.6e-4,H:120,mist:3e-4,exposure:1.25,contrast:1.08,sat:1.10,lo:[.86,.97,1.20],hi:[1.04,1.0,.95],bloom:.16,bloomT:1.5,shaft:0,flare:0,key:.16,aurora:1},
        summer:{el:34,az:-62,I:.72,tint:[.52,.69,1],env:1.6,sky:1,cover:.09,cirrus:.35,alto:.25,fog:1.4e-4,H:140,mist:2.5e-4,exposure:1.38,contrast:1.07,sat:1.08,lo:[.88,.97,1.17],hi:[1.05,1.0,.94],bloom:.16,bloomT:1.5,shaft:0,flare:0,key:.14,aurora:.45}}};
export const TODS=Object.keys(LOOK);

// ---------- clear-air scattering, worked out once on the CPU into two small tables (Rayleigh + multiple, Mie)
const RG=6360,RT=6460,RAY=[5.802e-3,13.558e-3,33.1e-3],OZ=[.65e-3,1.881e-3,.085e-3],NU=48,NV=64;
function atmosphere(el,E,turb){
  const NM=96,NH=32,T=new Float32Array(NM*NH*3),mS=3.996e-3*turb,mE=4.44e-3*turb;
  for(let j=0;j<NH;j++)for(let i=0;i<NM;i++){const r=RG+.01+100*(j/(NH-1))**2,mu=-.25+1.25*i/(NM-1);const o=(j*NM+i)*3;const disc=r*r*(mu*mu-1)+RG*RG;if(mu<0&&disc>0)continue;const L=-r*mu+Math.sqrt(r*r*(mu*mu-1)+RT*RT);let a=0,b=0,c=0;for(let k=0;k<24;k++){const t=(k+.5)/24*L,h=Math.sqrt(r*r+t*t+2*r*mu*t)-RG,d=L/24;a+=Math.exp(-h/8)*d;b+=Math.exp(-h/1.2)*d;c+=Math.max(0,1-Math.abs(h-25)/15)*d}for(let q=0;q<3;q++)T[o+q]=Math.exp(-(RAY[q]*a+mE*b+OZ[q]*c))}
  const tr=(h,mu,q)=>{const x=cl((mu+.25)/1.25)*(NM-1),y=Math.sqrt(cl(h/100))*(NH-1),i=Math.min(NM-2,x|0),j=Math.min(NH-2,y|0),f=x-i,g=y-j,o=(j*NM+i)*3+q;return(T[o]*(1-f)+T[o+3]*f)*(1-g)+(T[o+NM*3]*(1-f)+T[o+NM*3+3]*f)*g};
  const A=new Float32Array(NU*NV*3),B=new Float32Array(NU*NV*3),sx=Math.cos(el),sy=Math.sin(el);
  for(let j=0;j<NV;j++)for(let i=0;i<NU;i++){const e=(j/(NV-1))**2*Math.PI/2,az=i/(NU-1)*Math.PI,dx=Math.cos(e)*Math.cos(az),dy=Math.sin(e),r0=RG+.3,L=-r0*dy+Math.sqrt(r0*r0*(dy*dy-1)+RT*RT),o=(j*NU+i)*3;const od=[0,0,0];let pt=0;for(let k=0;k<30;k++){const t=((k+.5)/30)**2*L,t1=((k+1)/30)**2*L,ds=t1-pt;pt=t1;const X=dx*t,Y=r0+dy*t,Z2=(Math.cos(e)*Math.sin(az)*t)**2,r=Math.sqrt(X*X+Y*Y+Z2),h=r-RG,ms=(X*sx+Y*sy)/r,dr=Math.exp(-h/8),dm=Math.exp(-h/1.2),dz=Math.max(0,1-Math.abs(h-25)/15);
      for(let q=0;q<3;q++){const s=RAY[q]*dr,m=mS*dm,x=s+mE*dm+OZ[q]*dz,tv=Math.exp(-(od[q]+x*ds*.5));od[q]+=x*ds;const S=tr(h,ms,q);A[o+q]+=tv*ds*E*(s*S+(s+m)*.75*(tr(h,ms*.6+.32,q)*.42));B[o+q]+=tv*ds*E*m*S}}}
  return{A,B,sun:h=>[0,1,2].map(q=>tr(h,sy,q))}}
const cl=v=>v<0?0:v>1?1:v;
const table=a=>{const d=new Uint16Array(NU*NV*4);for(let i=0;i<NU*NV;i++){for(let q=0;q<3;q++)d[i*4+q]=THREE.DataUtils.toHalfFloat(a[i*3+q]);d[i*4+3]=15360}const t=new THREE.DataTexture(d,NU,NV,THREE.RGBAFormat,THREE.HalfFloatType);t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t};
const hgJ=(m,g)=>(1-g*g)/(4*Math.PI*Math.pow(1+g*g-2*g*m,1.5)),rayJ=m=>.0596831*(1+m*m);
const hg=(m,g)=>float((1-g*g)/(4*Math.PI)).div(pow(max(float(1+g*g).sub(m.mul(2*g)),1e-3),1.5));

let cur=null; // what the last sky() made, so a season or time change frees it
export function sky(world){
  const ctx=world.ctx,{scene,renderer,engine}=ctx,W=world.winter,Q=ctx.quality??2;let tod=ctx.tod||new URLSearchParams(location.search).get('tod')||'golden';if(!LOOK[tod])tod='golden';ctx.tod=tod;
  const N=tod==='night',K=LOOK[tod][W?'winter':'summer'];cur?.free();const own=[];cur={free:()=>own.forEach(o=>o.dispose())};
  const s=ctx.sun=new THREE.Vector3().setFromSphericalCoords(1,(90-K.el)*RAD,K.az*RAD),S=vec3(s.x,s.y,s.z),sl=Math.hypot(s.x,s.z),SH=vec2(s.x/sl,s.z/sl);
  // --- air
  const at=atmosphere(K.el*RAD,N?.42:18,W?.7:1.1);const st=at.sun(2),sm=Math.max(...st);
  const key=C(...K.tint);// key light colour: art-directed, close to the real transmitted colour
  if(N)for(let i=0;i<NU*NV;i++){const l=at.A[i*3]*.3+at.A[i*3+1]*.6+at.A[i*3+2]*.1;at.A[i*3]=l*.34+.018;at.A[i*3+1]=l*.62+.052;at.A[i*3+2]=l*1.5+.17;for(let q=0;q<3;q++)at.B[i*3+q]*=.5}
  if(K.glow)for(let i=0;i<NU*NV;i++){const l=(at.B[i*3]+at.B[i*3+1]+at.B[i*3+2])/3*1.15;for(let q=0;q<3;q++){at.B[i*3+q]=at.B[i*3+q]*.35+l*.65*[1.35,.80,.42][q];at.A[i*3+q]*=1+(K.glow[q]-1)*Math.exp(-Math.floor(i/NU)/18)}}
  const tA=table(at.A),tB=table(at.B);own.push(tA,tB);
  const skyL=d=>{const e=asin(clamp(d.y,0,1)).div(Math.PI/2),h=normalize(d.xz.add(vec2(1e-5,0))),u=acos(clamp(dot(h,SH),-1,1)).div(Math.PI),q=vec2(u.mul((NU-1)/NU).add(.5/NU),sqrt(e).mul((NV-1)/NV).add(.5/NV)),m=dot(d,S);return texture(tA,q).rgb.mul(m.mul(m).add(1).mul(.0596831)).add(texture(tB,q).rgb.mul(min(hg(m,.76),.8).mul(.55)))};
  // CPU copy of the same function for haze and ambient colours
  const skyJ=(e,az)=>{const j=Math.round(Math.sqrt(e/(Math.PI/2))*(NV-1)),i=Math.round(az/Math.PI*(NU-1)),o=(j*NU+i)*3,m=Math.cos(e)*Math.cos(az)*Math.cos(K.el*RAD)+Math.sin(e)*s.y;return[0,1,2].map(q=>at.A[o+q]*rayJ(m)+at.B[o+q]*Math.min(hgJ(m,.76),.8)*.55)};
  const avg=[0,0,0];let aw=0;for(let j=0;j<12;j++)for(let i=0;i<12;i++){const e=(j+.5)/12*Math.PI/2,w=Math.cos(e)*Math.sin(e),c=skyJ(e,(i+.5)/12*Math.PI);aw+=w;for(let q=0;q<3;q++)avg[q]+=Math.min(c[q],4)*w}for(let q=0;q<3;q++)avg[q]/=aw;
  const hz=(az,k)=>{const c=skyJ(4*RAD,az),b=skyJ(9*RAD,az);return vec3(...c.map((v,q)=>(v*.55+b[q]*.45)*k))};
  const fA=hz(Math.PI,.92),fS=hz(Math.PI/2,.90),fT=hz(48*RAD,.82),fM=vec3(...[0,1,2].map(q=>K.I*K.tint[q]*(N?.01:.055)));
  const hazeCol=(d,g=float(1))=>{const m=dot(normalize(d.xz.add(vec2(1e-5,0))),SH);return mix(mix(fA,fS,smoothstep(-1,0,m)),fT,smoothstep(0,.8,m)).add(fM.mul(min(hg(dot(d,S),.62),.45).mul(4).mul(g)))};
  // --- clouds, ray-marched once into a dome picture
  // a small quick picture first, then the sharp one a few tiles per frame so no single GPU job is ever long
  const pic=(w,h)=>{const rt=new THREE.RenderTarget(w,h,{type:THREE.HalfFloatType,depthBuffer:false});rt.texture.wrapS=THREE.RepeatWrapping;rt.texture.minFilter=rt.texture.magFilter=THREE.LinearFilter;own.push(rt);return rt};
  const rt=pic(768,192),big=pic([1280,2560,3584][Q],[320,640,896][Q]),cm=clouds({K,N,S,Q,skyL,sun:C(...[0,1,2].map(q=>N?K.tint[q]*K.I*1.1:(st[q]/sm*.5+K.tint[q]*.5)*K.I)),amb:C(...avg),base:W?1.15:1.35,top:W?2.7:3.6});own.push(cm.lo,cm.hi);tile(renderer,rt,cm.lo,4,4,0,16);const cT=texture(rt.texture);
  // the aurora is painted into its own small picture, a sixth of it per frame, so its cost does not grow with the screen
  const domeUV=d=>vec2(atan(d.z,d.x).div(Math.PI*2).add(.5),pow(asin(clamp(d.y,0,1)).div(Math.PI/2),1/1.5));let ar=null,am=null,aT=null;
  if(K.aurora){ar=pic([512,1024,1536][Q],[128,192,256][Q]);aT=uniform(12);am=new THREE.NodeMaterial();const q=uv(),az=q.x.sub(.5).mul(Math.PI*2),el=pow(q.y,1.5).mul(Math.PI/2),ce=el.cos();am.fragmentNode=vec4(aurora(vec3(ce.mul(az.cos()),el.sin(),ce.mul(az.sin())),Q,aT),1);own.push(am);tile(renderer,ar,am,6,1,0,6)}
  // --- dome
  const dome=(env)=>{const m=new THREE.MeshBasicNodeMaterial({side:THREE.BackSide,depthWrite:false,fog:false});
    m.colorNode=Fn(()=>{const d=normalize(positionLocal).toVar(),up=max(d.y,0),mu=dot(d,S).toVar();const c=skyL(vec3(d.x,up,d.z)).toVar();
      if(!env){if(N){c.addAssign(stars(d));
          const q=d.sub(S.mul(mu)),r=length(q).div(.0135),disc=smoothstep(1,.93,r).mul(step(0,mu)),mare=mx_noise_float(q.mul(170)).mul(.5).add(mx_noise_float(q.mul(420)).mul(.25));If(r.lessThan(1.05),()=>{c.assign(mix(c,vec3(2.3,2.45,2.7).mul(float(.82).add(mare.mul(.5))),disc))});c.addAssign(vec3(.35,.5,.8).mul(exp(r.mul(-.42)).mul(.35)))}
        else{const r=acos(clamp(mu,-1,1)).div(.0088);c.addAssign(vec3(...K.tint).mul(smoothstep(1.12,.9,r).mul(70)))}}
      if(K.aurora)c.addAssign(texture(ar.texture).sample(domeUV(d)).rgb.mul(K.aurora));
      // two copies of the cloud picture slide along the cloud deck and cross-fade, so the clouds drift without re-marching
      const cs=(o)=>{const p=d.xz.div(up.add(.10)).add(o),y=up.div(up.add(.10)),l=length(vec3(p.x,y,p.y)),k=normalize(vec3(p.x,float(1).mul(y),p.y)),e=asin(clamp(k.y,0,1)).div(Math.PI/2);return cT.sample(vec2(atan(k.z,k.x).div(Math.PI*2).add(.5),pow(e,1/1.5)))};
      const T=env?null:time.div(150),wnd=vec2(.022,.010);let q;if(env||!Q)q=(env?texture(rt.texture):cT).sample(vec2(atan(d.z,d.x).div(Math.PI*2).add(.5),pow(asin(up).div(Math.PI/2),1/1.5)));else{const a=fract(T),b=fract(T.add(.5)),w=abs(a.mul(2).sub(1));q=mix(cs(wnd.mul(a.sub(.5))),cs(wnd.mul(b.sub(.5))),w)}
      c.assign(c.mul(q.a).add(q.rgb));
      // haze band sitting on the horizon; below it, only haze
      const e=d.y.max(0);c.assign(mix(c,hazeCol(d),exp(e.mul(-22)).mul(N?.55:.72).max(step(d.y,0))));
      return env?min(c,vec3(5)).mul(N?vec3(1):vec3(.80,.97,1.28)):c})();
    const g=new THREE.SphereGeometry(1,48,32);const k=new THREE.Mesh(g,m);k.scale.setScalar(7000);k.frustumCulled=false;k.renderOrder=900;own.push(g,m);return k};
  // --- light from the sky and the lit ground
  const es=new THREE.Scene();es.add(dome(true));const E=K.I*s.y,al=W?[.80,.83,.88]:[.17,.17,.085];
  const gg=new THREE.CircleGeometry(6000,40).rotateX(-Math.PI/2),gm=new THREE.MeshBasicNodeMaterial({color:C(...al.map((a,q)=>a*(E*K.tint[q]/Math.PI*.75+avg[q]*.7))),fog:false}),gd=new THREE.Mesh(gg,gm);gd.position.y=-12;es.add(gd);own.push(gg,gm);
  const pm=new THREE.PMREMGenerator(renderer);world.env=pm.fromScene(es,0,.1,9000);pm.dispose();scene.environment=world.env.texture;scene.environmentIntensity=K.env;
  const dm=world.skyMesh=dome(false);scene.add(dm);
  engine.sunLight(s,key,K.I);engine.setLook?.({...K,night:N,winter:W});
  // --- haze: thins with height, starts well behind the action, eats red last, glows toward the sun
  const fk=uniform(K.fog),mk=uniform(K.mist);world.fogAmount=fk;
  scene.fogNode=Fn((_,b)=>{const v=positionWorld.sub(cameraPosition).toVar(),D=length(v).toVar(),d=v.div(D.max(1e-3)).toVar(),y0=max(cameraPosition.y,0).toVar(),y1=max(positionWorld.y,0).toVar();
    const seg=(H)=>{const a=exp(y0.div(-H)),c=exp(y1.div(-H)),dy=y1.sub(y0).div(H);return abs(dy).lessThan(.02).select(a,a.sub(c).div(dy.abs().lessThan(.02).select(float(1),dy)))};
    const L=max(D.sub(110),0).toVar();let od=L.mul(fk).mul(seg(K.H));if(K.mist)od=od.add(max(D.sub(170),0).mul(mk).mul(seg(9)));
    const T=exp(vec3(.86,1,1.2).mul(od).negate()).toVar();const add=b.material.blending===THREE.AdditiveBlending;
    return vec4(add?output.rgb.mul(T):output.rgb.mul(T).add(hazeCol(d,smoothstep(100,1200,D)).mul(T.oneMinus())),output.a)})();
  world._sky={ar,am,aT,ai:0,K,N,W,rt,big,cm,cT,n:0,avg};if(N)floods(world);
}
// cumulus, a rippled middle deck and high ice cloud. Units: km.
// draw part of a cloud picture: tiles i0..i1 of an nx by ny grid
const quad=new THREE.QuadMesh();
function tile(r,rt,m,nx,ny,i0,i1){const prev=r.getRenderTarget(),ac=r.autoClear;r.autoClear=false;quad.material=m;rt.scissorTest=true;for(let i=i0;i<i1;i++){const f=Math.floor,x=i%nx,y=i/nx|0,x0=f(x*rt.width/nx),y0=f(y*rt.height/ny);rt.scissor.set(x0,y0,f((x+1)*rt.width/nx)-x0,f((y+1)*rt.height/ny)-y0);r.setRenderTarget(rt);quad.render(r)}rt.scissorTest=false;r.setRenderTarget(prev);r.autoClear=ac}
function clouds({K,N,S,Q,skyL,sun,amb,base,top}){
  const SUN=vec3(sun.r,sun.g,sun.b),AMB=vec3(amb.r,amb.g,amb.b);
  const shell=(d,H)=>{const a=float(1).sub(d.y.mul(d.y)).div(2*RG);return float(2*H).div(d.y.add(sqrt(d.y.mul(d.y).add(a.mul(4*H)))))};
  const alt=p=>p.y.add(dot(p.xz,p.xz).div(2*RG));
  const n=(p)=>mx_noise_float(p);
  const mass=p=>n(vec3(p.x.mul(.11),p.z.mul(.11),3.1)).mul(.80).add(n(vec3(p.x.mul(.33),p.z.mul(.33),7.7)).mul(.36)).add(K.cover-.42);
  const dens=(p,m0,fine)=>{const h=alt(p).sub(base).div(top-base).toVar();const core=m0.add(n(p.mul(1.05)).mul(.30)).toVar(),d=core.toVar();if(fine)d.addAssign(abs(n(p.mul(vec3(2.4,2.8,2.4)))).sub(.18).mul(.58).add(abs(n(p.mul(5.6))).sub(.18).mul(.34)).add(abs(n(p.mul(12.5))).sub(.18).mul(.18)));
    d.subAssign(pow(max(h,0),1.4).mul(.60));return clamp(d.mul(6),0,1).mul(smoothstep(-.10,.14,core)).mul(smoothstep(0,.09,h)).mul(smoothstep(1,.8,h))};
  const make=(steps,ls)=>{const m=new THREE.NodeMaterial();
  m.fragmentNode=Fn(()=>{const q=uv(),az=q.x.sub(.5).mul(Math.PI*2),el=pow(q.y,1.5).mul(Math.PI/2),ce=el.cos(),d=vec3(ce.mul(az.cos()),el.sin(),ce.mul(az.sin())).toVar(),mu=dot(d,S).toVar();
    const t0=shell(d,base).toVar(),t1=min(shell(d,top),t0.add(14)).toVar(),dt=t1.sub(t0).div(steps).toVar(),t=t0.add(dt.mul(hash(screenCoordinate.x.add(screenCoordinate.y.mul(4096))))).toVar();
    const Tr=float(1).toVar(),L=vec3(0).toVar(),dist=float(0).toVar(),wd=float(0).toVar();
    // forward glow for thin edges, softer lobes for light that has bounced around inside
    const p1=min(hg(mu,.72),.5).mul(.6).add(hg(mu,-.25).mul(.4)),p2=hg(mu,.42).mul(.65).add(hg(mu,-.15).mul(.35)),p3=float(.0796);
    Loop({start:int(0),end:int(steps),type:'int',condition:'<'},()=>{const p=d.mul(t).toVar(),m0=mass(p).toVar(),de=float(0).toVar();If(m0.greaterThan(-.62),()=>{de.assign(dens(p,m0,true))});
      If(de.greaterThan(.004),()=>{const od=float(0).toVar();let x=.05,a=0;for(let i=0;i<ls;i++){{const q=p.add(S.mul(a+x*.5)).toVar();od.addAssign(dens(q,mass(q),i<1).mul(x))};a+=x;x*=1.75}
        const h=clamp(alt(p).sub(base).div(top-base),0,1),sg=de.mul(20),o=od.mul(20).toVar();
        const sc=p1.mul(exp(o.negate())).add(p2.mul(exp(o.mul(-.35))).mul(.62)).add(p3.mul(exp(o.mul(-.11))).mul(.46)).mul(float(1).sub(exp(sg.mul(-.45).sub(.25)).mul(.55)));
        const li=SUN.mul(sc).mul(N?.62:.60).add(AMB.mul(h.mul(.75).add(N?.25:.55)));const a2=exp(sg.mul(dt).negate()).toVar(),w=Tr.mul(a2.oneMinus()).toVar();L.addAssign(li.mul(w));dist.addAssign(t.mul(w));wd.addAssign(w);Tr.mulAssign(a2)});
      If(Tr.lessThan(.012),()=>{Break()});t.addAssign(dt)});
    const sk=skyL(d).toVar();const far=exp(dist.div(wd.max(1e-4)).div(-46)).toVar(),al=Tr.oneMinus().toVar();L.assign(L.mul(far).add(sk.mul(al).mul(far.oneMinus())));
    const layer=(H,f)=>{const p=d.mul(shell(d,H)).toVar();const[a,c]=f(p.xz);const k=exp(length(p).div(-90)),aa=a.mul(k.mul(.7).add(.3)).toVar();L.addAssign(mix(sk,c,k).mul(aa).mul(Tr));Tr.mulAssign(aa.oneMinus())};
    // rippled mid deck
    layer(4.6,p=>{const w=vec2(n(vec3(p.mul(.16),1)),n(vec3(p.mul(.16),9))).mul(1.3),r=p.add(w).toVar(),mask=smoothstep(.02,.42,n(vec3(p.mul(.045),5)).add(n(vec3(p.mul(.13),2)).mul(.4)).add((K.alto-.5)*.5));const c=n(vec3(r.x.mul(1.1),r.y.mul(.55),0)).mul(.55).add(n(vec3(r.mul(2.1),4)).mul(.4)).add(n(vec3(r.mul(4.6),6)).mul(.2)).toVar();const a=smoothstep(-.12,.42,c).mul(mask).mul(K.alto).toVar();const lit=n(vec3(r.x.add(S.x.mul(.25)).mul(1.1),r.y.add(S.z.mul(.25)).mul(.55),0)).mul(.55).add(n(vec3(r.add(vec2(S.x,S.z).mul(.2)).mul(2.1),4)).mul(.4));const e=clamp(c.sub(lit).mul(1.4).add(.62),.12,1.5);return[a.mul(.86),SUN.mul(p2.mul(1.5).add(.085)).mul(e).mul(N?1.25:.85).add(AMB.mul(.55))]});
    // high ice cloud, combed by the wind
    layer(9,p=>{const c0=Math.cos(.6),s0=Math.sin(.6),r=vec2(p.x.mul(c0).add(p.y.mul(s0)),p.y.mul(c0).sub(p.x.mul(s0))).toVar(),w=n(vec3(r.mul(.05),2)).mul(5).toVar();const f=n(vec3(r.x.mul(.035),r.y.add(w).mul(.16),1)).mul(.6).add(n(vec3(r.x.mul(.09),r.y.add(w).mul(.45),3)).mul(.34)).add(n(vec3(r.x.mul(.22),r.y.add(w).mul(1.3),5)).mul(.2)).add(n(vec3(r.x.mul(.6),r.y.add(w).mul(3.1),8)).mul(.1)),mask=smoothstep(-.25,.45,n(vec3(r.mul(.022),6)));return[smoothstep(.0,.62,f).mul(mask).mul(K.cirrus).mul(.8),SUN.mul(hg(mu,.6).mul(1.5).add(.10)).add(AMB.mul(.45))]});
    return vec4(L,Tr)})();
  return m};return{lo:make(26,3),hi:make([28,48,60][Q],[4,5,5][Q])}}
const stars=d=>{let c=vec3(0);for(const[f,th,b]of[[95,.955,1.5],[170,.93,.55]]){const p=d.mul(f),i=floor(p),h=fract(sin(dot(i,vec3(127.1,311.7,74.7))).mul(43758.5453)),h2=fract(h.mul(57.31)),h3=fract(h.mul(913.7)),o=vec3(h2,h3,fract(h2.mul(31.7))).sub(.5).mul(.5),r=length(fract(p).sub(.5).sub(o));const tw=sin(time.mul(h2.mul(3).add(1.5)).add(h3.mul(40))).mul(.22).add(.78);c=c.add(mix(vec3(.65,.78,1),vec3(1,.86,.68),h3.mul(h3)).mul(smoothstep(f*.0021,f*.0005,r).mul(step(th,h)).mul(pow(h2,3).mul(b*2.2).add(b*.22)).mul(tw)))}
  const mw=dot(d,normalize(vec3(.55,.35,-.75))),band=exp(mw.mul(mw).mul(-26)),dust=mx_noise_float(d.mul(5)).mul(.5).add(mx_noise_float(d.mul(13)).mul(.3)).add(.45);return c.mul(smoothstep(.0,.25,d.y)).add(vec3(.030,.034,.050).mul(band).mul(max(dust,0)).mul(smoothstep(.02,.3,d.y)))};
// curtains of light: a stack of thin sheets, green at the hem, violet above
const aurora=(d0,Q,T)=>Fn(()=>{const d=d0.toVar(),c=vec3(0).toVar();If(d.y.greaterThan(.015),()=>{const N=[14,22,32][Q],j=float(.5),iy=float(1).div(d.y.add(.16)).toVar();
  Loop({start:int(0),end:int(N),type:'int',condition:'<'},({i})=>{const k=float(i).add(j).div(N).toVar(),p=d.xz.mul(iy).mul(k.mul(.55).add(1)).toVar();
    const w=mx_noise_float(vec3(p.mul(.42),T.mul(.018))).mul(1.5).toVar(),x=p.y.mul(.85).add(p.x.mul(.32)).add(w),r=abs(mx_noise_float(vec3(x.mul(.80),p.x.mul(.16),T.mul(.022)))),fold=smoothstep(.13,.0,r);
    const ray=mx_noise_float(vec3(p.x.mul(6.5).add(w.mul(6)),x.mul(1.2),T.mul(.22))).mul(.5).add(.62),amt=smoothstep(-.35,.45,mx_noise_float(vec3(p.mul(.26),T.mul(.03).add(4))));
    const col=mix(vec3(.10,1,.42),mix(vec3(.12,.55,.75),vec3(.62,.16,.95),smoothstep(.45,1,k)),smoothstep(.12,.55,k));c.addAssign(col.mul(fold.mul(fold).mul(ray.mul(ray)).mul(amt).mul(exp(k.mul(-1.9)))))});
  c.mulAssign(float(8/N).mul(smoothstep(.015,.22,d.y)))});return c})();

// ---------- night: the venue's own lamps light the snow. Lamps are read from the kit's glow quads, grouped by mast, and the nearest few get real lights.
const POOL=[1,2,3];
function floods(world){const{scene,quality}=world.ctx,g=new THREE.Group();g.name="floods";world._flood={g,src:[],key:'',t:0,L:[],top:[]};for(let i=0;i<POOL[quality??2];i++){const l=new THREE.SpotLight(0xffffff,0,150,1.05,.85,1.7);l.userData.s=null;g.add(l,l.target);world._flood.L.push(l)}const m=world.ctx.sun,rim=new THREE.DirectionalLight(0x86aaff,world.winter?.28:.42);rim.position.set(-m.x,.30,-m.z).multiplyScalar(100);g.add(rim,rim.target);scene.add(g)}
function harvest(world){const F=world._flood,kit=world.ctx.kit,M=(kit?.meshes||[]).filter(m=>m.name==='kit-glow'),key=M.map(m=>m.id).join()+'|'+(world.lights?.length||0);if(key===F.key)return;F.key=key;const cell=new Map();
  for(const m of M){const p=m.geometry.attributes.position,n=m.geometry.attributes.normal,a=m.geometry.attributes.aMat,c=m.geometry.attributes.aCol;for(let i=0;i<p.count;i+=4){if(c.getY(i)<.5)continue;const x=p.getX(i),y=p.getY(i),z=p.getZ(i),w=a.getX(i)**2,k=Math.round(x/3.4)+','+Math.round(z/3.4);let o=cell.get(k);if(!o)cell.set(k,o={x:0,y:0,z:0,dx:0,dy:0,dz:0,w:0,c:[1,.90,.74]});o.x+=x*w;o.y+=y*w;o.z+=z*w;o.dx+=n.getX(i)*w;o.dy+=n.getY(i)*w;o.dz+=n.getZ(i)*w;o.w+=w}}
  F.src=[...cell.values()].map(o=>({x:o.x/o.w,y:o.y/o.w,z:o.z/o.w,d:new THREE.Vector3(o.dx,o.dy-.12*o.w,o.dz).normalize(),p:Math.min(o.w,30)*78,c:o.c})).concat((world.lights||[]).map(l=>({x:l.x,y:l.y,z:l.z,d:new THREE.Vector3(...(l.dir||[0,-1,0])).normalize(),p:l.power||1200,c:l.color?new THREE.Color(l.color).toArray():[1,.9,.74]})));for(const l of F.L)l.userData.s=null}
const fw=new THREE.Vector3();
export function updateSky(world,dt,cam){const s=world._sky,c=world.ctx;if(!s)return;world.skyMesh.position.copy(cam);
  if(c.game?.city?.hazeOn&&c.game.city!==s.city){s.city=c.game.city;s.city.hazeOn.value=0} // one haze for everything
  if(s.N&&c.fx&&s.fx!==c.fx){s.fx=c.fx;const u=c.fx.u;if(u?.sky){u.sky.value.set(.10,.16,.30);u.gnd.value.set(.12,.13,.17)}}
  const nx=16,ny=[4,8,12][c.quality??2];if(s.n<nx*ny){tile(c.renderer,s.big,s.cm.hi,nx,ny,s.n,s.n+1);if(++s.n===nx*ny)s.cT.value=s.big.texture}
  if(s.ar){if(!s.ai)s.aT.value+=(c.time-(s.at??c.time))||0;if(!s.ai)s.at=c.time;tile(c.renderer,s.ar,s.am,6,1,s.ai,s.ai+1);s.ai=(s.ai+1)%6}
  const F=world._flood;if(!F)return;if((F.t-=dt)<=0){F.t=.4;harvest(world);c.camera.getWorldDirection(fw);const fx=cam.x+fw.x*16,fy=cam.y,fz=cam.z+fw.z*16;for(const o of F.src)o.s=o.p/((o.x-fx)**2+(o.z-fz)**2+(o.y-fy)**2*.5+260);F.src.sort((a,b)=>b.s-a.s);F.top=F.src.slice(0,F.L.length)}
  const k=Math.min(1,dt*3.2);for(const l of F.L){const u=l.userData;if(u.s&&!F.top.includes(u.s)){l.intensity-=l.intensity*k*1.6;if(l.intensity<4){u.s=null;l.intensity=0}}else if(u.s)l.intensity+=(u.s.p-l.intensity)*k;if(!u.s){const n=F.top.find(o=>!F.L.some(q=>q.userData.s===o));if(n){u.s=n;l.position.set(n.x,n.y,n.z);l.target.position.copy(l.position).addScaledVector(n.d,10);l.color.setRGB(...n.c)}}}}
