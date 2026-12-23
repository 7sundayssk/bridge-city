import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as THREE from 'three'
import {AudioSys} from '../src/game/audio.js'
import {Input} from '../src/game/input.js'
import {Missions} from '../src/game/missions.js'
import jobs,{PLACES} from '../src/game/missions-data.js'
import {HUD} from '../src/game/hud.js'
import {showMenu} from '../src/game/menu.js'
import {Police} from '../src/game/police.js'
import {route,sample} from '../src/game/roads.js'

const memory=new Map()
globalThis.location={search:'',href:'http://localhost/',origin:'http://localhost'}
globalThis.localStorage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)}
function events(){
  const bus=new Map()
  return {on(name,fn){if(!bus.has(name))bus.set(name,[]);bus.get(name).push(fn)},
    emit(name,data){for(const cb of bus.get(name)??[]) cb(data)}}
}
function grid(){
  const nodes=[],edges=[]
  function link(a,b,reverse=true,bridge=false){
    const p=nodes[a],q=nodes[b],id=edges.length
    const edge={a,b,id,pts:[[p.x,p.z],[q.x,q.z]],len:Math.hypot(q.x-p.x,q.z-p.z),rev:reverse?id+1:-1,bridge,half:6,lanes:1,speed:15}
    edges.push(edge);p.out.push(id);q.inc.push(id)
    if(reverse){link(b,a,false,bridge);edges[id+1].rev=id}
  }
  for(let j=0;j<5;j++)for(let i=0;i<5;i++) {
    const n=nodes.length
    nodes.push({id:n,x:(i-2)*100,z:(j-2)*100,y:0,out:[],inc:[]})
    if(i)link(n-1,n,n!==1,n===13)
    if(j)link(n-5,n)
  }
  return {graph:{nodes,edges},bounds:{minX:-200,maxX:200,minZ:-200,maxZ:200},pois:[],
    heightAt:()=>0,surfaceAt:()=> 'road',collide:()=>null,raycast:()=>1,streetName:()=> 'Main',placeName:()=> 'Test',
    nearestEdge(x,z){
      let best
      for(const edge of edges){
        const a=nodes[edge.a],b=nodes[edge.b]
        const t=Math.max(0,Math.min(edge.len,((x-a.x)*(b.x-a.x)+(z-a.z)*(b.z-a.z))/edge.len))
        const p=sample(edge,t),dist=Math.hypot(x-p.x,z-p.z)
        if(!best||best.dist>dist)best={edge,t,dist}
      }
      return best
    }}
}
function context(world=grid()){
  const ctx={THREE,scene:new THREE.Scene(),world,traffic:{bodies:[]},settings:{season:'summer'},events:events(),time:0,night:0,rng:()=>.37,
    player:{pos:new THREE.Vector3(),vel:new THREE.Vector3(),heading:0,health:100,stamina:100,onFoot:true}}
  ctx.input=new Input(ctx);ctx.hud=new HUD(ctx);ctx.police=new Police(ctx);ctx.missions=new Missions(ctx);ctx.audio=new AudioSys(ctx)
  return ctx
}
const c=context(), {input,police,player,hud,audio,world}=c
const a={x:-180,z:-200},b={x:-120,z:-200}
assert.equal(route(world,a,b).length,2)
assert.ok(route(world,b,a).length>=5,'one-way detour')
input.down('w','forward');input.down('e','enter');input.up('e');input.update()
assert.equal(input.moveY,1);assert.ok(input.pressed('enter'));input.update();assert.ok(!input.enter)
input.reset()
hud.setWaypoint(190,190);assert.ok(hud.route.length>1);hud.update(.01)
hud.open('map');assert.ok(c.paused);hud.open('play');assert.ok(!c.paused)
const screen=showMenu(c,{onStart:look=>assert.equal(look.name,'Beckett')});screen.start()
c.events.emit('pedHit',{byPlayer:false});assert.equal(police.level,0)
c.events.emit('pedHit',{byPlayer:true});assert.equal(police.level,1);c.events.emit('pedHit',{byPlayer:true});assert.equal(police.level,2)
c.events.emit('crime',{severity:4});assert.equal(police.level,5)
police.update(.05)
assert.ok(police.units.some(u=>u.block),'bridge roadblock')
for(let i=0;i<150;i++)police.update(.05)
for(const u of police.units)assert.ok(Number.isFinite(u.car.pos.x+u.car.pos.z+u.car.heading))
world.raycast=()=>.3
player.pos.set(195,0,195)
for(let i=0;i<1000;i++)police.update(.05)
assert.equal(police.level,0);assert.equal(c.traffic.bodies.length,0)
player.pos.set(0,0,0);world.raycast=()=>1
police.crime(1);assert.ok(police.spawn({x:0,z:45},0));player.pos.z=42
let arrests=0;c.events.on('booked',()=>arrests++)
for(let i=0;i<49;i++)police.update(.05)
assert.equal(arrests,0)
for(let i=0;i<3;i++)police.update(.05)
assert.equal(arrests,1)
console.log('A*, input, pause, police search, roadblock, escape and 2.5 s arrest passed')

