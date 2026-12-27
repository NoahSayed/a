// The film before the first drive: five short pictures of the real road, a voice on the radio, then the name. Any button skips it.
import {V, G, sin, cos, PI, smooth, lerp, clamp, rnd, abs} from './core.js';
import {ground, roadX, YZ, YARD} from './world.js';
import {S} from './sound.js';
import {makeBody} from './body.js';
import {addCar, dropCar} from './cars.js';
import {TR} from './truck.js';
const $ = i => document.getElementById(i),
 A = new V.Vector3(),
 B = new V.Vector3();
export const cam = new V.PerspectiveCamera(38, 1, 0.1, 260);
for (let i = 5; i < 9; i++) cam.layers.enable(i);
let t = 0,
 i = -1,
 done = null,
 out = 0,
 crowd = [],
 car = null,
 flags = {};
const hiss = (k = 1) => {
 S.noise(0.5, 2600, 0.12 * k, 0, 'bandpass', 1700);
 S.noise(0.09, 900, 0.2 * k, 0, 'highpass');
};
const put = list => {
 crowd = list.map(([k, look, x, s, yaw, o = {}]) => {
  const b = makeBody(k, {look});
  b.show(true);
  return {b, x, z: -s, yaw, o, y: ground(x, -s), h: 0};
 });
};
const clear = () => {
 for (const c of crowd) c.b.show(false);
 crowd = [];
 if (car) {
  dropCar(car);
  car = null;
 }
};
// each picture: how long, what the voice says, where the camera is, what moves
const SHOTS = [
 {
  n: 7.5,
  txt: '“…to anyone who can still hear this. The last convoy leaves the city bridge at dawn.”',
  cam(u) {
   const k = smooth(0, 1, u),
    s = lerp(196.5, 201, k),
    x = roadX(s);
   A.set(x + lerp(2.2, 3.9, k), ground(x + 3, -s) + lerp(1.5, 1.05, k), -s);
   B.set(roadX(206) + lerp(4, 5.2, k), ground(roadX(206) + 4, -206) + lerp(1.3, 1.15, k), -208);
   return lerp(46, 40, k);
  },
  on() {
   S.omen(0.8);
  },
  step(u, d) {
   flags.r = (flags.r || 0) - d;
   if (flags.r < 0 && u < 0.9) {
    flags.r = 0.13 + rnd() * 0.32;
    S.tone(150 + rnd() * 110, 120 + rnd() * 80, 0.09 + rnd() * 0.1, 0.05, 0.25, 'sawtooth', 1500);
   }
  }
 },
 {
  n: 6.5,
  txt: '“After that we blow it up behind us. Nobody comes back for you.”',
  cam(u) {
   A.set(lerp(3.4, 2.4, u), 15 + lerp(2, 2.7, u), -lerp(1604, 1613, u));
   B.set(-0.4, 19.6, -1648);
   return 40;
  }
 },
 {
  n: 7,
  txt: '“Do not trust anything that stands still beside the road. It is listening.”',
  cam(u) {
   const q = crowd[1],
    k = smooth(0, 1, u),
    s = lerp(127, 133.6, k);
   A.set(lerp(q.x - 3.4, q.x - 1.1, k), q.y + lerp(1.75, 1.5, k), -s);
   B.set(q.x + lerp(0.8, 0.1, k), q.y + lerp(1.1, 1.5, k), q.z);
   return lerp(40, 30, k);
  },
  on() {
   const s = 138,
    x = roadX(s) + 3.4;
   put([
    ['runner', 1, x - 3.6, s + 3.4, 1.1],
    ['runner', 0, x, s, -0.7],
    ['brute', 0, x + 3.6, s + 4.4, -1.2],
    ['runner', 2, x + 1.9, s + 2.2, 0.9],
    ['runner', 1, x - 1.7, s + 7, -0.4]
   ]);
  },
  step(u, d) {
   if (u > 0.62 && !flags.turn) {
    flags.turn = 1;
    S.scream(0, 0, 0.9);
    S.sting();
   }
   for (const [i, c] of crowd.entries()) {
    c.sw = (c.sw ?? rnd() * 6) + d;
    if (flags.turn) {
     c.w = (c.w ?? -0.1 * (i !== 1) - rnd() * 0.25 * (i !== 1)) + d;
     let w = Math.atan2(A.x - c.x, A.z - c.z) + PI - c.yaw;
     w = Math.atan2(sin(w), cos(w));
     if (c.w > 0.35) c.yaw += w * (1 - Math.exp(-2.2 * d));
     if (c.w > 0) c.h += (clamp(w, -1.3, 1.3) - c.h) * (1 - Math.exp(-16 * d));
    }
    c.b.anim(
     {
      x: c.x,
      y: c.y,
      z: c.z,
      yaw: c.yaw,
      headYaw: c.h,
      ph: 0,
      spd: 0,
      lean: 0.16 + 0.05 * sin(c.sw * 0.9),
      headRoll: (flags.turn ? 0.22 : 0.08) * sin(c.sw * (flags.turn ? 0.8 : 0.5)),
      headPitch: flags.turn ? 0.05 : -0.35,
      jaw: flags.turn ? 0.55 : 0.05
     },
     d
    );
   }
  }
 },
 {
  n: 5.5,
  txt: '“And the gangs have heard this too.”',
  cam(u) {
   A.set(4.3, ground(4.3, 392) + 0.55, 392);
   B.copy(car.p);
   B.y += 0.7;
   B.z = Math.min(B.z, 430);
   return clamp(1500 / Math.max(20, A.distanceTo(B)), 30, 58);
  },
  on() {
   car = addCar('pickup', 0.9, 436, 0, {gang: 'salt'});
   car.on = car.lights = true;
   car.fuel = 30;
   car.v.set(0, 0, -10);
   S.bark(0, 0);
  },
  step(u, d) {
   car.on = true;
   car.gas = 1;
   car.steer = clamp(-(car.p.x - 0.9) * -0.06, -0.2, 0.2);
   car.hand = false;
  }
 },
 {
  n: 8,
  txt: '“If you have a truck that runs, drive north. If you do not, build one.”',
  cam(u) {
   const k = smooth(0, 1, u);
   A.set(lerp(-3.5, -2.4, k), lerp(8.5, 2.1, k), YZ + lerp(3, 14.5, k));
   B.set(lerp(1, 0.2, k), lerp(1.5, 1.2, k), YZ + lerp(24, 33, k));
   return lerp(46, 42, k);
  },
  on() {
   S.swell(0, 0);
  }
 },
 {
  n: 4.6,
  title: 1,
  cam() {
   return 42;
  },
  on() {
   S.metal(0, YZ, 2);
   S.thunder?.(0.9, 0);
   S.sting();
  }
 }
];
export const LEN = SHOTS.reduce((a, s) => a + s.n, 0);
export function beginIntro(cb) {
 t = 0;
 i = -1;
 out = 0;
 done = cb;
 flags = {};
 $('film').hidden = false;
 $('film').className = '';
 next();
}
function next() {
 clear();
 i++;
 const q = SHOTS[i];
 if (!q) {
  end();
  return;
 }
 t = 0;
 $('fcap').textContent = q.txt || '';
 $('film').classList.toggle('name', !!q.title);
 q.on?.();
 if (q.txt) hiss();
 place(0);
}
function place(u) {
 const q = SHOTS[i];
 if (q.title) return;
 cam.fov = q.cam(u);
 cam.position.copy(A);
 cam.position.y = Math.max(A.y, ground(A.x, A.z) * (A.y < 14 ? 1 : 0) + 0.3);
 cam.lookAt(B);
 cam.updateMatrixWorld();
}
export function end() {
 if (!done) return;
 clear();
 const f = done;
 done = null;
 $('film').hidden = true;
 f();
}
/** one frame. The first and last bit of every picture is black, so the cuts breathe */
export function stepIntro(d) {
 if (!done) return;
 t += d;
 const q = SHOTS[i],
  u = clamp(t / q.n, 0, 1);
 place(u);
 q.step?.(u, d);
 $('fblk').style.opacity = q.title ? 1 : Math.max(1 - t / 0.55, (t - q.n + 0.45) / 0.45, 0);
 $('fcap').style.opacity = clamp((t - 0.5) * 2.5, 0, 1) * clamp((q.n - t - 0.25) * 3, 0, 1);
 if (q.title) $('fname').style.opacity = clamp(t * 3, 0, 1) * clamp((q.n - t) * 1.4, 0, 1);
 if ((flags.h = (flags.h || 1.4) - d) < 0) {
  flags.h = 1.1 + rnd() * 2.4;
  if (!q.title) hiss(0.45);
 }
 if (t >= q.n) next();
}
export const introCar = () => car;
