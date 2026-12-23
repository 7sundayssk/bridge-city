// ---------- the house: measured shell ----------
// x = along the street (0 is the north side), z = depth (0 is the garage face, negative goes to the backyard), metres.
const F = .55, H = 2.74, B = -2.15, BH = 2.4, G = .05, EAVE = 3.34;
const TAN = 0xb3a798, TRIM = 0xf2efe8, BLACK = 0x17171a;
const holes = [];
const hole = (ax, c, a, b, y0, y1, type, o = {}) => holes.push({ ax, c, a: Math.min(a, b), b: Math.max(a, b), y0, y1, type, ...o });
const DR = 2.05;
// exterior
hole('z', -.02, 5.42, 8.12, G, 2.32, 'garage'); hole('z', -.52, 9.12, 11.82, G, 2.32, 'garage');
hole('z', -7.4, .5, 2.2, F + .85, F + 2.3, 'win', { mull: 1 });
hole('z', -8, 3.42, 4.82, F, F + 2.12, 'front');
hole('z', -17.8, .55, 2.05, F + .95, F + 2.3, 'win', { mull: 1 });
hole('z', -17.8, 3.42, 4.36, F, F + DR + .05, 'patio');
hole('z', -17.8, 9.3, 11.1, F + .8, F + 2.25, 'win', { mull: 1 });
hole('z', -17.8, 5.9, 6.7, F + 1.4, F + 2.2, 'win');
hole('x', 12.2, -9.2, -10.6, F + .85, F + 2.25, 'win', { mull: 1 });
hole('x', 12.2, -9.6, -10.8, B + 1.62, B + 2.22, 'win'); hole('x', 0, -11.2, -12.4, B + 1.62, B + 2.22, 'win'); hole('z', -17.8, 8.4, 9.6, B + 1.62, B + 2.22, 'win');
// main floor inside
hole('z', -8, -.2, 2.9, F, F + H, 'open'); hole('x', 5, -8.08, -9.15, F, F + H, 'open'); hole('z', -9.2, 5.0, 6.1, F, F + H, 'open');
hole('x', 5, -12.99, -13.93, F, F + H, 'open'); hole('z', -12.9, 6.14, 7.26, F, F + H, 'open');
hole('z', -8.44, 6.3, 7.1, F, F + DR, 'door'); hole('z', -6.66, 6.35, 7.2, F, F + DR, 'door', { hue: TRIM });
hole('x', 7.3, -8.95, -9.75, F, F + DR, 'door'); hole('x', 7.3, -11.5, -12.3, F, F + DR, 'door');
hole('x', 8.04, -13.06, -13.86, F, F + DR, 'door'); hole('x', 8.04, -14.42, -15.18, F, F + DR, 'door'); hole('x', 8.04, -15.85, -16.6, F, F + DR, 'door');
hole('z', -.6, 5, 8.62, G, 3.2, 'open'); hole('z', -6.6, 8.98, 12.1, G, 3.2, 'open');
// basement
hole('z', -12.9, 5.1, 6.0, B, B + DR, 'open'); hole('x', 5, -12.98, -17.62, B, B + BH, 'open');
hole('z', -12.9, 8.6, 9.4, B, B + DR, 'door'); hole('z', -12.9, 6.5, 7.3, B, B + DR, 'door'); hole('z', -9.64, 3.6, 4.4, B, B + DR, 'door');

