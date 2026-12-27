// The truck: rigid body, tyres, damage, doors, winch, the fallen tree, and how it all looks.
// Model space: ground at y 0, nose towards -z. TR.p is the centre of mass, TR.g.position the model origin.
import {stepDoors, resetDoors} from './doors.js';
import {V, T, G, sin, cos, atan2, hypot, min, max, abs, PI, sqrt, exp, sign, clamp, lerp, ease, smooth, vn, rng, rnd} from './core.js';
import * as WD from './world.js';
import {ground, normal, surf, near, collide, ANCH, log, LOG_S, roadX, roadYaw} from './world.js';
import * as LK from './look.js';
import {glare} from './fx.js';
import {M, U, scene, spot, beam, puff, burst, DUST} from './look.js';
import {Coach, coachMat, glassMat, atlas, bake, dentGeo, dentable as mkDent, undentGeo, envLevel, DIRT} from './coach.js';
import {tyre, box, gears, steerLimit, steady, GRAV} from './drive.js';
import {truckBody, upgradeParts, smallParts, PANE} from './truckbody.js';
const S0 = WD.START ?? 0,
 S1 = WD.END ?? 1010; // how far the road runs
const v3 = (x = 0, y = 0, z = 0) => new V.Vector3(x, y, z),
 R = rng(77);
const COM = v3(0, 0.82, 0.5),
 IN = v3(9500, 10500, 2300),
 RAD = 0.56,
 SUS = 1,
 BRAKE = 24000,
 KEYS = ['fl', 'fr', 'rl', 'rr'];
const WH_ = [],
 FREE = SUS - RAD + (T.mass * GRAV) / 4 / T.spring; // free spring length, so the truck sits at y 0 when parked
export const PARTS = ['engine', 'fl', 'fr', 'rl', 'rr', 'doorL', 'doorR', 'lampL', 'lampR', 'bonnet', 'glass'];
export const TR = {
 g: new V.Group(),
 p: v3(),
 q: new V.Quaternion(),
 v: v3(),
 w: v3(),
 spd: 0,
 yaw: 0,
 gas: 0,
 steer: 0,
 hand: false,
 on: false,
 fuel: 30,
 batt: 100,
 lights: true,
 fire: 0,
 mudded: 0,
 parts: Object.fromEntries(PARTS.map(k => [k, 100])),
 door: [0, 0],
 doorA: [0, 0],
 search: {on: false, yaw: 0, pitch: -0.05},
 loose: [],
 gone: {},
 noB: false,
 stand: false,
 geiger: 0,
 x0: -1.3,
 x1: 1.3,
 z0: -3.62,
 z1: 5.45,
 acc: v3(),
 rpm: 0,
 gear: 1,
 load: 0,
 wh: WH_,
 crank: 0,
 heat: 0.1,
 slip: 0,
 surf: 'road',
 air: 0,
 asleep: false,
 flame: {x: 0, y: 0, z: 0, k: 0},
 tank: 100,
 up: {armor: 0, engine: 0, tyres: 0, chains: 0, tank: 0, rack: 0, ram: 0, spikes: 0, fire: 0, mount: 0, lights: 0, boost: 0, harp: 0, hub: 0, pipes: 0},
 boost: false,
 bot: 1,
 bOn: 0
};
// engines that can be found, carried and fitted. pull, top speed, petrol used, how loud, weight, note of the sound
export const ENG = {
 old: {n: 'the old engine', pull: 1, top: 1, fuel: 1, loud: 1, m: 0, hz: 1, d: 'tired but steady'},
 van: {n: 'the van engine', pull: 0.88, top: 0.97, fuel: 0.6, loud: 0.6, m: -60, hz: 1.25, d: 'weak and quiet, uses little petrol'},
 diesel: {n: 'the bus diesel', pull: 1.42, top: 0.86, fuel: 0.8, loud: 1.35, m: 130, hz: 0.72, d: 'slow but strong, pulls through mud and snow'},
 v8: {n: 'the V8', pull: 1.38, top: 1.2, fuel: 1.5, loud: 1.5, m: 40, hz: 1.1, d: 'fast, loud and thirsty'}
};
// three trucks on the same frame. pull, top, how hard hits land, petrol used, tank, extra weight, how easily it sinks in mud
export const RIG = {
 hauler: {n: 'the Hauler', d: 'steady at everything', pull: 1, top: 1, hurt: 1, fuel: 1, tank: 100, m: 0, mud: 1, ram: 1, col: null},
 runner: {
  n: 'the Sand Runner',
  d: 'light and quick, breaks easily, small tank',
  pull: 1.2,
  top: 1.16,
  hurt: 1.35,
  fuel: 0.85,
  tank: 80,
  m: -140,
  mud: 0.6,
  ram: 0.8,
  col: '#a4501a'
 },
 breaker: {
  n: 'the Breaker',
  d: 'slow, heavy and very tough',
  pull: 1.22,
  top: 0.88,
  hurt: 0.6,
  fuel: 1.25,
  tank: 140,
  m: 420,
  mud: 1.15,
  ram: 1.6,
  col: '#27466b'
 }
};
TR.rig = 'hauler';
TR.eng = 'old';
TR.look = {paint: 0, front: 0, back: 0};
export const MOUNT = {x: 0, y: 2.88, z: 1.62}; // where the gun sits when TR.up.mount is 1
// what sits in front of the bumper. self = how much of a hit the truck takes, brk = speed lost in things that break,
// man, car = how hard it hits, fling = how far things fly, m = weight, z = how far it reaches
export const FRONT = [
 {n: 'none', self: 1, brk: 1, man: 1, car: 1, fling: 1, m: 0, z: -3.62},
 {n: 'Ram bar', self: 0.5, brk: 0.5, man: 1, car: 1.8, fling: 1, m: 150, z: -3.98},
 {n: 'Spear rack', self: 0.65, brk: 0.75, man: 2, car: 1.4, fling: 0.7, m: 120, z: -4.2},
 {n: 'Road plough', self: 0.4, brk: 0.2, man: 0.85, car: 1.5, fling: 1.7, m: 290, z: -4.3},
 {n: 'Saw blades', self: 0.7, brk: 0.6, man: 1.5, car: 2.6, fling: 1, m: 180, z: -4.3},
 {n: 'Front cage', self: 0.2, brk: 0.85, man: 1, car: 1.2, fling: 1, m: 110, z: -3.86}
];
export const UPMAX = {
 armor: 2,
 engine: 2,
 tyres: 1,
 chains: 1,
 tank: 1,
 rack: 1,
 ram: 5,
 spikes: 1,
 fire: 1,
 mount: 3,
 lights: 1,
 boost: 1,
 harp: 1,
 hub: 1,
 pipes: 1
};
const UP = TR.up;
export const ev = {crash() {}, broke() {}, hitBreakable() {}, sound() {}};
const g = TR.g,
 P_ = TR.parts;
scene.add(g);
export const SEATS = [
 {x: -0.5, y: 1.2, z: 0.24, eye: [-0.5, 2.0, 0.03], out: [-1.95, -0.1], stand: false, side: -1},
 {x: 0.5, y: 1.2, z: 0.24, eye: [0.5, 2.0, 0.03], out: [1.95, -0.1], stand: false, side: 1},
 {x: -0.62, y: 2.4, z: 2.0, eye: [-0.62, 3.13, 1.93], out: [-1.95, 2.3], stand: true, side: -1},
 {x: 0.62, y: 2.4, z: 2.0, eye: [0.62, 3.13, 1.93], out: [1.95, 2.3], stand: true, side: 1}
];
const DRUM = v3(0, 0.8, -3.6),
 WH = [
  [-1, -2.3],
  [1, -2.3],
  [-1, 3.3],
  [1, 3.3]
 ].map(([x, z], i) => ({
  i,
  k: KEYS[i],
  x,
  z,
  L: FREE - 0.1,
  n: 0,
  sp: 0,
  a: 0,
  slip: 0,
  s: 'road',
  steer: 0,
  R: RAD,
  m: i < 2 ? 75 : 95,
  Fx: 0,
  Fy: 0,
  lock: false,
  spin: false
 }));
const GEAR = box({top: [5, 9, 14, T.top + 0.9], F: 18500, back: [6.4, 13000]}),
 SPLIT = [0.38, 0.62],
 LOAD = {m: 0, p: v3()}; // four gears, all wheels driven, more at the back
WH_.push(...WH);
export const W = {fuse: false, st: 'stow', by: null, end: v3(), anchor: null, len: 0, tension: 0, reeling: 0};
// ---- rigid body helpers ----
const qi = new V.Quaternion(),
 ex = v3(),
 ey = v3(),
 ez = v3(),
 org = v3(),
 t1 = v3(),
 t2 = v3(),
 t3 = v3(),
 t4 = v3(),
 nn = v3(),
 J = v3(),
 fw = v3(),
 sd = v3(),
 vc = v3(),
 ra = v3();
export const toWorld = (a, o) => o.copy(a).sub(COM).applyQuaternion(TR.q).add(TR.p);
export const toLocal = (a, o) => o.copy(a).sub(TR.p).applyQuaternion(qi.copy(TR.q).conjugate()).add(COM);
const wl = (x, y, z, o) => toWorld(o.set(x, y, z), o);
const basis = () => {
 ex.set(1, 0, 0).applyQuaternion(TR.q);
 ey.set(0, 1, 0).applyQuaternion(TR.q);
 ez.set(0, 0, 1).applyQuaternion(TR.q);
};
const iinv = a => {
 const x = a.dot(ex) / IN.x,
  y = a.dot(ey) / IN.y,
  z = a.dot(ez) / IN.z;
 return a.set(x * ex.x + y * ey.x + z * ez.x, x * ex.y + y * ey.y + z * ez.y, x * ex.z + y * ey.z + z * ez.z);
};
const imp = (r, j) => {
 TR.v.addScaledVector(j, 1 / T.mass);
 TR.w.add(iinv(t1.crossVectors(r, j)));
};
const velAt = (r, o) => o.crossVectors(TR.w, r).add(TR.v);
const effm = (r, n) => {
 t1.crossVectors(r, n);
 iinv(t1);
 t1.cross(r);
 return 1 / (1 / T.mass + t1.dot(n));
};
let SFMU = 0.9,
 time = 0,
 sleep = 0,
 steerA = 0,
 drv = 0,
 brk = 0,
 miss = 0,
 crankT = 0,
 lastGas = 0,
 tip = 0,
 acts = 0,
 mudIn = 0,
 grace = 0,
 quiet = false,
 squeal = 0;
const CHAIN = {ice: 2.1, snow: 1.45, mud: 1.12, road: 0.94};
const GRIP = {mud: 1.7, ice: 1.75, snow: 1.4, sand: 1.22, dirt: 1.18};
const wake = () => {
  TR.asleep = false;
  sleep = 0;
 },
 snd = (n, k = 1) => {
  if (!quiet) ev.sound(n, k);
 };
