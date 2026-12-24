// Vehicle materials (TSL). Every car shares a handful: paint, parts, glass, once for single cars and once for the instanced parked ones.
// A single car keeps its state in mesh.userData.vs: a = colour rgb + seed, b = dirt, snow, crush, wheel spin, c = head, drl, tail, brake, d = red, blue, signal, steer, e = wheel radius, front axle z, rear axle z, half track.
import {phonePic} from '../cull.js';
import * as THREE from 'three/webgpu';
import {attribute, uniform, texture, uv, vec2, vec3, vec4, float, mix, smoothstep, clamp, abs, max, min, normalize, positionGeometry, normalGeometry, positionPrevious, positionView, normalView, floor, fract, sin, cos, dot, hash, step, mod, sign, length, select, Fn} from 'three/tsl';
import {U, ENV} from '../env.js';
import {drawAtlas, PLATE_STEP} from './atlas.js';
import {streetEnv} from '../probe.js';

const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(phonePic(c)); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.onUpdate = () => { t.image.width = t.image.height = 1; }; return t; };
let _atlas, _noise;
const NODOM = typeof document === 'undefined', atlas = () => _atlas ||= NODOM ? new THREE.Texture() : tex(drawAtlas()); // the smoke tests run without a page
// tiling noise: r soft cloud, g blotches, b grit, a runs (long in v)
function noiseTex() {
  if (_noise) return _noise; const N = 256, d = new Uint8Array(N * N * 4); let s = 306; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const layer = (nx, ny, oct, ch) => { const acc = new Float32Array(N * N); let amp = 1, tot = 0; for (let o = 0; o < oct; o++, nx *= 2, ny *= 2, amp *= .55) { if (nx > 128 || ny > 128) break; const g = Float32Array.from({length: nx * ny}, rnd); tot += amp; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * nx, v = y / N * ny, i = u | 0, j = v | 0; let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const G = (p, q) => g[(p % nx) + (q % ny) * nx]; acc[y * N + x] += amp * ((G(i, j) * (1 - a) + G(i + 1, j) * a) * (1 - b) + (G(i, j + 1) * (1 - a) + G(i + 1, j + 1) * a) * b); } } let lo = 9, hi = -9; for (const v of acc) { lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let i = 0; i < N * N; i++) d[i * 4 + ch] = (acc[i] - lo) / (hi - lo) * 255; };
  layer(4, 4, 5, 0); layer(16, 16, 4, 1); layer(64, 64, 2, 2); layer(64, 4, 3, 3);
  const t = _noise = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const Z4 = new THREE.Vector4(), obj4 = k => uniform(new THREE.Vector4()).onObjectUpdate(({object}) => object.userData.vs?.[k] ?? Z4);
