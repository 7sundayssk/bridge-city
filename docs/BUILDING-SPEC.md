# Building spec (what the photo researchers write, what src/g2/arch builds)
One JSON object per building, keyed by map id (from `node tools/bld.mjs`). Coordinates: metres. Bays, windows and signs read LEFT TO RIGHT as you stand on the street looking at the wall.
```json
{"w467673361":{
 "name":"Seven Sundays block","addr":"249 2nd Ave S","seen":true,"storeys":2,"height":8.4,
 "roof":{"type":"flat","mat":"gravel","parapet":0.7,"cornice":"metalcap","corniceCol":"#2c2b2a","units":["hvac","vent"]},
 "wall":{"mat":"brick","col":"#6b4a3a"},
 "faces":[{"dir":"E","street":"2nd Avenue South",
   "ground":{"h":4.0,"mat":"panel","col":"#3d3b38","bays":[
      {"type":"shop","w":5,"knee":0.45,"mull":3,"transom":true,"frame":"#b9bcbd"},
      {"type":"recess","w":2.4,"depth":1.4,"soffit":"cedar","door":"glass","frame":"#b9bcbd"},
      {"type":"pier","w":0.6,"mat":"brick","col":"#5a3a2c"}]},
   "upper":[{"storeys":1,"h":3.6,"mat":"panel","col":"#3d3b38","win":{"type":"slider","n":3,"w":2.2,"h":1.3,"sill":1.1,"frame":"#26262a","lintel":"none","sillMat":"none"},
             "bands":[{"y":0,"h":0.25,"out":0.06,"mat":"metal","col":"#2c2b2a"}],"piers":null}],
   "signs":[{"text":"SEVEN SUNDAYS","x":0.62,"w":7.5,"y":3.55,"h":0.7,"style":"channel","font":"flare","col":"#f4f2ee","bg":null,"lit":true}],
   "awnings":[{"x":0.2,"w":4,"y":3.0,"h":1.0,"out":1.1,"shape":"slope","col":"#6d1f1f","text":""}],
   "extras":["gooseneck_lamps","planter","ac_unit","fire_escape","downpipe","vines","mural","balconies","flagpole","ramp"]}],
 "notes":"one short line only if something does not fit the format"}}
```
- **mat**: brick, brick_smooth, brick_glazed, stone (smooth ashlar), tyndall (mottled limestone), stone_rough, stucco, concrete, precast (exposed aggregate), panel (flat metal panel with joints), ribbed (corrugated), siding (lap), shake, batten, tile, granite, marble, wood, cedar, glass (curtain wall), metal, block (CMU), shingle.
- **ground bay types**: shop (glass storefront), door (single), doors2, recess (set-back entry), window, garage, loading, blank, pier, arcade (open column bay with glass behind), grille, revolving, stairs. `w` = metres; they are scaled to fit the wall.
- **win types**: sash (double hung), casement, fixed, slider, picture, ribbon (continuous strip), punched, bay, arched, curtain (whole wall glass), balcony (door + balcony), louvre, glassblock, none. `n` = count across the wall per storey, `group` = how many touch each other. `spandrel` = {"h":,"mat":,"col":} between storeys for ribbon/curtain.
- **cornice**: none, metalcap, stonecap, simple, dentil, bracket, balustrade, stepped. **roof types**: flat, gable, hip, mansard, shed, chateau, dome, barrel. Houses add `"dormers":n,"chimney":"brick","porch":{"w":,"d":,"cover":true,"posts":2},"ridge":"NS|EW","pitch":35`.
- **sign styles**: channel (separate letters), board (flat panel), blade (sticks out), painted, neon, box (lit box), awning. **fonts**: sans, bold, condensed, serif, flare (like Optima), script, slab, western.
- Signs: plain lettering of the real name only. Never copy a logo drawing. Colours: judge the material in even light, sRGB hex. `seen:false` when you guessed.
- `upper` lists storey groups bottom to top. Blank side walls need no face entry: `wall` covers them.
