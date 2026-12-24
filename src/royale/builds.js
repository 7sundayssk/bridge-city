// What players build: wood planks, laid brick and corrugated steel, instanced per type and material. Shapes follow shared/royale-build.js to the centimetre.
// Also the Kit, the little box-and-tube workshop scenery.js makes its props with (one geometry, painted corner by corner).
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { CELL, H, THICK, TYPES } from '../../shared/royale-build.js'
import { MATS, mulberry } from '../../shared/royale.js'
import { U } from '../g2/env.js'

// ---------- Kit
const col = new THREE.Color(), mx = new THREE.Matrix4(), eu = new THREE.Euler(), qu = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3()
// 3 x 5 dot letters: enough for a stencil, no font file
const DOTS = { A: '010101111101101', C: '011100100100011', D: '110101101101110', E: '111100110100111', H: '101101111101101', L: '100100100100111', M: '101111111101101', O: '010101101101010', P: '110101110100100', R: '110101110101101', S: '011100010001110', T: '111010010010010', ' ': '000000000000000' }
export class Kit {
  constructor(uv = null, seed = 5) { this.l = []; this.uv = uv; this.rnd = mulberry(seed) } // uv: [u,v] of a white spot when the kit shares a picture with signs
  // any geometry, one colour (or a function of the point), turned then moved
  add(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, rect = null) {
    const n = g.attributes.position.count, c = new Float32Array(n * 3), P = g.attributes.position
    if (typeof color === 'function') for (let i = 0; i < n; i++) { col.set(color(P.getX(i), P.getY(i), P.getZ(i))); c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b }
    else { col.set(color); for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b } }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3))
    if (this.uv) { const U = new Float32Array(n * 2), a = g.attributes.uv; for (let i = 0; i < n; i++) { U[i * 2] = rect ? rect[0] + a.getX(i) * (rect[2] - rect[0]) : this.uv[0]; U[i * 2 + 1] = rect ? rect[1] + a.getY(i) * (rect[3] - rect[1]) : this.uv[1] } g.setAttribute('uv', new THREE.BufferAttribute(U, 2)) } else g.deleteAttribute('uv')
    if (!g.index) { const I = new Uint32Array(n); for (let i = 0; i < n; i++) I[i] = i; g.setIndex(new THREE.BufferAttribute(I, 1)) } else if (g.index.array.constructor !== Uint32Array) g.setIndex(new THREE.BufferAttribute(new Uint32Array(g.index.array), 1))
    mx.compose(va.set(x, y, z), qu.setFromEuler(eu.set(rx, ry, rz)), vb.set(1, 1, 1)); g.applyMatrix4(mx); this.l.push(g); return this
  }
  box(w, h, d, c, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz) }
  tube(top, bottom, h, c, x, y, z, rx, ry, rz, seg = 10, open = false, a = 0, len = Math.PI * 2) { return this.add(new THREE.CylinderGeometry(top, bottom, h, seg, 1, open, a, len), c, x, y, z, rx, ry, rz) }
  ball(r, c, x, y, z, sx = 1, sy = 1, sz = 1, seg = 10) { const g = new THREE.SphereGeometry(r, seg, Math.max(5, seg * .7 | 0)); g.scale(sx, sy, sz); return this.add(g, c, x, y, z) }
  ring(r, t, c, x, y, z, rx = 0, ry = 0, rz = 0, seg = 16, arc = Math.PI * 2, side = 6) { return this.add(new THREE.TorusGeometry(r, t, side, seg, arc), c, x, y, z, rx, ry, rz) }
  // a picture from the shared sheet: rect = [u0,v0,u1,v1]. Faces +z before turning
  sign(w, h, rect, x, y, z, rx, ry, rz) { return this.add(new THREE.PlaneGeometry(w, h), '#ffffff', x, y, z, rx, ry, rz, rect) }
  // six-sided block with a trapezoid outline: bottom edge x0..x1 at y0, top edge x2..x3 at y1, from z0 to z1
  slab(c, x0, x1, y0, x2, x3, y1, z0, z1) {
    const p = [[x0, y0], [x1, y0], [x3, y1], [x2, y1]], P = [], I = [], q = (a, b, d, e) => { const i = P.length / 3; P.push(...a, ...b, ...d, ...e); I.push(i, i + 1, i + 2, i, i + 2, i + 3) }
    q(...p.map(v => [...v, z1])); q(...[...p].reverse().map(v => [...v, z0]))
    for (let i = 0; i < 4; i++) { const a = p[i], b = p[(i + 1) % 4]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-4) q([...a, z0], [...b, z0], [...b, z1], [...a, z1]) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals(); return this.add(g, c)
  }
  // stencil letters, flat, facing -z (toward whoever stands in front)
  text(s, px, c, x, y, z, ry = 0, back = 1) {
    const w = (s.length * 4 - 1) * px, g = []
    for (let i = 0; i < s.length; i++) { const d = DOTS[s[i]] || DOTS[' ']; for (let k = 0; k < 15; k++) if (d[k] === '1') { const q = new THREE.PlaneGeometry(px * 1.02, px * 1.02); q.translate((i * 4 + k % 3 + .5) * px - w / 2, (2 - (k / 3 | 0)) * px, 0); g.push(q) } }
    const m = mergeGeometries(g); if (back > 0) m.rotateY(Math.PI); return this.add(m, c, x, y, z, 0, ry, 0)
  }
  // dot picture from rows of 0/1, facing -z
  dots(rows, px, c, x, y, z, ry = 0) { const g = []; rows.forEach((r, j) => [...r].forEach((v, i) => { if (v === '1') { const q = new THREE.PlaneGeometry(px * 1.02, px * 1.02); q.translate((i - (r.length - 1) / 2) * px, ((rows.length - 1) / 2 - j) * px, 0); g.push(q) } })); const m = mergeGeometries(g); m.rotateY(Math.PI); return this.add(m, c, x, y, z, 0, ry, 0) }
  // one flat colour per triangle, for crisp stripes on a smooth shape
  facet(g, color, ...at) { g = g.index ? g.toNonIndexed() : g; const P = g.attributes.position, L = []; for (let i = 0; i < P.count; i += 3) { const c = color((P.getX(i) + P.getX(i + 1) + P.getX(i + 2)) / 3, (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3, (P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2)) / 3); L.push(c, c, c) } let i = 0; return this.add(g, () => L[i++], ...at) }
  geo(g, m) { if (m) g.applyMatrix4(m); this.l.push(g); return this }
  // weld. soft: how much darker the low and downward faces get, a painted-in shadow that makes a toy look solid
  done(soft = .22) {
    const g = mergeGeometries(this.l); for (const q of this.l) q.dispose(); this.l.length = 0; g.computeBoundingBox(); g.computeBoundingSphere()
    if (soft) { const b = g.boundingBox, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, h = Math.max(.01, b.max.y - b.min.y); for (let i = 0; i < P.count; i++) { const k = (1 - soft * (1 - (P.getY(i) - b.min.y) / h)) * (1 - soft * .9 * Math.max(0, -N.getY(i))); C.setXYZ(i, C.getX(i) * k, C.getY(i) * k, C.getZ(i) * k) } }
    return g
  }
}
// instances that can grow: put(i) writes, take(i) drops one by moving the last into its place. Drawn only while there is something to draw.
export class Crowd {
  constructor(parent, geo, mat, cap = 16, { color = false, shadow = false, order = 0 } = {}) { this.parent = parent; this.geo = geo; this.mat = mat; this.color = color; this.shadow = shadow; this.order = order; this.n = 0; this.make(cap) }
  make(cap) {
    const old = this.mesh, m = this.mesh = new THREE.InstancedMesh(this.geo, this.mat, cap); this.cap = cap; this.a = m.instanceMatrix.array; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    if (this.color) { m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage); this.c = m.instanceColor.array }
    if (old) { this.a.set(old.instanceMatrix.array); if (this.color) this.c.set(old.instanceColor.array); this.parent.remove(old); old.dispose() } else m.instanceMatrix.array.fill(0, 0, 16)
    m.frustumCulled = false; m.castShadow = this.shadow; m.receiveShadow = this.shadow; m.renderOrder = this.order; m.matrixAutoUpdate = false; this.parent.add(m); this.size(this.n)
  }
  room(n) { let c = this.cap; while (c < n) c *= 2; if (c !== this.cap) this.make(c) }
  // an empty set keeps one squashed instance, so the engine can prepare its shader behind the loading screen
  size(n) { if (n === 0 && this.a) this.a.fill(0, 0, 16); this.n = n; this.mesh.count = Math.max(1, n); this.mesh.visible = n > 0; this.sent() }
  sent() { this.mesh.instanceMatrix.needsUpdate = true; if (this.color) this.mesh.instanceColor.needsUpdate = true }
  // position, turn about y, then scale
  put(i, x, y, z, yaw, sx = 1, sy = sx, sz = sx) { const a = this.a, o = i * 16, c = Math.cos(yaw), s = Math.sin(yaw); a[o] = c * sx; a[o + 1] = 0; a[o + 2] = -s * sx; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = sy; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = s * sz; a[o + 9] = 0; a[o + 10] = c * sz; a[o + 11] = 0; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1 }
  mat4(i, m) { m.toArray(this.a, i * 16) }
  rgb(i, r, g, b) { const o = i * 3; this.c[o] = r; this.c[o + 1] = g; this.c[o + 2] = b }
  move(from, to) { this.a.copyWithin(to * 16, from * 16, from * 16 + 16); if (this.color) this.c.copyWithin(to * 3, from * 3, from * 3 + 3) }
  dispose() { this.parent.remove(this.mesh); this.mesh.dispose() }
}
export const pop = t => t >= 1 ? 1 : t <= 0 ? 0 : 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2 // grows a little past its size, then settles

