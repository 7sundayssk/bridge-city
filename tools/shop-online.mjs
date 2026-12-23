// Two real players and the Shop, against tools/dev-online.sh: a bought ride and its paint show up on the other screen. node tools/shop-online.mjs
import {chromium} from 'playwright-core';import assert from 'assert/strict'
const U=process.env.URL??'http://127.0.0.1:8799',b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']}),errs=[]
const player=async(name,save)=>{const c=await b.newContext({viewport:{width:960,height:540}});await c.addInitScript(([n,s])=>{if(localStorage.length)return;localStorage.setItem('bridge.city.look.2',JSON.stringify({name:n}));for(const k in s)localStorage.setItem(k,s[k])},[name,save]);const p=await c.newPage();p.on('pageerror',e=>errs.push(name+' '+e.stack));await p.addInitScript(()=>{navigator.getGamepads=()=>[]});await p.goto(U+'/?auto&shot&q=low&hour=14');await p.waitForFunction('window.__game?.ready',null,{timeout:60000});return p}
const until=(p,f,a)=>p.waitForFunction(f,a,{timeout:15000,polling:100}),seen=p=>p.evaluate(()=>{const c=[...__game.net.players.values()][0]?.car;return c&&[c.kind,'#'+(c.color?.getHexString?.()??String(c.color).replace('#',''))]})
try {
  const A=await player('Ana',{'bridge.city.progress.1':'{"done":[],"cash":9000}','bridge.city.shop.1':'{"owned":["bus"],"ride":"bus"}'}),B=await player('Ben',{})
  assert.equal(await A.evaluate('__game.truck.kind'),'bus');const crew='SHPTST'
  for(const [p,n] of [[A,'Ana'],[B,'Ben']]) await p.evaluate(([c,n])=>__game.net.join({crew:c},n).then(()=>1),[crew,n])
  await until(B,'__game.net.players.size===1');await until(B,()=>[...__game.net.players.values()][0].car?.kind==='pickup');assert.equal(await A.evaluate('__game.truck.kind'),'pickup');console.log('ok  joining: Ana leaves the bus behind and gets her crew-colour pickup',await seen(B))
  assert.deepEqual(await A.evaluate(()=>JSON.parse(localStorage.getItem('bridge.city.shop.1')).ride),'bus');console.log('ok  her bus is still hers')
  // The crew lines up 20 m down the street. Step over to the till first.
  await A.evaluate(()=>{const g=__game,G=g.vis.shop,a=G.rotation.y;g.player.respawn(G.position.x-8.6*Math.sin(a),G.position.z-8.6*Math.cos(a))});await until(A,()=>document.querySelector('.prompt').textContent.includes('B  /  Shop'));await A.keyboard.press('KeyB');await A.click('[data-buy="ride sport"]');await A.click('[data-buy="paint #e0a52a"]');await A.click('.bc.shop .done')
  await until(B,()=>{const c=[...__game.net.players.values()][0].car;return c?.kind==='sport'});await new Promise(r=>setTimeout(r,800));const s=await seen(B);assert.equal(await A.evaluate('__game.missions.cash'),6440);console.log('ok  Ana buys a sports car and paints it. Ben sees',s)
  // Ben walks up to the counter too: each sees the other inside the store.
  await B.evaluate(()=>{const g=__game,G=g.vis.shop,a=G.rotation.y,c=Math.cos(a),s=Math.sin(a);g.player.respawn(G.position.x-1.6*c-6*s,G.position.z+1.6*s-6*c);g.player.heading=g.vis.shop.userData.door[2]+Math.PI+.35;g.followCam.started=false});
  const both=()=>{const g=__game,o=[...g.net.players.values()][0];return g.world.room.inside(g.player.pos.x,g.player.pos.z)&&g.world.room.inside(o.pos.x,o.pos.z)};await until(A,both);await until(B,both);await new Promise(r=>setTimeout(r,1200));console.log('ok  both are inside the store and see each other there')
  await B.screenshot({path:'shots/shop-online.jpg',type:'jpeg'});assert.deepEqual(errs,[]);console.log('ONLINE PASS, no page errors')
} catch(e) {console.log('FAIL',e.message,errs.slice(0,3));process.exitCode=1} finally {await b.close()}
