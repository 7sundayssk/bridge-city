// The web side of the lobbies: serves the game, lists lobbies, and hands each player's socket to its lobby.
import { DurableObject } from 'cloudflare:workers'
import { Room } from './lobby.js'
import { RoyaleRoom } from './royale.js'
import { LOBBIES, CODE } from '../shared/online.js'

const names = new Map(LOBBIES)
export class Lobby extends DurableObject {
  async fetch(req) {
    const room = this.room ??= new Room()
    if (req.headers.get('Upgrade') !== 'websocket') return Response.json({ count: room.count })
    room.name = new URL(req.url).searchParams.get('name')
    const [client, ws] = Object.values(new WebSocketPair())
    ws.accept()
    const conn = { send: s => ws.send(s), close: why => { try { ws.close(1000, why) } catch { } } }
    room.connect(conn)
    ws.addEventListener('message', e => room.message(conn, e.data))
    ws.addEventListener('close', () => { room.disconnect(conn); conn.close('bye') })
    ws.addEventListener('error', () => room.disconnect(conn))
    this.timer ??= setInterval(() => {
      room.tick()
      if (room.empty) { clearInterval(this.timer); this.timer = null }
    }, 66)
    return new Response(null, { status: 101, webSocket: client })
  }
}
// A crew in Bridge City Royale: the same socket handling with another room behind it.
export class Royale extends Lobby { room = new RoyaleRoom() }
const lobby = (env, id) => env.LOBBY.get(env.LOBBY.idFromName(id))
const count = async (env, id) => (await (await lobby(env, id).fetch('https://lobby/')).json()).count

export default {
  async fetch(req, env) {
    const url = new URL(req.url)
    if (url.pathname === '/api/lobbies') return Response.json(await Promise.all(LOBBIES.map(async ([id, name]) => ({ id, name, count: await count(env, id) }))), { headers: { 'cache-control': 'no-store' } })
    if (url.pathname === '/ws') {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 })
      // Only our own page may open a socket.
      let from; try { from = new URL(req.headers.get('Origin')).host } catch { }
      if (from !== url.host) return new Response('Forbidden', { status: 403 })
      const royale = url.searchParams.get('royale')?.toUpperCase()
      if (royale !== undefined) return CODE.test(royale) ? env.ROYALE.get(env.ROYALE.idFromName(royale)).fetch(new Request('https://royale/?name=' + royale, req)) : new Response('No such crew', { status: 404 })
      const id = url.searchParams.get('lobby'), code = url.searchParams.get('crew')?.toUpperCase()
      if (!names.has(id) && !CODE.test(code ?? '')) return new Response('No such lobby', { status: 404 })
      return lobby(env, code ? 'crew:' + code : id).fetch(new Request('https://lobby/?name=' + encodeURIComponent(code ? 'Crew ' + code : names.get(id)), req))
    }
    return env.ASSETS.fetch(req)
  }
}
