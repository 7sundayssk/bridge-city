// Bridge City Royale: the facts both sides share. Pure data and small pure functions: no DOM, no three.js, runs in Node, the browser and the lobby server.
// Units: metres, x east, z SOUTH, y up. yaw is compass radians (0 north, PI/2 east), pitch is POSITIVE UP.
export const RV = 2, MAX_HUMANS = 16, FILL = 18 // players in a match, bots fill the rest
export const forward = (yaw, pitch = 0, o = [0, 0, 0]) => { const c = Math.cos(pitch); o[0] = Math.sin(yaw) * c; o[1] = Math.sin(pitch); o[2] = -Math.cos(yaw) * c; return o }

// ---- licences: the ladder. Everybody starts with a PAL.
export const LICENCES = [
  { id: 0, key: 'PAL', name: 'PAL', full: 'Possession and Acquisition Licence', cls: 'Non-restricted', color: '#3aa66a', how: 'You have your PAL.' },
  { id: 1, key: 'RPAL', name: 'RPAL', full: 'Restricted PAL', cls: 'Restricted', color: '#e0a526', how: 'Pass the range test: hit 6 targets in 25 seconds at a Range Day stand.' },
  { id: 2, key: 'PROH', name: 'Prohibited', full: 'Prohibited class papers', cls: 'Prohibited', color: '#d9483b', how: 'With an RPAL, hold a Firearms Office kiosk for 12 seconds. Everybody on the map sees you do it.' }]
export const RANGE = { hits: 6, secs: 25 }, OFFICE = { secs: 12, radius: 7 }

export const RARITY = [
  { name: 'Common', color: '#9aa3a8' }, { name: 'Uncommon', color: '#4fae4a' }, { name: 'Rare', color: '#3b8fe0' }, { name: 'Epic', color: '#a25ae0' }, { name: 'Legendary', color: '#e8952c' }]

