// Draws any player: legs and terrain from people/anim.js, everything above the belt worked out here so both hands really hold what the player carries.
// Two spaces: the WORLD group (feet, turned to where the LEGS face) and BODY space inside it (metres of a 1.82 m person, hips not tilted yet).
// A whole-body tilt (flip, dive, glide) is put on the hips and the gun at the very end, so aiming never has to know about it.
import * as THREE from 'three'
import { createCharacter } from '../people/character.js'
import { Animator } from '../people/anim.js'
import { applyEmote } from '../net/emotes.js'
import { cleanLook, COLORS } from '../../shared/online.js'
import { WEAPONS, ITEMS, REACTS, F, cleanText } from '../../shared/royale.js'
import { makeGun } from './guns.js'
import { makeGlider } from './scenery.js'

const { sin, cos, PI, atan2, hypot, sqrt, abs, min, max, asin } = Math, V = () => new THREE.Vector3(), QN = () => new THREE.Quaternion()
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, wrap = a => atan2(sin(a), cos(a)), smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x) }, mix = (a, b, t) => a + (b - a) * t
const rx = (q, a) => q.set(sin(a / 2), 0, 0, cos(a / 2)), ry = (q, a) => q.set(0, sin(a / 2), 0, cos(a / 2)), rz = (q, a) => q.set(0, 0, sin(a / 2), cos(a / 2))
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k)
const NEAR = 25, FAR = 420, TAG = 130

// A hand in the space of the thing it holds: fdir = where the fingers point, side = the way the back of a right hand (palm of a left hand) looks.
function grip(fdir, side, along, off) {
  const y = V().set(...fdir).normalize().negate(), x = V().set(...side); x.addScaledVector(y, -x.dot(y)).normalize(); const z = V().crossVectors(x, y)
  return { q: QN().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)), at: V().copy(y).multiplyScalar(along).addScaledVector(x, off) } // at: from the held point to the wrist
}
const G_TRIGGER = grip([-.16, -.34, -.93], [1, .05, 0], .074, .03)   // right hand on a pistol grip or the wrist of a stock
const G_FOREND = grip([.66, .16, -.72], [-.1, 1, 0], .07, -.042)     // left hand under the forend, palm up
const G_WRAP = grip([.62, -.22, -.75], [.7, .1, .6], .064, -.05)     // left hand round the right one on a pistol
const G_SHAFT_R = grip([-.1, -1, -.25], [1, 0, 0], .072, .024), G_SHAFT_L = grip([.35, -1, -.25], [1, .3, 0], .072, -.024) // hockey stick
const G_CUP = grip([-.22, -.10, -.97], [1, .1, -.2], .070, .058)     // food: the right hand round its side
const G_BOARD = grip([.35, .3, -.88], [.3, 1, .1], .08, -.03)        // the building plan on the left hand
const SLING = V().set(-.42, .907, 0), BACK = QN() // slung on the back: flat, muzzle over the left shoulder
{ const x = V().set(0, 0, 1), z = SLING.clone().negate(); BACK.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, V().crossVectors(z, x), z)) }

// ---- what each thing is like to hold: measured once from its model
const INFO = new Map(), box = new THREE.Box3()
function infoOf(key, o) {
  let i = INFO.get(key); if (i) return i
  o.updateMatrixWorld(true); box.setFromObject(o); const u = o.userData || {}, sh = WEAPONS[key]?.shape, back = Number.isFinite(box.max.z) ? box.max.z : .3
  const kind = key === '' ? 'stick' : has(ITEMS, key) ? 'food' : sh === 'pistol' || sh === 'revolver' ? 'hand' : sh === 'launcher' ? 'tube' : back < .13 ? 'short' : 'long'
  i = { kind, stock: clamp(back, .2, .37), top: clamp(u.sight?.y || box.max.y || .08, .03, .24), sx: u.sight?.x || 0, sup: V().copy(u.support || { x: 0, y: .02, z: -.34 }), muz: V().copy(u.muzzle || { x: 0, y: .05, z: -.7 }), len: u.length || max(.3, box.max.z - box.min.z), mid: ((box.max.z + box.min.z) / 2) || 0, two: u.two !== false }
  INFO.set(key, i); return i
}
// Building plan: one small board, shared by everybody
let boardGeo = null, boardMat = null
function makeBoard() {
  if (!boardGeo) { boardGeo = new THREE.BoxGeometry(.3, .012, .22); boardMat = new THREE.MeshStandardMaterial({ color: '#2f7fc8', roughness: .55, emissive: '#1d5fa0', emissiveIntensity: .35 }) }
  return new THREE.Mesh(boardGeo, boardMat)
}
// Which colour a player has when nobody says: the same on every screen
export const colorOf = id => { let i = 0; for (const c of String(id)) i = i * 31 + c.charCodeAt(0) >>> 0; return COLORS[i % COLORS.length] }

