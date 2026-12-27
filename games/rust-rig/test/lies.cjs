// Bitten people see things that are not there. Forces many of them on two players and checks that every kind turns up,
// that a player who was not bitten never gets one, and that nobody is hurt by something that is not real.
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
  let hurt = 0;
  for (const seat of [false, true]) {
   place(seat);
   for (let f = 0; f < 60 * 100; f++) {
    for (const m of M) if (m.s === 'hunt' || m.s === 'idle') m.s = 'off';
    P[0].bite = 0.7;
    P[1].bite = 0;
    if (f % 200 === 0) P[0].calm = P[1].calm = 0;
    if (!seat) P[0].yaw += 0.02;
    const hp = P[0].hp;
    rig.pose(G.t * 1000, 1 / 60);
    rig.tick(1 / 60, none());
    // a real one close by may hurt, the rest may not
    const real = M.some(m => m.b && m.s !== 'off' && Math.hypot(m.x - P[0].x, m.z - P[0].z) < 5);
    if (P[0].hp < hp && !P[0].gr && !real) hurt++;
    P.slice(0, 2).forEach((q, i) => {
     const o = seen[i ? 'well' : 'bitten'];
     for (const k of ['wr', 'wf', 'beh', 'fake', 'pg']) if (q[k] > 0) o[k] = (o[k] || 0) + 1;
    });
   }
  }
  return {seen, hurt};
 });
 console.log(JSON.stringify(r));
 for (const k of ['wr', 'wf', 'beh', 'fake', 'pg']) if (!r.seen.bitten[k]) L.fail('never seen by the bitten player: ' + k);
 for (const k of ['wr', 'wf', 'fake', 'pg']) if (r.seen.well[k]) L.fail('a player who is well sees a lie: ' + k);
 if (r.hurt) L.fail('hurt by something that is not real: ' + r.hurt);
});
