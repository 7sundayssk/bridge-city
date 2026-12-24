// All the noise of Bridge City Royale. Nothing is loaded: every sound is drawn sample by sample into a short buffer the first time it is needed (Tape, below),
// so playing one costs a buffer source, a filter, a gain and a pan. Shots get distance: later, duller, quieter, and with more of the street's echo.
import { WEAPONS, mulberry } from '../../shared/royale.js'

const { sin, cos, PI, exp, tan, tanh, abs, min, max, pow, random, hypot, floor } = Math, clamp = (x, a, b) => x < a ? a : x > b ? b : x
const VOICES = 24

// ---- a strip of samples with an oscillator, a filter and a pluck. Levels fall 60 dB over len.
export class Tape {
  constructor(sr, secs, seed = 1) { this.sr = sr; this.d = new Float32Array(Math.ceil(sr * secs)); this.r = mulberry(seed * 7919 + 13) }
  // filtered noise: mode low|band|high, cutoff gliding from f0 to f1
  noise(t, len, vol, f0, f1 = f0, mode = 'band', q = .8, attack = .0008, shape = 6.9) {
    const { sr, d, r } = this, a = t * sr | 0, n = min(d.length - a, len * sr | 0); let s1 = 0, s2 = 0, g = 0, h = 0; const k = 1 / q
    for (let i = 0; i < n; i++) {
      if (!(i & 15)) { const f = min(sr * .45, f0 * pow(f1 / f0, min(1, i / n * 1.7))); g = tan(PI * f / sr); h = 1 / (1 + g * (g + k)) }
      const x = r() * 2 - 1, v3 = x - s2, v1 = h * (s1 + g * v3), v2 = s2 + g * v1; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2
      const y = mode === 'low' ? v2 : mode === 'high' ? x - k * v1 - v2 : v1 * k, e = min(1, i / (attack * sr)) * exp(-shape * i / n) * min(1, (n - i) / 64); d[a + i] += y * vol * e
    }
    return this
  }
  tone(t, len, vol, f0, f1 = f0, wave = 'sine', attack = .002, glide = 5, vib = 0) {
    const { sr, d } = this, a = t * sr | 0, n = min(d.length - a, len * sr | 0); let p = 0
    for (let i = 0; i < n; i++) {
      const u = i / n, f = (f1 + (f0 - f1) * exp(-glide * u)) * (1 + vib * sin(i / sr * 2 * PI * 5.6)); p += f / sr; const x = p - floor(p)
      const y = wave === 'sine' ? sin(2 * PI * x) : wave === 'tri' ? 4 * abs(x - .5) - 1 : wave === 'saw' ? 2 * x - 1 : x < .5 ? 1 : -1; d[a + i] += y * vol * min(1, i / (attack * sr)) * exp(-6.9 * u) * min(1, (n - i) / 64)
    }
    return this
  }
  // a plucked string: banjo when bright, bass when dull
  pluck(t, hz, len, vol, bright = .5) {
    const { sr, d, r } = this, a = t * sr | 0, n = min(d.length - a, len * sr | 0), N = max(2, Math.round(sr / hz)), s = new Float32Array(N); let y = 0; for (let i = 0; i < N; i++) { y += (r() * 2 - 1 - y) * (.25 + bright * .7); s[i] = y }
    const loss = pow(.001, 1 / (hz * len)); let last = 0; for (let i = 0; i < n; i++) { const j = i % N, x = s[j]; d[a + i] += x * vol * min(1, (n - i) / 200); s[j] = loss * (x * (.5 + bright * .3) + last * (.5 - bright * .3)); last = x }
    return this
  }
  // a buzzing throat through a few resonances: geese, creaks
  throat(t, len, vol, f0, f1, mouth, rough = 0) {
    const { sr, d, r } = this, a = t * sr | 0, n = min(d.length - a, len * sr | 0), st = mouth.map(() => [0, 0]); let p = 0
    for (let i = 0; i < n; i++) {
      const u = i / n; p += f0 * pow(f1 / f0, u) * (1 + rough * (r() - .5)) / sr; const x = 2 * (p - floor(p)) - 1; let y = 0
      for (let m = 0; m < mouth.length; m++) { const [f, q, lv] = mouth[m], g = tan(PI * f / sr), k = 1 / q, h = 1 / (1 + g * (g + k)), s = st[m], v3 = x - s[1], v1 = h * (s[0] + g * v3), v2 = s[1] + g * v1; s[0] = 2 * v1 - s[0]; s[1] = 2 * v2 - s[1]; y += v1 * k * lv }
      d[a + i] += y * vol * min(1, u * 14) * min(1, (1 - u) * 5)
    }
    return this
  }
  metal(t, vol = .5, f = 2600, len = .035) { return this.noise(t, len, vol, f, f * .7, 'band', 3).tone(t, len * 1.6, vol * .3, f * 1.31).tone(t, len * 1.2, vol * .22, f * 2.17).noise(t, len * .9, vol * .5, 420, 300, 'low') }
  // soft clipping gives weight without peaks; then level to a known height
  done(drive = 1, peak = .9) { const d = this.d; let m = 1e-6, dc = 0; for (let i = 0; i < d.length; i++) { const x = tanh(d[i] * drive); dc += (x - dc) * .0008; d[i] = x - dc; const a = abs(d[i]); if (a > m) m = a } const k = peak / m, n = d.length; for (let i = 0; i < n; i++) d[i] *= k * min(1, (n - i) / 400); return d }
}

