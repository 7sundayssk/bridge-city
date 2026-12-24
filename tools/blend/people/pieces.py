# Turns bodies, heads and clothes into game parts at two levels of detail: pieces.py <m|f> [part ...] -> part_<sex>_<name>.bin + .json (one per part), read by tools/bake-people.mjs
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
from heads import LM
sex, only = argv[0], [a for a in argv[1:] if a != 'look']; f = sex == 'f'; rng = np.random.default_rng(7+f)
b = dict(np.load(f'{CACHE}/body_{sex}.npz')); P, T, W = b['P'], b['T'], b['W']; NB_ = vnorm(P, T); near = Near(P, T); SHOW = []
SUM = lambda W, names, half: W[:,[B[n+k] for n in names for k in 'LR']].sum(1)+.5*W[:,[B[half+'L'],B[half+'R']]].sum(1)
ARM, LEG = ('upperArm','elH','forearm','hand','fingers'), ('thigh','knH','shin','foot'); arm, leg = SUM(W, ARM, 'shH'), SUM(W, LEG, 'hpH')
def limb(Q, kind):
    s = np.where(Q[:,0] < 0, -1., 1.); d, o = (D, np.array([SHX[sex],SHY,0])) if kind == 'arm' else (LG, np.array([HIPX[sex],HIPY,0])); sg = np.stack([s,0*s+1,0*s+1], 1); return (Q*sg-o)@d, sg*d, sg*o, s
class Out:
    def __init__(s, name): s.name, s.h, s.b = name, [], bytearray()
    def add(s, sub, lod, P, N, T=None, uv=None, p0=0, p1=-1, fold=0, ao=1, zone=0, W=None):
        n = len(P); assert n < 65536; ar = lambda v: np.broadcast_to(np.asarray(v, float), (n,)); a, c = P.min(0), P.max(0); q = lambda v, lo, hi: np.clip(np.round((v-lo)/np.maximum(hi-lo, 1e-9)*65535), 0, 65535).astype('<u2')
        N = N/(np.abs(N).sum(1, keepdims=True)+1e-9); ox, oy = N[:,0].copy(), N[:,1].copy(); g = N[:,2] < 0; X, Y = ox[g], oy[g]; ox[g] = (1-abs(Y))*np.where(X < 0, -1, 1); oy[g] = (1-abs(X))*np.where(Y < 0, -1, 1)
        bufs = [q(P, a, c), np.round(np.stack([ox,oy], 1)*32767).astype('<i2')]; ub = [0,0,1,1]
        if T is not None:
            uv = np.zeros((n,2)) if uv is None else uv; u0, u1 = uv.min(0), uv.max(0); ub = [*u0,*u1]; bufs += [q(uv, u0, u1), np.clip(np.round(np.stack([ar(p0),ar(p1)], 1)*2e4), -32767, 32767).astype('<i2'), np.clip(np.round(np.stack([ar(fold)*255,ar(ao)*255,ar(zone),0*ar(0)], 1)), 0, 255).astype('u1')]
            i4 = np.argsort(-W, 1)[:,:4]; w4 = np.take_along_axis(W, i4, 1); w4 /= w4.sum(1, keepdims=True); k = np.round(w4*255).astype(int); k[:,0] += 255-k.sum(1); bufs += [i4.astype('u1'), k.astype('u1'), np.asarray(T).astype('<u2')]
        off = []
        for x in bufs: s.b += b'\0'*(-len(s.b)%4); off.append(len(s.b)); s.b += x.tobytes()
        s.h.append([s.name, sub, lod, n, 0 if T is None else len(T), 1 if T is not None else 2, [round(float(v), 5) for v in [*a,*c]], [round(float(v), 5) for v in ub], off])
        if T is not None and lod == 0: SHOW.append((P, np.asarray(T)))
    def save(s):
        open(f'{CACHE}/part_{sex}_{s.name}.bin', 'wb').write(s.b); json.dump(s.h, open(f'{CACHE}/part_{sex}_{s.name}.json', 'w')); print(s.name, [(h[1], h[2], h[3], h[4]) for h in s.h], len(s.b))
def dec(P, T, n, keep=None):
    if len(T) <= n: return P, T
    o = mesh('d', P, T); bpy.context.view_layer.objects.active = o; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = n/len(T); m.use_collapse_triangulate = True
    if keep is not None:
        g = o.vertex_groups.new(name='k'); [g.add([int(i)], float(min(1, keep[i])), 'REPLACE') for i in range(len(P))]; m.vertex_group = 'k'; m.invert_vertex_group = True; m.vertex_group_factor = 1.0
    bpy.ops.object.modifier_apply(modifier='d'); q = co(o.data); t, _ = tris_of(o.data); bpy.data.objects.remove(o); return q, t
