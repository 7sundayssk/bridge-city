// Renderer, post chains, sun light, quality scaling. The look (exposure, grade, shafts...) comes from sky.js through setLook().
// Engine owns the canvas and one View per scene. The city is engine.main; the house, the fight ring and so on get their own View on first render.
import * as THREE from 'three/webgpu';
import {Fn,If,Loop,pass,mrt,output,context,normalView,velocity,vec2,vec3,vec4,mix,uniform,uv,screenUV,screenCoordinate,smoothstep,step,float,int,length,dot,luminance,texture,rtt,exp,log2,pow,max,min,abs,clamp,fract,sin,floor,interleavedGradientNoise,sRGBTransferOETF,time} from 'three/tsl';
import {ao} from 'three/addons/tsl/display/GTAONode.js';import {sss} from './contact.js';import {Upscale} from './upscale.js';import {bloom} from 'three/addons/tsl/display/BloomNode.js';
import {StreetShadow} from './shadow.js';import {Bounce} from './bounce.js';import {mainBegin,mainEnd,mergeStatic,plainFar,WARM} from './cull.js';import {FRAME} from './pool.js';
// Pictures on surfaces are chosen for the size of the finished picture, not for the small one the 3D passes draw: without this, shop signs and brick stay as soft as the small picture.
const MIP=uniform(0),GRAD=uniform(1);{const T=THREE.TextureNode.prototype,gen=T.generateSnippet;T.generateSnippet=function(b,name,at,level,bias,depth,cmp,grad,gather,...rest){const t=this.value;
  if(b.context.sharpMip&&b.shaderStage==='fragment'&&!level&&!cmp&&!gather&&this.sampler!==false&&!t.isDepthTexture&&!t.isRenderTargetTexture&&!t.isCubeTexture&&(t.generateMipmaps||t.mipmaps?.length>1)){
    if(grad){const k=GRAD.build(b,'float');grad=grad.map(g=>`( ${g} * ${k} )`)}else{const k=MIP.build(b,'float');bias=bias?`( ${bias} + ${k} )`:k}}
  return gen.call(this,b,name,at,level,bias,depth,cmp,grad,gather,...rest)}}
