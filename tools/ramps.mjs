// node --import ./tools/nopad.mjs tools/ramps.mjs : jump every ramp at several speeds, then walls, walking, pictures.
import {chromium} from 'playwright-core';import http from 'http';import {readFileSync} from 'fs';
const html=readFileSync(process.env.PAGE||'out/ramps.html');const srv=http.createServer((a,s)=>{s.setHeader('content-type','text/html');s.end(html)});await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--mute-audio']});
const p=await b.newPage({viewport:{width:960,height:540}});const er=new Set();p.on('console',m=>m.type()==='error'&&er.add(m.text().slice(0,300)));p.on('pageerror',e=>er.add('PAGEERR '+e.stack.slice(0,400)));
await p.goto(`http://127.0.0.1:${srv.address().port}/?auto&manual&shot&q=medium&hour=14&season=${process.env.SEASON||'summer'}`);await p.waitForFunction('window.__game&&__game.ready',null,{timeout:50000});
await p.evaluate(()=>{const g=__game,w=g.world;window.T=0;g.events.on('land',e=>{if(e.vehicle===g.player.vehicle)window.hitv=Math.max(window.hitv||0,e.impact)});
 window.put=(r,a,o,kmh,back)=>{const q=g.player,t=g.truck;if(q.health<=0||q.vehicle)q.respawn(r.x-r.s*a,r.z+r.c*a);t.health=100;t.engineOn=true;const h=r.h+(back||0);t.pos.set(r.x+r.s*a+r.c*o,0,r.z-r.c*a+r.s*o);t.pos.y=w.heightAt(t.pos.x,t.pos.z);t.heading=t._angle=h;t.vel.set(Math.sin(h)*kmh/3.6,0,-Math.cos(h)*kmh/3.6);t.yawRate=0;t._ground();t.pos.y=t._floor;t.grounded=true;t.sinking=false;t._prev.copy(t.pos);g.settle(t.pos.x,t.pos.z);
  q.transition=null;q.pos.copy(t.pos);q.onFoot=false;q.vehicle=t;t.driver=q;t.occupied=true;q.health=100;window.hitv=0;g.followCam.started=false;return t};
 // physics only: cars and people in the city stay out of it
 window.go=(t,sec,thr,each)=>{for(let i=0;i<sec*60;i++){g.player.controls.throttle=thr;t.step(1/60,{throttle:thr,steer:0,handbrake:false});if(each&&each(t,i)===false)break;if(g.player.health<=0)break}}});
const rows=await p.evaluate(()=>{const g=__game,out=[];g.world.ramps.forEach((r,i)=>{for(const kmh of[40,70,100,130,170]){const t=put(r,-14,0,kmh);let air=0,top=0,far=0,x0=0;go(t,7,.35,v=>{if((v.pos.x-r.x)*r.s-(v.pos.z-r.z)*r.c<r.L-3){hitv=0;return}if(!v.grounded&&v.pos.y-v._floor>.15){air+=1/60;top=Math.max(top,v.pos.y-v._floor)}if(air>.2&&v.grounded&&!far){far=(v.pos.x-r.x)*r.s-(v.pos.z-r.z)*r.c-r.L;return false}});out.push([i,r.H>3?'big':'small',kmh,'air '+air.toFixed(1)+'s','top '+top.toFixed(1)+'m','far '+far.toFixed(0)+'m','impact '+hitv.toFixed(1),'hp '+Math.round(g.player.health),'car '+Math.round(t.health)].join(' '))}});return out});
rows.forEach(r=>console.log(r));
console.log('walls',await p.evaluate(()=>{const g=__game,r=g.world.ramps[1],o=[];let t=put(r,r.L+15,0,50,Math.PI);let m=0;go(t,3,.3,v=>{m=Math.max(m,v.pos.y-g.world.terrain(v.pos.x,v.pos.z))});o.push('into back edge: rose '+m.toFixed(2)+' m, stopped at '+((t.pos.x-r.x)*r.s-(t.pos.z-r.z)*r.c).toFixed(1)+' of '+r.L);
 t=put(r,11,14,40,-Math.PI/2);m=0;go(t,3,.3,v=>{m=Math.max(m,v.pos.y-g.world.terrain(v.pos.x,v.pos.z))});o.push('into side: rose '+m.toFixed(2)+' m, stopped at '+((t.pos.x-r.x)*r.c+(t.pos.z-r.z)*r.s).toFixed(1));
 t=put(r,-10,0,18);m=0;let h=100;go(t,8,.12,v=>{m=Math.max(m,v.pos.y-g.world.terrain(v.pos.x,v.pos.z))});o.push('slow over the lip: rose '+m.toFixed(1)+' hp '+Math.round(g.player.health));return o}));
// full game: die on a big jump through the real loop, then come back
const shot=n=>p.screenshot({path:`shots/${n}.jpg`,type:'jpeg',quality:85});
const run=(n,thr)=>p.evaluate(([n,thr])=>{const g=__game;g.input.update=()=>{g.input.moveY=thr;g.input.moveX=0;g.input.handbrake=false};for(let i=0;i<n;i++)g.tick(T+=33,.033)},[n,thr]);
await run(200,0); // let the deaths from the speed runs play out
await p.evaluate(()=>{const r=__game.world.ramps[1];put(r,-34,0,30)});await run(12,.3);await shot('r1');
await p.evaluate(()=>{const r=__game.world.ramps[1];put(r,-10,0,150)});await run(14,1);await shot('r2');await run(18,1);await shot('r3');
for(let i=0;i<60&&await p.evaluate('__game.player.health>0');i++)await run(3,1);await run(8,0);await shot('r4');
console.log('death',await p.evaluate(()=>({hp:__game.player.health,hit:hitv,title:document.querySelector('.cinema b')?.textContent,tag:document.querySelector('.cinema .tag')?.textContent,hidden:document.querySelector('.cinema')?.hidden,truck:__game.truck.health})));
await run(400,0);console.log('after',await p.evaluate(()=>({hp:__game.player.health,foot:__game.player.onFoot,x:Math.round(__game.player.pos.x),z:Math.round(__game.player.pos.z)})));
for(const[i,n]of[[0,'r5'],[8,'r6']]){await p.evaluate(i=>{const g=__game,r=g.world.ramps[i],w=g.world;g.player.pos.set(r.x-r.s*20,w.heightAt(r.x-r.s*20,r.z+r.c*20),r.z+r.c*20);g.settle(r.x,r.z);const x=r.x+r.s*2+r.c*17,z=r.z-r.c*2+r.s*17;g.free=[x,w.terrain(x,z)+5,z,r.x+r.s*9,w.terrain(r.x,r.z)+1,r.z-r.c*9,60]},i);await run(3,0);await shot(n);await p.evaluate('__game.free=null')}
console.log('errors',[...er]);await b.close();srv.close();
