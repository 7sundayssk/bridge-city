// One player's side of the match: moving, looking, shooting, building, looting, and drawing what the host says happened.
import * as THREE from 'three'
import { WEAPONS, ITEMS, STICK, AMMO, MATS, RARITY, LICENCES, RANGE, OFFICE, BUILD_COST, MAT_MAX, SLOTS, AREA, EYE, HEIGHT, F, REACTS, forward, stormAt, cleanPose, cleanText } from '../../shared/royale.js'
import { SQUAD, REDEPLOY, squadName } from '../../shared/royale-squads.js'
import { TYPES, CELL, H } from '../../shared/royale-build.js'
import { Arena } from './arena.js'
import { Mover } from './mover.js'
import { Cam } from './cam.js'
import { Controls } from './controls.js'
import { ViewGun, warmGuns } from './guns.js'
import { Fx } from './fx.js'
import { LootField, Chests, Stands, Duster, Blizzard } from './scenery.js'
import { Builds } from './builds.js'
import { Avatar } from './avatar.js'
import { Sound } from './sound.js'
import { sharpMap } from './ui.js'
import { pushPose, samplePose, heardAt } from './smooth.js'

const MATES = ['#5cc8ff', '#9be564', '#ff9ad5', '#ffb35c'] // my squad on my screen: marker, map and panel; I am gold
const DELAY = .14 // seconds other players are drawn in the past, so their movement is smooth
const V = () => new THREE.Vector3(), clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => a - Math.PI * 2 * Math.round(a / (Math.PI * 2))
const fresh = () => ({ hp: 100, shield: 0, alive: true, phase: 'wait', lic: 0, slots: [{ key: '', n: 1, mag: 0 }, null, null, null, null, null], sel: 0, ammo: {}, mats: [0, 0, 0], kills: 0, use: null, reload: 0, place: 0 })
export function lootName(key, n = 1) {
  if (key.startsWith('ammo:')) return `${AMMO[key.slice(5)]?.name || ''} rounds`; if (key.startsWith('mat:')) return MATS[+key.slice(4)]?.name || ''
  if (key.startsWith('card')) return 'A found RPAL'; const o = WEAPONS[key] || ITEMS[key]; return o ? o.name + (ITEMS[key] && n > 1 ? ` ×${n}` : '') : key
}
export const lootRarity = key => key.startsWith('card') ? 3 : (WEAPONS[key] || ITEMS[key])?.rarity ?? 0
const auto = key => key.startsWith('ammo:') || key.startsWith('mat:')

