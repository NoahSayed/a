# What the owner wants (keep this up to date, every time)

What was decided from it is in `DECISIONS.md`. The owner's words are below the table. Newest first inside each part. If two lines disagree, the newer one wins.

## Where every wish stands (27 Dec)

**Done** works and was tested. **Partly** works, but is not good enough yet. **Open** is not made. Numbers point to `PLAN3.md`, C numbers to `TEAM.md`.

| Asked for | Stands | What is left |
|---|---|---|
| **Playing together** | | |
| One screen for one to four people, controllers | Done | Nobody has tried it with a real controller here |
| Easy aim, aiming down the guns | Done | |
| Everybody has something to do | Partly | C6 measures it |
| **The start** | | |
| New menu, settings for everything | Partly | Runs off small and low screens (1a) |
| Safe place, put together vehicle, parts, guns, clothes | Partly | Works, looks poor (1e). Car or pickup with lamps and looks in the yard, more places (4d) |
| Gate, then the goal on the screen | Done | |
| Film before the name | Done | A car in the first picture seems to float (1g) |
| **Truck and cars** | | |
| Real driving, damage, repair, winch | Done | How it feels is for the owner to say |
| Doors that open, shut, lock and break off | Partly | Only the truck can be locked, cars cannot (1h) |
| Three trucks, change on the way, change the engine, stripes, paint | Done | |
| Raiders' cars to drive, with guns on them, upgrades for cars too | Done | |
| More body types with real shapes, a bus | Partly | Buggy, van and tanker still have old bodies (1h). All made again when the owner's assets are here (4b) |
| Front parts, side parts, spikes, three guns for the back | Partly | Full choice for the truck. Cars get a plough and side plates. Flame pipes (1f), more fronts (4d) |
| Tank size for each vehicle, real cans, siphon only with an empty jug | Done | |
| Bigger roads with left cars like in the films | Partly | One motorway in the desert and the big street in the city. More of it, and longer (2c) |
| **Enemies** | | |
| Infected of many kinds, truly scary, hunts with signs | Done | Senses you can play with (C3) |
| Runners and huge mutants on the road, ramming, the jerk | Done | |
| Raiders in gangs, roadblocks, chases, boarding, raids | Done | Fight as a team (C2), a boss with a big gun (C7) |
| Raiders and cars like in Mad Max | Partly | Desert gang looks like lifeguards (1d) |
| Scares with a button to escape | Done | |
| Things that are not there only after a bite, antidotes, a meter that never lies | Done | Much more of it (round 3, C8) |
| **World** | | |
| Desert, forest, snow, city, buildings, garages, camps, loot, crafting | Done | Bolder houses, far trees, plants (4d) |
| Storm, rain, snow, fog, lightning, wind | Done | Snow that builds up (4d) |
| Haze and darkness cut the view, for enemies too | Done | |
| **Physics** | | |
| Jump, slide, climb, kick, throw | Partly | Two climbs fail (1g) |
| Loose things that stay where they are, stored in the truck | Done | |
| Dead cars give way, pushing by hand | Done | |
| Physics proper everywhere, nothing overlaps | Partly | Buses, people against things and doors, bodies under wheels, things on bonnets (1f), hands and legs through things (1h) |
| Getting in and out, changing seats, being dragged out, seen as movements | Done | |
| Big, good explosions | Done | Sound of it (C4) |
| **Looks** | | |
| A style of its own, high detail where it counts | Partly | Too much grain everywhere (1c), then round 4 |
| People | Partly | Heads, necks, hands, sleeves (1d) |
| Guns with many real parts, several to switch between, scanner or gun | Done | Made again with what we learn (4b) |
| Realistic light, torch and headlights | Done | One more pass over the whole trip (4d) |
| Better materials (Fab) | Partly | Free photos are in. Waits for the owner's assets (4a) |
| **It must not lag** | Partly | Much faster in our tests, but no number from a real computer yet (1b) |
| **Words** in the menus and the game: clear, simple | Done | Checked again with every new thing |
| **Look and learn:** other games, films, open code | Partly | A list is still open in `REFERENCES.md` (4a) |
| **Sound** | Partly | Made, but nobody has listened to it (C4, 4c) |
| **Later:** a real app (Windows, Godot, Play Store), selling | Open | Round 5 |

