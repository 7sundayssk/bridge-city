// How players reach each other. One interface, three roads: 'solo' (in memory), 'lobby' (our own server, online/royale.js) and 'room' (the claude.ai page's live room).
// send(me, msg) and chat() come back to you; send('all'), pose() and snap() only go to the others. Everything is delivered later, never inside the call, and as a copy.
import { RV, MAX_HUMANS, CODE, cleanPose, cleanText, newCode } from '../../shared/royale.js'
import { cleanLook, NAME_MAX, CHAT_MAX } from '../../shared/online.js'

// ---- the lobby wire, shared with online/royale.js. guest / host: frames and characters a second, and how much may come at once.
export const WIRE = { max: 61440, piece: 8000, pieces: 16, frame: 20000, batch: 400, snap: 3000,
  guest: { frames: 80, burst: 240, bytes: 48e3, room: 24e4 }, host: { frames: 800, burst: 4000, bytes: 15e5, room: 6e6 } }
export class Meter { // a leaky budget. The client keeps to a smaller share of it than the server allows, so an honest player is never cut.
  constructor(share = 1) { this.share = share; this.at = null; this.role('guest') }
  role(r) { if (r === this.is) return; this.is = r; const w = this.w = WIRE[r]; this.f = w.burst * this.share; this.b = w.room * this.share }
  take(n, now) {
    const { w, share } = this, dt = Math.max(0, now - (this.at ?? now)) / 1000; this.at = now
    this.f = Math.min(w.burst * share, this.f + dt * w.frames * share); this.b = Math.min(w.room * share, this.b + dt * w.bytes * share)
    if (this.f < 1 || this.b < n) return false
    this.f--; this.b -= n; return true
  }
}
const PRIVATE = /(?:https?:\/\/|www\.)\S+|\S+@\S+\.\S+|\b[\w-]+\.(?:com|ca|net|org|gg|io|me|co|xyz|app|dev|link|tv)\b\S*|(?:\+?\d[\s().-]*){7,}/gi // as in online/lobby.js, which brings a word list too heavy for the page
export const cleanLine = (s, max = CHAT_MAX) => cleanText(s, max).replace(PRIVATE, '***')
export const isObj = m => !!m && typeof m === 'object' && !Array.isArray(m)
const J = JSON.stringify, int = Number.isSafeInteger, copy = o => JSON.parse(J(o)), enc = new TextEncoder(), size = s => enc.encode(s).length, ms = () => performance.now()
const adult = l => ({ ...cleanLook(l), kid: false }) // players in this mode are always grown up
const tidyName = (n, or = 'Player') => { n = typeof n === 'string' ? cleanText(n, NAME_MAX) : ''; return n && cleanLine(n, NAME_MAX) === n ? n : or }
const unique = (base, taken) => { let n = base; for (let i = 2; taken.has(n.toLowerCase()); i++) n = base.slice(0, NAME_MAX - 3) + ' ' + i; return n }
const LOST = 'Lost the crew. Check your connection and join again with the code.'
const WHY = { full: 'That crew is full. 16 is the most.', version: 'The game was updated. Reload the page.', elsewhere: 'You joined from another tab.', idle: 'You were away for 15 minutes, so you left the crew.',
  gone: 'The crew ended while you were away. Join again with the code.', flood: 'Your game sent too much at once, so it was let go. Join again with the code.', slow: LOST }

