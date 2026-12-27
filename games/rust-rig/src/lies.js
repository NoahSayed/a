// What is not there: scares nobody can shoot, and what a bitten player sees. Only that player's own screen lies, the others show the truth.
// The figures (p.wrong, p.phan) are on the layer of one player's camera. Real infected make the controller pulse, lies never do.
import {V, G, sin, cos, min, max, abs, hypot, PI, wrap, rnd, pick} from './core.js';
import {los, inside, LAMPS} from './world.js';
import {INTER} from './places.js';
import {TR, SEATS} from './truck.js';
import {S} from './sound.js';
import {rumble} from './input.js';
import {P, ID4, live, startGrab} from './players.js';
import {M, spawn} from './monsters.js';
const v = new V.Vector3();
// not bitten: only real things. Bitten: anything goes, and more often as it spreads
/** p has been calm for a while: one scare that fits where they are and what they have */
export function scare(p) {
 const a = [],
  foot = p.mode === 'foot',
  out = foot && !inside(p.x, p.z);
 if (out && M.some(q => realNear(p, q))) a.push('behind');
 if (p.bite) {
  if (out) a.push('behind', 'rustle');
  if (p.mode === 'seat' && p.seat < 2) a.push('knock', 'face', 'face', 'meter');
  a.push('whisper', 'phantom', 'phantom', 'friend');
 }
 if (out && !M.some(q => realNear(p, q)) && abs(TR.spd) < 1) a.push('dash');
 const B = foot && inside(p.x, p.z);
 if (B && INTER.some(o => o.k === 'door' && o.isOpen && hypot(o.x - p.x, o.z - p.z) > 2.2 && hypot(o.x - p.x, o.z - p.z) < 9)) a.push('slam', 'slam');
 if (!a.length) {
  p.calm = 6;
  return;
 }
 const k = pick(a);
 // a door slams somewhere in the house and the lamps stutter
 if (k === 'slam') {
  for (const o of INTER) {
   const e = hypot(o.x - p.x, o.z - p.z);
   if (o.k !== 'door' || !o.isOpen || e < 2.2 || e > 9 || P.some(q => q.on && hypot(q.x - o.x, q.z - o.z) < 1.3)) continue;
   o.isOpen = false;
   o.slam = 1;
   if (o.c) o.c.off = false;
   S.thud(o.x, o.z, 1.7);
   S.metal(o.x, o.z, 0.5);
   S.noise(0.3, 300, 0.8, 0, 'lowpass', 80);
   break;
  }
  const near = LAMPS.filter(l => l.on !== false && hypot(l.x - p.x, l.z - p.z) < 11),
   old = near.map(l => l.flick);
  for (const l of near) l.flick = 0.12;
  setTimeout(() => near.forEach((l, i) => (l.flick = old[i])), 2600);
  p.lampF = 1.1;
  p.sc = max(p.sc, 0.5);
  rumble(p, 180, 0.8);
 }
 // one of them crosses in front of the light, close enough to see, far enough to doubt it
 else if (k === 'dash') {
  for (let i = 0; i < 8; i++) {
   const e = 12 + rnd() * 5,
    w = rnd() < 0.5 ? -1 : 1,
    X = (r, q) => [p.x - sin(p.wyaw) * r + cos(p.wyaw) * q, p.z - cos(p.wyaw) * r - sin(p.wyaw) * q],
    [x, z] = X(e, w * (8 + rnd() * 2)),
    [gx, gz] = X(e + rnd() * 4 - 1, -w * 13);
   if (inside(x, z) || inside(gx, gz) || !los(x, z, gx, gz) || !los(p.x, p.z, ...X(e, 0)) || live().some(q => q !== p && hypot(q.x - x, q.z - z) < 9)) continue;
   const m = spawn('runner', x, z, 0, 'dash', {goal: {x: gx, z: gz}, dt: 3.4});
   S.step(x, z, 'dirt', 2.2);
   S.gurgle(x, z);
   p.calm = 30 + rnd() * 30;
   return void m;
  }
  p.calm = 8;
  return;
 } else if (k === 'whisper') {
  S.whisper(rnd() < 0.5 ? -0.9 : 0.9);
 } else if (k === 'rustle') {
  const r = rnd() * 6.28;
  S.step(p.x + cos(r) * 7, p.z + sin(r) * 7, 'dirt', 2.4);
  setTimeout(() => S.step(p.x + cos(r) * 5, p.z + sin(r) * 5, 'dirt', 2.4), 380);
 } else if (k === 'knock') {
  [0, 300, 600].forEach(q =>
   setTimeout(() => {
    S.metal(TR.p.x + 1, TR.p.z, 0.9);
    rumble(p, 80, 0.5);
   }, q)
  );
 } else if (k === 'meter') p.fake = 2.2;
 else if (k === 'phantom') {
  const r = p.wyaw + (rnd() - 0.5) * 0.8,
   e = 9 + rnd() * 6,
   x = p.head.x - sin(r) * e,
   z = p.head.z - cos(r) * e;
  if (los(p.x, p.z, x, z)) {
   p.gx = x;
   p.gz = z;
   p.pg = 3.2;
   p.face1 = false;
   p.pr0 = rnd() < 0.6;
   if (p.pr0) S.scream(x, z, 1.1);
  }
 } else if (k === 'friend') p.wr = 5;
 else if (k === 'face') p.wf = 1.6;
 else if (k === 'behind') {
  p.beh = 7;
  if (p.bite) S.whisper(0);
  S.step(p.x + sin(p.yaw) * 2, p.z + cos(p.yaw) * 2, 'dirt', 2.6);
 }
 p.calm = (18 + rnd() * 22) * (p.bite ? 1.15 - 0.6 * p.bite : 1.5);
}
const realNear = (p, q) => q.b && (q.s === 'hunt' || q.s === 'stalk') && q.t !== 'brute' && hypot(q.x - p.x, q.z - p.z) < 30;
/** once per frame for every player: what only this player's screen shows. p.wr: a friend looks wrong, p.wf: a face in the cab, p.beh: turn round and it is there, p.fake: the meter lies */
export function stepLies(p, d) {
 if (p.wr > 0) {
  p.wr -= d;
  const o = P.find(q => q !== p && q.on && (q.mode === 'foot' || q.mode === 'seat'));
  if (o && p.wr > 0) {
   for (let i = 0; i < 17; i++) p.wrong.p[i].copy(o.body.p[i]);
   p.wrong.flush();
   p.wrong.show(true);
   p.cam.layers.disable(5 + o.i);
   p.hid = o.i;
  } else p.wr = 0;
  if (p.wr <= 0) {
   p.wrong.show(false);
   if (p.hid !== undefined) p.cam.layers.enable(5 + p.hid);
  }
 }
 // someone sits beside you, or looks in through the windscreen
 else if (p.wf > 0) {
  p.wf -= d;
  if (p.mode !== 'seat' || p.seat > 1) {
   p.wf = 0;
  } else {
   const o = p.seat ? 0 : 1,
    emp = !P.some(q => q.on && q.seat === o);
   if (emp) p.wrong.anim({x: SEATS[o].x, y: SEATS[o].y - 0.1, z: SEATS[o].z, yaw: 0, sit: true, headYaw: p.seat ? -1.5 : 1.5, jaw: 0.2, mat: TR.g.matrixWorld});
   else {
    TR.toWorld(v.set(0, 0.75, -2.2), v);
    p.wrong.anim({x: v.x, y: v.y, z: v.z, yaw: TR.yaw + PI, crawl: true, jaw: 0.8, mat: ID4});
   }
   p.wrong.show(p.wf > 0);
   if (!p.wfs) {
    p.wfs = true;
    S.whisper(p.seat ? -0.8 : 0.8);
   }
  }
  if (p.wf <= 0) {
   p.wrong.show(false);
   p.wfs = false;
  }
 }
 // turn round and it is there
 if (p.beh > 0) {
  p.beh -= d;
  if (p.mode !== 'foot' || p.gr) p.beh = 0;
  else {
   p.by0 ??= p.wyaw;
   if (abs(wrap(p.wyaw - p.by0)) > 1.25) {
    const m = M.find(q => realNear(p, q));
    p.beh = 0;
    if (!m && !p.bite) {
    } else if ((p.bite && rnd() < 0.5) || !m) {
     p.pg = 0.8;
     p.face1 = true;
     p.gx = p.x - sin(p.wyaw) * 1.1;
     p.gz = p.z - cos(p.wyaw) * 1.1;
     p.pr0 = false;
     p.sc = 1;
     S.jump(1.1);
     rumble(p, 300, 1);
    } else {
     m.x = p.x - sin(p.wyaw) * 0.9;
     m.z = p.z - cos(p.wyaw) * 0.9;
     m.b.show(true);
     startGrab(p, m, m.t === 'watcher' ? (rnd() < 0.5 ? 'still' : 'match') : m.t === 'crawler' ? 'wiggle' : 'match');
    }
   }
  }
  if (p.beh <= 0) p.by0 = undefined;
 }
 if (p.fake > 0) {
  p.fake -= d;
  p.geig = max(p.geig, 0.9 * min(1, p.fake));
 }
}
