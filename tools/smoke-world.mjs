import {readFileSync} from 'fs';import {gunzipSync} from 'zlib';
import {decodeFile} from '../src/core/data.js';import {World} from '../src/world/world.js';
const w=new World(decodeFile(gunzipSync(readFileSync('data/city.bin.gz'))));
let t=performance.now();
console.log('nodes',w.graph.nodes.length,'edges',w.graph.edges.length,'clusters',w.clusters.length,'walk',w.walks.nodes.length,w.walks.edges.length);
for(const k of w.decks)console.log(k.key,k.kind,k.half.toFixed(1),k.line.length,'y',k.line[0].y,'->',k.line[k.line.length-1].y,'maxgap',Math.max(...k.line.map(p=>p.y-w.terrain(p.x,p.z))).toFixed(1));
const spots={bess:[203,434],seven:[-223,414],remai:[-392,759],hosp:[525,-638],kin:[621,-464],city21st3rd:[-90,380]};
for(const[k,[x,z]]of Object.entries(spots)){const e=w.nearestEdge(x,z);console.log(k,'h',w.terrain(x,z).toFixed(1),w.surfaceAt(x,z),'|',w.streetName(x,z),'|',w.placeName(x,z),'| edge',e.edge.name,e.dist.toFixed(1),'half',e.edge.half)}
// roads vs buildings overlap check
let bad=0,tot=0;for(const s of w.streets)for(let i=1;i<s.pts.length;i++){const a=s.pts[i-1],b=s.pts[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let q=0;q<L;q+=6){const p={x:a[0]+(b[0]-a[0])*q/L,z:a[1]+(b[1]-a[1])*q/L,y:s.ys?30:undefined};tot++;const h=w.collide(p,1.1,p.y);if(h&&h.kind==='building')bad++}}
console.log('centreline blocked samples',bad,'/',tot);
t=performance.now();for(let i=0;i<20000;i++){const p={x:-300+Math.random()*800,z:-200+Math.random()*900,y:20};w.collide(p,1);}console.log('collide us',((performance.now()-t)/20).toFixed(2));
t=performance.now();for(let i=0;i<20000;i++)w.surfaceAt(-300+Math.random()*800,-200+Math.random()*900);console.log('surface us',((performance.now()-t)/20).toFixed(2));
const hw={};for(const s of w.streets)(hw[s.cls]??=[]).push(s.half);for(const c in hw)console.log('cls',c,'half mean',(hw[c].reduce((a,b)=>a+b)/hw[c].length).toFixed(1),Math.min(...hw[c]),Math.max(...hw[c]));
