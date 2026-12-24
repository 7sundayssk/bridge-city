// Your own body in the royale: run, sprint, crouch, double jump, swim, dive from the plane, glide. No DOM, no three.js.
//   const m = new Mover(arena, { push })   push(pos, r, y) is optional; arena.extra (the parked cars) is used by itself
//   m.step(dt, cmd)      cmd from controls.js; cmd.yaw and cmd.pitch are absolute look angles. null = stand still
//   m.teleport(x, y, z)  m.board()  m.leavePlane(x, y, z, yaw)   in 'plane' mode write m.pos yourself, step() only looks around
//   m.pos.y is what you draw: it eases over curbs, steps and ledges. The physics keep their own exact height.
// Read-only extras: landN and landV (landings so far, and how hard the last one was), height (metres of air under the feet), low (no room to stand up).
import { topAt, pushOut, THICK } from '../../shared/royale-build.js'
import { F, HEIGHT, RADIUS } from '../../shared/royale.js'
const { sin, cos, abs, min, max, hypot, exp, atan2, ceil } = Math
export const MOVE = {
  run: 5.2, sprint: 8.2, crouch: 2.4, back: .86, aim: .72, start: 90, stop: 78, air: 34, drift: 6,
  gravity: 23, jump: 8.3, double: 9.2, coyote: .1, buffer: .12, terminal: 44, step: .6, low: 1.2,
  dive: 30, fall: 24, plunge: 38, glide: 13, sink: 5.5, open: 45, roof: 18, swim: 2.7, swimFast: 3.5, float: 1.06 }
const M = MOVE, STEP = M.step, wrap = a => atan2(sin(a), cos(a)), num = v => Number.isFinite(v) ? v : 0
const E = { jump: Object.freeze(['jump']), double: Object.freeze(['double']), step: Object.freeze(['step']), splash: Object.freeze(['splash']), glide: Object.freeze(['glide']) }

// What is under and over a body with its feet at y. o.y: the highest top at or under y + step. o.cap: the lowest underside above that, o.over: the top of that thing, o.piece: it is (null for a bridge).
// arena.ground() is made for cars at bridges: 2.5 m under a deck it already answers with the deck. Here you can walk and jump under one.
const LIST = []
export function probe(arena, x, z, y, o, step = STEP) {
  const w = arena.world, lim = y + step, h = w.terrain(x, z), k = w.deckAt(x, z); let g = h; o.cap = o.over = Infinity; o.piece = null
  if (k && k.y > h - .6) { if (k.y <= lim) g = k.y; else { o.cap = k.y - .7; o.over = k.y } }
  const b = arena.roofAt(x, z); if (b && b.top <= lim && b.top > g) g = b.top
  if (arena.pieces.size) { const l = arena.near(x, x, z, z, LIST); for (let i = 0; i < l.length; i++) { const p = l[i], t = topAt(p, x, z, .12); if (t <= lim) { if (t > g) g = t } else if (p.type !== 'wall' && t - THICK < o.cap) { o.cap = t - THICK; o.over = t; o.piece = p } } }
  o.y = g; return o
}

export class Mover {
  constructor(arena, { push } = {}) {
    this.arena = arena; this.push = push || null
    this.pos = { x: 0, y: 0, z: 0 }; this.vel = { x: 0, y: 0, z: 0 }; this.yaw = this.pitch = this.heading = this.speed = 0
    this.grounded = true; this.mode = 'foot'; this.jumps = 0; this.crouch = false; this.fallSpeed = 0; this.events = []
    this.landN = 0; this.landV = 0; this.height = 0; this.low = false; this.aiming = this.sprinting = false
    this.fy = 0; this.lag = 0; this._y = 0; this.climb = 0; this.floor = 0; this.coyote = this.buffer = this.flip = this.stride = this.airTime = this.stuck = 0
    this.S = { y: 0, cap: Infinity, over: Infinity, piece: null }; this.T = { y: 0, cap: Infinity, over: Infinity, piece: null }; this.p = { x: 0, y: 0, z: 0 }; this.q = { x: 0, y: 0, z: 0 }; this.near = []; this.good = { x: 0, y: 0, z: 0 }
  }
  say(e) { if (this.events.length < 32) this.events.push(e) }
  get tall() { return this.crouch ? M.low : HEIGHT }

