// Where to draw somebody whose position arrives a few times a second. Pure: no DOM, no three.js (tools/royale/test-smooth.mjs).
// A buffer is a list of [time, pose]; pose = [x, y, z, yaw, pitch, speed, vy, flags, held] (cleanPose in shared/royale.js).
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => v < a ? a : v > b ? b : v
// Fair hits: a shot tells the host what moment its shooter was looking at, on the host's clock. An entry that came with its host time keeps it ([time, pose, host time]). A person's poses
// come straight from them, so nobody knows when the host heard those, until it says so: see heardAt. samplePose then writes that moment to s.at (undefined = not known yet).
const LEAD = .18, BACK = .3 // guess ahead this long when nothing new comes, then ease back to the last place we were told

export function pushPose(b, t, q, at) {
  const l = b[b.length - 1]
  // further than anybody can move in that time (the host's own limit): they were put there, so start again instead of sliding across the city
  if (l && Math.hypot(q[0] - l[1][0], q[2] - l[1][2]) > 14 + 45 * Math.max(0, t - l[0])) b.length = 0
  b.push([t, q, at]); if (b.length > 8) b.shift()
  if (at === undefined) { const h = b.heard ||= []; h.push([t, q[0], q[2]]); if (h.length > 24) h.shift() } // two seconds of them, for heardAt
}
// The host heard this person say x, z at its time `at`. Find that pose here: the difference between the two clocks is all it takes. Standing still says nothing: which of the equal ones was it?
export function heardAt(b, at, x, z) {
  if (!b.heard || !Number.isFinite(at) || at === b.last) return; b.last = at; let e = null
  for (const h of b.heard) if (Math.abs(h[1] - x) < .006 && Math.abs(h[2] - z) < .006) { if (e) return; e = h }
  if (!e) return; const off = at - e[0]; b.off = b.off === undefined || Math.abs(off - b.off) > .4 ? off : b.off + (off - b.off) * .25
}

export function samplePose(b, t, s) {
  if (!b.length) return false
  let i = b.length - 1; while (i > 0 && b[i][0] > t) i--
  const A = b[i], B = b[Math.min(b.length - 1, i + 1)], f = B === A ? 0 : clamp((t - A[0]) / (B[0] - A[0] || 1), 0, 1), a = A[1], c = B[1]
  s.x = a[0] + (c[0] - a[0]) * f; s.y = a[1] + (c[1] - a[1]) * f; s.z = a[2] + (c[2] - a[2]) * f
  const when = e => e[2] ?? (b.off === undefined ? undefined : e[0] + b.off), wa = when(A), wc = when(B); s.at = wa === undefined || wc === undefined ? undefined : wa + (wc - wa) * f
  // A pose is only sent when it changes. So silence means late news or somebody standing still: a guess must never outlive its moment
  if (B === A && b.length > 1 && a[5] > .3) {
    const g = Math.max(0, t - A[0]), lead = g < LEAD ? g : LEAD * clamp(1 - (g - LEAD) / BACK, 0, 1)
    if (lead > 0) { const z = b[i - 1], d = Math.max(.02, A[0] - z[0]); s.x += (a[0] - z[1][0]) / d * lead; s.z += (a[2] - z[1][2]) / d * lead; if (s.at !== undefined) s.at += lead }
  }
  s.yaw = a[3] + wrap(c[3] - a[3]) * f; s.pitch = a[4] + (c[4] - a[4]) * f; s.speed = c[5]; s.vy = c[6]; s.flags = c[7]; s.held = c[8]
  return true
}
