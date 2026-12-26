# Rust Rig: where it stands and what is next

Read `WISHES.md` first, then this. `PLAN.md` and `PLAN2.md` hold the module contracts and still apply.

## Rules for every session
1. Check usage before each step: `list_events` on this session with kinds `rate_limit_event`; read `unifiedWindows.five_hour.utilization` and `seven_day.utilization`. At 0.80 stop agents, push, end.
2. Commit and push after every step to `rust-rig` and the session branch.
3. `index.html` is the playable build. Only rebuild it when the simulated trips pass.
4. Agents work in their own git worktree. A script copies their unfinished work to branches named `rust-rig-wip-*` every few minutes.

## Style in one paragraph
A made-up world with its own character: chunky, exaggerated, hand-built shapes with real parts and thickness, strong silhouettes, bold colours against dark nights, worn materials with believable light on them. Think of a stylised adventure film, not a photo and not a flat cartoon. Everyday things are oversized and a bit crooked: fat tyres, bulging bonnets, leaning houses, huge signs, trees with thick twisted trunks. The infected break the style on purpose: thin, wrong, wet, quiet and truly frightening. Original designs only.

## Done
- Truck model, sky, ground, weather code, surface textures, raiders (code), guns, bag, crafting, garage menus, healing, throwing, petrol, saving between trips, new wording
- Hallucinations only after a bite, antidotes cure them

## Steps
- [ ] A. World: longer road, dead city, dense forest, garages, raider camps, 60+ things to use (`unfinished/world/places.js` has the building kit and many parts)
- [ ] B. Driving: real driving physics for the truck, chunky style pass, raider cars (`cars.js` is a stub)
- [x] C. Characters: limbs kept apart, hands on wheel and guns, four player builds, scarier infected
  - [ ] Driver sees their own hands on the wheel (own body is hidden in own view; do it after the new wheel is in)
  - [ ] Check hand and meter placement with the real gun models, ragdolls and raiders up close, 16 bodies at once
  - [ ] "LAST FUEL" sign text is cut off at both ends
- [ ] D. Guns and items models, explosions and breaking, sounds
- [ ] E. Join all four, simulated trips for 1 to 4 players, fix, tune difficulty
- [ ] F. Lighting pass over the whole trip: readable nights, warm and cold light, shadows, light shafts, speed on a normal PC
- [ ] G. Build `index.html`, update the game link, tell the owner what to try
- [ ] H. Raids and roadblocks tuned in the real world, more scares, sound pass, real controller feedback
