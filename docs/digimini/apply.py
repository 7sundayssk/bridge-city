# DigiMini's small edits to files the other chat owns, re-applied after every sync. Prints what did not fit any more.
import sys,re,os
T=sys.argv[1]
def sub(path,old,new,why):
    p=os.path.join(T,path)
    try:s=open(p).read()
    except OSError:print('NO FILE',path);return
    if new in s:return
    if old not in s:print('DOES NOT FIT',path,why);return
    open(p,'w').write(s.replace(old,new,1));print('ok',why)
# downtown paving stops at Spadina Crescent; the riverbank is grass (Street View). CORE itself stays: relief and streets use it.
sub('src/world/world.js',"[-250,770],[-420,800],[-480,600],[-420,300]];","[-250,770],[-420,800],[-480,600],[-420,300]];\n// what is paved wall to wall: the same outline, but its river side follows the walk along Spadina Crescent East\nexport const PAVED=[[-385,-60],[-60,-255],[330,-215],[698,-172],[675,-126],[603,-38],[522,40],[420,131],[371,187],[281,302],[233,376],[198,398],[181,420],[178,446],[188,482],[167,560],[60,640],[-60,700],[-250,770],[-420,800],[-480,600],[-420,300]];",'paved outline')
sub('src/world/world.js',"return inRing(x,z,CORE)?'sidewalk':'grass'","return inRing(x,z,PAVED)?'sidewalk':'grass'",'surfaceAt uses it')
g=open(os.path.join(T,'src/g2/ground-bake.js')).read()
m=re.search(r"import \{([^}]*)\bCORE\b([^}]*)\} from '([^']*world\.js)'",g)
if m and 'PAVED as CORE' not in g:open(os.path.join(T,'src/g2/ground-bake.js'),'w').write(g.replace(m.group(0),"import {%sPAVED as CORE%s} from '%s'"%m.groups(),1));print('ok ground paint uses it')
elif not m and 'PAVED as CORE' not in g and 'inCore' not in g:print('DOES NOT FIT ground-bake.js import')

# ---- old GLSL materials the WebGPU renderer refuses, rewritten as node materials (same look, same .uniforms handles)
def cut(path,a,b,new,why,imp=None):
    p=os.path.join(T,path);s=open(p).read()
    if new in s:return
    i=s.find(a);j=s.find(b,i) if i>=0 else -1
    if i<0 or j<0:print('DOES NOT FIT',path,why);return
    s=s[:i]+new+s[j+len(b):]
    if imp and imp not in s:k=s.index("import * as THREE from 'three';")+len("import * as THREE from 'three';");s=s[:k]+'\n'+imp+s[k:]
    open(p,'w').write(s);print('ok',why)
cut('src/game/quests.js',"new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:2,blending:THREE.AdditiveBlending,uniforms:{t:{value:0},k:{value:0}}","}'})","beamMaterial()",'quest beam',"import {MeshBasicNodeMaterial} from 'three/webgpu';import {uniform as uni,uv as uvN,sin as sinN,vec3 as v3N} from 'three/tsl';\nconst beamMaterial=()=>{const t=uni(0),k=uni(0),m=new MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:2,blending:THREE.AdditiveBlending,fog:false}),r=sinN(uvN().y.mul(46).sub(t.mul(9))).mul(.45).add(.55);m.colorNode=v3N(.35,1.4,.95).mul(r.mul(.22).add(.1)).mul(uvN().y.mul(.65).add(.35)).mul(k);m.uniforms={t,k};return m};")
cut('src/vehicles/physics.js',"    const g=new THREE.BufferGeometry();\n    this.p=new THREE.BufferAttribute","this.mesh=new THREE.Points(g,mat);","""    // One instanced sprite per family: WebGPU draws plain points one pixel wide.
    this.p=new THREE.InstancedBufferAttribute(new Float32Array(n*3),3).setUsage(THREE.DynamicDrawUsage);
    this.a=new THREE.InstancedBufferAttribute(new Float32Array(n),1).setUsage(THREE.DynamicDrawUsage);
    const mat=new SpriteNodeMaterial({transparent:true,depthWrite:false,blending:sparks?THREE.AdditiveBlending:THREE.NormalBlending});
    const life=instN(this.a),soft=stepN(.04,.5,lenN(uvN().sub(.5))).oneMinus();
    mat.positionNode=instN(this.p);mat.scaleNode=sparks?fN(.062):life.mul(-.78).add(.94);
    mat.colorNode=sparks?v3N(3,1.47,.27):v3N(.52,.54,.56);mat.opacityNode=soft.mul(life).mul(sparks?1:.19);
    this.mesh=new THREE.Sprite(mat);this.mesh.count=n;""",'sparks and smoke',"import {SpriteNodeMaterial} from 'three/webgpu';import {instancedDynamicBufferAttribute as instN,uv as uvN,length as lenN,smoothstep as stepN,float as fN,vec3 as v3N} from 'three/tsl';")
cut('src/g2/cars/trucks.js',"P.plateRear(B, () => -9,"," Y(.64));","/* rear plate: next line only */",'second licence plate 6.5 m behind pickups')
import re as _re
_p=os.path.join(T,'ref/spec/citypark_e.json')
if os.path.exists(_p):
    _s=open(_p).read();_n=_re.sub(r',\s*"bg":\s*"none"','',_s)
    if _n!=_s:open(_p,'w').write(_n);print('ok sign background none removed')
import shutil as _sh
_sh.copy(os.path.join(os.path.dirname(os.path.abspath(__file__)),'river.js'),os.path.join(T,'src/world/river.js'))
cut('src/world/sky.js',"const m=new THREE.ShaderMaterial({uniforms:this.u,fog:true","#include <fog_fragment>\n}`});","const m=this.mat=riverMaterial(sky,wn);",'river as a node material',"import {riverMaterial} from './river.js';")
cut('src/world/sky.js',"  update(t){this.u.uT.value=t}","\n","  update(t){this.mat.tick(t)}\n",'river clock')
_p=os.path.join(T,'src/g2/cars/geo.js');_s=open(_p).read();_a="export const V = (x, y, z) => new THREE.Vector3(x, y, z);"
if 'V.sub' not in _s and 'V.sub(' in open(os.path.join(T,'src/g2/cars/body.js')).read():
    if _a in _s:open(_p,'w').write(_s.replace(_a,_a+"\nV.sub = (a, b) => a.map((v, i) => v - b[i]); V.cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; V.norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };",1));print('ok car vector helpers')
    else:print('DOES NOT FIT cars/geo.js V helpers')

cut('tools/smoke-people.mjs',"getImageData(){return {data:pixels};}",",putImageData(){}","getImageData(){return {data:pixels};},putImageData(){},...Object.fromEntries('save restore beginPath closePath moveTo lineTo rect arc ellipse clip fill stroke translate rotate scale setTransform clearRect quadraticCurveTo bezierCurveTo setLineDash strokeText strokeRect'.split(' ').map(k=>[k,()=>{}])),createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}}),measureText:t=>({width:String(t).length*20})",'fake canvas in smoke-people')
