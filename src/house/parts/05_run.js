// ---------- assemble ----------
holes.forEach(frame); zone = 'out'; xm = 0;
const groups = {}, xmasObjs = [], noAO = [];
const doorBits = new Map();
for (const [key, list] of batches) {
  const [zn, x, mat] = key.split('|'); const geo = mergeGeometries(list.map(g => { if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; }), false);
  const m = new THREE.Mesh(geo, M[mat]); const see = ['glass', 'frost', 'blob', 'glow'].includes(mat); m.castShadow = !see && mat !== 'shingle' && mat !== 'snow'; // roof planes cross the vaulted room, the soffit board casts for them
  m.receiveShadow = !['glow', 'blob'].includes(mat); m.matrixAutoUpdate = false;
  if (see || mat === 'fir') noAO.push(m); if (mat === 'blob') m.renderOrder = 1; if (mat === 'glass' || mat === 'frost') m.renderOrder = 3;
  if (x === '1') xmasObjs.push(m);
  if (zn.startsWith('door')) { if (!doorBits.has(zn)) doorBits.set(zn, []); doorBits.get(zn).push(m); } else (groups[zn] ||= new THREE.Group()).add(m);
}
batches.clear();
for (const q of flats) { q.receiveShadow = true; q.matrixAutoUpdate = false; q.updateMatrix(); (groups[q.userData.zone] ||= new THREE.Group()).add(q); if (q.userData.xm) xmasObjs.push(q); noAO.push(q); }
const bulbMats = BULB.map(c => new THREE.MeshBasicMaterial({ color: new THREE.Color(c) }));
{ const g = new THREE.SphereGeometry(1, 7, 5).scale(1, 1.35, 1), m4 = new THREE.Matrix4();
  for (const [k, l] of bulbs) { const [zn, ci] = k.split('|'), im = new THREE.InstancedMesh(g, bulbMats[ci], l.length); l.forEach((b, i) => im.setMatrixAt(i, m4.makeScale(b[3], b[3], b[3]).setPosition(b[0], b[1], b[2]))); im.computeBoundingSphere(); if (zn.startsWith('door')) { if (!doorBits.has(zn)) doorBits.set(zn, []); doorBits.get(zn).push(im); } else (groups[zn] ||= new THREE.Group()).add(im); xmasObjs.push(im); noAO.push(im); } }
for (const g of Object.values(groups)) scene.add(g);
for (const d of doors) { d.g = new THREE.Group(); d.g.position.copy(d.p); d.g.rotation.y = d.r0; for (const m of doorBits.get(d.id) || []) { m.matrixAutoUpdate = true; d.g.add(m); } (groups[d.home] || scene).add(d.g); }

// ---------- renderer ----------
const canvas = document.getElementById('c');
const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = true;
R.toneMapping = THREE.ACESFilmicToneMapping; let dpr = Math.min(devicePixelRatio, phone ? 1.4 : 1.6); R.setPixelRatio(dpr);
const cam = new THREE.PerspectiveCamera(68, 1, .05, 260); cam.rotation.order = 'YXZ';
const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; M.mirror.envMap = scene.environment; M.mirror.envMapIntensity = .8; M.mirror.roughness = .1;
const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 110 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .04; sun.shadow.autoUpdate = false; sun.target.position.set(6, 0, -8); scene.add(sun, sun.target);
const POOL = phone ? 4 : 7, pool = [];
for (let i = 0; i < POOL; i++) { const l = new THREE.PointLight(0xffffff, 0, 8, 2); l.castShadow = !phone || i < 2; l.shadow.mapSize.set(512, 512); l.shadow.bias = -.002; l.shadow.normalBias = .03; l.shadow.radius = 4; l.shadow.camera.near = .12; l.shadow.autoUpdate = false; scene.add(l); pool.push({ l, s: null, k: 0 }); }

