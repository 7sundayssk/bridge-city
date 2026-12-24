# One garment, cut from the body, sewn wide and long, then hung on the standing body by Blender's cloth solver: cloth.py <m|f> <garment> [look]   ->  g_<sex>_<garment>.npz
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
from mathutils.kdtree import KDTree
sex, name = argv[0], argv[1]; f = sex == 'f'
b = dict(np.load(f'{CACHE}/body_{sex}.npz')); P, T, W = b['P'], b['T'], b['W']; STND = pose(sex, STAND)
SUM = lambda W, names, half: W[:,[B[n+k] for n in names for k in 'LR']].sum(1)+.5*W[:,[B[half+'L'],B[half+'R']]].sum(1)
ARM, LEG = ('upperArm','elH','forearm','hand','fingers'), ('thigh','knH','shin','foot')
arm, leg = SUM(W, ARM, 'shH'), SUM(W, LEG, 'hpH')
def limb(Q, kind):
    # distance down the limb from its first joint, and the way it runs
    s = np.where(Q[:,0] < 0, -1., 1.); d, o = (D, np.array([SHX[sex],SHY,0])) if kind == 'arm' else (LG, np.array([HIPX[sex],HIPY,0])); sg = np.stack([s,0*s+1,0*s+1], 1); return (Q*sg-o)@d, sg*d, sg*o
# ease = room between skin and cloth; spare = share of extra length that has to fold somewhere; neck = half width, front, back of the opening
def cut(**k): return dict(dict(kind='top', hem=.90, sleeve=.555, neck=(.082,-.082,.068), ease=.016, sl=(.016,.018,.012), straight=.7, spare=.07, slspare=.11, rib=.065, cuff=.060, mass=.35, bend=12, tension=15, pinhem=1, smooth=8, soft=16, frames=42), **k)
CUTS = {
 'hoodie': cut(ease=.024, sl=(.024,.030,.024), straight=.9, spare=.085, slspare=.14, hem=.895 if not f else .915, bend=14, neck=(.086,-.090,.070)),
 'crew':   cut(ease=.019, sl=(.019,.024,.019), straight=.8, spare=.07, slspare=.12, hem=.905 if not f else .93, bend=10),
 'tee':    cut(ease=.013, sl=(.014,.034,.040) if not f else (.007,.014,.018), sleeve=.225 if not f else .150, neck=(.084,-.088,.066) if not f else (.092,-.105,.062), straight=.78 if not f else .35, spare=.03, slspare=.05, rib=0, cuff=0, hem=.858 if not f else .90, pinhem=0, mass=.2, bend=2.5, tension=10, frames=46),
 'jeans':  cut(kind='leg', hem=.045, waist=1.035 if not f else 1.05, ease=.007 if not f else .003, sl=(.012,.022,.026) if not f else (.004,.007,.010), spare=0, slspare=.06 if not f else .05, mass=.6, bend=26, tension=40, rib=0, cuff=0, frames=42),
}
c = CUTS[name]; top = c['kind'] == 'top'; VOX = .0115
# 1. swell the body by the ease, bridge the hollows, straighten the waist
Q = P.copy(); y = P[:,1]; E = adj(T, len(P))
if top:
    t, _, _ = limb(P, 'arm'); PS = smooth(P, E, c['soft']*(2 if f else 1)); Q = P+(PS-P)*np.clip(1-arm, 0, 1)[:,None]*.75; e = c['ease']*(1-arm)+np.interp(t, [0,.30,.55], c['sl'])*arm; Q += vnorm(PS, T)*e[:,None]
    ys = np.linspace(.80, 1.36, 57); core = arm < .25; at = [core&(abs(y-a) < .018) for a in ys]; hw = np.array([np.percentile(abs(Q[k,0]), 97) for k in at]); zf = np.array([Q[k,2].min() for k in at]); zb = np.array([Q[k,2].max() for k in at]); ch = np.argmin(abs(ys-1.25)); hip = hw[np.argmin(abs(ys-c['hem']))]; st = c['straight']
    tw = np.maximum(hw, hw+(np.interp(ys, [.80,.92,1.25,1.36], [hip+.004,hip+.006,hw[ch],hw[-1]])-hw)*st); tf = np.minimum(zf, zf+(np.interp(ys, [.80,.95,1.25,1.36], [zf[ch]*.88,zf[ch]*.90,zf[ch],zf[-1]])-zf)*st); tb = np.maximum(zb, zb+(np.interp(ys, [.80,1.0,1.28,1.36], [zb[8],zb[ch]*.88,zb[ch],zb[-1]])-zb)*st)
    yy = np.clip(y, ys[0], ys[-1]); bl = np.clip(1-arm*2.2, 0, 1)*(1-ss(1.24, 1.36, y)); Q[:,0] *= 1+(np.interp(yy, ys, tw/hw)-1)*bl
    fz = np.where(Q[:,2] < 0, np.interp(yy, ys, tf/np.minimum(zf,-.02)), np.interp(yy, ys, tb/np.maximum(zb,.02))); Q[:,2] *= 1+(fz-1)*bl