## How to work
- Write down every wish here, every time.
- Commit and push to GitHub after every step (branches `rust-rig` and the session branch). Nothing may exist only on the machine.
- Stop at **80%** of the usage limit (owner, 27 Dec midday; it was 85% for a day): stop agents, close what was started, push everything.
- When the usage resets, start again by itself and keep building until 80%, over and over. Check the usage automatically if there is any way (a hook or similar).
- Always keep the list of what is left to do written down in `PLAN3.md`, and keep going down that list until 80%.
- Make a plan first. Sonnet agents for ordinary parts, Opus agents for the main things.
- Test what is made, and show it when it is done. Reply short and plain.
- Keep building without being asked again, and update the game link when a version is done and tested.
- Web version first for testing, later a real app (Godot, .exe, Play Store). Keep parts portable.
- Deterministic game code. AI in the game only if really needed.

## Style
- NEW: realistic but cartoonish, a unique look with its own world, in the spirit of One Piece's world: bold chunky shapes, exaggerated proportions, strong silhouettes, rich colours, every place and thing with its own character. Original designs only, no names or characters from it.
- NEW: real geometry with separate modelled parts for each thing, not boxes with a texture.
- NEW: horror characters stay properly good and scary.
- NEW: raiders and cars like in Mad Max, looked at in depth and written down. It is in `RAIDERS_AND_CARS.md`. High detail models with shapes, lights, all of it.
- NEW: the guns so far are poor. They need many more parts, more shape and more detail.
- NEW: write down how Fallout's monsters look and use it. It is in `MONSTERS.md`.
- NEW: take reference from Mad Max, Dying Light, Phasmophobia, Fallout's monsters and mutants, and more like them, so it is really good. Learn what makes them work, then make our own designs (no copied names, models or characters).
- NEW: proper, realistic light. The flashlights and the headlights of the truck and cars look messy now: clean, believable beams, soft edges, real falloff, no blotchy patches.
- NEW: everyone sees less: players, monsters and raiders. Dark beyond the lamps.
- NEW: proper maps and places, things arranged sensibly, proper wording everywhere.
- Weather: sandstorm, rain, snow, fog, lightning, wind. Bad weather cuts how far players, monsters and raiders see.
- Big, good explosions. Fire, light, air, surfaces.
- Grounded people: no silly "flesh parts".

## Hallucinations
- NEW: only after you have been bitten. Not bitten: you always see normally.
- NEW: antidotes to find that cure it.
- The radiation meter only reacts to real monsters and hot spots.

## Physics and movement
- NEW: real physics and real driving physics.
- NEW: move like Dying Light: jump, slide, vault, climb, kick, throw things. Look at how its movement and physics feel.
- NEW: objects never overlap each other. They move when pushed, hit or thrown. Cars can be fixed.
- NEW: no overlapping: hands, arms and legs must not pass through things or each other.
- Ragdolls, body jerk, breakable objects, breakable truck (like RV There Yet?), winch.
- Animations for getting in and out, changing seats, being dragged out.

## Game
- NEW: haze and fog cut the view, and enemies see less in them too (monsters and raiders), not only the players.
- NEW: search Google and go through lots of code on GitHub for references that make the game better. Learn how they do it, note where it came from, and only use what the licence allows.
- NEW: realistic darkness, realistic rain and realistic snow. Better buildings too.
- NEW: you can drive the raiders' cars, and they have guns fitted that you can use. More guns in general.
- NEW: the road chase. Raiders and mutants run after the truck, from behind and out of the sides. You are mostly on the road, always moving, and they are always there.
  - You can crash into raiders and mutants and kill them, each with a proper hit effect (body thrown, jerk through the truck, dust, sound, damage).
  - Huge mutants stand in the road and stop the truck, so you have to steer round them.
  - When you slow down or stop, they catch up. Everyone feels the jerk. All of it deep and realistic.