// ---------- the pieces. Every panel is drawn standing up: x along it, y up it, z through it, then laid where its type wants it.
const HALF = THICK / 2, WOOD = ['#c98d4e', '#b87c42', '#d69c5c', '#c08548', '#ad7340'], BRICK = ['#b5543c', '#a54a35', '#c4654a', '#b85c46', '#94402f'], PALE = '#ddd3c0'
// edge(y) -> [left, right] of the outline at height y. flat: the walking side is +z and must be level with z = HALF
const square = W => () => [0, W], gable = (W, L) => y => [W / 2 * y / L, W - W / 2 * y / L]
function row(k, c, e, y0, y1, a, b, z0, z1) {
  const w = y => { const q = e(y); return Math.min(b, q[1]) - Math.max(a, q[0]) }; if (w(y0) < .03) return
  if (w(y1) < 0) { let lo = y0, hi = y1; for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; w(m) > 0 ? lo = m : hi = m } y1 = lo } // the outline closes in before the row ends
  const p = e(y0), q = e(y1); k.slab(c, Math.max(a, p[0]), Math.min(b, p[1]), y0, Math.max(a, q[0]), Math.min(b, q[1]), y1, z0, z1)
}
const PANEL = [
  function wood(k, W, L, e, flat, tri) {
    const n = Math.round(L / .42), h = L / n, r = k.rnd
    row(k, '#5a3a20', e, .02, L - .02, 0, W, flat ? -.01 : -.03, flat ? .05 : .03) // dark behind the gaps, so nobody thinks they can see (or shoot) through
    for (let i = 0; i < n; i++) { const c = WOOD[r() * 5 | 0], j = r() * .02, cut = tri || i % 2 ? 0 : W * (.35 + r() * .3), z0 = flat ? 0 : -.062 - j, z1 = flat ? HALF - (i % 2 ? .012 : 0) : .062 + r() * .02
      if (cut) { row(k, c, e, i * h + .018, (i + 1) * h - .018, 0, cut - .015, z0, z1); row(k, WOOD[r() * 5 | 0], e, i * h + .018, (i + 1) * h - .018, cut + .015, W, z0, z1) } else row(k, c, e, i * h + .018, (i + 1) * h - .018, 0, W, z0, z1) }
    const bat = (x, z0, z1) => row(k, '#8f5d31', e, .04, L - .04, x - .1, x + .1, z0, z1)
    if (tri) { bat(W / 2, -HALF, 0); return }
    for (const x of [.34, W - .34]) { bat(x, -HALF, flat ? 0 : -.04); if (!flat) bat(x, .04, HALF); for (let i = 0; i < n; i++) for (const s of flat ? [1] : [-1, 1]) k.box(.055, .055, .012, '#3d3a38', x, (i + .5) * h, s * (HALF + .002), 0, 0, Math.PI / 4) }
    if (!flat) { const a = Math.atan2(L - .5, W - 1); for (const s of [-1, 1]) k.box(Math.hypot(W - 1, L - .5), .17, .035, '#9c6838', W / 2, L / 2, s * .08, 0, 0, a * s) }
  },
  function brick(k, W, L, e, flat, tri) {
    const n = Math.round(L / .4), h = L / n, r = k.rnd, z0 = flat ? -.02 : -.088
    row(k, '#cfc4b0', e, .01, L - .01, 0, W, flat ? -HALF : -.066, flat ? .068 : .066)
    for (let i = 0; i < n; i++) for (let x = i % 2 ? -.4 : 0; x < W; x += .8) row(k, BRICK[r() * 5 | 0], e, i * h + .022, (i + 1) * h - .022, x + .022, x + .778, z0, flat ? HALF - r() * .008 : .088)
    if (flat) { if (!tri) for (const x of [.09, W - .09]) row(k, PALE, e, 0, L, x - .09, x + .09, -HALF, HALF + .004); return }
    for (const x of [.13, W - .13]) row(k, PALE, e, 0, L, x - .13, x + .13, -HALF, HALF); row(k, PALE, e, L - .2, L, .26, W - .26, -HALF, HALF); row(k, '#c9bda7', e, 0, .16, .26, W - .26, -HALF, HALF)
  },
  function steel(k, W, L, e, flat, tri) {
    // ribs run up the sheet
    const P = [], I = [], pitch = .4, prof = [[0, 0], [.1, 0], [.16, 1], [.3, 1], [.36, 0]], lo = flat ? .035 : -.05, hi = flat ? HALF : .05, xs = [], zs = []
    for (let x = 0; x < W - .001; x += pitch) for (const [u, v] of prof) { xs.push(x + u); zs.push(v ? hi : lo) } xs.push(W); zs.push(lo)
    const top = x => tri ? Math.min(x, W - x) * L / (W / 2) : L
    for (let i = 0; i < xs.length - 1; i++) { const a = xs[i], b = xs[i + 1], A = zs[i], B = zs[i + 1]
      const cut = tri && a < W / 2 - .001 && b > W / 2 + .001 ? [[a, W / 2, A, A], [W / 2, b, A, B]] : [[a, b, A, B]]
      for (const [p, q, c, d] of cut) for (const s of [1, -1]) { const o = s * .006, j = P.length / 3; P.push(p, 0, c + o, q, 0, d + o, q, top(q), d + o, p, top(p), c + o); s > 0 ? I.push(j, j + 1, j + 2, j, j + 2, j + 3) : I.push(j, j + 2, j + 1, j, j + 3, j + 2) } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); k.add(g, (x, y, z) => z > (lo + hi) / 2 ? '#b9c8d1' : '#8495a0')
    const F = '#566570', zb = flat ? -HALF : -.095, zt = flat ? .03 : .095
    if (tri) { row(k, F, e, 0, .14, 0, W, zb, HALF); for (const s of [0, 1]) { const f = (y, w) => { const q = e(y); return s ? [q[1] - w, q[1]] : [q[0], q[0] + w] }, a = f(.14, .15), b = f(L, .001); k.slab(F, a[0], a[1], .14, b[0], b[1], L, zb, HALF) } return }
    for (const x of [.07, W - .07]) row(k, F, e, 0, L, x - .07, x + .07, flat ? -HALF : -HALF, HALF)
    for (const y of [.07, L / 2, L - .07]) row(k, F, e, y - .07, y + .07, .14, W - .14, zb, flat ? .03 : zt)
    for (const x of [.07, W - .07]) for (const y of [.07, L * .27, L / 2, L * .73, L - .07]) for (const s of flat ? [1] : [-1, 1]) k.tube(.036, .036, .02, '#dbe4ea', x, y, s * (HALF + .005), Math.PI / 2, 0, 0, 6)
  }]