let city
const baked=new URL('../data/city.bin.gz',import.meta.url)
if(existsSync(baked)){
  const {decodeFile}=await import('../src/core/data.js'),{World}=await import('../src/world/world.js')
  city=new World(decodeFile(gunzipSync(readFileSync(baked))))
}
const game=context(city??grid()),m=game.missions
assert.equal(jobs.filter(j=>j.side).length,8);assert.equal(jobs.length,16)
assert.ok(Math.abs(PLACES.home.x+223.46)<1)
const played=j=>j.id==='birds'||j.steps.some(s=>s.type==='quest')
let routes=0,steps=0,done=0
game.events.on('missionDone',()=>done++)
const vehicle={pos:game.player.pos,speed:18,heading:0,kind:'taxi',engineOn:true}
game.player.vehicle=vehicle
game.events.emit('crash',{force:18,vehicle,other:{pos:new THREE.Vector3()}})
assert.equal(game.police.level,1);game.police.clear()
function teleport(p) {game.player.pos.set(p.x,game.world.heightAt(p.x,p.z,1e4),p.z)}
m.start('race');m.remaining=.02;m.update(.05)
assert.ok(m.failed);assert.ok(m.retry());m.finish()
for(const job of jobs){if(played(job))continue; // played by bots in tools/critters.mjs job and tools/quests.mjs
  teleport(m.places[job.start])
  assert.ok(m.start(job.id))
  let ticks=0,prev=null
  while(m.active && ++ticks<6000){
    const s=m.step
    if(s!==prev){
      steps++;prev=s
      if(city && m.target && Math.hypot(game.player.pos.x-m.target.x,game.player.pos.z-m.target.z)>20){
        assert.ok(game.hud.route.length>0,job.name+' missing route');routes++
      }
    }
    if(s.type==='evade')game.police.clear()
    else if(s.type==='follow')teleport(m.lead.position)
    else {
      if(city && m.target===m.places.university)assert.ok(m.marker.position.y>10)
      teleport(m.target)
    }
    game.input.down('G','interact');game.input.up('G');game.input.update(.05)
    m.update(.05);game.hud.update(.05)
    assert.ok(Number.isFinite(m.marker.position.x+m.marker.position.y))
  }
  assert.ok(!m.failed && !m.active,job.name+' stalled')
}
assert.equal(done,12);assert.equal(m.cash,jobs.filter(j=>!played(j)).reduce((sum,j)=>sum+j.reward,0))
assert.equal(new Missions(game).cash,m.cash)
console.log(done,'jobs,',steps,'steps,',routes,'nontrivial initial city routes, $'+m.cash,'saved, timeout/retry passed')

