// The computer players. Each brain moves its own body and then talks to the match with the same messages a person's game sends. No DOM, no three.js.
// One Hub per match (clock, noises, who is after whom) and one Nav per city (a lazy 2.5 m walking map with a path finder that works a little every frame).
import { WEAPONS, STICK, AMMO, ITEMS, BUILD_COST, AREA, SITES, RANGE, OFFICE, PLANE, HP, EYE, HEIGHT, RADIUS, F, REACTS, mulberry, damageAt } from '../../shared/royale.js'

const PI = Math.PI, TAU = PI * 2, hyp = Math.hypot
const wrap = a => { a %= TAU; return a > PI ? a - TAU : a < -PI ? a + TAU : a }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const RUN = 5.2, SPRINT = 8.2, SNEAK = 2.4, GRAV = 23, HOP = 8.3, HOP2 = 9.2 // the same as a person's body in mover.js

// ---- who they are. All invented.
export const BOT_NAMES = ['Gopher Gord', 'Toque Tammy', 'Slough Sally', 'Gravel Road Greg', 'Combine Connie', 'Perogy Pete', 'Chinook Cheryl', 'Dugout Doug', 'Block Heater Bev', 'Bunnyhug Barb', 'Canola Carl', 'Grid Road Glen',
  'Magpie Marge', 'Swather Stan', 'Lentil Len', 'Curling Darlene', 'Quonset Quinn', 'Badger Brad', 'Snowbank Sheila', 'Flax Max', 'Durum Dale', 'Rhubarb Rhonda', 'Skidoo Stu', 'Tailgate Trish', 'Zamboni Zane', 'Mustard Marv', 'Crokinole Carol',
  'Windchill Wendy', 'Stubble Steve', 'Coulee Kate', 'Barley Bernice', 'Elevator Ed', 'Booster Cable Bob', 'Potash Pat', 'Tarp Strap Tina', 'Sunflower Sue', 'Pothole Paul', 'Jackrabbit Jo', 'Coffee Row Ken', 'Frostbite Fern', 'Ditch Dwayne', 'Oilseed Ollie',
  'Pickerel Penny', 'Shelterbelt Shelly', 'Half-Ton Hank', 'Wheat King Walt', 'Dill Pickle Dot', 'Jackfish Mike', 'Hoarfrost Holly', 'Auger Annie']

// Grown-ups of every sort. Only fields cleanLook knows.
export function botLook(rng = Math.random) {
  const pick = s => { const a = s.split(' '); return a[Math.min(a.length - 1, rng() * a.length | 0)] }
  const body = pick('m f'), hair = pick('#241914 #573623 #17171a #b38650 #884129 #d6be92 #544737 #a39a90 #d9d4cc')
  return { kid: false, body, height: 1.7 + rng() * .26, build: .15 + rng() * .8, skin: pick('#79442d #b67754 #e6b793 #eec2a2 #cc936a #59372b #a2684c #dda782 #8a5a3c'), eyes: pick('#4c3328 #755331 #76919a #68856f'),
    hairColor: hair, hairStyle: pick(body === 'm' ? 'fade messy short buzz bald long short messy' : 'long bun messy long short bun'), beard: body === 'f' ? 'none' : pick('none none stubble short full full'), beardColor: hair,
    hat: pick('toque toque cap trucker trucker none none'), hatColor: pick('#24374a #bf4d32 #2f7d46 #e0a526 #efe0c4 #d9743a #6b2f6b'), glasses: pick('none none none clear shades'),
    top: pick('hoodie hoodie plaid plaid jacket parka jersey tee'), topColor: pick('#2f7d46 #722737 #293c55 #c28b32 #b73829 #447d95 #303038 #d9743a #725f85 #efddc8 #3aa66a'), topText: '', topBadge: rng() < .3 ? String(1 + (rng() * 98 | 0)) : '',
    bottom: pick('jeans jeans cargo joggers'), bottomColor: pick('#22334e #545965 #434439 #86745d #28333b #66819b'), shoes: pick('boots boots sneakers'), shoeColor: pick('#ede3d1 #40342b #212126 #915738'), socks: '' }
}
// The match rolls skill evenly between .15 and .9. Here most of that becomes easy, and only the top tenth, one or two in a match, is good.
export const temper = k => { const u = clamp((k - .15) / .75, 0, 1); return u > .91 ? .74 + (u - .91) * 2 : .04 + u * u * .5 }

const LINES = {
  drop: ['Here goes nothin.', 'Geronimo, eh!', 'Last one down buys the double-doubles.', 'I can see my house from here. And everybody else’s.', 'Flat as a pancake down there.', 'Should have packed a second bunnyhug.', 'You can watch your dog run away for three days from up here.'],
  land: ['Anybody seen my other mitt?', 'Parking is always free if you fall in.', 'Smells like the river. And poutine.', 'Watch for gophers.', 'Okay bud, let’s find a pump.', 'Nice day for it. Only minus forty.'],
  loot: ['Finders keepers, bud.', 'Ooh, that’s a keeper.', 'Grandpa had one just like this.', 'That was in better shape than my half-ton.', 'Giver!'],
  kill: ['Sorry! Sorry about that.', 'Sorry bud, had to be done.', 'Back to the gravel road with you.', 'That’s how we do it at deer camp.', 'No hard feelings, eh?', 'Cleaner than a fresh sheet of ice.', 'Somebody call the Zamboni.', 'You’ll want a coffee after that one.'],
  hurt: ['Hey! I just washed this bunnyhug!', 'Ow, jeez.', 'Who’s shooting? That’s just rude.', 'Okay, okay, I felt that one.', 'Not the parka!'],
  storm: ['It’s a dry cold, they said.', 'Should have plugged in the truck.', 'Blizzard’s coming. Classic October.', 'Wind chill’s a real treat today.', 'Roads are closed, I’m on foot.', 'I’ve shovelled worse.'],
  idle: ['Anybody been out to the weir today?', 'Go Riders. That’s all I got.', 'Who parks on a snow route? Honestly.', 'I saw a gopher bigger than my dog.', 'You betcha.', 'Turn left where the elevator used to be.', 'My truck’s been warming up since Tuesday.', 'This is nothing, you should see the grid road to my place.',
    'Anybody want a bunch of zucchini?', 'Pelicans at the weir, best show in town.', 'Three layers and I’m still cold.', 'Is it too early for a pie?', 'Potholes got my last two rims.', 'I’m only here for the pickle chips.', 'Mosquitoes are worse than this.', 'Just gonna sneak past ya there.'],
  range: ['Passed! Somebody frame that.', 'RPAL, baby. Paperwork is power.', 'Six for six. Well, six for some.'],
  win: ['Well shoot, I won!', 'Drinks are on the Riders.', 'Tell coffee row about this one!', 'Sorry everybody. Good game!'] }

