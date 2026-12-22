import json,math,subprocess,collections,gzip,base64,random,sys
import numpy as np
LAT0,LON0=52.13,-106.662; KX=math.cos(math.radians(LAT0))*111320; KZ=111320
P=lambda g:((g['lon']-LON0)*KX,-(g['lat']-LAT0)*KZ)
X0,X1=-1572,1845; Z0,Z1=-2004,1280
J=lambda n:json.load(open(f'in/{n}.json'))['elements']
rng=random.Random(7)
# ---------- DEM
Zm=14;n=2**Zm;tx0,ty0=3336,5400
W=4*256;dem=np.zeros((1024,1024))
for x in range(4):
  for y in range(4):
    raw=subprocess.run(['/Users/7Sundays/.local/bin/ffmpeg','-v','error','-i',f'in/dem/{Zm}_{tx0+x}_{ty0+y}.png','-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout
    a=np.frombuffer(raw,np.uint8).reshape(256,256,3).astype(float)
    dem[y*256:y*256+256,x*256:x*256+256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
CS=8;NX=int((X1-X0)/CS)+2;NZ=int((Z1-Z0)/CS)+2
gx=X0+np.arange(NX)*CS;gz=Z0+np.arange(NZ)*CS
lon=LON0+gx/KX;lat=LAT0-gz/KZ
px=((lon+180)/360*n-tx0)*256-.5;py=((1-np.arcsinh(np.tan(np.radians(lat)))/math.pi)/2*n-ty0)*256-.5
def bil(A,u,v):
  i=np.clip(np.floor(u).astype(int),0,A.shape[1]-2);j=np.clip(np.floor(v).astype(int),0,A.shape[0]-2);f=u-i;g=v-j
  return A[j,i]*(1-f)*(1-g)+A[j,i+1]*f*(1-g)+A[j+1,i]*(1-f)*g+A[j+1,i+1]*f*g
U,V=np.meshgrid(px,py);H=bil(dem,U,V)
def blur(A,s):
  r=int(3*s)+1;k=np.exp(-np.arange(-r,r+1)**2/2/s/s);k/=k.sum()
  B=np.pad(A,r,mode='edge');B=np.apply_along_axis(lambda m:np.convolve(m,k,'valid'),0,B);return np.apply_along_axis(lambda m:np.convolve(m,k,'valid'),1,B)
# ---------- river rings
rel=[e for e in J('land') if e['type']=='relation' and e['id']==6679194][0]
segs=[[P(g) for g in m['geometry']] for m in rel['members'] if m['type']=='way' and m.get('geometry')]
def rings(segs):
  key=lambda p:(round(p[0],1),round(p[1],1));S=[s[:] for s in segs];out=[]
  while S:
    r=S.pop()
    ch=True
    while ch and key(r[0])!=key(r[-1]):
      ch=False
      for i,s in enumerate(S):
        if key(s[0])==key(r[-1]):r+=s[1:]
        elif key(s[-1])==key(r[-1]):r+=s[::-1][1:]
        elif key(s[-1])==key(r[0]):r=s[:-1]+r
        elif key(s[0])==key(r[0]):r=s[::-1][:-1]+r
        else:continue
        S.pop(i);ch=True;break
    out.append(r)
  return out
def clip(poly,x0,x1,z0,z1):
  for ax,lim,sg in((0,x0,1),(0,x1,-1),(1,z0,1),(1,z1,-1)):
    o=[];
    for i in range(len(poly)):
      a,b=poly[i-1],poly[i];ia=(a[ax]-lim)*sg>=0;ib=(b[ax]-lim)*sg>=0
      if ia!=ib:
        t=(lim-a[ax])/(b[ax]-a[ax]);o.append((a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))
      if ib:o.append(b)
    poly=o
    if not poly:return[]
  return poly
river=[c for c in (clip(r[:-1] if r[0]==r[-1] else r,X0-400,X1+400,Z0-400,Z1+400) for r in rings(segs)) if len(c)>3]
def simp(p,tol):
  if len(p)<3:return p
  a,b=np.array(p[0]),np.array(p[-1]);d=b-a;L=math.hypot(*d);best,bi=0,0
  for i in range(1,len(p)-1):
    q=np.array(p[i])-a;h=abs(d[0]*q[1]-d[1]*q[0])/L if L>1e-6 else math.hypot(*q)
    if h>best:best,bi=h,i
  return simp(p[:bi+1],tol)[:-1]+simp(p[bi:],tol) if best>tol else [p[0],p[-1]]
def simpring(p,tol):
  if len(p)<5:return p
  k=max(range(len(p)),key=lambda i:math.dist(p[0],p[i]));return simp(p[:k+1],tol)[:-1]+simp(p[k:]+[p[0]],tol)[:-1]
river=[simpring(r,1.0) for r in river]
def inrings(X,Z,rs):
  ins=np.zeros(X.shape,bool)
  for r in rs:
    for i in range(len(r)):
      (ax,az),(bx,bz)=r[i-1],r[i]
      if az==bz:continue
      c=((az>Z)!=(bz>Z))&(X<(bx-ax)*(Z-az)/(bz-az)+ax);ins^=c
  return ins
GX,GZ=np.meshgrid(gx,gz);wet=inrings(GX,GZ,river)
D=np.full(GX.shape,1e9)
for r in river:
  for i in range(len(r)):
    (ax,az),(bx,bz)=r[i-1],r[i];dx,dz=bx-ax,bz-az;L=dx*dx+dz*dz
    if L==0 or max(ax,bx)<X0-300 or min(ax,bx)>X1+300:continue
    x0,x1=min(ax,bx)-140,max(ax,bx)+140;z0,z1=min(az,bz)-140,max(az,bz)+140
    I=slice(max(0,int((z0-Z0)//CS)),max(0,int((z1-Z0)//CS)+1));K=slice(max(0,int((x0-X0)//CS)),max(0,int((x1-X0)//CS)+1))
    if D[I,K].size==0:continue
    t=np.clip(((GX[I,K]-ax)*dx+(GZ[I,K]-az)*dz)/L,0,1);D[I,K]=np.minimum(D[I,K],np.hypot(GX[I,K]-ax-t*dx,GZ[I,K]-az-t*dz))
print('grid',H.shape,'dem range',H.min(),H.max(),'river cells',wet.sum(),'river elev pct',np.percentile(H[wet&(D>40)],[5,50,95]))
S=blur(H,2.6)
WY=float(np.percentile(H[wet&(D>40)],50))
S=np.where(wet,WY-np.minimum(3.2,.35+D*.14),np.maximum(S,WY+.35+np.minimum(D*.10,2.2)))
BASE=WY-0.0;S=S-WY  # water at y=0
S=np.where(wet,S,blur(S,0.8)*0.5+S*0.5);S=np.where(~wet&(S<.3),.3,S)
print('land pct',np.percentile(S[~wet],[1,10,50,90,99]))
def hgt(x,z):
  u=min(max((x-X0)/CS,0),NX-1.001);v=min(max((z-Z0)/CS,0),NZ-1.001);i,j=int(u),int(v);f,g=u-i,v-j
  return float(S[j,i]*(1-f)*(1-g)+S[j,i+1]*f*(1-g)+S[j+1,i]*(1-f)*g+S[j+1,i+1]*f*g)
# ---------- roads
R=J('roads');NODEP={}
ways=[]
for e in R:
  g=[P(q) for q in e['geometry']]
  for i,q in zip(e['nodes'],g):NODEP[i]=q
  ways.append(dict(id=e['id'],n=e['nodes'],p=g,t=e['tags']))
DRV={'motorway':9,'motorway_link':8,'primary':7,'primary_link':6,'secondary':5,'secondary_link':5,'tertiary':4,'tertiary_link':4,'unclassified':3,'residential':2,'living_street':2}
side=[]  # sidewalk segments
CELL=20;sidx=collections.defaultdict(list)
for w in ways:
  if w['t'].get('footway')=='sidewalk':
    for a,b in zip(w['p'],w['p'][1:]):
      L=math.dist(a,b)
      if L<.5:continue
      k=len(side);side.append((a,b))
      for s in range(int(L/8)+2):
        t=min(1,s*8/L);sidx[int((a[0]+(b[0]-a[0])*t)//CELL),int((a[1]+(b[1]-a[1])*t)//CELL)].append(k)
def castside(x,z,nx,nz,mx=24):
  best=mx;seen=set()
  for s in range(0,int(mx),8):
    cx,cz=int((x+nx*s)//CELL),int((z+nz*s)//CELL)
    for ox in(-1,0,1):
      for oz in(-1,0,1):
        for k in sidx.get((cx+ox,cz+oz),()):
          if k in seen:continue
          seen.add(k);a,b=side[k];ex,ez=b[0]-a[0],b[1]-a[1];den=nx*ez-nz*ex;l=math.hypot(ex,ez)
          if abs(den)<.8*l:continue
          t=((a[0]-x)*ez-(a[1]-z)*ex)/den;u=((a[0]-x)*nz-(a[1]-z)*nx)/den
          if 1.5<t<best and -.02<=u<=1.02:best=t
  return best
def core(x,z): # downtown core
  return -480<x<560 and -60<z<760
def lanesof(t):
  try:L=int(float(t.get('lanes','0').split(';')[0]))
  except:L=0
  ow=t.get('oneway')in('yes','1','-1')
  if not L:L=(2 if t['highway'] in('motorway','primary','secondary') else 1)*(1 if ow else 2)
  return max(1,L),ow
for w in ways:
  c=w['t'].get('highway')
  if c not in DRV:continue
  L,ow=lanesof(w['t']);w['L'],w['ow']=L,ow
  base=L*3.5/2+(.6 if c.startswith(('motorway','primary')) else 2.4 if ow or c in('secondary','tertiary') else 1.9)
  if w['t'].get('bridge','no')!='no' or c.startswith('motorway'):base=L*3.65/2+.9
  ds=[]
  acc=0
  for a,b in zip(w['p'],w['p'][1:]):
    l=math.dist(a,b)
    if l<4:continue
    dx,dz=(b[0]-a[0])/l,(b[1]-a[1])/l
    for s in range(int(l//14)+1):
      t=min(l-1,7+s*14)/l;x,z=a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t
      for sg in(1,-1):
        d=castside(x,z,-dz*sg,dx*sg)
        if d<23:ds.append(d)
  if len(ds)>=2:
    ds.sort();m=ds[int(len(ds)*.35)];x,z=w['p'][len(w['p'])//2];cap=m-(2.4 if core(x,z) else 3.5 if DRV[c]<=4 and m>7.6 else 1.5)
    w['half']=max(3.9 if DRV[c]<=5 and m>5.6 else 2.9,min(cap,base+(3.2 if core(x,z) else 1.2)))
  else:w['half']=base
# ---------- elevation of decks
isbr=lambda t:t.get('bridge','no')not in('no',)
free=set();fixed=set();adj=collections.defaultdict(set)
deckw=[]
for w in ways:
  t=w['t'];c=t.get('highway');drv=c in DRV;rail=t.get('railway')=='rail'
  if not(drv or rail):continue
  xs=[p[0] for p in w['p']];zs=[p[1] for p in w['p']]
  idy=drv and c.startswith('motorway') and min(xs)>-530 and max(xs)<-380 and min(zs)>588 and max(zs)<1126
  tb=drv and min(xs)>-130 and max(xs)<-28 and min(zs)>1030 and max(zs)<1085
  dk=(isbr(t) or idy or tb) and w['id'] not in(1318471353,)
  if not dk:
    fixed.update(w['n'])
  else:deckw.append(w)
  for a,b in zip(w['n'],w['n'][1:]):adj[a].add(b);adj[b].add(a)
for w in deckw:free.update(w['n'])
free-=fixed
NH={i:hgt(*NODEP[i]) for i in adj}
for it in range(4000):
  mx=0
  for i in free:
    sw=sh=0
    for j in adj[i]:
      l=max(.5,math.dist(NODEP[i],NODEP[j]));sw+=1/l;sh+=NH[j]/l
    v=sh/sw;mx=max(mx,abs(v-NH[i]));NH[i]=v
  if mx<1e-4:break
print('decks',len(deckw),'free nodes',len(free),it)
for w in deckw:print(w['id'],w['t'].get('name'),[round(NH[i],1) for i in w['n']],'terrain',[round(hgt(*NODEP[i]),1) for i in w['n']],'half',round(w.get('half',2),1))
# ---------- graph
for w in deckw:
  hw=w.get('half',2)+7
  for i in range(len(w['n'])-1):
    a,b=w['p'][i],w['p'][i+1];ya,yb=NH[w['n'][i]],NH[w['n'][i+1]];dx,dz=b[0]-a[0],b[1]-a[1];L=math.hypot(dx,dz)
    if L<.1:continue
    t=((GX-a[0])*dx+(GZ-a[1])*dz)/L/L;d=np.hypot(GX-a[0]-np.clip(t,0,1)*dx,GZ-a[1]-np.clip(t,0,1)*dz)
    m=(d<hw)&(t>-.02)&(t<1.02);S[m]=np.minimum(S[m],(ya+(yb-ya)*np.clip(t,0,1))[m]-.35)
und=collections.defaultdict(list)
for wi,w in enumerate(ways):
  if w['t'].get('highway')in DRV:
    for a,b in zip(w['n'],w['n'][1:]):und[a].append((b,wi,1));und[b].append((a,wi,-1))
def attr(w):t=w['t'];return(t.get('name'),w['ow'],w['L'],w in deckw)
deckset={w['id'] for w in deckw}
A=[(w['t'].get('name'),w['ow'],w['L'],w['id'] in deckset) if w['t'].get('highway')in DRV else None for w in ways]
gn={}
for i,l in und.items():
  if len(l)!=2 or A[l[0][1]]!=A[l[1][1]] or (A[l[0][1]][1] and l[0][2]==l[1][2]):gn[i]=len(gn)
nodes=[None]*len(gn)
for i,k in gn.items():nodes[k]=dict(p=NODEP[i],y=NH[i])
edges=[];seen=set()
for i in list(gn):
  for(b,wi,s) in und[i]:
    if(i,b,wi)in seen:continue
    ch=[i,b];cw=[wi];pv=i;cur=b;seen.add((i,b,wi));seen.add((b,i,wi))
    while cur not in gn:
      nx=[q for q in und[cur] if q[0]!=pv] or [None]
      if nx[0] is None:break
      seen.add((cur,nx[0][0],nx[0][1]));seen.add((nx[0][0],cur,nx[0][1]));pv,cur=cur,nx[0][0];ch.append(cur);cw.append(nx[0][1])
    if cur not in gn:continue
    w=ways[wi];t=w['t'];pts=[NODEP[q] for q in ch];ys=[NH[q] for q in ch]
    ow=w['ow'];sg=s if t.get('oneway')!='-1' else -s
    hs=[ways[q]['half'] for q in cw];half=sum(hs)/len(hs)
    if ow and sg<0:ch=ch[::-1];pts=pts[::-1];ys=ys[::-1]
    sp=t.get('maxspeed','');sp=int(sp) if sp.isdigit() else 50
    edges.append(dict(a=gn[ch[0]],b=gn[ch[-1]],p=pts,y=ys,h=half,L=w['L'],ow=int(ow),n=t.get('name','') or '',c=DRV[t['highway']],s=sp,d=int(w['id'] in deckset)))
print('graph',len(nodes),len(edges),'km',round(sum(math.dist(a,b) for e in edges for a,b in zip(e['p'],e['p'][1:]))/1000,1))
N=J('nodes');np_=lambda k,v:[P(e) for e in N if e['tags'].get(k)==v]
sig=np_('highway','traffic_signals');stp=np_('highway','stop')
deg=collections.Counter()
for e in edges:deg[e['a']]+=1;deg[e['b']]+=1
for k,nd in enumerate(nodes):
  nd['s']=int(deg[k]>=3 and any(math.dist(nd['p'],q)<16 for q in sig));nd['t']=int(deg[k]>=3 and not nd['s'] and any(math.dist(nd['p'],q)<16 for q in stp))
print('signals',sum(n['s'] for n in nodes),'stops',sum(n['t'] for n in nodes))
# ---------- service / paths for painting
svc=[];paths=[];cross=[]
for w in ways:
  t=w['t'];c=t.get('highway')
  tun=t.get('tunnel','no')!='no'
  if c=='service' and not tun:svc.append((w['p'],{'alley':2.7,'parking_aisle':2.9,'driveway':1.7}.get(t.get('service'),3.0),1 if t.get('service')=='alley' else 0))
  if c in('footway','path','cycleway','steps','pedestrian') and not tun:
    br=isbr(t)
    if t.get('footway')=='crossing':cross.append((w['p'],1 if t.get('crossing:markings','no')not in('no','lines') and t.get('crossing:markings') else 0))
    elif not br:
      k={'sidewalk':0}.get(t.get('footway'),1);sf=t.get('surface','');k=2 if sf in('dirt','ground','gravel','fine_gravel','unpaved','grass') else k
      paths.append((w['p'],[.95,1.4,.7][k] if t.get('name')!='Meewasin Trail' else 1.7,k))
rails=[w['p'] for w in ways if w['t'].get('railway')=='rail']
# walk graph
wn={};we=[];cnt=collections.Counter()
FW=[w for w in ways if w['t'].get('highway')in('footway','path','pedestrian','cycleway') and w['t'].get('tunnel','no')=='no' and not isbr(w['t'])]
for w in FW:
  for i in w['n']:cnt[i]+=1
  cnt[w['n'][0]]+=1;cnt[w['n'][-1]]+=1
for w in FW:
  st=0
  for k in range(1,len(w['n'])):
    if cnt[w['n'][k]]>1:
      a,b=w['n'][st],w['n'][k];wn.setdefault(a,len(wn));wn.setdefault(b,len(wn));we.append((wn[a],wn[b],w['p'][st:k+1],int(w['t'].get('footway')=='crossing')));st=k
print('walk',len(wn),len(we))
# ---------- buildings
def area(p):return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(p,p[1:]+p[:1]))/2
B=[];ids=[]
def lv(t):
  try:return float(str(t.get('height','')).replace('m','').strip())
  except:pass
  try:return float(t['building:levels'])*3.25+1.2
  except:return 0
for e in J('bld'):
  t=e['tags']
  if 'building' not in t or t['building']in('no','bridge','construction') and 'name' not in t:continue
  if e['type']=='way':rs=[[P(q) for q in e['geometry']][:-1]]
  else:
    rs=[r[:-1] for r in rings([[P(q) for q in m['geometry']] for m in e['members'] if m['type']=='way' and m.get('geometry') and m.get('role')in('outer','')])]
  for r in rs:
    r=simpring(r,.25)
    if len(r)<3:continue
    if area(r)<0:r=r[::-1]
    a=area(r)
    if a<8:continue
    cx=sum(p[0] for p in r)/len(r);cz=sum(p[1] for p in r)/len(r)
    if not(X0<cx<X1 and Z0<cz<Z1):continue
    b=t['building'];h=lv(t);dt=core(cx,cz);nm=t.get('name','')
    if b in('garage','shed','carport','garages','roof') or(b=='yes' and a<62 and not nm):k=1;h=h or (2.7+rng.random()*.5)
    elif b in('house','detached','semidetached_house','terrace') or(b=='yes' and a<230 and not dt and not nm):k=0;h=h or rng.choice([3.4,3.6,5.6,6.0,6.2,6.6])
    elif b in('apartments','residential','dormitory'):k=2;h=h or (10.4 if a<1200 else 13.6)
    elif b in('church','cathedral','chapel') or t.get('amenity')=='place_of_worship':k=5;h=h or 10
    elif b in('university','school','college','hospital','government','civic','public','military'):k=6;h=h or (11 if a>800 else 7.5)
    elif b in('industrial','warehouse') or(b=='retail' and not(-520<cx<760 and -290<cz<800)):k=7;h=h or 5.6
    elif b in('office','hotel') or h>22:k=4;h=h or 18
    else:k=3;h=h or ((rng.choice([5,8.2,8.4,11.6]) if a<900 else rng.choice([8.4,11.6,12])) if dt else rng.choice([4.6,5,5.4,7.8]))
    if h>22 and k in(3,7):k=4
    B.append((r,h,k,e['type'][0]+str(e['id']),nm))
print('buildings',len(B),collections.Counter(b[2] for b in B),'pts',sum(len(b[0]) for b in B))
# ---------- land
LT={'park':1,'grass':1,'recreation_ground':1,'garden':1,'village_green':1,'pitch':2,'parking':3,'flowerbed':4,'playground':5,'swimming_pool':6,'water_park':6,'wood':7,'scrub':7,'shrubbery':7,'forest':7,'ice_rink':8,'cemetery':1,'golf_course':1,'allotments':5}
land=[]
for e in J('land'):
  t=e['tags'];k=0
  for q in('leisure','landuse','natural','amenity'):
    if t.get(q)in LT and 'building' not in t:k=LT[t[q]];break
  if not k:continue
  rs=[[P(q) for q in e['geometry']][:-1]] if e['type']=='way' else [r[:-1] for r in rings([[P(q) for q in m['geometry']] for m in e['members'] if m['type']=='way' and m.get('geometry') and m.get('role')!='inner'])]
  for r in rs:
    r=simpring(r,.5)
    if len(r)>2:land.append((k,r,abs(area(r)),{'baseball':1,'soccer':2,'tennis':3,'basketball':4}.get(t.get('sport'),0)))
land.sort(key=lambda l:-l[2])
# ---------- props + pois
trees=np_('natural','tree');lamps=np_('highway','street_lamp');bus=np_('highway','bus_stop')
poi=[]
for e in J('poi'):
  t=e['tags']
  if e['type']=='node':x,z=P(e)
  else:
    b=e.get('bounds');
    if not b:continue
    x,z=P(dict(lat=(b['minlat']+b['maxlat'])/2,lon=(b['minlon']+b['maxlon'])/2))
  k=t.get('shop') and 'shop' or t.get('amenity') or t.get('tourism') or t.get('historic') or 'office'
  if k in('parking','atm','clock','bicycle_parking','toilets','bench','childcare','memorial','artwork'):continue
  if X0<x<X1 and Z0<z<Z1:poi.append((t['name'][:34],k,x,z))
print('trees',len(trees),'lamps',len(lamps),'bus',len(bus),'poi',len(poi),collections.Counter(p[1] for p in poi).most_common(12),'land',len(land))
q=lambda ps:[round(v*10) for p in ps for v in p]
def dl(ps):
  f=q(ps);return f[:2]+[f[i]-f[i-2] for i in range(2,len(f))]
r1=lambda v:round(v,1)
out=dict(v=1,b=[X0,X1,Z0,Z1],cs=CS,nx=NX,nz=NZ,h=base64.b64encode(np.round(S*100).astype('<i2').tobytes()).decode(),
 river=[dl(r) for r in river],
 nodes=[[r1(n['p'][0]),r1(n['p'][1]),r1(n['y']),n['s'],n['t']] for n in nodes],
 edges=[[e['a'],e['b'],dl(e['p']),[r1(y) for y in e['y']] if e['d'] else 0,r1(e['h']),e['L'],e['ow'],e['n'],e['c'],e['s']] for e in edges],
 svc=[[dl(p),r1(h),k] for p,h,k in svc],paths=[[dl(simp(p,.15)),h,k] for p,h,k in paths],cross=[[dl(p),k] for p,k in cross],
 rails=[dl(p) for p in rails],
 wn=[None]*len(wn),we=[[a,b,dl(simp(p,.3)),c] for a,b,p,c in we],
 bld=[[dl(r),r1(h),k,i,nm] for r,h,k,i,nm in B],land=[[k,dl(r),s] for k,r,a,s in land],
 trees=q(trees),lamps=q(lamps),bus=q(bus),poi=[[a,k,r1(x),r1(z)] for a,k,x,z in poi],
 raildeck=[[dl(w['p']),[r1(NH[i]) for i in w['n']]] for w in deckw if w['t'].get('railway')])
for i,k in wn.items():out['wn'][k]=[r1(v) for v in NODEP[i]]
s=json.dumps(out,separators=(',',':'),ensure_ascii=False).encode();open('data/city.json','wb').write(s);g=gzip.compress(s,9);open('data/city.json.gz','wb').write(g);print('json',len(s)//1024,'KB gz',len(g)//1024,'KB')
