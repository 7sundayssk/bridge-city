# Joins the twig tiles into two pages per season: assets/flora/<season>.webp (colour, bled past every edge) and <season>d.webp (grey planes:
# cut-out at full size, then normal x, normal y, light through, hollows at half size). python with numpy + Pillow: pack.py <summer|winter> [quality colour] [quality data]
import sys, os, numpy as np
from PIL import Image
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..')); S = sys.argv[1]; QC, QD = (list(map(int, sys.argv[2:4])) + [62, 55])[:2]; D = f'shots/tiles/{S}/'; os.makedirs('assets/flora', exist_ok=True)
GRID = ['elm', 'elm2', 'ash', 'poplar', 'willow', 'crab', 'lilac', 'hedge', 'spruce', 'pine', 'cedar', 'tuft', 'seed', ['elmC', 'ashC', 'poplarC', 'willowC'], ['crabC', 'lilacC', 'spruceC', 'pineC']]
def half(a): return (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
def bleed(a):  # colour spreads outward into the empty parts: each hole takes the mean of the finest level that knows it
    al = a[..., 3:4]; L = [(a * al, al)]
    while L[-1][0].shape[0] > 1: L.append((half(L[-1][0]), half(L[-1][1])))
    out = L[-1][0] / np.maximum(L[-1][1], 1e-5)
    for p, w in L[-2::-1]: up = out.repeat(2, 0).repeat(2, 1); k = np.clip(w * 3, 0, 1); out = p / np.maximum(w, 1e-5) * k + up * (1 - k)
    out[..., 3:4] = al; return out
P = np.zeros((2048, 2048, 9), np.float32); P[..., 4:6] = .5; P[..., 7] = 1
for i, n in enumerate(GRID):
    y, x = i // 4 * 512, i % 4 * 512
    for j, m in enumerate(n if isinstance(n, list) else [n]):
        a = np.load(D + m + '.npy').astype(np.float32); s = a.shape[0]; yy, xx = y + (j // 2) * 256, x + (j % 2) * 256; P[yy:yy + s, xx:xx + s] = bleed(a)
srgb = lambda v: np.where(v <= .0031308, v * 12.92, 1.055 * np.maximum(v, 1e-9) ** (1 / 2.4) - .055); b8 = lambda v: (np.clip(v, 0, 1) * 255 + .5).astype(np.uint8)
Image.fromarray(b8(srgb(P[..., :3]))).save(f'assets/flora/{S}.webp', quality=QC, method=6)
H = half(P[..., 4:]); al = b8(P[..., 3]); d = np.concatenate([al, np.concatenate([b8(H[..., 0]), b8(H[..., 1])], 1), np.concatenate([b8(H[..., 4] * 2), b8(H[..., 3])], 1)], 0); Image.fromarray(d).save(f'assets/flora/{S}d.webp', quality=QD, method=6)
print(S, *(os.path.getsize(f'assets/flora/{S}{k}.webp') // 1024 for k in ('', 'd')), 'KB')
