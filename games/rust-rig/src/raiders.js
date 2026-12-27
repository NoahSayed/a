// People with guns. They hold up the road, chase the truck, climb on to it, steal its petrol, and fight each other's enemies.
// They warn before they shoot, they need to see you, and some of them would rather live than win.
import {wayIn, pull as pull_} from './doors.js';
import {feetOf} from './bodies.js';
import {glare} from './fx.js';
import {litres, drain} from './cargo.js';
import {truckHit} from './chase.js';
import {V, G, sin, cos, atan2, hypot, min, max, abs, PI, floor, clamp, lerp, smooth, ease, wrap, rnd, pick} from './core.js';
import * as World from './world.js';
import * as Look from './look.js';
import * as Props from './props.js';
import * as Cars from './cars.js';
import {makeBody, warmGangs} from './body.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {TR, SEATS} from './truck.js';
import {S} from './sound.js';
import {rumble} from './input.js';
import {live, hurt, startGrab, tally, knock} from './players.js';
import {hurtM, M, noise} from './monsters.js';
import {smash} from './breaks.js';
const {ground, collide, los, route, near, segHit, roadX, inside} = World;
// ---- tuning: everything that decides how hard they are ----
export const RT = {
 hp: 100,
 walk: 1.5,
 run: 4.5,
 r: 0.3,
 see: 0.85,
 seeDark: 0.36,
 seeTruck: 1.35,
 cone: 1.25,
 hearEngine: 26, // how far they notice, times G.vis
 warn: 1.25,
 settle: 0.42,
 aimStart: 3.2,
 aimBest: 1,
 aimTime: 2.6, // seconds of aiming before the first shot, spread multipliers
 spreadMove: 0.55,
 shooters: [0, 1, 2, 2, 2],
 missBy: 0.75,
 dmg: [0, 0.95, 0.9, 0.82, 0.75], // people allowed to shoot to hit at once, by number of players
 count: [0, 0.5, 0.75, 0.9, 1], // share of a camp's posts that is filled, by number of players
 hurtAt: 0.38,
 fleeChance: 0.45,
 surrender: 0.5, // morale
 stopTime: 8,
 stopFrom: 58,
 dealTime: 22,
 fuelWant: 20,
 scrapWant: 2,
 siphonRate: 2.4,
 siphonMax: 26,
 siphonAlone: 15,
 siphonAfter: 14,
 siphonEvery: 150, // litres a second, most taken, metres without anybody, seconds parked, seconds between
 carHurt: 0.8,
 board: 9,
 ramEvery: 10,
 loseAt: 150,
 awake: 12,
 bindAt: 95
};
export const RW = {
 pistol: {d: 13, sp: 0.03, rate: 0.3, burst: [1, 3], rest: 1.3, mag: 8, rel: 1.7, rg: 34, long: false, v: 1},
 revolver: {d: 22, sp: 0.028, rate: 0.62, burst: [1, 2], rest: 1.7, mag: 6, rel: 2.5, rg: 36, long: false, v: 1.1},
 shotgun: {d: 8, n: 7, sp: 0.075, rate: 0.95, burst: [1, 2], rest: 1.9, mag: 4, rel: 2.6, rg: 19, long: true, v: 1.3},
 sawn: {d: 8, n: 7, sp: 0.11, rate: 0.5, burst: [1, 2], rest: 2.2, mag: 2, rel: 2.2, rg: 13, long: false, v: 1.4},
 smg: {d: 7.5, sp: 0.045, rate: 0.1, burst: [4, 8], rest: 1.7, mag: 24, rel: 2.3, rg: 30, long: true, v: 0.9},
 rifle: {d: 20, sp: 0.017, rate: 0.7, burst: [1, 3], rest: 1.6, mag: 6, rel: 2.6, rg: 60, long: true, v: 1.3},
 lmg: {d: 8.5, sp: 0.06, rate: 0.11, burst: [9, 16], rest: 2.5, mag: 60, rel: 4.2, rg: 44, long: true, v: 1.5},
 sniper: {d: 38, sp: 0.007, rate: 1.6, burst: [1, 1], rest: 2.8, mag: 4, rel: 3, rg: 90, long: true, v: 1.6}
};
const GUNS = ['rifle', 'shotgun', 'pistol', 'smg', 'revolver', 'rifle', 'sawn', 'smg'];
export const RA = [];
Object.assign(RA, {deal: null, auto: true, light: null, camps: [], chase: null, pay, refuse});
const v1 = new V.Vector3(),
 v2 = new V.Vector3(),
 v3 = new V.Vector3(),
 v4 = new V.Vector3(),
 hA = new V.Vector3(),
 hB = new V.Vector3(),
 q1 = new V.Quaternion(),
 MU = new V.Vector3(),
 DR = new V.Vector3(),
 AO = {},
 DROP = new V.Euler(0, 0, 0, 'YXZ');
const nP = () => clamp(live().length || 1, 1, 4),
 vis = () => min(75, G.vis ?? 60),
 carsOf = () => Cars.CARS || [],
 say = (t, k = 2.6) => G.say?.(t, k);
/** which gang holds this stretch of road */
export const GANGS = {salt: 'Saltbacks', timber: 'Timber Kings', toll: 'The Toll'};
export const gangAt = s => {
 const n = World.placeAt?.(s) || '';
 return /city|market|car park|police|flyover|old town|river|bridge|border gate|mountain inn/i.test(n)
  ? 'toll'
  : /forest|cabin|logging|mud road|hollow|tree line|snow|ice|pass|mountain/i.test(n)
    ? 'timber'
    : 'salt';
};
const HP = {normal: 100, heavy: 175, boss: 230, thrower: 90};
const shout = r => {
 (S.shout || ((x, z) => S.growl(x, z, 0.35)))(r.x, r.z);
};
// ---- bodies and guns are kept and reused ----
const bodies = [],
 guns = {};
let spotL = null,
 beamL = null;
function fallbackGun(id) {
 const g = new V.Group(),
  L = RW[id]?.long,
  m = Look.M.steel,
  w = Look.M.wood,
  b = (sx, sy, sz, x, y, z, mt, rx = 0) => {
   const q = new V.Mesh(new V.BoxGeometry(sx, sy, sz), mt);
   q.position.set(x, y, z);
   q.rotation.x = rx;
   g.add(q);
  };
 if (L) {
  b(0.04, 0.065, 0.26, 0, 0.055, -0.08, m);
  b(0.022, 0.022, 0.44, 0, 0.07, -0.4, m);
  b(0.045, 0.045, 0.22, 0, 0.04, -0.33, w);
  b(0.04, 0.085, 0.27, 0, 0.02, 0.2, w, -0.12);
  b(0.033, 0.1, 0.045, 0, 0, 0, w, 0.25);
  g.userData = {muzzle: new V.Vector3(0, 0.07, -0.63), hand2: new V.Vector3(0, 0.03, -0.33)};
 } else {
  b(0.028, 0.034, 0.2, 0, 0.07, -0.06, m);
  b(0.03, 0.11, 0.04, 0, 0, 0.01, w, 0.18);
  g.userData = {muzzle: new V.Vector3(0, 0.07, -0.17), hand2: null};
 }
 return g;
}
function gunOf(id) {
 const a = (guns[id] ??= []);
 let g = a.find(q => !q.by);
 if (!g) {
  const mk = Props.gunMesh?.(id, 1) || fallbackGun(id);
  g = new V.Group();
  g.add(mk);
  g.u = mk.userData?.muzzle ? mk.userData : {muzzle: new V.Vector3(0, 0.07, -0.5), hand2: null};
  g.traverse(o => {
   if (o.isMesh) o.castShadow = false;
  });
  Look.scene.add(g);
  a.push(g);
 }
 g.visible = true;
 return g;
}
const newBody = (i, gang = 'salt', rank = 'normal') => {
 const b = makeBody('raider', {tint: i % 4, gang, rank});
 b.show(false);
 b.look = gang + rank + (i % 4);
 bodies.push(b);
 return b;
};
export function poolRaiders(n = 8) {
 warmGangs();
 for (let i = bodies.length; i < n; i++) {
  const b = newBody([0, 1, 3][i % 3]);
  b.far(true);
  b.far(false);
 }
 for (const id in RW) {
  const g = gunOf(id);
  g.visible = false;
 }
 if (!spotL) {
  spotL = new V.SpotLight('#ffe6b8', 0, 70, 0.16, 0.55, 1.1);
  spotL.castShadow = false;
  Look.scene.add(spotL, spotL.target);
  if (Look.beam) {
   beamL = Look.beam(26, 2.1, 0.05);
   beamL.visible = false;
   Look.scene.add(beamL);
  }
 }
}
let serial = 0;
export function spawnRaider(x, z, o = {}) {
 const n = serial++,
  gang = o.gang || gangAt(-z),
  rank = o.rank || 'normal',
  gun = rank === 'heavy' ? 'shotgun' : rank === 'boss' ? (-z > 345 ? 'lmg' : 'rifle') : o.gun || GUNS[(n * 5 + 3) % GUNS.length],
  w = RW[gun] || RW.pistol,
  r = {
   t: 'raider',
   x,
   z,
   yaw: o.yaw || 0,
   s: o.s || (o.car ? (o.seat ? 'ride' : 'drive') : 'idle'),
   hp: HP[rank] * (G.mod?.hp || 1),
   thr: 3 + rnd() * 5,
   vx: 0,
   vz: 0,
   spd: 0,
   ph: rnd() * 6,
   b: null,
   gun,
   gm: null,
   looted: false,
   look: rank === 'heavy' ? 1 : rank === 'boss' ? 2 : rank === 'thrower' ? 3 : [0, 1, 3][n % 3],
   post: o.post || null,
   home: {x, z, yaw: o.yaw || 0},
   cs: o.cs || null,
   car: o.car || null,
   seat: o.seat ?? -1,
   tgt: null,
   tk: rnd() * 0.2,
   wait: 0,
   at: 0,
   age: 0,
   mag: w.mag,
   burst: 0,
   cd: 0,
   rel: -1,
   rec: 0,
   warm: 0,
   seen: 0,
   gt: 0,
   goal: null,
   role: 'hold',
   cov: null,
   pk: 0,
   pkT: 0,
   stuck: 0,
   side: 1,
   low: 1,
   cr: 0,
   kn: 0,
   up: 0,
   nerve: rnd() * (TR.look.front === 4 ? 0.6 : 1),
   voice: 2 + rnd() * 4,
   bang: 0,
   hits: 0,
   rt: 0,
   jaw: 0,
   fuel: 0,
   on: false,
   lx: 0,
   lz: 0,
   pt: 0,
   hush: 0,
   ...o,
   w,
   gang,
   rank
  };
 if (r.car) {
  r.car.who ??= [];
  r.car.who[r.seat] = r;
  r.x = r.car.p.x;
  r.z = r.car.p.z;
 }
 RA.push(r);
 return r;
}
function bind(r) {
 const key = r.gang + r.rank + r.look;
 let b = bodies.find(q => !q.by && q.look === key);
 if (!b) {
  if (bodies.length >= RT.awake + 6) {
   const i = bodies.findIndex(q => !q.by);
   if (i < 0) return false;
   Look.scene.remove(bodies[i].mesh);
   bodies.splice(i, 1);
  }
  b = newBody(r.look, r.gang, r.rank);
 }
 b.by = r;
 r.b = b;
 b.show(true);
 b.far(false);
 r.gm = gunOf(r.gun);
 r.gm.by = r;
 r.gm.fall = 0;
 b.anim({x: r.x, y: ground(r.x, r.z), z: r.z, yaw: r.yaw});
 return true;
}
export const dropRaider = r => drop(r);
function drop(r) {
 if (r.b) {
  r.b.pin(11, null);
  r.b.show(false);
  r.b.by = null;
  r.b = null;
 }
 if (r.gm) {
  r.gm.visible = false;
  r.gm.by = null;
  r.gm = null;
 }
}
export function clearRaiders() {
 for (const r of RA) drop(r);
 RA.length = 0;
 RA.deal = null;
 RA.camps.length = 0;
 RA.chase = null;
 RA.light = null;
 clearHazards();
 for (const t of torches) t.visible = false;
 quietT = 0;
 sipT = RT.siphonEvery * 0.4;
 if (spotL) spotL.intensity = 0;
 if (beamL) beamL.visible = false;
 for (const c of World.CAMPS || [])
  if (c.bar?.c) {
   c.bar.c.off = false;
   c.bar.up = 0;
   if (c.bar.g) c.bar.g.rotation.z = c.bar.rz ?? 0;
  }
}
/** fill every camp further on than s0 */
export function stageRaiders(s0 = -1e9) {
 const n = nP();
 for (const c of World.CAMPS || []) {
  if (c.s <= s0 || RA.camps.some(q => q.camp === c)) continue;
  const cs = {camp: c, st: 'calm', t: 0, squad: [], want: null, told: 0, near: 0, lost: 0};
  RA.camps.push(cs);
  const gang = gangAt(c.s),
   k = clamp(Math.round(c.posts.length * RT.count[n] * (c.kind === 'fort' ? 1 : 0.9)), 2, c.posts.length);
  for (let i = 0; i < k; i++) {
   const p = c.posts[i];
   cs.squad.push(
    spawnRaider(p.x, p.z, {
     yaw: p.yaw || 0,
     post: p,
     cs,
     gang,
     rank: ['normal', 'boss', 'thrower', 'heavy', 'normal', 'normal', 'thrower', 'normal'][i % 8],
     gun: c.kind === 'block' ? ['shotgun', 'rifle', 'pistol', 'smg', 'revolver', 'rifle', 'sawn', 'smg'][i % 8] : GUNS[(i * 3 + 1) % 8]
    })
   );
  }
  if (Cars.addCar && c.cars) for (const q of c.cars) Cars.addCar(q.type, q.x, q.z, q.yaw, {gang});
 }
}
// ---- hurting them ----
const blood = (r, n) => {
 const p = r.b.p[1];
 Look.burst(n, p.x, p.y, p.z, 1.6, {s: 0.13, g: 0.6, l: 0.5, a: 0.5, r: 0.085, gn: 0.008, b: 0.006, up: 0.6, gr: 4});
};
export const downable = r => r.b && r.s !== 'dead' && r.s !== 'off';
/** n damage, (ix,iz) push. at = body point 0-16 if known: 2 is the head */
export function hurtRaider(r, n, ix = 0, iz = 0, heavy = false, up = 1.4, at = -1) {
 if (!r.b || r.s === 'off') return;
 const f = hypot(ix, iz);
 if (r.s === 'dead') {
  r.b.ragStart(ix * 0.45, 1, iz * 0.45);
  blood(r, 1);
  return;
 }
 r.hp -= n * (at === 2 ? 2.1 : at > 2 ? 0.8 : 1);
 blood(r, heavy ? 6 : 2);
 S.thud(r.x, r.z, 0.6);
 alarm(r, true);
 const held = r.s === 'grab' || r.s === 'drag';
 if (r.hp <= 0) {
  die(r, ix, iz, up, at);
  return;
 }
 if (r.s === 'surrender') {
  r.up = 1;
  r.b.flinch(ix, iz, 0.7, at);
  return;
 }
 if (r.car && (r.s === 'drive' || r.s === 'ride')) {
  r.b.flinch(ix, iz, 0.9, at);
  r.hush = 1.2;
  return;
 }
 if (held || (heavy && f > 3.6 && rnd() < 0.7)) {
  knockR(r, ix * 0.7, up, iz * 0.7, 1.5);
  return;
 }
 r.b.flinch(ix, iz, heavy ? 1.1 : 0.8, at < 0 ? pick([1, 1, 0, 4, 7, 10, 13]) : at);
 r.wait = max(r.wait, heavy ? 0.7 : 0.4);
 r.warm = min(r.warm, 0.3);
 r.burst = 0;
 if (r.cov && r.s === 'cover' && rnd() < 0.5) r.cov.bad = true;
 if (!r.on && !r.morale && r.hp < HP[r.rank] * RT.hurtAt && r.rank !== 'boss') {
  r.morale = true;
  const left = r.cs ? r.cs.squad.filter(q => downable(q) && q.s !== 'flee' && q.s !== 'surrender').length : 1;
  if (r.nerve < RT.surrender * (left < 3 ? 1 : 0.45) && nearest(r, 16)) give(r);
  else if (r.nerve < RT.surrender + RT.fleeChance * (left < 3 ? 1 : 0.6)) {
   r.s = 'flee';
   r.gt = 20;
  } else r.role = 'hold';
 }
}
function die(r, ix, iz, up, at) {
 leaveCar(r);
 const vx = r.on ? TR.v.x : r.vx,
  vz = r.on ? TR.v.z : r.vz,
  big = min(1, hypot(ix, iz) / 5);
 r.on = false;
 if (r.s === 'grab' && r.tgt?.gr) r.tgt = null;
 r.s = 'dead';
 r.age = 0;
 r.tgt = null;
 G.rkills = (G.rkills || 0) + 1;
 tally('r');
 r.b.pin(11, null);
 r.b.ragStart(vx + ix * 0.55, up * 0.7 + 0.3, vz + iz * 0.55, {
  i: at >= 0 ? at : rnd() < 0.5 ? 1 : pick([3, 6]),
  x: ix * (0.6 + big * 0.5),
  y: 1,
  z: iz * (0.6 + big * 0.5)
 });
 fallGun(r);
 S.growl(r.x, r.z, 0.45);
 if (r.fuel > 0) {
  r.b.carryFuel = 0;
 }
}
/** knocked off their feet; used by the truck, cars and people pushing them off */
export function knockR(r, vx, vy, vz, t = 1.4) {
 if (!r.b || r.s === 'dead' || r.s === 'off') return;
 leaveCar(r);
 r.b.pin(11, null);
 r.on = false;
 r.s = 'rag';
 r.tgt = null;
 r.rt = t;
 r.b.ragStart(vx, vy, vz);
 r.warm = 0;
 r.rel = -1;
}
function leaveCar(r) {
 const c = r.car;
 if (!c) return;
 if (c.who) c.who[r.seat] = undefined;
 if (r.seat === 0) {
  c.gas = 0;
  c.steer = 0;
  c.hand = false;
 }
 const s = c.seats?.[r.seat] || c.seats?.[0];
 if (s?.out && c.toWorld) {
  c.toWorld(v1.set(s.out[0], 0, s.out[1]), v1);
  r.x = v1.x;
  r.z = v1.z;
 }
 r.vx = c.v?.x || 0;
 r.vz = c.v?.z || 0;
 r.car = null;
 r.seat = -1;
}
function give(r) {
 r.s = 'surrender';
 r.age = 0;
 r.tgt = null;
 if (!r.cryd) {
  r.cryd = true;
  say(pick(['"Don\'t shoot! I\'m done!"', '"All right! Take it!"', '"Enough! Enough!"']));
  shout(r);
 }
 fallGun(r);
}
function fallGun(r) {
 const g = r.gm;
 if (!g || g.fall) return;
 g.fall = 1;
 g.vy = 1.2;
 g.vx = (r.vx || 0) * 0.5 + (rnd() - 0.5) * 1.6;
 g.vz = (r.vz || 0) * 0.5 + (rnd() - 0.5) * 1.6;
 g.wr = (rnd() - 0.5) * 7;
}
function stepGun(g, d) {
 if (g.fall !== 1) return;
 g.vy -= 9.8 * d;
 const p = g.position;
 p.x += g.vx * d;
 p.y += g.vy * d;
 p.z += g.vz * d;
 TR.pushPoint?.(p, 0.06);
 g.rotateY(g.wr * d);
 const y = ground(p.x, p.z) + 0.045;
 if (p.y < y) {
  p.y = y;
  if (g.vy < -1.5) {
   g.vy *= -0.25;
   g.vx *= 0.5;
   g.vz *= 0.5;
  } else {
   g.fall = 2;
   DROP.setFromQuaternion(g.quaternion);
   g.quaternion.setFromEuler(DROP.set(0, DROP.y, PI / 2));
  }
 }
}
/** a shot or cone from somebody: hits every raider inside it, like the shotgun does with the infected. Returns how many */
export function coneHit(x, z, yaw, range, cone, dmg, push = 7, heavy = true) {
 let n = 0;
 for (const r of RA) {
  if (!downable(r)) continue;
  const dx = r.x - x,
   dz = r.z - z,
   e = hypot(dx, dz);
  if (e > range || abs(wrap(atan2(-dx, -dz) - yaw)) > cone + 0.35 / max(e, 0.5) || !los(x, z, r.x, r.z)) continue;
  const k = 1 - e / (range * 1.3);
  hurtRaider(r, dmg * k, -sin(yaw) * push * k, -cos(yaw) * push * k, heavy);
  n++;
 }
 return n;
}
/** one bullet: nearest raider on the ray within `len`, or null. out = {r,at,t} */
export function rayHit(o, dir, len, out = {}) {
 out.r = null;
 let b = len;
 for (const r of RA) {
  if (!downable(r)) continue;
  const p = r.b.p,
   cx = p[1].x - o.x,
   cy = p[1].y - o.y,
   cz = p[1].z - o.z,
   t0 = cx * dir.x + cy * dir.y + cz * dir.z;
  if (t0 < -1 || t0 > b + 1.2 || cx * cx + cy * cy + cz * cz - t0 * t0 > 1.7) continue;
  for (let i = 0; i < 15; i++) {
   const q = p[i],
    x = q.x - o.x,
    y = q.y - o.y,
    z = q.z - o.z,
    t = x * dir.x + y * dir.y + z * dir.z;
   if (t < 0 || t > b) continue;
   const e = x * x + y * y + z * z - t * t,
    R = i === 2 ? 0.14 : i < 2 ? 0.21 : 0.11;
   if (e < R * R) {
    b = t;
    out.r = r;
    out.at = i;
    out.t = t;
   }
  }
 }
 return out.r ? out : null;
}
// ---- noticing ----
/** same idea as monsters.noise: a sound at x,z heard r metres away */
export function hearRaiders(x, z, r) {
 for (const o of RA) {
  if (!downable(o) || o.car || o.s === 'surrender' || o.s === 'flee') continue;
  const e = hypot(o.x - x, o.z - z);
  if (e > r) continue;
  if (r > 40 && e < 40 && o.s === 'idle' && (!o.cs || o.cs.st === 'calm')) o.sus = 6;
  if (o.s === 'idle' || (o.s === 'hunt' && !o.tgt)) {
   o.goal ??= {x: 0, z: 0};
   o.goal.x = x;
   o.goal.z = z;
   o.gt = 7;
   o.look0 = atan2(-(x - o.x), -(z - o.z));
  }
 }
}
function alarm(r, shot) {
 const cs = r.cs;
 if (cs && cs.st !== 'fight') {
  if (cs.st === 'paid' && !shot) return;
  startFight(cs);
 } else if (!cs && r.s === 'idle') {
  r.s = 'hunt';
  r.gt = 9;
 }
}
function nearest(r, R) {
 let b = null,
  e0 = R;
 for (const p of live()) {
  if (p.mode === 'down') continue;
  const e = hypot(p.x - r.x, p.z - r.z);
  if (e < e0) {
   e0 = e;
   b = p;
  }
 }
 return b;
}
const inTruck = p => p.mode === 'seat' || (p.mode === 'move' && p.seat >= 0) || (p.mode === 'grab' && p.seat >= 0);
// how clearly can this raider see that person: 0 = not at all
function sees(r, p, e) {
 const tr = inTruck(p);
 let R =
  vis() * (tr ? (TR.lights || TR.on ? RT.seeTruck : 0.8) : p.lamp || G.flash > 0.3 ? RT.see : RT.seeDark * (p.cr ? 0.6 : 1)) * (1 - 0.4 * (G.storm || 0));
 if (tr) R *= TR.look.paint === 2 ? 0.68 : TR.look.paint === 1 && -TR.p.z < 345 ? 0.62 : TR.look.paint === 3 && !TR.hot ? 0.5 : 1;
 if (r.torch && e < 17 && abs(wrap(atan2(-(p.x - r.x), -(p.z - r.z)) - r.yaw - (r.hy || 0))) < 0.24) R = max(R, 18);
 if (e > R) return 0;
 const calm = r.s === 'idle' && (!r.cs || r.cs.st === 'calm');
 if (calm) {
  const a = abs(wrap(atan2(-(p.x - r.x), -(p.z - r.z)) - r.yaw - (r.hy || 0)));
  if (a > RT.cone && !(tr && TR.on && e < min(RT.hearEngine, vis())) && e > 2.2) return 0;
 }
 if (!los(r.x, r.z, p.x, p.z)) return 0;
 return clamp(1.25 - e / R, 0.15, 1);
}
// pick somebody to deal with, now and then rather than every frame
function think(r) {
 let best = null,
  bs = 0;
 for (const p of live()) {
  if (p.mode === 'down' || p.mode === 'drag') continue;
  const e = hypot(p.x - r.x, p.z - r.z),
   k = sees(r, p, e);
  if (!k) continue;
  let sc = k * (1.6 - min(1.4, e / 50)) + (p === r.tgt ? 0.35 : 0) + (p.mode === 'foot' ? 0.15 : 0) + (p.seat > 1 ? 0.12 : 0);
  if (sc > bs) {
   bs = sc;
   best = p;
  }
 }
 let inf = null,
  id = 13;
 for (const m of M) {
  if (!m.b || m.s === 'dead' || m.s === 'off' || (m.s === 'idle' && m.t !== 'runner')) continue;
  const e = hypot(m.x - r.x, m.z - r.z);
  if (e < id && los(r.x, r.z, m.x, m.z)) {
   id = e;
   inf = m;
  }
 }
 r.inf = inf;
 const calm = r.s === 'idle' && (!r.cs || r.cs.st === 'calm');
 if (calm) {
  r.seen = best ? min(1.2, r.seen + bs * 0.5) : max(0, r.seen - 0.06);
  if (r.seen < 0.45 && !(r.cs && best && inTruck(best))) best = null;
 }
 if (!best && r.tgt && !calm && !r.car && r.voice < 3) {
  r.voice = 6 + rnd() * 5;
  shout(r);
  if (rnd() < 0.6) say(pick(['"Where did they go?"', '"Spread out! Find them!"', '"Check behind the wrecks!"', '"I lost them!"']), 2);
 }
 if (inf && (!best || id < 7 || r.calmly)) {
  r.foe = inf;
 } else r.foe = null;
 if (best !== r.tgt) {
  if (best && best !== r.last) r.warm = min(r.warm, 0.5);
  r.tgt = best;
  if (best) r.last = best;
 }
 if (best) {
  r.lsT = G.t;
  r.srch = 0;
  r.gvx = best.vx || 0;
  r.gvz = best.vz || 0;
  r.gt = 9;
  r.goal ??= {x: 0, z: 0};
  r.goal.x = best.x;
  r.goal.z = best.z;
 }
}
// ---- cover ----
const SP = {x: 0, z: 0, sc: -1, px: 0, pz: 0, low: false};
let cR = null,
 cT = null;
