const locations={
  bess:['Delta Bessborough',52.12609,-106.65896], vimy:['Vimy Bandshell',52.12452,-106.65927],
  university:['University Bridge',52.1303,-106.6492], remai:['Remai Modern',52.12318,-106.66772],
  canada:['Canada Building',52.12719,-106.66584], senator:['Hotel Senator',52.12659,-106.66329],
  midtown:['Midtown',52.12768,-106.66747], tcu:['TCU Place',52.12869,-106.66767],
  hall:['City Hall',52.13068,-106.66024], knox:['Knox',52.13024,-106.65446],
  kinsmen:['Kinsmen Park',52.13417,-106.65292], hub:['Wonderhub',52.13483,-106.64912],
  hospital:['City Hospital',52.13573,-106.65431], traffic:['Traffic Bridge',52.12163,-106.66327],
  home:['Seven Sundays · 249 2nd Ave S',52.12628,-106.66527],
  club:['The Clubhouse · 200 3rd Ave S',52.12689,-106.66292], weir:['The Weir',52.14098,-106.64186]
}
export const PLACES=Object.fromEntries(Object.entries(locations).map(([key,[name,lat,lon]])=>
  [key,{name,x:(lon+106.662)*Math.cos(52.13*Math.PI/180)*111320,z:-(lat-52.13)*111320}]))
