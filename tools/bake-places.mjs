// Reads real kerbside points from the running game and writes shared/places.js (used by the lobby server for quests).
import {chromium} from 'playwright-core';import http from 'http';import {readFileSync,writeFileSync,mkdirSync} from 'fs';
const html=readFileSync('out/index.html');const srv=http.createServer((q,s)=>{s.setHeader('content-type','text/html');s.end(html)});await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--mute-audio']});
const p=await b.newPage({viewport:{width:320,height:180}});await p.goto(`http://127.0.0.1:${srv.address().port}/?auto&manual&q=low`);await p.waitForFunction('window.__game?.ready',null,{timeout:60000});
const out=await p.evaluate(()=>{const g=__game,w=g.world,r=v=>Math.round(v*10)/10;const o={};
 for(const[k,v]of Object.entries(g.missions.places))o[k]={name:v.name,x:r(v.x),z:r(v.z)};
 for(const d of w.decks||[]){const L=d.line;if(!L?.length)continue;const a=L[0],c=L[L.length-1];const q=t=>{const e=w.nearestEdge(t.x??t[0],t.z??t[2]??t[1]);return e?e.edge.pts:null};o['deck_'+d.key+'_a']={name:d.key,x:r(a.x??a[0]),z:r(a.z??a[1])};o['deck_'+d.key+'_b']={name:d.key,x:r(c.x??c[0]),z:r(c.z??c[1])}}
 const poi=(w.pois||[]).slice(0,400).map(q=>[q.name,q.kind,r(q.x),r(q.z)]);return{o,poi,bounds:w.bounds}});
mkdirSync('shared',{recursive:true});writeFileSync('/dev/stdout',JSON.stringify(out,null,0)+'\n');await b.close();srv.close();
