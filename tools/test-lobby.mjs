// Lobby rules without a browser: joining, chat safety, reconnect, and every quest played to the end by fake players.
import assert from 'node:assert/strict'
import { Room, cleanChat } from '../online/lobby.js'
import { VERSION, QUESTS, PLACES, MAX_PLAYERS, cleanLook } from '../shared/online.js'
let clock = 1e6, ok = 0; const now = () => clock
const test = (name, f) => { f(); ok++; console.log('ok  ' + name) }
function join(room, name, key) {
  const c = { got: [], closed: null, send(s) { this.got.push(JSON.parse(s)) }, close(w) { this.closed = w; room.disconnect(this) }, last(t) { return this.got.filter(m => m.t === t).at(-1) }, say(m) { room.message(this, JSON.stringify(m)) } }
  room.connect(c); c.say({ t: 'hi', v: VERSION, name, look: { top: 'parka' }, key }); return c
}
const at = (c, k, mode = 0, ride = 0) => { const [, x, z] = PLACES[k]; c.say({ t: 'p', s: [x, 0, z, 0, mode, 0, 1, 100, 0, ride] }) }
const run = (room, ms) => { for (let t = 0; t < ms; t += 66) { clock += 66; for (const p of room.players.values()) p.seen = p.active = clock; room.tick() } }

