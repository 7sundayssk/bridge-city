// node tools/royale/test-teams.mjs : squads of three on the real city, no screen, under 20 s
import assert from 'node:assert/strict'
const T0 = performance.now(); const { world } = await import('./city.mjs')
import { Arena } from '../../src/royale/arena.js'; import { Match } from '../../src/royale/match.js'; import { brain, botLook, BOT_NAMES } from '../../src/royale/bots.js'
import { WEAPONS, STICK, STORM, F, FILL } from '../../shared/royale.js'
import { SQUAD, REDEPLOY, squadSizes, dealSquads, squadName } from '../../shared/royale-squads.js'
const bytes = o => Buffer.byteLength(JSON.stringify(o)), dist = (a, b) => Math.hypot(a.pose[0] - b.pose[0], a.pose[2] - b.pose[2])

// ---- the deal
assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 10, 16].map(n => squadSizes(n, 3)), [[1], [2], [3], [2, 2], [3, 2], [3, 3], [3, 2, 2], [3, 3, 2, 2], [3, 3, 3, 3, 2, 2]]); assert.deepEqual(squadSizes(4, 1), [1, 1, 1, 1]); assert.deepEqual(squadSizes(0, 3), [])
for (let n = 1; n <= 16; n++) {
  const p = Array.from({ length: n }, (_, i) => 'p' + i), b = Array.from({ length: FILL - n }, (_, i) => 'b' + i), to = dealSquads(p, b), by = new Map(); for (const [id, t] of to) by.set(t, [...by.get(t) || [], id])
  assert.equal(to.size, FILL); assert.equal(by.size, 6, n + ' people'); for (const s of by.values()) assert.equal(s.length, 3)
  for (let i = 1; i < n; i++) assert.ok(to.get(p[i]) - to.get(p[i - 1]) <= 1 && to.get(p[i]) >= to.get(p[i - 1]), 'in the order they joined'); if (n > 1) assert.equal(to.get('p0'), to.get('p1'), 'friends together')
}
assert.equal(new Set(Array.from({ length: 12 }, (_, i) => squadName(i))).size, 12); assert.equal(squadName(-1), '')

function table(o = {}) {
  const M = new Match({ arena: new Arena(world), seed: 42, fill: 0, squad: 3, ...o }), log = [], g = { M, log, pull() { for (const e of M.drain()) { assert.ok(bytes(e[1]) < 3400, e[1].k + ' fits one packet'); log.push(e) } }, run(s, dt = .05) { for (let t = 0; t < s - 1e-9; t += dt) { M.step(dt); g.pull() } }, got: (k, to) => log.filter(e => e[1].k === k && (!to || e[0] === to)).map(e => e[1]), clear() { g.pull(); log.length = 0 }, say(id, m) { M.handle(id, m); g.pull() }, a: id => M.actors.get(id),
    hold(id, key) { const a = M.actors.get(id); a.slots[1] = { key, n: 1, mag: WEAPONS[key].mag }; a.sel = 1; a.lic = 2; a.cool = Object.create(null); a.reload = 0; return a }, kill(id, by = '') { M.hurt(M.actors.get(id), 999, by, by ? 'pump' : 'storm'); g.pull() },
    play(...ids) { for (const id of ids) M.join(id, { name: id.toUpperCase() }); g.say(ids[0], { k: 'start' }); g.run(M.plane.secs + .2); assert.equal(M.phase, 'play'); for (const id of ids) { M.handle(id, { k: 'land', v: 3 }); const a = M.actors.get(id); a.alive && spots(M, a) } g.clear() } }
  return g
}
const spots = (M, a) => { const s = M.spot(M.storm.nx, M.storm.nz, 0, M.storm.nr * .5); a.pose = [...s, 0, 0, 0, 0, F.ground, '']; a.poseAt = M.t }
const spots2 = (M, a) => { a.pose = [...M.spot(60, 130, 0, 200), 0, 0, 0, 0, F.ground, '']; a.poseAt = M.t }
const shot = (a, b, w, part = 0) => { const o = [a.pose[0], a.pose[1] + 1.6, a.pose[2]], d = [b.pose[0] - o[0], b.pose[1] + 1 - o[1], b.pose[2] - o[2]], l = Math.hypot(...d); return { k: 'fire', w, o, d: d.map(v => v / l), hits: [[b.id, part, l, 1]], b: [] } }

