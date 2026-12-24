// ---------- core: textures, materials, batching builder ----------
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { scanned, dots, L as LAY, G as GND } from './scan.js';
import { houseSky } from './sky-paint.js';
import { uniform, positionGeometry, vec3, vec4, Fn, min as nmin, attribute, float as nfloat } from 'three/tsl';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const PI = Math.PI;
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const rr = (a, b) => a + (b - a) * rnd();
const pick = a => a[Math.floor(rnd() * a.length)];
const phone = matchMedia('(pointer:coarse)').matches;

function cv(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d', { willReadFrequently: true }), w, h); return c; }
function toTex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
function normalOf(c, k) {
  const w = c.width, h = c.height, s = c.getContext('2d').getImageData(0, 0, w, h).data;
  return cv(w, h, g => {
    const o = g.createImageData(w, h), H = (x, y) => s[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (H(x - 1, y) - H(x + 1, y)) * k, dy = (H(x, y + 1) - H(x, y - 1)) * k, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
      o.data[i] = (dx / l * .5 + .5) * 255; o.data[i + 1] = (dy / l * .5 + .5) * 255; o.data[i + 2] = (1 / l * .5 + .5) * 255; o.data[i + 3] = 255;
    }
    g.putImageData(o, 0, 0);
  });
}
const hsl = (h, s, l) => `hsl(${h} ${s}% ${l}%)`;
const grey = v => { v = Math.round(Math.max(0, Math.min(1, v)) * 255); return `rgb(${v},${v},${v})`; };
function speckle(g, w, h, n, a, cols) { for (let i = 0; i < n; i++) { g.globalAlpha = a * rnd(); g.fillStyle = pick(cols); const s = rr(.6, 2.4); g.fillRect(rnd() * w, rnd() * h, s, s); } g.globalAlpha = 1; }

const M = {};
// draw(albedo ctx, height ctx, w, h)
function surf(name, size, px, draw, o = {}) {
  const [w, h] = Array.isArray(px) ? px : [px, px]; let hc;
  const a = cv(w, h, g => { hc = cv(w, h, hg => { hg.fillStyle = '#808080'; hg.fillRect(0, 0, w, h); draw(g, hg, w, h); }); });
  const { bump = 0, ...rest } = o;
  const m = new THREE.MeshStandardMaterial({ map: toTex(a), roughness: .85, vertexColors: true, ...rest });
  if (bump) m.normalMap = toTex(normalOf(hc, bump), false);
  m.userData.size = Array.isArray(size) ? size : [size, size];
  return M[name] = m;
}
// scanned materials where a scan exists: grain, relief and roughness from the scan, hue from the drawn one it replaces. The canvas stays in userData.map for whoever borrows it.
const mean = c => { const d = cv(8, 8, g => g.drawImage(c, 0, 0, 8, 8)).getContext('2d').getImageData(0, 0, 8, 8).data, o = [0, 0, 0], k = new THREE.Color(); for (let i = 0; i < 256; i += 4) { k.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace); o[0] += k.r / 64; o[1] += k.g / 64; o[2] += k.b / 64; } return o; };
function scan(name, layer, o = {}) { const old = M[name], m = scanned(layer, { size: old.userData.size, own: 0, mul: o.own ? [1, 1, 1] : mean(old.map.image), ...o }); m.userData.map = old.map; old.normalMap?.dispose(); return M[name] = m; }
const plain = (name, o) => M[name] = new THREE.MeshStandardMaterial({ roughness: .6, vertexColors: true, ...o });

surf('siding', [1.6, .8], 512, (g, b, w, h) => {
  const n = 8, s = h / n;
  for (let i = 0; i < n; i++) {
    const y = i * s, k = g.createLinearGradient(0, y, 0, y + s); k.addColorStop(0, '#857a69'); k.addColorStop(.07, '#e2dccf'); k.addColorStop(.85, '#f4efe4'); k.addColorStop(1, '#d6cfc0');
    g.fillStyle = k; g.fillRect(0, y, w, s);
    const q = b.createLinearGradient(0, y, 0, y + s); q.addColorStop(0, '#202020'); q.addColorStop(.1, '#707070'); q.addColorStop(1, '#d0d0d0'); b.fillStyle = q; b.fillRect(0, y, w, s);
  }
  g.globalAlpha = .06; for (let i = 0; i < 500; i++) { g.fillStyle = pick(['#000', '#fff']); g.fillRect(rnd() * w, rnd() * h, rr(20, 90), 1); } g.globalAlpha = 1;
}, { bump: 2.2, roughness: .7 });

