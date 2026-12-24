# The two realistic bodies, scaled and posed onto the game's skeleton, with skin weights: body_m.npz, body_f.npz (P bind, T triangles, W 35 bones, eye centres, uv per corner).
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
G = lambda p: np.stack([-p[...,0], p[...,2], p[...,1]], -1)      # Blender (z up, facing -y) to game space
BASE = {'m': dict(H=1.684, sh=(.178,.008,1.345), el=(.300,.010,1.082), wr=(.371,-.060,.886), kn=(.405,-.112,.795), hip=(.095,-.005,.905), kne=(.124,.006,.480), an=(.174,.046,.084)),
        'f': dict(H=1.641, sh=(.153,.002,1.302), el=(.250,.029,1.046), wr=(.342,-.036,.854), kn=(.380,-.071,.768), hip=(.090,-.003,.880), kne=(.104,.003,.474), an=(.123,.031,.080))}
for sex, long in (('m','male'),('f','female')):
    o = bpy.data.objects[f'GEO-body_{long}_realistic']; q = BASE[sex]; k = 1.82/q['H']; b = bind(sex)
    # weights: heat from a simple armature in the original pose
    ob = o.copy(); ob.data = o.data.copy(); ob.location = (0,0,0); ob.modifiers.clear(); bpy.context.scene.collection.objects.link(ob)
    ar = bpy.data.objects.new('rig', bpy.data.armatures.new('rig')); bpy.context.scene.collection.objects.link(ar); bpy.context.view_layer.objects.active = ar; bpy.ops.object.mode_set(mode='EDIT')
    hz = lambda y: q['hip'][2]+(y-HIPY)*(q['sh'][2]-q['hip'][2])/(SHY-HIPY) if y < SHY else q['sh'][2]+(y-SHY)*(q['H']-q['sh'][2])/(1.82-SHY)
    segs = [('hips',(0,-.02,hz(.965)),(0,-.02,hz(1.09))),('spine',(0,-.02,hz(1.096)),(0,-.015,hz(1.295))),('chest',(0,-.015,hz(1.30)),(0,-.005,hz(1.50))),('neck',(0,-.015,hz(1.51)),(0,-.035,hz(1.60))),('head',(0,-.035,hz(1.61)),(0,-.055,hz(1.80)))]
    for K, s in (('L',1),('R',-1)):
        f = lambda n: (q[n][0]*s, q[n][1], q[n][2]); kn = np.array(f('kn')); wr = np.array(f('wr')); tip = kn+(kn-wr)*.8; an = f('an')
        segs += [('clavicle'+K,(.03*s,-.01,hz(1.445)),(q['sh'][0]*.86*s,q['sh'][1],hz(1.455))),('upperArm'+K,f('sh'),f('el')),('forearm'+K,f('el'),f('wr')),('hand'+K,f('wr'),f('kn')),('fingers'+K,f('kn'),tuple(tip)),('thigh'+K,f('hip'),f('kne')),('shin'+K,f('kne'),an),('foot'+K,an,(an[0]*1.12,an[1]-.13,.02))]
    for n, h, t in segs: e = ar.data.edit_bones.new(n); e.head = h; e.tail = t
    bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); ar.select_set(True); bpy.context.view_layer.objects.active = ar; bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    P = co(ob.data); T, C3 = tris_of(ob.data); W = np.zeros((len(P),NB)); names = [g.name for g in ob.vertex_groups]
    for i, v in enumerate(ob.data.vertices):
        for g in v.groups: W[i, B[names[g.group]]] = g.weight
    assert (W.sum(1) > .01).all(), 'heat failed'
    W /= W.sum(1, keepdims=True); E = adj(T, len(P)); W = smooth(W, E, 6); W /= W.sum(1, keepdims=True)
    # affine map per bone: original joint frame to the bind pose of the game
    M = np.zeros((NB,3,4)); C = lambda p: G(np.array(p, float))
    def put(n, R, s, frm, to): M[B[n],:,:3] = R@s; M[B[n],:,3] = np.array(to)-R@s@np.array(frm)
    U = np.eye(3)*k; y1 = (SHY-HIPY)/(q['sh'][2]-q['hip'][2]); y2 = (1.82-SHY)/(q['H']-q['sh'][2]); tor = np.diag([k,y1,k]); up = np.diag([k,y2,k])
    for n in ('root','hips','spine','chest','hem'): put(n, np.eye(3), tor, (0,q['hip'][2],0), (0,HIPY,0))
    for n in ('neck','head','clavicleL','clavicleR'): put(n, np.eye(3), up if n in('neck','head') else tor, (0,q['sh'][2],0), (0,SHY,0))
    def arc(a, c):
        a = a/np.linalg.norm(a); c = c/np.linalg.norm(c); v = np.cross(a, c); s = np.linalg.norm(v)
        if s < 1e-9: return np.eye(3)
        return np.array(Matrix.Rotation(math.atan2(s, a@c), 3, Vector(v)))
    for K, s in (('L',1),('R',-1)):
        j = {n: C((q[n][0]*s, q[n][1], q[n][2])) for n in ('sh','el','wr','kn','hip','kne','an')}
        for n, h, t, nx in (('upperArm','sh','el','forearm'),('forearm','el','wr','hand'),('hand','wr','kn','fingers'),('fingers','wr','kn',None),('thigh','hip','kne','shin'),('shin','kne','an','foot')):
            a = j[t]-j[h]; L = np.linalg.norm(a); a /= L; src = 'hand' if n == 'fingers' else n; p0 = b[src+K][0]; c = (b['fingers'+K][0] if nx is None else b[nx+K][0])-p0; Lt = np.linalg.norm(c); R = arc(a, c)
            st = np.eye(3)*k+np.outer(a, a)*(Lt/L-k); put(n+K, R, st, j[h], p0)
        t = b['foot'+K][0].copy(); R = roty(math.radians(9)*(1 if K == 'L' else -1)); put('foot'+K, R, U, j['an'], (t[0], q['an'][2]*k, t[2]))
    Pg = skin(M, G(P), W)
    # half-way joints take the shared part of the two bones they sit between
    for K in 'LR':
        for h, p, c in (('elH','upperArm','forearm'),('knH','thigh','shin')):
            m = np.minimum(W[:,B[p+K]], W[:,B[c+K]]); W[:,B[p+K]] -= m; W[:,B[c+K]] -= m; W[:,B[h+K]] += 2*m
        for h, ps, c in (('shH',('clavicle'+K,'chest','spine'),'upperArm'),('hpH',('hips','spine'),'thigh')):
            tot = sum(W[:,B[p]] for p in ps); m = np.minimum(tot, W[:,B[c+K]]); f = 1-m/np.maximum(tot, 1e-9)
            for p in ps: W[:,B[p]] *= f
            W[:,B[c+K]] -= m; W[:,B[h+K]] += 2*m
    W[W < .004] = 0; W /= W.sum(1, keepdims=True)
    eye = {}
    for K in 'LR':
        e = bpy.data.objects[f'GEO-body_{long}_realistic.eye.{K}']; Q = np.array([e.matrix_world@v.co for v in e.data.vertices])-np.array(o.location); c = (Q.max(0)+Q.min(0))/2; r = np.ptp(Q, axis=0).max()/2; eye[K] = np.append(skin(M[[B['head']]], G(c[None]), np.ones((1,1)))[0], r*k)
    uv = np.array([l.uv for l in o.data.uv_layers[0].data])[C3]
    np.savez_compressed(f'{CACHE}/body_{sex}.npz', P=Pg, T=T, W=W, eyeL=eye['L'], eyeR=eye['R'], uv=uv, M=M)
    print(sex, 'bbox', Pg.min(0).round(3), Pg.max(0).round(3), 'eye', eye['L'].round(4), eye['R'].round(4))
    if 'look' in argv:
        T3 = pose(sex, STAND); Q = skin(T3, Pg, W); a1 = mesh('a'+sex, Pg, T); a2 = mesh('b'+sex, Q+[1.1,0,0], T); 
        arms = pose(sex, dict(STAND, upperArmL=(1.5,0,-.2), forearmL=(1.6,0,0), upperArmR=(0,0,2.3), forearmR=(.9,0,0), thighL=(1.4,0,0), shinL=(-1.6,0,0), fingersR=(0,0,-1.5))); a3 = mesh('c'+sex, skin(arms, Pg, W)+[2.4,0,0], T)
        for x in (a1,a2,a3): x.data.shade_smooth()
        look([a1,a2,a3], f'{CACHE}/body_{sex}', [((1.1,.95,-6),(1.1,.95,0),3.9),((7,.95,0),(0,.95,0),3.9),((3.2,1.2,-6),(1.1,.95,0),3.9)], 1280, 720)
