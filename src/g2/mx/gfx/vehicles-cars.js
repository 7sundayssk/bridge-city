// Car bodies: each is a smooth implicit skin cut into real panels, glass and lamps.
import * as THREE from 'three/webgpu';
import * as G from './vehicles-geo.js';
import * as P from './vehicles-parts.js';
import {ATL} from './vehicles-mat.js';
const {V, spl, smax, smin, ss, gauss, poly, skin, cut, edge, offset, flip, at, mir, rbox, cyl, rod, pipe, plate, lathe, loft, ball, march, clamp} = G, {BLK, GLOSS, DARK, ALU, CHR, STEEL, CARB, RUB} = P, PI = Math.PI;

// Generic car skin
export function carF(p) {
  const g = p.green, fk = p.front.k, fn = p.front.n, rk = p.rear.k, rn = p.rear.n, zf = p.front.z, zr = p.rear.z, scr = (s) => { const [z0, y0, z1, y1, cv] = s, a = y1 - y0, b = z0 - z1, l = Math.hypot(a, b); return (x, y, z) => ((z - z0) * a + (y - y0) * b) / l + cv * x * x; }, ws = g && scr(g.ws), rs = g && scr([-g.rs[0], g.rs[1], -g.rs[2], g.rs[3], g.rs[4]]), sl = g && Math.sqrt(1 + g.slope * g.slope);
  return (X, y, z) => {
    const x = Math.abs(X); let w = p.W(z); for (const f of p.flares) { const r = Math.hypot(z - f.z, (y - f.y) * (f.sy || 1)); if (r < f.r1) w += f.a * ss(f.r1, f.r0, r) * ss(f.top + .1, f.top - .06, y); }
    const yc = p.yc(z), t = y - yc; let s = smax((x - w - p.lo * t) * .99, (x - w + p.hi * t) * .97, p.ck || .03); if (p.scoop) s += p.scoop * gauss(y - p.scy, .13) * ss(p.scz[0], p.scz[0] - .35, z) * ss(p.scz[1], p.scz[1] + .35, z);
    const xn = x / p.wr; let tp = y - p.T(z) + p.crown * xn * xn * xn; if (p.hood) tp -= p.hood(x, z);
    const f = z - zf(y) + fk * Math.pow(xn, fn), r = zr(y) + rk * Math.pow(xn, rn) - z, b = p.bot(z) - y;
    let d = smax(s, tp, p.rs || .07); d = smax(d, smax(f, r, .05), p.rf || .09); d = smax(d, b, .06);
    if (p.extra) d = p.extra(d, x, y, z);
    if (g) { let q = smax((x - g.w(z) + g.slope * (y - g.y) + (g.barrel || .10) * (y - g.y) * (y - g.y)) / sl, y - g.roof(z) + g.crown * x * x, g.kr || .10); q = smax(q, ws(x, y, z), g.kw || .07); q = smax(q, rs(x, y, -z), g.kb || .07); q = smax(q, g.y - (g.b ?? .2) - y, .02); d = smin(d, q, g.k || .035); }
    return d;
  };
}
const sideD = (q, x0 = .3) => (x, y, z) => Math.max(q(z, y), x0 - x), topD = (q, y0) => (x, y, z) => Math.max(q(x, z), y0 - y), frontD = (q, z0) => (x, y, z) => Math.max(q(x, y), z0 - z), rearD = (q, z0) => (x, y, z) => Math.max(q(x, y), z - z0);
const join = L => { const o = {...L[0], P: [], N: [], I: [], bd: new Set()}; for (const m of L) { const b = o.P.length / 3; for (const v of m.P) o.P.push(v); for (const v of m.N) o.N.push(v); for (const i of m.I) o.I.push(i + b); } return o; };

