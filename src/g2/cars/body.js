// Car bodies: one smooth implicit skin, cut into real panels, glass and lamps. +Z forward, driver at +X. From Meewasin X, reworked for street cars.
import * as G from './geo.js';
import * as P from './parts.js';
import {ATL} from './atlas.js';
const {V, thin, smax, smin, ss, poly, skin, cut, edge, offset, flip, at, rbox, cyl, rod, lathe, loft, ball, march, clamp, weld, CH} = G, {BLK, GLOSS, DARK, CHR, PLAS} = P, PI = Math.PI;

export function carF(p) {
  const g = p.green, fk = p.front.k, fn = p.front.n, rk = p.rear.k, rn = p.rear.n, zf = p.front.z, zr = p.rear.z, scr = s => { const [z0, y0, z1, y1, cv] = s, a = y1 - y0, b = z0 - z1, l = Math.hypot(a, b), sg = s[5] || 0; return (x, y, z) => ((z - z0) * a + (y - y0) * b) / l + cv * x * x + (sg ? sg * Math.sin(clamp((y - y0) / a) * PI) * -1 : 0); }, ws = g && scr(g.ws), rs = g && scr([-g.rs[0], g.rs[1], -g.rs[2], g.rs[3], g.rs[4], g.rs[5] || 0]), sl = g && Math.sqrt(1 + g.slope * g.slope), y0 = g && g.y;
  return (X, y, z) => {
    const x = Math.abs(X); let w = p.W(z); for (const f of p.flares || []) { const r = Math.hypot(z - f.z, (y - f.y) * (f.sy || 1)); if (r < f.r1) w += f.a * ss(f.r1, f.r0, r) * ss(f.top + .12, f.top - .06, y); } if (p.side) w += p.side(y, z);
    const yc = p.yc(z), t = y - yc; let s = smax((x - w - p.lo * t) * .99, (x - w + p.hi * t) * .97, p.ck || .03); if (p.scoop) s += p.scoop * G.gauss(y - (p.scyf ? p.scyf(z) : p.scy), p.scw || .13) * ss(p.scz[0], p.scz[0] - .40, z) * ss(p.scz[1], p.scz[1] + .40, z);
    const xn = x / p.wr; let tp = y - p.T(z) + p.crown * xn * xn * xn; if (p.hood) tp -= p.hood(x, z);
    const f = z - zf(y) + fk * Math.pow(xn, fn), r = zr(y) + rk * Math.pow(xn, rn) - z, b = p.bot(z) - y;
    let d = smax(s, tp, p.rs || .07); d = smax(d, smax(f, r, .05), p.rf || .09); d = smax(d, b, .06);
    if (p.extra) d = p.extra(d, x, y, z);
    if (g) { const u = y - y0; let q = smax((x - g.w(z) + g.slope * u + (g.barrel ?? .10) * u * u) / sl, y - g.roof(z) + g.crown * x * x, g.kr || .10); q = smax(q, ws(x, y, z), g.kw || .07); q = smax(q, rs(x, y, -z), g.kb || .07); q = smax(q, y0 - (g.b ?? .2) - y, .02); d = smin(d, q, (g.k || .035) + (g.kt || 0) * ss(g.rs[2] + .25, g.rs[2] - .1, z)); }
    return d;
  };
}
export const sideD = (q, x0 = .3) => (x, y, z) => Math.max(q(z, y), x0 - x), topD = (q, y0) => (x, y, z) => Math.max(q(x, z), y0 - y), frontD = (q, z0) => (x, y, z) => Math.max(q(x, y), z0 - z), rearD = (q, z0) => (x, y, z) => Math.max(q(x, y), z - z0);
// outline with flowing corners. A point [a, b, r] keeps a corner of radius about r, [a, b] is rounded generously
export function flow(pts, r = .02, amt = .30) { const n = pts.length, o = []; for (let i = 0; i < n; i++) { const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n]; if (p[2] !== undefined && p[2] < .001) { o.push(p.slice(0, 2)); continue; } const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), k = p[2] ?? Math.min(la, lb) * amt, A = [p[0] + (a[0] - p[0]) * Math.min(.48, k / la), p[1] + (a[1] - p[1]) * Math.min(.48, k / la)], C = [p[0] + (b[0] - p[0]) * Math.min(.48, k / lb), p[1] + (b[1] - p[1]) * Math.min(.48, k / lb)]; for (let t = 0; t <= 4; t++) { const u = t / 4; o.push([(1 - u) ** 2 * A[0] + 2 * u * (1 - u) * p[0] + u * u * C[0], (1 - u) ** 2 * A[1] + 2 * u * (1 - u) * p[1] + u * u * C[1]]); } } return poly(o, 0); }
const join = L => { const o = {...L[0], P: [], N: [], I: [], bd: new Set()}; for (const m of L) { const b = o.P.length / 3; for (const v of m.P) o.P.push(v); for (const v of m.N) o.N.push(v); for (const i of m.I) o.I.push(i + b); } return o; };
export const splitIn = (m, d, w) => cut(m, (x, y, z, i, j, k) => d(x, y, z, i, j, k) + w);
const stripe = (m, d, a, b) => cut(cut(m, (...p) => d(...p) + a)[1], (...p) => d(...p) + b)[0];

