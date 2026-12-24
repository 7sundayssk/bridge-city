// node tools/royale/test-rewind.mjs (TABLE=1: only the table) : is a hit fair when the news is late? Two games and a host with a slow wire between them, no screen, under 20 s.
// The shooter fires at what their screen shows. "refused" = the shot went through the body on the screen and the host said no (a true hit lost).
// "false" = the shot passed .5 to 3 m beside that body, the shooter claimed a hit anyway, and the host said yes.
import assert from 'node:assert/strict'
import { world } from './city.mjs'
import { Arena } from '../../src/royale/arena.js'; import { Match } from '../../src/royale/match.js'
import * as Smooth from '../../src/royale/smooth.js'
import { AREA, F, mulberry } from '../../shared/royale.js'
const SPEEDS = [5.2, 8.2, 13, 30], DELAYS = [0, 80, 150, 250, 350], DT = 1 / 60, BEHIND = .14, FLUSH = .066, JITTER = .02, GUN = 'bolt', BODY = .41, Y = 40
const copy = o => JSON.parse(JSON.stringify(o)), arena = new Arena(world)

// One cell of the table. bot: the host moves the target itself and tells the others 10 times a second; else the target is a person whose own game sends 12 poses a second.
export function cell({ speed, delay, bot, shots = 60, seed = 1 }) {
  const R = mulberry(seed * 7919 + speed * 100 + delay + (bot ? 5 : 0)), M = new Match({ arena, seed: 5, mode: 'roam', fill: 0 }), a = M.join('a', {}), t = M.join('t', { bot }), D = delay / 1000, OFF = 1234.5 // the shooter's clock has nothing to do with the host's
  const X = AREA.x, Z = AREA.z, leg = 1.3 * speed, at = T => { const u = ((T * speed / leg + .5) % 2 + 2) % 2; return X + (u < 1 ? u - .5 : 1.5 - u) * leg } // runs to and fro, 1.3 s each way, 40 m in front of the shooter
  a.pose = [X, Y, Z + 40, 0, 0, 0, 0, F.ground | F.aim, GUN]; a.phase = t.phase = 'ground'; t.pose = [at(0), Y, Z, 0, 0, 0, 0, F.ground, ''] // both are in place from the start
  const wires = [], wire = () => { let last = 0; const q = []; wires.push(q); return { send(T, m) { last = Math.max(last, T + D + R() * JITTER); q.push([last, copy(m)]) }, take(T) { const l = []; while (q.length && q[0][0] <= T) l.push(q.shift()[1]); return l } } }
  const toHost = wire(), toShooter = wire(), snaps = wire(), shotsUp = wire(), buf = [], s = { x: 0, y: 0, z: 0 }, out = { true: [0, 0], false: [0, 0] }
  let nextPose = 0, nextSnap = 0, nextShot = 1.5, nextFlush = 0, n = 0, bundle = [], done = 0; M.drain()
  for (let T = 0; done < shots * 2 && T < 200; T += DT) {
    const pose = [at(T), Y, Z, 0, 0, speed, 0, F.ground, '']
    if (bot) { for (let i = 0; i < 9; i++) t.pose[i] = pose[i]; t.poseAt = M.t } else if (T >= nextPose) { nextPose = T + .083; const p = pose.map(v => typeof v === 'number' ? Math.round(v * 100) / 100 : v); toHost.send(T, p); toShooter.send(T, p) }
    M.step(DT); t.hp = 100; t.alive = a.alive = true
    for (const p of toHost.take(T)) M.pose('t', p)
    if (T >= nextSnap) { nextSnap = T + .1; snaps.send(T, M.snap()) }
    // the shooter's game: the same steps as play.js
    const L = T + OFF
    for (const p of toShooter.take(T)) Smooth.pushPose(buf, L, p)
    for (const m of snaps.take(T)) { for (const b of m.b) if (b[0] === 't') Smooth.pushPose(buf, L, b.slice(1, 10), m.t); for (const h of m.h) if (h[0] === 't') Smooth.heardAt?.(buf, h[3], h[4], h[5]) }
    if (T >= nextShot && n < shots * 2 && Smooth.samplePose(buf, L - BEHIND, s)) {
      nextShot = T + .13 + R() * .12; const good = n++ % 2 === 0, side = (good ? R() * BODY * .95 : BODY + .5 + R() * 2.5) * (R() < .5 ? -1 : 1), o = [X, Y + 1.6, Z + 40], d = [s.x + side - o[0], s.y + .1 + R() * 1.3 - o[1], s.z - o[2]], l = Math.hypot(...d)
      bundle.push({ k: 'fire', w: GUN, o, d: d.map(v => Math.round(v / l * 1e4) / 1e4), hits: [[t.id, 0, Math.round(l * 10) / 10, 1, s.at]], b: [], good })
    }
    if (T >= nextFlush) { nextFlush = T + FLUSH; for (const m of bundle) shotsUp.send(T, m); bundle = [] }
    for (const m of shotsUp.take(T)) { a.slots[1] = { key: GUN, n: 1, mag: 4 }; a.sel = 1; a.cool = {}; a.bloom = 0; M.drain(); M.handle('a', m); const yes = M.drain().some(e => e[1].k === 'hit'), k = out[m.good]; k[0]++; if (yes) k[1]++; done++ }
  }
  assert.equal(done, shots * 2, 'every shot arrived'); return { refused: 1 - out.true[1] / out.true[0], false: out.false[1] / out.false[0] }
}
export function table(bot, shots) {
  const pc = v => (Math.round(v * 100) + '%').padStart(4), rows = SPEEDS.map(speed => DELAYS.map(delay => cell({ speed, delay, bot, shots })))
  console.log(`\n${bot ? 'a bot' : 'a person'} as the target: true hits refused / false hits accepted\n  m/s ` + DELAYS.map(d => (d + ' ms').padStart(13)).join('')); rows.forEach((r, i) => console.log(String(SPEEDS[i]).padStart(5) + ' ' + r.map(c => (pc(c.refused) + ' /' + pc(c.false)).padStart(13)).join('')))
  return rows
}
const T0 = performance.now(), people = table(false), bots = table(true), all = [...people, ...bots].flat(), mean = k => Math.round(all.reduce((n, c) => n + c[k], 0) / all.length * 100)
console.log(`\nover the whole table: ${mean('refused')}% of true hits refused, ${mean('false')}% of false hits accepted (${((performance.now() - T0) / 1000).toFixed(1)} s)`)

