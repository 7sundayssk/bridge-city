// Everything the player reads and presses in Bridge City Royale: the display in play, map, bag, menu, react wheel, lobby and end screen.
// update(dt, v) runs every frame and touches the page only where a value changed; both maps are canvases drawn at most 20 times a second.
// Names, chat and feed text come from strangers: they go in with textContent, colours pass a strict test, unknown keys draw nothing.
//
// Beyond docs/ROYALE.md:
//   openReact(bool), settings({sensitivity,volume}), panel ('' 'map' 'inv' 'menu' 'react' 'chat')
//   feed(parts): a string, or a list of strings, {text,color}, {w:weaponKey}, {icon:'flake'}; feed(parts, 'good'|'bad')
//   hurt(angle): radians from where the player looks, clockwise, 0 = in front
//   events 'ping'(x,z) from the map, 'closed'(panel). 'play' also says create:true when the code is a new one made here
//   sharpMap(world) -> {map,mapScale,mapBounds}: the same map, sharp, for v
//   optional in v: plane {x0,z0,x1,z1}, stands [[id,'range'|'office',x,y,z]], drops [{x,z}], fov, phaseLeft, color (own)
//   squad {name,left,closes,list:[{name,color,hp,shield,alive,back,dist,on,edge,sx,sy}]}: my squadmates; sx, sy = where on the screen, 0 to 1; back = seconds until they return, and v.back the same for me
//   end state: {place,total,won,winner,by,weapon,kills,lic,left,mode,squad,names}
import css, { SPRITES, POSTER, TITLE, HAS, ic } from './ui-style.js'
import { WEAPONS, ITEMS, MATS, LICENCES, RARITY, AMMO, STICK, SITES, AREA, RANGES, OFFICES, RANGE, REACTS, SLOTS, CODE, BUILD_COST, SHIELD, HP, newCode, cleanText, mulberry } from '../../shared/royale.js'

