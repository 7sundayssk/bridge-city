import assert from 'node:assert/strict';
import * as T from 'three';
import {buildTree,makeTreeTextures,treeMaterials,bakeImpostors} from '../src/world/trees.js';

const noop=()=>{},pixels=(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)});
globalThis.document={createElement(){
  return {getContext(){return {canvas:this,save:noop,restore:noop,translate:noop,rotate:noop,
    beginPath:noop,moveTo:noop,lineTo:noop,stroke:noop,fill:noop,putImageData:noop,createImageData:pixels,
    getImageData(x,y,w,h){
      const p=pixels(w,h);
      p.data.set([48,86,35,255],128*4);
      return p;
    }};}};
}};

function check(g,other,limit,label){
  const a=g.attributes,idx=g.index.array;
  assert(g.isBufferGeometry&&idx.length&&idx.length%3===0&&idx.length/3<=limit,label+' budget');
  assert.deepEqual(idx,other.index.array,label+' indices changed');
  for(const i of idx)assert(i<a.position.count,label+' index');
  for(const name of ['position','normal','color','uv']){
    const b=a[name];
    assert.equal(b.itemSize,name==='uv'?2:3);
    assert.equal(b.count,a.position.count);
    assert.deepEqual(b.array,other.attributes[name].array,label+' '+name+' changed');
    for(const x of b.array){
      assert(Number.isFinite(x),label+' '+name+' not finite');
      if(name==='color'||name==='uv')assert(x>=0&&x<=1,label+' '+name+' range');
    }
  }
  const v=new T.Vector3();
  for(let i=0;i<a.normal.count;i++)
    assert(Math.abs(v.fromBufferAttribute(a.normal,i).length()-1)<1e-5,label+' normal');
  g.computeBoundingBox();g.computeBoundingSphere();
  assert(g.boundingBox.min.y>=0&&g.boundingSphere.radius>0,label+' bounds');
  return idx.length/3;
}

const kinds={elm:[4,13,17],ash:[3,8,11],spruce:[2,10,15],sapling:[2,3.5,5],shrub:[2]};
function checkLod(kind,label,l,repeat,mid){
  const wood=check(l.wood,repeat.wood,mid?350:2600,label+' wood');
  const leaves=check(l.leaves,repeat.leaves,mid?420:2400,label+' leaves');
  const b=l.wood.boundingBox.clone().union(l.leaves.boundingBox),s=b.getSize(new T.Vector3());
  assert.equal(b.min.y,0);
  const [,lo,hi]=kinds[kind];
  if(kind==='shrub')assert(wood+leaves<=300,label+' shrub total');
  else assert(s.y>=lo&&s.y<=hi,label+' height '+s.y);
  if(kind==='elm'){
    for(const w of [s.x,s.z])assert(w>=12&&w<=16,label+' spread '+w);
    assert(l.leaves.boundingBox.min.y>s.y/3,label+' street clearance');
  }
  assert.equal(leaves%2,0);
  const p=l.leaves.attributes.position,v=new T.Vector3(),w=new T.Vector3();
  assert.equal(p.count,leaves*2);
  if(!mid)for(let i=0;i<p.count;i+=4)for(const [a,b] of [[0,1],[0,2],[1,3],[2,3]]){
    const d=v.fromBufferAttribute(p,i+a).distanceTo(w.fromBufferAttribute(p,i+b));
    assert(d>.89999&&d<1.70001,label+' card size '+d);
  }
  return `${wood}+${leaves} tris, ${s.y.toFixed(2)} m high × ${s.x.toFixed(2)} × ${s.z.toFixed(2)} m`;
}

function shaders(mats,clock){
  const {wood,leaves,leavesDepth}=mats;
  assert(wood.isMeshStandardMaterial&&leaves.isMeshStandardMaterial&&leavesDepth.isMeshDepthMaterial);
  assert.equal(leaves.map,leavesDepth.map);assert.equal(leaves.side,T.DoubleSide);
  assert.equal(leaves.alphaTest,leavesDepth.alphaTest);
  for(const [mat,lib] of [[leaves,T.ShaderLib.standard],[leavesDepth,T.ShaderLib.depth]]){
    const s={...lib,uniforms:{}};
    mat.onBeforeCompile(s);
    assert.equal(s.uniforms.uTime,clock);
    assert.match(s.vertexShader,/instanceMatrix\[3\]/);assert.match(s.vertexShader,/transformed\+=motion/);
    assert.match(s.fragmentShader,/diffuseColor.a=leafCoverage/);
    if(mat===leaves)assert.match(s.fragmentShader,/directionalLights\[0\]/);
  }
}

