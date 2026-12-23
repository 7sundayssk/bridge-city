import { sites } from './landmarks-data.js';
import { Batch } from './landmarks-geometry.js';
import { bridge } from './landmarks-bridges.js';
import * as heroes from './landmarks-heroes.js';
import * as towers from './landmarks-towers.js';
import * as churches from './landmarks-churches.js';
import * as downtown from './landmarks-downtown.js';
import * as park from './landmarks-park.js';

// kept for old callers: the scanned materials of src/g2/mat.js light themselves at night
export const landmarkMaterials=[];
const builders={...heroes,...towers,...churches,...downtown,...park};
// drawn better from a photo spec by src/g2/arch (their map ids are left to it)
const RETIRED=new Set(['senator','canada','birks','nutrien']);
export const LANDMARKS=Object.entries(sites).filter(([key])=>!RETIRED.has(key)).map(([key,site])=>{
  const {osm,x,z,a,p}=site;
  return {key,osm,x,z,build(ctxLike){
    const b=new Batch(true);
    b.prism(0x82796b,p,-6,0,false);
    builders[key](b,site,ctxLike);
    const g=b.group();
    g.name=key;g.position.set(x,0,z);g.rotation.y=-a;
    return g;
  }};
});
export function buildBridgeStructure(kind,line,width,opts={}){
  return bridge(kind,line,width,opts,landmarkMaterials);
}