// ---- the walking map: cells of 2.5 m, looked at the first time somebody needs them. 0 not looked at, 1 solid, 2 water, 3 paved, 4 grass, 5 tight
const C = 2.5, HALF = AREA.r + 60, X0 = AREA.x - HALF, Z0 = AREA.z - HALF, N = Math.ceil(HALF * 2 / C), COST = [0, 0, 0, 1, 1.22, 1.7], HEAP = 1 << 15
const DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1]
class Nav {
  constructor(arena) { this.a = arena; this.w = arena.world; const n = N * N; this.c = new Uint8Array(n); this.h = new Float32Array(n); this.g = new Float32Array(n); this.from = new Int32Array(n); this.mark = new Uint32Array(n); this.run = 0; this.hk = new Float32Array(HEAP); this.hi = new Int32Array(HEAP); this.hn = 0; this.p = { x: 0, z: 0 }; this.jobs = []; this.job = null; this.work = 0; this.np = 0; this.near1 = [] }
  // lamp posts and fences arrive while people walk the city: look at those cells again
  props() { const l = this.w.props; if (l.length < this.np) this.np = 0; for (; this.np < l.length; this.np++) { const q = l[this.np], k = this.at(q.x, q.z); if (k >= 0) this.c[k] = 0 } }
  at(x, z) { const i = Math.floor((x - X0) / C), j = Math.floor((z - Z0) / C); return i < 1 || j < 1 || i >= N - 1 || j >= N - 1 ? -1 : j * N + i }
  x(k) { return X0 + (k % N + .5) * C } z(k) { return Z0 + ((k / N | 0) + .5) * C }
  cell(k) { return k < 0 ? 1 : this.c[k] || this.probe(k) }
  probe(k) {
    const x = this.x(k), z = this.z(k), w = this.w, p = this.p, g = w.terrain(x, z), d = w.deckAt(x, z), dy = d ? d.y : -1e9, on = d && dy > g - .6, rail = on && d.s.deck.rail, y = on ? dy : g; this.work += 3; this.h[k] = y
    if (rail) return this.c[k] = 1
    if (!on && g < .12) return this.c[k] = 2 // the river, and its very edge
    if (this.a.roofAt(x, z) || !on && this.walls(x, z, 1.1)) return this.c[k] = 1
    p.x = x; p.z = z; let tight = false; if (w.collide(p, .45, y)) return this.c[k] = 1 // never wider than .5: a big body breaks the city's fences
    if (on && w.deckAt(x, z, -1.4) === null) return this.c[k] = 1
    const e = this.a.extra; if (e?.push) { p.x = x; p.z = z; if (e.push(p, .3, y)) return this.c[k] = 1; if (e.push(p, 1, y)) tight = true }
    return this.c[k] = tight ? 5 : w.surfaceAt(x, z, y) === 'grass' ? 4 : 3
  }
  // is a building's wall within r?
  walls(x, z, r) { const l = this.near1, w = this.w; l.length = 0; w.bgrid.box(x - r, x + r, z - r, z + r, l); for (const i of l) { const b = w.d.bld[i]; if (b.nosolid && !b.hero || x < b.box[0] - r || x > b.box[1] + r || z < b.box[2] - r || z > b.box[3] + r) continue; const R = b.ring; for (let k = 0, j = R.length - 1; k < R.length; j = k++) { const a = R[j], c = R[k], dx = c[0] - a[0], dz = c[1] - a[1], L = dx * dx + dz * dz || 1, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / L, 0, 1); if (hyp(x - a[0] - dx * t, z - a[1] - dz * t) < r) return true } } return false }
  free(x, z) { return this.cell(this.at(x, z)) > 2 }
  // closest cell you can stand in, in growing squares. y: only cells near that height. open: with room all round
  nearest(x, z, y = NaN, max = 14, open = false) {
    const k0 = this.at(clamp(x, X0 + 2 * C, X0 + (N - 2) * C), clamp(z, Z0 + 2 * C, Z0 + (N - 2) * C)); let best = -1, bd = 1e9
    for (let r = 0; r <= max; r += r < 12 ? 1 : 4) { const g = r <= 12 ? 1 : 4; for (let j = -r; j <= r; j += g) for (let i = -r; i <= r; i += Math.abs(j) === r ? g : r * 2 || 1) { const n = this.near(k0, i, j); if (n < 0 || this.cell(n) < 3 || Math.abs(this.h[n] - y) > 1.7) continue; if (open && !this.open(n)) continue; const d = hyp(this.x(n) - x, this.z(n) - z); if (d < bd) { bd = d; best = n } } if (best >= 0) return best }
    return best
  }
  near(k, i, j) { const a = k % N + i, b = (k / N | 0) + j; return a < 1 || b < 1 || a >= N - 1 || b >= N - 1 ? -1 : b * N + a }
  open(k) { for (let q = 0; q < 8; q++) if (this.cell(k + DJ[q] * N + DI[q]) < 3) return false; return true }
  // can you walk straight there?
  line(ax, az, bx, bz) { const n = Math.ceil(hyp(bx - ax, bz - az) / 1.1); let h = NaN; for (let i = 0; i <= n; i++) { const k = this.at(ax + (bx - ax) * i / (n || 1), az + (bz - az) * i / (n || 1)); if (this.cell(k) < 3 || Math.abs(this.h[k] - h) > 1.7) return false; h = this.h[k] } return true }
  // ---- paths, one at a time, a few cells per frame. who.path = [x,z,x,z..] when ready
  ask(who, x, y, z, gx, gz) { let j = who.job; if (j && !j.live) { j.x = x; j.y = y; j.z = z; j.gx = gx; j.gz = gz; return } if (j) j.who = null; j = who.job = { who, x, y, z, gx, gz, live: false }; this.jobs.push(j) }
  push(k, f) { let n = this.hn; if (n >= HEAP) return; this.hn++; const K = this.hk, I = this.hi; while (n > 0) { const p = n - 1 >> 1; if (K[p] <= f) break; K[n] = K[p]; I[n] = I[p]; n = p } K[n] = f; I[n] = k }
  pop() { const K = this.hk, I = this.hi, out = I[0], n = --this.hn, f = K[n], k = I[n]; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= f) break; K[i] = K[c]; I[i] = I[c]; i = c } K[i] = f; I[i] = k; return out }
  est(k) { const dx = Math.abs(k % N - this.ti), dz = Math.abs((k / N | 0) - this.tj); return (dx > dz ? dx + dz * .414 : dz + dx * .414) * 1.18 }
  begin(j) {
    j.live = true; let s = this.nearest(j.x, j.z, j.y, 6); if (s < 0) s = this.nearest(j.x, j.z); const e = this.nearest(j.gx, j.gz, NaN, 24); if (s < 0 || e < 0) return this.end(-1)
    this.run += 2; this.hn = 0; this.ti = e % N; this.tj = e / N | 0; this.goal = e; this.start = s; this.g[s] = 0; this.from[s] = s; this.mark[s] = this.run; this.push(s, this.est(s)); this.best = s; this.bh = this.est(s); this.count = 0
  }
  step(budget) {
    this.work = 0
    while (this.work < budget) {
      if (!this.job) { this.job = this.jobs.shift(); if (!this.job) return; if (!this.job.who) { this.job = null; continue } this.begin(this.job); this.work += 10; continue }
      if (!this.job.who) { this.job = null; continue }
      if (!this.hn || this.count++ > 9000) { this.end(this.best); continue }
      const k = this.pop(); if (this.mark[k] === this.run + 1) continue; this.mark[k] = this.run + 1; this.work++
      const e = this.est(k); if (e < this.bh) { this.bh = e; this.best = k } if (k === this.goal) { this.end(k); continue }
      for (let q = 0; q < 8; q++) { const n = k + DJ[q] * N + DI[q], c = this.cell(n), m = this.mark[n]; if (c < 3 || m === this.run + 1 || Math.abs(this.h[n] - this.h[k]) > 1.9) continue; if (q > 3 && (this.cell(k + DI[q]) < 3 || this.cell(k + DJ[q] * N) < 3)) continue
        const g = this.g[k] + (q > 3 ? 1.414 : 1) * COST[c]; if (m === this.run && this.g[n] <= g) continue; this.mark[n] = this.run; this.g[n] = g; this.from[n] = k; this.push(n, g + this.est(n)) }
    }
  }
  end(k) { const j = this.job, w = j.who; this.job = null; if (!w || w.job !== j) return; w.job = null; if (k < 0) { w.path = null; w.lost = true; return }
    const l = []; for (let i = k, n = 0; n < 5000; n++) { l.push(i); if (i === this.from[i]) break; i = this.from[i] } l.reverse(); const p = []; let i = 0; // pull the string tight, but keep long runs on the street they follow
    while (i < l.length - 1) { let m = Math.min(l.length - 1, i + 10); while (m > i + 1 && !this.line(this.x(l[i]), this.z(l[i]), this.x(l[m]), this.z(l[m]))) m--; p.push(this.x(l[m]), this.z(l[m])); i = m }
    if (k === this.goal && (!p.length || this.line(this.x(k), this.z(k), j.gx, j.gz))) p.push(j.gx, j.gz); else if (!p.length) p.push(this.x(k), this.z(k)); w.path = p; w.pi = 0; w.lost = k !== this.goal; w.far = this.g[k] * C; w.fresh = true }
}
const NAVS = new WeakMap(), HUBS = new WeakMap()

// ---- what all bots of one match share
class Hub {
  constructor(match) { this.m = match; this.t = match.t; this.brains = []; this.seed = match.seed; this.info = new Map(); this.noise = Array.from({ length: 24 }, () => ({ t: -99, id: '', x: 0, y: 0, z: 0, yaw: 0 })); this.ni = 0; this.claims = new Map(); this.drops = new Map(); this.said = 0; this.lines = []; const w = match.arena.world; this.nav = NAVS.get(w); if (!this.nav) NAVS.set(w, this.nav = new Nav(match.arena)); this.nav.a = match.arena }
  beat() { const t = this.m.t, dt = t - this.t; if (!dt) return; this.t = t; if (this.seed !== this.m.seed) { this.seed = this.m.seed; this.claims.clear(); this.drops.clear(); this.info.clear() } this.nav.props(); this.nav.step(170); if (!(dt > 0 && dt < .5)) return
    for (const a of this.m.actors.values()) { const p = a.pose; if (!p) continue; let i = this.info.get(a.id); if (!i) this.info.set(a.id, i = { x: p[0], z: p[2], vx: 0, vz: 0, mag: 0, sel: -1, slot: null, key: '', shot: -99, down: 1e9 }); if (a.phase !== 'ground') i.down = 1e9; else if (i.down === 1e9) i.down = t
      const f = Math.min(1, dt * 9), vx = (p[0] - i.x) / dt, vz = (p[2] - i.z) / dt; if (hyp(vx, vz) < 45) { i.vx += (vx - i.vx) * f; i.vz += (vz - i.vz) * f } i.x = p[0]; i.z = p[2]
      const s = a.slots?.[a.sel], mag = s && WEAPONS[s.key] ? s.mag : -1; if (s === i.slot && a.sel === i.sel) { if (mag >= 0 && mag < i.mag) this.bang(a, i) } i.slot = s; i.key = s?.key; i.sel = a.sel; i.mag = mag } }
  bang(a, i) { i.shot = this.t; const n = this.noise[this.ni = (this.ni + 1) % this.noise.length], p = a.pose; n.t = this.t; n.id = a.id; n.x = p[0]; n.y = p[1]; n.z = p[2]; n.yaw = p[3] }
  claimed(id, b) { const c = this.claims.get(id); return c && c.b !== b && c.t > this.t }
  claim(id, b) { const c = this.claims.get(id); if (c) { c.b = b; c.t = this.t + 9 } else this.claims.set(id, { b, t: this.t + 9 }) }
  after(id, me) { let n = 0; for (const b of this.brains) if (b !== me && b.a.alive && b.foe?.id === id && b.see && this.m.actors.get(b.a.id) === b.a) n++; return n }
}
const hubOf = m => { let h = HUBS.get(m); if (!h) HUBS.set(m, h = new Hub(m)); return h }

// how good a gun is at a distance, roughly hits times damage per second
const worth = (w, d) => { const share = w.pellets ? clamp(.42 / (d * w.spread + .01), .05, 1) : clamp(9 / (d + 6), .15, 1) * (w.scope && d < 14 ? .5 : 1); return w.shell ? d < 9 ? 1 : 90 : d > w.range ? 0 : damageAt(w, d, false) * (w.pellets || 1) * share / (w.rate + .22) }
const POWER = Object.fromEntries(Object.entries(WEAPONS).map(([k, w]) => [k, w.rarity * 14 + 20 + Math.min(60, (worth(w, 10) + worth(w, 28)) * .35)]))

