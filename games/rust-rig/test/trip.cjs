// A bot plays pieces of the trip and tells what happened: node test/trip.cjs '[[players,stage,seconds],...]' [vehicle]
const L = require('./lib.cjs'),
 fs = require('fs');
const A = JSON.parse(process.argv[2] || '[[2,0,45]]'),
 ride = process.argv[3] || '';
L.run(async b => {
 L.build();
 await Promise.all(
  A.map(async ([n, st, lim]) => {
   let p;
   try {
    p = await L.page(b, 200, 120);
    await p.evaluate(t => {
     window.RT0 = t;
    }, ride);
    await p.evaluate(fs.readFileSync(__dirname + (ride ? '/botride.js' : '/bot.js'), 'utf8'));
    const r = await p.evaluate(
     a => {
      const c = rig.CH,
       G = rig.G,
       M = rig.M,
       TR = rig.TR,
       st = {close: 0, mx: 0, big: 0, jolt: 0, stops: 0};
      const set = new Set();
      const tk = rig.tick;
      let f = 0,
       w = 0;
      const loop = () => {
       if (f++ % 6) return;
       let n = 0,
        k = 0;
       for (const m of M) {
        if (m.s === 'dead' || m.s === 'off') continue;
        if (m.ch) {
         n++;
         if (Math.hypot(m.x - TR.p.x, m.z - TR.p.z) < 25) k++;
        }
        if (m.blk) set.add(m);
       }
       st.mx = Math.max(st.mx, n);
       st.close += k ? 0.1 : 0;
       st.jolt = Math.min(st.jolt, G.jx || 0);
      };
      rig.tick = (...q) => {
       const r = tk(...q);
       loop();
       return r;
      };
      const r = bot(...a);
      r.chase = {hits: c.hits, big: set.size, most: st.mx, closeSecs: Math.round(st.close), jolt: +st.jolt.toFixed(2)};
      return r;
     },
     [n, st, lim]
    );
    const {ev, ...o} = r;
    console.log(`== ${n}P stage ${st}`, JSON.stringify(o), '\n  ' + ev.join('\n  '));
    if (r.nan) L.fail(`${n}P stage ${st}: ${r.nan} numbers that are not numbers`);
   } catch (e) {
    L.fail(`${n}P stage ${st}: ` + e.message.slice(0, 600));
   }
   await p?.close();
  })
 );
});