const LW=vec3(.2126,.7152,.0722),V3=()=>new THREE.Vector3();
export class Engine{
  constructor(opt){this.opt=opt;this.quality=opt.quality;this.scale=1;this.ease=0;this.acc=0;this.n=0;this.fps=60;this.views=new Map();this.info={}}
  async init(){
    const r=this.renderer=new THREE.WebGPURenderer({antialias:false,forceWebGL:!!this.opt.webgl,powerPreference:'high-performance'});
    r.toneMapping=THREE.NoToneMapping;r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFShadowMap;r.info.autoReset=false;await r.init();
    // three sends every 'dynamic' buffer to the graphics card again on each pass, changed or not (12 MB a frame for the trees alone): send only what changed
    {const A=r._attributes,up=A.update;A.update=function(a,t){const b=a.isInterleavedBufferAttribute?a.data:a,d=this.get(a);if(d.version!==undefined&&b.usage===THREE.DynamicDrawUsage&&d.sent===b.version)return;up.call(this,a,t);d.sent=b.version}}
    this.camera=new THREE.PerspectiveCamera(58,innerWidth/innerHeight,.12,9000);this.scene=new THREE.Scene();this.isGPU=!!r.backend.isWebGPUBackend;
    const L=this.sun=new THREE.DirectionalLight(0xffffff,1);L.castShadow=true;const m=[1024,2048,2048][this.quality];L.shadow.mapSize.set(m,m);L.shadow.camera.near=1;L.shadow.camera.far=900;L.shadow.bias=-.0002;L.shadow.normalBias=.06;L.shadow.radius=2;
    this.resize();addEventListener('resize',()=>this.resize());
    this.main=new View(this,this.scene,this.camera,L);this.views.set(this.scene,this.main);return this}
  // The canvas always has the full size of the screen (up to 3.7, 2.1 or, on a phone, 1 million pixels). Only the 3D passes are smaller: scale, 0.6 to 1 of it, and Upscale rebuilds the rest over time.
  resize(){const w=innerWidth,h=innerHeight,q=this.quality,r=this.renderer,pr=Math.min(devicePixelRatio||1,Math.sqrt([1.05e6,2.1e6,3.7e6][q]/(w*h))),d=r.domElement,W=d.width,H=d.height;r.setPixelRatio(pr);r.setSize(w,h,false);d.style.width=w+'px';d.style.height=h+'px';
    if(d.width!==W||d.height!==H){const out=d.width*d.height,o=this.top;this.top=Math.max(.6,Math.min(1,Math.sqrt([.62e6,1.5e6,2.6e6][q]/out)));if(!this.opt.fixed||!o)this.scale=o?Math.min(this.scale,this.top):Math.min(this.top,q?1:Math.max(.6,Math.sqrt(.48e6/out)))}
    for(const v of[{camera:this.camera},...this.views.values()]){v.camera.aspect=w/h;v.camera.updateProjectionMatrix();if(v.u){v.u.aspect.value=w/h}}this.inner()}
  // the size of the 3D passes and how much the shading helpers may cost (ease 0, 1, 2)
  inner(){const s=this.scale;MIP.value=Math.log2(s);GRAD.value=s;for(const v of this.views.values())v.inner(s,this.ease);if(this.csm)this.csm.C.forEach((c,i)=>{c.rhythm??=c.every;c.every=this.ease>1&&i>=this.quality?c.rhythm*2:c.rhythm})}
  // waits, without holding the page, until the graphics card has done all it was given: a big upload right behind a pile of work would block instead
  idle(){return this.isGPU?this.renderer.backend.device.queue.onSubmittedWorkDone():null}
  // sun or moon. Safe to call every frame: only the first call builds the shadow cascades.
  sunLight(dir,color,intensity){
    const L=this.sun;L.color.set(color);L.intensity=intensity;L.position.copy(dir).multiplyScalar(300);(this.sunDir||(this.sunDir=V3())).copy(dir).normalize();if(this.csm)return;
    const c=this.csm=new StreetShadow(L,{quality:this.quality,frame:this.main.u.frame});L.shadow.shadowNode=c;this.scene.add(L,L.target)}
  setLook(k){this.main.setLook(k)}
  // any scene, any camera. look: optional setLook values for scenes with their own light
  render(scene,camera,dt,look){let v=this.views.get(scene);if(!v){v=new View(this,scene,scene===this.scene?this.camera:new THREE.PerspectiveCamera(50,innerWidth/innerHeight,.05,2000),null);this.views.set(scene,v);v.setLook({...PLAIN,...look})}
    if(camera!==v.camera){camera.updateMatrixWorld();const c=v.camera;c.near=camera.near;c.far=camera.far;c.fov=camera.fov;c.aspect=camera.aspect;c.updateProjectionMatrix();camera.matrixWorld.decompose(c.position,c.quaternion,c.scale);c.layers.mask=camera.layers.mask}
    if(v===this.main&&this.isGPU&&!this.warmed){this.warmed=true;this.warm(dt)}this.renderer.info.reset();v.render(dt);FRAME.ms=0;const i=this.renderer.info.render;this.info={calls:i.drawCalls,tris:i.triangles,scale:+this.scale.toFixed(2),ease:this.ease};this.pace(dt)}
  // A computer that never saw the game has some 190 pipelines to make, two minutes of work for one core. They are made side by side behind the loading screen, and the page stays alive:
  // 1. short turns: after 120 ms of new shaders and uploads the rest of the city is left out of that picture and comes in the next turn.
  // 2. a line for the pipelines: the browser draws the page itself with the same few threads. With all 190 in front of it, it stood still until the last one was done (8 s).
  // frame() draws one frame, tell(done, all) moves the bar. Only main.render is cut into turns: other pictures (ground, sky light) are drawn once and must be whole.
  async prepare(frame,tell){if(!this.isGPU)return frame();const r=this.renderer,P=r._pipelines,D=r.backend.device,M=this.main,make=D.createRenderPipelineAsync,draw=r._renderObjectDirect,room=navigator.hardwareConcurrency||4,all=[],line=[];let dry=true,city=false,t0=0,left=0,busy=0,n=0;
    const next=()=>{while(busy<room&&line.length){const[d,ok,no]=line.shift();busy++;make.call(D,d).then(ok,no).finally(()=>{busy--;next()})}};
    D.createRenderPipelineAsync=d=>new Promise((ok,no)=>{line.push([{...d,multisample:{...d.multisample}},ok,no]);next()}); // a copy: three uses one description for all
    P.updateForRender=o=>{const k=all.length;P.getForRender(o,city?all:null);for(const q of all.slice(k))q.then(()=>tell(++n,all.length))};
    r._renderObjectDirect=function(o,m,s,c,l,g,clip,id){// only look whether three knows this object: one that is made here and never drawn would later be built outside its picture and spoil the shader for all of its kind
      if(city&&!o.isQuadMesh){const k=[o,m,this._currentRenderContext,l],src=this._currentSourceMaterial;if(src!==null)k.push(src);if(!this._objects.getChainMap(id).get(k)){const t=performance.now();t0||=t;if(t-t0>120){left++;return}}}draw.call(this,o,m,s,c,l,g,clip,id)};
    M.render=dt=>{if(dry)return;city=true;try{View.prototype.render.call(M,dt)}finally{city=false}};
    // the first turn is dry: the city gets ready, nothing is drawn
    const turn=async()=>{left=t0=0;r._nodes.nodeFrame.update();frame();await new Promise(q=>setTimeout(q))};
    try{await turn();dry=false;await this.idle();do{this.warmed=false;await turn()}while(left);for(let k=0,from=-1;k<3&&from<all.length;k++){from=all.length;do await turn();while(left);await Promise.all(all)}}
    finally{delete D.createRenderPipelineAsync;delete P.updateForRender;delete r._renderObjectDirect;delete M.render}}
  // behind the loading screen: one picture with every kind of thing in it, in every shadow map too, so that shaders and pipelines are ready before the first drive
  warm(dt){const seen=new Set(),undo=[],set=(o,k,v)=>{if(o[k]!==v){undo.push([o,k,o[k]]);o[k]=v}},lamp=o=>{let l=false;o.traverse(q=>{if(q.isLight)l=true});return l};
    this.scene.traverse(o=>{const g=o.geometry,m=o.material;if(!g||!m)return;const k=[[m].flat().map(q=>q.uuid),Object.keys(g.attributes),o.isInstancedMesh?1+!!o.instanceColor:0,!!o.isSkinnedMesh,o.castShadow,o.receiveShadow].join();if(seen.has(k))return;const up=[];let lod=null;for(let p=o;p&&p!==this.scene;p=p.parent){if(!p.visible)up.push(p);if(p.isLOD)lod=p}
      if(up.some(lamp))return; // a hidden lamp would change every shader
      seen.add(k);for(const p of up)set(p,'visible',true);if(lod)set(lod,'autoUpdate',false);/* or three hides it again */set(o,'frustumCulled',false)});
    WARM.on=true;if(this.csm)this.csm.force=true;try{this.main.render(dt)}finally{WARM.on=false;for(const[o,k,v]of undo.reverse())o[k]=v;if(this.csm)this.csm.force=true}}
  drop(scene){const v=this.views.get(scene);if(v&&v!==this.main){v.dispose();this.views.delete(scene)}}
  // Once a second: too slow, then first cheaper contact shadows, AO and far shadow maps, only after that a smaller inner picture. Never under 0.6.
  pace(dt){this.n++;this.acc+=dt;if(this.acc>1){this.fps=this.n/this.acc;this.n=this.acc=0;if(!this.opt.fixed){const s=this.scale,e=this.ease,E=this.quality?2:0,f=this.fps,T=this.goal=f>(this.goal||60)*1.06?60:this.goal||60;
      // drops that bought nothing: the browser is capped (battery saver, 30 Hz) or the CPU is the limit, so give the sharpness back
      if(f<T*.8&&(e<E||s>.6)){if(this.drops>=E+2&&f<this.from.f*1.06){this.goal=f;this.scale=this.from.s;this.ease=this.from.e;this.drops=0}else{if(!this.drops)this.from={f,s,e};this.drops=(this.drops||0)+1;if(e<E)this.ease=f<T*.6?E:e+1;if(e>=E||f<T*.6)this.scale=Math.max(.6,s*.88);this.calm=this.rose?30:6}this.hold=this.calm;this.rose=false}
      else{this.drops=0;if(f>T*.975&&(s<this.top||e>0)&&!(this.hold>0)){if(s<this.top)this.scale=Math.min(this.top,s*1.06);else this.ease=e-1;this.hold=this.calm||6;this.rose=true}else if(!(this.hold>0))this.rose=false}
      this.hold=(this.hold||0)-1;if(s!==this.scale||e!==this.ease)this.inner()}}}
}
// groups that never move: their little parts are welded together before the first picture
const STILL={bridges:null,ponds:null,water:'river-mud'};
const PLAIN={exposure:1,contrast:1.05,sat:1.04,lo:[.97,1,1.05],hi:[1.02,1,.97],bloom:.08,bloomT:2.4,shaft:0,flare:0,key:.3,tint:[1,.9,.8]};
export class View{
  constructor(e,scene,camera,sun){this.e=e;this.renderer=e.renderer;this.quality=e.quality;this.scene=scene;this.camera=camera;this.sun=sun;this.speedFx=uniform(0);this.flash=uniform(0);this.vig=uniform(1);
    // look: written by setLook()
    this.u={exposure:uniform(1),contrast:uniform(1.1),sat:uniform(1.1),lo:uniform(V3().set(1,1,1)),hi:uniform(V3().set(1,1,1)),shaft:uniform(0),flare:uniform(0),key:uniform(.3),local:uniform(.2),sunUV:uniform(new THREE.Vector2(.5,.5)),sunOn:uniform(0),sunCol:uniform(V3().set(1,.8,.6)),aspect:uniform(innerWidth/innerHeight),dt:uniform(1),frame:uniform(0),blur:uniform(0)};this.post();this.inner(e.scale,e.ease)}
  inner(s,ease){this.s=s;this.sp.setResolutionScale(s);this.small?.setResolutionScale(s);this.rays?.setResolutionScale(.5*s);this.bl.setResolutionScale(.5*s);if(this.ao)this.ao.resolutionScale=[.5,.42,.34][ease]*s;if(this.sss){this.sss.resolutionScale=[.5,.42,.34][ease]*s;this.sss.quality.value=[.35,.25,.18][ease]}
    // the first picture needs its jitter in the right size before anything is drawn
    const d=this.renderer.getDrawingBufferSize(new THREE.Vector2());this.taa.target.setSize(Math.floor(d.width*s),Math.floor(d.height*s))}
  dispose(){this.pl.dispose?.();for(const m of this.mt)m.dispose();this.zone?.dispose()}
  setLook(k){const u=this.u;u.exposure.value=k.exposure;u.contrast.value=k.contrast;u.sat.value=k.sat;u.lo.value.set(...k.lo);u.hi.value.set(...k.hi);u.shaft.value=k.shaft;u.flare.value=k.flare;u.key.value=k.key;u.local.value=k.local??.12;u.sunCol.value.set(...k.tint);this.bl.strength.value=k.bloom;this.bl.threshold.value=k.bloomT}
  post(){
    const {scene,camera,renderer,u}=this;const q=this.quality;const pl=this.pl=new THREE.RenderPipeline(renderer);pl.outputColorTransform=false;
    // see-through things (snowflakes, spray, glows) must leave the surface data under them alone, or blur and AO smear along them
    const solid=n=>Fn((_,b)=>b.material.transparent?vec4(0):vec4(n,1))();const keep=new THREE.BlendMode(THREE.NormalBlending);
    const sp=this.sp=pass(scene,camera),M=mrt(q>0?{output,normal:solid(normalView),velocity:solid(vec3(velocity,0))}:{output,velocity:solid(vec3(velocity,0))}).setBlendMode('velocity',keep);if(q>0)M.setBlendMode('normal',keep);sp.setMRT(M);
    const col=sp.getTextureNode('output'),dep=sp.getTextureNode('depth'),vel=sp.getTextureNode('velocity');
    if(this.sun)this.e.bounce=new Bounce(this.e);
    let hold=float(0);const cx={sharpMip:true};
    if(q>0){
      // AO dims sky light only and contact shadows dim the sun only: both are read inside the materials from last frame's result, moved along with each surface
      const a=this.ao=ao(dep,sp.getTextureNode('normal'),camera);a.resolutionScale=.5;a.useTemporalFiltering=true;a.radius.value=1.15;a.thickness.value=1.4;a.scale.value=1.35;a.samples.value=12;
      const back=screenUV.sub(velocity.mul(vec2(.5,-.5))),aT=texture(a.getTextureNode().value);cx.ao=Fn(()=>{const p=back.toVar(),e=vec2(1.5).div(vec2(aT.size(0))).toVar();return aT.sample(p.add(e.mul(vec2(.5,.17)))).r.add(aT.sample(p.add(e.mul(vec2(-.17,.5)))).r).add(aT.sample(p.add(e.mul(vec2(-.5,-.17)))).r).add(aT.sample(p.add(e.mul(vec2(.17,-.5)))).r).mul(.25)})();
      hold=hold.add(a.getTextureNode().r);
      if(q>1&&this.sun){const c=this.sss=sss(dep,camera,this.sun);c.resolutionScale=.5;c.useTemporalFiltering=true;c.maxDistance.value=.55;c.thickness.value=.16;c.quality.value=.35;c.shadowIntensity.value=.85;const cT=texture(c.getTextureNode().value);cx.shadow=cT.sample(back).r;cx.shadowLight=this.sun;hold=hold.add(c.getTextureNode().r)}
      }sp.contextNode=context(cx);
    let c=min(col.rgb,vec3(60)).add(hold.mul(1e-9));
    // light shafts: march from the pixel to the sun and count open sky
    if(q>0){const N=q>1?22:14;const sh=this.rays=rtt(Fn(()=>{const o=vec3(0).toVar();If(u.sunOn.mul(u.shaft).greaterThan(.003),()=>{const p=uv().toVar(),d=u.sunUV.sub(p).toVar(),st=d.div(N).toVar(),j=fract(interleavedGradientNoise(screenCoordinate.xy.add(u.frame.mul(5.588238)))),w=float(1).toVar();p.addAssign(st.mul(j));
        Loop({start:int(0),end:int(N),type:'int',condition:'<'},()=>{const ok=step(0,min(min(p.x,p.y),min(p.x.oneMinus(),p.y.oneMinus())));const s=step(.999995,dep.sample(p).r);o.addAssign(min(col.sample(p).rgb,vec3(5)).mul(s.mul(w).mul(ok)));w.mulAssign(.955);p.addAssign(st)});
        const r=length(d.mul(vec2(u.aspect,1)));o.mulAssign(exp(r.mul(-2.6)).mul(u.sunOn).mul(u.shaft).div(N))});return vec4(o,1)})(),null,null,{resolutionScale:.5,depthBuffer:false});const far=smoothstep(90,600,float(camera.near).div(max(dep.r.oneMinus(),1e-6)));c=c.add(sh.rgb.mul(mix(float(.10),float(1),far)))}
    const small=q>0?this.small=rtt(vec4(c,1),null,null,{depthBuffer:false}):col,t=this.taa=new Upscale(small,q>0?small.renderTarget:sp.renderTarget,dep,vel,camera,q>0),tx=t.getTextureNode();this.bl=bloom(tx,.07,.35,2.6);this.bl.smoothWidth.value=1.2;
    // metered exposure: one pixel, eased over time
    const mk=()=>new THREE.RenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:false,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});this.mt=[mk(),mk()];this.mIn=texture(new THREE.Texture());this.mPrev=texture(this.mt[0].texture);this.mOut=texture(this.mt[1].texture,vec2(.5));
    const mm=new THREE.NodeMaterial();mm.fragmentNode=Fn(()=>{const s=float(0).toVar(),w=float(0).toVar();Loop({start:int(0),end:int(12),type:'int',condition:'<',name:'i'},({i})=>{Loop({start:int(0),end:int(8),type:'int',condition:'<',name:'j'},({j})=>{const p=vec2(float(i).add(.5).div(12),float(j).add(.5).div(8)),k=exp(dot(p.sub(.5),p.sub(.5)).mul(-5)).mul(step(.999995,dep.sample(p).r).mul(-.72).add(1));s.addAssign(log2(clamp(dot(this.mIn.sample(p).rgb,LW),.004,6)).mul(k));w.addAssign(k)})});return vec4(mix(this.mPrev.sample(vec2(.5)).r,s.div(w),u.dt),0,0,1)})();this.mq=new THREE.QuadMesh(mm);
    // a 64 x 36 picture of how bright each part of the view is, so that a shaded street and the sky above it both keep their colour (as an eye, and every console game, does)
    if(q>0){this.zone=new THREE.RenderTarget(64,36,{type:THREE.HalfFloatType,format:THREE.RedFormat,depthBuffer:false});const zm=new THREE.NodeMaterial();zm.fragmentNode=Fn(()=>{const s=float(0).toVar();for(let j=0;j<4;j++)for(let i=0;i<5;i++)s.addAssign(log2(clamp(dot(this.mIn.sample(uv().add(vec2((i-2)/5/64,(j-1.5)/4/36))).rgb,LW),.002,8)));return vec4(s.div(20),0,0,1)})();zm.blending=THREE.CustomBlending;zm.blendSrc=THREE.ConstantColorFactor;zm.blendDst=THREE.OneMinusConstantColorFactor;this.zq=new THREE.QuadMesh(zm)}const zone=q>0?texture(this.zone.texture):null;
    pl.outputNode=Fn(()=>{const p=screenUV.toVar(),px=vec2(1).div(vec2(tx.size(0))).toVar();
      const c0=tx.sample(p).rgb.toVar(),o=c0.toVar();
      // sharpen what temporal AA softened, held inside the local range so edges never ring
      const a=tx.sample(p.add(vec2(px.x,0))).rgb,b=tx.sample(p.sub(vec2(px.x,0))).rgb,d=tx.sample(p.add(vec2(0,px.y))).rgb,e=tx.sample(p.sub(vec2(0,px.y))).rgb;const lo=min(min(min(a,b),min(d,e)),c0).toVar(),hi=max(max(max(a,b),max(d,e)),c0).toVar();
      o.assign(clamp(c0.add(c0.mul(4).sub(a).sub(b).sub(d).sub(e).mul(.22)),lo.mul(.92),hi.mul(1.06)));
      // motion blur of the world rushing by; anything nearer or moving differently is never smeared into it
      if(q>1){const v=vel.sample(p).xy.mul(vec2(.5,-.5)).mul(u.blur).toVar(),ln=length(v.div(px)).toVar();If(ln.greaterThan(1.5),()=>{v.mulAssign(min(float(1),float(18).div(ln)));const z=dep.sample(p).r.toVar(),j=interleavedGradientNoise(screenCoordinate.xy.add(u.frame.mul(5.588238))).sub(.5),s=o.toVar(),w=float(1).toVar();
          Loop({start:int(0),end:int(8),type:'int',condition:'<'},({i})=>{const f=float(i).add(.5).add(j).div(8).sub(.5),r=clamp(p.add(v.mul(f)),px,px.oneMinus()),v2=vel.sample(r).xy.mul(vec2(.5,-.5)).mul(u.blur);const same=smoothstep(.55,.15,length(v2.sub(v)).div(length(v).add(1e-5))),behind=step(z.sub(1e-5),dep.sample(r).r);const k=max(same,behind.mul(.6));s.addAssign(min(tx.sample(r).rgb,vec3(8)).mul(k));w.addAssign(k)});o.assign(mix(o,s.div(w),smoothstep(1.5,4,ln)))})}
      o.addAssign(this.bl.rgb);
      // lens: a few faint ghosts, only with the sun in the open
      if(q>0)If(u.sunOn.mul(u.flare).greaterThan(.003),()=>{const vis=float(0).toVar();for(const[x,y]of[[0,0],[.008,.004],[-.008,.006],[.003,-.012],[-.005,-.008]])vis.addAssign(step(.999995,dep.sample(clamp(u.sunUV.add(vec2(x,y)),.001,.999)).r).mul(.2));
        const ax=vec2(u.aspect,1),k=p.sub(.5).mul(ax),sv=u.sunUV.sub(.5).mul(ax).toVar(),g=vec3(0).toVar();for(const[f,r,am,cr,cg,cb]of[[-.35,.035,.05,1,.55,.25],[-.62,.075,.022,.35,.8,1],[-1.05,.13,.014,1,.7,.4],[.42,.022,.05,.6,1,.7]]){const l=length(k.sub(sv.mul(f))).div(r);g.addAssign(vec3(cr,cg,cb).mul(smoothstep(1,.82,l).mul(l.mul(.6).add(.4)).mul(am*.4)))}
        const dd=k.sub(sv).toVar(),R=length(dd),stk=exp(abs(dd.y).mul(-190)).mul(exp(abs(dd.x).mul(-3.2))).mul(.10);g.addAssign(u.sunCol.mul(stk.add(exp(R.mul(-9)).mul(.06))));o.addAssign(g.mul(vis.mul(u.sunOn).mul(u.flare)))});
      // exposure leans toward the metered level without flattening the scene
      const ev=clamp(log2(u.key).sub(this.mOut.r).mul(.5),-.85,.85).toVar();
      if(zone){const l=log2(max(dot(c0,LW),.002)).toVar(),s=float(0).toVar(),w=float(1e-3).toVar();for(const[i,j]of[[0,0],[-1,-1],[1,-1],[-1,1],[1,1]]){const b=zone.sample(p.add(vec2(i*1.7/64,j*1.7/36))).r.toVar(),d=b.sub(l),k=exp(d.mul(d).mul(-.22)).mul(i?.6:1);s.addAssign(b.mul(k));w.addAssign(k)}
        ev.addAssign(clamp(this.mOut.r.sub(s.div(w)).mul(u.local),-.45,1))}
      o.mulAssign(u.exposure.mul(pow(float(2),ev)));
      const r2=length(p.sub(.5).mul(vec2(1.05,.9)));o.mulAssign(mix(float(1),mix(float(.70),float(1),smoothstep(.86,.30,r2)),this.vig));
      o.assign(vec3(.18).mul(pow(max(o,vec3(1e-5)).div(.18),vec3(u.contrast))));
      const l=dot(o,LW).toVar();const mx=max(o.x,max(o.y,o.z)),mn=min(o.x,min(o.y,o.z)),pu=mx.sub(mn).div(mx.add(1e-4));/* already-vivid and very bright colours are eased back, as film does */o.assign(max(mix(vec3(l),o,u.sat.sub(pu.mul(pu).mul(.16)).sub(smoothstep(.5,3.5,mx).mul(.22))),vec3(0)).mul(mix(u.lo,u.hi,smoothstep(.015,.75,l))));
      o.assign(film(o));
      // grain, strongest in the mid tones; also hides banding in the sky
      const n=fract(sin(dot(floor(screenCoordinate.xy).add(fract(u.frame.mul(.6180339)).mul(311)),vec2(12.9898,78.233))).mul(43758.5453)).sub(.5),lm=dot(o,LW);
      const s=sRGBTransferOETF(clamp(o,0,1)).add(n.mul(mix(float(.012),float(.026),smoothstep(0,.12,lm).mul(smoothstep(1,.3,lm)))));return vec4(s.add(this.flash),1)})()}
  render(dt){const u=this.u,sd=this.sun&&this.e.sunDir;if(sd){const v=this._v||(this._v=V3()),cam=this.camera;cam.updateMatrixWorld();v.copy(sd).transformDirection(cam.matrixWorldInverse);const z=-v.z;if(z>.05){const e=cam.projectionMatrix.elements,x=v.x*e[0]/z,y=v.y*e[5]/z;u.sunUV.value.set(x*.5+.5,.5-y*.5);const o=Math.max(Math.abs(x),Math.abs(y));u.sunOn.value=Math.max(0,Math.min(1,(1.7-o)/.6))}else u.sunOn.value=0}
    u.frame.value=(u.frame.value+1)%64;u.blur.value=this.speedFx.value*.8*Math.min(1,.0167/Math.max(dt,.004));if(this.sun){if(!this.packed){this.packed=true;for(const o of this.scene.children)if(o.name in STILL)mergeStatic(o,9000,STILL[o.name],o.name==='water'?1600:this.quality?undefined:900);else if(o.name==='outskirts')plainFar(o,[100,440,650][this.quality],[700,3600,1e9][this.quality])}mainBegin(this.scene,this.camera,2*Math.tan(this.camera.fov*Math.PI/360)/(this.renderer.domElement.height*this.s))}this.pl.render();if(this.sun)mainEnd();
    // meter the finished frame for the next one
    const[a,b]=this.mt;this.mIn.value=this.taa.getTextureNode().value;this.mPrev.value=a.texture;u.dt.value=this.adapt<8?1:1-Math.exp(-dt*1.6);this.adapt=(this.adapt||0)+1;const r=this.renderer,pr=r.getRenderTarget();r.setRenderTarget(b);this.mq.render(r);r.setRenderTarget(pr);this.mOut.value=b.texture;this.mt=[b,a];
    if(this.zq){const k=this.adapt<9?1:.3,m=this.zq.material,ac=r.autoClear;m.blendColor.setRGB(k,k,k);m.blendAlpha=k;r.autoClear=false;r.setRenderTarget(this.zone);this.zq.render(r);r.setRenderTarget(pr);r.autoClear=ac}}
}
// film curve: straight mid tones, a real toe for deep blacks, a long shoulder for highlights
const film=x=>{const m=.20,l0=.10,S1=m+l0,C2=1/(1-S1);const w0=float(1).sub(smoothstep(0,m,x)),w2=step(S1,x),w1=float(1).sub(w0).sub(w2);const T=pow(max(x,vec3(1e-6)).div(m),vec3(1.28)).mul(m),S=float(1).sub(exp(x.sub(S1).mul(-C2)).mul(1-S1));return T.mul(w0).add(x.mul(w1)).add(S.mul(w2))};
