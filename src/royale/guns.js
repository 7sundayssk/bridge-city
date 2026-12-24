// Bridge City Royale: firearms, the hockey stick and food as chunky cartoon props, and the first-person view of them.
// Everything is drawn from little pieces (bevelled boxes, lofts, turned profiles) into at most two meshes a prop: matte (wood, tape, food) and steel.
// Props face -Z, up +Y, the right hand closes round the origin. Colours sit in the vertices, so all props share two materials.
import * as THREE from 'three'
import { WEAPONS, ITEMS } from '../../shared/royale.js'
const PI = Math.PI, V = THREE.Vector3, ONE = new V(1, 1, 1), clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t)
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s) }
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v) }

// ---- paints: two colours and how they mix over the shape (p in the piece's own space)
const paint = (metal, a, b, fn, hard) => ({ metal, a: new THREE.Color(a), b: new THREE.Color(b || a), fn, hard })
const grain = (x, y, z, i) => i >= 0 ? clamp(vn(i * 5.31 + 2, z * 8) * 1.7 - .5 + (i % 3 ? 0 : .45), 0, 1) : clamp(.46 + .36 * Math.sin(y * 170 + x * 70 + vn(z * 6, y * 13) * 7) + .7 * (vn(z * 15, (x + y) * 70) - .5), 0, 1)
const wood = (a, b) => paint(0, a, b, grain), flat = (a, b, fn, hard) => paint(0, a, b, fn, hard), steel = (a, b, fn) => paint(1, a, b, fn)
const WALNUT = wood('#a8622f', '#532813'), DARKNUT = wood('#874322', '#3f1b0c'), BIRCH = wood('#efc887', '#b87f3e'), HONEY = wood('#dc9343', '#8f4a18')
const BLUED = steel('#46525f'), BLACK = steel('#2b3036'), CHROME = steel('#e9f0f4', '#b9c6cf', (x, y) => vn(y * 40, x * 40)), SILVER = steel('#a9b4ba', '#7f8b92', (x, y, z) => vn(z * 70, y * 70)), BRASS = steel('#efb545', '#c98a2a', (x, y, z) => vn(z * 30, y * 40)), GOLD = steel('#ffcf5a')
const RUBBER = flat('#33302f'), POLY = flat('#3a4048'), COAL = flat('#2c3035'), BORE = flat('#060607'), ORANGE = flat('#ff6a10', '#ff8a2a', (x, y, z) => Math.abs(z * 34 % 1) < .5 ? 0 : 1, true), RED = flat('#d8342a'), WHITE = flat('#f4f1e8'), YELLOW = flat('#ffc91f'), SAND = flat('#c9ab78', '#b69560', (x, y, z) => vn(z * 9, y * 9)), GREEN = flat('#2f8a35'), DEEPGREEN = flat('#1f5f28'), OLIVE = flat('#74803f', '#5d6832', (x, y, z) => vn(z * 11, (x + y) * 12)), LEATHER = flat('#a56a38', '#8a5228', (x, y, z) => vn(z * 30, (x + y) * 40))
const CAMO = flat('#8a7a4c', '#4a4227', (x, y, z) => { const n = vn(z * 16 + 3, (x * .7 + y) * 26); return n > .6 ? 1 : n > .43 ? .45 : 0 }, true)
const LENS = flat('#7fc4ff'), DOT = { ...flat('#ff2010'), a: new THREE.Color(5, .25, .12), b: new THREE.Color(5, .25, .12) }

