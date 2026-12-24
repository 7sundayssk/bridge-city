// Keyboard, mouse, gamepad and touch for the royale, turned into one command a frame.
//   const k = new Controls(canvas); k.enable(); const cmd = k.frame(dt)   // the same object every time, rewritten each frame
// cmd.yaw and cmd.pitch are absolute look angles (compass, up positive). k.yaw and k.pitch may be set from outside, to face a spawn or the plane's way.
// cmd.dx and cmd.dy: how far the look turned this frame, in radians (right, up). R gives reload AND turn: use the one that fits. cmd.step is the wheel or the bumpers.
// From outside, all optional: k.sensitivity (1), k.zoom = cam.zoomK (slows the look while aiming), k.building = true|false (shows the piece buttons), k.prompt = true|false (pad X is "use" while something is in reach).
// k.lock() inside a click handler takes the mouse at once; k.release() lets it go without calling onLockLost (for chat and menus). k.locked, k.dragging (the browser refused the lock: drag to look, click to fire).
// Reactions: hold B and press 1 to 6, or hold B, move the mouse and let go (k.wheel: -1 closed, else the one under the mouse, 0 at the top and clockwise). A tap waves, a hold let go in the middle does nothing.
const { abs, min, max, hypot, sign, atan2, sin, cos, PI } = Math, DOM = typeof window !== 'undefined' && typeof document !== 'undefined'
const KEY = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'sprint', ShiftRight: 'sprint', Space: 'jump', KeyC: 'crouch', ControlLeft: 'crouch', ControlRight: 'crouch',
  KeyR: 'reload', KeyE: 'use', KeyQ: 'build', KeyZ: 'piece0', KeyX: 'piece1', KeyF: 'piece2', KeyG: 'piece3', KeyT: 'mat', KeyV: 'view', KeyM: 'map', Tab: 'inv', Enter: 'chat', NumpadEnter: 'chat', KeyB: 'react', Escape: 'menu' }
for (let i = 1; i < 7; i++) KEY['Digit' + i] = KEY['Numpad' + i] = 'slot' + (i - 1)
const GO = new Set(['up', 'down', 'left', 'right', 'sprint']), PRESS = ['use', 'build', 'mat', 'view', 'map', 'inv', 'chat', 'menu']
const MOUSE = .0022, TOUCH = .0052, PAD_X = 3.5, PAD_Y = 2.3, TAP = 230, STICK = 52, UP = 1.5
const wrap = a => atan2(sin(a), cos(a)), typing = e => { const t = e.composedPath?.()[0] || e.target; return !!t && (t.isContentEditable === true || !!t.closest?.('input,textarea,select,[contenteditable]:not([contenteditable=false])')) }
// [name, size, right, bottom, what it shows, only while building]
const PADS = [['fire', 84, 88, 74, 'M12 3v5M12 16v5M3 12h5M16 12h5M12 11.9v.2'], ['jump', 66, 14, 22, 'M6 13l6-6 6 6M6 19l6-6 6 6'], ['aim', 58, 18, 108, 'M12 5a7 7 0 1 0 .01 0M12 2v4M12 18v4M2 12h4M18 12h4'], ['crouch', 50, 98, 10, 'M6 6l6 6 6-6M5 18h14'], ['reload', 50, 184, 92, 'M19 8a8 8 0 1 0 1 6M20 3v6h-6'], ['use', 54, 164, 20, 'M8 12V6a1.6 1.6 0 0 1 3 0v5-7a1.6 1.6 0 0 1 3 0v7-5a1.6 1.6 0 0 1 3 0v8a6 6 0 0 1-6 6c-4 0-5-3-7-7 1-1.5 3-1 4 1'], ['build', 54, 104, 170, 'M4 20V9l8-5 8 5v11zM4 14h16M12 14v6'],
  ['piece0', 50, 190, 234, 'M4 4h16v16H4zM4 12h16M12 4v8M8 12v8', 1], ['piece1', 50, 132, 234, 'M2 14l10-5 10 5-10 5z', 1], ['piece2', 50, 74, 234, 'M3 19h18V6z', 1], ['piece3', 50, 16, 234, 'M2 17l10-10 10 10z', 1], ['mat', 50, 168, 168, 'M4 7h16M4 12h16M4 17h16', 1]]

