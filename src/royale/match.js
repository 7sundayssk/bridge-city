// Bridge City Royale: the referee. The host's game runs one Match: every rule, every number, all loot, builds, licences, the Blizzard and the bots.
// No DOM, no three.js. Players talk to it with handle(id,msg) and pose(id,arr); it answers through drain(), snap() and full(id). See docs/ROYALE.md.
// For bots and the lead, all read-only: t (seconds), phase, mode, actors, loot Map(id->{id,key,n,x,y,z,mag}), chests Map(id->{id,kind,x,y,z,yaw,opened,land}),
// stands Map(id->{id,type,x,y,z,yaw,targets}), storm (stormAt result, null until it arms), centres, plane, arena, rng. An actor also has hurtBy, hurtAt (last attacker), test, office, place.
// A `match` message with a new seed means a new round: forget all loot, chests, builds and stands; the new lists follow it.
import { AREA, SITES, RANGES, OFFICES, STORM, PLANE, HP, SHIELD, EYE, F, FILL, MAX_HUMANS, REACTS, LICENCES, RANGE, OFFICE, WEAPONS, STICK, AMMO, ITEMS, MATS, MAT_MAX, BUILD_COST, SLOTS, damageAt, mulberry, cleanText, cleanPose, stormAt } from '../../shared/royale.js'
import { SQUAD, dealSquads, squadName } from '../../shared/royale-squads.js'
import { CELL, H, TYPES, keyOf, canon, topAt, touches, grounded } from '../../shared/royale-build.js'
import { cleanLook, COLORS, NAME_MAX, CHAT_MAX } from '../../shared/online.js'
import { inRing } from '../core/data.js'

const WARM = 20, WARM_SOLO = 6, OVER = 14, RESPAWN = 4, CHESTS = 110, FLOOR = 260, CANS = 40, DROP_SECS = 14, MAX_PIECES = 1500, MAX_LOOT = 900
const TAU = Math.PI * 2, r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000
const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b
const num = (v, a, b) => typeof v === 'number' && v >= a && v <= b // false for NaN
const vec = v => Array.isArray(v) && v.length === 3 && num(v[0], -1e4, 1e4) && num(v[1], -1e4, 1e4) && num(v[2], -1e4, 1e4)
const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k) ? o[k] : null
const NONE = Object.freeze([]), enc = new TextEncoder(), size = o => enc.encode(JSON.stringify(o)).length
// lists go out in messages under 3400 bytes: one relay packet each
const split = (k, field, rows, out) => { let l = [], n = 40; for (const r of rows) { const s = size(r) + 1; if (n + s > 3300 && l.length) { out.push({ k, [field]: l }); l = []; n = 40 } l.push(r); n += s } if (l.length) out.push({ k, [field]: l }); return out }

// ---- loot tables: [key, weight]
const T_FLOOR = [['gun', 50], ['food', 24], ['ammo', 14], ['mat', 11], ['card:1', 1]]
const T_GUN = [['rimfire', 25], ['pump', 17], ['double', 14], ['lever', 14], ['carbine', 9], ['bolt', 3], ['goose', 3], ['pistol', 8], ['revolver', 5], ['range9', 2]]
const T_CHEST = [['rimfire', 6], ['pump', 13], ['double', 9], ['lever', 14], ['carbine', 14], ['bolt', 9], ['goose', 8], ['pistol', 9], ['revolver', 9], ['range9', 8], ['sawed', 3], ['black', 1.6], ['buzz', 1.6], ['honker', .8]]
const T_PROH = [['black', 34], ['buzz', 28], ['honker', 22], ['sawed', 16]], T_BACK = [['bolt', 40], ['goose', 30], ['range9', 30]]
const T_FOOD = [['pie', 34], ['coffee', 28], ['chips', 18], ['syrup', 12], ['poutine', 8]], T_AMMO = [['rimfire', 20], ['shells', 28], ['rifle', 28], ['pistol', 22], ['geese', 2]], T_MAT = [['0', 50], ['1', 30], ['2', 20]]
const roll = (t, rng) => { let s = 0; for (const e of t) s += e[1]; s *= rng(); for (const e of t) if ((s -= e[1]) < 0) return e[0]; return t[0][0] }
const give = { pie: 2, coffee: 2, chips: 2, syrup: 1, poutine: 1 }
const FOLK = ['Gary from Moose Jaw', 'Combine Karen', 'Slough Shark', 'Uncle Orest', 'Dusty Rhodes', 'Baba Yum', 'Gopher Greg', 'Curling Carl', 'Bunnyhug Bev', 'Zamboni Zoe', 'Perogy Pete', 'Grid Road Gord', 'Canola Carol', 'Slapshot Sid', 'Toque Tina', 'Mosquito Mike', 'Ditch Doug', 'Elevator Ellie', 'Vi-Co Vic', 'Rink Rat Ray', 'Lawnchair Lorne', 'Wheat King Will', 'Potash Pat', 'Windchill Wendy']

