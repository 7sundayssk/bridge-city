// One lobby: who is here, where they are, chat and co-op quests. No Cloudflare code in here, so it runs in a plain test.
import { RegExpMatcher, TextCensor, asteriskCensorStrategy, englishDataset, englishRecommendedTransformers } from 'obscenity'
import { pvp } from './pvp.js'
import { VERSION, MAX_PLAYERS, CHAT_MAX, NOTE_MAX, NAME_MAX, EMOTES, PLACES, QUESTS, cleanIndoors, cleanLook, cleanState, cleanText } from '../shared/online.js'

const GRACE = 15e3, SILENT = 60e3, IDLE = 15 * 60e3, FORMING = 30e3, NOTES = 10, BOARD = 60
const matcher = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers })
const censor = new TextCensor().setStrategy(asteriskCensorStrategy())
const rude = s => matcher.hasMatch(s)
// Links, emails and phone numbers never go out. Strangers and kids share these lobbies.
const PRIVATE = /(?:https?:\/\/|www\.)\S+|\S+@\S+\.\S+|\b[\w-]+\.(?:com|ca|net|org|gg|io|me|co|xyz|app|dev|link|tv)\b\S*|(?:\+?\d[\s().-]*){7,}/gi
export const cleanChat = (s, max = CHAT_MAX) => {
  s = cleanText(s, max).replace(PRIVATE, '***')
  return censor.applyTo(s, matcher.getAllMatches(s))
}
const spot = k => ({ name: PLACES[k][0], x: PLACES[k][1], z: PLACES[k][2] })
// mode numbers: 1 drive, 2 passenger, 8 riding a bike, quad or sled
const own = p => p.key ?? p.id, wheels = p => p.s[4] === 1 || p.s[4] === 8, near = (p, s, foot = 11, car = 18) => p.s && Math.hypot(p.s[0] - s.x, p.s[2] - s.z) < (wheels(p) || p.s[4] === 2 ? car : foot)

export class Room {
  constructor({ name = '', now = Date.now, rng = Math.random } = {}) {
    this.name = name; this.now = now; this.rng = rng
    this.players = new Map(); this.quests = new Map(); this.notes = []; this.waiting = new Set(); this.nextId = 1; this.nextQuest = 1; this.questTick = 0
  }
  get count() { let n = 0; for (const p of this.players.values()) if (p.conn) n++; return n }
  get empty() { return !this.players.size && !this.waiting.size }

  connect(conn) { conn.since = this.now(); this.waiting.add(conn) }
  send(p, m) { if (p.conn) try { p.conn.send(JSON.stringify(m)) } catch { } }
  all(m, but) { const s = JSON.stringify(m); for (const p of this.players.values()) if (p !== but && p.conn) try { p.conn.send(s) } catch { } }
  refuse(conn, why) { this.waiting.delete(conn); try { conn.send(JSON.stringify({ t: 'bye', why })) } catch { } conn.close(why) }

