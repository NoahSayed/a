# Notes for Claude

**Rust Rig moved on 27 Dec 2026.** The game now lives in https://github.com/noobhacker02/rust-rig (branch `main`). This copy is only a backup: do not work here.

The main project here is the game **Rust Rig** in `games/rust-rig/`.
Before any work on it, read in `games/rust-rig/`: `HOW_WE_WORK.md` (the loop), `DECISIONS.md` (what the owner has decided), `WISHES.md` (everything the owner has asked for, and where it stands) and `PLAN3.md` (the plan and what is next). `CODE.md` says what is in which file.
Every job goes through the loop the owner asked for: plan, review of the plan, build, review of the build, with several agents in the roles of `games/rust-rig/team/roles/` (also in `.claude/agents/`). Nobody reviews their own work. Check what the helpers say before using it.
Codex works on the same game: before each step read `games/rust-rig/TEAM.md` and `games/rust-rig/team/codex.md`, look for new `codex/*` branches and pull requests, check and test them and tell the owner what they do. Merge into `rust-rig` only when the owner says yes.
Whenever the owner says something new about the game, add it to `WISHES.md` in the same turn, commit and push. When it is a decision, also to `DECISIONS.md`, and only what the owner really said.
