# Bridge City Royale: contract for every builder (read all of it first)

A battle-royale mode inside Bridge City, on the real map of Saskatoon. Drop from a crop duster, loot, build, shoot, last one standing; or Roam mode with no storm. Third person, V for first person, double jump. Friends join with a code and chat. 18 in a match, bots fill the empty places.
The hook: Canadian licences. You start with your PAL (non-restricted guns). Pass the range test for your RPAL (restricted guns). Hold a Firearms Office kiosk for Prohibited papers. You may carry a gun you are not licensed for, but it will not fire: the HUD says which licence it needs.
Look: bright, chunky, readable cartoon in the real city, prairie humour. Our own names, words, shapes and sounds. Never copy names, logos, art or wording from Fortnite or Epic, and no real gun maker's name or logo. No blood, no gore: a beaten player pops into a puff of snow and drops their loot. No civilians, police, kids or schools in this mode.

## Rules
- Repo: `/Users/7Sundays/studio/jobs/bridge-city-royale` (cd there in every shell call). Touch ONLY the files your job lists. No git commands, no installs, no deploys, no posts anywhere. Never write to any other folder.
- Read `shared/royale.js`, `shared/royale-build.js`, `src/royale/arena.js` first. All numbers (weapons, licences, storm, items) come from there; never copy them into your file. If one is wrong, say so in your report.
- Plain ES modules, no TypeScript, no new packages. `import * as THREE from 'three'` (the build maps it to three/webgpu, r188). ONLY standard materials (MeshStandard, MeshBasic, MeshPhysical, LineBasic, SpriteMaterial): no ShaderMaterial, no onBeforeCompile, no gl_PointSize points. TSL node materials only if you guard with try. Never add, remove or toggle a light at runtime (it recompiles every shader): glows are emissive or additive meshes.
- Metres, x east, z SOUTH, y up. yaw = compass radians, 0 = north (-z), PI/2 = east. pitch positive UP. forward = (sin yaw·cos pitch, sin pitch, -cos yaw·cos pitch). Models face -Z, so `obj.rotation.y = -yaw`.
- 60 fps on an M1 with 18 players: no allocation per frame, pool everything, few draw calls (merge geometry with vertex colours, InstancedMesh for repeats). mesh.castShadow only on things over 0.5 m.
- Code must load in Node (guard `document`, `window`, AudioContext). Every file passes `node --check`. Tests are `tools/royale/test-<job>.mjs`, run in Node, under 20 seconds.
- Chrome: this Mac has 8 GB. One Chrome at a time for everybody: any script that opens one MUST first `import {shotlock} from '../shotlock.mjs'; await shotlock()`, finish in under 60 seconds and close it. Launch as tools/look2.mjs does. Only jobs marked LOOK may use it, at most 5 runs. Put pictures in `shots/royale/`. Do not build the whole game for a look: esbuild your module into a small page of its own (alias three to three/webgpu as tools/build.mjs does; `renderer = new THREE.WebGPURenderer(); await renderer.init()`).
- Everything received from another player is hostile: numbers may be NaN or huge, strings may be markup. Use textContent, never innerHTML, for names, chat and any outside text.
- Dense, readable code in the style of the repo. Short comments that say why. Aim for a finished result in 15 to 25 minutes. Report in under 200 words: what works, what the test proved, what is missing or doubtful, any change you need in someone else's file.

## Who owns what
| job | files |
|---|---|
| match | src/royale/match.js, tools/royale/test-match.mjs |
| bots | src/royale/bots.js, tools/royale/test-bots.mjs |
| link | src/royale/link.js, online/royale.js, online/worker.js, online/wrangler.toml, tools/royale/test-link.mjs |
| move | src/royale/mover.js, src/royale/cam.js, src/royale/controls.js, tools/royale/test-move.mjs |
| guns | src/royale/guns.js, src/royale/fx.js, tools/royale/look-guns.mjs (LOOK) |
| scenery | src/royale/scenery.js, src/royale/builds.js, tools/royale/look-scenery.mjs (LOOK) |
| avatar | src/royale/avatar.js, src/royale/sound.js, tools/royale/look-avatar.mjs (LOOK) |
| ui | src/royale/ui.js, src/royale/ui-style.js, tools/royale/look-ui.mjs (LOOK) |
| lead | src/royale/index.js, src/royale/arena.js, shared/royale*.js, hooks in src/main.js, src/game/menu.js, docs |

