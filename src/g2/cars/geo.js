// Vehicle modelling kit (from Meewasin X, extended): smooth implicit body skins with exact normals, CAD-like panel cuts with real gaps, small bevelled parts.
// Everything is modelled facing +Z with the driver at +X, then turned to Bridge City's -Z when a Bin is packed. Runs in Node too (tools/bake-cars.mjs).
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
V.sub = (a, b) => a.map((v, i) => v - b[i]); V.cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; V.norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
export const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * h * k / 6; };
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * h * k / 6; };
export const gauss = (v, w) => Math.exp(-v * v / (w * w));

// natural cubic spline through [[x,y],...] (curvature continuous, so highlights flow)
export function spl(pts) {
  pts = [...pts].sort((a, b) => a[0] - b[0]);
  const n = pts.length, x = pts.map(p => p[0]), y = pts.map(p => p[1]), m = new Array(n).fill(0), u = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) { const s = (x[i] - x[i - 1]) / (x[i + 1] - x[i - 1]), p = s * m[i - 1] + 2; m[i] = (s - 1) / p; u[i] = (6 * ((y[i + 1] - y[i]) / (x[i + 1] - x[i]) - (y[i] - y[i - 1]) / (x[i] - x[i - 1])) / (x[i + 1] - x[i - 1]) - s * u[i - 1]) / p; }
  for (let i = n - 2; i >= 0; i--) m[i] = m[i] * m[i + 1] + u[i];
  m[0] = m[n - 1] = 0;
  const s0 = (y[1] - y[0]) / (x[1] - x[0]) - (x[1] - x[0]) * m[1] / 6, s1 = (y[n - 1] - y[n - 2]) / (x[n - 1] - x[n - 2]) + (x[n - 1] - x[n - 2]) * m[n - 2] / 6;
  return v => {
    if (v <= x[0]) return y[0] + (v - x[0]) * s0; if (v >= x[n - 1]) return y[n - 1] + (v - x[n - 1]) * s1;
    let i = 1; while (v > x[i]) i++;
    const h = x[i] - x[i - 1], a = (x[i] - v) / h, b = 1 - a;
    return a * y[i - 1] + b * y[i] + ((a * a * a - a) * m[i - 1] + (b * b * b - b) * m[i]) * h * h / 6;
  };
}

// signed distance to a rounded polygon, negative inside
export function poly(pts, r = 0) {
  let A = 0; const n = pts.length; for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; A += p[0] * q[1] - q[0] * p[1]; }
  const sg = Math.sign(A), q = pts.map((p, i) => {
    if (!r) return p; const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    let ex = p[0] - a[0], ey = p[1] - a[1], fx = b[0] - p[0], fy = b[1] - p[1]; const el = Math.hypot(ex, ey), fl = Math.hypot(fx, fy); ex /= el; ey /= el; fx /= fl; fy /= fl;
    const n1x = -ey * sg, n1y = ex * sg, n2x = -fy * sg, n2y = fx * sg, k = r / Math.max(.35, 1 + n1x * n2x + n1y * n2y); return [p[0] + (n1x + n2x) * k, p[1] + (n1y + n2y) * k];
  });
  return (px, py) => {
    let d = 1e9, s = 1;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const vi = q[i], vj = q[j], ex = vj[0] - vi[0], ey = vj[1] - vi[1], wx = px - vi[0], wy = py - vi[1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)), bx = wx - ex * t, by = wy - ey * t;
      d = Math.min(d, bx * bx + by * by); const c1 = py >= vi[1], c2 = py < vj[1], c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
    }
    return s * Math.sqrt(d) - r;
  };
}

const G = [0, 0, 0];
export function grad(F, x, y, z, e = .0015) { G[0] = F(x + e, y, z) - F(x - e, y, z); G[1] = F(x, y + e, z) - F(x, y - e, z); G[2] = F(x, y, z + e) - F(x, y, z - e); const l = Math.hypot(G[0], G[1], G[2]) || 1; G[3] = l / (2 * e); G[0] /= l; G[1] /= l; G[2] /= l; return G; }