// how much each version may simplify
const FINE = {ang: 1.1, tol: .0010, len: .24}, SIMPLE = {ang: 5, tol: .006, len: .7}, ROUGH = {ang: 16, tol: .022, len: 1.6}, TH = l => l > 1 ? ROUGH : l ? SIMPLE : FINE;
export class Body {
  constructor(B, F, lo, hi, lod, h = .052) { this.B = B; this.F = F; this.lod = lod; this.lo = lo; this.hi = hi; const M = skin(F, lo, hi, lod > 1 ? h * 2.6 : lod ? h * 1.7 : h); this.p = [{M, c: [1, 1, 1, 1]}]; this.win = []; }
  take(d) { const got = [], keep = []; for (const e of this.p) { const [a, b] = cut(e.M, d); if (a.I.length) keep.push({...e, M: a}); if (b.I.length) got.push(b); } this.p = keep; return got.length ? join(got) : {P: [], N: [], I: []}; }
  panel(d, c) { if (this.lod && !c) return; const add = []; for (const e of this.p) { if (e.done) continue; const [a, b] = cut(e.M, d); e.M = a; if (b.I.length) add.push({M: b, c: c || e.c, done: 1}); } this.p = this.p.filter(e => e.M.I.length).concat(add); }
  // a stripe between two curves, however thin: d1 outer, d2 inner (both negative inside the stripe)
  band(d1, d2) { const m = this.take(d1); if (!m.I.length) return m; const [out, inn] = cut(m, d2); if (out.I.length) this.p.push({M: out, c: [1, 1, 1, 1]}); return inn; }
  // run mesh edges along a crease so the light breaks cleanly on it
  line(d) { if (this.lod > 1) return; for (const e of this.p) { const [a, b] = cut(e.M, d); if (a.I.length && b.I.length) { const w = weld([a, b]); w.bd = e.M.bd ? new Set(w.bd) : new Set(); e.M = w; } } }
  glass(d, {trim = .014, tcol = GLOSS, tr = .22, tm = 0, tint = [.010, .016, .016, .50], interior = true, dust = 1} = {}) {
    let m = this.take(d); if (!m.I.length) return; if (interior) this.win.push(d); if (trim && !this.lod) { const [ring, inn] = splitIn(m, d, trim); this.solid(ring, tcol, [tr, tm], {gap: .0005, bevel: .002, depth: .012}, .0015); m = inn; } m = thin(m, TH(this.lod));
    this.lod ? this.B.add('misc', offset(m, -.004), [.011, .014, .016, 0], [.05, .0], true) : this.B.add('glass', offset(m, -.004), tint, [.03, dust], true); return m; }
  solid(m, col, pbr, e = {}, off = 0, mat = 'misc') { if (!m.I.length) return; m = thin(m, TH(this.lod)); if (off) m = offset(m, off); if (this.lod || !e) { this.B.add(mat, m, col, pbr, true); return; } const r = edge(m, e); this.B.add(mat, r.panel, col, pbr, true); this.B.add(mat, r.rim, col, pbr, true); }
  // wheel opening with liner; ring > 0 gives a cladding or lip band round it
  arch(z, y, Ra, {ring = 0, off = .010, col = PLAS, rough = .62, metal = 0, xin = .42, xo = .88, paint = false, bot = .19, sq = 0} = {}) {
    if (this.lod > 1) return; const rad = (a, b) => sq ? Math.pow(Math.abs(a) ** (2 + sq) + Math.abs(b) ** (2 + sq), 1 / (2 + sq)) : Math.hypot(a, b), d = (x, yy, zz) => Math.max((yy < y ? Math.abs(zz - z) : rad(zz - z, yy - y)) - Ra, xin - x); this.take(d); if (ring) { const m = this.take((x, a, b) => d(x, a, b) - ring); paint ? this.solid(m, [1, 1, 1, 1], [], {gap: .001, bevel: .005, depth: .05}, off, 'paint') : this.solid(m, col, [rough, metal], {gap: .001, bevel: .005, depth: .05}, off); }
    const A = Math.acos(clamp((bot - y) / Ra, -.45, .95)), n = this.lod ? 8 : 20; this.B.add('misc', at(flip(lathe([[Ra + .012, xin], [Ra + .012, xo]], n, 2 * A, -A)), 0, y, z), [.014, .014, .015], [.95], true); const o = {P: [xin, bot + .02, z], N: [1, 0, 0], I: []}; for (let i = 0; i <= n; i++) { const a = -A + 2 * A * i / n; o.P.push(xin, y + Math.cos(a) * (Ra + .012), z + Math.sin(a) * (Ra + .012)); o.N.push(1, 0, 0); if (i) o.I.push(0, i, i + 1); } this.B.add('misc', o, DARK, [.95], true);
  }
  finish(gap = {}) { for (const e of this.p) this.solidPaint(e, gap); if (!this.lod) this.inner(); }
  solidPaint(e, gap) { e.M = thin(e.M, TH(this.lod)); if (this.lod) { this.B.add('paint', e.M, e.c, [], true); return; } const r = edge(e.M, {gap: .0017, bevel: .0026, depth: .014, ...gap}); this.B.add('paint', r.panel, e.c, [], true); const q = e.c[3] === 0; this.B.add('paint', r.rim, q ? [e.c[0] * .3, e.c[1] * .3, e.c[2] * .3, 0] : [.16, .16, .16, 1], [], true); }
  under(col = [.018, .018, .019]) { const m = this.take((x, y, z, nx, ny) => ny + .80); if (m.I.length) this.B.add('misc', thin(m, this.lod ? TH(this.lod) : SIMPLE), col, [.85, .2], true); }
  inner(col = [.030, .030, .032]) { const F2 = (x, y, z) => this.F(x, y, z) + .036; let M = skin(F2, this.lo, this.hi, .115); for (const d of this.win) M = cut(M, (...a) => d(...a) - .026)[0]; M = thin(M, SIMPLE); const [lo, hi] = cut(M, (x, y) => y - this.head || 9); this.B.add('misc', flip(lo.I.length ? lo : M), col, [.92], true); if (lo.I.length && hi.I.length) this.B.add('misc', flip(hi), col, [.92], true); }
}