// ---- the bench: pieces in, triangles out. view: made for first person, where a wooden stock ends neatly at CUT, before the lens would slice it open
const CUT = .1
const A = new V(), B = new V(), C = new V(), NA = new V(), NB = new V(), NC = new V(), E1 = new V(), E2 = new V(), T = new THREE.Color()
const cross = (a, b, c) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l] }
export class Kit {
  constructor(view = false) { this.view = view; this.parts = new Map(); this.base = null; this.on('body').at() }
  on(name, x = 0, y = 0, z = 0) { let q = this.parts.get(name); if (!q) this.parts.set(name, q = { name, at: [x, y, z], m: { p: [], n: [], c: [] }, s: { p: [], n: [], c: [] } }); this.q = q; return this } // what follows belongs to this moving part, turning about that point
  at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { this.M = new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), ONE); if (this.base) this.M.premultiply(this.base); return this }
  under(m) { this.base = m; return this.at() }
  tri(a, b, c, na, nb, nc, pt, edge = 0, mid = null, ia = -1, ib = -1, ic = -1) {
    const M = this.M, o = this.q[pt.metal ? 's' : 'm']; A.fromArray(a).applyMatrix4(M); B.fromArray(b).applyMatrix4(M); C.fromArray(c).applyMatrix4(M)
    E1.subVectors(B, A); E2.subVectors(C, A); E1.cross(E2); if (E1.lengthSq() < 1e-16) return
    NA.fromArray(na).transformDirection(M); NB.fromArray(nb).transformDirection(M); NC.fromArray(nc).transformDirection(M)
    if (this.view && this.q.name === 'body' && A.z > CUT + .004 && B.z > CUT + .004 && C.z > CUT + .004) return
    const flip = E1.dot(E2.copy(NA).add(NB).add(NC)) < 0, hard = pt.hard && pt.fn ? mid ? pt.fn(...mid) : pt.fn((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3) : -1
    for (const [p, n, l, i] of flip ? [[A, NA, a, ia], [C, NC, c, ic], [B, NB, b, ib]] : [[A, NA, a, ia], [B, NB, b, ib], [C, NC, c, ic]]) {
      T.copy(pt.a); if (pt.fn) T.lerp(pt.b, hard >= 0 ? hard : pt.fn(l[0], l[1], l[2], i))
      const k = (.8 + .2 * (n.y * .5 + .5)) * (1 + .5 * edge), up = edge * .02 // worn, lighter edges and a little shade underneath: the painted-toy look
      o.p.push(p.x, p.y, p.z); o.n.push(n.x, n.y, n.z); o.c.push(T.r * k + up, T.g * k + up, T.b * k + up)
    }
  }
  quad(a, b, c, d, n, pt, edge) { this.tri(a, b, c, n, n, n, pt, edge); this.tri(a, c, d, n, n, n, pt, edge) }
  // bevelled box, centre x,y,z. tw,th: how much narrower the front end is, ty: how much higher, r: turn
  box(w, h, l, x, y, z, pt, o = {}) {
    const b = o.b ?? Math.min(w, h, l) * .2, S = [w / 2, h / 2, l / 2], { tw = 1, th = 1, ty = 0 } = o, R = o.r ? new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o.r)) : null, t = new V()
    const P = (s, a) => { const q = [0, 1, 2].map(i => s[i] * (i === a ? S[i] : S[i] - b)), f = .5 - q[2] / l; t.set(q[0] * (1 + (tw - 1) * f), q[1] * (1 + (th - 1) * f) + ty * f, q[2]); if (R) t.applyMatrix4(R); return [t.x + x, t.y + y, t.z + z] }
    const out = (pts, edge) => { const n = cross(pts[0], pts[1], pts[2]), m = [0, 1, 2].map(i => pts.reduce((s, p) => s + p[i], 0) / pts.length), d = n[0] * (m[0] - x) + n[1] * (m[1] - y) + n[2] * (m[2] - z), N = d < 0 ? n.map(v => -v) : n; pts.length > 3 ? this.quad(...pts, N, pt, edge) : this.tri(...pts, N, N, N, pt, edge) }
    for (let a = 0; a < 3; a++) { const u = (a + 1) % 3, v = (a + 2) % 3, s = (i, j, k) => { const q = [0, 0, 0]; q[a] = i; q[u] = j; q[v] = k; return q }
      for (const i of [-1, 1]) { out([P(s(i, -1, -1), a), P(s(i, 1, -1), a), P(s(i, 1, 1), a), P(s(i, -1, 1), a)], 0); for (const j of [-1, 1]) out([P(s(i, j, -1), a), P(s(i, j, -1), u), P(s(i, j, 1), u), P(s(i, j, 1), a)], 1) } }
    for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) out([P([i, j, k], 0), P([i, j, k], 1), P([i, j, k], 2)], 1)
    return this
  }
  // a skin over sections [z, y, half width, half height, x] from back to front. pow 2 round, 4 nearly square
  loft(secs, pt, { seg = 12, pow = 2.5, sub = 3, r = .005 } = {}) {
    if (this.view && this.q.name === 'body' && secs[0][0] > CUT) { if (secs.at(-1)[0] >= CUT) return this; secs = [section(secs, CUT), ...secs.filter(q => q[0] < CUT)] }
    const L = []; for (let i = 0; i < secs.length - 1; i++) for (let j = 0; j < sub; j++) L.push(section(secs, lerp(secs[i][0], secs[i + 1][0], j / sub))); L.push(section(secs, secs.at(-1)[0]))
    if (r) { const d = Math.sign(L.at(-1)[0] - L[0][0]), f = L[0], e = L.at(-1), inset = q => [q[0], q[1], Math.max(q[2] - r, q[2] * .5), Math.max(q[3] - r, q[3] * .5), q[4]]; L.unshift(inset(f)); L.push(inset(e)); L[1] = [...f]; L[1][0] += d * r * .8; const k = L.length - 2; L[k] = [...e]; L[k][0] -= d * r * .8 }
    const e = 2 / pow, G = L.map(q => Array.from({ length: seg }, (_, i) => { const a = (i + .5) / seg * 2 * PI, c = Math.cos(a), s = Math.sin(a); return [q[4] + Math.sign(c) * Math.abs(c) ** e * q[2], q[1] + Math.sign(s) * Math.abs(s) ** e * q[3], q[0]] }))
    const N = G.map((g, j) => g.map((p, i) => { const a = g[(i + 1) % seg], b = g[(i + seg - 1) % seg], c = G[Math.min(G.length - 1, j + 1)][i], d = G[Math.max(0, j - 1)][i], n = cross([0, 0, 0], [a[0] - b[0], a[1] - b[1], a[2] - b[2]], [c[0] - d[0], c[1] - d[1], c[2] - d[2]]), o = (p[0] - L[j][4]) * n[0] + (p[1] - L[j][1]) * n[1]; return o < 0 ? n.map(v => -v) : n }))
    for (let j = 0; j < G.length - 1; j++) for (let i = 0; i < seg; i++) { const k = (i + 1) % seg, a = G[j][i], b = G[j][k], c = G[j + 1][k], d = G[j + 1][i], m = pt.hard ? [0, 1, 2].map(e => (a[e] + b[e] + c[e] + d[e]) / 4) : null; this.tri(a, b, c, N[j][i], N[j][k], N[j + 1][k], pt, 0, m, i, k, k); this.tri(a, c, d, N[j][i], N[j + 1][k], N[j + 1][i], pt, 0, m, i, k, i) }
    for (const j of [0, G.length - 1]) { const g = G[j], n = [0, 0, Math.sign(g[0][2] - G[j ? j - 1 : 1][0][2])]; for (let i = 1; i < seg - 1; i++) this.tri(g[0], g[i], g[i + 1], n, n, n, pt) }
    return this
  }
  // turned on a lathe along z: profile [[z, r]..] from back to front, outside
  turn(prof, pt, { x = 0, y = 0, seg = 12, facet = false, s = 1 } = {}) {
    for (let j = 0; j < prof.length - 1; j++) { const [z0, r0] = prof[j], [z1, r1] = prof[j + 1], l = Math.hypot(z1 - z0, r1 - r0) || 1, nz = (r1 - r0) / l * s, nr = -(z1 - z0) / l * s, bev = l < .007 && Math.abs(nz) > .2 && Math.abs(nz) < .98 ? 1 : 0
      for (let i = 0; i < seg; i++) { const a = (i + .5) / seg * 2 * PI, b = (i + 1.5) / seg * 2 * PI, m = (a + b) / 2, P = (r, t, z) => [x + Math.cos(t) * r, y + Math.sin(t) * r, z], N = t => { t = facet ? m : t; return [Math.cos(t) * nr, Math.sin(t) * nr, nz] }, p = P(r0, a, z0), q = P(r0, b, z0), u = P(r1, b, z1), v = P(r1, a, z1), h = pt.hard ? P((r0 + r1) / 2, m, (z0 + z1) / 2) : null; this.tri(p, q, u, N(a), N(b), N(b), pt, bev, h, i, (i + 1) % seg, (i + 1) % seg); this.tri(p, u, v, N(a), N(b), N(a), pt, bev, h, i, (i + 1) % seg, i) } }
    return this
  }
  // rod or pipe from z0 to z1; bore: radius of the hole at the z1 end
  tube(r, z0, z1, pt, o = {}) { o = { seg: r < .012 ? 8 : 12, ...o }; const b = o.b ?? Math.min(r * .25, .005), d = Math.sign(z1 - z0), R = o.r1 ?? r, h = o.bore || 0, q = { ...o, s: -d }; this.turn([[z0, 0], [z0, r - b], [z0 + d * b, r], [z1 - d * b, R], [z1, R - b], [z1, h]], pt, q); if (h) this.turn([[z1, h], [z1 - d * .035, h], [z1 - d * .035, 0]], BORE, q); return this }
  // a side view [[z, y]..] cut out of a slab w thick, edges bevelled
  plate(pts, w, x, pt, b = .004) {
    b = Math.min(b, w * .4); const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(-p[0], p[1]))), { depth: w - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, curveSegments: 1 }), G = g.index ? g.toNonIndexed() : g, a = G.attributes.position
    const P = i => [a.getZ(i) - w / 2 + b + x, a.getY(i), -a.getX(i)]; for (let i = 0; i < a.count; i += 3) { const p = P(i), q = P(i + 1), r = P(i + 2), n = cross(p, q, r), k = Math.abs(n[0]); this.tri(p, q, r, n, n, n, pt, k > .1 && k < .95 ? 1 : 0) }
    return this
  }
  // a flat strap along points [x,y,z], hw half wide (across x), ht half thick
  strap(pts, hw, ht, pt) {
    const R = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dy, dz) || 1, ny = -dz / l * ht, nz = dy / l * ht; return [[p[0] - hw, p[1] + ny, p[2] + nz], [p[0] + hw, p[1] + ny, p[2] + nz], [p[0] + hw, p[1] - ny, p[2] - nz], [p[0] - hw, p[1] - ny, p[2] - nz]] })
    const mid = R.map(r => [0, 1, 2].map(i => (r[0][i] + r[2][i]) / 2)), face = (a, b, c, d, m) => { let n = cross(a, b, c); const e = [0, 1, 2].map(i => (a[i] + c[i]) / 2 - m[i]); if (n[0] * e[0] + n[1] * e[1] + n[2] * e[2] < 0) n = n.map(v => -v); this.quad(a, b, c, d, n, pt, 0) }
    for (let j = 0; j < R.length - 1; j++) { const m = [0, 1, 2].map(i => (mid[j][i] + mid[j + 1][i]) / 2); for (let i = 0; i < 4; i++) { const k = (i + 1) % 4; face(R[j][i], R[j][k], R[j + 1][k], R[j + 1][i], m) } }
    face(...R[0], mid[1]); face(...R.at(-1), mid.at(-2)); return this
  }
}
// a section between two given ones, smooth
function section(S, z) {
  let i = 0; const d = Math.sign(S.at(-1)[0] - S[0][0]); while (i < S.length - 2 && (S[i + 1][0] - z) * d < 0) i++
  const a = S[i], b = S[i + 1], h = b[0] - a[0], t = clamp((z - a[0]) / h, 0, 1), m = (j, k) => { const p = S[Math.max(0, j - 1)], n = S[Math.min(S.length - 1, j + 1)]; return ((n[k] || 0) - (p[k] || 0)) / (n[0] - p[0]) }, t2 = t * t, t3 = t2 * t
  return [z, ...[1, 2, 3, 4].map(k => (2 * t3 - 3 * t2 + 1) * (a[k] || 0) + (t3 - 2 * t2 + t) * h * m(i, k) + (3 * t2 - 2 * t3) * (b[k] || 0) + (t3 - t2) * h * m(i + 1, k))]
}
const slice = (S, z0, z1, grow = .003) => Array.from({ length: 4 }, (_, i) => { const q = section(S, lerp(z0, z1, i / 3)); q[2] += grow; q[3] += grow; return q }) // tape wound round a loft
function guard(k, z, y, pt = BLUED, l = .085, d = .042, trig = pt) { k.strap([[0, y, z + l * .48], [0, y - d * .75, z + l * .4], [0, y - d, z + l * .12], [0, y - d, z - l * .25], [0, y - d * .6, z - l * .48], [0, y + .004, z - l * .55]], .009, .003, pt); return k.strap([[0, y + .004, z + .004], [0, y - .014, z], [0, y - .031, z - .012]], .0045, .0035, trig) }
const bead = (k, y, z, pt = GOLD, r = .0055) => k.tube(r, z + .005, z - .005, pt, { y, seg: 8 })
const shell = (k, x, y, z, pt = RED) => k.at(x, y, z, PI / 2).tube(.0105, .03, -.028, pt, { seg: 8 }).tube(.0115, .036, .018, BRASS, { seg: 8 }).at()
const reflex = (k, y, z) => k.box(.034, .012, .05, 0, y, z, BLACK).box(.006, .036, .016, -.017, y + .022, z - .01, BLACK, { b: .002 }).box(.006, .036, .016, .017, y + .022, z - .01, BLACK, { b: .002 }).box(.04, .006, .016, 0, y + .042, z - .01, BLACK, { b: .002 }).box(.0042, .0042, .002, 0, y + .024, z - .01, DOT, { b: .0005 }) // -> dot at y + .024
export function gooseHead(k, open = .12) { // Canada goose, cross
  const K = flat('#1d1c1f'), W = flat('#fbf8ef'), BILL = flat('#3b3a3d')
  k.loft([[.09, -.02, .034, .034], [.01, .0, .029, .029], [-.045, .03, .027, .028]], K, { pow: 2, seg: 10, sub: 1 }).loft([[-.02, .045, .014, .014], [-.045, .05, .031, .031], [-.08, .053, .038, .037], [-.115, .049, .03, .029], [-.142, .044, .019, .018]], K, { pow: 2, seg: 10, sub: 2, r: .002 })
  for (const s of [-1, 1]) {
    k.loft([[-.036, .034, .006, .01, s * .024], [-.055, .036, .013, .024, s * .026], [-.08, .036, .013, .026, s * .028], [-.1, .037, .005, .012, s * .026]], W, { pow: 2, seg: 8, sub: 1, r: .001 })
    k.at(s * .031, .066, -.104, 0, -s * 1.25).tube(.0125, .0, -.006, W, { seg: 8 }).tube(.0065, 0, -.0085, BORE, { seg: 6 }).at().box(.007, .008, .032, s * .034, .081, -.104, K, { r: [.45, -s * .25, 0], b: .002 })
  }
  k.at(0, .046, -.136, .04).loft([[.006, 0, .02, .014], [-.03, -.002, .018, .009], [-.066, -.004, .013, .006]], BILL, { pow: 2.2, seg: 8, sub: 1, r: .002 }).at(0, .034, -.13, -open).loft([[.006, 0, .016, .007], [-.028, 0, .015, .005], [-.056, 0, .01, .004]], BILL, { pow: 2.2, seg: 8, sub: 1, r: .002 })
  return k.at(0, .039, -.135, -open * .5).box(.014, .005, .046, 0, 0, -.018, flat('#f0788a')).at()
}