export function shove(at, x, y, z) {
 if (TR.ghost) {
  const c = TR.ghost,
   m = c.K.m;
  c.asleep = false;
  c.zz = 0;
  c.v.x += x / m;
  c.v.y += y / m;
  c.v.z += z / m;
  return;
 }
 wake();
 basis();
 imp(ra.copy(at).sub(TR.p), J.set(x, y, z));
}
// ---- damage ----
const lampX = [-0.68, 0.68];
const soft = (k, f = 1) => {
 const a = UP.armor;
 return k === 'engine' || k === 'bonnet' || k[0] === 'l' ? (f ? FRONT[UP.ram].self : 1) * (1 - 0.2 * a) : k === 'glass' ? 1 - 0.38 * a : 1 - 0.28 * a;
};
export function hurt(part, n, at) {
 if (TR.ghost) {
  if (n > 0) TR.ghost.hurt(n * 0.3, at);
  return;
 }
 if (n > 0 && part in P_ && !quiet) n *= soft(part) * RIG[TR.rig].hurt;
 if (!(n > 0) || P_[part] === undefined || P_[part] <= 0 || quiet) return;
 const was = P_[part];
 P_[part] = max(0, was - n);
 wake();
 if (part === 'engine' && was >= 12 && P_.engine < 12) {
  TR.fire = max(TR.fire, 0.25);
  snd('ignite');
 }
 if (part === 'glass' && [70, 40].some(k => was >= k && P_.glass < k)) snd('crack');
 if (P_[part] > 0) return;
 const i = KEYS.indexOf(part);
 if (i >= 0) wheelOff(i);
 else if (part === 'engine') {
  if (TR.on) snd('stall');
  TR.on = false;
  TR.fire = max(TR.fire, 0.4);
 } else if (part === 'glass') {
  snd('glass');
  for (let k = 0; k < 26; k++) {
   wl((rnd() - 0.5) * 1.8, 1.6 + rnd() * 0.8, -1.1, t2);
   puff(t2.x, t2.y, t2.z, {
    vx: TR.v.x + (rnd() - 0.5) * 3,
    vy: rnd() * 2,
    vz: TR.v.z + (rnd() - 0.5) * 3,
    s: 0.035,
    g: 0,
    l: 0.8,
    a: 0.9,
    r: 0.35,
    gn: 0.42,
    b: 0.45,
    gr: 9,
    dr: 0.3
   });
  }
 } else if (part[0] === 'l') {
  const s = part === 'lampL' ? 0 : 1;
  wl(lampX[s], 1.3, -3.2, t2);
  burst(10, t2.x, t2.y, t2.z, 2.5, {glow: 4, r: 1, gn: 0.7, b: 0.3, s: 0.03, g: 0, l: 0.5, gr: 6});
  snd('glass', 0.5);
 } else throwOff(part);
 ev.broke(part);
}
export function fix(part, to = 100) {
 if (P_[part] === undefined) return;
 const i = KEYS.indexOf(part),
  was = P_[part];
 if (i >= 0 && was <= 0) {
  let k = TR.loose.findIndex(l => l.fit);
  if (k < 0) k = TR.loose.findIndex(l => l.by != null);
  if (k < 0) k = TR.loose.findIndex(l => l.i === i);
  if (k < 0 && TR.loose.length) k = 0;
  if (k >= 0) {
   TR.loose[k].g.visible = false;
   TR.loose.splice(k, 1);
  }
  wheels[i].g.visible = true;
  TR.v.y += 0.6;
 }
 delete TR.gone[part];
 if (deb[part]) deb[part].on = deb[part].g.visible = false;
 P_[part] = max(was, to);
 if (part === 'engine') TR.fire = 0;
 if (part === 'bonnet' || part[0] === 'd') {
  undent(part);
  if (part[0] === 'd') {
   const i = part === 'doorL' ? 0 : 1;
   TR.door[i] = 0;
   if (was <= 0) TR.doorA[i] = OPENED;
  }
 }
 wake();
 snd('fixed');
}
const zone = (p, n) => {
 // where on the truck (model space) and how hard decides what breaks
 const s = p.x < 0,
  k = n - 2.2;
 if (k <= 0) return;
 if (p.z < -2.7) {
  hurt('engine', k * 3.6 * (P_.bonnet > 0 ? 1 : 1.4));
  hurt('bonnet', k * 5.5);
  hurt('glass', k * 3);
  if (p.x < 0.3) hurt('lampL', k * 11);
  if (p.x > -0.3) hurt('lampR', k * 11);
 }
 for (const w of WH) if (abs(p.z - w.z) < 0.85 && ((p.x < -0.55 && w.x < 0) || (p.x > 0.55 && w.x > 0))) hurt(w.k, k * (abs(p.x) > 1.1 ? 6 : 4));
 if (p.z > -1.45 && p.z < 1.4 && abs(p.x) > 0.8) {
  const d = s ? 0 : 1;
  hurt(s ? 'doorL' : 'doorR', k * (TR.doorA[d] > 0.3 ? 22 : 9));
  hurt('glass', k * 4);
 }
};
const impact = (sp, at) => {
 if (sp < 2.2 || quiet) return;
 toLocal(at, t4);
 zone(t4.clone(), sp);
 dent(at, clamp(sp * 0.021, 0.03, 0.34));
 ev.crash(sp, at);
 snd('crash', sp);
 burst(min(26, (sp * 2) | 0), at.x, at.y, at.z, 3 + sp * 0.3, {
  glow: 4,
  r: 1,
  gn: 0.55,
  b: 0.15,
  s: 0.03,
  g: 0,
  l: 0.6,
  gr: 7,
  ix: TR.v.x * 0.5,
  iz: TR.v.z * 0.5
 });
 burst(5, at.x, at.y, at.z, 1.5, {s: 0.5, a: 0.25, l: 1});
};
// ---- wheels and panels that come off ----
const deb = {};
function wheelOff(i) {
 const w = WH[i];
 wl(w.x * 1.25, 0.55, w.z, t2);
 const l = {
  i,
  p: t2.clone(),
  g: looseG.find(q => !q.visible) || looseG[0],
  by: null,
  vx: TR.v.x * 1.08 + ex.x * w.x * 1.6,
  vy: 2.2,
  vz: TR.v.z * 1.08 + ex.z * w.x * 1.6,
  h: TR.yaw,
  a: 0,
  lay: 0
 };
 l.g.visible = true;
 TR.loose.push(l);
 wheels[i].g.visible = false;
 w.n = 0;
 snd('wheelOff');
 burst(18, t2.x, t2.y, t2.z, 4, {glow: 5, r: 1, gn: 0.6, b: 0.2, s: 0.035, g: 0, l: 0.7, gr: 7});
}
const collO = {x: 0, z: 0};
function stepLoose(d) {
 for (const l of TR.loose) {
  if (l.by == null) {
   const sp = hypot(l.vx, l.vz),
    gy = ground(l.p.x, l.p.z),
    rest = lerp(RAD, 0.18, l.lay);
   l.vy -= GRAV * d;
   l.p.x += l.vx * d;
   l.p.z += l.vz * d;
   l.p.y += l.vy * d;
   if (sp > 0.05) {
    l.h = atan2(-l.vx, -l.vz);
    l.a -= (sp / RAD) * d;
   }
   if (l.p.y < gy + rest) {
    l.p.y = gy + rest;
    l.vy = l.vy < -1.5 ? -l.vy * 0.42 : 0;
    normal(l.p.x, l.p.z, nn);
    l.vx += nn.x * 7 * d * (1 - l.lay);
    l.vz += nn.z * 7 * d * (1 - l.lay);
    const k = ease(0.32 + l.lay * 5, d);
    l.vx -= l.vx * k;
    l.vz -= l.vz * k;
   }
   if (sp > 0.3) {
    collO.x = l.p.x;
    collO.z = l.p.z;
    if (collide(collO, 0.45)) {
     const nx = collO.x - l.p.x,
      nz = collO.z - l.p.z,
      q = hypot(nx, nz) || 1,
      vn_ = (l.vx * nx + l.vz * nz) / q;
     if (vn_ < 0) {
      l.vx -= (1.5 * vn_ * nx) / q;
      l.vz -= (1.5 * vn_ * nz) / q;
     }
     l.p.x = collO.x;
     l.p.z = collO.z;
    }
   }
   if (sp < 1.5) l.lay = min(1, l.lay + d * (l.lay + 0.25) * 2.4);
  }
  l.g.position.copy(l.p);
  l.g.rotation.set(0, l.h, ((l.lay * PI) / 2) * 0.97, 'YXZ');
  l.g.children[0].rotation.x = l.a;
 }
}
function throwOff(part) {
 const b = deb[part],
  src = b.src;
 src.updateWorldMatrix(true, false);
 src.matrixWorld.decompose(b.g.position, b.g.quaternion, b.g.scale);
 const s = part === 'doorL' ? -1 : part === 'doorR' ? 1 : 0;
 b.on = b.g.visible = true;
 b.v
  .copy(TR.v)
  .multiplyScalar(s ? 0.7 : 0.55)
  .addScaledVector(ex, s * 3 + (rnd() - 0.5))
  .addScaledVector(ey, s ? 2 : 5.5);
 b.w.set((rnd() - 0.5) * 3 + (s ? 0 : 5), (rnd() - 0.5) * 5, (rnd() - 0.5) * 3 + s * 2);
 snd('tear');
}
const qa = new V.Quaternion(),
 qb = new V.Quaternion();
function stepDebris(d) {
 for (const k in deb) {
  const b = deb[k];
  if (!b.on || (b.v.lengthSq() < 1e-5 && b.still)) continue;
  b.v.y -= GRAV * d;
  const o = b.g.position;
  o.addScaledVector(b.v, d);
  const a = b.w.length() * d;
  if (a > 1e-5) b.g.quaternion.premultiply(qa.setFromAxisAngle(t1.copy(b.w).normalize(), a));
  t2.copy(b.c).applyQuaternion(b.g.quaternion).add(o);
  const gy = ground(t2.x, t2.z);
  if (t2.y < gy + 0.12) {
   o.y += gy + 0.12 - t2.y;
   if (b.v.y < -2) snd('clank', 0.6);
   b.v.y = b.v.y < -1 ? -b.v.y * 0.28 : 0;
   const e = ease(5, d);
   b.v.x -= b.v.x * e;
   b.v.z -= b.v.z * e;
   b.w.multiplyScalar(1 - ease(7, d));
   normal(t2.x, t2.z, nn);
   t3.copy(b.n).applyQuaternion(b.g.quaternion);
   if (t3.dot(nn) < 0) t3.negate();
   qa.setFromUnitVectors(t3, nn);
   t4.copy(t2);
   qb.identity().slerp(qa, ease(6, d));
   b.g.quaternion.premultiply(qb);
   t2.copy(b.c).applyQuaternion(b.g.quaternion);
   o.copy(t4).sub(t2);
   b.still = hypot(b.v.x, b.v.z) < 0.05 && t3.dot(nn) > 0.995;
   if (b.still) b.v.set(0, 0, 0);
  } else b.still = false;
 }
}
// ---- dents: push the vertices of the panels in ----
const inv = new V.Matrix4();
export function dent(at, depth) {
 if (quiet || TR.ghost) return;
 depth *= 1 - 0.25 * UP.armor;
 toLocal(at, t4);
 const px = t4.x,
  py = clamp(t4.y, 0.5, 2.5),
  pz = t4.z;
 for (const m of dentable) {
  if (m.k && P_[m.k] <= 0) continue;
  t2.set(px, py, pz);
  t3.set(px * (pz < -2.4 || pz > 4.9 ? 0.75 : 0.1), 1.15, clamp(pz, -1.7, 4.2));
  if (m.grp) {
   m.grp.updateMatrix();
   inv.copy(m.grp.matrix).invert();
   t2.applyMatrix4(inv);
   t3.applyMatrix4(inv);
  }
  dentGeo(m, t2, t3, depth);
 }
}
// ---- collisions in the plane ----
const con = {nx: 0, nz: 0, pen: 0, x: 0, z: 0};
let cy = 1,
 sy = 0,
 ox = 0,
 oz = 0;
const frame = () => {
 fw.set(0, 0, -1).applyQuaternion(TR.q);
 TR.yaw = atan2(-fw.x, -fw.z);
 cy = cos(TR.yaw);
 sy = sin(TR.yaw);
 t1.copy(COM).applyQuaternion(TR.q);
 ox = TR.p.x - t1.x;
 oz = TR.p.z - t1.z;
};
const flatL = (x, z, o) => {
  const dx = x - ox,
   dz = z - oz;
  o.x = dx * cy - dz * sy;
  o.z = dx * sy + dz * cy;
  return o;
 },
 fl = {x: 0, z: 0};
const flatW = (lx, lz) => {
 con.x = ox + lx * cy + lz * sy;
 con.z = oz - lx * sy + lz * cy;
};
// truck footprint against a circle; the normal points at the truck
function hitCirc(x, z, r) {
 flatL(x, z, fl);
 const qx = clamp(fl.x, TR.x0, TR.x1),
  qz = clamp(fl.z, TR.z0, TR.z1);
 let dx = qx - fl.x,
  dz = qz - fl.z,
  l = hypot(dx, dz);
 if (l >= r) return false;
 let px = qx,
  pz = qz;
 if (l < 1e-5) {
  const e = [fl.x - TR.x0, TR.x1 - fl.x, fl.z - TR.z0, TR.z1 - fl.z],
   m = e.indexOf(min(...e));
  dx = m === 0 ? 1 : m === 1 ? -1 : 0;
  dz = m === 2 ? 1 : m === 3 ? -1 : 0;
  con.pen = r + e[m];
  px = m === 0 ? TR.x0 : m === 1 ? TR.x1 : fl.x;
  pz = m === 2 ? TR.z0 : m === 3 ? TR.z1 : fl.z;
 } else {
  dx /= l;
  dz /= l;
  con.pen = r - l;
 }
 con.nx = dx * cy + dz * sy;
 con.nz = -dx * sy + dz * cy;
 flatW(px, pz);
 return true;
}
const CX = new Float64Array(4),
 CZ = new Float64Array(4);
function hitBox(b) {
 let best = 1e9,
  bx = 0,
  bz = 0;
 const mx = (TR.x0 + TR.x1) / 2,
  mz = (TR.z0 + TR.z1) / 2,
  hx = (TR.x1 - TR.x0) / 2,
  hz = (TR.z1 - TR.z0) / 2,
  ccx = ox + mx * cy + mz * sy,
  ccz = oz - mx * sy + mz * cy,
  hw = (b.x1 - b.x0) / 2,
  hd = (b.z1 - b.z0) / 2,
  ux = (b.x0 + b.x1) / 2,
  uz = (b.z0 + b.z1) / 2;
 for (let a = 0; a < 4; a++) {
  const nx = a === 0 ? 1 : a === 1 ? 0 : a === 2 ? cy : sy,
   nz = a === 0 ? 0 : a === 1 ? 1 : a === 2 ? -sy : cy,
   d = (ccx - ux) * nx + (ccz - uz) * nz,
   e = hw * abs(nx) + hd * abs(nz) + hx * abs(nx * cy - nz * sy) + hz * abs(nx * sy + nz * cy) - abs(d);
  if (e <= 0) return false;
  if (e < best) {
   best = e;
   const s = d < 0 ? -1 : 1;
   bx = nx * s;
   bz = nz * s;
  }
 }
 let n = 0,
  sx = 0,
  sz = 0;
 for (let i = 0; i < 4; i++) {
  flatW(i & 1 ? TR.x1 : TR.x0, i & 2 ? TR.z1 : TR.z0);
  CX[i] = con.x;
  CZ[i] = con.z;
  if (con.x > b.x0 - 0.02 && con.x < b.x1 + 0.02 && con.z > b.z0 - 0.02 && con.z < b.z1 + 0.02) {
   n++;
   sx += con.x;
   sz += con.z;
  }
 }
 for (let i = 0; i < 4; i++) {
  const x = i & 1 ? b.x1 : b.x0,
   z = i & 2 ? b.z1 : b.z0;
  flatL(x, z, fl);
  if (fl.x > TR.x0 - 0.02 && fl.x < TR.x1 + 0.02 && fl.z > TR.z0 - 0.02 && fl.z < TR.z1 + 0.02) {
   n++;
   sx += x;
   sz += z;
  }
 }
 if (!n) {
  let m = 1e9;
  for (let i = 0; i < 4; i++) {
   const q = CX[i] * bx + CZ[i] * bz;
   if (q < m) {
    m = q;
    sx = CX[i];
    sz = CZ[i];
   }
  }
  n = 1;
 }
 con.nx = bx;
 con.nz = bz;
 con.pen = best;
 con.x = sx / n;
 con.z = sz / n;
 return true;
}
const wpt = v3();
function resolve(other) {
 const rx = con.x - TR.p.x,
  rz = con.z - TR.p.z,
  {nx, nz} = con;
 let vx = TR.v.x + TR.w.y * rz,
  vz = TR.v.z - TR.w.y * rx,
  k = 1 / T.mass + (rz * nx - rx * nz) ** 2 / IN.y,
  lx = 0,
  lz = 0;
 const B = other === true ? log : other,
  Bm = B?.m || LM,
  Bi = B?.I || LI,
  wr = B && B !== log;
 if (other) {
  lx = con.x - B.x;
  lz = con.z - B.z;
  vx -= B.vx + B.w * lz;
  vz -= B.vz - B.w * lx;
  k += 1 / Bm + (lz * nx - lx * nz) ** 2 / Bi;
 }
 const vn_ = vx * nx + vz * nz;
 if (vn_ < 0) {
  const j = (-vn_ * (other ? 1 : 1.12)) / k,
   tx = -nz,
   tz = nx,
   vt = vx * tx + vz * tz,
   jt = -clamp((vt * 0.6) / k, -0.3 * j, 0.3 * j);
  J.set(nx * j + tx * jt, 0, nz * j + tz * jt);
  if (other) {
   B.vx -= J.x / Bm;
   B.vz -= J.z / Bm;
   B.w -= (lz * J.x - lx * J.z) / Bi;
   /* a plough throws it to the side it is already on */ if (wr && UP.ram === 3 && -vn_ > 2) {
    const e = lx * cy - lz * sy < 0 ? 1 : -1,
     q = min(4, -vn_ * 0.35) * e;
    B.vx += cy * q;
    B.vz -= sy * q;
   }
  }
  imp(ra.set(rx, -0.22, rz), J);
  if (-vn_ * (wr ? 0.5 : 1) > 2.2) impact(-vn_ * (wr ? 0.5 : 1), wpt.set(con.x, ground(con.x, con.z) + (rnd() * 0.3 + 0.85), con.z).clone());
  else if (-vn_ > 0.7) snd('bump', -vn_);
 }
 const s = max(0, con.pen - 0.008) * 0.5;
 TR.p.x += nx * s;
 TR.p.z += nz * s;
 return vn_;
}
const solid = [],
 LOSS = {tree: 0.09, sign: 0.015, crate: 0.03, barrel: 0.045, boom: 0.05, fence: 0.025, fuel: 0.13, pane: 0.01};
