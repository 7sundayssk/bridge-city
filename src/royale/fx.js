// Bridge City Royale: everything that flies, puffs and pops. One instanced mesh per kind of thing (ten draws at the very most), fixed pools, no allocation per frame.
// Puffs are solid little clouds that grow and shrink away: no sorting, no see-through smear, and they read from far on white snow, where glows do not.
import * as THREE from 'three'
import { WEAPONS } from '../../shared/royale.js'
import { Kit, geometry, gooseHead } from './guns.js'
const PI = Math.PI, V = THREE.Vector3, clamp = (v, a, b) => v < a ? a : v > b ? b : v, R = Math.random, rr = (a, b) => a + (b - a) * R()
const ok = p => !!p && Math.abs(p.x ?? p[0]) < 1e5 && Math.abs(p.y ?? p[1]) < 1e5 && Math.abs(p.z ?? p[2]) < 1e5 /* false for NaN too */, X = p => p.x ?? p[0], Y = p => p.y ?? p[1], Z = p => p.z ?? p[2]
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P3 = new V(), S3 = new V(), AX = new V(), COL = new THREE.Color(), UP = new V(0, 1, 0), FW = new V(0, 0, 1)
const rgb = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b] }
const SNOW = rgb('#ffffff'), ICE = rgb('#cfe9ff'), BRICK = rgb('#c4694c'), WOODC = rgb('#d9a35c'), DIRT = rgb('#8d7350'), GREY = rgb('#c9ced2'), SMOKE = rgb('#e6e2da'), DOWN = rgb('#fffaf0'), BROWN = rgb('#8a6a4b'), DARK = rgb('#3a3432'), WATER = rgb('#bfe4f5'), STEEL = rgb('#aebbc4')

// ---- shapes
function cloud() { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, c = new Float32Array(p.count * 3), v = new V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const k = 1 + .12 * Math.sin(v.x * 4.1 + 1) * Math.sin(v.y * 4.7) + .1 * Math.sin(v.z * 5.3 + v.x * 3); v.multiplyScalar(k); p.setXYZ(i, v.x, v.y, v.z); const s = .8 + .2 * clamp(v.y * .7 + .5, 0, 1) + .05 * (k - 1) / .2; c[i * 3] = s; c[i * 3 + 1] = s; c[i * 3 + 2] = Math.min(1.05, s + .03) } g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); { const n = g.attributes.normal, m = new Map(), key = i => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; for (let i = 0; i < p.count; i++) { const k = key(i), a = m.get(k) || m.set(k, new V()).get(k); a.x += n.getX(i); a.y += n.getY(i); a.z += n.getZ(i) } for (let i = 0; i < p.count; i++) { const a = m.get(key(i)); v.copy(a).normalize(); n.setXYZ(i, v.x, v.y, v.z) } } return g }
// bright shapes. Shots and flashes are solid, unlit and coloured like a comic, because added light is invisible against snow and a prairie sky; only rings are added light. L: rows of [z, r, r,g,b] turned round z
function spun(rows, seg, out = { p: [], c: [] }) { for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < seg; i++) { const a = i / seg * 2 * PI, b = (i + 1) / seg * 2 * PI, f = (r, t) => { out.p.push(Math.cos(t) * r[1], Math.sin(t) * r[1], r[0]); out.c.push(r[2], r[3], r[4]) }, r = rows[j], s = rows[j + 1]; f(r, a); f(r, b); f(s, b); f(r, a); f(s, b); f(s, a) } return out }
const glowGeo = o => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3)); return g }
const streak = () => glowGeo(spun([[0, .0, 1.5, .5, .1], [.5, .42, 1.9, .72, .12], [.86, .8, 2.6, 1.25, .22], [.95, 1.25, 3.2, 2.3, .8], [1, .8, 3.8, 3.4, 2.2], [1.015, 0, 3.8, 3.4, 2.2]], 6))
function star() { // a burst forward along +z, seven petals and a hot heart
  const heart = spun([[-.06, 0, 3.6, 3.2, 1.9], [.05, .24, 3.5, 2.9, 1.3], [.3, .2, 3.1, 1.9, .4], [.7, .085, 2.4, .9, .1], [1, 0, 2, .5, .05]], 8)
  const tri = (a, b, c, ca, cb, cc) => { o.p.push(...a, ...b, ...c); o.c.push(...ca, ...cb, ...cc) }, hot = [3.6, 3.1, 1.6], mid = [3, 1.6, .25], no = [2, .5, .05], o = { p: [], c: [] }
  for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * PI, l = i % 2 ? .72 : 1, w = .3, c = Math.cos(a), s = Math.sin(a), p = (r, t, z) => [c * r - s * t, s * r + c * t, z]; tri(p(0, 0, .02), p(.42 * l, w * .55, .1), p(l, 0, .2), hot, mid, no); tri(p(0, 0, .02), p(l, 0, .2), p(.42 * l, -w * .55, .1), hot, no, mid) }
  return glowGeo({ p: o.p.concat(heart.p), c: o.c.concat(heart.c) }) // petals first, the heart is painted over them
}
const ring = () => { const o = { p: [], c: [] }, rows = [[.62, 0], [.84, .9], [.95, 1.6], [1, 0]]; for (let j = 0; j < 3; j++) for (let i = 0; i < 32; i++) { const a = i / 32 * 2 * PI, b = (i + 1) / 32 * 2 * PI, f = (r, t) => { o.p.push(Math.cos(t) * r[0], Math.sin(t) * r[0], 0); o.c.push(r[1], r[1], r[1]) }, r = rows[j], s = rows[j + 1]; f(r, a); f(s, a); f(s, b); f(r, a); f(s, b); f(r, b) } return glowGeo(o) }
function feather() { const rows = [[-.5, .012, 0], [-.3, .02, .01], [-.12, .13, .05], [.12, .17, .07], [.34, .11, .05], [.5, .0, .0]], p = [], c = []; for (let j = 0; j < rows.length - 1; j++) for (const s of [-1, 1]) { const [z0, w0, y0] = rows[j], [z1, w1, y1] = rows[j + 1], q = [[0, y0, z0, .82], [s * w0, y0 + w0 * .35, z0, 1.02], [s * w1, y1 + w1 * .35, z1, 1.02], [0, y1, z1, .82]]; for (const i of s > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) { p.push(q[i][0], q[i][1], q[i][2]); c.push(q[i][3], q[i][3], q[i][3]) } } const g = glowGeo({ p, c }); g.computeVertexNormals(); return g }
function chip() { const k = new Kit(), g = (k.box(1, .42, .62, 0, 0, 0, { metal: 0, a: new THREE.Color(1, 1, 1), b: new THREE.Color(1, 1, 1) }, { b: .0, tw: .7 }), geometry(k.q.m)); return g }
const paint = (a, b = a, fn) => ({ metal: 0, a: new THREE.Color(a), b: new THREE.Color(b), fn })
function goose() { // one honker at full stretch, faces -z
  const k = new Kit(), BODY = paint('#8b6d50', '#efe6d4', (x, y, z) => clamp(-y * 9 - .1 + (z > .22 ? .6 : 0), 0, 1)), BLK = paint('#1d1c1f')
  k.loft([[.4, .035, .05, .014], [.3, .02, .1, .07], [.12, -.012, .15, .135], [-.08, -.012, .145, .135], [-.22, .02, .085, .085], [-.27, .03, .055, .055]], BODY, { pow: 2, seg: 14, sub: 2 }).loft([[.52, .04, .085, .009], [.4, .042, .07, .016], [.32, .035, .05, .03]], BLK, { pow: 2.4, seg: 10, sub: 1 }).loft([[-.2, .02, .075, .075], [-.3, .04, .05, .05], [-.46, .062, .04, .04], [-.56, .068, .04, .042]], BLK, { pow: 2, seg: 12, sub: 2 })
  for (const s of [-1, 1]) k.box(.03, .012, .09, s * .05, -.115, .22, paint('#2e2a28'), { b: .003, r: [-.15, 0, 0] })
  gooseHead(k.under(new THREE.Matrix4().compose(new V(0, .03, -.52), new THREE.Quaternion(), new V(1.45, 1.45, 1.45))), .42); return geometry(k.q.m)
}
function wing() { const k = new Kit(), W = paint('#7d6148', '#38302b', (x, y, z) => clamp((-z - .36) * 5, 0, 1)); k.at(0, 0, 0, 0, -PI / 2).loft([[0, 0, .15, .026], [-.2, .02, .17, .024], [-.42, .025, .14, .016], [-.62, .0, .085, .008], [-.74, -.02, .03, .004]], W, { pow: 2.2, seg: 10, sub: 2, r: .002 }); for (let i = 0; i < 4; i++) k.box(.032, .006, .16, .1 - i * .062, -.018 + i * .002, -.66 + i * .035, paint('#2c2623'), { b: .001, r: [.05, -.32 + i * .2, 0] }); return geometry(k.q.m) } // reaches out along +x

