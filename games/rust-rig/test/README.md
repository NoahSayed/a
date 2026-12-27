# Tests

Once per machine, with internet: `bash games/rust-rig/test/setup.sh`. After that everything works without internet.

Then from `games/rust-rig`. Each run takes about a minute.

| Command | What it proves |
|---|---|
| `node test/page.cjs` | The page as a player gets it: loads, menu, start, no errors. Pictures in `test/out/` |
| `node test/trip.cjs '[[2,0,45],[4,3,40]]'` | A bot plays whole pieces of the trip: `[players, stage 0 to 3, seconds]`. Must say `nan: 0` and no `FAIL` |
| `node test/trip.cjs '[[2,2,40]]' bus` | The same in another vehicle |
| `node test/shot.cjs 2 0 out.png` | A picture of the game: players, stage, file name. Look at it: is it good, real, physically possible? |

Never more than two browsers at the same time, they are drawn by the processor.
