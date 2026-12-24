// STREET PROBE. What the street looks like from the middle of the road, kept in a small cube picture, so that paint, glass and chrome can show it:
// house fronts, road, parked cars, trees, lamps and lit shop windows, all in plain simple shapes. One side of the cube is drawn a frame.
// Two pictures: one on show, the next one being drawn a few metres further on; then one fades into the other, so nothing pops.
// A picture taken in one spot is bent to fit every other spot (box projection onto the walls of the street), so house fronts slide past a moving car.
// Use: material.envNode = streetEnv(). updateProbe(ctx,p,dt) once a frame before the picture is drawn. Scenes that are not the city keep their own sky light.
import * as THREE from 'three/webgpu';
import {Fn, If, Discard, attribute, abs, clamp, cubeTexture, dFdx, dFdy, dot, exp, float, floor, fract, fwidth, length, exp2, log2, max, min, mix, normalize, normalWorldGeometry, pmremTexture, positionGeometry, positionWorld, cameraPosition, cameraWorldMatrix, select, sin, smoothstep, step, uniform, vec2, vec3, vec4} from 'three/tsl';
import {Grid, inRing} from '../core/data.js';
import {U, ENV} from './env.js';
import {areaOf, obbOf} from './arch/walls.js';

const SIZE = [0, 128, 128], REACH = 130, HN = 72, HC = 4, EYE = 1.35; // picture size by quality, metres of town in it, height map: cells and metres a cell, height of the lens over the road
const V2 = () => uniform(new THREE.Vector2()), V3 = () => uniform(new THREE.Vector3()), C3 = () => uniform(new THREE.Color(0, 0, 0));
// one picture and the box it is stretched on: at = where it was taken, ax = along the street, lo and hi = walls behind, ahead, left and right
const side = () => ({rt: null, tex: cubeTexture(new THREE.CubeTexture()), at: V3(), ax: V2(), lo: V2(), hi: V2()}), A = side(), B = side(), fade = uniform(0), RES = uniform(1);
let city = null; const on = uniform(0).onRenderUpdate(({scene}) => scene === city ? 1 : 0);

// what a mirror at P sees in direction d
const look = (S, d, P, lod, one) => {
  const q = P.sub(S.at), turn = w => vec2(dot(w, S.ax), dot(w, vec2(S.ax.y.negate(), S.ax.x))), l = turn(d.xz).toVar(), p = clamp(turn(q.xz), S.lo.mul(.9), S.hi.mul(.9)).toVar(), y = clamp(q.y, .1 - EYE, 4).toVar();
  const wall = select(l.greaterThan(0), S.hi, S.lo).sub(p).div(select(abs(l).lessThan(1e-4), vec2(1e-4), l)), t = min(min(wall.x, wall.y), select(d.y.lessThan(-1e-3), y.add(EYE).negate().div(min(d.y, -1e-3)), float(1e4))).toVar(), h = p.add(l.mul(t)).toVar();
  // the road right beside a car lies in its shade
  const shade = mix(float(.45), float(1), smoothstep(.1, 1.9, t));
  const v = vec3(h.x.mul(S.ax.x).sub(h.y.mul(S.ax.y)), y.add(d.y.mul(t)), h.x.mul(S.ax.y).add(h.y.mul(S.ax.x))).toVar(), at = o => S.tex.sample(o ? v.add(vec3(...o).mul(s)) : v).level(lod).rgb; if (one) return at().mul(shade);
  // four looks half a texel apart, at the corners of a tetrahedron (on any side of the cube that is a square): one look shows the texels as squares on a flat pane close by
  const s = max(abs(v.x), max(abs(v.y), abs(v.z))).mul(exp2(lod)).div(RES).toVar(); return at([1, 1, 1]).add(at([1, -1, -1])).add(at([-1, 1, -1])).add(at([-1, -1, 1])).mul(shade.mul(.25));
};
class StreetEnv extends THREE.Node {
  static get type() { return 'StreetEnv'; }
  constructor(gain = 1, blur = 0) { super('vec3'); this.pm = null; this.gain = gain; this.blur = blur; this.updateBeforeType = THREE.NodeUpdateType.RENDER; }
  updateBefore({scene}) { if (this.pm && scene?.environment) this.pm.value = scene.environment; }
  setup(b) {
    const d0 = b.context.getUV(this, b), rough = b.context.getTextureLevel(this), env = b.scene?.environment || null, d1 = vec3(d0).toVar(); if (env) this.pm ??= pmremTexture(env);
    // blur: by roughness, and never finer than the pixels can show, or far cars would sparkle
    const wide = max(length(dFdx(d1)), length(dFdy(d1))).mul(RES.mul(.5)), lod = clamp(log2(max(max(rough.mul(rough).mul(RES.mul(.62)), wide), 1)), this.blur, 5.5).toVar(), pm = env && pmremTexture(env, d1, rough), self = this, soft = rough.isConstNode && rough.value === 1; this.pm = pm; // soft: the light all around, half of it as everything else in town gets it
    return Fn(() => { const o = vec3(0).toVar(), d = normalize(d1).toVar(), P = positionWorld; If(on.greaterThan(.5), () => { o.assign(look(A, d, P, lod, soft)); If(fade.greaterThan(.002), () => { o.assign(mix(o, look(B, d, P, lod, soft), fade)); }); }).Else(() => { if (self.pm) o.assign(self.pm); }); if (soft && self.pm) o.assign(mix(o, self.pm, .5)); return o.mul(mix(float(self.gain), float(1), smoothstep(.06, .25, rough))); })();
  }
}
// gain: how much stronger than real the sharp reflections are. blur: the finest level ever shown (0 = .7 degrees a texel, each step doubles it); the simple town is only believable a little out of focus
export const streetEnv = (gain, blur) => ENV.quality ? new StreetEnv(gain, blur) : null;

