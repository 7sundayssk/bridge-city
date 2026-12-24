// Everything on the map that is not a player, a gun in the hand or a bullet: loot on the ground, chests, the range and office stands, the crop duster, the bunnyhug glider and the Blizzard.
// Toy shapes, painted corner by corner, instanced. Only stock materials. Nothing here is made or thrown away per frame: things are built when they arrive and moved with plain numbers.
import * as THREE from 'three'
import { WEAPONS, ITEMS, AMMO, MATS, RARITY, LICENCES, OFFICE, RANGE, mulberry } from '../../shared/royale.js'
import * as Guns from './guns.js'
import { viewportLinearDepth, cameraNear, cameraFar, positionView, materialOpacity, exp as expN, length as lengthN } from 'three/tsl'
import { U } from '../g2/env.js'
import { Kit, Crowd, pop } from './builds.js'
const { sin, cos, min, max, hypot, exp, PI, abs } = Math, TAU = PI * 2, ss = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v) }
const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Color()
const place = (m, x, y, z, rx, ry, rz, sx = 1, sy = sx, sz = sx) => m.compose(A.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), B.set(sx, sy, sz))
// the city runs from noon to starlight on one exposure, so anything that glows by itself must dim with the sky: sky = a white cloud's brightness, glow = a lamp that reads as bright
export const light = { sky: 1, glow: 1.5 }
const eye = new THREE.Vector3(0, 2, 0)
const look = camera => { const n = U.night.value; light.sky = exp(-2.1 * n); light.glow = 1.55 - 1.05 * n; if (camera) eye.setFromMatrixPosition(camera.matrixWorld) }
const lit = ({ bright = 1.3, ...o } = {}) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: 0, ...o }); m.color.setScalar(bright); return m } // toys are painted brighter than the street they stand on

// ---------- small pictures made of numbers (they also load in Node)
function picture(w, h, f, wrap = THREE.ClampToEdgeWrapping) { const d = new Uint8Array(w * h * 4), o = [1, 1, 1, 1]; for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++) { f((k + .5) / w, (j + .5) / h, o); for (let c = 0; c < 4; c++) d[i++] = max(0, min(1, o[c])) * 255 } const t = new THREE.DataTexture(d, w, h); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.wrapS = wrap; t.wrapT = wrap; t.anisotropy = 4; t.needsUpdate = true; return t }
// soft noise that tiles: cx by cy cells, a few octaves, about 0..1
function noise(cx, cy, oct, seed) {
  const r = mulberry(seed), G = []; for (let o = 0; o < oct; o++) G.push(Float32Array.from({ length: (cx << o) * (cy << o) }, r))
  return (u, v) => { let s = 0, a = .5, t = 0; for (let o = 0; o < oct; o++) { const w = cx << o, h = cy << o, x = (u - Math.floor(u)) * w, y = (v - Math.floor(v)) * h, i = x | 0, j = y | 0; let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const q = G[o], i1 = (i + 1) % w, j0 = j % h * w, j1 = (j + 1) % h * w; s += a * ((q[i % w + j0] * (1 - f) + q[i1 + j0] * f) * (1 - g) + (q[i % w + j1] * (1 - f) + q[i1 + j1] * f) * g); t += a; a *= .5 } return s / t }
}

// ---------- the glow under and over loot: a soft disc with a ring, and a card of light that turns to the eye. One picture, one draw call for all of them
let _glowTex, _glowGeo
const glowTex = () => _glowTex ??= picture(256, 128, (u, v, o) => { if (u < .5) { const r = hypot(u * 4 - 1, v * 2 - 1); o[3] = r >= 1 ? 0 : (.62 * (1 - r * r) + .75 * exp(-(((r - .8) / .075) ** 2))) * ss(1, .93, r) } else { const x = (u - .75) * 4; o[3] = (.7 * exp(-((x * 2.1) ** 2)) + .3 * exp(-((x * 6) ** 2))) * (1 - v) ** 1.5 * ss(0, .1, v) * ss(1, .8, abs(x)) } })
function glowGeo() { if (_glowGeo) return _glowGeo; const g = new THREE.BufferGeometry(), a = .5 / 256; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, .07, 1, 1, .07, 1, 1, .07, -1, -1, .07, -1, -.55, .05, 0, .55, .05, 0, .55, 2.6, 0, -.55, 2.6, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(24).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, .5 - a, 0, .5 - a, 1, 0, 1, .5 + a, 0, 1, 0, 1, 1, .5 + a, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); return _glowGeo = g }
const glowMat = () => new THREE.MeshBasicMaterial({ map: glowTex(), transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false })
const toEye = (x, z) => Math.atan2(eye.x - x, eye.z - z)

