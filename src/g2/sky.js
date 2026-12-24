// The sky over Saskatoon: clear air, clouds, sun, moon, stars, northern lights, haze, sky light and the look of the picture, all following a clock that never stops.
// Nothing here recompiles when the hour changes: everything is a uniform, one 3D table (air.js) or a picture that is repainted a tile at a time and cross-faded.
// new Sky(scene,renderer,opt,engine): set(hour) about once a second, update(p,time) every frame, dispose().
import * as THREE from 'three/webgpu';
import {Fn,If,Loop,Break,output,positionWorld,positionLocal,positionWorldDirection,cameraPosition,vec2,vec3,vec4,float,int,mix,smoothstep,mx_noise_float,time,uv,uniform,texture,texture3D,cubeTexture,abs,max,min,pow,clamp,dot,normalize,fract,floor,sin,exp,length,asin,acos,atan,sqrt,step,screenCoordinate} from 'three/tsl';
import {Air,SUN_EL,rung,noiseBlock} from './air.js';
import {U,ENV} from './env.js';
const RAD=Math.PI/180,RG=6360,LAT=52.13*RAD,NOON=13.1,C3=()=>new THREE.Color(0,0,0),V3=()=>new THREE.Vector3(),cl=v=>v<0?0:v>1?1:v,ss=(a,b,v)=>{v=cl((v-a)/(b-a));return v*v*(3-2*v)},lum=c=>c[0]*.2126+c[1]*.7152+c[2]*.0722;
const hgJ=(m,g)=>(1-g*g)/(4*Math.PI*Math.pow(1+g*g-2*g*m,1.5)),hg=(m,g)=>float((1-g*g)/(4*Math.PI)).div(pow(max(float(1+g*g).sub(m.mul(2*g)),1e-3),1.5));
// ---------- the look, tuned by hand at ten sun heights (degrees); everything between is blended
const AT=[-14,-8,-5,-2.5,-.6,2.5,7,14,28,50];
const LOOK={summer:{
  lum:[.0005,.007,.030,.075,.118,.155,.200,.240,.275,.285], // how bright the clear sky is on average
  I:[0,0,0,0,.35,7.6,13.5,13.4,10.2,8.8],                     // sunlight
  tint:[[1,.4,.2],[1,.4,.2],[1,.4,.2],[1,.34,.14],[1,.38,.14],[1,.43,.14],[1,.53,.21],[1,.66,.34],[1,.86,.66],[1,.93,.81]],
  low:[0,0,0,.15,1.9,5.8,8,9,8.6,8],                         // sunlight on low clouds, and on the high ice clouds, which keep it longer
  lowT:[[1,.4,.4],[1,.4,.4],[1,.40,.42],[1,.38,.36],[1,.42,.22],[1,.48,.22],[1,.60,.32],[1,.75,.52],[1,.92,.80],[1,.96,.90]],
  high:[0,0,.12,2.1,4.6,6.6,7.8,8.6,8.4,8],
  highT:[[1,.4,.5],[.9,.38,.52],[1,.36,.46],[1,.40,.36],[1,.46,.28],[1,.60,.36],[1,.73,.50],[1,.87,.72],[1,.96,.90],[1,.98,.94]],
  env:[1.6,1.6,1.7,1.6,1.5,1.3,1.12,1.0,.92,.88],
  exposure:[1.85,1.85,1.85,1.85,1.66,1.28,1.08,.96,.82,.76],
  contrast:[1.10,1.10,1.08,1.07,1.07,1.08,1.09,1.10,1.10,1.10],
  sat:[1.08,1.10,1.12,1.13,1.13,1.13,1.11,1.09,1.07,1.06],
  lo:[[.90,.97,1.15],[.91,.97,1.15],[.92,.97,1.14],[.94,.98,1.10],[.96,.98,1.08],[.98,.99,1.05],[1,.99,1.03],[.99,.99,1.04],[.96,1,1.07],[.95,1,1.08]],
  hi:[[1.05,1,.94],[1.04,1,.96],[1.03,.99,1],[1.03,.99,.99],[1.05,1,.93],[1.08,1,.88],[1.08,1,.86],[1.07,1,.88],[1.04,1,.95],[1.03,1,.96]],
  bloom:[.15,.15,.13,.11,.10,.085,.075,.065,.06,.06],bloomT:[1.5,1.5,1.6,1.9,2.2,2.5,2.6,2.8,3,3],
  shaft:[0,0,0,.05,.22,.42,.42,.38,.34,.30],flare:[0,0,0,0,.5,1,1,.85,.65,.55],key:[.035,.05,.085,.15,.20,.24,.26,.28,.30,.30],
  fog:[2.8,3,3.6,3.8,3.8,3.9,3.9,3.6,3,2.7],H:[140,140,150,160,170,170,170,180,195,200],local:[.12,.14,.24,.36,.42,.50,.54,.50,.36,.30],mist:[2.2,2.2,2.2,2.0,1.8,1.6,1.2,.6,.1,0]},
 winter:{
  lum:[.0006,.009,.036,.085,.130,.175,.225,.275,.30,.30],
  I:[0,0,0,0,.35,6.6,10.4,9.4,8.4,8.2],
  tint:[[1,.4,.2],[1,.4,.2],[1,.4,.2],[1,.38,.18],[1,.42,.20],[1,.52,.24],[1,.64,.36],[1,.80,.60],[1,.90,.76],[1,.92,.80]],
  low:[0,0,0,.15,1.9,5.6,7.4,8,8,8],lowT:[[1,.4,.4],[1,.4,.4],[1,.40,.44],[1,.40,.40],[1,.46,.30],[1,.62,.40],[1,.80,.60],[1,.92,.80],[1,.95,.86],[1,.95,.86]],
  high:[0,0,.12,2.1,4.6,6.4,7.4,8,8,8],highT:[[1,.4,.5],[.9,.38,.54],[1,.38,.48],[1,.42,.40],[1,.54,.38],[1,.70,.50],[1,.84,.68],[1,.94,.86],[1,.96,.9],[1,.96,.9]],
  env:[1.6,1.6,1.5,.92,.84,.76,.72,.70,.68,.68],
  exposure:[1.4,1.42,1.36,1.18,1.0,.86,.78,.72,.70,.70],
  contrast:[1.08,1.07,1.06,1.06,1.06,1.07,1.07,1.08,1.08,1.08],
  sat:[1.08,1.12,1.15,1.15,1.14,1.12,1.08,1.06,1.06,1.06],
  lo:[[.86,.97,1.20],[.87,.97,1.19],[.88,.97,1.18],[.90,.97,1.16],[.90,.98,1.15],[.90,.98,1.14],[.91,.98,1.13],[.93,.99,1.10],[.93,.99,1.10],[.93,.99,1.10]],
  hi:[[1.04,1,.95],[1.03,1,.98],[1.02,.99,1.01],[1.03,.99,1],[1.03,1,.97],[1.02,1,.97],[1.02,1,.97],[1.02,1,.98],[1.02,1,.98],[1.02,1,.98]],
  bloom:[.15,.15,.13,.11,.10,.085,.075,.06,.06,.06],bloomT:[1.5,1.5,1.6,1.9,2.2,2.5,2.6,2.9,3,3],
  shaft:[0,0,0,.05,.22,.40,.40,.35,.3,.3],flare:[0,0,0,0,.5,1,1,.75,.7,.7],key:[.05,.07,.11,.19,.27,.33,.36,.41,.42,.42],
  fog:[3,3.2,4,5,5.4,5.6,5.2,4.2,3.6,3.6],H:[120,120,125,130,140,150,150,160,160,160],local:[.10,.12,.20,.30,.34,.38,.38,.34,.28,.28],mist:[3,3,3,3,3,3.2,2.4,1,.8,.8]}};
