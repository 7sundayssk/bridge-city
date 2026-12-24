// node tools/royale/test-link.mjs : the three links. No network: fake sockets, and a fake claude.ai room that skips values, delays and shuffles. Under 20 s.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createLink, canLobby, canRoom, cleanLine, idOf, WIRE } from '../../src/royale/link.js'
import { registerHooks, createRequire } from 'node:module'
import { RV, MAX_HUMANS } from '../../shared/royale.js'
// online/lobby.js needs the obscenity package. Where it is not installed the test uses a stand-in that knows one word, and says so at the end.
const FAKE = 'data:text/javascript,' + encodeURIComponent(`export class RegExpMatcher{hasMatch(s){return /fuck/i.test(s)}getAllMatches(s){return[...s.matchAll(/fuck/gi)]}};export class TextCensor{setStrategy(){return this}applyTo(s,l){for(const m of l)s=s.replace(m[0],'****');return s}};export const asteriskCensorStrategy=()=>0,englishDataset={build:()=>({})},englishRecommendedTransformers={}`)
let real = true; try { createRequire(import.meta.url).resolve('obscenity') } catch { real = false; registerHooks({ resolve: (s, c, next) => s === 'obscenity' ? { url: FAKE, shortCircuit: true } : next(s, c) }) }
const HOOK = 'data:text/javascript,' + encodeURIComponent(`import{registerHooks}from'node:module';registerHooks({resolve:(s,c,n)=>s==='obscenity'?{url:${JSON.stringify(FAKE)},shortCircuit:true}:n(s,c)})`)
const { RoyaleRoom } = await import('../../online/royale.js')
const root = new URL('../../', import.meta.url), wait = t => new Promise(f => setTimeout(f, t)), began = performance.now(), J = JSON.stringify
const until = async (f, what, max = 12e3) => { const t = performance.now(); while (!f()) { if (performance.now() - t > max) throw Error('timed out: ' + (typeof what === 'function' ? what() : what)); await wait(10) } }
const jobs = []; const test = (name, f) => jobs.push((async () => { const t = performance.now(); try { await f() } catch (e) { e.message = name + ': ' + e.message; throw e } console.log(`ok  ${name} (${((performance.now() - t) / 1000).toFixed(1)} s)`) })())
const POSE = (x = 1) => [x, 2, 3, 0, 0, 5, 0, 1, 'pump'], noise = n => { let s = ''; while (s.length < n) s += Math.random().toString(36).slice(2) + '"é'; return s.slice(0, n) }
const listen = l => { const g = { msg: [], pose: [], snap: [], chat: [], join: [], leave: [], host: [], closed: [], note: [], all: [] }; for (const k in g) if (k !== 'all') l.on(k, (...a) => { g[k].push(a); g.all.push([k, ...a]) }); return g }

test('solo: loops back later, in order, as a copy', async () => {
  const l = await createLink({ kind: 'solo', name: ' Sam\u0000 ', look: { hat: 'toque', kid: true } }), g = listen(l), m = { k: 'a', list: [1] }
  assert.deepEqual([l.kind, l.me, l.host, l.peers.size, l.peers.get('p1').name, l.peers.get('p1').look.kid], ['solo', 'p1', 'p1', 1, 'Sam', false])
  l.send('p1', m); m.list.push(2); l.send('p1', { k: 'b' }); l.send('all', { k: 'no' }); l.pose(POSE()); l.snap({}); l.chat('eh'); assert.equal(g.msg.length, 0); await wait(5)
  assert.deepEqual(g.all, [['msg', 'p1', { k: 'a', list: [1] }], ['msg', 'p1', { k: 'b' }], ['chat', 'p1', 'eh']])
  l.on('msg', () => l.close()); l.send('p1', { k: 'c' }); l.send('p1', { k: 'd' }); await wait(5); assert.equal(g.msg.length, 3); assert.equal(l.send('p1', m), false)
})
test('chat line: links, mail and phone numbers starred, 140 long', async () => {
  for (const s of ['https://evil.example/x', 'go to evil.com now', 'call 306-555-0123', 'me@mail.ca']) assert.match(cleanLine(s), /\*\*\*/)
  assert.equal(cleanLine('x'.repeat(500)).length, 140); assert.equal(cleanLine('see you at the Bess, 5 min'), 'see you at the Bess, 5 min')
})
test('what this page can do: no noise, no throw, no waiting for ever', async () => {
  assert.equal(await canLobby(), false); assert.equal(await canRoom(), false)
  const fresh = await import('../../src/royale/link.js?slow'); globalThis.claude = { use: () => new Promise(() => { }) }
  const t = performance.now(), p = fresh.canRoom(), q = fresh.canLobby(); delete globalThis.claude; assert.equal(await q, false)
  // Ask as if from another page. Everything up to the request happens at once, so the other tests never see the borrowed globals.
  let asked = 0; const from = (href, answer) => { const { location: L, fetch: F } = globalThis; globalThis.location = new URL(href); globalThis.fetch = async () => { asked++; return answer() }; const a = fresh.canLobby(); globalThis.location = L; globalThis.fetch = F; return a }
  assert.equal(await from('https://abc.claudeusercontent.com/x', () => { throw Error('blocked') }), false); assert.equal(asked, 0, 'a claude.ai page is not even asked')
  assert.equal(await from('https://g.test/', () => { throw Error('offline') }), false); assert.equal(await from('https://g.test/', () => new Response('<html>')), false); assert.equal(await from('https://g.test/', () => Response.json([{ id: 'nutana' }])), true)
  assert.equal(await p, false); assert.ok(performance.now() - t < 7500)
})