// one wall run with every hole on its line cut out. ax 'x' = plane x=c running along z.
function run(mat, col, ax, c, a, b, y0, y1, t, off, hit = true) {
  const lo = Math.min(a, b), hi = Math.max(a, b), p0 = c + off - t / 2, p1 = c + off + t / 2;
  const hs = holes.filter(h => h.ax === ax && Math.abs(h.c - c) < .16 && h.b > lo + .01 && h.a < hi - .01 && h.y1 > y0 + .01 && h.y0 < y1 - .01).sort((p, q) => p.a - q.a);
  const piece = (s, e, u, v) => { if (e - s < .004 || v - u < .004) return; if (ax === 'x') { bx(mat, p0, p1, u, v, s, e, col); hit && solid(p0, p1, s, e, u, v); } else { bx(mat, s, e, u, v, p0, p1, col); hit && solid(s, e, p0, p1, u, v); } };
  let cur = lo;
  for (const h of hs) { const s = Math.max(h.a, lo), e = Math.min(h.b, hi); piece(cur, s, y0, y1); piece(s, e, y0, Math.max(y0, h.y0)); piece(s, e, Math.min(y1, h.y1), y1); if (h.type === 'win' && hit) ax === 'x' ? solid(p0, p1, s, e, h.y0, h.y1) : solid(s, e, p0, p1, h.y0, h.y1); cur = e; }
  piece(cur, hi, y0, y1);
}
const rooms = [];
function room(id, name, x0, x1, za, zb, y, h, wall, floor, o = {}) {
  const t = .045, col = o.cols || {};
  const W = o.mat || 'wall';
  run(W, col.w ?? wall, 'x', x0, za, zb, y, y + h, t, -t / 2); run(W, col.e ?? wall, 'x', x1, za, zb, y, y + h, t, t / 2);
  run(W, col.f ?? wall, 'z', za, x0, x1, y, y + h, t, t / 2); run(W, col.b ?? wall, 'z', zb, x0, x1, y, y + h, t, -t / 2);
  if (floor) { bx(floor, x0 - .07, x1 + .07, y - .06, y, zb - .07, za + .07, o.fc); floorAt(x0 - .1, x1 + .1, zb - .1, za + .1, y); }
  if (!o.noceil) bx('popcorn', x0 - .07, x1 + .07, y + h, y + h + .05, zb - .07, za + .07, o.ceil ?? 0xf4f1ea);
  if (!o.nobase) { // baseboards
    const s = (ax, c, a, b, off) => { const keep = holes.slice(); run('paint', TRIM, ax, c, a, b, y, y + .11, .014, off, false); };
    s('x', x0, za, zb, .007); s('x', x1, za, zb, -.007); s('z', za, x0, x1, -.007); s('z', zb, x0, x1, .007);
  }
  rooms.push({ id, name, x0, x1, z0: zb, z1: za, y, h });
}
const CREAM = 0xe9e2d4, GREIGE = 0xcfc8bc, TAUPE = 0x86766a, NAVY = 0x2f4660, SAGE = 0xb9c2b0, TEAL = 0x7d9ea1;
zone = 'main';
room('great', 'Living room', .1, 4.94, -8.06, -17.72, F, H, 0xdcd6c9, 'oak', { noceil: true });
room('bay', 'Living room', .1, 2.84, -7.48, -7.98, F, H, 0xb09f8b, 'oak', { nobase: true });
room('entry', 'Front entry', 5.06, 6.04, -6.72, -9.18, F, H, CREAM, 'oak');
room('stairs', 'Stairs', 5.06, 6.04, -9.2, -12.84, B, F + H - B, 0xddd5c6, null, { nobase: true });
room('hall1', 'Hallway', 6.16, 7.24, -8.5, -12.86, F, H, CREAM, 'oak');
room('hall2', 'Hallway', 5.06, 7.98, -12.96, -13.96, F, H, CREAM, 'oak');
room('mud', 'Laundry', 6.16, 8.88, -6.72, -8.38, F, H, 0xcdb795, 'tile');
room('bed2', 'Second bedroom', 7.36, 12.1, -8.5, -11.1, F, H, GREIGE, 'carpet');
room('bath', 'Main bath', 7.36, 10.3, -11.22, -12.84, F, H, TAUPE, 'tile');
room('primary', 'Primary bedroom', 8.1, 12.1, -12.96, -17.72, F, H, GREIGE, 'carpet');
room('closet', 'Walk-in closet', 5.06, 7.98, -14.08, -15.5, F, H, 0xd8d0c4, 'carpet');
room('ensuite', 'Ensuite', 5.06, 7.98, -15.62, -17.72, F, H, TAUPE, 'tile');
room('garage', 'Garage', 5.02, 12.08, -.62, -6.58, G, 3.15, 0xd9b98c, 'concrete', { nobase: true });
room('garageA', 'Garage', 5.02, 8.62, -.12, -.6, G, 3.15, 0xd9b98c, 'concrete', { nobase: true });
room('garageB', 'Garage', 9.0, 12.08, -6.62, -8.36, G, 3.15, 0xd9b98c, 'concrete', { nobase: true });
zone = 'base';
const BW = 0xd9d3c8;
room('family', 'Family room', .15, 4.94, -9.7, -17.65, B, BH, BW, 'vinyl');
room('games', 'Games room', 5.06, 12.05, -12.96, -17.65, B, BH, BW, 'vinyl');
room('bed3', 'Basement bedroom', 8.3, 12.05, -8.2, -12.84, B, BH, 0xc9cfd2, 'vinyl');
room('bath3', 'Basement bath', 6.16, 8.18, -10.3, -12.84, B, BH, TEAL, 'tile');
room('util', 'Furnace room', .15, 4.94, -8.1, -9.58, B, BH, 0xb9b2a6, 'concrete', { nobase: true });