class Link {
  constructor(kind, code) { this.kind = kind; this.code = code; this.me = this.host = ''; this.peers = new Map(); this.ping = 0; this.done = false; this.fns = {}; this.held = []; this.loop = [] }
  now() { return ms() }
  // Events that come before the first listener wait for it. Returns a function that stops listening.
  on(ev, fn) {
    (this.fns[ev] ??= []).push(fn)
    if (this.held && !this.waking) { this.waking = true; queueMicrotask(() => { const h = this.held; this.held = null; for (const a of h) this.emit(...a) }) }
    return () => { this.fns[ev] = this.fns[ev].filter(f => f !== fn) }
  }
  emit(ev, ...a) {
    if (this.done && ev !== 'closed') return
    if (this.held) { if (this.held.length < 2000) this.held.push([ev, ...a]); return }
    for (const f of this.fns[ev] ?? []) try { f(...a) } catch (e) { console.error(e) } // a mistake in the game must not lose the connection's place
  }
  local(...ev) { this.loop.push(ev); if (this.loop.length === 1) queueMicrotask(() => { const l = this.loop; this.loop = []; for (const a of l) this.emit(...a) }) }
  send(to, msg) {
    if (this.done || !isObj(msg)) return false
    const text = J(msg)
    if (to === this.me) { this.local('msg', this.me, JSON.parse(text)); return true }
    if (to !== 'all' && !this.peers.has(to)) return false
    if (this.peers.size < 2) return true
    if (text.length > WIRE.max || size(text) > WIRE.max) { console.warn('royale link: message over 60 KB', msg.k); return false }
    this.out(to, text); return true
  }
  chat(text) { text = cleanLine(text); if (text && !this.done) this.say(text) }
  say(text) { this.local('chat', this.me, text) }
  out() { } pose() { } snap() { } stop() { }
  shut(why) { if (this.done) return; const stop = () => this.close(); this.emit('closed', why); stop() }
  close() { if (this.done) return; this.done = true; this.stop() }
}

class Solo extends Link {
  constructor(name, look) { super('solo', ''); this.me = this.host = 'p1'; this.peers.set('p1', { id: 'p1', name: tidyName(name), look: adult(look) }) }
}