const NUM=['lum','I','low','high','env','exposure','contrast','sat','bloom','bloomT','shaft','flare','key','fog','H','mist','local'],VEC=['tint','lowT','highT','lo','hi'];
function look(T,e,o){let i=0;const n=AT.length-2;while(i<n&&AT[i+1]<e)i++;const f=cl((e-AT[i])/(AT[i+1]-AT[i])),g=1-f;for(const k of NUM)o[k]=T[k][i]*g+T[k][i+1]*f;for(const k of VEC){const a=T[k][i],b=T[k][i+1],d=o[k];d[0]=a[0]*g+b[0]*f;d[1]=a[1]*g+b[1]*f;d[2]=a[2]*g+b[2]*f}return o}
// sun (or moon) place in the sky. x east, y up, z south
function path(dec,ha,o){const sy=Math.sin(LAT)*Math.sin(dec)+Math.cos(LAT)*Math.cos(dec)*Math.cos(ha),el=Math.asin(sy),az=Math.atan2(-Math.cos(dec)*Math.sin(ha),Math.sin(dec)*Math.cos(LAT)-Math.cos(dec)*Math.sin(LAT)*Math.cos(ha));o.set(Math.sin(az)*Math.cos(el),sy,-Math.cos(az)*Math.cos(el));return el/RAD}

