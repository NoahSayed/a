// Shared maths, feel settings and live state. Copy T into Godot when we move.
import * as V from 'three';
export {V};
export const {sin, cos, atan2, hypot, min, max, abs, PI, sqrt, floor, exp, sign} = Math;
export const clamp = (v, a, b) => max(a, min(b, v)),
 lerp = (a, b, k) => a + (b - a) * k,
 wrap = a => atan2(sin(a), cos(a)),
 ease = (k, d) => 1 - exp(-k * d);
export const smooth = (a, b, x) => {
 x = clamp((x - a) / (b - a), 0, 1);
 return x * x * (3 - 2 * x);
};
export const rng = s => () => {
 s = (s + 0x6d2b79f5) | 0;
 let x = Math.imul(s ^ (s >>> 15), 1 | s);
 x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
 return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};
export const rnd = Math.random,
 pick = a => a[floor(rnd() * a.length)];
const hash = (x, y) => {
 let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
 h = Math.imul(h ^ (h >>> 13), 1274126177);
 return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export const vn = (x, y) => {
 const i = floor(x),
  j = floor(y);
 let u = x - i,
  v = y - j;
 u = u * u * (3 - 2 * u);
 v = v * v * (3 - 2 * v);
 return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
};
export const fbm = (x, y, o = 4) => {
 let a = 0.5,
  s = 0,
  n = 0;
 for (; o--; x = x * 2.03 + 17, y = y * 2.03 + 9, a *= 0.5) {
  s += a * vn(x, y);
  n += a;
 }
 return s / n;
};
export const T = {
 walk: 3.2,
 run: 5.6,
 carry: 0.76,
 accel: 12,
 stamina: 6,
 turn: 2.7,
 mouse: 0.0021,
 cone: 0.21,
 range: 18,
 damage: 130,
 kick: 0.13,
 pump: 0.5,
 reload: 1.6,
 shells: 2,
 ammo: 8,
 assist: 0.26,
 assistPull: 2.6,
 shoveCost: 1.6,
 shoveRange: 1.9,
 revive: 2.5,
 bleed: 40,
 mass: 2600,
 drive: 12500,
 top: 19,
 steer: 0.55,
 spring: 62000,
 damp: 5200,
 fuelPerMetre: 0.058,
 can: 45,
 mash: 0.105,
 mashDecay: 0.2,
 dragTime: 3.4,
 winch: 1.7,
 winchForce: 30000,
 rope: 34
};
export const G = {
 mode: 'menu',
 t: 0,
 P: [],
 M: [],
 fires: [],
 shake: 0,
 flash: 0,
 wind: 1,
 rain: 0,
 snow: 0,
 dust: 0,
 vis: 60,
 storm: 0,
 gcd: 0,
 cans: 0,
 calm: matchMedia('(prefers-reduced-motion:reduce)').matches
};