// ---- the server on its own, with a clock we turn by hand
const table = () => {
  const o = { clock: 1e6 }, r = o.r = new RoyaleRoom({ now: () => o.clock, name: 'ABCDEF' })
  o.join = (name, more = {}) => { const c = { got: [], q: 0, closed: null, send(s) { this.got.push(JSON.parse(s)) }, close(w) { this.closed = w; r.disconnect(this) }, last(t) { return this.of(t).at(-1) }, of(t) { return this.got.filter(m => m.t === t) }, say(m) { r.message(this, J(m)) }, tell(to, ...b) { this.say({ t: 'm', q: ++this.q, to, b }) } }; r.connect(c); c.say({ t: 'hi', v: RV, name, look: { top: 'parka' }, ...more }); c.id = c.last('hi')?.id; return c }
  o.run = (t, alive = []) => { for (let i = 0; i < t; i += 66) { o.clock += 66; for (const c of alive) c.say({ t: 'ping', n: 1 }); r.tick() } }; return o
}
test('server: join, relay to one and to all, host only snaps, pose batch', async () => {
  const o = table(), a = o.join('Ana'), b = o.join('Ben'), c = o.join('ana')
  assert.deepEqual([a.id, b.id, c.last('hi').name, c.last('hi').host, a.of('join').length, c.last('hi').players[1].look.top], ['p1', 'p2', 'ana 2', 'p1', 2, 'parka'])
  b.tell('p1', { k: 'fire' }); assert.deepEqual([a.last('m').f, a.last('m').b, c.last('m')], ['p2', [{ k: 'fire' }], undefined])
  a.tell('all', { k: 'x' }, { k: 'y' }); assert.equal(b.last('m').b.length, 2); assert.equal(c.last('m').f, 'p1'); assert.equal(a.of('m').length, 1)
  b.say({ t: 'm', q: 1, to: 'p1', b: [{ k: 'again' }] }); assert.equal(a.of('m').length, 1, 'a repeated number is dropped'); b.say({ t: 'm', q: 9, f: 'p1', to: 'p3', b: [{ k: 'lie' }] }); assert.equal(c.last('m').f, 'p2')
  b.say({ t: 's', s: { t: 1 } }); assert.ok(!a.last('s') && !c.last('s')); a.say({ t: 's', s: { t: 1 } }); a.say({ t: 's', s: { t: 2 } }); a.say({ t: 's', s: { t: 3 } }); assert.equal(b.of('s').length, 1); o.run(100); assert.equal(b.last('s').s.t, 3); assert.equal(a.last('s'), undefined)
  a.say({ t: 'p', s: POSE(7) }); a.say({ t: 'p', s: POSE(8) }); b.say({ t: 'p', s: POSE(9) }); o.run(66); assert.equal(c.of('p').length, 1); assert.deepEqual(c.last('p').p, [['p1', ...POSE(8)], ['p2', ...POSE(9)]]); assert.equal(o.join('D').last('hi').players[0].s[0], 8)
})
test('server: nonsense never breaks it or gets through', async () => {
  const o = table(), a = o.join('Ana'), b = o.join('<b>x</b>')
  for (const m of ['', '{', 'null', '[]', '1', 'x'.repeat(3e4), '{"t":"p","s":[1]}', '{"t":"p"}', '{"t":"m"}', '{"t":"m","q":1e999,"to":"p2","b":[{}]}', '{"t":"m","q":5,"to":{},"b":[{}]}', '{"t":"m","q":6,"to":"p2","b":[1]}', '{"t":"m","q":7,"to":"p2","b":{}}', '{"t":"m","q":8,"to":"p2","x":[3,2],"d":"x"}', '{"t":"m","q":9,"to":"p2","x":[0,999],"d":"x"}', '{"t":"m","q":10,"to":"p2","x":[0,2],"d":{}}', '{"t":"s","s":[]}', '{"t":"a","q":"x"}', '{"t":"chat","q":11,"text":{}}', '{"t":"ping"}', '{"t":"__proto__"}']) o.r.message(a, m)
  a.say({ t: 'p', s: ['NaN', null, 1e99, {}, 99, -5, 1, 1e9, 'x'] }); o.r.message(a, new ArrayBuffer(8)); o.run(200); assert.ok(!b.of('m').length && !b.of('p').length && !b.of('s').length); assert.equal(o.r.count, 2)
  assert.equal(o.join('old', { v: 99 }).last('bye').why, 'version'); assert.equal(o.join('x', { back: true }).last('bye').why, 'gone'); assert.match(o.join('fuck').last('hi').name, /^Player/); assert.match(o.join('306 555 0123').last('hi').name, /^Player/)
  const w = { send() { }, close(x) { this.closed = x } }; o.r.connect(w); o.run(11e3, [a, b]); assert.equal(w.closed, 'silent')
})
test('server: chat censored and slowed, flood cut, full room, silent and idle', async () => {
  const o = table(), a = o.join('Ana'), b = o.join('Ben')
  for (const s of ['what the fuck', 'call 306-555-0123', 'x'.repeat(500)]) { b.say({ t: 'chat', q: ++b.q, text: s }); o.clock += 500 } const T = a.of('chat').map(m => m.text); assert.ok(!/fuck|555/.test(T.join())); assert.equal(T[2].length, 140); assert.equal(b.of('chat').length, 3)
  for (let i = 0; i < 20; i++) { b.say({ t: 'chat', q: ++b.q, text: 'hi ' + i }); o.clock += 10 } assert.ok(a.of('chat').length <= 5); assert.ok(b.last('note'))
  const before = a.of('m').length; for (let i = 0; i < 400; i++) b.tell('p1', { k: 'x' }); assert.ok(a.of('m').length - before <= WIRE.guest.burst); assert.equal(o.r.count, 2); for (let i = 0; i < 400; i++) b.tell('p1', { k: 'x' }); assert.equal(b.last('bye').why, 'flood'); assert.equal(a.last('left').id, b.id)
  const c = o.join('Cy'); for (let i = 0; i < 2000; i++) a.tell('all', { k: 'x', i }); assert.equal(c.of('m').length, 2000, 'the host may send far more')
  for (let i = o.r.players.size; i < MAX_HUMANS; i++) o.join('P' + i); assert.equal(o.join('late').last('bye').why, 'full'); assert.equal(o.r.count, MAX_HUMANS)
  o.run(92e3, [a, c]); assert.equal(o.r.count, 2, 'silent ones go'); for (let i = 0; i < 40; i++) { o.clock += 25e3; c.say({ t: 'ping', n: 1 }); a.say({ t: 'p', s: POSE(i) }); o.r.tick() } assert.equal(c.last('bye').why, 'idle'); a.say({ t: 'leave' }); assert.ok(o.r.empty)
})
test('server: host leaves or drops, reconnect keeps id and loses nothing', async () => {
  const o = table(), key = 'k'.repeat(20), a = o.join('Ana', { key }), b = o.join('Ben'), c = o.join('Cy')
  b.tell('p1', { k: 'one' }); o.r.disconnect(a); b.tell('p1', { k: 'two' }); o.run(3e3, [b, c]); assert.equal(b.last('host'), undefined, 'a hiccup keeps the seat')
  const again = o.join('Ana', { key, back: true, got: a.got.at(-1).q }); assert.deepEqual([again.id, again.last('hi').back, again.last('hi').host, again.of('m').map(m => m.b[0].k)], ['p1', true, 'p1', ['two']])
  o.r.disconnect(again); o.run(6e3, [b, c]); assert.equal(b.last('host').id, 'p2'); assert.equal(c.last('host').id, 'p2'); const third = o.join('Ana', { key, back: true, got: 0 }); assert.equal(third.last('hi').host, 'p2', 'the seat stays where it went')
  b.say({ t: 'leave' }); assert.equal(c.last('host').id, 'p1'); assert.equal(third.last('left').id, 'p2'); o.r.disconnect(third); o.run(23e3, [c]); assert.equal(c.last('left').id, 'p1'); assert.equal(c.last('host').id, 'p3')
})