else:
    t, dr, og = limb(P, 'leg'); foot = SUM(W, ('foot',), 'hpH')*0+W[:,[B['footL'],B['footR']]].sum(1); seat = ss(.70, .84, y)*(1-ss(1.02, 1.08, y)); PS = smooth(P, E, 10); P2 = smooth(P, E, 70); Q = P+(PS-P)*.7*(1-foot)[:,None]; Q += (P2-Q)*(seat*.8)[:,None]; e = c['ease']*(1-leg)+np.interp(t, [0,.46,.80], c['sl'])*leg
    ax = og+t[:,None]*dr; r = Q-ax; r[:,1] = 0; rl = np.linalg.norm(r, axis=1)+1e-6; want = np.interp(t, [.20,.46,.66,.95], [0,.064,.070,.074] if not f else [0,.056,.054,.053]); k = np.clip(want/rl, 1, 4); k = 1+(k-1)*ss(.36, .52, t)*np.clip(leg, 0, 1); Q += r*(k-1)[:,None]   # calves do not show through denim
    Q += vnorm(PS, T)*(e*(1-foot*.7))[:,None]
o = mesh('g', Q, T); bpy.context.view_layer.objects.active = o; r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = VOX; r.adaptivity = 0; bpy.ops.object.modifier_apply(modifier='r')
G = co(o.data); TG, _ = tris_of(o.data); G = smooth(G, adj(TG, len(G)), c['smooth'], .5); x, y, z = G.T
if top:
    rx, zf, zb = c['neck']; zc = (zf+zb)/2+.012; zz = z-zc; r = np.hypot(x/rx, np.where(zz < 0, zz/(zf-zc), zz/(zb-zc))); G, TG = clip(G, TG, np.where(y > 1.36, (r-1)*.08, 1)); G, TG = clip(G, TG, np.where(abs(G[:,0]) < .38, G[:,1]-c['hem'], 1)); t, _, _ = limb(G, 'arm'); G, TG = clip(G, TG, np.where(abs(G[:,0]) > .22, c['sleeve']-t, 1))
else: G, TG = clip(G, TG, c['waist']-y+.12*z); G, TG = clip(G, TG, G[:,1]-c['hem'])
nG = len(G); EG = adj(TG, nG); edge, _ = rim(TG, nG)
for _ in range(3): q = smooth(G, EG, 1); G[~edge] = q[~edge]
# 2. weights from the body, softened, then into the standing pose
_, _, (WG,) = Near(P, T).find(G, (W,)); y = G[:,1]
if top and c['hem'] < .95:                                              # below the belt a top follows the hips, not one leg
    k = ss(1.02, .90, y); L = [B[n] for n in ('thighL','thighR','hpHL','hpHR')]; mv = WG[:,L]*(k[:,None]); WG[:,L] -= mv; WG[:,B['hem']] += mv.sum(1)
WG = smooth(WG, EG, 14); WG[WG < .01] = 0; WG = WG*(WG >= np.sort(WG, 1)[:,[-4]]); WG /= WG.sum(1, keepdims=True)
S0 = skin(STND, G, WG); aG, lG = SUM(WG, ARM, 'shH'), SUM(WG, LEG, 'hpH'); ta, dr, og = limb(G, 'arm' if top else 'leg')
# the cloth as sewn: longer than the arm, the back or the leg it has to cover
R0 = G.copy()
if top:
    R0 += dr*(aG*c['slspare']*np.maximum(0, ta-.02))[:,None]; R0[:,1] -= (1-aG)*c['spare']*np.maximum(0, 1.40-y)
    s = np.clip(aG, 0, 1); ax = og+ta[:,None]*dr; R0 += (G-ax)*(s*.04)[:,None]