// ---------- clouds: a dome picture holding light amounts, not colours: r sun on low cloud, g sun on high cloud, b sky light, a clear view left.
// Colours are put on when the dome is drawn, so a sunset can burn through its colours while the picture itself is minutes old.
const WIND=new THREE.Vector2(.0105,.0042),H0=2.1; // km per second at the cloud deck
const shell=(d,H)=>{const a=float(1).sub(d.y.mul(d.y)).div(2*RG);return float(H).mul(2).div(d.y.add(sqrt(d.y.mul(d.y).add(a.mul(float(H).mul(4))))))};
const domeUV=d=>vec2(atan(d.z,d.x).div(Math.PI*2).add(.5),pow(asin(clamp(d.y,0,1)).div(Math.PI/2),1/1.5));
const domeDir=()=>{const q=uv(),az=q.x.sub(.5).mul(Math.PI*2),el=pow(q.y,1.5).mul(Math.PI/2),ce=el.cos();return vec3(ce.mul(az.cos()),el.sin(),ce.mul(az.sin()))};
function clouds(steps,ls,u,fine,n){const {S,cover,alto,cirrus,W,base,top}=u;
  const alt=p=>p.y.add(dot(p.xz,p.xz).div(2*RG));
  const mass=p=>{const x=p.xz.add(W);return n(vec3(x.mul(.11),3.1)).mul(.80).add(n(vec3(x.mul(.33),7.7)).mul(.36)).add(cover.sub(.42))};
  const dens=(p,m0,fine,dt)=>{const h=alt(p).sub(base).div(top.sub(base)).toVar(),x=vec3(p.x.add(W.x),p.y,p.z.add(W.y)).toVar(),core=m0.add(n(x.mul(1.05)).mul(.30)).toVar(),d=core.toVar();if(fine)d.addAssign(abs(n(x.mul(vec3(2.4,2.8,2.4)))).sub(.18).mul(.58).add(abs(n(x.mul(5.6))).sub(.18).mul(.26).mul(smoothstep(.30,.09,dt))).add(abs(n(x.mul(12.5))).sub(.18).mul(.13).mul(smoothstep(.13,.04,dt))));
    d.subAssign(pow(max(h,0),1.4).mul(.60));return clamp(d.mul(6),0,1).mul(smoothstep(-.10,.14,core)).mul(smoothstep(0,.09,h)).mul(smoothstep(1,.8,h))};
  const m=new THREE.NodeMaterial();m.fragmentNode=Fn(()=>{const d=domeDir().toVar(),mu=dot(d,S).toVar();
    const t0=shell(d,base).toVar(),t1=min(shell(d,top),t0.add(14)).toVar(),dt=float(.05).toVar(),t=t0.add(max(float(.05),t0.mul(.0056)).mul(fine).mul(fract(sin(dot(screenCoordinate.xy,vec2(12.9898,78.233))).mul(43758.5453)))).toVar(),Tr=float(1).toVar(),lo=float(0).toVar(),hi=float(0).toVar(),am=float(0).toVar();
    const p1=min(hg(mu,.72),.5).mul(.6).add(hg(mu,-.25).mul(.4)).toVar(),p2=hg(mu,.42).mul(.65).add(hg(mu,-.15).mul(.35)).toVar(),p3=float(.0796);
    Loop({start:int(0),end:int(steps),type:'int',condition:'<'},()=>{If(t.greaterThan(t1),()=>{Break()});const p=d.mul(t).toVar(),m0=mass(p).toVar(),de=float(0).toVar(),near=step(-.40,m0);dt.assign(max(float(.05),t.mul(.0056)).mul(fine).mul(mix(float(3.6),float(1),near)));If(m0.greaterThan(-.40),()=>{de.assign(dens(p,m0,true,dt))});
      If(de.greaterThan(.004),()=>{const od=float(0).toVar();let x=.05,a=0;for(let i=0;i<ls;i++){const q=p.add(S.mul(a+x*.5)).toVar();od.addAssign(dens(q,mass(q),i<1,dt).mul(x));a+=x;x*=1.75}
        const h=clamp(alt(p).sub(base).div(top.sub(base)),0,1),sg=de.mul(20),o=od.mul(20).toVar();
        const sc=p1.mul(exp(o.negate())).add(p2.mul(exp(o.mul(-.35))).mul(.62)).add(p3.mul(exp(o.mul(-.11))).mul(.46)).mul(float(1).sub(exp(sg.mul(-.45).sub(.25)).mul(.55)));
        const a2=exp(sg.mul(dt).negate()).toVar(),w=Tr.mul(a2.oneMinus()).toVar();lo.addAssign(sc.mul(w));am.addAssign(h.mul(.75).add(.55).mul(w));Tr.mulAssign(a2)});
      If(Tr.lessThan(.012),()=>{Break()});t.addAssign(dt)});
    const layer=(H,f)=>{const p=d.mul(shell(d,H)).toVar(),[a,sun,sky]=f(p.xz.add(W.mul(H/H0)));const aa=a.mul(exp(length(p).div(-90)).mul(.7).add(.3)).mul(Tr).toVar();hi.addAssign(sun.mul(aa));am.addAssign(aa.mul(sky));Tr.subAssign(aa)};
    // rippled middle deck
    layer(4.6,p=>{const w=vec2(n(vec3(p.mul(.16),1)),n(vec3(p.mul(.16),9))).mul(1.3),r=p.add(w).toVar(),mask=smoothstep(.02,.42,n(vec3(p.mul(.045),5)).add(n(vec3(p.mul(.13),2)).mul(.4)).add(alto.sub(.5).mul(.5))),c=n(vec3(r.x.mul(1.1),r.y.mul(.55),0)).mul(.55).add(n(vec3(r.mul(2.1),4)).mul(.4)).add(n(vec3(r.mul(4.6),6)).mul(.2)).toVar(),a=smoothstep(-.12,.42,c).mul(mask).mul(alto),lit=n(vec3(r.x.add(S.x.mul(.25)).mul(1.1),r.y.add(S.z.mul(.25)).mul(.55),0)).mul(.55).add(n(vec3(r.add(vec2(S.x,S.z).mul(.2)).mul(2.1),4)).mul(.4)),e=clamp(c.sub(lit).mul(1.4).add(.62),.12,1.5);return[a.mul(.86),p2.mul(1.5).add(.085).mul(e).mul(.85),float(.55)]});
    // high ice cloud, combed by the wind
    layer(9,p=>{const c0=Math.cos(.6),s0=Math.sin(.6),r=vec2(p.x.mul(c0).add(p.y.mul(s0)),p.y.mul(c0).sub(p.x.mul(s0))).toVar(),w=n(vec3(r.mul(.05),2)).mul(5).toVar(),f=n(vec3(r.x.mul(.035),r.y.add(w).mul(.16),1)).mul(.6).add(n(vec3(r.x.mul(.09),r.y.add(w).mul(.45),3)).mul(.34)).add(n(vec3(r.x.mul(.22),r.y.add(w).mul(1.3),5)).mul(.2)).add(n(vec3(r.x.mul(.6),r.y.add(w).mul(3.1),8)).mul(.1)),mask=smoothstep(-.38,.32,n(vec3(r.mul(.022),6)));return[smoothstep(.0,.62,f).mul(mask).mul(cirrus).mul(.8),hg(mu,.6).mul(1.5).add(.10),float(.45)]});
    return vec4(lo,hi,am,Tr)})();return m}
const stars=(d,T)=>{let c=vec3(0);for(const[f,th,b]of[[120,.972,1.0],[210,.945,.42]]){const p=d.mul(f),i=floor(p),h=fract(sin(dot(i,vec3(127.1,311.7,74.7))).mul(43758.5453)),h2=fract(h.mul(57.31)),h3=fract(h.mul(913.7)),o=vec3(h2,h3,fract(h2.mul(31.7))).sub(.5).mul(.5),r=length(fract(p).sub(.5).sub(o)),tw=sin(T.mul(h2.mul(3).add(1.5)).add(h3.mul(40))).mul(.22).add(.78);c=c.add(mix(vec3(.65,.78,1),vec3(1,.86,.68),h3.mul(h3)).mul(smoothstep(f*.00165,f*.0004,r).mul(step(th,h)).mul(pow(h2,6).mul(b*2.6).add(b*.12)).mul(tw)))}
  const mw=dot(d,normalize(vec3(.55,.35,-.75))),band=exp(mw.mul(mw).mul(-26)),dust=mx_noise_float(d.mul(5)).mul(.5).add(mx_noise_float(d.mul(13)).mul(.3)).add(.45);return c.add(vec3(.018,.021,.031).mul(band).mul(max(dust,0)))};
