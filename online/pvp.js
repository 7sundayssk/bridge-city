// Server side of player against player. In lobby.js, beside the 'emote' line:
//   else if (m.t === 'pvp') pvp(this, p, m, now)
// It only passes a small message to one other player in the same room. The game that receives it decides what
// happens to its own player, so nobody can set another player's health or drag them into a fight.
const KINDS = ['punch', 'challenge', 'answer', 'again', 'leave', 'bout', 'keys']
export function pvp(room, p, m, now) {
  const q = room.players.get(m.to), d = m.d
  if (!q || q === p || !d || typeof d !== 'object' || !KINDS.includes(d.k) || JSON.stringify(d).length > 3000) return
  if (d.k === 'punch') { // arm's reach, with room for lag
    if (!q.s || !p.s || Math.hypot(q.s[0] - p.s[0], q.s[2] - p.s[2]) > 5) return
    if (now - (p.punchAt ?? 0) < 200) return
    p.punchAt = now
  }
  // 60 messages a second at most, bursts of 60. A bout uses about 22.
  p.pvpLeft = Math.min(60, (p.pvpLeft ?? 60) + (now - (p.pvpAt ?? now)) * .06); p.pvpAt = now
  if (p.pvpLeft < 1) return
  p.pvpLeft--
  p.active = now
  room.send(q, { t: 'pvp', from: p.id, d })
}
