// The road chase: runners from the sides and behind, bodies thrown by the truck, and big ones that stop it dead.
import {V, G, T, sin, cos, hypot, min, max, abs, PI, rnd, pick, clamp} from './core.js';
import {ground, collide, inside, roadX, START, END} from './world.js';
import {burst, puff} from './look.js';
import {TR} from './truck.js';
import {S} from './sound.js';
import {rumble} from './input.js';
import {live, P} from './players.js';
const v1 = new V.Vector3();
export const CH = (G.chase = {t: 9, big: 0, far: 0, told: 0, hits: 0, still: 0, on: true});
const SPRINT = {runner: 7.4, stray: 9.4, roofer: 7.2, crawler: 4.4};

/** A jolt everyone in the truck feels. k 0 to 1.5. The camera dips and swings back (posePlayer reads G.jx). */
export function jolt(k) {
 G.jv = (G.jv || 0) - k * 2.6;
 G.shake = max(G.shake, min(0.9, k * 0.7));
 for (const p of live()) if (p.seat >= 0) rumble(p, 120 + 260 * min(1, k), min(1, 0.4 + k * 0.6));
}
export function stepJolt(d) {
 const n = 4,
  h = d / n;
 for (let i = 0; i < n; i++) {
  G.jv = (G.jv || 0) + (-(G.jx || 0) * 170 - (G.jv || 0) * 13) * h;
  G.jx = clamp((G.jx || 0) + G.jv * h, -0.3, 0.2);
 }
}

/** The truck runs into a body. v: speed of the truck there. Returns the damage to do to it. */
export function truckHit(o, v, big = false) {
 const s = hypot(v.x, v.z),
  y = ground(o.x, o.z),
  dx = v.x / (s || 1),
  dz = v.z / (s || 1),
  F = TR.front || {self: 1, man: 1},
  ram = F.self * (G.stage ? 1 : 0.6),
  lx = TR.toLocal(v1.set(o.x, TR.p.y, o.z), v1).x,
  front = v1.z < 0;
 CH.hits++;
 v1.set(o.x, y + (big ? 1.3 : 0.9), o.z);
 if (big) {
  // like driving into a tree that hits back
  TR.shove(v1.setY(TR.p.y + 0.2), -v.x * T.mass * 0.97, 0, -v.z * T.mass * 0.97);
  jolt(min(1.5, 0.35 + s * 0.1));
  S.thud(o.x, o.z, 2);
  S.metal(o.x, o.z, min(2, 0.7 + s * 0.09));
  v1.set(o.x, y + 1.2, o.z);
  if (s > 4.5) {
   TR.hurt(front ? 'bonnet' : lx < 0 ? 'doorL' : 'doorR', s * 3.2 * ram, v1);
   if (front) {
    TR.hurt('engine', s * 1.5 * ram, v1);
    TR.hurt(lx < 0 ? 'lampL' : 'lampR', s * 2.6 * ram, v1);
    if (s > 10) TR.hurt('glass', s * 1.8 * (F.self < 0.3 ? 0.3 : 1), v1);
   }
  }
  burst(16, o.x - dx * 0.7, y + 1.3, o.z - dz * 0.7, 4, {s: 0.05, g: 3, l: 0.35, a: 1, r: 1, gn: 0.62, b: 0.28, up: 1.2, gr: 7, glow: 1});
  for (const p of live()) if (p.seat >= 0 && s > 11) p.hp = max(12, p.hp - (s - 10) * 1.6);
  return s * 20 * (front ? F.man : 1);
 }
 TR.shove(v1.setY(TR.p.y), -v.x * 95, 0, -v.z * 95);
 jolt(min(0.7, 0.12 + s * 0.035));
 S.thud(o.x, o.z, min(2, 1 + s * 0.06));
 if (s > 7) S.burstwet?.(o.x, o.z, 0.7);
 v1.set(o.x, y + 0.9, o.z);
 if (s > 6 && front) {
  TR.hurt('bonnet', s * 0.16 * ram, v1);
  if (rnd() < 0.2) TR.hurt(lx < 0 ? 'lampL' : 'lampR', s * 0.5 * ram, v1);
 }
 for (let i = 0; i < 4; i++)
  puff(o.x + (rnd() - 0.5), y + 0.2, o.z + (rnd() - 0.5), {
   vx: v.x * 0.2 + (rnd() - 0.5) * 2,
   vz: v.z * 0.2 + (rnd() - 0.5) * 2,
   vy: 0.6,
   s: 0.4,
   g: 1.4,
   l: 1.3,
   a: 0.2,
   r: 0.4,
   gn: 0.35,
   b: 0.28
  });
 burst(9, o.x, y + 0.2, o.z, 2.4, {s: 0.35, g: 1.2, l: 1.1, a: 0.3, r: 0.34, gn: 0.29, b: 0.23, up: 0.8, gr: 0.6});
 return s * 17 * (front ? F.man : 1);
}

