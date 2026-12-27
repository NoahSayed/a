// Smaller vehicles: buggy, pickup, sedan, van. For raiders and for you.
// Same model space as the truck: ground at y 0, nose towards -z. c.p is the centre of mass, c.g.position the model origin.
import {V, G, sin, cos, atan2, hypot, min, max, abs, PI, sqrt, sign, clamp, lerp, ease, smooth, vn, rnd} from './core.js';
import * as WD from './world.js';
import {ground, normal, surf, near, roadX} from './world.js';
import {scene, beam, puff, burst, DUST} from './look.js';
import {glare} from './fx.js';
import {coachMat, dentGeo, dentable, bake} from './coach.js';
import {TR, ATLAS, flatBox, knock, IY} from './truck.js';
import {T} from './core.js';
import {tyre, box, gears, steerLimit, steady, WHEEL, GRAV} from './drive.js';
import {carModel, carKit, GANG, HINGE} from './carbody.js';
import {SPEC, winOf, lampOf} from './bodies.js';
import {stepDoors, resetDoors, fling, NAME} from './doors.js';
import {gunMesh} from './props.js';
const v3 = (x = 0, y = 0, z = 0) => new V.Vector3(x, y, z),
 S0 = WD.START ?? 0,
 S1 = WD.END ?? 1010;
export const CARS = [];
CARS.ev = {crash() {}, boom() {}, hitBreakable() {}, sound() {}, ranOver() {}};
const ev = CARS.ev;
// seats: pelvis x,y,z, eye, where you get out, which side
const seat = (x, y, z, out, stand) => ({x, y, z, eye: [x, y + 0.73, z - 0.1], out: [sign(x) * out[0], out[1]], side: sign(x), stand: !!stand});
export const CAR = {
 buggy: {
  tank: 28,
  m: 780,
  com: [0.56, 0.12],
  in: [0.95, 1.05, 0.35],
  x: 1.0,
  z0: -1.95,
  z1: 1.75,
  top: 1.84,
  wh: [
   [0.86, -1.32, 0.42],
   [0.84, 1.18, 0.54]
  ],
  hz: 1.75,
  F: 6600,
  v: [7.5, 14, 22],
  rwd: 1,
  lock: 0.6,
  hp: 85,
  seats: [seat(-0.36, 0.66, 0.1, [1.6, -0.1]), seat(0.36, 0.66, 0.1, [1.6, -0.1])]
 },
 pickup: {
  tank: 65,
  m: 1650,
  com: [0.66, -0.1],
  in: [1.05, 1.1, 0.42],
  x: 1.04,
  z0: -2.64,
  z1: 2.62,
  top: 1.98,
  wh: [
   [0.83, -1.62, 0.46],
   [0.84, 1.5, 0.5]
  ],
  hz: 1.6,
  F: 11600,
  v: [6.5, 12, 18, 24],
  rwd: 0.7,
  lock: 0.56,
  hp: 110,
  seats: [
   seat(-0.42, 0.86, -0.1, [1.7, -0.2]),
   seat(0.42, 0.86, -0.1, [1.7, -0.2]),
   seat(-0.45, 1.87, 1.25, [1.7, 1.3], 1),
   seat(0.45, 1.87, 1.75, [1.7, 1.8], 1)
  ]
 },
 // two rows of seats and a short bed with room for one more to stand
 crew: {
  tank: 80,
  m: 1980,
  com: [0.7, -0.05],
  in: [1.05, 1.1, 0.45],
  x: 1.06,
  z0: -2.86,
  z1: 2.82,
  top: 2.02,
  wh: [
   [0.84, -1.8, 0.47],
   [0.85, 1.72, 0.5]
  ],
  hz: 1.5,
  F: 13200,
  v: [6, 11.5, 17, 23],
  rwd: 0.6,
  lock: 0.52,
  hp: 130,
  seats: [
   seat(-0.42, 0.88, -0.24, [1.7, -0.4]),
   seat(0.42, 0.88, -0.24, [1.7, -0.4]),
   seat(-0.42, 0.88, 0.68, [1.7, 0.55]),
   seat(0.42, 0.88, 0.68, [1.7, 0.55]),
   seat(0, 1.89, 1.95, [1.75, 2.0], 1)
  ]
 },
 // a goods truck with the back door pushed up: slow, thirsty, and a big target
 box: {
  tank: 95,
  m: 3100,
  com: [0.92, 0.35],
  in: [1, 1, 0.55],
  x: 1.14,
  z0: -2.44,
  z1: 3.42,
  top: 3.2,
  wh: [
   [0.8, -1.5, 0.45],
   [0.9, 1.75, 0.47]
  ],
  hz: 1.35,
  F: 16500,
  v: [5, 9.5, 14, 18.5],
  rwd: 1,
  lock: 0.56,
  hp: 210,
  seats: [
   seat(-0.44, 0.96, -0.26, [1.75, -0.45]),
   seat(0.44, 0.96, -0.26, [1.75, -0.45]),
   {...seat(-0.55, 1.96, 2.3, [0.4, 4.1], 1), back: 1},
   {...seat(0.55, 1.96, 2.8, [0.4, 4.1], 1), back: 1}
  ]
 },
 // everybody and everything fits, and it takes a lot of killing. It drinks, and it does not like corners
 bus: {
  tank: 120,
  m: 3900,
  com: [0.86, 0.25],
  in: [1, 1, 0.55],
  x: 1.12,
  z0: -3.1,
  z1: 3.72,
  top: 2.62,
  wh: [
   [0.86, -2.0, 0.48],
   [0.87, 1.8, 0.5]
  ],
  hz: 1.35,
  F: 20500,
  v: [5, 9.5, 14, 18.5],
  rwd: 0.58,
  lock: 0.6,
  hp: 270,
  seats: [
   seat(-0.48, 1.1, -0.56, [1.75, -0.7]),
   seat(0.48, 1.1, -0.56, [1.75, -0.7]),
   {...seat(0, 2.5, 1.86, [0.4, 4.4], 1), back: 1},
   {...seat(-0.56, 1.16, 0.42, [0.5, 4.4]), back: 1},
   {...seat(0.56, 1.16, 0.42, [-0.5, 4.4]), back: 1}
  ]
 },
 sedan: {
  tank: 48,
  m: 1350,
  com: [0.52, -0.1],
  in: [1, 1.1, 0.4],
  x: 0.97,
  z0: -2.6,
  z1: 2.55,
  top: 1.58,
  wh: [
   [0.79, -1.5, 0.37],
   [0.79, 1.42, 0.39]
  ],
  hz: 1.6,
  F: 9200,
  v: [8, 14, 20, 26],
  rwd: 1,
  lock: 0.56,
  hp: 85,
  seats: [seat(-0.38, 0.5, -0.05, [1.6, -0.2]), seat(0.38, 0.5, -0.05, [1.6, -0.2]), seat(-0.38, 0.5, 0.86, [1.6, 0.7]), seat(0.38, 0.5, 0.86, [1.6, 0.7])]
 },
 // low, loud and quick. Two seats, a small boot, thirsty
 muscle: {
  tank: 60,
  m: 1480,
  com: [0.48, -0.15],
  in: [1, 1.1, 0.38],
  x: 0.99,
  z0: -2.65,
  z1: 2.48,
  top: 1.47,
  wh: [
   [0.8, -1.55, 0.37],
   [0.81, 1.35, 0.42]
  ],
  hz: 1.7,
  F: 13200,
  v: [9, 16, 23, 30],
  rwd: 1,
  lock: 0.54,
  hp: 90,
  seats: [seat(-0.38, 0.4, 0.12, [1.6, 0]), seat(0.38, 0.4, 0.12, [1.6, 0])]
 },
 estate: {
  tank: 55,
  m: 1520,
  com: [0.54, 0.05],
  in: [1, 1.1, 0.42],
  x: 0.97,
  z0: -2.55,
  z1: 2.55,
  top: 1.72,
  wh: [
   [0.79, -1.48, 0.37],
   [0.79, 1.4, 0.39]
  ],
  hz: 1.5,
  F: 9400,
  v: [7.5, 13, 19, 24],
  rwd: 1,
  lock: 0.56,
  hp: 100,
  seats: [
   seat(-0.38, 0.52, -0.05, [1.6, -0.2]),
   seat(0.38, 0.52, -0.05, [1.6, -0.2]),
   seat(-0.38, 0.52, 0.82, [1.6, 0.65]),
   seat(0.38, 0.52, 0.82, [1.6, 0.65])
  ]
 },
 // small and light: a sip of petrol goes a long way, but it folds up when something big hits it
 hatch: {
  tank: 32,
  m: 900,
  com: [0.5, -0.1],
  in: [0.95, 1.05, 0.36],
  x: 0.9,
  z0: -2.1,
  z1: 1.9,
  top: 1.6,
  wh: [
   [0.73, -1.2, 0.36],
   [0.73, 1.15, 0.37]
  ],
  hz: 1.75,
  F: 6800,
  v: [7.5, 13, 19, 23],
  rwd: 0.1,
  lock: 0.62,
  hp: 65,
  seats: [seat(-0.34, 0.52, 0.06, [1.5, 0]), seat(0.34, 0.52, 0.06, [1.5, 0]), seat(-0.34, 0.52, 0.8, [1.5, 0.5]), seat(0.34, 0.52, 0.8, [1.5, 0.5])]
 },
 jeep: {
  tank: 75,
  m: 1750,
  com: [0.68, -0.05],
  in: [1.05, 1.1, 0.45],
  x: 1.0,
  z0: -2.28,
  z1: 2.45,
  top: 2.05,
  wh: [
   [0.77, -1.38, 0.46],
   [0.77, 1.32, 0.48]
  ],
  hz: 1.55,
  F: 13000,
  v: [6, 11, 17, 22],
  rwd: 0.5,
  lock: 0.58,
  hp: 125,
  seats: [seat(-0.4, 0.82, 0, [1.65, -0.15]), seat(0.4, 0.82, 0, [1.65, -0.15]), seat(-0.4, 0.82, 0.86, [1.65, 0.55]), seat(0.4, 0.82, 0.86, [1.65, 0.55])]
 },
 van: {
  tank: 75,
  m: 2000,
  com: [0.78, 0.1],
  in: [1, 1.05, 0.5],
  x: 1.1,
  z0: -2.45,
  z1: 2.75,
  top: 2.5,
  wh: [
   [0.9, -1.6, 0.43],
   [0.95, 1.7, 0.52]
  ],
  hz: 1.4,
  F: 12000,
  v: [6, 11, 16.5, 21.5],
  rwd: 1,
  lock: 0.6,
  hp: 130,
  seats: [seat(-0.48, 1.12, -1.02, [1.75, -1.1]), seat(0.48, 1.12, -1.02, [1.75, -1.1]), seat(-0.5, 1.0, 0.6, [1.75, 0.4]), seat(0.5, 1.0, 0.6, [1.75, 0.4])]
 },
 // the raiders' fuel tanker: heavy, slow, and it burns well
 tanker: {
  tank: 170,
  m: 4700,
  com: [0.98, 0.55],
  in: [1, 1, 0.6],
  x: 1.26,
  z0: -3.35,
  z1: 3.85,
  top: 2.8,
  wh: [
   [1.02, -2.3, 0.52],
   [1.02, 2.35, 0.6]
  ],
  hz: 1.3,
  F: 26000,
  v: [5, 8.5, 12.5, 16.5],
  rwd: 1,
  lock: 0.5,
  hp: 420,
  seats: [
   seat(-0.46, 1.36, -1.2, [1.95, -1.2]),
   seat(0.46, 1.36, -1.2, [1.95, -1.2]),
   seat(-0.55, 2.0, 3.42, [1.95, 3.4], 1),
   seat(0.55, 2.0, 3.42, [1.95, 3.4], 1)
  ]
 }
};
for (const k in CAR) {
 const q = CAR[k],
  L = q.z1 - q.z0,
  w = q.x * 2,
  W1 = q.wh;
 q.k = (q.m / 4) * (6.283 * q.hz) ** 2;
 q.dmp = 0.85 * sqrt((q.k * q.m) / 4);
 q.C = v3(0, q.com[0], q.com[1]);
 q.I = v3(((q.m * (L * L + q.top * q.top)) / 12) * q.in[0], ((q.m * (L * L + w * w)) / 12) * q.in[1], ((q.m * (w * w + q.top * q.top)) / 12) * q.in[2] * 2.2);
 q.L = W1[1][1] - W1[0][1];
 const f = (W1[1][1] - q.com[1]) / q.L;
 q.sh = [(f * q.m * GRAV) / 2, ((1 - f) * q.m * GRAV) / 2];
 q.gb = {top: q.v, F: q.F, back: [6.5, q.F * 0.75]};
 q.hull = [];
 for (const s of [-1, 1]) {
  for (const z of [q.z0 + 0.12, 0, q.z1 - 0.12]) q.hull.push([s * q.x * 0.92, 0.42, z, 0.45]);
  for (const z of k === 'tanker'
   ? [-1.2, 2.8]
   : k === 'van'
     ? [-1.5, q.z1 - 0.2]
     : k === 'pickup'
       ? [-0.4, 0.45]
       : k === 'crew'
         ? [-0.6, 1.0]
         : k === 'box'
           ? [0.6, 3.1]
           : k === 'bus'
             ? [-1, 3.3]
             : k === 'buggy'
               ? [-0.3, 0.8]
               : [-0.4, 0.95])
   q.hull.push([s * q.x * 0.72, q.top, z, 0.45]);
 }
 for (const s of [-1, 1]) q.hull.push([s * 0.6, q.top * 0.62, q.z0 + 0.4, 0.45], [s * 0.7, q.top * (k === 'van' ? 0.9 : 0.6), q.z1 - 0.2, 0.45]);
}
// ---- scratch ----
const t1 = v3(),
 t2 = v3(),
 t3 = v3(),
 nn = v3(),
 J = v3(),
 fw = v3(),
 sd = v3(),
 vc = v3(),
 ra = v3(),
 qa = new V.Quaternion(),
 qi = new V.Quaternion(),
 ex = v3(),
 ey = v3(),
 ez = v3();
