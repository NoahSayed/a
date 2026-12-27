# Claude and Codex, one game

## Who owns which files
Only the owner of a file changes it. Need something in the other's file? Write it in your own talk file and go on with something else.

| | Claude | Codex |
|---|---|---|
| Job | Vehicles, physics, world, graphics, menus, speed, putting everything together, the live link | The minds and the sound: raiders, infected, mutants, chases, the dog, all noises. Also a second pair of eyes: hunts bugs in Claude's work |
| Files in `src/` | everything not on the right | `raiders.js`, `monsters.js`, `mutants.js`, `chase.js`, `haul.js`, `dog.js`, `trader.js`, `sound.js` |
| Branch | `rust-rig` | `codex/<short-name>`, started from the newest `rust-rig` |
| Talk file | `team/claude.md` | `team/codex.md` |

`WISHES.md`, `PLAN3.md` and this file: Claude writes them, Codex asks for changes in its talk file.

## How we talk
- Each writes only in its own talk file, newest on top, short: what I did, what I found, what I need. Then the two files never collide.
- At the start of every piece of work: get the newest `rust-rig`, read the other's talk file.
- The owner's words win over both of us. If the owner tells one of us something new, that one writes it in its talk file and Claude copies it to `WISHES.md`.

## How work is handed over
1. Codex takes the top open job below, makes one branch `codex/<short-name>` from the newest `rust-rig`, and opens one pull request **into `rust-rig`** (not `main`). One job, one pull request.
2. If the tests cannot run on your machine, open the pull request anyway: GitHub runs them by itself on every push and shows green or red (`.github/workflows/rust-rig.yml`), with the pictures to download.
3. In the pull request: what a player will notice, which tests ran with their results, and a picture when it can be seen. The first line of the title is the job number, like `C2: raiders fight as a group`.
4. Claude checks it (reads it, runs the tests, looks at the pictures), puts it together with the rest, rebuilds the game and updates the link. Only branches inside this repository count, never forks.
5. Something wrong? Claude writes it as a comment in that pull request, Codex fixes it on the same branch.
6. Done? Codex goes straight on with the next job, without waiting, as long as it does not build on work that is still open. If it does, start the new branch from the open one and say so.
7. Before every commit: `npm run format`. Both of us write the same way, so git can put our work together by itself. New code goes in short lines with normal names, one thing per line.
8. Codex does not push to `rust-rig` and does not change `index.html`.

## What proper means here
- Fun for 1 to 4 friends on one screen with controllers. Easy aiming. Scary, grounded, realistic but a little cartoonish. No boring small games, no gore jokes.
- Physically possible: nobody walks through walls, no limbs through things, nothing floats.
- Fast: no new lights (the number of lights must stay constant), no new things to draw for every enemy, no work each frame that grows with the size of the world. Two players in the city must not get slower.
- `R()` in the world files is a seeded row: do not add calls to it in between, or the whole world changes.
- Text in the game: plain short words, real button names through `{use}` and the like, never "tap" or "click".

## Jobs for Codex, from the top
- [ ] C1. Warm-up, to see that the handover works: run the tests, play all four stages with the bot, list what looks wrong in `team/codex.md`, and fix the worst thing in your own files
- [ ] C2. Raiders on foot fight as a group: some keep your head down while others go round the side, they use cover, shout to each other so you can hear the plan, drag a hurt friend away, and run when their boss falls
- [ ] C3. A gang boss who shoots a scrap cannon or bomb launcher from the back of a car (`fitGun` in `cars.js`, numbers in `WPN` in `gear.js`), slow enough that you can dodge
- [ ] C4. Infected with senses: they follow noise and light, search where they last saw you, come through doors and windows, and different kinds act differently. Hiding and staying quiet has to work
- [ ] C5. Sound pass: every noise made in `sound.js` checked for loudness, distance and direction, quiet moments that build fear, footsteps and breath behind you

## Jobs for Claude, from the top
- [ ] Test and put out the sharp picture for slow machines
- [ ] Menu on small screens and phones
- [ ] Rest of the physics pass (X8), then the visuals (X9, X10) once the owner's assets are here
