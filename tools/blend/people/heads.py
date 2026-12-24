# Four men and four women, shaped from the two CC0 heads. All share one set of triangles, so the game can blend between them. -> heads.npz, picture heads-0.jpg
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
LM = {'m': dict(chin=1.590, low=1.6115, lip=1.6245, top=1.6350, sub=1.6468, tip=(1.6641,-.177), nas=1.7021, eye=(.0356,1.7012,-.1317), brow=1.7185, mw=.0300, gon=(.060,1.612,-.065), ck=(.052,1.667,-.115), ear=1.680),
      'f': dict(chin=1.597, low=1.6170, lip=1.6310, top=1.6430, sub=1.6525, tip=(1.6708,-.1857), nas=1.7125, eye=(.0365,1.7053,-.1348), brow=1.7250, mw=.0275, gon=(.054,1.618,-.065), ck=(.050,1.674,-.118), ear=1.684)}
def shape(P, sex, N=None, **k):
    # numbers are millimetres unless noted. jaw/cheek/skull widths, nose, lips, eyes, brow, fat, age
    g = lambda n: k.get(n, 0)*.001; L = LM[sex]; P = P.copy(); x, y, z = P.T.copy(); s = np.where(x < 0, -1., 1.); ax = abs(x); front = ss(-.02, -.09, z); o = np.zeros_like(P); face = ss(1.555, 1.60, y); ex, ey, ez = L['eye']
    G = lambda cx, cy, cz, r: np.exp(-(((ax-cx)**2+(y-cy)**2+(z-cz)**2)/r**2)); sk = ss(1.69, 1.74, y)
    o[:,0] += s*g('jaw')*G(*L['gon'], .038)+s*g('cheek')*G(L['ck'][0]+.012, L['ck'][1], L['ck'][2]+.02, .030)+s*g('skull')*ss(1.68, 1.75, y)*(ax/.08)+s*g('temple')*G(.066, 1.735, -.10, .03)
    o[:,2] += -g('cheek')*.7*G(*L['ck'], .024)
    # length of the lower face, chin
    lf = ss(L['sub']+.012, L['chin'], y)*ss(1.50, 1.57, y); o[:,1] -= g('long')*lf; c = G(0, L['chin'], -.150, .024); o[:,2] -= g('chin')*c; o[:,0] += s*g('chinw')*G(.016, L['chin'], -.14, .018)*np.minimum(1, ax/.012)
    # nose: width of the wings, bridge, tip up, length, hump
    ty, tz = L['tip']; w = G(.013, ty-.009, tz+.022, .014); o[:,0] += s*g('nosew')*w*np.minimum(1, ax/.008); br = np.exp(-(ax/.011)**2)*ss(ty, ty+.012, y)*ss(L['brow']+.004, L['nas']-.004, y)*front; o[:,2] -= g('bridge')*br; o[:,0] += s*g('bridgew')*G(.010, (ty+L['nas'])/2, tz+.025, .013)*np.minimum(1, ax/.006)
    tp = np.exp(-(ax/.014)**2)*gs(y, ty-.002, .012)*ss(-.135, -.155, z); o[:,2] -= g('tip')*tp; o[:,1] += g('tipup')*tp; o[:,0] += s*g('tipw')*tp*np.minimum(1, ax/.006)
    # lips
    li = front*ss(-.13, -.145, z); up = np.exp(-(ax/(L['mw']*.72))**2)*gs(y, (L['lip']+L['top'])/2+.001, .0062)*li; lo = np.exp(-(ax/(L['mw']*.66))**2)*gs(y, (L['lip']+L['low'])/2, .0068)*li; o[:,2] -= g('lips')*(up*.9+lo); o[:,1] += g('lips')*.55*up*ss(L['lip'], L['top'], y)-g('lips')*.5*lo*ss(L['lip'], L['low'], y); mc = np.exp(-(ax/.034)**2)*gs(y, L['lip'], .014)*li; o[:,0] += s*g('mouthw')*mc*np.minimum(1, ax/.02)
    o[:,1] += g('smile')*G(L['mw'], L['lip'], -.140, .010)
    # eyes: lids open or heavy, slant, brow ridge, deep or full sockets
    lid = np.exp(-((ax-ex)/.018)**2)*np.exp(-((y-(ey+.0062))/.0052)**2)*ss(-.118, -.13, z); o[:,1] -= g('lid')*lid; o[:,2] -= g('lidfull')*np.exp(-((ax-ex)/.020)**2)*gs(y, ey+.011, .007)*ss(-.11, -.125, z); ol = np.exp(-((ax-ex)/.026)**2)*gs(y, ey, .012)*ss(-.10, -.12, z); o[:,1] += g('slant')*ol*np.clip((ax-ex)/.015, -1, 1)
    inner = G(ex-.017, ey-.001, -.128, .008); o[:,0] -= s*g('fold')*inner*.4; o[:,1] -= g('fold')*inner*.5
    bw = np.exp(-((ax-.030)/.026)**2)*gs(y, L['brow']-.001, .010)*front; o[:,2] -= g('brow')*bw; o[:,1] -= g('browdrop')*bw
    # flesh: cheeks, under the chin, neck; age: folds, bags, jowls
    ch = G(.043, (L['lip']+ty)/2, -.122, .024); o += np.stack([s*.75,0*s,-.65*np.ones_like(s)], 1)*(g('fat')*ch)[:,None]; un = np.exp(-(ax/.034)**2)*gs(y, L['chin']-.018, .018)*ss(-.02, -.07, z)*ss(-.150, -.125, z); o[:,1] -= g('fat')*1.1*un; o[:,0] += s*g('fat')*.8*G(L['gon'][0], L['gon'][1]-.004, L['gon'][2], .032)
    ne = ss(1.58, 1.55, y)*ss(1.46, 1.50, y); o[:,0] += x/.06*g('neck')*ne; o[:,2] += (z+.04)/.06*g('neck')*ne
    a = k.get('age', 0)
    if a:
        q = np.clip((y-L['lip'])/(ty-.004-L['lip']), -.45, 1.1); fx = L['mw']+.006-.014*q; fo = np.exp(-((ax-fx)/.0030)**2)*ss(-.5, -.1, q)*ss(1.1, .8, q)*front; puff = np.exp(-((ax-fx-.007)/.006)**2)*ss(-.5, -.1, q)*ss(1.1, .7, q)*front; o[:,2] += a*(.0016*fo-.0013*puff)
        bag = np.exp(-((ax-ex)/.013)**2); o[:,2] += a*bag*(-.0014*gs(y, ey-.0125, .004)+.0013*gs(y, ey-.019, .0035))*ss(-.10, -.12, z); jl = G(.040, L['chin']+.008, -.108, .015); o[:,1] -= a*.0045*jl; o[:,0] += s*a*.0025*jl; o[:,1] -= a*.0022*np.exp(-((ax-ex-.012)/.012)**2)*gs(y, ey+.010, .007)*ss(-.10, -.12, z)
        o[:,2] += a*.0006*np.exp(-(ax/.035)**2)*np.sin((y-1.735)/.0085*math.pi)*gs(y, 1.752, .016)*front; o[:,2] -= a*.0008*G(0, ty-.004, tz, .012); lipk = (up+lo)*.0012*a; o[:,2] += lipk
    return P+o*face[:,None]