surf('stone', 1.4, 768, (g, b, w, h) => {
  g.fillStyle = '#23201d'; g.fillRect(0, 0, w, h); b.fillStyle = '#000'; b.fillRect(0, 0, w, h);
  let y = 0; while (y < h) {
    let rh = rr(20, 46); if (h - y - rh < 20) rh = h - y; let x = rr(-60, 0);
    while (x < w) {
      const rw = rr(50, 190), L = rr(24, 48), hue = pick([28, 32, 215, 24, 210]), sat = hue > 100 ? rr(2, 8) : rr(6, 20), hg = rr(.4, 1);
      for (const ox of [0, -w]) { g.fillStyle = hsl(hue, sat, L); g.fillRect(x + ox + 1.5, y + 1.5, rw - 3, rh - 3); b.fillStyle = grey(hg); b.fillRect(x + ox + 2, y + 2, rw - 4, rh - 4); }
      for (let i = 0; i < 26; i++) { g.globalAlpha = .22; g.fillStyle = pick(['#111', '#cfc6b8', '#6b5a48', '#8f9299']); g.fillRect(x + rnd() * rw * .9 + 2, y + 2 + rnd() * (rh - 6), rr(4, 34), rr(1, 4)); b.globalAlpha = .3; b.fillStyle = pick(['#000', '#fff']); b.fillRect(x + rnd() * rw * .9 + 2, y + 2 + rnd() * (rh - 6), rr(4, 30), rr(1, 4)); }
      g.globalAlpha = b.globalAlpha = 1; x += rw;
    } y += rh;
  }
}, { bump: 3.2, roughness: .92 });

surf('shingle', [2, 1.4], [768, 512], (g, b, w, h) => {
  const n = 10, s = h / n;
  for (let i = 0; i < n; i++) { let x = rr(-40, 0); while (x < w) { const rw = rr(36, 88), L = rr(25, 40), hh = rr(.45, .75); for (const o of [0, w]) { g.fillStyle = hsl(rr(30, 38), rr(6, 11), L - 6); g.fillRect(x + (x < 0 ? o : 0), i * s, rw, s); } b.fillStyle = grey(hh); b.fillRect(x, i * s, rw, s); x += rw; } g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, i * s + s - 4, w, 4); b.fillStyle = '#000'; b.fillRect(0, i * s + s - 5, w, 5); }
  speckle(g, w, h, 26000, .5, ['#1c1916', '#a89c8a', '#6d6253', '#d1c6b5']);
}, { bump: 2, roughness: .95 });

