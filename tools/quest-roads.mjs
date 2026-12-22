// Average speed each timed quest needs along the game's real roads. Over about 45 km/h would be unfair downtown.
import {chromium} from 'playwright-core';import {QUESTS,PLACES} from '../shared/online.js'
const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal','--mute-audio']});const p=await b.newPage({viewport:{width:320,height:180}});await p.goto((process.env.URL??'http://127.0.0.1:8799')+'/?auto&manual&q=low');await p.waitForFunction('window.__game?.ready',null,{timeout:60000})
const road=(a,c)=>p.evaluate(([a,c])=>{const g=__game;g.player.pos.set(a[1],0,a[2]);g.hud.setWaypoint(c[1],c[2]);return g.hud.route.length?g.hud.metres:NaN},[PLACES[a],PLACES[c]])
let bad=0;for(const q of QUESTS){let at=null;for(const s of q.steps){const stops=s.type==='gates'?s.via:s.type==='collect'?null:s.type==='drive'?[s.at]:null;if(stops&&s.time){let m=0,f=at;for(const k of stops){m+=await road(f,k);f=k}const v=m/s.time*3.6;if(!(v<45))bad++;console.log(q.name,'→',stops.at(-1),Math.round(m)+' m in',s.time+' s =',v.toFixed(0)+' km/h')}
 if(s.type==='collect'){let worst=0;for(const k of s.from)worst=Math.max(worst,await road(at,k));console.log(q.name,'furthest pickup',Math.round(worst)+' m, limit',s.time+' s')}at=[s.at??s.via?.at(-1)??at].flat().at(-1)}}
await b.close();process.exit(bad?1:0)