let time = 0;
const basis = c => {
 ex.set(1, 0, 0).applyQuaternion(c.q);
 ey.set(0, 1, 0).applyQuaternion(c.q);
 ez.set(0, 0, 1).applyQuaternion(c.q);
};
const iinv = (I, a) => {
 const x = a.dot(ex) / I.x,
  y = a.dot(ey) / I.y,
  z = a.dot(ez) / I.z;
 return a.set(x * ex.x + y * ey.x + z * ez.x, x * ex.y + y * ey.y + z * ez.y, x * ex.z + y * ey.z + z * ez.z);
};
const imp = (c, r, j) => {
 c.v.addScaledVector(j, 1 / c.K.m);
 c.w.add(iinv(c.K.I, t1.crossVectors(r, j)));
};
const velAt = (c, r, o) => o.crossVectors(c.w, r).add(c.v),
 effm = (c, r, n) => {
  t1.crossVectors(r, n);
  iinv(c.K.I, t1);
  t1.cross(r);
  return 1 / (1 / c.K.m + t1.dot(n));
 };
const wake = c => {
 c.zz = 0;
 c.asleep = false;
};
class Car {
 constructor(type, gang) {
  const K = CAR[type],
   M = carModel(type, gang),
   F = carModel(type, gang, true);
  this.type = type;
  this.gang = gang;
  this.K = K;
  this.g = new V.Group();
  this.p = v3();
  this.q = new V.Quaternion();
  this.v = v3();
  this.w = v3();
  this.mat = this.g.matrixWorld;
  this.seats = K.seats;
  this.who = [];
  this.box = {ox: 0, oz: 0, cy: 1, sy: 0, x0: -K.x, x1: K.x, z0: K.z0, z1: K.z1};
  const s = [rnd() * 9, rnd() * 9, rnd() * 9],
   mt = (this.mt = coachMat({atlas: ATLAS, ...WIN[type], seed: s, rust: 0.1 + rnd() * 0.14})),
   mk = (geo, p, cast = true) => {
    const o = new V.Mesh(geo, mt);
    o.castShadow = cast;
    o.receiveShadow = true;
    p.add(o);
    return o;
   },
   lod = (a, b, p) => {
    const L = new V.LOD(),
     n = mk(a, L);
    L.addLevel(n, 0);
    L.addLevel(mk(b, L, false), 30, 0.08);
    p.add(L);
    return [L, n];
   };
  this.skin = lod(M.body, F.body, this.g)[1];
  this.sw = new V.Group();
  this.sw.position.set(...M.sw);
  this.sw.rotation.x = M.swr;
  this.swm = mk(M.steer, this.sw, false);
  this.g.add(this.sw);
  // doors on hinges, the same kind the truck has
  const H = HINGE[type],
   c = this;
  this.dr = null;
  if (M.doors && H) {
   const pv = [0, 1].map(i => {
    const g = new V.Group();
    g.position.set((i ? 1 : -1) * (H[4] + 0.06), 0, H[0]);
    mk(M.doors[i], g);
    this.skin.add(g);
    return g;
   });
   this.dr = {
    own: c,
    pv,
    parts: {doorL: 100, doorR: 100},
    door: [0, 0],
    doorA: [0, 0],
    lock: [false, false],
    acc: v3(),
    v0: v3(),
    qi: new V.Quaternion(),
    v: c.v,
    p: c.p,
    dk: {L: H[1] - H[0], X: H[4] + 0.06, Y: 0.85, Z: H[0]},
    get spd() {
     return c.spd;
    },
    toWorld: (a, o) => c.toWorld(a, o),
    hurt(k, n) {
     const P = this.parts;
     if (P[k] <= 0 || !(n > 0)) return;
     P[k] = max(0, P[k] - n * (c.up.armor ? 0.5 : 1));
     wake(c);
     if (P[k] <= 0) {
      const i = k === 'doorL' ? 0 : 1;
      c.toWorld(t3.set((i ? 1 : -1) * (H[4] + 0.4), 0.9, (H[0] + H[1]) / 2), t3);
      ev.sound('metal', t3.x, t3.z, 1);
      ev.door?.(c, t3.x, t3.y, t3.z);
     }
    }
   };
  }
  this.wh = K.wh.flatMap(([x, z, R], i) =>
   [-1, 1].map(s => {
    const o = new V.Group(),
     m = lod(M.wheel[i], F.wheel[i], o)[0];
    m.scale.x = s;
    this.g.add(o);
    const w = Object.assign(WHEEL(), {x: x * s, z, R, R0: R, f: i < 1, hp: 100, o, m3: m, off: false, fl: null, m: R * R * 150});
    w.y = R + 0.42 - (i ? 0.09 : -0.02);
    w.free = w.y - R + K.sh[i] / K.k;
    return w;
   })
  );
  this.bm = beam(12, 2.4, 0.05);
  this.bm.position.set(0, M.lampY, K.z0 + 0.1);
  this.bm.rotation.x = -0.05;
  this.g.add(this.bm);
  scene.add(this.g);
 }
 init(x, z, yaw, o) {
  const K = this.K;
  Object.assign(this, {
   yaw,
   spd: 0,
   gas: 0,
   steer: 0,
   hand: true,
   on: false,
   lights: !!o.raider,
   fuel: min(K.tank, o.fuel ?? K.tank * (0.12 + rnd() * 0.45)),
   hp: K.hp,
   hp0: K.hp,
   fire: 0,
   dead: false,
   looted: false,
   bail: false,
   ai: null,
   raider: !!o.raider,
   st: 0,
   tip: 0,
   bt: 0,
   gb: box(K.gb),
   asleep: false,
   zz: 0,
   swap: 0,
   acc: 0,
   mud: 0,
   smk: 0,
   dst: 0
  });
  this.up = {};
  this.mine = false;
  this.look = {paint: 0};
  if (this.dr) {
   this.dr.parts.doorL = this.dr.parts.doorR = 100;
   this.dr.v0.set(0, 0, 0);
   resetDoors(this.dr);
  }
  for (const n in this.kit) this.kit[n].visible = false;
  for (const w of this.wh) w.m3.scale.set(sign(w.x), 1, 1);
  this.mt.u.uPw.value.w = 0;
  this.who.length = 0;
  this.v.set(0, 0, 0);
  this.w.set(0, 0, 0);
  this.mt.u.uChar.value = 0;
  this.mt.u.uEm.value.fill(0);
  if (this.dm) {
   this.skin.geometry.dispose();
   this.skin.geometry = carModel(this.type, this.gang).body;
   this.dm = null;
  }
  for (const w of this.wh) {
   w.hp = 100;
   w.off = false;
   w.fl = null;
   w.R = w.R0;
   w.sp = w.a = w.n = w.ln = 0;
   w.L = w.free - 0.05;
   if (w.o.parent !== this.g) this.g.add(w.o);
   w.o.visible = true;
  }
  const f = k => ground(x - sin(yaw) * k, z - cos(yaw) * k),
   a = f(1.5),
   b = f(-1.5),
   r = ground(x + cos(yaw), z - sin(yaw)),
   l = ground(x - cos(yaw), z + sin(yaw));
  this.q.setFromEuler(new V.Euler(atan2(a - b, 3), yaw, atan2(r - l, 2), 'YXZ'));
  this.p.set(x, (a + b) / 2 + 0.03, z).add(t1.copy(K.C).applyQuaternion(this.q));
  this.g.visible = true;
  place(this);
  return this;
 }
 toWorld(a, o) {
  return o.copy(a).sub(this.K.C).applyQuaternion(this.q).add(this.p);
 }
 toLocal(a, o) {
  return o.copy(a).sub(this.p).applyQuaternion(qi.copy(this.q).conjugate()).add(this.K.C);
 }
 shove(at, x, y, z) {
  wake(this);
  basis(this);
  imp(this, ra.copy(at).sub(this.p), J.set(x, y, z));
 }
 /** n = damage, at = world point (or nothing) */
 hurt(n, at) {
  if (!(n > 0)) return;
  wake(this);
  if (at) {
   this.toLocal(at, t2);
   for (const w of this.wh) if (!w.off && abs(t2.z - w.z) < w.R0 + 0.12 && t2.x * w.x > 0 && abs(t2.x) > 0.45 && t2.y < w.R0 * 2.1) this.tyreHurt(w, n * 1.6);
   this.dent(at, min(0.3, 0.03 + n * 0.006));
   if (this.dr && n > 2) {
    const H = HINGE[this.type];
    this.toLocal(at, t2);
    if (abs(t2.x) > H[4] * 0.7 && t2.z > H[0] - 0.1 && t2.z < H[1] + 0.1) this.dr.hurt(NAME[t2.x > 0 ? 1 : 0], n * 0.7);
   }
  }
  if (this.dead) return;
  const h0 = this.hp;
  this.hp = max(0, h0 - n);
  if (this.hp < 22 && h0 >= 22) this.fire = max(this.fire, 0.15);
  if (this.hp <= 0) {
   this.fire = max(this.fire, 0.7);
   this.on = false;
   if (!this.bt) this.bt = 1.4 + rnd() * 1.8;
  }
  if (at && n > 9) ev.sound('glass', this.p.x, this.p.z, 0.5);
 }
 tyreHurt(w, n) {
  if (w.off) return;
  if (this.up?.tyres) n *= 0.45;
  const h = w.hp;
  w.hp = max(0, h - n);
  if (h >= 30 && w.hp < 30) ev.sound('flat', this.p.x, this.p.z, 0.6);
  if (w.hp <= 0) this.loseWheel(w);
 }
 // fixing: a wheel goes back on its hub, a repair gives back a third of the car's strength and beats out the dents when it is nearly whole
 fixWheel(w) {
  scene.remove(w.o);
  this.g.add(w.o);
  Object.assign(w, {off: false, fl: null, hp: 100, R: w.R0, sp: 0, a: 0, n: 0, L: w.free - 0.05});
  w.o.visible = true;
  w.o.rotation.set(0, 0, 0);
  wake(this);
  ev.sound('metal', this.p.x, this.p.z, 0.6);
 }
 /** bolted on at a garage: ram, armor, engine, tyres. They stay on this car */
 fit(k) {
  this.up[k] = 1;
  const g = carKit(this.type)[k];
  if (g) {
   const mk = (g, p) => {
     const m = new V.Mesh(g, this.mt);
     m.castShadow = m.receiveShadow = true;
     p.add(m);
     return m;
    },
    K_ = (this.kit ??= {});
   K_[k] ??= mk(g, this.g);
   if (g.userData.doors && this.dr) [0, 1].forEach(i => ((K_[k + 'd' + i] ??= mk(g.userData.doors[i], this.dr.pv[i])).visible = true));
   K_[k].visible = true;
  }
  if (k === 'armor') {
   this.hp0 = this.K.hp * (this.mine ? 3.4 : 1.6);
   this.hp = min(this.hp0, this.hp + this.K.hp * 0.6);
  }
  if (k === 'engine') this.gb = box({...this.K.gb, top: this.K.v.map(v => v * 1.16), F: this.K.F * 1.3});
  if (k === 'tyres')
   for (const w of this.wh) {
    w.m3.scale.set(sign(w.x) * 1.24, 1.05, 1.05);
    w.hp = 100;
   }
  wake(this);
  ev.sound('metal', this.p.x, this.p.z, 0.6);
 }
 paint(n, c) {
  this.look.paint = n;
  const a = new V.Color((GANG[this.gang] || GANG.scrap).a);
  this.mt.u.uKey.value.set(a.r, a.g, a.b);
  const q = new V.Color(c || '#fff');
  this.mt.u.uPw.value.set(q.r, q.g, q.b, n ? 1 : 0);
 }
 fixBody() {
  if (this.dr) for (const k of NAME) this.dr.parts[k] = max(this.dr.parts[k], 80);
  this.hp = min(this.hp0, this.hp + this.hp0 * 0.34);
  this.fire = 0;
  for (const w of this.wh) if (!w.off) w.hp = max(w.hp, 70);
  if (this.hp > this.hp0 * 0.85 && this.dm) {
   this.skin.geometry.dispose();
   this.skin.geometry = carModel(this.type, this.gang).body;
   this.dm = null;
  }
  wake(this);
  ev.sound('metal', this.p.x, this.p.z, 0.5);
 }
 loseWheel(w, k = 1) {
  if (w.off) return;
  w.off = true;
  w.n = 0;
  w.o.getWorldPosition(t3);
  scene.add(w.o);
  w.o.position.copy(t3);
  const s = sign(w.x);
  w.fl = {v: v3(this.v.x + cos(this.yaw) * s * 2.4 * k, 2.6 * k, this.v.z - sin(this.yaw) * s * 2.4 * k), lay: 0, h: this.yaw, t: 0};
  burst(12, t3.x, t3.y, t3.z, 3.5, {glow: 5, r: 1, gn: 0.6, b: 0.2, s: 0.03, g: 0, l: 0.6, gr: 7});
  ev.sound('metal', t3.x, t3.z, 0.8);
 }
 dent(at, k) {
  if (!this.dm) {
   this.skin.geometry = this.skin.geometry.clone();
   this.skin.geometry.userData.D = carModel(this.type, this.gang).body.userData.D;
   this.dm = dentable(this.skin);
  }
  this.toLocal(at, t2);
  t2.y = clamp(t2.y, 0.45, this.K.top);
  t3.set(t2.x * 0.2, 0.7, clamp(t2.z, -1, 1));
  dentGeo(this.dm, t2.clone(), t3.clone(), k, {r: 0.3, cap: 0.28});
 }
 blow() {
  if (this.dead) return;
  this.dead = true;
  this.on = false;
  this.hp = 0;
  this.fire = 1;
  this.bt = 0;
  for (const w of this.wh) if (rnd() < 0.45) this.loseWheel(w, 1.6);
  wake(this);
  this.v.y += 4.2;
  this.w.x += (rnd() - 0.5) * 3;
  this.w.z += (rnd() - 0.5) * 4;
  this.mt.u.uChar.value = 1;
  this.mt.u.uEm.value.fill(-1, 1, 6);
  ev.boom(this.p.x, this.p.y + 0.3, this.p.z, 1);
 }
}
const place = c => {
 const b = c.box;
 c.g.quaternion.copy(c.q);
 c.g.position.copy(c.K.C).applyQuaternion(c.q).negate().add(c.p);
 c.g.updateMatrix();
 c.g.matrixWorld.copy(c.g.matrix);
 frame(c);
};
const frame = c => {
 const b = c.box;
 fw.set(0, 0, -1).applyQuaternion(c.q);
 if (hypot(fw.x, fw.z) > 0.05) c.yaw = atan2(-fw.x, -fw.z);
 b.cy = cos(c.yaw);
 b.sy = sin(c.yaw);
 t1.copy(c.K.C).applyQuaternion(c.q);
 b.ox = c.p.x - t1.x;
 b.oz = c.p.z - t1.z;
};
// ---- flat boxes and circles touching. The normal points at box a ----
const con = {nx: 0, nz: 0, pen: 0, x: 0, z: 0},
 loc = {x: 0, z: 0},
 AX = [0, 0, 0, 0, 0, 0, 0, 0];