  message(conn, raw) {
    if (typeof raw !== 'string' || raw.length > 4096) return
    let m; try { m = JSON.parse(raw) } catch { return }
    if (!m || typeof m !== 'object') return
    const p = conn.player
    if (!p) { if (m.t === 'hi') this.hello(conn, m); return }
    const now = this.now()
    p.seen = now
    // A flood guard for everything, on top of the chat limit below.
    if (now - p.window > 1000) { p.window = now; p.burst = 0 }
    if (++p.burst > 60) return
    if (m.t === 'p') {
      const s = cleanState(m.s)
      if (!s) return
      if (!p.s || Math.hypot(s[0] - p.s[0], s[2] - p.s[2]) > .3) p.active = now
      p.s = s; p.dirty = true
    } else if (m.t === 'ping') this.send(p, { t: 'pong', n: m.n, now })
    else if (m.t === 'look') { if (now - p.lookAt < 500) return; p.lookAt = now; p.look = this.look(m.look); this.all({ t: 'look', id: p.id, look: p.look }, p) }
    else if (m.t === 'chat') this.chat(p, m.text, now)
    else if (m.t === 'emote') { if (EMOTES.includes(m.e) && now - p.emoteAt > 400) { p.emoteAt = p.active = now; this.all({ t: 'emote', id: p.id, e: m.e }, p) } }
    else if (m.t === 'in') { const at = cleanIndoors(m.p); if (at || p.in) { p.in = at; p.active = now; this.all({ t: 'in', id: p.id, p: at }, p) } }
    else if (m.t === 'pin') this.pin(p, m.text, now)
    else if (m.t === 'unpin') { const n = this.notes.length; this.notes = this.notes.filter(q => q.i !== m.i || q.key !== own(p)); if (this.notes.length !== n) this.pins() }
    else if (m.t === 'pvp') pvp(this, p, m, now)
    else if (m.t === 'help') {
      const q = this.players.get(m.id)
      if (q && q !== p && q.s && p.s && q.s[4] === 4 && Math.hypot(q.s[0] - p.s[0], q.s[2] - p.s[2]) < 6) this.send(q, { t: 'helped', by: p.id })
    } else if (m.t === 'q') this.quest(p, m, now)
    else if (m.t === 'leave') this.drop(p)
  }
  look(l) { l = cleanLook(l); if (rude(l.topText)) l.topText = ''; return l }
  hello(conn, m) {
    if (m.v !== VERSION) return this.refuse(conn, 'version')
    const now = this.now(), key = typeof m.key === 'string' && m.key.length >= 16 && m.key.length <= 64 ? m.key : null
    let p = key && [...this.players.values()].find(q => q.key === key), back = !!p
    if (back) {
      if (p.conn) { const old = p.conn; old.player = null; p.conn = null; try { old.send('{"t":"bye","why":"elsewhere"}') } catch { } old.close('elsewhere') }
    } else {
      if (this.players.size >= MAX_PLAYERS) return this.refuse(conn, 'full')
      const slots = new Set([...this.players.values()].map(q => q.slot)); let slot = 0
      while (slots.has(slot)) slot++
      p = { id: this.nextId++, slot, key, s: null, quest: null, done: 0, words: [], emoteAt: 0, lookAt: 0, window: 0, burst: 0 }
      let name = cleanText(m.name, NAME_MAX)
      if (!name || rude(name) || PRIVATE.test(name)) name = 'Player ' + p.id
      PRIVATE.lastIndex = 0
      const taken = n => [...this.players.values()].some(q => q.name.toLowerCase() === n.toLowerCase())
      for (let i = 2, base = name; taken(name); i++) name = base.slice(0, NAME_MAX - 3) + ' ' + i
      p.name = name; this.players.set(p.id, p)
    }
    this.waiting.delete(conn); conn.player = p; p.conn = conn; p.seen = p.active = now; p.gone = 0; p.look = this.look(m.look)
    this.send(p, { t: 'hi', id: p.id, slot: p.slot, name: p.name, lobby: this.name, now, back, done: p.done, players: [...this.players.values()].filter(q => q !== p).map(q => this.card(q)), board: this.board(now) })
    if (this.notes.length) this.pins(p)
    this.all({ t: back ? 'back' : 'join', p: this.card(p) }, p)
    if (p.quest) this.show(p.quest, true)
  }
  card(p) { return { id: p.id, slot: p.slot, name: p.name, look: p.look, done: p.done, away: !p.conn, s: p.s, in: p.in ?? null } }
  disconnect(conn) {
    this.waiting.delete(conn)
    const p = conn.player
    if (!p || p.conn !== conn) return
    p.conn = null; p.gone = this.now(); this.all({ t: 'away', id: p.id })
  }
  drop(p) {
    if (!this.players.delete(p.id)) return
    if (p.conn) { p.conn.player = null; p.conn.close('left'); p.conn = null }
    this.all({ t: 'left', id: p.id })
    if (p.quest) this.quit(p)
  }
  chat(p, raw, now) {
    const text = cleanChat(raw)
    if (!text) return
    p.words = p.words.filter(t => now - t < 10e3)
    if (p.words.length >= 5 || now - (p.words.at(-1) ?? 0) < 400) return this.send(p, { t: 'note', text: 'Slow down a little' })
    p.words.push(now); p.active = now
    this.all({ t: 'chat', id: p.id, text })
  }

