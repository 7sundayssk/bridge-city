# Reads small windows of Canada's open 1 m LiDAR model (HRDEM, Saskatoon 2019, NRCan) straight from the public file, in game coordinates.
# ~/Jarvis/.venv/bin/python -I ref/usask/tools/lidar.py   (needs numpy)  -> ref/usask/lidar_*.npy
import struct,math,urllib.request,sys,os,time
import numpy as np
BASE='https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-lidar/%s-%s.tif'
SETS=['SK-SouthSaskatchewanRiverValley_UTM13_part1_2021-1m','SK-Saskatoon_2019-1m']
OUT='ref/usask/raw/'
def rng(u,a,n):
  for k in range(4):
    try:return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'asset-fetch/1.0','Range':f'bytes={a}-{a+n-1}'}),timeout=40).read()
    except Exception as e:err=e;time.sleep(2+3*k)
  raise err
def lzw(d,n):
  out=bytearray();bits=9;acc=nb=0;tab=None;prev=None
  base=[bytes([i]) for i in range(256)]+[b'',b'']
  for by in d:
    acc=(acc<<8|by)&0xffffffff;nb+=8
    if nb<bits:continue
    nb-=bits;c=acc>>nb&((1<<bits)-1)
    if c==256:tab=base[:];bits=9;prev=None;continue
    if c==257:break
    if prev is None:e=tab[c]
    else:
      e=tab[c] if c<len(tab) else prev+prev[:1]
      tab.append(prev+e[:1])
    out+=e;prev=e;L=len(tab)
    bits=9 if L<511 else 10 if L<1023 else 11 if L<2047 else 12
    if len(out)>=n:break
  return bytes(out[:n]).ljust(n,b'\0')
# EPSG:3979 forward (Lambert conformal conic, GRS80, 49/77, origin 49N 95W)
a=6378137.0;f=1/298.257222101;e=math.sqrt(f*(2-f))
def tt(p):s=np.sin(p);return np.tan(math.pi/4-p/2)/((1-e*s)/(1+e*s))**(e/2)
mm=lambda p:math.cos(p)/math.sqrt(1-e*e*math.sin(p)**2)
p1,p2=math.radians(49),math.radians(77);N=(math.log(mm(p1))-math.log(mm(p2)))/(math.log(tt(p1))-math.log(tt(p2)));F=mm(p1)/(N*tt(p1)**N);r0=a*F*tt(p1)**N
def proj(x,z):
  lon=np.radians(-106.662+x/68340);lat=np.radians(52.13-z/111320);r=a*F*tt(lat)**N;th=N*(lon+math.radians(95));return r*np.sin(th),r0-r*np.cos(th)
class Cog:
  def __init__(s,st,k,lv=0):
    s.u=BASE%(st,k);h=rng(s.u,0,4000000);p=struct.unpack('<Q',h[8:16])[0] # BigTIFF
    def ifd(p):
      T={};n=struct.unpack('<Q',h[p:p+8])[0]
      for i in range(n):
        q=p+8+i*20;t,ty,c=struct.unpack('<HHQ',h[q:q+12]);v=h[q+12:q+20];T[t]=(ty,c,struct.unpack('<H',v[:2])[0] if ty==3 and c==1 else struct.unpack('<Q',v)[0],q+12)
      return T,struct.unpack('<Q',h[p+8+n*20:p+16+n*20])[0]
    T,nx=ifd(p);t=T[33922][2];s.ox,s.oy=struct.unpack('<2d',h[t+24:t+40])
    for _ in range(lv):T,nx=ifd(nx)
    assert T[259][2]==5 and T.get(317,(0,0,1))[2]==1,T
    s.g=2**lv;s.ts=T[322][2];s.nx=math.ceil(T[256][2]/s.ts)
    def arr(g):
      ty,c,v,q=g;w={16:8,4:4,3:2}[ty];o=q if w*c<=8 else v;return struct.unpack(f'<{c}'+{16:'Q',4:'I',3:'H'}[ty],h[o:o+w*c])
    s.off=arr(T[324]);s.cnt=arr(T[325]);s.t={};s.got=0
  def tile(s,i,j):
    k=j*s.nx+i
    if k not in s.t:
      n=s.cnt[k];s.got+=n
      s.t[k]=np.full((s.ts,s.ts),np.nan,np.float32) if not n else np.frombuffer(lzw(rng(s.u,s.off[k],n),s.ts*s.ts*4),'<f4').reshape(s.ts,s.ts)
    return s.t[k]
  def at(s,x,z): # nearest cell
    X,Y=proj(x,z);c=np.floor((X-s.ox)/s.g).astype(int);r=np.floor((s.oy-Y)/s.g).astype(int);o=np.full(x.shape,np.nan,np.float32);ti,tj=c//s.ts,r//s.ts
    for i,j in sorted(set(zip(ti.ravel(),tj.ravel()))):
      m=(ti==i)&(tj==j);o[m]=s.tile(i,j)[r[m]-j*s.ts,c[m]-i*s.ts]
    o[(o<-1000)|(o>5000)]=np.nan;return o
def grab(name,x0,x1,z0,z1,step,lv,kinds):
  GX,GZ=np.meshgrid(np.arange(x0,x1,step)+step/2,np.arange(z0,z1,step)+step/2)
  for k in kinds:
    A=np.full(GX.shape,np.nan,np.float32)
    for st in SETS:
      if not np.isnan(A).any():break
      t=time.time();c=Cog(st,k,lv);V=c.at(GX,GZ);m=np.isnan(A)&~np.isnan(V);A[m]=V[m]
      print(name,k,st,'tiles',len(c.t),'MB',round(c.got/1e6,1),'cover',round(float((~np.isnan(V)).mean()),3),round(time.time()-t),'s',flush=True)
    U=np.where(np.isnan(A),0,np.clip((A-450)*100,1,65535)).astype(np.uint16) # cm above 450 m, 0 = no data
    np.savez_compressed(OUT+f'lidar_{name}_{k}.npz',h=U,box=np.array([x0,x1,z0,z1,step]));print(name,k,A.shape,'range',np.nanmin(A),np.nanmax(A),'empty',round(float(np.isnan(A).mean()),4),flush=True)
if __name__=='__main__':
  grab('core',1000,2750,-1450,950,1,0,('dtm','dsm'))      # campus + College Quarter, 1 m
  grab('homes',300,3400,600,1800,2,1,('dtm','dsm'))       # Varsity View, Grosvenor Park, Broadway, 8th Street, 2 m
  grab('south',-1600,9000,1200,1800,8,3,('dtm',))         # ground for the strip the map does not have yet
