# Unfinished work, stopped part way

These files are not used by the game yet. None of them has been tested together with the current code in `../src/`.
They were written against commit 438df88, before the guns, bag, crafting and garage work, so join them one at a time and test after each.
The plan and the contracts are in `../PLAN2.md`.

| Folder | What is there | State |
|---|---|---|
| `raiders/` | `raiders.js` (roadblocks, cover fights, chases, boarding the truck, petrol thieves) and `body.js` (four outfits, new faces, gun handling, cheap far version) | Furthest along. Bundles. Needs `CAMPS` from the world and `CARS` from the vehicles |
| `look/` | `look.js`, `fx.js`, `mats.js`, `stage.js`, `assets/` with credits, and the `build.mjs` change that loads them | Part done. Bundles. No new `props.js` (guns still plain blocks), `breaks.js` or `sound.js` yet |
| `vehicles/` | `truck.js`, `coach.js`, `truckbody.js`: the new truck model | Part done. Bundles. `cars.js` (raider cars) was not started |
| `world/` | `places.js` | Early. The longer road, city and garages are not in `world.js` yet, and nothing loads this file |

Suggested order next time: look, truck, world, cars, then raiders. Then guns in `props.js`, sound, and a full playtest.

The finished, playable game is still `../index.html` (desert, forest, snow). The code in `../src/` is newer than that file.