const clear = (x, z, r) => {
 if (inside(x, z)) return false;
 const q = {x, z};
 collide(q, r + 0.3);
 return hypot(q.x - x, q.z - z) < 0.05;
};
const NOBIG = [
 [-420, -330],
 [-10, 134],
 [120, 185],
 [455, 505],
 [720, 800],
 [880, 925],
 [1600, 1700]
];
/** Who comes next, from where. Called every step while the game runs. */
export function stepChase(d, {M, RA, spawn, spawnRaider, say, TY}) {
 stepJolt(d);
 if (!CH.on || G.mode !== 'play' || G.over) return;
 const L = live(),
  n = L.length;
 if (!n || (!TR.on && !TR.spd)) return;
 const s = -TR.p.z,
  v = TR.spd,
  mov = abs(v) > 2.5,
  dir = v < -1 ? -1 : 1,
  riding = L.some(p => p.seat >= 0 || p.mode === 'car');
 CH.still = mov ? 0 : CH.still + d;
 let c = 0,
  big = 0,
  rf = 0,
  all = 0;
 for (const m of M) {
  if (m.s === 'off' || m.s === 'dead') continue;
  if (m.s === 'hunt' || m.s === 'grab') all++;
  if (m.ch) {
   const back = (-m.z - s) * dir;
   if (back < -62) {
    m.b?.show(false);
    if (m.b) m.b.by = null;
    m.b = null;
    m.s = 'off';
    continue;
   }
   c++;
   if (m.s === 'idle' || m.s === 'hunt') {
    m.s = 'hunt';
    m.gt = 6;
    if (!m.tgt) m.goal = {x: TR.p.x + TR.v.x * 0.5, z: TR.p.z + TR.v.z * 0.5};
   }
  }
  if (m.blk) {
   big++;
   if (m.s === 'idle' && hypot(m.x - TR.p.x, m.z - TR.p.z) < 34) {
    m.s = 'hunt';
    m.gt = 20;
    S.rasp?.(m.x, m.z, 2);
   }
  }
 }
 for (const r of RA)
  if (r.ch && r.s !== 'dead' && r.s !== 'off') {
   c++;
   rf++;
   if ((-r.z - s) * dir < -70) {
    r.ch = false;
   }
  }
 if (!riding) return;
 // the runners
 const lull = CH.still > 7,
  raid = RA.chase && !RA.chase.off,
  down = P.some(p => p.on && p.mode === 'down'),
  cap = min(10, 3 + G.mod.cap + n + (G.stage > 1 ? 1 : 0)) - (G.stage ? 0 : 1) - (lull ? 2 : 0) - (raid ? 2 : 0) - (big ? 1 : 0);
 // one kind of trouble at a time: a raid holds back the big ones, and nothing new comes while a friend is on the ground
 if (down) CH.t = max(CH.t, 4);
 else CH.t -= d;
 if (CH.t <= 0) {
  CH.t = G.mod.spawn * (mov ? 2.8 : lull ? 22 : 7) * (G.stage ? 1 : 1.3) * (n > 2 ? 0.8 : n > 1 ? 1 : 1.35) * (0.7 + rnd() * 0.6);
  if (c < cap && all < cap + 1 && G.hunt?.ph !== 'quiet' && G.hunt?.ph !== 'attack') {
   const k = mov ? 1 + (n > 1 && rnd() < 0.5 ? 1 : 0) : 1,
    side = rnd() < 0.5 ? -1 : 1,
    ahead = mov && rnd() < 0.62;
   for (let i = 0; i < k && c + i < cap; i++)
    for (let q = 0; q < 6; q++) {
     const e = (ahead ? 46 + rnd() * 18 : -(20 + rnd() * 9)) * dir,
      zs = s + e;
     if (zs < START + 4 || zs > END - 14) break;
     const x = roadX(zs) + (ahead ? side * (7 + rnd() * 7) : (rnd() - 0.5) * 9) + i * 1.3,
      z = -zs - i * 1.1;
     if (!clear(x, z, 0.4)) continue;
     if (L.some(p => hypot(p.x - x, p.z - z) < 15)) continue;
     const man = spawnRaider && (G.stage === 0 || G.stage === 3) && rf < 2 && rnd() < 0.34;
     if (man) {
      const r = spawnRaider(x, z, {s: 'hunt'});
      if (r) {
       r.ch = true;
       rf++;
      }
     } else {
      const t = G.stage === 1 ? pick(['runner', 'runner', 'stray', 'roofer']) : pick(['runner', 'runner', 'runner', 'stray']),
       m = spawn(t, x, z, 0, 'hunt', {gt: 12, goal: {x: TR.p.x + TR.v.x * 2, z: TR.p.z + TR.v.z * 2}});
      m.ch = true;
      m.Y = {...TY[t], v: SPRINT[t] || TY[t].v};
     }
     break;
    }
  }
 }
 // the big ones, one at a time, standing in one lane with the other lane free
 if (mov && dir > 0) {
  CH.far += v * d;
  if (CH.far > CH.big && !big && !raid && !down && !RA.deal) {
   const zs = s + 74;
   if (CH.big && v > 5 && !NOBIG.some(q => zs > q[0] && zs < q[1])) {
    const x = roadX(zs) + (rnd() < 0.5 ? -1 : 1) * 1.7;
    if (clear(x, -zs, 0.8)) {
     const t = G.stage === 0 ? 'brute' : pick(['hauler', 'brute']),
      m = spawn(t, x, -zs, PI, 'idle', {wait: 0});
     m.blk = true;
     m.Y = {...TY[t], v: TY[t].v * 0.45};
     CH.far = 0;
     CH.big = (230 + rnd() * 150) * G.mod.big;
     if (CH.told++ < 2) say('Something huge is on the road. Steer round it', 4);
    }
   } else if (!CH.big) {
    CH.big = ((G.stage ? 170 : 270) + rnd() * 90) * G.mod.big;
   }
  }
 }
}
export function resetChase() {
 CH.t = 9;
 CH.big = 0;
 CH.far = 0;
 CH.told = 0;
 CH.hits = 0;
 CH.still = 0;
 G.jx = G.jv = 0;
}
