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
cut('src/g2/cars/trucks.js',"P.plateRear(B, () => -9,"," Y(.64));","/* rear plate: next line only */",'second licence plate 6.5 m behind pickups')
import re as _re
_p=os.path.join(T,'ref/spec/citypark_e.json')
if os.path.exists(_p):
    _s=open(_p).read();_n=_re.sub(r',\s*"bg":\s*"none"','',_s)
    if _n!=_s:open(_p,'w').write(_n);print('ok sign background none removed')
_p=os.path.join(T,'src/g2/cars/geo.js');_s=open(_p).read();_a="export const V = (x, y, z) => new THREE.Vector3(x, y, z);"
if 'V.sub' not in _s and 'V.sub(' in open(os.path.join(T,'src/g2/cars/body.js')).read():
    if _a in _s:open(_p,'w').write(_s.replace(_a,_a+"\nV.sub = (a, b) => a.map((v, i) => v - b[i]); V.cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; V.norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };",1));print('ok car vector helpers')
    else:print('DOES NOT FIT cars/geo.js V helpers')

cut('tools/smoke-people.mjs',"getImageData(){return {data:pixels};}",",putImageData(){}","getImageData(){return {data:pixels};},putImageData(){},...Object.fromEntries('save restore beginPath closePath moveTo lineTo rect arc ellipse clip fill stroke translate rotate scale setTransform clearRect quadraticCurveTo bezierCurveTo setLineDash strokeText strokeRect'.split(' ').map(k=>[k,()=>{}])),createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}}),measureText:t=>({width:String(t).length*20})",'fake canvas in smoke-people')
def rep(path,a,b,why): # exact text, must occur once
    p=os.path.join(T,path);s=open(p).read()
    if b in s:return
    if s.count(a)!=1:print('DOES NOT FIT',path,why,s.count(a));return
    open(p,'w').write(s.replace(a,b));print('ok',why)
rep('src/g2/flora.js',".mul(soft).mul(.86)",".mul(soft).mul(T.win?soft.mul(.58).add(.28):.86)",'calmer cut-out on bare twigs')
rep('src/g2/engine.js',"const t=this.taa=traa(vec4(c,1),dep,vel,camera),","const t=this.taa=Object.assign(traa(vec4(c,1),dep,vel,camera),{maxVelocityLength:420,useSubpixelCorrection:false}),",'frame blending holds in motion')
rep('src/g2/fx.js',"  // ---------- what floats in summer:","""  // snow off a wheel: many thin puffs that grow and fade, plus a few grains. Big bursts (a crash, a jump) keep the thick Meewasin X powder
  _powder(x,y,z,vx,vy,vz,sp,n,cnt,S,Z,L,col,G){if(cnt>3)return super._powder(x,y,z,vx,vy,vz,sp,n,cnt,S,Z,L,col,G);const c=this._col(col,[.90,.93,.975]),r=(a,b)=>a+(b-a)*R();
    for(let i=0;i<Math.max(1,n)*3;i++){const a=R()*6.283,q=r(.1,.55);this._puff(x+mc(a)*.12,y+r(0,.10),z+ms(a)*.12,vx*r(.3,1)+mc(a)*q,r(.25,.95),vz*r(.3,1)+ms(a)*q,r(.55,1.25)*(L||1),c,r(.17,.30),r(.14,.26),r(.9,2.0),r(1.2,2.2),.35,0,0,0,.35,.6)}
    for(let i=0;i<5;i++){const a=R()*6.283,q=r(.2,1.1),b=R();this._chunk(x,y+.03,z,vx*r(.4,1.2)+mc(a)*q,r(.4,1.7),vz*r(.4,1.2)+ms(a)*q,r(.5,1.2),c,1,.005+.014*b*b*b,.4,9.8,0,.8)}}
  // ---------- what floats in summer:""",'thin snow spray off the wheels')
rep('src/g2/mx/gfx/fx.js',"let al=smoothstep(er,er.add(.42),dn).mul(smoothstep(1,.45,length(q)));","const thk=smoothstep(.31,.42,vC.w);let al=smoothstep(er,er.add(mix(1.5,.42,thk)),dn).mul(smoothstep(1,mix(0,.45,thk),length(q)));",'thin puffs have no hard edge')
_p=os.path.join(T,'src/g2/arch/commercial.js');_s=open(_p).read()
if 'spec,b,y0}=E;' in _s and 'const E={g,F,spec,' in _s:open(_p,'w').write(_s.replace('const E={g,F,spec,','const E={g,F,b,spec,',1));print('ok roof knows its building')
# bare winter twigs far off take the sky's tone, so they read as mist and not as black dots
rep('src/g2/flora.js',"return{pos,smp,leaf,mask,maskS,L,","return{pos,smp,leaf,mask,maskS,L,air:T.win?soft.mul(leaf).mul(float(1).sub(smoothstep(.0,.035,smp.g.sub(smp.r)))):float(0),",'how far off a bare twig is')
_p=os.path.join(T,'src/g2/flora.js');_s=open(_p).read();_n=_re.sub(r"mix\(mix\(barkC,(leafC\.mul\([\w.]+\)),leaf\),SNOW,snow\)",r"mix(mix(barkC,T.win?mix(\1,vec3(.30,.31,.35),N.air.mul(.6)):\1,leaf),SNOW,snow)",_s)
print('ok frosted distant twigs' if _n!=_s else 'DOES NOT FIT frosted distant twigs');open(_p,'w').write(_n)
rep('src/g2/flora.js',".add(.055)).mul(leaf).mul(T.win?.12:1);\n  return m}",".add(.055)).mul(leaf).mul(T.win?.12:1);if(T.win)m.emissiveNode=m.emissiveNode.add(vec3(.20,.25,.33).mul(U.sunCol).mul(N.air).mul(.55));\n  return m}",'frosted distant twigs, daylight')
