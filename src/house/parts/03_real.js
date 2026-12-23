// ---------- rooms rebuilt from Sam's own Christmas photos and clips taken in the house, 2021 to 2025 ----------
zone = 'main';
// vaulted ceiling: slopes up from the north, back and front walls to a flat strip
const VS = .36, VR = 1, VI = VR / VS, VX0 = .08, VX1 = 4.96, VZ0 = -17.74, VZ1 = -8.04;
const ceilY = (x, z) => C + Math.max(0, Math.min(VS * (x - VX0), VS * (z - VZ0), VS * (VZ1 - z), VR));
{ const quad = (mat, c, ps) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].slice(0, ps.length === 4 ? 6 : 3).flatMap(i => ps[i]), 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); put(mat, g, c); };
  const p = (x, z) => [x, ceilY(x, z), z], c = 0xf1eee7;
  const face = ps => { quad('popcorn', c, ps); }; // wound to face down
  face([p(VX0, VZ1), p(VX0, VZ0), p(VX0 + VI, VZ0 + VI), p(VX0 + VI, VZ1 - VI)]);
  face([p(VX0, VZ0), p(VX1, VZ0), p(VX1, VZ0 + VI), p(VX0 + VI, VZ0 + VI)]);
  face([p(VX1, VZ1), p(VX0, VZ1), p(VX0 + VI, VZ1 - VI), p(VX1, VZ1 - VI)]);
  face([p(VX0 + VI, VZ1 - VI), p(VX0 + VI, VZ0 + VI), p(VX1, VZ0 + VI), p(VX1, VZ1 - VI)]);
  quad('wall', 0xdcd6c9, [[4.94, C + .02, VZ0], [4.94, C + .02, VZ1], [4.94, C + VR + .02, VZ1 - VI], [4.94, C + VR + .02, VZ0 + VI]].reverse());
  quad('wall', 0xdcd6c9, [[4.94, C + .02, VZ0], [4.94, C + .02, VZ1], [4.94, C + VR + .02, VZ1 - VI], [4.94, C + VR + .02, VZ0 + VI]]); }
bx('wall', 4.94, 4.985, C - .005, C + .035, VZ0 + .06, VZ1 - .06, 0xdcd6c9);
const WHITEW = 0xf4f1ea, DARKW = 0x4d3f38;
function trailing(n = 9, L = .7) { lathe('gloss', 0, 0, 0, [[0, 0], [.08, 0], [.11, .14], [.1, .15]], 0xe9e4da); const leaf = (x, y, z, s, a) => put('paint', T4(new THREE.SphereGeometry(.036 * s, 7, 5).scale(.8, 1.2, .16), x, y, z, rr(-.6, .6), a, rr(-.5, .5)), pick([0x3f7a3a, 0x5b9446, 0x2f6334])); for (let i = 0; i < 22; i++) { const a = i * 2.4, r = rr(.04, .19); leaf(Math.sin(a) * r, .17 + rr(0, .14), Math.cos(a) * r, 1.1, a); } for (let i = 0; i < n; i++) { const a = -.9 + i / (n - 1) * 1.8, l = L * rr(.35, 1); for (let t = .05; t < l; t += .065) leaf(Math.sin(a) * .2 + rr(-.02, .02), .12 - t, .15 + Math.cos(a) * .03 + rr(-.01, .02), .85, a); } }
function trackLight(x, z, ry) { at(x, ceilY(x, z) - .03, z, ry, () => { cyl('steel', 0, -.01, 0, .05, .05, .03); rod('steel', [-.3, -.04, 0], [.3, -.04, 0], .012); for (const k of [-.27, 0, .27]) { rod('steel', [k, -.04, 0], [k, -.11, .02], .007); put('steel', T4(new THREE.CylinderGeometry(.03, .045, .1, 16), k, -.15, .03, -.35), WHITE); ball('glow', k, -.2, .048, .03, 0xfff0d8); } }); }

// --- living room: grey sectional on the north wall, teal rug, white round table, TV across from it
at(2.3, F, -10.7, 0, () => rug(2.5, 3.2, 0x2c7480, 0x35828d));
at(.66, F, -10.85, PI / 2, () => { sofa(2.5, 0x5c544d, []); soft('fabric', .78, .12, .82, .86, .3, .85, 0x5c544d, .08); soft('fabric', .78, .4, .8, .82, .1, .85, 0x5c544d, .05); foot(.78, .85, .86, .85, .5);
  put('fabric', T4(new RoundedBoxGeometry(.42, .42, .14, 3, .06), -.8, .76, 0, -.25), 0xd9d2c4); put('knit', T4(new RoundedBoxGeometry(.4, .4, .14, 3, .06), .45, .76, -.02, -.25), 0x6fa3ab); });