// Check atlas packing and restoration on both exit paths without a GPU.
function atlas(trees,textures,mats,fail){
  const old=new T.WebGLRenderTarget(16,16),clear=new T.Color(0x123456),vp=new T.Vector4(7,11,15,19);
  let target=old,alpha=.71,col=clear.clone(),viewport=vp.clone(),views=0;
  const renderer={
    autoClear:true,shadowMap:{autoUpdate:true},toneMapping:T.ACESFilmicToneMapping,capabilities:{maxTextureSize:4096},
    getRenderTarget:()=>target,getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,
    getClearColor:c=>c.copy(col),getClearAlpha:()=>alpha,getViewport:v=>v.copy(viewport),getCurrentViewport:v=>v.copy(viewport),
    setClearColor(c,a){col.set(c);alpha=a;},setViewport(v){viewport.copy(v);},setRenderTarget(t){target=t;},
    clear(){assert.equal(alpha,0);assert.equal(target.textures.length,2);},
    render(scene,camera){
      assert(camera.isOrthographicCamera);
      assert(!this.autoClear&&!this.shadowMap.autoUpdate&&this.toneMapping===T.NoToneMapping);
      for(const mesh of scene.children){
        assert(mesh.isInstancedMesh&&mesh.count===8);
        assert(mesh.material.uniforms.sheet.value.isCanvasTexture);
        views+=mesh.count;
      }
      if(fail)throw Error('simulated failure');
    }
  };
  const bake=()=>bakeImpostors(renderer,trees,textures,mats);
  if(fail)assert.throws(bake,/simulated failure/);
  else{
    const {frames,geometry,material}=bake();
    assert.equal(frames.length,trees.length);
    assert(material.lights&&material.fog&&material.alphaTest>0);
    assert.notEqual(material.uniforms.albedo.value,material.uniforms.orientation.value);
    const {aFrame,aSize}=geometry.attributes;
    assert(aFrame.isInstancedBufferAttribute&&aSize.isInstancedBufferAttribute);
    assert.equal(aSize.itemSize,2);assert.equal(aFrame.itemSize,1);
    for(const [i,f] of frames.entries()){
      assert.equal(aFrame.getX(i),i);
      assert(Math.abs(aSize.getX(i)-f.width)<1e-5&&Math.abs(aSize.getY(i)-f.height)<1e-5);
      assert.equal(f.index,i);assert(f.width>0&&f.height>trees[i].leaves.boundingBox.max.y);
    }
    geometry.dispose();material.dispose();
  }
  assert.equal(views,trees.length*16);assert.equal(target,old);assert.equal(alpha,.71);
  assert(col.equals(clear)&&viewport.equals(vp)&&renderer.autoClear&&renderer.shadowMap.autoUpdate);
  assert.equal(renderer.toneMapping,T.ACESFilmicToneMapping);old.dispose();
}

for(const season of ['summer','winter']){
  const textures=makeTreeTextures(season),clock={value:1.2},mats=treeMaterials(textures,clock),trees=[];
  for(const t of Object.values(textures))assert(t.isCanvasTexture);
  assert.equal(textures.leaf.image.width,1024);assert.equal(textures.leaf.image.height,1024);
  assert.equal(textures.leaf.mipmaps.length,11);
  assert.deepEqual([...textures.leaf.mipmaps[0].data.slice(0,4)],[48,86,35,0]);
  shaders(mats,clock);
  for(const [kind,[n]] of Object.entries(kinds))for(let i=0;i<n;i++){
    const label=`${season} ${kind} ${i}`,t=buildTree(kind,i,season),other=buildTree(kind,i,season);
    const a=checkLod(kind,label,t,other,false),b=checkLod(kind,label+' mid',t.mid,other.mid,true);
    if(season==='summer')console.log(kind,i,a,'| mid',b);
    trees.push(t);
  }
  atlas(trees,textures,mats,false);atlas(trees,textures,mats,true);
  for(const m of [...Object.values(mats),...Object.values(textures)])m.dispose();
}
console.log('PASS · 13 variants × 2 seasons × 2 LODs · shader hooks and mock atlas state');