// Pose targets, eased every frame. pocket 1 = butt in the right shoulder, 0 = the grip at x,y,z from the middle of the shoulders. pk: how much the gun follows the pitch.
const P0 = { x: .12, y: -.3, z: -.3, yaw: 0, pitch: 0, roll: 0, up: -.06, pocket: 1, pk: 1, blade: .6, lean: .06, aim: 0, crouch: 0, tilt: 0, hold: 1 }, KEYS = Object.keys(P0), T = { ...P0 }
const set = (x, y, z, yaw, pitch, roll, pocket, pk, blade) => { T.x = x; T.y = y; T.z = z; T.yaw = yaw; T.pitch = pitch; T.roll = roll; T.pocket = pocket; T.pk = pk; T.blade = blade }

// scratch: nothing is made per frame
const Qa = QN(), Qs = QN(), Qc = QN(), Qn = QN(), Qh = QN(), Qg = QN(), Qw = QN(), q1 = QN(), q2 = QN(), qi = QN(), Qb = QN(), I = QN()
const C = V(), SL = V(), SR = V(), MID = V(), EYE = V(), G = V(), W = V(), v1 = V(), v2 = V(), v3 = V(), HP = V()
const S = { mode: 'foot', speed: 0, vy: 0, grounded: true, turn: 0, world: null }
let lastBuild = -1e9 // one new body per 30 ms, so a full server joining does not stall a frame
const clock = () => globalThis.performance ? performance.now() : Date.now()

export class Avatar {
  constructor(ctx, { id = '', name = '', look, me = false, bot, color } = {}) {
    this.ctx = ctx || {}; this.id = String(id); this.me = !!me; this.bot = bot ?? /^b\d/.test(this.id); this.name = cleanText(name, 20); this.color = /^#[0-9a-f]{6}$/i.test(color) ? color : colorOf(this.id)
    this.look = this.adult(look); this.chars = [null, null]; this.rigs = [null, null]; this.shells = [null, null]; this.lod = -1; this.anim = null
    const g = this.group = new THREE.Group(); g.name = 'player'; g.visible = false; g.rotation.order = 'YXZ'
    this.body = new THREE.Group(); g.add(this.body) // body space: scaled to the person
    this.guns = new Map(); this.held = null; this.gun = null; this.info = null; this.glider = null; this.board = null; this.onBack = false
    this.c = { ...P0 }; this.legYaw = 0; this.cross = 0; this.rev = false; this.turning = false; this.vx = this.vz = this.yawRate = 0; this.px = this.pz = this.pyaw = 0; this.fresh = true; this.acc = 0; this.tick = Math.random() * 4 | 0
    this.kick = 0; this.kickBack = 0; this.kickUp = 0; this.shotT = 9; this.swingT = -1; this.swingDir = 1; this.swungT = 9; this.flipT = -1; this.wasDouble = false; this.tuckOnly = false; this.hurtT = 9; this.hurtSide = 1; this.emote = null; this.reloadT = 0; this.reloadN = 1; this.time = Math.random() * 20; this.mode = ''; this.modeT = 0; this._show = true; this.tag = null
    // feet stand on whatever is drawn under them: ground, bridge, roof, or a built ramp. Over an edge the foot stays level.
    const self = this; this.ground = { heightAt(x, z, y) { const a = self.ctx.arena; if (a?.ground) { const h = a.ground(x, z, y, .45); return h > y - .5 ? h : y } return self.ctx.world.heightAt(x, z, y) } }
    this.setHeld(''); if (this.ctx.scene?.add) (this.ctx.root || this.ctx.scene).add(g)
  }
  adult(l) { const q = cleanLook(l || {}); q.kid = false; q.height = clamp(q.height, 1.7, 2.02); q.name = this.name; q.faceImage = null; return q }
  setLook(l) { this.look = this.adult(l); for (const c of this.chars) c?.setLook(this.look) }
  get visible() { return this.group.visible }
  set visible(v) { this._show = !!v; if (!v) this.group.visible = false }

