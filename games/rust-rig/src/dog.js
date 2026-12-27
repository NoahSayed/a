// A dog by the road. Give it something to eat and it comes along: it warns you, pulls the infected off you, finds loot and rides in the back.
import {G, sin, cos, atan2, hypot, min, max, abs, PI, clamp, lerp, ease, wrap, rnd, floor, V} from './core.js';
import {ground, rside, roadX, collide, inside, INTER} from './world.js';
import {makeBeast} from './mutants.js';
import {M, moveTo, hurtM} from './monsters.js';
import {RA, hurtRaider} from './raiders.js';
import {TR} from './truck.js';
import {S} from './sound.js';
import {bag, note} from './gear.js';
// where it lies while you drive: the back of the truck, an open bed, or behind the seats of a car
const bed = () => {
 const c = TR.ghost;
 return c
  ? c.type === 'pickup'
    ? [0, 0.92, 1.95]
    : c.type === 'crew'
      ? [0, 0.94, 1.45]
      : c.type === 'box'
        ? [0, 1.02, 1.5]
        : c.type === 'bus'
          ? [0, 0.66, 0.1]
          : [0, c.K.seats[0].y - 0.16, c.K.seats[0].z + 0.62]
  : BED;
};
export const DOG = {on: false, own: false, s: 'wait', t: 'stray', x: 0, z: 0, yaw: 0, ph: 0, spd: 0, stuck: 0, side: 1};
let b = null;
const v = new V.Vector3(),
 w = new V.Vector3(),
 BED = [0.12, 1.03, 2.25],
 LOOTY = new Set(['locker', 'fridge', 'drawer', 'crate', 'medbox', 'gunsafe', 'vending', 'toolbox']);
export const dogInit = () => {
 b = makeBeast('dog');
 b.far(true);
 b.far(false);
 b.show(false);
};
export function resetDog(k) {
 const own = DOG.own && k > 0,
  s0 = [-400, 345, 668, 1040][k];
 Object.assign(DOG, {
  on: false,
  own,
  s: own ? 'ride' : 'wait',
  bh: 0,
  spd: 0,
  lie: 0,
  wag: 0,
  jaw: 0,
  jt: 0,
  j: null,
  bt: 0,
  al: 0,
  ft: 12,
  find: null,
  foe: null,
  voice: 3,
  seen: 0,
  ld: null,
  pet: 0,
  look: 0,
  stuck: 0
 });
 b?.show(false);
 if (own) {
  DOG.on = true;
  TR.toWorld(v.set(2.4, 0, 1), v);
  DOG.x = v.x;
  DOG.z = v.z;
  return;
 }
 for (let i = 0; i < 40; i++) {
  const s = s0 + 45 + rnd() * 130,
   o = (rnd() < 0.5 ? -1 : 1) * (5.6 + rnd() * 2.4),
   x = rside(s, o),
   q = {x, z: -s};
  if (inside(x, -s) || abs(ground(x, -s) - ground(roadX(s), -s)) > 0.9) continue;
  collide(q, 0.9);
  if (hypot(q.x - x, q.z + s) > 0.01) continue;
  DOG.on = true;
  DOG.x = x;
  DOG.z = -s;
  DOG.yaw = o > 0 ? PI / 2 : -PI / 2;
  break;
 }
}
const bark = (n = 1) => {
  DOG.jaw = 0.9;
  DOG.bk = n - 1;
  DOG.bw = 0.24;
  S.bark(DOG.x, DOG.z);
 },
 face = (x, z, d, r = 7) => {
  DOG.yaw += wrap(atan2(-(x - DOG.x), -(z - DOG.z)) - DOG.yaw) * ease(r, d);
 };