// ---- the lobby link against the real server code, over sockets that can be cut
const rooms = new Map()
class Sock {
  constructor(url) { this.url = new URL(url); this.readyState = 0; setTimeout(() => { if (Sock.down) return this.end(); const code = this.url.searchParams.get('royale'); let r = rooms.get(code); if (!r) { rooms.set(code, r = new RoyaleRoom({ name: code })); r.timer = setInterval(() => r.tick(), 66) } this.room = r; this.conn = { send: s => setTimeout(() => this.readyState === 1 && this.onmessage?.({ data: s }), 4), close: () => setTimeout(() => this.end(), 5) }; this.readyState = 1; r.connect(this.conn); this.onopen?.() }, 4) }
  send(s) { assert.equal(this.readyState, 1); setTimeout(() => this.readyState === 1 && this.room.message(this.conn, s), 4) }
  end() { if (this.readyState === 3) return; this.readyState = 3; this.room?.disconnect(this.conn); this.onclose?.() }
  close() { setTimeout(() => this.end(), 5) }
}
const sockOf = l => l.ws
globalThis.WebSocket = Sock
globalThis.location = { href: 'https://game.test/x?y=1' }
const web = (code, name) => createLink({ kind: 'lobby', code, name, look: { hat: 'cap' } })
test('lobby: end to end, 60 KB, cut in the middle and back again', async () => {
  const a = await web('abcdef', 'Ana'), A = listen(a), b = await web('ABCDEF', 'Ben'), B = listen(b), c = await web('ABCDEF', 'ben'), C = listen(c)
  await until(() => A.join.length === 2, 'joins'); assert.deepEqual([a.me, a.host, b.host, c.peers.size, c.peers.get('p3').name, a.peers.get('p2').look.hat, a.code], ['p1', 'p1', 'p1', 3, 'ben 2', 'cap', 'ABCDEF']); assert.equal(B.join.length, 1)
  const big = { k: 'big', s: noise(4e4) }; assert.equal(a.send('all', { k: 'n', i: -1 }), true); a.send('p2', big); assert.equal(a.send('p2', { s: noise(7e4) }), false); assert.equal(a.send('nobody', {}), false)
  let i = 0; const talk = setInterval(() => { for (let k = 0; k < 5; k++) { a.send('all', { k: 'n', i: i++ }); b.send('p1', { k: 'b', i }) } a.snap({ i }); b.pose(POSE(i)) }, 15)
  await wait(300); sockOf(b).end(); await wait(500); sockOf(a).end(); await wait(100); Sock.down = true; sockOf(c)?.end(); await wait(500); Sock.down = false; await wait(1200); clearInterval(talk); c.chat('mail me@mail.ca, fuck')
  await until(() => B.msg.filter(m => m[1].k === 'n').length === i + 1 && C.msg.length === i + 1 && A.msg.length === i && A.chat.length, () => `lost some: ${B.msg.length} ${C.msg.length} ${A.msg.length} of ${i}`)
  for (const G of [B, C]) assert.deepEqual(G.msg.filter(m => m[1].k === 'n').map(m => m[1].i), Array.from({ length: i + 1 }, (_, n) => n - 1)); assert.deepEqual(B.msg.find(m => m[1].k === 'big')[1], big); assert.equal(B.msg[0][0], 'p1')
  assert.deepEqual(A.chat[0], ['p3', 'mail *** ****']); assert.equal(C.chat.length, 1); assert.ok(B.snap.length > 10 && !A.snap.length); assert.ok(A.pose.length > 10 && A.pose.every(p => p[0] === 'p2') && !B.pose.length); assert.ok(!A.leave.length && !B.host.length && !A.closed.length); assert.ok(a.ping >= 0)
  a.close(); await until(() => B.host.length && C.host.length, 'new host'); assert.deepEqual([b.host, c.host, B.leave[0][0], b.peers.size], ['p2', 'p2', 'p1', 2])
  // The server forgot everybody: say so, do not pretend.
  const r = rooms.get('ABCDEF'); clearInterval(r.timer); rooms.delete('ABCDEF'); sockOf(b).end(); await until(() => B.closed.length, 'closed'); assert.match(B.closed[0][0], /ended/); b.close(); c.close()
})
test('lobby: full crew and no server are told in words', async () => {
  const l = []; for (let i = 0; i < MAX_HUMANS; i++) l.push(await web('FFFFFF', 'P' + i)); await assert.rejects(web('FFFFFF', 'late'), /full/); await assert.rejects(web('nope', 'x'), /code/); for (const x of l) x.close()
})