// ---- frames, windows, doors ----
const doors = [];
function frame(h) {
  const { ax, c, a, b, y0, y1, type } = h, w = b - a, ht = y1 - y0, base = y0 < 0;
  zone = base ? 'base' : 'main';
  const rot = ax === 'x' ? Math.PI / 2 : 0, cx = ax === 'x' ? c : (a + b) / 2, cz = ax === 'x' ? (a + b) / 2 : c;
  // local frame: x along the wall, z through it. +z faces the street for 'z' walls and +x (south) for 'x' walls.
  at(cx, y0, cz, rot, () => {
    const D = .115, L = w / 2;
    if (type === 'open' || type === 'rail') { const k = y0 < .1 && y0 > 0 ? 0xd9b98c : base ? BW : CREAM; for (const s of [-1, 1]) box('wall', s * (L + .002), 0, 0, .02, ht, .134, k); box('wall', 0, ht - .012, 0, w + .02, .06, .134, k); if (type === 'open') box(y0 < .1 && y0 > 0 ? 'concrete' : base ? 'vinyl' : 'oak', 0, -.05, 0, w, .052, .134); }
    if (type === 'win') {
      const deep = type === 'win' ? .13 : D;
      for (const s of [-1, 1]) box('paint', s * (L - .02), 0, 0, .05, ht, deep * 2, TRIM); box('paint', 0, 0, 0, w, .05, deep * 2, TRIM); box('paint', 0, ht - .05, 0, w, .05, deep * 2, TRIM);
      for (const z of [-.13, .13]) { for (const s of [-1, 1]) box('paint', s * (L + .035), -.07, z, .09, ht + .14, .025, TRIM); box('paint', 0, ht, z, w + .16, .09, .025, TRIM); box('paint', 0, -.08, z, w + .2, .08, .04, TRIM); }
      if (h.mull) box('paint', 0, 0, 0, .06, ht, .07, TRIM);
      box('glass', 0, .04, 0, w - .06, ht - .08, .01);
    } else if (type === 'door') {
      for (const s of [-1, 1]) box('paint', s * (L - .008), 0, 0, .03, ht, .15, TRIM); box('paint', 0, ht - .02, 0, w, .03, .15, TRIM);
      for (const z of [-.07, .07]) { for (const s of [-1, 1]) box('paint', s * (L + .035), 0, z, .08, ht + .07, .022, TRIM); box('paint', 0, ht, z, w + .15, .08, .022, TRIM); }
      box('walnut', 0, 0, 0, w, .012, .13, 0x9a8266);
    } else if (type === 'rail') {
      box('espresso', 0, 0, 0, w, .06, .15); box('espresso', 0, .9, 0, w, .055, .075); for (const s of [-1, 1]) { box('espresso', s * (L - .05), 0, 0, .1, 1.05, .1); }
      for (let i = 1; i < w / .115; i++) rod('iron', [-L + i * .115, .05, 0], [-L + i * .115, .91, 0], .009);
      solid(-L, L, -.06, .06, 0, 1.2);
    } else if (type === 'patio') {
      for (const s of [-1, 1]) box('paint', s * (L - .015), 0, 0, .04, ht, .26, TRIM); box('paint', 0, ht - .03, 0, w, .04, .26, TRIM);
      for (const z of [-.13, .13]) { const TRIM = z > 0 ? 0x7d6d5c : 0xf2efe8; for (const s of [-1, 1]) box('paint', s * (L + .035), 0, z, .08, ht + .07, .022, TRIM); box('paint', 0, ht, z, w + .15, .08, .022, TRIM); }
    }
  });
  const swing = (px, pz, r0, W, open, build) => { const id = 'door' + doors.length, z0 = zone; zone = id; const keep = mx; mx = new THREE.Matrix4(); build(); mx = keep; zone = z0; doors.push({ id, p: new THREE.Vector3(px, y0, pz), r0, open, t: 0, c: new THREE.Vector3(cx, y0, cz), w: W, home: z0 }); };
  if (type === 'door') {
    const W = w - .05; const go = () => { bx('paint', 0, W, .015, ht - .03, -.02, .02, TRIM); for (const z of [-.021, .021]) for (const [u, v] of [[.12, .85], [.98, ht - .16]]) { bx('paint', .12, W - .12, u, v, z - .006, z + .006, 0xe6e2d9); bx('paint', .17, W - .17, u + .05, v - .05, z - .012, z + .012, TRIM); } for (const s of [-1, 1]) { ball('steel', W - .07, 1, s * .06, .028); rod('steel', [W - .07, 1, 0], [W - .07, 1, s * .05], .012); } };
    ax === 'x' ? swing(c, b - .025, Math.PI / 2, W, h.flip ? -1.45 : 1.45, go) : swing(a + .025, c, 0, W, h.flip ? -1.45 : 1.45, go);
  }
  if (type === 'patio') swing(a + .03, c, 0, w - .06, 1.5, () => { const W = w - .06; for (const [p, q] of [[0, .11], [W - .11, W]]) bx('paint', p, q, .02, ht - .04, -.022, .022, TRIM); bx('paint', 0, W, .02, .25, -.022, .022, TRIM); bx('paint', 0, W, ht - .16, ht - .04, -.022, .022, TRIM); bx('glass', .11, W - .11, .25, ht - .16, -.005, .005); for (const s of [-1, 1]) ball('steel', W - .055, 1, s * .06, .028); });
  if (type === 'front') { // white steel door, oval-top glass, two sidelites (as in Street View)
    zone = 'main'; const W = .9, dx = cx - W / 2 - .02;
    at(cx, y0, cz, 0, () => { const L = w / 2; for (const x of [-L + .02, L - .02, -W / 2 - .045, W / 2 + .005]) box('paint', x, 0, 0, .05, ht, .24, TRIM); box('paint', 0, ht - .05, 0, w, .06, .24, TRIM); box('steel', 0, 0, 0, w, .02, .26);
      for (const s of [-1, 1]) { const x = s * (W / 2 + (L - W / 2) / 2) - .02, sw = L - W / 2 - .07; box('paint', x, 0, 0, sw, .8, .05, TRIM); box('paint', x, ht - .2, 0, sw, .2, .05, TRIM); box('frost', x, .8, 0, sw, ht - 1, .02); rod('iron', [x, .8, .015], [x, ht - .2, .015], .004); for (let i = 1; i < 5; i++) rod('iron', [x - sw / 2, .8 + i * .22, .015], [x + sw / 2, .8 + i * .22, .015], .004); solid(x - .12, x + .12, -.08, .08, 0, 2); }
      for (const z of [-.13, .13]) { const k = z < 0 ? 0x8f7f66 : TRIM; for (const s of [-1, 1]) box('paint', s * (L + .04), 0, z, .1, ht + .08, .025, k); box('paint', 0, ht, z, w + .18, .1, .025, k); } for (const x of [-L + .02, L - .02, -W / 2 - .045, W / 2 + .005]) box('paint', x, 0, -.1225, .052, ht, .003, 0x8f7f66); box('paint', 0, ht - .05, -.1225, w, .06, .003, 0x8f7f66); });
    swing(dx, c, 0, W, 1.5, () => { bx('paint', 0, W, .02, .98, -.025, .025, TRIM); bx('paint', 0, W, ht - .24, ht - .06, -.025, .025, TRIM); bx('paint', 0, .19, .9, ht - .1, -.025, .025, TRIM); bx('paint', W - .19, W, .9, ht - .1, -.025, .025, TRIM); bx('frost', .19, W - .19, .98, ht - .24, -.01, .01);
      for (const [u, v, p, q] of [[0, W, .02, .98], [0, W, ht - .24, ht - .06], [0, .19, .9, ht - .1], [W - .19, W, .9, ht - .1]]) bx('paint', u, v, p, q, -.0275, -.024, 0xa08f73);
      for (const z of [-.028, .028]) for (const [p, q] of [[.13, .42], [.48, .77]]) { const TRIM = z < 0 ? 0xa08f73 : 0xf2efe8; bx('paint', p, q, .16, .8, z - .005, z + .005, 0xdedad0); bx('paint', p + .05, q - .05, .21, .75, z - .012, z + .012, TRIM); }
      for (const s of [-1, 1]) { ball('iron', W - .07, 1.02, s * .065, .03); cyl('iron', W - .07, 1.2, s * .03, .001, .001, .001); box('iron', W - .07, 1.17, s * .03, .06, .1, .03); }
      xm = 1; wreath(W / 2, 1.42, .075, .27, 0, true); xm = 0; });
  }
  if (type === 'garage') { zone = 'main'; at(cx, y0, c - .06, 0, () => { const rows = 4, rh = ht / rows; for (let r = 0; r < rows; r++) { box('paint', 0, r * rh + .004, 0, w, rh - .008, .05, 0x1c1c1f); for (let i = 0; i < 4; i++) { const x = -w / 2 + (i + .5) * w / 4; box('paint', x, r * rh + .08, .028, w / 4 - .14, rh - .16, .014, 0x111113); box('paint', x, r * rh + .12, .034, w / 4 - .22, rh - .24, .014, 0x1f1f23); } } solid(-w / 2, w / 2, -.05, .05, 0, ht); });
    zone = 'out'; at(cx, y0, c + .06, 0, () => { for (const s of [-1, 1]) box('paint', s * (w / 2 + .04), 0, 0, .1, ht + .05, .05, 0x101012); box('paint', 0, ht, 0, w + .18, .1, .05, 0x101012); }); }
}