// Surface nets over F(x,y,z)=0. half=true meshes x>=0 with verts exactly on x=0 (F must be symmetric).
export function skin(F, lo, hi, h, half = true) {
  const x0 = half ? -h / 2 : lo[0], nx = Math.ceil((hi[0] - x0) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, f = new Float32Array(nx * ny * nz).fill(9);
  const id = (i, j, k) => i + nx * (j + ny * k), B = 4, hd = h * B * .87;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = F(x0 + (i + 1.5) * h, lo[1] + (j + 1.5) * h, lo[2] + (k + 1.5) * h), far = Math.abs(c) > hd * 2.4;
    for (let kk = k; kk < Math.min(k + B, nz); kk++) for (let jj = j; jj < Math.min(j + B, ny); jj++) for (let ii = i; ii < Math.min(i + B, nx); ii++) f[id(ii, jj, kk)] = far ? c : F(x0 + ii * h, lo[1] + jj * h, lo[2] + kk * h);
  }
  const cell = new Int32Array(nx * ny * nz).fill(-1), P = [], N = [], I = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = id(i, j, k), v = [f[c], f[c + 1], f[c + nx], f[c + nx + 1], f[c + nx * ny], f[c + nx * ny + 1], f[c + nx * ny + nx], f[c + nx * ny + nx + 1]]; let m = 0; for (let q = 0; q < 8; q++) if (v[q] < 0) m++; if (!m || m === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0; const E = (a, b) => { if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); sx += (a & 1) * (1 - t) + (b & 1) * t; sy += (a >> 1 & 1) * (1 - t) + (b >> 1 & 1) * t; sz += (a >> 2) * (1 - t) + (b >> 2) * t; n++; } };
    E(0, 1); E(2, 3); E(4, 5); E(6, 7); E(0, 2); E(1, 3); E(4, 6); E(5, 7); E(0, 4); E(1, 5); E(2, 6); E(3, 7);
    let x = x0 + (i + sx / n) * h, y = lo[1] + (j + sy / n) * h, z = lo[2] + (k + sz / n) * h; if (half && i === 0) x = 0;
    cell[c] = P.length / 3; P.push(x, y, z); N.push(0, 0, 0);
  }
  const q4 = (a, b, c, d) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; const D = (u, v) => (P[u * 3] - P[v * 3]) ** 2 + (P[u * 3 + 1] - P[v * 3 + 1]) ** 2 + (P[u * 3 + 2] - P[v * 3 + 2]) ** 2; D(a, c) <= D(b, d) ? I.push(a, b, c, a, c, d) : I.push(b, c, d, b, d, a); };
  const sy = nx, sz = nx * ny;
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = half ? 0 : 1; i < nx - 1; i++) {
    const c = id(i, j, k), a = f[c] < 0;
    if (a !== f[c + 1] < 0 && !(half && i === 0 && false)) { const q = [cell[c - sy - sz], cell[c - sz], cell[c], cell[c - sy]]; a ? q4(q[0], q[1], q[2], q[3]) : q4(q[3], q[2], q[1], q[0]); }
    if (i > 0) {
      if (a !== f[c + sy] < 0) { const q = [cell[c - 1 - sz], cell[c - 1], cell[c], cell[c - sz]]; a ? q4(q[0], q[1], q[2], q[3]) : q4(q[3], q[2], q[1], q[0]); }
      if (a !== f[c + sz] < 0) { const q = [cell[c - 1 - sy], cell[c - sy], cell[c], cell[c - 1]]; a ? q4(q[0], q[1], q[2], q[3]) : q4(q[3], q[2], q[1], q[0]); }
    }
  }
  const M = {P, N, I, F, h, half};
  // relax + reproject for even triangles, then exact normals
  const nb = P.length / 3, acc = new Float32Array(nb * 4);
  for (let it = 0; it < 2; it++) {
    acc.fill(0); for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const a = I[t + e], b = I[t + (e + 1) % 3]; for (const [u, v] of [[a, b], [b, a]]) { acc[u * 4] += P[v * 3]; acc[u * 4 + 1] += P[v * 3 + 1]; acc[u * 4 + 2] += P[v * 3 + 2]; acc[u * 4 + 3]++; } }
    for (let i = 0; i < nb; i++) { const w = acc[i * 4 + 3]; if (!w) continue; const m0 = P[i * 3] === 0 && half; for (let d = 0; d < 3; d++) P[i * 3 + d] += (acc[i * 4 + d] / w - P[i * 3 + d]) * .5; if (m0) P[i * 3] = 0; project(M, i); }
  }
  for (let i = 0; i < nb; i++) project(M, i);
  return M;
}
function project(M, i) { const {P, N, F} = M; let g; const mid = M.half && P[i * 3] === 0; for (let k = 0; k < 2; k++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], v = F(x, y, z); g = grad(F, x, y, z); const s = clamp(v / g[3], -M.h, M.h); if (!mid) P[i * 3] -= g[0] * s; P[i * 3 + 1] -= g[1] * s; P[i * 3 + 2] -= g[2] * s; } g = grad(F, P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); if (mid) g[0] = 0; N[i * 3] = g[0]; N[i * 3 + 1] = g[1]; N[i * 3 + 2] = g[2]; }