// curtains of light: a stack of thin sheets, green at the hem, violet above. North side first, as seen from the city
const aurora=(d0,Q,T,n)=>Fn(()=>{const d=d0.toVar(),c=vec3(0).toVar();If(d.y.greaterThan(.015),()=>{const N=[14,22,32][Q],iy=float(1).div(d.y.add(.16)).toVar();
  Loop({start:int(0),end:int(N),type:'int',condition:'<'},({i})=>{const k=float(i).add(.5).div(N).toVar(),p=d.xz.mul(iy).mul(k.mul(.55).add(1)).toVar(),w=n(vec3(p.mul(.42),T.mul(.018))).mul(1.5).toVar(),x=p.y.mul(.85).add(p.x.mul(.32)).add(w),r=abs(n(vec3(x.mul(.80),p.x.mul(.16),T.mul(.022)))),fold=smoothstep(.13,.0,r),ray=n(vec3(p.x.mul(6.5).add(w.mul(6)),x.mul(1.2),T.mul(.22))).mul(.5).add(.62),amt=smoothstep(-.35,.45,n(vec3(p.mul(.26),T.mul(.03).add(4))));
    const col=mix(vec3(.10,1,.42),mix(vec3(.12,.55,.75),vec3(.62,.16,.95),smoothstep(.45,1,k)),smoothstep(.12,.55,k));c.addAssign(col.mul(fold.mul(fold).mul(ray.mul(ray)).mul(amt).mul(exp(k.mul(-1.9)))))});
  c.mulAssign(float(8/N).mul(smoothstep(.015,.22,d.y)).mul(smoothstep(.75,-.35,d.z).mul(.85).add(.15)))});return c})();
// draw tiles i0..i1 of an nx by ny grid over a picture
const quad=new THREE.QuadMesh();
function tile(r,rt,m,nx,ny,i0,i1){const prev=r.getRenderTarget(),ac=r.autoClear;r.autoClear=false;quad.material=m;rt.scissorTest=true;for(let i=i0;i<i1;i++){const f=Math.floor,x=i%nx,y=i/nx|0,x0=f(x*rt.width/nx),y0=f(y*rt.height/ny);rt.scissor.set(x0,y0,f((x+1)*rt.width/nx)-x0,f((y+1)*rt.height/ny)-y0);r.setRenderTarget(rt);quad.render(r)}rt.scissorTest=false;r.setRenderTarget(prev);r.autoClear=ac}

// ---------- sky light for materials (PMREM), renewed a little at a time: six faces, the blur levels, then eased into the live one
class SkyLight{
  constructor(r,scene,size){this.r=r;this.sc=scene;this.size=size;const g=this.g=new THREE.PMREMGenerator(r);this.live=g.fromScene(scene,0,1,9000,{size});this.next=g.fromScene(scene,0,1,9000,{size});this.lods=this.live.texture.mipmaps.length;
    const m=this.fm=new THREE.NodeMaterial();this.fk=uniform(1);this.fl=uniform(0);const src=cubeTexture(this.next.texture);m.fragmentNode=vec4(src.sample(positionWorldDirection).level(this.fl).rgb,this.fk);m.side=THREE.BackSide;m.transparent=true;m.depthTest=m.depthWrite=false;m.fog=false;
    this.cam=new THREE.CubeCamera(1,9000,g._sourceTarget);this.i=-1;this.F=7;this.ok=!!(g._applyPMREM&&g._cubeMapGenerator&&g._sourceTarget)}
  snap(){this.i=-1;this.g.fromScene(this.sc,0,1,9000,{size:this.size,renderTarget:this.live})}
  start(){this.i=0}
  get busy(){return this.i>=0}
  step(){if(this.i<0)return;const{r,g,lods,F}=this;let i=this.i++;if(!this.ok){this.snap();return}
    if(i<6){const c=this.cam,s=g._sourceTarget,ac=r.autoClear,prev=r.getRenderTarget(),pf=r.getActiveCubeFace(),pm=r.getActiveMipmapLevel();if(c.coordinateSystem!==r.coordinateSystem){c.coordinateSystem=r.coordinateSystem;c.updateCoordinateSystem();c.updateMatrixWorld()}r.autoClear=true;const mu=s.texture.mipmapsAutoUpdate;s.texture.mipmapsAutoUpdate=i===5;r.setRenderTarget(s,i,0);r.render(this.sc,c.children[i]);s.texture.mipmapsAutoUpdate=mu;r.setRenderTarget(prev,pf,pm);r.autoClear=ac;return}
    i-=6;const cg=g._cubeMapGenerator;if(i<lods){const real=cg.render;g._cubeSize=this.size;cg.render=(t,l,m)=>{if(l===i)real.call(cg,t,l,m)};try{g._applyPMREM(this.next)}finally{cg.render=real}return}
    i-=lods;if(i<lods*F){const ac=r.autoClear;r.autoClear=false;this.fl.value=i%lods;this.fk.value=1/(F-(i/lods|0));cg.render(this.live,i%lods,this.fm);r.autoClear=ac;return}
    this.i=-1}
  dispose(){this.live.dispose();this.next.dispose();this.g.dispose();this.fm.dispose()}
}