const qI = new V.Quaternion(),
 OPENED = 1.1;
const gather = c => {
 if (!c.log) solid.push(c);
};
/** a truck that leans swings its cab sideways: trees are met at the height of the roof too */
const lean = new V.Vector3(),
 leanCirc = c => {
  if (!c.tall || lean.x * lean.x + lean.z * lean.z < 0.008 || hypot(c.x - TR.p.x, c.z - TR.p.z) > 5.5) return false;
  const x0 = TR.z0,
   x1 = TR.z1;
  TR.z0 = -1.9;
  TR.z1 = 1.4;
  const q = hitCirc(c.x - lean.x * 1.6, c.z - lean.z * 1.6, c.r);
  TR.z0 = x0;
  TR.z1 = x1;
  return q;
 };
function planar() {
 lean.set(0, 1, 0).applyQuaternion(TR.q);
 for (let i = 0; i < solid.length; i++) {
  const c = solid[i];
  if (c.off || c.tk > time) continue;
  if (!(c.box ? hitBox(c) : hitCirc(c.x, c.z, c.r) || leanCirc(c))) continue;
  const sp = -(TR.v.x + TR.w.y * (con.z - TR.p.z)) * con.nx - (TR.v.z - TR.w.y * (con.x - TR.p.x)) * con.nz;
  if (c.brk && sp > 1.4 && !quiet) {
   c.tk = time + 0.7;
   const L = (LOSS[c.brk.kind] ?? 0.04) * FRONT[UP.ram].brk,
    s0 = hypot(TR.v.x, TR.v.z);
   wpt.set(con.x, ground(con.x, con.z) + 0.8, con.z);
   const w = wpt.clone(),
    front = toLocal(w, t4).z < -2.7;
   ev.hitBreakable(c.brk, TR.v.x, TR.v.z, s0);
   TR.v.x *= 1 - L;
   TR.v.z *= 1 - L;
   TR.w.y += (rnd() - 0.5) * L * 2;
   imp(ra.set(con.x - TR.p.x, -0.3, con.z - TR.p.z), J.set(con.nx, 0.3, con.nz).multiplyScalar(T.mass * sp * L * 0.35));
   if (front && L > 0.04 && !UP.ram) {
    hurt('bonnet', sp * L * 8);
    hurt(con.x * cy - con.z * sy < ox * cy - oz * sy ? 'lampL' : 'lampR', sp * L * 14);
   }
   if (L > 0.08) dent(w, min(0.1, sp * 0.008));
   snd('smash', sp);
   continue;
  }
  resolve(c.wr ? G.wreckBody(c.wr) : undefined);
 }
 for (const q of log.c || []) {
  if (q.c.off || abs(q.c.z - oz) > 10) continue;
  if (hitCirc(q.c.x, q.c.z, q.c.r)) {
   resolve(log.free);
   if (!log.free) continue;
  }
 }
}
// ---- cars meet the truck: its flat box, its speed at a spot, and a knock ----
export const flatBox = o => {
  o.ox = ox;
  o.oz = oz;
  o.cy = cy;
  o.sy = sy;
  o.x0 = TR.x0;
  o.x1 = TR.x1;
  o.z0 = TR.z0;
  o.z1 = TR.z1;
  return o;
 },
 IY = IN.y;
