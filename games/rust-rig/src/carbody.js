// The coachwork of the smaller vehicles: hot-rod wings, fat tyres, big lamps. Model space: ground y 0, nose -z.
import {V, sin, cos, hypot, PI, lerp, min, max, abs, sign} from './core.js';
import {Coach, ST, tint, seq, spl, PIC, bake} from './coach.js';
import {wheel, se, sc, jerry, crate, drum, tarp} from './truckbody.js';
import {SPEC, bodies, hingeOf, dimOf, kitOf} from './bodies.js';
const at = (S, t) => {
 const n = S.length - 1,
  q = min(n - 1e-6, t * n),
  i = q | 0,
  f = q - i;
 return S[i].map((a, j) => lerp(a, S[i + 1][j], f));
};
// a closed-over arch of metal along z: rows of [z, half width, bottom, top, squareness]
function shell(k, rows, o = {}) {
 const S = spl(rows, 3);
 k.sheet(
  seq(-1, 1, o.n || 14),
  seq(0, 1, S.length - 1),
  (u, v) => {
   const [z, w, a, b, p] = at(S, v);
   return [w * se(u, p), a + (b - a) * sc(u, p) + (o.crease ? 0.02 * Math.exp(-(((w * u) / 0.05) ** 2)) : 0), z];
  },
  {t: 0.03, o: p => [p[0], 0.6, 0], in: o.in || ST.inner}
 );
}
// a wing round a wheel, with a fat rolled lip
function wing(k, x, z, y, R, w, a0, a1, o = {}) {
 const s = sign(x),
  f = (u, v) => {
   const a = lerp(a0, a1, u),
    r = R - 0.055 * abs(v) ** 3 + (o.up || 0) * sin(u * PI);
   return [x + ((s * w) / 2) * v, y + sin(a) * r, z - cos(a) * r];
  };
 k.sheet(seq(0, 1, 14), seq(-1, 1, 6), f, {t: 0.03, o: p => [0, p[1] - y, p[2] - z], in: ST.black});
 const S = k.s;
 k.use(o.lip || S);
 k.tube(
  seq(0, 1, 14).map(u => {
   const p = f(u, 1);
   return [p[0] - s * 0.01, p[1] - 0.012, p[2]];
  }),
  0.026,
  7
 );
 k.use(S);
}
function lamp(k, x, y, z, r, gl, o = {}) {
 k.at(x, y, z, -PI / 2 + (o.rx || 0), 0, 0, () => {
  k.use(o.s || ST.black);
  k.lathe(
   [
    [0, -r * 1.3],
    [r * 0.55, -r * 1.2],
    [r * 0.95, -r * 0.5],
    [r * 1.06, 0],
    [r * 1.1, 0.05, 0.5]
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
  k.ring(0, 0.05, 0, r * 1.06, r * 0.09, PI / 2, 0, 0, 18, 6);
  k.lathe(
   [
    [0, -r * 0.4],
    [r * 0.6, -r * 0.3],
    [r * 0.98, 0.045]
   ],
   16,
   0,
   0,
   0,
   0,
   0,
   0,
   {cr: -1, flip: true}
  );
  k.use(ST.bulb, {gl});
  k.lathe(
   [
    [r * 0.97, 0.045],
    [r * 0.6, 0.045 + r * 0.22],
    [0, 0.045 + r * 0.3]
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
const tail = (k, x, y, z, gl) => {
 k.use(ST.black);
 k.cyl(x, y, z, 0.085, 0.085, 0.06, PI / 2, 0, 0, 14);
 k.use(ST.redl, {gl});
 k.lathe(
  [
   [0.068, 0],
   [0.05, 0.03],
   [0, 0.04]
  ],
  12,
  x,
  y,
  z + 0.03,
  PI / 2,
  0,
  0,
  {cr: -1}
 );
};
function chair(k, x, y, z, s = ST.leather) {
 k.use(s);
 k.bx(x, y - 0.1, z - 0.02, 0.46, 0.17, 0.5, 0.05, 0.08);
 k.bx(x, y + 0.25, z + 0.28, 0.45, 0.62, 0.15, 0.05, 0.17);
 k.bx(x, y + 0.62, z + 0.36, 0.26, 0.16, 0.1, 0.04, 0.17);
 k.use(ST.iron);
 k.bx(x, y - 0.24, z, 0.38, 0.12, 0.42, 0.02);
}
const board = (k, pts, w, s, h = 0.05) => {
 k.use(s);
 k.tube(pts, w, 7, {sm: 3});
};
function plate(k, n, x, y, z, ry) {
 k.use(ST.cream);
 k.bx(x, y, z, 0.36, 0.13, 0.02, 0.005);
 k.pic(x, y, z + (ry ? -0.012 : 0.012), 0.34, 0.11, 0, ry ? PI : 0, 0, PIC[n]);
}
// roof, posts and glass between a belt line and a roof line. g may be null (no glass)
function cab(k, g, o) {
 const {zb, zf, zr, ze, yb, yr, wb, wr, s, posts = [], pr = 1} = o,
  c = (x, y, z) => [x, y, z];
 k.use(o.roof || s);
 {
  const R = (us, vs) =>
   k.sheet(
    us,
    vs,
    (u, v) => [u * (wr + 0.05), yr + 0.09 * (1 - abs(u) ** 2.6) * (1 - abs(2 * v - 1) ** 4 * 0.6) - 0.03 * abs(u) ** 6, lerp(zf - 0.09, zr + 0.07, v)],
    {t: 0.05, o: [0, 1, 0], in: ST.cloth}
   );
  if (!o.hatch) R(seq(-1, 1, 10), seq(0, 1, 8));
  else {
   /* a square hole for whoever stands in it */ const [, hz, hr] = o.hatch,
    a = (hz - hr - zf + 0.09) / (zr - zf + 0.16),
    b = (hz + hr - zf + 0.09) / (zr - zf + 0.16),
    e = hr / (wr + 0.05);
   R(seq(-1, 1, 10), seq(0, a, 8));
   R(seq(-1, 1, 10), seq(b, 1, 5));
   for (const q of [-1, 1]) R(seq(min(q * e, q), max(q * e, q), 4), seq(a, b, 3));
  }
 }
 k.mirror(() => {
  k.use(s);
  k.tube([c(wb, yb - 0.03, zb), c(lerp(wb, wr, 0.55) + 0.02, lerp(yb, yr, 0.5), lerp(zb, zf, 0.5)), c(wr, yr, zf)], 0.047 * pr, 8);
  k.tube([c(wr, yr, zr), c(lerp(wb, wr, 0.45) + 0.03, lerp(yb, yr, 0.5), lerp(zr, ze, 0.45)), c(wb, yb - 0.03, ze)], 0.055 * pr, 8);
  k.tube([c(wr, yr, zf), c(wr + 0.012, yr + 0.02, (zf + zr) / 2), c(wr, yr, zr)], 0.045 * pr, 8);
  for (const z of posts) k.tube([c(wb, yb - 0.03, z), c(wr, yr, z + 0.03)], 0.045 * pr, 8);
  k.use(ST.black);
  k.tube([c(wb + 0.02, yb, zb), c(wb + 0.05, yb + 0.005, (zb + ze) / 2), c(wb + 0.02, yb, ze)], 0.022, 6);
 });
 if (!g) {
  k.use(ST.rusty);
  const bar = (a, b, r = 0.018) => k.tube([a, b], r, 5);
  for (const u of [-0.72, -0.36, 0, 0.36, 0.72]) {
   bar([u * wb, yb, zb - 0.02], [u * wr, yr, zf - 0.02]);
   if (!o.gap || abs(u) > 0.6) bar([u * wb, yb, ze + 0.02], [u * wr, yr, zr + 0.02], 0.014);
  }
  for (const t of [0.45]) {
   bar([-lerp(wb, wr, t), lerp(yb, yr, t), lerp(zb, zf, t) - 0.05], [lerp(wb, wr, t), lerp(yb, yr, t), lerp(zb, zf, t) - 0.05], 0.022);
   if (o.gap)
    for (const q of [-1, 1]) bar([q * o.gap, lerp(yb, yr, t), lerp(ze, zr, t) + 0.05], [q * lerp(wb, wr, t), lerp(yb, yr, t), lerp(ze, zr, t) + 0.05]);
   else bar([-lerp(wb, wr, t), lerp(yb, yr, t), lerp(ze, zr, t) + 0.05], [lerp(wb, wr, t), lerp(yb, yr, t), lerp(ze, zr, t) + 0.05]);
   if (!o.gap)
    for (const q of [-1, 1]) bar([q * lerp(wb, wr, t), lerp(yb, yr, t), lerp(zb, zf, t)], [q * lerp(wb, wr, t), lerp(yb, yr, t), lerp(ze, zr, t)], 0.02);
  }
 }
 k.use(s);
 k.tube([c(-wr, yr, zf), c(0, yr + 0.055, zf - 0.03), c(wr, yr, zf)], 0.045 * pr, 8);
 k.tube([c(-wr, yr, zr), c(0, yr + 0.055, zr + 0.02), c(wr, yr, zr)], 0.045 * pr, 8);
 if (g) {
  const P = (a, b, gl, bow) => {
   g.use(ST.bulb, {gl});
   g.sheet(seq(-1, 1, 8), seq(0, 1, 4), (u, v) => [u * lerp(wb, wr, v), lerp(yb, yr + 0.03, v), lerp(a, b, v) + bow * (1 - u * u) * 0.05], {
    t: 0,
    o: [0, 0.3, -bow]
   });
  };
  P(zb, zf, 5, -1);
  if (o.gap) {
   g.use(ST.bulb, {gl: 9});
   g.mirror(() =>
    g.sheet([o.gap, wb], seq(0, 1, 4), (x, v) => [x === wb ? lerp(wb, wr, v) : x, lerp(yb, yr + 0.03, v), lerp(ze, zr, v)], {t: 0, o: [0, 0.3, 1]})
   );
  } else P(ze, zr, 9, 1);
  g.use(ST.bulb, {gl: 8});
  const e = [zb, ...posts, ze],
   f = [zf, ...posts.map(z => z + 0.03), zr];
  g.mirror(() => {
   for (let i = o.open ? 1 : 0; i < e.length - 1; i++)
    g.sheet(
     seq(0, 1, 4),
     seq(0, 1, 4),
     (u, v) => [lerp(wb, wr, v) + 0.012 * sin(v * PI), lerp(yb, yr, v), lerp(lerp(e[i], e[i + 1], u), lerp(f[i], f[i + 1], u), v)],
     {t: 0, o: [1, 0.2, 0]}
    );
  });
 }
}
// a bulging door or side panel between z0 and z1
const side = (k, z0, z1, y0, y1, x, o = {}) => {
 k.sheet(seq(0, 1, o.n || 8), seq(0, 1, 7), (u, v) => [x + (o.b ?? 0.07) * sin((0.12 + 0.8 * v) * PI) - (o.t || 0) * v, lerp(y0, y1, v), lerp(z0, z1, u)], {
  t: 0.035,
  o: [1, 0, 0],
  in: ST.inner
 });
};
const handle = (k, x, y, z) => {
 k.use(ST.chrome);
 k.tube(
  [
   [x - 0.02, y, z - 0.07],
   [x + 0.035, y, z - 0.06],
   [x + 0.035, y, z + 0.06],
   [x - 0.02, y, z + 0.07]
  ],
  0.012,
  6
 );
};
function grille(k, w, y0, y1, z, n, s = ST.chrome) {
 k.use(ST.black);
 k.bx(0, (y0 + y1) / 2, z + 0.03, w * 2, y1 - y0, 0.05, 0.02);
 k.use(s);
 for (let i = 0; i < n; i++) {
  const x = lerp(-w, w, (i + 0.5) / n) * 0.94;
  k.bx(x, (y0 + y1) / 2, z - 0.01, (w * 1.1) / n, (y1 - y0) * (0.98 - 0.25 * (x / w) ** 2), 0.05, 0.012);
 }
 k.tube(
  [
   [-w, y0, z],
   [-w * 1.03, y1 - 0.06, z],
   [-w * 0.7, y1 + 0.02, z - 0.02],
   [w * 0.7, y1 + 0.02, z - 0.02],
   [w * 1.03, y1 - 0.06, z],
   [w, y0, z]
  ],
  0.03,
  7,
  {sm: 3}
 );
}
function under(k, z0, z1, wf, wr, y = 0.42) {
 k.use(ST.frame);
 for (const x of [-0.42, 0.42]) k.bx(x, y, (z0 + z1) / 2, 0.09, 0.13, z1 - z0, 0.01);
 for (const [z, R, x] of [wf, wr]) {
  k.use(ST.iron);
  k.cyl(0, R, z, 0.045, 0.045, x * 2, 0, 0, PI / 2);
  k.sph(0.0, R, z, 0.14, 1, 10);
 }
 k.use(ST.iron);
 k.bx(0, y + 0.02, z0 + 0.75, 0.4, 0.3, 0.6, 0.03);
 k.cyl(0, y, (z0 + z1) / 2 + 0.2, 0.035, 0.035, (z1 - z0) * 0.55, PI / 2);
 k.use(ST.rusty);
 k.tube(
  [
   [0.3, y - 0.08, z0 + 1],
   [0.32, y - 0.1, 0],
   [0.5, y - 0.1, z1 - 0.5],
   [0.5, y - 0.08, z1 + 0.03]
  ],
  0.04,
  7
 );
}
function flameRow(k, s, f, n = 5) {
 k.use(s);
 for (let i = 0; i < n; i++) f(i);
}
const spikes = (k, a, b, n, l, dir, s = ST.worn) => {
 k.use(s);
 for (let i = 0; i < n; i++) {
  const t = (i + 0.5) / n;
  k.at(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), ...dir, () =>
   k.lathe(
    [
     [0.032, 0],
     [0.034, 0.015],
     [0, l]
    ],
    7,
    0,
    0,
    0
   )
  );
 }
};
const M = {
 buggy(k, g, Q) {
  const O = tint(ST.paint, Q.a),
   K2 = tint(ST.paint, Q.d),
   C = tint(ST.paint, Q.b),
   P = ST.iron;
  // belly tub and stub nose
  k.use(O);
  shell(
   k,
   [
    [-1.78, 0.2, 0.42, 0.62, 0.7],
    [-1.45, 0.32, 0.36, 0.78, 0.6],
    [-0.95, 0.42, 0.34, 0.9, 0.55],
    [-0.62, 0.5, 0.34, 0.95, 0.5]
   ],
   {crease: 1}
  );
  k.use(ST.black);
  k.bx(0, 0.34, 0.0, 1.02, 0.06, 2.1, 0.02);
  k.use(K2);
  k.mirror(() => side(k, -0.66, 0.66, 0.34, 0.8, 0.56, {b: 0.1}));
  k.use(C);
  k.mirror(() => side(k, -0.5, 0.5, 0.52, 0.62, 0.665, {b: 0.012, n: 4}));
  k.use(ST.chrome);
  k.bx(0, 0.62, -1.8, 0.3, 0.2, 0.05, 0.02);
  // cage: thick tubes with visible joints
  const T = 0.036,
   A = [0.5, 0.86, -0.6],
   B = [0.47, 1.78, -0.22],
   D = [0.5, 1.8, 0.62],
   F = [0.46, 0.95, 1.45];
  k.use(P);
  k.mirror(() => {
   k.tube([A, B], T, 8);
   k.tube([B, [0.5, 1.83, 0.2], D], T, 8, {sm: 3});
   k.tube([D, [0.56, 1.3, 0.66], [0.56, 0.4, 0.66]], T, 8, {sm: 3});
   k.tube([D, F], T, 8);
   k.tube(
    [
     [0.58, 0.82, -0.6],
     [0.63, 0.86, 0],
     [0.56, 0.88, 0.64]
    ],
    T,
    8,
    {sm: 3}
   );
   k.tube(
    [
     [0.4, 0.5, -1.5],
     [0.5, 0.86, -0.62]
    ],
    0.026,
    7
   );
   k.tube([F, [0.4, 0.45, 1.5]], T, 8);
   k.use(ST.worn);
   for (const q of [A, B, D, F]) k.sph(...q, 0.055, 1, 8);
   k.use(P);
  });
  for (const [q, z] of [
   [B, 0],
   [D, 0],
   [F, 0]
  ])
   k.tube(
    [
     [-q[0], q[1], q[2]],
     [0, q[1] + 0.02, q[2]],
     [q[0], q[1], q[2]]
    ],
    T,
    8
   );
  k.tube(
   [
    [-0.47, 1.78, -0.2],
    [0.5, 1.8, 0.6]
   ],
   0.024,
   7
  );
  k.tube(
   [
    [0.47, 1.78, -0.2],
    [-0.5, 1.8, 0.6]
   ],
   0.024,
   7
  );
  k.use(ST.rusty);
  k.sheet(seq(-1, 1, 6), seq(0, 1, 5), (u, v) => [u * 0.4, 1.86 + 0.03 * cos(u * 1.5), lerp(-0.18, 0.55, v)], {t: 0.02, o: [0, 1, 0]});
  // suspension arms and springs
  k.mirror(() => {
   for (const [x, z, R, x0] of [
    [0.74, -1.32, 0.42, 0.24],
    [0.66, 1.18, 0.54, 0.3]
   ]) {
    k.use(P);
    k.tube(
     [
      [x, R - 0.05, z],
      [x0, 0.4, z - 0.22]
     ],
     0.025,
     6
    );
    k.tube(
     [
      [x, R - 0.05, z],
      [x0, 0.4, z + 0.22]
     ],
     0.025,
     6
    );
    k.tube(
     [
      [x, R + 0.09, z],
      [x0 + 0.02, 0.66, z]
     ],
     0.022,
     6
    );
    k.use(ST.yellow);
    k.tube(
     seq(0, 1, 40).map(t => [lerp(x - 0.06, x0 + 0.1, t) + 0.055 * cos(t * 38), lerp(R + 0.06, 1.0, t), z + 0.055 * sin(t * 38)]),
     0.011,
     5
    );
   }
   k.use(O);
   wing(k, 0.88, -1.32, 0.42, 0.52, 0.34, 0.5, 2.35, {lip: ST.black});
   wing(k, 0.86, 1.18, 0.54, 0.66, 0.46, 0.75, 2.75, {lip: ST.black});
  });
  // rear engine with stacks
  k.use(ST.iron);
  k.bx(0, 0.72, 1.22, 0.5, 0.42, 0.62, 0.04);
  k.use(ST.worn);
  k.mirror(() => {
   k.bx(0.24, 0.98, 1.2, 0.2, 0.16, 0.6, 0.03, 0, 0, -0.5);
   k.use(ST.chrome);
   for (let i = 0; i < 4; i++)
    k.tube(
     [
      [0.33, 0.92, 0.98 + i * 0.15],
      [0.44, 0.98, 1 + i * 0.15],
      [0.47, 1.35 + i * 0.05, 1.06 + i * 0.17]
     ],
     0.034,
     7,
     {sm: 3}
    );
   k.use(ST.worn);
  });
  k.use(ST.red);
  k.cyl(0, 1.17, 1.18, 0.17, 0.17, 0.14, 0, 0, 0, 16);
  k.use(ST.chrome);
  k.cyl(0, 1.26, 1.18, 0.18, 0.15, 0.05, 0, 0, 0, 16);
  k.cyl(0, 0.78, 1.58, 0.16, 0.16, 0.05, PI / 2, 0, 0, 14);
  k.use(ST.rubber);
  k.ring(0.0, 0.78, 1.56, 0.12, 0.02, 0, 0, 0, 16, 5);
  chair(k, -0.36, 0.62, 0.12, ST.leather);
  chair(k, 0.36, 0.62, 0.12, ST.canvas);
  k.use(ST.dash);
  k.bx(0, 0.92, -0.58, 0.92, 0.16, 0.16, 0.04);
  k.use(ST.face, {gl: 6});
  k.cyl(-0.36, 0.98, -0.49, 0.05, 0.05, 0.01, 1.2, 0, 0, 14);
  k.use(ST.iron);
  k.tube(
   [
    [0, 0.4, -0.1],
    [0, 0.75, -0.16]
   ],
   0.014,
   6
  );
  k.use(ST.red);
  k.sph(0, 0.78, -0.16, 0.035);
  k.mirror(() => lamp(k, 0.27, 0.98, -1.12, 0.15, 1), 1);
  k.mirror(() => lamp(k, 0.2, 1.95, -0.22, 0.09, 1), 1);
  k.mirror(() => tail(k, 0.4, 0.98, 1.5, 3), 1);
  // ram bar with teeth, and a spare
  k.use(P);
  k.tube(
   [
    [-0.8, 0.5, -1.86],
    [-0.4, 0.52, -1.95],
    [0.4, 0.52, -1.95],
    [0.8, 0.5, -1.86]
   ],
   0.045,
   8,
   {sm: 3}
  );
  k.mirror(() =>
   k.tube(
    [
     [0.35, 0.52, -1.93],
     [0.3, 0.42, -1.4]
    ],
    0.03,
    7
   )
  );
  spikes(k, [-0.7, 0.52, -1.92], [0.7, 0.52, -1.92], 7, 0.2, [-PI / 2, 0, 0], ST.bone);
  k.use(K2);
  k.pic(0, 0.0, 0, 0.001, 0.001, 0, 0, 0, PIC.x);
  k.pic(0.672, 0.66, 0.02, 0.42, 0.34, 0, PI / 2, 0, PIC.num);
  k.pic(-0.672, 0.66, 0.02, 0.42, 0.34, 0, -PI / 2, 0, PIC.num);
  tarp(k, 0, 0.92, 0.92, 0.7, 0.2, 0.3, ST.canvas, 3);
  return {sw: [-0.36, 0.98, -0.4], swr: -1.05, lampY: 1};
 },
 van(k, g, Q) {
  const O = tint(ST.paint, Q.a),
   C = tint(ST.paint, Q.b),
   B = ST.black;
  under(k, -2.1, 2.6, [-1.6, 0.43, 0.72], [1.7, 0.43, 0.72], 0.46);
  // nose
  k.use(O);
  shell(
   k,
   [
    [-2.38, 0.62, 0.56, 1.02, 0.5],
    [-2.24, 0.78, 0.52, 1.24, 0.5],
    [-2.0, 0.9, 0.52, 1.4, 0.45],
    [-1.86, 0.96, 0.52, 1.44, 0.42]
   ],
   {crease: 1}
  );
  grille(k, 0.42, 0.58, 0.98, -2.42, 5, C);
  // tall box with rounded shoulders
  const hw = y => 0.98 - 0.03 * ((y - 1.3) / 1.1) ** 2,
   W = (z0, z1, y0, y1, n) =>
    k.sheet(
     seq(0, 1, n),
     seq(0, 1, 7),
     (u, v) => {
      const y = lerp(y0, y1, v);
      return [hw(y) + 0.02 * sin(u * PI), y, lerp(z0, z1, u)];
     },
     {t: 0.035, o: [1, 0, 0], in: ST.inner}
    );
  k.mirror(() => {
   k.use(O);
   W(-1.0, -0.63, 0.5, 1.32, 3);
   W(-0.61, 1.06, 0.5, 1.32, 7);
   W(-1.9, -1.0, 1.0, 1.42, 5);
   W(1.06, 2.66, 0.98, 1.32, 6);
   W(2.3, 2.66, 0.5, 0.98, 3);
   k.use(C);
   W(-0.62, 2.66, 1.32, 2.22, 10);
   k.use(O);
   wing(k, 0.9, -1.6, 0.43, 0.56, 0.42, -0.1, 3.1, {up: 0.04, lip: B});
   wing(k, 0.9, 1.7, 0.43, 0.56, 0.42, -0.1, 3.25, {up: 0.04, lip: B});
   k.use(B);
   k.bx(0.98, 1.32, 1.0, 0.05, 0.05, 3.3, 0.015);
   k.use(ST.rusty);
   k.sheet(seq(0, 1, 3), seq(0, 1, 3), (u, v) => [1.0, 1.48 + v * 0.34, 1.9 + u * 0.5 + 0.05 * v], {t: 0.02, o: [1, 0, 0]});
   k.rivets([1.022, 1.51, 1.93], [1.022, 1.51, 2.38], 5, [1, 0, 0]);
   k.rivets([1.022, 1.78, 1.96], [1.022, 1.78, 2.42], 5, [1, 0, 0]);
   handle(k, 0.98, 1.22, -0.72);
   k.tube && k.use(C);
   k.tube(
    [
     [0.95, 1.4, -1.94],
     [0.93, 1.85, -1.74],
     [0.88, 2.24, -1.55]
    ],
    0.05,
    8
   );
   k.tube(
    [
     [0.96, 1.4, -0.62],
     [0.9, 2.26, -0.62]
    ],
    0.055,
    8
   );
  });
  k.use(ST.rusty);
  k.mirror(() => {
   for (const [z, y, w, h] of [
    [-0.1, 1.7, 0.9, 0.55],
    [0.85, 1.9, 0.8, 0.5],
    [1.75, 1.62, 0.7, 0.45]
   ])
    patch(k, 1.01, y, z, w, h, ST.rusty, 0.05 * z);
  });
  k.use(C);
  k.sheet(seq(-1, 1, 12), seq(0, 1, 10), (u, v) => [u * 0.99, 2.2 + 0.24 * (1 - abs(u) ** 4) * (1 - 0.35 * abs(2 * v - 1) ** 6), lerp(-1.62, 2.7, v)], {
   t: 0.05,
   o: [0, 1, 0],
   in: ST.cloth
  });
  k.use(O);
  for (const x of [-0.28, 0.28]) k.bx(x, 1.35, 2.68, 0.94 * 0.98, 1.62, 0.045, 0.02);
  k.use(ST.iron);
  k.bx(0, 1.3, 2.71, 0.04, 1.6, 0.03, 0.01);
  for (const y of [0.9, 1.9]) k.mirror(() => k.bx(0.93, y, 2.71, 0.1, 0.12, 0.04, 0.01));
  k.use(ST.chrome);
  k.bx(0.12, 1.3, 2.73, 0.05, 0.2, 0.03, 0.01);
  k.use(ST.rusty);
  for (let i = 0; i < 8; i++) {
   const u = -0.84 + i * 0.24;
   k.tube(
    [
     [u, 1.42, -1.97 - 0.05 * (1 - (u / 0.9) ** 2)],
     [u * 0.94, 2.24, -1.58]
    ],
    0.018,
    5
   );
  }
  for (const t of [0.33, 0.66])
   k.tube(
    [
     [-0.9 + 0.04 * t, lerp(1.42, 2.24, t), lerp(-1.96, -1.57, t)],
     [0, lerp(1.42, 2.24, t), lerp(-2.02, -1.63, t)],
     [0.9 - 0.04 * t, lerp(1.42, 2.24, t), lerp(-1.96, -1.57, t)]
    ],
    0.02,
    5
   );
  k.mirror(() => {
   for (let i = 0; i < 4; i++)
    k.tube(
     [
      [0.965 - i * 0.022, 1.5 + i * 0.2, -1.86 + i * 0.09],
      [0.965 - i * 0.022, 1.5 + i * 0.2, -0.66]
     ],
     0.016,
     5
    );
  });
  k.use(B);
  k.bx(0, 1.4, -1.95, 1.7, 0.05, 0.06, 0.02);
  k.tube(
   [
    [-0.88, 2.25, -1.56],
    [0, 2.32, -1.62],
    [0.88, 2.25, -1.56]
   ],
   0.05,
   8
  );
  k.bx(0, 0.52, 0.2, 1.8, 0.05, 4.6, 0.01);
  // visor plate, roof rack with a giant loaf sign, ladder
  k.use(ST.rusty);
  k.bx(0, 2.17, -1.76, 1.66, 0.2, 0.03, 0.01, -0.5);
  k.use(ST.iron);
  k.mirror(() => {
   k.tube(
    [
     [0.8, 2.36, -0.9],
     [0.8, 2.56, -0.88],
     [0.8, 2.56, 2.2],
     [0.8, 2.38, 2.22]
    ],
    0.022,
    6,
    {sm: 2}
   );
   k.bx(0.6, 1.5, 2.76, 0.03, 1.7, 0.03, 0.008);
  });
  for (let i = 0; i < 5; i++)
   k.tube(
    [
     [-0.8, 2.5, -0.8 + i * 0.72],
     [0.8, 2.5, -0.8 + i * 0.72]
    ],
    0.016,
    6
   );
  for (let i = 0; i < 6; i++) k.bx(0.42, 0.85 + i * 0.27, 2.77, 0.36, 0.03, 0.03, 0.006);
  crate(k, 0.4, 2.52, 1.5, 0.6, 0.34, 0.6, 0.15);
  k.mirror(() => lamp(k, 0.64, 1.12, -2.28, 0.17, 1, {s: C}), 1);
  k.mirror(() => tail(k, 0.86, 0.86, 2.72, 3), 1);
  k.use(ST.steel);
  k.bx(0, 0.55, -2.46, 2.06, 0.22, 0.13, 0.04);
  k.bx(0, 0.52, 2.76, 1.9, 0.18, 0.1, 0.03);
  k.use(ST.worn);
  k.bx(0.5, 0.6, -2.54, 0.7, 0.34, 0.04, 0.015, 0, 0, -0.05);
  k.rivets([0.24, 0.7, -2.565], [0.76, 0.67, -2.565], 5, [0, 0, -1]);
  plate(k, 'p3', -0.5, 0.75, 2.72, 0);
  chair(k, -0.48, 1.08, -1.0);
  chair(k, 0.48, 1.08, -1.0, ST.canvas);
  k.use(ST.wood);
  k.mirror(() => {
   k.bx(0.68, 0.86, 0.75, 0.5, 0.06, 1.7, 0.01);
   k.use(ST.leather2);
   k.bx(0.66, 0.9, 0.62, 0.46, 0.08, 0.9, 0.03);
   k.use(ST.wood);
  });
  k.use(ST.dash);
  k.bx(0, 1.36, -1.72, 1.7, 0.2, 0.3, 0.06);
  k.use(ST.face, {gl: 6});
  k.pic(-0.48, 1.42, -1.56, 0.17, 0.17, -0.3, 0, 0, PIC.g2);
  k.pic(-0.28, 1.42, -1.56, 0.13, 0.13, -0.3, 0, 0, PIC.g0);
  k.mirror(() => {
   k.use(B);
   k.tube(
    [
     [0.96, 1.5, -1.84],
     [1.08, 1.56, -1.9]
    ],
    0.014,
    6
   );
   k.bx(1.08, 1.66, -1.9, 0.05, 0.3, 0.17, 0.03);
  });
  return {sw: [-0.48, 1.43, -1.46], swr: -0.75, lampY: 1.1};
 },
 // fuel tanker: a long nose, a caged cab, a riveted tank on saddles, a gun step at the back
 tanker(k, g, Q) {
  const O = tint(ST.paint, '#5a2a1c'),
   C = tint(ST.paint, '#8d8468'),
   B = ST.black,
   TY = 1.93,
   TR_ = 0.98;
  under(k, -3.0, 3.7, [-2.3, 0.52, 0.8], [2.35, 0.6, 0.8], 0.66);
  k.use(ST.frame);
  k.mirror(() => k.bx(0.52, 0.84, 0.6, 0.12, 0.2, 6.4, 0.015));
  k.use(O);
  shell(
   k,
   [
    [-3.18, 0.52, 0.72, 1.34, 0.5],
    [-3.06, 0.62, 0.68, 1.5, 0.5],
    [-2.5, 0.7, 0.68, 1.6, 0.45],
    [-1.95, 0.86, 0.68, 1.68, 0.42]
   ],
   {crease: 1}
  );
  grille(k, 0.45, 0.74, 1.4, -3.24, 9);
  k.use(ST.rusty);
  k.mirror(() => {
   for (let i = 0; i < 5; i++) k.bx(0.7 + i * 0.025, 1.2, -2.95 + i * 0.17, 0.03, 0.3, 0.05, 0.008, 0, 0.1);
   k.tube(
    [
     [0.6, 1.62, -3.0],
     [0.72, 1.7, -2.4],
     [0.84, 1.76, -1.98]
    ],
    0.022,
    6
   );
  });
  k.mirror(() => {
   k.use(O);
   side(k, -1.95, -0.62, 0.78, 1.7, 1.0, {b: 0.05});
   wing(k, 1.0, -2.3, 0.54, 0.68, 0.5, -0.1, 3.1, {up: 0.05, lip: B});
   wing(k, 1.0, 2.35, 0.62, 0.76, 0.56, -0.1, 3.2, {up: 0.04, lip: B});
   handle(k, 1.04, 1.34, -0.82);
   k.use(ST.iron);
   k.bx(1.06, 0.62, -1.2, 0.34, 0.05, 1.0, 0.015);
   k.bx(1.06, 0.36, -1.2, 0.3, 0.04, 0.7, 0.012);
   for (const z of [-1.6, -0.8]) k.bx(1.0, 0.5, z, 0.05, 0.3, 0.05, 0.01);
   k.use(ST.rusty);
   k.at(1.02, 1.24, -1.5, 0, 0, 0, () => k.bx(0.02, 0, 0, 0.025, 0.5, 0.55, 0.008));
   k.rivets([1.055, 1.04, -1.72], [1.055, 1.04, -1.28], 4, [1, 0, 0]);
   k.rivets([1.055, 1.44, -1.72], [1.055, 1.44, -1.28], 4, [1, 0, 0]);
  });
  k.use(O);
  k.bx(0, 1.24, -0.6, 1.94, 0.96, 0.05, 0.02);
  k.bx(0, 0.72, -1.25, 1.9, 0.06, 1.4, 0.01);
  cab(k, g, {zb: -1.95, zf: -1.7, zr: -0.74, ze: -0.6, yb: 1.72, yr: 2.42, wb: 0.95, wr: 0.86, s: O, roof: C, open: 1});
  // the tank
  k.use(ST.worn);
  k.lathe(
   [
    [0, -1.72],
    [0.42, -1.68],
    [0.72, -1.58, 0.2],
    [0.9, -1.42, 0.3],
    [TR_, -1.2, 0.5],
    ...seq(-0.9, 0.9, 6).map(y => [TR_, y]),
    [TR_, 1.2, 0.5],
    [0.9, 1.42, 0.3],
    [0.72, 1.58, 0.2],
    [0.42, 1.68],
    [0, 1.72]
   ],
   28,
   0,
   TY,
   1.28,
   PI / 2,
   0,
   0,
   {cr: 0.2}
  );
  k.use(ST.rusty);
  for (const z of [0.12, 0.86, 1.7, 2.44]) k.ring(0, TY, z, TR_ + 0.012, 0.028, 0, 0, 0, 30, 6);
  k.use(ST.worn);
  for (const z of [0.18, 0.8, 1.76, 2.38])
   for (let i = 0; i < 26; i++) {
    const a = (i / 26) * PI * 2;
    k.sph(cos(a) * (TR_ + 0.004), TY + sin(a) * (TR_ + 0.004), z, 0.017, 1, 5);
   }
  k.use(ST.red);
  k.lathe(
   [
    [TR_ + 0.006, -0.34],
    [TR_ + 0.008, 0],
    [TR_ + 0.006, 0.34]
   ],
   28,
   0,
   TY,
   1.28,
   PI / 2
  );
  k.use(ST.iron);
  for (const z of [0.2, 1.28, 2.36]) {
   k.bx(0, 1.0, z, 1.3, 0.24, 0.16, 0.02);
   k.mirror(() => k.bx(0.72, 1.14, z, 0.34, 0.3, 0.13, 0.02, 0, 0, 0.62));
  }
  // hazard boards, dents patched over, a ladder, the walk on top with three hatches
  k.mirror(() => {
   k.use(ST.yellow);
   k.at(TR_ + 0.05, TY - 0.02, 1.28, PI / 4, 0, 0, () => k.bx(0, 0, 0, 0.02, 0.44, 0.44, 0.01));
   k.use(B);
   k.at(TR_ + 0.063, TY - 0.02, 1.28, PI / 4, 0, 0, () => k.bx(0, 0, 0, 0.012, 0.36, 0.36, 0.006));
   k.use(ST.amber);
   k.lathe(
    [
     [0.1, 0],
     [0.085, 0.1],
     [0.04, 0.2],
     [0, 0.27]
    ],
    10,
    TR_ + 0.07,
    TY - 0.12,
    1.28,
    0,
    0,
    0,
    {cr: -1}
   );
   patch(k, TR_ - 0.05, TY + 0.36, 0.42, 0.5, 0.34, ST.rusty, 0);
   patch(k, TR_ - 0.03, TY - 0.32, 2.05, 0.42, 0.3, O, 0.1);
  });
  k.use(ST.steel);
  k.bx(0, TY + TR_ + 0.04, 1.28, 0.5, 0.03, 2.7, 0.008);
  k.use(ST.iron);
  for (const q of [-1, 1]) {
   k.tube(
    [
     [q * 0.27, TY + TR_ + 0.05, 0],
     [q * 0.27, TY + TR_ + 0.34, 0.05],
     [q * 0.27, TY + TR_ + 0.34, 2.5],
     [q * 0.27, TY + TR_ + 0.05, 2.56]
    ],
    0.016,
    6,
    {sm: 2}
   );
   for (const z of [0.85, 1.7])
    k.tube(
     [
      [q * 0.27, TY + TR_ + 0.05, z],
      [q * 0.27, TY + TR_ + 0.34, z]
     ],
     0.012,
     5
    );
  }
  k.use(ST.worn);
  for (const z of [0.35, 1.28, 2.2]) {
   k.cyl(0, TY + TR_ + 0.1, z, 0.17, 0.17, 0.14, 0, 0, 0, 16);
   k.cyl(0, TY + TR_ + 0.19, z, 0.19, 0.19, 0.04, 0, 0, 0, 16);
   k.ring(0, TY + TR_ + 0.24, z, 0.08, 0.012, PI / 2, 0, 0, 12, 5);
  }
  k.use(ST.iron);
  for (const x of [0.62, 0.92])
   k.tube(
    [
     [x, 1.05, 3.05],
     [x, 2.3, 3.02],
     [x * 0.7, 2.86, 2.7]
    ],
    0.018,
    6,
    {sm: 2}
   );
  for (let i = 0; i < 5; i++)
   k.tube(
    [
     [0.62, 1.3 + i * 0.24, 3.04],
     [0.92, 1.3 + i * 0.24, 3.04]
    ],
    0.013,
    5
   );
  // valves, hoses and lockers below the tank
  k.mirror(() => {
   k.use(C);
   k.bx(0.98, 0.82, 0.55, 0.36, 0.42, 0.95, 0.03);
   k.use(ST.iron);
   k.bx(1.17, 0.84, 0.55, 0.02, 0.34, 0.8, 0.01);
   k.bx(1.19, 0.84, 0.8, 0.03, 0.05, 0.1, 0.01);
   k.use(ST.rubber || B);
   k.tube(
    [
     [1.05, 0.98, 1.2],
     [1.16, 0.9, 1.5],
     [1.1, 0.86, 1.75],
     [1.12, 0.98, 1.95]
    ],
    0.05,
    8,
    {sm: 3}
   );
  });
  k.use(ST.worn);
  for (let i = 0; i < 3; i++) {
   const x = -0.45 + i * 0.45;
   k.cyl(x, 0.92, 3.0, 0.07, 0.07, 0.3, PI / 2, 0, 0, 12);
   k.use(ST.red);
   k.ring(x, 0.92, 3.2, 0.1, 0.016, 0, 0, 0, 14, 5);
   k.bx(x, 0.92, 3.2, 0.18, 0.02, 0.02, 0.005);
   k.bx(x, 0.92, 3.2, 0.02, 0.18, 0.02, 0.005);
   k.use(ST.worn);
  }
  // gun step at the back with a rail of old road barrier
  k.use(ST.iron);
  k.bx(0, 1.03, 3.42, 2.3, 0.05, 0.78, 0.012);
  k.mirror(() => {
   k.tube(
    [
     [1.12, 1.04, 3.08],
     [1.12, 1.98, 3.08],
     [1.12, 2.02, 3.78],
     [1.12, 1.04, 3.78]
    ],
    0.028,
    7,
    {sm: 2}
   );
   k.tube(
    [
     [1.12, 1.5, 3.08],
     [1.12, 1.5, 3.78]
    ],
    0.018,
    6
   );
  });
  k.tube(
   [
    [-1.12, 2.0, 3.78],
    [1.12, 2.0, 3.78]
   ],
   0.028,
   7
  );
  k.use(ST.steel);
  k.bx(0, 1.5, 3.8, 2.24, 0.5, 0.03, 0.012);
  k.use(ST.red);
  for (let i = -3; i < 4; i++) k.bx(i * 0.32, 1.5, 3.82, 0.13, 0.48, 0.012, 0.004, 0, 0, 0.5);
  spikes(k, [-1.0, 1.99, 3.8], [1.0, 1.99, 3.8], 8, 0.2, [0.5, 0, 0]);
  // stacks, roof lamps, horns, ram, spikes along the sills
  k.mirror(() => {
   k.use(ST.rusty);
   k.tube(
    [
     [0.8, 0.75, -0.45],
     [1.02, 0.8, -0.42],
     [1.02, 1.2, -0.42],
     [1.02, 3.0, -0.42]
    ],
    0.075,
    9,
    {sm: 3}
   );
   k.use(ST.chrome);
   k.cyl(1.02, 1.9, -0.42, 0.1, 0.1, 0.8, 0, 0, 0, 14);
   k.use(B);
   k.ring(1.02, 3.0, -0.42, 0.075, 0.016, PI / 2, 0, 0, 12, 5);
   spikes(k, [1.2, 0.68, -0.2], [1.2, 0.68, 1.4], 6, 0.26, [0, 0, -PI / 2]);
  });
  k.use(ST.chrome);
  k.mirror(() =>
   k.at(0.2, 2.55, -1.45, -PI / 2, 0, 0, () =>
    k.lathe(
     [
      [0.02, -0.3],
      [0.03, 0],
      [0.05, 0.14],
      [0.1, 0.24]
     ],
     12,
     0,
     0,
     0,
     0,
     0,
     0,
     {cr: -1}
    )
   )
  );
  k.mirror(() => lamp(k, 0.74, 1.22, -3.08, 0.18, 1, {s: C}), 1);
  k.mirror(() => lamp(k, 0.4, 2.62, -1.6, 0.12, 1, {s: B}), 1);
  k.mirror(() => tail(k, 0.9, 0.86, 3.83, 3), 1);
  k.use(ST.steel);
  k.bx(0, 0.66, 3.78, 2.2, 0.2, 0.1, 0.03);
  plough(k, {f: -3.2, r: 3.8, x: 1.06}, ST.rusty);
  skull(k, 0, 1.72, -3.12, 0.15);
  k.use(ST.bone);
  for (const q of [-1, 1])
   k.tube(
    [
     [q * 0.1, 1.78, -3.1],
     [q * 0.42, 1.92, -3.12],
     [q * 0.62, 2.2, -3.02]
    ],
    u => 0.034 - 0.022 * u,
    6,
    {sm: 3}
   );
  drum(k, -0.62, 2.52, -1.2, ST.rusty, 0.16, 0.42);
  k.use(ST.rope);
  k.tube(
   [
    [-0.82, 2.5, -1.2],
    [-0.62, 2.97, -1.2],
    [-0.42, 2.5, -1.2]
   ],
   0.012,
   4
  );
  plate(k, 'p3', -0.6, 0.68, 3.84, 0);
  chair(k, -0.46, 1.3, -1.18);
  chair(k, 0.46, 1.3, -1.18, ST.canvas);
  k.use(ST.dash);
  k.bx(0, 1.64, -1.8, 1.7, 0.18, 0.26, 0.06);
  k.use(ST.face, {gl: 6});
  k.pic(-0.46, 1.69, -1.66, 0.16, 0.16, -0.3, 0, 0, PIC.g2);
  k.pic(-0.27, 1.69, -1.66, 0.12, 0.12, -0.3, 0, 0, PIC.g0);
  return {sw: [-0.46, 1.7, -1.6], swr: -0.8, lampY: 1.2};
 }
};
Object.assign(M, bodies({cab, lamp, chair, grille, plate: (...a) => plate(...a), spikes, under, handle, wheel, jerry}));
const WH = {
 buggy: [
  [0.42, 0.3, {rim: 0.21, lug: 2, n: 24, nuts: 5}],
  [0.54, 0.42, {rim: 0.25, lug: 2, n: 26, nuts: 5}]
 ],
 tanker: [
  [0.52, 0.36, {rim: 0.28, lug: 2, n: 30, nuts: 8}],
  [0.6, 0.58, {rim: 0.31, lug: 2, n: 30, nuts: 8}]
 ],
 van: [
  [0.43, 0.3, {rim: 0.25, lug: 1, n: 28, nuts: 6}],
  [0.52, 0.4, {rim: 0.28, lug: 2, n: 28, nuts: 6}]
 ]
};
// ---- salvage: what each gang welds on. One body mesh per car, so all of it costs no extra draw calls ----
export const GANG = {
 scrap: {a: '#7a4326', b: '#9a8a66', d: '#2b2430'},
 salt: {a: '#cfc6ad', b: '#8a2e1c', d: '#6a2a1a'},
 timber: {a: '#3c4a2c', b: '#b85a1a', d: '#2a2118'},
 toll: {a: '#41464b', b: '#c99a1c', d: '#1c1f23'}
};
// per car: nose, tail, half width, roof y and z, height of the flank plates, engine spot, load spot
for (const t in SPEC)
 WH[t] = SPEC[t].R.map((R, i) => [
  R,
  (SPEC[t].bed ? 0.33 : SPEC[t].flare || SPEC[t].cargo ? 0.29 : 0.25) + i * 0.04,
  {rim: R * 0.62, lug: SPEC[t].flare ? 2 : 1, n: 26, nuts: 5}
 ]);
const DIM = {
 buggy: {f: -1.95, r: 1.55, x: 0.64, ry: 1.86, rz: 0.2, py: 0.6, door: 0, load: [0, 0.98, 0.75]},
 van: {f: -2.46, r: 2.76, x: 1.0, ry: 2.44, rz: 0.3, py: 0.9, door: 0.2, load: [-0.4, 2.5, 1.4]}
};
// a plate welded on: lumpy seam bead all round, rivets at the corners. Faces out sideways
for (const t in SPEC) DIM[t] = dimOf(t);
const patch = (...a) => patch_(...a);
function patch_(k, x, y, z, w, h, s, tilt = 0) {
 const d = sign(x) || 1;
 k.at(x, y, z, tilt, 0, 0, () => {
  k.use(s);
  k.bx(0, 0, 0, 0.022, h, w, 0.006);
  k.use(ST.iron);
  const pts = [];
  for (const [a, b] of [
   [-1, -1],
   [1, -1],
   [1, 1],
   [-1, 1],
   [-1, -1]
  ])
   pts.push([d * 0.012, (b * h) / 2, (a * w) / 2]);
  for (let i = 0; i < 4; i++)
   k.tube(
    seq(0, 1, 7).map(t => [pts[i][0], lerp(pts[i][1], pts[i + 1][1], t) + ((t * 7) % 2 < 1 ? 0.006 : -0.004), lerp(pts[i][2], pts[i + 1][2], t)]),
    0.011,
    4
   );
  k.use(ST.worn);
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.sph(d * 0.016, b * (h / 2 - 0.05), a * (w / 2 - 0.05), 0.018, 1, 6);
 });
}
const lash = (k, x, y, z, rx, ry, h) => {
 k.use(ST.rope);
 for (const q of [-1, 1])
  k.tube(
   [
    [x - rx, y, z + q * ry],
    [x - rx * 0.7, y + h, z + q * ry],
    [x + rx * 0.7, y + h, z + q * ry],
    [x + rx, y, z + q * ry]
   ],
   0.012,
   4
  );
};
function chain(k, a, b, n = 8, sag = 0.12) {
 k.use(ST.iron);
 for (let i = 0; i < n; i++) {
  const t = (i + 0.5) / n;
  k.ring(lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sin(t * PI) * sag, lerp(a[2], b[2], t), 0.035, 0.009, i % 2 ? PI / 2 : 0, i % 2 ? 0 : 0.6, 0, 8, 4);
 }
}
const skull = (k, x, y, z, r) => {
 k.use(ST.bone);
 k.sph(x, y, z, r, 1.05, 9);
 k.bx(x, y - r * 0.85, z - r * 0.25, r * 1.05, r * 0.55, r * 1.0, 0.015);
 k.use(ST.black);
 for (const q of [-1, 1]) k.sph(x + q * r * 0.38, y - r * 0.05, z - r * 0.86, r * 0.27, 1, 6);
 k.bx(x, y - r * 0.4, z - r * 0.95, r * 0.18, r * 0.26, 0.02, 0.004);
};
function plough(k, D, s) {
 const z = D.f - 0.12,
  w = D.x + 0.14;
 k.use(s);
 k.mirror(() => {
  k.sheet(seq(0, 1, 6), seq(0, 1, 4), (u, v) => [u * w, 0.26 + v * 0.42 + 0.04 * sin(v * PI), z - 0.3 + u * 0.34 + 0.09 * sin(v * PI)], {
   t: 0.03,
   o: [0.3, 0, -1]
  });
  k.use(ST.worn);
  k.tube(
   [
    [0, 0.26, z - 0.31],
    [w, 0.26, z + 0.03]
   ],
   0.022,
   6
  );
  k.tube(
   [
    [0, 0.68, z - 0.31],
    [w, 0.68, z + 0.03]
   ],
   0.026,
   6
  );
  k.rivets([0.1, 0.45, z - 0.34], [w - 0.1, 0.45, z - 0.04], 7, [0.3, 0, -1], 0.02);
  k.use(ST.iron);
  k.tube(
   [
    [w * 0.6, 0.5, z - 0.05],
    [0.45, 0.5, D.f + 0.45]
   ],
   0.045,
   6
  );
  k.use(s);
 });
 k.use(ST.worn);
 for (let i = -3; i <= 3; i++) {
  if (!i) continue;
  const u = abs(i) / 3.3;
  k.at(sign(i) * u * w, 0.3, z - 0.3 + u * 0.34, -PI / 2, 0, -sign(i) * 0.5, () =>
   k.lathe(
    [
     [0.038, 0],
     [0.03, 0.03],
     [0, 0.24]
    ],
    6,
    0,
    0,
    0
   )
  );
 }
}
function engine(k, [y, z]) {
 k.use(ST.iron);
 k.bx(0, y, z, 0.46, 0.2, 0.66, 0.04);
 k.use(ST.worn);
 k.mirror(() => {
  k.bx(0.2, y + 0.07, z, 0.17, 0.12, 0.58, 0.025, 0, 0, -0.45);
  for (let i = 0; i < 4; i++) {
   const q = z - 0.22 + i * 0.145;
   k.use(ST.rusty);
   k.tube(
    [
     [0.27, y + 0.05, q],
     [0.4, y + 0.03, q],
     [0.48, y + 0.2, q + 0.04],
     [0.52, y + 0.5 + i * 0.04, q + 0.14]
    ],
    0.036,
    6,
    {sm: 3}
   );
   k.use(ST.black);
   k.ring(0.52, y + 0.5 + i * 0.04, q + 0.14, 0.038, 0.01, PI / 2 - 0.35, 0, 0, 8, 4);
  }
  k.use(ST.worn);
 });
 k.use(ST.chrome);
 k.bx(0, y + 0.21, z, 0.34, 0.18, 0.44, 0.06);
 k.use(ST.iron);
 for (let i = 0; i < 6; i++) k.bx(0, y + 0.31, z - 0.17 + i * 0.068, 0.36, 0.012, 0.022, 0.004);
 k.use(ST.red);
 k.bx(0, y + 0.39, z - 0.02, 0.3, 0.13, 0.3, 0.05);
 k.use(ST.black);
 for (const q of [-1, 0, 1]) k.cyl(q * 0.085, y + 0.4, z - 0.19, 0.035, 0.04, 0.05, PI / 2, 0, 0, 8);
 k.use(ST.worn);
 k.cyl(0, y + 0.05, z - 0.42, 0.11, 0.11, 0.05, PI / 2, 0, 0, 12);
 k.cyl(0, y + 0.27, z - 0.36, 0.07, 0.07, 0.05, PI / 2, 0, 0, 10);
 k.use(ST.black);
 k.tube(
  [
   [0, y + 0.16, z - 0.44],
   [-0.08, y + 0.3, z - 0.38],
   [0, y + 0.34, z - 0.37],
   [0.1, y + 0.1, z - 0.44],
   [0, y - 0.06, z - 0.44],
   [0, y + 0.16, z - 0.44]
  ],
  0.012,
  4
 );
}
function harpoon(k, x, y, z) {
 k.use(ST.iron);
 k.cyl(x, y + 0.25, z, 0.05, 0.08, 0.5, 0, 0, 0, 8);
 k.bx(x, y + 0.55, z, 0.12, 0.1, 0.5, 0.02);
 k.use(ST.rusty);
 for (const q of [-1, 1])
  k.tube(
   [
    [x, y + 0.57, z - 0.18],
    [x + q * 0.3, y + 0.6, z - 0.08],
    [x + q * 0.36, y + 0.6, z + 0.08]
   ],
   0.02,
   5,
   {sm: 3}
  );
 k.use(ST.rope);
 k.tube(
  [
   [x - 0.36, y + 0.6, z + 0.08],
   [x, y + 0.62, z + 0.2],
   [x + 0.36, y + 0.6, z + 0.08]
  ],
  0.008,
  4
 );
 k.use(ST.worn);
 k.tube(
  [
   [x, y + 0.63, z + 0.3],
   [x, y + 0.63, z - 0.85]
  ],
  0.022,
  6
 );
 k.at(x, y + 0.63, z - 0.85, -PI / 2, 0, 0, () => {
  k.lathe(
   [
    [0.06, 0],
    [0, 0.22]
   ],
   4,
   0,
   0,
   0
  );
  k.bx(0.05, -0.02, 0, 0.02, 0.1, 0.02, 0.004, 0, 0, 0.6);
  k.bx(-0.05, -0.02, 0, 0.02, 0.1, 0.02, 0.004, 0, 0, -0.6);
 });
 k.use(ST.wood);
 k.ring(x, y + 0.3, z + 0.12, 0.11, 0.022, 0, PI / 2, 0, 12, 5);
}
// the front doors: hinge line z0, back edge z1, bottom, belt line, how far out things count as door
export const HINGE = {van: [-1.9, -0.62, 0.5, 1.42, 0.88], tanker: [-1.95, -0.62, 0.78, 1.7, 0.9]};
for (const t in SPEC) HINGE[t] = hingeOf(t);
/** take everything that belongs to a door out of a finished body. Gives back [left, right] and leaves the rest in k */
function cutDoors(k, t) {
 const H = HINGE[t];
 if (!H) return null;
 const [z0, z1, y0, y1, x0] = H,
  n = k.P.length / 3,
  up = new Int32Array(n).map((_, i) => i),
  f = i => {
   while (up[i] !== i) i = up[i] = up[up[i]];
   return i;
  };
 for (let i = 0; i < k.I.length; i += 3) {
  const a = f(k.I[i]);
  up[f(k.I[i + 1])] = a;
  up[f(k.I[i + 2])] = a;
 }
 const bad = new Map();
 for (let i = 0; i < n; i++) {
  const r = f(i),
   x = k.P[i * 3],
   y = k.P[i * 3 + 1],
   z = k.P[i * 3 + 2],
   s = x > 0 ? 1 : 0,
   o = bad.get(r);
  if (o === -1) continue;
  bad.set(r, abs(x) < x0 - 0.05 || z < z0 - 0.05 || z > z1 + 0.05 || y < y0 - 0.06 || y > y1 + 0.09 || (o !== undefined && o !== s) ? -1 : s);
 }
 const part = w => {
  const q = new Coach(),
   mp = new Map();
  for (let i = 0; i < n; i++)
   if (bad.get(f(i)) === w) {
    mp.set(i, mp.size);
    for (const [a, m] of [
     ['P', 3],
     ['N', 3],
     ['C', 4],
     ['M', 4],
     ['T', 2],
     ['D', 1]
    ])
     for (let j = 0; j < m; j++) q[a].push(k[a][i * m + j]);
   }
  for (const i of k.I) if (mp.has(i)) q.I.push(mp.get(i));
  return q;
 };
 const L = part(0),
  R = part(1),
  rest = part(-1);
 for (const a of ['P', 'N', 'C', 'M', 'T', 'D', 'I']) k[a] = rest[a];
 return [L, R];
}
// a welded plate that would hold a door shut goes beside the door
const clear = (t, z, w) => {
 const H = HINGE[t];
 if (!H) return z;
 for (const e of [H[0], H[1]]) if (abs(z - e) < w / 2 + 0.03) return z < e ? e - w / 2 - 0.05 : e + w / 2 + 0.05;
 return z;
};
function salvage(k, t, n, Q) {
 const patch = (k, x, y, z, w, h, s, tl) => patch_(k, x, y, clear(t, z, w), w, h, s, tl);
 const D = DIM[t],
  {f, r, x, py} = D,
  A = tint(ST.paint, Q.a),
  B = tint(ST.paint, Q.b),
  P = [ST.rusty, ST.iron, B, ST.steel, A];
 // welded flank plates, never the same both sides
 patch(k, x + 0.07, py, D.door + 0.75, 0.55, 0.34, P[0], 0.08);
 patch(k, -x - 0.07, py + 0.04, D.door + 0.55, 0.7, 0.3, P[2], -0.06);
 patch(k, x + 0.08, py - 0.14, D.door - 0.25, 0.62, 0.24, P[1], -0.1);
 patch(k, -x - 0.08, py - 0.1, D.door - 0.45, 0.46, 0.36, P[3], 0.12);
 patch(k, x + 0.09, py + 0.1, r - 0.55, 0.42, 0.3, P[4], -0.14);
 patch(k, -x - 0.09, py, r - 0.6, 0.5, 0.34, P[0], 0.05);
 plough(k, D, n === 'toll' ? B : n === 'salt' ? A : ST.rusty);
 if (D.eng) engine(k, D.eng);
 if (t === 'van') {
  k.mirror(() => {
   k.use(ST.rusty);
   k.tube(
    [
     [0.98, 0.55, -1.0],
     [1.1, 0.6, -0.7],
     [1.12, 0.9, -0.62],
     [1.12, 2.75, -0.62]
    ],
    0.07,
    8,
    {sm: 3}
   );
   k.use(ST.black);
   k.ring(1.12, 2.75, -0.62, 0.07, 0.016, PI / 2, 0, 0, 10, 5);
   k.use(ST.iron);
   for (const y of [1.2, 1.9]) k.ring(1.12, y, -0.62, 0.075, 0.014, PI / 2, 0, 0, 10, 4);
  });
 }
 // cage and rails over the cab
 if (t !== 'buggy') {
  const y = D.ry + 0.13,
   z = D.rz,
   w = x * 0.72;
  k.use(ST.iron);
  k.mirror(() => {
   k.tube(
    [
     [w, y - 0.12, z - 0.62],
     [w, y + 0.06, z - 0.5],
     [w, y + 0.06, z + 0.55],
     [w, y - 0.14, z + 0.66]
    ],
    0.03,
    6,
    {sm: 2}
   );
   k.use(ST.worn);
   for (let i = 0; i < 4; i++)
    k.at(w, y + 0.08, z - 0.42 + i * 0.3, 0, 0, -0.35, () =>
     k.lathe(
      [
       [0.03, 0],
       [0, 0.16]
      ],
      6,
      0,
      0,
      0
     )
    );
   k.use(ST.iron);
  });
  for (let i = 0; i < 4; i++)
   k.tube(
    [
     [-w, y + 0.06, z - 0.5 + i * 0.35],
     [w, y + 0.06, z - 0.5 + i * 0.35]
    ],
    0.02,
    5
   );
  chain(k, [-w, y, z - 0.62], [w, y, z - 0.62], 10, 0.14);
 }
 // drum and spare wheel tied on, a harpoon post
 const [lx, ly, lz] = D.load;
 drum(k, lx + (t === 'van' ? 0 : 0.42), ly, lz + (SPEC[t] ? 0.2 : t === 'buggy' ? 0.2 : -0.1), ST.rusty, 0.2, t === 'buggy' ? 0.45 : 0.54);
 lash(k, lx + (t === 'van' ? 0 : 0.42), ly, lz + (SPEC[t] ? 0.2 : t === 'buggy' ? 0.2 : -0.1), 0.27, 0.1, t === 'buggy' ? 0.47 : 0.56);
 if (t !== 'buggy') {
  k.at(-0.4, ly + 0.16, lz, 0, 0, PI / 2, () => wheel(k, 0.34, 0.22, {rim: 0.19, lug: 1, n: 20, nuts: 5}));
  lash(k, -0.4, ly, lz, 0.14, 0.2, 0.34);
 }
 harpoon(
  k,
  t === 'buggy' ? -0.22 : -0.25,
  D.post ? D.post[0] : t === 'van' ? 2.42 : SPEC[t] ? D.ry - 0.02 : 1.84,
  D.post ? D.post[1] : t === 'van' ? -0.7 : SPEC[t] ? D.rz + 0.15 : 0.55
 );
 chain(k, [x + 0.1, py + 0.1, r - 0.3], [0.3, 0.55, r + 0.06], 9, 0.2);
 chain(k, [-x - 0.1, 0.6, f + 0.5], [-0.5, 0.55, f - 0.05], 7, 0.1);
 // ---- the gang's own things ----
 const tx = -x * 0.82,
  tz = t === 'box' ? 0.35 : r - 0.35,
  top = D.ry + 1.35;
 if (n === 'salt') {
  // red hands on the doors, salt crust along the sills, a long pole with skull and torn red cloth
  k.use(tint(ST.paint, '#9a1c10'));
  for (const q of [-1, 1])
   for (const [dz, dy, s, a] of [
    [0, 0.1, 1, 0.25],
    [0.42, -0.02, 0.85, -0.35],
    [-0.5, -0.1, 0.7, 0.6]
   ])
    k.at(q * (x + 0.105), py + 0.08 + dy, D.door + dz, q * a, 0, 0, () => {
     k.bx(0, 0, 0, 0.012, 0.13 * s, 0.12 * s, 0.004);
     for (let i = 0; i < 4; i++) k.bx(0, 0.12 * s - abs(i - 1.4) * 0.012, (i - 1.5) * 0.033 * s, 0.012, 0.13 * s, 0.025 * s, 0.008, (i - 1.5) * 0.13);
     k.bx(0, 0.02, -0.095 * s, 0.012, 0.11 * s, 0.032 * s, 0.008, -0.8);
    });
  k.use(ST.bone);
  for (const q of [-1, 1])
   for (let i = 0; i < 16; i++) {
    const z = f + 0.7 + (i * (r - f - 1.1)) / 16;
    k.sph(q * (x - 0.02 + 0.04 * sin(i * 7)), 0.46 + 0.03 * sin(i * 3), z, 0.035 + 0.028 * abs(sin(i * 5.3)), 0.55, 5);
   }
  k.use(ST.wood2);
  k.tube(
   [
    [tx, 0.8, tz],
    [tx - 0.05, top, tz + 0.14]
   ],
   0.035,
   7
  );
  k.use(B);
  k.sheet(
   seq(0, 1, 8),
   seq(0, 1, 3),
   (u, v) => [tx - 0.05 + 0.06 * sin(u * 9) * u, top - 0.1 - v * (0.42 - u * 0.22) - u * 0.06 + (v > 0.9 ? 0.09 * sin(u * 23) : 0), tz + 0.14 + u * 0.95],
   {t: 0.006, o: [1, 0, 0]}
  );
  skull(k, tx - 0.05, top + 0.1, tz + 0.14, 0.13);
  skull(k, 0, 0.82, f - 0.3, 0.14);
  k.use(ST.bone);
  for (const q of [-1, 1])
   k.tube(
    [
     [q * 0.1, 0.86, f - 0.28],
     [q * 0.4, 0.95, f - 0.3],
     [q * 0.55, 1.18, f - 0.24]
    ],
    0.03,
    6,
    {sm: 3}
   );
 }
 if (n === 'timber') {
  // log ram with pale cut ends, winch and hook, saw blades on the doors, a jib with antlers
  const lg = (y, z, rr, w) => {
   k.use(ST.wood2);
   k.cyl(0, y, z, rr, rr * 0.94, w * 2, 0, 0, PI / 2, 10);
   k.use(ST.wood3);
   for (const q of [-1, 1]) {
    k.cyl(q * (w + 0.004), y, z, rr * 0.82, rr * 0.82, 0.012, 0, 0, PI / 2, 10);
    k.ring(q * (w + 0.012), y, z, rr * 0.4, 0.008, 0, PI / 2, 0, 10, 4);
   }
   k.use(ST.iron);
   for (const q of [-0.55, 0.55]) k.ring(q * w, y, z, rr + 0.008, 0.018, 0, PI / 2, 0, 12, 4);
  };
  lg(0.72, f - 0.46, 0.13, x + 0.28);
  lg(0.98, f - 0.36, 0.1, x + 0.1);
  k.use(ST.iron);
  k.mirror(() => {
   k.tube(
    [
     [0.5, 0.62, f + 0.3],
     [0.5, 0.72, f - 0.4]
    ],
    0.05,
    6
   );
  });
  k.cyl(0, 0.9, f - 0.12, 0.1, 0.1, 0.42, 0, 0, PI / 2, 10);
  k.use(ST.rope);
  for (let i = 0; i < 6; i++) k.ring(-0.13 + i * 0.052, 0.9, f - 0.12, 0.11, 0.022, 0, PI / 2, 0, 10, 4);
  k.tube(
   [
    [0.05, 1, f - 0.14],
    [0.12, 0.9, f - 0.6],
    [0.14, 0.66, f - 0.62]
   ],
   0.016,
   5,
   {sm: 3}
  );
  k.use(ST.worn);
  k.ring(0.14, 0.56, f - 0.62, 0.075, 0.022, 0, 0.4, -0.5, 10, 5, PI * 1.45);
  for (const q of [-1, 1]) {
   const X = q * (x + 0.115),
    Z = D.door - 0.02;
   k.use(ST.worn);
   k.cyl(X, py + 0.16, Z, 0.2, 0.2, 0.016, 0, 0, PI / 2, 18);
   for (let i = 0; i < 14; i++) {
    const a = (i / 14) * PI * 2;
    k.at(X, py + 0.16 + sin(a) * 0.21, Z + cos(a) * 0.21, -a + 0.4, 0, 0, () => k.bx(0, 0, 0, 0.014, 0.07, 0.055, 0.003));
   }
   k.use(B);
   k.cyl(X + q * 0.012, py + 0.16, Z, 0.075, 0.075, 0.012, 0, 0, PI / 2, 10);
  }
  k.use(ST.wood);
  k.tube(
   [
    [tx, 0.85, tz],
    [tx + 0.1, top, tz - 0.1]
   ],
   0.07,
   8
  );
  k.tube(
   [
    [tx + 0.1, top, tz - 0.1],
    [tx + 0.55, top + 0.2, tz + 0.55]
   ],
   0.05,
   7
  );
  k.tube(
   [
    [tx + 0.05, top * 0.7, tz - 0.05],
    [tx + 0.35, top + 0.09, tz + 0.3]
   ],
   0.03,
   6
  );
  chain(k, [tx + 0.55, top + 0.18, tz + 0.55], [tx + 0.55, top - 0.55, tz + 0.55], 9, 0);
  k.use(ST.worn);
  k.ring(tx + 0.55, top - 0.64, tz + 0.55, 0.08, 0.022, 0, 0, PI * 0.6, 10, 5, PI * 1.45);
  k.use(ST.bone);
  for (const q of [-1, 1]) {
   const y = D.ry + 0.2,
    z = D.rz - 0.6;
   k.tube(
    [
     [q * 0.08, y, z],
     [q * 0.34, y + 0.18, z],
     [q * 0.6, y + 0.22, z - 0.05],
     [q * 0.74, y + 0.46, z - 0.08]
    ],
    u => 0.04 - 0.028 * u,
    6,
    {sm: 3}
   );
   for (const [a, b] of [
    [0.34, 0.18],
    [0.56, 0.22]
   ])
    k.tube(
     [
      [q * a, y + b, z],
      [q * (a + 0.02), y + b + 0.24, z - 0.04]
     ],
     u => 0.026 - 0.018 * u,
     5
    );
  }
  skull(k, 0, D.ry + 0.2, D.rz - 0.62, 0.11);
 }
 if (n === 'toll') {
  // road signs as armour, a striped barrier across the nose, beacons, a traffic light on a post
  const R_ = tint(ST.paint, '#a3170f'),
   W = tint(ST.paint, '#d8d4c4');
  for (const q of [-1, 1]) {
   const X = q * (x + 0.12);
   k.use(ST.steel);
   k.cyl(X, py + 0.14, D.door, 0.27, 0.27, 0.018, 0, 0, PI / 2, 20);
   k.use(q > 0 ? R_ : B);
   k.cyl(X + q * 0.012, py + 0.14, D.door, 0.235, 0.235, 0.012, 0, 0, PI / 2, 20);
   k.use(q > 0 ? W : ST.black);
   k.bx(X + q * 0.022, py + 0.14, D.door, 0.012, q > 0 ? 0.085 : 0.3, q > 0 ? 0.33 : 0.06, 0.004);
   if (q < 0) k.bx(X + q * 0.024, py + 0.2, D.door, 0.012, 0.06, 0.2, 0.004);
   k.use(B);
   k.bx(q * (x + 0.1), py - 0.12, D.door + 1.15, 0.018, 0.24, 0.8, 0.004, 0.04);
   k.use(ST.black);
   for (let i = 0; i < 4; i++) k.bx(q * (x + 0.112), py - 0.12, D.door + 0.86 + i * 0.2, 0.012, 0.27, 0.055, 0.003, 0.6);
  }
  k.use(W);
  k.bx(0, 0.86, f - 0.3, x * 2 + 0.3, 0.16, 0.05, 0.012);
  k.use(R_);
  for (let i = -4; i <= 4; i++) k.bx((i * (x * 2 + 0.2)) / 9, 0.86, f - 0.33, 0.11, 0.165, 0.012, 0.003, 0, 0, 0.55);
  k.use(ST.iron);
  k.mirror(() =>
   k.tube(
    [
     [0.6, 0.62, f + 0.2],
     [0.62, 0.86, f - 0.28]
    ],
    0.035,
    6
   )
  );
  k.mirror(() => {
   const y = D.ry + 0.22,
    z = D.rz - 0.56;
   k.use(ST.black);
   k.cyl(0.3, y, z, 0.1, 0.11, 0.06, 0, 0, 0, 10);
   k.use(ST.amber, {gl: 7});
   k.sph(0.3, y + 0.07, z, 0.085, 1, 10);
   k.use(ST.iron);
   k.ring(0.3, y + 0.09, z, 0.095, 0.008, PI / 2, 0, 0, 10, 4);
  });
  k.use(ST.iron);
  k.tube(
   [
    [tx, 0.8, tz],
    [tx, top - 0.25, tz]
   ],
   0.045,
   8
  );
  k.use(ST.black);
  k.bx(tx, top, tz, 0.22, 0.58, 0.2, 0.04);
  for (const [dy, s, gl] of [
   [0.17, ST.redl, 3],
   [0, ST.amber, 7],
   [-0.17, ST.olive, 0]
  ])
   for (const d of [-1, 1]) {
    k.use(s, {gl});
    k.cyl(tx, top + dy, tz + d * 0.105, 0.065, 0.065, 0.02, PI / 2, 0, 0, 12);
    k.use(ST.black);
    k.ring(tx, top + dy, tz + d * 0.115, 0.075, 0.014, 0, 0, d > 0 ? 0 : 0, 10, 4, PI);
   }
 }
 if (n === 'scrap') {
  k.use(ST.iron);
  k.tube(
   [
    [tx, 0.8, tz],
    [tx, top - 0.3, tz]
   ],
   0.035,
   7
  );
  k.at(tx, top - 0.15, tz, 0, PI / 2, 0, () => wheel(k, 0.24, 0.16, {rim: 0.14, lug: 1, n: 16, nuts: 4}));
 }
}
// the same build for far away: fewer sides, no small parts
class Lite extends Coach {
 bx(x, y, z, w, h, d, r, rx = 0, ry = 0, rz = 0) {
  const m = [w, h, d].sort((a, b) => a - b);
  if (m[2] < 0.3 || m[1] < 0.09) return this;
  return this.at(x, y, z, rx, ry, rz, () => {
   const H = [w / 2, h / 2, d / 2];
   for (let a = 0; a < 3; a++)
    for (const s of [-1, 1]) {
     const b = (a + 1) % 3,
      c = (a + 2) % 3,
      n = [0, 0, 0];
     n[a] = s;
     this.q(
      ...[
       [-1, -1],
       [1, -1],
       [1, 1],
       [-1, 1]
      ].map(([p, q]) => {
       const v = [0, 0, 0];
       v[a] = s * H[a];
       v[b] = p * H[b];
       v[c] = q * H[c];
       return this.v(...v, ...n, 0.2);
      })
     );
    }
  });
 }
 tube(pts, r, n, o = {}) {
  const q = typeof r === 'function' ? r(0) : r;
  if (q < 0.028) return this;
  return super.tube(o.closed || pts.length < 4 ? pts : pts.filter((_, i) => !(i & 1) || i === pts.length - 1), r, 4, {...o, sm: 0});
 }
 lathe(pts, n, x, y, z, rx, ry, rz, o) {
  const R = Math.max(...pts.map(p => p[0]));
  if (R < 0.085) return this;
  return super.lathe(pts.length > 4 ? pts.filter((_, i) => !(i & 1) || i === pts.length - 1) : pts, min(n, R > 0.3 ? 10 : 6), x, y, z, rx, ry, rz, o);
 }
 ring(x, y, z, R, r, rx, ry, rz, n, k, arc) {
  return r < 0.03 ? this : super.ring(x, y, z, R, r, rx, ry, rz, 8, 3, arc);
 }
 sheet(us, vs, f, o = {}) {
  const th = a => {
   const n = max(1, Math.round((a.length - 1) / 3));
   return Array.from({length: n + 1}, (_, i) => a[Math.round((i * (a.length - 1)) / n)]);
  };
  return super.sheet(th(us), th(vs), f, {...o, t: 0});
 }
 rivets() {
  return this;
 }
 bolt() {
  return this;
 }
}
const hubSpike = (c, r, w) => {
 c.use(ST.worn);
 c.at(w / 2, 0, 0, 0, 0, -PI / 2, () =>
  c.lathe(
   [
    [0.085, -0.04],
    [0.075, 0.04],
    [0.03, 0.1],
    [0, 0.3]
   ],
   7,
   0,
   0,
   0
  )
 );
 for (let i = 0; i < 5; i++) {
  const a = i * 1.2566;
  c.at(w / 2 - 0.02, sin(a) * r * 0.34, cos(a) * r * 0.34, 0, 0, -PI / 2, () =>
   c.lathe(
    [
     [0.028, 0],
     [0, 0.13]
    ],
    5,
    0,
    0,
    0
   )
  );
 }
};
const made = {},
 tyres = {},
 wheels = {},
 steers = [];
export const CARSTAT = {};
function wheelGeo(t, low) {
 const key = WH[t].join() + t + low;
 return (wheels[key] ??= WH[t].map(([r, w, q]) => {
  const c = new (low ? Lite : Coach)();
  c.dn = 0;
  wheel(c, r, w, low ? {...q, n: 10, lug: 0, nuts: 0} : q);
  hubSpike(c, r, w);
  if (!low) bake([c], {cell: 0.035, len: 0.22});
  return c;
 }));
}
export function carModel(t, n = 'scrap', low = false) {
 const key = t + n + (low ? '~' : '');
 if (made[key]) return made[key];
 const t0 = performance.now(),
  Q = GANG[n] || GANG.scrap,
  k = new (low ? Lite : Coach)(),
  o = M[t](k, null, Q);
 if (t !== 'tanker') salvage(k, t, n, Q);
 if (!low) bake([k], {cell: 0.09, len: 0.8});
 const drs = low ? null : cutDoors(k, t),
  H = HINGE[t];
 const ws = wheelGeo(t, low),
  w = ws.map(c => (c.g ??= c.geo()));
 let st = steers[0];
 if (!st) {
  const s = new Coach();
  s.use(ST.black);
  s.ring(0, 0, 0, 0.17, 0.018, 0, 0, 0, 22, 7);
  s.use(ST.iron);
  for (let i = 0; i < 3; i++) s.at(0, 0, 0, 0, 0, i * 2.094 + 0.52, () => s.bx(0.08, 0, -0.01, 0.16, 0.03, 0.012, 0.004));
  s.cyl(0, 0, -0.01, 0.035, 0.035, 0.03, PI / 2);
  s.cyl(0, 0, -0.16, 0.016, 0.016, 0.3, PI / 2);
  bake([s], {cell: 0.03, len: 0.2});
  st = steers[0] = s.geo();
 }
 CARSTAT[key] = {tris: k.tris, wheel: ws.map(c => c.tris), ms: Math.round(performance.now() - t0)};
 return (made[key] = {
  ...o,
  doors: drs && drs.map((q, i) => q.geo((i ? 1 : -1) * (H[4] + 0.06), 0, H[0])),
  body: k.geo(),
  wheel: w.length > 1 ? w : [w[0], w[0]],
  steer: st
 });
}

// ---- what a garage can bolt on: a plough, plates, straight pipes ----
const KD = {
  buggy: [-1.95, 0.86, 0.74, 0.4, 0.9, -0.62, 0.62, 0.62],
  van: [-2.5, 1.04, 1.12, 0.55, 1.62, -1.5, 1.5, 0.5],
  tanker: [-3.25, 1.02, 1.1, 0.75, 1.6, -1.9, -0.65, 0.8]
 },
 kits = {};
for (const t in SPEC) KD[t] = kitOf(t);
export function carKit(t) {
 if (kits[t]) return kits[t];
 const [z0, w, x, y0, y1, a, b, yp] = KD[t],
  mk = (f, dr) => {
   const k = new Coach();
   f(k);
   bake([k], {cell: 0.07, len: 0.6});
   const D = dr ? cutDoors(k, t) : null,
    H = HINGE[t],
    g = k.geo();
   if (D) g.userData.doors = D.map((q, i) => q.geo((i ? 1 : -1) * (H[4] + 0.06), 0, H[0]));
   return g;
  };
 return (kits[t] = {
  ram: mk(k => {
   k.use(ST.steel);
   k.sheet(seq(-1, 1, 14), seq(0, 1, 6), (u, v) => [u * w * 1.04, 0.24 + 0.62 * v, z0 - 0.42 + 0.36 * abs(u) ** 1.3 - 0.1 * sin(v * PI) + 0.1 * v], {
    t: 0.035,
    o: [0, 0, -1],
    in: ST.rusty
   });
   k.use(ST.yellow);
   for (const u of [-0.8, -0.4, 0.4, 0.8]) k.bx(u * w, 0.55, z0 - 0.46 + 0.36 * abs(u) ** 1.3 - 0.055, 0.1, 0.42, 0.012, 0.004, 0, -Math.sign(u) * 0.3, 0.45);
   k.use(ST.iron);
   k.mirror(() => {
    k.tube(
     [
      [w * 0.5, 0.42, z0 - 0.22],
      [w * 0.42, 0.45, z0 + 0.5]
     ],
     0.05,
     8
    );
    k.tube(
     [
      [w * 0.5, 0.8, z0 - 0.16],
      [w * 0.44, 0.6, z0 + 0.45]
     ],
     0.036,
     7
    );
    k.rivets([w * 0.15, 0.8, z0 - 0.45], [w * 0.95, 0.8, z0 - 0.13], 7, [0, 0, -1], 0.014);
   });
   k.use(ST.rusty);
   k.tube(
    seq(-1, 1, 10).map(u => [u * w * 1.04, 0.87, z0 - 0.33 + 0.36 * abs(u) ** 1.3]),
    0.034,
    7
   );
   spikes(k, [-w * 0.85, 0.87, z0 - 0.2], [-w * 0.15, 0.87, z0 - 0.33], 4, 0.2, [-1.0, 0, 0]);
   spikes(k, [w * 0.15, 0.87, z0 - 0.33], [w * 0.85, 0.87, z0 - 0.2], 4, 0.2, [-1.0, 0, 0]);
  }),
  armor: mk(k => {
   const H = HINGE[t],
    cut = H ? [a, ...(H[0] > a + 0.2 ? [H[0]] : []), ...(H[1] < b - 0.2 ? [H[1]] : []), b] : [a, (a + b) / 2, b],
    n = cut.length - 1;
   k.mirror(() => {
    for (let i = 0; i < n; i++) {
     const p = cut[i] + 0.02,
      q = cut[i + 1] - 0.02,
      h = y1 - (i % 2) * 0.05,
      z = (p + q) / 2;
     k.use(i % 2 ? ST.rusty : ST.steel);
     k.bx(x + 0.012 * (i % 2), (y0 + h) / 2, z, 0.028, h - y0, q - p, 0.012, 0, 0, 0.02);
     k.use(ST.worn);
     for (const y of [y0 + 0.06, h - 0.06]) k.rivets([x + 0.03, y, p + 0.06], [x + 0.03, y, q - 0.06], 4, [1, 0, 0], 0.013);
    }
    k.use(ST.iron);
    for (let i = 0; i < n; i++) k.bx(x + 0.03, (y0 + y1) / 2, (cut[i] + cut[i + 1]) / 2, 0.03, 0.05, cut[i + 1] - cut[i] - 0.02, 0.01);
    k.use(ST.frame);
    for (const z of [a + 0.12, b - 0.12]) k.bx(x - 0.06, y0 + 0.1, z, 0.14, 0.05, 0.05, 0.006);
   });
   const q = t === 'van' ? 2.82 : t === 'buggy' ? 1.72 : KD[t][8] || 2.66;
   k.use(ST.steel);
   k.bx(0, t === 'buggy' ? 0.62 : 0.86, q, w * 1.5, 0.42, 0.03, 0.012);
   k.use(ST.worn);
   for (const y of [-0.15, 0.15])
    k.rivets([-w * 0.68, (t === 'buggy' ? 0.62 : 0.86) + y, q + 0.02], [w * 0.68, (t === 'buggy' ? 0.62 : 0.86) + y, q + 0.02], 7, [0, 0, 1], 0.013);
  }, 1),
  engine: mk(k => {
   const e = t === 'buggy' ? 1.1 : 1.0,
    xs = t === 'buggy' ? 0.72 : w + 0.1;
   k.mirror(() => {
    k.use(ST.chrome);
    for (let i = 0; i < 3; i++)
     k.tube(
      [
       [xs - 0.22, yp + 0.1, -0.95 + i * 0.13],
       [xs + 0.02, yp + 0.08, -0.9 + i * 0.15],
       [xs + 0.04, yp - 0.02, -0.62 + i * 0.12]
      ],
      0.03,
      7,
      {sm: 3}
     );
    k.tube(
     [
      [xs + 0.04, yp - 0.03, -0.7],
      [xs + 0.05, yp - 0.06, 0],
      [xs + 0.04, yp - 0.05, e - 0.4]
     ],
     0.058,
     9,
     {sm: 2}
    );
    k.use(ST.rusty);
    k.at(xs + 0.04, yp - 0.05, e - 0.42, PI / 2, 0, 0, () =>
     k.lathe(
      [
       [0.058, 0],
       [0.06, 0.1],
       [0.082, 0.2],
       [0.07, 0.2],
       [0.05, 0.08]
      ],
      12,
      0,
      0,
      0
     )
    );
    k.use(ST.iron);
    for (const z of [-0.3, 0.3]) k.ring(xs + 0.05, yp - 0.06, z, 0.066, 0.012, 0, 0, 0, 12, 5);
   });
  })
 });
}