DIRS = None
def occl(P, N, tree, dist=.22, n=28):
    global DIRS
    if DIRS is None: i = np.arange(n)+.5; r = np.sqrt(i/n); a = i*2.39996; DIRS = np.stack([r*np.cos(a), r*np.sin(a), np.sqrt(1-r*r)], 1)
    out = np.zeros(len(P))
    for i in range(len(P)):
        z = Vector(N[i]); x = z.orthogonal().normalized(); y = z.cross(x); o = Vector(P[i])+z*.003; h = 0
        for d in DIRS:
            q = x*d[0]+y*d[1]+z*d[2]; _, fn, _, t = tree.ray_cast(o, q, dist)
            if t is not None and fn.dot(q) < 0: h += 1-(t/dist)**.7
        out[i] = 1-h/n
    return out
def bvh(*ms):
    V, F, k = [], [], 0
    for p, t in ms: V.append(p); F.append(np.asarray(t)+k); k += len(p)
    return BVHTree.FromPolygons([tuple(v) for v in np.concatenate(V)], [tuple(int(i) for i in t) for t in np.concatenate(F)])
def split(T, key):
    # one vertex per (point, key); key is per corner
    k = np.stack([T.ravel(), key.ravel()], 1); u, inv = np.unique(k, axis=0, return_inverse=True); return u[:,0], u[:,1], inv.reshape(-1, 3)
def grid(rows, closed=True):
    # rows: list of (K,3) rings -> points, triangles facing out
    R, K = len(rows), len(rows[0]); V = np.concatenate(rows); t = []
    for r in range(R-1):
        for j in range(K if closed else K-1): a, c = r*K+j, r*K+(j+1)%K; t += [(a,a+K,c),(c,a+K,c+K)]
    return V, np.array(t)
# ---- clothes
def tops():
    H = {'hoodie':(2250,350),'crew':(2400,370),'tee':(1950,300),'jersey':(2350,370),'plaid':(2350,360),'jacket':(2350,360),'parka':(2350,370)}; return H
def legs(): return {'jeans':(1550,280),'cargo':(1550,280),'joggers':(1500,270),'shorts':(950,190)}
RIB = dict(hoodie=(.065,.060),crew=(.065,.060),jacket=(.055,.045),plaid=(0,.055),parka=(0,.05),joggers=(0,.055))
# how far the neckline drops below the simulated one: front, side, nape
DROP = {'crew':(.044,.012,.006),'tee':(.050,.017,.008),'jersey':(.054,.017,.008),'hoodie':(.040,.016,.006),'plaid':(.030,.012,.004),'jacket':(.012,.006,0),'parka':(.016,.008,0)}
def neckline(name, g):
    Q, T, dn = g['P'], g['T'], g['dneck']
    if name not in DROP: return Q, T, None
    L = Q[dn < .0015]; zc = (L[:,2].min()+L[:,2].max())/2; at = abs(np.arctan2(Q[:,0], -(Q[:,2]-zc))); fr, si, bk = DROP[name]; k = np.where(at < math.pi/2, si+(fr-si)*np.cos(at)**2, si+(bk-si)*np.cos(at)**2)
    if k.max() > 0: Q, T = clip(Q, T, dn-k-1e-4)
    e, _ = rim(T, len(Q)); _, _, (d2,) = Near(g['P'], g['T']).find(Q[e], (dn[:,None],)); return Q, T, Q[e][d2[:,0] < max(DROP[name])+.004]
