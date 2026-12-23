// neutral outdoor studio used by tools/view.mjs: sky, sun with shadows, ground, GTAO + TAA + bloom. Real game lighting is close to this.
import * as THREE from 'three/webgpu';import {pass,mrt,output,normalView,velocity,vec3,vec4,mix,positionWorld,mx_noise_float,float} from 'three/tsl';
import {ao} from 'three/addons/tsl/display/GTAONode.js';import {traa} from 'three/addons/tsl/display/TRAANode.js';import {bloom} from 'three/addons/tsl/display/BloomNode.js';import {SkyMesh} from 'three/addons/objects/SkyMesh.js';
export async function studio(setup,opt={}){
 const c=document.getElementById('c'),renderer=new THREE.WebGPURenderer({canvas:c,antialias:false,forceWebGL:!!opt.webgl});renderer.setPixelRatio(1);renderer.setSize(innerWidth,innerHeight,false);renderer.toneMapping=THREE.AgXToneMapping;renderer.toneMappingExposure=opt.exposure||0.5;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;await renderer.init();
 const season=opt.season||'winter',scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(40,innerWidth/innerHeight,.1,3000);
 const sun=new THREE.Vector3().setFromSphericalCoords(1,THREE.MathUtils.degToRad(90-(opt.el||22)),THREE.MathUtils.degToRad(opt.az||140));
 const sky=new SkyMesh();sky.scale.setScalar(2500);sky.rayleigh.value=1.2;sky.mieCoefficient.value=.004;sky.mieDirectionalG.value=.8;sky.sunPosition.value.copy(sun);
 const es=new THREE.Scene();es.add(sky);const pm=new THREE.PMREMGenerator(renderer);const g2=new THREE.Mesh(new THREE.CircleGeometry(900,32).rotateX(-Math.PI/2),new THREE.MeshBasicNodeMaterial({color:season==='winter'?0x9fb0c4:0x4c5a34}));g2.position.y=-8;es.add(g2);
 scene.environment=(await pm.fromScene(es,0,.1,3000)).texture;scene.environmentIntensity=.55;scene.add(sky);
 const L=new THREE.DirectionalLight(0xffd9a8,6.5);L.position.copy(sun).multiplyScalar(80);L.castShadow=true;L.shadow.mapSize.set(4096,4096);const R=opt.range||12;Object.assign(L.shadow.camera,{left:-R,right:R,top:R,bottom:-R,near:1,far:200});L.shadow.normalBias=.02;L.shadow.radius=3;scene.add(L);
 if(!opt.noGround){const m=new THREE.MeshStandardNodeMaterial({roughness:.9});const n=mx_noise_float(positionWorld.mul(.8)).mul(.5).add(.5);m.colorNode=season==='winter'?mix(vec3(.62,.68,.78),vec3(.85,.88,.93),n):mix(vec3(.10,.10,.10),vec3(.17,.165,.155),n);const g=new THREE.Mesh(new THREE.PlaneGeometry(400,400).rotateX(-Math.PI/2),m);g.receiveShadow=true;scene.add(g)}
 const ups=[];const ctx={THREE,scene,camera,renderer,season,quality:2,sun,time:0,addUpdate:f=>ups.push(f),world:{height:()=>0,base:()=>0,normal:(x,z,o)=>o.set(0,1,0),surface:()=>season==='winter'?'snow':'grass',waterY:-5,addSolid(){}},opt};
 const views=await setup(ctx);
 const pl=new THREE.RenderPipeline(renderer);const sp=pass(scene,camera);sp.setMRT(mrt({output,normal:normalView,velocity}));const col=sp.getTextureNode('output'),nor=sp.getTextureNode('normal'),dep=sp.getTextureNode('depth'),vel=sp.getTextureNode('velocity');
 const a=ao(dep,nor,camera);a.resolutionScale=.5;a.radius.value=.5;const lit=vec4(col.rgb.mul(a.getTextureNode().r),1);const t=traa(lit,dep,vel,camera);pl.outputNode=t.add(bloom(t,.10,.5,4));
 const f=async dt=>{ctx.time+=dt;for(const u of ups)u(dt,ctx.time);pl.render()};
 window.__show=async i=>{const v=views[i];camera.fov=v.fov||40;camera.updateProjectionMatrix();camera.position.set(...v.pos);camera.lookAt(...v.look);v.before?.();for(let k=0;k<(v.frames||24);k++){await f(1/60);await new Promise(r=>requestAnimationFrame(r))}return{calls:renderer.info.render.drawCalls,tris:renderer.info.render.triangles}};window.__views=views;}
