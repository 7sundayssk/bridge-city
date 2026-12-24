// Which builder makes which vehicle, and the packed geometry of each version. lod 0 up close, 1 simple, 2 far.
import * as G from './geo.js';
import * as P from './parts.js';
import {sedan, hatch, suv, crossover} from './road.js';
import {pickup, lifted, monster, oldtruck} from './trucks.js';
import {minivan, van, ambulance, semi, bus} from './big.js';
import {police, policesuv, taxi, beater, bigsuv, offroad, muscle, sport, gt, tuner, superc, hotrod} from './fun.js';
import {OPEN} from './open.js';
const fancy = (B, l) => pickup(B, l, {fancy: true, cover: true});
export const BUILD = {pickup: (B, l) => pickup(B, l), sedan, hatch, suv, crossover, pickup2: fancy, oldtruck, lifted, monster, minivan, van, ambulance, semi, bus, police, policesuv, taxi, beater, bigsuv, offroad, muscle, sport, super: superc, gt, tuner, hotrod, ...OPEN};
// where the rear plate sits (height, z, x), for the simple version
const PLATE = {pickup: [0.625, -3.035, 0], sedan: [0.775, -2.426, 0], hatch: [0.715, -2.092, 0], suv: [0.996, -2.446, 0], crossover: [0.92, -2.279, 0], pickup2: [0.625, -3.035, 0], oldtruck: [0.565, -2.822, 0], lifted: [0.885, -3.035, 0], monster: [1.545, -3.035, 0], minivan: [0.8, -2.61, 0], van: [0.86, -2.975, -0.4], ambulance: [0.72, -3.202, 0.55], semi: [0.82, -4.697, -0.35], bus: [0.6, -6.137, 0], police: [0.775, -2.426, 0], policesuv: [0.996, -2.446, 0], taxi: [0.775, -2.426, 0], beater: [0.74, -2.329, 0], bigsuv: [0.98, -2.822, 0], offroad: [0.7, -2.335, 0.52], muscle: [0.53, -2.417, 0], sport: [0.56, -2.244, 0], super: [0.375, -2.162, 0], gt: [0.6, -2.342, 0], tuner: [0.55, -2.226, 0], hotrod: [0.56, -1.84, 0], sportbike: [0.765, -0.965, 0], superbike: [0.765, -0.965, 0], cruiser: [0.585, -1.245, 0]};
const raw = b => { const o = b.m.misc; return {P: o.P, N: o.N, I: o.I, U: o.U, C: o.C, B: o.B}; };
export function makeCar(type, lod) {
  const B = new G.Bin(), D = BUILD[type](B, lod), out = {D, parts: {}}, tr = i => (i ? D.trackR || D.track : D.track) / 2, one = !!D.bins, man = D.man, bins = D.bins, W = D.wheels || [D, D].map((d, i) => ({...d, ...(i ? d.rearW : null)})); delete D.bins; delete D.man; delete D.wheels;
  if (lod) (one ? bins : W).forEach((w, i) => { const M = raw(one ? w : P.wheel(w, lod).spin), z = (i ? -.5 : .5) * D.wb, y = one ? D.R : w.R; B.wh = D.sled ? 0 : i ? -1 : 1; for (const s of D.two ? [0] : [1, -1]) B.add('misc', G.at(s < 0 ? G.mir(M) : M, s * tr(i), y, z)); B.wh = 0; });
  else { const both = b => b.m.misc ? [b.pack('misc'), new G.Bin().add('misc', G.mir(raw(b))).pack('misc')] : null; out.wheels = one ? bins.map(b => ({spin: D.two ? [b.pack('misc')] : both(b)})) : W.map(w => { const {spin, hub} = P.wheel(w, 0); return {spin: both(spin), hub: both(hub)}; }); }
  if (lod === 1 && PLATE[type]) { const [y, z, x] = PLATE[type]; B.add('misc', G.at(P.decal('plate', .305, .152), x, y, z, 0, Math.PI), [1, 1, 1, .5], [.4, 0, G.CH.plate, 0]); }
  if (man) out.driver = man.pack('misc'); else if (!lod) { const R = new G.Bin(), s = D.seat; P.driver(R, {x: s[0], y: s[1], z: s[2]}, D.coat, D.hat, D.ds); out.driver = R.pack('misc'); }
  for (const k in B.m) out.parts[k] = B.pack(k); return out;
}
