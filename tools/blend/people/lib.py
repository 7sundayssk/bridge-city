# Shared parts of the people bake. Everything here is in GAME space: x to the character's right, y up, -z ahead, metres, a person 1.82 m tall.
# Raw shapes: Blender's Human Base Meshes bundle (CC0). Run through tools/blend/people/run.sh; see that file for the order.
import bpy, sys, os, json, math
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
CACHE = os.environ['PEOPLE_CACHE']; os.makedirs(CACHE, exist_ok=True)
argv = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
# --- the rig, same numbers as src/g2/people/rig.js; shoulders and hips sit where a person of middle build has them
A, S = math.radians(38), math.radians(4.5)
SHY, UA, FA, HIPY, TH, SN, ANK, KN = 1.455, .304, .26, .972, .46, .422, .09, .094
SHX = {'m': .189, 'f': .189*.915}; HIPX = {'m': .094, 'f': .094*1.05}
JOINTS = ['root','hips','spine','chest','neck','head','clavicleL','upperArmL','forearmL','handL','thighL','shinL','footL','fingersL','clavicleR','upperArmR','forearmR','handR','thighR','shinR','footR','fingersR']
HELP = ['shHL','shHR','elHL','elHR','hpHL','hpHR','knHL','knHR','hem','eyeL','eyeR','lidL','lidR']
B = {n: i for i, n in enumerate(JOINTS+HELP)}; NB = len(B)
PARENT = {'hips':'root','spine':'hips','chest':'spine','neck':'chest','head':'neck'}
for k in 'LR': PARENT.update({'clavicle'+k:'chest','upperArm'+k:'clavicle'+k,'forearm'+k:'upperArm'+k,'hand'+k:'forearm'+k,'thigh'+k:'hips','shin'+k:'thigh'+k,'foot'+k:'shin'+k,'fingers'+k:'hand'+k})
D = np.array([math.sin(A), -math.cos(A), 0]); LG = np.array([math.sin(S), -math.cos(S), 0])
def rotx(a): c, s = math.cos(a), math.sin(a); return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def roty(a): c, s = math.cos(a), math.sin(a); return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def rotz(a): c, s = math.cos(a), math.sin(a); return np.array([[c,-s,0],[s,c,0],[0,0,1]])
def euler(x, y, z): return rotx(x)@roty(y)@rotz(z)          # three.js 'XYZ'
def bind(sex):
    # joint name -> (place, turn) in the sculpt
    out = {}
    for n, p in dict(root=(0,0,0), hips=(0,HIPY,0), spine=(0,1.096,0), chest=(0,1.30,0), neck=(0,1.51,0), head=(0,1.596,0), hem=(0,HIPY,0), eyeL=(0,0,0), eyeR=(0,0,0), lidL=(0,0,0), lidR=(0,0,0)).items(): out[n] = (np.array(p, float), np.eye(3))
    for k, s in (('L',-1),('R',1)):
        f = np.array([s,1,1]); sh = np.array([SHX[sex],SHY,0]); hp = np.array([HIPX[sex],HIPY,0]); Ra, Rl = rotz(s*A), rotz(s*S)
        out['clavicle'+k] = (np.array([s*.055,1.444,0]), np.eye(3))
        for n, t in (('upperArm',0),('elH',UA),('forearm',UA),('hand',UA+FA),('fingers',UA+FA+KN)): out[n+k] = ((sh+D*t)*f, Ra)
        out['shH'+k] = (sh*f, rotz(s*A*.5))
        for n, t in (('thigh',0),('knH',TH),('shin',TH),('foot',TH+SN)): out[n+k] = ((hp+LG*t)*f, Rl)
        out['foot'+k] = (out['foot'+k][0], np.eye(3)); out['hpH'+k] = (hp*f, rotz(s*S*.5))
    return out
def half(a, b, k=.5):
    m = a*(1-k)+b*k; x = m[:,0]; y = m[:,1]/np.linalg.norm(m[:,1]); z = np.cross(x, y); z /= np.linalg.norm(z); return np.stack([np.cross(y, z), y, z], 1)
