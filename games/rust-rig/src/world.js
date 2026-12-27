// The road, terrain, forest, buildings and everything that can break. s = metres driven = -z.
import {V, G, sin, cos, hypot, min, max, abs, PI, floor, clamp, lerp, smooth, fbm, vn, rng, rnd, sqrt} from './core.js';
import {mergeGeometries, mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {M, terrainMat, leafMat, grassMat} from './look.js';
import {buildPlaces, finale, X, XC, small, car as wreckCar, At} from './places.js';
export {hold, YARD, TOPS, WRK, GARAGES, CAMPS, INTER, cull, setFog, stationSign, tube as stationTube} from './places.js';
const R = rng(11);
export const START = -420,
 END = 1660,
 LOG_S = 482,
 GATE_S = 905,
 CHECK = [-400, 345, 668, 1040];
const rx0 = s =>
 s < 0
  ? smooth(95, 170, -s) * (1 - smooth(330, 380, -s)) * (13 * sin(s * 0.0165) + 5 * sin(s * 0.037))
  : smooth(20, 90, s) * (16 * sin(s * 0.0125) + 7 * sin(s * 0.031));
export const roadX = s => (s < 960 ? rx0(s) : rx0(s) * (1 - smooth(960, 1075, s)));
export const roadY = s =>
 s < 0
  ? smooth(95, 170, -s) * (1 - smooth(330, 380, -s)) * 1.3 * sin(s * 0.021)
  : smooth(20, 90, s) * (1.6 * sin(s * 0.02) + 0.7 * sin(s * 0.047)) * (1 - smooth(830, 870, s)) + 15 * smooth(718, 790, s);
// the old motorway: four lanes, hard shoulders and a middle barrier. WIDE = how much wider than the usual road each side is
export const HWY = [-6, 16, 108, 130],
 WIDE = s => 5.6 * smooth(HWY[0], HWY[1], s) * (1 - smooth(HWY[2], HWY[3], s)),
 roadHW = s => 4.4 + WIDE(s);
/** x that stood q beside the narrow road, moved out where the road is wide */
export const rside = (s, q) => roadX(s) + q + Math.sign(q) * WIDE(s);
// the way through the dead traffic on each side of the barrier: [s, how far from the middle]
const THRU = [
 [
  [16, 5],
  [24, 3.2],
  [40, 3.2],
  [52, 6.7],
  [66, 6.7],
  [80, 3.1],
  [92, 3.1],
  [102, 5.9],
  [112, 5.2]
 ],
 [
  [14, 5.4],
  [24, 6.2],
  [36, 6.2],
  [50, 3.1],
  [62, 3.1],
  [76, 6.2],
  [88, 6.2],
  [100, 3.1],
  [112, 3.4]
 ]
];
/** where a car should drive: the open lane on that side of the motorway, or q beside the middle elsewhere */
export function laneX(s, sd, q = 1.3) {
 const w = WIDE(s) / 5.6;
 if (w < 0.02) return roadX(s) + sd * q;
 const T = THRU[sd > 0 ? 1 : 0];
 let v = T[0][1];
 for (let i = 1; i < T.length; i++) if (s >= T[i - 1][0]) v = lerp(T[i - 1][1], T[i][1], clamp((s - T[i - 1][0]) / (T[i][0] - T[i - 1][0]), 0, 1));
 return roadX(s) + sd * lerp(q, v, smooth(0, 0.7, w));
}
export const roadYaw = s => Math.atan2(-(roadX(s + 2) - roadX(s - 2)), 4);
// the dead city is flat and square to the world; the road runs at x 0. CROSS = side streets, BRIDGE = where the river is
export const CROSS = [1085, 1175, 1290, 1400],
 BRIDGE = [1522, 1716],
 CITY = 1040;
const crossD = s => {
 let d = 1e9;
 for (const c of CROSS) d = min(d, abs(s - c));
 return d;
};
const pad = (x, s, rx, rs, y, n) => ({x, s, rx, rs, y, n});
export const STN = {x: roadX(150) + 23, s: 150},
 CAB = {x: roadX(470) - 62, s: 478},
 CHK = {x: roadX(GATE_S) + 15, s: GATE_S};
// flat ground for everything with a floor: s, side, distance of the front from the road, width, depth, yard in front
const siteP = (s, sd, off, w, d, y = 6) => pad(roadX(s) + sd * (off + (d - y) / 2), s, (d + y) / 2 + 1.5, w / 2 + 1.5, roadY(s), 1);
const PADS = [
 siteP(-300, 1, 15, 24, 12, 9),
 siteP(-212, -1, 15, 8, 3, 4),
 siteP(226, 1, 14, 17, 9, 6),
 siteP(262, -1, 15, 28, 7, 8),
 siteP(288, 1, 14, 12, 10, 6),
 siteP(246, 1, 13, 9, 6, 4),
 siteP(425, 1, 15, 9, 8, 6),
 siteP(610, 1, 16, 26, 14, 9),
 siteP(530, 1, 24, 20, 8, 9),
 siteP(835, -1, 15, 22, 12, 9),
 siteP(962, 1, 14, 16, 10, 7),
 pad(STN.x - 3, 150, 17, 14, roadY(150)),
 pad(CAB.x, CAB.s, 9, 8, roadY(474) + 1.6),
 pad(CHK.x - 3, CHK.s, 14, 11, roadY(GATE_S))
];
export const TRAIL = [
 [roadX(474) - 4, 474],
 [roadX(474) - 20, 463],
 [roadX(474) - 38, 486],
 [roadX(474) - 50, 472],
 [CAB.x + 6, CAB.s]
];
export const trailD = (x, s) => {
 let b = 1e9;
 for (let i = 1; i < TRAIL.length; i++) {
  const [a, c] = TRAIL[i - 1],
   [e, f] = TRAIL[i],
   u = e - a,
   v = f - c,
   t = clamp(((x - a) * u + (s - c) * v) / (u * u + v * v), 0, 1);
  b = min(b, hypot(x - a - u * t, s - c - v * t));
 }
 return b;
};
// the start yard: behind the gate at z 444, square to the world. Nothing wild grows in it
export const YZ = 444,
 inYard = (x, z) => z > YZ - 1 && z < YZ + 58 && abs(x) < 27;
PADS.push({x: 0, s: -475, rx: 27, rs: 33, y: 0, yd: 1});
const wild = o => (o.s > -437 || abs(o.x) > 30) && !(o.s > HWY[0] && o.s < HWY[3] && abs(o.x - roadX(o.s)) < roadHW(o.s) + 1.4),
 mow = L => {
  for (let i = L.length; i--;) if (!wild(L[i])) L.splice(i, 1);
 };
const X0 = -116,
 Z0 = 560,
 NX = 117,
 NZ = 1147,
 C = 2,
 H = new Float32Array(NX * NZ);
function height(x, s) {
 const c = smooth(995, 1045, s),
  f = smooth(325, 365, s),
  w = smooth(650, 700, s),
  d = max(0, abs(x - roadX(s)) - WIDE(s)),
  amp = lerp(lerp(5, 7.5, f), 10, w),
  n = (fbm(x * 0.022 + 50, s * 0.022 + 3, 4) - 0.34) * 2 * amp + (1 - f) * 0.5 * sin(x * 0.35 + s * 0.12 + 3 * vn(x * 0.05, s * 0.05)),
  k = smooth(5, 27, d),
  ry = roadY(s);
 let y = ry + k * n + smooth(58, 100, d) * 28 - 0.3 * smooth(4.4, 5.8, d) * (1 - smooth(6, 9, d));
 if (f < 1) {
  const q = 1 - abs(sin(x * 0.034 + s * 0.021 + 2.6 * vn(x * 0.02 + 7, s * 0.02)));
  y += (1 - f) * smooth(17, 42, d) * q * q * 7;
  if (abs(s + 46) < 30) y -= 2.4 * Math.exp(-(((s + 46) / 6.5) ** 2)) * smooth(5.6, 9.5, d);
 }
 const t = s > 430 && s < 510 ? 1 - smooth(1.5, 6, trailD(x, s)) : 0;
 if (t > 0) y = lerp(y, ry + k * n * 0.3 + smooth(20, 60, d) * 1.2, t);
 for (const p of PADS) {
  if (abs(s - p.s) > p.rs + 9) continue;
  const e = max(abs(x - p.x) - p.rx, abs(s - p.s) - p.rs),
   m = (1 - smooth(0, 9, e)) * (p.n ? smooth(4.4, 7.6, d) : 1);
  if (m > 0) y = lerp(y, p.y, m);
 }
 if (c > 0) {
  y = lerp(y, 15 + smooth(70, 100, d) * 8, c);
  const b = smooth(BRIDGE[0] - 14, BRIDGE[0], s) * (1 - smooth(BRIDGE[1], BRIDGE[1] + 14, s));
  if (b > 0) y = lerp(y, 3.4 + (n + 3) * 0.12 + smooth(74, 100, d) * 6, b * smooth(8, 10, d));
 }
 return y;
}
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) H[j * NX + i] = height(X0 + i * C, -(Z0 - j * C));
const kerb = (x, s) =>
 s > CITY && s < 1506 ? 0.13 * smooth(6, 6.3, abs(x)) * smooth(6, 6.3, crossD(s)) * (1 - smooth(1503, 1506, s)) * smooth(CITY, CITY + 3, s) : 0;
export function ground(x, z) {
 return z < -CITY ? ground0(x, z) + kerb(x, -z) : ground0(x, z);
}
function ground0(x, z) {
 const u = clamp((x - X0) / C, 0, NX - 1.001),
  v = clamp((Z0 - z) / C, 0, NZ - 1.001),
  i = u | 0,
  j = v | 0,
  f = u - i,
  g = v - j,
  o = j * NX + i,
  b = H[o + 1],
  c = H[o + NX];
 return f + g < 1 ? H[o] + (b - H[o]) * f + (c - H[o]) * g : H[o + NX + 1] + (c - H[o + NX + 1]) * (1 - f) + (b - H[o + NX + 1]) * (1 - g);
}
export function normal(x, z, o) {
 const e = 0.7,
  a = ground(x + e, z) - ground(x - e, z),
  b = ground(x, z + e) - ground(x, z - e);
 return o.set(-a, 2 * e, -b).normalize();
}
export const MUD = [
  [392, 408],
  [556, 570]
 ],
 ICE = [738, 782];
const S_ = (n, mu, roll) => ({n, mu, roll}),
 SF = {
  road: S_('road', 0.95, 0.012),
  sand: S_('sand', 0.62, 0.05),
  dirt: S_('dirt', 0.68, 0.03),
  mud: S_('mud', 0.33, 0.2),
  snow: S_('snow', 0.45, 0.045),
  ice: S_('ice', 0.17, 0.01),
  wood: S_('wood', 0.9, 0.02),
  duff: S_('dirt', 0.55, 0.07)
 };
export function surf(x, z) {
 if (z > YZ && inYard(x, z)) return SF.road;
 const s = -z,
  d = abs(x - roadX(s));
 if (inside(x, z)) return SF.wood;
 if (s > 1015) return d < 48 || (s > 1500 && d < 9) ? SF.road : SF.dirt;
 if (d < roadHW(s)) {
  if (s > ICE[0] && s < ICE[1]) return SF.ice;
  for (const m of MUD) if (s > m[0] && s < m[1]) return SF.mud;
  return s < 345 ? SF.road : s < 672 ? SF.dirt : SF.snow;
 }
 return s < 345 ? SF.sand : s < 672 ? SF.duff : SF.snow;
}
// ---- colliders ----
const BK = new Map();
let stamp = 0;
const cell = z => floor(z / 12);
function reg(c, z0, z1) {
 for (let k = cell(z0); k <= cell(z1); k++) {
  let a = BK.get(k);
  if (!a) BK.set(k, (a = []));
  a.push(c);
 }
 return c;
}
/** a round thing that moves: its place, and the drawer it is looked up in */
export function moveCirc(c, x, z) {
 const a = cell(c.z - c.r),
  b = cell(c.z + c.r),
  e = cell(z - c.r),
  f = cell(z + c.r);
 c.x = x;
 c.z = z;
 if (a === e && b === f) return;
 for (let k = a; k <= b; k++) {
  const q = BK.get(k),
   i = q ? q.indexOf(c) : -1;
  if (i >= 0) q.splice(i, 1);
 }
 reg(c, z - c.r, z + c.r);
}
export const circ = (x, z, r, o = {}) => reg({x, z, r, tall: true, ...o}, z - r, z + r);
export const rect = (x0, z0, x1, z1, o = {}) =>
 reg(
  {x0: min(x0, x1), z0: min(z0, z1), x1: max(x0, x1), z1: max(z0, z1), x: (x0 + x1) / 2, z: (z0 + z1) / 2, box: true, tall: true, ...o},
  min(z0, z1),
  max(z0, z1)
 );
export function near(z0, z1, f) {
 stamp++;
 for (let k = cell(min(z0, z1)); k <= cell(max(z0, z1)); k++) {
  const a = BK.get(k);
  if (a)
   for (const c of a)
    if (!c.off && c.st !== stamp) {
     c.st = stamp;
     f(c);
    }
 }
}
export function collide(o, r) {
 let hit = null;
 near(o.z - r - 1, o.z + r + 1, w => {
  if (w.box) {
   const nx = clamp(o.x, w.x0, w.x1),
    nz = clamp(o.z, w.z0, w.z1),
    dx = o.x - nx,
    dz = o.z - nz,
    l = hypot(dx, dz);
   if (l >= r) return;
   hit = w;
   if (l < 1e-4) {
    const e = [o.x - w.x0, w.x1 - o.x, o.z - w.z0, w.z1 - o.z],
     m = e.indexOf(min(...e));
    if (m === 0) o.x = w.x0 - r;
    else if (m === 1) o.x = w.x1 + r;
    else if (m === 2) o.z = w.z0 - r;
    else o.z = w.z1 + r;
   } else {
    o.x = nx + (dx / l) * r;
    o.z = nz + (dz / l) * r;
   }
  } else {
   const dx = o.x - w.x,
    dz = o.z - w.z,
    q = w.r + r;
   if (abs(dx) > q || abs(dz) > q) return;
   const l = hypot(dx, dz) || 1e-4;
   if (l < q) {
    hit = w;
    o.x = w.x + (dx / l) * q;
    o.z = w.z + (dz / l) * q;
   }
  }
 });
 const rx = roadX(-o.z);
 o.x = clamp(o.x, rx - 74, rx + 74);
 return hit;
}
export function segHit(ax, az, bx, bz, w) {
 const dx = bx - ax,
  dz = bz - az;
 if (!w.box) {
  const l = dx * dx + dz * dz || 1,
   t = clamp(((w.x - ax) * dx + (w.z - az) * dz) / l, 0, 1);
  return hypot(ax + dx * t - w.x, az + dz * t - w.z) < w.r ? max(0.001, t) : 0;
 }
 let a = 0,
  b = 1;
 for (const [o, d, l, h] of [
  [ax, dx, w.x0, w.x1],
  [az, dz, w.z0, w.z1]
 ]) {
  if (abs(d) < 1e-6) {
   if (o < l || o > h) return 0;
  } else {
   let u = (l - o) / d,
    v = (h - o) / d;
   if (u > v) [u, v] = [v, u];
   a = max(a, u);
   b = min(b, v);
   if (a > b) return 0;
  }
 }
 return max(0.001, a);
}
export function los(ax, az, bx, bz) {
 let ok = true;
 near(az, bz, w => {
  if (ok && w.tall && segHit(ax, az, bx, bz, w)) ok = false;
 });
 return ok;
}
export const BLD = [];
export const inside = (x, z) => BLD.find(b => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1);
// walk around and into buildings
function route0(m, g) {
 const a = inside(m.x, m.z),
  b = inside(g.x, g.z);
 let to = g;
 if (a !== b) {
  const q = b || a,
   o = b ? [q.out, q.in] : [q.in, q.out];
  to =
   hypot(m.x - o[0].x, m.z - o[0].z) < 0.75 ||
   (hypot(m.x - o[1].x, m.z - o[1].z) < 1.3 && abs((o[0].z - m.z) * (o[1].x - m.x) - (o[0].x - m.x) * (o[1].z - m.z)) < 0.7)
    ? o[1]
    : o[0];
 }
 for (const w of BLD) {
  if (w === a) continue;
  if (abs(m.z - w.z0) > 40) continue;
  const r = {x0: w.x0 - 0.3, x1: w.x1 + 0.3, z0: w.z0 - 0.3, z1: w.z1 + 0.3, box: true};
  if (!segHit(m.x, m.z, to.x, to.z, r)) continue;
  if (to === w.in) continue;
  let q = null,
   bd = 1e9;
  for (const [x, z] of [
   [w.x0 - 1.2, w.z0 - 1.2],
   [w.x0 - 1.2, w.z1 + 1.2],
   [w.x1 + 1.2, w.z0 - 1.2],
   [w.x1 + 1.2, w.z1 + 1.2]
  ]) {
   if (segHit(m.x, m.z, x, z, r) || hypot(x - m.x, z - m.z) < 0.7) continue;
   const d = hypot(x - m.x, z - m.z) + hypot(to.x - x, to.z - z) + (segHit(x, z, to.x, to.z, r) ? 14 : 0);
   if (d < bd) {
    bd = d;
    q = {x, z};
   }
  }
  if (q) to = q;
 }
 return to;
}
// ---- a way round: when somebody walks into a wall it looks for a real path on a small map of the walls near it ----
// NAV.more: functions that add things that move (truck, cars) as circles {x,z,r}
export const NAV = {more: [], calls: 99, n: 0, find: (...a) => findWay(...a), map: () => nB};
const NC = 0.42,
 NN = 128,
 nB = new Uint8Array(NN * NN),
 nG = new Float32Array(NN * NN),
 nF = new Int32Array(NN * NN),
 nS = new Uint8Array(NN * NN),
 nH = [];
const push_ = (i, f) => {
  let k = nH.length;
  nH.push([f, i]);
  while (k) {
   const p = (k - 1) >> 1;
   if (nH[p][0] <= f) break;
   nH[k] = nH[p];
   k = p;
  }
  nH[k] = [f, i];
 },
 pop_ = () => {
  const t = nH[0],
   l = nH.pop(),
   n = nH.length;
  if (n) {
   let k = 0;
   for (;;) {
    let c = k * 2 + 1;
    if (c >= n) break;
    if (c + 1 < n && nH[c + 1][0] < nH[c][0]) c++;
    if (nH[c][0] >= l[0]) break;
    nH[k] = nH[c];
    k = c;
   }
   nH[k] = l;
  }
  return t[1];
 };
