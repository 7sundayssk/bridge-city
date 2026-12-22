import * as THREE from 'three';
import { sites } from './landmarks-data.js';
import { Batch } from './landmarks-geometry.js';
import { bridge } from './landmarks-bridges.js';
import * as heroes from './landmarks-heroes.js';
import * as towers from './landmarks-towers.js';
import * as churches from './landmarks-churches.js';
import * as downtown from './landmarks-downtown.js';
import * as park from './landmarks-park.js';

function material(name,roughness,metalness,glow=0){
  const m=new THREE.MeshStandardMaterial({name,vertexColors:true,roughness,metalness,
    emissive:glow,emissiveIntensity:0});
  if(glow)m.userData.nightGlow=true;
  return m;
}
export const landmarkMaterials=[
  material('Landmark masonry',.82,.035),
  material('Landmark glazing',.24,.39,0xffc57b),
  material('Bridge globes',.36,.09,0xffdc96),
  material('Coursed brick',.9,.02)
];
const builders={...heroes,...towers,...churches,...downtown,...park};
export const LANDMARKS=Object.entries(sites).map(([key,site])=>{
  const {osm,x,z,a,p}=site;
  return {key,osm,x,z,build(ctxLike){
    const b=new Batch(true);
    b.prism(0x82796b,p,-6,0,false);
    builders[key](b,site,ctxLike);
    const g=b.group(landmarkMaterials);
    g.name=key;g.position.set(x,0,z);g.rotation.y=-a;
    return g;
  }};
});
export function buildBridgeStructure(kind,line,width,opts={}){
  return bridge(kind,line,width,opts,landmarkMaterials);
}

// Individual room occupancy, blinds and recessed edges stay on one glazing draw.
// Non-rectangular stained glass and lanterns use a low, continuous glow.
landmarkMaterials[1].onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec3 pane; varying vec3 vPane;\n'+shader.vertexShader
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvPane=pane;');
  shader.fragmentShader='varying vec3 vPane;\n'+shader.fragmentShader
    .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      float occupancy = 0.32;
      if(vPane.z>=0.0){
        vec2 edgeDist = min(vPane.xy,1.0-vPane.xy);
        float reveal = smoothstep(0.002,0.045,min(edgeDist.x,edgeDist.y));
        float shadeLine = 1.0 - step(0.69,vPane.z)*fract(vPane.z*17.0)*0.59;
        float blind = smoothstep(shadeLine-0.01,shadeLine,vPane.y);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(0.36,0.335,0.29),blind*0.56);
        diffuseColor.rgb *= (0.53+0.47*reveal)*(0.84+0.16*vPane.y);
        occupancy = (0.012+step(0.58,vPane.z)*(0.28+0.53*fract(vPane.z*31.0)))
                   *reveal*(1.0-0.61*blind);
      }
      totalEmissiveRadiance *= occupancy;`);
};
// Local metre coordinates keep the courses horizontal on every rotated wing.
landmarkMaterials[3].onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 vCourse;\n'+shader.vertexShader
    .replace('#include <begin_vertex>',`#include <begin_vertex>
      vCourse=vec2(dot(position.xz,vec2(-normal.z,normal.x)),position.y);`);
  shader.fragmentShader='varying vec2 vCourse;\n'+shader.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
      vec2 course=vCourse/vec2(0.242,0.084);
      float fade=1.0-smoothstep(0.15,0.95,fwidth(course.y));
      course.x+=0.5*mod(floor(course.y),2.0);
      vec2 joints=abs(fract(course)-0.5);
      float mortar=max(smoothstep(0.466,0.5,joints.x),smoothstep(0.419,0.5,joints.y));
      float kiln=fract(sin(dot(floor(course),vec2(23.74,63.17)))*4753.27);
      diffuseColor.rgb*=1.0+(kiln-0.5)*0.23*fade;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.58,0.52,0.44),0.38*mortar*fade);`);
};