// Web Audio stub rejects nonfinite parameters, invalid ramps and negative timing.
let notes=0,noises=0
const finite=n=>assert.ok(Number.isFinite(n))
class Param {
  value=0
  setTargetAtTime(v,t,k){finite(v);finite(t);assert.ok(k>0);this.value=v}
  setValueAtTime(v,t){finite(v);finite(t);this.value=v}
  exponentialRampToValueAtTime(v,t){assert.ok(v>0);this.setValueAtTime(v,t)}
  linearRampToValueAtTime(v,t){this.setValueAtTime(v,t)}
}
class Node {
  constructor(){for(const k of ['gain','frequency','Q','pan','threshold','knee','ratio','attack','release'])this[k]=new Param()}
  connect(dest){assert.ok(dest);return dest}
  start(t=0){finite(t);assert.ok(t>=0)}
  stop(t){finite(t)}
  setPeriodicWave(w){assert.ok(w)}
}
class AC {
  currentTime=0;sampleRate=8000;state='running';destination=new Node()
  createGain(){return new Node()}
  createStereoPanner(){return new Node()}
  createBufferSource(){noises++;return new Node()}
  createOscillator(){notes++;return new Node()}
  createBiquadFilter(){return new Node()}
  createConvolver(){return new Node()}
  createDynamicsCompressor(){return new Node()}
  createBuffer(n,len){const data=Array.from({length:n},()=>new Float32Array(len));return {getChannelData:i=>data[i]}}
  createPeriodicWave(real,imag){assert.equal(real.length,imag.length);return real}
  close(){}
}
globalThis.AudioContext=AC
assert.ok(!audio.ac);audio.start()
player.vehicle={...vehicle,pos:player.pos,skid:new Float32Array([.5,.4,.1,.1])}
const names=[]
c.events.on('radio',({station})=>names.push(station))
for(let j=0;j<5;j++){
  audio.radio.next()
  const start=audio.ac.currentTime, before=notes,beats=noises
  let last=-1
  for(let i=0;i<4400;i++){
    audio.ac.currentTime+=.05;audio.update(.05)
    if(audio.radio.step<last)break
    last=audio.radio.step
  }
  const length=audio.ac.currentTime-start
  assert.ok(length>90 && length<210);assert.ok(notes-before>400&&noises-beats>100)
  console.log(audio.radio.station,length.toFixed(1)+'s',notes-before,'notes',noises-beats,'noise hits')
}
audio.radio.next();assert.equal(audio.radio.station,'Off');assert.equal(new Set(names).size,6)
for(const type of ['pickup','sedan','hatch','suv','van','taxi','police','bus','muscle','sport','semi']){
  for(let i=0;i<60;i++){audio.ac.currentTime+=.2;audio.engine(i,.9,type,true);assert.ok(audio.rpm>0)}
}
for(const force of [3,9,19])audio.crash(force)
audio.footstep('water');audio.goose();audio.horn();audio.door();audio.siren({x:0,z:5},true)
audio.mute();assert.equal(audio.master.gain.value,0);audio.mute(false);audio.setVolume(.35)
assert.equal(audio.master.gain.value,.35)
audio.dispose()