def garment(name, t0, t1):
    g = dict(np.load(f'{CACHE}/g_{sex}_{name}.npz')); top = name in tops(); Q, TQ, WQ = g['P'], g['T'], g['W']; NS = vnorm(g['S'], TQ); R = np.linalg.inv(np.tensordot(WQ, pose(sex, STAND), 1)[:,:,:3]); NQ = np.einsum('nij,nj->ni', R, NS); NQ /= np.linalg.norm(NQ, axis=1, keepdims=True); G = g['G0']; o = Out(name); nr = Near(Q, TQ); BP = skin(pose(sex, STAND), P, W); tree = bvh((g['S'], TQ), (BP, T)); AO = None
    e, _ = rim(TQ, len(Q)); hem = G[e,1].min(); tl, _, _, _ = limb(G, 'arm' if top else 'leg'); wr = tl[(g['arm'] > .6)].max() if top else 0; rb = RIB.get(name, (0,0))
    rbf = np.maximum(np.where(g['arm'] < .5, rb[0]-(G[:,1]-hem), -1) if rb[0] else -1, np.where(g['arm'] > .5, tl-(wr-rb[1]), -1) if top and rb[1] else (rb[1]-(G[:,1]-hem) if rb[1] else -1))*np.ones(len(Q)); rbf = np.maximum(rbf, -.5)
    QC, TC, _ = neckline(name, g)
    for lod, n in ((0,t0),(1,t1)):
        V, F = dec(QC, TC, n, None); H, d, (p, w, nn, a, l, r, s, sn, gy) = nr.find(V, (Q, WQ, NQ, g['arm'], g['leg'], rbf, g['S'], NS, G)); nn /= np.linalg.norm(nn, axis=1, keepdims=True); sn /= np.linalg.norm(sn, axis=1, keepdims=True); p = V if lod else p.copy()
        rr, E1 = rim(F, len(p)); dg = np.bincount(E1.ravel(), minlength=len(p)).clip(1)[:,None]              # sewn edges run smooth, they are not torn
        for _ in range(6): m = np.zeros_like(p); np.add.at(m, E1[:,0], p[E1[:,1]]); np.add.at(m, E1[:,1], p[E1[:,0]]); p[rr] = (p*.45+m/dg*.55)[rr]
        ao = occl(s, sn, tree) if not lod else occl(s, sn, tree, n=28); ao = .28+.72*ao
        # charts: 0 front, 1 back, 2/3 sleeves
        c = p[F].mean(1); A_, Bz, zc = (.200,.135,-.012) if top else (.172,.120,-.012); fa = a[F].mean(1) > .5; th = np.arctan2(c[:,0]/A_, -(c[:,2]-zc)/Bz)
        if not top: tt, dr, og, sg = limb(c, 'leg'); ax = og+tt[:,None]*dr; k = ss(.88, .80, c[:,1]); th = np.where(k > .5, np.arctan2(c[:,0]-ax[:,0], -(c[:,2]-ax[:,2])), th)
        z = np.where(fa&top, np.where(c[:,0] < 0, 2, 3), np.where(abs(th) < math.pi/2, 0, 1)); key = np.repeat(z[:,None], 3, 1)
        if top:                                                          # sleeves: cut the wrap at the inside of the arm
            tt, dr, og, sg = limb(p, 'arm'); q = p-(og+tt[:,None]*dr); side = np.stack([sg*math.cos(A), 0*sg+math.sin(A), 0*sg], 1); sth = np.arctan2((q*side).sum(1), -q[:,2]); sth = np.where(sth < -math.pi/2, sth+2*math.pi, sth); cc = sth[F]; hi = (cc.max(1)-cc.min(1) > math.pi)&(z > 1); wrap = (cc < math.pi/2+.0)&hi[:,None]&(cc < cc.max(1)[:,None]-math.pi); key = key+wrap*8
        v, kk, F = split(F, key); z = kk&7; wrp = kk >= 8; x, y = p[v,0], p[v,1]; pv = p[v]
        thf = np.arctan2(x/A_, -(pv[:,2]-zc)/Bz); thb = np.arctan2(x/A_, (pv[:,2]-zc)/Bz); X = A_*np.where(z == 1, thb, thf); Y = y.copy()
        if top: sl = z > 1; X = np.where(sl, (sth[v]+wrp*2*math.pi)*.062, X); Y = np.where(sl, tt[v], Y)
        else: tt, dr, og, sg = limb(pv, 'leg'); ax = og+tt[:,None]*dr; q = pv-ax; tl_ = np.where(z == 1, np.arctan2(q[:,0], q[:,2]), np.arctan2(q[:,0], -q[:,2])); k = ss(.88, .80, y); X = X*(1-k)+(ax[:,0]+.078*tl_)*k
        if top and name != 'parka': X = np.where((z < 2), np.clip(X, -.60, .60), X)
        near_el = gs(tt[v] if top else tt, UA if top else TH, .11)*(a[v] if top else 1)
        zone = np.where(z == 0, 1, np.where(z == 1, 2, 0)); U = np.stack([X, Y], 1); fold = .16+.22*near_el; p0 = np.where(z > 1, tt[v], y) if top else y
        PV, NV, UV_, P0, P1, FO, AOv, ZN, WV = pv, nn[v], U, p0, r[v], fold, ao[v], zone, w[v]
        if not lod:                                                      # every edge turns in, so cloth has thickness
            er, E2 = rim(F0 := np.stack([v[F[:,0]],v[F[:,1]],v[F[:,2]]], 1), len(p)); out = np.zeros_like(p); 
            op = {}
            for t in F0:
                for i in range(3): k2 = (min(t[i],t[(i+1)%3]), max(t[i],t[(i+1)%3])); op[k2] = t[(i+2)%3]
            for i, j in E2: m = (p[i]+p[j])/2-p[op[(min(i,j),max(i,j))]]; ed = p[j]-p[i]; ed /= np.linalg.norm(ed)+1e-9; m = m-ed*(m@ed); m /= np.linalg.norm(m)+1e-9; out[i] += m; out[j] += m
            out /= np.linalg.norm(out, axis=1, keepdims=True)+1e-9; thick = .0055 if name in ('jacket','parka','hoodie','crew') else .0028; nv = len(pv); fm = {}
            for q, (i, vv) in enumerate(zip(v, z)): fm.setdefault(i, q)
            ei = np.where(er)[0]; pos = {i: k for k, i in enumerate(ei)}; m = len(ei); b0 = np.array([fm[i] for i in ei]); r1 = p[ei]-nn[ei]*thick+out[ei]*.0012; r2 = p[ei]-nn[ei]*(thick+.001)-out[ei]*.028; FF = []
            es = {tuple(e_) for e_ in E2.tolist()}
            for t in F0:
                for i in range(3):
                    x0, x1 = int(t[i]), int(t[(i+1)%3])
                    if (min(x0,x1), max(x0,x1)) in es: i0, i1 = pos[x0], pos[x1]; FF += [(nv+2*m+i0,nv+i0,nv+2*m+i1),(nv+2*m+i1,nv+i0,nv+i1),(nv+i0,nv+m+i0,nv+i1),(nv+i1,nv+m+i0,nv+m+i1)]
            F = np.concatenate([F, np.array(FF)]); cat = lambda a_, *q: np.concatenate([a_, *q]); PV = cat(PV, r1, r2, p[ei]); NV = cat(NV, out[ei], -nn[ei], nn[ei]*.6+out[ei]*.8); rep = lambda a_: cat(a_, a_[b0], a_[b0], a_[b0]); UV_, P0, P1, FO, ZN, WV = map(rep, (UV_, P0, P1, FO, ZN*0+ZN, WV)); ZN[nv:] = 0; AOv = cat(AOv, AOv[b0]*.7, AOv[b0]*.25, AOv[b0])
        o.add('body', lod, PV, NV, F, UV_, P0, P1, FO, AOv, ZN, WV)
    if top: collar(o, name, g, tree)
    o.save()