function tryC(x, z, cx, cz, low) {
 const r = cR,
  t = cT,
  e = hypot(x - r.x, z - r.z),
  f = hypot(x - t.x, z - t.z);
 if (e > 15 || f < 5.5 || f > max(12, min(26, r.w.rg * 0.8))) return;
 for (const o of RA) if (o !== r && o.cov && o.b && hypot(o.cov.x - x, o.cov.z - z) < 1.3) return;
 if (TR.near(x, z, 0.5) || inside(x, z) !== inside(r.x, r.z)) return;
 let sc = 1 - e / 16 - abs(f - min(15, r.w.rg * 0.55)) / 30 + rnd() * 0.15 + (low ? 0.12 : 0);
 if (r.role === 'flank') sc += 0.25 * abs(wrap(atan2(-(x - t.x), -(z - t.z)) - atan2(-(r.x - t.x), -(r.z - t.z)))) - 0.1;
 if (sc <= SP.sc) return;
 if (!low && los(x, z, t.x, t.z)) return;
 SP.sc = sc;
 SP.x = x;
 SP.z = z;
 SP.low = low;
 // where to lean out: a step to either side, whichever sees the target
 const dx = (t.x - x) / f,
  dz = (t.z - z) / f;
 SP.px = x;
 SP.pz = z;
 if (!low)
  for (const s of r.nerve < 0.5 ? [1, -1] : [-1, 1])
   for (const q of [0.75, 1.25]) {
    const X = x - dz * s * q,
     Z = z + dx * s * q;
    if (los(X, Z, t.x, t.z)) {
     SP.px = X;
     SP.pz = Z;
     return;
    }
   }
}
function probeC(w) {
 if (w.off || (w.brk && w.brk.kind === 'pane')) return;
 const t = cT,
  cx = w.box ? (w.x0 + w.x1) / 2 : w.x,
  cz = w.box ? (w.z0 + w.z1) / 2 : w.z,
  sz = w.box ? min(w.x1 - w.x0, w.z1 - w.z0) : w.r * 2;
 if (sz < 0.34 || (w.box && max(w.x1 - w.x0, w.z1 - w.z0) > 14)) return;
 if (!w.box) {
  const a = atan2(cx - t.x, cz - t.z);
  tryC(cx + sin(a) * (w.r + 0.42), cz + cos(a) * (w.r + 0.42), cx, cz, !w.tall);
  return;
 }
 const m = 0.42;
 for (let i = 0; i < 4; i++) {
  const X = i & 1 ? w.x1 : w.x0,
   Z = i & 2 ? w.z1 : w.z0,
   sx = i & 1 ? 1 : -1,
   z2 = i & 2 ? 1 : -1;
  tryC(X + sx * m, Z - z2 * 0.35, cx, cz, !w.tall);
  tryC(X - sx * 0.35, Z + z2 * m, cx, cz, !w.tall);
 }
}
let coverT = 0;
function findCover(r, t) {
 SP.sc = -1;
 cR = r;
 cT = t;
 if (r.cs) for (const p of r.cs.camp.posts) if (p.cover) tryC(p.x, p.z, p.x, p.z, true);
 near(r.z - 14, r.z + 14, probeC);
 cR = cT = null;
 if (SP.sc < 0) return null;
 const c = (r.cov ??= {});
 c.x = SP.x;
 c.z = SP.z;
 c.px = SP.px;
 c.pz = SP.pz;
 c.low = SP.low;
 return c;
}
// ---- walking ----
function go(r, g, v, d, face) {
 const to = route(r, g);
 let dx = to.x - r.x,
  dz = to.z - r.z;
 const e = hypot(dx, dz);
 if (e < 0.1) {
  r.spd = 0;
  return hypot(g.x - r.x, g.z - r.z);
 }
 dx /= e;
 dz /= e;
 if (r.stuck > 0) {
  r.stuck -= d;
  const s = r.side,
   x = dx * 0.2 - dz * s,
   z = dz * 0.2 + dx * s;
  dx = x;
  dz = z;
 }
 for (const o of RA)
  if (o !== r && o.b && o.s !== 'dead' && !o.car) {
   const ax = r.x - o.x,
    az = r.z - o.z,
    l = ax * ax + az * az;
   if (l < 1.2 && l > 0.001) {
    const k = 0.5 / sqrt_(l);
    dx += ax * k;
    dz += az * k;
   }
  }
 // round the truck, not through it
 if (TR.near(r.x, r.z, 1.1) && !r.atTruck) {
  const a = TR.toLocal(v3.set(r.x, TR.p.y, r.z), v3),
   ax = a.x,
   az = a.z,
   b = TR.toLocal(v3.set(g.x, TR.p.y, g.z), v3);
  if (ax * b.x < 0 || abs(ax) < 1.2) {
   const end = az < 1 ? TR.z0 - 1.3 : TR.z1 + 1.3,
    w = TR.toWorld(v3.set((abs(az - end) < 1 ? Math.sign(b.x) || 1 : Math.sign(ax) || 1) * 2, TR.p.y - TR.p.y, end), v3),
    l = hypot(w.x - r.x, w.z - r.z) || 1;
   dx = (w.x - r.x) / l;
   dz = (w.z - r.z) / l;
  }
 }
 const ox = r.x,
  oz = r.z,
  k = ease(9, d);
 r.vx += (dx * v - r.vx) * k;
 r.vz += (dz * v - r.vz) * k;
 r.x += r.vx * d;
 r.z += r.vz * d;
 collide(r, RT.r);
 Cars.pushOutCars?.(r, RT.r);
 const real = hypot(r.x - ox, r.z - oz);
 r.spd = lerp(r.spd, real / max(d, 0.001), ease(12, d));
 if (real < v * d * 0.3 && r.stuck <= 0) {
  r.stuck = 0.8;
  r.side = rnd() < 0.5 ? 1 : -1;
 }
 if (face === undefined) turn(r, atan2(-r.vx, -r.vz), d, 9);
 else turn(r, face, d, 8);
 return hypot(g.x - r.x, g.z - r.z);
}
const sqrt_ = Math.sqrt,
 turn = (r, a, d, k = 6) => {
  r.yaw = wrap(r.yaw + wrap(a - r.yaw) * ease(k, d));
 },
 stop = (r, d) => {
  const k = ease(10, d);
  r.vx -= r.vx * k;
  r.vz -= r.vz * k;
  r.spd *= 1 - ease(12, d);
 };
// ---- shooting ----
const aimPt = (r, o) => {
 const t = r.foe || r.aimAt;
 if (r.foe) {
  const p = r.foe.b?.p[1];
  return p ? o.copy(p) : o.set(r.foe.x, ground(r.foe.x, r.foe.z) + 1.2, r.foe.z);
 }
 if (r.tyre) {
  const w = WH[r.tyre];
  return TR.toWorld(o.set(w[0], w[1], w[2]), o);
 }
 const p = r.tgt;
 if (p) {
  const b = p.body.p;
  return inTruck(p) && p.seat < 2 ? o.copy(b[1]) : o.lerpVectors(b[1], b[0], 0.25);
 }
 return t ? o.set(t.x, t.y ?? ground(t.x, t.z) + 1.4, t.z) : o.set(r.x - sin(r.yaw) * 9, ground(r.x, r.z) + 1.3, r.z - cos(r.yaw) * 9);
};
const WH = {fl: [-1.35, 0.6, -2.3], fr: [1.35, 0.6, -2.3], rl: [-1.35, 0.6, 3.3], rr: [1.35, 0.6, 3.3]};
let segA = 0,
 segB = 0,
 segC = 0,
 segD = 0,
 segY = 0,
 segBest = 1,
 segW = null;
const segCar = w => {
  if (w.brk || w.r < 0.12) return;
  const t = segHit(segA, segB, segC, segD, w);
  if (t && t < segBest) {
   segBest = t;
   segW = w;
  }
 },
 segCb = w => {
  if (!w.tall && segY > 1.15) return;
  const t = segHit(segA, segB, segC, segD, w);
  if (t && t < segBest) {
   segBest = t;
   segW = w;
  }
 };
