# Called by tools/assets.mjs with a job file. Turns scans into tileable, levelled, neutral layers and packs them as WebP.
# <key>.webp   colour, optionally with a half size strip under it for the tint mask (L) or height (G)
# <key>d.webp  grey planes: normal x, normal y (full size, stacked), then roughness | ambient occlusion (half size, side by side)
# Rows are written bottom first, so row 0 of the texture array is v = 0.
import sys,json,os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gf
J=json.load(open(sys.argv[1]));S=J['S'];OUT=J['out'];os.makedirs(OUT+'/s',exist_ok=True)
lin=lambda v:np.where(v<=.04045,v/12.92,((v+.055)/1.055)**2.4);srgb=lambda v:np.where(v<=.0031308,v*12.92,1.055*np.maximum(v,1e-9)**(1/2.4)-.055)
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
W=np.array([.2126,.7152,.0722],np.float32)
def rd(p,mode='RGB'):
    im=Image.open(p)
    if im.mode.startswith('I') or im.mode=='F':
        a=np.asarray(im,np.float32);a=a/(65535 if a.max()>255 else 255);im=Image.fromarray((a*255).astype(np.uint8))
    im=im.convert(mode);
    if im.size!=(S,S):im=im.resize((S,S),Image.LANCZOS)
    return np.asarray(im,np.float32)/255
blur=lambda a,s:gf(a,(s,s)+(0,)*(a.ndim-2),mode='wrap')
def noise(n,octv,seed):
    r=np.random.default_rng(seed);o=np.zeros((S,S),np.float32);a=1
    for k in range(octv):
        m=n<<k
        if m>S//2:break
        g=r.standard_normal((m,m)).astype(np.float32);z=np.tile(g,(3,3));z=np.asarray(Image.fromarray(z).resize((S*3,S*3),Image.BICUBIC))[S:2*S,S:2*S];o+=z*a;a*=.5
    return (o-o.mean())/o.std()
def hdr(p):
    f=open(p,'rb')
    while f.readline().strip():pass
    h=f.readline().split();H,WW=int(h[1]),int(h[3]);b=np.frombuffer(f.read(),np.uint8);o=np.zeros((H,WW,4),np.uint8);i=0
    for y in range(H):
        i+=4
        for c in range(4):
            x=0
            while x<WW:
                n=int(b[i]);i+=1
                if n>128:o[y,x:x+n-128,c]=b[i];i+=1;x+=n-128
                else:o[y,x:x+n,c]=b[i:i+n];i+=n;x+=n
    return o[...,:3].astype(np.float32)*np.exp2(o[...,3:].astype(np.float32)-136)
def room(j):
    q=j['src'].split('@');yaw=np.radians(float(q[1]));half=np.tan(np.radians(float(q[2] if len(q)>2 else 104)/2));pit=float(q[3]) if len(q)>3 else -.04
    e=hdr(j['f']['c']);H,WW,_=e.shape;u=(np.arange(S)+.5)/S*2-1;X,Y=np.meshgrid(u*half,-u*half*.86+pit);d=np.stack([X,Y,np.ones_like(X)],-1);d/=np.linalg.norm(d,axis=-1,keepdims=True)
    a=np.arctan2(d[...,0],d[...,2])+yaw;px=((a/(2*np.pi)+.5)%1)*WW-.5;py=(.5-np.arcsin(d[...,1])/np.pi)*H-.5
    x0=np.floor(px).astype(int);y0=np.clip(np.floor(py).astype(int),0,H-2);fx=(px-x0)[...,None];fy=(py-y0)[...,None];x1=(x0+1)%WW;x0%=WW
    c=(e[y0,x0]*(1-fx)+e[y0,x1]*fx)*(1-fy)+(e[y0+1,x0]*(1-fx)+e[y0+1,x1]*fx)*fy
    l=c@W;c=c*(.20/np.exp(np.log(l+1e-4).mean()));l=(c@W)[...,None];m=l*(1+l/9)/(1+l);c=c*(m/np.maximum(l,1e-5));c=np.clip(c,0,1);g=(c@W)[...,None];c=g+(c-g)*.9
    if len(q)>4 and q[4]=='f':c=c[:,::-1]
    return np.clip(srgb(c),0,1)
