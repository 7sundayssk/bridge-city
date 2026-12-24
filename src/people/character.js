// People. createCharacter(look,{lod}) -> {group,look,setLook,resetPose,setPose,dispose,mesh,bones,skeleton,leg,shoulder,scale}. lod 0 near (at most 15k triangles), lod 1 crowd (about 2k), one draw each.
// Shapes are baked by tools/blend/people and tools/bake-people.mjs into assets/people/people.bin; dress.js dresses grown-ups, build.js the child, mat.js shades them, skel.js adds soft joints, eyes and blinking.
import * as THREE from 'three/webgpu';
import {take,drop,leanOf,KID_TALL} from '../g2/people/build.js';
import {peopleMaterial} from '../g2/people/mat.js';
import {Rig} from '../g2/people/skel.js';
import {JOINTS} from '../g2/people/rig.js';

export const DEFAULT_LOOK = {
  name:'Carter', skin:'#c58a69', hairStyle:'fade', hairColor:'#35251f', beard:'stubble',
  beardColor:'#442e24', eyes:'#597766', height:1.82, build:.44, body:'m',
  top:'hoodie', topColor:'#f4eddb', topText:'SEVEN SUNDAYS', bottom:'jeans',
  bottomColor:'#415979', shoes:'sneakers', shoeColor:'#faf8ef', hat:'cap',
  hatColor:'#263b32', glasses:'none', faceImage:null
};
export const BECKETT = {
  ...DEFAULT_LOOK, name:'Beckett', kid:true, skin:'#f3a67c', hairStyle:'cowlick', hairColor:'#6c3a20', beard:'none',
  eyes:'#817332', height:1.27, build:.45, top:'tee', topColor:'#c3b1ad', topText:'', topBadge:'7',
  bottom:'shorts', bottomColor:'#c8191d', shoes:'sneakers', shoeColor:'#f8dfcc', socks:'#f4d6c9', hat:'none'
};
// What is left of your clothes after the cats. The people material adds the scratches, holes and torn hems.
export const RAGS = {rags:true,top:'tee',topColor:'#6b6459',topText:'',topBadge:'',bottom:'shorts',bottomColor:'#3d4047',
  shoes:'sneakers',shoeColor:'#4a4540',socks:'#8a8378',hat:'none',glasses:'none'};
