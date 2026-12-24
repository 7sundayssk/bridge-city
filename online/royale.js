// One crew in Bridge City Royale. The match itself runs in the host's game; this only passes things on: messages, poses, snaps, chat, and who is host. No Cloudflare code in here, so it runs in a plain test.
import { cleanChat } from './lobby.js'
import { RV, MAX_HUMANS, cleanPose, cleanText } from '../shared/royale.js'
import { NAME_MAX, cleanLook } from '../shared/online.js'
import { WIRE, Meter, isObj } from '../src/royale/link.js'

// A dropped player keeps their place for GRACE, and a dropped host the seat for HOST_GRACE: a hiccup should not end the match. KEEP: characters held for someone who does not answer.
const GRACE = 22e3, HOST_GRACE = 5e3, SILENT = 90e3, IDLE = 15 * 60e3, KEEP = 2e6
const int = Number.isSafeInteger, body = m => ',' + JSON.stringify(m).slice(1)

export class RoyaleRoom {
  constructor({ name = '', now = Date.now } = {}) { this.name = name; this.now = now; this.players = new Map(); this.waiting = new Set(); this.nextId = 1; this.host = ''; this.late = null; this.snapAt = 0 }
  get count() { let n = 0; for (const p of this.players.values()) if (p.conn) n++; return n }
  get empty() { return !this.players.size && !this.waiting.size }

  connect(conn) { conn.since = this.now(); conn.tries = 0; this.waiting.add(conn); if (this.waiting.size > 32) this.refuse(conn, 'full') }
  refuse(conn, why) { this.waiting.delete(conn); try { conn.send(JSON.stringify({ t: 'bye', why })) } catch { } conn.close(why) }
  raw(p, s) { if (p.conn) try { p.conn.send(s) } catch { } }
  send(p, m) { this.raw(p, JSON.stringify(m)) }
  // Numbered and kept until the player says they have it, so a reconnect loses nothing.
  keep(p, b) { const s = `{"q":${++p.q}${b}`; p.out.push([p.q, s]); p.size += s.length; this.raw(p, s) }
  all(b, but) { for (const p of this.players.values()) if (p !== but) this.keep(p, b) }
  has(p, q) { if (int(q)) while (p.out.length && p.out[0][0] <= q) p.size -= p.out.shift()[1].length }

  message(conn, raw) {
    if (typeof raw !== 'string') return
    const p = conn.player, now = this.now()
    if (p && !(raw.length <= WIRE.frame && p.meter.take(raw.length, now))) {
      if (now - p.floodAt > 10e3) { p.floodAt = now; p.floods = 0 }
      if (++p.floods > 400) { this.send(p, { t: 'bye', why: 'flood' }); this.drop(p) }
      return
    }
    if (!p && !this.waiting.has(conn)) return // already shown the door
    if (!p && (++conn.tries > 5 || raw.length > 4096)) return this.refuse(conn, 'silent')
    let m; try { m = JSON.parse(raw) } catch { return }
    if (!isObj(m)) return
    if (!p) { if (m.t === 'hi') this.hello(conn, m, now); return }
    p.seen = now
    if (m.t === 'p') {
      const s = cleanPose(m.s); if (!s) return
      if (!p.s || Math.hypot(s[0] - p.s[0], s[2] - p.s[2]) > .3) p.active = now
      p.s = s; p.dirty = true
    } else if (m.t === 's') {
      if (p.id !== this.host || !isObj(m.s) || raw.length > WIRE.snap + 200) return
      const s = JSON.stringify({ t: 's', s: m.s })
      if (now - this.snapAt < 50) this.late = s; else this.shoot(s, now)
    } else if (m.t === 'm' || m.t === 'chat') {
      if (!int(m.q) || m.q <= p.in) return
      p.in = m.q; p.active = now
      if (m.t === 'chat') this.chat(p, m.text, now); else this.relay(p, m)
    } else if (m.t === 'a') this.has(p, m.q)
    else if (m.t === 'ping') { if (Number.isFinite(m.n)) this.send(p, { t: 'pong', n: m.n, now }) }
    else if (m.t === 'leave') this.drop(p)
  }
  shoot(s, now) { this.snapAt = now; this.late = null; for (const q of this.players.values()) if (q.id !== this.host) this.raw(q, s) }
  // Pieces go on as they come; the reader puts them together. The sender's name is ours, never theirs.
  relay(p, m) {
    let b
    if (Array.isArray(m.b)) { if (!m.b.length || m.b.length > WIRE.batch || !m.b.every(isObj)) return; b = body({ t: 'm', f: p.id, b: m.b }) }
    else {
      const [i, n] = Array.isArray(m.x) ? m.x : []
      if (!int(i) || !int(n) || i < 0 || i >= n || n > WIRE.pieces || typeof m.d !== 'string' || m.d.length > WIRE.piece) return
      b = body({ t: 'm', f: p.id, x: [i, n], d: m.d })
    }
    if (m.to === 'all') return this.all(b, p)
    const q = typeof m.to === 'string' && this.players.get(m.to); if (q && q !== p) this.keep(q, b)
  }
  chat(p, raw, now) {
    const text = cleanChat(raw)
    if (!text) return
    p.words = p.words.filter(t => now - t < 10e3)
    if (p.words.length >= 5 || now - (p.words.at(-1) ?? -1e9) < 400) return this.send(p, { t: 'note', text: 'Slow down a little' })
    p.words.push(now); this.all(body({ t: 'chat', id: p.id, text }))
  }

