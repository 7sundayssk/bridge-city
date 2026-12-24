# raw OSM + LiDAR -> ref/usask/usask.json (game coordinates, metres; heights above the ground at the building). ~/Jarvis/.venv/bin/python -I ref/usask/tools/clean.py
import json,glob,gzip,math,collections,os
import numpy as np
R='ref/usask/raw/';KX,KZ=68340,111320
P=lambda g:(round((g['lon']+106.662)*KX,1),round((52.13-g['lat'])*KZ,1))
def load(k):
  s={}
  for f in sorted(glob.glob(R+k+'_*.json*')):
    if f.endswith('.tmp'):continue
    for e in json.load(gzip.open(f) if f.endswith('.gz') else open(f))['elements']:s[e['type'][0]+str(e['id'])]=e
  return s
def rings(segs):
  S=[s[:] for s in segs if len(s)>1];o=[]
  while S:
    r=S.pop(0);ch=True
    while ch and r[0]!=r[-1]:
      ch=False
      for i,s in enumerate(S):
        if s[0]==r[-1]:r+=s[1:]
        elif s[-1]==r[-1]:r+=s[::-1][1:]
        else:continue
        S.pop(i);ch=True;break
    o.append(r)
  return o
def outer(e):
  if e['type']=='way':r=[P(q) for q in e.get('geometry',[])];return [r[:-1]] if len(r)>3 and r[0]==r[-1] else []
  return [r[:-1] for r in rings([[P(q) for q in m['geometry']] for m in e['members'] if m['type']=='way' and m.get('geometry') and m.get('role')in('outer','')]) if len(r)>3]
area=lambda p:abs(sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(p,p[1:]+p[:1])))/2
def ins(X,Z,r):
  c=np.zeros(X.shape,bool)
  for (ax,az),(bx,bz) in zip(r,r[1:]+r[:1]):
    if az!=bz:c^=((az>Z)!=(bz>Z))&(X<(bx-ax)*(Z-az)/(bz-az)+ax)
  return c
def inside(p,r):return bool(ins(np.array([p[0]]),np.array([p[1]]),r)[0])
L={}
for n in('core','homes'):
  a,b=np.load(R+f'lidar_{n}_dtm.npz'),np.load(R+f'lidar_{n}_dsm.npz');f=lambda h:np.where(h==0,np.nan,h/100+450)
  L[n]=(f(a['h']),f(b['h']),[int(v) for v in a['box']])
def obb(r):
  best=(1e18,)
  for a,b in zip(r,r[1:]+r[:1]):
    l=math.dist(a,b)
    if l<2:continue
    ux,uz=(b[0]-a[0])/l,(b[1]-a[1])/l;u=[p[0]*ux+p[1]*uz for p in r];v=[-p[0]*uz+p[1]*ux for p in r];w,d=max(u)-min(u),max(v)-min(v)
    if w*d<best[0]:best=(w*d,round(max(w,d),1),round(min(w,d),1))
  return best[1:] if len(best)>1 else (0,0)