// Split mesh by d(x,y,z,nx,ny,nz). Returns [d>0 part, d<0 part], edge follows the curve exactly.
export function cut(M, d, snap = .28) {
  const P = M.P.slice(), N = M.N.slice(), {I, F, h} = M, n = P.length / 3, D = new Float64Array(n), W = {P, N, F, h, half: M.half}, bd = M.bd || new Set();
  const ev = i => d(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2]);
  // slide a vertex along the skin until it sits exactly on the curve
  function settle(i, lim) { let went = 0; for (let k = 0; k < 4; k++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], e = .001, nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2], v = d(x, y, z, nx, ny, nz); if (k && Math.abs(v) < 2e-5) return true; let gx = (d(x + e, y, z, nx, ny, nz) - d(x - e, y, z, nx, ny, nz)) / (2 * e), gy = (d(x, y + e, z, nx, ny, nz) - d(x, y - e, z, nx, ny, nz)) / (2 * e), gz = (d(x, y, z + e, nx, ny, nz) - d(x, y, z - e, nx, ny, nz)) / (2 * e); const dt = gx * nx + gy * ny + gz * nz; gx -= dt * nx; gy -= dt * ny; gz -= dt * nz; const mid = M.half && x === 0; if (mid) gx = 0; const g2 = gx * gx + gy * gy + gz * gz; if (g2 < .02) return false; const s = v / g2; went += Math.abs(s) * Math.sqrt(g2); if (went > lim) return false; P[i * 3] -= gx * s; P[i * 3 + 1] -= gy * s; P[i * 3 + 2] -= gz * s; project(W, i); } return true; }
  for (let i = 0; i < n; i++) {
    D[i] = ev(i); if (Math.abs(D[i]) > h * snap * 1.5 || bd.has(i)) continue;
    const sv = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]; if (settle(i, h * snap)) D[i] = 0; else { P[i * 3] = sv[0]; P[i * 3 + 1] = sv[1]; P[i * 3 + 2] = sv[2]; }
  }
  const map = new Map(), nbd = new Set(bd);
  const X = (a, b) => {
    if (a > b) [a, b] = [b, a]; const key = a * 4194304 + b; let r = map.get(key); if (r !== undefined) return r;
    let lo = 0, hi = 1, dl = D[a], t = .5; const p = [0, 0, 0], q = [0, 0, 0];
    for (let k = 0; k < 9; k++) { t = (lo + hi) / 2; for (let c = 0; c < 3; c++) { p[c] = P[a * 3 + c] * (1 - t) + P[b * 3 + c] * t; q[c] = N[a * 3 + c] * (1 - t) + N[b * 3 + c] * t; } const v = d(p[0], p[1], p[2], q[0], q[1], q[2]); if (v > 0 === dl > 0) lo = t; else hi = t; }
    r = P.length / 3; P.push(...p); N.push(...q); project(W, r); settle(r, h * .3); if (bd.has(a) && bd.has(b)) nbd.add(r); map.set(key, r); return r;
  };
  const out = [[], []];
  for (let t = 0; t < I.length; t += 3) {
    const v = [I[t], I[t + 1], I[t + 2]], s = v.map(i => Math.sign(D[i])); if (s[0] >= 0 && s[1] >= 0 && s[2] >= 0) { out[0].push(...v); continue; } if (s[0] <= 0 && s[1] <= 0 && s[2] <= 0) { out[1].push(...v); continue; }
    for (let side = 0; side < 2; side++) { const w = side ? -1 : 1, pl = []; for (let e = 0; e < 3; e++) { const a = v[e], b = v[(e + 1) % 3], sa = s[e] * w, sb = s[(e + 1) % 3] * w; if (sa >= 0) pl.push(a); if (sa * sb < 0) pl.push(X(a, b)); } for (let k = 2; k < pl.length; k++) out[side].push(pl[0], pl[k - 1], pl[k]); }
  }
  for (let i = 0; i < n; i++) if (D[i] === 0) nbd.add(i); for (const r of map.values()) nbd.add(r);
  return out.map(I2 => compact({P, N, I: I2, F, h, half: M.half}, nbd));
}
function compact(M, bd) { const mp = new Map(), P = [], N = [], b2 = new Set(), I = M.I.map(i => { let r = mp.get(i); if (r === undefined) { r = P.length / 3; mp.set(i, r); for (let c = 0; c < 3; c++) { P.push(M.P[i * 3 + c]); N.push(M.N[i * 3 + c]); } if (bd?.has(i)) b2.add(r); } return r; }); return {...M, P, N, I, bd: b2}; }

// Give a panel real edges: pulls the border back by gap, rounds it over, folds it inward. Returns {panel, rim}
export function edge(M, {gap = .002, bevel = .003, depth = .014} = {}) {
  const {P, N, I} = M, cnt = new Map(), K = (a, b) => a < b ? a * 4194304 + b : b * 4194304 + a; for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const k = K(I[t + e], I[t + (e + 1) % 3]); cnt.set(k, (cnt.get(k) || 0) + 1); }
  const E = [], T = new Map(), a = V(), b = V(), n = V(), c = V();
  for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const i = I[t + e], j = I[t + (e + 1) % 3]; if (cnt.get(K(i, j)) !== 1) continue; if (M.half && Math.abs(P[i * 3]) < 1e-7 && Math.abs(P[j * 3]) < 1e-7) continue; E.push([i, j]); a.fromArray(P, i * 3); b.fromArray(P, j * 3); n.set(N[i * 3] + N[j * 3], N[i * 3 + 1] + N[j * 3 + 1], N[i * 3 + 2] + N[j * 3 + 2]).normalize(); c.copy(b).sub(a); const len = c.length(); if (len < 1e-7) continue; c.cross(n).normalize(); for (const v of [i, j]) { if (!T.has(v)) T.set(v, V()); T.get(v).addScaledVector(c, 1); } }
  const Q = P.slice(), R = {P: [], N: [], I: []}, id = new Map();
  for (const [v, t] of T) { n.fromArray(N, v * 3); if (M.half && P[v * 3] === 0) t.x = 0; t.addScaledVector(n, -t.dot(n)); if (t.lengthSq() < 1e-8) t.set(0, 0, 0); else t.normalize(); a.fromArray(P, v * 3); const r = R.P.length / 3; id.set(v, r); b.copy(a).addScaledVector(t, -(gap + bevel)); b.toArray(Q, v * 3); 
    for (const [o, i, nn] of [[gap + bevel, 0, n], [gap, bevel, t], [gap, bevel + depth, t]]) { c.copy(a).addScaledVector(t, -o).addScaledVector(n, -i); R.P.push(c.x, c.y, c.z); R.N.push(nn.x, nn.y, nn.z); } }
  for (const [i, j] of E) { const p = id.get(i), q = id.get(j); if (p === undefined || q === undefined) continue; for (let k = 0; k < 2; k++) R.I.push(q + k, p + k, p + k + 1, q + k, p + k + 1, q + k + 1); }
  return {panel: {...M, P: Q}, rim: R, edges: E, T};
}
export function offset(M, d) { const P = M.P.slice(); for (let i = 0; i < P.length; i++) P[i] += M.N[i] * d; if (M.half) for (let i = 0; i < P.length; i += 3) if (M.P[i] === 0) P[i] = 0; return {...M, P}; }
export const flip = M => ({...M, N: M.N.map(v => -v), I: M.I.map((_, k) => M.I[k - k % 3 + 2 - k % 3])});

