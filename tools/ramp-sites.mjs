// Finds straight clear corridors for a car ramp: 60 m run-up, 14 m ramp, 95 m landing. Prints best sites near each centre.
import {chromium} from 'playwright-core';import http from 'http';import {readFileSync} from 'fs';
const html=readFileSync(process.env.PAGE||'out/base.html');const srv=http.createServer((a,s)=>{s.setHeader('content-type','text/html');s.end(html)});await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--mute-audio']});
const p=await b.newPage({viewport:{width:640,height:360}});p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto(`http://127.0.0.1:${srv.address().port}/?auto&manual&shot&q=low`);await p.waitForFunction('window.__game&&__game.ready',null,{timeout:50000});
const out=await p.evaluate(()=>{const g=__game,w=g.world,S=g.spawnPoint,res=[];
 const street=(x,z,pad)=>w.rgrid.box(x-24,x+24,z-24,z+24).some(i=>{const s=w.rseg[i];return s.kind==='road'&&s.ref.id!==undefined&&w.segDist(s,x,z)<s.half+pad});
 const cs=[['shop',S[0],S[1],700],['river',300,620,700],['school',6830,-2014,900],['house-east',6500,-2600,900],['uni',1400,-500,800],['park',774,-474,500]];
 for(const [name,cx,cz,R] of cs){const c=[];
  for(let x=cx-R;x<cx+R;x+=12)for(let z=cz-R;z<cz+R;z+=12){if(street(x,z,3)||w.isWater(x,z)||w.surfaceAt(x,z)==='water')continue;
   for(let k=0;k<16;k++){const h=k*Math.PI/8,s=Math.sin(h),q=-Math.cos(h);let ok=true,cross=0,rough=0,was=false;const y0=w.terrain(x,z);
    for(let a=-60;a<=110&&ok;a+=5){const px=x+s*a,pz=z+q*a,y=w.terrain(px,pz);if(y<.3||Math.abs(y-y0)>5){ok=false;break}
     const lat=a<0?3:4.5;for(const o of[-lat,0,lat])if(w.collide({x:px-q*o,y,z:pz+s*o},1.6,y)){ok=false;break}
     if(a>=0&&a<=14&&[-4,0,4].some(o=>street(px-q*o,pz+s*o,1.5)))ok=false;
     const st=street(px,pz,0);if(st&&!was&&a>14&&a<60)cross++;was=st;if(a>14)rough=Math.max(rough,y-y0)}
    if(ok&&!w.deckAt(x,z,20))c.push({x:Math.round(x),z:Math.round(z),h:+h.toFixed(3),cross,rough:+rough.toFixed(1),d:Math.round(Math.hypot(x-cx,z-cz)),at:w.placeName(x,z),surf:w.surfaceAt(x,z)})}}
  // settle around the best and drop the ones trees or poles block
  c.sort((a,b)=>a.d-a.cross*140-(b.d-b.cross*140));const keep=[];let tried=0;
  for(const o of c){if(keep.length>=6||tried>40)break;if(keep.some(k=>Math.hypot(k.x-o.x,k.z-o.z)<60))continue;tried++;const s=Math.sin(o.h),q=-Math.cos(o.h);g.settle(o.x,o.z);g.settle(o.x+s*60,o.z+q*60);let hit=0;
   for(let a=-60;a<=110;a+=2.5)for(const f of[-3,0,3]){const px=o.x+s*a-q*f,pz=o.z+q*a+s*f,y=w.terrain(px,pz);if(w.collide({x:px,y,z:pz},1.5,y))hit++}
   if(!hit)keep.push(o)}
  res.push([name,c.length,tried,keep])}
 return {S,res}});
console.log('spawn',out.S);for(const r of out.res){console.log(r[0],'corridors',r[1],'checked',r[2]);r[3].forEach(o=>console.log('  ',JSON.stringify(o)))}
await b.close();srv.close();