const HK = {};
// nodes that differ between a single car and an instanced one
function car(inst) {
  const k = inst ? 'i' : 'o'; if (HK[k]) return HK[k]; const e = obj4('e');
  if (inst) { const a = attribute('ic', 'vec4'), s = a.w, r = fract(s.mul(7.31)); return HK[k] = {col: a.rgb, seed: s, dirt: r.mul(r).mul(.75).add(.25), snow: U.snow.mul(smoothstep(.22, .5, fract(s.mul(3.77)))), crush: null, c: vec4(0), d: vec4(0), spin: null, e}; }
  const a = obj4('a'), b = obj4('b'); return HK[k] = {col: a.rgb, seed: a.w, dirt: b.x, snow: b.y.mul(U.snow), crush: b.z, spin: b.w, c: obj4('c'), d: obj4('d'), e};
}
// road film: thickest low down, behind the wheels and on the tail; dust in summer, salt and slush in winter
function grime(h) {
  const p = positionGeometry, n = normalGeometry, q = vec2(p.z.add(p.x.mul(.9)), p.y.add(p.x.mul(.6))), o = h.seed.mul(13.7);
  const a = texture(noiseTex(), q.mul(.31).add(o)), b = texture(noiseTex(), q.mul(1.37).add(o)), runs = texture(noiseTex(), vec2(q.x.mul(.9), q.y.mul(.35)).add(o)).a;
  const y = p.y.add(a.r.sub(.5).mul(.42)), lo = smoothstep(.86, .16, y), R = h.e.x, sp = z => { const t = p.z.sub(z).sub(R.mul(1.25)).div(.34); return t.mul(t).negate().exp(); };
  const splash = max(sp(h.e.y), sp(h.e.z)).mul(smoothstep(1.0, .25, p.y.add(b.g.sub(.5).mul(.35)))), tail = smoothstep(.45, .95, n.z).mul(smoothstep(1.5, .3, p.y)).mul(.55), top = smoothstep(.6, 1, n.y).mul(.16);
  const base = lo.mul(lo).mul(.95).add(splash.mul(.55)).add(tail).add(top).add(runs.sub(.5).mul(.12));
  const amt = clamp(base.mul(b.g.mul(.5).add(b.b.mul(.35)).add(.55)).mul(h.dirt).mul(mix(float(.80), float(1.35), U.snow)), 0, .93);
  const dust = mix(vec3(.105, .082, .058), vec3(.29, .235, .17), b.g), salt = mix(vec3(.17, .165, .16), vec3(.55, .555, .57), smoothstep(.3, .75, b.g.mul(.6).add(a.g.mul(.4))));
  const sn = h.snow.mul(smoothstep(.52, .80, n.y.add(b.g.sub(.5).mul(.30)).add(a.r.sub(.5).mul(.15))));
  return {amt, col: mix(mix(dust, dust.mul(.55), U.wet), salt, U.snow), a, b, runs, snow: sn, snowCol: mix(vec3(.62, .68, .78), vec3(.86, .89, .94), b.g), q};
}
const lampPower = (h, ch) => { const is = k => step(abs(ch.sub(k)), .5), c = h.c, d = h.d; return is(1).mul(c.x).add(is(2).mul(c.y)).add(is(3).mul(c.z.add(c.w))).add(is(4).mul(c.w)).add(is(5).mul(d.x)).add(is(6).mul(d.y)).add(is(7).mul(d.z)).add(is(8)).add(is(10).mul(mix(float(.9), float(1.5), U.night))).add(is(12).mul(c.y)); };
// dents push the ends in; wheels of the simple version turn in the shader (normal.w marks them: + front, - rear)
function deform(h, wheels) {
  if (!h.crush) return null; const p = positionGeometry;
  return Fn(() => { const q = p.toVar(); if (wheels) { const w = attribute('normal', 'vec4').w.toVar(), on = step(.5, abs(w)), z0 = select(w.greaterThan(0), h.e.y, h.e.z), s = sin(h.spin), c = cos(h.spin), y = q.y.sub(h.e.x), z = q.z.sub(z0), r = vec3(q.x, y.mul(c).sub(z.mul(s)), y.mul(s).add(z.mul(c))).toVar(), st = h.d.w.mul(step(.5, w)), x0 = sign(q.x).mul(h.e.w), dx = r.x.sub(x0), cs = cos(st), sn = sin(st); q.assign(mix(q, vec3(x0.add(dx.mul(cs)).add(r.z.mul(sn)), r.y.add(h.e.x), z0.sub(dx.mul(sn)).add(r.z.mul(cs))), on)); }
    const L = max(abs(h.e.y), abs(h.e.z)), k = h.crush.mul(smoothstep(.75, 1.75, abs(q.z).div(L))), a = sin(q.x.mul(9).add(q.z.mul(6))).mul(sin(q.y.mul(13).add(q.x.mul(4)))); q.addAssign(vec3(q.x.mul(-.05), a.mul(.045).sub(.02), sign(q.z).mul(a.mul(.05).sub(.085))).mul(k)); positionPrevious.assign(q); return q; })();
}
const bent = h => { if (!h.crush) return normalView; const p = positionGeometry; return normalize(normalView.add(vec3(sin(p.z.mul(21).add(p.y.mul(17))), sin(p.x.mul(19).add(p.z.mul(23))), sin(p.y.mul(29).add(p.x.mul(11)))).mul(h.crush.mul(.17)))); };