class Brain {
  constructor(match, actor, skill = .3) {
    this.m = match; this.a = actor; this.arena = match.arena; this.hub = hubOf(match); this.nav = this.hub.nav; this.hub.brains = this.hub.brains.filter(b => match.actors?.get?.(b.a.id) === b.a && b.a !== actor); this.hub.brains.push(this)
    let h = 7; for (const c of String(actor.id)) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; this.rng = mulberry(h ^ (match.seed | 0)); this.s = temper(Number.isFinite(skill) ? skill : .4); const r = this.rng, s = this.s
    this.react = .9 - .55 * s; this.sight = 62 + 75 * s; this.nerve = r(); this.late = r() * 9; this.wants = r() < .38 + s * .25 ? 1 + (r() < .45) : 0; this.chatty = .35 + r() * .65
    this.slot = (h >>> 0) % 628 / 100; this.pos = { x: 0, z: 0 }; this.o = [0, 0, 0]; this.d = [0, 0, 0]; this.msg = { k: 'fire', w: '', o: this.o, d: this.d, hits: [], b: [] }; this.bad = new Map(); this.reset()
  }
  reset() { this.live = false; this.mode = ''; this.path = null; this.pi = 0; this.job = null; this.lost = false; this.foe = null; this.see = false; this.since = this.seenAt = -99; this.fx = this.fy = this.fz = 0; this.vx = this.vz = this.vy = 0; this.feet = true; this.hops = 0; this.wx = this.wz = 0; this.wv = 0; this.aimW = 0; this.next = 0; this.shotAt = 0; this.nextSwing = 0; this.vit = 1e9; this.hurtAt = -99; this.by = null; this.side = 1; this.sideT = 0; this.ex = this.ey = this.tx = this.ty = 0; this.errT = 0; this.cover = 0; this.wallT = 0; this.goalX = this.goalZ = NaN; this.want = null; this.site = null; this.air = ''; this.tgt = null; this.rideT = 0; this.offT = 0; this.trailT = 0; this.cx = this.cz = 0
    this.stuckT = 0; this.stuckN = 0; this.mx = this.mz = 0; this.free = 0; this.look = 0; this.lookT = 0; this.restT = 0; this.wet = false; this.kills = 0; this.burst = 0; this.sent = {}; this.haven = null; this.hkey = NaN; this.duck = false; this.yaw = this.a.pose?.[3] || 0; this.pitch = 0; this.boom = null; this.lootT = 0; this.stand = null; this.chop = null; this.going = false; this.fresh = false; this.fleeT = 0; this.lx = NaN; this.lz = 0; this.fled = 0; this.landT = 0; this.jumpT = 0; this.askT = 0; this.crowd = 0 }
  tell(msg, gap = 0) { const t = this.hub.t; if (gap) { if (t < (this.sent[msg.k] ?? -9) + gap) return false; this.sent[msg.k] = t } this.m.handle(this.a.id, msg); return true }
  // a line of chat now and then; never two bots at once
  talk(kind, p = .5) { const h = this.hub; if (h.t < h.said || this.rng() > p * this.chatty) return; const l = LINES[kind].filter(x => !h.lines.includes(x)); if (!l.length) return; const text = l[this.rng() * l.length | 0]; h.said = h.t + 11 + this.rng() * 12; h.lines.push(text); if (h.lines.length > 24) h.lines.shift(); if (this.m.say) this.m.say(this.a.id, text); else this.tell({ k: 'say', text }) }

  think(dt) {
    if (!(dt > 0)) return; if (dt > .1) dt = .1; const a = this.a, h = this.hub, p = a.pose; h.beat(); this.t = h.t; if (!p) return
    if (this.boom && this.t >= this.boom.t) { const b = this.boom; this.boom = null; this.tell({ k: 'boom', p: b.p }) }
    if (!a.alive) return; if (hyp(p[0] - this.lx, p[2] - this.lz) > 4 && a.phase !== 'plane') this.reset() // put somewhere else: a new life
    this.step(dt, p, a); const q = a.pose; this.lx = q[0]; this.lz = q[2]
  }
  step(dt, p, a) {
    if (a.phase === 'wait' || this.m.phase === 'over') return this.idle(dt, p)
    if (a.phase === 'plane') return this.ride(dt, p)
    if (!this.live) { this.live = true; this.vit = a.hp + a.shield; this.kills = a.kills; this.air = a.phase === 'air' ? 'dive' : ''; this.yaw = p[3]; this.mx = p[0]; this.mz = p[2]; this.next = this.t + this.rng() * .12; this.landT = this.t; if (this.air) { const c = this.captain(); c && c.phase !== 'plane' ? this.trail(c) : this.aimDrop(p, true) } }
    if (this.air) return this.fly(dt, p)
    if (this.t >= this.next) { this.next = this.t + .09 + this.rng() * .05; this.sense(p); this.decide(p); this.elbow(p); this.unstick(p) }
    this.face(dt, p); this.walk(dt, p); this.write(p)
  }
  write(p) { const a = this.a, s = a.slots?.[a.sel]; p[3] = this.yaw; p[4] = this.pitch; p[5] = hyp(this.vx, this.vz); p[6] = this.feet ? 0 : this.vy; p[7] = (this.feet ? F.ground : 0) | (this.duck ? F.crouch : 0) | (this.see && this.foe && this.wv < 6 ? F.aim : 0) | (this.wv > 6 ? F.sprint : 0) | (this.wet ? F.swim : 0) | (!this.feet && this.hops > 1 ? F.double : 0); p[8] = s?.key ?? '' }
  // before the match and after winning it: mill about, hop, wave, swing the stick
  idle(dt, p) {
    const t = this.t, r = this.rng, won = this.m.phase === 'over'; this.foe = null; this.see = false; this.duck = false; if (won && !this.done) { this.done = true; this.restT = 0; this.talk('win', 2) }
    if (t > this.restT) { this.restT = t + (won ? 1 : 1.5) + r() * (won ? 1.5 : 4); const u = r(); this.wv = 0; if (u < .22 || won && u < .6) this.tell({ k: 'react', e: REACTS[won ? 1 + (r() * 2 | 0) : r() * 6 | 0] }); else if (u < .3) this.talk('idle', .5); else if (u < .45 || won) this.hop(r() < .5); else if (u < .55) this.tell({ k: 'swing', hit: null }); else { const a = r() * TAU, x = Math.sin(a), z = -Math.cos(a), d = 3 + r() * 6; this.look = a; this.lookT = t + 1; if (this.nav.line(p[0], p[2], p[0] + x * d, p[2] + z * d)) { this.head(x, z, r() < .3 ? RUN : SNEAK); this.goT = t + d / this.wv } } }
    if (t > this.goT) this.wv = 0; this.face(dt, p); this.walk(dt, p); this.write(p)
  }
  goT = 0
  done = false

  // ---- the drop
  // choose a named place the glider can reach, near loot if there is any, and not where everybody else goes
  aimDrop(p, here) {
    const h = this.hub, n = this.nav, r = this.rng, l = here ? null : this.m.plane; let best = null, bs = -1
    for (const s of SITES) { let d, f = 0; if (l) { const dx = l.x1 - l.x0, dz = l.z1 - l.z0, L = dx * dx + dz * dz || 1; f = clamp(((s[1] - l.x0) * dx + (s[2] - l.z0) * dz) / L, .05, .94); d = hyp(l.x0 + dx * f - s[1], l.z0 + dz * f - s[2]) } else d = hyp(p[0] - s[1], p[2] - s[2]); if (d > 350 || (h.drops.get(s) || 0) > 2) continue
      const v = (.25 + r()) / (1 + (h.drops.get(s) || 0) * 1.2) * (1.25 - d / 420) * (1.2 - hyp(s[1] - AREA.x, s[2] - AREA.z) / AREA.r); if (v > bs) { bs = v; best = s; this.jumpF = f } }
    this.site = best; let x = p[0], z = p[2]; if (best) { h.drops.set(best, (h.drops.get(best) || 0) + 1); x = best[1]; z = best[2] } else if (l) { const L = hyp(l.x1 - l.x0, l.z1 - l.z0) || 1, side = (l.z1 - l.z0) * (AREA.x - l.x0) - (l.x1 - l.x0) * (AREA.z - l.z0) > 0 ? 1 : -1, q = side * (r() * 300 - 70); this.jumpF = .2 + r() * .6; x = l.x0 + (l.x1 - l.x0) * this.jumpF + (l.z1 - l.z0) / L * q; z = l.z0 + (l.z1 - l.z0) * this.jumpF - (l.x1 - l.x0) / L * q; if (hyp(x - AREA.x, z - AREA.z) > AREA.r * .8) { x += (AREA.x - x) * .25; z += (AREA.z - z) * .25 } }
    let pick = null, n0 = 0; const see = q => { if (hyp(q.x - x, q.z - z) < 80 && !h.claimed(q.id, this) && r() < 1 / ++n0) pick = q }; if (this.m.chests) for (const q of this.m.chests.values()) if (!q.open && !(q.land > this.t)) see(q); if (this.m.loot) for (const q of this.m.loot.values()) if (WEAPONS[q.key]?.lic === 0) see(q)
    if (pick) { h.claim(pick.id, this); x = pick.x; z = pick.z } else { x += (r() - .5) * 90; z += (r() - .5) * 90 }
    let k = n.nearest(x, z, NaN, 16, true); if (k < 0) k = n.nearest(x, z, NaN, 60); this.tgt = k < 0 ? { x, z, y: 12 } : { x: n.x(k), z: n.z(k), y: n.h[k] }
    if (l) { const L = hyp(l.x1 - l.x0, l.z1 - l.z0) || 1; this.jumpF = clamp(this.jumpF - (25 + r() * 60) / L, .03, .95) }
  }
  ride(dt, p) { const l = this.m.plane, c = this.captain(); if (c && l) { this.rideT += dt; if (c.phase !== 'plane') this.offT ||= this.rideT + .3 + this.rng() * 1.3; if (this.offT && this.rideT >= this.offT || this.rideT >= .93 * (l.secs || PLANE.secs)) this.tell({ k: 'jump' }, .4); return } // out of the door right after the captain
    if (!this.site && !this.tgt) { this.rideT = 0; this.aimDrop(p, !l) } this.rideT += dt; if (!l || this.rideT >= this.jumpF * (l.secs || PLANE.secs)) { this.tell({ k: 'jump' }, .4); this.talk('drop', .35) } }
  fly(dt, p) {
    if (this.t > this.trailT) { this.trailT = this.t + 1; const c = this.captain(); if (c && c.phase !== 'plane' && p[1] - this.tgt.y > 40) this.trail(c) }
    const A = this.arena, g = this.tgt, gx = g.x - p[0], gz = g.z - p[2], d = hyp(gx, gz), under = A.ground(p[0], p[2], p[1], .6), h = p[1] - under, high = p[1] - g.y; if (this.air === 'dive' && (h < 45 || d > Math.max(10, (high - 12) * 2.1))) this.air = 'glide'
    const glide = this.air === 'glide', want = Math.atan2(gx, -gz), v = glide ? d > 14 ? 13 : Math.max(2.5, d * .85) : Math.min(17, d / Math.max(.6, (h - 45) / 30)); if (d > 1.5) this.yaw = wrap(this.yaw + clamp(wrap(want - this.yaw), -2.6 * dt, 2.6 * dt))
    const f = 1 - Math.exp(-2.5 * dt), k = d > .5 ? 1 / d : 0; this.vx += (gx * k * v - this.vx) * f; this.vz += (gz * k * v - this.vz) * f; this.vy += ((glide ? -5.5 : -30) - this.vy) * (1 - Math.exp(-3 * dt)); const q = this.pos; q.x = p[0] + this.vx * dt; q.z = p[2] + this.vz * dt; if (h < 90) A.collide(q, RADIUS, p[1]); p[0] = q.x; p[2] = q.z; p[1] += this.vy * dt
    this.pitch = glide ? -.1 : -.9; const y = A.ground(p[0], p[2], p[1], .6); this.write(p); p[5] = hyp(this.vx, this.vz); p[6] = this.vy; p[7] = glide ? F.glide : F.dive
    if (p[1] <= y + .03) { p[1] = y; this.air = ''; this.feet = true; this.vy = 0; this.vx *= .4; this.vz *= .4; this.pitch = 0; p[6] = 0; p[7] = F.ground; this.landT = this.t; this.mx = p[0]; this.mz = p[2]; this.stuckT = this.t; this.tell({ k: 'land', v: 0 }); this.talk('land', .3) }
  }

