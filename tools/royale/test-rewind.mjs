// node tools/royale/test-rewind.mjs : is a hit fair when the news is late? Two games and a host with a slow wire between them, no screen, under 20 s.
// The shooter fires at what their screen shows. "refused" = the shot went through the body on the screen and the host said no (a true hit lost).
// "false" = the shot passed .5 to 3 m beside that body, the shooter claimed a hit anyway, and the host said yes.
import assert from 'node:assert/strict'
import { world } from './city.mjs'
import { Arena } from '../../src/royale/arena.js'; import { Match } from '../../src/royale/match.js'
import * as Smooth from '../../src/royale/smooth.js'
import { AREA, WEAPONS, F, mulberry } from '../../shared/royale.js'
const SPEEDS = [5.2, 8.2, 13, 30], DELAYS = [0, 80, 150, 250, 350], DT = 1 / 60, BEHIND = .14, FLUSH = .066, JITTER = .02, GUN = 'bolt', BODY = .41, Y = 40
const copy = o => JSON.parse(JSON.stringify(o)), arena = new Arena(world)

// One cell of the table. bot: the host moves the target itself and tells the others 10 times a second; else the target is a person whose own game sends 12 poses a second.
export function cell({ speed, delay, bot, shots = 60, seed = 1 }) {
  const R = mulberry(seed * 7919 + speed * 100 + delay + (bot ? 5 : 0)), M = new Match({ arena, seed: 5, mode: 'roam', fill: 0 }), a = M.join('a', {}), t = M.join('t', { bot }), D = delay / 1000, OFF = 1234.5 // the shooter's clock has nothing to do with the host's
  const X = AREA.x, Z = AREA.z, leg = 1.3 * speed, at = T => { const u = ((T * speed / leg + .5) % 2 + 2) % 2; return X + (u < 1 ? u - .5 : 1.5 - u) * leg } // runs to and fro, 1.3 s each way, 40 m in front of the shooter
  a.pose = [X, Y, Z + 40, 0, 0, 0, 0, F.ground, GUN]; a.phase = t.phase = 'ground'; t.pose = [at(0), Y, Z, 0, 0, 0, 0, F.ground, ''] // both are in place from the start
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
    for (const m of shotsUp.take(T)) { a.slots[1] = { key: GUN, n: 1, mag: 4 }; a.sel = 1; a.cool = {}; M.drain(); M.handle('a', m); const yes = M.drain().some(e => e[1].k === 'hit'), k = out[m.good]; k[0]++; if (yes) k[1]++; done++ }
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
