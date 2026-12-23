// Two real players: Ana rides the moose, then the saucer. What does Ben see? Needs tools/dev-online.sh. node tools/mount-online.mjs
import {chromium} from 'playwright-core'
const U=process.env.URL??'http://127.0.0.1:8799',b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']}),errs=[]
const player=async name=>{const c=await b.newContext({viewport:{width:960,height:540}}),p=await c.newPage();p.on('pageerror',e=>errs.push(name+' '+e.stack));await p.addInitScript(()=>{navigator.getGamepads=()=>[]});await p.goto(U+'/?auto&shot&q=low&hour=14&cars=few');await p.waitForFunction('window.__game?.ready',null,{timeout:60000});return p}
const until=(p,f,a)=>p.waitForFunction(f,a,{timeout:15000,polling:50}),W=ms=>new Promise(r=>setTimeout(r,ms)),other='[...__game.net.players.values()][0]'
const seen=async()=>{const a=await A.evaluate('(g=>({x:g.player.pos.x,y:g.player.pos.y,z:g.player.pos.z,mount:g.player.mount?.who??null,ground:g.world.heightAt(g.player.pos.x,g.player.pos.z)}))(__game)'),b=await B.evaluate(`(r=>({x:r.pos.x,y:r.pos.y,z:r.pos.z,mode:r.mode,visible:r.char.group.visible,gy:r.char.group.position.y,gx:r.char.group.position.x,gz:r.char.group.position.z,car:r.car?[r.car.kind,Math.round(r.car.pos.x),Math.round(r.car.pos.z)]:null,driving:r.driving,ground:__game.world.heightAt(r.pos.x,r.pos.z),moose:!!__game.quests.moose.m,saucerOn:__game.quests.saucer.f.on}))(${other})`);return {A:a,BseesA:b,gap:Math.round(Math.hypot(a.x-b.x,a.z-b.z)*10)/10,aboveGround:Math.round((b.y-b.ground)*10)/10}}
let A,B
const shootB=async tag=>{await B.evaluate(`(r=>{const g=__game,q=g.player.pos;g.followCam.yaw=Math.atan2(r.pos.x-q.x,q.z-r.pos.z);g.followCam.orbit=.5})(${other})`);await W(700);await B.screenshot({path:`shots/mount-online-B-${tag}.jpg`,type:'jpeg',quality:80});await A.screenshot({path:`shots/mount-online-A-${tag}.jpg`,type:'jpeg',quality:80})}
try {
  A=await player('Ana');B=await player('Ben')
  for(const [p,n] of [[A,'Ana'],[B,'Ben']]) await p.evaluate(n=>__game.net.join({crew:'MNTTST'},n).then(()=>1),n)
  await until(A,'__game.net.players.size===1');await until(B,'__game.net.players.size===1')
  // Ana drives her own pickup first: Ben must still see her in it
  await A.evaluate("(g=>{const t=g.truck;g.player.respawn(t.pos.x+2.5,t.pos.z)})(__game)");await W(800)
  const at0=await A.evaluate('(p=>[p.x,p.z])(__game.player.pos)');await B.evaluate(([x,z])=>__game.player.respawn(x+8,z+8),at0);await W(1200)
  await A.keyboard.press('KeyE');await until(A,'__game.player.vehicle===__game.truck&&!__game.player.transition');await A.keyboard.down('KeyW');await W(1500);await A.keyboard.up('KeyW');await W(1200)
  const dr=await B.evaluate(`(r=>({mode:r.mode,driving:r.driving,inCar:Math.hypot(r.char.group.position.x-r.car.pos.x,r.char.group.position.z-r.car.pos.z)<2}))(${other})`),tp=await A.evaluate('(t=>[t.pos.x,t.pos.z])(__game.truck)'),bc=await B.evaluate(`(c=>[c.pos.x,c.pos.z])(${other}.car)`)
  console.log('PICKUP',JSON.stringify(dr),'B sees the truck within',Math.round(Math.hypot(tp[0]-bc[0],tp[1]-bc[1])*10)/10,'m')
  await A.keyboard.press('KeyE');await until(A,'!__game.player.vehicle&&!__game.player.transition');await W(500)
  // Ana: moose quest round 3 (ride), climbs on
  await A.evaluate("(g=>{g.quests.go('moose',3)})(__game)");await W(1500)
  await A.evaluate("(g=>{const m=g.quests.moose.m.pos;g.player.respawn(m.x+1,m.z);})(__game)");await W(800)
  const at=await A.evaluate('(p=>[p.x,p.z])(__game.player.pos)')
  await B.evaluate(([x,z])=>{const p=__game.player;p.respawn(x+8,z+8)},at);await W(1500)
  await A.evaluate("__game.quests.moose.board()");await W(500)
  console.log('A mount after board:',await A.evaluate('__game.player.mount?.who'))
  await A.keyboard.down('KeyW');await W(2500);await A.keyboard.up('KeyW');await W(1200)
  console.log('MOOSE',JSON.stringify(await seen()));await shootB('moose')
  // Ana gets off (E), then the saucer
  await A.keyboard.press('KeyE');await W(800);console.log('A mount after E:',await A.evaluate('__game.player.mount?.who??null'))
  await A.evaluate("(g=>{g.quests.go('saucer',2)})(__game)");await W(1500)
  const at2=await A.evaluate('(p=>[p.x,p.z])(__game.player.pos)')
  await B.evaluate(([x,z])=>{const p=__game.player;p.respawn(x+10,z+10)},at2);await W(1500)
  await A.evaluate("__game.quests.saucer.board()");await W(500)
  console.log('A mount after board:',await A.evaluate('__game.player.mount?.who'))
  await A.keyboard.down('Space');await A.keyboard.down('KeyW');await W(3000);await A.keyboard.up('KeyW');await A.keyboard.up('Space');await W(1200)
  await B.evaluate(`(r=>__game.player.respawn(r.pos.x+30,r.pos.z+30))(${other})`);await W(1500);console.log('SAUCER',JSON.stringify(await seen()));await shootB('saucer')
  // A keeps working: still flying and its own state still reaches B
  const a1=await A.evaluate('(p=>[p.x,p.z])(__game.player.pos)');await A.keyboard.down('KeyD');await W(1500);await A.keyboard.up('KeyD');await W(1200)
  const a2=await A.evaluate('(p=>[p.x,p.z])(__game.player.pos)');const s=await seen()
  console.log('A moved',Math.round(Math.hypot(a2[0]-a1[0],a2[1]-a1[1])*10)/10,'m; B tracks A within',s.gap,'m; A still mounted:',s.A.mount)
  console.log(errs.length?'MOUNT ONLINE: PAGE ERRORS\n'+errs.join('\n'):'MOUNT ONLINE DONE, no page errors')
} catch(e) {console.log('FAIL',e.message);console.log(errs.join('\n'));process.exitCode=1}
await b.close()
