import * as THREE from 'three';
import { sites } from './landmarks-data.js';
import { Batch } from './landmarks-geometry.js';
import { bridge } from './landmarks-bridges.js';
import * as heroes from './landmarks-heroes.js';
import * as towers from './landmarks-towers.js';
import * as churches from './landmarks-churches.js';
import * as downtown from './landmarks-downtown.js';
import * as park from './landmarks-park.js';
import {facadeUniforms} from './facade.js';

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
      totalEmissiveRadiance *= occupancy;
      { // the glass sees sky and the far side of the street
        vec3 N=normalize(vLN),V=normalize(vLP-cameraPosition),R=reflect(V,N);float day=1.-uNight*.94;
        vec3 T=vec3(-N.z,0.,N.x);vec3 q=vLP+R*(26./max(.08,dot(R,N)));float s1=dot(q,T),bid=floor(s1/13.+lh(floor(dot(vLP,N)*.02))*7.),HH=5.+17.*lh(bid*3.7)*lh(bid*1.3+2.),yy=q.y-(vLP.y-vLH);
        vec3 sky=mix(uHorC,uZenC,pow(clamp(R.y,0.,1.),.6));vec3 bc=mix(vec3(.30,.24,.19),vec3(.36,.36,.35),lh(bid*9.1))*(.5+.6*lh(bid*5.))*day;
        float wx=step(.28,fract(s1/2.7))*step(fract(s1/2.7),.72)*step(.28,fract(yy/3.4))*step(fract(yy/3.4),.75);bc=mix(bc,uHorC*.32,wx*.5);if(yy<0.)bc=vec3(.17,.165,.155)*day;
        vec3 refl=mix(sky,bc,smoothstep(-.6,.6,HH-yy)*step(abs(N.y),.5));float F=clamp(.16+.84*pow(1.-max(0.,dot(-V,N)),5.),0.,1.);
        float tone=vPane.z>=0.?.75+.5*vPane.z:1.;diffuseColor.rgb*=1.-F*.8;totalEmissiveRadiance+=refl*F*tone*.92;
      }`);
  Object.assign(shader.uniforms,{uNight:facadeUniforms.uNight,uZenC:facadeUniforms.uZenC,uHorC:facadeUniforms.uHorC});
  shader.vertexShader='varying vec3 vLP,vLN;varying float vLH;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvLP=(modelMatrix*vec4(position,1.)).xyz;vLN=normalize(mat3(modelMatrix)*normal);vLH=position.y;');
  shader.fragmentShader='varying vec3 vLP,vLN;varying float vLH;uniform float uNight;uniform vec3 uZenC,uHorC;float lh(float n){return fract(sin(n*127.1)*43758.5453);}\n'+shader.fragmentShader;
};
// Stone, render and cladding: weathering, faint panel joints and grime near the ground.
landmarkMaterials[0].onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 vLL,vLM;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvLL=position;vLM=normal;');
  shader.fragmentShader=`varying vec3 vLL,vLM;float lq(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float ln2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(lq(i),lq(i+vec2(1,0)),f.x),mix(lq(i+vec2(0,1)),lq(i+vec2(1,1)),f.x),f.y);}\n`+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    {vec2 u=abs(vLM.y)>.7?vLL.xz:vec2(dot(vLL.xz,vec2(-vLM.z,vLM.x)),vLL.y);float fx=fwidth(u.x)+fwidth(u.y);
     diffuseColor.rgb*=.90+.12*ln2(u*vec2(.55,.21))+.09*ln2(u*vec2(3.1,.5));float near=1.-smoothstep(.02,.12,fx);diffuseColor.rgb*=1.+(ln2(u*26.)-.5)*.13*near;
     if(abs(vLM.y)<.7){vec2 j=abs(fract(u/vec2(1.9,.95))-.5)*vec2(1.9,.95);float m=max(1.-smoothstep(.0,.008+fx*.5,.95-j.x),1.-smoothstep(.0,.008+fx*.5,.475-j.y));diffuseColor.rgb*=1.-m*.2*near;diffuseColor.rgb*=.78+.22*smoothstep(-.2,1.6,vLL.y);}}`);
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
