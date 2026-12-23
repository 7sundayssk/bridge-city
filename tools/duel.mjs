// Two players in two tabs: they see each other, trade punches, challenge and fight. node tools/duel.mjs two|cpu|ride
import {chromium} from 'playwright-core';import http from 'http';import {readFileSync} from 'fs';import assert from 'node:assert/strict'
const html=readFileSync('out/index.html'),srv=http.createServer((q,s)=>{s.setHeader('content-type','text/html');s.end(html)});await new Promise(r=>srv.listen(0,'127.0.0.1',r))
const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--mute-audio']})
const errs=new Set(),cx=await b.newContext({viewport:{width:960,height:540}}),url=`http://127.0.0.1:${srv.address().port}/?auto&shot&q=${process.env.Q||'low'}&hour=15`
await cx.addInitScript(()=>{navigator.getGamepads=()=>[]}) // a controller plugged into this Mac must not steer the test
const open=async q=>{const p=await cx.newPage();p.on('pageerror',e=>errs.add(e.stack.slice(0,400)));p.on('console',m=>{if(m.type()==='error')errs.add(m.text().slice(0,400))});await p.goto(url+q);await p.waitForFunction('window.__game?.ready',null,{timeout:60000});return p}
const shot=(p,n)=>p.screenshot({path:`shots/${n}.jpg`,type:'jpeg',quality:82}),W=ms=>new Promise(r=>setTimeout(r,ms)),part=process.argv[2]
try{
if(part==='two'){
  const [x,y]=await Promise.all([open('&lobby=local'),open('&lobby=local')])
  await x.evaluate(`(()=>{const p=__game.player;p.heading=0;p.pos.set(p.pos.x,p.pos.y,p.pos.z);window.home={x:p.pos.x,z:p.pos.z}})()`)
  const at=await x.evaluate('home')
  await y.evaluate(at=>{const g=__game,p=g.player;p.setLook({...p.look,name:'Moose <b>x</b>',kid:false,height:1.8,topColor:'#2f6fa8',hat:'toque'});g.events.emit('look',{});p.pos.set(at.x+1.0,p.pos.y,at.z);p.heading=-Math.PI/2},at)
  await x.evaluate('__game.player.heading=Math.PI/2;__game.followCam.yaw=.6');await W(1500)
  const see=await x.evaluate(`[...__game.rivals.peers.values()].map(p=>({n:p.name,known:p.known,char:!!p.char,d:p.pos.distanceTo(__game.player.pos),prompt:__game.duel.prompt}))`);console.log('sees',JSON.stringify(see));assert.equal(see.length,1);assert.ok(see[0].char)
  await shot(x,'pvp1');const stars=await x.evaluate('__game.police.level')
  await x.keyboard.press('KeyX');await W(450);const hp=await y.evaluate('({hp:__game.player.health,stun:__game.player.stun})');console.log('after one punch',JSON.stringify(hp));assert.equal(hp.hp,94)
  assert.equal(await x.evaluate('__game.police.level'),stars,'punching a player is not a police matter')
  await y.evaluate(at=>{const p=__game.player;p.stun=0;p.vel.set(0,0,0);p.pos.set(at.x+1,p.pos.y,at.z)},at);await W(500)
  await x.keyboard.press('KeyK');await W(500);assert.ok(await y.evaluate('!!__game.duel.offer'));await shot(y,'pvp2');await y.keyboard.press('KeyK');await W(500);await shot(x,'pvp3')
  await W(1800);assert.ok(await x.evaluate('__game.duel.active')&&await y.evaluate('__game.duel.active'));await shot(x,'duel1')
  await x.waitForFunction(`__game.duel.view?.state==='fight'`,null,{timeout:9000});await x.keyboard.down('KeyD');await y.keyboard.down('KeyA');await W(900);await x.keyboard.up('KeyD');await y.keyboard.up('KeyA')
  for(let i=0;i<3;i++){await x.keyboard.press('KeyJ',{delay:50});await W(170)}await shot(x,'duel2');await y.keyboard.press('KeyK',{delay:60});await W(130);await shot(y,'duel3');await W(300)
  const v=p=>p.evaluate('(({f,state,clock,round})=>({hp:f.map(a=>a.hp),x:f.map(a=>+a.x.toFixed(1)),state,round,clock:Math.round(clock)}))(__game.duel.view)');console.log('host ',JSON.stringify(await v(x)),'\nguest',JSON.stringify(await v(y)))
  await W(400);assert.deepEqual((await v(x)).hp,(await v(y)).hp,'both screens agree');assert.ok((await v(x)).hp[1]<100&&(await v(x)).hp[0]<100,'both landed something')
  await x.evaluate('__game.duel.bout.f[1].hp=0;__game.duel.bout.f[0].wins=1');await W(900);await shot(y,'duel4');await y.waitForFunction(`!!__game.duel.over`,null,{timeout:9000});await W(200);await shot(x,'duel5')
  await Promise.all([x.click('.duel .again'),y.click('.duel .again')]);await W(700);assert.equal((await v(y)).round,1);assert.deepEqual((await v(y)).hp,[100,100]);console.log('rematch ok')
  await y.keyboard.press('Escape');await W(500);assert.ok(await x.evaluate('__game.duel.gone'));await x.click('.duel .leave');await W(500)
  const back=await x.evaluate('({active:__game.duel.active,d:Math.hypot(__game.player.pos.x-home.x,__game.player.pos.z-home.z),blocked:__game.input.blocked,hud:__game.hud.root.hidden,fov:__game.camera.fov})');console.log('back',JSON.stringify(back));assert.ok(!back.active&&!back.blocked&&!back.hud&&back.d<1.5&&back.fov>50);await shot(x,'pvp4')
}else if(part==='lobby'){
  // The online lobby owns the players here; the real server relay runs in this process between the two pages.
  const {pvp}=await import('../online/pvp.js'),pages={},room={players:new Map(),send:(q,m)=>void pages[q.id].evaluate(m=>__game.rivals.heard(m),m).catch(()=>{})}
  const [x,y]=await Promise.all([open(''),open('')]);let n=0
  for(const [id,pg] of [['ann',x],['bob',y]]){pages[id]=pg;room.players.set(id,{id});await pg.exposeFunction('relay',m=>{n++;pvp(room,room.players.get(id),m,Date.now())})}
  const at=await x.evaluate('({x:__game.player.pos.x,y:__game.player.pos.y,z:__game.player.pos.z})')
  for(const [me,other,pg,dx] of [['ann','bob',x,0],['bob','ann',y,1]]){
    room.players.get(me).s=[at.x+dx,at.y,at.z]
    await pg.evaluate(([me,other,at,dx])=>{const g=__game,p=g.player;p.pos.set(at.x+dx,at.y,at.z);p.heading=dx?-Math.PI/2:Math.PI/2
      const o={id:other,name:other==='bob'?'Bob':'Ann',pos:p.pos.clone(),heading:0,mode:'foot',away:false,char:{look:{...p.look,topColor:'#2f6fa8'}}};o.pos.x=at.x+1-dx
      window.lobby={on:true,id:me,players:new Map([[other,o]]),send:m=>relay(m)};g.rivals.borrow(lobby)},[me,other,at,dx])
  }
  if(process.env.TRACE)for(let i=0;i<6;i++){for(const p of[x,y])console.log(await p.evaluate('JSON.stringify([__game.player.pos.toArray().map(v=>+v.toFixed(2)),__game.player.vel.toArray().map(v=>+v.toFixed(2)),__game.player.speed,__game.player.state.mode,__game.realTime,__game.menuOpen,[...__game.traffic.bodies].map(v=>+v.pos.distanceTo(__game.player.pos).toFixed(1)).sort((a,b)=>a-b)[0]])'));await W(150)}
  await W(500);await x.keyboard.press('KeyX');await W(600);const st=p=>p.evaluate('({hp:__game.player.health,pos:__game.player.pos.toArray(),h:__game.player.heading,foot:__game.player.onFoot,mode:__game.player.state.mode,busy:__game.rivals.busy,peers:[...__game.rivals.peers.values()].map(p=>[p.id,p.known,p.pos.toArray(),p.mode])})');if((await st(y)).hp!==94)console.log('sent',n,JSON.stringify(await st(x)),JSON.stringify(await st(y)));assert.equal(await y.evaluate('__game.player.health'),94,'punch through the lobby')
  await y.evaluate(at=>{const p=__game.player;p.stun=0;p.vel.set(0,0,0);p.pos.set(at.x+1,at.y,at.z)},at);await W(400)
  await x.keyboard.press('KeyK');await y.waitForFunction('!!__game.duel.offer',null,{timeout:5000});await y.keyboard.press('KeyK')
  for(let i=0;i<20;i++){const q=await Promise.all([x,y].map(p=>p.evaluate('(d=>[d.active,d.view?.state,d.bout?.state,d.time??0,!!d.offer,!!d.pending,d.gone])(__game.duel)')));if(q[1][1]==='fight')break;if(i%4===3)console.log(n,JSON.stringify(q));await W(700)}
  await y.waitForFunction(`__game.duel.view?.state==='fight'`,null,{timeout:15000});const n0=n,t0=Date.now();await x.keyboard.down('KeyD');await y.keyboard.down('KeyA');await W(900);await x.keyboard.up('KeyD');await y.keyboard.up('KeyA')
  for(let i=0;i<3;i++){await x.keyboard.press('KeyJ',{delay:50});await W(170)}await W(700);const hp=p=>p.evaluate('__game.duel.view.f.map(a=>a.hp)');console.log('lobby bout',await hp(x),await hp(y),'messages/s both ways',Math.round((n-n0)/(Date.now()-t0)*1000))
  assert.deepEqual(await hp(x),await hp(y));assert.ok((await hp(y))[1]<100);await shot(y,'lobby')
  await x.evaluate('lobby.players.clear()');await W(300);assert.ok(await x.evaluate('__game.duel.gone'),'leaving the lobby ends the fight')
  await y.evaluate('lobby.on=false');await W(300);assert.equal(await y.evaluate('__game.rivals.peers.size'),0);console.log('lobby ok')
}else if(part==='cpu'){
  const x=await open('');await W(400);await shot(x,'home');await x.keyboard.press('KeyK');await W(300);await shot(x,'list');await x.click('.duel .cpu .row:nth-child(3) button');await W(1500);await x.waitForFunction(`__game.duel.view?.state==='fight'`,null,{timeout:9000})
  const moves=['KeyJ','KeyK','KeyI','KeyW','KeyJ','KeyK'];for(let i=0;i<12;i++){await x.keyboard.down('KeyD');await W(150);await x.keyboard.up('KeyD');await x.keyboard.press(moves[i%6],{delay:50});await W(140);if(i%3===2)await shot(x,'cpu'+(i/3|0))}
  // each move, frozen at its peak
  for(const [act,t] of [['uppercut',12],['sweep',10],['flykick',9],['slapshot',18],['block',9],['down',30],['win',30]]){await x.evaluate(([act,t])=>{const d=__game.duel,b=d.bout;d.ai.think=()=>0;b.step=()=>{};b.state='fight';b.f[0]={...b.f[0],x:-.7,y:act==='flykick'?.8:0,face:1,act,t};b.f[1]={...b.f[1],x:.7,y:0,face:-1,act:act==='win'?'down':'crouch',t:30}},[act,t]);await W(420);await x.screenshot({path:`shots/mv-${act}.png`,clip:{x:230,y:130,width:500,height:380}})}
  console.log('fps',await x.evaluate('Math.round(__game.fps)'),JSON.stringify(await x.evaluate('__game.post.info')))
}else if(part==='city'){
  // The Cars setting while playing, in winter.
  const x=await open('&season=winter');await x.evaluate('__game.player.health=1e9')
  const n=()=>x.evaluate('({moving:__game.traffic.cars.length,parked:__game.traffic.parked.length,fps:Math.round(__game.fps)})');console.log('default',JSON.stringify(await n()),await x.evaluate('__game.settings.cars'));await shot(x,'winter')
  for(const v of ['few','rush','more','normal']){await x.evaluate(v=>{const s=[...document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='rush'));s.value=v;s.dispatchEvent(new Event('change',{bubbles:true}));s.dispatchEvent(new Event('input',{bubbles:true}))},v);await W(3500);console.log(v,JSON.stringify(await n()))}
}else if(part==='touch'){
  const c2=await b.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true}),p=await c2.newPage();p.on('pageerror',e=>errs.add(e.message));await p.goto(url);await p.waitForFunction('window.__game?.ready',null,{timeout:60000});await W(800);await shot(p,'touch1')
  await p.locator('button:visible',{hasText:/^Fight$/}).first().tap();await W(400);await shot(p,'touch2');await p.locator('.duel .cpu .row button').first().tap();await W(4200);await shot(p,'touch3')
}else{
  const x=await open('&manual');await x.evaluate(()=>{const g=__game,R=g.post.render.bind(g.post);let T=performance.now();g.post.render=()=>{};window.go=n=>{while(n--)g.tick(T+=1000/60,1/60)};window.draw=()=>{g.post.render=R;go(1);g.post.render=()=>{}}})
  for(const k of (process.argv[3]||'dirtbike sportbike superbike cruiser quad sled super monster').split(' ')){
    const r=await x.evaluate(k=>{const g=__game,p=g.player,V=g.truck.constructor;if(p.vehicle){const o=p.vehicle;p.release(o);for(const l of[g.traffic.bodies,g.traffic.dynamic]){const i=l.indexOf(o);if(i>=0)l.splice(i,1)}o.mesh.removeFromParent()}
      p.respawn(...g.spawnPoint);const e=g.world.graph.edges.filter(e=>!e.bridge&&e.len>300).sort((a,b)=>b.len-a.len)[3],q=e.pts,h=Math.atan2(q[1][0]-q[0][0],-(q[1][1]-q[0][1]));
      const v=new V(g,g.traffic._mesh(k,'#2f7fd0',true),k,q[0][0]+(q[1][0]-q[0][0])*.1,q[0][1]+(q[1][1]-q[0][1])*.1,h);g.scene.add(v.mesh);g.traffic.bodies.push(v);p.pos.set(v.pos.x-Math.cos(h)*1.6,v.pos.y,v.pos.z-Math.sin(h)*1.6);g.settle(v.pos.x,v.pos.z);p.enter(v);go(120);
      const b=p.char.bones,w=n=>b[n].getWorldPosition(new g.THREE.Vector3()),L=(a,z)=>v.mesh.worldToLocal(a.clone());p.char.group.updateMatrixWorld(true);const ride=v.spec.ride,H=L(w('handR')),F=L(w('footR'));
      return{in:p.vehicle===v,mode:p.state.mode,hand:H.toArray().map(q=>+q.toFixed(2)),grip:ride&&[ride.grip[0],+(v.spec.seat.y+ride.grip[1]).toFixed(2),+(v.spec.seat.z+ride.grip[2]).toFixed(2)],foot:F.toArray().map(q=>+q.toFixed(2)),peg:ride?.peg}},k)
    console.log(k,JSON.stringify(r));await x.evaluate(k=>{const g=__game,v=g.player.vehicle,h=v.heading+2.2;g.free=[v.pos.x+Math.sin(h)*3.4*(k==='monster'?1.8:1),v.pos.y+1.5,v.pos.z-Math.cos(h)*3.4*(k==='monster'?1.8:1),v.pos.x,v.pos.y+.75,v.pos.z,42];draw();draw();g.free=null},k);await x.screenshot({path:`shots/ride-${k}.png`});if(k==='sportbike'||k==='monster'){await x.evaluate('go(30);draw()');await x.screenshot({path:`shots/chase-${k}.png`})}
  }
}
}catch(e){console.log('FAILED',e.message.slice(0,600));process.exitCode=1}
for(const e of errs)console.log('ERR',e);await b.close();srv.close();process.exit()
