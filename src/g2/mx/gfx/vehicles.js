// createVehicle(type, opts): see docs/CONTRACT.md. Extra opts: lod 0|1, season 'winter'|'summer'. setVehicleSeason(season) sets the global grime.
import * as THREE from 'three/webgpu';
import {Bin} from './vehicles-geo.js';
import {wheel} from './vehicles-parts.js';
import {miscMat, glassMat, paintMat, livery, atlas, uSeason, uGrime} from './vehicles-mat.js';
import {CARS, WH, SEAT, EXH} from './vehicles-specs.js';
import {BIKES} from './vehicles-bikes.js';

export const VEHICLE_TYPES = ['rally', 'muscle', 'truck', 'super', 'beater', 'sled', 'moto', 'snowcat', 'ambulance'];
const DEF = {rally: {color: 0x0a2a8c, color2: 0xdc3c04, number: 306}, muscle: {color: 0xb3260a, color2: 0x0c0c0e, number: 70}, truck: {color: 0x101216, color2: 0xd9480f, number: 11}, super: {color: 0x7cc810, color2: 0x0c0d10, number: 8}, beater: {color: 0x7b8a8c, color2: 0x503020, number: 13}, sled: {color: 0x0c0d10, color2: 0x18a558, number: 27}, moto: {color: 0xe04808, color2: 0x101216, number: 199}, snowcat: {color: 0xc01a10, color2: 0x101216, number: 4}, ambulance: {color: 0xf0f1ee, color2: 0xc21d17, number: 306}};
const FIN = {rally: {metal: .35, rough: .40}, muscle: {metal: .55, rough: .36, flake: .13}, truck: {metal: .4, rough: .42}, super: {metal: .6, rough: .30, flake: .13}, beater: {metal: .1, rough: .62, coat: .35, ccr: .35, flake: 0, rust: true}, sled: {metal: .2, rough: .42}, moto: {metal: 0, rough: .42, coat: .7, ccr: .16, flake: 0}, snowcat: {metal: .1, rough: .45, flake: .04}, ambulance: {metal: 0, rough: .45, flake: 0}};
const geoCache = new Map();
function geos(type, lod) {
  const k = type + lod; if (geoCache.has(k)) return geoCache.get(k); atlas(); const B = new Bin(), r = {};
  if (CARS[type]) { r.dims = CARS[type](B, lod); const w = WH[type]; r.wh = (Array.isArray(w) ? w : [w, w]).map(q => { const g = wheel({...q, R: q.r || q.R, lod}), m = a => { if (!a) return null; const c = a.clone(); c.scale(-1, 1, 1); const i = c.index.array; for (let t = 0; t < i.length; t += 3) { const s = i[t]; i[t] = i[t + 1]; i[t + 1] = s; } const n = c.attributes.normal, o = a.attributes.normal; for (let v = 0; v < n.count; v++) n.setXYZ(v, -o.getX(v), o.getY(v), o.getZ(v)); return c; }; return {L: g, R: {spin: m(g.spin), hub: m(g.hub)}, q}; }); }
  else Object.assign(r, BIKES[type](B, lod));
  r.paint = B.geo('paint'); r.misc = B.geo('misc'); r.glass = B.geo('glass'); r.build = r; geoCache.set(k, r); return r;
}
export function setVehicleSeason(s) { uSeason.value = s === 'summer' ? 1 : 0; }
export {uGrime as vehicleGrime};
const mesh = (g, m, vs, parent, cast = true) => { if (!g) return null; const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; o.userData.vs = vs; parent.add(o); return o; };

export function createVehicle(type, opts = {}) {
  if (!DEF[type]) type = 'rally'; const o = {...DEF[type]}; for (const k in opts) if (opts[k] !== undefined && opts[k] !== null) o[k] = opts[k]; const lod = o.lod ? 1 : 0; if (o.season) setVehicleSeason(o.season);
  const g = geos(type, lod), D = {...g.dims}, group = new THREE.Group(), body = new THREE.Group(), vs = {head: 1, tail: .35}, mm = miscMat(); group.add(body); group.name = 'vehicle-' + type;
  const lv = livery(type, o, D), pm = paintMat({map: lv.tex, L: lv.L, base: o.color, finish: {...FIN[type], ...(o.finish || {})}});
  mesh(g.paint, pm, vs, body); mesh(g.misc, mm, vs, body); const gl = mesh(g.glass, glassMat(), vs, body, false); if (gl) gl.renderOrder = 2;
  const wheels = [], spins = [], ex = {};
  if (g.wh) g.wh.forEach((w, a) => { for (const s of [1, -1]) { const q = w.q, node = new THREE.Group(), z = q.axles[a], G = s > 0 ? w.L : w.R; node.position.set(s * q.x, q.R, z); const sp = mesh(G.spin, mm, vs, node); mesh(G.hub, mm, vs, node); group.add(node); spins.push(sp); wheels.push({node, steer: a === 0 && !q.noSteer, front: a === 0, x: s * q.x, y: q.R, z, r: q.R, spinNode: sp}); } });
  else g.rig({group, body, vs, mesh, mm, pm, glassMat, wheels, spins, ex, D, lod, g});
  const st = {steer: 0, bars: 0, lean: 0, lights: true, brake: 0}, seat = new THREE.Object3D(), sp = SEAT[type] || g.seat || [0, .6, 0]; seat.position.set(...sp); body.add(seat);
  const set = s => {
    if (s.steer !== undefined) { st.steer = s.steer; for (const w of wheels) if (w.steer) w.node.rotation.y = s.steer; }
    if (s.spin !== undefined) for (const m of spins) if (m) m.rotation.x = s.spin;
    if (s.susp) for (let i = 0; i < wheels.length; i++) if (s.susp[i] !== undefined) { const n = wheels[i].node; n.userData.y0 ??= n.position.y; n.position.y = n.userData.y0 + s.susp[i]; }
    if (s.lights !== undefined) st.lights = s.lights; if (s.brake !== undefined) st.brake = +s.brake; if (s.lights !== undefined || s.brake !== undefined) { vs.head = st.lights === true ? 1 : +st.lights; vs.tail = (st.lights ? .35 : .04) + st.brake * 1.3; }
    if (s.lean !== undefined) body.rotation.z = s.lean; ex.set?.(s, st);
  };
  return {group, body, wheels, dims: D, set, seat, exhaust: (EXH[type] || g.exhaust || [[0, .3, -D.len / 2]]).map(p => new THREE.Vector3(...p)), type, lod, paint: pm, dispose() { group.removeFromParent(); lv.tex.dispose(); pm.dispose(); }};
}