// ---------- loot shapes, about 0.6 m across, middle at the origin
const LEAF = ['0001000', '0101010', '0111110', '1111111', '0111110', '0011100', '0001000'], WHEAT = ['00100', '10101', '01110', '10101', '01110', '10101', '01110', '00100', '00100']
const round = (k, x, y, z, r, h, body, tip, base = '#d9a441') => { k.tube(r, r, h * .62, body, x, y + h * .31, z, 0, 0, 0, 8); k.tube(tip === body ? r : r * .25, r, h * .38, tip, x, y + h * .81, z, 0, 0, 0, 8); k.tube(r * 1.08, r * 1.08, h * .14, base, x, y + h * .07, z, 0, 0, 0, 8) }
const SHAPES = {
  pie(k) { k.tube(.36, .27, .13, '#cfd6da', 0, -.07, 0, 0, 0, 0, 18); k.ring(.345, .055, '#cf8f45', 0, .01, 0, PI / 2, 0, 0, 20); k.tube(.33, .33, .05, '#4a1f6b', 0, .01, 0, 0, 0, 0, 18); for (let i = -2; i <= 2; i++) { const w = 2 * Math.sqrt(.33 ** 2 - (i * .125) ** 2); k.box(w, .035, .055, '#e9b364', 0, .045, i * .125); k.box(.055, .035, w, '#dda252', i * .125, .062, 0) } for (const [x, z] of [[.06, .06], [-.19, .06], [.19, -.07], [-.06, -.19], [.07, .2], [-.06, -.06]]) k.ball(.045, '#7a3fb0', x, .05, z, 1, 1, 1, 7) },
  poutine(k) { k.tube(.36, .24, .24, '#d8362c', 0, -.13, 0, 0, PI / 4, 0, 4); k.tube(.375, .36, .035, '#ffffff', 0, 0, 0, 0, PI / 4, 0, 4); for (const s of [-1, 1]) for (const q of [0, 1]) k.box(.09, .2, .02, '#ffffff', q ? 0 : s * .215, -.13, q ? s * .215 : 0, q ? s * .36 : 0, q ? 0 : PI / 2, q ? 0 : -s * 0); const r = k.rnd; for (let i = 0; i < 20; i++) k.box(.055, .3, .055, i % 3 ? '#f4bf3f' : '#e8a52c', (r() - .5) * .36, .06 + r() * .05, (r() - .5) * .36, (r() - .5) * 1.5, r() * 3, (r() - .5) * 1.5); k.ball(.2, '#6a3a1a', 0, .09, 0, 1.05, .45, 1, 9); for (let i = 0; i < 8; i++) k.box(.085, .07, .075, '#fff6da', (r() - .5) * .36, .16 + r() * .04, (r() - .5) * .36, r(), r() * 3, r()) },
  coffee(k) { k.tube(.21, .15, .46, '#f6eedd', 0, 0, 0, 0, 0, 0, 16); k.tube(.2, .172, .2, '#8c5228', 0, .01, 0, 0, 0, 0, 16); k.tube(.228, .228, .05, '#ffffff', 0, .245, 0, 0, 0, 0, 16); k.tube(.19, .21, .05, '#ffffff', 0, .29, 0, 0, 0, 0, 16); for (let i = 0; i < 3; i++) k.dots(WHEAT, .02, '#f7d060', 0, 0, 0, 0); for (let i = 0; i < 3; i++) { const g = k.l[k.l.length - 1 - i]; g.translate(0, .01, -.196); g.rotateY(i * TAU / 3) } },
  syrup(k) { const p = [[.0, -.3], [.2, -.3], [.235, -.26], [.235, -.02], [.2, .08], [.09, .16], [.075, .24], [.0, .24]].map(a => new THREE.Vector2(...a)); k.add(new THREE.LatheGeometry(p, 16), (x, y) => y > .1 ? '#c9741f' : '#a94a10'); k.tube(.1, .1, .09, '#d8362c', 0, .28, 0, 0, 0, 0, 12); k.ring(.085, .025, '#c9741f', .15, .14, 0, 0, 0, -.5, 10, PI * 1.3); k.tube(.239, .239, .2, '#fff3d6', 0, -.14, 0, 0, 0, 0, 18, true); for (const s of [0, 1]) k.dots(LEAF, .024, '#d42a24', 0, -.14, s ? .243 : -.243, s ? PI : 0) },
  chips(k) { const g = new THREE.BoxGeometry(.5, .6, .2, 8, 8, 1), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i) / .25, y = P.getY(i) / .3; P.setZ(i, P.getZ(i) * (.12 + .95 * (1 - x ** 4) * (1 - y ** 4))) } g.computeVertexNormals(); k.add(g, (x, y) => y > .18 || y < -.2 ? '#2f8f3e' : '#8ed14a'); for (const y of [-.315, .315]) k.box(.5, .05, .025, '#256f30', 0, y, 0); for (const s of [-1, 1]) { k.ball(.15, '#fff4c4', 0, .02, s * .08, 1.05, 1.2, .3, 12); k.ball(.07, '#3d7d22', 0, .02, s * .12, .9, 2, .5, 10); for (const [x, y] of [[.02, .09], [-.02, .02], [.025, -.05]]) k.ball(.012, '#a6d85e', x, y, s * .155, 1, 1, .6, 5) } },
  'mat:0'(k) { for (let i = 0; i < 3; i++) k.box(.86, .1, .17, ['#c98d4e', '#b87c42', '#d69c5c'][i], 0, -.14, (i - 1) * .19); for (let i = 0; i < 2; i++) k.box(.86, .1, .17, ['#d69c5c', '#c08548'][i], 0, -.02, (i - .5) * .2, 0, .12); k.box(.8, .1, .17, '#c98d4e', 0, .1, 0, 0, -.35); for (const x of [-.24, .24]) k.box(.06, .3, .6, '#e8dcc0', x, -.05, 0) },
  'mat:1'(k) { const b = (x, y, z, c, r = 0) => k.box(.36, .15, .2, c, x, y, z, 0, r); b(-.2, -.17, .12, '#b5543c'); b(.2, -.17, .12, '#c4654a'); b(-.2, -.17, -.12, '#a54a35'); b(.2, -.17, -.12, '#b5543c'); b(-.1, -.005, 0, '#c4654a', .1); b(.27, -.005, .02, '#a54a35', PI / 2); b(0, .16, 0, '#cf7356', -.4); k.box(.8, .012, .46, '#e2d8c4', 0, -.088, 0) },
  'mat:2'(k) { for (const [y, z, r, c] of [[-.12, .1, 0, '#a9bac5'], [-.12, -.16, 0, '#93a3ad'], [.1, 0, .5, '#c3d2db']]) for (const [w, h, dy] of [[.2, .035, .09], [.2, .035, -.09], [.04, .16, 0]]) { k.box(.9, h, w, c, 0, y + dy, 0, 0, r, 0); if (!r) k.l[k.l.length - 1].translate(0, 0, z) } },
  'card:1'(k) { const G = LICENCES[1].color; k.box(.84, .56, .03, G, 0, 0, 0); for (const s of [0, 1]) { const f = (w, h, c, x, y, q = 0) => k.box(w, h, .01, c, s ? -x : x, y, (s ? 1 : -1) * (.018 + q * .004)); f(.78, .5, '#fff8e6', 0, 0); f(.78, .15, '#c97f12', 0, .175, 1); f(.24, .26, '#9fc3dd', .24, -.07, 1); k.ball(.055, '#8a5a38', s ? -.24 : .24, -.03, (s ? 1 : -1) * .03, 1, 1.1, .4, 8); k.ball(.095, '#3f6b4a', s ? -.24 : .24, -.17, (s ? 1 : -1) * .03, 1, .5, .3, 8); for (let i = 0; i < 3; i++) f([.36, .3, .34][i], .035, '#7b8790', -.14 - [0, -.03, -.01][i], -.02 - i * .075, 1); k.text('RPAL', .024, '#ffffff', s ? .12 : -.12, .175, (s ? 1 : -1) * .035, s ? PI : 0) } },
  'ammo:geese'(k) { k.ball(.2, '#8a6b4a', 0, -.1, .04, .85, .75, 1.35, 12); k.ball(.13, '#d9cbb0', 0, -.13, -.16, .9, .9, .9, 9); k.ball(.1, '#f5efe2', 0, -.05, .28, .8, .6, .9, 8); for (const s of [-1, 1]) k.ball(.15, '#6e5238', s * .14, -.05, .07, .35, .6, 1.35, 9); k.tube(.05, .065, .3, '#23262a', 0, .1, -.19, .12, 0, 0, 9); k.ball(.085, '#23262a', 0, .27, -.22, .9, .9, 1.15, 10); k.ball(.07, '#ffffff', 0, .245, -.21, 1.18, .7, .8, 8); k.tube(.012, .038, .12, '#1a1c1f', 0, .255, -.35, -PI / 2, 0, 0, 7); for (const s of [-1, 1]) k.box(.09, .02, .13, '#2b2b2b', s * .08, -.25, -.02) }
}
const CARTON = { rimfire: ['#3fa060', 9, .028, .16, '#d9a441', '#8d8f94'], shells: ['#8c1f1a', 6, .062, .3, '#e2392e', '#e2392e'], rifle: ['#33589c', 6, .042, .4, '#d9a441', '#c06a35'], pistol: ['#e0a32a', 8, .045, .2, '#d9a441', '#c06a35'] }
function carton(k, t) { const [c, n, r, h, body, tip] = CARTON[t]; k.box(.52, .24, .3, c, 0, -.14, 0); k.box(.54, .045, .32, '#fff3d6', 0, -.1, 0); k.box(.46, .02, .24, '#2a2420', 0, -.018, 0); const m = n > 6 ? n / 2 | 0 : 3, q = n > 6 && n % 2 ? 5 : m; for (let i = 0; i < n; i++) { const b = i >= q; round(k, ((b ? i - q : i) - ((b ? n - q : q) - 1) / 2) * (.42 / q), -.03, b ? .065 : -.065, r, h, body, tip) } k.box(.52, .2, .02, c, 0, .06, .16, .35) }
// a plain toy gun, only for when guns.js cannot make one
function plainGun(k, key) { const w = WEAPONS[key], n = w.range > 100 && !/pistol|revolver/.test(w.shape) ? 1 : .6, c = /ar|smg|sawed|launcher/.test(w.shape) ? '#33383d' : '#8a5530'; k.box(.05, .06, .62 * n, '#3a3f45', 0, .03, -.4 * n); k.box(.07, .11, .3 * n, '#555c63', 0, 0, .02); k.box(.06, .13, .3 * n, c, 0, -.05, .28 * n, .25); k.box(.055, .16, .07, c, 0, -.11, .08, -.3); k.box(.05, .16, .07, '#2b2f33', 0, -.12, -.1) }
// guns.js groups become one painted mesh, so a gun on the ground costs one draw
function flatten(o) {
  const k = new Kit(); o.updateMatrixWorld(true); o.traverse(q => { if (!q.isMesh || !q.visible || !q.geometry?.attributes.position) return; const s = q.geometry, n = s.attributes.position.count, m = Array.isArray(q.material) ? q.material[0] : q.material, g = new THREE.BufferGeometry(), c = new Float32Array(n * 3), src = m.vertexColors ? s.attributes.color : null, P = new Float32Array(n * 3), N = new Float32Array(n * 3), a = s.attributes.position, b = s.attributes.normal, e = m.emissive
    for (let i = 0; i < n; i++) { P[i * 3] = a.getX(i); P[i * 3 + 1] = a.getY(i); P[i * 3 + 2] = a.getZ(i); if (b) { N[i * 3] = b.getX(i); N[i * 3 + 1] = b.getY(i); N[i * 3 + 2] = b.getZ(i) } const u = m.color || C.set(1, 1, 1); c[i * 3] = u.r * (src ? src.getX(i) : 1) + (e ? e.r * .6 : 0); c[i * 3 + 1] = u.g * (src ? src.getY(i) : 1) + (e ? e.g * .6 : 0); c[i * 3 + 2] = u.b * (src ? src.getZ(i) : 1) + (e ? e.b * .6 : 0) }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(new THREE.BufferAttribute(s.index ? Uint32Array.from(s.index.array) : Uint32Array.from({ length: n }, (_, i) => i), 1)); if (!b) g.computeVertexNormals(); k.geo(g, q.matrixWorld) }); return k.l.length ? k.done(0) : null
}
const KEYS = [...Object.keys(WEAPONS), ...Object.keys(ITEMS), ...Object.keys(AMMO).map(t => 'ammo:' + t), ...MATS.map((_, i) => 'mat:' + i), 'card:1'], WHICH = new Map(KEYS.map((k, i) => [k, i])), geos = new Map()
export function lootGeo(key) {
  let g = geos.get(key); if (g) return g
  if (WEAPONS[key]) { try { const o = Guns.makeGun?.(key); if (o) g = flatten(o) } catch (e) { console.warn('loot gun', key, e.message) } if (!g) { const k = new Kit(); plainGun(k, key); g = k.done(.1) }
    // a little bigger than life, nose up, turning about its own middle
    g.computeBoundingBox(); const b = g.boundingBox, L = b.max.z - b.min.z, s = max(1.3, min(2.1, .82 / L)); g.translate(-(b.max.x + b.min.x) / 2, -(b.max.y + b.min.y) / 2, -(b.max.z + b.min.z) / 2); g.scale(s, s, s); g.rotateX(.3) }
  else { const k = new Kit(), t = key.startsWith('ammo:') && key.slice(5); if (SHAPES[key]) SHAPES[key](k); else if (CARTON[t]) carton(k, t); else k.box(.4, .4, .4, '#9aa3a8', 0, 0, 0); g = k.done(.2); if (key === 'card:1') g.rotateX(-.18) }
  g.computeBoundingBox(); g.computeBoundingSphere(); geos.set(key, g); return g
}
// what colour says "how good": rarity for things, the material's own for building stuff, gold for the licence card
const HUE = KEYS.map(k => { const w = WEAPONS[k] || ITEMS[k], c = w ? RARITY[w.rarity].color : k === 'card:1' ? '#ffc21f' : k.startsWith('mat:') ? MATS[+k[4]].color : '#d8dccb'; const o = new THREE.Color(c), h = {}; o.getHSL(h); if (w && w.rarity) o.setHSL(h.h, min(1, h.s * 1.35), h.l); return o })
const TALL = KEYS.map(k => k === 'card:1' ? 1.7 : .85 + .22 * ((WEAPONS[k] || ITEMS[k])?.rarity || 0)) // the light stands taller over better things
let _lootMat; const lootMat = () => _lootMat ??= lit({ bright: 1.5, roughness: .5, emissive: 0xffffff, emissiveIntensity: 0 })
export function makeLoot(key) { const m = new THREE.Mesh(lootGeo(WHICH.has(key) ? key : 'mat:0'), lootMat()); m.name = 'loot ' + key; return m }

// past 22 m a thing is twenty pixels: cousins share one shape there, so a street full of loot stays a dozen draws. Colour, disc and light stay its own.
const COUSIN = { rimfire: 'lever', carbine: 'lever', bolt: 'lever', double: 'lever', pump: 'lever', revolver: 'pistol', sawed: 'pistol', range9: 'black', buzz: 'black', honker: 'black', pie: 'poutine', coffee: 'syrup', chips: 'syrup', 'mat:1': 'mat:0', 'mat:2': 'mat:0' }, FARG = KEYS.map(k => WHICH.get(COUSIN[k] || (k.startsWith('ammo:') ? 'ammo:rifle' : k)))
const SHOW = 60, NEAR = 22 ** 2, REACH = 260 ** 2, byFar = (a, b) => a.q - b.q, byKind = (a, b) => a.s - b.s
export class LootField {
  constructor(scene) {
    this.group = new THREE.Group(); this.group.name = 'royale loot'; scene.add(this.group); this.by = new Map(); this.list = []; this.show = []; this.t = 0; this.due = 0
    // every shape lives in one batch: same shapes side by side are one draw, and no shader or buffer ever changes hands
    const G = KEYS.map(lootGeo); let v = 0, n = 0; for (const g of G) { v += g.attributes.position.count; n += g.index.count }
    const b = this.batch = new THREE.BatchedMesh(SHOW, v, n, lootMat()); b.frustumCulled = b.perObjectFrustumCulled = b.sortObjects = false; b.matrixAutoUpdate = false; this.gid = G.map(g => b.addGeometry(g)); for (let i = 0; i < SHOW; i++) { b.addInstance(this.gid[0]); b.setMatrixAt(i, M.makeScale(0, 0, 0)); b.setVisibleAt(i, false) } b.visible = false; this.group.add(b)
    this.glow = new Crowd(this.group, glowGeo(), this.gm = glowMat(), SHOW, { color: true, order: 8 })
  }
  add(id, key, n, x, y, z) { const g = WHICH.get(key); if (g === undefined || !Number.isFinite(x + y + z)) return; if (this.by.has(id)) this.remove(id); const it = { id, key, n, x, y, z, g, s: g, d: 0, q: 0, age: 0, ph: ((x * 7.3 + z * 3.1) % TAU + TAU) % TAU }; this.by.set(id, it); this.list.push(it); this.due = 0 }
  remove(id) { const it = this.by.get(id); if (!it) return; this.by.delete(id); const i = this.list.indexOf(it), l = this.list.length - 1; this.list[i] = this.list[l]; this.list.pop(); this.due = 0 }
  clear() { this.by.clear(); this.list.length = 0; this.due = 0 }
  // the closest thing in reach, or null: {id,key,n,x,y,z,d}
  nearest(x, y, z, r) { let best = null, q = r * r; for (const it of this.list) { const a = it.x - x, b = it.z - z, c = it.y - y; if (abs(c) > 2.2) continue; const d = a * a + b * b + c * c * .25; if (d < q) { q = d; best = it } } if (best) best.d = Math.sqrt(q); return best }
  // the nearest 60, same shapes together
  pick() {
    this.due = .35; const L = this.list, S = this.show, b = this.batch; for (const it of L) it.q = (it.x - eye.x) ** 2 + (it.y - eye.y) ** 2 + (it.z - eye.z) ** 2; if (L.length > SHOW) L.sort(byFar)
    let n = 0; S.length = min(SHOW, L.length); for (const it of L) { if (n >= SHOW) break; if (it.q < REACH) { it.s = it.q < NEAR ? it.g : FARG[it.g]; S[n++] = it } } S.length = n; S.sort(byKind)
    for (let i = 0; i < SHOW; i++) { const it = S[i]; b.setVisibleAt(i, !!it); if (it) { const g = this.gid[it.s]; if (b.getGeometryIdAt(i) !== g) b.setGeometryIdAt(i, g); const c = HUE[it.g]; this.glow.rgb(i, c.r, c.g, c.b) } }
    b.visible = n > 0; this.glow.size(n)
  }
  update(dt, camera) {
    look(camera); this.t += dt; if ((this.due -= dt) <= 0) this.pick(); const S = this.show, n = S.length; if (!n) return
    this.gm.color.setScalar(light.glow); lootMat().emissiveIntensity = .09 * U.night.value
    for (let i = 0; i < n; i++) { const it = S[i]; it.age += dt; const s = pop(it.age / .3), a = this.t * 1.15 + it.ph, y = it.y + .68 + .07 * sin(this.t * 2.1 + it.ph), e = M.elements, c = cos(a) * s, q = sin(a) * s
      e[0] = c; e[1] = 0; e[2] = -q; e[3] = 0; e[4] = 0; e[5] = s; e[6] = 0; e[7] = 0; e[8] = q; e[9] = 0; e[10] = c; e[11] = 0; e[12] = it.x; e[13] = y; e[14] = it.z; e[15] = 1; this.batch.setMatrixAt(i, M)
      this.glow.put(i, it.x, it.y, it.z, toEye(it.x, it.z), .72 * s, s * TALL[it.g]) }
    this.glow.sent()
  }
}

