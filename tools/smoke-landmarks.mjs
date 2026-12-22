import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { LANDMARKS, landmarkMaterials, buildBridgeStructure } from '../src/world/landmarks.js';
import { sites } from '../src/world/landmarks-data.js';
import * as props from '../src/world/props.js';

const osm=new Map(JSON.parse(readFileSync(new URL('../in/bld.json',import.meta.url))).elements.map(e=>[e.type[0]+e.id,e]));
const problems=[],rows=[];
function check(ok,msg){if(!ok)problems.push(msg);}
function inspect(g,label){
  assert(g.isBufferGeometry&&g.index?.count>0,label);
  const n=g.attributes.position.count;
  for(const name of ['position','normal','color',...(g.attributes.pane?['pane']:[])]){

    const a=g.attributes[name];
    assert(a?.count===n&&a.itemSize===3&&a.array.every(Number.isFinite),label+' '+name);
  }
  assert(g.index.array.every(i=>i<n)&&g.index.count%3===0,label+' indices');
  return g.index.count/3;
}
function outside(x,z,p){
  let inside=false,dist=Infinity;
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const [a,b]=p[i],[c,d]=p[j],u=c-a,v=d-b;
    if((b>z)!==(d>z)&&x<a+u*(z-b)/v)inside=!inside;
    const t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v)));
    dist=Math.min(dist,(x-a-u*t)**2+(z-b-v*t)**2);
  }
  return inside?0:Math.sqrt(dist);
}
function groupInfo(g,key,limit){
  assert(g.isGroup&&g.children.length>0&&g.children.length<=limit,key);
  let tris=0;
  for(const m of g.children){
    assert(m.isMesh&&landmarkMaterials.includes(m.material)&&!m.geometry.groups.length,key);
    if(m.material===landmarkMaterials[1])assert(m.geometry.attributes.pane,key+' missing glazing coordinates');
    tris+=inspect(m.geometry,key);
  }
  return {name:key,tris,draws:g.children.length};
}
assert(landmarkMaterials[1].userData.nightGlow);
for(const [index,token] of [[1,'vPane'],[3,'vCourse']]){
  const source={...THREE.ShaderLib.standard};
  landmarkMaterials[index].onBeforeCompile(source);
  assert(source.vertexShader.includes(token+'=')&&source.fragmentShader.split(token).length>2,'material injection '+token);
}
assert.equal(LANDMARKS.length,32);
for(const l of LANDMARKS){
  const {key}=l,site=sites[key],g=l.build({settings:{season:'summer'}}),info=groupInfo(g,key,6);
  assert.deepEqual(g.position.toArray(),[site.x,0,site.z]);
  assert(l.osm.every(id=>osm.has(id)),key+' invalid OSM ID');
  g.updateMatrixWorld();
  const raw=osm.get(l.osm[0]),ring=(raw.geometry??raw.members.find(m=>m.role==='outline'||!m.role).geometry).slice(0,-1);
  assert.equal(ring.length,site.p.length);
  for(let j=0;j<ring.length;j++){
    const {lat,lon}=ring[j],[u,v]=site.p[j];
    const wp=new THREE.Vector3(u,0,v).applyMatrix4(g.matrixWorld);
    assert(Math.hypot(wp.x-(lon+106.662)*111320*Math.cos(52.13*Math.PI/180),wp.z+(lat-52.13)*111320)<.002,key+' projection');
  }
  let over=0,max=0,where=[],h=-Infinity,min=Infinity;
  for(const m of g.children){
    const pos=m.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getZ(i),y=pos.getY(i),d=outside(x,z,site.p);
      // Real street canopies reach over the sidewalk: allowed only above head height (Nutrien's glass bank corner stands 2.3 m proud).
      const roomFor={midtown:y>3.6?3.3:1.5,nutrien:y>4.4?5.4:2.4}[key]??1.5;if(d>roomFor)over=Math.max(over,d);
      if(d>max){max=d;where=[x,y,z];}
      min=Math.min(min,y);h=Math.max(h,y);
    }
  }
  check(Math.abs(min+6)<.001,key+' foundation');
  check(over<=1.501,key+' outside by '+max.toFixed(2)+' at '+where.map(v=>v.toFixed(2)));
  const tags=raw.tags, height=Number(tags.height)||Math.max(...l.osm.map(id=>Number(osm.get(id).tags?.height)||0));
  // Midtown's tagged 12 m refers to the main parapet. Its pediments rise above it.
  if(key==='midtown'){
    const pos=g.children[0].geometry.attributes.position;
    let parapet=0;
    for(let i=0;i<pos.count;i++)if(Math.abs(pos.getY(i)-height)<.01)parapet++;
    check(parapet>=site.p.length*4&&h>25.5&&h<25.9,'Midtown parapet and station gable');
  }else if(key==='bess'){
    // The surveyed tower part stops at the parapet. The photo brief includes the spire.
    const ys=g.children.flatMap(m=>[...m.geometry.attributes.position.array].filter((v,i)=>i%3===1));
    check(ys.includes(height)&&ys.includes(30)&&Math.abs(h-65)<.01,'Bessborough eaves, parapet and spire');
  }else if(height)check(Math.abs(h-height)<.11,key+' height '+h+' expected '+height);
  const levels=Number.parseInt(tags['building:levels']);
  if(levels&&!height)check(h/levels>=2.5&&h/levels<=6.3,key+' floor height');
  rows.push({...info,height:+h.toFixed(2),osmHeight:height||'-',levels:levels||'-',overhang:+max.toFixed(2)});
}
for(const [kind,width,len] of [['univ',17,393],['broadway',18,354],['traffic',12,251],['girder',19,330],['rail',6,380]]){
  const line=[{x:0,y:16,z:0},{x:len*.41,y:22,z:0},{x:len,y:19,z:0}],waterY=2.5;
  const g=buildBridgeStructure(kind,line,width,{waterY});
  const stats=groupInfo(g,kind,3);
  const bounds=new THREE.Box3().setFromObject(g);
  check(Math.abs(bounds.min.y-(waterY-3))<.01,kind+' pier depth');
  let hits=0;
  for(const m of g.children){
    const p=m.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),s=x/len;
      const deck=s<.41?16+6*s/.41:22-3*(s-.41)/.59;
      if(x>=0&&x<=len&&Math.abs(z)<width/2-.001&&y>deck+.001&&y<deck+5.5)hits++;
    }
  }
  check(!hits,kind+' clearance hits '+hits);
  rows.push(stats);
}
for(const [name,f] of Object.entries(props)){
  if(typeof f!=='function'||!name.endsWith('Geometry'))continue;
  const g=f(),tris=inspect(g,name);
  if(name!=='bannerGeometry')check(Math.abs(g.boundingBox.min.y)<.075,name+' ground'); // banners hang from the lamp posts
  rows.push({name,tris,draws:g.groups.length||1,height:+g.boundingBox.max.y.toFixed(2)});
}
for(const season of ['summer','winter']){
  for(const f of [props.spruceGeometry,props.shrubGeometry,props.planterGeometry])inspect(f(season),f.name+' '+season);
  for(let i=0;i<4;i++)for(const far of [false,true]){
    const g=props.boulevardElmGeometry(i,season,far);
    const label='elm '+i+' '+season+' '+(far?'far':'near');
    assert(inspect(g,label)<=(far?160:2200),label);
    assert.deepEqual(g.groups.map(s=>s.materialIndex),[0,1]);
    assert(g.groups[0].count+g.groups[1].count===g.index.count);
  }
}
for(const [key,[x,y,z]] of Object.entries(props.trafficSignalLenses)){
  const p=props.trafficSignalGeometry().attributes.position;
  let found=false;
  for(let i=0;i<p.count;i++)if(Math.hypot(p.getX(i)-x,p.getY(i)-y,p.getZ(i)-z)<1e-4)found=true;
  assert(found,key+' lens centre');
}
console.table(rows);
console.log('Landmark triangles',rows.slice(0,LANDMARKS.length).reduce((a,b)=>a+b.tris,0));
assert.deepEqual(problems,[]);
console.log('PASS — projected outlines, foundations, heights, geometry, bridge clearance and seasonal props');
