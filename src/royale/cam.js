// The royale camera. The look is raw: the camera turns exactly with mover.yaw and mover.pitch, only its place eases. Works with any three.js PerspectiveCamera.
//   const cam = new Cam(camera, arena); each frame after mover.step: cam.update(dt, mover, { aim, zoom, held, alive, spectate })
//   zoom: the weapon's field of view when aiming. spectate: null, or {x,y,z,yaw,pitch} of the player to follow (yours are used when it has no yaw)
//   cam.ray(o, d): o and d are [x,y,z] arrays or {x,y,z} vectors, written in place
// Read-only extras: zoomK (1 on foot, smaller when zoomed: give it to controls.zoom), room (metres between camera and head), inside (the camera is so close that your avatar should be hidden)
import { EYE } from '../../shared/royale.js'
import { rayPiece } from '../../shared/royale-build.js'
import { probe } from './mover.js'
const { sin, cos, tan, min, max, abs, exp, hypot, PI } = Math, D = PI / 180
export const FOV = 74
// back, up, right of the head, and how high the head is above the feet
const RIG = { foot: [3.1, .3, .62, 1.55], crouch: [2.8, .3, .62, 1.06], aim: [1.55, .16, .55, 1.56], aimlow: [1.5, .16, .55, 1.08], swim: [4.1, .75, .3, 1.3], dive: [5.6, 1.1, 0, .9], glide: [7.6, 1.5, 0, 1.6], plane: [15, 4.2, 0, 1.2], dead: [5.4, 1.5, 0, .7] }
const EYES = { foot: EYE, crouch: 1.08, swim: 1.32, dive: .9, glide: 1.5, plane: 1.4 }
const put = (o, x, y, z) => { if (Array.isArray(o) || ArrayBuffer.isView(o)) { o[0] = x; o[1] = y; o[2] = z } else { o.x = x; o.y = y; o.z = z } return o }

export class Cam {
  constructor(camera, arena) {
    this.camera = camera; this.arena = arena; this.mode = 'third'; this.fov = FOV; this.zoomK = 1; this.room = 3; this.body = true; this.inside = false
    this.rig = [...RIG.foot]; this.eye = EYE; this.arm = 1; this.first = 0; this.started = false
    this.kickP = this.kickY = this.kickT = this.kickS = 0; this.dip = this.dipV = 0; this.landN = -1; this.jolt = 0; this.t = 0; this.stride = 0; this.sway = 0
    this.head = { x: 0, y: 0, z: 0 }; this.at = { x: 0, y: 0, z: 0 }; this.dir = { x: 0, y: 0, z: -1 }; this.yaw = this.pitch = 0; this.who = null
    this.S = { y: 0, cap: Infinity, over: Infinity, piece: null }; this.near = []
  }
  kick(r) { r = min(.2, max(0, r || 0)); this.kickT = min(.32, this.kickT + r); this.kickS = max(-.1, min(.1, this.kickS + (Math.random() - .5) * r * .7)) }
  shake(n) { this.jolt = min(1, this.jolt + max(0, n || 0)) }

