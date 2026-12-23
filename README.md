# Bridge City: Saskatoon

An original open-world browser game on the real street map of Saskatoon: downtown, City Park, Nutana and the university, then east through Sutherland, Forest Grove, Erindale, Arbor Creek, Willowgrove, Evergreen, Aspen Ridge and Brighton. One HTML file, no network at runtime.

- Play: `out/index.html` (open it in Chrome, Safari or Edge)
- Build: `node tools/build.mjs` (add `--dev` for readable code)
- Map data: `python3 tools/bake.py` turns the OpenStreetMap and elevation files in `in/` and `in/east/` into `data/city.bin.gz` (about a minute). To add a neighbourhood: fetch it with `tools/osm.sh query.txt out.json`, add its elevation tiles to `in/dem/`, widen the bounds in `bake.py`, re-bake. `tools/bake_v1.py` is the first release's version, kept for reference.
- Checks: `node tools/bot.mjs jobs` plays all 12 jobs, `node tools/bot.mjs law` tests arrest and hospital, `node tools/sound.mjs` tests audio, `node tools/smoke-*.mjs` test each part, `node tools/play.mjs menu|walk|drive|bridge` press real keys. Run one Chrome test at a time.
- Map checks: `node tools/drive.mjs x,z x,z ...` drives the real route on autopilot and lists crashes and bumps, `node tools/lanes.mjs` scans every lane for obstacles, `node tools/east.mjs` tests the cab, traffic and walkers in the new area, `node tools/turns.mjs "Road" x0 z0 x1 z1` lists a road's cross streets.
- Walk-in store at Seven Sundays: `src/world/store.js` (room, furniture, where each key works). Check: `node tools/store.mjs`.
- Controller in the store: `src/game/pad-nav.js` (stick or D-pad moves, A picks, B leaves; Y opens). Check: `node tools/shop-pad.mjs`.
- Meewasin X at Kinsmen Park (the washroom and canteen building): `src/game/meewasin.js` is the door, `data/meewasin-x.html` is the finished games page, copied to `out/` by the build and shown over the city. Check: `node tools/meewasin.mjs`.
- The Shop (B at the till inside): `src/game/shop.js`, prices at the top. Purchases save on the device under `bridge.city.shop.1`. Checks: `node tools/shop.mjs`, `node tools/shop-touch.mjs`, and `node tools/shop-online.mjs` with the lobby server running.
- Useful address options: `?auto` skips the menu, `?hour=22`, `?season=winter`, `?q=low|medium|high`
- Code: `src/world` (map, buildings, landmarks), `src/vehicles`, `src/people`, `src/game` (jobs, police, HUD, audio). Rules every part follows: `docs/CONTRACT.md`
- Photos in `in/ref` are reference only and are not in the game. Map data © OpenStreetMap contributors (ODbL).

## The look (Dec 22, 2026)
Our own original game: name, characters, wording and all art are ours. Google Street View was only looked at to learn facts (materials, colours, floors, trees, street furniture). No Google picture, texture, mural or logo is in the game.
- `src/render/post.js` light, contact shading, glow, film curve. `src/world/facade.js` walls and windows. `src/world/downtown.js` the hand-noted table of real buildings (`TABLE` by map id, `NAMED` by name).
- `src/world/forest.js` + `trees.js` trees (Astra 6.3 built the tree models). `grass.js` lawns. `src/vehicles/curb.js` parked cars.
- Photos: `node tools/look.mjs <sheet> "hour=15" x,z,tx,tz,up,tup ...` or `rX,Z,side,dir`. What is solid near a point: `node tools/near.mjs x,z`.
- `data/src_before_look/` is the source from before this work.

## Online play
- `shared/online.js` quests, limits and the clean-up rules both sides use. `src/net/` the game side. `online/` the lobby server (Cloudflare Worker + one Durable Object per lobby).
- Run it on this Mac: `npx wrangler dev` through `tools/dev-online.sh`, then open http://127.0.0.1:8799
- Checks: `node tools/test-lobby.mjs` (rules), `node tools/play-online.mjs main` and `crew` (two or three real browsers), `node tools/crowd.mjs` and `crowd.mjs phone` (15 players), `node tools/quest-roads.mjs` (time limits).
- Put it live: `node tools/build.mjs`, then `wrangler deploy` inside `online/`.
- Traffic, pedestrians and police are local to each player. Face photos never leave the device.
