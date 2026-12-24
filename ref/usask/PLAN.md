# University of Saskatchewan, true to life: groundwork (Dec 24 2026)

## 1. The one thing to know first
**The campus is already in the game's map.** `data/city.bin.gz` (what ships) covers x -1572..8980, z -6484..1280. Campus, College Quarter, Varsity View, Sutherland are inside it. (`data/city.json` is the OLD small map, x -1572..1845, z -2004..1280; do not judge by it.) Three things are wrong with the campus that is there, and one strip is missing:

| | fact (measured by `ref/usask/tools/compare.py`) |
|---|---|
| Heights | 53 of 114 named campus buildings are more than 3 m wrong. Health Sciences is 11 m in the game, 32 m in truth. Murray 11 / 30. Thorvaldson-Spinks 7.8 / 26. Seager Wheeler 10.4 / 34. |
| Ground | typical miss 0.7 m round the Bowl, 1.0 m at College Quarter; the river bank at campus sits about 5 m too low. Grid is 8 m, so berms, ramps and sunken entries are absent. |
| Map ids | buildings with x > 1845 or z < -2004 were baked with an EMPTY id. Specs in `data/spec.json` are looked up by id, so nobody can give Thorvaldson, Physics or Engineering a real front until ids are filled. `ref/usask/osm_to_game_index.json` pairs 1,300 OSM ids with their index in `city.bld`. |
| Missing strip | everything south of z = 1280: 8th Street (z about 1590), south Grosvenor Park, Broadway from Main to 8th. |

## 2. How the map is stored, and what has to happen to extend it
`data/city.bin.gz` = gzip of: uint32 JSON length, JSON, then the height grid (uint16 zigzag deltas, all low bytes then all high bytes, 4 cm steps, planar predictor; y = 0 is river level 469.0 m). Reader in Python: `ref/usask/tools/mapstat.py`. Made by `tools/bake.py`; built into the page by `tools/build.mjs`. Lines are decimetres, first point absolute then deltas.
- `b` bounds, `cs` 8 m cell, `nx`,`nz` 1321 x 972. `nodes` [x,z,y,signal,stop]. `edges` [nodeA,nodeB,line,deckHeights|0,halfWidth,lanes,oneway,name,class,speed]. `svc` service roads [line,half,alley]. `paths` [line,half,kind 0 sidewalk 1 path 2 dirt]. `cross`. `rails`. `wn`/`we` walk graph. `bld` [ring,height,kind,id,name,era]; kinds 0 house 1 garage 2 apartments 3 shop 4 office 5 church 6 school/civic 7 industrial. `land` [kind,ring,sport]; 1 grass 2 pitch 3 parking 7 wood 9 water. `trees`,`lamps`,`bus` flat x,z lists. `poi`. `river`, `ponds` [ring,level], `places` neighbourhood outlines.

**Do not re-run `tools/bake.py`.** Its inputs (`in/*.json`, `in/east/*`, `in/dem/*.png`, `data/dem.npy`) are not in this copy, and house heights come from one random stream in file order, so a fresh download would change houses all over town. Write a patch tool instead, `tools/extend.py`:
1. Read the shipping file. Keep every existing array item at its index; only append.
2. Fill the empty `bld[i][3]` ids on campus from `osm_to_game_index.json`; check nothing reads "empty id" as "new area" (`src/g2/arch/index.js` line 31 and 44 look up `SPEC[b.id]`).
3. Replace campus heights with LiDAR ones (`lidar.high` for one-mass buildings; masses need specs, see 4). Do not use rows where `holes` > 0.12.
4. Heights grid: set `b[3]` to 1760, add 60 rows of 1321. LiDAR ground (`raw/lidar_south_dtm.npz`) covers x -1600..2272 only; east of that use the same z14 elevation tiles the old bake used (tile rows 5397..5403 already reach 1760). Blend over 40 m at z = 1280.
5. On campus and the bank overwrite the 8 m grid with LiDAR ground (`raw/lidar_core_dtm.npz`, minus 469.0), blended over 60 m at the edge. For steps, ramps and berms add a second fine grid (2 m, x 1100..2750, z -700..800, about 620,000 cells) that `world.terrain()` reads first. Roads' `nodes[].y` and decks must be re-read from the new ground, and the University Bridge abutment checked.
6. Append roads, paths, buildings, land, trees from `ref/usask/usask.json` with z > 1280. The old bake cut roads 9 m inside the edge: weld each cut end at z = 1271 to its continuation (same street name, within 3 m) for `edges` and again for `we`. River ring: re-clip to z 2160.
7. Code that knows the size: `world.bounds` comes from `b`, so `src/g2/ground.js` and `src/game/quests.js` follow by themselves. Only the old seam is typed in: 1845 / -2004 in `src/world/world.js` lines 88, 102 and `src/world/buildings.js` line 115.
8. Size: strip z 1280..1760 adds about 1,850 buildings between x -200 and 3400 (now 41,369). Fine for the map; the arch budget by distance must hold.