{ // solo and roam know nothing of squads
  for (const o of [{ squad: 1 }, { squad: 3, mode: 'roam' }, { squad: undefined }]) { const g = table(o); assert.equal(g.M.squad, 1); g.M.join('a', {}); g.M.join('b', {}); g.pull(); assert.ok(g.got('who').every(m => m.list.every(w => !('team' in w)))); assert.equal(g.M.matchMsg().squad, 1); assert.equal(g.M.ally(g.a('a'), g.a('b')), false) }
}
{ // nobody hurts their own squad: gun, stick, flying goose. The others are fair game
  const g = table(), M = g.M; g.play('a', 'b', 'c', 'x', 'y', 'z'); assert.deepEqual(['a', 'b', 'c', 'x', 'y', 'z'].map(i => g.a(i).team), [0, 0, 0, 1, 1, 1]); const a = g.hold('a', 'lever'), b = g.a('b'), x = g.a('x')
  const near = (q, dx) => { q.pose = [a.pose[0] + dx, a.pose[1], a.pose[2], 0, 0, 0, 0, F.ground, '']; q.poseAt = M.t }; near(b, 8); near(x, 8)
  g.say('a', shot(a, b, 'lever')); assert.equal(b.hp, 100); assert.equal(g.got('shot').length, 1, 'the gun still fires'); assert.equal(g.got('hit').length, 0); g.run(1); near(b, 8); near(x, 8); g.say('a', shot(a, x, 'lever')); assert.ok(x.hp < 100)
  g.run(1); near(b, 2); a.sel = 0; g.clear(); g.say('a', { k: 'swing', hit: { p: 'b' } }); assert.equal(b.hp, 100); assert.equal(g.got('swung')[0].hit, null); g.run(1); near(x, 2); const was = x.hp; g.say('a', { k: 'swing', hit: { p: 'x' } }); assert.equal(x.hp, was - STICK.dmg)
  g.run(1); x.hp = 100; near(b, 8); near(x, 8); g.hold('a', 'honker'); g.say('a', { ...shot(a, x, 'honker'), hits: [] }); g.run(.3); near(b, 8); near(x, 8); g.say('a', { k: 'boom', p: [x.pose[0], x.pose[1] + 1, x.pose[2]] }); assert.equal(b.hp, 100, 'my goose spares my squad'); assert.ok(x.hp < 100, 'and nobody else')
}
{ // beaten, waiting, back by glider; then the whole squad out
  const g = table(), M = g.M; g.play('a', 'b', 'c', 'x', 'y', 'z'); const a = g.a('a'), b = g.a('b'); a.lic = 1; a.kills = 2; g.hold('a', 'pump').lic = 1; g.clear()
  g.kill('a', 'x'); let d = g.got('down')[0]; assert.deepEqual([d.place, d.back, d.left], [0, SQUAD.wait, 5]); assert.equal(g.a('x').kills, 1); g.run(.2); assert.ok(g.got('me', 'a').at(-1).back > SQUAD.wait - 1); assert.equal(M.sides(), 2)
  g.say('a', { k: 'start' }); assert.equal(M.phase, 'play', 'somebody is coming back: the host cannot end it') // a is the host
  g.run(SQUAD.wait - 1); assert.equal(a.alive, false); g.run(1); assert.equal(a.alive, true); const s = g.got('spawn', 'all')[0]; assert.ok(s && s.id === 'a' && s.air === 1); assert.equal(a.phase, 'air'); assert.ok(dist(a, b) <= SQUAD.near + 2 || dist(a, g.a('c')) <= SQUAD.near + 2, 'over a squadmate'); assert.ok(a.pose[1] >= world.terrain(a.pose[0], a.pose[2]) + SQUAD.up - 1)
  assert.deepEqual([a.hp, a.shield, a.lic, a.kills, a.slots[1].key, a.slots.filter(Boolean).length, a.sel], [100, 0, 1, 2, SQUAD.kit, 2, 1]); assert.ok(a.ammo[WEAPONS[SQUAD.kit].ammo] > 0)
  const p = [a.pose[0], M.arena.ground(a.pose[0], a.pose[2]), a.pose[2], 0, 0, 0, 0, F.ground, '']; g.run(6); M.pose('a', p); assert.equal(a.phase, 'ground', 'and lands'); spots(M, a)
  g.clear(); g.kill('a'); g.kill('b'); assert.equal(g.got('wiped').length, 0); g.kill('c'); const w = g.got('wiped')[0]; assert.deepEqual([w.team, w.place, w.left], [0, 2, 1]); assert.deepEqual(['a', 'b', 'c'].map(i => [g.a(i).place, g.a(i).back]), [[2, 0], [2, 0], [2, 0]], 'nobody is left to come back to')
  assert.equal(M.phase, 'over'); const o = g.got('over')[0]; assert.equal(o.team, 1); assert.equal(o.name, squadName(1)); assert.deepEqual(o.names, ['X', 'Y', 'Z']); assert.equal(g.a('x').place, 1); g.run(SQUAD.wait + 2); assert.equal(a.alive, false, 'and nobody drops into a finished round')
  g.run(5); assert.equal(M.phase, 'warmup'); assert.ok([...M.actors.values()].every(q => q.alive && q.team === -1), 'dealt again next time')
}
{ // a beaten winner still wins; the door shuts at the storm phase; leaving counts as falling
  const g = table(), M = g.M; g.play('a', 'b', 'c', 'x', 'y', 'z', 'q'); assert.deepEqual(['a', 'b', 'c', 'x', 'y', 'z', 'q'].map(i => g.a(i).team), [0, 0, 0, 1, 1, 2, 2]); const safe = () => { for (const q of M.actors.values()) if (q.alive) { q.pose[0] = M.storm.x; q.pose[2] = M.storm.z; q.poseAt = M.t } }
  assert.equal(REDEPLOY, STORM.slice(0, SQUAD.last).reduce((n, s) => n + s.wait + s.move, 0)); while (M.armed() < REDEPLOY - 1) { safe(); g.run(1, .1) } assert.equal(M.open, true); g.clear(); g.kill('b'); assert.ok(g.a('b').back > 0); safe(); g.run(2, .1); assert.equal(M.open, false); assert.equal(g.got('feed').filter(m => /Redeploy is closed/.test(m.text)).length, 1, 'said once')
  g.clear(); g.kill('c'); assert.deepEqual([g.got('down')[0].back, g.a('c').back, g.a('c').place], [0, 0, 0]); for (let i = 0; i < 12; i++) { safe(); g.run(1, .1) } assert.equal(g.a('b').alive, true, 'who fell before it shut still comes back'); assert.equal(g.a('c').alive, false, 'who fell after does not')
  g.clear(); g.kill('x'); M.leave('y'); g.pull(); assert.deepEqual([g.got('wiped')[0].team, g.got('wiped')[0].place, g.a('x').place], [1, 3, 3], 'the last one standing left'); g.kill('z'); g.kill('q'); assert.equal(M.phase, 'over'); assert.deepEqual(['a', 'b', 'c'].map(i => g.a(i).place), [1, 1, 1], 'the whole squad wins'); assert.deepEqual(g.got('over')[0].names, ['A', 'B', 'C'])
}
{ // beaten while the plane still flies: the same rule, and it waits for a squadmate to jump
  const g = table(), M = g.M; for (const id of ['a', 'b', 'c', 'x', 'y', 'z']) M.join(id, {}); g.say('a', { k: 'start' }); g.run(6); g.say('a', { k: 'jump' }); const a = g.a('a'), down = () => { a.phase = 'ground'; spots2(M, a); g.kill('a', 'x') }; down(); assert.equal(M.phase, 'plane'); assert.ok(a.back > 0, 'not out for good'); g.run(SQUAD.wait + 2); assert.equal(a.alive, false, 'nobody to drop to yet'); assert.ok(a.back > 0)
  g.say('b', { k: 'jump' }); g.run(1.2); assert.equal(M.phase, 'plane'); assert.equal(a.alive, true, 'over the first one who jumped'); assert.equal(a.phase, 'air'); assert.ok(a.pose.slice(0, 3).every(Number.isFinite)); g.clear(); for (const i of ['x', 'y', 'z']) { g.say(i, { k: 'jump' }); g.a(i).phase = 'ground'; g.kill(i, 'a') } assert.deepEqual(g.got('wiped').map(w => [w.team, w.place]), [[1, 2]])
}
{ // the news that goes out ten times a second stays small with 16 people and two bots, in the plane and on the ground
  const g = table({ fill: FILL }), M = g.M; for (let i = 0; i < 16; i++) M.join('player-' + i, { name: 'x' }); M.host = 'player-0'; g.say('player-0', { k: 'start' }); let big = 0; for (let t = 0; t < 40; t++) { g.run(1); big = Math.max(big, bytes(M.snap())) } assert.equal(M.phase, 'play'); assert.ok(big < 3000, 'snap ' + big); console.log('16 people and', M.actors.size - 16, 'bots: snap', big, 'bytes')
}
{ // people who come late: a bot's seat beside their friends on the plane, an empty place by glider after it, else a squad of their own
  const g = table({ fill: 6 }), M = g.M; M.join('a', {}); g.say('a', { k: 'start' }); const mates = M.squadOf(0); assert.deepEqual(mates.map(q => q.bot).sort(), [false, true, true]); M.join('b', {}); assert.equal(g.a('b').team, 0, 'beside a friend'); assert.equal(M.actors.size, 6); assert.equal(M.squadOf(0).length, 3); g.run(M.plane.secs + .2); assert.equal(M.phase, 'play')
  M.join('c', {}); assert.equal(g.a('c').team, 2, 'all full: a new squad'); assert.equal(g.a('c').phase, 'ground'); M.join('d', {}); assert.equal(g.a('d').team, 2); assert.equal(g.a('d').phase, 'air', 'over the friend'); g.pull(); assert.ok(M.full('d').every(m => bytes(m) < 3400)); while (M.armed() < STORM[0].wait + 1) { for (const q of M.actors.values()) q.hp = 100; g.run(1, .1) } M.join('e', {}); assert.equal(g.a('e').alive, false); assert.equal(g.a('e').team, -1)
}