// ---- a pool: numbers in one flat array, F numbers a thing, packed into an instanced mesh every frame. F0 is always the age, F1 the life
class Pool {
  constructor(scene, geo, mat, max, F, order = 0) { this.max = max; this.F = F; this.d = new Float32Array(max * F).fill(0); for (let i = 0; i < max; i++) { this.d[i * F] = 1; this.d[i * F + 1] = 0 } this.next = 0; this.live = 0; const m = this.mesh = new THREE.InstancedMesh(geo, mat, max); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage); m.instanceMatrix.array.fill(0); m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.renderOrder = order; m.count = 1; m.matrixAutoUpdate = false; scene.add(m); this.seen = 3 }
  slot() { const i = this.next; this.next = (i + 1) % this.max; this.live = 1; return i * this.F }
  end(n) { const m = this.mesh; this.live = n; if (n || this.seen > 0) { m.count = Math.max(1, n); if (!n) m.instanceMatrix.array.fill(0, 0, 16); m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.visible = true; if (this.seen > 0) this.seen-- } else m.visible = false } // drawn, empty, for its first frames: shaders are ready before the first shot
}
const glow = (o = {}) => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, ...o })
const FLASH = { rimfire: [.13, .2, 0], pistol: [.24, .3, 0], revolver: [.36, .46, 1], range9: [.24, .36, 0], buzz: [.27, .36, 0], black: [.34, .56, 0], carbine: [.32, .56, 1], lever: [.36, .62, 1], bolt: [.46, .85, 2], pump: [.56, .74, 2], goose: [.62, .9, 2], double: [.66, .8, 3], sawed: [.85, .8, 4], honker: [.3, .3, 6] } // width, length, smoke puffs: the look only, no rules in here
const gun = w => typeof w === 'string' ? w : w && Object.keys(WEAPONS).find(k => WEAPONS[k] === w) || ''
const NUM = 28, GLYPHS = 5

