// The truck's coachwork: an old bonneted hauler, built part by part in model space (ground y 0, nose -z).
import {V, sin, cos, hypot, min, max, abs, PI, clamp, lerp, atan2, sqrt, sign, vn, rng, smooth} from './core.js';
import {Coach, ST, tint, rl, seq, spl, PIC} from './coach.js';
const R = rng(4171);
// smooth curve through 2D points: position and tangent at t 0..1
export const curve = pts => {
 const p = spl(pts, 8),
  n = p.length - 1;
 return t => {
  const q = clamp(t, 0, 1) * n,
   i = min(n - 1, q | 0),
   f = q - i,
   a = p[i],
   b = p[i + 1],
   l = hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / l, (b[1] - a[1]) / l];
 };
};
export const se = (a, p = 0.55) => sign(a) * abs(sin((a * PI) / 2)) ** p,
 sc = (a, p = 0.55) => abs(cos((a * PI) / 2)) ** p;
// ---- wheel, axis x, outside +x. Shared with the cars ----
export function wheel(k, r, w, o = {}) {
 const rr = o.rim || r * 0.55,
  h = w / 2,
  lug = o.lug ?? 1,
  tr = r - (lug ? 0.022 : 0.004),
  n = o.n || 34;
 k.use(ST.rubber);
 k.lathe(
  [
   [rr, -h * 0.72],
   [rr * 1.06, -h * 0.92, 0.2],
   [lerp(rr, r, 0.45), -h * 1.04],
   [lerp(rr, r, 0.78), -h * 1.02],
   [tr - 0.018, -h * 0.9, 0.4],
   [tr, -h * 0.7, 0.2],
   [tr, h * 0.7, 0.2],
   [tr - 0.018, h * 0.9, 0.4],
   [lerp(rr, r, 0.78), h * 1.02],
   [lerp(rr, r, 0.45), h * 1.04],
   [rr * 1.06, h * 0.92, 0.2],
   [rr, h * 0.72]
  ],
  n,
  0,
  0,
  0,
  0,
  0,
  -PI / 2,
  {cr: 0.2}
 );
 for (const q of [0.3, 0.62]) k.ring(h * 1.035, 0, 0, lerp(rr, r, q), 0.004, 0, PI / 2, 0, n, 4);
 if (lug === 1)
  for (let i = 0; i < 20; i++)
   for (const q of [-1, 1]) {
    const a = ((i + (q > 0 ? 0.5 : 0)) / 20) * PI * 2;
    k.bx(q * h * 0.52, cos(a) * (r - 0.012), sin(a) * (r - 0.012), h * 0.95, 0.026, r * 0.15, 0.006, a, q * 0.35);
    k.bx(q * h * 0.98, cos(a) * (r - 0.05), sin(a) * (r - 0.05), 0.018, 0.07, r * 0.13, 0.005, a);
   }
 else if (lug === 2) {
  for (let i = 0; i < 15; i++)
   for (const q of [-1, 1]) {
    const a = ((i + (q > 0 ? 0.5 : 0)) / 15) * PI * 2;
    k.bx(q * h * 0.56, cos(a) * (r + 0.004), sin(a) * (r + 0.004), h * 1.12, 0.06, r * 0.2, 0.01, a, q * 0.5);
    k.bx(q * h * 1.06, cos(a) * (r - 0.05), sin(a) * (r - 0.05), 0.035, 0.1, r * 0.17, 0.008, a);
   }
  k.use(ST.iron);
  for (let i = 0; i < 7; i++) {
   const a = ((i + 0.25) / 7) * PI * 2,
    ps = [];
   for (let j = 0; j <= 8; j++) {
    const t = (j / 8) * 2 - 1,
     rad = abs(t) > 0.8 ? r * 0.82 : r + 0.042;
    ps.push([t * h * 1.16, cos(a + t * 0.12) * rad, sin(a + t * 0.12) * rad]);
   }
   k.tube(ps, t => 0.011 + 0.004 * sin(t * 60), 5);
  }
  k.ring(h * 1.17, 0, 0, r * 0.8, 0.011, 0, PI / 2, 0, n, 5);
 } else
  for (let i = 0; i < 4; i++) {
   const q = (i - 1.5) / 2;
   k.ring(q * h * 0.85, 0, 0, r - 0.008, 0.012, 0, PI / 2, 0, n, 4);
  }
 const S = o.rs || ST.paint2,
  d = o.dish ?? 0.35 * h; // dished steel rim with real hand holes
 k.use(S);
 k.lathe(
  [
   [rr * 1.05, h * 0.8, 0.8],
   [rr * 1.05, h * 0.86, 0.9],
   [rr * 0.99, h * 0.86, 0.7],
   [rr * 0.955, h * 0.62, 0.1],
   [rr * 0.95, d + 0.012, 0.1],
   [rr * 0.9, d, 0.3]
  ],
  n,
  0,
  0,
  0,
  0,
  0,
  -PI / 2,
  {cr: 0.7, flip: true}
 );
 const m = o.holes || 6,
  rc = rr * 0.62,
  hx = q => d + ((0.05 * rr) / 0.27) * smooth(rr * 0.75, rr * 0.3, q);
 for (let i = 0; i < m; i++) {
  const a0 = (i / m) * PI * 2,
   A = (PI / m) * rc,
   map = (u, v) => {
    const a = a0 + u / rc;
    return [hx(v), cos(a) * v, sin(a) * v];
   };
  k.panel(
   map,
   [
    [-A, rr * 0.3],
    [A, rr * 0.3],
    [A, rr * 0.6],
    [A, rr * 0.93],
    [-A, rr * 0.93],
    [-A, rr * 0.6]
   ],
   {
    hole: rl(
     [
      [-A * 0.42, rr * 0.56],
      [A * 0.42, rr * 0.56],
      [A * 0.5, rr * 0.8],
      [-A * 0.5, rr * 0.8]
     ],
     rr * 0.1,
     2
    ),
    t: 0.012,
    b: 0.004,
    o: [1, 0, 0],
    max: 0.2,
    back: false
   }
  );
 }
 k.use(ST.iron);
 k.lathe(
  [
   [0, -h * 0.55],
   [rr * 0.86, -h * 0.55, 0.3],
   [rr * 0.86, -h * 0.1, 0.3],
   [rr * 0.4, -h * 0.05]
  ],
  18,
  0,
  0,
  0,
  0,
  0,
  -PI / 2
 );
 k.use(o.cap || ST.steel);
 const hh = hx(rr * 0.3);
 k.lathe(
  [
   [rr * 0.32, hh - 0.01],
   [rr * 0.3, hh + 0.012, 0.6],
   [rr * 0.2, hh + 0.018],
   [rr * 0.17, hh + 0.06, 0.7],
   [rr * 0.13, hh + 0.075, 0.8],
   [0, hh + 0.078]
  ],
  16,
  0,
  0,
  0,
  0,
  0,
  -PI / 2
 );
 k.use(ST.rusty);
 const nb = o.nuts || 6;
 for (let i = 0; i < nb; i++) {
  const a = ((i + 0.5) / nb) * PI * 2;
  k.bolt(hh + 0.012, cos(a) * rr * 0.245, sin(a) * rr * 0.245, 1, 0, 0, rr * 0.045);
 }
 return k;
}
export function jerry(k, x, y, z, s = ST.olive, ry = 0) {
 k.at(x, y, z, 0, ry, 0, () => {
  k.use(s);
  k.sheet(
   seq(-1, 1, 10),
   seq(-1, 1, 8),
   (u, v) => {
    const X = 0.17 * se(u, 0.4),
     Y = 0.225 * se(v, 0.35),
     e = (1 - abs(u) ** 6) * (1 - abs(v) ** 6);
    return [X, Y + 0.225, 0.07 * sqrt(max(0, e)) + 0.004 - 0.006 * (smooth(0.05, 0.0, abs(abs(X) - abs(Y) * 0.7)) * e)];
   },
   {t: 0, o: [0, 0, 1]}
  );
  k.sheet(
   seq(-1, 1, 10),
   seq(-1, 1, 8),
   (u, v) => {
    const X = 0.17 * se(u, 0.4),
     Y = 0.225 * se(v, 0.35),
     e = (1 - abs(u) ** 6) * (1 - abs(v) ** 6);
    return [X, Y + 0.225, -0.07 * sqrt(max(0, e)) - 0.004 + 0.006 * (smooth(0.05, 0.0, abs(abs(X) - abs(Y) * 0.7)) * e)];
   },
   {t: 0, o: [0, 0, -1]}
  );
  k.bx(0, 0.225, 0, 0.33, 0.44, 0.02, 0.01);
  for (const q of [-0.045, 0, 0.045])
   k.tube(
    [
     [-0.08, 0.44, q],
     [-0.07, 0.485, q],
     [0.05, 0.485, q],
     [0.06, 0.44, q]
    ],
    0.008,
    6
   );
  k.use(ST.steel);
  k.cyl(0.12, 0.455, 0, 0.03, 0.03, 0.04, 0, 0, -0.35, 10);
 });
}
export function crate(k, x, y, z, w, h, d, ry = 0) {
 k.at(x, y, z, 0, ry, 0, () => {
  const n = 3;
  for (const q of [-1, 1]) {
   for (let i = 0; i < n; i++) {
    k.use(i % 2 ? ST.wood : ST.wood3, {gl: 0});
    k.bx(0, (h * (i + 0.5)) / n, (q * d) / 2, w, h / n - 0.008, 0.018, 0.004, 0, 0, (R() - 0.5) * 0.008);
    k.use(i % 2 ? ST.wood2 : ST.wood, {gl: 2});
    k.bx((q * w) / 2, (h * (i + 0.5)) / n, 0, 0.018, h / n - 0.008, d, 0.004);
   }
   for (const e of [-1, 1]) {
    k.use(ST.wood2, {gl: 1});
    k.bx(e * (w / 2 - 0.03), h / 2, q * (d / 2 + 0.014), 0.06, h, 0.016, 0.004);
   }
  }
  for (let i = 0; i < 4; i++) {
   k.use(i % 2 ? ST.wood : ST.wood3, {gl: 0});
   k.bx(0, h, -d / 2 + (d * (i + 0.5)) / 4, w + 0.02, 0.018, d / 4 - 0.008, 0.004);
  }
  k.use(ST.iron);
  for (const e of [-1, 1])
   for (const q of [-1, 1])
    k.rivets([e * (w / 2 - 0.03), h * 0.1, q * (d / 2 + 0.022)], [e * (w / 2 - 0.03), h * 0.9, q * (d / 2 + 0.022)], 3, [0, 0, q], 0.006);
 });
}
export function drum(k, x, y, z, s = ST.rusty, r = 0.28, h = 0.86) {
 k.use(s);
 k.lathe(
  [
   [0, 0.02],
   [r - 0.02, 0.02],
   [r - 0.01, 0, 0.9],
   [r + 0.004, 0.012, 0.9],
   [r, 0.03, 0.4],
   [r, h * 0.32],
   [r + 0.014, h * 0.335, 0.8],
   [r, h * 0.35],
   [r, h * 0.65],
   [r + 0.014, h * 0.665, 0.8],
   [r, h * 0.68],
   [r, h - 0.03, 0.4],
   [r + 0.004, h - 0.012, 0.9],
   [r - 0.01, h, 0.9],
   [r - 0.022, h - 0.02, 0.4],
   [0, h - 0.022]
  ],
  22,
  x,
  y,
  z,
  0,
  0,
  0,
  {cr: 0.3}
 );
 k.use(ST.steel);
 k.cyl(x + r * 0.55, y + h - 0.01, z, 0.03, 0.03, 0.02);
 k.cyl(x - r * 0.6, y + h - 0.012, z + 0.02, 0.018, 0.018, 0.02);
}
export function tarp(k, x, y, z, w, h, d, s = ST.canvas, seed = 1, ry = 0) {
 k.use(s);
 k.at(x, y, z, 0, ry, 0, () =>
  k.sheet(
   seq(-1, 1, 16),
   seq(-1, 1, 16),
   (u, v) => {
    const e = (1 - abs(u) ** 3) * (1 - abs(v) ** 3),
     n = vn(u * 2.2 + seed * 9, v * 2.2 + 4) * 0.6 + vn(u * 5 + seed, v * 5) * 0.3 + vn(u * 11, v * 11 + seed) * 0.1,
     f = 1 + 0.14 * (vn(u * 3 + seed, v * 3 + 20) - 0.5);
    return [((u * w) / 2) * f, h * e ** 0.4 * (0.55 + 0.75 * n) + 0.012, ((v * d) / 2) * f];
   },
   {t: 0, o: [0, 1, 0]}
  )
 );
}
const strap = (k, pts, w = 0.04) => {
 const c = pts;
 for (let i = 0; i < c.length - 1; i++) {
  const a = c[i],
   b = c[i + 1],
   l = hypot(b[0] - a[0], b[1] - a[1]);
  k.bx((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2], l + 0.006, 0.006, w, 0.002, 0, 0, atan2(b[1] - a[1], b[0] - a[0]));
 }
};
// ---- shape of the cab ----
export const X1 = y => (y < 1.58 ? 1.085 - 0.05 * ((1.3 - y) / 0.5) ** 2 : 1.069 - 0.094 * ((y - 1.58) / 0.85) ** 1.3);
// the bonnet swells in the middle, as if the engine under it had grown
const puffed = z => sin(PI * clamp((-1.36 - z) / 1.76, 0, 1)) ** 0.8,
 hw = z => {
  const t = clamp((-1.36 - z) / 1.76, 0, 1.05);
  return 0.84 - 0.375 * t ** 1.15 + 0.05 * puffed(z);
 },
 hy = z => lerp(1.515, 1.445, smooth(-1.3, -3.2, z)) + 0.095 * puffed(z),
 HB = 1.135;
const MUST = tint(ST.paint, '#c98f22'),
 CRM = tint(ST.paint, '#cdbd92'),
 ORG = tint(ST.paint, '#b4481a'),
 LAMPZ = 1.42;
// like k.at, but larger or smaller
const sat = (k, x, y, z, rx, q, f) => {
 const o = k.x;
 k.x = new V.Matrix4().compose(new V.Vector3(x, y, z), new V.Quaternion().setFromEuler(new V.Euler(rx, 0, 0)), new V.Vector3(q, q, q));
 f();
 k.x = o;
};
const hood = (a, z) => {
 const w = hw(z),
  x = w * se(a, 0.58);
 return [x, HB + (hy(z) - HB) * sc(a, 0.58) + 0.014 * Math.exp(-((x / 0.035) ** 2)), z];
};
const zDoor = y => (y < 1.58 ? -1.055 : lerp(-1.055, -0.72, (y - 1.58) / 0.8)),
 RK = 0.37,
 wsZ = x => 0.05 * (x / 0.96) ** 4,
 ws = (x, v) => [x, 1.995 + v * cos(RK), -1.1 + v * sin(RK) + wsZ(x)];
