// ---------- being in the house: walking, sitting, coming and going ----------
const canvas = R.domElement, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const lerpA = (a, b, k) => a + ((b - a + PI * 3) % (2 * PI) - PI) * k, tmpC = new THREE.Color();
let active = false, lastT = 0, amb = 1, bob = 0, sitting = null, jv = [0, 0], drag = null, saved = null, leaveCb = null, slow = 0, frames = 0, t0 = 0, dt = 0;
const spd = { x: 0, z: 0 };
function size() { const w = innerWidth, h = innerHeight; R.setPixelRatio(dpr); R.setSize(w, h); cam.aspect = w / h; cam.fov = w < h ? 78 : 66; cam.updateProjectionMatrix(); }
addEventListener('resize', () => active && size());
const look = (dx, dy) => { me.yaw -= dx * .0034; me.pitch = Math.max(-1.35, Math.min(1.35, me.pitch - dy * .0034)); };
canvas.addEventListener('pointerdown', e => { if (!active) return; canvas.setPointerCapture(e.pointerId); drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; document.activeElement?.blur?.(); });
canvas.addEventListener('pointermove', e => { if (!active || !drag || drag.id !== e.pointerId) return; const k = e.pointerType === 'touch' ? 1.5 : 1; look((e.clientX - drag.x) * k, (e.clientY - drag.y) * k); drag.x = e.clientX; drag.y = e.clientY; });
for (const k of ['pointerup', 'pointercancel']) canvas.addEventListener(k, () => drag = null);
const typing = e => e.target?.closest?.('input,textarea,select,[contenteditable]');
addEventListener('keydown', e => { if (!active || e.metaKey || e.ctrlKey || e.altKey || typing(e)) return; const k = e.key.toLowerCase(); if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)) { keys[k] = 1; if (k !== 'shift') { e.preventDefault(); stand(); } } });
addEventListener('keyup', e => { delete keys[e.key.toLowerCase()]; }); addEventListener('blur', () => { for (const k in keys) delete keys[k]; });
const nearSeat = () => { let b = null, bd = 1.5; for (const s of SEATS) { const d = Math.hypot(s.x - me.x, s.z - me.z); if (d < bd && Math.abs(s.y - me.y) < .6 && !s.taken) { bd = d; b = s; } } return b; };
function sit(s = nearSeat()) { if (sitting || !s) return false; sitting = { s, x: me.x, y: me.y, z: me.z }; Object.assign(me, { x: s.x, z: s.z, gy: s.y, yaw: s.yaw, pitch: -.04 }); return true; }
function stand() { if (!sitting) return; Object.assign(me, { x: sitting.x, z: sitting.z, gy: sitting.y }); sitting = null; }
function place(x, y, z, yaw, pitch = -.03) { sitting = null; Object.assign(me, { x, y, z, yaw, pitch, gy: y }); spd.x = spd.z = 0; lastA = [99, 99, 99]; locate(); assign(true); }
const lights = { on: true };
function hourOf(h) { const k = h >= 8 && h < 17 ? 'day' : h >= 17 && h < 19.5 || h >= 6.5 && h < 8 ? 'dusk' : 'night'; if (k !== hour || !active) setHour(k); }
// the outside pieces stand in the city while nobody is home, and go back into this scene when you step in
const city = new THREE.Group(); city.name = 'hangout'; const shellParts = [groups.skin, groups.out];
const glows = []; let glowTree, glowPlain; { const cvs = cv(256, 200, g => { const k = g.createLinearGradient(0, 0, 0, 200); k.addColorStop(0, '#ffd9a0'); k.addColorStop(1, '#b9743a'); g.fillStyle = k; g.fillRect(0, 0, 256, 200); g.fillStyle = '#17381f'; g.beginPath(); g.moveTo(178, 18); g.lineTo(232, 200); g.lineTo(124, 200); g.fill(); for (let i = 0; i < 70; i++) { const t = rnd(); g.fillStyle = pick(['#ffdf8a', '#ff5a3c', '#58d26a', '#6aa8ff']); g.beginPath(); g.arc(178 + (rnd() - .5) * 100 * t, 24 + t * 170, 2.2, 0, 7); g.fill(); } g.fillStyle = 'rgba(240,225,200,.55)'; g.fillRect(0, 0, 34, 200); g.fillRect(222, 0, 34, 200); }), plainC = cv(8, 8, g => { g.fillStyle = '#d99a58'; g.fillRect(0, 0, 8, 8); });
  const tA = toTex(cvs), tB = toTex(plainC); glowTree = tA; glowPlain = tB; const pane = (t, x, y, z, w, h, ry) => { const m = new THREE.MeshBasicMaterial({ map: t }), q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); q.position.set(x, y, z); q.rotation.y = ry; glows.push(m); city.add(q); };
  pane(tA, 1.35, F + 1.58, -7.62, 1.75, 1.5, 0); pane(tB, 4.12, F + 1.06, -8.2, 1.42, 2.14, 0); pane(tB, 12, F + 1.55, -9.9, 1.45, 1.45, PI / 2); pane(tB, 1.3, F + 1.62, -17.6, 1.55, 1.4, PI); pane(tB, 3.89, F + 1.05, -17.6, .96, 2.1, PI); pane(tB, 10.2, F + 1.52, -17.6, 1.85, 1.5, PI); pane(tB, 6.3, F + 1.8, -17.6, .85, .85, PI); }
