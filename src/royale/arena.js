// The ground truth for bodies and bullets: the city (world.js) plus everything players have built. No three.js, no DOM: runs in Node.
import { CELL, H, THICK, topAt, pushOut, rayPiece, keyOf, grounded, canon, facing, touches } from '../../shared/royale-build.js'
import { AREA } from '../../shared/royale.js'
import { inRing } from '../core/data.js'
const cellKey = (cx, cz) => (cx + 4096) * 8192 + cz + 4096
// `extra` (optional): solid things that only exist in the drawn city, the parked cars. {push(pos,r,y)->bool, ray(ax,ay,az,dx,dy,dz,t)->t}
export class Arena {
  constructor(world, extra = null) { this.world = world; this.extra = extra; this.pieces = new Map(); this.byKey = new Map(); this.cells = new Map(); this.out = []; this.hit = { t: 1, kind: '', id: 0, nx: 0, ny: 1, nz: 0, x: 0, y: 0, z: 0 } }
  // ---- pieces
  add(p) { this.pieces.set(p.id, p); this.byKey.set(keyOf(p), p); const k = cellKey(p.cx, p.cz); let l = this.cells.get(k); if (!l) this.cells.set(k, l = []); l.push(p); return p }
  remove(id) { const p = this.pieces.get(id); if (!p) return null; this.pieces.delete(id); this.byKey.delete(keyOf(p)); const l = this.cells.get(cellKey(p.cx, p.cz)); l.splice(l.indexOf(p), 1); return p }
  clear() { this.pieces.clear(); this.byKey.clear(); this.cells.clear() }
  // pieces near a box (metres). The array is reused by the next call.
  near(x0, x1, z0, z1, out = this.out) { out.length = 0; if (!this.pieces.size) return out; const a = Math.floor(x0 / CELL) - 1, b = Math.floor(x1 / CELL) + 1, c = Math.floor(z0 / CELL) - 1, d = Math.floor(z1 / CELL) + 1; for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) { const l = this.cells.get(cellKey(i, j)); if (l) for (const p of l) out.push(p) } return out }
  // ---- ground
  terrain(x, z) { return this.world.terrain(x, z) }
  // highest thing to stand on at or below y+step: terrain, bridge deck, flat roof of a city building, or a built piece
  ground(x, z, y = 1e9, step = .6) {
    const w = this.world; let g = w.heightAt(x, z, y >= 1e8 ? undefined : y)
    if (y >= 1e8) { const k = w.deckAt(x, z); if (k && k.y > g) g = k.y }
    const b = this.roofAt(x, z); if (b && b.top <= y + step && b.top > g) g = b.top
    if (this.pieces.size) for (const p of this.near(x, x, z, z)) { const t = topAt(p, x, z, .12); if (t <= y + step && t > g) g = t }
    return g
  }
  roofAt(x, z) { const w = this.world; let best = null; for (const i of w.bgrid.at(x, z)) { const b = w.d.bld[i]; if (b.nosolid && !b.hero || x < b.box[0] || x > b.box[1] || z < b.box[2] || z > b.box[3] || !inRing(x, z, b.ring)) continue; if (!best || b.top > best.top) best = b } return best }
  water(x, z, y) { const w = this.world, s = w.waterY; return Number.isFinite(s) && w.surfaceAt(x, z, y) === 'water' && w.heightAt(x, z, y) <= s + .1 && y <= s + .11 }
  // ---- bodies: pushes pos {x,z} out of buildings, props, walls and the underside of ramps. feet at y, height h. -> null or {nx,nz}
  collide(pos, r, y, h = 1.8) {
    const x = pos.x, z = pos.z; const c = this.world.collide(pos, r, y); let hit = !!c; if (this.extra && this.extra.push(pos, r, y)) hit = true
    if (this.pieces.size) for (const p of this.near(pos.x - r, pos.x + r, pos.z - r, pos.z + r)) {
      if (pushOut(p, pos, r, y, h)) hit = true
      else if (p.type === 'ramp') { const t = topAt(p, pos.x, pos.z); if (t > y + .75 && t < y + h) { const d = [[0, 1], [-1, 0], [0, -1], [1, 0]][p.r]; pos.x += d[0] * .12; pos.z += d[1] * .12; hit = true } }
    }
    if (!hit) return null
    const o = this._c ??= { nx: 0, nz: 0 }, dx = pos.x - x, dz = pos.z - z, l = Math.hypot(dx, dz) || 1; o.nx = dx / l; o.nz = dz / l; return o
  }
  // lowest ceiling above the feet (built floors, ramps, roofs), or Infinity
  ceiling(x, z, y) { let c = Infinity; if (this.pieces.size) for (const p of this.near(x, x, z, z)) if (p.type !== 'wall') { const t = topAt(p, x, z); if (t > y + .9 && t < c) c = t - THICK } return c }
  // ---- bullets and sight: first thing between a and b. Returns the shared this.hit {t, kind:''|'build'|'building'|'car'|'ground'|'water', id, x,y,z, nx,ny,nz}; t is 1 and kind '' when clear.
  trace(ax, ay, az, bx, by, bz, builds = true) {
    const o = this.hit, dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz) || 1e-6; o.t = 1; o.kind = ''; o.id = 0; o.nx = 0; o.ny = 1; o.nz = 0
    // long rays go in 50 m steps: the city looks up every building in the box around a ray
    let t = 1; const flat = Math.hypot(dx, dz), S = Math.max(1, Math.ceil(flat / 50)); for (let i = 0; i < S && t === 1; i++) { const a = i / S, c = (i + 1) / S, q = this.world.raycast(ax + dx * a, ay + dy * a, az + dz * a, ax + dx * c, ay + dy * c, az + dz * c); if (q < 1) t = a + q / S }
    if (t < 1) { o.t = t; o.kind = 'building'; const h = Math.hypot(dx, dz) || 1; o.nx = -dx / h; o.ny = 0; o.nz = -dz / h }
    if (this.extra) { const q = this.extra.ray(ax, ay, az, dx, dy, dz, o.t); if (q < o.t) { const h = Math.hypot(dx, dz) || 1; o.t = q; o.kind = 'car'; o.nx = -dx / h; o.ny = 0; o.nz = -dz / h } }
    if (builds && this.pieces.size) { // walk the cells along the ray
      const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / CELL)); let last = -1, seen = this._seen ??= new Set(); seen.clear()
      for (let i = 0; i <= n; i++) { const f = i / n; if (f - 1.5 / n > o.t) break; for (const p of this.near(ax + dx * f, ax + dx * f, az + dz * f, az + dz * f, this._l ??= [])) { if (seen.has(p)) continue; seen.add(p); const q = rayPiece(p, ax, ay, az, bx, by, bz); if (q < o.t) { o.t = q; o.kind = 'build'; o.id = p.id; if (p.type === 'wall') { o.ny = 0; if (p.r === 0) { o.nx = 0; o.nz = -Math.sign(dz) } else { o.nz = 0; o.nx = -Math.sign(dx) } } else { o.nx = 0; o.ny = -Math.sign(dy) || 1; o.nz = 0 } } } }
    }
    // terrain and bridge decks
    if (dy < 0 || L < 60) { const s = Math.min(3, Math.max(.6, L / 90)), n = Math.ceil(L / s); let y0 = ay, prev = 0; for (let i = 1; i <= n; i++) { const f = i / n; if (prev > o.t) break; const y = ay + dy * f, x = ax + dx * f, z = az + dz * f, g = this.world.heightAt(x, z, Math.max(y0, y)); if (y < g) { let a = prev, b = f; for (let k = 0; k < 7; k++) { const m = (a + b) / 2; if (ay + dy * m < this.world.heightAt(ax + dx * m, az + dz * m, y0)) b = m; else a = m } if (b < o.t) { o.t = b; o.kind = this.world.isWater(x, z) ? 'water' : 'ground'; o.nx = 0; o.ny = 1; o.nz = 0 } break } prev = f; y0 = y } }
    o.x = ax + dx * o.t; o.y = ay + dy * o.t; o.z = az + dz * o.t; return o
  }
  clear3(ax, ay, az, bx, by, bz) { return this.trace(ax, ay, az, bx, by, bz).t >= .999 }
  // ---- where would this piece go? feet {x,y,z}, yaw, pitch up. Returns a new piece {type,cx,cz,y,r} (no id) or null if the spot is taken or floating.
  place(type, x, y, z, yaw, pitch, turn = 0) {
    const f = facing(yaw), d = [[0, -1], [1, 0], [0, 1], [-1, 0]][f], cx0 = Math.floor(x / CELL), cz0 = Math.floor(z / CELL), up = pitch > .62 ? 1 : 0
    // the cell in front, unless you stand far enough back in your own
    let cx = cx0, cz = cz0
    if (type !== 'wall') { const far = pitch < -.75 ? 0 : 1; cx += d[0] * far; cz += d[1] * far }
    const base = this.level(cx, cz, y) + (type === 'floor' || type === 'roof' ? (up || type === 'roof' ? H : 0) : up * H)
    const p = canon({ type, cx, cz, y: Math.round(base * 20) / 20, r: type === 'wall' ? f : (f + turn) % 4 })
    if (this.byKey.has(keyOf(p))) { if (type === 'floor' || up) return null; p.y = Math.round((p.y + H) * 20) / 20; if (this.byKey.has(keyOf(p))) return null }
    if (Math.hypot((p.cx + .5) * CELL - AREA.x, (p.cz + .5) * CELL - AREA.z) > AREA.r + 60) return null
    return this.holds(p) ? p : null
  }
  // floor height for a new piece: line up with what stands next to it, else sit on the ground
  level(cx, cz, y) {
    let best = null, d = 1.75; const X = (cx + .5) * CELL, Z = (cz + .5) * CELL
    for (const p of this.near(X - CELL, X + CELL, Z - CELL, Z + CELL)) { if (Math.abs(p.cx - cx) > 1 || Math.abs(p.cz - cz) > 1) continue; const n = Math.round((y - p.y) / H), q = p.y + n * H, k = Math.abs(q - y); if (k < d) { d = k; best = q } }
    if (best !== null) return best
    const g = this.ground(X, Z, y + 1, .3); return Math.abs(g - y) < 1.6 ? g : y
  }
  holds(p) { if (grounded(p, (x, z) => this.ground(x, z, p.y + 1, .2))) return true; const X = (p.cx + .5) * CELL, Z = (p.cz + .5) * CELL; for (const q of this.near(X - CELL, X + CELL, Z - CELL, Z + CELL)) if (this.joined(p, q)) return true; return false }
  joined(p, q) { return p !== q && touches(p, q) }
}
