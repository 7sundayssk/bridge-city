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
# my own corrections after looking at the street picture again (kept here so a researcher's rewrite cannot undo them)
import json as _j
def spec(f,fn):
    p=os.path.join(T,'ref/spec/dm_'+f+'.json')
    if not os.path.exists(p):return
    d=_j.load(open(p));fn(d);_j.dump(d,open(p,'w'))
def _dt(d):
    if 'w544579702' in d:d['w544579702']=_j.loads(_j.dumps(d['w544579702']).replace('#b09a7c','#cdc3b0').replace('#9d8869','#b9ae9a').replace('"mat": "brick"','"mat": "precast"'))
    v=d.get('w544579704')
    if v:
        R='#b4533a';G='#77756f';K='#5f5e5a';F='#25272a'
        slim=lambda n:[q for _ in range(n) for q in({'type':'window','w':.55,'h':2.3,'sill':.9,'mull':1,'frame':F},{'type':'blank','w':.35})]
        red={'w':22,'ground':{'h':4,'mat':'stucco','col':R,'bays':[{'type':'blank','w':1.2}]+slim(3)+[{'type':'blank','w':1},{'type':'doors2','w':3,'frame':F},{'type':'blank','w':.7},{'type':'door','w':1.5,'frame':F},{'type':'blank','w':.4}]+[{'type':'window','w':1.5,'h':3.1,'sill':.25,'mull':1,'frame':F},{'type':'blank','w':.35}]*3+[{'type':'blank','w':.6}]+slim(3)+[{'type':'blank','w':.8}]},
             'upper':[{'storeys':1,'h':4,'mat':'stucco','col':R,'win':{'type':'fixed','n':12,'w':1.15,'h':2.6,'sill':.5,'frame':F,'lintel':'none','sillMat':'none'}}],
             'signs':[{'text':'ATHABASCA BUILDING','x':.5,'w':8,'y':4.3,'h':.55,'style':'channel','font':'sans','col':'#e9e2d8','bg':None,'lit':False}],'awnings':[],'extras':[]}
        grey={'w':21,'ground':{'h':2.2,'mat':'block','col':K,'bays':[{'type':'blank','w':2.6}]+[q for _ in range(10) for q in({'type':'window','w':.6,'h':.9,'sill':.5,'mull':1,'frame':F},{'type':'blank','w':.35})]+[{'type':'blank','w':1.4},{'type':'recess','w':4,'depth':1.6,'door':'glass','frame':F},{'type':'blank','w':3.5}]},
             'upper':[{'storeys':1,'h':4.4,'mat':'brick','col':G,'win':{'type':'fixed','n':14,'w':.6,'h':3,'sill':.5,'frame':F,'lintel':'none','sillMat':'none'}}],'signs':[],'awnings':[],'extras':[]}
        v['wall']={'mat':'brick','col':G};v['roof']['corniceCol']='#8a4030'
        v['faces']=[{'dir':'E','street':'4th Avenue North','parts':[red,grey],'signs':[],'awnings':[],'extras':[]}]