// ---- the props. Each returns where the barrel ends, where the left hand goes, and the eye line for aiming
const SPORTER = [[.36, -.058, .026, .066], [.29, -.05, .031, .062], [.19, -.028, .029, .048], [.1, -.01, .026, .034], [.045, 0, .024, .029], [-.01, .012, .026, .031], [-.06, .026, .029, .034]]
const STRAIGHT = [[.36, -.05, .025, .062], [.28, -.038, .029, .056], [.18, -.018, .027, .044], [.08, 0, .024, .031], [.03, .008, .023, .028], [-.02, .02, .025, .03]]
const pad = (k, S, pt, l = .026) => { const [z, y, w, h] = S[0]; return k.loft([[z + l, y - .001, w, h], [z - .004, y, w + .002, h + .002]], pt, { sub: 1 }) }
const PROPS = {
  rimfire(k) {
    const b = .063, S = [...SPORTER.slice(0, 6), [-.08, .026, .029, .033], [-.2, .031, .028, .03], [-.34, .038, .025, .026], [-.45, .043, .021, .021]]
    pad(k.loft(S, BIRCH), S, flat('#2d6fa8')); guard(k, -.058, .0)
    k.tube(.0205, .03, -.19, BLACK, { y: b, b: .006 }).tube(.0135, -.19, -.74, BLUED, { y: b, bore: .006 }).box(.026, .02, .03, 0, b + .016, -.23, BLACK).box(.01, .018, .05, 0, b + .017, -.7, BLACK, { th: .7 }); bead(k, b + .033, -.712, RED, .0065)
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.box(.004, .026, .005, s * .0305, -.034 - i * .003, .2 + i * .013, BORE, { b: .001, r: i === 4 ? [1.05, 0, 0] : [0, 0, 0] }) // gophers, counted
    k.box(.008, .02, .06, .0175, b + .004, -.08, BORE, { b: .002 })
    k.on('slide').at(.022, b + .004, -.085, 0, -PI / 2).tube(.005, .0, -.02, CHROME, { seg: 8 }).tube(.009, -.018, -.034, CHROME, { seg: 8 }).at()
    k.on('mag').box(.021, .06, .05, 0, -.022, -.115, BLACK, { r: [-.08, 0, 0] }).box(.026, .012, .056, 0, -.053, -.113, YELLOW, { r: [-.08, 0, 0] })
    return { muzzle: [0, b, -.74], support: [0, .034, -.32], sight: b + .034 }
  },
  pump(k) {
    const b = .068, S = SPORTER; pad(k.loft(S, WALNUT), S, RUBBER, .032); guard(k, -.066, .006)
    k.box(.054, .082, .22, 0, .046, -.09, BLUED, { b: .012 }).box(.004, .026, .075, .0265, .06, -.105, BORE, { b: .001 }).tube(.0185, -.19, -.76, BLUED, { y: b, bore: .013 }).tube(.0155, -.19, -.61, BLUED, { y: b - .038 }).tube(.018, -.6, -.632, SILVER, { y: b - .038 }).box(.026, .062, .02, 0, b - .018, -.575, BLACK); bead(k, b + .023, -.745, GOLD, .0065)
    k.box(.008, .03, .14, -.0285, .058, -.09, BLACK, { b: .002 }); for (let i = 0; i < 4; i++) shell(k, -.0405, .058, -.04 - i * .034)
    const p = []; for (let i = 0; i < 6; i++) p.push([-.265 - i * .034, .034], [-.265 - i * .034 - .024, .034], [-.265 - i * .034 - .026, .029], [-.265 - i * .034 - .0325, .029])
    k.on('pump').turn([[-.255, 0], [-.255, .028], ...p, [-.47, .034], [-.475, .028], [-.475, 0]], WALNUT, { y: b - .036, seg: 14 })
    return { muzzle: [0, b, -.76], support: [0, b - .036, -.365], sight: b + .024 }
  },
  double(k) {
    const S = STRAIGHT; pad(k.loft(S, DARKNUT), S, BRASS, .008); guard(k, -.05, .008, SILVER, .1, .042, GOLD).strap([[0, .012, -.026], [0, -.006, -.03], [0, -.02, -.04]], .0045, .0035, GOLD)
    k.box(.07, .07, .115, 0, .046, -.055, SILVER, { b: .012 }); for (const s of [-1, 1]) k.plate([[-.02, .03], [-.03, .062], [-.095, .058], [-.1, .03]], .004, s * .0355, BRASS, .001).plate([[.012, .062], [.02, .1], [.032, .104], [.026, .088], [.002, .062]], .011, s * .02, BLUED, .003).tube(.0045, .012, -.006, GOLD, { x: s * .02, y: .098, seg: 6 })
    k.box(.012, .008, .04, 0, .084, -.02, BLUED, { r: [0, .35, 0] }) // the top lever
    k.on('brk', 0, .022, -.105); for (const s of [-1, 1]) k.tube(.0205, -.112, -.75, BLUED, { x: s * .0195, y: .062, bore: .0145, seg: 14 })
    k.box(.012, .01, .62, 0, .079, -.43, BLACK, { b: .002 }).box(.05, .03, .03, 0, .06, -.125, SILVER, { b: .004 }); bead(k, .088, -.738, GOLD, .0065)
    k.loft([[-.115, .036, .036, .022], [-.2, .036, .037, .024], [-.31, .038, .034, .022], [-.37, .042, .024, .014]], DARKNUT, { sub: 3 })
    return { muzzle: [0, .062, -.75], support: [0, .036, -.26], sight: .09 }
  },
  lever(k) {
    const b = .07, S = STRAIGHT; pad(k.loft(S, WALNUT), S, BRASS, .012)
    k.plate([[-.012, .0], [-.004, .07], [-.03, .09], [-.05, .094], [-.17, .094], [-.182, .084], [-.182, .016], [-.16, .006]], .05, 0, BRASS, .008).plate([[-.06, .03], [-.066, .048], [-.115, .048], [-.12, .03]], .004, .0255, BLUED, .001).plate([[-.03, .02], [-.034, .06], [-.13, .066], [-.15, .06], [-.15, .02]], .003, -.0255, GOLD, .001).box(.022, .006, .08, 0, .094, -.09, BLUED, { b: .002 })
    k.plate([[.012, .07], [.022, .112], [.036, .114], [.03, .098], [.012, .064]], .013, 0, BLUED, .003)
    k.tube(.0195, -.18, -.72, BLUED, { y: b, bore: .0085, seg: 8, facet: true }).tube(.0135, -.18, -.69, BLACK, { y: b - .036, seg: 10 }).loft([[-.182, b - .022, .031, .033], [-.3, b - .021, .032, .033], [-.43, b - .02, .028, .03]], WALNUT, { sub: 4 })
    k.loft([[-.425, b - .02, .031, .034], [-.45, b - .02, .031, .034]], BRASS, { sub: 1, r: .003 }).loft([[-.63, b - .017, .0225, .038], [-.65, b - .017, .0225, .038]], BRASS, { sub: 1, r: .003, pow: 3 })
    k.box(.024, .014, .03, 0, b + .024, -.24, BLACK).box(.007, .024, .04, 0, b + .027, -.7, BLACK, { th: .7, b: .002 }); bead(k, b + .04, -.7, GOLD)
    k.on('lever', 0, .008, -.125).strap([[0, .012, -.13], [0, -.012, -.124], [0, -.03, -.1], [0, -.032, -.06], [0, -.018, -.034], [0, -.022, -.018], [0, -.052, -.006], [0, -.072, .03], [0, -.07, .075], [0, -.048, .104], [0, -.026, .1], [0, -.016, .06], [0, -.014, .01], [0, -.018, -.036]], .0095, .0042, BLUED).strap([[0, .006, -.062], [0, -.01, -.064], [0, -.024, -.074]], .0045, .0035, GOLD)
    return { muzzle: [0, b, -.72], support: [0, b - .022, -.32], sight: b + .041 }
  },
  carbine(k) {
    const b = .068, S = [...SPORTER.slice(0, 6), [-.08, .026, .032, .036], [-.2, .03, .032, .034], [-.36, .036, .029, .03], [-.47, .042, .025, .025]]; pad(k.loft(S, HONEY), S, BLUED, .01); guard(k, -.056, -.002)
    k.loft([[.03, .066, .02, .018], [-.02, .072, .024, .025], [-.15, .073, .024, .025], [-.18, .07, .022, .02]], BLUED, { pow: 3, sub: 2 }).loft([[-.24, .082, .022, .02], [-.34, .082, .023, .022], [-.44, .08, .021, .019]], HONEY, { sub: 3 }).tube(.0115, -.44, -.5, BLACK, { y: b + .018, seg: 10 }).box(.03, .042, .03, 0, b + .01, -.505, BLACK)
    k.tube(.0145, -.46, -.73, BLUED, { y: b, bore: .007 }).tube(.005, -.47, -.7, SILVER, { y: b - .024, seg: 6 }).box(.028, .02, .06, 0, .098, -.21, BLACK, { th: .5 }).box(.03, .012, .012, 0, .11, -.19, BLACK, { b: .002 })
    k.box(.016, .034, .024, 0, b + .024, -.69, BLACK).turn([[-.678, .0205], [-.678, .0165], [-.704, .0165], [-.704, .0205], [-.678, .0205]], BLACK, { y: b + .046, seg: 12, s: -1 }).box(.004, .026, .004, 0, b + .036, -.69, WHITE, { b: .001 })
    k.on('mag').plate([[-.085, .006], [-.095, -.05], [-.13, -.058], [-.19, -.014], [-.19, .006]], .034, 0, BLACK, .006)
    k.on('slide').box(.008, .02, .075, .0225, .078, -.075, CHROME, { b: .002 }).at(.026, .08, -.1, 0, -PI / 2).tube(.0055, 0, -.024, CHROME, { seg: 8 }).tube(.0085, -.02, -.034, BLACK, { seg: 8 }).at()
    return { muzzle: [0, b, -.73], support: [0, .036, -.31], sight: b + .046 }
  },
  bolt(k) {
    const b = .07, y = .137, S = [[.37, -.054, .027, .069], [.29, -.038, .032, .07], [.2, -.018, .031, .058], [.115, -.012, .026, .036], [.05, .0, .025, .03], [-.01, .014, .027, .032], [-.08, .027, .031, .036], [-.2, .031, .031, .034], [-.36, .038, .028, .029], [-.44, .042, .026, .026]]
    k.loft(S, WALNUT, { sub: 2 }).loft([[.374, -.055, .028, .07], [.366, -.055, .029, .071]], WHITE, { sub: 1, r: 0 }); pad(k, [[.374, -.055, .027, .069]], flat('#7c3324'), .03); guard(k, -.058, 0)
    k.loft([[-.44, .042, .027, .027], [-.475, .044, .024, .024], [-.5, .046, .016, .016]], RUBBER, { sub: 1 }).tube(.022, .04, -.21, BLUED, { y: b, b: .006 }).tube(.019, -.21, -.84, BLUED, { y: b, r1: .0145, bore: .0075 }).box(.006, .02, .07, .02, b + .006, -.1, BORE, { b: .002 })
    k.on('scope').tube(.019, .05, -.25, BLACK, { y }).turn([[.115, 0], [.115, .022], [.112, .03], [.055, .03], [.025, .0185]], BLACK, { y }).turn([[-.215, .0185], [-.25, .034], [-.335, .036], [-.34, .031], [-.335, .031], [-.325, .029], [-.325, 0]], BLACK, { y }).tube(.0285, -.32, -.328, LENS, { y, seg: 12 }).tube(.0205, .11, .1165, LENS, { y, seg: 12 }).turn([[.092, .0318], [.074, .0318]], GOLD, { y, seg: 14 })
    k.at(0, y, -.085, PI / 2).tube(.0135, 0, -.036, BLACK, { seg: 10 }).tube(.0145, -.026, -.034, SILVER, { seg: 10 }).at(0, y, -.085, 0, -PI / 2).tube(.0135, 0, -.036, BLACK, { seg: 10 }).at(); for (const z of [-.02, -.17]) k.box(.034, .05, .024, 0, .108, z, SILVER, { b: .005 }).loft([[z + .012, y, .0225, .0225], [z - .012, y, .0225, .0225]], SILVER, { seg: 10, sub: 1, r: 0, pow: 2 })
    k.on('body').strap([[0, -.118, .3], [0, -.15, .22], [0, -.168, .1], [0, -.165, -.04], [0, -.14, -.18], [0, -.09, -.3], [0, -.012, -.385], [0, .012, -.39]], .017, .0028, LEATHER).strap([[0, -.166, .13], [0, -.171, .1], [0, -.17, -.03], [0, -.164, -.06]], .021, .005, LEATHER).box(.012, .02, .008, 0, .008, -.39, CHROME, { b: .002 }).box(.012, .02, .008, 0, -.112, .3, CHROME, { b: .002 })
    k.on('bolt', 0, b, 0).tube(.0125, .085, .02, CHROME, { y: b, seg: 10 })
    k.at(.012, b - .002, .0, 0, -PI / 2, 0).tube(.0062, 0, -.04, CHROME, { seg: 8 }).at().box(.012, .05, .012, .053, b - .024, .006, CHROME, { b: .003, r: [.12, 0, .22] }).at(.06, b - .054, .01, PI / 2).turn([[.014, 0], [.012, .009], [.005, .0145], [-.005, .0145], [-.012, .009], [-.014, 0]], BLACK, { seg: 8 }).at()
    return { muzzle: [0, b, -.84], support: [0, .036, -.33], sight: y }
  },
  goose(k) {
    const b = .07, S = [[.38, -.062, .029, .07], ...SPORTER.slice(1)]; pad(k.loft(S, CAMO, { sub: 2 }), S, RUBBER, .034).loft(slice(S, .285, .2), ORANGE, { sub: 1 }); guard(k, -.068, .004, BLACK)
    k.box(.058, .09, .24, 0, .046, -.1, CAMO, { b: .014 }).box(.05, .012, .24, 0, .093, -.1, BLACK, { b: .003 }).box(.004, .03, .085, .0285, .06, -.12, BORE, { b: .001 }).tube(.0225, -.21, -.88, BLACK, { y: b, bore: .0165, seg: 14 }).tube(.026, -.84, -.885, BLUED, { y: b, bore: .0165, seg: 14 })
    k.box(.013, .007, .66, 0, b + .034, -.54, BLACK, { b: .0015 }); for (let i = 0; i < 6; i++) k.box(.009, .014, .014, 0, b + .026, -.26 - i * .11, BLACK, { b: .001 }); bead(k, b + .043, -.865, DOT, .007)
    const F = [[-.215, b - .024, .034, .038], [-.32, b - .024, .037, .041], [-.45, b - .022, .035, .038], [-.53, b - .018, .028, .03]]; k.loft(F, CAMO, { sub: 2 }).loft(slice(F, -.25, -.3), ORANGE, { sub: 1 }).loft(slice(F, -.42, -.47), ORANGE, { sub: 1 }).tube(.0245, -.6, -.65, ORANGE, { y: b, seg: 14 }).tube(.018, -.53, -.565, BLACK, { y: b - .04 })
    k.strap([[.034, -.085, .3], [.036, -.11, .298], [.036, -.13, .302]], .0015, .0015, RUBBER).at(.037, -.19, .305, .12).loft([[0, -.065, .002, .003], [0.001, -.02, .003, .014]], WHITE, { sub: 1, r: 0 }).at().plate([[.303, -.13], [.318, -.15], [.32, -.185], [.306, -.215], [.294, -.185], [.293, -.15]], .005, .036, WHITE, .002) // one lucky feather
    k.on('slide').at(.026, .062, -.1, 0, -PI / 2).tube(.006, 0, -.026, CHROME, { seg: 8 }).tube(.0095, -.022, -.038, ORANGE, { seg: 8 }).at()
    return { muzzle: [0, b, -.885], support: [0, b - .024, -.36], sight: b + .044 }
  },
  pistol(k) {
    k.plate([[.036, .036], [.05, -.08], [.046, -.096], [-.012, -.096], [-.018, -.088], [-.026, -.006], [-.034, .006], [-.15, .012], [-.156, .036]], .036, 0, POLY, .007); for (const s of [-1, 1]) k.plate([[.03, .0], [.04, -.076], [-.004, -.076], [-.016, .0]], .006, s * .0185, RED, .002)
    guard(k, -.066, .008, POLY, .078, .042, SILVER).tube(.0125, -.1, -.19, BLUED, { y: .058, bore: .007 })
    k.on('mag').box(.034, .016, .068, 0, -.1, .017, BLACK, { b: .004 })
    k.on('slide').box(.04, .044, .225, 0, .06, -.066, CHROME, { b: .009 }).box(.004, .02, .05, .0195, .068, -.075, BORE, { b: .001 }); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) k.box(.003, .032, .005, s * .0202, .06, .032 - i * .011, BLUED, { b: .001 })
    for (const s of [-1, 1]) k.box(.009, .012, .012, s * .009, .087, .034, BLACK, { b: .002 }); k.box(.007, .013, .018, 0, .087, -.162, BLACK, { b: .002 }); bead(k, .09, -.154, DOT, .0032)
    return { muzzle: [0, .058, -.19], support: [0, -.03, 0], sight: .092, two: false }
  },
  revolver(k) {
    k.plate([[.022, .02], [.014, .072], [-.004, .082], [-.09, .082], [-.1, .07], [-.1, .012], [-.088, .002], [-.02, .0]], .026, 0, CHROME, .005).plate([[.02, .034], [.034, .012], [.03, -.02], [.052, -.085], [.046, -.1], [-.002, -.102], [-.008, -.09], [-.012, -.03], [-.024, .004]], .038, 0, WALNUT, .01); for (const s of [-1, 1]) k.at(s * .018, -.02, .006, 0, -s * PI / 2).tube(.008, 0, -.004, GOLD, { seg: 10 }).at()
    guard(k, -.052, .004, CHROME, .078, .042, GOLD).tube(.0165, -.095, -.27, CHROME, { y: .062, bore: .008, seg: 14 }).box(.02, .024, .15, 0, .036, -.172, CHROME, { b: .007, th: .8 }).box(.01, .012, .17, 0, .083, -.182, CHROME, { b: .002 }); for (let i = 0; i < 4; i++) k.box(.0125, .005, .02, 0, .08, -.125 - i * .035, BORE, { b: .001 })
    k.plate([[-.225, .088], [-.255, .106], [-.264, .106], [-.264, .088]], .007, 0, RED, .001).box(.022, .012, .012, 0, .088, -.002, BLUED, { b: .002 }).plate([[.01, .055], [.02, .092], [.042, .1], [.04, .088], [.03, .08], [.028, .055]], .011, 0, CHROME, .003)
    k.on('cyl', 0, .05, -.055).tube(.0315, -.02, -.09, CHROME, { y: .05, seg: 18, b: .005 }); for (let i = 0; i < 6; i++) { const a = i * PI / 3 + PI / 6, x = Math.cos(a), y = Math.sin(a); k.box(.0055, .013, .042, x * .0302, .05 + y * .0302, -.073, BLUED, { b: .0015, r: [0, 0, a] }).tube(.0072, -.016, -.022, BRASS, { x: Math.cos(a + .52) * .019, y: .05 + Math.sin(a + .52) * .019, seg: 6 }) }
    return { muzzle: [0, .062, -.27], support: [0, -.03, 0], sight: .105, two: false }
  },
  range9(k) {
    const b = .076; k.box(.05, .058, .27, 0, b - .002, -.1, SAND, { b: .01 }).box(.044, .034, .17, 0, .034, -.07, COAL, { b: .007 }).plate([[.03, .024], [.056, -.084], [.05, -.096], [.004, -.096], [-.002, -.088], [-.022, .024]], .036, 0, COAL, .008); guard(k, -.062, .02, COAL)
    k.tube(.031, -.23, -.42, SAND, { y: b, seg: 8, facet: true, b: .005 }); for (let i = 0; i < 4; i++) for (const a of [0, PI / 4, 3 * PI / 4, PI]) k.box(.01, .003, .022, Math.cos(a) * .0288, b + Math.sin(a) * .0288, -.265 - i * .04, BORE, { b: .001, r: [0, 0, a - PI / 2] })
    k.tube(.0135, -.41, -.5, BLACK, { y: b, bore: .007 }).tube(.018, -.465, -.505, BLACK, { y: b, bore: .009 }).box(.02, .008, .25, 0, b + .03, -.1, BLACK, { b: .002 }).box(.005, .012, .16, -.0255, b + .004, -.1, flat('#2f8fd0'), { b: .001 }).box(.005, .012, .16, .0255, b - .014, -.1, flat('#2f8fd0'), { b: .001 }).box(.004, .02, .06, .0255, b + .01, -.1, BORE, { b: .001 })
    reflex(k, b + .038, -.07); k.box(.032, .046, .05, 0, -.0, -.145, COAL, { b: .006 })
    for (const s of [-1, 1]) k.tube(.0055, .03, .27, BLACK, { x: s * .017, y: b - .004, seg: 6 }); k.box(.05, .035, .02, 0, b - .004, .035, BLACK).loft([[.262, .03, .02, .066], [.29, .028, .021, .07]], COAL, { sub: 1 })
    k.on('mag').box(.026, .15, .038, 0, -.06, -.146, BLACK, { r: [-.07, 0, 0], b: .005 }).box(.032, .014, .046, 0, -.136, -.141, flat('#2f8fd0'), { r: [-.07, 0, 0] })
    k.on('slide').at(-.022, b + .012, -.17, 0, PI / 2).tube(.006, 0, -.024, SILVER, { seg: 8 }).at()
    return { muzzle: [0, b, -.505], support: [0, b - .006, -.31], sight: b + .062 }
  },
  black(k) {
    const b = .078; k.plate([[.04, .056], [.036, .1], [-.02, .106], [-.18, .106], [-.186, .054]], .046, 0, COAL, .007).plate([[.045, .02], [.04, .058], [-.19, .058], [-.19, .012], [-.1, .004]], .044, 0, POLY, .007).plate([[.028, .02], [.058, -.08], [.052, -.094], [.006, -.094], [0, -.088], [-.022, .02]], .036, 0, RUBBER, .008); guard(k, -.062, .012, COAL)
    k.box(.056, .062, .27, 0, b, -.32, COAL, { b: .013 }); for (let i = 0; i < 5; i++) { for (const s of [-1, 1]) k.box(.003, .016, .034, s * .0278, b, -.215 - i * .05, BORE, { b: .001 }); k.box(.022, .008, .018, 0, .108, -.21 - i * .05, BLACK, { b: .002 }) }
    for (let i = 0; i < 4; i++) k.box(.022, .008, .018, 0, .108, .0 - i * .046, BLACK, { b: .002 })
    k.tube(.0125, -.45, -.62, BLUED, { y: b, seg: 10 }).tube(.018, -.6, -.68, BLACK, { y: b, bore: .009, seg: 10 }); for (let i = 0; i < 3; i++) k.box(.039, .006, .01, 0, b, -.622 - i * .02, BORE, { b: .001 }); k.box(.02, .046, .024, 0, b + .02, -.47, BLACK).box(.006, .03, .01, 0, b + .054, -.47, BLACK, { b: .002 })
    k.tube(.017, .04, .2, BLACK, { y: b, seg: 10 }).plate([[.13, .1], [.135, .05], [.24, -.032], [.3, -.036], [.306, .1]], .042, 0, COAL, .009).box(.046, .14, .014, 0, .032, .308, RUBBER).box(.045, .012, .1, 0, .096, .23, RED, { b: .003 }).box(.005, .024, .062, .0225, .082, -.09, SILVER, { b: .001 })
    reflex(k, .118, -.06); for (const s of [-1, 1]) k.box(.004, .012, .1, s * .0232, .036, -.115, RED, { b: .001 })
    k.on('mag'); for (let i = 0; i < 4; i++) k.box(.03, .05, .06, 0, -.012 - i * .04, -.145 - i * i * .0055 - i * .002, i === 2 ? RED : BLACK, { b: .006, r: [.05 + i * .085, 0, 0] }); k.box(.035, .014, .066, 0, -.154, -.198, RUBBER, { r: [.34, 0, 0] })
    k.on('slide').box(.034, .012, .02, 0, .095, .046, BLACK)
    return { muzzle: [0, b, -.68], support: [0, b - .008, -.33], sight: .142 }
  },
  buzz(k) {
    const b = .074; k.box(.066, .082, .27, 0, .058, -.105, GREEN, { b: .013, th: .8, tw: .92, ty: .006 }).box(.07, .014, .25, 0, .05, -.105, YELLOW, { b: .003, tw: .92, ty: .004 }).box(.054, .026, .1, 0, .101, -.06, DEEPGREEN, { b: .007, th: .7 }).box(.056, .012, .03, 0, .104, -.075, LENS, { b: .003 })
    k.plate([[.028, .024], [.054, -.082], [.048, -.094], [.002, -.094], [-.004, -.088], [-.024, .024]], .037, 0, RUBBER, .008); guard(k, -.062, .02, BLACK, .08, .04, YELLOW)
    k.tube(.017, -.24, -.43, BLACK, { y: b, bore: .009 }).tube(.0235, -.24, -.33, DEEPGREEN, { y: b, seg: 12 }).tube(.021, -.4, -.435, YELLOW, { y: b, bore: .01, seg: 12 })
    k.at(-.024, .1, .005, PI / 2).tube(.0085, 0, -.062, CHROME, { seg: 10, bore: .005 }).tube(.0105, -.014, -.04, SILVER, { seg: 10 }).at(-.024, .164, .009, PI / 2 + .7).tube(.0095, .001, -.003, SILVER, { seg: 10 }).at(.018, .11, .012, PI / 2).tube(.012, 0, -.02, flat('#ff9a1a'), { seg: 10, b: .005 }).at() // exhaust stack and beacon
    for (const s of [-1, 1]) k.strap([[s * .036, b - .03, -.22], [s * .04, b - .052, -.27], [s * .046, b - .064, -.315]], .004, .009, GREEN)
    k.box(.05, .05, .016, 0, .056, .036, BLACK).strap([[0, .076, .04], [0, .076, .2], [0, .05, .214], [0, -.03, .214], [0, -.04, .2], [0, .0, .16], [0, .03, .05]], .012, .006, YELLOW).box(.04, .12, .014, 0, .018, .222, RUBBER).box(.012, .02, .012, 0, .124, -.105, YELLOW, { b: .003 }).box(.007, .046, .012, 0, b + .034, -.415, YELLOW, { b: .002 })
    k.on('mag').at(0, -.036, -.145, 0, PI / 2).turn([[.03, 0], [.03, .05], [.026, .066], [-.026, .066], [-.03, .05], [-.03, 0]], RUBBER, { seg: 12 }).tube(.042, .035, -.035, YELLOW, { seg: 12 }).tube(.014, .041, -.041, GREEN, { seg: 8 }).at(); for (let i = 0; i < 10; i++) { const a = i * PI / 5; k.box(.056, .014, .016, 0, -.036 + Math.sin(a) * .066, -.145 + Math.cos(a) * .066, RUBBER, { b: .003, r: [-a, 0, 0] }) } k.box(.03, .05, .046, 0, .02, -.145, BLACK)
    k.on('reel', 0, .006, -.325).at(0, .006, -.325, 0, PI / 2).tube(.006, .058, -.058, SILVER, { seg: 6 }).tube(.03, .052, .047, GREEN, { seg: 10 }).tube(.03, -.047, -.052, GREEN, { seg: 10 }).at(); for (let i = 0; i < 5; i++) { const a = i * 2 * PI / 5; k.box(.1, .009, .017, 0, .006 + Math.sin(a) * .037, -.325 + Math.cos(a) * .037, i % 2 ? RED : YELLOW, { b: .002, r: [-a, 0, 0] }) }
    return { muzzle: [0, b, -.435], support: [0, b - .014, -.27], sight: .134 }
  },
  sawed(k) {
    const S = [[.155, -.098, .02, .026], [.12, -.074, .024, .033], [.075, -.038, .024, .035], [.03, -.006, .025, .034], [-.012, .022, .028, .034]]; k.loft(S, DARKNUT, { seg: 14 }); for (let i = 0; i < 4; i++) k.loft(slice(S, .142 - i * .022, .125 - i * .022, i % 2 ? .0035 : .0022), i % 2 ? WHITE : RUBBER, { sub: 1, r: .002 })
    guard(k, -.05, .012, BLUED, .1, .042, SILVER); k.box(.074, .072, .11, 0, .05, -.056, BLUED, { b: .013 }); for (const s of [-1, 1]) k.plate([[-.02, .032], [-.03, .066], [-.095, .062], [-.1, .032]], .004, s * .0375, SILVER, .001).plate([[.012, .066], [.02, .106], [.034, .11], [.027, .092], [.002, .066]], .012, s * .021, SILVER, .003)
    k.on('brk', 0, .024, -.105); for (const s of [-1, 1]) k.tube(.0235, -.112, -.36, BLUED, { x: s * .0225, y: .064, bore: .0175, seg: 14 }); k.box(.012, .01, .23, 0, .084, -.235, BLACK, { b: .002 }).box(.054, .03, .03, 0, .062, -.125, SILVER, { b: .004 }).loft([[-.12, .036, .039, .024], [-.19, .036, .041, .027], [-.27, .04, .036, .022]], DARKNUT, { sub: 3 })
    k.loft([[-.29, .064, .05, .028], [-.312, .064, .05, .028]], CHROME, { sub: 1, pow: 3.4, r: .002 }).box(.014, .014, .026, .05, .064, -.301, CHROME, { b: .003 }).box(.007, .012, .012, 0, .094, -.345, RED, { b: .002 }) // hose clamp
    return { muzzle: [0, .064, -.36], support: [0, .036, -.2], sight: .1 }
  },
  honker(k) {
    const y = .115; const e = k.view ? .1 : .36; k.turn([[e, .062], [e, .086], [e - .015, .092], [e - .035, .086], [e - .06, .072], [-.4, .072], [-.44, .078], [-.5, .096], [-.52, .098], [-.525, .092], [-.52, .08]], OLIVE, { y, seg: 14 }).turn([[e, .062], [e - .12, .06], [e - .12, 0]], BORE, { y, seg: 12, s: -1 }).turn([[-.52, .08], [-.44, .064], [-.4, .06], [-.4, 0]], BORE, { y, seg: 12 })
    for (const [a, c, p] of [[.2, .165, ORANGE], [-.3, -.335, ORANGE], [.05, .038, YELLOW], [.026, .014, YELLOW]]) k.turn([[a, .071], [a, .0755], [c, .0755], [c, .071]], p, { y })
    k.plate([[.03, .046], [.056, -.07], [.05, -.084], [.004, -.084], [-.002, -.078], [-.024, .046]], .038, 0, WALNUT, .009); guard(k, -.058, .044, BLACK, .08, .044, RED); k.box(.044, .02, .13, 0, .042, -.03, BLACK, { b: .004 })
    k.at(0, .05, -.24, -PI / 2).loft([[.0, 0, .02, .022], [.04, 0, .024, .025], [.1, 0, .02, .022]], WALNUT, { sub: 2 }).at().box(.05, .016, .07, 0, .042, -.24, BLACK, { b: .004 }).loft([[.33, .032, .026, .03], [.24, .034, .03, .032], [.14, .04, .026, .022]], WALNUT, { sub: 2 })
    k.box(.03, .02, .05, -.04, y + .072, -.12, BLACK, { r: [0, 0, .5] }); for (const s of [-1, 1]) k.box(.005, .06, .008, -.054 + s * .024, y + .108, -.12, BLACK, { b: .0015 }); k.box(.053, .006, .008, -.054, y + .136, -.12, BLACK, { b: .0015 }).box(.053, .006, .008, -.054, y + .08, -.12, BLACK, { b: .0015 }).box(.005, .005, .004, -.054, y + .108, -.12, DOT, { b: .001 })
    if (!k.view) k.strap([[.076, .1, .15], [.082, .0, .1], [.084, -.045, .0], [.082, -.03, -.14], [.076, .06, -.31]], .0025, .013, ORANGE)
    k.on('goose', 0, y, -.42).under(new THREE.Matrix4().compose(new V(0, y - .012, -.435), new THREE.Quaternion(), new V(1.35, 1.35, 1.35))); gooseHead(k, .2); k.under(null); for (const s of [-1, 1]) k.at(s * .05, y - .03, -.52, .3, s * .5, s * .3).box(.034, .007, .06, 0, 0, 0, flat('#8c7355'), { b: .002, tw: .5 }).at() // wing tips gripping the rim
    return { muzzle: [0, y, -.54], support: [0, .0, -.24], sight: y + .108, sightX: -.054 }
  },
  ''(k) { // the hockey stick
    const S = [[.3, 0, .0185, .0135], [-.9, 0, .0185, .0135], [-1.0, -.004, .016, .017]], opt = { pow: 5, seg: 8, r: .003 }; k.loft(S, BIRCH, { ...opt, sub: 8 })
    k.loft([[.312, 0, .022, .0175], [.29, 0, .0225, .018], [.275, 0, .0205, .0158], [.13, 0, .0205, .0158]], WHITE, { ...opt, sub: 2 }); for (const [a, b, c] of [[-.16, -.34, RED], [-.36, -.385, BORE], [-.405, -.43, RED], [-.78, -.86, RED]]) k.loft(slice(S, a, b, .0012), c, { ...opt, sub: 1, r: .001 })
    k.at(0, -.002, -.985, -.95).loft([[.035, .004, .0115, .02], [-.03, .002, .0105, .031], [-.12, .002, .0095, .038, .004], [-.22, .006, .0085, .039, .016], [-.29, .012, .0075, .034, .03], [-.315, .016, .006, .02, .036]], BIRCH, { pow: 3, seg: 12, sub: 3 })
    for (let i = 0; i < 9; i++) { const Q = [[.035, .004, .0115, .02], [-.03, .002, .0105, .031], [-.12, .002, .0095, .038, .004], [-.22, .006, .0085, .039, .016], [-.29, .012, .0075, .034, .03]]; k.loft(slice(Q, -.045 - i * .026, -.0685 - i * .026, i % 2 ? .0034 : .0022), RUBBER, { pow: 3, seg: 12, sub: 1, r: .0015 }) }
    return { muzzle: [0, -.12, -1.16], support: [0, 0, -.42], sight: .05 }
  },
  pie(k) {
    const CR = flat('#e3a24c', '#b96f27', (x, y, z) => vn(z * 50, x * 50)), FILL = flat('#5b2a86', '#3a1560', (x, y, z) => vn(x * 90, (y + z) * 90)), T = [[.052, -.066], [.064, -.036], [.069, 0], [.064, .036], [.052, .066], [-.1, .004], [-.1, -.004]], s = (f, o) => T.map(([z, y]) => [z * f + o, y * f])
    k.at(0, .012, -.02, 0, 0, PI / 2).plate(s(1.06, 0), .01, -.012, CR, .003).plate(s(.97, 0), .034, .008, FILL, .006).plate(s(1.02, 0), .008, .028, CR, .003).at(); for (let i = 0; i < 4; i++) for (const e of [-1, 1]) k.box(.012, .009, .05 - i * .008, e * (.03 - i * .007), .046, .012 - i * .025, CR, { r: [0, e * .55, 0], b: .003 })
    for (let i = 0; i < 7; i++) { const a = (i - 3) * .3; k.box(.026, .032, .026, Math.sin(a) * .072, .03, -.012 + Math.cos(a) * .058, CR, { b: .009, r: [0, a, 0] }) } for (const [x, y, z] of [[.035, .012, -.03], [-.03, .02, -.045], [.012, .016, -.095], [-.045, .012, -.0]]) k.box(.017, .017, .017, x, y, z, flat('#7b45b5'), { b: .005 })
    return k.box(.16, .004, .17, 0, -.013, -.018, WHITE, { b: .001, r: [0, .5, 0] }), {}
  },
  poutine(k) {
    const FRY = flat('#ffcf57', '#e9a22c', (x, y, z) => vn((x + y) * 60, z * 60)), GR = flat('#7a4218'); k.at(0, .0, -.02, PI / 2).box(.1, .08, .085, 0, 0, 0, RED, { tw: 1.32, th: 1.32, b: .005 }).at()
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) k.box(.014, .082, .004, (i - 1.5) * .031, .0, -.02 + s * .0475, WHITE, { b: .001, r: [s * .115, 0, -(i - 1.5) * .06] }); k.loft([[.05, .046, .012, .008], [.02, .05, .055, .018], [-.06, .05, .055, .018], [-.085, .046, .012, .008]], GR, { pow: 2.2, sub: 2 })
    for (let i = 0; i < 16; i++) { const a = hash(i, 1) * 6.28, r = .012 + .04 * hash(i, 2); k.box(.0145, .075, .0145, Math.cos(a) * r * 1.15, .062 + .018 * hash(i, 3), -.02 + Math.sin(a) * r * .85, FRY, { b: .002, r: [Math.sin(a) * .75, a, -Math.cos(a) * .75] }) }
    for (let i = 0; i < 7; i++) { const a = i * 2.4, r = .012 + i * .0055; k.at(Math.cos(a) * r, .076 + .014 * hash(i, 5), -.02 + Math.sin(a) * r, 0, a).box(.026, .02, .023, 0, 0, 0, WHITE, { b: .008 }).at() } k.box(.032, .012, .036, .012, .09, -.03, GR, { b: .005, r: [.1, .6, 0] }).box(.009, .11, .004, .045, .11, .0, WHITE, { b: .001, r: [.3, 0, -.45] })
    return {}
  },
  coffee(k) {
    const CUP = flat('#fbf3e2'), LID = flat('#5a3520'), PLAID = flat('#c8302a', '#7f1717', (x, y, z) => (Math.abs(z * 60 % 1) < .4 ? .5 : 0) + (Math.abs(Math.atan2(y, x) * 2.55 % 1) < .45 ? .5 : 0), true)
    k.at(0, -.0, -.012, PI / 2).turn([[.065, 0], [.065, .034], [.06, .0365], [-.075, .046], [-.08, .046]], CUP, { seg: 20 }).turn([[.036, .0395], [.036, .0415], [.018, .0427], [0, .044], [-.018, .0452], [-.036, .0464], [-.036, .0445]], PLAID, { seg: 20 }).turn([[-.074, .046], [-.074, .0505], [-.084, .0505], [-.086, .046], [-.098, .044], [-.099, .038], [-.093, .036], [-.093, 0]], LID, { seg: 20 }).at().box(.012, .004, .006, 0, .094, -.045, BORE, { b: .001 })
    for (let i = 0; i < 2; i++) k.strap([[.008 - i * .02, .1, -.02], [.012 - i * .02, .118, -.012], [.002 - i * .02, .136, -.02], [.008 - i * .02, .155, -.012]], .003, .003, WHITE) // steam
    return {}
  },
  syrup(k) {
    const AM = { ...flat('#b4510f', '#ec8f1f', (x, y, z) => clamp(-z * 7 + .45, 0, 1)), metal: 1 }; k.at(0, -.012, -.02, PI / 2).turn([[.07, 0], [.07, .046], [.062, .055], [-.005, .057], [-.035, .047], [-.056, .026], [-.066, .021], [-.092, .021]], AM, { seg: 20 }).tube(.026, -.086, -.114, flat('#f4e6c0'), { seg: 14 }).turn([[-.077, .0235], [-.086, .0235]], RED, { seg: 12 }).at()
    k.strap([[0, .058, .004], [0, .064, .034], [0, .046, .05], [0, .018, .042], [0, .012, .026]], .007, .006, AM); const L = [[0, .032], [-.007, .02], [-.017, .025], [-.015, .01], [-.029, .012], [-.024, .001], [-.031, -.006], [-.014, -.014], [-.016, -.021], [-.003, -.018], [-.0025, -.032], [.0025, -.032], [.003, -.018], [.016, -.021], [.014, -.014], [.031, -.006], [.024, .001], [.029, .012], [.015, .01], [.017, .025], [.007, .02]]
    for (const s of [-1, 1]) k.at(s * .052, -.032, -.02, 0, 0, 0).plate([[-.034, -.036], [-.034, .036], [.034, .036], [.034, -.036]], .012, 0, flat('#fff3d4'), .003).plate(L.map(p => [p[0] * .95, p[1] * .95]), .006, s * .007, RED, .001).at()
    return k.box(.066, .07, .012, 0, -.032, .032, flat('#fff3d4'), { b: .003 }).at(0, -.032, .039, 0, PI / 2).plate(L.map(p => [p[0] * .95, p[1] * .95]), .006, 0, RED, .001).at(), {}
  },
  chips(k) {
    const BAG = { ...flat('#4fb63c', '#2f8a2c', (x, y, z) => vn(x * 40, z * 26)), metal: 1 }, PK = flat('#1f6b2a', '#2f8a35', (x, y, z) => vn(x * 200, z * 120)), Y = flat('#ffe14a')
    k.at(0, .012, -.028, PI / 2).loft([[.105, 0, .068, .003], [.092, 0, .07, .004], [.07, 0, .073, .024], [.02, 0, .072, .04], [-.04, 0, .072, .038], [-.078, 0, .073, .02], [-.098, 0, .07, .004], [-.112, 0, .068, .003]], BAG, { pow: 2.4, seg: 20, sub: 2, r: .001 }).at()
    for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) k.box(.03, .009, .006, (i - 2.5) * .022, .062, -.028 + s * (.041 - Math.abs(i - 2.5) * .005), Y, { b: .002, r: [-s * .5, 0, i % 2 ? .75 : -.75] }); k.at(0, -.012, -.028 + s * .055, 0, PI / 2).loft([[.044, .012, .001, .008], [.034, .004, .008, .016], [0, -.004, .011, .02], [-.034, .004, .008, .016], [-.044, .012, .001, .008]], PK, { pow: 2, seg: 10, sub: 2, r: 0 }).at(); for (let i = 0; i < 5; i++) k.box(.006, .006, .006, (i - 2) * .014, -.012 + (i % 2 ? .006 : -.008), -.028 + s * .066, Y, { b: .002 }) }
    return k.box(.142, .012, .008, 0, .121, -.028, Y, { b: .001 }).box(.142, .01, .008, 0, -.091, -.028, Y, { b: .001 }), {}
  }
}