## 3. What is in `ref/usask/`
- `usask.json` (2.9 MB, game coordinates). Counts in `counts.json`: buildings 7,745 (3,924 with LiDAR height), roads 1,891 (273 km with service roads), paths 2,007 (227 km), stairs 37, parking 111, bus stops 154, trees 599 (OSM has few; LiDAR shows thousands), fences 31, lawns and other land 376, entrances 140 (135 on campus, `of` = building id), signals 179, crossings 542, places 166, benches/bins/art/other props 350.
- Per building `lidar`: `ground`, `roof` (median), `high` (92nd percentile), `top`, `low`, `masses` (heights of separate parts), `pitched` (share of sloped roof), `holes` (share with no roof return).
- `campus_relief.jpg`: 1 m relief from above, x 1000..2750, z -1450..950 (1 pixel = 1 m), red = map outline, yellow = path, blue = indoor link. Best single picture for roof shapes and tree cover.
- `commons_photos.json`: 253 openly licensed photos with licence, credit, place.
- `raw/`: Overpass answers (gzip, in git) and LiDAR windows (`*.npz`, 16 MB, on disk only; `lidar.py` fetches them again in about 3 minutes). `tools/`: `fetch.sh`, `lidar.py`, `clean.py`, `compare.py`, `commons.py`, `mapstat.py`. All can be re-run.
- **LiDAR trap:** flat roofs above roughly 35 m were dropped as noise. Arts Tower and The Luther read as ground. Arts Tower: 14 x 40 m, corners (1679,-233) (1691,-195) (1678,-191) (1666,-228), 11 floors; height about 40 m is an ESTIMATE, only edge returns at 28 m survive. Check by photo.

## 4. The buildings
Size = tight box in metres. Height = LiDAR main roof / upper roof, metres above ground, 2021 (2019 in gaps). Floors: H = heritage register, O = OpenStreetMap, W = Wikipedia, e = my estimate from height. Walls: H = heritage register; "?" = not found, take from photos. Photos = file names in `commons_photos.json`.