// ---- lobby: a socket to online/royale.js. Reliable frames are numbered both ways and kept until acknowledged, so a dropped connection loses nothing.
class Lobby extends Link {
  constructor(code, name, look) {
    super('lobby', code); this.name = name; this.look = adult(look); this.key = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('')
    this.batch = []; this.wait = []; this.sent = []; this.q = this.got = this.acked = 0; this.parts = new Map(); this.meter = new Meter(.8); this.off = null; this.up = false; this.tries = 0
  }
  now() { return ms() + (this.off ?? 0) }
  start() {
    return new Promise((yes, no) => {
      this.settle = { yes, no }; this.beat = setInterval(() => this.tick(), 200)
      this.patience = setTimeout(() => this.fail('Can’t reach the crew. Check your connection and try again.'), 9000); this.open()
    })
  }
  fail(text) { const s = this.settle; this.settle = null; clearTimeout(this.patience); if (s) { this.close(); s.no(Error(text)) } else this.shut(text) }
  open() {
    if (this.done) return
    const url = new URL('/ws', location.href); url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'; url.searchParams.set('royale', this.code)
    const ws = this.ws = new WebSocket(url)
    this.heard = ms(); this.pinged = 0
    ws.onopen = () => ws === this.ws && ws.send(J({ t: 'hi', v: RV, name: this.name, look: this.look, key: this.key, got: this.got, back: !!this.me }))
    ws.onmessage = e => { if (ws !== this.ws || typeof e.data !== 'string') return; this.heard = ms(); let m; try { m = JSON.parse(e.data) } catch { return } if (isObj(m)) this.receive(m) }
    ws.onclose = ws.onerror = () => ws === this.ws && this.lost()
  }
  lost() {
    const ws = this.ws; this.ws = null; this.up = false; try { ws?.close() } catch { }
    if (this.done) return
    if (this.settle) return this.fail('Can’t reach the crew. Check your connection and try again.')
    this.since ??= ms()
    if (ms() - this.since > 20e3) return this.shut(LOST)
    this.retry = setTimeout(() => this.open(), Math.min(3000, 250 * 1.6 ** this.tries++))
  }
  tick() {
    const t = ms()
    if (this.since != null && t - this.since > 20e3) return this.shut(LOST)
    if (!this.up) { if (this.ws && !this.settle && t - this.heard > 6000) this.lost(); return }
    if (this.pinged && t - this.pinged > 8000 && this.heard < this.pinged) return this.lost() // half-open: the other end is gone but nobody told us
    if (this.got !== this.acked) { this.acked = this.got; this.raw(`{"t":"a","q":${this.got}}`) }
    if (!this.pinged || this.heard >= this.pinged && t - this.pinged > 5000) { this.pinged = t; this.raw(J({ t: 'ping', n: t })) }
    this.pump()
  }
  raw(s) { if (this.up && this.ws?.readyState === 1) { this.ws.send(s); return true } return false }
  frame(body) { this.wait.push([++this.q, `{"q":${this.q}${body}`]); if (this.wait.length + this.sent.length > 2e4) this.shut(LOST) }
  pump() { while (this.up && this.wait.length && this.meter.take(this.wait[0][1].length, ms())) { const f = this.wait.shift(); this.sent.push(f); this.raw(f[1]) } }
  out(to, text) { this.batch.push([to, text]); if (this.batch.length === 1) queueMicrotask(() => { this.pack(); this.pump() }) }
  pack() { // one frame per run of messages to the same place; a long message is cut in pieces so poses fit in between
    const b = this.batch; this.batch = []
    for (let i = 0; i < b.length;) {
      const [to, text] = b[i++], head = `,"t":"m","to":${J(to)}`
      if (text.length > WIRE.piece) { const n = Math.ceil(text.length / WIRE.piece); for (let k = 0; k < n; k++) this.frame(`${head},"x":[${k},${n}],"d":${J(text.slice(k * WIRE.piece, (k + 1) * WIRE.piece))}}`); continue }
      let body = text, n = 1
      while (i < b.length && b[i][0] === to && n < WIRE.batch && body.length + b[i][1].length < WIRE.piece) { body += ',' + b[i++][1]; n++ }
      this.frame(`${head},"b":[${body}]}`)
    }
  }
  say(text) { this.pack(); this.frame(`,"t":"chat","text":${J(text)}}`); this.pump() }
  pose(arr) { const p = cleanPose(arr), s = p && J(p); if (s && s !== this.posed && this.raw(`{"t":"p","s":${s}}`)) this.posed = s }
  snap(o) { if (this.host !== this.me || !isObj(o)) return; const s = J(o); if (size(s) <= WIRE.snap) this.raw(`{"t":"s","s":${s}}`); else console.warn('royale link: snap over 3 KB', s.length) }
  peer(p) { const o = { id: String(p.id), name: tidyName(p.name), look: adult(p.look) }; this.peers.set(o.id, o); return o }
  lead(id) { this.meter.role(id === this.me ? 'host' : 'guest'); if (id !== this.host) { this.host = id; return true } }
  receive(m) {
    if (int(m.q) && m.t !== 'a') { if (m.q <= this.got) return; this.got = m.q }
    switch (m.t) {
      case 'hi': {
        this.off = m.now - ms(); this.since = null; this.tries = 0; this.posed = ''; this.up = true
        this.wait = [...this.sent.filter(f => f[0] > m.got), ...this.wait]; this.sent = []
        if (m.back) { if (this.lead(m.host)) this.emit('host', m.host); this.acked = -1; return this.pump() }
        this.me = m.id; for (const p of m.players) this.peer(p); this.lead(m.host)
        for (const p of m.players) if (p.s && p.id !== this.me) this.posed1(p.id, p.s)
        clearTimeout(this.patience); const s = this.settle; this.settle = null; s?.yes(this); break
      }
      case 'join': this.emit('join', this.peer(m.p)); break
      case 'left': this.parts.delete(m.id); if (this.peers.delete(m.id)) this.emit('leave', m.id); break
      case 'host': if (this.lead(m.id)) this.emit('host', m.id); break
      case 'm': if (this.peers.has(m.f)) this.take(m); break
      case 'p': if (Array.isArray(m.p)) for (const [id, ...s] of m.p) if (id !== this.me && this.peers.has(id)) this.posed1(id, s); break
      case 's': if (this.host !== this.me && isObj(m.s)) this.emit('snap', m.s); break
      case 'chat': this.emit('chat', m.id, cleanText(m.text, CHAT_MAX)); break
      case 'note': this.emit('note', cleanText(m.text, 120)); break
      case 'a': while (this.sent.length && this.sent[0][0] <= m.q) this.sent.shift(); break
      case 'pong': { const t = ms(), off = m.now - (m.n + t) / 2; this.ping = t - m.n; this.off += (off - this.off) * .2; break }
      case 'bye': this.fail(WHY[m.why] ?? 'You left the crew.')
    }
  }
  posed1(id, s) { s = cleanPose(s); if (s) this.emit('pose', id, s) }
  take(m) {
    if (Array.isArray(m.b)) { this.parts.delete(m.f); for (const o of m.b) if (isObj(o)) this.emit('msg', m.f, o); return }
    const [i, n] = m.x ?? [], P = i === 0 ? { n, list: [] } : this.parts.get(m.f)
    if (typeof m.d !== 'string' || !P || P.n !== n || P.list.length !== i) return this.parts.delete(m.f)
    P.list.push(m.d); this.parts.set(m.f, P)
    if (i < n - 1) return
    this.parts.delete(m.f); let o; try { o = JSON.parse(P.list.join('')) } catch { return }
    if (isObj(o)) this.emit('msg', m.f, o)
  }
  stop() { clearInterval(this.beat); clearTimeout(this.retry); clearTimeout(this.patience); const ws = this.ws; this.ws = null; if (ws) try { if (ws.readyState === 1) ws.send('{"t":"leave"}'); ws.close() } catch { } }
}