// what the table has to say as long as the news is young enough for the rewind: 150 ms each way for a person, 80 for a bot (its place comes by way of the host, so it is one trip older)
if (!process.env.TABLE) {
  const run = SPEEDS.indexOf(13); for (const [rows, reach] of [[people, 2], [bots, 1]]) for (let i = 0; i < SPEEDS.length; i++) for (let k = 0; k <= reach; k++) { const c = rows[i][k], n = `${SPEEDS[i]} m/s, ${DELAYS[k]} ms`; assert.ok(c.refused <= .05, n + ': refused ' + c.refused); assert.ok(c.false <= (i <= run ? .3 : .45), n + ': false ' + c.false) }
  assert.ok(mean('false') <= 22 && mean('refused') <= 42)

  // what a shot may claim. The target runs 10 m/s along x; the shot goes where it was `ago` seconds before, and says `at`
  const M = new Match({ arena, seed: 5, mode: 'roam', fill: 0 }), a = M.join('a', {}), t = M.join('t', {}), X = AREA.x, Z = AREA.z; a.pose = [X, Y, Z + 40, 0, 0, 0, 0, F.ground | F.aim, GUN]; a.phase = t.phase = 'ground'; t.pose = [X, Y, Z, 0, 0, 0, 0, F.ground, '']; t.poseAt = M.t; const x0 = X - 10 * M.t
  const run1 = s => { for (let i = 0; i < s * 60; i++) { M.step(1 / 60); t.hp = 100; if (i % 5 === 0) M.pose('t', [x0 + 10 * M.t, Y, Z, 0, 0, 10, 0, F.ground, '']) } M.pose('t', [x0 + 10 * M.t, Y, Z, 0, 0, 10, 0, F.ground, '']) }
  const hit = (ago, at, extra = []) => { a.slots[1] = { key: GUN, n: 1, mag: 4 }; a.sel = 1; a.cool = {}; a.bloom = 0; t.hp = 100; const o = [X, Y + 1.6, Z + 40], d = [x0 + 10 * (M.t - ago) - X, -.7, -40], l = Math.hypot(...d); M.drain(); M.handle('a', { k: 'fire', w: GUN, o, d: d.map(v => v / l), hits: [['t', 0, l, 1, ...at === undefined ? [] : [at], ...extra]], b: [] }); return M.drain().some(e => e[1].k === 'hit') }
  run1(.3); assert.ok(hit(0), 'no time said: now'); assert.ok(!hit(.25), 'no time said, aimed at the past'); run1(1)
  assert.ok(hit(.1, M.t - .1) && hit(.2, M.t - .2) && hit(.33, M.t - .33), 'the past, honestly'); assert.ok(!hit(0, M.t - .3), 'a shot is judged where it says it looked'); assert.ok(!hit(.6, M.t - .6), 'never further back than .35 s'); assert.ok(hit(.35, M.t - 50), 'an old claim is held to .35 s'); assert.ok(hit(.35, -1e300))
  for (const bad of [NaN, Infinity, M.t + 5, 1e300, '1', String(M.t - .3), null, true, {}, [], [M.t - .3], { valueOf: () => M.t - .3 }]) { assert.ok(hit(0, bad), 'now, for ' + String(bad)); assert.ok(!hit(.3, bad), 'not the past, for ' + String(bad)) }
  assert.ok(hit(.3, -Infinity) , 'long ago is held to .35 s'); assert.ok(hit(.1, M.t - .1, ['x', NaN, {}]), 'more fields change nothing')
  // a thousand poses a second do not wash the past away
  for (let i = 0; i < 1000; i++) M.pose('t', [x0 + 10 * M.t + (i % 2) * .01, Y, Z, 0, 0, 10, 0, F.ground, '']); assert.ok(hit(.25, M.t - .25), 'the past survives a flood')
  // somebody who was put elsewhere has no past there
  t.pose = [x0 + 10 * M.t, Y, Z, 0, 0, 0, 0, F.ground, '']; M.put(t, [X + 200, Y, Z]); assert.ok(!hit(.1, M.t - .1), 'gone from where they were'); assert.ok(M.actors.get('t').pose.slice(0, 3).every(Number.isFinite))
  // the shooter's side: which moment is on the screen
  const b = [], s = {}; for (let i = 0; i < 10; i++) Smooth.pushPose(b, 100 + i * .08, [i, 0, 0, 0, 0, 10, 0, 1, '']); Smooth.samplePose(b, 100.6, s); assert.equal(s.at, undefined, 'not known before the host said so'); Smooth.heardAt(b, 7.4, 5, 0); Smooth.samplePose(b, 100.6, s); assert.ok(Math.abs(s.at - 7.6) < 1e-9, 'the host heard 5 at 7.4, so now is 7.6: ' + s.at)
  Smooth.heardAt(b, NaN, 6, 0); Smooth.heardAt(b, 'x', 6, 0); Smooth.heardAt(b, 9, NaN, 0); Smooth.heardAt([], 9, 1, 1); Smooth.samplePose(b, 100.6, s); assert.ok(Math.abs(s.at - 7.6) < 1e-9, 'nonsense from the host changes nothing')
  const c = []; Smooth.pushPose(c, 5, [0, 0, 0, 0, 0, 10, 0, 1, ''], 50); Smooth.pushPose(c, 5.1, [1, 0, 0, 0, 0, 10, 0, 1, ''], 50.1); Smooth.samplePose(c, 5.05, s); assert.ok(Math.abs(s.at - 50.05) < 1e-9 && Math.abs(s.x - .5) < 1e-9); Smooth.samplePose(c, 5.2, s); assert.ok(Math.abs(s.at - 50.2) < 1e-9 && Math.abs(s.x - 2) < 1e-9, 'a guess ahead is a moment ahead')
  console.log('rewind ok')
}
