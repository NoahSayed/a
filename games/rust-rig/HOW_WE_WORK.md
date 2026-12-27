# How we work

For the owner, Claude, Codex and every helper. The owner decides. Everybody else makes proposals, builds and checks.

## The loop: plan, review, build, review
Every job goes through it. **Nobody reviews their own work.**

1. **Plan.** A few lines before anything is built: what a player will notice, how it is made, how we prove that it works, what could go wrong. Look into `WISHES.md` and `DECISIONS.md` first.
2. **Review the plan.** Somebody else attacks it: is this what the owner asked for? Is it fun? Is there a simpler way? What does it break? The plan gets better or it gets dropped. That is the cheapest moment to find a mistake.
3. **Build.** Small steps, only your own files, saved on GitHub after every step.
4. **Review the build.** Three kinds of eyes, none of them the builder's:
   - **the breaker** reads the change, runs the tests and tries to break it: bugs, speed, fairness
   - **the player** plays it, takes pictures and looks at them: is it good, does it look real, is it physically possible?
   - **the owner's eye** compares it with the wishes and decisions: is this what was asked for, all of it?
5. **Fix and review again**, until nobody finds anything that matters. After three rounds without an end, ask the owner.
6. **Hand over.** Tests green on GitHub, the box in `PLAN3.md` ticked, the owner told in two or three lines what is new, the game link updated, pictures of before and after.

A small fix (one line, one word, one wrong size) needs one sentence of plan and one other pair of eyes.

## The team

| Who | What |
|---|---|
| **The owner** | Says what the game should be, plays it, decides. Nobody argues with "wtf is this": it gets fixed |
| **Claude** | Leads the building: vehicles, physics, world, looks, menus, speed. Puts everything together, keeps the link and these papers up to date |
| **Codex** | The minds of the enemies, the sound, what happens on the road, the lies. Hunts for mistakes in Claude's work |
| **Helpers** | Agents that Claude or Codex start for one job and close again. Each has one role from `team/roles/` |

**Rules for helpers**
- One helper, one job, one role. The job says exactly what to do, which files, and what the answer must look like.
- Reviewers change nothing. They report, with proof: a file and a line, a test result or a picture.
- Builders work in their own copy (a git worktree or a branch) and only in the files the job names.
- Helpers can be wrong. Whoever started them checks what they say, looks at the pictures and runs the tests before anything goes in.
- Simple jobs go to a quick helper, the important ones to the strongest.
- Three helpers at once at most, and two browsers at once at most, because the pictures are drawn by the processor.
- At the usage limit all helpers are closed and everything is pushed.

**Between Claude and Codex** the same loop runs over GitHub: Codex hands in a pull request, Claude and its helpers review it. Codex reviews Claude's work with job C9. How that goes step by step is in `TEAM.md`.

## What we follow when we make something
- **One slice at a time, until it is right.** A slice is done when somebody who has never seen the game gets through it without asking, it runs at 60 pictures a second, and every photo of it gets three times yes: good, real, physically possible.
- **What is on the screen most gets the most work:** own hands, friends, cab, road, truck. Then enemies up close. Then everything else.
- **Calm surfaces, loud shapes.** Bold, chunky, a little exaggerated, every place and thing with its own character and its own strong colour (the owner's wish). The ground and the walls behind them stay calm, so that a quarter of a screen can be read. Fine detail where people look: hands, guns, faces, the truck, raiders and their cars.
- **Physically possible.** Nobody walks through walls, no limbs through things, nothing floats, nothing glows without a source.
- **Fair.** A player can see or hear what is about to hurt them, and has a second to do something about it.
- **Fun for one to four on one screen**, with controllers and easy aiming. Scary, grounded, realistic but a little cartoonish. No boring small games, no gore jokes.
- **Our own designs.** Learn from other games and from assets, never copy a name, a model or a character. Something from outside only goes in when its licence allows it, and then it is named in `assets/CREDITS.md`.
- **Fast.** Two players in the city must not get slower. No new lights: their number stays constant, or every surface is built again and the game stutters.
- **The same on every run.** `rnd()` for chance, `R()` in the world files is a seeded row that nobody adds to in between.
- **Plain words** in the game: short, real button names, never "tap" or "click".

## What we write down
- What the owner asks for: `WISHES.md`, at once, every time. What the owner decides: `DECISIONS.md`.
- What changed: `CHANGES.md`, newest on top, in plain words with a picture (`pictures/`, small). The owner gets the same as a short update with pictures before a session ends.
- What we do next: `PLAN3.md`. What is finished: `DONE.md`. Who does what: `TEAM.md`.
- What we learned from others and from where: `REFERENCES.md`.
- This repository is public: no names, addresses, keys or other private things.

## Saving, the link and the limit
- Push after every step. Nothing may exist only on one machine.
- `index.html` is the playable game and the same as the game link. It changes only when the tests are green and the pictures are good.
- GitHub plays the game by itself on every push and shows green or red.
- Claude stops at 80% of the usage limit, pushes everything, and starts again one minute after the reset.