// ---- good ground. Radii stay at or under .5: a wider body would break the city's fences and signs (World.collide)
const _p = { x: 0, z: 0 }
const free = (A, x, z, y, r = .5) => { _p.x = x; _p.z = z; return !A.world.collide(_p, r, y) && !A.extra?.push(_p, r, y) }
// open, dry, flat, off the road, clear of buildings, props and bridges
function open(A, x, z, wide = 0) {
  const w = A.world, y = w.terrain(x, z); if (y < .25 || Math.hypot(x - AREA.x, z - AREA.z) > AREA.r - 20) return false
  if (!free(A, x, z, y) || A.roofAt(x, z) || w.deckAt(x, z, 2)) return false
  for (let i = 0; i < 4; i++) { const t = w.terrain(x + [1.2, -1.2, 0, 0][i], z + [0, 0, 1.2, -1.2][i]); if (t < .15 || Math.abs(t - y) > .6) return false }
  if (wide) for (let i = 0; i < 8; i++) { const a = i * TAU / 8, X = x + Math.cos(a) * wide, Z = z + Math.sin(a) * wide, t = w.terrain(X, Z); if (t < .15 || Math.abs(t - y) > .35 + wide * .2 || !free(A, X, Z, t) || A.roofAt(X, Z)) return false }
  const s = w.surfaceAt(x, z); return s !== 'road' && s !== 'parking'
}
// not a walled-in light well: three or more of eight ways out are clear
const airy = (A, x, z) => { const y = A.world.terrain(x, z) + 1; let n = 0; for (let i = 0; i < 8 && n < 3; i++) if (A.world.raycast(x, y, z, x + Math.cos(i * TAU / 8) * 12, y, z + Math.sin(i * TAU / 8) * 12) >= 1) n++; return n >= 3 }
const spiral = (x, z, i, step) => { const a = i * 2.39996, r = step * Math.sqrt(i); return [x + Math.cos(a) * r, z + Math.sin(a) * r] }
// six pop-up spots 11 to 27 m out, each on the ground with nothing between it and the shooter, or null
function lane(A, x, y, z, yaw) {
  const w = A.world, out = []
  for (let i = 0; i < 6; i++) {
    const d = [11, 14, 17, 20.5, 24, 27][i]; let ok = null
    for (let k = 0; k < 5 && !ok; k++) {
      const a = yaw + [-.3, .24, -.08, .32, .08][(i * 2 + k) % 5], sx = Math.sin(a), cz = -Math.cos(a), tx = x + sx * d, tz = z + cz * d, ty = w.terrain(tx, tz)
      if (ty < .15 || Math.abs(ty - y) > 4 || !free(A, tx, tz, ty) || A.roofAt(tx, tz) || w.deckAt(tx, tz, 1)) continue
      let clear = true; for (let s = 1.5; s < d && clear; s += 1.2) clear = free(A, x + sx * s, z + cz * s, y, .3)
      if (clear && A.trace(x, y + 1.55, z, tx, ty + .55, tz, false).t >= .999) ok = [r2(tx), r2(ty), r2(tz)]
    }
    if (!ok) return null; out.push(ok)
  }
  return out
}
// what never changes from round to round: the buildings of the map and where the stands go. Once per world (again if props were added).
const GEO = new WeakMap()
function geography(A) {
  const w = A.world, old = GEO.get(w); if (old && old.props === w.props.length) return old
  const g = { props: w.props.length, blds: [], flats: [], sites: SITES.map(() => []), stands: [] }
  for (const b of w.d.bld) {
    const x = (b.box[0] + b.box[1]) / 2, z = (b.box[2] + b.box[3]) / 2; if (b.nosolid && !b.hero || Math.hypot(x - AREA.x, z - AREA.z) > AREA.r - 25) continue
    g.blds.push(b); SITES.forEach((s, i) => { if (Math.hypot(x - s[1], z - s[2]) < 95) g.sites[i].push(b) })
    if (!b.hero && !b.nosolid && b.k !== 0 && b.k !== 1 && b.k !== 5 && b.h > 2.8 && b.h < 11 && Math.min(b.box[1] - b.box[0], b.box[3] - b.box[2]) > 8) g.flats.push(b) // houses and garages have pitched roofs
  }
  const stand = (type, sx, sz) => {
    let spare = null
    for (let i = 0; i < 700; i++) {
      const [x, z] = spiral(sx, sz, i, 3.4); if (!open(A, x, z, 2.2)) continue
      const y = w.terrain(x, z), s = { type, x: r2(x), y: r2(y), z: r2(z), yaw: 0, targets: null }; spare ??= s
      if (type === 'office') { let best = -1; for (let k = 0; k < 8; k++) { const a = k * TAU / 8, d = w.raycast(x, y + 1.5, z, x + Math.sin(a) * 40, y + 1.5, z - Math.cos(a) * 40); if (d > best + .01) { best = d; s.yaw = r3(a) } } return g.stands.push(s) }
      for (let k = 0; k < 12; k++) if (s.targets = lane(A, x, y, z, k * TAU / 12)) { s.yaw = r3(k * TAU / 12); return g.stands.push(s) }
    }
    if (spare) { spare.targets = Array.from({ length: 6 }, (_, i) => { const a = (i - 2.5) * .12, d = 10 + i * 3, x = spare.x + Math.sin(a) * d, z = spare.z - Math.cos(a) * d; return [r2(x), r2(w.terrain(x, z)), r2(z)] }); g.stands.push(spare) }
  }
  for (const [x, z] of RANGES) stand('range', x, z)
  for (const [x, z] of OFFICES) stand('office', x, z)
  GEO.set(w, g); return g
}
// Where chests, ammo cans and floor loot go this round. -> {chests:[{x,y,z,yaw}], cans, floor}
function placement(A, rng) {
  const g = geography(A), w = A.world, used = new Map(), out = { chests: [], cans: [], floor: [] }
  const clash = (x, z, r) => { const a = Math.floor(x / 8), b = Math.floor(z / 8); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (const q of used.get(i * 4096 + j) || NONE) if (Math.hypot(q.x - x, q.z - z) < r) return true; return g.stands.some(s => Math.hypot(s.x - x, s.z - z) < 6) }
  const put = (list, x, y, z, yaw) => { const s = { x: r2(x), y: r2(y), z: r2(z), yaw: r2(yaw) }, k = Math.floor(x / 8) * 4096 + Math.floor(z / 8); if (!used.has(k)) used.set(k, []); used.get(k).push(s); list.push(s); return true }
  // a point on a building's outline: [x, z, outward nx, nz]
  const edge = b => { const R = b.ring, i = rng() * R.length | 0, p = R[i], q = R[(i + 1) % R.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 2) return null; const t = .1 + rng() * .8, x = p[0] + (q[0] - p[0]) * t, z = p[1] + (q[1] - p[1]) * t; let nx = (q[1] - p[1]) / L, nz = -(q[0] - p[0]) / L; if (inRing(x + nx * .3, z + nz * .3, R)) { nx = -nx; nz = -nz } return [x, z, nx, nz] }
  const beside = (list, blds, wide) => { if (!blds.length) return false; const e = edge(blds[rng() * blds.length | 0]); if (!e) return false; const d = (wide ? 1.3 : 1) + rng() * 1.8, x = e[0] + e[2] * d, z = e[1] + e[3] * d; return !clash(x, z, 4) && open(A, x, z, wide) && airy(A, x, z) && put(list, x, w.terrain(x, z), z, Math.atan2(e[2], -e[3])) }
  const lawn = (list, [, X, Z], R, wide) => { const a = rng() * TAU, r = 6 + Math.sqrt(rng()) * R, x = X + Math.cos(a) * r, z = Z + Math.sin(a) * r; return !clash(x, z, 5) && open(A, x, z, wide) && airy(A, x, z) && put(list, x, w.terrain(x, z), z, rng() * TAU) }
  // along the walk of a road bridge
  const span = (list, [, X, Z]) => { const a = rng() * TAU, r = Math.sqrt(rng()) * 90, x = X + Math.cos(a) * r, z = Z + Math.sin(a) * r, k = w.deckAt(x, z); if (!k || k.s.deck.rail || Math.hypot(x - AREA.x, z - AREA.z) > AREA.r - 25) return false; const e = k.half - Math.abs(k.lat), y = k.y; return e > 1 && e < 2.8 && y > w.terrain(x, z) + 2 && !clash(x, z, 6) && free(A, x, z, y) && put(list, x, y, z, rng() * TAU) }
  // just inside the parapet: the middle of a roof has fans and ducts
  const roof = list => { const b = g.flats[rng() * g.flats.length | 0], e = b && edge(b); if (!e) return false; const x = e[0] - e[2] * 1.7, z = e[1] - e[3] * 1.7; if (Math.hypot(x - AREA.x, z - AREA.z) > AREA.r - 25 || clash(x, z, 5) || A.roofAt(x, z) !== b) return false; for (let i = 0; i < 4; i++) if (A.roofAt(x + [1, -1, 0, 0][i], z + [0, 0, 1, -1][i]) !== b) return false; return free(A, x, z, b.top) && put(list, x, b.top, z, Math.atan2(-e[2], e[3])) }
  const want = (n, tries, f) => { for (let i = 0; n > 0 && i < tries; i++) if (f(i)) n-- }
  SITES.forEach((s, i) => { const near = g.sites[i], any = (list, n, wide) => want(n, n * 60, k => near.length && k % 4 ? beside(list, near, wide) : k % 2 ? span(list, s) : lawn(list, s, 55 + k * .3, wide)); any(out.chests, 4, .6); any(out.cans, 1, .6); any(out.floor, 9, 0) })
  want(14, 300, () => roof(out.chests)); want(22, 400, () => roof(out.floor))
  want(CHESTS - out.chests.length, 2500, () => beside(out.chests, g.blds, .6)); want(CANS - out.cans.length, 1200, () => beside(out.cans, g.blds, .6)); want(FLOOR - out.floor.length, 5000, () => beside(out.floor, g.blds, 0))
  // nobody lands in a loot desert: a trunk and two finds wherever the nearest trunk is a long run away
  for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) { const x = AREA.x + i * 120, z = AREA.z + j * 120, s = ['', x, z]; if (Math.hypot(i, j) * 120 > AREA.r - 60 || w.isWater(x, z) || out.chests.some(c => Math.hypot(c.x - x, c.z - z) < 92)) continue; want(1, 40, k => lawn(out.chests, s, 45 + k, .6)); want(2, 80, k => lawn(out.floor, s, 45 + k, 0)) }
  return out
}
// one centre per storm phase: each circle lies inside the one before, on dry open ground when there is any
function rollCentres(A, rng) {
  const out = []; let X = AREA.x, Z = AREA.z, R = AREA.r
  for (const s of STORM) {
    let best = null, top = -1
    for (let i = 0; i < 60 && top < 1.9; i++) {
      const a = rng() * TAU, d = Math.sqrt(rng()) * (R - s.r) * .96, x = X + Math.cos(a) * d, z = Z + Math.sin(a) * d, m = Math.max(5, s.r * .6); let land = 0
      for (let k = 0; k < 10; k++) if (A.terrain(x + Math.cos(k * TAU / 10) * m, z + Math.sin(k * TAU / 10) * m) > .1) land++
      const q = land / 10 + (A.terrain(x, z) > .2 && !A.roofAt(x, z) ? 1 : 0); if (q > top) { top = q; best = [r1(x), r1(z)] }
    }
    out.push(best); X = best[0]; Z = best[1]; R = s.r
  }
  return out
}
function rollPlane(rng) { // a chord through the map, in from outside, last call just before the far edge
  const a = rng() * TAU, dx = Math.cos(a), dz = Math.sin(a), off = (rng() - .5) * AREA.r, half = Math.sqrt((AREA.r - 25) ** 2 - off * off), x = AREA.x - dz * off, z = AREA.z + dx * off
  return { x0: r1(x - dx * (half + 90)), z0: r1(z - dz * (half + 90)), x1: r1(x + dx * half), z1: r1(z + dz * half), y: PLANE.y, secs: r2((2 * half + 90) / PLANE.speed) }
}

const box = (p, x, z) => { const X = p.cx * CELL, Z = p.cz * CELL, w = p.type === 'wall' && p.r === 3 ? 0 : CELL, d = p.type === 'wall' && p.r === 0 ? 0 : CELL; return Math.hypot(Math.max(X - x, 0, x - X - w), Math.max(Z - z, 0, z - Z - d)) } // flat distance to a piece
const _q = { type: '', cx: 0, cz: 0, y: 0, r: 0 }
// do they carry each other? touches(), and also a piece set down up to .7 m over another, which Arena.holds allows
const linked = (a, b) => { if (touches(a, b)) return true; _q.type = a.type; _q.cx = a.cx; _q.cz = a.cz; _q.r = a.r; _q.y = a.y - .4; if (touches(_q, b)) return true; _q.y = a.y + .4; return touches(_q, b) }