function findWay(o, g, r, soft) {
 NAV.n++;
 let gx = g.x - o.x,
  gz = g.z - o.z;
 const e = hypot(gx, gz) || 1,
  lim = NN * NC * 0.42,
  q = min(1, lim / e);
 gx = o.x + gx * q;
 gz = o.z + gz * q;
 const X0 = (o.x + gx) / 2 - (NN * NC) / 2,
  Z0 = (o.z + gz) / 2 - (NN * NC) / 2;
 nB.fill(0);
 nG.fill(1e9);
 nS.fill(0);
 nH.length = 0;
 const cx = x => floor((x - X0) / NC),
  disc = (x, z, q) => {
   for (let j = max(0, floor((z - q - Z0) / NC)); j <= min(NN - 1, floor((z + q - Z0) / NC)); j++)
    for (let i = max(0, cx(x - q)); i <= min(NN - 1, cx(x + q)); i++) {
     const a = X0 + (i + 0.5) * NC - x,
      b = Z0 + (j + 0.5) * NC - z;
     if (a * a + b * b < q * q) nB[j * NN + i] = a * a + b * b < (q - r * 0.55) * (q - r * 0.55) ? 2 : max(1, nB[j * NN + i]);
    }
  };
 near(Z0, Z0 + NN * NC, w => {
  if (soft && w.brk && w.brk.kind === 'pane') return;
  if (!w.box) return disc(w.x, w.z, w.r + r);
  for (let j = max(0, floor((w.z0 - r - Z0) / NC + 0.5)); j < NN && Z0 + (j + 0.5) * NC < w.z1 + r; j++)
   for (let i = max(0, floor((w.x0 - r - X0) / NC + 0.5)); i < NN && X0 + (i + 0.5) * NC < w.x1 + r; i++) {
    const x = X0 + (i + 0.5) * NC,
     z = Z0 + (j + 0.5) * NC,
     k = r * 0.5;
    nB[j * NN + i] = x > w.x0 - k && x < w.x1 + k && z > w.z0 - k && z < w.z1 + k ? 2 : max(1, nB[j * NN + i]);
   }
 });
 for (const f of NAV.more) f((x, z, q) => disc(x, z, q + r));
 const rx = roadX(-o.z);
 for (let i = 0; i < NN; i++) if (abs(X0 + (i + 0.5) * NC - rx) > 73) for (let j = 0; j < NN; j++) nB[j * NN + i] = 1;
 const at = (x, z) => clamp(floor((z - Z0) / NC), 0, NN - 1) * NN + clamp(cx(x), 0, NN - 1),
  s = at(o.x, o.z),
  t = at(gx, gz),
  ti = t % NN,
  tj = (t / NN) | 0,
  h = i => {
   const a = abs((i % NN) - ti),
    b = abs(((i / NN) | 0) - tj);
   return max(a, b) + 0.41 * min(a, b);
  };
 let best = s,
  bh = h(s);
 const h0 = bh;
 nG[s] = 0;
 nF[s] = -1;
 push_(s, bh);
 for (let n = 0; nH.length && n < 9000; n++) {
  const i = pop_();
  if (nS[i]) continue;
  nS[i] = 1;
  const hi = h(i);
  if (hi < bh) {
   bh = hi;
   best = i;
  }
  if (i === t) break;
  const x = i % NN,
   y = (i / NN) | 0;
  for (let k = 0; k < 8; k++) {
   const a = [1, -1, 0, 0, 1, 1, -1, -1][k],
    b = [0, 0, 1, -1, 1, -1, 1, -1][k],
    u = x + a,
    v = y + b;
   if (u < 0 || v < 0 || u >= NN || v >= NN) continue;
   const j = v * NN + u;
   // whoever stands inside a swollen wall may leave it, nobody may enter one
   if (nS[j] || nB[j] > 1 || (nB[j] && !(nB[i] && nG[i] < 4)) || (k > 3 && (nB[y * NN + u] || nB[v * NN + x]) && !nB[i])) continue;
   const c = nG[i] + (k > 3 ? 1.41 : 1) + (nB[j] ? 2 : 0);
   if (c < nG[j]) {
    nG[j] = c;
    nF[j] = i;
    push_(j, c + h(j));
   }
  }
 }
 if (best === s || bh > h0 - 2.5) return null;
 const c = [];
 for (let i = best; i >= 0; i = nF[i]) c.push(i);
 c.reverse();
 // pull the string tight: only the corners stay
 const free = (a, b) => {
   const ax = a % NN,
    ay = (a / NN) | 0,
    dx = (b % NN) - ax,
    dy = ((b / NN) | 0) - ay,
    n = Math.ceil(max(abs(dx), abs(dy)) * 2);
   for (let k = 1; k < n; k++) if (nB[floor(ay + 0.5 + (dy * k) / n) * NN + floor(ax + 0.5 + (dx * k) / n)]) return false;
   return true;
  },
  out = [];
 let k = 0;
 while (k < c.length - 1) {
  let j = min(c.length - 1, k + 70);
  while (j > k + 1 && !free(c[k], c[j])) j--;
  out.push({x: X0 + ((c[j] % NN) + 0.5) * NC, z: Z0 + (((c[j] / NN) | 0) + 0.5) * NC});
  k = j;
 }
 return out;
}
export function route(m, g) {
 NAV.calls++;
 m.wn = (m.wn | 0) - 1;
 let w = m.way;
 // a second of walking that led nowhere counts as stuck
 if (--m.wq > 0);
 else {
  m.idl = m.wq === 0 && hypot(m.x - m.qx, m.z - m.qz) < 0.8 ? (m.idl | 0) + 1 : 0;
  m.wq = 60;
  m.qx = m.x;
  m.qz = m.z;
  if (m.idl > 1 && w) m.wn = min(m.wn, -421);
 }
 if (w) {
  const far = hypot(g.x - m.wx, g.z - m.wz);
  if (m.wn < -420 || far > max(3, hypot(g.x - m.x, g.z - m.z) * 0.4) || (m.stuck > 0 && m.wn < -20)) {
   m.way = w = null;
   m.wn = far > 3 ? 0 : 50;
  } else {
   while (w.length && hypot(w[0].x - m.x, w[0].z - m.z) < 0.5) w.shift();
   if (w.length) return w[0];
   m.way = null;
   m.wn = 20;
  }
 }
 const door = m.wn <= 0 && NAV.calls > 7 && hypot(g.x - m.x, g.z - m.z) < 20 && inside(m.x, m.z) !== inside(g.x, g.z),
  t0 = door ? g : route0(m, g),
  held = m.idl > 1 || (t0 !== g && hypot(t0.x - m.x, t0.z - m.z) < 0.3),
  to = held ? g : t0;
 if ((door || held || m.stuck > 0) && m.wn <= 0 && NAV.calls > 7 && hypot(to.x - m.x, to.z - m.z) > 1.6) {
  NAV.calls = 0;
  const q = findWay(m, to, m.rank ? 0.36 : 0.42, !m.rank);
  if (q && q.length) {
   m.way = q;
   m.wx = g.x;
   m.wz = g.z;
   m.wn = 0;
   m.stuck = 0;
   m.idl = 0;
   return q[0];
  }
  m.wn = 100;
  if (door) return route0(m, g);
 }
 return to;
}
// ---- building kit: merges boxes per material ----
const E = new V.Euler(),
 Q = new V.Quaternion(),
 MX = new V.Matrix4(),
 ONE = new V.Vector3(1, 1, 1);
export const projUV = g => {
 g = g.index ? g.toNonIndexed() : g;
 const p = g.attributes.position,
  n = g.attributes.normal,
  u = new Float32Array(p.count * 2);
 for (let i = 0; i < p.count; i++) {
  const a = abs(n.getX(i)),
   b = abs(n.getY(i)),
   c = abs(n.getZ(i)),
   x = p.getX(i),
   y = p.getY(i),
   z = p.getZ(i);
  u.set(a > b && a > c ? [z, y] : b > c ? [x, z] : [x, y], i * 2);
 }
 g.setAttribute('uv', new V.BufferAttribute(u, 2));
 for (const k in g.attributes) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
 g.clearGroups();
 return g;
};
export class Kit {
 constructor() {
  this.m = new Map();
 }
 put(mat, g, x, y, z, rx = 0, ry = 0, rz = 0) {
  g = projUV(g);
  g.applyMatrix4(MX.compose(new V.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), ONE));
  let a = this.m.get(mat);
  if (!a) this.m.set(mat, (a = []));
  a.push(g);
  return this;
 }
 box(mat, x, y, z, w, h, d, rx, ry, rz) {
  return this.put(mat, new V.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
 }
 seg(mat, x, y, z, w, h, d, rx, ry, rz) {
  const n = v => clamp(Math.ceil(v / 0.16), 1, 14);
  return this.put(mat, new V.BoxGeometry(w, h, d, n(w), n(h), n(d)), x, y, z, rx, ry, rz);
 }
 rb(mat, x, y, z, w, h, d, r = 0.03, rx, ry, rz) {
  return this.put(mat, new RoundedBoxGeometry(w, h, d, 2, min(r, w * 0.49, h * 0.49, d * 0.49)), x, y, z, rx, ry, rz);
 }
 cyl(mat, x, y, z, r0, r1, h, rx, ry, rz, n = 14) {
  return this.put(mat, new V.CylinderGeometry(r1, r0, h, n), x, y, z, rx, ry, rz);
 }
 sph(mat, x, y, z, r, sy = 1) {
  return this.put(mat, new V.SphereGeometry(r, 16, 12).scale(1, sy, 1), x, y, z);
 }
 done(par, o = {}) {
  const out = [];
  for (const [mat, a] of this.m) {
   const m = new V.Mesh(a.length > 1 ? mergeGeometries(a) : a[0], mat);
   m.castShadow = !mat.transparent && o.cast !== false;
   m.receiveShadow = true;
   par.add(m);
   out.push(m);
  }
  this.m.clear();
  return out;
 }
}
export const root = new V.Group();
// ---- terrain ----
export function buildWorld() {
 for (let j0 = 0; j0 < NZ - 1; j0 += 20) {
  const n = min(20, NZ - 1 - j0),
   P = [],
   N = [],
   Tr = [],
   I = [];
  const v = new V.Vector3();
  for (let j = 0; j <= n; j++)
   for (let i = 0; i < NX; i++) {
    const x = X0 + i * C,
     z = Z0 - (j0 + j) * C;
    P.push(x, H[(j0 + j) * NX + i], z);
    normal(x, z, v);
    N.push(v.x, v.y, v.z);
    Tr.push(1 - smooth(0.6, 3, trailD(x, -z)));
   }
  for (let j = 0; j < n; j++)
   for (let i = 0; i < NX - 1; i++) {
    const a = j * NX + i;
    I.push(a, a + 1, a + NX, a + 1, a + NX + 1, a + NX);
   }
  const g = new V.BufferGeometry();
  g.setAttribute('position', new V.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new V.Float32BufferAttribute(N, 3));
  g.setAttribute('trail', new V.Float32BufferAttribute(Tr, 1));
  g.setIndex(I);
  const m = new V.Mesh(g, terrainMat);
  m.receiveShadow = true;
  m.matrixAutoUpdate = false;
  root.add(m);
  XC.push({g: m, s0: -Z0 + j0 * C, s1: -Z0 + (j0 + n) * C});
 }
 plants();
 buildPlaces();
 forest();
 snow();
 wrecks();
 finale();
 // the rain and snow shader shelters the first three: station, cabin, guard house
 const st = BLD.findIndex(b => b.id === 'stn');
 BLD.unshift(...BLD.splice(st, 1));
 for (const [i, id] of [
  [1, 'cab'],
  [2, 'chk']
 ]) {
  const j = BLD.findIndex(b => b.id === id);
  BLD.splice(i, 0, ...BLD.splice(j, 1));
 }
}
const clear = (x, s, r) => abs(x - roadX(s)) > r && trailD(x, s) > 2.6 && !PADS.some(p => !p.yd && abs(x - p.x) < p.rx + 2 && abs(s - p.s) < p.rs + 2);
const IY = new V.Vector3(0, 1, 0),
 IU = new V.Vector3(),
 IQ = new V.Quaternion();
function inst(geo, mat, list, cast = true, far = 999, near = 0, len = 50) {
 const by = new Map();
 for (const o of list) {
  const k = floor(o.s / len);
  (by.get(k) || by.set(k, []).get(k)).push(o);
 }
 const D = new V.Object3D();
 for (const a of by.values()) {
  const m = new V.InstancedMesh(geo, mat, a.length);
  a.forEach((o, i) => {
   D.position.set(o.x, ground(o.x, -o.s) - (o.d || 0), -o.s);
   D.rotation.set(o.rx || 0, o.r || 0, o.rz || 0);
   if (o.lie) {
    const e = 0.5;
    IU.set(ground(o.x - e, -o.s) - ground(o.x + e, -o.s), 2 * e, ground(o.x, -o.s - e) - ground(o.x, -o.s + e)).normalize();
    IQ.setFromAxisAngle(IY, o.r || 0);
    D.quaternion.setFromUnitVectors(IY, IU).multiply(IQ);
   }
   D.scale.set(o.k * (o.kx || 1), o.k * (o.ky || 1), o.k * (o.kx || 1));
   D.updateMatrix();
   m.setMatrixAt(i, D.matrix);
   o.inst = m;
   o.id = i;
  });
  m.castShadow = cast;
  m.receiveShadow = true;
  m.computeBoundingSphere();
  m.matrixAutoUpdate = false;
  root.add(m);
  let s0 = 1e9,
   s1 = -1e9;
  for (const o of a) ((s0 = min(s0, o.s)), (s1 = max(s1, o.s)));
  XC.push({g: m, s0: s0 - 3, s1: s1 + 3, d: far, w: near && abs(near), far_: near < 0, o: len < 50 ? -1 : 9});
 }
}
function cards(list) {
 const g = mergeGeometries(list);
 const n = g.attributes.normal,
  p = g.attributes.position,
  v = new V.Vector3();
 for (let i = 0; i < p.count; i++) {
  v.set(p.getX(i), 0.6 + p.getY(i) * 0.02, p.getZ(i)).normalize();
  n.setXYZ(i, v.x, v.y, v.z);
 }
 return g;
}
// ---- things that grow and rocks. Trunks are fat and twisted, foliage is thick layers with a needle fringe ----
const solid = (o = {}) => new V.MeshStandardMaterial({vertexColors: true, roughness: 0.95, ...o});
export function tube(path, rad, seg = 7, rings = 9, gn = 0.16, tw = 6) {
 const P = [],
  U = [],
  I = [];
 const c = new V.Vector3(),
  n = new V.Vector3(),
  T = new V.Vector3(),
  A = new V.Vector3(),
  B = new V.Vector3();
 let v = 0;
 for (let i = 0; i <= rings; i++) {
  const t = i / rings;
  path(t, c);
  path(min(1, t + 0.02), T);
  path(max(0, t - 0.02), n);
  T.sub(n).normalize();
  A.set(1, 0, 0).addScaledVector(T, -T.x).normalize();
  B.crossVectors(T, A);
  const r = rad(t);
  for (let k = 0; k <= seg; k++) {
   const a = (k / seg) * PI * 2,
    q = r * (1 + gn * sin(3 * a + t * tw) + gn * 0.5 * sin(5 * a - t * 4));
   P.push(c.x + (A.x * cos(a) + B.x * sin(a)) * q, c.y + (A.y * cos(a) + B.y * sin(a)) * q, c.z + (A.z * cos(a) + B.z * sin(a)) * q);
   U.push((k / seg) * 2, t * rings * 0.5);
  }
  if (i < rings)
   for (let k = 0; k < seg; k++) {
    const a = i * (seg + 1) + k;
    I.push(a, a + 1, a + seg + 1, a + 1, a + seg + 2, a + seg + 1);
   }
 }
 const g = new V.BufferGeometry();
 g.setAttribute('position', new V.Float32BufferAttribute(P, 3));
 g.setAttribute('uv', new V.Float32BufferAttribute(U, 2));
 g.setIndex(I);
 g.computeVertexNormals();
 const N = g.attributes.normal,
  m = new V.Vector3();
 for (let i = 0; i <= rings; i++)
  for (const k of [i * (seg + 1)]) {
   m.set(N.getX(k) + N.getX(k + seg), N.getY(k) + N.getY(k + seg), N.getZ(k) + N.getZ(k + seg)).normalize();
   for (const j of [k, k + seg]) N.setXYZ(j, m.x, m.y, m.z);
  }
 return g;
}
const bough = (x, y, z, a, l, up, r, rings = 4) =>
 tube(
  (t, o) => o.set(x + cos(a + t * 0.7) * l * t, y + up * l * t + 0.25 * l * sin(t * 4) * t, z + sin(a + t * 0.7) * l * t),
  t => r * (1 - t) + 0.02,
  5,
  rings,
  0.12
 );