// is one of their own in the way?
function friendIn(r, ax, az, bx, bz) {
 const dx = bx - ax,
  dz = bz - az,
  l = dx * dx + dz * dz || 1;
 for (const o of RA) {
  if (o === r || !o.b || o.s === 'dead' || o.s === 'off') continue;
  const t = ((o.x - ax) * dx + (o.z - az) * dz) / l;
  if (t < 0.02 || t > 1) continue;
  if (hypot(ax + dx * t - o.x, az + dz * t - o.z) < 0.5) return true;
 }
 return false;
}
// the truck's box in its own space, for bullets: entry 0..1 or 0
function truckSeg(a, b) {
 TR.toLocal(v3.copy(a), v3);
 TR.toLocal(v4.copy(b), v4);
 let t0 = 0,
  t1 = 1;
 const lo = [TR.x0 + 0.1, 0.35, TR.z0],
  hi = [TR.x1 - 0.1, 2.62, TR.z1],
  A = [v3.x, v3.y, v3.z],
  D = [v4.x - v3.x, v4.y - v3.y, v4.z - v3.z];
 hi[1] = max(A[1] + D[1] * 0, 0) > 0 ? 2.62 : 2.62;
 for (let i = 0; i < 3; i++) {
  if (abs(D[i]) < 1e-6) {
   if (A[i] < lo[i] || A[i] > hi[i]) return 0;
   continue;
  }
  let u = (lo[i] - A[i]) / D[i],
   w = (hi[i] - A[i]) / D[i];
  if (u > w) {
   const q = u;
   u = w;
   w = q;
  }
  if (u > t0) t0 = u;
  if (w < t1) t1 = w;
  if (t0 > t1) return 0;
 }
 return max(t0, 0.001);
}
const impact = (x, y, z, k) =>
 Look.impact ? Look.impact(x, y, z, k) : Look.burst(2, x, y, z, 1.4, {s: 0.09, g: 0.6, l: 0.45, a: 0.4, r: 0.13, gn: 0.12, b: 0.1});