  // ---- being put somewhere
  teleport(x, y, z) {
    const g = this.arena; x = num(x); z = num(z); if (!Number.isFinite(y)) y = g.ground(x, z)
    this.set(x, y, z); this.vel.x = this.vel.y = this.vel.z = 0; this.mode = 'foot'; this.jumps = 0; this.coyote = this.buffer = this.flip = this.climb = this.fallSpeed = this.speed = this.stuck = 0; this.crouch = false
    if (this.inside(x, z, y)) this.free(); else { const p = this.p; p.x = x; p.z = z; if (this.solid(p, y, HEIGHT) && !this.inside(p.x, p.z, y)) this.set(p.x, y, p.z) }
    const s = probe(g, this.pos.x, this.pos.z, this.fy, this.S); if (this.fy < s.y + .4) { this.set(this.pos.x, s.y, this.pos.z); this.grounded = true } else this.grounded = false
    this.floor = s.y; this.height = this.fy - s.y
  }
  set(x, y, z) { const p = this.pos; p.x = x; p.z = z; this.fy = p.y = this._y = y; this.lag = 0; const o = this.good; o.x = x; o.y = y; o.z = z }
  board() { this.mode = 'plane'; this.grounded = false; this.crouch = false; this.vel.x = this.vel.y = this.vel.z = this.speed = 0 }
  leavePlane(x, y, z, yaw) {
    this.set(num(x), num(y), num(z)); if (Number.isFinite(yaw)) this.yaw = this.heading = yaw
    this.mode = 'dive'; this.grounded = false; this.crouch = false; this.jumps = 0; this.airTime = 0; this.buffer = this.coyote = this.lag = 0; this.vel.x = sin(this.yaw) * 24; this.vel.z = -cos(this.yaw) * 24; this.vel.y = -5
  }
  inside(x, z, y) { const b = this.arena.roofAt(x, z); return !!b && !b.nosolid && y < b.top - STEP }
  // inside a city building (a bad spawn, a lag jump) or walled in tighter than your shoulders: the nearest open spot, looked for in growing circles
  free() {
    const { arena, q, pos } = this, w = arena.world, X = pos.x, Z = pos.z
    for (let r = .5; r < 90; r += .7) { const n = ceil(r * 5 + 4); for (let i = 0; i < n; i++) { const a = i / n * 6.2832, x = X + cos(a) * r, z = Z + sin(a) * r; if (arena.roofAt(x, z) || w.isWater(x, z)) continue; q.x = x; q.z = z; const y = probe(arena, x, z, this.fy, this.T).y; if (this.T.cap < y + HEIGHT || this.solid(q, y, HEIGHT)) continue; this.set(x, y, z); this.floor = y; this.grounded = true; this.vel.x = this.vel.y = this.vel.z = 0; probe(arena, x, z, y, this.S); return true } }
    return false
  }