| # | Building | map id | size | height | floors | walls | roof | photos outside / inside |
|---|---|---|---|---|---|---|---|---|
| 1 | Peter MacKinnon (College Bldg, 1913) | w39160255 | 71x37 | 13.9 / 15.6 | 2.5 + basement H | greystone, granite base, sandstone trim H | hipped slate, copper flashing | College Building 1-3; Peter MacKinnon Building in Winter / Convocation Hall |
| 2 | Administration (1987) | w39160256 | 59x52 | 14.8 / 16.5 | 3 H O | greystone, Tyndall trim H | pitched, atrium skylight | Administration Building; Admin / - |
| 3 | Saskatchewan Hall (1912) | w39160250 | 86x57 | 9.8 / 12.3 | 3 H | greystone, sandstone trim, bay windows H | slate, dormers, copper eaves | Saskatchewan Hall; Residence Hall Sidewalk / Under Sask Hall |
| 4 | Qu'Appelle Hall (1916) | w39160222 | 72x34 | 12.4 / 15.5 | 3 to 4 H | greystone, Indiana limestone H | pitched, slate | Courtyard Steps / - |
| 5 | Qu'Appelle Hall addition (1963) | w39160218 | 43x13 | 12.3 / 12.5 | 4 e | ? | flat | - |
| 6 | Athabasca Hall (1964) | w39160253 | 83x81 | 8.9 / 11.3 | 3 e | ? | mostly flat | - |
| 7 | Marquis Hall (1964) | w39160217 | 58x50 | 10.9 / 12.7 | 3 e | NOT mainly greystone H; ? | flat | - |
| 8 | Place Riel | r20254725 | 36x12 | 7.6 / 7.8 | 2 e | ? | flat | - (outline in OSM is only a piece, 397 m2; draw the rest from relief + campus map) |
| 9 | Murray Library (1956, later wing) | w39160219 | 106x86 | 11 to 14, south block 29.6 | 4 and 3 H, tall block 7 e | greystone, Tyndall trim and spandrels, granite panels H | flat | - / Rows of Bookshelves (check which library) |
| 10 | Arts (1960 to 1967) | w39160012 | 159x125 | wings 8 to 10, tower lost, see trap | tower 11, wings 2 H | Tyndall + greystone, enamel panels, gold aluminium frames H | flat; one sawtooth wing; octagon theatre H | Arts Side Entrance; Between Arts and Thorv / View from the Arts Tower 1-2 (look out) |
| 11 | Thorvaldson (1924) + Spinks | r19658599 | 138x117 | old 10 to 13.5, Spinks 25.9 | old 3 e, Spinks 6 e | greystone, Indiana limestone, granite base H; Spinks ? | slate; Spinks flat | Spinks Addition; Between Arts and Thorv / - |
| 12 | Physics (1921) | r19606909 | 93x84 | 7 to 14.8 | 3 e | greystone, Indiana limestone, granite base H | slate | Physics Building; Old Physics Building / Empty Physics Foyer |
| 13 | Geology | w39085583 | 107x67 | 13.1 / 15.9 | 3 e | ? | flat + atrium glass | Geology Building / T-Rex; Minerals 1-2 |
| 14 | W.P. Thompson Biology (1960) | w39085624 | 69x63 | 10.2 / 13.6 | 3 e | ? | flat | - / Room 52 |
| 15 | Collaborative Science Research | w962347373 | 71x22 | 19.7 / 20.8 | 5 e | ? | plant on roof | - |
| 16 | Agriculture and Bioresources | w1470076187 | 170x86 | 28.5 / 31.7 | 6 O | ? (stone and much glass) | flat, curved plan | Spring Day; View from Ag 4-7 (look out) / Ag Atrium; 5th Floor Ag Bridge; Sunny Corridor |
| 17 | Kirk Hall | w39161324 | 67x46 | 11.2 / 14.5 | 3 e | yellow brick, limestone trim, Norman tower H | pitched parts | Kirk Hall; Kirk Hall Front / - |
| 18 | Engineering | w39159689 | 206x133 | 8.4 / 12.9, top 16.6 | old part 2 + attic H | old part red-brown brick, limestone H; additions ? | old part slate; rest flat | Engineering Building; Engineering-UofS / - |
| 19 | Health Sciences A, B, D | w39084238 | 114x105 | 14 to 32, top 35 | old wing 4 H, towers 7 e | old wing greystone, Tyndall trim H; D wing ? | old pitched, new flat | Health Sciences Building; DWingExpansion / - |
| 20 | Health Sciences E | w274894210 | 144x73 | 17.4 / 21.5 | 5 e | ? | flat | Health Sciences E Wing / - |
| 21 | Dental Clinic | w39159794 | 51x33 | 12.0 / 16.9 | 3 H | greystone, Tyndall, concrete, canted walls H | flat | - |
| 22 | Education | w39084240 | 141x124 | 9.5 / 16.5, top 19 | 4 e | ? | flat | Education Building University of Saskatchewan; Side Entrance / - |
| 23 | Law (1967) | w39159865 | 48x38 | 12.5 / 16.8 | 3 H | greystone, Tyndall H | stepped | College of Law / College of Law Atrium |
| 24 | Edwards School of Business | w39159869 | 83x50 | 12.0 / 13.9 | 3 H | greystone, Tyndall H | flat | - |
| 25 | PAC (Kinesiology) | w23329795 | 140x82 | 13.9 / 14.4 | 3 O | ? | flat, wide | - |
| 26 | Memorial Union (Louis') | w39160254 | 46x41 | 8.7 / 11.9 | 3 H | greystone, limestone trim, Tyndall steps H | slate | - |
| 27 | University Club / House | w275859023 | 37x28 | 6.2 / 9.7 | 2 H | greystone, sandstone quoins H | gabled, open rafters | - |
| 28 | St. Thomas More College | w39159793 | 92x60 | 10.1 / 13.5 | 3 e | greystone, granite base, Tyndall trim, copper doors H | flat + chapel | StThomasMoreCollegeUofS / - |
| 29 | Gordon Oakes Red Bear Centre | w962347368 | 40x33 | 11.1 / 12.8 | 2 O | ? | curved, flat | Gordon Oakes-Red Bear Centre / - |
| 30 | Archaeology | w39161332 | 56x18 | 13.6 / 14.0 | 2 H | greystone, Indiana limestone, granite base H | parapet, tower H | Archaeology and Anthropology Building / - |
| 31 | John Mitchell | w39085625 | 75x60 | 8.1 / 11.4 | 2 e | yellow brick, limestone trim H | flat | - |
| 32 | Observatory (1929) | w279021724 | 16x8 | 4.8 / 7.8 | 1 + dome | greystone, limestone trim H | copper dome H | - |
| 33 | Merlis Belsher Place | w688965120 | 151x92 | 11.9 / 12.8 | 2 e | ? | flat | - (opened after most photos) |
| 34 | Saskatoon Field House | w23174078 | 114x98 | 10.1 / 10.4 | 1 | ? | flat | - |
| 35 | Griffiths Stadium + Clubhouse | w276427984 | 98x16 | 5.3 / 12.2 | 2 e | ? | canopy | Griffiths Stadium - Saskatoon (2025); East Side; west side stands / Clubhouse Gym |
| 36 | Stadium Parkade | w23173840 | 124x60 | 14.3 / 15.1 | 5 O | ? | open deck | University Lands / - |
| 37 | College Quarter: Pine, Birch, Aspen, Spruce | w236361460 w236361461 w236361458 w236361459 | about 70x45 each | 15.0 / 17.0 | 5 O | ? | flat | Pine and Birch Halls; Spruce Hall; College Quarter Residences; U of S College Quarter a-c / - |
| 38 | Graduate House | w236361501 | 83x75 | 17.7 / 22.7 | 6 e | ? | flat | U of S Graduate House; Graduate House Residence / - |
| 39 | McEown Park: Seager Wheeler, Assiniboine, Wollaston, Souris | w39084495 w39084494 w39084496 w39161360 | 27 to 43 wide | 34 / 33 / 32 / 28 | 14 / 11 / ? / 9 W | ? | flat | McEown Park Buildings; Residence-Towers / - |
| 40 | Diefenbaker Canada Centre | w39084239 | 67x56 | 5.5 / 6.7 | 1 e | ? | flat | - |
| 41 | St. Andrew's College | w275551468 | 68x68 | 13.2 / 14.2 | 3 e | greystone, granite, Indiana limestone H | slate, copper ridges H | StAndrewsCollegeUofS / - |
| 42 | President's Residence | w275859018 | 30x15 | 8.4 / 10.1 | 3 H | greystone, limestone H | slate H | President's Pl / - |
| 43 | Stone Barn (1912) | w39160457 | 68x51 | 10.5 / 13.0 | 2 e | granite walls and piers, cedar shingles H | gambrel, cupolas H | - |
| 44 | Little Stone School (1887) | w275551469 | 13x8 | 5.2 / 7.0 | 1 H | pink, red, grey prairie stone H | gabled | One Room Schoolhouse; First Victoria School / Front of the Class |
| 45 | Royal University Hospital + Jim Pattison Children's | w39084236 w1263140815 | 159x106, 133x87 | 20 / 23, 27 / 35 | 5 e, 4+ O | ? | flat | Royal University Hospital; Jim Pattison Childrens Hospital / - |

Also: Memorial Gates (greystone + limestone; photo Memorial Gates), McLean Hall, Emmanuel Chapel and St. Chad Chapel (w39159690, w39159691, w275733567; greystone, sandstone, slate H), Rugby Chapel (w275733566, wood, gothic), Williams (brick, Tyndall trim H; RJD-Williams-Building), Western College of Veterinary Medicine (w39085234, 204x147), Heating Plant (w39084987), Synchrotron (w39084234). "Aird" is Aird Street (residence Lot U), not a hall on the current map. Voyageur Place = the courtyard and halls 3 to 6.

**Photo licences.** The 253 are CC BY 2.0/2.5/3.0/4.0, CC BY-SA 2.0/3.0/4.0 and a few public domain; exact licence and credit per file in `commons_photos.json`. Use them to LOOK at. Putting a photo itself into a texture needs its credit in `docs/CREDITS.md`, and BY-SA would put that texture under BY-SA, so do not. No photo found of: Place Riel inside, Arts tunnel or ramp, Marquis, PAC, MUB, Law outside sides, Merlis Belsher. Sam can fill these fast with his phone in one walk (list in section 8).

## 5. Inside (public places only)
- About 1.5 km of tunnels and skywalks join more than 20 buildings round the Bowl (USask onboarding page).
- **Indoor loop** (USask wellness page, seen through search text only): Place Riel, residence, College Building, Physics, up the stairs, Geology (Tim Hortons, dinosaurs), Thorvaldson, Arts walkway, Arts Tunnel, back to Place Riel.
- **Arts ramp** (USask event map text): stairs DOWN go to the Arts Tunnel for Place Riel, Murray, Marquis, Health Sciences, Gordon Oakes; ramp UP to floor 2 goes to Thorvaldson, Geology, Thompson, Physics, Agriculture, Engineering, Archaeology.
- Exact lines already in `usask.json` (`indoor`, `bridge`, `covered`): Arts to Thorvaldson skywalk w1470067558; Thorvaldson to Geology w1430097045; Collaborative Science to Agriculture w1470053782; Geology to Physics w1420119748; College Drive footbridge to the Parkade w243599603. Tunnels are not in OSM: take them from the "Below Ground Building Links" on the campus map PDF.
- Food and study places to name (USask onboarding page): Lower Place Riel food court; Tim Hortons in Arts Tunnel, Geology, Lower Marquis, Health Sciences, Education; Louis' in MUB; Ag Cafe floor 2; Choices at STM; Murray, Law, Education, Engineering, Science and Health Sciences libraries. Plain lettering, no logos.
- Floor plans: USask publishes an Education building map (link below). Health Sciences plans are behind a login: leave alone. No other plans found. Build the other insides from photos and the public routes, and say they are "inspired by", not exact.

## 6. Parking and the real walk to class
Lots from the USask campus map (Oct 2025) and student parking page. Walks measured along mapped paths outdoors, metres (80 m = 1 minute).

| Lot | who | game x, z | Arts | Place Riel | Thorvaldson | Engineering | Agriculture | Education | PAC |
|---|---|---|---|---|---|---|---|---|---|
| S, Innovation Blvd (w274198305) | students | 1894, -733 | 781 | 1038 | 811 | 759 | 672 | 542 | 964 |
| Z, Campus Dr behind Engineering (w278439109) | students | 2358, -241 | 808 | 863 | 739 | 343 | 462 | 905 | 513 |
| Y and Q, East Rd off Preston (w276510638) | students (map calls Q staff) | 2409, -521 | 1132 | 1230 | 1012 | 656 | 669 | 1026 | 889 |
| 20, Preston and College (w276658621) | students, pay | 2526, 413 | 1344 | 1278 | 1286 | 978 | 1097 | 1575 | 980 |
| Stadium Parkade (w23173840) | students, residence, pay | 2060, 183 | 736 | 564 | 716 | 806 | 820 | 1018 | 589 |
| W, College Quarter | residence | 1915, 560 | 1026 | 854 | 1005 | 1112 | 1125 | 1308 | 895 |
| U, McEown Park (w39084498, w276658624) | residence | 2092, 658 | 1177 | 1005 | 1157 | 1173 | 1228 | 1459 | 957 |

Lots 1, 3, 4, 5 (under Agriculture), 7, 13, 16, 17, 18, 21 are pay lots; A to T are staff. Bus riders arrive at the Place Riel terminal (stops 5903, 5904 at 1767, -27), Campus Dr / Agriculture (2156, -315), Commerce Loop (1633, -411). **Hero walks to make perfect:** (a) Lot S, past Education, Arts, the ramp, Bowl; (b) Stadium Parkade, College Drive footbridge, PAC, MacKinnon, Bowl; (c) College Quarter, Cumberland, College Drive crossing, Place Riel, Arts Tunnel; (d) Varsity View, Wiggins or Bottomley, College Drive, Place Riel.
Student areas in the data: Varsity View about 1,760 buildings, Grosvenor Park 547, Broadway to 8th 435. Streets and houses only. Nothing about who lives where was collected, and none should be.

## 7. Open sources
| What | Link | Licence |
|---|---|---|
| OpenStreetMap | openstreetmap.org/copyright | ODbL; credit "(c) OpenStreetMap contributors" in the game |
| 1 m LiDAR ground and surface, 2019 and 2021 (HRDEM, NRCan) | open.canada.ca, "High Resolution Digital Elevation Model"; datacube.services.geo.ca/stac/api, collection hrdem-lidar | Open Government Licence - Canada; credit line needed |
| Campus map PDF (Oct 2025), lots and building links | maps.usask.ca/documents/campus-map.pdf | USask copyright: facts only, never copy the drawing |
| Parking | parking.usask.ca/options/student.php, parking.usask.ca/parking-maps.php | facts |
| Heritage Register 2013 (590 pages: walls, trim, floors, old drawings, photos) | leadership.usask.ca/documents/administration/heritage-register.pdf (117 MB; text kept in `raw/heritage.txt`, not committed) | USask copyright: facts only |
| Core Area Master Plan 2003, College Quarter Master Plan, Vision 2057 | leadership.usask.ca/administration/campus-planning.php | same; not read yet |
| Education building map | education.usask.ca/documents/building-information/education-building-maps.pdf | openly published; not read yet |
| Getting around campus | cgps.usask.ca/onboarding/arrival/first-time-on-campus.php | facts |
| University Archives building histories | scaa.usask.ca/uofs_buildings | site refuses automated readers; open by hand |
| City open data | saskatoon.ca/services-residents/connect-your-city/open-data | contents and licence NOT confirmed |
| Photos | commons.wikimedia.org, Category:University of Saskatchewan | per file |
No crest, wordmark or Huskies logo in the game without the university's written yes; the name in plain lettering is as far as the contract goes.

## 8. Build order, 9 agents a round
**Round 1, the ground truth (nothing pretty until this is in).** 1 `tools/extend.py`: ids, LiDAR heights, south strip. 2 Fine campus ground grid and river bank, roads re-seated. 3 Spec format: add building masses (parts with own height and roof) and test on Murray. 4 Greystone, Tyndall, slate and copper materials, matched to photos. 5 Collegiate Gothic kit: arches, crenellation, bay windows, dormers, quoins, buttresses. 6 The Bowl: lawn, elms, ring path, steps. 7 Campus trees from LiDAR crowns. 8 Paths, stairs, bike racks, lamps, benches from `usask.json`. 9 Checker: same view, game beside photo, for 12 fixed spots; add them to `tools/spots.json`.
**Round 2, round the Bowl (one building group each).** 1 MacKinnon + Administration. 2 Thorvaldson + Spinks. 3 Physics + Geology + Thompson + Collaborative. 4 Arts with tower. 5 Murray + Gordon Oakes. 6 Place Riel + bus terminal + Marquis. 7 Saskatchewan, Qu'Appelle, Athabasca, Voyageur Place, Palliser Garden. 8 Memorial Union + University Club. 9 Agriculture + Kirk.
**Round 3, outer campus.** 1 Engineering + Archaeology + Mitchell. 2 Health Sciences + Dental. 3 Hospitals. 4 Education. 5 Law + Edwards + Diefenbaker. 6 PAC. 7 STM, Emmanuel, St. Andrew's, chapels, Observatory, Stone School, Gates. 8 Vet Med, Synchrotron, Heating Plant, research park. 9 Farm: Stone Barn, dairy, crop fields.
**Round 4, where students live and park.** 1 Griffiths Stadium + Clubhouse. 2 Merlis Belsher + Field House. 3 Pine, Birch, Aspen, Spruce. 4 Graduate House + McEown Park. 5 Parkade + footbridge. 6 Lots S, Y, Z, 20 with rows, plug-in posts, signs. 7 Varsity View. 8 Grosvenor Park + Cumberland. 9 Broadway to 8th Street.
**Round 5, inside.** 1 Arts Tunnel. 2 Arts ramp and lobby. 3 Lower Place Riel. 4 Geology atrium with T-Rex. 5 Skywalks Arts, Thorvaldson, Geology, Physics. 6 Murray ground floor. 7 Agriculture atrium. 8 Convocation Hall. 9 Load/unload of insides, frame rate, phone.
**Round 6, life and proof.** 1 Student crowds by hour. 2 Transit buses on real stops. 3 Winter: plug-ins, snow banks. 4 Night lighting. 5 Campus missions (late for class: Lot S to Arts). 6 Safewalk, food places. 7 Phone budget. 8 Photo comparison, 40 spots, fix list. 9 Fixes.

**For Sam, one phone walk fixes the biggest gap:** Place Riel (upper, lower), Arts Tunnel, Arts ramp, Marquis, PAC front, Murray front, MUB, Merlis Belsher, Arts Tower from the Bowl. His own photos have no licence problem. Public halls only, few faces.
