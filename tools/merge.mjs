// Takes the game source from ../bridge-city-work (read only) and puts the house back in. node tools/merge.mjs, then house.mjs and build.mjs
import {readFileSync,writeFileSync,cpSync} from 'fs';import {basename} from 'path';
const from='../bridge-city-work/',mine=/\/src\/(house(\/|$)|game\/(home|hangout|lobby)\.js$)/;
cpSync(from+'src','src',{recursive:true,filter:p=>!mine.test('/'+p)&&!/\.orig$/.test(p)});
for(const t of ['duel.mjs','bike-fixed.mjs','play.mjs','drive.mjs','east.mjs'])cpSync(from+'tools/'+t,'tools/'+t);
let s=readFileSync('src/main.js','utf8');
const put=(a,b)=>{if(s.split(a).length!==2)throw Error('main.js changed near: '+a);s=s.replace(a,()=>b)};
const line=(has,add)=>{const l=s.split('\n').filter(x=>x.includes(has));if(l.length!==1)throw Error('main.js changed near: '+has);put(l[0],l[0]+'\n'+add)};
line("from './game/rivals.js'","import {Home} from './game/home.js'; // HOUSE");
line('makeMinimap(','  Home.clearLot(world); // HOUSE');
line('ctx.rivals=new Rivals(ctx)','  ctx.home=new Home(ctx); // HOUSE');
line('ctx.input.update(dt)','    if(ctx.home.inside){ctx.home.tick(now,forced);ctx.audio.update(dt);return} // HOUSE');
put('ctx.missions.update(dt);','ctx.missions.update(dt);ctx.home.update(dt)/* HOUSE */;');
line("if(Q.has('auto')||ctx.free)","  ctx.home.onMenu(ctx.menu);if(Q.has('hangout')){ctx.menu?.start();ctx.home.enter()} // HOUSE");
writeFileSync('src/main.js',s);
// Rematch fix: number each bout, so a late packet from the last fight cannot freeze the next one. Skipped once the source has it.
s=readFileSync('src/game/duel.js','utf8');
if(!s.includes('this.bouts')){
  put("this.active=true;this.rival=rival;","this.active=true;this.bouts=0;this.rival=rival;");put("  begin(){\n","  begin(){\n    this.bouts++\n");
  put("n.on('bout',(p,d)=>rival(p,()=>{if(this.host)return;","n.on('bout',(p,d)=>rival(p,()=>{if(this.host||d.g!==this.bouts)return;");put("net.send('bout',{v:","net.send('bout',{g:this.bouts,v:");
  writeFileSync('src/game/duel.js',s);
}
console.log('merged',basename(from));