// An invented shop on the grass by Willowgrove Square. In metres, and not moved to the nearest road.
PLACES.butcher={name:'The Wobbly Cleaver',x:7151,z:-1986,exact:true}
// Three quests that are not driving (quests.js). Open grass, checked with tools/spots.mjs.
PLACES.garden={name:'Gnome Sweet Gnome',x:517,z:-462,exact:true}
PLACES.moose={name:'Moose Trouble',x:1057,z:-1296,exact:true}
PLACES.saucer={name:'Something Landed Here',x:6891,z:-1946,exact:true}
const quest=(q,round,time,name)=>({type:'quest',q,round,time,name})
const talk=(at,line)=>({type:'talk',at,line})
const go=(at,text)=>({type:'goto',at,text})
const get=(at,text,line)=>({type:'collect',at,text,line})
const drive=(at,time,text)=>({type:'drive',at,time,text})
const deliver=(at,text,line,time)=>({type:'deliver',at,text,line,time})
const follow=(at,text,goose=false)=>({type:'follow',at,text,goose})
const race=(via,time)=>({type:'race',via,time})
const hunt=(round,time,text)=>({type:'hunt',at:'butcher',round,time,text})
const evade=level=>({type:'evade',level,text:'Break sight and slip out of the search area.'})
const jobs=[
  ['threads','A Bunnyhug for Two','home',125,[
    talk('home','Jules — Carter! Someone ordered a bunnyhug for two. I put two hoodies in the bag just in case.'),
    go('canada','Meet the rink volunteer at the Canada Building.'),
    get('canada','Pick up the embroidered name tags.','Jules — Left sleeve says SKIP. Right sleeve says ALSO SKIP. Good luck.'),
    deliver('club','Drop the team kit at the Clubhouse.','Skip — Our first matching uniforms in 23 years. You’re a beauty.')]],
  ['plug','The Longest Extension Cord','club',190,[
    talk('club','Skip — Minus forty and I drove off with my block heater plugged in. Find the orange cord?'),
    get('senator','Recover the plug outside the Hotel Senator.','Carter — Found the plug. The rest of it’s still going.'),
    get('midtown','Coil up the rest at Midtown.','Carter — That’s enough cord to plug in a whole street.'),
    drive('tcu',90,'Drive the cord to the TCU Place loading bay.')]],
  ['echo','Sound Check','tcu',260,[
    talk('tcu','Mo — Follow the blue sound van. If we lose the drummer again, it’s an acoustic set.'),
    follow('vimy','Stay within 85 m of the sound van.'),
    deliver('vimy','Unload the kick drum by the bandshell.','Mo — That thump on the way over? Pothole. We sampled it.')]],
  ['vico','Cold Chain','bess',320,[
    talk('bess','Jules — A wedding party wants Vi-Co instead of champagne. I love this town.'),
    drive('midtown',80,'Drive to Midtown before the dairy counter closes.'),
    get('midtown','Load the chocolate milk.','Carter — I’ve got six cases and exactly one straw.'),
    deliver('bess','Return the cold Vi-Co to the Bessborough.','Jules — The toast was lovely. Everyone has a moustache.',85)]],
  ['frame','One Take Only','remai',400,[
    talk('remai','Mo — We’re shooting a prairie action picture. Your co-star is a bridge.'),
    drive('traffic',90,'Drive to the Traffic Bridge for the opening shot.'),
    {type:'stunt',at:'vimy',speed:13,time:95,text:'Pass the bandshell camera at 47 km/h or faster.'},
    go('knox','Meet the film crew at Knox for wrap.'),talk('knox','Mo — The bridge nailed it. You were pretty good too.')]],
  ['lights','Parade Permit','hall',475,[
    talk('hall','Jules — The rink float has a siren. Turns out the permit only covers the papier-mâché.'),
    drive('knox',75,'Drive the parade route past Knox.'),evade(2),
    deliver('club','Return the silent siren to the Clubhouse.','Skip — Next year we’re doing a kazoo section.')]],
  ['north','The Night Shift','hospital',560,[
    talk('hospital','Lou — Our night shift built a little rink. Can you round up the loaner skates?'),
    get('hub','Collect the tiny skates at Wonderhub.','Lou — Those ones go on over boots. Genius.'),
    get('kinsmen','Collect the grown-up pairs at Kinsmen Park.','Lou — Check the laces. A goose ate one last year.'),
    drive('weir',165,'Pick up the last pair at the weir.'),
    deliver('hospital','Bring the skates back to City Hospital.','Lou — First lap’s yours, Carter.',120)]],
  ['dawn','Seven Sunrises','home',900,[
    talk('home','Jules — Seven stops before the team photo. Get everybody up. You know the route.'),
    race(['club','bess','knox','university','hub','kinsmen','hall'],390),
    deliver('home','Bring the team back to Seven Sundays.','Jules — Nobody blinked. Even the goose is looking right down the lens.')]],
  ['taxi','Meter Running','senator',140,[
    talk('senator','Fare — Take the scenic route if you like. I’m early for once.'),
    { ...drive('hospital',145,'Drive your fare to the drop-off.'),choices:['hospital','remai','hub','tcu','bess'] }]],
  ['food','Perogy Patrol','canada',165,[
    get('canada','Collect the hot perogies.','Skip — Sour cream rides shotgun. It gets carsick.'),
    deliver('tcu','Deliver the first order to TCU Place.','Mo — My compliments to whoever fried the onions.',95),
    deliver('hall','Deliver lunch to City Hall.','Carter — Still steaming. No ticket.',80)]],
  ['race','River Run','traffic',360,[
    race(['remai','midtown','hall','university','weir'],340)]],
  ['goose','Honk If You’re Hungry','kinsmen',115,[
    talk('kinsmen','Lou — That goose took my toque. Follow him, but give the fellow some room.'),
    follow('hub','Keep the toque thief in sight.',true),
    get('hub','Recover the abandoned toque.','Lou — He left us a feather. I think that’s an apology.')]],
  ['birds','Birds for the Butcher','butcher',350,[
    talk('butcher','Orsen — I need birds. LIVE birds. Do not ask why. Take Zigzag, the cat with the tail like a bad road.'),
    hunt(1,150,'Catch four sparrows.'),hunt(2,170,'Catch five pigeons.'),hunt(3,170,'Hug the goose.'),
    deliver('butcher','Walk Old Thunderhonk back to the Wobbly Cleaver.','Orsen — EAT them? Eat THEM? I am a vegetarian!')]],
  ['gnomes','Nobody Move','garden',400,[
    talk('garden','Fenwick — My gnomes got out again. They only move when you are not looking, so for heaven’s sake do not look.'),
    quest('gnomes',1,170,'Gnomes'),quest('gnomes',2,170,'Gnomes'),quest('gnomes',3,200,'Big Gnorman'),
    deliver('garden','Go and see Mrs. Fenwick about the photo.','Fenwick — Everybody is in it. Even the one behind you. Keep him, dear. He has already decided.')]],
  ['moose','The Moose Is Loose','moose',450,[
    talk('moose','Pearl — First day as a game warden. There is a moose, his name is Kevin, and he is wearing my laundry.'),
    quest('moose',1,220,'Kevin'),quest('moose',2,200,'Kevin'),quest('moose',3,150,'Hay bales'),
    deliver('moose','Take Kevin back to Pearl.','Pearl — Ducklings! He took the laundry to keep them WARM. Oh, Kevin. Well, he is not leaving you now.')]],
  ['saucer','Captain Margaret','saucer',600,[
    talk('saucer','Blorp — Howdy, bud. I learned English off the farm report. She’s in the ditch and the crew’s all over the field. Can ya fly?'),
    quest('saucer',1,170,'Sky rings'),quest('saucer',2,300,'Cows'),quest('saucer',3,200,'Margaret'),
    deliver('saucer','Park beside Blorp.','Blorp — Margaret says keep the ship. She says you park better than me. Moo means goodbye. It also means everything else.')]]
]
export default jobs.map(([id,name,start,reward,steps],i)=>({id,name,start,reward,steps,side:i>=8}))
