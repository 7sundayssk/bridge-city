// Two real players through the real lobby server: a street punch, a bike the other one can see, then a challenge and a fight. Needs tools/dev-online.sh. node tools/fight-online.mjs
import {chromium} from 'playwright-core';import assert from 'assert/strict'
const U=process.env.URL??'http://127.0.0.1:8799',b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']}),errs=[]
const player=async name=>{const c=await b.newContext({viewport:{width:960,height:540}}),p=await c.newPage();p.on('pageerror',e=>errs.push(name+' '+e.stack));await p.addInitScript(()=>{navigator.getGamepads=()=>[]});await p.goto(U+'/?auto&shot&q=low&hour=14&cars=few');await p.waitForFunction('window.__game?.ready',null,{timeout:60000});return p}
const until=(p,f,a)=>p.waitForFunction(f,a,{timeout:15000,polling:50}),W=ms=>new Promise(r=>setTimeout(r,ms)),other='[...__game.net.players.values()][0]'
try {
  const A=await player('Ana'),B=await player('Ben')
  for(const [p,n] of [[A,'Ana'],[B,'Ben']]) await p.evaluate(n=>__game.net.join({crew:'FGHTST'},n).then(()=>1),n)
  await until(A,'__game.net.players.size===1');await until(B,'__game.net.players.size===1')
  const look=await B.evaluate(`(l=>[l.kid,l.hairStyle,l.height])(${other}.char.look)`);assert.deepEqual(look.slice(0,2),[true,'cowlick']);assert.ok(look[2]<1.5);console.log('ok  Ben sees Ana as Beckett: kid, cowlick,',look[2],'m')
  const at=await A.evaluate('(p=>[p.x,p.z])(__game.player.pos)')
  await B.evaluate(([x,z])=>{const p=__game.player;p.respawn(x+1,z);p.heading=-Math.PI/2},at);await A.evaluate('__game.player.heading=Math.PI/2')
  await until(A,`(q=>q&&Math.hypot(q.pos.x-__game.player.pos.x,q.pos.z-__game.player.pos.z)<1.4)(${other})`);await W(400)
  await A.keyboard.press('KeyX');await until(B,'__game.player.health<100');console.log('ok  Ana punches, Ben is at',await B.evaluate('__game.player.health'))
  await W(1500);await B.evaluate(([x,z])=>{const p=__game.player;p.stun=0;p.respawn(x+1.4,z)},at);await W(600)
  await A.keyboard.press('KeyK');await until(B,'!!__game.duel.offer');console.log('ok  K sends the challenge:',await B.evaluate('__game.duel.prompt'))
  await B.keyboard.press('KeyK');await until(A,"__game.duel.view?.state==='fight'");await until(B,"__game.duel.view?.state==='fight'")
  assert.equal(await A.evaluate('document.querySelector(".bc.net").hidden'),true);assert.deepEqual([await A.evaluate('__game.duel.names.join()'),await B.evaluate('__game.duel.names.join()')],['Ana,Ben','Ana,Ben']);assert.ok(await B.evaluate(`${other}.char.look.socks&&${other}.char.look.topBadge==='7'`));console.log('ok  both are in the ring, lobby panel is out of the way')
  await A.keyboard.down('KeyD');await B.keyboard.down('KeyA');await W(900);await A.keyboard.up('KeyD');await B.keyboard.up('KeyA');for(let i=0;i<4;i++){await A.keyboard.press('KeyJ',{delay:50});await W(180)}
  const hp=p=>p.evaluate('__game.duel.view.f.map(a=>a.hp)');let ha,hb,n=0;do{await W(400);[ha,hb]=await Promise.all([hp(A),hp(B)])}while((String(ha)!==String(hb)||Math.min(...ha)===100)&&++n<20);assert.deepEqual(ha,hb);assert.ok(Math.min(...ha)<100);console.log('ok  both screens agree on the score',ha)
  await A.screenshot({path:'shots/fight-online.jpg',type:'jpeg'})
  assert.ok(await A.evaluate('__game.net.on'));await A.evaluate('__game.duel.leave()');await until(B,'__game.duel.gone||!__game.duel.active');await B.evaluate('__game.duel.active&&__game.duel.leave()');await until(B,'!__game.duel.active')
  assert.equal(await B.evaluate('__game.net.players.size'),1);console.log('ok  leaving the fight puts both back in the same lobby')
  // A bike: the rider must be on it, not standing or gone.
  await A.evaluate(()=>{const g=__game,r=g.rocket;g.player.respawn(r.pos.x+1,r.pos.z);g.player.enter(r)})
  await until(A,'__game.player.vehicle?.spec?.ride');await until(B,`${other}.mode==='ride'`);await W(600)
  const ride=await B.evaluate(`(q=>({kind:q.car.kind,gap:Math.hypot(q.char.group.position.x-q.car.pos.x,q.char.group.position.z-q.car.pos.z),pose:q.anim.mode,free:__game.net.rideable()}))(${other})`);assert.ok(ride.gap<1);assert.equal(ride.free,null);console.log('ok  Ben sees Ana on her',ride.kind,'pose',ride.pose)
  assert.deepEqual(errs,[]);console.log('FIGHT ONLINE PASS, no page errors')
} catch(e) {console.log('FAIL',e.stack.split('\n').slice(0,6).join('\n'),errs.slice(0,3));process.exitCode=1} finally {await b.close()}
