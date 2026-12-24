// The cars parked along the streets, as cover: they stop people and bullets. Read from the drawn curb cars (vehicles/curb.js), which stand in the same places in every player's game.
import { carPush, contact } from '../vehicles/solid.js'
import { carEye } from '../vehicles/models.js'
import { AREA } from '../../shared/royale.js'
export class ParkedCars {
  constructor(ctx) { this.c = ctx.traffic?.curb; this.o = []; this.made = false }
  // every parked car in the play area, once (the city makes them street by street as you walk)
  make() { if (this.made || !this.c) return; this.made = true; this.c.gen(AREA.x, AREA.z, AREA.r + 40) }
  // what traffic.js does for the drawn copies, without turning the near ones into vehicles
  draw(p, camera, dt) { const c = this.c; if (!c?.g) return; carEye.pos.copy(camera.position); carEye.on = true; if ((this.wait = (this.wait || 0) - dt) > 0) return; if (c.dirty || Math.hypot(p.x - c.at[0], p.z - c.at[1]) > 3) { this.wait = .2; c.gen(p.x, p.z, 300); c.fill(p.x, p.z) } }
  solid(s) { return !s.gone && this.c.shown(s) }
  push(p, r, y) {
    const c = this.c; if (!c) return false; let hit = false
    this.o.length = 0
    for (const i of c.grid.box(p.x - 5, p.x + 5, p.z - 5, p.z + 5, this.o)) { const s = c.slots[i]; if (!this.solid(s)) continue; const k = c.spec(s.kind); if (y > s.y + k.height - .2 || y + 1.7 < s.y) continue; if (carPush(p.x, p.z, r, s.x, s.z, s.h, k)) { p.x += contact.nx * contact.depth; p.z += contact.nz * contact.depth; hit = true } }
    return hit
  }
  // slab test in the car's own frame; only the first 120 m of a ray, further away nobody can tell
  ray(ax, ay, az, dx, dy, dz, best) {
    const c = this.c; if (!c) return best; const L = Math.hypot(dx, dz) || 1e-6, end = Math.min(1, 120 / L), n = Math.max(1, Math.ceil(L * end / 24)); this.o.length = 0
    let out = best
    for (let k = 0; k < n; k++) { const a = end * k / n, b = end * (k + 1) / n; if (a > out) break; const x0 = ax + dx * a, x1 = ax + dx * b, z0 = az + dz * a, z1 = az + dz * b; this.o.length = 0
      for (const i of c.grid.box(Math.min(x0, x1) - 4, Math.max(x0, x1) + 4, Math.min(z0, z1) - 4, Math.max(z0, z1) + 4, this.o)) {
        const s = c.slots[i]; if (!this.solid(s)) continue; const k = c.spec(s.kind), co = Math.cos(s.h), si = Math.sin(s.h), px = ax - s.x, pz = az - s.z, lx = px * co + pz * si, lz = pz * co - px * si, ux = dx * co + dz * si, uz = dz * co - dx * si
        let t0 = 0, t1 = out; const slab = (p, d, h0, h1) => { if (Math.abs(d) < 1e-9) return p >= h0 && p <= h1; let u = (h0 - p) / d, v = (h1 - p) / d; if (u > v) { const w = u; u = v; v = w } if (u > t0) t0 = u; if (v < t1) t1 = v; return t0 < t1 }
        if (slab(lx, ux, -k.width / 2, k.width / 2) && slab(lz, uz, -k.length / 2, k.length / 2) && slab(ay - s.y, dy, 0, k.height * .92) && t0 > 0 && t0 < out) out = t0
      } }
    return out
  }
}
