// One Chrome at a time on this 8 GB Mac (studio rule), first come first served. const free=await shotlock(); ... free()
import {readFileSync,mkdirSync,writeFileSync,rmSync,existsSync,readdirSync} from 'fs';
const alive=p=>{try{process.kill(p,0);return true}catch(e){return e.code==='EPERM'}};
// name: 'bcshot' for a whole city (6 GB), 'bcview' for a page with only a few models in it. Each has its own line.
export async function shotlock(maxMin=30,name='bcshot'){const S=`/tmp/${name}.0`,Q=`/tmp/${name}.q`;mkdirSync(Q,{recursive:true});const t0=Date.now(),me=`${t0}-${process.pid}`;writeFileSync(`${Q}/${me}`,'');const drop=()=>{try{rmSync(`${Q}/${me}`,{force:true})}catch{}};process.on('exit',drop);let said=false;
  for(;;){const l=readdirSync(Q).filter(f=>{const ok=alive(+f.split('-')[1]);if(!ok)try{rmSync(`${Q}/${f}`,{force:true})}catch{}return ok}).sort();
    if(l[0]===me){if(existsSync(S)){let p=0;try{p=+readFileSync(S+'/pid')}catch{}if(p&&!alive(p))rmSync(S,{recursive:true,force:true})}try{mkdirSync(S);writeFileSync(S+'/pid',String(process.pid));drop();break}catch{}}
    else if(!said){said=true;console.log('waiting for Chrome, place in line:',l.indexOf(me))}
    if(Date.now()-t0>maxMin*6e4){console.log('no Chrome slot in',maxMin,'min');process.exit(4)}await new Promise(r=>setTimeout(r,700))}
  const free=()=>{try{if(+readFileSync(S+'/pid')===process.pid)rmSync(S,{recursive:true,force:true})}catch{}};process.on('exit',free);process.on('SIGINT',()=>process.exit(1));process.on('SIGTERM',()=>process.exit(1));return free}
