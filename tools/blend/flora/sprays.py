# Models the twigs of every plant in the city, leaf by leaf, and photographs them straight on into texture tiles.
#   DOT_LOCAL=1 ~/renders/bc-night/blender -P tools/blend/flora/sprays.py -- <out folder> <summer|winter> name,name   (all of them: tools/blend/flora/all.sh)
# One tile = one twig lying across the picture from the lower left corner (where it leaves the branch) to the upper right (its tip), so a
# square card folds across its middle and hangs like a real spray. Four pictures of each: colour, normal, hollows (ao), light coming through.
# tools/blend/flora/pack.py joins the tiles. Everything here is made in code: no photo, no download.
import bpy, sys, os, math, time
import numpy as np
A = sys.argv[sys.argv.index('--') + 1:]
OUT, WIN = A[0], A[1] == 'winter'
ONLY = A[2].split(',')
os.makedirs(OUT, exist_ok=True)
pi, sin, cos = math.pi, np.sin, np.cos

def lin(h):
    v = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)
def unit(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)

class Mesh:  # loose bag of quads with a colour, a see-through share and a wax share per corner point
    def __init__(s): s.v, s.f, s.c, s.t, s.n = [], [], [], [], 0
    def add(s, v, f, c, t):
        s.c.append(np.broadcast_to(c, v.shape).reshape(-1, 3)); v = v.reshape(-1, 3); s.v.append(v); s.f.append(f + s.n); s.t.append(np.broadcast_to(t, (len(v),)).ravel()); s.n += len(v)
    def make(s, name):
        v, f = np.concatenate(s.v), np.concatenate(s.f); m = bpy.data.meshes.new(name)
        m.vertices.add(len(v)); m.vertices.foreach_set('co', v.astype(np.float32).ravel())
        m.loops.add(len(f) * 4); m.loops.foreach_set('vertex_index', f.astype(np.int32).ravel())
        m.polygons.add(len(f)); m.polygons.foreach_set('loop_start', np.arange(len(f), dtype=np.int32) * 4)
        m.polygons.foreach_set('use_smooth', np.ones(len(f), dtype=bool)); m.update(calc_edges=True)
        a = m.attributes.new('col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[np.concatenate(s.c), np.ones(len(v))].astype(np.float32).ravel())
        a = m.attributes.new('tr', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.concatenate(s.t).astype(np.float32)); return m

def grid(k, R, C):  # faces of k grids of R x C points
    r, c = np.meshgrid(np.arange(R - 1), np.arange(C - 1), indexing='ij'); q = (r * C + c).ravel(); f = np.stack([q, q + 1, q + C + 1, q + C], 1); return (f[None] + (np.arange(k) * R * C)[:, None, None]).reshape(-1, 4)

# ---------- leaves
SHAPE = {
    'ovate': lambda t: np.clip(sin(pi * t ** .74), 0, 1) ** .80 * (1.10 - .34 * t) * (1 - .55 * np.clip(t - .80, 0, 1) / .2 * .8),
    'lance': lambda t: np.clip(sin(pi * t ** .82), 0, 1) ** 1.0,
    'delta': lambda t: np.clip(sin(pi * t ** .46), 0, 1) ** .72 * (1.12 - .50 * t),
    'round': lambda t: np.clip(sin(pi * t ** .62), 0, 1) ** .60 * (1.04 - .18 * t),
    'heart': lambda t: np.clip(sin(pi * t ** .50), 0, 1) ** .74 * (1.12 - .46 * t)}
def leaves(M, r, P, D, N, L, sp, tone):
    k = len(L); 
    if not k: return
    P, D, N, L, tone = map(np.asarray, (P, D, N, L, tone)); D = unit(D); N = unit(N - D * (N * D).sum(1, keepdims=True)); X = np.cross(D, N)
    nt = sp.get('teeth', 0); nv = sp.get('veins', 7); R = 4 * max(nt, 5) + 1; s = np.array([-1, -.8, -.55, -.3, -.10, 0, .10, .3, .55, .8, 1]) if L.mean() > .03 else np.array([-1, -.5, 0, .5, 1]); C = len(s)
    t = np.linspace(0, 1, R)[None, :, None]; s = s[None, None, :]; q = lambda a, b: (a + (b - a) * r.random(k))[:, None, None]
    off = sp.get('skew', 0) * np.where(r.random(k) < .5, 1, -1)[:, None, None]; tt = np.clip((t - np.maximum(off * np.sign(s), 0)) / (1 - np.maximum(off * np.sign(s), 0)), 0, 1)
    hw = SHAPE[sp['shape']](tt) * sp['w'] * q(.86, 1.14)
    saw = ((t * nt) % 1) ** .7 if nt else t * 0  # teeth lean toward the tip
    hw = hw * (1 + sp.get('serr', .08) * (saw - .5) * np.minimum(1, 6 * (1 - t)))
    x = s * hw; y = t + 0 * s
    ph = t * nv - np.abs(s) * sp.get('vs', 1.6) * sp['w'] * nv * .42; fr = .5 + .5 * cos(2 * pi * ph)  # 1 on a side vein
    cv = q(*sp.get('curl', (-.15, 1.0))); fo = np.tan(q(*sp.get('fold', (.08, .55)))); z = np.abs(x) * fo + sp.get('pleat', .010) * (fr - .5) * np.minimum(1, np.abs(s) * 4) * np.minimum(1, 4 * (1 - t)) + q(-.05, .05) * sin(t * 9 + q(0, 6)) * np.abs(s)
    x = x + q(-.10, .10) * sin(pi * t); yy = np.where(np.abs(cv) < 1e-3, y, sin(cv * y) / cv) - z * sin(cv * y) * .5; zz = z * cos(cv * y) - (1 - cos(cv * y)) / cv
    v = P[:, None, None] + L[:, None, None, None] * (x[..., None] * X[:, None, None] + yy[..., None] * D[:, None, None] + zz[..., None] * N[:, None, None])
    pal = sp['pal']; g = np.clip(tone, 0, .9999) * (len(pal) - 1); i = g.astype(int); col = pal[i] + (pal[i + 1] - pal[i]) * (g - i)[:, None]; col = col * (1 + (r.random((k, 3)) - .5) * [.16, .06, .20])
    rib = np.exp(-(np.abs(x - q(0, 0)) * L[:, None, None] / .0013) ** 2) * (np.abs(s) < .2) * (1 - .5 * t); side = np.clip((fr - .55) / .45, 0, 1) * (L.mean() > .035) * (1 - .5 * np.abs(s)) * np.minimum(1, 4 * (1 - t))
    a = np.clip(.55 * rib + .16 * side, 0, 1)[..., None]; c = col[:, None, None] * (1 - .14 * (1 - fr) * (np.abs(s) > .05))[..., None] * (1 - .10 * (1 - np.abs(s)))[..., None]; c = c * (1 - a) + sp['rib'] * a
    if sp.get('brown'): e = np.clip((np.abs(s) - .55) / .45, 0, 1)[..., None] * (r.random(k) < sp['brown'])[:, None, None, None] * .7; c = c * (1 - e) + lin('#7a5a2c') * e
    tr = sp.get('tr', .46) * (1 - .55 * rib - .30 * side) * q(.85, 1.15); M.add(v, grid(k, R, C), c, tr.ravel())
def tube(M, p, rad, c, sides=6, tr=0.):
    p = np.asarray(p, float); n = len(p); d = unit(np.gradient(p, axis=0)); e = np.cross(d, [0, 0, 1.]); e = unit(np.where(np.linalg.norm(e, axis=1, keepdims=True) < 1e-3, [1., 0, 0], e)); f = np.cross(d, e); a = np.linspace(0, 2 * pi, sides + 1)
    rad = np.broadcast_to(rad, (n,)); v = p[:, None] + rad[:, None, None] * (cos(a)[None, :, None] * e[:, None] + sin(a)[None, :, None] * f[:, None]); col = np.broadcast_to(c, (n, 3))[:, None] * (1 + .25 * sin(np.arange(n) * 7.3)[:, None, None] * .5); M.add(v, grid(1, n, sides + 1), np.broadcast_to(col, v.shape), tr)
def blobs(M, P, R, c, r, flat=.7, tr=0., n=6, m=8):
    P = np.asarray(P); k = len(P)
    if not k: return
    u = np.linspace(0, pi, n)[None, :, None]; w = np.linspace(0, 2 * pi, m + 1)[None, None]; R = np.asarray(R)[:, None, None]; j = 1 + .22 * sin(w * 2 + r.random((k, 1, 1)) * 6) * sin(u); v = np.stack([sin(u) * cos(w) * R * j, sin(u) * sin(w) * R * j, cos(u) * R * flat * np.ones_like(w)], -1) + P[:, None, None]; M.add(v, grid(k, n, m + 1), np.broadcast_to(c, v.shape) if np.ndim(c) == 1 else np.broadcast_to(np.asarray(c)[:, None, None], v.shape), tr)

# ---------- one twig: axis along +y from the origin to (0, D, 0), z up. Every side shoot stays inside the diamond |x| < min(y, D - y)
def path(r, p, d, L, n, bow, dz, zig=0.):  # wandering line; bow turns it in the plane, dz lets it hang
    out = [np.array(p, float)]; a = math.atan2(d[0], d[1])
    for i in range(n):
        f = (i + 1) / n; a += bow / n + (r.random() - .5) * .16 + (zig if i % 2 else -zig); h = dz * f; s = math.sqrt(max(.05, 1 - h * h)); out.append(out[-1] + L / n * np.array([math.sin(a) * s, math.cos(a) * s, h]))
    return np.array(out)
def along(p, f): g = np.clip(f, 0, 1) * (len(p) - 1); i = np.minimum(g.astype(int), len(p) - 2); w = (g - i)[:, None]; return p[i] * (1 - w) + p[i + 1] * w, unit(p[i + 1] - p[i])
def skeleton(r, D, sp):
    B = []; zig = sp.get('zig', .10); n0 = 22; m = path(r, [0, 0, 0], [0, 1], D * .93, n0, (r.random() - .5) * .22, -sp.get('hang', .10), zig * .5); m[:, 0] -= np.linspace(0, 1, n0 + 1) * m[-1, 0]; B.append((m, sp.get('rad', .0046), 0, 1))
    st, opp, th = sp['lat'], sp.get('opp', False), sp.get('ang', .85); y = sp.get('from', .10) * D; k = 0
    while y < D * .90:
        for sd in ((1, -1) if opp else ((1, -1)[k % 2],)):
            a = sd * (th + (r.random() - .5) * .34) * (1 - .30 * y / D); f = y / D; q, _ = along(m, np.array([f / .93])); room = (D - y) / (abs(math.sin(a)) + math.cos(a)) - sp['tip']; L = min(room, sp['len'] * D * (1.0 if f < .55 else 1.6 * (1.17 - f)) * ((.72 + .42 * r.random()) if WIN else (.50 + .62 * r.random())), (y + .06 * D) / max(.05, abs(math.sin(a)) - math.cos(a) * .6))
            if L > .045 * D: B.append((path(r, q[0], [math.sin(a), math.cos(a)], L, 9, -sd * sp.get('bow', .30) * r.random(), -sp.get('hang', .10) * (.6 + 1.3 * r.random()) + (r.random() - .5) * .30, zig), sp.get('rad', .0046) * .55, sd, .9))
        y += st * D * (.75 + .5 * r.random()); k += 1
    return B
def twig(M, r, D, sp):  # broadleaf twig in leaf, or bare with buds and a little frost
    B = skeleton(r, D, sp); wood = lin(sp['wood']); P, Dr, N, L, tone = [], [], [], [], []
    def put(p, d, n, l, t): P.append(p); Dr.append(d); N.append(n); L.append(l); tone.append(t)
    def leaf(p, ax, sd, l, t):  # on the twig axis ax, to side sd
        a = sp.get('la', 1.0) * (.75 + .5 * r.random()); s3 = np.cross(ax, [0, 0, 1.]) * sd; d = unit(ax * math.cos(a) + s3 * math.sin(a) + np.array([0, 0, -sp.get('ld', .22) * (.3 + 1.4 * r.random()) + .12])); tw = .30 if r.random() < .80 else 1.25; n = unit(np.array([0, 0, 1.]) + (r.random(3) - .5) * 2 * tw * [1, 1, .5]); e = sp.get('pet', .10) * l
        if e > .012: tube(M, [p, p + d * e * .5 + [0, 0, .002], p + d * e], [.0011, .0008, .0008], lin('#6c7a40'), 4, .3)
        p = p + d * e
        if not sp.get('comp'): return put(p, d, n, l, t)
        m = sp['comp']; ra = l * sp.get('rach', 2.3); q = np.array([p + d * ra * f + n * ra * (.10 * f - .26 * f * f) for f in np.linspace(0, 1, 6)]); tube(M, q, [.0014, .0012, .0011, .001, .0009, .0007], lin('#66763c'), 4, .3); x = np.cross(d, n)
        for j in range(m // 2):
            f = np.array([.30 + .62 * j / max(1, m // 2 - 1)]); w, u = along(q, f)
            for s in (1, -1): b = .95 + .25 * r.random(); put(w[0], unit(u[0] * math.cos(b) + x * s * math.sin(b) - n * .18), unit(n + (r.random(3) - .5) * .7), l * (.80 + .3 * r.random()) * (.86 + .14 * j), t + (r.random() - .5) * .22)
        put(q[-1], unit(q[-1] - q[-2]), n, l * 1.08, t)
    for p, rad, sd, sh in B:
        ln = np.linalg.norm(np.diff(p, axis=0), axis=1).sum(); tube(M, p, np.linspace(rad, rad * .35 + .0006, len(p)), wood)
        if WIN:
            bare(M, r, p, rad, ln, sp, wood); continue
        n = max(2, int(ln / (sp['gap'])) + 1); f0 = .10 if sd else .16
        for i in range(n):
            f = f0 + (1 - f0) * (i + .35 * r.random()) / n; q, d = along(p, np.array([f])); 
            for s in ((1, -1) if sp.get('opp') else ((1, -1)[i % 2],)): leaf(q[0], d[0], s, r.uniform(*sp['l']) * (1.06 - .28 * abs(f - .5)), r.random() * .8 + .2 * f)
        leaf(p[-1], unit(p[-1] - p[-2]), .25, r.uniform(*sp['l']), .55 + .45 * r.random())
    if not WIN: leaves(M, r, np.array(P), np.array(Dr), np.array(N), np.array(L), sp, np.array(tone)); 
    if sp.get('fruit'):
        q = [along(p, np.array([.2 + .7 * r.random()]))[0][0] + [(r.random() - .5) * .03, -.012, (r.random() - .3) * .03] for p, *_ in B for _ in range(sp['fruit'])]; blobs(M, q, .0055 + .0025 * r.random(len(q)), lin('#7c2a1c' if not WIN else '#5a1d18') * .9, r, 1.)
def bare(M, r, p, rad, ln, sp, wood):
    bud = sp.get('bud', .0026); n = max(3, int(ln / sp.get('bgap', .035))); ends = []
    for i in range(n):
        f = (i + .6 * r.random()) / n; q, d = along(p, np.array([f])); q, d = q[0], d[0]
        for s in ((1, -1) if sp.get('opp') else ((1, -1)[i % 2],)):
            x = np.cross(d, [0, 0, 1.]) * s
            if r.random() < sp.get('fine', .75) and f > .06:  # last little shoots
                L = r.uniform(.05, .15) * sp.get('fl', 1.) * (1.1 - .5 * f); a = .75 + .35 * r.random(); t = path(r, q, (d * math.cos(a) + x * math.sin(a))[:2], L, 5, -s * .35 * r.random(), (r.random() - .5) * .5 - sp.get('hang', .1) * .5, sp.get('zig', .1)); tube(M, t, np.linspace(max(.0013, rad * .42), .0009, 6), wood * 1.12, 4); ends.append(t[-1])
                for g in np.linspace(.3, .85, max(1, int(L / .035))): w, _ = along(t, np.array([g])); ends.append(w[0] + (r.random(3) - .5) * .002)
            else: ends.append(q + x * rad * 1.2)
    ends.append(p[-1]); blobs(M, ends, bud * (.7 + .6 * r.random(len(ends))), lin(sp.get('budc', '#4a3a30')), r, 1.2, 0., 5, 6)
    c, d = along(p, np.linspace(.04, .97, max(3, int(ln / .012)))); on = r.random(len(c)) < sp.get('frost', .34); c = c[on] + [0, 0, 0]; c[:, 2] += rad * .8; blobs(M, c, rad * (.55 + .75 * r.random(len(c))) + .0010, lin('#dfe7f0'), r, .6, .1, 4, 6)

G = lambda *h: np.array([lin(x) for x in h])
SP = {  # measured in metres; l = leaf (or leaflet) length, w = half its width as a share of the length, gap = leaf to leaf, lat = side shoot to side shoot (share of the twig)
    'elm':    dict(D=1.00, seed=11, shape='ovate', l=(.066, .100), w=.235, teeth=12, serr=.16, skew=.05, veins=13, vs=1.5, gap=.036, lat=.066 if WIN else .125, len=.60, ang=.88, tip=.085, rim=1.12, hang=.16, zig=.16, ld=.20, pet=.07, pal=G('#34461d', '#435624', '#52682d', '#647b38', '#75893f'), rib=lin('#8a9a58'), wood='#4b4035', budc='#3c2d25', bud=.0024, bgap=.030, fine=.85, brown=.04),
    'elm2':   dict(D=1.00, seed=29, shape='ovate', l=(.062, .098), w=.235, teeth=12, serr=.16, skew=.05, veins=13, vs=1.5, gap=.038, lat=.080 if WIN else .160, len=.62, ang=.76, tip=.085, rim=1.12, hang=.24, zig=.18, ld=.30, pet=.07, pal=G('#34461d', '#435624', '#52682d', '#647b38', '#75893f'), rib=lin('#8a9a58'), wood='#4b4035', budc='#3c2d25', bud=.0024, bgap=.030, fine=.85, brown=.04),
    'ash':    dict(D=1.05, seed=5, shape='lance', l=(.076, .108), w=.18, teeth=9, serr=.05, veins=9, vs=1.1, comp=7, rach=1.75, opp=True, gap=.155, lat=.24, len=.40, ang=.72, tip=.17, rim=1.24, hang=.04, zig=.02, la=.85, ld=.34, rad=.0062, pet=.35, pal=G('#3a4c22', '#4a5e2b', '#5a7034', '#6d833f', '#80944a'), rib=lin('#93a163'), wood='#6e675a', budc='#4b3626', bud=.0042, bgap=.052, fine=.42, fl=.9, frost=.26),
    'poplar': dict(D=.95, seed=8, shape='delta', l=(.050, .074), w=.46, teeth=10, serr=.05, veins=6, vs=1.0, gap=.034, lat=.082, len=.44, ang=.80, tip=.09, hang=.06, zig=.06, la=1.05, ld=.5, pet=.62, rad=.0054, pal=G('#3e5228', '#4e6531', '#60793c', '#758d4c', '#8a9f5e'), rib=lin('#9fac70'), wood='#7b7562', budc='#5a4028', bud=.0032, bgap=.042, fine=.55),
    'willow': dict(D=1.10, seed=14, shape='lance', l=(.070, .112), w=.085, teeth=0, veins=6, gap=.030, lat=.062, len=.56, ang=.48, tip=.06, hang=.30, zig=.02, la=.62, ld=.3, pet=.06, rad=.0040, bow=.1, pal=G('#4c5e33', '#5d7040', '#708350', '#869766', '#98a67a'), rib=lin('#a9b27e'), wood='#8a7746', budc='#7b5a30', bud=.0018, bgap=.030, fine=.55, fl=1.5),
    'crab':   dict(D=.70, seed=21, shape='ovate', l=(.044, .068), w=.27, teeth=9, serr=.06, veins=8, gap=.030, lat=.090, len=.46, ang=.92, tip=.055, hang=.02, zig=.10, la=.9, ld=.10, pet=.30, rad=.0044, fruit=2, pal=G('#304120', '#3e5128', '#4d6231', '#5f753c', '#6f8547'), rib=lin('#87965a'), wood='#574a40', budc='#4c2c26', bud=.0026, bgap=.028, fine=.72, fl=.7),
    'lilac':  dict(D=.62, seed=33, shape='heart', l=(.058, .086), w=.35, veins=6, vs=1.0, gap=.050, lat=.135, len=.46, ang=.70, tip=.08, hang=-.02, zig=.02, opp=True, rim=1.22, la=.95, ld=.24, pet=.24, rad=.0048, fold=(.10, .60), pal=G('#2f4526', '#3c5430', '#4c663b', '#5d7847', '#6d8752'), rib=lin('#879a62'), wood='#625a4e', budc='#5a4a34', bud=.0036, bgap=.040, fine=.50, fl=.6),
    'hedge':  dict(D=.44, seed=41, shape='round', l=(.018, .032), w=.33, veins=5, gap=.0135, lat=.060, len=.46, ang=.86, tip=.028, hang=-.02, zig=.12, la=.9, ld=.12, pet=.10, rad=.0024, pal=G('#304422', '#3f552b', '#4f6735', '#607a41', '#718a4c'), rib=lin('#80935a'), wood='#5b4e42', budc='#4a3428', bud=.0014, bgap=.014, fine=.8, fl=.42)}
SNOW = lin('#e6edf5')
def needles(M, r, B, D, l, w, pal, off, dense, tr=.10, flat=.55, pair=1):  # four-sided spikes round each shoot
    P, X, S = [], [], []
    for a, b, k in zip(B, D, off): 
        n = max(4, int(np.linalg.norm(b) * dense)); f = r.random(n); d = unit(b); s = unit(np.cross(d, [0, 0, 1.]) + 1e-6); u = np.cross(s, d); g = r.random(n) * 2 * pi; ax = s[None] * cos(g)[:, None] + u[None] * (sin(g) * flat)[:, None]; e = .62 + .5 * r.random(n); P.append(a + b * f[:, None]); X.append(unit(d * cos(e)[:, None] + ax * sin(e)[:, None])); S.append(np.full(n, k))
        t = 7; g = r.random(t) * 2 * pi; ax = s[None] * cos(g)[:, None] + u[None] * sin(g)[:, None]; P.append(np.repeat((a + b)[None], t, 0)); X.append(unit(d * .9 + ax * .4)); S.append(np.full(t, k))
    P, X, S = np.concatenate(P), np.concatenate(X), np.concatenate(S); k = len(P); L = (l[0] + (l[1] - l[0]) * r.random(k))[:, None]; e = unit(np.cross(X, [0, 0, 1.]) + 1e-6); f = np.cross(X, e); t = np.array([0, .55, 1.]); wd = np.array([.8, 1., .12]) * w; a = np.array([0, 1, 2, 3, 4]) * pi / 2; bend = np.array([0, -.0, -.06])
    v = P[:, None, None] + (X * L)[:, None, None] * t[None, :, None, None] + (cos(a)[None, None, :, None] * e[:, None, None] + sin(a)[None, None, :, None] * f[:, None, None]) * wd[None, :, None, None]; g = np.clip(S + (r.random(k) - .5) * .55, 0, .999) * (len(pal) - 1); i = g.astype(int); c = pal[i] + (pal[i + 1] - pal[i]) * (g - i)[:, None]; M.add(v, grid(k, 3, 5), np.broadcast_to(c[:, None, None], v.shape), tr)
def snowline(M, r, a, b, w, share):
    n = max(2, int(np.linalg.norm(b) / .008)); f = np.sort(r.random(n)); ph = r.random() * 9; on = np.sin(f * 7 + ph) + np.sin(f * 17 + ph * 3) * .5 > 1.0 - 2.2 * share; p = a + b * f[on][:, None] + (r.random((on.sum(), 3)) - .5) * [w * .8, w * .8, 0]; p[:, 2] += w * .62
    if len(p): blobs(M, p, w * (.5 + .7 * r.random(len(p))), SNOW, r, .55, .12, 5, 8)
def conifer(M, r, D, k):
    if k == 'spruce':  # flat frond: shoots in pairs, each a bottle brush, air between them
        pal = G('#1d2f1d', '#2a3f27', '#395032', '#4b6140', '#5f7350'); A_, B_, S_ = [], [], []; m = path(r, [0, 0, 0], [0, 1], D * .95, 16, 0, -.10); m[:, 0] -= np.linspace(0, 1, 17) * m[-1, 0]; tube(M, m, np.linspace(.0065, .002, 17), lin('#5a4633'))
        def shoot(p, a, L, dz, s, lev):
            d = np.array([math.sin(a), math.cos(a), dz]) * L; tube(M, [p, p + d * .5, p + d], [.0021, .0017, .0010], lin('#474428'), 5); A_.append(p + d * .08); B_.append(d * .92); S_.append(s)
            if lev < 2 and L > .075:
                n = int(L / .048)
                for j in range(n):
                    f = (j + .8 + .3 * r.random()) / (n + .8)
                    for q in (1, -1):
                        if r.random() < .86: shoot(p + d * f, a + q * (.72 + .22 * r.random()), min(L * .52, .125) * (1.12 - .7 * f) * (.75 + .5 * r.random()), dz * .5 + (r.random() - .5) * .3, s + .12, lev + 1)
        n = 15
        for i in range(n):
            f = (i + .6 + .3 * r.random()) / n; q, _ = along(m, np.array([f])); y = q[0][1]
            for sd in (1, -1): a = sd * (.98 - .30 * f + .16 * r.random()); shoot(q[0], a, max(.05, min((D - y) / (abs(math.sin(a)) + math.cos(a)) - .02, .42 * D * (.35 + 1.5 * f if f < .3 else 1)) * (.74 + .28 * r.random())), -.16 + .2 * r.random() - .1, .25 + .45 * r.random(), 1 if f > .8 else 0)
        A_.append(m[-4]); B_.append(m[-1] - m[-4]); S_.append(.7); needles(M, r, A_, B_, (.014, .021), .00125, pal, S_, 760, .08, .75)
        if WIN:
            for a, b in zip(A_, B_): snowline(M, r, a, b, .0105, .50)
    elif k == 'pine':  # Scots pine: long needles in brushes at the shoot ends
        pal = G('#2c3d26', '#3c4f31', '#4f633f', '#64774e', '#788a60'); A_, B_, S_ = [], [], []; m = path(r, [0, 0, 0], [0, 1], D * .80, 12, .2, .06); m[:, 0] -= np.linspace(0, 1, 13) * m[-1, 0]; tube(M, m, np.linspace(.011, .004, 13), lin('#6f5138'), 8)
        for i in range(15):
            f = .22 + .78 * i / 14; q, _ = along(m, np.array([f])); sd = 1 if i % 2 else -1; a = sd * (.92 - .5 * f + .25 * r.random()) if i < 14 else 0; y = q[0][1]; L = max(.07, min((D - y) / (abs(math.sin(a)) + math.cos(a)) - .06, .36 * D, y * 1.0) * (.55 + .45 * r.random())); d = np.array([math.sin(a), math.cos(a), .25 * (r.random() - .3)]) * L; tube(M, [q[0], q[0] + d * .5 + [0, 0, .01], q[0] + d], [.0055, .0045, .003], lin('#6b4d34'), 6); b = d / L * min(.13, L * .8); A_.append(q[0] + d - b); B_.append(b * 1.05); S_.append(.35 + .5 * r.random())
            if L > .16: e = q[0] + d * .5; g = a + sd * -.8; b2 = np.array([math.sin(g), math.cos(g), .2]) * .09; tube(M, [e, e + b2 * .5, e + b2], [.0035, .003, .002], lin('#6b4d34'), 5); A_.append(e + b2 * .2); B_.append(b2); S_.append(.25 + .4 * r.random())
        needles(M, r, A_, B_, (.045, .066), .00095, pal, S_, 1500, .10, .9)
        if WIN:
            for a, b in zip(A_, B_): p = a + b * r.random((9, 1)) + (r.random((9, 3)) - .5) * [.07, .07, .01] + [0, 0, .028]; blobs(M, p, .010 + .013 * r.random(9), SNOW, r, .5, .12, 5, 8)
    else:  # cedar: flat fans of scale leaves
        pal = G('#1f3019', '#2c4120', '#3b532a', '#4c6536', '#5e7643'); P0, P1, S_, W_ = [], [], [], []
        def fan(p, a, L, z, s, lev):
            d = np.array([math.sin(a), math.cos(a), z]) * L; P0.append(p); P1.append(p + d); S_.append(s); W_.append(.0031 - .00055 * lev)
            if lev > 3 or L < .009: return
            n = max(2, int(L / (.024 if lev < 2 else .009)))
            for j in range(n):
                f = (j + .6) / n; q = 1 if j % 2 else -1; fan(p + d * f, a + q * (.62 + .25 * r.random()), L * (.50 - .20 * f) * (.8 + .4 * r.random()), z + (r.random() - .5) * .3, s + .06, lev + 1)
        for i in range(9): a = ((i * .618) % 1 - .5) * 1.5; y = (.0 if i < 3 else .30 * D * r.random()); fan(np.array([0, y, (r.random() - .5) * .08]), a, min(.62 * D, (D - y) / (abs(math.sin(a)) + math.cos(a)) - .03) * (.8 + .2 * r.random()), (r.random() - .5) * .2, .15 + .55 * r.random(), 0)
        P0, P1, S_, W_ = map(np.array, (P0, P1, S_, W_)); k = len(P0); d = P1 - P0; x = unit(np.cross(d, [0, 0, 1.])); u = unit(np.cross(x, d)); t = np.linspace(0, 1, 7); wd = np.array([.6, 1, .72, 1, .72, .9, .15]); a = np.arange(5) * pi / 2; v = P0[:, None, None] + d[:, None, None] * t[None, :, None, None] + (cos(a)[None, None, :, None] * x[:, None, None] + .45 * sin(a)[None, None, :, None] * u[:, None, None]) * (wd[None, :] * W_[:, None])[..., None, None]; g = np.clip(S_ + (r.random(k) - .5) * .3, 0, .999) * 4; i = g.astype(int); c = pal[i] + (pal[i + 1] - pal[i]) * (g - i)[:, None]; M.add(v, grid(k, 7, 5), np.broadcast_to(c[:, None, None], v.shape), .16)
        if WIN: j = r.random(k) < .10; p = P0[j] + d[j] * .6; p[:, 2] += .006; blobs(M, p, .006 + .012 * r.random(j.sum()), SNOW, r, .5, .12, 5, 8)
def grass(M, r, seed):  # a clump for the wild edges; stands on the lower edge of its tile, not on the corner
    pal = G('#6d5a3a', '#8d774d', '#a89165', '#bca67c') if WIN else G('#454f26', '#5d6331', '#7d7444', '#96875a'); k = 210; x = (r.random(k) - .5) * .52 * (.4 + r.random(k)); h = (.40 + .55 * r.random(k) ** 2) * (1 - np.abs(x) * .6); dx = x * 1.1 + (r.random(k) - .5) * .28; w = .0030 + .0034 * r.random(k); t = np.linspace(0, 1, 9); s = np.array([-1, 0, 1.]); z = (r.random(k) - .5) * .1; P = np.stack(np.broadcast_arrays((x[:, None] + dx[:, None] * t ** 2)[..., None] + (w[:, None] * (1 - t) ** .7)[..., None] * s, (h[:, None] * t * (1 - .10 * t))[..., None], z[:, None, None] + (np.abs(s) * .003)), -1)
    g = r.random(k) * 2.999; i = g.astype(int); c = (pal[i] + (pal[i + 1] - pal[i]) * (g - i)[:, None])[:, None] * (.55 + .5 * t)[None, :, None]; M.add(P, grid(k, 9, 3), np.broadcast_to(c[:, :, None], P.shape), .35)
    if seed:
        A_, X_ = [], []
        for j in range(0, k, 5): 
            for m in range(16): f = 1 - m * .012; p = np.array([x[j] + dx[j] * f * f, h[j] * f * (1 - .1 * f), z[j]]); A_.append(p); X_.append([(1 if m % 2 else -1) * .5 + dx[j], .8, (r.random() - .5) * .8])
        n = len(A_); leaves(M, r, A_, X_, np.tile([0, 0, 1.], (n, 1)) + (r.random((n, 3)) - .5) * .8, .016 + .008 * r.random(n), dict(shape='lance', w=.22, veins=2, pal=G('#8f7a4c', '#a8925f', '#bca873', '#cbb988'), rib=lin('#b8a470'), tr=.35), r.random(n))

# ---------- the camera: one render takes every tile of the call, side by side, all pictures at once
sc = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences
try:
    pr.compute_device_type = 'METAL'; pr.get_devices()
    for d in pr.devices: d.use = d.type != 'CPU'
    sc.cycles.device = 'GPU'
except Exception as e: print('cpu', e)
sc.cycles.use_denoising = False; sc.cycles.use_adaptive_sampling = False; sc.cycles.samples = 48; sc.cycles.pixel_filter_type = 'BOX'; sc.cycles.filter_width = 1; sc.cycles.max_bounces = 0; sc.view_settings.view_transform = 'Raw'; sc.render.film_transparent = True
im = sc.render.image_settings; im.media_type = 'MULTI_LAYER_IMAGE'; im.file_format = 'OPEN_EXR_MULTILAYER'; im.color_depth = '16'
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); cam.data.type = 'ORTHO'; cam.data.clip_end = 20; sc.camera = cam
AOVS = ('nor', 'ao', 'tr'); VL = sc.view_layers[0]
for k in AOVS: v = VL.aovs.add(); v.name = k; v.type = 'COLOR'
def material():
    m = bpy.data.materials.new('plant'); T = m.node_tree; T.nodes.clear(); N, K = T.nodes.new, T.links.new; g = N('ShaderNodeNewGeometry'); info = N('ShaderNodeObjectInfo')
    def aov(k, s): a = N('ShaderNodeOutputAOV'); a.aov_name = k; K(s, a.inputs['Color'])
    def occ(inside): a = N('ShaderNodeAmbientOcclusion'); a.samples = 6; a.inside = inside; K(info.outputs['Alpha'], a.inputs['Distance']); return a.outputs['AO']
    def math_(op, x, y): a = N('ShaderNodeMath'); a.operation = op; K(x, a.inputs[0]); K(y, a.inputs[1]) if hasattr(y, 'links') else setattr(a.inputs[1], 'default_value', y); return a.outputs[0]
    at = N('ShaderNodeAttribute'); at.attribute_name = 'col'; h = N('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = .72; h.inputs['Value'].default_value = 1.12; K(at.outputs['Color'], h.inputs['Color'])  # the underside is paler and duller
    x = N('ShaderNodeMix'); x.data_type = 'RGBA'; K(g.outputs['Backfacing'], x.inputs['Factor']); K(at.outputs['Color'], x.inputs[6]); K(h.outputs[0], x.inputs[7]); e = N('ShaderNodeEmission'); K(x.outputs[2], e.inputs[0]); o = N('ShaderNodeOutputMaterial'); K(e.outputs[0], o.inputs[0])
    a = N('ShaderNodeVectorMath'); a.operation = 'MULTIPLY_ADD'; a.inputs[1].default_value = (.5,) * 3; a.inputs[2].default_value = (.5,) * 3; K(g.outputs['Normal'], a.inputs[0]); aov('nor', a.outputs[0]); aov('ao', occ(False)); t = N('ShaderNodeAttribute'); t.attribute_name = 'tr'; aov('tr', math_('MULTIPLY', t.outputs['Fac'], math_('POWER', occ(True), 1.2))); return m
MAT = material(); PUT = []  # what stands in the picture: name, corner in pixels, size in pixels
def shoot(name, objs, side, px, col, row=0, dx=0.):  # objs in metres, their tile = side metres wide with its lower left corner at (dx, 0)
    k = px / side / 512; x, y = col * (px + 40), row * (px + 40); PUT.append((name, x, y, px)); M_ = Matrix.Translation((x / 512, y / 512, 0)) @ Matrix.Scale(k, 4) @ Matrix.Translation((-dx, 0, 0))
    for o in objs:
        o.matrix_world = M_ @ o.matrix_world; o.color = (1, 1, 1, .16 * k)
        if not o.data.materials: o.data.materials.append(MAT)
def develop():
    import OpenImageIO as oiio
    W = max(x + p for _, x, _, p in PUT); H = max(y + p for _, _, y, p in PUT); sc.render.resolution_x, sc.render.resolution_y = W, H; cam.data.sensor_fit = 'HORIZONTAL'; cam.data.ortho_scale = W / 512; cam.location = (W / 1024, H / 1024, 8); f = os.path.join(OUT, '_%s.exr' % PUT[0][0]); sc.render.filepath = f; bpy.ops.render.render(write_still=True)
    im = oiio.ImageBuf(f); ch = list(im.spec().channelnames); a = im.get_pixels(oiio.FLOAT)
    if im.nsubimages > 1:
        for i in range(1, im.nsubimages): b = oiio.ImageBuf(f, i, 0); ch += list(b.spec().channelnames); a = np.concatenate([a, b.get_pixels(oiio.FLOAT)], 2)
    def pick(k, c): 
        for i, n in enumerate(ch):
            if ('.' + n).endswith('.%s.%s' % (k, c)): return a[..., i]
        raise KeyError((k, c, ch))
    al = np.clip(pick('Combined', 'A'), 0, 1); q = np.maximum(al, 1e-4); S = np.stack([pick('Combined', c) / q for c in 'RGB'] + [al] + [pick('nor', c) / q for c in 'RGB'] + [pick('ao', 'R') / q, pick('tr', 'R') / q], -1).astype(np.float32); os.remove(f)
    for n, x, y, p in PUT: t = S[H - y - p:H - y, x:x + p]; np.save(os.path.join(OUT, n + '.npy'), t.astype(np.float16)); print('TILE', n, t.shape, 'cover %.2f' % t[..., 3].mean(), flush=True)
def obj(me, mat=None):
    o = bpy.data.objects.new(me.name, me); sc.collection.objects.link(o)
    if mat is not None: o.matrix_world = mat
    return o
from mathutils import Matrix, Vector
RIM = 1.07  # a little room at the far corner, so no leaf is cut by the edge of the tile
TURN = Matrix.Rotation(-pi / 4, 4, 'Z')  # +y becomes the picture's diagonal
def spray(name):
    r = np.random.default_rng((SP.get(name) or {}).get('seed', sum(map(ord, name)))); M = Mesh(); D = {'spruce': 1.10, 'pine': .95, 'cedar': .60}.get(name) or SP[name]['D']
    (twig(M, r, D, SP[name]) if name in SP else conifer(M, r, D, name)); return M.make(name), D * SP.get(name, {}).get('rim', 1.07)
CACHE = {}
def one(name):
    if name not in CACHE: CACHE[name] = spray(name)
    return CACHE[name]
def tile(name, col, px=512):
    me, D = one(name); o = obj(me, TURN); s = D / math.sqrt(2); shoot(name, [o], s, px, col)
def bough(col, name, D, parts, n, px=256, hang=.12, th=.80, up=.0):  # a whole branch of the same twigs, for trees across the street
    r = np.random.default_rng(700 + len(name) * 7 + n); M = Mesh(); m = path(r, [0, 0, 0], [0, 1], D * .80, 12, 0, -hang); m[:, 0] -= np.linspace(0, 1, 13) * m[-1, 0]; wood = lin(SP[parts[0]]['wood'] if parts[0] in SP else '#5a4633'); tube(M, m, np.linspace(.018, .006, 13) * D / 2, wood, 8); L = []; d0 = one(parts[0])[1]
    for i in range(n):
        f = .10 + .90 * (i + .4 * r.random()) / (n - 1) if i < n - 1 else 1.; f = min(f, 1); q, _ = along(m, np.array([f])); q = q[0]; y = q[1]; sd = 1 if i % 2 else -1; a = sd * (th + .3 * (r.random() - .5)) * (1 - .35 * f) if i < n - 1 else 0; room = (D - y) / (abs(math.sin(a)) + math.cos(a)); s = d0 * (.86 + .3 * r.random()); g = max(0., min(room - s * .88, .34 * D, y * .9)) * ((.55 + .45 * r.random()) if WIN else (.25 + .75 * r.random())); d = np.array([math.sin(a), math.cos(a), -hang * r.random()]); e = q + d * g
        if g > .03: tube(M, [q, (q + e) / 2 + [0, 0, .02], e], [.0065, .005, .004], wood, 5)
        roll = (r.random() - .5) * 1.5; L.append((parts[i % len(parts)], Matrix.Translation(Vector(e)) @ Matrix.Rotation(-a + (r.random() - .5) * .4, 4, 'Z') @ Matrix.Rotation(roll, 4, 'Y') @ Matrix.Rotation(-hang * 1.5 * r.random() + up, 4, 'X') @ Matrix.Scale(min(1.12, max(.45, room * 1.06 / d0)) if g < .03 else s / d0, 4)))
    O = [obj(M.make('w'), TURN)] + [obj(one(k)[0], TURN @ t) for k, t in L]; s = D * RIM / math.sqrt(2); shoot(name, O, s, px, col % 4, col // 4)
def stand(name, col): M = Mesh(); grass(M, np.random.default_rng(91 + (name == 'seed')), name == 'seed'); shoot(name, [obj(M.make(name))], 1., 512, col, 0, -.5)
BOUGHS = {'elmC': (2.6, ['elm', 'elm2'], 17 if WIN else 11), 'ashC': (2.3, ['ash'], 12 if WIN else 8, dict(up=.2, hang=.02)), 'poplarC': (2.4, ['poplar'], 16 if WIN else 12, dict(hang=.05)), 'willowC': (2.4, ['willow'], 15, dict(hang=.3, th=.6)), 'crabC': (1.7, ['crab'], 15 if WIN else 11), 'lilacC': (1.5, ['lilac'], 15, dict(hang=-.05)), 'spruceC': (2.3, ['spruce'], 13, dict(hang=.10)), 'pineC': (2.3, ['pine'], 13, dict(hang=-.1))}
for i, k in enumerate(ONLY):  # at most two twigs, or four boughs of two kinds, in one call
    if k in BOUGHS: D, parts, n, *kw = BOUGHS[k]; bough(i, k, D, parts, n, **(kw[0] if kw else {}))
    elif k in ('tuft', 'seed'): stand(k, i)
    else: tile(k, i)
develop()
