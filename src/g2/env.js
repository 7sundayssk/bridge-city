// Shared weather, light and time values for every graphics-2 material. JS writes .value, shaders read the same node.
import * as THREE from 'three/webgpu';
import {uniform} from 'three/tsl';
export const U={night:uniform(0),wet:uniform(0),snow:uniform(0),time:uniform(0),wind:uniform(new THREE.Vector3(.35,0,.2)),sunDir:uniform(new THREE.Vector3(.4,.6,.5).normalize()),sunCol:uniform(new THREE.Color(1,.92,.8))};
export const ENV={season:'summer',quality:2};
export const hex=h=>{const c=new THREE.Color(h);return[c.r,c.g,c.b]};