def pose(sex, rot, hips=None):
    # rot: joint -> (x,y,z) as anim.js sets them (upper arms hang straight down at 0). Returns 35 matrices bind -> pose, like Rig.update in skel.js
    b = bind(sex); rest = {n: np.array(p, float) for n, p in dict(root=(0,0,0), hips=(0,HIPY,0), spine=(0,1.096,0), chest=(0,1.30,0), neck=(0,1.51,0), head=(0,1.596,0)).items()}
    for k, s in (('L',-1),('R',1)):
        sx, lx = SHX[sex], HIPX[sex]
        rest.update({'clavicle'+k:np.array([s*.055,1.444,0]),'upperArm'+k:np.array([s*sx,SHY,0]),'forearm'+k:np.array([s*sx,SHY-UA,0]),'hand'+k:np.array([s*sx,SHY-UA-FA,0]),'fingers'+k:np.array([s*sx,SHY-UA-FA-KN,0]),'thigh'+k:np.array([s*lx,HIPY,0]),'shin'+k:np.array([s*lx,HIPY-TH,0]),'foot'+k:np.array([s*lx,ANK,0])})
    W = {}
    for n in JOINTS:
        r = euler(*rot.get(n, (0,0,0))); p = PARENT.get(n)
        if p is None: W[n] = (r, rest[n]); continue
        pr, pp = W[p]; o = rest[n]-rest[p]
        if n == 'hips' and hips is not None: o = np.array(hips, float)
        W[n] = (pr@r, pp+pr@o)
    for k in 'LR':
        for h, p, c in (('shH','clavicle','upperArm'),('elH','upperArm','forearm'),('hpH','hips','thigh'),('knH','thigh','shin')): W[h+k] = (half(W[p if p == 'hips' else p+k][0], W[c+k][0]), W[c+k][1])
        W['eye'+k] = W['lid'+k] = None
    W['hem'] = (half(W['hips'][0], half(W['thighL'][0], W['thighR'][0]), .55), W['hips'][1])
    M = np.zeros((NB,3,4))
    for n, i in B.items():
        if W[n] is None: M[i] = M[B['head']]; continue
        bp, br = b[n]; r = W[n][0]@br.T; M[i,:,:3] = r; M[i,:,3] = W[n][1]-r@bp
    return M
def skin(M, P, W, N=None, inv=False):
    # linear blend; inv: from the pose back to the bind shape
    T = np.tensordot(W, M, 1); R = T[:,:,:3]
    if inv:
        Ri = np.linalg.inv(R); p = np.einsum('nij,nj->ni', Ri, P-T[:,:,3]); n = None if N is None else np.einsum('nji,nj->ni', R, N)
    else:
        p = np.einsum('nij,nj->ni', R, P)+T[:,:,3]; n = None if N is None else np.einsum('nji,nj->ni', np.linalg.inv(R), N)
    if n is not None: n /= np.linalg.norm(n, axis=1, keepdims=True)+1e-12
    return (p, n) if N is not None else p
STAND = dict(upperArmL=(-.02,0,-.16), upperArmR=(-.02,0,.16), forearmL=(.24,0,0), forearmR=(.24,0,0), fingersL=(0,0,.35), fingersR=(0,0,-.35))   # how a person stands: clothes are draped in this pose
# --- meshes
def tris_of(m):
    # triangles of a Blender mesh, and which corner of the mesh each one came from
    m.calc_loop_triangles(); n = len(m.loop_triangles); a = np.empty(n*3, np.int32); c = np.empty(n*3, np.int32); m.loop_triangles.foreach_get('vertices', a); m.loop_triangles.foreach_get('loops', c); return a.reshape(-1,3), c.reshape(-1,3)
def vnorm(P, T):
    a, b, c = P[T[:,0]], P[T[:,1]], P[T[:,2]]; f = np.cross(b-a, c-a); n = np.zeros_like(P)
    for k in range(3): np.add.at(n, T[:,k], f)
    return n/(np.linalg.norm(n, axis=1, keepdims=True)+1e-12)
def adj(T, n):
    E = np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); E = np.unique(np.sort(E, 1), axis=0); return E
def smooth(P, E, it=1, k=.5, fix=None):
    P = P.copy(); n = len(P); d = np.zeros(n); np.add.at(d, E[:,0], 1); np.add.at(d, E[:,1], 1); d = np.maximum(d, 1)
    for _ in range(it):
        q = np.zeros_like(P); np.add.at(q, E[:,0], P[E[:,1]]); np.add.at(q, E[:,1], P[E[:,0]]); q /= d.reshape(-1, *[1]*(P.ndim-1)); q = P+(q-P)*k
        if fix is not None: q[fix] = P[fix]
        P = q
    return P
def mesh(name, P, F, link=True):
    m = bpy.data.meshes.new(name); m.from_pydata([tuple(map(float, p)) for p in P], [], [tuple(int(i) for i in f) for f in F]); m.update(); o = bpy.data.objects.new(name, m)
    if link: bpy.context.scene.collection.objects.link(o)
    return o
def co(m, attr='co'):
    a = np.empty(len(m.vertices)*3, np.float32); m.vertices.foreach_get(attr, a); return a.reshape(-1, 3).astype(float)