// hanging needles in overlapping scales, painted grey so the vertex colour shows through
// branches right in front of the eye are left out, so nobody walks blind through a tree
const near_ = m => {
 m.onBeforeCompile = q => {
  q.fragmentShader = q.fragmentShader.replace(
   '#include <clipping_planes_fragment>',
   '#include <clipping_planes_fragment>\nif(length(vViewPosition)<1.7+.9*fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453))discard;'
  );
 };
 m.customProgramCacheKey = () => 'nearcut';
 return m;
};
const needleTex = () => {
 const c = document.createElement('canvas');
 c.width = c.height = 256;
 const x = c.getContext('2d');
 x.fillStyle = '#5a5a5a';
 x.fillRect(0, 0, 256, 256);
 for (let row = 0; row < 9; row++)
  for (let i = 0; i < 46; i++) {
   const u = R() * 256,
    y = row * 30 - 14 + R() * 14,
    g = (110 + R() * 145) | 0;
   for (const o of [0, -256, 256]) {
    x.strokeStyle = `rgb(${g},${g},${(g * 0.93) | 0})`;
    x.lineWidth = 2 + R() * 3;
    x.beginPath();
    x.moveTo(u + o, y);
    x.quadraticCurveTo(u + o + (R() - 0.5) * 14, y + 20, u + o + (R() - 0.5) * 20, y + 34 + R() * 12);
    x.stroke();
   }
  }
 const t = new V.CanvasTexture(c);
 t.wrapS = t.wrapT = V.RepeatWrapping;
 t.colorSpace = V.SRGBColorSpace;
 t.anisotropy = 4;
 return t;
};
const trunkG = (H, r0, b, ph, n, o = {}) => {
 const at = (t, q) => q.set(sin(t * 3.4 + ph) * b * t, H * t - 0.3 - 0.8 * Math.exp(-t * 45), cos(t * 2.7 + ph * 2) * b * t - b * t * 0.4),
  L = [tube(at, t => r0 * ((1 - t) ** 0.85 * 0.9 + 0.1) + r0 * 1.15 * Math.exp(-t * H * 1.5), 8, o.rings || 9, 0.15, 7)],
  q = new V.Vector3();
 for (let i = 0; i < 5; i++) {
  const a = i * 1.256 + ph;
  L.push(
   tube(
    (t, o) => o.set(cos(a + t * 0.8) * r0 * (0.6 + t * 2.6), 0.55 * r0 * (1 - t) * (1 - t) * 2.2 - 0.12 * t, sin(a + t * 0.8) * r0 * (0.6 + t * 2.6)),
    t => r0 * 0.42 * (1 - t * 0.85),
    6,
    6,
    0.1
   )
  );
 }
 for (let i = 0; i < n; i++) {
  const t = (o.b0 || 0.35) + (i / n) * (0.95 - (o.b0 || 0.35));
  at(t, q);
  L.push(bough(q.x, q.y, q.z, i * 2.4 + ph, (o.bl || 2.2) * (1.15 - t), 0.35 + R() * 0.5, r0 * 0.42 * (1.15 - t)));
 }
 return mergeGeometries(L);
};
// drooping skirts of foliage: solid, lumpy, darker underneath
function skirts(H, tiers, r0, y0, cols, b, ph, droop = 0.55, seg = 9) {
 const P = [],
  K = [],
  I = [],
  UV = [],
  c = cols.map(h => new V.Color(h));
 for (let L = 0; L < tiers; L++) {
  const t = L / tiers,
   y = y0 + (H - y0) * t,
   R0 = r0 * (1 - t) ** 0.8 * (0.9 + R() * 0.2) + 0.25,
   yy = y0 + (H - y0) * (t + 1.75 / tiers),
   ox = (sin((y / H) * 3.4 + ph) * b * y) / H,
   oz = (cos((y / H) * 2.7 + ph * 2) * b * y) / H - ((b * y) / H) * 0.4,
   o = P.length / 3,
   rt = R() * 3;
  const row = [
   [0.12, yy - y + (L === tiers - 1 ? 0.5 : 0), 2],
   [0.55, (yy - y) * 0.42, 2],
   [1, -R0 * droop * 0.55, 1],
   [0.5, -R0 * 0.05, 0]
  ];
  for (const [k, h, ci] of row)
   for (let j = 0; j <= seg; j++) {
    const a = (j / seg) * PI * 2 + rt,
     J = j % seg,
     ja = k === 1 ? (J % 2 ? 0.78 : 1.08) * (0.93 + 0.14 * abs(sin(J * 7.3 + L * 3))) : 1;
    P.push(ox + cos(a) * R0 * k * ja, y + h + (k === 1 ? (J % 2 ? 0.22 : -0.12) * R0 * 0.5 : 0), oz + sin(a) * R0 * k * ja);
    const q = c[ci],
     g = 0.85 + R() * 0.3;
    K.push(q.r * g, q.g * g, q.b * g);
    UV.push((j / seg) * 5 + L * 0.37, [1.05, 0.55, 0, 0.1][row.findIndex(e => e[0] === k && e[1] === h)]);
   }
  for (let r = 0; r < 3; r++)
   for (let j = 0; j < seg; j++) {
    const w = seg + 1,
     a = o + r * w + j,
     e = a + 1;
    I.push(a, e, a + w, e, e + w, a + w);
   }
 }
 const g = new V.BufferGeometry();
 g.setAttribute('position', new V.Float32BufferAttribute(P, 3));
 g.setAttribute('color', new V.Float32BufferAttribute(K, 3));
 g.setAttribute('uv', new V.Float32BufferAttribute(UV, 2));
 g.setIndex(I);
 g.computeVertexNormals();
 return g;
}
function fringe(H, tiers, r0, y0, b, ph, n = 7) {
 const L = [];
 for (let i = 0; i < tiers; i++) {
  const t = i / tiers,
   y = y0 + (H - y0) * t,
   len = r0 * (1 - t) ** 0.8 * 1.12 + 0.35,
   ox = (sin((y / H) * 3.4 + ph) * b * y) / H,
   oz = (cos((y / H) * 2.7 + ph * 2) * b * y) / H - ((b * y) / H) * 0.4;
  for (let k = 0; k < n; k++) {
   const c = new V.PlaneGeometry(len, len * 0.8);
   c.rotateX(-PI / 2);
   c.translate(len / 2 + 0.1, 0, 0);
   c.rotateZ(-0.42 - 0.15 * R());
   c.rotateY((k * 6.283) / n + i * 0.9 + R() * 0.3);
   c.translate(ox, y + 0.16 * len + 0.12 + R() * 0.1, oz);
   L.push(c);
  }
 }
 return cards(L);
}
// whole fir branches: every branch is a bent, roof-shaped strip, so it has a top, an underside and a thickness
let bsd = 5;
const bR = () => {
 bsd = (bsd * 16807) % 2147483647;
 return bsd / 2147483647;
};
// a dead tree: every branch splits into thinner ones that bend up, down to twigs
const snag = n => {
 const L = [],
  wob = k => (bR() - 0.5) * k,
  go = (p, d, l, r, lv) => {
   const b = new V.Vector3(wob(0.5), 0.12 + bR() * 0.35, wob(0.5)).multiplyScalar(l * (lv ? 0.55 : 0.3)),
    w1 = wob(0.13) * l,
    w2 = wob(0.13) * l,
    ph = bR() * 6,
    F = (t, q) =>
     q.set(
      p.x + d.x * l * t + b.x * t * t + w1 * sin(t * 7 + ph) * t,
      p.y + d.y * l * t + b.y * t * t,
      p.z + d.z * l * t + b.z * t * t + w2 * sin(t * 6 + ph * 2) * t
     );
   L.push(
    tube(
     F,
     lv ? t => r * (1 - t * 0.78) : t => r * (1 - t * 0.62) + r * 1.3 * Math.exp(-t * l * 2.6),
     [10, 7, 5, 4][lv],
     [13, 8, 5, 3][lv],
     lv > 1 ? 0 : 0.13,
     5
    )
   );
   if (lv > 2) return;
   const c = [5 + n, 4, 3][lv];
   for (let i = 0; i < c; i++) {
    const t = lv ? 0.3 + (0.65 * (i + bR() * 0.7)) / c : 0.38 + (0.6 * (i + bR() * 0.5)) / c,
     q = new V.Vector3(),
     e = new V.Vector3();
    F(t, q);
    F(min(1, t + 0.05), e);
    const a = i * 2.4 + bR() + n,
     o = 0.65 + bR() * 0.55;
    e.sub(q).normalize();
    const s = new V.Vector3(cos(a), wob(0.6), sin(a));
    s.addScaledVector(e, -s.dot(e)).normalize();
    e.multiplyScalar(cos(o)).addScaledVector(s, sin(o));
    e.y += 0.12;
    go(q, e.normalize(), l * (lv ? 0.52 : 0.46) * (1.15 - t * 0.45), r * (1 - t * (lv ? 0.78 : 0.62)) * (lv ? 0.62 : 0.6), lv + 1);
   }
  };
 go(new V.Vector3(0, -0.25, 0), new V.Vector3(wob(0.3), 1, wob(0.3)).normalize(), 3.1 + n * 0.45, 0.2, 0);
 for (let i = 0; i < 5; i++) {
  const a = i * 1.256 + n;
  L.push(
   tube(
    (t, o) => o.set(cos(a + t * 0.7) * (0.08 + t * 0.6), 0.24 * (1 - t) ** 2 - 0.13 * t, sin(a + t * 0.7) * (0.08 + t * 0.6)),
    t => 0.095 * (1 - t * 0.8),
    6,
    6,
    0.1
   )
  );
 }
 return mergeGeometries(L);
};
const strip = (l, w, up, dr, seg = 3) => {
 const c = new V.PlaneGeometry(l, w, seg, 2);
 c.rotateX(-PI / 2);
 c.translate(l / 2, 0, 0);
 const p = c.attributes.position;
 for (let j = 0; j < p.count; j++) {
  const t = p.getX(j) / l,
   z = abs(p.getZ(j)) / (w / 2);
  p.setY(j, l * (up * t - dr * t * t) - z * w * (0.2 + 0.16 * t));
 }
 return c;
};
function boughs(H, tiers, r0, y0, b, ph, snow, far = 0) {
 const P = [];
 for (let i = 0; i < tiers; i++) {
  const t = i / (tiers - 1),
   y = y0 + (H - y0 - 0.25) * t ** 0.94,
   len = r0 * 1.12 * (1 - t) ** 0.82 + 0.38,
   ox = (sin((y / H) * 3.4 + ph) * b * y) / H,
   oz = (cos((y / H) * 2.7 + ph * 2) * b * y) / H - ((b * y) / H) * 0.4,
   n = far ? (t > 0.8 ? 3 : 4) : t > 0.88 ? 4 : t > 0.55 ? 6 : 7;
  for (let k = 0; k < n; k++) {
   const l = len * (0.78 + 0.36 * bR()),
    c = strip(
     l * (far ? 1.06 : 1),
     l * (far ? 1.02 : 0.62) + 0.12,
     0.18 + t * 0.55 - (snow ? 0.12 : 0) + 0.14 * (bR() - 0.5),
     0.42 + 0.18 * bR() + (snow ? 0.12 : 0),
     far ? 1 : 3
    );
   c.rotateY((k * 6.283) / n + i * 2.4 + (bR() - 0.5) * 0.5);
   c.translate(ox, y + (bR() - 0.5) * 0.3, oz);
   const q = c.attributes.position,
    C = new Float32Array(q.count * 3),
    N = c.attributes.normal,
    s = 0.8 + 0.35 * bR(),
    v = new V.Vector3();
   for (let j = 0; j < q.count; j++) {
    const x = q.getX(j) - ox,
     z = q.getZ(j) - oz,
     e = min(1, hypot(x, z) / len),
     g = (0.3 + 0.7 * e) * s * (0.75 + 0.25 * t);
    C.set([g * 0.8, g * 0.76, g * 0.8], j * 3);
    v.set(x, 0.35 * len + 0.2 * (q.getY(j) - y), z).normalize();
    N.setXYZ(j, v.x, v.y, v.z);
   }
   c.setAttribute('color', new V.BufferAttribute(C, 3));
   P.push(c);
  }
 }
 return mergeGeometries(P);
}
const lump = (seed, f, sy, det = 2, amp = 0.6) => {
 const g = new V.IcosahedronGeometry(1, det),
  q = g.attributes.position;
 for (let i = 0; i < q.count; i++) {
  const x = q.getX(i),
   y = q.getY(i),
   z = q.getZ(i),
   k = 1 - amp / 2 + amp * fbm(x * f + seed, y * f + z * 1.3 + 4, 3);
  q.setXYZ(i, x * k, y * k * sy, z * k);
 }
 const m = mergeVertices(g.deleteAttribute('uv') && g.deleteAttribute('normal'));
 m.computeVertexNormals();
 return m;
};
const paintG = (g, f) => {
 const p = g.attributes.position,
  n = g.attributes.normal,
  c = new Float32Array(p.count * 3),
  q = new V.Color();
 for (let i = 0; i < p.count; i++) {
  f(q, p.getX(i), p.getY(i), p.getZ(i), n.getY(i));
  c.set([q.r, q.g, q.b], i * 3);
 }
 g.setAttribute('color', new V.BufferAttribute(c, 3));
 return g;
};
// layered desert rock: stacked slabs, wider at the top, with a cap
// a tower of layered stone: hard bands stand out as ledges, soft ones are worn back, cracks run down, a wide cap on top
function hoodoo(seed, n, r, cap) {
 const cs = ['#c9764a', '#dc9560', '#b4643f', '#e0a56f', '#a35a3a'].map(c => new V.Color(c));
 let H = 0;
 for (let i = 0; i < n; i++) H += (0.7 + fbm(seed + i * 3, 2, 2) * 0.9) * 1.15;
 H += 0.3;
 const NA = 44,
  NY = 64,
  P = [],
  I = [],
  B = [];
 for (let i = 0, y = 0; y < 1.02; i++) {
  const h = 0.035 + 0.075 * fbm(seed * 1.7 + i * 5.3, 3, 2);
  B.push([y, h, fbm(i * 2.9 + seed, 7, 2), i % 5]);
  y += h;
 }
 const band = t => {
  let q = B[0];
  for (const b of B) if (b[0] <= t) q = b;
  return q;
 };
 for (let j = 0; j <= NY; j++) {
  const t = j / NY,
   b = band(t),
   u = (t - b[0]) / b[1],
   led = (b[2] - 0.42) * 0.95 * smooth(0, 0.18, u) * smooth(1, 0.82, u),
   neck =
    t < 0.8
     ? 1.12 - 0.72 * smooth(0, 0.42, t) + 0.14 * smooth(0.5, 0.8, t)
     : lerp(0.54, cap * 0.88, smooth(0.8, 0.86, t)) * sqrt(max(0, 1 - smooth(0.9, 1, t) * 0.93)),
   ox = (fbm(seed, t * 2.2, 2) - 0.5) * r * 0.95 * smooth(0, 0.3, t),
   oz = (fbm(t * 2 + 4, seed + 9, 2) - 0.5) * r * 0.95 * smooth(0, 0.3, t);
  for (let i = 0; i <= NA; i++) {
   const a = ((i % NA) / NA) * PI * 2,
    c = cos(a),
    s = sin(a),
    y = t * H,
    w = fbm(c * 1.5 + seed, s * 1.5 + y * 0.35, 3) - 0.5,
    k = fbm(c * 4 + seed * 2, s * 4 + y * 1.1, 2) - 0.5,
    cr = smooth(0.09, 0.0, abs(fbm(c * 2.6 + seed * 3, s * 2.6 + y * 0.12, 2) - 0.5)),
    q = r * (neck * (1 + w * 0.62 + k * 0.24 - cr * 0.17) + led * 0.42);
   P.push(ox + c * q, -0.6 + y + (t > 0.9 ? w * 0.3 : k * 0.1), oz + s * q);
  }
 }
 for (let j = 0; j < NY; j++)
  for (let i = 0; i < NA; i++) {
   const a = j * (NA + 1) + i,
    b = a + NA + 1;
   I.push(a, b, a + 1, b, b + 1, a + 1);
  }
 const top = P.length / 3;
 P.push(0, 0, 0);
 for (let k = 0; k < 3; k++) {
  let v = 0;
  for (let i = 0; i < NA; i++) v += P[(NY * (NA + 1) + i) * 3 + k];
  P[top * 3 + k] = v / NA + (k === 1 ? 0.04 : 0);
 }
 for (let i = 0; i < NA; i++) I.push(NY * (NA + 1) + i, top, NY * (NA + 1) + i + 1);
 let g = new V.BufferGeometry();
 g.setAttribute('position', new V.Float32BufferAttribute(P, 3));
 g.setIndex(I);
 g = mergeVertices(g, 1e-3);
 g.computeVertexNormals();
 return paintG(g, (o, X_, Y, Z, ny) => {
  const t = (Y + 0.6) / H,
   b = band(t + (fbm(X_ * 0.8, Z * 0.8 + seed, 2) - 0.5) * 0.03);
  o.copy(cs[b[3]]).multiplyScalar(0.5 + 0.4 * fbm(Y * 3.5, X_ * 0.3 + seed, 2) + 0.22 * ny + 0.12 * (b[2] - 0.5));
 });
}
function plants() {
 const G1 = ['#141c11', '#2b3f1f', '#4a6330'],
  G2 = ['#181f14', '#3a4722', '#66703a'],
  SN = ['#26343a', '#a9b8c4', '#f6f9fc'];
 const pines = [
  [13, 8, 3.1, 2.6, 1.1, 0.4],
  [16, 9, 3.4, 4.2, 1.9, 2.1],
  [9, 6, 2.7, 1.5, 0.8, 4]
 ].map(([h, n, r, y, b, ph]) => ({
  tr: trunkG(h, 0.36 + h * 0.022, b, ph, 4, {b0: 0.16, bl: 1.6}),
  g: skirts(h, n, r, y, ph > 3 ? G2 : G1, b, ph),
  lt: tube(
   (t, q) => q.set(sin(t * 3.4 + ph) * b * t, h * 0.6 * t - 0.3 - 0.8 * Math.exp(-t * 45), 0),
   t => (0.36 + h * 0.022) * (1.5 - t),
   5,
   2,
   0.1
  ),
  lg: skirts(h, max(4, n - 3), r * 1.1, y, ph > 3 ? G2 : G1, 0, ph, 0.55, 6),
  ls: skirts(h, max(4, n - 3), r * 1.15, y, SN, 0, ph, 0.85, 6),
  FL: [],
  FS: [],
  f: (fringe(h, n, r, y, b, ph), boughs(h, n + 5, r, y, b, ph, 0)),
  s: skirts(h, n, r * 1.08, y, SN, b, ph, 0.85),
  sf: (fringe(h, n, r * 0.98, y - 0.1, b, ph, 5), boughs(h, n + 4, r * 1.02, y - 0.1, b, ph, 1)),
  L: [],
  S: []
 }));
 // far away: a third of the branches, each one wider, round a dark thin middle
 [
  [13, 8, 3.1, 2.6, 0.4],
  [16, 9, 3.4, 4.2, 2.1],
  [9, 6, 2.7, 1.5, 4]
 ].forEach(([h, n, r, y, ph], i) => {
  const p = pines[i];
  p.mf = boughs(h, n + 2, r, y, 0, ph, 0, 1);
  p.ms = boughs(h, n + 2, r * 1.02, y - 0.1, 0, ph, 1, 1);
  const c = p.lg.clone(),
   k = c.attributes.color;
  c.scale(0.42, 0.99, 0.42);
  for (let j = 0; j < k.array.length; j++) k.array[j] *= 0.38;
  p.lc = c;
 });
 const gnarl = [
   [7.5, 0.62, 1.9, 1],
   [5.6, 0.5, 1.5, 3.6]
  ].map(([h, r, b, ph]) => ({tr: trunkG(h, r, b, ph, 8, {b0: 0.3, bl: 3.6, rings: 10}), L: []})),
  dead = trunkG(3.8, 0.17, 0.7, 2, 6, {b0: 0.3, bl: 1.7, rings: 6});
 const rock = projUV(lump(9, 1.7, 0.72)),
  hd = [hoodoo(3, 6, 2.4, 1.02), hoodoo(17, 5, 3.4, 0.9), hoodoo(41, 7, 1.9, 1.25)].map(g => ({g: projUV(g), L: []}));
 const bush = paintG(lump(5, 2.6, 0.75, 1, 0.9), (o, x, y, z, ny) =>
   o.set('#222d16').lerp(new V.Color('#48542a'), clamp(0.35 + 0.5 * ny + 0.25 * fbm(x * 5, z * 5, 2), 0, 1))
  ),
  drift = paintG(
   (() => {
    const g = lump(21, 1.2, 0.3, 4, 0.32);
    g.scale(1.6, 1, 1);
    return g;
   })(),
   (o, x, y, z, ny) => o.set('#8fa3b5').lerp(new V.Color('#eef3f7'), clamp(0.2 + ny, 0, 1))
  );
 // a saguaro: ribbed trunk and arms that go out, then up; pale spines on the ridges, dark between them
 const cactus = (() => {
  const sides = 32,
   ribs = 8,
   L = [],
   rib = (P_, rad, seg) => {
    const pos = [],
     nor = [],
     col = [],
     uv = [],
     ix = [],
     T = new V.Vector3(),
     A = new V.Vector3(),
     B = new V.Vector3(),
     C0 = new V.Vector3(),
     C1 = new V.Vector3(),
     q = new V.Color();
    for (let i = 0; i <= seg; i++) {
     const t = i / seg;
     P_(max(0, t - 0.02), C0);
     P_(min(1, t + 0.02), C1);
     T.subVectors(C1, C0).normalize();
     A.set(0, 0, 1).addScaledVector(T, -T.z).normalize();
     B.crossVectors(T, A);
     P_(t, C0);
     const r = rad(t);
     for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * PI * 2,
       w = 0.5 + 0.5 * cos(a * ribs),
       k = r * (0.8 + 0.2 * Math.sqrt(w));
      C1.copy(A).multiplyScalar(cos(a)).addScaledVector(B, sin(a));
      pos.push(C0.x + C1.x * k, C0.y + C1.y * k, C0.z + C1.z * k);
      const s = -sin(a * ribs) * 0.9 * (w < 0.02 ? 0 : 1);
      nor.push(
       ...C1.addScaledVector(A, sin(a) * s)
        .addScaledVector(B, -cos(a) * s)
        .normalize()
        .toArray()
      );
      uv.push(j / sides, t);
      q.set('#222d1b')
       .lerp(new V.Color('#5a6540'), w ** 2)
       .multiplyScalar((0.55 + 0.45 * min(1, t * 6)) * (w > 0.93 && i % 2 ? 1.5 : 1));
      col.push(q.r, q.g, q.b);
     }
    }
    for (let i = 0; i < seg; i++)
     for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j,
       b = a + sides + 1;
      ix.push(a, a + 1, b, a + 1, b + 1, b);
     }
    const g = new V.BufferGeometry();
    g.setAttribute('position', new V.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new V.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new V.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new V.Float32BufferAttribute(col, 3));
    g.setIndex(ix);
    return g;
   },
   dome = (r, l) => t => r * Math.sqrt(max(0.0004, 1 - max(0, (t * l - (l - r * 1.3)) / (r * 1.3)) ** 2));
  L.push(rib((t, o) => o.set(sin(t * 2) * 0.12, 3.5 * t - 0.2, 0), dome(0.27, 3.5), 26));
  for (const [a, y, l] of [
   [0.4, 1.15, 1.35],
   [2.5, 1.6, 1.0]
  ]) {
   const w = 0.62,
    R1 = 0.17;
   L.push(
    rib(
     (t, o) => {
      const u = t * (w + l),
       q = min(1, u / w),
       e = (q * PI) / 2;
      return o.set(cos(a) * sin(e) * w, y + (u < w ? (1 - cos(e)) * 0.32 : 0.32 + u - w), sin(a) * sin(e) * w);
     },
     dome(R1, w + l),
     20
    )
   );
  }
  return mergeGeometries(L);
 })();
 const fern = (() => {
  const L = [];
  for (let i = 0; i < 7; i++) {
   const l = 0.95 + R() * 0.4,
    c = new V.PlaneGeometry(l, l * 0.46, 3, 1);
   c.rotateX(-PI / 2);
   c.translate(l / 2, 0, 0);
   const p = c.attributes.position;
   for (let j = 0; j < p.count; j++) {
    const x = p.getX(j) / l;
    p.setY(j, 0.75 * l * sin(x * 2.1) * 0.8);
   }
   c.rotateY(i * 0.9 + R() * 0.4);
   L.push(c);
  }
  return cards(L);
 })();
 const fern2 = (() => {
  const L = [];
  for (let i = 0; i < 9; i++) {
   const l = 0.8 + bR() * 0.5,
    c = strip(l, l * 0.42, 1.15 - 0.25 * bR(), 0.95 + 0.2 * bR(), 4);
   c.rotateY(i * 0.7 + bR() * 0.5);
   const q = c.attributes.position,
    C = new Float32Array(q.count * 3),
    N = c.attributes.normal;
   for (let j = 0; j < q.count; j++) {
    const e = min(1, hypot(q.getX(j), q.getZ(j)) / l),
     g = 0.35 + 0.75 * e;
    C.set([g, g, g], j * 3);
    N.setXYZ(j, q.getX(j) * 0.6, 0.8, q.getZ(j) * 0.6);
   }
   c.setAttribute('color', new V.BufferAttribute(C, 3));
   L.push(c);
  }
  const g = mergeGeometries(L);
  g.normalizeNormals();
  return g;
 })();
 // a clump of real blades: each one its own bent, tapering strip
 const clump = (n, h, sp, lo, hi, tip) => {
  const P = [],
   N = [],
   C = [],
   I = [],
   a0 = new V.Color(lo),
   a1 = new V.Color(hi),
   a2 = new V.Color(tip),
   q = new V.Color();
  for (let i = 0; i < n; i++) {
   const a = bR() * 6.283,
    r = sp * Math.sqrt(bR()),
    l = h * (0.5 + 0.65 * bR()),
    ln = (0.18 + 0.75 * bR()) * l * 0.75,
    w = 0.011 + 0.011 * bR(),
    f = a + (bR() - 0.5) * 1.6,
    sx = -sin(f),
    sz = cos(f),
    bx = cos(a) * r,
    bz = sin(a) * r,
    br = 0.7 + 0.5 * bR(),
    v0 = P.length / 3;
   for (let k = 0; k <= 3; k++) {
    const t = k / 3,
     x = bx + cos(f) * ln * t * t,
     z = bz + sin(f) * ln * t * t,
     y = l * t * (1 - (0.22 * t * ln) / l) - 0.03,
     ww = w * (1 - t * 0.92);
    q.copy(a0)
     .lerp(t < 0.6 ? a1 : a2, t < 0.6 ? t / 0.6 : 1)
     .multiplyScalar(br);
    for (const s of [-1, 1]) {
     P.push(x + sx * ww * s, y, z + sz * ww * s);
     N.push(cos(a) * 0.45, 0.85, sin(a) * 0.45);
     C.push(q.r, q.g, q.b);
    }
    if (k) I.push(v0 + k * 2 - 2, v0 + k * 2 - 1, v0 + k * 2, v0 + k * 2 - 1, v0 + k * 2 + 1, v0 + k * 2);
   }
  }
  const g = new V.BufferGeometry();
  g.setAttribute('position', new V.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new V.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new V.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  g.normalizeNormals();
  return g;
 };
 const gDry = clump(38, 0.62, 0.2, '#4a3a22', '#9a8552', '#c9b27c'),
  gGreen = clump(34, 0.6, 0.26, '#161d0e', '#4a5a2a', '#7d8648'),
  gFrost = clump(26, 0.5, 0.2, '#4b4636', '#8d8a78', '#dfe6ec');
 const tuft = [];
 for (let i = 0; i < 4; i++) tuft.push(new V.PlaneGeometry(0.9, 0.62).translate(0, 0.28, 0).rotateY(i * 0.8));
 const grass = cards(tuft);
 const D = [],
  K = [],
  GR = [],
  GD = [],
  GS = [],
  BU = [],
  FE = [],
  DR = [],
  CA = [],
  grid = new Map(),
  free = (x, s, r) => {
   const a = floor(x / 3),
    b = floor(s / 3);
   for (let i = -1; i < 2; i++)
    for (let j = -1; j < 2; j++) for (const e of grid.get((a + i) * 9999 + b + j) || []) if (hypot(e[0] - x, e[1] - s) < r) return false;
   const k = a * 9999 + b;
   (grid.get(k) || grid.set(k, []).get(k)).push([x, s]);
   return true;
  },
  rx = (s, w) => roadX(s) + (R() - 0.5) * w;
 for (let i = 0; i < 3300; i++) {
  const s = 322 + R() * 668,
   x = rx(s, R() < 0.5 ? 84 : 142),
   d = abs(x - roadX(s));
  if (!clear(x, s, 7.4) || (s > 700 && R() < 0.5) || (s < 350 && R() < 0.5) || (d > 60 && R() < 0.6) || !free(x, s, d < 30 ? 2.5 : 2.1)) continue;
  const o = {x, s, k: 0.75 + R() * 0.6, ky: 0.9 + R() * 0.3, r: R() * 6.3, d: 0.15, rx: (R() - 0.5) * 0.12, rz: (R() - 0.5) * 0.12},
   sn = s + R() * 50 > 690;
  if (!sn && R() < 0.2) {
   const g = gnarl[(R() * 2) | 0];
   o.k *= 0.95;
   g.L.push(o);
   circ(x, -s, 0.55 * o.k);
  } else {
   const p = pines[(R() * 3) | 0];
   (d > 30 && hypot(x - CAB.x, s - CAB.s) > 34 ? (sn ? p.FS : p.FL) : sn ? p.S : p.L).push(o);
   circ(x, -s, 0.42 * o.k);
  }
 }
 for (let i = 0; i < 220; i++) {
  const s = START - 20 + R() * 1120,
   x = rx(s, 100);
  if (clear(x, s, 7) && (s < 330 || s > 650) && free(x, s, 2)) {
   const o = {x, s, k: 0.7 + R() * 0.7, r: R() * 6};
   D.push(o);
   o.c = circ(x, -s, 0.2, {tall: false, brk: {kind: 'tree', hp: 1, o, truck: true}});
  }
 }
 for (let i = 0; i < 150; i++) {
  const s = START - 30 + R() * 730,
   x = rx(s, 130),
   d = abs(x - roadX(s));
  if (s > 330 || d < 17 || !clear(x, s, 17) || !free(x, s, 3) || abs(s + 46) < 14) continue;
  const h = hd[(R() * 3) | 0],
   o = {x, s, k: 0.6 + R() * R() * (d > 34 ? 2.4 : 1.1), ky: 0.8 + R() * 0.6, r: R() * 6, d: 0.4};
  h.L.push(o);
  circ(x, -s, 2.1 * o.k);
 }
 for (let i = 0; i < 70; i++) {
  const s = START - 20 + R() * 720,
   x = rx(s, 90);
  if (s < 325 && clear(x, s, 8) && free(x, s, 3)) {
   const o = {x, s, k: 0.6 + R() * 0.7, r: R() * 6};
   CA.push(o);
   circ(x, -s, 0.36 * o.k, {tall: false});
  }
 }
 for (let i = 0; i < 620; i++) {
  const s = START - 40 + R() * 1430,
   x = rx(s, 150);
  if (!clear(x, s, 6.6)) continue;
  const k = 0.2 + R() * R() * 2;
  K.push({x, s, k, r: R() * 6, d: k * 0.25, rx: R()});
  if (k > 0.7) circ(x, -s, k * 0.75, {tall: k > 1.7});
 }
 for (let i = 0; i < 9500; i++) {
  const s = START - 30 + R() * 1430,
   x = rx(s, R() < 0.6 ? 44 : 110);
  if (!clear(x, s, 5.1)) continue;
  const o = {x, s, k: 0.55 + R() * 0.9, r: R() * 6},
   q = s + R() * 30;
  if (q < 345) {
   if (R() < 0.4) GD.push(o);
  } else if (q < 690) {
   if (R() < 0.32) {
    o.k *= 1.15;
    FE.push(o);
   } else if (R() < 0.2 && clear(x, s, 6.6)) {
    o.k = 0.4 + R() * 0.75;
    o.d = 0.1;
    BU.push(o);
   } else GR.push(o);
  } else if (R() < 0.2) GS.push(o);
 }
 for (const L of [D, K, GR, GD, GS, BU, FE, DR, CA, ...hd.map(h => h.L)]) mow(L);
 for (const [k, a] of BK)
  if (k >= cell(430))
   BK.set(
    k,
    a.filter(c => !(c.z > 437 && abs(c.x) < 30))
   );
 for (const [k, a] of BK)
  if (k <= cell(-HWY[0]) && k >= cell(-HWY[3]))
   BK.set(
    k,
    a.filter(c => c.box || wild({x: c.x, s: -c.z}))
   );
 for (let i = 0; i < 520; i++) {
  const s = 690 + R() * 310,
   x = rx(s, R() < 0.5 ? 30 : 100);
  if (clear(x, s, 7.6)) DR.push({x, s, k: 0.8 + R() * R() * 2.6, r: roadYaw(s) + PI / 2 + (R() - 0.5) * 1.2, d: 0.16, lie: 1});
 }
 const nt = needleTex(),
  core = near_(solid({map: nt, roughness: 0.9})),
  // the same needles under a cover of snow
  frost = near_(
   solid({
    map: (() => {
     const c = document.createElement('canvas');
     c.width = c.height = 256;
     const x = c.getContext('2d');
     x.drawImage(nt.image, 0, 0);
     x.fillStyle = 'rgba(244,248,252,.68)';
     x.fillRect(0, 0, 256, 256);
     const t = new V.CanvasTexture(c);
     t.wrapS = t.wrapT = V.RepeatWrapping;
     t.colorSpace = V.SRGBColorSpace;
     t.anisotropy = 4;
     return t;
    })(),
    roughness: 0.85
   })
  ),
  rough = solid({flatShading: true}),
  stone = solid({map: X.conc.map, normalMap: X.conc.normalMap, flatShading: true}),
  soft = solid();
 const shade = new V.MeshBasicMaterial({colorWrite: false, depthWrite: false}),
  bare = g => {
   g = g.toNonIndexed();
   for (const k in g.attributes) if (k !== 'position') g.deleteAttribute(k);
   return g;
  };
 // the hills behind: a dark belt of simple firs, never close enough to touch
 {
  let e = 771;
  const Q = () => (e = (e * 16807) % 2147483647) / 2147483647;
  for (let v = 0; v < 3; v++) {
   const P = [],
    C = [],
    I = [],
    n = 9,
    T = 6;
   for (let t = 0; t < T; t++) {
    const y0 = 1.1 + t * 1.55,
     h = 2.7 - t * 0.17,
     r = (2.3 - t * 0.335) * (1 + 0.12 * (Q() - 0.5)),
     b = P.length / 3,
     g = 0.62 + t * 0.09,
     ox = (Q() - 0.5) * 0.25,
     oz = (Q() - 0.5) * 0.25;
    P.push(ox, y0 + h, oz);
    C.push(0.03 * g, 0.052 * g, 0.03 * g);
    for (let i = 0; i < n; i++) {
     const u = ((i + Q() * 0.5) / n) * PI * 2 + t,
      k = r * (i % 2 ? 0.62 : 1.05) * (0.85 + Q() * 0.3);
     P.push(ox + cos(u) * k, y0 - (i % 2 ? 0 : 0.45) + Q() * 0.2, oz + sin(u) * k);
     C.push(0.036 * g, 0.066 * g, 0.034 * g);
    }
    for (let i = 0; i < n; i++) I.push(b, b + 1 + ((i + 1) % n), b + 1 + i);
   }
   const q = new V.BufferGeometry();
   q.setAttribute('position', new V.Float32BufferAttribute(P, 3));
   q.setAttribute('color', new V.Float32BufferAttribute(C, 3));
   q.setIndex(I);
   const gg = q.toNonIndexed();
   gg.computeVertexNormals();
   const L = [],
    W = [];
   for (let i = 0; i < 620; i++) {
    const s = 318 + Q() * 672,
     x = roadX(s) + (Q() < 0.5 ? -1 : 1) * (68 + Q() * 56);
    if (
     (Q() < 0.3 && s > 700) ||
     (hypot(x - CAB.x, s - CAB.s) < 62 && abs(x - roadX(s)) < 112) ||
     PADS.some(p => max(abs(x - p.x) - p.rx, abs(s - p.s) - p.rs) < 34)
    )
     continue;
    const o = {x, s, k: 0.8 + Q() * 0.75, ky: 0.95 + Q() * 0.4, r: Q() * 6.3, d: 0.5, rx: (Q() - 0.5) * 0.08, rz: (Q() - 0.5) * 0.08};
    (s + Q() * 50 > 690 ? W : L).push(o);
   }
   const m = new V.MeshStandardMaterial({vertexColors: true, roughness: 1, side: V.DoubleSide}),
    mw = new V.MeshStandardMaterial({vertexColors: true, roughness: 1, side: V.DoubleSide, color: '#fff'});
   mw.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace(
     '#include <color_fragment>',
     '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.47,.53),.62);'
    );
   };
   inst(gg, m, L, false);
   inst(gg, mw, W, false);
  }
 }
 const FN = 26,
  FM = 40; // trees far from the road: simple shapes, until somebody walks up to them
 for (const p of pines) {
  inst(p.tr, M.bark, [...p.L, ...p.S], false);
  inst(mergeGeometries([bare(p.lt), bare(p.lg)]), shade, [...p.L, ...p.S]);
  {
   const c = p.g.clone(),
    k = c.attributes.color;
   c.scale(0.13, 0.97, 0.13);
   for (let i = 0; i < k.array.length; i++) k.array[i] *= 0.4;
   inst(c, core, [...p.L, ...p.S], false);
  }
  inst(p.lt, M.bark, [...p.FL, ...p.FS], false);
  inst(p.lc, core, [...p.FL, ...p.FS], false, 999, -FN);
  inst(p.mf, leafMat.fir, p.FL, false, 999, -FN);
  inst(p.ms, leafMat.firS, p.FS, false, 999, -FN);
  inst(p.f, leafMat.fir, p.FL, false, FN, FN);
  inst(p.sf, leafMat.firS, p.FS, false, FN, FN);
  inst(p.f, leafMat.fir, p.L, false, FM, FM);
  inst(p.sf, leafMat.firS, p.S, false, FM, FM);
  inst(p.mf, leafMat.fir, p.L, false, 999, -FM);
  inst(p.ms, leafMat.firS, p.S, false, 999, -FM);
 }
 for (const g of gnarl) inst(g.tr, M.bark, g.L);
 for (const h of hd) inst(h.g, stone, h.L);
 [0, 1, 2].forEach(i =>
  inst(
   snag(i),
   M.bark,
   D.filter((o, j) => j % 3 === i)
  )
 );
 inst(rock, M.rock, K);
 inst(cactus, soft, CA);
 inst(bush, rough, BU, false, 55, -24, 25);
 inst(fern2, leafMat.fern, FE, false, 42, -22, 25);
 inst(
  (g => {
   const p = g.attributes.position,
    u = g.attributes.uv;
   for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i), p.getZ(i));
   return g;
  })(projUV(drift)),
  M.snow,
  DR,
  false
 );
 inst(gGreen, leafMat.blade, GR, false, 40);
 inst(gDry, leafMat.blade, GD, false, 46);
 inst(gFrost, leafMat.blade, GS, false, 42);
 strew(CA, BU, FE, clear);
}
// ---- small things on the ground, only drawn round people on foot ----
function strew(CA, BU, FE, clear) {
 const mk = () => {
  const P = [],
   N = [],
   C = [],
   I = [],
   q = new V.Color();
  return {
   v(x, y, z, n, c, k = 1) {
    q.set(c).multiplyScalar(k);
    P.push(x, y, z);
    N.push(...n);
    C.push(q.r, q.g, q.b);
    return P.length / 3 - 1;
   },
   t(...a) {
    I.push(...a);
   },
   // a thin leaf: root, two shoulders, tip
   leaf(x, y, z, dx, dy, dz, w, n, c0, c1) {
    const l = hypot(dx, dz) || 0.001,
     sx = (-dz / l) * w,
     sz = (dx / l) * w,
     a = this.v(x, y, z, n, c0),
     b = this.v(x + dx * 0.45 + sx, y + dy * 0.5, z + dz * 0.45 + sz, n, c1),
     c = this.v(x + dx * 0.45 - sx, y + dy * 0.5, z + dz * 0.45 - sz, n, c1),
     d = this.v(x + dx, y + dy, z + dz, n, c1, 1.15);
    this.t(a, b, c, b, d, c);
   },
   // a tapering spike or twig with three sides
   spike(x, y, z, dx, dy, dz, r, c0, c1, e = 0.08) {
    const A = new V.Vector3(dx, dy, dz).normalize(),
     B = new V.Vector3(abs(A.y) > 0.8 ? 1 : 0, abs(A.y) > 0.8 ? 0 : 1, 0).cross(A).normalize(),
     D = B.clone().cross(A),
     id = [];
    for (const [q, k, c] of [
     [0, 1, c0],
     [1, e, c1]
    ])
     for (let j = 0; j < 3; j++) {
      const a = j * 2.094,
       ux = B.x * cos(a) + D.x * sin(a),
       uy = B.y * cos(a) + D.y * sin(a),
       uz = B.z * cos(a) + D.z * sin(a);
      id.push(this.v(x + dx * q + ux * r * k, y + dy * q + uy * r * k, z + dz * q + uz * r * k, [ux, uy, uz], c));
     }
    for (let j = 0; j < 3; j++) {
     const k = (j + 1) % 3;
     this.t(id[j], id[k], id[j + 3], id[k], id[k + 3], id[j + 3]);
    }
   },
   done() {
    const g = new V.BufferGeometry();
    g.setAttribute('position', new V.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new V.Float32BufferAttribute(N, 3));
    g.setAttribute('color', new V.Float32BufferAttribute(C, 3));
    g.setAttribute('uv', new V.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2));
    g.setIndex(I);
    g.normalizeNormals();
    return g;
   }
  };
 };
 const u = (a, b) => a + (b - a) * bR(),
  pick = a => a[(bR() * a.length) | 0],
  NEAR = 19;
 // needles of the cactus: a star of them on every ridge
 {
  const m = mk(),
   row = (x, y, z, r, hor) => {
    for (let j = 0; j < 8; j++) {
     const a = (j / 8) * 6.283;
     for (let i = 0; i < 3; i++) {
      const b = a + u(-0.75, 0.75),
       l = u(0.05, 0.095);
      if (hor) {
       const c = cos(a),
        s = sin(a);
       m.spike(
        x - hor[1] * c * r,
        y + s * r,
        z + hor[0] * c * r,
        -hor[1] * cos(b) * l,
        sin(b) * l + u(-0.02, 0.03),
        hor[0] * cos(b) * l,
        0.0032,
        '#d8c99a',
        '#6a4a2a'
       );
      } else m.spike(x + cos(a) * r, y, z + sin(a) * r, cos(b) * l, u(-0.035, 0.055), sin(b) * l, 0.0032, '#d8c99a', '#6a4a2a');
     }
    }
   };
  for (let i = 1; i < 24; i++) {
   const t = i / 24;
   row(sin(t * 2) * 0.12, 3.5 * t - 0.2, 0, 0.268 * (t > 0.9 ? 0.72 : 1));
  }
  for (const [a, y, l] of [
   [0.4, 1.15, 1.35],
   [2.5, 1.6, 1]
  ])
   for (let i = 1; i < 9; i++) row(cos(a) * 0.62, y + 0.32 + (i / 9) * l, sin(a) * 0.62, 0.168);
  inst(m.done(), soft_, CA, false, NEAR, NEAR);
 }
 // stones: a handful of real ones, half in the ground
 const stones = (cols, n, sp, sz) => {
  const L = [];
  for (let i = 0; i < n; i++) {
   const g = lump((bR() * 999) | 0, 1.8, 0.68, 1, 0.7),
    r = sz * (0.35 + bR() * bR() * 1.9),
    a = bR() * 6.283,
    d = sp * Math.sqrt(bR());
   g.scale(r * u(0.8, 1.3), r, r);
   g.rotateY(bR() * 6);
   g.translate(cos(a) * d, r * 0.18, sin(a) * d);
   const c = new V.Color(pick(cols)).multiplyScalar(u(0.75, 1.15)),
    p = g.attributes.position,
    C = new Float32Array(p.count * 3);
   for (let k = 0; k < p.count; k++) {
    const s = clamp(0.45 + (p.getY(k) / r) * 0.6, 0.3, 1);
    C.set([c.r * s, c.g * s, c.b * s], k * 3);
   }
   g.setAttribute('color', new V.BufferAttribute(C, 3));
   for (const k in g.attributes) if (!['position', 'normal', 'color', 'uv'].includes(k)) g.deleteAttribute(k);
   L.push(g);
  }
  return projUV(mergeGeometries(L));
 };
 const sSand = [stones(['#7d6850', '#8d785e', '#64503c', '#9a8468'], 10, 1, 0.032), stones(['#75543f', '#6f5a48', '#8f7a62'], 5, 0.9, 0.062)],
  sGrey = [stones(['#6f6c66', '#5a5a58', '#7d766a'], 10, 1, 0.05)];
 // sage: grey-green, woody at the bottom
 const sage = (() => {
  const m = mk();
  for (let i = 0; i < 44; i++) {
   const a = bR() * 6.283,
    o = u(0.1, 1.35),
    l = u(0.22, 0.5),
    dx = cos(a) * sin(o) * l,
    dz = sin(a) * sin(o) * l,
    dy = cos(o) * l * 1.05 + 0.05;
   m.spike(0, -0.04, 0, dx, dy, dz, 0.011, '#4a3826', '#6a5a40', 0.35);
   for (let j = 0; j < 17; j++) {
    const t = u(0.35, 1.05),
     b = a + u(-1.9, 1.9),
     h = u(0.03, 0.06);
    m.leaf(
     dx * t,
     dy * t - 0.04,
     dz * t,
     cos(b) * h * 0.75,
     u(0.02, 0.08),
     sin(b) * h * 0.75,
     0.0085,
     [cos(a) * 0.5, 0.8, sin(a) * 0.5],
     '#4f4e34',
     pick(['#7f7c58', '#8f8a66', '#6a6c48', '#776f4a'])
    );
   }
  }
  return m.done();
 })();
 // yucca: stiff swords
 const yucca = (() => {
  const m = mk();
  for (let i = 0; i < 46; i++) {
   const a = i * 2.4,
    o = 0.18 + 1.15 * (i / 46),
    l = u(0.55, 0.8),
    x = cos(a),
    z = sin(a),
    dx = x * sin(o) * l,
    dz = z * sin(o) * l;
   m.leaf(x * 0.05, 0.03, z * 0.05, dx, cos(o) * l, dz, 0.022, [x * 0.5, 0.8, z * 0.5], '#39422a', pick(['#6f7a48', '#7f8650', '#8a8450']));
  }
  return m.done();
 })();
 // what falls from trees: sticks, brown leaves, cones
 const litter = (() => {
  const m = mk();
  for (let i = 0; i < 7; i++) {
   const a = bR() * 6.283,
    d = u(0, 0.8),
    b = bR() * 6.283,
    l = u(0.2, 0.6),
    x = cos(a) * d,
    z = sin(a) * d,
    dx = cos(b) * l,
    dz = sin(b) * l;
   m.spike(x, 0.02, z, dx, u(0, 0.03), dz, u(0.006, 0.013), '#4a3a2a', '#5d4a36', 0.5);
   if (bR() < 0.6) m.spike(x + dx * 0.5, 0.03, z + dz * 0.5, cos(b + 0.8) * l * 0.4, 0.04, sin(b + 0.8) * l * 0.4, 0.005, '#4a3a2a', '#5d4a36', 0.4);
  }
  for (let i = 0; i < 46; i++) {
   const a = bR() * 6.283,
    d = 0.95 * Math.sqrt(bR()),
    b = bR() * 6.283,
    l = u(0.05, 0.09),
    c = pick(['#6a4a26', '#7a5a2c', '#58402a', '#8a6a34', '#4e4a2a']);
   m.leaf(cos(a) * d, u(0.008, 0.02), sin(a) * d, cos(b) * l, u(-0.004, 0.014), sin(b) * l, u(0.014, 0.026), [0, 1, 0], c, c);
  }
  for (let i = 0; i < 4; i++) {
   const a = bR() * 6.283,
    d = u(0.2, 0.9),
    x = cos(a) * d,
    z = sin(a) * d;
   for (let k = 0; k < 10; k++) {
    const b = k * 2.4,
     t = k / 10;
    m.leaf(x + t * 0.07, 0.028, z, cos(b) * 0.02 + 0.02, sin(b) * 0.022, sin(b * 1.3) * 0.026, 0.011, [cos(b), 0.6, sin(b)], '#3a281a', '#6a4c30');
   }
  }
  return m.done();
 })();
 // a fern: arching ribs with leaflets that get shorter to the tip
 const fernG = (() => {
  const m = mk();
  for (let i = 0; i < 11; i++) {
   const a = i * 2.4 + u(-0.3, 0.3),
    l = u(0.75, 1.15),
    up = u(0.75, 1.15),
    dr = u(0.75, 1),
    ca = cos(a),
    sa = sin(a),
    pt = t => [ca * l * t, l * (up * t - dr * t * t) * 0.95, sa * l * t],
    col = pick(['#4c6a2c', '#58762f', '#3f5c28']);
   let P = pt(0);
   for (let k = 1; k <= 16; k++) {
    const t = k / 16,
     Q = pt(t);
    if (k % 2 === 0 || k > 14) {
    }
    m.spike(P[0], P[1], P[2], Q[0] - P[0], Q[1] - P[1], Q[2] - P[2], 0.006 * (1.1 - t), '#4a4a22', '#5a5a2a', 0.9);
    if (k > 2) {
     const h = l * 0.24 * sin(min(1, t * 1.5 + 0.12) * 1.62) * (1.08 - t) * 1.5;
     for (const e of [-1, 1])
      m.leaf(Q[0], Q[1], Q[2], -sa * e * h + ca * h * 0.35, -h * 0.22, ca * e * h + sa * h * 0.35, l * 0.021, [ca * 0.3, 0.9, sa * 0.3], '#2c4019', col);
    }
    P = Q;
   }
  }
  return m.done();
 })();
 // mushrooms
 const shroom = (() => {
  const m = mk();
  for (let i = 0; i < 6; i++) {
   const a = bR() * 6.283,
    d = u(0.03, 0.22),
    x = cos(a) * d,
    z = sin(a) * d,
    h = u(0.05, 0.11),
    r = u(0.025, 0.05);
   m.spike(x, -0.01, z, 0, h + 0.01, 0, 0.009, '#b8a888', '#cabd9c', 0.8);
   const top = m.v(x, h + r * 0.55, z, [0, 1, 0], '#8a4a2c'),
    R0 = [],
    R1 = [];
   for (let j = 0; j < 9; j++) {
    const b = (j / 9) * 6.283;
    R0.push(m.v(x + cos(b) * r, h, z + sin(b) * r, [cos(b), 0.5, sin(b)], '#6d3a24'));
    R1.push(m.v(x + cos(b) * r * 0.6, h + r * 0.4, z + sin(b) * r * 0.6, [cos(b) * 0.5, 1, sin(b) * 0.5], '#9a5a34'));
   }
   const un = m.v(x, h + 0.004, z, [0, -1, 0], '#a89878');
   for (let j = 0; j < 9; j++) {
    const k = (j + 1) % 9;
    m.t(R0[j], R1[j], R0[k], R0[k], R1[j], R1[k], R1[j], top, R1[k], R0[j], R0[k], un);
   }
  }
  return m.done();
 })();
 // leaves all over a bush, so its edge is leaves and not a ball
 const leafy = (() => {
  const m = mk();
  for (let i = 0; i < 620; i++) {
   const y = u(-0.2, 1),
    e = Math.sqrt(max(0, 1 - y * y)),
    a = bR() * 6.283,
    r = u(0.62, 1.02),
    x = cos(a) * e * r,
    z = sin(a) * e * r,
    b = a + u(-1.2, 1.2),
    l = u(0.12, 0.22);
   m.leaf(
    x,
    y * 0.72 * r + 0.04,
    z,
    cos(b) * l,
    u(-0.08, 0.1),
    sin(b) * l,
    u(0.022, 0.04),
    [x, y + 0.35, z],
    r < 0.8 ? '#0f140a' : '#232d17',
    pick(r < 0.8 ? ['#222c14', '#1b2410'] : ['#4a5a2c', '#5d6a34', '#3b4a24', '#6a6f3a'])
   );
  }
  for (let i = 0; i < 9; i++) {
   const a = i * 2.4,
    o = u(0.2, 1.1);
   m.spike(0, -0.05, 0, cos(a) * sin(o) * 0.9, cos(o) * 0.75, sin(a) * sin(o) * 0.9, 0.02, '#2a2018', '#3a2e20', 0.3);
  }
  return m.done();
 })();
 // paper, broken glass and chips of brick in the streets
 const trash = (() => {
   const m = mk();
   for (let i = 0; i < 3; i++) {
    const x = u(-1, 1),
     z = u(-1, 1),
     a = bR() * 6.283,
     w = u(0.05, 0.085),
     h = w * 1.35,
     c = pick(['#b0a890', '#9d9278', '#8a8a86', '#a89a70']),
     V4 = [
      [-w, -h],
      [w, -h],
      [w, h],
      [-w, h]
     ].map(([p, q], k) => m.v(x + p * cos(a) - q * sin(a), 0.012 + (k === 2 ? u(0, 0.05) : 0), z + p * sin(a) + q * cos(a), [0, 1, 0], c));
    m.t(V4[0], V4[2], V4[1], V4[0], V4[3], V4[2]);
   }
   for (let i = 0; i < 22; i++) {
    const a = bR() * 6.283,
     l = u(0.02, 0.05);
    m.leaf(u(-1, 1), 0.012, u(-1, 1), cos(a) * l, 0.012, sin(a) * l, l * 0.5, [0, 1, 0], '#7d8c88', '#a8b8b2');
   }
   return m.done();
  })(),
  chips = stones(['#7a4a38', '#8a5a44', '#8a857a', '#6f6a62'], 12, 1, 0.036);
 const A = {a: [], b: [], g: [], s: [], y: [], l: [], m: [], t: [], c: []};
 for (let i = 0; i < 21000; i++) {
  const s = START - 30 + bR() * (CITY + 520 - START),
   near = bR() < 0.7,
   x = roadX(s) + (bR() - 0.5) * (near ? 36 : 80),
   d = abs(x - roadX(s)),
   o = {x, s, k: u(0.7, 1.35), r: bR() * 6.283, lie: 1},
   q = s + bR() * 24;
  if (s > CITY - 10) {
   if (d > 13 || bR() < 0.35) continue;
   o.k = u(0.8, 1.2);
   (bR() < 0.3 ? A.t : A.c).push(o);
   continue;
  }
  if (!clear(x, s, d < 8 ? 4.5 : 5)) continue;
  const w = bR();
  if (q < 345) {
   if (w < 0.4) A.a.push(o);
   else if (w < 0.47) A.b.push(o);
   else if (w < 0.55);
   else if (w < 0.61 && d > 7) {
    o.lie = 0;
    o.k = u(0.8, 1.9);
    A.s.push(o);
   } else if (w < 0.625 && d > 8) {
    o.lie = 0;
    A.y.push(o);
   }
  } else if (q < 690) {
   if (w < 0.55) A.l.push(o);
   else if (w < 0.575 && d > 7) A.m.push(o);
   else if (w < 0.75) A.g.push(o);
  } else if (w < 0.12) A.g.push(o);
 }
 for (const k in A) mow(A[k]);
 inst(fernG, leafMat.blade, FE, false, 22, 22, 25);
 inst(sSand[0], soft_, A.a, false, NEAR, NEAR, 20);
 inst(sSand[1], soft_, A.b, false, NEAR, NEAR, 20);
 inst(sGrey[0], soft_, A.g, false, NEAR, NEAR, 20);
 inst(sage, leafMat.blade, A.s, false, 48, 0, 25);
 inst(yucca, leafMat.blade, A.y, false, 55);
 inst(litter, flat_, A.l, false, NEAR, NEAR, 20);
 inst(shroom, flat_, A.m, false, NEAR, NEAR, 20);
 inst(leafy, leafMat.blade, BU, false, 24, 24, 25);
 inst(trash, flat_, A.t, false, NEAR, NEAR, 20);
 inst(chips, soft_, A.c, false, NEAR, NEAR, 20);
}
const soft_ = solid(),
 flat_ = solid({side: V.DoubleSide});