// ---- small parts, all return {P,N,I,U?} ----
export function fromGeo(g) { const I = g.index ? Array.from(g.index.array) : Array.from({length: g.attributes.position.count}, (_, i) => i); const r = {P: Array.from(g.attributes.position.array), N: Array.from(g.attributes.normal.array), I}; g.dispose(); return r; }
// chamfered box, 44 tris, normals blend across the chamfer so it reads as rounded
function cbox(w, h, d, r) { const H = [w / 2, h / 2, d / 2], P = [], N = [], I = [], id = (ax, s, u, v) => ax * 8 + (s > 0 ? 4 : 0) + (u > 0 ? 2 : 0) + (v > 0 ? 1 : 0); for (let a = 0; a < 3; a++) for (const s of [-1, 1]) for (const u of [-1, 1]) for (const v of [-1, 1]) { const p = [0, 0, 0], n = [0, 0, 0], b = (a + 1) % 3, c = (a + 2) % 3; p[a] = s * H[a]; p[b] = u * (H[b] - r); p[c] = v * (H[c] - r); n[a] = s; P.push(...p); N.push(...n); } const tri = (x, y, z) => { const e = (i, j, k) => P[j * 3 + k] - P[i * 3 + k], ux = e(x, y, 0), uy = e(x, y, 1), uz = e(x, y, 2), vx = e(x, z, 0), vy = e(x, z, 1), vz = e(x, z, 2), d2 = (uy * vz - uz * vy) * (P[x * 3] + P[y * 3] + P[z * 3]) + (uz * vx - ux * vz) * (P[x * 3 + 1] + P[y * 3 + 1] + P[z * 3 + 1]) + (ux * vy - uy * vx) * (P[x * 3 + 2] + P[y * 3 + 2] + P[z * 3 + 2]); d2 > 0 ? I.push(x, y, z) : I.push(x, z, y); };
  for (let a = 0; a < 3; a++) { for (const s of [-1, 1]) { const q = [id(a, s, -1, -1), id(a, s, 1, -1), id(a, s, 1, 1), id(a, s, -1, 1)]; tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); } const b = (a + 1) % 3; for (const s of [-1, 1]) for (const t of [-1, 1]) { const A = [id(a, s, t, -1), id(a, s, t, 1)], B = [id(b, t, -1, s), id(b, t, 1, s)]; tri(A[0], A[1], B[1]); tri(A[0], B[1], B[0]); } } for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(id(0, x, y, z), id(1, y, z, x), id(2, z, x, y)); return {P, N, I}; }