export function knock(x, z, jx, jz, sp) {
 wake();
 basis();
 imp(ra.set(x - TR.p.x, -0.2, z - TR.p.z), J.set(jx, 0, jz));
 if (sp > 2.2) impact(sp, v3(x, ground(x, z) + 0.9, z));
}
// ---- points of the hull that can touch the ground ----
const HULL = [
 [-1.1, 0.52, -3.45, 0.35],
 [1.1, 0.52, -3.45, 0.35],
 [-1.15, 0.62, 5.35, 0.4],
 [1.15, 0.62, 5.35, 0.4],
 [0, 0.5, 0.5, 0.4],
 [-1.1, 0.62, 0.5, 0.4],
 [1.1, 0.62, 0.5, 0.4],
 [-1.05, 2.55, -1, 0.5],
 [1.05, 2.55, -1, 0.5],
 [-1.05, 2.55, 1.2, 0.5],
 [1.05, 2.55, 1.2, 0.5],
 [-1.2, 1.85, 5.3, 0.5],
 [1.2, 1.85, 5.3, 0.5],
 [-0.8, 1.45, -3, 0.5],
 [0.8, 1.45, -3, 0.5],
 ...WH.map(w => [w.x * 0.95, 0.2, w.z, 1.05, w.k])
];
let scrape = 0;
function hull(h) {
 let deep = 0;
 for (const c of HULL) {
  if (c[4] && P_[c[4]] > 0) continue;
  ra.set(c[0], c[1], c[2]).sub(COM).applyQuaternion(TR.q);
  const x = TR.p.x + ra.x,
   z = TR.p.z + ra.z,
   pen = ground(x, z) - TR.p.y - ra.y;
  if (pen <= 0) continue;
  normal(x, z, nn);
  velAt(ra, vc);
  const u = vc.dot(nn);
  if (u < 0.02) {
   const j = (0.02 - u) * effm(ra, nn) * 0.8;
   vc.addScaledVector(nn, -u);
   const vt = vc.length();
   J.copy(nn).multiplyScalar(j);
   if (vt > 0.01) {
    vc.multiplyScalar(1 / vt);
    J.addScaledVector(vc, -min(c[3] * j, vt * effm(ra, vc) * 0.6));
   }
   imp(ra, J);
   if (vt > 1.5) scrape = max(scrape, vt);
   if (u < -3.6 && !quiet) {
    t3.set(x, ground(x, z), z);
    impact(-u * 0.7, t3.clone());
   }
  }
  deep = max(deep, pen - 0.01);
 }
 TR.p.y += min(0.009, deep * 0.25);
}
// ---- one physics step ----
function sub(h) {
 const v = TR.v,
  w = TR.w;
 v.y -= GRAV * h;
 basis();
 if (W.st === 'fixed') rope(h);
 const sp = -v.dot(ez),
  vx_ = v.dot(ex),
  mu0 = WH[0].n ? SFMU : 0.6,
  slide = abs(sp) > 3 ? atan2(vx_, abs(sp)) : 0,
  want = clamp(
   clamp(TR.steer || 0, -1, 1) * steerLimit(T.steer, 5.6, sp, mu0 * (UP.tyres ? 1.1 : 1)) + (sp > 3 ? clamp(slide * 0.55, -0.3, 0.3) : 0),
   -T.steer,
   T.steer
  );
 steerA += clamp(want - steerA, -1, 1) * min(1, (abs(want) < abs(steerA) ? 11 : 7.5) * h);
 let pull = 0;
 for (const q of WH) {
  const m = P_[q.k];
  if (m < 30) pull += q.x * (m <= 0 ? (q.i < 2 ? 0.06 : 0.04) : 0.016);
 }
 const roll = abs(ex.y),
  arm = clamp(1.1 - max(0, roll - 0.16) * 2.4, 0.15, 1.1),
  hold = clamp(abs(TR.steer || 0) * 4 - 0.4, 0, 1);
 let touch = 0,
  sl = 0;
 mudIn = 0;
 const n0 = WH[0].n + WH[1].n,
  n1 = WH[2].n + WH[3].n,
  s0 = n0 > 50 ? (n1 > 50 ? SPLIT[0] : 1) : 0,
  me = T.mass / max(3, acts);
 if (LOAD.m > 0) {
  t3.copy(LOAD.p).sub(COM).applyQuaternion(TR.q);
  TR.w.add(iinv(t1.crossVectors(t3, J.set(0, -LOAD.m * GRAV * h, 0))));
  v.y -= (LOAD.m * GRAV * h) / T.mass;
 }
 for (const q of WH) {
  q.n = 0;
  q.lock = q.spin = false;
  const hp = P_[q.k];
  if (hp <= 0) continue;
  q.R = hp < 30 ? RAD - 0.09 : RAD;
  ra.set(q.x, SUS, q.z).sub(COM).applyQuaternion(TR.q);
  const mx = TR.p.x + ra.x,
   my = TR.p.y + ra.y,
   mz = TR.p.z + ra.z,
   sf = surf(mx, mz),
   mud = sf.n === 'mud',
   un = (normal(mx, mz, nn), ey.dot(nn)),
   flat = hp < 30;
  q.s = sf.n;
  if (mud) mudIn++;
  if (!q.i) SFMU = sf.mu;
  const free = () => {
   q.L = lerp(q.L, FREE, 0.15);
   const Fd = ((drv * (q.i < 2 ? SPLIT[0] : SPLIT[1])) / 2) * 0.4,
    fb = ((brk / 4 + (TR.hand && q.i > 1 ? 9000 : 0) + GEAR.brake / 4 + 40) * h) / q.m;
   q.sp = clamp(q.sp + (Fd * h) / q.m, -9, T.top + 5);
   q.sp -= clamp(q.sp, -fb, fb);
   q.slip = 0;
  };
  if (un < 0.3) {
   free();
   continue;
  }
  const rough = (sf.n === 'road' || sf.n === 'wood' ? 0.012 : sf.n === 'ice' ? 0.006 : 0.038) * (vn(mx * 1.1 + 200, mz * 1.1 + 4000) - 0.5) * 2,
   gy = ground(mx, mz) + rough - (mud ? 0.2 * TR.mudded : 0),
   L = ((my - gy) * nn.y) / un - q.R;
  if (L >= FREE) {
   free();
   continue;
  }
  const comp = min(0.5, FREE - L);
  q.L = max(L, 0.24);
  ra.addScaledVector(ey, -(L + q.R));
  velAt(ra, vc);
  const rate = vc.dot(nn);
  let N = T.spring * comp - (rate < 0 ? T.damp * 0.8 : T.damp * 1.15) * rate;
  if (comp > 0.25) N += T.spring * 5 * (comp - 0.25) - 4000 * min(0, rate);
  N = clamp(N, 0, T.mass * 30);
  if (comp > 0.3 && rate < -2.6 && !quiet) {
   hurt(q.k, -rate * 1.5);
   snd('thud', -rate);
  }
  q.n = N;
  touch++;
  if (!N) continue;
  const a = (q.i < 2 ? steerA + pull * min(1, sp / 3) : 0) + (hp < 45 ? sin(time * (6 + abs(sp) * 1.9) + q.i) * 0.0014 * (45 - hp) * min(1, abs(sp) / 5) : 0);
  fw.copy(ez).multiplyScalar(-cos(a)).addScaledVector(ex, sin(a)).addScaledVector(nn, -nn.dot(fw)).normalize();
  fw.addScaledVector(nn, -nn.dot(fw)).normalize();
  sd.crossVectors(fw, nn);
  // the load of a tyre counts a little less the more there is of it, so weight moving across costs grip
  const vl = vc.dot(fw),
   vs = vc.dot(sd),
   N0 = (T.mass * GRAV) / 4,
   cap =
    sf.mu *
    (UP.tyres ? GRIP[sf.n] || 1 : 1) *
    (UP.chains ? CHAIN[sf.n] || 1 : 1) *
    N *
    clamp(1.06 - (0.06 * N) / N0, 0.75, 1.05) *
    (flat ? 0.62 : hp < 40 ? 0.85 : 1) *
    (mud ? 1 - 0.5 * TR.mudded : 1) *
    (q.i > 1 && !TR.hand ? 1.06 : 1);
  let Fb = brk * (q.i < 2 ? 0.3 : 0.2);
  if (hold) Fb = min(Fb, lerp(Fb, cap * 0.8, hold));
  if (q.i > 1 && TR.hand) Fb += 16000;
  Fb += GEAR.brake / max(1, acts);
  const nx_ = q.i < 2 ? n0 : n1,
   Fd = drv * (q.i < 2 ? s0 : 1 - s0) * (nx_ > 50 && q.ln ? clamp(q.ln / nx_, 0.12, 0.88) : 0.5);
  tyre(q, vl, vs, cap, me, h, Fd, Fb);
  sl = max(sl, q.slip);
  let Fx = q.Fx;
  const Fy = q.Fy;
  const rr = N * (sf.roll * (UP.tyres && sf.n !== 'road' ? 0.7 : 1) + (mud ? 0.3 * TR.mudded : 0) + (flat ? 0.07 : 0));
  Fx -= clamp((((vl + (Fx * h) / me) * me) / h) * 0.7, -rr, rr);
  imp(ra, J.copy(nn).multiplyScalar(N * h));
  const c = -ra.dot(ey);
  imp(t2.copy(ra).addScaledVector(ey, c * (1 - arm)), J.copy(sd).multiplyScalar(Fy * h));
  imp(t2.copy(ra).addScaledVector(ey, -c * 1.25), J.copy(fw).multiplyScalar(Fx * h));
 }
 for (const q of WH) q.ln = q.n;
 for (let i = 0; i < 4; i += 2) {
  const a = WH[i],
   b = WH[i + 1];
  if (P_[a.k] > 0 && P_[b.k] > 0 && a.n && b.n && !brk) {
   const m = (a.sp - b.sp) * 0.12;
   a.sp -= m;
   b.sp += m;
  }
 } // both sides of an axle turn nearly together
 if (touch > 1) w.addScaledVector(ey, steady(steerA, 5.6, sp, w.dot(ey), mu0, TR.hand, 2.2, h));
 TR.slip = sl;
 TR.air = touch ? 0 : TR.air + h;
 const ac = touch;
 hull(h);
 frame();
 planar();
 if (log.g) logSub(h);
 v.addScaledVector(v, -h * (0.0009 * v.length()));
 w.multiplyScalar(1 - h * (touch > 1 ? 0.55 : 0.25));
 // help it back onto its wheels
 if (ey.y < 0.62 && v.lengthSq() < 6) tip += h;
 else if (ey.y > 0.86 || v.lengthSq() > 30) tip = max(0, tip - h * 2);
 if (tip > 1.1 && ey.y < 0.97) {
  if (abs(ez.y) > 0.7) t2.set(-ey.z, 0, ey.x).normalize();
  else t2.copy(ez).multiplyScalar(ex.y > 0.01 ? -1 : 1);
  const k = 1.35 - t2.dot(w);
  if (k > 0) w.addScaledVector(t2, k * min(1, 9 * h));
  v.y = min(0.9, v.y + (ey.y < 0.5 && TR.p.y - ground(TR.p.x, TR.p.z) < 1.9 ? GRAV * 0.8 : 0) * h);
 } else if (ey.y < 0.93 && ac) {
  t2.set(-ey.z, 0, ey.x);
  w.addScaledVector(t2, 2.2 * h);
 }
 const sl2 = v.length();
 if (sl2 > 40) v.multiplyScalar(40 / sl2);
 if (v.y > 7) v.y = 7;
 const wl_ = w.length();
 if (wl_ > 5) w.multiplyScalar(5 / wl_);
 TR.p.addScaledVector(v, h);
 qa.set((w.x * h) / 2, (w.y * h) / 2, (w.z * h) / 2, 0).multiply(TR.q);
 TR.q.set(TR.q.x + qa.x, TR.q.y + qa.y, TR.q.z + qa.z, TR.q.w + qa.w).normalize();
 const gy = ground(TR.p.x, TR.p.z) + 0.32;
 if (TR.p.y < gy) {
  TR.p.y = gy;
  v.y = max(0, v.y);
 }
 const rx = roadX(-TR.p.z);
 if (abs(TR.p.x - rx) > 68) {
  TR.p.x = rx + sign(TR.p.x - rx) * 68;
  v.x *= 0.5;
 }
 if (TR.p.z > 82 - S0) {
  TR.p.z = 82 - S0;
  v.z = min(0, v.z);
 } else if (TR.p.z < -S1 - LEND) {
  TR.p.z = -S1 - LEND;
  v.z = max(0, v.z);
 }
 if (!(sl2 < 1e6 && TR.p.lengthSq() < 1e9 && TR.q.lengthSq() > 0.5)) {
  console.warn('truck: bad state, resetting');
  resetTruck(clamp(safe, S0, S1 - 10), {keep: true});
 }
}
let safe = 0;
const LEND = WD.START === undefined ? 75 : 50;
// ---- engine, fuel, battery, mud: once per frame ----
function systems(d) {
 const gas = clamp(TR.gas || 0, -1, 1),
  press = abs(gas) > 0.08,
  e = P_.engine;
 safe = -TR.p.z || safe;
 const rest = G.yard ? 0 : 1;
 if (!TR.on) {
  if (press && e > 0 && TR.fuel > 0 && !TR.noB) {
   if (crankT <= 0) snd('crank');
   const weak = TR.batt < 2 ? 3.2 : 0;
   crankT += d;
   TR.crank = crankT / (0.9 + (1 - e / 100) * 1.6 + weak);
   TR.batt = max(0, TR.batt - 1.3 * d);
   if (TR.crank >= 1) {
    TR.on = true;
    TR.crank = crankT = 0;
    snd('start');
    wl(1.12, 3, 1.45, t2);
    burst(6, t2.x, t2.y, t2.z, 0.6, {s: 0.4, a: 0.4, r: 0.03, gn: 0.03, b: 0.03, l: 1.6});
   }
  } else {
   if (press && lastGas === 0) snd('click');
   TR.crank = crankT = 0;
  }
 } else {
  TR.fuel = max(0, TR.fuel - (abs(TR.spd) * T.fuelPerMetre * (1 + 0.1 * UP.engine) + 0.035 + 0.05 * abs(gas)) * ENG[TR.eng].fuel * RIG[TR.rig].fuel * d * rest);
  TR.batt = min(100, TR.batt + 1.6 * d);
  if (TR.fuel <= 0 || e <= 0) {
   TR.on = false;
   snd('stall');
  }
 }
 if (TR.lights && !TR.on && TR.batt > 5 && rest) TR.batt = max(5, TR.batt - (0.32 + (TR.search.on ? 0.25 : 0)) * d); // the last 5 % is kept for starting
 if (miss > 0) miss -= d;
 else if (TR.on && e < 30 && rnd() < d * (1.1 + (30 - e) * 0.07)) {
  miss = 0.12 + rnd() * 0.35;
  snd('miss');
 }
 if (TR.fire > 0) {
  TR.fire = min(1, TR.fire + d * 0.07);
  if (e > 0) hurt('engine', d * (0.5 + TR.fire * 0.9));
  if (TR.fire > 0.6) {
   hurt('bonnet', d * 1.5);
   hurt('glass', d * 1.2);
  }
 }
 // boost bottles: a few seconds of hard push, then they fill up again by themselves
 {
  const w = TR.boost && UP.boost && TR.on && gas > 0.08 && TR.bot > (TR.bOn ? 0 : 0.3);
  if (w && !TR.bOn) snd('boost');
  TR.bOn = w ? 1 : 0;
  TR.bot = clamp(TR.bot + (w ? -d / 3.2 : d / 38), 0, 1);
  if (w) TR.fuel = max(0, TR.fuel - 0.45 * d);
 }
 const s = TR.spd,
  rev = gas * s < 0 && abs(s) > 0.7;
 brk = 0;
 acts = WH.reduce((a, w) => a + (P_[w.k] > 0), 0);
 const wv = ((WH[2].sp + WH[3].sp) / 2) * (acts > 3 ? 1 : 0);
 gears(
  GEAR,
  d,
  press && !rev && miss <= 0 ? gas : 0,
  s,
  wv,
  TR.on,
  (((1 + 0.24 * UP.engine) * ENG[TR.eng].pull * RIG[TR.rig].pull * (e < 45 ? 0.72 : 1) * T.mass) / (T.mass + LOAD.m)) * (1 + 0.85 * TR.bOn),
  (1 + 0.12 * UP.engine) * ENG[TR.eng].top * RIG[TR.rig].top * (1 + 0.24 * TR.bOn)
 );
 if (TR.on && GEAR.g !== TR.gear && GEAR.g > 0 && TR.gear > 0 && abs(s) > 1) {
  snd('shift');
  TR.nod = GEAR.g > TR.gear ? 1 : 0.5;
 }
 drv = GEAR.out;
 TR.gear = GEAR.g;
 if (press && rev) brk = BRAKE * abs(gas);
 else if (!press) {
  const winching = W.st === 'fixed' && W.reeling > 0 && !W.anchor?.log;
  if (!winching && abs(s) < 0.9) brk = BRAKE;
 }
 // people and cargo in the bed, plates and cans weigh something and sit where they sit
 {
  let m = 0,
   x = 0,
   z = 0;
  const add = (k, a, b) => {
   m += k;
   x += k * a;
   z += k * b;
  };
  for (const p of G.P)
   if (p.on && p.mode === 'seat' && p.seat >= 0) {
    const q = SEATS[p.seat];
    add(85, q.x, q.z);
   }
  if (UP.armor) add(190 * UP.armor, 0, 0.3);
  if (UP.ram) add(FRONT[UP.ram].m, 0, -3.5);
  if (UP.mount) add(70, 0, 1.6);
  {
   const m = ENG[TR.eng].m + RIG[TR.rig].m;
   if (m > 0) add(m, 0, -0.6);
  }
  if (TR.cargo)
   TR.cargo.forEach((c, i) => {
    if (c)
     add(c.k === 'can' ? 4 + c.L * 0.75 : c.k === 'engine' ? 110 : c.ob?.K.m || 8, i < 8 ? -0.78 + (i % 4) * 0.52 : 0, i < 4 ? 4.12 : i < 8 ? 4.86 : 5.75);
   });
  add(TR.fuel * 0.85, -0.8, 1.75);
  if (TR.load > 0) add(TR.load, 0, 3.4);
  LOAD.m = m;
  if (m > 0) LOAD.p.set(x / m, 0.82, z / m);
 }
 if (press && sign(gas) !== lastGas && lastGas && TR.mudded > 0.05) {
  TR.mudded = max(0, TR.mudded - 0.45);
  if (TR.mudded < 0.35) grace = 8;
 } // rocking back and forth works it loose, then there are a few seconds to drive out
 grace -= d;
 if (press) lastGas = sign(gas);
 else if (abs(s) < 0.05) lastGas = 0;
 const m = mudIn / 4;
 if (m > 0) {
  const slow = 1 - smooth(4, 9, abs(s));
  if (drv) TR.mudded = min(1, TR.mudded + d * (UP.tyres ? 0.12 : 0.36) * RIG[TR.rig].mud * m * slow * abs(gas) * (grace > 0 ? 0.06 : 1));
  TR.mudded = max(0, TR.mudded - d * ((W.tension > 4000 ? 0.35 : 0) + (1 - slow) * 0.5));
 } else TR.mudded = max(0, TR.mudded - d * 0.9);
 for (const w of WH) if (P_[w.k] > 0 && P_[w.k] < 22 && abs(s) > 5) hurt(w.k, d * abs(s) * 0.28);
 TR.rpm += ((TR.on ? clamp(GEAR.r, 0.14, 1) * (miss > 0 ? 0.4 : 1) : TR.crank ? 0.08 : 0) - TR.rpm) * ease(12, d);
 TR.heat += ((TR.on ? 0.42 + 0.2 * abs(gas) : 0.1) + (1 - e / 100) * 0.28 + TR.fire * 0.3 - TR.heat) * ease(0.3, d);
 for (let i = 0; i < 2; i++) {
  const k = i ? 'doorR' : 'doorL';
  if (TR.doorA[i] > 0.45 && P_[k] > 0 && abs(s) > 2.5) {
   wl((i ? 1 : -1) * (1.1 + TR.doorA[i] * 1.1), 1.2, -0.4, t2);
   collO.x = t2.x;
   collO.z = t2.z;
   const x = t2.x,
    z = t2.z;
   near(z - 1, z + 1, c => {
    if (!c.log && !c.brk && (c.box ? x > c.x0 - 0.3 && x < c.x1 + 0.3 && z > c.z0 - 0.3 && z < c.z1 + 0.3 : hypot(x - c.x, z - c.z) < c.r + 0.3)) hurt(k, 60);
   });
  }
 }
}
const pv = v3();
// ---- no truck: TR rides along with a car (see ride.js) ----
TR.ghost = null;
const HID = [];
let gFuel = 0;
export function setGhost(c) {
 if (!!c !== !!TR.ghost) {
  if (c) {
   if (W.st !== 'stow') winchStow();
   const walk = o => {
    if (o.userData.cg) return;
    if ((o.isMesh || o.isPoints || o.isSprite || o.isLine) && o.layers.mask) {
     HID.push([o, o.layers.mask]);
     o.layers.mask = 0;
    }
    for (const q of o.children) walk(q);
   };
   walk(g);
   for (const k in UP) setUp(k, 0);
   for (const k of PARTS) P_[k] = 100;
   TR.gone = {};
   TR.noB = TR.stand = false;
   TR.fire = 0;
   for (const l of TR.loose) l.g.visible = false;
   TR.loose.length = 0;
   for (const k in deb) deb[k].on = deb[k].g.visible = false;
  } else {
   for (const [o, m] of HID) o.layers.mask = m;
   HID.length = 0;
  }
 }
 TR.ghost = c || null;
 if (c) {
  gFuel = TR.fuel = c.fuel;
  follow(0);
 }
}
function follow(d) {
 const c = TR.ghost;
 if (abs(TR.fuel - gFuel) > 1e-4) c.fuel = clamp(c.fuel + TR.fuel - gFuel, 0, c.K.tank);
 gFuel = TR.fuel = c.fuel;
 TR.tank = c.K.tank;
 TR.batt = 100;
 TR.on = TR.crank = TR.boost = false;
 TR.bOn = 0;
 TR.gas = TR.steer = 0;
 TR.rpm = 0;
 TR.fire = 0;
 TR.lights = !!c.lights && !c.dead && (c.on || !!c.who[0]);
 for (const k of PARTS) P_[k] = 100;
 TR.q.copy(c.q);
 TR.v.copy(c.v);
 TR.w.copy(c.w);
 TR.p.copy(c.g.position).add(t1.copy(COM).applyQuaternion(c.q));
 TR.qi = qI.copy(TR.q).conjugate();
 TR.asleep = c.asleep;
 solid.length = 0;
 time += d;
 basis();
 frame();
 TR.spd = c.spd;
 TR.slip = 0;
 TR.acc.set(0, 0, 0);
 for (const w of WH) w.n = 0;
 place();
}
export function stepTruck(d) {
 d = min(d, 0.1);
 if (!(d > 0)) return;
 if (TR.ghost) {
  follow(d);
  return;
 }
 systems(d);
 const busy = drv || abs(TR.gas) > 0.08 || (W.st === 'fixed' && (W.reeling || W.tension > 300)) || TR.fire > 0.9 || (log.free && hypot(log.vx, log.vz) > 0.05);
 if (busy) wake();
 if (TR.stand) TR.asleep = true;
 TR.qi = qI.copy(TR.q).conjugate();
 if (TR.asleep) {
  solid.length = 0;
  if (TR.doorA[0] + TR.doorA[1] > 0.1) near(TR.p.z - 4, TR.p.z + 4, gather);
  TR.v.set(0, 0, 0);
  TR.w.set(0, 0, 0);
  TR.slip = 0;
  time += d;
  basis();
  frame();
  if (log.g) logSub(d);
 } else {
  solid.length = 0;
  near(TR.p.z - 9, TR.p.z + 9, gather);
  const n = max(1, Math.ceil(d * 120 - 0.01)),
   h = d / n;
  pv.copy(TR.v);
  for (let i = 0; i < n; i++) {
   time += h;
   sub(h);
  }
  basis();
  t2
   .copy(TR.v)
   .sub(pv)
   .multiplyScalar(1 / d);
  TR.acc.lerp(t3.set(t2.dot(ex), t2.dot(ey), t2.dot(ez)), ease(18, d));
  if (!busy && TR.v.lengthSq() < 0.004 && TR.w.lengthSq() < 0.003 && tip <= 0 && ey.y > 0.6) {
   sleep += d;
   if (sleep > 0.45) TR.asleep = true;
  } else sleep = 0;
 }
 TR.spd = -TR.v.dot(ez);
 TR.surf = WH[0].s;
 W.reeling = 0;
 logDone = true;
 frame();
 place();
 if (!quiet) stepDoors(TR, d, solid, quiet, t3, t4);
 stepLoose(d);
 stepDebris(d);
 if (scrape > 0) {
  if ((squeal -= d) < 0) {
   squeal = 0.12;
   snd('scrape', scrape);
   const w = WH.find(q => P_[q.k] <= 0);
   if (w) {
    wl(w.x, 0.22, w.z, t2);
    burst(4, t2.x, t2.y, t2.z, 3, {glow: 5, r: 1, gn: 0.6, b: 0.2, s: 0.03, g: 0, l: 0.5, gr: 6});
   }
  }
  scrape = 0;
 }
}
const place = () => {
 g.quaternion.copy(TR.q);
 g.position.copy(COM).applyQuaternion(TR.q).negate().add(TR.p);
 g.updateMatrix();
 g.updateMatrixWorld(false);
 if (TR.g.children.length) U.cab.value.copy(g.matrixWorld).invert();
};
export function resetTruck(s = 0, o = {}) {
 if (o.up) for (const k in UP) setUp(k, o.up[k] || 0);
 if (!o.keep) {
  for (const k of PARTS) P_[k] = 100;
  TR.fire = 0;
  TR.fuel = o.fuel ?? 30;
  TR.batt = o.batt ?? 100;
  TR.lights = true;
  undent();
  TR.gone = {};
  TR.noB = TR.stand = false;
  for (const l of TR.loose) l.g.visible = false;
  TR.loose.length = 0;
  for (const w of wheels) w.g.visible = true;
  for (const k in deb) deb[k].on = deb[k].g.visible = false;
  winchStow();
  W.fuse = o.fuse ?? s > LOG_S;
  if (log.g) resetLog();
  TR.search.on = false;
  TR.search.yaw = 0;
  CHAR.value = 0;
  const sn = s >= 668 && s < 1010;
  DIRT.snow.value = sn ? 0.6 : 0;
  DIRT.a.value = 0.5;
 }
 TR.on = false;
 TR.mudded = TR.crank = TR.rpm = crankT = miss = tip = grace = steerA = lastGas = 0;
 TR.gas = TR.steer = 0;
 TR.hand = TR.boost = false;
 TR.bot = 1;
 TR.bOn = 0;
 resetDoors(TR);
 TR.v.set(0, 0, 0);
 TR.w.set(0, 0, 0);
 TR.acc.set(0, 0, 0);
 TR.heat = 0.1;
 const x = o.at ? o.at.x : roadX(WD.START === undefined ? max(0, s) : s),
  y = o.at ? o.at.yaw : roadYaw(s),
  z = o.at ? o.at.z : -s,
  f = (k, q) => ground(x - sin(y) * k, z - cos(y) * k),
  a = f(2.3),
  b = f(-3.3);
 TR.q.setFromEuler(new V.Euler(atan2(a - b, 5.6), y, 0, 'YXZ'));
 TR.p.set(x, lerp(a, b, 0.41) + 0.02, z).add(t1.copy(COM).applyQuaternion(TR.q));
 quiet = true;
 wake();
 GEAR.g = 1;
 GEAR.r = 0.16;
 GEAR.t = 0;
 for (const q of WH) {
  q.L = FREE - 0.1;
  q.sp = q.a = q.ln = 0;
  q.R = RAD;
 }
 for (let i = 0; i < 50; i++) stepTruck(1 / 40);
 quiet = false;
 TR.asleep = true;
 TR.spd = 0;
}
/** a truck that still has to be put together: it stands on four stands, its wheels lie at `spots` */
export function strip(w, spots, doors) {
 TR.stand = true;
 w.forEach((k, j) => {
  const i = KEYS.indexOf(k),
   q = spots[j];
  P_[k] = 0;
  wheels[i].g.visible = false;
  WH[i].n = 0;
  const l = {i, p: v3(q.x, ground(q.x, q.z) + 0.2, q.z), g: looseG.find(o => !o.visible) || looseG[0], by: null, vx: 0, vy: 0, vz: 0, h: j * 1.7, a: 0, lay: 1};
  l.g.visible = true;
  TR.loose.push(l);
 });
 for (const k of doors) {
  P_[k] = 0;
  TR.gone[k] = 1;
  const i = k === 'doorL' ? 0 : 1;
  TR.door[i] = 0;
  TR.doorA[i] = 0;
 }
 P_.engine = 0;
 TR.gone.engine = 1;
 TR.noB = true;
 TR.batt = 0;
 TR.fuel = 3;
 TR.on = false;
}
// ---- winch ----
const dw = v3(),
 hookOf = (a, o) => {
  if (a.log) {
   const c = cos(log.r),
    s = sin(log.r);
   return o.set(log.x + c * a.o, ground(log.x + c * a.o, log.z - s * a.o) + 0.45, log.z - s * a.o);
  }
  return o.set(a.x, a.y, a.z);
 };
