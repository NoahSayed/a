// The two cab doors as real things on hinges. TR.door[i]: 1 a hand pushes it open, 0 a hand pulls it shut, null nobody holds it.
// Let go, it swings: braking throws it open, the wind presses it shut, a slope pulls it, and what it hits at speed can take it off.
import {G, sin, cos, abs, min, max, sign, clamp, hypot, floor, rnd} from './core.js';
// Works for the truck and for every car: T.dk says where the hinge is, T.own is the car itself.
const DK = {L: 1.32, X: 1.07, Y: 1.2, Z: -1.08},
 OPEN = 1.24;
export const NAME = ['doorL', 'doorR'];
const mem = TR => (TR.hinges ??= [0, 1].map(() => ({v: 0, latch: true, hit: 0, bump: 0})));
export const DOOR = {OPEN, /** set by main: a door meets somebody */ body() {}, /** the door makes a noise: name, how hard */ snd() {}};
export function resetDoors(TR) {
 TR.lock = [false, false];
 for (let i = 0; i < 2; i++) {
  TR.door[i] = 0;
  TR.doorA[i] = 0;
  Object.assign(mem(TR)[i], {v: 0, latch: true, hit: 0, bump: 0});
 }
}
export const ajar = (TR, i) => (TR.parts[NAME[i]] <= 0 ? 1 : clamp(TR.doorA[i] / 0.5, 0, 1));
/** can somebody outside reach in here: no door, an open door, or one that is nearly beaten in */
export const wayIn = (TR, i) => TR.parts[NAME[i]] <= 0 || TR.doorA[i] > 0.35 || TR.parts[NAME[i]] < 30;
/** somebody outside pulls the handle. False: it is locked */
export function pull(TR, i) {
 if (TR.parts[NAME[i]] <= 0) return true;
 if (TR.lock[i]) {
  DOOR.snd('rattle', 1, TR);
  return false;
 }
 fling(TR, i);
 return true;
}
/** thrown open and let go */
export function fling(TR, i, t = 0.5) {
 if (TR.parts[NAME[i]] <= 0) return;
 TR.door[i] = 1;
 mem(TR)[i].t = t;
}
/** opened by somebody and left behind: it shuts again after t seconds if the car stands still */
export function pass(TR, i, inside) {
 if (TR.parts[NAME[i]] <= 0) return;
 const o = mem(TR)[i];
 if (inside) {
  TR.doorA[i] = max(TR.doorA[i], 1.05);
  o.latch = false;
  o.v = 0;
  TR.door[i] = 0;
  TR.lock[i] = false;
 } else {
  TR.door[i] = 1;
  o.t = 0;
  o.back = 0.75;
 }
}
const at = (TR, side, a, l, o) => {
 const k = TR.dk || DK;
 return TR.toWorld(o.set(side * (k.X + sin(a) * l), k.Y, k.Z + cos(a) * l), o);
};
export function stepDoors(TR, d, solid, quiet, v1, gl) {
 const v = TR.v,
  sp = TR.spd,
  h = d / 2,
  D = mem(TR),
  LEN = (TR.dk || DK).L,
  C = 1.5 / LEN;
 gl.set(0, -9.8, 0).applyQuaternion(TR.qi);
 for (let i = 0; i < 2; i++) {
  const o = D[i],
   side = i ? 1 : -1,
   k = NAME[i],
   hp = TR.parts[k];
  o.hit -= d;
  o.bump -= d;
  if (o.back > 0 && (o.back -= d) <= 0) TR.door[i] = abs(sp) > 2.5 ? null : 0;
  if (hp <= 0) {
   TR.doorA[i] = 1;
   TR.lock[i] = false;
   continue;
  }
  const w = TR.door[i];
  if (w === 1 && o.latch) {
   o.latch = false;
   TR.lock[i] = false;
   o.v = 1.5;
   DOOR.snd('open', 1, TR);
  }
  if (o.latch) {
   TR.doorA[i] = 0;
   o.v = 0;
   /* a bent door jumps open on a hard knock */ if (hp < 30 && !TR.lock[i] && !quiet && hypot(TR.acc.x, TR.acc.y, TR.acc.z) > 13 && w !== 1) {
    o.latch = false;
    TR.door[i] = null;
    o.v = 1;
    DOOR.snd('open', 0.6, TR);
   } else continue;
  }
  let a = TR.doorA[i];
  for (let n = 0; n < 2; n++) {
   let f = ((-TR.acc.x + gl.x) * side * cos(a) + (TR.acc.z - gl.z) * sin(a)) * C - abs(sp) * sp * 0.05 * (0.25 + sin(a)) - o.v * 1.1;
   if (w === 1 || w === 0) f += clamp(((w ? OPEN : -0.1) - a) * 70, -34, 34) - o.v * 9;
   o.v += f * h;
   const s = sign(o.v);
   o.v -= s * min(abs(o.v), 0.5 * h);
   a += o.v * h;
   if (a <= 0) {
    a = 0;
    if (o.v < -1.3 || w === 0) {
     DOOR.snd('shut', clamp(-o.v / 4, 0.35, 1.4), TR);
     o.latch = true;
     TR.door[i] = 0;
     o.v = 0;
     break;
    }
    if (o.v < 0) o.v *= -0.15;
   }
   if (a >= OPEN) {
    a = OPEN;
    if (o.v > 4.2 && !quiet) {
     TR.hurt(k, (o.v - 3) * 9);
     DOOR.snd('stop', min(1.3, o.v / 6), TR);
    }
    o.v = o.v > 0 ? -o.v * 0.2 : o.v;
   }
  }
  TR.doorA[i] = a;
  if (w === 1 && o.t > 0 && (o.t -= d) <= 0) TR.door[i] = null;
  if (quiet || a < 0.18 || o.latch) continue;
  // what it sweeps against: posts, trees, walls, cars and people
  const vv = hypot(v.x, v.z);
  for (const l of [LEN * 0.97, LEN * 0.6]) {
   at(TR, side, a, l, v1);
   let r = null;
   for (const c of solid)
    if (c.box ? v1.x > c.x0 - 0.05 && v1.x < c.x1 + 0.05 && v1.z > c.z0 - 0.05 && v1.z < c.z1 + 0.05 : hypot(c.x - v1.x, c.z - v1.z) < c.r + 0.06) {
     r = c;
     break;
    }
   let vv = hypot(v.x, v.z);
   if (!r)
    for (const c of G.CR || []) {
     if (c === TR.own) continue;
     const x = v1.x - c.p.x,
      z = v1.z - c.p.z,
      e = cos(c.yaw),
      g = sin(c.yaw);
     if (abs(x * e - z * g) < 1.02 && abs(x * g + z * e) < 2.3) {
      r = c;
      vv = hypot(v.x - c.v.x, v.z - c.v.z) + 0.8;
      break;
     }
    }
   if (r && o.hit <= 0) {
    o.hit = 0.12;
    const back = sp > 0 ? -1 : 1;
    if (vv > 1) {
     o.v = back * clamp(vv * 1.1, 1.5, 9);
     TR.hurt(k, max(0, vv - 1.4) * 14);
     DOOR.snd('hit', min(1.4, vv / 7), TR);
    } else o.v = -sign(o.v || 1) * 0.6;
    break;
   }
  }
  if (o.bump <= 0 && (vv > 2.5 || abs(o.v) > 2.4))
   for (const l of G.M.concat(G.RA || [])) {
    if (l.on || l.car || ['off', 'dead', 'grab', 'drag', 'board'].includes(l.s)) continue;
    at(TR, side, a, LEN * 0.8, v1);
    if (hypot(l.x - v1.x, l.z - v1.z) < 0.62) {
     o.bump = 0.7;
     const s = max(vv, abs(o.v) * 1.1),
      q = vv > 2.5 ? [v.x, v.z] : [l.x - TR.p.x, l.z - TR.p.z].map((e, _, b) => (e / hypot(...b)) * s * 0.8);
     DOOR.body(l, q[0], q[1], s);
     TR.hurt(k, s * 2.4);
     DOOR.snd('hit', min(1.2, s / 7), TR);
     o.v -= sign(sp || o.v) * 2;
     break;
    }
   }
 }
}
