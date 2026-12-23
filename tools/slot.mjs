// at most 3 test browsers at once across the whole swarm
import {mkdirSync,rmSync,statSync,writeFileSync,readFileSync} from 'fs';import os from 'os';import path from 'path';
const D=path.join(process.cwd(),'.slots');mkdirSync(D,{recursive:true});const N=3;
const alive=p=>{try{process.kill(p,0);return true}catch{return false}};
export async function slot(){for(;;){for(let i=0;i<N;i++){const d=path.join(D,'s'+i);try{mkdirSync(d);writeFileSync(d+'/pid',''+process.pid);const rel=()=>{try{rmSync(d,{recursive:true,force:true})}catch{}};process.on('exit',rel);process.on('SIGINT',()=>process.exit(1));process.on('SIGTERM',()=>process.exit(1));return}catch{try{const p=+readFileSync(d+'/pid','utf8');if(p&&!alive(p))rmSync(d,{recursive:true,force:true})}catch{}}}await new Promise(r=>setTimeout(r,250+Math.random()*300))}}