spec('dt_gaps',_dt)
# landmarks the map draws as one low box: real heights as parts ("steps", see arch/commercial.js)
import math as _ma
_flat={'type':'flat','mat':'gravel','parapet':.3,'cornice':'metalcap','units':[]}
def _face(dr,mat,col,rows,ground=.4,signs=()):return{'dir':dr,'ground':{'h':ground,'low':True,'mat':mat,'col':col,'bays':[{'type':'blank','w':10}]},'upper':rows,'signs':list(signs),'awnings':[],'extras':[]}
def _row(n,h,mat,col,win=None):return{'storeys':n,'h':h,'mat':mat,'col':col,'win':win or{'type':'none','n':0}}
def _mill(d):
    v=d.get('w1489299121')
    if v:
        O,R,N=(18.8,-1466.7),(-.519,.854),(-.854,-.519)
        at=lambda s,q:[round(O[0]+R[0]*s-N[0]*q,2),round(O[1]+R[1]*s-N[1]*q,2)]
        box=lambda a,b,c,e:[at(a,c),at(b,c),at(b,e),at(a,e)]
        W='#d6d8d6';G='#1f6b4f';F='#3a4448';sq=lambda n:{'type':'fixed','n':n,'w':1.1,'h':1.1,'sill':1.2,'frame':F,'lintel':'none','sillMat':'none'}
        blk=[_face(k,'concrete',W,[_row(6,4.2,'concrete',W,sq(5) if k in('SE','NE') else None),_row(1,4.2,'panel',G,sq(8)),_row(1,4.6,'concrete',W)]) for k in('NE','SE','SW','NW')]
        T='#a99c86';tw=lambda k,sg=():_face(k,'concrete',T,[_row(18,3.2,'concrete',T,{'type':'fixed','n':2,'w':.6,'h':.7,'sill':1.3,'frame':F,'lintel':'none','sillMat':'none'} if k in('SW','NE') else None)],.8,sg)
        L=lambda t,y,w:{'text':t,'x':.5,'w':w,'y':y,'h':3,'style':'channel','font':'bold','col':'#a5302a','lit':False}
        # joined round silos: a scalloped outline, 6 m a silo
        n=23;up=[];dn=[];mid=lambda q:32-8*(q-115)/138
        for i in range(n):
            for j in range(4):
                a=_ma.pi*j/4;q=115+6*i+3-3*_ma.cos(a);h=8+1.7*_ma.sin(a);up.append(at(q,mid(q)-h));q2=253-6*i-3+3*_ma.cos(a);dn.append(at(q2,mid(q2)+h))
        silo=up+[at(253,mid(253)-8)]+dn+[at(115,mid(115)+8)]
        C='#d8d3c4'
        v['steps']=[{'h':9},
          {'ring':box(20,50,15.6,46.4),'h':34.6,'wall':{'mat':'concrete','col':W},'faces':blk,'roof':{**_flat,'units':['penthouse','hvac','hvac','vent']}},
          {'ring':box(56.4,84,20,47.4),'h':14.5,'wall':{'mat':'ribbed','col':'#c3c7c8'},'faces':[],'roof':{**_flat,'units':['hvac','vent']}},
          {'ring':box(84,106.4,16,50),'h':21,'wall':{'mat':'ribbed','col':'#c9cccb'},'faces':[],'roof':{**_flat,'units':['hvac','hvac','vent']}},
          {'ring':box(102.5,114,34,45.5),'h':59.5,'wall':{'mat':'concrete','col':T},'faces':[tw('SW',[L('ROBIN',64.6,9.6),L('HOOD',61.2,8.6)]),tw('NE'),tw('NW'),tw('SE')],'roof':dict(_flat)},
          {'ring':silo,'h':35,'wall':{'mat':'concrete','col':C},'faces':[],'roof':dict(_flat)},
          {'ring':[at(115,30),at(253,22),at(253,26),at(115,34)],'y':34.9,'h':37.6,'wall':{'mat':'ribbed','col':'#b9a88a'},'faces':[],'roof':dict(_flat)}]
        v.pop('parts',None)
    v=d.get('w1489299122')
    if v:
        c=(-104,-1412);u=(-.519,.854);q=(.854,.519);P=lambda a,b:[round(c[0]+u[0]*a+q[0]*b,2),round(c[1]+u[1]*a+q[1]*b,2)];W='#d9dadb'
        v['steps']=[{'h':8.6},{'ring':[P(-12,-12),P(12,-12),P(12,12),P(-12,12)],'h':43,'wall':{'mat':'concrete','col':W},'faces':[_face(k,'concrete',W,[_row(9,4.4,'concrete',W,{'type':'fixed','n':4,'w':1.1,'h':1.2,'sill':1.3,'frame':'#3a4448','lintel':'none','sillMat':'none'})],2.8) for k in('NE','SE','SW','NW')],'roof':{**_flat,'units':['penthouse','hvac','vent']}}]
        v.pop('parts',None)
