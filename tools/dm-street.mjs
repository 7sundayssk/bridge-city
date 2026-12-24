// DigiMini: centre of named streets at a given z (or x). node tools/dm-street.mjs z=-900 | x=360
import {gunzipSync} from 'zlib';import {readFileSync} from 'fs';import {decodeFile} from '../src/core/data.js';
const d=decodeFile(new Uint8Array(gunzipSync(readFileSync(new URL('../data/city.bin.gz',import.meta.url)))));
for(const a of process.argv.slice(2)){const[k,v]=a.split('='),i=k==='z'?1:0,V=+v,o={};for(const e of d.edges)if(e.name)for(let j=1;j<e.pts.length;j++){const p=e.pts[j-1],q=e.pts[j];if((p[i]-V)*(q[i]-V)<=0&&p[i]!==q[i]){const t=(V-p[i])/(q[i]-p[i]);(o[e.name]??=new Set()).add(Math.round(p[1-i]+(q[1-i]-p[1-i])*t))}}console.log(a,Object.entries(o).filter(([n])=>/Ave|Street|Cres|Boul|Broad/.test(n)).map(([n,s])=>n+' '+[...s].join('/')).join(' · ').slice(0,900))}