// A look that came from another player: keep known fields, in range, and nothing else.
export function cleanLook(q){
  const l={...DEFAULT_LOOK,kid:q?.kid===true,rags:q?.rags===true},hex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
  for(const k of ['skin','hairColor','beardColor','eyes','hatColor','topColor','bottomColor','shoeColor','socks'])if(hex(q?.[k]))l[k]=q[k];
  for(const [k,v] of Object.entries({hairStyle:'short fade messy long bun buzz bald cowlick',beard:'none stubble short full',hat:'none cap toque trucker',glasses:'none clear shades',top:'hoodie tee jacket parka plaid jersey',bottom:'jeans joggers shorts cargo',shoes:'sneakers boots',body:'m f'}))if(v.split(' ').includes(q?.[k]))l[k]=q[k];
  for(const k of ['height','build'])if(Number.isFinite(q?.[k]))l[k]=q[k];
  l.name=String(q?.name??'').slice(0,20);l.topText=String(q?.topText??'').slice(0,16);l.topBadge=String(q?.topBadge??'').slice(0,2);l.faceImage=null;
  return l;
}
// Clothes people really wear together: mostly dark, grey, blue and earth tones, now and then one bright piece. [tops, trousers]
const WEAR=[['#23252b #2c3038 #1d2430 #303038','#22334e #545965 #3f5878 #86745d #66819b'],['#8b8f94 #a3a6a5 #6f757c #b9b7b0','#22334e #28333b #1f2126 #434439'],['#e8e3d8 #efe9dc #dcd5c6 #f0ede6','#3f5878 #22334e #86745d #6c7f95 #28333b'],['#293c55 #1f3150 #34506e #447d95','#86745d #9a8a70 #545965 #22334e #28333b'],['#4d5638 #5c5a3e #415650 #6b6244','#28333b #22334e #1f2126 #86745d'],['#7a5a3c #a07c50 #c2a67c #82786a','#22334e #28333b #3f5878 #434439'],['#722737 #8c3a30 #b73829 #c28b32 #725f85 #2f6b4f','#28333b #22334e #1f2126 #545965']];
export function randomLook(rng=Math.random, season='summer') {
  const pick = s => { const a=s.split(' '); return a[Math.floor(rng()*a.length)]; };
  const winter=season==='winter', wear=WEAR[Math.floor(rng()*(rng()<.6?6:7))], body=pick('m f'), hairColor=pick('#241914 #573623 #17171a #b38650 #884129 #d6be92 #544737 #a39a90');
  return {...DEFAULT_LOOK, name:pick('Alex Sam Quinn Riley Charlie Taylor Blair Drew Jordan Jules Robin Avery'),
    height:(body==='m'?1.66:1.54)+rng()*.28, build:rng(), body,
    skin:pick('#79442d #b67754 #e6b793 #eec2a2 #cc936a #59372b #a2684c #dda782 #e3ae88'),
    hairColor, hairStyle:pick(body==='m'?'fade messy short buzz bald curls cowlick short messy fade short':'long long bun messy ponytail long curls long ponytail'), face:rng(),
    beard:body==='f'?'none':pick('none none stubble stubble short full none moustache'), beardColor:hairColor,
    eyes:pick('#4c3328 #755331 #76919a #68856f'), glasses:pick('none none none none clear shades'),
    top:winter?pick('parka parka parka jacket'):pick('hoodie crew jacket tee tee plaid jersey'),
    topColor:pick(wear[0]),
    topText:rng()<.08?'SEVEN SUNDAYS':'', bottom:pick(winter?'jeans cargo joggers':'jeans cargo jeans shorts joggers'),
    bottomColor:pick(wear[1]),
    shoes:winter?'boots':pick('sneakers sneakers boots'), shoeColor:pick('#e9e4da #ede3d1 #40342b #212126 #2a2b30 #7a4c33 #5d6168'),
    hat:winter?pick('toque toque toque none'):pick('none none none cap trucker backcap'), hatColor:pick('#24374a #1f2126 #a68855 #372f32 #7d8288 #4d5638 #8c3a30')};
}
const clamp=THREE.MathUtils.clamp;
export function createCharacter(look={}, {lod=0}={}) {
  const group=new THREE.Group(),bones={},list=[];
  for(const [name,parent,at] of JOINTS){const b=bones[name]=new THREE.Bone();b.name=name;const o=parent?JOINTS.find(j=>j[0]===parent)[2]:[0,0,0];b.position.set(at[0]-o[0],at[1]-o[1],at[2]-o[2]);if(parent)bones[parent].add(b);list.push(b)}
  const char={group,lod,look:{...DEFAULT_LOOK},setLook,resetPose,setPose,dispose,bones};let worn=null;
  function dispose(){
    if(!char.mesh)return;
    group.remove(char.mesh);char.skeleton.dispose();drop(worn);worn=null;char.mesh=null;
  }
  function resetPose(){
    for(const b of list)b.rotation.set(0,0,0);
    bones.root.position.set(0,0,0);bones.hips.position.set(0,.972,0);
  }
  function setPose(pose){
    for(const [name,r] of Object.entries(pose))if(bones[name])bones[name].rotation.set(...r);
    return char;
  }
  function setLook(patch){
    const l={...char.look,...patch};l.topText=String(l.topText??'').slice(0,16);l.topBadge=String(l.topBadge??'').slice(0,2);
    l.height=clamp(Number(l.height)||(l.kid?1.27:1.82),l.kid?1.1:1.5,l.kid?1.6:2.05);l.build=clamp(Number(l.build)||0,0,1);
    const e=take(l,lod),{shoulder,leg}=e;
    for(const [k,s] of [['L',-1],['R',1]]){bones['upperArm'+k].position.x=s*(shoulder-.055);bones['thigh'+k].position.x=s*leg}
    if(!char.mesh){
      const m=char.mesh=new THREE.SkinnedMesh(e.geo,peopleMaterial(lod));m.castShadow=m.receiveShadow=true;m.add(bones.root);
      char.skeleton=new Rig(list,shoulder,leg,e.eye);m.bind(char.skeleton,new THREE.Matrix4());m.boundingSphere=e.geo.boundingSphere;m.boundingBox=e.geo.boundingBox;group.add(m);
    }else{char.mesh.geometry=e.geo;char.skeleton.fit(shoulder,leg,e.eye);drop(worn)}
    worn=e;char.look=l;char.leg=leg;char.shoulder=shoulder;char.scale=l.height/(l.kid?KID_TALL:1.82);group.name=l.name;group.scale.setScalar(char.scale);
    bones.upperArmL.rotation.z=-.13;bones.upperArmR.rotation.z=.13;
    return char;
  }
  return setLook(look);
}
