# Rust Rig: where it stands and what is next

The live link is always the same as `index.html` in this folder. The usage limit to stop at is 80%. Go on from the first open box below.

Read `WISHES.md` first, then this. `PLAN.md` and `PLAN2.md` hold the module contracts and still apply.

## Rules for every session
1. Check usage before each step: `list_events` on this session with kinds `rate_limit_event`; read `unifiedWindows.five_hour.utilization` and `seven_day.utilization`. At 0.80 stop agents, push, end.
2. Commit and push after every step to `rust-rig` and the session branch.
3. `index.html` is the playable build. Only rebuild it when the simulated trips pass.
4. Agents work in their own git worktree. A script copies their unfinished work to branches named `rust-rig-wip-*` every few minutes.

5. **Make and fix loop.** Look at every picture and write down the answer to three questions: is it good, does it look real, could it physically exist (nothing floats, cuts through, bends wrong, glows without a source, or is the wrong size)? One no means: fix it and take the picture again before going on.

## Style in one paragraph
A made-up world with its own character: chunky, exaggerated, hand-built shapes with real parts and thickness, strong silhouettes, bold colours against dark nights, worn materials with believable light on them. Think of a stylised adventure film, not a photo and not a flat cartoon. Everyday things are oversized and a bit crooked: fat tyres, bulging bonnets, leaning houses, huge signs, trees with thick twisted trunks. The infected break the style on purpose: thin, wrong, wet, quiet and truly frightening. Original designs only.

## Done
- Truck model, sky, ground, weather code, surface textures, raiders (code), guns, bag, crafting, garage menus, healing, throwing, petrol, saving between trips, new wording
- Hallucinations only after a bite, antidotes cure them

## FIRST (27 Dec, 12:30): finish the deep plan the owner asked for
- [ ] Look at the game as a player (pictures in every area), write the honest list and the plan, give Codex and Claude their jobs in `TEAM.md`, tell the owner in short. Then X13h

## NOW: the owner's new direction (27 Dec). Do these first, in this order
Mechanics
- [x] X1. New main menu (`shell.html`, `main.js` goPage) with short pages, worn metal title, 24 settings that all work (`settings.js`), same pages from the pause screen; controller, keyboard and mouse tested. Scene behind it becomes the yard when X3 is done
- [x] X2. Truck doors (`doors.js`): real hinges, wind shuts them, braking throws them open, posts, cars and bodies hit them, they tear off at about 8 m/s. Jump out at speed. Lock with d-pad left or X: a raider opens an unlocked door in 1 to 3 s, a locked one takes about 10 s to beat in
- [x] X2b. The same doors on the raider cars you can drive: `cutDoors` in `carbody.js`, `c.dr` in `cars.js`
- [x] X3 (one yard so far; more places later). The yard: every trip starts on foot in a safe place (one of several, picked at random). No enemies, no clock, however long you wait
- [ ] X4 (three trucks, wheels, engine, battery, doors and petrol work, `yard.js`; car or pickup as your main ride, lamps, looks in the yard still open). In the yard: choose a vehicle (truck, car, pickup), carry and fit its parts (wheels, battery, engine, doors, lamps, petrol), add upgrades and looks, load the bed
- [x] X5. In the yard: gun counter and a clothes rail: 4 coats, 7 hats, 8 colours, each with a small use, seen on your own body while you choose (`hats.js`: hard hats, rucksacks, straps, scarves are real pieces now, not clay)
- [x] X6. The gate out of the yard: drive through it and the trip begins, the goal shows on screen and stays findable
- [x] X7. Opening film (`intro.js`): five shots of the real world with a voice on the radio, then the name and "A road trip of hell", then the yard. Any button skips it; Settings, Game: never, once each time you play, every trip. The goal comes up big when you drive out of the gate. Dead cars now rest on what they have left (tyres, drums, sills) instead of floating
- [ ] X13. OWNER, 27 Dec: **it lags a lot. First of all now.**
  - [x] a. Pixels were 97% of the frame. Lamps that are off or behind a surface cost nothing, shadow filter 4 samples in place of 16 on Low and Medium, snow only worked out in the snow, cheaper noise look-ups (about a third less at the same look)
  - [x] b. Pixel limit per level (0.75, 1.5, 3.8 million), so a sharp screen no longer draws 4 times as much
  - [x] c. `pace()` in `main.js`: measures the real frame time and changes sharpness within 1 second, then the level
  - [x] d. Surfaces are built ahead (`buildShaders`), in the menu and before the start: 18 stutters during a trip became 3 small ones
  - [x] e. Weak graphics chips start on Low, a warning when the browser uses no graphics card, "Show speed" in the settings under Screen
  - [x] g. Low levels no longer look blurry: the last step (`mUp` in look.js) brings the small picture up to screen size along its edges. `pace()` uses the middle frame (loading hitches change nothing), drops a level only below 37 per second, and comes back up by itself (`pace.cjs`)
  - [ ] h. NOT IN THE LINK YET: run `real.cjs` and a trip on this build, then update the link. Next: the menu runs off small screens and phones (`phn.cjs`, `ph0.png`), and a phone gets no word that a controller is needed
  - [ ] f. Ask the owner for the numbers from "Show speed". Checked: 355 draw calls alone, 785 with four players, moon shadow drawn every second frame, so the processor side is light. Only go further if the owner's numbers are still low