  // The wall in the house. Notes live as long as the lobby: when the last player leaves, the wall is bare again.
  pin(p, raw, now) {
    const text = cleanChat(raw, NOTE_MAX)
    if (!text) return
    if (now - (p.pinAt ?? -1e9) < 5e3) return this.send(p, { t: 'note', text: 'One note at a time. Try again in a few seconds' })
    p.pinAt = p.active = now
    this.notes.push({ i: this.nextNote = (this.nextNote ?? 0) + 1, by: p.id, name: p.name, key: own(p), t: now, text })
    const mine = this.notes.filter(q => q.key === own(p))
    if (mine.length > NOTES) this.notes.splice(this.notes.indexOf(mine[0]), 1)
    if (this.notes.length > BOARD) this.notes.shift()
    this.pins()
  }
  pins(to) { const m = { t: 'pins', pins: this.notes.map(({ key, ...q }) => q) }; if (to) this.send(to, m); else this.all(m) }

  // ---- co-op quests
  board(now) { return [...this.quests.values()].map(q => ({ id: q.id, quest: q.def.id, name: q.def.name, host: q.host, crew: q.crew.map(p => p.id), open: this.open(q), left: q.phase === 'forming' ? Math.max(0, q.until - now) : 0 })) }
  open(q) { return q.phase === 'forming' || q.index === 0 }
  post() { this.all({ t: 'board', board: this.board(this.now()) }) }
  quest(p, m, now) {
    if (m.a === 'start') {
      const def = QUESTS.find(d => d.id === m.id)
      if (!def || p.quest) return
      const q = { id: this.nextQuest++, def, host: p.id, crew: [p], phase: 'forming', until: now + FORMING, index: -1 }
      this.quests.set(q.id, q); p.quest = q; this.post(); this.show(q)
    } else if (m.a === 'join') {
      const q = this.quests.get(m.id)
      if (!q || p.quest || !this.open(q)) return
      q.crew.push(p); p.quest = q; this.post(); this.show(q)
    } else if (m.a === 'go') { const q = p.quest; if (q?.phase === 'forming' && q.host === p.id) this.begin(q, now) }
    else if (m.a === 'leave' && p.quest) this.quit(p)
  }
  quit(p) {
    const q = p.quest; p.quest = null
    q.crew = q.crew.filter(c => c !== p)
    this.send(p, { t: 'quest', q: null })
    if (!q.crew.length) { this.quests.delete(q.id); return this.post() }
    if (q.host === p.id) q.host = q.crew[0].id
    if (q.phase === 'run' && q.crew.length < q.def.min) return this.end(q, false, 'Not enough crew left')
    this.post(); this.show(q)
  }
  begin(q, now) {
    if (q.crew.length < q.def.min) {
      q.until = now + FORMING; this.show(q)
      return q.crew.forEach(p => this.send(p, { t: 'note', text: q.def.name + ' needs ' + q.def.min + ' players' }))
    }
    q.phase = 'run'; this.next(q, now); this.post()
  }
  next(q, now) {
    const s = q.def.steps[++q.index], n = q.crew.length
    if (!s) return this.end(q, true)
    q.step = s; q.arrived = new Set(); q.held = 0; q.until = s.time ? now + s.time * 1000 : 0
    let keys = [s.at].flat()
    if (s.type === 'collect') {
      keys = [...s.from]
      for (let i = keys.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1));[keys[i], keys[j]] = [keys[j], keys[i]] }
      keys.length = Math.min(keys.length, s.base + s.per * n)
    } else if (s.type === 'hold') keys.length = Math.min(keys.length, n)
    else if (s.type === 'gates') keys = s.via
    q.spots = keys.map(spot)
  }
  end(q, won, why) {
    this.quests.delete(q.id)
    for (const p of q.crew) {
      p.quest = null
      if (won) p.done++
      this.send(p, { t: 'quest', q: null, won, why, name: q.def.name, reward: q.def.reward })
    }
    if (won) this.all({ t: 'won', name: q.def.name, crew: q.crew.map(p => p.id) })
    this.post()
  }
  run(q, now) {
    if (q.phase === 'forming') { if (now >= q.until) this.begin(q, now); return }
    if (q.until && now >= q.until) return this.end(q, false, 'Time ran out')
    const s = q.step, crew = q.crew.filter(p => p.conn && p.s && p.s[4] !== 4)
    let done = false
    if (!crew.length) return
    if (s.type === 'gather') {
      q.arrived = new Set(crew.filter(p => near(p, q.spots[0])).map(p => p.id))
      done = q.arrived.size === q.crew.length
    } else if (s.type === 'collect') {
      for (const t of q.spots) if (!t.by) { const p = crew.find(p => near(p, t)); if (p) t.by = p.id }
      done = q.spots.every(t => t.by)
    } else if (s.type === 'gates') {
      const t = q.spots.find(t => !t.by), p = crew.find(p => near(p, t))
      if (p) t.by = p.id
      done = q.spots.every(t => t.by)
    } else if (s.type === 'hold') {
      const used = new Set()
      for (const t of q.spots) { const p = crew.find(p => !used.has(p) && near(p, t)); t.by = p?.id ?? 0; if (p) used.add(p) }
      if (q.spots.every(t => t.by)) { q.held ||= now; done = now - q.held >= s.secs * 1000 } else q.held = 0
    } else if (s.type === 'drive') {
      const here = crew.filter(p => (wheels(p) || p.s[4] === 2) && near(p, q.spots[0]))
      if (s.share) {
        q.arrived = new Set(here.map(p => p.id))
        done = here.length === q.crew.length && here.filter(wheels).length <= Math.ceil(q.crew.length / 2)
      } else { for (const p of here) q.arrived.add(p.id); done = q.crew.every(p => q.arrived.has(p.id)) }
    }
    if (done) this.next(q, now)
    if (this.quests.has(q.id)) this.show(q)
    if (done && q.index === 1) this.post()
  }
  show(q, force) {
    const view = { id: q.id, quest: q.def.id, name: q.def.name, phase: q.phase, host: q.host, crew: q.crew.map(p => p.id), until: q.until, index: q.index, total: q.def.steps.length, min: q.def.min,
      type: q.step?.type, text: q.step?.text, share: q.step?.share ? Math.ceil(q.crew.length / 2) : 0, spots: q.spots, arrived: [...q.arrived ?? []], held: q.held || 0, secs: q.step?.secs }
    const text = JSON.stringify(view)
    if (!force && text === q.shown) return
    q.shown = text
    for (const p of q.crew) this.send(p, { t: 'quest', q: view })
  }

  tick() {
    const now = this.now(), moved = []
    for (const p of this.players.values()) {
      if (!p.conn) { if (now - p.gone > GRACE) this.drop(p); continue }
      if (now - p.seen > SILENT) { const c = p.conn; this.disconnect(c); c.close('silent'); continue }
      if (now - p.active > IDLE) { this.send(p, { t: 'bye', why: 'idle' }); this.drop(p); continue }
      if (p.dirty) { p.dirty = false; moved.push([p.id, ...p.s]) }
    }
    for (const c of this.waiting) if (now - c.since > 10e3) this.refuse(c, 'silent')
    if (moved.length) this.all({ t: 's', n: now, p: moved })
    if (now - this.questTick >= 250) { this.questTick = now; for (const q of [...this.quests.values()]) this.run(q, now) }
  }
}