// ---------- chests. Front is -z. The trunk: a hockey family's old wooden gear box, straps, two sticks and a puck on the lid, light leaking out of the gap
const TW = 1.24, TD = .72
function trunkBody(k) {
  const W = ['#a8672f', '#965826', '#b87539'], S = '#4a2714', b = '#e9b949'
  k.box(TW - .04, .5, TD - .04, '#5b3315', 0, .26, 0); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { k.box(TW, .145, .05, W[(i + (s > 0 ? 1 : 0)) % 3], 0, .1 + i * .158, s * (TD / 2 - .01)); k.box(.05, .145, TD - .02, W[(i + 1) % 3], s * (TW / 2 - .02), .1 + i * .158, 0) }
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(.09, .52, .09, '#6d3d1a', x * (TW / 2 - .02), .26, z * (TD / 2 - .02))
  for (const x of [-.33, .33]) { k.box(.13, .53, .03, S, x, .265, -TD / 2 - .025); k.box(.17, .12, .035, b, x, .36, -TD / 2 - .035); k.box(.09, .055, .04, S, x, .36, -TD / 2 - .037) }
  for (const s of [-1, 1]) k.ring(.1, .026, S, s * (TW / 2 + .03), .3, 0, 0, PI / 2, PI, 10, PI, 6); k.box(.2, .17, .04, b, 0, .43, -TD / 2 - .03); k.box(.05, .08, .045, '#3a2410', 0, .42, -TD / 2 - .034)
}
function trunkLid(k) { // hinge at the origin, lid reaches to -z
  const W = ['#b87539', '#a8672f', '#c58447', '#a8672f', '#b87539'], R = TD / 2, S = '#4a2714'; for (let i = 0; i < 5; i++) { const a = (i + .5) / 5 * PI; k.box(TW + .02, .06, .245, W[i], 0, sin(a) * R * .72, -R + cos(a) * R, -Math.atan2(cos(a) * .72, sin(a)) * -1) }
  for (const s of [-1, 1]) { const q = new THREE.CylinderGeometry(R - .02, R - .02, .05, 14, 1, false, 0, PI); q.rotateZ(PI / 2); q.scale(1, .72, 1); k.add(q, '#8a5023', s * (TW / 2 - .03), 0, -R, 0, 0, 0) }
  for (const x of [-.33, .33]) for (let i = 0; i < 7; i++) { const a = (i + .5) / 7 * PI; k.box(.13, .03, .19, S, x, sin(a) * (R * .72 + .035), -R + cos(a) * (R + .035), Math.atan2(cos(a) * .72, sin(a))) }
  k.box(.09, .1, .04, '#e9b949', 0, -.01, -TD - .02); const y = R * .72 + .055; for (const s of [-1, 1]) { k.box(.5, .03, .045, '#f3d9a4', 0, y + (s > 0 ? .018 : 0), -R, 0, s * .5, 0); k.box(.17, .035, .06, '#22252a', s * .27, y + .01, -R + s * s * .175, 0, -s * .12, 0) } k.tube(.05, .05, .03, '#17191c', 0, y + .045, -R - .11, 0, 0, 0, 12)
}
function ammoCan(k) { const G = '#5d6e2c', D = '#46551f'; k.box(.56, .34, .28, G, 0, .18, 0); for (const y of [.09, .27]) k.box(.58, .025, .3, D, 0, y, 0); k.box(.6, .085, .32, '#6d8034', 0, .385, 0); k.box(.36, .03, .05, '#2d3416', 0, .5, 0); for (const s of [-1, 1]) k.box(.03, .08, .05, '#2d3416', s * .165, .46, 0); k.box(.03, .2, .1, '#c9ced2', .305, .3, 0); for (const s of [0, 1]) k.text('AMMO', .024, '#ffd84a', 0, .18, s ? .152 : -.152, s ? PI : 0) }
function crate(k) { // a pallet box of potash, 1.7 m a side
  const P = '#e06a55', F = '#f0d9b0', r = .85; k.box(1.6, 1.3, 1.6, P, 0, .85, 0); for (const s of [-1, 1]) { for (const y of [.26, 1.46]) { k.box(1.76, .17, .1, F, 0, y, s * .83); k.box(.1, .17, 1.76, F, s * .83, y, 0) } for (const t of [-1, 1]) k.box(.17, 1.3, .17, F, s * .8, .86, t * .8) } for (let i = -1; i <= 1; i++) for (const s of [-1, 1]) { k.box(.03, 1.05, .03, '#b84f3d', i * .4, .86, s * .802); k.box(.03, 1.05, .03, '#b84f3d', s * .802, .86, i * .4) }
  for (let i = 0; i < 4; i++) { const n = k.l.length; k.box(1.44, .4, .03, '#fff6e2', 0, .88, -.835); k.text('POTASH', .052, '#b13a2c', 0, .88, -.856); for (let j = n; j < k.l.length; j++) k.l[j].rotateY(i * PI / 2) }
  for (const x of [-.6, 0, .6]) k.box(.2, .14, 1.7, '#8a5a30', x, .09, 0); k.ball(.72, '#f08a72', 0, 1.42, 0, 1, .32, 1, 12); for (let i = 0; i < 14; i++) k.box(.13, .1, .12, i % 2 ? '#e8745d' : '#ffb09a', (k.rnd() - .5) * 1.1, 1.58 + k.rnd() * .05, (k.rnd() - .5) * 1.1, k.rnd() * 3, k.rnd() * 3, 0)
  for (const s of [-1, 1]) for (const t of [-1, 1]) k.ring(.07, .025, '#6b747b', s * r * .9, 1.6, t * r * .9, 0, s * t * PI / 4, 0, 8, TAU, 5)
}
function chute(k) { // wheat-gold, ten gores, origin where the lines meet the crate top
  const R = 3.1, N = 10, g = new THREE.SphereGeometry(R, N * 4, 8, 0, TAU, 0, PI * .5), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getZ(i), P.getX(i)), y = P.getY(i), f = 1 + .07 * abs(sin(a * N / 2)) * (1 - y / R * .6); P.setXYZ(i, P.getX(i) * f, y * .72 + 4.4 - .32 * (1 - abs(sin(a * N / 2))) * (1 - y / R), P.getZ(i) * f) } g.computeVertexNormals()
  const flip = g.clone(); { const I = flip.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t } flip.scale(.985, 1, .985); flip.translate(0, -.04, 0); flip.computeVertexNormals() } const c = (x, y, z) => y > 6.3 ? '#d9601a' : Math.floor((Math.atan2(z, x) + TAU) / TAU * N) % 2 ? '#f0ae1c' : '#fff0c4'
  k.facet(g, c); k.facet(flip, (x, y, z) => c(x, y, z) === '#fff0c4' ? '#e8cf92' : '#c98f18'); for (let i = 0; i < N; i++) { const a = i / N * TAU, x = cos(a) * R * .97, z = sin(a) * R * .97, y = 4.12, cx = Math.sign(cos(a + .01)) * .7, cz = Math.sign(sin(a + .01)) * .7, L = hypot(x - cx, y, z - cz), h = new THREE.CylinderGeometry(.022, .022, L, 4, 1, true); h.applyMatrix4(M2.compose(A.set((x + cx) / 2, y / 2, (z + cz) / 2), Q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x - cx, y, z - cz).divideScalar(L)), B.set(1, 1, 1))); k.add(h, '#f7f0dc') }
}
const made = {}, shape = (name, f, soft) => made[name] ??= (() => { const k = new Kit(); f(k); return k.done(soft) })()
const SMOKE = 24, FALL = 6.5, GOLD = new THREE.Color('#ffb21f'), KHAKI = new THREE.Color('#b9d64a'), BEACON = new THREE.Color('#ff6a14')
export class Chests {
  constructor(scene) {
    const g = this.group = new THREE.Group(); g.name = 'royale chests'; scene.add(g); this.by = new Map(); this.list = []; this.t = 0; const m = lit({ side: THREE.FrontSide })
    this.leakMat = new THREE.MeshBasicMaterial({ color: 0xffc23a, fog: false }); this.gm = glowMat(); this.sm = lit({ bright: 1.25, roughness: 1, emissive: 0xff5208, emissiveIntensity: .35 }); const s = { shadow: true }
    this.body = new Crowd(g, shape('body', trunkBody), m, 32, s); this.lid = new Crowd(g, shape('lid', trunkLid, .1), m, 32, s); this.leak = new Crowd(g, new THREE.BoxGeometry(TW + .015, .05, TD + .015), this.leakMat, 32); this.can = new Crowd(g, shape('can', ammoCan), m, 32); this.crate = new Crowd(g, shape('crate', crate), m, 4, s); this.chute = new Crowd(g, shape('chute', chute, .1), m, 4, s)
    this.smoke = new Crowd(g, shape('puff', k => { for (const [x, y, z, r] of [[0, 0, 0, .78], [.5, .12, .2, .55], [-.45, .05, .3, .58], [.05, .3, -.5, .56], [-.2, -.2, -.35, .5]]) k.add(new THREE.IcosahedronGeometry(r, 1), '#ffffff', x, y, z) }, .28), this.sm, SMOKE * 4, { color: true }); this.glow = new Crowd(g, glowGeo(), this.gm, 64, { color: true, order: 8 })
  }
  // secs: a drop that is still on its way down lands after that long
  add(id, kind, x, y, z, yaw = 0, secs = 0) {
    if (!Number.isFinite(x + y + z)) return; const old = this.by.get(id); if (old) { if (old.kind === kind && old.open < 0) { old.x = x; old.y = y; old.z = z; return } this.remove(id) }
    const r = { id, kind, x, y, z, yaw: Number.isFinite(yaw) ? yaw : 0, t: kind === 'drop' && !secs ? 60 : 0, open: -1, secs: max(0, min(120, +secs || 0)), d: 0, ph: ((x * 3.7 + z * 5.1) % TAU + TAU) % TAU }; this.by.set(id, r); this.list.push(r); const n = this.list.length; for (const c of [this.body, this.lid, this.leak, this.can, this.glow]) c.room(n); let d = 0; for (const q of this.list) d += q.kind === 'drop'; this.crate.room(d); this.chute.room(d); this.smoke.room(d * SMOKE)
  }
  fall(id, x, y, z, secs) { this.add(id, 'drop', x, y, z, 0, secs) } // the host's 'airdrop' message
  open(id) { const r = this.by.get(id); if (r && r.open < 0) { r.open = 0; r.secs = min(r.secs, r.t) } }
  remove(id) { const r = this.by.get(id); if (!r) return; this.by.delete(id); this.list.splice(this.list.indexOf(r), 1) }
  clear() { this.by.clear(); this.list.length = 0 }
  // closed ones only, and drops only once they have landed: {id,kind,x,y,z,d}
  nearest(x, y, z, r) { let best = null, q = r * r; for (const c of this.list) { if (c.open >= 0 || c.t < c.secs) continue; const a = c.x - x, b = c.z - z, e = c.y - y; if (abs(e) > 2.4) continue; const d = a * a + b * b; if (d < q) { q = d; best = c } } if (best) best.d = Math.sqrt(q); return best }
  update(dt, camera) {
    look(camera); const t = this.t += dt, G = light.glow; let b = 0, a = 0, g = 0, c = 0, s = 0, u = 0; this.gm.color.setScalar(G); this.leakMat.color.setRGB(2.1 * G, 1.25 * G, .22 * G); this.sm.emissiveIntensity = .55 - .4 * U.night.value
    for (let i = this.list.length - 1; i >= 0; i--) {
      const r = this.list[i], o = r.open, ry = -r.yaw; r.t += dt; if (o >= 0) r.open += dt
      if (r.kind === 'chest') { const p = o < 0 ? .035 + .03 * max(0, sin(t * 2.6 + r.ph)) + .02 * max(0, sin(t * 31 + r.ph)) * ss(.8, 1, sin(t * 1.3 + r.ph)) : 1.95 * pop(o / .38), f = o < 0 ? 1 : max(0, 1 - o / 1.6), k = pop(r.t / .3)
        this.body.put(b, r.x, r.y, r.z, ry, k); place(M, r.x, r.y, r.z, 0, ry, 0, k); M2.makeRotationX(p); M2.setPosition(0, .53, TD / 2 - .01); M.multiply(M2); this.lid.mat4(b, M); this.leak.put(b++, r.x, r.y + .515 * k, r.z, ry, f > .02 ? k * .985 : 0, k * (o < 0 ? 1 : .6)); if (f > 0) { this.glow.rgb(g, GOLD.r, GOLD.g, GOLD.b); const w = (o < 0 ? 1.35 + .06 * sin(t * 2.6 + r.ph) : 1.35 + .8 * pop(o / .3) * f) * min(1, f * 1.6); this.glow.put(g++, r.x, r.y - .05, r.z, toEye(r.x, r.z), w, w * 1.15) } }
      else if (r.kind === 'ammo') { if (o > .4) continue; const k = 1.25 * (o < 0 ? pop(r.t / .3) : (1 - (o / .4) ** 2)); this.can.put(a++, r.x, r.y + (o > 0 ? sin(o / .4 * PI) * .5 : 0), r.z, ry + (o > 0 ? o * 14 : 0), k); if (o < 0) { this.glow.rgb(g, KHAKI.r, KHAKI.g, KHAKI.b); this.glow.put(g++, r.x, r.y - .02, r.z, toEye(r.x, r.z), .72, .62) } }
      else { if (o > 1.3) continue; const left = max(0, r.secs - r.t), land = r.t - r.secs, y = r.y + left * FALL, w = left > 0 ? min(1, left / 3) : 0, x = r.x + sin(r.t * .9) * 1.6 * w, z = r.z + cos(r.t * .7) * 1.2 * w, k = o < 0 ? 1 : max(0, 1 - max(0, o - .1) / .35), sq = land > 0 && land < .4 ? 1 - .16 * sin(land / .4 * PI) : 1
        this.crate.put(c, x, y, z, ry, k * (2 - sq), k * sq, k * (2 - sq)); const f = ss(.1, 2.2, land), e = o < 0 ? 1 : max(0, 1 - o); place(M, x, y + 1.62 * (1 - f * .62), z, sin(r.t * 1.1) * .07 * w, ry, 1.62 * f + sin(r.t * .9) * .09 * w, (1 - .05 * f) * e, (1 - .16 * f) * e, (1 - .05 * f) * e); if (f > 0) { M2.makeScale(1, 1 - .5 * f, 1); M2.elements[13] = (r.y + .12) * .5 * f; M.premultiply(M2) } this.chute.mat4(c++, M) // the canopy tips over and lies down beside the crate
        for (let j = 0; j < SMOKE; j++) { const q = (r.t * .16 + j / SMOKE) % 1, h = q * 17, n = j * 2.4 + r.ph, S = (.5 + 1.35 * q) * min(1, q * 14) * ss(1, .7, q) * (o < 0 ? 1 : max(0, 1 - o)); this.smoke.put(s, x + sin(n) * .35 + h * .2 + sin(t * .8 + q * 7) * .4 * q, y + 1.75 + h, z + cos(n) * .35 + h * .1, n, S, S * .92, S); this.smoke.rgb(s++, 1, .2 + .3 * q, .02 + .14 * q) }
        if (left <= 0 && o < 0) { this.glow.rgb(g, BEACON.r, BEACON.g, BEACON.b); this.glow.put(g++, x, y - .1, z, toEye(x, z), 2.1, 2.2) } u++ }
    }
    this.body.size(b); this.lid.size(b); this.leak.size(b); this.can.size(a); this.glow.size(g); this.crate.size(c); this.chute.size(c); this.smoke.size(s)
  }
}