// ---- room: the live room of a claude.ai page. All a viewer has there is "presence": one object of 4 KB that others see the latest value of, now and then.
// On top of it: p pose · s [number, snap] · n name · l look · j joined at (the earliest is host) · v version, and a reliable stream made of
//   o  the outbox: chunks [seq, to, [messages]] or [seq, to, i, n, piece], oldest first. to: 0 everybody, an id, or a list of ids
//   a  {id: the last chunk of theirs that was for me and that I have}     w  {id: the first seq meant for you} until they answer
// A chunk stays in the outbox until everyone it is for has it, so whatever is missing below the newest one shown was not for you: a reader just takes what is new.
const LIMIT = 3900, OUT = 2400, PLAIN = 600, PIECE = 900, GAP = 33, STUCK = 8000, MISSING = 1200
const LOOK = Object.keys(cleanLook()).filter(k => k !== 'kid')
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s) }
async function pipe(u, stream, max) {
  const w = stream.writable.getWriter(), r = stream.readable.getReader(), list = []; let n = 0
  w.write(u).catch(() => { }); w.close().catch(() => { })
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > max) { r.cancel().catch(() => { }); throw Error('too big') } list.push(value) }
  const o = new Uint8Array(n); n = 0; for (const v of list) { o.set(v, n); n += v.length } return o
}
async function squeeze(text) { const u = enc.encode(text); try { return 'z' + b64(await pipe(u, new CompressionStream('deflate-raw'), 1e6)) } catch { return 'b' + b64(u) } }
async function unsqueeze(s) { let u = Uint8Array.from(atob(s.slice(1)), c => c.charCodeAt(0)); if (s[0] === 'z') u = await pipe(u, new DecompressionStream('deflate-raw'), 131072); return JSON.parse(new TextDecoder().decode(u)) }
// One stay of one open page = one id. Coming back to the same crew is a new stay, so old numbers can never be mistaken for new ones.
export function idOf(peer, j) { let a = 0xdeadbeef, b = 0x41c6ce57; for (const c of peer + '/' + j) { const k = c.codePointAt(0); a = Math.imul(a ^ k, 2654435761); b = Math.imul(b ^ k, 1597334677) } a = Math.imul(a ^ a >>> 16, 2246822507) ^ b >>> 13; b = Math.imul(b ^ b >>> 16, 3266489909) ^ a >>> 11; return 'r' + ((b >>> 0) * 4096 + (a >>> 20)).toString(36).padStart(6, '0').slice(-6) }
const older = (a, b) => a.j - b.j || (a.peer < b.peer ? -1 : 1)