// origin of every piece: the middle of its foot line (wall) or of its cell (the rest), at piece.y
export function pieceGeo(type, mat) {
  const k = new Kit(null, 11 + mat * 7), put = (X, Y, Z, o) => { const m = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(o); for (const g of k.l) if (!g.laid) { g.applyMatrix4(m); g.laid = true } }, v = (x, y, z) => new THREE.Vector3(x, y, z), D = PANEL[mat]
  if (type === 'wall') { D(k, CELL, H, square(CELL), false); put(v(1, 0, 0), v(0, 1, 0), v(0, 0, 1), v(-CELL / 2, 0, 0)) }
  else if (type === 'floor') { D(k, CELL, CELL, square(CELL), true); put(v(1, 0, 0), v(0, 0, -1), v(0, 1, 0), v(-CELL / 2, 0, CELL / 2)) }
  else if (type === 'ramp') { const L = Math.hypot(CELL, H), up = v(0, H / L, -CELL / L), out = v(0, CELL / L, H / L); D(k, CELL, L, square(CELL), true); put(v(1, 0, 0), up, out, v(-CELL / 2, 0, CELL / 2).addScaledVector(out, -HALF)) }
  else { const h = H / 2, L = Math.hypot(CELL / 2, h), up = v(0, h / L, -CELL / 2 / L), out = v(0, CELL / 2 / L, h / L), o = v(-CELL / 2, 0, CELL / 2).addScaledVector(out, -HALF); for (let i = 0; i < 4; i++) { const R = a => a.clone().applyAxisAngle(THREE.Object3D.DEFAULT_UP, i * Math.PI / 2); D(k, CELL, L, gable(CELL, L), true, true); put(R(v(1, 0, 0)), R(up), R(out), R(o)) } }
  return k.done(type === 'wall' ? .14 : .1)
}
// where a piece stands: fills o {x,y,z,yaw}. Ramps turn clockwise with r, exactly as topAt() climbs
export function stand(p, o) { const w = p.type === 'wall'; o.x = p.cx * CELL + (w && p.r === 3 ? 0 : CELL / 2); o.z = p.cz * CELL + (w && p.r !== 3 ? 0 : CELL / 2); o.y = p.y; o.yaw = w ? (p.r === 3 ? -Math.PI / 2 : 0) : p.type === 'ramp' ? -p.r * Math.PI / 2 : 0; return o }

