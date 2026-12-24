// node tools/smoke-bridges.mjs : nothing of a bridge may stand in the drivable width (cars pass through whatever does), and what each bridge costs
import {readFileSync} from 'fs';import {gunzipSync} from 'zlib';import * as THREE from 'three';
import {decodeFile} from '../src/core/data.js';import {World} from '../src/world/world.js';import {buildBridge,stations} from '../src/g2/landmarks/bridges.js';import {ENV} from '../src/g2/env.js';
const w=new World(decodeFile(gunzipSync(readFileSync('data/city.bin.gz')))),mat=new THREE.MeshBasicMaterial();let bad=0;
for(const q of[2,0]){ENV.quality=q;for(const k of w.decks){const o=buildBridge(k,w,mat);if(!o)continue;let tri=0,fine=0,hit=0,where='';o.updateMatrixWorld(true);const v=new THREE.Vector3();
  o.traverse(m=>{if(!m.isMesh)return;const p=m.geometry.attributes.position,n=m.geometry.index.count/3;m.parent.isLOD?fine+=n:tri+=n;for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);if(!isFinite(v.x+v.y+v.z)){hit+=1e6;continue}const l=k.line;for(let j=1;j<l.length;j++){const a=l[j-1],b=l[j],L=Math.hypot(b.x-a.x,b.z-a.z)||1,ux=(b.x-a.x)/L,uz=(b.z-a.z)/L,s=(v.x-a.x)*ux+(v.z-a.z)*uz,o=(v.z-a.z)*ux-(v.x-a.x)*uz;if(s<0||s>L||Math.abs(o)>k.half-.25)continue;const h=v.y-(a.y+(b.y-a.y)*s/L);if(h>.22&&h<4.6){hit++;where=`h ${h.toFixed(2)} o ${o.toFixed(2)}`}break}}});
  if(hit&&!k.rail)bad++;console.log('q'+q,k.key.padEnd(9),'tris',Math.round(tri),'near',Math.round(fine),'piers',stations(k).length-2,hit&&!k.rail?'IN THE ROAD '+hit+' '+where:'clear')}}
process.exit(bad?1:0);