export function winchTake(p) {
 W.st = 'carried';
 W.by = p;
 W.anchor = null;
 W.tension = 0;
 toWorld(DRUM, W.end);
 W.len = 0.5;
 snd('hook');
}
export function winchFix(a) {
 hookOf(a, W.end);
 const l = W.end.distanceTo(toWorld(DRUM, dw));
 if (l > T.rope) return false;
 W.st = 'fixed';
 W.anchor = a;
 W.by = null;
 W.len = min(T.rope, l + 0.25);
 W.tension = 0;
 wake();
 snd('hook');
 return true;
}
export function winchStow() {
 W.st = 'stow';
 W.by = W.anchor = null;
 W.len = W.tension = W.reeling = 0;
 toWorld(DRUM, W.end);
}
export const canReel = () => W.st === 'fixed' && W.fuse && (TR.on || TR.batt > 5);
export function reel(d, dir = 1) {
 if (!canReel()) return false;
 if (!TR.on) TR.batt = max(5, TR.batt - 1.4 * d);
 W.reeling = dir;
 const l = toWorld(DRUM, dw).distanceTo(W.end);
 if (dir > 0) {
  if (l - W.len < T.winchForce / KR) W.len = max(1.1, W.len - T.winch * d);
 } else W.len = min(T.rope, W.len + T.winch * 1.4 * d);
 wake();
 return true;
}
// hook points within reach of somebody at x,z
export function anchorNear(x, z, r = 1.7) {
 let b = null,
  bd = r;
 for (const a of ANCH) {
  const l = hypot(a.x - x, a.z - z);
  if (l < bd) {
   bd = l;
   b = a;
  }
 }
 if (log.g)
  for (const o of [-4.5, 4.5]) {
   const l = hypot(log.x + cos(log.r) * o - x, log.z - sin(log.r) * o - z);
   if (l < bd) {
    bd = l;
    b = LOGA[o < 0 ? 0 : 1];
   }
  }
 return b;
}
const LOGA = [
  {log: true, o: -4.5},
  {log: true, o: 4.5}
 ],
 KR = 120000;
function rope(h) {
 hookOf(W.anchor, W.end);
 toWorld(DRUM, dw);
 const l = t3.copy(W.end).sub(dw).length();
 W.tension = 0;
 if (l <= W.len) return;
 t3.multiplyScalar(1 / l);
 ra.copy(dw).sub(TR.p);
 velAt(ra, vc);
 let rate = -vc.dot(t3);
 const lg = W.anchor.log,
  lx = W.end.x - log.x,
  lz = W.end.z - log.z;
 if (lg) rate += (log.vx + log.w * lz) * t3.x + (log.vz - log.w * lx) * t3.z;
 let F = KR * (l - W.len) + 9000 * rate;
 const hard = W.len >= T.rope - 0.01;
 if (F > T.winchForce && !hard) {
  W.len = min(T.rope, max(W.len, l - T.winchForce / KR));
  F = T.winchForce;
 }
 F = clamp(F, 0, T.winchForce * (hard ? 2.5 : 1));
 W.tension = F;
 J.copy(t3).multiplyScalar(F * h);
 imp(ra, J);
 if (lg) {
  if (F > 3500) log.free = true;
  if (log.free) {
   log.vx -= J.x / LM;
   log.vz -= J.z / LM;
   log.w -= (lz * J.x - lx * J.z) / LI;
  }
 }
}
// ---- the fallen tree: a rod in the plane. Wedged until somebody pulls it with the rope ----
const LM = 1200,
 LI = (LM * 10.5 * 10.5) / 12,
 LMU = 0.72;
let logDone = false,
 logWait = 0;
const rocks = [];
export function resetLog() {
 Object.assign(log, {x: roadX(LOG_S), z: -LOG_S, r: 0, vx: 0, vz: 0, w: 0, free: false, tw: null});
 logPlace();
}
function logPlace() {
 const c = cos(log.r),
  s = sin(log.r);
 for (const q of log.c) {
  q.c.x = log.x + c * q.o;
  q.c.z = log.z - s * q.o;
 }
 const a = ground(log.x + c * 4, log.z - s * 4),
  b = ground(log.x - c * 4, log.z + s * 4);
 log.y = max((a + b) / 2, ground(log.x, log.z)) + 0.36;
 log.g.position.set(log.x, log.y, log.z);
 log.g.rotation.set(0, log.r, atan2(a - b, 8), 'YXZ');
}
function logSub(h) {
 if (!log.free) return;
 const pull = W.st === 'fixed' && W.anchor?.log && W.tension > 0,
  m = hypot(log.vx, log.vz) + abs(log.w) * 4;
 if (m < 0.01 && !pull) return;
 const c = cos(log.r),
  s = sin(log.r);
 for (const o of [-4, 0, 4]) {
  const lx = c * o,
   lz = -s * o,
   vx = log.vx + log.w * lz,
   vz = log.vz - log.w * lx,
   sp = hypot(vx, vz);
  if (sp < 1e-4) continue;
  const nx = vx / sp,
   nz = vz / sp,
   me = 1 / (1 / LM + (lz * nx - lx * nz) ** 2 / LI),
   j = min(((LMU * LM * GRAV) / 3) * h, sp * me * 0.5);
  log.vx -= (nx * j) / LM;
  log.vz -= (nz * j) / LM;
  log.w -= ((lz * nx - lx * nz) * j) / LI;
 }
 if ((logWait -= h) < 0) {
  logWait = 0.1;
  rocks.length = 0;
  near(log.z - 8, log.z + 8, q => {
   if (!q.log && !q.box) rocks.push(q);
  });
 }
 for (const q of log.c)
  for (const k of rocks) {
   if (k.off) continue;
   const dx = q.c.x - k.x,
    dz = q.c.z - k.z,
    l = hypot(dx, dz) || 1,
    pen = k.r + 0.38 - l;
   if (pen <= 0) continue;
   const nx = dx / l,
    nz = dz / l,
    lx = q.c.x - log.x,
    lz = q.c.z - log.z,
    u = (log.vx + log.w * lz) * nx + (log.vz - log.w * lx) * nz;
   if (k.brk && u < -1) {
    k.off = true;
    ev.hitBreakable(k.brk, log.vx, log.vz, -u);
    k.off = k.brk.hp > 0 ? false : k.off;
   }
   if (u < 0) {
    const j = -u / (1 / LM + (lz * nx - lx * nz) ** 2 / LI);
    log.vx += (nx * j) / LM;
    log.vz += (nz * j) / LM;
    log.w += ((lz * nx - lx * nz) * j) / LI;
   }
   log.x += nx * pen * 0.3;
   log.z += nz * pen * 0.3;
  }
 log.w = clamp(log.w, -2, 2);
 const v = hypot(log.vx, log.vz);
 if (v > 9) {
  log.vx *= 9 / v;
  log.vz *= 9 / v;
 }
 log.x += log.vx * h;
 log.z = clamp(log.z + log.vz * h, -LOG_S - 34, -LOG_S + 42);
 log.r += log.w * h;
 logPlace();
}
/** sawn through and rolled off the road by hand, for those who came without a winch */
export function rollLog() {
 log.tw = {t: 0, x0: log.x, z0: log.z, r0: log.r, x1: roadX(LOG_S) + 5.2, z1: -LOG_S - 2.5, r1: log.r + 1.42};
}
export const logNear = (x, z) => {
 if (!log.g || log.tw || log.free) return false;
 const c = cos(log.r),
  s = sin(log.r),
  u = clamp((x - log.x) * c - (z - log.z) * s, -5, 5);
 return hypot(x - log.x - c * u, z - log.z + s * u) < 1.7;
};
export function stepLog(d) {
 if (log.tw) {
  const o = log.tw;
  o.t = min(1, o.t + d / 2.4);
  const k = o.t * o.t * (3 - 2 * o.t);
  log.x = lerp(o.x0, o.x1, k);
  log.z = lerp(o.z0, o.z1, k);
  log.r = lerp(o.r0, o.r1, k);
  logPlace();
  if (o.t >= 1) {
   log.tw = null;
   log.free = true;
  }
  return;
 }
 if (logDone) {
  logDone = false;
  return;
 }
 const n = Math.ceil(d * 120);
 for (let i = 0; i < n; i++) logSub(d / n);
} // stepTruck already moves it
// ---- other things meeting the truck ----
const sv = {x: 0, z: 0};
export function pushOut(o, r) {
 if (TR.ghost) return null;
 flatL(o.x, o.z, fl);
 const x0 = TR.x0 - r,
  x1 = TR.x1 + r,
  z0 = TR.z0 - r,
  z1 = TR.z1 + r;
 if (fl.x <= x0 || fl.x >= x1 || fl.z <= z0 || fl.z >= z1) return null;
 const a = fl.x - x0,
  b = x1 - fl.x,
  c = fl.z - z0,
  e = z1 - fl.z,
  m = min(a, b, c, e);
 let x = fl.x,
  z = fl.z;
 if (m === a) x = x0;
 else if (m === b) x = x1;
 else if (m === c) z = z0;
 else z = z1;
 o.x = ox + x * cy + z * sy;
 o.z = oz - x * sy + z * cy;
 sv.x = TR.v.x + TR.w.y * (o.z - TR.p.z);
 sv.z = TR.v.z - TR.w.y * (o.x - TR.p.x);
 return sv;
}
const BOX = [
 [-0.95, 0.5, -3.6, 0.95, 1.42, -1.3],
 [-1.3, 0.5, -3.1, 1.3, 1.1, -1.5],
 [-1.12, 0.6, -1.3, 1.12, 2.62, 1.3],
 [-1.2, 0.6, 1.3, 1.2, 1.02, 5.4],
 [-1.05, 1.1, 1.5, 1.05, 1.47, 2.6],
 [-1.27, 1, 1.4, -1.13, 1.86, 5.4],
 [1.13, 1, 1.4, 1.27, 1.86, 5.4],
 [-1.2, 1, 5.28, 1.2, 1.75, 5.42]
];
export function pushPoint(p, r) {
 if (TR.ghost) return false;
 let hit = false;
 toLocal(p, t4);
 if (t4.x < -1.4 - r || t4.x > 1.4 + r || t4.z < -3.7 - r || t4.z > 5.5 + r || t4.y < 0.4 - r || t4.y > 2.7 + r) return false;
 for (const b of BOX) {
  const e0 = t4.x - b[0] + r,
   e1 = b[3] + r - t4.x,
   e2 = t4.y - b[1] + r,
   e3 = b[4] + r - t4.y,
   e4 = t4.z - b[2] + r,
   e5 = b[5] + r - t4.z;
  if (e0 <= 0 || e1 <= 0 || e2 <= 0 || e3 <= 0 || e4 <= 0 || e5 <= 0) continue;
  hit = true;
  const m = min(e0, e1, e2, e3, e4, e5),
   k = min(m, 0.09);
  if (m === e3) t4.y += k;
  else if (m === e0) t4.x -= k;
  else if (m === e1) t4.x += k;
  else if (m === e4) t4.z -= k;
  else if (m === e5) t4.z += k;
  else t4.y -= k;
 }
 if (hit) toWorld(t4, p);
 return hit;
}
const SPOTS = [
 ['engine', 0, 1.1, -3.6],
 ['fl', -1.35, 0.6, -2.3],
 ['fr', 1.35, 0.6, -2.3],
 ['rl', -1.35, 0.6, 3.3],
 ['rr', 1.35, 0.6, 3.3],
 ['doorL', -1.3, 1.2, -0.2],
 ['doorR', 1.3, 1.2, -0.2],
 ['lampL', -0.75, 1.2, -3.6],
 ['lampR', 0.75, 1.2, -3.6],
 ['bonnet', 0, 1.3, -3.5],
 ['glass', -1.2, 1.6, -1.3],
 ['fuel', -1.35, 0.9, 1.75],
 ['winch', 0, 0.8, -3.7]
];
export function partNear(x, z) {
 if (TR.ghost) return [];
 flatL(x, z, fl);
 const out = [],
  lx = fl.x,
  lz = fl.z;
 for (const [k, px, py, pz] of SPOTS) {
  const front = pz < -3.4,
   d = front ? hypot(max(0, abs(lx - px) - 0.7), lz - pz) : hypot(lx - px, lz - pz);
  if (d > (front ? 1.5 : 1.45)) continue;
  const add = (need, part = k, b = 0) => out.push({part, need, p: wl(px, py, pz, v3()), d: d + b}),
   h = P_[k];
  if (k === 'engine') {
   if (TR.fire > 0) add('fire', k, -5);
   else if (h < 70) add('scrap', k, -1);
  } else if (k === 'fuel') {
   if (TR.fuel < TR.tank - 1) add('fuel');
  } else if (k === 'winch') {
   if (!W.fuse) add('fuse', 'winch', 0.4);
   if (W.st !== 'carried') add('winch', k, 0.3);
  } else if (KEYS.includes(k)) {
   if (h <= 0) add('wheel', k, -2);
   else if (h < 70) add('tighten');
  } else if (h <= (k === 'glass' ? 40 : k === 'bonnet' ? 0 : 10)) add('scrap', k, 0.2);
 }
 return out.sort((a, b) => a.d - b.d);
}
// =====================================================================================
// ---- how it looks: a few merged meshes (truckbody.js builds them, coach.js shades them) ----
const cv = (w, h, f) => {
 const c = document.createElement('canvas');
 c.width = w;
 c.height = h;
 f(c.getContext('2d'), w, h);
 const t = new V.CanvasTexture(c);
 t.colorSpace = V.SRGBColorSpace;
 t.anisotropy = 8;
 return t;
};
const cracks = [0, 1, 2].map(q =>
 cv(512, 256, (x, w, h) => {
  x.clearRect(0, 0, w, h);
  const line = (a, b, c, d, o) => {
   x.strokeStyle = `rgba(205,220,225,${o})`;
   x.lineWidth = 0.6 + R() * 1.3;
   x.beginPath();
   x.moveTo(a, b);
   for (let i = 1; i < 5; i++) x.lineTo(lerp(a, c, i / 5) + (R() - 0.5) * 9, lerp(b, d, i / 5) + (R() - 0.5) * 9);
   x.lineTo(c, d);
   x.stroke();
  };
  if (q < 2)
   for (const [cx, cy_, n] of q
    ? [
       [150, 120, 22],
       [395, 170, 20],
       [300, 40, 12]
      ]
    : [[395, 175, 15]]) {
    for (let i = 0; i < n; i++) {
     const a = (i / n) * 6.28 + R() * 0.25,
      l = (q ? 70 : 40) + R() * (q ? 190 : 100);
     line(cx, cy_, cx + cos(a) * l, cy_ + sin(a) * l, 0.75);
     for (let k = 1; k < (q ? 5 : 3); k++) {
      const b = a + 6.28 / n,
       r = l * k * 0.17;
      line(cx + cos(a) * r, cy_ + sin(a) * r, cx + cos(b) * r, cy_ + sin(b) * r, 0.5);
     }
    }
    x.fillStyle = 'rgba(220,232,236,.55)';
    x.beginPath();
    x.arc(cx, cy_, 6, 0, 7);
    x.fill();
   }
  else {
   x.fillStyle = 'rgba(150,172,178,.42)';
   x.strokeStyle = 'rgba(225,236,240,.9)';
   for (let i = 0; i < 54; i++) {
    const t = (i / 54) * (w + h) * 2,
     e = t < w ? [t, 0, 0, 1] : t < w + h ? [w, t - w, -1, 0] : t < w * 2 + h ? [2 * w + h - t, h, 0, -1] : [0, 2 * (w + h) - t, 1, 0],
     l = 12 + R() * R() * 85,
     s = 9 + R() * 16;
    x.beginPath();
    x.moveTo(e[0] - e[3] * s, e[1] - e[2] * s);
    x.lineTo(e[0] + e[2] * l + (R() - 0.5) * 20, e[1] + e[3] * l + (R() - 0.5) * 20);
    x.lineTo(e[0] + e[3] * s, e[1] + e[2] * s);
    x.fill();
    x.stroke();
   }
  }
 })
);
export const ATLAS = atlas(),
 paintwork = coachMat({atlas: ATLAS, cab: 1});