- NEW: you hold either the scanner (radiation meter) or a gun, never both at once. One button switches between them. Carry several guns and switch between them too. Better guns.
- 1 to 4 people on one split screen, controllers, easy aim. PC first.
- Road trip: desert, dense forest, snow, cities. Petrol pumps, buildings, garages.
- Scary monsters, jump scares that scare and need a button to escape, several kinds.
- Raiders and mutants: roadblocks and checkpoints, chases, they try to raid you. Take, ride and loot their cars.
- Loot, guns, more guns, petrol transfer, health, crafting, keeping things, upgrades at garages, repairs and tyres. Lots to interact with.
- Clear, simple wording in the game.
- Vibe: Mad Max, Dying Light, Phasmophobia, friend slop, Machine Party. Fun first, maybe sell later.
- Did not like: boring minigames, copies of other games.
- 26 Dec, again: keep going until 80% usage, then push everything.
- 26 Dec: after the usage reset keep going until 80% again, then push. Same after every reset.

## From playing it, 26 Dec (real PC, first pictures)
- Glowing rings with red and blue dots in front of every light (headlights, flashlight): "wtf is this, fix it". "All lights are that."
- The driver's arms on the steering wheel are crossed in an X, lumpy like meat, torn off at the elbow: "wtf is this".
- The lighting is messed up, hard to see: the flashlight barely lights the road, dark blotches on the sand.
- Slid, then sat in the truck looking at the inside of a head with goggles: "I slide, now I'm out of character, wtf, fix this".
- Use better materials: asked to look at https://www.fab.com/category/material (check each licence, the game may be sold later).
- Keep going after the reset until 80%, and keep testing: "I see so many issues bro, so many". Test by looking at the game the way a player sees it, not only by checking for errors.
- 26 Dec: "keep going after the reset and fix everything bro okay".

## 26 Dec evening, new list
- The words: menus and the text inside the game need work (clear, simple, nice to read).
- Controllers: throwing things, dropping them and picking them up must work well on a controller.
- Places: loose things must stay where you leave them.
- Really store things in the truck: put a can of petrol in it, see it there, take it out again. Remove fake ones: anything that looks like a can or loot must be real.
- Siphoning petrol needs jugs with enough room in them. No empty jug, no petrol.
- Better graphics, "100x better". Better AI too.
- The driving must feel nice.
- Add aiming down the guns.
- Keep fixing. Stop at 85% usage, start again when it resets (now 80%, see the top).
- "Upgrade car, more guns, and make truck change you can sometimes, like starter truck as well": upgrade the cars too (not only the truck), more kinds of guns, and more than one truck: choose the starter truck, and change to another one found on the road.
- The truck ("van"): change the engine if you find another one, add stripes on the front or back, and more customising that is actually useful, not only looks. "Write it all down so you keep making it."

## 27 Dec, the new direction: make every part proper. Order: mechanics, then visuals, then AI
"If you actually think about it we gotta make everything proper." Not a rushed game: perfect parts of a nice game, one at a time, and keep doing it.
- **Menu**: "the menu looks so sad, improve it, make it nice, and add settings for everything".
- **The start**: you begin standing outside, at some random place, where nothing happens even if you wait for hours. You pick everything up yourself: choose and put together your truck, car or pickup, add things and parts to it, then the guns, and your clothes and gear are there as well.
- **The gate**: then you pass a kind of checkpoint. That starts the game, and you see the goal on the screen.
- **Doors**: whenever you get in or out, the door opens and closes. It can break off if you do that, or open it, while driving. You must be able to lock the door, otherwise raiders will open it.
- **Physics** must be proper everywhere.
- **Cutscene**: make one that plays before the game's name shows, then we go on with our "road trip of hell".
- **Assets** need a lot of improvement: all the cars and all the things made so far get made again. The owner will drop in assets soon. Study them, understand how they are built, make our own things with what was learned, and use that to improve everything we already have.
- "For now focus on stuff and write all of this down."
- **Check every picture**: "recheck and confirm every photo, ask yourself: is this even good, real, or physically possible? If not, fix it, all the time, so you are in a make and fix loop."