def collar(o, name, g, tree):
    Q, G = g['P'], g['G0']; L = neckline(name, g)[2]; c = np.array([0, 0, (L[:,2].min()+L[:,2].max())/2]); a = np.arctan2(L[:,0], -(L[:,2]-c[2])); s = np.argsort(a); a, L = a[s], L[s]; wt = lambda p: smooth_w(p)
    for lod, K in ((0,34),(1,9)):
        t = np.linspace(-math.pi, math.pi, K, endpoint=False); C = np.stack([np.interp(t, a, L[:,k], period=2*math.pi) for k in range(3)], 1); C = (np.roll(C, 1, 0)+C*2+np.roll(C, -1, 0))/4; O = np.stack([np.sin(t), 0*t, -np.cos(t)], 1); at = abs(t); bk = ss(.45, 2.5, at); U = np.array([0,1.,0]); wob = .5*np.sin(5*t+1)+.35*np.sin(9*t+2.2)+.3*np.sin(3*t+.4)
        if name in ('hoodie','parka'):
            fur = name == 'parka'; big = 1.25 if fur else 1; row = [(-.016*np.ones(K),-.020+0*bk),(-.018-.002*bk,-.002+.014*bk),(-.014+.002*bk,.007+.027*bk),(-.003+.010*bk,.010+.030*bk),(.009+.022*bk,.004+.018*bk),(.016+.036*bk,-.010-.012*bk),(.015+.040*bk,-.026-.060*bk),(.006+.028*bk,-.034-.098*bk),(-.004+.006*bk,-.030-.092*bk)]
            rings = [C+O*((ou+wob*.0045*(0 < i < 8)*(1+bk))*big)[:,None]+U*((up+wob[::-1]*.003*(0 < i < 8))*big)[:,None] for i, (ou, up) in enumerate(row)]; 
            for r in rings[3:]:                                         # lie on the shoulders, not in them
                h, d, (nn,) = Near(Q, g['T']).find(r, (vnorm(Q, g['T']),)); k = ((r-h)*nn).sum(1); r += nn*np.maximum(0, .006-k)[:,None]
            V, F = grid(rings); sub, rib = 'hood', -1; per = .30
        elif name == 'jacket': V, F = grid([C+O*ou+U*up for ou, up in ((.000,-.006),(.003,.018),(-.001,.040),(-.005,.050),(-.010,.047),(-.011,.020),(-.009,-.012))]); sub, rib = 'stand', .01; per = .1
        elif name == 'plaid':
            pt = gs(at, .42, .16)*(at > .10); op = ss(.16, .02, at); V, F = grid([C+O*(ou+pt*k1-op*.0)[:,None]+U*(up-pt*k2)[:,None] for ou, up, k1, k2 in ((-.004,-.010,0,0),(-.004,.016,0,0),(-.003,.030,0,0),(.004,.034,0,0),(.013,.022,.004,.010),(.019,.000,.010,.030),(.017,-.001,.010,.030),(.009,.018,.002,.010))]); sub, rib = 'collar', -1; per = .1
        else: V, F = grid([C+O*ou+U*up for ou, up in ((.0015,-.006),(.0025,.004),(-.001,.014),(-.005,.0185),(-.009,.016),(-.010,-.006))]); sub, rib = 'collar', .01; per = .1
        # which way do the triangles look?
        N = vnorm(V, F); mid = V.reshape(-1, K, 3)[1]; sgn = np.sign((N.reshape(-1, K, 3)[1 if name not in ('hoodie','parka') else 5]*O).sum()); F = F if sgn > 0 else F[:,[0,2,1]]; N = vnorm(V, F)
        _, _, (w,) = near.find(V, (W,)); w[:,[B[n+k] for n in ('upperArm','forearm','shH','elH') for k in 'LR']] *= .35; w /= w.sum(1, keepdims=True); R = len(V)//K; tt = np.tile(t, R); v = np.repeat(np.arange(R), K)*.02;
        key = np.zeros_like(F); key[(abs(tt[F]).max(1) > 2.5)&(tt[F].max(1) > 0)&(tt[F].min(1) < 0)] = 1; key = key*(tt[F] < 0); vi, kk, F2 = split(F, key); ao = occl(V, N, bvh((Q, g['T']), (P, T), (V, F)), .10)
        o.add(sub, lod, V[vi], N[vi], F2, np.stack([(tt[vi]+kk*2*math.pi)*.085, v[vi]], 1), V[vi,1], rib, .25 if sub == 'hood' else .05, ao[vi], 0, w[vi])
