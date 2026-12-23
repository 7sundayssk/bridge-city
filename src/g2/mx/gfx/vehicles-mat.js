// Shared vehicle materials (TSL) + canvas liveries and the small decal atlas.
import * as THREE from 'three/webgpu';
import {attribute, uniform, texture, uv, vec2, vec3, vec4, float, mix, smoothstep, clamp, abs, max, min, normalize, positionGeometry, normalGeometry, positionView, normalView, mx_noise_float, mx_noise_vec3, step, fract, floor, sin, dot, hash, select, faceDirection} from 'three/tsl';

export const uSeason = uniform(0); // 0 winter, 1 summer
export const uGrime = uniform(1);
const F = 'Helvetica Neue, Arial, sans-serif';
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function tex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; }

// ---- decal atlas (tyre lettering, plates, sponsors). ATL[name] = uv rect
export const ATL = {}; let _atlas;
export function atlas() {
  if (_atlas) return _atlas; const S = 2048, c = cv(S, S), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, S, S); let y = 0;
  const row = (name, w, h, draw) => { if (row.x + w > S || h > row.h) { y += row.h; row.x = 0; row.h = h; } g.save(); g.beginPath(); g.rect(row.x, y, w, h); g.clip(); g.translate(row.x, y); draw(w, h); g.restore(); ATL[name] = [(row.x + 1) / S, (y + 1) / S, (row.x + w - 1) / S, (y + h - 1) / S]; row.x += w; }; row.x = 0; row.h = 0;
  const T = (t, x, yy, size, col, st = 'italic 900', al = 'center', mw) => { g.font = `${st} ${size}px ${F}`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(t, x, yy, mw); };
  row('tyre', 1024, 128, (w, h) => { g.fillStyle = '#161616'; g.fillRect(0, 0, w, h); T('306 TIRE', w * .34, h * .53, 104, '#e8e6e0'); T('PRAIRIE-X', w * .8, h * .55, 52, '#e2b32c'); });
  row('meewasin', 1024, 128, (w, h) => { g.fillStyle = '#0d0f12'; g.fillRect(0, 0, w, h); T('MEEWASIN X', w / 2, h * .54, 112, '#fff'); });
  row('sundays', 1024, 128, (w, h) => { g.fillStyle = '#0d0f12'; g.fillRect(0, 0, w, h); T('SEVEN SUNDAYS', w / 2, h * .54, 100, '#ffd23c'); });
  row('digisom', 1024, 128, (w, h) => { g.fillStyle = '#e9ecef'; g.fillRect(0, 0, w, h); T('DIGISOM', w / 2, h * .54, 112, '#0d2b5c'); });
  row('gauge', 256, 256, (w, h) => { g.fillStyle = '#040506'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3cf'; g.lineWidth = 16; g.beginPath(); g.arc(128, 128, 96, 2.4, 6); g.stroke(); T('87', 128, 124, 90, '#fff', '700'); T('KM/H', 128, 186, 30, '#9cf', '600'); });
  row('plate', 256, 128, (w, h) => { g.fillStyle = '#e8ebee'; g.fillRect(0, 0, w, h); T('306 YXE', w / 2, 72, 60, '#0b5e2f', '800'); T('SASKATCHEWAN', w / 2, 20, 22, '#0b5e2f', '700'); });
  row('ign', 512, 256, (w, h) => { g.fillStyle = '#b3122a'; g.fillRect(0, 0, w, h); T('BRIDGE', w / 2, 80, 100, '#fff'); T('CITY', w / 2, 180, 110, '#ffd23c'); });
  row('dash', 512, 256, (w, h) => { g.fillStyle = '#050607'; g.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) { g.fillStyle = i < 7 ? '#19e36b' : i < 10 ? '#ffc21c' : '#ff2a1c'; g.fillRect(40 + i * 36, 24, 28, 26); } T('4', 256, 150, 150, '#fff', '700'); T('112', 100, 160, 56, '#7fd4ff', '600'); T('0:42.7', 410, 160, 48, '#fff', '600'); });
  row('hot', 512, 256, (w, h) => { const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#6d5a48'); q.addColorStop(.35, '#8d7a86'); q.addColorStop(.55, '#76808f'); q.addColorStop(1, '#a89f96'); g.fillStyle = q; g.fillRect(0, 0, w, h); });
  _atlas = tex(c); return _atlas;
}

// Object-driven uniforms so every vehicle shares one misc material
const perObj = (key, v = 0) => uniform(v).onObjectUpdate(({object}) => object.userData.vs?.[key] ?? v);
function grime(p, n) {
  const gy = perObj('gy');
  const n1 = mx_noise_float(p.mul(vec3(3.1, 4.3, 2.3))), n2 = mx_noise_float(p.mul(vec3(23, 31, 17)));
  const n3 = mx_noise_float(p.mul(vec3(74, 96, 66))).mul(.6).add(mx_noise_float(p.mul(vec3(310, 350, 290))).mul(.75)), lo = smoothstep(.66, .10, p.y.add(gy).add(n1.mul(.20)).add(n2.mul(.05)));
  const amt = clamp(lo.mul(lo).mul(.72).add(lo.mul(smoothstep(-.35, .85, n3.add(n2.mul(.5)).add(n1.mul(.6)))).mul(.40)).mul(uGrime), 0, .94);
  const winter = mix(vec3(.30, .32, .35), vec3(.72, .77, .85), smoothstep(-.5, .7, n3.mul(.6).add(n2.mul(.4)).add(n.y.mul(.5)))), summer = mix(vec3(.105, .066, .038), vec3(.24, .165, .10), smoothstep(-.7, .7, n3.mul(.5).add(n2.mul(.5))));
  return {amt, col: mix(winter, summer, uSeason), n2};
}
const cache = {};
export function miscMat() {
  if (cache.misc) return cache.misc; const m = new THREE.MeshStandardNodeMaterial({side: THREE.FrontSide}), c = attribute('col', 'vec4'), b = attribute('pbr', 'vec4'), p = positionGeometry, n = normalGeometry;
  const g = grime(p, n), base = c.rgb.mul(texture(atlas(), uv()).rgb), k = g.amt.mul(float(1).sub(b.z.add(b.w).min(1))).mul(c.a).mul(mix(.55, .8, uSeason));
  m.colorNode = mix(base, g.col, k); m.roughnessNode = clamp(mix(b.x.add(g.n2.mul(.09)), float(.92), k), .04, 1); m.metalnessNode = b.y.mul(float(1).sub(k));
  m.emissiveNode = base.mul(b.z.mul(perObj('head')).add(b.w.mul(perObj('tail'))));
  return cache.misc = m;
}
export function glassMat() {
  if (cache.glass) return cache.glass; const m = new THREE.MeshPhysicalNodeMaterial({transparent: true, depthWrite: false, roughness: .03, metalness: 0, ior: 1.52, clearcoat: 0, side: THREE.FrontSide}), c = attribute('col', 'vec4');
  const f = float(1).sub(abs(dot(normalize(positionView.negate()), normalView))).pow(4), d = smoothstep(.1, .5, mx_noise_float(positionGeometry.mul(vec3(9, 14, 9)))).mul(.05);
  m.colorNode = mix(c.rgb, vec3(.5), d); m.opacityNode = clamp(c.a.add(f.mul(.6)).add(d), 0, 1); m.roughnessNode = float(.03).add(d.mul(2)); m.envMapIntensity = 1.4; m.specularIntensity = 1; return cache.glass = m;
}
export function paintMat({map, L, base, finish = {}}) {
  const m = new THREE.MeshPhysicalNodeMaterial({clearcoat: 1, clearcoatRoughness: .04}), c = attribute('col', 'vec4'), p = positionGeometry, n = normalGeometry, uB = uniform(new THREE.Color(base));
  const px = (u, v) => vec2(u.div(L.W), v.div(L.H)), zf = float(L.z1).sub(p.z).mul(L.s), zb = p.z.sub(L.z0).mul(L.s), sy = float(L.y1).sub(p.y).mul(L.s);
  const left = p.x.greaterThan(0), side = texture(map, px(select(left, zf, zb), clamp(sy, 2, L.hs - 2).add(select(left, float(0), float(L.hs))))).rgb;
  const top = texture(map, px(zb, clamp(float(1).sub(p.x).mul(L.s), 2, L.ht - 2).add(L.hs * 2))).rgb;
  const fr = texture(map, px(select(n.z.greaterThan(0), p.x.add(1), float(3).sub(p.x)).mul(L.sf).add(2), clamp(sy.mul(L.sf / L.s), 2, L.hf - 2).add(L.hs * 2 + L.ht))).rgb;
  const a = abs(n), wt = smoothstep(.0, .12, a.y.sub(max(a.x, a.z.mul(.75)))), wf = smoothstep(.0, .1, a.z.sub(max(a.x, a.y.mul(1.333)))), liv = mix(mix(side, top, wt), fr, wf.mul(float(1).sub(wt)));
  let col = mix(select(c.w.lessThan(-.5), c.rgb, uB.mul(c.rgb)), liv, step(.5, c.w)).pow(vec3(1.45));
  const g = grime(p, n), rust = finish.rust ? smoothstep(.28, .5, mx_noise_float(p.mul(3.3)).add(mx_noise_float(p.mul(19)).mul(.35)).add(smoothstep(.75, .25, p.y).mul(.33))) : null;
  if (rust) col = mix(col, mix(vec3(.16, .055, .02), vec3(.30, .12, .045), g.n2.mul(.5).add(.5)), rust);
  const k = rust ? max(g.amt, rust) : g.amt;
  m.colorNode = mix(col, g.col, g.amt);
  const met = finish.metal ?? .45, dist = positionView.z.negate(), fl = float(1).sub(smoothstep(4, 14, dist)).mul(finish.flake ?? .10);
  m.metalnessNode = float(met).mul(float(1).sub(k)); m.roughnessNode = mix(float(finish.rough ?? .38), float(.93), k); m.clearcoatNode = float(finish.coat ?? 1).mul(float(1).sub(k)); m.clearcoatRoughnessNode = mix(float(finish.ccr ?? .035), float(.5), k);
  const cell = floor(p.mul(900)), h3 = vec3(hash(cell.dot(vec3(1, 157, 113)).add(4e5)), hash(cell.dot(vec3(57, 1, 217)).add(7e5)), hash(cell.dot(vec3(13, 71, 1)).add(9e5))).sub(.5);
  m.normalNode = normalize(normalView.add(h3.mul(fl))); m.clearcoatNormalNode = normalView; m.uBase = uB; return m;
}

// ---- livery canvas: metres in, projected from side / top / front
export function livery(type, o, D) {
  const hi = o.lod ? .5 : 1, s = 460 * hi, z0 = -D.len / 2 - .12, z1 = D.len / 2 + .12, y1 = D.hgt + .06, hs = Math.ceil((y1) * s), ht = Math.ceil(2 * s), sf = s * .5, hf = Math.ceil(y1 * sf), W = Math.ceil((z1 - z0) * s), H = hs * 2 + ht + hf + 2;
  const L = {s, z0, z1, y1, hs, ht, sf, hf, W, H}, c = cv(W, H), g = c.getContext('2d'), A = new THREE.Color(o.color), B = new THREE.Color(o.color2), css = x => '#' + x.getHexString(), lum = x => x.r * .3 + x.g * .59 + x.b * .11;
  const ca = css(A), cb = css(B), dark = '#0b0c0f', white = '#f2f3f0', onA = lum(A) > .3 ? dark : white, onB = lum(B) > .3 ? dark : white;
  g.fillStyle = ca; g.fillRect(0, 0, W, H);
  const shape = pts => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); };
  const text = (t, x, y, size, col, {st = 'italic 900', al = 'center', out, mw} = {}) => { g.font = `${st} ${size}px ${F}`; g.textAlign = al; g.textBaseline = 'middle'; if (out) { g.lineJoin = 'round'; g.lineWidth = size * .16; g.strokeStyle = out; g.strokeText(t, x, y, mw); } g.fillStyle = col; g.fillText(t, x, y, mw); };
  const Lz = [z => (z1 - z) * s, z => (z - z0) * s], Y = y => (y1 - y) * s;
  const side = f => { for (let q = 0; q < 2; q++) { g.save(); g.beginPath(); g.rect(0, q * hs, W, hs); g.clip(); g.translate(0, q * hs); const X = Lz[q]; f({q, fill: (col, pts) => { g.fillStyle = col; shape(pts.map(p => [X(p[0]), Y(p[1])])); }, text: (t, z, y, h, col, op) => text(t, X(z), Y(y), h * s, col, op), X, Y, s}); g.restore(); } };
  const topd = f => { g.save(); g.translate(0, hs * 2); g.beginPath(); g.rect(0, 0, W, ht); g.clip(); const X = z => (z - z0) * s, YY = x => (1 - x) * s; f({fill: (col, pts) => { g.fillStyle = col; shape(pts.map(p => [X(p[1]), YY(p[0])])); }, text: (t, x, z, h, col, op = {}) => { g.save(); g.translate(X(z), YY(x)); g.rotate((op.rear ? 1 : -1) * Math.PI / 2 + (op.side ? Math.PI / 2 : 0)); text(t, 0, 0, h * s, col, op); g.restore(); }}); g.restore(); };
  const front = f => { for (let q = 0; q < 2; q++) { g.save(); g.translate(q * 2 * sf + 2, hs * 2 + ht); g.beginPath(); g.rect(0, 0, 2 * sf, hf); g.clip(); f({q, fill: (col, pts) => { g.fillStyle = col; shape(pts.map(p => [(p[0] + 1) * sf, (y1 - p[1]) * sf])); }, text: (t, x, y, h, col, op) => text(t, (x + 1) * sf, (y1 - y) * sf, h * sf, col, op)}); g.restore(); } };
  const num = String(o.number), api = {side, topd, front, ca, cb, onA, onB, dark, white, num, name: o.name || '', D, g, A, B, css};
  (LIV[type] || LIV.rally)(api, o.livery); return {tex: tex(c), L};
}
const LIV = {
  rally({side, topd, front, ca, cb, onA, onB, dark, white: W0, num, name, D, B}) {
    const lite = onB === dark, white = lite ? '#14161b' : W0, ink = lite ? W0 : dark; // light second colour: swap to dark trim and board
    side(({fill, text, q}) => {
      fill(cb, [[2.3, .0], [2.3, .50], [1.60, .50], [.95, .575], [-.25, .56], [-.95, 1.02], [-1.25, 1.6], [-2.4, 1.6], [-2.4, 0]]);
      fill(white, [[2.3, .50], [2.3, .54], [1.60, .54], [.95, .62], [-.29, .610], [-1.02, 1.07], [-1.33, 1.6], [-1.25, 1.6], [-.95, 1.02], [-.25, .56], [.95, .575], [1.60, .50]]);
      for (let i = 0; i < 5; i++) fill(lite ? ca : dark, [[-1.0 - i * .13, .30], [-1.06 - i * .13, .30], [-.86 - i * .13, .52], [-.80 - i * .13, .52]].map(p => [p[0] + 2.0, p[1]]));
      fill(white, [[.62, .30], [-.10, .30], [-.10, .86], [.62, .86]].map(([z, y]) => [z + (y - .58) * .25, y])); text(num, .26, .575, .50, ink, {mw: 270}); text('MEEWASIN X', .26, .825, .055, ink);
      text('DIGISOM', -1.32, .865, .075, onB); text('306 TIRE', 1.22, .795, .058, onA); text('NORTHERN LIGHTS', -.52, .42, .058, onB, {mw: 170}); text(name, -.33, .905, .055, onA);
    });
    topd(({fill, text}) => {
      fill(cb, [[-1, -2.4], [1, -2.4], [1, -1.25], [.55, -.95], [-.55, -.95], [-1, -1.25]]); fill(white, [[1, -1.25], [.55, -.95], [-.55, -.95], [-1, -1.25], [-1, -1.18], [-.55, -.88], [.55, -.88], [1, -1.18]]);
      fill(cb, [[.40, 2.3], [.16, .6], [-.16, .6], [-.40, 2.3]]); fill(white, [[.44, 2.3], [.19, .6], [.16, .6], [.40, 2.3]]); fill(white, [[-.44, 2.3], [-.19, .6], [-.16, .6], [-.40, 2.3]]);
      text(num, 0, -.42, .62, W0, {rear: true, out: dark}); text('SEVEN SUNDAYS', 0, 1.58, .09, onB, {mw: 200}); text('MEEWASIN X', 0, -1.78, .15, onB, {rear: true});
    });
    front(({fill, text, q}) => { fill(cb, [[-1, 0], [1, 0], [1, .50], [-1, .50]]); fill(white, [[-1, .50], [1, .50], [1, .54], [-1, .54]]); if (q) { fill(cb, [[-1, 0], [1, 0], [1, 1.6], [-1, 1.6]]); text('306 TIRE', 0, .86, .10, onB); } });
  },
  muscle({side, topd, front, cb, onA, dark, white, num, name}) {
    side(({fill, text, q}) => { fill(cb, [[2.5, .80], [1.4, .83], [-.4, .82], [-1.0, .70], [-1.05, .73], [-.45, .86], [1.4, .87], [2.5, .84]]); fill(cb, [[-1.2, .3], [-1.5, .3], [-1.75, 1.2], [-1.45, 1.2]].map(([z, y]) => [z - .30, y])); fill(cb, [[-1.62, .3], [-1.70, .3], [-1.95, 1.2], [-1.87, 1.2]].map(([z, y]) => [z - .30, y])); g(); text('BRIDGE CITY', .60, .36, .075, onA); text(name, -.45, .905, .05, onA); function g() { fill(white, circle(.15, .60, .235)); text(num, .15, .595, .34, dark, {mw: 190}); } });
    topd(({fill, text}) => { for (const k of [-1, 1]) { fill(cb, [[k * .10, 2.6], [k * .34, 2.6], [k * .34, -2.6], [k * .10, -2.6]]); fill(cb, [[k * .37, 2.6], [k * .395, 2.6], [k * .395, -2.6], [k * .37, -2.6]]); } text(num, 0, -.45, .5, white, {rear: true, out: dark}); });
    front(({fill}) => { for (const k of [-1, 1]) { fill(cb, [[k * .10, 0], [k * .34, 0], [k * .34, 2], [k * .10, 2]]); fill(cb, [[k * .37, 0], [k * .395, 0], [k * .395, 2], [k * .37, 2]]); } });
  },
  truck({side, topd, front, cb, onA, onB, dark, white, num, name}) {
    side(({fill, text}) => { fill(cb, [[2.8, .7], [1.6, .82], [.2, .78], [-1.0, 1.15], [-2.9, 1.42], [-2.9, .3], [2.8, .3]]); fill(white, [[2.8, .7], [1.6, .82], [.2, .78], [-1.0, 1.15], [-2.9, 1.42], [-2.9, 1.35], [-1.0, 1.09], [.2, .73], [1.6, .77], [2.8, .65]]); fill(dark, [[-.9, .3], [-1.2, .3], [-2.2, 1.27], [-1.9, 1.225]]); text(num, .35, 1.0, .36, white, {out: dark}); text('SEVEN SUNDAYS', -.50, .90, .085, onB, {mw: 300});  text(name, .0, 1.27, .06, onA); });
    topd(({fill, text}) => { fill(cb, [[.3, 2.9], [.55, 1.0], [-.55, 1.0], [-.3, 2.9]]); fill(dark, [[.36, 2.9], [.6, 1.0], [.55, 1.0], [.3, 2.9]]); fill(dark, [[-.36, 2.9], [-.6, 1.0], [-.55, 1.0], [-.3, 2.9]]); text('PRAIRIE COLA', 0, 1.9, .10, onB, {mw: 260}); text(num, 0, .05, .7, white, {rear: true, out: dark}); });
    front(({fill, text, q}) => { if (q) { fill(cb, [[-1, 0], [1, 0], [1, 2], [-1, 2]]); text('MEEWASIN X', 0, .98, .16, onB); } });
  },
  super({side, topd, front, cb, onA, onB, dark, white, num, name}) {
    side(({fill, text}) => { fill(cb, [[2.5, .28], [.6, .36], [-1.0, .62], [-2.5, 1.0], [-2.5, .0], [2.5, 0]]); fill(white, [[2.5, .28], [.6, .36], [-1.0, .62], [-2.5, 1.0], [-2.5, 1.03], [-1.0, .64], [.6, .375], [2.5, .29]]); text(num, .42, .53, .26, onA); text('DIGISOM', -.35, .36, .09, onB); text(name, .4, .735, .04, onA); });
    topd(({fill, text}) => { fill(cb, [[.10, 2.6], [.02, -2.6], [-.45, -2.6], [-.25, 2.6]]); fill(white, [[.12, 2.6], [.04, -2.6], [.02, -2.6], [.10, 2.6]]); text(num, .45, 1.45, .30, onA); });
    front(() => {});
  },
  beater({side, topd, dark, white, num, g}) { side(({text}) => { text(num, .15, .60, .42, '#e33b12', {st: '900'}); text('SEND IT', -.55, .60, .17, '#141414', {st: 'italic 900', mw: 260}); text('FOR SALE $306', .2, .87, .055, white, {st: '700'}); }); topd(({text, fill}) => { fill('#131313', [[-.6, 2.4], [.6, 2.4], [.6, .9], [-.6, .9]]); text(num, 0, -.3, .7, '#e33b12', {rear: true, st: '900'}); }); },
  ambulance({side, topd, front, cb, white, dark}) { side(({fill, text}) => { fill(cb, [[3, .82], [-3, .82], [-3, 1.02], [3, 1.02]]); fill('#e8c51a', [[3, .74], [-3, .74], [-3, .80], [3, .80]]); text('AMBULANCE', -1.0, 1.5, .24, cb); text('306', -1.0, 1.95, .17, cb); text('BRIDGE CITY MEDICAL', -1.0, 1.24, .09, cb); }); front(({text, q, fill}) => { fill(cb, [[-1, .98], [1, .98], [1, 1.08], [-1, 1.08]]); text('AMBULANCE', 0, q ? 1.9 : 2.2, .17, cb); }); },
  snowcat({side, topd, cb, onA, onB, num, dark, white}) { side(({fill, text}) => { fill(cb, [[3, .9], [-3, .9], [-3, 1.12], [3, 1.18]]); text('MEEWASIN X', .1, 1.32, .12, onA); text(num, 1.5, 1.36, .2, onA); }); topd(({text}) => text('SEVEN SUNDAYS', 0, 1.6, .12, onA)); },
  sled({side, topd, front, cb, onA, onB, dark, white, num, name}) { side(({fill, text}) => { fill(cb, [[2, .45], [1.0, .62], [.2, .58], [-.5, .84], [-2, .84], [-2, .1], [2, .1]]); fill(white, [[2, .45], [1.0, .62], [.2, .58], [-.5, .84], [-.42, .84], [.22, .61], [1.0, .655], [2, .48]]); fill(dark, [[.95, .3], [.8, .3], [.35, .9], [.5, .9]]); text(num, .74, .72, .20, white, {out: dark}); text('306 TIRE', .36, .475, .055, onB); text('DIGISOM', -.46, .585, .085, onB); }); topd(({fill, text}) => { fill(cb, [[.12, 2], [.22, .2], [-.22, .2], [-.12, 2]]); text(num, 0, .95, .15, onB); }); front(({text, fill}) => { fill(cb, [[-.12, 0], [.12, 0], [.2, 2], [-.2, 2]]); }); },
  moto({side, topd, cb, onB, onA, dark, white, num}) { side(({fill, text}) => { fill(cb, [[.6, .3], [.42, .62], [.1, .78], [.02, 1.1], [.2, 1.1], [.3, .82], [.62, .72]]); fill(white, [[.42, .62], [.1, .78], [.02, 1.1], [.05, 1.1], [.13, .8], [.44, .65]]); text('DIGISOM', .32, .765, .07, white, {out: dark}); fill(white, [[-.30, .60], [-.68, .70], [-.70, .93], [-.34, .90]]); text(num, -.51, .785, .20, dark, {mw: 130}); text('306 TIRE', -.88, .88, .045, onA); }); topd(() => {}); },
};
const circle = (z, y, r) => Array.from({length: 48}, (_, i) => [z + Math.cos(i / 48 * Math.PI * 2) * r, y + Math.sin(i / 48 * Math.PI * 2) * r]);