// rain standing on the body: x, y tilt of the shine, z how much bead
const beads = g => { const c = g.q.mul(62), i = floor(c), f = fract(c).sub(.5), r = hash(i.x.add(i.y.mul(157)).add(4e4)), o = vec2(hash(i.x.add(i.y.mul(311)).add(6e4)), hash(i.x.add(i.y.mul(97)).add(8e4))).sub(.5).mul(.5), d = f.sub(o).div(r.mul(.26).add(.08)), l = length(d); return vec3(d, 1).mul(smoothstep(1, .82, l).mul(step(.38, r))).mul(near(1.5, 6)).mul(U.wet); };
const cache = {}, street = gain => NODOM ? null : streetEnv(gain);
const near = (a, b) => smoothstep(b, a, positionView.z.negate());
export const colAttr = () => { const c = attribute('col', 'vec4'); return vec4(c.rgb.mul(c.rgb), c.a); };
export function paintMat({inst = false, livery = null, far = false, rust = false, matte = 0} = {}) {
  const key = 'p' + inst + (livery ? livery.id : '') + far + rust + matte; if (cache[key]) return cache[key];
  const h = car(inst), m = cache[key] = new THREE.MeshPhysicalNodeMaterial({clearcoat: 1, clearcoatRoughness: .03}), c = colAttr().toVar(), g = grime(h), p = positionGeometry, n = normalGeometry; m.name = 'car-paint'; m.envNode = street(1.5);
  const own = mix(c.rgb, h.col.mul(c.rgb), c.a), lum = dot(h.col, vec3(.2126, .7152, .0722)), hi = max(h.col.x, max(h.col.y, h.col.z)), lo = min(h.col.x, min(h.col.y, h.col.z)), sat = hi.sub(lo).div(hi.add(.01));
  // metal paint goes dark and deep where you look along it, bright where you look straight in
  const nv = abs(dot(normalize(positionView.negate()), normalView)), flop = own.mul(mix(float(.58), float(1.12), smoothstep(.05, .85, nv)));
  let metal = smoothstep(.68, .38, lum).mul(mix(float(.78), float(.42), sat)).mul(c.a), col = mix(own, flop, smoothstep(0, .4, metal));
  if (livery) { const l = liveryNode(livery, p, n); col = mix(own, l, c.a); metal = float(0); }
  let k = g.amt, rs = null;
  if (rust) { const low = smoothstep(.85, .22, p.y).mul(.36), edge = smoothstep(.56, .70, g.b.g.mul(.62).add(g.a.g.mul(.32)).add(low)); rs = edge; const rc = mix(vec3(.085, .026, .010), vec3(.33, .125, .04), g.b.b); col = mix(mix(col, col.mul(.72).add(.03), smoothstep(.5, .7, g.a.r)), rc, rs); k = max(k, rs.mul(.95)); metal = metal.mul(.5); }
  col = mix(col, g.col, g.amt); if (h.crush) { const scr = h.crush.mul(smoothstep(.62, .5, g.runs)).mul(.65); col = mix(col, vec3(.16, .16, .165), scr); k = max(k, scr); } col = mix(col, g.snowCol, g.snow); k = max(k, g.snow);
  m.colorNode = col; const fl = float(1).sub(k.mul(mix(float(1), float(.45), U.wet.mul(float(1).sub(g.snow)))));
  m.metalnessNode = metal.mul(fl); m.roughnessNode = mix(mix(float(.46), float(.27), metal), float(.92), k); m.clearcoatNode = fl.mul(1 - matte).mul(rust ? .55 : 1); m.clearcoatRoughnessNode = mix(float(rust ? .22 : .025), float(.5), k).add(U.wet.mul(-.01));
  const N = bent(h).toVar(); let shine = N;
  if (!far) {
    // flakes glint within a few metres; the clear coat is never quite flat (orange peel), and rain stands on it in beads
    const amt = near(1.2, 5).mul(metal).mul(.24), cell = floor(p.mul(420)), h3 = vec3(hash(cell.dot(vec3(1, 157, 113)).add(4e5)), hash(cell.dot(vec3(57, 1, 217)).add(7e5)), hash(cell.dot(vec3(13, 71, 1)).add(9e5))).sub(.5); m.normalNode = normalize(N.add(h3.mul(amt)));
    shine = N.add(vec3(g.a.r, g.b.r, g.b.g).sub(.5).mul(near(4, 16).mul(.016))); if (ENV.quality > 1) shine = shine.add(vec3(beads(g).xy, 0).mul(.38)); shine = normalize(shine);
  } else m.normalNode = N;
  m.clearcoatNormalNode = shine;
  const d = deform(h, false); if (d) m.positionNode = d; return m;
}
export function miscMat({inst = false, wheels = false} = {}) {
  const key = 'm' + inst + wheels; if (cache[key]) return cache[key]; const h = car(inst), m = cache[key] = new THREE.MeshStandardNodeMaterial(), c = colAttr().toVar(), b = attribute('pbr', 'vec4').toVar(), g = grime(h), ch = b.z.mul(255); m.name = 'car-parts'; m.envNode = street(1);
  const i = floor(h.seed.mul(15.99)), plate = step(abs(ch.sub(9)), .5), t = uv().add(vec2(mod(i, 8).mul(PLATE_STEP[0]), floor(i.div(8)).mul(PLATE_STEP[1])).mul(plate)), base = c.rgb.mul(texture(atlas(), t).rgb).toVar(), lit = b.w.mul(8).mul(lampPower(h, ch)).toVar(), k = max(g.amt.mul(c.a).mul(mix(float(.72), float(.95), U.snow)), g.snow.mul(step(.05, c.a))).mul(float(1).sub(min(lit, 1)));
  m.colorNode = mix(mix(base, g.col, k), g.snowCol, g.snow.mul(step(.05, c.a))); m.roughnessNode = clamp(mix(b.x.add(g.b.b.sub(.5).mul(.10)), float(.93), k), .045, 1); m.metalnessNode = b.y.mul(float(1).sub(k)); m.emissiveNode = base.mul(lit);
  m.normalNode = bent(h); const d = deform(h, wheels); if (d) m.positionNode = d; return m;
}
// top of the panes of the car being drawn
const roof = uniform(1.4).onObjectUpdate(({object}) => { const g = object.geometry; if (!g.boundingBox) g.computeBoundingBox(); return g.boundingBox.max.y; });
// Glass adds its reflection on top of what is behind it, whole: the blend is colour + behind x (1 - cover), and the shader puts the cover into its own dust and tint.
export function glassMat({inst = false} = {}) {
  const key = 'g' + inst; if (cache[key]) return cache[key]; const h = car(inst), m = cache[key] = new THREE.MeshPhysicalNodeMaterial({transparent: true, depthWrite: false, metalness: 0, ior: 1.75, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor}), c = colAttr().toVar(), b = attribute('pbr', 'vec4'), g = grime(h), p = positionGeometry, n = normalGeometry; m.name = 'car-glass'; m.envNode = street(1.25);
  const f = float(1).sub(abs(dot(normalize(positionView.negate()), normalView))).pow(5), pane = step(.3, c.a).mul(step(.7, b.y)), front = pane.mul(step(n.z, -.28)), behind = pane.mul(max(step(.35, p.z), step(.3, n.z)));
  // clear windscreen with a dark strip along the top, darker glass behind the front seats
  const tint = mix(mix(mix(c.a, float(.40), pane), float(.70), behind), smoothstep(-.17, -.04, p.y.sub(roof)).mul(.62).add(.20), front);
  // two wipers keep their fans clean, the rest of the windscreen collects dust, salt or rain
  const w = x => { const d = vec2(p.x.sub(x), p.y.sub(roof).add(.56).mul(1.5)), r = length(d); return smoothstep(.70, .67, r).mul(smoothstep(.10, .14, r)); }, clean = max(w(.12), w(-.52)).mul(front), edge = front.mul(float(1).sub(clean)).mul(h.dirt).mul(g.b.g.mul(.6).add(.5)).mul(mix(float(.10), float(.42), U.snow)).mul(float(1).sub(U.wet.mul(.6)));
  const film = g.b.g.mul(.5).add(g.runs.mul(.5)).mul(g.amt.mul(.8).add(h.dirt.mul(.045))).mul(b.y).mul(mix(float(1), float(.25), clean)).add(edge).toVar();
  const fr = h.snow.mul(b.y).mul(smoothstep(.35, .75, g.b.g.add(g.a.r).mul(.5).add(.18))).mul(.92).mul(mix(float(1), float(.12), clean)), sn = max(fr, g.snow.mul(float(1).sub(clean))), cr = h.crush ? h.crush.mul(smoothstep(.06, .0, abs(fract(g.a.g.mul(6).add(g.b.g.mul(3))).sub(.5)))).mul(.75) : float(0);
  const cover = clamp(tint.add(film).add(sn).add(cr), 0, 1).toVar(), bead = ENV.quality > 1 ? beads(g).mul(float(1).sub(clean.mul(.8))) : vec3(0);
  m.colorNode = mix(mix(mix(c.rgb, g.col.mul(1.3), clamp(film.div(cover.max(.05)), 0, 1)), g.snowCol, sn), vec3(.6), cr).mul(cover); m.opacityNode = cover.add(float(1).sub(cover).mul(f)); m.roughnessNode = clamp(float(.02).add(film.mul(1.1)).add(sn).add(cr), .02, 1);
  m.normalNode = normalize(normalView.add(vec3(g.a.r, g.a.g, g.b.r).sub(.5).mul(.012)).add(vec3(bead.xy, 0).mul(.5)));
  const d = deform(h, false); if (d) m.positionNode = d; return m;
}
// headlight wash on the road ahead and the red glow behind, night only: one flat fan per car
export function poolMat() {
  if (cache.pool) return cache.pool; const m = cache.pool = new THREE.MeshBasicNodeMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}), c = obj4('c'), u = uv(), ahead = step(u.y, .82), t = u.y.div(.82), x = u.x.sub(.5).mul(2);
  const two = q => { const w = t.mul(.62).add(.16), dx = x.sub(q).div(w); return dx.mul(dx).negate().exp(); }, beam = two(.20).add(two(-.20)).mul(smoothstep(0, .10, t)).mul(smoothstep(1, .35, t)).mul(float(1).div(t.mul(t).mul(5).add(.55)));
  const s = u.y.sub(.82).div(.18), red = x.mul(x).mul(-5).exp().mul(smoothstep(0, .12, s)).mul(smoothstep(1, .1, s)); m.name = 'car-pool'; m.fog = false;
  m.colorNode = mix(vec3(1, .06, .03).mul(red).mul(c.z.mul(.05).add(c.w.mul(.09))), vec3(1, .93, .80).mul(beam).mul(c.x.mul(.028)), ahead); m.opacityNode = float(1); return m;
}