// ---- the firearms. c crack, b blast, t thump: [level, from Hz, to Hz, seconds]. e the roll down the street [level, Hz, seconds, waves]. m action noises [time, level, Hz]. v loudness.
const SHOT = {
  rimfire:  { c: [1, 5200, 2400, .035], b: [.34, 1900, 600, .06], t: [.22, 230, 130, .05], e: [.07, 1300, .4, 0], m: [[.045, .10, 3600], [.078, .08, 3000]], v: .5, drive: 1.3 },
  pump:     { c: [.55, 2600, 900, .07], b: [1.05, 1300, 170, .34], t: [1.1, 135, 40, .30], e: [.42, 520, 1.25, 1], m: [[.34, .20, 1500], [.47, .24, 1900]], v: 1, drive: 2.1 },
  double:   { c: [.6, 2300, 800, .08], b: [1.15, 1150, 150, .40], t: [1.2, 122, 36, .34], e: [.46, 460, 1.35, 1], m: [], v: 1.05, drive: 2.3 },
  lever:    { c: [.95, 3600, 1300, .055], b: [.8, 1500, 260, .22], t: [.75, 150, 52, .2], e: [.36, 760, 1.5, 1], m: [[.22, .16, 2100], [.33, .18, 2600]], v: .9, drive: 1.8 },
  carbine:  { c: [.95, 3900, 1500, .05], b: [.72, 1600, 320, .17], t: [.6, 165, 60, .15], e: [.19, 820, .95, 0], m: [[.05, .15, 2300], [.09, .13, 2900]], v: .85, drive: 1.7 },
  bolt:     { c: [1.15, 4400, 1200, .06], b: [.95, 1500, 130, .36], t: [.95, 128, 36, .32], e: [.62, 640, 2.5, 3], m: [[.52, .13, 2400], [.68, .15, 1700], [.90, .17, 2700]], v: 1.05, drive: 2 },
  goose:    { c: [.5, 2100, 700, .08], b: [1.2, 1050, 130, .42], t: [1.3, 112, 32, .38], e: [.48, 420, 1.45, 1], m: [[.07, .16, 1500], [.13, .15, 2000]], v: 1.1, drive: 2.4 },
  pistol:   { c: [.9, 4100, 1900, .036], b: [.6, 1900, 480, .10], t: [.42, 210, 88, .085], e: [.11, 1000, .5, 0], m: [[.04, .12, 3100], [.068, .10, 2600]], v: .66, drive: 1.5 },
  revolver: { c: [1.05, 3500, 1300, .05], b: [.85, 1650, 300, .19], t: [.72, 165, 56, .17], e: [.21, 780, .95, 1], m: [], v: .88, drive: 1.9 },
  range9:   { c: [.75, 3600, 1700, .032], b: [.62, 1700, 460, .09], t: [.46, 195, 84, .08], e: [.09, 950, .42, 0], m: [[.038, .13, 2700], [.062, .11, 3300]], v: .62, drive: 1.5 },
  black:    { c: [.95, 4300, 1700, .038], b: [.66, 1750, 380, .105], t: [.56, 172, 64, .095], e: [.12, 900, .55, 0], m: [[.043, .11, 2900]], v: .72, drive: 1.6 },
  buzz:     { c: [.55, 3100, 1700, .024], b: [.58, 1500, 520, .06], t: [.5, 186, 92, .06], e: [.05, 900, .26, 0], m: [[.03, .12, 2300]], v: .52, drive: 1.5 },
  sawed:    { c: [.75, 2700, 900, .07], b: [1.2, 1350, 160, .32], t: [1.15, 128, 38, .28], e: [.30, 540, 1.05, 1], m: [], v: 1.08, drive: 2.6 },
  honker:   { c: [.12, 1500, 700, .05], b: [.6, 700, 190, .16], t: [1.1, 150, 52, .22], e: [.10, 480, .6, 0], m: [], v: .85, drive: 1.5, honk: true }
}
const HONK = [[620, 3.5, 1], [1250, 5, .8], [2300, 6, .35]]
function gunshot(T, o) {
  const [c, b, t, e] = [o.c, o.b, o.t, o.e], n = T.d, sr = T.sr
  T.noise(0, .0045, c[0] * 1.1, 7600, 5200, 'high', .7, .0001, 3).noise(.0004, c[3], c[0], c[1], c[2], 'band', .55, .0003).noise(.001, b[3], b[0] * 1.5, b[1], b[2], 'low', .8, .0012).tone(.0008, t[3], t[0], t[1], t[2], 'sine', .0015, 4)
  T.noise(.03, e[2] * .5, e[0] * .8, e[1] * 2, e[1], 'low', .7, .02, 5) // the near walls
  const roll = new Tape(sr, e[2], T.r() * 1e4 | 0).noise(0, e[2], e[0] * 1.6, e[1] * 1.5, e[1] * .35, 'low', .6, .09, 5.4), a = .045 * sr | 0 // then down the street, in waves where the shot is big
  for (let i = 0; i < roll.d.length && a + i < n.length; i++) { const s = i / sr; n[a + i] += roll.d[i] * (e[3] ? .62 + .38 * sin(s * (9 + e[3]) + 1.1) * cos(s * 4.3) : 1) }
  for (const [at, lv, f] of o.m) T.metal(at, lv, f)
  if (o.honk) T.throat(.07, .24, .5, 470, 330, HONK, .04)
  return T.done(o.drive)
}

