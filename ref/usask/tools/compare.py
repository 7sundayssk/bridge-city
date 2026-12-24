# Game map against LiDAR on campus, plus a top-down relief picture with the OSM outlines. ~/Jarvis/.venv/bin/python -I ref/usask/tools/compare.py
import json,sys,struct,zlib,math,collections,io,contextlib
import numpy as np
sys.argv=['x'];
with contextlib.redirect_stdout(io.StringIO()):exec(open('ref/usask/tools/mapstat.py').read().split("if __name__")[0])
u=json.load(open('ref/usask/usask.json'));z=np.load('ref/usask/raw/lidar_core_dtm.npz');G=np.where(z['h']==0,np.nan,z['h']/100+450)-469;S=np.load('ref/usask/raw/lidar_core_dsm.npz')['h']/100+450-469
x0,x1,z0,z1,st=[int(v) for v in z['box']]
D=[];
for zz in range(z0+20,z1-20,24):
  for xx in range(x0+20,x1-20,24):
    g=G[zz-z0,xx-x0]
    if g==g and g>3:D.append(hgt(xx,zz)-g)
D=np.array(D);print('ground: game minus LiDAR, points',len(D),'median',round(float(np.median(D)),2),'p5',round(float(np.percentile(D,5)),2),'p95',round(float(np.percentile(D,95)),2),'share off by more than 1 m',round(float((abs(D-np.median(D))>1).mean()),3))
for nm,a,b,c,e in(('core round the Bowl',1550,2250,-500,140),('College Quarter',1880,2720,180,800),('north campus',1700,2740,-1400,-520),('river bank',1020,1500,-1000,140)):
  v=np.array([hgt(xx,zz)-G[zz-z0,xx-x0] for zz in range(c,e,16) for xx in range(a,b,16)]);v=v[~np.isnan(v)];print('ground',nm,'median',round(float(np.median(v)),2),'typical miss',round(float(np.median(abs(v))),2),'worst 5%',round(float(np.percentile(abs(v),95)),2))
gb=[];
for i,b in enumerate(d['bld']):
  p=pts(b[0]);c=(sum(q[0] for q in p)/len(p),sum(q[1] for q in p)/len(p))
  if 250<c[0]<3450 and -1500<c[1]<1300:gb.append((c,i,b))
n=near=0;E=[];miss=[];idx={}
for b in u['buildings']:
  l=b.get('lidar',{})
  if not(1000<b['at'][0]<2750 and -1450<b['at'][1]<950):continue
  c=min(gb,key=lambda g:math.dist(g[0],b['at']));ok=math.dist(c[0],b['at'])<8
  if ok:idx[b['id']]=c[1]
  if b.get('name') and b['area']>90:
    if not ok:miss.append(b['name'])
    elif 'roof' in l:E.append((b['name'],c[2][1],l['roof'],l['high'],b['at']))
print('named campus buildings matched',len(E),'not in game map',miss)
e=np.array([a[1]-a[3] for a in E]);print('height: game minus LiDAR upper roof, median',round(float(np.median(e)),1),'more than 3 m wrong',int((abs(e)>3).sum()),'of',len(e))
print('worst',[(a[0][:22],a[1],a[3]) for a in sorted(E,key=lambda a:-abs(a[1]-a[3]))[:14]])
json.dump(idx,open('ref/usask/osm_to_game_index.json','w'),separators=(',',':'));print('id to game index pairs',len(idx))
so=[b for b in u['buildings'] if b['at'][1]>1280];print('south of the map edge: buildings',len(so),'of them named',sum('name' in b for b in so),'roads',sum(any(p[1]>1280 for p in r['pts']) for r in u['roads']),'paths',sum(any(p[1]>1280 for p in r['pts']) for r in u['paths']),'south limit z',max(b['at'][1] for b in u['buildings']))
# relief
gx=np.gradient(S,axis=1);gz=np.gradient(S,axis=0);sh=np.clip(.62+(-gx*.6-gz*.8)*-.22,0.05,1.2);h=np.clip(np.nan_to_num(S-G),0,40)
I=np.stack([sh*(150+h*3),sh*(155+h*1.2),sh*(140-h*1.5)],-1)
def line(a,b,c):
  n=int(math.dist(a,b)*1.5)+1
  for k in range(n+1):
    i=int(a[1]+(b[1]-a[1])*k/n-z0);j=int(a[0]+(b[0]-a[0])*k/n-x0)
    if 0<=i<I.shape[0] and 0<=j<I.shape[1]:I[i,j]=c
for b in u['buildings']:
  for p,q in zip(b['ring'],b['ring'][1:]+b['ring'][:1]):line(p,q,(230,40,30))
for r in u['paths']:
  for p,q in zip(r['pts'],r['pts'][1:]):line(p,q,(40,150,240) if r.get('tunnel')or r.get('indoor')or r.get('bridge') or r.get('covered') else (240,200,60))
I=np.clip(np.nan_to_num(I),0,255).astype(np.uint8)
def png(f,A):
  hh,w=A.shape[:2];raw=b''.join(b'\0'+A[i].tobytes() for i in range(hh));c=lambda t,d:struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d));open(f,'wb').write(b'\x89PNG\r\n\x1a\n'+c(b'IHDR',struct.pack('>IIBBBBB',w,hh,8,2,0,0,0))+c(b'IDAT',zlib.compress(raw,9))+c(b'IEND',b''))
png('ref/usask/campus_relief.png',I);png('ref/usask/raw/bowl.png',I[-450-z0:150-z0,1450-x0:2300-x0])