export class Controls {
  constructor(canvas) {
    this.canvas = canvas || null; this.on = false; this.locked = false; this.dragging = false; this.never = false; this.refusals = 0; this.sensitivity = 1; this.zoom = null; this.building = false; this.prompt = undefined; this.onLockLost = null
    this.yaw = 0; this.pitch = 0; this.dx = 0; this.dy = 0; this.keys = new Map(); this.hits = new Set(); this.clock = 0; this.fires = 0; this.left = this.right = this.aimOn = this.sticky = this.wasSticky = false; this.crouchAt = -1e4
    this.drag = null; this.wheelY = 0; this.wheelAt = -1e4; this.stepAt = -1e4; this.wheelOut = 0; this.wheel = -1; this.wx = this.wy = 0; this.reactOut = -1; this.touches = new Map(); this.sx = this.sy = 0; this.touchAt = -1e6; this.quiet = false; this.pad = 0; this.padRun = false; this.off = []
    this.cmd = { mx: 0, my: 0, yaw: 0, pitch: 0, dx: 0, dy: 0, jump: false, jumpHeld: false, sprint: false, crouch: false, fire: false, fireHeld: false, aim: false, reload: false, use: false, slot: -1, step: 0, build: false, piece: -1, turn: false, mat: false, view: false, map: false, inv: false, chat: false, react: -1, menu: false }
    if (DOM) this.listen()
  }
  listen() {
    const add = (o, n, f, opt) => { o.addEventListener(n, f, opt); this.off.push(() => o.removeEventListener(n, f, opt)) }, C = true, cap = { capture: true, passive: false }
    add(window, 'keydown', e => this.keyDown(e), C); add(window, 'keyup', e => this.keyUp(e), C)
    add(window, 'blur', () => this.clear()); add(document, 'visibilitychange', () => { if (document.hidden) this.clear() })
    add(window, 'mousedown', e => this.mouseDown(e), C); add(window, 'mouseup', e => this.mouseUp(e), C); add(window, 'mousemove', e => this.mouseMove(e), C)
    add(window, 'wheel', e => this.wheelMove(e), cap); add(window, 'contextmenu', e => { if (this.on && this.mine(e)) e.preventDefault() }, C)
    for (const n of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) add(window, n, e => this.pointer(n, e), cap)
    add(document, 'pointerlockchange', () => this.lockChange()); add(document, 'pointerlockerror', () => this.refused())
    // Ctrl is crouch and W is forward: on Windows and Linux that closes the tab, and a page can only ask first
    add(window, 'beforeunload', e => { if (this.on && (this.keys.has('ControlLeft') || this.keys.has('ControlRight'))) { e.preventDefault(); e.returnValue = '' } })
  }
  dispose() { this.disable(); for (const f of this.off) f(); this.off.length = 0; this.layer?.remove(); this.layer = null }
  mine(e) { return this.locked || e.target === this.canvas }

  // ---- on and off
  enable() {
    const was = this.on; this.on = true; if (!was) { this.clear(); this.pad = -1 } // buttons already down when play begins do nothing until let go
    if (!DOM) return
    const a = document.activeElement; if (a && a.tagName === 'BUTTON') a.blur?.() // or Space would press it again
    if (this.canvas?.style) this.canvas.style.touchAction = 'none'
    let coarse = false; try { coarse = !!window.matchMedia?.('(pointer: coarse)').matches } catch { } if (coarse || this.touchAt > -1e5) this.show(true)
    if (!coarse && /^(click|mouseup|pointerup)$/.test(window.event?.type || '')) this.lock() // the click that closed the menu also takes the mouse
  }
  disable() { this.on = false; this.release(); this.show(false) }
  release() { this.clear(); this.dragging = this.dragging && this.never; if (DOM && this.locked) { this.quiet = true; try { document.exitPointerLock?.() } catch { } } }
  clear() { this.keys.clear(); this.hits.clear(); this.touches.clear(); this.fires = 0; this.left = this.right = this.sticky = this.aimOn = this.padRun = false; this.drag = null; this.dx = this.dy = this.sx = this.sy = this.wheelOut = this.wheelY = 0; this.wheel = -1; this.reactOut = -1; this.paint() }

