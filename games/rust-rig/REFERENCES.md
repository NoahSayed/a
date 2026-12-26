# What we learned from others

We look at how others do it, then write our own. Code is only used where the licence allows it, and it is named here.

| Where from | Licence | What we took |
|---|---|---|
| three.js `SkyscraperGenerator` and `CityGenerator` (npm `three` 0.188) | MIT | The idea of drawing a room behind each window from the line of sight, with a different room per floor. Our own code in `places.js` (`rooms`) |
| Interior mapping, Joost van Dongen (2008) | Paper | The maths behind those rooms |
| `roamwright` 15.6 (npm), rain streaks | MIT | A drop is seen for 1/28 s, so that is how long its streak is. Never draw it thinner than about two pixels, draw it fainter instead. About a third of the drops are far ones that stand for several |
| `roamwright` 15.6 (npm), rain rings on water | MIT | Two grids of rings of different size, so the pattern does not show (to do) |
| `@adatechnology/game-weather-three` (npm) | MIT | Splashes only where there is a puddle, and only near the player (we already did this) |
| Left 4 Dead, Michael Booth's Valve talks (2009) | Talk | Tension goes up, peaks, then lets go. Our hunts: calm, sign, quiet, attack. The chase goes easier when you have stood still for a while |
| Mad Max (2015), press about its driving | Articles | The car is the main weapon. Driving should feel deliberate, not clumsy |

## Still to read
- Horde steering in games with big crowds
- Rain on a windscreen with wipers
- Snow that builds up and keeps tracks