for (const [z, s, c, k] of [[-10.35, .58, 0xf2efe8, 6], [-11.15, .74, 0x7fa0a6, 8]]) at(.115, F + 1.75, z, PI / 2, () => { // carved wood wall panels
  box('paint', 0, -s / 2, 0, s, s, .018, new THREE.Color(c).multiplyScalar(.72).getHex()); for (const q of [-1, 1]) { box('paint', q * (s / 2 - .02), -s / 2, .012, .04, s, .03, c); box('paint', 0, q * (s / 2 - .02) - .02, .012, s, .04, .03, c); }
  for (let i = 0; i < k; i++) { const a = i / k * 2 * PI; put('paint', new THREE.SphereGeometry(s * .12, 12, 6).scale(.42, 1, .12).translate(0, s * .16, 0).rotateZ(a).translate(0, 0, .016), c); put('paint', new THREE.TorusGeometry(s * .1, s * .012, 6, 16).translate(0, s * .34, 0).rotateZ(a + PI / k).translate(0, 0, .016), c); } put('paint', new THREE.TorusGeometry(s * .3, s * .012, 6, 40).translate(0, 0, .016), c); });
at(2.2, F, -10.75, 0, () => { cyl('paint', 0, .43, 0, .46, .46, .035, WHITEW, 44); for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; rod('paint', [Math.sin(a) * .3, .43, Math.cos(a) * .3], [Math.sin(a) * .42, 0, Math.cos(a) * .42], .022, WHITEW); } foot(0, 0, .8, .8, .45); });
at(.4, F, -9.48, 0, () => lampF()); lamp(.55, F + 1.45, -9.5, 0xffc98f, 5, 5);
at(.27, F, -8.95, PI / 2, () => { const w = .74, h = 2; for (const s of [-1, 1]) box('paint', s * w / 2, 0, 0, .03, h, .3, WHITEW); box('paint', 0, 0, -.14, w, h, .015, WHITEW); for (let i = 0; i < 6; i++) { box('paint', 0, i * (h - .03) / 5, 0, w, .03, .3, WHITEW); if (i < 5) at(-w / 2 + .05, .03 + i * (h - .03) / 5, 0, 0, () => { if (i % 2) books(.4, .26); else { box('walnut', .16, 0, -.05, .2, .26, .02, 0x2a211a); box('paint', .16, .025, -.038, .15, .21, .004, 0xd9cdb8); ball('gloss', .5, .08, 0, .08, 0xe9e4da); } }); } foot(0, 0, w, .32, 2); });
at(1.35, F, -7.5, PI, () => curtains(1.75, 2.42, 0xf3efe6));
at(4.68, F, -10.95, -PI / 2, () => { box('paint', 0, .06, 0, 1.6, .5, .42, WHITEW); for (const x of [-.53, 0, .53]) { box('paint', x, .1, .213, .5, .42, .015, 0xfbf9f4); box('paint', x, .16, .222, .38, .3, .008, 0xe9e5dc); ball('steel', x + .2, .32, .235, .012); } box('iron', 0, .56, 0, .5, .02, .22); box('iron', 0, .58, -.02, .1, .1, .04); box('iron', 0, .64, 0, 1.45, .84, .045, 0x0a0a0b); flat(tvC, 0, 1.06, .026, 1.4, .79, 0, { lit: 1.35 }); foot(0, 0, 1.6, .45, 1.5); }); lamp(4.3, F + 1.1, -10.95, 0x8f9dff, 2, 3.5);
at(4.84, F + 1.42, -9.6, -PI / 2, () => box('espresso', 0, 0, 0, .95, .05, .22, 0x6a5a50)); // dark shelf by the door
for (const z of [-9.6, -11.9]) { potlight(3.7, ceilY(3.7, z), z); }
lamp(2.5, C - .15, -10.1, 0xffd2a0, 15, 9, { key: 'living' }); lamp(4.2, C - .35, -8.6, 0xffd2a0, 5, 5);