// ---- fair hits: where everybody was in the last half second or so, so that a shot meets its target where the shooter saw it. No more than REWIND seconds back, whatever the shot says
const REWIND = .35, PAST = 20, STEP = .035, SLACK = .7, DRIFT = .03 // PAST places at least STEP apart; SLACK m round the body; DRIFT s of running for uneven news
// A place younger than STEP is written over, so nobody can flush their own past by sending a thousand poses
function past(a, t) { const p = a.pose, h = a.past; if (t - a.pastAt >= STEP || !a.pastN) { a.pastN++; a.pastAt = t } const i = (a.pastN - 1) % PAST * 4; h[i] = t; h[i + 1] = p[0]; h[i + 2] = p[1]; h[i + 3] = p[2] }
const forget = a => { a.pastN = 0; past(a, a.poseAt) }
// -> [x, y, z, speed] at the moment `at`. Anything that is not a time, or lies ahead, is now
const seen = [0, 0, 0, 0], clamp = (v, a, b) => v < a ? a : v > b ? b : v
function back(a, at, now) {
  const h = a.past, n = Math.min(a.pastN, PAST), p = a.pose, t = typeof at === 'number' && at < now ? Math.max(at, now - REWIND) : now; let x = p[0], y = p[1], z = p[2], T = now, v = 0 // from the newest back; NaN is not smaller than now
  for (let k = 1; k <= n; k++) { const i = (a.pastN - k) % PAST * 4, dt = T - h[i]; if (dt > 0) v = Math.min(45, Math.hypot(x - h[i + 1], z - h[i + 3]) / Math.max(dt, STEP)); if (h[i] <= t) { const f = dt > 0 ? (t - h[i]) / dt : 1; x = h[i + 1] + (x - h[i + 1]) * f; y = h[i + 2] + (y - h[i + 2]) * f; z = h[i + 3] + (z - h[i + 3]) * f; break } x = h[i + 1]; y = h[i + 2]; z = h[i + 3]; T = h[i] }
  seen[0] = x; seen[1] = y; seen[2] = z; seen[3] = v; return seen
}