def tyndall(c,n,j):
    # cream dolomitic limestone: branching, slightly darker tan burrows 1-3 cm wide with soft edges, plus small pale fossils
    a=noise(13,5,3);b=noise(13,5,4);w=noise(40,4,5);d=np.abs(a+.30*w);d2=np.abs(b+.30*np.roll(w,97,0));z=noise(5,3,9);z2=noise(18,3,10)
    m=np.maximum(sm(.46,.22,d)*sm(-.35,.25,z2+.4*z),sm(.38,.18,d2)*sm(-.15,.45,-z2+.4*z));m=blur(m,1.2)*(.78+.16*noise(56,3,6)).clip(.4,1);t=np.array([.66,.54,.40],np.float32);c=c*(1-(1-t)*(m*.78)[...,None])
    f=sm(2.3,2.7,noise(64,2,12));return c*(1+.10*f[...,None]),m
def scan(j):
    f=j['f'];G=j['key'][0]=='G';c=lin(rd(f['c'])).astype(np.float32);n=rd(f['n']) if 'n' in f else np.full((S,S,3),(.5,.5,1),np.float32);r=rd(f['r'],'L') if 'r' in f else np.full((S,S),.7,np.float32)
    h=rd(f['h'],'L') if 'h' in f else c@W;a=rd(f['a'],'L') if 'a' in f else np.clip(1-3*np.maximum(blur(h,S/128)-h,0),.3,1)
    # level: take out large blotches that would show as a repeat
    k=j.get('flat',.5);l=c@W;low=blur(l,S/7);c=c*((low.mean()/low)**k)[...,None];lc=blur(c,S/7);c=c*((lc.mean((0,1))/lc)**(k*.7));h=h-blur(h,S/5)+.5
    A=np.ones((S,S),np.float32)
    if j.get('mask'):
        q=h-blur(h,S/j.get('hp',26))*(.92 if j.get('hp') else .5);q=blur(q,.8);t=np.quantile(q,j['mask']);w=max((np.quantile(q,min(.98,j['mask']+.12))-t),.01);A=sm(t-w*.35,t+w*.8,q)
        if j.get('lines'): # keep only dark runs as long as a joint: pits and chips stay brick
            def run(d,ax,n,f):
                o=d
                for i in range(1,n):o=f(o,np.roll(d,i-n//2,ax))
                return o
            D=1-A;op=lambda ax,n:np.roll(run(run(D,ax,n,np.minimum),ax,n,np.maximum),0 if n%2 else 0,ax);A=1-blur(np.maximum(op(1,int(S*.022)|1),op(0,int(S*.018)|1)),.6)
    if j.get('tyndall'):c,m=tyndall(c,n,j);r=np.clip(r*.8+.12+.08*m,0,1)
    w=A[...,None];mean=(c*w).sum((0,1))/w.sum()
    g=(c@W)[...,None];gm=float((mean*W).sum());ch=j.get('chroma',.6);rel=c/mean*gm if not j.get('tyndall') else c/mean*gm;lum=(rel@W)[...,None];rel=lum+(rel-lum)*ch  # hue neutral, some of the scan's own colour play kept
    ct=j.get('contrast',1)
    if ct!=1:rel=rel*np.maximum(lum/gm,1e-3)**(ct-1)
    rel=np.maximum(rel,0);rel=rel/((rel*w).sum((0,1))/w.sum())
    if G:c=rel*lin(np.array(j['col'],np.float32)/255);A=(h-np.quantile(h,.01))/(np.quantile(h,.99)-np.quantile(h,.01))
    else:
        c=rel*.5
        # soft shoulder instead of clipping
        c=np.where(c>.7,.7+.3*(1-np.exp(-(c-.7)/.3)),c);c=c*(.5/((c*w).sum((0,1))/w.sum()))
        if j.get('mask') and j.get('mortar'):mg=(g[...,0]/max(1e-4,float((g[...,0]*(1-A)).sum()/(1-A).sum())))[...,None];c=c*w+lin(np.array(j['mortar'],np.float32)/255)*np.clip(mg,.45,1.7)*(1-w)
    ns=j.get('ns',1)
    if ns!=1:x,y=(n[...,0]*2-1)*ns,(n[...,1]*2-1)*ns;q=1/np.sqrt(np.maximum(1,x*x+y*y));n=np.stack([x*q*.5+.5,y*q*.5+.5,n[...,2]],-1)
    if 'rough' in j:r=np.clip(j['rough'][0]+(j['rough'][1]-j['rough'][0])*(r-r.min())/(r.max()-r.min()+1e-5),0,1)
    return srgb(np.clip(c,0,1)),np.clip(A,0,1),n,r,a
def save(im,p,q):Image.fromarray(im).save(p,'WEBP',quality=q,method=6);return os.path.getsize(p)
MF=OUT+'/mat.json';M=json.load(open(MF)) if os.path.exists(MF) else {'size':S,'small':True,'layers':{}};tot=0
for j in J['job']:
    k=j['key'];A=None;D=None
    if j['src'].startswith('hdri'):c=room(j)
    elif j['src']=='gen':
        b=np.fromfile(j['f']['g'],np.uint8).reshape(2,S,S,4)[:,::-1].astype(np.float32)/255;c=b[0][...,:3];A=b[0][...,3];n=b[1][...,:2];r=b[1][...,2];a=b[1][...,3];D=(n,r,a)
    else:c,A,n,r,a=scan(j);D=(n,r,a)
    if A is not None and A.min()>.985:A=None
    if k[0]=='L' and int(k[1:])>=32:D=None
    o={}
    for size,dir,qc,qd in((S,'/',j.get('qc',80),j.get('qd',72)),(S//2,'/s/',72,64)):
        R=lambda x,s:np.asarray(Image.fromarray((np.clip(x,0,1)*255+.5).astype(np.uint8)).resize((s,s),Image.LANCZOS))[::-1] if s!=S else (np.clip(x,0,1)*255+.5).astype(np.uint8)[::-1]
        C=R(c,size);h2=size//2
        if k in('L40','G14','G15'): # masks: every channel its own grey plane, colour compression would smear them into each other
            C=np.concatenate([R(v,size) for v in(c[...,0],c[...,1],c[...,2],np.ones((S,S),np.float32) if A is None else A)]);o['c']=[[0,i/4,1,.25,ch] for i,ch in enumerate('rgba')]
        elif A is not None:
            full=j['raw'] or j['src']=='gen';hs=size if full else h2;st=np.zeros((hs,size,3),np.uint8);st[:,:hs]=R(A,hs)[...,None];H=size+hs;C=np.concatenate([C,st]);o['c']=[[0,0,1,size/H,'rgb'],[0,size/H,hs/size,hs/H,'a']]
        else:o['c']=[[0,0,1,1,'rgb']]
        t=save(C,OUT+dir+k+'.webp',qc)
        if D:
            n,r,a=D;P=np.concatenate([R(n[...,0],size),R(n[...,1],size),np.concatenate([R(r,h2),R(a,h2)],1)]);t+=save(P,OUT+dir+k+'d.webp',qd);o['d']=[[0,0,1,.4,'r'],[0,.4,1,.4,'g'],[0,.8,.5,.2,'b'],[.5,.8,.5,.2,'a']]
        o['kb' if size==S else 'kbs']=t//1024
    M['layers'][k]={'c':o['c'],**({'d':o['d']} if D else {}),'src':j['src'].split('@')[0],'kb':o['kb'],'kbs':o['kbs']};print(k,j['name'],o['kb'],'KB',o['kbs'],'KB',flush=True)
json.dump(M,open(MF,'w'),separators=(',',':'));print('total',sum(l['kb'] for l in M['layers'].values())//1024,'MB +',sum(l['kbs'] for l in M['layers'].values())//1024,'MB small')