  // ---- pushing out of solid things
  // The city's own push treats the air over a bridge, and the ground just under it, as the bridge: that is right for cars. People may jump the railing and walk below.
  city(p, r, y) {
    const w = this.arena.world, k = w.deckAt(p.x, p.z, r + .6); let feet = y + .3 // buildings and props let go .3 under their top: so STEP in all
    if (k) { const lat = abs(k.lat), edge = !k.s.deck.rail && lat > k.half - r - .37; if (edge && y > k.y + .9) return false; if (y < k.y - STEP - .05 || edge && lat > k.half) feet = min(feet, k.y - 2.3) }
    return !!w.collide(p, r, feet)
  }
  solid(p, y, h) {
    let hit = this.city(p, RADIUS, y); const a = this.arena
    if (a.pieces.size) { const l = a.near(p.x - .5, p.x + .5, p.z - .5, p.z + .5, this.near); for (let i = 0; i < l.length; i++) if (l[i].type === 'wall' && pushOut(l[i], p, RADIUS, y + .25, h - .25)) hit = true }
    p.y = y; if (a.extra && a.extra.push(p, RADIUS, y)) hit = true; if (this.push && this.push(p, RADIUS, y)) hit = true // parked cars
    return hit
  }
  // is there room for a body of height h here? leaves the probe of the spot in this.S
  fits(x, z, h) { const s = probe(this.arena, x, z, this.fy, this.S); return s.cap >= (this.grounded ? max(this.fy, s.y) : this.fy) + h - .03 }
  // one small sideways move
  shift(dt) {
    const { pos, vel, p } = this, x = pos.x, z = pos.z, dx = vel.x * dt, dz = vel.z * dt, go = hypot(dx, dz), h = this.tall
    p.x = x + dx; p.z = z + dz
    if (this.solid(p, this.fy, h)) {
      const a = p.x, b = p.z; let clean = true
      if (this.solid(p, this.fy, h)) { clean = hypot(p.x - a, p.z - b) < .02 || !this.solid(p, this.fy, h) }
      let ox = p.x - x - dx, oz = p.z - z - dz; const d = hypot(ox, oz)
      if (d > 1.4 && this.inside(x + dx, z + dz, this.fy)) { if (this.free()) return go }
      const soft = go + 6.5 * dt
      if (d > soft + .03) { // it was put on top of you: slide out of it, do not jump
        p.x = x + dx + ox * soft / d; p.z = z + dz + oz * soft / d; clean = false
      } else if (!clean) { const q = this.q; q.x = x; q.z = z; if (!this.solid(q, this.fy, h)) { p.x = x; p.z = z; clean = true } } // a wedge too narrow for you: stay, no shaking
      if (clean) this.stuck = 0; else if ((this.stuck += dt) > 1) { this.stuck = 0; if (this.free()) return go }
      if (d > 1e-6) { ox /= d; oz /= d; const into = vel.x * ox + vel.z * oz; if (into < 0) { vel.x -= ox * into; vel.z -= oz * into } }
    } else this.stuck = 0
    // low ceilings and the underside of ramps stop you like a wall, one axis at a time so you slide along them
    if (!this.fits(p.x, p.z, h)) {
      const a = p.x, b = p.z
      if (this.fits(a, z, h)) { p.z = z; vel.z = 0 } else if (this.fits(x, b, h)) { p.x = x; vel.x = 0 } else if (this.fits(x, z, h)) { p.x = x; p.z = z; vel.x = vel.z = 0 } else this.fits(p.x = a, p.z = b, h)
    }
    const m = hypot(p.x - x, p.z - z); pos.x = p.x; pos.z = p.z; return m
  }
  // something was just built through your body: ramps and low floors lift you on top, higher ones make you duck
  settle() {
    const s = probe(this.arena, this.pos.x, this.pos.z, this.fy, this.S); this.floor = s.y
    if (!s.piece || s.cap >= this.fy + this.tall - .03) return
    const up = s.over - this.fy, over = s.over, cap = s.cap, room = probe(this.arena, this.pos.x, this.pos.z, over, this.T).cap >= over + M.low
    if (room && (s.piece.type === 'ramp' || up < 1.3 || cap - s.y < M.low)) { this.mode = 'foot'; this.lift(over); this.floor = over; this.land(0, true) }
    else if (this.mode !== 'foot') return
    else if (cap >= this.fy + M.low) this.crouch = this.low = true
    else if (cap - M.low >= s.y) { this.fy = cap - M.low; this.crouch = this.low = true; this.vel.y = min(0, this.vel.y) }
  }
  lift(y) { this.lag = max(-1.4, min(2.2, this.lag + y - this.fy)); this.fy = y }
  land(v, quiet) { this.grounded = true; this.jumps = 0; this.coyote = 0; this.vel.y = 0; this.climb = 0; this.flip = 0; if (quiet) return; this.fallSpeed = 0; this.landN++; this.landV = v; this.say(['land', v]) }

  // ---- jumping
  leap() { this.vel.y = M.jump + max(0, min(5, this.climb)); this.grounded = false; this.jumps = 1; this.coyote = this.buffer = 0; this.say(E.jump) }
  again(wx, wz, top) { // the second jump: full strength from any fall, and it turns you where you push
    const v = this.vel; v.y = M.double; this.jumps = 2; this.coyote = this.buffer = 0; this.flip = .5; const l = hypot(wx, wz)
    if (l > .1) { const s = max(hypot(v.x, v.z) * .9, top); v.x += (wx / l * s - v.x) * .8; v.z += (wz / l * s - v.z) * .8 }
    this.say(E.double)
  }

