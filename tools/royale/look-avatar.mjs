// Pictures of the players: node tools/royale/look-avatar.mjs [sheet ...]   sheets: poses more moves pitch guns far    (all of them when none is named; one Chrome, under a minute)
// node tools/royale/look-avatar.mjs check   the same players without a browser: no bad numbers, hands on the gun, feet on the ramp, time per frame for 18
import { build } from 'esbuild'; import http from 'http'; import { existsSync, mkdirSync, writeFileSync, rmSync } from 'fs'; import path from 'path'; import os from 'os'
const root = process.cwd(), args = process.argv.slice(2), check = args[0] === 'check', want = args.filter(a => a !== 'check')
const alias = { name: 'three', setup(b) {
  b.onResolve({ filter: /^three$/ }, a => b.resolve('three/webgpu', { resolveDir: root, kind: a.kind }))
  b.onResolve({ filter: /scenery\.js$/ }, a => existsSync(path.resolve(a.resolveDir, a.path)) ? undefined : (console.log('scenery.js is not there yet: a stand-in glider'), { path: 'scenery', namespace: 'stub' }))
  b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ resolveDir: root, contents: `import * as THREE from 'three';export function makeGlider(c){const g=new THREE.Group(),m=new THREE.Mesh(new THREE.SphereGeometry(1.9,24,10,0,6.3,0,1.1).scale(1,.6,.7).translate(0,1,0),new THREE.MeshStandardMaterial({color:c,side:2}));g.add(m);return g}` }))
} }
const common = `
import * as THREE from 'three'; import {Avatar} from './src/royale/avatar.js'; import {F,WEAPONS,ITEMS} from './shared/royale.js'; import {randomLook} from './src/people/character.js'
const G=F.ground,A=F.aim, rnd=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
const LOOKS=[...Array(24)].map((_,i)=>({...randomLook(rnd(i*31+7),i%5===4?'winter':'summer'),height:1.72+(i%4)*.07}))
// a pose: [label, held, flags, {f forward m/s, r right m/s, pitch, vy, y, secs, at:[[seconds before the picture, method, arg]], ramp, cam}]
const POSES=[['idle','carbine',G,{}],['aim','black',G|A,{}],['run','pump',G,{f:5.2}],['strafe right','lever',G,{r:5.2}],['strafe left','carbine',G,{r:-5.2}],['run backwards','bolt',G,{f:-5.2}],
 ['sprint','goose',G|F.sprint,{f:8.2}],['crouch aim','bolt',G|F.crouch|A,{}],['double jump','lever',0,{f:5,vy:3,y:1.2,at:[[.2,'dbl']],cam:1.2}],['dive','black',F.dive,{f:18,vy:-24,y:30,secs:1.5}],['glide','black',F.glide,{f:13,vy:-5.5,y:30,secs:1.5,cam:2.1}],['stick swing','',G,{at:[[.17,'swing']]}]]
const MORE=[['pistol','pistol',G|A,{}],['pistol ready','revolver',G,{f:3}],['stick','',G,{}],['stick run','',G,{f:5.2}],['launcher','honker',G,{}],['food','coffee',G,{}],['building','',G|F.build,{}],['swim','carbine',F.swim,{f:2.5}],
 ['ramp up','pump',G,{f:3.2,ramp:.62}],['ramp idle','black',G|A,{ramp:.62}],['crouch walk','range9',G|F.crouch,{f:2.4}],['hurt','pump',G,{at:[[.05,'hurt']]}]]
const MOVES=[...[.05,.11,.17,.22,.28,.36].map(t=>['swing '+t,'',G,{at:[[t,'swing']]}]),['swing back','',G,{at:[[.6,'swing'],[.19,'swing']]}],['kick bolt','bolt',G|A,{at:[[.04,'fire']]}],['kick sawed','sawed',G,{at:[[.04,'fire']]}],['reload','black',G,{at:[[.5,'reload',2]]}],['cheer','pump',G,{at:[[.8,'react','cheer']]}],['tuck, shooting','black',A,{f:4,vy:2,y:1.2,at:[[.25,'dbl']],cam:1.2}]]
const PITCH=[['up','black',.785],['down','black',-.785],['up','pistol',.785],['down','pistol',-.785],['up','pump',.785,1],['down','pump',-.785,1],['up','honker',.785],['down','bolt',-.785,0,F.crouch]].map(([n,k,p,no,x=0])=>[n+' 45 '+k+(no?' (no aim)':'')+(x?' crouched':''),k,G|x|(no?0:A),{pitch:p}])
const GUNS=Object.keys(WEAPONS).map(k=>[k,k,G|A,{}])
class Actor{constructor(ctx,p,i,o={}){const [label,held,flags,q]=p;this.p=p;this.q=q;this.label=label;this.x0=(i%50)*40;this.yaw=.0;this.s={x:this.x0,y:q.y||0,z:0,yaw:this.yaw,pitch:q.pitch||0,speed:Math.hypot(q.f||0,q.r||0),vy:q.vy||0,flags,held,alive:true}
  this.av=new Avatar({scene:ctx.scene,world:{heightAt:(x,z)=>q.ramp?-z*q.ramp:0,waterY:held&&flags&F.swim?1.06:NaN},arena:q.ramp?{ground:(x,z)=>-z*q.ramp}:null},{id:o.id||'b'+i,name:o.name||'',look:LOOKS[i%24],bot:!o.name})}
 run(secs,dt=1/60,dist=5){const q=this.q,s=this.s;let left=secs;while(left>1e-6){const a=s.yaw;s.x+=((q.f||0)*Math.sin(a)+(q.r||0)*Math.cos(a))*dt;s.z+=(-(q.f||0)*Math.cos(a)+(q.r||0)*Math.sin(a))*dt;if(q.ramp)s.y=-s.z*q.ramp;left-=dt;for(const [t,m,v] of q.at||[])if(left<=t&&left+dt>t){if(m==='dbl')s.flags|=F.double;else this.av[m](v)}this.av.update(dt,s,dist)}return this}}
`
const bundle = async (code, platform) => (await build({ stdin: { contents: common + code, resolveDir: root }, bundle: true, format: 'esm', write: false, target: 'es2022', platform, plugins: [alias], loader: { '.json': 'json' }, logLevel: 'error' })).outputFiles[0].text