  // ---- the squad. A bot stays with somebody: a real player first, else the first of its squad. null: nobody, or that is me
  captain() { const a = this.a, m = this.m; if (!(m.squad > 1)) return null; let c = null; for (const o of m.actors.values()) { if (!o.alive || o.team !== a.team || o.team < 0) continue; if (!o.bot) return o; c ??= o } return c === a ? null : c }
  pal(o) { return !!o && !!this.m.ally?.(this.a, o) }
  // come down near the captain: where they are heading if that is known, else under where they are now
  trail(c) { const n = this.nav, g = c.phase !== 'ground' && c.brain?.tgt || null, q = c.pose, x = (g ? g.x : q[0]) + Math.sin(this.slot) * 13, z = (g ? g.z : q[2]) - Math.cos(this.slot) * 13; let k = n.nearest(x, z, NaN, 16, true); if (k < 0) k = n.nearest(x, z, NaN, 60); this.tgt = k < 0 ? { x, z, y: 12 } : { x: n.x(k), z: n.z(k), y: n.h[k] } }
  // walk along with the captain, a few steps to the side. -> true while there is ground to make up
  follow(p, c) {
    const q = c.pose, d = hyp(q[0] - p[0], q[2] - p[2]); if (c.phase !== 'ground' || d < (this.mode === 'follow' ? 9 : 20)) return false
    if (this.t > this.trailT || hyp(this.cx - p[0], this.cz - p[2]) < 4) { this.trailT = this.t + 2.5; const k = this.nav.nearest(q[0] + Math.sin(this.slot) * 6, q[2] - Math.cos(this.slot) * 6, NaN, 12); this.cx = k < 0 ? q[0] : this.nav.x(k); this.cz = k < 0 ? q[2] : this.nav.z(k) }
    this.mode = 'follow'; this.want = null; this.chop = null; this.go(p, this.cx, this.cz, d > 28 ? SPRINT : RUN); return true
  }

  // ---- eyes and ears
  // is there a clear line to somebody? chest first, then the head
  spot(f) { const p = this.a.pose, q = f.pose, y = p[1] + (this.duck ? 1.1 : EYE), low = q[7] & F.crouch, A = this.arena; if (A.trace(p[0], y, p[2], q[0], q[1] + (low ? .7 : 1.15), q[2]).t >= .999) return true; this.block = A.hit.kind === 'build' ? A.hit.id : 0; return hyp(q[0] - p[0], q[2] - p[2]) < 45 && A.trace(p[0], y, p[2], q[0], q[1] + (low ? 1.1 : 1.65), q[2]).t >= .999 }
  sense(p) {
    const a = this.a, t = this.t, h = this.hub, v = a.hp + a.shield; if (v < this.vit - .5) this.hurt(p, this.vit - v); this.vit = v; if (a.kills > this.kills) { this.kills = a.kills; this.talk('kill', .6); if (!this.see && this.rng() < .35) this.tell({ k: 'react', e: REACTS[1 + (this.rng() * 3 | 0)] }) }
    let f = this.foe; if (f && (!f.alive || f.phase === 'plane' || this.m.actors.get(f.id) !== f || t - this.seenAt > 9)) f = this.foe = null, this.see = false
    let cur = 1e9; if (f) { const q = f.pose; cur = hyp(q[0] - p[0], q[2] - p[2]); const s = cur < this.sight * 1.7 && this.spot(f); if (s) { if (!this.see) this.since = t - (t - this.seenAt < 2.5 ? this.react * .55 : 0); this.seenAt = t; this.fx = q[0]; this.fy = q[1]; this.fz = q[2] } else cur *= 2.2; this.see = s }
    // the most interesting other person in view
    let best = null, bs = cur * .62; for (const o of this.m.actors.values()) { if (o === a || o === f || !o.alive || !o.pose || this.pal(o) || o.phase !== 'ground' && o.phase !== 'air') continue; const q = o.pose, dx = q[0] - p[0], dz = q[2] - p[2], d = hyp(dx, dz); if (d > this.sight || d > bs) continue
      const sneak = q[7] & F.crouch, hear = sneak ? 4 : q[7] & F.sprint ? 17 : 10, off = Math.abs(wrap(Math.atan2(dx, -dz) - this.yaw)); if (off > 1.08 && d > hear || sneak && d > this.sight * .55) continue; const score = d * (off < .5 ? 1 : 1.3) * (o === this.by ? .5 : 1); if (score < bs) { bs = score; best = o } }
    // not everybody on one real person at once: two are plenty until the end
    if (best && best !== this.by && (this.m.mode === 'roam' && this.nerve < .75 || t - (h.info.get(best.id)?.down ?? 0) < (best.bot ? 2 : 6))) best = null // roam is mostly friendly, and everybody gets a moment after landing
    if (best && !best.bot && h.after(best.id, this) >= (this.alive() < 6 ? 3 : 2) && bs > 9) best = null
    if (best && this.spot(best)) this.adopt(best, true)
    // shots nearby turn heads, and sometimes bring company
    if (!this.foe) for (const n of h.noise) { if (n.t < t - .3 || n.id === a.id || this.pal(this.m.actors.get(n.id))) continue; const d = hyp(n.x - p[0], n.z - p[2]); if (d > 125 || d < 1) continue; if (this.lookT < t) { this.look = Math.atan2(n.x - p[0], -(n.z - p[2])) + (this.rng() - .5) * .5; this.lookT = t + 1.6 } if (this.armed && d < 90 && t > this.crowd && this.vit > 70) { this.crowd = t + 14; if (this.rng() < .2 + this.nerve * .4) this.want = { kind: 'ear', x: n.x + (this.rng() - .5) * 16, z: n.z + (this.rng() - .5) * 16, till: t + 14 } } }
  }
  adopt(f, seen) { const q = f.pose; this.foe = f; this.see = seen; this.since = this.t + (this.rng() - .5) * .16; this.seenAt = this.t; this.fx = q[0]; this.fy = q[1]; this.fz = q[2]; this.ex = (this.rng() - .5) * .2; this.ey = (this.rng() - .5) * .12; this.errT = 0 }
  // who did that? the freshest shot that pointed my way
  hurt(p, n) {
    const t = this.t; let who = this.m.t - this.a.hurtAt < .3 ? this.m.actors.get(this.a.hurtBy) : null, bs = .3; if (!who && this.a.hurtAt === undefined) for (const s of this.hub.noise) { if (s.t < t - .6 || s.id === this.a.id) continue; const dx = p[0] - s.x, dz = p[2] - s.z, off = Math.abs(wrap(Math.atan2(dx, -dz) - s.yaw)) + (t - s.t) * .2; if (off < bs || hyp(dx, dz) < 5) { bs = Math.min(bs, off); who = this.m.actors.get(s.id) } }
    if (!who?.alive || who === this.a) return // the Blizzard, or a bad jump
    this.hurtAt = t; this.by = who; if (this.a.use && this.see) this.sent.use = -9; if (n > 12) this.talk('hurt', .22); if (this.foe !== who && (!this.see || this.rng() < .35)) this.adopt(who, false)
    // throw something up in front, if the head is cool enough
    if (t > this.wallT && this.rng() < .3 + this.s * .65) { this.wallT = t + 4 + (1 - this.s) * 9; this.build('wall', who.pose) && (this.cover = t + .8 + this.rng() * 1.6) }
  }
  build(type, q) { const p = this.a.pose, m = this.a.mats, mat = m ? m[0] >= BUILD_COST ? 0 : m[1] >= BUILD_COST ? 1 : m[2] >= BUILD_COST ? 2 : -1 : -1; if (mat < 0 || !this.feet || this.wet) return false; const yaw = Math.atan2(q[0] - p[0], -(q[2] - p[2])), c = this.arena.place(type, p[0], p[1], p[2], yaw, 0); if (!c) return false; this.tell({ k: 'build', type, cx: c.cx, cz: c.cz, y: c.y, r: c.r, mat }); return true }
  alive() { let n = 0; for (const o of this.m.actors.values()) if (o.alive) n++; return n }