class Body {
  constructor(B, F, lo, hi, lod, h) { this.B = B; this.F = F; this.lod = lod; this.lo = lo; this.hi = hi; const M = skin(F, lo, hi, lod ? (h > .04 ? .12 : .088) : (h || .032) * 1.2); this.p = [{M, c: [1, 1, 1, 1]}]; this.win = []; }
  take(d) { const got = [], keep = []; for (const e of this.p) { const [a, b] = cut(e.M, d); if (a.I.length) keep.push({...e, M: a}); if (b.I.length) got.push(b); } this.p = keep; return got.length ? join(got) : {P: [], N: [], I: []}; }
  panel(d, c) { if (this.lod && !c) return; const m = this.p.length, add = []; for (const e of this.p) { if (e.done) continue; const [a, b] = cut(e.M, d); e.M = a; if (b.I.length) add.push({M: b, c: c || e.c, done: 1}); } this.p = this.p.filter(e => e.M.I.length).concat(add); }
  // black or chrome surround + glass inset; interior gets the same opening
  glass(d, {trim = .014, tcol = GLOSS, tr = .25, tm = 0, tint = [.02, .028, .03, .62], interior = true} = {}) { let m = this.take(d); if (!m.I.length) return; if (interior) this.win.push(d); if (trim && !this.lod) { const [ring, inn] = splitIn(m, d, trim); this.solid(ring, tcol, [tr, tm], {gap: .0005, bevel: .002, depth: .012}, .0015); m = inn; } this.lod ? this.B.add('misc', offset(m, -.004), [.012, .015, .018], [.06, 0], true) : this.B.add('glass', offset(m, -.004), tint, [], true); return m; }
  solid(m, col, pbr, e = {}, off = 0, mat = 'misc') { if (!m.I.length) return; if (off) m = offset(m, off); if (this.lod || !e) { this.B.add(mat, m, col, pbr, true); return; } const r = edge(m, e); this.B.add(mat, r.panel, col, pbr, true); this.B.add(mat, r.rim, col, pbr, true); }
  arch(z, y, Ra, {ring = .045, off = .010, col = BLK, rough = .5, xin = .42, xo = .88, paint = false, bot = .19} = {}) {
    const d = (x, yy, zz) => Math.max((yy < y ? Math.abs(zz - z) + Math.max(0, y - yy) * .0 : Math.hypot(zz - z, yy - y)) - Ra, xin - x); this.take(d); if (ring) { const m = this.take((x, a, b) => d(x, a, b) - ring); paint ? this.solid(m, [1, 1, 1, 1], [], {gap: .001, bevel: .005, depth: .05}, off, 'paint') : this.solid(m, col, [rough], {gap: .001, bevel: .005, depth: .05}, off); }
    const A = Math.acos(clamp((bot - y) / Ra, -.45, .95)); this.B.add('misc', at(flip(lathe([[Ra + .012, xin], [Ra + .012, xo]], this.lod ? 10 : 28, 2 * A, -A)), 0, y, z), [.02, .02, .021], [.95], true); { const n = this.lod ? 8 : 24, o = {P: [xin, bot + .02, z], N: [1, 0, 0], I: []}; for (let i = 0; i <= n; i++) { const a = -A + 2 * A * i / n; o.P.push(xin, y + Math.cos(a) * (Ra + .012), z + Math.sin(a) * (Ra + .012)); o.N.push(1, 0, 0); if (i) o.I.push(0, i, i + 1); } this.B.add('misc', o, DARK, [.95], true); }
  }
  finish(gap = {}) { for (const e of this.p) this.solidPaint(e, gap); this.inner(); }
  solidPaint(e, gap) { if (this.lod) { this.B.add('paint', e.M, e.c, [], true); return; } const r = edge(e.M, {gap: .0022, bevel: .0035, depth: .016, ...gap}); this.B.add('paint', r.panel, e.c, [], true); { const q = e.c[3] < 0; this.B.add('paint', r.rim, q ? [e.c[0] * .3, e.c[1] * .3, e.c[2] * .3, -1] : [.22, .22, .22, 0], [], true); }
  }
  // underside: coarse copy, the fine skin keeps only what is seen
  under(z = 0) { const lim = (x, y, z, nx, ny) => ny + .80; if (!this.lod) { this.take(lim); const c = cut(skin(this.F, this.lo, this.hi, .10), lim)[1]; this.B.add('misc', offset(c, -.006), [.02, .02, .021], [.8, .2], true); } }
  inner() { const F2 = (x, y, z) => this.F(x, y, z) + .038; let M = skin(F2, this.lo, this.hi, this.lod ? .19 : .10); for (const d of this.win) M = cut(M, (...a) => d(...a) - .028)[0]; this.B.add('misc', flip(M), [.022, .022, .024], [.92], true); }
}
function splitIn(m, d, w) { const [a, b] = cut(m, (x, y, z, i, j, k) => d(x, y, z, i, j, k) + w); return [a, b]; }