for (const x of [.06, 2.84]) bx('wall', x, x + .08, F, C, -8.075, -7.93, 0xdcd6c9);
// --- wall between living and kitchen, with the corner pantry
const KW = 0xdcd6c9, KZ = -13.2;
bx('wall', .1, 2.42, F, C, KZ - .1, KZ, KW); solid(.1, 2.42, KZ - .1, KZ, F, C); bx('paint', .1, 2.42, F, F + .11, KZ, KZ + .014, TRIM);
{ // diagonal pantry front, frosted glass door in a wood frame
  const a = [.1, -14.72], b = [1.42, KZ - .1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
  at((a[0] + b[0]) / 2, F, (a[1] + b[1]) / 2, ry + PI, () => { const W = .8, Hh = 2.08, s = (L - W) / 2; for (const k of [-1, 1]) box('wall', k * (W / 2 + s / 2), 0, 0, s, H, .1, KW); box('wall', 0, Hh, 0, W, H - Hh, .1, KW);
    for (const k of [-1, 1]) box('espresso', k * (W / 2 + .03), 0, .055, .08, Hh + .06, .025); box('espresso', 0, Hh, .055, W + .14, .08, .025);
    for (const k of [-1, 1]) box('pine', k * (W / 2 - .06), .01, .01, .11, Hh - .02, .04, 0xb5a79f); box('pine', 0, .01, .01, W - .2, .2, .04, 0xb5a79f); box('pine', 0, Hh - .13, .01, W - .2, .12, .04, 0xb5a79f); box('gloss', 0, .2, .01, W - .22, Hh - .33, .016, 0xb9cdd2); ball('steel', W / 2 - .06, 1, .06, .028); });
  for (let i = 0; i <= 10; i++) { const x = a[0] + (b[0] - a[0]) * i / 10, z = a[1] + (b[1] - a[1]) * i / 10; solid(x - .08, x + .08, z - .08, z + .08, F, C); }
  { const s = new THREE.Shape(); s.moveTo(.1, 14.76); s.lineTo(.1, -KZ); s.lineTo(1.46, -KZ); s.closePath(); put('paint', new THREE.ShapeGeometry(s).rotateX(-PI / 2).translate(0, C + .002, 0), KW); } bx('paint', .1, 2.42, C, C + .015, KZ - .1, KZ, KW); }
at(1.88, F, KZ - .46, PI, () => { box('steel', 0, .02, 0, .84, 1.74, .68, 0xffffff); box('iron', 0, .62, .345, .84, .012, .01); box('iron', 0, .62, .345, .01, 1.14, .01); for (const x of [-.045, .045]) rod('steel', [x, .8, .39], [x, 1.6, .39], .012); rod('steel', [-.32, .54, .39], [.32, .54, .39], .012); cab(.9, .42, .62, 1.8, 2); for (const x of [-.47]) box('espresso', x, 0, 0, .035, 2.22, .72); foot(0, 0, .98, .74, 2);
  for (let i = 0; i < 9; i++) box('matte', -.4896, .75 + (i % 5) * .22, -.18 + Math.floor(i / 5) * .24, -.0 + .004, .075, .055, pick([0xe7dfd0, 0xb3202a, 0x35606e, 0xf4f1ea])); });
// --- range wall (north), running to the back corner
at(.1, F, -14.8, PI / 2, () => { const D = .31, q = (x, fn) => at(x, 0, D, 0, fn), u = (x, fn) => at(x, 0, .17, 0, fn);
  q(.35, () => cab(.66, .87, .6, 0, 1, 1)); q(1.88, () => cab(.82, .87, .6, 0, 2, 1)); q(2.6, () => box('espresso', 0, 0, 0, .64, .87, .6));
  q(1.08, () => { box('gloss', 0, 0, 0, .76, .9, .62, 0xf3f2ee); box('iron', 0, .24, .315, .56, .36, .012, 0x15151a); rod('steel', [-.3, .7, .36], [.3, .7, .36], .013); box('iron', 0, .9, 0, .74, .012, .58, 0x101013); for (const x of [-.18, .18]) for (const z of [-.13, .15]) torus('iron', x, .915, z, x < 0 ? .09 : .07, .006, 0x55555a, PI / 2); box('gloss', 0, .9, -.28, .76, .17, .05, 0xf3f2ee); box('iron', 0, .95, -.253, .3, .08, .004, 0x101013); });
  q(1.08, () => { box('steel', 0, 1.36, -.1, .76, .42, .4); box('iron', -.09, 1.41, .103, .5, .32, .01, 0x0d0d10); box('iron', .27, 1.41, .103, .17, .32, .01, 0x1a1a1e); rod('steel', [.165, 1.43, .13], [.165, 1.7, .13], .01); });
  for (const [x, w] of [[.35, .68], [2.2, 1.44]]) box('granite', x, .87, D, w, .04, .65, 0x4a4742);
  for (const [x, w] of [[.35, .68], [2.2, 1.44]]) box('granite', x, .91, .01, w, .1, .02, 0x4a4742);
  u(.35, () => cab(.66, .8, .33, 1.4, 2)); u(1.08, () => cab(.76, .39, .33, 1.81, 2)); u(1.88, () => cab(.8, .8, .33, 1.4, 2)); u(2.6, () => cab(.62, .8, .33, 1.4, 1)); box('espresso', 1.46, 2.2, .19, 2.96, .06, .4);
  at(.2, .91, .2, 0, () => { cyl('steel', 0, 0, 0, .06, .07, .15); for (let i = 0; i < 7; i++) rod(i % 2 ? 'steel' : 'pine', [0, .1, 0], [rr(-.07, .07), .3, rr(-.05, .05)], .008); }); at(.45, .91, .2, 0, () => { cyl('gloss', 0, 0, 0, .05, .05, .2, 0xf4f4f2); cyl('gloss', 0, .05, 0, .052, .052, .08, 0x2a5aa0); }); at(1.75, .91, .2, 0, () => { box('steel', 0, 0, 0, .3, .2, .18); });
  at(1.55, 2.26, .2, 0, () => trailing(7, .35)); at(2.4, 2.26, .22, 0, () => trailing(9, .55)); foot(1.46, D, 2.92, .64, 1); });
// --- sink wall (back): window, dishwasher, end cabinet with the plant, round mirror, patio door
at(0, F, -17.72, 0, () => { const D = .31; at(1.3, 0, D, 0, () => cab(1.02, .87, .6, 0, 2)); at(2.13, 0, D, 0, () => { box('steel', 0, .1, 0, .6, .77, .6); box('iron', 0, .76, .303, .58, .08, .008, 0x141417); rod('steel', [-.24, .71, .34], [.24, .71, .34], .012); box('iron', 0, 0, -.03, .6, .1, .54, 0x141417); }); at(2.63, 0, D, 0, () => cab(.36, .87, .6, 0, 1, 1));
  box('granite', 1.78, .87, D, 2.12, .04, .65, 0x4a4742); box('granite', 1.78, .91, .01, 2.12, .1, .02, 0x4a4742); box('steel', 1.3, .905, D + .02, .76, .012, .42, 0x8f9498); box('steel', 1.3, .912, D + .02, .02, .008, .42); at(1.3, .91, .11, 0, () => faucet(.32));
  at(2.5, 0, .17, 0, () => cab(.62, .8, .33, 1.4, 2)); box('espresso', 2.5, 2.2, .19, .68, .06, .4); at(2.52, 2.26, .24, 0, () => trailing(9, .75));
  [[2.15, .3, 0x2a4a2c], [2.24, .31, 0x5a1a20], [2.33, .28, 0x2a1c12], [2.41, .33, 0xc9b27a], [2.2, .27, 0x1d2a3a]].forEach(([x, h, c], i) => lathe('gloss', x, .91, .2 + (i > 3 ? .12 : 0), [[0, 0], [.035, 0], [.037, h * .6], [.014, h * .75], [.014, h]], c, 14)); lathe('gloss', 2.66, .91, .34, [[0, 0], [.06, 0], [.12, .09], [.115, .09], [.05, .01]], 0xf6f4ee);
  for (const [x, s] of [[.62, 1], [.85, .8], [1.75, .9], [1.92, 1.1]]) at(x, .97, -.0, 0, () => { for (let i = 0; i < 12; i++) { const a = i * 2.4; put('paint', T4(new THREE.SphereGeometry(.06 * s, 7, 5).scale(.7, 1.5, .14), Math.sin(a) * .06, .15 * s + rr(0, .1), .06 + Math.cos(a) * .03, rr(-.4, .4), a), pick([0x3f7a3a, 0x5b9446])); } cyl('gloss', 0, .0, .06, .035, .05, .09, pick([0xe9e4da, 0xb7663f])); });
  for (let i = 0; i < 9; i++) box('paint', 1.3, 2.24 - i * .035, .03, 1.46, .004, .03, 0xfbfaf6); box('paint', 1.3, 2.26, .03, 1.48, .05, .05, 0xfbfaf6);
  at(3.06, 1.5, .02, 0, () => { put('mirror', new THREE.CircleGeometry(.17, 40), WHITE); torus('iron', 0, 0, .005, .175, .012); rod('leather', [-.12, .13, .01], [0, .3, .01], .008, 0x8a6a48); rod('leather', [.12, .13, .01], [0, .3, .01], .008, 0x8a6a48); ball('iron', 0, .3, .01, .014); }); box('paint', 3.24, 1.1, .006, .08, .12, .01, 0xffffff);
  foot(1.78, D, 2.12, .64, 1); });
// island: white base, light wood top
at(1.75, F, -15.85, PI / 2, () => { box('paint', 0, .06, 0, 1.1, .8, .5, WHITEW); for (const x of [-.27, .27]) { box('paint', x, .1, .253, .5, .52, .012, 0xfbf9f4); box('paint', x, .66, .253, .5, .16, .012, 0xfbf9f4); ball('steel', x, .74, .27, .013); } soft('pine', 0, .87, 0, 1.25, .045, .64, 0xdfe0e6, .012); foot(0, 0, 1.2, .6, 1); });
trackLight(1.5, -14.9, .4); trackLight(1.9, -16.75, .2); lamp(1.9, C - .35, -15.6, 0xffe2c0, 15, 8);
// --- dining: dark table with a glass inset
at(3.72, F, -15.15, PI / 2, () => { soft('walnut', 0, .7, 0, 1.9, .05, 1, 0x5b4a48, .012); box('walnut', 0, .6, 0, 1.7, .1, .82, 0x5b4a48); for (const x of [-.87, .87]) for (const z of [-.42, .42]) box('walnut', x, 0, z, .09, .7, .09, 0x5b4a48); box('gloss', 0, .7502, 0, .62, .003, .5, 0x9db0a8);
  for (const [x, z, r] of [[-.5, .6, PI], [.35, .6, PI], [-.5, -.6, 0], [.35, -.6, 0], [1.1, 0, -PI / 2]]) at(x, 0, z, r, () => { soft('walnut', 0, .43, 0, .43, .04, .42, 0x5b4a48, .015); for (const a of [-.18, .18]) { box('walnut', a, 0, -.19, .035, .98, .035, 0x5b4a48); box('walnut', a, 0, .18, .035, .43, .035, 0x5b4a48); } for (const y of [.6, .73, .86]) box('walnut', 0, y, -.19, .36, .07, .02, 0x5b4a48); });
  foot(.02, 0, 2.05, 1.4, .9); });
for (const z of [-15.3, -9.0]) at(3.7, ceilY(3.7, z), z, 0, () => { cyl('steel', 0, -.04, 0, .1, .1, .04); put('frost', new THREE.SphereGeometry(.22, 28, 12, 0, 2 * PI, PI / 2, PI / 2).scale(1, .5, 1).translate(0, -.05, 0), 0xfff4e2); put('glow', new THREE.CylinderGeometry(.17, .17, .01, 24).translate(0, -.07, 0), 0xffe2b8); });
lamp(3.7, C - .2, -15.2, 0xffd9ae, 11, 8);
at(4.925, F + 1.62, -15.6, -PI / 2, () => picture(1.15, .72, prairie(['#1f3a66', '#7d86b5', '#f2b483', '#ffe2a8'], ['#d9a441', '#7a4f1e'])));

// --- basement games room: air hockey table and the white cabinet wall
zone = 'base';
at(8.5, B, -15.35, 0, () => { box('iron', 0, .6, 0, 2.3, .24, 1.2, 0x141416); for (const x of [-.95, .95]) for (const z of [-.45, .45]) box('iron', x, 0, z, .12, .6, .12, 0x141416); for (const s of [-1, 1]) { box('iron', 0, .84, s * .59, 2.3, .05, .04, 0x141416); box('iron', s * 1.13, .84, 0, .04, .05, 1.2, 0x141416); }
  flat(cv(1536, 780, (g, w, h) => { g.fillStyle = '#f3f1ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#b9b6ae'; for (let x = 24; x < w; x += 32) for (let y = 20; y < h; y += 32) g.fillRect(x, y, 3, 3); const ln = (x, c, d) => { g.strokeStyle = c; g.lineWidth = 7; g.setLineDash(d || []); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); g.setLineDash([]); }; ln(w / 2, '#c9202c'); ln(w * .34, '#2456a8', [26, 8]); ln(w * .66, '#2456a8', [26, 8]); for (const [x, r] of [[w / 2, 120], [0, 170], [w, 170]]) { g.fillStyle = '#f3f1ea'; g.strokeStyle = '#c9202c'; g.lineWidth = 9; g.beginPath(); g.arc(x, h / 2, r, 0, 7); g.fill(); g.stroke(); } g.fillStyle = '#2456a8'; g.textAlign = 'center'; g.font = '800 58px Arial'; g.fillText('HOCKEY', w / 2, h / 2 - 18); g.save(); g.translate(w / 2, h / 2 + 18); g.rotate(PI); g.fillText('HOCKEY', 0, 0); g.restore(); g.fillStyle = '#c9202c'; g.beginPath(); g.arc(w / 2, h / 2, 8, 0, 7); g.fill(); }), 0, .8425, 0, 2.22, 1.14, 0, { rx: -PI / 2 });
  for (const [x, z] of [[-.7, .2], [.3, .32]]) { cyl('gloss', x, .843, z, .055, .05, .018, 0xd8262c); cyl('gloss', x, .86, z, .018, .022, .045, 0xd8262c); } cyl('gloss', .1, .843, -.2, .035, .035, .008, 0xd8262c); for (const [x, z, a] of [[.42, .22, .3], [-.25, -.3, 1.1]]) at(x, .853, z, a, () => { put('matte', T4(new THREE.CylinderGeometry(.009, .009, .07, 8), 0, 0, 0, 0, 0, PI / 2), 0x2456c8); put('matte', T4(new THREE.CylinderGeometry(.01, .01, .02, 8), .045, 0, 0, 0, 0, PI / 2), 0xf07a1c); });
  at(.85, .845, -.36, 0, () => { box('gloss', 0, 0, 0, .5, .08, .12, 0x17171a); box('glow', -.17, .03, .062, .05, .03, .003, new THREE.Color(1.6, .1, .08)); for (let i = 0; i < 4; i++) { box('gloss', -.18 + i * .12, .08, 0, .014, .08, .014, 0xd8262c); box('gloss', -.18 + i * .12, .15, 0, .075, .11, .016, 0xb3202a); put('matte', T4(new THREE.TorusGeometry(.022, .004, 6, 18), -.18 + i * .12, .205, .01), 0x111111); } }); foot(0, 0, 2.3, 1.2, 1); });