export class Fx {
  constructor(scene, camera) {
    this.scene = scene; this.camera = camera; this.t = 0
    const solid = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, metalness: 0, ...o })
    const bright = side => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side, fog: false }); this.streaks = new Pool(scene, streak(), bright(THREE.FrontSide), 160, 17, 6); this.flashes = new Pool(scene, star(), bright(THREE.DoubleSide), 28, 14, 7); this.rings = new Pool(scene, ring(), glow(), 24, 15, 5)
    this.puffs = new Pool(scene, cloud(), solid({ emissive: '#ffffff', emissiveIntensity: .1 }), 320, 17); this.chips = new Pool(scene, chip(), solid(), 200, 20); this.down = new Pool(scene, feather(), solid({ side: THREE.DoubleSide }), 220, 20)
    this.birds = Array.from({ length: 6 }, () => ({ pos: new V(), vel: new V(), done: true, age: 0, on: false, honk: 0, trail: 0 })); this.bird = 0
    this.geese = new Pool(scene, goose(), solid(), 6, 2); this.wings = new Pool(scene, wing(), solid({ side: THREE.DoubleSide }), 12, 2); for (const p of [this.geese, this.wings]) p.mesh.instanceColor.array.fill(1)
    // floating numbers and words: one mesh of quads over one picture of all the glyphs
    const g = new THREE.BufferGeometry(), n = NUM * GLYPHS, a = (k, s) => { const b = new THREE.BufferAttribute(new Float32Array(n * 4 * s), s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b.array }, idx = new Uint16Array(n * 6); this.np = a('position', 3); this.nu = a('uv', 2); this.nc = a('color', 4)
    for (let i = 0; i < n; i++) idx.set([0, 1, 2, 0, 2, 3].map(v => v + i * 4), i * 6); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setDrawRange(0, 6)
    const m = this.numbers = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: atlas(), vertexColors: true, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false })); m.frustumCulled = false; m.renderOrder = 30; m.matrixAutoUpdate = false; scene.add(m); this.nseen = 3
    this.nums = Array.from({ length: NUM }, () => ({ age: 9, life: 1, x: 0, y: 0, z: 0, vx: 0, kind: 0, n: 0, len: 0, d: new Uint8Array(4), big: 1 })); this.num = 0
  }
  // ---- raw makers
  puffAt(x, y, z, vx, vy, vz, size, life, c, { drag = 3.2, rise = .5, start = .35, tone = 1 } = O) { const d = this.puffs.d, i = this.puffs.slot(), t = tone * rr(.93, 1.05); d[i] = 0; d[i + 1] = life * rr(.85, 1.2); d[i + 2] = x; d[i + 3] = y; d[i + 4] = z; d[i + 5] = vx; d[i + 6] = vy; d[i + 7] = vz; d[i + 8] = size * start; d[i + 9] = size * rr(.8, 1.2); d[i + 10] = c[0] * t; d[i + 11] = c[1] * t; d[i + 12] = c[2] * t; d[i + 13] = drag; d[i + 14] = rise; d[i + 15] = R() * 6.28; d[i + 16] = rr(-1, 1) }
  bit(pool, x, y, z, vx, vy, vz, size, life, c, grav, drag) { const d = pool.d, i = pool.slot(), t = rr(.8, 1.12); d[i] = 0; d[i + 1] = life * rr(.8, 1.25); d[i + 2] = x; d[i + 3] = y; d[i + 4] = z; d[i + 5] = vx; d[i + 6] = vy; d[i + 7] = vz; d[i + 8] = size * rr(.7, 1.3); d[i + 9] = c[0] * t; d[i + 10] = c[1] * t; d[i + 11] = c[2] * t; d[i + 12] = grav; d[i + 13] = drag; AX.set(R() - .5, R() - .5, R() - .5).normalize(); d[i + 14] = AX.x; d[i + 15] = AX.y; d[i + 16] = AX.z; d[i + 17] = R() * 6.28; d[i + 18] = rr(-14, 14); d[i + 19] = R() * 6.28 }
  spark(x, y, z, vx, vy, vz, len, width, life, r, g, b, grav = 9) { const d = this.streaks.d, i = this.streaks.slot(); d[i] = 0; d[i + 1] = life * rr(.7, 1.2); d[i + 2] = x; d[i + 3] = y; d[i + 4] = z; d[i + 5] = vx; d[i + 6] = vy; d[i + 7] = vz; d[i + 8] = 0; d[i + 9] = len; d[i + 10] = width; d[i + 11] = r; d[i + 12] = g; d[i + 13] = b; d[i + 14] = grav; d[i + 15] = 0; d[i + 16] = 0 }
  ringAt(x, y, z, nx, ny, nz, r0, r1, life, r, g, b) { const d = this.rings.d, i = this.rings.slot(); d[i] = 0; d[i + 1] = life; d[i + 2] = x; d[i + 3] = y; d[i + 4] = z; AX.set(nx, ny, nz); if (AX.lengthSq() < 1e-6) AX.copy(UP); Q.setFromUnitVectors(FW, AX.normalize()); d[i + 5] = Q.x; d[i + 6] = Q.y; d[i + 7] = Q.z; d[i + 8] = Q.w; d[i + 9] = r0; d[i + 10] = r1; d[i + 11] = r; d[i + 12] = g; d[i + 13] = b }
  // ---- what the game calls. Points are {x,y,z} or [x,y,z]; w is a weapon key (or its entry)
  tracer(o, to, w) {
    if (!ok(o) || !ok(to)) return; const k = gun(w), dx = X(to) - X(o), dy = Y(to) - Y(o), dz = Z(to) - Z(o), L = Math.hypot(dx, dy, dz); if (L < .6 || L > 2000) return
    const d = this.streaks.d, i = this.streaks.slot(), sp = k === 'bolt' ? 420 : 270, pel = !!WEAPONS[k]?.pellets, W = pel ? .55 : k === 'rimfire' || k === 'buzz' ? .7 : k === 'bolt' ? 1.5 : 1
    d[i] = 0; d[i + 1] = L / sp + .05; d[i + 2] = X(o); d[i + 3] = Y(o); d[i + 4] = Z(o); d[i + 5] = dx / L * sp; d[i + 6] = dy / L * sp; d[i + 7] = dz / L * sp; d[i + 8] = L; d[i + 9] = k === 'bolt' ? 26 : pel ? 5 : 12; d[i + 10] = W
    d[i + 11] = 1; d[i + 12] = k === 'buzz' ? 1.25 : 1; d[i + 13] = k === 'bolt' ? 1.6 : k === 'buzz' ? .35 : 1; d[i + 14] = 0; d[i + 15] = 1; d[i + 16] = 0
  }
  flash(pos, dir, w) {
    if (!ok(pos) || !ok(dir)) return; const k = gun(w), f = FLASH[k] || FLASH.pistol, x = X(pos), y = Y(pos), z = Z(pos); AX.set(X(dir), Y(dir), Z(dir)); if (AX.lengthSq() < 1e-6) return; AX.normalize(); const ax = AX.x, ay = AX.y, az = AX.z
    const near = clamp(Math.hypot(x - this.camera.position.x, y - this.camera.position.y, z - this.camera.position.z) / 2.4, .15, 1), d = this.flashes.d, i = this.flashes.slot(), v = rr(.85, 1.2) // at arm's length a full-size flash would blind you
    d[i] = 0; d[i + 1] = k === 'bolt' || f[2] > 1 ? .085 : .06; d[i + 2] = x; d[i + 3] = y; d[i + 4] = z; Q.setFromUnitVectors(FW, AX); d[i + 5] = Q.x; d[i + 6] = Q.y; d[i + 7] = Q.z; d[i + 8] = Q.w; d[i + 9] = f[0] * v * near; d[i + 10] = f[1] * v * near; d[i + 11] = R() * 6.28; d[i + 12] = k === 'goose' ? 1 : 0; d[i + 13] = 0
    for (let j = 0; j < f[2]; j++) { const s = rr(1.2, 4.4) * near; this.puffAt(x + ax * .12 * near, y + ay * .12 * near, z + az * .12 * near, ax * s + rr(-.5, .5) * near, ay * s + rr(-.2, .6) * near, az * s + rr(-.5, .5) * near, .15 * near * rr(.7, 1.3), .5, SMOKE) }
    if (k === 'honker') { this.ringAt(x, y, z, ax, ay, az, .1 * near, .75 * near, .28, 1.1, 1, .8); for (let j = 0; j < 7; j++) { const s = rr(2, 6) * near; this.bit(this.down, x, y, z, ax * s + rr(-1.4, 1.4) * near, ay * s + rr(-.4, 1.4) * near, az * s + rr(-1.4, 1.4) * near, .15 * Math.max(near, .3), 1.4, j % 3 ? DOWN : BROWN, 1.6, 2.4) } }
  }
  // kind: what Arena.trace says ('building' 'ground' 'water' 'build'), a material (0|1|2, 'wood' 'brick' 'steel'), 'snow' 'dirt' or 'body'
  impact(p, n, kind) {
    if (!ok(p)) return; const x = X(p), y = Y(p), z = Z(p), flat = !ok(n), nx = flat ? 0 : clamp(X(n), -1, 1), ny = flat ? 1 : clamp(Y(n), -1, 1), nz = flat ? 0 : clamp(Z(n), -1, 1), k = kind === 'building' || kind === 1 ? 'brick' : kind === 'build' || kind === 0 ? 'wood' : kind === 2 ? 'steel' : kind === 'ground' ? 'snow' : kind || 'snow'
    const out = (s, j) => { P3.set(nx * s + rr(-j, j), ny * s + rr(-j, j) + .4, nz * s + rr(-j, j)); return P3 }
    if (k === 'steel') { for (let i = 0; i < 11; i++) { const v = out(rr(3, 8), 4.5); this.spark(x, y, z, v.x, v.y, v.z, .42, .026, .34, 1, 1, 1) } const v = out(.6, .2); this.puffAt(x, y, z, v.x, v.y, v.z, .1, .35, STEEL); this.ringAt(x + nx * .03, y + ny * .03, z + nz * .03, nx, ny, nz, .04, .3, .14, 1.3, .9, .4); return }
    if (k === 'water') { for (let i = 0; i < 7; i++) this.puffAt(x + rr(-.1, .1), y, z + rr(-.1, .1), rr(-.9, .9), rr(2, 6), rr(-.6, .6), .11, .55, WATER, SPLASH); for (let i = 0; i < 6; i++) this.bit(this.chips, x, y, z, rr(-1.6, 1.6), rr(2, 5), rr(-1.6, 1.6), .045, .7, WATER, 11, .4); this.ringAt(x, y + .03, z, 0, 1, 0, .1, 1.1, .6, .5, .6, .7); return }
    if (k === 'body') { for (let i = 0; i < 5; i++) { const v = out(rr(.9, 3.4), 1.9); this.puffAt(x, y, z, v.x, v.y, v.z, .12, .42, i % 2 ? ICE : SNOW) } for (let i = 0; i < 4; i++) { const v = out(rr(1, 2.4), 1.4); this.bit(this.down, x, y, z, v.x, v.y, v.z, .12, .9, DOWN, 2, 2) } return } // stuffing from the parka, never blood
    const c = k === 'brick' ? BRICK : k === 'wood' ? WOODC : k === 'dirt' ? DIRT : SNOW, puffs = k === 'wood' ? 3 : 7, bits = k === 'snow' ? 7 : k === 'wood' ? 10 : 9
    for (let i = 0; i < puffs; i++) { const v = out(rr(1.4, 5), 2.1); this.puffAt(x + nx * .05, y + ny * .05, z + nz * .05, v.x, v.y, v.z, k === 'wood' ? .09 : rr(.08, .17), .5, c, DUST) }
    for (let i = 0; i < bits; i++) { const v = out(rr(2, 5.4), 2.4); this.bit(this.chips, x, y, z, v.x, v.y, v.z, k === 'wood' ? .11 : .06, .8, c, 11, .5) }
  }
  boom(p) { // the goose has landed
    if (!ok(p)) return; const x = X(p), y = Y(p), z = Z(p), d = this.flashes.d, dist = Math.hypot(x - this.camera.position.x, y - this.camera.position.y, z - this.camera.position.z)
    for (let j = 0; j < 2; j++) { const i = this.flashes.slot(); d[i] = 0; d[i + 1] = .16; d[i + 2] = x; d[i + 3] = y; d[i + 4] = z; AX.set(rr(-.4, .4), j ? -1 : 1, rr(-.4, .4)).normalize(); Q.setFromUnitVectors(FW, AX); d[i + 5] = Q.x; d[i + 6] = Q.y; d[i + 7] = Q.z; d[i + 8] = Q.w; d[i + 9] = 3.1; d[i + 10] = 2.4; d[i + 11] = R() * 6; d[i + 12] = 1; d[i + 13] = 0 }
    for (let i = 0; i < 24; i++) { const a = R() * 6.28, e = rr(-.1, 1), s = rr(5, 18), c = Math.sqrt(1 - e * e); this.puffAt(x, y + .2, z, Math.cos(a) * c * s, e * s, Math.sin(a) * c * s, rr(.3, .8), rr(.6, 1), i % 4 ? SNOW : ICE, BIG) }
    for (let i = 0; i < 84; i++) { const a = R() * 6.28, e = rr(-.05, 1), s = rr(5, 21), c = Math.sqrt(1 - e * e); this.bit(this.down, x, y + .3, z, Math.cos(a) * c * s, e * s, Math.sin(a) * c * s, rr(.34, .72), rr(1.8, 3.2), i % 6 === 0 ? DARK : i % 5 < 2 ? BROWN : DOWN, 2.3, 2.5) }
    for (let i = 0; i < 14; i++) { const a = R() * 6.28, s = rr(8, 17); this.spark(x, y + .2, z, Math.cos(a) * s, rr(2, 12), Math.sin(a) * s, 1.2, .06, .4, 1, 1, 1) }
    this.ringAt(x, y + .15, z, 0, 1, 0, .5, 5.5, .38, 1.5, 1.05, .55); AX.set(this.camera.position.x - x, this.camera.position.y - y, this.camera.position.z - z); this.ringAt(x, y + .4, z, AX.x, AX.y, AX.z, .3, 3.6, .26, 1.3, 1.2, 1); this.word(x, y + 1.2, z, 1.6, dist)
  }
  puff(p, size = 1, color) { // the double jump: a ring of snow kicked out from under the boots
    if (!ok(p)) return; size = clamp(+size || 1, .05, 8); let c = SNOW; if (color) try { COL.set(color); c = TMP; c[0] = COL.r; c[1] = COL.g; c[2] = COL.b } catch { c = SNOW }
    const x = X(p), y = Y(p), z = Z(p); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI + rr(-.1, .1), s = rr(3.6, 4.6) * size; this.puffAt(x + Math.cos(a) * .2 * size, y + .06, z + Math.sin(a) * .2 * size, Math.cos(a) * s, rr(-.5, .3) * size, Math.sin(a) * s, .22 * size, .42, i % 3 ? c : ICE, RINGP) }
    for (let i = 0; i < 4; i++) this.puffAt(x, y, z, rr(-.6, .6) * size, rr(-2.6, -1) * size, rr(-.6, .6) * size, .2 * size, .35, c); this.ringAt(x, y + .04, z, 0, 1, 0, .25 * size, 1.35 * size, .3, .55, .8, 1.1)
  }
  pop(p) { // a beaten player: gone in a burst of snow
    if (!ok(p)) return; const x = X(p), y = Y(p) + .95, z = Z(p)
    for (let i = 0; i < 34; i++) { const a = R() * 6.28, e = rr(-.45, 1), c = Math.sqrt(1 - e * e), s = rr(2.5, 9.5); this.puffAt(x + Math.cos(a) * .15, y + rr(-.7, .7), z + Math.sin(a) * .15, Math.cos(a) * c * s, e * s + .6, Math.sin(a) * c * s, rr(.16, .42), rr(.55, .95), i % 3 ? SNOW : ICE, BIG) }
    for (let i = 0; i < 26; i++) { const a = R() * 6.28, s = rr(2.5, 8); this.bit(this.chips, x, y + rr(-.5, .6), z, Math.cos(a) * s, rr(2, 8), Math.sin(a) * s, rr(.08, .17), 1.1, i % 2 ? ICE : SNOW, 12, .4) }
    this.ringAt(x, y - .85, z, 0, 1, 0, .3, 2.6, .4, .6, .85, 1.2); AX.set(this.camera.position.x - x, this.camera.position.y - y, this.camera.position.z - z); this.ringAt(x, y, z, AX.x, AX.y, AX.z, .2, 1.7, .24, .8, 1, 1.3)
  }
  goose(o, d) { // a flying shell: moves by the launcher's own speed and drop. Set done = true where it bursts; it gives up by itself after 9 s
    const g = this.birds[this.bird]; this.bird = (this.bird + 1) % this.birds.length; const s = WEAPONS.honker.shell; g.done = !ok(o) || !ok(d); g.on = !g.done; g.age = 0; g.honk = .35; g.trail = 0; if (g.done) return g
    g.pos.set(X(o), Y(o), Z(o)); g.vel.set(X(d), Y(d), Z(d)); if (g.vel.lengthSq() < 1e-6) g.vel.set(0, 0, -1); g.vel.normalize().multiplyScalar(s.speed); return g
  }
  number(p, n, head, shield) { if (!ok(p) || !Number.isFinite(+n)) return; this.text(X(p), Y(p), Z(p), clamp(Math.round(+n), 0, 9999), head ? 1 : shield ? 2 : 0, head ? 1.35 : 1) }
  word(x, y, z, big = 1) { this.text(x, y, z, -1, 3, big) }
  text(x, y, z, n, kind, big) { const q = this.nums[this.num]; this.num = (this.num + 1) % NUM; q.age = 0; q.life = kind === 3 ? 1 : .95; q.x = x + (kind === 3 ? 0 : rr(-.12, .12)); q.y = y; q.z = z; q.vx = kind === 3 ? 0 : (this.num & 1 ? 1 : -1) * rr(.25, .7); q.kind = kind; q.n = n; q.big = big; q.len = 0; if (n < 0) { q.len = 1; return } do { q.d[q.len++] = n % 10; n = n / 10 | 0 } while (n && q.len < 4) }
  swoosh(p) { if (!ok(p)) return; const x = X(p), y = Y(p), z = Z(p), c = this.camera.position; AX.set(c.x - x, c.y - y, c.z - z).normalize(); const nx = AX.x * .5 + rr(-.2, .2), nz = AX.z * .5 + rr(-.2, .2); this.ringAt(x, y, z, nx, 1, nz, .5, 1.15, .16, .7, .85, 1); for (let i = 0; i < 3; i++) this.puffAt(x + rr(-.3, .3), y + rr(-.1, .1), z + rr(-.3, .3), rr(-1, 1), rr(-.2, .5), rr(-1, 1), .09, .28, SNOW) }

  // ---- every frame
  update(dt) {
    dt = clamp(dt || 0, 0, .05); this.t += dt; const cam = this.camera, cx = cam.position.x, cy = cam.position.y, cz = cam.position.z, zoom = Math.tan((cam.fov || 74) * PI / 360) / .7536
    this.fly(dt)
    { const P = this.streaks, d = P.d, m = P.mesh.instanceMatrix.array, c = P.mesh.instanceColor.array; let n = 0; if (P.live) for (let i = 0; i < d.length; i += 17) { if (d[i] >= d[i + 1]) continue; const vx = d[i + 5], vy = d[i + 6], vz = d[i + 7], sp = Math.hypot(vx, vy, vz) || 1; let hx, hy, hz, l, f = 1
        if (d[i + 15]) { const s = sp * (d[i] + .012), L = d[i + 8], h = Math.min(s, L), t = Math.max(0, Math.min(s - d[i + 9], L)); l = h - t; hx = d[i + 2] + vx / sp * h; hy = d[i + 3] + vy / sp * h; hz = d[i + 4] + vz / sp * h } // a tracer: the head runs ahead, the tail follows it into the target
        else { d[i + 6] -= d[i + 14] * dt; d[i + 2] += vx * dt; d[i + 3] += vy * dt; d[i + 4] += vz * dt; hx = d[i + 2]; hy = d[i + 3]; hz = d[i + 4]; f = 1 - d[i] / d[i + 1]; l = d[i + 9] * f }
        d[i] += dt; if (l < .02) continue; const q = Math.hypot(hx - cx, hy - cy, hz - cz), w = d[i + 15] ? Math.max(Math.min(.03, q * .0045), q * .0019 * zoom) * d[i + 10] : Math.max(d[i + 10], q * .0011 * zoom) * f; AX.set(vx / sp, vy / sp, vz / sp); Q.setFromUnitVectors(FW, AX); M.compose(P3.set(hx - AX.x * l, hy - AX.y * l, hz - AX.z * l), Q, S3.set(w, w, l)); M.toArray(m, n * 16); c[n * 3] = d[i + 11]; c[n * 3 + 1] = d[i + 12]; c[n * 3 + 2] = d[i + 13]; n++ } P.end(n) }
    { const P = this.flashes, d = P.d, m = P.mesh.instanceMatrix.array, c = P.mesh.instanceColor.array; let n = 0; if (P.live) for (let i = 0; i < d.length; i += 14) { if (d[i] >= d[i + 1]) continue; const u = d[i] / d[i + 1], s = u < .35 ? .75 + .8 * u : 1.03 * (1 - ((u - .35) / .65) ** 2 * .75), f = 1; d[i] += dt; Q.set(d[i + 5], d[i + 6], d[i + 7], d[i + 8]); M.compose(P3.set(d[i + 2], d[i + 3], d[i + 4]), Q.multiply(QR.setFromAxisAngle(FW, d[i + 11])), S3.set(d[i + 9] * s, d[i + 9] * s, d[i + 10] * s)); M.toArray(m, n * 16); c[n * 3] = f; c[n * 3 + 1] = f * (d[i + 12] ? .72 : 1); c[n * 3 + 2] = f * (d[i + 12] ? .4 : 1); n++ } P.end(n) }
    { const P = this.rings, d = P.d, m = P.mesh.instanceMatrix.array, c = P.mesh.instanceColor.array; let n = 0; if (P.live) for (let i = 0; i < d.length; i += 15) { if (d[i] >= d[i + 1]) continue; const u = d[i] / d[i + 1], s = d[i + 9] + (d[i + 10] - d[i + 9]) * (1 - (1 - u) * (1 - u)), f = (1 - u) * (1 - u * .4); d[i] += dt; Q.set(d[i + 5], d[i + 6], d[i + 7], d[i + 8]); M.compose(P3.set(d[i + 2], d[i + 3], d[i + 4]), Q, S3.set(s, s, s)); M.toArray(m, n * 16); c[n * 3] = d[i + 11] * f; c[n * 3 + 1] = d[i + 12] * f; c[n * 3 + 2] = d[i + 13] * f; n++ } P.end(n) }
    { const P = this.puffs, d = P.d, m = P.mesh.instanceMatrix.array, c = P.mesh.instanceColor.array; let n = 0; if (P.live) for (let i = 0; i < d.length; i += 17) { if (d[i] >= d[i + 1]) continue; d[i] += dt; const u = Math.min(1, d[i] / d[i + 1]), k = Math.exp(-d[i + 13] * dt); d[i + 5] *= k; d[i + 6] = d[i + 6] * k + d[i + 14] * dt; d[i + 7] *= k; d[i + 2] += d[i + 5] * dt; d[i + 3] += d[i + 6] * dt; d[i + 4] += d[i + 7] * dt
        const g = 1 - (1 - Math.min(1, u * 3)) ** 2, e = u < .4 ? 1 : 1 - ((u - .4) / .6) ** 1.6, s = (d[i + 8] + (d[i + 9] - d[i + 8]) * g) * e; if (s < .003) continue; const a = d[i + 15] + d[i + 16] * d[i]; AX.set(.3, .9, .3).normalize(); M.compose(P3.set(d[i + 2], d[i + 3], d[i + 4]), Q.setFromAxisAngle(AX, a), S3.set(s, s * .92, s)); M.toArray(m, n * 16); c[n * 3] = d[i + 10]; c[n * 3 + 1] = d[i + 11]; c[n * 3 + 2] = d[i + 12]; n++ } P.end(n) }
    this.bits(this.chips, dt, false); this.bits(this.down, dt, true); this.digits(dt, zoom)
  }
  bits(P, dt, soft) { const d = P.d, m = P.mesh.instanceMatrix.array, c = P.mesh.instanceColor.array; let n = 0; if (P.live) for (let i = 0; i < d.length; i += 20) { if (d[i] >= d[i + 1]) continue; d[i] += dt; const u = Math.min(1, d[i] / d[i + 1]), k = Math.exp(-d[i + 13] * dt); d[i + 5] *= k; d[i + 6] = d[i + 6] * k - d[i + 12] * dt; d[i + 7] *= k; const w = soft ? Math.sin(d[i] * 4.2 + d[i + 19]) * Math.min(1, d[i] * 1.5) : 0; d[i + 2] += (d[i + 5] + w * .8) * dt; d[i + 3] += d[i + 6] * dt; d[i + 4] += (d[i + 7] + w * .35) * dt; d[i + 17] += d[i + 18] * dt * (soft ? .28 * (1.2 - u) : 1)
        const s = d[i + 8] * (u > .75 ? (1 - u) * 4 : 1); if (s < .002) continue; AX.set(d[i + 14], d[i + 15], d[i + 16]); M.compose(P3.set(d[i + 2], d[i + 3], d[i + 4]), Q.setFromAxisAngle(AX, d[i + 17]), S3.set(s, s, s)); M.toArray(m, n * 16); c[n * 3] = d[i + 9]; c[n * 3 + 1] = d[i + 10]; c[n * 3 + 2] = d[i + 11]; n++ } P.end(n) }
  fly(dt) {
    const s = WEAPONS.honker.shell, gm = this.geese.mesh.instanceMatrix.array, wm = this.wings.mesh.instanceMatrix.array; let n = 0
    for (const g of this.birds) { if (!g.on) continue; if (g.done || g.age > 9) { g.on = false; g.done = true; continue }
      g.age += dt; g.vel.y -= s.gravity * dt; g.pos.addScaledVector(g.vel, dt); if ((g.honk -= dt) < 0) { g.honk = .55; this.word(g.pos.x, g.pos.y + .55, g.pos.z, .75) } if ((g.trail -= dt) < 0) { g.trail = .07; this.bit(this.down, g.pos.x, g.pos.y, g.pos.z, g.vel.x * .15 + rr(-.6, .6), g.vel.y * .15, g.vel.z * .15 + rr(-.6, .6), .18, 1.1, n & 1 ? BROWN : DOWN, 1.6, 2) }
      const h = Math.hypot(g.vel.x, g.vel.z), big = 1.25 + .12 * Math.sin(g.age * 40) * Math.max(0, 1 - g.age * 4); E.set(Math.atan2(g.vel.y, h) * .8, Math.atan2(-g.vel.x, -g.vel.z), Math.sin(g.age * 7) * .22, 'YXZ'); Q.setFromEuler(E); M.compose(g.pos, Q, S3.set(big, big, big)); M.toArray(gm, n * 16)
      const f = Math.sin(g.age * 27) * .75 + .15; for (let i = 0; i < 2; i++) { MW.makeRotationFromEuler(E.set(0, i ? PI : 0, f, 'YXZ')); MW.setPosition(i ? -.09 : .09, .07, -.02); MW.premultiply(M); MW.toArray(wm, (n * 2 + i) * 16) } n++ }
    this.geese.end(n); this.wings.end(n * 2)
  }
  digits(dt, zoom) {
    const cam = this.camera, e = cam.matrixWorld.elements, rx = e[0], ry = e[1], rz = e[2], ux = e[4], uy = e[5], uz = e[6], p = this.np, uvs = this.nu, c = this.nc; let n = 0
    for (const q of this.nums) { if (q.age >= q.life) continue; q.age += dt; const u = Math.min(1, q.age / q.life), dist = Math.hypot(q.x - e[12], q.y - e[13], q.z - e[14]), pop = q.age < .09 ? .5 + q.age / .09 * .85 : 1 + .35 * Math.max(0, 1 - (q.age - .09) / .12), h = Math.max(.2, dist * .062 * zoom) * q.big * pop * (u > .8 ? 1 - (u - .8) * 1.5 : 1), lift = (1 - (1 - u) ** 2.2) * h * 1.7, al = u > .72 ? (1 - u) / .28 : 1, side = q.vx * u * h * 1.6, w = q.kind === 3 ? h * 3 : h * .62
      const bx = q.x + rx * side + ux * lift, by = q.y + ry * side + uy * lift, bz = q.z + rz * side + uz * lift
      for (let j = 0; j < q.len; j++) { const o = q.kind === 3 ? 0 : (q.len / 2 - j - .5) * w * .98, hw = q.kind === 3 ? w / 2 : w * .6, hh = h * .58, k = n * 12, t = n * 8, a = n * 16, v1 = 1 - q.kind * .25, v0 = v1 - .25, u0 = q.kind === 3 ? 0 : q.d[j] / 10, u1 = q.kind === 3 ? .5 : u0 + .1
        for (let i = 0; i < 4; i++) { const sx = i === 1 || i === 2 ? 1 : -1, sy = i > 1 ? 1 : -1, X = o + sx * hw, Y = sy * hh; p[k + i * 3] = bx + rx * X + ux * Y; p[k + i * 3 + 1] = by + ry * X + uy * Y; p[k + i * 3 + 2] = bz + rz * X + uz * Y; uvs[t + i * 2] = sx > 0 ? u1 : u0; uvs[t + i * 2 + 1] = sy > 0 ? v1 : v0; c[a + i * 4] = c[a + i * 4 + 1] = c[a + i * 4 + 2] = 1.7; c[a + i * 4 + 3] = al } n++ } }
    const g = this.numbers.geometry; if (this.nseen > 0) this.nseen--; this.numbers.visible = n > 0 || this.nseen > 0; if (!n && this.nseen > 0) p.fill(0, 0, 12); if (this.numbers.visible) { g.setDrawRange(0, Math.max(1, n) * 6); for (const k of ['position', 'uv', 'color']) g.attributes[k].needsUpdate = true }
  }
  clear() { for (const P of [this.streaks, this.flashes, this.rings, this.puffs, this.chips, this.down]) for (let i = 0; i < P.d.length; i += P.F) P.d[i] = P.d[i + 1]; for (const q of this.nums) q.age = 9; for (const g of this.birds) g.done = true }
  dispose() { for (const P of [this.streaks, this.flashes, this.rings, this.puffs, this.chips, this.down, this.geese, this.wings]) { this.scene.remove(P.mesh); P.mesh.geometry.dispose(); P.mesh.material.dispose(); P.mesh.dispose() } this.scene.remove(this.numbers); this.numbers.geometry.dispose(); this.numbers.material.map?.dispose(); this.numbers.material.dispose() }
}
const O = {}, SPLASH = { drag: 1.6, rise: -9 }, DUST = { drag: 5, rise: .4, tone: 1.12 }, BIG = { drag: 4.2, rise: .9, start: .5 }, RINGP = { drag: 5, rise: .5, start: .6 }, TMP = [1, 1, 1], QR = new THREE.Quaternion(), E = new THREE.Euler(), MW = new THREE.Matrix4()
// ten digits in white, yellow and blue, and one word
function atlas() {
  if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = 1000; c.height = 640; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'
  const put = (s, x, y, size, top, low, rim) => { g.font = `900 ${size}px "Arial Black", Impact, system-ui, sans-serif`; g.lineWidth = size * .2; g.strokeStyle = rim; g.strokeText(s, x, y + 5); g.strokeText(s, x, y); const l = g.createLinearGradient(0, y - size * .4, 0, y + size * .4); l.addColorStop(.25, top); l.addColorStop(.8, low); g.fillStyle = l; g.fillText(s, x, y) }
  for (const [r, top, low, rim] of [[0, '#ffffff', '#dfe8ee', '#1c2733'], [1, '#fff27a', '#ffb400', '#5a2a00'], [2, '#c9f1ff', '#3fb2ff', '#0b2f5c']]) for (let i = 0; i < 10; i++) put(String(i), i * 100 + 50, r * 160 + 82, 106, top, low, rim)
  put('HONK!', 250, 562, 118, '#fff6c8', '#ff9d1e', '#4a1d00'); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t
}
