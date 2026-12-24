// The fight stage: a flat, side-on view under the Broadway Bridge, with its own scene, light and camera.
import * as THREE from 'three/webgpu'
import {Fn,float,vec3,vec4,mix,pow,dot,normalize,smoothstep,uv,time,positionGeometry,positionWorld,transformNormalToView,max as max3,abs as abs3} from 'three/tsl'
import {createCharacter,randomLook} from '../people/character.js'
import {Geo} from '../g2/geo.js'
import {materials} from '../g2/mat.js'
import {ENV} from '../g2/env.js'
import {scanned,L,G as GR} from '../house/scan.js'
import {houseSky} from '../house/sky-paint.js'
import {kn} from './critters-paint.js'
import {Animator} from '../people/anim.js'
const {sin,cos,PI,max,min,abs,exp}=Math,clamp=THREE.MathUtils.clamp
const TALL=1.72 // everyone fights at the same size, whatever their height on the street
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
function canvas(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
const rand=(n=>()=>(n=(n*16807)%2147483647)/2147483647)
// far bank, 150 m off in the evening haze: the Bessborough, the towers, the tree line
function bank(g,w,h){
  const r=rand(23),base=h*.90,mix=(a,b,k)=>{const f=n=>[1,3,5].map(i=>parseInt(n.slice(i,i+2),16)),x=f(a),y=f(b);return`rgb(${x.map((v,i)=>Math.round(v+(y[i]-v)*k)).join()})`}
  const box=(x,y,W,c,k=.5)=>{const q=g.createLinearGradient(0,y,0,base);q.addColorStop(0,mix(c,'#c98a78',k*.55));q.addColorStop(1,mix(c,'#d99a7c',k));g.fillStyle=q;g.fillRect(x,y,W,base-y);g.fillStyle='#ffc58a40';g.fillRect(x+W-3,y,3,base-y)}
  const lit=(x,y,W,H,sx,sy,p=.35)=>{for(let u=x+sx*.5;u<x+W-sx*.6;u+=sx)for(let v=y+sy*.6;v<y+H-sy*.4;v+=sy){g.fillStyle=r()<p?(r()<.8?'#ffd796':'#fff0cf'):'#3f344455';g.fillRect(u,v,sx*.42,sy*.5)}}
  for(let i=0;i<34;i++){const W=50+r()*90,H=70+r()*r()*330,x=i*w/33-40;if(x>w*.36&&x<w*.52)continue;box(x,base-H,W,['#5d4d58','#6a5a60','#54485a'][i%3],.35+r()*.25);lit(x,base-H,W,H,9,13)}
  const X=w*.44,c='#6b564f',roof=(x,y,W,H)=>{const q=g.createLinearGradient(0,y-H,0,y);q.addColorStop(0,'#5c6a66');q.addColorStop(1,'#7f7a70');g.fillStyle=q;g.beginPath();g.moveTo(x-4,y);g.lineTo(x+W*.5,y-H);g.lineTo(x+W+4,y);g.fill()},hip=(a,b,A,B,y,Y)=>{const q=g.createLinearGradient(0,Y,0,y);q.addColorStop(0,'#5c6a66');q.addColorStop(1,'#7f7a70');g.fillStyle=q;g.beginPath();g.moveTo(a,y);g.lineTo(A,Y);g.lineTo(B,Y);g.lineTo(b,y);g.fill()}
  box(X-165,base-185,330,c,.3);lit(X-165,base-185,330,185,11,15,.5);box(X-85,base-285,170,c,.25);lit(X-85,base-285,170,100,11,15,.5);hip(X-92,X+92,X-58,X+58,base-285,base-350);hip(X-172,X+172,X-140,X+140,base-185,base-232)
  for(const [x,y,W,H] of [[X-178,base-200,40,74],[X+138,base-200,40,74],[X-98,base-295,30,80],[X+68,base-295,30,80],[X-16,base-352,32,66]]){box(x,y,W,c,.25);lit(x,y,W,60,11,15,.5);roof(x,y,W,H)}
  for(let k=0;k<3;k++)for(let i=0;i<420;i++){const x=r()*w,q=(9+r()*20)*(1+k*.15),y=base-q*.35+k*9-6;g.fillStyle=[['#6d5a58','#75605a','#65545a'],['#54483f','#5d4c43','#4c4243'],['#3b352f','#453b33','#332e2d']][k][i%3];g.beginPath();g.ellipse(x,y,q*.8,q,0,0,7);g.fill()}
  // evening haze over all of it, thickest at the water
  g.globalCompositeOperation='source-atop';{const q=g.createLinearGradient(0,base-420,0,base);q.addColorStop(0,'rgba(214,132,104,.42)');q.addColorStop(1,'rgba(222,146,108,.30)');g.fillStyle=q;g.fillRect(0,0,w,base+4)}g.globalCompositeOperation='source-over'
  const a=g.createLinearGradient(0,base,0,h);a.addColorStop(0,'#332c29');a.addColorStop(1,'#2a2523');g.fillStyle=a;g.fillRect(0,base+4,w,h-base)
}
// Broadway Bridge in its own frame: x along the deck, 34 m arches with slim columns up to the road
function bridge(g){
  const W=34,D=10.6,Y0=-1.4,Y1=8.6,con=[.40,.36,.30],y=t=>Y0+(Y1-Y0)*(1-(2*t-1)**2),N=26
  g.gy=-1.4
  for(let k=-3;k<3;k++){const x0=k*W
    for(const z of [-4.4,4.4]){g.m(L.concrete,con);g.wear=.25
      for(let i=0;i<N;i++){const a=i/N,b=(i+1)/N,xa=x0+a*W,xb=x0+b*W,ya=y(a),yb=y(b),t=1.15+.5*Math.abs(2*a-1),u=1.15+.5*Math.abs(2*b-1),p=.75
        g.q([xa,ya-t,z+p],[xb,yb-u,z+p],[xb,yb,z+p],[xa,ya,z+p],[0,0,1],xa,ya-t,xb,ya);g.q([xa,ya-t,z-p],[xb,yb-u,z-p],[xb,yb,z-p],[xa,ya,z-p],[0,0,-1],xa,ya-t,xb,ya)
        g.q([xa,ya-t,z-p],[xb,yb-u,z-p],[xb,yb-u,z+p],[xa,ya-t,z+p],[0,-1,0],xa,0,xb,1.5);g.q([xa,ya,z-p],[xb,yb,z-p],[xb,yb,z+p],[xa,ya,z+p],[0,1,0],xa,0,xb,1.5)}
      for(let i=1;i<12;i++){const t=i/12,h=D-y(t);if(h>.5){g.bbox(x0+t*W,y(t)-.1,z,.42,h,.9,.05)}}}
    g.wear=.4;g.m(L.concrete,con);g.bbox(x0,-3,0,3.2,D+3,11.4,.12);g.bbox(x0,-3,0,4.6,3.4,13,.2);g.wear=0
  }
  g.m(L.concrete,con);g.bbox(0,D-.15,0,W*6,.95,13.4,.08);g.wear=.5;g.bbox(0,D+.62,6.6,W*6,.22,.7,.05);g.wear=0
  g.m(L.precast,[.46,.42,.36]);for(let x=-W*3;x<W*3;x+=2.4)g.bbox(x,D+.8,6.5,.3,1.0,.3,.03);g.bbox(0,D+1.72,6.5,W*6,.16,.34,.03);for(let x=-W*3;x<W*3;x+=.4)g.box(x,D+.8,6.5,.07,.95,.09)
  g.m(L.seam,[.05,.05,.055]);for(let x=-W*3+8;x<W*3;x+=17){g.tube([[x,D+.8,6.2],[x,D+7.4,6.2],[x,D+7.9,5.2]],[.09],8)}
}
const LOOK={exposure:1.02,contrast:1.12,sat:1.08,lo:[.97,.98,1.06],hi:[1.04,1,.95],bloom:.16,bloomT:1.7,shaft:0,flare:0,key:.25,tint:[1,.8,.6]}
export class Arena {
  constructor(renderer){
    this.r=renderer;const s=this.scene=new THREE.Scene();
    this.camera=new THREE.PerspectiveCamera(34,1,.1,900)
    const q=ENV.quality,sunD=new THREE.Vector3(.36,.115,-1).normalize(),hexN=h=>vec3(...new THREE.Color(h).toArray())
    // sky with the sun just over the far bank; the same sky lights the scene
    const sm=new THREE.MeshBasicNodeMaterial({side:THREE.BackSide,depthWrite:false,fog:false});sm.colorNode=Fn(()=>{const d=normalize(positionGeometry).toVar(),k=max3(dot(d,vec3(...sunD.toArray())),0).toVar(),c=houseSky(d,hexN('#27407c'),hexN('#b5667c'),hexN('#ff9e5e'),float(.0),float(1.15),float(0),time.mul(.6)).toVar();
      c.addAssign(hexN('#ff9a4a').mul(pow(k,14)).mul(.55).add(hexN('#ffd9a0').mul(pow(k,160)).mul(2.2)).add(vec3(9,6.6,3.6).mul(smoothstep(.99935,.9996,k))));return vec4(c.mul(.80),1)})()
    const dome=new THREE.Mesh(new THREE.SphereGeometry(400,48,24),sm);s.add(dome)
    const es=new THREE.Scene(),dome2=new THREE.Mesh(dome.geometry,sm),gr=new THREE.Mesh(new THREE.CircleGeometry(390,24).rotateX(-PI/2),new THREE.MeshBasicMaterial({color:'#4a3a34'}));gr.position.y=-3;es.add(dome2,gr);const pm=new THREE.PMREMGenerator(renderer);s.environment=pm.fromScene(es,.02,.1,900).texture;s.environmentIntensity=.62
    const far=new THREE.Mesh(new THREE.PlaneGeometry(300,75),new THREE.MeshBasicMaterial({map:canvas(4096,1024,bank),transparent:true,alphaTest:.02,fog:false}));far.position.set(6,26,-190);s.add(far)
    // the South Saskatchewan
    const wm=new THREE.MeshStandardNodeMaterial({color:'#0d1618',roughness:.09});{const p=positionWorld.xz,w=(f,v)=>kn(vec3(p.x.mul(f),p.y.mul(f*2.6).add(time.mul(v)),time.mul(v*.7))).sub(.5),fd=smoothstep(170,10,positionWorld.z.negate()).mul(.8).add(.2);wm.normalNode=transformNormalToView(normalize(vec3(w(.55,.5).add(w(1.7,.9).mul(.6)).mul(.10).mul(fd),1,w(.45,.6).add(w(1.9,1.1).mul(.6)).mul(.26).mul(fd))))}
    const river=new THREE.Mesh(new THREE.PlaneGeometry(420,190).rotateX(-PI/2),wm);river.position.set(0,-1.5,-105);s.add(river)
    const M=materials(),solid=(b,mat=M.arch,cast=true)=>{const m=new THREE.Mesh(b.build(),mat);m.castShadow=cast;m.receiveShadow=true;s.add(m);return m}
    const B=new Geo();bridge(B);const br=solid(B,M.arch,false);br.position.set(-18,0,-42);br.rotation.y=.42
    // riverside stage: scanned pavers, seat blocks stepping up behind, a kerb in front
    const fm=scanned(GR.pavers,{ground:true,size:[34,9.6],rough:1.05,bump:1.15,mul:[.80,.72,.66]}),ground=new THREE.Mesh(new THREE.PlaneGeometry(34,9.6),fm);ground.rotation.x=-PI/2;ground.position.z=-1.2;ground.receiveShadow=true;s.add(ground)
    const G=new Geo(),stone=[.44,.40,.35];G.m(L.concrete,stone);G.wear=.3;for(let x=-17;x<17;x+=2.43){G.bbox(x+1.2,-.1,-5.0,2.38,.62,.62,.035);for(let r=0;r<3;r++)G.bbox(x+1.2+(r%2?.9:0),-.4,-6.15-r*1.15,2.38,.72+r*.46,1.12,.035);G.bbox(x+1.2,-.5,3.72,2.38,.56,.42,.04)}
    G.m(L.brick_dark,[.36,.27,.22]);G.bbox(0,-1.4,-9.5,36,3.1,.5,.03);G.wear=0
    const poles=[[-8.4,-4.95],[-2.8,-4.95],[2.8,-4.95],[8.4,-4.95]],black=[.022,.022,.025];G.m(L.seam,black);for(const [x,z] of poles){G.tube([[x,.5,z],[x,4.6,z]],[.045],10);G.lathe(x,.5,z,[[.13,0],[.13,.06],[.07,.12],[.05,.4]],12)}
    // torches: steel baskets on posts
    const T=[[-6.7,-3.9],[-2.9,-3.9],[2.9,-3.9],[6.7,-3.9]];for(const [x,z] of T){G.m(L.seam,[.05,.045,.045]);G.tube([[x,0,z],[x,1.78,z]],[.05],12);G.lathe(x,0,z,[[.24,0],[.24,.035],[.09,.07],[.05,.16]],16);G.lathe(x,1.74,z,[[.05,0],[.20,.06],[.29,.24],[.31,.34],[.28,.34],[.22,.14],[.01,.10]],18)}
    solid(G)
    // festoon lights strung between the poles
    const E=new Geo();E.seed=1;{const wire=[],run=(a,b,sag,n)=>{const P=[];for(let i=0;i<=n;i++){const t=i/n;P.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-sag*4*t*(1-t),a[2]+(b[2]-a[2])*t])}wire.push(P);for(let i=1;i<n;i++){const [x,y,z]=P[i];E.m(L.plain,[1,.60,.26],.55);E.lathe(x,y-.115,z,[[.004,0],[.026,.018],[.034,.045],[.024,.08],[.012,.095]],8)}}
      const top=poles.map(([x,z])=>[x,4.55,z]);for(let i=0;i<3;i++)run(top[i],top[i+1],.55,13);run([-15,4.9,-6],top[0],.5,14);run(top[3],[15,4.9,-6],.5,14);for(const p of [0,1,2,3])run(top[p],[top[p][0]+(p<2?1.8:-1.8),5.2,-9.4],.45,9)
      const w=new Geo();w.m(L.seam,black);for(const P of wire)w.tube(P,[.009],4);solid(w,M.arch,false)}
    solid(E,M.emit,false)
    // fire: noise climbing through a flame shape
    this.fires=[];const fire=k=>{const m=new THREE.MeshBasicNodeMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,side:2}),u=uv(),t=time.mul(1.9).add(k*7.3),n=kn(vec3(u.x.mul(4.2),u.y.mul(3.1).sub(t),t.mul(.35))).mul(.62).add(kn(vec3(u.x.mul(9.5),u.y.mul(6.6).sub(t.mul(1.7)),t)).mul(.38)),x=u.x.sub(.5).add(n.sub(.5).mul(u.y).mul(.42)),body=smoothstep(mix(float(.44),float(.05),pow(u.y,.9)),0,abs3(x)).mul(smoothstep(0,.09,u.y)),f=smoothstep(.10,.75,body.mul(n.mul(.9).add(.62)).sub(u.y.mul(.30))).toVar()
      m.colorNode=mix(vec3(.9,.09,.01),mix(vec3(3.0,.72,.07),vec3(4.4,2.3,.62),smoothstep(.62,1.05,f)),smoothstep(.10,.72,f)).mul(f);return m}
    T.forEach(([x,z],k)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(.95,1.35).translate(0,.62,0),fire(k));m.position.set(x,1.92,z+.02);m.renderOrder=3;s.add(m);const l=q||k%3?new THREE.PointLight('#ff8c3e',9,8,2):null;if(l){l.position.set(x,2.45,z+.35);s.add(l)}this.fires.push([m,l])})
    // people on the steps
    const rng=rand(4711);this.crowd=[];const rows=q>1?3:2,per=q>1?12:q?10:7;for(let r=0;r<rows;r++)for(let i=0;i<per;i++){const w=per>10?1.12:1.4,x=(i-(per-1)/2)*w+(r%2?.5:0)+(rng()-.5)*.34,look=randomLook(rng,ENV.season),char=createCharacter(look,{lod:1}),g=new THREE.Group();g.add(char.group);char.group.scale.setScalar(char.scale);g.position.set(x,.32+r*.46,-6.1-r*1.15+(rng()-.5)*.2);g.rotation.y=PI-x*.035+(rng()-.5)*.35;s.add(g);char.group.traverse(o=>{if(o.isMesh)o.castShadow=r===0})
      const m={g,char,anim:new Animator(char),y:g.position.y,k:rng(),kind:(rng()*4)|0,sp:3.2+rng()*2.4};this.crowd.push(m);this.cheer(m,0,1)}
    s.fog=new THREE.Fog('#b06a5c',45,420)
    s.add(new THREE.HemisphereLight('#ffc9ae','#59404a',.55))
    const key=this.key=new THREE.DirectionalLight('#ffd9b8',2.5);key.position.set(-4.6,6.2,6.4);key.castShadow=true;key.shadow.mapSize.set(q?2048:1024,q?2048:1024);Object.assign(key.shadow.camera,{left:-9,right:9,top:7,bottom:-5,near:1,far:26});key.shadow.bias=-.0004;key.shadow.normalBias=.02;key.shadow.radius=3;s.add(key)
    const rim=new THREE.DirectionalLight('#ff8a45',3.6);rim.position.set(6.5,5.2,-13);if(q){rim.castShadow=true;rim.shadow.mapSize.set(2048,2048);Object.assign(rim.shadow.camera,{left:-12,right:12,top:8,bottom:-8,near:1,far:34});rim.shadow.bias=-.0004;rim.shadow.normalBias=.03;rim.shadow.radius=3}s.add(rim)
    const add=(geo,color,x,y,z,o={})=>{const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.8,...o}));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;s.add(m);return m}
    this.pucks=[0,1,2,3].map(()=>{const m=add(new THREE.CylinderGeometry(.13,.13,.07,16),'#16161c',0,-9,0,{emissive:'#ff8a3c',emissiveIntensity:.35});const t=new THREE.Mesh(new THREE.ConeGeometry(.12,1.1,8,1,true),new THREE.MeshBasicMaterial({color:'#ffc26a',transparent:true,opacity:.45,depthWrite:false}));t.rotation.z=PI/2;m.userData.trail=t;s.add(t);return m})
    // Impact stars. Comic, never blood.
    this.sparks=Array.from({length:48},()=>{const m=new THREE.Mesh(new THREE.OctahedronGeometry(.055),new THREE.MeshBasicMaterial({color:'#ffe08a',toneMapped:false}));m.visible=false;m.userData={v:new THREE.Vector3(),life:0};s.add(m);return m});this.next=0
    this.shake=0;this.t=0;this.mid=0;this.dist=0;this.fighters=[]
  }
  // arms up, clapping or a fist in the air; loud = 1 normal, 3 after a knockout
  cheer(m,t,loud){const b=m.char.bones,[l,r]=m.anim.feet,p=t*m.sp*(loud>1?1.5:1)+m.k*20,u=sin(p),h=.03*max(0,u)*loud;m.char.resetPose();m.g.position.y=m.y+h
    b.spine.rotation.x=-.05-.05*u;b.head.rotation.y=.25*sin(t*.7+m.k*9);const c=m.kind===0||loud>1?[[.20,.44+.05*u,-.14],[.20,.44+.05*u,-.14]]:m.kind===1?[[-.02-.05*u,.02,-.36],[-.02-.05*u,.02,-.36]]:m.kind===2?[[.12,-.38,-.12],[.10,.46+.05*u,-.20]]:[[.08,-.42,-.10],[.08,-.42,-.10]]
    m.anim.reach(b,l,-c[0][0],c[0][1],c[0][2]);m.anim.reach(b,r,c[1][0],c[1][1],c[1][2])}
  cast(looks){
    this.clear()
    this.fighters=looks.map(look=>{
      const char=createCharacter(look),root=new THREE.Group();root.add(char.group);char.group.scale.setScalar(char.scale*TALL/char.look.height)
      char.group.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=false}});this.scene.add(root)
      return{char,root,anim:new Animator(char),old:null,yaw:null,x:0,y:0}
    });this.dist=0
  }
  clear(){for(const f of this.fighters){f.root.removeFromParent();f.char.dispose()}this.fighters=[]}
  burst(x,y,n,color){for(let i=0;i<n;i++){const m=this.sparks[this.next++%48],a=Math.random()*2*PI,v=1.5+Math.random()*4;m.visible=true;m.material.color.set(color).multiplyScalar(3.2);m.position.set(x,y,.35);m.userData.v.set(cos(a)*v,sin(a)*v+1,Math.random()*1.5);m.userData.life=.25+Math.random()*.25}}
  pose(f,a,dt){
    const {char:c,anim:n}=f,b=c.bones,[l,r]=n.feet,t=a.t/60;f.time=(f.time??Math.random()*3)+dt
    c.resetPose()
    // Side stance: the chest turns a little to the camera, left foot ahead.
    let hip=.86,lean=-.1,tz=0,lz=-.2,rz=.24,ly=.09,ry=.09,lp=0,rp=0,roll=0,twist=-.34,drop=0,back=0,head=0
    let L=[.02,.02,-.33],R=[-.06,-.05,-.24]
    const breathe=sin(f.time*5)*.012,hit=(first,end)=>a.t<first?smooth(a.t/first):1-smooth((a.t-first-4)/(end-first-4))
    hip+=breathe
    if(a.act==='walk'){const p=f.time*9.5*(a.dir??1);lz=-.02+.27*sin(p);rz=.02-.27*sin(p);ly=.09+.11*max(0,cos(p));ry=.09+.11*max(0,-cos(p))}
    else if(a.act==='crouch'||a.act==='crouchblock'){const k=smooth(a.t/5);hip-=.33*k;lean-=.3*k;lz-=.05;rz+=.05}
    else if(a.act==='jump'){hip=.92;ly=.34;ry=.22;lz=-.16;rz=.12;lean=-.22;L=[.2,.14,-.26];R=[-.2,.1,-.2]}
    else if(a.act==='punch'){const k=hit(4,17);twist=.42*k-.34*(1-k);lean-=.14*k;hip-=.04*k;R=[-.1*(1-k)+.02,.03+.04*k,-.24-.32*k];lz-=.12*k}
    else if(a.act==='kick'){const k=hit(8,25);lean+=.34*k;rz=.24-.98*k;ry=.09+.72*k;rp=.55*k;twist=.24*k;hip+=.04*k;L=[.1,.05,-.24];R=[-.3,-.16,.02]}
    else if(a.act==='flykick'){lean=.16;rz=-.74;ry=.42;rp=.5;lz=.2;ly=.48;lp=-.5;hip=.92;L=[.12,.05,-.22];R=[-.28,-.1,.1]}
    else if(a.act==='uppercut'){const w=smooth(a.t/6),k=smooth((a.t-6)/5)*(1-smooth((a.t-18)/16));hip=.86-.3*w*(1-k)*(1-smooth((a.t-14)/10))+.07*k;lean=-.34*w*(1-k)+.12*k;twist=-.4+.9*k;R=[.02,-.3*(1-k)+.5*k,-.22-.1*k]}
    else if(a.act==='sweep'){const k=hit(8,29);hip=.86-.42*k;lean=-.1+.16*k;rz=.24-1.06*k;ry=.09+.03*k;rp=.3*k;lz=.05;twist=.3*k;L=[.12,.05,-.22]}
    else if(a.act==='slapshot'){const w=smooth(a.t/12)*(1-smooth((a.t-12)/5)),k=smooth((a.t-12)/5)*(1-smooth((a.t-22)/12));twist=-.34-.7*w+.95*k;lean-=.24*k;hip-=.09*k;L=[-.12*w,.05-.42*k,-.3-.16*k];R=[-.05,.2*w-.42*k,-.2+.3*w-.27*k]}
    else if(a.act==='hurt'||a.act==='guard'&&0){const k=sin(PI*clamp(a.t/16,0,1));lean+=.42*k;head=.45*k;twist-=.3*k;rz+=.12*k;L=[.16,-.1,-.2+.1*k];R=[-.18,-.16,-.12+.2*k]}
    else if(a.act==='air'){const k=smooth(a.t/14);back=1.25*k;hip=.95-.5*k;lz=-.35;rz=-.12;ly=.3;ry=.2;lean=.15;L=[.24,.22,-.2];R=[-.26,.24,-.1]}
    else if(a.act==='down'){const s=sin(PI*clamp(a.t/11,0,1))*.12;back=1.47;hip=.17+s;lz=-.14;rz=.05;ly=-.62;ry=-.66;lean=.05;head=-.1;L=[.34,-.36,.05];R=[-.34,-.38,.02]}
    else if(a.act==='rise'){const k=smooth(a.t/20);back=1.47*(1-k);hip=.17+.69*k-.12*sin(PI*k);ly=-.62*(1-k)+.09*k;ry=-.66*(1-k)+.09*k;lean=-.1-.5*sin(PI*k);L=[.2,-.3,-.2];R=[-.2,-.3,-.16]}
    else if(a.act==='win'){const k=smooth(a.t/16),h=abs(sin(f.time*6))*.09*k;hip=.93+h;ly+=h;ry+=h;lz=-.03;rz=.05;lean=.06;twist=-.15;L=[.16,.5*k,-.12];R=[-.18,.5*k,-.08];head=.12}
    if(a.act==='block'||a.act==='crouchblock'||a.act==='guard'){L=[-.1,.16,-.27];R=[.12,.09,-.23];lean+=a.act==='guard'?.14:.03;head=-.18;if(a.act==='guard')hip-=.05}
    b.hips.position.y=hip;b.hips.rotation.x=back;b.spine.rotation.x=lean;b.spine.rotation.y=twist*.5;b.chest.rotation.y=twist*.5;b.neck.rotation.x=-lean*.55+head*.5;b.head.rotation.x=head*.5;b.head.rotation.y=-twist*.75
    // Feet are placed in body space; when lying down they stretch out along the body.
    if(back>.2){for(const[F,y,z]of[[l,ly,lz],[r,ry,rz]])n.leg(b,F,0,clamp(hip-y,.3,.86),z,0,0)}
    else{n.leg(b,l,0,hip-ly,lz,lp,0);n.leg(b,r,0,hip-ry,rz,rp,0)}
    n.reach(b,l,-L[0],L[1],L[2]);n.reach(b,r,-R[0],R[1],R[2])
    for(const F of[l,r])b[F.fingers].rotation.z=-F.s*(a.act==='win'?.3:2.1)
    // Blend from the last frame so one move flows into the next.
    const names=Object.keys(b),k=f.old?1-exp(-dt*(a.act==='punch'||a.act==='kick'||a.act==='sweep'?38:24)):1
    if(!f.old)f.old=Object.fromEntries(names.map(q=>[q,b[q].quaternion.clone()]))
    for(const q of names){f.old[q].slerp(b[q].quaternion,k);b[q].quaternion.copy(f.old[q])}
    f.hip=f.hip===undefined?hip:f.hip+(hip-f.hip)*k;b.hips.position.y=f.hip
  }
  draw(view,dt,post){
    this.t+=dt;const [a,b]=view.f
    view.f.forEach((q,i)=>{
      const f=this.fighters[i],jump=f.old===null||abs(q.x-f.x)>1.5,k=jump?1:1-exp(-dt*30)
      q.dir=Math.sign(q.x-f.x)*q.face||1;f.x+=(q.x-f.x)*k;f.y+=(q.y-f.y)*k
      const yaw=-q.face*(PI/2-.26);f.yaw=f.yaw===null?yaw:f.yaw+(yaw-f.yaw)*(1-exp(-dt*16))
      f.root.position.set(f.x,f.y,0);f.char.group.position.set(0,0,0);f.char.group.rotation.set(0,f.yaw,0);this.pose(f,q,dt)
    })
    this.pucks.forEach((m,i)=>{const p=view.pucks[i],t=m.userData.trail;m.visible=t.visible=!!p;if(p){m.position.set(p.x,p.y,.1);m.rotation.y+=dt*30;t.position.set(p.x-Math.sign(p.v)*.62,p.y,.1);t.rotation.z=Math.sign(p.v)>0?-PI/2:PI/2}})
    for(const m of this.sparks)if(m.visible){const u=m.userData;u.life-=dt;u.v.y-=9*dt;m.position.addScaledVector(u.v,dt);m.rotation.x+=dt*14;m.scale.setScalar(max(.01,u.life*4));if(u.life<=0)m.visible=false}
    this.fires.forEach(([m,l],j)=>{const k=.86+.10*sin(this.t*11+j*2)+.08*sin(this.t*17.3+j*5);m.scale.set(1,.9+.2*k,1);if(l)l.intensity=10*k})
    const loud=view.state==='ko'?3:1;this.tk=(this.tk||0)+1;for(let i=this.tk%3;i<this.crowd.length;i+=3)this.cheer(this.crowd[i],this.t,loud)
    const el=this.r.domElement,c=this.camera,aspect=el.clientWidth/max(1,el.clientHeight)||1.6
    const want=clamp(max(4.9,(abs(a.x-b.x)+2.7)/(2*Math.tan(c.fov*PI/360)*aspect))+max(a.y,b.y)*.75,4.9,14),mid=clamp((a.x+b.x)/2,-3,3),k=this.dist?1-exp(-dt*5):1
    this.dist=this.dist?this.dist+(want-this.dist)*k:want;this.mid+=(mid-this.mid)*k
    this.shake*=exp(-dt*9);const s=this.shake
    c.aspect=aspect;c.updateProjectionMatrix();c.position.set(this.mid+sin(this.t*83)*s,1.36+max(a.y,b.y)*.42+sin(this.t*97)*s,this.dist+.2);c.lookAt(this.mid,1.12+max(a.y,b.y)*.42,0)
    const r=this.r,auto=r.shadowMap.autoUpdate,exposure=r.toneMappingExposure;r.shadowMap.autoUpdate=true;r.toneMappingExposure=1
    post.render(this.scene,c,.35,LOOK);r.shadowMap.autoUpdate=auto;r.toneMappingExposure=exposure
  }
}