// ---- firearms. lic: licence needed to fire. dmg per pellet at the muzzle; fall: [start, end, share left at the end]. rate: seconds between shots.
// spread and kick in radians. auto: hold to fire. zoom: field of view when aiming. All invented names for the common types seen on Saskatchewan farms, ranges and hunts.
export const WEAPONS = {
  rimfire:  { name: 'Gopher Getter .22', type: 'Rimfire rifle', lic: 0, rarity: 0, ammo: 'rimfire', mag: 10, dmg: 17, head: 2, rate: .19, reload: 1.7, spread: .006, kick: .008, range: 160, fall: [50, 160, .6], zoom: 40, shape: 'rifle' },
  pump:     { name: 'Prairie Pump 12', type: 'Pump shotgun', lic: 0, rarity: 1, ammo: 'shells', mag: 5, dmg: 11, pellets: 9, head: 1.5, rate: .85, reload: .62, single: true, spread: .055, kick: .05, range: 45, fall: [8, 40, .15], zoom: 50, shape: 'shotgun' },
  double:   { name: 'Grandpa’s Side-by-Side', type: 'Double-barrel shotgun', lic: 0, rarity: 1, ammo: 'shells', mag: 2, dmg: 13, pellets: 10, head: 1.5, rate: .28, reload: 2.1, spread: .07, kick: .07, range: 40, fall: [7, 34, .12], zoom: 50, shape: 'double' },
  lever:    { name: 'Deer Camp .30-30', type: 'Lever-action rifle', lic: 0, rarity: 1, ammo: 'rifle', mag: 6, dmg: 46, head: 2, rate: .62, reload: .5, single: true, spread: .007, kick: .03, range: 220, fall: [80, 220, .7], zoom: 40, shape: 'lever' },
  carbine:  { name: 'Surplus Carbine 7.62', type: 'Semi-auto carbine', lic: 0, rarity: 2, ammo: 'rifle', mag: 5, dmg: 33, head: 1.8, rate: .24, reload: 1.9, spread: .012, kick: .022, range: 200, fall: [70, 200, .7], zoom: 42, shape: 'carbine' },
  bolt:     { name: 'Moose Season .30-06', type: 'Scoped bolt-action', lic: 0, rarity: 3, ammo: 'rifle', mag: 4, dmg: 92, head: 2.2, rate: 1.35, reload: 2.6, spread: .0012, kick: .06, range: 420, fall: [200, 420, .8], zoom: 13, scope: true, shape: 'bolt' },
  goose:    { name: 'Goose Season 10-Gauge', type: 'Semi-auto shotgun', lic: 0, rarity: 3, ammo: 'shells', mag: 4, dmg: 12, pellets: 10, head: 1.5, rate: .5, reload: .6, single: true, spread: .05, kick: .06, range: 55, fall: [11, 50, .2], zoom: 50, shape: 'shotgun' },
  pistol:   { name: 'Range Day 9mm', type: 'Semi-auto pistol', lic: 1, rarity: 1, ammo: 'pistol', mag: 10, dmg: 24, head: 2, rate: .15, reload: 1.3, spread: .014, kick: .014, range: 90, fall: [25, 90, .5], zoom: 48, shape: 'pistol' },
  revolver: { name: 'Stampede .357', type: 'Revolver', lic: 1, rarity: 2, ammo: 'pistol', mag: 6, dmg: 52, head: 2, rate: .42, reload: 2.1, spread: .008, kick: .045, range: 130, fall: [40, 130, .6], zoom: 45, shape: 'revolver' },
  range9:   { name: 'Shorty Carbine 9mm', type: 'Short semi-auto carbine', lic: 1, rarity: 3, ammo: 'pistol', mag: 10, dmg: 26, head: 1.8, rate: .12, reload: 1.6, spread: .012, kick: .01, range: 120, fall: [35, 120, .55], zoom: 45, shape: 'smg' },
  black:    { name: 'Black Rifle 5.56', type: 'Automatic rifle', lic: 2, rarity: 4, ammo: 'rifle', mag: 30, dmg: 31, head: 1.8, rate: .105, auto: true, reload: 2, spread: .013, kick: .012, range: 240, fall: [80, 240, .7], zoom: 38, shape: 'ar' },
  buzz:     { name: 'Combine Harvester', type: 'Submachine gun', lic: 2, rarity: 4, ammo: 'pistol', mag: 32, dmg: 19, head: 1.6, rate: .065, auto: true, reload: 1.9, spread: .03, kick: .009, range: 80, fall: [20, 80, .45], zoom: 50, shape: 'smg2' },
  sawed:    { name: 'Sawed-Off', type: 'Short shotgun', lic: 2, rarity: 3, ammo: 'shells', mag: 2, dmg: 17, pellets: 10, head: 1.4, rate: .22, reload: 1.7, spread: .11, kick: .09, range: 24, fall: [4, 20, .1], zoom: 55, shape: 'sawed' },
  honker:   { name: 'Honker Launcher', type: 'Goose launcher', lic: 2, rarity: 4, ammo: 'geese', mag: 1, dmg: 95, head: 1, rate: 1, reload: 2.6, spread: .004, kick: .08, range: 260, fall: [260, 260, 1], zoom: 45, shell: { speed: 42, gravity: 14, blast: 5.5, build: 260 }, shape: 'launcher' }
}
export const STICK = { name: 'Hockey Stick', dmg: 20, build: 50, rate: .42, reach: 3.1, mats: 9 } // melee and harvesting, always in slot 0
export const AMMO = { rimfire: { name: '.22', give: 30, max: 200 }, shells: { name: 'Shells', give: 8, max: 60 }, rifle: { name: 'Rifle', give: 18, max: 150 }, pistol: { name: 'Pistol', give: 24, max: 180 }, geese: { name: 'Geese', give: 2, max: 8 } }
export const ITEMS = { // slot items besides firearms
  pie:     { name: 'Saskatoon Berry Pie', heal: 25, cap: 75, secs: 2.6, stack: 5, rarity: 0 },
  poutine: { name: 'Poutine', heal: 100, cap: 100, secs: 6, stack: 2, rarity: 2 },
  coffee:  { name: 'Double-Double', shield: 25, cap: 50, secs: 1.9, stack: 6, rarity: 1 },
  syrup:   { name: 'Maple Syrup', shield: 50, cap: 100, secs: 3.6, stack: 3, rarity: 2 },
  chips:   { name: 'Dill Pickle Chips', heal: 15, shield: 15, cap: 100, secs: 1.4, stack: 4, rarity: 1 } }
export const MATS = [{ key: 'wood', name: 'Wood', hp: 110, color: '#c08a4c' }, { key: 'brick', name: 'Brick', hp: 200, color: '#b1543f' }, { key: 'steel', name: 'Steel', hp: 300, color: '#93a3ad' }]
export const MAT_MAX = 500, BUILD_COST = 10, SLOTS = 6 // slot 0 the stick, 1..5 firearms and food

