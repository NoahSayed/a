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

## Round 1: the first ten minutes make friends scream and laugh (now)
Menu, film, yard, gate, motorway, first stop, first fight, first scare. Mechanics first, as the owner said. Codex works on the enemies at the same time.
The order was changed on 27 Dec after a review by three helpers: too much polish, too little that is funny or scary. Checked in the code: with two people in front nobody ever sees a lie, and you are only bitten when you lose a grab.

Claude
- [x] 1a. Menu fits seven sizes from a phone to a big TV (`test/menu.cjs`), a phone says that it needs a controller or a keyboard and can watch the film. The sharp picture for slow machines is in
- [ ] 1b. **The screen that lies.** From the first lie until the cure a bitten person in front gets a picture of their own (`groups()` in `main.js` stops merging the front seats), so the friend beside them sees the truth. The first grab of a trip always bites, and the first lie is the friend with the wrong face. Proof: a test that asks the camera of the bitten person whether the lie is in front of it, and the friend's camera whether it is not. Red today
- [ ] 1c. **"Test this computer"** in the menu and the settings: half a minute with fixed cameras in the city, picks the best level by itself, shows one line to photograph. Counts milliseconds for one picture, because a 60 Hz screen never shows more than 60
- [ ] 1d. **Join at any time:** in the yard and from the pause screen too, not only in the menu
- [ ] 1e. **A real run as proof:** from the menu through film, yard and gate to the petrol station with one and with four pretend controllers. Red when somebody gets stuck or it takes too long
- [ ] 1f. **Photos of the best moments** (a scare, a crash, somebody left behind), hung up on the end screen with a line each. Taken from the picture that was drawn anyway, read back only at the end
- [ ] 1g. People push loose things and doors. Cars can be locked like the truck (today a raider opens them at the first pull). Hands, arms and legs never pass through things: a test that measures it
- [ ] 1h. **Everybody has something to do:** the front passenger can repair from inside, the dead come back at every stop, not only after up to 745 m of road
- [ ] 1i. Calmer picture: less grain on ground, wood and walls, round moon, ammo number off the gun, a colour for each player. The scarf stays visible in the cab (today it is hidden with the rucksack and the neck is bare)
- [ ] 1j. Small things: the car in the first film picture seems to float, the lantern at the forest cabin is a flat bright box, two climbs that fail (at 29.6, 289 and 34.3, -159.4). Bug hunt by eye through climbing, carrying, throwing, garage menu, end screen, being dragged and healed
  - [x] Step under the truck is solid, the number on the door can be read, no plank in front of the menu on phones, the radiation meter never lies

Codex: C1 warm-up, C4 sounds (fear on a couch is sound), C2 raiders as a team, C3 infected with senses

## Round 2: no trip is like the last one
Claude
- [ ] 2a. **One load** (waits for the owner's word, it is a proposal). First only the church bell: every jolt rings it and calls them, somebody in the back can hold the clapper instead of a gun. A lost load costs pay, never the trip. Second the pig. Dynamite is out: "drive gently" punishes ramming, and ramming is the fun
- [ ] 2b. **Same road, other things on it:** left cars, dangers, weather and events lie somewhere else on every trip. Most of the effect of a longer road for a fraction of the work
- [ ] 2c. **Two gates side by side:** the driver steers into one while the others shout. Storm, raiders and loot behind it differ, and each way has something you want
- [ ] 2d. The rest of the physics: buses and lorries give a little when rammed, bodies under wheels, things slide off a bonnet or out of an open back. Flame pipes for your own car
- [ ] 2e. The yard is a workshop at night: roof, tool wall, painted signs, things in the hand held low. Only four lamps burn at once, so the glow is painted

Codex: C5 things that happen on the road, C6 the boredom meter, C7 gang boss with a big gun

## Round 3: longer and stranger
Claude
- [ ] 3a. One wide motorway stretch before the yard's gate, built while loading, if the road is still too short after 2b. No moving of the whole world inside a tunnel: too much would have to move with it
- [ ] 3b. More and bigger lies: a second moon, lamps behind you in the mirror, a door that is not there

Codex: C8 the deck of lies

## Round 4: everything made again, better
- [ ] 4a. Study the owner's assets, write down in `ASSETS.md` how they are built and what each licence allows (X9). Read on in open code and on the web how others do it (the owner's wish), the open list is in `REFERENCES.md`
- [ ] 4b. Make ours again with what we learned: truck, cars, guns, props, houses, people, one at a time, before and after pictures (X10)
  - People: head, hair, ears, neck, face, hands, sleeves, clothes for each gang (no white cross on red). Cars: buggy, van and tanker still have the old rough bodies
- [ ] 4c. Real recorded sounds where the licence allows it
- [ ] 4d. Left over from before: far trees, desert plants, snow that builds up, houses with bolder shapes, more places for the yard, a car as main ride with lamps and looks in the yard, more bumper looks, one lighting pass over the whole trip, speed with four players in the city

## Round 5: for friends
- [ ] 5a. A Windows app you start with a double click, made from the same code because that is quickest. Comes earlier if 1b shows that the browser is the brake. The owner also named Godot and the Play Store for later: ask before a big step like that
- [ ] 5b. Friends who live elsewhere: Steam's Remote Play Together sends a split-screen game over the internet, only the host needs it. So no online code
- [ ] 5c. Steam page, trailer from the photos of 1f, price. Only when the owner says so

## Rules for every session
0. Take pictures all the time. Before a session or a long piece of work ends: a short update for the owner with pictures, and the same in `CHANGES.md`.
1. Check usage before each step: `list_events` on this session with kinds `rate_limit_event`; read `unifiedWindows.five_hour.utilization` and `seven_day.utilization`. At the limit push and end.
2. Commit and push after every step to `rust-rig` and the session branch. Look for `codex/*` branches and pull requests between steps.
3. `index.html` is the playable build and always the same as the live link. Rebuild it only when the tests are green and the pictures are good.
4. Every box goes through the loop in `HOW_WE_WORK.md`. A box is only ticked after the review of the build.

## Style in one paragraph
A made-up world with its own character: chunky, exaggerated, hand-built shapes with real parts and thickness, strong outlines, bold colours against dark nights, worn materials with believable light on them. Think of a stylised adventure film, not a photo and not a flat cartoon. Everyday things are oversized and a bit crooked: fat tyres, bulging bonnets, leaning houses, huge signs, trees with thick twisted trunks. The infected break the style on purpose: thin, wrong, wet, quiet and truly frightening. Original designs only.