const trace = (a, x, y, z) => {
 if (Look.tracer) Look.tracer(a.x, a.y, a.z, x, y, z);
 else
  Look.puff(a.x + DR.x * 2, a.y + DR.y * 2, a.z + DR.z * 2, {
   vx: DR.x * 70,
   vy: DR.y * 70,
   vz: DR.z * 70,
   s: 0.035,
   g: 0,
   l: 0.16,
   glow: 5,
   r: 1,
   gn: 0.7,
   b: 0.35,
   dr: 0
  });
};
const canHit = r => {
 const k = RT.shooters[nP()];
 let n = 0;
 for (const o of RA) if (o !== r && o.token > G.t) n++;
 return n < k;
};
function fire(r, d) {
 const w = r.w,
  g = r.gm;
 if (!g || r.mag <= 0) return;
 MU.copy(g.u.muzzle).applyQuaternion(g.quaternion).add(g.position);
 aimPt(r, v2);
 const dist = MU.distanceTo(v2);
 r.mag--;
 r.rec = 1;
 r.age0 = G.t;
 if (S.gun) S.gun(r.gun, r.x, r.z);
 else S.shot(r.x, r.z);
 DR.subVectors(v2, MU).normalize();
 if (Look.muzzle) Look.muzzle(MU.x, MU.y, MU.z, DR.x, DR.y, DR.z);
 else for (let i = 0; i < 2; i++) Look.puff(MU.x, MU.y, MU.z, {vx: DR.x * 2, vy: 0.3, vz: DR.z * 2, s: 0.13, g: 0.4, l: 0.07, glow: 9, r: 1, gn: 0.6, b: 0.25});
 if (Look.flashL.intensity < 30) {
  Look.flashL.position.copy(MU);
  Look.flashL.intensity = 45;
 }
 if (r.mag % 3 === 0) noise(r.x, r.z, 40);
 // spread: long aim is better, a moving target and a moving shooter are worse
 const t = r.foe || r.tgt,
  tv = r.tgt && !r.foe ? (inTruck(r.tgt) ? TR.v.length() : hypot(r.tgt.vx || 0, r.tgt.vz || 0)) : 3,
  me = r.car ? r.car.v?.length?.() || 0 : r.on ? 0 : r.spd;
 const mul =
  lerp(RT.aimStart, RT.aimBest, smooth(0, RT.aimTime, r.warm)) *
  (1 + min(1.6, abs(tv - (r.car ? me : 0)) * 0.13) * RT.spreadMove * 1.6) *
  (1 + min(1, me * (r.car ? 0.05 : 0.25)));
 const real = r.foe || canHit(r);
 if (real && !r.foe) r.token = G.t + 1.1;
 const n = w.n || 1;
 for (let k = 0; k < n; k++) {
  let sx = (rnd() + rnd() - 1) * w.sp * mul,
   sy = (rnd() + rnd() - 1) * w.sp * mul * 0.7;
  if (!real && !w.n) {
   const a = ((rnd() < 0.5 ? -1 : 1) * (RT.missBy + rnd() * 0.6)) / max(dist, 3);
   sx += a;
  } else if (!real) sx += ((k % 2 ? 1 : -1) * RT.missBy) / max(dist, 3);
  v1.copy(DR);
  const c = 1 - sx * sx * 0.5;
  v1.x = DR.x * c - DR.z * sx;
  v1.z = DR.z * c + DR.x * sx;
  v1.y += sy;
  bullet(r, v1, w, k);
 }
}
function bullet(r, dir, w, k) {
 const L = w.rg * 1.25;
 v2.copy(MU).addScaledVector(dir, L);
 segA = MU.x;
 segB = MU.z;
 segC = v2.x;
 segD = v2.z;
 segY = MU.y - ground(MU.x, MU.z);
 segBest = 1;
 segW = null;
 near(MU.z, v2.z, segCb);
 let best = segBest * L,
  what = segW ? 'wall' : '',
  who = null,
  part = '';
 if (dir.y < -0.015) {
  const q = (MU.y - ground(r.x, r.z)) / -dir.y;
  if (q < best) {
   best = q;
   what = 'dirt';
  }
 }
 const tt = TR.near(r.x, r.z, L) ? truckSeg(MU, v2) * L : 0,
  onTr = r.on;
 for (const m of M) {
  if (!m.b || m.s === 'dead' || m.s === 'off') continue;
  const t = rayBody(m.b.p, dir, best);
  if (t > 0) {
   best = t;
   what = 'inf';
   who = m;
  }
 }
 for (const p of live()) {
  if (p.mode === 'dead') continue;
  const cab = inTruck(p) && p.seat < 2;
  const t = rayBody(p.body.p, dir, best);
  if (!(t > 0)) continue;
  if (cab && !onTr) {
   const s = p.seat ? 1 : -1,
    lx = TR.toLocal(v3.copy(MU), v3).x,
    side = lx * s > 1 && abs(lx) > 1.2,
    sh = side ? TR.parts['door' + (s > 0 ? 'R' : 'L')] > 0 : TR.parts.glass > 0;
   if (rnd() < (sh ? 0.68 : 0.25)) {
    best = max(0.1, tt || t);
    what = 'truck';
    part = side ? 'door' + (s > 0 ? 'R' : 'L') : 'glass';
    who = null;
    continue;
   }
  } else if (!cab && tt > 0 && tt < t && inTruck(p) && rnd() < 0.25) {
   best = tt;
   what = 'truck';
   part = '';
   who = null;
   continue;
  } else if (!inTruck(p) && tt > 0 && tt < t) {
   continue;
  }
  best = t;
  what = 'man';
  who = p;
 }
 if (tt > 0 && !onTr && tt < best && what !== 'man') {
  best = tt;
  what = 'truck';
  part = '';
 }
 const X = MU.x + dir.x * best,
  Y = MU.y + dir.y * best,
  Z = MU.z + dir.z * best;
 if (k < 3) trace(MU, X, Y, Z);
 if (what === 'man') {
  const dm = w.d * RT.dmg[nP()] * (w.n ? max(0.35, 1 - best / w.rg) : 1);
  who.lastR = r;
  hurt(who, dm);
  who.body.flinch?.(dir.x, dir.z, 0.35);
  if (k === 0) impact(X, Y, Z, 'flesh');
  G.onShot?.(who, r.x, r.z);
 } else if (what === 'inf') {
  hurtM(who, w.d * 2.1, dir.x * 2.5, dir.z * 2.5, !!w.n, 1.2);
 } else if (what === 'truck') {
  v3.set(X, Y, Z);
  impact(X, Y, Z, 'metal');
  TR.toLocal(v4.copy(v3), v4);
  let pt = part;
  if (!pt) {
   let bd = 0.62;
   for (const q in WH) {
    const a = WH[q],
     e = hypot(v4.z - a[2], v4.y - a[1]);
    if (e < bd && abs(v4.x) > 0.8) {
     bd = e;
     pt = q;
    }
   }
   if (!pt)
    pt =
     v4.z < -1.3
      ? v4.z < -3.3
        ? v4.x < 0
          ? 'lampL'
          : 'lampR'
        : rnd() < 0.5
          ? 'engine'
          : 'bonnet'
      : v4.z < 1.3
        ? v4.y > 1.6
          ? 'glass'
          : v4.x < 0
            ? 'doorL'
            : 'doorR'
        : '';
  }
  if (pt) TR.hurt(pt, w.d * (WH[pt] ? 0.5 : pt === 'engine' ? 0.22 : 0.4), v3);
  if (rnd() < 0.5) S.ricochet ? S.ricochet(X, Z) : S.metal(X, Z, 0.35);
 } else if (what === 'wall') {
  if (segW?.brk) smash(segW.brk, dir.x * 4, dir.z * 4, 0.5);
  impact(X, Y, Z, 'wood');
 } else if (what === 'dirt') impact(X, Y, Z, 'dirt');
 // near misses are heard and felt
 if (what !== 'man' && k === 0)
  for (const p of live())
   if (rnd() < 0.6) {
    const x = p.x - MU.x,
     z = p.z - MU.z,
     t = x * dir.x + z * dir.z;
    if (t > 2 && t < L && abs(x * dir.z - z * dir.x) < 1.3) {
     p.sc = max(p.sc || 0, 0.3);
     rumble(p, 60, 0.25);
     S.noise(0.05, 5200, 0.16, 0, 'bandpass', 1800);
    }
   }
}
function rayBody(p, dir, far_) {
 const cx = p[1].x - MU.x,
  cy = p[1].y - MU.y,
  cz = p[1].z - MU.z,
  t0 = cx * dir.x + cy * dir.y + cz * dir.z;
 if (t0 < 0.2 || t0 > far_ || cx * cx + cy * cy + cz * cz - t0 * t0 > 1.4) return 0;
 for (let i = 0; i < 14; i++) {
  const q = p[i],
   x = q.x - MU.x,
   y = q.y - MU.y,
   z = q.z - MU.z,
   t = x * dir.x + y * dir.y + z * dir.z,
   e = x * x + y * y + z * z - t * t;
  if (e < (i < 3 ? 0.045 : 0.012)) return t;
 }
 return 0;
}
// trigger work shared by everyone with a target. ok = in a place to shoot from
function trigger(r, d, ok, warn = RT.warn) {
 const w = r.w;
 r.rec = max(0, r.rec - d * 5);
 r.cd -= d;
 if (r.rel >= 0) {
  r.rel += d / w.rel;
  if (r.rel >= 1) {
   r.rel = -1;
   r.mag = w.mag;
  }
  r.warm = min(r.warm, 0.6);
  return;
 }
 if (r.mag <= 0) {
  r.rel = 0;
  (S.reload || S.ratchet).call(S, r.gun);
  return;
 }
 const t = r.foe || r.tgt;
 if (!t || !ok || r.wait > 0 || r.b.p[1].y < ground(r.x, r.z) + 0.4) {
  r.warm = max(0, r.warm - d * 1.5);
  r.burst = 0;
  return;
 }
 r.warm += d;
 const need = r.foe ? 0.35 : r.shotAt === t ? RT.settle : warn;
 if (r.warm < need || r.cd > 0) return;
 const e = hypot(t.x - r.x, t.z - r.z);
 if (e > w.rg * 1.05) return;
 const fx = r.foe ? t.x : t.x,
  fz = r.foe ? t.z : t.z;
 if (friendIn(r, r.x, r.z, fx, fz)) {
  r.cd = 0.25;
  r.shuf = 1;
  return;
 }
 if (!r.on && !los(r.x, r.z, fx, fz)) {
  r.cd = 0.2;
  return;
 }
 if (!r.burst) r.burst = floor(lerp(w.burst[0], w.burst[1] + 0.99, rnd()));
 r.shotAt = t;
 fire(r, d);
 r.burst--;
 r.cd = r.burst > 0 ? w.rate : w.rest * (0.8 + rnd() * 0.7) * (r.role === 'hold' ? 0.85 : 1) * lerp(1.35, 1, (nP() - 1) / 3);
}
// ---- one raider ----
let FR = 0;
const ord = [];
function step1(r, d) {
 r.age += d;
 r.wait -= d;
 r.at -= d;
 r.voice -= d;
 r.hush -= d;
 r.pt -= d;
 r.sus = max(0, (r.sus || 0) - d);
 if (r.s === 'off') return;
 if (!r.b) {
  let e = 1e9;
  for (const p of live()) e = min(e, hypot(p.x - r.x, p.z - r.z));
  if (r.car) {
   r.x = r.car.p.x;
   r.z = r.car.p.z;
  }
  if (e < RT.bindAt - 12) bind(r);
  else if (r.s === 'flee') r.s = 'off';
  return;
 }
 let nd = 1e9;
 for (const p of live()) nd = min(nd, hypot(p.x - r.x, p.z - r.z));
 if (nd > RT.bindAt && !r.car && r.s !== 'grab' && r.s !== 'drag') {
  if (r.s === 'flee' || r.s === 'dead' || r.s === 'rag') r.s = 'off';
  drop(r);
  return;
 }
 r.nd = nd;
 stepGun(r.gm, d);
 const Y = ground(r.x, r.z);
 if (r.s === 'dead' || r.s === 'rag') {
  r.b.ragStep(d, push2);
  r.x = r.b.p[0].x;
  r.z = r.b.p[0].z;
  if (r.s === 'dead') return;
  if (!r.gm.fall) holdLoose(r);
  if ((r.rt -= d) <= 0) {
   if (r.b.p[0].y > ground(r.x, r.z) + 0.75) return;
   r.s = r.surr ? 'surrender' : r.cs && r.cs.st !== 'fight' && r.cs.st !== 'calm' ? 'idle' : 'hunt';
   r.vx = r.vz = 0;
   r.wait = 0.8;
   r.gt = max(r.gt, 6);
   r.b.riseStart();
   collide(r, RT.r);
   if (r.hp < HP[r.rank] * 0.3 && r.rank !== 'boss' && !r.morale) {
    r.morale = true;
    r.s = 'flee';
    r.gt = 20;
   }
  }
  return;
 }
 // hit by the truck or a car
 if (!r.on && !r.car && r.s !== 'grab' && r.s !== 'drag' && r.s !== 'board') {
  let v = TR.pushOut(r, RT.r),
   mass = 1;
  if (!v) {
   v = Cars.pushOutCars?.(r, RT.r);
   mass = 0.8;
   if (v && !('x' in v)) v = null;
  }
  if (v) {
   const s = hypot(v.x, v.z);
   if (s > 3.4) {
    if (mass === 1) r.hp -= truckHit(r, v);
    else {
     S.thud(r.x, r.z, 1.6);
     G.shake = max(G.shake, 0.35);
     r.hp -= s * 15 * mass;
    }
    blood(r, 8);
    r.vx = v.x;
    r.vz = v.z;
    if (r.hp <= 0) {
     r.hp = 1;
     const f = (mass === 1 && TR.front?.fling) || 1;
     hurtRaider(r, 9, v.x * 1.1 * f, v.z * 1.1 * f, true, 3 * f);
    } else {
     const f = (mass === 1 && TR.front?.fling) || 1;
     alarm(r, true);
     knockR(r, v.x * 1.15 * f, 2.6 * f, v.z * 1.15 * f, 2);
    }
    return;
   }
  }
 }
 if (r.s === 'grab') {
  poseGrab(r, d);
  return;
 }
 if (r.s === 'drag') {
  stepDrag(r, d);
  return;
 }
 // infected bite raiders
 for (const m of M)
  if (m.b && (m.s === 'hunt' || m.s === 'idle') && !r.car && !r.on) {
   const e = hypot(m.x - r.x, m.z - r.z);
   if (e < 11 && e < nd - 1) {
    if (m.s === 'idle') {
     if (e < 6) m.s = 'hunt';
     continue;
    }
    m.goal ??= {x: 0, z: 0};
    m.goal.x = r.x;
    m.goal.z = r.z;
    m.gt = max(m.gt, 2);
    if (e < 1.35 && m.at <= 0) {
     m.at = 1.2;
     m.reach = 1;
     m.jaw = 1;
     hurtRaider(r, m.t === 'brute' ? 80 : 26, (r.x - m.x) * 3, (r.z - m.z) * 3, m.t === 'brute', 1.5);
     r.foe = m;
     if (!downable(r) || r.s === 'rag') return;
    }
   }
  }
 r.tk -= d;
 if (r.tk <= 0 && r.s !== 'surrender' && r.s !== 'flee') {
  r.tk = 0.16 + rnd() * 0.1;
  think(r);
 }
 const f = ST[r.s] || ST.hunt;
 f(r, d, Y);
 // somebody sits tight behind the same wall: burn them out, and send one round the side
 if (
  r.tgt &&
  r.tgt.stay > 6 &&
  !inTruck(r.tgt) &&
  G.t > (RA.flush || 0) &&
  r.cs &&
  r.rank !== 'thrower' &&
  (r.role === 'hold' || r.role === 'sup') &&
  ((r.s === 'cover' && !r.pk) || r.s === 'hunt')
 ) {
  const t = r.tgt,
   e = hypot(t.x - r.x, t.z - r.z);
  if (e > 7 && e < 22 && !inside(t.x, t.z)) {
   RA.flush = G.t + (nP() > 1 ? 13 : 19);
   t.stay = 0;
   r.reach = 1;
   lob(r, t, e);
   shout(r);
   say(pick(['"Burn them out!"', '"Fire! Make them move!"']), 2);
   const o = r.cs.squad.find(q => q !== r && q.b && q.role === 'hold' && downable(q));
   if (o) {
    o.role = 'flank';
    if (o.cov) o.cov.bad = true;
   }
  }
 }
 if (r.rank === 'thrower' && (r.thr -= d) < 0 && (r.tgt || (G.t - r.lsT < 4 && r.last)) && r.b && (r.s === 'cover' || r.s === 'hunt' || r.s === 'ride')) {
  const t = r.tgt || r.last,
   e = hypot(t.x - r.x, t.z - r.z);
  if (e > 5 && e < 24 && !inside(t.x, t.z)) {
   r.thr = (nP() > 1 ? 6 : 9) + rnd() * 4;
   r.reach = 1;
   lob(r, t, e);
   shout(r);
  }
 }
}
const push2 = (p, r) => {
 TR.pushPoint(p, r);
};
const holdLoose = r => {
 const b = r.b,
  g = r.gm;
 g.position.copy(b.p[8]);
 v1.subVectors(b.p[8], b.p[7]).normalize();
 g.quaternion.setFromUnitVectors(v2.set(0, 0, -1), v1);
};
const ST = {
 idle(r, d, Y) {
  const cs = r.cs,
   up = cs && cs.st !== 'calm' && cs.st !== 'paid';
  stop(r, d);
  r.tyre = null;
  if (r.foe) {
   stand(r, d, 1);
   trigger(r, d, true, 0.4);
   r.low = 0;
   pose(r, d);
   return;
  }
  if (up && (r.tgt || cs.st === 'deal')) {
   // guns up, nobody fires yet
   const t = r.tgt || TR.p;
   turn(r, atan2(-(t.x - r.x), -(t.z - r.z)), d, 5);
   r.low = lerp(r.low, cs.st === 'deal' && !r.post?.cover ? 0.55 : 0.0, ease(4, d));
   if (!r.tgt) r.aimAt = TR.p;
   r.kn = lerp(r.kn, 0, ease(5, d));
   r.cr = lerp(r.cr, 0.12, ease(5, d));
   if (cs.talk === r && cs.st === 'deal') {
    doorPt(r, v2);
    v2.x += ((r.x - v2.x) / max(1, hypot(r.x - v2.x, r.z - v2.z))) * 1.3;
    v2.z += ((r.z - v2.z) / max(1, hypot(r.x - v2.x, r.z - v2.z))) * 1.3;
    if (hypot(r.x - v2.x, r.z - v2.z) > 0.5) go(r, {x: v2.x, z: v2.z}, RT.walk, d);
   }
   pose(r, d);
   return;
  }
  r.low = lerp(r.low, 1, ease(3, d));
  r.cr = lerp(r.cr, 0, ease(4, d));
  r.kn = lerp(r.kn, 0, ease(4, d));
  r.warm = 0;
  if (!cs && r.tgt && r.seen >= 0.45) {
   r.s = 'hunt';
   r.gt = 9;
   if (!r.said) {
    r.said = true;
    say(pick(['"Hey! Over here!"', '"There! There!"']));
    shout(r);
   }
   return;
  }
  if (cs && cs.st === 'calm') {
   if (r.sus > 0 && r.look0 !== undefined) {
    turn(r, r.look0, d, 3);
   } else {
    // a slow walk between posts, then stand and look about
    r.beat = (r.beat ?? 4 + rnd() * 8) - d;
    if (r.beat < 0 && !r.dest) {
     if (r.nerve > 0.55 && !r.post?.cover) {
      const a = rnd() * 6.28;
      r.dest = {x: r.home.x + cos(a) * 3.4, z: r.home.z + sin(a) * 3.4};
     }
     r.beat = 6 + rnd() * 9;
    }
    if (r.dest) {
     if (go(r, r.dest, 1.1, d) < 0.4 || r.stuck > 0 || r.beat < -4) r.dest = null;
    } else turn(r, r.home.yaw + 0.4 * sin(G.t * 0.21 + r.ph), d, 2);
    r.hy = 0.65 * sin(G.t * 0.4 + r.nerve * 9);
   }
  } else if (cs?.st === 'paid') {
   const h = r.home;
   if (hypot(h.x - r.x, h.z - r.z) > 0.6) go(r, h, 1.3, d);
   else turn(r, atan2(-(TR.p.x - r.x), -(TR.p.z - r.z)), d, 2);
  }
  pose(r, d);
 },
 hunt(r, d, Y) {
  fight(r, d);
 },
 cover(r, d, Y) {
  fight(r, d);
 },
 flee(r, d) {
  r.gt -= d;
  const p = nearest(r, 60);
  r.tyre = null;
  r.low = 1;
  r.kn = r.cr = lerp(r.cr, 0, ease(5, d));
  if (!p || (r.nd > 55 && r.gt < 0)) {
   stop(r, d);
   if (r.nd > 48 && !seenBy(r)) {
    r.s = 'off';
    drop(r);
    return;
   }
   pose(r, d);
   return;
  }
  if (r.nd < 4.5 && r.gt < 17 && r.nerve < 0.6 && r.stuck > 0.2) {
   give(r);
   r.surr = true;
   return;
  }
  const a = atan2(r.x - p.x, r.z - p.z) + 0.5 * sin(r.age * 0.7 + r.ph) + (r.stuck > 0 ? r.side * 1.2 : 0);
  r.dest ??= {x: 0, z: 0};
  r.dest.x = r.x + sin(a) * 7;
  r.dest.z = r.z + cos(a) * 7;
  go(r, r.dest, RT.run * 1.08, d);
  pose(r, d);
 },
 surrender(r, d) {
  r.surr = true;
  stop(r, d);
  r.up = min(1, r.up + d * 3);
  r.kn = lerp(r.kn, 1, ease(3, d));
  const p = nearest(r, 30);
  if (p) turn(r, atan2(-(p.x - r.x), -(p.z - r.z)), d, 3);
  if (r.age > 14 && r.nd > 13) {
   r.up = 0;
   r.s = 'flee';
   r.gt = 20;
  }
  pose(r, d);
 },
 drive(r, d) {
  rideStep(r, d);
 },
 ride(r, d) {
  rideStep(r, d);
 },
 board(r, d) {
  r.bt += d / 0.95;
  const k = min(1, r.bt),
   e = smooth(0, 1, k);
  TR.toWorld(v2.set(r.lx, r.ly, r.lz), v2);
  r.x = lerp(r.x0 + TR.v.x * r.bt * 0.95 * (1 - k) * 0.0, v2.x, e);
  r.z = lerp(r.z0, v2.z, e);
  if (r.bcar) {
   r.bcar.toWorld?.(v1.copy(r.bl), v1);
   r.x = lerp(v1.x, v2.x, e);
   r.z = lerp(v1.z, v2.z, e);
   r.y = lerp(v1.y, v2.y, e) + sin(k * PI) * 0.55;
  } else r.y = lerp(r.y0, v2.y, e) + sin(k * PI) * 0.25;
  r.yaw = atan2(-(v2.x - r.x), -(v2.z - r.z)) || r.yaw;
  hold(r, k);
  AO.fly = k < 0.92;
  pose(r, d, r.y, 0.75 * sin(k * PI) + 0.2);
  AO.fly = false;
  if (k >= 1) {
   r.s = 'bed';
   r.on = true;
   r.age = 0;
   if (TR.up?.spikes) {
    hurtRaider(r, 38, -(r.lx > 0 ? 1 : -1) * 0.1, 0);
    S.shout?.(r.x, r.z);
   }
   S.thud(r.x, r.z, 1.3);
   G.shake = max(G.shake, 0.25);
   for (const p of live()) if (p.seat >= 0) rumble(p, 160, 0.6);
   say('One of them is on the truck!', 2.5);
  }
 },
 bed(r, d) {
  bedStep(r, d);
 },
 sneak(r, d) {
  sneakStep(r, d);
 },
 siphon(r, d) {
  sneakStep(r, d);
 }
};
function stand(r, d, x) {
 turn(r, atan2(-(r.foe.x - r.x), -(r.foe.z - r.z)), d, 8);
 r.kn = lerp(r.kn, 0, ease(6, d));
}
const seenBy = r => {
 for (const p of live())
  if (p.mode !== 'down' && hypot(p.x - r.x, p.z - r.z) < vis() && los(p.x, p.z, r.x, r.z) && abs(wrap(atan2(-(r.x - p.x), -(r.z - p.z)) - (p.wyaw || 0))) < 0.9)
   return true;
 return false;
};
const doorPt = (r, o) => {
 TR.toWorld(o.set(SEATS[0].out[0] * 1.05, 0, SEATS[0].out[1]), o);
 const a = hypot(o.x - r.x, o.z - r.z);
 TR.toWorld(v3.set(SEATS[1].out[0] * 1.05, 0, SEATS[1].out[1]), v3);
 if (hypot(v3.x - r.x, v3.z - r.z) < a - 2) o.copy(v3);
 return o;
};
// moving from cover to cover, suppressing, flanking, closing in
// lost them: first where they were heading, then the corners nobody has looked at yet
function nextLook(r) {
 if ((r.srch | 0) >= 4) {
  r.gt = min(r.gt, 1.5);
  return;
 }
 const n = (r.srch = (r.srch | 0) + 1),
  gx = r.goal.x,
  gz = r.goal.z;
 let bx = 0,
  bz = 0,
  bs = -1;
 for (let i = 0; i < 6; i++) {
  const a = rnd() * 6.28,
   e = 5 + rnd() * 6,
   x = n === 1 && !i && hypot(r.gvx || 0, r.gvz || 0) > 1 ? gx + r.gvx * 2 : gx + cos(a) * e,
   z = n === 1 && !i && hypot(r.gvx || 0, r.gvz || 0) > 1 ? gz + r.gvz * 2 : gz + sin(a) * e;
  if (inside(x, z) !== inside(gx, gz) && rnd() < 0.6) continue;
  let sc = rnd() * 3 + (los(x, z, r.x, r.z) ? 0 : 4) + (n === 1 && !i ? 6 : 0);
  for (const o of RA) if (o !== r && o.goal && o.b && !o.tgt) sc += min(6, hypot(o.goal.x - x, o.goal.z - z)) * 0.5;
  if (sc > bs) {
   bs = sc;
   bx = x;
   bz = z;
  }
 }
 if (bs < 0) {
  r.gt = min(r.gt, 1.5);
  return;
 }
 r.goal = {x: bx, z: bz};
 r.gt = max(r.gt, 5);
 r.wait = 0.35 + rnd() * 0.7;
}
function fight(r, d) {
 const t = r.tgt,
  f = r.foe;
 r.up = 0;
 if (r.wait > 0 && !r.hurry) {
  stop(r, d);
  r.warm = max(0, r.warm - d);
  pose(r, d);
  return;
 }
 if (r.voice < 0) {
  r.voice = 5 + rnd() * 7;
  if (t && rnd() < 0.55) {
   shout(r);
   if (rnd() < 0.4 && G.msgT <= 0)
    say(
     pick(
      r.role === 'flank'
       ? ['"Going round!"', '"Keep them busy!"']
       : ['"Keep them down!"', '"Hit the tyres!"', '"They\'re not stopping!"', '"Reload! Cover me!"']
     ),
     1.8
    );
  }
 }
 if (f) {
  stop(r, d);
  stand(r, d);
  r.low = lerp(r.low, 0, ease(9, d));
  r.cr = lerp(r.cr, 0.1, ease(6, d));
  const e = hypot(f.x - r.x, f.z - r.z);
  if (e < 2.6) {
   r.dest ??= {x: 0, z: 0};
   r.dest.x = r.x * 2 - f.x;
   r.dest.z = r.z * 2 - f.z;
   go(r, r.dest, 2.4, d, r.yaw);
  }
  trigger(r, d, true, 0.4);
  pose(r, d);
  return;
 }
 const e = t ? hypot(t.x - r.x, t.z - r.z) : 1e9;
 // somebody sitting in a slow truck: go and get them
 if (t && inTruck(t) && abs(TR.spd) < 3.2 && (r.role === 'push' || e < 5) && e < 22 && r.hp > 45 && G.gcd <= 6) {
  pull(r, t, d);
  return;
 }
 r.atTruck = false;
 if (t && inTruck(t) && abs(TR.spd) > 4 && r.nerve > 0.35) r.tyre ??= pick(['fl', 'fr', 'rl', 'rr']);
 else r.tyre = null;
 if (!t) {
  r.gt -= d;
  r.warm = 0;
  if (r.goal && r.gt > 0 && r.role !== 'hold') {
   r.low = 0.35;
   r.kn = lerp(r.kn, 0, ease(6, d));
   if (go(r, r.goal, RT.run * (r.srch ? 0.42 : 0.6), d) < 1.5 || (r.srch && r.stuck > 0.6)) nextLook(r);
  } else {
   stop(r, d);
   r.low = 0.4;
   if (r.goal) turn(r, atan2(-(r.goal.x - r.x), -(r.goal.z - r.z)) + 0.5 * sin(G.t * 0.8 + r.ph), d, 2);
   if (r.gt < -8) {
    r.s = 'idle';
    r.tgt = null;
    if (r.cs) {
     const h = r.home;
     if (hypot(h.x - r.x, h.z - r.z) > 1) {
      r.s = 'hunt';
      go(r, h, RT.walk, d);
     }
    }
   }
  }
  pose(r, d);
  return;
 }
 if (t.mode === 'car' && t.car?.dr && abs(t.car.spd) < 3 && r.hp > 45 && (e < 3 || (r.role === 'push' && e < 14))) {
  fromCar(r, t, d, e);
  return;
 }
 const face = atan2(-(t.x - r.x), -(t.z - r.z));
 if (r.w.rg < 20 && e > r.w.rg * 0.8 && r.role === 'hold') r.role = 'push';
 if (r.role === 'push' && e > r.w.rg * 0.6 && e < 40 && r.warm < 0.2 && r.rel < 0) {
  r.low = 0.3;
  r.cr = lerp(r.cr, 0.15, ease(6, d));
  r.kn = lerp(r.kn, 0, ease(6, d));
  go(r, t, RT.run * 0.9, d);
  pose(r, d);
  return;
 }
 // pick a spot
 r.ct = (r.ct || 0) - d;
 if ((!r.cov || r.ct < 0 || r.cov.bad) && G.t > coverT && r.warm < 0.3) {
  coverT = G.t + 0.05;
  r.ct = 7 + rnd() * 6;
  const c = findCover(r, t);
  if (!c) {
   r.cov = null;
   r.ct = 2.5;
  } else {
   c.bad = false;
   r.pk = 0;
   r.pkT = 0.4 + rnd() * 0.7;
  }
 }
 const c = r.cov;
 if (!c) {
  // open ground: strafe slowly and shoot
  r.shT = (r.shT || 0) - d;
  if (r.shT < 0 || r.shuf) {
   r.shT = 1.6 + rnd() * 1.6;
   r.shuf = 0;
   r.mv = rnd() < 0.6 ? (rnd() < 0.5 ? 1 : -1) : 0;
  }
  r.low = lerp(r.low, 0, ease(8, d));
  r.kn = lerp(r.kn, r.mv ? 0 : 0.0, ease(5, d));
  r.cr = lerp(r.cr, 0.22, ease(5, d));
  if (r.mv && r.cd > 0.15) {
   r.dest ??= {x: 0, z: 0};
   r.dest.x = r.x + cos(face) * r.mv * 2;
   r.dest.z = r.z - sin(face) * r.mv * 2;
   go(r, r.dest, 1.5, d, face);
  } else {
   stop(r, d);
   turn(r, face, d, 7);
  }
  trigger(r, d, true);
  pose(r, d);
  return;
 }
 r.pkT -= d;
 const G1 = r.pk ? {x: c.px, z: c.pz} : c,
  far_ = hypot(G1.x - r.x, G1.z - r.z);
 r.s = 'cover';
 if (!r.pk && far_ > 0.9) {
  r.s = 'hunt';
  r.low = 0.35;
  r.kn = lerp(r.kn, 0, ease(8, d));
  r.cr = lerp(r.cr, 0.35, ease(6, d));
  go(r, c, RT.run * (r.hp < 50 ? 0.8 : 1), d);
  r.runT = (r.runT || 0) + d;
  if (r.runT > 6) {
   r.runT = 0;
   c.bad = true;
  }
  pose(r, d);
  return;
 }
 r.runT = 0;
 if (far_ > 0.12) go(r, G1, 2.2, d, face);
 else {
  stop(r, d);
  turn(r, face, d, 8);
 }
 if (r.pk) {
  r.low = lerp(r.low, 0, ease(9, d));
  r.kn = lerp(r.kn, c.low ? 0 : 0.0, ease(7, d));
  r.cr = lerp(r.cr, 0.12, ease(7, d));
  trigger(r, d, far_ < 0.35);
  if ((r.pkT < 0 && r.burst <= 0 && r.cd > 0.1) || r.rel >= 0 || r.hush > 0) {
   r.pk = 0;
   r.pkT = (r.role === 'sup' ? 0.5 : 1) + rnd() * 1.1;
   r.pks = (r.pks || 0) + 1;
   if (r.pks > 2) {
    r.pks = 0;
    if (rnd() < 0.4) c.bad = true;
   }
  }
 } else {
  r.low = lerp(r.low, 0.75, ease(8, d));
  r.kn = lerp(r.kn, 1, ease(7, d));
  r.cr = lerp(r.cr, 0, ease(7, d));
  trigger(r, d, false);
  if (r.pkT < 0 && r.rel < 0) {
   r.pk = 1;
   r.pkT = (r.role === 'sup' ? 3.4 : 2.4) + rnd() * 1.2;
   r.warm = r.shotAt === t ? 0.12 : 0;
  }
 }
 pose(r, d);
}
// at the door of a slow truck
function pull(r, p, d) {
 r.atTruck = true;
 r.tyre = null;
 const s = SEATS[p.seat];
 if (!s) {
  pose(r, d);
  return;
 }
 TR.toWorld(v2.set(s.out[0] * 1.0, 0, s.out[1]), v2);
 r.dest ??= {x: 0, z: 0};
 r.dest.x = v2.x;
 r.dest.z = v2.z;
 const e = hypot(v2.x - r.x, v2.z - r.z);
 r.kn = lerp(r.kn, 0, ease(6, d));
 r.cr = lerp(r.cr, 0.1, ease(6, d));
 r.warm = 0;
 if (e > 0.7) {
  r.atTruck = false;
  r.low = 0.6;
  go(r, r.dest, RT.run, d);
  pose(r, d);
  return;
 }
 stop(r, d);
 turn(r, atan2(-(p.x - r.x), -(p.z - r.z)), d, 10);
 r.low = 1;
 r.reach = 1;
 r.bang -= d;
 if (r.bang < 0) {
  r.bang = 0.8 + rnd() * 0.4;
  r.hits++;
  if (p.seat < 2) tryDoor(r, p, 8);
  else hurt(p, 6);
  rumble(p, 120, 0.7);
  if (r.hits === 1) {
   say(pick(['"Out! Get out!"', '"Out of the truck!"']), 2);
   shout(r);
  }
  if ((p.seat < 2 ? wayIn(TR, p.seat) && r.hits > 1 : r.hits > 2) && p.safe <= 0 && p.gcd <= 0 && G.gcd <= 0 && !busyGrab(r)) {
   r.hits = 0;
   if (startGrab(p, r, 'seat')) return;
  }
 }
 pose(r, d);
}
/** somebody sits in one of the cars and it stands still: go to that door, open it or beat it in, and pull them out */
function fromCar(r, p, d, e) {
 const c = p.car,
  i = min(p.cs, 1),
  D = c.dr,
  o = c.seats[p.cs].out;
 c.toWorld(v2.set(o[0], 0, o[1]), v2);
 r.dest ??= {x: 0, z: 0};
 r.dest.x = v2.x;
 r.dest.z = v2.z;
 r.warm = 0;
 r.kn = lerp(r.kn, 0, ease(6, d));
 if (hypot(v2.x - r.x, v2.z - r.z) > 0.75) {
  r.low = 0.6;
  go(r, r.dest, RT.run, d);
  pose(r, d);
  return;
 }
 stop(r, d);
 turn(r, atan2(-(p.x - r.x), -(p.z - r.z)), d, 10);
 r.low = 1;
 r.reach = 1;
 r.bang -= d;
 if (r.bang < 0) {
  r.bang = 0.9 + rnd() * 0.4;
  rumble(p, 120, 0.7);
  if (!wayIn(D, i)) {
   if (!pull_(D, i)) D.hurt(i ? 'doorR' : 'doorL', 14);
   S.metal(r.x, r.z, 0.8);
   r.hits = 0;
  } else if (++r.hits > 1 && p.safe <= 0) {
   r.hits = 0;
   const x = r.x,
    z = r.z,
    dx = x - p.x,
    dz = z - p.z,
    l = hypot(dx, dz) || 1;
   p.x = x - (dx / l) * 0.5;
   p.z = z - (dz / l) * 0.5;
   p.safe = 2.5;
   knock(p, (dx / l) * 2.2, 1.2, (dz / l) * 2.2, 1.1);
   hurt(p, 6);
   say(pick(['"Get out of that car!"', '"That is ours now!"']), 2);
   shout(r);
  } else hurt(p, 5);
 }
 pose(r, d);
}
/** a raider at a cab door: pull the handle first. Locked, it has to be beaten in */
function tryDoor(r, p, n) {
 const i = p.seat,
  k = 'door' + (i ? 'R' : 'L');
 if (wayIn(TR, i)) return;
 if (r.hits < 2 || (!TR.lock[i] && !TR.doorA[i])) {
  if (pull_(TR, i)) {
   r.bang = 0.75;
   r.hits = max(r.hits, 1);
   say('A raider opened the ' + (i ? 'right' : 'left') + ' door', 2.5);
  } else if (!r.lk) {
   r.lk = 1;
   say('The door is locked. They are beating it in', 2.5);
  }
  return;
 }
 TR.hurt(k, n, v1.set(r.x, TR.p.y, r.z));
 S.metal(r.x, r.z, 0.8);
}
const busyGrab = r => RA.some(o => o !== r && (o.s === 'grab' || o.s === 'drag')) || M.some(m => m.s === 'grab' || m.s === 'drag');
function poseGrab(r, d) {
 const p = r.tgt;
 if (!p?.gr) {
  r.s = r.on ? 'bed' : 'hunt';
  r.wait = 1;
  return;
 }
 r.up = 0;
 const c = p.cam.position;
 if (p.seat >= 0) {
  const s = SEATS[p.seat],
   sd = s.side;
  let y;
  if (r.on) {
   r.lx = s.x - (p.seat > 1 ? s.side * 0.62 : 0);
   r.lz = s.z + (p.seat > 1 ? 0.15 : 0);
   if (p.seat < 2) {
    r.lx = sd * 1.42;
    r.lz = s.z - 0.05;
   }
   TR.toWorld(v2.set(r.lx, r.ly, r.lz), v2);
   r.x = v2.x;
   r.z = v2.z;
   y = v2.y;
  } else {
   TR.toWorld(v2.set(s.out[0] * 0.82, 0, s.out[1]), v2);
   r.x = v2.x;
   r.z = v2.z;
   y = ground(r.x, r.z);
  }
  r.yaw = atan2(-(c.x - r.x), -(c.z - r.z));
  hA.copy(c);
  hA.y -= 0.3;
  hA.x += cos(r.yaw) * -0.1;
  hA.z -= sin(r.yaw) * -0.1;
  hB.copy(c);
  hB.y -= 0.34;
  hB.x += cos(r.yaw) * 0.12;
  hB.z -= sin(r.yaw) * 0.12;
  Object.assign(AO, BASE, {
   x: r.x,
   y,
   z: r.z,
   yaw: r.yaw,
   lean: 0.32 + 0.08 * sin(G.t * 11),
   twist: 0.12 * sin(G.t * 8),
   handL: hA,
   handR: hB,
   spd: 0,
   jaw: 0,
   headPitch: 0
  });
  r.b.anim(AO);
 } else {
  const a = atan2(-(r.x - p.x), -(r.z - p.z));
  r.x = p.x - sin(a) * 0.75;
  r.z = p.z - cos(a) * 0.75;
  r.yaw = a + PI;
  hA.copy(c);
  hA.y -= 0.3;
  Object.assign(AO, BASE, {x: r.x, y: ground(r.x, r.z), z: r.z, yaw: r.yaw, lean: 0.25, handL: hA, handR: hA, spd: 0});
  r.b.anim(AO);
 }
 AO.handL = AO.handR = null;
 slung(r);
}
function stepDrag(r, d) {
 const p = r.tgt;
 if (!p?.dr) {
  r.s = 'hunt';
  r.wait = 0.8;
  return;
 }
 if (r.on || r.fell === undefined) {
  r.on = false;
  r.fell = 1;
  const b = p.body.p[0];
  r.x = b.x - sin(p.dr.yaw) * 0.9;
  r.z = b.z - cos(p.dr.yaw) * 0.9;
 }
 const a = p.dr.yaw + sin(r.age * 0.8) * 0.25,
  ox = r.x,
  oz = r.z;
 r.x -= sin(a) * 1.75 * d;
 r.z -= cos(a) * 1.75 * d;
 const w = collide(r, 0.3);
 TR.pushOut(r, 0.4);
 if (w || hypot(r.x - ox, r.z - oz) < d * 0.4) p.dr.yaw += 1.6 * d;
 r.yaw = a + PI;
 r.ph += 3.6 * d;
 const y = ground(r.x, r.z);
 hB.set(r.x - sin(r.yaw) * 0.42, y + 0.55, r.z - cos(r.yaw) * 0.42);
 Object.assign(AO, BASE, {x: r.x, y, z: r.z, yaw: r.yaw, ph: -r.ph, spd: 1.75, lean: 0.55, handR: hB, handL: hB});
 r.b.anim(AO);
 AO.handL = AO.handR = null;
 slung(r);
}
// gun hanging on the back while both hands are busy
function slung(r) {
 const g = r.gm,
  p = r.b.p;
 if (!g || g.fall) return;
 v1.addVectors(p[3], p[6]).multiplyScalar(0.5);
 v2.subVectors(p[6], p[3]).normalize();
 v3.subVectors(v1, p[0]).normalize();
 v4.crossVectors(v2, v3);
 /* back */ g.position.copy(v1).lerp(p[0], 0.45).addScaledVector(v4, 0.2);
 if (r.w.long) g.position.addScaledVector(v2, 0.05);
 else g.position.copy(p[12]).addScaledVector(v2, 0.07);
 v3.addScaledVector(v2, r.w.long ? 0.55 : 0).normalize();
 g.quaternion.setFromUnitVectors(v1.set(0, 0, -1), r.w.long ? v3 : v3.negate());
}
// ---- on the truck ----
const BED = 1.05;
function hold(r, k) {
 TR.toWorld(hA.set(Math.sign(r.lx || 1) * 1.2, 1.86, r.lz - 0.2), hA);
 TR.toWorld(hB.set(Math.sign(r.lx || 1) * 1.2, 1.86, r.lz + 0.25), hB);
 r.hold = k < 0.75 ? 1 : 0;
}
function bedStep(r, d) {
 r.on = true;
 let t = null,
  bd = 9;
 for (const p of live())
  if (p.mode === 'seat') {
   const s = SEATS[p.seat],
    e = hypot(s.x - r.lx, s.z - r.lz) + (p.seat < 2 ? 1.2 : 0);
   if (e < bd) {
    bd = e;
    t = p;
   }
  }
 r.low = 1;
 r.kn = lerp(r.kn, 0, ease(6, d));
 r.cr = lerp(r.cr, 0.25, ease(5, d));
 r.wait = max(r.wait, -1);
 const sp = min(1, TR.v.length() / 14);
 // hard swerves and braking throw them off
 const slide = abs(TR.w?.y || 0) * TR.v.length();
 r.slip = lerp(r.slip || 0, slide > 7.5 ? 1 : 0, ease(2.2, d));
 if (r.slip > 0.72 && r.hang !== 1) {
  r.slip = 0;
  const a = TR.w.y > 0 ? 1 : -1;
  TR.toWorld(v2.set(a * 1.8, r.ly + 0.3, r.lz), v2);
  r.x = v2.x;
  r.z = v2.z;
  knockR(r, TR.v.x * 0.8 + cos(TR.yaw) * a * 2.5, 1.6, TR.v.z * 0.8 - sin(TR.yaw) * a * 2.5, 2);
  return;
 }
 if (!t) {
  r.gt -= d;
  if (abs(TR.spd) < 2) {
   // nobody left on it: jump down
   TR.toWorld(v2.set(Math.sign(r.lx || 1) * 1.9, 0, r.lz), v2);
   r.x = v2.x;
   r.z = v2.z;
   r.on = false;
   r.s = 'hunt';
   r.gt = 8;
   return;
  }
  standBed(r, d, r.yaw);
  return;
 }
 const s = SEATS[t.seat],
  cab = t.seat < 2,
  gx = cab ? s.side * 1.42 : s.x - s.side * 0.62,
  gz = cab ? s.z - 0.02 : s.z + 0.2,
  dx = gx - r.lx,
  dz = gz - r.lz,
  e = hypot(dx, dz);
 let sx = gx,
  sz = gz;
 if (cab && r.lz > 1.5 && abs(r.lx) < 1.35) {
  sx = s.side * 1.42;
  sz = 1.75;
  if (abs(r.lx - sx) < 0.12) sz = gz;
 } else if (cab && abs(r.lx) < 1.3) sx = s.side * 1.42;
 const ex = sx - r.lx,
  ez = sz - r.lz,
  l = hypot(ex, ez) || 1,
  v = (abs(r.lx) > 1.3 ? 0.95 : 1.5) * (1 - 0.35 * sp);
 if (e > 0.1 && r.wait <= 0) {
  const m = min(l, v * d);
  r.lx += (ex / l) * m;
  r.lz += (ez / l) * m;
  r.spd = v;
  r.ph += v * d * 2.6;
 } else r.spd = 0;
 r.hang = abs(r.lx) > 1.28 ? 1 : 0;
 r.ly = lerp(r.ly, r.hang ? 0.98 : BED, ease(6, d));
 TR.toWorld(v2.set(s.x, 0, s.z), v2);
 standBed(r, d, atan2(-(v2.x - r.x), -(v2.z - r.z)));
 if (e < 0.35 && r.wait <= 0) {
  r.bang -= d;
  r.reach = 1;
  if (r.bang < 0) {
   r.bang = 0.7;
   r.hits++;
   if (cab) tryDoor(r, t, 7);
   else hurt(t, 6);
   rumble(t, 140, 0.8);
   if ((cab ? wayIn(TR, t.seat) && r.hits > 1 : r.hits > 1) && t.safe <= 0 && t.gcd <= 0 && G.gcd <= 0 && !busyGrab(r)) {
    r.hits = 0;
    startGrab(t, r, 'seat');
   }
  }
 }
}
function standBed(r, d, yaw) {
 TR.toWorld(v2.set(r.lx, r.ly, r.lz), v2);
 r.x = v2.x;
 r.z = v2.z;
 r.yaw = wrap(r.yaw + wrap(yaw - r.yaw) * ease(8, d));
 if (r.hang) hold(r, 0);
 else r.hold = 0;
 pose(r, d, v2.y, 0.3 + 0.08 * sin(G.t * 5 + r.ph));
}
/** put this raider on to the truck: from a car, or from beside it */
/** the harpoon takes the driver out of the car */
export function yankDriver(c, vx, vz) {
 const r = c.who[0];
 if (!r?.b) return;
 knockR(r, vx, 4.2, vz, 3);
 hurtRaider(r, 80, vx * 0.5, vz * 0.5, true, 2);
}
export function boardTruck(r) {
 const from = r.car,
  a = TR.toLocal(v1.set(r.x, TR.p.y, r.z), v1),
  sd = a.x < 0 ? -1 : 1;
 r.x0 = r.x;
 r.z0 = r.z;
 r.y0 = ground(r.x, r.z);
 r.bl ??= new V.Vector3();
 if (from) {
  const s = from.seats[r.seat];
  r.bl.set(s.x, s.stand ? s.y - 0.96 : s.y - 0.2, s.z);
  if (from.who) from.who[r.seat] = undefined;
  r.car = null;
  r.seat = -1;
 }
 r.bcar = from || null;
 r.lx = sd * 0.75;
 r.lz = clamp(a.z, 2.2, 4.8);
 r.ly = BED;
 r.bt = 0;
 r.hits = 0;
 r.s = 'board';
 shout(r);
}
// ---- cars ----
function rideStep(r, d) {
 const c = r.car;
 if (!c) {
  r.s = 'hunt';
  return;
 }
 const s = c.seats?.[r.seat] || {x: 0, y: 1, z: 0};
 if (c.dead || c.hp <= 0 || c.fire > 0.5 || c.bail) {
  const v = c.v ? hypot(c.v.x, c.v.z) : 0;
  leaveCar(r);
  collide(r, RT.r);
  if (v > 5) knockR(r, r.vx * 0.8, 1.8, r.vz * 0.8, 1.6);
  else {
   r.s = 'hunt';
   r.gt = 9;
   r.role = r.nerve < 0.4 ? 'push' : 'hold';
  }
  return;
 }
 if (c.toWorld) {
  c.toWorld(v2.set(s.x, s.y, s.z), v2);
  r.x = v2.x;
  r.z = v2.z;
 }
 r.yaw = c.yaw;
 r.rec = max(0, r.rec - d * 5);
 r.low = 1;
 const t = r.tgt;
 let aim = false;
 if (r.seat > 0) {
  const e = t ? hypot(t.x - r.x, t.z - r.z) : 99;
  const a = t ? wrap(atan2(-(t.x - r.x), -(t.z - r.z)) - c.yaw) : 0;
  aim = !!t && e < r.w.rg * 1.1 && (s.stand || abs(a) < 2.2);
  if (t && inTruck(t) && RA.chase) r.tyre = r.nerve < 0.6 ? r.tyre || pick(['rl', 'rr', 'fl', 'fr']) : null;
  else r.tyre = null;
  r.low = lerp(r.lw ?? 1, aim ? 0 : 1, ease(6, d));
  r.lw = r.low;
  trigger(r, d, aim && r.hush <= 0, RT.warn);
 }
 if (s.stand) {
  const w = wrap((t ? wrap(atan2(-(t.x - r.x), -(t.z - r.z)) - c.yaw) : s.back ? PI : 0) - (r.bY || 0));
  r.bY = wrap((r.bY || 0) + w * ease(4, d));
 } else r.bY = 0;
 Object.assign(AO, BASE, {
  x: s.x,
  y: s.stand ? s.y - 0.96 : s.y,
  z: s.z,
  yaw: r.bY,
  sit: !s.stand,
  feet: s.ft === undefined ? (s.ft = c.type ? feetOf(c.type, s) : null) : s.ft,
  crouch: s.stand ? 0.3 : 0,
  mat: c.mat || c.g?.matrixWorld || null,
  long: r.w.long,
  hand2: r.gm.u.hand2,
  rec: r.rec,
  reload: r.rel,
  low: r.low
 });
 if (r.seat === 0) {
  hA.set(s.x - 0.17, s.y + 0.3, s.z - 0.52);
  hB.set(s.x + 0.17, s.y + 0.3, s.z - 0.52);
  AO.handL = hA;
  AO.handR = hB;
  AO.headYaw = t ? clamp(wrap(atan2(-(t.x - r.x), -(t.z - r.z)) - c.yaw), -1.1, 1.1) : 0;
  AO.lean = 0.08;
 } else if (aim || r.low < 0.9) {
  aimPt(r, v4);
  AO.aim = v4;
  const sd = s.side || Math.sign(s.x) || 1;
  if (!s.stand) {
   /* out of the window */ const o = 1 - r.low;
   AO.x = s.x + sd * 0.24 * o;
   AO.y = s.y + 0.1 * o;
   AO.headRoll = -sd * 0.12 * o;
  }
 } else {
  hA.set(s.x - 0.12, s.y + 0.22, s.z - 0.4);
  hB.set(s.x + 0.14, s.y + 0.18, s.z - 0.36);
  if (s.stand) {
   hA.y = s.y + 0.05;
   hB.y = s.y + 0.05;
   const q = sin(r.bY),
    w = cos(r.bY);
   for (const h of [hA, hB]) {
    const x = h.x - s.x,
     z = h.z - s.z;
    h.x = s.x + x * w + z * q;
    h.z = s.z - x * q + z * w;
   }
  }
  AO.handL = hA;
  AO.handR = hB;
 }
 r.b.anim(AO);
 AO.mat = null;
 AO.handL = AO.handR = AO.aim = null;
 placeGun(r);
}
function driveCar(c, d) {
 const dr = c.who?.[0];
 if (!dr || dr.s !== 'drive') return;
 const ch = RA.chase,
  k = (c.ai ??= {
   t: 0,
   job: c.job || 'ram',
   drop: 3,
   side: c.side || (rnd() < 0.5 ? -1 : 1),
   st: 'chase',
   stuck: 0,
   rev: 0,
   ram: RT.ramEvery * (0.5 + rnd() * 0.5),
   by: 0,
   want: 0
  });
 k.t += d;
 k.ram -= d;
 const v = hypot(c.v.x, c.v.z),
  fx = -sin(c.yaw),
  fz = -cos(c.yaw),
  sp = c.v.x * fx + c.v.z * fz;
 if (c.on === false && c.fuel > 0) c.on = true;
 const a = TR.toLocal(v1.set(c.p.x, TR.p.y, c.p.z), v1),
  lx = a.x,
  lz = a.z - 1,
  ts = TR.v.length(),
  dist = hypot(c.p.x - TR.p.x, c.p.z - TR.p.z),
  s = -c.p.z;
 const front = k.job === 'drop' && ch && !ch.off;
 if (abs(lx) > 1.6 && dist < 16) k.side = lx < 0 ? -1 : 1;
 let gx, gz, want;
 if (k.job === 'haul') {
  // the tanker and its escort keep to the road and run when you come close
  const g = s + 13 + v * 0.7,
   off = c.wh.filter(w => w.off || w.hp < 30).length;
  gx = World.WIDE(g) > 0.3 ? World.laneX(g, Math.sign(c.p.x - roadX(s)) || 1, abs(k.lane || 0)) : roadX(g) + (k.lane || 0);
  gz = -g;
  want = k.lim && s > k.lim - 30 ? max(0, (k.lim - s) * 0.35 - 1) : (dist < 24 ? 12.8 : dist < 60 ? 11 : dist < 90 ? 8 : 4.5) - off * 2.6;
  if (k.lead) {
   const e = hypot(k.lead.p.x - c.p.x, k.lead.p.z - c.p.z),
    bh = -k.lead.p.z - s;
   want = clamp((k.lead.spd || 0) + (bh - 13) * 0.5, 0, 17);
   if (k.lead.spd < 1) c.bail = true;
  }
 } else if (!ch || ch.off) {
  // had enough: turn round and go
  gx = c.p.x + fx * 20;
  const back = ch?.dir || -1;
  gz = c.p.z - back * 24;
  gx = roadX(clamp(s + back * 24, World.START ?? 0, World.END));
  want = 13;
 } else if (ts < 2.2 && dist < 30) {
  // the truck has stopped: park near it and get out
  want = dist > 13 ? 7 : 0;
  gx = TR.p.x + ((c.p.x - TR.p.x) / dist) * 9;
  gz = TR.p.z + ((c.p.z - TR.p.z) / dist) * 9;
  if (dist < 19 && v < 1.6) {
   k.by += d;
   if (k.by > 0.5) c.bail = true;
  }
 } else {
  k.by = 0;
  const ram = !front && k.ram < 0 && dist < 9,
   passed = front && lz < -9,
   off = ram ? 0.6 : passed ? 0.3 : 3.9 + (k.n > 1 ? 0.5 : 0),
   ah = front ? -17 : ram ? -1.5 : k.n > 1 ? 5 : -0.4;
  TR.toWorld(v2.set(k.side * off, 0, 1 + ah), v2);
  const lead = clamp(dist * 0.045, 0.12, 1.1);
  gx = v2.x + TR.v.x * lead;
  gz = v2.z + TR.v.z * lead;
  if (dist > 26) {
   /* far off: use the road */ const g = s + (front && lz < -7 ? 1 : clamp(-TR.p.z - s, -1, 1)) * (14 + v * 0.6);
   const sd = World.WIDE(g) > 0.3 ? Math.sign(c.p.x - roadX(s)) || 1 : k.side;
   gx = World.laneX(g, sd, 1.2);
   gz = -g;
  } else {
   const rx = roadX(-gz),
    lm = 6.6 + World.WIDE(-gz) * 0.75;
   if (abs(gx - rx) > lm) {
    k.side = -k.side;
    gx = rx + clamp(gx - rx, -lm, lm);
   }
  }
  const along = -(lz - ah);
  /* + = we are ahead of the wished place, truck space forward is -z */ want = dist > 26 ? 19 : clamp(ts - along * 0.75 * 1, 2, 20);
  if (along < -6) want = 20;
  if (ch.t < ch.warn && dist < 48 && !front) want = clamp(ts + (dist - 40) * 0.3, 0, 18);
  if (front && lz < -18) want = clamp(ts - (dist - 18) * 0.2, 3, 18);
  if (front && ch.t > ch.warn && lz < -(7 + ts * 1.05) /* always far enough to steer round it */ && abs(lx) < 5 && dist < 40 && ts > 3 && (k.drop -= d) < 0) {
   k.drop = [0, 7, 5.5, 4.5, 3.8][nP()] + rnd() * 2;
   dropHazard(c, ch);
  }
  if (ram && (abs(lx) < 2.1 || k.ram < -2.6)) {
   k.ram = RT.ramEvery * (0.8 + rnd() * 0.7) * (TR.look.back === 3 ? 1.6 : 1);
   if (dist < 8) {
    S.metal(c.p.x, c.p.z, 0.8);
   }
  }
  // send somebody across
  if (ch && !TR.ghost && ch.t > ch.warn && !ram && !front && abs(lx) < 4.7 && abs(lz + ah) < 4.2 && abs(sp - TR.spd) < 4) {
   k.want += d;
   if (k.want > RT.board * 0.35 && ts < 15 && !RA.some(o => o.s === 'board' || o.s === 'bed' || o.on) && G.t > (ch.board || 0)) {
    let b = null;
    for (let i = c.who.length - 1; i > 0; i--)
     if (c.who[i] && c.who[i].rank !== 'boss' && c.who[i].hp > 40 && c.who[i].b) {
      b = c.who[i];
      break;
     }
    if (b) {
     k.want = 0;
     ch.board = G.t + RT.board;
     boardTruck(b);
    }
   }
  } else k.want = max(0, k.want - d);
 }
 // ahead of a moving truck: turn round in good time and let it come up, instead of a pass head-on and a long hunt after it
 if (ch && !ch.off && !front && k.job !== 'haul' && ts > 5 && lz < -9 && dist < 75) {
  const w = -TR.v.z < 0 ? -1 : 1,
   g = s + w * 16,
   hd = (fx * TR.v.x + fz * TR.v.z) / ts;
  gx = roadX(g) + k.side * 2.2;
  gz = -g;
  want = hd < 0.5 ? min(9, want) : clamp(ts - clamp(dist * 0.13, 1.5, 7), 3, 17);
 }
 // front car, and the truck stands: wait a little, then come back for it
 if (front && dist > 30 && ts < 2.2) {
  want = 0;
  k.wt = (k.wt || 0) + d;
  if (k.wt > 4) {
   k.wt = 0;
   k.job = 'ram';
  }
 }
 // lost between the trees: a real way back to the road
 if (k.way) {
  k.wt2 -= d;
  while (k.way.length && hypot(k.way[0].x - c.p.x, k.way[0].z - c.p.z) < 3.2) k.way.shift();
  if (k.way.length && k.wt2 > 0) {
   gx = k.way[0].x;
   gz = k.way[0].z;
   want = clamp(want, 3, 8);
  } else k.way = null;
 }
 let er = wrap(atan2(-(gx - c.p.x), -(gz - c.p.z)) - c.yaw),
  bend = 0;
 // nine feelers as wide as the car: the free one nearest to where it wants to go
 if ((k.ft = (k.ft || 0) - 1) < 0) {
  k.ft = 4;
  const L = 6 + v * 0.85,
   e0 = clamp(er, -1, 1);
  let bs = 1e9;
  k.fr = 1;
  segY = 0.6;
  for (let i = 0; i < 10; i++) {
   const th = i === 9 ? e0 : -1 + i * 0.25,
    yw = c.yaw + th,
    ax = -sin(yw),
    az = -cos(yw);
   let fr = 1;
   for (const o of c.type === 'tanker' ? [-1.4, 0, 1.4] : [-1.05, 1.05]) {
    segA = c.p.x + az * o;
    segB = c.p.z - ax * o;
    segC = segA + ax * L;
    segD = segB + az * L;
    segBest = 1;
    segW = null;
    near(segB, segD, segCar);
    fr = min(fr, segBest);
   }
   const sc = abs(th - e0) + (1 - fr) * 2.8 + (fr < 1 && fr * L < 3.5 ? 1.5 : 0);
   if (sc < bs) {
    bs = sc;
    k.th = c.yaw + th;
    k.fr = fr;
    k.on0 = i === 9;
   }
  }
 }
 if (!k.on0) er = wrap(k.th - c.yaw);
 if (k.fr < 1) want = min(want, 4 + k.fr * (6 + v * 0.85) * 0.9);
 for (const o of carsOf())
  if (o !== c && !o.dead) {
   const x = o.p.x - c.p.x,
    z = o.p.z - c.p.z,
    e = hypot(x, z),
    f = x * fx + z * fz;
   if (e < 7 && f > 0) {
    const sd = x * fz - z * fx;
    bend += (sd > 0 ? -1 : 1) * 0.35 * (1 - e / 7);
    want = min(want, (o.spd || 0) + 2);
   }
  }
 er += bend;
 if (k.rev > 0) {
  k.rev -= d;
  c.gas = -0.8;
  c.steer = clamp(er * 1.6, -1, 1);
  c.hand = false;
  return;
 }
 if (want > 2 && v < 0.9) k.stuck += d;
 else k.stuck = max(0, k.stuck - d * 2);
 if (k.stuck > 1.3) {
  k.stuck = 0;
  k.rev = 1.1 + rnd() * 0.6;
  k.fails = (k.fails || 0) + 1;
  if (k.fails > 5 && dist < 45) c.bail = true;
  if (k.fails > 1 && World.NAV) {
   const g = clamp(s + clamp(-TR.p.z - s, -22, 22), World.START ?? 0, World.END);
   k.way = World.NAV.find(c.p, {x: roadX(g), z: -g}, 1.3, false);
   k.wt2 = 9;
  }
  // nobody can see it any more: it finds the road again far behind
  if (k.fails > 1 && dist > 58 && ch && !ch.off && (k.bk || 0) < 2 && !live().some(p => hypot(p.x - c.p.x, p.z - c.p.z) < 50)) {
   const g = -TR.p.z - ch.dir * 72;
   if (g > (World.START ?? 0) + 6 && g < World.END - 6) {
    const x = roadX(g),
     y = World.roadYaw(g) + (ch.dir < 0 ? PI : 0);
    c.p.set(x, ground(x, -g) + 0.75, -g);
    c.q.set(0, sin(y / 2), 0, cos(y / 2));
    c.w.set(0, 0, 0);
    c.v.set(-sin(y), 0, -cos(y)).multiplyScalar(11);
    k.fails = 0;
    k.rev = 0;
    k.way = null;
    k.bk = (k.bk || 0) + 1;
   }
  }
 }
 if (v > 6) k.fails = 0;
 c.steer = clamp(-er * lerp(2.2, 1.3, min(1, v / 16)), -1, 1);
 const dv = want - sp;
 c.gas = dv > 0 ? clamp(dv * 0.4, 0.05, 1) : clamp(dv * 0.35, -1, 0);
 if (abs(er) > 1.2 && v > 7) c.gas = min(c.gas, -0.3);
 c.hand = want === 0 && v < 4;
}
/** n cars full of raiders. They come from behind, or from ahead if there is not enough road behind */
export function raidCars(n = 1, o = {}) {
 if (!Cars.addCar) {
  /* no cars yet: they come on foot */ const s = -TR.p.z,
   k = clamp(n * 2, 2, 5),
   a = [];
  for (let i = 0; i < k; i++) {
   const x = TR.p.x + (i % 2 ? 1 : -1) * (16 + rnd() * 8),
    z = TR.p.z - (30 + rnd() * 12) * (o.behind ? -1 : 1);
   a.push(spawnRaider(x, z, {s: 'hunt', gt: 25, goal: {x: TR.p.x, z: TR.p.z}, role: i ? 'push' : 'hold'}));
  }
  return a.length;
 }
 const s = -TR.p.z,
  lo = World.START ?? 0,
  behind = o.behind ?? s - lo > 90,
  dir = behind ? 1 : -1,
  cars = RA.chase && !RA.chase.off ? RA.chase.cars : [],
  gang = o.gang || gangAt(s),
  types = (Cars.DRIVES?.[gang] || ['buggy', 'sedan']).filter(t => t !== 'van' && t !== 'box' && t !== 'bus');
 if (!cars.length) n = max(n, nP() > 2 && G.stage ? 3 : 2);
 n = clamp(n + (nP() > 3 && G.stage ? 1 : 0), 1, 4 - cars.length);
 const had = cars.length;
 for (let i = 0; i < n; i++) {
  const ahead = behind && (had + i === 2 || (had + i === 1 && n + had === 2)),
   S_ = clamp(ahead ? s + 78 : s - dir * (62 + i * 13), lo + 4, World.END - 4),
   x = World.laneX(S_, i % 2 ? 1 : -1, 1.8),
   z = -S_,
   yaw = World.roadYaw(S_) + (dir < 0 ? PI : 0),
   lead = !had && !i,
   c = Cars.addCar(o.types?.[i] || (lead ? (gang === 'toll' ? 'van' : 'pickup') : types[(i + floor(rnd() * 3)) % types.length]), x, z, yaw, {
    raider: true,
    gang
   });
  if (!c) continue;
  const at = had + i;
  c.job = at === 0 ? 'ram' : at === 2 || (at === 1 && n + had === 2) ? 'drop' : 'board';
  c.side = at % 2 ? 1 : -1;
  c.on = true;
  c.fuel = max(c.fuel || 0, 18);
  c.ai = null;
  c.v.set(-sin(yaw), 0, -cos(yaw)).multiplyScalar(behind ? 13 : 5);
  c.who ??= [];
  const crew = min(c.seats?.length || 2, 1 + (nP() > 1 ? 2 : 1) + (nP() > 3 ? 1 : 0));
  for (let q = 0; q < crew; q++)
   spawnRaider(x, z, {
    car: c,
    seat: q,
    gun: q ? pick(['smg', 'shotgun', 'rifle', 'pistol']) : 'pistol',
    gang,
    rank: !q ? 'normal' : lead && q === 1 ? 'boss' : q === 1 && at === 2 ? 'thrower' : q === 2 ? 'heavy' : 'normal'
   });
  cars.push(c);
 }
 if (had) {
  return cars.length;
 }
 RA.chase = {
  cars,
  gang,
  t: 0,
  dir,
  off: false,
  warn: 6,
  beat: 0,
  board: G.t + RT.board * 1.2,
  away: 0,
  boss: RA.find(r => r.rank === 'boss' && r.car === cars[0])
 };
 say((behind ? 'Dust and headlights behind us. ' : 'Headlights ahead. ') + GANGS[gang] + '!', 4);
 return cars.length;
}
// their horn and the drumming on the doors, before they reach you and now and then after
function racket(ch, d) {
 if ((ch.beat -= d) > 0 || ch.off) return;
 const c = ch.cars.find(c => !c.dead);
 if (!c) return;
 const n = (ch.n = (ch.n | 0) + 1),
  loud = S.at(c.p.x, c.p.z)[0] * (ch.t < ch.warn + 2 ? 1 : 0.45);
 ch.beat = n % 4 === 3 ? 0.22 : 0.4;
 S.noise(0.16, n % 2 ? 110 : 170, 0.55 * max(0.15, loud), 0, 'lowpass');
 if (n % 12 === 1)
  S.tone(ch.gang === 'toll' ? 330 : ch.gang === 'timber' ? 98 : 147, ch.gang === 'toll' ? 440 : 92, 0.9, 0.3 * max(0.2, loud), 0, 'sawtooth', 900);
}
function stepChase(d) {
 const ch = RA.chase;
 if (!ch) return;
 ch.t += d;
 racket(ch, d);
 const lead = ch.cars[0],
  boss = ch.boss;
 if (!ch.off && lead && (lead.dead || boss?.s === 'dead')) {
  ch.off = true;
  say('Their boss is finished. The others are turning away', 3.5);
 }
 let any = 0,
  nr = 1e9,
  i = 0;
 for (const c of ch.cars) {
  const w = c.who || [];
  if (!c.dead && w[0]?.s === 'drive') {
   any++;
   nr = min(nr, hypot(c.p.x - TR.p.x, c.p.z - TR.p.z));
   if (c.ai) c.ai.n = i++;
  } else if (!c.dead && !c.bail) {
   /* driver shot: somebody slides over, or they all get out */ const o = w.find((q, j) => j && q && q.b && q.s === 'ride');
   if (o) {
    c.swap = (c.swap || 0) + d;
    c.gas = 0;
    if (c.swap > 1.6) {
     w[o.seat] = undefined;
     w[0] = o;
     o.seat = 0;
     o.s = 'drive';
     c.swap = 0;
    }
   }
  }
 }
 ch.away = nr > RT.loseAt * 0.55 ? ch.away + d : 0;
 if (!ch.off && ((any && ch.away > 9) || ch.t > 150)) {
  ch.off = true;
  say('They are falling back', 3);
 }
 if (!any || (ch.off && nr > 90)) {
  RA.chase = null;
  for (const c of ch.cars)
   for (const r of c.who || [])
    if (r && r.nd > 80) {
     drop(r);
     r.s = 'off';
    }
 }
}
// ---- stealing petrol ----
/** one raider creeps up to the parked truck with a hose and a can */
export function raidSiphon() {
 if (RA.some(r => r.s === 'sneak' || r.s === 'siphon')) return null;
 for (let i = 0; i < 24; i++) {
  const a = rnd() * 6.28,
   e = 26 + rnd() * 12,
   x = TR.p.x + cos(a) * e,
   z = TR.p.z + sin(a) * e;
  if (inside(x, z)) continue;
  let ok = true;
  for (const p of live())
   if (hypot(p.x - x, p.z - z) < 18 || (hypot(p.x - x, p.z - z) < vis() && los(p.x, p.z, x, z) && abs(wrap(atan2(-(x - p.x), -(z - p.z)) - (p.wyaw || 0))) < 1))
    ok = false;
  if (ok) return spawnRaider(x, z, {s: 'sneak', gun: 'pistol', look: 0});
 }
 return null;
}
function sneakStep(r, d) {
 r.tyre = null;
 let w = null,
  wd = 99;
 for (const p of live()) {
  if (p.mode === 'down') continue;
  const e = hypot(p.x - r.x, p.z - r.z),
   f = abs(wrap(atan2(-(r.x - p.x), -(r.z - p.z)) - (p.wyaw || 0)));
  if ((e < 4 || (e < min(17, vis()) && f < 0.6)) && los(p.x, p.z, r.x, r.z) && e < wd) {
   wd = e;
   w = p;
  }
 }
 if ((w && (r.spot = (r.spot || 0) + d) > 0.7) || r.foe) {
  // caught
  if (!r.cau) {
   r.cau = true;
   shout(r);
   say(r.fuel > 1 ? 'Someone was stealing our petrol!' : 'Someone is creeping round the truck', 3);
  }
  r.tgt = w;
  r.last = w;
  if (r.nerve < 0.6 || r.fuel > 12) {
   r.s = 'flee';
   r.gt = 20;
  } else {
   r.s = 'hunt';
   r.gt = 9;
   r.role = 'hold';
  }
  return;
 }
 TR.toWorld(v2.set(-1.95, 0, 1.9), v2);
 r.dest ??= {x: 0, z: 0};
 r.dest.x = v2.x;
 r.dest.z = v2.z;
 const e = hypot(v2.x - r.x, v2.z - r.z);
 r.low = 1;
 if (e > 0.45) {
  r.s = 'sneak';
  r.kn = lerp(r.kn, 0, ease(5, d));
  r.cr = lerp(r.cr, 0.75, ease(4, d));
  go(r, r.dest, e > 14 ? 2.6 : 1.5, d);
  if (abs(TR.spd) > 3 && r.age > 12) {
   r.s = 'flee';
   r.gt = 8;
  }
  pose(r, d);
  return;
 }
 stop(r, d);
 r.s = 'siphon';
 turn(r, TR.yaw - PI / 2, d, 8);
 r.kn = lerp(r.kn, 1, ease(5, d));
 r.cr = 0;
 if (abs(TR.spd) > 0.8 || TR.fuel <= 1 || r.fuel >= RT.siphonMax) {
  r.s = 'flee';
  r.gt = 20;
  return;
 }
 const q = min(TR.fuel, RT.siphonRate * d);
 TR.fuel -= q;
 r.fuel += q;
 r.voice -= d;
 if (r.voice < 0) {
  r.voice = 1.5;
  S.noise(0.5, 420 + rnd() * 200, 0.1 * S.at(r.x, r.z)[0], 0, 'bandpass');
 }
 TR.toWorld(hA.set(-1.3, 0.95, 1.75), hA);
 TR.toWorld(hB.set(-1.55, 0.6, 2.05), hB);
 r.hold = 1;
 pose(r, d);
 r.hold = 0;
}
let quietT = 0,
 sipT = 60;