def lidar(r):
  x0,x1=min(p[0] for p in r),max(p[0] for p in r);z0,z1=min(p[1] for p in r),max(p[1] for p in r)
  for n in('core','homes'):
    G,S,(bx0,bx1,bz0,bz1,st)=L[n]
    if x0<bx0+4 or x1>bx1-4 or z0<bz0+4 or z1>bz1-4:continue
    i0,i1,j0,j1=int((x0-bx0)/st)-1,int((x1-bx0)/st)+2,int((z0-bz0)/st)-1,int((z1-bz0)/st)+2
    g,s=G[j0:j1,i0:i1],S[j0:j1,i0:i1];X,Z=np.meshgrid(bx0+(np.arange(i0,i1)+.5)*st,bz0+(np.arange(j0,j1)+.5)*st);m=ins(X,Z,r)&~np.isnan(s)&~np.isnan(g)
    if m.sum()<6:continue
    gr=float(np.median(g[m]));h=s-gr;v=h[m];ho=round(float((v<.6).mean()),2);v=v[v>1.5]
    if len(v)<5:return dict(ground=round(gr-469,1),gone=1,holes=ho)
    gy,gx=np.gradient(h,st);sl=np.hypot(gx,gy)[m];pit=float(((sl>.25)&(sl<2.2)).sum()/max(1,(sl<2.2).sum()))
    H=np.bincount(v.astype(int).clip(0,99));k=[(int(i),H[max(0,i-1):i+2].sum()/len(v)) for i in np.argsort(-H)];lv=[]
    for i,q in k:
      if q>.09 and all(abs(i-j)>2 for j in lv):lv.append(i)
    pc=lambda q:round(float(np.percentile(v,q)),1)
    return dict(ground=round(gr-469,1),roof=pc(50),high=pc(92),top=pc(99.5),low=pc(12),masses=sorted(lv)[:6],pitched=round(pit,2),holes=ho,grid=st)
  return None
out=dict(note='x east, z SOUTH, metres, origin 52.13 N 106.662 W; ground = LiDAR ground minus 469.0 (game water level); map data (c) OpenStreetMap contributors, ODbL; heights from HRDEM LiDAR, NRCan, Open Government Licence - Canada')
ent=[(k,P(e),e['tags']) for k,e in load('nodes').items() if 'entrance' in e.get('tags',{})]
B=[]
for k,e in load('bld').items():
  t=e['tags']
  for r in outer(e):
    a=area(r)
    if a<8:continue
    if sum(p[0]*q[1]-q[0]*p[1] for p,q in zip(r,r[1:]+r[:1]))<0:r=r[::-1]
    c=[round(sum(p[i] for p in r)/len(r),1) for i in(0,1)];b=dict(id=k,at=c,area=round(a),box=obb(r),kind=t.get('building') or 'part:'+t.get('building:part',''))
    for q,n in(('name','name'),('official_name','official'),('building:levels','levels'),('height','height'),('roof:shape','roofshape'),('building:material','material'),('amenity','amenity'),('start_date','year')):
      if q in t:b[n]=t[q]
    l=lidar(r)
    if l:b['lidar']=l
    b['ring']=r;B.append(b)
out['buildings']=B
W=load('roads');rd=[];pa=[];st=[];rl=[]
for k,e in W.items():
  t=e['tags'];p=[P(q) for q in e['geometry']];h=t.get('highway');g=lambda *q:{n:t[n] for n in q if n in t}
  if 'railway' in t:rl.append(dict(id=k,**g('railway','name','bridge'),pts=p));continue
  if h=='steps':st.append(dict(id=k,**g('step_count','incline','handrail','surface','width','indoor'),pts=p))
  elif h in('footway','path','cycleway','pedestrian','corridor','bridleway'):pa.append(dict(id=k,kind=t.get('footway') or h,**g('name','surface','width','tunnel','bridge','covered','indoor','layer','level','lit','crossing:markings'),pts=p))
  else:rd.append(dict(id=k,kind=h,**g('name','lanes','oneway','maxspeed','surface','width','service','bridge','tunnel','layer','turn:lanes','parking:both','parking:left','parking:right'),pts=p))
out.update(roads=rd,paths=pa,steps=st,rails=rl)
pk=[];lawn=[];fen=[];wat=[];oth=[]
for k,e in load('land').items():
  t=e['tags'];g=lambda *q:{n:t[n] for n in q if n in t}
  if 'barrier' in t:fen.append(dict(id=k,**g('barrier','height','material','fence_type'),pts=[P(q) for q in e['geometry']] if e['type']=='way' else outer(e)[0]));
  if t.get('amenity')=='parking':
    for r in outer(e):pk.append(dict(id=k,**g('name','ref','parking','access','fee','capacity','surface','operator'),at=[round(sum(p[i] for p in r)/len(r)) for i in(0,1)],area=round(area(r)),ring=r))
    continue
  k2=t.get('leisure') or t.get('landuse') or t.get('natural') or t.get('area:highway') and 'area:'+t['area:highway'] or t.get('man_made')
  if not k2:continue
  for r in outer(e) or ([[P(q) for q in e['geometry']]] if e['type']=='way' and k2 in('tree_row','cliff','embankment') else []):lawn.append(dict(id=k,kind=k2,**g('name','sport','surface','leaf_type','crop','hoops'),area=round(area(r)),ring=r))