spec('citypark_w2',_mill)
def _terrace(d):
    v=d.get('r6359965')
    if not v:return
    B='#c9baa0';K='#3a2e27';sm={'type':'fixed','n':1,'w':1.2,'h':1.3,'sill':1,'frame':'#2b2724','lintel':'none','sillMat':'none'}
    side={'w':6.5,'ground':{'h':.4,'low':True,'mat':'concrete','col':B,'bays':[{'type':'blank','w':6}]},'upper':[_row(16,2.92,'concrete',B,sm)],'signs':[],'awnings':[],'extras':[]}
    mid={'w':12,'ground':{'h':.4,'low':True,'mat':'glass','col':K,'bays':[{'type':'blank','w':12}]},'upper':[_row(16,2.92,'glass',K,{'type':'curtain','n':8,'w':1.5,'h':2.7,'sill':0,'frame':'#2e2520','tint':'#4a3b32'})],'signs':[],'awnings':[],'extras':[]}
    v['steps']=[{'h':13.6},{'wi':0,'s':[4,29],'d':[7,32],'y':13.5,'h':61,'wall':{'mat':'concrete','col':B},'faces':[{'dir':k,'parts':[side,mid,side],'signs':[],'awnings':[],'extras':[]} for k in 'NESW'],'roof':{**_flat,'parapet':.9,'corniceCol':'#a99a80','units':['penthouse','hvac','vent']}}]
spec('dt_gaps',_terrace)
# south and north ends of two 25-storey towers on 5th Avenue: balconies round both corners, a plain strip of windows between
def _ends(d):
    for k,n,mat,col,fr,dirs in(('w427424637',25,'concrete','#c3b19b','#4a4d50','SN'),('w427474512',24,'brick','#a08a6c','#5b4a3e','S')):
        v=d.get(k)
        if not v:continue
        g=lambda w:{'h':4,'mat':mat,'col':col,'bays':[{'type':'window','w':w*.6,'h':2.2,'sill':.6,'mull':2,'frame':fr}]}
        side={'w':5,'ground':g(5),'upper':[_row(n,2.95,mat,col,{'type':'balcony','n':1,'w':3.4,'h':2.1,'sill':.1,'frame':fr})],'signs':[],'awnings':[],'extras':['balconies']}
        mid={'w':9.3,'ground':g(9),'upper':[_row(n,2.95,mat,col,{'type':'fixed','n':3,'w':1.3,'h':1.3,'sill':1,'frame':fr,'lintel':'none','sillMat':'none'})],'signs':[],'awnings':[],'extras':[]}
        for x,y in(('W','E'),('E','W')):
            f=[f for f in v['faces'] if f.get('dir')==x]
            if f and not any(f.get('dir')==y for f in v['faces']):v['faces'].append({**f[0],'dir':y,'signs':[],'street':''})
        v['wall']={'mat':mat,'col':col}
        v['faces']=[f for f in v['faces'] if f.get('dir') not in dirs]+[{'dir':q,'parts':[side,mid,side],'signs':[],'awnings':[],'extras':[]} for q in dirs]
for _f in('dt_gaps','dt_east','dt_2nd_n','citypark_25th'):spec(_f,_ends)
# demolished since the map was drawn (Street View): the same recipe as home.js clearLot
rep('src/core/data.js',"d.bld=d.bld.map((b,i)=>({i,ring:undelta(b[0]),h:b[1],k:b[2],id:b[3],name:b[4],er:b[5]||0}));","d.bld=d.bld.map((b,i)=>({i,ring:undelta(b[0]),h:b[1],k:b[2],id:b[3],name:b[4],er:b[5]||0}));for(const b of d.bld)if(b.id==='w1375911378'||b.id==='w1456298818'||b.id==='w544575637'){b.skip=true;b.nosolid=true;b.k=9;b.er=0}",'demolished buildings are gone')
