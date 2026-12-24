// node tools/bake-cars.mjs [type,type] : builds every vehicle once and writes assets/cars: simple.bin (all types, lod 1 and 2) and <type>.bin (lod 0), gzip inside.
import {mkdirSync,writeFileSync,readFileSync} from 'fs';import {gzipSync} from 'zlib';import assert from 'node:assert/strict';
import {BUILD,makeCar} from '../src/g2/cars/index.js';import {encode,decode,isPart} from '../src/g2/cars/codec.js';
const only=process.argv[2]?.split(','),dir='assets/cars/';mkdirSync(dir,{recursive:true});const all={};let sum=0;const save=(n,t)=>{const z=gzipSync(encode(t),{level:9});writeFileSync(dir+n,z);sum+=z.length;return z.length};
const same=(a,b)=>{if(isPart(a)){for(const k in a){assert.equal(b[k].length,a[k].length);for(let i=0;i<a[k].length;i++)assert.ok(Math.abs(a[k][i]-b[k][i])<2e-4,k+' '+i)}}else if(a&&typeof a==='object')for(const k in a)if(k!=='D')same(a[k],b[k])};
for(const t in BUILD){const t0=performance.now();for(const l of[1,2]){all[t+l]=makeCar(t,l);if(l===2)delete all[t+l].driver}let s='';if(!only||only.includes(t)){const c={[t+0]:makeCar(t,0)};same(c,decode(encode(c)));s=(save(t+'.bin',c)/1024|0)+' KB'}console.log(t,s,(performance.now()-t0|0)+'ms')}
same(all,decode(encode(all)));console.log('simple.bin',save('simple.bin',all)/1024|0,'KB, total',sum/1048576);