export class Sky{
  constructor(scene,renderer,opt={},engine){
    this.scene=scene;this.r=renderer;this.engine=engine;const Q=this.q=opt.q??({low:0,medium:1,high:2}[opt.quality]??ENV.quality??2),W=this.winter=opt.season==='winter';this.season=opt.season;this.own=[];
    this.dir=V3().set(0,1,0);this.moon=V3().set(0,1,0);this.lightDir=V3().set(0,1,0);this.night=0;this.gold=0;this.hour=-1;this.h=-1;this.el=0;this.K={tint:[0,0,0],lowT:[0,0,0],highT:[0,0,0],lo:[1,1,1],hi:[1,1,1]};this.T=LOOK[W?'winter':'summer'];this.key=C3();
    // old code reads these
    this.u={uSun:{value:this.dir},uZen:{value:C3()},uHor:{value:C3()},uGlow:{value:C3()},uSunC:{value:C3()},uNight:{value:0}};this.hemi=new THREE.HemisphereLight(0xffffff,0x888888,0);
    // --- air table, with the brightness of each rung set by the look and a painter's touch near sunset
    const air=this.air=new Air({turb:W?.75:1.05,snow:W?1:0}),{NU,NV,NE,A,B}=air,tmp={};this.mean=[];
    for(let n=0;n<NE;n++){const e=SUN_EL[n],g=Math.exp(-(((e-4)/7)**2)),bv=Math.exp(-(((e+2.2)/2.4)**2)),rd=ss(7,-1,e),gl=[1.35+.27*rd,.62-.13*rd,.20-.09*rd];
      for(let j=0;j<NV;j++)for(let i=0;i<NU;i++){const o=((n*NV+j)*NU+i)*3,l=(B[o]+B[o+1]+B[o+2])/3*1.15,low=Math.exp(-j/18)*g,blue=ss(5,14,e),v=Math.exp(-(((j/NV-.30)/.13)**2))*ss(.45,.8,i/NU)*bv;for(let q=0;q<3;q++){B[o+q]+=(l*gl[q]-B[o+q])*.86*g;A[o+q]*=(1+([1.27,.84,.62][q]-1)*low)*(1+([1.75,.98,1.18][q]-1)*v)*(1+((W?[.88,.93,1.11]:[.91,.955,1.08])[q]-1)*blue)}}
      for(let k=0;k<NUM.length;k++)tmp[NUM[k]]=0;const m=air.mean(n,e),K=look(this.T,e,{...this.K,...tmp}),s=K.lum/Math.max(lum(m),1e-6);for(let i=n*NV*NU*3;i<(n+1)*NV*NU*3;i++){A[i]*=s;B[i]*=s}this.mean.push(m.map(v=>v*s))}
    const d=new Uint16Array(NU*2*NV*NE*4),H=THREE.DataUtils.toHalfFloat;for(let n=0;n<NE;n++)for(let j=0;j<NV;j++)for(let i=0;i<NU;i++){const o=((n*NV+j)*NU+i)*3,a=((n*NV+j)*NU*2+i)*4,b=a+NU*4;for(let q=0;q<3;q++){d[a+q]=H(A[o+q]);d[b+q]=H(B[o+q])}d[a+3]=d[b+3]=15360}
    const t3=this.tab=new THREE.Data3DTexture(d,NU*2,NV,NE);t3.format=THREE.RGBAFormat;t3.type=THREE.HalfFloatType;t3.minFilter=t3.magFilter=THREE.LinearFilter;t3.wrapS=t3.wrapT=t3.wrapR=THREE.ClampToEdgeWrapping;t3.needsUpdate=true;this.own.push(t3);
    // --- everything the shaders follow
    const c=()=>uniform(C3()),v=()=>uniform(V3()),f=(x=0)=>uniform(x);
    const g=this.g={sun:v(),moon:v(),key:v(),sh:uniform(new THREE.Vector2(1,0)),z:f(),ns:f(),tint:c(),disc:f(),moonC:c(),city:c(),mGlow:c(),low:c(),high:c(),amb:c(),fA:c(),fS:c(),fT:c(),fM:c(),fk:f(1e-4),H:f(200),mist:f(),envK:f(1),envS:f(1),envT:c(),gnd:c(),wall:c(),shade:c(),ember:c(),aur:f(),star:uniform(new THREE.Matrix3()),oA:uniform(new THREE.Vector2()),oB:uniform(new THREE.Vector2()),mixB:f(0),T:f()};
    const zc=g.z.add(.5).div(NE),NZ=[.0024,.0052,.0155],NH=[.0085,.0165,.040];this.NZ=NZ;this.NH=NH;
    const skyL=d=>{const h=normalize(d.xz.add(vec2(1e-5,0))),x=acos(clamp(dot(h,g.sh),-1,1)).div(Math.PI).mul(NU-1).add(.5).div(2*NU),y=sqrt(asin(clamp(d.y,0,1)).div(Math.PI/2)).mul(NV-1).add(.5).div(NV),m=dot(d,g.sun);return texture3D(t3,vec3(x,y,zc)).level(0).rgb.mul(m.mul(m).add(1).mul(.0596831)).add(texture3D(t3,vec3(x.add(.5),y,zc)).level(0).rgb.mul(min(hg(m,.76),.8).mul(.55)))};
    // the dark sky: deep blue, a soft ring of moonlight, the city's own glow low down
    const nightL=d=>{const y=d.y.max(0);return mix(vec3(...NH),vec3(...NZ),pow(y,.45)).add(g.mGlow.mul(min(hg(dot(d,g.moon),.68),1.2))).add(g.city.mul(exp(y.mul(-7)))).mul(g.ns)};
    const hazeCol=(d,k=float(1))=>{const m=dot(normalize(d.xz.add(vec2(1e-5,0))),g.sh);return mix(mix(g.fA,g.fS,smoothstep(-1,0,m)),g.fT,smoothstep(0,.8,m)).add(g.fM.mul(min(hg(dot(d,g.key),.62),.45).mul(4).mul(k)))};
    const NB=64,nb=noiseBlock(NB,6),nd=new Uint16Array(nb.length);for(let i=0;i<nb.length;i++)nd[i]=H(nb[i]);const nt=new THREE.Data3DTexture(nd,NB,NB,NB);nt.format=THREE.RedFormat;nt.type=THREE.HalfFloatType;nt.minFilter=nt.magFilter=THREE.LinearFilter;nt.wrapS=nt.wrapT=nt.wrapR=THREE.RepeatWrapping;nt.needsUpdate=true;this.own.push(nt);const n3=p=>texture3D(nt,p.div(6).add(.5/NB)).level(0).r;
    // --- cloud pictures: one shown, one being painted
    const pic=(w,h)=>{const rt=new THREE.RenderTarget(w,h,{type:THREE.HalfFloatType,depthBuffer:false});rt.texture.wrapS=THREE.RepeatWrapping;rt.texture.minFilter=rt.texture.magFilter=THREE.LinearFilter;this.own.push(rt);return rt};
    const w=[1024,2304,3584][Q],h=[256,576,896][Q];this.pA=pic(w,h);this.pB=pic(w,h);const cu=this.cu={S:v(),cover:f(.3),alto:f(.2),cirrus:f(.5),W:uniform(new THREE.Vector2()),base:f(W?1.15:1.35),top:f(W?2.7:3.5)};
    this.cm=clouds([56,96,140][Q],[3,4,5][Q],cu,[2,1.3,1][Q],n3);this.own.push(this.cm);const tA=this.tA=texture(this.pA.texture),tB=this.tB=texture(this.pB.texture),tE=this.tE=texture(this.pA.texture);
    this.ar=pic([512,1024,1536][Q],[128,192,256][Q]);this.am=new THREE.NodeMaterial();this.aT=f(12);this.am.fragmentNode=vec4(aurora(domeDir(),Q,this.aT,n3),1);this.own.push(this.am);const aT=texture(this.ar.texture);
    const dome=env=>{const m=new THREE.MeshBasicNodeMaterial({side:THREE.BackSide,depthWrite:false,fog:false});
      m.colorNode=Fn(()=>{const d=(env?normalize(positionLocal):normalize(positionWorld.sub(cameraPosition))).toVar(),up=max(d.y,0).toVar(),du=vec3(d.x,up,d.z),mu=dot(d,g.sun).toVar(),c=skyL(du).mul(mix(vec3(1),g.ember,exp(up.mul(-6.5)))).toVar();
        If(g.ns.greaterThan(.002),()=>{c.addAssign(nightL(d));if(!env){c.addAssign(stars(g.star.mul(d),g.T).mul(smoothstep(.0,.25,up)).mul(g.ns));
            const mm=dot(d,g.moon),q=d.sub(g.moon.mul(mm)),r=length(q).div(.0100),disc=smoothstep(1,.92,r).mul(step(0,mm)),mare=mx_noise_float(q.mul(230)).mul(.5).add(mx_noise_float(q.mul(560)).mul(.25));If(r.lessThan(1.05).and(mm.greaterThan(0)),()=>{c.assign(mix(c,vec3(2.3,2.45,2.7).mul(float(.82).add(mare.mul(.5))).mul(g.ns),disc))});c.addAssign(g.moonC.mul(exp(r.mul(-.42)).mul(.35).mul(step(0,mm))))}
          If(g.aur.greaterThan(.002),()=>{c.addAssign(aT.sample(domeUV(du)).rgb.mul(g.aur))})});
        if(!env)c.addAssign(g.tint.mul(smoothstep(1.12,.9,acos(clamp(mu,-1,1)).div(.0080)).mul(g.disc)));
        // slide each picture along the cloud deck by the wind since it was painted
        const slid=(tx,o)=>{const p=du.mul(shell(du,H0)).toVar(),x=p.xz.sub(o).toVar(),y=float(H0).sub(dot(x,x).div(2*RG)).max(0);return tx.sample(domeUV(normalize(vec3(x.x,y,x.y))))};
        const q=env?tE.sample(domeUV(du)):mix(slid(tA,g.oA),slid(tB,g.oB),g.mixB),al=q.a.oneMinus(),far=exp(shell(du,2).div(-46)).toVar();
        c.assign(c.mul(q.a).add(g.low.mul(q.r).add(g.high.mul(q.g)).add(g.amb.mul(q.b)).mul(far)).add(c.mul(al).mul(far.oneMinus())));
        // haze lies on the horizon; below it there is only haze
        c.assign(mix(c,hazeCol(d),exp(up.mul(-22)).mul(mix(float(.70),float(.5),g.ns)).max(step(d.y,0))));
        if(env){const lit=dot(normalize(d.xz.add(vec2(1e-5,0))),g.key.xz).negate().max(0).mul(.85).add(.10);c.assign(mix(c,g.wall.mul(lit).add(g.shade),smoothstep(.42,.10,up).mul(.55)))}
        if(env){const l=dot(c,vec3(.2126,.7152,.0722));c.assign(min(mix(vec3(l),c,g.envS).mul(g.envT).mul(g.envK),vec3(18)))}return c})();
      const ge=new THREE.SphereGeometry(1,48,32),k=new THREE.Mesh(ge,m);k.scale.setScalar(7000);k.frustumCulled=false;k.renderOrder=900;this.own.push(ge,m);return k};
    this.dome=dome(false);this.dome.name='sky';this.mat=this.dome.material;scene.add(this.dome);
    const es=this.es=new THREE.Scene();es.add(dome(true));const gg=new THREE.CircleGeometry(6000,40).rotateX(-Math.PI/2),gm=new THREE.MeshBasicNodeMaterial({fog:false});gm.colorNode=g.gnd.mul(g.envK);const gd=new THREE.Mesh(gg,gm);gd.position.y=-12;es.add(gd);this.own.push(gg,gm);
    // --- haze: thins with height, starts well behind the action, eats red last, glows toward the light
    scene.fog=null;scene.fogNode=Fn((_,b)=>{const v=positionWorld.sub(cameraPosition).toVar(),D=length(v).toVar(),d=v.div(D.max(1e-3)).toVar(),y0=max(cameraPosition.y,0).toVar(),y1=max(positionWorld.y,0).toVar();
      const seg=H=>{const a=exp(y0.div(H).negate()),c=exp(y1.div(H).negate()),dy=y1.sub(y0).div(H);return abs(dy).lessThan(.02).select(a,a.sub(c).div(dy.abs().lessThan(.02).select(float(1),dy)))};
      const od=exp(max(D.sub(25),0).div(-1400)).oneMinus().mul(1400).mul(g.fk).mul(seg(g.H)).add(max(D.sub(170),0).mul(g.mist).mul(seg(float(9)))).add(max(D.sub(2300),0).mul(3.2e-4)),T=exp(vec3(.86,1,1.2).mul(od).negate()).toVar(),add=b.material.blending===THREE.AdditiveBlending;
      return vec4(add?output.rgb.mul(T):output.rgb.mul(T).add(hazeCol(d,smoothstep(30,800,D)).mul(T.oneMinus())),output.a)})();
    this.sun=engine.sun;scene.add(engine.bounce.light);engine.bounce.reset();this.phase='idle';this.tt=0;this.t=null;this.f=0;this.mk=V3();this.pic=0;this.ai=0;
  }
  // called about once a second by the clock. Small steps are eased in update(); a jump repaints everything at once
  set(hour){const first=this.hour<0;this.hour=hour;const d=Math.abs(((hour-this.h+36)%24)-12);if(first||d>.4){this.h=hour;this.compute();this.jump()}else if(this.t===null){this.h=hour;this.compute()}}
  compute(){const h=this.h,W=this.winter,K=this.K,g=this.g,U0=this.u,e=this.el=path((W?-23.2:21)*RAD,(h-NOON)*15*RAD,this.dir),me=path((W?20:3)*RAD,(h-(W?.6:1))*15*RAD,this.moon);look(this.T,e,K);
    const n=this.night=1-ss(-9,1,e),ns=1-ss(-11,-2.5,e),am=h<12?1:0;this.gold=Math.exp(-(((e-3)/8.5)**2))*(1-n);
    // the light: the sun until it is well down, then the moon. Both are out between, so nothing jumps
    const byMoon=e<-3.2,L=this.lightDir.copy(byMoon?this.moon:this.dir);if(L.y<.02){L.y=.02;L.normalize()}const mI=(W?1.0:1.35)*ss(-4,-9,e)*ss(1,14,me),I=byMoon?mI:K.I;
    if(byMoon)this.key.setRGB(.52,.69,1);else this.key.setRGB(...K.tint);if(am&&!byMoon){this.key.g+=(1-this.key.g)*.10;this.key.b+=(1-this.key.b)*.12}
    g.sun.value.copy(this.dir);g.moon.value.copy(this.moon);g.key.value.copy(L);const sl=Math.hypot(this.dir.x,this.dir.z)||1;g.sh.value.set(this.dir.x/sl,this.dir.z/sl);const z=g.z.value=rung(e);g.ns.value=ns;g.tint.value.setRGB(...K.tint);g.disc.value=70*ss(-1.2,1.5,e);
    // stars wheel around the pole
    const a=-(h-1)*15*RAD,px=0,py=Math.sin(LAT),pz=-Math.cos(LAT),co=Math.cos(a),si=Math.sin(a),q=1-co;g.star.value.set(co+px*px*q,px*py*q-pz*si,px*pz*q+py*si,py*px*q+pz*si,co+py*py*q,py*pz*q-px*si,pz*px*q-py*si,pz*py*q+px*si,co+pz*pz*q);
    const mv=ss(-1,10,me);g.moonC.value.setRGB(.35*mv,.5*mv,.8*mv).multiplyScalar(ns);g.mGlow.value.setRGB(.010,.016,.030).multiplyScalar(mv);g.city.value.setRGB(.052,.034,.021).multiplyScalar(W?1.35:1);
    // mean sky light, by day from the table and by night from the dark sky
    const i=Math.min(this.mean.length-2,z|0),f=z-i,mA=this.mean[i],mB=this.mean[i+1],avg=this.avg||(this.avg=[0,0,0]),nm=[.0075,.0118,.0255];for(let k=0;k<3;k++)avg[k]=mA[k]*(1-f)+mB[k]*f+nm[k]*ns;
    const lo=g.low.value.setRGB(...K.lowT).multiplyScalar(K.low),hi=g.high.value.setRGB(...K.highT).multiplyScalar(K.high);if(byMoon){const m=mI*.42;lo.r+=.52*m;lo.g+=.69*m;lo.b+=m;hi.r+=.52*m*1.2;hi.g+=.69*m*1.2;hi.b+=m*1.2}
    // cloud undersides catch the street lights
    const gy=lum(avg)*1.04,dy=.5*ss(0,10,e);g.amb.value.setRGB(avg[0]+(gy-avg[0])*dy+.010*ns,avg[1]+(gy-avg[1])*dy+.006*ns,avg[2]+(gy-avg[2])*dy+.002*ns);
    // embers: the lowest air at sunset and sunrise is redder than plain physics says, as every prairie photo shows
    const em=ss(7,.5,e)*ss(-8,-3,e),E3=g.ember.value.setRGB(1+.10*em,1-.24*em,1-.46*em);
    // haze colours, read off the sky just above the horizon
    const o=this._o||(this._o=[0,0,0]),b=this._b||(this._b=[0,0,0]),hz=(c,az,k)=>{this.air.at(4*RAD,az,z,e,o);this.air.at(9*RAD,az,z,e,b);const v=c.value,N=this.NH,Y=g.city.value;v.setRGB((o[0]*.55+b[0]*.45)*k*E3.r+(N[0]*.8+Y.r*.55)*ns,(o[1]*.55+b[1]*.45)*k*E3.g+(N[1]*.8+Y.g*.55)*ns,(o[2]*.55+b[2]*.45)*k*E3.b+(N[2]*.8+Y.b*.55)*ns)};
    hz(g.fA,Math.PI,.92);hz(g.fS,Math.PI/2,.90);hz(g.fT,(48-26*this.gold)*RAD,.82);g.fM.value.copy(this.key).multiplyScalar(I*(byMoon?.01:.055));
    const mist=K.mist*(am&&e<16?1.7:1);g.fk.value=K.fog*1e-4;g.H.value=K.H;g.mist.value=mist*1e-4;
    // light on the ground for the sky-light picture
    const B=this.engine.bounce,sy=Math.max(0,L.y),al=W?[.78,.81,.87]:[.16,.16,.11],G=g.gnd.value,gs=I*sy/Math.PI*(B.on?.25:.7);G.setRGB(al[0]*(gs*this.key.r+avg[0]*.7),al[1]*(gs*this.key.g+avg[1]*.7),al[2]*(gs*this.key.b+avg[2]*.7));B.look(this.key,I*(2.3-.9*ss(12,40,e)),sy,W);
    const wl=I/Math.PI*(B.on?.16:.42);g.wall.value.setRGB(wl*this.key.r,wl*this.key.g*.86,wl*this.key.b*.72);g.shade.value.setRGB(avg[0]*.42+.012*ns,avg[1]*.38+.007*ns,avg[2]*.34+.003*ns);
    g.envS.value=1-.40*ss(5,22,e);const pk=Math.exp(-(((e+1.2)/3.4)**2));g.envT.value.setRGB(1-.27*pk,1+.02*pk,1+.12*pk);this.lumN=Math.max(lum(avg),.004);this.scene.environmentIntensity=K.env*this.lumN;
    g.aur.value=ns*(W?1:.42)*(.55+.45*Math.sin(h*2.1+1))*ss(-7,-12,e);
    // weather through the day: high feathers in the morning, fair-weather cumulus after noon, clearing at dusk
    const cu=this.cu,pm=ss(9.5,14.5,h)*(1-ss(18.5,22,h));this.cov=W?.18+.06*pm-.10*ns:.17+.10*pm-.09*ns;this.cir=W?.62+.2*this.gold:.50+.4*this.gold;this.alt=W?.2+.3*this.gold:.14+.38*this.gold;
    const E=this.engine;E.sunLight(L,this.key,I);K.night=n>.5;K.winter=W;E.setLook(K);
    U.night.value=n;U.sunDir.value.copy(L);U.sunCol.value.copy(this.key).multiplyScalar(Math.min(1.3,I/8));
    U0.uNight.value=n;this.air.at(1.45,0,z,e,o);U0.uZen.value.setRGB(o[0]+this.NZ[0]*ns,o[1]+this.NZ[1]*ns,o[2]+this.NZ[2]*ns);U0.uHor.value.copy(g.fS.value);U0.uGlow.value.copy(g.fT.value);U0.uSunC.value.setRGB(...K.tint).multiplyScalar(Math.max(0,1-n*1.4))}
  startPic(t){const cu=this.cu;cu.S.value.copy(this.lightDir);this.mk.copy(this.lightDir);cu.cover.value=this.cov;cu.alto.value=this.alt;cu.cirrus.value=this.cir;cu.W.value.copy(WIND).multiplyScalar(-t);this.tB0=t}
  jump(){const nx=16,ny=[4,12,20][this.q],t=this.tt;this.startPic(t);tile(this.r,this.pA,this.cm,nx,ny,0,nx*ny);this.tA.value=this.tE.value=this.pA.texture;this.tA0=t;this.g.mixB.value=0;this.phase='idle';this.wait=0;tile(this.r,this.ar,this.am,6,1,0,6);
    this.g.envK.value=1/this.lumN;if(!this.light){this.light=new SkyLight(this.r,this.es,256);this.scene.environment=this.env=this.light.live.texture}else this.light.snap();this.engine.main&&(this.engine.main.adapt=0);this.engine.bounce.jump();if(this.engine.csm)this.engine.csm.force=true}
  update(p,time){if(this.hour<0)return;const dt=this.t===null?0:Math.min(.1,Math.max(0,time-this.t));this.t=time;this.tt+=dt;const g=this.g,cam=this.engine.camera;g.T.value=this.tt;U.time.value=time;this.dome.position.copy(cam?cam.position:p);this.engine.bounce.update(cam,this.pace(cam.position,dt));
    let d=((this.hour-this.h+36)%24)-12;if(Math.abs(d)>1e-5){this.h=(this.h+d*(1-Math.exp(-dt*1.4))+24)%24;if(this.f%3===0)this.compute()}this.f++;
    // paint the next cloud picture, fade it in, renew the sky light, rest
    const nx=16,ny=[4,12,20][this.q],n=nx*ny;
    if(this.phase==='paint'){const k=this.q?1:.5;this.pic=Math.min(n,this.pic+Math.max(1,Math.round(k)));tile(this.r,this.pB,this.cm,nx,ny,this.pic-1,this.pic);if(this.pic===n){this.phase='fade';this.tB.value=this.tE.value=this.pB.texture;g.mixB.value=0;g.envK.value=1/this.lumN;this.light.start()}}
    else if(this.phase==='fade'){g.mixB.value=Math.min(1,g.mixB.value+dt/2.5);this.light.step();if(g.mixB.value>=1&&!this.light.busy){const a=this.pA;this.pA=this.pB;this.pB=a;this.tA.value=this.pA.texture;this.tA0=this.tB0;g.mixB.value=0;this.phase='idle';this.wait=0}}
    else{this.wait+=dt;if(this.wait>25||this.mk.dot(this.lightDir)<Math.cos(1.1*RAD)){this.pic=0;this.startPic(this.tt);this.phase='paint'}}
    g.oA.value.copy(WIND).multiplyScalar(this.tt-this.tA0);g.oB.value.copy(WIND).multiplyScalar(this.tt-(this.tB0??this.tt));
    if(g.aur.value>.003){if(!this.ai)this.aT.value+=Math.min(1,this.tt-(this.at??this.tt));if(!this.ai)this.at=this.tt;tile(this.r,this.ar,this.am,6,1,this.ai,this.ai+1);this.ai=(this.ai+1)%6}}
  // how fast the eye travels, metres a second
  pace(p,dt){const o=this.eye||(this.eye=p.clone()),v=dt?o.distanceTo(p)/dt:0;o.copy(p);return v}
  dispose(){const s=this.scene;s.remove(this.dome);this.engine.bounce.light.removeFromParent();s.fogNode=null;s.environment=null;this.light?.dispose();for(const o of this.own)o.dispose()}
}