out.update(parking=pk,land=lawn,fences=fen)
nd=collections.defaultdict(list)
for k,e in load('nodes').items():
  t=e['tags'];p=P(e);g=lambda *q:{n:t[n] for n in q if n in t}
  if t.get('natural')=='tree':nd['trees'].append(dict(at=p,**g('leaf_type','species','genus','height','diameter_crown','denotation')))
  if t.get('highway')=='bus_stop':nd['bus_stops'].append(dict(id=k,at=p,**g('name','ref','shelter','bench')))
  if 'entrance' in t:nd['entrances'].append(dict(id=k,at=p,kind=t['entrance'],**g('name','door','wheelchair','level')))
  if t.get('highway')in('street_lamp','traffic_signals','stop','crossing','give_way','mini_roundabout'):nd[t['highway']].append(p)
  if t.get('barrier'):nd['barrier_nodes'].append(dict(at=p,kind=t['barrier']))
  if t.get('amenity') in('bench','waste_basket','bicycle_parking','fountain','clock','post_box','parking_entrance','shelter') or t.get('tourism')=='artwork' or t.get('historic') or t.get('man_made'):nd['props'].append(dict(at=p,kind=t.get('amenity') or t.get('tourism') or t.get('historic') or t['man_made'],**g('name','artwork_type','capacity')))
  elif (t.get('amenity') or t.get('shop') or t.get('tourism')) and 'name' in t:nd['places'].append(dict(at=p,name=t['name'],kind=t.get('shop') or t.get('amenity') or t.get('tourism')))
out.update(nd)
bb=[(b,min(p[0] for p in b['ring'])-1.5,max(p[0] for p in b['ring'])+1.5,min(p[1] for p in b['ring'])-1.5,max(p[1] for p in b['ring'])+1.5) for b in B]
for e in out['entrances']: # which building the door belongs to
  x,z=e['at'];best=(3,None)
  for b,x0,x1,z0,z1 in bb:
    if x0<=x<=x1 and z0<=z<=z1:
      for p,q in zip(b['ring'],b['ring'][1:]+b['ring'][:1]):
        dx,dz=q[0]-p[0],q[1]-p[1];t=max(0,min(1,((x-p[0])*dx+(z-p[1])*dz)/(dx*dx+dz*dz or 1)));d=math.hypot(x-p[0]-t*dx,z-p[1]-t*dz)
        if d<best[0]:best=(d,b['id'])
  if best[1]:e['of']=best[1]
s=json.dumps(out,separators=(',',':'),ensure_ascii=False);open('ref/usask/usask.json','w').write(s)
cnt={k:len(v) for k,v in out.items() if isinstance(v,list)};json.dump(cnt,open('ref/usask/counts.json','w'),indent=1)
print(len(s)//1024,'KB',cnt);print('with LiDAR height',sum('roof' in b.get('lidar',{}) for b in B),'flagged gone/newer than 2021',sum('gone' in b.get('lidar',{}) for b in B))
print('road km',{k:round(sum(math.dist(a,b) for r in v for a,b in zip(r['pts'],r['pts'][1:]))/1000,1) for k,v in(('roads',rd),('paths',pa),('steps',st))},collections.Counter(r['kind'] for r in rd).most_common(8),collections.Counter(p['kind'] for p in pa).most_common(8))