// ---- outside skin ----
zone = 'out';
const skin = (ax, c, a, b, o = {}) => {
  const f = o.f || 0; run('siding', TAN, ax, c, a, b, .22, EAVE, .1, 0); run('concrete', 0xb8b2a6, ax, c, a, b, -.25, .22, .09, 0);
};
skin('z', -.02, 4.9, 8.72); skin('x', 8.7, -.02, -.52); skin('z', -.52, 8.7, 12.2); skin('x', 12.2, -.52, -17.8); skin('z', -17.8, 0, 12.2); skin('x', 0, -7.4, -17.8); skin('z', -7.4, 0, 2.9); skin('x', 2.9, -7.4, -8); skin('z', -8, 2.9, 4.9); skin('x', 4.9, 0, -8);
for (const [x, z] of [[4.86, .03], [8.75, .03], [12.25, -.47], [12.25, -17.85], [-.05, -17.85], [-.05, -7.35], [2.94, -7.36]]) box('paint', x, .2, z, .1, EAVE - .2, .1, 0xaa9e8f);
// ledgestone
const st = (x0, x1, z0, z1, y0, y1) => { bx('stone', x0, x1, y0, y1, z0, z1); bx('concrete', x0 - .03, x1 + .03, y1, y1 + .05, z0 - .03, z1 + .03, 0xb9ae9d); };
st(4.78, 5.34, -.06, .12, .02, 1.08); st(4.78, 4.88, -.5, -.06, .02, 1.08); st(8.2, 8.84, -.06, .12, .02, 1.08); st(8.72, 8.84, -.45, -.06, .02, 1.08); st(8.84, 9.05, -.56, -.4, .02, 1.08); st(11.9, 12.34, -.56, -.4, .02, 1.08); st(12.22, 12.34, -1.0, -.56, .02, 1.08);
st(-.1, 2.98, -7.44, -7.28, .02, 1.3); st(-.12, .02, -8.1, -7.3, .02, 1.3);
st(2.66, 3.02, -5.62, -5.26, .02, EAVE - .16); solid(2.66, 3.02, -5.62, -5.26, 0, 3);           // porch column
box('iron', 3.02, F, -5.36, .1, EAVE - F, .1);
// 107 plaque
flat(cv(256, 128, (g, w, h) => { g.fillStyle = '#d9cdb8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8d8170'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#4a4138'; g.font = '700 84px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('107', w / 2, h / 2 + 5); }), 6.75, 2.78, .05, .5, .25);
box('stone', 6.75, 2.64, .02, .56, .29, .045, 0xeeeeee);
// porch + steps (poured concrete)
bx('concrete', 2.7, 4.86, 0, F - .04, -7.95, -5.55); bx('concrete', 2.95, 4.86, 0, .36, -5.55, -5.25); bx('concrete', 2.95, 4.86, 0, .18, -5.25, -4.95);
floorAt(2.6, 4.86, -8.1, -5.5, F - .03); floors.push({ x0: 2.95, x1: 4.86, z0: -5.55, z1: -4.8, ramp: ['z', -4.8, 0, -5.55, F - .03] });
box('matte', 4.1, F - .035, -7.45, 1, .02, .6, 0x2b2622);
bx('paint', 2.62, 4.9, EAVE - .18, EAVE + .02, -5.6, -5.3, BLACK);
// roofs
function hip(x0, x1, z0, z1, y, pitch, col = WHITE, snow = true, edges = null) {
  const w = x1 - x0, d = z1 - z0, h = Math.min(w, d) / 2, alongZ = d > w, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, top = h * pitch;
  const R = alongZ ? [[cx, z0 + h], [cx, z1 - h]] : [[x0 + h, cz], [x1 - h, cz]];
  const make = (ins, lift, mat, c) => {
    const k = 1 - ins / h, L = [x0 + ins, x1 - ins, z0 + ins, z1 - ins], Y = y + ins * pitch + lift, Yt = y + top + lift;
    const A = [L[0], Y, L[2]], Bq = [L[1], Y, L[2]], C = [L[1], Y, L[3]], D = [L[0], Y, L[3]], P = [R[0][0], Yt, R[0][1]], Q = [R[1][0], Yt, R[1][1]];
    const tris = alongZ ? [[Bq, A, P], [D, C, Q], [A, D, Q], [A, Q, P], [C, Bq, P], [C, P, Q]] : [[A, D, P], [C, Bq, Q], [D, C, Q], [D, Q, P], [Bq, A, P], [Bq, P, Q]];
    const pos = [], uv = [], sl = Math.hypot(1, pitch);
    for (const t of tris) { const e = new THREE.Vector3().subVectors(new THREE.Vector3(...t[1]), new THREE.Vector3(...t[0])).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...t[2]), new THREE.Vector3(...t[0]))); const xs = Math.abs(e.x) > Math.abs(e.z); for (const p of t) { pos.push(...p); uv.push((xs ? p[2] : p[0]) / 2, (p[1] - y) / pitch * sl / 1.4); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); put(mat, g, c, true);
  };
  make(0, .02, 'shingle', col); if (snow) { const k = xm; xm = 1; make(.26, .1, 'snow', WHITE); xm = k; }
  if (edges) { for (const [a, b, c, d] of edges) bx('paint', a, b, y - .17, y + .03, c, d, BLACK); } else { bx('paint', x0, x1, y - .17, y + .03, z0, z0 + .04, BLACK); bx('paint', x0, x1, y - .17, y + .03, z1 - .04, z1, BLACK); bx('paint', x0, x0 + .04, y - .17, y + .03, z0, z1, BLACK); bx('paint', x1 - .04, x1, y - .17, y + .03, z0, z1, BLACK); }
  { // soffit board, left open over the vaulted room
    const X0 = x0 + .03, X1 = x1 - .03, Z0 = z0 + .03, Z1 = z1 - .03, a = Math.max(X0, .05), b = Math.min(X1, 4.98), c = Math.max(Z0, -17.75), d = Math.min(Z1, -8.03), s = (p, q, r, t) => q > p && t > r && bx('paint', p, q, y - .05, y - .02, r, t, 0x1d1d20);
    if (b > a && d > c) { s(X0, a, Z0, Z1); s(b, X1, Z0, Z1); s(a, b, Z0, c); s(a, b, d, Z1); } else s(X0, X1, Z0, Z1); }
}
const PITCH = .43;
hip(-.5, 12.7, -18.3, -6.95, EAVE + .02, PITCH, WHITE, true, [[-.5, 12.7, -18.3, -18.26], [-.5, -.46, -18.3, -6.95], [12.66, 12.7, -18.3, -6.95], [-.5, 2.34, -6.99, -6.95]]);
hip(4.4, 12.7, -13, .0, EAVE + .021, PITCH, WHITE, true, [[9.12, 12.7, -.04, 0], [12.66, 12.7, -6.95, 0], [4.4, 4.44, -4.95, 0]]);
hip(4.4, 9.16, -7, .5, EAVE + .022, PITCH, WHITE, true, [[4.4, 9.16, .46, .5], [9.12, 9.16, 0, .5], [4.4, 4.44, 0, .5]]);
hip(2.3, 7.4, -11, -4.95, EAVE + .019, PITCH, WHITE, true, [[2.3, 4.44, -4.99, -4.95], [2.3, 2.34, -6.95, -4.95]]);
for (const [x, z] of [[2, -13.8], [8.4, -14.3], [10.1, -9]]) { cyl('iron', x, 4.9, z, .1, .09, 1, 0x2a2a2c); }
// downspout, gas meter, camera
rod('paint', [12.29, .2, -.9], [12.29, 3.1, -.9], .035, BLACK); ball('gloss', 11.98, 2.95, -.42, .045, 0x111111);
// soffit pot lights and coach lights
const pots = [[6.75, .28], [10.4, -.24], [3.9, -5.9], [1.4, -7.15]];
for (const [x, z] of pots) cyl('glow', x, EAVE - .058, z, .05, .05, .012, 0xffe9c8);
lamp(6.75, 3.1, .75, 0xffd9a6, 9, 8); lamp(10.4, 3.1, .3, 0xffd9a6, 9, 8); lamp(3.9, 2.9, -6.5, 0xffcf96, 5, 8);

// ---- grounds ----
const smooth = (a, b, t) => { t = Math.max(0, Math.min(1, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
const n2 = (x, z) => .5 + .25 * Math.sin(x * 1.3 + z * .7) + .15 * Math.sin(x * 2.9 - z * 2.1 + 1) + .1 * Math.sin(x * 6.1 + z * 5.3);
function drift(x0, x1, z0, z1, h, st = .22) { const nx = Math.ceil((x1 - x0) / st), nz = Math.ceil((z1 - z0) / st), g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i), p.getZ(i))); g.computeVertexNormals(); put('snow', g); }
const pathEdge = z => z > 2 ? 4.35 : 4.35 - 1.75 * smooth(2, -3.6, z) - .0;
drift(-.9, 4.7, -7.35, 6.9, (x, z) => { const e = smooth(.05, .8, pathEdge(z) - x), f = smooth(6.95, 6.2, z), c = 1 - smooth(-5, -7.3, z) * .5; return -.05 + e * f * (.26 + n2(x, z) * .16) * c; });
drift(12.75, 14, -9, 6.9, (x, z) => { const e = smooth(12.8, 13.3, x); return -.05 + e * (.2 + .75 * Math.exp(-((z - 2.2) ** 2) / 9) * (.7 + .5 * n2(x * 2, z * 2)) * smooth(6.9, 5.6, z)); });
drift(-.9, 13.8, -29.9, -17.9, (x, z) => .02 + (.12 + n2(x, z) * .1) * smooth(-17.95, -18.6, z)); drift(-.9, -.08, -18.2, -7, (x, z) => .1 + n2(x, z) * .1);
// base ground around the house (open under the house for the basement)
for (const [a, b, c, d] of [[-60, .06, -80, 6.9], [12.14, 80, -80, 6.9], [.06, 12.14, -80, -17.74], [.06, 4.9, -7.45, 6.9]]) bx('snow', a, b, -.12, -.06, c, d, 0xf2f5fb);
// paver driveway with charcoal borders, curved walk to the steps
{ const s = new THREE.Shape(); s.moveTo(12.85, -6.95); s.lineTo(4.4, -6.95); for (let z = 6.9; z >= -5; z -= .3) s.lineTo(pathEdge(z) - .02, -z); s.lineTo(4.9, 5); s.lineTo(4.9, 0); s.lineTo(12.85, 0); s.closePath();
  const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); g.translate(0, .035, 0); put('paver', g);
  bx('paver', 8.7, 12.25, 0, .034, -.5, .1); bx('paverDark', 8.42, 9.02, .02, .045, .1, 6.9); bx('paverDark', 12.45, 12.9, .02, .045, -.5, 6.9); bx('paverDark', 4.3, 12.9, .02, .046, 6.45, 6.95);
  for (let z = 6.4; z > -4.9; z -= .22) at(pathEdge(z) + .1, 0, z, Math.atan2(pathEdge(z + .1) - pathEdge(z - .1), .2), () => box('paverDark', 0, .02, 0, .22, .028, .24)); 
  bx('concrete', 12.9, 13.02, 0, .1, -.5, 6.95); }