class Room extends Link {
  constructor(code, r) {
    super('room', code); this.r = r; this.recs = new Map(); this.byPeer = new Map(); this.queue = []; this.win = []; this.seq = this.epoch = this.clock = this.snapN = this.j = 0
    this.pub = {}; this.fix = {}; this.poseText = this.snapText = ''; this.online = true; this.list = []; this.last = this.beatAt = ms(); this.coding = false
  }
  async start(name, look) {
    const { r } = this, end = () => this.shut(LOST), begun = ms()
    this.beat = setInterval(() => this.tick(), 100)
    r.onPeers(c => this.heard(c?.peers), end); r.onConnection?.(v => this.line(v !== false), end); this.push({ v: RV })
    // Look round first: whoever comes later must have the later j, whatever the clocks of the two machines say.
    const mine = l => l.find(p => p?.sameTab && p.kind !== 'agent')
    for (;;) {
      if (!mine(this.list)) try { const l = r.peers?.(); if (Array.isArray(l) && mine(l)) this.list = l } catch { }
      if (this.done || ms() - begun > 9000) { this.close(); throw Error('Can’t reach the crew. Check your connection and try again.') }
      if (mine(this.list) && ms() - begun > 600) break
      await new Promise(f => setTimeout(f, 50))
    }
    this.peer = mine(this.list).peer
    const others = this.list.filter(p => this.valid(p))
    if (others.length >= MAX_HUMANS) { this.close(); throw Error(WHY.full) }
    const j = Math.max(Date.now(), ...others.map(p => p.presence.j + 1)), me = this.me = idOf(this.peer, j), L = adult(look)
    this.host = me; this.quiet = true; this.j = j; this.heard(this.list); this.quiet = false
    const n = unique(tidyName(name), new Set([...this.peers.values()].map(p => p.name.toLowerCase())))
    this.peers = new Map([[me, { id: me, name: n, look: L }], ...this.peers])
    this.fix = { v: J(RV), n: J(n), l: J(LOOK.map(k => L[k])), j: J(j) }; this.kick(); return this
  }
  valid(p) { const d = p?.presence; return isObj(d) && !p.sameTab && p.kind !== 'agent' && typeof p.peer === 'string' && d.v === RV && int(d.j) && d.j > 0 && d.j < Date.now() + 864e5 }
  line(on) { this.online = on; if (on) { this.offAt = 0; this.pub = {}; this.heard(this.list); this.kick() } else this.offAt ||= ms() }