// ---- the page room: 4 KB of presence, about 30 sends a second, values skipped, delayed and shuffled between peers
const freeze = o => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o) } return o }, bytes = o => new TextEncoder().encode(J(o)).length
class Hall {
  constructor(skip = .4, lag = 45) { this.skip = skip; this.lag = lag; this.seats = new Map(); this.max = 0; this.n = 0 }
  join(peer = 'peer-' + Math.random().toString(36).slice(2) + (this.n++)) {
    const H = this, me = { peer, mine: {}, ver: 0, fns: [], view: new Map(), frozen: false, held: false }; H.seats.set(peer, me)
    const tell = () => { if (me.told || me.frozen) return; me.told = true; setTimeout(() => { me.told = false; if (!me.frozen && H.seats.get(peer) === me) for (const f of me.fns) f({ peers: list(), joined: [], left: [], updated: [] }) }, 1) }
    const list = () => [{ peer, by: 'u', isMe: true, sameTab: true, kind: 'viewer', guest: false, presence: freeze(JSON.parse(J(me.mine))), updatedAt: 0 }, ...[...me.view].filter(([k]) => k !== peer).map(([k, v]) => ({ peer: k, by: 'v', isMe: false, sameTab: false, kind: v.kind ?? 'viewer', guest: false, presence: v.d, updatedAt: v.ver }))]
    const push = to => { if (H.seats.get(peer) !== me) return; if (Math.random() < H.skip) return setTimeout(push, 35, to); const ver = me.ver, d = freeze(JSON.parse(J(me.mine))); setTimeout(() => { if (H.seats.get(peer) !== me || to.frozen) return to.frozen && setTimeout(push, 100, to); const old = to.view.get(peer); if (old && old.ver >= ver) return; to.view.set(peer, { ver, d, kind: me.kind }); to.tell() }, 3 + Math.random() * H.lag) }
    const send = () => { if (me.due) return; me.due = setTimeout(() => { me.due = 0; if (me.frozen) return send(); for (const o of H.seats.values()) if (o !== me) push(o) }, 33) }
    me.tell = tell; for (const o of H.seats.values()) if (o !== me) { if (o.ver) me.view.set(o.peer, { ver: o.ver, d: freeze(JSON.parse(J(o.mine))), kind: o.kind }) }
    me.r = { presence(p) { const n = { ...me.mine }; for (const k in p) n[k] = JSON.parse(J(p[k])); const b = bytes(n); H.max = Math.max(H.max, b); if (b > 4096) return Promise.reject({ code: 'invalid_argument' }); me.mine = n; me.ver++; send(); return Promise.resolve() },
      onPeers(f) { me.fns.push(f); tell(); return () => { } }, peers: list, connected: () => true, onConnection(f) { me.wire = f; return () => { } }, leave() { H.seats.delete(peer); for (const o of H.seats.values()) { o.view.delete(peer); o.tell() } return Promise.resolve() } }
    return me
  }
}
let turn = Promise.resolve() // one page has one claude; the module keeps it, so hand each caller the next chair here
const chairs = new Map(); const claude = { use: async n => n === 'room' ? { join: async n => chairs.get(n)().r } : null }
let lib = null; const libs = () => lib ??= (async () => { await until(() => !globalThis.claude, 'claude free'); globalThis.claude = claude; const m = await import('../../src/royale/link.js?room'); const ok = await m.canRoom(); delete globalThis.claude; assert.ok(ok); return m })()
const sit = async (hall, code, name) => { const m = await libs(); let me; const p = turn.then(async () => { chairs.set('royale-' + code.toLowerCase(), () => me = hall.join()); const q = m.createLink({ kind: 'room', code, name, look: { hat: 'toque', topText: 'Riders' } }); await wait(5); return [q] }); turn = p.catch(() => { }); const l = await (await p)[0]; l.seat = me; return l }