if (check) {
  // enough of a canvas for the people's printed shirts and the name tag
  const pen = new Proxy({}, { get: (o, k) => k in o ? o[k] : k === 'measureText' ? t => ({ width: String(t).length * 20 }) : k === 'getImageData' || k === 'createImageData' ? (a, b, w, h) => ({ data: new Uint8ClampedArray((w || a) * (h || b) * 4), width: w || a, height: h || b }) : /Gradient$/.test(k) ? () => ({ addColorStop() { } }) : () => { }, set: (o, k, v) => (o[k] = v, true) })
  globalThis.document = { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => pen }) }
  const code = await bundle(`
const scene=new THREE.Scene(),v=new THREE.Vector3(),w=new THREE.Vector3();let bad=0,n=0;const say=(...a)=>console.log(...a);globalThis.__wait=ms=>{const t=performance.now();while(performance.now()-t<ms);}
const all=[...POSES,...MORE,...PITCH,...GUNS,...MOVES,['stick crouch','',G|F.crouch,{}],['stick crouch walk','',G|F.crouch,{f:2.4}]];
for(const p of all){const a=new Actor({scene},p,n++);__wait(31);a.run(1.2);const av=a.av;scene.updateMatrixWorld(true);if(av.lod<0||!av.visible){bad++;say('not drawn',p[0]);continue}
 for(const b of av.chars[av.lod].skeleton.bones.slice(0,22))if(!b.matrixWorld.elements.every(Number.isFinite)){bad++;say('bad bone',p[0],b.name);break}
 av.muzzle(v);if(!Number.isFinite(v.x+v.y+v.z)){bad++;say('bad muzzle',p[0])}
 const B=av.chars[av.lod].bones,i=av.info;let out='';
 if(!av.onBack&&i.kind!=='food'){B.fingersR.getWorldPosition(v);av.gun.getWorldPosition(w);if(i.kind==='stick')av.gun.localToWorld(w.set(0,0,.22));const r=v.distanceTo(w);B.fingersL.getWorldPosition(v);av.gun.worldToLocal(v);const l=Math.hypot(v.x-i.sup.x,v.y-i.sup.y,i.kind==='hand'||i.kind==='stick'?0:0);out='right '+(r*100).toFixed(1)+' left '+(l*100).toFixed(1)+' cm, slid '+((v.z-i.sup.z)*100).toFixed(0);if(r>.09||l>.12&&p[0]!=='reload'){bad++;out+='  OFF'}}
 for(const f of ['footL','footR']){B[f].getWorldPosition(v);const g=p[3].ramp?-v.z*p[3].ramp:0;if(p[2]&G&&(v.y-g<.05||v.y-g>.6)){bad++;out+=' foot '+f+' '+(v.y-g).toFixed(2)}}
 if(p[1]===''&&!av.onBack&&!p[3].at){let lo=9;av.gun.traverse(m=>{const q=m.geometry?.attributes.position;if(q)for(let i=0;i<q.count;i++)lo=Math.min(lo,v.fromBufferAttribute(q,i).applyMatrix4(m.matrixWorld).y)});out+=' blade '+lo.toFixed(2);if(lo<.01||lo>.4){bad++;out+=' OFF'}}
 av.muzzle(v);const s=a.s,dx=v.x-s.x,dy=v.y-s.y,dz=v.z-s.z;say(p[0].padEnd(22),out,' muzzle',dx.toFixed(2),dy.toFixed(2),dz.toFixed(2));av.dispose()}
// hostile and odd input
{const a=new Actor({scene},POSES[0],0,{id:'p1',name:'<img src=x onerror=1>'});a.run(.2);for(const s of [null,undefined,{},{x:NaN,y:0,z:0,yaw:0,pitch:0},{...a.s,yaw:1e9,pitch:-99,speed:1e9,vy:-1e9},{...a.s,held:'__proto__'},{...a.s,held:'constructor'},{...a.s,flags:1023},{...a.s,flags:NaN}])for(let i=0;i<30;i++)a.av.update(1/60,s,i*20);a.av.react('dance');a.av.react(99);a.av.react('x');a.av.reload(1);a.run(1);a.av.visible=false;a.av.update(.016,a.s,3);if(a.av.visible)bad++;a.av.dispose();if(scene.children.length)bad++,say('left behind',scene.children.length)}
// 18 at once
const L=[];for(let i=0;i<18;i++){__wait(31);const a=new Actor({scene},all[i%12],i);a.run(.1,1/60,i<9?10:60);L.push(a)}
const pass=(near)=>{const t=performance.now();for(let k=0;k<600;k++)for(let i=0;i<18;i++)L[i].run(1/60,1/60,near?10:i<6?12:i<12?60:140);return(performance.now()-t)/600};pass(true);pass(false);const h=process.memoryUsage;say('18 near',pass(true).toFixed(3),'ms a frame; mixed distances',pass(false).toFixed(3),'ms');globalThis.gc?.();const m0=h().heapUsed;for(let k=0;k<200;k++)for(let i=0;i<18;i++)L[i].av.update(1/60,L[i].s,10);say('garbage per frame for 18:',((h().heapUsed-m0)/200/1024).toFixed(1),'KB (rough)');say(bad?'BAD '+bad:'all good');process.exitCode=bad?1:0
`, 'node')
  const f = path.join(os.tmpdir(), `look-avatar-${process.pid}.mjs`); writeFileSync(f, code); try { await import(f) } finally { rmSync(f, { force: true }) }
} else {
  const { shotlock } = await import('../shotlock.mjs'), { chromium } = await import('playwright-core'); mkdirSync('shots/royale', { recursive: true })
  const js = await bundle(`
const W=300,H=380,cv=document.createElement('canvas');document.body.append(cv);const R=new THREE.WebGPURenderer({canvas:cv,antialias:true});R.setPixelRatio(1);R.setSize(W,H,false);R.toneMapping=THREE.AgXToneMapping;R.toneMappingExposure=1.15;R.shadowMap.enabled=true;await R.init()
const scene=new THREE.Scene();scene.background=new THREE.Color('#a9cbe6');scene.add(new THREE.HemisphereLight('#dcebff','#7d8a6a',2.1));const sun=new THREE.DirectionalLight('#fff0d6',4.2);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-3,right:3,top:3,bottom:-3,near:1,far:30});sun.shadow.normalBias=.02;scene.add(sun,sun.target)
const g=document.createElement('canvas');g.width=g.height=256;const c2=g.getContext('2d');c2.fillStyle='#8f9f7a';c2.fillRect(0,0,256,256);c2.strokeStyle='#74855f';c2.lineWidth=5;c2.strokeRect(0,0,256,256);const tex=new THREE.CanvasTexture(g);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=1000;tex.repeat.set(1,1);tex.anisotropy=8
const floor=new THREE.Mesh(new THREE.PlaneGeometry(12,12).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({map:tex,roughness:.95}));tex.repeat.set(12,12);floor.receiveShadow=true;scene.add(floor);const cam=new THREE.PerspectiveCamera(30,W/H,.05,500)
const frame=()=>new Promise(r=>requestAnimationFrame(r))
async function draw(a,view){const s=a.s,q=a.q,x=s.x,y=(a.av.group.position.y),z=s.z,air=s.y>3,k=q.cam||1,an=s.yaw+view.a,d=view.d*k,ty=y+(view.ty??.95)*(k>1.5?1.6:1);floor.visible=!air&&!(s.flags&F.swim);floor.position.set(Math.round(x),q.ramp?s.y:0,q.ramp?z:Math.round(z));floor.rotation.x=q.ramp?Math.atan(q.ramp):0
 cam.fov=view.fov||30;cam.updateProjectionMatrix();cam.position.set(x+Math.sin(an)*d,ty+(view.h??.55)*k,z-Math.cos(an)*d);cam.lookAt(x+(view.dx||0),ty,z);sun.target.position.set(x,y+1,z);sun.position.set(x+5,y+11,z-6);for(const b of L)b.av.group.visible=b===a;R.render(scene,cam);await frame();R.render(scene,cam)}
let L=[];window.sheet=async(name,o={})=>{const list={poses:POSES,more:MORE,moves:MOVES,pitch:PITCH,guns:GUNS}[name];L.forEach(a=>a.av.dispose());L=[]
 const views=name==='guns'?[{a:-.75,d:1.9,ty:1.42,h:.12,fov:34},{a:.95,d:1.9,ty:1.42,h:.2,fov:34}]:name==='pitch'?[{a:-1.35,d:4.3},{a:2.6,d:4.3,h:.8}]:[{a:-.7,d:4.4},{a:2.55,d:4.6,h:.9}]
 for(let i=0;i<list.length;i++){await new Promise(r=>setTimeout(r,31));const a=new Actor({scene},list[i],i);a.run(a.q.secs||1.25);L.push(a)}
 const cols=name==='guns'?7:name==='pitch'?8:6,rows=Math.ceil(list.length/cols)*2,out=document.createElement('canvas');out.width=cols*W;out.height=rows*H;const G2=out.getContext('2d');
 for(let i=0;i<L.length;i++)for(let v=0;v<2;v++){await draw(L[i],views[v]);const X=(i%cols)*W,Y=(Math.floor(i/cols)*2+v)*H;G2.drawImage(cv,X,Y);if(!v){G2.fillStyle='rgba(20,28,36,.75)';G2.fillRect(X,Y,W,26);G2.fillStyle='#fff';G2.font='600 16px sans-serif';G2.fillText(L[i].label,X+8,Y+19)}}
 return out.toDataURL('image/jpeg',.88)}
window.far=async()=>{L.forEach(a=>a.av.dispose());L=[];const w=1500,h=700;R.setSize(w,h,false);const o=[];for(let i=0;i<12;i++){await new Promise(r=>setTimeout(r,31));const a=new Actor({scene},[...POSES,...MORE][[0,1,2,3,5,6,7,12,14,15,16,17][i]],i,{id:'p'+i,name:i<6?['Sam','Taylor','<b>Matt</b>','Bree','A very long name 123','Zo\\u00eb'][i]:''});a.s.x=a.x0=(i%6)*1.5-3.75;a.q={...a.q,f:0,r:0};a.s.z=i<6?0:-9;a.run(1,1/60,i<6?5:45);a.s.x=a.x0;a.s.z=i<6?0:-9;a.av.update(1/60,a.s,i<6?5:45);o.push(a)}
 floor.visible=true;floor.rotation.x=0;floor.position.set(0,0,0);floor.scale.set(3,1,3);cam.aspect=w/h;cam.fov=42;cam.position.set(0,2.1,8.2);cam.lookAt(0,1.1,0);cam.updateProjectionMatrix();sun.target.position.set(0,0,-3);sun.position.set(6,14,5);Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9});sun.shadow.camera.updateProjectionMatrix();cam.position.z=7.5;for(let i=0;i<3;i++){R.render(scene,cam);await frame()}R.render(scene,cam);const out=document.createElement('canvas');out.width=w;out.height=h;out.getContext('2d').drawImage(cv,0,0);return out.toDataURL('image/jpeg',.88)}
window.ok=true`, 'browser')
  const srv = http.createServer((q, s) => { if (q.url === '/a.js') { s.setHeader('content-type', 'text/javascript'); s.end(js) } else { s.setHeader('content-type', 'text/html'); s.end('<!doctype html><meta charset=utf-8><body style="margin:0"><script type=module src=/a.js></script>') } }); await new Promise(r => srv.listen(0, '127.0.0.1', r))
  await shotlock(); const t0 = Date.now(), T = () => ((Date.now() - t0) / 1000).toFixed(1) + 's'; let b; const kill = setTimeout(async () => { console.log('gave up at', T()); try { await b?.close() } catch { } process.exit(3) }, 57000)
  b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu', '--mute-audio'] })
  try {
    const p = await b.newPage({ viewport: { width: 400, height: 400 } }), er = new Map(), E = t => { t = String(t).slice(0, 500); er.set(t, (er.get(t) || 0) + 1) }; p.on('console', m => { if (['error', 'warning'].includes(m.type())) E(m.text()) }); p.on('pageerror', e => E('PAGE ' + e.stack))
    await p.goto(`http://127.0.0.1:${srv.address().port}/`); await p.waitForFunction('window.ok', null, { timeout: 25000 }).catch(() => E('page not ready')); console.log('ready', T())
    for (const n of want.length ? want : ['poses', 'more', 'moves', 'pitch', 'guns', 'far']) { const u = await p.evaluate(n => n === 'far' ? window.far() : window.sheet(n), n); const f = `shots/royale/avatar-${n}.jpg`; writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); console.log(f, T()) }
    for (const [k, n] of er) console.log('x' + n, k)
  } catch (e) { console.log('failed', String(e.message).slice(0, 400)) }
  clearTimeout(kill); await b.close(); srv.close(); console.log('closed', T()); process.exit(0)
}