  // ---- the mouse: locked when the browser allows it, dragged when not
  lock(plain = false) {
    const c = this.canvas; if (!this.on || this.locked || this.never || !c?.requestPointerLock) { if (!c?.requestPointerLock) this.dragging = true; return }
    this.answered = false
    try { const p = plain || this.plain ? c.requestPointerLock() : c.requestPointerLock({ unadjustedMovement: true }); p?.catch?.(e => { if (e?.name === 'NotSupportedError' && !this.plain) { this.plain = true; this.lock(true) } else this.refused(e) }) } catch (e) { this.refused(e) }
  }
  refused(e) { // a sandboxed frame says no for ever; right after Esc it is only "not yet"
    if (e && /sandbox/i.test(e.message || '')) this.never = true
    if (this.answered || this.locked) { if (this.never) this.dragging = true; return } this.answered = true; this.dragging = true; if (++this.refusals > 4) this.never = true
  }
  lockChange() {
    const now = !!this.canvas && document.pointerLockElement === this.canvas; if (now === this.locked) return; this.locked = now
    if (now) { this.answered = true; this.refusals = 0; this.dragging = false; this.drag = null; this.dx = this.dy = 0; if (!this.on) { this.quiet = true; document.exitPointerLock?.() } return }
    const quiet = this.quiet; this.quiet = false; this.lostAt = this.clock; this.clear(); if (this.on && !quiet) this.onLockLost?.()
  }
  mouseDown(e) {
    if (!this.on || !this.mine(e) || this.clock - this.touchAt < 900) return; e.stopPropagation(); if (e.button === 1) e.preventDefault()
    if (this.has('react')) return; if (this.locked) { if (e.button === 0) { this.left = true; this.fires = 1 } else if (e.button === 2) this.right = true; return }
    const known = this.dragging; this.show(false); if (!this.drag) this.drag = { x: e.clientX, y: e.clientY, at: this.clock, moved: 0, known }
    if (e.button === 2) this.right = known; else if (e.button === 0 && known && this.right) { this.left = true; this.fires = 1 }
    this.lock()
  }
  mouseUp(e) {
    if (!this.on) return; if (this.mine(e)) e.stopPropagation(); const d = this.drag
    if (e.button === 2) this.right = false; else if (e.button === 0) { if (d && !this.locked && d.known && !this.left && d.moved < 6 && this.clock - d.at < TAP) this.fires = 1; this.left = false }
    if (!(e.buttons & 3)) this.drag = null
  }
  mouseMove(e) {
    if (!this.on) return
    if (this.locked) { if (!this.has('react')) e.stopPropagation(); const x = e.movementX || 0, y = e.movementY || 0; if (abs(x) < 600 && abs(y) < 600) this.turnBy(x * MOUSE, y * MOUSE); return } // some browsers throw in one huge jump
    const d = this.drag; if (!d) return; e.stopPropagation(); const x = e.clientX - d.x, y = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; d.moved += abs(x) + abs(y); this.turnBy(x * MOUSE * 1.5, y * MOUSE * 1.5)
  }
  turnBy(x, y) { if (this.has('react')) { this.wx += x; this.wy += y; return } this.dx += x; this.dy -= y }
  wheelMove(e) {
    if (!this.on || !this.mine(e)) return; e.preventDefault(); e.stopPropagation(); const v = (e.deltaY || 0) * (e.deltaMode === 1 ? 24 : e.deltaMode === 2 ? 200 : 1)
    if (this.clock - this.wheelAt > 220 || sign(v) !== sign(this.wheelY)) this.wheelY = 0; this.wheelAt = this.clock; this.wheelY += v
    if (abs(this.wheelY) >= 45 && this.clock - this.stepAt > 70) { this.wheelOut = sign(this.wheelY); this.wheelY = 0; this.stepAt = this.clock }
  }