// ---------- the simple town
const LIT = {sun: C3(), sky: C3(), dir: V3(), k: uniform(1), lamp: C3()};
// light on a plain surface: sun where it reaches, sky from above, a little light back from the ground
const lightOn = (n, sun) => LIT.sun.mul(max(dot(n, LIT.dir), 0).mul(sun)).add(LIT.sky.mul(n.y.mul(.25).add(.62))).add(LIT.sun.mul(LIT.dir.y.max(0)).mul(n.y.negate().mul(.5).add(.5)).mul(.10));
const out = c => c.mul(LIT.k);
const basic = f => { const m = new THREE.MeshBasicNodeMaterial(); m.fog = false; m.side = THREE.DoubleSide; m.colorNode = f; return m; };
function wallMat() {
  const c = attribute('col', 'vec4'), f = attribute('inf', 'vec4'), s = attribute('suv', 'vec3'), n = attribute('nrm', 'vec4').xyz;
  return basic(Fn(() => {
    const kind = f.x.mul(255).add(.5).floor().toVar(), every = f.y.mul(10).max(.3), fh = f.z.mul(8).max(.5), p = vec2(s.x.div(every), s.y.div(fh)).toVar(), fw = fwidth(p).max(1e-3).toVar(), is = k => step(abs(kind.sub(k)), .5);
    const bar = (x, w, f) => mix(clamp(float(w * .5).sub(abs(fract(x).sub(.5))).div(f).add(.5), 0, 1), float(w), smoothstep(.45, 1.1, f)), win = mix(bar(p.x, .5, fw.x), mix(float(1), bar(p.x, .92, fw.x), is(3)), is(2).add(is(3)).min(1)).mul(bar(p.y.add(.02), .52, fw.y)).mul(step(.5, kind)).mul(step(kind, 3.5)).mul(step(.6, s.y)).toVar();
    const a = c.rgb.mul(c.rgb).toVar(), e = lightOn(n, smoothstep(-.4, .4, positionWorld.y.sub(s.z))).toVar(), h = fract(sin(dot(floor(p), vec2(12.9898, 78.233)).add(f.w.mul(91.7))).mul(43758.5453)).toVar();
    const day = mix(a.mul(e), LIT.sky.mul(.34).add(a.mul(e).mul(.12)), win), glow = mix(vec3(1, .62, .30), vec3(1, .86, .66), fract(h.mul(7.3))).mul(step(.7, h)).mul(win).mul(U.night).mul(1.05);
    return out(day.add(a.mul(LIT.lamp).mul(exp(s.y.mul(-.16)))).add(glow));
  })());
}
function groundMat() {
  const c = attribute('col', 'vec4'), s = attribute('suv', 'vec2'); // s: metres outside the road edge, sunlit
  return basic(Fn(() => { const w = fwidth(s.x).max(.12), off = smoothstep(w.negate(), w, s.x), curb = exp(abs(s.x.sub(.1)).div(w.add(.16)).negate()).mul(.10), road = mix(vec3(.105, .102, .098), vec3(.42, .43, .46), U.snow).mul(mix(float(1), float(.8), U.wet));
    const a = mix(road, c.rgb.mul(c.rgb), off).add(curb), e = lightOn(vec3(0, 1, 0), s.y); const v = normalize(positionWorld.sub(cameraPosition)), damp = float(1).sub(abs(v.y)).pow(5).mul(U.wet).mul(.38); return out(a.mul(e.add(LIT.lamp.mul(1.3))).add(LIT.sky.mul(damp))); })());
}
function treeMat() {
  const t = attribute('tone', 'vec4');
  return basic(Fn(() => { const n = normalWorldGeometry, v = normalize(positionWorld.sub(cameraPosition)).toVar(), g = floor(v.mul(70)), h = fract(sin(dot(g, vec3(12.9898, 78.233, 37.719))).mul(43758.5453)), crown = attribute('part', 'float'), edge = abs(dot(n, v));
    Discard(crown.greaterThan(.5).and(h.greaterThan(smoothstep(-.12, .55, edge).mul(t.w)))); const a = mix(vec3(.10, .08, .065), t.rgb.mul(t.rgb), crown), l = lightOn(mix(n, vec3(0, 1, 0), .25), float(1)); return out(a.mul(l.mul(mix(float(.55), float(1.05), n.y.mul(.5).add(.5)))).add(a.mul(LIT.lamp.mul(.6)))); })());
}
const carMat = () => basic(Fn(() => { const c = attribute('tone', 'vec4').rgb, y = positionGeometry.y, glass = smoothstep(.93, .97, y).mul(smoothstep(1.42, 1.38, y)), n = normalWorldGeometry, l = lightOn(n, float(1)), a = mix(c, vec3(.03), max(glass, smoothstep(.34, .26, y))); return out(a.mul(l.add(LIT.lamp)).add(LIT.sky.mul(glass.mul(.35).add(smoothstep(.8, 1, n.y).mul(.10))))); })());
// street lamps and signals: a round bulb facing the lens, never smaller than the picture can hold
function bulbMat() {
  const p = attribute('hp', 'vec4'), c = attribute('hc', 'vec4').toVarying('vBulb'), e = positionGeometry.xy, m = basic(c.rgb.mul(LIT.k)); m.blending = THREE.AdditiveBlending; m.transparent = true; m.depthWrite = false;
  const v = p.xyz.sub(cameraPosition), d = length(v), s = max(float(.24), d.mul(RES.reciprocal().mul(2.2))), r = length(e.toVarying('vBulbAt'));
  m.positionNode = p.xyz.add(cameraWorldMatrix.mul(vec4(e.x.mul(s), e.y.mul(s), 0, 0)).xyz); m.colorNode = c.rgb.mul(LIT.k).mul(smoothstep(1, .6, r)).mul(float(.24).div(s).pow(2).mul(22)); m.opacityNode = float(1); return m;
}
const frontMat = () => { const t = attribute('tone', 'vec4'), y = positionGeometry.y, m = basic(out(t.rgb.mul(1.7).mul(U.night).mul(mix(float(.45), float(1), smoothstep(-.5, .35, y))))); return m; };

