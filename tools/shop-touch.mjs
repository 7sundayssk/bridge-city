// The Shop on a phone, upright and sideways: tap Shop, scroll, buy, tap Done. node tools/shop-touch.mjs
import {chromium} from 'playwright-core';import http from 'http';import {readFileSync} from 'fs';import assert from 'assert/strict'
const html=readFileSync('out/index.html'),srv=http.createServer((q,s)=>{s.setHeader('content-type','text/html');s.end(html)});await new Promise(r=>srv.listen(0,'127.0.0.1',r))
const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--mute-audio']})
try {for(const [n,w,h] of [['tall',390,844],['wide',844,390]]) {
  const c=await b.newContext({viewport:{width:w,height:h},hasTouch:true,isMobile:true}),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.stack));await p.goto(`http://127.0.0.1:${srv.address().port}/?auto&manual&shot&hour=15&q=low`);await p.waitForFunction('window.__game?.ready',null,{timeout:60000})
  const T=n=>p.evaluate(n=>{window.T??=performance.now();for(let i=0;i<n;i++){T+=33;__game.tick(T,1/30)}},n)
  await T(5);await p.evaluate(()=>__game.events.emit('cash',{amount:4010}));await T(4);await p.screenshot({path:`shots/shop-${n}-0.jpg`,type:'jpeg'});await p.locator('[data-control=shop]').tap();await T(2);await p.locator('[data-buy="ride muscle"]').tap()
  await p.screenshot({path:`shots/shop-${n}-1.jpg`,type:'jpeg'});await p.locator('[data-buy="donuts"]').scrollIntoViewIfNeeded();await p.screenshot({path:`shots/shop-${n}-2.jpg`,type:'jpeg'})
  const box=await p.evaluate(()=>{const r=q=>document.querySelector(q).getBoundingClientRect(),d=r('.bc.shop .done'),g=r('.bc.shop .goods');return{inside:d.bottom<=innerHeight&&r('.bc.shop .panel').right<=innerWidth,over:d.top<g.bottom,wide:document.querySelector('.goods').scrollWidth>document.querySelector('.goods').clientWidth}})
  assert.deepEqual(box,{inside:true,over:false,wide:false});await p.locator('.bc.shop .done').tap();await T(3);assert.deepEqual(await p.evaluate(()=>[__game.hud.mode,__game.truck.kind,__game.missions.cash]),['play','muscle',3110]);assert.deepEqual(errs,[]);console.log('ok ',n,w+'x'+h,'tap Shop, buy, scroll, Done');await c.close()}
} finally {await b.close();srv.close()}
