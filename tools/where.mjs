import {readFileSync} from 'fs';import {gunzipSync} from 'zlib';import {decodeFile} from '../src/core/data.js';
const d=decodeFile(gunzipSync(readFileSync('data/city.bin.gz')));for(const n of process.argv.slice(2)){for(const e of d.edges.filter(e=>e.name===n).slice(0,40))console.log(n,e.pts[0].map(Math.round),e.pts.at(-1).map(Math.round),'lanes',e.lanes,'ow',e.oneway,'half',e.half)}