surf('paver', 1.28, 768, (g, b, w) => {
  const N = 8, u = w / N; g.fillStyle = '#4f463c'; g.fillRect(0, 0, w, w); b.fillStyle = '#000'; b.fillRect(0, 0, w, w);
  const brick = (x, y, bw, bh) => { const c = hsl(rr(26, 38), rr(9, 17), rr(33, 50)), z = grey(rr(.6, .85)); for (const ox of [0, -w]) for (const oy of [0, -w]) { g.fillStyle = c; g.beginPath(); g.roundRect(x * u + ox + 2, y * u + oy + 2, bw * u - 4, bh * u - 4, 5); g.fill(); b.fillStyle = z; b.beginPath(); b.roundRect(x * u + ox + 4, y * u + oy + 4, bw * u - 8, bh * u - 8, 6); b.fill(); } };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = ((x - y) % 4 + 4) % 4; if (k === 0) brick(x, y, 2, 1); if (k === 3) brick(x, y, 1, 2); }
  speckle(g, w, w, 16000, .35, ['#2b241d', '#d9c9b2', '#7a6a57']);
}, { bump: 2.4, roughness: .9 });
surf('paverDark', .88, 512, (g, b, w) => {
  g.fillStyle = '#2a2a2a'; g.fillRect(0, 0, w, w); b.fillStyle = '#000'; b.fillRect(0, 0, w, w);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { g.fillStyle = hsl(30, 3, rr(30, 42)); b.fillStyle = '#bbb'; const X = x * w / 4 + (y % 2 ? 2 : 2), Y = y * w / 8 + 2; g.fillRect(X, Y, w / 4 - 4, w / 8 - 4); b.fillRect(X + 2, Y + 2, w / 4 - 8, w / 8 - 8); }
  speckle(g, w, w, 6000, .3, ['#111', '#aaa']);
}, { bump: 2 });
surf('concrete', 3, 512, (g, b, w, h) => { g.fillStyle = '#aaa49a'; g.fillRect(0, 0, w, h); speckle(g, w, h, 30000, .25, ['#6c675f', '#d8d2c6', '#8d877c']); speckle(b, w, h, 9000, .4, ['#000', '#fff']); g.fillStyle = 'rgba(50,45,40,.5)'; g.fillRect(0, 0, w, 4); }, { bump: .5, roughness: .93 });
surf('asphalt', 3, 512, (g, b, w, h) => { g.fillStyle = '#4a4a4b'; g.fillRect(0, 0, w, h); speckle(g, w, h, 50000, .5, ['#222', '#8a8a88', '#5f5c58']); speckle(b, w, h, 20000, .7, ['#000', '#fff']); }, { bump: 1.2, roughness: .95 });
surf('snow', 4, 512, (g, b, w, h) => { g.fillStyle = '#eef3fa'; g.fillRect(0, 0, w, h); speckle(g, w, h, 12000, .16, ['#b9c9e2', '#fff', '#d4deee']); for (let i = 0; i < 900; i++) { b.globalAlpha = .1; b.fillStyle = pick(['#000', '#fff']); b.beginPath(); b.arc(rnd() * w, rnd() * h, rr(3, 26), 0, 7); b.fill(); } b.globalAlpha = 1; }, { bump: 1.1, roughness: .78 });

