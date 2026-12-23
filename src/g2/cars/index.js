// Which builder makes which vehicle, and the packed geometry of each version. lod 0 up close, 1 simple, 2 far.
import * as G from './geo.js';
import * as P from './parts.js';
import {sedan, hatch, suv, crossover} from './road.js';
import {pickup, lifted, monster, oldtruck} from './trucks.js';
import {minivan, van, ambulance, semi, bus} from './big.js';
import {police, policesuv, taxi, beater, bigsuv, offroad, muscle, sport, gt, tuner, superc, hotrod} from './fun.js';
const fancy = (B, l) => pickup(B, l, {fancy: true, cover: true});
export const BUILD = {pickup: (B, l) => pickup(B, l), sedan, hatch, suv, crossover, pickup2: fancy, oldtruck, lifted, monster, minivan, van, ambulance, semi, bus, police, policesuv, taxi, beater, bigsuv, offroad, muscle, sport, super: superc, gt, tuner, hotrod};
export function makeCar(type, lod) {
  const B = new G.Bin(), D = BUILD[type](B, lod), out = {D, parts: {}}; const W = D.wheels || [D, D].map((d, i) => ({...d, ...(i ? d.rearW : null)})), tr = i => (i ? D.trackR || D.track : D.track) / 2;
  if (lod) { W.forEach((w, i) => { const {spin} = P.wheel(w, lod), z = (i ? -.5 : .5) * D.wb, x = tr(i), Rw = w.R; B.wh = i ? -1 : 1; const o = spin.m.misc, M = {P: o.P, N: o.N, I: o.I, U: o.U, C: o.C, B: o.B}; for (const s of [1, -1]) B.add('misc', G.at(s > 0 ? M : G.mir(M), s * x, Rw, z)); B.wh = 0; }); }
  else { out.wheels = W.map(w => { const {spin, hub} = P.wheel(w, 0), side = b => { const o = b.m.misc; if (!o) return null; const M = {P: o.P, N: o.N, I: o.I, U: o.U, C: o.C, B: o.B}, r = new G.Bin().add('misc', G.mir(M)); return [b.pack('misc'), r.pack('misc')]; }; return {spin: side(spin), hub: side(hub)}; }); const R = new G.Bin(), s = D.seat; P.driver(R, {x: s[0], y: s[1], z: s[2]}, D.coat, D.hat, D.ds); out.driver = R.pack('misc'); }
  for (const k in B.m) out.parts[k] = B.pack(k); return out;
}