const POP = .18, CHIPS = 96, at = { x: 0, y: 0, z: 0, yaw: 0 }, ONE = new THREE.Vector3(1, 1, 1)
export class Builds {
  constructor(scene) {
    const g = this.group = new THREE.Group(); g.name = 'royale builds'; scene.add(g); this.by = new Map(); this.live = []; this.t = 0
    const dull = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: 0 }), shiny = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .35 })
    this.geo = MATS.map((_, m) => TYPES.map(t => pieceGeo(t, m)))
    this.sets = MATS.map((_, m) => TYPES.map((t, i) => { const s = new Crowd(g, this.geo[m][i], m === 2 ? shiny : dull, 128, { color: true, shadow: true }); s.rec = []; return s }))
    // the preview: see-through, a little bigger than the real thing so it never flickers against its neighbours
    const grey = g => { const q = new THREE.BufferGeometry(), c = g.attributes.color, a = new Float32Array(c.count * 3); for (let i = 0; i < c.count; i++) a.fill(.25 + Math.sqrt(c.getX(i) * .4 + c.getY(i) * .5 + c.getZ(i) * .1), i * 3, i * 3 + 3); q.setAttribute('position', g.attributes.position); q.setAttribute('normal', g.attributes.normal); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.setIndex(g.index); return q }
    this.pale = this.geo.map(m => m.map(grey)); this.gm = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .55, depthWrite: false }); this.gh = new THREE.Mesh(this.pale[0][0], this.gm); this.gh.visible = false; this.gh.frustumCulled = false; this.gh.renderOrder = 30; g.add(this.gh)
    const k = new Kit(); k.box(1, .16, .07, '#ffffff', 0, 0, 0); this.chips = new Crowd(g, k.done(0), dull, CHIPS, { color: true }); this.chip = Array.from({ length: CHIPS }, () => ({ t: 0, x: 0, y: 0, z: 0, u: 0, v: 0, w: 0, a: 0, b: 0, s: 1 })); this.next = 0; this.flying = 0; this.tint = MATS.map(m => new THREE.Color(m.color))
  }
  add(p) {
    const m = p.mat | 0, i = typeof p.type === 'number' ? p.type : TYPES.indexOf(p.type); if (!this.sets[m]?.[i] || !Number.isFinite(p.cx + p.cz + p.y)) return
    if (this.by.has(p.id)) this.drop(p.id); const s = this.sets[m][i], r = { id: p.id, s, i: s.n, m, x: 0, y: 0, z: 0, yaw: 0, sy: i === 0 && p.r === 3 ? .9985 : 1, t: 0, jolt: 0, hp: p.hp ?? MATS[m].hp, k: .93 + .14 * ((Math.imul(p.cx * 31 + p.cz * 17 + i, 0x9e3779b1) >>> 24) / 255) } // sy: two walls in one corner never share a top face
    p = typeof p.type === 'number' ? { ...p, type: TYPES[i] } : p; stand(p, r); s.room(s.n + 1); s.rec[s.n] = r; s.size(s.n + 1); this.by.set(p.id, r); this.live.push(r); this.write(r, 0); this.paint(r)
  }
  write(r, k) { r.s.put(r.i, r.x, r.y, r.z, r.yaw, k, k * r.sy, k); r.s.mesh.instanceMatrix.needsUpdate = true }
  // tired pieces go dark and sooty
  paint(r) { const f = Math.max(0, Math.min(1, r.hp / MATS[r.m].hp)), k = r.k * (.3 + .7 * f ** .8); r.s.rgb(r.i, k, k * (.93 + .07 * f), k * (.88 + .12 * f)); r.s.mesh.instanceColor.needsUpdate = true }
  hp(id, hp) { const r = this.by.get(id); if (!r || !Number.isFinite(hp)) return; if (hp < r.hp && r.t >= POP && r.jolt <= 0) { r.jolt = .14; this.live.push(r) } r.hp = hp; this.paint(r) }
  drop(id) { const r = this.by.get(id); if (!r) return null; const s = r.s, l = s.n - 1; this.by.delete(id); r.gone = true; if (r.i !== l) { s.move(l, r.i); s.rec[r.i] = s.rec[l]; s.rec[r.i].i = r.i } s.rec.length = l; s.size(l); return r }
  remove(id) { const r = this.drop(id); if (r) this.burst(r) }
  // a few planks (bricks, sheets) thrown out of the hole
  burst(r) { const wall = r.s.geo === this.geo[r.m][0], c = this.tint[r.m], cs = Math.cos(r.yaw), sn = Math.sin(r.yaw); for (let i = 0; i < 9; i++) { const j = this.next = (this.next + 1) % CHIPS, q = this.chip[j], a = (Math.random() - .5) * 3.4, b = wall ? 0 : (Math.random() - .5) * 3.4, k = .75 + Math.random() * .4
      q.x = r.x + a * cs + b * sn; q.z = r.z - a * sn + b * cs; q.y = r.y + Math.random() * (wall ? 2.8 : 1); q.u = (Math.random() - .5) * 5 + sn * 2; q.v = 2 + Math.random() * 4; q.w = (Math.random() - .5) * 5 + cs * 2; q.a = Math.random() * 6; q.b = 4 + Math.random() * 9; q.s = r.m === 1 ? .5 : .6 + Math.random() * .7; q.t = .75; this.chips.rgb(j, c.r * k, c.g * k, c.b * k) } this.flying = .8; if (this.chips.n !== CHIPS) { this.chips.a.fill(0); this.chips.size(CHIPS) } }
  ghost(p, ok = true, mat = 0) { const g = this.gh; if (!p) { g.visible = false; return } const t = typeof p.type === 'number' ? p.type : TYPES.indexOf(p.type); g.geometry = this.pale[mat]?.[t] || this.pale[0][0]; stand(p, at); g.position.set(at.x, at.y, at.z); g.rotation.y = at.yaw; g.scale.setScalar(1.004); this.ok = ok; g.visible = true }
  clear() { for (const m of this.sets) for (const s of m) { s.rec.length = 0; s.size(0) } this.by.clear(); this.live.length = 0; this.gh.visible = false; this.flying = 0; for (const q of this.chip) q.t = 0; this.chips.size(0) }
  update(dt) {
    this.t += dt; const L = this.live, glow = 1 - .7 * U.night.value // the preview shines by itself: dimmer after dark
    for (let i = L.length - 1; i >= 0; i--) { const r = L[i]; let end = r.gone; if (!end) { if (r.t < POP) { r.t += dt; this.write(r, r.t >= POP ? 1 : Math.max(.05, pop(r.t / POP))); end = r.t >= POP } else { r.jolt -= dt; this.write(r, r.jolt > 0 ? 1 + .035 * Math.sin(r.jolt * 90) : 1); end = r.jolt <= 0 } } if (end) { L[i] = L[L.length - 1]; L.pop() } }
    if (this.gh.visible) { const k = (1.5 + .35 * Math.sin(this.t * 6)) * glow; if (this.ok) this.gm.color.setRGB(.06 * k, .42 * k, 1.5 * k); else this.gm.color.setRGB(1.6 * k, .08 * k, .05 * k) }
    if (this.flying > 0) { this.flying -= dt; for (let j = 0; j < CHIPS; j++) { const q = this.chip[j]; if (q.t <= 0) continue; q.t -= dt; q.v -= 15 * dt; q.x += q.u * dt; q.y += q.v * dt; q.z += q.w * dt; q.a += q.b * dt; const s = q.t <= 0 ? 0 : q.s * Math.min(1, q.t * 5); mx.compose(va.set(q.x, q.y, q.z), qu.setFromEuler(eu.set(q.a, q.a * .7, q.a * .4)), vb.copy(ONE).multiplyScalar(s)); this.chips.mat4(j, mx) } if (this.flying <= 0) this.chips.size(0); else this.chips.sent() }
  }
}