# ---- skin
def skinpart(name, field, n0, n1, bump=None):
    o = Out(name); Q, F = clip(P, T, field, False); _, _, (w,) = near.find(Q, (W,)); nr = Near(Q, F); tree = bvh((P, T))
    for lod, n in ((0,n0),(1,n1)):
        V, F2 = dec(Q, F, n); _, _, (p, w2, nn) = nr.find(V, (Q, w, NBof(Q))); nn /= np.linalg.norm(nn, axis=1, keepdims=True); kind = 'arm' if p[:,1].min() > .5 else 'leg'; t, dr, og, sg = limb(p, kind); q = p-(og+t[:,None]*dr); o.add('', lod, V, nn, F2, np.stack([np.arctan2(q[:,0], -q[:,2])*.045, t], 1), p[:,1] if kind == 'leg' else t, -1, 0, occl(V, nn, tree, .08), 0, w2)
    o.save()
def NBof(Q): _, _, (n,) = near.find(Q, (NB_,)); return n/np.linalg.norm(n, axis=1, keepdims=True)
def head():
    h = np.load(f'{CACHE}/heads.npz'); Q, F, w = h[f'P_{sex}'], h[f'T_{sex}'], h[f'W_{sex}'].copy(); L = LM[sex]; ex, ey, ez = L['eye']; x, y, z = Q.T; ax = abs(x)
    # the upper lid rides on its own bone, so people blink
    lw = ss(ey+.0118, ey+.0062, y)*ss(ey-.0010, ey+.0010, y)*ss(.0185, .0150, abs(ax-ex))*ss(-.115, -.121, z)
    for K, s in (('L',-1),('R',1)): k = lw*(x*s > 0); w *= (1-k)[:,None]; w[:,B['lid'+K]] += k
    keep = np.zeros(len(Q)); keep += .9*(np.hypot((ax-ex)/.024, (y-ey)/.016) < 1)*(z < -.10); keep += .8*(np.hypot(ax/.036, (y-L['lip'])/.017) < 1)*(z < -.11); keep += .7*(np.hypot(ax/.022, (y-L['tip'][0]+.006)/.016) < 1)*(z < -.12); keep += .35*(ax > .078)*(abs(y-L['ear']) < .035)*(z > -.05); keep = np.clip(keep, 0, .95)
    o = Out('head'); nr = Near(Q, F); hs = [h[f'{sex}{i}'] for i in range(4)]; ns = [vnorm(q, F) for q in hs]; n0 = vnorm(Q, F); tree = bvh((Q, F))
    for lod, n in ((0,3200),(1,330)):
        V, F2 = dec(Q, F, n, keep if not lod else keep*.5); _, _, r = nr.find(V, (Q, w, n0, *hs, *ns)); p, w2, nn = r[:3]; a = np.arctan2(p[:,0], -(p[:,2]+.050)); o.add('', lod, V, nn, F2, np.stack([a*.085, p[:,1]], 1), 0, 0, 0, occl(V, nn, tree, .05), 0, w2)
        for i in range(4): o.add(f'{i}', lod, r[3+i]+(V-p), r[7+i])
    o.save()
# ---- hair: a shell close to the skull and ribbons of strands over it
HAIR = dict(buzz=dict(n=0, vol=(.003,.002)), short=dict(n=270, len=.044, w=.019, vol=(.012,.005), lift=.22, fwd=.75, jit=.13, seg=3), fade=dict(n=230, len=.034, w=.018, vol=(.012,.0012), lift=.35, fwd=.65, topo=1, seg=3), messy=dict(n=225, len=.070, w=.022, vol=(.016,.009), lift=.24, fwd=.55, jit=.22), cowlick=dict(n=300, len=.050, w=.019, vol=(.014,.006), lift=.5, fwd=.1, jit=.2, seg=3), curls=dict(n=300, len=.036, w=.022, vol=(.032,.022), lift=1.5, fwd=0, jit=1.2, curl=1, seg=3), long=dict(n=112, len=.36, w=.044, vol=(.016,.011), lift=.02, down=1, seg=9, jit=.05), bun=dict(n=150, len=.12, w=.030, vol=(.013,.008), lift=.05, to=(0,1.772,.052), jit=.07), ponytail=dict(n=150, len=.12, w=.030, vol=(.013,.008), lift=.05, to=(0,1.752,.056), jit=.07))
def hairline(p):
    zc = -.05; ear = np.array([1.68, 2.10]); a = abs(np.arctan2(p[:,0], -(p[:,2]-zc))); m = 0 if f else 1
    hl = np.interp(a, [0,.50,.80,1.02,1.25,1.40,1.60,1.66,2.12,2.24,2.55,3.15], [1.7830,1.7850+.004*m,1.772+.004*m,1.748,1.728,1.700-.006*m,1.700-.006*m,1.7260,1.7260,1.680,1.640,1.634]); return p[:,1]-hl