function director(d) {
 if (!RA.auto || G.mode === 'menu') return;
 sipT -= d;
 let e = 99;
 for (const p of live()) e = min(e, inTruck(p) ? 0 : hypot(p.x - TR.p.x, p.z - TR.p.z));
 quietT = e > RT.siphonAlone && abs(TR.spd) < 0.5 ? quietT + d : 0;
 if (quietT > RT.siphonAfter && sipT < 0 && TR.fuel > 12 && !RA.chase && !RA.camps.some(c => c.st === 'fight')) {
  if (raidSiphon()) sipT = RT.siphonEvery;
  else sipT = 8;
 }
}
// ---- a camp thinks together ----
function startFight(cs) {
 if (cs.st === 'fight') return;
 cs.st = 'fight';
 cs.t = 0;
 if (RA.deal?.camp === cs.camp) RA.deal = null;
 let i = 0;
 for (const r of cs.squad)
  if (downable(r) && r.s !== 'surrender' && r.s !== 'flee') {
   if (r.s === 'idle') r.s = 'hunt';
   r.gt = 12;
   r.warm = min(r.warm, 0.15);
   r.goal ??= {x: TR.p.x, z: TR.p.z};
   i++;
  }
 roles(cs);
}
function roles(cs) {
 const a = cs.squad.filter(r => downable(r) && r.s !== 'surrender' && r.s !== 'flee');
 let fl = 0,
  pu = 0;
 const n = a.length;
 for (const r of a) {
  r.role =
   r.w.rg < 20 && pu < 1 + (n > 5)
    ? (pu++, 'push')
    : (r.gun === 'smg' || r.gun === 'rifle') && !a.some(q => q !== r && q.role === 'sup')
      ? 'sup'
      : n > 2 && fl < 1 + (n > 5)
        ? (fl++, 'flank')
        : 'hold';
 }
}
const LINES = {stop: ['"Stop the truck!"', '"Stop! Engine off!"', '"You! Stop right there!"'], back: ['"Stay back!"', '"Not one more step!"']};
function campStep(cs, d) {
 const c = cs.camp;
 cs.t += d;
 if (cs.st === 'done') {
  return;
 }
 let up = 0,
  seen = null,
  e0 = 1e9,
  foot = null,
  fe = 1e9;
 for (const r of cs.squad) {
  if (!downable(r)) continue;
  if (r.s !== 'surrender' && r.s !== 'flee') up++;
  if (r.b && r.tgt) {
   const e = hypot(r.tgt.x - c.x, r.tgt.z - c.z);
   if (inTruck(r.tgt)) {
    if (e < e0) {
     e0 = e;
     seen = r.tgt;
    }
   } else if (e < fe) {
    fe = e;
    foot = r.tgt;
   }
  }
 }
 if (!up) {
  if (cs.squad.every(r => r.s === 'dead' || r.s === 'off' || r.s === 'surrender' || r.s === 'flee')) {
   cs.st = 'done';
   if (RA.deal?.camp === c) RA.deal = null;
   if (cs.t > 1 && cs.told) say('It is quiet again. Search them', 3.5);
  }
  return;
 }
 const s = -TR.p.z,
  to = c.s - s,
  v = TR.v.length(),
  dist = hypot(TR.p.x - c.x, TR.p.z - c.z),
  block = c.kind === 'block';
 if (cs.st === 'calm') {
  if (!seen && !foot) return;
  cs.t = 0;
  cs.told = 1;
  const by = cs.squad.find(r => r.b && r.tgt && r.s === 'idle') || cs.squad[0];
  shout(by);
  if (block && seen) {
   cs.st = 'warn';
   cs.talk = null;
   say(pick(LINES.stop), 3);
   S.shout || S.jump?.(0.5);
  } else {
   cs.st = 'warn';
   cs.foot = true;
   say(pick(LINES.back), 2.4);
  }
  return;
 }
 if (cs.st === 'warn') {
  for (const r of cs.squad) if (r.foe === null && r.b && r.s === 'idle') r.warm = 0;
  if (cs.foot && !(seen && block)) {
   if (cs.t > (block ? 3.2 : 1.5) && (fe < (block ? 13 : 30) || (c.kind !== 'block' && (seen || foot)))) startFight(cs);
   else if (!foot && cs.t > 7) {
    cs.st = 'calm';
    cs.foot = false;
   }
   return;
  }
  if (!seen && !foot && dist > RT.stopFrom + 12) {
   cs.st = 'calm';
   return;
  }
  if (v < 1.3 && dist < 48 && cs.t > 0.8) {
   cs.still = (cs.still || 0) + d;
   if (cs.still > 0.7) offer(cs);
  } else cs.still = 0;
  if (cs.t > RT.stopTime * 0.55 && !cs.two && v > 4 && dist < 42) {
   cs.two = 1;
   say('"Last warning!"', 2);
   shout(cs.squad.find(r => r.b) || cs.squad[0]); /* one over the roof */
  }
  if ((v > 4.5 && (dist < 11 || to < -3)) || (cs.t > RT.stopTime && v > 1.3 && dist < 40)) {
   say(to < 4 && v > 9 ? '"They\'re going through! Shoot!"' : '"Light them up!"', 2.4);
   startFight(cs);
  }
  return;
 }
 if (cs.st === 'deal') {
  const D = RA.deal;
  if (!D || D.camp !== c) return;
  D.t -= d;
  if (v > 3.4) {
   cs.run = (cs.run || 0) + d;
   if (cs.run > 0.6) {
    say('"They\'re running!"', 2);
    startFight(cs);
   }
  } else cs.run = 0;
  if (D.t <= 0) {
   say('"Time\'s up."', 2);
   startFight(cs);
  }
  return;
 }
 if (cs.st === 'paid') {
  const b = c.bar;
  if (b) {
   b.up = min(1, (b.up || 0) + d / 1.6);
   if (b.c) b.c.off = b.up > 0.3;
   if (b.g) {
    b.rz ??= b.g.rotation.z;
    b.g.rotation.z = b.rz + b.up * 1.25;
   }
  }
  if ((to < -25 && dist > 40) || (cs.t > 120 && dist > 70)) {
   cs.st = 'calm';
   for (const r of cs.squad) r.seen = 0;
   if (to < 0) cs.st = 'done';
  }
  return;
 }
 if (cs.st === 'fight') {
  cs.max = max(cs.max || 0, up);
  if (!cs.broke && cs.max > 2 && up <= 1 + (cs.max > 6) && !cs.squad.some(r => r.rank === 'boss' && downable(r))) {
   cs.broke = true;
   say(pick(['"Fall back! Fall back!"', '"Forget it, run!"']), 2.4);
   for (const r of cs.squad)
    if (downable(r) && r.b && r.s !== 'surrender' && r.s !== 'flee' && !r.on && !r.car && r.s !== 'grab' && r.s !== 'drag') {
     r.morale = true;
     if (r.nerve < 0.4 && nearest(r, 16)) give(r);
     else {
      r.s = 'flee';
      r.gt = 20;
      r.cov = null;
     }
    }
  }
  cs.rl = (cs.rl || 6) - d;
  if (cs.rl < 0) {
   cs.rl = 7 + rnd() * 4;
   roles(cs);
  }
  const any = cs.squad.some(r => r.b && r.tgt);
  cs.lost = any ? 0 : cs.lost + d;
  // they give chase in their own cars once if you break through
  if (!cs.sent && to < -18 && v > 5 && Cars.addCar && !RA.chase && up > 1) {
   cs.sent = true;
   const a = c.cars?.length ? 1 + (nP() > 2 && c.cars.length > 1) : 0;
   if (a) raidCars(a, {behind: true});
  }
  if (cs.lost > 25 && dist > 60) {
   cs.st = 'calm';
   cs.lost = 0;
   cs.foot = false;
  }
 }
}
function offer(cs) {
 const n = nP(),
  scrap = G.bag ? G.bag.scrap || 0 : G.scrap || 0;
 let k = 'fuel',
  a = Math.round(RT.fuelWant * (0.7 + 0.1 * n));
 if (TR.fuel < a + 9) {
  if (scrap >= 1) {
   k = 'scrap';
   a = min(scrap, RT.scrapWant + (n > 2 ? 1 : 0));
  } else a = max(3, floor(TR.fuel * 0.3));
 } else if (rnd() < 0.35 && scrap >= RT.scrapWant) {
  k = 'scrap';
  a = RT.scrapWant + (n > 2 ? 1 : 0);
 }
 cs.st = 'deal';
 cs.t = 0;
 let b = null,
  bd = 1e9;
 for (const r of cs.squad)
  if (r.b && r.s === 'idle') {
   const e = hypot(r.x - TR.p.x, r.z - TR.p.z);
   if (e < bd) {
    bd = e;
    b = r;
   }
  }
 cs.talk = b;
 if (k === 'fuel') k = 'petrol';
 if (TR.look?.paint === 4) a = max(2, Math.ceil(a / 2));
 RA.deal = {camp: cs.camp, want: {k, n: a}, t: RT.dealTime, by: b};
 say(k === 'petrol' ? `"${a} litres of petrol and you can go."` : `"Hand over ${a} scrap and you can go."`, 4);
 if (b) shout(b);
}
const dealCs = () => RA.camps.find(c => c.camp === RA.deal?.camp);
/** hand it over. false if you do not have it */
function pay() {
 const D = RA.deal,
  cs = dealCs();
 if (!D || !cs) return false;
 if (D.want.k === 'petrol') {
  if (TR.fuel + litres() < D.want.n + 3) return false;
  TR.fuel = max(0, TR.fuel - (D.want.n - drain(D.want.n)));
 } else if (G.bag) {
  if ((G.bag.scrap || 0) < D.want.n) return false;
  G.bag.scrap -= D.want.n;
 } else {
  if ((G.scrap || 0) < D.want.n) return false;
  G.scrap -= D.want.n;
 }
 RA.deal = null;
 cs.st = 'paid';
 cs.t = 0;
 for (const r of cs.squad) {
  r.warm = 0;
  r.aimAt = null;
 }
 say(pick(['"Good. Open it up. Let them through."', '"Smart. Go on, go."']), 4);
 return true;
}
function refuse() {
 const cs = dealCs();
 if (!cs) return false;
 RA.deal = null;
 say('"Wrong answer."', 2);
 startFight(cs);
 for (const r of cs.squad) r.warm = -0.5;
 return true;
}
// ---- the light they put on you ----
function light(d) {
 if (!spotL) return;
 const cs = RA.camps.find(c => (c.st === 'warn' || c.st === 'deal' || (c.st === 'fight' && c.t < 14)) && c.camp.kind !== 'camp'),
  r = cs?.squad.find(r => r.b && (r.s === 'idle' || r.s === 'hunt' || r.s === 'cover'));
 RA.light = null;
 if (!r) {
  spotL.intensity = max(0, spotL.intensity - 900 * d);
  if (beamL) beamL.visible = false;
  return;
 }
 const c = (cs.lamp ??= {x: r.home.x + 1, z: r.home.z + 0.6});
 const y = ground(c.x, c.z) + 3.1;
 spotL.position.set(c.x, y, c.z);
 const t = cs.foot && r.tgt ? r.tgt : TR.p,
  k = ease(3.5, d),
  T = spotL.target.position;
 T.x += (t.x - T.x) * k;
 T.z += (t.z - T.z) * k;
 T.y += ((t === TR.p ? TR.p.y + 0.4 : ground(t.x, t.z) + 1.2) - T.y) * k;
 spotL.target.updateMatrixWorld();
 spotL.intensity = lerp(spotL.intensity, 420, k);
 RA.light = spotL;
 if (beamL) {
  beamL.visible = true;
  beamL.position.copy(spotL.position);
  beamL.lookAt(v1.copy(spotL.position).multiplyScalar(2).sub(T));
 }
}
// ---- drawing ----
const BASE = {
 x: 0,
 y: 0,
 z: 0,
 yaw: 0,
 ph: 0,
 spd: 0,
 lean: 0,
 twist: 0,
 crouch: 0,
 kneel: 0,
 headYaw: 0,
 headPitch: 0,
 headRoll: 0,
 jaw: 0,
 handL: null,
 handR: null,
 reach: 0,
 sit: false,
 crawl: false,
 mat: null,
 aim: null,
 long: true,
 hand2: null,
 low: 0,
 rec: 0,
 reload: -1,
 up: 0,
 fly: false
};
function placeGun(r) {
 const g = r.gm;
 if (!g || g.fall) return;
 if (r.b.gun.on) {
  g.position.copy(r.b.gun.p);
  g.quaternion.copy(r.b.gun.q);
 } else slung(r);
}
function pose(r, d, y, lean = 0) {
 const b = r.b,
  sp = r.spd;
 r.skip = (r.skip || 0) + 1;
 const far_ = r.nd > 42 ? 3 : r.nd > 26 ? 2 : 1;
 r.ph += sp * d * b.phRate(sp);
 if (far_ > 1 && (r.skip + FR) % far_) return;
 const fly = AO.fly;
 Object.assign(AO, BASE);
 AO.fly = fly;
 AO.x = r.x;
 AO.z = r.z;
 AO.y = y ?? ground(r.x, r.z) + (inside(r.x, r.z) ? 0.05 : 0);
 AO.yaw = r.yaw;
 // walking backwards or sideways keeps the legs honest: the body measures its own travel
 const f = -(r.vx * sin(r.yaw) + r.vz * cos(r.yaw));
 AO.ph = f < -0.2 ? -r.ph : r.ph;
 AO.spd = sp;
 AO.crouch = r.cr;
 AO.kneel = sp > 0.5 ? 0 : r.kn;
 AO.lean = lean + min(0.2, sp * 0.03);
 AO.d = d * far_;
 AO.reach = r.reach || 0;
 r.reach = max(0, (r.reach || 0) - d * 2.5);
 if (r.up > 0) {
  AO.up = r.up;
  AO.aim = null;
 } else if (r.hold) {
  AO.handL = hA;
  AO.handR = hB;
 } else if (!r.gm.fall && !AO.reach) {
  aimPt(r, v4);
  AO.aim = v4;
  AO.long = r.w.long;
  AO.hand2 = r.gm.u.hand2;
  AO.low = r.low;
  AO.rec = r.rec;
  AO.reload = r.rel;
  if (r.low > 0.6) AO.headYaw = r.hy || 0;
 }
 b.anim(AO);
 AO.d = undefined;
 AO.up = 0;
 placeGun(r);
}
const eyeD = r => {
 let e = 1e9;
 for (const p of live()) {
  const c = p.cam.position;
  e = min(e, hypot(c.x - r.x, c.z - r.z));
 }
 return e;
};
// ---- what they drop and throw: spike strips, burning drums, fire bottles ----
const HZ = [],
 hzPool = {spike: [], drum: [], bottle: [], fire: []};
