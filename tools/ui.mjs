// Interface screenshots. node tools/ui.mjs name '{"q":"season=summer&q=high","w":1280,"h":720,"touch":false,"load":45}' "js[ @wait ms]" ... : runs each line in the page, waits, takes shots/ui-<name>N.jpg
import {slot} from './slot.mjs';import {chromium} from 'playwright-core';import http from 'http';import {readFileSync,existsSync,rmSync,mkdirSync} from 'fs';import path from 'path';import {execFileSync} from 'child_process';
const [name,opt,...lines]=process.argv.slice(2),o={q:'season=summer&q=high',w:1280,h:720,...JSON.parse(opt||'{}')};mkdirSync('shots',{recursive:true});
const own=`.slots/page-${process.pid}.html`;console.log(execFileSync('node',['tools/build.mjs','--dev'],{encoding:'utf8',env:{...process.env,OUT:own}}).trim());const html=readFileSync(own);rmSync(own,{force:true});
const type={'.webp':'image/webp','.json':'application/json','.jpg':'image/jpeg','.png':'image/png'};
const srv=http.createServer((a,s)=>{const f=decodeURIComponent(a.url.split('?')[0]).slice(1);if(f.startsWith('assets/')&&!f.includes('..')){if(existsSync(f)){s.setHeader('content-type',type[path.extname(f)]||'application/octet-stream');return s.end(readFileSync(f))}s.statusCode=404;return s.end()}s.setHeader('content-type','text/html');s.end(html)}).listen(0,'127.0.0.1');await new Promise(r=>srv.on('listening',r));
await slot();const t0=Date.now(),T=()=>((Date.now()-t0)/1000).toFixed(1)+'s';const kill=setTimeout(()=>{console.log('gave up',T());process.exit(3)},120000);
const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-webgpu','--mute-audio']});
const c=await b.newContext({viewport:{width:o.w,height:o.h},hasTouch:!!o.touch,isMobile:!!o.touch,deviceScaleFactor:o.dpr||1});const p=await c.newPage();await p.addInitScript(()=>{navigator.getGamepads=()=>[]});
const er=new Map(),E=t=>er.set(t.slice(0,400),(er.get(t.slice(0,400))||0)+1);p.on('console',m=>{if(['error','warning'].includes(m.type()))E(m.text())});p.on('pageerror',e=>E('PAGEERR '+e.stack));
const shot=async n=>{const f=`shots/ui-${name}${n}.jpg`;await p.screenshot({path:f,type:'jpeg',quality:88});console.log(f,T())};
await p.goto(`http://127.0.0.1:${srv.address().port}/?${o.q}`);
if(o.load){await p.waitForFunction(v=>parseFloat(document.getElementById('bar').style.width)>=v,o.load,{timeout:60000});await shot('-load')}
for(let i=0;i<34;i++){const m=await Promise.race([p.evaluate(()=>window.__game?.ready?1:document.getElementById('msg').textContent),new Promise(r=>setTimeout(r,2900,'(busy)'))]).catch(e=>e.message);if(m===1)break;if(i%4===3)console.log(T(),m);await p.waitForTimeout(500)}console.log('ready',T());
let i=0;for(const l of lines){const [js,w]=l.split(' @');const r=await p.evaluate(js).catch(e=>'ERR '+e.message.slice(0,300));if(r!=null)console.log(i,JSON.stringify(r));await p.waitForTimeout(+(w||1500));await shot(i++)}
for(const[k,n]of er)console.log('ERR x'+n,k);await b.close();srv.close();clearTimeout(kill);process.exit(0);