// thin stripe a..b inside a curve
const stripe = (m, d, a, b) => cut(cut(m, (...p) => d(...p) + a)[1], (...p) => d(...p) + b)[0];
function headlamp(b, d, {drl = 'low', proj = [], tint = [.75, .82, .9, .10], y0, bz = .055, dim = 1} = {}) {
  const B = b.B, m = b.take(d); if (!m.I.length) return; if (b.lod) { B.add('misc', m, [.75, .8, .85], [.1, .3, .9], true); return; }
  const [ring, inn] = splitIn(m, d, .006); b.solid(ring, GLOSS, [.2], {gap: .0012, bevel: .002, depth: .02}); B.add('glass', offset(inn, -.001), tint, [], true); B.add('misc', offset(m, -bz), [.035, .037, .042], [.28, .7], true); const r = edge(m, {gap: .004, bevel: .001, depth: bz}); B.add('misc', r.rim, [.04, .042, .046], [.25, .6], true);
  const st = cut(stripe(inn, d, .014, .025), (x, y) => drl === 'low' ? y - y0(x) : y0(x) - y)[1]; B.add('misc', offset(st, -.018), [1, .97, .92], [.3, 0, 5 * dim], true);
  for (const [x, y, rr] of proj) { const z = march(b.F, [x, y, 3], [0, 0, -1])[2] - .030; const L = q => at(q, x, y, z, 0, -PI / 2); B.add('misc', L(lathe([[rr * 1.25, -.02], [rr * 1.25, .002], [rr * 1.12, .006], [rr * 1.02, -.004]], 28)), CHR, [.12, 1], true); B.add('misc', L(lathe([[rr * 1.04, -.004], [rr * .8, .006], [rr * .45, .013], [0, .016]], 24)), [.85, .9, 1], [.05, .2, 2.6 * dim], true); }
}
function taillamp(b, d, {band: w = .02, tint = [.35, .004, .006, .45], glow = 1} = {}) {
  const B = b.B, m = b.take(d); if (!m.I.length) return; if (b.lod) { B.add('misc', m, [.5, .012, .01], [.15, 0, 0, 1.2], true); return; }
  const [ring, inn] = splitIn(m, d, .005); b.solid(ring, GLOSS, [.2], {gap: .0012, bevel: .002, depth: .02}); B.add('glass', offset(inn, -.001), tint, [], true); B.add('misc', offset(m, -.03), [.05, .008, .008], [.3, .5], true); const r = edge(m, {gap: .004, bevel: .001, depth: .03}); B.add('misc', r.rim, [.08, .008, .008], [.3, .4], true);
  const st = stripe(inn, d, .012, .012 + w); B.add('misc', offset(st, -.014), [1, .025, .015], [.3, 0, 0, 5 * glow], true); const st2 = cut(inn, (x, y, z) => d(x, y, z) + .024 + w)[1]; B.add('misc', offset(st2, -.022), [.8, .03, .02], [.3, 0, 0, 1.2 * glow], true);
}
function recess(b, d, depth = .06, hex) { const B = b.B, m = b.take(d); if (!m.I.length) return; B.add('misc', offset(m, b.lod ? -.01 : -depth - .03), [.006, .006, .007], [.9], true); if (b.lod) return; const r = edge(m, {gap: -.001, bevel: .001, depth: depth + .03}); B.add('misc', flip(r.rim), [.014, .014, .015], [.55], true); if (hex) P.hexGrille(B, b.F, d, hex); }
function mirror(B, x, y, z, s = 1, mat = 'paint', c = [1, 1, 1, 1]) { const M = skin((X, Y, Z) => { const k = 1 - 2.2 * Math.max(0, Z) * Math.max(0, Z) / .02 * .28; return smax(smax(Math.abs(X - .008) - .098 * k - .06 * Y, Math.abs(Y) - .062 * k - .10 * X, .06), smax(-.034 - Z, Z - .085, .01), .025); }, [-.13, -.1, -.06], [.13, .1, .12], .021, false); const q = at(M, x + .10 * s, y + .05 * s, z, 0, -.12, 0, s); B.add(mat, q, c, [.35], true); B.add('misc', at(rbox(.165 * s, .095 * s, .006, .003), x + .107 * s, y + .05 * s, z - .034 * s, 0, -.12, .05), CHR, [.03, 1], true); B.add('misc', rod([x - .05, y - .02, z + .02], [x + .06 * s, y + .02 * s, z + .02], .013), BLK, [.4], true); }
const splitter = (B, F, y, z0, ext, back, hw, col = CARB, t = .016) => { const q = []; for (let i = 0; i <= 24; i++) { const x = (i / 12 - 1) * hw, z = march(F, [x, y + .05, 3.4], [0, 0, -1])[2]; q.push([x, (Number.isFinite(z) && z > z0 ? z : z0) + ext * (1 - .3 * Math.abs(x / hw) ** 4)]); } q.push([hw, back], [-hw, back]); B.add('misc', at(plate(q, t, 'xz', .005), 0, y, 0), col, [.35, .1]); };
const skirt = (B, z0, z1, x, y, h = .07, w = .05, col = CARB) => { const n = 10, r = []; for (let i = 0; i <= n; i++) { const t = i / n, z = z0 + (z1 - z0) * t, k = .4 + .6 * Math.min(1, Math.min(t, 1 - t) * 6); r.push([[-w, h], [0, h * .8], [w * .35 * k, h * .35], [w * k, .012], [w * k, 0], [-w, 0]].map(([a, b]) => [x + a, y + b, z])); } B.add('misc', loft(r, {ang: 40}), col, [.4, .1], true); };
const flap = (B, x, z, y0, y1, w = .24) => { const a = ATL.tyre, g = at(rbox(w, y1 - y0, .008, .003), x, (y0 + y1) / 2, z, .06); B.add('misc', g, [.03, .03, .032], [.8], true); };
function hook(B, x, y, z, dir = 1) { B.add('misc', at(G.fromGeo(new THREE.TorusGeometry(.028, .0085, 8, 20)), x, y, z + dir * .03, 0, PI / 2), [.8, .04, .02], [.4, .1]); B.add('misc', rod([x, y, z - dir * .05], [x, y, z + dir * .01], .009), STEEL, [.4, .8]); }
function cage(B, c, r = .019, col = [.75, .76, .78]) { for (const p of c) B.add('misc', pipe(p, r, 8), col, [.35, .1]); }
const handle = (B, F, y, z, len = .16, mat = 'misc', col = BLK) => { const a = march(F, [1.4, y, z], [-1, 0, 0]), b = march(F, [1.4, y, z - len], [-1, 0, 0]); B.add('misc', G.sweep([V(a[0] - .004, y, z), V(a[0] + .018, y, z - .02), V((a[0] + b[0]) / 2 + .022, y + .002, z - len / 2), V(b[0] + .018, y, z - len + .02), V(b[0] - .004, y, z - len)], .010, 8), col, [.35, col === CHR ? 1 : 0], true); };
const wiper = (B, F, x0, x1, y0, y1) => { const p = []; for (let i = 0; i <= 6; i++) { const t = i / 6, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, q = march(F, [x, y, 3], [0, 0, -1]); p.push(V(x, y + .010, q[2] + .012)); } B.add('misc', G.sweep(p, .006, 6), BLK, [.6]); };
const antenna = (B, x, y, z, l = .35) => B.add('misc', rod([x, y, z], [x, y + l, z - l * .5], .0035, 6, .0015), BLK, [.5]);