export class Match {
  // squad: 3 deals squads of three (royale only), 1 is everybody for themselves. solo: true gives the short warm-up. names, botLook: BOT_NAMES and botLook from bots.js (plain ones are used without them)
  constructor({ arena, seed = 1, mode = 'royale', squad = 1, fill = FILL, brains = null, solo = false, names = FOLK, botLook = null } = {}) {
    this.arena = arena; this.mode = mode === 'roam' ? 'roam' : 'royale'; this.squad = this.mode === 'royale' && squad > 1 ? SQUAD.size : 1; this.seed0 = Number.isFinite(+seed) ? +seed | 0 : 1; this.fill = int(fill, 0, 40) ? fill : FILL; this.brains = typeof brains === 'function' ? brains : null; this.solo = !!solo; this.names = Array.isArray(names) && names.length ? names : FOLK; this.botLook = typeof botLook === 'function' ? botLook : null
    this.actors = new Map(); this.loot = new Map(); this.chests = new Map(); this.stands = new Map(); this.perched = new Set(); this.refill = []
    this.t = 0; this.round = 0; this.nid = 1; this.nbot = 1; this.host = ''; this.q = []; this.addL = []; this.delL = []; this.addB = []; this.delB = []; this.hpB = new Map(); this._s = {}
    this.newRound(); this.q.length = 0 // nobody has joined: full() tells the first player
  }
  // ---- talking
  all(m) { this.q.push(['all', m]) }
  tell(id, m) { const a = this.actors.get(id); if (a && !a.bot) this.q.push([id, m]) }
  feed(text, kind = 'info', to = null) { const m = { k: 'feed', text, kind }; to ? this.tell(to, m) : this.all(m) }
  say(id, text) { this.handle(id, { k: 'say', text }) }
  nag(a, text) { if (this.t - a.nagAt > 1.5) { a.nagAt = this.t; this.feed(text, 'bad', a.id) } }
  drain() {
    const out = []
    if (this.addL.length || this.delL.length) { split('loot', 'add', this.addL.map(this.lootRow), out); if (this.delL.length) split('loot', 'del', this.delL, out); this.addL.length = 0; this.delL.length = 0 }
    if (this.addB.length || this.delB.length || this.hpB.size) { split('build', 'add', this.addB.map(this.pieceRow), out); split('build', 'hp', [...this.hpB], out); split('build', 'del', this.delB, out); this.addB.length = 0; this.delB.length = 0; this.hpB.clear() }
    for (const m of out) { if (m.k === 'loot') { m.add ??= []; m.del ??= [] } else { m.add ??= []; m.del ??= []; m.hp ??= [] } this.q.push(['all', m]) }
    if (!this.q.length) return NONE; const q = this.q; this.q = []; return q
  }
  lootRow(l) { return [l.id, l.key, l.n, l.x, l.y, l.z, l.mag] }
  pieceRow(p) { return [p.id, TYPES.indexOf(p.type), p.cx, p.cz, p.y, p.r, p.mat, p.hp, p.by] }
  whoRow(a) { const r = { id: a.id, name: a.name, look: a.look, bot: a.bot }; if (this.squad > 1) { r.team = a.team; r.out = !a.alive } return r }
  matchMsg() { return { k: 'match', mode: this.mode, squad: this.squad, seed: this.seed, phase: this.phase, t: r2(this.t), plane: this.plane, centres: this.centres, storm: this.storm ? r2(this.armed()) : -1, left: r2(this.left()) } }
  armed() { return this.t - this.armedAt }
  left() { return this.phase === 'warmup' ? Math.max(0, this.warm - this.pt) : this.phase === 'plane' ? Math.max(0, this.plane.secs - this.pt) : this.phase === 'over' ? Math.max(0, OVER - this.pt) : 0 }
  me(a) { return { k: 'me', hp: a.hp, shield: a.shield, alive: a.alive, phase: a.phase, lic: a.lic, slots: a.slots.map(s => s && { key: s.key, n: s.n, mag: s.mag }), sel: a.sel, ammo: { ...a.ammo }, mats: a.mats.slice(), kills: a.kills, use: a.use && { key: a.use.key, left: r2(a.use.left), secs: a.use.secs }, reload: r2(a.reload), place: a.place, back: this.squad > 1 && a.back ? r2(Math.max(0, a.back - this.t)) : 0 } }
  worldMsgs(out, skip) { // stands, chests, crates in the air, loot and builds
    const ch = [], fall = []; for (const c of this.chests.values()) if (!c.opened) c.land > this.t ? fall.push(c) : ch.push([c.id, c.kind, c.x, c.y, c.z, c.yaw])
    split('stands', 'list', [...this.stands.values()].map(s => [s.id, s.type, s.x, s.y, s.z, s.yaw]), out); split('chests', 'list', ch, out)
    for (const c of fall) out.push({ k: 'airdrop', id: c.id, x: c.x, y: c.y, z: c.z, secs: r2(c.land - this.t) })
    // whatever still waits in the next drain() goes to everybody, the newcomer too: not twice
    for (const m of split('loot', 'add', [...this.loot.values()].filter(l => !skip || !this.addL.includes(l)).map(this.lootRow), [])) { m.del = []; out.push(m) }
    for (const m of split('build', 'add', [...this.arena.pieces.values()].filter(p => !skip || !this.addB.includes(p)).map(this.pieceRow), [])) { m.del = []; m.hp = []; out.push(m) }
    return out
  }
  full(id) {
    const out = [this.matchMsg()], a = this.actors.get(id); split('who', 'list', [...this.actors.values()].map(this.whoRow, this), out); this.worldMsgs(out, true)
    for (const b of this.actors.values()) if (b.lic) out.push({ k: 'lic', id: b.id, lic: b.lic })
    if (a) out.push(this.me(a)); return out
  }
  snap() {
    const b = [], h = []; let n = 0
    for (const a of this.actors.values()) { if (a.alive) n++; if (!a.bot) h.push([a.id, a.hp, a.shield, r2(a.poseAt), r2(a.pose[0]), r2(a.pose[2])]); else if (a.alive) { const p = a.pose; b.push([a.id, r2(p[0]), r2(p[1]), r2(p[2]), r2(p[3]), r2(p[4]), r1(p[5]), r1(p[6]), p[7], a.slots[a.sel]?.key || '', a.hp, a.shield]) } }
    return { t: r2(this.t), ph: this.phase, n, storm: this.storm ? r2(this.armed()) : -1, b, h }
  }
  // ---- people
  alive() { let n = 0; for (const a of this.actors.values()) if (a.alive) n++; return n }
  // ---- squads. Without them everybody is a side of their own
  ally(a, b) { return this.squad > 1 && a !== b && a.team >= 0 && a.team === b.team }
  squadOf(team) { const l = []; if (team >= 0) for (const a of this.actors.values()) if (a.team === team) l.push(a); return l }
  sides() { if (this.squad < 2) return this.alive(); const s = new Set(); for (const a of this.actors.values()) if (a.alive) s.add(a.team < 0 ? a.id : a.team); return s.size }
  deal() { const l = [...this.actors.values()], ids = bot => l.filter(a => a.bot === bot).map(a => a.id), to = dealSquads(ids(false), ids(true), this.squad), out = []; for (const a of l) a.team = to.get(a.id); split('who', 'list', l.map(this.whoRow, this), out); for (const m of out) this.all(m) }
  // somebody who comes late takes an empty place in a squad that still stands, with people first; else a squad of their own
  seat(a) {
    const n = new Map(); let next = 0, best = null; for (const b of this.actors.values()) if (b !== a && b.team >= 0) { let s = n.get(b.team); if (!s) n.set(b.team, s = { team: b.team, n: 0, up: 0, real: 0 }); s.n++; if (b.alive) s.up++; if (!b.bot) s.real++; next = Math.max(next, b.team + 1) }
    for (const s of n.values()) if (s.n < this.squad && s.up && (!best || s.real > best.real)) best = s; a.team = best ? best.team : next
  }
  wiped(team) { if (!this.live) return; const place = this.sides() + 1; for (const a of this.squadOf(team)) { a.place = place; a.back = 0; a.dirty = true } this.all({ k: 'wiped', team, place, left: place - 1 }) }
  get open() { return this.squad > 1 && (this.phase === 'plane' || this.phase === 'play' && !!this.storm && this.storm.phase < SQUAD.last) } // may the beaten still come back? Early jumpers fight while the plane still flies
  get live() { return this.phase === 'plane' || this.phase === 'play' }
  actor(id, name, look, bot) { const a = { id, name, look, bot, alive: true, phase: 'wait', pose: [AREA.x, 0, AREA.z, 0, 0, 0, 0, F.ground, ''], hp: HP, shield: 0, lic: 0, slots: [], sel: 0, ammo: {}, mats: [0, 0, 0], kills: 0, use: null, reload: 0, place: 0, team: -1, bloom: 0, bloomAt: 0, past: new Float64Array(PAST * 4), pastN: 0, pastAt: -9, dirty: true, meAt: -1, brain: null, skill: .5 }; this.fresh(a); a.kills = 0; return a }
  strip(a) { a.slots = [{ key: '', n: 1 }, null, null, null, null, null]; a.sel = 0; for (const k in AMMO) a.ammo[k] = 0; a.mats[0] = a.mats[1] = a.mats[2] = 0; a.use = null; a.reload = 0; a.dirty = true }
  fresh(a) { this.strip(a); a.alive = true; a.hp = HP; a.shield = 0; a.place = 0; a.cool = Object.create(null); a.shells = []; a.test = null; a.office = null; a.hurtBy = ''; a.hurtAt = -99; a.nagAt = -99; a.hintAt = -99; a.reactAt = -99; a.buildAt = -99; a.stormT = 0; a.back = 0; a.poseAt = this.t }
  join(id, { name = '', look = {}, bot = false } = {}) {
    if (typeof id !== 'string' || !id || id.length > 40) return null
    name = cleanText(name, NAME_MAX) || 'Player'; look = cleanLook(look); look.kid = false; look.height = Math.max(1.7, look.height)
    let a = this.actors.get(id); if (a) { a.name = name; a.look = look; this.all({ k: 'who', list: [this.whoRow(a)] }); return a }
    let n = 0; for (const b of this.actors.values()) if (b.bot === !!bot) n++
    if (!bot) { if (n >= MAX_HUMANS) return null; if (!this.host) this.host = id }
    a = this.actor(id, name, look, !!bot); this.actors.set(id, a); if (!bot) this.trim(a); const soon = this.phase === 'play' && this.mode === 'royale' && this.armed() < STORM[0].wait; if (this.squad > 1 && a.team < 0 && (soon || this.phase === 'plane')) this.seat(a); this.all({ k: 'who', list: [this.whoRow(a)] })
    if (bot) { const u = this.rng(); a.skill = [.85, .6][n] === undefined ? .05 + u * u * .5 : [.85, .6][n] + u * .12; this.wake(a) }
    if (this.phase === 'warmup') this.gather(a)
    else if (this.phase === 'plane') { a.phase = 'plane'; this.ride(a) }
    else if (this.mode === 'roam') this.enter(a)
    else if (soon) { if (!this.redeploy(a)) { const s = this.spot(this.storm.nx, this.storm.nz, 0, this.storm.nr); a.phase = 'ground'; this.put(a, s) } this.total = Math.max(this.total, this.sides()) } // early enough: still in the round
    else { a.alive = false; a.hp = 0; a.phase = 'wait'; this.feed('This round is under way. You are in the next one.', 'info', id) }
    return a
  }
  leave(id) {
    const a = this.actors.get(id); if (!a) return; if (a.alive && this.live && a.phase === 'ground') this.spill(a); this.quit(a, true); this.actors.delete(id); this.all({ k: 'gone', id }); if (this.squad > 1 && a.alive && !this.squadOf(a.team).some(b => b.alive)) this.wiped(a.team)
    if (this.host === id) { this.host = ''; for (const b of this.actors.values()) if (!b.bot) { this.host = b.id; break } }
    if (this.phase === 'warmup') this.fillUp(); this.judge()
  }
  wake(a) { a.brain = null; if (this.brains) try { a.brain = this.brains(this, a, a.skill) } catch (e) { console.warn('royale: a bot would not wake', e) } }
  fillUp() {
    while (this.actors.size < this.fill) {
      const taken = new Set([...this.actors.values()].map(a => a.name)), left = this.names.filter(n => !taken.has(n)), name = left.length ? left[this.rng() * left.length | 0] : 'Cousin ' + this.nbot
      const c = () => COLORS[this.rng() * COLORS.length | 0]; let id; do id = 'b' + this.nbot++; while (this.actors.has(id))
      this.join(id, { name, look: this.botLook ? this.botLook(this.rng) : { body: this.rng() < .5 ? 'm' : 'f', topColor: c(), bottomColor: c(), hat: ['none', 'cap', 'toque', 'trucker'][this.rng() * 4 | 0], hatColor: c() }, bot: true })
    }
  }
  trim(p) { // a person takes a bot's seat, as long as the bot is not in the game yet
    if (this.actors.size <= this.fill) return; let b = null, k = 0; for (const a of this.actors.values()) if (a.bot && (this.mode === 'roam' || a.phase === 'wait' && this.phase === 'warmup' || a.phase === 'plane')) { const n = this.squad > 1 && this.squadOf(a.team).some(q => !q.bot) ? 1 : 0; if (n >= k) { k = n; b = a } }
    if (b) { p.team = b.team; this.actors.delete(b.id); this.all({ k: 'gone', id: b.id }) }
  }
  put(a, s) { const p = a.pose; p[0] = s[0]; p[1] = s[1]; p[2] = s[2]; p[5] = p[6] = 0; p[7] = F.ground; a.poseAt = this.t; a.dirty = true; forget(a); this.tell(a.id, { k: 'spawn', id: a.id, x: s[0], y: s[1], z: s[2] }) }
  // open ground between r0 and r1 metres from a point
  spot(x, z, r0, r1) { const A = this.arena; for (let i = 0; i < 160; i++) { const a = this.rng() * TAU, r = r0 + Math.sqrt(this.rng()) * Math.max(4, r1 - r0) * (1 + i / 80), X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (open(A, X, Z) && airy(A, X, Z)) return [r2(X), r2(A.ground(X, Z, A.terrain(X, Z) + .3)), r2(Z)] } const s = this.places.floor[this.rng() * this.places.floor.length | 0]; return s ? [s.x, s.y, s.z] : [x, r2(this.arena.terrain(x, z)), z] }
  gather(a) { a.phase = 'wait'; this.put(a, this.spot(this.camp[1], this.camp[2], 0, 26)) }
  enter(a) { a.phase = 'ground'; this.put(a, this.spot(this.camp[1], this.camp[2], 0, a.bot ? 420 : 30)) }
  // ---- rounds
  newRound() {
    const A = this.arena; this.round++; this.seed = this.round === 1 ? this.seed0 : Math.imul(this.seed0 + this.round * 7919, 2654435761) | 0; const rng = this.rng = mulberry(this.seed)
    A.clear(); this.loot.clear(); this.chests.clear(); this.stands.clear(); this.perched.clear(); this.refill.length = this.addL.length = this.delL.length = this.addB.length = this.delB.length = 0; this.hpB.clear()
    this.storm = null; this.armedAt = 0; this.wasMoving = false; this.stormI = -1; this.slow = 0; this.total = 0; this.playAt = 0; this.camp = SITES[rng() * SITES.length | 0]; this.warm = this.solo ? WARM_SOLO : WARM
    this.centres = rollCentres(A, rng); this.plane = this.mode === 'roam' ? null : rollPlane(rng)
    for (const s of geography(A).stands) { const id = this.nid++; this.stands.set(id, { ...s, id }) }
    this.places = placement(A, rng)
    for (const [list, kind] of [[this.places.chests, 'chest'], [this.places.cans, 'ammo']]) for (const s of list) { const id = this.nid++; this.chests.set(id, { id, kind, x: s.x, y: s.y, z: s.z, yaw: s.yaw, opened: false, land: 0, back: 0 }) }
    for (const s of this.places.floor) this.stock(s)
    this.addL.length = 0 // the whole list goes out below
    this.phase = this.mode === 'roam' ? 'play' : 'warmup'; this.pt = 0; this.dropAt = this.t + (this.mode === 'roam' ? 60 : 1e9)
    for (const a of [...this.actors.values()]) { if (a.bot && this.actors.size > this.fill) { this.actors.delete(a.id); this.all({ k: 'gone', id: a.id }); continue } this.fresh(a); a.kills = 0; a.team = -1; if (this.mode === 'royale') a.lic = 0; if (a.bot) this.wake(a) }
    this.all(this.matchMsg()); const out = []; if (this.actors.size) split('who', 'list', [...this.actors.values()].map(this.whoRow, this), out); for (const m of this.worldMsgs(out, false)) this.all(m)
    for (const a of this.actors.values()) this.mode === 'roam' ? this.enter(a) : this.gather(a)
    this.fillUp()
  }
  setPhase(p) { this.phase = p; this.pt = 0; this.all(this.matchMsg()) }
  board() { for (const a of this.actors.values()) { this.fresh(a); a.phase = 'plane'; this.ride(a) } if (this.squad > 1) this.deal(); this.setPhase('plane'); this.feed('All aboard the crop duster. Mind the smell.') }
  play() {
    for (const a of this.actors.values()) if (a.phase === 'plane' && a.alive) { a.phase = 'air'; a.dirty = true; if (a.bot && !a.brain) { a.phase = 'ground'; this.put(a, this.spot(AREA.x, AREA.z, 0, 600)) } }
    this.total = this.sides(); this.armedAt = this.playAt = this.t; this.storm = stormAt(0, this.centres, this._s); this.dropAt = this.t + 35; this.setPhase('play'); this.judge()
  }
  judge() { // last one standing?
    if (this.phase !== 'play' || this.mode === 'roam') return; const n = this.sides(); if (n > 1 || n === 1 && this.total < 2) return
    let w = null; for (const a of this.actors.values()) if (a.alive) w = a
    const won = w ? this.squad > 1 ? this.squadOf(w.team) : [w] : [], m = { k: 'over', winner: w ? w.id : '', name: w ? w.name : '', secs: OVER, time: r1(this.t - this.playAt) }; if (w && this.squad > 1) { m.team = w.team; m.name = squadName(w.team); m.names = won.map(a => a.name) }
    for (const a of won) { a.place = 1; a.back = 0; a.dirty = true; this.quit(a, true) } this.setPhase('over'); this.all(m)
  }
  ride(a) { const p = this.plane, f = Math.min(1, this.phase === 'plane' ? this.pt / p.secs : 0), o = a.pose; o[0] = p.x0 + (p.x1 - p.x0) * f; o[1] = p.y; o[2] = p.z0 + (p.z1 - p.z0) * f; o[3] = Math.atan2(p.x1 - p.x0, p.z0 - p.z1); o[4] = 0; o[5] = PLANE.speed; o[6] = 0; o[7] = F.plane; a.poseAt = this.t }
  step(dt) { if (!(dt > 0)) return; dt = Math.min(dt, 5); while (dt > 1e-6) { const h = Math.min(dt, .1); this.tick(h); dt -= h } }
  tick(dt) {
    this.t += dt; this.pt += dt
    if (this.phase === 'warmup') { if (this.pt >= this.warm) this.board() }
    else if (this.phase === 'plane') { if (this.pt >= this.plane.secs) this.play() }
    else if (this.phase === 'over') { if (this.pt >= OVER) return this.newRound() }
    if (this.phase === 'play' && this.mode === 'royale') {
      const s = stormAt(this.armed(), this.centres, this._s); this.storm = s
      if (s.moving !== this.wasMoving || s.phase !== this.stormI) { this.stormI = s.phase; this.wasMoving = s.moving; if (s.moving) this.feed(s.nr ? 'The Blizzard is moving in.' : 'Last call. The Blizzard is taking the lot.', 'bad'); else if (this.squad > 1 && s.phase === SQUAD.last) this.feed('Redeploy is closed. From here on, out is out.', 'bad') }
    }
    const S = this.phase === 'play' && this.mode === 'royale' ? this.storm : null
    for (const a of this.actors.values()) {
      if (!a.alive) { if (a.back && this.t >= a.back) this.revive(a) }
      else {
        if (a.phase === 'plane') this.ride(a)
        if (a.reload > 0 && (a.reload -= dt) <= 1e-9) this.loaded(a)
        if (a.use && (a.use.left -= dt) <= 1e-9) this.eaten(a)
        if (a.test) this.testing(a, dt)
        if (a.phase === 'ground' && this.live) this.kiosk(a, dt)
        if (S && a.phase !== 'plane') { const p = a.pose; if (Math.hypot(p[0] - S.x, p[2] - S.z) > S.r) { if ((a.stormT += dt) >= 1) { a.stormT -= 1; this.hurt(a, S.dps, '', 'storm') } } else a.stormT = Math.max(0, a.stormT - dt) }
        if (a.brain && a.alive) try { a.brain.think(dt) } catch (e) { console.warn('royale: bot ' + a.id + ' stopped thinking', e); a.brain = null }
        if (a.bot && a.alive) past(a, this.t)
      }
      if (a.dirty && !a.bot && this.t - a.meAt >= .1) { a.dirty = false; a.meAt = this.t; this.q.push([a.id, this.me(a)]) }
    }
    if ((this.slow += dt) >= 1) { this.slow = 0; this.chores() }
  }
  chores() { // once a second
    if (this.phase === 'play' && this.t >= this.dropAt) this.airdrop()
    if (this.mode !== 'roam') return
    const quiet = s => { for (const a of this.actors.values()) if (!a.bot && a.alive && Math.hypot(a.pose[0] - s.x, a.pose[2] - s.z) < 25) return false; return true }
    for (let i = this.refill.length - 1; i >= 0; i--) { const r = this.refill[i]; if (this.t >= r.at && quiet(r.s)) { this.refill.splice(i, 1); this.stock(r.s) } }
    for (const c of this.chests.values()) if (c.back && this.t >= c.back && quiet(c)) { c.back = 0; c.opened = false; this.all({ k: 'chests', list: [[c.id, c.kind, c.x, c.y, c.z, c.yaw]] }) } // the same id again = closed again
    if (this.loot.size > MAX_LOOT) for (const l of this.loot.values()) { if (!l.s) this.unloot(l); if (this.loot.size <= MAX_LOOT) break }
  }
  // back into the round, high over a squadmate and never over the Blizzard, with a small gun and the licence they had. false: nobody left to drop to
  redeploy(a) {
    const l = this.squadOf(a.team).filter(b => b !== a && b.alive && b.phase !== 'plane'), m = l.find(b => !b.bot) || l[0], S = this.storm || AREA; a.back = 0; if (!m) { if (this.squadOf(a.team).some(b => b.alive)) a.back = this.t + 1; return false } // they are all still on the plane: ask again
    const q = m.pose, t = this.rng() * TAU; let x = q[0] + Math.sin(t) * SQUAD.near, z = q[2] - Math.cos(t) * SQUAD.near; const d = Math.hypot(x - S.x, z - S.z), R = S.r * .88; if (d > R) { x = S.x + (x - S.x) * R / d; z = S.z + (z - S.z) * R / d }
    const W = WEAPONS[SQUAD.kit], y = Math.max(this.arena.terrain(x, z), this.arena.roofAt(x, z)?.top ?? 0, q[1]) + SQUAD.up, yaw = Math.atan2(q[0] - x, z - q[2]), p = a.pose
    this.fresh(a); a.phase = 'air'; a.slots[1] = { key: SQUAD.kit, n: 1, mag: W.mag }; a.sel = 1; a.ammo[W.ammo] = AMMO[W.ammo].give; p[0] = r2(x); p[1] = r2(y); p[2] = r2(z); p[3] = r2(yaw); p[4] = p[5] = p[6] = 0; p[7] = F.dive; p[8] = SQUAD.kit
    a.poseAt = this.t; forget(a); a.brain?.reset?.(); this.all({ k: 'spawn', id: a.id, x: p[0], y: p[1], z: p[2], yaw: p[3], air: 1 }); return true
  }
  revive(a) { if (this.squad > 1) return this.redeploy(a); const p = a.pose; this.fresh(a); a.phase = 'ground'; this.put(a, this.spot(p[0], p[2], 40, 110)) }
  // ---- loot
  lay(key, n, x, y, z, mag = 0, s = null) { const l = { id: this.nid++, key, n, x: r2(x), y: r2(y), z: r2(z), mag, s }; this.loot.set(l.id, l); this.addL.push(l); return l }
  unloot(l) { this.loot.delete(l.id); this.perched.delete(l); const i = this.addL.indexOf(l); if (i >= 0) this.addL.splice(i, 1); else this.delL.push(l.id); if (l.s && this.mode === 'roam') this.refill.push({ at: this.t + 45 + this.rng() * 30, s: l.s }) }
  stock(s) { // fill one floor spot; a gun comes with a box of its ammunition beside it
    const R = this.rng, k = roll(T_FLOOR, R), at = (key, n, mag) => this.lay(key, n, s.x, s.y, s.z, mag, s)
    if (k === 'gun') { const w = roll(T_GUN, R), W = WEAPONS[w], a = s.yaw + Math.PI / 2, x = s.x + Math.sin(a) * .8, z = s.z - Math.cos(a) * .8, A = this.arena, up = A.ground(x, z, s.y + .5); at(w, 1, W.mag); const side = Math.abs(up - s.y) < .5 && up > .15 && free(A, x, z, s.y, .3); this.lay('ammo:' + W.ammo, AMMO[W.ammo].give, side ? x : s.x, side ? up : s.y, side ? z : s.z) }
    else if (k === 'food') { const f = roll(T_FOOD, R); at(f, give[f]) } else if (k === 'ammo') { const t = roll(T_AMMO, R); at('ammo:' + t, AMMO[t].give) } else if (k === 'mat') at('mat:' + roll(T_MAT, R), 30); else at(k, 1)
  }
  // lay things round a point, on whatever is under them there, never in a wall. yaw: a half circle that way, else all round
  scatter(list, x, y, z, yaw = null) {
    const A = this.arena, n = list.length, sea = A.world.waterY
    list.forEach(([key, c, mag], i) => {
      const a = yaw === null ? i * TAU / n + .4 : yaw + (n > 1 ? i / (n - 1) - .5 : 0) * 2.4, r = yaw === null ? .5 + .22 * Math.min(n, 7) : 1.35 + (i & 1) * .5, p = { x: x + Math.sin(a) * r, z: z - Math.cos(a) * r }
      if (A.collide(p, .35, y + .3, .8) && (A.roofAt(p.x, p.z)?.top > y + .6 || Math.hypot(p.x - x, p.z - z) > 3)) { p.x = x; p.z = z }
      let g = A.ground(p.x, p.z, y + .4); if (g < y - 1.2 && y - A.ground(x, z, y + .4) < 1) { p.x = x; p.z = z; g = A.ground(x, z, y + .4) } // do not spill over the edge of a roof
      const wet = A.world.isWater(p.x, p.z) && g < sea, l = this.lay(key, c, p.x, wet ? sea + .05 : g, p.z, mag); if (A.pieces.size && !wet) for (const q of A.near(p.x, p.x, p.z, p.z)) if (Math.abs(topAt(q, p.x, p.z, .12) - g) < .02) { this.perched.add(l); break }
    })
  }
  spill(a) { const l = [], p = a.pose; for (let i = 1; i < SLOTS; i++) { const s = a.slots[i]; if (s) l.push([s.key, s.n, s.mag || 0]) } for (const k in a.ammo) if (a.ammo[k] > 0) l.push(['ammo:' + k, a.ammo[k]]); a.mats.forEach((n, i) => { if (n > 0) l.push(['mat:' + i, n]) }); if (l.length) this.scatter(l, p[0], p[1], p[2]) }
  prizes(c) {
    const R = this.rng, gun = t => { const w = roll(t, R), W = WEAPONS[w]; l.push([w, 1, W.mag], ['ammo:' + W.ammo, AMMO[W.ammo].give * (c.kind === 'drop' ? 2 : 1)]) }, l = [], food = () => { const f = roll(T_FOOD, R); l.push([f, give[f]]) }
    if (c.kind === 'ammo') { const a = roll(T_AMMO, R); let b = roll(T_AMMO, R); if (b === a) b = a === 'rifle' ? 'shells' : 'rifle'; l.push(['ammo:' + a, AMMO[a].give], ['ammo:' + b, AMMO[b].give]); if (R() < .35) l.push(['mat:' + roll(T_MAT, R), 30]) }
    else if (c.kind === 'drop') { gun(T_PROH); gun(T_BACK); l.push(R() < .5 ? ['syrup', 2] : ['poutine', 1], ['mat:2', 60]); if (R() < .4) l.push(['card:1', 1]) }
    else { gun(T_CHEST); food(); l.push(['mat:' + roll(T_MAT, R), 30]); if (R() < .3) food(); if (R() < .03) l.push(['card:1', 1]) }
    return l
  }
  airdrop() {
    const S = this.storm; let x = AREA.x, z = AREA.z, r = 500
    if (S) { this.dropAt = this.t + 50 + this.rng() * 20; if (S.phase > 3) { this.dropAt = 1e9; return } x = S.nx; z = S.nz; r = S.nr * .85 }
    else { this.dropAt = this.t + 90; const h = [...this.actors.values()].filter(a => !a.bot && a.alive); if (h.length) { const p = h[this.rng() * h.length | 0].pose; x = p[0]; z = p[2]; r = 140 } }
    const s = this.spot(x, z, 0, r), id = this.nid++, near = SITES.reduce((a, b) => Math.hypot(b[1] - s[0], b[2] - s[2]) < Math.hypot(a[1] - s[0], a[2] - s[2]) ? b : a)
    this.chests.set(id, { id, kind: 'drop', x: s[0], y: s[1], z: s[2], yaw: 0, opened: false, land: this.t + DROP_SECS, back: 0 }); this.all({ k: 'airdrop', id, x: s[0], y: s[1], z: s[2], secs: DROP_SECS }); this.feed('A supply crate is coming down near ' + near[0] + '.', 'good')
  }
  reach(a, o, r) { const p = a.pose; return Math.hypot(p[0] - o.x, p[2] - o.z) <= r && Math.abs(p[1] - o.y) <= 4 }
  // ---- hurting
  // shield first; the Blizzard and falls go straight through it. The hit message's shield: 0 none, 1 it took some, 2 it just broke
  hurt(a, n, by, w, head = false) {
    n = Math.round(n); if (!(n > 0) || !a.alive || !this.live || a.phase === 'wait' || a.phase === 'plane') return; const from = by && this.actors.get(by); if (from && this.ally(a, from)) return // nobody hurts their own squad
    const s = w === 'storm' || w === 'fall' ? 0 : Math.min(a.shield, n), p = a.pose; a.shield -= s; a.hp = Math.max(0, a.hp - (n - s)); a.dirty = true
    if (by && by !== a.id) { a.hurtBy = by; a.hurtAt = this.t }
    if (w !== 'storm') { const m = { k: 'hit', id: a.id, by, n, head, shield: s ? a.shield ? 1 : 2 : 0, x: r2(p[0]), y: r2(p[1] + (head ? EYE : 1.1)), z: r2(p[2]) }; this.tell(a.id, m); if (by && by !== a.id) this.tell(by, m) }
    if (a.hp <= 0) this.down(a, by, w)
  }
  down(a, by, w) {
    a.alive = false; this.quit(a, true); const k = by && by !== a.id ? this.actors.get(by) : null; if (k) { k.kills++; k.dirty = true }
    const left = this.alive(), up = this.squad > 1 && this.squadOf(a.team).some(b => b.alive); a.place = this.mode === 'roam' || up ? 0 : this.sides() + 1; this.spill(a); this.strip(a); a.hp = a.shield = 0; if (this.mode === 'roam') a.back = this.t + RESPAWN; const m = { k: 'down', id: a.id, by, w, place: a.place, left }
    if (this.squad > 1) { if (up && this.open) a.back = this.t + SQUAD.wait; m.back = a.back ? SQUAD.wait : 0 } this.all(m); if (this.squad > 1 && !up) this.wiped(a.team); this.judge()
  }
  // stop what the hands are doing; gone: also leave the range and the kiosk
  quit(a, gone) { if (a.use || a.reload) { a.use = null; a.reload = 0; a.dirty = true } if (!gone) return; if (a.test) this.endTest(a, 'fail'); if (a.office) { this.all({ k: 'office', id: a.office.id, by: a.id, f: -1 }); a.office = null } }
  // ---- hands
  loaded(a) {
    a.reload = 0; a.dirty = true; const s = a.slots[a.sel], W = s && own(WEAPONS, s.key); if (!W) return
    const n = Math.min(W.single ? 1 : W.mag - s.mag, W.mag - s.mag, a.ammo[W.ammo]); if (n > 0) { s.mag += n; a.ammo[W.ammo] -= n } if (W.single && s.mag < W.mag && a.ammo[W.ammo] > 0) a.reload = W.reload
  }
  eaten(a) { const u = a.use, s = a.slots[a.sel], I = ITEMS[u.key]; a.use = null; a.dirty = true; if (!s || s.key !== u.key) return; if (I.heal && a.hp < I.cap) a.hp = Math.min(I.cap, HP, a.hp + I.heal); if (I.shield && a.shield < I.cap) a.shield = Math.min(I.cap, SHIELD, a.shield + I.shield); if (--s.n <= 0) a.slots[a.sel] = null }
  // ---- licences
  setLic(a, n) { a.lic = n; a.dirty = true; const L = LICENCES[n]; this.all({ k: 'lic', id: a.id, lic: n }); this.feed(n === 1 ? 'You have your ' + L.name + '. Restricted firearms will fire now.' : 'Your papers are stamped. Prohibited firearms will fire now.', 'good', a.id); if (n === 2) this.feed(a.name + ' has Prohibited papers.', 'bad') }
  rangeMsg(a, s, i = -1) { const T = a.test, m = { k: 'range', id: T.id, by: a.id, s, n: T.n, left: r2(Math.max(0, T.left)), i }; if (s === 'start') m.targets = this.stands.get(T.id).targets; this.all(m) }
  endTest(a, s, i) { this.rangeMsg(a, s, i); a.test = null }
  testing(a, dt) { const T = a.test; if ((T.left -= dt) <= 0 || !this.reach(a, this.stands.get(T.id), 9)) this.endTest(a, 'fail') }
  kiosk(a, dt) {
    let k = null; if (a.lic < 2) for (const s of this.stands.values()) if (s.type === 'office' && this.reach(a, s, OFFICE.radius)) { k = s; break }
    if (k && a.lic === 0) { if (this.t - a.hintAt > 20) { a.hintAt = this.t; this.feed('The clerk wants to see an RPAL first. Pass the range test.', 'bad', a.id) } k = null }
    const O = a.office; if (O && O.id !== k?.id) { this.all({ k: 'office', id: O.id, by: a.id, f: -1 }); a.office = null }
    if (!k) return
    if (!a.office) { a.office = { id: k.id, secs: 0, told: 0 }; this.all({ k: 'office', id: k.id, by: a.id, f: 0 }); this.feed(a.name + ' is at the Firearms Office. Everybody can hear the bell.', 'bad'); return }
    const o = a.office; o.secs += dt; if (o.secs >= OFFICE.secs) { this.all({ k: 'office', id: k.id, by: a.id, f: 1 }); a.office = null; this.setLic(a, 2) } else if (o.secs - o.told >= .5) { o.told = o.secs; this.all({ k: 'office', id: k.id, by: a.id, f: r3(o.secs / OFFICE.secs) }) }
  }
  // ---- builds
  bare(x, z, y) { const w = this.arena.world, b = this.arena.roofAt(x, z); let g = w.heightAt(x, z, y + 1); if (b && b.top <= y + 1.2 && b.top > g) g = b.top; return g } // the city alone, without anything built
  founded(p) { return p.g ??= grounded(p, (x, z) => this.bare(x, z, p.y)) } // the city never moves: once per piece
  mates(p) { const X = p.cx * CELL, Z = p.cz * CELL, l = []; for (const q of this.arena.near(X, X + CELL, Z, Z + CELL)) if (q !== p && linked(p, q)) l.push(q); return l }
  dent(p, n) { p.hp = Math.round(p.hp - n); if (p.hp <= 0) this.raze(p); else this.hpB.set(p.id, p.hp) }
  gone(p) { this.arena.remove(p.id); this.hpB.delete(p.id); const i = this.addB.indexOf(p); if (i >= 0) this.addB.splice(i, 1); else this.delB.push(p.id) }
  raze(p) { // take a piece away, then everything that only it held up
    const lost = [p], first = this.mates(p), seen = new Set([p]); this.gone(p)
    for (const s of first) {
      if (seen.has(s)) continue; const part = [s], mine = new Set(part); let held = false
      for (let i = 0; i < part.length && !held; i++) { const q = part[i]; if (this.founded(q)) { held = true; break } for (const m of this.mates(q)) if (!mine.has(m)) { mine.add(m); part.push(m) } }
      for (const q of part) seen.add(q); if (!held) for (const q of part) { this.gone(q); lost.push(q) }
    }
    if (this.perched.size) for (const l of [...this.perched]) { if (!lost.some(q => box(q, l.x, l.z) < .2)) continue; const g = this.arena.ground(l.x, l.z, l.y + .05); if (g > l.y - .05) continue; this.unloot(l); this.scatter([[l.key, l.n, l.mag]], l.x, g, l.z) } // loot on it falls down
  }
  // ---- messages in
  pose(id, arr) {
    const a = this.actors.get(id); if (!a || !a.alive || a.phase === 'plane') return; const p = cleanPose(arr); if (!p) return
    // nobody covers ground faster than a dive: a jump further than that has to wait its time out
    if (Math.hypot(p[0] - a.pose[0], p[2] - a.pose[2]) > 14 + 45 * (this.t - a.poseAt)) return
    a.poseAt = this.t; p[7] &= ~F.plane; a.pose = p; past(a, this.t); if (a.phase === 'air' && p[7] & (F.ground | F.swim)) { a.phase = 'ground'; a.dirty = true }
  }
  handle(id, m) {
    const a = this.actors.get(id); if (!a || !m || typeof m !== 'object' || typeof m.k !== 'string') return; const f = DO[m.k]
    if (!f || !a.alive && m.k !== 'react' && m.k !== 'start') return
    if (this.phase === 'warmup' ? !IDLE.has(m.k) : HANDS.has(m.k) && a.phase !== 'ground') return
    f(this, a, m)
  }
}