  // ---- what now?
  usable(s) { const w = s && WEAPONS[s.key]; return w && w.lic <= (this.a.lic | 0) && (s.mag > 0 || (this.a.ammo?.[w.ammo] | 0) > 0) ? w : null }
  arm(d) { const l = this.a.slots || []; let best = 0, bs = 0; for (let i = 1; i < l.length; i++) { const w = this.usable(l[i]); if (!w) continue; const v = worth(w, d) * (l[i].mag > 0 ? 1 : .35) * (i === this.a.sel ? 1.3 : 1) + .01; if (v > bs) { bs = v; best = i } } return best }
  hold(i) { if (i !== this.a.sel && this.a.slots?.[i] && this.tell({ k: 'sel', i }, .28)) this.shotAt = Math.max(this.shotAt, this.t + .3) }
  food() { const a = this.a; let best = -1, bs = 0; for (let i = 1; i < a.slots.length; i++) { const it = a.slots[i] && ITEMS[a.slots[i].key]; if (!it) continue; const v = (it.heal && a.hp < Math.min(it.cap, HP) - 12 ? Math.min(it.heal, it.cap - a.hp) * (a.hp < 50 ? 2 : 1) : 0) + (it.shield && a.shield < it.cap - 12 ? Math.min(it.shield, it.cap - a.shield) : 0); if (v / (it.secs + 1) > bs) { bs = v / (it.secs + 1); best = i } } return best }
  // 0 fine, 1 time to go, 2 already in it. Everybody has their own spot in the next circle.
  weather(p) {
    const s = this.m.storm; if (!s || this.m.mode === 'roam' || !Number.isFinite(s.r)) return 0; const key = s.nx * 3 + s.nz + s.nr * 7; if (key !== this.hkey) { this.hkey = key; this.going = false; const r = this.rng, a = r() * TAU, d = s.nr < 12 ? r() * 5 : s.nr * (.1 + .62 * Math.sqrt(r())); let k = this.nav.nearest(s.nx + Math.cos(a) * d, s.nz + Math.sin(a) * d, NaN, 20); if (k < 0 || s.nr > 12 && hyp(this.nav.x(k) - s.nx, this.nav.z(k) - s.nz) > s.nr * .9) k = this.nav.nearest(s.nx, s.nz, NaN, 60); this.haven = k < 0 ? { x: s.nx, z: s.nz } : { x: this.nav.x(k), z: this.nav.z(k) } }
    const out = hyp(p[0] - s.x, p[2] - s.z) - s.r, far = hyp(p[0] - s.nx, p[2] - s.nz) - s.nr * .88; if (out > -4 && s.r > 6) { this.going = true; return 2 } if (far <= (this.going ? -Math.min(12, s.nr * .2) : 0)) { this.going = false; return 0 } if (s.moving && out > -40) { this.going = true; return 2 } if (s.moving || s.left < far / 5 + 6 + this.late) this.going = true; return this.going ? 1 : 0 // once on the way, keep going
  }
  inside(x, z) { const s = this.m.storm; if (!s || this.m.mode === 'roam' || !Number.isFinite(s.r)) return hyp(x - AREA.x, z - AREA.z) < AREA.r - 15; if (hyp(x - s.x, z - s.z) > s.r - 8) return false; if (!this.armed && s.dps < 3) return true; const p = this.a.pose, d = hyp(x - s.nx, z - s.nz) - s.nr; return d < 0 || !s.moving && (hyp(x - p[0], z - p[2]) + d) / 5 + 8 < s.left }
  decide(p) {
    const a = this.a, t = this.t, s = this.s, f = this.foe; this.duck = false; this.wv = 0; this.wx = this.wz = 0
    if (this.wet) { const k = this.nav.nearest(p[0], p[2], NaN, 90); if (k >= 0) this.head(this.nav.x(k) - p[0], this.nav.z(k) - p[2], 3); this.mode = 'swim'; return }
    let sky = this.weather(p); const d = f ? hyp(this.fx - p[0], this.fz - p[2]) : 1e9, gun = this.arm(Math.min(d, 60)); this.armed = gun > 0; if (sky && !gun && t - this.landT < 45 && a.hp > 60 && this.m.storm.dps < 3) sky = 0; if (sky && this.want && !this.want.near) this.want = null; if (sky === 2 && this.mode !== 'storm') this.talk('storm', .12)
    if (a.use) { if (this.see && d < 45 && t - this.since > this.react && gun) this.hold(gun); else if (sky < 2) { this.mode = 'eat'; this.duck = true; return } }
    const w = gun ? WEAPONS[a.slots[gun].key] : null, full = a.slots[gun]
    if (w && !this.see && full.mag < w.mag * .5 && t - this.seenAt > 1.2 || w && full.mag <= 0) { this.hold(gun); if (a.sel === gun && !a.reload && (a.ammo?.[w.ammo] | 0) > 0) this.tell({ k: 'reload' }, .5) }
    // behind my wall: load, breathe, look round the edge after
    if (t < this.cover && f && !this.see && sky < 2) { this.mode = 'cover'; this.duck = true; const e = this.food(); if (e > 0 && this.vit < 70 && this.cover - t < 1) { this.cover = t + 2; this.eat(e) } return }
    if (sky === 2 || sky === 1 && !(this.see && d < 28)) { if (sky === 1 && t > this.lootT) { if (this.want?.near && (t > this.want.till || !this.still(this.want))) { if (t > this.want.till) this.bad.set(this.want.id, t + 60); this.want = null } if (!this.want) { this.lootT = t + .6; const g = this.pickLoot(p, 13); if (g) { g.near = true; g.till = t + 5; this.want = g } } } if (sky === 1 && this.want?.near && this.still(this.want) && t < this.want.till) return this.fetch(p, this.want) // grab what lies along the way
      this.mode = 'storm'; if (this.see && gun) this.hold(gun); this.go(p, this.haven.x, this.haven.z, SPRINT); return }
    if (f && t - this.seenAt < (this.see ? 9 : 2 + this.nerve * 5)) {
      if (gun) { this.hold(gun); if (this.vit < 32 && this.see && this.nerve < .55 && d > 9 && t > this.fled) { this.fled = t + 9; this.build('wall', f.pose) && (this.cover = t + 2.2) } return this.see ? this.fight(p, d, w) : this.hunt(p, d) }
      const g = this.want?.gun && this.still(this.want) ? this.want : this.pickLoot(p, 70, true); if (g && (d > 9 || hyp(g.x - p[0], g.z - p[2]) < d)) { this.want = g; return this.fetch(p, g) } if (d < 11 || this.see && d < 16 && this.nerve > .6) { this.hold(0); this.mode = 'stick'; this.go(p, this.fx, this.fz, SPRINT); return } if (this.see && d < 40 && t > this.fled) { if (this.mode !== 'flee') this.fleeT = t + 3; else if (t > this.fleeT) this.fled = t + 6; this.mode = 'flee'; this.away(p); return }
    }
    if (t - this.seenAt > 2.5 && t - this.hurtAt > 2.5) { const e = this.food(); if (e > 0 && t > this.noEat) return this.eat(e) }
    const c = this.captain(), off = c ? hyp(c.pose[0] - p[0], c.pose[2] - p[2]) : 0; if (c && off > (this.armed ? 45 : 130) && this.follow(p, c)) return
    if (this.stand && this.papers(p)) return
    if (t > this.lootT || this.want?.kind === 'loot' || this.want?.kind === 'chest') { if (!this.want?.id || !this.still(this.want) || t > this.want.till) { if (this.want?.id && t > this.want.till) this.bad.set(this.want.id, t + 60); this.lootT = t + .5 + this.rng() * .4; const g = this.pickLoot(p, c ? this.armed ? 30 : 110 : this.armed ? 75 : 260); if (g) this.want = g; else if (this.want?.id) this.want = null } if (this.want?.id) return this.fetch(p, this.want) }
    if (!c && this.wants > (a.lic | 0) && this.armed && this.vit > 70 && t - this.landT > 15 && this.queue(p) && this.papers(p)) return
    if (c && this.follow(p, c)) return
    this.roam(p)
  }
  noEat = 0
  eat(e) { this.mode = 'eat'; this.duck = true; if (this.a.sel !== e) return this.hold(e); if (!this.a.use && this.tell({ k: 'use' }, .6) && !this.a.use && ++this.eats > 4) { this.eats = 0; this.noEat = this.t + 12 } }
  eats = 0
  // nothing to do: wander between places, follow shots, stand and look about
  roam(p) {
    const t = this.t, r = this.rng; this.mode = 'roam'; let w = this.want; if (w && !w.id && (t > w.till || hyp(w.x - p[0], w.z - p[2]) < 3 || !this.inside(w.x, w.z) || this.lost && !this.path)) { this.want = w = null; if (r() < .5) this.restT = t + .8 + r() * 2.4; if (this.woods() < 40 && r() < .75) this.chop = this.wood(p) }
    if (this.chop) { const c = this.chop, x = c.x - p[0], z = c.z - p[2]; if (c.n <= 0 || t > c.till) { this.chop = null; return } this.look = Math.atan2(x, -z); this.lookT = t + .3; if (hyp(x, z) > 2.2) this.head(x, z, RUN); else { this.hold(0); if (this.a.sel === 0 && t > this.nextSwing) { this.nextSwing = t + STICK.rate * 1.25; c.n--; this.tell({ k: 'swing', hit: { m: c.m, at: [c.x, p[1] + 1, c.z] } }) } } return }
    if (t < this.restT) { this.duck = this.nerve < .3; if (r() < .02) this.look = this.yaw + (r() - .5) * 2.5; if (r() < .004) this.talk('idle', .5); return }
    if (!w) { let x, z; const s = this.m.storm, n = this.alive(); if (n <= 6 || r() < .35) { let o = null, bd = 1e9; for (const q of this.m.actors.values()) if (q !== this.a && q.alive && q.phase === 'ground' && !this.pal(q)) { const d = hyp(q.pose[0] - p[0], q.pose[2] - p[2]) * (.6 + r()) * (q.bot ? 1 : .55); if (d < bd) { bd = d; o = q } } if (o && this.armed) { x = o.pose[0] + (r() - .5) * 60; z = o.pose[2] + (r() - .5) * 60 } }
      if (x === undefined && r() < .6) { const q = SITES[r() * SITES.length | 0]; if (hyp(q[1] - p[0], q[2] - p[2]) < 480) { x = q[1] + (r() - .5) * 50; z = q[2] + (r() - .5) * 50 } }
      if (x === undefined) { const a = r() * TAU, d = 30 + r() * 90; x = p[0] + Math.cos(a) * d; z = p[2] + Math.sin(a) * d } if (!this.inside(x, z)) { const a = r() * TAU, R = s && Number.isFinite(s.nr) ? Math.max(4, s.nr * .7) : 200; x = (s?.nx ?? AREA.x) + Math.cos(a) * R * r(); z = (s?.nz ?? AREA.z) + Math.sin(a) * R * r() }
      const k = this.nav.nearest(x, z, NaN, 16); if (k < 0) return; this.want = w = { kind: 'walk', x: this.nav.x(k), z: this.nav.z(k), till: t + 70 }; if (r() < .12) this.talk('idle', .5) }
    this.go(p, w.x, w.z, w.kind === 'ear' ? SPRINT : this.alive() < 8 ? RUN : SPRINT)
  }
  // a wall close by to knock some boards off
  wood(p) { const n = this.nav, k = n.at(p[0], p[2]); for (let q = 0; q < 4; q++) { const j = n.near(k, DI[q] * 2, DJ[q] * 2), i = n.near(k, DI[q], DJ[q]), g = n.cell(i) === 1 ? i : n.cell(j) === 1 ? j : -1; if (g >= 0) return { x: n.x(g), z: n.z(g), n: 3 + this.rng() * 5 | 0, m: this.rng() < .65 ? 0 : 1, till: this.t + 6 } } return null }
  woods() { const m = this.a.mats; return m ? m[0] + m[1] + m[2] : 0 }
  still(w) { return w.kind === 'chest' ? this.m.chests?.has(w.id) && !this.m.chests.get(w.id).open : this.m.loot?.has(w.id) }
  // the best thing on the ground for me, for its distance
  pickLoot(p, range, gunsOnly = false) {
    const a = this.a, t = this.t, h = this.hub, sl = a.slots; let guns = 0, worst = 1e9, foods = 0, holes = 0; for (let i = 1; i < sl.length; i++) { const s = sl[i]; if (!s) { holes++; continue } const w = WEAPONS[s.key]; if (w) { guns++; const v = POWER[s.key] * (w.lic > a.lic ? .3 : 1); if (v < worst) worst = v } else foods++ }
    let best = null, bs = 0, what = ''; const see = (q, v, kind) => { if (v <= 0) return; const dx = q.x - p[0], dz = q.z - p[2]; if (Math.abs(dx) > range || Math.abs(dz) > range) return; const d = hyp(dx, dz) + Math.abs(q.y - p[1]) * 3; v /= d + 9; if (v <= bs || d > range || (this.bad.get(q.id) ?? 0) > t || h.claimed(q.id, this) || !this.inside(q.x, q.z)) return; if (!this.reach(q)) { this.bad.set(q.id, 1e9); return } bs = v; best = q; what = kind }
    if (this.m.loot) for (const q of this.m.loot.values()) { const w = WEAPONS[q.key]; let v = 0; if (w) { const live = q.mag > 0 || (a.ammo?.[w.ammo] | 0) > 0, u = POWER[q.key] * (live ? 1 : .4) * (w.lic > a.lic ? this.wants >= w.lic ? .35 : 0 : 1); v = !this.armed ? w.lic <= a.lic && live ? 260 : 0 : // an empty gun without rounds for it is no help
           guns < 3 && holes ? u : u > worst + 16 ? u - worst : 0 } else if (gunsOnly) continue
      else if (ITEMS[q.key]) v = holes && foods < 3 || sl.some(s => s && s.key === q.key && s.n < ITEMS[q.key].stack) ? 34 + ITEMS[q.key].rarity * 12 : 0
      else if (q.key.startsWith('ammo:')) { const k = q.key.slice(5), have = a.ammo?.[k] | 0; if (AMMO[k] && have < AMMO[k].give * 2.5) { let mine = false; for (const s of sl) if (s && WEAPONS[s.key]?.ammo === k) mine = true; v = mine ? this.armed ? 60 : 240 : this.armed ? 8 : 14 } }
      else if (q.key.startsWith('mat:')) v = this.woods() < 60 ? 40 : this.woods() < 250 ? 14 : 0; else if (q.key.startsWith('card')) v = a.lic < 1 ? 70 : 0
      see(q, v, 'loot') }
    if (this.m.chests) for (const q of this.m.chests.values()) if (!q.open && !(q.land > this.t)) if (!gunsOnly || q.kind !== 'ammo') see(q, q.kind === 'ammo' ? this.armed ? 26 : 12 : q.kind === 'drop' ? 170 : this.armed ? 85 : 190, 'chest')
    if (!best) return null; h.claim(best.id, this); const d = hyp(best.x - p[0], best.z - p[2]); return { kind: what, id: best.id, key: best.key, gun: what === 'chest' && best.kind !== 'ammo' || !!WEAPONS[best.key], x: best.x, y: best.y, z: best.z, till: t + 9 + d / 3.2 }
  }
  reach(q) { const k = this.nav.nearest(q.x, q.z, NaN, 1); return k >= 0 && Math.abs(q.y - this.nav.h[k]) < 2 }
  fetch(p, g) {
    this.mode = 'loot'; const d = hyp(g.x - p[0], g.z - p[2]); if (d > 1.5 || Math.abs(g.y - p[1]) > 2.4) return this.go(p, g.x, g.z, this.armed && d < 6 ? RUN : SPRINT); const a = this.a
    if (g.kind === 'chest') { if (this.tell({ k: 'open', id: g.id }, .5) && this.still(g)) g.n = (g.n | 0) + 1; else this.lootT = 0 }
    else { // a better gun with full hands: put the worst one in my hand first, that is what gets swapped
      if (WEAPONS[g.key] && !a.slots.includes(null)) { let wi = 1, wv = 1e9; for (let i = 1; i < a.slots.length; i++) { const s = a.slots[i], v = WEAPONS[s.key] ? POWER[s.key] * (WEAPONS[s.key].lic > a.lic ? .3 : 1) : 90; if (v < wv) { wv = v; wi = i } } if (a.sel !== wi) return this.hold(wi) }
      const old = WEAPONS[g.key] && !a.slots.includes(null) ? a.slots[a.sel].key : ''
      const took = this.tell({ k: 'take', id: g.id }, .25); if (took && old && !this.still(g)) for (const q of this.m.loot.values()) if (q.key === old && hyp(q.x - p[0], q.z - p[2]) < 5) this.bad.set(q.id, this.t + 25) // leave what I just put down
      if (took && this.still(g)) g.n = (g.n | 0) + 1; else if (!this.still(g)) { if (WEAPONS[g.key]?.rarity > 1) this.talk('loot', .3); this.lootT = 0 } }
    if (g.n > 3) { this.bad.set(g.id, this.t + 90); this.want = null }
  }