function planks(name, base, size, rows, o = {}) {
  surf(name, size, [1024, 512], (g, b, w, h) => {
    const s = h / rows;
    for (let i = 0; i < rows; i++) {
      let x = o.long ? 0 : rr(-300, 0); while (x < w) {
        const rw = o.long ? w : rr(260, 620), L = base[2] + rr(-1, 1) * (o.v ?? 5), H = base[0] + rr(-3, 3);
        for (const ox of [0, w]) { const X = x + ox; if (X > w) continue; g.fillStyle = hsl(H, base[1], L); g.fillRect(X, i * s, rw, s); g.save(); g.beginPath(); g.rect(X, i * s, rw, s); g.clip(); for (let k = 0; k < 24; k++) { g.globalAlpha = rr(.04, .2); g.strokeStyle = hsl(H - 4, base[1] + 5, L - rr(8, 22)); g.lineWidth = rr(.5, 2); const y = i * s + rnd() * s; g.beginPath(); g.moveTo(X, y); g.bezierCurveTo(X + rw * .3, y + rr(-5, 5), X + rw * .6, y + rr(-5, 5), X + rw, y + rr(-3, 3)); g.stroke(); } if (o.knots && rnd() < .7) { g.globalAlpha = .5; g.fillStyle = hsl(H - 8, 45, L - 32); g.beginPath(); g.ellipse(X + rnd() * rw, i * s + s / 2, rr(4, 11), rr(3, 7), 0, 0, 7); g.fill(); } g.restore(); if (!o.long) { g.fillStyle = 'rgba(30,18,8,.55)'; g.fillRect(X, i * s, 1.6, s); b.fillStyle = '#000'; b.fillRect(X, i * s, 2, s); } }
        x += rw;
      } if (!o.long) { g.fillStyle = 'rgba(30,18,8,.5)'; g.fillRect(0, i * s, w, 1.6); b.fillStyle = '#000'; b.fillRect(0, i * s, w, 2); }
    }
  }, { bump: .8, roughness: .42, ...o.m });
}
planks('oak', [29, 26, 41], [2.4, 1.04], 8, { v: 4 });
planks('vinyl', [30, 9, 58], [2.4, 1.28], 8, { v: 7 });
planks('pine', [30, 58, 58], [2.4, 1.12], 8, { v: 10, knots: 1, m: { roughness: .6 } });
planks('espresso', [28, 38, 33], [1.8, .9], 5, { v: .5, long: 1, m: { roughness: .42 } });
planks('cedar', [26, 26, 36], [2, 1.12], 8, { v: 6, m: { roughness: .9 } });
planks('walnut', [24, 38, 27], [1.6, .8], 6, { v: 1, long: 1 });
surf('carpet', 1, 512, (g, b, w, h) => { g.fillStyle = '#9b958d'; g.fillRect(0, 0, w, h); speckle(g, w, h, 60000, .5, ['#5e5953', '#cfc8be', '#847d74']); speckle(b, w, h, 40000, 1, ['#000', '#fff']); }, { bump: 1.6, roughness: 1 });
surf('fabric', .5, 256, (g, b, w, h) => { g.fillStyle = '#e8e6e2'; g.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 4) { g.fillStyle = 'rgba(0,0,0,.09)'; g.fillRect(i, 0, 2, h); g.fillRect(0, i, w, 2); b.fillStyle = i % 8 ? '#fff' : '#000'; b.fillRect(i, 0, 2, h); b.fillRect(0, i, w, 1); } speckle(g, w, h, 5000, .2, ['#777', '#fff']); }, { bump: .9, roughness: 1 });
surf('granite', 1, 512, (g, b, w, h) => { g.fillStyle = '#b8a78f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.globalAlpha = rr(.3, .9); g.fillStyle = pick(['#3b2f27', '#e6dac6', '#8b745a', '#1d1a18', '#cdbb9f', '#f3ead9', '#a58a6c']); g.beginPath(); g.ellipse(rnd() * w, rnd() * h, rr(1, 6), rr(1, 4), rnd() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; }, { roughness: .3 });
surf('tile', .66, 512, (g, b, w) => { g.fillStyle = '#8a7a68'; g.fillRect(0, 0, w, w); b.fillStyle = '#000'; b.fillRect(0, 0, w, w); for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.fillStyle = hsl(20, rr(24, 32), rr(36, 43)); g.fillRect(x * 256 + 3, y * 256 + 3, 250, 250); b.fillStyle = '#ccc'; b.fillRect(x * 256 + 4, y * 256 + 4, 248, 248); for (let i = 0; i < 160; i++) { g.globalAlpha = .08; g.fillStyle = pick(['#e0c8a8', '#3a2416']); g.beginPath(); g.arc(x * 256 + rr(20, 236), y * 256 + rr(20, 236), rr(4, 22), 0, 7); g.fill(); } g.globalAlpha = 1; } }, { bump: 1, roughness: .35 });
surf('subway', [.6, .3], [512, 256], (g, b, w, h) => { g.fillStyle = '#b9b4aa'; g.fillRect(0, 0, w, h); b.fillStyle = '#000'; b.fillRect(0, 0, w, h); for (let y = 0; y < 4; y++) for (let x = -1; x < 4; x++) { const X = x * 128 + (y % 2) * 64, Y = y * 64; g.fillStyle = hsl(38, 12, rr(84, 90)); g.fillRect(X + 2, Y + 2, 124, 60); b.fillStyle = '#ddd'; b.fillRect(X + 4, Y + 4, 120, 56); } }, { bump: 1, roughness: .2 });
surf('wall', 2, 256, (g, b, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); speckle(b, w, h, 9000, .35, ['#000', '#fff']); }, { bump: .25, roughness: .9 });
surf('popcorn', 1, 256, (g, b, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); speckle(b, w, h, 7000, 1, ['#000', '#fff']); }, { bump: .8, roughness: 1 });
surf('chevron', [.9, .9], 512, (g, b, w, h) => { g.fillStyle = '#eef0ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#7fa9b8'; for (let c = 0; c < 4; c++) for (let i = -1; i < 9; i++) { const x = c * 128, y = i * 64, d = c % 2 ? 64 : -64; g.beginPath(); g.moveTo(x + 5, y + (d < 0 ? 64 : 0)); g.lineTo(x + 123, y + (d < 0 ? 0 : 64)); g.lineTo(x + 123, y + (d < 0 ? 0 : 64) + 46); g.lineTo(x + 5, y + (d < 0 ? 64 : 0) + 46); g.fill(); } }, { roughness: .8 });
surf('wrapA', .4, 256, (g, b, w) => { g.fillStyle = '#b3202a'; g.fillRect(0, 0, w, w); g.fillStyle = '#fff'; for (let i = 0; i < 40; i++) { const x = rnd() * w, y = rnd() * w; for (let k = 0; k < 3; k++) { g.save(); g.translate(x, y); g.rotate(k * Math.PI / 3); g.fillRect(-9, -1, 18, 2); g.restore(); } } }, { roughness: .4 });
surf('wrapB', .3, 256, (g, b, w) => { g.fillStyle = '#17563a'; g.fillRect(0, 0, w, w); g.fillStyle = '#d9b45a'; for (let i = 0; i < 4; i++) { g.fillRect(i * 64, 0, 10, w); g.globalAlpha = .6; g.fillRect(0, i * 64, w, 10); g.globalAlpha = 1; } }, { roughness: .4 });
surf('wrapC', .24, 256, (g, b, w) => { g.fillStyle = '#f3ede0'; g.fillRect(0, 0, w, w); g.fillStyle = '#b3202a'; for (let i = -4; i < 8; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64 + 26, 0); g.lineTo(i * 64 + 282, 256); g.lineTo(i * 64 + 256, 256); g.fill(); } }, { roughness: .4 });
surf('plaid', .5, 256, (g, b, w) => { g.fillStyle = '#a51d24'; g.fillRect(0, 0, w, w); g.fillStyle = 'rgba(12,12,12,.55)'; g.fillRect(0, 0, 128, w); g.fillRect(0, 0, w, 128); }, { roughness: 1 });
surf('knit', .3, 256, (g, b, w) => { g.fillStyle = '#efe9dd'; g.fillRect(0, 0, w, w); for (let x = 0; x < 8; x++) for (let y = 0; y < 16; y++) { b.strokeStyle = '#fff'; b.lineWidth = 7; b.beginPath(); b.moveTo(x * 32 + 4, y * 16); b.lineTo(x * 32 + 16, y * 16 + 12); b.lineTo(x * 32 + 28, y * 16); b.stroke(); g.strokeStyle = 'rgba(90,70,50,.22)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x * 32, y * 16 + 6); g.lineTo(x * 32 + 16, y * 16 + 18); g.lineTo(x * 32 + 32, y * 16 + 6); g.stroke(); } }, { bump: 2, roughness: 1 });

scan('siding', LAY.siding); scan('stone', LAY.stone_rough, { bump: 1.3 }); scan('shingle', LAY.shingle, { bump: 1.2 }); scan('concrete', LAY.concrete); scan('asphalt', GND.asphalt, { ground: true }); scan('paver', GND.brick_paver, { ground: true }); scan('paverDark', GND.pavers, { ground: true });
scan('oak', LAY.woodfloor, { rough: .62, bump: .6 }); scan('vinyl', LAY.woodfloor, { rough: .75, bump: .5 }); scan('pine', LAY.wood, { rough: .8 }); scan('espresso', LAY.wood, { rough: .62, bump: .6 }); scan('walnut', LAY.wood, { rough: .6, bump: .6 }); scan('cedar', LAY.wood, { bump: 1.2 });
scan('carpet', LAY.carpet, { bump: 1.2 }); scan('granite', LAY.granite, { rough: .5, bump: .15 }); scan('wall', LAY.limeplaster, { bump: .3 });

const firTex = toTex(cv(256, 256, g => {
  const twig = (x0, y0, a, len, w) => { const x1 = x0 + Math.sin(a) * len, y1 = y0 - Math.cos(a) * len; g.strokeStyle = '#4b3a25'; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); const n = len / 2.1; for (let i = 0; i < n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; for (const s of [-1, 1]) { const b = a + s * rr(.5, 1), l = rr(11, 19) * (1 - t * .35); g.strokeStyle = hsl(rr(120, 150), rr(24, 40), rr(26, 48)); g.lineWidth = rr(1.4, 2.4); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(b) * l, y - Math.cos(b) * l); g.stroke(); } } };
  twig(128, 254, 0, 236, 5); for (let i = 0; i < 7; i++) { const y = 225 - i * 28, l = 104 - i * 10; twig(128, y, -.95, l, 3); twig(128, y - 10, .95, l, 3); }
})); firTex.wrapS = firTex.wrapT = THREE.ClampToEdgeWrapping;
M.fir = new THREE.MeshStandardMaterial({ map: firTex, alphaTest: .42, side: THREE.DoubleSide, roughness: .9, vertexColors: true });

plain('paint', { roughness: .45 }); plain('gloss', { roughness: .14 }); plain('matte', { roughness: .95 });
plain('steel', { roughness: .42, metalness: .95, color: 0xc9ccd0 }); plain('iron', { roughness: .5, metalness: .6, color: 0x1b1b1d }); plain('gold', { roughness: .28, metalness: 1, color: 0xe2b85c });
plain('leather', { roughness: .5 }); plain('carpaint', { roughness: .22, metalness: .1 });
M.glass = new THREE.MeshStandardMaterial({ color: 0x9fb4c4, transparent: true, opacity: .16, roughness: .03, metalness: .1, depthWrite: false, vertexColors: true });
M.frost = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .45, roughness: .5, depthWrite: false, vertexColors: true });
M.mirror = new THREE.MeshStandardMaterial({ color: 0xdfe6ea, metalness: 1, roughness: .04, vertexColors: true });
M.glow = new THREE.MeshBasicMaterial({ vertexColors: true });       // always-lit things
M.shade = new THREE.MeshStandardMaterial({ color: 0xfff1da, emissive: 0xffc98a, emissiveIntensity: .9, roughness: .9, vertexColors: true });
M.blob = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: 0x000000, map: toTex(cv(128, 128, g => { const k = g.createRadialGradient(64, 64, 8, 64, 64, 64); k.addColorStop(0, 'rgba(0,0,0,.55)'); k.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = k; g.fillRect(0, 0, 128, 128); })), polygonOffset: true, polygonOffsetFactor: -2 });