let hzGeo = null;
function hzMake(kind) {
 if (!hzGeo) {
  const parts = [],
   add = (g, x, y, z, rx = 0, rz = 0) => {
    g.rotateX(rx);
    g.rotateZ(rz);
    g.translate(x, y, z);
    parts.push(g.index ? g.toNonIndexed() : g);
   };
  for (const z of [-0.16, 0.16]) add(new V.BoxGeometry(2.6, 0.035, 0.06), 0, 0.03, z);
  for (let i = 0; i < 14; i++) {
   add(new V.ConeGeometry(0.04, 0.17, 4), -1.23 + i * 0.19, 0.11, i % 2 ? 0.16 : -0.16);
   if (i % 3 === 0) add(new V.BoxGeometry(0.05, 0.03, 0.36), -1.23 + i * 0.19, 0.03, 0);
  }
  const sp = mergeGeometries(parts);
  parts.length = 0;
  add(new V.CylinderGeometry(0.29, 0.29, 0.86, 14), 0, 0, 0, 0, PI / 2);
  for (const x of [-0.43, -0.15, 0.15, 0.43]) add(new V.TorusGeometry(0.295, 0.018, 5, 14).rotateY(PI / 2), x, 0, 0);
  const dr = mergeGeometries(parts);
  parts.length = 0;
  add(new V.CylinderGeometry(0.045, 0.055, 0.2, 8), 0, 0, 0);
  add(new V.CylinderGeometry(0.018, 0.022, 0.09, 6), 0, 0.14, 0);
  hzGeo = {spike: sp, drum: dr, bottle: mergeGeometries(parts)};
 }
 if (kind === 'drum') {
  const g = new V.Group(),
   c = new V.Group(),
   q = (ge, mt) => {
    const m = new V.Mesh(ge, mt);
    m.castShadow = true;
    c.add(m);
    return m;
   };
  q(new V.CylinderGeometry(0.275, 0.275, 0.84, 22, 1, true), Look.M.rust);
  for (const h of [-0.43, -0.14, 0.14, 0.43]) q(new V.TorusGeometry(0.281, 0.014, 6, 24).rotateX(PI / 2).translate(0, h, 0), Look.M.rust);
  q(new V.CylinderGeometry(0.262, 0.262, 0.012, 20).translate(0, -0.41, 0), Look.M.rust);
  const hot = new V.MeshBasicMaterial({color: new V.Color(1.3, 0.2, 0.015), side: V.DoubleSide});
  q(new V.CylinderGeometry(0.25, 0.25, 0.7, 18, 1, true).translate(0, 0.04, 0), hot).castShadow = false;
  q(new V.CircleGeometry(0.25, 18).rotateX(-PI / 2).translate(0, 0.12, 0), hot).castShadow = false;
  for (const a of [0, 2.1, 4.2])
   for (const y of [-0.27, 0, 0.27]) q(new V.CircleGeometry(0.032, 8).translate(0, 0, 0.279).rotateY(a).translate(0, y, 0), hot).castShadow = false;
  c.rotation.z = PI / 2;
  g.add(c);
  Look.scene.add(g);
  return g;
 }
 const g = kind === 'fire' ? new V.Group() : new V.Mesh(hzGeo[kind], Look.M.steel);
 Look.scene.add(g);
 return g;
}
function addHz(kind, o) {
 if (HZ.length > 9) endHz(0);
 const m = hzPool[kind].pop() || hzMake(kind);
 m.visible = true;
 const h = {kind, m, t: 0, fx: 0, hit: {}, vx: 0, vy: 0, vz: 0, ...o};
 m.position.set(h.x, h.y ?? ground(h.x, h.z), h.z);
 m.rotation.set(0, h.yaw || 0, 0);
 HZ.push(h);
 return h;
}
const endHz = i => {
 const h = HZ[i];
 h.m.visible = false;
 hzPool[h.kind].push(h.m);
 HZ.splice(i, 1);
};
export const hz = {HZ, addHz, lob, drop: dropHazard};
const clearHazards = () => {
 while (HZ.length) endHz(0);
};
function dropHazard(c, ch) {
 const n = (ch.drops = (ch.drops | 0) + 1),
  x = c.p.x - sin(c.yaw) * -2.9,
  z = c.p.z - cos(c.yaw) * -2.9;
 if (n % 2) {
  addHz('spike', {x, z, yaw: TR.yaw});
  say('Spikes on the road!', 2);
 } else {
  addHz('drum', {x, z, y: ground(x, z) + 1, vx: c.v.x * 0.25, vz: c.v.z * 0.25, vy: 1, yaw: TR.yaw});
  say('A burning drum! Steer round it!', 2);
 }
 S.metal(x, z, 0.8);
}
function lob(r, t, e) {
 const T = 0.6 + e / 22,
  x = r.x,
  z = r.z,
  y = r.car ? r.car.p.y + 0.9 : ground(x, z) + 1.6,
  tx = t.x + (inTruck(t) ? TR.v.x : t.vx || 0) * T * 0.8 + (rnd() - 0.5) * 2,
  tz = t.z + (inTruck(t) ? TR.v.z : t.vz || 0) * T * 0.8 + (rnd() - 0.5) * 2;
 addHz('bottle', {x, y, z, vx: (tx - x) / T, vz: (tz - z) / T, vy: (ground(tx, tz) + 0.6 - y) / T + 4.9 * T});
 if (G.msgT <= 0) say('Fire bottle!', 1.5);
}
const flames = (x, y, z, w, k) =>
 Look.puff(x + (rnd() - 0.5) * w, y, z + (rnd() - 0.5) * w, {
  vy: 1.2 + rnd() * 1.4,
  s: 0.1 + 0.14 * rnd() * k,
  g: -0.1,
  l: 0.45,
  glow: 1.7,
  r: 1,
  gn: 0.36,
  b: 0.05
 });
