// node tools/royale/test-bots.mjs [seed ...] : whole matches with 17 computer players in the real city, faster than real time. Under 20 s. -v prints every bot.
import assert from 'node:assert/strict'
import { arena as A, world } from './city.mjs'
import { Match } from '../../src/royale/match.js'
const { brain, botLook, BOT_NAMES, temper, body } = await import(process.env.BOTS || '../../src/royale/bots.js')
import { WEAPONS, F, AREA, mulberry, cleanText } from '../../shared/royale.js'
import { cleanLook } from '../../shared/online.js'
import { inRing } from '../../src/core/data.js'
const V = process.argv.includes('-v'), seeds = process.argv.slice(2).map(Number).filter(Boolean); if (!seeds.length) seeds.push(11, 7, 5)
{ // names, looks, skill
  assert.ok(BOT_NAMES.length >= 30 && new Set(BOT_NAMES).size === BOT_NAMES.length); for (const n of BOT_NAMES) assert.equal(cleanText(n, 20), n, n + ' fits a name tag')
  const r = mulberry(3), tops = new Set(); for (let i = 0; i < 200; i++) { const l = botLook(r), c = cleanLook(l); assert.equal(l.kid, false); assert.ok(l.height >= 1.7); assert.deepEqual(c, { ...c, ...l }, 'a look the game keeps as it is'); tops.add(l.top + l.topColor) } assert.ok(tops.size > 40)
  let good = 0; for (let i = 0; i < 1e4; i++) if (temper(.15 + r() * .75) > .7) good++; assert.ok(good / 1e4 * 17 > 1 && good / 1e4 * 17 < 2.2, 'one or two good ones in a match')
  const h = body([0, 1.62, 0], [0, 0, -1], [0, 0, -10, 0, 0, 0, 0, 1, '']); assert.equal(h.head, 1); assert.ok(Math.abs(h.t - 9.8) < .01); assert.equal(body([0, 1, 0], [0, 0, -1], [0, 0, -10, 0, 0, 0, 0, 1, '']).head, 0); assert.ok(body([0, 1, 0], [0, 0, -1], [1, 0, -10, 0, 0, 0, 0, 1, '']).t > 1e8) }