const EM = paintwork.u.uEm.value,
 CHAR = paintwork.u.uChar;
const bodyG = new V.Group(),
 doorG = [],
 bonG = new V.Group(),
 glassG = new V.Group(),
 engG = new V.Group(),
 cabG = new V.Group(),
 axles = [],
 dentable = [],
 wheels = [],
 looseG = [];
const tG = new V.Vector3(),
 tH = new V.Vector3();
let crack,
 headL,
 searchL,
 beams,
 sBeam,
 searchG,
 dashL,
 swheel,
 hookM,
 ropeM,
 charm,
 antenna,
 ropeP,
 needles,
 wheelM = [];
export const spots = [];
const undent = k => {
 for (const m of dentable) if (!k || m.k === k) undentGeo(m);
};
const mesh = (geo, par, o = {}) => {
 const m = new V.Mesh(geo, o.mat || paintwork);
 m.castShadow = o.cast !== false;
 m.receiveShadow = true;
 par.add(m);
 return m;
};
const upM = {};
export const STAT = {};
{
 const B = truckBody(),
  UPS = upgradeParts(),
  S = smallParts(),
  wh = Object.values(UPS).flat();
 for (const u of wh) u.c.noShade = true;
 {
  const P = new Coach();
  P.noShade = false;
  const box = (x, y, z) => {
   const b = P.P.length / 3;
   P.v(x, y, z, 0, 1, 0);
   return b;
  };
  for (const w of WH) {
   const c = [];
   for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2;
    c.push([box(w.x - 0.22, 0.56 + cos(a) * 0.54, w.z + sin(a) * 0.54), box(w.x + 0.22, 0.56 + cos(a) * 0.54, w.z + sin(a) * 0.54)]);
   }
   for (let i = 0; i < 12; i++) {
    const p = c[i],
     q = c[(i + 1) % 12];
    P.I.push(p[0], p[1], q[1], p[0], q[1], q[0]);
   }
  }
  bake([B.b, B.n, B.e, B.h, B.dR, B.dL, ...wh.map(u => u.c), P]);
 }
 bake([S.wheel], {cell: 0.03, len: 0.25});
 bake([S.wheel2], {cell: 0.03, len: 0.25});
 for (const k of ['axle', 'steer', 'winch', 'search']) bake([S[k]], {cell: 0.03, len: 0.2});
 const geo = {};
 for (const k in S) geo[k] = S[k].geo();
 wheelM = [geo.wheel, geo.wheel2];
 STAT.tris = 0;
 for (const k of ['b', 'n', 'e', 'h', 'dR', 'dL', 'g']) STAT.tris += STAT[k] = B[k].tris;
 STAT.wheel = S.wheel.tris;
 STAT.wheel2 = S.wheel2.tris;
 for (const k in UPS) STAT[k] = UPS[k].reduce((a, u) => a + u.c.tris, 0);
 const dm = (m, k, grp) => {
  m.k = k;
  m.grp = grp;
  dentable.push(mkDent(m));
  return m;
 };
 dm(mesh(B.b.geo(), bodyG), null, null);
 mesh(B.n.geo(), cabG, {cast: false});
 mesh(B.e.geo(), engG, {cast: false});
 doorG.push(new V.Group(), new V.Group());
 doorG.forEach((d, i) => {
  const q = i ? 1 : -1;
  d.position.set(q * 1.07, 0, -1.08);
  g.add(d);
  dm(mesh((i ? B.dR : B.dL).geo(q * 1.07, 0, -1.08), d), i ? 'doorR' : 'doorL', d);
 });
 bonG.position.set(0, 1.42, -1.36);
 dm(mesh(B.h.geo(0, 1.42, -1.36), bonG), 'bonnet', bonG);
 const gl = glassMat(paintwork.u.uEm),
  gm = mesh(B.g.geo(), glassG, {mat: gl, cast: false});
 gm.receiveShadow = false;
 gm.renderOrder = 4;
 paintwork.glass = gl;
 for (const k in UPS)
  upM[k] = UPS[k].map(({grp, c}) => {
   const G1 = grp === 'body' ? bodyG : grp === 'bonnet' ? bonG : grp === 'doorR' ? doorG[1] : doorG[0],
    o = G1.position,
    m = mesh(c.geo(o.x, o.y, o.z), G1);
   m.visible = false;
   return m;
  });
 {
  // cracked glass lies on the curve of the pane
  const pg = new V.PlaneGeometry(1.86, 0.895, 14, 6),
   p = pg.attributes.position;
  for (let i = 0; i < p.count; i++) {
   const q = PANE(p.getX(i), p.getY(i) - 0.0075);
   p.setXYZ(i, q[0], q[1] + 0.013, q[2] + 0.018);
  }
  pg.computeVertexNormals();
  crack = new V.Mesh(pg, new V.MeshStandardMaterial({map: cracks[0], transparent: true, roughness: 0.7, metalness: 0, side: V.DoubleSide, depthWrite: false}));
  crack.renderOrder = 5;
  crack.visible = false;
  glassG.add(crack);
 }
 for (const w of WH) {
  const o = new V.Group(),
   m = mesh(geo.wheel, o);
  m.scale.x = w.x;
  g.add(o);
  wheels.push({g: o, s: m});
 }
 TR.wheels = wheels;
 for (let i = 0; i < 4; i++) {
  const o = new V.Group();
  mesh(geo.wheel, o);
  o.visible = false;
  scene.add(o);
  looseG.push(o);
 }
 for (const z of [-2.3, 3.3]) {
  const o = new V.Group();
  mesh(geo.axle, o);
  o.position.z = z;
  g.add(o);
  axles.push(o);
 }
 swheel = new V.Group();
 swheel.position.set(-0.5, 1.44, -0.6);
 swheel.rotation.x = -1.0;
 const sg = new V.Group();
 mesh(geo.steer, sg, {cast: false});
 swheel.add(sg);
 cabG.add(swheel);
 charm = new V.Group();
 charm.position.set(0.34, 2.31, -0.86);
 mesh(geo.charm, charm, {cast: false});
 charm.a = charm.b = charm.va = charm.vb = 0;
 cabG.add(charm);
 const wg = new V.Group();
 mesh(geo.winch, wg);
 wg.position.copy(DRUM);
 g.add(wg);
 W.g = wg;
 hookM = new V.Group();
 mesh(geo.hook, hookM);
 scene.add(hookM);
 antenna = new V.Group();
 mesh(geo.aerial, antenna);
 antenna.position.set(-1.0, 2.44, 1.12);
 antenna.a = antenna.va = 0;
 g.add(antenna);
 searchG = new V.Group();
 searchG.position.set(0.55, 2.6, -0.72);
 searchG.rotation.order = 'YXZ';
 mesh(geo.search, searchG);
 // dial needles, one instanced draw
 const ng = new V.BoxGeometry(0.0065, 0.08, 0.003).translate(0, 0.028, 0);
 needles = {m: new V.InstancedMesh(ng, new V.MeshBasicMaterial({color: '#ff6a2a'}), 5), q: Array.from({length: 5}, () => ({k: 0, v: 0, b: new V.Matrix4()}))};
 needles.q.forEach((q, i) =>
  q.b
   .makeRotationX(-0.4)
   .setPosition(-0.3 + i * 0.205, 1.515, -0.868)
   .multiply(new V.Matrix4().makeTranslation(0, 0, 0.066))
 );
 needles.m.frustumCulled = false;
 cabG.add(needles.m);
 // parts that fly off are drawn with the same geometry, dents and all
 const reg = (n, src, c, nr) => {
  const o = new V.Group();
  for (const m of src.children) {
   const q = new V.Mesh(m.geometry, m.material);
   q.castShadow = q.receiveShadow = true;
   q.of = m;
   o.add(q);
  }
  o.visible = false;
  scene.add(o);
  deb[n] = {g: o, src, c, n: nr, v: v3(), w: v3(), on: false, still: false};
 };
 reg('doorL', doorG[0], v3(0, 1.3, 0.8), v3(1, 0, 0));
 reg('doorR', doorG[1], v3(0, 1.3, 0.8), v3(1, 0, 0));
 reg('bonnet', bonG, v3(0, 0, -0.88), v3(0, 1, 0));
 headL = spot('#ffe3b8', 95, 0.8, 1);
 headL.fk = 0.019;
 headL.reach = 34;
 headL.position.set(0, 1.22, -4.75);
 headL.target.position.set(0, 0.05, -25);
 headL.shadow.camera.near = 0.4;
 g.add(headL, headL.target);
 headL.decay = 1.4;
 beams = lampX.map(x => {
  const b = beam(15, 3, 0.055);
  b.position.set(x, 1.3, -3.2);
  b.rotation.x = -0.05;
  g.add(b);
  return b;
 });
 searchL = spot('#e8f0ff', 110, 0.3, 0.6);
 searchL.position.set(0, 0.17, -0.3);
 searchL.target.position.set(0, 0.17, -12);
 sBeam = beam(22, 3.2, 0.06, '#d5e2ff');
 sBeam.position.set(0, 0.17, -0.1);
 searchL.decay = 1.6;
 searchL.fk = 0.15;
 searchL.reach = 30;
 searchG.add(searchL, searchL.target, sBeam);
 g.add(searchG);
 spots.push(headL, searchL);
 dashL = new V.PointLight('#e8b070', 0, 2.6, 1.6);
 dashL.position.set(0.05, 1.72, -0.4);
 g.add(dashL);
}
TR.setEngine = k => {
 TR.eng = ENG[k] ? k : 'old';
 setUp('engine', UP.engine);
};
/** paint 0 green 1 sand 2 black 3 raider red 4 rescue white. front, back: 0 none 1 twin stripes 2 reflective bars 3 chevrons 4 teeth */
export const PNT = ['#1e6f60', '#8f7a4c', '#141516', '#6a1d14', '#b9bdb8'];
TR.setLook = o => {
 Object.assign(TR.look, o);
 coat(paintwork, TR.rig, TR.look);
};
function coat(m, rig, l) {
 const q = l.paint ? PNT[l.paint] : RIG[rig].col,
  c = new V.Color(q || PNT[0]);
 m.u.uPw.value.set(c.r, c.g, c.b, q ? 1 : 0);
 m.u.uSt.value.set(l.front || 0, l.back || 0);
}
/** a loose cab door to carry, its middle at the origin */
TR.doorMesh = i => {
 const g = new V.Group(),
  d = deb[i ? 'doorR' : 'doorL'],
  b = new V.Box3();
 for (const m of d.g.children) {
  const q = new V.Mesh(m.geometry, m.material);
  q.castShadow = q.receiveShadow = true;
  if (m.of.visible) {
   g.add(q);
   m.geometry.computeBoundingBox();
   b.union(m.geometry.boundingBox);
  }
 }
 const c = b.getCenter(new V.Vector3());
 for (const q of g.children) q.position.copy(c).negate();
 g.size = b.getSize(new V.Vector3());
 return g;
};
/** change which truck this is. The other two exist as body kits on the same frame */
TR.setRig = k => {
 TR.rig = RIG[k] ? k : 'hauler';
 for (const n of ['runner', 'breaker']) for (const m of upM[n]) m.visible = n === TR.rig;
 setUp('tank', UP.tank);
 TR.setLook({});
 for (const n in deb) for (const q of deb[n].g.children) q.visible = q.of.visible;
};
// ---- the trucks parked along the road, waiting for someone to take them ----
export const PARKED = [];
const idle = {g: new V.Group(), kit: {}, own: null, at: null, wh: [], body: [], bare: []};
let idle2 = null;
{
 const own = (idle.own = coachMat({atlas: ATLAS, cab: 1, seed: [3.1, 1.7, 0.4], rust: 0.1})),
  gl = glassMat(own.u.uEm),
  ups = new Set(Object.values(upM).flat()),
  cp = (src, par) => {
   const o = new V.Group();
   o.position.copy(src.position);
   o.rotation.copy(src.rotation);
   o.scale.copy(src.scale);
   par.add(o);
   for (const m of src.children) {
    if (m.isMesh && !m.isInstancedMesh) {
     let kit = null;
     for (const n of ['runner', 'breaker']) if (upM[n].includes(m)) kit = n;
     if ((ups.has(m) && !kit) || m === crack || (m.material !== paintwork && m.material !== paintwork.glass)) continue;
     let geo = m.geometry;
     if (dentable.includes(m)) {
      const q = new V.BufferGeometry();
      for (const a in geo.attributes) q.setAttribute(a, a === 'position' || a === 'normal' ? geo.attributes[a].clone() : geo.attributes[a]);
      q.setIndex(geo.index);
      q.boundingSphere = geo.boundingSphere;
      geo = q;
     }
     const c = new V.Mesh(geo, m.material === paintwork ? own : gl);
     c.position.copy(m.position);
     c.rotation.copy(m.rotation);
     c.scale.copy(m.scale);
     c.castShadow = m.castShadow;
     c.receiveShadow = true;
     c.renderOrder = m.renderOrder;
     o.add(c);
     if (kit) {
      (idle.kit[kit] ??= []).push(c);
     }
    } else if (m.isGroup) cp(m, o);
   }
   return o;
  };
 for (const q of [bodyG, cabG, engG, glassG, bonG, ...doorG, ...axles]) cp(q, idle.g);
 WH.forEach((w, i) => {
  const o = cp(wheels[i].g, idle.g);
  o.position.set(w.x, RAD, w.z);
  idle.wh.push(o);
 });
 idle.g.visible = false;
 scene.add(idle.g);
}
const lie = (x, z, y, o) => {
 const f = k => ground(x - sin(y) * k, z - cos(y) * k),
  a = f(2.3),
  b = f(-3.3);
 o.q.setFromEuler(new V.Euler(atan2(a - b, 5.6), y, 0, 'YXZ'));
 o.p.set(x, lerp(a, b, 0.41) + 0.02, z);
};
export function parkRig(k, x, z, yaw, look = {paint: 0, front: 0, back: 0}) {
 const o = {k, x, z, yaw, look, c: []};
 for (const e of [-2.9, -1.3, 0.4, 2.1, 3.8, 4.7]) o.c.push(WD.circ(x + sin(yaw) * e, z + cos(yaw) * e, 1.15, {tk: 0}));
 PARKED.push(o);
 idle.at = null;
 return o;
}
export function clearRigs() {
 for (const o of PARKED) for (const c of o.c) c.off = true;
 PARKED.length = 0;
 idle.at = null;
}
let idT = 0;
const E9 = {q: new V.Quaternion(), p: v3()};
// the second one shares every shape with the first and only has its own paint. Made when two are first needed: in the yard
const twin = () => {
 const own = coachMat({atlas: ATLAS, cab: 1, seed: [1.7, 3.9, 0.8], rust: 0.1}),
  gl = glassMat(own.u.uEm),
  o = {g: idle.g.clone(), kit: {}, own, at: null, wh: []},
  A = [],
  B = [];
 idle.g.traverse(q => A.push(q));
 o.g.traverse(q => B.push(q));
 A.forEach((q, i) => {
  if (q.isMesh) B[i].material = q.material === idle.own ? own : gl;
  for (const n in idle.kit) if (idle.kit[n].includes(q)) (o.kit[n] ??= []).push(B[i]);
  if (idle.wh.includes(q)) o.wh.push(B[i]);
 });
 o.g.visible = false;
 scene.add(o.g);
 return o;
};
const showAt = (I, b) => {
 I.g.visible = !!b;
 if (!b || b === I.at) return;
 I.at = b;
 lie(b.x, b.z, b.yaw, E9);
 I.g.position.copy(E9.p);
 I.g.quaternion.copy(E9.q);
 for (const n in I.kit) for (const m of I.kit[n]) m.visible = n === b.k;
 for (const w of I.wh) w.visible = !b.bare;
 coat(I.own, b.k, b.look);
};
export function showRigs(d) {
 standsAt();
 if ((idT -= d) > 0 && idle.at) return;
 idT = 0.5;
 const L = [];
 for (const o of PARKED) {
  let e = 1e9;
  for (const p of G.P) if (p.on) e = min(e, hypot(p.x - o.x, p.z - o.z));
  e = min(e, hypot(TR.p.x - o.x, TR.p.z - o.z));
  if (e < 190) L.push([e, o]);
 }
 L.sort((a, b) => a[0] - b[0]);
 const a = L[0]?.[1],
  b = L[1]?.[1];
 if (b) idle2 ??= twin();
 if (idle2 && ((a && idle2.at === a) || (b && idle.at === b))) {
  showAt(idle, b);
  showAt(idle2, a);
 } else {
  showAt(idle, a);
  if (idle2) showAt(idle2, b);
 }
}
// ---- stands under a truck without wheels: three legs, a screw and a saddle under the frame ----
let SM = null;
const sm = new V.Matrix4(),
 sq = new V.Quaternion(),
 s1 = v3(1, 1, 1);
