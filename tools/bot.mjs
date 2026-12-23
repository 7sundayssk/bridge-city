// Plays every job to the end by simulation: teleports to each target, presses the real keys, uses real timers.
import {chromium} from 'playwright-core';import http from 'http';import {readFileSync} from 'fs';
const html=readFileSync('out/index.html');const srv=http.createServer((q,s)=>{s.setHeader('content-type','text/html');s.end(html)});await new Promise(r=>srv.listen(0,'127.0.0.1',r));const U=`http://127.0.0.1:${srv.address().port}/?auto&manual&q=low`;
const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--mute-audio']});
const p=await b.newPage({viewport:{width:320,height:180}});await p.addInitScript(()=>{navigator.getGamepads=()=>[]});const errs=new Map();const er=t=>errs.set(t.slice(0,400),(errs.get(t.slice(0,400))||0)+1);p.on('console',m=>m.type()==='error'&&er(m.text()));p.on('pageerror',e=>er('PAGEERR '+e.stack));
await p.goto(U);await p.waitForFunction('window.__game?.ready',null,{timeout:60000});
const out=await p.evaluate(async(part)=>{const g=__game,m=g.missions,P=g.player,R=[];g.renderer.render=()=>{};let why2='';g.events.on('toast',t=>why2=t.text);const only=(part.split(':')[1]||'').split(',').filter(Boolean);part=part.split(':')[0];let T=performance.now();const t0=performance.now();
 const tick=n=>{for(let i=0;i<n;i++){T+=50;g.tick(T,.05)}};const key=c=>{dispatchEvent(new KeyboardEvent('keydown',{code:c}));tick(1);dispatchEvent(new KeyboardEvent('keyup',{code:c}));tick(1)};
 const put=(x,z)=>{const v=P.vehicle;const y=g.world.heightAt(x,z,1e4);if(v){v.pos.set(x,y,z);v.vel?.set?.(0,0,0);v._prev.copy(v.pos);v._ground();v.pos.y=v._floor;v._prev.copy(v.pos);v.grounded=true;v.yawRate=0}P.pos.set(x,y,z);P.vel.set(0,0,0)};
 const inCar=()=>{if(P.vehicle)return true;const t=g.truck;const e=g.world.nearestEdge(P.pos.x,P.pos.z).edge.pts,hx=e[1][0]-e[0][0],hz=e[1][1]-e[0][1],hl=Math.hypot(hx,hz);t.heading=Math.atan2(hx,-hz);t.health=100;t.sinking=false;const X=P.pos.x+hx/hl*3,Z=P.pos.z+hz/hl*3;t.pos.set(X,g.world.heightAt(X,Z,1e4),Z);t.vel?.set?.(0,0,0);for(let i=0;i<4&&!P.vehicle;i++){key('KeyE');tick(26)}return !!P.vehicle};
 const outCar=()=>{for(let i=0;i<4&&P.vehicle;i++){key('KeyE');tick(16)}return !P.vehicle};
 if(part==='jobs'){let story=[],spent=0;g.events.on('missionDone',j=>story.push(j.id));
  for(const job of m.jobs){if(only.length&&!only.includes(job.id))continue;const t=performance.now(),cash=m.cash;let why='';g.police.clear();if(P.vehicle)outCar();const h=m.places[job.start];put(h.x,h.z);tick(3);
   if(!job.side){key('KeyG');if(m.active?.id!==job.id)why='G did not start it, got '+m.active?.id}if(m.active?.id!==job.id){m.active&&m.fail('x');m.start(job.id)}
   let guard=0,steps=0,last=null;while(m.active===job&&guard++<900){const s=m.step;if(s!==last){last=s;steps++}
     if(s.type==='evade'){put(-1200,900);tick(20);continue}
     if(s.type==='follow'){const q=m.lead.position;put(q.x+4,q.z+4);tick(6);continue}
     if(['drive','race','stunt'].includes(s.type)&&!P.vehicle){if(!inCar()){why='could not enter truck';break}continue}
     put(m.target.x,m.target.z);if(s.type==='stunt'&&P.vehicle){const v=P.vehicle;v.vel.set(Math.sin(v.heading)*16,0,-Math.cos(v.heading)*16);v.speed=16}
     tick(1);if(m.step===s&&['talk','collect','deliver'].includes(s.type))key('KeyG')}
   const ok=story.includes(job.id);R.push(`${ok?'PASS':'FAIL'} ${job.id} steps ${steps}/${job.steps.length} cash +${m.cash-cash}/${job.reward} ${why} ${ok?'':'reason: '+why2} ${Math.round(performance.now()-t)}ms`);if(!ok&&m.active)m.fail('bot')}
  R.push('completed '+m.completed.size+' cash '+m.cash)}
 if(part==='law'){const S=g.spawnPoint;const ev=[];for(const n of['booked','knockout'])g.events.on(n,()=>ev.push(n+'@'+g.time.toFixed(0)));put(S[0],S[1]);
  g.police.crime(1);let i=0;while(!ev.length&&i++<120)tick(20);R.push('arrest while standing still: '+(ev[0]||'never')+' units '+g.police.units.length);tick(400);R.push('after bust: level '+g.police.level+' at '+P.pos.x.toFixed(0)+','+P.pos.z.toFixed(0)+' health '+P.health);
  put(300,60);tick(5);P.damage(100);tick(400);R.push('after knockout: '+ev.at(-1)+' at '+P.pos.x.toFixed(0)+','+P.pos.z.toFixed(0)+' health '+P.health+' on '+g.world.surfaceAt(P.pos.x,P.pos.z));
  g.police.crime(2);tick(100);const n=g.police.units.length;put(-1200,900);let k=0;while(g.police.level&&k++<120)tick(20);R.push(`2 stars: ${n} units, lost them hiding in ${k}s, units left ${g.police.units.length}`);
  put(S[0],S[1]);tick(10);g.police.crime(5);const L=[];for(let q=0;q<6;q++){tick(40);L.push(g.police.level+'*/'+g.police.units.length+'u')}R.push('5 stars, on foot in the open, every 2s: '+L.join(' '))}
 R.push('page time '+Math.round((performance.now()-t0)/1000)+'s');return R},process.argv[2]);
console.log(out.join('\n'));for(const[k,v]of errs)console.log('ERR x'+v,k);await b.close();srv.close();