  update(dt, m, { aim = false, zoom = 0, alive = true, spectate = null } = {}) {
    dt = min(.1, max(0, dt || 0)); const c = this.camera, first0 = !this.started; this.started = true; this.t += dt
    const watch = spectate && Number.isFinite(spectate.x + spectate.y + spectate.z) ? spectate : null, who = watch ? watch.id ?? 'watch' : 'me', cut = who !== this.who || first0; this.who = who
    // ---- where to look
    const src = watch && Number.isFinite(watch.yaw) ? watch : null
    if (src) { const k = cut ? 1 : (1 - exp(-dt * 9)), dy = src.yaw - this.yaw; this.yaw += Math.atan2(sin(dy), cos(dy)) * k; this.pitch += ((src.pitch || 0) - this.pitch) * k } else { this.yaw = m.yaw; this.pitch = m.pitch }
    // recoil: up at once, back by itself
    this.kickP += (this.kickT - this.kickP) * (1 - exp(-dt * 55)); this.kickY += (this.kickS - this.kickY) * (1 - exp(-dt * 55)); this.kickT *= exp(-dt * 8.5); this.kickS *= exp(-dt * 8.5)
    const yaw = this.yaw + this.kickY, pitch = max(-1.55, min(1.55, this.pitch + this.kickP)), sy = sin(yaw), cy = cos(yaw), sp = sin(pitch), cp = cos(pitch), fx = sy * cp, fy = sp, fz = -cy * cp
    this.dir.x = fx; this.dir.y = fy; this.dir.z = fz
    // ---- what is being followed
    const mode = watch ? 'foot' : !alive ? 'dead' : m.mode, foot = mode === 'foot', low = foot && !watch && m.crouch, ads = aim && foot && !watch, first = this.mode === 'first' && !watch && alive && mode !== 'plane' && mode !== 'dive' && mode !== 'glide'
    const P = watch || m.pos, H = this.head
    if (watch && !cut) { const k = (1 - exp(-dt * 14)); H.x += (P.x - H.x) * k; H.z += (P.z - H.z) * k; this.base += (P.y - this.base) * k; if (hypot(P.x - H.x, P.z - H.z) > 12) { H.x = P.x; H.z = P.z; this.base = P.y } } else { H.x = P.x; H.z = P.z; this.base = P.y }
    // a landing dips the view and springs back
    if (m.landN !== this.landN) { if (this.landN >= 0 && !watch && m.landV > 3) this.dipV -= min(3.4, m.landV * .16); this.landN = m.landN }
    this.dipV += (-this.dip * 210 - this.dipV * 21) * dt; this.dip = max(-.42, min(.06, this.dip + this.dipV * dt))
    const R = RIG[ads ? low ? 'aimlow' : 'aim' : low ? 'crouch' : mode] || RIG.foot, k = cut ? 1 : (1 - exp(-dt * (ads || foot ? 13 : 4.5))); for (let i = 0; i < 4; i++) this.rig[i] += (R[i] - this.rig[i]) * k
    this.eye += ((low ? EYES.crouch : EYES[mode] ?? EYE) - this.eye) * (cut ? 1 : (1 - exp(-dt * 14)))
    // a slight walking bob, first person only, none when aiming
    const pace = first && m.grounded && !ads ? min(1, m.speed / 6) : 0; this.sway += (pace - this.sway) * (1 - exp(-dt * 8)); this.stride += dt * (5 + m.speed * .95) * (pace > .05 ? 1 : 0)
    // ---- field of view
    const want = ads && zoom > 0 ? zoom : this.fov, fov = cut ? want : c.fov + (want - c.fov) * (1 - exp(-dt * 17)); if (abs(fov - c.fov) > .01) { c.fov = abs(fov - want) < .02 ? want : fov; c.updateProjectionMatrix() }
    this.zoomK = tan(c.fov * D / 2) / tan(this.fov * D / 2)
    // ---- place
    const A = this.at
    if (first) {
      H.y = this.roof(H, this.base, this.eye + this.dip * .8); const b = sin(this.stride * 2) * .022 * this.sway, s = cos(this.stride) * .02 * this.sway
      A.x = H.x + cy * s; A.y = H.y + b; A.z = H.z + sy * s; this.arm = 0; this.room = 0
    } else {
      H.y = this.roof(H, this.base, this.rig[3] + this.dip); const [back, up, side] = this.rig
      const ox = cy * side - fx * back, oy = up - fy * back, oz = sy * side - fz * back, open = this.reach(H.x, H.y, H.z, ox, oy, oz, cy, sy, sp, cp)
      this.arm = cut || open < this.arm ? open : this.arm + (open - this.arm) * (1 - exp(-dt * 7)) // in at once, out gently
      A.x = H.x + ox * this.arm; A.y = H.y + oy * this.arm; A.z = H.z + oz * this.arm; this.room = hypot(ox, oy, oz) * this.arm
    }
    this.body = !first && this.room > .8; this.inside = !first && !this.body
    // ---- a blast shakes the place and tilts the view a little; the aim stays true
    const j = this.jolt * this.jolt, t = this.t; this.jolt *= exp(-dt * 4.2); if (this.jolt < .004) this.jolt = 0
    c.position.set(A.x + (first ? .35 : 1) * cy * sin(t * 61) * j * .05, A.y + sin(t * 73 + 1) * j * .06 * min(1, this.room + .3), A.z + (first ? .35 : 1) * sy * sin(t * 61) * j * .05)
    c.rotation.set(pitch, -yaw, sin(t * 47) * j * .035, 'YXZ')
  }
  // eye height, but under a low ceiling the head stays below it
  roof(H, base, up) { const s = probe(this.arena, H.x, H.z, base, this.S); return max(s.y + .3, min(base + up, s.cap - .2)) }