  // ---- who is here
  heard(list) {
    if (this.done || !Array.isArray(list)) return
    this.list = list
    if (!this.j || !this.online) return // while we are cut off, an empty room means nothing
    const here = new Map(), fresh = []
    for (const p of list) if (this.valid(p)) {
      let rec = this.byPeer.get(p.peer); here.set(p.peer, p.presence)
      if (rec && rec.j !== p.presence.j) { this.lose(rec); rec = null }
      if (!rec) fresh.push({ peer: p.peer, j: p.presence.j, d: p.presence })
    }
    for (const f of fresh.sort(older)) this.meet(f)
    this.elect()
    for (const rec of [...this.byPeer.values()]) {
      const d = here.get(rec.peer)
      if (!d) { rec.missing ||= this.clock + 1; continue }
      rec.missing = 0; if (d !== rec.raw && !this.done) { rec.raw = d; this.read(rec, d) }
    }
  }
  meet({ peer, j, d }) {
    const id = idOf(peer, j)
    if (this.recs.size >= MAX_HUMANS - 1 || this.recs.has(id) || id === this.me) return
    const l = Array.isArray(d.l) ? Object.fromEntries(LOOK.map((k, i) => [k, d.l[i]])) : {}
    const rec = { id, peer, j, raw: null, seen: null, ack: -1, got: -1, parts: null, inbox: [], busy: false, welcome: this.seq + 1, epoch: ++this.epoch, ackAt: this.clock, away: false, missing: 0, snapN: 0, pose: '', words: [], gone: false }
    rec.card = { id, name: unique(tidyName(d.n), new Set([...this.peers.values()].map(p => p.name.toLowerCase()))), look: adult({ ...l, topText: cleanLine(l.topText, 16) }) }
    this.recs.set(id, rec); this.byPeer.set(peer, rec); this.peers.set(id, rec.card); if (!this.quiet) this.emit('join', rec.card); this.kick()
  }
  skip(rec) { for (const c of this.win) c.need.delete(rec.id); this.win = this.win.filter(c => c.need.size) }
  lose(rec) { rec.gone = true; this.byPeer.delete(rec.peer); this.recs.delete(rec.id); this.skip(rec); this.kick(); if (this.peers.delete(rec.id)) this.emit('leave', rec.id); this.elect() }
  // Someone whose page has stopped answering must not hold up the rest. If it wakes, it is welcomed like a newcomer: the game hears 'leave', then 'join'.
  giveUp(rec) { rec.away = true; rec.welcome = this.seq + 1; this.skip(rec); this.peers.delete(rec.id); this.kick(); this.emit('leave', rec.id); this.elect() }
  elect() { let best = this; for (const r of this.recs.values()) if (!r.away && older(r, best) < 0) best = r; const id = best.id ?? this.me; if (id !== this.host) { this.host = id; if (!this.quiet) this.emit('host', id) } }

  // ---- reading somebody's presence. Anything in here may be nonsense.
  read(rec, d) {
    const me = this.me, k = isObj(d.w) ? d.w[me] : 0, n = isObj(d.a) ? d.a[me] : -1
    if (int(k) && k > 0 && (rec.seen === null || k - 1 > rec.seen)) { rec.seen = rec.ack = k - 1; rec.parts = null; this.kick() }
    if (int(n) && n > rec.got && n <= this.seq) {
      rec.got = n; rec.ackAt = this.clock
      for (const c of this.win) if (c.seq <= n && c.need.delete(rec.id) && c.at) this.ping += (ms() - c.t - this.ping) * .2
      this.win = this.win.filter(c => c.need.size)
      if (rec.welcome && n >= rec.welcome - 1) { rec.welcome = 0; if (rec.away) { rec.away = false; rec.pose = ''; rec.epoch = ++this.epoch; this.peers.set(rec.id, rec.card); this.emit('join', rec.card); this.elect() } }
      this.kick()
    }
    if (!rec.away) { const p = cleanPose(d.p), s = p ? p.join() : ''; if (p && s !== rec.pose) { rec.pose = s; this.emit('pose', rec.id, p) } }
    if (rec.id === this.host && Array.isArray(d.s) && int(d.s[0]) && d.s[0] > rec.snapN && isObj(d.s[1])) { rec.snapN = d.s[0]; this.emit('snap', copy(d.s[1])) }
    if (rec.seen === null || !Array.isArray(d.o)) return
    for (let i = 0; i < d.o.length && i < 64; i++) {
      const c = d.o[i]; if (!Array.isArray(c) || !int(c[0]) || c[0] <= rec.seen) continue
      rec.seen = c[0]; const to = c[1]
      if (to === 0 || to === me || Array.isArray(to) && to.includes(me)) { rec.ack = c[0]; this.kick(); this.take(rec, c) }
    }
  }
  take(rec, c) {
    if (Array.isArray(c[2])) { rec.parts = null; rec.inbox.push(copy(c[2])) }
    else {
      const [, , i, n, s] = c; if (i === 0) rec.parts = { n, list: [] }
      const P = rec.parts; if (!P || !int(n) || n > 120 || P.n !== n || P.list.length !== i || typeof s !== 'string' || s.length > 2000) { rec.parts = null; return }
      P.list.push(s); if (i < n - 1) return
      rec.parts = null; rec.inbox.push(P.list.join(''))
    }
    this.hand(rec)
  }
  async hand(rec) { // in order, even when an earlier one still has to be unpacked
    if (rec.busy) return
    rec.busy = true
    while (rec.inbox.length) {
      let l = rec.inbox.shift(); if (typeof l === 'string') try { l = await unsqueeze(l) } catch { continue }
      if (rec.gone || this.done) break
      if (Array.isArray(l) && !rec.away) for (const m of l) if (typeof m === 'string') this.spoke(rec, m); else if (isObj(m)) this.emit('msg', rec.id, m)
    }
    rec.busy = false
  }
  spoke(rec, text) { const t = ms(); text = cleanLine(text); rec.words = rec.words.filter(w => t - w < 10e3); if (!text || rec.words.length >= 6) return; rec.words.push(t); this.emit('chat', rec.id, text) }