## How a match runs
One player's game is the HOST and runs `Match` (all rules, all bots). Everybody, the host included, talks to it with the same messages through a `link`. Solo play is the same thing with a link that loops back. ids are short strings ('p1', 'b7').

### link.js
`createLink({kind:'solo'|'room'|'lobby', code, name, look}) -> Promise<Link>`; `canRoom() -> Promise<bool>`; `canLobby() -> Promise<bool>`
Link: `kind, me, host, code, peers: Map(id -> {id,name,look})` (me included), `now()` ms, `close()`, `on(event, fn)`, and
- `send(to, msg)` reliable and ordered; to = 'all' (everybody but me) or an id. Any size up to 60 KB: the link splits and joins.
- `pose(arr)` newest wins, to everybody, called at most 12 times a second. `snap(obj)` host only, newest wins, at most 10 a second, under 3 KB.
- `chat(text)`; everybody including me gets 'chat'.
Events: 'msg'(from,msg) 'pose'(from,arr) 'snap'(obj) 'chat'(from,text) 'join'(peer) 'leave'(id) 'host'(id) 'closed'(reason text for the player)

### match.js
`new Match({arena, seed, mode:'royale'|'roam', fill, brains})` with its OWN Arena (new Arena(world)), no DOM, no three.js. `brains`: optional function (match, actor, skill) -> {think(dt)} from bots.js.
`join(id,{name,look,bot})  leave(id)  pose(id,arr)  handle(id,msg)  step(dt)  drain() -> [[to,msg],...]` (to = 'all', which includes the host, or an id) ` snap()  full(id) -> [msg,...]` (everything a newcomer needs, each under 3400 bytes of JSON)
`actors: Map(id -> actor)`; actor = `{id,name,look,bot,alive,phase:'wait'|'plane'|'air'|'ground',pose:[...9],hp,shield,lic,slots:[null|{key,n,mag}] (6),sel,ammo:{},mats:[w,b,s],kills,use,reload}`
Slot 0 is always the stick (`{key:'',n:1}`). Guns: n 1, mag rounds loaded. Food: n in stack.
Phases: 'warmup' (20 s, or 'start' from the host; 6 s in solo) -> 'plane' -> 'play' -> 'over' (14 s, then a new round by itself). roam: straight to 'play', everybody respawns 4 s after going down, keeps licence, loot refills, no storm, no winner.
Squads (`squad: 3`, royale only, numbers in `shared/royale-squads.js`): dealt when the plane leaves, people in the order they joined, bots fill up. Nobody hurts their own squad. Who goes down drops back in by glider after `SQUAD.wait` s while a squadmate stands, until storm phase `SQUAD.last` begins; licence and kills stay, the bag does not. Places count squads, the last squad wins.

Player to host (`handle`):
- `{k:'fire',w,o:[x,y,z],d:[x,y,z],hits:[[id,part,dist,n,at]],b:[[pieceId,n]]}` one trigger pull. The shooter's game does the hit test; part 1 = head; n = pellets that hit. The host checks: alive, w is in the selected slot, licence, magazine, rate (allow 20% lag), distance, and that the ray passes the target's body (or head) where the shooter saw it: `at` = that moment on the host's clock (`samplePose` writes it to `s.at`), at most 0.35 s ago; missing, NaN or in the future = now. Room for error: 0.7 m + the gun's spread at that distance + 0.03 s of the target's speed. Shell weapons send no hits, then `{k:'boom',p:[x,y,z]}` where it burst.
- `{k:'swing',hit:null|{p:id}|{b:pieceId}|{m:0|1|2,at:[x,y,z]}}` hockey stick: hurts, breaks a piece, or harvests material m
- `{k:'build',type,cx,cz,y,r,mat}` · `{k:'take',id}` · `{k:'open',id}` · `{k:'sel',i}` · `{k:'drop',i}` · `{k:'swap',a,b}` · `{k:'reload'}` · `{k:'use'}` (eat the selected food: takes its secs, firing or switching stops it)
- `{k:'jump'}` leave the plane · `{k:'land',v}` touched down at v m/s (over 17: (v-17)*6 damage; 0 after gliding) · `{k:'range',a:'start',id}` · `{k:'range',a:'hit',i}` · `{k:'react',e}` · `{k:'start'}` · office kiosks need no message: standing in the radius is enough