// ---------- the stands. One painted sheet holds every sign; plain parts read its white corner
const SW = 1024, SH = 1024, rect = (x, y, w, h) => [x / SW, 1 - (y + h) / SH, (x + w) / SW, 1 - y / SH], WHITE = [1 - 24 / SW, 24 / SH]
const SIGN = { range: rect(0, 0, 1024, 256), office: rect(0, 256, 1024, 224), serving: rect(0, 480, 512, 288), ticket: rect(512, 480, 256, 288), rules: rect(0, 768, 512, 224), notice: rect(512, 768, 448, 224), hours: rect(768, 480, 256, 288) }
let _sheet
function sheet() {
  if (_sheet) return _sheet; if (typeof document === 'undefined') return _sheet = { map: null, glow: null }
  const mk = () => { const c = document.createElement('canvas'); c.width = SW; c.height = SH; return c }, a = mk(), g = a.getContext('2d'), e = mk(), h = e.getContext('2d'), F = s => `900 ${s}px "Arial Black", "Helvetica Neue", Arial, sans-serif`
  const T = (s, x, y, size, c, w, q = g) => { q.font = F(size); q.fillStyle = c; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(s, x, y, w) }, R = (x, y, w, hh, c, q = g) => { q.fillStyle = c; q.fillRect(x, y, w, hh) }
  g.fillStyle = '#fff'; g.fillRect(0, 0, SW, SH)
  R(0, 0, 1024, 256, '#d92b23'); R(14, 14, 996, 228, '#fff4d8'); R(28, 28, 968, 200, '#d92b23'); T('RANGE DAY', 518, 140, 158, '#7d120d', 730); T('RANGE DAY', 512, 132, 158, '#ffffff', 730); for (const x of [96, 928]) for (const [r, c] of [[58, '#fff'], [44, '#ff7a14'], [29, '#fff'], [14, '#ff7a14']]) { g.fillStyle = c; g.beginPath(); g.arc(x, 128, r, 0, 7); g.fill() }
  R(0, 256, 1024, 224, '#27313a'); R(0, 256, 1024, 20, '#d5202a'); T('FIREARMS OFFICE', 512, 366, 118, '#ffffff', 960); T('PLEASE TAKE A NUMBER  ·  PLEASE BE PATIENT  ·  SORRY', 512, 450, 30, '#b9c6d0', 960)
  R(0, 480, 512, 288, '#11161a'); T('NOW SERVING', 256, 528, 56, '#ffffff', 470); T('B 042', 256, 664, 170, '#ff3a26', 470)
  R(512, 480, 256, 288, '#d5202a'); R(536, 500, 208, 84, '#ffffff'); T('TAKE A', 640, 524, 34, '#d5202a', 196); T('NUMBER', 640, 560, 34, '#d5202a', 196); R(560, 604, 160, 16, '#5c0b10'); R(582, 612, 116, 132, '#fff8e0'); T('B', 640, 646, 40, '#333', 100); T('977', 640, 698, 58, '#333', 104)
  R(0, 768, 512, 224, '#fff4d8'); R(0, 768, 512, 16, '#ff7a14'); T(`HIT ${RANGE.hits} GOPHERS`, 256, 838, 62, '#3a2a1c', 480); T(`IN ${RANGE.secs} SECONDS`, 256, 904, 54, '#d92b23', 480); T('GET YOUR RPAL', 256, 960, 36, '#3a2a1c', 480)
  R(512, 768, 448, 224, '#fffdf4'); R(512, 768, 448, 14, '#d5202a'); T(`HOLD ${OFFICE.secs} SECONDS`, 736, 832, 50, '#27313a', 420); T('FOR PROHIBITED PAPERS', 736, 888, 32, '#27313a', 420); T('STAY INSIDE THE RING', 736, 942, 32, '#d5202a', 420)
  R(768, 480, 256, 288, '#e9edf0'); T('BACK IN', 896, 540, 40, '#27313a', 230); T('15 MIN', 896, 594, 52, '#d5202a', 230); T('(SINCE 1995)', 896, 660, 28, '#27313a', 230); T('RING BELL', 896, 720, 32, '#27313a', 230); R(SW - 64, SH - 64, 64, 64, '#ffffff')
  // what glows after dark: the signs, not the walls
  h.fillStyle = '#000'; h.fillRect(0, 0, SW, SH); h.globalAlpha = .9; h.drawImage(a, 0, 0, SW, 768, 0, 0, SW, 768); h.globalAlpha = 1; T('B 042', 256, 664, 170, '#ff3a26', 470, h)
  const tx = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }; return _sheet = { map: tx(a), glow: tx(e) }
}
function booth(k) {
  const RED = '#dc2f26', W = '#fff8ea', TAN = '#d9a869'; k.box(3.9, .12, 2.3, '#a9743f', 0, .06, 0); for (const x of [-1.75, 1.75]) for (const z of [-.95, .95]) k.box(.14, 2.7, .14, W, x, 1.35, z)
  for (let i = 0; i < 9; i++) { const c = i % 2 ? W : RED, x = (i - 4) * .4; k.box(.4, .92, .1, c, x, .55, -.95); k.box(.4, .07, 1.62, c, x, 2.84, -.72, .3); k.box(.4, .07, 1.62, c, x, 2.84, .72, -.3); for (const s of [-1, 1]) { k.tube(.2, .2, .06, c, x, 2.6, s * 1.49, PI / 2, 0, 0, 12); } }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.box(.06, .92, .4, i % 2 ? W : RED, s * 1.78, .55, (i - 2) * .4); k.box(3.95, .1, .62, TAN, 0, 1.05, -1.02); k.box(3.75, .06, .1, '#8f5d31', 0, 2.62, 0)
  k.sign(3.5, .875, SIGN.range, 0, 3.52, -.13, 0, PI, 0); k.sign(3.5, .875, SIGN.range, 0, 3.52, .13); k.box(3.62, .98, .22, '#8f1a14', 0, 3.52, 0); for (const x of [-1.2, 1.2]) k.box(.1, .5, .1, W, x, 3.0, 0); k.sign(1.5, .656, SIGN.rules, 0, .56, -1.012, 0, PI, 0)
  // on the counter: ear muffs, a tray of cork balls, a tin gopher trophy. A pole for the flag
  k.ring(.17, .03, '#2b2f33', -1.25, 1.24, -1, 0, 0, 0, 12, PI); for (const s of [-1, 1]) k.ball(.1, '#ff7a14', -1.25 + s * .17, 1.22, -1, .6, 1, 1, 9); k.box(.5, .05, .34, '#5b3315', 1.1, 1.12, -1.02); for (let i = 0; i < 6; i++) k.ball(.06, i % 2 ? '#e9c98f' : RED, .95 + (i % 3) * .15, 1.18, -1.1 + (i / 3 | 0) * .15, 1, 1, 1, 7)
  k.ball(.09, '#f2c230', .3, 1.24, -1, .8, 1.7, .7, 9); k.ball(.07, '#f2c230', .3, 1.4, -1, 1, 1, 1, 8); k.tube(.1, .12, .06, '#3a2a1c', .3, 1.12, -1); k.tube(.035, .045, 5.2, '#e8edf0', 1.98, 2.6, 1.1, 0, 0, 0, 7); k.ball(.08, '#f2c230', 1.98, 5.24, 1.1)
}
function kiosk(k) {
  const G = '#a7b2b8', D = '#7b868d', RED = '#d0222c'; k.box(3.1, .16, 2.7, '#b9bfc2', 0, .08, 0); k.box(2.5, 1.02, 2.1, G, 0, .67, 0); k.box(2.5, .42, 2.1, G, 0, 2.5, 0); for (const x of [-1.06, 1.06]) for (const z of [-.86, .86]) k.box(.38, 1.2, .38, G, x, 1.76, z); k.box(2.2, 1.14, 1.76, '#1d2a33', 0, 1.76, .06); k.box(2.54, .1, 2.14, D, 0, 1.18, 0); k.box(1.9, .07, .56, '#e6eaec', 0, 1.21, -1.2)
  const roof = new THREE.ConeGeometry(2.2, 1.0, 4); roof.rotateY(PI / 4); k.add(roof, RED, 0, 3.24, 0); k.box(3.12, .12, 2.9, '#a3161f', 0, 2.73, 0); k.ball(.13, '#f2c230', 0, 3.78, 0); k.sign(2.42, .53, SIGN.office, 0, 2.45, -1.065, 0, PI, 0); k.sign(2.42, .53, SIGN.office, 0, 2.45, 1.065); k.sign(.86, .43, SIGN.notice, 0, .72, -1.065, 0, PI, 0)
  k.sign(.5, .56, SIGN.hours, .3, 1.7, -.835, 0, PI, .08); k.box(1.5, .84, .16, '#0b0f12', 0, 4.02, 0); k.box(.08, .5, .08, D, -.5, 3.45, 0); k.box(.08, .5, .08, D, .5, 3.45, 0); for (const s of [-1, 1]) k.sign(1.42, .78, SIGN.serving, 0, 4.02, s * .085, 0, s < 0 ? PI : 0, 0) // the number board, up where the queue across the river can see it
  k.tube(.02, .15, .03, '#3a3f45', -.55, 1.26, -1.3, 0, 0, 0, 14); k.ball(.13, '#ffd257', -.55, 1.27, -1.3, 1, .85, 1, 14); k.tube(.03, .03, .07, '#fff', -.55, 1.4, -1.3) // the bell
  k.tube(.05, .06, 1.2, D, 1.72, .75, -1.25); k.tube(.26, .3, .08, D, 1.72, .19, -1.25, 0, 0, 0, 14); k.box(.46, .56, .26, RED, 1.72, 1.5, -1.25); k.sign(.42, .47, SIGN.ticket, 1.72, 1.51, -1.385, 0, PI, 0); k.box(.17, .26, .015, '#fff8e0', 1.72, 1.12, -1.36, .35) // take a number
  for (const x of [-1.9, -3.1]) { k.tube(.035, .035, .95, '#e9b949', x, .56, -1.5, 0, 0, 0, 8); k.tube(.18, .2, .06, '#c99a2e', x, .1, -1.5, 0, 0, 0, 12); k.ball(.07, '#ffd257', x, 1.06, -1.5) } k.ring(.72, .035, RED, -2.5, 1.32, -1.5, 0, 0, PI + .58, 12, PI - 1.16, 6); k.tube(.03, .04, 2.6, '#e8edf0', 1.1, 4.3, .85, 0, 0, 0, 6) // a queue for nobody
}
function gopher(k) { // a plywood cut-out, front to -z, standing on its hinge
  const s = new THREE.Shape(), y = v => v; s.moveTo(-.2, 0); s.bezierCurveTo(-.33, .1, -.31, .42, -.21, .56); s.bezierCurveTo(-.25, .66, -.24, .8, -.19, .86); s.bezierCurveTo(-.27, .9, -.24, 1.02, -.13, .97); s.bezierCurveTo(-.06, 1.02, .06, 1.02, .13, .97); s.bezierCurveTo(.24, 1.02, .27, .9, .19, .86); s.bezierCurveTo(.24, .8, .25, .66, .21, .56); s.bezierCurveTo(.31, .42, .33, .1, .2, 0); s.lineTo(-.2, 0)
  k.add(new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false, curveSegments: 5 }), (a, b, z) => z > .03 ? '#e0bd86' : '#b8793a', 0, 0, -.025); const d = (r, c, x, h, sx, sy, n) => { const g = new THREE.CircleGeometry(r, 16); g.scale(sx, sy, 1); g.rotateY(PI); k.add(g, c, x, h, -.027 - n * .003) }
  d(.19, '#ffffff', 0, .31, 1, 1.12, 1); d(.145, '#e2281f', 0, .31, 1, 1.12, 2); d(.095, '#ffffff', 0, .31, 1, 1.12, 3); d(.048, '#e2281f', 0, .31, 1, 1.12, 4); d(.12, '#f0d3a0', 0, .7, 1.15, .75, 1); for (const q of [-1, 1]) { d(.05, '#ffffff', q * .085, .83, 1, 1.15, 2); d(.028, '#17120d', q * .078, .825, 1, 1.2, 3); d(.05, '#8f5a28', q * .17, .37, .7, 1.5, 5) } d(.035, '#3a2010', 0, .755, 1.3, .8, 3); k.box(.07, .085, .01, '#ffffff', 0, .665, -.036); k.box(.008, .085, .012, '#8a6a3a', 0, .665, -.037); k.box(.62, .07, .12, '#5b3315', 0, -.02, 0)
}
const RINGN = 72
function hoop(r) { const P = [], U2 = [], I = []; for (let i = 0; i <= RINGN; i++) { const a = -PI / 2 + i / RINGN * TAU, c = cos(a), s = sin(a), u = i / RINGN * 40; P.push(c * r, -.5, s * r, c * r, .95, s * r, c * (r - .28), .1, s * (r - .28), c * r, .1, s * r); U2.push(u, 0, u, 1, u, .02, u, .02); if (i < RINGN) { const j = i * 4; I.push(j, j + 4, j + 1, j + 1, j + 4, j + 5, j + 2, j + 3, j + 6, j + 3, j + 7, j + 6) } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U2, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(P.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(I); return g }
const DOWN = 1.52
export class Stands {
  constructor(scene) {
    const g = this.group = new THREE.Group(); g.name = 'royale stands'; scene.add(g); this.by = new Map(); this.list = []; this.t = 0; this.out = { id: null, i: -1, t: 0 }
    const S = sheet(), m = this.m = lit({ bright: 1.45, map: S.map, emissive: 0xffffff, emissiveMap: S.glow, emissiveIntensity: S.glow ? .1 : 0 }), mk = f => { const k = new Kit(WHITE); f(k); return k.done(.16) }, s = { shadow: true }
    this.booths = new Crowd(g, mk(booth), m, 4, s); this.kiosks = new Crowd(g, mk(kiosk), m, 4, s); this.gophers = new Crowd(g, shape('gopher', gopher, .08), lit({ emissive: 0xffffff, emissiveIntensity: 0 }), 32, { shadow: true, color: true })
    const f = new THREE.PlaneGeometry(1.7, .95, 12, 1); f.translate(.85, 0, 0); { const P = f.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i); P.setZ(i, sin(x * 4.4) * .13 * min(1, x * 1.4)); P.setY(i, P.getY(i) * (1 - x * .12)) } f.computeVertexNormals(); const c = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) c.fill(.86 + .2 * sin(P.getX(i) * 4.4 + .9), i * 3, i * 3 + 3); f.setAttribute('color', new THREE.BufferAttribute(c, 3)) } this.flags = new Crowd(g, f, this.fm = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: true }), 8, { color: true, shadow: true }) // unlit cloth: a flag must read from every side
    const band = picture(4, 32, (u, v, o) => { o[3] = (1 - v) ** 1.6 * .8 }); band.wrapS = THREE.RepeatWrapping; const rm = c => new THREE.MeshBasicMaterial({ color: c, map: band, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, fog: false })
    this.rim = new Crowd(g, hoop(OFFICE.radius), this.rimMat = rm(0xffffff), 4, { order: 7 }); this.fillMat = rm(0xff2a1a)
  }
  add(id, type, x, y, z, yaw = 0) {
    if (!Number.isFinite(x + y + z)) return; if (this.by.has(id)) this.remove(id); const r = { id, type, x, y, z, yaw: Number.isFinite(yaw) ? yaw : 0, f: -1, show: 0, fill: null, tg: [] }; this.by.set(id, r); this.list.push(r)
    if (type === 'office') { const m = r.fill = new THREE.Mesh(hoop(OFFICE.radius), this.fillMat); m.position.set(x, y + .02, z); m.scale.set(.985, 1.7, .985); m.renderOrder = 9; m.visible = false; m.frustumCulled = false; this.group.add(m) } const n = this.list.length; for (const c of [this.booths, this.kiosks, this.rim, this.flags]) c.room(n)
  }
  remove(id) { const r = this.by.get(id); if (!r) return; this.by.delete(id); this.list.splice(this.list.indexOf(r), 1); if (r.fill) { this.group.remove(r.fill); r.fill.geometry.dispose() } }
  clear() { for (const r of [...this.list]) this.remove(r.id) }
  // list of [x,y,z] foot points: gophers pop up there, facing the booth. Empty or null folds them away
  targets(id, list) { const r = this.by.get(id); if (!r) return; if (!list?.length) { for (const g of r.tg) g.hit = true; r.fold = 1.2; return } r.fold = 0; r.tg = list.filter(p => Array.isArray(p) && Number.isFinite(p[0] + p[1] + p[2])).slice(0, 24).map((p, i) => ({ x: p[0], y: p[1], z: p[2], a: 0, v: 0, wait: i * .06, hit: false, glow: 0, yaw: Math.atan2(p[0] - r.x, p[2] - r.z) })) }
  hitTarget(id, i) { const g = this.by.get(id)?.tg[i]; if (g && !g.hit) { g.hit = true; g.v = -16; g.glow = 1 } }
  // first standing gopher on a ray (o, unit d): {id,i,t} (reused) or null
  rayTargets(o, d, range) { let best = null; const ox = o.x ?? o[0], oy = o.y ?? o[1], oz = o.z ?? o[2], dx = d.x ?? d[0], dy = d.y ?? d[1], dz = d.z ?? d[2], h = dx * dx + dz * dz; if (h < 1e-6) return null; let T = range; for (const r of this.list) for (let i = 0; i < r.tg.length; i++) { const g = r.tg[i]; if (g.hit || g.a < .5) continue; const t = ((g.x - ox) * dx + (g.z - oz) * dz) / h; if (t <= 0 || t >= T) continue; const y = oy + dy * t; if (y < g.y - .08 || y > g.y + 1.12 || hypot(ox + dx * t - g.x, oz + dz * t - g.z) > .34) continue; T = t; best = this.out; best.id = r.id; best.i = i; best.t = t } return best }
  nearest(x, y, z, r) { let best = null, q = r * r; for (const s of this.list) { const d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < q && abs(s.y - y) < 6) { q = d; best = s } } if (best) best.d = Math.sqrt(q); return best }
  progress(id, f) { const r = this.by.get(id); if (r) r.f = Number.isFinite(f) && f >= 0 ? min(1, f) : -1 }
  update(dt, camera) {
    look(camera); const t = this.t += dt, G = light.glow; this.m.emissiveIntensity = .3 - .12 * U.night.value; this.fm.color.setScalar(light.sky); this.gophers.mat.emissiveIntensity = .03 * U.night.value; this.rimMat.color.setRGB(.9 * G, .95 * G, G); this.fillMat.color.setRGB(2.2 * G, .22 * G, .12 * G); let b = 0, o = 0, f = 0, n = 0
    for (const r of this.list) { const ry = -r.yaw, c = cos(ry), s = sin(ry), office = r.type === 'office', lx = office ? 1.1 : 1.98, lz = office ? .85 : 1.1, sway = .5 + .18 * sin(t * 1.7 + r.x) + .1 * sin(t * 4.1 + r.z)
      if (office) { this.rim.put(o, r.x, r.y, r.z, 0, 1); this.kiosks.put(o++, r.x, r.y, r.z, ry, 1); const m = r.fill; r.show += ((r.f >= 0 ? r.f : 0) - r.show) * min(1, dt * 12); if (r.f < 0 && r.show < .01) r.show = 0; m.visible = r.show > .004; m.geometry.setDrawRange(0, Math.ceil(r.show * RINGN) * 12) } else this.booths.put(b++, r.x, r.y, r.z, ry, 1)
      this.flags.rgb(f, office ? .85 : 1.25, office ? .02 : .3, office ? .03 : .01); this.flags.put(f++, r.x + lx * c + lz * s, r.y + (office ? 5.2 : 4.7), r.z - lx * s + lz * c, sway, office ? .7 : 1.1, (office ? .7 : 1.1) * (1 + .05 * sin(t * 5 + r.x)))
      if (r.fold > 0 && (r.fold -= dt) <= 0) r.tg = []
      this.gophers.room(n + r.tg.length); for (const g of r.tg) { if ((g.wait -= dt) > 0) continue; const to = g.hit ? 0 : 1; g.v += ((to - g.a) * 260 - g.v * (g.hit ? 26 : 15)) * min(dt, .033); g.a = max(0, g.a + g.v * min(dt, .033)); g.glow = max(0, g.glow - dt * 4); place(M, g.x, g.y + .04, g.z, DOWN * (1 - min(1.12, g.a)), g.yaw, 0, 1.08); this.gophers.mat4(n, M); const k = 1 + g.glow * 2; this.gophers.rgb(n++, k, k, k) } }
    this.booths.size(b); this.kiosks.size(o); this.rim.size(o); this.flags.size(f); this.gophers.size(n)
  }
}

