// Bridge City Royale: who plays with whom. Pure: no DOM, no three.js.
// squadSizes and the order of filling are adapted from teams.ts of Kong Royale, MIT, (c) 2026 Max Blade and the Kong Royale contributors (docs/LICENSES.txt).
import { STORM } from './royale.js'

// A beaten player comes back by glider `wait` seconds later, while somebody of the squad still stands. That stops when storm phase `last` begins (0 is the first): after that, out is out.
export const SQUAD = { size: 3, wait: 10, last: 3, up: 100, near: 32, kit: 'rimfire' } // up: metres above the ground they drop from, near: how far from the squadmate
export const REDEPLOY = STORM.slice(0, SQUAD.last).reduce((n, s) => n + s.wait + s.move, 0) // seconds of storm until it closes
// room for every squad there can be: six from the start, more when many people come late
const NAMES = ['Gophers', 'Bunnyhugs', 'Zambonis', 'Magpies', 'Perogies', 'Combines', 'Toques', 'Sloughs', 'Mosquitoes', 'Grain Trucks', 'Snowbirds', 'Curling Brooms']
export const squadName = n => Number.isInteger(n) && n >= 0 ? 'The ' + NAMES[n % NAMES.length] : ''

// squad sizes for n players: full squads, and nobody left alone when it can be helped (7 in threes = 3 + 2 + 2, 4 = 2 + 2)
export function squadSizes(n, size) {
  if (size <= 1) return Array(n).fill(1)
  let full = Math.floor(n / size), rest = n % size; if (rest === 1 && full) { full--; rest += size }
  const out = Array(full).fill(size); if (rest > size) out.push(Math.ceil(rest / 2), Math.floor(rest / 2)); else if (rest) out.push(rest)
  return out
}
// people: ids in the order they joined the crew. bots: ids. -> Map id -> squad number, the squads with people first
export function dealSquads(people, bots, size = SQUAD.size) {
  let i = 0; const free = bots.slice(), squads = squadSizes(people.length, size).map(n => people.slice(i, i += n)), out = new Map()
  for (const s of squads) if (s.length === 1 && size > 1 && free.length) s.push(free.shift()) // nobody real plays alone
  for (const s of squads) while (s.length < size && free.length) s.push(free.shift())
  for (const n of squadSizes(free.length, size)) squads.push(free.splice(0, n))
  squads.forEach((s, n) => { for (const id of s) out.set(id, n) }); return out
}