// lens, bezel, bowl, light strip and projectors behind a cut in the skin. drl: 'low' | 'top' | 'ring' | 'out' | null
export function headlamp(b, d, {drl = 'low', proj = [], tint = [.75, .82, .9, .08], bz = .055, dim = 1, bowl = [.05, .053, .058], w = .012, inset = .010, split = null, amber = null, lodImg = 'lamp', bowlM = .8} = {}) {
  const B = b.B; let m = b.take(d); if (!m.I.length) return; if (b.lod) { m = thin(m, TH(b.lod)); const U = []; const u = ATL[lodImg]; let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (let i = 0; i < m.P.length; i += 3) { x0 = Math.min(x0, m.P[i]); x1 = Math.max(x1, m.P[i]); y0 = Math.min(y0, m.P[i + 1]); y1 = Math.max(y1, m.P[i + 1]); } for (let i = 0; i < m.P.length; i += 3) U.push(u[0] + (u[2] - u[0]) * (.03 + .94 * (m.P[i] - x0) / (x1 - x0)), u[3] - (u[3] - u[1]) * (.03 + .94 * (m.P[i + 1] - y0) / (y1 - y0))); B.add('misc', {...m, U}, [1, 1, 1, .2], [.08, .3, CH.head, 1.6], true); return; }
  m = thin(m, FINE); const [ring, inn] = splitIn(m, d, .005); b.solid(ring, GLOSS, [.2], {gap: .0012, bevel: .002, depth: .02}); B.add('glass', offset(inn, -.001), tint, [.03, .5], true); B.add('misc', offset(m, -bz), [...bowl, 0], [.22, bowlM], true); const r = edge(m, {gap: .004, bevel: .001, depth: bz}); B.add('misc', r.rim, [bowl[0] * 1.2, bowl[1] * 1.2, bowl[2] * 1.2, 0], [.2, bowlM], true);
  if (drl) { let st = stripe(inn, d, inset, inset + w); if (split) st = cut(st, split)[1]; B.add('misc', offset(st, -.016), [1, .98, .94, 0], [.3, 0, CH.drl, 5 * dim], true); }
  if (amber) { const a = cut(inn, amber)[1]; if (a.I.length) B.add('misc', offset(a, -.022), [.85, .28, .02, 0], [.25, .2, CH.sig, 6], true); }
  for (const [x, y, rr, sq] of proj) { const z = march(b.F, [x, y, 4.5], [0, 0, -1], 6)[2] - .030; if (sq) { B.add('misc', at(rbox(rr * 2.3, rr * 2, .03, .008), x, y, z - .012), CHR, [.10, 1], true); B.add('misc', at(rbox(rr * 1.8, rr * 1.4, .02, .010), x, y, z + .004), [.86, .9, 1, 0], [.05, .2, CH.head, 5 * dim], true); continue; }
    const L = q => at(q, x, y, z, 0, -PI / 2); B.add('misc', L(lathe([[rr * 1.35, -.022], [rr * 1.32, .002], [rr * 1.16, .006], [rr * 1.02, -.006]], 22)), CHR, [.10, 1], true); B.add('misc', L(lathe([[rr * 1.04, -.004], [rr * .8, .006], [rr * .45, .013], [0, .016]], 18)), [.80, .86, .96, 0], [.05, .3, CH.head, 7 * dim], true); }
}
export function taillamp(b, d, {band: w = .016, inset = .010, tint = [.30, .003, .005, .55], glow = 1, white = null, core = true, bars = 0} = {}) {
  const B = b.B; let m = b.take(d); if (!m.I.length) return; if (b.lod) { m = thin(m, TH(b.lod)); B.add('misc', m, [.34, .008, .008, .3], [.12, 0, CH.tail, 1.6], true); return; }
  m = thin(m, FINE); const [ring, inn] = splitIn(m, d, .004); b.solid(ring, GLOSS, [.2], {gap: .0012, bevel: .002, depth: .02}); let lens = inn; if (white) { const [a, c] = cut(inn, white); lens = a; B.add('glass', offset(c, -.001), [.75, .78, .8, .30], [.03, .6], true); B.add('misc', offset(c, -.024), [.55, .56, .58, 0], [.25, .7], true); } B.add('glass', offset(lens, -.001), tint, [.03, .6], true); B.add('misc', offset(m, -.034), [.10, .008, .008, 0], [.25, .6], true); const r = edge(m, {gap: .004, bevel: .001, depth: .034}); B.add('misc', r.rim, [.10, .008, .008, 0], [.3, .5], true);
  const st = stripe(lens, d, inset, inset + w); B.add('misc', offset(st, -.012), [1, .022, .014, 0], [.3, 0, CH.tail, 2.6 * glow], true); if (core) { let c2 = cut(lens, (...q) => d(...q) + inset + w + .010)[1]; if (bars && c2.I.length) c2 = cut(c2, (x, y) => Math.abs(((y / bars) % 1 + 1) % 1 - .5) - .30)[1]; if (c2.I.length) B.add('misc', offset(c2, -.022), [.85, .022, .016, 0], [.25, .1, CH.brake, 4.5 * glow], true); }
}
export function recess(b, d, depth = .06, {col = [.006, .006, .007], rim = [.014, .014, .015], grille = null} = {}) { const B = b.B; let m = b.take(d); if (!m.I.length) return; m = thin(m, TH(b.lod)); if (b.lod) { if (grille?.img) { const u = ATL[grille.img], U = []; let y0 = 9, y1 = -9; for (let i = 1; i < m.P.length; i += 3) { y0 = Math.min(y0, m.P[i]); y1 = Math.max(y1, m.P[i]); } for (let i = 0; i < m.P.length; i += 3) U.push(u[0] + (u[2] - u[0]) * clamp(m.P[i], .02, .98), u[3] - (u[3] - u[1]) * (.03 + .94 * (m.P[i + 1] - y0) / (y1 - y0 || 1))); B.add('misc', {...m, U}, [...(grille.c || [1, 1, 1]), .5], [.35, .4], true); } else B.add('misc', offset(m, -.01), col, [.9], true); return; }
  B.add('misc', offset(m, -depth - .03), col, [.9], true); const r = edge(m, {gap: -.001, bevel: .001, depth: depth + .03}); B.add('misc', flip(r.rim), rim, [.5], true); return m; }