test('room: three players, lossy presence, 60 KB both ways, big snaps, a latecomer, host leaves', async () => {
  const H = new Hall(), a = await sit(H, 'AAAAAA', 'Ana'), A = listen(a), b = await sit(H, 'AAAAAA', 'Ben'), B = listen(b); await until(() => A.join.length, 'Ben seen'); const c = await sit(H, 'AAAAAA', 'ben'), C = listen(c)
  await until(() => A.join.length === 2 && B.join.length === 1, 'all in'); assert.deepEqual([a.host, b.host, c.host], [a.me, a.me, a.me]); assert.deepEqual([c.peers.size, a.peers.get(c.me).name, c.peers.get(c.me).name, a.peers.get(b.me).look.hat, a.peers.get(b.me).look.topText], [3, 'ben 2', 'ben 2', 'toque', 'Riders']); assert.equal(B.join[0][0].id, c.me); assert.equal(C.join.length, 0)
  const sent = {}; const send = (l, to, m) => { assert.equal(l.send(to === 'all' ? to : to.me, m), true); for (const o of to === 'all' ? [a, b, c].filter(x => x !== l) : [to]) (sent[l.me + o.me] ??= []).push(m) }
  let i = 0; const beat = setInterval(() => { i++; send(a, 'all', { k: 'shot', i }); send(b, a, { k: 'fire', i, d: [.123, .456, .789] }); send(c, a, { k: 'build', i }); if (i % 5 === 0) send(a, b, { k: 'me', i }); a.pose(POSE(i)); b.pose(POSE(-i)); c.pose(POSE(i / 2)) }, 60), snaps = setInterval(() => a.snap({ i, b: 'y'.repeat(2900) }), 100)
  await wait(200); send(a, c, { k: 'huge', s: noise(5e4) }); send(a, 'all', { k: 'loot', add: Array.from({ length: 700 }, (_, i) => [i, "ammo:rifle", 18, i * 137 / 100, 60.2, 5 - i * 211 / 100, 0]) }); send(b, a, { k: 'back', s: noise(12e3) }); await wait(1500); clearInterval(beat); const sentAt = performance.now()
  const got = (G, l) => G.msg.filter(m => m[0] === l.me).map(m => m[1]), pairs = [[a, B, b], [a, C, c], [b, A, a], [c, A, a]]
  await until(() => pairs.every(([l, G, to]) => got(G, l).length >= sent[l.me + to.me].length), () => pairs.map(([l, G, to]) => got(G, l).length + '/' + sent[l.me + to.me].length).join(' ')); clearInterval(snaps); console.log(`    100 KB through 4 KB of presence, 40 % of the values skipped: ${((performance.now() - sentAt) / 1000 + 1.5).toFixed(1)} s, round trip ${a.ping | 0} ms`)
  for (const [l, G, to] of pairs) assert.deepEqual(got(G, l), sent[l.me + to.me]); assert.equal(got(B, c).length + got(C, b).length, 0)
  assert.ok(B.snap.length > 3 && C.snap.length > 3 && !A.snap.length, 'snaps get through beside the stream'); assert.ok(A.pose.length > 8 && B.pose.some(p => p[0] === a.me) && B.pose.some(p => p[0] === c.me)); assert.ok(H.max <= 4096, 'over 4 KB'); assert.ok(!A.leave.length && !B.leave.length && !B.host.length)
  b.chat('call 306-555-0123 ' + 'x'.repeat(300)); await until(() => A.chat.length && C.chat.length && B.chat.length, 'chat'); assert.ok(/^call \*\*\*/.test(A.chat[0][1]) && A.chat[0][1].length <= 140); assert.equal(A.chat[0][0], b.me)
  // A latecomer hears nothing from before the host saw them, and everything after.
  a.on('join', p => { for (let i = 0; i < 40; i++) a.send(p.id, { k: 'full', i, pad: noise(200) }) }); for (let i = 0; i < 30; i++) a.send('all', { k: 'old', pad: noise(300) }); const d = await sit(H, 'AAAAAA', 'Dee'), D = listen(d); await until(() => D.msg.length >= 40, () => 'latecomer ' + D.msg.length); a.send('all', { k: 'new' }); await until(() => D.msg.length > 40 || D.msg.at(-1)?.[1].k === 'new', 'new')
  assert.deepEqual(D.msg.map(m => m[1].i ?? m[1].k), [...Array(40).keys(), 'new']); assert.equal(d.host, a.me)
  a.close(); await until(() => B.host.length && C.host.length && D.host.length, 'host moves'); assert.deepEqual([b.host, c.host, d.host, B.leave[0][0], b.peers.has(a.me)], [b.me, b.me, b.me, a.me, false]); b.snap({ i: 'mine' }); await until(() => C.snap.at(-1)?.[0].i === 'mine', 'snap from the new host'); for (const l of [b, c, d]) l.close()
})
test('room: a sleeping page holds nobody up for more than 8 s, then comes back', async () => {
  const H = new Hall(.2, 20), a = await sit(H, 'BBBBBB', 'Ana'), A = listen(a), b = await sit(H, 'BBBBBB', 'Ben'), B = listen(b), c = await sit(H, 'BBBBBB', 'Cy'), C = listen(c); await until(() => A.join.length === 2, 'in')
  c.seat.frozen = true; const t = performance.now(); for (let i = 0; i < 40; i++) a.send('all', { k: 'n', i, pad: noise(500) }); await until(() => A.leave.length, 'given up'); assert.equal(A.leave[0][0], c.me); assert.ok(performance.now() - t > 7500); await until(() => B.msg.length === 40, 'the rest go on', 3000)
  c.seat.frozen = false; c.seat.tell(); await until(() => A.join.length === 3, 'awake again', 3000); a.send(c.me, { k: 'hello' }); await until(() => C.msg.at(-1)?.[1].k === 'hello', 'hears again', 3000); for (const l of [a, b, c]) l.close()
})
test('room: nonsense in presence does nothing; clocks do not matter; agents are not players', async () => {
  const H = new Hall(0, 10), old = H.join('zz-old'), J1 = Date.now() + 36e5; old.r.presence({ v: RV, j: J1, n: 'Boss', l: 5 }); const bot = H.join('agent'); bot.kind = 'agent'; bot.r.presence({ v: RV, j: 1, n: 'Agent' }); await wait(60)
  const a = await sit(H, 'CCCCCC', 'boss'), A = listen(a), boss = idOf('zz-old', J1); assert.equal(a.host, boss, 'an hour ahead, still the first'); assert.deepEqual([a.peers.size, a.peers.get(a.me).name], [2, 'boss 2']); const evil = H.join('evil')
  const junk = [null, 1, 'x', [], {}, [null], [[1]], [[1, 0, 0, 1, 'zAAAA']], [[1, 0, [1, null, 'hi']]], [[2, 0, 0, 2, 'b'], [3, 0, 5, 2, 'x']], [[1e300, 0, []]], { [a.me]: 'x' }, { [a.me]: 1 }, { [a.me]: 1e9 }, [9, { t: 1 }], [NaN, {}], '<img>']
  evil.r.presence({ v: RV, j: J1 + 9, n: { a: 1 }, l: ['<b>', null] }); await until(() => A.join.length, 'evil in'); assert.equal(A.join[0][0].name, 'Player')
  for (const w of junk) for (const x of junk) { evil.r.presence({ p: x, s: x, o: x, a: w, w, l: w, n: x }); if (Math.random() < .3) await wait(12) } await wait(150)
  assert.equal(A.snap.length, 0, 'only the host sends snaps'); assert.ok(A.msg.length <= 1 && A.pose.length === 0 && !A.closed.length); old.r.presence({ s: [1, { t: 5 }], w: { [a.me]: 1 }, o: [[1, a.me, [{ k: 'ok' }]], [2, 'other', [{ k: 'not mine' }]]] }); await until(() => A.msg.at(-1)?.[1].k === 'ok' && A.snap.length, 'the honest host'); assert.equal(A.msg.at(-1)[0], boss)
  A.snap[0][0].t = 6 // not frozen: it is a copy
  a.seat.wire(false); await wait(50); a.seat.wire(true); assert.equal(a.peers.size, 3); a.close()
})
test('the worker: same origin only, royale to its own object, lobbies as before', async () => {
  const { build } = await import('esbuild'), r = await build({ entryPoints: [new URL('online/worker.js', root).pathname], bundle: true, write: false, format: 'esm', logLevel: 'error', plugins: [{ name: 'cf', setup(b) { if (!real) { b.onResolve({ filter: /^obscenity$/ }, () => ({ path: 'o', namespace: 'o' })); b.onLoad({ filter: /.*/, namespace: 'o' }, () => ({ contents: decodeURIComponent(FAKE.slice(FAKE.indexOf(',') + 1)) })) } b.onResolve({ filter: /^cloudflare:/ }, () => ({ path: 'cf', namespace: 'cf' })); b.onLoad({ filter: /.*/, namespace: 'cf' }, () => ({ contents: 'export class DurableObject{}' })) } }] })
  const w = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].contents).toString('base64')), ns = k => ({ idFromName: n => n, get: id => ({ fetch: async q => Response.json({ k, id, q: q.url, count: 3 }) }) }), env = { LOBBY: ns('lobby'), ROYALE: ns('royale'), ASSETS: { fetch: async () => new Response('page') } }
  const ask = (path, h = { Upgrade: 'websocket', Origin: 'https://g.test' }) => w.default.fetch({ url: 'https://g.test' + path, headers: new Headers(h) }, env), R = globalThis.Request; globalThis.Request = class { constructor(u) { this.url = u } }
  try {
    assert.deepEqual(await (await ask('/ws?royale=abcdef')).json(), { k: 'royale', id: 'ABCDEF', q: 'https://royale/?name=ABCDEF', count: 3 }); assert.equal((await (await ask('/ws?lobby=nutana')).json()).id, 'nutana'); assert.equal((await (await ask('/ws?crew=abcdef')).json()).id, 'crew:ABCDEF')
    for (const [p, h, s] of [['/ws?royale=no', undefined, 404], ['/ws?royale=', undefined, 404], ['/ws?royale=ABCDEF', { Upgrade: 'websocket', Origin: 'https://evil.test' }, 403], ['/ws?royale=ABCDEF', { Upgrade: 'websocket' }, 403], ['/ws?royale=ABCDEF', {}, 426], ['/ws', undefined, 404]]) assert.equal((await ask(p, h)).status, s, p)
    assert.equal((await (await ask('/api/lobbies')).json()).length, 6); const o = new w.Royale(); assert.equal(o.room.constructor.name, 'RoyaleRoom'); assert.equal((await (await o.fetch({ headers: new Headers() })).json()).count, 0); assert.equal(new w.Lobby().room, undefined)
  } finally { globalThis.Request = R }
})
test('the old lobbies still pass their own test' + (real ? '' : ', with a stand-in for obscenity'), () => new Promise((yes, no) => { const p = spawn(process.execPath, [...real ? [] : ['--import', HOOK], 'tools/test-lobby.mjs'], { cwd: root.pathname }); let s = ''; p.stdout.on('data', d => s += d); p.stderr.on('data', d => s += d); p.on('close', c => c ? no(Error(s)) : yes()) }))
await Promise.all(jobs).catch(e => { console.error(e); process.exit(1) })
const secs = (performance.now() - began) / 1000; assert.ok(secs < 20, 'too slow'); console.log(`link ok, ${jobs.length} tests in ${secs.toFixed(1)} s` + (real ? '' : '\nNOTE: the obscenity package is not installed here. A one-word stand-in was used, so the real swear filter and tools/test-lobby.mjs as it stands were NOT tested. npm install, then run both again before a deploy.')); process.exit(0)
