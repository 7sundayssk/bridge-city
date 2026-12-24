// DigiMini: triangles and draw meshes per top-level group at one or more spots. node tools/dm-tri.mjs "hour=15&q=high" x,z,tx,tz ...
import {slot} from './slot.mjs';import {chromium} from 'playwright-core';import http from 'http';import {readFileSync,existsSync} from 'fs';import {execFileSync} from 'child_process';import path from 'path';
const [q,...v]=process.argv.slice(2),own=`.slots/tri.html`;execFileSync('node',['tools/build.mjs','--dev'],{env:{...process.env,OUT:own}});const html=readFileSync(own);
const srv=http.createServer((a,s)=>{const f=decodeURIComponent(a.url.split('?')[0]).slice(1);if(f.startsWith('assets/')&&!f.includes('..')){if(existsSync(f)){s.setHeader('content-type',{'.webp':'image/webp','.json':'application/json','.jpg':'image/jpeg'}[path.extname(f)]||'application/octet-stream');s.end(readFileSync(f))}else{s.statusCode=404;s.end()}return}s.setHeader('content-type','text/html');s.end(html)});await new Promise(r=>srv.listen(0,'127.0.0.1',r));
await slot();const kill=setTimeout(()=>{console.log('gave up');process.exit(3)},200000);
const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-webgpu','--mute-audio']});
const p=await b.newPage({viewport:{width:1280,height:720}});await p.goto(`http://127.0.0.1:${srv.address().port}/?auto&${q}`);await p.waitForFunction('window.__game&&__game.ready',null,{timeout:90000});
await p.evaluate(()=>{const g=__game,w=g.world,y=w.heightAt(-205,418,1e9);g.player.pos.set(-195,y,424);g.settle(-205,418);g.free=[-203,y+1.8,424,-221,y+3.2,417,64]});
await p.waitForTimeout(5000);await p.screenshot({path:'shots/box.jpg',type:'jpeg',quality:85});
const vw=p.viewportSize(),S=vw.width/640;
const dark=async()=>{await p.waitForTimeout(500);const im=await p.screenshot({type:'png',clip:{x:414*S,y:283*S,width:14*S,height:12*S}});return execFileSync('ffmpeg',['-v','error','-i','-','-vf','scale=1:1:flags=area','-f','rawvideo','-pix_fmt','gray','-'],{input:im})[0]};
await p.evaluate(()=>{const g=__game;window.L=[];g.scene.traverse(m=>{if((m.isMesh||m.isSprite||m.isPoints||m.isLine)&&m.visible)L.push(m)});window.lay=L.map(m=>m.layers.mask)});
const N=await p.evaluate(()=>L.length),base=await dark();console.log('leaves',N,'base',base);
let a=0,z=N;const hide=(a,z)=>p.evaluate(([a,z])=>L.forEach((m,i)=>m.layers.mask=i>=a&&i<z?0:lay[i]),[a,z]);
while(z-a>1){const m=(a+z)>>1;await hide(a,m);const d=await dark();console.log(a,m,d);if(d>base+25)z=m;else a=m}
await hide(0,0);
console.log(await p.evaluate(a=>{const m=L[a],g=__game;let P=m,path='';while(P){path=(P.name||P.type)+'>'+path;P=P.parent}const w=m.getWorldPosition(new g.scene.position.constructor());m.geometry.computeBoundingBox?.();return JSON.stringify({path,mat:m.material?.type,name:m.material?.name,col:m.material?.color?.getHexString?.(),inst:m.isInstancedMesh,count:m.count,at:[w.x,w.y,w.z].map(v=>+v.toFixed(2)),bb:m.geometry.boundingBox,ud:Object.keys(m.userData),attrs:Object.keys(m.geometry.attributes),verts:m.geometry.attributes.position?.count})},a));
await b.close();srv.close();clearTimeout(kill);
