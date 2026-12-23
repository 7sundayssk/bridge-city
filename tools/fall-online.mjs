// A deadly fall inside a lobby: the friend sees it and helps you up; with no help you come back at the hospital. Then the cat mob with two players in. node tools/fall-online.mjs
import {chromium} from 'playwright-core';import assert from 'assert/strict'
const U=process.env.URL??'http://127.0.0.1:8799',b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']}),errs=[]
const player=async name=>{const c=await b.newContext({viewport:{width:960,height:540}}),p=await c.newPage();p.on('pageerror',e=>errs.push(name+' '+e.stack));await p.addInitScript(()=>{navigator.getGamepads=()=>[]});await p.goto(U+'/?auto&shot&q=low&hour=14');await p.waitForFunction('window.__game?.ready',null,{timeout:60000});return p}
const until=(p,f,t=20000)=>p.waitForFunction(f,null,{timeout:t,polling:50}),other='[...__game.net.players.values()][0]'
const drop=p=>p.evaluate(()=>{const q=__game.player;q.pos.y+=45;q.vel.set(0,0,0);q.grounded=false})
try {
  const [A,B]=await Promise.all([player('Ana'),player('Ben')])
  for(const [p,n] of [[A,'Ana'],[B,'Ben']]) await p.evaluate(n=>__game.net.join({crew:'FALL22'},n).then(()=>1),n)
  await until(A,'__game.net.players.size===1');await until(B,'__game.net.players.size===1')
  await drop(A);await until(A,'__game.player.health<=0');await until(B,`${other}.mode==='ragdoll'`);console.log('ok  Ana dies from the fall, Ben sees her down:',await A.evaluate("document.querySelector('.cinema b').textContent+' / '+document.querySelector('.cinema .tag').textContent"))
  await B.evaluate(()=>{const q=[...__game.net.players.values()][0].pos;__game.player.respawn(q.x+1,q.z)});await until(B,"/Help Ana up/.test(__game.net.prompt)");await B.keyboard.press('KeyE');await until(A,'__game.player.health>=50');await until(B,`${other}.mode==='foot'`);console.log('ok  Ben helps her up, both on their feet')
  await drop(A);await until(A,'__game.player.health<=0');await until(A,'__game.player.health>0&&Math.hypot(__game.player.pos.x-470,__game.player.pos.z+560)<60',30000);await until(B,`${other}.mode==='foot'`);console.log('ok  no help: back at the hospital alive, still in the lobby',await A.evaluate('__game.net.on'))
  await A.evaluate(()=>{const g=__game;g.player.respawn(...g.spawnPoint)});await A.waitForTimeout(1500);const fps=()=>A.evaluate(()=>new Promise(r=>{let n=0,t0=performance.now(),l=t0,w=0;const f=t=>{n++;w=Math.max(w,t-l);l=t;t-t0>4000?r([Math.round(n*1000/(t-t0)),Math.round(w)]):requestAnimationFrame(f)};requestAnimationFrame(f)}));const calm=await fps()
  await A.evaluate(()=>{const c=__game.critters;c.mob.start(c.cats.list?.[0]??c.cats.pal)});await A.waitForTimeout(1500);assert.equal(await A.evaluate('__game.peds.mad'),true);console.log('ok  Ana frames a second, worst gap ms: calm',calm,' mob',await fps(),' (two games on one Mac)')
  assert.equal(await B.evaluate('__game.net.players.size'),1);assert.deepEqual(errs,[]);console.log('FALL ONLINE PASS, no page errors')
} catch(e) {console.log('FAIL',e.stack.split('\n').slice(0,6).join('\n'),errs.slice(0,3));process.exitCode=1} finally {await b.close()}