else: R0 += dr*(np.clip(lG, 0, 1)*c['slspare']*np.interp(ta, [0,.25,.46,.60,.90], [0,.10,.32,.55,.95])*.9)[:,None]
# 3. the solver
sc = bpy.context.scene; sc.gravity = (0,-9.8,0); sc.frame_start = 1; sc.frame_end = c['frames']+2; BP = skin(STND, P, W); near2 = Near(BP, T)
body = mesh('body', BP, T); body.modifiers.new('c', 'COLLISION'); body.collision.thickness_outer = .004; body.collision.cloth_friction = 12
if not top:                                                              # something shoe-shaped for the trouser legs to break on
    ids = np.where(W[:,[B['footL'],B['footR']]].sum(1) > .5)[0]; m0 = np.full(len(P), -1); m0[ids] = np.arange(len(ids)); tt = T[(m0[T] >= 0).all(1)]; sh = mesh('shoe', BP[ids]+vnorm(BP, T)[ids]*.012, m0[tt]); sh.modifiers.new('c', 'COLLISION'); sh.collision.thickness_outer = .004; sh.collision.cloth_friction = 20
pw = np.zeros(nG); S1 = S0.copy()
if top:
    en = np.where(edge&(y > c['hem']+.3)&(abs(G[:,0]) < .13))[0]; kd = KDTree(len(en)); [kd.insert(Vector(G[i]), i) for i in en]; kd.balance(); dneck = np.array([kd.find(Vector(p))[2] for p in G]); pw = 1-ss(.012, .035, dneck)
    if c['pinhem']: pw = np.maximum(pw, .97*ss(c['hem']+c['rib'], c['hem']+c['rib']*.55, y)*(aG < .4))
    if c['cuff']: pw = np.maximum(pw, .97*ss(c['sleeve']-c['cuff']-.004, c['sleeve']-c['cuff']*.5, ta)*(aG > .6))
    w = (pw > .5)&(dneck > .05)                                          # cuffs and hem bands close in round wrist and hips
    if w.any(): H, d, _ = near2.find(S0[w]); v = S0[w]-H; l = np.linalg.norm(v, axis=1, keepdims=True); S1[w] = H+v/np.maximum(l, 1e-6)*np.minimum(l, .010+.3*np.maximum(0, l-.010))
    S1 = S0+smooth(S1-S0, EG, 4)
else: dneck = np.ones(nG); pw = ss(c['waist']-.055, c['waist']-.035, y)
o = mesh('cloth', S1, TG); o.shape_key_add(name='Basis'); k = o.shape_key_add(name='sewn'); k.data.foreach_set('co', R0.astype(np.float32).ravel()); k.value = 0
pin = o.vertex_groups.new(name='pin'); [pin.add([int(i)], float(min(1, pw[i])), 'REPLACE') for i in np.where(pw > .005)[0]]
m = o.modifiers.new('cloth', 'CLOTH'); s = m.settings; s.quality = 6; s.mass = c['mass']; s.tension_stiffness = s.compression_stiffness = c['tension']; s.shear_stiffness = c['tension']*.4; s.bending_stiffness = c['bend']; s.tension_damping = s.compression_damping = 10; s.shear_damping = 8; s.bending_damping = 1; s.air_damping = 1.5
s.vertex_group_mass = 'pin'; s.pin_stiffness = 6; s.rest_shape_key = k
cs = m.collision_settings; cs.collision_quality = 2; cs.distance_min = .003; cs.use_self_collision = True; cs.self_distance_min = .005; cs.self_friction = 5; m.point_cache.frame_start = 1; m.point_cache.frame_end = sc.frame_end
if 'nosim' not in argv:
    for fr in range(1, c['frames']+1): sc.frame_set(fr); bpy.context.evaluated_depsgraph_get()
S2 = co(o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()) if 'nosim' not in argv else S1; print(name, sex, 'verts', nG, 'moved', np.abs(S2-S0).max().round(3), 'bbox', S2.min(0).round(3), S2.max(0).round(3))
S2 = smooth(S2, EG, 1, .4); BIND = skin(STND, S2, WG, inv=True)
np.savez_compressed(f'{CACHE}/g_{sex}_{name}.npz', P=BIND, S=S2, T=TG, W=WG, G0=G, ta=ta, arm=aG, leg=lG, dneck=dneck)
if 'look' in argv:
    a = mesh('a', S2, TG); ro = lambda q: (q@roty(math.radians(150)).T)+[1.0,0,0]; obs = [body, a, mesh('B2', ro(BP), T), mesh('g2', ro(S2), TG)]; [q.data.shade_smooth() for q in obs]
    cy = 1.18 if top else .55; col = (.42,.45,.52,1) if top else (.25,.33,.47,1); look(obs, f'{CACHE}/g_{sex}_{name}', [((.5,cy,-6),(.5,cy,0),2.0)], 1280, 760, [(.75,.6,.5,1),col]*2)