function standsAt() {
 const L = [];
 if (TR.stand) L.push([TR.p.x, TR.p.z, TR.yaw, 0]);
 for (const o of PARKED) if (o.bare) L.push([o.x, o.z, o.yaw, 1]);
 if (!L.length) {
  if (SM) SM.visible = false;
  return;
 }
 if (!SM) {
  const k = new WD.Kit();
  for (let i = 0; i < 3; i++) {
   const a = (i * PI * 2) / 3 + 0.5;
   k.cyl(M.yellow, cos(a) * 0.1, 0.17, sin(a) * 0.1, 0.02, 0.014, 0.36, sin(a) * -0.55, 0, cos(a) * 0.55, 8);
  }
  k.cyl(M.steel, 0, 0.33, 0, 0.03, 0.03, 0.3, 0, 0, 0, 12);
  k.rb(M.steel, 0, 0.47, 0, 0.13, 0.04, 0.1, 0.008);
  for (const s of [-1, 1]) k.rb(M.steel, s * 0.055, 0.5, 0, 0.02, 0.06, 0.1, 0.005);
  const g = new V.Group();
  k.done(g);
  SM = new V.Group();
  for (const m of g.children) {
   const q = new V.InstancedMesh(m.geometry, m.material, 12);
   q.castShadow = q.receiveShadow = true;
   q.frustumCulled = false;
   SM.add(q);
  }
  scene.add(SM);
 }
 SM.visible = true;
 let n = 0;
 for (const [x, z, y] of L)
  for (const [a, b] of [
   [-0.5, -2],
   [0.5, -2],
   [-0.5, 3],
   [0.5, 3]
  ]) {
   const cx = TR.stand && n < 4 ? t1.copy(COM).applyQuaternion(TR.q) : t1.set(0, 0, 0),
    ox = x - cx.x,
    oz = z - cx.z,
    X = ox + a * cos(y) + b * sin(y),
    Zz = oz - a * sin(y) + b * cos(y);
   sm.compose(t2.set(X, ground(X, Zz), Zz), sq.setFromAxisAngle(t3.set(0, 1, 0), y + n), s1);
   for (const m of SM.children) m.setMatrixAt(n, sm);
   n++;
  }
 for (const m of SM.children) {
  m.count = n;
  m.instanceMatrix.needsUpdate = true;
 }
}
/** take the parked truck and leave this one where it stands */
export function swapRig(o) {
 if (TR.ghost) {
  TR.onGhostEnd?.();
  for (const c of o.c) c.off = true;
  PARKED.splice(PARKED.indexOf(o), 1);
  TR.setRig(o.k);
  resetTruck(0, {at: o, fuel: 25});
  TR.setLook(o.look);
  return;
 }
 const P0 = {...P_},
  gone = {...TR.gone},
  noB = TR.noB,
  st = TR.stand,
  fuel = TR.fuel,
  at = wl(0, 0, 0, v3()),
  yaw = TR.yaw,
  k = TR.rig,
  look = {...TR.look};
 if (W.st !== 'stow') winchStow();
 for (const c of o.c) c.off = true;
 PARKED.splice(PARKED.indexOf(o), 1);
 undent();
 TR.setRig(o.k);
 TR.setLook(o.look);
 if (st) TR.stand = false;
 resetTruck(0, {keep: true, at: o});
 if (!st) for (const n of PARTS) TR.fix?.(n, 85);
 TR.fire = 0;
 TR.fuel = min(TR.fuel, TR.tank);
 parkRig(k, at.x, at.z, yaw, look).bare = o.bare;
 if (st) {
  Object.assign(P_, P0);
  TR.gone = gone;
  TR.noB = noB;
  TR.fuel = fuel;
  TR.stand = true;
  WH.forEach((w, i) => (wheels[i].g.visible = P_[w.k] > 0));
 }
}
// ---- upgrades: k = armor engine tyres tank ram mount lights ----
export function setUp(k, level = 1) {
 if (!(k in UP)) return;
 const l = (UP[k] = clamp(level | 0, 0, UPMAX[k])),
  on = (n, v) => {
   for (const m of upM[n] || []) m.visible = v;
  };
 wake();
 if (k === 'armor') {
  on('armor1', l > 0);
  on('armor2', l > 1);
 } else if (k === 'engine') {
  on('engine1', l === 1);
  on('engine2', l > 1 || TR.eng === 'v8');
 } else if (k === 'tyres') {
  for (const w of wheels) w.s.geometry = wheelM[l];
  for (const o of looseG) o.children[0].geometry = wheelM[l];
 } else if (k === 'tank') {
  on('tank1', l > 0);
  TR.tank = RIG[TR.rig].tank + (l ? 50 : 0);
  TR.fuel = min(TR.fuel, TR.tank);
 } else if (k === 'ram') {
  for (let i = 1; i < FRONT.length; i++) on('ram' + i, l === i);
  TR.front = FRONT[l];
  TR.z0 = FRONT[l].z;
 } else on(k + '1', l > 0);
 if (k === 'mount') {
  const q = SEATS[2];
  q.x = q.eye[0] = l ? 0 : -0.62;
  q.z = l ? 2.12 : 2;
  q.eye[2] = l ? 2.08 : 1.93;
 }
 if (k === 'hub' || k === 'pipes') G.sides?.();
 for (const n in deb) for (const q of deb[n].g.children) q.visible = q.of.visible;
}
const RS = 22,
 RN = 6;
{
 const geo = new V.BufferGeometry(),
  I = [];
 ropeP = new Float32Array((RS + 1) * RN * 3);
 const N = new Float32Array(ropeP.length),
  uv = new Float32Array((RS + 1) * RN * 2);
 for (let i = 0; i <= RS; i++)
  for (let j = 0; j < RN; j++) {
   const a = (j / RN) * PI * 2;
   N.set([0, cos(a), sin(a)], (i * RN + j) * 3);
   uv.set([j / RN, i * 3], (i * RN + j) * 2);
   if (i < RS) {
    const b = i * RN + j,
     c = i * RN + ((j + 1) % RN);
    I.push(b, b + RN, c, c, b + RN, c + RN);
   }
  }
 geo.setAttribute('position', new V.BufferAttribute(ropeP, 3));
 geo.setAttribute('normal', new V.BufferAttribute(N, 3));
 geo.setAttribute('uv', new V.BufferAttribute(uv, 2));
 geo.setIndex(I);
 ropeM = new V.Mesh(geo, new V.MeshStandardMaterial({color: '#8a7a5c', roughness: 0.8, side: V.DoubleSide}));
 ropeM.frustumCulled = false;
 ropeM.castShadow = true;
 ropeM.visible = false;
 scene.add(ropeM);
}
g.add(bodyG, cabG, engG, glassG, bonG);
const rp = Array.from({length: RS + 1}, () => v3());
function drawRope(n) {
 const vis = W.st !== 'stow';
 ropeM.visible = vis;
 toWorld(DRUM, dw);
 if (!vis) {
  wl(-0.42, 0.72, -3.72, hookM.position);
  hookM.quaternion.copy(TR.q);
  return;
 }
 if (W.anchor) hookOf(W.anchor, W.end);
 const l = dw.distanceTo(W.end),
  slack = W.st === 'carried' ? 0.02 * l : max(0, W.len - l);
 if (W.st === 'carried') W.len = min(T.rope, l);
 const sag = min(1.6, 0.61 * sqrt(slack * l)),
  hum = W.tension > 8000 ? 0.012 * sin(n * 0.21) : 0;
 for (let i = 0; i <= RS; i++) {
  const t = i / RS,
   o = rp[i].lerpVectors(dw, W.end, t);
  o.y -= sag * 4 * t * (1 - t) + hum * sin(t * PI);
  if (i && i < RS) o.y = max(o.y, ground(o.x, o.z) + 0.03);
 }
 for (let i = 0; i <= RS; i++) {
  t2
   .copy(rp[min(RS, i + 1)])
   .sub(rp[max(0, i - 1)])
   .normalize();
  t3.set(t2.z, 0, -t2.x).normalize();
  t1.crossVectors(t2, t3);
  for (let j = 0; j < RN; j++) {
   const a = (j / RN) * PI * 2,
    c = cos(a) * 0.016,
    s = sin(a) * 0.016,
    b = (i * RN + j) * 3,
    o = rp[i];
   ropeP[b] = o.x + t3.x * c + t1.x * s;
   ropeP[b + 1] = o.y + t3.y * c + t1.y * s;
   ropeP[b + 2] = o.z + t3.z * c + t1.z * s;
  }
 }
 ropeM.geometry.attributes.position.needsUpdate = true;
 hookM.position.copy(W.end);
 const up = W.st === 'carried';
 if (up) hookM.position.y += 0.13;
 hookM.scale.setScalar(up ? 1.3 : 1);
 hookM.rotation.set(0, atan2(dw.x - W.end.x, dw.z - W.end.z) + (up ? PI / 2 : 0), up ? PI : 0);
}
let smokeT = 0,
 dustT = 0,
 exT = 0,
 dirtT = 0;