export class Play {
  constructor(ctx, royale) {
    this.ctx = ctx; this.r = royale; this.on = false; const { scene, camera } = ctx
    if (!camera.parent) { camera.userData.royale = true; scene.add(camera) }
    const had = new Set(scene.children)
    this.arena = ctx.arena = new Arena(ctx.world, royale.cars); this.mover = new Mover(this.arena, {}); this.cam = new Cam(camera, this.arena); this.controls = new Controls(ctx.renderer.domElement); this.controls.onLockLost = () => this.lockLost()
    this.sound = new Sound(ctx); this.fx = new Fx(scene, camera); this.gun = new ViewGun(camera); this.lootField = new LootField(scene); this.chestField = new Chests(scene); this.stands = new Stands(scene); this.duster = new Duster(scene); this.blizzard = new Blizzard(scene); this.builds = new Builds(scene)
    this.parts = scene.children.filter(o => !had.has(o)); for (const o of this.parts) o.userData.royale = true
    this.players = new Map(); this.loot = new Map(); this.chests = new Map(); this.standList = new Map(); this.spare = []
    this.m = { mode: 'royale', squad: 1, phase: 'warmup', left: 0, seed: 0, plane: null, centres: [], storm: -1 }; this.me = fresh(); this.storm = {}
    this.o = [0, 0, 0]; this.d = [0, 0, 1]; this._a = V(); this._b = V(); this._n = V(); this.shells = []; this.bloom = 0; this.next = 0; this.t = 0; this.pings = []; this.others = []; this.v = {}; this.drops = []; this.pins = []; this.mates = []; this.backAt = 0
    warmGuns(); this.setting('sensitivity', royale.saved.sensitivity); this.setting('volume', royale.saved.volume); this.cam.mode = royale.saved.view === 'first' ? 'first' : 'third'; this.showAll(false)
  }
  get ui() { return this.r.ui }
  get myId() { return this.r.link?.me }
  setting(n, v) { if (n === 'sensitivity') this.controls.sensitivity = +v || 1; if (n === 'volume') this.sound.volume(clamp(+v || 0, 0, 1)); if (n === 'view') this.cam.mode = v === 'first' ? 'first' : 'third' }
  showAll(on) { for (const o of this.parts) if (!o.isCamera && !o.isLight) { if (on) { if (o.userData.was !== undefined) o.visible = o.userData.was } else { o.userData.was = o.visible; o.visible = false } } }
  // ---- begin, clear, end
  begin() {
    if (this.on) return
    this.on = true; this.showAll(true); this.gun.setSleeve(this.r.look.topColor); this.ui.lobby(null); this.ui.end(null); this.ui.show(true); this.controls.enable(); this.r.cars.make()
  }
  stop() { if (this.on) { this.on = false; this.showAll(false) } this.controls.disable(); this.gun.visible = false; this.builds.ghost(null); this.sound.storm(0); this.sound.plane(0); this.sound.glide(false); document.exitPointerLock?.() }
  reset() { // a new round or a new table: nothing of the old one stays
    this.arena.clear(); this.builds.clear(); for (const id of this.loot.keys()) this.lootField.remove(id); this.loot.clear(); for (const id of [...this.chests.keys()]) this.dropChest(id); for (const id of [...this.standList.keys()]) this.stands.remove?.(id); this.standList.clear()
    for (const p of this.players.values()) p.av?.dispose(); this.players.clear(); this.me = fresh(); this.m.phase = 'warmup'; this.m.seed = 0; this.m.plane = null; this.shells.length = 0; this.range = null; this.office = null; this.watch = null; this.building = false; this.mates = []; this.backAt = 0; this.beatenBy = ''; this.beat = null; this.drops = []; this.pings.length = 0; this.duster.visible = false; this.sentPose = 0; this.planeSeen = false
  }
  dropChest(id) { this.chests.delete(id); this.chestField.remove?.(id) }
  // ---- what the host tells us
  apply(m) {
    const f = this['on_' + m.k]; if (f) f.call(this, m)
  }
  on_match(m) {
    const was = this.m.phase, seed = this.m.seed
    if (m.seed !== seed && seed) { const keep = this.players; this.players = new Map(); this.reset(); this.players = keep; for (const p of keep.values()) { p.alive = true; p.back = 0; p.buf.length = 0 } }
    Object.assign(this.m, { mode: m.mode === 'roam' ? 'roam' : 'royale', squad: m.mode !== 'roam' && m.squad > 1 ? SQUAD.size : 1, seed: m.seed, phase: String(m.phase), left: +m.left || 0, plane: m.plane || null, centres: Array.isArray(m.centres) ? m.centres : [], storm: +m.storm })
    if (this.m.phase === 'warmup') { if (this.on) { this.stop(); this.ui.end(null); this.ui.show(false) } this.r.lobby ||= {}; Object.assign(this.r.lobby, { phase: this.r.waiting ? 'wait' : 'soon', left: Math.ceil(this.m.left), mode: this.m.squad > 1 ? 'squads' : this.m.mode }); this.r.people(); return }
    this.begin()
    if (this.m.phase === 'plane' && was !== 'plane') { this.mover.board(); const p = this.m.plane; if (p) { this.mover.yaw = this.controls.yaw = Math.atan2(p.x1 - p.x0, -(p.z1 - p.z0)); this.controls.pitch = -.25 } this.mates.length ? this.ui.toast(squadName(this.team), `You are with ${this.names()}. Drop together.`, 'info') : this.ui.toast('Saskatoon is below you', 'Pick a spot, then jump', 'info') }
    if (this.m.phase === 'play' && was !== 'play' && this.m.mode === 'roam') this.ui.toast('Roam', 'No Blizzard, no winner. Build, explore, bother your friends.', 'info')
  }
  on_who(m) { for (const w of m.list || []) { if (typeof w?.id !== 'string') continue; const id = w.id; let p = this.players.get(id); const team = Number.isInteger(w.team) && w.team >= 0 && w.team < 99 ? w.team : -1; if (p) { p.name = cleanText(w.name, 20); p.team = team; continue } p = { id, name: cleanText(w.name, 20) || 'Somebody', look: w.look, bot: !!w.bot, team, back: 0, mate: false, av: null, buf: [], hp: 100, shield: 0, alive: w.out !== true, s: { x: 0, y: -999, z: 0, yaw: 0, pitch: 0, speed: 0, vy: 0, flags: 0, held: '', alive: true }, map: { x: 0, z: 0, yaw: 0, color: '', friend: !w.bot, name: '' } }; p.map.name = p.name; p.map.color = p.bot ? '#d9d9d9' : this.r.color(id); this.players.set(id, p) } this.regroup() }
  // ---- my squad
  get team() { return this.players.get(this.myId)?.team ?? -1 }
  regroup() {
    const t = this.m.squad > 1 ? this.team : -1; this.mates = []
    for (const p of this.players.values()) { const was = p.mate; p.mate = t >= 0 && p.team === t && p.id !== this.myId; if (p.mate) { p.map.color = MATES[this.mates.length % MATES.length]; p.map.friend = true; p.map.name = p.name; this.mates.push(p) } else if (was) { p.map.color = p.bot ? '#d9d9d9' : this.r.color(p.id); p.map.friend = !p.bot } }
  }
  buddy() { return this.mates.find(p => p.alive && !p.bot) || this.mates.find(p => p.alive) } // whom to watch: a friend before a bot
  names(l = this.mates) { return l.map(p => p.name).join(' and ') }
  sides() { const s = new Set(); for (const p of this.players.values()) if (p.alive && p.team >= 0) s.add(p.team); return s.size }
  on_gone(m) { const p = this.players.get(m.id); if (p) { p.av?.dispose(); this.players.delete(m.id); if (p.mate) this.regroup() } if (this.watch === m.id) this.watch = null }
  on_spawn(m) {
    if (m.air) { // back by glider
      const p = this.players.get(m.id); if (![m.x, m.y, m.z, m.yaw].every(Number.isFinite)) return; if (p) { p.alive = true; p.back = 0; p.hp = 100; p.shield = 0; p.buf.length = 0; Object.assign(p.s, { x: m.x, y: m.y, z: m.z, yaw: m.yaw, flags: F.dive }) }
      if (m.id !== this.myId) { if (p?.mate) { this.ui.feed([{ text: p.name, color: p.map.color }, { text: 'is dropping back in' }], 'good') } return }
      this.mover.leavePlane(m.x, m.y, m.z, m.yaw); this.controls.yaw = m.yaw; this.controls.pitch = -.45; this.me.alive = true; this.me.phase = 'air'; this.watch = null; this.backAt = 0; if (this.on) { this.ctx.settle?.(m.x, m.z); this.controls.enable(); this.ui.toast('Back in it', 'Press Space for your glider. Your loot is where you fell.', 'good') } return
    }
    if (m.id === this.myId) { const p = this.mover.pos, far = Math.hypot(m.x - p.x, m.z - p.z) > 150; this.mover.teleport(m.x, m.y, m.z); this.me.alive = true; this.watch = null; if (this.on) { if (far) this.ctx.settle?.(m.x, m.z); this.controls.enable() } }
    else { const p = this.players.get(m.id); if (p) { p.alive = true; p.buf.length = 0; p.s.x = m.x; p.s.y = m.y; p.s.z = m.z } }
  }
  on_loot(m) {
    for (const id of m.del || []) if (this.loot.delete(id)) this.lootField.remove(id)
    for (const [id, key, n, x, y, z, mag] of m.add || []) { if (this.loot.has(id)) this.lootField.remove(id); this.loot.set(id, { id, key: String(key), n, x, y, z, mag }); this.lootField.add(id, String(key), n, x, y, z) }
  }
  on_chests(m) { for (const [id, kind, x, y, z, yaw] of m.list || []) { if (this.chests.has(id)) { if (!this.chests.get(id).opened) continue; this.dropChest(id) } this.chests.set(id, { id, kind, x, y, z, opened: false }); this.chestField.add(id, kind, x, y, z, yaw) } }
  on_opened(m) { const c = this.chests.get(m.id); if (c?.kind === 'drop') this.drops = this.drops.filter(d => d.id !== m.id); if (c) { c.opened = true; this.chestField.open(m.id); this.sound.open(c.x, c.y, c.z) } }
  on_airdrop(m) { this.ui.toast('Supply drop', 'A crate is coming down. Look for the orange smoke.', 'info'); this.drops.push({ id: m.id, x: m.x, z: m.z }); this.chests.set(m.id, { id: m.id, kind: 'drop', x: m.x, y: m.y, z: m.z, opened: false, at: this.t + (m.secs || 0) }); this.chestField.add(m.id, 'drop', m.x, m.y, m.z, 0, m.secs || 0) }
  on_stands(m) { for (const [id, type, x, y, z, yaw] of m.list || []) { if (this.standList.has(id)) continue; this.standList.set(id, { id, type, x, y, z }); this.stands.add(id, type, x, y, z, yaw) } this.pins = [...this.standList.values()].map(s => [s.id, s.type, s.x, s.y, s.z]) }
  on_mark(m) { if (!Number.isFinite(m.x + m.z)) return; const p = this.players.get(m.by); if (this.m.squad > 1 && this.m.phase !== 'warmup' && m.by !== this.myId && !p?.mate) return; // another squad's plans are none of my business
    this.pings = this.pings.filter(q => q.by !== m.by); this.pings.push({ by: m.by, x: m.x, z: m.z, color: m.by === this.myId ? '#f3b94f' : this.r.color(m.by), until: this.t + 45 }); this.sound.tick(); if (p && m.by !== this.myId) this.ui.feed([{ text: p.name, color: this.r.color(m.by) }, { text: 'marked a spot on the map' }]) }
  on_build(m) {
    for (const id of m.del || []) { const p = this.arena.remove(id); if (p) { this.builds.remove(id); if (this.near(p.cx * CELL, p.y, p.cz * CELL, 60)) this.sound.broke(p.mat, p.cx * CELL, p.y + 1.5, p.cz * CELL) } }
    for (const a of m.add || []) { const [id, ti, cx, cz, y, r, mat, hp, by] = a; if (this.arena.pieces.has(id)) continue; const p = this.arena.add({ id, type: TYPES[ti], cx, cz, y, r, mat, hp, by }); this.builds.add(p); if (by !== this.myId && this.near(cx * CELL, y, cz * CELL, 45)) this.sound.build(mat, cx * CELL, y + 1.5, cz * CELL) }
    for (const [id, hp] of m.hp || []) { const p = this.arena.pieces.get(id); if (p) { p.hp = hp; this.builds.hp(id, hp) } }
  }
  on_me(m) {
    const me = this.me, old = me.lic, hadShield = me.shield, busy = this.t < (this.localUntil || 0), sel = me.sel, mag = me.slots[sel]?.mag
    for (const k of ['hp', 'shield', 'alive', 'phase', 'lic', 'slots', 'sel', 'ammo', 'mats', 'kills', 'use', 'reload', 'place']) if (m[k] !== undefined) me[k] = m[k]
    if (m.back !== undefined) this.backAt = m.back > 0 ? this.t + m.back : 0
    // my own trigger is ahead of the host by one trip: keep my count until it catches up
    if (busy) { if (this.selAt > this.t - .6) me.sel = sel; const s = me.slots[me.sel]; if (s && me.sel === sel && this.shotAt > this.t - .5 && mag < s.mag && !this.reloading) s.mag = mag }
    if (me.reload > 0 && !this.reloading) this.mine?.av?.reload(me.reload)
    this.reloading = me.reload > 0; if (hadShield > 0 && me.shield <= 0) this.sound.shieldBreak()
    if (me.lic > old) this.earned(me.lic)
  }
  earned(l) { const L = LICENCES[l]; this.sound.pass(); this.ui.toast(l === 1 ? 'You have your RPAL' : 'Prohibited papers approved', l === 1 ? 'Restricted guns will fire for you now.' : 'Every gun on the map will fire for you now.', 'good'); void L }
  on_lic(m) { if (m.id !== this.myId) return; if (m.lic > this.me.lic) { this.me.lic = m.lic; this.earned(m.lic) } }
  on_shot(m) {
    if (m.by === this.myId) return
    const w = WEAPONS[m.w]; if (!w) return
    const o = this._a.set(...m.o), d = this._b.set(...m.d).normalize(), p = this.players.get(m.by); if (!Number.isFinite(o.x + o.y + o.z + d.x + d.y + d.z)) return
    p?.av?.fire(); this.sound.shot(m.w, o.x, o.y, o.z, false)
    if (!this.near(o.x, o.y, o.z, 320)) return
    const from = p?.av?.muzzle ? p.av.muzzle(V()) || o.clone() : o.clone(); this.fx.flash(from, d, m.w)
    if (w.shell) { this.shell(o.clone(), d.clone(), w, m.by); return }
    const n = Math.min(4, w.pellets || 1); for (let i = 0; i < n; i++) { const e = d.clone(); if (n > 1) { e.x += (Math.random() - .5) * w.spread * 2; e.y += (Math.random() - .5) * w.spread * 2; e.z += (Math.random() - .5) * w.spread * 2; e.normalize() } const h = this.arena.trace(o.x, o.y, o.z, o.x + e.x * w.range, o.y + e.y * w.range, o.z + e.z * w.range), to = V().set(h.x, h.y, h.z); this.fx.tracer(from, to, m.w); if (h.kind && i < 2) this.fx.impact(to, this._n.set(h.nx, h.ny, h.nz), h.kind) }
    // a crack past the ear says where it came from
    if (this.me.alive) { const q = this.mover.pos, ax = q.x - o.x, ay = q.y + 1.4 - o.y, az = q.z - o.z, k = ax * d.x + ay * d.y + az * d.z; if (k > 4 && Math.hypot(ax - d.x * k, ay - d.y * k, az - d.z * k) < 2.4) this.cam.shake(.12) }
  }
  on_swung(m) { if (m.by === this.myId) return; const p = this.players.get(m.by); p?.av?.swing(); if (p && this.near(p.s.x, p.s.y, p.s.z, 40)) this.sound.swing(m.hit ? 'hit' : '', p.s.x, p.s.y, p.s.z) }
  on_boom(m) { const p = this._a.set(m.x, m.y, m.z); for (const s of this.shells) if (s.by === m.by && !s.mine) s.dead = true; if (m.by !== this.myId) this.burst(p) }
  burst(p) { this.fx.boom(p.clone()); this.sound.boom(p.x, p.y, p.z); const q = this.mover.pos, k = Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z); if (k < 40) this.cam.shake(1 - k / 40) }
  on_hit(m) {
    const at = this._a.set(m.x, m.y, m.z)
    if (m.by === this.myId && m.id !== this.myId) { this.ui.hit(!!m.head, (m.shield || 0) > 0); this.sound.hitmark(!!m.head); this.fx.number(at.clone(), Math.round(m.n), !!m.head, (m.shield || 0) > 0); this.players.get(m.id)?.av?.hurt() }
    if (m.id === this.myId) { this.sound.hurt(); this.cam.shake(.25); const s = m.by && this.players.get(m.by)?.s; if (s) this.ui.hurt(wrap(Math.atan2(s.x - this.mover.pos.x, -(s.z - this.mover.pos.z)) - this.mover.yaw)); if (this.mine) this.mine.av?.hurt() }
  }
  on_down(m) {
    const p = m.id === this.myId ? null : this.players.get(m.id), by = m.by === this.myId ? { name: this.r.name, me: true } : this.players.get(m.by), who = p?.name || (m.id === this.myId ? this.r.name : 'Somebody'), at = p ? p.s : this.mover.pos
    if (typeof m.left === 'number') this.alive = m.left
    this.fx.pop(V().set(at.x, at.y + 1, at.z)); if (p) { p.alive = false; p.hp = p.shield = 0; p.back = m.back > 0 ? this.t + m.back : 0; if (p.av) p.av.visible = false }
    const S = this.m.squad > 1, up = S && this.mates.some(q => q.alive); if (S && p?.mate) { this.sound.down(true); this.ui.toast(`${p.name} is down`, p.back ? `Stay up ${Math.round(m.back)} seconds and they drop back in` : up || this.me.alive ? 'Redeploy is closed' : '', 'bad') }
    const how = m.by === m.id || !by ? (m.w === 'fall' ? 'forgot the glider' : m.w === 'swim' ? 'went for a cold swim' : 'got lost in the Blizzard') : ''
    const tone = q => !q || q.me ? '#f3b94f' : q.bot ? '#d9e2dc' : this.r.color(q.id)
    this.ui.feed(how ? [{ text: who, color: tone(p) }, { text: how }, { icon: 'flake' }] : [{ text: by.name, color: tone(by) }, { w: m.w || '' }, { text: who, color: tone(p) }], m.id === this.myId ? 'bad' : by?.me ? 'good' : '')
    if (m.by === this.myId && m.id !== this.myId) { this.sound.down(); this.ui.toast(`You beat ${who}`, `${this.me.kills + (this.killT === this.t ? 0 : 1)} beaten`, 'good') }
    if (m.id === this.myId) {
      this.me.alive = false; this.outAt = this.t; this.beatenBy = how ? (m.w === 'fall' ? 'a long fall' : 'the Blizzard') : by?.name || ''; this.beat = { by: how ? '' : by?.name || 'Somebody', w: m.w }; this.building = false; this.range = this.office = null; this.watch = up ? this.buddy().id : this.players.get(m.by)?.alive ? m.by : null; this.sound.down(true); this.backAt = m.back > 0 ? this.t + m.back : 0
      if (up) this.ui.toast(this.backAt ? `Back in ${Math.round(m.back)} seconds` : 'You are out', this.backAt ? `if ${this.names(this.mates.filter(q => q.alive))} can stay up` : 'Redeploy is closed. Your squad can still win it.', 'bad')
      else this.ui.toast(this.m.mode === 'roam' ? 'Back in a moment' : `${S ? 'Your squad' : 'You'} placed #${m.place || '?'}`, this.beatenBy ? `Beaten by ${this.beatenBy}` : '', 'bad')
    }
  }
  on_wiped(m) { // a whole squad is out of the round
    if (!Number.isInteger(m.team)) return; for (const p of this.players.values()) if (p.team === m.team) p.back = 0
    if (m.team === this.team) { this.backAt = 0; this.me.place = m.place | 0; if (this.t - (this.outAt ?? -9) > .5) this.ui.toast(`Your squad placed #${m.place | 0}`, 'Nobody is left to bring you back', 'bad') } else this.ui.feed([{ text: squadName(m.team) }, { text: `are out, ${m.left | 0} ${m.left === 1 ? 'squad' : 'squads'} left` }])
  }
  on_range(m) {
    const S = this.standList.get(m.id); if (m.targets) this.stands.targets(m.id, m.targets)
    if (m.s === 'hit' && Number.isInteger(m.i)) { this.stands.hitTarget(m.id, m.i); if (S) this.sound.bell(S.x, S.y, S.z) }
    if (m.s === 'pass' || m.s === 'fail') this.stands.targets(m.id, [])
    if (m.by !== this.myId) return
    if (m.s === 'start') { this.range = { id: m.id, n: 0, of: RANGE.hits, left: m.left ?? RANGE.secs }; this.ui.toast('Range test', `Hit ${RANGE.hits} gophers in ${RANGE.secs} seconds.`, 'info'); this.sound.tick() }
    else if (m.s === 'hit') { if (this.range) { this.range.n = m.n; this.range.left = m.left ?? this.range.left } } else { this.range = null; if (m.s === 'fail') { this.sound.fail(); this.ui.toast('Not this time', 'Step up and try the range test again.', 'bad') } }
  }
  on_office(m) { this.stands.progress(m.id, m.f); if (m.by === this.myId) this.office = m.f >= 0 && m.f < 1 ? { f: m.f } : null; else if (m.f >= 0 && m.f < .1 && this.t > (this.officeT || 0)) { this.officeT = this.t + 20; const s = this.standList.get(m.id); if (s) this.sound.bell(s.x, s.y, s.z); this.ui.toast('Now serving', `${this.players.get(m.by)?.name || 'Somebody'} is at a Firearms Office`, 'info'); if (s) this.pings.push({ x: s.x, z: s.z, color: '#d9483b', until: this.t + 20 }) } }
  on_feed(m) { this.ui.feed([{ text: cleanText(m.text, 120) }], m.kind) }
  on_say(m) { const p = this.players.get(m.id); if (p) this.ui.chat(p.name, cleanText(m.text, 140), 'chat', '#b9c4bd') }
  on_react(m) { const e = typeof m.e === 'number' ? REACTS[m.e] : m.e; if (m.id === this.myId) { this.mineReact = e; this.mine?.av?.react(e) } else this.players.get(m.id)?.av?.react(e) }
  on_over(m) {
    const S = this.m.squad > 1 && Number.isInteger(m.team), won = S ? m.team === this.team : m.winner === this.myId; this.backAt = 0; if (won) { this.sound.win(); this.me.place = 1 }
    this.ui.end({ won, place: won ? 1 : this.me.place || 0, winner: cleanText(m.name, 24), by: won || !this.beat ? undefined : this.beat.by, weapon: this.beat?.w, kills: this.me.kills, lic: this.me.lic, left: m.secs || 14, total: S ? new Set([...this.players.values()].map(p => p.team).filter(t => t >= 0)).size : this.players.size + (this.players.has(this.myId) ? 0 : 1), mode: this.m.mode, squad: S ? squadName(m.team) : '', names: S && Array.isArray(m.names) ? m.names.slice(0, 6).map(n => cleanText(n, 20)).filter(Boolean) : null }); this.controls.disable()
  }
  // ---- poses from others
  pose(from, arr) { if (from === this.myId) return; const p = this.players.get(from), q = cleanPose(arr); if (p && q) this.push(p, q, this.r.match?.t) }
  push(p, q, at) { pushPose(p.buf, this.t, q, at) } // at: the host's clock, when it is known
  snap(s) {
    if (!s || typeof s !== 'object') return
    if (Number.isFinite(s.storm)) this.m.storm = s.storm; if (Number.isFinite(s.n)) this.alive = s.n
    for (const b of Array.isArray(s.b) ? s.b : []) { const p = this.players.get(b?.[0]); if (!p) continue; const q = cleanPose(b.slice(1, 10)); if (q) this.push(p, q, Number.isFinite(s.t) ? s.t : undefined); p.hp = +b[10] || 0; p.shield = +b[11] || 0 }
    for (const h of Array.isArray(s.h) ? s.h : []) { const p = this.players.get(h?.[0]); if (p) { p.hp = +h[1] || 0; p.shield = +h[2] || 0; heardAt(p.buf, h[3], h[4], h[5]) } }
  }
  near(x, y, z, r) { const c = this.ctx.camera.position; return (x - c.x) ** 2 + (y - c.y) ** 2 + (z - c.z) ** 2 < r * r }
  // smooth position of somebody else at this frame
  settleOther(p, dt) {
    const s = p.s, M = this.r.match; let q = null
    if (M && p.bot) q = M.actors.get(p.id)?.pose // the host has the real thing
    if (q) { const k = 1 - Math.exp(-dt * 22), far = Math.hypot(q[0] - s.x, q[2] - s.z) > 12; s.x += (q[0] - s.x) * (far ? 1 : k); s.y += (q[1] - s.y) * (far ? 1 : k); s.z += (q[2] - s.z) * (far ? 1 : k); s.yaw += wrap(q[3] - s.yaw) * k; s.pitch += (q[4] - s.pitch) * k; s.speed = q[5]; s.vy = q[6]; s.flags = q[7]; s.held = q[8]; s.at = M.t; return }
    samplePose(p.buf, this.t - DELAY, s)
  }
  // ---- my hands
  get slot() { return this.me.slots[this.me.sel] || null }
  get held() { return this.slot?.key ?? '' }
  select(i) { if (i > 0 && !this.me.slots[i]) return; if (i < 0 || i >= SLOTS || i === this.me.sel) { if (i === this.me.sel) this.building = false; return } this.me.sel = i; this.selAt = this.t; this.localUntil = this.t + .6; this.building = false; this.next = Math.max(this.next, this.t + .22); this.r.send({ k: 'sel', i }); this.sound.reload(this.held, 'draw'); this.bloom = 0 }
  lockLost() { if (this.on && this.me.alive !== undefined && !this.ui.typing && !this.ui.blocking && this.m.phase !== 'over') this.ui.openMenu(true) }
  panelClosed() { if (this.on && this.m.phase !== 'over') this.controls.enable() }
  aimDir(spread, out) { // a random direction in the cone
    const d = this.d; if (!spread) return out.set(d[0], d[1], d[2])
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread, up = Math.abs(d[1]) > .95 ? [1, 0, 0] : [0, 1, 0]
    let rx = d[1] * up[2] - d[2] * up[1], ry = d[2] * up[0] - d[0] * up[2], rz = d[0] * up[1] - d[1] * up[0]; const l = Math.hypot(rx, ry, rz); rx /= l; ry /= l; rz /= l
    const ux = ry * d[2] - rz * d[1], uy = rz * d[0] - rx * d[2], uz = rx * d[1] - ry * d[0], c = Math.cos(a) * r, s = Math.sin(a) * r
    return out.set(d[0] + rx * c + ux * s, d[1] + ry * c + uy * s, d[2] + rz * c + uz * s).normalize()
  }
  // the first body on a ray: -> {id, part, t} or null
  body(o, d, max, skip) {
    let best = null; for (const p of this.players.values()) {
      if (!p.alive || p.mate || p.id === skip || p.id === this.myId || p.s.flags & F.plane) continue
      const s = p.s, low = s.flags & F.crouch, px = s.x - o.x, py = s.y - o.y, pz = s.z - o.z; if (px * px + pz * pz > (max + 2) ** 2) continue
      const flat = s.flags & (F.dive | F.swim), hy = low ? 1.12 : flat ? .5 : EYE, along = px * d.x + (py + hy) * d.y + pz * d.z // head
      if (along > 0 && along < max) { const cx = d.x * along - px, cy = d.y * along - py - hy, cz = d.z * along - pz, q = cx * cx + cy * cy + cz * cz; if (q < .0529 && (!best || along < best.t)) { best = { id: p.id, part: 1, t: along - .15 }; continue } }
      const A = d.x * d.x + d.z * d.z; if (A < 1e-6) continue // body: an upright cylinder
      const B = -(px * d.x + pz * d.z), C = px * px + pz * pz - .1681, D = B * B - A * C; if (D < 0) continue
      const t = (-B - Math.sqrt(D)) / A, y = d.y * t - py, top = low ? 1.02 : flat ? .75 : 1.45
      if (t > 0 && t < max && y > -.05 && y < top && (!best || t < best.t)) best = { id: p.id, part: 0, t }
    }
    return best
  }
  shoot(cmd) {
    const w = WEAPONS[this.held], s = this.slot, me = this.me; if (!w || !s) return
    if (w.lic > me.lic) { if (cmd.fire) { this.sound.dry(); if (this.t > (this.licT || 0)) { this.licT = this.t + 3; this.ui.toast(`You need your ${LICENCES[w.lic].name === 'Prohibited' ? 'Prohibited papers' : 'RPAL'}`, LICENCES[w.lic].how, 'bad') } } return }
    if (this.t < this.next) return
    if (!(s.mag > 0)) { if (cmd.fire) this.sound.dry(); if ((me.ammo[w.ammo] || 0) > 0) this.reload(); else if (cmd.fire && this.t > (this.dryT || 0)) { this.dryT = this.t + 3; this.ui.toast('Out of ammo', `Find ${AMMO[w.ammo].name} rounds.`, 'bad') } return }
    if (me.reload > 0 && !w.single) return
    s.mag--; this.shotAt = this.t; this.localUntil = this.t + .6; this.next = this.t + w.rate; this.reloading = false
    const m = this.mover, moving = clamp(m.speed / 8, 0, 1), o = this._a.set(...this.o), eye = o.clone()
    let spread = w.spread * (cmd.aim ? .5 : 1) * (1 + moving * .7) * (m.grounded ? 1 : 1.6) * (m.crouch ? .8 : 1) + (w.pellets ? 0 : this.bloom); if (w.scope && !cmd.aim) spread += .045
    const from = this.cam.mode === 'first' ? this.gun.muzzle?.(V()) || eye.clone().addScaledVector(this._b.set(...this.d), .7) : this.mine?.av?.muzzle(V()) || eye.clone()
    this.fx.flash(from, this._b.set(...this.d).clone(), this.held); this.gun.fire(); this.mine?.av?.fire(); this.sound.shot(this.held, from.x, from.y, from.z, true); this.cam.kick(w.kick * (cmd.aim ? .75 : 1)); this.bloom = Math.min(.05, this.bloom + w.kick * .3)
    if (w.shell) { const d = this.aimDir(spread, V()); this.r.send({ k: 'fire', w: this.held, o: this.round(o), d: this.round(d, 1e4), hits: [], b: [] }); this.shell(from, d, w, this.myId); return }
    const hits = new Map(), bs = new Map(), N = w.pellets || 1
    for (let i = 0; i < N; i++) {
      const d = this.aimDir(spread, V()), h = this.arena.trace(o.x, o.y, o.z, o.x + d.x * w.range, o.y + d.y * w.range, o.z + d.z * w.range), wall = h.t * w.range, kind = h.kind, id = h.id, nx = h.nx, ny = h.ny, nz = h.nz, to = V().set(h.x, h.y, h.z)
      let gopher = null; if (this.range) { gopher = this.stands.rayTargets(o, d, wall); if (gopher && !(gopher.t < wall)) gopher = null }
      const b = this.body(o, d, gopher ? gopher.t : wall)
      if (b) { const k = b.id + b.part, e = hits.get(k); if (e) e[3]++; else { const at = this.players.get(b.id).s.at, h = [b.id, b.part, Math.round(b.t * 10) / 10, 1]; if (Number.isFinite(at)) h.push(Math.round(at * 1e3) / 1e3); hits.set(k, h) } to.copy(o).addScaledVector(d, b.t) }
      else if (gopher) { this.r.send({ k: 'range', a: 'hit', i: gopher.i }); to.copy(o).addScaledVector(d, gopher.t); this.fx.impact(to, this._n.copy(d).negate(), 'wood') }
      else if (kind) { if (kind === 'build') bs.set(id, (bs.get(id) || 0) + 1); if (i < 5) this.fx.impact(to, this._n.set(nx, ny, nz), kind === 'build' ? ['wood', 'brick', 'steel'][this.arena.pieces.get(id)?.mat] || 'wood' : kind) }
      if (i < 6) this.fx.tracer(from, to, this.held)
    }
    this.r.send({ k: 'fire', w: this.held, o: this.round(o), d: this.round(this._b.set(...this.d), 1e4), hits: [...hits.values()], b: [...bs] })
    if (s.mag <= 0 && (me.ammo[w.ammo] || 0) > 0) this.autoReload = this.t + Math.max(.35, w.rate)
  }
  round(v, k = 100) { return [Math.round(v.x * k) / k, Math.round(v.y * k) / k, Math.round(v.z * k) / k] }
  reload() { const w = WEAPONS[this.held], s = this.slot; if (!w || this.me.reload > 0 || this.t < (this.askT || 0) || s.mag >= w.mag || !((this.me.ammo[w.ammo] || 0) > 0)) return; this.askT = this.t + .4; this.r.send({ k: 'reload' }); this.sound.reload(this.held, 'start') }
  // the goose in flight: I decide where mine lands, the host does the harm
  shell(o, d, w, by) { this.sound.goose(o.x, o.y, o.z); const g = this.fx.goose(o.clone(), d.clone()); this.shells.push({ g, by, mine: by === this.myId, p: o.clone(), v: d.clone().multiplyScalar(w.shell.speed), w, t: 0 }) }
  flyShells(dt) {
    for (let i = this.shells.length - 1; i >= 0; i--) { const s = this.shells[i]; s.t += dt
      const n = V().copy(s.p).addScaledVector(s.v, dt); s.v.y -= s.w.shell.gravity * dt; const h = this.arena.trace(s.p.x, s.p.y, s.p.z, n.x, n.y, n.z), L = s.p.distanceTo(n), hit = h.t < 1, at = V().set(h.x, h.y, h.z), d = n.clone().sub(s.p).normalize(), b = s.mine ? this.body(s.p, d, L * h.t) : null
      if (b) at.copy(s.p).addScaledVector(d, b.t); s.p.copy(n)
      if (s.g) { s.g.pos?.copy?.(s.p); s.g.vel?.copy?.(s.v) }
      if (hit || b || s.dead || s.t > 7) { if (s.g) s.g.done = true; this.shells.splice(i, 1); if (s.mine) { this.r.send({ k: 'boom', p: this.round(at) }); this.burst(at) } } }
  }
  swing() {
    if (this.t < this.next) return
    this.next = this.t + STICK.rate; this.gun.swing(); this.mine?.av?.swing(); const o = this._a.set(...this.o), d = this._b.set(...this.d), m = this.mover.pos, R = STICK.reach + Math.max(0, (m.x - o.x) * d.x + (m.y + EYE - o.y) * d.y + (m.z - o.z) * d.z)
    let hit = null, kind = ''; const b = this.body(o, d, R + .3), h = this.arena.trace(o.x, o.y, o.z, o.x + d.x * R, o.y + d.y * R, o.z + d.z * R), at = V().set(h.x, h.y, h.z)
    if (b && b.t < h.t * R + .2) { hit = { p: b.id }; kind = 'body' }
    else if (h.kind === 'build') { hit = { b: h.id }; kind = ['wood', 'brick', 'steel'][this.arena.pieces.get(h.id)?.mat] || 'wood' }
    else if (h.kind === 'building') { hit = { m: 1, at: this.round(at) }; kind = 'brick' } else if (h.kind === 'car') { hit = { m: 2, at: this.round(at) }; kind = 'steel' }
    else { const w = this.ctx.world, x = m.x + d.x * 1.3, z = m.z + d.z * 1.3; let q = null, k = 1.5; for (const i of w.pgrid.box(x - 1.6, x + 1.6, z - 1.6, z + 1.6)) { const p = w.props[i], e = Math.hypot(p.x - x, p.z - z) - p.r; if (!p.dead && e < k && p.y < m.y + 2 && p.y + p.h > m.y) { k = e; q = p } } if (q) { const metal = /lamp|sign|hydrant|pole|meter|post|bin|box|signal|rack/.test(`${q.kind} ${q.type || ''}`); at.set(q.x, m.y + 1, q.z); hit = { m: metal ? 2 : 0, at: this.round(at) }; kind = metal ? 'steel' : 'wood' } }
    if (hit) { this.fx.impact(at, this._n.copy(d).negate(), kind === 'body' ? 'ground' : kind); this.cam.shake(.06) } this.sound.swing(kind, m.x, m.y + 1, m.z); this.r.send({ k: 'swing', hit })
  }
  // ---- building
  build(cmd) {
    if (cmd.turn) this.turn = ((this.turn || 0) + 1) % 4; if (cmd.mat) this.mat = ((this.mat || 0) + 1) % 3
    const m = this.mover, type = TYPES[this.piece || 0], p = this.arena.place(type, m.pos.x, m.pos.y, m.pos.z, m.yaw, m.pitch, this.turn || 0), mats = this.me.mats
    if (mats[this.mat || 0] < BUILD_COST) { const i = mats.findIndex(n => n >= BUILD_COST); if (i >= 0) this.mat = i }
    const mat = this.mat || 0, ok = !!p && mats[mat] >= BUILD_COST; this.builds.ghost(p, ok, mat)
    if ((cmd.fire || cmd.fireHeld) && this.t >= this.next) {
      if (ok) { this.next = this.t + .12; mats[mat] -= BUILD_COST; this.r.send({ k: 'build', type, cx: p.cx, cz: p.cz, y: p.y, r: p.r, mat }); this.sound.build(mat) }
      else if (cmd.fire && !(mats[mat] >= BUILD_COST)) { this.sound.dry(); if (this.t > (this.matT || 0)) { this.matT = this.t + 3; this.ui.toast('Not enough material', 'Swing the hockey stick at trees, walls and parked cars.', 'bad') } }
    }
  }
  // ---- things within reach. -> prompt for the HUD
  reach(cmd) {
    const p = this.mover.pos, me = this.me; let best = null, k = 2.6
    if (this.t > (this.grabT || 0)) for (const q of this.loot.values()) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d > 3 || Math.abs(q.y - p.y) > 2.2) continue
      if (auto(q.key)) { if (d < 1.9 && !(q.wait > this.t)) { q.wait = this.t + .7; const a = q.key.slice(q.key.indexOf(':') + 1), full = q.key[0] === 'a' ? (me.ammo[a] || 0) >= (AMMO[a]?.max || 1) : (me.mats[+a] || 0) >= MAT_MAX; if (!full) { this.r.send({ k: 'take', id: q.id }); this.sound.pickup(0) } } continue }
      if (d < k) { k = d; best = q } }
    let c = null, kc = 2.7; for (const q of this.chests.values()) { if (q.opened || q.at > this.t) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < kc && Math.abs(q.y - p.y) < 2.4) { kc = d; c = q } }
    let s = null; for (const q of this.standList.values()) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < (q.type === 'office' ? OFFICE.radius : 4.2) && Math.abs(q.y - p.y) < 3) s = q }
    const P = this.prompt ||= { key: 'E', text: '', sub: '', bad: false, rarity: 0 }; P.bad = false; P.sub = ''; P.key = 'E'; P.rarity = 0
    if (c) { P.text = c.kind === 'ammo' ? 'Open the ammo can' : c.kind === 'drop' ? 'Open the supply crate' : 'Open the hockey trunk'; if (cmd.use) { this.r.send({ k: 'open', id: c.id }); this.grabT = this.t + .15 } return P }
    if (best) { const w = WEAPONS[best.key]; P.text = lootName(best.key, best.n); P.rarity = lootRarity(best.key); if (w) { const need = w.lic > me.lic; P.bad = need; P.sub = need ? `${LICENCES[w.lic].cls}: needs ${w.lic === 1 ? 'an RPAL' : 'Prohibited papers'} to fire` : `${RARITY[w.rarity].name} · ${LICENCES[w.lic].cls}` } else { const it = ITEMS[best.key]; P.sub = it ? [it.heal && `+${it.heal} health`, it.shield && `+${it.shield} shield`].filter(Boolean).join(', ') : '' }
      if (cmd.use) { this.r.send({ k: 'take', id: best.id }); this.sound.pickup(lootRarity(best.key)); this.grabT = this.t + .15 } return P }
    if (s && !this.range && !this.office) {
      if (s.type === 'range') { if (me.lic > 0) return null; P.text = 'Take the range test'; const g = WEAPONS[this.held]; P.sub = g ? `Hit ${RANGE.hits} targets in ${RANGE.secs} seconds for your RPAL` : 'Hold a gun with ammo first'; P.bad = !g; if (cmd.use && g) this.r.send({ k: 'range', a: 'start', id: s.id }); return P }
      if (me.lic < 1) { P.key = ''; P.text = 'Firearms Office'; P.sub = 'Come back with your RPAL'; P.bad = true; return P }
      if (me.lic < 2) { P.key = ''; P.text = 'Firearms Office'; P.sub = 'Stay in the ring. Your number is coming up.'; return P }
    }
    return null
  }
  // ---- one frame
  update(dt, focus) {
    const { ctx, me, mover, m } = this, cam = ctx.camera, over = m.phase === 'over', ui = this.ui; this.t += dt; m.left = Math.max(0, m.left - dt)
    if (m.storm >= 0 && m.phase === 'play') m.storm += dt
    if (m.phase === 'plane') this.fly(dt)
    const cmd = this.controls.frame(dt), quiet = ui.typing || ui.blocking && ui.panel !== 'react' || over
    if (quiet) { cmd.mx = cmd.my = 0; cmd.jump = cmd.jumpHeld = cmd.fire = cmd.fireHeld = cmd.aim = cmd.use = cmd.reload = cmd.build = cmd.sprint = false; cmd.piece = cmd.slot = -1; cmd.step = 0 }
    if (!over && !ui.typing) { if (cmd.chat && !quiet) { ui.openChat(); this.controls.clear() } else if (cmd.map) this.panel('map'); else if (cmd.inv) this.panel('inv'); else if (cmd.menu) this.panel('menu') } // the mouse stays taken while you type
    this.wheel(dt)
    if (cmd.view && !quiet) { this.cam.mode = this.cam.mode === 'third' ? 'first' : 'third'; this.r.keep('view', this.cam.mode) }
    if (cmd.react >= 0 && !quiet) this.react(cmd.react)
    const alive = me.alive !== false, foot = alive && mover.mode !== 'plane', w = WEAPONS[this.held], it = ITEMS[this.held]; let prompt = null, aim = false
    if (alive) {
      if (mover.mode === 'plane') { const p = this.planeAt(); if (p) { mover.pos.x = p.x; mover.pos.y = p.y - 1; mover.pos.z = p.z } const over = !!p && Math.hypot(p.x - AREA.x, p.z - AREA.z) < AREA.r * .86, q = prompt = this.door ||= { key: 'Space', text: '', sub: '', bad: false }; q.bad = !over; q.key = over ? 'Space' : ''; q.text = over ? 'Jump' : 'Hang on'; q.sub = over ? 'Press Space again in the air for your bunnyhug glider' : 'The door opens over the city'
        if (cmd.jump && m.phase === 'plane' && over || m.phase === 'play') { prompt = null; mover.leavePlane(mover.pos.x, mover.pos.y - 2, mover.pos.z, cmd.yaw); this.r.send({ k: 'jump' }); this.sound.jump(false); this.duster.banner.visible = false; this.bannerT = this.t + 2.4 /* its banner would sweep right through the view */ } }
      if (!over || mover.mode !== 'plane') mover.step(dt, cmd)
      this.feet()
    } else { mover.yaw = cmd.yaw; mover.pitch = cmd.pitch } // out of the game: look round whoever you watch
    // aim, then the camera, then the hands: a shot goes exactly where the crosshair is in this frame
    aim = foot && !!cmd.aim && !this.building && (mover.mode === 'foot') && !!w; cmd.aim = aim
    this.spectating(dt); const view = this._view ||= {}; view.aim = aim; view.zoom = w?.zoom; view.held = this.held; view.alive = alive; view.spectate = alive ? null : this.watchState; this.cam.update(dt, mover, view); this.cam.ray(this.o, this.d); this.controls.zoom = this.cam.zoomK
    this.bloom = Math.max(0, this.bloom - dt * .09)
    if (foot && !quiet && m.phase === 'play' || foot && m.phase === 'plane' && !quiet) {
      if (cmd.slot >= 0) this.select(cmd.slot); else if (cmd.step && !this.building) { let i = me.sel; for (let n = 0; n < SLOTS; n++) { i = (i + cmd.step + SLOTS) % SLOTS; if (me.slots[i]) break } this.select(i) } else if (cmd.step && this.building) this.piece = ((this.piece || 0) + cmd.step + 4) % 4
      if (cmd.build) this.building = !this.building; if (cmd.piece >= 0) { this.piece = cmd.piece; this.building = true }
      const can = mover.mode === 'foot' || mover.mode === 'swim'
      if (this.building && can) this.build(cmd); else { this.builds.ghost(null)
        if (can && w) { if (cmd.fire) this.wantT = this.t + .16; const want = w.auto ? cmd.fireHeld : this.wantT > this.t || cmd.fireHeld && w.rate > .4; if (want) { const n = this.next; this.shoot(cmd); if (this.next !== n) this.wantT = 0 } if (cmd.reload) this.reload() }
        else if (can && it) { if ((cmd.fire || cmd.fireHeld) && !me.use && this.t > (this.eatT || 0)) { this.eatT = this.t + .4; this.r.send({ k: 'use' }); it.shield && !it.heal ? this.sound.drink() : this.sound.eat() } }
        else if (can && cmd.fireHeld | cmd.fire) this.swing() }
      if (can) prompt = this.reach(cmd)
      if (this.autoReload && this.t > this.autoReload) { this.autoReload = 0; if (w && !(this.slot?.mag > 0)) this.reload() }
    } else this.builds.ghost(null)
    if (!alive && !quiet && this.r.match && m.phase === 'play' && m.mode === 'royale' && !this.backAt && this.t > (this.outAt || 0) + 2.5) { let real = false; for (const p of this.players.values()) if (!p.bot && (p.alive || p.back) && p.id !== this.myId) real = true; if (!real) { prompt = this.again ||= { key: 'R', text: 'Start a new round', sub: 'Or stay and watch the bots finish', always: true }; if (cmd.reload || cmd.use) { this.outAt = this.t; this.r.send({ k: 'start' }) } } } // nobody real is left in the game
    if (me.use) { me.use.left = Math.max(0, me.use.left - dt) } if (me.reload > 0) { me.reload = Math.max(0, me.reload - dt) } if (this.range) this.range.left = Math.max(0, this.range.left - dt)
    this.controls.building = this.building; this.controls.prompt = !!prompt && !prompt.bad && !!prompt.key
    // tell the others where I am, 12 times a second
    const extra = (aim ? F.aim : 0) | (this.building ? F.build : 0); if (alive && (this.poseT = (this.poseT || 0) - dt) <= 0 && this.r.link) { this.poseT = .083; const p = mover.pose(this.building ? '' : this.held, extra); this.r.match?.pose(this.myId, p); this.r.link.pose(p) }
    this.drawPlayers(dt, extra, alive); this.flyShells(dt)
    // the city
    const c = cam.position, body = alive ? mover.pos : this.watchState || mover.pos; focus.x = body.x; focus.y = body.y; focus.z = body.z
    if (m.centres.length && m.mode === 'royale') { stormAt(Math.max(0, m.storm), m.centres, this.storm); if (m.storm < 0) { this.storm.left = 0; this.storm.moving = false } this.outside = m.storm >= 0 && Math.hypot(body.x - this.storm.x, body.z - this.storm.z) > this.storm.r; this.blizzard.update(dt, this.storm, cam, c); this.sound.storm(this.outside ? 1 : clamp(1 - (this.storm.r - Math.hypot(body.x - this.storm.x, body.z - this.storm.z)) / 70, 0, .7)) } else { this.outside = false; this.blizzard.update(dt, null, cam, c); this.sound.storm(0) }
    if (this.outside && !this.wasOut && alive && foot) this.ui.toast('You are in the Blizzard', 'Get back inside the circle.', 'bad'); this.wasOut = this.outside
    this.gun.visible = alive && foot && this.cam.mode === 'first' && mover.mode === 'foot' && !this.building; if (this.gunKey !== this.held) { this.gunKey = this.held; this.gun.set(this.held) }
    const gv = this._gv ||= {}; gv.speed = mover.speed; gv.aim = aim; gv.grounded = mover.grounded; gv.reload = me.reload; gv.lookX = cmd.dx || 0; gv.lookY = cmd.dy || 0; gv.use = me.use; gv.scope = !!w?.scope; this.gun.update(dt, gv)
    this.lootField.update(dt, cam); this.chestField.update(dt, cam); this.stands.update(dt, cam); this.builds.update(dt); this.fx.update(dt); this.sound.listener(cam)
    this.hud(dt, prompt, aim, w, alive)
  }
  panel(k) { const u = this.ui, on = u.panel !== k; u.open(k, on); if (u.panel === k) this.controls.release() }
  react(i) { if (this.t < (this.reactAt || 0)) return; this.reactAt = this.t + .4; this.r.send({ k: 'react', e: i }) }
  // hold B a moment and the wheel shows; the mouse picks, letting go sends
  wheel(dt) { const k = this.controls, u = this.ui; if (k.wheel >= 0) { this.holdB = (this.holdB || 0) + dt; if (this.holdB > .18 && !u.panel) u.openReact(true) } else { if (this.holdB > .18 && u.panel === 'react') u.openReact(false); this.holdB = 0 } }
  // footsteps, jumps, landings
  feet() {
    const m = this.mover, S = this.sound; for (const e of m.events) {
      const k = Array.isArray(e) ? e[0] : e, v = Array.isArray(e) ? e[1] : 0
      if (k === 'jump') S.jump(false); else if (k === 'double') { S.jump(true); this.fx.puff(V().set(m.pos.x, m.pos.y + .1, m.pos.z), 1.1, '#eaf4ff') } else if (k === 'land') { S.land(v); if (v > 6) this.fx.puff(V().set(m.pos.x, m.pos.y + .05, m.pos.z), Math.min(1.6, v / 12), '#d8d2c2'); S.glide(false); this.r.send({ k: 'land', v: Math.round((v || 0) * 10) / 10 }) } else if (k === 'step') S.step(this.ctx.world.surfaceAt(m.pos.x, m.pos.z, m.pos.y)); else if (k === 'splash') { S.land(3); this.r.send({ k: 'land', v: 0 }) } else if (k === 'glide') S.glide(true)
    }
    m.events.length = 0
  }
  planeAt() { const p = this.m.plane; if (!p) return null; const f = clamp(this.planeT / (p.secs || 34), 0, 1), o = this._pl ||= { x: 0, y: 0, z: 0, yaw: 0 }; o.x = p.x0 + (p.x1 - p.x0) * f; o.z = p.z0 + (p.z1 - p.z0) * f; o.y = p.y; o.yaw = Math.atan2(p.x1 - p.x0, -(p.z1 - p.z0)); return o }
  fly() { const p = this.m.plane; if (!p) return; this.planeT = clamp((p.secs || 34) - this.m.left, 0, p.secs || 34); const a = this.planeAt(); this.duster.visible = true; this.duster.set(a.x, a.y, a.z, a.yaw); this.planeSeen = true }
  spectating() {
    if (this.me.alive !== false) { this.watchState = null; return }
    let p = this.players.get(this.watch); if (this.mates.length && !(p?.mate && p.alive)) p = this.buddy() || p; if (p?.alive) this.watch = p.id // my own squad first
    if (!p?.alive || p.id === this.myId) { p = null; for (const q of this.players.values()) if (q.alive && q.id !== this.myId && (!p || !q.bot && p.bot)) p = q; this.watch = p?.id || null }
    const o = this._ws ||= { id: '', x: 0, y: 0, z: 0 }; if (p) { o.id = p.id; o.x = p.s.x; o.y = p.s.y; o.z = p.s.z } this.watchState = p ? o : null; this.watchName = p?.name || ''
  }
  drawPlayers(dt, extra, alive) {
    const ctx = this.ctx, c = ctx.camera.position, m = this.mover; let made = 0
    for (const p of this.players.values()) {
      const mine = p.id === this.myId, s = p.s
      if (mine) { this.mine = p; s.x = m.pos.x; s.y = m.pos.y; s.z = m.pos.z; s.yaw = m.yaw; s.pitch = m.pitch; s.speed = m.speed; s.vy = m.vel.y; s.flags = m.flags(extra); s.held = this.building ? '' : this.held; p.alive = alive; s.heading = m.heading } else this.settleOther(p, dt)
      s.alive = p.alive; const d = Math.hypot(s.x - c.x, s.y - c.y, s.z - c.z)
      if (!p.av) { if (made || !p.alive || s.y < -500) continue; made++; p.av = new Avatar(ctx, { id: p.id, name: p.name, look: p.look, me: mine, bot: p.bot, color: this.r.color(p.id) }); const g = p.av.group; if (g) g.userData.royale = true }
      p.av.setHeld(s.held); p.av.visible = p.alive && !(s.flags & F.plane) && !(mine && !this.cam.body); p.av.update(dt, s, d); if (p.mate && p.av.tag) p.av.tag.visible = false // the squad marker says it already
    }
    if (this.m.phase !== 'plane' && this.duster.visible) { const p = this.planeAt(); this.planeT = (this.planeT || 0) + dt; if (p) { p.x += Math.sin(p.yaw) * 62 * (this.gone = (this.gone || 0) + dt); p.z -= Math.cos(p.yaw) * 62 * this.gone; this.duster.set(p.x, p.y + this.gone * 3, p.z, p.yaw) } if (this.gone > 14 || !p) { this.duster.visible = false; this.gone = 0 } }
    if (this.bannerT && this.t > this.bannerT) { this.bannerT = 0; this.duster.banner.visible = true }
    this.duster.update(dt); const near = this.duster.visible && this._pl ? Math.hypot(this._pl.x - c.x, this._pl.y - c.y, this._pl.z - c.z) : 1e9; this.sound.plane(clamp(1 - near / 260, 0, 1))
  }
  // ---- the picture for the HUD
  hud(dt, prompt, aim, w, alive) {
    const v = this.v, me = this.me, m = this.mover, W = this.ctx.world; let n = 0; for (const p of this.players.values()) if (p.alive) n++
    const at = alive ? m.pos : this.watchState || m.pos
    v.hp = me.hp; v.shield = me.shield; v.alive = alive; v.phase = this.m.phase; v.lic = me.lic; v.slots = me.slots; v.sel = me.sel; v.ammo = me.ammo; v.mats = me.mats; v.mat = this.mat || 0; v.kills = me.kills; v.left = this.r.match ? n : this.alive ?? n; v.place = me.place; v.use = me.use; v.reload = me.reload > 0 ? me.reload : 0; v.reloadOf = w?.reload || 1; v.building = this.building; v.piece = this.piece || 0
    v.x = at.x; v.z = at.z; v.yaw = m.yaw; v.storm = this.m.mode === 'royale' && this.m.centres.length && this.m.storm >= 0 ? this.storm : null; v.stormLeft = this.storm.left || 0; v.stormMoving = !!this.storm.moving; v.outside = this.outside; v.prompt = prompt; v.aim = aim; v.scope = aim && !!w?.scope; v.mode = this.m.mode; v.view = this.cam.mode
    v.spread = w ? (w.spread * (aim ? .5 : 1) * (1 + clamp(m.speed / 8, 0, 1) * .7) * (m.grounded ? 1 : 1.6) + (w.pellets ? 0 : this.bloom) + (w.scope && !aim ? .045 : 0)) : .01
    this.others.length = 0; for (const p of this.players.values()) if ((this.m.squad > 1 ? p.mate : !p.bot) && p.alive && p.id !== this.myId) { p.map.x = p.s.x; p.map.z = p.s.z; p.map.yaw = p.s.yaw; this.others.push(p.map) } v.others = this.others
    for (let i = this.pings.length - 1; i >= 0; i--) if (this.pings[i].until < this.t) this.pings.splice(i, 1)
    v.pings = this.pings; v.fps = this.ctx.fps; v.ping = this.r.link?.ping || 0; v.range = this.range; v.office = this.office; v.spectate = alive ? null : this.watchName || ''; if (!v.map) Object.assign(v, sharpMap(W)); v.plane = this.m.phase === 'plane' ? this.m.plane : null; v.planeLeft = this.m.left; v.mover = m.mode; v.stands = this.pins; v.drops = this.drops; v.fov = this.ctx.camera.fov; v.phaseLeft = this.m.left; v.color = this.r.color(this.myId); v.solo = !!this.r.solo; v.host = !!this.r.match
    v.back = alive ? 0 : Math.max(0, this.backAt - this.t); v.squad = this.squadView()
    this.ui.update(dt, v)
  }
  // the squad panel and the markers over their heads. The host reads its bots' health from the rules, the others from the wire
  squadView() {
    if (this.m.squad < 2 || this.team < 0) return null
    const o = this._sq ||= { name: '', left: 0, closes: 0, list: [] }, c = this.ctx.camera, p = this._n; o.name = squadName(this.team); o.left = this.sides(); o.closes = this.m.storm < 0 ? this.m.phase === 'over' ? 0 : REDEPLOY : Math.max(0, REDEPLOY - this.m.storm); c.updateMatrixWorld()
    o.list.length = this.mates.length; for (let i = 0; i < this.mates.length; i++) {
      const q = this.mates[i], a = this.r.match?.actors.get(q.id), e = o.list[i] ||= {}, s = q.s, d = Math.hypot(s.x - c.position.x, s.y + 1 - c.position.y, s.z - c.position.z)
      e.name = q.name; e.color = q.map.color; e.hp = a ? a.hp : q.hp; e.shield = a ? a.shield : q.shield; e.alive = q.alive; e.back = q.alive ? 0 : Math.max(0, q.back - this.t); e.dist = d; e.on = q.alive && !(s.flags & F.plane) && s.y > -500 && this.watchState?.id !== q.id
      if (!e.on) continue; p.set(s.x, s.y + 2.25, s.z).applyMatrix4(c.matrixWorldInverse); const back = p.z > -.1; p.applyMatrix4(c.projectionMatrix); let x = p.x, y = p.y; if (back) { x = -x; y = -y } // behind me: show it on the edge I have to turn to
      const k = Math.max(Math.abs(x) / .94, y < 0 ? y / -.58 : y / .86); e.edge = back || k > 1; if (e.edge) { const f = Math.max(k, 1e-3); x /= f; y /= f } e.sx = (x + 1) / 2; e.sy = (1 - y) / 2
    }
    return o
  }
}