- [ ] X12. OWNER, 27 Dec later. Vehicles and roads:
  - [x] a. Tank size per vehicle (28 L buggy to 170 L tanker), shown on the filler cap, while siphoning and in the corner of the screen
  - [x] a2. Show it when picking a truck in the yard too (done 27 Dec)
  - [x] b1. Dead motorway at 0 to 125 m: four 3.7 m lanes, hard shoulders, broken concrete barrier with two gaps, two sign gantries, 22 cars, a bus and a lorry all facing the border, dropped cases (`motorway()` in `places.js`, `WIDE`, `laneX` in `world.js`)
  - [x] b2. City avenue: 20 m between the houses, now with rows of left cars pointing at the bridge on both sides and one lane pushed free (`avenue()` in places.js)
  - [x] b3. Left cars on the forest and mountain roads (`stranded()` in places.js): a van slewed across the forest road with a car in its side, three pulled over, a pile-up behind the ice hill, a queue of seven in the snow, warning triangles before them. Shove them away or steer round (`pu.cjs`: truck and pickup push through, a small car fits)
  - [ ] c. Car bodies with real proportions: smooth bonnet, wings, doors, roof line, glass, bumpers; wasteland parts go on top
  - [x] c1/d1. `src/bodies.js`: sedan, muscle car, estate, hatch and jeep from real measurements, one skin each with cut wheel arches, shut lines, pedals, doors that open; each gang drives its own kinds; feet rest on the floor
  - [x] Raiders walk to a parked car, open or beat in the door and drag you out
  - [x] d2. Pickup remade, double cab and box truck (`bed`, `cargo` in `SPEC`); people standing in the back turn with their feet, the two in the box look out of the open door
  - [x] d3. Any car as the main ride (`ride.js`): `TR.ghost` is the car, TR follows it. A pickup and a four by four stand ready in the yard; drive off in any car and leave the truck, or take a truck at a garage again. Cans and things ride in an open back (`BACK` in cargo.js). The fallen tree is sawn by hand. Saved with the trip
  - [x] d4. A bus you can drive (done 27 Dec)
  - [x] e1. Five front parts for the truck (`FRONT` in `truck.js`, `ram1`..`ram5` in `truckbody.js`): ram bar, spear rack, road plough, saw blades, cage. Each one hits, protects and weighs differently (`hit.cjs` numbers in the commit). Garage page 'Front of the truck', one free in the yard
  - [x] e2. Three guns for the back of the truck and for any car: twin machine gun, scrap cannon (scrap, throws people and cars back), bomb launcher (pipe bombs that go off on what they hit). Garage page 'Gun in the back', `setMount`, `fitGun(c,id)`. The gun is seen on its post when nobody stands there
  - [x] e3. Side parts (`sides.js`): hub blades (cut tyres of cars alongside, hurt whoever stands too close), flame pipes (hold the horn, 0.9 L a second)
  - [x] e4a. Hub spikes of the wild cars are real: wheel to wheel they eat your tyres, and in your own car yours eat theirs (`spikes()` in sides.js, test `sk.cjs`)
  - [ ] e4b. NEXT: a raider on a scrap cannon or bomb launcher (gang boss car, `fitGun`, own entry in the gun table of raiders.js, posed at the post), flame pipes for your own car