// ---------- the yellow crop duster: a stubby biplane, 15 m across, with a banner on a rope. Nose to -z
function duster(k) {
  const Y = '#ffc815', D = '#20242a', W = '#fff6dd', wing = (w, d, y, z, tip) => { k.box(w, .2, d, Y, 0, y, z); for (const s of [-1, 1]) { k.box(1.3, .215, d + .01, tip, s * (w / 2 - 1.5), y, z); k.tube(d / 2, d / 2, .2, Y, s * w / 2, y, z, 0, 0, 0, 12) } }
  k.tube(1.02, 1.02, 1.3, D, 0, 0, -3.6, PI / 2, 0, 0, 16); k.tube(.72, 1.02, .35, D, 0, 0, -4.4, -PI / 2, 0, 0, 16); for (let i = 0; i < 16; i++) k.box(.36, .3, .06, i % 2 ? W : D, cos(i / 16 * TAU) * 1.0, sin(i / 16 * TAU) * 1.0, -3.05, 0, 0, i / 16 * TAU + PI / 2)
  k.tube(1.0, 1.05, 3.4, Y, 0, 0, -1.3, PI / 2, 0, 0, 14); k.tube(.3, 1.05, 5.4, Y, 0, .12, 3.05, PI / 2, 0, 0, 12); k.box(.06, .5, 7.6, D, 1.0, -.05, .8, 0, -.1, 0); k.box(.06, .5, 7.6, D, -1.0, -.05, .8, 0, .1, 0)
  k.ball(.72, '#8fd0ee', 0, 1.0, -.3, .85, .8, 1.35, 12); for (const z of [-.75, .15]) k.ring(.6, .05, Y, 0, 1.0, z, 0, 0, 0, 12, PI); k.ball(.3, '#e8b48a', 0, 1.05, -.35); k.ball(.32, '#d8362c', 0, 1.18, -.33, 1, .75, 1)
  wing(15, 1.9, 2.25, -1.5, D); wing(12.6, 1.8, -.75, -.9, D); for (const s of [-1, 1]) { for (const x of [2.4, 4.9]) for (const z of [-2.0, -.5]) k.box(.12, 3.0, .16, D, s * x, .75, z, 0, 0, 0); k.box(.12, 1.7, .14, D, s * .55, 1.5, -1.9, 0, 0, s * .2); k.box(.18, 1.1, .3, Y, s * 1.1, -1.35, -2.1, 0, 0, s * .45); k.tube(.5, .5, .3, '#17191c', s * 1.45, -1.9, -2.1, 0, 0, PI / 2, 14); k.tube(.22, .22, .34, Y, s * 1.45, -1.9, -2.1, 0, 0, PI / 2, 10); k.box(2.1, .13, 1.15, Y, s * 1.2, .35, 5.2); k.box(.5, .14, 1.16, D, s * 2.0, .35, 5.2) }
  k.box(11.5, .07, .07, '#9aa3a8', 0, -1.05, .35); for (let i = -9; i <= 9; i++) if (i) k.tube(.03, .07, .16, '#5b646b', i * .6, -1.16, .38) // spray booms
  k.slab(Y, 0, 1.5, 0, .75, 1.6, 2.1, -.08, .08); { const g = k.l[k.l.length - 1]; g.rotateY(-PI / 2); g.translate(0, .25, 4.3) } k.slab(D, .62, 1.57, 1.6, .75, 1.6, 2.13, -.09, .09); { const g = k.l[k.l.length - 1]; g.rotateY(-PI / 2); g.translate(0, .25, 4.3) } k.box(.04, .04, 5.2, '#e8edf0', 0, .15, 8.4)
}
export class Duster {
  constructor(scene) {
    const g = this.group = new THREE.Group(); g.name = 'royale duster'; g.visible = false; scene.add(g); this.t = 0; const m = new THREE.Mesh(shape('duster', duster, .12), lit({ roughness: .45 })); m.castShadow = true; m.frustumCulled = false; g.add(m)
    // propeller: three blades and the blur between them
    const k = new Kit(); k.ball(.3, '#d8362c', 0, 0, -.1, 1, 1, 1.4, 10); for (let i = 0; i < 3; i++) { k.box(.24, 1.7, .06, '#2b2f33', 0, .95, 0, 0, .3, 0); k.box(.25, .3, .065, '#ffd21f', 0, 1.7, 0, 0, .3, 0); for (let j = 1; j < 3; j++) k.l[k.l.length - j].rotateZ(i * TAU / 3) } this.prop = new THREE.Mesh(k.done(0), m.material); this.prop.position.z = -4.72; this.prop.frustumCulled = false; g.add(this.prop)
    const blur = picture(64, 64, (u, v, o) => { const r = hypot(u * 2 - 1, v * 2 - 1), a = Math.atan2(v - .5, u - .5); o[0] = o[1] = r > .82 && r < .95 ? 1 : .35; o[2] = r > .82 && r < .95 ? .2 : .35; o[3] = r > .97 ? 0 : .22 + .14 * cos(a * 3) }); this.disc = new THREE.Mesh(new THREE.CircleGeometry(1.9, 28), new THREE.MeshBasicMaterial({ map: blur, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true })); this.disc.position.z = -4.74; this.disc.renderOrder = 6; g.add(this.disc)
    let tex = null; if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = 1536; c.height = 160; const x = c.getContext('2d'); x.fillStyle = '#fff6dd'; x.fillRect(0, 0, 1536, 160); x.fillStyle = '#d8362c'; x.fillRect(0, 0, 1536, 14); x.fillRect(0, 146, 1536, 14); x.font = '900 104px "Arial Black", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#20242a'; x.fillText('BRIDGE CITY ROYALE · GIVE’ER', 768, 86, 1470); tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8 }
    const L = 26, w = 2.7, N = 26, b = this.ban = new THREE.BufferGeometry(), P = new Float32Array(N * 12), uv = new Float32Array(N * 8), I = [] // two skins, so the words read from both sides
    for (let s = 0; s < 2; s++) for (let i = 0; i < N * 2; i++) { const o = s * N * 2 + i, u = (i >> 1) / (N - 1); uv[o * 2] = s ? u : 1 - u; uv[o * 2 + 1] = i & 1; if (i < N * 2 - 2 && !(i & 1)) s ? I.push(o, o + 2, o + 1, o + 1, o + 2, o + 3) : I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) }
    b.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); b.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from({ length: N * 12 }, (_, i) => i % 3 === 0 ? (i < N * 6 ? 1 : -1) : 0), 3)); b.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); b.setIndex(I); this.N = N; this.L = L; this.w = w; this.wave(0)
    const bm = new THREE.Mesh(b, this.bm = new THREE.MeshStandardMaterial({ map: tex, roughness: .8, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: tex ? .08 : 0 })); bm.position.set(0, .1, 11); bm.frustumCulled = false; bm.castShadow = true; g.add(bm); this.banner = bm
  }
  wave(t) { const a = this.ban.attributes.position, P = a.array, N = this.N; for (let i = 0; i < N; i++) { const u = i / (N - 1), x = sin(u * 6 - t * 6) * .2 * (.25 + u) + sin(u * 3 - t * 3) * .35 * u, y = sin(u * 6 - t * 5) * .35 * u, z = u * this.L; for (let s = 0; s < 2; s++) for (let v = 0; v < 2; v++) { const o = (s * N * 2 + i * 2 + v) * 3; P[o] = x + (s ? -.012 : .012); P[o + 1] = y + (v - .5) * this.w; P[o + 2] = z } } a.needsUpdate = true }
  get visible() { return this.group.visible } set visible(v) { this.group.visible = !!v }
  set(x, y, z, yaw) { this.group.position.set(x, y, z); this.group.rotation.set(0, -yaw, 0) }
  update(dt) { if (!this.group.visible) return; const t = this.t += dt; this.group.rotation.z = sin(t * .8) * .06; this.group.rotation.x = sin(t * .6) * .025; this.prop.rotation.z -= dt * 23; this.disc.rotation.z -= dt * 5; this.bm.emissiveIntensity = .1 - .06 * U.night.value; this.wave(t) }
}