const nM = new V.Matrix4(),
 DCOL = {sand: '#7d6040', road: '#6a5a48', dirt: '#4a3826', mud: '#3d2d1e', snow: '#59554f', ice: '#59554f', wood: '#6a5a48'},
 dc = new V.Color();
// dust, mud and snow settle on every vehicle as the road changes, and reflections follow the light of the place
function weathering(d) {
 const k = ease(0.12, d),
  s = -TR.p.z,
  sn = TR.surf === 'snow' || TR.surf === 'ice';
 DIRT.c.value.lerp(dc.set(DCOL[TR.surf] || DCOL.road), k);
 DIRT.a.value += ((TR.surf === 'mud' ? 0.95 : sn ? 0.3 : G.rain > 0.1 ? 0.5 : 0.62) - DIRT.a.value) * k;
 DIRT.snow.value += ((sn ? 0.85 * min(1, 0.35 + G.snow) : 0) - DIRT.snow.value) * ease(0.05, d);
 const h = LK.hemi;
 envLevel(h ? clamp(h.intensity * (h.color.r + h.color.g + h.color.b) * 0.42, 0.12, 1.2) + U.flash.value * 4 : 0.4);
 CHAR.value = max(TR.fire > 0 ? min(0.75, CHAR.value + d * 0.02 * TR.fire) : CHAR.value, 0);
}
let wipT = 0,
 wipK = 0;
export function drawTruck(n, d) {
 {
  const r = min(1, (G.rain || 0) * 1.1 + (G.snow || 0) * 0.45),
   go = r > 0.08 && (TR.on || TR.batt > 5) ? 1 : 0;
  wipT += d * (go ? 0.8 + 0.7 * r : 0);
  const q = paintwork.glass?.u.uRn.value;
  if (q) {
   q.x += (r - q.x) * min(1, d * 2);
   q.y = go;
   q.z = go ? wipT % 3600 : (n / 1000) % 3600;
  }
 }
 const s = TR.spd,
  ac = TR.acc,
  on = TR.lights && (TR.on || TR.batt > 5),
  volt = TR.crank ? 0.45 + 0.2 * sin(n * 0.05) : 1;
 for (const w of WH) {
  const o = wheels[w.i],
   hp = P_[w.k];
  w.a = (w.a - (w.sp / w.R) * d) % (PI * 2);
  w.y = SUS - w.L;
  o.g.position.set(w.x, w.y, w.z);
  const wob = hp < 45 ? ((45 - hp) / 45) * 0.13 * sin(w.a * 1.0) * min(1, abs(s) + 0.4) : 0;
  o.g.rotation.set(0, w.i < 2 ? -steerA : 0, wob + (hp < 45 ? (45 - hp) * 0.0016 * w.x : 0), 'YXZ');
  o.s.rotation.x = w.a;
 }
 axles.forEach((o, i) => {
  const a = P_[KEYS[i * 2]] > 0 ? WH[i * 2].y : 0.42,
   b = P_[KEYS[i * 2 + 1]] > 0 ? WH[i * 2 + 1].y : 0.42;
  o.position.y = (a + b) / 2;
  o.rotation.z = atan2(b - a, 2);
 });
 swheel.children[0].rotation.z = -steerA * 5.5;
 for (let i = 0; i < 2; i++) {
  const k = i ? 'doorR' : 'doorL',
   side = i ? 1 : -1,
   hp = P_[k],
   a = TR.doorA[i];
  doorG[i].visible = hp > 0;
  const loose_ = hp < 40 && a < 0.04 ? (40 - hp) * 0.0012 * (1 + sin(n * 0.03 + i) * min(1, abs(s) * 0.2)) : 0;
  doorG[i].rotation.y = side * (a + loose_);
 }
 {
  const hp = P_.bonnet;
  bonG.visible = hp > 0;
  bonG.rotation.x = -0.035 + (hp < 50 ? (50 - hp) * 0.0022 * (1 + 0.7 * sin(n * 0.045) * min(1, abs(s) / 8)) : 0);
 }
 // windscreen
 const gl = P_.glass;
 EM[5] = gl > 0 ? 0 : -1;
 crack.visible = gl < 70;
 const cm = cracks[gl <= 0 ? 2 : gl < 40 ? 1 : 0];
 if (crack.material.map !== cm) crack.material.map = cm;
 // lights
 const L = P_.lampL > 0 ? 1 : 0,
  Rr = P_.lampR > 0 ? 1 : 0,
  flick = TR.batt < 14 && !TR.on ? 0.45 + 0.25 * sin(n * 0.013) * sin(n * 0.031) : 1,
  sick = (l, i) => (l && P_[i ? 'lampR' : 'lampL'] < 35 && sin(n * 0.017 + i * 3) * sin(n * 0.0043) > 0.55 ? 0.2 : l),
  a = sick(L, 0) * on * volt * flick,
  b = sick(Rr, 1) * on * volt * flick;
 const bar = UP.lights ? on * volt * flick : 0;
 headL.intensity = 1700 * (a + b) * 0.5 * (a && b ? 1 : 1.15) * (UP.lights ? 1.25 : 1) + 650 * bar;
 headL.angle = UP.lights ? 0.9 : 0.8;
 headL.position.x = (b - a) * 0.4;
 EM[1] = P_.lampR > 0 ? b * 2.2 : -1;
 EM[2] = P_.lampL > 0 ? a * 2.2 : -1;
 EM[11] = bar * 2.6;
 if (a + b > 0.05) {
  TR.toWorld(tG.set(0, 1.3, 0), tG);
  TR.toWorld(tH.set(0, 1.25, -1), tH);
  tH.sub(tG).normalize();
  for (let i = 0; i < 2; i++) {
   const k = i ? b : a;
   if (k > 0.05) {
    TR.toWorld(tG.set(lampX[i], 1.3, -3.3), tG);
    if (!TR.ghost) glare(tG.x, tG.y, tG.z, tH.x, tH.y, tH.z, 0.55, k);
   }
  }
 }
 beams[0].visible = a > 0.05;
 beams[1].visible = b > 0.05;
 beams[0].material.uniforms.o.value = 0.055 * a;
 beams[1].material.uniforms.o.value = 0.055 * b;
 EM[3] = EM[4] = (brk > 5000 && abs(s) > 0.3 ? 6 : 0.9) * on;
 EM[13] = on * 1.1;
 EM[12] = on ? 0.5 * volt * flick : TR.on ? 0.12 : 0;
 const se = TR.search.on && (TR.on || TR.batt > 5) ? volt * flick : 0;
 searchL.intensity = 80 * se;
 sBeam.visible = se > 0;
 EM[10] = se * 3;
 searchG.rotation.set(TR.search.pitch, TR.search.yaw, 0);
 dashL.intensity = on ? 0.85 * volt * flick : TR.on ? 0.12 : 0;
 const glow = on ? 0.8 * volt * flick : 0.06;
 EM[6] = glow * 1.15;
 const val = [
  TR.fuel / TR.tank,
  (TR.on ? 0.72 : 0) + (TR.batt / 100) * (TR.on ? 0.2 : 0.62) * volt * (on && !TR.on ? 0.92 : 1),
  (abs(s) * 3.6) / 70,
  TR.heat,
  clamp(TR.geiger + (TR.geiger > 0.03 ? (rnd() - 0.5) * 0.12 * TR.geiger + 0.02 * rnd() : 0), 0, 1)
 ];
 needles.q.forEach((q, i) => {
  q.v += ((clamp(val[i], 0, 1.02) - q.k) * (i === 4 ? 160 : 60) - q.v * (i === 4 ? 14 : 9)) * min(d, 0.03);
  q.k = clamp(q.k + q.v * min(d, 0.03), -0.03, 1.05);
  needles.m.setMatrixAt(i, nM.makeRotationZ(lerp(2.25, -2.25, q.k) + (TR.on ? sin(n * 0.09 + i) * 0.008 : 0)).premultiply(q.b));
 });
 needles.m.instanceMatrix.needsUpdate = true;
 needles.m.material.color.setRGB(1.6 * glow + 0.05, 0.5 * glow, 0.15 * glow);
 const bl = sin(n * 0.012) > 0,
  live = on || TR.on;
 EM[7] = live && P_.engine < 45 && bl ? 9 : 0.1;
 EM[8] = live && !TR.on ? 4 : 0.1;
 EM[9] = live && TR.fuel < 15 && bl ? 5 : 0.1;
 // engine shake, swinging skull, antenna
 const q = TR.on ? (0.0018 + 0.002 * TR.rpm) * (miss > 0 ? 3 : 1) : TR.crank ? 0.004 : 0;
 engG.position.set(sin(n * 0.11) * q * 2, sin(n * 0.137) * q * 2, 0);
 for (let i = 0, h = min(d, 0.05) / 2; i < 2; i++) {
  charm.va += (-90 * charm.a + ac.z * 5.5 + sin(n * 0.004) * 0.5 - charm.va * 1.1) * h;
  charm.a = clamp(charm.a + charm.va * h, -1.2, 1.2);
  charm.vb += (-90 * charm.b - ac.x * 5.5 - charm.vb * 1.1) * h;
  charm.b = clamp(charm.b + charm.vb * h, -1.2, 1.2);
  antenna.va += (-210 * antenna.a - ac.z * 7 - s * 0.8 - antenna.va * 2.2 + (rnd() - 0.5) * abs(s) * 6) * h;
  antenna.a = clamp(antenna.a + antenna.va * h, -0.7, 0.7);
 }
 charm.rotation.set(-charm.a, 0, -charm.b);
 antenna.rotation.x = -antenna.a;
 W.g.rotation.x = W.len * 8;
 weathering(d);
 paintwork.glass.u.uChar.value = CHAR.value * 0.5;
 drawRope(n);
 // smoke, exhaust, dust
 const e = P_.engine,
  vx = TR.v.x,
  vz = TR.v.z,
  F = TR.flame;
 wl(0, 1.3, -2.3, t4);
 F.x = t4.x;
 F.y = t4.y - 0.05;
 F.z = t4.z;
 F.k = TR.fire > 0.02 ? 0.45 + TR.fire * 0.75 : 0;
 if (e < 45 && (TR.on || TR.fire > 0 || e <= 0) && (smokeT -= d) < 0) {
  smokeT = 0.045 + 0.0016 * e;
  const dk = e < 25 || TR.fire > 0 ? 0.025 : 0.12;
  wl((rnd() - 0.5) * 1.1, 1.4, -2.2 - rnd() * 0.8, t2);
  puff(t2.x, t2.y, t2.z, {
   vx: vx * 0.35,
   vz: vz * 0.35,
   vy: 1.5 + rnd(),
   s: 0.35,
   g: 1.2,
   l: 1.8 + rnd(),
   a: 0.22 + (45 - e) * 0.006,
   r: dk,
   gn: dk,
   b: dk * 1.05
  });
 }
 if (TR.fire > 0.02 && rnd() < d * 12 * (0.3 + TR.fire)) {
  wl((rnd() - 0.5) * 1.2, 1.35, -1.6 - rnd() * 1.4, t2);
  puff(t2.x, t2.y, t2.z, {
   vx: vx * 0.8,
   vz: vz * 0.8,
   vy: 1.6 + rnd() * 1.4,
   s: 0.1 + 0.16 * TR.fire * rnd(),
   g: -0.1,
   l: 0.4,
   glow: 1.6,
   r: 1,
   gn: 0.36,
   b: 0.05
  });
 }
 if (TR.on && (exT -= d) < 0) {
  exT = lerp(0.22, 0.07, abs(TR.gas));
  for (const x of [-1.13, 1.13]) {
   wl(x, 3.14, 1.55, t2);
   puff(t2.x, t2.y, t2.z, {
    vx: vx * 0.5,
    vz: vz * 0.5,
    vy: 0.9 + TR.rpm,
    s: 0.16,
    g: 0.6,
    l: 0.9,
    a: 0.1 + 0.14 * abs(TR.gas) + (e < 30 ? 0.2 : 0),
    r: 0.05,
    gn: 0.05,
    b: 0.052
   });
   if (miss > 0 && rnd() < 0.3) puff(t2.x, t2.y, t2.z, {vx, vz, vy: 2.5, s: 0.22, g: 0.2, l: 0.14, glow: 5, r: 1, gn: 0.5, b: 0.12});
  }
 }
 if (TR.bOn)
  for (const x of [-1.13, 1.13])
   for (let i = 0; i < 4; i++) {
    const h = rnd(),
     k = i < 2 ? 1 : 0;
    wl(x + (rnd() - 0.5) * 0.05, 3.12 + h * (k ? 0.18 : 0.5), 1.57 + (rnd() - 0.5) * 0.05, t2);
    puff(t2.x, t2.y, t2.z, {
     vx: vx * 0.82,
     vz: vz * 0.82,
     vy: 2.6 + rnd() * 3.2,
     s: k ? 0.13 : 0.2 + 0.08 * rnd(),
     g: k ? -0.5 : -0.7,
     l: k ? 0.07 : 0.12 + 0.1 * rnd(),
     glow: k ? 3.2 : 2.6,
     r: k ? 0.25 : 1,
     gn: k ? 0.45 : 0.36,
     b: k ? 1 : 0.07
    });
   }
 if ((dustT -= d) < 0) {
  dustT = 0.05;
  for (const w of WH) {
   if (!w.n) continue;
   const sl = w.slip,
    k = abs(s) * 0.045 + sl * 0.16;
   if (rnd() > k * 1.3) continue;
   const c = DUST[w.s] || DUST.road;
   wl(w.x, 0.08, w.z + 0.35, t2);
   if (w.s === 'mud' && sl > 1.5) {
    for (let i = 0; i < 3; i++)
     puff(t2.x, t2.y + 0.1, t2.z, {
      vx: vx + fw.x * 0 + ez.x * sign(w.sp) * (3 + 3 * rnd()) + (rnd() - 0.5) * 1.5,
      vz: vz + ez.z * sign(w.sp) * (3 + 3 * rnd()) + (rnd() - 0.5) * 1.5,
      vy: 2 + rnd() * 3,
      s: 0.09 + rnd() * 0.1,
      g: 0,
      l: 0.8,
      a: 0.95,
      r: c[0],
      gn: c[1],
      b: c[2],
      gr: 9,
      dr: 0.3
     });
   } else
    puff(t2.x, t2.y, t2.z, {
     vx: vx * 0.25 + (rnd() - 0.5),
     vz: vz * 0.25 + (rnd() - 0.5),
     vy: 0.5 + rnd() * 0.5 + sl * 0.1,
     s: 0.4,
     g: 1.5,
     l: 1.5,
     a: min(0.34, 0.08 + k * 0.3) * (w.s === 'road' ? 0.45 : 1),
     r: c[0],
     gn: c[1],
     b: c[2]
    });
  }
 }
}
place();
