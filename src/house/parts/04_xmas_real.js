// ---------- Christmas in the rooms rebuilt from the photos ----------
zone = 'main'; xm = 1;
at(1.0, F, -8.2, 0, () => { fir(2.15, .66, { n: 380, bulbs: 420, orn: 120, cols: [5, 5, 5, 0, 1] }); put('plaid', new THREE.CylinderGeometry(.28, .6, .09, 36).translate(0, .055, 0)); gifts(12, .72, -1.2, 1.9); solid(-.5, .5, -.5, .5, 0, 2); }); lamp(1.35, F + 1.2, -9.0, 0xffb066, 6, 5);
at(1.35, F + .85, -7.6, PI, () => { village(5); for (const x of [-.6, .75]) candle(x, .0, 0, .12, .03); });
at(4.84, F + 1.42, -9.6, -PI / 2, () => { garland([[-.44, .07, .03], [.44, .07, .03]], { r: .11, step: .045 }); [-.3, 0, .3].forEach((x, i) => stocking(x, -.02, .13, [0xb3202a, 0xe9e2d6, 0x17563a][i])); for (const x of [-.36, .36]) candle(x, .05, -.03, .16, .03); });
at(4.7, F + .56, -10.95, -PI / 2, () => { at(-.66, 0, .05, 0, () => nutcracker(.34, 0x17563a)); at(.66, 0, .05, 0, () => nutcracker(.34, 0xb3202a)); });
at(2.2, F + .465, -10.75, .4, () => { box('walnut', 0, 0, 0, .3, .02, .4, 0xd9a06a); cyl('gloss', 0, .02, -.08, .09, .1, .012, 0xffffff); for (let i = 0; i < 5; i++) cyl('matte', rr(-.05, .05), .032 + i * .009, -.08 + rr(-.05, .05), .03, .03, .009, 0xc78b4a, 12); cyl('gloss', .06, .02, .11, .032, .037, .12, 0xffffff); }); at(2.42, F + .465, -10.5, 0, () => { cyl('gloss', 0, 0, 0, .05, .06, .11, 0xe9e4da); for (let i = 0; i < 8; i++) ball('matte', Math.sin(i * 2.4) * .06, .15 + (i % 3) * .035, Math.cos(i * 2.4) * .06, .055, 0xf7f3ea, 1, .8, 1, 10); });
at(2.95, F + .02, -9.75, .4, () => { box('matte', 0, 0, 0, .42, .26, .3, 0xa9794c); bow(0, .27, .05, .1, 0x1d6b3a); });
at(1.35, F, -12.75, .2, () => { gift(0, 0, 0, .5, .3, .34, 'wrapA', RB[0]); gift(.45, 0, .05, .3, .2, .26, 'wrapB', RB[1], .3); });
garland([[.2, C + .06, KZ + .02], [1.3, C + .06, KZ + .02], [2.38, C + .06, KZ + .02]], { sag: .05, r: .15, step: .06 }); wreath(1.4, F + 1.7, KZ + .03, .32);
// kitchen
garland([[.33, F + 2.31, -15.0], [.33, F + 2.31, -17.4]], { r: .1, step: .07 });
at(.42, F + .91, -14.98, 0, () => { cyl('gloss', .05, 0, -.1, .06, .08, .11, 0xb3202a); for (let i = 0; i < 14; i++) { const a = i * 2.4; put('matte', T4(new THREE.SphereGeometry(.06, 8, 5).scale(.5, .1, 1), .05 + Math.sin(a) * .08, .19 + (i % 4) * .02, -.1 + Math.cos(a) * .08, .3, a), i < 8 ? 0xc4141f : 0x1f5a35); } });
// dining table set for the party game: red cloth, red cups, cards, chips, wine
at(3.72, F + .752, -15.15, PI / 2, () => { box('fabric', 0, .003, 0, 1.98, .006, 1.08, 0xb01223); for (const s of [-1, 1]) { box('fabric', 0, -.24, s * .54, 1.98, .245, .008, 0x9a0f1e); box('fabric', s * .99, -.24, 0, .008, .245, 1.08, 0x9a0f1e); }
  for (let i = 0; i < 6; i++) lathe('gloss', .72, .009, -.36 + i * .125 + (i > 2 ? .07 : 0), [[0, 0], [.03, 0], [.045, .115], [.047, .12], [.042, .118], [.028, .006]], 0xd63524, 18);
  for (const [x, z] of [[.5, -.05], [.45, .33], [-.55, -.3]]) lathe('glass', x, .009, z, [[.032, 0], [.005, .008], [.005, .08], [.038, .13], [.031, .2]], WHITE, 16); ball('gloss', .4, .03, -.2, .02, 0x9fb4ea);
  at(.05, .009, .02, .3, () => { box('gloss', 0, 0, 0, .075, .035, .11, 0x2b9fd0); box('gloss', 0, .035, 0, .07, .003, .105, 0xf0c23c); }); for (let i = 0; i < 9; i++) at(rr(-.55, .3), .009 + i * .0006, rr(-.3, .3), rr(0, 3), () => box('gloss', 0, 0, 0, .065, .0012, .1, pick([0xf7f4ec, 0x8fd0ea, 0xf2a24a])));
  for (let i = 0; i < 26; i++) cyl('gloss', (i % 2 ? -.6 : .3) + rr(-.12, .12), .009, rr(-.4, .4), .011, .011, .003, pick([0xf08a1c, 0x2f7fd0, 0xf0c23c]), 12); lathe('gloss', -.35, .009, .38, [[0, 0], [.032, 0], [.032, .13], [.013, .17], [.013, .235]], 0x4a260f, 16);
  for (const x of [-.18, -.05]) candle(x, .008, -.02 + x, .1, .028, 0xf3ead8); });
lamp(3.72, F + 1.2, -15.1, 0xffa850, 2, 3, { fire: 1 });
at(4.62, F, -17.42, 0, () => fir(1.5, .27, { n: 130, bulbs: 130, orn: 24, cols: [6, 5], star: 1 }));
xm = 0; zone = 'out';
