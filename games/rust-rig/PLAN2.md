# Rust Rig, part two: raiders, loot, garages, a longer road

Everything in `PLAN.md` still holds (conventions, body and truck contracts). Read it first. This file adds to it.
Goal: a grounded, realistic-looking survival road trip. Mad Max plus Dying Light plus RV There Yet, 1 to 4 people on one screen.
Tone: real people and real junk. Infected are sick people, raiders are people. No gore jokes, no cartoon shapes, no neon.

## The road (s = metres = -z)

| Part | s | What is there |
|---|---|---|
| Desert highway | -420 to 345 | Dunes, power lines, wrecks, Dusty's garage (s about -300), raider roadblock (s about -120), sandstorm (s -230 to 90), petrol station (150), small abandoned town strip (s 215 to 300) |
| Forest | 345 to 668 | Much denser forest, mud, fallen tree (482), cabin, sawmill workshop with a garage bay (s about 610), logging camp |
| Snow | 668 to 1010 | Ice hill (738 to 782), mountain rescue hut with a garage bay (s about 835), border gate (905) |
| Dead city | 1010 to 1660 | Streets, tower blocks, shops, underpass, car park garage (s about 1230), raider roadblock (s about 1130), raider fort on the bridge (s about 1500 to 1600), end at 1660 |

Existing s values for the station, tree, cabin, mud, ice and gate do not move.

## Who owns which file (do not edit files you do not own; report what you need instead)

- World agent: `world.js`, new `places.js`
- Vehicle agent: `truck.js`, `cars.js`
- Raider agent: `raiders.js`, `body.js`
- Look agent: `look.js`, `breaks.js`, `props.js`, `sound.js`
- Lead: `core.js gear.js players.js monsters.js story.js main.js input.js shell.html rig.js`

## Contracts

### world.js
- `START=-420, END=1660, CHECK=[-400,345,668,1040]`. Terrain, road, colliders, `surf`, `route`, `ground` all work from START-60 to END+60. City road is asphalt with kerbs and pavements.
- `GARAGES=[{id,name,s,x,z,yaw,bay:{x,z,r},bench:{x,z,y}}]`: `bay` is where the truck parks (must be drivable from the road, r about 5), `bench` the workbench you stand at. About one per part.
- `CAMPS=[{id,s,x,z,kind:'block'|'camp'|'fort',posts:[{x,z,yaw,cover}],cars:[{type,x,z,yaw}],bar:{g,c}|null}]`: raider places. `posts` = 4 to 8 standing or cover spots, `bar` = something across the road that the truck can ram through at speed (a breakable) or that opens. There must always be a way through.
- `INTER=[{k,x,z,y,yaw,r,open(t),...}]`: things to use, k = `locker fridge drawer crate medbox gunsafe pump wreck radio bed vending toolbox door`. `open(t)` animates 0 to 1 (door swings, drawer slides). `pump` and `wreck` have `fuel` (litres left, 0 to 40). `door` has a collider `c` that turns off when open. The lead writes what they do. At least 60 over the whole road, placed where they make sense.
- `placeAt(s)` returns a short place name.
- `cull(eyes)`: hides chunks of the world too far from every eye (Vector3 list). Called once per frame.
- Existing exports keep working: `STN CAB CHK TRAIL BLD ITEMS SPAWN HOT ANCH LAMPS FIRES BRK gate log restore signTex lamp circ rect near collide segHit los inside route`.

### cars.js (smaller vehicles for raiders and players)
- `CARS=[]`; `addCar(type,x,z,yaw,o)` with type `buggy | pickup | sedan | van`; `resetCars()` removes all; `stepCars(d)`, `drawCars(n,d)`.
- A car: `{type,g (model space like the truck: ground y 0, nose -z),p,yaw,v:Vector3,spd,gas,steer,hand,on,fuel 0..40,hp 0..100,fire,dead,who:[] (driver first, whoever sits there, any object),seats:[{x,y,z,eye,out,side,stand}],toWorld(v,out),toLocal(v,out),mat (Matrix4 for body.anim)}`; methods `hurt(n,at)`, `shove(at,x,y,z)`.
- `carNear(x,z,r)`, `pushOutCars(o,r)` like `TR.pushOut`.
- Cars, truck, trees, buildings and walls all collide. The truck is heavy and wins. Cars can roll, burn and blow up (call `CARS.ev.boom(x,y,z,k)`), and lose wheels. Up to 6 cars awake at 60 fps on a normal PC.
- `CARS.ev={crash(car,v,at),boom(x,y,z,k),hitBreakable(brk,vx,vz,v),sound(name,x,z,k),ranOver(car,o,v)}` set by the lead.