// slats behind an opening: horizontal (dir 'h') or vertical ('v'), clipped to the outline and following the nose
export function slats(b, d, {y0, y1, x1, n = 5, h = .008, dir = 'h', col = CHR, pbr = [.14, .95], back = .012, out = .014, end = 1, x0 = null} = {}) {
  if (b.lod) return; const B = b.B, F = b.F, zs = end * 6.5, inD = (x, y) => d(Math.abs(x), y, end * 9, 0, 0, end) < -.002, zAt = (x, y) => march(F, [x, y, zs], [0, 0, -end], 7)[2] - end * back;
  if (dir === 'h') for (let i = 0; i < n; i++) { const y = y0 + (y1 - y0) * (i + .5) / n; let xe = 0; for (let x = 0; x <= x1; x += .008) if (inD(x, y)) xe = x; if (xe < .03) continue; let xs = -xe; if (x0 !== null) { xs = x0; while (xs < xe && !inD(xs, y)) xs += .008; } const m = 10, r = []; for (let k = 0; k <= m; k++) { const x = xs + (xe - xs) * k / m, z = zAt(x, y); r.push([[-.5, -1], [0, -1], [.5, 0], [0, 1], [-.5, 1]].map(([a, q]) => [x, y + q * h * .5, z + end * a * out])); } B.add('misc', loft(r, {ang: 40}), col, pbr, x0 !== null); }
  else for (let i = 0; i < n; i++) { const x = -x1 + 2 * x1 * (i + .5) / n; let a = 9, c = -9; for (let y = y0; y <= y1; y += .006) if (inD(x, y)) { a = Math.min(a, y); c = Math.max(c, y); } if (c - a < .02) continue; const r = []; for (let k = 0; k <= 4; k++) { const y = a + (c - a) * k / 4, z = zAt(x, y); r.push([[-1, -.5], [-1, 0], [0, .5], [1, 0], [1, -.5]].map(([q, e]) => [x + q * h * .5, y, z + end * e * out])); } B.add('misc', loft(r, {ang: 40}), col, pbr); }
}
export const strip = (b, d, col, pbr, off = .004) => { const m = b.take(d); b.solid(m, col, pbr, {gap: .0005, bevel: .003, depth: .012}, off); };
export {ATL};