  // ---- keys
  has(a) { for (const v of this.keys.values()) if (v === a) return true; return false }
  keyDown(e) {
    if (!this.on || typing(e)) return; if (e.metaKey) { this.keys.clear(); return } if (e.altKey) return // the Mac never tells us about keys let go while Cmd is down
    const a = KEY[e.code]; if (!a) return; e.preventDefault(); e.stopPropagation(); if (this.keys.has(e.code) || e.repeat && !GO.has(a)) return
    const first = !this.has(a); this.keys.set(e.code, a); if (!first) return
    if (a === 'crouch') { this.wasSticky = this.sticky; this.sticky = false; this.crouchAt = this.clock } else if (a === 'react') { this.wx = this.wy = 0; this.picked = false; this.reactAt = this.clock } else if (a.startsWith('slot') && this.has('react')) { this.reactOut = +a[4]; this.picked = true } else if (a === 'menu') { if (this.clock - (this.lostAt ?? -1e4) > 300) this.hits.add(a) } else this.hits.add(a)
    if (a === 'jump' || a === 'sprint') this.sticky = false
  }
  keyUp(e) {
    const a = this.keys.get(e.code); if (this.on && KEY[e.code] && !typing(e)) { e.stopPropagation(); if (e.code === 'Space' || e.code === 'Enter') e.preventDefault() }
    if (!a) return; if (a === 'react' && !this.picked) { this.reactOut = this.sector(); if (this.reactOut < 0 && this.clock - this.reactAt < TAP) this.reactOut = 0 } this.keys.delete(e.code)
    if (a === 'crouch' && !this.has(a) && !this.wasSticky && this.clock - this.crouchAt < TAP) this.sticky = true // a tap stays down, a hold does not
  }
  sector() { return hypot(this.wx, this.wy) < 45 * MOUSE ? -1 : ((Math.round(atan2(this.wx, -this.wy) / (PI / 3)) % 6) + 6) % 6 }

