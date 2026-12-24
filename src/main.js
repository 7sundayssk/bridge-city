import * as THREE from 'three';
import {loadCity,mulberry} from './core/data.js';
import {World} from './world/world.js';import {sculpt} from './world/relief.js';
import {Ground} from './world/ground.js';
import {Buildings} from './world/buildings.js';
import {Sky,Water,outskirts,buildPonds} from './world/sky.js';
import {buildBridges} from './world/bridges.js';
import {Scatter} from './world/scatter.js';
import {LANDMARKS,landmarkMaterials} from './world/landmarks.js';
import {createCarMesh,loadCars} from './vehicles/models.js';
import {Vehicle,SkidFX} from './vehicles/physics.js';import {parkRocket} from './vehicles/rocket.js';import {installRamps,Ramps} from './world/ramps.js';
import {Traffic,CARS} from './vehicles/traffic.js';
import {Player} from './people/player.js';
import {FollowCam} from './people/camera.js';
import {Peds} from './people/peds.js';
import {BECKETT} from './people/character.js';
import {AudioSys} from './game/audio.js';
import {HUD} from './game/hud.js';
import {Police} from './game/police.js';
import {Missions} from './game/missions.js';
import {Input} from './game/input.js';
import {Rivals,localLink} from './game/rivals.js';
import {Duel} from './game/duel.js';
import {showMenu} from './game/menu.js';
import {Home} from './game/home.js'; // HOUSE
import {Meewasin} from './game/meewasin.js';import {Royale} from './royale/index.js'; // ROYALE
import {Shop} from './game/shop.js';
import {PadNav} from './game/pad-nav.js';
import {buildBoutique} from './world/boutique.js';
import {PEDS,DJ} from './lines.js';
import {Net} from './net/net.js';
import {School} from './world/school.js';
import {Critters} from './game/critters.js';import {Quests} from './game/quests.js';
// graphics 2
import {Engine} from './g2/engine.js';import {U,ENV} from './g2/env.js';
import * as gTex from './g2/tex.js';import * as gMat from './g2/mat.js';import * as gSky from './g2/sky.js';import * as gGround from './g2/ground.js';import * as gArch from './g2/arch/index.js';import * as gScatter from './g2/scatter.js';import * as gWater from './g2/water.js';import * as gLights from './g2/citylights.js';import * as gFx from './g2/fx.js';import * as gClub from './g2/stores/clubhouse.js';import {library} from './g2/flora.js';import {updateProbe} from './g2/probe.js';
const Q=new URLSearchParams(location.search);const $=id=>document.getElementById(id);
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const HOME={x:-207,z:398,h:-.5},DAWN=5.7; // hour of the title picture: low sun across the river
const step=async(t,p)=>{const b=$('bar'),m=$('msg');if(b)b.style.width=p*.6+'%';if(m)m.textContent=t;await new Promise(r=>setTimeout(r,16))};
const rest=()=>new Promise(r=>setTimeout(r)); // lets the page breathe between two long jobs of the loading
class Events{constructor(){this.m={}}on(n,f){(this.m[n]??=[]).push(f);return()=>{this.m[n]=this.m[n].filter(q=>q!==f)}}emit(n,d){for(const f of this.m[n]||[])try{f(d)}catch(e){console.error('event',n,e)}}}
async function boot(){
  const saved=store.get('bridge.city.settings')||{};const mobile=/Mobi|Android|iPhone|iPad/.test(navigator.userAgent)||navigator.maxTouchPoints>1&&innerWidth<1100;
  const qm={low:'low',medium:'medium',high:'high'};const settings={season:Q.get('season')||saved.season||'summer',quality:qm[Q.get('q')||saved.quality]||(mobile?'low':await navigator.gpu?.requestAdapter().catch(()=>null)?'high':'medium'),hour:+(Q.get('hour')??saved.hour??6.6),volume:saved.volume??.7,cars:[Q.get('cars'),saved.cars].find(c=>c&&Object.hasOwn(CARS,c))||'normal',sensitivity:saved.sensitivity??1,look:null};
  await step('Unfolding the map of Saskatoon',6);
  ENV.quality={low:0,medium:1,high:2}[settings.quality];ENV.season=settings.season;
  const engine=await new Engine({quality:ENV.quality,webgl:Q.has('webgl'),fixed:Q.has('fixed')}).init();const {renderer,scene,camera}=engine;$('app').appendChild(renderer.domElement);
  // old callers (house, fight ring, duel) draw any scene through here
  const post={on:true,get info(){return engine.info},render:(s,c,n,look)=>engine.render(s,c,ctx.dt||.016,look)};
  await step('Unpacking brick, stone and asphalt',10);await Promise.all([gTex.loadTextures?.(ENV.quality),loadCars('assets/cars/')]);gMat.materials?.();
  const city=await loadCity();await step(`Surveying ${city.nodes.length.toLocaleString()} intersections`,16);city.sculpted=true;sculpt(city);await rest();const world=new World(city);world.makeMinimap();installRamps(world);/* RAMPS */
  Home.clearLot(world); // HOUSE
  const ctx=window.__game={THREE,engine,post,scene,camera,renderer,world,events:new Events(),rng:mulberry(306),settings,time:0,night:0,hour:settings.hour,timeOfDay:settings.hour,lines:{peds:PEDS,dj:DJ},paused:false,menuOpen:false};
  let vis={};const soft=(n,f,d)=>{try{return f()}catch(e){console.error('g2 '+n,e);return d}};const idle=()=>({group:new THREE.Group(),fill(){},nearSigns(){},update(){},stream(){},wet(){},link(){},dispose(){},todo:0});
  const buildVisuals=async()=>{
    for(const o of vis.objs||[])scene.remove(o);vis.buildings?.dispose();vis.ground?.dispose();vis.shop?.userData.dispose();vis.water?.dispose?.();vis.club?.userData.dispose?.();vis.scatter?.dispose?.();vis.lights?.dispose?.();vis.fx?.dispose?.();if(vis.sky?.dispose)vis.sky.dispose();else if(vis.sky){scene.remove(vis.sky.sun,vis.sky.sun.target,vis.sky.hemi,vis.sky.dome)}
    world.props.length=0;world.pgrid.m.clear();for(const b of city.bld)b.hero=false;world.broken=[];
    ENV.season=settings.season;U.snow.value=settings.season==='winter'?1:0;const opt={season:settings.season,quality:settings.quality,q:ENV.quality,renderer,engine};
    await step('Hanging the prairie sky',24);const sky=new(gSky.Sky||Sky)(scene,renderer,opt,engine);sky.set(settings.hour);const water=soft('water',()=>new(gWater.Water||Water)(world,sky,opt),{mesh:new THREE.Group(),update(){}});
    await step(`Paving ${Math.round(world.streets.reduce((s,e)=>s+e.len,0)/1000)} km of streets`,32);await engine.idle();const ground=soft('ground',()=>new(gGround.Ground||Ground)(world,opt),idle());
    await step(`Raising ${city.bld.length.toLocaleString()} buildings`,46);const hero=new Set(LANDMARKS.flatMap(l=>l.osm));const buildings=soft('buildings',()=>new(gArch.Buildings||Buildings)(world,opt,hero),idle());buildings.link(sky.u);
    await step('Laying stone at the Bessborough',58);const marks=new THREE.Group();marks.name='landmarks';for(const l of LANDMARKS){try{const g=l.build({season:settings.season,THREE});let y=1e9,n=0,s=0;const b=city.bld.find(b=>l.osm.includes(b.id));if(b){y=b.y0}else y=world.terrain(l.x,l.z);g.position.y=y;g.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true}o.updateMatrix();o.matrixAutoUpdate=false});marks.add(g)}catch(e){console.error('landmark',l.key,e)}}
    await step('Spanning the river',66);const bridges=buildBridges(world,opt);
    await step('Planting the boulevard elms',72);soft('plants',()=>library(settings.season,ENV.quality));await rest();const scatter=soft('scatter',()=>new(gScatter.Scatter||Scatter)(world,opt),idle());await rest();const out=(gWater.outskirts||outskirts)(world,settings.season);
    const far=marks.children.map(g=>{const b=new THREE.Box3().setFromObject(g),c=b.getCenter(new THREE.Vector3());return[g,c.x,c.z]});
    await rest();const shop=buildBoutique(world);await rest();const club=gClub.buildClubhouse?soft('club',()=>gClub.buildClubhouse(world)):null;const lights=gLights.CityLights?soft('lights',()=>new gLights.CityLights(world,scene,opt)):null;await rest();const fx=gFx.FX?soft('fx',()=>new gFx.FX(world,scene,opt)):null;const objs=[shop,...club?[club]:[],ground.group,buildings.group,marks,bridges,scatter.group,water.mesh,out,(gWater.buildPonds||buildPonds)(world,settings.season)];scene.add(...objs);vis={shop,club,lights,fx,sky,water,ground,buildings,marks,scatter,objs,far};ctx.vis=vis;
  };
  await buildVisuals();
  const setHour=h=>{ctx.hour=ctx.timeOfDay=settings.hour=(h+24)%24;vis.sky.set(ctx.hour);ctx.night=vis.sky.night;vis.buildings.update(ctx.night);vis.shop?.userData.night(ctx.night);vis.club?.userData.night?.(ctx.night);for(const m of landmarkMaterials)if(m.userData.nightGlow)m.emissiveIntensity=ctx.night*1.1};world.setTime=setHour;world.setSeason=async s=>{if(s===settings.season)return;settings.season=s;store.set('bridge.city.settings',{...settings,look:undefined});$('load').hidden=false;ctx.busy=true;await buildVisuals();setHour(ctx.hour);settle(ctx.player.pos.x,ctx.player.pos.z);$('load').hidden=true;ctx.busy=false};
  const settle=ctx.settle=(x,z)=>{vis.ground.update(x,z,30);vis.scatter.fill(x,z);vis.scatter.nearSigns(x,z);do vis.buildings.stream(x,z,9);while(vis.buildings.todo)};
  ctx.cab=(x,z)=>{const e=world.nearestEdge(x,z);let c=[x,z];if(e){let a=0;const p=e.edge.pts;{let L=0;for(let i=1;i<p.length;i++)L+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);const m=Math.min(L/2,26);e.t=Math.max(m,Math.min(L-m,e.t))}for(let i=1;i<p.length;i++){const L=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);if(a+L>=e.t||i===p.length-1){const f=Math.min(1,(e.t-a)/(L||1)),dx=(p[i][0]-p[i-1][0])/(L||1),dz=(p[i][1]-p[i-1][1])/(L||1),o=e.edge.half+1.4;c=[p[i-1][0]+(p[i][0]-p[i-1][0])*f-dz*o,p[i-1][1]+(p[i][1]-p[i-1][1])*f+dx*o];break}a+=L}}
    // step out on the curb, never on the road or inside something
    {const free=(x,z)=>{const k=world.surfaceAt(x,z);if(k==='road'||k==='water'||k==='lane')return false;for(const[u,v]of[[3,0],[-3,0],[0,3],[0,-3]])if(world.surfaceAt(x+u,z+v)==='road')return false;const y=world.heightAt(x,z);return!world.collide({x,y,z},.6,y)};let hit=free(...c);for(let r=2;r<=70&&!hit;r+=2)for(let a=0;a<20&&!hit;a++){const x=c[0]+Math.cos(a*.31416)*r,z=c[1]+Math.sin(a*.31416)*r;if(free(x,z)){c=[x,z];hit=true}}}
    const hp=ctx.player.health;ctx.player.respawn(...c);ctx.player.health=hp;settle(...c);const t=ctx.truck,q=world.nearestEdge(...c);if(t&&q){const s=q.edge.pts,k=Math.min(s.length-1,1),h=Math.atan2(s[k][0]-s[0][0],-(s[k][1]-s[0][1]));let L=0,m=[c[0],c[1]];const T=Math.max(6,Math.min(q.edge.len-6,q.t+9));for(let i=1;i<s.length;i++){const l=Math.hypot(s[i][0]-s[i-1][0],s[i][1]-s[i-1][1]);if(L+l>=T){const f=(T-L)/l,dx=(s[i][0]-s[i-1][0])/l,dz=(s[i][1]-s[i-1][1])/l,o=Math.max(1.6,q.edge.half-1.3);m=[s[i-1][0]+dx*l*f-dz*o,s[i-1][1]+dz*l*f+dx*o,Math.atan2(dx,-dz)];break}L+=l}if(t!==ctx.player.vehicle&&!t.wrecked){t.pos.set(m[0],world.heightAt(m[0],m[1]),m[1]);t.heading=m[2]??h;t.speed=0;t.vel.set(0,0,0);t._prev?.copy(t.pos);t._angle=t.heading;t._ground?.();t.grounded=true;t.render?.()}}
    ctx.followCam.started=false;ctx.hud?.toast(world.streetName(...c)||world.placeName(...c),'The cab dropped you off. Your ride came along.')};
  setHour(settings.hour);
  await step('Waking up the locals',80);
  const lk=store.get('bridge.city.look.2');settings.look={...BECKETT};
  ctx.input=new Input(ctx,renderer.domElement);ctx.player=new Player(ctx);
  const home=world.nearestEdge(HOME.x,HOME.z);const pickP=(()=>{const e=home.edge,p=e.pts;let acc=0;for(let i=1;i<p.length;i++){const L=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);if(acc+L>=home.t){const dx=(p[i][0]-p[i-1][0])/L,dz=(p[i][1]-p[i-1][1])/L,f=home.t-acc;return{x:p[i-1][0]+dx*f,z:p[i-1][1]+dz*f,dx,dz,half:e.half}}acc+=L}return{x:HOME.x,z:HOME.z,dx:0,dz:1,half:6}})();
  const side=(HOME.x-pickP.x)*-pickP.dz+(HOME.z-pickP.z)*pickP.dx>0?1:-1;const at=(o,a=0)=>[pickP.x-pickP.dz*o*side+pickP.dx*a,pickP.z+pickP.dx*o*side+pickP.dz*a];ctx.curb=(o,a)=>at(pickP.half+o,a);ctx.curbHeading=Math.atan2(pickP.dx,-pickP.dz);
  const dr=vis.shop?.userData.door;const spawn=ctx.spawnPoint=dr?[dr[0],dr[1]]:at(pickP.half+1.7);ctx.player.respawn(...spawn);ctx.player.heading=dr?dr[2]:0;
  ctx.followCam=ctx.cam=new FollowCam(ctx);ctx.vehicles=[];
  await step('Starting the block heaters',86);
  ctx.traffic=new Traffic(ctx);const truck=ctx.truck=new Vehicle(ctx,createCarMesh('pickup','#7d1f1c'),'pickup',...at(pickP.half-1.25,-6.5),Math.atan2(pickP.dx,-pickP.dz));scene.add(truck.mesh);ctx.traffic.bodies?.push?.(truck);ctx.truckOwned=true;
  const rocket=ctx.rocket=parkRocket(ctx,spawn,ctx.player.heading,Math.atan2(pickP.dx,-pickP.dz)); // SUPERBIKE
  ctx.peds=new Peds(ctx);await step('Tuning the radio',92);
  ctx.audio=new AudioSys(ctx);ctx.police=new Police(ctx);ctx.hud=new HUD(ctx);ctx.missions=new Missions(ctx);ctx.shop=new Shop(ctx);ctx.padNav=new PadNav(ctx);ctx.skid=new SkidFX(ctx);ctx.net=new Net(ctx);ctx.rivals=new Rivals(ctx);ctx.duel=new Duel(ctx);if(Q.get('lobby')==='local')localLink(ctx.rivals);else ctx.rivals.borrow(ctx.net);
  ctx.ramps=new Ramps(ctx);/* RAMPS */ctx.school=new School(ctx);ctx.critters=new Critters(ctx);ctx.quests=new Quests(ctx); // BECKETT'S LIST
  ctx.home=new Home(ctx); // HOUSE
  ctx.meewasin=new Meewasin(ctx);ctx.royale=new Royale(ctx); // ROYALE
  const head=new THREE.SpotLight(0xfff0d2,0,70,.52,.55,1.1);head.target.position.set(0,0,-20);scene.add(head,head.target);
  await step('Painting your block',96);{const{x,z}=ctx.player.pos;vis.ground.update(x,z,30);await rest();vis.scatter.fill(x,z);vis.scatter.nearSigns(x,z);do{await rest();vis.buildings.stream(x,z,9)}while(vis.buildings.todo);updateProbe(ctx,ctx.player.pos,0)} // settle(), in pieces, and one look at the parked cars for the reflections
  // --- events
  const ev=ctx.events;let ko=null;
  ev.on('settings',s=>{store.set('bridge.city.settings',{...settings,look:undefined})});
  ev.on('outfit',()=>{if(!ctx.menuOpen&&!ctx.player.mauled)ctx.menu=showMenu(ctx,{wardrobe:true,onLook:l=>ctx.player.setLook(l),onStart:l=>ctx.player.setLook(l)})});
  const down=(kind,wait,place)=>{if(ko)return;ko={kind,t:wait,place}};
  ev.on('knockout',()=>down('knockout',ctx.net.on?14:4.2,[470,-560]));ctx.revive=()=>{if(ko?.kind!=='knockout')return false;ko=null;ctx.player.health=50;return true};ev.on('booked',()=>down('booked',4.2,ctx.spawnPoint));
  let intro=0;ev.on('creator',e=>{ctx.creating=e.open;if(intro)setHour(e.open?intro:DAWN)});
  // --- loop
  let last=performance.now(),fps=60,acc=0;const cine={t:0};const lookAt=new THREE.Vector3();ctx.free=Q.get('cam')?.split(',').map(Number);
  const loop=ctx.tick=(now,forced)=>{
    const free=ctx.free;let dt=forced||Math.min(.05,(now-last)/1000);ctx.dt=dt;const raw=(now-last)/1000;last=now;if(ctx.busy)return;ctx.realTime=(ctx.realTime||0)+dt;
    ctx.rivals.update(dt);if(ctx.duel.active){ctx.net.before(dt);ctx.duel.frame(dt);ctx.net.after(dt);ctx.audio.update(dt);return}
    if(ko){ko.t-=dt;if(!ctx.net.on)dt*=.35;if(ko.t<=0){const k=ko;ko=null;const e=world.nearestEdge(...k.place);const c=k.place;ctx.player.respawn(c[0],c[1]);ctx.critters.swarm.respawned();ctx.police.clear?.();settle(c[0],c[1])}}
    const R=ctx.royale.active,live=!R&&!ctx.paused&&!ctx.menuOpen;
    if(R){ctx.time+=dt;world.time=ctx.time;ctx.royale.tick(dt)}else{ // ROYALE
    ctx.input.update(dt);ctx.padNav.update(dt);ctx.net.before(dt);
    if(ctx.home.inside){ctx.home.tick(now,forced);ctx.net.after(dt);ctx.audio.update(dt);return} // HOUSE
    if(ctx.meewasin.inside){ctx.net.after(dt);return}
    if(live){
      ctx.time+=dt;world.time=ctx.time;acc+=dt;if(acc>1){setHour(ctx.net.hour??ctx.hour+acc/75);acc=0}
      const v=ctx.player.vehicle;if(v)world.breakVel=v.vel;
      ctx.player.update(dt);rocket.tick(dt);ctx.traffic.update(dt);
      if(ctx.truck!==ctx.player.vehicle&&!ctx.traffic.cars?.includes?.(ctx.truck)&&!ctx.traffic.parked?.includes?.(ctx.truck)&&Math.abs(ctx.truck.speed)>.02)ctx.truck.step(dt,{throttle:0,steer:0,handbrake:true});
      ctx.peds.update(dt);ctx.critters.update(dt);ctx.quests.update(dt);ctx.school.update(dt);ctx.police.update(dt);if(!ctx.net.quest.q)ctx.missions.update(dt);ctx.home.update(dt)/* HOUSE */;ctx.meewasin.update();ctx.skid.update(dt);ctx.followCam.update(dt);ctx.duel.update(dt);
    }else if(ctx.menuOpen){ctx.time+=dt*.6;world.time=ctx.time;cine.t+=dt;ctx.traffic.update(dt);ctx.peds.update(dt);
      for(const q of ctx.peds.list){const o=q.char?.group||q.low?.group;if(o&&ctx.creating&&Math.hypot(q.pos.x-ctx.player.pos.x,q.pos.z-ctx.player.pos.z)<6)o.visible=false}
      if(ctx.creating){const p=ctx.player,h=p.heading;const a=h-.2+Math.sin(cine.t*.25)*.2;const w=innerWidth>innerHeight*1.1;const D=2.55;camera.fov=42;camera.updateProjectionMatrix();const cx=p.pos.x+Math.sin(a)*D,cz=p.pos.z-Math.cos(a)*D;camera.position.lerp(lookAt.set(cx,p.pos.y+1.35,cz),camera.position.distanceTo(lookAt)>40?1:1-Math.exp(-dt*5));const rx=Math.cos(a),rz=Math.sin(a);const o=w?-.55:0;lookAt.set(p.pos.x+rx*o,p.pos.y+(w?.98:.72),p.pos.z+rz*o);camera.lookAt(lookAt);p.anim.update(dt,{mode:'foot',speed:0,vy:0,grounded:true,turn:0})}
      else{const s=Math.sin(cine.t*.045-.35),wide=innerWidth>innerHeight,x=452+18*s,z=392+92*s,dx=190-x,dz=405-z,o=(wide?72:0)/Math.hypot(dx,dz);camera.fov=wide?44:60;camera.updateProjectionMatrix();camera.position.set(x,21+7*Math.cos(cine.t*.06),z);camera.lookAt(190+dz*o,wide?38:-6,405-dx*o)}}
    ctx.net.after(dt)}
    if(free){camera.position.set(free[0],free[1],free[2]);camera.lookAt(free[3],free[4],free[5]);camera.fov=free[6]||55;camera.updateProjectionMatrix()}
    const p=free?{x:free[0],y:world.terrain(free[0],free[2]),z:free[2]}:R?ctx.royale.focus:ctx.menuOpen&&!ctx.creating?camera.position:(ctx.player.vehicle?.pos||ctx.player.pos);const T=ctx.time;
    vis.ground.update(p.x,p.z,1);vis.buildings.stream(p.x,p.z,1);for(const f of vis.far)f[0].visible=Math.hypot(f[1]-p.x,f[2]-p.z)<4800;vis.scatter.update(p,dt,ctx.night,T);vis.water.update(T);vis.sky.update(p,T);
    const v=ctx.player.vehicle;head.intensity=v&&ctx.night>.25?260*ctx.night:0;if(head.intensity){const s=Math.sin(v.heading),c=Math.cos(v.heading);head.position.set(v.pos.x+s*2,v.pos.y+.95,v.pos.z-c*2);head.target.position.set(v.pos.x+s*24,v.pos.y-.4,v.pos.z-c*24)}v?.mesh?.userData?.setHeadlights?.(ctx.night>.25);vis.shop?.userData.update(ctx,dt,head);vis.club?.userData.update?.(ctx,dt,head);U.time.value=T;vis.lights?.update(camera,dt);vis.fx?.update(dt,camera);updateProbe(ctx,p,dt);
    ctx.audio.update(dt);if(!R)ctx.hud.update(dt);
    vis.ground.wet(ctx.hour,ctx.night);engine.main.speedFx.value=v&&live?Math.min(1,Math.max(0,(Math.abs(v.speed)-8)/30)):0;engine.render(scene,camera,forced||Math.min(.25,raw));
    fps+=(1/Math.max(raw,.001)-fps)*.05;ctx.fps=fps;
  };
  await step('Painting the city. Only the first visit is slow.',96);
  if(Q.has('auto')||ctx.free){ctx.player.setLook({...BECKETT,...(lk||{}),faceImage:null})}else{if(!Q.has('hour')){intro=ctx.hour;setHour(DAWN)}
    const title=()=>{ctx.menu=showMenu(ctx,{onLook:l=>ctx.player.setLook(l),onRoyale:l=>ctx.royale.open(l,{onExit:title}),onStart:l=>{if(intro)setHour(intro);intro=0;ctx.player.setLook(l);ctx.audio.start?.();camera.fov=58;ctx.followCam.started=false}})};title();
    const code=Q.get('royale');if(code!==null){ctx.menu.close();ctx.royale.open(ctx.menu.look,{onExit:title,code:code.toUpperCase()})}} // ROYALE
  ctx.home.onMenu(ctx.menu);if(Q.has('hangout')){ctx.menu?.start();ctx.home.enter()} // HOUSE
  if(!Q.has('manual'))await engine.prepare(()=>loop(performance.now()),(n,all)=>$('bar').style.width=58+n/Math.max(all,180)*42+'%');
  $('load').hidden=true;if(Q.has('manual'))ctx.ready=true;else renderer.setAnimationLoop(t=>loop(t));ctx.ready=true;
}
boot().catch(e=>{console.error(e);const m=$('msg');if(m)m.textContent='Could not start: '+e.message});