floorAt(-60, 80, -80, 60, .03); floors[floors.length - 1].ground = 1;
// sidewalk, curb, street
for (let x = -60; x < 80; x += 1.6) bx('concrete', x, x + 1.585, -.05, .035, 7, 8.6, 0xd6d0c6);
bx('concrete', -60, 80, -.1, .03, 8.6, 8.85); bx('asphalt', -60, 80, -.16, -.08, 8.85, 18); bx('concrete', -60, 80, -.1, .03, 18, 19.8); bx('snow', -60, 80, -.1, .0, 19.8, 60);
drift(-14, 26, 8.75, 10, (x, z) => -.1 + .16 * smooth(.45, .75, n2(x * .7, 3)) * smooth(10, 9.2, z)); drift(-30, 40, 16.9, 18.1, (x, z) => -.1 + .2 * smooth(16.9, 17.8, z) * n2(x, z), .4);
// patio: deck, round stone pad, shed, fences
bx('cedar', 1.4, 6.4, F - .14, F - .06, -20.6, -17.88); bx('cedar', 1.4, 6.4, 0, F - .14, -20.6, -20.52); bx('cedar', 1.4, 1.48, 0, F - .14, -20.6, -17.88); bx('cedar', 6.32, 6.4, 0, F - .14, -20.6, -17.88);
floorAt(1.3, 6.4, -20.6, -17.7, F - .05); floors.push({ x0: 3, x1: 5, z0: -21.5, z1: -20.6, ramp: ['z', -20.6, F - .05, -21.5, .05] }); bx('cedar', 3, 5, 0, .17, -21.3, -20.9); bx('cedar', 3, 5, 0, .33, -20.95, -20.6);
const railing = (x0, x1, z0, z1, y) => { rod('cedar', [x0, y + .95, z0], [x1, y + .95, z1], .04); const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / .13); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; rod(i % 9 ? 'iron' : 'cedar', [x, y, z], [x, y + (i % 9 ? .93 : 1.05), z], i % 9 ? .008 : .045); } solid(Math.min(x0, x1) - .03, Math.max(x0, x1) + .03, Math.min(z0, z1) - .03, Math.max(z0, z1) + .03, y, y + 1); };
railing(1.45, 1.45, -17.95, -20.55, F - .06); railing(1.45, 3, -20.55, -20.55, F - .06); railing(5, 6.35, -20.55, -20.55, F - .06); railing(6.35, 6.35, -20.55, -17.95, F - .06);
cyl('paver', 4, .0, -24, 2.4, 2.4, .2, 0xc9c2b8, 48); cyl('stone', 4, .2, -24, .62, .58, .38); cyl('iron', 4, .58, -24, .5, .5, .03); for (let i = 0; i < 9; i++) ball('glow', 4 + rr(-.25, .25), .66 + rr(0, .22), -24 + rr(-.25, .25), rr(.05, .12), pick([0xff7a1c, 0xffb347, 0xff4a10]), .7, 1.7, .7, 8); lamp(4, 1.15, -24, 0xff8a3a, 16, 9, { fire: 1 }); solid(3.4, 4.6, -24.6, -23.4, 0, 1);
for (const a of [.6, 1.9, 3.4, 4.8]) at(4 + Math.sin(a) * 1.75, .2, -24 + Math.cos(a) * 1.75, a + Math.PI, () => { for (let i = 0; i < 5; i++) box('cedar', -.24 + i * .12, .38 + 0, -.3, .1, .75, .03, 0xc7432f); for (let i = 0; i < 4; i++) box('cedar', 0, .34, -.2 + i * .14, .56, .03, .12, 0xc7432f); for (const x of [-.33, .33]) { box('cedar', x, .55, .02, .1, .03, .7, 0xc7432f); box('cedar', x, 0, .3, .08, .56, .04, 0xc7432f); box('cedar', x, 0, -.2, .08, .4, .04, 0xc7432f); } });
at(10, 0, -27.6, 0, () => { box('siding', 0, 0, 0, 2.9, 2.1, 2.2, 0xcfc4ae); box('paint', 0, .1, 1.12, 1.5, 1.8, .04, TRIM); box('iron', 0, .1, 1.145, .02, 1.8, .01); solid(-1.45, 1.45, -1.1, 1.1, 0, 2); }); hip(8.35, 11.65, -28.9, -26.3, 2.1, .5);
const fence = (x0, x1, z0, z1, c = 0x9a7a5c) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / .145), al = Math.abs(x1 - x0) > Math.abs(z1 - z0); for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; box('cedar', x, 0, z, al ? .135 : .03, 1.75 + (i % 2) * .015, al ? .03 : .135, c); } for (const y of [.35, 1.4]) bx('cedar', Math.min(x0, x1) - (al ? 0 : .04), Math.max(x0, x1) + (al ? 0 : .04), y, y + .09, Math.min(z0, z1) - (al ? .04 : 0), Math.max(z0, z1) + (al ? .04 : 0), c); const k = xm; xm = 1; bx('snow', Math.min(x0, x1) - .05, Math.max(x0, x1) + .05, 1.76, 1.83, Math.min(z0, z1) - .05, Math.max(z0, z1) + .05); xm = k; solid(Math.min(x0, x1) - .1, Math.max(x0, x1) + .1, Math.min(z0, z1) - .1, Math.max(z0, z1) + .1, 0, 2); };
fence(-.95, -.95, -8, -30); fence(13.9, 13.9, -4, -30); fence(-.95, 13.9, -30, -30, 0xe8e2d6); fence(-.9, -.1, -9, -9);
// iron gate on the south side, bins, barrel
for (let i = 0; i <= 12; i++) rod('iron', [12.35 + i * .118, .05, -4], [12.35 + i * .118, 1.7 + Math.sin(i / 12 * Math.PI) * .32, -4], .01); for (const y of [.2, 1.5]) rod('iron', [12.35, y, -4], [13.8, y, -4], .014); solid(12.2, 13.9, -4.05, -3.95, 0, 2);
const bin = (x, z, c) => { box('paint', x, .08, z, .55, .92, .6, c); box('paint', x, 1, z + .02, .6, .07, .68, c); solid(x - .3, x + .3, z - .35, z + .35, 0, 1); }; bin(13.4, -2.4, 0x1d3f8f); bin(13.4, -3.15, 0x1f5a35); cyl('paint', 12.66, .03, -.95, .28, .28, .92, 0x1f4fb0); for (const y of [.25, .5, .75]) torus('paint', 12.66, y, -.95, .285, .02, 0x1a43a0, Math.PI / 2);
// basketball hoop facing the drive
at(13.15, 0, 2.6, -Math.PI / 2, () => { box('iron', 0, 0, -.5, 1, .16, .7); rod('iron', [0, .1, -.4], [0, 2.9, -.25], .05); rod('iron', [0, 2.6, -.27], [0, 3.05, .25], .03); rod('iron', [0, 2.9, -.25], [0, 3.35, .25], .03);
  put('paint', new THREE.ExtrudeGeometry((() => { const s = new THREE.Shape(); s.moveTo(-.62, -.35); s.lineTo(.62, -.35); s.absarc(0, -.35, .62, 0, 0); s.lineTo(.6, .1); s.absellipse(0, .05, .6, .42, 0, Math.PI); s.closePath(); return s; })(), { depth: .03, bevelEnabled: false }).translate(0, 3.25, .27), 0xe9edf2);
  for (const [a, b, c, d] of [[-.24, .24, 3.05, 3.08], [-.24, .24, 3.38, 3.41], [-.24, -.21, 3.05, 3.4], [.21, .24, 3.05, 3.4]]) bx('paint', a, b, c, d, .302, .31, 0x1f48b0);
  torus('paint', 0, 3.02, .57, .225, .012, 0xc3202a, Math.PI / 2); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; rod('matte', [Math.cos(a) * .22, 3.02, .57 + Math.sin(a) * .22], [Math.cos(a + .5) * .13, 2.62 + rnd() * .1, .57 + Math.sin(a + .5) * .13], .006, 0xe8c23a, 4); } solid(-.5, .5, -.85, -.1, 0, 3); });