at(10.8, B, -17.65, 0, () => { box('paint', 0, 0, .24, 1.9, .5, .48, 0xf6f4ef); box('paint', 0, .5, .24, 1.94, .03, .5, 0xf6f4ef); box('paint', -.12, .53, .2, 1.62, 1.55, .4, 0xf6f4ef); for (let i = 0; i < 4; i++) { const x = -.725 + i * .405; box('paint', x, .56, .402, .39, 1.49, .014, 0xfbfaf6); box('paint', x, .64, .41, .27, 1.33, .008, 0xeeebe4); ball('iron', x + (i % 2 ? -.15 : .15), 1.22, .425, .014); } for (let i = 0; i < 4; i++) { box('paint', -.71 + i * .473, .04, .482, .45, .42, .012, 0xfbfaf6); box('paint', -.71 + i * .473, .1, .489, .33, .3, .006, 0xeeebe4); }
  for (const [x, w, c] of [[-.7, .3, 0x8a1f24], [-.35, .28, 0x222226], [.05, .36, 0xb3202a], [.42, .25, 0x5a2420]]) box('matte', x, 2.08, .2, w, .09, .28, c); foot(0, .25, 1.94, .5, 2); });
at(9.62, B, -17.4, 0, () => { for (let i = 0; i < 5; i++) { box('paint', 0, .02 + i * .2, 0, .36, .185, .36, 0xf4f4f6); box('gloss', 0, .04 + i * .2, .183, .3, .13, .006, pick([0xcfe0ea, 0xe3d8e8, 0xd8e8d8])); } box('matte', 0, 1.02, 0, .34, .07, .26, 0xb3202a); foot(0, 0, .36, .36, 1); });
zone = 'main';
// the porch and garage roofs run through the attic: hide any roof surface below the vaulted ceiling
for (const k of ['shingle', 'snow']) M[k].onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoof;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoof = position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoof;').replace('void main() {', `void main() {
    if (vRoof.y > 3. && vRoof.x > ${VX0} && vRoof.x < ${VX1} && vRoof.z > ${VZ0} && vRoof.z < ${VZ1} && vRoof.y < ${C.toFixed(3)} + .03 + min(${VS} * min(vRoof.x - ${VX0}, min(vRoof.z + ${-VZ0}, ${VZ1} - vRoof.z)), 1.)) discard;`);
};
