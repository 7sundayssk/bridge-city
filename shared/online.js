// Used by both sides: the game (src/net) and the lobby server (online).
export const VERSION = 2, MAX_PLAYERS = 16, CHAT_MAX = 140, NOTE_MAX = 180, NAME_MAX = 20
export const LOBBIES = [['broadway','Broadway'],['riversdale','Riversdale'],['nutana','Nutana'],['sutherland','Sutherland'],['city-park','City Park'],['caswell','Caswell']]
export const EMOTES = ['wave','dance','cheer','clap','point','shrug']
export const MODES = ['foot','drive','sit','swim','ragdoll','punch','handsup','phone','ride','hurt']
export const CARS = ['pickup','sedan','hatch','suv','van','taxi','police','bus','muscle','sport','semi','super','gt','tuner','hotrod','lifted','monster','bigsuv','offroad','dirtbike','sportbike','superbike','cruiser','quad','sled']
// One colour per seat in the lobby: truck, name tag and map dot.
export const COLORS = ['#c8442f','#2f7fc8','#3aa66a','#e0a526','#8a5bd0','#e06aa0','#28a7a7','#d9743a','#6f8f2f','#4b5fd1','#b0b7c0','#a3413f','#1f6f8b','#c79a6b','#7a3f86','#5d6b78']
export const CODE = /^[A-HJ-NP-Z2-9]{6}$/

const HEX = /^#[0-9a-f]{6}$/i
const pick = (v, list, d) => list.includes(v) ? v : d
const num = (v, a, b, d) => Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : d
const hex = (v, d) => Number.isInteger(v) && v >= 0 && v <= 0xffffff ? '#' + v.toString(16).padStart(6, '0') : HEX.test(v) ? v.toLowerCase() : d
export const cleanText = (s, max) => String(s ?? '').normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim()

// Only these fields ever leave a player's device. A face photo is never one of them.
export function cleanLook(l = {}) {
  l = l && typeof l === 'object' ? l : {}
  return {
    kid: l.kid === true, skin: hex(l.skin, '#c58a69'), eyes: hex(l.eyes, '#597766'), height: num(l.height, 1.1, 2.05, 1.8), build: num(l.build, 0, 1, .44), body: pick(l.body, ['m', 'f'], 'm'),
    hairStyle: pick(l.hairStyle, ['short','fade','messy','long','bun','buzz','bald','cowlick'], 'fade'), hairColor: hex(l.hairColor, '#35251f'),
    beard: pick(l.beard, ['none','stubble','short','full'], 'none'), beardColor: hex(l.beardColor, '#442e24'),
    hat: pick(l.hat, ['none','cap','toque','trucker'], 'none'), hatColor: hex(l.hatColor, '#263b32'), glasses: pick(l.glasses, ['none','clear','shades'], 'none'),
    top: pick(l.top, ['hoodie','tee','jacket','parka','plaid','jersey'], 'hoodie'), topColor: hex(l.topColor, '#f4eddb'), topText: cleanText(l.topText, 16), topBadge: /^\d{1,2}$/.test(l.topBadge) ? String(l.topBadge) : '',
    bottom: pick(l.bottom, ['jeans','joggers','shorts','cargo'], 'jeans'), bottomColor: hex(l.bottomColor, '#415979'),
    shoes: pick(l.shoes, ['sneakers','boots'], 'sneakers'), shoeColor: hex(l.shoeColor, '#faf8ef'), socks: hex(l.socks, '')
  }
}

const n2 = (v, a, b) => Math.round(num(v, a, b, 0) * 100) / 100
// [x,y,z,heading,mode,speed,grounded,health, car|0, ride|0]
// car: [kind,colour,x,y,z,heading,pitch,roll,steer,speed,braking,damage,carNumber]   ride: [driverId,seat]
export function cleanState(s) {
  if (!Array.isArray(s) || s.length !== 10) return null
  const at = (a, i) => [n2(a[i], -2e3, 9e3), n2(a[i + 1], -100, 400), n2(a[i + 2], -7e3, 2e3)]
  const c = s[8], r = s[9]
  return [...at(s, 0), n2(s[3], -1e3, 1e3), num(s[4], 0, MODES.length - 1, 0) | 0, n2(s[5], 0, 90), s[6] ? 1 : 0, num(s[7], 0, 100, 100) | 0,
    Array.isArray(c) && c.length === 13 && CARS.includes(c[0]) ? [c[0], hex(c[1], '#7d1f1c'), ...at(c, 2), n2(c[5], -1e3, 1e3), n2(c[6], -1.6, 1.6), n2(c[7], -1.6, 1.6), n2(c[8], -1, 1), n2(c[9], -90, 90), c[10] ? 1 : 0, num(c[11], 0, 9, 0) | 0, num(c[12], 0, 1e6, 0) | 0] : 0,
    Array.isArray(r) && r.length === 2 && Number.isInteger(r[0]) ? [r[0], num(r[1], 0, 2, 0) | 0] : 0]
}