// ---- geometry, made once per key. Long guns are a fifth thicker than life: a toy's proportions, and they still read at 20 metres
const FAT = { rimfire: 1.25, pump: 1.18, double: 1.2, lever: 1.2, carbine: 1.2, bolt: 1.18, goose: 1.15, black: 1.1, range9: 1.12, '': 1.3 }
function fatten(k, f) { for (const p of k.parts.values()) { p.at[0] *= f; p.at[1] *= f; for (const m of [p.m, p.s]) for (let i = 0; i < m.p.length; i += 3) { m.p[i] *= f; m.p[i + 1] *= f } } return k }
const make = (key, view) => { const k = new Kit(view), r = PROPS[key](k); return [fatten(k, FAT[key] || 1), r] }
const BOOK = new Map()
export const geometry = (...L) => { const g = new THREE.BufferGeometry(), all = k => { const n = L.reduce((s, q) => s + q[k].length, 0), a = new Float32Array(n); let i = 0; for (const q of L) { a.set(q[k], i); i += q[k].length } return new THREE.BufferAttribute(a, 3) }; g.setAttribute('position', all('p')); g.setAttribute('normal', all('n')); g.setAttribute('color', all('c')); g.computeBoundingSphere(); return g }
const known = key => Object.hasOwn(PROPS, key) ? key : ''
function book(key) {
  let q = BOOK.get(key); if (q) return q
  const [k, r] = make(key), f = FAT[key] || 1, L = [...k.parts.values()], food = key in ITEMS; let a = 1e9, b = -1e9; for (const p of L) for (const m of [p.m, p.s]) for (let i = 2; i < m.p.length; i += 3) { a = Math.min(a, m.p[i]); b = Math.max(b, m.p[i]) }
  q = { key, kit: k, food, two: !food && r.two !== false, muzzle: new V(...r.muzzle || [0, .05, a]), support: new V(...r.support || [-.03, 0, 0]), sight: new V(r.sightX || 0, r.sight || 0, 0), stocked: 'rimfire pump double lever carbine bolt goose honker'.includes(key || '-'), length: b - a, whole: ['m', 's'].filter(s => L.some(p => p[s].p.length)).map(s => [s, geometry(...L.map(p => p[s]))]), split: null }
  for (const v of [q.muzzle, q.support, q.sight]) { v.x *= f; v.y *= f }
  q.tris = q.whole.reduce((n, w) => n + w[1].attributes.position.count / 3, 0); BOOK.set(key, q); return q
}
const parts = q => q.split ||= [...(q.stocked ? make(q.key, true)[0] : q.kit).parts].map(([name, p]) => ({ name, at: p.at, geo: ['m', 's'].filter(s => p[s].p.length).map(s => [s, geometry(p[s]).translate(-p.at[0], -p.at[1], -p.at[2])]) }))
const mats = {}, material = (s, view) => mats[s + (view ? 'v' : '')] ||= new THREE.MeshStandardMaterial({ vertexColors: true, ...(s === 's' ? { roughness: .34, metalness: .55 } : { roughness: .66, metalness: 0 }), side: view ? THREE.DoubleSide : THREE.FrontSide }) // double-sided in first person: the lens cuts through the butt