const LEAF = {summer: [.29, .355, .19], spring: [.36, .43, .23], fall: [.62, .42, .13], winter: [.34, .31, .28]}, PINE = [.17, .25, .16];
// height of a full size tree, half width of its crown, where the crown sits
const TREE = {elm: [16, 6.4, .62], ash: [10.5, 3.6, .62], maple: [9.5, 3.7, .6], youngelm: [7, 2.3, .62], young: [5, 1.4, .64], crab: [5, 2.3, .6], spruce: [13, 2.7, .52], blue: [11, 2.7, .52], pine: [13, 2.6, .58]};
const M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), S3 = new THREE.Vector3(), P3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), COL = new THREE.Color(), {hypot, max: mx, min: mn, abs: ab} = Math;

class Probe {
  constructor(engine) {
    const r = this.r = engine.renderer, n = SIZE[ENV.quality]; this.engine = engine; RES.value = n; this.scene = new THREE.Scene(); this.cam = new THREE.CubeCamera(.3, 1500, new THREE.CubeRenderTarget(8));
    for (const s of [A, B]) { s.rt = new THREE.CubeRenderTarget(n, {type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter}); s.tex.value = s.rt.texture; }
    this.H = new Float32Array(HN * HN); this.at = new THREE.Vector3(1e9, 0, 0); this.built = [1e9, 1e9]; this.job = null; this.phase = 'idle'; this.age = 1e9; this.first = 6; this.info = {n: 0, ms: 0};
    if (r.coordinateSystem !== undefined) { this.cam.coordinateSystem = r.coordinateSystem; this.cam.updateCoordinateSystem(); }
    const dyn = (g, k, a, s, nr = false) => { const q = new THREE.BufferAttribute(a, s, nr).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, q); return a; }, add = (g, m, name) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.name = name; this.scene.add(o); return o; };
    // walls and roofs
    const NV = this.NV = 14000, g = this.wg = new THREE.BufferGeometry(); this.P = dyn(g, 'position', new Float32Array(NV * 3), 3); this.N = dyn(g, 'nrm', new Int8Array(NV * 4), 4, true); this.C = dyn(g, 'col', new Uint8Array(NV * 4), 4, true); this.I = dyn(g, 'inf', new Uint8Array(NV * 4), 4, true); this.S = dyn(g, 'suv', new Float32Array(NV * 3), 3);
    const ix = new Uint16Array(NV / 4 * 6); for (let i = 0, v = 0; i < ix.length; i += 6, v += 4) ix.set([v, v + 1, v + 2, v, v + 2, v + 3], i); g.setIndex(new THREE.BufferAttribute(ix, 1)); add(g, wallMat(), 'probe walls');
    // ground: rings around the lens
    this.ring = [0, 2.5, 4.5, 6.5, 8.5, 11, 14, 18, 24, 32, 44, 62, 90, 140, 260, 700]; const RN = this.RN = 48, gn = this.ring.length * RN, gg = this.gg = new THREE.BufferGeometry(); this.GP = dyn(gg, 'position', new Float32Array(gn * 3), 3); this.GC = dyn(gg, 'col', new Uint8Array(gn * 4), 4, true); this.GS = dyn(gg, 'suv', new Float32Array(gn * 2), 2);
    const gi = []; for (let j = 0; j < this.ring.length - 1; j++) for (let i = 0; i < RN; i++) { const a = j * RN + i, b = j * RN + (i + 1) % RN; gi.push(a, b, a + RN, b, b + RN, a + RN); } gg.setIndex(gi); add(gg, groundMat(), 'probe ground');
    // instanced things: trees, parked cars, shopfronts
    const inst = (geo, mat, cap, name) => { const t = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage); geo.setAttribute('tone', t); const o = new THREE.InstancedMesh(geo, mat, cap); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.count = 0; o.frustumCulled = false; o.name = name; o.cap = cap; o.put = (x, y, z, yaw, sx, sy, sz, r, g, b, w) => { const i = o.count; if (i >= cap) return; o.setMatrixAt(i, M4.compose(P3.set(x, y, z), Q4.setFromAxisAngle(UP, yaw), S3.set(sx, sy, sz))); t.setXYZW(i, r, g, b, w); o.count++; }; o.done = () => { o.visible = o.count > 0; o.instanceMatrix.needsUpdate = t.needsUpdate = true; }; this.scene.add(o); return o; };
    this.trees = inst(crown(), treeMat(), 90, 'probe trees'); this.cars = inst(carShape(), carMat(), 40, 'probe cars'); this.fronts = inst(new THREE.PlaneGeometry(1, 1), frontMat(), 60, 'probe shops');
    this.bulbs = add(new THREE.InstancedBufferGeometry(), bulbMat(), 'probe lamps'); this.bulbs.visible = false;
  }
  // new season, new town parts: everything looked up again
  bind(ctx) {
    const v = this.vis = ctx.vis, w = this.w = ctx.world; city = ctx.scene; this.ctx = ctx; this.built[0] = 1e9; this.age = 1e9; this.job = null; this.phase = 'idle'; this.style = new Map(); this.first = 6;
    // the real sky, a little dimmed where the sun stands: its light is already on the paint
    if (this.dome) { this.scene.remove(this.dome); this.dome.material.dispose(); } const m = new THREE.MeshBasicNodeMaterial({side: THREE.BackSide, depthWrite: false, depthTest: false}); m.fog = false; m.colorNode = min(vec3(v.sky.dome.material.colorNode), vec3(14)).mul(LIT.k); const d = this.dome = new THREE.Mesh(this.dome?.geometry || new THREE.SphereGeometry(1200, 32, 20), m); d.frustumCulled = false; d.renderOrder = -1; this.scene.add(d);
    const G = this.tg = new Grid(40); this.plants = v.scatter?.plants || []; this.plants.forEach((p, i) => G.add(i, p.x, p.x, p.z, p.z)); this.leaf = LEAF[ENV.season] || LEAF.summer;
  }
  look(b) { let s = this.style.get(b); if (!s) { try { s = this.vis.buildings.far.styleOf(b); } catch { s = null; } s ||= {wall: [.42, .38, .33], kind: 1, fh: 3.4, every: 3, roof: 0, seed: .5}; this.style.set(b, s); } return s; }
  high(x, z) { const i = Math.floor((x - this.hx) / HC), j = Math.floor((z - this.hz) / HC); return i < 0 || j < 0 || i >= HN || j >= HN ? -99 : this.H[j * HN + i]; }
  // how high the shade reaches at a spot: whatever stands between it and the sun
  shade(x, z) { const s = this.sun, l = hypot(s.x, s.z) || 1, t = s.y / l, dx = s.x / l * 3.5, dz = s.z / l * 3.5; let m = -99; for (let k = 1; k < 30; k++) { const h = this.high(x + dx * k, z + dz * k) - t * 3.5 * k; if (h > m) m = h; } return m; }
  // where the lens goes: the middle of the street beside the player, or the player's own spot when no street is near
  spot(p) { const w = this.w, e = w.nearestEdge(p.x, p.z); let x = p.x, z = p.z, ux = 1, uz = 0; if (e) { const q = e.edge.pts; let a = 0; for (let i = 1; i < q.length; i++) { const l = hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); if (a + l >= e.t || i === q.length - 1) { ux = (q[i][0] - q[i - 1][0]) / (l || 1); uz = (q[i][1] - q[i - 1][1]) / (l || 1); if (e.dist < 16) { const f = mn(l, mx(0, e.t - a)); x = q[i - 1][0] + ux * f; z = q[i - 1][1] + uz * f; } break; } a += l; } } return [x, w.heightAt(x, z, p.y === undefined ? undefined : p.y + 1.5) + EYE, z, ux, uz]; }
  // distance to the walls of the street, seen along +-(dx,dz) from a few spots beside the lens
  far(x, y, z, dx, dz, sx, sz, lim) { const l = []; for (const o of [-18, -9, 0, 9, 18]) { let d = 6; for (; d < lim; d += 2) if (this.high(x + dx * d + sx * o, z + dz * d + sz * o) > y + 1) break; l.push(d); } l.sort((a, b) => a - b); return mx(6.5, l[1]); }
  *gather(x, y, z) {
    const w = this.w, D = w.d.bld, H = this.H.fill(-99), R = HN * HC / 2; this.hx = x - R; this.hz = z - R; const L = w.bgrid.box(x - R, x + R, z - R, z + R).map(i => D[i]).filter(b => !b.skip && b.h > 1.5); let n = 0;
    for (const b of L) { const q = b.box; for (let j = mx(0, Math.floor((q[2] - this.hz) / HC)); j <= mn(HN - 1, Math.floor((q[3] - this.hz) / HC)); j++) for (let i = mx(0, Math.floor((q[0] - this.hx) / HC)); i <= mn(HN - 1, Math.floor((q[1] - this.hx) / HC)); i++) if (H[j * HN + i] < b.top && inRing(this.hx + (i + .5) * HC, this.hz + (j + .5) * HC, b.ring)) H[j * HN + i] = b.top; if (!(++n & 7)) yield; }
    // ---- walls that face the lens, nearest houses first
    const near = L.map(b => [hypot(mx(b.box[0] - x, 0, x - b.box[1]), mx(b.box[2] - z, 0, z - b.box[3])), b]).filter(q => q[0] < REACH).sort((a, b) => a[0] - b[0]), {P, N, C, I, S, NV} = this; let v = 0; const col = c => { cr = Math.sqrt(mx(0, mn(1, c[0]))) * 255; cg = Math.sqrt(mx(0, mn(1, c[1]))) * 255; cb = Math.sqrt(mx(0, mn(1, c[2]))) * 255; }; let cr, cg, cb, k0, k1, k2, k3;
    const vert = (a, nx, ny, nz, s, h, sh) => { const i = v * 3, j = v * 4; P[i] = a[0]; P[i + 1] = a[1]; P[i + 2] = a[2]; N[j] = nx * 127; N[j + 1] = ny * 127; N[j + 2] = nz * 127; C[j] = cr; C[j + 1] = cg; C[j + 2] = cb; C[j + 3] = 255; I[j] = k0; I[j + 1] = k1; I[j + 2] = k2; I[j + 3] = k3; S[i] = s; S[i + 1] = h; S[i + 2] = sh; v++; };
    n = 0; for (const [d, b] of near) { if (v > NV - 200) break; const s = this.look(b); let r = b.ring; if (areaOf(r) < 0) r = [...r].reverse(); const y0 = b.y0, top = y0 + (s.h || b.h), bot = (b.lo ?? y0) - 1; col(s.wall); k3 = (s.seed || 0) * 255; k2 = mn(255, (s.fh || 3.3) / 8 * 255); k1 = mn(255, (s.every || 3) / 10 * 255);
      for (let i = 0; i < r.length && v < NV - 60; i++) { const a = r[i], c = r[(i + 1) % r.length], dx = c[0] - a[0], dz = c[1] - a[1], l = hypot(dx, dz); if (l < .5 || d > 60 && l < 2) continue; const nx = dz / l, nz = -dx / l; if ((x - a[0]) * nx + (z - a[1]) * nz < 0) continue; k0 = l < 2.2 ? 0 : s.kind; const e = mn(1.5, l * .2), ha = this.shade(a[0] + dx / l * e + nx, a[1] + dz / l * e + nz), hc = this.shade(c[0] - dx / l * e + nx, c[1] - dz / l * e + nz);
        vert([c[0], bot, c[1]], nx, 0, nz, 0, bot - y0, hc); vert([a[0], bot, a[1]], nx, 0, nz, l, bot - y0, ha); vert([a[0], top, a[1]], nx, 0, nz, l, top - y0, ha); vert([c[0], top, c[1]], nx, 0, nz, 0, top - y0, hc); }
      if (s.roof > 0 && d < 80) { const o = b.obb || (b.obb = obbOf(r)); if (o) { const p = s.pitch || .5, W = o.w / 2 + .45, E = o.d / 2 + .45, rise = mn(o.d / 2 * p, 8.5), hip = s.roof === 2 ? mn(W - .2, E) : 0, X = (m, q, h) => [o.cx + o.ax * m - o.az * q, h, o.cz + o.az * m + o.ax * q], sl = hypot(1, p); k0 = 0;
          for (const k of [-1, 1]) { col(s.roofCol || [.2, .2, .2]); const m = [-o.az * k * p / sl, 1 / sl, o.ax * k * p / sl]; vert(X(-W, E * k, top - .45 * p), ...m, 0, 5, -99); vert(X(W, E * k, top - .45 * p), ...m, 0, 5, -99); vert(X(W - hip, 0, top + rise), ...m, 0, 5, -99); vert(X(hip - W, 0, top + rise), ...m, 0, 5, -99);
            if (!hip) col(s.wall); const g = X(o.w / 2 * k - (hip ? hip * k : 0), 0, top + rise), t = [o.ax * k, 0, o.az * k]; vert(X(o.w / 2 * k, -o.d / 2, top), ...t, 0, 5, -99); vert(X(o.w / 2 * k, o.d / 2, top), ...t, 0, 5, -99); vert(g, ...t, 0, 5, -99); vert(g, ...t, 0, 5, -99); } } }
      if (!(++n & 3)) yield; }
    this.wg.setDrawRange(0, v / 4 * 6); for (const k of ['position', 'nrm', 'col', 'inf', 'suv']) { const a = this.wg.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, v * a.itemSize); a.needsUpdate = true; } yield;
    // ---- ground
    const segs = w.rgrid.box(x - 90, x + 90, z - 90, z + 90).map(i => w.rseg[i]).filter(s => s.kind === 'road'), win = ENV.season === 'winter', TONE = win ? {water: [.62, .68, .74], grass: [.80, .83, .88], sidewalk: [.60, .61, .63], parking: [.45, .46, .49], path: [.6, .61, .64], lane: [.42, .43, .46], road: [.42, .43, .46]} : {water: [.05, .10, .13], grass: [.075, .105, .034], sidewalk: [.34, .325, .30], parking: [.13, .128, .124], path: [.28, .26, .23], lane: [.14, .13, .12], road: [.12, .118, .112]};
    for (let j = 0, i = 0; j < this.ring.length; j++) { const r = this.ring[j]; for (let k = 0; k < this.RN; k++, i++) { const a = k / this.RN * 6.28319, gx = x + Math.cos(a) * r, gz = z + Math.sin(a) * r, t = TONE[r < 200 ? w.surfaceAt(gx, gz) : 'grass'] || TONE.grass; let e = 9; if (r < 90) for (const s of segs) e = mn(e, w.segDist(s, gx, gz) - s.half); this.GP[i * 3] = gx; this.GP[i * 3 + 1] = r < 1 ? y - EYE : mn(w.terrain(gx, gz), y + 3); this.GP[i * 3 + 2] = gz; this.GC[i * 4] = Math.sqrt(t[0]) * 255; this.GC[i * 4 + 1] = Math.sqrt(t[1]) * 255; this.GC[i * 4 + 2] = Math.sqrt(t[2]) * 255; this.GS[i * 2] = mx(-6, e); this.GS[i * 2 + 1] = this.shade(gx, gz) > this.GP[i * 3 + 1] ? 0 : 1; if (!(i % 24)) yield; } }
    for (const k of ['position', 'col', 'suv']) this.gg.attributes[k].needsUpdate = true;
    // ---- trees
    const T = this.trees; T.count = 0; const l = this.tg.box(x - 85, x + 85, z - 85, z + 85).map(i => this.plants[i]).filter(p => !p.dead && TREE[p.kind]).map(p => [hypot(p.x - x, p.z - z), p]).filter(q => q[0] > 3 && q[0] < 85).sort((a, b) => a[0] - b[0]); yield;
    for (const [, p] of l) { const t = TREE[p.kind], s = p.s || 1, fir = p.kind === 'spruce' || p.kind === 'blue' || p.kind === 'pine', c = fir ? PINE : this.leaf, h = t[0] * s; T.put(p.x, w.terrain(p.x, p.z), p.z, p.rot || 0, t[1] * s, h, t[1] * s, c[0], c[1], c[2], fir ? 1.4 : win ? .45 : 1.3); if (T.count >= T.cap) break; } T.done(); yield;
    // ---- parked cars, but none where the lens stands
    const K = this.cars, park = this.ctx.traffic?.curb; K.count = 0; if (park?.grid) for (const i of park.grid.box(x - 45, x + 45, z - 45, z + 45)) { const s = park.slots[i]; if (!park.shown(s) || hypot(s.x - x, s.z - z) < 3.2) continue; COL.set(s.color); const big = /pickup|suv|van|lifted|offroad/.test(s.kind); K.put(s.x, s.y, s.z, -s.h, big ? 1.05 : .96, big ? 1.22 : 1, big ? 1.12 : 1, COL.r, COL.g, COL.b, 1); } K.done(); this.night();
  }
  // lit shopfronts and bulbs, taken over from citylights.js
  night() {
    const l = this.vis.lights, F = this.fronts, b = this.bulbs; F.count = 0; const dark = U.night.value > .05; if (dark) for (const s of l?.shops || []) { if (hypot(s.x - this.cx, s.z - this.cz) < 90) F.put(s.x - s.nx * .1, s.y - .2, s.z - s.nz * .1, Math.atan2(s.nx, s.nz), s.half * 2 + 1, 2.7, 1, s.c[0], s.c[1], s.c[2], 1); } F.done();
    const g = l?.halo?.geometry; b.visible = dark && !!g?.instanceCount; if (b.visible) { if (b.geometry.attributes.hp !== g.attributes.hp) { for (const k of ['position', 'hp', 'hc']) b.geometry.setAttribute(k, g.attributes[k]); b.geometry.setIndex(g.index); } b.geometry.instanceCount = g.instanceCount; }
  }
  light() {
    const s = this.vis.sky, L = this.engine.sun, k = L.intensity / Math.PI / (s.K.env || 1), a = s.avg || [.2, .25, .3]; LIT.sun.value.setRGB(L.color.r * k, L.color.g * k, L.color.b * k); LIT.sky.value.setRGB(a[0], a[1], a[2]); LIT.dir.value.copy(s.lightDir); LIT.k.value = 1 / mx(s.lumN || .2, .004); const n = U.night.value; LIT.lamp.value.setRGB(.085 * n, .056 * n, .030 * n);
  }
  // the lens moves on
  aim() {
    const [x, y, z, ux, uz] = this.next, s = B, f = (dx, dz, sx, sz, m) => this.far(x, y, z, dx, dz, sx, sz, m); this.at.set(x, y, z); s.at.value.set(x, y, z); s.ax.value.set(ux, uz); s.hi.value.set(f(ux, uz, -uz * .4, ux * .4, 110), f(-uz, ux, ux, uz, 60)); s.lo.value.set(-f(-ux, -uz, -uz * .4, ux * .4, 110), -f(uz, -ux, ux, uz, 60));
    this.cam.position.set(x, y, z); this.cam.updateMatrixWorld(true); this.dome.position.set(x, y, z); this.dome.updateMatrixWorld(); this.light(); this.face = 0;
  }
  draw() {
    const r = this.r, i = this.face++, t = B.rt, was = r.getRenderTarget(), f = r.getActiveCubeFace(), l = r.getActiveMipmapLevel(), ac = r.autoClear; r.autoClear = true; t.texture.mipmapsAutoUpdate = i === 5; r.setRenderTarget(t, i, 0); r.render(this.scene, this.cam.children[i]); r.setRenderTarget(was, f, l); r.autoClear = ac;
  }
  swap() { for (const k of ['at', 'ax', 'lo', 'hi']) { const t = A[k].value; A[k].value = B[k].value; B[k].value = t; } const t = A.rt; A.rt = B.rt; B.rt = t; A.tex.value = A.rt.texture; B.tex.value = B.rt.texture; fade.value = 0; }
  begin(p) { this.next = this.spot(p); const [x, y, z] = this.next, s = this.vis.sky.lightDir; this.age = 0; if (hypot(x - this.built[0], z - this.built[1]) > 14 || this.sun && this.sun.dot(s) < .9995 || this.old > 20) { this.built = [x, z]; this.old = 0; this.sun = s.clone(); this.cx = x; this.cz = z; this.job = this.gather(x, y, z); this.phase = 'build'; } else { this.night(); this.aim(); this.phase = 'draw'; } }
  update(p, dt) {
    const T = performance.now(); this.age += dt; this.old = (this.old || 0) + dt;
    // at the start and after a jump: all at once
    if (this.first > 0 || hypot(p.x - this.at.x, p.z - this.at.z) > 90 || ab(this.sat - U.night.value) > .25) { this.first--; this.sat = U.night.value; this.old = 99; this.begin(p); for (const _ of this.job); this.job = null; this.aim(); while (this.face < 6) this.draw(); this.swap(); this.phase = 'idle'; this.age = 2; return; } // the sun and the sky follow a jump a little later: look again in a second
    if (this.phase === 'idle') { if (hypot(p.x - this.at.x, p.z - this.at.z) > 5 && this.age > .1 || this.age > 3) { this.sat = U.night.value; this.begin(p); } } else if (this.phase === 'build') { while (performance.now() - T < .5) if (this.job.next().done) { this.job = null; this.aim(); this.phase = 'draw'; break; } } else if (this.phase === 'draw') { this.draw(); if (this.face > 5) this.phase = 'fade'; } else { fade.value = mn(1, fade.value + dt / .3); if (fade.value >= 1) { this.swap(); this.phase = 'idle'; } }
    this.info.n++; this.info.ms += performance.now() - T;
  }
}
// a tree one metre high and one wide each way: a lumpy crown on a post. part 1 = leaves
function crown() {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, n = p.count, q = new THREE.BufferGeometry(), P = [], N = [], F = [], v = new THREE.Vector3(); for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i); const k = 1 + .13 * Math.sin(v.x * 5 + v.y * 3) * Math.sin(v.z * 6 + 1) + .08 * Math.sin(v.y * 9 + v.x * 4); N.push(v.x, v.y, v.z); P.push(v.x * k, .63 + v.y * .36 * k, v.z * k); F.push(1); }
  const T = (a, b) => { for (const [e, y] of [[a, 0], [b, 0], [b, .5], [a, 0], [b, .5], [a, .5]]) { P.push(Math.cos(e) * .055, y, Math.sin(e) * .055); N.push(Math.cos(e), 0, Math.sin(e)); F.push(0); } }; for (let i = 0; i < 5; i++) T(i * 1.2566, (i + 1) * 1.2566);
  q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); q.setAttribute('part', new THREE.Float32BufferAttribute(F, 1)); return q;
}
// a parked car as two blocks
function carShape() {
  const P = [], N = [], ring = (a, b) => { for (let i = 0; i < 4; i++) { const p = a[i], q = a[(i + 1) % 4], r = b[(i + 1) % 4], s = b[i], n = new THREE.Vector3().crossVectors(new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), new THREE.Vector3(s[0] - p[0], s[1] - p[1], s[2] - p[2])).normalize(); if (n.x * p[0] + n.z * p[2] < 0) n.negate(); for (const e of [p, q, r, p, r, s]) { P.push(...e); N.push(n.x, n.y, n.z); } } const [p, q, r, s] = b; for (const e of [p, q, r, p, r, s]) { P.push(...e); N.push(0, 1, 0); } }, R = (w, y, a, b) => [[-w, y, a], [w, y, a], [w, y, b], [-w, y, b]];
  ring(R(.9, .22, -2.2, 2.2), R(.88, .93, -2.15, 2.2)); ring(R(.80, .93, -1.0, 1.9), R(.62, 1.44, -.3, 1.3)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g;
}
let probe = null;
export function updateProbe(ctx, p, dt) { if (!ENV.quality || !ctx.vis?.sky?.dome || !ctx.vis.sky.lightDir) return; probe ||= new Probe(ctx.engine); if (probe.vis !== ctx.vis) probe.bind(ctx); probe.update(p, dt); ctx.vis.probe = probe; }