// the yard is modelled under snow; in summer the same ground is grass
const grass = scanned(GND.grass, { ground: true, size: M.snow.userData.size, bump: 1.3, rough: 1.8, envMapIntensity: .35, mul: [1.0, 1.0, .74] }), yardSnow = []; grass.maskNode = positionGeometry.z.greaterThan(8.6).and(positionGeometry.z.lessThan(19.8)).not(); // no ploughed banks on the road in summer
for (const g of [groups.yard, groups.far]) g?.traverse(o => { if (o.material === M.snow) yardSnow.push(o); });
function yard(winter) { for (const o of yardSnow) o.material = winter ? M.snow : grass; }
function toCity(winter) { glows[0].map = winter ? glowTree : glowPlain; glows[0].needsUpdate = true; for (const g of shellParts) { g.visible = true; city.add(g); g.traverse(o => { if (o.material === M.snow) o.visible = winter; }); } for (const d of doors) { d.t = 0; if (d.g) d.g.rotation.y = d.r0; } }
function toHouse() { for (const g of shellParts) { scene.add(g); g.traverse(o => { if (o.material === M.snow) o.visible = xmas; }); } }
function cityNight(n) { for (const m of glows) m.color.setScalar(.3 + n * 1.5); bulbMats.forEach((m, i) => m.color.set(BULB[i]).multiplyScalar(1.1 + n * 1.6)); M.shade.emissiveIntensity = .9; }
function enter(spot, h, onLeave) {
  saved = { pr: R.getPixelRatio(), exp: R.toneMappingExposure, tm: R.toneMapping, sh: R.shadowMap.enabled, au: R.shadowMap.autoUpdate, ac: R.autoClear }; R.toneMapping = THREE.ACESFilmicToneMapping; R.shadowMap.enabled = true; R.shadowMap.autoUpdate = true;
  toHouse(); hourOf(h); active = true; leaveCb = onLeave; lastT = performance.now(); amb = 1; slow = frames = 0; t0 = lastT; size(); setXmas(xmas); yard(xmas); place(...spot); }
function exit(winter) { active = false; stand(); drag = null; jv = [0, 0]; for (const k in keys) delete keys[k]; toCity(winter); R.setRenderTarget(null); R.setPixelRatio(saved.pr); R.setSize(innerWidth, innerHeight); R.toneMapping = saved.tm; R.toneMappingExposure = saved.exp; R.shadowMap.enabled = saved.sh; R.shadowMap.autoUpdate = saved.au; R.autoClear = saved.ac; }
function tick(now, fixed) {
  dt = fixed || Math.min(.05, (now - lastT) / 1000); lastT = now; const T = now / 1000;
  const f = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) - jv[1], s = (keys.d ? 1 : 0) - (keys.a ? 1 : 0) + jv[0], r = (keys.arrowright ? 1 : 0) - (keys.arrowleft ? 1 : 0);
  me.yaw -= r * dt * 1.9; if (sitting && Math.hypot(jv[0], jv[1]) > .4) stand();
  if (!sitting) { const V = keys.shift ? 4.6 : 2.5, l = Math.max(1, Math.hypot(f, s)), sn = Math.sin(me.yaw), cs = Math.cos(me.yaw), tx = (-sn * f + cs * s) / l * V, tz = (-cs * f - sn * s) / l * V, k = 1 - Math.exp(-dt * 11); spd.x += (tx - spd.x) * k; spd.z += (tz - spd.z) * k; const sp_ = Math.hypot(spd.x, spd.z); if (sp_ > .02) { if (!step(spd.x * dt, spd.z * dt)) step(spd.x * dt, 0) || step(0, spd.z * dt); bob += sp_ * dt * 3.4; } }
  me.y += ((me.gy ?? me.y) - me.y) * (1 - Math.exp(-dt * 13));
  locate(); assign();
  cam.position.set(me.x, me.y + (sitting ? 1.14 : EYE) + (still ? 0 : Math.sin(bob) * .018), me.z); cam.rotation.set(me.pitch, me.yaw, 0);
  const lightsOn = lights.on;
/*LOOP*/
  if (!fixed) { frames++; if (now - t0 > 2500) { const fps = frames / (now - t0) * 1000; frames = 0; t0 = now; api.fps = fps; if (fps < 27 && !document.hidden) { slow++; if (slow === 2) { dpr = Math.max(1, dpr * .75); size(); } else if (slow === 4) { dpr = .75; size(); } } } }
  // past the front steps you are back in the city
  if (me.z > -4.55 && me.y < .3 && leaveCb) { const c = leaveCb; leaveCb = null; c({ x: me.x, z: me.z, yaw: me.yaw }); }
}
toCity(false);
const api = { me, snow: M.snow, scene, cam, city, SEATS, BOARD, boardCanvas, boardTex: boardMesh.material.map, noAO, rooms, enter, exit, tick, sit, stand, place, nearSeat, setXmas, yard, cityNight, lights, joy: v => { jv = v; }, step, solids, F, B, fps: 0, get dt() { return dt; }, get active() { return active; }, get sitting() { return sitting; }, get xmas() { return xmas; }, get here() { return hereN; } };
return api;