  // ---- bodies: near (15k triangles) and far (2k). Each is made the first time it is needed, then kept.
  wear(lod) {
    if (this.lod === lod) return true
    let c = this.chars[lod]
    if (!c) { const t = clock(); if (!this.me && t - lastBuild < 30) return this.lod >= 0; lastBuild = t; c = this.chars[lod] = createCharacter(this.look, { lod }) }
    if (this.lod >= 0) this.chars[this.lod].group.removeFromParent()
    this.lod = lod; c.group.position.set(0, 0, 0); c.group.rotation.set(0, 0, 0); this.group.add(c.group); this.body.scale.setScalar(c.scale)
    // the Animator reads the ground through char.group: hand it the group that has the world position
    const rig = this.rigs[lod] ||= Object.create(c, { group: { value: this.group } }); if (this.anim) this.anim.char = rig; else this.anim = new Animator(rig)
    if (!this.tag && !this.me && !this.bot && this.name) this.makeTag(c.scale)
    return true
  }
  makeTag(scale) {
    if (typeof document === 'undefined') return
    const cv = document.createElement('canvas'), g = cv.getContext('2d'), font = '800 44px "Avenir Next", "Segoe UI", Roboto, Arial, sans-serif'; g.font = font
    const w = cv.width = Math.min(620, Math.ceil(g.measureText(this.name).width) + 84); cv.height = 72
    g.font = font; g.textBaseline = 'middle'; g.fillStyle = 'rgba(16,24,32,.72)'; g.beginPath(); g.roundRect(2, 4, w - 4, 64, 32); g.fill(); g.lineWidth = 4; g.strokeStyle = this.color; g.stroke()
    g.fillStyle = this.color; g.beginPath(); g.arc(34, 36, 12, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillText(this.name, 56, 38, w - 78) // drawn as text: a name can never become markup
    const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace
    this.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, toneMapped: false })); this.tag.userData.r = w / 72; this.tag.position.y = 2.12 * scale; this.tag.renderOrder = 5; this.group.add(this.tag)
  }

  // ---- what is in the hands
  setHeld(key) {
    key = key && (has(WEAPONS, key) || has(ITEMS, key)) ? key : ''
    if (key === this.held) return
    this.held = key; let o = this.guns.get(key)
    if (!o) { try { o = makeGun(key) } catch { } o ||= new THREE.Group(); this.guns.set(key, o) }
    if (this.gun) this.gun.removeFromParent()
    o.position.set(0, 0, 0); o.quaternion.identity(); this.info = infoOf(key, o); this.gun = o; this.body.add(o); this.kick = 0; this.swingT = -1; this.reloadT = 0
    this.c.y -= .22; this.c.up -= .16; this.c.pitch -= .7; this.c.aim = 0 // comes up from below
  }
  fire() { const w = WEAPONS[this.held]; this.shotT = 0; this.emote = null; if (!w) return; this.kick = min(1.5, this.kick * .6 + 1); this.kickBack = clamp(w.kick * 1.15, .014, .085); this.kickUp = clamp(w.kick * 2.2, .015, .17); this.kickRoll = (Math.random() - .5) * this.kickUp * .5 }
  // Back and forth: a second swing right after the first comes from the other side, like clearing the crease
  swing() { this.emote = null; this.swingDir = this.swungT < .35 ? -this.swingDir : 1; this.swingT = 0; this.sy0 = this.c.yaw; this.sp0 = this.c.pitch }
  react(e) { e = typeof e === 'number' ? REACTS[e] : e; if (REACTS.includes(e)) this.emote = { e, t: 0 } }
  hurt() { this.hurtT = 0; this.hurtSide = Math.random() < .5 ? -1 : 1 }
  reload(secs = 1.5) { this.reloadT = this.reloadN = clamp(+secs || 0, 0, 5) } // optional: the left hand works the magazine
  muzzle(out) {
    if (this.group.visible && this.lod >= 0 && !this.onBack) { this.gun.updateWorldMatrix(true, false); return out.copy(this.info.muz).applyMatrix4(this.gun.matrixWorld) }
    const g = this.group.position, a = this.pyaw; return out.set(g.x + sin(a) * .8 + cos(a) * .12, g.y + 1.42, g.z - cos(a) * .8 + sin(a) * .12)
  }

  // ---- every frame. s: the smoothed pose; distance to the camera
  update(dt, s, distance = 0) {
    dt = clamp(+dt || 0, 0, .1); const g = this.group, fl = s ? s.flags | 0 : 0
    if (!this._show || !s || s.alive === false || fl & F.plane || !(distance < FAR) || !Number.isFinite(s.x + s.y + s.z + s.yaw + s.pitch)) { g.visible = false; this.fresh = true; return }
    if (s.held !== undefined && s.held !== this.held) this.setHeld(s.held)
    if (!this.wear(this.me ? 0 : distance < (this.lod === 0 ? NEAR + 3 : NEAR) ? 0 : 1)) return
    if (this.fresh) { this.px = s.x; this.pz = s.z; this.pyaw = s.yaw; this.legYaw = s.yaw; this.vx = this.vz = this.yawRate = 0; this.emote = null; this.flipT = this.swingT = -1; this.hurtT = 9; this.kick = 0 }
    // which way the feet go comes from the positions: the pose only carries a speed
    if (dt > 0) { const x = (s.x - this.px) / dt, z = (s.z - this.pz) / dt, k = 1 - Math.exp(-14 * dt); if (hypot(x, z) < 60) { this.vx += (x - this.vx) * k; this.vz += (z - this.vz) * k } this.yawRate += (clamp(wrap(s.yaw - this.pyaw) / dt, -8, 8) - this.yawRate) * k }
    this.px = s.x; this.pz = s.z; this.pyaw = s.yaw; g.visible = true; g.position.set(s.x, s.y, s.z)
    this.shotT += dt; this.swungT += dt; this.hurtT += dt
    const every = distance > 100 ? 4 : distance > 40 ? 2 : 1; this.acc += dt
    if (this.fresh || ++this.tick % every === 0) { this.animate(min(this.acc, .1), s, fl, distance); this.acc = 0; this.fresh = false }
    if (this.sink) g.position.y = this.sink
    if (this.tag) { const t = this.tag; t.visible = distance < TAG; if (t.visible) { const h = .2 * max(1, distance / 13); t.scale.set(h * t.userData.r, h, 1); t.material.opacity = clamp((TAG - distance) / 25, 0, 1) } }
    this.showFlash(distance)
  }
  // A white shell over the body for a tenth of a second. Drawn once, unseen, when a body is new, so its shader is ready before the first hit.
  showFlash(distance) {
    let f = this.shells[this.lod]; const m = this.chars[this.lod].mesh
    if (!f) { f = this.shells[this.lod] = new THREE.SkinnedMesh(m.geometry, this.flashMat ||= new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); f.bind(m.skeleton, m.bindMatrix); f.boundingSphere = m.boundingSphere; f.castShadow = f.receiveShadow = false; f.renderOrder = 3; m.parent.add(f); this.warm = 2 }
    const a = this.hurtT < .13 ? .74 * (1 - this.hurtT / .13) + .1 : 0; if (this.warm > 0) this.warm--; f.visible = a > 0 && distance < 200 || this.warm > 0; this.flashMat.opacity = a
    if (f.geometry !== m.geometry) f.geometry = m.geometry
  }

  animate(dt, s, fl, distance) {
    const A = this.anim, ch = A.char, b = ch.bones, c = this.c, g = this.group, info = this.info, yaw = s.yaw, snap = this.fresh
    const mode = fl & F.dive ? 'dive' : fl & F.glide ? 'glide' : fl & F.swim ? 'swim' : 'foot', ground = !!(fl & F.ground), aim = !!(fl & F.aim), build = !!(fl & F.build)
    this.time += dt; if (mode !== this.mode) { this.mode = mode; this.modeT = 0 } this.modeT += dt; this.sink = 0
    if (mode !== 'foot') this.emote = null
    if (this.glider) this.glider.visible = mode === 'glide'
    if (mode === 'dive' || mode === 'glide') { this.legYaw = yaw; g.rotation.set(0, -yaw, 0); this.sky(dt, s, mode, b, A, ch); this.sling(b, true); return }
    if (mode === 'swim') return this.swim(dt, s, A, ch, b, yaw)

    // ---- legs. They face where the feet go, at most about 50 degrees off the aim; the rest is stepped sideways, and past that they run in reverse.
    const speed = min(abs(+s.speed || 0), 12), sprint = !!(fl & F.sprint) && speed > 5 && !aim, moving = speed > .5, gunKind = info.kind, long = gunKind === 'long' || gunKind === 'short' || gunKind === 'tube'
    let rel = moving && hypot(this.vx, this.vz) > .4 ? wrap(atan2(this.vx, -this.vz) - yaw) : 0, off = 0, cross = 0, step = speed
    if (moving) {
      const a = abs(rel); if (!this.rev && a > 1.85) this.rev = true; else if (this.rev && a < 1.4) this.rev = false
      const r = this.rev ? wrap(rel + PI) : rel; off = clamp(r, -.6, .85); cross = clamp(r - off, -1, 1); this.turning = true
    } else {
      this.rev = false; off = this.emote ? 0 : long ? .34 : gunKind === 'stick' ? .12 : .1; const e = abs(wrap(this.legYaw - yaw - off)) // standing: the feet stay put until the body has turned far enough, then shuffle round
      if (e > .75 || aim !== this.wasAim || this.emote) this.turning = true; else if (e < .05) this.turning = false
      step = this.turning && e > .12 && !this.emote ? .75 : 0
    }
    this.wasAim = aim; const k = snap ? 1 : 1 - Math.exp(-(moving ? 13 : 9) * dt)
    if (this.turning || snap) this.legYaw += wrap(yaw + off - this.legYaw) * k
    this.legYaw = yaw + clamp(wrap(this.legYaw - yaw), -1.25, 1.25); this.cross += (cross - this.cross) * k; const d = wrap(yaw - this.legYaw); g.rotation.set(0, -this.legYaw, 0)
    S.mode = 'foot'; S.speed = step; S.vy = clamp(+s.vy || 0, -30, 30); S.grounded = ground; S.turn = 0
    const w = this.ctx.world; S.world = distance < 45 && ground && w && (this.ctx.arena?.ground || abs(w.heightAt(s.x, s.z, s.y) - s.y) < .3) ? this.ground : null
    if (this.rev && dt > 0) { // the leg cycle backwards: wind it back twice as far as the Animator is about to go on
      const p = A.phase, from = A.phase = ((p - 2 * (this.hz || 0) * dt) % 1 + 1) % 1; A.update(dt, S); this.hz = ((A.phase - from + 1) % 1) / dt
    } else { const p = A.phase; A.update(dt, S); if (dt > 0) this.hz = ((A.phase - p + 1) % 1) / dt }

    if (this.emote) {
      if (speed < .6 && ground && !aim && applyEmote(A, this.emote, dt)) { this.sling(b, true); return }
      this.emote = null
    }
    // ---- flip on the second jump: a somersault toward where you run, only a tuck when you are busy shooting
    const dbl = !!(fl & F.double) && !ground; if (dbl && !this.wasDouble) { this.flipT = 0; this.tuckOnly = aim || this.shotT < .35 || this.swingT >= 0; this.flipSign = this.rev ? 1 : -1 } this.wasDouble = dbl
    let tuck = 0, spin = 0; if (this.flipT >= 0) { this.flipT += dt; const f = this.flipT / .56; if (f >= 1 || ground) this.flipT = -1; else { tuck = sin(PI * min(1, f * 1.08)); if (!this.tuckOnly) spin = this.flipSign * 2 * PI * smooth(f) } }

    // ---- where everything wants to be
    this.targets(gunKind, info, speed, sprint, aim, build, tuck > .2 && !this.tuckOnly); T.crouch = fl & F.crouch && ground ? 1 : 0; T.aim = aim && !sprint ? 1 : 0; T.hold = 1
    const hold = !build && gunKind !== 'food'
    T.lean = sprint ? .30 : moving ? (this.rev ? -.02 : .12) * min(1, speed / 5) + .03 : .05; if (T.crouch) T.lean += .20
    const kk = snap ? 1 : 1 - Math.exp(-13 * dt), kf = snap ? 1 : 1 - Math.exp(-20 * dt); for (let i = 0; i < KEYS.length; i++) { const n = KEYS[i]; c[n] += (T[n] - c[n]) * (n === 'aim' || n === 'up' ? kf : kk) }
    let twist = 0, swung = 0
    if (this.swingT >= 0) { // the stick: wind up, through, and round. The hands and the chest follow the blade.
      this.swingT += dt; const f = this.swingT / .4, D = this.swingDir, a = smooth(f / .3), h = smooth((f - .24) / .42)
      c.yaw = mix(mix(this.sy0, -2.0 * D, a), 1.75 * D, h); c.pitch = mix(mix(this.sp0, .75, a), .35, h) - .82 * sin(PI * h); c.x = .06 + .30 * sin(c.yaw * .62); c.z = -.33 * cos(c.yaw * .5) - .04; c.y = -.12 - .22 * sin(PI * h); c.pocket = 0; c.pk = .55; c.blade = clamp(c.yaw * .55, -1, 1); c.lean = .06 + .26 * sin(PI * h); swung = sin(PI * min(1, f * 1.1))
      if (f >= 1) { this.swingT = -1; this.swungT = 0 }
    }
    this.kick *= Math.exp(-dt * (this.kickBack > .04 ? 9 : 15)); const ph = 2 * PI * A.phase, move = smooth(speed / 2), sway = sin(ph) * move
    const flinch = this.hurtT < .3 ? sin(PI * this.hurtT / .3) : 0

    // ---- torso: hips face the legs, the chest faces the aim (bladed for a long gun), the spine shares the difference
    const p = clamp(s.pitch, -1.45, 1.45), cr = c.crouch, legsOff = -d
    let blade = clamp(c.blade, legsOff - 1.05, legsOff + 1.05); if (sprint) twist = -sin(ph) * .16
    ry(Qa, -d); Qc.copy(Qa).multiply(rz(q1, -sin(rel) * .09 * min(1, speed / 4))).multiply(rx(q1, p * mix(.34, .52, c.pocket) - (c.lean + .09 * c.aim * c.pocket) + this.kick * this.kickUp * .35 + flinch * .16)).multiply(ry(q1, -blade - twist - flinch * .22 * this.hurtSide))
    Qs.identity().slerp(Qc, .5)
    Qh.copy(Qa).multiply(ry(q1, gunKind === 'long' ? -.04 * c.aim : 0)).multiply(rx(q1, p * .86 - .05 * c.aim * c.pocket + flinch * .25 + .012 * sin(this.time * 2.4))).multiply(rz(q1, -(.08 + .24 * c.aim) * c.pocket * (long ? 1 : 0)))
    Qn.copy(Qc).slerp(Qh, .5).multiply(rx(q1, -.34 * c.aim * c.pocket)) // the neck goes forward and down, cheek on the stock

    // ---- legs again, with the stance, the sidestep, the crouch and the tuck
    const sw = -b.hips.position.x, still = 1 - smooth(speed / 1.4), sc = sin(this.cross), cc = cos(this.cross), fight = still * (long ? 1 : .7), st = max(fight * .12, cr * .20, swung * .20 * still), wide = fight * .045 + cr * .05 + tuck * .02 + swung * .05 * still
    let hip = mix(b.hips.position.y, .60 - .03 * move, cr) - fight * .012; hip -= flinch * .04 + swung * .07
    if (S.world && (st > .03 || abs(sc) > .1)) for (let i = 0; i < 2; i++) { const L = A.feet[i], e = L.s * ch.leg; L.y += clamp((this.under(ch.scale, e + L.s * wide - L.z * sc, L.z * cc + L.s * st, s.y) - this.under(ch.scale, e, L.z, s.y)) / ch.scale, -.2, .2) } // on a slope the moved foot has another height
    for (let i = 0; i < 2; i++) { const L = A.feet[i], x = sw + L.s * wide - L.z * sc, z = L.z * cc + L.s * st, y = L.y; hip = min(hip, y + sqrt(max(.03, .872 ** 2 - x * x - z * z))) }
    for (let i = 0; i < 2; i++) {
      const L = A.feet[i], s2 = L.s; let x = sw + s2 * wide - L.z * sc, z = L.z * cc + s2 * st, y = hip - L.y, pt = L.pitch
      if (cr > .3 && still > .5 && s2 > 0) pt -= .55 * cr * still // the back foot up on its toes
      if (tuck > 0) { x = mix(x, s2 * .05, tuck); z = mix(z, -.13 + s2 * .03, tuck); y = mix(y, .46, tuck); pt = mix(pt, -.5, tuck) }
      A.leg(b, L, x, y, z, pt, L.roll)
    }
    HP.set(-sw, hip, 0); b.hips.position.copy(HP); b.spine.quaternion.copy(Qs); b.chest.quaternion.copy(qi.copy(Qs).invert().multiply(Qc)); b.neck.quaternion.copy(qi.copy(Qc).invert().multiply(Qn)); b.head.quaternion.copy(qi.copy(Qn).invert().multiply(Qh))
    this.frame(ch); EYE.set(0, .21, 0).applyQuaternion(Qc).add(C).add(v1.set(0, .086, 0).applyQuaternion(Qn)).add(v1.set(.032, .072, -.10).applyQuaternion(Qh))

    // ---- hands
    if (build) this.plan(b, A, s, d, p)
    else if (!hold) { // food on one hand, the other arm swings
      ry(Qg, -d); G.set(.17, -.27 + .02 * sin(ph * 2) * move, -.33).applyQuaternion(Qg).add(MID); Qw.copy(Qg).multiply(G_CUP.q); W.copy(G_CUP.at).applyQuaternion(Qg).add(G); this.hand(b, A, 1, SR, W, Qw, 1.05); this.put(false)
    } else this.aimGun(b, A, info, d, p, sway, move)

    if (spin) { // turn the whole body about its middle, the gun with it
      rx(Qb, spin); v1.set(0, hip - .02, -.06); b.hips.quaternion.copy(Qb); b.hips.position.sub(v1).applyQuaternion(Qb).add(v1)
      if (!this.onBack) { const o = this.gun; o.position.sub(v1).applyQuaternion(Qb).add(v1); o.quaternion.premultiply(Qb) }
    }
    if (build) this.sling(b, true)
    if (this.reloadT > 0) this.reloadT -= dt
  }

  // Where the hands want the thing, by kind and by what the player does. Fills T.
  targets(kind, info, speed, sprint, aim, build, tucked) {
    const run = smooth((speed - 1.5) / 3)
    if (kind === 'stick') {
      if (sprint || tucked) set(.19, -.42, -.12, -1.05, .42, 0, 0, .1, .15) // carried across the body, blade up
      else { const y = -.25 + .03 * run; set(.13, y, -.15, -.42 - .15 * run, -asin(clamp((1.40 + y - .28 - .41 * this.c.crouch) / max(1, info.len - .1), .1, .95)) + .3 * run, 0, 0, .12, .34) } // the blade just over the ground
    } else if (kind === 'hand') { if (sprint || tucked) set(.13, -.33, -.27, -.35, -.75, 0, 0, .1, .1); else if (aim) set(.035, .06, -.47, 0, 0, 0, 0, 1, .08); else set(.05, -.13 - .02 * run, -.41, 0, -.06 * run, 0, 0, 1, .16) }
    else if (kind === 'short') { if (sprint || tucked) set(.15, -.36, -.23, -1.0, -.4, 0, 0, .1, .2); else if (aim) set(.08, -.01, -.33, 0, 0, 0, 0, 1, .35); else set(.13, -.19, -.27, -.03, -.02, 0, 0, 1, .38) }
    else if (kind === 'tube') { if (sprint || tucked) set(.16, -.30, -.22, -1.0, -.35, 0, 0, .1, .1); else set(.17, .05, -.17, 0, aim ? 0 : -.04, 0, 0, 1, .42) }
    else { if (sprint || tucked) set(.16, -.30, -.22, -1.12, -.42, .12, 0, .1, .1); else set(.12, -.1, -.3, aim ? 0 : -.03 * run, aim || this.shotT < 1 ? 0 : -.17 + .10 * run, 0, 1, 1, aim ? .58 : .62) } // muzzle a little low until there is something to shoot at
    T.up = aim ? .0 : -.045 - .02 * run
  }

  // ---- gun: first where it points, then where it sits, then both arms to it
  aimGun(b, A, info, d, p, sway, move) {
    const c = this.c, k = this.kick, sup = info.sup, pk = c.pk, rl = this.reloadT > 0 ? smooth(min(1, (this.reloadN - this.reloadT) * 6, this.reloadT * 6)) : 0
    ry(Qg, -(d + c.yaw + sway * .02)).multiply(rx(q1, p * pk + c.pitch + k * this.kickUp + rl * .28)).multiply(rz(q1, c.roll + sway * .025 + (k * this.kickRoll || 0) - rl * .35))
    v2.set(0, 0, -1).applyQuaternion(Qg)
    G.set(c.x, c.y, c.z).applyQuaternion(rx(q1, p * pk * .9)).applyQuaternion(Qa).add(MID)
    if (c.pocket > .01) { W.set(-.05, c.up, -.03).applyQuaternion(Qa).add(SR).addScaledVector(v2, info.stock); G.lerp(W, c.pocket) }
    if (c.aim > .01 && info.kind !== 'stick') { // sights to the eye: shift the gun across its own line until it lies under the right eye
      v3.set(0, 1, 0).applyQuaternion(Qg); v1.copy(EYE).sub(G); const up = clamp(v1.dot(v3) - info.top - .022, -.1, info.kind === 'hand' ? .22 : .19); v3.multiplyScalar(up * c.aim); W.set(1, 0, 0).applyQuaternion(Qg); v3.addScaledVector(W, clamp(v1.dot(W) - info.sx, -.08, .06) * c.aim); G.add(v3)
    }
    const stick = info.kind === 'stick'; G.addScaledVector(v2, stick ? .22 : -k * this.kickBack)
    const R = stick ? G_SHAFT_R : G_TRIGGER, L = stick ? G_SHAFT_L : info.kind === 'hand' ? G_WRAP : G_FOREND
    // right hand; it works the bolt or lever between shots
    Qw.copy(Qg).multiply(R.q); W.copy(R.at); if (stick) W.z += .22; const w = WEAPONS[this.held], act = w && (w.shape === 'bolt' || w.shape === 'lever') ? sin(PI * clamp((this.shotT - .16) / (w.rate * .62), 0, 1)) : 0; if (act > 0) { W.y += .06 * act; W.x += .05 * act; W.z += .05 * act }
    W.applyQuaternion(Qg).add(G); this.hand(b, A, 1, SR, W, Qw, 1.5)
    // left hand: slides back along the forend when the arm is too short, pumps, or goes for a fresh magazine
    v1.copy(SL).sub(G).applyQuaternion(qi.copy(Qg).invert())
    if (info.kind === 'hand') v3.set(-.012, -.045, -.012); else { v3.copy(sup); if (stick) v3.z = -.10; else if (info.kind === 'tube') v3.y += .035 }
    v3.add(L.at); if (w?.shape === 'shotgun' && w.single) v3.z += .1 * sin(PI * clamp((this.shotT - .12) / .4, 0, 1))
    const dx = v3.x - v1.x, dy = v3.y - v1.y; v3.z = max(v3.z, v1.z - sqrt(max(0, .548 ** 2 - dx * dx - dy * dy)))
    if (rl > 0) { const f = (this.reloadN - this.reloadT) / this.reloadN, dip = sin(PI * clamp((f * 2) % 1, 0, 1)) * rl; v3.x -= .05 * dip; v3.y -= .06 * rl + .2 * dip; v3.z += (.12 - v3.z * .35) * rl }
    Qw.copy(Qg).multiply(L.q); W.copy(v3).applyQuaternion(Qg).add(G); this.hand(b, A, 0, SL, W, Qw, stick ? 1.55 : info.kind === 'hand' ? 1.3 : 1.15)
    this.put(false)
  }
  // Building: the gun on the back, the plan on the left hand, the right one pointing at the spot
  plan(b, A, s, d, p) {
    ry(Qg, -d); G.set(-.10, -.23, -.34).applyQuaternion(Qg).add(MID); const o = this.board ||= makeBoard(); if (o.parent !== this.body) this.body.add(o); o.visible = true; o.position.copy(G); o.quaternion.copy(Qg).multiply(rx(q1, .5))
    Qw.copy(Qg).multiply(G_BOARD.q); W.copy(G_BOARD.at).applyQuaternion(Qg).add(G); this.hand(b, A, 0, SL, W, Qw, .5)
    const u = clamp(1 - this.shotT / .25, 0, 1); G.set(.12, -.1, -.44 - .06 * u).applyQuaternion(rx(q1, p * .7)).applyQuaternion(Qg).add(MID); Qw.copy(Qg).multiply(rx(q1, PI / 2 + p * .7)); this.hand(b, A, 1, SR, G, Qw, .25)
  }
  // The held thing: in the hands at G and Qg, or slung
  put(back) { const o = this.gun; if (this.board && !back) this.board.visible = false; this.onBack = back; o.visible = true; if (!back) { o.position.copy(G); o.quaternion.copy(Qg) } }
  sling(b, back) {
    this.put(back); const o = this.gun; if (this.info.kind === 'food') { o.visible = false; return }
    qi.copy(b.hips.quaternion).multiply(b.spine.quaternion); v1.set(0, .124, 0).applyQuaternion(b.hips.quaternion).add(b.hips.position).add(v2.set(0, .204, 0).applyQuaternion(qi)); qi.multiply(b.chest.quaternion)
    o.quaternion.copy(qi).multiply(BACK); const l = this.look; v2.copy(SLING).multiplyScalar(this.info.mid + .02); v2.z += .172 + .05 * l.build + (l.top === 'parka' ? .04 : l.top === 'hoodie' ? .015 : 0); v2.y -= .03; o.position.copy(v2).applyQuaternion(qi).add(v1)
  }
  // height of the ground under a point of leg space
  under(k, x, z, y) { const g = this.group, a = g.rotation.y, c = cos(a), n = sin(a); return this.ground.heightAt(g.position.x + k * (x * c + z * n), g.position.z + k * (z * c - x * n), y) }
  // Chest and shoulders in body space, from HP, Qs and Qc
  frame(ch) { C.set(0, .204, 0).applyQuaternion(Qs).add(HP); C.y += .124; const r = ch.shoulder; SL.set(-r, .155, 0).applyQuaternion(Qc).add(C); SR.set(r, .155, 0).applyQuaternion(Qc).add(C); MID.addVectors(SL, SR).multiplyScalar(.5) }
  // One arm: wrist to at, hand turned to q. Part of the hand's roll goes into the forearm, so a sleeve never wrings.
  hand(b, A, i, from, at, q, curl) {
    const L = A.feet[i], up = b[L.upper], fo = b[L.fore], ha = b[L.hand]
    v1.copy(at).sub(from).applyQuaternion(qi.copy(Qc).invert()); b[L.clav].quaternion.identity(); A.reach(b, L, v1.x, v1.y, v1.z)
    q1.copy(Qc).multiply(up.quaternion).multiply(fo.quaternion).invert().multiply(q); const tw = wrap(2 * atan2(q1.y, q1.w)) * .55
    fo.quaternion.multiply(ry(q2, tw)); ha.quaternion.copy(ry(q2, -tw)).multiply(q1); b[L.fingers].rotation.set(0, 0, -L.s * curl)
  }

  // ---- in the air: belly down with the arms in the wind, or hanging under the bunnyhug
  sky(dt, s, mode, b, A, ch) {
    ch.resetPose(); A.mode = 'foot'; A.air = .3; A.speed = 0; const t = this.time, dive = mode === 'dive', bank = clamp(this.yawRate * .22, -.6, .6), kIn = smooth(this.modeT / .35), p = clamp(s.pitch, -1.2, .6)
    this.bank = this.fresh ? 0 : (this.bank || 0) + (bank - (this.bank || 0)) * (1 - Math.exp(-6 * dt)); this.rev = false; this.flipT = -1; this.wasDouble = true
    if (dive) {
      const down = smooth(-p / .9), f = sin(t * 23) * .012 + sin(t * 31.7) * .008 // how far the head goes down; the wind shakes sleeves
      rx(Qb, -mix(1.36, 1.95, down) * mix(.5, 1, kIn)).premultiply(rz(q1, -this.bank)); Qs.copy(rx(q1, .14)); Qc.copy(rx(q1, .24)); Qn.copy(rx(q1, .55)); Qh.copy(rx(q1, .95 - .25 * down)); HP.set(0, .95, 0)
      for (let i = 0; i < 2; i++) {
        const L = A.feet[i], e = L.s; A.leg(b, L, e * mix(.19, .06, down), mix(.70, .80, down), .30 + e * .03 + f, -.85, 0)
        v1.set(e * (mix(.40, .24, down) + f), mix(.20, -.42, down) + e * this.bank * .25, mix(.02, .14, down) - f); A.reach(b, L, v1.x, v1.y, v1.z); b[L.fingers].rotation.set(0, 0, -e * .12)
      }
    } else {
      const sg = sin(t * 1.9) * .06; rx(Qb, -.20 + .05 * sin(t * 1.3)).premultiply(rz(q1, -this.bank * .7 + sg)); Qs.copy(rx(q1, .05)); Qc.copy(rx(q1, .1)); Qn.copy(rx(q1, .12)); Qh.copy(rx(q1, .2 + p * .5)); HP.set(0, .95, 0)
      for (let i = 0; i < 2; i++) { const L = A.feet[i], e = L.s, sw = sin(t * 2.3 + e) * .05; A.leg(b, L, e * .03 + sg * .5, .80 - (e > 0 ? .07 : 0), .16 + e * .10 + sw, -.7, 0); A.reach(b, L, e * .205, .465, -.05); b[L.hand].rotation.set(0, 0, 0); b[L.fingers].rotation.set(0, 0, -e * 1.6) }
      if (!this.glider) { try { this.glider = makeGlider(this.color) } catch { this.glider = new THREE.Group() } this.group.add(this.glider) }
      const o = this.glider, u = mix(.35, 1, kIn); o.visible = true; o.scale.setScalar(u); o.rotation.set(.06 * sin(t * 1.3), 0, -this.bank * .5 + sg * .6); o.position.set(0, 1.9 * ch.scale, -.05) // its lines end where the hands are
    }
    const h = v3.set(0, dive ? 1.0 : 1.95, 0); b.hips.quaternion.copy(Qb); b.hips.position.copy(HP).sub(h).applyQuaternion(Qb).add(h)
    b.spine.quaternion.copy(Qs); b.chest.quaternion.copy(qi.copy(Qs).invert().multiply(Qc)); b.neck.quaternion.copy(qi.copy(Qc).invert().multiply(Qn)); b.head.quaternion.copy(qi.copy(Qn).invert().multiply(Qh))
  }
  swim(dt, s, A, ch, b, yaw) {
    const sp = min(abs(+s.speed || 0), 6), to = sp > .4 && hypot(this.vx, this.vz) > .3 ? atan2(this.vx, -this.vz) : yaw
    this.legYaw += wrap(to - this.legYaw) * (1 - Math.exp(-7 * dt)); this.group.rotation.set(0, -this.legYaw, 0); this.wasDouble = false; this.flipT = -1
    S.mode = 'swim'; S.speed = sp; S.grounded = false; S.world = null; A.update(dt, S); const y = this.ctx.world?.waterY; if (Number.isFinite(y) && abs(s.y + 1.06 * ch.scale - y) < 1.7) this.sink = y - 1.06 * ch.scale + .036 * sin(this.time * 3.4) // the body lies in the surface, wherever the mover keeps the feet
    this.sling(b, true)
  }
  dispose() {
    this.group.removeFromParent(); for (const c of this.chars) c?.dispose(); this.chars = [null, null]; this.rigs = [null, null]; this.shells = [null, null]; this.lod = -1
    if (this.tag) { this.tag.material.map.dispose(); this.tag.material.dispose(); this.tag = null } this.flashMat?.dispose(); this.guns.clear()
  }
}