// street lamp
rod('iron', [14.9, 0, 6.5], [14.9, 7.6, 6.5], .085); rod('iron', [14.9, 7.5, 6.5], [14.9, 7.8, 9], .045); box('iron', 14.9, 7.72, 9.2, .3, .1, .6); box('glow', 14.9, 7.7, 9.2, .22, .02, .45, 0xffdcae); lamp(14.9, 7.4, 9.2, 0xffc98f, 60, 20);

// bare trees
function bare(x, z, h, spread, depth, lit) { const tips = []; const go = (p, d, L, r, k) => { const q = [p[0] + d[0] * L, p[1] + d[1] * L, p[2] + d[2] * L]; rod('matte', p, q, r, 0x5f4234, 6); if (lit) for (let i = 0; i < L / .11; i++) { const t = i / (L / .11); tips.push([p[0] + (q[0] - p[0]) * t + rr(-.02, .02), p[1] + (q[1] - p[1]) * t + r, p[2] + (q[2] - p[2]) * t]); } if (!k) return; const n = k > 2 ? 4 : 3; for (let i = 0; i < n; i++) { const v = new THREE.Vector3(d[0] + rr(-1, 1) * spread, d[1] + rr(.0, .35), d[2] + rr(-1, 1) * spread).normalize(); go(q, [v.x, v.y, v.z], L * rr(.6, .82), r * .6, k - 1); } }; go([x, 0, z], [0, 1, 0], h * .3, h * .017, depth); return tips; }
{ const t = bare(-.1, 3.3, 3.9, .75, 4, true); const k = xm; xm = 1; t.forEach((p, i) => { if (i % 2 === 0) bulb(p[0], p[1], p[2], 5, .017); }); xm = k; solid(-.25, .05, 3.15, 3.45, 0, 2); lamp(-.1, 2.6, 3.6, 0xffb768, 8, 7, { xm: 1 }); }
for (let i = 0; i < 9; i++) { const x = .4 + i * 1.6, h = rr(5, 6.6); for (let j = 0; j < 26; j++) { const y = rr(.2, h * .7), a = rnd() * 6.28, r = rr(.12, .42); rod('matte', [x + Math.cos(a) * .05, y, -29.4 + Math.sin(a) * .05], [x + Math.cos(a) * r, y + rr(1, 1.9), -29.4 + Math.sin(a) * r], .013, 0x6a5747, 4); } rod('matte', [x, 0, -29.4], [x, h, -29.4], .045, 0x5a493b, 6); }