### truck.js additions
- `TR.up={armor:0..2,engine:0..2,tyres:0..1,tank:0..1,ram:0..1,mount:0..1,lights:0..1}`; `setUp(k,level)` shows the part on the model and changes how it drives (armor: less damage; engine: more pull; tyres: mud and ice grip; tank: `TR.tank` 100 or 150; ram: hurts what it hits, less front damage; mount: a gun mount in the bed at `MOUNT={x,y,z}`; lights: roof bar, brighter). `resetTruck` keeps `up`.
- `SEATS`, parts, winch, everything else stays as it is.

### raiders.js (people with guns)
- `RA=[]`; `spawnRaider(x,z,{yaw,gun,post,car,seat,s})`; `stepRaiders(d)`; `clearRaiders()`; `poolRaiders()` (build bodies while loading, about 8); `hurtRaider(r,n,ix,iz,heavy,up)`; `raidCars(n)`: n cars with crews come from behind or ahead and chase the truck; `stageRaiders(s0)`: fills every `CAMPS` entry with s > s0.
- A raider has the monster fields other code uses: `{t:'raider',x,z,yaw,s,hp,b (body),gun,looted:false}`; `s` is `idle hunt cover flee drive ride rag dead off grab drag surrender`. Bodies stay to be searched.
- They see less far when `G.vis` is small and lose you if they cannot see you. They warn first at a roadblock ("Stop the truck!") and give you a chance to pay, sneak, talk your way past by stopping, fight or ram.
- They try to raid the truck: block the road, shoot tyres, jump on and pull people out (`startGrab(p,r,'seat')`), siphon petrol from it when nobody is watching.
- They fight infected too, and infected attack them.
- Sound and speech: `G.say(text,secs)` for shouted lines, short and plain.

### look.js, breaks.js, props.js, sound.js
- `G.vis`: how far anyone can see right now, metres (clear night about 60, sandstorm about 9, fog about 20). `G.storm` 0..1 sandstorm. `mood(s,n,d)` stays the entry point and decides weather by place and time: desert sandstorm rolling in as a wall, dry lightning, forest rain and thunder, snow whiteouts, city fog and ash with orange glow.
- `tracer(ax,ay,az,bx,by,bz)`, `muzzle(x,y,z,dx,dy,dz)`, `impact(x,y,z,kind)` with kind `dirt metal wood stone glass flesh snow`.
- `boom(x,y,z,k,kind)` with kind `barrel car fuel pipebomb molotov` looks and feels like a real explosion: flash, fireball that rolls up into smoke, shock ring in the dust, debris, scorch mark, camera kick, ear ringing.
- `props.js`: `gunMesh(id)` for `pistol revolver sawn shotgun smg rifle sniper bat machete wrench molotov pipebomb mounted`: a Group with the grip at the origin, barrel to -z, `userData={muzzle:Vector3,eject:Vector3,hand2:Vector3|null}`. `propMesh(id)` for `can scrap cloth wire powder chem part tyre medkit bandage shells bullets rifle food water tool key`: a Group standing on y 0. `scrapPile()`.
- `sound.js`: `S.gun(id,x,z)`, `S.reload(id)`, `S.empty()`, `S.ricochet(x,z)`, `S.ring()`, `S.car(i,on,rev,x,z)` (up to 6 car engines), `S.open(k)`, `S.craft()`, `S.shout(x,z)`, `S.storm(level)`.

### gear.js (lead)
- `WPN[id]`, `G.bag` (shared: scrap cloth wire powder chem part shells bullets rifle bandage medkit molotov pipebomb), `G.loot(x,z,table)`, per-person weapon slots, crafting, garage upgrades, saving.

## Speed
Up to four views at once. Per view at 1080p on Medium aim for under 500 draw calls and 900k triangles including everything. Merge or instance geometry, reuse materials, never add or remove lights in play, no per-frame allocations in hot loops.
One offline `index.html`, under 9 MB in total. Assets can be made in code, or come from clearly CC0 sources on hosts this machine can reach (record source and licence in `CREDITS.md` notes in your report).