// ---------- builder ----------
const scene = new THREE.Scene();
const batches = new Map(); let zone = 'out', xm = 0;             // zones: out, main, base, far
let mx = new THREE.Matrix4(); const stack = [];
const colr = new THREE.Color(), WHITE = 0xffffff;
function at(x, y, z, rot, fn) { stack.push(mx); mx = mx.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)).multiply(new THREE.Matrix4().makeRotationY(rot)); fn(); mx = stack.pop(); }
function put(mat, geo, color = WHITE, keepUV = false) {
  let g = geo.index ? geo.toNonIndexed() : geo; g.applyMatrix4(mx);
  const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3); colr.set(color);
  for (let i = 0; i < p.count; i++) { c[i * 3] = colr.r; c[i * 3 + 1] = colr.g; c[i * 3 + 2] = colr.b; }
  if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const m = M[mat], s = m.userData.size;
  if (s && !keepUV) {
    const uv = new Float32Array(p.count * 2);
    for (let t = 0; t < p.count; t += 3) { const ax = Math.abs(n.getX(t)), ay = Math.abs(n.getY(t)), az = Math.abs(n.getZ(t)); for (let i = t; i < t + 3; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const [u, v] = ay > ax && ay > az ? [z, x] : ax > az ? [z, y] : [x, y]; uv[i * 2] = u / s[0]; uv[i * 2 + 1] = v / s[1]; } }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
  const key = zone + '|' + xm + '|' + mat; if (!batches.has(key)) batches.set(key, []); batches.get(key).push(g);
}
const T4 = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))); return g.translate(x, y, z); };
// box by min corner x0..x1 etc
const bx = (mat, x0, x1, y0, y1, z0, z1, c) => { const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0); if (w < 1e-4 || h < 1e-4 || d < 1e-4) return; put(mat, new THREE.BoxGeometry(w, h, d).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c); };
// box centred on x,z sitting at y
const box = (mat, x, y, z, w, h, d, c) => put(mat, new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), c);
const soft = (mat, x, y, z, w, h, d, c, r = .06) => put(mat, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)).translate(x, y + h / 2, z), c);
const cyl = (mat, x, y, z, r0, r1, h, c, seg = 20) => put(mat, new THREE.CylinderGeometry(r1, r0, h, seg).translate(x, y + h / 2, z), c);
const ball = (mat, x, y, z, r, c, sx = 1, sy = 1, sz = 1, seg = 18) => put(mat, new THREE.SphereGeometry(r, seg, Math.ceil(seg * .7)).scale(sx, sy, sz).translate(x, y, z), c);
const rod = (mat, a, b, r, c, seg = 8) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), g = new THREE.CylinderGeometry(r, r, L, seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); put(mat, g, c); };
const torus = (mat, x, y, z, R, r, c, rx = 0, ry = 0, arc = 7) => put(mat, T4(new THREE.TorusGeometry(R, r, 10, 30, Math.min(arc, Math.PI * 2)), x, y, z, rx, ry), c);
const lathe = (mat, x, y, z, pts, c, seg = 24) => put(mat, new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg).translate(x, y, z), c);
const blob = (x, y, z, w, d) => put('blob', T4(new THREE.PlaneGeometry(w, d), x, y + .008, z, -Math.PI / 2), WHITE, true);

