// Rules of the arena fight, and the checks on messages from other players. No browser needed.
import assert from 'node:assert/strict'
import {B,Bout,Sparring,readSnapshot} from '../src/game/bout.js'
import {mulberry} from '../src/core/data.js'
const ready=()=>{const b=new Bout();while(b.state==='intro')b.step([0,0]);b.events=[];return b}
const run=(b,n,i=[0,0])=>{while(n--)b.step(i)}
{const b=ready();run(b,60,[B.right,B.left]);assert.ok(b.f[1].x-b.f[0].x>.6,'fighters do not pass through each other');assert.ok(b.f[1].x-b.f[0].x<.75)
 for(const [name,keys,min] of [['punch',B.punch,4],['kick',B.kick,7],['uppercut',B.down|B.punch,13],['sweep',B.down|B.kick,6]]){const q=ready();q.f[0].x=-.5;q.f[1].x=.4;run(q,1,[keys&B.down,0]);run(q,1,[keys,0]);run(q,25,[0,0]);assert.ok(100-q.f[1].hp>=min,name+' lands');assert.equal(q.f[0].hp,100)}}
{const b=ready();b.f[0].x=-.5;b.f[1].x=.4;run(b,3,[0,B.block]);run(b,1,[B.kick,B.block]);run(b,20,[0,B.block]);assert.equal(b.f[1].hp,99,'a block only chips')}
{const b=ready();b.f[0].x=-.5;b.f[1].x=.4;run(b,200,[B.punch,0]);assert.equal(b.f[1].hp,95,'holding the button is one punch')}
{const b=ready();run(b,1,[B.special,0]);run(b,60);assert.equal(b.f[1].hp,90,'the slapshot travels');assert.equal(b.f[0].energy,8);run(b,1,[B.special,0]);run(b,60);assert.equal(b.f[1].hp,90,'no energy, no second shot')}
{const b=ready();b.f[0].x=-.5;b.f[1].x=.4;run(b,8,[0,B.down]);run(b,1,[B.punch,B.down]);run(b,12,[0,B.down]);assert.ok(b.f[1].hp===95||b.f[1].hp===100)
 const j=ready();j.f[0].x=-.5;j.f[1].x=.9;run(j,16,[0,B.up]);assert.ok(j.f[1].y>.8);run(j,1,[B.down|B.kick,0]);run(j,9);assert.equal(j.f[1].hp,100,'jumping clears a sweep')}
{const b=ready();run(b,60*60+5);assert.equal(b.state,'ko','the clock ends a round');assert.equal(b.f[0].wins+b.f[1].wins,0);run(b,60*400);assert.equal(b.state,'over','draws cannot go on forever')}
let wins=[0,0],lengths=[]
for(let s=0;s<60;s++){const r=mulberry(s+1),b=new Bout(),a=[new Sparring(.92,r),new Sparring(.3,r)];let n=0
 while(b.state!=='over'&&n++<60*60*7){b.step([a[0].think(b,0),a[1].think(b,1)]);for(const f of b.f){for(const k of ['x','y','vx','vy','hp','energy'])assert.ok(Number.isFinite(f[k]));assert.ok(Math.abs(f.x)<=5.2&&f.y>=0&&f.y<4&&f.hp>=0&&f.hp<=100&&f.energy>=0&&f.energy<=100)}
  const v=readSnapshot(JSON.parse(JSON.stringify(b.snapshot())));assert.ok(v);assert.equal(v.f[1].act,b.f[1].act)}
 assert.equal(b.state,'over');lengths.push(n/60);if(b.winner>=0)wins[b.winner]++}
assert.ok(wins[0]>wins[1]*1.5,'the harder opponent wins more: '+wins);lengths.sort((a,b)=>a-b)
for(const bad of [null,1,{},{...new Bout().snapshot(),f:[]},{...new Bout().snapshot(),q:'x'},{...new Bout().snapshot(),f:[[0,0,1,'<img>',0,1,1,0,0],[0,0,1,'idle',0,1,1,0,0]]},{...new Bout().snapshot(),c:NaN}])assert.equal(readSnapshot(bad),null)
console.log('arena rules passed; brutal beat easy',wins.join('-'),'median match',Math.round(lengths[30])+'s','longest',Math.round(lengths.at(-1))+'s')

{
  const {pvp}=await import('../online/pvp.js'),got=[],a={id:'a',s:[0,0,0]},b={id:'b',s:[1,0,0]},room={players:new Map([['a',a],['b',b]]),send:(q,m)=>got.push([q.id,m])},go=(m,t)=>{const n=got.length;pvp(room,a,m,t);return got.length-n}
  assert.equal(go({to:'b',d:{k:'punch'}},1e6),1);assert.deepEqual(got[0],['b',{t:'pvp',from:'a',d:{k:'punch'}}]);assert.equal(go({to:'b',d:{k:'punch'}},1e6+50),0)
  for(const m of [{to:'a',d:{k:'keys'}},{to:'zz',d:{k:'keys'}},{to:'b'},{to:'b',d:{k:'admin'}},{to:'b',d:{k:'bout',v:'x'.repeat(4000)}}])assert.equal(go(m,1e6+900),0)
  b.s=[9,0,0];assert.equal(go({to:'b',d:{k:'punch'}},1e6+2000),0);let n=0;for(let i=0;i<500;i++)n+=go({to:'b',d:{k:'keys',i:1}},1e6+3000);assert.ok(n<=60,'flood capped '+n)
  console.log('server relay passed')
}