export const PANE = ws;
// glow slots: 1 lampR 2 lampL 3 tailR 4 tailL 5 windscreen 6 dials 7 8 9 warning lamps 10 search light 11 roof bar 12 radio 13 side markers
export function truckBody() {
 const b = new Coach(),
  n = new Coach(),
  h = new Coach(),
  e = new Coach(),
  dR = new Coach(),
  dL = new Coach(),
  g = new Coach(),
  P = ST.paint,
  INN = ST.inner;
 n.dn = 0;
 e.dn = 0;
 // ---------------- frame, springs, driveline ----------------
 b.dn = 0;
 b.use(ST.frame);
 b.mirror(() => {
  b.bx(0.45, 0.7, 0.95, 0.022, 0.2, 8.5, 0.004);
  b.bx(0.418, 0.795, 0.95, 0.075, 0.014, 8.5, 0.003);
  b.bx(0.418, 0.605, 0.95, 0.075, 0.014, 8.5, 0.003);
  b.rivets([0.463, 0.76, -3], [0.463, 0.76, 5.1], 26, [1, 0, 0], 0.01);
  for (const [z, l] of [
   [-2.3, 0.62],
   [3.3, 0.74]
  ]) {
   for (let i = 0; i < 6; i++) {
    const L = l * (1 - i * 0.14);
    b.use(i % 2 ? ST.iron : ST.frame);
    b.sheet(seq(-1, 1, 8), [-1, 1], (u, v) => [0.56 + v * 0.034, 0.56 - 0.017 * i + 0.1 * u * u * (L / l) ** 2, z + u * L], {t: 0.012, b: 0.003, o: [0, 1, 0]});
   }
   b.use(ST.iron);
   for (const q of [-0.09, 0.09])
    b.tube(
     [
      [0.525, 0.44, z + q],
      [0.525, 0.6, z + q],
      [0.595, 0.6, z + q],
      [0.595, 0.44, z + q]
     ],
     0.009,
     6
    );
   b.bx(0.56, 0.43, z, 0.1, 0.02, 0.26, 0.004);
   b.cyl(0.54, 0.665, z - l, 0.035, 0.035, 0.1, 0, 0, PI / 2, 10);
   b.bx(0.5, 0.69, z + l, 0.06, 0.12, 0.07, 0.01);
   b.use(ST.black);
   b.cyl(0.6, 0.72, z + 0.24, 0.035, 0.035, 0.28, 0.35, 0, 0.12, 10);
   b.use(ST.steel);
   b.cyl(0.62, 0.58, z + 0.27, 0.018, 0.018, 0.24, 0.35, 0, 0.12, 8);
  }
 });
 b.use(ST.frame);
 for (const z of [-3, -1.2, 0.6, 2.2, 4.2, 5.1]) b.bx(0, 0.7, z, 0.86, 0.14, 0.09, 0.01);
 b.use(ST.iron);
 b.rb = 0;
 b.lathe(
  [
   [0.0, -0.35],
   [0.13, -0.33, 0.4],
   [0.17, -0.18, 0.3],
   [0.17, 0.1, 0.3],
   [0.11, 0.3, 0.4],
   [0.08, 0.38],
   [0, 0.38]
  ],
  14,
  0,
  0.72,
  -0.75,
  PI / 2
 );
 b.cyl(0, 0.6, 1.3, 0.045, 0.045, 3.4, PI / 2 - 0.03, 0, 0, 10);
 b.cyl(0, 0.66, -0.2, 0.07, 0.07, 0.14, PI / 2);
 b.cyl(0, 0.54, 2.9, 0.075, 0.06, 0.16, PI / 2);
 b.use(ST.rusty);
 b.tube(
  [
   [0.3, 0.62, -1.6],
   [0.33, 0.56, -0.6],
   [0.34, 0.55, 0.8],
   [0.62, 0.56, 1.2],
   [1.0, 0.6, 1.42],
   [1.13, 0.78, 1.45]
  ],
  0.04,
  8,
  {sm: 3}
 );
 b.tube(
  [
   [-0.3, 0.62, -1.6],
   [-0.33, 0.56, -0.6],
   [-0.34, 0.55, 0.8],
   [-0.62, 0.56, 1.2],
   [-1.0, 0.6, 1.42],
   [-1.13, 0.78, 1.45]
  ],
  0.04,
  8,
  {sm: 3}
 );
 b.cyl(0.34, 0.55, 0.1, 0.1, 0.1, 0.7, PI / 2, 0, 0, 14);
 // ---------------- nose ----------------
 b.dn = 1;
 b.use(P);
 const sh = rl(
   [
    [-0.41, 0.79],
    [0.41, 0.79],
    [0.475, 1.05],
    [0.47, 1.3],
    [0.36, 1.44],
    [0, 1.475, 0.3],
    [-0.36, 1.44],
    [-0.47, 1.3],
    [-0.475, 1.05]
   ],
   0.12,
   3
  ),
  sm = (x, y) => [x, y, -3.215 + 0.28 * x * x + 0.05 * (y - 1.1)];
 b.panel(sm, sh, {
  hole: rl(
   [
    [-0.33, 0.87],
    [0.33, 0.87],
    [0.39, 1.08],
    [0.385, 1.26],
    [0.28, 1.365],
    [-0.28, 1.365],
    [-0.385, 1.26],
    [-0.39, 1.08]
   ],
   0.07,
   3
  ),
  t: 0.11,
  b: 0.016,
  o: [0, 0, -1]
 });
 b.use(ST.worn);
 for (let i = 0; i < 11; i++) {
  const x = -0.35 + i * 0.07,
   t = 1.375 - 0.09 * (abs(x) / 0.35) ** 3,
   q = 0.865 + 0.05 * (abs(x) / 0.4) ** 3;
  b.tube(
   seq(0, 1, 4).map(u => {
    const y = lerp(q, t, u),
     p = sm(x, y);
    return [x, y, p[2] + 0.022 - 0.03 * sin(u * PI)];
   }),
   0.0085,
   6
  );
 }
 b.bx(0, 1.11, -3.2, 0.74, 0.035, 0.02, 0.006);
 b.dn = 0;
 b.use(ST.black);
 b.bx(0, 1.1, -3.06, 0.8, 0.6, 0.05, 0.01);
 for (let i = 0; i < 26; i++) b.bx(-0.375 + i * 0.03, 1.1, -3.092, 0.004, 0.56, 0.012, 0.001);
 b.dn = 1;
 b.use(ST.brass);
 b.lathe(
  [
   [0, -0.012],
   [0.05, -0.012, 0.8],
   [0.052, 0, 1],
   [0.04, 0.008, 0.3],
   [0, 0.012]
  ],
  18,
  0,
  1.42,
  -3.222,
  -PI / 2 + 0.06
 );
 b.use(ST.chrome);
 b.lathe(
  [
   [0.03, 0, 0.5],
   [0.034, 0.02, 0.8],
   [0.02, 0.035, 0.5],
   [0, 0.037]
  ],
  12,
  0,
  1.482,
  -3.1
 ); // badge, filler cap
 b.use(ST.iron);
 b.mirror(() =>
  b.tube(
   [
    [0.3, 1.35, -3.02],
    [0.3, 1.42, -2.9],
    [0.24, 1.36, -2.75]
   ],
   0.02,
   6,
   {sm: 3}
  )
 );
 b.mirror(() => {
  // side of the engine bay with louvres, mudguard, lamp bowl
  b.use(P);
  b.sheet(seq(-3.1, -1.395, 11), seq(0.9, HB - 0.006, 2), (z, y) => [hw(z) - 0.004 + (HB - y) * 0.12, y, z], {t: 0.014, o: [1, 0, 0], in: ST.black});
  for (let i = 0; i < 11; i++) {
   const z = -2.75 + i * 0.1,
    x = hw(z) + 0.004 + 0.008;
   b.bx(x, 1.035, z, 0.016, 0.13, 0.05, 0.006, 0, 0.22 + 0.32);
  }
  b.use(ST.chrome);
  b.tube(
   [
    [hw(-2.9) + 0.012, 1.13, -2.95],
    [hw(-2.9) + 0.035, 1.13, -2.93],
    [hw(-2.85) + 0.035, 1.13, -2.85],
    [hw(-2.83) + 0.01, 1.13, -2.83]
   ],
   0.007,
   6
  );
  b.use(P);
  const c = curve([
    [-3.235, 0.7],
    [-3.24, 0.86],
    [-3.17, 1.02],
    [-2.98, 1.13],
    [-2.65, 1.19],
    [-2.3, 1.2],
    [-1.95, 1.155],
    [-1.68, 1.0],
    [-1.5, 0.8],
    [-1.37, 0.635]
   ]),
   wv = [0, 0.14, 0.3, 0.46, 0.62, 0.74, 0.83, 0.9, 0.95, 0.985, 1],
   F = (u, w) => {
    const [z, y, tz, ty] = c(u),
     nz = ty,
     ny = -tz,
     s = nz * (z + 2.3) + ny * (y - 0.5) > 0 ? 1 : -1,
     xi = hw(z) - 0.03 + 0.02 * smooth(0.7, 1, u),
     d = -0.2 * (1 - sqrt(max(0, 1 - w ** 3.4))) + 0.012 * sin(w * PI);
    const B = d + 0.105 * sin(PI * min(1, u * 1.03)) * smooth(0, 0.4, w);
    return [lerp(xi, 1.31 + 0.075 * sin(PI * u), w), y + ny * s * B, z + nz * s * B];
   };
  b.sheet(seq(0, 1, 22), wv, F, {t: 0.016, in: ST.frame, o: p => [0.25, p[1] - 0.45, p[2] + 2.3]});
  b.tube(
   seq(0, 1, 22).map(u => {
    const p = F(u, 1);
    return [p[0] - 0.004, p[1], p[2]];
   }),
   0.011,
   6,
   {w: 0.6}
  );
  b.use(ST.iron);
  b.rivets([0.72, 1.315, -2.6], [0.76, 1.315, -2.1], 5, [0, 1, 0], 0.01);
  b.use(ST.iron);
  b.cyl(0.72, 1.16, -2.95, 0.05, 0.07, 0.2);
  sat(b, 0.72, 1.36, -3.03, -PI / 2, LAMPZ, () => {
   b.use(P);
   b.lathe(
    [
     [0, -0.2],
     [0.05, -0.195],
     [0.11, -0.15],
     [0.15, -0.08],
     [0.166, 0.0],
     [0.17, 0.05, 0.5]
    ],
    22,
    0,
    0,
    0,
    0,
    0,
    0,
    {cr: -1}
   );
   b.use(ST.chrome);
   b.ring(0, 0.052, 0, 0.164, 0.013, PI / 2, 0, 0, 24, 6);
   b.lathe(
    [
     [0, -0.09],
     [0.05, -0.08],
     [0.1, -0.045],
     [0.135, 0],
     [0.153, 0.05]
    ],
    22,
    0,
    0,
    0,
    0,
    0,
    0,
    {cr: -1, flip: true}
   );
   b.use(ST.bulb, {gl: 1});
   b.sph(0, -0.03, 0, 0.026, 1.2, 8);
   b.use(ST.iron);
   b.bx(0, 0.02, 0.0, 0.3, 0.003, 0.006, 0.001);
   g.use(ST.chrome, {gl: 1});
   sat(g, 0.72, 1.36, -3.03, -PI / 2, LAMPZ, () =>
    g.lathe(
     [
      [0.157, 0.052, 0.4],
      [0.14, 0.075, 0.1],
      [0.09, 0.094],
      [0.045, 0.1],
      [0, 0.102]
     ],
     22,
     0,
     0,
     0,
     0,
     0,
     0,
     {cr: -1}
    )
   );
  });
  b.use(ST.iron);
  b.bx(1.13, 1.255, -2.9, 0.05, 0.03, 0.07, 0.008);
  b.use(ST.amber, {gl: 13});
  b.sph(1.13, 1.29, -2.91, 0.045, 0.9, 10); // side marker
 }, 1);
 // the glass coach was only given the right lens; mirror it by hand
 {
  const m = g.P.length / 3,
   q = g.I.length;
  for (let i = 0; i < m; i++) {
   g.P.push(-g.P[i * 3], g.P[i * 3 + 1], g.P[i * 3 + 2]);
   g.N.push(-g.N[i * 3], g.N[i * 3 + 1], g.N[i * 3 + 2]);
   for (let j = 0; j < 4; j++) {
    g.C.push(g.C[i * 4 + j]);
    g.M.push(j === 3 ? 2 : g.M[i * 4 + j]);
   }
   g.T.push(-1, -1);
   g.D.push(0);
  }
  for (let i = 0; i < q; i += 3) g.I.push(g.I[i] + m, g.I[i + 2] + m, g.I[i + 1] + m);
 }
 // bumper, winch cradle, tow hooks, plate. Two great welded ends with warning stripes, and a push bar
 b.use(ST.brass);
 b.cyl(0, 1.53, -3.13, 0.05, 0.035, 0.1);
 b.sph(0, 1.6, -3.13, 0.055, 1, 10);
 b.mirror(() => {
  b.use(ST.bone);
  b.tube(
   seq(0, 1, 14).map(t => {
    const a = 0.4 + t * 4.6,
     q = 0.125 - 0.06 * t;
    return [0.05 + 0.12 * t + 0.04, 1.6 + sin(a) * q - 0.02, -3.12 + 0.05 - cos(a) * q];
   }),
   t => 0.036 * (1 - t * 0.8),
   8
  );
 }); // the ram on the radiator
 b.mirror(() => {
  b.use(ST.iron);
  b.bx(0.97, 0.66, -3.47, 0.68, 0.36, 0.24, 0.06, 0, -0.1);
  b.use(MUST);
  b.bx(0.97, 0.66, -3.592, 0.62, 0.29, 0.012, 0.004, 0, -0.1);
  b.use(ST.black);
  for (let i = 0; i < 4; i++) b.bx(0.76 + i * 0.14, 0.66, -3.612 + i * 0.0135, 0.055, 0.3, 0.012, 0.003, 0, -0.1, 0.5);
  b.use(ST.steel);
  for (const x of [0.68, 1.26]) for (const y of [0.53, 0.79]) b.bolt(x, y, -3.625 + (x - 0.68) * 0.1, 0, 0, -1, 0.022);
  b.use(ST.steel);
  b.tube(
   [
    [0.46, 0.72, -3.55],
    [0.47, 1.0, -3.6],
    [0.4, 1.17, -3.58],
    [0.2, 1.2, -3.59],
    [0, 1.2, -3.6]
   ],
   0.04,
   9,
   {sm: 4}
  );
  b.use(ST.rusty);
  b.bx(0.47, 0.74, -3.55, 0.14, 0.12, 0.12, 0.015);
 });
 b.use(ST.iron);
 b.sheet(
  seq(-1, 1, 16),
  [0, 0.25, 0.5, 0.75, 1],
  (x, v) => [x * 1.22, 0.53 + v * 0.25, -3.5 + 0.16 * max(0, abs(x) - 0.72) ** 1.4 + 0.02 * (abs(v - 0.5) > 0.4 ? 1 : 0)],
  {t: 0.03, o: [0, 0, -1]}
 );
 b.bx(0, 0.655, -3.42, 2.2, 0.22, 0.06, 0.01);
 b.mirror(() => {
  b.use(ST.frame);
  b.bx(0.45, 0.7, -3.38, 0.1, 0.18, 0.22, 0.01);
  b.use(ST.red);
  b.tube(
   [
    [0.62, 0.68, -3.5],
    [0.62, 0.68, -3.58],
    [0.62, 0.62, -3.62],
    [0.62, 0.56, -3.58],
    [0.62, 0.57, -3.54]
   ],
   0.018,
   7,
   {sm: 3}
  );
  b.use(ST.iron);
  b.rivets([0.8, 0.58, -3.505], [0.8, 0.74, -3.505], 2, [0, 0, -1], 0.016);
  b.rivets([0.5, 0.58, -3.5], [0.5, 0.74, -3.5], 2, [0, 0, -1], 0.016);
  b.bx(0.36, 0.8, -3.55, 0.02, 0.24, 0.26, 0.005);
  b.use(ST.steel);
  b.tube(
   [
    [0.36, 0.88, -3.44],
    [0.36, 1.0, -3.46],
    [0.2, 1.02, -3.47],
    [0, 1.02, -3.475]
   ],
   0.022,
   8,
   {sm: 3}
  );
 });
 b.use(ST.iron);
 b.bx(0, 0.665, -3.56, 0.74, 0.02, 0.24, 0.005);
 b.use(ST.paint2);
 b.pic(0, 0.56, -3.535, 0.42, 0.12, 0, PI, 0.04, PIC.p0, 1);
 // ---------------- bonnet (thrown off in one piece) ----------------
 h.use(P);
 const av = [-1, -0.93, -0.84, -0.74, -0.62, -0.5, -0.36, -0.22, -0.1, -0.045, 0, 0.045, 0.1, 0.22, 0.36, 0.5, 0.62, 0.74, 0.84, 0.93, 1];
 h.sheet(av, seq(-3.105, -1.392, 11), (a, z) => hood(a, z), {t: 0.018, b: 0.008, in: ST.primer, o: p => [p[0] * 0.6, 1, 0]});
 h.use(CRM);
 for (const q of [-1, 1])
  h.sheet(
   [0.1 * q, 0.17 * q, 0.24 * q].sort((a, b) => a - b),
   seq(-3.08, -1.42, 9),
   (a, z) => {
    const p = hood(a, z);
    return [p[0] * 1.004, p[1] + 0.007, p[2]];
   },
   {t: 0.005, b: 0.002, o: [0, 1, 0]}
  );
 h.use(ORG);
 for (const q of [-1, 1])
  h.sheet(
   [0.27 * q, 0.3 * q].sort((a, b) => a - b),
   seq(-3.08, -1.42, 9),
   (a, z) => {
    const p = hood(a, z);
    return [p[0] * 1.004, p[1] + 0.007, p[2]];
   },
   {t: 0.005, b: 0.002, o: [0, 1, 0]}
  );
 h.use(ST.worn);
 h.tube(
  seq(-3.1, -1.4, 8).map(z => [0, hy(z) + 0.016, z]),
  0.006,
  6
 );
 h.use(ST.iron);
 h.mirror(() => {
  for (const z of [-1.75, -2.7]) h.bx(hw(z) - 0.03, HB + 0.09, z, 0.02, 0.05, 0.06, 0.005, 0, 0, -0.2);
  h.bx(0.12, hy(-1.42) + 0.004, -1.42, 0.1, 0.012, 0.07, 0.004);
 });
 h.use(MUST);
 h.sheet(
  seq(-0.62, -0.36, 3),
  seq(-2.35, -1.85, 4),
  (a, z) => {
   const p = hood(a, z);
   return [p[0] * 1.003, p[1] + 0.007, p[2]];
  },
  {t: 0.006, b: 0.002, o: [0, 1, 0]}
 );
 h.use(ST.iron);
 for (const [a, z] of [
  [-0.59, -2.31],
  [-0.39, -2.31],
  [-0.59, -1.89],
  [-0.39, -1.89]
 ]) {
  const p = hood(a, z);
  h.bolt(p[0], p[1] + 0.008, z, -0.2, 1, 0, 0.011);
 }
 // ---------------- cowl and cab ----------------
 b.use(P);
 const base = a => {
  const q = abs(a),
   s = sign(a);
  return q < 0.84
   ? [(a / 0.84) * 0.955, 1.552, -1.272 + wsZ((a / 0.84) * 0.955)]
   : [s * lerp(0.955, 1.066, (q - 0.84) / 0.16), lerp(1.552, 1.578, (q - 0.84) / 0.16), lerp(-1.222, -1.06, ((q - 0.84) / 0.16) ** 1.4)];
 };
 b.sheet(
  [-1, -0.95, -0.9, -0.84, -0.76, -0.62, -0.45, -0.22, 0, 0.22, 0.45, 0.62, 0.76, 0.84, 0.9, 0.95, 1],
  seq(0, 1, 4),
  (a, v) => {
   const p = hood(a, -1.382),
    q = base(a);
   p[1] -= 0.006;
   const s = v ** 0.8;
   return [lerp(p[0], q[0], s), lerp(p[1], q[1], v) + 0.012 * sin(v * PI), lerp(p[2], q[2], v)];
  },
  {t: 0.012, o: p => [p[0] * 0.8, 1, -0.6]}
 );
 b.mirror(() => {
  b.use(P);
  b.sheet(
   seq(0, 1, 4),
   seq(0, 1, 6),
   (u, v) => {
    const y = lerp(lerp(0.64, 0.78, u), lerp(HB - 0.006, 1.576, u), v);
    return [lerp(0.845 - (HB - y) * -0.02, X1(y), sin((u * PI) / 2) ** 0.85), y, lerp(-1.386, -1.062, u)];
   },
   {t: 0.014, o: [1, 0, -0.4]}
  );
  b.use(ST.black);
  for (let i = 0; i < 5; i++) b.bx(0.35 + i * 0.06, 1.549, -1.316, 0.035, 0.008, 0.05, 0.002, 0.5);
  // windscreen half frame, pillar, roof gutter
  b.use(P);
  b.panel(
   ws,
   rl(
    [
     [0, -0.485],
     [0.965, -0.485],
     [0.93, 0.47],
     [0, 0.47]
    ],
    [0, 0, 0, 0][0] || 0.02
   ),
   {
    hole: rl(
     [
      [0.024, -0.425],
      [0.905, -0.425],
      [0.875, 0.4],
      [0.024, 0.4]
     ],
     0.05
    ),
    t: 0.045,
    b: 0.008,
    o: [0, 0.3, -1],
    c: [0.45, 0]
   }
  );
  b.use(ST.plast);
  b.tube(
   [
    ...rl(
     [
      [0.024, -0.425],
      [0.905, -0.425],
      [0.875, 0.4],
      [0.024, 0.4]
     ],
     0.05
    ).map(([x, v]) => {
     const p = ws(x, v);
     return [p[0], p[1] + 0.004, p[2] - 0.003];
    })
   ],
   0.009,
   5,
   {closed: true}
  );
  b.use(P);
  b.sheet(
   seq(0, 1, 4),
   seq(0, 1, 7),
   (u, v) => {
    const y = lerp(1.56, 2.425, v),
     f = ws(lerp(0.965, 0.93, v), lerp(-0.47, 0.472, v)),
     x = X1(y);
    return [lerp(f[0], x, sin((u * PI) / 2)), y, lerp(f[2], zDoor(y) - 0.012, 1 - cos((u * PI) / 2) ** 0.9)];
   },
   {t: 0.03, o: [1, 0, -1]}
  );
  b.use(ST.iron);
  b.tube(
   [
    [0.97, 1.6, -1.16],
    [0.985, 2.4, -0.83],
    [0.99, 2.437, -0.74],
    [0.99, 2.44, 0.2],
    [0.985, 2.438, 1.2]
   ],
   0.012,
   6
  );
  // rear quarter with its corner and little window
  b.use(P);
  const zc = 1.15,
   rc = 0.13,
   L1 = zc,
   L2 = zc + (rc * PI) / 2,
   qm = (u, y) => {
    const x = X1(y);
    if (u < L1) return [x, y, u];
    if (u < L2) {
     const t = (u - L1) / rc;
     return [x - rc + rc * cos(t), y, zc + rc * sin(t)];
    }
    return [x - rc - (u - L2), y, zc + rc];
   };
  b.panel(
   qm,
   rl(
    [
     [0.545, 0.8],
     [L2 + 0.2, 0.8],
     [L2 + 0.2, 1.3],
     [L2 + 0.2, 1.6],
     [L2 + 0.2, 2.43],
     [L2, 2.43],
     [L1, 2.43],
     [0.545, 2.43],
     [0.545, 1.58],
     [0.545, 1.2]
    ],
    0.01,
    1
   ),
   {
    hole: rl(
     [
      [0.655, 1.74],
      [1.06, 1.74],
      [1.06, 2.27],
      [0.655, 2.27]
     ],
     0.09
    ),
    t: 0.03,
    o: [1, 0, 0.4],
    in: INN
   }
  );
  b.use(ST.plast);
  b.tube(
   rl(
    [
     [0.655, 1.74],
     [1.06, 1.74],
     [1.06, 2.27],
     [0.655, 2.27]
    ],
    0.09
   ).map(([z, y]) => [X1(y) + 0.002, y, z]),
   0.009,
   5,
   {closed: true}
  );
  g.use(ST.plast);
  b.use(P);
  b.bx(1.035, 0.79, -0.24, 0.05, 0.1, 1.62, 0.012);
  b.use(P);
  b.sheet(seq(0.552, 1.1, 4), [0, 0.5, 1], (z, v) => [X1(1.62) + 0.004 + 0.012 * sin(v * PI), 1.592 + v * 0.03, z], {t: 0, o: [1, 0, 0]}); // sill
  // running board, step, tank side
  b.use(ST.iron);
  b.bx(1.15, 0.625, -0.05, 0.32, 0.03, 2.66, 0.006);
  b.bx(1.305, 0.605, -0.05, 0.012, 0.07, 2.66, 0.004);
  b.use(ST.rubber);
  for (let i = 0; i < 9; i++) b.bx(1.03 + i * 0.031, 0.645, -0.05, 0.012, 0.012, 2.5, 0.003);
  b.use(ST.frame);
  for (const z of [-1.1, 0, 1.1])
   b.tube(
    [
     [0.46, 0.66, z],
     [0.9, 0.56, z],
     [1.25, 0.6, z]
    ],
    0.02,
    6
   );
  // the step under the door: an open box of plate, welded to the running board
  b.use(ST.iron);
  for (const z of [-0.6, -0.1]) b.bx(1.17, 0.49, z, 0.24, 0.26, 0.014, 0.004);
  b.bx(1.056, 0.49, -0.35, 0.014, 0.26, 0.5, 0.004);
  b.bx(1.175, 0.37, -0.35, 0.25, 0.026, 0.514, 0.006);
  b.use(ST.rubber);
  for (let i = 0; i < 4; i++) b.bx(1.1 + i * 0.05, 0.387, -0.35, 0.022, 0.01, 0.44, 0.003);
  // mirrors on their arms
  b.use(ST.iron);
  b.tube(
   [
    [1.05, 1.63, -1.12],
    [1.2, 1.72, -1.1],
    [1.345, 1.78, -1.085]
   ],
   0.011,
   6,
   {sm: 3}
  );
  b.tube(
   [
    [0.99, 2.36, -0.9],
    [1.2, 2.32, -1.03],
    [1.345, 2.24, -1.085]
   ],
   0.011,
   6,
   {sm: 3}
  );
  b.tube(
   [
    [1.345, 1.72, -1.085],
    [1.345, 2.3, -1.085]
   ],
   0.011,
   6
  );
  b.use(ST.black);
  b.at(1.35, 2.02, -1.04, 0, -0.24, 0, () => {
   b.panel(
    (x, y) => [x, y, -0.012 * (1 - (x / 0.1) ** 2) - 0.02],
    rl(
     [
      [-0.095, -0.185],
      [0.095, -0.185],
      [0.095, 0.185],
      [-0.095, 0.185]
     ],
     0.035
    ),
    {t: 0.035, b: 0.01, o: [0, 0, -1]}
   );
   b.use(ST.chrome);
   b.panel(
    (x, y) => [x, y, 0.018],
    rl(
     [
      [-0.082, -0.17],
      [0.082, -0.17],
      [0.082, 0.17],
      [-0.082, 0.17]
     ],
     0.03
    ),
    {t: 0, o: [0, 0, 1], back: false}
   );
  });
  b.use(ST.iron);
  for (const y of [1.05, 1.44]) b.cyl(X1(y) + 0.012, y, -1.08, 0.02, 0.02, 0.12, 0, 0, 0, 10); // hinge pins
  // stacks with their heat shields
  b.dn = 0;
  b.use(ST.rusty);
  b.tube(
   [
    [1.13, 0.7, 1.45],
    [1.13, 1.4, 1.45],
    [1.13, 2.95, 1.45],
    [1.13, 3.06, 1.47],
    [1.12, 3.15, 1.55]
   ],
   t => 0.055,
   14,
   {sm: 4}
  );
  b.use(ST.black);
  b.cyl(1.12, 3.152, 1.552, 0.046, 0.046, 0.004, 0.72, 0, 0, 14);
  b.use(ST.rusty);
  b.ring(1.12, 3.152, 1.552, 0.051, 0.006, -0.85, 0, 0, 16, 6);
  b.use(ST.worn);
  b.lathe(
   [
    [0.088, -0.55, 0.8],
    [0.088, 0.55, 0.8]
   ],
   16,
   1.13,
   1.78,
   1.45
  );
  for (let i = 0; i < 7; i++)
   for (let j = 0; j < 7; j++) {
    const a = -0.9 + j * 0.3 + (i % 2) * 0.15;
    b.use(ST.black);
    b.bx(1.13 + cos(a) * 0.0885, 1.33 + i * 0.15, 1.45 - sin(a) * 0.0885, 0.002, 0.075, 0.018, 0.0008, 0, a);
   }
  b.use(ST.iron);
  for (const y of [1.25, 2.3]) b.ring(1.13, y, 1.45, 0.09, 0.009, PI / 2, 0, 0, 18, 5);
  b.bx(1.05, 2.3, 1.42, 0.12, 0.03, 0.03, 0.005);
  b.dn = 1;
 });
 b.use(CRM);
 const RX = 0.988,
  rf = (a, c) => {
   const x = RX * se(a, 0.62),
    t = se(c, 0.55),
    zz = 0.155 + t * 1.125,
    h = max(0, 1 - abs(se(a, 0.62)) ** 3.2) ** 0.5 * max(0, 1 - abs(t) ** 6) ** 0.5;
   return [x, 2.432 + 0.165 * h, zz];
  },
  ra = [-1, -0.94, -0.86, -0.77, -0.66, -0.52, -0.36, -0.18, 0, 0.18, 0.36, 0.52, 0.66, 0.77, 0.86, 0.94, 1];
 b.sheet(ra, ra, rf, {t: 0.022, in: ST.cloth, o: p => [p[0] * 0.35, 1, (p[2] - 0.155) * 0.3]});
 b.use(ST.iron);
 b.mirror(() => {
  b.rivets([0.93, 2.505, -0.7], [0.93, 2.505, 1.05], 10, [0.6, 1, 0], 0.008);
 });
 b.use(ORG);
 b.sheet(seq(-1, 1, 14), seq(0, 1, 4), (x, v) => [x * 0.95, 2.505 - 0.075 * v * v - 0.02 * x ** 4, -0.93 - 0.27 * v + 0.07 * x * x], {
  t: 0.014,
  o: [0, 1, -0.3],
  in: ST.black
 });
 b.use(ST.iron);
 for (const x of [-0.85, 0, 0.85]) b.bx(x, 2.46, -0.99, 0.018, 0.05, 0.16, 0.004, 0.2);
 // back wall and window with bars
 b.use(P);
 const ry = [0.8, 1.1, 1.4, 1.7, 2.0, 2.43],
  rx = y => X1(y) - 0.13 - 0.2 + 0.004;
 b.panel(
  (x, y) => [x, y, 1.28],
  [
   ...ry.map(y => [rx(y), y]),
   ...ry
    .slice()
    .reverse()
    .map(y => [-rx(y), y])
  ],
  {
   hole: rl(
    [
     [-0.5, 1.76],
     [0.5, 1.76],
     [0.5, 2.22],
     [-0.5, 2.22]
    ],
    0.07
   ),
   t: 0.03,
   o: [0, 0, 1],
   in: INN
  }
 );
 b.use(ST.iron);
 for (let i = 0; i < 7; i++)
  b.tube(
   [
    [-0.42 + i * 0.14, 1.72, 1.3],
    [-0.42 + i * 0.14, 2.26, 1.3]
   ],
   0.008,
   6
  );
 b.bx(0, 1.72, 1.3, 1.08, 0.03, 0.02, 0.005);
 b.bx(0, 2.26, 1.3, 1.08, 0.03, 0.02, 0.005);
 // wipers
 b.use(ST.plast);
 for (const [x] of [[-0.5], [0.36]]) {
  const p = ws(x, -0.44),
   q = ws(x + 0.33, -0.36),
   m = ws(x + 0.02, -0.4);
  b.cyl(p[0], p[1] - 0.02, p[2] - 0.03, 0.016, 0.016, 0.04, -1);
 } // the blades move, so the glass shader draws them
 g.dn = 0;
 g.use(ST.plast);
 g.mirror(() => g.sheet([0.66, 0.86, 1.055], [1.745, 2, 2.265], (z, y) => [X1(y) - 0.012, y, z], {t: 0, o: [1, 0, 0]}));
 // roof rack and light cargo
 b.dn = 0;
 b.use(ST.iron);
 b.tube(
  rl(
   [
    [-0.86, -0.78],
    [0.86, -0.78],
    [0.86, 1.12],
    [-0.86, 1.12]
   ],
   0.12,
   4
  ).map(([x, z]) => [x, 2.675, z]),
  0.014,
  7,
  {closed: true}
 );
 for (const z of [-0.4, -0.0, 0.4, 0.8])
  b.tube(
   [
    [-0.86, 2.655, z],
    [0.86, 2.655, z]
   ],
   0.01,
   6
  );
 b.mirror(() => {
  for (const z of [-0.7, 0.2, 1.05])
   b.tube(
    [
     [0.86, 2.68, z],
     [0.88, 2.55, z]
    ],
    0.011,
    6
   );
 });
 b.use(ST.canvas);
 b.lathe(
  seq(-0.55, 0.55, 14).map((q, i) => [0.088 + 0.012 * sin(i * 2.1) + 0.006 * sin(i * 4.7), q, 0.1]),
  14,
  -0.22,
  2.76,
  0.86,
  0,
  0,
  PI / 2,
  {cr: -1}
 );
 b.lathe(
  [
   [0, -0.556],
   [0.05, -0.553],
   [0.088, -0.55, 0.5]
  ],
  14,
  -0.22,
  2.76,
  0.86,
  0,
  0,
  PI / 2
 );
 b.lathe(
  [
   [0.088, 0.55, 0.5],
   [0.05, 0.553],
   [0, 0.556]
  ],
  14,
  -0.22,
  2.76,
  0.86,
  0,
  0,
  PI / 2
 );
 b.use(ST.rope);
 for (const x of [-0.55, 0.1]) b.ring(x, 2.76, 0.86, 0.1, 0.007, 0, PI / 2, 0, 16, 5);
 crate(b, -0.42, 2.67, 0.28, 0.6, 0.16, 0.4, 0.1);
 b.x = null;
 // ---------------- under the bed: tank, battery box, straps ----------------
 b.use(ST.steel);
 b.lathe(
  [
   [0, -0.52],
   [0.2, -0.515],
   [0.232, -0.5, 0.7],
   [0.24, -0.47, 0.4],
   [0.24, 0.47, 0.4],
   [0.232, 0.5, 0.7],
   [0.2, 0.515],
   [0, 0.52]
  ],
  24,
  -1.0,
  0.8,
  2.0,
  PI / 2
 );
 b.use(ST.iron);
 for (const z of [1.68, 2.3]) {
  b.ring(-1, 0.8, z, 0.243, 0.012, 0, 0, 0, 24, 5);
  b.bx(-0.86, 1.0, z, 0.3, 0.04, 0.05, 0.006, 0, 0, -0.2);
 }
 b.use(ST.red);
 b.cyl(-1.15, 1.02, 1.86, 0.05, 0.05, 0.05, 0, 0, 0.6, 12);
 b.use(ST.olive);
 b.pic(-1.2415, 0.82, 2.0, 0.3, 0.09, 0, -PI / 2, 0, PIC.fuelt);
 b.use(ST.black);
 b.bx(1.02, 0.8, 1.8, 0.36, 0.34, 0.42, 0.015);
 b.use(ST.iron);
 b.bx(1.02, 0.985, 1.8, 0.38, 0.03, 0.44, 0.008);
 b.bx(1.205, 0.88, 1.8, 0.012, 0.08, 0.05, 0.004);
 b.rivets([1.202, 0.68, 1.62], [1.202, 0.68, 1.98], 4, [1, 0, 0], 0.008);
 b.use(ST.olive);
 b.cyl(0.95, 0.82, 2.35, 0.13, 0.13, 0.5, 0, PI / 2, PI / 2, 16);
 b.use(ST.iron);
 for (const z of [2.2, 2.5]) b.ring(0.95, 0.82, z, 0.133, 0.008, 0, 0, 0, 18, 5); // air tank
 // ---------------- bed ----------------
 b.dn = 1;
 b.use(ST.frame);
 for (let i = 0; i < 7; i++) b.bx(0, 0.9, 1.55 + i * 0.6, 2.2, 0.09, 0.07, 0.008);
 b.mirror(() => b.bx(1.17, 0.93, 3.36, 0.07, 0.13, 3.96, 0.01));
 b.dn = 0;
 for (let i = 0; i < 9; i++) {
  const s = [ST.wood, ST.wood2, ST.wood3][(R() * 3) | 0];
  b.use({...s, c: s.c.map(q => q * (0.8 + R() * 0.35))}, {gl: 2});
  const x = -1.02 + i * 0.255,
   c = R() < 0.4 ? 1.35 + 1.4 + R() * 1.6 : 0;
  for (const [z0, z1] of c
   ? [
      [1.38, c - 0.004],
      [c + 0.004, 5.28]
     ]
   : [[1.38, 5.28]])
   b.bx(x, 0.988 + (R() - 0.5) * 0.008, (z0 + z1) / 2, 0.246, 0.05, z1 - z0, 0.006, 0, 0, (R() - 0.5) * 0.012);
 }
 b.use(ST.iron);
 b.mirror(() => {
  for (const x of [0.2, 0.64, 0.98]) for (let i = 0; i < 7; i++) b.bolt(x - 0.02, 1.012, 1.55 + i * 0.6, 0, 1, 0, 0.012);
 });
 const cut = z => (z > 4 ? 1.36 : 1.75); // the back half of the sides is cut down, so what lies there can be seen and reached
 b.dn = 1;
 b.mirror(() => {
  // pressed steel sides: swages, top rail, stakes, rope hooks, mudguard over the rear wheel
  b.use(ST.paint);
  const lo = z => {
   const d = abs(z - 3.3);
   return d < 0.62 ? max(1.0, 0.5 + sqrt(max(0, 0.69 * 0.69 - d * d))) : 1.0;
  };
  b.sheet(
   [...seq(1.4, 2.6, 8), ...seq(2.68, 3.92, 12), ...seq(4.05, 5.3, 8)],
   [0, 0.12, 0.2, 0.34, 0.42, 0.6, 0.68, 0.82, 0.9, 1],
   (z, v) => [1.175 + ((v > 0.15 && v < 0.4) || (v > 0.63 && v < 0.87) ? 0.018 : 0), lerp(lo(z), cut(z), v), z],
   {t: 0.012, o: [1, 0, 0], in: ST.primer}
  );
  b.use(ST.iron);
  b.bx(1.18, 1.77, 2.67, 0.075, 0.05, 2.62, 0.012);
  b.bx(1.18, 1.38, 4.68, 0.075, 0.05, 1.32, 0.012);
  b.tube(
   [
    [1.18, 1.78, 3.96],
    [1.18, 1.74, 4.0],
    [1.18, 1.4, 4.05]
   ],
   0.026,
   8,
   {sm: 2}
  );
  b.use(ST.paint);
  for (let i = 0; i < 6; i++) {
   const z = 1.46 + i * 0.765;
   b.bx(1.207, z > 4 ? 1.19 : z > 2.7 && z < 3.9 ? 1.5 : 1.385, z, 0.045, z > 4 ? 0.36 : z > 2.7 && z < 3.9 ? 0.5 : 0.75, 0.075, 0.01);
   b.use(ST.iron);
   b.rivets([1.232, z > 4 ? 1.3 : 1.66, z], [1.232, z > 4 ? 1.08 : 1.3, z], 3, [1, 0, 0], 0.009);
   b.use(ST.paint);
  }
  b.use(ST.iron);
  for (let i = 0; i < 5; i++)
   b.tube(
    [
     [1.21, 1.12, 1.84 + i * 0.765],
     [1.25, 1.1, 1.84 + i * 0.765],
     [1.25, 1.05, 1.84 + i * 0.765]
    ],
    0.008,
    5
   );
  b.use(P);
  b.sheet(
   seq(-1.25, 1.25, 14),
   [0, 0.12, 0.88, 1],
   (a, v) => {
    const r = 0.7 - (v < 0.05 || v > 0.95 ? 0.03 : 0);
    return [0.86 + v * 0.42, 0.5 + cos(a) * r, 3.3 + sin(a) * r];
   },
   {t: 0.012, in: ST.frame, o: p => [0, p[1] - 0.5, p[2] - 3.3]}
  );
  b.use(ST.rubber);
  b.sheet([0.88, 1.26], seq(0, 1, 5), (x, v) => [x, 0.74 - v * 0.5, 4.0 + 0.06 * v * v + 0.012 * sin(x * 9) * v], {t: 0.01, o: [0, 0, 1]});
  b.dn = 0;
  b.use(ST.iron);
  b.sheet([0.72, 0.76, 1.14, 1.17], seq(-1, 1, 8), (x, v) => [x, 1.02 + 0.21 * sqrt(max(0, 1 - v ** 4)) - (x < 0.74 ? 0.03 : 0), 3.3 + v * 0.62], {
   t: 0.01,
   o: [0, 1, 0]
  });
  b.sheet([-1, -0.5, 0, 0.5, 1], [0, 1], (v, k) => [0.722, 1.01 + k * 0.2 * sqrt(max(0, 1 - v ** 4)), 3.3 + v * 0.62], {t: 0, o: [-1, 0, 0]});
  b.dn = 1;
  // tail lamps in their guards
  b.use(ST.black);
  b.bx(1.0, 0.75, 5.345, 0.22, 0.13, 0.05, 0.012);
  b.use(ST.redl, {gl: 3});
  b.lathe(
   [
    [0.045, 0],
    [0.04, 0.018],
    [0.02, 0.026],
    [0, 0.028]
   ],
   14,
   0.95,
   0.75,
   5.368,
   PI / 2,
   0,
   0,
   {cr: -1}
  );
  b.use(ST.amber, {gl: 13});
  b.lathe(
   [
    [0.032, 0],
    [0.028, 0.014],
    [0, 0.02]
   ],
   12,
   1.06,
   0.75,
   5.368,
   PI / 2,
   0,
   0,
   {cr: -1}
  );
  b.use(ST.iron);
  b.tube(
   [
    [0.88, 0.8, 5.35],
    [0.88, 0.8, 5.42],
    [1.12, 0.8, 5.42],
    [1.12, 0.8, 5.35]
   ],
   0.007,
   5
  );
  b.tube(
   [
    [0.88, 0.7, 5.35],
    [0.88, 0.7, 5.42],
    [1.12, 0.7, 5.42],
    [1.12, 0.7, 5.35]
   ],
   0.007,
   5
  );
  b.tube(
   spl(
    [
     [1.16, 1.33, 5.36],
     [1.12, 1.2, 5.4],
     [1.1, 1.12, 5.4]
    ],
    4
   ),
   t => 0.007 + 0.004 * abs(sin(t * 50)),
   5
  );
 }, 1);
 b.mirror(() => {
  b.use(CRM);
  b.bx(1.206, 1.56, 2.68, 0.012, 0.11, 2.56, 0.004);
  b.bx(1.206, 1.27, 4.68, 0.012, 0.08, 1.26, 0.004);
  b.use(ORG);
  b.bx(1.206, 1.47, 2.68, 0.012, 0.04, 2.56, 0.004);
  b.bx(1.206, 1.2, 4.68, 0.012, 0.03, 1.26, 0.004);
 });
 for (const [q, i, s] of [
  [1, 0, MUST],
  [-1, 4, ORG],
  [-1, 1, CRM]
 ]) {
  const z = 1.46 + i * 0.765;
  b.use(s, {w: 0.1});
  b.sheet([z + 0.05, z + 0.38, z + 0.71], seq(0, 1, 4), (a, v) => [q * 1.21, lerp(1.04, z > 4 ? 1.32 : 1.42, v), a], {t: 0.012, o: [q, 0, 0]});
  b.use(ST.iron);
  for (const a of [0.1, 0.66]) for (const y of [1.08, z > 4 ? 1.28 : 1.38]) b.bolt(q * 1.212, y, z + a, q, 0, 0, 0.013);
 }
 b.use(ST.rusty);
 b.sheet(
  seq(-1.12, 1.12, 16),
  [0, 0.14, 0.22, 0.42, 0.5, 0.72, 0.8, 1],
  (x, v) => [x, 1.0 + v * 0.34, 5.325 + ((v > 0.18 && v < 0.46) || (v > 0.54 && v < 0.76) ? 0.018 : 0)],
  {t: 0.014, o: [0, 0, 1], in: ST.primer}
 );
 b.use(ST.iron);
 b.bx(0, 1.355, 5.33, 2.3, 0.045, 0.06, 0.01);
 for (const x of [-0.75, 0, 0.75]) {
  b.bx(x, 1.17, 5.36, 0.07, 0.35, 0.035, 0.008);
  b.cyl(x, 1.0, 5.36, 0.025, 0.025, 0.14, 0, 0, PI / 2, 10);
 }
 b.use(ST.cream);
 b.pic(0.38, 1.18, 5.352, 0.3, 0.2, 0, 0, 0, PIC.num);
 b.pic(-0.4, 1.17, 5.352, 0.55, 0.2, 0, 0, 0, PIC.stencil);
 b.use(ST.paint2);
 b.pic(-0.55, 0.72, 5.352, 0.4, 0.115, 0, 0, -0.03, PIC.p0);
 b.use(ST.frame);
 b.bx(0, 0.66, 5.3, 2.16, 0.13, 0.1, 0.012);
 b.use(ST.iron);
 b.cyl(0, 0.62, 5.38, 0.05, 0.05, 0.1, PI / 2, 0, 0, 12);
 b.tube(
  [
   [0, 0.62, 5.42],
   [0, 0.68, 5.46],
   [0, 0.62, 5.5],
   [0, 0.57, 5.45]
  ],
  0.017,
  7,
  {sm: 3}
 ); // pintle
 // headboard, ladder rack, standing platform
 b.dn = 0;
 b.use(ST.iron);
 b.tube(
  [
   [-1.02, 1.0, 1.42],
   [-1.02, 2.5, 1.42],
   [-0.92, 2.6, 1.42],
   [0.92, 2.6, 1.42],
   [1.02, 2.5, 1.42],
   [1.02, 1.0, 1.42]
  ],
  0.026,
  9
 );
 b.tube(
  [
   [-1.02, 1.9, 1.42],
   [1.02, 1.9, 1.42]
  ],
  0.018,
  7
 );
 b.mirror(() =>
  b.tube(
   [
    [1.02, 2.35, 1.42],
    [1.1, 1.78, 2.15]
   ],
   0.018,
   7
  )
 );
 for (const x of [-0.7, -0.35, 0, 0.35, 0.7])
  b.tube(
   [
    [x, 1.9, 1.42],
    [x, 2.6, 1.42]
   ],
   0.01,
   6
  );
 for (let i = 0; i < 7; i++) {
  const s = [ST.wood, ST.wood3, ST.wood2][i % 3];
  b.use(s, {gl: 2});
  b.bx(-0.93 + i * 0.31, 1.45, 2.06, 0.292, 0.045, 1.08, 0.007, 0, 0, (R() - 0.5) * 0.012);
 }
 b.use(ST.iron);
 for (const z of [1.64, 2.5]) b.bx(0, 1.395, z, 2.1, 0.06, 0.06, 0.008);
 for (const x of [-0.98, 0, 0.98]) for (const z of [1.64, 2.5]) b.bx(x, 1.19, z, 0.055, 0.36, 0.055, 0.008);
 b.use(ST.wood2, {gl: 0});
 for (let i = 0; i < 2; i++) b.bx(0, 1.13 + i * 0.15, 2.57, 2.08, 0.13, 0.02, 0.005);
 // junk tied down at the back
 // the back is empty on purpose: `cargo.js` puts the real things there, between low rails
 b.use(ST.iron);
 for (const z of [3.78, 4.49, 5.2])
  b.tube(
   [
    [-1.08, 1.02, z],
    [-1.04, 1.12, z],
    [1.04, 1.12, z],
    [1.08, 1.02, z]
   ],
   0.012,
   6,
   {sm: 2}
  );
 for (const x of [-0.52, 0, 0.52])
  b.tube(
   [
    [x, 1.12, 3.78],
    [x, 1.12, 5.2]
   ],
   0.01,
   6
  );
 b.use(ST.rope);
 for (let i = 0; i < 4; i++) b.ring(-0.52, 1.04 + i * 0.028, 3.85 + 0.01 * (i % 2), 0.17 - 0.012 * (i % 2), 0.016, PI / 2, 0, 0, 18, 6);
 b.at(0.62, 1.12, 3.35, 0, 0, PI / 2, () => wheel(b, 0.47, 0.3, {lug: 1, rs: ST.paint2, n: 26}));
 b.use(ST.iron);
 b.bx(-0.6, 1.1, 3.2, 0.5, 0.18, 0.24, 0.012, 0, 0.3);
 b.bx(-0.6, 1.2, 3.2, 0.52, 0.03, 0.26, 0.01, 0, 0.3);
 b.use(ST.chrome);
 b.tube(
  [
   [-0.7, 1.22, 3.17],
   [-0.7, 1.26, 3.17],
   [-0.52, 1.26, 3.22],
   [-0.52, 1.22, 3.22]
  ],
  0.008,
  5
 );
 b.use(ST.wood, {gl: 2});
 b.cyl(-1.12, 1.6, 3.0, 0.016, 0.018, 1.05, PI / 2, 0, 0, 8);
 b.use(ST.iron);
 b.sheet(seq(-1, 1, 4), seq(0, 1, 4), (u, v) => [-1.12 + u * 0.1 * (1 - 0.5 * v ** 3), 1.6 - 0.02 * u * u, 2.47 - v * 0.28], {t: 0.005, o: [0, 1, 0]});
 // ---------------- engine ----------------
 e.use(ST.iron);
 e.bx(0, 0.95, -2.2, 0.42, 0.34, 1.0, 0.03);
 e.bx(0, 0.72, -2.15, 0.32, 0.2, 0.8, 0.03);
 e.cyl(0, 0.92, -1.6, 0.22, 0.2, 0.22, PI / 2, 0, 0, 16);
 e.use(ST.red, {w: 0.12});
 e.bx(-0.02, 1.2, -2.2, 0.26, 0.14, 0.94, 0.045);
 e.use(ST.steel);
 for (let i = 0; i < 4; i++) e.bolt(-0.02, 1.27, -2.55 + i * 0.23, 0, 1, 0, 0.018);
 e.use(ST.rusty);
 for (let i = 0; i < 5; i++)
  e.tube(
   [
    [0.18, 1.1, -2.58 + i * 0.19],
    [0.3, 1.09, -2.58 + i * 0.19],
    [0.36, 1.0, -2.5 + i * 0.15]
   ],
   0.026,
   7,
   {sm: 3}
  );
 e.tube(
  [
   [0.36, 0.98, -2.55],
   [0.36, 0.96, -2.0],
   [0.34, 0.8, -1.7],
   [0.32, 0.62, -1.6]
  ],
  0.04,
  8,
  {sm: 3}
 );
 e.use(ST.black);
 e.lathe(
  [
   [0.0, -0.06],
   [0.17, -0.06, 0.5],
   [0.18, -0.045, 0.8],
   [0.18, 0.04, 0.8],
   [0.165, 0.06, 0.5],
   [0.03, 0.065],
   [0, 0.07]
  ],
  20,
  -0.2,
  1.31,
  -2.05
 );
 e.use(ST.steel);
 e.cyl(-0.2, 1.22, -2.05, 0.05, 0.05, 0.12);
 e.cyl(0, 1, -2.74, 0.09, 0.09, 0.05, PI / 2, 0, 0, 16);
 e.cyl(0, 1, -2.84, 0.03, 0.03, 0.16, PI / 2);
 for (let i = 0; i < 6; i++) e.bx(sin((i * PI) / 3) * 0.14, 1 + cos((i * PI) / 3) * 0.14, -2.9, 0.07, 0.2, 0.006, 0.002, 0, 0.35, (-i * PI) / 3);
 e.cyl(-0.27, 1.12, -2.6, 0.07, 0.07, 0.16, PI / 2, 0, 0, 14);
 e.cyl(0.24, 0.86, -2.72, 0.06, 0.06, 0.05, PI / 2, 0, 0, 14);
 e.use(ST.rubber);
 e.tube(
  [
   [-0.09, 1.0, -2.76],
   [-0.34, 1.13, -2.72],
   [-0.27, 1.19, -2.72],
   [0.0, 1.09, -2.75],
   [0.3, 0.88, -2.75],
   [0.23, 0.8, -2.75]
  ],
  0.008,
  5,
  {closed: true}
 );
 e.tube(
  [
   [0, 1.2, -2.7],
   [0.05, 1.3, -2.85],
   [0.1, 1.33, -3.02]
  ],
  0.032,
  8,
  {sm: 4}
 );
 e.tube(
  [
   [0.1, 0.78, -2.6],
   [0.15, 0.76, -2.9],
   [0.12, 0.85, -3.03]
  ],
  0.032,
  8,
  {sm: 4}
 );
 for (let i = 0; i < 4; i++)
  e.tube(
   [
    [-0.1, 1.28, -2.5 + i * 0.2],
    [-0.2, 1.3, -2.42 + i * 0.18],
    [-0.3, 1.18, -2.35 + i * 0.1]
   ],
   0.006,
   5,
   {sm: 4}
  );
 e.use(ST.plast);
 e.bx(0.52, 1.06, -1.62, 0.26, 0.2, 0.19, 0.012);
 e.use(ST.red);
 e.cyl(0.6, 1.17, -1.62, 0.014, 0.014, 0.03);
 e.tube(
  [
   [0.6, 1.18, -1.62],
   [0.5, 1.25, -1.7],
   [0.3, 1.1, -1.8]
  ],
  0.009,
  5,
  {sm: 4}
 );
 // ---------------- inside the cab ----------------
 n.use(ST.black);
 n.bx(0, 0.8, -0.02, 2.0, 0.03, 2.5, 0.005);
 n.use(ST.rubber);
 n.bx(0, 0.822, -0.15, 1.86, 0.016, 2.1, 0.006);
 for (let i = 0; i < 26; i++) n.bx(0, 0.832, -1.1 + i * 0.055, 1.7, 0.006, 0.014, 0.002);
 n.use(INN);
 n.sheet(seq(-1, 1, 8), [0, 0.5, 1], (x, v) => [x * 1.04, lerp(0.78, 1.52, v), -1.262], {t: 0, o: [0, 0, 1]});
 n.sheet(seq(-0.17, 0.17, 5), seq(-1.15, 0.35, 6), (x, z) => [x, 0.99 - 0.17 * (abs(x) / 0.17) ** 4 - 0.05 * smooth(-0.4, 0.35, z), z], {t: 0, o: [0, 1, 0]});
 const dp = curve([
  [-1.29, 1.5],
  [-1.2, 1.565],
  [-1.05, 1.578],
  [-0.95, 1.56],
  [-0.89, 1.5],
  [-0.885, 1.42],
  [-0.92, 1.3],
  [-0.97, 1.18],
  [-1.06, 1.12]
 ]);
 n.use(ST.dash);
 n.sheet(
  seq(-1.0, 1.0, 18),
  seq(0, 1, 18),
  (x, t) => {
   const p = dp(t);
   return [x, p[1] - 0.012 * (x / 1) ** 8, p[0] + 0.02 * (x * x)];
  },
  {t: 0.02, o: [0, 0.6, 1]}
 );
 n.use(ST.dash);
 n.at(0.11, 1.5, -0.93, -0.4, 0, 0, () => {
  n.panel(
   (x, y) => [x, y, 0.07 - 0.03 * (x / 0.55) ** 4],
   rl(
    [
     [-0.555, -0.115],
     [0.555, -0.115],
     [0.555, 0.125],
     [-0.555, 0.125]
    ],
    0.07,
    4
   ),
   {t: 0.09, b: 0.022, o: [0, 0, 1]}
  );
  n.sheet(seq(-0.55, 0.55, 12), seq(0, 1, 3), (x, v) => [x, 0.118 + 0.012 * sin(v * PI) - 0.03 * (x / 0.55) ** 6, 0.03 + v * 0.075], {t: 0.012, o: [0, 1, 0]});
 });
 for (let i = 0; i < 5; i++)
  n.at(-0.3 + i * 0.205, 1.515, -0.868, -0.4, 0, 0, () => {
   n.use(ST.chrome);
   n.lathe(
    [
     [0.0885, 0.0, 0.2],
     [0.099, 0.0, 0.8],
     [0.099, 0.016, 0.8],
     [0.091, 0.021, 0.6],
     [0.086, 0.004, 0.2]
    ],
    28,
    0,
    0,
    0.052,
    PI / 2
   );
   n.use(ST.face, {gl: 6});
   n.disc(0, 0, 0.058, 0.089, 0, 0, 0, PIC['g' + i], 28);
  });
 for (let i = 0; i < 3; i++)
  n.at(-0.095 + i * 0.095, 1.625, -0.862, -0.4, 0, 0, () => {
   n.use(ST.chrome);
   n.lathe(
    [
     [0.012, 0],
     [0.016, 0.004, 0.8],
     [0.012, 0.012, 0.5]
    ],
    10,
    0,
    0,
    0,
    PI / 2
   );
   n.use(i ? ST.amber : ST.redl, {gl: 7 + i});
   n.sph(0, 0, 0.004, 0.0115, 0.6, 8, {rx: PI / 2});
  });
 // glovebox, radio, switches, vents, things people left behind
 n.use(ST.dash);
 n.at(0.68, 1.29, -0.935, 0.22, 0, 0, () => {
  n.panel(
   (x, y) => [x, y, 0.012],
   rl(
    [
     [-0.21, -0.075],
     [0.21, -0.075],
     [0.21, 0.075],
     [-0.21, 0.075]
    ],
    0.02
   ),
   {t: 0.02, b: 0.006, o: [0, 0, 1]}
  );
  n.use(ST.chrome);
  n.cyl(0, 0.045, 0.02, 0.012, 0.012, 0.016, PI / 2);
 });
 n.use(ST.plast);
 n.at(0.13, 1.27, -0.92, 0.2, 0, 0, () => {
  n.bx(0, 0, 0, 0.31, 0.125, 0.06, 0.008);
  n.use(ST.face, {gl: 12});
  n.pic(0, 0, 0.0315, 0.29, 0.11, 0, 0, 0, PIC.radio);
  n.use(ST.chrome);
  for (const x of [-0.118, 0.118]) n.cyl(x, 0.0, 0.04, 0.016, 0.015, 0.022, PI / 2, 0, 0, 12);
 });
 n.use(ST.chrome);
 for (let i = 0; i < 5; i++) n.cyl(-0.36 + i * 0.045, 1.355, -0.885, 0.0065, 0.0065, 0.034, PI / 2 + 0.35, 0, 0, 8);
 n.use(ST.brass);
 n.cyl(-0.2, 1.31, -0.9, 0.013, 0.013, 0.03, PI / 2);
 n.use(ST.paper);
 n.at(0.72, 1.582, -1.08, -PI / 2 + 0.05, 0, 0.35, () => n.pic(0, 0, 0.004, 0.3, 0.22, 0, 0, 0, PIC.map));
 n.at(-0.72, 1.4, -0.868, -0.05, 0, -0.08, () => n.pic(0, 0, 0, 0.075, 0.095, 0, 0, 0, PIC.photo));
 n.use(ST.tape);
 n.bx(-0.72, 1.447, -0.866, 0.05, 0.018, 0.002, 0.0005, -0.05, 0, 0.12);
 n.use(ST.wood3, {gl: 0});
 n.bx(-0.86, 1.598, -1.1, 0.14, 0.035, 0.07, 0.006, 0, 0.3);
 n.use(ST.redl);
 n.lathe(
  [
   [0, 0],
   [0.026, 0, 0.5],
   [0.026, 0.12],
   [0.012, 0.135],
   [0.012, 0.16, 0.5],
   [0, 0.16]
  ],
  10,
  0.95,
  1.575,
  -1.13
 ); // flare
 n.use(ST.steel);
 n.tube(
  [
   [-0.5, 1.18, -0.98],
   [-0.5, 1.4, -0.66]
  ],
  0.022,
  10
 );
 n.use(ST.dash);
 n.lathe(
  [
   [0.03, -0.12],
   [0.042, -0.1, 0.4],
   [0.042, 0.1, 0.4],
   [0.034, 0.13]
  ],
  12,
  -0.5,
  1.35,
  -0.735,
  0.58 + 0.0
 );
 n.use(ST.plast);
 n.tube(
  [
   [-0.54, 1.4, -0.68],
   [-0.66, 1.44, -0.7]
  ],
  0.007,
  6
 );
 n.sph(-0.67, 1.443, -0.702, 0.013, 1, 8);
 for (const [x, w] of [
  [-0.66, 0.07],
  [-0.5, 0.07],
  [-0.33, 0.055]
 ]) {
  n.use(ST.steel);
  n.tube(
   [
    [x, 1.14, -1.12],
    [x, 1.0, -1.06],
    [x, 0.95, -1.01]
   ],
   0.009,
   6
  );
  n.use(ST.rubber);
  n.bx(x, 0.95, -1.0, w, 0.1, 0.02, 0.006, -0.5);
 }
 n.use(ST.rubber);
 n.lathe(
  [
   [0.085, -0.06],
   [0.075, -0.035, 0.4],
   [0.062, -0.03],
   [0.058, -0.01, 0.4],
   [0.045, -0.004],
   [0.04, 0.015, 0.4],
   [0.022, 0.03]
  ],
  14,
  0,
  1.03,
  -0.42
 );
 n.use(ST.steel);
 n.tube(
  [
   [0, 1.03, -0.42],
   [0.0, 1.18, -0.4],
   [0.02, 1.33, -0.35]
  ],
  0.01,
  8,
  {sm: 4}
 );
 n.use(ST.bone);
 n.lathe(
  [
   [0.01, -0.03],
   [0.024, -0.02],
   [0.03, 0.005],
   [0.022, 0.028],
   [0, 0.034]
  ],
  12,
  0.02,
  1.345,
  -0.345,
  0.2,
  0,
  0,
  {cr: -1}
 );
 n.use(ST.steel);
 n.tube(
  [
   [0.13, 0.97, -0.05],
   [0.13, 1.06, -0.12],
   [0.13, 1.16, -0.3]
  ],
  0.012,
  8
 );
 n.use(ST.rubber);
 n.cyl(0.13, 1.18, -0.335, 0.019, 0.019, 0.12, -1.05, 0, 0, 10);
 // seats: pleated leather, piping, tears with foam and tape
 for (const q of [-1, 1])
  n.at(q * 0.5, 0, 0, 0, 0, 0, () => {
   const pl = x => -0.007 * Math.exp(-(((((abs(x) * 13.4 + 0.5) % 1) - 0.5) / 0.12) ** 2));
   n.use(ST.leather);
   n.sheet(
    seq(-1, 1, 30),
    seq(-1, 1, 10),
    (u, v) => {
     const x = 0.27 * se(u, 0.7),
      zz = 0.27 * se(v, 0.7),
      e = max(0, 1 - abs(x / 0.27) ** 5) ** 0.45 * max(0, 1 - abs(zz / 0.27) ** 5) ** 0.45;
     return [x, 0.99 + 0.125 * e + (abs(x) < 0.2 ? pl(x) * e : 0) - 0.018 * Math.exp(-(x * x + zz * zz) / 0.02), 0.17 + zz];
    },
    {t: 0, o: [0, 1, 0]}
   );
   n.bx(0, 1.0, 0.17, 0.535, 0.09, 0.53, 0.03);
   n.at(0, 1.12, 0.47, 0.16, 0, 0, () => {
    n.sheet(
     seq(-1, 1, 30),
     seq(-1, 1, 12),
     (u, v) => {
      const x = 0.265 * se(u, 0.7),
       y = 0.31 * se(v, 0.7),
       e = max(0, 1 - abs(x / 0.265) ** 5) ** 0.45 * max(0, 1 - abs(y / 0.31) ** 6) ** 0.45;
      return [x, 0.31 + y, -0.02 - 0.075 * e + (abs(x) < 0.2 ? -pl(x) * e : 0)];
     },
     {t: 0, o: [0, 0, -1]}
    );
    n.bx(0, 0.31, 0.015, 0.525, 0.61, 0.06, 0.028);
    n.use(ST.seam);
    n.tube(
     rl(
      [
       [-0.265, 0],
       [0.265, 0],
       [0.265, 0.62],
       [-0.265, 0.62]
      ],
      0.09,
      4
     ).map(([x, y]) => [x, y, -0.02]),
     0.006,
     5,
     {closed: true}
    );
    n.use(ST.leather2);
    n.sheet(
     seq(-1, 1, 12),
     seq(-1, 1, 8),
     (u, v) => {
      const x = 0.14 * se(u, 0.7),
       y = 0.075 * se(v, 0.7);
      return [x, 0.73 + y, -0.012 - 0.05 * max(0, 1 - (x / 0.14) ** 4) ** 0.5 * max(0, 1 - (y / 0.075) ** 4) ** 0.5];
     },
     {t: 0, o: [0, 0, -1]}
    );
    n.bx(0, 0.73, 0.012, 0.27, 0.145, 0.05, 0.02);
    n.use(ST.chrome);
    for (const x of [-0.07, 0.07]) n.cyl(x, 0.64, 0.01, 0.006, 0.006, 0.1);
    n.use(ST.foam);
    const cx = q * 0.1,
     cy = 0.42;
    n.panel(
     (x, y) => [x, y, -0.0965],
     [
      [cx - 0.05, cy - 0.03],
      [cx + 0.01, cy - 0.05],
      [cx + 0.06, cy - 0.02],
      [cx + 0.045, cy + 0.035],
      [cx - 0.01, cy + 0.02],
      [cx - 0.045, cy + 0.04]
     ],
     {t: 0.004, b: 0.001, o: [0, 0, -1], back: false}
    );
    n.use(ST.tape);
    n.bx(cx - 0.02, cy - 0.075, -0.0975, 0.15, 0.04, 0.003, 0.001, 0, 0, 0.5);
    n.bx(cx + 0.02, cy + 0.07, -0.0975, 0.13, 0.04, 0.003, 0.001, 0, 0, -0.3);
   });
   n.use(ST.seam);
   n.tube(
    rl(
     [
      [-0.268, -0.1],
      [0.268, -0.1],
      [0.268, 0.435],
      [-0.268, 0.435]
     ],
     0.09,
     4
    ).map(([x, z]) => [x, 1.03, z]),
    0.006,
    5,
    {closed: true}
   );
   n.use(ST.steel);
   n.mirror(() => {
    n.bx(0.2, 0.86, 0.17, 0.03, 0.1, 0.5, 0.005);
    n.bx(0.2, 0.95, 0.17, 0.025, 0.09, 0.04, 0.004);
   });
   n.use(ST.plast);
   n.bx(-q * 0.29, 1.06, 0.36, 0.03, 0.08, 0.05, 0.006);
   n.use(ST.cloth);
   n.tube(
    [
     [q * 0.27, 1.75, 0.6],
     [q * 0.2, 1.45, 0.46],
     [q * 0.28, 1.1, 0.4]
    ],
    0.012,
    4,
    {sm: 4}
   );
  });
 // door frames inside, sun visors, mirror, lining bows, extinguisher, rubbish
 for (const q of [-1, 1]) {
  n.use(ST.leather2);
  n.at(q * 0.5, 2.41, -0.86, -1.05, 0, 0, () => n.bx(0, 0, 0, 0.52, 0.14, 0.018, 0.008));
  n.use(ST.steel);
  n.tube(
   [
    [q * 0.24, 2.46, -0.84],
    [q * 0.76, 2.46, -0.84]
   ],
   0.005,
   5
  );
 }
 n.use(ST.cloth);
 for (const z of [-0.45, 0.1, 0.65])
  n.tube(
   seq(-1, 1, 10).map(a => {
    const p = rf(a * 0.93, 0);
    return [p[0], p[1] - 0.032, z];
   }),
   0.008,
   5
  );
 n.use(ST.plast);
 n.at(0.34, 2.355, -0.88, 0.15, -0.12, 0, () => {
  n.panel(
   (x, y) => [x, y, -0.01],
   rl(
    [
     [-0.125, -0.038],
     [0.125, -0.038],
     [0.125, 0.038],
     [-0.125, 0.038]
    ],
    0.025
   ),
   {t: 0.022, b: 0.006, o: [0, 0, -1]}
  );
  n.use(ST.chrome);
  n.panel(
   (x, y) => [x, y, 0.0135],
   rl(
    [
     [-0.115, -0.03],
     [0.115, -0.03],
     [0.115, 0.03],
     [-0.115, 0.03]
    ],
    0.02
   ),
   {t: 0, o: [0, 0, 1]}
  );
 });
 n.use(ST.steel);
 n.tube(
  [
   [0.34, 2.39, -0.89],
   [0.34, 2.47, -0.93]
  ],
  0.006,
  6
 );
 n.use(ST.red);
 n.lathe(
  [
   [0, -0.17],
   [0.055, -0.17, 0.5],
   [0.06, -0.15],
   [0.06, 0.11],
   [0.04, 0.155],
   [0.018, 0.17]
  ],
  16,
  0.93,
  1.03,
  -0.72
 );
 n.use(ST.plast);
 n.cyl(0.93, 1.22, -0.72, 0.018, 0.018, 0.05);
 n.tube(
  [
   [0.93, 1.24, -0.72],
   [0.98, 1.24, -0.7],
   [0.985, 1.05, -0.68]
  ],
  0.008,
  6,
  {sm: 3}
 );
 n.use(ST.steel);
 n.ring(0.93, 1.05, -0.72, 0.062, 0.006, PI / 2, 0, 0, 16, 5);
 tarp(n, 0.1, 0.83, 0.75, 0.8, 0.14, 0.55, ST.cloth, 5);
 n.use(ST.steel);
 n.lathe(
  [
   [0, 0],
   [0.033, 0, 0.6],
   [0.033, 0.1, 0.6],
   [0, 0.1]
  ],
  10,
  -0.3,
  0.865,
  -0.55,
  1.5,
  0.4
 );
 n.lathe(
  [
   [0, 0],
   [0.03, 0, 0.6],
   [0.03, 0.11, 0.6],
   [0, 0.11]
  ],
  10,
  0.62,
  0.862,
  -0.8,
  1.5,
  1.4
 );
 n.use(ST.olive);
 n.lathe(
  [
   [0, 0],
   [0.045, 0, 0.5],
   [0.048, 0.16, 0.2],
   [0.02, 0.2],
   [0.02, 0.225, 0.5],
   [0, 0.23]
  ],
  12,
  0.24,
  0.98,
  0.15,
  0,
  0,
  0.1
 );
 // ---------------- doors ----------------
 for (const [d, q] of [
  [dR, 1],
  [dL, -1]
 ]) {
  const map = (z, y) => [q * X1(y), y, z],
   S = q > 0 ? ST.cream : P,
   lp = rl(
    [
     [-1.043, 0.845, 0.05],
     [0.533, 0.845, 0.04],
     [0.533, 1.58, 0],
     [0.533, 2.415, 0.05],
     [-0.725, 2.415, 0.03],
     [-1.043, 1.58, 0.02]
    ],
    0.03
   );
  d.use(S, {w: q > 0 ? 0.05 : 0});
  d.panel(map, lp, {
   hole: rl(
    [
     [-0.86, 1.655, 0.05],
     [0.445, 1.655],
     [0.445, 2.33],
     [-0.655, 2.33, 0.05]
    ],
    0.07
   ),
   t: 0.042,
   b: 0.008,
   o: [q, 0, 0],
   in: INN,
   c: [-0.12, 1.98]
  });
  // pressed swage lines, belt rail, handle, vent window, card
  d.use(q < 0 ? CRM : ORG);
  d.sheet(seq(-0.96, 0.45, 10), [0, 0.3, 0.7, 1], (z, v) => [q * (X1(1.25) + (v > 0.1 && v < 0.9 ? 0.012 : 0.001)), 1.2 + v * 0.09, z], {t: 0, o: [q, 0, 0]});
  d.use(ST.iron);
  d.bx(q * (X1(1.6) + 0.008), 1.612, -0.25, 0.02, 0.03, 1.54, 0.006);
  d.use(ST.plast);
  d.tube(
   rl(
    [
     [-0.86, 1.655, 0.05],
     [0.445, 1.655],
     [0.445, 2.33],
     [-0.655, 2.33, 0.05]
    ],
    0.07
   ).map(([z, y]) => [q * (X1(y) + 0.001), y, z]),
   0.008,
   5,
   {closed: true}
  );
  d.tube(
   [
    [q * (X1(1.66) - 0.02), 1.655, -0.5],
    [q * (X1(2.33) - 0.02), 2.33, -0.5]
   ],
   0.009,
   6
  );
  d.use(S);
  d.sheet(seq(-1.02, 0.528, 7), [0, 0.5, 1], (z, v) => [q * (X1(1.62) + 0.004 + 0.012 * sin(v * PI)), 1.592 + v * 0.03, z], {t: 0, o: [q, 0, 0]});
  d.use(ST.chrome);
  d.bx(q * (X1(1.42) + 0.004), 1.42, 0.42, 0.012, 0.055, 0.13, 0.005);
  d.tube(
   [
    [q * 1.085, 1.42, 0.46],
    [q * 1.125, 1.425, 0.45],
    [q * 1.125, 1.425, 0.34],
    [q * 1.11, 1.425, 0.33]
   ],
   0.0095,
   8,
   {sm: 2}
  );
  d.use(ST.iron);
  for (const y of [1.05, 1.44]) {
   d.bx(q * (X1(y) + 0.006), y, -0.96, 0.012, 0.06, 0.17, 0.004);
   d.cyl(q * (X1(y) + 0.012), y + 0.085, -1.08, 0.019, 0.019, 0.05, 0, 0, 0, 10);
   for (const z of [-0.99, -0.93, -0.89]) d.bolt(q * (X1(y) + 0.012), y, z, q, 0, 0, 0.009);
  }
  if (q < 0) {
   d.use(ST.cream);
   d.pic(-X1(1.1) - 0.003, 1.04, -0.2, 0.42, 0.16, 0, -PI / 2, 0, PIC.stencil);
  } else {
   // the door comes from another truck: always cream, with a dark number. It bulges, so the number leans with it
   d.use(S);
   d.at(X1(1.05) + 0.004, 1.05, -0.25, 0, PI / 2, 0, () => d.pic(0, 0, 0, 0.33, 0.22, Math.atan2(X1(1.16) - X1(0.94), 0.22), 0, 0, PIC.numd));
  }
  const xi = y => q * (X1(y) - 0.05);
  d.use(ST.leather2);
  d.panel(
   (z, y) => [xi(y) - q * 0.012, y, z],
   rl(
    [
     [-0.95, 0.92],
     [0.46, 0.92],
     [0.46, 1.55],
     [-0.95, 1.55]
    ],
    0.06
   ),
   {t: 0.012, b: 0.005, o: [-q, 0, 0]}
  );
  d.use(ST.seam);
  d.tube(
   [
    [xi(1.36) - q * 0.014, 1.36, -0.93],
    [xi(1.36) - q * 0.014, 1.36, 0.44]
   ],
   0.004,
   4
  );
  d.use(ST.leather);
  d.at(xi(1.28) - q * 0.045, 1.28, -0.02, 0, 0, 0, () => d.bx(0, 0, 0, 0.06, 0.05, 0.5, 0.02));
  d.use(ST.chrome);
  d.cyl(xi(1.18) - q * 0.02, 1.17, -0.42, 0.016, 0.016, 0.03, 0, 0, PI / 2, 10);
  d.tube(
   [
    [xi(1.17) - q * 0.035, 1.17, -0.42],
    [xi(1.17) - q * 0.04, 1.07, -0.36]
   ],
   0.008,
   6
  );
  d.use(ST.plast);
  d.sph(xi(1.17) - q * 0.055, 1.065, -0.355, 0.017, 1, 8);
  d.use(ST.chrome);
  d.tube(
   [
    [xi(1.42) - q * 0.02, 1.42, 0.3],
    [xi(1.42) - q * 0.045, 1.42, 0.27],
    [xi(1.42) - q * 0.045, 1.42, 0.18]
   ],
   0.007,
   6
  );
 }
 // windscreen glass: aT carries the pane's own 0..1 coordinates for the wiper arcs
 g.dn = 0;
 g.use(ST.plast, {gl: 5});
 const gx = seq(-0.93, 0.93, 14),
  gy = seq(-0.455, 0.44, 8),
  id = [];
 for (const x of gx)
  for (const y of gy) {
   const p = ws(x, y);
   id.push(
    g.v(
     p[0],
     p[1] + 0.012,
     p[2] + 0.024,
     0,
     sin(RK),
     -cos(RK),
     max(smooth(0.75, 0.93, abs(x)), smooth(0.3, 0.45, abs(y))) * 0.45,
     (x + 0.93) / 1.86,
     (y + 0.455) / 0.895
    )
   );
  }
 for (let i = 0; i < 14; i++)
  for (let j = 0; j < 8; j++) {
   const a = i * 9 + j;
   g.q(id[a], id[a + 9], id[a + 10], id[a + 1]);
  }
 return {b, n, h, e, dR, dL, g};
}
// ---------------- upgrades. Each key returns the parts it adds: [group, coach] ----------------
export function upgradeParts() {
 const U = {},
  mk = (k, grp) => {
   const c = new Coach();
   c.dn = 0;
   (U[k] = U[k] || []).push({grp, c});
   return c;
  },
  plate = (k, map, loop, o, out) => {
   k.panel(map, loop, {t: 0.012, b: 0.004, o: out, max: 0.25, ...o});
  };
 // armour 1: door plates, grille slats, lamp cages
 for (const q of [-1, 1]) {
  const k = mk('armor1', q > 0 ? 'doorR' : 'doorL');
  k.use({...ST.rusty, w: 0.35});
  plate(
   k,
   (z, y) => [q * (X1(y) + 0.03), y, z],
   rl(
    [
     [-0.98, 0.9],
     [-0.1, 0.88],
     [-0.08, 1.56],
     [-0.97, 1.56]
    ],
    0.03
   ),
   {},
   [q, 0, 0]
  );
  k.use(ST.steel);
  plate(
   k,
   (z, y) => [q * (X1(y) + 0.045), y, z],
   rl(
    [
     [-0.16, 0.93],
     [0.5, 0.9],
     [0.48, 1.6],
     [-0.18, 1.58]
    ],
    0.03
   ),
   {},
   [q, 0, 0]
  );
  plate(
   k,
   (z, y) => [q * (X1(y) + 0.02), y, z],
   rl(
    [
     [-0.6, 2.02],
     [0.46, 2.02],
     [0.46, 2.36],
     [-0.7, 2.36]
    ],
    0.02
   ),
   {},
   [q, 0, 0]
  );
  k.use(ST.iron);
  for (const [z, y] of [
   [-0.93, 0.95],
   [-0.93, 1.5],
   [-0.22, 0.95],
   [0.43, 0.96],
   [0.43, 1.52],
   [-0.1, 1.5],
   [0.4, 2.3],
   [0.4, 2.08],
   [-0.55, 2.3]
  ])
   k.bolt(q * (X1(y) + 0.05 - (y > 1.9 ? 0.02 : z < -0.2 ? 0.012 : 0)), y, z, q, 0, 0, 0.017);
  k.use(ST.worn);
  for (const z of [-0.5, -0.4, 0.2])
   k.tube(
    [
     [q * (X1(1.0) + 0.056), 0.93, z],
     [q * (X1(1.4) + 0.057), 1.52, z + 0.03]
    ],
    0.007,
    5
   );
 }
 {
  const k = mk('armor1', 'body');
  k.use({...ST.rusty, w: 0.3});
  for (let i = 0; i < 5; i++) k.bx(0, 0.9 + i * 0.115, -3.29, 0.94, 0.075, 0.012, 0.004, -0.5);
  k.use(ST.iron);
  k.mirror(() => {
   k.bx(0.47, 1.13, -3.27, 0.03, 0.62, 0.05, 0.006);
   sat(k, 0.72, 1.36, -3.03, -PI / 2, LAMPZ, () => {
    k.ring(0, 0.1, 0, 0.17, 0.009, PI / 2, 0, 0, 20, 5);
    for (const a of [0, PI / 3, -PI / 3])
     k.tube(
      [
       [sin(a) * 0.17, 0.1, cos(a) * 0.17],
       [sin(a) * 0.08, 0.14, cos(a) * 0.08],
       [-sin(a) * 0.08, 0.14, -cos(a) * 0.08],
       [-sin(a) * 0.17, 0.1, -cos(a) * 0.17]
      ],
      0.007,
      5
     );
    k.tube(
     [
      [0.17, 0.1, 0],
      [0.17, -0.08, 0]
     ],
     0.008,
     5
    );
    k.tube(
     [
      [-0.17, 0.1, 0],
      [-0.17, -0.08, 0]
     ],
     0.008,
     5
    );
   });
   k.use(ST.steel);
   plate(
    k,
    (z, y) => [1.245, y, z],
    rl(
     [
      [1.5, 1.02],
      [2.55, 1.05],
      [2.5, 1.72],
      [1.48, 1.72]
     ],
     0.03
    ),
    {},
    [1, 0, 0]
   );
   k.use({...ST.rusty, w: 0.3});
   plate(
    k,
    (z, y) => [1.25, y, z],
    rl(
     [
      [4.0, 1.05],
      [5.2, 1.03],
      [5.22, 1.7],
      [4.02, 1.72]
     ],
     0.03
    ),
    {},
    [1, 0, 0]
   );
   k.use(ST.iron);
   for (const z of [1.58, 2.42, 4.1, 5.1]) for (const y of [1.12, 1.64]) k.bolt(1.258, y, z, 1, 0, 0, 0.018);
  });
 }
 // armour 2: windscreen slats, wheel skirts, raised bed walls, stakes
 {
  const k = mk('armor2', 'body');
  k.use(ST.steel);
  k.at(0, 1.995, -1.1, RK, 0, 0, () => {
   for (const [y, h] of [
    [0.375, 0.11],
    [-0.41, 0.08]
   ])
    k.bx(0, y, -0.075, 1.84, h, 0.012, 0.004);
   k.use(ST.iron);
   for (const x of [-0.88, 0, 0.88]) k.bx(x, -0.02, -0.088, 0.035, 0.86, 0.012, 0.003);
   k.bx(0, -0.3, -0.09, 1.8, 0.02, 0.01, 0.003);
   for (const x of [-0.88, 0, 0.88]) for (const y of [0.375, -0.41]) k.bolt(x, y, -0.095, 0, 0, -1, 0.016);
  });
  k.mirror(() => {
   k.use({...ST.rusty, w: 0.3});
   plate(
    k,
    (z, y) => [1.3, y, z],
    rl(
     [
      [2.72, 0.62],
      [3.88, 0.62],
      [3.95, 1.14],
      [2.65, 1.14]
     ],
     0.05
    ),
    {},
    [1, 0, 0]
   );
   k.use(ST.iron);
   k.bx(1.27, 1.12, 2.75, 0.08, 0.04, 0.04, 0.004);
   k.bx(1.27, 1.12, 3.85, 0.08, 0.04, 0.04, 0.004);
   for (const z of [2.8, 3.3, 3.8]) k.bolt(1.313, 1.08, z, 1, 0, 0, 0.017);
   for (let i = 0; i < 4; i++) {
    const z = 1.85 + i * 0.9;
    k.use(i % 2 ? ST.steel : {...ST.rusty, w: 0.32});
    plate(
     k,
     (a, y) => [1.2 - 0.1 * (y - 1.75), y, a],
     rl(
      [
       [z - 0.43, 1.74],
       [z + 0.43, 1.76],
       [z + 0.4, 2.12 + 0.05 * (i % 2)],
       [z - 0.42, 2.1]
      ],
      0.03
     ),
     {},
     [1, 0, 0]
    );
    k.use(ST.iron);
    k.bx(1.19, 1.9, z, 0.03, 0.44, 0.05, 0.005, 0, 0, 0.1);
    k.cyl(1.17, 2.24, z, 0.016, 0.002, 0.24, 0, 0, -0.25, 7);
   }
   k.use(ST.steel);
   plate(
    k,
    (z, y) => [1.4, y, z],
    rl(
     [
      [-3.0, 0.72],
      [-1.7, 0.72],
      [-1.62, 0.98],
      [-2.1, 1.12],
      [-2.5, 1.12],
      [-2.98, 0.98]
     ],
     0.05
    ),
    {hole: null},
    [1, 0, 0]
   );
   k.use(ST.iron);
   for (const z of [-2.85, -1.85]) k.bolt(1.413, 0.92, z, 1, 0, 0, 0.018);
  });
  k.use(ST.steel);
  k.bx(0, 1.36, 5.41, 1.9, 0.56, 0.014, 0.004);
  k.use(ST.iron);
  for (const x of [-0.85, -0.3, 0.3, 0.85]) for (const y of [1.14, 1.58]) k.bolt(x, y, 5.418, 0, 0, 1, 0.018);
 }
 // engine 1: raised scoop and snorkel. engine 2: blower through the bonnet, open pipes
 {
  const k = mk('engine1', 'bonnet');
  k.use(ST.black);
  k.sheet(
   seq(-1, 1, 12),
   seq(0, 1, 8),
   (u, v) => [0.0 + u * (0.21 - 0.03 * v), 1.55 + 0.13 * max(0, 1 - abs(u) ** 4) ** 0.5 * sin(((1 - v * 0.85) * PI) / 2) + 0.03, -2.75 + v * 0.85],
   {t: 0.012, o: [0, 1, 0]}
  );
  k.use(ST.iron);
  for (let i = 0; i < 4; i++) k.bx(0, 1.59 + i * 0.025, -2.74, 0.38, 0.004, 0.02, 0.001);
  k.rivets([-0.2, 1.59, -2.7], [-0.18, 1.6, -1.95], 7, [0, 1, 0], 0.008);
  k.rivets([0.2, 1.59, -2.7], [0.18, 1.6, -1.95], 7, [0, 1, 0], 0.008);
 }
 {
  const k = mk('engine1', 'body');
  k.use(ST.plast);
  k.tube(
   [
    [0.88, 1.16, -1.75],
    [0.98, 1.2, -1.5],
    [1.02, 1.5, -1.24],
    [1.02, 2.0, -1.1],
    [0.99, 2.5, -0.9],
    [0.99, 2.72, -0.86]
   ],
   0.05,
   12,
   {sm: 4}
  );
  k.lathe(
   [
    [0.05, -0.06],
    [0.1, -0.05, 0.5],
    [0.11, 0.05, 0.3],
    [0.08, 0.1],
    [0, 0.12]
   ],
   14,
   0.99,
   2.76,
   -0.86
  );
  k.use(ST.steel);
  for (const [x, y, z] of [
   [1.02, 1.55, -1.22],
   [1.0, 2.3, -0.98]
  ])
   k.ring(x, y, z, 0.054, 0.007, PI / 2 - 0.35, 0, 0, 14, 5);
 }
 {
  const k = mk('engine2', 'bonnet');
  k.use(ST.steel);
  k.bx(0, 1.55, -2.2, 0.3, 0.2, 0.62, 0.03);
  for (let i = 0; i < 7; i++) k.bx(0, 1.55, -2.44 + i * 0.08, 0.325, 0.21, 0.02, 0.006);
  k.use(ST.iron);
  k.bx(0, 1.68, -2.2, 0.26, 0.07, 0.5, 0.012);
  k.use(ST.chrome);
  for (const x of [-0.07, 0.07])
   for (let i = 0; i < 3; i++)
    k.lathe(
     [
      [0.036, -0.05],
      [0.036, 0.06],
      [0.05, 0.1, 0.5],
      [0.056, 0.105, 0.8],
      [0.05, 0.1],
      [0.033, 0.05],
      [0.0, 0.03]
     ],
     12,
     x,
     1.76,
     -2.36 + i * 0.16,
     0,
     0,
     0,
     {cr: -1}
    );
  k.cyl(0, 1.56, -2.56, 0.075, 0.075, 0.08, PI / 2, 0, 0, 18);
  k.use(ST.rubber);
  k.tube(
   [
    [-0.075, 1.56, -2.56],
    [0, 1.635, -2.56],
    [0.075, 1.56, -2.56],
    [0.06, 1.44, -2.57],
    [-0.06, 1.44, -2.57]
   ],
   0.012,
   5,
   {closed: true}
  );
 }
 {
  const k = mk('engine2', 'body');
  k.mirror(() => {
   k.use(ST.rusty);
   for (let i = 0; i < 4; i++)
    k.tube(
     [
      [hw(-2.5 + i * 0.2) - 0.05, 1.05, -2.6 + i * 0.22],
      [hw(-2.5 + i * 0.2) + 0.1, 1.06, -2.58 + i * 0.22],
      [0.93, 1.24, -2.4 + i * 0.2],
      [0.99, 1.24, -1.9 + i * 0.06]
     ],
     0.032,
     8,
     {sm: 4}
    );
   k.use(ST.worn);
   k.tube(
    [
     [0.99, 1.24, -1.95],
     [1.13, 1.22, -1.5],
     [1.19, 1.0, -1.25],
     [1.2, 0.8, -1.0],
     [1.2, 0.74, 0.9],
     [1.28, 0.74, 1.1]
    ],
    0.052,
    12,
    {sm: 4}
   );
   k.use(ST.iron);
   for (const z of [-0.6, 0.3]) k.bx(1.2, 0.7, z, 0.13, 0.03, 0.04, 0.005);
  });
 }
 // long range tank and cans
 {
  const k = mk('tank1', 'body');
  k.use(ST.olive);
  k.lathe(
   [
    [0, -0.5],
    [0.21, -0.495],
    [0.24, -0.47, 0.7],
    [0.25, -0.44, 0.4],
    [0.25, 0.44, 0.4],
    [0.24, 0.47, 0.7],
    [0.21, 0.495],
    [0, 0.5]
   ],
   24,
   1.02,
   0.78,
   2.12,
   PI / 2
  );
  k.use(ST.iron);
  for (const z of [1.82, 2.42]) k.ring(1.02, 0.78, z, 0.253, 0.013, 0, 0, 0, 24, 5);
  k.use(ST.red);
  k.cyl(1.17, 1.01, 1.9, 0.05, 0.05, 0.05, 0, 0, -0.6, 12);
  k.use(ST.rubber);
  k.tube(
   [
    [0.8, 0.7, 1.7],
    [0.4, 0.52, 1.6],
    [-0.4, 0.52, 1.6],
    [-0.8, 0.7, 1.7]
   ],
   0.015,
   6,
   {sm: 4}
  );
  k.use(ST.olive);
  k.pic(1.275, 0.8, 2.1, 0.32, 0.1, 0, PI / 2, 0, PIC.fuelt);
 }
 // ram: welded beams in a V with a gap for the winch rope
 // two arms from the frame that every front part hangs on
 const arms = (k, z, y = 0.62) =>
  k.mirror(() => {
   k.use(ST.iron);
   k.bx(0.45, y, (z - 3.4) / 2, 0.09, 0.11, -3.4 - z, 0.008);
   k.bx(0.45, y, z + 0.02, 0.2, 0.24, 0.03, 0.006);
   for (const [a, b] of [
    [-0.07, -0.08],
    [0.07, -0.08],
    [-0.07, 0.08],
    [0.07, 0.08]
   ])
    k.bolt(0.45 + a, y + b, z, 0, 0, -1, 0.016);
  });
 // 2: spear rack. Two water pipes, sharpened bars welded through them
 {
  const k = mk('ram2', 'body');
  arms(k, -3.8);
  k.use({...ST.rusty, w: 0.35});
  for (const [y, z] of [
   [0.5, -3.82],
   [0.92, -3.8]
  ]) {
   k.tube(
    [
     [-1.32, y, z + 0.2],
     [-1.05, y, z + 0.03],
     [-0.5, y, z],
     [0.5, y, z],
     [1.05, y, z + 0.03],
     [1.32, y, z + 0.2]
    ],
    0.058,
    10
   );
   k.use(ST.iron);
   for (const x of [-1.33, 1.33]) k.cyl(x, y, z + 0.21, 0.062, 0.062, 0.03, 0, 0, PI / 2, 10);
   k.use({...ST.rusty, w: 0.35});
  }
  k.use(ST.iron);
  k.mirror(() => {
   for (const x of [0.2, 0.75, 1.12])
    k.tube(
     [
      [x, 0.5, -3.8 + (x > 1 ? 0.06 : 0)],
      [x, 0.92, -3.78 + (x > 1 ? 0.06 : 0)]
     ],
     0.03,
     7
    );
  });
  const spear = (x, y, z, l, ax, ay, st) =>
   k.at(x, y, z, ax, ay, 0, () => {
    k.use(st);
    l *= 1.45;
    k.tube(
     [
      [0, 0, 0.16],
      [0, 0, -l + 0.3]
     ],
     0.026,
     8
    );
    k.use(ST.iron);
    k.cyl(0, 0, 0.02, 0.044, 0.044, 0.1, PI / 2, 0, 0, 8);
    k.cyl(0, 0, -l + 0.33, 0.034, 0.034, 0.07, PI / 2, 0, 0, 8);
    k.use({...ST.worn, w: 0.12});
    k.cyl(0, 0, -l + 0.12, 0.052, 0.002, 0.36, -PI / 2, 0, 0, 4, 0.0005);
   });
  [
   [-1.16, 0.5, 0.44, 0.1, 0.34],
   [-0.86, 0.5, 0.6, 0.05, 0.12],
   [-0.52, 0.5, 0.5, 0.12, 0.05],
   [-0.18, 0.5, 0.66, 0.03, 0.02],
   [0.16, 0.5, 0.52, 0.09, -0.03],
   [0.5, 0.5, 0.64, 0.04, -0.07],
   [0.84, 0.5, 0.5, 0.1, -0.13],
   [1.15, 0.5, 0.46, 0.06, -0.36],
   [-1, 0.92, 0.42, 0.02, 0.24],
   [-0.66, 0.92, 0.56, -0.04, 0.1],
   [-0.33, 0.92, 0.4, 0.02, 0.02],
   [0.02, 0.92, 0.6, -0.05, 0],
   [0.35, 0.92, 0.44, 0.01, -0.05],
   [0.69, 0.92, 0.54, -0.03, -0.1],
   [1.02, 0.92, 0.4, 0.03, -0.26]
  ].forEach(([x, y, l, ax, ay], i) => spear(x, y, -3.86 + (abs(x) > 1 ? 0.07 : 0), l, ax, ay, i % 3 === 1 ? ST.steel : ST.rusty));
  // rag and rope round two of them
  k.use(ST.rope || ST.worn);
  for (const [x, y] of [
   [-0.66, 0.92],
   [0.5, 0.5]
  ])
   for (let j = 0; j < 4; j++) k.ring(x, y, -3.93 - j * 0.016, 0.03, 0.009, 0, 0, 0.1 * j, 10, 5);
 }
 // 3: road plough. A wedge of thick bent plate, open at the back with ribs
 {
  const k = mk('ram3', 'body');
  arms(k, -3.74, 0.58);
  const at = (x, v) => {
   const y = 0.2 + v * 0.98,
    c = 0.3 * (1 - v) ** 2 - 0.1 * v;
   return [x, y, -4.3 + 0.6 * (x / 1.42) ** 1.1 - c + 0.12];
  };
  k.mirror(() => {
   k.use({...ST.yellow, w: 0.5});
   k.sheet([0, 0.24, 0.48, 0.72, 0.96, 1.2, 1.42], [0, 0.12, 0.28, 0.46, 0.64, 0.82, 1], (x, v) => at(x, v), {t: 0.02, o: [0, 0, -1]});
   k.use(ST.steel);
   k.sheet(
    [0, 0.35, 0.7, 1.05, 1.44],
    [-0.06, 0.05, 0.13],
    (x, v) => {
     const p = at(x, v);
     return [p[0], p[1], p[2] - 0.02];
    },
    {t: 0.02, o: [0, 0, -1]}
   );
   for (const x of [0.12, 0.42, 0.72, 1.02, 1.32]) {
    const p = at(x, 0.05);
    k.bolt(p[0], p[1], p[2] - 0.035, 0, 0, -1, 0.02);
   }
   k.use(ST.iron);
   for (const x of [0.3, 0.85, 1.32]) {
    const pts = [0.06, 0.3, 0.55, 0.8, 0.97].map(v => {
     const p = at(x, v);
     return [p[0], p[1], p[2] + 0.05];
    });
    k.tube(pts, 0.026, 7);
   }
   k.tube(
    [at(0, 0.99), at(0.5, 0.99), at(1, 0.99), at(1.42, 0.99)].map(p => [p[0], p[1], p[2] + 0.01]),
    0.03,
    8
   );
   k.tube(
    [
     [0.45, 0.6, -3.74],
     [0.6, 0.62, at(0.6, 0.42)[2] + 0.04]
    ],
    0.04,
    7
   );
   k.tube(
    [
     [1.0, 0.7, -3.42],
     [1.25, 0.62, at(1.25, 0.42)[2] + 0.04]
    ],
    0.036,
    7
   );
   k.use({...ST.rusty, w: 0.3});
   const q = at(1.0, 0.62);
   k.at(q[0], q[1], q[2] - 0.022, -0.1, -0.42, 0.06, () => {
    k.bx(0, 0, 0, 0.42, 0.3, 0.012, 0.003);
    for (const [a, b] of [
     [-0.18, -0.12],
     [0.18, -0.12],
     [-0.18, 0.12],
     [0.18, 0.12]
    ])
     k.bolt(a, b, -0.006, 0, 0, -1, 0.013);
   });
  });
  for (const s of [-1, 1]) {
   k.use({...ST.rusty, w: 0.3});
   for (const x of [0.2, 0.52, 0.84, 1.16, 1.38]) {
    const p = at(x, 1);
    k.cyl(s * x, p[1] + 0.1, p[2] - 0.06, 0.03, 0.002, 0.26, -0.55, 0, -s * 0.12, 5, 0.0005);
   }
   k.use({...ST.yellow, w: 0.5});
   const a = at(0.7, 0.55);
   k.pic(s * 0.7, a[1], a[2] - 0.05, 1.24, 0.54, 0.12, PI - s * 0.42, 0, PIC.maw);
  }
  k.use(ST.steel);
  k.tube(
   [
    [0, 0.15, -4.5],
    [0, 0.42, -4.4],
    [0, 0.75, -4.27],
    [0, 1.2, -4.28]
   ],
   0.032,
   8
  );
 }
 // 4: three blades from a saw mill, held in forks
 {
  const k = mk('ram4', 'body');
  arms(k, -3.72, 0.6);
  k.use(ST.iron);
  k.tube(
   [
    [-1.3, 0.6, -3.62],
    [-0.9, 0.6, -3.76],
    [0.9, 0.6, -3.76],
    [1.3, 0.6, -3.62]
   ],
   0.06,
   10
  );
  k.tube(
   [
    [-1.1, 0.98, -3.6],
    [1.1, 0.98, -3.6]
   ],
   0.035,
   8
  );
  k.mirror(() => {
   for (const x of [0.3, 0.72, 1.05])
    k.tube(
     [
      [x, 0.6, -3.75],
      [x, 0.98, -3.6]
     ],
     0.026,
     7
    );
  });
  const saw = (x, y, z, R, ry) =>
   k.at(x, y, z, 0, ry, 0, () => {
    const N = 18,
     P = [];
    for (let i = 0; i < N; i++) {
     const a = (i / N) * PI * 2,
      b = ((i + 0.62) / N) * PI * 2;
     P.push([cos(a) * R * 0.8, sin(a) * R * 0.8], [cos(a + 0.02) * R, sin(a + 0.02) * R], [cos(b) * R * 0.85, sin(b) * R * 0.85]);
    }
    k.use({...ST.worn, w: 0.18});
    k.at(0, 0, 0, 0, PI / 2, 0, () => {
     k.panel((u, v) => [u, v, 0], P, {t: 0.014, b: 0.003, o: [0, 0, 1], max: 0.2});
     k.panel((u, v) => [u, v, -0.014], P, {t: 0.002, b: 0.0005, o: [0, 0, -1], max: 0.2});
    });
    k.use(ST.iron);
    k.cyl(0, 0, 0, R * 0.26, R * 0.26, 0.05, 0, 0, PI / 2, 16);
    k.cyl(0, 0, 0, 0.035, 0.035, 0.2, 0, 0, PI / 2, 10);
    for (const q of [-1, 1]) {
     k.tube(
      [
       [q * 0.075, 0.02 - 0.0, 0],
       [q * 0.075, 0.02, R * 0.6],
       [q * 0.075, 0.02, R + 0.1]
      ],
      0.028,
      7
     );
     k.bolt(q * 0.1, 0, 0, q, 0, 0, 0.03);
    }
   });
  saw(0, 0.7, -4.06, 0.5, 0);
  saw(-0.84, 0.66, -3.98, 0.44, 0.2);
  saw(0.84, 0.66, -3.98, 0.44, -0.2);
 }
 // 5: cage over the nose: hoops, wire mesh over the grille, bars in front of the lamps
 {
  const k = mk('ram5', 'body');
  arms(k, -3.72, 0.6);
  k.use(ST.iron);
  k.mirror(() => {
   k.tube(
    [
     [0.34, 0.42, -3.74],
     [0.34, 1.0, -3.76],
     [0.34, 1.42, -3.62],
     [0.3, 1.6, -3.36]
    ],
    0.04,
    9,
    {sm: 4}
   );
   k.tube(
    [
     [1.02, 0.5, -3.62],
     [1.04, 1.0, -3.62],
     [1.02, 1.5, -3.44],
     [0.98, 1.72, -3.1]
    ],
    0.036,
    9,
    {sm: 4}
   );
   k.tube(
    [
     [1.02, 0.5, -3.62],
     [1.32, 0.62, -3.4],
     [1.36, 0.95, -3.2]
    ],
    0.034,
    8,
    {sm: 3}
   );
   for (const y of [1.18, 1.42])
    k.tube(
     [
      [0.34, y, y > 1.3 ? -3.62 : -3.71],
      [1.02, y, y > 1.3 ? -3.48 : -3.57]
     ],
     0.014,
     6
    );
   for (const x of [0.52, 0.7, 0.86])
    k.tube(
     [
      [x, 1.0, -3.69],
      [x, 1.56, -3.44]
     ],
     0.012,
     6
    );
  });
  for (const [y, z, r] of [
   [0.46, -3.72, 0.05],
   [1.0, -3.75, 0.036],
   [1.58, -3.4, 0.03]
  ])
   k.tube(
    [
     [-1.03, y, z + (r > 0.04 ? 0.1 : 0.12)],
     [-0.34, y, z],
     [0.34, y, z],
     [1.03, y, z + (r > 0.04 ? 0.1 : 0.12)]
    ],
    r,
    9
   );
  k.use(ST.steel);
  for (let i = 0; i < 8; i++) {
   const x = -0.29 + i * 0.083;
   k.tube(
    [
     [x, 0.48, -3.745],
     [x, 1.0, -3.755],
     [x, 1.4, -3.63]
    ],
    0.007,
    5
   );
  }
  for (let i = 0; i < 9; i++) {
   const y = 0.53 + i * 0.1;
   k.tube(
    [
     [-0.33, y, y < 1 ? -3.75 : -3.755 + (y - 1) * 0.31],
     [0.33, y, y < 1 ? -3.75 : -3.755 + (y - 1) * 0.31]
    ],
    0.007,
    5
   );
  }
  k.use({...ST.rusty, w: 0.3});
  k.bx(0, 0.62, -3.79, 0.5, 0.2, 0.014, 0.003);
  for (const [a, b] of [
   [-0.22, 0.55],
   [0.22, 0.55],
   [-0.22, 0.69],
   [0.22, 0.69]
  ])
   k.bolt(a, b, -3.8, 0, 0, -1, 0.013);
 }
 {
  const k = mk('ram1', 'body');
  k.mirror(() => {
   const at = (x, y) => [x, y, -3.98 + 0.42 * (x / 1.3) ** 1.25];
   k.use(ST.iron);
   for (const y of [0.44, 0.7, 1.0]) {
    const p = [0.06, 0.35, 0.65, 0.95, 1.28].map(x => at(x, y));
    k.tube(p, 0.052, 8);
   }
   k.use({...ST.rusty, w: 0.3});
   k.sheet(
    [0.07, 0.3, 0.6, 0.9, 1.27],
    [0, 0.5, 1],
    (x, v) => {
     const p = at(x, 0.3 + v * 0.3);
     return [p[0], p[1], p[2] - 0.05 - 0.05 * (1 - v) ** 2];
    },
    {t: 0.014, o: [0, 0, -1]}
   );
   k.sheet(
    [0.3, 0.6, 0.9, 1.27],
    [0, 0.5, 1],
    (x, v) => {
     const p = at(x, 0.88 + v * 0.24);
     return [p[0], p[1], p[2] - 0.056];
    },
    {t: 0.012, o: [0, 0, -1]}
   );
   k.use(ST.iron);
   for (const x of [0.1, 0.48, 0.86, 1.25]) {
    const p = at(x, 0.72);
    k.bx(p[0], 0.72, p[2] + 0.02, 0.05, 0.68, 0.07, 0.006);
    if (x > 0.2) k.cyl(p[0], 1.0, p[2] - 0.17, 0.001, 0.03, 0.24, PI / 2, 0, 0, 8);
   }
   k.tube(
    [
     [0.45, 0.66, -3.45],
     [0.45, 0.62, -3.85]
    ],
    0.045,
    8
   );
   k.tube(
    [
     [0.95, 0.7, -3.4],
     [1.0, 0.72, -3.62]
    ],
    0.04,
    8
   );
   for (const x of [0.42, 0.78, 1.12]) {
    const p = at(x, 0.4);
    k.bolt(p[0], 0.46, p[2] - 0.06, 0, 0, -1, 0.02);
   }
  });
  k.use(ST.iron);
  k.tube(
   [
    [-0.06, 0.44, -3.98],
    [0.06, 0.44, -3.98]
   ],
   0.052,
   8
  );
  k.tube(
   [
    [-0.06, 1.0, -3.98],
    [0.06, 1.0, -3.98]
   ],
   0.052,
   8
  );
 }
 // gun mount in the bed
 {
  const k = mk('mount1', 'body');
  k.use(ST.iron);
  k.lathe(
   [
    [0.17, 1.475, 0.8],
    [0.17, 1.49, 0.8],
    [0.05, 1.5, 0.4],
    [0.045, 2.62, 0.3],
    [0.06, 2.63, 0.7],
    [0.06, 2.72, 0.7],
    [0.035, 2.73],
    [0.03, 2.86, 0.5],
    [0, 2.86]
   ],
   16,
   0,
   0,
   1.62
  );
  for (let i = 0; i < 4; i++) {
   const a = (i * PI) / 2 + 0.78;
   k.bolt(cos(a) * 0.13, 1.49, 1.62 + sin(a) * 0.13, 0, 1, 0, 0.016);
   k.tube(
    [
     [cos(a) * 0.15, 1.49, 1.62 + sin(a) * 0.15],
     [cos(a) * 0.045, 1.72, 1.62 + sin(a) * 0.045]
    ],
    0.012,
    6
   );
  }
  k.tube(
   [
    [0, 2.55, 1.62],
    [0, 2.6, 1.42]
   ],
   0.022,
   8
  );
  k.use(ST.steel);
  k.mirror(() => {
   k.panel(
    (x, y) => [x, y, 1.3 + 0.12 * x * x],
    rl(
     [
      [0.07, 2.46],
      [0.42, 2.5],
      [0.4, 2.86],
      [0.07, 2.9]
     ],
     0.03
    ),
    {t: 0.012, b: 0.004, o: [0, 0, -1]}
   );
   k.use(ST.iron);
   k.bolt(0.36, 2.58, 1.305, 0, 0, -1, 0.014);
   k.bolt(0.36, 2.8, 1.305, 0, 0, -1, 0.014);
   k.tube(
    [
     [0.3, 2.58, 1.31],
     [0.05, 2.5, 1.6]
    ],
    0.013,
    6
   );
   k.use(ST.steel);
  });
 }
 // body kits of the other two trucks. They hang on the same frame, so seats, doors and bed stay where they are
 {
  const k = mk('runner', 'body'),
   B = tint(ST.iron, '#c9862a');
  k.dn = 0; // sand runner: cage, bull hoop, spare wheels, snorkel, flag
  k.mirror(() => {
   k.use(B);
   k.tube(
    [
     [1.13, 1.36, 2.72],
     [1.1, 2.3, 2.78],
     [1.0, 2.44, 3.0],
     [1.0, 2.44, 4.2],
     [1.12, 1.95, 5.0],
     [1.14, 1.36, 5.2]
    ],
    0.034,
    9,
    {sm: 4}
   );
   k.tube(
    [
     [1.115, 2.0, 2.74],
     [1.09, 2.36, 4.3]
    ],
    0.022,
    8
   );
   k.tube(
    [
     [1.13, 1.42, 2.8],
     [1.02, 2.42, 3.75]
    ],
    0.022,
    8
   );
   k.tube(
    [
     [0.5, 0.62, -3.5],
     [0.52, 1.02, -3.74],
     [0.5, 1.5, -3.62],
     [0.4, 1.62, -3.5],
     [0, 1.64, -3.52]
    ],
    0.036,
    9,
    {sm: 4}
   );
   k.tube(
    [
     [0.52, 1.2, -3.73],
     [1.02, 1.0, -3.62],
     [1.2, 0.72, -3.45]
    ],
    0.026,
    8,
    {sm: 3}
   );
   k.use(ST.rubber);
   k.lathe(
    [
     [0.27, -0.1],
     [0.42, -0.12, 0.6],
     [0.47, -0.07, 0.7],
     [0.48, 0],
     [0.47, 0.07, 0.7],
     [0.42, 0.12, 0.6],
     [0.27, 0.1]
    ],
    22,
    1.31,
    1.5,
    4.62,
    0,
    0,
    PI / 2
   );
   k.use(ST.steel);
   k.lathe(
    [
     [0, 0.02],
     [0.1, 0.03],
     [0.13, 0.07, 0.5],
     [0.24, 0.05, 0.5],
     [0.28, 0.1, 0.6]
    ],
    18,
    1.31,
    1.5,
    4.62,
    0,
    0,
    -PI / 2
   );
   k.use(ST.iron);
   k.bx(1.2, 1.5, 4.62, 0.1, 0.12, 0.12, 0.01);
   k.use(ST.black);
   k.lathe(
    [
     [0, -0.08],
     [0.07, -0.075],
     [0.1, -0.03],
     [0.11, 0.02, 0.5],
     [0.11, 0.05, 0.8]
    ],
    16,
    0.24,
    1.76,
    -3.52,
    -PI / 2
   );
   k.use(ST.chrome);
   k.ring(0.24, 1.76, -3.57, 0.107, 0.008, 0, 0, 0, 18, 5);
   k.use(ST.amber, {gl: 13});
   k.lathe(
    [
     [0.1, 0.045],
     [0.06, 0.06],
     [0, 0.065]
    ],
    16,
    0.24,
    1.76,
    -3.52,
    -PI / 2,
    0,
    0,
    {cr: -1}
   );
  });
  k.use(B);
  for (const z of [3.0, 4.2])
   k.tube(
    [
     [-1.0, 2.44, z],
     [1.0, 2.44, z]
    ],
    0.026,
    8
   );
  k.tube(
   [
    [-1, 2.44, 3.02],
    [1, 2.44, 4.18]
   ],
   0.02,
   8
  );
  k.use(ST.black);
  k.tube(
   [
    [0.86, 1.3, -1.5],
    [1.13, 1.42, -1.36],
    [1.14, 1.7, -1.24],
    [1.12, 2.5, -0.86]
   ],
   0.045,
   9,
   {sm: 4}
  );
  k.lathe(
   [
    [0, -0.09],
    [0.06, -0.09, 0.4],
    [0.075, -0.05],
    [0.075, 0.06],
    [0.05, 0.09, 0.4],
    [0, 0.095]
   ],
   14,
   1.12,
   2.56,
   -0.84
  );
  k.use(ST.worn);
  k.tube(
   [
    [-1.12, 1.95, 5.0],
    [-1.14, 3.0, 5.1],
    [-1.2, 3.9, 5.3]
   ],
   0.008,
   6,
   {sm: 3}
  );
  k.use(tint(ST.paint, '#d2571c'));
  k.sheet(seq(0, 1, 6), seq(-1, 1, 4), (u, v) => [-1.19 - 0.03 * sin(u * 7), 3.72 + v * 0.15 * (1 - u), 5.28 + u * 0.55], {t: 0.006, o: [-1, 0, 0]});
 }
 {
  const k = mk('breaker', 'body'),
   Y = tint(ST.paint, '#c08a1c');
  k.dn = 0; // breaker: crane, plough, tool lockers, beacons, sun visor
  k.use(Y);
  const a = [0, 1.62, 2.86],
   c = [0, 3.55, 5.35];
  for (const q of [-1, 1])
   for (const e of [-1, 1])
    k.tube(
     [
      [q * 0.2, a[1] + e * 0.13, a[2] - e * 0.1],
      [q * 0.1, c[1] + e * 0.07, c[2] - e * 0.05]
     ],
     0.032,
     8
    );
  k.use(ST.iron);
  for (let i = 0; i < 8; i++) {
   const u = i / 8,
    v = (i + 1) / 8,
    P_ = (t, q, e) => [q * lerp(0.2, 0.1, t), lerp(a[1], c[1], t) + e * lerp(0.13, 0.07, t), lerp(a[2], c[2], t) - e * lerp(0.1, 0.05, t)];
   for (const q of [-1, 1]) k.tube([P_(u, q, -1), P_(v, q, 1)], 0.014, 6);
   k.tube([P_(u, -1, 1), P_(v, 1, 1)], 0.012, 6);
  }
  k.use(Y);
  k.mirror(() => {
   k.tube(
    [
     [0.98, 1.36, 4.0],
     [0.62, 2.3, 4.02],
     [0.16, 2.62, 4.12]
    ],
    0.045,
    9,
    {sm: 3}
   );
   k.tube(
    [
     [1.0, 1.36, 2.74],
     [0.3, 1.66, 2.86]
    ],
    0.04,
    8
   );
  });
  k.use(ST.iron);
  k.lathe(
   [
    [0, -0.2],
    [0.17, -0.2, 0.5],
    [0.17, -0.17],
    [0.1, -0.16],
    [0.1, 0.16],
    [0.17, 0.17],
    [0.17, 0.2, 0.5],
    [0, 0.2]
   ],
   18,
   0,
   1.78,
   3.12,
   0,
   0,
   PI / 2
  );
  k.ring(0, 3.56, 5.4, 0.12, 0.025, 0, PI / 2, 0, 20, 6);
  k.use(ST.black);
  k.tube(
   [
    [0, 1.9, 3.14],
    [0, 3.66, 5.32],
    [0, 3.62, 5.5],
    [0, 3.4, 5.53],
    [0, 2.62, 5.53]
   ],
   0.011,
   6
  );
  k.use(ST.red);
  k.bx(0, 2.54, 5.53, 0.1, 0.18, 0.06, 0.02);
  k.use(ST.iron);
  k.tube(
   [
    [0, 2.46, 5.53],
    [0, 2.36, 5.53],
    [0.07, 2.28, 5.53],
    [0.04, 2.2, 5.53],
    [-0.05, 2.22, 5.53],
    [-0.07, 2.29, 5.53]
   ],
   0.022,
   8,
   {sm: 4}
  );
  k.mirror(() => {
   k.use(ST.steel);
   k.bx(1.2, 0.98, 4.62, 0.3, 0.5, 1.02, 0.02);
   k.use(Y);
   k.bx(1.36, 1.0, 4.62, 0.02, 0.38, 0.86, 0.008);
   k.use(ST.worn);
   k.bx(1.385, 1.0, 4.62, 0.03, 0.05, 0.16, 0.008);
   k.use(ST.iron);
   for (const z of [4.2, 5.04]) k.bolt(1.372, 1.13, z, 1, 0, 0, 0.016);
   k.use(ST.steel);
   k.sheet(
    [0.16, 0.55, 0.95, 1.36],
    [0, 0.3, 0.65, 1],
    (x, v) => [x, 0.42 + v * (0.52 + 0.12 * x), -3.72 - 0.12 * (1 - (x / 1.36) ** 2) + 0.16 * (v - 0.45) ** 2 * 3],
    {t: 0.03, o: [0, 0, -1]}
   );
   k.use(ST.iron);
   k.bx(0.62, 0.66, -3.6, 0.1, 0.16, 0.2, 0.01);
   k.tube(
    [
     [0.16, 0.95, -3.72],
     [1.34, 1.09, -3.56]
    ],
    0.026,
    8
   );
   for (const x of [0.3, 0.75, 1.2]) k.bolt(x, 0.62, -3.8 + 0.1 * (x / 1.36) ** 2, 0, 0, -1, 0.02);
   k.use(ST.iron);
   k.cyl(0.62, 2.74, -0.62, 0.08, 0.09, 0.05);
   k.use(ST.amber, {gl: 13});
   k.lathe(
    [
     [0.075, -0.07],
     [0.075, 0.03, 0.5],
     [0.05, 0.08],
     [0, 0.09]
    ],
    14,
    0.62,
    2.84,
    -0.62,
    0,
    0,
    0,
    {cr: -1}
   );
  });
  k.use(ST.rusty);
  k.sheet(seq(-1, 1, 9), [0, 0.5, 1], (x, v) => [x * 0.99, 2.5 - 0.17 * v - 0.03 * x * x, -0.86 - 0.36 * v], {t: 0.016, o: [0, 1, 0]});
 }
 // rear rack: a shelf of angle iron behind the tailgate, with a rail and two chains
 {
  const k = mk('rack1', 'body');
  k.use(ST.iron);
  k.mirror(() => {
   k.bx(0.93, 0.76, 5.72, 0.05, 0.05, 0.62, 0.006);
   k.tube(
    [
     [0.93, 0.74, 5.45],
     [0.93, 0.58, 5.42],
     [0.6, 0.56, 5.36]
    ],
    0.022,
    7,
    {sm: 2}
   );
   k.tube(
    [
     [0.95, 0.78, 5.44],
     [0.95, 1.18, 5.46]
    ],
    0.018,
    7
   );
   k.tube(
    [
     [0.95, 0.78, 6.02],
     [0.95, 1.06, 6.02]
    ],
    0.018,
    7
   );
  });
  for (const z of [5.46, 5.62, 5.8, 6.02]) k.bx(0, 0.775, z, 1.86, 0.022, 0.055, 0.004);
  k.use(ST.worn);
  k.tube(
   [
    [-0.95, 1.06, 6.02],
    [0.95, 1.06, 6.02]
   ],
   0.016,
   7
  );
  k.use({...ST.rusty, w: 0.3});
  k.bx(0, 0.75, 6.05, 1.92, 0.1, 0.02, 0.005);
  k.use(ST.iron);
  for (const x of [-0.8, -0.3, 0.3, 0.8]) k.bolt(x, 0.75, 6.062, 0, 0, 1, 0.013);
  k.use(ST.redl);
  k.bx(-0.72, 0.75, 6.066, 0.16, 0.05, 0.01, 0.004);
  k.bx(0.72, 0.75, 6.066, 0.16, 0.05, 0.01, 0.004);
 }
 // side spikes: a welded rail down each side with sharpened rebar and saw teeth
 {
  const k = mk('spikes1', 'body');
  k.mirror(() => {
   k.use(ST.iron);
   k.tube(
    [
     [1.27, 1.3, 1.5],
     [1.29, 1.3, 5.25]
    ],
    0.026,
    8
   );
   k.tube(
    [
     [1.33, 0.6, -1.25],
     [1.33, 0.6, 1.2]
    ],
    0.024,
    8
   );
   for (const z of [1.7, 3.0, 4.3, 5.1]) k.bx(1.22, 1.3, z, 0.12, 0.05, 0.05, 0.005);
   k.use(ST.worn);
   for (let i = 0; i < 13; i++) {
    const z = 1.62 + i * 0.29,
     a = 0.14 * sin(i * 2.3),
     l = 0.3 + 0.09 * sin(i * 3.7);
    k.cyl(1.29 + l / 2, 1.32 + a * 0.3, z, 0.002, 0.019, l, a * 0.6, 0, -PI / 2 + 0.22 + a, 7);
   }
   for (let i = 0; i < 9; i++) {
    const z = -1.15 + i * 0.28;
    k.cyl(1.43, 0.63, z, 0.002, 0.017, 0.22, 0.1 * sin(i * 3), 0, -PI / 2 + 0.15, 7);
   }
   k.use({...ST.rusty, w: 0.4});
   for (let i = 0; i < 6; i++) k.cyl(1.31, 1.3, 1.76 + i * 0.58, 0.036, 0.036, 0.02, 0, 0, PI / 2, 8);
  });
 }
 // fire dropper: a small tank under the bed with a wide nozzle at the back
 // boost bottles: two of them strapped across the roof, hoses down the back of the cab
 {
  const k = mk('boost1', 'body'),
   y = 2.79,
   zc = 0.1;
  for (const x of [0.44, 0.71]) {
   k.use({...ST.red, c: [0.035, 0.1, 0.23]});
   k.lathe(
    [
     [0, -0.56],
     [0.07, -0.555],
     [0.105, -0.52, 0.6],
     [0.115, -0.47, 0.3],
     [0.115, 0.44, 0.3],
     [0.1, 0.5, 0.6],
     [0.06, 0.545],
     [0.045, 0.56],
     [0, 0.56]
    ],
    22,
    x,
    y,
    zc,
    PI / 2
   );
   k.use(ST.yellow);
   for (const q of [-0.3, 0.24])
    k.lathe(
     [
      [0.1165, q],
      [0.1175, q + 0.01],
      [0.1175, q + 0.06],
      [0.1165, q + 0.07]
     ],
     22,
     x,
     y,
     zc,
     PI / 2
    );
   k.use(ST.brass);
   k.cyl(x, y, zc + 0.6, 0.026, 0.03, 0.09, PI / 2, 0, 0, 10);
   k.use(ST.chrome);
   k.cyl(x, y, zc + 0.665, 0.042, 0.042, 0.03, PI / 2, 0, 0, 12);
   k.use(ST.iron);
   for (const z of [-0.26, 0.42]) {
    k.ring(x, y, z, 0.122, 0.011, 0, 0, 0, 20, 5);
    k.bolt(x, y + 0.128, z, 0, 1, 0, 0.014);
   }
   k.use(ST.rubber);
   k.tube(
    [
     [x, y, zc + 0.68],
     [x + 0.02, y - 0.02, zc + 0.8],
     [x + 0.04, y - 0.08, 1.05],
     [x + 0.05, 2.62, 1.2],
     [x + 0.08, 2.3, 1.27],
     [0.95, 2.1, 1.34]
    ],
    0.017,
    7,
    {sm: 4}
   );
  }
  k.use(ST.iron);
  for (const z of [-0.26, 0.42]) k.bx(0.575, y - 0.13, z, 0.56, 0.03, 0.05, 0.005);
 }
 {
  const k = mk('fire1', 'body');
  k.use(ST.red);
  k.lathe(
   [
    [0, -0.3],
    [0.13, -0.295],
    [0.15, -0.27, 0.7],
    [0.155, -0.24, 0.4],
    [0.155, 0.24, 0.4],
    [0.15, 0.27, 0.7],
    [0.13, 0.295],
    [0, 0.3]
   ],
   20,
   -0.05,
   0.6,
   4.75,
   PI / 2
  );
  k.use(ST.iron);
  for (const z of [4.56, 4.94]) k.ring(-0.05, 0.6, z, 0.158, 0.012, 0, 0, 0, 20, 5);
  k.tube(
   [
    [-0.05, 0.6, 5.05],
    [-0.05, 0.56, 5.2],
    [0, 0.46, 5.36]
   ],
   0.03,
   8,
   {sm: 3}
  );
  k.use(ST.worn);
  k.bx(0, 0.42, 5.42, 1.1, 0.045, 0.09, 0.008);
  for (let i = 0; i < 9; i++) k.cyl(-0.48 + i * 0.12, 0.4, 5.48, 0.016, 0.022, 0.07, PI / 2.6, 0, 0, 8);
  k.use(ST.black);
  k.bx(0, 0.455, 5.46, 1.16, 0.02, 0.14, 0.004);
 }
 // snow chains: cross links over every tyre are drawn with the wheel, here is the spare set on its hook
 {
  const k = mk('chains1', 'body');
  k.use(ST.iron);
  for (let i = 0; i < 9; i++) k.ring(-1.16, 1.5 - 0.075 * i, 1.62 + 0.02 * (i % 2), 0.034, 0.008, 0, i % 2 ? PI / 2 : 0, 0, 10, 5);
 }
 // roof bar
 {
  const k = mk('lights1', 'body');
  k.use(ST.iron);
  k.tube(
   [
    [-0.9, 2.52, -0.8],
    [-0.9, 2.66, -0.86],
    [0.9, 2.66, -0.86],
    [0.9, 2.52, -0.8]
   ],
   0.016,
   7
  );
  for (const x of [-0.78, -0.28, 0.28, 0.78])
   k.at(x, 2.75, -0.9, -PI / 2, 0, 0, () => {
    k.use(ST.black);
    k.lathe(
     [
      [0, -0.09],
      [0.05, -0.085],
      [0.08, -0.05],
      [0.09, 0.01, 0.5],
      [0.09, 0.03, 0.8]
     ],
     16,
     0,
     0,
     0,
     0,
     0,
     0,
     {cr: -1}
    );
    k.use(ST.chrome);
    k.ring(0, 0.03, 0, 0.087, 0.007, PI / 2, 0, 0, 18, 5);
    k.use(ST.bulb, {gl: 11});
    k.lathe(
     [
      [0.084, 0.028],
      [0.05, 0.038],
      [0, 0.042]
     ],
     16,
     0,
     0,
     0,
     0,
     0,
     0,
     {cr: -1}
    );
   });
 }
 return U;
}
export function smallParts() {
 const o = {},
  mk = (n, f) => {
   const k = new Coach();
   k.dn = 0;
   f(k);
   o[n] = k;
  };
 mk('wheel', k => wheel(k, 0.56, 0.46, {rim: 0.3, lug: 1, nuts: 8, rs: MUST}));
 mk('wheel2', k => wheel(k, 0.57, 0.48, {rim: 0.3, lug: 2, nuts: 8, rs: MUST}));
 mk('axle', k => {
  k.use(ST.iron);
  k.tube(
   [
    [-0.88, 0, 0],
    [-0.25, 0, 0],
    [0.25, 0, 0],
    [0.88, 0, 0]
   ],
   0.055,
   10
  );
  k.sph(0, 0, 0, 0.17, 1, 14);
  k.cyl(0, 0, -0.16, 0.08, 0.06, 0.14, PI / 2);
  k.mirror(() => {
   k.lathe(
    [
     [0.0, -0.06],
     [0.18, -0.055, 0.3],
     [0.2, 0.02, 0.4],
     [0.2, 0.06, 0.4]
    ],
    18,
    0.8,
    0,
    0,
    0,
    0,
    -PI / 2
   );
   k.bx(0.56, 0.08, 0, 0.09, 0.05, 0.2, 0.008);
   k.use(ST.rubber);
   k.tube(
    [
     [0.75, 0.05, 0.05],
     [0.6, 0.18, 0.12],
     [0.46, 0.26, 0.1]
    ],
    0.009,
    5,
    {sm: 3}
   );
   k.use(ST.iron);
  });
 });
 mk('steer', k => {
  k.use(ST.plast);
  k.ring(0, 0, 0, 0.2, 0.0145, 0, 0, 0, 36, 8);
  k.use(ST.leather2);
  for (const a of [0.55, 2.6]) k.ring(0, 0, 0, 0.2, 0.0175, 0, 0, a, 10, 8, 0.75);
  k.use(ST.steel);
  for (const a of [0, 2.09, 4.19])
   k.tube(
    [
     [sin(a) * 0.03, cos(a) * 0.03, -0.02],
     [sin(a) * 0.1, cos(a) * 0.1, -0.012],
     [sin(a) * 0.196, cos(a) * 0.196, 0]
    ],
    t => 0.009 + 0.004 * (1 - t),
    7,
    {sm: 3}
   );
  k.use(ST.dash);
  k.lathe(
   [
    [0.0, -0.03],
    [0.045, -0.028],
    [0.052, -0.01, 0.5],
    [0.05, 0.008, 0.5],
    [0.034, 0.014],
    [0, 0.016]
   ],
   18,
   0,
   0,
   0,
   PI / 2
  );
  k.use(ST.brass);
  k.lathe(
   [
    [0.02, 0, 0.5],
    [0.018, 0.004],
    [0, 0.005]
   ],
   12,
   0,
   0,
   0.014,
   PI / 2
  );
 });
 mk('charm', k => {
  k.use(ST.seam);
  k.tube(
   [
    [0, 0, 0],
    [0, -0.12, 0]
   ],
   0.002,
   4
  );
  k.use(ST.bone);
  k.sph(0, -0.135, 0, 0.022, 1.1, 14);
  k.bx(0, -0.158, -0.004, 0.024, 0.018, 0.024, 0.005);
  k.use(ST.plast);
  for (const q of [-1, 1]) k.sph(q * 0.008, -0.136, 0.018, 0.006, 1, 6);
  k.bx(0, -0.15, 0.0165, 0.004, 0.007, 0.006, 0.001);
  k.use(ST.bone);
  for (let i = 0; i < 4; i++) k.bx(-0.0075 + i * 0.005, -0.165, 0.009, 0.004, 0.008, 0.004, 0.001);
 });
 mk('winch', k => {
  k.use(ST.steel);
  k.cyl(0, 0, 0, 0.05, 0.05, 0.6, 0, 0, PI / 2);
  k.use(ST.rope);
  k.cyl(0, 0, 0, 0.09, 0.09, 0.46, 0, 0, PI / 2, 18);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 15 - j; i++) k.ring(-0.21 + i * 0.03 + j * 0.015, 0, 0, 0.094 + j * 0.014, 0.0135, 0, PI / 2, 0, 16, 5);
  k.use(ST.iron);
  for (const q of [-1, 1]) k.cyl(q * 0.25, 0, 0, 0.125, 0.125, 0.018, 0, 0, PI / 2, 20);
  k.use(ST.red);
  k.lathe(
   [
    [0, -0.1],
    [0.09, -0.1, 0.6],
    [0.1, -0.08, 0.5],
    [0.1, 0.08, 0.5],
    [0.09, 0.1, 0.6],
    [0, 0.1]
   ],
   16,
   0.4,
   0.0,
   0,
   0,
   0,
   PI / 2
  );
 });
 mk('hook', k => {
  k.use(ST.red);
  k.tube(
   [
    [0, 0.03, 0],
    [0, -0.01, 0],
    [-0.05, -0.04, 0],
    [-0.055, -0.09, 0],
    [0, -0.12, 0],
    [0.045, -0.09, 0],
    [0.04, -0.06, 0]
   ],
   t => 0.015 - 0.007 * t,
   8,
   {sm: 4}
  );
  k.use(ST.steel);
  k.cyl(0, 0.05, 0, 0.022, 0.018, 0.06);
 });
 mk('search', k => {
  k.use(ST.black);
  k.at(0, 0.17, 0, -PI / 2, 0, 0, () => {
   k.lathe(
    [
     [0, -0.13],
     [0.05, -0.125],
     [0.1, -0.08],
     [0.125, 0],
     [0.13, 0.06, 0.5]
    ],
    20,
    0,
    0,
    0,
    0,
    0,
    0,
    {cr: -1}
   );
   k.use(ST.chrome);
   k.ring(0, 0.062, 0, 0.126, 0.01, PI / 2, 0, 0, 22, 6);
   k.lathe(
    [
     [0, -0.06],
     [0.06, -0.045],
     [0.1, 0],
     [0.118, 0.055]
    ],
    20,
    0,
    0,
    0,
    0,
    0,
    0,
    {cr: -1, flip: true}
   );
   k.use(ST.bulb, {gl: 10});
   k.lathe(
    [
     [0.116, 0.056],
     [0.08, 0.068],
     [0, 0.075]
    ],
    20,
    0,
    0,
    0,
    0,
    0,
    0,
    {cr: -1}
   );
  });
  k.use(ST.iron);
  k.tube(
   [
    [-0.14, 0.17, 0],
    [-0.13, 0.02, 0],
    [0, -0.01, 0],
    [0.13, 0.02, 0],
    [0.14, 0.17, 0]
   ],
   0.01,
   6
  );
  k.tube(
   [
    [0, 0.17, 0.12],
    [0, 0.13, 0.24]
   ],
   0.012,
   6
  );
 });
 mk('aerial', k => {
  k.use(ST.steel);
  k.cyl(0, 0.03, 0, 0.018, 0.012, 0.06);
  k.tube(
   seq(0, 1.4, 6).map(y => [0, y, 0]),
   t => 0.006 - 0.004 * t,
   5
  );
  k.use(ST.red);
  k.sheet(seq(0, 1, 5), [0, 0.5, 1], (u, v) => [u * 0.2, 1.24 + v * 0.11 * (1 - 0.4 * u), 0.02 * sin(u * 7)], {t: 0, o: [0, 0, 1]});
  k.sheet(seq(0, 1, 5), [0, 0.5, 1], (u, v) => [u * 0.2, 1.24 + v * 0.11 * (1 - 0.4 * u), 0.02 * sin(u * 7) - 0.001], {t: 0, o: [0, 0, -1]});
 });
 return o;
}