export const rbox = (w, h, d, r = .01, s = 2) => s < 3 ? cbox(w, h, d, Math.min(r, w * .49, h * .49, d * .49)) : fromGeo(new RoundedBoxGeometry(w, h, d, s, Math.min(r, w * .49, h * .49, d * .49)));
export const cyl = (r, l, s = 20, r2 = r, b = Math.min(.004, l * .2)) => lathe([[0, -l / 2], [r - b, -l / 2], [r, -l / 2 + b], [r2, l / 2 - b], [r2 - b, l / 2], [0, l / 2]], s); // along X
export const ball = (r, s = 16) => fromGeo(new THREE.SphereGeometry(r, s, Math.ceil(s * .6)));
export function tube(pts, r, seg = 8, n = 0, closed = false) { const c = new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V(...p)), closed, 'centripetal'); return fromGeo(new THREE.TubeGeometry(c, n || Math.max(2, (pts.length - 1) * (pts.length > 2 ? 6 : 1)), r, seg, closed)); }
// straight rod with closed bevelled ends
export function rod(a, b, r, s = 10, r2 = r) { a = V(...a); b = V(...b); const l = a.distanceTo(b), g = cyl(r, l, s, r2), q = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), b.clone().sub(a).normalize()); return xf(g, new THREE.Matrix4().compose(a.add(b).multiplyScalar(.5), q, V(1, 1, 1))); }
// polyline tube with soft bends (roll cages, frames)
export function pipe(pts, r, s = 8, bend = .06) { const o = []; pts = pts.map(p => V(...p)); pts.forEach((p, i) => { if (!i || i === pts.length - 1) { o.push(p); return; } const a = pts[i - 1].clone().sub(p), b = pts[i + 1].clone().sub(p), k = Math.min(bend, a.length() * .45, b.length() * .45), A = p.clone().addScaledVector(a.normalize(), k), B = p.clone().addScaledVector(b.normalize(), k); for (let t = 0; t <= 4; t++) { const u = t / 4; o.push(A.clone().multiplyScalar((1 - u) ** 2).addScaledVector(p, 2 * u * (1 - u)).addScaledVector(B, u * u)); } }); return sweep(o, r, s); }
export function sweep(o, r, s = 8, flat = 1) {
  const R = {P: [], N: [], I: []}, n = o.length, up = V(), t = V(), sd = V(), pr = V(); let ref = Math.abs(o[1].clone().sub(o[0]).normalize().y) > .9 ? V(1, 0, 0) : V(0, 1, 0);
  for (let i = 0; i < n; i++) { t.copy(o[Math.min(i + 1, n - 1)]).sub(o[Math.max(i - 1, 0)]).normalize(); sd.crossVectors(ref, t).normalize(); up.crossVectors(t, sd).normalize(); ref = up.clone(); const rr = typeof r === 'function' ? r(i / (n - 1)) : r; for (let k = 0; k <= s; k++) { const a = k / s * Math.PI * 2; pr.copy(sd).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a) * flat); R.P.push(o[i].x + pr.x * rr, o[i].y + pr.y * rr, o[i].z + pr.z * rr); pr.normalize(); R.N.push(pr.x, pr.y, pr.z); } }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < s; k++) { const a = i * (s + 1) + k, b = a + s + 1; R.I.push(a, a + 1, b, a + 1, b + 1, b); }
  for (const [i, sg] of [[0, -1], [n - 1, 1]]) { t.copy(o[i ? i : 1]).sub(o[i ? i - 1 : 0]).normalize().multiplyScalar(sg); const c = R.P.length / 3; R.P.push(...o[i].toArray()); R.N.push(...t.toArray()); for (let k = 0; k <= s; k++) { const q = (i * (s + 1) + k) * 3; R.P.push(R.P[q], R.P[q + 1], R.P[q + 2]); R.N.push(...t.toArray()); } for (let k = 0; k < s; k++) sg > 0 ? R.I.push(c, c + 1 + k, c + 2 + k) : R.I.push(c, c + 2 + k, c + 1 + k); }
  return R;
}
// lathe about X axis from [[radius,x],...]; hard edges where the profile turns more than 40 degrees
export function lathe(prof, s = 32, arc = Math.PI * 2, a0 = 0) {
  const R = {P: [], N: [], I: []}, n = prof.length, sn = []; for (let i = 0; i < n - 1; i++) { const dr = prof[i + 1][0] - prof[i][0], dx = prof[i + 1][1] - prof[i][1], l = Math.hypot(dr, dx) || 1; sn.push([-dx / l * -1, -dr / l]); }
  for (let i = 0; i < n - 1; i++) { const N0 = sn[i], f = (o) => { if (!o) return N0; const c = o[0] * N0[0] + o[1] * N0[1]; if (c < .76) return N0; const x = o[0] + N0[0], y = o[1] + N0[1], l = Math.hypot(x, y); return [x / l, y / l]; }, na = f(sn[i - 1]), nb = f(sn[i + 1]), base = R.P.length / 3;
    for (let k = 0; k <= s; k++) { const a = a0 + k / s * arc, c = Math.cos(a), d = Math.sin(a); for (const [p, m] of [[prof[i], na], [prof[i + 1], nb]]) { R.P.push(p[1], p[0] * c, p[0] * d); R.N.push(m[1], m[0] * c, m[0] * d); } }
    for (let k = 0; k < s; k++) { const a = base + k * 2; if (prof[i][0] > 1e-6) R.I.push(a, a + 2, a + 1); if (prof[i + 1][0] > 1e-6) R.I.push(a + 2, a + 3, a + 1); } }
  return R;
}
// extrude 2D outline [[a,b]..] along third axis with bevel. plane 'xy' (depth z), 'zy' (depth x), 'xz' (depth y)
export function plate(pts, depth, plane = 'xy', bevel = .004, holes) { const sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); if (holes) sh.holes = holes.map(h => new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1])))); const b = Math.min(bevel, depth * .4), g = new THREE.ExtrudeGeometry(sh, {depth: depth - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, curveSegments: 1}); g.translate(0, 0, b - depth / 2); const m = new THREE.Matrix4(); if (plane === 'zy') m.makeBasis(V(0, 0, 1), V(0, 1, 0), V(-1, 0, 0)); if (plane === 'xz') m.makeBasis(V(1, 0, 0), V(0, 0, 1), V(0, -1, 0)); g.applyMatrix4(m); return crease(fromGeo(g)); }
export function crease(M, ang = 32) { let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(M.P, 3)); g.setIndex(M.I); g = g.toNonIndexed(); const p = g.attributes.position, n = p.count, fn = [], mp = new Map(), a = V(), b = V(), c = V(), key = i => Math.round(p.getX(i) * 2e4) + ',' + Math.round(p.getY(i) * 2e4) + ',' + Math.round(p.getZ(i) * 2e4); for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); const m = b.clone().cross(c); fn.push(m); for (let k = 0; k < 3; k++) { const q = key(i + k); mp.has(q) || mp.set(q, []); mp.get(q).push(m); } } const N = [], co = Math.cos(ang * Math.PI / 180), s = V(); for (let i = 0; i < n; i++) { const f = fn[i / 3 | 0], fl = f.length() || 1; s.set(0, 0, 0); for (const o of mp.get(key(i))) if (o.dot(f) >= co * fl * o.length()) s.add(o); s.normalize(); N.push(s.x, s.y, s.z); } return {P: Array.from(p.array), N, I: Array.from({length: n}, (_, i) => i)}; }
// skin a list of closed rings (arrays of [x,y,z]) smoothly
export function loft(rings, {ang = 50, caps = true} = {}) { const P = [], I = [], n = rings[0].length; rings.forEach(r => r.forEach(p => P.push(...p))); for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + (k + 1) % n; I.push(a, b, a + n, b, b + n, a + n); } if (caps) for (const [r, sg] of [[0, 0], [rings.length - 1, 1]]) { const c = P.length / 3, q = rings[r].reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n, s[2] + p[2] / n], [0, 0, 0]); P.push(...q); for (let k = 0; k < n; k++) { const a = r * n + k, b = r * n + (k + 1) % n; sg ? I.push(a, b, c) : I.push(b, a, c); } } let vol = 0; for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3]; vol += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) + P[a + 1] * (P[b + 2] * P[c] - P[b] * P[c + 2]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]); } if (vol < 0) for (let t = 0; t < I.length; t += 3) [I[t], I[t + 1]] = [I[t + 1], I[t]]; return crease({P, I}, ang); }
const _m3 = new THREE.Matrix3(), _v = V();
export function xf(M, m) { const P = [], N = []; _m3.getNormalMatrix(m); for (let i = 0; i < M.P.length; i += 3) { _v.fromArray(M.P, i).applyMatrix4(m); P.push(_v.x, _v.y, _v.z); _v.fromArray(M.N, i).applyMatrix3(_m3).normalize(); N.push(_v.x, _v.y, _v.z); } const r = {...M, P, N}; if (m.determinant() < 0) r.I = M.I.map((_, k) => M.I[k - k % 3 + 2 - k % 3]); return r; }
const _e = new THREE.Euler(), _q = new THREE.Quaternion();
export const at = (M, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => xf(M, new THREE.Matrix4().compose(V(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), V(sx, sy, sz)));
export const mir = M => xf(M, new THREE.Matrix4().makeScale(-1, 1, 1));
// flat or curved text/decal patch; uv rect [u0,v0,u1,v1]; corners a(top-left) b(top-right) c(bottom-right) d(bottom-left)
export function patch(a, b, c, d, uv) { a = V(...a); b = V(...b); c = V(...c); d = V(...d); const n = d.clone().sub(a).cross(b.clone().sub(a)).normalize().toArray(); return {P: [...a, ...b, ...c, ...d], N: [...n, ...n, ...n, ...n], I: [0, 3, 1, 1, 3, 2], U: [uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]]}; }

