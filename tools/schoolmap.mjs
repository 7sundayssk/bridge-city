import fs from 'fs';import zlib from 'zlib';import {decodeFile,ringArea,ringBox} from '../src/core/data.js';
const d=decodeFile(new Uint8Array(zlib.gunzipSync(fs.readFileSync('data/city.bin.gz'))));
console.log(Object.keys(d).join(' '),'b',d.b,'cs',d.cs,d.nx,d.nz);
console.log(d.bld.filter(b=>/willowgrove|holy family/i.test(b.name||'')).map(b=>[b.i,b.id,b.name,b.h,b.k,ringArea(b.ring)|0,JSON.stringify(b.ring)]));
console.log(d.poi.filter(p=>/school|willowgrove|holy fam/i.test(p.name+p.kind)&&p.x>5000));
const s=d.bld.find(b=>/willowgrove school|holy family/i.test(b.name||''))||d.poi.find(p=>/willowgrove.*school|holy fam/i.test(p.name));
if(s){const x=s.x??s.ring[0][0],z=s.z??s.ring[0][1];console.log('at',x,z);
for(const l of d.land){const b=ringBox(l.ring);if(b[1]>x-260&&b[0]<x+260&&b[3]>z-260&&b[2]<z+260&&ringArea(l.ring)<120000)console.log('land',l.k,l.sport,ringArea(l.ring)|0,b.map(Math.round))}
for(const q of d.bld){const b=ringBox(q.ring);if(Math.abs(b[0]-x)<200&&Math.abs(b[2]-z)<200&&ringArea(q.ring)>350)console.log('bld',q.i,q.id,q.name,ringArea(q.ring)|0,b.map(Math.round))}
let lo=1e9,hi=-1e9;for(let i=-150;i<=150;i+=10)for(let j=-150;j<=150;j+=10){const u=Math.round((x+i-d.b[0])/d.cs),v=Math.round((z+j-d.b[2])/d.cs),h=d.H[v*d.nx+u];lo=Math.min(lo,h);hi=Math.max(hi,h)}console.log('h',lo,hi)}