  // ---- one frame
  step(dt, cmd) {
    const { pos, vel } = this; dt = min(.25, max(0, num(dt))); const c = cmd || NONE
    if (cmd) { if (Number.isFinite(cmd.yaw)) this.yaw = cmd.yaw; if (Number.isFinite(cmd.pitch)) this.pitch = max(-1.55, min(1.55, cmd.pitch)) }
    if (pos.y !== this._y) { this.fy = pos.y; this.lag = 0 } // somebody wrote to pos: that is the new truth
    this._y = pos.y
    if (this.mode === 'plane') { this.fy = pos.y; this.sprinting = this.aiming = false; return }
    if (!dt) return
    let mx = max(-1, min(1, num(c.mx))), my = max(-1, min(1, num(c.my))); const l = hypot(mx, my); if (l > 1) { mx /= l; my /= l }
    const amount = min(1, l), s = sin(this.yaw), k = cos(this.yaw), wx = mx * k + my * s, wz = mx * s - my * k // compass: forward = (sin, -cos), right = (cos, sin)
    this.aiming = !!c.aim; this.airTime += dt; this.settle()
    const foot = this.mode === 'foot'
    // crouch, and only stand up where there is room
    this.low = foot && this.crouch && this.S.cap < this.fy + HEIGHT - .02
    this.crouch = foot && (this.low || !!c.crouch && this.grounded)
    this.sprinting = foot && !!c.sprint && my > .3 && !this.crouch && !c.aim
    let top = this.crouch ? M.crouch : this.sprinting ? M.sprint : M.run * (c.aim ? M.aim : 1) * (my < -.3 ? M.back : 1)
    if (c.jump) this.buffer = M.buffer
    if (c.jump) {
      if (foot && !this.grounded && !(this.coyote > 0 && !this.jumps)) { if (this.jumps < 2) this.again(wx, wz, top); else if (this.height > M.roof) this.open() }
      else if (foot && !this.grounded) this.leap()
      else if (this.mode === 'swim') { this.mode = 'foot'; this.lag = 0; this.leap(); vel.y = 7 }
      else if (this.mode === 'dive' && this.airTime > .35) this.open()
      else if (this.mode === 'glide' && this.height > M.open + 25 && this.airTime > .35) { this.mode = 'dive'; this.airTime = 0 }
    }
    // small steps: 1/60 s at most, and never more than .22 m, so nothing thin is skipped at any speed or frame rate
    const fast = max(hypot(vel.x, vel.z), abs(vel.y) * .5, top), n = max(1, ceil(dt * 60 - .01), ceil(fast * dt / .22)), d = dt / n; let walked = 0
    for (let i = 0; i < n; i++) walked += this.mode === 'foot' ? this.onFoot(d, wx, wz, top, amount) : this.mode === 'swim' ? this.swim(d, wx, wz, c) : this.fly(d, wx, wz, amount)
    if (!Number.isFinite(pos.x + pos.z + this.fy + vel.x + vel.y + vel.z)) { const o = this.good; this.set(o.x, o.y, o.z); vel.x = vel.y = vel.z = 0 } else { const o = this.good; o.x = pos.x; o.y = this.fy; o.z = pos.z }
    this.lag *= exp(-dt * 16); if (abs(this.lag) < .002) this.lag = 0
    pos.y = this._y = this.fy - this.lag
    this.coyote = max(0, this.coyote - dt); this.buffer = max(0, this.buffer - dt); this.flip = max(0, this.flip - dt)
    this.speed = hypot(vel.x, vel.z); this.fallSpeed = max(0, -vel.y); this.height = max(0, this.fy - this.floor)
    this.heading = this.speed > .4 ? atan2(vel.x, -vel.z) : wrap(this.yaw)
    if (this.grounded && this.speed > .5) { this.stride += walked; if (this.stride > (this.sprinting ? 2.5 : this.crouch ? 1.5 : 1.95)) { this.stride = 0; this.say(E.step) } } else if (!this.grounded) this.stride = 1
  }
  open() { this.mode = 'glide'; this.airTime = 0; this.buffer = 0; this.grounded = false; this.flip = 0; this.say(E.glide) }
  steer(tx, tz, rate) { const v = this.vel, dx = tx - v.x, dz = tz - v.z, l = hypot(dx, dz); if (l <= rate) { v.x = tx; v.z = tz } else { v.x += dx / l * rate; v.z += dz / l * rate } }