// Lamp channels: what lights a surface up. See lampPower() in mat.js.
export const CH = {head: 1, drl: 2, tail: 3, brake: 4, red: 5, blue: 6, sig: 7, on: 8, plate: 9, sign: 10, amber: 11, dash: 12};
// Collects parts per material. col linear rgb + a; pbr: rough, metal, lamp channel, strength 0..8. a on paint = how much of the car's own colour, elsewhere = how much road dirt sticks.
export class Bin {
  constructor() { this.m = {}; this.wh = 0; }
  n() { return {P: [], N: [], C: [], B: [], U: [], I: [], W: []}; }
  add(mat, M, col = [1, 1, 1], b = [], both = false) {
    if (!M || !M.I.length) return this; const o = this.m[mat] ||= this.n(), base = o.P.length / 3, n = M.P.length / 3, B = [b[0] ?? .5, b[1] ?? 0, b[2] ?? 0, b[3] ?? 0], c = [col[0], col[1], col[2], col[3] ?? 1];
    for (let i = 0; i < M.P.length; i++) { o.P.push(M.P[i]); o.N.push(M.N[i]); } for (let i = 0; i < n; i++) { M.C ? o.C.push(M.C[i * 4], M.C[i * 4 + 1], M.C[i * 4 + 2], M.C[i * 4 + 3]) : o.C.push(c[0], c[1], c[2], c[3]); M.B ? o.B.push(M.B[i * 4], M.B[i * 4 + 1], M.B[i * 4 + 2], M.B[i * 4 + 3]) : o.B.push(B[0], B[1], B[2], B[3]); o.U.push(M.U ? M.U[i * 2] : .998, M.U ? M.U[i * 2 + 1] : .998); o.W.push(this.wh); } for (const i of M.I) o.I.push(i + base);
    if (both) this.add(mat, mir(M), col, b); return this;
  }
  // typed arrays, turned to face -Z, identical vertices joined, triangles with no area dropped
  pack(mat) {
    const o = this.m[mat]; if (!o || !o.I.length) return null; const n = o.P.length / 3, mp = new Map(), rm = new Uint32Array(n), pos = [], nrm = [], uv = [], col = [], pbr = []; const q = v => Math.round(Math.sqrt(clamp(v)) * 255), u8 = v => Math.round(clamp(v) * 255);
    for (let i = 0; i < n; i++) {
      const p = [-o.P[i * 3], o.P[i * 3 + 1], -o.P[i * 3 + 2]], m = [-o.N[i * 3], o.N[i * 3 + 1], -o.N[i * 3 + 2]], l = Math.hypot(...m) || 1, N = m.map(v => Math.round(v / l * 32767)); N.push(Math.round(o.W[i] * 32767)); const u = [Math.round(o.U[i * 2] * 65535), Math.round(o.U[i * 2 + 1] * 65535)], c = [q(o.C[i * 4]), q(o.C[i * 4 + 1]), q(o.C[i * 4 + 2]), u8(o.C[i * 4 + 3])], b = [u8(o.B[i * 4]), u8(o.B[i * 4 + 1]), Math.round(o.B[i * 4 + 2]), u8(o.B[i * 4 + 3] / 8)];
      const k = p.map(v => Math.round(v * 2e4)).join() + '|' + N.map(v => v >> 5).join() + '|' + u.join() + '|' + c.join() + '|' + b.join(); let r = mp.get(k); if (r === undefined) { r = pos.length / 3; mp.set(k, r); pos.push(...p); nrm.push(...N); uv.push(...u); col.push(...c); pbr.push(...b); } rm[i] = r;
    }
    const idx = []; for (let t = 0; t < o.I.length; t += 3) { const a = rm[o.I[t]], b = rm[o.I[t + 1]], c = rm[o.I[t + 2]]; if (a !== b && b !== c && a !== c) idx.push(a, b, c); }
    return {position: new Float32Array(pos), normal: new Int16Array(nrm), uv: new Uint16Array(uv), col: new Uint8Array(col), pbr: new Uint8Array(pbr), index: pos.length / 3 > 65535 ? new Uint32Array(idx) : new Uint16Array(idx)};
  }
}
export const march = (F, o, d, far = 3) => { let t = 0; for (let i = 0; i < 90 && t < far; i++) { const v = F(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (v < .0004) break; t += v * .6; } return [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t]; };

// height-field panel x = X(y,z) over a z/y rectangle, ready for cut()/edge()
export function sidePanel(X, z0, z1, y0, y1, h) { const F = (x, y, z) => x - X(y, z), nz = Math.ceil((z1 - z0) / h), ny = Math.ceil((y1 - y0) / h), P = [], N = [], I = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nz; i++) { const z = z0 + (z1 - z0) * i / nz, y = y0 + (y1 - y0) * j / ny; P.push(X(y, z), y, z); const g = grad(F, X(y, z), y, z); N.push(g[0], g[1], g[2]); } const w = nz + 1; for (let j = 0; j < ny; j++) for (let i = 0; i < nz; i++) { const a = j * w + i; I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } return {P, N, I, F, h, half: false}; }
// tangent hull around circles [z,y,r] listed counter-clockwise in (z,y)
export function hull(cs, st = 10) { const n = cs.length, ph = cs.map((a, i) => { const b = cs[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); return Math.atan2(dy, dx) - Math.acos((a[2] - b[2]) / L); }), p = []; for (let i = 0; i < n; i++) { let a = ph[(i + n - 1) % n], b = ph[i]; while (b < a - 1e-6) b += Math.PI * 2; while (b - a > Math.PI * 2) b -= Math.PI * 2; for (let k = 0; k <= st; k++) { const t = a + (b - a) * k / st; p.push([cs[i][0] + Math.cos(t) * cs[i][2], cs[i][1] + Math.sin(t) * cs[i][2]]); } } return p; }