// ---- everything else: name -> [seconds, how many versions, painter]. No name may also be a firearm's: those win.
const wood = (T, t, v, f = 240) => T.tone(t, .09, v, f * 1.5, f, 'tri', .0008).noise(t, .05, v * .8, 1500, 600).noise(t, .012, v * .6, 4200, 3000)
const bell = (T, t, v, f, len = 1.1) => { for (const [m, a, l] of [[1, 1, 1], [2.76, .5, .6], [5.4, .26, .32], [8.9, .12, .18]]) T.tone(t, len * l, v * a, f * m, f * m, 'sine', .001) }
const tune = (T, list, step, v, bright, len) => list.forEach((f, i) => { if (f) for (const q of [].concat(f)) T.pluck(i * step, q, len, v, bright) })
const N = { G2: 98, C3: 130.8, D3: 146.8, E3: 164.8, G3: 196, A3: 220, B3: 246.9, C4: 261.6, D4: 293.7, E4: 329.6, Fs4: 370, G4: 392, A4: 440, B4: 493.9, C5: 523.3, D5: 587.3, E5: 659.3, G5: 784, A5: 880, B5: 987.8, D6: 1174.7, G6: 1568 }
const PAINT = {
  dry: [.12, 2, T => T.metal(0, .5, 3300, .02).metal(.03, .25, 2200, .03).done(1, .5)],
  magOut: [.32, 2, T => T.metal(0, .5, 2300).noise(.04, .16, .22, 900, 1700).metal(.17, .3, 1500, .05).done(1, .55)],
  magIn: [.3, 2, T => T.noise(0, .1, .2, 1500, 800).metal(.08, .7, 1700, .05).tone(.08, .07, .4, 260, 150).done(1.2, .62)],
  rack: [.36, 2, T => T.metal(0, .5, 1900, .05).noise(.02, .1, .2, 2600, 1500).metal(.13, .8, 2500, .05).tone(.13, .06, .35, 320, 170).done(1.2, .66)],
  draw: [.26, 3, T => T.noise(0, .14, .4, 1100, 2100, 'band', .9, .03, 5).metal(.09, .4, 2100, .035).tone(.09, .05, .2, 240, 150).done(1, .5)],
  shell: [.2, 3, T => T.noise(0, .05, .25, 1900, 1200).metal(.045, .55, 1250, .045).tone(.045, .05, .35, 420, 260, 'tri').done(1.1, .55)],
  whoosh: [.36, 3, T => T.noise(0, .32, .8, 500, 1900, 'band', 1.4, .13, 4).noise(.02, .26, .25, 2600, 3900, 'band', 1.2, .12, 4).done(1, .5)],
  thwack: [.3, 3, T => { T.noise(0, .07, .7, 1700, 500).tone(0, .14, .9, 210, 82).noise(0, .16, .3, 420, 200, 'low'); return T.done(1.6, .8) }],
  hit0: [.34, 3, T => { wood(T, 0, .9, 210 + T.r() * 50); wood(T, .045 + T.r() * .02, .35, 330); T.noise(.03, .2, .14, 2600, 1400); return T.done(1.4, .78) }],
  hit1: [.34, 3, T => { T.noise(0, .05, 1, 3000, 1300).tone(0, .06, .5, 520, 300, 'tri'); for (let i = 0; i < 6; i++) T.noise(.04 + T.r() * .2, .03, .2, 2000 + T.r() * 2500); return T.done(1.4, .75) }],
  hit2: [.6, 3, T => { T.noise(0, .03, .6, 3600, 2400); const f = 610 + T.r() * 90; for (const [m, a, l] of [[1, .7, .5], [2.31, .5, .36], [3.87, .3, .22], [5.2, .18, .14]]) T.tone(0, l, a, f * m); return T.done(1.2, .6) }],
  build0: [.42, 3, T => { wood(T, 0, .7, 260 + T.r() * 40); wood(T, .075, .95, 190 + T.r() * 30); T.noise(.09, .2, .1, 1300, 700); return T.done(1.4, .66) }],
  build1: [.42, 3, T => { T.noise(0, .12, .45, 900, 2100, 'band', 1); T.noise(.09, .07, .9, 1500, 500).tone(.09, .1, .7, 170, 95); return T.done(1.4, .64) }],
  build2: [.6, 3, T => { T.metal(0, .5, 1500, .06); const f = 420 + T.r() * 60; for (const [m, a, l] of [[1, .5, .42], [2.6, .35, .3], [4.1, .18, .2]]) T.tone(.08, l, a, f * m); T.noise(.08, .05, .5, 1800, 900).tone(.08, .1, .5, 140, 80); return T.done(1.3, .6) }],
  broke0: [.8, 2, T => { for (let i = 0; i < 9; i++) wood(T, i * i * .006 + T.r() * .03, .75 - i * .06, 150 + T.r() * 240); T.noise(0, .3, .5, 1800, 500); return T.done(1.6, .8) }],
  broke1: [.95, 2, T => { T.noise(0, .4, .9, 1100, 240, 'low').tone(0, .2, .7, 120, 50); for (let i = 0; i < 16; i++) T.noise(.05 + T.r() * .6, .04, .28, 900 + T.r() * 2600); return T.done(1.6, .8) }],
  broke2: [1.2, 2, T => { T.noise(0, .1, .6, 2500, 900); for (let i = 0; i < 5; i++) { const f = 240 + T.r() * 700, t = i * .06 + T.r() * .05; T.tone(t, .7 - i * .08, .34, f, f * .96).tone(t, .4, .2, f * 2.7) } return T.done(1.5, .74) }],
  stepRoad: [.14, 5, T => T.noise(0, .055, .6, 850 + T.r() * 300, 380).tone(0, .06, .45, 130, 74).noise(.018, .05, .16, 2600, 1800).done(1, .5)],
  stepGrass: [.2, 5, T => T.noise(0, .13, .5, 1500 + T.r() * 500, 2600, 'band', .7, .014, 5).tone(0, .06, .3, 104, 62).done(1, .42)],
  stepSnow: [.24, 5, T => { T.tone(0, .07, .3, 110, 62); for (let i = 0; i < 9; i++) T.noise(i * .014 + T.r() * .008, .035, .34 * (1 - i / 12), 1900 + T.r() * 1900, 1500, 'band', 2); return T.done(1, .45) }],
  stepWood: [.17, 5, T => { wood(T, 0, .5, 118 + T.r() * 24); return T.done(1, .52) }],
  stepSteel: [.3, 5, T => { const f = 300 + T.r() * 40; T.tone(0, .2, .3, f).tone(0, .13, .16, f * 2.7).noise(0, .04, .4, 1300, 700); return T.done(1, .4) }],
  stepWater: [.36, 4, T => T.noise(0, .28, .5, 900, 2300, 'band', .9, .03, 4.5).tone(.05, .09, .2, 330, 610).done(1, .45)],
  jump: [.22, 3, T => T.noise(0, .16, .5, 600, 1500, 'band', 1, .03, 5).tone(0, .06, .25, 140, 90).done(1, .36)],
  leap: [.4, 2, T => T.noise(0, .3, .6, 700, 3200, 'band', 1.2, .06, 4.6).tone(.0, .22, .22, 330, 690, 'tri', .02, 3).tone(.05, .2, .10, 660, 1380, 'sine', .02, 3).done(1, .44)],
  land: [.3, 3, T => T.noise(0, .14, .7, 520, 170, 'low').tone(0, .15, .8, 112, 46).noise(.01, .07, .2, 1900, 900).done(1.4, .7)],
  eat: [.55, 3, T => { for (let i = 0; i < 3; i++) { const t = i * .17 + T.r() * .02; for (let k = 0; k < 6; k++) T.noise(t + k * .011, .02, .45, 1700 + T.r() * 2400, 1300, 'band', 1.6); T.tone(t, .05, .3, 190, 110) } return T.done(1.1, .42) }],
  drink: [.7, 2, T => { for (let i = 0; i < 3; i++) T.tone(i * .2, .12, .5, 210 + i * 14, 430 + i * 30, 'sine', .02, 2).noise(i * .2, .09, .14, 700, 1100, 'band', 3, .02); return T.done(1, .4) }],
  hurt: [.32, 3, T => T.tone(0, .16, .9, 165, 66).noise(0, .1, .6, 900, 300, 'low').noise(0, .02, .3, 2600, 1800).done(1.5, .66)],
  shieldBreak: [.8, 1, T => { for (let i = 0; i < 14; i++) { const f = 1900 + T.r() * 4300; T.tone(i * .019 + T.r() * .03, .26, .17, f) } T.noise(0, .16, .5, 5200, 2600).tone(0, .22, .4, 620, 180, 'tri'); return T.done(1.2, .6) }],
  hit: [.07, 1, T => T.tone(0, .06, .6, 1180, 980, 'tri', .001).noise(0, .012, .35, 4200, 3400).done(1, .42)],
  head: [.26, 1, T => { bell(T, 0, .5, 1568, .22); T.tone(0, .05, .4, 2350, 1900, 'tri', .001); return T.done(1, .5) }],
  down: [.85, 1, T => { T.noise(0, .3, .5, 1200, 4200, 'band', .8, .02, 5); tune(T, [N.G4, N.B4, N.D5, N.G5], .075, .5, .75, .5); return T.done(1.2, .62) }],
  fall: [1.3, 1, T => { tune(T, [N.D4, N.C4, N.A3, N.G3], .16, .5, .35, .7); T.noise(0, .4, .3, 900, 300, 'low'); return T.done(1.2, .6) }],
  chest: [1.5, 1, T => { for (let i = 0; i < 5; i++) T.tone(i * .16, .9, .16, [N.G4, N.D5, N.B4, N.G5, N.D5][i], undefined, 'sine', .16, 5, .004).tone(i * .16, .7, .05, [N.G5, N.D6, N.B5, N.G6, N.D6][i], undefined, 'sine', .12); return T.done(1, .32) }],
  open: [1.2, 1, T => { T.metal(0, .5, 1700, .05).metal(.07, .4, 2300, .04).throat(.1, .3, .16, 74, 120, [[700, 6, 1], [1500, 7, .6]], .5); wood(T, .4, .5, 130); [N.G4, N.B4, N.D5, N.G5, N.B5].forEach((f, i) => T.tone(.36 + i * .055, .6, .2, f, f, 'sine', .003).pluck(.36 + i * .055, f, .5, .22, .8)); return T.done(1.2, .62) }],
  honk: [.75, 3, T => { const k = .94 + T.r() * .14; T.throat(0, .24, .8, 455 * k, 330 * k, HONK, .03).throat(.3, .3, .7, 420 * k, 285 * k, HONK, .04); return T.done(1.2, .55) }],
  boom: [1.8, 2, T => { T.noise(0, .02, .8, 3000, 1200).noise(0, .8, 1.3, 900, 80, 'low', .8, .002).tone(0, .6, 1.3, 96, 27); T.noise(.1, 1.6, .4, 500, 110, 'low', .6, .12, 5); for (let i = 0; i < 10; i++) T.noise(.15 + T.r() * .6, .05, .14, 1200 + T.r() * 2400); return T.done(2.4, .95) }],
  bell: [1.4, 1, T => { bell(T, 0, .5, 1244, 1.2); bell(T, .13, .36, 1244, 1.1); return T.done(1, .46) }],
  pass: [1.5, 1, T => { tune(T, [N.D4, N.G4, N.B4, N.D5, [N.G5, N.B4]], .1, .5, .8, .8); bell(T, .42, .22, N.G5 * 2, .9); return T.done(1.2, .62) }],
  fail: [.9, 1, T => { tune(T, [N.E4, 0, N.C4, 0, [N.A3, N.E3]], .13, .5, .35, .6); return T.done(1.2, .56) }],
  win: [4.2, 1, T => { const m = [N.G4, N.A4, N.B4, N.D5, N.B4, N.D5, N.E5, N.G5, 0, N.E5, N.G5, 0, N.A5, N.B5, 0, [N.G5, N.B5, N.D6]]; tune(T, m, .135, .42, .85, 1.3); [[0, N.G2 * 2], [2, N.D4], [4, N.C3 * 2], [6, N.E4], [8, N.G2 * 2], [10, N.D4], [12, N.D3], [15, N.G2 * 2]].forEach(([i, f]) => T.pluck(i * .135, f / 2, .9, .55, .2).pluck(i * .135 + .0675, f, .4, .2, .6)); for (let i = 0; i < 16; i++) T.noise(i * .135, .05, i % 2 ? .13 : .06, 5200, 6800, 'high', .7); bell(T, 2.03, .16, N.G6, 1.8); return T.done(1.2, .7) }],
  lose: [2.8, 1, T => { tune(T, [N.B4, 0, N.A4, 0, N.G4, 0, N.E4, 0, 0, [N.D4, N.G3, N.B3]], .17, .45, .45, 1.3); T.pluck(0, N.G2, 1.2, .4, .15).pluck(.68, N.C3, 1, .4, .15).pluck(1.53, N.G2, 1.2, .45, .15); return T.done(1.1, .55) }],
  tick: [.06, 1, T => { T.tone(0, .045, .5, 1500, 1250, 'sine', .001).noise(0, .01, .2, 3200); return T.done(1, .3) }],
  ui: [.09, 1, T => { T.pluck(0, N.D5, .08, .6, .5).tone(0, .04, .25, 880); return T.done(1, .32) }]
}
;[[N.D5], [N.D5, N.G5], [N.D5, N.G5, N.B5], [N.B4, N.D5, N.G5, N.D6], [N.G4, N.B4, N.D5, N.G5, N.B5, N.G6]].forEach((l, i) => { PAINT['pick' + i] = [.5 + i * .16, 1, T => { T.noise(0, .05, .2, 1800, 2900); tune(T, l, .06, .45, .8, .4 + i * .1); if (i > 2) bell(T, l.length * .06, .16, l[l.length - 1], .7); return T.done(1, .4 + i * .035) }] })
// loops, joined end to start by a cross-fade: wind, the crop duster's engine, air past the ears
const LOOPS = {
  wind: [4, T => { T.noise(0, 4.4, .8, 420, 420, 'band', .9, .01, 0).noise(0, 4.4, .25, 1900, 1900, 'band', 1.6, .01, 0); const d = T.d, sr = T.sr; for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] *= .62 + .25 * sin(2 * PI * t / 4) + .13 * sin(2 * PI * t * 3 / 4 + 1) } }],
  howl: [4, T => { const d = T.d, sr = T.sr; let p = 0, q = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, w = sin(2 * PI * t / 4), f = 330 + 70 * w + 26 * sin(2 * PI * t * 2 / 4 + .8); p += f / sr; q += f * 1.505 / sr; d[i] = (sin(2 * PI * p) * .5 + sin(2 * PI * q) * .2) * (.5 + .5 * sin(2 * PI * t / 4 - .7)) * (.8 + .2 * T.r()) } }],
  prop: [2, T => { const d = T.d, sr = T.sr; for (let i = 0; i < d.length; i++) { const t = i / sr; let y = 0; const f = 38; for (let h = 1; h < 18; h++) y += sin(2 * PI * f * h * t + h * h * .7) / (h * .8 + .6) * (h % 3 ? .7 : 1.25); d[i] = tanh(y * (.8 + .22 * sin(2 * PI * 19 * t)) * .8) * .7 } T.noise(0, 2.4, .10, 700, 700, 'band', .8, .01, 0) }],
  air: [3, T => { T.noise(0, 3.4, .7, 820, 820, 'band', .7, .01, 0).noise(0, 3.4, .3, 2600, 2600, 'band', .8, .01, 0); const d = T.d, sr = T.sr; for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] *= .7 + .16 * sin(2 * PI * t * 2 / 3) + .22 * pow(abs(sin(2 * PI * t * 6.5)), 5) } }]
}
// one sound as samples, without any audio device (used by start, and by tests in Node)
export function paint(name, sr = 44100, version = 0) {
  if (SHOT[name]) { const o = SHOT[name], end = max(.045 + o.e[2], ...o.m.map(m => m[0] + .1)); return gunshot(new Tape(sr, end + .05, version + name.length * 31 + name.charCodeAt(0)), o) }
  if (LOOPS[name]) { const [secs, f] = LOOPS[name], over = .4, T = new Tape(sr, secs + over, 5); f(T); const n = secs * sr | 0, m = over * sr | 0, d = T.d, out = d.slice(0, n); let pk = 1e-6; for (let i = 0; i < m && n + i < d.length; i++) { const u = i / m; out[i] = name === 'prop' || name === 'howl' ? d[i] * u + d[n + i] * (1 - u) : d[i] * Math.sqrt(u) + d[n + i] * Math.sqrt(1 - u) } for (const x of out) pk = max(pk, abs(x)); for (let i = 0; i < n; i++) out[i] *= .8 / pk; return out }
  const p = PAINT[name]; return p ? p[2](new Tape(sr, p[0], version * 17 + 3)) : null
}
export const SOUNDS = [...Object.keys(SHOT), ...Object.keys(PAINT), ...Object.keys(LOOPS)]