  // ---- licences
  queue(p) { if (this.t < this.askT) return false; this.askT = this.t + 5; const type = this.a.lic < 1 ? 'range' : 'office'; let best = null, bd = type === 'range' ? 330 : 260; if (this.m.stands) for (const q of this.m.stands.values()) { if (q.type !== type || !this.inside(q.x, q.z) || (this.bad.get(q.id) ?? 0) > this.t) continue; const d = hyp(q.x - p[0], q.z - p[2]); if (d < bd) { bd = d; best = q } } this.stand = best && { q: best, till: this.t + 50 + bd / 4, t0: 0, shot: 0, n: 0, lic: this.a.lic }; return !!best }
  papers(p) {
    const s = this.stand, q = s.q, a = this.a, t = this.t; if (a.lic > s.lic || t > s.till || !this.inside(q.x, q.z)) { if (a.lic > s.lic) this.talk('range', .8); else this.bad.set(q.id, t + 40); this.stand = null; return false }
    const d = hyp(q.x - p[0], q.z - p[2]); this.mode = q.type; if (d > (q.type === 'office' ? OFFICE.radius * .55 : 2.6)) { this.go(p, q.x, q.z, SPRINT); return true }
    if (q.type === 'office') { this.duck = this.nerve < .5; if (this.rng() < .05) this.look = this.yaw + (this.rng() - .5) * 3; return true }
    if (!a.test) { if (s.t0) { this.bad.set(q.id, t + 30); this.stand = null; return false } this.tell({ k: 'range', a: 'start', id: q.id }, 1.2); if (a.test) { s.t0 = t; s.shot = t + 1 + this.rng() } else if (++s.n > 6) s.till = 0; return true }
    return this.gophers(p, s, q)
  }
  // the pop-up gophers: turn, breathe, squeeze. Easy bots miss often enough to run out of time.
  gophers(p, s, q) {
    const T = this.a.test; let i = 0; while (i < RANGE.hits && T.down & 1 << i) i++; const g = q.targets?.[i]; if (!g) return true; const x = g[0] - p[0], z = g[2] - p[2]; this.look = Math.atan2(x, -z); this.lookT = this.t + .3; this.wv = 0
    if (this.t > s.shot) { s.shot = this.t + 1.5 + (1 - this.s) * 1.5 + this.rng() * .8; const hit = this.rng() < .5 + this.s * .45, l = this.a.slots, k = this.arm(20), w = WEAPONS[l[k]?.key]; if (k) this.hold(k)
      if (w && this.a.sel === k && !w.shell) { if (l[k].mag > 0) { const y = g[1] + .5 - p[1] - EYE, L = hyp(x, y, z); this.m.handle(this.a.id, { k: 'fire', w: l[k].key, o: [p[0], p[1] + EYE, p[2]], d: [x / L, y / L, z / L], hits: [], b: [] }) } else this.tell({ k: 'reload' }, .5) }
      if (hit) this.tell({ k: 'range', a: 'hit', i }) }
    return true
  }

