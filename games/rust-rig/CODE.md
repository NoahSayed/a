# What is in which file

`s` is metres driven and always `-z`: the road runs from `s -420` to `1660`. Desert to 345, forest to 668, snow to 1040, then the city. The yard is behind the start at `z` 444 to 502. All sizes are metres.

**How a picture is made:** `main.js` runs `tick(1/60, inputs)` for the rules and then `render()`. `tick` never draws, so tests can play without a picture. In the debug page (`game.html#debug-still`) everything hangs on `window.rig`.

| File | What is in it |
|---|---|
| `main.js` | The loop, joining, split screen, the menus' logic, the end screen, the order in which everything steps |
| `core.js` | Maths, `rnd()`, `G` (state of the trip that everybody reads), `T` (feel settings) |
| `story.js` | Goals, checkpoints, the finale, what crawls under a parked truck |
| `yard.js` `intro.js` `nights.js` `notes.js` `map.js` | The safe start, the film, the six nights, the papers, the paper map |
| **Vehicles** | |
| `truck.js` `truckbody.js` | `TR`, the truck: rigid body, damage, winch. Its looks |
| `cars.js` `carbody.js` `bodies.js` | `CARS`, all other vehicles. `bodies.js` has the measurements |
| `ride.js` | A car as the main ride: `TR` rides along with it (`TR.ghost`) |
| `drive.js` `doors.js` `sides.js` `wrecks.js` `cargo.js` `harpoon.js` `mirror.js` `coach.js` | Tyres and gears, doors, hub blades and flame pipes, dead cars that give way, what lies in the back, harpoon, mirrors, the panel workshop |
| **People** | |
| `players.js` | `P`: walking, seats, tools, shooting, being grabbed, what the camera sees |
| `body.js` `hats.js` | Every human and infected body: 17 points that animation and ragdoll share. Clothes |
| `guns.js` `props.js` `gear.js` | Gun models and reloads, small things, `WPN` numbers, bag, garages, saving |
| **Enemies and what happens** (Codex) | |
| `raiders.js` | `RA`: people with guns, camps, chases, boarding, hazards on the road |
| `monsters.js` `mutants.js` `chase.js` | `M`: the infected, `HU` the hunt, `noise()`, animals, runners behind the truck |
| `dog.js` `trader.js` `drop.js` `haul.js` | Dog, trader, supply crate, raider tanker |
| `events.js` | Things that happen on the road (empty so far) |
| `lies.js` | Scares, and what only bitten people see |
| `sound.js` | `S`: all sounds, made by calculation |
| **World and picture** | |
| `world.js` `places.js` | Road, ground, forest, collision (`collide`, `los`, `inside`), finding ways (`route`). Houses, camps, city |
| `objects.js` `breaks.js` | Loose things as rigid bodies, climbing. Breaking, explosions |
| `look.js` `stage.js` `mats.js` `fx.js` `tracks.js` `prints.js` | Light, weather, last steps of the picture. Renderer and quality levels. Surfaces. Smoke, fire, sparks. Tyre and foot marks |
| `settings.js` `input.js` `shell.html` | Settings, controllers and keys, the page with the menus |

## Traps
- **Modules need each other in circles.** Something called across files that would close a new circle goes through a hook on `G` (like `G.wreckNear`). In `main.js`, `body.js` must stay the last import.
- **Number of lights is constant** for a number of players. A new light makes every surface get built again: a long stutter. Add a place to `LAMPS`, the nearest ones are used.
- **`R()` in `world.js` and `places.js` is a row of seeded numbers.** New things use their own `rng(n)`.
- **Bodies are shared and few** (16 infected and 8 raiders have one at a time). Take one with `spawn` or `spawnRaider`, it goes back by itself.
- `TR.toWorld(vec, out)`, `TR.toLocal(vec, out)` and the same on cars need the second argument.
- Positions of meshes are only set when something is drawn. In rules use `x`, `z`, `toWorld`, never `mesh.position`.
- `G.yard` is true in the yard: no enemies, no noise, no clock.