// sky
const skyU = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, stars: { value: 0 }, clouds: { value: 0 }, aur: { value: 0 }, t: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: skyU, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;uniform vec3 top,mid,hor;uniform float stars,clouds,aur,t;
  float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(vec3(i,0)),h(vec3(i+vec2(1,0),0)),f.x),mix(h(vec3(i+vec2(0,1),0)),h(vec3(i+vec2(1,1),0)),f.x),f.y);} float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p*=2.03;a*=.5;}return s;}
  void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,mid,smoothstep(0.,.22,y));c=mix(c,top,smoothstep(.15,.75,y));
  if(stars>0.){vec3 q=floor(v*150.);float s=h(q);vec3 f=fract(v*150.)-.5;c+=stars*step(.9965,s)*smoothstep(.36,.0,length(f))*(.6+.6*h(q+3.))*smoothstep(.02,.2,y);}
  vec2 p=v.xz/(y+.12);if(clouds>0.){float k=smoothstep(.42,.78,fb(p*.9+t*.004));c=mix(c,mix(hor*1.12,vec3(1.),.35)*clamp(length(hor),.25,1.05),k*clouds*smoothstep(.0,.16,y));}
  if(aur>0.){float w=fb(vec2(v.x*3.+t*.02,t*.03));float b=exp(-pow((y-.26-.16*w)*7.,2.));float r=.5+.5*fb(vec2(atan(v.x,v.z)*22.,t*.09));c+=aur*b*r*mix(vec3(.05,.7,.38),vec3(.35,.2,.7),smoothstep(.25,.48,y))*smoothstep(.1,.6,-v.z+.35);}
  gl_FragColor=vec4(c,1.);}` })); sky.renderOrder = -1; scene.add(sky); noAO.push(sky);
scene.fog = new THREE.Fog(0x223, 40, 130);

// snowfall
const SN = phone ? 1200 : 3200, sp = new Float32Array(SN * 3), sv = new Float32Array(SN); for (let i = 0; i < SN; i++) { sp[i * 3] = rr(-14, 14); sp[i * 3 + 1] = rr(0, 11); sp[i * 3 + 2] = rr(-14, 14); sv[i] = rr(.5, 1.15); }
const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3).setUsage(THREE.DynamicDrawUsage));
const snowMat = new THREE.PointsMaterial({ size: .045, map: toTex(cv(32, 32, g => { const k = g.createRadialGradient(16, 16, 0, 16, 16, 16); k.addColorStop(0, '#fff'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(0, 0, 32, 32); })), transparent: true, depthWrite: false, opacity: .85 });
const snowP = new THREE.Points(sg, snowMat); snowP.frustumCulled = false; scene.add(snowP);

// post
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: phone ? 2 : 4 }); const comp = new EffectComposer(R, rt); comp.addPass(new RenderPass(scene, cam));
let ao = null; if (!phone) { ao = new GTAOPass(scene, cam, 4, 4); ao.updateGtaoMaterial({ radius: .32, distanceExponent: 1.4, thickness: .6, scale: 1.15, samples: 12, screenSpaceRadius: false }); ao.blendIntensity = .9; const rn = ao.render.bind(ao); ao.render = (...a) => { const v = noAO.map(o => o.visible); noAO.forEach(o => o.visible = false); snowP.visible = false; const f = scene.fog; rn(...a); noAO.forEach((o, i) => o.visible = v[i]); snowP.visible = snowOn(); }; comp.addPass(ao); }
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .42, .55, .92); comp.addPass(bloom); comp.addPass(new OutputPass());
function size() { const w = innerWidth, h = innerHeight; R.setPixelRatio(dpr); R.setSize(w, h, false); comp.setPixelRatio(dpr); comp.setSize(w, h); cam.aspect = w / h; cam.fov = w < h ? 78 : 66; cam.updateProjectionMatrix(); }
addEventListener('resize', size);

// ---------- light of the hour ----------
const HOURS = {
  day: { top: 0x3f78bd, mid: 0x86b1dd, hor: 0xd9e4ee, stars: 0, clouds: 1.1, aur: 0, hemiS: 0xe4eeff, hemiG: 0xc9c4ba, hemi: 1.25, sun: 0xfff1dc, sunI: 3.1, at: [-26, 34, 24], fog: 0xd3deea, env: .5, exp: .82, lamps: .45, bulb: 1.6, bloom: .16 },
  dusk: { top: 0x1c2a5c, mid: 0x6a5b97, hor: 0xf0966a, stars: .35, clouds: .5, aur: 0, hemiS: 0x8f9bd8, hemiG: 0x8a7a86, hemi: .62, sun: 0xff9d6c, sunI: .75, at: [-34, 12, 20], fog: 0x8a7390, env: .26, exp: .98, lamps: .9, bulb: 2.6, bloom: .4 },
  night: { top: 0x040817, mid: 0x0b1533, hor: 0x263058, stars: 1, clouds: .16, aur: .5, hemiS: 0x5169ad, hemiG: 0x3a4260, hemi: .58, sun: 0x9db6ff, sunI: .62, at: [-20, 30, 26], fog: 0x18203f, env: .15, exp: 1.04, lamps: 1, bulb: 3, bloom: .48 } };
let hour = 'night', xmas = true, lightsOn = true, H_ = HOURS.night;
function setHour(k) { hour = k; const o = H_ = HOURS[k]; skyU.top.value.set(o.top); skyU.mid.value.set(o.mid); skyU.hor.value.set(o.hor); skyU.stars.value = o.stars; skyU.clouds.value = o.clouds; skyU.aur.value = o.aur; sun.color.set(o.sun); sun.position.set(...o.at).add(sun.target.position); sun.shadow.needsUpdate = true; scene.fog.color.set(o.fog); bloom.strength = o.bloom; press('hour', k); }
function setXmas(v) { xmas = v; for (const m of xmasObjs) m.visible = v; for (const p of pool) p.l.shadow.needsUpdate = true; sun.shadow.needsUpdate = true; document.getElementById('xm').setAttribute('aria-pressed', v); }
const snowOn = () => xmas && hour !== 'day' && me.y > -1;

// ---------- player ----------
const EYE = 1.62; const me = { x: 1.2, y: .03, z: 14.5, yaw: -.36, pitch: .02 }; const keys = {}; const inHouse = (x, z) => (x > .02 && x < 12.18 && z < -7.45 && z > -17.78) || (x > 4.92 && x < 12.18 && z < 0 && z > -8);
function groundAt(x, z, y) { let best = -99; for (const f of floors) { if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) continue; if (f.ground && inHouse(x, z)) continue; let h = f.y; if (f.ramp) { const [, a, ya, b, yb] = f.ramp; h = ya + (yb - ya) * Math.max(0, Math.min(1, (z - a) / (b - a))); } if (h <= y + .5 && h > best) best = h; } return best; }
function collide(p) { for (let k = 0; k < 2; k++) for (const s of solids) { if (s.xm && !xmas) continue; if (s.y1 < p.y + .42 || s.y0 > p.y + 1.6) continue; const cx = Math.max(s.x0, Math.min(p.x, s.x1)), cz = Math.max(s.z0, Math.min(p.z, s.z1)); let dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz); const r = .23; if (d > r) continue; if (d > 1e-5) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; } else { const o = [[p.x - s.x0, -1, 0], [s.x1 - p.x, 1, 0], [p.z - s.z0, 0, -1], [s.z1 - p.z, 0, 1]].sort((a, b) => a[0] - b[0])[0]; p.x += o[1] * (o[0] + r); p.z += o[2] * (o[0] + r); } } p.x = Math.max(-16, Math.min(28, p.x)); p.z = Math.max(-29.6, Math.min(19, p.z)); }
function step(dx, dz) { const q = { x: me.x + dx, z: me.z + dz, y: me.y }; collide(q); const g = groundAt(q.x, q.z, me.y); if (g < -50 || g < me.y - 1.1) return false; me.x = q.x; me.z = q.z; me.gy = g; return true; }

const SPOTS = [
  ['Street', 1.2, .03, 14.5, -.36, .02], ['Driveway', 7.6, .03, 9.2, .06, .05], ['Front door', 3.95, .52, -5.9, 0, -.02], ['Living room', 3.4, F, -12.7, 2.72, -.06], ['TV wall', 1.3, F, -9.75, -1.23, -.08], ['Kitchen', 4.6, F, -13.7, .74, -.03], ['Dining room', 2.65, F, -14.1, -.42, -.1], ['Primary bedroom', 8.6, F, -13.5, -.6, -.1], ['Ensuite', 6.75, F, -17.35, -2.95, -.12], ['Second bedroom', 7.75, F, -9.0, -1.05, -.1], ['Main bath', 7.6, F, -11.5, -.5, -.22], ['Laundry', 6.4, F, -7.0, -1.3, -.14], ['Garage', 6.9, F, -6.2, -2.75, -.12], ['Family room', 4.3, B, -13.1, .35, -.06], ['Games room', 5.7, B, -13.7, -1.05, -.1], ['Backyard', 8.2, .03, -26.6, 2.75, .02]];
const fade = document.getElementById('fade'); let walk = null;
function go(i) { const s = SPOTS[i]; walk = null; fade.className = 'on'; setTimeout(() => { Object.assign(me, { x: s[1], y: s[2], z: s[3], yaw: s[4], pitch: s[5], gy: s[2] }); assign(true); fade.className = ''; }, 260); hideCard(); }
// guided walk: straight up the drive, through the front door, round the main floor, downstairs
const TOUR = [[6.2, 8.4, 6, -10], [4.3, 3.2, 4, -8], [3.85, -2.2, 3.95, -10], [3.95, -6.4, 3.95, -12], [3.95, -8.7, 2.4, -13], [3.9, -8.95, 1.3, -8.4], [4.25, -9.3, .3, -10.1], [3.6, -11.6, 2, -16], [3.5, -13.2, .8, -16], [2.62, -14.1, .6, -16.2], [2.6, -14.9, 2.5, -17.6], [2.62, -13.9, 4.2, -17], [3.6, -13.4, 7, -13.45], [6.7, -13.45, 9, -13.4], [8.9, -13.5, 11, -16], [6.8, -13.45, 6.7, -10], [6.7, -10.4, 6.7, -8], [6.7, -13.35, 5, -13.4], [3.8, -13.45, 4, -9], [3.75, -11, 4.1, -8.4], [4.5, -8.65, 6, -8.6], [5.55, -8.7, 5.55, -12], [5.55, -12.4, 5.55, -15], [5.55, -13.6, 2.5, -16.6], [4.2, -13.45, 2.4, -17.4], [5.9, -13.9, 9, -16], [6.3, -14, 5.5, -17]];
function tour(from = 0, to = TOUR.length) { hideCard(); walk = { i: from, to }; if (from === 0) { Object.assign(me, { x: 5.4, y: .03, z: 11.5, yaw: -.05, pitch: .02, gy: .03 }); } press('tour', 'on'); }
function stopTour() { if (walk) { walk = null; press('tour', ''); } }

// input
const look = (dx, dy) => { me.yaw -= dx * .0034; me.pitch = Math.max(-1.35, Math.min(1.35, me.pitch - dy * .0034)); };
let drag = null, joy = null; const jEl = document.getElementById('joy'), jk = jEl.firstElementChild; let jv = [0, 0];
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, m: 0 }; canvas.focus({ preventScroll: true }); });
canvas.addEventListener('pointermove', e => { if (!drag || drag.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.m += Math.abs(dx) + Math.abs(dy); if (drag.m > 5) stopTour(); look(dx * (phone ? 1.5 : 1), dy * (phone ? 1.5 : 1)); });
for (const k of ['pointerup', 'pointercancel']) canvas.addEventListener(k, () => drag = null);
jEl.addEventListener('pointerdown', e => { jEl.setPointerCapture(e.pointerId); joy = e.pointerId; jm(e); stopTour(); hideCard(); }); const jm = e => { const r = jEl.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } jv = [x, y]; jk.style.transform = `translate(${x * 34}px,${y * 34}px)`; };
jEl.addEventListener('pointermove', e => joy === e.pointerId && jm(e)); for (const k of ['pointerup', 'pointercancel']) jEl.addEventListener(k, () => { joy = null; jv = [0, 0]; jk.style.transform = ''; });
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase(); if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'q', 'e'].includes(k)) { if (k.startsWith('arrow') && e.target.closest?.('#rooms')) return; keys[k] = 1; stopTour(); hideCard(); e.preventDefault(); } if (k === 'shift') keys.shift = 1; });
addEventListener('keyup', e => { delete keys[e.key.toLowerCase()]; }); addEventListener('blur', () => { for (const k in keys) delete keys[k]; });

// ---------- UI ----------
const $ = i => document.getElementById(i);
function press(g, v) { document.querySelectorAll(`[data-g="${g}"]`).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); }
function hideCard() { $('card').hidden = true; }
$('rooms').innerHTML = SPOTS.map((s, i) => `<button data-i="${i}">${s[0]}</button>`).join('');
$('rooms').onclick = e => { const b = e.target.closest('button'); if (b) { press('tour', ''); go(+b.dataset.i); } };
document.querySelectorAll('[data-g=hour]').forEach(b => b.onclick = () => setHour(b.dataset.v));
$('xm').onclick = () => setXmas(!xmas); $('lt').onclick = () => { lightsOn = !lightsOn; $('lt').setAttribute('aria-pressed', lightsOn); };
$('enter').onclick = () => tour(0, 6); $('tour').onclick = () => walk ? stopTour() : tour(); $('tour2').onclick = () => tour();
$('sv').onclick = () => { setXmas(false); setHour('day'); hideCard(); Object.assign(me, { x: SV[0], z: SV[1], y: .03, gy: .03, yaw: SV[2], pitch: SV[3] }); walk = null; press('tour', ''); };
$('info').onclick = () => { $('about').hidden = !$('about').hidden; $('info').setAttribute('aria-expanded', !$('about').hidden); }; $('x').onclick = () => { $('about').hidden = true; $('info').setAttribute('aria-expanded', false); };
const SV = [2.1, 13.2, -.13, .02];

// ---------- light pool ----------
let lastA = [99, 99, 99];
function assign(force) {
  const e = [me.x, me.y + 1.5, me.z]; if (!force && Math.hypot(e[0] - lastA[0], e[1] - lastA[1], e[2] - lastA[2]) < .35) return; lastA = e;
  const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw), below = me.y < -.8;
  const sc = slots.filter(s => (xmas || !s.xm) && (below ? s.zone === 'base' : s.zone !== 'base' || me.z < -9)).map(s => { const dx = s.p.x - e[0], dy = s.p.y - e[1], dz = s.p.z - e[2], d = Math.hypot(dx, dy * 1.8, dz); let v = d - Math.sqrt(s.I) * .55; if (!here && s.key === 'living' && me.z > -8) v -= 20; const f = (dx * fx + dz * fz) / (d + .01); v -= f * 1.6; const r = here; if (r && s.p.x > r.x0 - .1 && s.p.x < r.x1 + .1 && s.p.z > r.z0 - .1 && s.p.z < r.z1 + .1 && Math.abs(s.p.y - r.y - 1.5) < 1.6) v -= 5; return [v, s]; }).sort((a, b) => a[0] - b[0]).slice(0, POOL).map(a => a[1]);
  const free = pool.filter(p => !sc.includes(p.s)); for (const s of sc) if (!pool.some(p => p.s === s)) { const p = free.shift(); p.s = s; p.k = force ? 1 : 0; p.l.position.copy(s.p); p.l.color.copy(s.color); p.l.distance = s.dist; p.l.decay = s.zone === 'out' ? 2 : 1.15; p.l.shadow.camera.far = s.dist; p.l.shadow.needsUpdate = true; }
}
let here = null; const where = $('where'); let hereN = '';
function locate() { here = rooms.find(r => me.x > r.x0 - .08 && me.x < r.x1 + .08 && me.z > r.z0 - .08 && me.z < r.z1 + .08 && me.y > r.y - .4 && me.y < r.y + 1.9) || null; let n = here ? here.name : me.z < -17.8 ? 'Backyard' : me.z > 7 ? 'Zimmer Crescent' : me.z > -8 && me.x > 2.6 && me.x < 4.9 && me.y > .3 ? 'Front step' : 'Front yard'; if (here?.id === 'great') n = me.z > -13.2 ? 'Living room' : me.z > -14.9 ? 'Kitchen' : 'Dining room'; if (n !== hereN) { where.textContent = hereN = n; } }

// ---------- loop ----------
let last = performance.now(), amb = 0, bob = 0, slow = 0, frames = 0, t0 = last; const spd = { x: 0, z: 0 }; const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const lerpA = (a, b, k) => a + ((b - a + PI * 3) % (2 * PI) - PI) * k;
function tick(now, fixed) {
  const dt = fixed || Math.min(.05, (now - last) / 1000); const raw = now - last; last = now; const T = now / 1000;
  if (walk) { const w = TOUR[walk.i]; const dx = w[0] - me.x, dz = w[1] - me.z, d = Math.hypot(dx, dz); const v = 1.5 * dt; if (d < .12) { walk.i++; if (walk.i >= walk.to) { stopTour(); } } else { me.x += dx / d * Math.min(v, d); me.z += dz / d * Math.min(v, d); const g = groundAt(me.x, me.z, me.y); if (g > -50) me.gy = g; bob += v * 3.4; const ty = Math.atan2(-(w[2] - me.x), -(w[3] - me.z)); me.yaw = lerpA(me.yaw, ty, 1 - Math.exp(-dt * 1.7)); me.pitch += (-.05 - me.pitch) * dt * 1.5; } }
  else { const f = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) - jv[1], s = (keys.d ? 1 : 0) - (keys.a ? 1 : 0) + jv[0], r = (keys.arrowright || keys.e ? 1 : 0) - (keys.arrowleft || keys.q ? 1 : 0); me.yaw -= r * dt * 1.9; const V = (keys.shift ? 4.6 : 2.5), l = Math.max(1, Math.hypot(f, s)), sn = Math.sin(me.yaw), cs = Math.cos(me.yaw); const tx = (-sn * f + cs * s) / l * V, tz = (-cs * f - sn * s) / l * V, k = 1 - Math.exp(-dt * 11); spd.x += (tx - spd.x) * k; spd.z += (tz - spd.z) * k; const sp_ = Math.hypot(spd.x, spd.z); if (sp_ > .02) { if (!step(spd.x * dt, spd.z * dt)) { step(spd.x * dt, 0) || step(0, spd.z * dt); } bob += sp_ * dt * 3.4; } }
  me.y += ((me.gy ?? me.y) - me.y) * (1 - Math.exp(-dt * 13));
  locate(); assign();
  cam.position.set(me.x, me.y + EYE + (still ? 0 : Math.sin(bob) * .018), me.z); cam.rotation.set(me.pitch, me.yaw, 0);
  // doors swing by themselves
  for (const d of doors) { const near = Math.hypot(me.x - d.c.x, me.z - d.c.z) < 1.55 && Math.abs(me.y - d.c.y) < 1; const g = near ? 1 : 0; if (Math.abs(d.t - g) > .002) { d.t += (g - d.t) * (1 - Math.exp(-dt * 5)); d.g.rotation.y = d.r0 + d.open * d.t; for (const p of pool) if (p.s && p.l.position.distanceTo(d.c) < p.l.distance) p.l.shadow.needsUpdate = true; } }
  // indoors and outdoors want different fill light
  const inn = here && here.id.indexOf('garage') ? 1 : here ? .7 : 0; amb += (inn - amb) * (1 - Math.exp(-dt * 3)); const o = H_;
  const li = lightsOn ? 1 : .12; hemi.color.set(o.hemiS).lerp(tmpC.set(0xffe6c8), amb * .8); hemi.groundColor.set(o.hemiG).lerp(tmpC.set(0xb79a7c), amb * .8); hemi.intensity = o.hemi * (1 - amb) + amb * ((hour === 'day' ? 1.15 : .62) * (.35 + .65 * li)); scene.environmentIntensity = o.env * (1 - amb) + amb * (hour === 'day' ? .42 : .26) * (.35 + .65 * li); sun.intensity = o.sunI; R.toneMappingExposure = o.exp * (1 - amb) + amb * .92;
  for (const p of pool) { p.k = Math.min(1, p.k + dt * 3); const s = p.s; if (!s) continue; const fl = s.fire ? .82 + .12 * Math.sin(T * 11 + s.p.x) + .1 * Math.sin(T * 17.3 + s.p.z) : 1; const z = s.xm || s.fire ? Math.max(.6, o.lamps) : o.lamps * li; p.l.intensity = s.I * p.k * z * fl * (s.zone === 'out' ? (hour === 'day' ? .02 : 1) : .17); }
  M.shade.emissiveIntensity = .9 * li; const bk = o.bulb; bulbMats.forEach((m, i) => m.color.set(BULB[i]).multiplyScalar(bk * (i < 5 ? .92 + .28 * Math.sin(T * 1.3 + i * 1.7) : .95 + .08 * Math.sin(T * 2 + i))));
  // what can be seen from here
  const below = me.y < -.6; groups.base.visible = me.y < F - .05 || (here && ['stairs', 'entry', 'great'].includes(here.id)) || false; groups.far.visible = !below; groups.main.visible = !below || (me.x > 4 && me.z > -14.5); snowP.visible = snowOn();
  if (snowP.visible) { for (let i = 0; i < SN; i++) { const j = i * 3; sp[j + 1] -= sv[i] * dt; sp[j] += Math.sin(T * .7 + i) * dt * .16; if (sp[j + 1] < 0) sp[j + 1] += 11; let x = sp[j] + 0, z = sp[j + 2]; const wx = x - me.x, wz = z - me.z; if (wx > 14) sp[j] -= 28; else if (wx < -14) sp[j] += 28; if (wz > 14) sp[j + 2] -= 28; else if (wz < -14) sp[j + 2] += 28; if (sp[j + 1] < 5.8 && ((x > -.5 && x < 12.7 && z < -6.9 && z > -18.3) || (x > 2.3 && x < 12.7 && z < .5 && z > -8))) sp[j + 1] = 11 * rnd(); } sg.attributes.position.needsUpdate = true; }
  skyU.t.value = T; sky.position.copy(cam.position); if (!window.__z?.dry) comp.render(dt);
  // drop effects before dropping frames
  if (!fixed) { frames++; if (now - t0 > 2500) { const fps = frames / (now - t0) * 1000; frames = 0; t0 = now; window.__fps = fps; if (fps < 27 && !document.hidden) { slow++; if (slow === 2 && ao) ao.enabled = false; else if (slow === 3) { dpr = Math.max(1, dpr * .75); size(); } else if (slow === 5) { dpr = .75; size(); } } } }
}
const tmpC = new THREE.Color();
function loop(n) { tick(n); requestAnimationFrame(loop); }
size(); setHour('night'); setXmas(true); locate(); assign(true); window.__z = { me, go, SPOTS, setHour, setXmas, tick, tour, R, solids, floors, step, assign, locate, doors, get walk() { return walk; }, SV, hideCard };
tick(performance.now()); $('load').remove(); $('ui').hidden = false; if (!location.hash.includes('hold')) requestAnimationFrame(loop);