const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k) ? o[k] : null
const num = (x, d = 0) => Number.isFinite(x) ? x : d, clamp = (x, a, b) => x < a ? a : x > b ? b : x
const COLOR = /^#[0-9a-f]{3}([0-9a-f]{3})?$/i, tint = (c, d = '#f7f2e6') => COLOR.test(c) ? c : d
const INK = '#0b1511', GOLD = '#f3b94f', PAPER = '#f7f2e6', ICE = '#8fd0ff', RED = '#ff5d4a', FONT = '"BC Label","Avenir Next Condensed",Bahnschrift,"Roboto Condensed","Arial Narrow",sans-serif'
const LIC = ['PAL', 'RPAL', 'PROHIBITED'], PIECES = [['wall', 'Wall', 'Z'], ['floor', 'Floor', 'X'], ['ramp', 'Ramp', 'F'], ['roof', 'Roof', 'G']], REACT = ['Wave', 'Dance', 'Cheer', 'Clap', 'Point', 'Shrug']
const KEYS = [['Move', 'W A S D'], ['Sprint', 'Shift'], ['Double jump', 'Space Space'], ['Shoot', 'Click'], ['Aim', 'Right click'], ['Reload', 'R'], ['Pick up, open', 'E'], ['Pick a slot', '1 – 6'], ['Build', 'Q'], ['Wall floor ramp roof', 'Z X F G'], ['Material', 'T'], ['Crouch', 'C'], ['First person', 'V'], ['Map', 'M'], ['Bag', 'Tab'], ['Chat', 'Enter'], ['React', 'B'], ['Menu', 'Esc']]
const caps = s => (s === 'Right click' ? [s] : s.split(' ').filter(k => k !== '–')).map(k => `<kbd>${k}</kbd>`).join(s.includes('–') ? ' to ' : '')
const need = i => ['', 'RPAL needed', 'Prohibited papers needed'][i] ?? ''
const clock = s => { s = Math.max(0, Math.ceil(s)); return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0') }
const slotsHtml = Array.from({ length: SLOTS }, (_, i) => `<button class="slot nil" type="button" tabindex="-1" aria-label="Slot ${i + 1}"><svg class="ic g"><use/></svg><span class="k">${i + 1}</span><span class="n"></span>${ic('lock', 'pad')}<span class="no"><span></span><em></em></span></button>`).join('')
const steps = LICENCES.map(l => `<div class="step" style="--c:${l.color}" data-lic="${l.id}"><strong>${l.name}</strong><em>${l.cls} guns</em><div class="guns">${Object.entries(WEAPONS).filter(([, w]) => w.lic === l.id).filter((_, i, a) => a.length < 5 || i % 2).slice(0, 3).map(([k]) => ic(k)).join('')}</div>${l.id ? `<p>${l.how}</p>` : `<span class="stamp">${l.how}</span>`}</div>`).join('')

const markup = `${SPRITES}
<div class="hud" hidden>
<div class="low"></div><canvas class="frost" aria-hidden="true"></canvas>
<div class="scope" aria-hidden="true"><svg viewBox="-100 -100 200 200" fill="none" stroke="#0a0f0d"><circle r="98" stroke-width="5"/><path stroke-width="2.600" d="M-98 0h58M40 0h58M0 40v58"/><path stroke-width=".7" d="M-40 0h80M0-98V40M-3 10h6M-4.500 20h9M-3 30h6M-10-3v6M-20-4.500v9M-30-3v6M10-3v6M20-4.500v9M30-3v6"/><circle r="1.100" fill="#ff5d4a" stroke="none"/></svg></div>
<div class="aimer"><i></i><i></i><i></i><i></i><b></b><svg class="mark" viewBox="-32 -32 64 64" stroke-width="5" stroke-linecap="round"><path d="M-22-22l11 11M22-22L11-11M-22 22l11-11M22 22L11 11"/></svg>
${`<svg class="arc" viewBox="-180 -180 360 360"><path d="M-62-146Q0-172 62-146L44-128Q0-146-44-128z" fill="${RED}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/></svg>`.repeat(4)}
<svg class="ring" viewBox="-52 -52 104 104" hidden><circle r="44" stroke="#0b1511b0" stroke-width="12"/><circle class="p" r="44" stroke="${GOLD}" stroke-width="7" pathLength="100" stroke-dasharray="0 100"/></svg><span class="busy" hidden></span><div class="needs" hidden>${ic('lock')}<span></span></div></div>
<div class="meter"><span class="roam" hidden>Roam</span><span class="fps"></span><span class="ms"></span></div>
<div class="marks" aria-hidden="true" hidden></div><div class="squad" hidden><div class="cap"></div><ul></ul><div class="re"></div></div>
<div class="top"><div class="test range" hidden><div class="cap">Range test</div><strong></strong><div class="pips">${'<u></u>'.repeat(RANGE.hits)}</div><span class="bar"><u></u></span></div>
<div class="test office" hidden><div class="cap">Firearms Office</div><strong>Stay on the spot</strong><span class="bar"><u></u></span></div><div class="test cold" style="border-color:${ICE}" hidden><div class="cap" style="color:${ICE}">In the Blizzard</div><strong></strong></div><div class="test soon" hidden><div class="cap">Warm-up</div><strong></strong></div><div class="toast" role="status" hidden><strong></strong><span></span></div></div>
<div class="taps">${[['menu', 'menu', 'Menu'], ['inv', 'bag', 'Bag'], ['chat', 'talk', 'Chat'], ['react', 'r-wave', 'React']].map(([p, i, t]) => `<button data-open="${p}" aria-label="${t}">${ic(i)}</button>`).join('')}</div>
<div class="tr"><div class="radar"><canvas></canvas></div><div class="strip"><span class="bz" hidden>${ic('flake')}<b></b></span><span title="Players left">${ic('people')}<b class="left"></b></span><span title="Beaten">${ic('beat')}<b class="kills"></b></span></div><div class="feed" aria-live="polite"></div></div>
<div class="prompt" hidden><kbd></kbd><div><strong></strong><span></span></div></div>
<div class="bl"><div class="chat" aria-live="polite"></div><form class="say" hidden><input type="text" maxlength="160" placeholder="Say something, then Enter" aria-label="Chat" autocomplete="off" enterkeyhint="send"></form>
<div class="me"><div class="card" aria-label="Your licences"><header>LICENCE<i></i></header>${LICENCES.map((l, i) => `<div style="--c:${l.color}">${ic('lock')}<span>${LIC[i]}</span></div>`).join('')}</div>
<div class="vit"><div class="s">${ic('shield')}<u class="lag"></u><u class="now"></u><b></b></div><div class="h">${ic('heart')}<u class="lag"></u><u class="now"></u><b></b></div></div></div></div>
<div class="mid"><div class="watch" hidden><div><div class="cap">Watching</div><strong></strong></div><button class="bad" data-do="leave">Leave</button></div>
<div class="build" hidden>${PIECES.map(p => `<div>${ic(p[0])}<span>${p[1]}<kbd>${p[2]}</kbd></span></div>`).join('')}</div><div class="held"><b></b><span></span></div><div class="hot">${slotsHtml}</div></div>
<div class="br"><div class="mats">${MATS.map((_, i) => `<div>${ic('m' + i)}<b></b></div>`).join('')}</div><div class="shots"><div class="ammo"><b></b><small></small></div><div class="kind"></div></div></div>
</div>

<div class="veil atlas" role="dialog" aria-modal="true" aria-label="Map" data-panel="map" hidden><div class="paper"><canvas></canvas><div class="zoom"><button data-zoom="1" aria-label="Zoom in">+</button><button data-zoom="-1" aria-label="Zoom out">−</button></div></div>
<div class="side"><div><div class="cap">Saskatoon</div><h2>The map</h2></div><div class="when"></div><ul><li><canvas data-pin="me"></canvas>You</li><li><canvas data-pin="friend"></canvas>Friends</li><li><canvas data-pin="range"></canvas>Range Day stand: earn your RPAL</li><li><canvas data-pin="office"></canvas>Firearms Office: Prohibited papers</li><li class="stormy"><canvas data-pin="safe"></canvas>Safe circle</li><li class="stormy"><canvas data-pin="next"></canvas>Next circle</li></ul><p>Click or tap a spot to mark it for your friends. Drag to move the map.</p><button class="go" data-close>Close map</button></div></div>

<div class="veil" role="dialog" aria-modal="true" aria-label="Your bag" data-panel="inv" hidden><section class="box"><div class="head"><h2>Your bag</h2><button data-close>Close</button></div>
<div class="bag">${Array.from({ length: SLOTS }, (_, i) => `<button class="cell" type="button" data-i="${i}"${i ? '' : ' disabled'}><svg class="ic"><use/></svg><span class="k">${i + 1}</span><span class="n"></span><strong></strong><em></em></button>`).join('')}</div>
<div class="under"><p></p><button class="bad" data-do="drop" disabled>Drop it</button></div><div class="steps">${steps}</div><div class="pouch" style="margin-top:1.2em">${Object.keys(AMMO).map(k => `<span data-ammo="${k}"><b>0</b>${AMMO[k].name}</span>`).join('')}</div></section></div>

<div class="veil" role="dialog" aria-modal="true" aria-label="Menu" data-panel="menu" hidden><section class="box"><div class="head"><h2>Taking five</h2><p class="why">The match keeps going.</p></div><div class="menu"><div class="stack"><button class="go" data-close>Resume</button>
<label class="row">Look speed<input type="range" name="sensitivity" min=".2" max="3" step=".05" value="1"></label><label class="row">Volume<input type="range" name="volume" min="0" max="1" step=".01" value=".8"></label><div class="row">View<div class="pair"><button data-view="third">Third</button><button data-view="first">First</button></div></div><button class="bad" data-do="quit">Leave match</button></div>
<div><div class="cap">Controls</div><div class="keys">${KEYS.map(([t, k]) => `<div>${t}<span>${caps(k)}</span></div>`).join('')}</div></div></div></section></div>

<div class="veil react" role="dialog" aria-modal="true" aria-label="React" data-panel="react" hidden><div class="wheel"><b>React</b>${REACTS.map((r, i) => { const a = i / 6 * Math.PI * 2; return `<button data-r="${i}" style="transform:translate(${(Math.sin(a) * 137).toFixed(1)}%,${(-Math.cos(a) * 137).toFixed(1)}%)">${ic('r-' + r)}${REACT[i]}</button>` }).join('')}</div></div>

<div class="lobby" hidden>${POSTER}<div class="in"><div class="mast"><h1 style="margin:0">${TITLE}</h1><p class="tagline">Drop into Saskatoon. Loot, build, be the last one standing.</p></div>
<div class="form"><div class="who"><label class="cap" for="rg-name">Your name</label><input type="text" id="rg-name" maxlength="20" autocomplete="off" spellcheck="false" placeholder="Name on your licence"></div>
<div class="modes" role="radiogroup" aria-label="Game"><button role="radio" data-mode="royale"><strong>Solo</strong>Everybody for themselves. Last one standing wins.</button><button role="radio" data-mode="squads"><strong>Squads</strong>Teams of three. Go down, and your squad brings you back.</button><button role="radio" data-mode="roam"><strong>Roam</strong>No storm, no winner. Loot, build and come back.</button></div>
<button class="go solo">Play now with bots</button>
<div class="cap rule friends">Play with friends</div><button class="make friends">Create a crew code</button><form class="join friends"><input type="text" maxlength="8" placeholder="Type a code" aria-label="Crew code" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"><button>Join</button></form>
<div class="crewbox" hidden style="display:grid;gap:inherit"><div class="code"><div><div class="cap">Crew code</div><b></b></div><button data-copy="code">Copy code</button></div><button data-copy="link">Copy link</button><div class="cap rule crewhead"></div><ul class="crew"></ul></div>
<button class="go start" hidden>Start now</button><p class="status" role="status"></p><p class="why" role="alert"></p><div class="foot"><button data-do="leave" class="back">Back to Bridge City</button><span>Map © OpenStreetMap</span></div></div>
<div class="ladder"><div class="cap">Your licences: earn better guns as you play</div><div class="steps">${steps}</div></div>
<div class="legend keysonly">${KEYS.filter((_, i) => i !== 7 && i !== 9 && i !== 10 && i !== 11 && i < 16).map(([t, k]) => `<div${t === 'Double jump' ? ' class="hi"' : ''}>${caps(k)} ${t}</div>`).join('')}</div>
<div class="legend thumbs" hidden><div>Left thumb: move</div><div>Right thumb: look</div><div class="hi">Jump, then jump again: double jump</div></div></div></div>

<div class="fin" role="dialog" aria-label="Match over" hidden><div class="cap"></div><div class="no"></div><h2></h2><div class="by"></div><div class="tally"><div><span class="cap">Beaten</span><b class="k"></b></div><div class="lic"><span class="cap">Licence</span><b class="l"></b></div></div><div class="next"><span></span><button class="bad" data-do="leave">Leave</button></div></div>`

export class UI {
  constructor(root = globalThis.document?.body) {
    this.fns = {}; this.panel = ''; this.v = null; this.shown = false; this.inLobby = false; this.inEnd = false; this.m = Object.create(null); this.A = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, k: 1, S: 1, u: 1, big: false }; this.R = 170; this.view = { x: AREA.x, z: AREA.z, zoom: 1 }; this.pt = [0, 0]; this.off = []; this.pick = 0; this.rows = []; this.lines = []; this.arcs = 0; this.t = 0; this.nextMap = 0; this.nextSlow = 0; this.toastEnd = 0
    this.sl = Array.from({ length: SLOTS }, () => ({ key: null, n: -1, lock: -1, sel: null })); this.ease = { use: [NaN, 0], reload: [NaN, 0], range: [NaN, 0], end: [NaN, 0] }
    if (typeof document === 'undefined' || !root) return
    const el = this.root = document.createElement('div'); el.className = 'rg'; el.innerHTML = '<style>' + css + '</style>' + markup; root.append(el)
    const $ = this.$ = q => el.querySelector(q), $$ = q => [...el.querySelectorAll(q)]
    this.touch = !!globalThis.matchMedia?.('(pointer:coarse)').matches; this.still = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const u = this.u = { hud: $('.hud'), frost: $('.frost'), low: $('.low'), scope: $('.scope'), aimer: $('.aimer'), mark: $('.mark'), arcs: $$('.arc'), ring: $('.ring'), ringP: $('.ring .p'), busy: $('.busy'), needs: $('.needs'), needsT: $('.needs span'), roam: $('.meter .roam'), fps: $('.meter .fps'), ms: $('.meter .ms'), range: $('.test.range'), rangeT: $('.range strong'), pips: $$('.pips u'), rangeB: $('.range .bar u'), office: $('.test.office'), officeB: $('.office .bar u'), cold: $('.cold'), coldT: $('.cold strong'), soon: $('.soon'), soonT: $('.soon strong'), radar: $('.radar'), bz: $('.bz'), bzT: $('.bz b'), left: $('.left'), kills: $('.kills'), feed: $('.feed'), toast: $('.toast'), prompt: $('.prompt'), pk: $('.prompt kbd'), pt: $('.prompt strong'), ps: $('.prompt span'), bl: $('.bl'), chat: $('.chat'), say: $('.say'), sayI: $('.say input'), card: $('.card'), lics: $$('.card>div'), h: $('.vit .h'), hb: $$('.vit .h u'), ht: $('.vit .h b'), sb: $$('.vit .s u'), st: $('.vit .s b'), watch: $('.watch'), watchT: $('.watch strong'), watchC: $('.watch .cap'), squad: $('.squad'), squadH: $('.squad .cap'), squadL: $('.squad ul'), squadR: $('.squad .re'), marks: $('.marks'), build: $('.build'), pieces: $$('.build>div'), held: $('.held b'), heldS: $('.held span'), slots: $$('.slot').map(b => ({ b, use: b.querySelector('use'), n: b.querySelector('.n'), no: b.querySelector('.no span'), em: b.querySelector('.no em') })), mats: $$('.mats>div').map(b => ({ b, n: b.querySelector('b') })), ammo: $('.ammo'), am: $('.ammo b'), ar: $('.ammo small'), kind: $('.kind'), shots: $('.shots'), lobby: $('.lobby'), fin: $('.fin'), when: $('.when'), stormy: $$('.stormy'), name: $('#rg-name'), join: $('.join input') }
    this.rc = $('.radar canvas'); this.rg = this.rc.getContext('2d'); this.mc = $('.paper canvas'); this.mg = this.mc.getContext('2d'); this.panels = Object.fromEntries($$('[data-panel]').map(p => [p.dataset.panel, p])); this.cells = $$('.cell').map(b => ({ b, use: b.querySelector('use'), n: b.querySelector('.n'), t: b.querySelector('strong'), s: b.querySelector('em') }))
    $('.legend.thumbs').hidden = !this.touch; if (this.touch) $('.keys').parentNode.hidden = true
    this.bind($, $$); this.size()
  }
  // ---- plumbing
  on(e, fn) { (this.fns[e] ??= []).push(fn); return this }
  emit(e, ...a) { for (const f of this.fns[e] ?? []) f(...a) }
  listen(o, e, fn, opt) { o.addEventListener(e, fn, opt); this.off.push(() => o.removeEventListener(e, fn, opt)) }
  is(k, v) { if (this.m[k] === v) return false; this.m[k] = v; return true } // true when it changed
  text(k, el, v) { if (this.is(k, v)) el.textContent = v }
  hide(k, el, v) { if (this.is(k, v)) el.hidden = v }
  cls(k, el, c, v) { if (this.is(k, v)) el.classList.toggle(c, v) }
  size() { this.H = innerHeight; this.W = innerWidth; this.k = clamp(Math.min(this.W * .000668, this.H * .00119), .85, 1.7); this.resized = true; this.m.gap = NaN }
  get typing() { const a = this.root && document.activeElement; return !!a && a.tagName === 'INPUT' && a.type === 'text' && this.root.contains(a) }
  get blocking() { return this.inLobby || this.inEnd || !!this.panel && this.panel !== 'chat' }
  dispose() { for (const f of this.off) f(); this.off.length = 0; this.root?.remove(); this.root = null; this.fns = {} }
  show(on) { if (!this.root) return; this.shown = !!on; this.u.hud.hidden = !on; this.resized = true; if (!on && this.panel) this.open(this.panel, false) }

  bind($, $$) {
    const u = this.u, el = this.root
    this.listen(window, 'resize', () => this.size()); this.listen(window, 'keydown', e => this.key(e), true)
    this.listen(window, 'mousemove', e => this.steer(e)); this.listen(window, 'mousedown', e => { if (this.panel === 'react' && document.pointerLockElement && this.sector >= 0) { e.stopImmediatePropagation(); this.react(this.sector) } }, true)
    // a press on a panel must not reach the game's own mouse and key handlers behind it
    for (const p of [...Object.values(this.panels), u.lobby, u.fin]) for (const t of ['pointerdown', 'mousedown', 'wheel', 'touchstart']) p.addEventListener(t, e => e.stopPropagation(), { passive: true })
    el.addEventListener('click', e => {
      const b = e.target.closest?.('button'); if (!b || b.disabled) return
      if ('close' in b.dataset) return this.open(this.panel, false)
      if (b.dataset.open) return this.open(b.dataset.open, true)
      if (b.dataset.zoom) return this.zoom(b.dataset.zoom > 0 ? 1.6 : 1 / 1.6)
      if (b.dataset.view) return this.emit('setting', 'view', b.dataset.view)
      if (b.dataset.r) return this.react(+b.dataset.r)
      if (b.dataset.mode) return this.setMode(b.dataset.mode)
      if (b.dataset.copy) return this.copy(b)
      const d = b.dataset.do
      if (d === 'leave') this.emit('leave')
      else if (d === 'quit') { if (this.sure) { this.open('menu', false); this.emit('leave') } else { this.sure = true; b.textContent = 'Sure? Press again to leave' } }
      else if (d === 'drop' && this.pick) { this.emit('drop', this.pick); this.choose(0) }
    })
    for (const p of Object.values(this.panels)) p.addEventListener('click', e => { if (e.target === p && !this.dragged) this.open(this.panel, false) })
    for (const i of $$('[data-panel=menu] input')) i.addEventListener('input', () => this.emit('setting', i.name, +i.value))
    u.say.addEventListener('submit', e => { e.preventDefault(); this.send() }); u.sayI.addEventListener('blur', () => { if (this.panel === 'chat') this.open('chat', false) })
    if (this.touch) { u.slots.forEach((s, i) => s.b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.emit('select', i) })); u.radar.addEventListener('click', () => this.open('map', true)) }
    // the bag: drag onto another slot to swap, out of the bag to drop, or press one and then the other
    for (const c of this.cells) c.b.addEventListener('click', () => { if (this.dragged) return; const i = +c.b.dataset.i; if (this.pick && this.pick !== i) { this.emit('swap', this.pick, i); this.choose(0) } else this.choose(this.pick === i || !this.v?.slots?.[i] ? 0 : i) })
    const box = $('[data-panel=inv] .box'); let from = 0, x0 = 0, y0 = 0, ghost = null, over = null
    const at = e => { const n = document.elementFromPoint(e.clientX, e.clientY); return n?.closest?.('.cell:not(:disabled)') ?? null }, end = () => { ghost?.remove(); over?.classList.remove('over'); ghost = over = null; from = 0 }
    box.addEventListener('pointerdown', e => { const c = e.target.closest('.cell'), i = +c?.dataset.i || 0; this.dragged = false; if (!i || !this.v?.slots?.[i] || e.button) return; from = i; x0 = e.clientX; y0 = e.clientY })
    this.listen(window, 'pointermove', e => { if (!from) return; if (!ghost) { if (Math.hypot(e.clientX - x0, e.clientY - y0) < 8) return; const k = this.v?.slots?.[from]?.key; if (!k || !HAS(k)) return end(); this.dragged = true; ghost = document.createElement('div'); ghost.className = 'ghost'; ghost.innerHTML = ic(k); el.append(ghost); this.choose(0) } ghost.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; const c = at(e); if (c !== over) { over?.classList.remove('over'); over = c; if (c && +c.dataset.i !== from) c.classList.add('over') } })
    this.listen(window, 'pointerup', e => { if (!from) return; const a = from, c = ghost && at(e), r = ghost && box.getBoundingClientRect(); if (ghost) { if (c) { if (+c.dataset.i !== a) this.emit('swap', a, +c.dataset.i) } else if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) this.emit('drop', a); setTimeout(() => { this.dragged = false }) } end() })
    this.listen(window, 'pointercancel', end)
    // the map: drag moves, wheel and buttons zoom, a clean press marks a spot
    const ps = new Map(), mc = this.mc, V = this.view; let moved = 0, gap = 0
    mc.addEventListener('pointerdown', e => { mc.setPointerCapture(e.pointerId); ps.set(e.pointerId, [e.clientX, e.clientY]); if (ps.size === 1) moved = 0; gap = 0 })
    mc.addEventListener('pointermove', e => { const p = ps.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1], w = mc.clientWidth || 1, m = this.span() / w; p[0] = e.clientX; p[1] = e.clientY; moved += Math.hypot(dx, dy); if (ps.size === 2) { const [a, b] = [...ps.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) this.zoom(g / gap); gap = g } else if (moved > 6) { V.x -= dx * m; V.z -= dy * m; this.keep() } })
    mc.addEventListener('pointerup', e => { if (ps.delete(e.pointerId) && !ps.size && moved <= 6 && !e.button) { const r = mc.getBoundingClientRect(), s = this.span(); this.emit('ping', V.x + ((e.clientX - r.left) / r.width - .5) * s, V.z + ((e.clientY - r.top) / r.height - .5) * s) } }); mc.addEventListener('pointercancel', e => ps.delete(e.pointerId))
    mc.addEventListener('wheel', e => { e.preventDefault(); this.zoom(e.deltaY < 0 ? 1.18 : 1 / 1.18) }, { passive: false })
    for (const c of $$('[data-pin]')) { c.width = c.height = 52; const g = c.getContext('2d'); g.translate(26, 26); pin(g, c.dataset.pin, 0, 0, 17, 0, '#5fd38a') }
    // the lobby
    $('.solo').onclick = () => this.play('solo', ''); $('.start').onclick = () => this.emit('start'); $('.make').onclick = () => this.play(this.lob.canLobby ? 'lobby' : 'room', newCode(), true)
    $('.join').addEventListener('submit', e => { e.preventDefault(); const c = u.join.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!CODE.test(c)) return this.why('A crew code is 6 letters and numbers, like K7M2PX.', true); this.play(this.lob.canLobby ? 'lobby' : 'room', c, false) })
    u.join.addEventListener('input', () => this.why('')); this.lob = {}; this.sq = []; this.mode = 'royale'
  }
  key(e) {
    if (this.panel === 'chat') { if (e.code === 'Escape' || e.code === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); if (e.isComposing || e.repeat) return; e.code === 'Enter' ? this.send() : this.open('chat', false) } return }
    const p = this.panel; if (!p) return
    if (e.code === 'Escape' || e.code === { map: 'KeyM', inv: 'Tab', react: 'KeyB' }[p]) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) this.open(p, false) }
    else if (p === 'react' && /^Digit[1-6]$/.test(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); this.react(+e.code[5] - 1) }
    else if (p === 'inv' && (e.code === 'Delete' || e.code === 'Backspace') && this.pick) { this.emit('drop', this.pick); this.choose(0) }
    else if (e.code === 'Tab') { const f = [...this.panels[p].querySelectorAll('button:not(:disabled),input')].filter(b => b.offsetParent), a = document.activeElement; if (!f.length) return; if (e.shiftKey ? a === f[0] || !f.includes(a) : a === f.at(-1) || !f.includes(a)) { e.preventDefault(); f.at(e.shiftKey ? -1 : 0).focus() } }
  }
  // ---- panels
  open(name, on) {
    if (!this.root) return; on ??= this.panel !== name; const u = this.u
    if (on === (this.panel === name)) return
    // the key that closed a panel may also reach the game as "open it": ignore that echo
    if (on && this.shut === name && performance.now() - this.shutAt < 180) return
    if (on && this.panel) this.open(this.panel, false)
    if (name === 'chat') { u.say.hidden = !on; u.bl.classList.toggle('open', on); this.panel = on ? 'chat' : ''; if (on) { u.sayI.value = ''; u.sayI.focus() } else u.sayI.blur() }
    else {
      const p = this.panels[name]; if (!p) return; p.hidden = !on; this.panel = on ? name : ''
      if (on) { this.sure = false; this.sector = -1; this.sx = this.sy = 0; if (name === 'menu') this.$('[data-do=quit]').textContent = 'Leave match'; if (name === 'inv') this.choose(0); if (name === 'map') { this.resized = true; this.nextMap = 0; this.view.zoom = 1; this.view.x = AREA.x; this.view.z = AREA.z } if (!this.touch) (p.querySelector('[data-close]') ?? p.querySelector('button'))?.focus({ preventScroll: true, focusVisible: false }) } else if (this.root.contains(document.activeElement)) document.activeElement.blur()
    }
    if (!on) { this.shut = name; this.shutAt = performance.now(); this.emit('closed', name) }
  }
  openChat(on = true) { this.open('chat', on) } openMap(on) { this.open('map', on) } openInventory(on) { this.open('inv', on) } openMenu(on) { this.open('menu', on) } openReact(on) { if (on === false && this.panel === 'react' && this.sector >= 0) this.react(this.sector); else this.open('react', on) } // letting go of the key sends what the mouse points at
  send() { const t = cleanText(this.u.sayI.value, 160); this.open('chat', false); if (t) this.emit('chat', t) }
  react(i) { this.open('react', false); this.emit('react', i) }
  // with the mouse still captured by the game the wheel follows its movement
  steer(e) { if (this.panel !== 'react' || !document.pointerLockElement) return; this.sx = clamp(this.sx + e.movementX, -90, 90); this.sy = clamp(this.sy + e.movementY, -90, 90); const s = Math.hypot(this.sx, this.sy) < 24 ? -1 : (Math.round(Math.atan2(this.sx, -this.sy) / Math.PI * 3) + 6) % 6; if (s !== this.sector) { this.sector = s; for (const b of this.panels.react.querySelectorAll('button')) b.classList.toggle('on', +b.dataset.r === s) } }
  settings(o) { if (!this.root || !o) return; for (const k of ['sensitivity', 'volume']) if (Number.isFinite(o[k])) this.$(`[name=${k}]`).value = o[k] }
  choose(i) { this.pick = i; this.cells.forEach((c, j) => c.b.classList.toggle('pick', !!i && j === i)); this.$('[data-do=drop]').disabled = !i; const s = i && this.v?.slots?.[i], w = s && own(WEAPONS, s.key); this.$('.under p').textContent = !s ? this.touch ? 'Tap a slot, then another to swap them.' : 'Drag to swap, or click one slot and then another. Drag it out of the bag to drop it.' : w ? `${w.name}. ${w.type}. ${need(w.lic > (this.v.lic | 0) ? w.lic : 0) || 'You may fire it'}. Pick another slot to swap.` : `${own(ITEMS, s.key)?.name ?? 'Item'}. Pick another slot to swap.` }

  // ---- short messages
  toast(text, sub = '', kind = 'info') { if (!this.root) return; const t = this.u.toast; t.className = 'toast ' + (['good', 'bad'].includes(kind) ? kind : ''); t.children[0].textContent = cleanText(text, 80); t.children[1].textContent = cleanText(sub, 140); t.hidden = false; this.toastEnd = this.t + 3.2 }
  feed(parts, kind) {
    if (!this.root || !parts) return; if (parts.text !== undefined && !Array.isArray(parts)) { kind ??= parts.kind; parts = parts.text }
    const r = document.createElement('div'); if (kind === 'good' || kind === 'bad') r.className = kind
    for (const p of Array.isArray(parts) ? parts : [parts]) {
      if (p && typeof p === 'object' && (p.w !== undefined || p.icon)) { const k = p.icon ?? p.w; if (k === 'flake' || k === 'beat' || typeof k === 'string' && HAS(k)) r.insertAdjacentHTML('beforeend', ic(k || 'stick')); continue }
      const s = document.createElement('span'); s.textContent = cleanText(p?.text ?? p?.name ?? (typeof p === 'object' ? '' : p), 90); if (p?.color) s.style.color = tint(p.color); r.append(s)
    }
    this.u.feed.append(r); this.rows.push({ el: r, t: this.t }); while (this.rows.length > 5) this.rows.shift().el.remove()
  }
  chat(name, text, kind = '', color) {
    if (!this.root) return; const p = document.createElement('p'), t = document.createElement('span'); if (kind === 'system') p.className = 'system'
    if (name) { const b = document.createElement('b'); b.textContent = cleanText(name, 24); b.style.color = tint(color, GOLD); p.append(b) } t.textContent = cleanText(text, 200); p.append(t)
    this.u.chat.append(p); this.lines.push({ el: p, t: this.t }); while (this.lines.length > 7) this.lines.shift().el.remove()
  }
  hit(head, shield) { if (!this.root) return; const m = this.u.mark; m.setAttribute('class', 'mark' + (head ? ' head' : shield ? ' shield' : '')); m.animate(this.still ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: `scale(${head ? 1.5 : 1.15})` }, { opacity: 1, transform: 'scale(.8)', offset: .35 }, { opacity: 0, transform: 'scale(.8)' }], { duration: head ? 330 : 240 }) }
  hurt(angle) { if (!this.root) return; const a = this.u.arcs[this.arcs++ % 4], r = `rotate(${(num(angle) * 180 / Math.PI).toFixed(0)}deg)`; a.animate([{ opacity: 1, transform: r }, { opacity: 1, transform: r, offset: .5 }, { opacity: 0, transform: r }], { duration: 1100 }) }

  // ---- every frame
  update(dt, v) {
    if (!this.root) return; dt = clamp(num(dt), 0, .25); this.t += dt; const now = this.t
    if (now >= this.nextSlow) { this.nextSlow = now + .25; this.slow(v) }
    if (this.inEnd) this.endTick(dt)
    if (!v) return; this.v = v; if (!this.shown) return
    const u = this.u, lic = clamp(v.lic | 0, 0, 2), alive = v.alive !== false && !v.spectate, sel = clamp(v.sel | 0, 0, SLOTS - 1), slot = v.slots?.[sel], key = slot?.key ?? (sel ? null : ''), w = own(WEAPONS, key), food = own(ITEMS, key), locked = !!w && w.lic > lic
    // health and shield
    const hp = clamp(Math.ceil(num(v.hp)), 0, HP), sh = clamp(Math.ceil(num(v.shield)), 0, SHIELD)
    if (this.is('hp', hp)) { u.ht.textContent = hp; for (const b of u.hb) b.style.transform = `scaleX(${hp / HP})`; u.h.classList.toggle('lo', hp < 30) } if (this.is('sh', sh)) { u.st.textContent = sh; for (const b of u.sb) b.style.transform = `scaleX(${sh / SHIELD})` }
    this.cls('low', u.low, 'on', alive && hp > 0 && hp < 30); this.cls('dead', u.hud, 'dead', !alive); this.cls('making', u.hud, 'making', !!v.building)
    if (this.is('out', !!v.outside && alive)) { if (this.m.out && !this.iced) this.ice(); u.frost.classList.toggle('on', this.m.out); u.hud.classList.toggle('cool', this.m.out); u.cold.hidden = !this.m.out }
    if (this.m.out && v.storm) this.text('cold', u.coldT, Math.max(0, Math.round((Math.hypot(num(v.x) - v.storm.x, num(v.z) - v.storm.z) - v.storm.r) / 5) * 5) + ' m to safety')
    // hotbar
    for (let i = 0; i < SLOTS; i++) this.slot(i, i ? v.slots?.[i] : null, i === sel, lic)
    if (this.is('heldK', key)) { u.held.textContent = w?.name ?? food?.name ?? (sel ? '' : STICK.name); const r = w ?? food; u.heldS.textContent = r ? RARITY[r.rarity].name : ''; u.heldS.style.setProperty('--r', r ? RARITY[r.rarity].color : '#0000'); u.kind.textContent = w ? AMMO[w.ammo].name : food ? 'In the bag' : ''; u.shots.style.visibility = w || food ? '' : 'hidden' }
    const mag = w ? num(slot.mag) : food ? num(slot.n) : 0, pool = w ? num(v.ammo?.[w.ammo]) : -1
    if (this.is('mag', mag)) u.am.textContent = mag; if (this.is('pool', pool)) u.ar.textContent = pool < 0 ? '' : '/ ' + pool; this.cls('dry', u.ammo, 'dry', !!w && !mag)
    for (let i = 0; i < 3; i++) { const n = num(v.mats?.[i]) | 0, m = u.mats[i]; if (this.is('mt' + i, n)) { m.n.textContent = n; m.b.classList.toggle('out', n < BUILD_COST) } this.cls('mo' + i, m.b, 'on', (v.mat | 0) === i) }
    this.hide('build', u.build, !v.building || !alive); if (v.building) for (let i = 0; i < 4; i++) this.cls('pc' + i, u.pieces[i], 'on', (v.piece | 0) === i)
    // licence card
    if (this.is('lic', lic)) { const up = this.licWas !== undefined && lic > this.licWas; this.licWas = lic; u.lics.forEach((d, i) => { d.classList.toggle('on', i <= lic); d.querySelector('use').setAttribute('href', i <= lic ? '#rgi-tick' : '#rgi-lock') }); for (const s of this.root.querySelectorAll('.step')) s.classList.toggle('has', +s.dataset.lic <= lic); u.card.classList.remove('up'); if (up && !this.still) { u.card.classList.add('up'); u.card.addEventListener('animationend', () => u.card.classList.remove('up'), { once: true }) } }
    // crosshair: the gap is the real cone of the shot on this screen
    const scoped = !!(v.scope && v.aim && alive); this.cls('scope', u.scope, 'on', scoped); this.cls('scoped', u.aimer, 'scoped', scoped); this.cls('no', u.aimer, 'no', locked); this.cls('stick', u.aimer, 'stick', !w || !!v.building)
    const fov = num(v.fov) || (v.aim && w ? w.zoom : 74), gap = Math.round(Math.tan(clamp(num(v.spread), 0, .5)) / Math.tan(fov * Math.PI / 360) * this.H + 24 * this.k) / 2; if (this.is('gap', gap)) u.aimer.style.setProperty('--g', gap + 'px')
    this.hide('needs', u.needs, !locked); if (locked) this.text('needsT', u.needsT, need(w.lic))
    // eating and reloading
    const use = own(ITEMS, v.use?.key), ul = use ? this.count('use', num(v.use.left), dt) : this.count('use', 0, dt), rl = this.count('reload', num(v.reload), dt), total = use ? num(v.use.secs, use.secs) || use.secs : w?.reload ?? 1, busy = alive && (use ? ul > 0 : rl > 0)
    if (this.is('busy', busy)) { u.ring.toggleAttribute('hidden', !busy); u.busy.hidden = !busy } if (busy) { const f = Math.round(clamp(1 - (use ? ul : rl) / total, 0, 1) * 200) / 2; if (this.is('ring', f)) u.ringP.setAttribute('stroke-dasharray', f + ' 100'); if (this.is('busyT', use ? use.name : 'Reload')) u.busy.textContent = this.m.busyT }
    // numbers under the round map
    const royale = v.mode !== 'roam', st = royale ? v.storm : null; this.text('left', u.left, num(v.left) | 0); this.text('kills', u.kills, num(v.kills) | 0); this.hide('roam', u.roam, royale); this.hide('bz', u.bz, !st)
    if (st) { this.text('bzT', u.bzT, this.time('bzS', num(v.stormLeft, num(st.left)))); this.cls('bzM', u.bz, 'move', !!(v.stormMoving ?? st.moving)) }
    // range test, office, prompt, spectating
    const rt = v.range; this.hide('range', u.range, !rt); if (rt) { const n = num(rt.n) | 0, of = num(rt.of, RANGE.hits) | 0, left = this.count('range', num(rt.left), dt); if (this.is('rn', n) | this.is('ro', of)) { u.rangeT.textContent = `${n} of ${of} hit`; u.pips.forEach((p, i) => { p.classList.toggle('on', i < n); p.hidden = i >= of }) } const f = Math.round(clamp(left / RANGE.secs, 0, 1) * 200) / 200; if (this.is('rf', f)) u.rangeB.style.transform = `scaleX(${f})` }
    const soon = v.phase === 'warmup' ? Math.ceil(num(v.phaseLeft)) : 0; if (this.is('soon', soon)) { u.soon.hidden = soon <= 0; u.soonT.textContent = 'Plane leaves in ' + soon }
    this.hide('office', u.office, !v.office); if (v.office) { const f = Math.round(clamp(num(v.office.f), 0, 1) * 200) / 200; if (this.is('of', f)) u.officeB.style.transform = `scaleX(${f})` }
    const q = alive || v.prompt?.always ? v.prompt : null; this.hide('prompt', u.prompt, !q); if (q) { this.text('pk', u.pk, this.touch ? 'Use' : String(q.key ?? 'E')); this.text('pt', u.pt, String(q.text ?? '')); this.text('ps', u.ps, String(q.sub ?? '')); this.cls('pb', u.prompt, 'bad', !!q.bad) }
    this.hide('watch', u.watch, !v.spectate); if (v.spectate && this.is('watchS', v.spectate)) u.watchT.textContent = cleanText(v.spectate, 24); const bk = Math.ceil(num(v.back)); if (v.spectate !== undefined && this.is('watchB', bk)) u.watchC.textContent = bk > 0 ? 'Back in ' + bk + ', watching' : 'Watching'
    this.squad(v)
    if (this.panel === 'inv') this.bag(v, lic); if (this.panel === 'menu' && this.is('view', v.view)) for (const b of this.root.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', b.dataset.view === v.view)
    if (now >= this.nextMap) { this.nextMap = now + .05; if (v.map) { if (this.resized) this.fit(); this.base(v); if (this.panel === 'map') this.atlas(v, st); else this.radar(v, st) } }
  }
  // my squad: who they are, how they are, where they are
  squad(v) {
    const q = v.squad, u = this.u; this.hide('sq', u.squad, !q); this.hide('sqm', u.marks, !q); if (!q) return
    if (this.is('sqH', q.name + q.left)) u.squadH.textContent = `${q.name}, ${q.left} ${q.left === 1 ? 'squad' : 'squads'} left`
    const c = Math.ceil(num(q.closes)); if (this.is('sqR', c)) { u.squadR.textContent = c > 0 ? 'Redeploy closes in ' + clock(c) : 'Redeploy is closed'; u.squadR.classList.toggle('shut', c <= 0) }
    while (this.sq.length < q.list.length) { const li = document.createElement('li'), m = document.createElement('div'); li.innerHTML = '<b></b><em></em><span class="s"><u></u></span><span class="h"><u></u></span>'; m.innerHTML = '<b></b><span></span><i></i>'; u.squadL.append(li); u.marks.append(m); this.sq.push({ li, n: li.children[0], e: li.children[1], s: li.querySelector('.s u'), h: li.querySelector('.h u'), m, mn: m.children[0], md: m.children[1] }) }
    for (let i = 0; i < this.sq.length; i++) {
      const r = this.sq[i], e = q.list[i]; this.hide('sl' + i, r.li, !e); this.hide('sm' + i, r.m, !e?.on); if (!e) continue
      if (this.is('sn' + i, e.name)) r.n.textContent = r.mn.textContent = cleanText(e.name, 20); if (this.is('sc' + i, e.color)) { r.li.style.setProperty('--c', tint(e.color, GOLD)); r.m.style.setProperty('--c', tint(e.color, GOLD)) }
      const hp = e.alive ? clamp(Math.ceil(num(e.hp)), 0, HP) : 0, sh = e.alive ? clamp(Math.ceil(num(e.shield)), 0, SHIELD) : 0; if (this.is('sh' + i, hp)) r.h.style.transform = `scaleX(${hp / HP})`; if (this.is('ss' + i, sh)) r.s.style.transform = `scaleX(${sh / SHIELD})`
      const b = Math.ceil(num(e.back)); this.text('se' + i, r.e, e.alive ? hp + (sh ? ' + ' + sh : '') : b > 0 ? 'Back in ' + b : 'Out'); this.cls('so' + i, r.li, 'out', !e.alive)
      if (e.on) { this.text('sd' + i, r.md, Math.round(num(e.dist)) + ' m'); this.cls('sg' + i, r.m, 'edge', !!e.edge); r.m.style.transform = `translate(${(num(e.sx) * this.W).toFixed(1)}px,${(num(e.sy) * this.H).toFixed(1)}px)` }
    }
  }
  // a number the game refreshes a few times a second, counted down smoothly in between
  count(k, x, dt) { const e = this.ease[k]; if (e[0] !== x) { e[0] = x; e[1] = x } else e[1] = Math.max(0, e[1] - dt); return e[1] }
  time(k, s) { const n = Math.max(0, Math.ceil(s)); if (this.is(k, n)) this.m[k + 'T'] = clock(n); return this.m[k + 'T'] }
  slot(i, s, on, lic) {
    const o = this.sl[i], d = this.u.slots[i], key = i ? s?.key ?? null : '', w = own(WEAPONS, key), f = own(ITEMS, key)
    if (o.key !== key) { o.key = key; o.n = -1; o.lock = -1; const ok = key !== null && HAS(key); if (ok) d.use.setAttribute('href', '#rgi-' + (key || 'stick')); else d.use.removeAttribute('href'); d.b.classList.toggle('nil', !ok); const r = w ?? f; r ? d.b.style.setProperty('--r', RARITY[r.rarity].color) : d.b.style.removeProperty('--r') }
    const n = w ? num(s.mag) : f ? num(s.n) : 0; if (o.n !== n) { o.n = n; d.n.textContent = w || f ? n : '' }
    const lock = w && w.lic > lic ? w.lic : 0; if (o.lock !== lock) { o.lock = lock; d.b.classList.toggle('lock', !!lock); d.no.textContent = LIC[lock]; d.em.textContent = lock === 2 ? 'PROH' : LIC[lock] }
    if (o.sel !== on) { o.sel = on; d.b.classList.toggle('sel', on) }
  }
  bag(v, lic) {
    for (let i = 0; i < SLOTS; i++) { const s = i ? v.slots?.[i] : null, key = i ? s?.key ?? null : '', w = own(WEAPONS, key), f = own(ITEMS, key), c = this.cells[i], n = w ? num(s.mag) : f ? num(s.n) : 0; if (!(this.is('bk' + i, key) | this.is('bn' + i, n) | this.is('bl' + i, lic))) continue
      const ok = key !== null && HAS(key), r = w ?? f; ok ? c.use.setAttribute('href', '#rgi-' + (key || 'stick')) : c.use.removeAttribute('href'); r ? c.b.style.setProperty('--r', RARITY[r.rarity].color) : c.b.style.removeProperty('--r')
      c.n.textContent = w ? n + ' / ' + w.mag : f ? '× ' + n : ''; c.t.textContent = i ? r?.name ?? 'Empty' : STICK.name; const no = w && w.lic > lic; c.s.textContent = no ? ['', 'RPAL needed', 'Papers needed'][w.lic] : w ? w.type : f ? [f.heal && '+' + f.heal + ' health', f.shield && '+' + f.shield + ' shield'].filter(Boolean).join(', ') : i ? '' : 'Always with you'; c.s.classList.toggle('need', !!no) }
    for (const k in AMMO) { const n = num(v.ammo?.[k]) | 0; if (this.is('ba' + k, n)) this.$(`[data-ammo=${k}] b`).textContent = n }
  }
  slow(v) { // four times a second: things that fade, and the small print
    const u = this.u, t = this.t; if (!u.toast.hidden && t > this.toastEnd) u.toast.hidden = true
    while (this.rows.length && t - this.rows[0].t > 8) this.rows.shift().el.remove(); for (const r of this.rows) if (!r.out && t - r.t > 7) { r.out = true; r.el.classList.add('gone') }
    for (const r of this.lines) if (!r.out && t - r.t > 10) { r.out = true; r.el.classList.add('gone') }
    if (v && this.shown) { this.text('fps', u.fps, v.fps ? Math.round(num(v.fps)) + ' fps' : ''); this.text('ms', u.ms, v.ping ? Math.round(num(v.ping)) + ' ms' : '') }
  }
  // frost flowers round the edge of the screen, drawn once
  ice() {
    this.iced = true; const c = this.u.frost, W = c.width = Math.min(960, this.W), H = c.height = Math.round(W * this.H / this.W), g = c.getContext('2d'), r = mulberry(7), R = Math.hypot(W, H) / 2, e = g.createRadialGradient(W / 2, H / 2, R * .46, W / 2, H / 2, R); e.addColorStop(0, '#e6f5ff00'); e.addColorStop(.55, '#dff1ff70'); e.addColorStop(1, '#f4fbfff0'); g.fillStyle = e; g.fillRect(0, 0, W, H); g.lineCap = 'round'
    const fern = (x, y, a, L, n) => { const s = L / 9; g.lineWidth = n ? 1.7 : 1; g.strokeStyle = n ? '#ffffffb8' : '#ffffff80'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); if (L > 7) for (let i = 1; i < 9; i++) for (const d of [-1, 1]) fern(x + Math.cos(a) * s * i, y + Math.sin(a) * s * i, a + d * 1.05, L * .34 * (1 - i / 10), 0) }
    for (let i = 0; i < 74; i++) { const q = r() * 2 * (W + H), x = q < W ? q : q < W + H ? W : q < 2 * W + H ? q - W - H : 0, y = q < W ? 0 : q < W + H ? q - W : q < 2 * W + H ? H : q - 2 * W - H; fern(x, y, Math.atan2(H / 2 - y, W / 2 - x) + (r() - .5) * 1.5, H * (.06 + r() * r() * .22), 1) }
  }
  // ---- maps
  fit() { this.resized = false; const d = Math.min(2, devicePixelRatio || 1); for (const c of [this.rc, this.mc]) { const s = Math.round(c.clientWidth * d); if (s && c.width !== s) c.width = c.height = s } this.dpr = d }
  // our piece of the city map, once, in brighter colours
  base(v) {
    if (this.src === v.map) return; this.src = v.map; const s = num(v.mapScale, .34), b = v.mapBounds ?? { minX: 0, minZ: 0 }; if (v.map.toned) { this.city = { c: v.map, x: b.minX, z: b.minZ, w: v.map.width / s, h: v.map.height / s }; return }
    const r = AREA.r + 170, x0 = Math.max(AREA.x - r, b.minX), z0 = Math.max(AREA.z - r, b.minZ), x1 = Math.min(AREA.x + r, b.minX + v.map.width / s), z1 = Math.min(AREA.z + r, b.minZ + v.map.height / s), c = document.createElement('canvas'), g = c.getContext('2d')
    c.width = Math.max(1, Math.round((x1 - x0) * s)); c.height = Math.max(1, Math.round((z1 - z0) * s)); g.drawImage(v.map, Math.round((x0 - b.minX) * s), Math.round((z0 - b.minZ) * s), c.width, c.height, 0, 0, c.width, c.height)
    tone(g, c); this.city = { c, x: x0, z: z0, w: x1 - x0, h: z1 - z0 }
  }
  span() { return (AREA.r + 60) * 2 / this.view.zoom } // metres across the big map
  keep() { const V = this.view, m = AREA.r + 60 - this.span() / 2; V.x = clamp(V.x, AREA.x - m, AREA.x + m); V.z = clamp(V.z, AREA.z - m, AREA.z + m) }
  zoom(f) { this.view.zoom = clamp(this.view.zoom * f, 1, 5); this.keep() }
  radar(v, st) {
    const S = this.rc.width, A = this.A, high = v.mover ? v.mover === 'plane' || v.mover === 'dive' || v.mover === 'glide' : v.phase === 'plane' || v.phase === 'air', yaw = num(v.yaw); this.R += ((high ? 540 : 165) - this.R) * .14
    const k = S / 2 / this.R, c = Math.cos(yaw) * k, s = Math.sin(yaw) * k, x = num(v.x), z = num(v.z); A.a = c; A.b = -s; A.c = s; A.d = c; A.e = S / 2 - c * x - s * z; A.f = S / 2 + s * x - c * z; A.k = k; A.S = S; A.u = S / 212; A.big = false; this.paint(this.rg, v, st)
    const g = this.rg, r = S / 2 - 13 * A.u, nx = S / 2 - Math.sin(yaw) * r, ny = S / 2 - Math.cos(yaw) * r; g.fillStyle = INK; g.beginPath(); g.arc(nx, ny, 10.5 * A.u, 0, 7); g.fill(); g.fillStyle = GOLD; g.font = `700 ${Math.round(15 * A.u)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', nx, ny + A.u)
  }
  atlas(v, st) {
    const S = this.mc.width, A = this.A, V = this.view, k = S / this.span(); A.a = A.d = k; A.b = A.c = 0; A.e = S / 2 - V.x * k; A.f = S / 2 - V.z * k; A.k = k; A.S = S; A.u = this.dpr * Math.max(.8, Math.min(1.25, this.k)); A.big = true; this.paint(this.mg, v, st)
    this.hide('stormy', this.u.stormy[0], !st); this.u.stormy[1].hidden = !st; this.text('when', this.u.when, st ? ((v.stormMoving ?? st.moving) ? 'Closing: ' : 'Blizzard in ') + this.time('whenS', num(v.stormLeft, num(st.left))) : '')
  }
  at(x, z) { const A = this.A; this.pt[0] = A.a * x + A.c * z + A.e; this.pt[1] = A.b * x + A.d * z + A.f; return this.pt }
  paint(g, v, st) {
    const A = this.A, { S, k, u, big } = A, c = this.city, yaw = num(v.yaw), full = 1e4; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#3d4f4e'; g.fillRect(0, 0, S, S); g.setTransform(A.a, A.b, A.c, A.d, A.e, A.f); g.drawImage(c.c, c.x, c.z, c.w, c.h)
    // beyond the playing field, then the Blizzard, then where it is going
    g.beginPath(); g.rect(-full, -full, full * 2, full * 2); g.arc(AREA.x, AREA.z, AREA.r, 0, 7); g.fillStyle = '#0b1511b0'; g.fill('evenodd')
    if (st) { g.beginPath(); g.rect(-full, -full, full * 2, full * 2); g.arc(st.x, st.z, Math.max(.1, st.r), 0, 7); g.fillStyle = '#bfe2ff94'; g.fill('evenodd'); g.beginPath(); g.arc(st.x, st.z, Math.max(.1, st.r), 0, 7); g.strokeStyle = INK; g.lineWidth = 7 * u / k; g.stroke(); g.strokeStyle = '#d8efff'; g.lineWidth = 4 * u / k; g.stroke()
      if (st.nr > 0 && Number.isFinite(st.nx)) { g.beginPath(); g.arc(st.nx, st.nz, st.nr, 0, 7); g.strokeStyle = '#0b1511a0'; g.lineWidth = 6 * u / k; g.stroke(); g.setLineDash([9 * u / k, 6 * u / k]); g.strokeStyle = GOLD; g.lineWidth = 3.4 * u / k; g.stroke(); g.setLineDash([])
        const dx = num(v.x) - st.nx, dz = num(v.z) - st.nz, d = Math.hypot(dx, dz); if (d > st.nr) { g.beginPath(); g.moveTo(v.x, v.z); g.lineTo(st.nx + dx / d * st.nr, st.nz + dz / d * st.nr); g.strokeStyle = '#ffffffd0'; g.lineWidth = 2.4 * u / k; g.stroke() } } }
    const p = v.plane; if (p && Number.isFinite(p.x0 + p.z0 + p.x1 + p.z1)) { g.beginPath(); g.moveTo(p.x0, p.z0); g.lineTo(p.x1, p.z1); g.strokeStyle = '#0b1511b0'; g.lineWidth = 8 * u / k; g.stroke(); g.setLineDash([16 * u / k, 9 * u / k]); g.strokeStyle = '#ffdf6b'; g.lineWidth = 4 * u / k; g.stroke(); g.setLineDash([]) }
    g.setTransform(1, 0, 0, 1, 0, 0); const o = this.pt, r = (big ? 13 : 9.5) * u, rim = S / 2 - 14 * u, mid = S / 2
    if (v.stands?.length) for (const s of v.stands) { this.at(num(s[2]), num(s[4])); pin(g, s[1] === 'office' ? 'office' : 'range', o[0], o[1], r) } else { for (const s of RANGES) { this.at(s[0], s[1]); pin(g, 'range', o[0], o[1], r) } for (const s of OFFICES) { this.at(s[0], s[1]); pin(g, 'office', o[0], o[1], r) } }
    if (v.drops) for (const s of v.drops) { this.at(num(s.x), num(s.z)); pin(g, 'drop', o[0], o[1], r) }
    if (big) this.names(g, u)
    const edge = () => { if (big) return false; const dx = o[0] - mid, dy = o[1] - mid, d = Math.hypot(dx, dy); if (d <= rim) return false; o[0] = mid + dx / d * rim; o[1] = mid + dy / d * rim; return true }
    if (v.pings) for (const s of v.pings) { this.at(num(s.x), num(s.z)); edge(); pin(g, 'ping', o[0], o[1], r, 0, tint(s.color, GOLD)) }
    if (v.others) for (const s of v.others) { this.at(num(s.x), num(s.z)); const far = edge(); if (far && !s.friend) continue; pin(g, s.friend ? 'friend' : 'foe', o[0], o[1], far ? r * .8 : r, big ? num(s.yaw) : num(s.yaw) - yaw, tint(s.color, '#5fd38a')); if (big && s.friend && s.name) label(g, cleanText(s.name, 20), o[0], o[1] - r * 1.9, 14 * u, tint(s.color, PAPER)) }
    if (v.alive !== false || !big) { this.at(num(v.x), num(v.z)); pin(g, 'me', o[0], o[1], r * 1.25, big ? yaw : 0) }
  }
  // place names, only where there is room; the first in the list win
  names(g, u) {
    const B = this.boxes ??= [], o = this.pt; let n = 0; const h = 15 * u; g.font = `700 ${h}px ${FONT}`; const free = (x, y, w) => { if (x < 4 || y < h || x + w > this.A.S - 4 || y > this.A.S - 4) return false; for (let i = 0; i < n; i += 4) if (x - 5 * u < B[i + 1] && x + w + 5 * u > B[i] && y - h < B[i + 3] && y > B[i + 2]) return false; return true }, take = (a, b, c, d) => { B[n++] = a; B[n++] = b; B[n++] = c; B[n++] = d }
    for (const s of this.v.stands?.length ? [] : RANGES.concat(OFFICES)) { this.at(s[0], s[1]); take(o[0] - h, o[0] + h, o[1] - h, o[1] + h) } if (this.v.stands) for (const s of this.v.stands) { this.at(num(s[2]), num(s[4])); take(o[0] - h, o[0] + h, o[1] - h, o[1] + h) }
    this.at(num(this.v.x), num(this.v.z)); take(o[0] - h, o[0] + h, o[1] - h, o[1] + h); if (this.v.others) for (const s of this.v.others) if (s.friend) { this.at(num(s.x), num(s.z)); const w = Math.min(20, s.name?.length ?? 0) * h * .27; take(o[0] - Math.max(h, w), o[0] + Math.max(h, w), o[1] - h * 2.3, o[1] + h) }
    const W = this.widths ??= {}, d = 7 * u
    for (const [t, x, z] of SITES) { this.at(x, z); const X = o[0], Y = o[1]; if (X < 0 || Y < 0 || X > this.A.S || Y > this.A.S) continue; const w = (W[t] ??= g.measureText(t).width / h) * h; g.fillStyle = PAPER; g.strokeStyle = INK; g.lineWidth = 2 * u; g.beginPath(); g.arc(X, Y, 3.6 * u, 0, 7); g.fill(); g.stroke()
      for (const [a, b] of [[X + d, Y + h * .36], [X - d - w, Y + h * .36], [X - w / 2, Y - d], [X - w / 2, Y + d + h * .8], [X + d, Y - h * .7], [X + d, Y + h * 1.4], [X - d - w, Y - h * .7], [X - d - w, Y + h * 1.4], [X + d * 2.4, Y + h * .36], [X - d * 2.4 - w, Y + h * .36]]) if (free(a, b, w)) { take(a, a + w, b - h * .85, b + h * .15); label(g, t, a, b, h, PAPER, 'left'); break } }
  }

  over() { this.root.classList.toggle('over', this.inLobby || this.inEnd) }
  // ---- lobby
  setMode(m) { this.mode = m === 'roam' || m === 'squads' ? m : 'royale'; for (const b of this.root.querySelectorAll('[data-mode]')) b.setAttribute('aria-checked', b.dataset.mode === this.mode) }
  why(t, bad) { const w = this.$('.form .why'); w.textContent = t; w.classList.toggle('bad', !!bad) }
  play(kind, code, create) {
    const t = performance.now(), n = this.u.name, name = cleanText(n.value, 20); if (t - (this.sent ?? -1e4) < 700) return
    if (!name) { n.focus(); return this.why('Put a name on your licence first.', true) }
    this.sent = t; this.why(''); this.emit('play', { mode: this.mode, kind, code, name, create: !!create })
  }
  async copy(b) {
    const t = b.dataset.copy === 'link' ? this.lob.invite : this.lob.code, was = b.dataset.copy === 'link' ? 'Copy link' : 'Copy code'; let ok = true
    try { await navigator.clipboard.writeText(t) } catch { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; this.root.append(a); a.select(); try { ok = document.execCommand('copy') } catch { ok = false } a.remove(); b.focus() }
    b.textContent = ok ? 'Copied' : 'Select it by hand'; clearTimeout(this.copyT); this.copyT = setTimeout(() => { b.textContent = was }, 1600)
  }
  lobby(s) {
    if (!this.root) return; const u = this.u, $ = this.$; if (!s) { if (this.inLobby) { this.inLobby = false; u.lobby.hidden = true; this.over(); if (u.lobby.contains(document.activeElement)) document.activeElement.blur() } return }
    const first = !this.inLobby; this.inLobby = true; this.over(); this.lob = s; if (first) { if (this.panel) this.open(this.panel, false); u.lobby.hidden = false; this.setMode(s.mode ?? this.mode); u.name.value = cleanText(s.name, 20) || u.name.value; this.why('') } else if (s.mode && s.mode !== this.lobMode) this.setMode(s.mode); this.lobMode = s.mode
    const ok = CODE.test(s.code), code = ok && s.phase !== 'pick' ? s.code : '', busy = s.phase === 'joining', net = !!(s.canLobby || s.canRoom), list = Array.isArray(s.players) ? s.players.slice(0, 32) : [], me = list.find(p => p.me), host = list.find(p => p.host)
    if (ok && !code && this.is('typed', s.code)) u.join.value = s.code // came in by a friend's link: the code is already filled in
    $('.solo').disabled = busy; this.hide('lf', $('.solo'), !!code); this.hide('lm', $('.modes'), !!code); this.hide('lw', $('.who'), !!code); for (const b of this.root.querySelectorAll('.friends')) { b.hidden = !!code; if (b.matches('button')) b.disabled = !net || busy; for (const i of b.querySelectorAll('input,button')) i.disabled = !net || busy }
    this.hide('lc', $('.crewbox'), !code); $('.crewbox').style.display = code ? 'grid' : 'none'; this.hide('ls', $('.start'), !code || !me?.host)
    if (this.is('net', net + '|' + !!code + !!s.checking)) this.why(net || code ? '' : s.checking ? 'Looking for the crew server…' : 'Crew codes are off: this copy of the game cannot reach the crew server. Solo with bots works fine.')
    this.text('back', $('.back'), code ? 'Leave this crew' : 'Back to Bridge City')
    if (code) { this.text('code', $('.code b'), code); $('[data-copy=link]').hidden = !/^https?:\/\//i.test(s.invite ?? ''); this.text('crewhead', $('.crewhead'), `${list.length ? list.length + ' in the crew' : 'Your crew'}, ${{ roam: 'Roam', squads: 'Squads of three', royale: 'Solo' }[this.mode]}`)
      if (this.is('crew', JSON.stringify(list))) $('.crew').replaceChildren(...list.map(p => { const li = document.createElement('li'), i = document.createElement('i'), n = document.createElement('span'); i.style.setProperty('--c', tint(p.color, GOLD)); n.textContent = cleanText(p.name, 20) || 'Player'; li.append(i, n); const e = document.createElement('em'); e.textContent = [p.host && 'Host', p.me && 'You'].filter(Boolean).join(', '); if (e.textContent) li.append(e); return li })) }
    const left = Math.ceil(num(s.left)); this.text('status', $('.form .status'), cleanText(s.status, 160) || (code ? left > 0 ? `Round starts in ${left}` : me?.host ? 'Send the code to your friends. Bots fill the empty places.' : host ? `Waiting for ${cleanText(host.name, 20)} to start.` : '' : ''))
  }
  // ---- the end
  end(s) {
    if (!this.root) return; const u = this.u, $ = q => u.fin.querySelector(q); if (!s) { if (this.inEnd) { this.inEnd = false; u.fin.hidden = true; this.over() } return }
    const first = !this.inEnd; if (first && this.panel) this.open(this.panel, false); this.inEnd = true; this.over(); this.fin = s; const place = Math.max(1, num(s.place, 1) | 0), won = s.won ?? place === 1, lic = clamp(s.lic | 0, 0, 2)
    if (this.is('fin', JSON.stringify([place, s.total, won, s.winner, s.by, s.weapon, s.kills, lic, s.names]))) {
      const names = Array.isArray(s.names) ? s.names.map(n => cleanText(n, 20)) : [], who = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names.at(-1) : names[0] ?? ''
      u.fin.classList.toggle('won', !!won); $('.cap').textContent = won ? 'Saskatoon is yours' : s.squad ? 'Your squad finished' : 'You finished'; const no = $('.no'); no.textContent = won ? s.squad ? 'Last squad standing' : 'Last one standing' : '#' + place; if (!won && s.total) { const t = document.createElement('small'); t.textContent = 'of ' + (num(s.total) | 0); no.append(t) }
      $('h2').textContent = s.squad ? `${cleanText(s.squad, 24)}${won ? '' : ' won the round'}${who ? ': ' + who : ''}` : won ? '' : s.winner ? `${cleanText(s.winner, 24)} won the round` : ''; const by = $('.by'); by.replaceChildren()
      if (!won && s.by !== undefined) { const b = document.createElement('b'); if (s.by) { b.textContent = cleanText(s.by, 24); by.append(b, ' got you'); const w = own(WEAPONS, s.weapon); if (w || s.weapon === '') { by.append(' with the ' + (w?.name ?? STICK.name)); by.insertAdjacentHTML('beforeend', ic(s.weapon || 'stick')) } } else by.append(s.weapon === 'fall' ? 'You landed too hard' : 'The Blizzard got you') }
      $('.k').textContent = num(s.kills) | 0; $('.l').textContent = LIC[lic]; $('.lic').style.setProperty('--c', LICENCES[lic].color)
    }
    u.fin.hidden = false; this.endTick(0); if (first && !this.touch) $('.next button').focus({ preventScroll: true, focusVisible: false })
  }
  endTick(dt) { const n = Math.ceil(this.count('end', num(this.fin.left), dt)); if (this.is('endT', n)) this.u.fin.querySelector('.next span').textContent = n > 0 ? 'Next round in ' + n : 'Next round is starting' }
}