  // ---- touch: the left third is a stick that appears under the thumb, the rest turns the view; every button turns it too when dragged
  pointer(n, e) {
    const mouse = e.pointerType !== 'touch'; if (!this.on) return
    if (mouse) { if (this.mine(e) || n === 'pointermove' && this.drag) e.stopPropagation(); return } // the older game listens for these on the canvas
    const T = this.touches, t = T.get(e.pointerId)
    if (n === 'pointerdown') {
      const el = e.target?.closest?.('[data-rc]'), b = el?.dataset.rc; if (!b && e.target !== this.canvas) return
      e.preventDefault(); e.stopPropagation(); this.touchAt = this.clock; this.show(true); let role = b || 'look'; if (!b && e.clientX < window.innerWidth * .42) { role = 'stick'; for (const o of T.values()) if (o.role === 'stick') role = 'look' }
      T.set(e.pointerId, { role, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY })
      if (role === 'fire') this.fires = 1; else if (role === 'aim') this.aimOn = !this.aimOn; else if (role === 'crouch') this.sticky = !this.sticky; else if (b) { this.hits.add(b); if (b === 'jump') this.sticky = false }
      this.paint(); return
    }
    if (!t) return; e.preventDefault(); e.stopPropagation(); this.touchAt = this.clock
    if (n === 'pointermove') {
      if (t.role === 'stick') { let x = e.clientX - t.x0, y = e.clientY - t.y0; const l = hypot(x, y), far = l > STICK * 1.7; if (far) { t.x0 += x * (1 - STICK * 1.7 / l); t.y0 += y * (1 - STICK * 1.7 / l) } const q = max(STICK, l); this.sx = x / q; this.sy = -y / q; t.run = l > STICK * 1.3 && -y > abs(x) } else { this.dx += (e.clientX - t.x) * TOUCH; this.dy -= (e.clientY - t.y) * TOUCH }
      t.x = e.clientX; t.y = e.clientY
    } else { T.delete(e.pointerId); if (t.role === 'stick') this.sx = this.sy = 0 }
    this.paint()
  }
  show(v) {
    if (!DOM) return; if (!v) { if (this.layer) this.layer.style.display = 'none'; return }
    if (!this.layer) {
      const L = this.layer = document.createElement('div'); L.className = 'rc-touch'; L.style.cssText = 'position:fixed;inset:0;z-index:54;pointer-events:none;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none'; this.btn = {}
      const ring = document.createElement('div'), knob = document.createElement('div'); ring.style.cssText = 'position:absolute;width:104px;height:104px;margin:-52px;border-radius:50%;border:3px solid #f4ecd8;background:#0b151155;box-sizing:border-box'; knob.style.cssText = 'position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px;border-radius:50%;background:#f4ecd8;opacity:.85'; ring.append(knob); L.append(ring); this.ring = ring; this.knob = knob
      for (const [name, size, right, bottom, path] of PADS) {
        const b = document.createElement('div'); b.dataset.rc = name; b.dataset.b = bottom; b.style.cssText = `position:absolute;right:calc(${right}px + env(safe-area-inset-right));width:${size}px;height:${size}px;border-radius:50%;pointer-events:auto;touch-action:none;box-sizing:border-box;border:3px solid #f4ecd8;color:#f4ecd8`
        b.innerHTML = `<svg viewBox="0 0 24 24" width="100%" height="100%" style="padding:22%;box-sizing:border-box;pointer-events:none" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`; this.btn[name] = b; L.append(b)
      }
      document.body.append(L)
    }
    this.layer.style.display = ''; this.paint()
  }
  paint() { // only when something changed
    const L = this.layer; if (!L || L.style.display === 'none') return; const tall = window.innerHeight > window.innerWidth, lift = tall ? 236 : 0, down = new Set(); let st = null; for (const t of this.touches.values()) { down.add(t.role); if (t.role === 'stick') st = t }
    if (this.aimOn) down.add('aim'); if (this.sticky) down.add('crouch'); if (this.building) down.add('build'); this.shown = this.building
    for (const p of PADS) { const b = this.btn[p[0]], lit = down.has(p[0]); b.style.display = p[5] && !this.building ? 'none' : ''; b.style.bottom = `calc(${p[3] + lift}px + env(safe-area-inset-bottom))`; b.style.background = lit ? '#e8952c' : p[0] === 'fire' ? '#d9483bb0' : '#0b151199'; b.style.transform = lit ? 'scale(.94)' : '' }
    const r = this.ring.style; r.left = (st ? st.x0 : 96) + 'px'; r.top = (st ? st.y0 : window.innerHeight - 96 - lift) + 'px'; r.opacity = st ? '.9' : '.4'; this.knob.style.transform = `translate(${this.sx * 40}px,${-this.sy * 40}px)`
  }

  // ---- the gamepad, standard layout
  pads(dt, c, slow) {
    let p = null; try { const l = globalThis.navigator?.getGamepads?.(); if (l) for (let i = 0; i < l.length; i++) if (l[i] && l[i].connected !== false && l[i].buttons?.length > 9) { p = l[i]; break } } catch { }
    if (!p) { this.pad = 0; return }
    let bits = 0; for (let i = 0; i < 17; i++) { const b = p.buttons[i]; if (b && (i === 6 || i === 7 ? b.value > .3 || b.pressed : b.pressed)) bits |= 1 << i }
    const mute = this.pad < 0 ? bits : this.muted & bits; this.muted = mute; const was = this.pad < 0 ? bits : this.pad, hit = i => (bits & ~was) >> i & 1, held = i => (bits & ~mute) >> i & 1; this.pad = bits
    const dead = (x, y, o) => { const l = hypot(x, y), k = l < .14 ? 0 : min(1, (l - .14) / .82); o[0] = l ? x / l * k : 0; o[1] = l ? y / l * k : 0; o[2] = k; return o }, a = p.axes || [], L = dead(a[0] || 0, a[1] || 0, this._l ??= [0, 0, 0]), R = dead(a[2] || 0, a[3] || 0, this._r ??= [0, 0, 0])
    c.mx += L[0]; c.my -= L[1]; const curve = R[2] ** .7 * dt * slow; this.dx += R[0] * curve * PAD_X; this.dy -= R[1] * curve * PAD_Y
    if (hit(0)) { this.hits.add('jump'); this.sticky = false } if (hit(1)) this.hits.add('build'); if (hit(2)) { if (this.prompt !== false) this.hits.add('use'); if (this.prompt !== true) this.hits.add('reload') } if (hit(3)) this.hits.add(this.building ? 'mat' : 'inv')
    if (hit(4)) this.wheelOut = -1; if (hit(5)) this.wheelOut = 1; if (hit(7)) this.fires = 1; if (hit(8)) this.hits.add('map'); if (hit(9)) this.hits.add('menu'); if (hit(10)) this.padRun = true; if (hit(11)) this.sticky = !this.sticky
    if (hit(12)) this.hits.add('view'); if (hit(13)) this.reactOut = 0; if (hit(14)) this.hits.add('inv'); if (hit(15)) this.hits.add('mat'); if (this.padRun && (L[2] < .3 || L[1] > -.3)) this.padRun = false; if (this.padRun) { c.sprint = true; this.sticky = false }
    c.jumpHeld = !!held(0); c.fireHeld = !!held(7); c.aim = !!held(6)
  }