const jump = (to, then) => {
 DOG.j = {t: 0, x: DOG.x, y: DOG.y ?? ground(DOG.x, DOG.z), z: DOG.z, to, then};
};
export function stepDog(P, d) {
 const g = DOG;
 if (!g.on) return;
 g.jaw = max(0, g.jaw - d * 3.5);
 g.voice -= d;
 g.pet = max(0, g.pet - d);
 g.al -= d;
 if (g.bk > 0 && (g.bw -= d) < 0) {
  g.bk--;
  g.bw = 0.26;
  g.jaw = 0.9;
  S.bark(g.x, g.z);
 }
 if (g.j) {
  g.j.t += d / 0.55;
  const u = min(1, g.j.t),
   q = g.j.to ? TR.toWorld(v.set(...bed()), v) : v.set(g.j.tx, ground(g.j.tx, g.j.tz), g.j.tz);
  g.x = lerp(g.j.x, q.x, u);
  g.z = lerp(g.j.z, q.z, u);
  g.y = lerp(g.j.y, q.y, u) + sin(u * PI) * 0.55;
  if (!g.j.to || u < 0.6) face(q.x, q.z, d, 14);
  if (u >= 1) {
   g.s = g.j.then;
   g.j = null;
   S.thud(g.x, g.z, 0.25);
  }
  return;
 }
 const foot = P.filter(p => p.on && (p.mode === 'foot' || p.mode === 'down' || (p.mode === 'grab' && p.gr?.back === 'foot'))),
  dist = p => hypot(p.x - g.x, p.z - g.z);
 foot.sort((a, c) => dist(a) - dist(c));
 if (g.s === 'wait') {
  const n = foot[0],
   e = n ? dist(n) : 99,
   te = hypot(TR.p.x - g.x, TR.p.z - g.z);
  if (!g.seen && min(e, te) < 36) {
   g.seen = 1;
   bark(2);
   G.say?.('A dog by the road. It looks hungry', 5);
  }
  g.lie = lerp(g.lie, e < 7 ? 0 : 1, ease(3, d));
  g.wag = e < 5 ? 1 : 0;
  if (n && e < 9) face(n.x, n.z, d, 4);
  if (g.voice < 0) {
   g.voice = 5 + rnd() * 6;
   e < 12 ? S.whine(g.x, g.z) : min(e, te) < 45 && bark(1);
  }
  g.spd = 0;
  return;
 }
 // who or what is near
 let foe = null,
  fe = 26,
  near = null,
  ne = 99;
 for (const m of M) {
  if (!m.b || m.s === 'dead' || m.s === 'off' || m.play || m.dg?.under > 0.6) continue;
  const e = hypot(m.x - g.x, m.z - g.z);
  if (e < fe) {
   fe = e;
   foe = m;
  }
  if (m.s === 'hunt' || m.s === 'grab' || m.s === 'drag') {
   const big = m.t === 'brute' || m.t === 'hauler' || m.t === 'digger' || m.t === 'watcher';
   for (const p of foot) {
    const r = hypot(m.x - p.x, m.z - p.z) - (m.s === 'grab' ? 6 : 0);
    if (r < 8 && r < ne && !(m.y > ground(m.x, m.z) + 1)) {
     ne = r;
     near = m;
     m.big_ = big;
    }
   }
  }
 }
 for (const r of RA)
  if (r.b && r.s !== 'dead' && r.s !== 'off' && r.s !== 'surrender' && !r.car) {
   const e = hypot(r.x - g.x, r.z - g.z);
   if (e < fe) {
    fe = e;
    foe = r;
   }
   if (/^(hunt|cover|sneak|siphon|grab|drag)$/.test(r.s))
    for (const p of foot) {
     const q = hypot(r.x - p.x, r.z - p.z) - (r.s === 'grab' || r.s === 'drag' ? 6 : 0);
     if (q < 9 && q < ne) {
      ne = q;
      near = r;
      r.big_ = false;
     }
    }
  }
 if (foe && !foe.dgk && g.al < 0) {
  foe.dgk = 1;
  g.al = 9;
  g.look = 2.2;
  g.foe = foe;
  g.jaw = 0.5;
  S.stray(g.x, g.z, 0);
  if (foe.s !== 'hunt' && foe.s !== 'grab') G.say?.('The dog growls at something', 3);
 }
 if (g.s === 'ride') {
  const q = TR.toWorld(v.set(...bed()), v);
  g.x = q.x;
  g.y = q.y;
  g.z = q.z;
  g.spd = 0;
  g.look -= d;
  let ty = TR.yaw + PI * 0.86;
  if (g.foe && g.look > 0) ty = atan2(-(g.foe.x - g.x), -(g.foe.z - g.z));
  g.yaw += wrap(ty - g.yaw) * ease(5, d);
  g.lie = lerp(g.lie, g.look > 0 ? 0 : abs(TR.spd) > 3 ? 0.22 : 0.05, ease(3, d));
  g.wag = 0;
  if (g.look > 0 && g.voice < 0) {
   g.voice = 0.7 + rnd();
   bark(1);
  }
  if (abs(TR.spd) < 1.2 && foot[0] && dist(foot[0]) < 22 && !foot.some(p => p.bed)) {
   g.wt = (g.wt || 0) + d;
   if (g.wt > 0.8) {
    g.wt = 0;
    const c = TR.toLocal(v.set(foot[0].x, TR.p.y, foot[0].z), v),
     sd = c.x < 0 ? -1 : 1;
    TR.toWorld(w.set(sd * 2.1, 0, 2.6), w);
    jump(false, 'follow');
    g.j.tx = w.x;
    g.j.tz = w.z;
   }
  } else g.wt = 0;
  return;
 }
 g.y = undefined;
 g.lie = lerp(g.lie, 0, ease(6, d));
 g.bt -= d;
 g.ft -= d;
 const x0 = g.x,
  z0 = g.z;
 let mv = 0;
 if (near && !near.big_) {
  // goes for whoever is after you
  const e = hypot(near.x - g.x, near.z - g.z);
  if (e > 1) {
   moveTo(g, near, 7.6, d);
   mv = 1;
  } else face(near.x, near.z, d, 14);
  if (e < 1.25 && g.bt < 0) {
   g.bt = 1.15;
   g.jaw = 1;
   g.snap = 0.3;
   S.stray(g.x, g.z, 2);
   const held = near.s === 'grab' || near.s === 'drag',
    k = 1 / max(0.2, e);
   (near.t === 'raider' ? hurtRaider : hurtM)(near, held ? 26 : 15, (near.x - g.x) * k * (held ? 4.4 : 2), (near.z - g.z) * k * (held ? 4.4 : 2), held);
   if (near.t === 'stray' && near.s !== 'dead' && near.s !== 'rag') {
    near.s = 'flee';
    near.ft = 4;
    near.brave = 9;
    near.fx = g.x;
    near.fz = g.z;
   }
  }
  g.find = null;
 } else if (near && hypot(near.x - g.x, near.z - g.z) < 13) {
  const e = hypot(near.x - g.x, near.z - g.z);
  face(near.x, near.z, d);
  if (e < 5) {
   moveTo(g, {x: g.x + ((g.x - near.x) / e) * 4, z: g.z + ((g.z - near.z) / e) * 4}, 6, d);
   mv = 1;
  }
  if (g.voice < 0) {
   g.voice = 0.8 + rnd() * 0.7;
   bark(2);
  }
 } else if (g.look > 0 && g.foe && g.foe.s !== 'dead' && g.foe.s !== 'off') {
  g.look -= d;
  face(g.foe.x, g.foe.z, d);
 } else {
  const inn = !foot.length && P.some(p => p.on && p.mode !== 'dead'),
   L = foot.includes(g.ld) && dist(g.ld) < 30 ? g.ld : foot[0];
  if (inn || (L && dist(L) > 34 && hypot(TR.p.x - g.x, TR.p.z - g.z) < dist(L))) {
   TR.toWorld(w.set(0, 0, 6.4), w);
   const e = hypot(w.x - g.x, w.z - g.z),
    l = TR.toLocal(v.set(g.x, TR.p.y, g.z), v),
    te = hypot(l.x, l.z);
   if ((e < 2.2 || (te < 5 && abs(l.x) > 1.1 && l.z > -1.8)) && abs(TR.spd) < 10) jump(true, 'ride');
   else {
    moveTo(g, w, clamp(e * 1.6, 4, 13), d);
    mv = 1;
    if (e > 26 && !foot.length && abs(TR.spd) > 6 && !(g.bh > G.t)) {
     g.bh = G.t + 45;
     bark(2);
     G.say?.('The dog is running behind. Slow down for it', 4);
    }
    if (e > 70 && foot.length === 0 && e < 4e3) {
     TR.toWorld(w.set(0, 0, 34), w);
     g.x = w.x;
     g.z = w.z;
     collide(g, 0.4);
    }
   }
   g.find = null;
  } else if (L) {
   const e = dist(L);
   if (!g.find && g.ft < 0 && e < 9 && !P.some(p => p.gr)) {
    g.ft = 14 + rnd() * 8;
    let bd = 13;
    for (const o of INTER)
     if (!o.used && !o.off && LOOTY.has(o.k)) {
      const q = hypot(o.x - L.x, o.z - L.z);
      if (q < bd && q > 2.2) {
       bd = q;
       g.find = o;
      }
     }
    if (g.find) {
     g.fw = 11;
     g.told = 0;
    }
   }
   if (g.find) {
    const o = g.find,
     q = hypot(o.x - g.x, o.z - g.z);
    g.fw -= d;
    if (o.used || g.fw < 0 || e > 18) g.find = null;
    else if (q > 1.75 && !(g.fw < 6 && q < 3.4)) {
     moveTo(g, o, 4.6, d);
     mv = 1;
    } else {
     face(o.x, o.z, d);
     g.wag = 1;
     if (!g.told) {
      g.told = 1;
      bark(2);
      G.say?.('The dog found something', 3);
     }
    }
   } else if (e > 3.1 || (g.go && e > 2)) {
    g.go = e > 2.2;
    const a = L.yaw + 2.4,
     t = {x: L.x - sin(a) * 1.7, z: L.z - cos(a) * 1.7};
    moveTo(g, e > 5 ? L : t, clamp(e * 1.35, 1.6, 8.4), d);
    mv = 1;
   } else {
    g.go = false;
    if (e < 2.6) face(L.x, L.z, d, 2.5);
   }
   g.wag = g.pet > 0 ? 1 : e < 3 && !mv ? 0.45 : g.find ? 1 : 0.15;
  }
 }
 for (const p of P)
  if (p.on && p.mode === 'foot') {
   const x = g.x - p.x,
    z = g.z - p.z,
    e = hypot(x, z);
   if (e < 0.62 && e > 0.01) {
    g.x += (x / e) * (0.62 - e);
    g.z += (z / e) * (0.62 - e);
   }
  }
 const l = TR.toLocal(v.set(g.x, TR.p.y, g.z), v);
 if (!TR.ghost && abs(l.x) < 1.45 && l.z > -3.7 && l.z < 5.6) {
  l.x = l.x < 0 ? -1.5 : 1.5;
  TR.toWorld(l, l);
  g.x = l.x;
  g.z = l.z;
 }
 g.spd = lerp(g.spd, mv ? min(12, hypot(g.x - x0, g.z - z0) / d) : 0, ease(9, d));
 g.snap = max(0, (g.snap || 0) - d);
}
G.dogHere = p => {
 const g = DOG;
 if (!g.on || g.j || g.s === 'ride' || p.carry) return null;
 const x = g.x - p.x,
  z = g.z - p.z,
  e = hypot(x, z);
 if (e > 1.75 || abs(wrap(atan2(-x, -z) - p.yaw)) > 0.75) return null;
 if (!g.own)
  return bag.food > 0
   ? {
      k: 'dg',
      t: '{use}: give the dog a food tin',
      do() {
       bag.food--;
       g.own = true;
       g.s = 'follow';
       g.ld = p;
       g.pet = 3;
       S.craft?.();
       bark(2);
       G.say?.('The dog comes with you', 5);
      }
     }
   : {k: 'dg', t: 'It is hungry. Find a food tin', soft: 1};
 return g.spd > 1 || g.pet > 0
  ? null
  : {
     k: 'dg',
     t: '{use}: pet the dog',
     do() {
      g.ld = p;
      g.pet = 2.6;
      g.ft = min(g.ft, 1);
      S.whine(g.x, g.z);
      note(p, 'Good dog');
     }
    };
};
const A = {};
export function drawDog(P, n, d) {
 const g = DOG;
 if (!b) return;
 let e = 99;
 if (g.on) for (const p of P) if (p.on) e = min(e, hypot((p.head?.x ?? p.x) - g.x, (p.head?.z ?? p.z) - g.z));
 const on = g.on && (e < 95 || g.s === 'ride');
 b.show(on);
 if (!on) return;
 b.far(e > 22);
 g.ph = (g.ph + max(0.01, b.phRate(g.spd) * g.spd) * d) % (PI * 200);
 const up = g.j || g.s === 'ride';
 b.anim(
  Object.assign(A, {
   x: g.x,
   z: g.z,
   y: up ? g.y : ground(g.x, g.z) + (inside(g.x, g.z) ? 0.05 : 0),
   flat: !!up,
   yaw: g.yaw,
   ph: g.ph,
   spd: g.spd,
   lie: clamp(g.lie || 0, 0, 1),
   jaw: max(g.jaw, g.spd > 3 ? 0.3 : 0.08 + 0.05 * sin(n * 0.012)),
   air: g.j ? sin(min(1, g.j.t) * PI) * 0.8 : 0,
   reach: g.snap > 0 ? sin(min(1, g.snap / 0.3) * PI) : 0,
   headPitch: g.find && g.spd < 0.5 ? -0.5 : g.pet > 0 ? 0.35 : 0,
   headYaw: 0,
   crouch: g.look > 0 ? 0.35 : 0,
   wag: G.calm ? g.wag * 0.5 : g.wag || 0,
   d
  })
 );
}