// Where someone is inside the house, in house metres: [x,y,z,yaw,sitting]. Anything else means outside.
export const cleanIndoors = a => Array.isArray(a) && a.length === 5 && a.every(Number.isFinite) ? [n2(a[0], -20, 30), n2(a[1], -3, 4), n2(a[2], -32, 20), n2(a[3], -4, 4), a[4] ? 1 : 0] : null

// The whole city shares one clock: a day lasts 30 minutes.
export const cityHour = ms => ms / 75000 % 24

// Kerbside points read from the game's own road map with tools/bake-places.mjs.
export const PLACES = {
  bess: ['Delta Bessborough', 169.1, 428.9], vimy: ['Vimy Bandshell', 144, 594.7], university: ['University Bridge', 873.4, -31.9],
  remai: ['Remai Modern', -387.9, 713.3], canada: ['Canada Building', -255.7, 289.5], senator: ['Hotel Senator', -73.9, 383.7],
  midtown: ['Midtown', -290.9, 281.5], tcu: ['TCU Place', -431.7, 131.4], hall: ['City Hall', 70.6, -90.2], knox: ['Knox', 522.7, -51.4],
  kinsmen: ['Kinsmen Park', 617.2, -471.7], hub: ['Wonderhub', 850.5, -560.9], hospital: ['City Hospital', 448.5, -659.5],
  traffic: ['Traffic Bridge', -86.6, 931.7], home: ['Seven Sundays', -209.7, 418.3], club: ['The Clubhouse', -62.9, 346.1], weir: ['The Weir', 1216.9, -1356.5]
}

// gather: everyone at one spot · collect: shared pickups, split up · hold: different spots at the same moment
// drive: everyone arrives in a vehicle (share: ride together) · gates: any crew member clears the next gate
export const QUESTS = [
  { id: 'bunnyhug', name: 'Bunnyhug Run', min: 1, reward: 150, blurb: 'Orders blew off the truck. Split up and grab the boxes.', steps: [
    { type: 'gather', at: 'home', text: 'Meet your crew at Seven Sundays' },
    { type: 'collect', from: ['canada','senator','midtown','tcu','club','bess','vimy','remai','hall'], base: 3, per: 1, time: 360, text: 'Split up. Grab every hoodie box' },
    { type: 'gather', at: 'club', text: 'Bring the haul to the Clubhouse' }] },
  { id: 'carpool', name: 'Rink Carpool', min: 2, reward: 220, blurb: 'Parking is awful. Share rides across the city.', steps: [
    { type: 'gather', at: 'home', text: 'Meet at Seven Sundays. Bring a car' },
    { type: 'drive', at: 'kinsmen', time: 300, share: true, text: 'Share a ride to Kinsmen Park' },
    { type: 'drive', at: 'hospital', time: 180, share: true, text: 'Drop the first-aid kit at City Hospital' }] },
  { id: 'bandshell', name: 'Light the Bandshell', min: 2, reward: 260, blurb: 'The breakers only work if you hold them together.', steps: [
    { type: 'gather', at: 'bess', text: 'Meet outside the Bessborough' },
    { type: 'hold', at: ['bess','vimy','senator','club'], secs: 4, text: 'One person on each breaker. Hold them together' },
    { type: 'hold', at: ['remai','traffic','home','vimy'], secs: 4, text: 'Now the riverbank breakers. Hold together' },
    { type: 'gather', at: 'vimy', text: 'Lights on! Meet at the Bandshell' }] },
  { id: 'relay', name: 'Bridge to Bridge Relay', min: 1, reward: 300, blurb: 'Six gates, one clock. Whoever is closest takes the next one.', steps: [
    { type: 'gather', at: 'traffic', text: 'Line up at the Traffic Bridge' },
    { type: 'gates', via: ['remai','bess','hall','knox','university','kinsmen'], time: 540, text: 'Clear the gates in order' }] },
  { id: 'toques', name: 'The Great Toque Hunt', min: 1, reward: 340, blurb: 'A goose stole the whole team’s toques. Again.', steps: [
    { type: 'gather', at: 'hall', text: 'Meet at City Hall' },
    { type: 'collect', from: ['bess','vimy','remai','canada','senator','midtown','tcu','knox','kinsmen','hub','hospital','traffic','club','university'], base: 5, per: 1, time: 600, text: 'Find the stolen toques' },
    { type: 'gather', at: 'home', text: 'Return the toques to Seven Sundays' }] },
  { id: 'convoy', name: 'Weir Night Convoy', min: 2, reward: 400, blurb: 'Northern lights at the Weir. Nobody gets left behind.', steps: [
    { type: 'gather', at: 'hall', text: 'Form up at City Hall. Everyone needs a seat' },
    { type: 'drive', at: 'hospital', time: 240, text: 'Roll out to City Hospital' },
    { type: 'drive', at: 'hub', time: 240, text: 'Regroup at Wonderhub' },
    { type: 'drive', at: 'weir', time: 420, text: 'Get everyone to the Weir' }] }
]