class Near:
    # nearest point on a triangle mesh, with values carried over by barycentric weights
    def __init__(s, P, T): s.P, s.T = P, np.asarray(T); s.b = BVHTree.FromPolygons([tuple(p) for p in P], [tuple(int(i) for i in t) for t in T])
    def find(s, Q, vals=(), maxd=1e9):
        idx = np.zeros((len(Q),3), int); w = np.zeros((len(Q),3)); H = np.zeros((len(Q),3)); d = np.zeros(len(Q))
        for i, q in enumerate(Q):
            h, n, t, dd = s.b.find_nearest(Vector(q)); H[i] = h; d[i] = dd; idx[i] = s.T[t]
        a, b, c = s.P[idx[:,0]], s.P[idx[:,1]], s.P[idx[:,2]]; v0, v1, v2 = b-a, c-a, H-a
        d00 = (v0*v0).sum(1); d01 = (v0*v1).sum(1); d11 = (v1*v1).sum(1); d20 = (v2*v0).sum(1); d21 = (v2*v1).sum(1); den = d00*d11-d01*d01; den[abs(den) < 1e-20] = 1e-20
        w[:,1] = (d11*d20-d01*d21)/den; w[:,2] = (d00*d21-d01*d20)/den; w[:,0] = 1-w[:,1]-w[:,2]; w = np.clip(np.nan_to_num(w), 0, 1); w /= np.maximum(w.sum(1, keepdims=True), 1e-9)
        return H, d, [np.einsum('nk,nk...->n...', w, v[idx]) for v in vals]
def clip(P, T, f, biggest=True):
    # cut a triangle mesh along f = 0 and keep f > 0; points close to the line slide onto it, so there are no slivers
    P = P.copy(); f = f.copy(); E = adj(T, len(P)); a, b = E[:,0], E[:,1]; x = (f[a] > 0) != (f[b] > 0)
    for a, b in E[x]:
        if f[a]*f[b] >= 0: continue
        t = f[a]/(f[a]-f[b])
        if t < .28: P[a] += (P[b]-P[a])*t; f[a] = 0
        elif t > .72: P[b] += (P[a]-P[b])*(1-t); f[b] = 0
    V = list(P); new = {}; out = []
    def mid(a, b):
        k = (min(a,b), max(a,b))
        if k not in new: t = f[a]/(f[a]-f[b]); new[k] = len(V); V.append(P[a]+(P[b]-P[a])*t)
        return new[k]
    for t in T:
        g = f[t]
        if (g >= 0).all():
            if (g > 0).any(): out.append(tuple(t))
            continue
        if (g <= 0).all(): continue
        q = []
        for i in range(3):
            a, b = t[i], t[(i+1)%3]
            if f[a] >= 0: q.append(a)
            if f[a]*f[b] < 0: q.append(mid(a, b))
        for i in range(1, len(q)-1): out.append((q[0], q[i], q[i+1]))
    return tidy(np.array(V), np.array(out), biggest)
def tidy(P, T, biggest=True):
    # drop unused points and, if asked, everything but the largest piece
    if biggest:
        par = np.arange(len(P)); E = adj(T, len(P))
        def f(x):
            while par[x] != x: par[x] = par[par[x]]; x = par[x]
            return x
        for a, b in E: par[f(a)] = f(b)
        r = np.array([f(i) for i in range(len(P))]); u, n = np.unique(r[T[:,0]], return_counts=True); T = T[r[T[:,0]] == u[n.argmax()]]
    k = np.unique(T); m = np.full(len(P), -1); m[k] = np.arange(len(k)); return P[k], m[T]
def rim(T, n):
    # points on an open edge
    e = np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]), 1); u, c = np.unique(e, axis=0, return_counts=True); r = np.zeros(n, bool); r[u[c == 1]] = True; return r, u[c == 1]
def ss(a, b, x): x = np.clip((x-a)/(b-a), 0, 1); return x*x*(3-2*x)
def gs(x, m, s): return np.exp(-((x-m)/s)**2)
# --- pictures to judge by
def look(objs, name, views, w=960, h=540, cols=None):
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading; sh.light = 'STUDIO'; sh.show_cavity = True; sh.color_type = 'OBJECT'; sh.show_shadows = True; sc.display.shadow_focus = .2
    for o in bpy.data.objects: o.hide_render = o not in objs
    for i, o in enumerate(objs): o.color = (cols or [(.72,.70,.68,1)]*len(objs))[i]
    cam = bpy.data.objects.get('_cam') or bpy.data.objects.new('_cam', bpy.data.cameras.new('_cam'))
    if cam.name not in sc.collection.objects: sc.collection.objects.link(cam)
    sc.camera = cam; cam.data.type = 'ORTHO'; sc.render.resolution_x = w; sc.render.resolution_y = h; sc.render.image_settings.file_format = 'JPEG'
    for i, (loc, to, scale) in enumerate(views):
        l, t = Vector(loc), Vector(to); f = (t-l).normalized(); r = f.cross(Vector((0,1,0))).normalized(); u = r.cross(f)
        cam.matrix_world = Matrix(((r.x,u.x,-f.x,l.x),(r.y,u.y,-f.y,l.y),(r.z,u.z,-f.z,l.z),(0,0,0,1))); cam.data.ortho_scale = scale; sc.render.filepath = f'{name}-{i}.jpg'; bpy.ops.render.render(write_still=True)
