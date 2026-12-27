// What makes a vehicle drive: tyres, gearbox, steering. Shared by the truck and the cars. No drawing here.
import {abs, min, max, hypot, clamp, sign, ease} from './core.js';
// how a tyre behaves on each surface: sr = slip ratio with the most pull, sa = the same sideways (tan of the angle), k = what is left when it slides
const Q = (sr, sa, k) => ({sr, sa, k});
export const TYRE = {
 road: Q(0.12, 0.15, 0.8),
 wood: Q(0.12, 0.15, 0.8),
 sand: Q(0.35, 0.25, 0.9),
 dirt: Q(0.24, 0.2, 0.86),
 mud: Q(0.55, 0.35, 0.92),
 snow: Q(0.26, 0.22, 0.84),
 ice: Q(0.1, 0.12, 0.66)
};
export const GRAV = 9.81;
export const WHEEL = () => ({sp: 0, a: 0, n: 0, L: 0, s: 'road', slip: 0, lock: false, spin: false, Fx: 0, Fy: 0, m: 55});
/** One tyre for one step. vl, vs = speed of the ground contact along and across the wheel, N = load, cap = the most it can hold,
 *  me = the mass it carries, Fd = engine force, Fb = brake force (at the tread). Sets w.sp (tread speed), w.Fx, w.Fy, w.slip.
 *  Pull along and across share one friction circle, so a locked or spinning wheel stops steering. */
export function tyre(w, vl, vs, cap, me, h, Fd, Fb) {
 const S = TYRE[w.s] || TYRE.road,
  av = abs(vl),
  kx = 1 / (S.sr * max(av, abs(w.sp) * 0.6, 1.2)),
  ky = 1 / (S.sa * max(av, 1.2)),
  a = (w.sp - vl) * kx,
  b = vs * ky,
  r = hypot(a, b),
  e = r < 1 ? 1.5 - 0.5 * r * r : (1 - (1 - S.k) * min(1, (r - 1) * 0.35)) / r,
  lim = (0.7 * me) / h,
  K = min(cap * e * kx, lim),
  Ky = min(cap * e * ky, lim),
  M = w.m / h;
 let sp = (M * w.sp + Fd + K * vl) / (M + K);
 const q = Fb / (M + K);
 sp -= clamp(sp, -q, q);
 let Fx = K * (sp - vl),
  Fy = -Ky * vs;
 const f = hypot(Fx, Fy);
 if (f > cap) {
  Fx *= cap / f;
  Fy *= cap / f;
 }
 w.sp = sp;
 w.Fx = Fx;
 w.Fy = Fy;
 const d = abs(sp - vl);
 w.lock = Fb > 0 && abs(sp) < 0.25 * av && av > 0.8;
 w.spin = !w.lock && d > 0.8 && d > S.sr * 1.6 * av;
 w.slip = w.lock ? av : w.spin ? d : r > 1 ? min(4, abs(vs)) : min(0.6, abs(vs) * 0.5);
}
/** Engine and automatic gearbox. top = wheel speed (m/s) at full revs in each gear, F = pull in first gear, back = [speed, pull] in reverse */
export const box = o => ({g: 1, r: 0.16, t: 0, out: 0, brake: 0, ...o});
const pull = r => (r > 1 ? max(0, 0.75 * (1 - (r - 1) * 16)) : 1 - 1.25 * (r - 0.55) ** 2);
export function gears(b, d, gas, v, wv, on, k = 1, vk = 1) {
 const n = b.top.length,
  s = abs(v),
  back = gas < 0 || (!gas && v < -0.6);
 b.out = b.brake = 0;
 if (b.t > 0) b.t -= d;
 if (!on) {
  b.r = max(0, b.r - d * 2);
  b.brake = b.F * 0.05;
  return;
 }
 if (back) b.g = 0;
 else if (b.g < 1) b.g = 1;
 const T = i => (i ? b.top[i - 1] * (i === n ? vk : 1) : b.back[0]),
  ga = abs(gas),
  w = max(s, min(abs(wv), s + 3 + 0.35 * T(b.g)));
 if (b.g && b.t <= 0) {
  const r = s / T(b.g);
  if (b.g < n && r > (ga > 0.05 ? 0.58 + 0.35 * ga : 0.7)) {
   b.g++;
   b.t = 0.3;
  } else if (b.g > 1 && r < 0.28 + 0.2 * ga) {
   b.g--;
   b.t = 0.18;
  }
 }
 const top = T(b.g),
  F = b.g ? (b.F * b.top[0]) / b.top[b.g - 1] : b.back[1],
  r = w / top,
  idle = 0.16 + 0.26 * ga;
 b.r += (max(idle * (1 - min(1, r) * 0.6), r) - b.r) * ease(b.t > 0 ? 9 : 14, d);
 if (ga > 0.04) b.out = sign(gas) * ga * F * k * pull(max(r, 0.2 + 0.2 * ga)) * (b.t > 0 ? 0.4 : 1);
 else b.brake = F * (0.05 + 0.17 * min(1.2, r));
}
/** How far the wheels may turn: full lock when slow, about what the tyres can hold when fast */
export const steerLimit = (lock, L, v, mu) => min(lock, Math.atan((L * mu * GRAV * 1.35) / max(1, v * v) + 0.035));
/** Mild help: turns the nose towards where the wheels point and lets a slide be caught. Returns a change of yaw speed */
export function steady(st, L, v, wy, mu, hand, k, h) {
 const m = (mu * GRAV) / max(3, abs(v)),
  want = -clamp((v * Math.tan(st)) / L, -m, m),
  e = want - wy;
 return clamp(e, -1.5, 1.5) * min(1, abs(v) / 5) * (hand ? 0.25 : 1) * k * h;
}