{ // whole rounds with real bots: nobody shoots their own, everybody lands near their captain, a squad wins
  const ends = []; let own = 0, hits = 0, back = 0, far = 0, seen = 0, slow = 0
  for (const seed of process.env.SEEDS?.split(",").map(Number) || [3]) {
    const M = new Match({ arena: new Arena(world), seed, squad: 3, fill: FILL - 1, solo: true, names: BOT_NAMES, botLook, brains: (m, a, s) => brain(m, a, s) }); M.join('b-boss', { name: 'Boss', bot: true }); M.host = 'b-boss'; const hurt = M.hurt.bind(M); M.hurt = (a, n, by, w, h) => { const q = by && M.actors.get(by); if (q && M.phase === 'play') { hits++; if (M.ally(a, q)) own++ } hurt(a, n, by, w, h) }
    let t = 0, over = null, big = 0; const t0 = performance.now(); for (; t < 620 && !over; t += .05) { M.step(.05); for (const [, m] of M.drain()) { if (m.k === 'over') over = m; if (m.k === 'spawn' && m.air) back++ } if (Math.round(t * 20) % 40 === 0) { big = Math.max(big, bytes(M.snap())); if (M.phase === 'play' && M.armed() > 25) for (const a of M.actors.values()) { if (!a.alive || a.phase !== 'ground') continue; const c = M.squadOf(a.team).find(q => q.alive); if (c === a || c.phase !== 'ground') continue; seen++; if (dist(a, c) > 90) far++ } } }
    slow = Math.max(slow, performance.now() - t0); assert.ok(over, 'the round ends'); assert.ok(over.names.length === 3 && over.time > 60, JSON.stringify(over)); assert.ok(big < 3000, 'snap ' + big); assert.equal(new Set([...M.actors.values()].filter(a => a.place === 1).map(a => a.team)).size, 1); assert.deepEqual([...new Set([...M.actors.values()].map(a => a.place))].sort(), [1, 2, 3, 4, 5, 6]); ends.push(over.name + ' in ' + Math.round(over.time) + ' s')
  }
  assert.equal(own, 0, 'bots never hit their own squad'); assert.ok(hits > 40); assert.ok(back > 3, 'some came back: ' + back); assert.ok(far / seen < .25, `squads hold together: ${far} of ${seen} looks were over 90 m apart`)
  console.log(`${ends.length} round with bots: ${ends.join(', ')}. ${hits} hits, 0 on their own, ${back} drops back in, ${Math.round(far / seen * 100)}% of the time over 90 m from the captain; slowest round ${(slow / 1000).toFixed(1)} s of computing`)
}
console.log('teams ok', ((performance.now() - T0) / 1000).toFixed(1) + ' s')