  look(l) { l = cleanLook(l); l.kid = false; if (cleanChat(l.topText, 16) !== l.topText) l.topText = ''; return l }
  card(p) { return { id: p.id, name: p.name, look: p.look, s: p.s } }
  hello(conn, m, now) {
    if (m.v !== RV) return this.refuse(conn, 'version')
    const key = typeof m.key === 'string' && m.key.length >= 16 && m.key.length <= 64 ? m.key : null
    let p = key && [...this.players.values()].find(q => q.key === key), back = !!p
    if (back) { if (p.conn) { const old = p.conn; old.player = null; p.conn = null; try { old.send('{"t":"bye","why":"elsewhere"}') } catch { } old.close('elsewhere') } this.has(p, m.got) }
    else {
      if (m.back) return this.refuse(conn, 'gone') // they were somebody here, but we no longer know them
      if (this.players.size >= MAX_HUMANS) return this.refuse(conn, 'full')
      const n = this.nextId++; let name = typeof m.name === 'string' ? cleanText(m.name, NAME_MAX) : ''
      if (!name || cleanChat(name, NAME_MAX) !== name) name = 'Player ' + n
      const taken = n => [...this.players.values()].some(q => q.name.toLowerCase() === n.toLowerCase())
      for (let i = 2, base = name; taken(name); i++) name = base.slice(0, NAME_MAX - 3) + ' ' + i
      p = { id: 'p' + n, key, name, look: this.look(m.look), s: null, dirty: false, q: 0, out: [], size: 0, in: 0, told: 0, toldAt: 0, words: [], meter: new Meter(), floods: 0, floodAt: 0 }
      this.players.set(p.id, p)
    }
    this.waiting.delete(conn); conn.player = p; p.conn = conn; p.seen = p.active = now; p.gone = 0
    if (!this.players.has(this.host)) { this.host = p.id; p.meter.role('host') }
    this.send(p, { t: 'hi', id: p.id, name: p.name, code: this.name, host: this.host, now, back, got: p.in, players: [...this.players.values()].map(q => this.card(q)) })
    if (back) for (const f of p.out) this.raw(p, f[1]); else this.all(body({ t: 'join', p: this.card(p) }), p)
  }
  disconnect(conn) { this.waiting.delete(conn); const p = conn.player; if (p && p.conn === conn) { p.conn = null; p.gone = this.now() } }
  drop(p) {
    if (!this.players.delete(p.id)) return
    if (p.conn) { p.conn.player = null; p.conn.close('left'); p.conn = null }
    this.all(body({ t: 'left', id: p.id })); this.elect(this.now())
  }
  // The host keeps the seat until they leave; then it goes to whoever has been here longest and is connected.
  elect(now) {
    const h = this.players.get(this.host)
    if (h && (h.conn || now - h.gone < HOST_GRACE)) return
    for (const p of this.players.values()) if (p.conn) { h?.meter.role('guest'); this.host = p.id; this.late = null; p.meter.role('host'); return this.all(body({ t: 'host', id: p.id })) }
  }

  tick() {
    const now = this.now(), moved = []
    for (const p of [...this.players.values()]) {
      if (p.size > KEEP) { this.send(p, { t: 'bye', why: 'slow' }); this.drop(p); continue }
      if (!p.conn) { if (now - p.gone > GRACE) this.drop(p); continue }
      if (now - p.seen > SILENT) { const c = p.conn; this.disconnect(c); c.close('silent'); continue }
      if (now - p.active > IDLE) { this.send(p, { t: 'bye', why: 'idle' }); this.drop(p); continue }
      if (p.told !== p.in && now - p.toldAt > 400) { p.told = p.in; p.toldAt = now; this.send(p, { t: 'a', q: p.in }) }
      if (p.dirty) { p.dirty = false; moved.push([p.id, ...p.s]) }
    }
    for (const c of this.waiting) if (now - c.since > 10e3) this.refuse(c, 'silent')
    this.elect(now)
    if (this.late) this.shoot(this.late, now)
    if (moved.length) { const s = JSON.stringify({ t: 'p', n: now, p: moved }); for (const p of this.players.values()) this.raw(p, s) }
  }
}