// a prop for somebody's hands, a shelf or the ground. key: weapon, item, or '' for the stick
export function makeGun(key = '') {
  key = known(key); const q = book(key), g = new THREE.Group(); g.name = 'gun:' + key
  for (const [s, geo] of q.whole) { const m = new THREE.Mesh(geo, material(s)); m.castShadow = q.length > .5; m.receiveShadow = true; g.add(m) }
  g.userData = { key, muzzle: q.muzzle.clone(), support: q.support.clone(), sight: q.sight.clone(), length: q.length, two: q.two, tris: q.tris }; return g
}

// ---- first person: gloves, sleeves and the prop, small and close to the lens so they never reach a wall
const GLOVE = flat('#b87a3e', '#99602b', (x, y, z) => vn((x + z) * 60, y * 60)), CUFF = flat('#5e3a1f'), CLOTH = flat('#ffffff', '#d8d8d8', (x, y, z) => vn(z * 34, (x + y) * 16)), KNIT = flat('#a8a8a8', '#7c7c7c', (x, y) => Math.abs(Math.atan2(y, x) * 4.5 % 1) < .5 ? 1 : 0, true)
function fist(k, trigger) { // a right hand round the Y axis: palm on +X, fingers round the front, thumb over the back
  k.box(.04, .104, .086, .043, .0, .014, GLOVE, { b: .014 })
  for (let i = 0; i < 4; i++) { const y = .039 - i * .0262, f = i === 3 ? .9 : 1; if (!i && trigger) { k.box(.024, .024, .062, .032, y + .008, -.05, GLOVE, { b: .008, r: [0, .1, 0] }).box(.034, .023, .023, .016, y + .008, -.083, GLOVE, { b: .008, r: [0, -.25, 0] }); continue }
    k.box(.027, .025, .044, .038, y, -.034, GLOVE, { b: .009, r: [0, .3, 0] }).box(.052 * f, .025, .026, .008, y, -.05, GLOVE, { b: .009 }).box(.025, .024, .036, -.025, y, -.036, GLOVE, { b: .009, r: [0, -.35, 0] }) }
  return k.box(.056, .03, .033, .016, .05, .042, GLOVE, { b: .011, r: [0, .35, -.1] }).box(.028, .028, .048, -.022, .048, .02, GLOVE, { b: .01, r: [0, -.35, 0] })
}
const MIRROR = new THREE.Matrix4().makeBasis(new V(0, -1, 0), new V(0, 0, -1), new V(-1, 0, 0)), ARMS = new Map()
const QI = new THREE.Quaternion()
function arm(side, hold) { // side 1 right, -1 left (palm up under the barrel)
  const id = side + hold; let q = ARMS.get(id); if (q) return q
  const k = new Kit(), tilt = new THREE.Matrix4().makeRotationX(hold === 'stick' ? -PI / 2 : hold === 'long' ? -.55 : hold === 'hand' ? -.12 : 0), turn = side > 0 ? tilt : MIRROR, w = new V(.05, -.006, .052).applyMatrix4(turn), d = (side > 0 ? new V(.42, -.85, .22) : new V(-.4, -.8, .42)).normalize(); if (hold === 'stick') d.applyQuaternion(QI.setFromEuler(new THREE.Euler(...HOLD.stick.slice(3), 'YXZ')).invert()) // elbows hang down whatever the hands do
  fist(k.under(turn), side > 0 && hold !== 'stick' && hold !== 'food'); k.under(new THREE.Matrix4().compose(w, new THREE.Quaternion().setFromUnitVectors(new V(0, 0, 1), d), ONE))
  k.loft([[-.03, 0, .034, .04], [.0, 0, .036, .04], [.05, 0, .044, .047]], GLOVE, { pow: 2.2, sub: 2 }).loft([[.036, 0, .0465, .0495], [.056, 0, .048, .051]], CUFF, { pow: 2.2, sub: 1 }); const from = k.q.m.c.length
  k.loft([[.05, 0, .045, .047], [.075, 0, .049, .051], [.1, 0, .047, .049]], KNIT, { pow: 2, seg: 24, sub: 1 }).loft([[.095, 0, .046, .048], [.112, 0, .057, .06], [.15, 0, .055, .058], [.18, 0, .062, .064], [.23, 0, .058, .061], [.27, 0, .066, .068], [.4, 0, .068, .07], [1.5, 0, .1, .102]], CLOTH, { pow: 2.1, seg: 16, sub: 2 })
  const geo = geometry(k.q.m); q = { geo, from, shade: geo.attributes.color.array.slice(from) }; ARMS.set(id, q); return q
}
const S = .28, HOLD = { // hip and aiming places in arm's-length metres before the S scale: x, y, z, pitch, yaw, roll
  long: [.165, -.2, -.56, .06, .1, .02], hand: [.13, -.165, -.56, .05, .09, .03], stick: [.2, -.3, -.66, 1.08, .3, -.1], food: [.17, -.165, -.56, .08, .3, .05], tube: [.23, -.31, -.56, .06, .09, .0] }
