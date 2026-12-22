# BRIDGE CITY: SASKATOON — build contract

Browser open-world game (third-person, on foot + driving, wanted level, missions) on the REAL map of
downtown Saskatoon + City Park. Quality bar: "how is this running in a browser?" Stylised-realistic,
coherent scale, rich silhouettes, warm prairie light. No placeholder boxes. No external assets, no network
at runtime: every mesh, texture and sound is made in code. No copyrighted names/logos from other games.

## Rules for every module
- Plain ES modules, `import * as THREE from 'three'` (version in node_modules). No TypeScript, no other deps.
- `BufferGeometryUtils` from 'three/addons/utils/BufferGeometryUtils.js' is allowed.
- 1 unit = 1 metre. x = east, z = SOUTH (north is -z), y = up.
- `heading` is compass radians: 0 = north (-z), PI/2 = east (+x). forward = (sin h, 0, -cos h).
  Models are built facing -Z (nose at -z), origin at ground centre, so `obj.rotation.y = -heading`.
- Touch ONLY the files you own. Never run git, never install packages, never open a browser.
- Target 60 fps on an M1: few draw calls. MERGE geometry; use vertex colours or few shared materials; InstancedMesh for repeats.
  Never allocate per frame in update loops (reuse vectors). Dispose nothing shared.
- MeshStandardMaterial (or Physical for car paint). Lighting is supplied by the world (sun + hemisphere + env map).
- Every file must pass `node --check` and your own node smoke test (`node tools/smoke-<you>.mjs`), with DOM-free construction where
  possible; guard `document` use so geometry can be built in node. Canvas textures: only create when `typeof document!=='undefined'`.
- Season 'summer' | 'winter' and time-of-day exist; ctx.night is 0..1.

## ctx (built by main.js, passed to every system)
ctx = {
  THREE, scene, camera, renderer,
  world,            // below
  events,           // { on(name, fn), emit(name, data) } synchronous
  rng,              // () => 0..1 seeded
  settings: { season, quality, look },   // look = the player's appearance, see people
  time,             // seconds since start
  night,            // 0 day .. 1 night
  player,           // people/player.js instance
  vehicles, traffic, peds, police, missions, hud, audio
}
Every system: `constructor(ctx)` or `create(ctx)`, and `update(dt)`; dt already clamped to <= 0.05.

## world (I, DigiMini, write this)
world.heightAt(x, z, y?)      -> ground height. With y given, returns a bridge deck when y is at/above that deck (within 2.5 m below).
world.normalAt(x, z, y?, out) -> THREE.Vector3
world.surfaceAt(x, z, y?)     -> 'road'|'lane'|'sidewalk'|'path'|'parking'|'grass'|'water'
world.collide(pos, radius, y) -> pushes pos{x,z} out of buildings/solid props; returns null or {nx,nz,depth,kind}   (kind 'building'|'prop')
world.raycast(ax,ay,az, bx,by,bz) -> fraction 0..1 to the first building hit, or 1
world.waterY                  -> river surface height
world.bounds                  -> {minX,maxX,minZ,maxZ}
world.graph = {               // drivable road graph, real OSM geometry
  nodes: [{ id, x, z, y, out:[edgeIds], inc:[edgeIds], signal:bool, stop:bool }],
  edges: [{ id, a, b, pts:[[x,z],...], len, name, cls, lanes, half, speed, rev, bridge }]
  // DIRECTED: each edge is one direction of travel a->b. Two-way streets give two edges with rev = the opposite edge id (one-way: rev=-1).
  // pts = centreline of the whole road; lanes = lanes in THIS direction; half = half road width in metres; speed = m/s.
  // On two-way streets drive to the RIGHT of the centreline; one-way: lanes spread across the full width.
}
world.nearestEdge(x, z)       -> { edge, t (metres along), dist }
world.walks                   // { nodes:[{x,z,out:[]}], edges:[{a,b,pts,len}] } undirected sidewalk/path graph for pedestrians
world.signalState(nodeId, heading) -> 'green'|'amber'|'red'  for traffic arriving on that compass heading
world.streetName(x, z)        -> 'Spadina Crescent East' or '' ;  world.placeName(x,z) -> 'City Park' | 'Downtown' | ...
world.pois = [{name, kind, x, z}]

## Events
'enterVehicle'{vehicle} 'exitVehicle'{vehicle} 'crash'{x,z,force,vehicle,other} 'pedHit'{ped,byPlayer} 'crime'{type,x,z,severity}
'wanted'{level} 'busted' 'wasted' 'cash'{amount,reason} 'objective'{text} 'toast'{text,sub} 'missionStart' 'missionDone' 'horn' 'radio'{station}
'punch' 'jump' 'splash' 'doorOpen'
