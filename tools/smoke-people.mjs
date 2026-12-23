import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCharacter,DEFAULT_LOOK,randomLook } from '../src/people/character.js';
import { Animator } from '../src/people/anim.js';
import { Player } from '../src/people/player.js';
import { FollowCam } from '../src/people/camera.js';
import { Peds } from '../src/people/peds.js';

const quick=process.argv.includes('--quick');
let seed=83475;
const rng=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
const dt=1/60,flat={heightAt:()=>0};
const near=(value,expected,eps=1e-5)=>assert(Math.abs(value-expected)<eps,`${value} ≠ ${expected}`);
const finite=v=>Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z);
function inspect(c){
  const g=c.mesh.geometry,a=g.attributes,weights=a.skinWeight.array,ids=a.skinIndex.array;
  assert(c.mesh.isSkinnedMesh&&c.mesh.skeleton===c.skeleton);
  assert.equal(c.skeleton.bones.length,22);
  for(let i=0;i<weights.length;i+=4){
    const sum=weights[i]+weights[i+1]+weights[i+2]+weights[i+3];
    if(Math.abs(sum-1)>1e-6||!Number.isFinite(sum)||ids[i]>=22||ids[i+1]>=22)
      assert.fail('Invalid skin weights or indices at vertex '+i/4);
  }
  for(const name of ['position','normal','uv','color']){
    const q=a[name].array;
    for(let i=0;i<q.length;i++)if(!Number.isFinite(q[i]))assert.fail('Invalid '+name);
  }
  let draws=0,tri=0;
  c.group.traverse(m=>{if(m.isMesh){draws+=Array.isArray(m.material)?m.geometry.groups.length:1;tri+=m.geometry.index.count/3;}});
  assert(tri<=(c.lod?1200:14000)&&draws<=(c.lod?1:3));
  if(c.lod)assert(c.mesh.material.vertexColors&&!c.mesh.material.map);
  return {tri,draws};
}
function looks(){
  const choices={body:'m f',hairStyle:'short fade messy long bun buzz bald',beard:'none stubble short full',
    top:'hoodie tee jacket parka plaid jersey',bottom:'jeans joggers shorts cargo',shoes:'sneakers boots',
    hat:'none cap toque trucker',glasses:'none clear shades'};
  const entries=Object.entries(choices).map(([k,v])=>[k,v.split(' ')]);
  const count=entries.reduce((n,[,v])=>n*v.length,1),max=[0,0],draw=[0,0],hero=[];
  const chars=[0,1].map(lod=>createCharacter(DEFAULT_LOOK,{lod}));
  for(const c of chars)hero.push(inspect(c).tri);
  for(let i=0;i<(quick?96:count);i++){
    let n=quick?Math.floor(rng()*count):i;
    const l={build:[0,.44,1][i%3],height:[1.5,1.82,2.05][i%3],topText:'ABCDEFGHIJKLMNOPQ'};
    for(const [key,options] of entries){l[key]=options[n%options.length];n=Math.floor(n/options.length);}
    for(const c of chars){
      c.setLook(l);assert.equal(c.look.topText.length,16);
      const {tri,draws}=inspect(c);max[c.lod]=Math.max(max[c.lod],tri);draw[c.lod]=Math.max(draw[c.lod],draws);
    }
    if(i&&i%5000===0)console.log('checked',i,'of',count);
  }
  for(const c of chars)c.dispose();
  for(let i=0;i<50;i++)assert.equal(randomLook(rng,'winter').shoes,'boots');
  console.log('looks',quick?96:count,'x 2 LODs, Carter',hero,'max',max,'calls',draw,'bones 22');
}
function modes(){
  const c=createCharacter(),anim=new Animator(c),frames=3600;
  const state={speed:0,vy:0,grounded:true,turn:0,aim:{yaw:0,pitch:0},world:flat};
  const all=['foot','drive','swim','punch','ragdoll','sit','phone','handsup'];
  const probe=new THREE.Vector3();
  let min=Infinity;
  for(const mode of all){
    state.mode=mode;
    for(let i=0;i<frames;i++){
      state.speed=3.6+3.6*Math.sin(.027*i);state.vy=5*Math.cos(.07*i);
      state.turn=Math.cos(.05*i);state.grounded=i%179>=49;
      state.aim.yaw=Math.cos(.02*i);state.aim.pitch=Math.sin(.01*i)*.5;
      if(mode==='ragdoll'&&i%240===0)anim.elapsed=0;
      anim.update(dt,state);c.group.updateMatrixWorld(true);c.skeleton.update();
      for(const foot of anim.feet)for(const x of [-.065,.065])for(const z of [-.207,.09]){
        probe.set(x,-.09,z).applyMatrix4(c.bones[foot.foot].matrixWorld);
        min=Math.min(min,probe.y);
        if(probe.y<-.03)assert.fail(mode+' shoe below ground '+probe.y+' on frame '+i);
      }
      const m=c.skeleton.boneMatrices;
      for(let k=0;k<m.length;k++)if(!Number.isFinite(m[k]))assert.fail(mode+' bone transform '+i);
    }
  }
  c.dispose();console.log(all.length,'modes × 60 s,',frames*all.length,'frames, finite matrices, lowest sole bound (mm)',(1000*min).toFixed(2));
}
function gait(speed,height=1.82,lod=0){
  const c=createCharacter({height},{lod}),anim=new Animator(c);
  const state={speed,grounded:true,world:flat},m=c.mesh,g=m.geometry;
  const probe=new THREE.Vector3(),soles=[],all=[];
  for(const foot of anim.feet){
    const id=c.skeleton.bones.indexOf(c.bones[foot.foot]),indices=[];
    for(let i=0;i<g.attributes.position.count;i++){
      if(g.attributes.skinIndex.getX(i)===id&&g.attributes.position.getY(i)<.05)indices.push(i);
    }
    assert(indices.length>0);soles.push(indices);all.push(...indices);
  }
  let max=0,min=1,stances=0;
  const locks=[null,null];
  for(let i=0;i<600;i++){
    c.group.position.z-=speed*dt;anim.update(dt,state);c.group.updateMatrixWorld(true);
    for(const index of all){
      m.getVertexPosition(index,probe);probe.applyMatrix4(m.matrixWorld);
      min=Math.min(min,probe.y);
    }
    for(let j=0;j<2;j++){
      if(!anim.feet[j].planted){locks[j]=null;continue;}
      const i=soles[j][0];m.getVertexPosition(i,probe);probe.applyMatrix4(m.matrixWorld);
      if(!locks[j]){locks[j]=probe.clone();stances++;}
      max=Math.max(max,probe.distanceTo(locks[j]));
      if(probe.y>.031)assert.fail('Stance foot hovering at '+probe.y);
    }
  }
  c.dispose();
  console.log('gait',speed,'m/s',height,'m LOD'+lod,stances,'contacts, slide mm',(max*1000).toFixed(4),'lowest mm',(min*1000).toFixed(2));
  assert(min>=-.03&&max<.04&&stances>15);
}
// Exercise canvas-only code without a DOM, camera, browser or user photos.
function portrait(){
  const pixels=new Uint8ClampedArray(512*512*4),prints=[];
  const g={
    fillRect(){},fillText(text,x,y){prints.push([text,x,y]);},
    drawImage(){
      for(let j=0;j<pixels.length;j+=4){
        pixels[j]=185;pixels[j+1]=121;pixels[j+2]=97;pixels[j+3]=255;
      }
      pixels[0]=2;pixels[(256*512+256)*4]=242;
    },
    getImageData(){return {data:pixels};},putImageData(){},...Object.fromEntries('save restore beginPath closePath moveTo lineTo rect arc ellipse clip fill stroke translate rotate scale setTransform clearRect quadraticCurveTo bezierCurveTo setLineDash strokeText strokeRect'.split(' ').map(k=>[k,()=>{}])),createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}}),measureText:t=>({width:String(t).length*20})
  };
  globalThis.document={createElement:()=>({getContext:()=>g})};
  try {
    const c=createCharacter({faceImage:{width:384,height:384}});
    assert.equal(c.look.skin,0xb97961);assert.equal(pixels[0],185);assert.equal(pixels[(256*512+256)*4],242);
    assert.equal(prints.length,2);assert.equal(prints[0][0],DEFAULT_LOOK.topText);
    assert(c.mesh.material.map.isCanvasTexture);inspect(c);
    const a=c.mesh.geometry.attributes;
    let matched=0;
    for(let i=0;i<a.position.count;i++){
      const u=a.uv.getX(i),v=a.uv.getY(i);
      if(u>.028&&u<.5&&v>.5){
        near(u,.25-a.position.getX(i)/.464);near(v,Math.min(.996,.75+(a.position.getY(i)-1.68)/.532));matched++;
      }
    }
    assert(matched>300);c.setLook({faceImage:null});inspect(c);c.dispose();
    console.log('portrait projected vertices',matched,'cheek colour, feather and both lettering panels OK');
  }finally{delete globalThis.document;}
}
function targets(){
  let error=0,slope=0;
  for(const height of [1.5,1.82,2.05]){
    const c=createCharacter({height}),anim=new Animator(c),point=new THREE.Vector3(),goal=new THREE.Vector3();
    const plane={heightAt:(x,z)=>.07*x-.16*z};
    for(let i=0;i<=100;i++){
      const turn=i/50-1;
      anim.update(dt,{mode:'drive',turn});c.group.updateMatrixWorld(true);
      for(const L of anim.feet){
        const a=(L.s>0?.28:Math.PI-.28)-turn*1.08;
        goal.set(.179*Math.cos(a),.565*c.scale+.388+.15*Math.sin(a),-.41-.089*Math.sin(a));
        point.set(0,-.072,0).applyMatrix4(c.bones[L.hand].matrixWorld);
        error=Math.max(error,point.distanceTo(goal));
      }
      anim.update(dt,{speed:1.7,grounded:true,world:plane});c.group.updateMatrixWorld(true);
      for(const L of anim.feet)if(L.planted){
        point.set(0,-.09,-.2).applyMatrix4(c.bones[L.foot].matrixWorld);
        slope=Math.max(slope,Math.abs(point.y-plane.heightAt(point.x,point.z)));
      }
    }
    c.dispose();
  }
  console.log('max wheel grip error mm',(error*1000).toFixed(2),'slope toe error mm',(slope*1000).toFixed(2));
  assert(error<.03&&slope<.01);
}
function testWorld(){
  const nodes=[],edges=[];
  for(let i=0;i<9;i++)for(let j=0;j<9;j++)nodes.push({x:i*18-72,z:j*18-72,out:[]});
  function edge(a,b){
    const A=nodes[a],B=nodes[b],id=edges.length;
    A.out.push(id);B.out.push(id);
    edges.push({id,a,b,pts:[[A.x,A.z],[(A.x+B.x)/2,(A.z+B.z)/2],[B.x,B.z]],len:18,crossing:id===0});
  }
  for(let i=0;i<81;i++){if(i%9<8)edge(i,i+1);if(i<72)edge(i,i+9);}
  let ray=1;
  const world={heightAt:(x,z)=>x>81?-2:0,waterY:0,surfaceAt:(x,z)=>x>81?'water':'grass',
    collide(p,r){if(p.x< -80+r){p.x=-80+r;return {nx:1,nz:0};}return null;},
    walks:{nodes,edges},graph:{nodes:[{x:-72,z:-63,id:0,signal:true}]},
    signalState:()=> 'red',raycast:()=>ray};
  const hooks={},log=[];
  const events={on(name,f){(hooks[name]??=[]).push(f);},emit(name,data){log.push(name);for(const f of hooks[name]??[])f(data);}};
  const input={moveX:0,moveY:0,lookX:0,lookY:0,pressed:n=>n===input.key};
  const ctx={world,input,events,settings:{season:'winter'},rng,scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),
    traffic:{bodies:[],take:v=>v,nearestEnterable:()=>car},lines:{peds:{angry:['Hey!']}}};
  const p=ctx.player=new Player(ctx),cam=ctx.followCam=new FollowCam(ctx);
  const car={pos:new THREE.Vector3(-1,0,-1),heading:0,vel:new THREE.Vector3(),speed:0,health:100,steer:0,
    spec:{width:2,length:5,height:1.6,doorL:{x:-1.42,z:0},seat:{x:-.44,y:.56,z:0}},step(){}};
  const tick=(n=1)=>{for(let j=0;j<n;j++){p.update(dt);cam.update(dt);input.key=null;assert(finite(p.pos)&&finite(ctx.camera.position));}};
  p.respawn(0,0);input.moveY=.5;tick();near(p.speed,.2);tick(30);near(p.speed,1.7);
  input.moveY=1;tick(30);near(p.speed,4.2);input.sprint=true;tick(36);near(p.speed,7.2);
  input.key='jump';tick(4);assert(p.pos.y>.2);tick(55);assert(p.grounded);
  input.moveY=0;input.sprint=false;p.respawn(0,0);p.pos.y=7;tick(80);assert(p.health<100);
  p.respawn(-79,0);input.moveX=-1;tick(30);assert(p.pos.x>=-79.65);input.moveX=0;
  p.respawn(84,0);tick();assert(p.swimming&&log.includes('splash'));
  p.respawn(0,0);cam.yaw=p.heading=0;tick(50);near(cam.back,3.4,.01);
  input.key='enter';tick(75);assert.equal(p.vehicle,car);car.speed=-23;tick(120);
  near(cam.yaw,0,.002);near(ctx.camera.fov,68,.02);near(cam.lead,7,.01);
  events.emit('crash',{vehicle:car,force:9});assert(cam.shake>0);
  input.lookX=130;tick();assert(cam.yaw>.2);input.lookX=0;tick(180);near(cam.yaw,0,.002);
  ray=.3;tick();assert(cam.arm<.3);ray=1;tick();assert(cam.arm<.4);tick(90);assert(cam.arm>.99);
  for(let i=0;i<4;i++){input.key='camera';tick(40);assert(ctx.camera.position.y>0);}
  input.key='enter';tick(60);assert(p.onFoot&&!car.occupied);
  const peds=ctx.peds=new Peds(ctx);peds.update(dt);
  assert.equal(peds.list.length,50);
  assert.equal(peds.pool.filter(s=>s.owner).length,Math.min(6,peds.list.filter(q=>q.distance<196).length));
  events.emit('settings',{key:'season',value:'summer'});
  events.emit('settings',{key:'season',value:'winter'});
  assert(peds.list.every(q=>q.look.shoes==='boots'&&q.low.look.bottom!=='shorts'));
  car.pos.set(-77,0,-72);
  const probe=new THREE.Vector3(-77,0,-69.2),forward=new THREE.Vector3(0,0,-1);
  ctx.traffic.bodies.push(car);
  assert(peds.hit(probe,forward)===car);assert.equal(car.health,98);ctx.traffic.bodies.pop();
  const q=peds.list[0];q.edge=edges[0];q.crossed=false;assert(peds.red(q,0));
  q.pos.copy(p.pos);q.pos.z-=.72;q.pause=3;
  p.heading=0;input.key='action';tick(16);assert(q.down>0&&log.includes('pedHit'));
  events.emit('ejectDriver',{x:2,z:3,heading:0});assert(peds.list.some(a=>a.angry));
  events.emit('crime',{x:2,z:3});assert(peds.list.some(a=>a.flee));
  const bird=peds.geese[0];p.respawn(bird.pos.x,bird.pos.z);peds.update(dt);
  assert(log.includes('goose')&&bird.flight>0);
  for(let i=0;i<360;i++)peds.update(dt);
  assert(!q.down);
  car.speed=7;car.pos.copy(q.pos);ctx.traffic.bodies.push(car);peds.update(dt);
  assert(q.down>0);ctx.traffic.bodies.pop();
  assert(peds.list.every(a=>finite(a.pos)));assert(peds.geese.every(a=>finite(a.pos)));
  assert(peds.fauna.mesh.instanceMatrix.array.every(Number.isFinite));
  console.log('player, camera, traffic, signals, punches, ejection, recovery,',peds.list.length,'peds,',peds.pool.length,'near slots,',peds.geese.length,'geese OK');
  peds.dispose();p.dispose();cam.dispose();assert.equal(ctx.scene.children.length,0);
}
if(!process.argv.includes('--looks-only')){
  portrait();targets();modes();
  for(const speed of [1.7,4.2,7.2]){gait(speed);gait(speed,1.5,1);gait(speed,2.05);}
  testWorld();
}
if(!process.argv.includes('--motion-only'))looks();
