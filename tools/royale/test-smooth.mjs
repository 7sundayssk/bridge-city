// Drawing other players between network updates: node tools/royale/test-smooth.mjs
import assert from 'assert'; import { pushPose, samplePose } from '../../src/royale/smooth.js'
const P = (x, z, sp = 0) => [x, 9, z, 0, 0, sp, 0, 1, ''], at = (b, t) => { const s = {}; samplePose(b, t, s); return s }
// running at 7 m/s, 15 updates a second: smooth, never backwards, never far off
let b = [], last = -1; for (let k = 0; k < 60; k++) { const t = k / 15; pushPose(b, t, P(7 * t, 0, 7)); const s = at(b, t - .1); if (k > 3) { assert(s.x >= last - 1e-9, 'never backwards'); assert(Math.abs(s.x - 7 * (t - .1)) < .05, 'on the line') } last = s.x }
// a dead stop at a wall while still reporting speed: guess ahead a moment, then back to the true place
const end = b[b.length - 1]; assert(at(b, end[0] + .1).x > end[1][0] + .5, 'guesses ahead'); assert(at(b, end[0] + .18).x < end[1][0] + 1.4); for (const g of [.5, 1, 30]) assert(Math.abs(at(b, end[0] + g).x - end[1][0]) < 1e-6, 'a guess wears off')
// landing from a 45 m/s dive and standing still
b = []; for (let k = 0; k < 10; k++) pushPose(b, k / 15, P(3 * k, 0, 45)); pushPose(b, 10 / 15, P(30, 0, 0)); for (const g of [0, .1, .2, 5]) assert(Math.abs(at(b, 10 / 15 + g).x - 30) < 1e-6, 'stands where it landed')
// put somewhere else by the host: there at once, no slide across the city
b = []; pushPose(b, 0, P(0, 0, 5)); pushPose(b, .07, P(.35, 0, 5)); pushPose(b, .14, P(1800, 40, 0)); assert.equal(b.length, 1); assert.equal(at(b, .05).x, 1800); assert.equal(at(b, 9).x, 1800)
// a slow link: half a second without news in a dive is not a teleport
b = []; pushPose(b, 0, P(0, 0, 45)); pushPose(b, .5, P(22, 0, 45)); assert.equal(b.length, 2); assert.equal(at([], 1).x, undefined); console.log('smooth ok')