// brighter streets, water and parks than the older game's dark map
function tone(g, c) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'color-dodge'; g.fillStyle = '#566f58'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; c.toned = true }
// The playing field at one pixel a metre (the older game's map has a third of that and looks soft up close). Once per page: spread the answer into the view, {...v, ...sharpMap(world)}.
let sharp = null
export function sharpMap(world, scale = 1) {
  if (sharp) return sharp; const B = world.bounds, r = AREA.r + 170, w = Object.create(world); w.bounds = { minX: Math.max(B.minX, AREA.x - r), maxX: Math.min(B.maxX, AREA.x + r), minZ: Math.max(B.minZ, AREA.z - r), maxZ: Math.min(B.maxZ, AREA.z + r) }
  w.makeMinimap(scale); tone(w.minimap.getContext('2d'), w.minimap); return sharp = { map: w.minimap, mapScale: scale, mapBounds: w.bounds }
}
// ---- small drawings on the maps, shared with the legend
function pin(g, kind, x, y, r, a = 0, color = GOLD) {
  g.save(); g.translate(x, y); g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = r * .32
  const dot = (c, q) => { g.beginPath(); g.arc(0, 0, r * q, 0, 7); g.fillStyle = c; g.fill() }
  if (kind === 'me' || kind === 'friend') { g.rotate(a); g.beginPath(); g.moveTo(0, -r * 1.15); g.lineTo(r * .85, r * .85); g.lineTo(0, r * .4); g.lineTo(-r * .85, r * .85); g.closePath(); g.stroke(); g.fillStyle = kind === 'me' ? GOLD : color; g.fill() }
  else if (kind === 'foe') { dot(INK, .75); dot(RED, .55) }
  else if (kind === 'range') { dot(INK, 1.1); dot(PAPER, .95); dot('#e4553f', .74); dot(PAPER, .48); dot('#e4553f', .24) }
  else if (kind === 'office') { g.beginPath(); g.moveTo(-r, -r * .25); g.lineTo(0, -r); g.lineTo(r, -r * .25); g.lineTo(r, r * .9); g.lineTo(-r, r * .9); g.closePath(); g.stroke(); g.fillStyle = '#d9483b'; g.fill(); g.fillStyle = PAPER; for (const q of [-.62, -.12, .38]) g.fillRect(q * r, -r * .1, r * .26, r * .72) }
  else if (kind === 'drop') { g.fillStyle = '#ffb347'; g.beginPath(); g.rect(-r * .7, -r * .7, r * 1.4, r * 1.4); g.stroke(); g.fill(); g.lineWidth = r * .16; g.beginPath(); g.moveTo(-r * .7, 0); g.lineTo(r * .7, 0); g.moveTo(0, -r * .7); g.lineTo(0, r * .7); g.stroke() }
  else if (kind === 'ping') { g.beginPath(); g.moveTo(0, 0); g.lineTo(-r * .75, -r * 1.2); g.arc(0, -r * 1.45, r * .8, Math.PI * .87, Math.PI * .13); g.closePath(); g.stroke(); g.fillStyle = color; g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(0, -r * 1.45, r * .3, 0, 7); g.fill() }
  else { g.beginPath(); g.arc(0, 0, r, 0, 7); g.lineWidth = r * .42; g.stroke(); if (kind === 'next') g.setLineDash([r * .5, r * .34]); g.lineWidth = r * .24; g.strokeStyle = kind === 'next' ? GOLD : '#d8efff'; g.stroke() }
  g.restore()
}
function label(g, t, x, y, h, color, align = 'center') { g.font = `700 ${h}px ${FONT}`; g.textAlign = align; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.lineWidth = h * .3; g.strokeStyle = '#0b1511e0'; g.strokeText(t, x, y); g.fillStyle = color; g.fillText(t, x, y) }