  // ---- moving
  head(x, z, v) { const l = hyp(x, z) || 1; this.wx = x / l; this.wz = z / l; this.wv = v }
  // walk to a place: straight when the way is clear, else along a path
  go(p, x, z, v) {
    const n = this.nav, d = hyp(x - p[0], z - p[2]); if (d < .5) return; if (this.t < this.free) { this.head(this.ux, this.uz, RUN); return }
    if (d < 26 && n.line(p[0], p[2], x, z)) { this.path = null; this.goalX = NaN; this.head(x - p[0], z - p[2], v); return }
    if (!(hyp(x - this.goalX, z - this.goalZ) < 4)) { this.goalX = x; this.goalZ = z; this.path = null; n.ask(this, p[0], p[1], p[2], x, z) }
    const l = this.path; if (l && this.fresh) { this.fresh = false; const w = this.want; if (w?.id && w.x === x) { if (this.lost || this.far > 45 + d * 3) { this.bad.set(w.id, this.t + 90); this.want = null; this.lootT = 0; return } w.till = Math.max(w.till, this.t + 5 + this.far / 5) } }
    if (!l) { if (this.job) { const k = Math.min(6, d) / d; if (n.line(p[0], p[2], p[0] + (x - p[0]) * k, p[2] + (z - p[2]) * k)) this.head(x - p[0], z - p[2], v * .8) } else { if (d < 6) this.head(x - p[0], z - p[2], RUN); else if (this.t > this.askT) { this.askT = this.t + 1.5; this.goalX = NaN } } return }
    while (this.pi < l.length - 2 && hyp(l[this.pi] - p[0], l[this.pi + 1] - p[2]) < 1.5) this.pi += 2
    if (this.pi < l.length - 2 && n.line(p[0], p[2], l[this.pi + 2], l[this.pi + 3])) this.pi += 2
    const tx = l[this.pi], tz = l[this.pi + 1]; if (this.pi >= l.length - 2 && hyp(tx - p[0], tz - p[2]) < 1.2) { this.path = null; this.goalX = NaN; if (this.lost && this.want) { if (this.want.id) this.bad.set(this.want.id, this.t + 90); this.want = null } if (d < 5) this.head(x - p[0], z - p[2], RUN); return }
    this.head(tx - p[0], tz - p[2], v)
  }
  away(p) { const x = p[0] - this.fx, z = p[2] - this.fz, l = hyp(x, z) || 1; for (const a of [0, .7, -.7, 1.4, -1.4]) { const c = Math.cos(a), s = Math.sin(a), ux = (x * c - z * s) / l, uz = (x * s + z * c) / l; if (this.nav.line(p[0], p[2], p[0] + ux * 9, p[2] + uz * 9)) return this.head(ux, uz, SPRINT) } this.head(x, z, SPRINT) }
  // the dance: keep the distance this gun likes, swing side to side, hop
  fight(p, d, w) {
    const t = this.t, r = this.rng, s = this.s; this.mode = 'fight'; const like = clamp(w.fall[0] * .85, 5, 46) * (w.shell ? .1 : 1) * (.65 + .35 * s) + (w.shell ? 18 : 0), dx = (this.fx - p[0]) / (d || 1), dz = (this.fz - p[2]) / (d || 1); let push = clamp((d - like) / (like * .6), -1, 1); if (Math.abs(push) < .3) push = 0
    if (t > this.sideT) { this.sideT = t + .5 + r() * (1.6 - s * .5); this.side = r() < .5 ? -1 : 1; if (r() < .25 - s * .2) this.side = 0 } let sd = this.side * (.35 + .6 * s), x = dx * push - dz * sd, z = dz * push + dx * sd
    if (!this.nav.free(p[0] + x * 2.4, p[2] + z * 2.4)) { this.side = -this.side; this.sideT = t + .8; sd = -sd; x = dx * push - dz * sd; z = dz * push + dx * sd; if (!this.nav.free(p[0] + x * 2.4, p[2] + z * 2.4)) x = z = 0 }
    const v = hyp(x, z); if (v > .05) this.head(x, z, Math.min(1, v) * (d > like * 2.2 && d > 25 ? SPRINT : RUN)); else if (d > 30 && r() < .5) this.duck = true
    if (d > like * 2 && !this.wv) this.go(p, this.fx, this.fz, RUN)
    if (this.feet && t > this.jumpT && d < 30 && r() < .02 + s * .07) { this.jumpT = t + 1.2 + r() * 2; this.hop(r() < .25 + s * .4) }
    if (s > .4 && d > 9 && d < 26 && t > this.wallT && t - this.hurtAt < 1 && r() < .1) { this.wallT = t + 7; if (this.build('ramp', this.foe.pose)) { this.free = t + .9; this.ux = dx; this.uz = dz } }
  }
  hunt(p, d) { this.mode = 'hunt'; if (this.nerve < .3 && this.vit < 80) { this.duck = true; return } if (d < 3) { this.foe = null; this.restT = this.t + .6; return } this.go(p, this.fx, this.fz, d > 25 ? SPRINT : RUN) }
  hop(twice) { if (this.feet) { this.feet = false; this.vy = HOP; this.hops = 1; this.again = twice ? this.t + .28 + this.rng() * .1 : 0 } }
  walk(dt, p) {
    const A = this.arena, q = this.pos, v = this.duck ? Math.min(this.wv, SNEAK) : this.wet ? Math.min(3, this.wv) : this.wv, f = 1 - Math.exp(-(this.feet ? 13 : 3.5) * dt); this.vx += (this.wx * v - this.vx) * f; this.vz += (this.wz * v - this.vz) * f; const moving = Math.abs(this.vx) + Math.abs(this.vz) > .03; if (!moving && this.feet && !A.pieces.size && this.wv === 0) return
    q.x = p[0] + this.vx * dt; q.z = p[2] + this.vz * dt; const c = A.collide(q, RADIUS, p[1]); if (c) { const k = this.vx * c.nx + this.vz * c.nz; if (k < 0) { this.vx -= k * c.nx; this.vz -= k * c.nz } }
    let g = A.ground(q.x, q.z, p[1], .6); if (g < -.1 && !this.wet && p[1] > -.3 && this.feet) { q.x = p[0]; q.z = p[2]; this.vx = this.vz = 0; this.side = -this.side; g = A.ground(q.x, q.z, p[1], .6); this.dry = (this.dry | 0) + 1; if (this.dry > 90) { this.dry = 0; this.goalX = NaN } } // no wet feet
    p[0] = q.x; p[2] = q.z
    if (this.feet) { if (g < p[1] - .55) { this.feet = false; this.vy = 0; this.hops = 0; this.again = 0 } else p[1] = g }
    if (!this.feet) {
      if (this.again && this.t > this.again) { this.again = 0; this.vy = HOP2; this.hops = 2 } this.vy -= GRAV * dt; let y = p[1] + this.vy * dt; if (this.vy > 0 && A.pieces.size) { const top = A.ceiling(q.x, q.z, p[1]); if (y + HEIGHT > top) { y = p[1]; this.vy = 0 } }
      if (this.vy <= 0 && y <= g) { const v = -this.vy; y = g; this.feet = true; this.vy = 0; this.hops = 0; if (v > 14) this.tell({ k: 'land', v }) } p[1] = y }
    if (g < -.1 && p[1] <= -.05) { this.wet = true; p[1] = Math.max(g, -.95); this.feet = true; this.vy = 0 } else if (this.wet && g > -.1) this.wet = false
  }
  // nobody stands inside somebody else
  elbow(p) { for (const o of this.m.actors.values()) { if (o === this.a || !o.alive) continue; const x = p[0] - o.pose[0], z = p[2] - o.pose[2], d = Math.abs(x) + Math.abs(z); if (d < 1 && Math.abs(p[1] - o.pose[1]) < 1.5) return this.head(d > .01 ? x : this.side, d > .01 ? z : .5, SNEAK) } }
  // wanting to walk and not getting anywhere: hop, side-step, break what is in the way, find another way, and in the end squeeze through
  unstick(p) {
    const t = this.t, want = this.wv > .5 && !this.duck; if (!want || hyp(p[0] - this.mx, p[2] - this.mz) > 1.3) { if (want || this.mode !== 'cover') { this.mx = p[0]; this.mz = p[2]; this.stuckT = t; if (want) this.stuckN = 0 } return }
    const s = t - this.stuckT, n = this.stuckN; if (s < .7 + n * .75) return; this.stuckN++; const r = this.rng
    const wall = this.arena.pieces.size ? this.arena.near(p[0] - 1, p[0] + 1, p[2] - 1, p[2] + 1).find(q => q.type === 'wall' && Math.abs(q.y - p[1]) < 3) : null; if (wall && t > this.nextSwing) { this.hold(0); this.nextSwing = t + STICK.rate * 1.2; if (this.a.sel === 0) this.tell({ k: 'swing', hit: { b: wall.id } }); this.stuckN = Math.min(this.stuckN, 5) }
    if (n === 0) return this.hop(true); if (n < 5) { const k = n % 2 ? 1 : -1, a = 1 + r(); this.ux = this.wx * Math.cos(a) - this.wz * Math.sin(a) * k; this.uz = this.wx * Math.sin(a) * k + this.wz * Math.cos(a); this.free = t + .55; this.goalX = NaN; if (n === 3) this.hop(true); return }
    if (n === 5) { if (this.want) { if (this.want.id) this.bad.set(this.want.id, t + 90); this.want = null } this.foe = null; const a = r() * TAU; this.ux = Math.cos(a); this.uz = Math.sin(a); this.free = t + 1; return }
    const k = this.nav.nearest(p[0], p[2], p[1], 5); if (k >= 0) { p[0] = this.nav.x(k); p[2] = this.nav.z(k); p[1] = this.arena.ground(p[0], p[2], this.nav.h[k], .6); this.vx = this.vz = 0; this.feet = true } this.stuckN = 0; this.stuckT = t; this.goalX = NaN; this.path = null
  }