const scorch = (x, z, R, n, car) => {
 for (const p of live()) if (p.mode !== 'down' && p.mode !== 'dead' && (!inTruck(p) || p.seat > 1) && hypot(p.x - x, p.z - z) < R) hurt(p, n);
 if (car && TR.near(x, z, R * 0.5)) {
  TR.hurt(TR.toLocal(v3.set(x, TR.p.y, z), v3).z < -1 ? 'bonnet' : 'engine', car);
  rumble(live()[0], 100, 0.4);
 }
};
function stepHazards(d) {
 for (let i = HZ.length - 1; i >= 0; i--) {
  const h = HZ[i],
   m = h.m.position;
  h.t += d;
  if (h.kind === 'spike') {
   const cy = cos(h.yaw),
    sy = sin(h.yaw),
    on = (x, z) => abs((x - h.x) * cy - (z - h.z) * sy) < 1.35 && abs((x - h.x) * sy + (z - h.z) * cy) < 0.55;
   for (const k in WH) {
    const w = TR.toWorld(v3.set(WH[k][0], 0, WH[k][2]), v3);
    if (!h.hit[k] && on(w.x, w.z)) {
     const n0 = Object.keys(h.hit).length;
     h.hit[k] = 1;
     TR.hurt(k, n0 ? 20 : 50, v4.set(w.x, ground(w.x, w.z) + 0.4, w.z));
     S.metal(w.x, w.z, 1);
    }
   }
   for (const c of carsOf())
    if (!c.raider)
     for (const w of c.wh) {
      if (w.off || h.hit[c.type + w.x + w.z]) continue;
      w.o.getWorldPosition(v3);
      if (on(v3.x, v3.z)) {
       h.hit[c.type + w.x + w.z] = 1;
       c.tyreHurt(w, 80);
      }
     }
   if (h.t > 30) endHz(i);
   continue;
  }
  if (h.kind === 'drum') {
   h.vy -= 9.8 * d;
   h.x += h.vx * d;
   h.z += h.vz * d;
   h.y += h.vy * d;
   const g = ground(h.x, h.z) + 0.3;
   if (h.y < g) {
    h.y = g;
    h.vy = h.vy < -2 ? -h.vy * 0.3 : 0;
    h.vx *= 1 - d * 1.1;
    h.vz *= 1 - d * 1.1;
   }
   m.set(h.x, h.y, h.z);
   h.m.rotation.x += hypot(h.vx, h.vz) * d * 3;
   if ((h.fx -= d) < 0) {
    h.fx = 0.06;
    const a = h.m.rotation.y;
    {
     const u = 0.46;
     Look.puff(h.x - cos(a) * u + (rnd() - 0.5) * 0.16, h.y + 0.04, h.z + sin(a) * u + (rnd() - 0.5) * 0.16, {
      vx: h.vx * 0.8,
      vz: h.vz * 0.8,
      vy: 1.1 + rnd() * 1.7,
      s: 0.16 + 0.16 * rnd(),
      g: -0.28,
      l: 0.3 + 0.25 * rnd(),
      glow: 1.6,
      r: 1,
      gn: 0.3 + 0.12 * rnd(),
      b: 0.04
     });
    }
   }
   Object.assign((h.fl ??= {id: rnd() * 10 + 10}), {x: h.x, y: h.y + 0.12, z: h.z, k: 0.62 * min(1, h.t * 5), vx: h.vx, vz: h.vz});
   if (h.t > 0.5 && TR.near(h.x, h.z, 0.35)) {
    scorch(h.x, h.z, 3.2, 14, 14);
    TR.hurt(TR.toLocal(v3.set(h.x, TR.p.y, h.z), v3).x < 0 ? 'fl' : 'fr', 22);
    S.metal(h.x, h.z, 1.6);
    for (let k = 0; k < 14; k++) flames(h.x, h.y, h.z, 1.8, 2);
    G.shake = max(G.shake, 0.4);
    endHz(i);
   } else if (h.t > 12) endHz(i);
   continue;
  }
  if (h.kind === 'bottle') {
   h.vy -= 9.8 * d;
   h.x += h.vx * d;
   h.z += h.vz * d;
   h.y += h.vy * d;
   m.set(h.x, h.y, h.z);
   h.m.rotation.x += 9 * d;
   if ((h.fx -= d) < 0) {
    h.fx = 0.05;
    flames(h.x, h.y + 0.1, h.z, 0.05, 0.4);
   }
   Object.assign((h.fl ??= {id: rnd() * 10 + 10}), {x: h.x, y: h.y + 0.08, z: h.z, k: 0.17, vx: h.vx, vz: h.vz});
   // it breaks on what it really touches: bonnet, cab roof or the bed, and then burns there while the truck drives on
   let on = null;
   if (h.t > 0.3 && TR.near(h.x, h.z, 0.1)) {
    const l = TR.toLocal(v3.set(h.x, h.y, h.z), v3),
     top = l.z < -1.05 ? 1.5 : l.z < 1.4 ? 2.66 : l.z > 1.6 && abs(l.x) < 0.95 ? 1.12 : 1.4;
    if (l.y < top) on = {lx: l.x, ly: max(0.7, l.y, top - 0.1), lz: l.z};
   }
   if (on || h.y < ground(h.x, h.z) + 0.1) {
    S.glass(h.x, h.z);
    const x = h.x,
     z = h.z,
     y = h.y;
    for (let k = 0; k < 12; k++) flames(x, y, z, 1.4, 1.6);
    endHz(i);
    addHz('fire', {x, z, on});
    if (on) {
     G.shake = max(G.shake, 0.2);
     say(on.lz > 1.4 ? 'The back of the truck is burning! Move away from it!' : 'The truck is burning!', 2.5);
    }
   } else if (h.t > 4) endHz(i);
   continue;
  }
  if (h.on) {
   TR.toWorld(v3.set(h.on.lx, h.on.ly, h.on.lz), v3);
   h.x = v3.x;
   h.y = v3.y;
   h.z = v3.z;
  }
  Object.assign((h.fl ??= {id: rnd() * 10 + 10}), {
   x: h.x,
   y: h.on ? h.y : ground(h.x, h.z),
   z: h.z,
   k: 0.62 * min(1, h.t * 6, (4 - h.t) * 2),
   vx: h.on ? TR.v.x : 0,
   vz: h.on ? TR.v.z : 0
  });
  if ((h.fx -= d) < 0) {
   h.fx = 0.1;
   if (h.on)
    Look.puff(h.x + (rnd() - 0.5) * 1.1, h.y + 0.05, h.z + (rnd() - 0.5) * 1.1, {
     vx: TR.v.x * 0.9,
     vz: TR.v.z * 0.9,
     vy: 1 + rnd() * 1.3,
     s: 0.12 + 0.14 * rnd(),
     g: -0.1,
     l: 0.4,
     glow: 1.7,
     r: 1,
     gn: 0.36,
     b: 0.05
    });
   else flames(h.x, ground(h.x, h.z) + 0.1, h.z, 1.8, 1);
  }
  if ((h.bite = (h.bite || 0) - d) < 0) {
   h.bite = 0.6;
   scorch(h.x, h.z, h.on ? 1.5 : 1.3, 5, h.on && h.on.lz > 1.4 ? 0 : 3);
  }
  if (h.t > 4) endHz(i);
 }
}
// ---- torches: a glowing lens and a beam on the gun when it is dark or thick. No real lights ----
const torches = [];
const tg = new V.CircleGeometry(0.021, 18).rotateY(PI).translate(0, 0, -0.0785),
 tm = new V.MeshBasicMaterial({color: new V.Color(3.4, 2.7, 1.7)}),
 tk = (() => {
  const L = [
   [0.017, 0.017, 0.1, -0.02],
   [0.027, 0.018, 0.03, -0.066],
   [0.02, 0.02, 0.012, 0.02]
  ].map(([a, b, l, z]) => new V.CylinderGeometry(a, b, l, 14).rotateX(-PI / 2).translate(0, 0, z));
  return L;
 })();