// ---------- the glider: a giant bunnyhug, belly down, sleeves reaching down so you hang on by the cuffs. Origin where the hands grip, nose (hood) to -z
let _hug, _hugMat; const hugs = new Map()
function bunnyhug(k) {
  const CLOTH = '#ff00ff', RIB = '#a000a0', INK = '#2a2a33', // magenta is dyed by makeGlider
    bend = (g, f) => { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { A.set(P.getX(i), P.getY(i), P.getZ(i)); f(A); P.setXYZ(i, A.x, A.y, A.z) } g.computeVertexNormals(); return g }
  // body: a puffed blanket, arched across, hem at the back
  k.add(bend(new THREE.BoxGeometry(2, 2, 2.5, 14, 4, 12), v => { const u = v.x, w = v.z / 1.25, top = v.y, e = (1 - abs(u) ** 4 * .75) * (1 - max(0, -w) ** 5 * .5); v.x = u * (1.18 - .1 * max(0, w)); v.y = top * .3 * e * (top > 0 ? 1.25 : .55) + 1.62 - .5 * u * u + .1 * cos(w * 2.2) + .025 * sin(u * 9 + w * 5) * top; v.z = v.z * 1.0 }), (x, y, z) => z > 1.2 ? RIB : CLOTH)
  k.add(bend(new THREE.BoxGeometry(2, 2, .34, 14, 2, 1), v => { const u = v.x; v.x = u * 1.06; v.y = v.y * .3 * (1 - abs(u) ** 4 * .7) + 1.6 - .5 * u * u * .86; v.z += 1.36 }), RIB)
  // sleeves: shoulder, out, then down and in to the grips
  for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(s * .8, 1.5, -.5), new THREE.Vector3(s * 1.55, 1.42, -.5), new THREE.Vector3(s * 1.8, 1.0, -.34), new THREE.Vector3(s * 1.15, .5, -.12), new THREE.Vector3(s * .26, .09, 0)]), g = new THREE.TubeGeometry(c, 22, 1, 10, false), P = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < P.count; i++) { const t = uv.getX(i); c.getPointAt(min(1, t), B); const r = .42 - .25 * t + .025 * sin(t * 40); P.setXYZ(i, B.x + (P.getX(i) - B.x) * r, B.y + (P.getY(i) - B.y) * r, B.z + (P.getZ(i) - B.z) * r) } g.computeVertexNormals(); k.add(g, CLOTH); k.tube(.135, .165, .24, RIB, s * .33, .115, 0, 0, 0, -s * 1.1, 10); k.tube(.03, .03, .22, INK, s * .22, .02, 0, PI / 2, 0, 0, 6) }
  // hood up front, open and dark inside, with its strings blowing back under the belly
  k.add(bend(new THREE.SphereGeometry(.74, 16, 12), v => { v.z = v.z * .8 - 1.34; v.y = v.y * .68 + 1.66; if (v.z < -1.6) v.z = -1.6 + (v.z + 1.6) * .3 }), CLOTH); k.ball(.52, INK, 0, 1.6, -1.55, 1, .7, .36, 14); k.ring(.55, .075, RIB, 0, 1.6, -1.66, 0, 0, 0, 20); k.l[k.l.length - 1].translate(0, -1.6, 0).scale(1, .74, 1).translate(0, 1.6, 0)
  for (const s of [-1, 1]) { k.box(.045, .045, .95, '#f4f4f4', s * .24, 1.16, -1.15, .32, s * .12, 0); k.ball(.06, '#ffc21f', s * .3, 1.02, -.7, 1, 1, 1.6, 6) }
  // the kangaroo pocket hangs under the belly, a second pair of handles; a wheat ear on the back for anyone looking down
  k.slab(RIB, -.72, .72, 0, -.46, .46, .8, -.05, .05); k.l[k.l.length - 1].rotateX(-PI / 2).translate(0, 1.36, .95); for (const s of [-1, 1]) k.box(.05, .04, .84, INK, s * .59, 1.3, .55, 0, s * .3, 0)
  for (const s of [-1, 1]) { const c = new THREE.Vector3(s * .5, 1.32, .5), d = new THREE.Vector3(s * .42, .06, .02), L = c.distanceTo(d), g = new THREE.CylinderGeometry(.018, .018, L, 5, 1, true); g.applyMatrix4(M2.compose(A.addVectors(c, d).multiplyScalar(.5), Q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.clone().sub(d).normalize()), B.set(1, 1, 1))); k.add(g, '#f4f4f4') }
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) k.ball(.1, '#ffc21f', s * .14, 2.09 - (.02 * abs(i - 2)), -.55 + i * .2, .75, .35, 1.25, 7); k.box(.05, .04, 1.5, '#ffc21f', 0, 2.08, .1)
}
// color: any css colour. Hang the player so the hands meet at the group's origin
export function makeGlider(color = '#d8362c') {
  const key = String(color); let g = hugs.get(key)
  if (!g) { _hug ??= (() => { const k = new Kit(); bunnyhug(k); return k.done(.16) })(); C.set('#d8362c'); if (/^#[0-9a-f]{3,8}$|^[a-z]+$|^(rgb|hsl)\(/i.test(key)) C.setStyle(key)
    const s = _hug.attributes.color, c = new Float32Array(s.count * 3); for (let i = 0; i < s.count; i++) { const r = s.getX(i), u = s.getY(i), b = s.getZ(i), dye = r > .001 && u < r * .02 && abs(r - b) < r * .02; c[i * 3] = dye ? r * (C.r + .012) : r; c[i * 3 + 1] = dye ? r * (C.g + .012) : u; c[i * 3 + 2] = dye ? r * (C.b + .012) : b }
    g = new THREE.BufferGeometry(); g.setAttribute('position', _hug.attributes.position); g.setAttribute('normal', _hug.attributes.normal); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(_hug.index); g.boundingSphere = _hug.boundingSphere; if (hugs.size < 64) hugs.set(key, g) }
  const o = new THREE.Group(), q = new THREE.Mesh(g, _hugMat ??= lit({ roughness: .9, bright: 1.45 })); o.name = 'bunnyhug'; q.castShadow = true; o.add(q); return o
}

// ---------- the Blizzard. From inside: five banks of driven snow, one behind the other, low and blue in front, tall and white behind, each with a ragged crest, and slow rolling billows in front and among them, so no line ever shows where it stands.
// The crest rises with distance, so it towers the same from the next street and from across the river.
// From outside: haze that thickens with distance (nested soft shells round the eye) and snow streaming past on the wind.
const SEG = 144, SHEET = [{ o: 120, a: 1, v: 9, w: 300, h: 1, c: 1 }, { o: 74, a: .92, v: 13, w: 250, h: .82, c: .93 }, { o: 40, a: .84, v: 17, w: 210, h: .64, c: .87 }, { o: 14, a: .7, v: 22, w: 170, h: .47, c: .82 }, { o: -6, a: .42, v: 28, w: 130, h: .3, c: .8 }], TOP = 310, RISE = [[-.1, 1], [.03, 1], [.2, 1], [.42, 1], [.62, 1], [.76, .93], [.88, .55], [1, 0]], LUMP = 512, tall = d => .46 + .54 * ss(130, 950, d), COLD = [.36, .47, .9], PALE = [.93, .99, 1.08] // cold periwinkle at the foot, white at the crest: no sky or summer cloud has that, so nobody takes the wall for weather
const PUFFS = 252, FLAKES = 1300, BOX = 28, WIND = new THREE.Vector3(.80, -.13, .585).normalize(), WIN = 17
const HAZE = [[430, .55], [250, .42], [150, .34], [92, .26], [56, .19], [33, .13], [19, .09], [10, .06]]
// How far behind this pixel the solid world is, in metres (the city's own dust and snow read depth the same way). Where it cannot be had, the plain shells and hard edges do.
const Soft = THREE.MeshBasicNodeMaterial, sceneZ = () => viewportLinearDepth.mul(cameraFar.sub(cameraNear)).add(cameraNear)
const soften = (m, metres) => { try { if (Soft) m.opacityNode = materialOpacity.mul(sceneZ().add(positionView.z).div(metres).clamp(0, 1)) } catch (e) { console.warn('blizzard edges', e.message) } return m }
const smooth = (m, reach) => { try { if (!Soft) return false; const d = sceneZ().mul(lengthN(positionView)).div(positionView.z.negate().max(.01)); m.opacityNode = materialOpacity.mul(expN(d.sub(3).max(0).div(-reach)).oneMinus()); return true } catch (e) { console.warn('blizzard haze', e.message); return false } }
export class Blizzard {
  constructor(scene) {
    const g = this.group = new THREE.Group(); g.name = 'royale blizzard'; scene.add(g); this.t = 0; this.outside = 0; this.seen = false; const r = mulberry(42), cols = SEG + 1, K = SHEET.length, R = RISE.length, n = cols * K * R
    const fbm = noise(4, 3, 5, 9), big = noise(3, 2, 2, 4), comb = noise(3, 14, 4, 31); const cloud = picture(256, 256, (u, v, o) => { const a = comb(u, v + u), b = fbm(u, v), s = .88 + (a - .5) * .5 + (b - .5) * .12; o[0] = s * .97; o[1] = s * .985; o[2] = min(1, s + .03); o[3] = .84 + .3 * (ss(.2, .7, a * .6 + b * .4) - .45) }, THREE.RepeatWrapping) // long slanted streaks: snow driven by wind, not fair-weather cloud
    // sheets
    const q = this.wallGeo = new THREE.BufferGeometry(), I = []; const dyn = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); q.setAttribute(k, a); return a.array }; this.P = dyn('position', 3); this.V = dyn('uv', 2); this.C = dyn('color', 4); q.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3).fill(.577), 3))
    for (let k = 0; k < K; k++) for (let j = 0; j < R - 1; j++) for (let i = 0; i < SEG; i++) { const a = (k * R + j) * cols + i, b = a + cols; I.push(a, a + 1, b, b, a + 1, b + 1) } q.setIndex(I)
    this.cs = new Float32Array(cols * 2); for (let i = 0; i < cols; i++) { const a = i / SEG * TAU; this.cs[i * 2] = i === SEG ? 1 : cos(a); this.cs[i * 2 + 1] = i === SEG ? 0 : sin(a) } this.lump = SHEET.map(() => { const p = [2, 3, 5, 7, 11, 17, 23].map(f => [f, r() * TAU, .3 / Math.sqrt(f / 2)]); return Float32Array.from({ length: LUMP }, (_, i) => p.reduce((s, [f, h, a]) => s + sin(i / LUMP * TAU * f + h) * a, 0)) })
    this.reps = SHEET.map(() => ({ n: 0, f: 0 })); const M1 = { transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, forceSinglePass: true }; const Basic = Soft || THREE.MeshBasicMaterial; this.wm = soften(new Basic({ map: cloud, vertexColors: true, ...M1 }), 26); const w = this.wall = new THREE.Mesh(q, this.wm); w.frustumCulled = false; w.renderOrder = 3; w.visible = false; g.add(w)
    // billows: a lit top, a blue belly, a ragged edge
    const f2 = noise(5, 5, 4, 23), puff = picture(128, 128, (u, v, o) => { const x = u * 2 - 1, y = v * 2 - 1, d = hypot(x, y), z = f2(u, v), h = d + (z - .5) * .95, s = ss(-.75, .7, y * .8 - x * .25 + (z - .5) * 2.4); o[0] = .74 + .26 * s; o[1] = .79 + .21 * s; o[2] = .9 + .1 * s; o[3] = ss(.84, .42, h) * ss(1, .82, d) * .94 })
    const pg = new THREE.PlaneGeometry(1, 1); this.pm = soften(new Basic({ map: puff, ...M1 }), 34); this.puffs = new Crowd(g, pg, this.pm, PUFFS, { color: true, order: 4 }); this.pf = Array.from({ length: PUFFS }, (_, i) => { const k = i / PUFFS, tier = i % 7 < 3 ? 0 : i % 7 < 5 ? 1 : 2; return { a: i * .618034 % 1, o: [2 + r() * 26, 34 + r() * 40, 84 + r() * 40][tier] - 8 * k, y: [.05 + r() * .13, .24 + r() * .22, .52 + r() * .3][tier], s: [96, 140, 150][tier] * (.8 + r() * .6), v: (5 + r() * 9) * (r() < .8 ? 1 : -1), p: r() * TAU, w: (r() - .5) * .12, c: .93 + r() * .1 } })
    // haze: one dome that reads how far away things are; or, without that, eight shells, lumpy so they never draw a circle on the ground
    const dome = () => { const s = new THREE.SphereGeometry(60, 24, 16), u = s.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 4, u.getY(i) * 2); return s }
    const sp = HAZE.map(([d, a]) => { const s = new THREE.SphereGeometry(1, 28, 16), P = s.attributes.position, u = s.attributes.uv, c = new Float32Array(P.count * 4); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = d * (1 + .16 * sin(x * 5 + d) * cos(z * 4 + d) + .08 * sin(z * 9 + x * 7)); P.setXYZ(i, x * k, y * k, z * k); c[i * 4] = c[i * 4 + 1] = c[i * 4 + 2] = 1; c[i * 4 + 3] = a * (1 - .35 * max(0, y)); u.setXY(i, u.getX(i) * 4 + d * .013, u.getY(i) * 2 + d * .031) } s.setAttribute('color', new THREE.BufferAttribute(c, 4)); return s })
    const hg = new THREE.BufferGeometry(); { const at = {}, ix = []; let v = 0; for (const s of sp) { for (const k of ['position', 'normal', 'uv', 'color']) (at[k] ??= []).push(...s.attributes[k].array); for (const i of s.index.array) ix.push(i + v); v += s.attributes.position.count } for (const k in at) hg.setAttribute(k, new THREE.Float32BufferAttribute(at[k], { uv: 2, color: 4 }[k] || 3)); hg.setIndex(ix) }
    const mist = this.mist = picture(128, 128, (u, v, o) => { const a = fbm(u, v); o[0] = o[1] = o[2] = .93 + a * .1; o[3] = .62 + .55 * a }, THREE.RepeatWrapping); this.hm = new Basic({ map: mist, vertexColors: true, ...M1 }); const fine = smooth(this.hm, 78); if (fine) { this.hm.depthTest = false; this.hm.vertexColors = false; this.hm.side = THREE.BackSide } const h = this.haze = new THREE.Mesh(fine ? dome() : hg, this.hm); h.frustumCulled = false; h.renderOrder = 40; h.visible = false; g.add(h)
    // snow on the wind
    const dot = picture(16, 32, (u, v, o) => { const x = u * 2 - 1, y = v * 2 - 1; o[3] = ss(1, .1, hypot(x, y)) }); this.fm = new THREE.MeshBasicMaterial({ map: dot, ...M1, opacity: .85 }); this.flakes = new Crowd(g, new THREE.PlaneGeometry(1, 1), this.fm, FLAKES, { order: 41 }); this.fp = Float32Array.from({ length: FLAKES * 4 }, r); this.tint = new THREE.Color()
  }
  hide() { if (!this.seen) return; this.seen = false; this.wall.visible = this.haze.visible = false; this.puffs.size(0); this.flakes.size(0); this.outside = 0 }
  // storm: {x,z,r} from stormAt, or null when there is none (Roam). outside: 0..1 how deep in it the eye is, for sound and screen
  update(dt, storm, camera, camPos) {
    look(camera); this.t += dt; if (!storm || !Number.isFinite(storm.x + storm.z + storm.r)) { this.hide(); return } this.seen = true
    const p = camPos && Number.isFinite(camPos.x) ? camPos : eye, t = this.t, r0 = max(0, storm.r), out = hypot(p.x - storm.x, p.z - storm.z) - r0, k = this.outside = ss(-14, 34, out), N = U.night.value, L = light.sky, sun = U.sunDir.value, warm = .16 * (1 - N) * (1 - ss(.1, .5, sun.y)); this.tint.setRGB(L * (.93 + warm - .2 * N), L * (1 - warm * .3 - .06 * N), L * (1.08 - warm + .12 * N))
    const wa = (1 - ss(70, 230, out)) * ss(2, 14, r0), sl = hypot(sun.x, sun.z) || 1, sx = sun.x / sl, sz = sun.z / sl
    // sheets: moved every frame, so the crest rolls along while the snow in it streams
    if (this.wall.visible = wa > .01) { this.wm.color.copy(this.tint).multiplyScalar(1.02); const { P, V, C: c, cs } = this, cols = SEG + 1, hs = TOP * (.42 + .58 * ss(30, 420, r0)), day = 1 - N; this.wall.position.set(storm.x, 0, storm.z); const px = p.x - storm.x, pz = p.z - storm.z
      for (let s = 0, i = 0; s < SHEET.length; s++) { const S = SHEET[s], r = max(1, r0 + S.o * min(1, .25 + r0 / 300)), q = this.reps[s], want = max(3, Math.round(TAU * r / S.w)); if (!q.n) { q.n = want; q.f = 1 } // the picture repeats a whole number of times: fade the sheet out while that number changes
        if (want !== q.n && abs(TAU * r / S.w - q.n) > .8) { q.f -= dt * 1.6; if (q.f <= 0) { q.f = 0; q.n = want } } else q.f = min(1, q.f + dt * 1.6)
        const lump = this.lump[s], sh = (t * S.v * .35 / (TAU * max(60, r)) * LUMP % LUMP + LUMP) % LUMP, uo = t * S.v / S.w, vo = -t * .012 * (1 + s * .3) + s * .37, F = S.a * wa * (.35 + .65 * q.f)
        for (let j = 0; j < RISE.length; j++) { const [y, al] = RISE[j], up = max(0, y), cr = min(1, ss(.02, .95, up * S.h + .06) * .8 + .5 * ss(.72, .95, up)), c0 = COLD[0] + (PALE[0] - COLD[0]) * cr, c1 = COLD[1] + (PALE[1] - COLD[1]) * cr, c2 = COLD[2] + (PALE[2] - COLD[2]) * cr; for (let a = 0; a < cols; a++, i++) { const X = cs[a * 2], Z = cs[a * 2 + 1], g = (a % SEG) / SEG * LUMP + sh, g0 = g | 0, gf = g - g0, x = X * (r + up * 40), z = Z * (r + up * 40), d = hypot(x - px, z - pz), T = hs * S.h * tall(d), H = 1 + up * .62 * (lump[g0 % LUMP] * (1 - gf) + lump[(g0 + 1) % LUMP] * gf), o = i * 4, e = .5 - .5 * (X * sx + Z * sz), b = S.c * (.92 + day * .2 * e) // the side facing the sun is brighter
            P[i * 3] = x; P[i * 3 + 1] = y * T * H; P[i * 3 + 2] = z; V[i * 2] = a / SEG * q.n + uo; V[i * 2 + 1] = y * T / S.w + vo; c[o] = b * c0; c[o + 1] = b * c1; c[o + 2] = b * c2; c[o + 3] = al * F * ss(3, 60, d) } } }
      const A3 = this.wallGeo.attributes; A3.position.needsUpdate = A3.uv.needsUpdate = A3.color.needsUpdate = true
      // billows crowd where the eye is nearest the wall, and thin out round the far side
      this.pm.color.copy(this.tint).multiplyScalar(1.03); const B3 = this.puffs, sc = .4 + .6 * ss(30, 420, r0), gap = max(120, abs(out)), W = min(PI, 4 * gap / max(1, r0)), at = Math.atan2(pz, px); for (let i = 0; i < PUFFS; i++) { const f = this.pf[i]; f.a += f.v / max(80, r0) / (2 * W) * dt; let w = f.a * 2 * W - at; w -= Math.floor(w / (2 * W)) * 2 * W; w -= W; const X = cos(at + w), Z = sin(at + w); let r = r0 + f.o * min(1, .25 + r0 / 300); r += max(0, 120 - hypot(p.x - storm.x - X * r, p.z - storm.z - Z * r)); /* they back away from an eye that comes close */ const x = storm.x + X * r, z = storm.z + Z * r, dx = p.x - x, dz = p.z - z, d = hypot(dx, dz), hi = tall(d), S = f.s * sc * (.35 + .65 * hi) * 1.15 * ss(14, 70, d) * wa * (W < PI ? ss(W, W * .82, abs(w)) : 1) * (1 + .08 * sin(t * .5 + f.p)), y = f.y * hs * hi + 5 * sin(t * .3 + f.p), b = f.c * (.94 + day * .2 * (.5 - .5 * (X * sx + Z * sz))), cl = ss(.0, .8, f.y), ro = f.p * .12 + t * f.w * .4, cr = cos(ro), sr = sin(ro), ux = dz / (d || 1), uz = -dx / (d || 1), m = B3.a, o = i * 16
        m[o] = ux * cr * S * 1.25; m[o + 1] = sr * S; m[o + 2] = uz * cr * S * 1.25; m[o + 3] = 0; m[o + 4] = -ux * sr * S * 1.25; m[o + 5] = cr * S; m[o + 6] = -uz * sr * S * 1.25; m[o + 7] = 0; m[o + 8] = dx / (d || 1); m[o + 9] = 0; m[o + 10] = dz / (d || 1); m[o + 11] = 0; m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1; B3.rgb(i, b * (COLD[0] + (PALE[0] - COLD[0]) * cl), b * (COLD[1] + (PALE[1] - COLD[1]) * cl), b * (COLD[2] + (PALE[2] - COLD[2]) * cl)) } B3.size(PUFFS) } else if (this.puffs.n) this.puffs.size(0)
    if (this.haze.visible = k > .004) { this.haze.position.copy(p); this.hm.color.setRGB(this.tint.r * .86, this.tint.g * .93, this.tint.b * 1.02); this.hm.opacity = k; this.mist.offset.set((t * .035) % 1, (t * .011) % 1) }
    // flakes live in a box that travels with the eye and wraps, stretched along the wind
    const amt = max(k, .3 * ss(-90, -5, out)), n = amt > .02 ? Math.round(FLAKES * amt) : 0; if (n !== this.flakes.n && (n === 0 || abs(n - this.flakes.n) > 12 || n === FLAKES)) this.flakes.size(n)
    if (this.flakes.n) { this.fm.color.copy(this.tint).multiplyScalar(1.7); const F = this.fp, m = this.flakes.a, gust = 1 + .18 * sin(t * .9), wx = WIND.x * WIN * t, wy = WIND.y * WIN * t, wz = WIND.z * WIN * t, H = BOX / 2, wrap = v => v - Math.floor(v / BOX) * BOX - H
      for (let i = 0; i < this.flakes.n; i++) { const j = i * 4, s = F[j + 3], v = .75 + s * .5, sw = sin(t * 1.7 + s * 40) * .5, x = wrap(F[j] * BOX + wx * v - p.x + sw), y = wrap(F[j + 1] * BOX + wy * v * 1.6 - p.y + sw * .5), z = wrap(F[j + 2] * BOX + wz * v - p.z), d = hypot(x, y, z), w = (.03 + .034 * s) * ss(.8, 2.2, d) * ss(H * 1.15, H * .75, d) * (1 + d * .04), l = (.4 + .7 * s) * gust * (w > 0 ? 1 : 0)
        let a = y * WIND.z - z * WIND.y, b = z * WIND.x - x * WIND.z, c = x * WIND.y - y * WIND.x; const q = hypot(a, b, c) || 1, o = i * 16; a /= q; b /= q; c /= q; m[o] = a * w; m[o + 1] = b * w; m[o + 2] = c * w; m[o + 3] = 0; m[o + 4] = WIND.x * l; m[o + 5] = WIND.y * l; m[o + 6] = WIND.z * l; m[o + 7] = 0; m[o + 8] = x / (d || 1); m[o + 9] = y / (d || 1); m[o + 10] = z / (d || 1); m[o + 11] = 0; m[o + 12] = p.x + x; m[o + 13] = p.y + y; m[o + 14] = p.z + z; m[o + 15] = 1 }
      this.flakes.sent() }
  }
}
