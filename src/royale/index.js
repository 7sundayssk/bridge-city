// Bridge City Royale: the way in and out, the lobby, and the wire between players. The game itself is in play.js, the rules in match.js.
// One player's game is the host: it runs the Match (rules and bots). Everybody, the host too, talks to it with the messages in docs/ROYALE.md.
import { SQUAD } from '../../shared/royale-squads.js'
import { FILL, newCode, CODE, cleanText } from '../../shared/royale.js'
import { cleanLook, COLORS } from '../../shared/online.js'
import { Arena } from './arena.js'
import { ParkedCars } from './cars.js'
import { Match } from './match.js'
import { brain, BOT_NAMES, botLook } from './bots.js'
import { createLink, canRoom, canLobby } from './link.js'
import { UI } from './ui.js'
import { Play } from './play.js'

const HOUR = 15.4 // a bright afternoon: everybody can see everybody
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} } }
const KEY = 'bridge.city.royale'

export class Royale {
  constructor(ctx) {
    this.ctx = ctx; this.active = false; this.link = null; this.match = null; this.play = null; this.ui = null; this.t = 0
    this.saved = { name: '', view: 'third', sensitivity: 1, volume: .8, ...store.get(KEY) }
    this.lobby = null; this.focus = { x: 0, y: 0, z: 0 }; this.onExit = null; this.out = new Map(); this.flushT = 0; this.waiting = false
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => this.background(document.hidden))
  }
  // ---- in and out
  open(look, { onExit, code } = {}) {
    if (this.active) return
    const ctx = this.ctx; this.active = true; this.onExit = onExit // menuOpen: the city's own keys, mouse and sound keep still
    // Everybody in this mode is an adult: instead of a kid character you get a grown-up of your own, the same one every time
    const l = cleanLook(look || {}); if (l.kid && !this.saved.look) this.keep('look', botLook()); this.look = cleanLook(l.kid ? this.saved.look : { ...l, height: Math.max(1.7, l.height) }); this.look.kid = false
    this.name = cleanText(this.saved.name || (look?.kid ? '' : look?.name) || '', 20)
    ctx.menuOpen = true; ctx.input?.setBlocked?.(true); ctx.audio?.radio?.stop?.(); this.volume0 = ctx.audio?.volume; if (ctx.audio) ctx.audio.volume = 0
    this.hour0 = ctx.hour; ctx.world.setTime(HOUR); this.hide()
    if (ctx.hud?.root) { this.hud0 = ctx.hud.root.hidden; ctx.hud.root.hidden = true }
    if (!this.ui) {
      this.cars = new ParkedCars(ctx); this.ui = new UI(document.body); this.events()
      this.play = new Play(ctx, this); this.ui.settings(this.saved); ctx.engine.warmed = false // every new shader compiles once, now, not in the first fight
    }
    this.ui.show(false); this.play.reset(); this.openLobby(code)
  }
  close() {
    if (!this.active) return
    const ctx = this.ctx; this.disconnect(); this.play.stop(); this.ui.lobby(null); this.ui.end(null); this.ui.show(false); this.active = false
    for (const [o, y] of this.hidden || []) if (y === null) o.visible = true; else o.position.y = y
    this.hidden = null; ctx.world.setTime(this.hour0); if (ctx.audio) ctx.audio.volume = this.volume0
    if (ctx.hud?.root) ctx.hud.root.hidden = this.hud0
    ctx.camera.fov = 58; ctx.camera.updateProjectionMatrix(); ctx.followCam.started = false; ctx.menuOpen = false; ctx.input?.setBlocked?.(false)
    ctx.settle?.(ctx.player.pos.x, ctx.player.pos.z); this.onExit?.()
  }
  // The city's own people, traffic, animals, jobs and markers step out. Buildings, trees, parked cars, sky and lamps stay.
  hide() {
    const { scene, vis } = this.ctx, keep = new Set([...vis.objs, vis.lights?.group, vis.fx?.group, vis.sky?.dome, this.ctx.camera, this.ctx.traffic.curb?.g, this.ctx.school?.group, this.ctx.home?.house?.city]), mine = this.play?.root
    this.hidden = []
    for (const o of scene.children) {
      if (keep.has(o) || o === mine || !o.visible || o.isLight || /^(sky|curb|city glow|ramp|school|landmarks|kit|fx|flora|trees|floods)$/.test(o.name) || o.userData?.royale) continue
      let lamp = false; o.traverse(q => { if (q.isLight) lamp = true }) // switching a lamp off would rebuild every shader: sink it instead
      if (lamp) { this.hidden.push([o, o.position.y]); o.position.y -= 900 } else { this.hidden.push([o, null]); o.visible = false }
    }
  }
  // ---- lobby
  async openLobby(code) {
    this.lobby = { canRoom: false, canLobby: false, code: '', name: this.name, mode: this.lobby?.mode || 'royale', players: [], status: '', phase: 'pick', left: 0, invite: '', checking: true }
    const L = this.lobby, here = () => this.active && this.lobby === L; this.ui.lobby(L)
    // the city is still loading, or claude.ai is slow to answer: ask a few times before giving up on friends
    let room = false, lob = false; for (let i = 0; i < 6 && !room && !lob; i++) { if (i) await new Promise(f => setTimeout(f, 1500 * i)); if (!here() || this.link) return; [room, lob] = await Promise.all([canRoom().catch(() => false), canLobby().catch(() => false)]) }
    if (!here()) return
    L.checking = false; L.canRoom = room; L.canLobby = lob; this.net = lob ? 'lobby' : room ? 'room' : ''
    if (this.link || this.connecting) return // already playing
    if (code && CODE.test(code) && this.net) { this.lobby.code = code; if (this.name) return this.connect({ kind: this.net, code, name: this.name, mode: 'royale' }) }
    this.ui.lobby(this.lobby)
  }
  events() {
    const u = this.ui
    u.on('play', o => this.connect(o)); u.on('start', () => this.start()); u.on('leave', () => this.leave())
    u.on('chat', t => { t = cleanText(t, 140); if (t && this.link) this.link.chat(t); else if (t) u.chat(this.name || 'You', t, 'chat', '#f3b94f') })
    u.on('swap', (a, b) => this.send({ k: 'swap', a, b })); u.on('drop', i => this.send({ k: 'drop', i })); u.on('select', i => this.play.select(i))
    u.on('react', e => this.play.react(e)); u.on('ping', (x, z) => this.send({ k: 'mark', x: Math.round(x), z: Math.round(z) }))
    u.on('setting', (n, v) => { this.keep(n, v); this.play.setting(n, v) })
    u.on('closed', () => this.play.panelClosed())
    addEventListener('pointerdown', () => { if (this.active) this.play.sound.start() }, true)
  }
  keep(n, v) { this.saved[n] = v; store.set(KEY, this.saved) }
  async connect({ mode = 'royale', kind, code, name }) {
    if (this.connecting) return
    this.connecting = true; this.disconnect(); this.play.sound.start()
    this.name = cleanText(name, 20) || 'Player'; this.saved.name = this.name; store.set(KEY, this.saved)
    const L = this.lobby ||= {}; Object.assign(L, { name: this.name, mode, status: kind === 'solo' ? '' : 'Connecting…', phase: 'joining', code: kind === 'solo' ? '' : code || newCode() }); this.ui.lobby(L)
    try {
      // people on another round of the game with a different mode simply join what the host runs
      const link = await createLink({ kind, code: L.code, name: this.name, look: this.look })
      if (!this.active) return link.close()
      this.link = link; this.solo = kind === 'solo'
      link.on('msg', (from, m) => { if (this.match) this.fromPlayer(from, m); else if (from === link.host) this.apply(m) })
      link.on('pose', (from, p) => { this.match?.pose(from, p); this.play.pose(from, p) })
      link.on('snap', s => { if (!this.match) this.play.snap(s) })
      link.on('chat', (from, t) => { const p = link.peers.get(from); u.chat(cleanText(p?.name, 20) || 'Somebody', cleanText(t, 140), 'chat', this.color(from)); if (from !== link.me) this.play.sound.tick() }); const u = this.ui
      link.on('join', p => { if (this.match) { this.flush(); this.match.join(p.id, { name: p.name, look: p.look }); for (const m of this.match.full(p.id)) link.send(p.id, m) } this.people(); u.feed([{ text: `${cleanText(p.name, 20)} joined the crew` }]) })
      link.on('leave', id => { this.match?.leave(id); this.people() })
      link.on('host', id => { if (id === link.me && !this.match) this.hostNew(true); this.people() })
      link.on('closed', why => { if (this.link !== link) return; this.disconnect(); this.play.reset(); this.play.stop(); this.ui.end(null); this.ui.show(false); this.openLobby().then(() => { if (this.lobby && !this.link) { this.lobby.status = cleanText(why, 120) || 'The connection closed.'; this.ui.lobby(this.lobby) } }) })
      L.phase = 'wait'; L.status = this.solo ? '' : 'Give your friends the code. Press Start when everybody is in.'
      L.invite = kind === 'lobby' ? `${location.origin}${location.pathname}?royale=${L.code}` : ''
      if (link.host === link.me) this.hostNew(false)
      this.people(); if (this.solo) this.start()
    } catch (e) { console.warn('royale link', e?.message || e); if (this.active) { L.phase = 'pick'; L.status = cleanText(e?.message, 120) || 'Could not connect. Try again, or play with bots.'; this.ui.lobby(L) } } finally { this.connecting = false }
  }
  // I run the rules now. After the old host left, that means a fresh round for everybody.
  hostNew(takeover) {
    const link = this.link, y = this.play.m, mode = takeover && y.seed ? y.squad > 1 ? 'squads' : y.mode : this.lobby?.mode || 'royale'; this.waiting = !this.solo && !takeover
    this.match = new Match({ arena: this.hostArena ||= new Arena(this.ctx.world, this.cars), seed: Math.random() * 2 ** 31 | 0, mode: mode === 'roam' ? 'roam' : 'royale', squad: mode === 'squads' ? SQUAD.size : 1, fill: FILL, solo: !!this.solo, names: BOT_NAMES, botLook, brains: (m, a, skill) => brain(m, a, skill) })
    const seat = p => this.match.join(p.id, { name: p.name, look: p.look }); seat(link.peers.get(link.me)); for (const p of link.peers.values()) if (p.id !== link.me) seat(p) // the first one in may press Start
    for (const p of link.peers.values()) for (const m of this.match.full(p.id)) if (p.id === link.me) this.apply(m); else link.send(p.id, m)
    if (takeover) { this.ui.toast('The host left', 'You run the game now. A new round is starting.', 'info'); this.send({ k: 'start' }) }
  }
  start() { if (!this.match) return; this.waiting = false; this.send({ k: 'start' }) }
  leave() { if (this.link || this.play.on) { this.disconnect(); this.play.reset(); this.play.stop(); this.ui.end(null); this.ui.show(false); this.openLobby() } else this.close() }
  disconnect() { const l = this.link; this.link = null; this.match = null; this.out.clear(); this.waiting = false; try { l?.close() } catch {} }
  color(id) { let i = 0; for (const c of String(id)) i = i * 31 + c.charCodeAt(0) >>> 0; const n = this.link ? [...this.link.peers.keys()].sort().indexOf(id) : -1; return COLORS[(n < 0 ? i : n) % COLORS.length] }
  people() { const l = this.link, L = this.lobby; if (!l || !L) return; L.players = [...l.peers.values()].map(p => ({ name: cleanText(p.name, 20), color: this.color(p.id), me: p.id === l.me, host: p.id === l.host })); if (!this.play.on) this.ui.lobby(L) }
  // ---- messages. Reliable ones travel in small bundles, 15 times a second.
  send(m) { if (!this.link) return; if (this.match) { if (m.k === 'mark') this.mark(this.link.me, m); else this.match.handle(this.link.me, m) } else this.queue(this.link.host, m) }
  queue(to, m) { let q = this.out.get(to); if (!q) this.out.set(to, q = []); q.push(m) }
  flush() { for (const [to, q] of this.out) { for (let i = 0; i < q.length;) { const part = []; let n = 0; while (i < q.length && (n += JSON.stringify(q[i]).length) < 3600 || !part.length) part.push(q[i++]); this.link?.send(to, part.length > 1 ? { k: '+', l: part } : part[0]) } q.length = 0 } }
  fromPlayer(from, m) { if (m?.k === '+' && Array.isArray(m.l)) { for (const q of m.l.slice(0, 60)) if (q?.k !== '+') this.guard(from, q) } else this.guard(from, m) }
  guard(from, m) { try { if (m?.k === 'start') return; if (m?.k === 'mark') return this.mark(from, m); this.match.handle(from, m) } catch (e) { console.warn('royale msg', m?.k, e.message) } } // only the host starts a round
  // a spot on the map, for the crew
  mark(by, m) { if (!Number.isFinite(m.x) || !Number.isFinite(m.z)) return; const o = { k: 'mark', by, x: Math.round(m.x), z: Math.round(m.z) }; this.apply(o); if (this.link.peers.size > 1) this.queue('all', o) }
  apply(m) { if (!m || typeof m !== 'object') return; if (m.k === '+' && Array.isArray(m.l)) { for (const q of m.l) if (q?.k !== '+') this.apply(q); return } try { this.play.apply(m) } catch (e) { console.error('royale', m.k, e) } }
  runHost(dt) {
    const M = this.match, l = this.link; if (!M || !l) return
    if (!this.waiting) M.step(dt)
    for (const [to, m] of M.drain()) if (to === 'all') { this.apply(m); if (l.peers.size > 1) this.queue('all', m) } else if (to === l.me) this.apply(m); else if (l.peers.has(to)) this.queue(to, m)
    if (l.peers.size > 1 && (this.snapT = (this.snapT || 0) - dt) <= 0) { this.snapT = .1; l.snap(M.snap()) }
  }
  // A hidden page gets no frames. The host keeps the round alive for the others with a slow clock.
  background(hidden) {
    clearInterval(this.bg); if (!hidden || !this.active) return; let last = performance.now()
    this.bg = setInterval(() => { const now = performance.now(); let d = Math.min(2, (now - last) / 1000); last = now; if (!this.match || !this.link || this.link.peers.size < 2) return; for (; d > 0; d -= .05) this.runHost(Math.min(.05, d)); this.flush() }, 100)
  }
  // ---- every frame, in place of the city's own update
  tick(dt) {
    this.t += dt; this.runHost(dt)
    if ((this.flushT -= dt) <= 0) { this.flushT = .066; this.flush() }
    if (this.play.on) this.play.update(dt, this.focus)
    else { // the lobby: a slow turn above downtown
      const c = this.ctx.camera, a = this.t * .035 + 2.2; c.position.set(150 + Math.sin(a) * 330, 96 + Math.sin(a * 2.3) * 14, 380 - Math.cos(a) * 330); c.lookAt(120, 14, 380); if (Math.abs(c.fov - 52) > .1) { c.fov = 52; c.updateProjectionMatrix() }
      this.focus.x = c.position.x; this.focus.y = c.position.y; this.focus.z = c.position.z
      if (this.play.m.phase === 'warmup' && this.lobby && !this.waiting && this.link) { const s = Math.ceil(this.play.m.left); if (s !== this.lobby.left) { this.lobby.left = s; this.lobby.phase = 'soon'; this.ui.lobby(this.lobby) } }
    }
    this.cars.draw(this.focus, this.ctx.camera, dt)
  }
}