  // ---- sending
  out(to, text) { this.queue.push({ to, text, epoch: this.epoch }); this.kick() }
  say(text) {
    const t = ms(); this.words = (this.words ?? []).filter(w => t - w < 10e3)
    if (this.words.length >= 5 || t - (this.words.at(-1) ?? -1e9) < 400) return this.local('note', 'Slow down a little')
    this.words.push(t); this.local('chat', this.me, text); if (this.recs.size) this.out('all', J(text))
  }
  pose(arr) { const p = cleanPose(arr); if (p) { this.poseText = J(p); this.kick() } }
  snap(o) { if (this.host !== this.me || !isObj(o)) return; const s = J(o); if (size(s) > WIRE.snap) return console.warn('royale link: snap over 3 KB', s.length); this.snapText = `[${++this.snapN},${s}]`; this.kick() }
  // Turns waiting messages into numbered chunks: a run to the same place goes together, squeezed when that saves room.
  async fill() {
    if (this.coding) return
    let late = false
    while (this.queue.length && this.win.reduce((n, c) => n + c.bytes, 0) < OUT) {
      const Q = this.queue, a = Q[0], run = []; let n = 0
      while (Q.length && Q[0].to === a.to && Q[0].epoch === a.epoch && (!n || n + Q[0].text.length < 4e4)) { const t = Q.shift().text; run.push(t); n += t.length }
      const text = `[${run.join()}]`; let data = ''
      if (size(text) > PLAIN) { this.coding = late = true; data = await squeeze(text); this.coding = false; if (this.done) return }
      // Whoever came after these were sent is not among the readers.
      const live = [...this.recs.values()].filter(r => !r.away), need = live.filter(r => r.epoch <= a.epoch && (a.to === 'all' || a.to === r.id)).map(r => r.id)
      if (!need.length) continue
      const to = J(a.to !== 'all' ? a.to : need.length === live.length ? 0 : need), add = body => { const json = `[${++this.seq},${to},${body}]`; this.win.push({ seq: this.seq, need: new Set(need), json, bytes: size(json) + 1, at: 0, t: 0 }) }
      if (!data) add(text); else for (let i = 0, k = Math.ceil(data.length / PIECE); i < k; i++) add(`${i},${k},${J(data.slice(i * PIECE, (i + 1) * PIECE))}`)
    }
    if (late) this.kick()
  }
  kick() { // at most one push per GAP. The microtask way keeps answering in a background tab, where timers sleep.
    if (this.due || this.done) return
    const w = this.last + GAP - ms(); this.due = true
    const go = () => { this.due = false; this.flush() }
    if (w <= 0) queueMicrotask(go); else this.timer = setTimeout(go, w)
  }
  flush() {
    if (this.done || !this.fix.j || !this.online) return
    this.fill()
    const a = {}, w = {}; for (const r of this.recs.values()) { if (r.ack >= 0) a[r.id] = r.ack; if (r.welcome) w[r.id] = r.welcome }
    const f = { ...this.fix, p: this.poseText || '0', a: J(a), w: J(w), s: '0', o: '0' }
    let left = LIMIT; for (const k in f) left -= k.length + 4 + size(f[k])
    const snap = this.host === this.me && this.snapText ? size(this.snapText) : 0, all = this.win.reduce((n, c) => n + c.bytes, 1)
    // A big snap and a full outbox do not fit together: then they take turns.
    let cap = Math.min(OUT, left - snap), show = snap && left >= snap
    if (show && all > cap && cap < OUT && Math.floor(ms() / 130) & 1) show = false
    if (!show) cap = Math.min(OUT, left); else f.s = this.snapText
    let o = '', n = 1; const t = ms()
    for (const c of this.win) { if (n + c.bytes > cap) break; n += c.bytes; o += (o && ',') + c.json; if (!c.at) { c.at = this.clock + 1; c.t = t } }
    if (o) f.o = `[${o}]`
    const patch = {}; let any = false; for (const k in f) if (f[k] !== this.pub[k]) { patch[k] = JSON.parse(f[k]); this.pub[k] = f[k]; any = true }
    if (any) { this.last = t; this.push(patch) }
  }
  push(patch) { const bad = () => { this.pub = {} }; try { Promise.resolve(this.r.presence(patch)).catch(bad) } catch { bad() } } // the next beat sends it all again
  tick() {
    const t = ms(), dt = Math.min(250, t - this.beatAt); this.beatAt = t
    if (!this.online) { if (this.offAt && t - this.offAt > 20e3) this.shut(LOST); return }
    this.clock += dt // only counts time this page was awake and connected, so waking up never looks like everybody else fell silent
    for (const r of [...this.recs.values()]) if (r.missing && this.clock - r.missing > MISSING) this.lose(r)
    const stuck = new Set(); for (const c of this.win) if (c.at) for (const id of c.need) { const r = this.recs.get(id); if (r && this.clock - Math.max(c.at, r.ackAt) > STUCK) stuck.add(r) }
    for (const r of stuck) this.giveUp(r)
    if (this.win.length || this.queue.length || !this.pub.j) this.kick()
  }
  stop() { clearInterval(this.beat); clearTimeout(this.timer); try { Promise.resolve(this.r.leave?.()).catch(() => { }) } catch { } }
}