// ------------------------------------------------------------------ RALLY
function rally(B, lod) {
  const D = {len: 4.16, wid: 1.86, hgt: 1.60, wheelBase: 2.58, track: 1.59, wheelR: .328, mass: 1300}, zA = 1.28, zB = -1.30, R = D.wheelR, Ra = .382;
  const F = carF({W: spl([[-2.1, .82], [-1.3, .862], [-.4, .850], [.4, .850], [1.28, .860], [2.1, .81]]), wr: .9, yc: spl([[-2.1, .80], [0, .735], [2.1, .67]]), lo: .10, hi: .26, ck: .022, scoop: .030, scy: .46, scz: [.75, -.75],
    flares: [{z: zA, y: R, a: .068, r0: .47, r1: .60, top: .86}, {z: zB, y: R, a: .075, r0: .47, r1: .62, top: .88}],
    T: spl([[2.1, .70], [1.9, .765], [1.5, .845], [.95, .935], [.3, .955], [-1, .965], [-2.1, .955]]), crown: .045, hood: (x, z) => .020 * ss(.40, .30, x) * ss(2.0, 1.6, z) * ss(.7, 1.0, z),
    front: {z: spl([[.1, 1.98], [.22, 2.05], [.5, 2.075], [.62, 2.035], [.78, 1.92]]), k: .36, n: 3.2}, rear: {z: spl([[.1, -1.93], [.3, -2.03], [.55, -2.055], [.72, -2.005], [.95, -1.975]]), k: .22, n: 3.6}, bot: spl([[-2.1, .27], [-1.4, .18], [1.4, .17], [2.1, .19]]), rs: .085, rf: .10,
    green: {y: .93, w: spl([[-2, .70], [-1, .765], [.2, .775], [1, .74]]), slope: .30, roof: spl([[.4, 1.375], [0, 1.425], [-.9, 1.425], [-1.75, 1.365]]), crown: .06, ws: [.99, .93, .20, 1.385, .13], rs: [-1.945, .93, -1.65, 1.36, .12], b: .03, k: .05}});
  const b = new Body(B, F, [0, .08, -2.2], [1.02, 1.5, 2.2], lod); b.arch(zA, R, Ra, {ring: .042}); b.arch(zB, R, Ra, {ring: .042});
  b.solid(b.take((x, y, z) => y - .235 - .02 * ss(1.4, 2, Math.abs(z))), CARB, [.45], null);
  b.under();
  // panels
  const door = poly([[.63, .29], [.65, .80], [.745, .975], [.10, 1.368], [-.47, 1.375], [-.47, .60], [-.53, .29]], .035), hood = poly([[-1, .985], [.655, .985], [.735, 1.25], [.655, 1.80], [.56, 1.915], [-1, 1.985]], .03), hatch = poly([[-1, .5], [.655, .5], [.715, .95], [.575, 1.335], [-1, 1.355]], .04);
  b.panel(sideD(door)); b.panel((x, y, z) => Math.max(y - .605, 1.3 - z)); b.panel((x, y, z) => Math.max(y - .65, z + 1.5)); b.panel(topD(hood, .60)); b.panel(rearD(hatch, -1.5)); b.panel(sideD((z, y) => Math.hypot(z + 1.20, y - .862) - .055));
  // glass
  b.glass(frontD(poly([[-1, .972], [.675, .985], [.560, 1.350], [-1, 1.362]], .05), .1), {trim: .022});
  b.glass(sideD(poly([[.655, .995], [.13, 1.322], [-.405, 1.330], [-.415, .995]], .035))); b.glass(sideD(poly([[-.50, .995], [-.49, 1.330], [-1.12, 1.318], [-1.47, 1.17], [-1.36, 1.01]], .04))); b.glass(rearD(poly([[-1, 1.03], [.60, 1.03], [.525, 1.295], [-1, 1.305]], .05), -1.5), {trim: .02});
  // face
  const hl = poly([[.475, .630], [.80, .640], [.905, .775], [.53, .725]], .018); headlamp(b, frontD(hl, 1.3), {y0: x => .668 + (x - .5) * .12, proj: [[.585, .683, .024], [.690, .700, .024]]});
  const low = poly([[-1, .265], [.50, .265], [.575, .505], [-1, .505]], .025), up = poly([[-1, .632], [.42, .632], [.465, .705], [-1, .712]], .012), duct = poly([[.655, .285], [.79, .30], [.80, .47], [.70, .51]], .02), lf = frontD(low, 1.5), uf = frontD(up, 1.5);
  recess(b, lf, .05, {x0: -.6, x1: .6, y0: .25, y1: .53, c: .030, back: .035}); recess(b, uf, .03, {x0: -.5, x1: .5, y0: .62, y1: .73, c: .015, back: .018}); recess(b, frontD(duct, 1.4), .07);
  recess(b, topD(poly([[.18, 1.29], [.47, 1.36], [.46, 1.54], [.19, 1.49]], .02), .7), .03); recess(b, sideD(poly([[.79, .44], [.765, .72], [.70, .72], [.715, .44]], .015)), .02);
  taillamp(b, rearD(poly([[.50, .755], [.92, .765], [.93, .895], [.56, .885]], .02), -1.4), {band: .016}); recess(b, rearD(poly([[-1, .20], [.56, .20], [.62, .40], [-1, .41]], .02), -1.6), .05); recess(b, rearD(poly([[.70, .30], [.77, .30], [.77, .56], [.70, .56]], .02), -1.4), .03);
  b.finish(); if (lod) { P.wing(B, {span: 1.42, chord: .26, y: 1.52, z: -1.86, h: .18, x: .42}); splitter(B, F, .165, 1.5, .06, 1.3, .84); return D; }
  // bolt-ons
  for (let i = 0; i < 5; i++) { const z = 1.318 + i * .038, a = march(F, [.175, 1.4, z], [0, -1, 0]), c = march(F, [.475, 1.4, z + .062], [0, -1, 0]); B.add('misc', G.sweep([V(a[0], a[1] - .007, a[2]), V((a[0] + c[0]) / 2, (a[1] + c[1]) / 2 - .004, (a[2] + c[2]) / 2), V(c[0], c[1] - .007, c[2])], .010, 6, .5), BLK, [.35, .2], true); }
  splitter(B, F, .165, 1.5, .075, 1.3, .86); skirt(B, -.88, .86, .865, .155, .10, .055); for (const x of [-.30, .30]) B.add('misc', rod([x, .17, 2.13], [x, .30, 2.03], .006, 8), ALU, [.3, .9]);
  for (const k of [-.42, -.21, 0, .21, .42]) B.add('misc', at(plate([[-2.02, .19], [-2.03, .33], [-1.75, .36], [-1.55, .20]], .010, 'zy', .003), k, 0, 0), CARB, [.4]);
  P.wing(B, {span: 1.50, chord: .29, y: 1.545, z: -1.86, h: .215, x: .40, foils: 2}); mirror(B, .80, .965, .56);
  const sc = skin((x, y, z) => smax(smax(Math.abs(x) - .17 + .25 * ss(.1, -.5, z) * .4, y - .10 * ss(-.42, .02, z) - .012, .035), smax(z - .10 + y * .2, -.02 - y, .01), .03), [0, -.03, -.45], [.22, .15, .16], .016), scm = cut(sc, (x, y, z) => Math.max(poly([[-1, .028], [.13, .028], [.12, .092], [-1, .092]], .012)(x, y), .05 - z)); const sy = 1.412; B.add('paint', at(scm[0], 0, sy, -.12), [1, 1, 1, 1], [], true); B.add('misc', at(offset(scm[1], -.03), 0, sy, -.12), DARK, [.9], true); const se = edge(scm[0], {gap: 0, bevel: .002, depth: .03}); B.add('misc', at(se.rim, 0, sy, -.12), BLK, [.4], true);
  P.exhaust(B, [.34, .315, -2.035], .046); hook(B, .60, .33, 2.02); hook(B, .60, .33, -2.0, -1); flap(B, .80, zB - .47, .06, .36); flap(B, .79, zA - .46, .10, .30, .2); antenna(B, -.25, 1.43, -1.25, .30); wiper(B, F, -.05, -.60, .985, 1.02); wiper(B, F, .52, -.02, .985, 1.01); handle(B, F, .80, -.27);
  for (const k of [-1, 1]) { const q = march(F, [.50 * k, 2, 1.70], [0, -1, 0]); B.add('misc', at(cyl(.016, .006, 16), q[0], q[1] + .002, q[2], 0, 0, PI / 2), ALU, [.25, .9]); B.add('misc', at(cyl(.005, .022, 8), q[0], q[1] + .008, q[2], 0, 0, PI / 2), CHR, [.2, 1]); }
  // cabin
  B.TG = THREE.TorusGeometry; P.cockpit(B, {dy: .86, dz: .68, hw: .66}); P.racingSeat(B, .36, .28, -.18); P.racingSeat(B, -.36, .28, -.18);
  cage(B, [[[.66, .25, .55], [.655, .90, .52], [.55, 1.33, .12], [.54, 1.345, -.45], [.62, .9, -.48], [.66, .25, -.48]], [[-.66, .25, .55], [-.655, .90, .52], [-.55, 1.33, .12], [-.54, 1.345, -.45], [-.62, .9, -.48], [-.66, .25, -.48]], [[.55, 1.335, .1], [-.55, 1.335, .1]], [[.54, 1.345, -.45], [-.54, 1.345, -.45]], [[.54, 1.33, -.46], [.55, .75, -1.4]], [[-.54, 1.33, -.46], [-.55, .75, -1.4]], [[.52, 1.32, -.5], [-.52, .75, -1.38]], [[-.52, 1.32, -.5], [.52, .75, -1.38]], [[.66, .45, .5], [.65, .72, -.47]], [[-.66, .45, .5], [-.65, .72, -.47]]]);
  return D;
}
export {Body, sideD, topD, frontD, rearD, headlamp, taillamp, recess, mirror, splitter, skirt, flap, hook, cage, handle, wiper, antenna, join, splitIn};
export {rally};