/** lamps on their guns dazzle only who they point at */
export function torchGlare() {
 for (const t of torches)
  if (t.visible) {
   v1.set(0, 0, -1).applyQuaternion(t.quaternion);
   glare(t.position.x, t.position.y, t.position.z, v1.x, v1.y, v1.z, 0.2, 0.75);
  }
}
function stepTorches() {
 const dark = (G.vis ?? 60) <= 63 || (G.storm || 0) > 0.3;
 let n = 0;
 for (const r of RA) {
  r.torch = false;
  if (
   !dark ||
   n >= 5 ||
   !r.b ||
   !r.gm ||
   r.gm.fall ||
   r.car ||
   r.on ||
   r.nd > 60 ||
   !(r.s === 'idle' || r.s === 'hunt' || r.s === 'cover') ||
   (r.look === 3 && r.rank === 'normal')
  )
   continue;
  let t = torches[n];
  if (!t) {
   t = torches[n] = new V.Group();
   t.add(new V.Mesh(tg, tm));
   for (const g of tk) {
    const m = new V.Mesh(g, Look.M.dark);
    m.castShadow = true;
    t.add(m);
   }
   if (Look.beam) t.add(Look.beam(13, 1.5, 0.06));
   Look.scene.add(t);
  }
  n++;
  r.torch = true;
  t.visible = true;
  const g = r.gm;
  v1.set(0, 0.03, -1).applyQuaternion(g.quaternion);
  t.position.copy(g.u.muzzle);
  t.position.y -= 0.052;
  t.position.z += 0.13;
  t.position.applyQuaternion(g.quaternion).add(g.position);
  t.lookAt(v2.copy(t.position).sub(v1));
 }
 for (let i = n; i < torches.length; i++) torches[i].visible = false;
}
// ---- everybody ----
export function stepRaiders(d) {
 stepHazards(d);
 if (!RA.length && !RA.camps.length) {
  director(d);
  return;
 }
 FR++;
 // gunfire and the horn carry
 if (G.shots !== RA.shots0) {
  if (G.shots > (RA.shots0 || 0)) for (const p of live()) if (p.kick > 0.7) hearRaiders(p.x, p.z, 60);
  RA.shots0 = G.shots;
 }
 if (G.horn > 1.2) hearRaiders(TR.p.x, TR.p.z, 70);
 for (const p of live()) {
  if (p.hx === undefined || hypot(p.x - p.hx, p.z - p.hz) > 2.5) {
   p.hx = p.x;
   p.hz = p.z;
   p.stay = 0;
  } else p.stay += d;
 }
 for (const cs of RA.camps) campStep(cs, d);
 stepChase(d);
 for (const c of carsOf()) if (c.who?.[0]?.t === 'raider') driveCar(c, d);
 for (let i = 0; i < RA.length; i++) {
  const r = RA[i];
  const was = r.s;
  step1(r, d);
  // pushed off the truck: keep the truck's speed
  if (r.on && r.s === 'rag') {
   r.on = false;
   r.b.ragStart(TR.v.x, 0.4, TR.v.z);
  }
  if (r.s === 'hunt' && r.on) r.s = 'bed';
  if (r.s !== 'drag') r.fell = undefined;
  if (r.b && (FR + i) % 12 === 0) {
   const e = eyeD(r);
   r.b.far(r.isFar ? e > 21 : e > 25);
   r.isFar = e > (r.isFar ? 21 : 25);
  }
 }
 for (let i = RA.length - 1; i >= 0; i--) if (RA[i].s === 'off' && !RA[i].cs) RA.splice(i, 1);
 light(d);
 stepTorches();
 director(d);
}
