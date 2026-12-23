// Wheels, seats, cages, lights, wings: shared bolt-on parts.
import * as G from './vehicles-geo.js';
import {ATL} from './vehicles-mat.js';
const {V, at, mir, rbox, cyl, rod, pipe, plate, lathe, loft, ball, clamp, ss} = G;
export const RUB = [.022, .022, .023], BLK = [.018, .018, .02], GLOSS = [.01, .01, .012], ALU = [.62, .63, .65], CHR = [.86, .87, .88], STEEL = [.34, .34, .35], DARK = [.012, .012, .013], CARB = [.022, .023, .026, .75];
const PI = Math.PI;

export function wheel({R = .325, w = .225, rim = .222, style = 'rally', tread = 'gravel', col = [.8, .8, .8], rcol = null, lod = 0, face = .0, lip = [.75, .76, .78]}) {
  col = [...col.slice(0, 3), .22]; lip = [...lip.slice(0, 3), .22]; if (rcol) rcol = [...rcol.slice(0, 3), .22];
  const S = new G.Bin(), H = new G.Bin(), hw = w / 2, seg = lod ? 20 : 48, tb = tread === 'road' ? .005 : tread === 'mud' ? .016 : .010, Rc = R - tb;
  // carcass
  const sh = tread === 'road' ? .018 : .026, prof = [[rim - .008, -hw * .80], [rim + .010, -hw * .92], [rim + (R - rim) * .32, -hw * 1.035], [rim + (R - rim) * .62, -hw * 1.03], [R - sh, -hw * .975], [Rc - .004, -hw * .86], [Rc, -hw * .7], [Rc + .001, 0]];
  const full = [...prof, ...prof.slice(0, -1).reverse().map(p => [p[0], -p[1]])]; S.add('misc', lathe(full, seg), [...RUB, .5], [.88]);
  if (!lod) for (const r of [rim + .016, R - sh - .006]) for (const s of [-1, 1]) S.add('misc', lathe([[r - .003, s * hw * 1.0], [r, s * (hw * 1.0 + .0055)], [r + .003, s * hw * 1.0]].sort((a, b) => 0), 56), [...RUB, .5], [.8]);
  // tread blocks
  if (!lod) {
    const rows = tread === 'road' ? [[-.72, .22, 56, 0], [-.25, .20, 60, .5], [.25, .20, 60, 0], [.72, .22, 56, .5]] : tread === 'mud' ? [[-.80, .30, 26, 0], [-.30, .30, 26, .5], [.30, .30, 26, 0], [.80, .30, 26, .5]] : [[-.80, .24, 40, 0], [-.42, .22, 40, .5], [0, .24, 40, .15], [.42, .22, 40, .65], [.80, .24, 40, .3]];
    for (const [cx, bw, n, ph] of rows) { const len = 2 * PI * R / n * (tread === 'road' ? .84 : .66), bx = bw * hw * (tread === 'road' ? 1.05 : .92), sk = tread === 'road' ? .1 : .28;
      const h = tb + .004, b = {P: [], N: [], I: []}, A = [[-bx, -len / 2 - sk * len * .5], [bx, -len / 2 + sk * len * .5], [bx, len / 2 + sk * len * .5], [-bx, len / 2 - sk * len * .5]].map(p => [p[0] * .5 * 2 / 2, p[1]]), k = .86;
      for (let i = 0; i < n; i++) { const a = (i + ph) / n * PI * 2, c = Math.cos(a), s = Math.sin(a), slope = Math.abs(cx) > .7 ? Math.sign(cx) * .16 : 0; const pt = (x, t, r) => { const X = cx * hw + x, rr = r - Math.abs(x + bx * Math.sign(cx || 1) * .5) * Math.abs(slope); const aa = t / R; const c2 = Math.cos(a + aa), s2 = Math.sin(a + aa); return [X, rr * c2, rr * s2]; };
        const f = (q, n) => { const o = b.P.length / 3; q.forEach(p => { b.P.push(...p); b.N.push(...n); }); b.I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
        const tp = A.map(p => pt(p[0] * k, p[1] * k, R)), bt = A.map(p => pt(p[0], p[1], R - h)); f([tp[0], tp[3], tp[2], tp[1]], [slope, c, s]);
        f([bt[0], bt[3], tp[3], tp[0]], [-1, c * .3, s * .3]); f([bt[2], bt[1], tp[1], tp[2]], [1, c * .3, s * .3]); f([bt[1], bt[0], tp[0], tp[1]], [0, s, -c]); f([bt[3], bt[2], tp[2], tp[3]], [0, -s, c]); }
      S.add('misc', b, [.03, .03, .031, .62], [.92]); }
    // raised lettering on the outer sidewall
    const r0 = rim + (R - rim) * .30, r1 = rim + (R - rim) * .66, u = ATL.tyre, arc = 1.75; for (let q = 0; q < 2; q++) { const t = {P: [], N: [], I: [], U: []}, n = 16; for (let i = 0; i <= n; i++) { const a = q * PI + i / n * arc, c = Math.cos(a), s = -Math.sin(a); for (const [r, v] of [[r1, u[1]], [r0, u[3]]]) { t.P.push(hw * 1.035 + .0025, r * c, r * s); t.N.push(1, 0, 0); t.U.push(u[0] + (u[2] - u[0]) * i / n, v); } if (i < n) { const k = i * 2; t.I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } S.add('misc', t, [1, 1, 1, .4], [.8]); }
  }
  // rim barrel + lip
  const fx = hw * .80, c2 = rcol || col;
  S.add('misc', lathe([[rim - .012, fx * .55], [rim - .020, fx * .85], [rim - .010, fx * .98], [rim + .004, fx + .004], [rim + .008, fx - .004], [rim - .002, fx - .014]].reverse(), seg), lip, [.22, .9]);
  S.add('misc', lathe([[rim - .002, -fx], [rim - .024, -fx * .6], [rim - .03, fx * .3], [rim - .012, fx * .9]].reverse(), seg), c2, [.35, .8]); // inside barrel
  S.add('misc', at(lathe([[rim - .026, 0], [.03, 0]], seg), -hw * .30), DARK, [.95]);
  const spoke = (a, r0, r1, w0, w1, x0, x1, d, lean = 0, dish = 0) => { const rings = [], n = lod ? 2 : 6; for (let i = 0; i <= n; i++) { const t = i / n, r = r0 + (r1 - r0) * t, ww = (w0 + (w1 - w0) * t) / 2, x = x0 + (x1 - x0) * t - Math.sin(t * PI) * dish, dd = d * (1 - .35 * t), a2 = a + lean * t, ca = Math.cos(a2), sa = Math.sin(a2), p = (X, T) => [X, r * ca - T * sa, r * sa + T * ca]; rings.push(lod ? [p(x, -ww), p(x, ww), p(x - dd, ww), p(x - dd, -ww)] : [p(x, -ww * .55), p(x, ww * .55), p(x - .005, ww * .88), p(x - .012, ww), p(x - dd, ww * .8), p(x - dd, -ww * .8), p(x - .012, -ww), p(x - .005, -ww * .88)]); } S.add('misc', loft(rings, {ang: 40}), col, [.28, .85]); };
  const F0 = fx - .012 + face, Rr = rim - .012;
  if (style === 'rally') { for (let i = 0; i < 5; i++) for (const k of [-1, 1]) spoke(i / 5 * 2 * PI + k * .13, .045, Rr, .030, .026, F0 - .022, F0, .035, k * .13, .006); }
  if (style === 'muscle') { for (let i = 0; i < 5; i++) spoke(i / 5 * 2 * PI, .04, Rr - .004, .075, .060, F0 - .02, F0 - .012, .04, 0, .008); S.add('misc', lathe([[Rr - .035, F0 - .035], [Rr - .012, F0 - .012], [Rr + .004, F0 - .006]].reverse(), seg), CHR, [.12, 1]); }
  if (style === 'truck') { for (let i = 0; i < 8; i++) spoke(i / 8 * 2 * PI, .05, Rr, .052, .066, F0 - .03, F0 - .012, .03, 0, -.004); S.add('misc', lathe([[Rr - .026, F0], [Rr - .024, F0 + .012], [Rr + .012, F0 + .014], [Rr + .016, F0]].reverse(), seg), rcol || [.7, .05, .02, .22], [.3, .6]); if (!lod) for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * PI; S.add('misc', at(cyl(.0065, .008, 6), F0 + .017, Math.cos(a) * (Rr - .006), Math.sin(a) * (Rr - .006)), CHR, [.2, 1]); } }
  if (style === 'super') { for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * PI; for (const k of [-1, 1]) spoke(a, .04, Rr, .020, .013, F0 - .03, F0 + .002, .03, k * .2, .010); } }
  if (style === 'steel') { S.add('misc', lathe([[.03, F0 - .005], [.075, F0 - .004], [.10, F0 - .035], [Rr - .03, F0 - .03], [Rr, F0 - .02]].reverse(), seg), col, [.5, .5]); if (!lod) for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI; S.add('misc', at(cyl(.017, .004, 14), F0 - .029, Math.cos(a) * (Rr - .032), Math.sin(a) * (Rr - .032)), DARK, [.95]); } }
  // hub, nuts, cap
  const hr = style === 'steel' ? .035 : .058; S.add('misc', lathe([[0, F0 - .004], [hr * .42, F0 - .005], [hr * .5, F0 - .012], [hr, F0 - .017], [hr + .006, F0 - .028], [hr + .006, F0 - .06]].reverse(), lod ? 10 : 28), col, [.3, .8]);
  if (!lod) for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * PI + .6; S.add('misc', at(cyl(.0075, .018, 6), F0 - .008, Math.cos(a) * .042, Math.sin(a) * .042), [.75, .35, .05], [.3, .9]); }
  // brakes: disc spins, caliper static
  if (!lod) { const dr = rim * .80; S.add('misc', at(lathe([[dr * .55, -.013], [dr, -.013], [dr, -.004], [dr, .004], [dr, .013], [dr * .55, .013]], 40), F0 - .085), [.42, .42, .43, .15], [.32, 1]); S.add('misc', at(cyl(dr * .56, .035, 24), F0 - .078), STEEL, [.5, .8]);
    for (let i = 0; i < 15; i++) { const a = i / 15 * 2 * PI, r = dr * (.66 + (i % 3) * .11); S.add('misc', at(cyl(.0042, .002, 6), F0 - .071, Math.cos(a) * r, Math.sin(a) * r), DARK, [.9]); }
    const cal = [[0, .055], [.02, .062], [.03, .05], [.03, -.05], [.02, -.062], [0, -.055], [-.045, -.05], [-.045, .05]], cr = dr * .86, rr = [-.075, -.06, 0, .06, .075].map((t, i) => cal.map(([r, x]) => { const s = i % 4 ? 1 : .8, q = cr + r * s, a = t / cr * 1.4; return [F0 - .085 + x * s * .8, Math.sin(a) * q, -Math.cos(a) * q]; })); H.add('misc', loft(rr, {ang: 35}), [.72, .03, .02, .2], [.3, .2]); }
  return {spin: S.geo('misc'), hub: H.geo('misc')};
}