// ---- liveries: one canvas per marked vehicle, projected from the side, the top and the two ends. Metres in, front at -Z like the packed geometry.
export function livery(id, D, draw) {
  if (NODOM) return null;
  const len = D.len + .24, W = 2048, s = Math.min(260, (W - 4) / len), z0 = -len / 2, y1 = D.hgt + .1, hs = Math.ceil(y1 * s), sf = Math.min(s * .7, W / (4 * 1.35)), hw = 1.35, ht = Math.ceil(2 * hw * sf), hf = Math.ceil(y1 * sf), H = hs * 2 + ht + hf + 4, c = document.createElement('canvas'); c.width = Math.max(Math.ceil(len * s), Math.ceil(4 * hw * sf)); c.height = H; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, H);
  const L = {id, s, sf, z0, len, y1, hs, ht, hf, hw, W: c.width, H}, F = 'Helvetica Neue, Arial, sans-serif';
  const pane = (x, y, w, h, X, Y, k) => { const poly = (col, pts) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1]))); g.closePath(); g.fill(); }; return f => { g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); f({poly, rect: (col, a, b, c2, d) => poly(col, [[a, b], [c2, b], [c2, d], [a, d]]), text: (t, a, b, size, col, st = 'italic 900', mw) => { g.font = `${st} ${size * k}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(t, X(a), Y(b), mw ? mw * k : undefined); }, g, X, Y, k}); g.restore(); }; };
  const Y = y => (y1 - y) * s, Yf = y => (y1 - y) * sf;
  // side(f): z runs front (-) to rear (+), mirrored on the far side so words read properly on both. q = 0 driver side, 1 passenger side
  draw({both: f => { pane(0, 0, c.width, hs, z => (z - z0) * s, Y, s)(a => f(a, 0)); pane(0, hs, c.width, hs, z => (z0 + len - z - z0) * s, Y, s)(a => f(a, 1)); }, top: pane(0, hs * 2, c.width, ht, z => (z - z0) * sf, x => (hw - x) * sf, sf), front: pane(0, hs * 2 + ht, 2 * hw * sf, hf, x => (hw - x) * sf, Yf, sf), rear: pane(2 * hw * sf + 2, hs * 2 + ht, 2 * hw * sf, hf, x => (x + hw) * sf, Yf, sf), D});
  L.map = tex(c); return L;
}
function liveryNode(L, p, n) {
  const px = (u, v) => vec2(u.div(L.W), v.div(L.H)), sy = float(L.y1).sub(p.y), left = p.x.lessThan(0), u1 = p.z.sub(L.z0).mul(L.s), u2 = float(L.z0 + L.len).sub(p.z).mul(L.s), t = (u, v) => texture(L.map, px(u, v)).rgb;
  const side = t(select(left, u1, u2), clamp(sy.mul(L.s), 2, L.hs - 2).add(select(left, float(0), float(L.hs)))), top = t(clamp(p.z.sub(L.z0).mul(L.sf), 2, L.W - 2), clamp(float(L.hw).sub(p.x).mul(L.sf), 2, L.ht - 2).add(L.hs * 2)), w = 2 * L.hw * L.sf, ends = t(select(n.z.lessThan(0), clamp(float(L.hw).sub(p.x).mul(L.sf), 2, w - 2), clamp(p.x.add(L.hw).mul(L.sf), 2, w - 2).add(w + 2)), clamp(sy.mul(L.sf), 2, L.hf - 2).add(L.hs * 2 + L.ht));
  const a = abs(n), wt = smoothstep(0, .12, a.y.sub(max(a.x, a.z.mul(.75)))), wf = smoothstep(0, .1, a.z.sub(max(a.x, a.y.mul(1.333)))); return mix(mix(side, top, wt), ends, wf.mul(float(1).sub(wt)));
}