WHO = {'m': [dict(jaw=-1, cheek=-1, nosew=-.5, lips=.4, bridge=.6),                                                                   # lean, mid twenties
             dict(jaw=3, fat=6, neck=5, age=1.0, nosew=1.6, tip=1.6, tipw=1, lips=-1.2, browdrop=1.4, chinw=2, bridge=1.2, skull=2, lid=.6),      # heavy, late fifties
             dict(jaw=.5, cheek=1, nosew=4.6, bridge=-2.6, bridgew=1.6, tipw=2, lips=3.4, mouthw=1.5, long=-1, brow=.4, chin=-.5, temple=-1),       # broad nose, full lips
             dict(jaw=1, cheek=4.2, nosew=1.6, bridge=-3.4, bridgew=.8, lid=1.3, lidfull=2.2, fold=2.6, slant=1.2, brow=-2.2, long=-2, chin=-1, lips=.8, tip=-1.5)],  # wide cheekbones, smooth lids
       'f': [dict(jaw=-1, nosew=-1.2, lips=.8, tipup=.8, tip=-1.2),
             dict(jaw=1.5, fat=4.2, neck=2, age=.85, nosew=.6, lips=-1.2, browdrop=1, lid=.6, tip=.6, mouthw=.5),
             dict(cheek=1, nosew=3.4, bridge=-2.6, bridgew=1, tipw=1.4, lips=2.8, mouthw=1.2, long=-.5, chin=-.5),
             dict(jaw=-.5, cheek=3.0, nosew=.6, bridge=-3.2, lid=1.0, lidfull=2.0, fold=2.4, slant=1.4, long=-2.5, chin=-.8, tip=-2.2, lips=.4)]}
if __name__ == '__main__':
    out = {}; obs = []
    for j, sex in enumerate('mf'):
        b = np.load(f'{CACHE}/body_{sex}.npz'); P, T, W = b['P'], b['T'], b['W']; r = np.hypot(P[:,0]/.115, (P[:,2]+.02)/.115); f = np.where(P[:,1] > 1.545, 1, np.minimum(1.13-r, P[:,1]-1.37)); keep = (f[T] > 0).all(1); Ph, Th = tidy(P, T[keep]); idx = np.array([0]); mp = {tuple(p): i for i, p in enumerate(P)}; idx = np.array([mp[tuple(p)] for p in Ph])
        # the inside of the mouth is never seen
        inside = (abs(Ph[:,0]) < .035)&(Ph[:,2] > -.125)&(Ph[:,2] < -.03)&(Ph[:,1] > 1.592)&(Ph[:,1] < 1.668); Th = Th[~inside[Th].all(1)]
        out[f'T_{sex}'] = Th; out[f'W_{sex}'] = W[idx]; out[f'P_{sex}'] = Ph
        for i, k in enumerate(WHO[sex]):
            Q = shape(Ph, sex, **k); out[f'{sex}{i}'] = Q; o = mesh(f'{sex}{i}', Q@roty(math.radians(28 if i%2 else -20)).T+[(i-1.5)*.27,-j*.33,0], Th); o.data.shade_smooth(); obs.append(o)
            for K in 'LR': e = b['eye'+K]; bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=e[3], location=np.array(e[:3])@roty(math.radians(28 if i%2 else -20)).T+[(i-1.5)*.27,-j*.33,0]); q = bpy.context.object; q.data.shade_smooth(); obs.append(q)
    np.savez_compressed(f'{CACHE}/heads.npz', **out); print({k: v.shape for k, v in out.items()})
    if 'look' in argv: look(obs, f'{CACHE}/heads', [((0,1.51,-5),(0,1.51,0),1.12)], 1280, 760, [(.78,.62,.52,1)]*len(obs))
