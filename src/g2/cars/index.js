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
const raw = b => { const o = b.m.misc; return {P: o.P, N: o.N, I: o.I, U: o.U, C: o.C, B: o.B}; };
export function makeCar(type, lod) {
  const B = new G.Bin(), D = BUILD[type](B, lod), out = {D, parts: {}}, tr = i => (i ? D.trackR || D.track : D.track) / 2, one = !!D.bins, man = D.man, bins = D.bins, W = D.wheels || [D, D].map((d, i) => ({...d, ...(i ? d.rearW : null)})); delete D.bins; delete D.man; delete D.wheels;
  if (lod) (one ? bins : W).forEach((w, i) => { const M = raw(one ? w : P.wheel(w, lod).spin), z = (i ? -.5 : .5) * D.wb, y = one ? D.R : w.R; B.wh = D.sled ? 0 : i ? -1 : 1; for (const s of D.two ? [0] : [1, -1]) B.add('misc', G.at(s < 0 ? G.mir(M) : M, s * tr(i), y, z)); B.wh = 0; });
  else { const both = b => b.m.misc ? [b.pack('misc'), new G.Bin().add('misc', G.mir(raw(b))).pack('misc')] : null; out.wheels = one ? bins.map(b => ({spin: D.two ? [b.pack('misc')] : both(b)})) : W.map(w => { const {spin, hub} = P.wheel(w, 0); return {spin: both(spin), hub: both(hub)}; }); }
  if (man) out.driver = man.pack('misc'); else if (!lod) { const R = new G.Bin(), s = D.seat; P.driver(R, {x: s[0], y: s[1], z: s[2]}, D.coat, D.hat, D.ds); out.driver = R.pack('misc'); }
  for (const k in B.m) out.parts[k] = B.pack(k); return out;
}