// ---- breakables ----
export const BRK = [],
 HK = {};
function brk(kind, x, z, o = {}) {
 const k = new Kit(),
  g = new V.Group(),
  r = o.r || 0,
  y = o.y ?? ground(x, z);
 g.position.set(x, y, z);
 g.rotation.y = r;
 let cr = 0.4,
  hp = 1,
  tall = false;
 if (kind === 'crate') {
  const a = 0.72;
  k.box(M.wood, 0, a / 2, 0, a - 0.06, a - 0.06, a - 0.06);
  for (const q of [-1, 1])
   for (const w of [-1, 1]) {
    k.box(M.plank, (q * a) / 2.1, a / 2, (w * a) / 2.1, 0.09, a, 0.09);
    k.box(M.plank, 0, a / 2 + (q * a) / 2.15, (w * a) / 2.05, a, 0.09, 0.05);
    k.box(M.plank, (w * a) / 2.05, a / 2 + (q * a) / 2.15, 0, 0.05, 0.09, a);
   }
  cr = 0.45;
 }
 if (kind === 'barrel' || kind === 'boom') {
  const m = kind === 'boom' ? M.red : M.rust;
  k.cyl(m, 0, 0.45, 0, 0.29, 0.29, 0.88, 0, 0, 0, 18);
  for (const h of [0.05, 0.33, 0.6, 0.88]) k.put(M.steel, new V.TorusGeometry(0.295, 0.015, 6, 20), 0, h, 0, PI / 2);
  cr = 0.34;
  hp = kind === 'boom' ? 1 : 2;
 }
 if (kind === 'fence') {
  for (const h of [0.35, 0.75, 1.1]) k.box(M.plank, 0, h, 0, 2.5, 0.13, 0.04, 0, 0, (R() - 0.5) * 0.06);
  k.box(M.bark, -1.2, 0.6, 0, 0.12, 1.3, 0.12);
  cr = 0.5;
 }
 if (kind === 'sign') {
  k.cyl(M.steel, 0, 1.1, 0, 0.075, 0.055, 2.3, 0, 0, 0.05);
  if (!o.art && !o.bare) k.box(o.mat || M.paint, 0, 2, 0.05, 1.1, 0.75, 0.04);
  k.cyl(M.steel, 0, 0.1, 0, 0.16, 0.08, 0.2);
  cr = 0.14;
 }
 if (kind === 'pane') {
  const h = o.h || 1.5,
   yc = o.yc ?? 1.65;
  o.ax ? k.box(M.glass, 0, yc, 0, o.w, h, 0.03) : k.box(M.glass, 0, yc, 0, 0.03, h, o.w || 2.2);
  hp = 1;
  cr = 0;
 }
 if (kind === 'fuel') {
  k.rb(M.rust, 0, 0.8, 0, 0.62, 1.6, 0.9, 0.05);
  k.box(M.dark, -0.32, 1.25, 0, 0.02, 0.35, 0.5);
  cr = 0.55;
  hp = 3;
  tall = true;
 }
 if (kind === 'bar') {
  const w = o.w;
  g.position.x -= (cos(r) * w) / 2;
  g.position.z += (sin(r) * w) / 2;
  k.cyl(M.bark, w / 2 - 0.3, 1, 0, 0.16, 0.11, w + 1.4, 0, 0, -PI / 2, 9);
  for (let i = 0; i < 4; i++) k.cyl(i % 2 ? M.yellow : M.red, w * (0.2 + i * 0.2), 1, 0, 0.18, 0.17, 0.42, 0, 0, -PI / 2, 10);
  for (const e of [0.18, 0.5, 0.82]) {
   k.box(M.plank, w * e, 0.72, 0.1, 0.16, 0.9, 0.06, 0, 0, 0.25 - e * 0.4);
   k.cyl(M.steel, w * e, 0.55, 0.2, 0.03, 0.005, 0.7, 1.2, 0, 0, 5);
  }
  k.rb(M.rust, -0.75, 0.95, 0, 0.6, 0.75, 0.55, 0.08);
  hp = 2;
 }
 const ms = k.done(g);
 if (o.art && HK.art) g.add(HK.art(o.art));
 root.add(g);
 small(g, -z);
 const b = {kind, x, z, y, g, hp, hp0: hp, truck: true, ...o};
 b.c =
  kind === 'bar'
   ? rect(x - o.w / 2, z - 0.22, x + o.w / 2, z + 0.22, {tall: false, brk: b})
   : kind === 'pane'
     ? o.ax
       ? rect(x - o.w / 2, z - 0.06, x + o.w / 2, z + 0.06, {tall: false, brk: b})
       : rect(x - 0.06, z - (o.w || 2.2) / 2, x + 0.06, z + (o.w || 2.2) / 2, {tall: false, brk: b})
     : circ(x, z, cr, {tall, brk: b});
 b.ms = ms;
 BRK.push(b);
 return b;
}
export {brk as addBreakable};
export function restore(s0) {
 for (const b of BRK) {
  if (-b.z < s0 - 30) continue;
  b.hp = b.hp0;
  b.c.off = false;
  b.g.visible = true;
 }
}
// ---- places ----
const LAMPS = [];
export {LAMPS};
export const lamp = (x, y, z, c, i, d, o = {}) => {
 const l = {x, y, z, c: new V.Color(c), i, d, on: true, ...o};
 LAMPS.push(l);
 return l;
};
export const FIRES = [];
const fire = (x, z, k, y = ground(x, z), o = {}) => FIRES.push({x, y, z, k, ...o});
export const SPAWN = [],
 ITEMS = [],
 HOT = [],
 ANCH = [];
