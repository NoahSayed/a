// Bitten people see things that are not there. Forces many of them on two players and checks that every kind turns up,
// that a player who was not bitten never gets one, that nobody is hurt by something that is not real,
// and that the radiation meter never lies: with nothing real around it stays low, however many things are seen.
const L = require('./lib.cjs');
L.run(async b => {
 L.build();
 const p = await L.page(b, 200, 120);
 const r = await p.evaluate(() => {
  const {P, G, M, TR} = rig,
   seen = {bitten: {}, well: {}},
   none = () => [rig.none(), rig.none()];
  rig.join(['p0', 'p1']);
  rig.start(1);
  G.spawnT = G.raidT = 9999;
  G.hunt.ph = 'calm';
  G.hunt.t = 9999;
  const place = seat => {
   P.slice(0, 2).forEach((q, i) => {
    q.mode = seat ? 'seat' : 'foot';
    q.seat = seat ? i : -1;
    if (!seat) {
     q.x = rig.roadX(440) + i * 3;
     q.z = -440;
    }
   });
  };
  let hurt = 0,
   meter = 0,
   quiet = 0,
   calm = 0;
  for (const seat of [false, true]) {
   place(seat);
   for (let f = 0; f < 60 * 100; f++) {
    // every 20 s nothing real at all for 9 s, so that only lies are left
    for (const m of M) if (m.s === 'hunt' || m.s === 'idle' || (f % 1200 < 540 && m.s !== 'dead' && !P[0].gr && !P[1].gr)) m.s = 'off';
    P[0].bite = 0.7;
    P[1].bite = 0;
    if (f % 200 === 0) P[0].calm = P[1].calm = 0;
    if (!seat) P[1].yaw = P[0].yaw += 0.02;
    else P[1].yaw = P[0].yaw;
    const hp = P[0].hp;
    rig.pose(G.t * 1000, 1 / 60);
    rig.tick(1 / 60, none());
    // a real one close by may hurt, the rest may not
    const real = M.some(m => m.b && m.s !== 'off' && Math.hypot(m.x - P[0].x, m.z - P[0].z) < 5);
    if (P[0].hp < hp && !P[0].gr && !real) hurt++;
    // nothing real within 60 m for two seconds: then the meter has to be as quiet as the friend's
    quiet = M.some(m => m.s !== 'off' && m.s !== 'dead' && Math.hypot(m.x - P[0].x, m.z - P[0].z) < 60) ? 0 : quiet + 1;
    if (quiet > 120) {
     calm++;
     meter = Math.max(meter, P[0].geig - P[1].geig);
    }
    P.slice(0, 2).forEach((q, i) => {
     const o = seen[i ? 'well' : 'bitten'];
     for (const k of ['wr', 'wf', 'beh', 'pg']) if (q[k] > 0) o[k] = (o[k] || 0) + 1;
    });
   }
  }
  return {seen, hurt, meter, calm: calm / 60};
 });
 console.log(JSON.stringify(r));
 for (const k of ['wr', 'wf', 'beh', 'pg']) if (!r.seen.bitten[k]) L.fail('never seen by the bitten player: ' + k);
 for (const k of ['wr', 'wf', 'pg']) if (r.seen.well[k]) L.fail('a player who is well sees a lie: ' + k);
 if (r.hurt) L.fail('hurt by something that is not real: ' + r.hurt);
 if (r.meter > 0.2) L.fail('nothing real is near, but the meter of the bitten player goes up: ' + r.meter.toFixed(2));
 if (r.calm < 20) L.fail('only ' + r.calm.toFixed(0) + ' s without anything real near, too short to say something about the meter');
});