  onFoot(dt, wx, wz, top, amount) {
    const v = this.vel, w = this.arena.world, wet = w.waterY - this.fy
    if (this.grounded && wet > .45 && this.floor < w.waterY - .4) top *= wet > .8 ? .55 : .75 // wading
    this.steer(wx * top, wz * top, dt * (this.grounded ? amount > .05 ? M.start : M.stop : amount > .05 ? M.air : M.drift))
    if (this.grounded && this.buffer > 0) this.leap()
    const before = this.floor, was = this.fy, walked = this.shift(dt), S = this.S, g = S.y
    if (this.grounded) {
      const d = g - this.fy, slope = walked * 1.35 + .006
      if (d >= -max(.5, slope)) { if (abs(d) > slope) this.lift(g); else { this.fy = g; this.climb += ((g - was) / dt - this.climb) * .4 } v.y = 0 }
      else { this.grounded = false; this.coyote = M.coyote; v.y = 0; this.climb = 0 }
    }
    if (!this.grounded) {
      let y = this.fy + v.y * dt - .5 * M.gravity * dt * dt; const small = g - before < .3 && this.fy >= before - .02; v.y = max(-M.terminal, v.y - M.gravity * dt)
      const h = this.tall; if (y > this.fy && y + h > S.cap - .02) { y = S.cap - h - .02; if (v.y > 0) v.y = 0 } // head on the ceiling
      // onto a ledge only on the way down; a slope or a curb met on the way up just carries you, it never eats the jump
      if (y <= g && v.y > 1.5 && small) this.fy = g
      else if (y <= g && (v.y <= 0 || small)) { const hard = max(0, -v.y); if (g - y > .1) { this.fy = y; this.lift(g) } else this.fy = g; if (hard > 1.2) this.land(hard); else this.land(0, true) }
      else this.fy = y
    }
    this.floor = g
    // out of your depth
    if (v.y <= 0 && g < w.waterY - 1.15 && this.fy <= w.waterY - M.float && w.isWater(this.pos.x, this.pos.z)) this.splash()
    return walked
  }
  splash() { this.mode = 'swim'; this.grounded = false; this.crouch = false; this.jumps = 0; this.coyote = this.buffer = this.flip = 0; this.vel.y = max(-5, this.vel.y * .3); this.say(E.splash) }
  swim(dt, wx, wz, c) {
    const v = this.vel, w = this.arena.world, top = c.sprint ? M.swimFast : M.swim
    this.steer(wx * top, wz * top, dt * 14); const walked = this.shift(dt), g = this.S.y, rest = w.waterY - M.float
    v.y += ((rest - this.fy) * 34 - v.y * 9) * dt; this.fy += v.y * dt; this.floor = g
    if (g >= rest - .04) { this.mode = 'foot'; if (abs(g - this.fy) > .05) this.lift(g); else this.fy = g; this.land(0, true) } // feet on the bank
    else if (this.fy < g + .1) { this.fy = g + .1; v.y = max(0, v.y) }
    return walked
  }
  fly(dt, wx, wz, amount) {
    const v = this.vel, w = this.arena.world, glide = this.mode === 'glide'; let tx, tz, ty, rate
    if (glide) { const a = amount > .05 ? M.glide : 4, s = amount > .05 ? 1 : 0; tx = s ? wx * a : sin(this.yaw) * a; tz = s ? wz * a : -cos(this.yaw) * a; ty = -M.sink; rate = 30 }
    else { const down = max(0, min(1, (-this.pitch - .25) / .95)), a = M.dive * (1 - .55 * down); tx = wx * a; tz = wz * a; ty = -(M.fall + (M.plunge - M.fall) * down); rate = 42 } // look down to plunge
    this.steer(tx, tz, rate * dt); v.y += (ty - v.y) * (1 - exp(-dt * (glide ? 4.5 : 1.8)))
    const walked = this.shift(dt), g = this.S.y, y = this.fy + v.y * dt; this.floor = g
    if (!glide && this.airTime > .3 && y - g < M.open) this.open()
    if (y <= g && !(w.isWater(this.pos.x, this.pos.z) && g < w.waterY - 1.15)) { this.fy = g; this.mode = 'foot'; this.land(this.mode === 'dive' || !glide ? -v.y : 0); return walked }
    this.fy = max(y, g); if (g < w.waterY - 1.15 && this.fy <= w.waterY - M.float + .3) this.splash()
    return walked
  }

  // ---- what the others see. extra: F.aim and F.build, which only the game knows (what is in your hands)
  flags(extra = 0) {
    const m = this.mode; return extra | (this.grounded ? F.ground : 0) | (this.crouch ? F.crouch : 0) | (m === 'glide' ? F.glide : 0) | (m === 'dive' ? F.dive : 0) | (m === 'swim' ? F.swim : 0) | (this.sprinting && this.speed > M.run + .3 ? F.sprint : 0) | (m === 'plane' ? F.plane : 0) | (this.flip > 0 ? F.double : 0)
  }
  pose(held = '', extra = 0) { const p = this.pos; return [p.x, p.y, p.z, wrap(this.yaw), this.pitch, this.speed, this.vel.y, this.flags(extra), held || ''] }
}
const NONE = Object.freeze({ mx: 0, my: 0, jump: false, sprint: false, crouch: false, aim: false })