  // ---- aiming and shooting
  face(dt, p) {
    const a = this.a, t = this.t, s = this.s, f = this.foe; let yaw = this.yaw, pitch = 0, turn = 7
    if (f && (this.see || t - this.seenAt < 1.2) && this.mode !== 'eat') {
      const q = f.pose, i = this.hub.info.get(f.id), lag = .3 - .22 * s, c = q[7] & F.crouch ? .75 : 1, live = this.see, ax = (live ? q[0] : this.fx) - (i ? i.vx : 0) * lag - p[0], az = (live ? q[2] : this.fz) - (i ? i.vz : 0) * lag - p[2], d = hyp(ax, az) || .1, o = p[1] + (this.duck ? 1.1 : EYE), w = WEAPONS[a.slots?.[a.sel]?.key]
      // the wobble: wide at first sight, smaller the longer the eye stays on them, wider again when they run or hits land
      if (t > this.errT) { this.errT = t + .22 + this.rng() * .4; const k = Math.exp(-Math.max(0, t - this.since) / (1.1 + (1 - s) * 1.3)), amp = (.011 + .047 * (1 - s) * (1 - s * .4)) * (1 + 1.8 * k) + (i ? hyp(i.vx, i.vz) * .0016 * (1.2 - s) : 0) + (t - this.hurtAt < .7 ? .02 * (1 - s) : 0) + (this.wv > 6 ? .02 : 0), u = this.rng() + this.rng() + this.rng() - 1.5, v = this.rng() + this.rng() + this.rng() - 1.5; this.tx = u * amp * 2; this.ty = v * amp * 1.3 }
      const m = 1 - Math.exp(-6 * dt); this.ex += (this.tx - this.ex) * m; this.ey += (this.ty - this.ey) * m; yaw = Math.atan2(ax, -az) + this.ex; pitch = Math.atan2(q[1] + 1.12 * c - o, d) + this.ey + (w?.shell ? .5 * Math.asin(clamp(w.shell.gravity * d / w.shell.speed ** 2, -1, 1)) : 0); turn = 4.5 + 6 * s
      const off = wrap(yaw - this.yaw); if (this.see && t - this.since > this.react && Math.abs(off) < .14) this.trigger(p, d); else if (!this.see && this.block && t - this.seenAt < 1.2 && s > .3 && Math.abs(off) < .1) this.trigger(p, d) }
    else if (this.wv > .5) { yaw = Math.atan2(this.wx, -this.wz); if (t < this.lookT) yaw = this.look } else yaw = this.look || yaw
    const e = wrap(yaw - this.yaw); this.yaw = wrap(this.yaw + clamp(e * (1 - Math.exp(-15 * dt)), -turn * dt, turn * dt)); this.pitch += clamp((pitch - this.pitch) * (1 - Math.exp(-15 * dt)), -turn * dt, turn * dt); if (Math.abs(this.pitch) < 1e-5) this.pitch = 0
  }
  trigger(p, d) {
    const a = this.a, t = this.t, s = a.slots?.[a.sel], w = s && WEAPONS[s.key]; if (t < this.shotAt || a.use) return
    if (!w) { if (a.sel === 0 && d < STICK.reach - .5 && t > this.nextSwing) { this.nextSwing = t + STICK.rate * (1.3 + (1 - this.s)); this.tell({ k: 'swing', hit: { p: this.foe.id } }) } return }
    if (s.mag <= 0 || w.lic > a.lic || a.reload && !w.single || d > w.range * .85 || d > 55 + this.s * 110 && !w.scope) return
    this.shotAt = t + w.rate * (1.12 + (1 - this.s) * .75) + this.rng() * .16 * (1 - this.s); if (w.auto) { if (--this.burst <= 0) { this.burst = 4 + this.rng() * 6 | 0; this.shotAt += .3 + (1 - this.s) * .5 } } this.shoot(p, s.key, w)
  }
  // one pull of the trigger, tested like a player's own game does it: pellets against bodies and heads, stopped by the first solid thing
  shoot(p, key, w) {
    const r = this.rng, o = this.o, d = this.d, msg = this.msg, A = this.arena, sp = w.spread * (this.wv > 6 ? 1.8 : 1); o[0] = p[0]; o[1] = p[1] + (this.duck ? 1.1 : EYE); o[2] = p[2]; const aim = (u, v) => { const y = this.yaw + u, q = clamp(this.pitch + v, -1.5, 1.5), c = Math.cos(q); d[0] = Math.sin(y) * c; d[1] = Math.sin(q); d[2] = -Math.cos(y) * c }
    msg.w = key; const hits = [], b = []; msg.hits = hits; msg.b = b; if (w.shell) { aim((r() - .5) * sp, (r() - .5) * sp); this.lob(o, d, w); this.m.handle(this.a.id, { k: 'fire', w: key, o: [...o], d: [...d], hits, b }); return }
    aim(0, 0); const T = A.trace(o[0], o[1], o[2], o[0] + d[0] * w.range, o[1] + d[1] * w.range, o[2] + d[2] * w.range), stop = T.t * w.range, piece = T.kind === 'build' ? T.id : 0, n = w.pellets || 1; let gone = 0
    for (let i = 0; i < n; i++) { const g = r() * TAU, k = sp * (n > 1 ? Math.sqrt(r()) : r()); aim(Math.cos(g) * k, Math.sin(g) * k); let bt = stop, who = null, part = 0
      for (const f of this.m.actors.values()) { if (f === this.a || !f.alive || f.phase === 'plane' || f.phase === 'wait' || this.pal(f)) continue; const q = f.pose, x = q[0] - o[0], z = q[2] - o[2], al = x * d[0] + z * d[2]; if (al < 0 || al > bt + 1) continue; const h = body(o, d, q); if (h.t < bt) { bt = h.t; who = f; part = h.head } }
      if (who) { const e = hits.find(e => e[0] === who.id && e[1] === part); if (e) e[3]++; else hits.push([who.id, part, bt, 1]) } else gone++ }
    if (piece && gone) b.push([piece, gone]); aim(0, 0); this.m.handle(this.a.id, { k: 'fire', w: key, o: [...o], d: [...d], hits, b }); this.pitch += w.kick * .5; this.ey += w.kick * .3 * (1 - this.s)
  }
  // the flying goose: walk its arc now, honk when it would have landed
  lob(o, d, w) { let x = o[0], y = o[1], z = o[2], vx = d[0] * w.shell.speed, vy = d[1] * w.shell.speed, vz = d[2] * w.shell.speed, t = 0; const e = .06; for (let i = 0; i < 110; i++) { const nx = x + vx * e, ny = y + vy * e, nz = z + vz * e, T = this.arena.trace(x, y, z, nx, ny, nz); t += e; if (T.t < 1) { x = T.x; y = T.y; z = T.z; break } x = nx; y = ny; z = nz; vy -= w.shell.gravity * e; let near = false; for (const f of this.m.actors.values()) if (f !== this.a && f.alive && !this.pal(f) && hyp(f.pose[0] - x, f.pose[1] + 1 - y, f.pose[2] - z) < 1.1) near = true; if (near) break } this.boom = { t: this.t + t, p: [x, y, z] } }
}
// ray against one standing body: an upright cylinder and a ball for the head. -> shared {t, head}
const HIT = { t: 1e9, head: 0 }
export function body(o, d, q, out = HIT) {
  const low = q[7] & F.crouch ? .68 : 1, x = o[0] - q[0], z = o[2] - q[2]; out.t = 1e9; out.head = 0
  { const y = o[1] - (q[1] + 1.62 * low), b = x * d[0] + y * d[1] + z * d[2], c = x * x + y * y + z * z - .2 * .2, k = b * b - c; if (k > 0) { const t = -b - Math.sqrt(k); if (t > 0) { out.t = t; out.head = 1 } } }
  const a = d[0] * d[0] + d[2] * d[2]; if (a > 1e-9) { const b = x * d[0] + z * d[2], c = x * x + z * z - RADIUS * RADIUS * .85, k = b * b - a * c; if (k > 0) { const t = (-b - Math.sqrt(k)) / a, y = o[1] + d[1] * t - q[1]; if (t > 0 && t < out.t && y > 0 && y < 1.45 * low) { out.t = t; out.head = 0 } } }
  return out
}
export const brain = (match, actor, skill) => new Brain(match, actor, skill)