  // ---- one frame
  frame(dt) {
    const c = this.cmd, H = this.hits; dt = min(.25, max(0, dt || 0)); this.clock += dt * 1000
    c.mx = c.my = c.dx = c.dy = 0; c.jump = c.jumpHeld = c.sprint = c.crouch = c.fire = c.fireHeld = c.aim = c.reload = c.turn = false; c.slot = c.piece = c.react = -1; c.step = 0; for (const a of PRESS) c[a] = false
    if (this.on) {
      const aiming = this.right || this.aimOn || this.padAim, z = Number.isFinite(this.zoom) && this.zoom > 0 ? min(1, this.zoom) : aiming ? .65 : 1, slow = z * max(.05, +this.sensitivity || 1); this.pads(dt, c, 1); this.padAim = c.aim
      c.mx += (this.has('right') ? 1 : 0) - (this.has('left') ? 1 : 0) + this.sx; c.my += (this.has('up') ? 1 : 0) - (this.has('down') ? 1 : 0) + this.sy; const l = hypot(c.mx, c.my); if (l > 1) { c.mx /= l; c.my /= l }
      const x = this.dx * slow, y = this.dy * slow, was = this.pitch; this.yaw = wrap(this.yaw + x); this.pitch = max(-UP, min(UP, this.pitch + y)); c.dx = x; c.dy = this.pitch - was
      let run = false; for (const t of this.touches.values()) { if (t.run && t.role === 'stick') run = true; if (t.role === 'fire') c.fireHeld = true; if (t.role === 'jump') c.jumpHeld = true }
      c.sprint ||= run || this.has('sprint'); c.jump = H.has('jump'); c.jumpHeld ||= c.jump || this.has('jump'); c.crouch = this.sticky || this.has('crouch')
      // without the lock, a button held still for a moment fires and keeps firing while you drag
      const d = this.drag; if (d && d.known && !this.locked && !this.left && !this.right && d.moved < 6 && this.clock - d.at >= TAP && d.at >= 0) { this.left = true; this.fires = 1 }
      c.fire = this.fires > 0; c.fireHeld ||= this.left || c.fire; c.aim ||= this.right || this.aimOn; c.reload = c.turn = H.has('reload'); for (const a of PRESS) c[a] = H.has(a)
      for (let i = 0; i < 6; i++) { if (H.has('slot' + i)) c.slot = i; if (i < 4 && H.has('piece' + i)) c.piece = i }
      c.step = this.wheelOut; c.react = this.reactOut; this.wheel = this.has('react') && !this.picked ? max(0, this.sector()) : -1
      if (c.build) this.building = !this.building; if (c.piece >= 0) this.building = true; else if (c.slot >= 0) this.building = false; if (this.building !== this.shown) this.paint()
    } else this.wheel = -1
    c.yaw = this.yaw; c.pitch = this.pitch; H.clear(); this.fires = 0; this.dx = this.dy = 0; this.wheelOut = 0; this.reactOut = -1; return c
  }
}
