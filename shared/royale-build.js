// Building pieces: one grid, four shapes, and the geometry everybody uses (host, movement, bullets, bots, drawing). Pure functions.
// piece = {id, type, cx, cz, y, r, mat, hp, by}  cx,cz: cell numbers. y: height of the cell's floor in metres (any value; stacks step by H).
// wall: r 0 = the cell's NORTH edge, r 3 = its WEST edge (never 1 or 2, see canon). floor: a slab at y. ramp: climbs from y to y+H toward r (0 north, 1 east, 2 south, 3 west).
// roof: a low pyramid over the cell, y at its edges to y+H/2 in the middle.
export const CELL = 4, H = 3.2, THICK = .2, TYPES = ['wall', 'floor', 'ramp', 'roof']
export const keyOf = p => `${p.type[0] + p.type[1]}${p.cx},${p.cz},${p.r % (p.type === 'wall' ? 4 : 1)},${Math.round(p.y * 4)}`
export function canon(p) { if (p.type === 'wall') { if (p.r === 2) { p.r = 0; p.cz++ } else if (p.r === 1) { p.r = 3; p.cx++ } } else if (p.type !== 'ramp') p.r = 0; return p }
export const facing = yaw => ((Math.round(yaw / (Math.PI / 2)) % 4) + 4) % 4
const inCell = (p, x, z, m = 0) => x >= p.cx * CELL - m && x <= (p.cx + 1) * CELL + m && z >= p.cz * CELL - m && z <= (p.cz + 1) * CELL + m
// height of a walkable top at x,z, or -Infinity when the piece has none there
export function topAt(p, x, z, m = 0) {
  if (p.type === 'wall') { // a thin ledge
    const a = p.r === 0 ? Math.abs(z - p.cz * CELL) : Math.abs(x - p.cx * CELL), along = p.r === 0 ? x - p.cx * CELL : z - p.cz * CELL
    return a < THICK + m && along > -m && along < CELL + m ? p.y + H : -Infinity
  }
  if (!inCell(p, x, z, m)) return -Infinity
  if (p.type === 'floor') return p.y + THICK / 2
  const u = Math.min(1, Math.max(0, x / CELL - p.cx)), v = Math.min(1, Math.max(0, z / CELL - p.cz))
  if (p.type === 'ramp') return p.y + H * [1 - v, u, v, 1 - u][p.r]
  return p.y + H * Math.min(u, 1 - u, v, 1 - v)
}
// push a standing body (feet y, height h, radius r) out of a wall. Mutates pos {x,z}. -> true if it touched
export function pushOut(p, pos, r, y, h) {
  if (p.type !== 'wall' || y > p.y + H - .35 || y + h < p.y) return false
  const X = p.cx * CELL, Z = p.cz * CELL, ns = p.r === 0
  const ax = ns ? Math.min(X + CELL, Math.max(X, pos.x)) : X, az = ns ? Z : Math.min(Z + CELL, Math.max(Z, pos.z))
  const dx = pos.x - ax, dz = pos.z - az, d = Math.hypot(dx, dz), R = r + THICK / 2
  if (d >= R) return false
  if (d < 1e-5) { if (ns) pos.z = Z + R; else pos.x = X + R; return true }
  pos.x = ax + dx / d * R; pos.z = az + dz / d * R; return true
}
// first hit of the segment a->b on a piece: fraction 0..1, or 1 for none
export function rayPiece(p, ax, ay, az, bx, by, bz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, X = p.cx * CELL, Z = p.cz * CELL
  if (p.type === 'wall') {
    const ns = p.r === 0, a = ns ? az - Z : ax - X, d = ns ? dz : dx
    if (Math.abs(d) < 1e-9) return 1
    const t = -a / d; if (t <= 0 || t >= 1) return 1
    const y = ay + dy * t, s = ns ? ax + dx * t - X : az + dz * t - Z
    return y >= p.y && y <= p.y + H && s >= 0 && s <= CELL ? t : 1
  }
  if (p.type === 'floor') { if (Math.abs(dy) < 1e-9) return 1; const t = (p.y - ay) / dy; return t > 0 && t < 1 && inCell(p, ax + dx * t, az + dz * t) ? t : 1 }
  // ramp and roof: planes. y = p.y + H*(k0 + kx*u + kz*v)
  const planes = p.type === 'ramp' ? [[[1, 0, -1], [0, 1, 0], [0, 0, 1], [1, -1, 0]][p.r]] : [[0, 1, 0], [1, -1, 0], [0, 0, 1], [1, 0, -1]]
  let best = 1
  for (const [k0, kx, kz] of planes) {
    const f = (x, y, z) => y - p.y - H * (k0 + kx * (x - X) / CELL + kz * (z - Z) / CELL), a = f(ax, ay, az), b = f(bx, by, bz)
    if (a === b || a * b > 0) continue
    const t = a / (a - b), x = ax + dx * t, z = az + dz * t
    if (t > 0 && t < best && inCell(p, x, z) && Math.abs(ay + dy * t - topAt(p, x, z)) < .02) best = t
  }
  return best
}
// do two pieces hold each other up? (they share an edge or a corner post at a matching height)
export function touches(a, b) {
  const box = p => p.type === 'wall' ? (p.r === 0 ? [p.cx, p.cx + 1, p.cz, p.cz] : [p.cx, p.cx, p.cz, p.cz + 1]) : [p.cx, p.cx + 1, p.cz, p.cz + 1]
  const A = box(a), B = box(b), ox = Math.min(A[1], B[1]) - Math.max(A[0], B[0]), oz = Math.min(A[3], B[3]) - Math.max(A[2], B[2])
  if (ox < 0 || oz < 0 || ox + oz <= 0) return false
  const lo = p => p.y, hi = p => p.type === 'floor' ? p.y : p.type === 'roof' ? p.y + H / 2 : p.y + H
  return lo(a) <= hi(b) + .3 && lo(b) <= hi(a) + .3
}
// does the ground carry it? ground(x,z) -> terrain height
export function grounded(p, ground) {
  const X = p.cx * CELL, Z = p.cz * CELL, pts = p.type === 'wall' ? (p.r === 0 ? [[0, 0], [2, 0], [4, 0]] : [[0, 0], [0, 2], [0, 4]]) : [[0, 0], [4, 0], [0, 4], [4, 4], [2, 2]]
  return pts.some(([u, v]) => p.y <= ground(X + u, Z + v) + .7)
}