// ---- the map: a circle of the real city. mode 'royale' has the Blizzard and one winner; 'roam' has neither: respawn, build and wander.
export const AREA = { x: 60, z: 130, r: 940 }
export const SITES = [ // named drop spots, real places
  ['Seven Sundays', -207, 398], ['The Clubhouse', -58, 352], ['The Bessborough', 169, 405], ['Vimy Bandshell', 144, 594], ['Remai Modern', -388, 700], ['Midtown', -291, 262],
  ['TCU Place', -431, 131], ['City Hall', 70, -90], ['Canada Building', -255, 289], ['Hotel Senator', -74, 384], ['Kinsmen Park', 610, -440], ['City Park', 380, -640], ['Traffic Bridge', -86, 915], ['University Bridge', 700, -110], ['River Landing', -250, 640], ['Spadina Crescent', 430, 60]]
export const RANGES = [[-150, 180], [330, -330], [40, 560], [-380, 480]] // Range Day stands, near these points
export const OFFICES = [[90, -60], [-240, 330], [420, -180]] // Firearms Office kiosks, near these points
// phase i: wait, then shrink to r over `move` seconds; dps outside
export const STORM = [{ wait: 60, move: 45, r: 620, dps: 1 }, { wait: 45, move: 40, r: 380, dps: 2 }, { wait: 40, move: 35, r: 210, dps: 4 }, { wait: 30, move: 30, r: 100, dps: 7 }, { wait: 25, move: 25, r: 38, dps: 10 }, { wait: 15, move: 30, r: 0, dps: 14 }]
export const PLANE = { y: 175, speed: 62, secs: 34 } // the yellow crop duster everyone drops from
export const HP = 100, SHIELD = 100, EYE = 1.62, HEIGHT = 1.8, RADIUS = .36
// pose flags, sent with every pose
export const F = { ground: 1, crouch: 2, aim: 4, glide: 8, dive: 16, build: 32, swim: 64, sprint: 128, plane: 256, double: 512 }
export const REACTS = ['wave', 'dance', 'cheer', 'clap', 'point', 'shrug']

export function damageAt(w, dist, head) { const [a, b, k] = w.fall, f = dist <= a ? 1 : dist >= b ? k : 1 + (k - 1) * (dist - a) / Math.max(.001, b - a); return w.dmg * f * (head ? w.head : 1) }
export const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
export const cleanText = (s, max) => String(s ?? '').normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim()
export const CODE = /^[A-HJ-NP-Z2-9]{6}$/
export const newCode = (r = Math.random) => Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[r() * 32 | 0]).join('')

// ---- pose: [x,y,z,yaw,pitch,speed,vy,flags,held]  held: weapon key, item key, '' for the stick
const n2 = v => Math.round(v * 100) / 100, HELD = new Set(['', ...Object.keys(WEAPONS), ...Object.keys(ITEMS)])
export function cleanPose(s) {
  if (!Array.isArray(s) || s.length !== 9) return null
  for (let i = 0; i < 8; i++) if (!Number.isFinite(s[i]) || Math.abs(s[i]) > 1e4) return null
  return [n2(s[0]), n2(s[1]), n2(s[2]), n2(s[3]), n2(s[4]), n2(s[5]), n2(s[6]), s[7] & 1023, HELD.has(s[8]) ? s[8] : '']
}
// where the Blizzard is at match time t (seconds since it armed). -> {x,z,r, nx,nz,nr, phase, left, moving, dps}  centres: one [x,z] per phase, rolled by the host
export function stormAt(t, centres, o = {}) {
  let x = AREA.x, z = AREA.z, r = AREA.r
  for (let i = 0; i < STORM.length; i++) {
    const s = STORM[i], c = centres[i]
    o.phase = i; o.nx = c[0]; o.nz = c[1]; o.nr = s.r; o.dps = s.dps
    if (t < s.wait) { o.x = x; o.z = z; o.r = r; o.left = s.wait - t; o.moving = false; return o }
    t -= s.wait
    if (t < s.move) { const f = t / s.move; o.x = x + (c[0] - x) * f; o.z = z + (c[1] - z) * f; o.r = r + (s.r - r) * f; o.left = s.move - t; o.moving = true; return o }
    t -= s.move; x = c[0]; z = c[1]; r = s.r
  }
  o.x = x; o.z = z; o.r = r; o.left = 0; o.moving = false; return o
}