const NONE = {}, spring = { hit: 0 }
export class ViewGun {
  constructor(camera) {
    this.camera = camera; this.key = null; this.cur = null; this.sets = new Map(); this.color = new THREE.Color('#c0392b'); this.root = new THREE.Group(); this.rig = new THREE.Group(); this.root.scale.setScalar(S); this.root.add(this.rig); camera.add(this.root)
    this.hands = [1, -1].map(side => { const m = new THREE.Mesh(arm(side, 'long').geo, material('m', true)); m.frustumCulled = false; m.receiveShadow = true; this.rig.add(m); return m })
    this.t = this.phase = this.bob = this.aim = this.up = this.kick = this.kv = this.tilt = this.tv = this.sx = this.sy = this.air = this.cyl = this.eat = this.sprint = 0; this.shot = this.swung = 99; this.side = 1; this.total = this.load = 0; this.gone = false
  }
  get visible() { return this.root.visible } set visible(v) { this.root.visible = !!v }
  setSleeve(color) { try { this.color.set(color) } catch { return this } for (const q of ARMS.values()) this.dye(q); return this }
  dye(q) { const a = q.geo.attributes.color, c = this.color; for (let i = 0; i < q.shade.length; i += 3) { a.array[q.from + i] = q.shade[i] * c.r; a.array[q.from + i + 1] = q.shade[i + 1] * c.g; a.array[q.from + i + 2] = q.shade[i + 2] * c.b } a.needsUpdate = true }
  set(key) {
    key = known(key ?? ''); if (key === this.key) return this; this.key = key; if (this.cur) this.cur.group.visible = false
    let c = this.sets.get(key); if (!c) {
      const q = book(key), group = new THREE.Group(), part = {}, w = WEAPONS[key]; for (const p of parts(q)) { const o = part[p.name] = new THREE.Group(); o.position.set(...p.at); o.userData.y = p.at; for (const [s, geo] of p.geo) { const m = new THREE.Mesh(geo, material(s, true)); m.frustumCulled = false; m.receiveShadow = true; o.add(m) } group.add(o) }
      c = { q, group, part, w, hold: !key ? 'stick' : q.food ? 'food' : key === 'honker' ? 'tube' : q.two ? 'long' : 'hand' }; if (!key) group.rotation.z = -1.15; this.sets.set(key, c); this.rig.add(group) // the stick turns its blade to you
    }
    this.cur = c; c.group.visible = true; this.up = 0; this.shot = this.swung = 99; this.total = this.load = 0; this.gone = false; const h = c.hold === 'tube' ? 'hand' : c.hold
    for (const [i, side] of [1, -1].entries()) { const q = arm(side, h); this.dye(q); this.hands[i].geometry = q.geo } this.hands[1].visible = c.q.two; return this
  }
  fire() { const w = this.cur?.w; if (!w) return; const k = clamp(w.kick, .006, .09); this.shot = 0; this.kv += 1.1 + k * 26; this.tv += (1.2 + k * 42) * (this.aim > .5 ? .55 : 1); this.side = -this.side; this.cyl += PI / 3; if (this.key === 'honker') this.gone = true }
  swing() { this.swung = 0 }
  muzzle(out) { const c = this.cur; this.camera.updateWorldMatrix(true, false); this.root.updateWorldMatrix(false, true); return out.copy(c ? c.q.muzzle : ONE).applyMatrix4(c ? c.group.matrixWorld : this.root.matrixWorld) } // world place for the flash and the start of the tracer
  // s: {speed, aim, grounded, reload: seconds left, lookX, lookY: how far the view turned this frame, use: eating (truthy)}
  update(dt, s = NONE) {
    const c = this.cur; if (!c || !this.root.visible) return; dt = Math.min(dt, .05); this.t += dt; this.shot += dt; this.swung += dt
    const w = c.w, P = c.part, H = HOLD[c.hold], damp = (v, to, r) => v + (to - v) * (1 - Math.exp(-r * dt)), sp = clamp(s.speed || 0, 0, 12), ground = s.grounded !== false
    this.aim = damp(this.aim, s.aim && w && !(s.reload > 0) ? 1 : 0, 16); this.up = Math.min(1, this.up + dt * 4.2); this.air = damp(this.air, ground ? 0 : 1, 9); this.sprint = damp(this.sprint, sp > 6.6 && ground && !s.aim ? 1 : 0, 9); this.eat = damp(this.eat, s.use ? 1 : 0, 9)
    this.bob = damp(this.bob, ground ? Math.min(1, sp / 7) : 0, 8); this.phase += dt * (3.2 + sp * 1.25)
    this.sx = damp(this.sx, clamp(-(s.lookX || 0) * .9, -.05, .05), 11); this.sy = damp(this.sy, clamp(-(s.lookY || 0) * .9, -.05, .05), 11)
    this.kv += (-this.kick * 330 - this.kv * 26) * dt; this.kick += this.kv * dt; this.tv += (-this.tilt * 240 - this.tv * 22) * dt; this.tilt += this.tv * dt
    const a = ease(clamp(this.aim, 0, 1)), h = 1 - a, u = 1 - ease(this.up), calm = 1 - .88 * a, b = this.bob * calm, ph = this.phase, run = this.sprint
    // reload: total time is learned from the first number we see
    const left = s.reload > 0 ? s.reload : 0; if (left > this.load + .02) this.total = left; this.load = left; const p = left ? 1 - left / this.total : 1, dip = left ? ease(clamp(Math.min(p * 5, (1 - p) * 5), 0, 1)) : 0; if (!left && this.shot > .9 || p > .72 && left) this.gone = false
    const r = this.rig, z = c.q.sight, far = c.hold === 'hand' ? -.62 : -.535
    let x = lerp(H[0], -z.x, a) + Math.sin(ph) * .017 * b + this.sx * calm - run * .03, y = lerp(H[1], -z.y, a) - Math.abs(Math.cos(ph)) * .02 * b + Math.sin(this.t * 1.7) * .0032 * calm + this.sy * calm - u * .34 - dip * .055 + this.air * .018 * h - run * .035, d = lerp(H[2], far, a) + this.kick * .055 + run * .03
    let rx = H[3] * h + this.tilt * .07 + Math.sin(this.t * 1.25) * .006 * calm + this.sy * 1.2 * calm - u * .7 + dip * .26 - run * .16, ry = H[4] * h + this.sx * 1.4 * calm + Math.sin(this.t * .9) * .007 * calm + run * .5 + dip * .12, rz = H[5] * h + Math.sin(ph) * .02 * b - dip * .42 + this.side * this.tilt * .02 * h + run * .1
    if (c.hold === 'stick' && this.swung < .46) { // wind up over the shoulder, through the ball, follow through
      const q = this.swung / .46, wind = ease(clamp(q / .24, 0, 1)) * (1 - ease(clamp((q - .24) / .2, 0, 1))), cut = ease(clamp((q - .22) / .3, 0, 1)), back = 1 - ease(clamp((q - .62) / .38, 0, 1)), f = cut * back; ry += -.55 * wind + 1.35 * f; rx += .3 * wind - .85 * f; rz += -.35 * wind + 1.05 * f; x += .05 * wind - .2 * f; y += .06 * wind + .13 * f; d += .05 * wind - .12 * f }
    if (c.hold === 'food') { const e = ease(clamp(this.eat, 0, 1)), chew = Math.sin(this.t * 13) * e; x = lerp(x, .015, e); y = lerp(y, -.105, e) + chew * .007; d = lerp(d, -.5, e); rx += e * .55 + chew * .05; ry *= 1 - e }
    r.position.set(x, y, d); r.rotation.set(rx, ry, rz, 'YXZ')
    // moving parts
    const hl = this.hands[1], hr = this.hands[0], t = this.shot, sup = c.q.support, cyc = w ? clamp((t - .16) / Math.max(.16, w.rate * .68), 0, 1) : 1, wave = cyc < 1 ? Math.sin(cyc * PI) : 0; let lx = sup.x, ly = sup.y, lz = sup.z; hr.position.set(0, c.hold === 'tube' ? -.045 : 0, 0); hr.rotation.set(0, 0, 0)
    const snap = t < .11 ? Math.sin(t / .11 * PI) : 0
    if (P.slide) P.slide.position.z = P.slide.userData.y[2] + .045 * snap + (left && p > .78 && p < .9 ? .04 * Math.sin((p - .78) / .12 * PI) : 0)
    if (P.pump) { const g = left ? 0 : wave; P.pump.position.z = P.pump.userData.y[2] + .105 * g; lz += .105 * g; r.rotation.x += .05 * g }
    if (P.lever) { const g = left ? 0 : wave; P.lever.rotation.x = .95 * g; hr.position.set(0, -.055 * g, -.03 * g); hr.rotation.x = .5 * g; r.rotation.x += .07 * g; r.rotation.z -= .1 * g }
    if (P.bolt) { const g = cyc < 1 ? cyc : left ? clamp((p - .1) * 1.25, 0, 1) : 1, lift = g < 1 ? ease(clamp(Math.min(g * 5, (1 - g) * 5), 0, 1)) : 0, pull = g < 1 ? ease(clamp(Math.min((g - .2) * 5, (.8 - g) * 5), 0, 1)) : 0; P.bolt.rotation.z = .95 * lift; P.bolt.position.z = P.bolt.userData.y[2] + .085 * pull; hr.position.set(.035 * lift, .06 * lift, .085 * pull); r.rotation.z -= .16 * lift }
    if (P.cyl) P.cyl.rotation.z += (this.cyl - P.cyl.rotation.z) * (1 - Math.exp(-26 * dt)) + (left && p > .3 && p < .8 ? 9 * dt : 0)
    if (P.cyl && left) this.cyl = P.cyl.rotation.z
    if (P.brk) { P.brk.rotation.x = -.62 * dip; ly -= .13 * dip; lz += .03 * dip; r.rotation.x += .3 * dip }
    if (P.reel) P.reel.rotation.x -= dt * (t < .35 ? 34 : 1.2)
    if (P.goose) { P.goose.visible = !this.gone; const q = left ? clamp((p - .72) / .2, 0, 1) : 1; P.goose.position.z = P.goose.userData.y[2] + .22 * (1 - ease(q)); P.goose.rotation.z = Math.sin(this.t * 2.1) * .12; P.goose.rotation.y = Math.sin(this.t * 1.3) * .2 }
    if (P.mag) { const o = left && w ? ease(clamp(Math.min((p - .12) * 6, (.7 - p) * 6), 0, 1)) : 0; P.mag.position.y = P.mag.userData.y[1] - .32 * o; lx = lerp(lx, -.02, o); ly = lerp(ly, -.33, o); lz = lerp(lz, -.12, o) } else if (left && !P.brk) { ly -= .12 * dip; lz += .1 * dip }
    hl.position.set(lx, ly - .004, lz)
    // the picture of the gun stays the same size when the lens zooms in
    const zoom = Math.tan((this.camera.fov || 74) * PI / 360) / .7536, k = lerp(1, zoom, .82); this.root.scale.set(S * k, S * k, S)
    r.visible = !(w?.scope && this.aim > .8)
  }
  dispose() { this.camera.remove(this.root); this.sets.clear() }
}
export const warmGuns = () => { for (const k in PROPS) book(k) } // about 0.1 s for all of them: call it behind the loading screen
export const triangles = key => book(known(key)).tris
