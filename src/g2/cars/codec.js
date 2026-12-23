// Baked car files: every number column stored as byte planes of the change from one vertex to the next, so gzip gets them small. Positions in steps of 0.2 mm.
const STEP = 5000, SPEC = {position: [3, 2], normal: [4, 2], uv: [2, 2], col: [4, 1], pbr: [4, 1], index: [1, 2]};
export const isPart = v => v && v.index && v.position;
const planes = (a, n, w) => { const m = a.length / n, o = new Uint8Array(a.length * w), M = w === 1 ? 255 : 65535; let q = 0; for (let k = 0; k < n; k++) { const lo = q, hi = q + m; let p = 0; for (let i = 0; i < m; i++) { const v = a[i * n + k], d = v - p & M, z = d > M >> 1 ? (M - d) * 2 + 1 : d * 2; p = v; o[lo + i] = z & 255; if (w > 1) o[hi + i] = z >> 8; } q += m * w; } return o; };
const back = (u, o, m, n, w, T) => { const a = new T(m * n), M = w === 1 ? 255 : 65535; let q = o; for (let k = 0; k < n; k++) { let p = 0; for (let i = 0; i < m; i++) { const z = w > 1 ? u[q + i] | u[q + m + i] << 8 : u[q + i]; p = p + (z & 1 ? M - (z >> 1) : z >> 1) & M; a[i * n + k] = p; } q += m * w; } return a; };
// tree of parts -> bytes: length, JSON head, data
export function encode(tree) {
  const out = []; let at = 0; const put = b => { const o = at; out.push(b); at += b.length; return o; };
  const part = p => { const h = {part: 1, v: p.position.length / 3, n: p.index.length}; for (const k in SPEC) { const [n, w] = SPEC[k]; let a = p[k]; if (k === 'position') a = Int32Array.from(a, x => Math.round(x * STEP)); if (k === 'index' && h.v > 65535) throw Error('part over 65535 vertices'); h[k] = put(planes(a, n, w)); } return h; };
  const walk = v => isPart(v) ? part(v) : Array.isArray(v) ? v.map(walk) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, w]) => typeof w !== 'function').map(([k, w]) => [k, k === 'D' ? w : walk(w)])) : v;
  const head = new TextEncoder().encode(JSON.stringify(walk(tree))), b = new Uint8Array(4 + head.length + at); new DataView(b.buffer).setUint32(0, head.length, true); b.set(head, 4); let o = 4 + head.length; for (const p of out) { b.set(p, o); o += p.length; } return b;
}
export function decode(b) {
  const n = new DataView(b.buffer, b.byteOffset).getUint32(0, true), o = 4 + n, head = JSON.parse(new TextDecoder().decode(b.subarray(4, o)));
  const part = h => { const g = (k, T) => back(b, o + h[k], k === 'index' ? h.n : h.v, SPEC[k][0], SPEC[k][1], T), q = g('position', Int16Array), P = new Float32Array(q.length); for (let i = 0; i < q.length; i++) P[i] = q[i] / STEP; return {position: P, normal: g('normal', Int16Array), uv: g('uv', Uint16Array), col: g('col', Uint8Array), pbr: g('pbr', Uint8Array), index: g('index', Uint16Array)}; };
  const walk = v => v?.part ? part(v) : Array.isArray(v) ? v.map(walk) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, w]) => [k, k === 'D' ? w : walk(w)])) : v;
  return walk(head);
}
