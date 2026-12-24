import * as THREE from 'three/webgpu';
import {abs,dot,smoothstep,normalView,positionViewDirection,positionWorld} from 'three/tsl';
import {kn} from './critters-paint.js';
import {Shape} from './critters-rig.js';
const {sin,cos,PI,random,max,min}=Math;
// Cartoon effects: dust puffs, stars, fists and feathers, each one instanced draw, plus the big comic banner.
const css=`.cr{position:fixed;inset:0;z-index:31;pointer-events:none;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;overflow:hidden}
.cr .big{position:absolute;left:50%;top:20%;transform:translate(-50%,0) rotate(-4deg);font:italic 900 clamp(26px,5.4vw,76px)/1 Georgia,serif;color:#ffdf6b;-webkit-text-stroke:clamp(2px,.28vw,4px) #2a1230;paint-order:stroke fill;text-shadow:0 .08em 0 #b7302c,0 .16em .2em #0007;white-space:nowrap;opacity:0}
.cr .big.on{animation:crBig 2.6s cubic-bezier(.2,1.6,.4,1) forwards}.cr .big small{display:block;font:800 clamp(12px,1.35vw,19px)/1.3 system-ui;letter-spacing:.12em;text-transform:uppercase;color:#fff5de;-webkit-text-stroke:0;text-shadow:0 2px 6px #000b;text-align:center;margin-top:.6em}
@keyframes crBig{0%{opacity:0;transform:translate(-50%,0) rotate(-14deg) scale(2.6)}9%{opacity:1;transform:translate(-50%,0) rotate(-4deg) scale(1)}82%{opacity:1;transform:translate(-50%,0) rotate(-4deg) scale(1)}100%{opacity:0;transform:translate(-50%,-20px) rotate(-4deg) scale(.96)}}
.cr .pop{position:absolute;left:50%;top:34%;transform:translateX(-50%);font:900 clamp(18px,2.4vw,34px)/1.1 system-ui;color:#82ead8;-webkit-text-stroke:3px #151729;paint-order:stroke fill;white-space:nowrap;opacity:0}.cr .pop.on{animation:crPop 1.7s ease-out forwards}
@keyframes crPop{0%{opacity:0;transform:translate(-50%,24px) scale(.6)}12%{opacity:1;transform:translate(-50%,0) scale(1.12)}22%{transform:translate(-50%,0) scale(1)}75%{opacity:1}100%{opacity:0;transform:translate(-50%,-26px)}}
.cr .heat{position:absolute;left:50%;top:max(14px,env(safe-area-inset-top));transform:translateX(-50%);background:#151729d9;border:1px solid #ffefcd33;border-radius:12px;padding:8px 16px;color:#fff5de;font:700 13px system-ui;text-align:center;display:none}.cr .heat b{color:#ff9d8a}.cr .heat i{display:block;height:5px;border-radius:3px;background:#ffffff22;margin-top:6px;overflow:hidden}.cr .heat i::after{content:"";display:block;height:100%;width:var(--w,0%);background:#82ead8}
.cr .fade{position:absolute;inset:0;background:#0c0b14;opacity:0;transition:opacity .28s}`;
function star(){const s=new THREE.Shape();for(let i=0;i<10;i++){const a=i/10*2*PI+PI/2,r=i%2?.42:1;s[i?'lineTo':'moveTo'](cos(a)*r,sin(a)*r)}s.closePath();return new THREE.ExtrudeGeometry(s,{depth:.28,bevelEnabled:true,bevelSize:.08,bevelThickness:.08,bevelSegments:1}).translate(0,0,-.14)}
function fist(){const s=new Shape();s.ball(0,0,0,.5,.44,.46,0,0,12,8);for(let i=0;i<4;i++)s.ball(-.33+i*.22,-.05,-.40,.13,.2,.16,0,0,7,5);s.ball(-.45,.05,-.1,.16,.18,.28,0,0,7,5);s.loft([{c:[0,0,.35],r:[.32,.30],b:[0]},{c:[0,0,.95],r:[.36,.34],b:[0]}],10,0);const g=s.geometry(),o=new THREE.BufferGeometry();o.setAttribute('position',g.attributes.position);o.setAttribute('normal',g.attributes.normal);o.setIndex(g.index);return o}
// dust as a soft ball: thin at the rim, broken up by noise, lit like everything else
function smoke(){const m=new THREE.MeshStandardNodeMaterial({color:0xffffff,roughness:1,transparent:true,depthWrite:false,emissive:0x5a5148,emissiveIntensity:.18}),n=kn(positionWorld.mul(5.5)).mul(.6).add(kn(positionWorld.mul(13)).mul(.4));m.opacityNode=smoothstep(.12,.95,abs(dot(normalView,positionViewDirection)).mul(n.mul(.7).add(.62))).mul(.82);return m}
export class Fx{
  constructor(ctx){this.ctx=ctx;this.t=0;this.shakeT=0;
    const pool=(geo,mat,max,shadow)=>{const m=new THREE.InstancedMesh(geo,mat,max);m.frustumCulled=false;m.count=0;m.castShadow=!!shadow;m.visible=false;m.setColorAt(0,new THREE.Color(1,1,1));ctx.scene.add(m);return{m,max,list:[]}};
    this.puff=pool(new THREE.IcosahedronGeometry(1,2),smoke(),170,false);
    this.star=pool(star(),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.5,emissive:0xb87a00,emissiveIntensity:.55}),70);
    this.fist=pool(fist(),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.8}),14,true);
    this.plume=pool(new THREE.SphereGeometry(1,7,5),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.9}),90);
    this.o=new THREE.Object3D();this.c=new THREE.Color();this.brawl=null;
    if(typeof document==='undefined')return;const r=this.root=document.createElement('div');r.className='cr';r.innerHTML=`<style>${css}</style><div class="fade"></div><div class="big"></div><div class="pop"></div><div class="heat"></div>`;document.body.append(r);this.el=k=>r.querySelector('.'+k)}
  play(el){el.classList.remove('on');void el.offsetWidth;el.classList.add('on')}
  banner(text,sub=''){this.lastBanner=text;if(!this.root)return;const e=this.el('big');e.textContent=text;if(sub){const s=document.createElement('small');s.textContent=sub;e.append(s)}this.play(e)}
  pop(text){this.lastPop=text;if(!this.root)return;const e=this.el('pop');e.textContent=text;this.play(e)}
  heat(n,f){if(!this.root)return;const e=this.el('heat');if(n===null){if(this._h!==null){e.style.display='none';this._h=null}return}const k=n+'|'+Math.round(f*50);if(this._h===k)return;this._h=k;e.style.display='block';e.innerHTML=f>0?`<b>${n}</b> people have lost sight of you<i style="--w:${Math.round(f*100)}%"></i>`:`<b>${n}</b> people are after you<br>Run, hide, or find a car`}
  fade(on){if(this.root)this.el('fade').style.opacity=on?1:0}
  add(p,o){if(p.list.length>=p.max)p.list.shift();p.list.push(o)}
  puffs(x,y,z,n,r=.3,spd=1.6,col=0xe9e0d0){for(let i=0;i<n;i++){const a=random()*2*PI,s=spd*(.4+random());this.add(this.puff,{x:x+cos(a)*r*.5,y:y+random()*r,z:z+sin(a)*r*.5,vx:cos(a)*s,vy:.4+random()*1.1,vz:sin(a)*s,s:r*(.35+random()*.5),t:0,life:.45+random()*.5,col,g:-.4,drag:3.2,rx:random()*6,ry:random()*6})}}
  stars(x,y,z,n,spd=3){for(let i=0;i<n;i++){const a=random()*2*PI,s=spd*(.4+random()*.8);this.add(this.star,{x,y,z,vx:cos(a)*s,vy:1.8+random()*2.6,vz:sin(a)*s,s:.07+random()*.08,t:0,life:.6+random()*.5,col:random()<.7?0xffcf3a:0xffffff,g:7,drag:.6,rx:0,ry:random()*6,spin:8})}}
  feathers(x,y,z,n,col=0xd8d2c6){for(let i=0;i<n;i++){const a=random()*2*PI,s=.5+random()*1.1;this.add(this.plume,{x,y,z,vx:cos(a)*s,vy:.6+random()*1.2,vz:sin(a)*s,s:.045+random()*.03,t:0,life:1.6+random()*1.4,col,g:1.6,drag:2.4,rx:random()*6,ry:random()*6,spin:2.5,flat:1})}}
  update(dt){this.t+=dt;const o=this.o,b=this.brawl;
    if(b){b.t+=dt;const p=b.pos,r=b.r;for(let i=0;i<6;i++)if(random()<dt*30){const a=random()*2*PI,q=r*(.35+random()*.75);this.add(this.puff,{x:p.x+cos(a)*q,y:p.y+.15+random()*1.25*r,z:p.z+sin(a)*q,vx:cos(a)*1.4,vy:.5+random()*.9,vz:sin(a)*1.4,s:r*(.13+random()*.20),t:0,life:.45+random()*.45,col:[0xf2ead9,0xd9cbb2,0xc4b497][random()*3|0],g:-.3,drag:2.4,rx:random()*6,ry:random()*6})}
      if(random()<dt*13){const a=random()*2*PI;this.add(this.star,{x:p.x+cos(a)*r*1.05,y:p.y+.8+random()*.9,z:p.z+sin(a)*r*1.05,vx:cos(a)*2.6,vy:1.6+random()*2,vz:sin(a)*2.6,s:.12+random()*.08,t:0,life:.6+random()*.4,col:random()<.75?0xffcf3a:0xffffff,g:6,drag:.6,rx:0,ry:random()*6,spin:8})};
      if(random()<dt*9){const a=random()*2*PI;this.add(this.fist,{x:p.x+cos(a)*r*.95,y:p.y+.5+random()*1.1,z:p.z+sin(a)*r*.95,vx:cos(a)*4.4,vy:1+random(),vz:sin(a)*4.4,s:.24,t:0,life:.34,col:[0xf0c9ac,0x79442d,0xcc936a,0xa2684c][random()*4|0],g:0,drag:5,rx:0,ry:-a-PI/2+PI,aim:1})}}
    for(const k of[this.puff,this.star,this.fist,this.plume]){const L=k.list;let n=0;for(let i=0;i<L.length;i++){const q=L[i];q.t+=dt;if(q.t>=q.life)continue;const d=Math.exp(-q.drag*dt);q.vx*=d;q.vz*=d;q.vy=q.vy*(k===this.plume?d:1)-q.g*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;const u=q.t/q.life;let s=q.s;
        if(k===this.puff)s*=min(1,u*7)*(1-u*u*u);else if(k===this.fist)s*=sin(PI*min(1,u*1.15));else s*=min(1,(1-u)*3);
        o.position.set(q.x,q.y,q.z);if(q.aim)o.rotation.set(0,q.ry,0);else o.rotation.set(q.rx+(q.flat?sin(q.t*5)*.8:0),q.ry+q.t*(q.spin||.6),q.flat?sin(q.t*4)*.7:0);if(q.flat)o.scale.set(s*.32,s*.10,s);else o.scale.setScalar(max(1e-4,s));o.updateMatrix();k.m.setMatrixAt(n,o.matrix);k.m.setColorAt(n,this.c.setHex(q.col));L[n++]=q}
      L.length=n;k.m.count=n;k.m.visible=n>0;if(n){k.m.instanceMatrix.needsUpdate=true;k.m.instanceColor.needsUpdate=true}}}
  // orbiting stars over a dizzy head
  halo(x,y,z,dt){this.hT=(this.hT||0)+dt;if(this.hT>.09){this.hT=0;const a=this.t*5;this.add(this.star,{x:x+cos(a)*.3,y,z:z+sin(a)*.3,vx:-sin(a)*1.4,vy:.1,vz:cos(a)*1.4,s:.075,t:0,life:.5,col:0xffcf3a,g:0,drag:.5,rx:0,ry:0,spin:7})}}
}