## 27 Dec, later: more bodies, real car shapes, bigger roads
"More body types add as well and make the body of the car realistic shape and other stuff okay all of it and doors and front spiky stuff and [doors] stuff and guns and fuel, how big, and bigger roads, and take reference from big roads and zombie movies and stuff bro and series okay. And keep doing bro okay."
- **More body types**: more kinds of cars and trucks to find, drive and choose.
- **Realistic car bodies**: the shape of every car must look like a real car (bonnet, wings, doors, roof, windows in the right proportions), then the wasteland parts on top.
- **Doors** on all of them, working.
- **Front parts**: spikes, ploughs, ram bars, cages on the nose, more kinds, chosen and fitted.
- **Guns** on the vehicles.
- **Fuel**: every vehicle has its own tank size, small car small tank, big truck big tank, and you can see how much it holds.
- **Bigger roads**: wide roads like real highways, several lanes, full of left-behind cars, like in zombie films and series. Take reference from those (The Walking Dead highway, The Last of Us, Mad Max, Zombieland, 28 Days Later).
- Keep going.
- "Also can I check and preview what has been done as of now bro?" -> keep the game link up to date after each good step and send pictures.

## 27 Dec: lag (goes before everything else)
"bro we gotta optemize the game it lagsso mucg brooo"
- **The game lags a lot for the owner. Speed comes first**, before new cars and parts. Asked what they play on (PC or phone) and how many players.

## 27 Dec, midday
"keep going after the reset until 80 bro heck we have it how did you fuck it up brop?"
- Limit is 80% again.
- Something looked broken to the owner; what exactly was not said. Asked. Until then: hunt for what a player would call broken.
- "how did you miss the usage ... it reset and you didn't even know you were gonna use the wrong limit, make sure the stuff you make is actually proper okay" -> restart ONE minute after the reset, always with the limit written at the top of this file. **Whatever goes in the link must be proper: look at it as a player first.**
- "so fix that bro" (the blurry picture and the menu running off small screens)
- "wait for one second, I'm thinking I'm gonna use Codex and combine it with your usage to make stuff even better, what do you think?" -> paused. If Codex joins: its own branch, separate jobs, no two on the same files, we check and merge.

## 27 Dec, afternoon: two AIs
"We gotta think about how we can combine both ... we gotta make sure we are both communicating via GitHub, automatically, both are running in cloud environments, so we gotta plan and make stuff"
- **Codex and Claude build the game together, through GitHub, as automatically as possible.** The plan is `TEAM.md`.
- "Bro give codex some stuff so it starts working and you both can take on" -> jobs for Codex are in `TEAM.md`, always at least three open ones.
- "Think it out in depth and then plan what we gotta do, and seeing the game's direction how we can improve everything even more" -> a deep plan, written down here and told to the owner in short.
- "wtf do I tell codex?" -> the owner wants one short message to paste, nothing more.
- "Add in the repo how and what we follow, what my decisions are and what stuff I have asked for. Make a review, build, then review again, and use a multi-agent setup to make it better. Add that in your how-to and also GitHub" -> `HOW_WE_WORK.md`, `DECISIONS.md`, the table at the top of this file, roles for helpers in `team/roles/`. Every job goes through plan, review, build, review.
- "Write down what you are gonna do first and then start building that, so whenever ChatGPT starts it can just pick up. It shouldn't halt your progress in any manner" -> the table at the top of `team/claude.md` (what Claude does now, in which files, what comes next, what is free for Codex) and "Nobody waits" in `TEAM.md`.
- Codex got access to the repository as a collaborator, but says it still cannot push: its GitHub app has to be installed on the account that owns the repository, for this repository only (told the owner how, 27 Dec).
- "Constantly take screenshots and keep constantly updating. Before you end, give me an update and the changes" -> pictures all the time, `CHANGES.md` with pictures, and a short update with pictures before every stop.
- "Do it yourself": move the game to a new repository `rust-rig` on the other account (the one Codex is connected to). GitHub does not let Claude create it, the owner has the form. When it is there: copy everything with its history, from then on work only there, the old one stays as a backup.
