# What the shipping map (data/city.bin.gz) already holds inside a box. python3 -I mapstat.py [x0 x1 z0 z1]
import gzip,json,struct,collections,sys
raw=gzip.decompress(open('data/city.bin.gz','rb').read());n=struct.unpack('<I',raw[:4])[0];d=json.loads(raw[4:4+n])
bx=[float(v) for v in sys.argv[1:5]] or [900,4100,-1500,1280]
print('b',d['b'],'nx',d['nx'],'nz',d['nz'],'cs',d['cs'],{k:len(v) for k,v in d.items() if isinstance(v,list)})
def pts(f):
  x,z=f[0],f[1];o=[(x/10,z/10)]
  for i in range(2,len(f),2):x+=f[i];z+=f[i+1];o.append((x/10,z/10))
  return o
inb=lambda p:bx[0]<=p[0]<=bx[1] and bx[2]<=p[1]<=bx[3]
W,H=d['nx'],d['nz'];raw2=raw[4+n:]
q=[0]*(W*H)
for i in range(W*H):
  zz=raw2[i]|raw2[i+W*H]<<8;v=(zz>>1)^-(zz&1);r=i//W;c=i%W
  q[i]=v+(q[i-1] if c else 0)+(q[i-W] if r else 0)-(q[i-W-1] if c and r else 0)
hgt=lambda x,z:q[int((z-d['b'][2])/8)*W+int((x-d['b'][0])/8)]/25
if __name__=='__main__':
  B=[b for b in d['bld'] if inb(pts(b[0])[0])];print('bld in box',len(B),collections.Counter(b[2] for b in B),'kinds')
  for b in B:
    if b[4] :p=pts(b[0]);print('  ',b[4][:40],'k',b[2],'h',b[1],'at',[round(sum(v[i] for v in p)/len(p)) for i in(0,1)],'pts',len(p),b[3])
  for k in('svc','paths','cross','we','land','edges'):
    j=2 if k in('we','edges') else 1 if k=='land' else 0
    print(k,sum(1 for e in d[k] if inb(pts(e[j])[0])))
  for k in('trees','lamps','bus'):print(k,sum(1 for i in range(0,len(d[k]),2) if inb((d[k][i]/10,d[k][i+1]/10))))
  for nm,x,z in(('Bowl',1960,-300),('Place Riel',1700,-450),('College Quarter',2600,500),('Broadway/8th',480,1270),('river bank',1300,-500)):print(nm,hgt(x,z))