// Minimal DOM for markup, form callbacks and map/touch pointer events. No browser needed.
const noop=()=>{}
const drawing=new Proxy({measureText:text=>({width:text.length*7})},{get:(obj,k)=>obj[k]??noop})
class Element {
  constructor(tag){
    this.tag=tag;this.children=[];this.dataset={};this.style={};this.className=''
    this.clientWidth=700;this.clientHeight=480;this.textContent='';this.hidden=false
    this.addEventListener=this.removeEventListener=this.remove=this.setPointerCapture=noop
  }
  getContext(){return drawing}
  toDataURL(){return 'data:image/jpeg;base64,AA=='}
  get classList(){
    const classes=new Set(this.className.split(' '))
    classes.toggle=(k,on)=>{if(on)classes.add(k);else classes.delete(k);this.className=[...classes].join(' ')}
    return classes
  }
  get firstElementChild(){return this.children[0]}
  add(el){this.append(el)}
  append(...els){this.children.push(...els)}
  set innerHTML(markup){
    const stack=[this]
    for(const [,end,tag,attrs] of markup.replace(/<style>.*?<\/style>/gs,'').matchAll(/<(\/?)(\w+)([^>]*)>/g)){
      if(end){stack.pop();continue}
      const n=new Element(tag)
      stack.at(-1).append(n)
      for(const [,key,val] of attrs.matchAll(/([\w-]+)(?:="([^"]*)")?/g)){
        if(key.startsWith('data-'))n.dataset[key.slice(5)]=val
        else n[key==='class'?'className':key]=val??true
      }
      if(!['input','br'].includes(tag))stack.push(n)
    }
  }
  matches(s){
    if(s.startsWith('.'))return this.classList.has(s.slice(1))
    if(s.startsWith('[')){
      const [k,v]=s.slice(1,-1).split('=')
      const actual=k==='class'?this.className:k.startsWith('data-')?this.dataset[k.slice(5)]:this[k]
      return v?actual===v:!!actual
    }
    return this.tag===s
  }
  querySelectorAll(s){
    const [head,...tail]=s.trim().split(' ')
    const result=[]
    for(const n of this.children){
      if(n.matches(head)){
        if(tail.length)result.push(...n.querySelectorAll(tail.join(' ')))
        else result.push(n)
      }
      result.push(...n.querySelectorAll(s))
    }
    return result
  }
  querySelector(s){
    for(const q of s.split(',')){
      const match=this.querySelectorAll(q)[0]
      if(match)return match
    }
    return null
  }
}
globalThis.window=new Element('window')
globalThis.document=new Element('document')
document.body=new Element('body');document.createElement=tag=>new Element(tag)
globalThis.Option=class extends Element {constructor(text,value){super('option');this.value=value}}
globalThis.Image=class {width=640;height=480;async decode(){}}
const uiCtx={world:grid(),events:events(),player:{...player,vehicle:null},settings:{season:'summer'},renderer:{domElement:new Element('canvas')}}
uiCtx.input=new Input(uiCtx)
const ui=uiCtx.hud=new HUD(uiCtx)
ui.update(.05)
uiCtx.events.emit('knockout')
assert.equal(ui.$('.cinema .tag').textContent,'Patched up at City Hospital')
ui.open('map')
const pointer={pointerId:5,clientX:405,clientY:260,offsetX:405,offsetY:260}
ui.ui.bigmap.onpointerdown(pointer);ui.ui.bigmap.onpointerup(pointer)
assert.equal(ui.waypoint.source,'user')
ui.open('pause')
const season=ui.$('[name=season]')
let changed=false
uiCtx.world.setSeason=s=>{changed=uiCtx.settings.season!==s}
season.value='winter';season.oninput()
assert.ok(changed);assert.equal(uiCtx.settings.season,'winter')
ui.open('play')
const stick=ui.$('[data-control=stick]')
stick.onpointerdown({...pointer,preventDefault:noop});stick.onpointermove({...pointer,clientY:210})
uiCtx.input.update();assert.equal(uiCtx.input.moveY,1)
stick.onpointerup(pointer);uiCtx.input.update();assert.equal(uiCtx.input.moveY,0)
let preview,finalLook
const menu=showMenu(uiCtx,{onLook:l=>preview=l,onStart:l=>finalLook=l})
const find=q=>menu.element.querySelector(q)
find('.custom').onclick()
const name=find('[name=name]');name.value='Carter';name.oninput()
const top=find('[name=top]');top.value='parka';top.oninput();assert.equal(preview.top,'parka')
const file=find('[type=file]');file.files=[new Blob(['camera stub'])];await file.onchange()
find('.rotate').value='45';find('.rotate').oninput()
find('.zoomphoto').value='1.8';find('.zoomphoto').oninput()
find('.use').onclick()
assert.equal(preview.faceImage.width,384)
find('.accept').onclick()
assert.equal(finalLook.top,'parka');assert.ok(!uiCtx.menuOpen)
assert.match(JSON.parse(memory.get('bridge.city.look.2')).faceImage,/^data:image\//)
ui.dispose()
console.log('HUD, map click, season switch, touch stick, creator preview and device-local crop passed')
const pads=[{connected:true,axes:[.75,-1,1,-.5],buttons:Array.from({length:18},()=>({pressed:false,value:0}))}]
Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>pads})
pads[0].buttons[9].pressed=true
input.update();assert.ok(input.pressed('pause'))
input.setBlocked(true);input.update()
assert.ok(!input.pressed('pause'),'held Start must not toggle the pause screen repeatedly')
pads[0].buttons[9].pressed=false
input.setBlocked(false);input.update()
assert.ok(input.moveX>.5 && input.moveY===1 && input.lookX>0 && input.lookY<0)
pads[0].buttons[0].pressed=true;input.update();assert.ok(input.handbrake&&input.pressed('jump'))
pads[0].buttons[8].pressed=true;input.update();assert.ok(input.pressed('map')&&!input.pressed('phone'),'View opens the map')
pads[0].buttons[8].pressed=false;input.update()
console.log('Gamepad axes, held Start debounce and jump/handbrake passed')

let stopped=0
const camera={getTracks:()=>[{stop(){stopped++}}]}
Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async constraints=>{
  assert.equal(constraints.audio,false);return camera
}}})
memory.delete('bridge.city.look.1')
const cm=showMenu(uiCtx,{onLook:l=>preview=l,onStart:l=>finalLook=l})
const get=q=>cm.element.querySelector(q)
get('.custom').onclick()
Object.assign(get('video'),{videoWidth:720,videoHeight:480,play:async()=>{}})
await get('.camera').onclick()
get('.use').onclick()
assert.equal(stopped,1)
get('.use').onclick()
get('.accept').onclick()
assert.equal(finalLook.faceImage.width,384)
assert.equal(stopped,1)
globalThis.localStorage={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}}
const offline=showMenu(uiCtx,{onStart:look=>assert.ok(look.name)})
offline.start()
const guarded=new Missions(game)
assert.doesNotThrow(()=>guarded.save())
console.log('Camera track release and denied storage passed')
