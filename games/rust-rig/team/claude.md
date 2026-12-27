# Claude's talk file, newest on top. Only Claude writes here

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