// yellow warning plate: a car that slides
const diamond = () => {
 const c = document.createElement('canvas');
 c.width = c.height = 320;
 const x = c.getContext('2d');
 x.fillStyle = '#1b1713';
 x.fillRect(0, 0, 320, 320);
 x.fillStyle = '#b98a1c';
 x.fillRect(13, 13, 294, 294);
 x.fillStyle = '#1b1713';
 x.fillRect(24, 24, 272, 272);
 x.fillStyle = '#c4941f';
 x.fillRect(31, 31, 258, 258);
 x.translate(160, 160);
 x.rotate(PI / 4);
 x.fillStyle = '#1b1713';
 x.strokeStyle = '#1b1713';
 x.save();
 x.translate(0, -38);
 x.rotate(-0.16);
 x.fillRect(-46, -12, 92, 30);
 x.beginPath();
 x.moveTo(-32, -12);
 x.lineTo(-22, -38);
 x.lineTo(22, -38);
 x.lineTo(32, -12);
 x.fill();
 x.fillRect(-42, 16, 16, 16);
 x.fillRect(26, 16, 16, 16);
 x.fillStyle = '#c4941f';
 x.fillRect(-20, -32, 40, 15);
 x.fillRect(-38, -4, 14, 9);
 x.fillRect(24, -4, 14, 9);
 x.restore();
 x.lineWidth = 9;
 x.lineCap = 'round';
 for (const e of [-1, 1]) {
  x.beginPath();
  x.moveTo(e * 30 - 6, 4);
  x.bezierCurveTo(e * 30 + 22, 18, e * 30 - 26, 30, e * 30 + 4, 48);
  x.stroke();
 }
 x.font = '700 56px "Arial Narrow",Arial,sans-serif';
 x.textAlign = 'center';
 x.fillText('ICE', 0, 106);
 x.setTransform(1, 0, 0, 1, 0, 0);
 for (let i = 0; i < 420; i++) {
  x.fillStyle = `rgba(${bR() < 0.3 ? '120,52,20' : '24,17,10'},${bR() * 0.32})`;
  x.fillRect(bR() * 320, bR() * 320, bR() * 9, bR() * 4);
 }
 const q = new V.CanvasTexture(c);
 q.colorSpace = V.SRGBColorSpace;
 q.anisotropy = 4;
 return q;
};
export const signTex = (t, bg, fg, w = 256, h = 128, px = 70) => {
 const c = document.createElement('canvas');
 c.width = w;
 c.height = h;
 const x = c.getContext('2d');
 x.fillStyle = bg;
 x.fillRect(0, 0, w, h);
 x.fillStyle = fg;
 x.font = `700 ${px}px "Arial Narrow",Arial,sans-serif`;
 x.textAlign = 'center';
 t.split('\n').forEach((l, i, a) => x.fillText(l, w / 2, h / 2 + px * 0.36 + (i - (a.length - 1) / 2) * px));
 for (let i = 0; i < 700; i++) {
  x.fillStyle = `rgba(20,14,8,${R() * 0.35})`;
  x.fillRect(R() * w, R() * h, R() * 7, R() * 3);
 }
 const q = new V.CanvasTexture(c);
 q.colorSpace = V.SRGBColorSpace;
 return q;
};
const board = (x, y, z, w, h, ry, tex, glow) => {
 const m = new V.Mesh(new V.PlaneGeometry(w, h), glow ? new V.MeshBasicMaterial({map: tex}) : new V.MeshStandardMaterial({map: tex, roughness: 0.8}));
 m.position.set(x, y, z);
 m.rotation.y = ry;
 root.add(m);
 const b = new V.Mesh(new V.BoxGeometry(w + 0.1, h + 0.1, 0.12), M.steel);
 b.position.set(x - sin(ry) * 0.08, y, z - cos(ry) * 0.08);
 b.rotation.y = ry;
 b.castShadow = true;
 root.add(b);
 return m;
};
export const log = {};
function forest() {
 const k = new Kit(),
  X = CAB.x,
  Z = -CAB.s,
  Y = roadY(474) + 1.6,
  g = new V.Group();
 g.position.set(X, Y, Z);
 root.add(g);
 const wl = (a, b, c, d, o) => rect(X + a, Z + b, X + c, Z + d, o),
  w = 4,
  e = 3,
  h = 2.6;
 let e9 = 2963;
 const Q = () => (e9 = (e9 * 16807) % 2147483647) / 2147483647;
 // round logs with pale cut ends and clay between them; `gap` leaves room for a window
 const log1 = (x, y, z, len, ry) => {
  const r = 0.145 + Q() * 0.018,
   c = cos(ry),
   n = sin(ry);
  k.cyl(M.bark, x, y, z, r * (0.95 + Q() * 0.1), r, len, 0, ry, PI / 2, 11);
  for (const e of [-1, 1]) k.cyl(M.wood, x + e * (len / 2 + 0.002) * c, y, z - e * (len / 2 + 0.002) * n, r * 0.86, r * 0.86, 0.02, 0, ry, PI / 2, 11);
 };
 const logs = (x, z, len, ry, gap, n = 10) => {
  const c = cos(ry),
   q = sin(ry);
  for (let i = 0; i < n; i++) {
   const y = 0.14 + i * 0.262,
    l = len + (i % 2) * 0.24 - Q() * 0.12;
   if (gap && y > gap[1] - 0.05 && y < gap[2] + 0.05) {
    const a = -l / 2,
     b = gap[0] - 0.55,
     d = gap[0] + 0.55,
     f = l / 2;
    for (const [u, v] of [
     [a, b],
     [d, f]
    ])
     if (v - u > 0.1) log1(x + (c * (u + v)) / 2, y, z - (q * (u + v)) / 2, v - u, ry);
   } else log1(x, y, z, l, ry);
   if (i && !(gap && y > gap[1] && y < gap[2] + 0.2)) k.box(M.wall, x, y - 0.131, z, len - 0.5, 0.1, 0.13, 0, ry, 0);
  }
 };
 logs(0, -e, 8.6, 0, [0.7, 0.95, 1.8], 11);
 logs(0, e, 8.6, 0, [1.9, 0.95, 1.8], 11);
 logs(-w, 0, 6.6, PI / 2);
 logs(w, -2, 2.45, PI / 2);
 logs(w, 2, 2.45, PI / 2);
 k.cyl(M.bark, w, 2.5, 0, 0.16, 0.15, 6.7, PI / 2, 0, 0, 11);
 for (const q of [-1, 1]) k.rb(M.wood, w, 1.2, q * 0.79, 0.34, 2.35, 0.12, 0.02);
 k.box(M.floorw, 0, 0.02, 0, 8, 0.06, 6);
 wl(-w, -e - 0.15, w, -e + 0.15);
 wl(-w, e - 0.15, w, e + 0.15);
 wl(-w - 0.15, -e, -w + 0.15, e);
 wl(w - 0.15, -e, w + 0.15, -0.75);
 wl(w - 0.15, 0.75, w + 0.15, e);
 // windows: frame, cross, dirty glass, a torn curtain
 for (const [x, z] of [
  [0.7, -e],
  [1.9, e]
 ]) {
  const o = z < 0 ? 1 : -1;
  for (const q of [-1, 1]) {
   k.rb(M.wood, x + q * 0.53, 1.37, z, 0.09, 1, 0.34, 0.015);
   k.rb(M.wood, x, 1.37 + q * 0.47, z, 1.24, 0.08, 0.38, 0.015);
  }
  k.box(M.wood, x, 1.37, z, 0.04, 0.9, 0.05);
  k.box(M.wood, x, 1.37, z, 1, 0.04, 0.05);
  k.box(M.glass, x, 1.37, z, 1, 0.88, 0.02);
  k.cyl(M.steel, x, 1.93, z + o * 0.22, 0.012, 0.012, 1.5, 0, 0, PI / 2, 6);
  for (let i = 0; i < 7; i++) {
   const l = 0.95 - Q() * 0.4 * (i % 3 ? 1 : 0);
   k.box(M.canvas, x - 0.62 + i * 0.075, 1.92 - l / 2, z + o * (0.21 + 0.025 * (i % 2)), 0.08, l, 0.012, 0, (i % 2 ? 1 : -1) * 0.5, 0);
  }
  for (let i = 0; i < 3; i++) k.box(M.canvas, x + 0.5 + i * 0.07, 1.45, z + o * (0.21 + 0.025 * (i % 2)), 0.08, 0.92, 0.012, 0, (i % 2 ? 1 : -1) * 0.5, 0);
 }
 // roof: rafters, boards in courses with a few gone soft, a ridge log, gables that meet it
 const RY = 4.24,
  sl = 0.45;
 for (const q of [-1, 1]) {
  k.box(M.plank, 0, 3.35, q * 1.85, 9.4, 0.05, 4.25, q * sl);
  for (let i = 0; i < 6; i++) k.cyl(M.bark, -3.9 + i * 1.56, 3.24, q * 1.85, 0.07, 0.07, 4.1, q * sl + PI / 2, 0, 0, 8);
  for (let c = 0; c < 9; c++)
   for (let i = 0; i < 13; i++) {
    const d = 0.3 + c * 0.48 + (Q() - 0.5) * 0.05;
    if (Q() < 0.04) continue;
    k.box(
     Q() < 0.16 ? M.bark : M.plank,
     -4.35 + i * 0.725 + (Q() - 0.5) * 0.03,
     RY - d * sin(sl) + 0.1 + Q() * 0.02,
     q * d * cos(sl),
     0.7,
     0.035,
     0.6,
     q * (sl - 0.05 - Q() * 0.03),
     (Q() - 0.5) * 0.03,
     0
    );
   }
 }
 k.cyl(M.bark, 0, RY + 0.08, 0, 0.13, 0.13, 9.5, 0, 0, PI / 2, 10);
 for (const x of [-w, w])
  for (let i = 0; i < 8; i++) {
   const y = 2.72 + i * 0.2,
    hw = min(3.1, (RY - 0.04 - y) / 0.483);
   if (hw > 0.1) k.box(M.plank, x + (Q() - 0.5) * 0.02, y, 0, 0.09, 0.195, hw * 2);
  }
 for (const x of [-2, 0, 2]) k.cyl(M.bark, x, 2.74, 0, 0.1, 0.09, 6.2, PI / 2, 0, 0, 9);
 // porch: deck, posts, a little roof, steps, wood pile, stump with an axe
 k.box(M.floorw, w + 1, 0.06, 0, 1.7, 0.1, 4.6);
 k.box(M.plank, w + 2, -0.08, 0, 0.4, 0.1, 1.8);
 for (const q of [-1, 1]) {
  k.cyl(M.bark, w + 1.75, 1.2, q * 2.2, 0.075, 0.07, 2.4, 0, 0, 0, 9);
  circ(X + w + 1.75, Z + q * 2.2, 0.12, {tall: false});
 }
 k.box(M.plank, w + 0.95, 2.58, 0, 2.1, 0.05, 5, 0, 0, -0.13);
 for (let i = 0; i < 9; i++) k.box(M.plank, w + 0.95, 2.63, -2.3 + i * 0.575, 2.15, 0.03, 0.55, 0, 0, -0.13 + (Q() - 0.5) * 0.03);
 k.cyl(M.bark, w + 1.75, 2.42, 0, 0.07, 0.07, 5, PI / 2, 0, 0, 9);
 for (let r = 0; r < 4; r++)
  for (let i = 0; i < 6; i++) {
   const y = 0.2 + r * 0.19,
    z = 1.42 + i * 0.2 + (r % 2) * 0.1;
   if (z > 2.6) continue;
   k.cyl(M.bark, w + 0.62, y, z, 0.095, 0.09, 0.62 + Q() * 0.08, 0, Q() * 0.08, PI / 2, 8);
   k.cyl(M.wood, w + 0.96, y, z, 0.08, 0.08, 0.02, 0, 0, PI / 2, 8);
  }
 wl(w + 0.2, 1.25, w + 1, 2.75, {tall: false});
 k.cyl(M.bark, w + 3, 0.12, -2.6, 0.3, 0.27, 0.55, 0, 0, 0, 12);
 k.cyl(M.wood, w + 3, 0.4, -2.6, 0.25, 0.25, 0.02, 0, 0, 0, 12);
 k.cyl(M.wood, w + 2.86, 0.68, -2.6, 0.018, 0.02, 0.62, 0, 0, 0.55, 8);
 k.rb(M.steel, w + 3.02, 0.44, -2.6, 0.05, 0.13, 0.16, 0.01, 0, 0, 0.55);
 circ(X + w + 3, Z - 2.6, 0.32, {tall: false});
 // the door: five boards, battens, iron straps
 {
  const A = 0.5,
   c = cos(A),
   n = sin(A),
   cx = w + 0.72,
   cz = 1.12;
  for (let i = 0; i < 5; i++) {
   const a = -0.43 + i * 0.215;
   k.rb(M.plank, cx + a * c, 1.12 + (Q() - 0.5) * 0.03, cz - a * n, 0.205, 2.05, 0.05, 0.012, 0, A, 0);
  }
  for (const y of [0.45, 1.75]) {
   k.rb(M.wood, cx + 0.045 * n, y, cz + 0.045 * c, 1, 0.13, 0.04, 0.01, 0, A, 0);
   k.box(M.steel, cx - 0.03 * n, y, cz - 0.03 * c, 0.8, 0.05, 0.012, 0, A, 0);
  }
  k.box(M.steel, cx + 0.36 * c - 0.04 * n, 1.1, cz - 0.36 * n - 0.04 * c, 0.03, 0.2, 0.05, 0, A, 0);
 }
 // hides and antlers
 const hide = (x, y, z, rx, ry, rz, sz = 1, m = M.leather) => {
   const sh = new V.Shape(),
    P = [
     [0, 0.62],
     [0.16, 0.6],
     [0.24, 0.42],
     [0.52, 0.5],
     [0.56, 0.36],
     [0.36, 0.16],
     [0.34, -0.18],
     [0.56, -0.42],
     [0.46, -0.52],
     [0.2, -0.4],
     [0.05, -0.52],
     [0, -0.72]
    ];
   sh.moveTo(0, 0.62 * sz);
   sh.splineThru(
    [
     ...P.slice(1),
     ...P.slice(1, -1)
      .reverse()
      .map(a => [-a[0], a[1]]),
     P[0]
    ].map(a => new V.Vector2(a[0] * sz, a[1] * sz))
   );
   k.put(
    m,
    new V.ExtrudeGeometry(sh, {depth: 0.012, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 1, curveSegments: 2}),
    x,
    y,
    z,
    rx,
    ry,
    rz
   );
  },
  antl = (x, y, z, ry) => {
   const c = cos(ry),
    n = sin(ry),
    at = (a, b, d) => [x + a * c + d * n, y + b, z - a * n + d * c],
    seg = (p, q, r) => {
     const a = new V.Vector3(...at(...p)),
      b = new V.Vector3(...at(...q)),
      d = b.clone().sub(a),
      g = new V.CylinderGeometry(r * 0.7, r, d.length(), 7);
     g.applyMatrix4(new V.Matrix4().makeRotationFromQuaternion(new V.Quaternion().setFromUnitVectors(new V.Vector3(0, 1, 0), d.clone().normalize())));
     a.add(b).multiplyScalar(0.5);
     k.put(M.white, g, a.x, a.y, a.z);
    };
   k.rb(M.wood, ...at(0, 0, 0.02), 0.24, 0.32, 0.04, 0.02, 0, ry, 0);
   k.put(M.white, new V.SphereGeometry(0.09, 10, 8).scale(0.8, 1.25, 0.9), ...at(0, 0.02, 0.09));
   for (const q of [-1, 1]) {
    seg([q * 0.05, 0.08, 0.08], [q * 0.26, 0.2, 0.14], 0.022);
    seg([q * 0.26, 0.2, 0.14], [q * 0.4, 0.42, 0.12], 0.018);
    seg([q * 0.4, 0.42, 0.12], [q * 0.36, 0.64, 0.18], 0.013);
    seg([q * 0.24, 0.19, 0.14], [q * 0.26, 0.38, 0.26], 0.012);
    seg([q * 0.38, 0.38, 0.12], [q * 0.5, 0.52, 0.22], 0.011);
   }
  };
 antl(w + 0.17, 2.42, 0, PI / 2);
 antl(-1.4, 2.05, e - 0.18, PI);
 hide(-w + 0.17, 1.55, -1.9, 0, PI / 2, 0.05);
 hide(2.9, 1.6, e - 0.19, 0, PI, -0.06, 0.8, M.canvas);
 hide(0.9, 0.066, 0.3, -PI / 2, 0, 0.5, 1.5);
 // table, bench, chair on its side, plates, a shelf of jars above
 k.rb(M.plank, -1.4, 0.75, 1.9, 1.8, 0.07, 0.9, 0.02);
 for (const a of [-2.2, -0.6]) for (const b of [1.55, 2.25]) k.box(M.plank, a, 0.37, b, 0.07, 0.75, 0.07);
 k.box(M.plank, -1.4, 0.3, 1.9, 1.6, 0.05, 0.06);
 wl(-2.3, 1.45, -0.5, 2.35, {tall: false});
 k.cyl(M.steel, -2, 0.8, 1.75, 0.13, 0.1, 0.03, 0, 0, 0, 16);
 k.cyl(M.steel, -1.05, 0.85, 2.2, 0.035, 0.045, 0.11);
 k.cyl(M.white, -1.95, 0.87, 2.15, 0.03, 0.03, 0.17, 0, 0, 0, 8);
 k.box(M.goods[4], -1.2, 0.79, 1.62, 0.3, 0.004, 0.21, 0, 0.3, 0);
 k.rb(M.wood, -1.5, 0.42, 1.1, 1.3, 0.05, 0.28, 0.015);
 for (const a of [-2, -1]) k.box(M.wood, a, 0.2, 1.1, 0.05, 0.4, 0.24);
 k.rb(M.wood, 0.3, 0.23, 1.95, 0.04, 0.42, 0.42, 0.01, 0, 0.4, 0.1);
 k.rb(M.wood, 0.5, 0.05, 1.9, 0.42, 0.04, 0.4, 0.01, 0, 0.4, 0);
 for (const a of [-1, 1]) k.box(M.wood, 0.08, 0.23 + a * 0.17, 1.95 + a * 0.12, 0.4, 0.035, 0.035, 0, 0.4, 0.1);
 k.rb(M.plank, -1.4, 1.62, e - 0.3, 1.9, 0.04, 0.24, 0.01);
 for (const a of [-2.2, -0.6]) k.box(M.wood, a, 1.52, e - 0.28, 0.04, 0.2, 0.2);
 for (let i = 0; i < 10; i++) {
  const h = 0.1 + Q() * 0.14,
   x = -2.2 + i * 0.175 + Q() * 0.04;
  Q() < 0.6
   ? k.cyl(M.goods[(Q() * 5) | 0], x, 1.64 + h / 2, e - 0.3, 0.045, 0.045, h, 0, 0, 0, 10)
   : k.cyl(M.steel, x, 1.64 + h / 2, e - 0.3, 0.05, 0.05, h, 0, 0, 0, 10);
 }
 // bed: frame, straw mattress, blanket, headboard, a chest at its foot
 k.box(M.plank, -2.6, 0.15, -2, 2.2, 0.25, 1.3);
 k.seg(M.canvas, -2.6, 0.36, -2, 2.08, 0.2, 1.16);
 k.rb(M.white, -3.4, 0.52, -2, 0.38, 0.14, 0.7, 0.06, 0, 0.1, 0.12);
 k.seg(M.goods[1], -2.2, 0.475, -1.98, 1.3, 0.06, 1.24, 0, 0.03, 0);
 k.box(M.goods[1], -2.15, 0.28, -1.345, 1.2, 0.36, 0.03, 0.05, 0, 0.02);
 k.rb(M.plank, -3.72, 0.62, -2, 0.08, 1, 1.36, 0.02);
 k.cyl(M.bark, -3.72, 0.6, -1.33, 0.06, 0.06, 1.2);
 wl(-3.7, -2.7, -1.5, -1.4, {tall: false});
 k.rb(M.wood, -1.1, 0.25, -2.45, 0.62, 0.42, 0.45, 0.02);
 k.rb(M.wood, -1.1, 0.5, -2.45, 0.66, 0.09, 0.49, 0.03);
 for (const a of [-0.2, 0.2]) k.box(M.steel, -1.1 + a, 0.3, -2.45, 0.05, 0.56, 0.5);
 wl(-1.45, -2.72, -0.75, -2.2, {tall: false});
 // hearth of field stones, mantel, pot over the fire, chimney
 for (const q of [-1, 1])
  for (let r = 0; r < 4; r++)
   k.rb(
    M.rock,
    -3.42 + (Q() - 0.5) * 0.06,
    0.2 + r * 0.33,
    0.6 + q * (0.62 + Q() * 0.05),
    0.86 + Q() * 0.1,
    0.31,
    0.34 + Q() * 0.08,
    0.09,
    0,
    (Q() - 0.5) * 0.14,
    0
   );
 for (let r = 0; r < 5; r++)
  for (let i = 0; i < 3; i++)
   k.rb(
    M.rock,
    -3.55 + (Q() - 0.5) * 0.08,
    1.5 + r * 0.3,
    0.12 + i * 0.48 + (r % 2) * 0.12 - 0.06,
    0.68,
    0.29,
    0.46 + Q() * 0.06,
    0.08,
    0,
    (Q() - 0.5) * 0.16,
    0
   );
 k.box(M.rock, -3.6, 2.1, 0.6, 0.55, 1.7, 1.35);
 k.box(M.dark, -3.72, 0.65, 0.6, 0.05, 1.3, 0.95);
 k.box(M.rock, -3.3, 0.05, 0.6, 1.3, 0.09, 1.7);
 k.rb(M.wood, -3.12, 1.4, 0.6, 0.34, 0.1, 1.85, 0.02);
 k.box(M.rock, -3.6, 3.6, 0.6, 0.8, 1.9, 1.1);
 k.box(M.rock, -3.6, 4.62, 0.6, 0.95, 0.16, 1.25);
 k.cyl(M.dark, -3.05, 1.33, 0.6, 0.012, 0.012, 1.3, PI / 2, 0, 0, 6);
 k.cyl(M.dark, -3.05, 1.15, 0.6, 0.008, 0.008, 0.35, 0, 0, 0, 5);
 k.cyl(M.dark, -3.05, 0.9, 0.6, 0.13, 0.17, 0.24, 0, 0, 0, 16);
 k.cyl(M.steel, -3.05, 1.02, 0.6, 0.18, 0.18, 0.03, 0, 0, 0, 16);
 for (let i = 0; i < 3; i++) k.cyl(M.bark, -3.3 + i * 0.1, 0.15 + i * 0.05, 0.6, 0.06, 0.06, 0.7, PI / 2, 0, (i - 1) * 0.3, 8);
 k.cyl(M.white, -3.1, 1.52, 1.25, 0.03, 0.03, 0.14, 0, 0, 0, 8);
 k.cyl(M.brass, -3.1, 1.5, 0.05, 0.05, 0.06, 0.1);
 wl(-4, -0.2, -3, 1.4);
 for (let r = 0; r < 3; r++)
  for (let i = 0; i < 4 - r; i++) k.cyl(M.bark, -3.5, 0.14 + r * 0.16, 1.75 + i * 0.18 + r * 0.09, 0.085, 0.08, 0.55, 0, Q() * 0.1, PI / 2, 8);
 // cupboard with a door ajar, traps and snowshoes on the wall, a barrel, a lamp on a chain
 k.box(M.wood, 2.9, 1, -2.62, 1.4, 2, 0.5);
 k.rb(M.plank, 2.9, 2.03, -2.58, 1.52, 0.07, 0.66, 0.02);
 k.rb(M.plank, 2.56, 1, -2.35, 0.64, 1.8, 0.035, 0.01);
 k.rb(M.plank, 3.5, 1, -2.12, 0.62, 1.8, 0.035, 0.01, 0, -0.85, 0);
 k.box(M.dark, 3.22, 1, -2.36, 0.6, 1.76, 0.02);
 for (const y of [0.5, 1, 1.5]) k.box(M.wood, 3.22, y, -2.345, 0.6, 0.03, 0.03);
 k.cyl(M.steel, 2.8, 1, -2.31, 0.02, 0.02, 0.04, PI / 2);
 wl(2.2, -2.9, 3.6, -2.1);
 for (const x of [-0.55, -0.05]) k.put(M.wood, new V.TorusGeometry(0.17, 0.013, 6, 22).scale(0.8, 2, 1), x, 1.6, -e + 0.19, 0, 0, 0.12);
 for (let a = 0; a < 2; a++)
  for (let i = -2; i < 3; i++) k.box(M.leather, -0.55 + a * 0.5, 1.6 + i * 0.11, -e + 0.19, 0.22, 0.008, 0.008, 0, 0, i % 2 ? 0.4 : -0.4);
 k.cyl(M.wood, 3.45, 0.42, 1.15, 0.24, 0.24, 0.8, 0, 0, 0, 16);
 k.cyl(M.wood, 3.45, 0.42, 1.15, 0.28, 0.28, 0.3, 0, 0, 0, 16);
 for (const y of [0.14, 0.32, 0.55, 0.74]) k.cyl(M.steel, 3.45, y, 1.15, 0.275, 0.275, 0.03, 0, 0, 0, 18);
 circ(X + 3.45, Z + 1.15, 0.3, {tall: false});
 k.done(g);
 fire(X - 2.85, Z + 0.6, 0.55, Y + 0.15, {home: 1});
 BLD.push({id: 'cab', x0: X - w, x1: X + w, z0: Z - e, z1: Z + e, y: Y + h, out: {x: X + w + 1.2, z: Z}, in: {x: X + w - 1.2, z: Z}});
 ITEMS.push(
  {k: 'can', x: roadX(608) - 7, z: -608},
  {k: 'antidote', x: X - 2.9, z: Z - 1.6, h: 0.55},
  {k: 'can', x: roadX(708) + 6.4, z: -708},
  {k: 'fuse', x: X - 1.5, z: Z + 1.8, h: 0.83},
  {k: 'ammo', x: X - 0.8, z: Z + 2, h: 0.83},
  {k: 'can', x: X - 3.2, z: Z - 0.9},
  {k: 'scrap', x: X + 2.6, z: Z + 2.4}
 );
 for (let i = 0; i < 9; i++) {
  const u = ((i + 0.5) / 9) * (TRAIL.length - 1),
   a = u | 0,
   f = u - a,
   x = lerp(TRAIL[a][0], TRAIL[a + 1][0], f) + (i % 2 ? 1.7 : -1.7),
   s = lerp(TRAIL[a][1], TRAIL[a + 1][1], f),
   y = ground(x, -s);
  const kk = new Kit();
  kk.cyl(M.bark, 0, 0.9, 0, 0.05, 0.04, 1.9);
  kk.box(M.steel, 0.18, 1.75, 0, 0.4, 0.03, 0.03);
  kk.box(M.steel, 0.34, 1.42, 0, 0.14, 0.03, 0.14);
  kk.box(M.steel, 0.34, 1.66, 0, 0.16, 0.03, 0.16);
  const q = new V.Group();
  q.position.set(x, y, -s);
  kk.done(q);
  const gl = new V.Mesh(new V.BoxGeometry(0.09, 0.18, 0.09), new V.MeshBasicMaterial({color: '#ffb35c'}));
  gl.position.set(0.34, 1.54, 0);
  q.add(gl);
  root.add(q);
  lamp(x + 0.34, y + 1.55, -s, '#ff9a3c', 9, 11, {flick: 0.9, mesh: gl, trail: i});
 }
 SPAWN.push(
  {t: 'watcher', x: TRAIL[2][0] - 6, z: -TRAIL[2][1] - 12, yaw: 0},
  {t: 'runner', x: X + 1.8, z: Z - 1.6, yaw: -1.2},
  {t: 'crawler', x: roadX(400) + 7, z: -402, yaw: 1.5},
  {t: 'crawler', x: roadX(565) - 7, z: -566, yaw: -1.5},
  {t: 'runner', x: roadX(503) + 11, z: -503, yaw: 1},
  {t: 'runner', x: roadX(503) + 9, z: -506, yaw: 1.4}
 );
 // fallen tree across the road
 const lk = new Kit();
 lk.cyl(M.bark, 0, 0, 0, 0.42, 0.3, 10.5, 0, 0, PI / 2, 12);
 for (let i = 0; i < 9; i++) {
  const a = R() * 6,
   x = (R() - 0.4) * 8;
  lk.cyl(M.bark, x, cos(a) * 0.6, sin(a) * 0.6, 0.07, 0.02, 1.1, a, 0, 0.3, 5);
 }
 log.g = new V.Group();
 lk.done(log.g);
 root.add(log.g);
 Object.assign(log, {c: [-4.6, -3.1, -1.5, 0, 1.5, 3.1, 4.6].map(o => ({o, ...{}}))});
 for (const q of log.c) q.c = circ(0, -LOG_S, 0.42, {tall: false, log: true});
 // keep the log collider findable while it moves
 for (const q of log.c)
  for (let z = -LOG_S - 36; z < -LOG_S + 48; z += 12) {
   const k2 = cell(z);
   let a = BK.get(k2);
   if (!a) BK.set(k2, (a = []));
   if (!a.includes(q.c)) a.push(q.c);
  }
 for (const q of [-1, 1])
  for (let i = 0; i < 4; i++) {
   const x = roadX(LOG_S) + q * (6.6 + i * 1.7),
    s = LOG_S + (R() - 0.5) * 1.4,
    m = new V.Mesh(new V.IcosahedronGeometry(1.25, 1), M.rock);
   m.position.set(x, ground(x, -s) + 0.3, -s);
   m.rotation.set(R() * 3, R() * 3, 0);
   m.castShadow = m.receiveShadow = true;
   root.add(m);
   circ(x, -s, 1.15, {tall: false});
  }
 for (const s of [418, 440, 584]) {
  const x = roadX(s) + 5.8,
   m = new Kit();
  m.cyl(M.bark, 0, 0.4, 0, 0.4, 0.34, 0.9);
  m.cyl(M.yellow, 0, 0.5, 0, 0.4, 0.39, 0.16);
  const q = new V.Group();
  q.position.set(x, ground(x, -s), -s);
  m.done(q);
  root.add(q);
  circ(x, -s, 0.4, {tall: false});
  ANCH.push({x, z: -s, y: ground(x, -s) + 0.5});
 }
 for (const [s, x] of [
  [372, -6],
  [374, -6.6],
  [432, 7],
  [540, -7],
  [541, -6.2],
  [600, 6.5]
 ])
  brk('crate', roadX(s) + x, -s, {r: R()});
 for (const s of [436, 536]) brk('boom', roadX(s) - 6.4, -s);
 HOT.push({x: roadX(400), z: -400, r: 9});
}
export const gate = {};
export let genLamp = [];
function snow() {
 const k = new Kit(),
  X = CHK.x,
  Z = -CHK.s,
  Y = roadY(GATE_S),
  g = new V.Group();
 g.position.set(X, Y, Z);
 root.add(g);
 const wl = (a, b, c, d, o) => rect(X + a, Z + b, X + c, Z + d, o),
  h = 3;
 // guard house 7 x 7, door faces the road
 let e9 = 4177;
 const Q = () => (e9 = (e9 * 16807) % 2147483647) / 2147483647,
  W = (x, z, w, d, y0, y1) => k.box(M.conc, x, (y0 + y1) / 2, z, w, y1 - y0, d);
 k.box(M.floor, 2, 0.02, 0, 7, 0.06, 7);
 k.box(M.conc, 2, h + 0.1, 0, 7.7, 0.2, 7.7);
 k.box(M.snow, 2, h + 0.29, 0, 7.55, 0.2, 7.55);
 W(5.5, 0, 0.2, 7, 0, h);
 W(2, 3.5, 7.2, 0.2, 0, h);
 // the gate side has a wide window, the road side two
 W(0.35, -3.5, 3.9, 0.2, 0, h);
 W(4.85, -3.5, 1.5, 0.2, 0, h);
 W(3.2, -3.5, 1.8, 0.2, 0, 1.05);
 W(3.2, -3.5, 1.8, 0.2, 2.15, h);
 for (const q of [-1, 1]) {
  W(-1.5, q * 1.13, 0.2, 0.86, 0, h);
  W(-1.5, q * 3.08, 0.2, 0.84, 0, h);
  W(-1.5, q * 2.11, 0.2, 1.1, 0, 1.05);
  W(-1.5, q * 2.11, 0.2, 1.1, 2.15, h);
 }
 k.box(M.conc, -1.5, 2.65, 0, 0.2, 0.7, 1.6);
 const win = (x, z, w, ry) => {
  const c = cos(ry),
   n = sin(ry),
   at = (a, y, b, ww, hh, dd, m = M.steel) => k.rb(m, x + a * c + b * n, y, z - a * n + b * c, ww, hh, dd, 0.012, 0, ry, 0);
  for (const e of [-1, 1]) {
   at(e * (w / 2 - 0.03), 1.6, 0, 0.06, 1.1, 0.14);
   at(0, 1.6 + e * 0.53, 0, w, 0.06, 0.14);
  }
  at(0, 1.6, 0, 0.035, 1.05, 0.05);
  at(0, 1.6, 0, w, 0.035, 0.05);
  at(0, 1.03, 0.14, w + 0.16, 0.05, 0.16, M.conc);
  at(0, 1.07, 0.15, w + 0.1, 0.04, 0.13, M.snow);
  k.box(M.glass, x, 1.6, z, ry ? 0.02 : w - 0.1, 1, ry ? w - 0.1 : 0.02);
  for (let i = 1; i * 0.16 < w; i++)
   k.cyl(M.steel, x + (i * 0.16 - w / 2) * c + 0.09 * n, 1.6, z - (i * 0.16 - w / 2) * n + 0.09 * c, 0.009, 0.009, 1.06, 0, 0, 0, 6);
 };
 win(3.2, -3.5, 1.8, PI);
 win(-1.5, -2.11, 1.1, -PI / 2);
 win(-1.5, 2.11, 1.1, -PI / 2);
 // plinth, roof edge, gutter pipe, icicles
 for (const q of [-1, 1]) (k.box(M.steel, 2, h + 0.12, q * 3.87, 7.78, 0.24, 0.04), k.box(M.steel, 2 + q * 3.87, h + 0.12, 0, 0.04, 0.24, 7.78));
 k.box(M.wall, 5.63, 0.18, 0, 0.08, 0.36, 7.3);
 k.box(M.wall, 2, 0.18, 3.63, 7.3, 0.36, 0.08);
 k.box(M.wall, 2, 0.18, -3.63, 7.3, 0.36, 0.08);
 for (const q of [-1, 1]) k.box(M.wall, -1.63, 0.18, q * 2.2, 0.08, 0.36, 2.8);
 for (let i = 0; i < 70; i++) {
  const a = (Q() - 0.5) * 7.5,
   l = 0.08 + Q() * Q() * 0.5,
   r = i % 3;
  k.cyl(M.snow, r ? 2 + a : -1.88, h - l / 2, r === 0 ? a : r === 1 ? -3.88 : 3.88, 0.002, 0.012 + l * 0.045, l, 0, 0, 0, 6);
 }
 k.cyl(M.steel, -1.68, 1.55, -3.4, 0.05, 0.05, 3.1);
 k.cyl(M.steel, 4.6, h + 0.8, 2.6, 0.09, 0.09, 1.3);
 k.cyl(M.steel, 4.6, h + 1.5, 2.6, 0.19, 0.03, 0.16);
 k.cyl(M.steel, 0, h + 1.6, -2.8, 0.03, 0.02, 2.8);
 for (let i = 0; i < 4; i++) k.cyl(M.steel, 0, h + 1.7 + i * 0.35, -2.8, 0.012, 0.012, 1.1 - i * 0.2, 0, 0, PI / 2, 6);
 // door: steel frame, a leaf that stands open, a lamp hood
 for (const q of [-1, 1]) k.rb(M.green, -1.5, 1.15, q * 0.72, 0.26, 2.3, 0.09, 0.01);
 k.rb(M.green, -1.5, 2.3, 0, 0.26, 0.09, 1.53, 0.01);
 {
  const a = 0.32,
   lx = -1.6 - cos(a) * 0.7,
   lz = 0.74 + sin(a) * 0.7;
  k.rb(M.green, lx, 1.15, lz, 1.38, 2.2, 0.06, 0.015, 0, a, 0);
  for (const y of [0.45, 1.15, 1.85]) k.rb(M.green, lx, y, lz, 1.2, 0.05, 0.1, 0.01, 0, a, 0);
  k.rb(M.steel, lx - cos(a) * 0.55, 1.05, lz + sin(a) * 0.55, 0.05, 0.16, 0.17, 0.015, 0, a, 0);
  wl(-2.95, 0.72, -1.6, 1.2, {tall: false});
 }
 k.cyl(M.steel, -1.8, 2.62, 0, 0.17, 0.05, 0.12);
 k.box(M.steel, -1.7, 2.7, 0, 0.2, 0.04, 0.04);
 // inside: shelf, desk under the window, bunk, lockers, map
 for (const x of [0.65, 2.35]) for (const z of [-3.3, -2.9]) k.box(M.steel, x, 1, z, 0.04, 2, 0.04);
 for (let i = 0; i < 4; i++) {
  k.box(M.steel, 1.5, 0.12 + i * 0.6, -3.1, 1.74, 0.03, 0.46);
  for (let a = 0; a < 4; a++)
   if (Q() < 0.72) {
    const w = 0.2 + Q() * 0.16,
     t = 0.14 + Q() * 0.26;
    k.rb(
     Q() < 0.5 ? M.goods[(Q() * 5) | 0] : M.wood,
     0.85 + a * 0.42,
     0.135 + i * 0.6 + t / 2,
     -3.1 + (Q() - 0.5) * 0.08,
     w,
     t,
     0.3,
     0.015,
     0,
     (Q() - 0.5) * 0.4,
     0
    );
   }
 }
 wl(0.6, -3.35, 2.4, -2.85);
 k.rb(M.wood, 3.3, 0.76, -3.02, 1.7, 0.05, 0.72, 0.01);
 k.rb(M.steel, 3.9, 0.38, -3.02, 0.42, 0.72, 0.64, 0.015);
 for (let i = 0; i < 3; i++) k.box(M.dark, 3.9, 0.18 + i * 0.23, -2.69, 0.14, 0.02, 0.02);
 for (const z of [-3.3, -2.74]) k.box(M.steel, 2.52, 0.38, z, 0.04, 0.74, 0.04);
 k.rb(M.green, 2.8, 0.93, -3.12, 0.42, 0.3, 0.26, 0.02);
 for (let i = 0; i < 3; i++) k.cyl(M.dark, 2.69 + i * 0.11, 0.98 - (i % 2) * 0.09, -2.98, 0.028, 0.028, 0.03, PI / 2);
 k.cyl(M.steel, 2.63, 1.3, -3.18, 0.006, 0.004, 0.5, 0, 0, 0, 5);
 k.cyl(M.white, 3.45, 0.83, -2.85, 0.04, 0.045, 0.1);
 for (let i = 0; i < 5; i++) k.box(M.goods[4], 3.2 + Q() * 0.7, 0.788 + i * 0.003, -3 + Q() * 0.25, 0.21, 0.003, 0.29, 0, Q() * 2, 0);
 wl(2.45, -3.38, 4.15, -2.66, {tall: false});
 k.rb(M.wood, 2.75, 0.24, -1.95, 0.42, 0.04, 0.42, 0.01, 1.35, 0.5, 0);
 k.rb(M.wood, 2.6, 0.2, -1.62, 0.42, 0.4, 0.04, 0.01, 1.5, 0.5, 0);
 for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(M.wood, 2.8 + a * 0.17, 0.24 + b * 0.17, -2.18, 0.035, 0.035, 0.44, 0, 0.5, 0);
 for (const x of [1.3, 3.3]) for (const z of [2.6, 3.33]) k.cyl(M.steel, x, 0.95, z, 0.025, 0.025, 1.8);
 for (const y of [0.42, 1.5]) {
  k.box(M.steel, 2.3, y, 2.97, 2, 0.05, 0.76);
  k.seg(M.canvas, 2.3, y + 0.09, 2.97, 1.94, 0.13, 0.7);
  k.rb(M.white, 1.58, y + 0.19, 2.97, 0.36, 0.1, 0.5, 0.05);
  k.rb(y < 1 ? M.goods[1] : M.goods[3], 2.7, y + 0.17, 2.94, 1.15, 0.05, 0.78, 0.02, 0, 0.04, 0);
 }
 k.box(M.goods[1], 2.75, 0.32, 2.56, 0.9, 0.3, 0.02, 0.1);
 wl(1.25, 2.55, 3.35, 3.4, {tall: false});
 for (let i = 0; i < 2; i++) {
  const z = 1.45 + i * 0.52;
  k.rb(M.blue, 5.13, 0.95, z, 0.5, 1.8, 0.5, 0.015);
  for (let a = 0; a < 4; a++) k.box(M.dark, 4.875, 1.6 - a * 0.05, z, 0.01, 0.015, 0.3);
  k.box(M.steel, 4.87, 1, z - 0.17, 0.02, 0.1, 0.03);
 }
 wl(4.87, 1.2, 5.4, 2.24, {tall: false});
 k.box(M.wood, 5.37, 1.6, -1.9, 0.03, 1.1, 1.5);
 k.box(M.goods[2], 5.35, 1.6, -1.9, 0.012, 0.98, 1.38);
 for (let i = 0; i < 7; i++) k.box(M.red, 5.342, 1.24 + i * 0.12, -2.35 + i * 0.13 + 0.05 * (i % 2), 0.006, 0.13, 0.018, 0.75 - 0.5 * (i % 2));
 for (let i = 0; i < 4; i++) k.box(M.white, 5.338, 1.3 + Q() * 0.6, -1.45 - Q() * 0.9, 0.006, 0.17, 0.13, (Q() - 0.5) * 0.3);
 for (let i = 0; i < 9; i++) k.box(M.goods[4], -0.9 + Q() * 4, 0.055 + i * 0.001, -2 + Q() * 3.9, 0.21, 0.003, 0.29, 0, Q() * 3, 0);
 k.cyl(M.steel, 0.5, 2.93, 0, 0.12, 0.12, 0.06);
 // the generator: engine, radiator, alternator, tank, a board with dials, exhaust through the roof
 for (const q of [-1, 1]) k.rb(M.steel, 3.6 + q * 0.42, 0.14, 0, 0.12, 0.18, 2.1, 0.02);
 for (const z of [-0.85, 0, 0.85]) k.box(M.steel, 3.6, 0.12, z, 0.9, 0.08, 0.1);
 k.rb(M.green, 3.6, 0.6, -0.22, 0.5, 0.62, 1, 0.04);
 k.rb(M.steel, 3.6, 0.98, -0.22, 0.36, 0.18, 0.96, 0.03);
 for (let i = 0; i < 4; i++) {
  const z = -0.58 + i * 0.24;
  k.rb(M.yellow, 3.6, 1.1, z, 0.24, 0.09, 0.17, 0.02);
  k.cyl(M.rust, 3.86, 0.98, z, 0.035, 0.035, 0.2, 0, 0, PI / 2);
  k.cyl(M.dark, 3.3, 1, z, 0.012, 0.012, 0.26, 0, 0, 0.9, 6);
  for (let a = 0; a < 3; a++) k.box(M.green, 3.34, 0.5 + a * 0.12, z, 0.03, 0.025, 0.2);
 }
 k.cyl(M.rust, 3.97, 0.98, -0.2, 0.055, 0.055, 1, PI / 2);
 k.cyl(M.rust, 3.97, 2.05, 0.28, 0.05, 0.05, 2.2);
 k.cyl(M.steel, 3.97, 2.9, 0.28, 0.13, 0.13, 0.1);
 k.cyl(M.rust, 3.97, 1.55, 0.28, 0.1, 0.1, 0.55);
 k.cyl(M.steel, 3.97, h + 0.55, 0.28, 0.06, 0.06, 0.7);
 k.rb(M.steel, 3.6, 0.7, -0.96, 0.86, 0.95, 0.06, 0.02);
 for (let i = 0; i < 15; i++) k.box(M.dark, 3.25 + i * 0.05, 0.7, -0.98, 0.012, 0.8, 0.07);
 k.cyl(M.steel, 3.6, 0.7, -0.86, 0.3, 0.3, 0.05, PI / 2);
 k.cyl(M.dark, 3.6, 0.55, -0.78, 0.13, 0.13, 0.05, PI / 2);
 k.cyl(M.yellow, 3.6, 0.6, 0.62, 0.33, 0.33, 0.6, PI / 2, 0, 0, 22);
 for (let i = 0; i < 12; i++) {
  const a = (i / 12) * PI * 2;
  k.box(M.yellow, 3.6 + cos(a) * 0.34, 0.6 + sin(a) * 0.34, 0.62, 0.03, 0.03, 0.5, 0, 0, a);
 }
 k.cyl(M.steel, 3.6, 0.6, 0.95, 0.24, 0.3, 0.08, PI / 2, 0, 0, 22);
 for (let i = 0; i < 8; i++) {
  const a = (i / 8) * PI * 2;
  k.box(M.dark, 3.6 + cos(a) * 0.15, 0.6 + sin(a) * 0.15, 0.992, 0.1, 0.03, 0.01, 0, 0, a);
 }
 k.rb(M.red, 3.6, 1.36, 0.62, 0.62, 0.3, 0.62, 0.07);
 for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(M.steel, 3.6 + a * 0.26, 1.08, 0.62 + b * 0.26, 0.03, 0.4, 0.03);
 k.cyl(M.steel, 3.6, 1.54, 0.72, 0.06, 0.06, 0.07);
 k.rb(M.yellow, 3.06, 1.14, 0.3, 0.14, 0.5, 0.62, 0.02);
 for (const z of [0.1, 0.5]) k.box(M.steel, 3.08, 0.55, z, 0.05, 0.75, 0.05);
 for (let i = 0; i < 3; i++) {
  k.cyl(M.steel, 2.985, 1.25, 0.12 + i * 0.18, 0.07, 0.07, 0.02, 0, 0, PI / 2, 18);
  k.cyl(M.white, 2.972, 1.25, 0.12 + i * 0.18, 0.058, 0.058, 0.012, 0, 0, PI / 2, 18);
  k.box(M.dark, 2.963, 1.265, 0.12 + i * 0.18, 0.004, 0.05, 0.008, 0.5 - i * 0.5);
 }
 k.rb(M.red, 2.96, 1.02, 0.14, 0.05, 0.07, 0.07, 0.01);
 k.cyl(M.dark, 2.96, 1.02, 0.32, 0.025, 0.025, 0.05, 0, 0, PI / 2);
 k.rb(M.steel, 2.95, 1.03, 0.48, 0.03, 0.12, 0.04, 0.008, 0.4);
 for (let i = 0; i < 8; i++) k.cyl(M.dark, 3.75 + i * 0.22, 0.075, 1.15 + 0.12 * sin(i * 0.9), 0.02, 0.02, 0.25, 0, 0.35 * cos(i * 0.9), PI / 2, 8);
 k.cyl(M.dark, 5.36, 1.5, 1.05, 0.02, 0.02, 2.9);
 k.rb(M.steel, 5.36, 1.45, 1.05, 0.1, 0.3, 0.22, 0.02);
 wl(3, -1, 4.2, 1, {tall: false});
 // outside: barrels, sandbags, a sign
 for (const [x, z, m] of [
  [6.05, 2.6, M.red],
  [6.1, 1.95, M.blue]
 ]) {
  k.cyl(m, x, 0.45, z, 0.29, 0.29, 0.88, 0, 0, 0, 20);
  for (const y of [0.05, 0.32, 0.6, 0.88]) k.cyl(m, x, y, z, 0.3, 0.3, 0.03, 0, 0, 0, 20);
  k.cyl(M.snow, x, 0.93, z, 0.27, 0.2, 0.07);
 }
 wl(5.7, 1.6, 6.4, 2.9, {tall: false});
 for (let r = 0; r < 3; r++)
  for (let i = 0; i < 5 - r; i++)
   k.rb(M.canvas, -2.3 + (Q() - 0.5) * 0.05, 0.1 + r * 0.17, -3.4 + i * 0.46 + r * 0.23, 0.32, 0.19, 0.5, 0.08, 0, (Q() - 0.5) * 0.2, 0);
 wl(-2.5, -3.65, -2.1, -1.3, {tall: false});
 {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#24384e';
  x.fillRect(0, 0, 512, 128);
  x.strokeStyle = x.fillStyle = '#d8dcd8';
  x.lineWidth = 5;
  x.strokeRect(9, 9, 494, 110);
  x.font = '700 62px "Arial Narrow",Arial,sans-serif';
  x.textAlign = 'center';
  x.fillText('BORDER CONTROL', 256, 86, 460);
  for (let i = 0; i < 260; i++) {
   x.fillStyle = `rgba(${Q() < 0.5 ? '70,40,22' : '20,22,26'},${Q() * 0.4})`;
   const r = Q() * 5;
   x.fillRect(Q() * 512, Q() * 128, r, r * (1 + Q() * 4));
  }
  const t = new V.CanvasTexture(c);
  t.colorSpace = V.SRGBColorSpace;
  t.anisotropy = 8;
  const m = new V.Mesh(new V.PlaneGeometry(2.6, 0.65), new V.MeshStandardMaterial({map: t, roughness: 0.6}));
  m.position.set(-1.96, h + 0.25, 0);
  m.rotation.y = -PI / 2;
  g.add(m);
  k.box(M.steel, -1.925, h + 0.25, 0, 0.04, 0.7, 2.66);
 }
 wl(-1.5, -3.6, 5.5, -3.4);
 wl(-1.5, 3.4, 5.5, 3.6);
 wl(5.4, -3.5, 5.6, 3.5);
 wl(-1.6, -3.5, -1.4, -0.7);
 wl(-1.6, 0.7, -1.4, 3.5);
 k.done(g);
 gate.gen = {x: X + 2.6, z: Z};
 BLD.push({id: 'chk', x0: X - 1.5, x1: X + 5.5, z0: Z - 3.5, z1: Z + 3.5, y: Y + h, out: {x: X - 2.7, z: Z}, in: {x: X - 0.3, z: Z}});
 const rx = roadX(GATE_S),
  f = new Kit();
 for (const q of [-1, 1])
  for (let i = 0; i < 9; i++) {
   const x = q * (5.2 + i * 3);
   if (q > 0 && i > 1 && i < 5) continue;
   f.cyl(M.steel, x, 1.5, 0, 0.05, 0.05, 3.2);
   f.box(M.mesh, x + q * 1.5, 1.5, 0, 3, 2.8, 0.03);
   rect(rx + x, Z - 6.1, rx + x + q * 3, Z - 5.9, {tall: false});
  }
 const fg = new V.Group();
 fg.position.set(rx, Y, Z - 6);
 f.done(fg);
 root.add(fg);
 rect(X - 4, Z - 6.1, X + 6, Z - 5.9, {tall: false});
 const f2 = new Kit();
 for (let i = 0; i < 4; i++) f2.box(M.mesh, X - 4 + i * 2.6 + 1.3, Y + 1.5, Z - 6, 2.6, 2.8, 0.03);
 f2.done(root);
 const gk = new Kit();
 gk.box(M.steel, 0, 0.3, 0, 9.4, 0.12, 0.12);
 gk.box(M.steel, 0, 2.4, 0, 9.4, 0.12, 0.12);
 for (let i = 0; i < 9; i++) gk.box(M.steel, -4.6 + i * 1.15, 1.35, 0, 0.08, 2.2, 0.08);
 gk.box(M.yellow, 0, 1.3, 0.07, 9.2, 0.3, 0.04);
 gate.g = new V.Group();
 gk.done(gate.g);
 gate.g.position.set(rx, Y, Z - 6);
 root.add(gate.g);
 gate.c = rect(rx - 4.9, Z - 6.25, rx + 4.9, Z - 5.75, {tall: false});
 gate.x = rx;
 gate.y = Y;
 gate.z = Z - 6;
 for (const q of [-1, 1]) {
  const t = new Kit();
  t.cyl(M.steel, 0, 3.5, 0, 0.12, 0.09, 7);
  t.box(M.steel, 0, 6.9, 0.3, 1.4, 0.4, 0.3);
  const tg = new V.Group();
  tg.position.set(rx + q * 6.6, Y, Z - 7);
  t.done(tg);
  root.add(tg);
  const gl = new V.Mesh(new V.PlaneGeometry(1.3, 0.3), new V.MeshBasicMaterial({color: '#fff'}));
  gl.position.set(0, 6.9, 0.47);
  tg.add(gl);
  genLamp.push(lamp(rx + q * 6, Y + 6, Z - 4.5, '#dfeaff', 90, 30, {on: false, mesh: gl}));
 }
 lamp(X + 0.5, Y + 2.6, Z, '#ff5a3c', 8, 9, {flick: 0.95});
 ITEMS.push({k: 'can', x: X + 4.7, z: Z + 2.7}, {k: 'ammo', x: X + 0.4, z: Z + 2.8}, {k: 'ammo', x: X + 4.8, z: Z - 2.7}, {k: 'scrap', x: X + 0.2, z: Z - 2.6});
 for (const [s, q] of [
  [776, 6.9],
  [800, -5.4],
  [752, -6.9],
  [728, 7]
 ]) {
  const x = roadX(s) + q,
   m = new Kit();
  m.box(M.steel, 0, 0.7, 0, 0.22, 1.5, 0.22);
  m.box(M.yellow, 0, 1.1, 0, 0.26, 0.25, 0.26);
  const e = new V.Group();
  e.position.set(x, ground(x, -s), -s);
  m.done(e);
  root.add(e);
  circ(x, -s, 0.2, {tall: false});
  ANCH.push({x, z: -s, y: ground(x, -s) + 1});
 }
 // bus wreck, on fire
 const bs = 700,
  bx = roadX(bs) - 9,
  by = ground(bx, -bs),
  b = new Kit();
 b.seg(M.busy, 0, 1.65, 0, 2.5, 2.3, 9);
 for (let i = 0; i < 6; i++) for (const q of [-1, 1]) b.box(M.dark, q * 1.26, 2.05, -3.4 + i * 1.35, 0.02, 0.75, 1.05);
 b.box(M.dark, 0, 2, -4.51, 2.1, 1, 0.02);
 for (const q of [-1, 1]) for (const z of [-2.9, 2.8]) b.cyl(M.rubber, q * 1.1, 0.45, z, 0.45, 0.45, 0.3, 0, 0, PI / 2);
 b.box(M.snow, 0, 2.86, 0, 2.4, 0.14, 8.8);
 const bg = new V.Group();
 bg.position.set(bx, by, -bs);
 bg.rotation.set(0, 0.5, 0.12);
 b.done(bg);
 root.add(bg);
 for (let i = -3; i <= 3; i++) circ(bx + sin(0.5) * i * 1.4, -bs + cos(0.5) * i * 1.4, 1.35);
 fire(bx + 2.2, -bs - 2, 1.2, undefined, {home: 1});
 fire(bx - 1.5, -bs + 4, 0.8, undefined, {home: 1});
 SPAWN.push(
  {t: 'runner', x: bx + 4, z: -bs - 5, yaw: 1},
  {t: 'runner', x: bx + 5, z: -bs + 4, yaw: 2},
  {t: 'crawler', x: roadX(806) + 6, z: -806, yaw: 1},
  {t: 'runner', x: X + 4.5, z: Z + 2, yaw: -1},
  {t: 'runner', x: roadX(850) - 10, z: -851, yaw: 0}
 );
 HOT.push({x: X + 3.6, z: Z, r: 5});
 for (const [s, q] of [
  [690, 5.6],
  [812, 6],
  [813, 6.8],
  [880, -6],
  [881, -6.8],
  [896, 6.4]
 ])
  brk('crate', roadX(s) + q, -s, {r: R()});
 for (const s of [815, 884]) brk('boom', roadX(s) - 5.6, -s);
 lamp(bx + 2.2, by + 1.2, -bs - 2, '#ff7a2a', 34, 20, {flick: 0.85});
}
function wrecks() {
 const car = (s, x, yaw, type, o) => wreckCar(new At(roadX(s), 0, -s), type, x, 0, yaw, o);
 car(352.2, -6.4, 1.5, 'pickup', {use: 1, fuel: 9});
 car(385, 6.6, 0.4, 'hatch', {burnt: 1});
 car(452, 6.8, 2.7, 'van', {use: 1, fuel: 12});
 car(625, 2.9, 1.9, 'sedan', {use: 1, fuel: 7});
 car(655, 6.6, 0.2, 'pickup', {lost: 9});
 car(726, -8.8, 2.9, 'sedan', {use: 1, fuel: 10});
 car(840, -3.1, 1.2, 'hatch', {burnt: 1});
 car(862, 6.8, 0.3, 'van', {use: 1, fuel: 18});
 car(930, -6.5, 0.5, 'sedan');
 for (let i = -8; i < 21; i++) {
  if (i === 20) continue;
  const s = 15 + i * 48,
   x = rside(s, -9.6),
   y = ground(x, -s),
   k = new Kit();
  k.cyl(M.bark, 0.12, 3.6, 0, 0.24, 0.13, 7.6, 0, 0, -0.03, 8);
  k.box(M.bark, 0, 6.7, 0, 2.3, 0.2, 0.2, 0, 0, 0.05);
  k.box(M.bark, 0.5, 6.2, 0, 1.2, 0.1, 0.1, 0, 0, 0.8);
  for (const e of [-0.85, 0.85]) k.cyl(M.dark, e, 6.92, 0, 0.08, 0.05, 0.24);
  const g = new V.Group();
  g.position.set(x, y, -s);
  k.done(g);
  root.add(g);
  small(g, s, 120);
  circ(x, -s, 0.2);
 }
 const wire = [];
 for (let i = -8; i < 19; i++)
  for (const o of [-0.75, 0.75]) {
   const a = s => [rside(s, -9.6) + o, ground(rside(s, -9.6), -s) + 6.75, -s],
    p = a(15 + i * 48),
    q = a(63 + i * 48);
   for (let j = 0; j < 8; j++) for (const t of [j / 8, (j + 1) / 8]) wire.push(lerp(p[0], q[0], t), lerp(p[1], q[1], t) - 6 * t * (1 - t), lerp(p[2], q[2], t));
  }
 const wg = new V.BufferGeometry();
 wg.setAttribute('position', new V.Float32BufferAttribute(wire, 3));
 root.add(new V.LineSegments(wg, new V.LineBasicMaterial({color: '#0b0b0d'})));
 const sg = (s, q, t) => {
  const dia = t === 'ICE',
   b = brk('sign', rside(s, q), -s, {r: roadYaw(s), mat: M.steel, bare: dia}),
   p = new V.Mesh(
    new V.PlaneGeometry(1.12, 0.77),
    new V.MeshStandardMaterial({map: signTex(t, '#24402f', '#d7dccb', 512, 352, t.length < 5 ? 180 : 104), roughness: 0.6})
   );
  p.position.set(0, 2, 0.073);
  b.g.add(p);
  if (dia) {
   p.geometry = new V.PlaneGeometry(0.92, 0.92);
   p.material.map = diamond();
   p.rotation.z = PI / 4;
   p.position.set(0, 2.05, 0.09);
   const h = new V.Mesh(new V.BoxGeometry(0.94, 0.94, 0.02), M.steel);
   h.rotation.z = PI / 4;
   h.position.set(0, 2.05, 0.075);
   h.castShadow = true;
   b.g.add(h);
  }
 };
 sg(48, 5.6, 'FUEL\n100 M');
 sg(318, 5.8, 'FOREST\nROAD');
 sg(655, -5.8, 'PASS\nCLOSED');
 sg(712, 5.8, 'ICE');
 sg(872, -5.8, 'BORDER\nSTOP');
 for (const s of [80, 82, 84]) brk('fence', rside(s, 6.4), -s * 1, {r: PI / 2});
 for (const [s, q] of [
  [70, -5.8],
  [232, 5.8],
  [296, -6]
 ])
  brk('barrel', rside(s, q), -s);
 for (const [s, q] of [
  [238, -5.6],
  [290, 6]
 ])
  brk('boom', roadX(s) + q, -s);
 for (const [s, q] of [
  [88, 6],
  [215, -5.6],
  [285, -6]
 ])
  brk('crate', rside(s, q), -s, {r: R()});
 SPAWN.push({t: 'runner', x: roadX(212) + 9, z: -214, yaw: 1}, {t: 'runner', x: roadX(272) - 9, z: -275, yaw: -1});
}
const NAMES = [
 [-430, 'Old border road'],
 [-330, "Dusty's garage"],
 [-255, 'Dune road'],
 [-150, 'Raider roadblock'],
 [-95, 'Dry river'],
 [-4, 'Dead motorway'],
 [125, 'Petrol station'],
 [185, 'Desert road'],
 [212, 'Redfield'],
 [325, 'Forest edge'],
 [410, 'Deep forest'],
 [455, 'Cabin trail'],
 [500, 'Deep forest'],
 [512, 'Logging camp'],
 [552, 'Mud road'],
 [590, 'Hollow Creek sawmill'],
 [640, 'Tree line'],
 [690, 'Snow road'],
 [735, 'Ice hill'],
 [790, 'High pass'],
 [815, 'Mountain rescue'],
 [860, 'High pass'],
 [890, 'Border gate'],
 [935, 'Mountain inn'],
 [1000, 'City limits'],
 [1060, 'Dead city'],
 [1115, 'City roadblock'],
 [1150, 'Market street'],
 [1205, 'Car park'],
 [1260, 'Police square'],
 [1330, 'Broken flyover'],
 [1390, 'Old town'],
 [1490, 'River bank'],
 [1530, 'Bridge fort'],
 [1610, 'The bridge']
];
export const placeAt = s => {
 let n = NAMES[0][1];
 for (const [a, b] of NAMES) {
  if (a > s) break;
  n = b;
 }
 return n;
};