Host to players (`drain`, `full`):
- `{k:'match',mode,squad:1|3,seed,phase,t,plane:{x0,z0,x1,z1,y,secs}|null,centres:[[x,z]..],storm:seconds since it armed or -1,left:seconds in this phase}` on join and every phase change
- `{k:'who',list:[{id,name,look,bot}]}`, in squads also `team` (-1 = not dealt yet) and `out` · `{k:'gone',id}` · `{k:'spawn',id,x,y,z}` put yourself here (id = you), or in squads `{k:'spawn',id,x,y,z,yaw,air:1}` to all: that player drops back in by glider
- `{k:'loot',add:[[id,key,n,x,y,z,mag]],del:[id]}` key: a weapon, an item, `ammo:<type>`, `mat:<0|1|2>`, `card:1` (a found RPAL, rare)
- `{k:'chests',list:[[id,kind,x,y,z,yaw]]}` kind 'chest'|'ammo'|'drop' · `{k:'opened',id,by}` · `{k:'airdrop',id,x,y,z,secs}` a supply crate on its way down
- `{k:'stands',list:[[id,'range'|'office',x,y,z,yaw]]}`
- `{k:'build',add:[[id,typeIndex,cx,cz,y,r,mat,hp,by]],del:[id],hp:[[id,hp]]}`
- `{k:'me',hp,shield,alive,phase,lic,slots,sel,ammo,mats,kills,use:null|{key,left,secs},reload:seconds left,place,back:seconds until I drop back in, or 0}` to one player, whenever something changed (at most 10 a second)
- `{k:'shot',by,w,o,d}` to all · `{k:'swung',by,hit}` · `{k:'boom',by,x,y,z}` · `{k:'hit',id,by,n,head,shield,x,y,z}` (to the shooter and the target) · `{k:'down',id,by,w,place,left}` (by '' = the Blizzard, w 'fall' = a fall; in squads place is 0 while a squadmate stands, and back = seconds until they return) · `{k:'wiped',team,place,left}` a whole squad is out
- `{k:'range',id,by,s:'start'|'hit'|'pass'|'fail',n,left,targets:[[x,y,z]..],i}` · `{k:'office',id,by,f}` f 0..1, -1 stopped · `{k:'lic',id,lic}`
- `{k:'feed',text,kind:'info'|'good'|'bad'}` · `{k:'say',id,text}` a bot talks · `{k:'react',id,e}` · `{k:'over',winner,name,secs}`, in squads also `team` and `names`, and name is the squad's
snap: `{t,ph,n:alive,storm,b:[[id,...pose 9,hp,shield]..],h:[[id,hp,shield,at,x,z]..]}` b = bots, h = humans; at, x, z = when the host last heard where that person is, and what it heard (`heardAt` in smooth.js turns that into the host's clock)

### bots.js
`brain(match, actor, skill 0..1) -> {think(dt)}`; `BOT_NAMES`, `botLook(rng)`. A brain moves its own actor (writes actor.pose, simple physics through match.arena) and acts only through `match.handle(actor.id, msg)`, exactly like a person. 17 brains must cost under 2 ms a frame together: think in turns, cheap checks first. They drop, loot, keep inside the storm, fight with human-like aim error and reaction time, build a wall when shot, heal, take the range test sometimes, chat a prairie one-liner now and then. Beatable: a new player should win a fight against most of them.

### mover.js, cam.js, controls.js
`new Mover(arena, {push})` push(pos,r) optional extra collisions (parked cars). `pos,vel` {x,y,z}, `yaw,pitch,heading,speed,grounded,mode:'plane'|'dive'|'glide'|'foot'|'swim',jumps,crouch,fallSpeed`; `step(dt, cmd)`; `teleport(x,y,z)`; `leavePlane(x,y,z,yaw)`; `flags(extra)`; `pose(held, extraFlags)` -> the 9 numbers; `events` array you empty: ['jump'] ['double'] ['land',v] ['step'] ['splash'] ['glide']. Fast and crisp: run 5.2, sprint 8.2, crouch 2.4 m/s, instant-feeling starts and stops, air control, coyote time 0.1 s, jump buffer 0.12 s. DOUBLE JUMP: a second press in the air gives a full strong jump (once, back after landing, also after leaving a ledge). Step up 0.6 m, stand on roofs, ramps, floors, walls; bump the head on ceilings. Dive steers at 30 m/s, glider opens by itself 45 m over the ground or on jump, glides 13 m/s forward and 5.5 down, no landing damage.
`new Cam(camera, arena)`: `mode 'third'|'first'`, `update(dt, mover, {aim,zoom,held,alive,spectate})`, `ray(o,d)` where the crosshair looks (o on the camera line but never behind the player, d unit), `kick(r)`, `shake(n)`. Over the right shoulder, close in when aiming, pulls in at walls and never sees through them, smooth, no sickness. Field of view 74 on foot, w.zoom when aiming.
`new Controls(canvas)`: `enable() disable()`, `frame(dt)` -> one reused cmd: `{mx,my,yaw,pitch,jump,jumpHeld,sprint,crouch,fire,fireHeld,aim,reload,use,slot:-1..5,step:-1|0|1,build,piece:-1..3,turn,mat,view,map,inv,chat,react:-1..5,menu}` (booleans are presses this frame unless named Held; aim, sprint and crouch are held states). Keyboard and mouse with pointer lock, gamepad, and touch buttons (own small DOM layer, shown only on touch). Keys: WASD, mouse, Shift sprint, Space jump, C or Ctrl crouch, left click fire, right click aim, R reload (turn the piece while building), E use/pick up/open, 1-6 slots, wheel, Q build mode, Z X F G wall floor ramp roof (each also enters build mode), T material, V view, M map, Tab inventory, Enter chat, B react wheel, Esc menu. Never act on keys typed into an input. `sensitivity`, `locked`, `onLockLost`.

### guns.js, fx.js
`makeGun(key) -> THREE.Group` for every weapon key and '' (hockey stick), facing -Z, grip at the origin, real size, `userData {muzzle:Vector3, support:Vector3 (left hand), length, two:bool}`; one or two draw calls each, cached geometry. Each reads at once as its type: wood stocks, steel, blaze orange on the goose gun, a real scope on the bolt. `new ViewGun(camera)` first-person gun: `set(key)`, `update(dt,{speed,aim,grounded,reload,lookX,lookY})`, `fire()`, `swing()`, `visible`. 
`new Fx(scene, camera)`: `tracer(o,to,w)`, `flash(pos,dir,w)`, `impact(p,n,kind)`, `boom(p)`, `puff(p,size,color)`, `pop(p)` (a beaten player), `goose(o,d)` -> {pos,vel,done} drawn flying shell, `number(p,n,head,shield)` floating damage number, `swoosh(p)`, `update(dt)`. All pooled.

### scenery.js, builds.js
`makeLoot(key)`, `new LootField(scene)`: `add(id,key,n,x,y,z) remove(id) nearest(x,y,z,r) update(dt,camera)` (bobbing, slow turn, rarity-coloured glow, draws at most the nearest 60); `new Chests(scene)`: `add(id,kind,x,y,z,yaw) open(id) nearest(x,y,z,r) update(dt)` (chest = a wooden hockey-gear trunk with a golden glow, ammo = a green can, drop = a crate under a parachute with beacon smoke); `new Stands(scene)`: `add(id,type,x,y,z,yaw) targets(id,list) hitTarget(id,i) rayTargets(o,d,range) -> {i,t} nearest(x,y,z,r) progress(id,f) update(dt)` (range = red-white booth with pop-up gopher targets; office = small federal-looking kiosk, flag, counter bell); `new Duster(scene)` the yellow plane: `set(x,y,z,yaw) visible update(dt)`; `makeGlider(color)` a giant bunnyhug (hoodie) parachute worn above the player; `new Blizzard(scene)`: `update(dt, storm, camera, camPos)` storm = result of stormAt: a towering soft wall of blowing snow, plus snow and white haze round the camera when outside.
`new Builds(scene)`: `add(piece) hp(id,hp) remove(id) ghost(piece|null, ok, mat) clear() update(dt)`: instanced per type and material, wood planks / brick / corrugated steel, pops into place in 0.18 s, cracks darken as hp falls, a translucent blue ghost for the preview (red when not ok).

### avatar.js, sound.js
`new Avatar(ctx, {id,name,look,me})` draws any player: `group`, `update(dt, s, distance)` with s = `{x,y,z,yaw,pitch,speed,vy,flags,held,alive}`, `setHeld(key)`, `fire()`, `swing()`, `react(e)`, `hurt()`, `muzzle(out)`, `visible`, `dispose()`. Built on people/character.js createCharacter(look,{lod}) and people/anim.js Animator: legs and body from the Animator, both hands on the gun, chest and head follow pitch, crouch, dive (belly down), glide (hanging under makeGlider), swim, plane (hidden). lod 0 near, lod 1 beyond 25 m, animate less often far away, hide beyond 420 m. Look is cleaned with cleanLook from shared/online.js; players are always adults: force kid false, height 1.7 or more. Name tag (canvas sprite) only for real people, not bots.
`new Sound(ctx)`: own WebAudio graph, everything synthesised: `start() volume(v) listener(camera) shot(w,x,y,z,mine) dry() reload(w,stage) swing(hitKind,x,y,z) build(mat) broke(mat) step(surface) jump(double) land(v) glide(on) pickup(rarity) chest(x,y,z) open() hurt() shieldBreak() hitmark(head) down() eat() drink() storm(level 0..1) plane(level) goose() bell() pass() fail() win() lose() tick() ui()`. Each gun type sounds different; distance muffles.

### ui.js
`new UI(root = document.body)`: `on(event, fn)`, `update(dt, v)` every frame with the view below, `toast(text, sub, kind)`, `feed(parts)`, `chat(name, text, kind, color)`, `hit(head, shield)` (hit marker), `hurt(angle)` (direction flash), `openChat() openMap(bool) openInventory(bool) openMenu(bool)`, `typing`, `blocking` (true when a panel needs the mouse), `lobby(state|null)`, `end(state|null)`, `show(bool)`, `dispose()`.
v = `{hp,shield,alive,phase,lic,slots,sel,ammo,mats,mat,kills,left,place,use,reload,building,piece,x,z,yaw,storm,stormLeft,stormMoving,outside,prompt:{key,text,sub,bad}|null,aim,scope,spread,mode,view:'third'|'first',others:[{x,z,yaw,color,friend,name}],pings,fps,ping,range:null|{n,of,left},office:null|{f},spectate:null|name,map:canvas,mapScale,mapBounds}`
Events out: 'play'({mode,kind:'solo'|'room'|'lobby',code,name}) 'start' 'leave' 'chat'(text) 'swap'(a,b) 'drop'(i) 'select'(i) 'setting'(name,value) 'react'(e) 'closed'
lobby state: `{canRoom,canLobby,code,name,mode,players:[{name,color,me,host}],status,phase,left,invite}`: title, name field, Royale or Roam, Play solo with bots, Create a crew code, Join with a code, player list, copy code, Start now for the host; a "Your licences" strip showing the ladder and "You have your PAL."

## Test, build, ship
- `node tools/royale/test-arena.mjs` and the other `test-*.mjs`: geometry, rules, bots, link, movement. `node tools/royale/sim.mjs 5` plays a whole match with bots and prints who beat whom. `LEN=130` cuts it short.
- `node tools/royale/play.mjs 20` plays it in Chrome (one Chrome at a time on this Mac): pictures in `shots/royale/`, errors on the console. `serve.mjs` is the small local server it uses, with the crew relay for two-player tests.
- `node tools/build.mjs --ship` is the full game. `PUBLIC=1 node tools/build.mjs --ship` is the build for a page anybody can open: no family house, no kid character, a plain school.
- Two ways to play with friends: on the site, a WebSocket to the lobby worker (`online/`, needs a deploy, migration v2); on a claude.ai page, the `room` capability (signed-in teammates only).