def groom(style, name=None, field=None):
    h = np.load(f'{CACHE}/heads.npz'); Q, F = h[f'P_{sex}'], h[f'T_{sex}']; N = vnorm(Q, F); H = HAIR[style] if name is None else {}; beard = name is not None; o = Out(name or 'hair_'+style); hf = hairline(Q) if not beard else field(Q); nr = Near(Q, F)
    if beard: H = HAIRB[style]
    cr = np.array([.012,1.815,-.010]); up = np.array([0,1.,0]); topk = lambda p: ss(1.755, 1.795, p[:,1]) if not beard else np.zeros(len(p)); to = H.get('to')
    def flow(p, n):
        away = p-cr; fw = np.array([0,-.1,-1.]); d = away/np.linalg.norm(away, axis=1, keepdims=True)
        if beard: d = np.stack([np.sign(p[:,0])*.35*(1 if style == 'full' else 2.2), 0*p[:,0]-1, 0*p[:,0]], 1)
        elif H.get('down'): d = np.stack([np.where(p[:,0] > .016, 1, -1)*1.6*topk(p), -.25-.75*(1-topk(p)), .26-.16*topk(p)*(p[:,2] < -.06)-.40*ss(1.72, 1.66, p[:,1])], 1)  # from the parting over the temples and ears
        elif to is not None: d = np.array(to)-p
        else: k = topk(p)[:,None]; d = d*(1-H.get('fwd', 0)*k)+fw*H.get('fwd', 0)*k+np.array([.35,0,0])*k+np.array([0,-.8,.35])*(1-k)
        d = d-n*(d*n).sum(1, keepdims=True); return d/(np.linalg.norm(d, axis=1, keepdims=True)+1e-9)
    base = H.get('vol', (.002,.002)); off = lambda p: base[1]+(base[0]-base[1])*topk(p)
    def headw(p):
        w = np.zeros((len(p),NB)); k = ss(1.47, 1.60, p[:,1]) if H.get('down') or style == 'ponytail' else 1.; w[:,B['head']] = k; w[:,B['chest']] = 1-k; return w
    # shell
    SV, SF = clip(Q, F, hf); _, _, (sn,) = nr.find(SV, (N,)); sh = hairline(SV) if not beard else field(SV); d = off(SV)*ss(0, .014 if beard else .030, sh)+.0006; big = SV+sn*d[:,None]
    if style == 'curls': big += sn*(.004*np.sin(SV[:,0]*230)*np.sin(SV[:,1]*210)*np.sin(SV[:,2]*190))[:,None]
    ribs = []
    if H.get('n'):
        tri = SF[(sh[SF] > (.002 if not beard else .0015)).all(1)]
        if H.get('topo'): tri = tri[SV[tri].mean(1)[:,1] > 1.752]
        ar = np.linalg.norm(np.cross(SV[tri[:,1]]-SV[tri[:,0]], SV[tri[:,2]]-SV[tri[:,0]]), axis=1); ar *= 1+1.2*topk(SV[tri].mean(1))+(1.5*gs(sh[tri].mean(1), .004, .006)); cum = np.cumsum(ar)/ar.sum(); n = H['n']; pick = tri[np.searchsorted(cum, (np.arange(n)+rng.random(n))/n)]; w = rng.dirichlet((1,1,1), n); p = np.einsum('nk,nkj->nj', w, SV[pick]); nn = np.einsum('nk,nkj->nj', w, sn[pick]); nn /= np.linalg.norm(nn, axis=1, keepdims=True); S = H.get('seg', 4); jit = H.get('jit', .16); d = flow(p, nn); d += rng.normal(0, jit, (n,3)); L = H['len']*(.7+.6*rng.random(n)) if not H.get('down') else (p[:,1]-1.475)*1.12+.05*topk(p)+.05*rng.random(n); lay = rng.random(n); mn = off(p)*(.80+.55*lay)+.0015
        if to is not None: L = np.linalg.norm(np.array(to)-p, axis=1)*1.02+.01
        body_near = near if H.get('down') else None; cur = p+nn*(mn*.5)[:,None]; rows = [cur]; ns = [nn]; dirs = []
        d = d+nn*(H['lift'])*(.5+.8*topk(p))[:,None]*(.6+.8*lay)[:,None]; d /= np.linalg.norm(d, axis=1, keepdims=True); ph = rng.random(n)*6.28
        for s_ in range(S):
            st = L/S; dirs.append(d.copy()); cur = cur+d*st[:,None]; hq, dd, (hn,) = nr.find(cur, (N,)); hn /= np.linalg.norm(hn, axis=1, keepdims=True); sd = ((cur-hq)*hn).sum(1); push = np.maximum(0, mn-sd); cur = cur+hn*push[:,None]
            if H.get('down'): cur = cur-hn*(np.maximum(0, sd-mn*1.15)*.85*ss(1.585, 1.63, cur[:,1]))[:,None]  # lie on the head, do not stand off it
            if body_near is not None and s_ > 2: bq, bd, (bn,) = near.find(cur, (NB_,)); sd2 = ((cur-bq)*bn).sum(1); cur = cur+bn*np.maximum(0, .026+.012*lay-sd2)[:,None]*(cur[:,1] < 1.60)[:,None]
            rows.append(cur); ns.append(hn); fl = flow(cur, hn); g_ = H.get('down')
            if H.get('curl'): ph += 1.7; d = d+np.stack([np.sin(ph), np.cos(ph*1.3), np.cos(ph)], 1)*.9
            elif g_: k = ss(1.68, 1.61, cur[:,1])[:,None]; d = (d*.3+fl*.8)*(1-k)+(d*.35+np.array([0,-1,0])*.8+np.stack([-9*(cur[:,0]-np.clip(cur[:,0], -.082-.02*lay, .082+.02*lay)), 0*lay, -9*(cur[:,2]-np.clip(cur[:,2], -.085, .055+.02*lay))], 1))*k+rng.normal(0, .03, (n,3)) 
            elif to is not None: d = np.array(to)-cur+hn*.01
            else: d = d*.62+fl*.42-up*(.10+.12*(1-topk(cur)))[:,None]+rng.normal(0, jit*.35, (n,3))
            d /= np.linalg.norm(d, axis=1, keepdims=True)+1e-9
        dirs.append(dirs[-1]); ribs.append((rows, ns, dirs, H['w']*(.7+.6*rng.random(n)), rng.random(n), lay, S))
    if style == 'ponytail':
        n = 34; S = 7; r = rng.random(n)**.5*.016; a = rng.random(n)*6.28; t0 = np.array(to); cur = t0+np.stack([np.cos(a)*r, np.sin(a)*r, 0*r+.012], 1); rows, ns, dirs = [cur], [np.stack([np.cos(a), .2+0*a, .8+np.sin(a)*0], 1)], []; d = np.stack([np.cos(a)*.18, .25+0*a, 1+0*a], 1)
        for s_ in range(S): d /= np.linalg.norm(d, axis=1, keepdims=True); dirs.append(d.copy()); cur = cur+d*(.30/S*(.85+.3*rng.random(n)))[:,None]; cur[:,2] = np.maximum(cur[:,2], np.interp(cur[:,1], [1.40,1.50,1.60,1.75], [.125,.085,.045,.05])+.012); rows.append(cur); ns.append(ns[0]); d = d*.45+np.array([0,-1.,.02])*.75-np.stack([np.cos(a)*.03, 0*a, 0*a], 1)
        dirs.append(dirs[-1]); ns = [x/np.linalg.norm(x, axis=1, keepdims=True) for x in ns]; ribs.append((rows, ns, dirs, .017*(.8+.5*rng.random(n)), rng.random(n), rng.random(n), S))
    ball = None
    if style == 'bun':
        bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=11, radius=1); m = bpy.context.object; q = co(m.data); t, _ = tris_of(m.data); bpy.data.objects.remove(m); th = np.arctan2(q[:,1], q[:,0]); q = q*(1+.05*np.sin(th*7+q[:,2]*9))[:,None]; ball = (np.stack([q[:,0]*.036, q[:,1]*.034, q[:,2]*.027], 1)+np.array(to)+[0,.004,.020], t, th)
    for lod in (0,1):
        V, F2 = dec(big, SF, 460 if not lod else 110); _, _, (vn, src) = Near(big, SF).find(V, (vnorm(big, SF), SV)); vn /= np.linalg.norm(vn, axis=1, keepdims=True); h_ = hairline(src) if not beard else field(src); fd = flow(src, vn); cols = [(V, vn, F2, fd, .35*np.ones(len(V)), .5*np.ones(len(V)), np.interp(h_, [0,.012], [.55,.75]), 255*np.ones(len(V)))]
        if ball and lod: q, t, th = ball; q, t = dec(q, t, 60); th = q[:,0]*0
        elif ball: q, t, th = ball
        if ball: bn = vnorm(q, t); cols.append((q, bn, t, np.cross(bn, [0,0,1.])+[0,0,.35], .5*np.ones(len(q)), .4*np.ones(len(q)), .55+.35*np.clip(bn[:,1], 0, 1), 255*np.ones(len(q))))
        for rows, ns, dirs, wd, seed, lay, S in ribs:
            pick = np.arange(len(wd)) if not lod else np.arange(0, len(wd), 9 if S < 6 else 5); rr = range(S+1) if not lod else ([0, S//2, S]); wm = wd*(1 if not lod else 2.3); K = len(pick); vs, nv, dv, tp, sd, la, ao = [], [], [], [], [], [], []
            for r in rr:
                u = r/S; c, n_, d_ = rows[r][pick], ns[r][pick], dirs[r][pick]; s_ = np.cross(n_, d_); s_ /= np.linalg.norm(s_, axis=1, keepdims=True)+1e-9; wk = (wm[pick]*np.interp(u, [0,.25,.7,1], [.75,1,.95,.62]))[:,None]
                for q in (-1,1): vs.append(c+s_*wk*.5*q-n_*wk*.10); nv.append(n_+s_*q*.45); dv.append(d_); tp.append(np.full(K, u)); sd.append(seed[pick]); la.append(np.full(K, 0. if q < 0 else 254.)); ao.append(np.interp(u, [0,.35,1], [.60,.90,1])*(.72+.28*lay[pick]))
            t = [(a_+K*2*r+0, a_+K*2*r+K, a_+K*2*r+2*K) for r in range(len(rr)-1) for a_ in range(K)]+[(a_+K*2*r+K, a_+K*2*r+3*K, a_+K*2*r+2*K) for r in range(len(rr)-1) for a_ in range(K)]
            cols.append((np.concatenate(vs), np.concatenate(nv), np.array(t), np.concatenate(dv), np.concatenate(tp), np.concatenate(sd), np.concatenate(ao), np.concatenate(la)))
        k = 0; TT = []
        for q in cols: TT.append(q[2]+k); k += len(q[0])
        V, n_, dv, tp, sd, ao, la = (np.concatenate([q[i] for q in cols]) for i in (0,1,3,4,5,6,7)); n_ = n_/np.linalg.norm(n_, axis=1, keepdims=True); dv = dv/(np.linalg.norm(dv, axis=1, keepdims=True)+1e-9); o.add('', lod, V, n_, np.concatenate(TT), dv[:,:2], dv[:,2], tp, sd, ao, la, headw(V))
    o.save()
HAIRB = dict(short=dict(n=150, len=.012, w=.008, vol=(.0022,.0022), lift=.25, fwd=0, jit=.25, seg=2), full=dict(n=165, len=.030, w=.014, vol=(.007,.007), lift=.45, fwd=0, jit=.22, seg=3), moustache=dict(n=100, len=.018, w=.010, vol=(.0085,.0085), lift=.35, fwd=0, jit=.15, seg=3))
def beardf(style):
    L = LM[sex]
    def fn(p):
        x, y, z = p.T; ax = abs(x); a = abs(np.arctan2(x, -(z+.05))); line = np.interp(a, [0,.35,.60,.9,1.25,1.45,1.6], [L['sub']-.001,L['sub']-.001,L['lip']+.004,1.648,1.668,1.690,1.700]); lo = np.interp(a, [0,.6,1.2,1.6], [1.566,1.568,1.590,1.625]); mouth = np.hypot(ax/(L['mw']+.002), (y-(L['lip']-.001))/.0120)-1; nose = np.hypot(ax/.016, (y-L['sub']-.003)/.0055)-1
        mus = np.minimum(np.minimum((L['mw']+.007-ax), y-(L['lip']+.003)-.0*ax), (L['sub']+.001)-y-.10*ax); v = np.minimum.reduce([line-y, y-lo, mouth*.010, (1.56-a)*.08, nose*.006]); return np.minimum.reduce([mus, nose*.006, -.1625+13*x*x-z]) if style == 'moustache' else np.where(z < -.02, v, -1)
    return fn
JOBS = {'head': head, 'hand': lambda: skinpart('hand', np.where(arm > .5, limb(P, 'arm')[0]-(UA+FA-.05), -1), 1040, 130), 'arm': lambda: skinpart('arm', np.where(arm > .3, limb(P, 'arm')[0]-.07, -1), 1300, 190), 'shin': lambda: skinpart('shin', np.where(leg > .5, np.minimum(limb(P, 'leg')[0]-.24, P[:,1]-.055), -1), 800, 110)}
for k, (a, c) in {**tops(), **legs()}.items(): JOBS[k] = (lambda k=k, a=a, c=c: garment(k, a, c))
for k in HAIR: JOBS['hair_'+k] = (lambda k=k: groom(k))
if not f:
    for k in HAIRB: JOBS['beard_'+k] = (lambda k=k: groom(k, 'beard_'+k, beardf(k)))
for k, fn in JOBS.items():
    if (only and k in only) or (not only and (k not in {**tops(), **legs()} or os.path.exists(f'{CACHE}/g_{sex}_{k}.npz'))): fn()
if 'look' in argv:
    obs = []; x = 0
    for p, t in SHOW: o = mesh('s', p+[x,0,0], t); o.data.shade_smooth(); obs.append(o)
    c = np.concatenate([p for p, _ in SHOW]); m = (c.min(0)+c.max(0))/2; s = max(np.ptp(c[:,1]), np.ptp(c[:,0])*.56)*1.9; look(obs, f'{CACHE}/pieces_{sex}', [((m[0]-2.5,m[1]+.4,-4),tuple(m),s)], 960, 540)
