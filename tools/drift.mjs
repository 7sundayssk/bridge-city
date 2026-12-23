// Does a player with no keys pressed stay put? node tools/drift.mjs [folder] [query]
import {chromium} from 'playwright-core';import http from 'http';import {readFileSync} from 'fs';
const html=readFileSync((process.argv[2]||'.')+'/out/index.html');const srv=http.createServer((q,s)=>{s.setHeader('content-type','text/html');s.end(html)});await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--mute-audio']});
const p=await b.newPage({viewport:{width:960,height:540}});await p.goto(`http://127.0.0.1:${srv.address().port}/?auto&hour=15&q=low${process.argv[3]||''}`);await p.waitForFunction('window.__game?.ready',null,{timeout:60000});
for(let i=0;i<9;i++){console.log(await p.evaluate(()=>{const g=__game,p=g.player,r=v=>+v.toFixed(2);const n=g.peds.list.map(q=>[r(Math.hypot(q.pos.x-p.pos.x,q.pos.z-p.pos.z))]).sort((a,b)=>a[0]-b[0])[0];return JSON.stringify({pos:p.pos.toArray().map(r),vel:p.vel.toArray().map(r),mode:p.state.mode,pads:[...navigator.getGamepads()].filter(Boolean).map(q=>[q.id.slice(0,30),q.axes.map(r)]),axes:Object.entries(g.input).filter(([k,v])=>typeof v==='number'&&v).map(([k,v])=>k+':'+r(v)),ped:n,fps:Math.round(g.fps)})}));await p.waitForTimeout(700)}
await b.close();srv.close();