const IDLE = new Set(['react', 'start', 'say', 'swing']), HANDS = new Set(['fire', 'swing', 'build', 'take', 'open', 'drop', 'use', 'range']) // what works before the flight, and what needs feet on the ground
// the next moment this action is allowed: 20% faster than the book, and .1 s of slack for messages that arrive in a clump
const ready = (M, a, key, rate) => { const c = a.cool[key] ?? -9; if (M.t + .1 < c) return false; a.cool[key] = Math.max(c, M.t) + rate * .8; return true }
const hold = a => a.slots[a.sel]
const DO = { __proto__: null,
  start(M, a) { if (a.id !== M.host || M.mode === 'roam') return; if (M.phase === 'warmup') return M.board(); if (M.phase === 'over') return M.newRound(); if (M.phase === 'play') { for (const b of M.actors.values()) if (!b.bot && (b.alive || b.back)) return; M.newRound() } }, // everybody real is out: no need to watch the bots finish
  react(M, a, m) { if (!(int(m.e, 0, REACTS.length - 1) || REACTS.includes(m.e)) || M.t - a.reactAt < .4) return; a.reactAt = M.t; M.all({ k: 'react', id: a.id, e: m.e }) },
  say(M, a, m) { if (!a.bot || typeof m.text !== 'string') return; const text = cleanText(m.text, CHAT_MAX); if (text) M.all({ k: 'say', id: a.id, text }) }, // people chat through the link
  jump(M, a) { if (a.phase !== 'plane' || M.phase !== 'plane') return; M.ride(a); a.phase = 'air'; a.pose[7] = F.dive; a.dirty = true },
  land(M, a, m) { if (!num(m.v, 0, 1e3)) return; if (a.phase === 'air') { a.phase = 'ground'; a.dirty = true } if (a.phase === 'ground' && m.v > 17) M.hurt(a, (m.v - 17) * 6, M.t - a.hurtAt < 6 && M.actors.has(a.hurtBy) ? a.hurtBy : '', 'fall') },
  sel(M, a, m) { if (!int(m.i, 0, SLOTS - 1) || m.i === a.sel) return; a.sel = m.i; M.quit(a); a.dirty = true },
  swap(M, a, m) { if (!int(m.a, 1, SLOTS - 1) || !int(m.b, 1, SLOTS - 1) || m.a === m.b) return; const s = a.slots, x = s[m.a]; s[m.a] = s[m.b]; s[m.b] = x; a.sel = a.sel === m.a ? m.b : a.sel === m.b ? m.a : a.sel; a.dirty = true }, // what is in the hands stays in the hands
  drop(M, a, m) { if (!int(m.i, 1, SLOTS - 1) || !a.slots[m.i]) return; const s = a.slots[m.i], p = a.pose; if (m.i === a.sel) M.quit(a); a.slots[m.i] = null; a.dirty = true; M.scatter([[s.key, s.n, s.mag || 0]], p[0], p[1], p[2], p[3]) },
  reload(M, a) { const s = hold(a), W = s && own(WEAPONS, s.key); if (!W || a.reload > 0 || s.mag >= W.mag) return; if (!(a.ammo[W.ammo] > 0)) return M.nag(a, 'Out of ' + AMMO[W.ammo].name + ' ammunition.'); a.use = null; a.reload = W.reload; a.dirty = true },
  use(M, a) { const s = hold(a), I = s && own(ITEMS, s.key); if (!I || a.use) return; if (!(I.heal && a.hp < I.cap || I.shield && a.shield < I.cap)) return M.nag(a, 'You are full. Save it for later.'); a.use = { key: s.key, left: I.secs, secs: I.secs }; a.dirty = true },
  fire(M, a, m) {
    const s = hold(a), W = s && own(WEAPONS, s.key); if (!W || m.w !== s.key || !vec(m.o) || !vec(m.d)) return
    const hits = m.hits ?? NONE, b = m.b ?? NONE, L = Math.hypot(...m.d), P = W.pellets || 1; if (!Array.isArray(hits) || !Array.isArray(b) || hits.length > P || b.length > P || !(L > .5 && L < 2)) return
    // a hit: [who, part, distance, pellets, the moment the shooter saw them]
    for (const h of hits) if (!Array.isArray(h) || typeof h[0] !== 'string' || !int(h[1], 0, 9) || !num(h[2], 0, 2e3) || !int(h[3], 1, P)) return
    for (const h of b) if (!Array.isArray(h) || !int(h[0], 1, 1e9) || !int(h[1], 1, P)) return
    const p = a.pose, [ox, oy, oz] = m.o, dx = m.d[0] / L, dy = m.d[1] / L, dz = m.d[2] / L; if (Math.hypot(ox - p[0], oy - p[1] - 1.4, oz - p[2]) > 7) return // the camera's line starts by the shoulder; the rest is lag
    if (a.lic < W.lic) return M.nag(a, 'You need your ' + LICENCES[W.lic].name + (W.lic === 2 ? ' papers' : '') + ' to fire this.')
    if (!(s.mag > 0) || !ready(M, a, s.key, W.rate)) return
    // how wide this gun can spread right now, as the shooter's own game counts it (play.js, shoot): walking, in the air, not looking through the scope, and the kick of the last shots
    a.bloom = Math.max(0, a.bloom - (M.t - a.bloomAt) * .09); a.bloomAt = M.t; const cone = W.spread * (1 + Math.min(1, p[5] / 8) * .8) * (p[7] & F.ground ? 1 : 1.6) + (W.pellets ? 0 : a.bloom) + (W.scope && !(p[7] & F.aim) ? .045 : 0); a.bloom = Math.min(.05, a.bloom + W.kick * .3)
    s.mag--; a.dirty = true; M.quit(a); M.all({ k: 'shot', by: a.id, w: s.key, o: [r2(ox), r2(oy), r2(oz)], d: [r3(dx), r3(dy), r3(dz)] })
    if (W.shell) { a.shells.push({ x: ox, y: oy, z: oz, t: M.t }); if (a.shells.length > 8) a.shells.shift(); return }
    // how far a point lies from the line of fire. The target is where the shooter saw it (back), and the line has to pass its body, or its head, by no more than SLACK plus what the spread and late news can explain
    const along = (x, y, z) => { const vx = x - ox, vy = y - oy, vz = z - oz, t = Math.max(0, vx * dx + vy * dy + vz * dz); return Math.hypot(vx - dx * t, vy - dy * t, vz - dz * t) }; let left = P
    for (const [id, part, , n, h4] of hits) { const t = M.actors.get(id); if (!t || t === a || !t.alive || n > left || M.ally(a, t)) continue; const q = back(t, h4, M.t), D = Math.hypot(q[0] - ox, q[1] + 1 - oy, q[2] - oz), fl = t.pose[7], low = fl & F.crouch, flat = fl & (F.dive | F.swim), top = part === 1 ? low ? 1.12 : flat ? .5 : EYE : low ? 1 : flat ? .75 : 1.45, H2 = dx * dx + dz * dz, T = H2 > 1e-4 ? Math.max(0, ((q[0] - ox) * dx + (q[2] - oz) * dz) / H2) : 0
      if (D > W.range * 1.05 + 3 || along(q[0], q[1] + clamp(oy + dy * T - q[1], part === 1 ? top : 0, top), q[2]) > SLACK + D * cone + q[3] * DRIFT) continue; left -= n; M.hurt(t, damageAt(W, D, part === 1) * n, a.id, s.key, part === 1) }
    for (const [id, n] of b) { const q = M.arena.pieces.get(id); if (!q || n > left) continue; const X = (q.cx + (q.type === 'wall' && q.r === 3 ? 0 : .5)) * CELL, Z = (q.cz + (q.type === 'wall' && q.r === 0 ? 0 : .5)) * CELL, Y = q.y + (q.type === 'floor' ? 0 : H / 2), D = Math.max(0, Math.hypot(X - ox, Y - oy, Z - oz) - 2); if (D > W.range * 1.05 || along(X, Y, Z) > 4) continue; left -= n; M.dent(q, damageAt(W, D, false) * n) }
  },
  boom(M, a, m) {
    if (!vec(m.p)) return; const W = WEAPONS.honker, S = W.shell, [x, y, z] = m.p
    // one burst per shell, no further than it can have flown
    const i = a.shells.findIndex(s => M.t - s.t < 12 && Math.hypot(x - s.x, y - s.y, z - s.z) <= Math.min(W.range * 1.2, 10 + (M.t - s.t + .15) * (S.speed + S.gravity * (M.t - s.t)) * 1.3)); if (i < 0) return; a.shells.splice(i, 1)
    M.all({ k: 'boom', by: a.id, x: r2(x), y: r2(y), z: r2(z) })
    for (const t of [...M.actors.values()]) { if (!t.alive) continue; const p = t.pose, d = Math.hypot(p[0] - x, Math.max(p[1] - y, 0, y - p[1] - 1.8), p[2] - z); if (d >= S.blast || d > 1 && !M.arena.clear3(x, y + .3, z, p[0], p[1] + 1, p[2]) && M.arena.hit.kind !== 'build') continue; M.hurt(t, W.dmg * (1 - .7 * d / S.blast) * (t === a ? .5 : 1) * (d > 1 && M.arena.hit.kind === 'build' ? .4 : 1), a.id, 'honker') }
    for (const q of [...M.arena.near(x - S.blast, x + S.blast, z - S.blast, z + S.blast)]) { if (!M.arena.pieces.has(q.id)) continue; const d = Math.hypot(box(q, x, z), Math.max(q.y - y, 0, y - q.y - (q.type === 'floor' ? 0 : H))); if (d < S.blast) M.dent(q, S.build * (1 - .7 * d / S.blast)) }
  },
  swing(M, a, m) {
    if (a.sel !== 0) return; const h = m.hit ?? null, p = a.pose; let out = null, act = null; if (h !== null && (typeof h !== 'object' || Array.isArray(h))) return
    if (h && 'p' in h) { const t = typeof h.p === 'string' && M.actors.get(h.p); if (!t) return; const q = t.pose; if (t !== a && t.alive && !M.ally(a, t) && Math.hypot(q[0] - p[0], q[2] - p[2]) <= STICK.reach + 1.6 && Math.abs(q[1] - p[1]) < 3) { out = { p: t.id }; act = () => M.hurt(t, STICK.dmg, a.id, '') } }
    else if (h && 'b' in h) { if (!int(h.b, 1, 1e9)) return; const q = M.arena.pieces.get(h.b); if (q && box(q, p[0], p[2]) <= STICK.reach + 1 && p[1] < q.y + H + 2.5 && p[1] + 4 > q.y) { out = { b: q.id }; act = () => M.dent(q, STICK.build) } }
    else if (h) { if (!int(h.m, 0, 2) || !vec(h.at)) return; if (Math.hypot(h.at[0] - p[0], h.at[2] - p[2]) <= STICK.reach + 2 && Math.abs(h.at[1] - p[1]) < 5) { out = { m: h.m, at: h.at.map(r2) }; act = () => { if (a.mats[h.m] < MAT_MAX) { a.mats[h.m] = Math.min(MAT_MAX, a.mats[h.m] + STICK.mats); a.dirty = true } } } }
    if (!ready(M, a, '', STICK.rate)) return; M.quit(a); M.all({ k: 'swung', by: a.id, hit: out }); if (act && M.live) act()
  },
  build(M, a, m) {
    const type = typeof m.type === 'string' && TYPES.includes(m.type) ? m.type : int(m.type, 0, 3) ? TYPES[m.type] : null, A = M.arena, p = a.pose
    if (!type || !int(m.cx, -4e3, 4e3) || !int(m.cz, -4e3, 4e3) || !num(m.y, -50, 500) || !int(m.r, 0, 3) || !int(m.mat, 0, 2) || M.t - a.buildAt < .045) return
    if (a.mats[m.mat] < BUILD_COST) return M.nag(a, 'Not enough ' + MATS[m.mat].name.toLowerCase() + '. Swing your stick at something.')
    const q = canon({ id: 0, type, cx: m.cx, cz: m.cz, y: Math.round(m.y * 20) / 20, r: m.r, mat: m.mat, hp: MATS[m.mat].hp, by: a.id })
    if (box(q, p[0], p[2]) > 9 || Math.abs(q.y - p[1]) > 2 * H + 2 || Math.hypot((q.cx + .5) * CELL - AREA.x, (q.cz + .5) * CELL - AREA.z) > AREA.r + 62 || A.byKey.has(keyOf(q)) || !A.holds(q)) return
    if (A.pieces.size >= MAX_PIECES) M.raze(A.pieces.values().next().value) // the oldest gives way
    q.id = M.nid++; a.buildAt = M.t; a.mats[m.mat] -= BUILD_COST; M.quit(a); a.dirty = true; A.add(q); M.addB.push(q)
  },
  take(M, a, m) {
    const l = int(m.id, 1, 1e9) && M.loot.get(m.id); if (!l || !M.reach(a, l, 5)) return
    const [kind, what] = l.key.split(':'), rest = n => { const s = l.s; l.s = null; M.unloot(l); if (s && M.mode === 'roam') M.refill.push({ at: M.t + 60, s }); if (n > 0) M.lay(l.key, n, l.x, l.y, l.z, l.mag); a.dirty = true }
    if (kind === 'card') { if (a.lic > 0) return M.nag(a, 'You already have your RPAL. Leave it for somebody else.'); rest(0); return M.setLic(a, 1) }
    if (kind === 'ammo' || kind === 'mat') { const o = kind === 'ammo' ? a.ammo : a.mats, n = Math.min(l.n, (kind === 'ammo' ? AMMO[what].max : MAT_MAX) - o[what]); if (n <= 0) return M.nag(a, 'You cannot carry any more of that.'); o[what] += n; return rest(l.n - n) }
    const I = own(ITEMS, l.key); let n = l.n; const S = a.slots, had = n
    if (I) for (let i = 1; i < SLOTS && n; i++) { const s = S[i]; if (s && s.key === l.key && s.n < I.stack) { const k = Math.min(n, I.stack - s.n); s.n += k; n -= k } } // top up a stack first
    if (!n) return rest(0)
    let i = 1; while (i < SLOTS && S[i]) i++
    if (i === SLOTS) { // five full: trade for what is in the hands
      if (n < had) return rest(n)
      if (!a.sel) return M.nag(a, 'Your bag is full. Hold what you want to trade.')
      i = a.sel; const o = S[i]; M.quit(a); S[i] = null; M.scatter([[o.key, o.n, o.mag || 0]], a.pose[0], a.pose[1], a.pose[2], a.pose[3])
    }
    const first = !I && !S.some(s => s && own(WEAPONS, s.key)); S[i] = I ? { key: l.key, n, mag: 0 } : { key: l.key, n: 1, mag: Math.min(l.mag, WEAPONS[l.key].mag) }; if (first && a.sel === 0) a.sel = i; rest(0) // the first gun goes straight to the hands
  },
  open(M, a, m) {
    const c = int(m.id, 1, 1e9) && M.chests.get(m.id); if (!c || c.opened || c.land > M.t || !M.reach(a, c, 5)) return
    c.opened = true; if (M.mode === 'roam' && c.kind !== 'drop') c.back = M.t + 90; M.all({ k: 'opened', id: c.id, by: a.id }); M.scatter(M.prizes(c), c.x, c.y, c.z, c.yaw)
  },
  range(M, a, m) {
    if (m.a === 'start') {
      const s = int(m.id, 1, 1e9) && M.stands.get(m.id); if (!s || s.type !== 'range' || a.test || !M.reach(a, s, 6)) return
      if (a.lic > 0) return M.nag(a, 'You already have your RPAL.')
      for (const b of M.actors.values()) if (b.test?.id === s.id) return M.nag(a, 'The range is in use. Wait your turn.')
      a.test = { id: s.id, n: 0, left: RANGE.secs, down: 0, at: M.t }; M.rangeMsg(a, 'start')
    } else if (m.a === 'hit') { // the host's own clock: nobody drops six gophers in one blink
      const T = a.test; if (!T || !int(m.i, 0, RANGE.hits - 1) || T.down & 1 << m.i || M.t - T.at < .2) return
      T.at = M.t; T.down |= 1 << m.i; if (++T.n < RANGE.hits) return M.rangeMsg(a, 'hit', m.i); M.endTest(a, 'pass', m.i); M.setLic(a, 1)
    }
  }
}
