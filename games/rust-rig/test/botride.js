window.bot = (n, stage, limit, seedT) => {
 const R = rig,
  {G, P, TR, W, M} = R,
  H = Math.hypot,
  wr = a => Math.atan2(Math.sin(a), Math.cos(a));
 R.join(['p0', 'p1', 'p2', 'p3'].slice(0, n));
 R.start(stage);
 {
  const c = R.addCar(window.RT0 || 'pickup', TR.p.x, TR.p.z, TR.yaw, {gang: 'scrap', fuel: 45});
  R.setRide(c);
  c.on = c.lights = true;
  P.forEach((p, i) => {
   if (p.on) {
    p.mode = 'foot';
    p.seat = -1;
    p.x = c.p.x;
    p.z = c.p.z;
    R.enterCar(p, c, i);
   }
  });
 }
 const dt = 1 / 60,
  ev = [],
  v = TR.p.clone();
 let T = 0,
  sq = '',
  f = 0;
 const grabs = {},
  cnt = {shots: 0};
 let maxHunt = 0,
  nan = 0,
  t0 = performance.now(),
  stall = 0,
  lastS = 0,
  up = 0;
 const L = m => ev.push(Math.round(T) + 's ' + m);
 const spotW = (x, z) => {
  const w = TR.toWorld(v.set(x, 0, z), v);
  return {x: w.x, z: w.z};
 };
 const walk = (p, q, g, near) => {
  let a = TR.toLocal(v.set(p.x, TR.p.y, p.z), v),
   ax = a.x,
   az = a.z,
   b = TR.toLocal(v.set(g.x, TR.p.y, g.z), v),
   bx = b.x,
   bz = b.z;
  const lx = 1.75;
  let t = g;
  const cross =
   H(ax, az) < 12 &&
   !R.inside(p.x, p.z) &&
   (() => {
    for (let i = 1; i < 20; i++) {
     const x = ax + ((bx - ax) * i) / 20,
      z = az + ((bz - az) * i) / 20;
     if (Math.abs(x) < 1.3 && z > -3.6 && z < 5.5) return true;
    }
    return false;
   })();
  if (cross) {
   const e = az + bz < 2 ? -4.7 : 6.4,
    sx = Math.abs(ax) < 1 ? (bx > 0 ? 1 : -1) : Math.sign(ax);
   t = Math.abs(az - e) < 0.5 || az < -4.3 || az > 6 ? spotW((Math.sign(bx) || 1) * 2.1, e) : spotW(sx * 2.1, e);
  } else t = R.route(p, g);
  let foe = null,
   fd = 8;
  for (const r of R.RA)
   if (r.b && !r.dead && r.hp > 0) {
    const e = H(r.x - p.x, r.z - p.z) * 0.7;
    if (e < 16 && e < fd + 6 && R.los(p.x, p.z, r.x, r.z)) {
     fd = Math.min(fd, e);
     foe = r;
    }
   }
  for (const m of M)
   if (m.b && ['hunt', 'drag', 'grab', 'door'].includes(m.s)) {
    const e = H(m.x - p.x, m.z - p.z);
    if (e < fd && R.los(p.x, p.z, m.x, m.z)) {
     fd = e;
     foe = m;
    }
   }
  if (foe && !p.carry && (p.guns[p.gi].n > 0 || R.bag.shells > 0)) {
   const e = wr(Math.atan2(-(foe.x - p.x), -(foe.z - p.z)) - p.yaw);
   q.lx = Math.max(-0.05, Math.min(0.05, e * 0.2));
   q.my = -0.5;
   q.fire = Math.abs(e) < 0.2 && f % 10 < 5;
   return false;
  }
  const d = H(g.x - p.x, g.z - p.z),
   e = wr(Math.atan2(-(t.x - p.x), -(t.z - p.z)) - p.yaw);
  q.lx = Math.max(-0.06, Math.min(0.06, e * 0.2));
  if (d > near) {
   q.my = Math.abs(e) < 1 ? 1 : 0;
   q.run = true;
   p.bs = (p.bs || 0) + 1;
   if ((H(p.vx, p.vz) < 0.5 && q.my) || p.bsd > 0) {
    p.bsd = (p.bsd || 30) - 1;
    q.mx = p.bsd % 240 < 120 ? 1 : -1;
    q.alt = f % 40 < 4;
   }
   return false;
  }
  return true;
 };
 const box = [];
 const lane = (s, p) => {
  if (f % 6 === 0 || p.ln === undefined) {
   let best = 0,
    bv = -1e9;
   for (const o of R.World.WIDE(s + 15) > 1
    ? R.World.WIDE(s) > 4
      ? [3.1, 6.3, 4.6, 7.4, 5.4].map(q => q * (TR.p.x > R.roadX(s) ? 1 : -1))
      : n > 1
        ? [-3.1, -6.2, -4.6]
        : [3.1, 6.3, 4.6]
    : [0, -1, 1, -2, 2, -3, 3, -4, 4]) {
    let clear = 34;
    R.World.near(-s - 38, -s - 3, w => {
     if (w.open || w.gone) return;
     for (let k = 4; k < clear; k += 1.5) {
      const cx = R.roadX(s + k) + o,
       cz = -(s + k);
      for (const e of [-1.25, 0, 1.25]) {
       const t = R.World.segHit(cx + e, cz + 1, cx + e, cz - 1, w);
       if (t) {
        clear = k;
        break;
       }
      }
     }
    });
    for (const c of R.CARS) for (let k = 4; k < clear; k += 1.5) if (H(R.roadX(s + k) + o - c.p.x, -(s + k) - c.p.z) < 2.9) clear = k;
    const v = clear - Math.abs(o) * 1.2 - Math.abs(o - (p.ln || 0)) * 0.8;
    if (v > bv) {
     bv = v;
     best = o;
     p.clear = clear;
    }
   }
   p.ln = best;
  }
  return p.ln;
 };
 while (T < limit && G.mode === 'play') {
  T += dt;
  f++;
  const Q = [0, 1, 2, 3].map(() => R.none()),
   s = -TR.p.z;
  const canNeed = G.stage === 0 && G.cans < 1;
  const lg0 = R.log;
  const stopS = canNeed && s < 200 ? 146 : !G.logDone && !G.clr && s < 490 ? 470 : G.gateK < 1 ? 890 : 1e9;
  const loose = TR.loose.length > 0,
   parked = Math.abs(TR.spd) < 0.6;
  let job = null;
  const bad = ['fl', 'fr', 'rl', 'rr'].find(k => TR.parts[k] <= 0);
  const winching = !G.logDone && s > 425 && s < 490 && W.st === 'fixed';
  if (TR.fuel <= 0 || (canNeed && s > stopS - 7 && s < 200)) job = 'fuel';
  else if (s > stopS - 9 && stopS === 470 && !winching) job = W.fuse ? 'hook' : 'fuse';
  else if (s > stopS - 9 && stopS === 890 && !G.power) job = 'gen';
  else if (bad) job = 'wheel';
  else if (TR.fire > 0.1) job = 'fire';
  for (let i = 0; i < n; i++) {
   const p = P[i],
    q = Q[i];
   if (p.gr) {
    const g = p.gr;
    if (!p.gs0) {
     p.gs0 = 1;
     grabs[g.k] = (grabs[g.k] || 0) + 1;
     L('P' + (i + 1) + ' grab ' + g.k + ' by ' + g.m.t);
    }
    if (g.k === 'mash' || g.k === 'seat') q.use = f % 9 < 4;
    if (g.k === 'wiggle') q.mx = f % 20 < 10 ? 1 : -1;
    if (g.k === 'match') q[g.key] = f % 30 < 10 && g.kt < 1;
    continue;
   }
   p.gs0 = 0;
   if (p.dr) {
    q.use = f % 9 < 4;
    if (!p.ds0) {
     p.ds0 = 1;
     L('P' + (i + 1) + ' dragged out');
    }
    continue;
   }
   p.ds0 = 0;
   if (p.mode === 'dead' || p.mode === 'down') {
    if (!p.dd) {
     p.dd = 1;
     L('P' + (i + 1) + ' ' + p.mode + ' s=' + s.toFixed(0));
    }
    continue;
   }
   p.dd = 0;
   const down = P.find(o => o.on && o.mode === 'down');
   if (p.mode === 'seat' || p.mode === 'car') {
    const need = (job && parked && (i === 0 || n > 1)) || (down && parked);
    if ((p.car ? p.cs : p.seat) === 0) {
     const la = 6 + Math.abs(TR.spd) * 0.7,
      off =
       G.clr && s > 430 && s < 492
        ? (() => {
           let a = -9,
            b = 0;
           for (const o of [-3.2, -2.4, -1.6, 0, 1.6, 2.4, 3.2]) {
            let m = 9;
            for (const c of lg0.c) if (-c.c.z > s - 3) m = Math.min(m, Math.abs(c.c.x - R.roadX(-c.c.z) - o));
            m -= Math.abs(o) * 0.1;
            if (m > a) {
             a = m;
             b = o;
            }
           }
           return b;
          })()
        : lane(s, p, i),
      tx = R.roadX(s + la) + off,
      tz = -(s + la);
     let e = wr(Math.atan2(-(tx - TR.p.x), -(tz - TR.p.z)) - TR.yaw);
     let want = s > 700 && s < 792 ? 17 : 11;
     if (s > 380 && s < 410) want = 14;
     if (p.clear < 26) want = Math.min(want, 3 + p.clear * 0.35);
     const left = stopS - s;
     if (left < 30) want = Math.min(want, Math.max(0, left * 0.45 - 1));
     if (job || down) want = 0;
     q.mx = Math.max(-1, Math.min(1, -e * 2.6));
     q.gas = want < 0.5 ? (TR.spd > 0.6 ? -1 : 0) : (want - TR.spd) * 0.6;
     q.gas = Math.max(-1, Math.min(1, q.gas));
     if (G.clr && s < 492) want = Math.min(want, 5);
     if (want < 0.5 && Math.abs(TR.spd) < 1) {
      q.gas = 0;
      q.hand = true;
     }
     if (winching) {
      q.gas = -1;
      q.mx = 0;
      p.wt = (p.wt || 0) + dt;
      if (p.wt > 14 || s < 441) {
       q.gas = 0;
       q.use = f % 60 < 5;
       p.un = 1;
      }
     }
     if (!job && !down && !winching && Math.abs(TR.spd) < 0.7 && want > 3) {
      stall += dt;
      if (stall > 5) {
       q.gas = stall % 6 < 3 ? -1 : 1;
       if (q.gas < 0) q.mx = -q.mx;
       if (!p.st1) {
        p.st1 = 1;
        L(
         'stuck s=' +
          s.toFixed(0) +
          ' mud=' +
          TR.mudded.toFixed(2) +
          ' eng=' +
          TR.parts.engine.toFixed(0) +
          ' fuel=' +
          TR.fuel.toFixed(0) +
          ' x=' +
          (TR.p.x - R.roadX(s)).toFixed(1)
        );
       }
      }
     } else {
      stall = 0;
      p.st1 = 0;
     }
    }
    if (p.seat > 0 && !P.some(o => o.on && o.seat === 0) && !job && !down) q.seat = f % 60 < 5;
    if (need && !(winching && !p.un)) q.use = f % 60 < 5;
    if (p.seat > 1) {
     const m = M.find(m => m.b && m.s === 'hunt' && H(m.x - p.x, m.z - p.z) < 14) || R.RA.find(r => r.b && r.hp > 0 && !r.dead && H(r.x - p.x, r.z - p.z) < 18);
     if (m) {
      const e = wr(Math.atan2(-(m.x - p.x), -(m.z - p.z)) - p.wyaw);
      q.lx = Math.max(-0.06, Math.min(0.06, e * 0.2));
      q.fire = Math.abs(e) < 0.2 && f % 10 < 5;
     }
    }
    continue;
   }
   if (p.mode !== 'foot') continue;
   if (p.hp < 50 && !p.carry && (R.bag.bandage || R.bag.medkit || R.bag.food) && !p.hl && f % 30 < 3) {
    q.heal = true;
    continue;
   }
   if (p.hl) continue;
   let g = null,
    ne = 0.9;
   const c = p.carry;
   if (c && c.hook && job !== 'hook') {
    q.fire = f % 20 < 4;
    continue;
   }
   if (down && down !== p && !c) {
    g = {x: down.x, z: down.z};
    ne = 1.2;
   } else if (c && c.home) {
    g = spotW(-1.9, 2.15);
    g = window.fuelSpot ? spotW(...fuelSpot) : g;
    ne = 0.7;
   } else if (c && c.p) {
    const sp = {fl: [-1.7, -2.2], fr: [1.7, -2.2], rl: [-1.7, 2.9], rr: [1.7, 2.9]}[bad] || [-1.7, 2.9];
    g = spotW(...sp);
    ne = 0.6;
   } else if (c && c.hook) {
    const lg = R.log,
     e = [-4.5, 4.5]
      .map(o => ({x: lg.x + Math.cos(lg.r) * o, z: lg.z - Math.sin(lg.r) * o}))
      .sort((a, b) => H(a.x - p.x, a.z - p.z) - H(b.x - p.x, b.z - p.z))[0];
    g = {x: e.x, z: e.z + 0.9};
    ne = 0.8;
   } else if (p.un) {
    g = {x: W.end.x, z: W.end.z + 0.6};
    ne = 1;
    if (W.st !== 'fixed') {
     p.un = 0;
     p.wt = 0;
     G.clr = 1;
    }
   } else if (job === 'fuel') {
    const it = R.items.filter(o => o.k === 'can' && !o.gone && !o.by).sort((a, b) => H(a.x - p.x, a.z - p.z) - H(b.x - p.x, b.z - p.z));
    g = it[n > 1 && it.length > 1 ? (i % it.length) % 2 : 0];
    ne = 1;
   } else if (job === 'fuse') {
    if (!G.fuse) {
     g = R.items.filter(o => o.k === 'fuse' && !o.gone && !o.by).sort((a, b) => H(a.x - p.x, a.z - p.z) - H(b.x - p.x, b.z - p.z))[0];
     ne = 1.1;
    } else {
     g = spotW(0, -4.6);
     ne = 0.6;
    }
   } else if (job === 'hook') {
    if (W.st === 'stow') {
     g = spotW(i ? 0.6 : 0, -4.6);
     ne = 0.6;
    }
   } else if (job === 'gen') {
    g = R.gate.gen;
    ne = 1.5;
   } else if (job === 'wheel') {
    const l = TR.loose.find(l => !l.by);
    if (l) {
     g = l.p;
     ne = 1;
    }
   } else if (job === 'fire') {
    g = spotW(0, -4.4);
    ne = 0.7;
   }
   if (!g) {
    let b = -1,
     bd = 99;
    [
     [-1.95, -0.1],
     [1.95, -0.1],
     [-1.95, 2.3],
     [1.95, 2.3]
    ].forEach((o, k) => {
     if (P.some(q => q.on && q !== p && q.seat === k)) return;
     if (k === 0 || b < 0) {
      const w = spotW(...o);
      b = b === 0 ? 0 : k;
     }
    });
    if (n > 1 && i > 0 && !P.some(q => q.on && q !== p && q.seat === 1)) b = 1;
    if (n > 1 && i === 0) b = P.some(q => q.on && q !== p && q.seat === 0) ? b : 0;
    g = spotW(
     ...[
      [-1.95, -0.1],
      [1.95, -0.1],
      [-1.95, 2.3],
      [1.95, 2.3]
     ][Math.max(0, b)]
    );
    ne = 0.6;
    p.enter = true;
   } else p.enter = false;
   const at = walk(p, q, g, ne);
   p._bnt = (p._bnt || 0) + dt;
   const msg = (/unhook/.test(p.ms || '') && !p.un) || /run the winch/.test(p.ms || '') ? '' : p.ms || '';
   if (at || msg) {
    const bad2 =
     (/get in|drive|climb/.test(msg) && !p.enter) ||
     (/drop it|let go|take the hook|winch hook|put the hook/.test(msg) && !(job === 'hook' && !c && /take the winch hook/.test(msg))) ||
     /push the truck/.test(msg);
    if (msg && !bad2 && !q.fire && (at || /pick up|take|Hold|get in|drive|climb|hook/.test(msg))) {
     q.use = /Hold/.test(msg) ? !p.lock : f % 20 < 8;
     if (/Hold/.test(msg) && q.use) {
      q.my = 0;
      q.mx = 0;
     }
    } else if (at) {
     const e = Math.atan2(-(g.x - p.x), -(g.z - p.z));
     q.lx = Math.max(-0.06, Math.min(0.06, wr(e - p.yaw) * 0.2));
    }
   }
  }
  R.pose(T * 1000, dt);
  R.tick(dt, Q);
  maxHunt = Math.max(maxHunt, M.filter(m => m.s === 'hunt' && m.b).length);
  const key = G.stage + '|' + document.getElementById('obj').textContent;
  const o = job + '|' + G.stage + '|' + G.cans + '|' + G.fuse + W.fuse + W.st + G.logDone + G.power;
  if (o !== sq) {
   sq = o;
   L(o + ' s=' + s.toFixed(0));
  }
  for (const p of P) if (p.on && !isFinite(p.x + p.z + p.yaw + p.hp)) nan++;
  if (!isFinite(TR.p.x + TR.p.y + TR.p.z)) nan++;
  for (const m of M) if (!isFinite(m.x + m.z)) nan++;
  if (nan > 3) {
   L('NaN');
   break;
  }
 }
 return {
  ride:
   TR.ghost?.type +
   ' hp ' +
   TR.ghost?.hp.toFixed(0) +
   '/' +
   TR.ghost?.hp0.toFixed(0) +
   ' modes ' +
   P.filter(p => p.on)
    .map(p => p.mode)
    .join(),
  T: Math.round(T),
  mode: G.mode,
  s: Math.round(-TR.p.z),
  end: document.getElementById('et').textContent,
  parts: Object.entries(TR.parts)
   .filter(([k, v]) => v < 99)
   .map(([k, v]) => k + Math.round(v))
   .join(' '),
  fuel: Math.round(TR.fuel),
  hp: P.slice(0, n).map(p => Math.round(p.hp) + p.mode + '@' + p.x.toFixed(0) + ',' + (-p.z).toFixed(0) + (p.ms ? '"' + p.ms + '"' : '')),
  grabs,
  kills: G.kills,
  shots: G.shots,
  maxHunt,
  nan,
  log: [R.log.x - R.roadX(-R.log.z), -R.log.z, R.log.r].map(a => +a.toFixed(1)),
  ms: Math.round(performance.now() - t0),
  ev: ev.slice(-46)
 };
};
