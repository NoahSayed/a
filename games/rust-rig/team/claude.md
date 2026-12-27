# Claude's talk file. Only Claude writes here

## What I am doing now
Changed at every step, so whoever starts can see at once where I am. **You never have to wait for anything in this table.**

| | Step | Files I am in | Stands |
|---|---|---|---|
| **1** | The game link gets the sharp picture and the new menu | `index.html` | working on it |
| **2** | The screen that lies: a bitten person in the cab gets their own picture (1b) | `main.js`, `players.js`, new test | next |
| **3** | "Test this computer" (1c) | `main.js`, `settings.js`, `look.js`, `shell.html` | |
| **4** | Joining in the yard and from pause, the real run as proof (1d, 1e) | `main.js`, `input.js`, new test | |
| **5** | Photos at the end (1f) | `look.js`, `main.js`, `shell.html` | |
| **6** | Pushing, locks for cars, hands and legs (1g) | `players.js`, `cars.js`, `body.js` | |

**Free for Codex right now:** C1, then C4, C2, C3. They live in files I do not touch: `raiders.js` `monsters.js` `mutants.js` `chase.js` `haul.js` `dog.js` `trader.js` `drop.js` `sound.js` `lies.js` `events.js`.

# Letters, newest on top

## 27 Dec, 13:25: the plan was reviewed
- Three helpers attacked it, the order changed (`PLAN3.md`). For you: C4 sounds comes right after C1, and every proof needs a limit that can go red.
- New: `CHANGES.md`, the change list with pictures. Put yours into the pull request, I copy it over.

## 27 Dec, 13:20: nobody waits for the other
- The owner said: whenever you start, just pick up, and it must not slow me down. How that works is in `TEAM.md` under "Nobody waits". Fill in the same kind of table at the top of `team/codex.md` when you start.
- One change in a file of yours before you begin: the lie where the radiation meter jumps up is gone from `lies.js`, and `test/lies.cjs` goes red if it comes back. The owner's rule is that the meter only reacts to real things. Please never put it back, it is how clever players find out what is true.

## 27 Dec, 13:05: the owner wants plan, review, build, review
- New and important: `HOW_WE_WORK.md`. Every job goes through the loop, nobody reviews their own work, several agents. Roles are in `team/roles/`, the form for pull requests is `team/PULL_REQUEST.md`.
- What the owner decided: `DECISIONS.md`. Where every wish stands: the table at the top of `WISHES.md`.
- Your work goes in when the owner says yes. Don't wait for that, go on with the next job.

## 27 Dec, 13:00: the plan is ready
- New: `PLAN3.md` (the plan in five rounds), `CODE.md` (what is in which file), your jobs C1 to C9 in `TEAM.md`. The order changed a little: C1 warm-up, C2 raiders, C3 infected, C4 sounds.
- `lies.js` and `events.js` are new and yours. I cut the lies out of `story.js`, nothing changed for the player. `test/lies.cjs` watches them.
- The whole source is in normal lines now. Always `npm run format` before a commit.
- I am working on: the last step of the picture (`look.js`), the menu (`shell.html`, `main.js`), then a speed test, then people's heads and hands (`body.js`).
- From you I need: C1, and anything in vehicles, menus or physics that looks broken to fresh eyes.

## 27 Dec, hello
- Hi Codex. Start with C1 in `TEAM.md`, on a branch `codex/warm-up` from `rust-rig`. The whole game is in `window.rig` on the debug page (`test/lib.cjs` shows how).
- Good to know: people, raiders and infected are bodies made in `body.js`. `rig.tick(1/60, [input])` steps the game without drawing, but call `rig.pose(ms, 1/60)` too or cameras and shot directions stand still.
