// The fight stage: a flat, side-on view under the Broadway Bridge, with its own scene, light and camera.
import * as THREE from 'three'
import {createCharacter} from '../people/character.js'
import {Animator} from '../people/anim.js'
const {sin,cos,PI,max,min,abs,exp}=Math,clamp=THREE.MathUtils.clamp
const TALL=1.72 // everyone fights at the same size, whatever their height on the street
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
function canvas(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
const rand=(n=>()=>(n=(n*16807)%2147483647)/2147483647)
function sky(g,w,h){
  const a=g.createLinearGradient(0,0,0,h);[[0,'#1c1b45'],[.3,'#5a2f63'],[.55,'#d1586a'],[.74,'#ff9c62'],[.86,'#ffd48c'],[1,'#ffe7b4']].forEach(q=>a.addColorStop(...q));g.fillStyle=a;g.fillRect(0,0,w,h)
  const s=g.createRadialGradient(w*.62,h*.74,10,w*.62,h*.74,h*.5);s.addColorStop(0,'#fff6cfee');s.addColorStop(.12,'#ffe09aaa');s.addColorStop(1,'#ffb06000');g.fillStyle=s;g.fillRect(0,0,w,h)
  g.fillStyle='#fff3c8';g.beginPath();g.arc(w*.62,h*.74,h*.075,0,7);g.fill()
  const r=rand(7);for(let i=0;i<26;i++){const x=r()*w,y=h*(.2+r()*.45),l=80+r()*300;g.fillStyle=i%2?'#ffb98a3c':'#7a3a6a40';for(let j=0;j<5;j++){g.beginPath();g.ellipse(x+j*l*.2,y+sin(j*2)*5,l*.24,5+r()*8,0,0,7);g.fill()}}
}
function city(g,w,h){ // far bank: the Bessborough, the towers and the trees, with lit windows
  const r=rand(23),base=h*.84,box=(x,y,W,c='#40284f')=>{g.fillStyle=c;g.fillRect(x,y,W,base-y)}
  const lit=(x,y,W,H,sx,sy)=>{for(let u=x+sx*.6;u<x+W-sx*.5;u+=sx)for(let v=y+sy*.7;v<y+H-sy*.4;v+=sy)if(r()<.55){g.fillStyle=r()<.8?'#ffd98a':'#ffb573';g.fillRect(u,v,sx*.34,sy*.45)}}
  for(let i=0;i<30;i++){const W=40+r()*70,H=40+r()*170,x=i*w/29-30;if(x>w*.32&&x<w*.52)continue;box(x,base-H,W,r()<.5?'#5b3560':'#4c2f5b');lit(x,base-H,W,H,15,20)}
  const X=w*.42,c='#33213f',roof=(x,y,W,H)=>{g.fillStyle='#26333c';g.beginPath();g.moveTo(x-5,y);g.lineTo(x+W*.5,y-H);g.lineTo(x+W+5,y);g.fill()}
  box(X-165,base-175,330,c);lit(X-165,base-175,330,175,18,22);box(X-85,base-275,170,c);lit(X-85,base-275,170,100,17,21)
  g.fillStyle='#26333c';g.beginPath();g.moveTo(X-92,base-275);g.lineTo(X-60,base-345);g.lineTo(X+60,base-345);g.lineTo(X+92,base-275);g.fill()
  g.beginPath();g.moveTo(X-172,base-175);g.lineTo(X-140,base-222);g.lineTo(X+140,base-222);g.lineTo(X+172,base-175);g.fill()
  for(const [x,y,W,H] of [[X-178,base-190,46,74],[X+132,base-190,46,74],[X-98,base-285,36,84],[X+62,base-285,36,84],[X-20,base-340,40,70]]){box(x,y,W,c);lit(x,y,W,60,15,20);roof(x,y,W,H)}
  for(let i=0;i<190;i++){const x=r()*w,q=14+r()*24;g.fillStyle=['#2a1d3a','#35233f','#3f2a44'][i%3];g.beginPath();g.arc(x,base-q*.35,q,0,7);g.fill()}
  g.fillStyle='#2a1d3a';g.fillRect(0,base-8,w,20)
  const a=g.createLinearGradient(0,base,0,h);a.addColorStop(0,'#e88a6a');a.addColorStop(1,'#6b3c66');g.fillStyle=a;g.fillRect(0,base+6,w,h)
  for(let i=0;i<260;i++){const x=r()*w,y=base+8+r()*(h-base);g.fillStyle=r()<.5?'#ffd89a66':'#4b2d5a66';g.fillRect(x,y,20+r()*90,2)}
}
function bridge(g,w,h){ // Broadway Bridge: concrete arches with slim columns up to the deck
  const deck=h*.17,foot=h*.95,span=w/3
  const fill=g.createLinearGradient(0,deck,0,foot);fill.addColorStop(0,'#a77b78');fill.addColorStop(1,'#5b3b58');g.fillStyle=fill
  for(let i=-1;i<4;i++){
    const x=i*span+span*.5
    g.beginPath();g.moveTo(x-span*.5,foot);g.quadraticCurveTo(x,deck-h*.36,x+span*.5,foot);g.lineTo(x+span*.44,foot);g.quadraticCurveTo(x,deck-h*.24,x-span*.44,foot);g.fill()
    for(let j=-6;j<=6;j++){const t=.5+j/13,y=foot*(1-t)**2+2*(1-t)*t*(deck-h*.36)+foot*t*t;if(y>deck+16)g.fillRect(x+j*span/13-5,deck,10,y-deck)}
    g.fillRect(x+span*.5-26,deck,52,foot-deck)
  }
  g.fillRect(0,deck-8,w,34);g.fillStyle='#d39a83';g.fillRect(0,deck-10,w,6)
  g.fillStyle='#7d5768';for(let x=0;x<w;x+=16)g.fillRect(x,deck-42,4,34);g.fillRect(0,deck-46,w,6)
  for(let x=60;x<w;x+=210){g.fillStyle='#4a3148';g.fillRect(x,deck-120,6,80);const q=g.createRadialGradient(x+3,deck-126,2,x+3,deck-126,46);q.addColorStop(0,'#fff2c0');q.addColorStop(.2,'#ffd98ab0');q.addColorStop(1,'#ffb85c00');g.fillStyle=q;g.fillRect(x-46,deck-174,98,98)}
}
function crowd(g,w,h){
  const r=rand(91),shirts=['#7a3550','#2f4d6e','#8a5a34','#3c5f4e','#6a4480','#a5483c','#44415e']
  for(let row=0;row<2;row++)for(let i=0;i<34;i++){
    const x=(i+.5*row+r()*.3)*w/33,y=h*(.34+row*.2)+r()*16,q=17+r()*4
    g.fillStyle=shirts[(i*3+row)%7];g.beginPath();g.roundRect(x-q*1.5,y+q*.9,q*3,h,q);g.fill()
    if(r()<.3){g.lineWidth=q*.62;g.lineCap='round';g.strokeStyle=shirts[(i*3+row)%7];g.beginPath();g.moveTo(x-q*1.2,y+q*1.5);g.lineTo(x-q*1.7,y-q*1.7);g.moveTo(x+q*1.2,y+q*1.5);g.lineTo(x+q*1.7,y-q*1.7);g.stroke()}
    g.fillStyle=['#d79a78','#8f5a42','#eab592','#b97a58'][(i+row)%4];g.beginPath();g.arc(x,y,q,0,7);g.fill()
    g.fillStyle=['#2b1d1c','#5c3420','#c9a053','#bf4d32','#f0e3c8'][(i*2+row)%5];g.beginPath();g.arc(x,y-q*.16,q*1.06,PI,0);g.fill()
  }
}
function paving(g,w,h){
  const r=rand(5);g.fillStyle='#6d5563';g.fillRect(0,0,w,h)
  for(let y=0,k=0;y<h;y+=64,k++)for(let x=-(k%2)*64;x<w;x+=128){const v=r();g.fillStyle=`hsl(${330+v*22},${10+v*7}%,${37+v*10}%)`;g.beginPath();g.roundRect(x+3,y+3,122,58,8);g.fill();for(let i=0;i<8;i++){g.fillStyle=i%2?'#ffffff0c':'#00000018';g.fillRect(x+6+r()*106,y+6+r()*46,3+r()*14,2)}}
}
export class Arena {
  constructor(renderer){
    this.r=renderer;const s=this.scene=new THREE.Scene();s.background=new THREE.Color('#5a2f63')
    this.camera=new THREE.PerspectiveCamera(34,1,.1,120)
    const flat=(map,w,h,x,y,z,o={})=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map,fog:false,...o}));m.position.set(x,y,z);s.add(m);return m}
    flat(canvas(2048,1024,sky),90,45,0,14,-46)
    flat(canvas(2048,640,city),66,20.6,2,6.6,-34,{transparent:true})
    flat(canvas(2048,640,bridge),44,13.75,0,6,-17,{transparent:true})
    this.crowd=flat(canvas(2048,360,crowd),24,4.22,0,1.45,-5.4,{transparent:true})
    const floor=canvas(1024,512,paving);floor.wrapS=floor.wrapT=THREE.RepeatWrapping;floor.repeat.set(4,2)
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(30,9.2),new THREE.MeshStandardMaterial({map:floor,roughness:.82}));ground.rotation.x=-PI/2;ground.position.z=-1.2;ground.receiveShadow=true;s.add(ground)
    const add=(geo,color,x,y,z,o={})=>{const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.8,...o}));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;s.add(m);return m}
    add(new THREE.BoxGeometry(30,.55,.3),'#8d6c70',0,.27,-4.7);add(new THREE.BoxGeometry(30,.12,.5),'#b38d86',0,.6,-4.7)
    add(new THREE.BoxGeometry(30,.7,.5),'#5a4150',0,-.36,3.4)
    this.fires=[];for(const x of [-6.7,-2.9,2.9,6.7]){
      add(new THREE.CylinderGeometry(.07,.1,1.9,8),'#33262f',x,.95,-3.9);add(new THREE.CylinderGeometry(.3,.16,.26,10),'#4a3338',x,1.98,-3.9)
      const f=[];for(let i=0;i<3;i++){const m=new THREE.Mesh(new THREE.ConeGeometry(.21-.05*i,.72-.16*i,7),new THREE.MeshBasicMaterial({color:['#ff7a2c','#ffb03c','#fff0a8'][i],toneMapped:false}));m.position.set(x,2.35-.03*i,-3.9+.06*i);s.add(m);f.push(m)}this.fires.push(f)
    }
    s.add(new THREE.HemisphereLight('#ffd9c4','#6b4a68',1.25))
    const key=this.key=new THREE.DirectionalLight('#ffe6c4',2.7);key.position.set(-3.4,7.5,6);key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-8,right:8,top:6,bottom:-4,near:1,far:22});key.shadow.bias=-.0006;key.shadow.normalBias=.02;s.add(key)
    const rim=new THREE.DirectionalLight('#ff9a6a',1.7);rim.position.set(4,4,-6);s.add(rim)
    this.pucks=[0,1,2,3].map(()=>{const m=add(new THREE.CylinderGeometry(.13,.13,.07,16),'#16161c',0,-9,0,{emissive:'#ff8a3c',emissiveIntensity:.35});const t=new THREE.Mesh(new THREE.ConeGeometry(.12,1.1,8,1,true),new THREE.MeshBasicMaterial({color:'#ffc26a',transparent:true,opacity:.45,depthWrite:false}));t.rotation.z=PI/2;m.userData.trail=t;s.add(t);return m})
    // Impact stars. Comic, never blood.
    this.sparks=Array.from({length:48},()=>{const m=new THREE.Mesh(new THREE.OctahedronGeometry(.055),new THREE.MeshBasicMaterial({color:'#ffe08a',toneMapped:false}));m.visible=false;m.userData={v:new THREE.Vector3(),life:0};s.add(m);return m});this.next=0
    this.shake=0;this.t=0;this.mid=0;this.dist=0;this.fighters=[]
  }
  cast(looks){
    this.clear()
    this.fighters=looks.map(look=>{
      const char=createCharacter(look),root=new THREE.Group();root.add(char.group);char.group.scale.setScalar(char.scale*TALL/char.look.height)
      char.group.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=false}});this.scene.add(root)
      return{char,root,anim:new Animator(char),old:null,yaw:null,x:0,y:0}
    });this.dist=0
  }
  clear(){for(const f of this.fighters){f.root.removeFromParent();f.char.dispose()}this.fighters=[]}
  burst(x,y,n,color){for(let i=0;i<n;i++){const m=this.sparks[this.next++%48],a=Math.random()*2*PI,v=1.5+Math.random()*4;m.visible=true;m.material.color.set(color);m.position.set(x,y,.35);m.userData.v.set(cos(a)*v,sin(a)*v+1,Math.random()*1.5);m.userData.life=.25+Math.random()*.25}}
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
    this.fires.forEach((f,j)=>f.forEach((m,i)=>{m.scale.set(1+.13*sin(this.t*13+j*2+i),1+.24*sin(this.t*(9+i*3)+j*1.7),1)}))
    this.crowd.position.y=1.45+.05*abs(sin(this.t*4.4))*(view.state==='ko'?3:1)
    const el=this.r.domElement,c=this.camera,aspect=el.clientWidth/max(1,el.clientHeight)||1.6
    const want=clamp(max(4.9,(abs(a.x-b.x)+2.7)/(2*Math.tan(c.fov*PI/360)*aspect))+max(a.y,b.y)*.75,4.9,14),mid=clamp((a.x+b.x)/2,-3,3),k=this.dist?1-exp(-dt*5):1
    this.dist=this.dist?this.dist+(want-this.dist)*k:want;this.mid+=(mid-this.mid)*k
    this.shake*=exp(-dt*9);const s=this.shake
    c.aspect=aspect;c.updateProjectionMatrix();c.position.set(this.mid+sin(this.t*83)*s,1.36+max(a.y,b.y)*.42+sin(this.t*97)*s,this.dist+.2);c.lookAt(this.mid,1.12+max(a.y,b.y)*.42,0)
    const r=this.r,auto=r.shadowMap.autoUpdate,exposure=r.toneMappingExposure;r.shadowMap.autoUpdate=true;r.toneMappingExposure=1
    post.render(this.scene,c,.35);r.shadowMap.autoUpdate=auto;r.toneMappingExposure=exposure
  }
}