// ---- the neighbours ----
function house(o) { // simple massing, same kit of parts
  at(o.x, 0, o.z, o.r || 0, () => {
    const s = o.side || 1, X = (a, b) => s > 0 ? [a, b] : [-b, -a]; let [a, b] = X(0, 7.6);
    bx('siding', a, b, .2, EAVE, -9, 0, o.c); bx('concrete', a, b, -.1, .2, -9.02, .02); solid(a, b, -17, 0, 0, 4);
    const [p, q] = X(-4, 7.6); bx('siding', p, q, .2, EAVE, -17, -4.7, o.c); solid(p, q, -17, -4.7, 0, 4);
    const gx = (a + b) / 2; if (o.stone !== 0) for (const k of [-1, 1]) box('stone', gx + k * 3.25, 0, 0, 1.2, 1.1, .16);
    box('paint', gx, .05, .02, 5.1, 2.35, .06, TRIM); for (let r = 0; r < 4; r++) for (let i = 0; i < 8; i++) { box('paint', gx - 2.1 + i * .6, .1 + r * .56, .05, .54, .5, .03, o.gd ?? 0xeceae4); }
    const wx = s > 0 ? -2.3 : 2.3; box('paint', wx, 1.3, -4.68, 1.7, 1.45, .06, TRIM); box('glow', wx, 1.38, -4.64, 1.5, 1.3, .02, o.lit ?? 0xffc477); box('paint', wx, 1.3, -4.62, .05, 1.45, .03, TRIM);
    const dx = s > 0 ? -.75 : .75; box('paint', dx, .55, -4.66, .95, 2.1, .06, o.door ?? 0x7a1f22); bx('concrete', Math.min(dx - .8, dx + .8), Math.max(dx - .8, dx + .8), 0, .5, -4.7, -3.2);
    const e = [...X(-4.5, 8.1)]; const wm = (x0, x1, z0, z1, y) => hip(x0, x1, z0, z1, y, PITCH, o.roof ?? 0x9a9a9c); wm(e[0], e[1], -17.5, -4.2, EAVE); const f = X(-.5, 8.1); wm(f[0], f[1], -13, .5, EAVE + .003);
    const k = xm; xm = 1; const ey = EAVE - .05; const line = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / .3); for (let i = 0; i <= n; i++) bulb(x0 + (x1 - x0) * i / n, ey, z0 + (z1 - z0) * i / n, o.ln ? o.ln[i % o.ln.length] : 5, .034); }; line(f[0], .53, f[1], .53); line(s > 0 ? e[0] : f[1], -4.17, s > 0 ? f[0] : e[1], -4.17); xm = k;
  });
}
house({ x: -5.2, z: 0, side: -1, c: 0xb9ad9c, roof: 0x606268, door: 0xf0ede6, ln: [5] });
house({ x: 22, z: 0, side: -1, c: 0x655d56, roof: 0xbdb5aa, ln: [0, 1, 2, 3] });
zone = 'far';
for (const [x, c, ln, s] of [[-30, 0x9aa3a8, [6], 1], [-15, 0xcdbf9f, [0, 1], 1], [2, 0x8c8577, [5], 1], [17, 0xd5cab2, [0, 5], -1], [32, 0x7e8b90, [2, 6], 1], [47, 0xc3b192, [0, 1, 2, 3], 1]]) house({ x, z: 26, r: Math.PI, side: s, c, ln, roof: 0x77726b });
for (const [x, c, ln] of [[-23, 0xa99a80, [0, 1, 2, 3]], [-41, 0xc9c2b0, [5]], [33, 0xb7ab93, [6]], [52, 0x8f8878, [5]]]) house({ x, z: 0, side: 1, c, ln, roof: 0x66625c });
for (let i = 0; i < 7; i++) at(-22 + i * 11, 0, -44 - (i % 2) * 5, 0, () => { box('siding', 0, 0, 0, 8.5, 6, 8, pick([0xbfae90, 0x8e8d88, 0xcfc6b2])); for (const y of [1.1, 3.9]) for (const x of [-2.6, 0, 2.6]) if (rnd() < .75) box('glow', x, y, 4.02, 1.2, 1.2, .02, pick([0xffc477, 0xffb35c, 0xd8c7a8])); hip(-4.8, 4.8, -4.5, 4.5, 6, .5); });
zone = 'out';