// ---- what is possible on this page
let cap = null, asked = null, late = false
export async function canRoom() {
  if (cap || late || typeof globalThis.claude?.use !== 'function') return !!cap
  asked ??= (async () => { try { cap = await globalThis.claude.use('room') ?? null } catch { } })()
  let t; await Promise.race([asked, new Promise(f => { t = setTimeout(f, 6000) })]); clearTimeout(t); late = true // an answer after that still counts for the next question
  return !!cap
}
let lobbies = null
export function canLobby() {
  const L = globalThis.location
  // A claude.ai page blocks the request and says so in the console, so do not even ask there.
  if (typeof fetch !== 'function' || !/^https?:$/.test(L?.protocol ?? '') || L.origin === 'null' || globalThis.claude?.use || /(^|\.)(claude\.ai|claudeusercontent\.com)$/.test(L.hostname)) return Promise.resolve(false)
  return lobbies ??= (async () => {
    try { const r = await fetch('/api/lobbies', { cache: 'no-store', signal: AbortSignal.timeout?.(12e3) }), l = r.ok && /json/.test(r.headers.get('content-type') ?? '') ? await r.json() : null; if (Array.isArray(l) && l[0]?.id) return true } catch { }
    lobbies = null; return false
  })()
}
export async function createLink({ kind = 'solo', code, name, look } = {}) {
  if (kind === 'solo') return new Solo(name, look)
  code = String(code || newCode()).trim().toUpperCase()
  if (!CODE.test(code)) throw Error('A crew code is 6 letters and numbers.')
  if (kind === 'lobby') return new Lobby(code, cleanText(name, NAME_MAX), look).start()
  if (kind !== 'room') throw Error('No such link: ' + kind)
  if (!await canRoom()) throw Error('Crews are not available on this page. You can still play solo.')
  let r; try { r = await cap.join('royale-' + code.toLowerCase()) } catch { throw Error('Can’t open that crew right now. Try again in a moment.') }
  return new Room(code, r).start(name, look)
}