// flat picture / screen with its own texture (not batched)
const flats = [];
function flat(texOrCanvas, x, y, z, w, h, ry = 0, o = {}) {
  const t = texOrCanvas.isTexture ? texOrCanvas : toTex(texOrCanvas);
  const m = o.lit ? new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(o.lit, o.lit, o.lit), transparent: !!o.alpha }) : new THREE.MeshStandardMaterial({ map: t, roughness: .7, transparent: !!o.alpha });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); q.applyMatrix4(mx.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx || 0, ry, 0)))); q.userData = { zone, xm }; flats.push(q); return q;
}

// fairy lights: colour index -> list, drawn as instanced glowing bulbs
const BULB = [0xff2a1c, 0x19c23c, 0x2a6bff, 0xffa416, 0xd63bff, 0xffc070, 0xbcd8ff];
const bulbs = new Map();
function bulb(x, y, z, ci, s = .022) { const v = new THREE.Vector3(x, y, z).applyMatrix4(mx), k = zone + '|' + ci; if (!bulbs.has(k)) bulbs.set(k, []); bulbs.get(k).push([v.x, v.y, v.z, s]); }
// light slots: a small pool of real lights visits the closest ones
const slots = [];
function lamp(x, y, z, color, I, dist = 7, o = {}) { const v = new THREE.Vector3(x, y, z).applyMatrix4(mx); slots.push({ p: v, color: new THREE.Color(color), I, dist, zone, xm, ...o }); }

// ---------- collision + floors ----------
const solids = [], floors = [];
function solid(x0, x1, z0, z1, y0, y1) { const a = new THREE.Vector3(x0, 0, z0).applyMatrix4(mx), b = new THREE.Vector3(x1, 0, z1).applyMatrix4(mx), oy = mx.elements[13]; const s = { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z), y0: y0 + oy, y1: y1 + oy, xm }; solids.push(s); return s; }
const foot = (x, z, w, d, h = 1) => { solid(x - w / 2, x + w / 2, z - d / 2, z + d / 2, 0, h); blob(x, 0, z, w + .35, d + .35); };
const floorAt = (x0, x1, z0, z1, y, ramp) => floors.push({ x0, x1, z0: Math.min(z0, z1), z1: Math.max(z0, z1), y, ramp });