const lo = (b, x, z) => {
  const dx = x - b.ox,
   dz = z - b.oz;
  loc.x = dx * b.cy - dz * b.sy;
  loc.z = dx * b.sy + dz * b.cy;
 },
 ou = (b, x, z) => {
  loc.x = b.ox + x * b.cy + z * b.sy;
  loc.z = b.oz - x * b.sy + z * b.cy;
 };
function hitC(b, x, z, r) {
 lo(b, x, z);
 const lx = loc.x,
  lz = loc.z,
  qx = clamp(lx, b.x0, b.x1),
  qz = clamp(lz, b.z0, b.z1);
 let dx = qx - lx,
  dz = qz - lz,
  l = hypot(dx, dz),
  px = qx,
  pz = qz;
 if (l >= r) return false;
 if (l < 1e-5) {
  const e0 = lx - b.x0,
   e1 = b.x1 - lx,
   e2 = lz - b.z0,
   e3 = b.z1 - lz,
   m = min(e0, e1, e2, e3);
  dx = m === e0 ? 1 : m === e1 ? -1 : 0;
  dz = dx ? 0 : m === e2 ? 1 : -1;
  con.pen = r + m;
  px = dx > 0 ? b.x0 : dx < 0 ? b.x1 : lx;
  pz = dz > 0 ? b.z0 : dz < 0 ? b.z1 : lz;
 } else {
  dx /= l;
  dz /= l;
  con.pen = r - l;
 }
 con.nx = dx * b.cy + dz * b.sy;
 con.nz = -dx * b.sy + dz * b.cy;
 ou(b, px, pz);
 con.x = loc.x;
 con.z = loc.z;
 return true;
}
function hitB(a, b) {
 let best = 1e9,
  bx = 0,
  bz = 0;
 ou(a, (a.x0 + a.x1) / 2, (a.z0 + a.z1) / 2);
 const ax = loc.x,
  az = loc.z;
 ou(b, (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2);
 const dx = ax - loc.x,
  dz = az - loc.z,
  ahx = (a.x1 - a.x0) / 2,
  ahz = (a.z1 - a.z0) / 2,
  bhx = (b.x1 - b.x0) / 2,
  bhz = (b.z1 - b.z0) / 2;
 AX[0] = a.cy;
 AX[1] = -a.sy;
 AX[2] = a.sy;
 AX[3] = a.cy;
 AX[4] = b.cy;
 AX[5] = -b.sy;
 AX[6] = b.sy;
 AX[7] = b.cy;
 for (let i = 0; i < 8; i += 2) {
  const nx = AX[i],
   nz = AX[i + 1],
   d = dx * nx + dz * nz,
   e = ahx * abs(nx * a.cy - nz * a.sy) + ahz * abs(nx * a.sy + nz * a.cy) + bhx * abs(nx * b.cy - nz * b.sy) + bhz * abs(nx * b.sy + nz * b.cy) - abs(d);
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
  sz = 0,
  m = 1e9,
  mx = 0,
  mz = 0;
 for (let k = 0; k < 2; k++) {
  const p = k ? b : a,
   o = k ? a : b;
  for (let i = 0; i < 4; i++) {
   ou(p, i & 1 ? p.x1 : p.x0, i & 2 ? p.z1 : p.z0);
   const x = loc.x,
    z = loc.z;
   if (!k) {
    const q = x * bx + z * bz;
    if (q < m) {
     m = q;
     mx = x;
     mz = z;
    }
   }
   lo(o, x, z);
   if (loc.x > o.x0 - 0.02 && loc.x < o.x1 + 0.02 && loc.z > o.z0 - 0.02 && loc.z < o.z1 + 0.02) {
    n++;
    sx += x;
    sz += z;
   }
  }
 }
 con.nx = bx;
 con.nz = bz;
 con.pen = best;
 con.x = n ? sx / n : mx;
 con.z = n ? sz / n : mz;
 return true;
}
// a knock in the plane. o = null (something fixed), 'truck', or another car
function meet(c, o, W) {
 const {nx, nz} = con,
  rx = con.x - c.p.x,
  rz = con.z - c.p.z,
  Kc = c.K;
 let vx = c.v.x + c.w.y * rz,
  vz = c.v.z - c.w.y * rx,
  k = 1 / Kc.m + (rz * nx - rx * nz) ** 2 / Kc.I.y,
  lx = 0,
  lz = 0,
  sh = 1;
 const plough = q => {
  if (!q?.up?.ram || q === TR) return false;
  const dx = con.x - q.p.x,
   dz = con.z - q.p.z;
  return -dx * sin(q.yaw) - dz * cos(q.yaw) > q.K.x * 1.2;
 };
 if (o) {
  const B = o === TR ? TR : o,
   m = o === TR ? T.mass : o.K.m,
   I = o === TR ? IY : o.K.I.y;
  lx = con.x - B.p.x;
  lz = con.z - B.p.z;
  vx -= B.v.x + B.w.y * lz;
  vz -= B.v.z - B.w.y * lx;
  k += 1 / m + (lz * nx - lx * nz) ** 2 / I;
  sh = m / (m + Kc.m);
 }
 if (W) {
  lx = con.x - W.x;
  lz = con.z - W.z;
  vx -= W.vx + W.w * lz;
  vz -= W.vz - W.w * lx;
  k += 1 / W.m + (lz * nx - lx * nz) ** 2 / W.I;
  sh = W.m / (W.m + Kc.m);
 }
 const u = vx * nx + vz * nz;
 if (u < 0) {
  const j = (-u * 1.18) / k,
   tx = -nz,
   tz = nx,
   jt = -clamp(((vx * tx + vz * tz) * 0.6) / k, -0.3 * j, 0.3 * j),
   jx = nx * j + tx * jt,
   jz = nz * j + tz * jt,
   s = -u;
  basis(c);
  imp(c, ra.set(rx, -0.12, rz), J.set(jx, 0, jz));
  const y = ground(con.x, con.z) + 0.7;
  if (W) {
   W.vx -= jx / W.m;
   W.vz -= jz / W.m;
   W.w -= (lz * jx - lx * jz) / W.I;
  }
  if (o === TR) {
   knock(con.x, con.z, -jx, -jz, s * (1 - sh) * 1.5);
   if (TR.up.ram) {
    flatBox(TB);
    lo(TB, con.x, con.z);
    if (loc.z < -2.9) {
     sh *= TR.front.car;
     /* the plough shoves it out of the way */ if (TR.up.ram === 3 && s > 2.5) {
      const q = sin(TR.yaw),
       w = cos(TR.yaw),
       l = (con.x - TR.p.x) * w - (con.z - TR.p.z) * q,
       e = (l < 0 ? -1 : 1) * min(5, s * 0.45);
      c.v.x += w * e;
      c.v.z -= q * e;
      c.v.y += min(1.6, s * 0.14);
     }
     /* the saws take a wheel with them */ if (TR.up.ram === 4 && s > 4.5 && c.sawT !== 1) {
      c.sawT = 1;
      let w = null,
       b = 2.4;
      for (const q of c.wh)
       if (!q.off) {
        c.toWorld(t3.set(q.x, 0.3, q.z), t3);
        const e = hypot(t3.x - con.x, t3.z - con.z);
        if (e < b) {
         b = e;
         w = q;
        }
       }
      if (w) c.loseWheel(w, 1);
     }
    }
   }
  } else if (o) {
   wake(o);
   basis(o);
   imp(o, ra.set(lx, -0.12, lz), J.set(-jx, 0, -jz));
  }
  let my = 1,
   his = 1;
  if (plough(c)) {
   my = 0.35;
   his = 1.7;
  } else if (o && o !== TR && plough(o)) {
   my = 1.7;
   his = 0.35;
  }
  if (s > 2.6) {
   const at = v3(con.x, y, con.z),
    e = s - 2.6;
   burst(min(20, (s * 2) | 0), at.x, at.y, at.z, 3 + s * 0.3, {glow: 4, r: 1, gn: 0.55, b: 0.15, s: 0.03, g: 0, l: 0.6, gr: 7});
   c.hurt((e * e * 0.3 + e * 1.4) * sh * my, at);
   if (o && o !== TR) o.hurt((e * e * 0.3 + e * 1.4) * (1 - sh) * his, at);
   if (!(c.ct > time)) {
    c.ct = time + 0.15;
    ev.crash(c, s * (o ? sh : 1), at);
   }
  } else if (s > 0.8 && !(c.ct > time)) {
   c.ct = time + 0.2;
   ev.sound('bump', con.x, con.z, s * 0.3);
  }
  wake(c);
  basis(c);
 }
 const q = max(0, con.pen - 0.01) * 0.5;
 if (o && o !== TR) {
  c.p.x += nx * q * sh;
  c.p.z += nz * q * sh;
  o.p.x -= nx * q * (1 - sh);
  o.p.z -= nz * q * (1 - sh);
 } else {
  c.p.x += nx * q;
  c.p.z += nz * q;
 }
}
const TB = {},
 LOSS = {tree: 0.12, sign: 0.03, crate: 0.06, barrel: 0.09, boom: 0.1, fence: 0.05, fuel: 0.2, pane: 0.02},
 solid = [],
 WB = {ox: 0, oz: 0, cy: 1, sy: 0, x0: 0, x1: 0, z0: 0, z1: 0};
let gz = 0;
const gather = q => {
 solid.push(q);
};
function planar(c) {
 for (let i = 0; i < solid.length; i++) {
  const q = solid[i];
  if (q.off || q.tc > time) continue;
  if (q.box) {
   WB.x0 = q.x0;
   WB.x1 = q.x1;
   WB.z0 = q.z0;
   WB.z1 = q.z1;
   if (!hitB(c.box, WB)) continue;
  } else if (!hitC(c.box, q.x, q.z, q.r)) continue;
  if (q.brk) {
   const sp = -(c.v.x + c.w.y * (con.z - c.p.z)) * con.nx - (c.v.z - c.w.y * (con.x - c.p.x)) * con.nz;
   if (sp > 2.2) {
    q.tc = time + 0.7;
    const L = LOSS[q.brk.kind] ?? 0.08;
    ev.hitBreakable(q.brk, c.v.x, c.v.z, hypot(c.v.x, c.v.z));
    c.v.x *= 1 - L;
    c.v.z *= 1 - L;
    c.w.y += (rnd() - 0.5) * L * 3;
    c.hurt(sp * L * 9, v3(con.x, ground(con.x, con.z) + 0.7, con.z));
    continue;
   }
  }
  meet(c, null, q.wr ? G.wreckBody(q.wr) : null);
 }
}
// ---- one step for one car ----
G.carPush = c => {
 c.pushT = time;
 wake(c);
};
function sub(c, h) {
 if (c.pushT > time - 0.12) {
  c.hand = false;
  c.brk = 0;
 }
 const K = c.K,
  v = c.v,
  w = c.w,
  cp = c.p;
 v.y -= GRAV * h;
 basis(c);
 const sp = -v.dot(ez),
  sd_ = v.dot(ex),
  slide = abs(sp) > 3 ? atan2(sd_, abs(sp)) : 0,
  mu0 = c.mu || 0.7,
  W4 = c.wh,
  want = clamp(clamp(c.steer || 0, -1, 1) * steerLimit(K.lock, K.L, sp, mu0 * 1.05) + (sp > 3 ? clamp(slide * 0.6, -0.35, 0.35) : 0), -K.lock, K.lock);
 c.st += clamp(want - c.st, -1, 1) * min(1, 10 * h);
 const roll = abs(ex.y),
  arm = clamp(1 - max(0, roll - 0.2) * 2.2, 0.1, 1),
  me = K.m / 4,
  gb = c.gb,
  n1 = W4[2].n + W4[3].n,
  n0 = W4[0].n + W4[1].n,
  rw = n1 < 40 ? 0 : n0 < 40 ? 1 : K.rwd,
  hold = clamp(abs(c.steer || 0) * 4 - 0.4, 0, 1);
 let touch = 0,
  pull = 0;
 for (const q of W4) if (q.hp < 30) pull += sign(q.x) * (q.f ? 0.05 : 0.02);
 for (const q of W4) {
  if (q.off) continue;
  ra.set(q.x, q.y, q.z).sub(K.C).applyQuaternion(c.q);
  const mx = cp.x + ra.x,
   my = cp.y + ra.y,
   mz = cp.z + ra.z,
   flat = q.hp < 30;
  q.R = flat ? q.R0 - 0.08 : q.R0;
  normal(mx, mz, nn);
  const un = ey.dot(nn);
  let L = 9;
  q.lock = q.spin = false;
  if (un > 0.3) {
   const sf = (q.sf = surf(mx, mz));
   q.s = sf.n;
   const rg = (sf.n === 'road' || sf.n === 'wood' ? 0.01 : sf.n === 'ice' ? 0.005 : 0.034) * (vn(mx * 1.1 + 200, mz * 1.1 + 4000) - 0.5) * 2;
   L = ((my - ground(mx, mz) - rg) * nn.y) / un - q.R;
  }
  if (L >= q.free) {
   q.n = 0;
   q.L = lerp(q.L, q.free, 0.15);
   q.sp += (c.drv * (q.f ? 1 - K.rwd : K.rwd) * 0.2 * h) / q.m;
   const b = ((c.brk * 0.25 + (c.hand && !q.f ? 6000 : 0) + 40) * h) / q.m;
   q.sp -= clamp(q.sp, -b, b);
   q.slip = 0;
   continue;
  }
  const sf = q.sf,
   cm = min(0.4, q.free - L);
  q.L = max(L, q.free - 0.34);
  ra.addScaledVector(ey, -(L + q.R));
  velAt(c, ra, vc);
  const rt = vc.dot(nn);
  let N = K.k * cm - (rt < 0 ? 0.8 : 1.15) * K.dmp * rt;
  if (cm > 0.2) N += K.k * 5 * (cm - 0.2) - K.dmp * 0.6 * min(0, rt);
  N = clamp(N, 0, K.m * 30);
  q.n = N;
  touch++;
  if (!N) continue;
  if (q.f) c.mu = sf.mu;
  const a = q.f ? c.st + pull * min(1, sp / 3) : 0;
  fw.copy(ez).multiplyScalar(-cos(a)).addScaledVector(ex, sin(a));
  fw.addScaledVector(nn, -nn.dot(fw)).normalize();
  sd.crossVectors(fw, nn);
  const vl = vc.dot(fw),
   vs = vc.dot(sd),
   cap =
    sf.mu *
    (sf.n === 'road' ? 1 : c.up.tyres ? 1.38 : c.type === 'buggy' ? 1.25 : c.type === 'bus' ? 1.3 : 1.08) *
    N *
    clamp(1.06 - (0.06 * N) / (me * GRAV), 0.75, 1.05) *
    (flat ? 0.6 : 1) *
    (!q.f && !c.hand ? 1.1 : 1);
  let Fb = c.brk * (q.f ? 0.32 : 0.18);
  if (hold) Fb = min(Fb, lerp(Fb, cap * 0.8, hold));
  if (c.hand && !q.f) Fb += me * 16;
  Fb += (gb.brake * (q.f ? 1 - K.rwd : K.rwd)) / 2;
  const ns = q.f ? n0 : n1,
   Fd = c.drv * (q.f ? 1 - rw : rw) * (ns > 40 && q.ln ? clamp(q.ln / ns, 0.12, 0.88) : 0.5);
  tyre(q, vl, vs, cap, me, h, Fd, Fb);
  const rr = N * (sf.roll * 0.8 + (flat ? 0.07 : 0));
  let Fx = q.Fx;
  Fx -= clamp((((vl + (Fx * h) / me) * me) / h) * 0.7, -rr, rr);
  imp(c, ra, J.copy(nn).multiplyScalar(N * h));
  const e = -ra.dot(ey);
  imp(c, t2.copy(ra).addScaledVector(ey, e * (1 - arm)), J.copy(sd).multiplyScalar(q.Fy * h));
  imp(c, ra, J.copy(fw).multiplyScalar(Fx * h));
 }
 for (const q of W4) q.ln = q.n;
 if (!c.brk) {
  const a = W4[2],
   b = W4[3];
  if (!a.off && !b.off && a.n && b.n) {
   const m = (a.sp - b.sp) * 0.12;
   a.sp -= m;
   b.sp += m;
  }
 }
 if (touch > 1) w.addScaledVector(ey, steady(c.st, K.L, sp, w.dot(ey), mu0, c.hand, 3, h));
 // body against the ground
 let deep = 0,
  rub = 0;
 for (const q of K.hull) {
  ra.set(q[0], q[1], q[2]).sub(K.C).applyQuaternion(c.q);
  const x = cp.x + ra.x,
   z = cp.z + ra.z,
   pen = ground(x, z) - cp.y - ra.y;
  if (pen <= 0) continue;
  normal(x, z, nn);
  velAt(c, ra, vc);
  const u = vc.dot(nn);
  if (u < 0.02) {
   const j = (0.02 - u) * effm(c, ra, nn) * 0.8;
   vc.addScaledVector(nn, -u);
   const vt = vc.length();
   J.copy(nn).multiplyScalar(j);
   if (vt > 0.01) {
    vc.multiplyScalar(1 / vt);
    J.addScaledVector(vc, -min(q[3] * j, vt * effm(c, ra, vc) * 0.6));
   }
   imp(c, ra, J);
   rub = max(rub, vt);
   if (u < -4 && !(c.ct > time)) {
    c.ct = time + 0.3;
    const at = v3(x, ground(x, z), z);
    c.hurt((-u - 3) * 4, at);
    ev.crash(c, -u * 0.8, at);
    basis(c);
   }
  }
  deep = max(deep, pen - 0.01);
 }
 cp.y += min(0.01, deep * 0.25);
 if (rub > 1.5) c.rub = rub;
 frame(c);
 planar(c);
 const l = v.length();
 v.multiplyScalar(1 - h * 0.0011 * l);
 w.multiplyScalar(1 - h * (touch > 1 ? 0.6 : 0.3));
 // on its side or roof: people inside rock it back, raiders give up on it
 if (ey.y < 0.55 && l < 3) c.tip += h;
 else if (ey.y > 0.88 || l > 6) c.tip = max(0, c.tip - 2 * h);
 if (c.tip > 1.4 && ey.y < 0.97 && !c.dead && c.who.some(Boolean)) {
  if (c.raider && c.who[0]?.t === 'raider') c.bail = true;
  if (abs(ez.y) > 0.7) t2.set(-ey.z, 0, ey.x).normalize();
  else t2.copy(ez).multiplyScalar(ex.y > 0.01 ? -1 : 1);
  const k = 1.7 - t2.dot(w);
  if (k > 0) w.addScaledVector(t2, k * min(1, 9 * h));
  v.y = min(1, v.y + (ey.y < 0.5 ? GRAV * 0.75 : 0) * h);
 } else if (ey.y < 0.94 && touch > 1) {
  t2.set(-ey.z, 0, ey.x);
  w.addScaledVector(t2, 2.4 * h);
 }
 if (l > 42) v.multiplyScalar(42 / l);
 if (v.y > 8) v.y = 8;
 const wl = w.length();
 if (wl > 7) w.multiplyScalar(7 / wl);
 cp.addScaledVector(v, h);
 qa.set((w.x * h) / 2, (w.y * h) / 2, (w.z * h) / 2, 0).multiply(c.q);
 c.q.set(c.q.x + qa.x, c.q.y + qa.y, c.q.z + qa.z, c.q.w + qa.w).normalize();
 const gy = ground(cp.x, cp.z) + 0.2;
 if (cp.y < gy) {
  cp.y = gy;
  v.y = max(0, v.y);
 }
 const rx = roadX(-cp.z);
 if (abs(cp.x - rx) > 66) {
  cp.x = rx + sign(cp.x - rx) * 66;
  v.x *= 0.5;
 }
 if (cp.z > 45 - S0) {
  cp.z = 45 - S0;
  v.z = min(0, v.z);
 } else if (cp.z < -S1 - 45) {
  cp.z = -S1 - 45;
  v.z = max(0, v.z);
 }
 if (!(l < 1e6 && cp.lengthSq() < 1e9 && c.q.lengthSq() > 0.5)) {
  console.warn('car: bad state');
  c.init(TR.p.x + 6, TR.p.z + 20, 0, {fuel: c.fuel});
 }
}
function motor(c, d) {
 const K = c.K,
  s = c.spd,
  gas = clamp(c.gas || 0, -1, 1),
  press = abs(gas) > 0.05,
  rev = gas * s < 0 && abs(s) > 0.8;
 c.brk = 0;
 if (c.fuel <= 0 || c.hp <= 0) c.on = false;
 const run = c.on && !c.dead;
 gears(c.gb, d, press && !rev ? gas : 0, s, (c.wh[2].sp + c.wh[3].sp) / 2, run, c.hp < 30 ? 0.75 : 1);
 c.drv = c.gb.out;
 if (press && rev) c.brk = K.m * 10.5 * abs(gas);
 else if (!press && abs(s) < 0.8) c.brk = K.m * 6;
 if (run) c.fuel = max(0, c.fuel - (abs(s) * 0.018 + 0.01) * d);
 for (const w of c.wh) if (!w.off && w.hp < 18 && abs(s) > 7) c.tyreHurt(w, d * abs(s) * 0.3);
 if (c.fire > 0 && !c.dead) {
  c.fire = min(1, c.fire + d * 0.03);
  if (c.hp > 0) c.hurt(d * (1 + c.fire * 2.4));
 }
 if (c.bt > 0 && (c.bt -= d) <= 0) c.blow();
 if (c.dead) c.fire = max(0.12, c.fire - d * 0.018);
}
function loose(c, d) {
 for (const w of c.wh) {
  const f = w.fl;
  if (!f || f.t > 9) continue;
  const o = w.o.position,
   s = hypot(f.v.x, f.v.z);
  f.v.y -= GRAV * d;
  o.addScaledVector(f.v, d);
  const g = ground(o.x, o.z) + lerp(w.R0, 0.17, f.lay);
  if (s > 0.1) f.h = atan2(-f.v.x, -f.v.z);
  w.a -= (s / w.R0) * d;
  if (o.y < g) {
   o.y = g;
   f.v.y = f.v.y < -1.5 ? -f.v.y * 0.45 : 0;
   const k = ease(0.35 + f.lay * 5, d);
   f.v.x -= f.v.x * k;
   f.v.z -= f.v.z * k;
  }
  if (s < 1.6) f.lay = min(1, f.lay + d * (f.lay + 0.25) * 2.4);
  if (f.lay >= 1 && s < 0.05) f.t = 10;
  w.o.rotation.set(0, f.h, ((f.lay * PI) / 2) * 0.97, 'YXZ');
  w.m3.rotation.x = w.a;
 }
}
// monsters and the like that a car runs into (raiders and players ask pushOutCars themselves)
function runOver(c) {
 const s = hypot(c.v.x, c.v.z);
 if (s < 1) return;
 const b = c.box;
 for (const m of G.M) {
  if (m.s === 'dead' || m.s === 'rag' || m.s === 'away' || m.s === 'drag' || abs(m.x - c.p.x) > 5 || abs(m.z - c.p.z) > 5 || m.ct_ > time) continue;
  if (!hitC(b, m.x, m.z, 0.35)) continue;
  if (s > 3.4) {
   m.ct_ = time + 0.6;
   ev.ranOver(c, m, s);
   c.v.multiplyScalar(m.t === 'brute' ? 0.6 : 0.95);
   if (m.t === 'brute') c.hurt(s * 1.2);
  } else {
   m.x -= con.nx * con.pen;
   m.z -= con.nz * con.pen;
  }
 }
}
export function stepCars(d) {
 d = min(d, 0.1);
 if (!(d > 0) || !CARS.length) return;
 const n = max(1, Math.ceil(d * 120 - 0.01)),
  h = d / n;
 time += d;
 flatBox(TB);
 for (const c of CARS) {
  loose(c, d);
  const busy =
   (c.dr && (c.dr.door[0] === 1 || c.dr.door[1] === 1 || (c.dr.doorA[0] > 0 && c.dr.door[0] === 0) || (c.dr.doorA[1] > 0 && c.dr.door[1] === 0))) ||
   abs(c.gas) > 0.05 ||
   c.bt > 0 ||
   (c.fire > 0 && !c.dead);
  if (busy) wake(c);
  motor(c, d);
  if (c.asleep) {
   if (TR.ghost || TR.asleep || abs(c.p.x - TR.p.x) > 9 || abs(c.p.z - TR.p.z) > 9 || !hitB(c.box, TB)) continue;
   wake(c);
  }
  solid.length = 0;
  near(c.p.z - 5, c.p.z + 5, gather);
  const s0 = c.spd;
  for (let i = 0; i < n; i++) sub(c, h);
  if (c.dr) {
   const D = c.dr;
   basis(c);
   t3.copy(c.v).sub(D.v0).divideScalar(d);
   D.v0.copy(c.v);
   D.acc.set(t3.dot(ex), t3.dot(ey), t3.dot(ez)).clampLength(0, 60);
   D.qi.copy(c.q).invert();
   stepDoors(D, d, solid, false, t3, J);
  }
  if (!TR.ghost && abs(c.p.x - TR.p.x) < 10 && abs(c.p.z - TR.p.z) < 10 && c.p.y < TR.p.y + 2.4) {
   if (hitB(c.box, flatBox(TB))) meet(c, TR);
   frame(c);
  }
  basis(c);
  c.spd = -c.v.dot(ez);
  c.acc = lerp(c.acc, (c.spd - s0) / d, ease(12, d));
  if (!busy && c.v.lengthSq() < 0.006 && c.w.lengthSq() < 0.006 && !(c.tip > 1.4 && c.who.some(Boolean) && ey.y < 0.9)) {
   c.zz += d;
   if (c.zz > 0.5) {
    c.asleep = true;
    c.v.set(0, 0, 0);
    c.w.set(0, 0, 0);
    c.spd = 0;
   }
  } else c.zz = 0;
  runOver(c);
  place(c);
 }
 for (let i = 0; i < CARS.length; i++)
  for (let j = i + 1; j < CARS.length; j++) {
   const a = CARS[i],
    b = CARS[j];
   if ((a.asleep && b.asleep) || abs(a.p.x - b.p.x) > 7.5 || abs(a.p.z - b.p.z) > 7.5 || abs(a.p.y - b.p.y) > 1.8) continue;
   if (hitB(a.box, b.box)) {
    meet(a, b);
    place(a);
    place(b);
   }
  }
}
// ---- how they look while driving ----
const FC = {r: 1, gn: 0.36, b: 0.05};
// windscreen opening of each kind: y low, y high, half width low, high; z low, high
const WIN = {
 buggy: {win: [0.92, 1.84, 0.72, 0.72], winz: [-0.64, -0.24, 1.22]},
 van: {win: [1.42, 2.24, 0.9, 0.84], winz: [-1.96, -1.57, 1.47]},
 tanker: {win: [1.72, 2.42, 0.94, 0.86], winz: [-1.98, -1.72, 1.5]}
};
for (const t in SPEC) WIN[t] = winOf(t);
// head lamps x,y,z of each kind, the last is an extra pair
const HLAMP = {
  buggy: [
   [0.27, 0.98, -1.2],
   [0.2, 1.95, -0.3]
  ],
  van: [[0.64, 1.12, -2.38]],
  tanker: [
   [0.74, 1.22, -3.2],
   [0.4, 2.62, -1.7]
  ],
  ...Object.fromEntries(Object.keys(SPEC).map(t => [t, lampOf(t)]))
 },
 hl0 = v3(),
 hl1 = v3();
function carGlare(c) {
 c.toWorld(hl0.set(0, 1, 0), hl0);
 c.toWorld(hl1.set(0, 0.96, -1), hl1);
 hl1.sub(hl0).normalize();
 const L = HLAMP[c.type];
 for (let i = 0; i < L.length; i++)
  for (let e = -1; e < 2; e += 2) {
   const q = L[i];
   c.toWorld(hl0.set(q[0] * e, q[1], q[2]), hl0);
   glare(hl0.x, hl0.y, hl0.z, hl1.x, hl1.y, hl1.z, i ? 0.2 : 0.42, i ? 0.4 : 0.9);
  }
}
export function drawCars(n, d) {
 for (const c of CARS) {
  if (c.gm) c.gm.visible = !!c.gun && !c.who[c.gunSeat]?.src;
  const K = c.K,
   E = c.mt.u.uEm.value;
  for (const w of c.wh) {
   if (w.off) continue;
   w.a = (w.a - (w.sp / w.R) * d) % (PI * 2);
   const wb = w.hp < 45 ? (45 - w.hp) * 0.0025 * sin(w.a) : 0;
   w.o.position.set(w.x, w.y - w.L, w.z);
   w.o.rotation.set(0, w.f ? -c.st : 0, wb, 'YXZ');
   w.m3.rotation.x = w.a;
  }
  if (c.dr)
   for (let i = 0; i < 2; i++) {
    const q = c.dr.pv[i];
    q.visible = c.dr.parts[NAME[i]] > 0;
    q.rotation.y = (i ? 1 : -1) * c.dr.doorA[i];
   }
  c.swm.rotation.z = -c.st * 5;
  const li = c.lights && !c.dead && (c.on || c.fuel > 0) ? 1 : 0;
  if (!c.dead) {
   E[1] = E[2] = li * 2;
   E[3] = E[4] = (c.brk > K.m * 7 ? 5 : 0.7) * li;
   E[6] = li * 0.6;
   E[7] = c.on ? 0.8 : 0;
  }
  c.bm.visible = li > 0;
  if (li) carGlare(c);
  const e = c.p;
  const vx = c.v.x,
   vz = c.v.z;
  if ((c.hp < 35 || (c.dead && c.fire > 0.13)) && (c.smk -= d) < 0) {
   c.smk = 0.07;
   c.toWorld(t2.set((rnd() - 0.5) * 0.9, 0.95, (c.type === 'buggy' ? 1.2 : K.z0 + 0.7) + rnd() * 0.5), t2);
   puff(t2.x, t2.y, t2.z, {vx: vx * 0.3, vz: vz * 0.3, vy: 1.4 + rnd(), s: 0.35, g: 1.2, l: 1.7, a: 0.2 + c.fire * 0.25, r: 0.04, gn: 0.04, b: 0.042});
  }
  if (c.fire > 0.03) {
   c.toWorld(t2.set(0, c.dead ? 0.75 : 0.95, c.dead ? K.z0 * 0.35 : c.type === 'buggy' ? 1.2 : K.z0 + 0.75), t2);
   Object.assign((c.flame ??= {id: rnd() * 10 + 10}), {x: t2.x, y: t2.y, z: t2.z, k: 0.35 + 0.75 * c.fire, vx, vz});
  }
  if (c.fire > 0.02 && rnd() < d * 12 * (0.3 + c.fire)) {
   c.toWorld(t2.set((rnd() - 0.5) * 1.1, 0.9, c.dead ? lerp(K.z0, K.z1, rnd()) : c.type === 'buggy' ? 1.2 : K.z0 + 0.7), t2);
   puff(t2.x, t2.y, t2.z, {vx: vx * 0.8, vz: vz * 0.8, vy: 1.6 + rnd() * 1.4, s: 0.12 + 0.2 * c.fire * rnd(), g: -0.1, l: 0.4, glow: 1.6, ...FC});
  }
  if ((c.dst -= d) < 0) {
   c.dst = 0.07;
   for (const w of c.wh) {
    if (w.off || !w.n) continue;
    const k = abs(c.spd) * 0.04 + w.slip * 0.16;
    if (rnd() > k) continue;
    const q = DUST[w.s] || DUST.road;
    c.toWorld(t2.set(w.x, 0.08, w.z + 0.3), t2);
    puff(t2.x, t2.y, t2.z, {
     vx: vx * 0.2 + (rnd() - 0.5),
     vz: vz * 0.2 + (rnd() - 0.5),
     vy: 0.5 + rnd() * 0.5 + w.slip * 0.08,
     s: 0.36,
     g: 1.4,
     l: 1.3,
     a: min(0.3, 0.07 + k * 0.25) * (w.s === 'road' ? 0.45 : 1),
     r: q[0],
     gn: q[1],
     b: q[2]
    });
   }
   if (c.rub > 1.5 && rnd() < 0.7) {
    ev.sound('scrape', e.x, e.z, min(1, c.rub * 0.1));
    burst(3, e.x, ground(e.x, e.z) + 0.1, e.z, 3, {glow: 5, r: 1, gn: 0.6, b: 0.2, s: 0.03, g: 0, l: 0.4, gr: 6});
   }
   c.rub = 0;
   if (abs(c.spd) > 5 && c.wh.some(w => w.slip > 3) && rnd() < 0.5) ev.sound('skid', e.x, e.z, 1);
  }
 }
}
// ---- getting one ----
const pool = {};
/** what each gang likes to drive */
export const DRIVES = {
 scrap: ['hatch', 'buggy', 'estate', 'pickup'],
 salt: ['muscle', 'buggy', 'pickup', 'sedan'],
 timber: ['pickup', 'jeep', 'crew', 'estate'],
 toll: ['jeep', 'crew', 'muscle', 'box', 'sedan', 'van']
};
// gang cars carry a machine gun on a post: at the standing place in the back, or on the passenger's window sill. Whoever sits there uses it
export function fitGun(c, on) {
 const id = typeof on === 'string' ? on : 'mounted';
 if (c.gm && c.gm.gid !== id) {
  c.gm.removeFromParent();
  c.gm = null;
 }
 c.gunSeat = c.seats.length > 2 && c.seats[2].stand ? 2 : 1;
 c.gun = on ? {id, n: id === 'mounted' ? 40 : id === 'cannon' ? 1 : 0, lv: 0} : null;
 if (on && !c.gm) {
  const s = c.seats[c.gunSeat],
   g = (c.gm = new V.Group()),
   up = s.stand;
  g.gid = id;
  const b = gunMesh(id, 1);
  b.position.set(0, 0.06, 0);
  g.add(b);
  const post = new V.Mesh(postG, postM);
  post.scale.set(1, up ? 0.62 : 0.3, 1);
  post.position.y = up ? -0.31 : -0.15;
  g.add(post);
  g.position.set(up ? s.x : s.x + s.side * 0.42, s.y + (up ? 0.18 : 0.42), s.z - 0.62);
  g.traverse(m => {
   if (m.isMesh) {
    m.castShadow = false;
    m.receiveShadow = true;
   }
  });
  c.g.add(g);
 }
 if (c.gm) c.gm.visible = on;
}
const postG = new V.CylinderGeometry(0.028, 0.045, 1, 10),
 postM = new V.MeshStandardMaterial({color: '#3a332c', roughness: 0.7, metalness: 0.5});
export function addCar(type = 'sedan', x = 0, z = 0, yaw = 0, o = {}) {
 if (!CAR[type]) type = 'sedan';
 const g = type !== 'tanker' && GANG[o.gang] ? o.gang : 'scrap',
  c = (pool[type + g] ||= []).pop() || new Car(type, g);
 c.init(x, z, yaw, o);
 fitGun(c, (!!GANG[o.gang] && g !== 'scrap') || !!o.gun);
 CARS.push(c);
 return c;
}
export function dropCar(c) {
 const i = CARS.indexOf(c);
 if (i < 0) return;
 CARS.splice(i, 1);
 c.g.visible = false;
 for (const w of c.wh) w.o.visible = false;
 (pool[c.type + c.gang] ||= []).push(c);
}
export function resetCars() {
 for (const c of [...CARS]) dropCar(c);
}
/** the nearest car whose side is within r of a spot */
export function carNear(x, z, r = 1.5) {
 let b = null,
  bd = r;
 for (const c of CARS) {
  lo(c.box, x, z);
  const e = hypot(max(0, c.box.x0 - loc.x, loc.x - c.box.x1), max(0, c.box.z0 - loc.z, loc.z - c.box.z1));
  if (e < bd) {
   bd = e;
   b = c;
  }
 }
 return b;
}
const sv = {x: 0, z: 0, car: null};
export function pushOutCars(o, r) {
 for (const c of CARS) {
  if (abs(o.x - c.p.x) > 5.5 || abs(o.z - c.p.z) > 5.5 || !hitC(c.box, o.x, o.z, r)) continue;
  o.x -= con.nx * con.pen;
  o.z -= con.nz * con.pen;
  sv.x = c.v.x + c.w.y * (o.z - c.p.z);
  sv.z = c.v.z - c.w.y * (o.x - c.p.x);
  sv.car = c;
  return sv;
 }
 return null;
}
/** build all four models while loading, so the first chase does not stutter */
// one model at a time, so the menu never freezes
export function warmCars() {
 const a = [];
 for (const g in GANG) for (const k of [...DRIVES[g], ...(g === 'scrap' ? ['tanker', 'sedan'] : [])]) a.push([k, g], [k, g, true]);
 const go = () => {
  const m = a.shift();
  if (m) {
   carModel(...m);
   setTimeout(go, 40);
  }
 };
 go();
}
