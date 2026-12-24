// node tools/royale/test-arena.mjs : building grid and city physics, under 10 s
import assert from 'node:assert/strict'
import { arena as A, world } from './city.mjs'
import { CELL, H, topAt, rayPiece, pushOut, touches, keyOf } from '../../shared/royale-build.js'
import { SITES, AREA, stormAt, STORM, cleanPose, damageAt, WEAPONS } from '../../shared/royale.js'
let id = 1; const put = p => { p.id = id++; p.hp = 100; return A.add(p) }
// open ground near City Hall
let spot = null; for (let i = 0; i < 4000 && !spot; i++) { const x = AREA.x + Math.cos(i) * i * .1, z = AREA.z + Math.sin(i) * i * .1; if (!world.collide({ x, z, y: 0 }, 9, world.terrain(x, z)) && !A.roofAt(x, z) && !world.isWater(x, z)) spot = [x, z] }
const [x, z] = spot, y = A.ground(x, z)
const w = A.place('wall', x, y, z, 0, 0); assert.ok(w); assert.equal(w.r, 0); put(w); assert.equal(A.place('wall', x, y, z, 0, 0).y, Math.round((w.y + H) * 20) / 20, 'a second wall stacks')
{ const Z = w.cz * CELL, X = (w.cx + .5) * CELL; let h = A.trace(X, w.y + 1, Z + 2, X, w.y + 1, Z - 2); assert.equal(h.kind, 'build'); assert.ok(Math.abs(h.t - .5) < 1e-6); assert.equal(h.nz, 1)
  const p = { x: X, z: Z + .1 }; assert.ok(A.collide(p, .36, w.y)); assert.ok(p.z > Z + .4, 'pushed clear of the wall'); assert.ok(!pushOut(w, { x: X, z: Z + .1 }, .36, w.y + H, 1.8), 'free on top') }
for (let f = 0; f < 4; f++) { const r = A.place('ramp', x + 60, A.ground(x + 60, z), z, f * Math.PI / 2, 0); if (!r) continue; const cx = (r.cx + .5) * CELL, cz = (r.cz + .5) * CELL, d = [[0, -1], [1, 0], [0, 1], [-1, 0]][f]; assert.ok(topAt(r, cx + d[0] * 1.9, cz + d[1] * 1.9) > topAt(r, cx - d[0] * 1.9, cz - d[1] * 1.9) + 2.5, 'ramp climbs away from you ' + f)
  const t = rayPiece(r, cx, r.y + 6, cz, cx, r.y - 1, cz); assert.ok(Math.abs(r.y + 6 - 7 * t - (r.y + H / 2)) < .05) }
// climb a ramp, walk onto a floor
{ const g = A.ground(x, z), a = put(A.place('ramp', x, g, z, Math.PI, 0)); const fx = (a.cx + .5) * CELL, fz = (a.cz + .5) * CELL; let Y = a.y; for (let s = -1.9; s < 2; s += .1) { const n = A.ground(fx, fz + s, Y); assert.ok(n - Y < .6); Y = n } assert.ok(Y > a.y + H - .3)
  const f = A.place('floor', fx, Y, fz, Math.PI, 0); assert.ok(f, 'floor off the top'); assert.ok(touches(a, f)); assert.ok(Math.abs(f.y - a.y - H) < .11, 'lines up ' + (f.y - a.y)) }
// roofs of the real city
let roofs = 0; for (const [n, sx, sz] of SITES) { const g = A.ground(sx, sz), b = A.roofAt(sx, sz); if (b) { roofs++; assert.equal(g, Math.max(b.top, world.terrain(sx, sz))) } assert.ok(Number.isFinite(g), n); assert.ok(Math.hypot(sx - AREA.x, sz - AREA.z) < AREA.r, n + ' is on the map') }
{ let t = performance.now(); for (let i = 0; i < 2000; i++) { const a = Math.random() * 6.28, r = Math.random() * 700, X = AREA.x + Math.cos(a) * r, Z = AREA.z + Math.sin(a) * r, b = Math.random() * 6.28; A.trace(X, A.ground(X, Z) + 1.6, Z, X + Math.cos(b) * 200, A.ground(X, Z) + 3, Z + Math.sin(b) * 200) } console.log('trace 200 m', ((performance.now() - t) / 2).toFixed(1), 'us'); t = performance.now(); for (let i = 0; i < 20000; i++) A.ground(AREA.x + (i % 700) - 350, AREA.z + (i * 7 % 700) - 350, 40); console.log('ground', ((performance.now() - t) / 20).toFixed(1), 'us') }
{ const c = STORM.map(() => [10, 20]); let last = 1e9; for (let t = 0; t < 600; t += 5) { const s = stormAt(t, c); assert.ok(s.r <= last + 1e-6); last = s.r } assert.equal(last, 0) }
assert.equal(cleanPose([1, 2, 3, 4, 5, 6, 7, 8]), null); assert.equal(cleanPose([1, 2, 3, 0, 0, 0, 0, 9999, 'nuke'])[8], ''); assert.ok(damageAt(WEAPONS.bolt, 10, true) > 200)
console.log('arena ok, roofs under named sites:', roofs, 'open spot', spot.map(Math.round))