  // how far of the way from the head to the camera is free, 0..1. Five lines, to the middle and to the corners of a small window round the camera, so no corner of the picture can cut into a wall
  reach(hx, hy, hz, ox, oy, oz, rx, rz, sp, cp) {
    const w = this.arena.world, c = this.camera, L = hypot(ox, oy, oz) || 1e-3, hh = tan(max(c.fov, FOV) * D / 2) * (c.near || .1) + .07, hw = min(.34, hh * (c.aspect || 1.6)); let t = 1
    const l = this.arena.near(min(hx, hx + ox) - 1, max(hx, hx + ox) + 1, min(hz, hz + oz) - 1, max(hz, hz + oz) + 1, this.near)
    // up of the picture = (-sin yaw sin pitch, cos pitch, cos yaw sin pitch); rx = cos yaw, rz = sin yaw
    for (let i = 0; i < 5; i++) {
      const a = i ? i & 1 ? hw : -hw : 0, b = i ? i > 2 ? hh : -hh : 0, X = hx + ox + rx * a - rz * sp * b, Y = hy + oy + cp * b, Z = hz + oz + rz * a + rx * sp * b
      let q = w.raycast(hx, hy, hz, X, Y, Z); for (let n = 0; n < l.length; n++) { const e = rayPiece(l[n], hx, hy, hz, X, Y, Z); if (e < q) q = e } if (!i && this.arena.extra) q = min(q, this.arena.extra.ray(hx, hy, hz, ox, oy, oz, q)); if (q < t) t = q
    }
    if (t < 1) t = max(0, t - .16 / L)
    // the ground, bridge decks, city roofs and the tops of pieces: under the head and under the camera
    const n = max(3, Math.ceil(L * t / .45)); let good = 0
    for (let i = 1; i <= n; i++) { const f = t * i / n; if (this.free(hx, hy, hz, ox, oy, oz, f, hh)) { good = f; continue } let a = good, b = f; for (let k = 0; k < 5; k++) { const m = (a + b) / 2; if (this.free(hx, hy, hz, ox, oy, oz, m, hh)) a = m; else b = m } return a }
    return t
  }
  free(hx, hy, hz, ox, oy, oz, f, hh) {
    const w = this.arena.world, y = hy + oy * f, s = probe(this.arena, hx + ox * f, hz + oz * f, hy, this.S, .02)
    return y > s.y + hh + .06 && y < s.cap - hh && (s.y > w.waterY - .05 || y > w.waterY + .2 || hy < w.waterY + .2) // and never under water while your head is out of it
  }

  // where the crosshair looks. In third person it starts beside the head, so nothing between the camera and you is ever hit, and never on the far side of a wall your shoulder is against
  ray(o, d) {
    const A = this.at, H = this.head, f = this.dir; let x = A.x, y = A.y, z = A.z
    if (this.room > .01) {
      const along = max(0, (H.x - x) * f.x + (H.y - y) * f.y + (H.z - z) * f.z); x += f.x * along; y += f.y * along; z += f.z * along
      let q = this.arena.world.raycast(H.x, H.y, H.z, x, y, z); const l = this.arena.near(H.x - 1, H.x + 1, H.z - 1, H.z + 1, this.near); for (let i = 0; i < l.length; i++) q = min(q, rayPiece(l[i], H.x, H.y, H.z, x, y, z))
      if (q < 1) { q = max(0, q - .1); x = H.x + (x - H.x) * q; y = H.y + (y - H.y) * q; z = H.z + (z - H.z) * q }
    }
    put(o, x, y, z); put(d, f.x, f.y, f.z); return o
  }
}
