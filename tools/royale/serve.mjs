// The game plus a tiny lobby server for tests on this Mac. serve(html) -> {url, close}. Speaks just enough WebSocket (RFC 6455) for the royale relay in online/royale.js.
import http from 'http'; import { createHash } from 'crypto'; import { readFileSync, existsSync } from 'fs'; import path from 'path'
const TYPES = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.html': 'text/html' }
export async function serve(html, { port = 0, Room = null } = {}) {
  const rooms = new Map()
  const srv = http.createServer((q, s) => {
    const f = decodeURIComponent(q.url.split('?')[0]).slice(1)
    if (f === 'api/lobbies') { s.setHeader('content-type', 'application/json'); return Room ? s.end('[{"id":"test","name":"Test","count":0}]') : (s.statusCode = 404, s.end()) }
    if (f.startsWith('assets/') && !f.includes('..')) { const g = path.join(process.env.ROOT || '.', f); if (!existsSync(g)) { s.statusCode = 404; return s.end() } s.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream'); return s.end(readFileSync(g)) }
    s.setHeader('content-type', 'text/html'); s.end(html)
  })
  srv.on('upgrade', (q, k) => {
    const code = new URL(q.url, 'http://x').searchParams.get('royale'); if (!Room || !code) return k.destroy()
    k.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + createHash('sha1').update(q.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n')
    let r = rooms.get(code); if (!r) { r = { room: new Room({ name: code }) }; r.timer = setInterval(() => r.room.tick(), 66); rooms.set(code, r) }
    const frame = (op, b) => { const n = b.length, h = n < 126 ? Buffer.from([128 | op, n]) : n < 65536 ? Buffer.from([128 | op, 126, n >> 8, n & 255]) : (() => { const x = Buffer.alloc(10); x[0] = 128 | op; x[1] = 127; x.writeBigUInt64BE(BigInt(n), 2); return x })(); if (!k.destroyed) k.write(Buffer.concat([h, b])) }
    const conn = { send: s => frame(1, Buffer.from(s)), close: () => { frame(8, Buffer.alloc(0)); k.end() } }
    let buf = Buffer.alloc(0), parts = [], gone = false; const bye = () => { if (!gone) { gone = true; r.room.disconnect(conn) } }
    r.room.connect(conn)
    k.on('data', d => {
      buf = Buffer.concat([buf, d])
      for (;;) {
        if (buf.length < 2) return; let n = buf[1] & 127, o = 2; if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); o = 4 } else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); o = 10 }
        if (buf.length < o + 4 + n) return; const m = buf.subarray(o, o + 4), b = Buffer.from(buf.subarray(o + 4, o + 4 + n)); for (let i = 0; i < n; i++) b[i] ^= m[i & 3]; const op = buf[0] & 15, fin = buf[0] & 128; buf = buf.subarray(o + 4 + n)
        if (op === 8) { bye(); return k.end() } if (op === 9) { frame(10, b); continue } if (op === 10) continue
        parts.push(b); if (fin) { const t = Buffer.concat(parts).toString(); parts = []; try { r.room.message(conn, t) } catch (e) { console.log('server', e.stack) } }
      }
    })
    k.on('close', bye); k.on('error', bye)
  })
  await new Promise(r => srv.listen(port, '127.0.0.1', r))
  return { url: `http://127.0.0.1:${srv.address().port}`, close() { for (const r of rooms.values()) clearInterval(r.timer); srv.closeAllConnections?.(); srv.close() }, rooms }
}