export function racingSeat(B, x, y, z, col = [.03, .03, .035], acc = [.55, .02, .02]) {
  const sec = (yy, zz, hw, d, wing) => [[-hw - .02, wing], [-hw, wing + .03], [-hw * .7, .02], [0, 0], [hw * .7, .02], [hw, wing + .03], [hw + .02, wing], [hw, -.05], [0, -.07], [-hw, -.05]].map(([a, b]) => [x + a, y + yy, z + zz + b]);
  B.add('misc', loft([sec(.16, -.20, .22, 0, .14), sec(.30, -.235, .22, 0, .11), sec(.48, -.28, .24, 0, .12), sec(.62, -.315, .23, 0, .06), sec(.70, -.335, .15, 0, .05), sec(.86, -.37, .15, 0, .12), sec(.92, -.385, .11, 0, .05)], {ang: 75}), col, [.8]);
  B.add('misc', at(rbox(.44, .13, .50, .05), x, y + .10, z), col, [.85]); for (const k of [-1, 1]) { B.add('misc', at(rbox(.06, .13, .46, .028), x + k * .215, y + .17, z), col, [.8]); B.add('misc', G.sweep([V(x + k * .07, y + .70, z - .28), V(x + k * .075, y + .5, z - .24), V(x + k * .05, y + .28, z - .16), V(x, y + .19, z + .02)], .02, 6, .25), acc, [.7]); }
  B.add('misc', at(rbox(.05, .05, .02, .008), x, y + .24, z - .10), ALU, [.3, .9]);
}
export function cockpit(B, S) { // dash, wheel, levers
  const {dx, dy, dz, hw, side = .36} = S; B.add('misc', at(rbox(hw * 2, .16, .34, .06, 3), 0, dy, dz), [.02, .02, .022], [.85]); B.add('misc', at(rbox(.30, .10, .10, .03), side, dy + .09, dz - .10), BLK, [.7]);
  const wy = dy + .0, wz = dz - .34, tl = -.35, ring = at(G.fromGeo(new (B.TG)(.165, .016, 10, 30)), side, wy, wz, tl); B.add('misc', ring, [.03, .03, .032], [.75]); B.add('misc', rod([side, wy, wz], [side, wy + .08, wz + .24], .02), BLK, [.5]); for (const a of [0, 2.2, 4.1]) B.add('misc', rod([side, wy, wz], [side + Math.cos(a) * .16, wy + Math.sin(a) * .15, wz - Math.sin(a) * .055], .011, 6), ALU, [.35, .8]);
  B.add('misc', at({...G.patch([-.11, .055, 0], [.11, .055, 0], [.11, -.055, 0], [-.11, -.055, 0], ATL.dash)}, side, dy + .10, dz - .155, 0, PI), [1, 1, 1], [.3, 0, 2.2]);
}
export function wing(B, {span, chord, y, z, h, x = .5, mat = 'paint', col = [1, 1, 1, 1], ang = .16, ends = true, foils = 1}) {
  const af = c => [[.5, 0], [.46, .035], [.3, .085], [.05, .11], [-.2, .09], [-.42, .035], [-.5, .008], [-.5, 0], [-.3, .02], [0, .03], [.3, .0], [.44, -.018]].map(([a, b]) => [a * c, b * c]);
  for (let f = 0; f < foils; f++) { const c = f ? chord * .4 : chord, zz = z - (f ? chord * .56 : 0), yy = y + (f ? chord * .20 : 0), an = ang + f * .3, n = 8, rings = []; for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, X = u * span / 2, dip = -.02 * (1 - u * u); rings.push(af(c).map(([a, b]) => [X, yy + dip + b * Math.cos(an) - a * Math.sin(an), zz + a * Math.cos(an) + b * Math.sin(an)])); } B.add(mat, loft(rings, {ang: 40}), col, [.3]); }
  if (ends) { const e = plate([[.62, -.45], [.55, .32], [.2, .55], [-.75, .62], [-.80, -.35], [-.3, -.55]].map(([a, b]) => [z + a * chord, y + b * chord * .72]), .012, 'zy', .003); B.add(mat, at(e, span / 2, 0, 0), col, [.3], false); B.add(mat, at(e, -span / 2, 0, 0), col, [.3]); }
  for (const k of [-1, 1]) B.add('misc', at(plate([[z + chord * .28, y + .01], [z - chord * .18, y + .03], [z - chord * .1 + .02, y - h], [z + chord * .42 + .02, y - h]], .012, 'zy', .003), k * x, 0, 0), BLK, [.35]);
}
export function lamp(B, p, r, {glow = 8, col = [1, .95, .85], body = BLK, both = true, d = .07} = {}) { // round spot lamp facing +Z
  const L = m => at(m, p[0], p[1], p[2], 0, -PI / 2); B.add('misc', L(lathe([[r * .35, -d], [r * .8, -d * .7], [r, -d * .1], [r * 1.04, .006], [r * .98, .012], [r * .94, .004]], 28)), body, [.35, .3], both);
  B.add('misc', L(lathe([[r * .94, .004], [r * .5, -d * .45], [r * .2, -d * .6], [0, -d * .6]], 28)), CHR, [.12, 1, glow * .10], both); B.add('misc', at(ball(r * .30, 12), p[0], p[1], p[2] - d * .4), col, [.2, 0, glow], both); B.add('glass', at(lathe([[r * .95, .002], [r * .6, .012], [0, .017]], 24), p[0], p[1], p[2], 0, -PI / 2), [.9, .95, 1, .10], [], both);
}
export function exhaust(B, p, r = .035, both = false, dir = -1) { const m = at(lathe([[r, -.10], [r * 1.02, .02], [r * 1.12, .034], [r * 1.04, .036], [r * .92, .02], [r * .88, -.09], [0, -.09]], 24), p[0], p[1], p[2], 0, dir < 0 ? PI / 2 : -PI / 2); m.U = []; const u = ATL.hot; for (let i = 0; i < m.P.length; i += 3) m.U.push(u[0] + (u[2] - u[0]) * clamp((p[2] + .03 - m.P[i + 2]) * -8 + .9), (u[1] + u[3]) / 2); B.add('misc', m, [1, 1, 1], [.22, .95], both); }
// hexagon mesh / bars filling a front-view region, following the skin
export function hexGrille(B, F, d, {x0 = -.7, x1 = .7, y0, y1, c = .036, back = .045, dir = 1, col = [.02, .02, .022, .35], z = 2.6}) {
  const R = {P: [], N: [], I: []}, dx = c * Math.sqrt(3), dy = c * 1.5; let row = 0; for (let y = y0; y < y1; y += dy, row++) for (let i = Math.floor(x0 / dx); i * dx <= x1; i++) { const x = i * dx + (row & 1 ? dx / 2 : 0); if (d(Math.abs(x), y, dir * 9, 0, 0, dir) > c * .55) continue; const zz = G.march(F, [x, y, dir * z], [0, 0, -dir])[2] - dir * back, o = R.P.length / 3;
    for (let k = 0; k < 6; k++) { const a = k / 6 * 2 * PI + PI / 6, ca = Math.cos(a), sa = Math.sin(a); for (const [r, q, nr, nz] of [[c * 1.02, 0, 0, 1], [c * .80, 0, -.3, .95], [c * .74, -.018, -1, 0]]) { R.P.push(x + ca * r, y + sa * r, zz + q * dir); R.N.push(ca * nr, sa * nr, nz * dir); } } for (let k = 0; k < 6; k++) for (let e = 0; e < 2; e++) { const a = o + k * 3 + e, b = o + (k + 1) % 6 * 3 + e; dir > 0 ? R.I.push(a, b, a + 1, b, b + 1, a + 1) : R.I.push(a, a + 1, b, b, a + 1, b + 1); } }
  B.add('misc', R, col, [.32, .2]);
}