- [ ] X8. Physics pass: people, loose things, doors, cars and truck all push each other in a believable way
  - [x] a. Dead cars give way (`wrecks.js`): rammed, blown up or shot they slide, turn, scrape, hit each other and hurt whoever stands there. Their own points move inside the merged meshes, so no extra drawing. Back in place at every start
  - [x] a2. Push a dead car or an empty one by hand (hold use): along its length one person rolls it, sideways or burnt out it takes two (`G.wreckPush`, `G.carPush`, test `ph.cjs`)
  - [ ] b. Buses and lorries (heavy, only a little), people walking into loose things and doors, bodies under wheels, what lies on a bonnet or in an open back
Visuals (after the owner's assets arrive, study first)
- [ ] X9. Study the owner's assets: write down in `ASSETS.md` how they are built (shape, bevels, materials, wear, size of detail) and the licence of each. Make our own, never copy one in without a licence that allows it
- [ ] X10. Rebuild with that: truck, cars, guns, props, buildings, people, one at a time, each with before and after pictures
AI
- [ ] X11. Raiders and infected: use doors, cover, flanks, calls, fear; then the companions

## Steps
- [x] A. World: road -420 to 1660, dead city, 21 buildings, 4 garages, 4 camps, 183 things to use (`places.js`)
- [x] B. Driving: tyres, gears, weight, chunky truck, four raider cars (`drive.js`, `carbody.js`, `cars.js`)
- [x] C. Characters: limbs kept apart, hands on wheel and guns, four player builds, scarier infected
  - [x] Driver sees their own hands on the wheel
  - [ ] Check hand and meter placement with the real gun models, ragdolls and raiders up close, 16 bodies at once
  - [x] "LAST FUEL" sign text is cut off at both ends
- [x] D. Guns and items models, explosions and breaking, sounds (nobody has listened to the sounds yet)
- [x] Fixes from the owner's first real play (26 Dec): invalid pixels at the rim of every light beam (glowing rings), crossed lumpy driver arms (now sleeves, upper arms and own legs), never see from inside a head, brighter road, steadier flashlight
- [ ] Better materials for road, sand, cloth, metal: owner pointed at Fab; licence must allow use inside a game that is sold. Owner allowed fab.com, ambientcg.com and polyhaven.com on 26 Dec; the last two are CC0. Shrink to 512 or 1024 and keep the one-file size sane
- [ ] W. OWNER'S NEW LIST (26 Dec evening), first of all:
  - [x] W1. Aiming: hold to look down the sights of every gun, sights in the middle of the view, less spread, slower walk, small zoom
  - [x] W2. Cans are real: each can holds its own litres; carry, pour, siphon into it, stow it in the truck, see it on the rack, take it out. No painted-on cans
  - [x] W3. Other things (loot, wheels, bottles, junk) can be stowed in the truck and taken out, and stay where they are left, saved with the trip
  - [ ] W4. (arc and same buttons done; every action played through with two pretend controllers on 27 Dec, menus work with stick or d-pad, unplugging pauses; left: feel with a real controller in the hand) Pick up, drop, throw: same simple buttons on a controller and keys, with a clear prompt and a throw arc
  - [x] W5. (all sentences read once more on 27 Dec) (done: own font built in, key and controller buttons drawn as buttons, clearer prompts, health bar, big ammo count, tidy garage menus) Words: one more read of everything at the end
  - [x] W6. (done: tyre tracks, gear nod and sound, view into bends, wider view with speed, rumble per ground) Driving: weight, steering, camera, sound, rumble; test on a pad mapping
  - [x] W7. AI: infected spread out, climb after you and pull you down (dogs and diggers cannot reach you up there); raiders search corners, throw fire at people who sit still, flank, break and run; bosses carry the heavy machine gun after the desert
  - [ ] W8. Graphics: go on with real surfaces, light. (Done: real fir branches, snow firs, ferns, rounder glow, jet of fire). Next: far trees, bushes, grass, desert plants, close look at sand and road Done since: grass of real blades, snow on the windy side of trees, better drifts, dirty clothes, headlights light the trees, ground floors round city corners.
  - [ ] W9. (done: crossbow, flare gun, heavy machine gun, flamethrower; one at each garage) Also done: a car parked in a garage can get a front plough, side plates, tuning, wide tyres and paint; some wrecks hold an engine. (Done: three trucks, Hauler, Sand Runner and Breaker, picked in the menu or swapped with ones parked at s 176, about 625, 1218)
  - [ ] W10. Done: engines lie in the four garages (van, bus diesel, V8), are carried, stored in the truck and fitted at the nose; paint (sand and black hide from raiders, red passes for a raider until you shoot, white halves roadblock prices), front and back stripes, teeth. Also done: snow chains, rear rack (3 more places), side spikes, fire dropper (driver presses crouch, 2 L of petrol). FIXED: the garage took scrap for truck upgrades but never fitted them (`setUp` was missing in `rig.js`). Truck gunner stands behind the gun, sights line up. Left: more bumper looks
- [ ] FIRST: bug hunt by eye before anything new. Take pictures as a player and look at every one, fix what looks wrong, then picture it again:
  - every seat of the truck and of a gang car, looking ahead, down, left, right and back
  - on foot: stand, run, slide, jump, climb, crouch, kick, throw, carry, reload each gun, scanner, looking down at your own body
  - every light and every weather in all four places; menus, bag, map, garage, pause, end screen
  - 2, 3 and 4 player split screen; being grabbed, down, dragged, healed
  - also force invalid pixels and other things only a real graphics card shows
  - Done 26 Dec, all pictured before and after: torch white-out, road edge, blue guns, gun smoke, own legs when looking down, kick, view from raider cars, knocked-down view, white-burnt monsters, big prompts, text size per window, map button, insides of all 21 buildings, cactus, snow trees, rings in the snow, orb in the windscreen
  - Still to look at: weathers again, climbing, carrying, throwing, garage menu, end screen, dragged and healed, raiders up close
- [x] Hunting runners can stand right inside a player on foot (head at the eye): push them apart
- [x] City fairer for four players: 40% less damage while a friend is down; three test trips, at most one down
- [x] Real photos on walls, floors, bricks, boards, stone and iron (`SHOTS` in `places.js`, CC0). More need the hosts acg-download.struffelproductions.com and dl.polyhaven.org allowed
- [x] W8b. Close to the ground: stones, sage and yucca, cactus needles, real ferns with leaflets, mushrooms, sticks, fallen leaves, leafy bushes, paper and rubble in the city. Only drawn near players.
- [x] W8c. Wreck cars rebuilt: wheel arches, door and bonnet lines, seats and wheel behind real cracked glass, grilles, lamps, bent bumpers, dents, some with the bonnet up, some without wheels. They no longer flare white.
- [x] W8d. Buses and lorries rebuilt (arches, see-through windows, seats, poles, folded door); sand no longer draws black lines in the headlights
- [x] W8e. The torch dims near raiders and friends too (faces no longer burnt white); double barrel held with both hands, reload hand comes from below with the shells
- [x] W8f. Head lamps glare when they point at you (all cars, your truck), soft, no rings
- [x] W6c. Alone at the wheel: wider view (wheel, hands, both windows). All three mirrors show what is behind: sky, road, raiders' head lamps, infected in the red tail light (`mirror.js`)
- [x] Boarding works while driving: before, the truck knocked down the raider who was just jumping over
- [x] W6d. Driving the raiders' cars: welded bars are cut away along the real windscreen only (`uWin`, `uWz` in coach.js), bonnet and lamps stay, hands on the wheel, dials in view
- [x] W8g. No more pink speckles on far lit ground (bumps smaller than a pixel fade out); paint on guns is chipped and rusty
- [x] W8h. Smarter enemies: infected and raiders find a real way round walls, parked trucks and through doors (tests: `aistk*.cjs`; city 70% -> about 97% reach you)
- [x] W8i. Raider drivers: nine feelers as wide as the car, they turn round in time when they come from ahead, a real way back to the road when lost (test `chs.cjs`)
- [x] W34. Looked at play as a player: real muzzle flash on the barrel (was a white ball), both people in view in the shared cab with 3 players, fir branches without shine, full trees round the cabin, glowing mutant readable up close, a leaning cab meets trees
- [x] W33. Raider fuel tanker (`src/haul.js`, car type `tanker`): drives ahead of you with gunners on the back and a buggy as escort, flees when you come close. Shoot tyres or driver, park next to it and pump 110 to 170 L. If the tank burns, all of it blows up. One or two per trip (test `hau.cjs`)
- [x] W32. Forest cabin rebuilt: real logs with cut ends, shingle roof, porch, wood pile, windows, stone hearth with a pot, bed, cupboard, hides, antlers, shelf
- [x] W31. Border guard house rebuilt: windows with bars, open steel door, sign, icicles, sandbags; inside a real generator with dials and exhaust, desk with radio, bunk, lockers, map, shelf. Walls in the snow only get a dusting instead of blotches
- [x] W30. Hills: layered rock on slopes, dark and mossy in the forest, a belt of far firs on the ridges; burning scraps no longer drift through the glass into the cab
- [x] W29. Supply drop: one crate on a parachute in every area, each trip somewhere else. Radio call, plane, red smoke you can see from the road. Ammo, bandages, medkit, petrol and a gun inside, but breaking it open brings infected or raiders (`src/drop.js`)
- [x] W28. Lamps on raider guns are real lamps and only dazzle when aimed at you, Watcher's face stays readable, 16 bodies at once checked (2.2 ms per frame of game code)
- [x] W27. Start menu fits small windows (720p and the game link), bridge signs say the right thing, everyone starts with one food tin
- [x] W26. Rock towers in the desert are layered, weathered sandstone (no flat faces)
- [x] W25. Wet ground in the forest is dark with puddles (was pale like snow), rough things shine less in rain, embers fade before they reach the eye
- [x] W24. Looks: real bark with moss, roots deep in slopes, powder snow on fir branches (no more discs), drifts without stripes, thinner tracers
- [x] W23. The dog (`dog.js`, body in `mutants.js`, Mad Max reference): waits by the road, comes along for a food tin, follows, rides in the bed, growls when something is close, bites whoever hunts you, pulls grabbers off, barks at unopened loot. Cannot die. Test `dgt.cjs`
- [x] W22. Trader (`trader.js`): a cart with awning and lantern stands by the road, somewhere else on every trip (13 possible places, two or three used). Sells ammo, bandages, a real fuel can, a gun and more for scrap, buys car parts, gives tips. Ducks when infected are close, closes when shot at. Test `trt.cjs`
- [x] W20. Fairer trips: starting ammo and guns fit the number of players and the area, supplies are left at every checkpoint, and with a bandage you can get yourself up when nobody is left standing. Four bots now get from the snow deep into the city (before: they died at the snow gate), two bots reached the convoy from the city
- [x] W21. Shared cab view with three players is wider and closer; knocked over you look along the ground
- [x] W19. Carrying by hand: fuel can, wheel, engine and winch hook are real things in the world, held with real hands (handle, rim, lifting rings), friends see them too. City glow now fades into smoke instead of a flat orange cut-out
- [x] W18. Harpoon (`harpoon.js`, garage upgrade): the back right place shoots a hook on a rope. Low on a raider car it rips a wheel off, high it pulls the driver out, huge ones lose their balance, small ones are dragged away. Test `hrp.cjs`: wheel, driver, brute, runner and a miss all work
- [x] W17. Six nights (`nights.js`): each win opens the next one, picked in the menu: first night, the long storm, lights out, raider night, the hunt, no mercy. Truck and guns are kept, more loot on hard nights. Bots tried nights 4, 5 and 6
- [x] W16. Footprints (`prints.js`): boots, bare feet, drag marks of crawlers in snow, sand and mud, fade after four minutes
- [x] W15. Scares for everybody: a crawler creeps in under a truck that is parked too long (scraping and dust first, then it takes a leg; test `und.cjs`), the cab radio crackles when something hunts near the truck, friends lower their guns when nothing is near, headlights show people whole
- [x] W14. Fire: every fire (drums, bottles, burning cars, engine) uses the real flames, leans back with speed and lights the ground and people near it. Fire bottles break on the truck and burn there (test `bot.cjs`), burning drums are rusty drums glowing from inside (test `drm.cjs`)
- [x] W13. Boost bottles: garage upgrade, driver holds run for about 3 s of hard push (test `bo.cjs`: 11 m/s in 3.1 s, was 4.7), flames from the stacks, loud, fills up again in 38 s
- [x] W12. City with depth: roofs with torn storeys, tanks, masts, billboards; bay windows; burning floors; far houses keep their outline in the haze instead of popping up at 75 m (`outline` in places.js); worn street paint; far trees with real branches; soft wet mud
- [x] W11. Notes: 14 papers on tables with one small story (Dusty and Ines) and a true hint each (`notes.js`), marks on the map, a list in the bag, a count on the end screen (test `nt.cjs`)
- [x] V. The ending: the convoy's steel gate on the bridge stays shut for a minute while infected and one huge mutant come over the bridge, guards on the gate help a little, then it lifts and you drive through. Tried by bots with 1, 2 and 4 players.
- [x] P2. On a slow PC the game first draws a smaller picture, then steps shadows and effects down by itself.
- [x] E. Join all four, simulated trips for 1 to 4 players, fix, tune difficulty
  - Done 27 Dec: gentler desert for groups, no pounding of somebody on the ground, 1.5 s to get away after getting up, spikes always dropped far enough ahead to dodge and less brutal, raid and huge mutant never together, nothing new arrives while a friend is down
- [x] End screen: one line and one title for every player; raiders are counted as raiders
- [ ] F. Lighting pass over the whole trip: readable nights, warm and cold light, shadows, light shafts, speed on a normal PC
- [x] G. First big update is on the game link (city, cars, raiders, guns, map, lights). Update it again after the next round
- [x] H2. Scares everybody sees: bodies by the wrecks, some only playing dead (a hand moves first), a door that slams in the house while the lamps stutter, a runner crossing the edge of the light
- [x] W6b. Driver sits closer to the glass and sees more road; shared cab view zoomed in and tilted; petrol text off the gauges
- [ ] H. Raids and roadblocks tuned in the real world, more scares, sound pass, real controller feedback
- [x] I. Old four infected rebuilt, six new mutants (Lantern, Caller, Roofer, Hauler, Strays, Digger), hunts with warning signs (`monsters.js`, `mutants.js`)
  - Mad Max: raider crews with a look per gang, spiked and welded cars, harpoons and boarding, war drums and flares, sandstorm chases
  - Dying Light: night is far more dangerous than dusk, fast climbers that chase over roofs, one that screams and calls others, safe lit places, noise draws them
  - Phasmophobia: hunts with warning signs (lights flicker, breath, meter), clues that tell you what is near, long quiet stretches, lights and doors that act on their own
  - Fallout: irradiated places with a kind of mutant each, big mutants with weapons, glowing ones that leak radiation, bloated animals, notes and small stories in places, junk crafting
  - The six new kinds are described in `MONSTERS.md`: Lantern, Caller, Roofer, Hauler, Strays, Digger
- [x] J. Movement: jump, slide, vault, climb, kick, carry and throw 286 loose things (`objects.js`)
  - [ ] (monsters use height now) two climbs that fail (29.6, 289 and 34.3, -159.4)
- [x] K. Light: real flashlight and headlight beams, darker night, everyone sees less
  - [x] Cars that players drive light the road
- [x] L. Paper map of the road in the bag
  - [x] Proofread all wording once more at the end
- [x] M. (cars can be fixed too: a wheel uses 1 part, a repair uses 1 scrap) Fixing cars, not only the truck
- [x] N. Guns again: 13 weapons from about 30 to 150 modelled parts each, moving parts, reloads by hand, empty cases, visible upgrades (`guns.js`)
- [x] O. Three raider gangs with own people, ranks and cars, better road fights
  - [x] (done 27 Dec; boarding, drums, bottles, spikes and chases all tested) Check boarding, drums and fire bottles against the truck, cars getting stuck in chases, torch beams
- [ ] P. Speed: four players in the city. Lamp shadows cost 60% less now. Next: the views themselves (719 calls, 2.7 million triangles)
- [x] Q. Scanner or gun in the hands, one button to switch (D-pad left or X). Up to three guns and one hand weapon, changed with LB or Q
- [x] R. The road chase (`chase.js`): runners behind the truck, bodies thrown by the bumper with jerk and damage, huge mutants that stop the truck dead and have to be avoided, a crowd that catches up when you stop
- [x] S. Every gang car has a machine gun at the gunner or passenger place that players can use
- [x] T1. Rain and snow that you can see in split screen, cracked ice, no speckles on the road, dark city streets with fire on the horizon, rooms behind the windows
- [x] T2. Rain on the windscreen, with wipers that clear it
- [x] T3a. City buildings: roof brackets, ledges, corner stones, broken roof edges (subtle from the street)
- [ ] T3b. Snow that builds up and keeps tracks; bolder building shapes seen from the street (fire stairs, bay windows, collapsed corners), far skyline blocks still plain
- [ ] U. Go through web and GitHub references (rain, snow, night light, chases, buildings) and write what we learn in `REFERENCES.md`
- [x] V. Haze cuts the view for everyone: enemies see less in fog, rain, snow and dark, more when your light is on
