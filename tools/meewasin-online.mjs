// Two real players: Ana goes into Meewasin X. Does Ben still see her, and is she still in the lobby when she comes out? Needs tools/dev-online.sh. node tools/meewasin-online.mjs
import {chromium} from 'playwright-core'
const U=process.env.URL??'http://127.0.0.1:8799',b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']}),errs=[]
const player=async name=>{const c=await b.newContext({viewport:{width:640,height:360}}),p=await c.newPage();p.on('pageerror',e=>errs.push(name+' '+e.stack));await p.addInitScript(()=>{navigator.getGamepads=()=>[]});await p.goto(U+'/?auto&q=low&hour=14&cars=few');await p.waitForFunction('window.__game?.ready',null,{timeout:60000});return p}
const W=ms=>new Promise(r=>setTimeout(r,ms)),until=(p,f)=>p.waitForFunction(f,null,{timeout:20000,polling:50}),other='[...__game.net.players.values()][0]';let bad=0;const ok=(n,v)=>{console.log(v?'pass':'FAIL',n);if(!v)bad++}
const kill=setTimeout(()=>{console.log('GAVE UP');process.exit(3)},85000)
const [A,B]=await Promise.all([player('Ana'),player('Ben')]);for(const [p,n] of [[A,'Ana'],[B,'Ben']]) await p.evaluate(n=>__game.net.join({crew:'MXTEST'},n).then(()=>1),n)
await until(A,'__game.net.players.size===1');await until(B,'__game.net.players.size===1')
await A.evaluate('__game.player.respawn(726.5,-469)');await B.evaluate('__game.player.respawn(730,-462)');await until(A,'/Meewasin/.test(__game.missions.prompt||"")');await A.keyboard.press('KeyG');await until(A,'__game.meewasin.back?.hidden')
await A.keyboard.press('Enter');await W(9000)
const s=await B.evaluate(`(r=>r&&({n:__game.net.players.size,d:Math.hypot(r.pos.x-726.5,r.pos.z+469),seen:r.char.group.visible}))(${other})`);console.log(JSON.stringify(s));ok('Ben sees Ana at the door while she plays',s&&s.n===1&&s.d<3&&s.seen)
await B.evaluate('__game.player.respawn(735,-460)');await A.evaluate('__game.meewasin.leave()');await until(A,'!__game.meewasin.inside&&!__game.meewasin.moving');await W(600)
ok('Ana is still in the lobby',await A.evaluate('__game.net.on&&__game.net.players.size===1'));ok('Ana sees where Ben went',await A.evaluate(`(r=>Math.hypot(r.pos.x-735,r.pos.z+460)<3)(${other})`))
const z=await B.evaluate(`${other}.pos.z`);await A.keyboard.down('KeyW');await W(1500);await A.keyboard.up('KeyW');await W(500);ok('Ben sees Ana walk away',await B.evaluate(`${other}.pos.z`)>z+2)
ok('no page errors',!errs.length);for(const e of errs)console.log(e.slice(0,300));await b.close();clearTimeout(kill);process.exit(bad?1:0)