// one mesh out of several, vertices that meet are shared again (for creases cut into a panel, see Body.line)
export function weld(L) { const o = {...L[0], P: [], N: [], I: [], bd: new Set()}, mp = new Map(); for (const m of L) { const id = []; for (let i = 0; i < m.P.length; i += 3) { const k = Math.round(m.P[i] * 1e6) + ',' + Math.round(m.P[i + 1] * 1e6) + ',' + Math.round(m.P[i + 2] * 1e6); let r = mp.get(k); if (r === undefined) { r = o.P.length / 3; mp.set(k, r); o.P.push(m.P[i], m.P[i + 1], m.P[i + 2]); o.N.push(m.N[i], m.N[i + 1], m.N[i + 2]); } id.push(r); if (m.bd?.has(i / 3)) o.bd.add(r); } for (const i of m.I) o.I.push(id[i]); } const I = []; for (let t = 0; t < o.I.length; t += 3) { const [a, b, c] = [o.I[t], o.I[t + 1], o.I[t + 2]]; if (a !== b && b !== c && a !== c) I.push(a, b, c); } o.I = I; return o; }
// soft ridge: height h, falls off over w, 6 mm radius on top
export const crest = (t, h, w) => h * Math.exp(-(Math.sqrt(t * t + 3.6e-5) - .006) / w);
// Fewer triangles where the surface is calm: drops a vertex when the triangles left behind still give nearly the same place and the same normal there. ang in degrees, tol and len in metres.
export function thin(M, {ang = .7, tol = .0009, len = .20, edges = true, passes = 6} = {}) {
  const P = M.P, N = M.N, nv = P.length / 3; let I = M.I; const co = Math.cos(ang * Math.PI / 180), L2 = len * len, half = M.half;
  const sub = (a, b) => [P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  for (let pass = 0; pass < passes; pass++) {
    const vt = Array.from({length: nv}, () => []), nt = I.length / 3, dead = new Uint8Array(nt), lock = new Uint8Array(nv); for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) vt[I[t * 3 + k]].push(t); let done = 0;
    for (let v = 0; v < nv; v++) {
      const T = vt[v]; if (!T.length || lock[v]) continue; const cnt = new Map(); for (const t of T) for (let k = 0; k < 3; k++) { const u = I[t * 3 + k]; if (u !== v) cnt.set(u, (cnt.get(u) || 0) + 1); }
      const rim = [...cnt].filter(e => e[1] === 1).map(e => e[0]), bnd = rim.length > 0; if (bnd && (!edges || rim.length !== 2)) continue; const mid = half && P[v * 3] === 0; let ok = true; for (const c of cnt.values()) if (c > 2) ok = false; if (!ok) continue; if ([...cnt.keys()].some(u => lock[u])) continue;
      let best = null, be = 1e9; for (const u of bnd ? rim : cnt.keys()) { if (mid && P[u * 3] !== 0) continue; const nw = []; let bad = false;
        for (const t of T) { const a = I[t * 3], b = I[t * 3 + 1], c = I[t * 3 + 2]; if (a === u || b === u || c === u) continue; const q = [a === v ? u : a, b === v ? u : b, c === v ? u : c], e1 = sub(q[1], q[0]), e2 = sub(q[2], q[0]), e3 = sub(q[2], q[1]), n = crs(e1, e2), A = Math.hypot(...n), l1 = dot(e1, e1), l2 = dot(e2, e2), l3 = dot(e3, e3), mx = Math.max(l1, l2, l3); if (mx > L2 || A < mx * .045) { bad = true; break; } const s = [0, 1, 2].map(k => N[q[0] * 3 + k] + N[q[1] * 3 + k] + N[q[2] * 3 + k]); if (dot(n, s) < A * Math.hypot(...s) * .94) { bad = true; break; } nw.push([q, n, A, e1, e2]); } if (bad || !nw.length) continue;
        // where v used to be, what do the new triangles say?
        let err = 1e9; if (bnd) { const w = rim[0] === u ? rim[1] : rim[0], e = sub(w, u), l = dot(e, e), d = sub(v, u), t = l ? dot(d, e) / l : 0; if (t < 0 || t > 1) continue; const off = Math.hypot(d[0] - e[0] * t, d[1] - e[1] * t, d[2] - e[2] * t), m = [0, 1, 2].map(k => N[u * 3 + k] * (1 - t) + N[w * 3 + k] * t), cc = (m[0] * N[v * 3] + m[1] * N[v * 3 + 1] + m[2] * N[v * 3 + 2]) / Math.hypot(...m); if (off < tol * .7 && cc > co) err = off / tol + (1 - cc) / (1 - co); }
        else for (const [q, n, A, e1, e2] of nw) { const d = sub(v, q[0]), nn = n.map(c => c / A), h = dot(d, nn), b1 = dot(crs(d, e2), nn) / A, b2 = dot(crs(e1, d), nn) / A; if (b1 < -.02 || b2 < -.02 || b1 + b2 > 1.02) continue; const b0 = 1 - b1 - b2, m = [0, 1, 2].map(k => N[q[0] * 3 + k] * b0 + N[q[1] * 3 + k] * b1 + N[q[2] * 3 + k] * b2), cc = (m[0] * N[v * 3] + m[1] * N[v * 3 + 1] + m[2] * N[v * 3 + 2]) / Math.hypot(...m); if (Math.abs(h) < tol && cc > co) err = Math.min(err, Math.abs(h) / tol + (1 - cc) / (1 - co)); }
        if (err < be) { be = err; best = [u, nw]; } }
      if (!best || be > 1.6) continue; const [u] = best; for (const t of T) { let has = false; for (let k = 0; k < 3; k++) if (I[t * 3 + k] === u) has = true; if (has) dead[t] = 1; else { for (let k = 0; k < 3; k++) if (I[t * 3 + k] === v) I[t * 3 + k] = u; } } for (const w of cnt.keys()) lock[w] = 1; lock[v] = 1; done++;
    }
    const J = []; for (let t = 0; t < nt; t++) if (!dead[t]) J.push(I[t * 3], I[t * 3 + 1], I[t * 3 + 2]); I = J; if (done < nv * .004) break;
  }
  return compact({...M, I}, M.bd);
}