const inside = p => { const b = A.roofAt(p[0], p[2]); return b && p[1] < b.top - .6 && inRing(p[0], p[2], b.ring) ? b : null }
let frames = 0, ms = 0, worst = 0, fails = []; const t00 = performance.now()
for (const seed of seeds) {
  const M = new Match({ arena: A, seed, solo: true, brains: brain, names: BOT_NAMES, botLook }), log = new Map(), human = 'p1', S = { shots: 0, builds: 0, says: [], lic: [0, 0, 0], hitHuman: 0, firstHit: 0, hits: 0, downs: [], jumps: new Set(), sites: new Set(), spots: new Set(), guns: 0, landed: 0, doubles: 0, ate: 0, opened: 0, wet: 0 }
  const takes = new Map(), H = M.handle.bind(M); M.handle = (id, m) => { if (m.k === 'take') takes.set(id, (takes.get(id) || 0) + 1); H(id, m) }
  M.join(human, { name: 'Tester', look: {} }); const me = M.actors.get(human); let landT = 0, over = null; const dt = 1 / 60, t0 = performance.now()
  for (let i = 0; i < 60 * 560 && !over; i++) {
    // the scripted person: jumps, floats down, then walks in small circles where they land
    if (me.phase === 'plane' && M.pt > M.plane.secs * .45) M.handle(human, { k: 'jump' })
    if (me.alive && me.phase === 'air') { const p = me.pose, g = A.ground(p[0], p[2], p[1]), y = Math.max(g, p[1] - 20 * dt); M.pose(human, [p[0], y, p[2], 0, 0, 0, -20, y <= g ? F.ground : F.dive, '']); if (y <= g) { M.handle(human, { k: 'land', v: 0 }); landT = M.t } }
    else if (me.alive && me.phase === 'ground' && i % 6 === 0) { const p = me.pose, a = M.t * .8, q = { x: p[0] + Math.sin(a) * .4, z: p[2] - Math.cos(a) * .4 }; A.collide(q, .36, p[1]); M.pose(human, [q.x, A.ground(q.x, q.z, p[1]), q.z, a, 0, 4, 0, F.ground, '']); if (M.storm && Math.hypot(q.x - M.storm.x, q.z - M.storm.z) > M.storm.r - 5) { const s = M.storm, x = s.x - q.x, z = s.z - q.z, L = Math.hypot(x, z); const n = { x: q.x + x / L * .8, z: q.z + z / L * .8 }; M.pose(human, [n.x, A.ground(n.x, n.z, 1e9), n.z, a, 0, 8, 0, F.ground, '']) } }
    const a = performance.now(); M.step(dt); const b = performance.now() - a; if (M.phase === 'play') { frames++; ms += b; if (b > worst) worst = b }
    for (const [, m] of M.drain()) { if (m.k === 'shot') S.shots++; else if (m.k === 'say') S.says.push(m.text); else if (m.k === 'build') S.builds += m.add.length; else if (m.k === 'lic') S.lic[m.lic]++; else if (m.k === 'opened') S.opened++; else if (m.k === 'over') over = m; else if (m.k === 'down') S.downs.push([Math.round(M.t - M.playAt), M.actors.get(m.id)?.name, m.by ? M.actors.get(m.by)?.name : 'storm', m.w]); else if (m.k === 'hit' && m.id === human && m.by && m.by !== human) { if (!S.firstHit) S.firstHit = M.t - landT; S.hitHuman += m.n } }
    if (i % 6) continue // look at the bodies ten times a second
    for (const c of M.actors.values()) { if (!c.bot || !c.alive) continue; const p = c.pose; let l = log.get(c.id); if (!l) log.set(c.id, l = { x: p[0], z: p[2], t: M.t, land: 0, gun: 0, stuck: 0, last: c.phase, skill: c.brain?.s, dist: 0, px: p[0], pz: p[2] })
      if (!c.brain) fails.push(seed + ' ' + c.name + ' lost its brain'); if (!p.every((v, i) => i === 8 || Number.isFinite(v))) fails.push(c.name + ' NaN')
      if (l.last === 'plane' && c.phase === 'air') { S.jumps.add(Math.round(M.pt)); if (c.brain?.site) S.sites.add(c.brain.site[0]) } l.last = c.phase
      if (c.phase !== 'ground') { l.t = M.t; l.x = p[0]; l.z = p[2]; continue } if (!l.land) { l.land = M.t; S.spots.add(Math.round(p[0] / 120) + ',' + Math.round(p[2] / 120)) }
      if (!l.gun && c.slots.some(s => s && WEAPONS[s.key])) l.gun = M.t - l.land; if (p[7] & F.double) S.doubles++; if (p[7] & F.swim) S.wet++; if (c.use) S.ate++
      l.dist += Math.hypot(p[0] - l.px, p[2] - l.pz); l.px = p[0]; l.pz = p[2]
      const g = world.heightAt(p[0], p[2], p[1]); if (p[1] < g - .25 && !(p[7] & F.swim)) fails.push(`${seed} ${c.name} under the ground by ${(g - p[1]).toFixed(2)} at ${p[0] | 0},${p[2] | 0}`); const b = inside(p); if (b) fails.push(`${seed} ${c.name} inside a building at ${p[0].toFixed(1)},${p[2].toFixed(1)} y ${p[1].toFixed(1)} top ${b.top.toFixed(1)}`)
      const B = c.brain; if (!B) continue; if (!(B.wv > .5) || B.mode === 'fight' || B.mode === 'stick' || Math.hypot(p[0] - l.x, p[2] - l.z) > 1.5) { l.t = M.t; l.x = p[0]; l.z = p[2] } else { const s = M.t - l.t; if (s > l.stuck) { l.stuck = s; l.at = `${B.mode} ${p[0].toFixed(0)},${p[2].toFixed(0)}` } } }
  }
  const secs = M.t - M.playAt, bots = [...log.values()], landed = bots.filter(l => l.land), armed = landed.filter(l => l.gun && l.gun < 45).length, stuck = bots.reduce((a, l) => l.stuck > a.stuck ? l : a), dist = bots.reduce((a, l) => a + l.dist, 0) / bots.length, most = Math.max(...takes.values())
  console.log(`seed ${seed}: ${over?.name || 'nobody'} wins after ${secs.toFixed(0)} s; ${landed.length} landed in ${S.spots.size} places (${S.sites.size} named), jumps at ${S.jumps.size} moments; gun within 45 s ${armed}/${landed.length}; longest stuck ${stuck.stuck.toFixed(1)} s (${stuck.at || ''}); walked ${dist.toFixed(0)} m each; ${S.shots} shots, ${S.builds} pieces, ${S.opened} chests, ${S.doubles} double-jump samples, RPAL ${S.lic[1]} Prohibited ${S.lic[2]}, ${S.says.length} lines, most takes by one bot ${most}; person: first hit ${S.firstHit.toFixed(1)} s after landing, ${S.hitHuman} damage, place ${me.place}; swam ${S.wet}; ${((performance.now() - t0) / 1000).toFixed(1)} s to run`)
  if (V) { for (const d of S.downs) console.log('  ', ...d); console.log(S.says.join(' | ')); for (const [id, l] of log) console.log(id, l) }
  try { assert.ok(over && over.winner, 'one winner'); assert.ok(secs > 120 && secs < 440, 'length ' + secs); assert.ok(armed >= landed.length * .75, 'guns'); assert.ok(stuck.stuck < 8, 'stuck'); assert.ok(S.spots.size >= 6 && S.jumps.size >= 5, 'spread'); assert.ok(S.shots > 60 && S.builds >= 3 && S.opened > 5, 'busy'); assert.ok(most <= 60, 'one bot took things ' + most + ' times') } catch (e) { fails.push(seed + ': ' + e.message) }
  if (seed === seeds[0]) { // the winner celebrates, then a new round with new brains
    const old = [...M.actors.values()].find(a => a.bot).brain; for (let i = 0; i < 60 * 24; i++) { M.step(dt); for (const [, m] of M.drain()) if (m.k === 'react') S.party = 1 } const b = [...M.actors.values()].filter(a => a.bot); if (!S.party || M.round !== 2 || b.some(a => !a.brain || a.brain === old || !a.alive)) fails.push('the next round did not start well') }
  if (S.firstHit && S.firstHit < 4) fails.push(seed + ': the person was hit at once'); S.seen = S.hitHuman; seeds.hit = (seeds.hit || 0) + S.hitHuman
}
{ // a full bag of empty guns, no rounds, and only empty guns on the ground: leave them lying
  const M = new Match({ arena: A, seed: 9, mode: 'roam', solo: true, fill: 2, brains: brain, names: BOT_NAMES, botLook }); M.join('p1', { name: 'Tester' }); const b = [...M.actors.values()].find(a => a.bot), p = b.pose; M.loot.clear(); M.chests.clear()
  for (let i = 1; i < 6; i++) b.slots[i] = { key: ['rimfire', 'pump', 'double', 'lever', 'carbine'][i - 1], n: 1, mag: 0 }; b.sel = 1; for (let i = 0; i < 6; i++) M.lay(['lever', 'pump', 'bolt'][i % 3], 1, p[0] + Math.sin(i) * 2, p[1], p[2] + Math.cos(i) * 2, 0)
  let n = 0; const H = M.handle.bind(M); M.handle = (id, m) => { if (m.k === 'take') n++; H(id, m) }; for (let i = 0; i < 60 * 40; i++) M.step(1 / 60); console.log('empty guns: ' + n + ' takes in 40 s'); if (n > 3) fails.push('swaps empty guns for ever: ' + n) }
{ // roam: friendly until shot at, comes back after going down
  const M = new Match({ arena: A, seed: 5, mode: 'roam', solo: true, brains: brain, names: BOT_NAMES, botLook }); M.join('p1', { name: 'Tester' }); let downs = 0, back = 0; const at = new Map(), dead = new Set()
  for (let i = 0; i < 60 * 90; i++) { M.step(1 / 60); for (const [, m] of M.drain()) if (m.k === 'down') downs++; if (i === 1200) for (const a of M.actors.values()) if (a.bot && dead.size < 4) { dead.add(a); M.hurt(a, 500, '', 'fall') } if (i === 2400) for (const a of dead) { if (a.alive && a.brain) back++; at.set(a.id, a.pose.slice(0, 3)) } }
  let moved = 0; for (const a of dead) if (a.alive && Math.hypot(a.pose[0] - at.get(a.id)[0], a.pose[2] - at.get(a.id)[2]) > 3) moved++; console.log(`roam: ${downs} went down, ${back}/4 back, ${moved}/4 walking again`); if (back < 3 || moved < 2) fails.push('roam: bots do not come back') }
console.log(`brains and match: ${(ms / frames).toFixed(3)} ms a frame on average, worst ${worst.toFixed(1)} ms; ${((performance.now() - t00) / 1000).toFixed(1)} s in total`)
if (seeds.hit === 0) fails.push('nobody ever hurt the person'); if (ms / frames > 2) fails.push('too slow')
if (fails.length) { console.error([...new Set(fails)].slice(0, 25).join('\n')); process.exit(1) } console.log('bots ok')
