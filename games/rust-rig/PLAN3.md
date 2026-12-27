# Rust Rig: the plan

Read `WISHES.md` first, then this. Codex's jobs (C1 to C9) are written out in `TEAM.md`, `CODE.md` says what is in which file, `DONE.md` holds everything finished.
Go on from the first open box with your own name. Stop at the usage limit that is written in `WISHES.md`.

## What this game is
Up to four friends on one screen turn a wreck into a war truck and drive it through one long night to the last convoy. Five ideas carry the game. They are Claude's proposal of 27 Dec, made from what the owner asked for. The owner was told in short and can drop or change each one.

1. **The truck is one of the crew.** You build it, hide in it, hang on to it and repair it while it burns. It is your health bar, your store and your weapon.
2. **Your screen can lie, your friends' screens cannot.** Bitten people see things that are not there. On one TV, looking at your friend's screen is not cheating, it is how you stay alive. (Dead Space 3 did this online, one player saw what the other did not. On a couch it is much stronger.)
3. **Every trip has a load.** The convoy only takes people who bring something. You pick it in the yard, and each load is trouble in its own way. (R.E.P.O. is funny because friends carry heavy, fragile things together. PEAK works because everybody knows the one goal.)
4. **Nobody just sits there.** Driver, lookout, gunner, mechanic: every seat has something to do every minute.
5. **No trip is like the last one, and each one leaves a story.** Forks in the road, things that happen, pictures at the end.

## What we saw when we played it on 27 Dec, honestly
Good: the truck, the cab, the headlights on the road, the forest, the city streets, the guns, the snow.

Not good enough:
- It lagged for the owner, and there is still no number from a real machine
- Friends fill a third of the picture in the cab, and their heads and necks look like clay
- The yard is an empty car park. The tool in your hand covers a third of the picture
- Desert raiders look like lifeguards (white cross on red)
- Everything has the same amount of grain, so a quarter of a screen is hard to read. The moon is an egg. The ammo number lies on top of the gun. You cannot tell which friend is which
- The road is 2 km: two minutes at 60 km/h without stops. And it is the same road every time
- Nobody has ever listened to the sounds

## How we make things
Plan, review, build, review: `HOW_WE_WORK.md`. Every round ends with a better link and one clear question to the owner.

## Round 1: the first ten minutes are right (now)
Menu, film, yard, gate, motorway, first stop, first fight. Mechanics first, as the owner said. With two of us the enemies no longer have to wait, so Codex works on them at the same time.

Claude
- [ ] 1a. The sharp picture for slow machines is made and tested: put it in the link. Menu fits small and low screens, and a phone says that it needs a controller or a keyboard
  - Plan: at low heights the title gets small, the long line under it goes, the buttons stand in two columns and the graphics warning is one short line. "Start the trip" and all four other buttons are on the screen without scrolling at 1920 x 1080, 1280 x 720, 960 x 540, 844 x 390 (phone lying) and 390 x 844 (phone standing). On a device with touch only, the start button gives way to "This game needs a controller or a keyboard. Connect a controller, then press a button on it", and comes back the moment one is there
  - Proof: `test/menu.cjs` measures every button at these sizes, and pictures of all five
- [ ] 1b. "Test this computer" in the menu and the settings: half a minute, picks the best level by itself, shows one line to read out or photograph (`Medium, 71 pictures a second, name of the graphics chip`). Then fix what the owner's line shows
- [ ] 1c. Calmer picture: less grain on ground, wood and walls, round moon, ammo number off the gun, each player has a colour (scarf, health bar, a small mark over the head)
- [ ] 1d. People made again: head, hair, ears, neck, face, hands, sleeves. First what you see from behind in the cab, then from the front, then the raiders' clothes per gang
- [ ] 1e. The yard is a workshop at night: a roof over the trucks, warm lamps over each place, tool wall, painted signs (WHEELS, GUNS, CLOTHES), a fire to stand at. Things in the hand are held low. One vehicle stands ready for people who want to go at once
- [ ] 1f. Physics, the rest of the owner's list: buses and lorries give a little when rammed, people push loose things and doors, bodies under wheels, things slide off a bonnet or out of an open back. Flame pipes for your own car
- [ ] 1g. Small things seen on 27 Dec: a step hangs in the air under the truck between cab and bed, the car in the first film picture seems to float, the lantern at the forest cabin is a flat bright box, a rough plank stands in the front of the menu on phones, two climbs that fail (at 29.6, 289 and 34.3, -159.4)
- [ ] 1h. Wishes that got lost, found by the review of 27 Dec:
  - [x] The radiation meter never lies ("only reacts to real monsters and hot spots"). It did for bitten people in the front seats. `test/lies.cjs` watches it now
  - [ ] Cars can be locked like the truck. Today a raider always gets a car door open at the first pull, also when that car is your ride
  - [ ] Hands, arms and legs never pass through things or each other: a test that measures it for people, raiders and infected up close, and pictures of holding, pulling, carrying, steering, climbing in
  - [ ] Bug hunt by eye through what nobody has looked at since: climbing, carrying, throwing, garage menu, end screen, being dragged and healed
  - [ ] Buggy, van and tanker still have the old, rough bodies. All other cars were made again with measured shapes