const SURFACE = { road: 'stepRoad', street: 'stepRoad', sidewalk: 'stepRoad', concrete: 'stepRoad', brick: 'stepRoad', roof: 'stepRoad', grass: 'stepGrass', path: 'stepGrass', dirt: 'stepGrass', snow: 'stepSnow', ice: 'stepSnow', wood: 'stepWood', deck: 'stepWood', steel: 'stepSteel', metal: 'stepSteel', water: 'stepWater', build: 'stepWood' }
const MAT = m => m === 'brick' || m === 1 ? 1 : m === 'steel' || m === 2 ? 2 : 0

export class Sound {
  constructor(ctx) { this.ctx = ctx || {}; this.ac = null; this.level = .8; this.bufs = new Map(); this.voices = []; this.groups = new Map(); this.loops = {}; this.lx = this.ly = this.lz = 0; this.rx = 1; this.ry = this.rz = 0; this.fx = this.fy = 0; this.fz = -1; this.chestT = -9 }
  // ---- the way in. Browsers only allow this from a click; until then every call below is silent.
  start() {
    const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext; if (!AC) return
    if (!this.ac) { let ac; try { ac = new AC({ latencyHint: 'interactive' }) } catch { return } this.wire(ac); this.ac = ac; this.warm() }
    if (this.ac.state === 'suspended') this.ac.resume()?.catch?.(() => { })
  }
  wire(ac) {
    const sr = ac.sampleRate, comp = this.comp = ac.createDynamicsCompressor(); comp.threshold.value = -15; comp.knee.value = 10; comp.ratio.value = 6; comp.attack.value = .002; comp.release.value = .2; comp.connect(ac.destination)
    this.master = ac.createGain(); this.master.gain.value = this.level; this.master.connect(comp)
    this.dryBus = ac.createGain(); this.dryBus.gain.value = .8; this.dryBus.connect(this.master)
    // a city street: a few hard slaps from the fronts on both sides, then a soft dark tail
    const n = 1.9 * sr | 0, ir = ac.createBuffer(2, n, sr), r = mulberry(306)
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let y = 0; for (let i = 0; i < n; i++) { const t = i / sr, a = .5 * exp(-t * 7) + .05; y += (r() * 2 - 1 - y) * a; d[i] = y * exp(-t * 3.4) * min(1, t / .03) * .5 } for (const [t, v] of [[.057, .8], [.093, .62], [.151, .5], [.214, .4], [.297, .3], [.41, .2], [.56, .13]]) { const a = (t + ch * (.011 + t * .06)) * sr | 0; let z = 0; for (let i = 0; i < .012 * sr; i++) { z += (r() * 2 - 1 - z) * (.6 - t * .7); if (a + i < n) d[a + i] += z * v * 1.5 * exp(-i / (.0035 * sr)) } } }
    const verb = ac.createConvolver(); verb.buffer = ir; this.echo = ac.createBiquadFilter(); this.echo.type = 'highpass'; this.echo.frequency.value = 150; this.echo.connect(verb); const wet = ac.createGain(); wet.gain.value = .5; verb.connect(wet); wet.connect(this.master)
  }
  // Paint the common sounds in the quiet seconds after the click, one at a time, so no fight waits for them
  warm() { const list = [...Object.keys(SHOT), 'hit', 'head', 'hurt', 'land', 'jump', 'leap', 'whoosh', 'hit0', 'hit1', 'hit2', 'build0', 'build1', 'build2', 'shell', 'magOut', 'magIn', 'rack', 'boom', 'honk', 'open', 'down', 'pick0', 'pick1', 'pick2']; const go = () => { const k = list.shift(); if (!k || !this.ac) return; for (let v = 0; v < (SHOT[k] ? 2 : PAINT[k][1]); v++) this.buffer(k, v); setTimeout(go, 60) }; if (typeof setTimeout === 'function') { const t = setTimeout(go, 200); t?.unref?.() } }
  buffer(name, v) { const k = name + v; let b = this.bufs.get(k); if (!b) { const d = paint(name, this.ac.sampleRate, v); if (!d) return null; b = this.ac.createBuffer(1, d.length, this.ac.sampleRate); b.getChannelData(0).set(d); this.bufs.set(k, b) } return b }
  volume(v) { this.level = clamp(+v || 0, 0, 1); if (this.ac) this.master.gain.setTargetAtTime(this.level, this.ac.currentTime, .04) }
  listener(camera) { const e = camera?.matrixWorld?.elements; if (!e || !Number.isFinite(e[12] + e[13] + e[14])) return; this.lx = e[12]; this.ly = e[13]; this.lz = e[14]; this.rx = e[0]; this.ry = e[1]; this.rz = e[2]; this.fx = -e[8]; this.fy = -e[9]; this.fz = -e[10] }

  // ---- one voice. At most 24 sound at once: a new one takes the place of the quietest, or stays out if it is quieter than all of them.
  play(name, { vol = 1, rate = 1, pan = 0, cut = 0, delay = 0, echo = 0, group = '' } = {}) {
    const ac = this.ac; if (!ac || !(vol > .004)) return null
    const now = ac.currentTime, L = this.voices; for (let i = L.length - 1; i >= 0; i--) if (L[i].end < now) L.splice(i, 1)
    if (L.length >= VOICES) { let q = null, lv = vol; for (const x of L) { const u = x.vol * clamp((x.end - now) / x.len, 0, 1); if (u < lv) { lv = u; q = x } } if (!q) return null; this.cut(q, .012); L.splice(L.indexOf(q), 1) }
    const b = this.buffer(name, random() * (SHOT[name] ? 2 : PAINT[name]?.[1] || 1) | 0); if (!b) return null
    const s = ac.createBufferSource(), g = ac.createGain(), t = now + delay; s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; let o = s
    if (cut > 0 && cut < 15000) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = .5; o.connect(f); o = f }
    o.connect(g); o = g; if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); o.connect(p); o = p }
    o.connect(this.dryBus); if (echo > .01) { const e = ac.createGain(); e.gain.value = echo; o.connect(e); e.connect(this.echo) }
    s.start(t); const v = { s, g, vol, t, len: b.duration / rate, end: t + b.duration / rate }; L.push(v)
    if (group) { const old = this.groups.get(group); if (old && old.end > now && t - old.t < .3) this.cut(old, .055, t); this.groups.set(group, v); if (this.groups.size > 60) for (const [k, x] of this.groups) if (x.end < now) this.groups.delete(k) }
    return v
  }
  cut(v, secs, at = this.ac.currentTime) { try { v.g.gain.setTargetAtTime(0, at, secs / 3); v.s.stop(at + secs * 1.6) } catch { } v.end = min(v.end, at + secs * 1.6) }
  // Where a sound is: fills this.at {d, vol, pan, cut, delay}. near: metres at which it is down to half.
  place(x, y, z, near) {
    const o = this.at ||= { d: 0, vol: 1, pan: 0, cut: 0, delay: 0 }; if (!Number.isFinite(x + y + z)) { o.d = 0; o.vol = 1; o.pan = o.cut = o.delay = 0; return o }
    const dx = x - this.lx, dy = y - this.ly, dz = z - this.lz, d = hypot(dx, dy, dz), i = 1 / (d || 1), back = (dx * this.fx + dy * this.fy + dz * this.fz) * i
    o.d = d; o.vol = 1 / (1 + pow(d / near, 1.35)); o.pan = clamp((dx * this.rx + dy * this.ry + dz * this.rz) * i, -1, 1) * .85 * min(1, d / 4); o.cut = max(420, 15500 * exp(-d / 120)) * (back < 0 && d > 4 ? 1 + back * .35 : 1); o.delay = min(1.25, d / 343); return o
  }
  spot(name, x, y, z, near, vol = 1, rate = 1, echo = .1) { if (!this.ac) return; const p = this.place(x, y, z, near); if (p.d > near * 14) return; this.play(name, { vol: vol * p.vol, rate, pan: p.pan, cut: p.cut, delay: p.delay, echo: echo * p.vol + .0 }) }

  // ---- firearms
  shot(w, x, y, z, mine = false) {
    if (!this.ac || !SHOT[w]) return; const o = SHOT[w], rate = .97 + random() * .06, auto = WEAPONS[w]?.rate < .2
    if (mine) return void this.play(w, { vol: o.v * .92, rate, echo: .20 * o.v, group: auto ? 'me' : '' })
    const p = this.place(x, y, z, 30 + 26 * o.v); if (p.d > 700) return
    this.play(w, { vol: o.v * .95 * p.vol, rate: rate * (1 - min(.08, p.d / 4000)), pan: p.pan, cut: p.cut, delay: p.delay, echo: o.v * p.vol * (.24 + min(.9, p.d / 160)), group: auto ? `${w}${Math.round(x / 6)},${Math.round(z / 6)}` : '' })
  }
  boom(x, y, z) { if (!this.ac) return; const p = this.place(x, y, z, 60); this.play('boom', { vol: 1.1 * p.vol, rate: .95 + random() * .1, pan: p.pan, cut: p.cut, delay: p.delay, echo: .5 * p.vol }) }
  dry() { this.play('dry', { vol: .5 }) }
  // stage: 'draw' (picked from a slot), 0 'out', 1 'in' or 'shell', 2 'end'. With 'start' or none the whole reload plays at the pace of the firearm.
  reload(w, stage) {
    if (!this.ac) return; const W = WEAPONS[w], one = W?.single; if (stage === 'draw') return void this.play(W ? 'draw' : 'stepWood', { vol: W ? .4 : .22, rate: .95 + random() * .12 })
    const n = typeof stage === 'number' ? stage : { out: 0, in: 1, shell: 1, load: 1, end: 2, done: 2, rack: 2 }[stage]
    if (n === undefined) { const s = W?.reload || 1.6; if (one) this.play('shell', { vol: .55, delay: s * .5 }); else { this.play('magOut', { vol: .5, delay: s * .1 }); this.play('magIn', { vol: .55, delay: s * .58 }); this.play('rack', { vol: .55, delay: s * .82 }) } return }
    this.play(n <= 0 ? one ? 'shell' : 'magOut' : n === 1 ? one ? 'shell' : 'magIn' : 'rack', { vol: .55, rate: .95 + random() * .1 })
  }
  // ---- the stick, building
  swing(kind, x, y, z) {
    if (!this.ac) return; const here = x === undefined, air = kind === undefined || kind === null || kind === '' || kind === 'air' || kind === false
    const k = air ? 'whoosh' : kind === 'p' || kind === 'player' || kind === 'body' ? 'thwack' : 'hit' + MAT(kind), r = .92 + random() * .16
    here ? this.play(k, { vol: air ? .34 : .62, rate: r, echo: air ? 0 : .06 }) : this.spot(k, x, y, z, 12, air ? .34 : .66, r, .15)
  }
  build(mat, x, y, z) { this.near('build' + MAT(mat), x, y, z, .6, 14) }
  broke(mat, x, y, z) { this.near('broke' + MAT(mat), x, y, z, .7, 22) }
  near(k, x, y, z, vol, near) { if (!this.ac) return; const r = .94 + random() * .12; x === undefined ? this.play(k, { vol, rate: r, echo: .08 }) : this.spot(k, x, y, z, near, vol, r, .2) }
  // ---- the body
  step(surface) { if (!this.ac) return; const k = this.ctx.settings?.season === 'winter' && (surface === 'grass' || surface === 'path') ? 'stepSnow' : SURFACE[surface] || 'stepRoad'; this.play(k, { vol: .24 + random() * .05, rate: .92 + random() * .16 }) }
  jump(double) { this.play(double ? 'leap' : 'jump', { vol: double ? .5 : .4, rate: .97 + random() * .06 }) }
  land(v = 5) { this.play('land', { vol: clamp(.16 + (+v || 0) * .035, .16, .85), rate: clamp(1.12 - (+v || 0) * .015, .75, 1.12) }) }
  hurt() { this.play('hurt', { vol: .7, rate: .95 + random() * .1 }) }
  shieldBreak() { this.play('shieldBreak', { vol: .7 }) }
  hitmark(head) { this.play(head ? 'head' : 'hit', { vol: head ? .6 : .5, rate: head ? 1 : .97 + random() * .06 }) }
  down(mine) { this.play(mine === true ? 'fall' : 'down', { vol: .65 }) } // down(true): it was you
  eat() { this.play('eat', { vol: .5, rate: .94 + random() * .12 }) }
  drink() { this.play('drink', { vol: .5 }) }
  // ---- loot and jobs
  pickup(rarity = 0) { this.play('pick' + clamp(rarity | 0, 0, 4), { vol: .55 }) }
  chest(x, y, z) { if (!this.ac) return; const t = this.ac.currentTime; if (t - this.chestT < 1.7) return; this.chestT = t; this.spot('chest', x, y, z, 6, .6, 1, 0) } // may be called every frame
  open(x, y, z) { this.near('open', x, y, z, .62, 14) }
  goose(x, y, z) { this.near('honk', x, y, z, .6, 40) }
  bell(x, y, z) { this.near('bell', x, y, z, .5, 25) }
  pass() { this.play('pass', { vol: .7, echo: .06 }) }
  fail() { this.play('fail', { vol: .6 }) }
  win() { this.play('win', { vol: .8, echo: .08 }) }
  lose() { this.play('lose', { vol: .65, echo: .06 }) }
  tick() { this.play('tick', { vol: .45 }) }
  ui() { this.play('ui', { vol: .45 }) }
  // ---- things that go on: 0 fades out and frees the loop
  loop(name, level, rate = 1, cut = 0) {
    const ac = this.ac; if (!ac) return; level = clamp(+level || 0, 0, 1.2); let l = this.loops[name]
    if (level < .004) { if (l) { l.g.gain.setTargetAtTime(0, ac.currentTime, .22); try { l.s.stop(ac.currentTime + 1.4) } catch { } this.loops[name] = null } return }
    if (!l) { const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = this.buffer(name, 0); s.loop = true; f.type = 'lowpass'; f.frequency.value = cut || 9000; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(this.master); s.start(0, random() * s.buffer.duration); l = this.loops[name] = { s, g, f, level: -1, rate: 0, cut: 0 } }
    if (abs(l.level - level) > .004) { l.level = level; l.g.gain.setTargetAtTime(level, ac.currentTime, .25) }
    if (abs(l.rate - rate) > .004) { l.rate = rate; l.s.playbackRate.setTargetAtTime(rate, ac.currentTime, .2) }
    if (cut && abs(l.cut - cut) > 20) { l.cut = cut; l.f.frequency.setTargetAtTime(cut, ac.currentTime, .25) }
  }
  storm(level) { level = clamp(+level || 0, 0, 1); this.loop('wind', level * .42, .85 + level * .35, 900 + level * 5200); this.loop('howl', level * level * .13, .9 + level * .2, 1600) }
  plane(level) { level = clamp(+level || 0, 0, 1); this.loop('prop', level * .34, .92 + level * .12, 500 + level * 2600) }
  glide(on) { const v = on === true ? .5 : clamp(+on || 0, 0, 1); this.loop('air', v * .36, .9 + v * .3, 1200 + v * 5200) } // true, or how fast 0..1
  stop() { for (const k in this.loops) this.loop(k, 0); if (this.ac) for (const v of this.voices) this.cut(v, .05); this.voices.length = 0 }
}