test('two players see each other join, move and leave', () => {
  const r = new Room({ now, name: 'T' }), a = join(r, 'Ana'), b = join(r, 'Ben')
  assert.equal(b.last('hi').players[0].name, 'Ana'); assert.equal(a.last('join').p.name, 'Ben'); assert.equal(a.last('join').p.look.top, 'parka')
  at(a, 'home'); run(r, 100); assert.equal(b.last('s').p[0][0], a.last('hi').id); assert.ok(Math.abs(b.last('s').p[0][1] - PLACES.home[1]) < .01)
  b.say({ t: 'leave' }); assert.equal(a.last('left').id, b.last('hi').id); assert.equal(r.count, 1)
})
test('bad input never breaks the lobby or reaches others', () => {
  const r = new Room({ now }), a = join(r, 'Ana'), b = join(r, 'Ben')
  for (const m of ['', '{', 'null', '[]', '1', 'x'.repeat(5000), '{"t":"p","s":[1]}', '{"t":"p"}', '{"t":"q","a":"join","id":"x"}', '{"t":"help","id":{}}', '{"t":"emote","e":"<b>"}', '{"t":"look","look":null}']) r.message(a, m)
  a.say({ t: 'p', s: ['NaN', null, 1e99, {}, 99, -5, 1, 1e9, ['tank', 1], [1.5, 2]] }); run(r, 100)
  const s = b.last('s').p[0]; assert.ok(s.slice(1, 9).every(Number.isFinite)); assert.equal(s[9], 0); assert.equal(s[10], 0)
  assert.equal(cleanLook({ faceImage: 'data:...', hat: '<img>', skin: 'red;x' }).faceImage, undefined); assert.equal(cleanLook({ hat: '<img>' }).hat, 'none')
})
test('chat: swearing starred, links and phone numbers hidden, flood stopped', () => {
  assert.ok(!/fuck/i.test(cleanChat('what the fuck'))); assert.equal(cleanChat('see you at the bandshell, 5 min'), 'see you at the bandshell, 5 min')
  for (const s of ['https://evil.example/x', 'go to evil.com now', 'call 306-555-0123', 'me@mail.ca']) assert.match(cleanChat(s), /\*\*\*/)
  assert.equal(cleanChat('x'.repeat(500)).length, 140)
  const r = new Room({ now }), a = join(r, 'Ana'), b = join(r, 'Ben')
  for (let i = 0; i < 20; i++) { a.say({ t: 'chat', text: 'hi ' + i }); clock += 450 }
  assert.ok(b.got.filter(m => m.t === 'chat').length <= 6); assert.ok(a.last('note'))
})
test('names: rude ones replaced, doubles numbered', () => {
  const r = new Room({ now }); assert.match(join(r, 'fuck').last('hi').name, /^Player/); join(r, 'Sky'); assert.equal(join(r, 'sky').last('hi').name, 'sky 2')
})
test('full lobby says so', () => {
  const r = new Room({ now }); for (let i = 0; i < MAX_PLAYERS; i++) join(r, 'P' + i); const c = join(r, 'late'); assert.equal(c.last('bye').why, 'full'); assert.equal(r.count, MAX_PLAYERS)
})
test('a dropped connection comes back as the same player, or leaves after the grace time', () => {
  const r = new Room({ now }), key = 'k'.repeat(20), a = join(r, 'Ana', key), b = join(r, 'Ben'), id = a.last('hi').id
  r.disconnect(a); assert.equal(b.last('away').id, id); const again = join(r, 'Ana', key); assert.equal(again.last('hi').id, id); assert.equal(again.last('hi').back, true)
  r.disconnect(again); run(r, 16e3); assert.equal(b.last('left').id, id)
})
test('help up only works close by and only on someone who is down', () => {
  const r = new Room({ now }), a = join(r, 'Ana'), b = join(r, 'Ben'), id = b.last('hi').id
  at(a, 'home'); at(b, 'home'); a.say({ t: 'help', id }); assert.ok(!b.last('helped')); at(b, 'home', 4); a.say({ t: 'help', id }); assert.ok(b.last('helped'))
  b.got.length = 0; at(a, 'weir'); a.say({ t: 'help', id }); assert.ok(!b.last('helped'))
})
test('an away-from-keys player is let go, and an empty lobby stops', () => {
  const r = new Room({ now }), a = join(r, 'Ana'); clock += 50e3; a.say({ t: 'ping' })
  for (let i = 0; i < 20; i++) { clock += 50e3; a.say({ t: 'ping' }); r.tick() } assert.equal(a.last('bye').why, 'idle'); assert.ok(r.empty)
})
for (const size of [2, 4]) for (const def of QUESTS) test(`quest "${def.name}" finishes with ${size} players`, () => {
  const r = new Room({ now }), crew = Array.from({ length: size }, (_, i) => join(r, 'P' + i)), ids = crew.map(c => c.last('hi').id); crew.forEach(c => at(c, 'midtown'))
  crew[0].say({ t: 'q', a: 'start', id: def.id }); const id = crew[1].last('board').board[0].id; crew.slice(1).forEach(c => c.say({ t: 'q', a: 'join', id })); crew[0].say({ t: 'q', a: 'go' })
  let guard = 0
  while (!crew[0].got.some(m => m.t === 'quest' && m.won) && guard++ < 60) {
    const q = crew[0].last('quest').q; assert.ok(q, 'quest ended early'); const key = s => Object.keys(PLACES).find(k => PLACES[k][0] === s.name)
    if (q.type === 'gather') crew.forEach(c => at(c, key(q.spots[0])))
    else if (q.type === 'collect') { const open = q.spots.filter(s => !s.by); crew.forEach((c, i) => open[i] && at(c, key(open[i]))) }
    else if (q.type === 'gates') at(crew[guard % size], key(q.spots.find(s => !s.by)))
    else if (q.type === 'hold') { assert.equal(q.spots.length, size); q.spots.forEach((s, i) => at(crew[i], key(s))); run(r, 4000) }
    else if (q.type === 'drive') crew.forEach((c, i) => at(c, key(q.spots[0]), i % 2 && q.share ? 2 : 1, i % 2 && q.share ? [ids[i - 1], 0] : 0))
    run(r, 600)
  }
  for (const c of crew) { const w = c.got.find(m => m.won); assert.ok(w, 'no win'); assert.equal(w.reward, def.reward) } assert.equal(r.quests.size, 0)
})
test('quests need teamwork: alone fails where two are needed, sharing is checked, time runs out', () => {
  const r = new Room({ now }), a = join(r, 'Ana'), b = join(r, 'Ben'); at(a, 'home'); at(b, 'home')
  a.say({ t: 'q', a: 'start', id: 'carpool' }); a.say({ t: 'q', a: 'go' }); assert.equal(a.last('quest').q.phase, 'forming'); assert.match(a.last('note').text, /needs 2/)
  b.say({ t: 'q', a: 'join', id: a.last('quest').q.id }); a.say({ t: 'q', a: 'go' }); run(r, 600); assert.equal(a.last('quest').q.index, 1)
  at(a, 'kinsmen', 1); at(b, 'kinsmen', 1); run(r, 600); assert.equal(a.last('quest').q.index, 1); run(r, 301e3); assert.equal(a.last('quest').won, false); assert.equal(a.last('quest').why, 'Time ran out')
})
test('leaving mid-quest: host moves on, too few ends it', () => {
  const r = new Room({ now }), [a, b, c] = ['A', 'B', 'C'].map(n => join(r, n)); for (const p of [a, b, c]) at(p, 'midtown')
  a.say({ t: 'q', a: 'start', id: 'bandshell' }); const id = a.last('quest').q.id; b.say({ t: 'q', a: 'join', id }); c.say({ t: 'q', a: 'join', id }); a.say({ t: 'q', a: 'go' })
  a.say({ t: 'q', a: 'leave' }); assert.equal(b.last('quest').q.host, b.last('hi').id); b.say({ t: 'leave' }); assert.match(c.last('quest').why, /enough/)
})
test('the house: who is inside travels, bad places do not, newcomers see it', () => {
  const r = new Room({ now }), a = join(r, 'Ana'), b = join(r, 'Ben'); a.say({ t: 'in', p: [1, .55, -9, 0, 1] }); assert.deepEqual(b.last('in').p, [1, .55, -9, 0, 1])
  const c = join(r, 'Cy'); assert.deepEqual(c.last('hi').players.find(p => p.name === 'Ana').in, [1, .55, -9, 0, 1])
  a.say({ t: 'in', p: [1, 2, '<b>', 0, 1] }); assert.equal(b.last('in').p, null)
})
test('the board: shared, cleaned, own notes only, ten each', () => {
  const r = new Room({ now }), a = join(r, 'Ana'), b = join(r, 'Ben'); a.say({ t: 'pin', text: 'call 306 555 0199  or\nwww.x.com' }); const n = b.last('pins').pins[0]
  assert.equal(n.name, 'Ana'); assert.ok(!/306|www/.test(n.text)); assert.equal(n.key, undefined)
  a.say({ t: 'pin', text: 'too soon' }); assert.equal(b.last('pins').pins.length, 1); b.say({ t: 'unpin', i: n.i }); assert.equal(b.last('pins').pins.length, 1)
  const c = join(r, 'Cy'); assert.equal(c.last('pins').pins.length, 1); a.say({ t: 'unpin', i: n.i }); assert.equal(b.last('pins').pins.length, 0)
  for (let i = 0; i < 12; i++) { run(r, 5100); a.say({ t: 'pin', text: 'note ' + i }) } assert.deepEqual([b.last('pins').pins.length, b.last('pins').pins[0].text], [10, 'note 2'])
})
console.log(ok + ' passed')
