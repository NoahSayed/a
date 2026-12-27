# Tests

Once per machine, with internet: `bash games/rust-rig/test/setup.sh`. After that everything works without internet.

Then from `games/rust-rig`. Each run takes about a minute.

| Command | What it proves |
|---|---|
| `node test/page.cjs` | The page as a player gets it: loads, menu, start, no errors. Pictures in `test/out/` |
| `node test/trip.cjs '[[2,0,45],[4,3,40]]'` | A bot plays whole pieces of the trip: `[players, stage 0 to 3, seconds]`.  |
| `node test/trip.cjs '[[2,2,40]]' bus` | The same in another vehicle |
| `node test/lies.cjs` | Only bitten players see things that are not there, and lies never hurt (`src/lies.js`) |
| `node test/shot.cjs 2 0 out.png 25` | A picture of the game: players, stage, file name, seconds the bot plays before it. Look at it: is it good, real, physically possible? |

Every test ends with `GREEN` or `RED`. GitHub runs them too on every push (`.github/workflows/rust-rig.yml`).

Never more than two browsers at the same time, they are drawn by the processor.