Codex: C1 warm-up, C2 raiders as a team, C3 infected with senses, C4 sounds

## Round 2: no trip is like the last one
Claude
- [ ] 2a. **The load.** Pick one in the yard, tie it down in the back, bring it to the convoy in one piece. First ones: a church bell (rings at every bump and calls them), a crate of old dynamite (drive gently), a pig (runs away, everybody likes it, also the infected), a huge infected asleep in a cage (noise wakes it). More pay for more trouble. Loads fall out, get stolen, get carried by two people
- [ ] 2b. **Forks.** At each gate the paper map shows two ways: short and bad, or long and quiet. All vote
- [ ] 2c. **A longer road.** Tunnels between the areas lead on to a stretch of road that is put together anew for every trip from pieces (1 to 2 km), with room for real chases and weather
- [ ] 2d. **Pictures at the end.** The game takes small photos at the best moments (a scare, a crash, somebody left behind) and hangs them up on the end screen with a line each

Codex: C5 things that happen on the road, C6 the boredom meter, C7 gang boss with a big gun

## Round 3: your screen lies
Claude
- [ ] 3a. **The screen tears.** In the cab everybody shares one picture. When a bitten person starts to see things, their half tears off: one side the truth, the other side the lie
- [ ] 3b. What the lies look like: friends with wrong faces, a second moon, lamps behind you in the mirror, a door that is not there

Codex: C8 the deck of lies

## Round 4: everything made again, better
- [ ] 4a. Study the owner's assets, write down in `ASSETS.md` how they are built and what each licence allows (X9). Read on in open code and on the web how others do it (the owner's wish), the open list is in `REFERENCES.md`
- [ ] 4b. Make ours again with what we learned: truck, cars, guns, props, houses, people, one at a time, before and after pictures (X10)
- [ ] 4c. Real recorded sounds where the licence allows it
- [ ] 4d. Left over from before: far trees, desert plants, snow that builds up, houses with bolder shapes, more places for the yard, a car as main ride with lamps and looks in the yard, more bumper looks, one lighting pass over the whole trip, speed with four players in the city

## Round 5: for friends
- [ ] 5a. A Windows app you start with a double click, made from the same code because that is quickest. Comes earlier if 1b shows that the browser is the brake. The owner also named Godot and the Play Store for later: ask before a big step like that
- [ ] 5b. Friends who live elsewhere: Steam's Remote Play Together sends a split-screen game over the internet, only the host needs it. So no online code
- [ ] 5c. Steam page, trailer from the pictures of 2d, price. Only when the owner says so

## Rules for every session
1. Check usage before each step: `list_events` on this session with kinds `rate_limit_event`; read `unifiedWindows.five_hour.utilization` and `seven_day.utilization`. At the limit push and end.
2. Commit and push after every step to `rust-rig` and the session branch. Look for `codex/*` branches and pull requests between steps.
3. `index.html` is the playable build and always the same as the live link. Rebuild it only when the tests are green and the pictures are good.
4. Every box goes through the loop in `HOW_WE_WORK.md`. A box is only ticked after the review of the build.

## Style in one paragraph
A made-up world with its own character: chunky, exaggerated, hand-built shapes with real parts and thickness, strong outlines, bold colours against dark nights, worn materials with believable light on them. Think of a stylised adventure film, not a photo and not a flat cartoon. Everyday things are oversized and a bit crooked: fat tyres, bulging bonnets, leaning houses, huge signs, trees with thick twisted trunks. The infected break the style on purpose: thin, wrong, wet, quiet and truly frightening. Original designs only.
