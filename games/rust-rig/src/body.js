// People and infected: one organic skin per kind, 17 points that both the animation and the ragdoll drive.
// Shapes are smooth-blended capsules meshed once per kind (surface nets), then shared by every instance.
import {V, G, sin, cos, atan2, hypot, min, max, abs, PI, sqrt, floor, exp, clamp, lerp, smooth, ease, wrap, vn, rng} from './core.js';
import {scene, U} from './look.js';
import {ground, near} from './world.js';
import {hatMesh, gearMesh} from './hats.js';
const v3 = (x = 0, y = 0, z = 0) => new V.Vector3(x, y, z),
 lin = h => {
  const c = new V.Color(h);
  return [c.r, c.g, c.b];
 };
const PEL = 0,
 CHE = 1,
 HEA = 2,
 JAW = 3,
 NB = 16,
 FACE = 99; // bones: 0 pelvis 1 chest 2 head 3 jaw 4-6 arm L 7-9 arm R 10-12 leg L 13-15 leg R
// ---------------------------------------------------------------- noise for folds and lumps
const h3 = (x, y, z) => {
 let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647)) | 0;
 h = Math.imul(h ^ (h >>> 13), 1274126177);
 return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const n3 = (x, y, z) => {
 const i = floor(x),
  j = floor(y),
  k = floor(z);
 let u = x - i,
  v = y - j,
  w = z - k;
 u = u * u * (3 - 2 * u);
 v = v * v * (3 - 2 * v);
 w = w * w * (3 - 2 * w);
 const a = lerp(lerp(h3(i, j, k), h3(i + 1, j, k), u), lerp(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v),
  b = lerp(lerp(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), lerp(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v);
 return lerp(a, b, w);
};
// a pose that is held, then jumps: nothing eases in
const snapTo = (x, s) => {
 const i = floor(x + s),
  a = h3(i, 7, s | 0);
 return a > 0.55 ? h3(i, 3, s | 0) - 0.5 : 0;
};
// ---------------------------------------------------------------- distance field: a list of tapered, squashed capsules
// surface kinds
const SKIN = 0,
 CLOTH = 1,
 LIP = 2,
 MOUTH = 3,
 DARK = 4,
 SCARF = 5,
 RIM = 6,
 PACK = 7,
 BOOT = 8,
 NAIL = 9,
 STRAP = 10,
 COAT = 11,
 BEARD = 12,
 PLATE = 13;
let PR = [],
 LI = new Int16Array(400),
 LN = 0,
 DISP = null;
const cap = (a, b, ra, rb, o = {}) => {
 const s = o.s || [1, 1, 1];
 PR.push({
  ax: a[0],
  ay: a[1],
  az: -a[2],
  bx: b[0] - a[0],
  by: b[1] - a[1],
  bz: a[2] - b[2],
  l2: max(1e-9, (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 + (b[2] - a[2]) ** 2),
  ra,
  dr: rb - ra,
  sx: s[0],
  sy: s[1],
  sz: s[2],
  k: o.k ?? 0.03,
  sub: !!o.sub,
  b: o.b ?? PEL,
  b2: o.b2 ?? -1,
  m: o.m || 0,
  mat: o.mat || 0
 });
};
const ell = (c, r, o = {}) => cap(c, c, 1, 1, {...o, s: r});
function pd(p, x, y, z) {
 const px = x - p.ax,
  py = y - p.ay,
  pz = z - p.az;
 let t = (px * p.bx + py * p.by + pz * p.bz) / p.l2;
 t = t < 0 ? 0 : t > 1 ? 1 : t;
 const r = p.ra + p.dr * t,
  a = (px - p.bx * t) / (p.sx * r),
  b = (py - p.by * t) / (p.sy * r),
  c = (pz - p.bz * t) / (p.sz * r),
  l = sqrt(a * a + b * b + c * c);
 if (l < 1e-5) return -r * min(p.sx, p.sy, p.sz);
 const e = a / (p.sx * r),
  f = b / (p.sy * r),
  g = c / (p.sz * r);
 return (l * (l - 1)) / sqrt(e * e + f * f + g * g);
}
function ev(x, y, z) {
 let d = 1;
 for (let n = 0; n < LN; n++) {
  const p = PR[LI[n]],
   q = pd(p, x, y, z),
   k = p.k;
  if (p.sub) {
   const h = k - abs(d + q);
   d = max(d, -q);
   if (h > 0) d += (h * h) / (4 * k);
  } else {
   const h = k - abs(d - q);
   d = min(d, q);
   if (h > 0) d -= (h * h) / (4 * k);
  }
 }
 return DISP ? DISP(x, y, z, d) : d;
}
const cull = (x, y, z, r) => {
 LN = 0;
 for (let i = 0; i < PR.length; i++) if (pd(PR[i], x, y, z) < r + PR[i].k) LI[LN++] = i;
};
// surface nets on a stretched grid; `inc` picks which cells belong to this patch
function net(xs, ys, zs, inc, out, paint, tau, aoR) {
 const nx = xs.length,
  ny = ys.length,
  nz = zs.length,
  sy = nx,
  sz = nx * ny,
  D = new Float32Array(sz * nz).fill(1),
  B = 4,
  bx = Math.ceil(nx / B),
  by = Math.ceil(ny / B),
  lists = new Map();
 for (let k0 = 0; k0 < nz; k0 += B)
  for (let j0 = 0; j0 < ny; j0 += B)
   for (let i0 = 0; i0 < nx; i0 += B) {
    const i1 = min(nx - 1, i0 + B),
     j1 = min(ny - 1, j0 + B),
     k1 = min(nz - 1, k0 + B),
     cx = (xs[i0] + xs[i1]) / 2,
     cy = (ys[j0] + ys[j1]) / 2,
     cz = (zs[k0] + zs[k1]) / 2,
     h = hypot(xs[i1] - cx, ys[j1] - cy, zs[k1] - cz);
    cull(cx, cy, cz, h + 0.045);
    const save = DISP;
    DISP = null;
    const d = LN ? ev(cx, cy, cz) : 1;
    DISP = save;
    if (abs(d) > h + 0.03) {
     if (d < 0)
      for (let k = k0; k < min(nz, k0 + B); k++)
       for (let j = j0; j < min(ny, j0 + B); j++) for (let i = i0; i < min(nx, i0 + B); i++) D[i + j * sy + k * sz] = -1;
     continue;
    }
    lists.set(i0 / B + (j0 / B + (k0 / B) * by) * bx, LI.slice(0, LN));
    for (let k = k0; k < min(nz, k0 + B); k++)
     for (let j = j0; j < min(ny, j0 + B); j++) for (let i = i0; i < min(nx, i0 + B); i++) D[i + j * sy + k * sz] = ev(xs[i], ys[j], zs[k]);
   }
 const id = new Int32Array(sz * nz).fill(-1),
  W = new Float64Array(NB + 1);
 for (let k = 0; k < nz - 1; k++)
  for (let j = 0; j < ny - 1; j++)
   for (let i = 0; i < nx - 1; i++) {
    const o = i + j * sy + k * sz;
    let s = 0;
    for (let c = 0; c < 8; c++) if (D[o + (c & 1) + ((c >> 1) & 1) * sy + (c >> 2) * sz] < 0) s++;
    if (!s || s === 8) continue;
    const X = xs[i],
     Y = ys[j],
     Z = zs[k],
     hx = xs[i + 1] - X,
     hy = ys[j + 1] - Y,
     hz = zs[k + 1] - Z;
    if (!inc(X + hx / 2, Y + hy / 2, Z + hz / 2)) continue;
    let a = 0,
     b = 0,
     g = 0,
     n = 0;
    for (let c = 0; c < 8; c++)
     for (let e = 0; e < 3; e++) {
      if ((c >> e) & 1) continue;
      const c2 = c | (1 << e),
       d0 = D[o + (c & 1) + ((c >> 1) & 1) * sy + (c >> 2) * sz],
       d1 = D[o + (c2 & 1) + ((c2 >> 1) & 1) * sy + (c2 >> 2) * sz];
      if (d0 < 0 === d1 < 0) continue;
      const t = d0 / (d0 - d1);
      a += (c & 1) + (e === 0 ? t : 0);
      b += ((c >> 1) & 1) + (e === 1 ? t : 0);
      g += (c >> 2) + (e === 2 ? t : 0);
      n++;
     }
    let x = X + (a / n) * hx,
     y = Y + (b / n) * hy,
     z = Z + (g / n) * hz;
    const L = lists.get(floor(i / B) + (floor(j / B) + floor(k / B) * by) * bx);
    if (L) {
     LI.set(L);
     LN = L.length;
    } else cull(x, y, z, 0.045);
    let gx, gy, gz;
    const E = 0.0012;
    for (let it = 0; it < 3; it++) {
     const d = ev(x, y, z);
     gx = ev(x + E, y, z) - d;
     gy = ev(x, y + E, z) - d;
     gz = ev(x, y, z + E) - d;
     const l = hypot(gx, gy, gz) || 1;
     gx /= l;
     gy /= l;
     gz /= l;
     if (it === 2) break;
     const s = clamp(d * min(1, E / l), -0.6 * hx, 0.6 * hx);
     x = clamp(x - gx * s, X - hx * 0.15, X + hx * 1.15);
     y = clamp(y - gy * s, Y - hy * 0.15, Y + hy * 1.15);
     z = clamp(z - gz * s, Z - hz * 0.15, Z + hz * 1.15);
    }
    let ao = 0;
    for (let q = 1; q < 4; q++) {
     const r = (aoR * q * q) / 9;
     ao += clamp((r - ev(x + gx * r, y + gy * r, z + gz * r)) / r, 0, 1) / q;
    }
    ao = clamp(1 - ao * 0.62, 0.12, 1);
    // skin weights: how close each bone's own flesh is
    let dm = 9,
     ip = 0,
     sm = -1,
     sd = 9;
    W.fill(0);
    for (let q = 0; q < LN; q++) {
     const p = PR[LI[q]],
      d = pd(p, x, y, z);
     if (p.sub) {
      if (p.mat && d < max(0.0025, p.k * 0.6) && d < sd) {
       sd = d;
       sm = p.mat;
      }
     } else if (d < dm) {
      dm = d;
      ip = LI[q];
     }
    }
    for (let q = 0; q < LN; q++) {
     const p = PR[LI[q]];
     if (p.sub) continue;
     const w = exp(-(pd(p, x, y, z) - dm) / tau),
      m = p.b2 < 0 ? 0 : p.m;
     W[p.b === FACE ? NB : p.b] += w * (1 - m);
     if (m) W[p.b2 === FACE ? NB : p.b2] += w * m;
    }
    id[o] = out.n++;
    out.p.push(x, y, z);
    out.nr.push(gx, gy, gz);
    paint(out, x, y, z, sm >= 0 ? sm : PR[ip].mat, ao, W, gx, gy, gz);
    put(out, W);
   }
 const quad = (a, b, c, d, f) => {
  if (a < 0 || b < 0 || c < 0 || d < 0) return;
  f ? out.i.push(a, b, c, a, c, d) : out.i.push(a, c, b, a, d, c);
 };
 for (let k = 1; k < nz - 1; k++)
  for (let j = 1; j < ny - 1; j++)
   for (let i = 1; i < nx - 1; i++) {
    const o = i + j * sy + k * sz,
     s = D[o] < 0;
    if (s !== D[o + 1] < 0) quad(id[o - sy - sz], id[o - sz], id[o], id[o - sy], s);
    if (s !== D[o + sy] < 0) quad(id[o - 1 - sz], id[o - 1], id[o], id[o - sz], s);
    if (s !== D[o + sz] < 0) quad(id[o - 1 - sy], id[o - sy], id[o], id[o - 1], s);
   }
}
const put = (out, W) => {
 let s = 0;
 const w = [0, 0, 0, 0],
  b = [0, 0, 0, 0];
 for (let q = 0; q < 4; q++) {
  let m = 1e-4,
   j = -1;
  for (let i = 0; i < NB; i++)
   if (W[i] > m) {
    m = W[i];
    j = i;
   }
  if (j < 0) break;
  w[q] = m;
  b[q] = j;
  s += m;
  W[j] = 0;
 }
 if (!s) {
  w[0] = s = 1;
 }
 out.w.push(w[0] / s, w[1] / s, w[2] / s, w[3] / s);
 out.b.push(...b);
};
const axis = (a, b, f) => {
 const o = [a];
 let v = a;
 while (v < b) {
  v += f(v);
  o.push(v);
 }
 return o;
};
// ---------------------------------------------------------------- the kinds, metres. y up, x right, third number is FORWARD
const KD = {
 human: {
  H: 1.78,
  pel: 0.97,
  hip: [0.095, 0.91],
  kn: [0.112, 0.5, 0.02],
  an: [0.118, 0.095, -0.035],
  toe: [0.14, 0.035, 0.12],
  che: [1.29, 0.01],
  sh: [0.184, 1.428, -0.01],
  ua: 0.285,
  fa: 0.255,
  hd: [1.635, 0.035],
  A: 0.5,
  rib: [0.158, 0.2, 0.118],
  belly: [0.142, 0.17, 0.112],
  hipR: [0.15, 0.12, 0.118],
  arm: [0.053, 0.046, 0.044, 0.034],
  leg: [0.088, 0.068, 0.064, 0.05],
  neck: 0.055,
  hs: 1,
  hand: [1.2, 0.95, 1.4],
  skin: '#a3806a',
  top: '#8d8f92',
  leg_: '#3b3d38',
  boot: '#241d18',
  thick: 0.012,
  cuff: 0.16,
  sleeve: [9, 9],
  hem: 0.86,
  fold: 1,
  hum: 1
 },
 runner: {
  H: 1.75,
  pel: 0.95,
  hip: [0.085, 0.89],
  kn: [0.1, 0.49, 0.03],
  an: [0.105, 0.085, -0.03],
  toe: [0.125, 0.028, 0.13],
  che: [1.26, 0.03],
  sh: [0.178, 1.41, 0.005],
  ua: 0.33,
  fa: 0.32,
  hd: [1.625, 0.1],
  A: 0.46,
  rib: [0.142, 0.19, 0.103],
  belly: [0.112, 0.17, 0.08],
  hipR: [0.135, 0.1, 0.1],
  arm: [0.04, 0.032, 0.034, 0.022],
  leg: [0.068, 0.048, 0.046, 0.032],
  neck: 0.043,
  hs: 1,
  hand: [1.12, 0.35, 0.95],
  skin: '#a08d7c',
  top: '#77756a',
  leg_: '#343a44',
  boot: '#2a211a',
  thick: 0.007,
  cuff: 0.17,
  sleeve: [0.2, 0.4],
  hem: 0.84,
  fold: 0.8
 },
 crawler: {
  H: 1.7,
  pel: 0.92,
  hip: [0.082, 0.86],
  kn: [0.098, 0.47, 0.02],
  an: [0.102, 0.075, -0.03],
  toe: [0.12, 0.022, 0.13],
  che: [1.24, 0.045],
  sh: [0.172, 1.395, 0.02],
  ua: 0.335,
  fa: 0.34,
  hd: [1.57, 0.12],
  A: 0.42,
  rib: [0.133, 0.19, 0.097],
  belly: [0.094, 0.17, 0.068],
  hipR: [0.125, 0.1, 0.088],
  arm: [0.034, 0.027, 0.03, 0.02],
  leg: [0.06, 0.043, 0.04, 0.028],
  neck: 0.039,
  hs: 1,
  hand: [1.28, 0.28, 0.85],
  skin: '#8f8a84',
  top: '#8b8c86',
  leg_: '#8b8c86',
  boot: null,
  thick: 0.006,
  cuff: 0.55,
  sleeve: [0.13, 0.05],
  hem: 0.8,
  fold: 0.7
 },
 watcher: {
  H: 2.35,
  pel: 1.31,
  hip: [0.085, 1.24],
  kn: [0.095, 0.66, 0.02],
  an: [0.1, 0.095, -0.035],
  toe: [0.115, 0.035, 0.17],
  che: [1.7, 0.02],
  sh: [0.185, 1.885, -0.005],
  ua: 0.46,
  fa: 0.47,
  hd: [2.165, 0.05],
  A: 0.33,
  rib: [0.138, 0.24, 0.1],
  belly: [0.103, 0.26, 0.078],
  hipR: [0.125, 0.12, 0.092],
  arm: [0.038, 0.031, 0.033, 0.024],
  leg: [0.066, 0.045, 0.044, 0.034],
  neck: 0.037,
  hs: 1.04,
  hand: [1.62, 0.16, 0.85],
  skin: '#847c70',
  top: '#22232a',
  leg_: '#1c1c20',
  boot: '#141212',
  thick: 0.009,
  cuff: 0.13,
  sleeve: [0.84, 0.8],
  hem: 1.08,
  fold: 0.7
 },
 brute: {
  H: 2.15,
  pel: 1.1,
  hip: [0.13, 1.03],
  kn: [0.155, 0.55, 0.03],
  an: [0.165, 0.11, -0.04],
  toe: [0.2, 0.04, 0.15],
  che: [1.47, 0.05],
  sh: [0.335, 1.72, 0.03],
  ua: 0.37,
  fa: 0.37,
  hd: [1.9, 0.17],
  A: 0.46,
  rib: [0.29, 0.29, 0.235],
  belly: [0.265, 0.25, 0.235],
  hipR: [0.225, 0.16, 0.185],
  arm: [0.108, 0.082, 0.092, 0.058],
  leg: [0.135, 0.09, 0.088, 0.062],
  neck: 0.1,
  hs: 1.03,
  hand: [1.55, 0.55, 1.5],
  skin: '#8d776a',
  top: '#4b4a40',
  leg_: '#35322c',
  boot: '#1d1815',
  thick: 0.01,
  cuff: 0.13,
  sleeve: [0.1, 0.04],
  hem: 0.95,
  fold: 1.1
 },
 // the lit one: a starved frame round something bright
 lantern: {
  H: 1.82,
  pel: 0.97,
  hip: [0.088, 0.91],
  kn: [0.105, 0.5, 0.03],
  an: [0.112, 0.09, -0.03],
  toe: [0.13, 0.03, 0.13],
  che: [1.29, 0.02],
  sh: [0.172, 1.45, 0.01],
  ua: 0.335,
  fa: 0.32,
  hd: [1.65, 0.115],
  A: 0.42,
  rib: [0.15, 0.215, 0.122],
  belly: [0.118, 0.16, 0.1],
  hipR: [0.13, 0.1, 0.098],
  arm: [0.035, 0.028, 0.031, 0.021],
  leg: [0.06, 0.044, 0.042, 0.029],
  neck: 0.04,
  hs: 1,
  hand: [1.16, 0.3, 0.85],
  skin: '#8f927c',
  top: '#4d4a3e',
  leg_: '#3a372e',
  boot: null,
  thick: 0.007,
  cuff: 0.6,
  sleeve: [0, 0],
  hem: 0.9,
  fold: 0.9
 },
 // the caller: a throat with a person hung under it
 caller: {
  H: 1.9,
  pel: 1.02,
  hip: [0.084, 0.96],
  kn: [0.1, 0.53, 0.03],
  an: [0.108, 0.09, -0.03],
  toe: [0.125, 0.03, 0.13],
  che: [1.36, -0.01],
  sh: [0.16, 1.52, -0.03],
  ua: 0.31,
  fa: 0.33,
  hd: [1.76, 0.1],
  A: 0.36,
  rib: [0.132, 0.2, 0.1],
  belly: [0.1, 0.17, 0.074],
  hipR: [0.125, 0.1, 0.092],
  arm: [0.034, 0.027, 0.03, 0.02],
  leg: [0.058, 0.043, 0.042, 0.029],
  neck: 0.05,
  hs: 1.02,
  hand: [1.2, 0.6, 0.85],
  skin: '#a08876',
  top: '#5b5244',
  leg_: '#3b3a36',
  boot: null,
  thick: 0.008,
  cuff: 0.13,
  sleeve: [0.05, 0.26],
  hem: 0.8,
  fold: 1
 },
 // the roofer: made for walls
 roofer: {
  H: 1.75,
  pel: 0.93,
  hip: [0.09, 0.87],
  kn: [0.12, 0.47, 0.05],
  an: [0.12, 0.085, -0.04],
  toe: [0.135, 0.025, 0.17],
  che: [1.25, 0.05],
  sh: [0.19, 1.41, 0.03],
  ua: 0.37,
  fa: 0.385,
  hd: [1.58, 0.16],
  A: 0.44,
  rib: [0.152, 0.2, 0.118],
  belly: [0.1, 0.17, 0.075],
  hipR: [0.13, 0.1, 0.095],
  arm: [0.046, 0.035, 0.039, 0.025],
  leg: [0.07, 0.05, 0.05, 0.032],
  neck: 0.046,
  hs: 1,
  hand: [1.72, 0.3, 0.72],
  skin: '#7f807c',
  top: '#6c6d68',
  leg_: '#33332f',
  boot: null,
  thick: 0.006,
  cuff: 0.62,
  sleeve: [0, 0],
  hem: 0.82,
  fold: 0.7
 },
 // the hauler: one shoulder is a load of its own
 hauler: {
  H: 2.7,
  pel: 1.36,
  hip: [0.165, 1.27],
  kn: [0.2, 0.68, 0.04],
  an: [0.21, 0.13, -0.05],
  toe: [0.25, 0.045, 0.2],
  che: [1.84, 0.08],
  sh: [0.4, 2.14, 0.07],
  ua: 0.47,
  fa: 0.48,
  hd: [2.31, 0.28],
  A: 0.42,
  rib: [0.35, 0.37, 0.275],
  belly: [0.3, 0.32, 0.265],
  hipR: [0.27, 0.19, 0.225],
  arm: [0.13, 0.098, 0.108, 0.07],
  leg: [0.165, 0.112, 0.11, 0.078],
  neck: 0.125,
  hs: 1.08,
  hand: [1.9, 0.6, 1.5],
  skin: '#7d7a63',
  top: '#4a4336',
  leg_: '#3a342a',
  boot: '#1d1815',
  thick: 0.012,
  cuff: 0.17,
  sleeve: [0, 0],
  hem: 1.22,
  fold: 1.2
 }
};
// the common infected were four different people: a man, a woman, a heavy man, somebody who burned
const RUN = [
 null,
 {
  H: 1.67,
  pel: 0.91,
  hip: [0.086, 0.85],
  kn: [0.088, 0.47, 0.03],
  an: [0.098, 0.082, -0.03],
  che: [1.2, 0.03],
  sh: [0.156, 1.345, 0.0],
  ua: 0.31,
  fa: 0.3,
  hd: [1.555, 0.09],
  rib: [0.124, 0.18, 0.098],
  belly: [0.1, 0.16, 0.078],
  hipR: [0.142, 0.115, 0.106],
  arm: [0.034, 0.028, 0.03, 0.02],
  leg: [0.066, 0.045, 0.042, 0.029],
  neck: 0.037,
  hs: 0.95,
  skin: '#a39184',
  top: '#6d2f2a',
  leg_: '#2f3542',
  cuff: 0.24,
  sleeve: [0.13, 0.2],
  hem: 0.8,
  fold: 1.1,
  mane: 1,
  si: {open: 0.22},
  hair: [90, 30, 3.14, 0.62, 1.5],
  fc: {mw: 3.5, mh: 1.5, eye: [3.05, 0, 6.9], er: 1.12, sock: [2.05, 1.8, 2]}
 },
 {
  H: 1.82,
  pel: 0.96,
  hip: [0.105, 0.9],
  kn: [0.125, 0.5, 0.03],
  an: [0.13, 0.09, -0.03],
  toe: [0.15, 0.03, 0.13],
  che: [1.3, 0.03],
  sh: [0.222, 1.46, 0.005],
  ua: 0.33,
  fa: 0.31,
  hd: [1.665, 0.11],
  A: 0.5,
  rib: [0.192, 0.215, 0.155],
  belly: [0.19, 0.2, 0.178],
  hipR: [0.175, 0.12, 0.14],
  arm: [0.064, 0.05, 0.05, 0.034],
  leg: [0.094, 0.066, 0.06, 0.042],
  neck: 0.066,
  hs: 1.05,
  skin: '#97806c',
  top: '#3f4a3c',
  leg_: '#2e3a52',
  cuff: 0.13,
  sleeve: [0.16, 0.16],
  hem: 0.88,
  fold: 1.1,
  si: {open: 0.5},
  hair: [5, 5, 2.2, 0, 1],
  fc: {mw: 4.3, mh: 1.35, eye: [3.2, -0.1, 7.2], er: 1.02, sock: [1.75, 1.35, 1.8]}
 },
 {
  H: 1.73,
  pel: 0.95,
  che: [1.25, 0.035],
  sh: [0.168, 1.4, 0.01],
  hd: [1.61, 0.115],
  rib: [0.134, 0.19, 0.097],
  belly: [0.1, 0.17, 0.07],
  arm: [0.035, 0.028, 0.031, 0.02],
  leg: [0.06, 0.043, 0.041, 0.028],
  neck: 0.038,
  hs: 0.98,
  skin: '#5a4034',
  top: '#2c2927',
  leg_: '#28282a',
  cuff: 0.34,
  sleeve: [0.05, 0.26],
  hem: 0.9,
  fold: 0.7,
  hair: [3, 4, 2.8, 0, 1],
  fc: {mw: 4.2, mh: 1.7, eye: [3.15, -0.1, 6.8], er: 1.2, sock: [2.4, 2.05, 2.1], teeth: 16}
 }
];
// what sickness did to each: `open` how wide the shirt is torn, `bare` nothing on the chest, `rib` how far the ribs stand out
const SICK = {
 runner: {open: 1, rib: 0.0085, rag: 26},
 crawler: {bare: 1, rib: 0.0095, rag: 16},
 watcher: {open: 0.55, rib: 0.008, rag: 34},
 brute: {open: 0.7, rib: 0.0035, rag: 14},
 lantern: {bare: 1, rib: 0.0105, rag: 16},
 caller: {open: 1.3, rib: 0.0085, rag: 22},
 roofer: {bare: 1, rib: 0.0085, rag: 4},
 hauler: {bare: 1, rib: 0.004, rag: 18}
};
const HULK = k => k === 'brute' || k === 'hauler';
// raiders: people like the players, in scavenged leather and canvas. v picks the outfit
const MAN = [
 {skin: '#96725c', top: '#6f6450', leg_: '#45443c', boot: '#2a211a', arm: [0.056, 0.049, 0.047, 0.035], cuff: 0.2},
 {skin: '#a77e63', top: '#4a3122', leg_: '#5a5142', boot: '#211a15', arm: [0.055, 0.048, 0.045, 0.034], cuff: 0.24},
 {skin: '#a57c62', top: '#3b342b', leg_: '#3a3c3a', boot: '#2b231b', arm: [0.05, 0.041, 0.041, 0.03], rib: [0.166, 0.2, 0.122], cuff: 0.26, bare: 1},
 {skin: '#8a634c', top: '#54564c', leg_: '#4f4334', boot: '#332619', arm: [0.054, 0.047, 0.045, 0.034], belly: [0.152, 0.17, 0.126], cuff: 0.22}
];
MAN.forEach((o, v) => (KD['raider' + v] = {...KD.human, ...o, man: 1, v, hs: 1.1}));
// the four players: the hauler (broad, beanie, long coat), the mechanic (bedroll and hood), the scout (lean, wide hat), the cook (round puffy jacket, flap cap)
const PL = [
 {rib: [0.182, 0.205, 0.138], belly: [0.162, 0.17, 0.13], arm: [0.062, 0.054, 0.051, 0.038], sh: [0.198, 1.43, -0.01]},
 {sh: [0.176, 1.425, -0.01], rib: [0.152, 0.19, 0.114]},
 {rib: [0.146, 0.2, 0.11], belly: [0.122, 0.17, 0.097], arm: [0.049, 0.042, 0.04, 0.032], leg: [0.078, 0.06, 0.056, 0.045]},
 {rib: [0.172, 0.2, 0.14], belly: [0.178, 0.18, 0.152], hipR: [0.162, 0.12, 0.13], sh: [0.19, 1.425, -0.01]}
];
PL.forEach((o, v) => (KD['human' + v] = {...KD.human, ...o, v, hs: 1.13}));
export const COLS = [
 ['Rust', '#7a3b22'],
 ['Blue', '#33505c'],
 ['Olive', '#474a2a'],
 ['Sand', '#7d6a45'],
 ['Coal', '#24262a'],
 ['Oxblood', '#6a1a18'],
 ['Ash', '#74767a'],
 ['Mustard', '#6e4f12']
];
const TINT = COLS.map(c => lin(c[1]));
// hats: 0 to 3 belong to the four coats, the rest are found in the yard
export const COATS = ['Long coat', 'Work jacket and bedroll', 'Light vest and straps', 'Padded jacket'],
 HATS = ['Beanie', 'Hair and goggles', 'Wide hat', 'Flap cap', "Builder's helmet", 'Motorbike helmet', 'Gas mask'];
const J3 = (K, s, a) => [a[0] * s, a[1], a[2] || 0];
function joints(K) {
 const L = [],
  q = (x, y, f) => L.push(v3(x, y, -f));
 q(0, K.pel, 0);
 q(0, ...K.che);
 q(0, ...K.hd);
 for (const s of [-1, 1]) {
  const [sx, sy, sf] = K.sh,
   e = [sx + sin(K.A) * K.ua, sy - cos(K.A) * K.ua, sf - 0.015],
   c = K.A * 0.8,
   w = [e[0] + sin(c) * K.fa * 0.985, e[1] - cos(c) * K.fa * 0.985, e[2] + 0.17 * K.fa];
  q(sx * s, sy, sf);
  q(e[0] * s, e[1], e[2]);
  q(w[0] * s, w[1], w[2]);
 }
 for (const s of [-1, 1]) for (const a of [K.hip, K.kn, K.an]) q(...J3(K, s, a));
 for (const s of [-1, 1]) q(...J3(K, s, K.toe));
 return L;
}
const F = v => [v.x, v.y, -v.z],
 mixP = (a, b, t, o = [0, 0, 0]) => [lerp(a[0], b[0], t) + o[0], lerp(a[1], b[1], t) + o[1], lerp(a[2], b[2], t) + o[2]];
function handShape(K, J, s) {
 const el = J[s < 0 ? 4 : 7],
  wr = J[s < 0 ? 5 : 8],
  b = s < 0 ? 6 : 9,
  [z, curl, fat] = K.hand,
  d = wr.clone().sub(el).normalize(),
  t = v3(0, 0, -1).addScaledVector(d, d.z).normalize(),
  n = v3().crossVectors(d, t);
 if (n.x * s > 0) n.negate();
 const glove = !!K.hum,
  at = (a, c, e) => {
   const q = wr
    .clone()
    .addScaledVector(d, a * z)
    .addScaledVector(t, c * z)
    .addScaledVector(n, e * z);
   return [q.x, q.y, -q.z];
  },
  mat = glove ? DARK : SKIN,
  r = q => q * fat * (0.6 + 0.4 * z);
 const o = {b, k: 0.012, mat};
 for (let i = 0; i < 4; i++)
  cap(
   at(0, 0.012 - i * 0.008, 0),
   at(0.082 - i * 0.004 - (i === 0 ? 0.003 : 0), (0.029 - i * 0.0195) * (1 + (0.12 / z) * (fat < 1)), -0.002),
   r(0.0145),
   r(0.0118),
   {...o, k: 0.016}
  );
 cap(at(0.02, 0.02, 0.004), at(0.052, 0.036, 0.014), r(0.015), r(0.012), o);
 cap(at(0.052, 0.036, 0.014), at(0.088, 0.05 + 0.012 * (1 - curl), 0.018 + 0.02 * curl), r(0.0108), r(0.0085), {b, k: 0.007, mat});
 cap(at(0.088, 0.05 + 0.012 * (1 - curl), 0.018 + 0.02 * curl), at(0.112, 0.047 + 0.018 * (1 - curl), 0.032 + 0.02 * curl), r(0.0085), r(0.0062), {
  b,
  k: 0.004,
  mat: SKIN
 });
 for (let i = 0; i < 4; i++) {
  const ln = [0.92, 1, 0.95, 0.78][i],
   jx = sin(i * 7 + z * 9) * 0.12,
   c0 = (0.25 + curl * 1.05 + jx) * (i === 0 ? 0.8 : 1),
   spr = (1.5 - i) * (0.13 * (1 - curl) + 0.01);
  let a = 0.082 - i * 0.004,
   c = (0.029 - i * 0.0195) * (1 + (0.12 / z) * (fat < 1)),
   e = -0.002,
   an = c0 * 0.75;
  const R = [0.0098, 0.0086, 0.0076, 0.0058];
  [0.044, 0.028, 0.022].forEach((l, j) => {
   const a2 = a + cos(an) * l * ln,
    e2 = e + sin(an) * l * ln,
    c2 = c + spr * l * ln;
   cap(at(a, c, e), at(a2, c2, e2), r(R[j]), r(R[j + 1]), {b, k: j ? 0.004 : 0.008, mat: glove && j === 0 ? DARK : j === 2 ? NAIL : SKIN});
   a = a2;
   e = e2;
   c = c2;
   an += j ? c0 * 0.7 : c0;
  });
 }
}
function bodyShape(K, kind) {
 const J = joints(K),
  hum = !!K.hum,
  man = !!K.man,
  AM = K.bare ? SKIN : CLOTH,
  th = K.thick,
  [rx, ry, rz] = K.rib,
  p = J.map(F),
  shy = K.sh[1],
  sx = K.sh[0];
 ell([0, K.che[0], K.che[1]], [rx, ry, rz], {b: CHE, k: 0.05, mat: CLOTH});
 cap([-sx + 0.03, shy - 0.02, K.sh[2]], [sx - 0.03, shy - 0.02, K.sh[2]], K.arm[0] * 1.05, K.arm[0] * 1.05, {b: CHE, k: 0.06, mat: CLOTH, s: [1, 1, 0.95]});
 ell([0, lerp(K.pel, K.che[0], 0.42), K.che[1] * 0.4], K.belly, {b: PEL, b2: CHE, m: 0.45, k: 0.06, mat: CLOTH});
 ell([0, K.pel - 0.03, 0], K.hipR, {b: PEL, k: 0.05, mat: CLOTH});
 const nb = [0, shy + 0.02, K.sh[2] - 0.01],
  hd = p[2],
  hs = K.hs * 0.01,
  nk = K.neck;
 cap([nb[0], nb[1] - 0.03, nb[2]], [0, hd[1] - 6 * hs, hd[2] - 3.2 * hs], nk * 1.12, nk, {b: CHE, b2: HEA, m: 0.5, k: 0.03, mat: SKIN});
 for (const s of [-1, 1]) {
  const [S, E, W] = s < 0 ? [p[3], p[4], p[5]] : [p[6], p[7], p[8]],
   [H, N, A, T] = s < 0 ? [p[9], p[10], p[11], p[15]] : [p[12], p[13], p[14], p[16]],
   ua = s < 0 ? 4 : 7,
   fa = ua + 1,
   tb = s < 0 ? 10 : 13,
   [a0, a1, a2, a3] = K.arm,
   [l0, l1, l2, l3] = K.leg;
  cap([s * nk * 0.5, shy + 0.075, nb[2] - 0.015], [S[0] * 0.86, S[1] + 0.012, S[2] - 0.012], nk * 0.62, a0 * 0.62, {b: CHE, k: 0.045, mat: CLOTH});
  ell(S, [a0 * 1.12, a0 * 1.18, a0 * 1.12], {b: ua, b2: CHE, m: 0.4, k: 0.04, mat: CLOTH});
  cap(S, E, a0, a1, {b: ua, k: 0.035, mat: AM});
  ell(mixP(S, E, 0.52, [0, 0, a0 * 0.28]), [a0 * 0.86, K.ua * 0.3, a0 * 0.86], {b: ua, k: 0.03, mat: AM});
  ell(E, [a1 * 0.95, a1 * 1.05, a1 * 1.02], {b: ua, b2: fa, m: 0.5, k: 0.015, mat: AM});
  cap(mixP(E, W, 0.08), W, a2, a3, {b: fa, k: 0.02, mat: AM});
  ell(mixP(E, W, 0.24, [s * a2 * 0.12, 0, 0]), [a2 * 1.12, K.fa * 0.27, a2 * 1.12], {b: fa, k: 0.02, mat: AM});
  if (hum) cap(mixP(E, W, 0.86), mixP(E, W, 1.04), a3 * 1.12, a3 * 1.2, {b: fa, b2: ua + 2, m: 0.3, k: 0.006, mat: K.bare ? STRAP : CLOTH});
  if (K.bare) cap(mixP(E, W, 0.45), mixP(E, W, 0.86), a2 * 0.98, a3 * 1.12, {b: fa, k: 0.006, mat: SCARF});
  cap(W, mixP(E, W, 1.1), a3 * 0.98, a3 * 0.95, {s: [0.86, 1, 1.12], b: ua + 2, b2: fa, m: 0.35, k: 0.015, mat: SKIN});
  ell([H[0] * 0.95, H[1] + 0.015, H[2] - K.hipR[2] * 0.3], [l0 * 1, l0 * 1.15, l0 * 0.95], {b: PEL, b2: tb, m: 0.4, k: 0.045, mat: CLOTH});
  cap([H[0], H[1] + 0.03, H[2]], N, l0, l1, {b: tb, k: 0.035, mat: CLOTH});
  ell(mixP(H, N, 0.4, [0, 0, l0 * 0.22]), [l0 * 0.98, (H[1] - N[1]) * 0.32, l0 * 0.95], {b: tb, k: 0.03, mat: CLOTH});
  ell([N[0], N[1] + 0.005, N[2] + l1 * 0.32], [l1 * 0.8, l1 * 0.95, l1 * 0.72], {b: tb, b2: tb + 1, m: 0.5, k: 0.02, mat: CLOTH});
  cap(N, [A[0], A[1] + 0.02, A[2]], l2, l3, {b: tb + 1, k: 0.03, mat: CLOTH});
  ell(mixP(N, A, 0.3, [0, 0, -l2 * 0.42]), [l2 * 0.88, (N[1] - A[1]) * 0.24, l2 * 0.9], {b: tb + 1, k: 0.03, mat: CLOTH});
  const bt = K.boot && !(kind === 'runner' && s < 0),
   fw = bt ? (hum ? 1.42 : 1.12) : 0.86,
   fm = bt ? BOOT : SKIN,
   fz = T[2] - A[2];
  ell([A[0], 0.045, A[2] - 0.035], [0.038 * fw * ((l3 / 0.045) * 0.35 + 0.65), 0.05, 0.045 * fw], {b: tb + 2, k: 0.02, mat: fm});
  cap([A[0], 0.075, A[2]], [lerp(A[0], T[0], 0.75), 0.036, lerp(A[2], T[2], 0.8)], 0.04 * fw, 0.034 * fw, {b: tb + 2, k: 0.025, mat: fm, s: [1.08, 0.95, 1]});
  ell([T[0], 0.03, T[2]], [0.047 * fw, 0.03 * fw, 0.052 * fw], {b: tb + 2, k: 0.02, mat: fm});
  if (!bt)
   for (let i = 0; i < 5; i++)
    cap(
     [T[0] + s * (-0.03 + i * 0.0145), 0.018, T[2] + 0.02],
     [T[0] + s * (-0.034 + i * 0.0165), 0.012, T[2] + fz * 0.24 - i * i * 0.0022],
     i ? 0.0088 : 0.0125,
     i ? 0.0082 : 0.012,
     {b: tb + 2, k: 0.005, mat: SKIN}
    );
  else cap([A[0], A[1] + 0.01, A[2]], [A[0], K.cuff + 0.06, A[2] - 0.004], l3 * 1.2, l3 * 1.22, {b: tb + 2, b2: tb + 1, m: 0.55, k: 0.012, mat: BOOT});
  if (!hum) cap([s * 0.014, shy - 0.022, K.sh[2] + rz * 0.62], [S[0] * 0.9, S[1] + 0.012, S[2] + a0 * 0.45], 0.0105, 0.0095, {b: CHE, k: 0.014, mat: SKIN});
  ell([s * rx * 0.5, shy - 0.12, K.sh[2] - rz * 0.52], [rx * 0.36, ry * 0.45, rz * 0.36], {b: CHE, k: 0.05, mat: CLOTH});
  if (HULK(kind)) ell([s * rx * 0.48, K.che[0] + 0.09, K.che[1] * 0.5 + rz * 0.68], [rx * 0.5, ry * 0.42, rz * 0.48], {b: CHE, k: 0.04, mat: CLOTH});
  if (!hum) sickLimb(K, kind, s, {S, E, W, H, N, A, T, ua, fa, tb, rx, ry, rz});
  handShape(K, J, s);
  if (hum) {
   ell([s * 0.062, K.pel - 0.085, -0.075], [0.075, 0.085, 0.06], {b: PEL, b2: tb, m: 0.35, k: 0.04, mat: CLOTH});
   ell([H[0] + s * 0.004, 0.71, 0], [0.083, 0.11, 0.085], {b: tb, k: 0.03, mat: CLOTH});
   cap([A[0], K.cuff + 0.02, A[2] - 0.004], [A[0], K.cuff + 0.075, A[2] - 0.006], l3 * 1.42, l3 * 1.3, {b: tb + 1, k: 0.012, mat: CLOTH});
  }
 }
 if (kind === 'brute') {
  ell([0.33, 1.86, -0.05], [0.1, 0.085, 0.1], {b: CHE, b2: 7, m: 0.4, k: 0.07, mat: SKIN});
  ell([-0.1, 1.84, -0.12], [0.17, 0.12, 0.12], {b: CHE, k: 0.08, mat: SKIN});
  ell([0.43, 1.45, -0.03], [0.075, 0.09, 0.08], {b: 7, k: 0.05, mat: SKIN});
 }
 if (!hum) sickTrunk(K, kind, rx, ry, rz);
 if (hum) cap([-0.1, K.hem + 0.015, 0], [0.1, K.hem + 0.015, 0], 1, 1, {s: [0.058, 0.04, 0.122], b: PEL, k: 0.03, mat: CLOTH});
 if (man) manKit(K, p);
 else if (hum) {
  const v = K.v | 0;
  for (let i = 0; i < 10; i++) {
   const a = (i / 10) * PI * 2,
    b = a + PI * 0.2;
   cap(
    [sin(a) * 0.082, shy + 0.052 + 0.012 * cos(a), -0.004 - cos(a) * -0.078],
    [sin(b) * 0.082, shy + 0.052 + 0.012 * cos(b), -0.004 + cos(b) * 0.078],
    1,
    1,
    {s: [0.024, 0.036, 0.024], b: CHE, k: 0.014, mat: CLOTH}
   );
  }
  if (v === 0) {
   for (const s of [-1, 1])
    cap([s * 0.095, 0.97, 0], [s * 0.13, 0.66, -0.01], 1, 1, {s: [0.09, 0.05, 0.135], b: PEL, b2: s < 0 ? 10 : 13, m: 0.5, k: 0.03, mat: CLOTH});
  }

  if (v === 3)
   for (const y of [1.34, 1.22, 1.1])
    ell([0, y, 0.012], [K.rib[0] * 1.04, 0.062, K.rib[2] * 1.06], {b: y > 1.2 ? CHE : PEL, b2: CHE, m: 0.3, k: 0.012, mat: CLOTH});
 }
 return J;
}
// tendons, hip bones and the hollow under the ribs: what is left when a body dries out
function sickLimb(K, kind, s, {S, E, W, H, N, A, ua, fa, tb, rz}) {
 const w = K.arm[3],
  big = HULK(kind),
  q = big ? 1.7 : 1;
 for (const [x, z] of [
  [0.6, 0.55],
  [-0.5, 0.6],
  [0.15, -0.75]
 ])
  cap(mixP(E, W, 0.42, [s * x * K.arm[2] * 0.55, 0, z * K.arm[2] * 0.55]), mixP(E, W, 0.97, [s * x * w * 0.62, 0, z * w * 0.72]), 0.0055 * q, 0.0048 * q, {
   b: fa,
   k: 0.007,
   mat: SKIN
  });
 cap(mixP(N, A, 0.45, [0, 0, -K.leg[2] * 0.8]), [A[0], A[1] + 0.02, A[2] - K.leg[3] * 0.75], 0.0085 * q, 0.0075 * q, {
  b: tb + 1,
  k: 0.012,
  mat: SICK[kind].bare ? SKIN : CLOTH
 });
 cap(mixP(N, A, 0.12, [0, 0, K.leg[2] * 0.72]), mixP(N, A, 0.9, [0, 0, K.leg[3] * 0.62]), 0.0085 * q, 0.007 * q, {
  b: tb + 1,
  k: 0.014,
  mat: SICK[kind].bare ? SKIN : CLOTH
 });
 if (!big) {
  cap([s * K.hipR[0] * 0.42, K.pel - 0.01, K.hipR[2] * 0.82], [s * K.hipR[0] * 0.98, K.pel + 0.055, K.hipR[2] * 0.12], 0.013, 0.016, {
   b: PEL,
   k: 0.016,
   mat: CLOTH
  });
  cap([S[0] * 0.96, S[1] + 0.03, S[2] - 0.02], [S[0] * 1.06, S[1] + 0.022, S[2] + 0.012], 0.017, 0.013, {b: ua, b2: CHE, m: 0.5, k: 0.014, mat: SKIN});
  ell(E, [K.arm[1] * 1.12, 0.024, K.arm[1] * 1.1], {b: ua, b2: fa, m: 0.5, k: 0.012, mat: SKIN});
  ell([N[0], N[1] + 0.01, N[2] + K.leg[1] * 0.55], [K.leg[1] * 0.62, 0.034, K.leg[1] * 0.55], {b: tb, b2: tb + 1, m: 0.5, k: 0.012, mat: CLOTH});
 }
 // shoulder blades that push the skin up
 cap(
  [s * K.rib[0] * 0.32, K.sh[1] - (0.2 * K.H) / 1.78, K.sh[2] - rz * 0.93],
  [s * K.rib[0] * 0.78, K.sh[1] - (0.05 * K.H) / 1.78, K.sh[2] - rz * 0.8],
  0.017 * q,
  0.021 * q,
  {b: CHE, k: 0.03, mat: CLOTH}
 );
 if (kind === 'roofer') {
  cap([s * 0.05, K.sh[1] + 0.02, -0.05], [S[0] * 0.9, S[1] + 0.03, S[2] - 0.03], 0.034, 0.03, {b: CHE, k: 0.03, mat: SKIN});
 }
}
function sickTrunk(K, kind, rx, ry, rz) {
 const k = K.H / 1.78,
  c = K.che;
 if (!HULK(kind)) ell([0, c[0] - ry * 1.28, rz * 0.98 + c[1] * 0.3], [rx * 0.62, 0.075 * k, 0.055 * k], {sub: 1, k: 0.05, b: PEL});
 if (kind === 'caller') {
  // the sack hangs off the front of the neck, ribbed like a bellows
  const h = K.hd;
  ell([0, h[0] - 0.265, h[1] + 0.05], [0.122, 0.145, 0.122], {b: CHE, b2: HEA, m: 0.45, k: 0.035, mat: SKIN});
  ell([0, h[0] - 0.375, h[1] + 0.035], [0.1, 0.08, 0.09], {b: CHE, k: 0.04, mat: SKIN});
  for (const s of [-1, 1]) ell([s * 0.1, h[0] - 0.245, h[1] - 0.0], [0.058, 0.09, 0.065], {b: CHE, b2: HEA, m: 0.5, k: 0.03, mat: SKIN});
 }
 if (kind === 'hauler') {
  // the load: right shoulder, neck hump, slab of a back
  const y = K.sh[1];
  ell([0.42, y + 0.05, 0.0], [0.25, 0.24, 0.25], {b: CHE, b2: 7, m: 0.55, k: 0.1, mat: SKIN});
  ell([0.2, y + 0.12, -0.12], [0.27, 0.2, 0.21], {b: CHE, k: 0.12, mat: SKIN});
  ell([-0.12, y + 0.03, -0.15], [0.24, 0.17, 0.18], {b: CHE, k: 0.1, mat: SKIN});
  ell([0.56, y - 0.2, 0.02], [0.135, 0.2, 0.145], {b: 7, k: 0.08, mat: SKIN});
  ell([0.33, y + 0.2, -0.02], [0.09, 0.07, 0.09], {b: CHE, b2: 7, m: 0.4, k: 0.05, mat: SKIN});
  ell([0.0, K.pel + 0.1, 0.13], [0.27, 0.2, 0.2], {b: PEL, k: 0.08, mat: SKIN});
 }
 if (kind === 'roofer')
  for (let i = 0; i < 7; i++) {
   const t = i / 6,
    y = lerp(K.pel + 0.1, K.sh[1] + 0.02, t);
   ell([0, y, -(0.085 + 0.045 * sin(t * PI)) * 1.02 + c[1] * t * 0.4], [0.013, 0.016, 0.024], {b: t < 0.4 ? PEL : CHE, k: 0.012, mat: SKIN});
  }
}
// ribs, breastbone and spine as a height on the skin
const ribs = (K, kind, x, y, z) => {
  const q = SICK[kind].rib;
  if (!q) return 0;
  const ax = abs(x),
   k = K.H / 1.78,
   cy = K.che[0],
   ry = K.rib[1],
   f = -z - K.che[1] * 0.7,
   u = (y - cy) / ry;
  if (u < -1.35 || u > 1.02 || ax > K.rib[0] * 1.12) return 0;
  const a = atan2(ax, f),
   h = (y + 0.062 * k * cos(a) * (ax / K.rib[0]) + 0.02 * k * (1 - cos(a))) / (0.0415 * k),
   w = 0.5 + 0.5 * cos(h * PI * 2),
   arc = smooth(-1.22 + 0.55 * smooth(0.75, 0.0, ax / K.rib[0]), -0.95 + 0.5 * smooth(0.75, 0.0, ax / K.rib[0]), u + (f < 0 ? 0.35 : 0)),
   m = arc * smooth(0.95, 0.55, u) * smooth(0.012, 0.035, ax);
  let d = (w * w * (3 - 2 * w) - 0.45) * q * m;
  if (f > 0) d += 0.0035 * k * smooth(0.02, 0.006, ax) * smooth(-0.5, 0.0, u);
  else d += 0.007 * k * smooth(0.022, 0.004, ax) * (0.35 + 0.65 * pow_(0.5 + 0.5 * cos((y / (0.04 * k)) * PI * 2)));
  return d;
 },
 pow_ = v => v * v;
// soft parts of a raider's outfit; the hard parts (pouches, plates, lenses) are added as real shapes later
function manKit(K, p) {
 const v = K.v,
  shy = K.sh[1];
 cap([-0.1, 0.965, 0.0], [0.1, 0.965, 0], 1, 1, {s: [0.058, 0.021, 0.122], b: PEL, k: 0.004, mat: STRAP});
 if (v === 0) {
  ell([0, 1.5, -0.045], [0.135, 0.06, 0.13], {b: CHE, b2: HEA, m: 0.3, k: 0.03, mat: CLOTH});
  for (const s of [-1, 1])
   cap([s * 0.085, 0.98, 0.0], [s * 0.115, 0.8, 0.0], 1, 1, {s: [0.085, 0.05, 0.125], b: PEL, b2: s < 0 ? 10 : 13, m: 0.45, k: 0.03, mat: CLOTH});
 }
 if (v === 1) {
  cap([-0.07, 1.475, -0.0], [0.07, 1.475, -0.0], 1, 1, {s: [0.062, 0.036, 0.098], b: CHE, k: 0.012, mat: COAT});
  ell([0, 1.5, 0.005], [0.115, 0.05, 0.115], {b: CHE, b2: HEA, m: 0.3, k: 0.015, mat: SCARF});
 }
 if (v === 2) {
  for (const s of [-1, 1]) {
   ell([s * 0.17, 1.455, -0.01], [0.062, 0.05, 0.082], {b: CHE, b2: s < 0 ? 4 : 7, m: 0.45, k: 0.012, mat: CLOTH});
  }
  cap([-0.05, 1.485, 0], [0.05, 1.485, 0], 1, 1, {s: [0.055, 0.03, 0.088], b: CHE, k: 0.012, mat: CLOTH});
 }
 if (v === 3) {
  ell([0, 1.47, -0.085], [0.12, 0.06, 0.075], {b: CHE, b2: HEA, m: 0.2, k: 0.02, mat: CLOTH});
  cap([-0.055, 1.5, 0.02], [0.055, 1.5, 0.02], 1, 1, {s: [0.055, 0.036, 0.085], b: CHE, b2: HEA, m: 0.35, k: 0.012, mat: SCARF});
  ell([0, 1.445, 0.105], [0.05, 0.05, 0.03], {b: CHE, k: 0.015, mat: SCARF});
 }
}
// faces, centimetres from the head centre (between the eyes and ears). third number forward
const JW = {
 lantern: [0.15, 0.5, 1.2],
 caller: [0.05, 0.62, 2.6],
 roofer: [0.17, 0.52, 1],
 hauler: [0.1, 0.4, 0.4],
 human: [0, 0.1, 0],
 runner: [0.17, 0.42, 0.6],
 crawler: [0.15, 0.46, 0.8],
 watcher: [0.12, 0.3, 3.3],
 brute: [0.15, 0.34, 0.2]
};
const FC = {
 runner: {mw: 3.9, mh: 1.45, eye: [3.15, -0.1, 6.95], er: 1.16, sock: [2.15, 1.75, 2], teeth: 14},
 crawler: {mw: 3.3, mh: 1.5, eye: [3.1, -0.1, 6.85], er: 1.16, sock: [2.2, 1.9, 2], teeth: 13},
 brute: {mw: 3.6, mh: 1.15, eye: [2.9, 0.1, 7.4], er: 1, sock: [1.7, 1.2, 1.7], teeth: 11},
 lantern: {mw: 3.5, mh: 1.5, eye: [3.1, -0.1, 6.75], er: 1.1, sock: [2.3, 2.1, 2.2], teeth: 12},
 caller: {mw: 3.6, mh: 1.35, shut: 1, eye: [3.05, 0, 6.8], er: 1.05, sock: [1.7, 1.2, 1.7], teeth: 13},
 roofer: {mw: 4.2, mh: 1.2, eye: [3.25, 0.1, 6.8], er: 1.2, sock: [2.2, 1.6, 2], teeth: 18},
 hauler: {mw: 4, mh: 1.1, eye: [2.7, 0.2, 7.5], er: 0.85, sock: [1.6, 1, 1.7], teeth: 10},
 watcher: {mw: 1.6, mh: 3.4, teeth: 5}
};
// a living face: heavy brow, closed mouth, lids over the eyes
const MANF = [null, null, {jaw: 1.02, nose: 1.05, brow: 1.12}, {jaw: 1, nose: 1.12, brow: 1}];
function manFace(K, E, C, two, g) {
 const q0 = g.nose,
  j = g.jaw,
  b = g.brow;
 E([0, -3.4, 3.4], [5.4, 6, 5.1], {k: 1.8});
 two(q => {
  C([q * 5.7 * j, -5.6, 0.4], [q * 1.9, -9.7, 6.3], 1.35, 1.55 * j, {k: 1.6});
  C([q * 6.1, -1.4, 0.6], [q * 5.8 * j, -5.8, 0.4], 1.1, 1.4, {k: 1.4});
  C([q * 4.2, -2.5, 6.4], [q * 6.3, -1.5, 1.6], 1.55, 1, {k: 1.4});
  C([q * 0.7, 1.35, 8.35], [q * 4.7, 1.75, 6.5], 1.08 * b, 0.86 * b, {k: 1.1, b: HEA});
  E([q * 3, -5.6, 6.4], [1.9, 2.2, 1.9], {k: 1.5});
  E([q * 7.45, -1, -0.9], [0.7, 2.9, 1.75], {k: 0.35, b: HEA});
  E([q * 8.1, -0.8, -0.55], [0.45, 1.8, 0.95], {sub: 1, k: 0.35, b: HEA});
 });
 E([0, -9.8, 7], [2.2 * j, 1.5, 1.7], {k: 1.2});
 E([0, -8.1, 6.6], [2.6, 1.2, 1.7], {k: 1});
 E([0, -6, 6.8], [3.2, 2.6, 2.2], {k: 1.3});
 C([0, 1, 8.1], [0, -2.2, 10], 0.72 * q0, 0.82 * q0, {k: 1});
 C([0, -2.2, 10], [0.08, -3, 10.5 * q0 ** 0.4], 0.84 * q0, 0.92 * q0, {k: 0.6});
 two(q => {
  E([q * 1.15 * q0, -3.3, 9.35], [0.72, 0.66, 0.95], {k: 0.5});
  C([q * 0.52, -3.95, 9.8], [q * 0.5, -3.2, 9.7], 0.3, 0.24, {sub: 1, k: 0.2, mat: MOUTH});
  C([0, -5.55, 9.05], [q * 2.25, -5.98, 7.8], 0.46, 0.2, {k: 0.45, mat: LIP});
  C([0, -6.62, 8.85], [q * 2, -6.25, 7.75], 0.52, 0.22, {k: 0.5, mat: LIP});
  C([0, -6.07, 9.75], [q * 2.45, -6.2, 8.05], 0.12, 0.1, {sub: 1, k: 0.14, mat: MOUTH});
  C([q * 2.1, -3.5, 8.9], [q * 3.3, -6, 7.2], 0.16, 0.1, {sub: 1, k: 0.9});
  E([q * 3.15, -0.15, 9.15], [2.05, 1.45, 1.75], {sub: 1, k: 1.2});
  E([q * 3.15, -0.1, 7.05], [1.62, 1.42, 1.4], {k: 0.6});
  E([q * 3.15, -0.12, 8.75], [1.3, 0.52, 1.55], {sub: 1, k: 0.12});
  C([q * 1.9, 0.42, 8.1], [q * 4.45, 0.36, 7.45], 0.26, 0.3, {k: 0.35});
  C([q * 2, -1.3, 8.05], [q * 4.4, -1.2, 7.35], 0.26, 0.24, {k: 0.6});
  C([q * 4.4, -3.6, -0.4], [q * 1.4, -14.5, 3.2], 1, 0.8, {b: HEA, b2: CHE, m: 0.5, k: 1.3});
 });
}
function manHead(K, E, C, two) {
 const v = K.v,
  H = {b: HEA};
 if (v === 0) {
  // hood first, hollowed, then the head and the mask inside it
  E([0, 2.4, -2], [9.9, 11, 11.6], {...H, k: 0.5, mat: COAT});
  C([-3.5, -8, -2], [3.5, -8, -2], 7, 7, {...H, b2: CHE, m: 0.4, k: 2, mat: COAT});
  E([0, -0.4, 11], [7.3, 9.6, 9.6], {...H, sub: 1, k: 1.6});
  E([0, 1, 1], [8.4, 9.4, 9.4], {...H, sub: 1, k: 0.5});
  two(q => C([q * 2.5, 11, 4], [q * 7.9, 2, 7.6], 0.8, 0.85, {...H, k: 1.4, mat: COAT}));
  two(q => C([q * 7.9, 2, 7.6], [q * 5.6, -9.5, 7.4], 0.85, 0.9, {...H, b2: CHE, m: 0.2, k: 1.4, mat: COAT}));
  E([0, 3, -1.4], [7, 7.8, 9.1], {...H, k: 0.4, mat: DARK});
  E([0, -2.2, 3.8], [6, 7.2, 5.6], {...H, k: 1, mat: RIM});
  E([0, -6.8, 6.4], [3.4, 3, 3.8], {...H, k: 1.4, mat: RIM});
  C([0, -6.8, 8], [0, -7, 10.8], 2.1, 1.9, {...H, k: 0.5, mat: RIM});
  two(q => {
   C([q * 3.3, 0.1, 6.6], [q * 3.5, 0.1, 9.1], 2.75, 2.65, {...H, k: 0.6, mat: RIM});
   E([q * 3.55, 0.1, 10.6], [2.1, 2.1, 1.4], {...H, sub: 1, k: 0.15, mat: RIM});
   C([q * 3.6, -5.6, 7.4], [q * 5.9, -6.9, 8.4], 1.7, 1.8, {...H, k: 0.6, mat: RIM});
   C([q * 5.6, 2.4, 4], [q * 7.6, 4, -3], 0.8, 0.8, {s: [0.5, 1.1, 1], ...H, k: 0.3, mat: STRAP});
  });
  return;
 }
 if (v === 1) {
  E([0, -3.2, 3.8], [5.4, 6, 5], {k: 1});
  C([0, 0.8, 8.1], [0, -2.6, 10.2], 0.95, 1.1, {k: 1});
  two(q => {
   C([q * 0.7, 1.35, 8.3], [q * 4.7, 1.75, 6.5], 1.05, 0.85, {k: 1.1});
   C([q * 4.2, -2.5, 6.4], [q * 6.3, -1.5, 1.6], 1.5, 1, {k: 1.3});
  });
  E([0, 5.2, -1.6], [8.5, 7.3, 10.5], {...H, k: 0.4, mat: DARK});
  E([0, 3.1, -1.2], [8.9, 1.7, 10.9], {...H, k: 0.3, mat: DARK});
  E([0, -6, 3.7], [6.9, 4.7, 7.3], {k: 0.8, mat: SCARF, b: HEA});
  E([0, -10.6, 0.2], [7.8, 3.2, 8], {k: 1, mat: SCARF, b: HEA, b2: CHE, m: 0.5});
  C([-6.3, -4.2, 1.5], [5.8, -8.3, 7.2], 1.5, 1.8, {k: 0.5, mat: SCARF, b: HEA});
  C([6.4, -5.6, 0], [-4.5, -10.6, 7.2], 1.5, 1.8, {k: 0.5, mat: SCARF, b: HEA, b2: CHE, m: 0.3});
  C([-3.5, -11, 6.4], [-5.5, -19, 8.6], 2, 2.9, {s: [1.2, 1, 0.5], k: 0.8, mat: SCARF, b: CHE});
  C([-1.2, 0.2, 8.5], [1.2, 0.2, 8.5], 1.2, 1.2, {...H, k: 0.5, mat: RIM});
  two(q => {
   C([q * 3.6, 0.1, 6.9], [q * 3.6, 0.05, 9.2], 2.85, 2.75, {...H, k: 0.4, mat: RIM});
   E([q * 3.6, 0.05, 10.8], [2.25, 2.1, 1.4], {...H, sub: 1, k: 0.15, mat: RIM});
   C([q * 6, 0.2, 6.4], [q * 8, 0.7, -1], 1.1, 1, {s: [0.5, 1.15, 1], ...H, k: 0.3, mat: STRAP});
  });
  C([-8, 0.8, -1], [8, 0.8, -1], 1, 1, {...H, k: 0.3, mat: STRAP});
  C([-4, 1, -9.6], [4, 1, -9.6], 1.1, 1.1, {...H, k: 0.6, mat: STRAP});
  return;
 }
 manFace(K, E, C, two, MANF[v]);
 if (v === 3) {
  E([0, 5.6, -1.5], [8.2, 6.6, 10], {...H, k: 0.3, mat: COAT});
  E([0, 2.7, -1.4], [8.45, 1.1, 10.25], {...H, k: 0.3, mat: COAT});
  E([0, -8.6, 5.4], [4.8 * 1, 3.3, 4.6], {k: 1.2, mat: BEARD});
  two(q => {
   C([q * 6, -2.6, 1.4], [q * 4.4, -7.6, 4.2], 1, 1.9, {k: 0.8, mat: BEARD});
   C([q * 0.5, -4.5, 9.1], [q * 2.7, -5.4, 7.8], 0.5, 0.55, {k: 0.4, mat: BEARD});
  });
 }
}
function faceShape(K, kind) {
 const [, hy, hf] = [0, ...K.hd],
  s = K.hs * 0.01,
  ys = kind === 'watcher' ? 1.22 : 1,
  at = a => [a[0] * s, hy + a[1] * s * ys, hf + a[2] * s],
  C = (a, b, ra, rb, o = {}) => cap(at(a), at(b), ra * s, rb * s, {b: FACE, ...o, k: (o.k ?? 1) * s}),
  E = (c, r, o = {}) => ell(at(c), [r[0] * s, r[1] * s * ys, r[2] * s], {b: FACE, ...o, k: (o.k ?? 1) * s}),
  two = f => {
   f(-1);
   f(1);
  };
 E([0, 3.4, -1.4], HULK(kind) ? [7.2, 7.4, 9] : [7.3, 8, 9.4], {b: HEA});
 if (K.man && K.v === 0) {
  PR.pop();
  manHead(K, E, C, two);
  return;
 }
 E([0, 3.9, 4.2], [6, 5.4, 4.5], {k: 2, b: HEA});
 two(q => E([q * 4.6, 2, -1.5], [2.6, 5, 6.5], {k: 2, b: HEA}));
 if (K.man) {
  manHead(K, E, C, two);
  return;
 }
 if (K.hum) {
  const v = K.hat ?? K.v | 0;
  if (v === 6) {
   // a rubber face with two round windows and a tin of filter
   E([0, 5.4, -1.2], [8.5, 7.2, 10.6], {b: HEA, k: 0.3, mat: DARK});
   E([0, 3, -1], [8.9, 2, 10.9], {b: HEA, k: 0.4, mat: DARK});
   E([0, -1.6, 3.9], [6.9, 8, 6.6], {b: HEA, k: 0.8, mat: RIM});
   E([0, -6.9, 7], [3.6, 3.1, 4], {b: HEA, k: 1.3, mat: RIM});
   two(q => {
    C([q * 3.6, 0.2, 7.6], [q * 3.9, 0.2, 10.1], 3.1, 2.95, {b: HEA, k: 0.5, mat: RIM});
    E([q * 3.95, 0.2, 11.5], [2.4, 2.4, 1.5], {b: HEA, sub: 1, k: 0.15, mat: RIM});
    C([q * 6.4, 2.2, 5], [q * 8.3, 3.4, -2], 0.95, 0.9, {s: [0.5, 1.2, 1], b: HEA, k: 0.3, mat: STRAP});
    C([q * 6, -4, 5], [q * 7.8, -3.4, -2], 0.95, 0.9, {s: [0.5, 1.2, 1], b: HEA, k: 0.3, mat: STRAP});
   });
   return;
  }
  if (v === 0) {
   E([0, 7.6, -1], [9.2, 6.4, 10.8], {b: HEA, k: 0.5, mat: COAT});
   E([0, 5, -1], [9.6, 1.7, 11.2], {b: HEA, k: 0.3, mat: SCARF});
  }
  if (v === 2) {
   E([0, 7, -0.5], [15, 1.1, 16], {b: HEA, k: 0.3, mat: DARK});
   E([0, 10.5, -1.5], [8, 5.5, 9], {b: HEA, k: 0.6, mat: DARK});
  }
  if (v === 3) {
   E([0, 8.2, -1.5], [9, 4.4, 10.4], {b: HEA, k: 0.5, mat: CLOTH});
   two(q => E([q * 8.4, -1, -1.4], [1.8, 6, 4.6], {b: HEA, k: 0.6, mat: CLOTH}));
   C([-4, 7.6, 8], [4, 7.6, 8], 1.6, 1.6, {b: HEA, k: 0.6, mat: STRAP});
  }
  E([0, -3.6, 4.2], [5.5, 6, 5]);
  C([-4, -7.6, 2.5], [4, -7.6, 2.5], 2.6, 2.6, {k: 2});
  C([0, 0.8, 8.4], [0, -3, 10.6], 0.9, 1.1);
  two(q => E([q * 7.4, -1, -0.8], [0.8, 3, 1.8], {k: 0.4}));
  E([0, 5.4, -1.2], [8.5, 7.2, 10.6], {b: HEA, k: 0.3, mat: DARK});
  E([0, 3, -1], [8.9, 2, 10.9], {b: HEA, k: 0.4, mat: DARK});
  C([-1.2, -0.2, 8.6], [1.2, -0.2, 8.6], 1.5, 1.5, {b: HEA, k: 0.5, mat: RIM});
  two(q => {
   C([q * 3.6, -0.1, 7.2], [q * 3.5, -0.15, 9.9], 3.15, 2.95, {b: HEA, k: 0.4, mat: RIM});
   E([q * 3.5, -0.15, 11.9], [2.3, 2.15, 1.5], {b: HEA, sub: 1, k: 0.15, mat: RIM});
   C([q * 6.2, -0.1, 6.4], [q * 8.1, 0.3, -1], 1.1, 1, {s: [0.55, 1, 1], b: HEA, k: 0.4, mat: STRAP});
  });
  C([-8, 0.4, -1], [8, 0.4, -1], 1, 1, {s: [1, 1, 1], b: HEA, k: 0.3, mat: STRAP});
  C([-4, 0.6, -9.4], [4, 0.6, -9.4], 1.1, 1.1, {b: HEA, k: 0.8, mat: STRAP});
  return;
 }
 if (kind === 'watcher') {
  // no eyes, no nose to speak of: smooth hollows and a long slit
  E([0, -3.8, 3], [5.5, 7.6, 5.7], {k: 2.5});
  two(q => {
   C([q * 4.6, -2.4, 5], [q * 5.9, -1, 0.5], 1.2, 1, {k: 2.2});
   C([q * 5.3, -6, 0.6], [q * 2, -11.6, 5.6], 1.3, 1.5, {k: 2.4});
   E([q * 3, -0.2, 9.6], [2.2, 2.5, 3.1], {sub: 1, k: 1.7});
   E([q * 2.95, -0.3, 7], [1.3, 1.6, 2], {sub: 1, k: 1});
   C([q * 0.5, -3.5, 8.6], [q * 0.42, -2.7, 9.4], 0.24, 0.2, {sub: 1, k: 0.3, mat: MOUTH});
   E([q * 7.1, -1.2, -1], [0.5, 2.3, 1.3], {k: 0.8});
  });
  C([0, 1.5, 8.1], [0, -3, 8.7], 0.6, 0.8, {k: 1.8});
  E([0, -7.6, 5.6], [4.1, 5.2, 3.1], {k: 2.2});
  E([0, -11.9, 6], [2.4, 1.5, 2], {k: 1.8});
  E([0, -7.6, 8], [1.45, 2.75, 5], {sub: 1, k: 0.8, mat: MOUTH});
  E([0, -7.6, 3.6], [2.5, 3.6, 3.4], {sub: 1, k: 0.8, mat: MOUTH});
  tendons();
  return;
 }
 const g = kind === 'crawler' || kind === 'lantern',
  b = HULK(kind),
  f = K.fc || FC[kind];
 if (K.mane) {
  // matted hair: a cap that falls over the ears and down the back
  E([0.5, 5.6, -2.1], [7.9, 7.1, 10], {b: HEA, k: 0.5, mat: DARK});
  two(q => C([q * 7, 2.5, -2.5], [q * 6.4, -7.5, -1.5], 2.1, 1.5, {b: HEA, k: 1.2, mat: DARK}));
  E([0, -3, -7.4], [7, 9.5, 4], {b: HEA, k: 1.6, mat: DARK});
  C([-3, -9, -7], [3.5, -10.5, -7], 3.4, 2.8, {b: HEA, k: 1.5, mat: DARK});
  C([-1, 10.6, 5.4], [-6, 4.5, 6.2], 1.5, 1.1, {b: HEA, k: 0.7, mat: DARK});
 }
 E([0, -4.6, 2.6], b ? [6.4, 6, 6] : g ? [4.7, 5, 4.9] : [4.9, 5.2, 5.2], {k: 1.8}); // the tight cheek under the bone
 two(q => {
  const w = q < 0 ? 1 : 0.94;
  C([q * 0.7, 1.35, 8.6], [q * 4.9, 1.75 + (q < 0 ? 0.25 : 0), 6.6], b ? 1.35 : 1.05, b ? 1.1 : 0.85, {k: 1.1, b: HEA});
  C([q * 4.6 * w, -2.3, 6.3], [q * 6.5, -1.3, 1.2], b ? 1.5 : 1.12, 0.8, {k: 1.1});
  C([q * 6.1, -1.6, 0.4], [q * (b ? 6.3 : 5.5), -6.6, 0.6], 1.1, b ? 1.6 : 1.05, {k: 1.3});
  C([q * (b ? 6.3 : 5.5), -6.6, 0.6], [q * 1.6, -10.4, 7], b ? 1.7 : 1.1, b ? 1.8 : 1.3, {k: 1.4});
  E([q * 7.3, -1.2, -1], [0.75, 3, 1.75], {k: 0.35});
  if (!b) E([q * 7.95, -0.9, -0.5], [0.42, 1.9, 0.95], {sub: 1, k: 0.35});
 });
 E([0, -10.3, 7.3], b ? [2.9, 1.6, 1.8] : [1.9, 1.5, 1.7], {k: 1.2});
 E([0, -8.5, 3.6], [4, 1.6, 4], {k: 1.4});
 E([0, -4.6, 6], [3.5, 2.6, 2.9], {k: 1.6});
 E([0, -8.6, 6], [3.1, 1.7, 2.5], {k: 1.2}); // chin, mouth floor, the muzzle over the teeth
 // no nose left: the bone stub, and the open pear shape under it
 C([0, 1.1, 8.5], [0, -0.9, 9.5], 0.62, 0.5, {k: 0.9});
 two(q => {
  C([q * 0.95, -0.9, 9.05], [q * 1.45, -3, 8.7], 0.42, 0.5, {k: 0.7});
  E([q * 0.62, -2.75, 9.5], [0.62, 1.15, 1.5], {sub: 1, k: 0.3, mat: MOUTH});
 });
 E([0, -1.7, 9.7], [0.5, 0.75, 1.1], {sub: 1, k: 0.3, mat: MOUTH});
 C([0, -1.6, 8.8], [0, -4, 9.1], 0.16, 0.2, {k: 0.25});
 const m = f.mw,
  up = -6.65 + f.mh * 0.86 - (b ? 0 : -0.1),
  lo = -6.65 - f.mh * 0.92;
 two(q => {
  C([0, up, 9.35], [q * m * 0.55, up - 0.05, 8.7], 0.36, 0.33, {k: 0.6, mat: LIP});
  C([q * m * 0.55, up - 0.05, 8.7], [q * m, -6.6, 6.9], 0.33, 0.3, {k: 0.6, mat: LIP});
  C([0, lo, 9], [q * m * 0.55, lo, 8.35], 0.4, 0.36, {k: 0.7, mat: LIP});
  C([q * m * 0.55, lo, 8.35], [q * m, -6.7, 6.9], 0.36, 0.3, {k: 0.7, mat: LIP});
 });
 two(q => {
  const [ex, ey, ez] = f.eye,
   shut = (b && q > 0) || f.shut,
   Y = ey + (q > 0 ? -0.18 : 0.1);
  E([q * ex, Y - 0.1, ez + 2.3], f.sock, {sub: 1, k: 1.3});
  if (shut) {
   E([q * ex, Y + 0.1, ez + 0.6], [1.9, 1.5, 1.7], {k: 0.8});
   C([q * (ex - 1.3), Y - 0.1, ez + 2.3], [q * (ex + 1.2), Y - 0.25, ez + 1.7], 0.16, 0.16, {sub: 1, k: 0.3});
   return;
  }
  E([q * ex, Y, ez + 0.18], [f.er + 0.5, f.er + 0.42, f.er + 0.4], {k: 0.6});
  E([q * ex, Y - (g ? 0.02 : 0.12), ez + 1.75], [1.3, g ? 0.82 : b ? 0.55 : 0.7, 1.7], {sub: 1, k: 0.12});
  C([q * (ex - 1.35), Y + 0.75, ez + 1.25], [q * (ex + 1.35), Y + 0.7, ez + 0.85], 0.3, 0.36, {k: 0.4});
  C([q * (ex - 1.1), Y - 1.5, ez + 1.3], [q * (ex + 1.2), Y - 1.35, ez + 0.6], 0.3, 0.28, {k: 0.6});
 });
 E([0, -6.65, 5.4], [m * 0.97, f.mh, 5], {sub: 1, k: 0.32, mat: MOUTH});
 E([0, -7.6, 3.8], [1.9, 0.75, 3.4], {k: 0.3, mat: MOUTH}); // cavity and tongue
 if (!b) two(q => C([q * 3.1, -3.6, 8.1], [q * 4.5, -7, 6.2], 0.28, 0.2, {sub: 1, k: 1})); // the folds from nose to mouth
 if (kind === 'caller') {
  // the jaw has come apart in the middle: each half swings out
  E([0, -9.2, 7.2], [0.75, 3, 4.6], {sub: 1, k: 0.9, mat: MOUTH});
  E([0, -7.4, 5.6], [2.3, 2.2, 4.2], {sub: 1, k: 0.8, mat: MOUTH});
  two(q => {
   C([q * 1.9, -9.9, 7.6], [q * 2.6, -10.9, 8.7], 1, 0.5, {k: 0.8});
   C([q * 1.15, -8.2, 8.7], [q * 1.5, -10.6, 8.6], 0.32, 0.28, {k: 0.4, mat: LIP});
  });
 }
 if (kind === 'lantern') {
  E([0, 4.6, 3.2], [2.6, 2.2, 4], {sub: 1, k: 2.4});
  two(q => E([q * 5.7, -3.8, 4.2], [1.8, 2.6, 2.6], {sub: 1, k: 1.8}));
 }
 if (kind === 'roofer') {
  two(q => {
   C([q * 2.9, 2.2, 8.1], [q * 5.6, 3.4, 4.6], 1, 0.8, {k: 1});
   E([q * 5.4, -4.6, 5], [1.3, 2.2, 2.4], {sub: 1, k: 1.6});
  });
  C([0, 3, 8.6], [0, 9.4, -1], 0.7, 0.9, {k: 1.2});
 }
 if (kind === 'hauler') {
  C([-5.4, 2.3, 6.9], [5.4, 2.5, 6.9], 1.9, 1.8, {k: 1.5});
  E([0, -9.6, 5.4], [5.6, 3, 4.4], {k: 1.8});
  two(q => C([q * 2.2, -7.6, 8.6], [q * 2.7, -5.2, 9.3], 0.62, 0.3, {k: 0.25, mat: NAIL}));
 }
 if (b) {
  E([4.6, -4.2, 4.6], [2.6, 3, 2.8], {k: 1.4});
  E([-4.2, -8.4, 3.6], [3.2, 2.4, 3], {k: 1.4});
  E([-2.6, 6.6, 6], [2.3, 1.9, 1.9], {k: 1.6});
 }
 tendons();
 function tendons() {
  const y0 = (K.sh[1] - hy) / s / ys,
   z0 = (K.sh[2] - hf) / s;
  two(q => C([q * 5.4, -4.6, -1.6], [q * 1.5, y0 + 0.6, z0 + (K.neck / s) * 0.95], 0.8, 0.6, {b: HEA, b2: CHE, m: 0.5, k: 1}));
  if (kind !== 'watcher') C([0, -9.5, 1.8], [0, y0 + 1, z0 + (K.neck / s) * 0.9], 1.1, 1, {b: HEA, b2: CHE, m: 0.5, k: 1.2});
 }
}
// ---------------------------------------------------------------- building one skin
// stubble, brows, sunburn and grime on a raider's own skin
function manSkin(K, c, head, X, Y, f, a, b, at, mul) {
 if (!head) {
  mul([0.72, 0.62, 0.56], smooth(0.35, 0.7, a) * 0.7);
  return;
 }
 const ax = abs(X);
 mul(
  [1.12, 0.82, 0.76],
  exp(-((X / 2.2) ** 2 + ((Y + 2.6) / 1.8) ** 2 + ((f - 10) / 2.5) ** 2)) * 0.6 + exp(-(((ax - 4.6) / 1.8) ** 2 + ((Y + 2.6) / 1.6) ** 2)) * 0.4
 );
 mul([0.3, 0.24, 0.2], exp(-(((Y - 1.35 - ax * 0.12) / 0.42) ** 2)) * smooth(0.8, 1.4, ax) * smooth(5.3, 4.6, ax) * smooth(5, 6.5, f) * 0.95);
 mul([0.58, 0.5, 0.48], smooth(1.9, 0.8, hypot((ax - 3.15) * 0.75, Y + 0.4)) * 0.7 * (f > 4 ? 1 : 0));
 if (K.v === 2) {
  mul([0.52, 0.5, 0.5], smooth(3.6, 5.4, Y + max(0, -f) * 0.5 + ax * 0.1) * 0.75);
  mul([0.55, 0.52, 0.52], smooth(-3.4, -5, Y - max(0, 3 - f) * 0.5) * smooth(-13, -10.5, Y) * (f > -1 ? 0.75 : 0));
 }
 mul([0.62, 0.52, 0.44], smooth(0.5, 0.78, b) * 0.3);
}
// hard kit as real shapes: pouches, plates, tyre, buckles, lenses, filter. Each piece rides one bone
let RB = null;
const PG = new Map(),
 rbx = (w, h, d, r, s = 2) => {
  const g = new V.BoxGeometry(w, h, d, s, s, s),
   p = g.attributes.position,
   n = g.attributes.normal;
  r = min(r, w / 2, h / 2, d / 2);
  const q = v3();
  for (let i = 0; i < p.count; i++) {
   const x = p.getX(i),
    y = p.getY(i),
    z = p.getZ(i),
    cx = clamp(x, -(w / 2 - r), w / 2 - r),
    cy = clamp(y, -(h / 2 - r), h / 2 - r),
    cz = clamp(z, -(d / 2 - r), d / 2 - r);
   q.set(x - cx, y - cy, z - cz);
   if (q.lengthSq() > 1e-12) q.normalize();
   else q.set(n.getX(i), n.getY(i), n.getZ(i));
   p.setXYZ(i, cx + q.x * r, cy + q.y * r, cz + q.z * r);
   n.setXYZ(i, q.x, q.y, q.z);
  }
  return g;
 };
function manParts(K, J, hs, hy, hf, low, out, add, ball, hp) {
 const v = K.v,
  M4 = new V.Matrix4(),
  N3 = new V.Matrix3(),
  q = v3(),
  n = v3(),
  E = new V.Euler(),
  Q = new V.Quaternion();
 const put_ = (g, c, mt, bone, x, y, f, rx = 0, ry = 0, rz = 0, sc = 1) => {
  M4.compose(q.set(x, y, -f), Q.setFromEuler(E.set(rx, ry, rz)), n.setScalar(sc));
  N3.getNormalMatrix(M4);
  const P = g.attributes.position,
   N = g.attributes.normal,
   b0 = out.n,
   O = v3(),
   U_ = v3();
  for (let i = 0; i < P.count; i++) {
   O.fromBufferAttribute(P, i).applyMatrix4(M4);
   U_.fromBufferAttribute(N, i).applyMatrix3(N3).normalize();
   const w = n3(O.x * 60, O.y * 60, O.z * 60),
    k = (0.62 + 0.6 * w) * (O.y < 1.6 ? 1 : 1);
   add([O.x, O.y, O.z], [U_.x, U_.y, U_.z], [c[0] * k, c[1] * k, c[2] * k], mt, [0, 0], bone);
  }
  const I = g.index;
  if (I) for (let i = 0; i < I.count; i++) out.i.push(b0 + I.getX(i));
  else for (let i = 0; i < P.count; i++) out.i.push(b0 + i);
 };
 const CAN = [1, 0.88, 0, 0],
  LEA = [0.45, 0.55, 0, 0],
  MET = [-1, 0.5, 0, 0],
  RUB = [0.2, 0.8, 0, 0],
  can = [0.105, 0.085, 0.055],
  lea = [0.06, 0.036, 0.022],
  met = [0.16, 0.145, 0.13],
  rus = [0.15, 0.07, 0.035],
  rub = [0.022, 0.021, 0.02],
  brs = [0.28, 0.19, 0.07],
  red = [0.2, 0.035, 0.022],
  s1 = low ? 1 : 2;
 const pouch = (x, y, f, w, h, d, ry, c = can, bone = CHE) => {
  put_(rbx(w, h, d, 0.012, s1), c, CAN, bone, x, y, f, 0, ry);
  put_(
   rbx(w * 1.06, h * 0.36, d * 1.08, 0.01, s1),
   c.map(q => q * 0.85),
   CAN,
   bone,
   x,
   y + h * 0.36,
   f + 0.002,
   0,
   ry
  );
  if (!low) put_(rbx(0.014, 0.02, 0.006, 0.002, 1), met, MET, bone, x - sin(ry) * d * 0.56, y + h * 0.2, f + cos(ry) * d * 0.57, 0, ry);
 };
 const strap = (pts, w, c = lea, mt = LEA, bone = CHE) => {
  for (let i = 1; i < pts.length; i++) {
   const [a, b] = [pts[i - 1], pts[i]],
    dx = b[0] - a[0],
    dy = b[1] - a[1],
    df = b[2] - a[2],
    l = hypot(dx, dy, df),
    g = rbx(w, l + 0.012, 0.009, 0.003, 1);
   M4.identity();
   const Y = v3(dx, dy, -df).normalize(),
    X = v3(1, 0, 0),
    o = v3((a[0] + b[0]) / 2, 0, (-(a[2] + b[2]) / 2) * 1.3).normalize();
   X.crossVectors(Y, o).normalize();
   const Z = v3().crossVectors(X, Y);
   M4.makeBasis(X, Y, Z);
   g.applyMatrix4(M4);
   put_(g, c, mt, bone, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  }
 };
 const rz = K.rib[2] + 0.012,
  front = y => rz * (y > 1.3 ? 1.0 : 1.02) + K.che[1];
 // belt kit
 pouch(-0.155, 0.95, 0.045, 0.05, 0.1, 0.07, 0.9, lea, PEL);
 pouch(0.15, 0.94, 0.06, 0.055, 0.085, 0.05, -0.8, can, PEL);
 put_(rbx(0.05, 0.035, 0.012, 0.004, 1), met, MET, PEL, 0, 0.968, 0.138);
 if (!low) {
  put_(new V.CylinderGeometry(0.034, 0.034, 0.12, 10), [0.06, 0.075, 0.05], CAN, PEL, 0.1, 0.92, -0.125, 0, 0, 0.1);
  put_(rbx(0.03, 0.19, 0.035, 0.008, 1), lea, LEA, 13, 0.178, 0.83, 0.0, 0, 0, 0.04);
 }
 if (v === 0 || v === 3) {
  // chest rig: harness, magazine pouches
  for (const s of [-1, 1])
   strap(
    [
     [s * 0.062, 1.21, front(1.2) + 0.006],
     [s * 0.082, 1.37, front(1.35)],
     [s * 0.09, 1.47, 0.07],
     [s * 0.088, 1.495, -0.02],
     [s * 0.07, 1.42, -0.115],
     [s * 0.03, 1.25, -0.14]
    ],
    0.032,
    can,
    CAN
   );
  strap(
   [
    [-0.15, 1.2, 0.05],
    [-0.1, 1.19, front(1.2) - 0.012],
    [0, 1.19, front(1.2) + 0.008],
    [0.1, 1.19, front(1.2) - 0.012],
    [0.15, 1.2, 0.05]
   ],
   0.075,
   can,
   CAN
  );
  const N = v ? 3 : 4;
  for (let i = 0; i < N; i++) {
   const x = (i - (N - 1) / 2) * (v ? 0.082 : 0.064);
   pouch(x, 1.165, front(1.17) + 0.03 - abs(x) * abs(x) * 2.6, v ? 0.072 : 0.056, v ? 0.09 : 0.12, 0.036, -x * 3.2, v ? lea : can);
  }
  if (!low && !v) put_(rbx(0.05, 0.11, 0.03, 0.006), rub, RUB, CHE, -0.105, 1.36, front(1.36) - 0.012, 0.1, 0.35);
  if (!low) put_(rbx(0.012, 0.09, 0.012, 0.003, 1), rub, RUB, CHE, -0.122, 1.46, front(1.36) - 0.02);
 }
 if (v === 3 && !low) {
  // shells across the chest
  const A = [0.115, 1.43, 0.085],
   B = [-0.12, 1.08, 0.1];
  strap([A, [0.02, 1.3, front(1.3) + 0.02], B], 0.055);
  for (let i = 0; i < 11; i++) {
   const t = i / 10,
    x = lerp(A[0], B[0], t),
    y = lerp(A[1], B[1], t),
    f = 0.094 + sin(t * PI) * 0.062;
   put_(new V.CylinderGeometry(0.0105, 0.0105, 0.052, 7), red, LEA, CHE, x + 0.004, y + 0.004, f + 0.014, 0, 0, -0.95);
   put_(new V.CylinderGeometry(0.0112, 0.0112, 0.014, 7), brs, MET, CHE, x - 0.022, y - 0.013, f + 0.014, 0, 0, -0.95);
  }
 }
 if (v === 1) {
  // half a tyre strapped over the left shoulder
  const R0 = 0.112,
   W0 = 0.15,
   seg = low ? 7 : 14,
   g = new V.BufferGeometry(),
   p = [],
   ix = [],
   pr = [
    [-0.5, -0.03],
    [-0.5, 0],
    [-0.36, 0.014],
    [-0.1, 0.018],
    [0.1, 0.018],
    [0.36, 0.014],
    [0.5, 0],
    [0.5, -0.03],
    [0, -0.012]
   ];
  for (let i = 0; i <= seg; i++) {
   const a = -0.35 + ((PI + 0.35) * i) / seg,
    tr = !low && i % 2 ? 0.006 : 0;
   for (const [w, h] of pr) {
    const rr = R0 + h + (abs(w) < 0.4 && h > 0 ? tr : 0);
    p.push(-cos(a) * rr * 1.05, sin(a) * rr * 0.86, w * W0);
   }
  }
  const m = pr.length;
  for (let i = 0; i < seg; i++)
   for (let j = 0; j < m; j++) {
    const a = i * m + j,
     b = i * m + ((j + 1) % m);
    ix.push(a, a + m, b, b, a + m, b + m);
   }
  for (const e of [0, seg]) for (let j = 1; j < m - 1; j++) e ? ix.push(e * m, e * m + j, e * m + j + 1) : ix.push(0, j + 1, j);
  g.setAttribute('position', new V.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  const G2 = g.toNonIndexed();
  G2.computeVertexNormals();
  put_(
   G2,
   rub.map(q => q * 1.3),
   RUB,
   4,
   -0.222,
   1.415,
   -0.01,
   0,
   0,
   0.42
  );
  strap(
   [
    [-0.14, 1.49, 0.06],
    [-0.05, 1.4, 0.112],
    [0.05, 1.27, front(1.27) + 0.012],
    [0.13, 1.14, 0.085]
   ],
   0.034
  );
  strap(
   [
    [-0.14, 1.49, -0.07],
    [0, 1.38, -0.13],
    [0.12, 1.18, -0.12]
   ],
   0.034
  );
  if (!low) {
   put_(rbx(0.045, 0.05, 0.012, 0.004, 1), met, MET, CHE, 0.03, 1.3, front(1.3) + 0.022, 0, 0, 0.7);
   for (const [f, y] of [
    [0.045, 1.545],
    [-0.055, 1.54]
   ])
    put_(new V.CylinderGeometry(0.009, 0.009, 0.012, 6), met, MET, 4, -0.225, y, f);
  }
  pouch(-0.075, 1.12, front(1.12) + 0.018, 0.08, 0.09, 0.04, 0.22, lea);
  pouch(0.055, 1.115, front(1.12) + 0.022, 0.07, 0.08, 0.036, -0.18);
 }
 if (v === 2) {
  // a cut road sign over the chest, wired on; goggles round the neck
  const g = rbx(0.23, 0.25, 0.012, 0.005, low ? 2 : 5),
   P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
   const x = P.getX(i),
    y = P.getY(i);
   P.setZ(i, P.getZ(i) + x * x * 2.6 + (n3(x * 18, y * 18, 3) - 0.5) * 0.014);
   if (y > 0.1) P.setX(i, x * 0.82);
  }
  g.computeVertexNormals();
  put_(
   g,
   met.map((q, i) => lerp(q, rus[i], 0.55)),
   MET,
   CHE,
   0,
   1.27,
   front(1.3) + 0.028,
   -0.06
  );
  if (!low)
   for (const s of [-1, 1])
    for (const y of [1.17, 1.37]) put_(new V.CylinderGeometry(0.007, 0.007, 0.012, 6), met, MET, CHE, s * 0.09, y, front(1.3) + 0.03 - 0.018, PI / 2);
  for (const s of [-1, 1]) {
   strap(
    [
     [s * 0.095, 1.37, front(1.35) + 0.014],
     [s * 0.105, 1.46, 0.07],
     [s * 0.1, 1.5, -0.02],
     [s * 0.08, 1.4, -0.12]
    ],
    0.036
   );
   strap(
    [
     [s * 0.105, 1.19, front(1.2) - 0.01],
     [s * 0.165, 1.17, 0.03],
     [s * 0.15, 1.17, -0.07]
    ],
    0.03
   );
   put_(new V.TorusGeometry(0.027, 0.007, low ? 4 : 8, low ? 8 : 16), rub, RUB, CHE, s * 0.036, 1.468, 0.106, -0.55, -s * 0.35);
   if (!low) put_(new V.CircleGeometry(0.024, 14), [0.012, 0.014, 0.016], [0, 0.05, 2, 0], CHE, s * 0.036, 1.468, 0.108, -0.55, PI * 0 - s * 0.35);
  }
  pouch(0.0, 1.075, front(1.1) + 0.012, 0.11, 0.07, 0.036, 0, lea);
 }
 // head pieces, centimetres
 const at = (x, y, f) => [x * hs, hy + y * hs, hf + f * hs];
 if (v === 0) {
  const c = low ? 8 : 18;
  for (const s of [-1, 1])
   put_(
    new V.TorusGeometry(0.0255, 0.0035, low ? 4 : 8, c),
    met.map(q => q * 0.6),
    MET,
    HEA,
    ...at(s * 3.55, 0.1, 9.35),
    0,
    -s * 0.12
   );
  const f1 = at(-6.6, -7.3, 8.9);
  put_(new V.CylinderGeometry(0.031, 0.031, 0.042, c), [0.07, 0.08, 0.055], [0.2, 0.6, 0, 0], HEA, ...f1, PI / 2 - 0.25, 0, -0.75);
  put_(new V.CylinderGeometry(0.0325, 0.0325, 0.006, c), met, MET, HEA, ...at(-7.9, -7.7, 9.9), PI / 2 - 0.25, 0, -0.75);
  put_(new V.CylinderGeometry(0.017, 0.02, 0.014, c), rub, RUB, HEA, ...at(0, -7, 11.6), PI / 2);
 }
 if (v === 1)
  for (const s of [-1, 1])
   put_(
    new V.TorusGeometry(0.027, 0.003, low ? 4 : 8, low ? 8 : 18),
    brs.map(q => q * 0.5),
    MET,
    HEA,
    ...at(s * 3.6, 0.05, 9.55),
    0,
    -s * 0.12
   );
 if (v === 3) {
  const g = new V.CylinderGeometry(0.088, 0.088, 0.005, low ? 8 : 20, 1, false, -1.15, 2.3),
   P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
   const x = P.getX(i),
    z = P.getZ(i);
   P.setY(i, P.getY(i) - x * x * 2.2);
   P.setZ(i, z * 0.95);
  }
  g.rotateY(PI);
  g.computeVertexNormals();
  put_(g, [0.05, 0.022, 0.017], CAN, HEA, ...at(0, 3.1, 6.6), -0.16);
  if (!low) put_(rbx(0.07, 0.04, 0.004, 0.002, 3), [0.2, 0.17, 0.12], CAN, HEA, ...at(0, 6.2, 8.1), -0.5);
 }
}
// light from inside: strong through the belly and between the ribs, veins on the limbs, holes in the face
const glowAt = (K, x, y, z, mat, head, a, b, SI, armD) => {
 const vein = smooth(0.05, 0.0, abs(n3(x * 13 + 5, y * 9, z * 13) - 0.5)) * 0.55;
 if (mat === MOUTH) return 0.62;
 if (head) return 0.16 + vein * 0.5;
 const ax = abs(x),
  e = hypot(x / (K.rib[0] * 1.05), (y - K.che[0] + 0.12) / 0.36);
 if (armD(x, y, z) < K.arm[0] * 1.25) return 0.1 + vein;
 if (y < K.pel - 0.02) return 0.06 + vein;
 const rb = smooth(0.35, -0.4, ribs(K, 'lantern', x, y, z) / SI.rib),
  sp = z > 0 ? 0.45 : 1;
 return clamp((0.12 + 0.88 * smooth(1.15, 0.2, e) * rb + vein * 0.6) * sp * (0.8 + 0.4 * a), 0, 1);
};
// strips of what they wore, hanging from the torn edges
function rags(K, kind, p, low, R, out, armD) {
 const n = low ? (SICK[kind].rag / 2) | 0 : SICK[kind].rag,
  sc = K.H / 1.78,
  bare = SICK[kind].bare,
  top = lin(K.top),
  leg = lin(K.leg_),
  M = low ? 1 : 4;
 const strip = (P, dir, L, w, b0, b1, col, sl) => {
  const s0 = out.n,
   k = 0.45 + R() * 0.6,
   wv_ = R() * 6,
   tx = -dir[2],
   tz = dir[0];
  for (let j = 0; j <= M; j++) {
   const t = j / M,
    W2 = w * (1 - t * (0.35 + 0.4 * R())) * 0.5,
    o = 0.012 + 0.03 * t * (0.3 + R() * 0.5) + 0.012 * sin(t * 5 + wv_) * t,
    y = P[1] - L * t;
   for (const e of [-1, 1]) {
    const sk = (R() - 0.5) * 0.012 * t;
    out.p.push(P[0] + dir[0] * o + tx * W2 * e + sl * L * t * tx + sk, j === M ? y - R() * L * 0.22 : y, P[2] + dir[2] * o + tz * W2 * e + sl * L * t * tz);
    const q = hypot(dir[0] + tx * e * 0.35, 0.15, dir[2] + tz * e * 0.35);
    out.nr.push((dir[0] + tx * e * 0.35) / q, 0.15 / q, (dir[2] + tz * e * 0.35) / q);
    const d = k * (1 - 0.45 * t);
    out.c.push(col[0] * d, col[1] * d, col[2] * d);
    out.c2.push(col[0] * d, col[1] * d, col[2] * d, -0.06);
    out.mt.push(1, 0.93, 0, 0);
    out.uv.push(0, 0);
    const m = b1 < 0 ? 0 : 0.15 + 0.6 * t;
    out.w.push(1 - m, m, 0, 0);
    out.b.push(b0, b1 < 0 ? 0 : b1, 0, 0);
    out.n++;
   }
  }
  for (let j = 0; j < M; j++) {
   const a = s0 + j * 2;
   out.i.push(a, a + 2, a + 3, a, a + 3, a + 1);
  }
 };
 // find the skin along a ray from the middle of the limb
 const hit = (c, dx, dz, r0) => {
  let r = r0;
  for (let i = 0; i < 14; i++) {
   const x = c[0] + dx * r,
    z = c[2] + dz * r;
   cull(x, c[1], z, 0.09);
   const d = ev(x, c[1], z);
   if (abs(d) < 0.0015) break;
   r -= clamp(d, -0.05, 0.05);
  }
  return [c[0] + dx * r, c[1], c[2] + dz * r];
 };
 for (let i = 0; i < n; i++) {
  const u = ((i + R() * 0.7) / n) * PI * 2,
   dx = sin(u),
   dz = cos(u),
   hem = bare ? K.pel - 0.02 * sc : max(K.hem + 0.03 * sc, K.pel - 0.07 * sc),
   h = hit([0, hem + 0.02 * R(), 0], dx, dz, K.hipR[0] * 1.25),
   fr = dx < 0 ? 10 : 13;
  strip(
   h,
   [dx, 0, dz],
   (kind === 'watcher' ? 0.34 : 0.12 + 0.16 * R() * (bare ? 1.3 : 1)) * sc,
   (0.035 + 0.045 * R()) * sc,
   PEL,
   abs(dx) > 0.35 ? fr : -1,
   bare ? leg : top,
   (R() - 0.5) * 0.3
  );
 }
 for (const s of [0, 1]) {
  const N = p[10 + s * 3],
   A = p[11 + s * 3],
   t = clamp((N.y - K.cuff) / (N.y - A.y), 0, 0.95),
   c = [lerp(N.x, A.x, t), K.cuff + 0.03, lerp(N.z, A.z, t)],
   up = K.cuff > K.kn[1];
  if (up) {
   const H_ = p[9 + s * 3],
    q = (H_.y - K.cuff) / (H_.y - N.y);
   c[0] = lerp(H_.x, N.x, q);
   c[2] = lerp(H_.z, N.z, q);
  }
  if (K.boot && !low) continue;
  for (let i = 0; i < (low ? 2 : 6); i++) {
   const u = ((i + R()) / 6) * PI * 2,
    dx = sin(u),
    dz = cos(u);
   strip(hit(c, dx, dz, 0.09 * sc), [dx, 0, dz], (0.05 + 0.08 * R()) * sc, (0.025 + 0.025 * R()) * sc, (up ? 10 : 11) + s * 3, -1, leg, 0);
  }
 }
 if (!bare && !low)
  for (const s of [0, 1]) {
   const S = p[3 + s * 3],
    E = p[4 + s * 3],
    t = clamp(K.sleeve[s] / K.ua, 0.2, 0.9),
    c = [lerp(S.x, E.x, t), lerp(S.y, E.y, t), lerp(S.z, E.z, t)];
   for (let i = 0; i < 4; i++) {
    const u = ((i + R()) / 4) * PI * 2,
     dx = sin(u),
     dz = cos(u);
    strip(hit(c, dx, dz, 0.07 * sc), [dx, 0, dz], (0.05 + 0.09 * R()) * sc, (0.025 + 0.02 * R()) * sc, 4 + s * 3, -1, top, 0);
   }
  }
}
// a shape added as it is, riding one bone
const M4_ = new V.Matrix4(),
 N3_ = new V.Matrix3(),
 qv = v3(),
 nv = v3(),
 Ev = new V.Euler(),
 Qv = new V.Quaternion(),
 lift_ = (out, g, c, mt, bone, x, y, f, rx = 0, ry = 0, rz = 0, sc = 1) => {
  M4_.compose(qv.set(x, y, -f), Qv.setFromEuler(Ev.set(rx, ry, rz)), nv.setScalar(sc));
  N3_.getNormalMatrix(M4_);
  const P = g.attributes.position,
   N = g.attributes.normal,
   ix = g.index,
   s0 = out.n;
  for (let i = 0; i < P.count; i++) {
   qv.fromBufferAttribute(P, i).applyMatrix4(M4_);
   nv.fromBufferAttribute(N, i).applyMatrix3(N3_).normalize();
   const k = typeof c === 'function' ? c(P.getX(i), P.getY(i), P.getZ(i)) : c;
   out.p.push(qv.x, qv.y, qv.z);
   out.nr.push(nv.x, nv.y, nv.z);
   out.c.push(...k);
   out.c2.push(...k, -0.06);
   out.mt.push(...mt);
   out.uv.push(0, 0);
   out.w.push(1, 0, 0, 0);
   out.b.push(bone, 0, 0, 0);
   out.n++;
  }
  if (ix) for (let i = 0; i < ix.count; i++) out.i.push(s0 + ix.getX(i));
  else for (let i = 0; i < P.count; i++) out.i.push(s0 + i);
  g.dispose();
 };
// what the hauler wears: half tyres on the big shoulder, a bent road sign over the belly, chains across the chest, a rope of plates on one thigh
function haulKit(K, p, low, out) {
 const MET = [-1, 0.5, 0, 0],
  RUB = [0.2, 0.85, 0, 0],
  rub = [0.022, 0.021, 0.02],
  rus = [0.13, 0.062, 0.034],
  y = K.sh[1],
  F = (g, ...a) => lift_(out, g, ...a),
  sg = low ? 8 : 20;
 const tyre = (R0, r, arc, b, x, yy, f, rx, ry, rz) => {
  const g = new V.TorusGeometry(R0, r, low ? 5 : 10, low ? 8 : 26, arc);
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
   const x_ = P.getX(i),
    y_ = P.getY(i),
    l = hypot(x_, y_) || 1,
    a = atan2(y_, x_),
    out_ = l - R0;
   if (out_ > r * 0.45) {
    const k = (R0 + r * 0.8 + (sin(a * 46) > 0 ? 0.012 : 0)) / l;
    P.setX(i, x_ * k);
    P.setY(i, y_ * k);
   }
   P.setZ(i, P.getZ(i) * 1.25);
  }
  g.computeVertexNormals();
  F(g, rub, RUB, b, x, yy, f, rx, ry, rz);
 };
 tyre(0.255, 0.085, PI * 1.15, CHE, 0.46, y + 0.02, -0.02, 0, PI / 2 - 0.25, -0.25);
 tyre(0.225, 0.07, PI * 1.05, 7, 0.62, y - 0.12, 0.02, 0, PI / 2 - 0.1, -0.3);
 // the sign on the belly, wired on, dented
 {
  const g = new V.RingGeometry(0.001, 0.35, 8, low ? 2 : 9, PI / 8),
   P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
   const x = P.getX(i),
    z = P.getY(i);
   P.setZ(i, x * x * 1.15 + z * z * 0.25 + 0.02 * sin(x * 17 + z * 9));
  }
  g.rotateY(PI);
  g.computeVertexNormals();
  F(
   g,
   (x, yy) => {
    const d = hypot(x, yy),
     w = n3(x * 14 + 3, yy * 14, 2);
    return w > 0.63 ? rus : d > 0.285 && d < 0.315 ? [0.5, 0.48, 0.42] : [0.26, 0.028, 0.022];
   },
   [0.4, 0.6, 0, 0],
   PEL,
   -0.03,
   K.pel + 0.22,
   K.belly[2] + 0.21,
   0.12,
   0.05,
   0.14
  );
 }
 const chain = (pts, b) => {
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
   const a = pts[i - 1],
    q = pts[i],
    l = hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2]),
    n = max(1, Math.round(l / (low ? 0.09 : 0.052)));
   for (let j = 0; j < n; j++) {
    const t = (j + 0.5) / n,
     yaw = atan2(q[0] - a[0], -(q[2] - a[2])),
     pi_ = atan2(q[1] - a[1], hypot(q[0] - a[0], q[2] - a[2]));
    acc++;
    const g = new V.TorusGeometry(0.026, 0.0085, low ? 3 : 5, low ? 5 : 8);
    g.scale(1, 1.45, 1);
    g.rotateX(PI / 2);
    g.rotateZ(acc % 2 ? PI / 2 : 0);
    F(
     g,
     rus.map(v => v * 1.3),
     MET,
     b,
     lerp(a[0], q[0], t),
     lerp(a[1], q[1], t),
     lerp(a[2], q[2], t),
     pi_,
     yaw + PI,
     0
    );
   }
  }
 };
 const rz = K.rib[2] + K.che[1] + 0.07;
 chain(
  [
   [-0.34, y + 0.03, 0.1],
   [-0.22, y - 0.16, rz - 0.04],
   [-0.02, y - 0.36, rz + 0.02],
   [0.2, y - 0.52, rz - 0.02],
   [0.33, y - 0.62, rz - 0.16]
  ],
  CHE
 );
 chain(
  [
   [0.3, y + 0.1, 0.22],
   [0.14, y - 0.1, rz],
   [-0.02, y - 0.36, rz + 0.03]
  ],
  CHE
 );
 chain(
  [
   [-0.3, K.pel + 0.12, 0.12],
   [-0.2, K.pel + 0.02, 0.28],
   [0, K.pel - 0.03, 0.33],
   [0.2, K.pel + 0.02, 0.28],
   [0.3, K.pel + 0.12, 0.12]
  ],
  PEL
 );
 // plates on the thigh and shin
 for (const [x, yy, f, b, w, h] of [
  [-0.2, 1.02, 0.2, 10, 0.2, 0.24],
  [0.23, 0.44, 0.16, 14, 0.17, 0.3],
  [-0.23, 0.42, 0.15, 11, 0.15, 0.2]
 ]) {
  const g = rbx(w, h, 0.014, 0.006, low ? 2 : 4),
   P = g.attributes.position;
  for (let i = 0; i < P.count; i++) P.setZ(i, P.getZ(i) + P.getX(i) ** 2 * 3.4 + 0.008 * sin(P.getY(i) * 31));
  g.computeVertexNormals();
  F(g, (x_, y_) => (n3(x_ * 20, y_ * 20, yy * 7) > 0.5 ? rus : [0.12, 0.13, 0.12]), MET, b, x, yy, f, 0.06, PI, 0);
 }
}
const GEO = {};
function buildKind(kind, low = 0) {
 const key = kind + (low ? '~' : '');
 if (GEO[key]) return GEO[key];
 let vr = 0;
 if (/^runner\d$/.test(kind)) {
  vr = +kind[6];
  kind = 'runner';
 }
 const t0 = performance.now(),
  K = vr ? {...KD.runner, ...RUN[vr], fc: {...FC.runner, ...RUN[vr].fc}} : KD[kind],
  hum = !!K.hum,
  man = !!K.man,
  bareF = man && K.v > 1,
  SI = {...SICK[kind], ...K.si},
  gk = low ? (hum ? 2.15 : 1.5) : man ? 1.34 : 1,
  mk = man && !low ? 1.25 : 1,
  R = rng(kind.length * 7 + 3 + vr * 41);
 PR = [];
 const J = bodyShape(K, kind);
 faceShape(K, kind);
 const p = J,
  hs = K.hs * 0.01,
  ys = kind === 'watcher' ? 1.22 : 1,
  [hy, hf] = K.hd,
  shy = K.sh[1],
  col = {skin: lin(K.skin), top: lin(K.top), leg: lin(K.leg_), boot: lin(K.boot || '#222')},
  fc = K.fc || FC[kind],
  jw = JW[hum ? 'human' : kind],
  hingeY = -2.4,
  hingeF = 0.4;
 // garment edges: distance inside the cloth in metres, so the shader can cut a crisp torn hem
 const armT = (x, y, z) => {
  const i = x < 0 ? 3 : 6,
   a = p[i],
   b = p[i + 1],
   c = p[i + 2];
  let t = ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y) + (z - a.z) * (b.z - a.z)) / (K.ua * K.ua);
  if (t < 1) return t * K.ua;
  t = ((x - b.x) * (c.x - b.x) + (y - b.y) * (c.y - b.y) + (z - b.z) * (c.z - b.z)) / (K.fa * K.fa);
  return K.ua + max(0, t) * K.fa;
 };
 const armD = (x, y, z) => {
  const s = x < 0 ? -1 : 1,
   i = s < 0 ? 3 : 6,
   a = p[i],
   c = p[i + 2],
   t = clamp(((x - a.x) * (c.x - a.x) + (y - a.y) * (c.y - a.y)) / ((c.x - a.x) ** 2 + (c.y - a.y) ** 2), 0, 1);
  return hypot(x - a.x - (c.x - a.x) * t, y - a.y - (c.y - a.y) * t);
 };
 const swY = lerp(K.hip[1], K.kn[1], 0.38),
  garm = (x, y, z) => {
   if (!hum && onHand(x, y, z)) return -1;
   if (y < swY && armD(x, y, z) > K.arm[0] * 1.5) return hum ? 0.1 : y - K.cuff - (kind === 'runner' && x < 0 ? 0.07 : 0) - 0.02 * sin(x * 60 + z * 50);
   const ax = abs(x),
    near_ = armD(x, y, z) < K.arm[0] * 1.45,
    at = near_ ? armT(x, y, z) : -1;
   let m = min(y - K.hem - 0.012 * sin(x * 31 + z * 23), shy - 0.012 + ax * 0.75 - max(0, -z) * 0.5 - (kind === 'brute' ? 0.05 : 0) - y + 0.02);
   if (at > 0.03) m = min(at > 0.06 ? 9 : m, K.sleeve[x < 0 ? 0 : 1] - at + 0.012 * sin(atan2(z, x) * 3));
   else if (!hum) {
    if (SI.bare) m = min(m, K.pel + 0.045 + 0.012 * sin(x * 28) - y);
    else if (z < 0.02) {
     const v = (shy - y) / (shy - K.hem);
     m = min(m, ax - SI.open * (0.03 + 0.062 * smooth(-0.1, 0.75, v) * (0.7 + 0.6 * n3(3, y * 17, 1))) + (x > 0 ? 0.018 : -0.012));
    }
   }
   return hum ? 0.1 : m;
  };
 const onHand = (x, y, z) => {
  const i = x < 0 ? 0 : 1;
  return abs(x) > K.sh[0] && hd(x, y, z, i) > -0.008 && hypot(x - wr[i].x, y - wr[i].y, z - wr[i].z) < K.hand[0] * 0.26;
 };
 const isHead = (x, y, z) => {
  const Y = (y - hy) / hs / ys,
   X = x / hs,
   f = (-z - hf) / hs;
  return abs(X) < 10.5 && f > -12.5 && f < 13.6 && Y > max(hum ? -17 : -99, -12.5 + max(0, -f - 1) * 0.8 - max(0, f + 0.5) * 1.3);
 };
 DISP = (x, y, z, d) => {
  if (d > 0.05 || d < -0.05) return d;
  const X = x / hs,
   Y = (y - hy) / hs / ys;
  if (Y > -9 && abs(X) < 11) {
   if (K.v === 1 && Y < -3.6) return d - sin(y * 330 + x * 95 + z * 50 + n3(x * 30, y * 30, z * 30) * 5) * 0.0024;
   if (man)
    return (
     d -
     (K.v === 3 && Y < -3 && -z > hf + 0.012
      ? (n3(x * 160, y * 60, z * 160) - 0.5) * 0.006
      : (n3(x * 40 + 3, y * 60 + x * 40, z * 40) - 0.5) * (Y > 2.6 || (K.v < 2 && Y < -3.4) ? 0.005 : 0.0012))
    );
   if (hum)
    return (
     d -
     (Y > 2.2 || Y < -3.4
      ? Y < -3.4
        ? sin((Y + X * 0.35) * 2.2 + n3(x * 20, y * 20, z * 20) * 3) * 0.0011
        : (n3(x * 46 + 3, y * 70 + x * 40, z * 46) - 0.5) * 0.005
      : 0)
    );
   if (K.mane && (Y > 4 || z > -hf + 0.02)) return d - (n3(atan2(x, -z - hf + 0.02) * 11, y * 9, z * 7) - 0.5) * 0.011;
   return d - (n3(x * 36, y * 36, z * 36) - 0.5) * 0.0036;
  }
  if (y < 0.1) return max(d, 0.004 - y);
  const m = garm(x, y, z);
  let q = d;
  const ha = armD(x, y, z) < K.arm[0] * 1.6 ? armT(x, y, z) : 0;
  if (hum && ha > (K.bare ? K.ua * 0.2 : K.ua + K.fa - 0.01)) return d;
  if (m > -0.012) {
   const legs = y < K.hip[1] - 0.05,
    ky = K.kn[1],
    fo =
     K.fold *
     (legs ? 0.35 + 0.9 * exp(-(((y - ky) / 0.09) ** 2)) + 0.9 * exp(-(((y - K.cuff - 0.06) / 0.08) ** 2)) : 0.55 + 0.5 * exp(-(((ha - K.ua) / 0.07) ** 2))),
    k = smooth(-0.012, 0.004, m),
    w = n3(x * 9 + 5, y * (legs || ha ? 15 : 10) + x * 7, z * 9);
   q -= k * (K.thick + fo * (hum ? 0.009 : 0.019) * (abs(w - 0.5) * 2 - 0.35));
  } else if (!hum) q -= (n3(x * 30, y * 30, z * 30) - 0.5) * 0.006;
  if (!hum && armD(x, y, z) > K.arm[0] * 1.25) q -= ribs(K, kind, x, y, z) * (m > 0.0 ? 0.45 : 1);
  return y < 0.13 ? max(q, 0.004 - y) : q;
 };
 const skinN = (x, y, z) => {
  const a = n3(x * 24 + 9, y * 24, z * 24),
   b = n3(x * 60, y * 60, z * 60 + 5);
  return [a, b];
 };
 // colours. over = garment, under = what shows below its hem
 const paint = (o, x, y, z, mat, ao, W, nx, ny, nz) => {
  const X = x / hs,
   Y = (y - hy) / hs / ys,
   f = (-z - hf) / hs,
   [a, b] = skinN(x, y, z),
   head = isHead(x, y, z);
  let c = [...col.skin],
   c2,
   m = -1,
   rough = 0.6,
   wet = 0,
   cl = 0,
   tint = 0;
  const mul = (k, q = 1) => {
    c[0] *= lerp(1, k[0] ?? k, q);
    c[1] *= lerp(1, k[1] ?? k, q);
    c[2] *= lerp(1, k[2] ?? k, q);
   },
   bruise = HULK(kind) ? [0.9, 0.62, 0.64] : [0.74, 0.64, 0.7];
  mul(0.78 + 0.44 * a);
  mul(bruise, smooth(0.55, 0.78, b) * 0.7);
  if (head && !hum) {
   const fx = abs(X),
    ey = fc.eye ? fc.eye[1] : -0.2,
    ex = fc.eye ? fc.eye[0] : 3.1,
    ed = hypot((fx - ex) * 0.8, Y - ey + 0.25, (f - (kind === 'watcher' ? 6 : 8)) * 0.35);
   mul(
    kind === 'watcher' ? [0.07, 0.05, 0.05] : [0.36, 0.24, 0.24],
    (1 - smooth(kind === 'watcher' ? 1.2 : 1.1, kind === 'watcher' ? 3.3 : 3.1, ed)) * (kind === 'watcher' ? 0.95 : 0.6)
   );
   mul([1.12, 0.8, 0.74], exp(-((X / 1.6) ** 2 + ((Y + 3) / 1.6) ** 2 + ((f - 10) / 2) ** 2)) * 0.7);
   mul([0.78, 0.7, 0.7], exp(-(((fx - 5) / 1.6) ** 2 + ((Y + 5) / 2.2) ** 2)) * 0.8);
   const md = hypot(X / (fc.mw + 0.6), (Y + (kind === 'watcher' ? 7.2 : 6.65)) / (kind === 'watcher' ? 4.6 : 1.9));
   if (f > 5) mul([0.5, 0.33, 0.3], (1 - smooth(0.85, 1.5, md)) * 0.6);
   if (fc.eye && f > 4) {
    const rd = hypot((fx - ex) * 0.8, Y - ey);
    mul([0.62, 0.36, 0.36], exp(-(((rd - 1.15) / 0.42) ** 2)) * 0.8);
   }
   if (kind !== 'watcher') {
    const hr = smooth(3.8, 6.2, Y + max(0, -f) * 0.62 + fx * 0.12 + (a - 0.5) * 3);
    mul([0.2, 0.17, 0.15], hr * (0.55 + 0.45 * b));
   }
   if (Y < -10) mul([0.8, 0.74, 0.72], 0.6);
   if (kind === 'watcher' && mat !== MOUTH) {
    const q = smooth(3.4, 2.2, fx) * smooth(-8, -9.5, Y) * smooth(-20, -17, Y) * smooth(4.9, 3.9, f) * smooth(-3, -1, f);
    mul(0.03, q);
    if (q > 0.5) {
     rough = 1;
     wet = 0.6;
    }
   }
  }
  if (!head) {
   const hand = armT(x, y, z) - K.ua - K.fa;
   if (armD(x, y, z) < 0.1 && hand > -0.04) mul([0.55, 0.46, 0.42], smooth(-0.02, 0.14, hand) * 0.6 * (0.5 + a));
   if (y < 0.14) mul([0.45, 0.38, 0.33], 0.8);
   if (kind === 'brute') mul([1, 0.74, 0.74], smooth(0.5, 0.7, a) * 0.55);
   if (!hum && armD(x, y, z) > K.arm[0] * 1.2 && abs(x) < K.rib[0] * 1.1) {
    const q = ribs(K, kind, x, y, z) / SI.rib;
    mul([0.5, 0.4, 0.38], smooth(0.05, -0.45, q) * 0.75);
   }
   if (kind === 'caller' && y > K.hd[0] - 0.42) mul([1.25, 0.72, 0.66], smooth(0.1, 0.02, abs(y - K.hd[0] + 0.27) - 0.05) * (0.4 + 0.6 * b) * (z < 0 ? 1 : 0));
   if (kind === 'roofer') mul([0.62, 0.6, 0.62], smooth(0.0, 0.12, z) * 0.7);
  }
  if (!hum && kind !== 'watcher') {
   // sores: a dry pale rim round something that never closed
   const q = n3(x * 17 + 31, y * 17, z * 17 + 9),
    r1 = smooth(0.71, 0.76, q),
    r2 = smooth(0.775, 0.82, q);
   mul([1.25, 1.02, 0.86], r1 * (1 - r2));
   mul([0.42, 0.13, 0.1], r2);
   if (r2 > 0.4 && mat === SKIN) wet = 0.62;
  }
  if (hum && mat === LIP) {
   mul([0.86, 0.6, 0.56]);
   rough = 0.5;
  } else if (mat === LIP) {
   mul(HULK(kind) ? [0.8, 0.5, 0.5] : [0.5, 0.33, 0.32]);
   rough = 0.5;
  }
  if (mat === MOUTH) {
   const dp = smooth(9, 4.5, f);
   c = [0.06, 0.012, 0.011].map(v => v * (1 - dp * 0.95));
   if (kind === 'watcher') c = c.map(v => v * 0.35);
   rough = lerp(0.42, 1, smooth(8.6, 7, f));
   wet = 0.6;
  }
  if (mat === NAIL) {
   mul([0.55, 0.45, 0.4], 0.8);
   rough = 0.45;
  }
  if (hum) {
   const at = armD(x, y, z) < 0.1 ? armT(x, y, z) : 0;
   if (mat === DARK) {
    c = head ? [0.035, 0.033, 0.032] : [0.03, 0.027, 0.024];
    cl = 1;
    rough = 0.92;
   } else if (mat === SCARF) {
    const st = smooth(0.42, 0.5, sin((y * 60 + x * 22) * 1.6) * 0.5 + 0.5);
    c = [lerp(0.075, 0.05, st), lerp(0.068, 0.046, st), lerp(0.058, 0.04, st)];
    cl = 1;
    rough = 0.97;
   } else if (mat === RIM) {
    c = [0.018, 0.018, 0.02];
    rough = 0.4;
   } else if (mat === PLATE) {
    c = [0.07, 0.09, 0.06];
    cl = -1;
    rough = 0.45;
   } else if (mat === STRAP) {
    c = [0.045, 0.037, 0.028];
    rough = 0.7;
    cl = 0.6;
   } else if (mat === PACK) {
    c = [0.085, 0.08, 0.05];
    cl = 1;
    rough = 0.9;
    if (y > 1.45) c = [0.12, 0.105, 0.08];
   } else if (mat === BOOT) {
    c = [...col.boot];
    rough = 0.68;
   } else if (mat === COAT) {
    if (man && !K.v && hypot(X / 8.5, (Y - 1) / 9.5, (f - 1) / 9.5) < 1.045) c = [0.012, 0.011, 0.01];
    else c = !man ? [0.075, 0.06, 0.045] : K.v === 1 ? [0.05, 0.032, 0.02] : K.v === 3 ? [0.075, 0.03, 0.022] : [...col.top];
    cl = 1;
    rough = 0.82;
   } else if (mat === BEARD) {
    c = [0.028, 0.019, 0.013];
    rough = 0.9;
    cl = 0.7;
   } else if (mat === CLOTH) {
    cl = 1;
    rough = K.v === 1 ? 0.62 : 0.86;
    if (y > K.hem || at > 0.05) {
     if (man) c = [...col.top];
     else {
      tint = 0.27;
      c = [0, 0, 0];
     }
    } else c = [...col.leg];
   } else if (mat === SKIN && man) manSkin(K, c, head, X, Y, f, a, b, at, mul);
   if (man && mat === SCARF) c = K.v === 1 ? [0.07, 0.078, 0.08] : K.v === 2 ? [0.2, 0.175, 0.135] : [0.09, 0.028, 0.022];
   if (man) {
    const up = max(0, ny),
     du = clamp(up * 0.55 * b + smooth(1.1, 0.1, y) * 0.35 * a, 0, 0.6) * (mat === SKIN ? 0.25 : 1);
    for (let i = 0; i < 3; i++) c[i] = lerp(c[i], [0.21, 0.16, 0.105][i], du * 0.6);
   }
   const vr = hum && mat === CLOTH ? [0.88, 0.24] : [0.72, 0.5];
   mul(vr[0] + vr[1] * a);
   tint *= vr[0] + vr[1] * a;
   const mud = smooth(0.55, 0.05, y + (b - 0.5) * 0.3);
   c = c.map((v, i) => lerp(v, [0.075, 0.055, 0.036][i], mud * 0.65));
   tint *= 1 - mud * 0.5;
   c2 = [0.05, 0.043, 0.032];
   m = -1;
  } else {
   const mm = head ? min(garm(x, y, z), 0.05) : garm(x, y, z);
   m = mm;
   const lower = y < swY && armD(x, y, z) > K.arm[0] * 1.5 && !onHand(x, y, z),
    g = (y < K.hem - 0.04 && armD(x, y, z) > K.arm[0] * 1.5 && !onHand(x, y, z) ? col.leg : col.top).map(v => v * (0.6 + 0.65 * a)),
    gl = col.leg.map(v => v * (0.6 + 0.65 * a)),
    chestStain = kind === 'watcher' ? 0 : smooth(0.62, 0.35, hypot(x * 2.4, (y - shy + 0.12) * 1.5) + (b - 0.5) * 0.5) * (z < 0.03 ? 1 : 0),
    mud = smooth(K.hip[1], 0.05, y + (b - 0.5) * 0.5) * 0.75;
   if (!lower && a > 0.7 && kind !== 'watcher') m = min(m, (0.79 - a) * 0.2);
   if (lower && abs(y - K.kn[1]) < 0.06 && z < -0.02 && kind !== 'watcher') m = min(m, (0.6 - b) * 0.1);
   for (let i = 0; i < 3; i++) {
    g[i] = lerp(g[i], [0.05, 0.02, 0.013][i], chestStain * 0.72);
    g[i] = lerp(g[i], [0.06, 0.043, 0.028][i], mud * 0.7);
    gl[i] = lerp(gl[i], [0.06, 0.043, 0.028][i], mud * 0.7);
   }
   if (mat === BOOT) {
    c = [...col.boot].map(v => v * (0.6 + 0.7 * a));
    rough = 0.7;
   } else if (mat === CLOTH && !onHand(x, y, z) && armD(x, y, z) > K.arm[0] * 1.5 && y < K.pel + 0.04 && (!lower || y > K.kn[1] + 0.1)) {
    c = gl;
    cl = 1;
   }
   if (mat === MOUTH || mat === LIP || (head && Y > -9) || mat === DARK) m = -1;
   if (mat === DARK) {
    const st = 0.45 + 0.9 * n3(atan2(X, f + 2) * 16, Y * 0.22, 3) * (0.6 + 0.8 * b);
    c = [0.052 * st, 0.036 * st, 0.027 * st];
    rough = 0.48;
    wet = 0;
   }
   if (mat === SKIN && HULK(kind) && y > shy + 0.02) m = -1;
   c2 = g;
  }
  if (!hum && mat === SKIN) {
   const q = smooth(0.45, 0.72, n3(x * 9, y * 4, z * 9));
   wet = max(wet, q * 0.55);
   rough = lerp(rough, 0.42, q);
  }
  if (!hum) {
   tint = 0;
   if (kind === 'lantern' && m < 0 && mat !== NAIL) tint = glowAt(K, x, y, z, mat, head, a, b, SI, armD);
   if ((kind === 'caller' && !head) || (kind === 'caller' && Y < -8)) {
    const e = hypot(x / 0.17, (y - K.hd[0] + 0.28) / 0.19, (-z - K.hd[1] - 0.05) / 0.17);
    if (z < -0.03 && e < 1.25) tint = -smooth(1.2, 0.45, e);
   }
  }
  const A = ao * (mat === MOUTH ? 0.8 : 1);
  o.c.push(c[0] * A, c[1] * A, c[2] * A);
  o.c2.push(c2[0] * A, c2[1] * A, c2[2] * A, clamp(m, -0.06, 0.06));
  o.mt.push(cl, rough, wet, hum ? tint * A : tint);
  o.uv.push(hum ? (mat === CLOTH ? (man ? 2 + K.v : 1) : 0) : -1, 0);
  // one shared weight for the face, split along the line of the mouth
  if (W[NB] > 0) {
   const w = W[NB];
   W[NB] = 0;
   let j = 0;
   if (!hum) {
    const an = atan2(hingeY - Y, f - hingeF),
     mid = kind === 'watcher' ? atan2(4.9, 7.6) : atan2(4.25, 8.2),
     side = smooth(fc.mw * 0.8, fc.mw + 1.4, abs(X)),
     back = smooth(4, 1.5, f),
     wd = lerp(0.02, kind === 'watcher' ? 0.5 : 0.34, max(side, back * side));
    j = smooth(mid - wd * (kind === 'watcher' ? 1 : 0.55), mid + wd * 1.1, an);
    if (f < hingeF + 0.3) j *= smooth(-2.6, -0.2, f - 0.4);
    if (abs(X) < fc.mw && f < 7) j = lerp(j, smooth(-6.2, -7.2, Y), smooth(7, 5, f) * smooth(-8.6, -7.6, Y));
    if (kind === 'watcher') j = smooth(-5, -10.6, Y) * smooth(-1.5, 3.5, f);
   }
   W[JAW] += w * j;
   W[HEA] += w * (1 - j);
  }
 };
 const out = {n: 0, p: [], nr: [], c: [], c2: [], mt: [], uv: [], w: [], b: [], i: []},
  big = HULK(kind) ? 1.5 : 1,
  X1 = p[8].x + 0.06 * big + 0.03,
  Z0 = -(max(K.toe[2] + 0.09, rz_(K) + 0.06) + (kind === 'caller' ? 0.09 : 0)),
  Z1 = hum ? 0.36 : rz_(K) + 0.1,
  wr = [p[5], p[8]],
  ad = [p[5].clone().sub(p[4]).normalize(), p[8].clone().sub(p[7]).normalize()],
  hd = (x, y, z, i) => (x - wr[i].x) * ad[i].x + (y - wr[i].y) * ad[i].y + (z - wr[i].z) * ad[i].z;
 const fine = !hum && !low,
  cx = 0.024 * big * gk,
  cy = 0.042 * gk * (big > 1 ? 1.45 : K.H / 1.78),
  cz = 0.028 * big * gk,
  xb = axis(-X1, X1, x =>
   fine && abs(x) < K.rib[0] * 1.08 ? (big > 1 ? 0.026 : 0.0165) : gk * (abs(x) > K.sh[0] + 0.015 ? 0.0225 * (big > 1 ? 1.2 : 1) : (hum ? 0.026 : 0.03) * big)
  ),
  yb = axis(-0.02, HULK(kind) ? hy + 0.2 : hy - 0.02, y =>
   fine && y > K.pel - 0.04 && y < shy + 0.04
    ? big > 1
      ? 0.021
      : (0.0135 * K.H) / 1.78
    : gk * (y < 0.12 ? 0.024 : (y < K.hip[1] - 0.1 ? (hum ? 0.042 : 0.048) : hum ? 0.032 : 0.037) * (big > 1 ? 1.45 : K.H / 1.78))
  );
 net(
  xb,
  yb,
  axis(Z0, Z1, () => (fine ? (big > 1 ? 0.031 : 0.019) : 0.0275 * big * gk)),
  (x, y, z) => {
   const i = x < 0 ? 0 : 1;
   return (
    !(isHead(x, y - cy, z) && isHead(x - cx, y - cy, z) && isHead(x + cx, y - cy, z) && isHead(x, y - cy, z - cz) && isHead(x, y - cy, z + cz)) &&
    !(abs(x) > K.sh[0] && hd(x, y, z, i) > cy * 0.85)
   );
  },
  out,
  paint,
  0.011,
  0.07
 );
 net(
  axis(-11 * hs, 11 * hs, x => mk * (low ? 2.4 : abs(x / hs) < 5 ? 0.68 : abs(x / hs) < 6.4 ? 1.15 : hum ? 1.15 : 0.62) * hs * (hum && !bareF ? 1.15 : 1)),
  axis(hy - (hum ? 19 : 22) * hs * ys, hy + 13.2 * hs * ys, y => {
   const Y = (y - hy) / hs / ys;
   return (
    (Y < -11 ? 1.7 : Y < -4.8 ? 0.68 : Y < -1.8 ? 0.95 : Y < 1.7 ? 0.54 : Y < 4 ? 1.2 : 1.9) *
    (kind === 'watcher' ? 1.15 : 1) *
    hs *
    ys *
    (hum && !bareF ? 1.45 : 1) *
    (low ? 2.4 : 1) *
    mk
   );
  }),
  axis(-hf - 14 * hs, -hf + 13 * hs, z => {
   const f = (-z - hf) / hs;
   return mk * (low ? 2.4 : f > 5.5 ? 0.7 : f > 1 ? 1.15 : f > -3.4 ? 1.25 : 2) * hs;
  }),
  isHead,
  out,
  paint,
  0.0055,
  0.03
 );
 for (const i of [0, 1]) {
  const L = K.hand[0] * 0.215 + 0.02,
   c = wr[i].clone().addScaledVector(ad[i], L * 0.45),
   h = 0.0104 * (K.hand[0] * 0.35 + 0.65) * (HULK(kind) ? 1.35 : 1) * (low ? 2 : 1),
   r = L * 0.5 + 0.04;
  net(
   axis(c.x - r * 0.85, c.x + r * 0.85, () => h),
   axis(c.y - r, c.y + r, () => h),
   axis(c.z - r * 0.75, c.z + r * 0.75, () => h),
   (x, y, z) => hd(x, y, z, i) > -0.004,
   out,
   paint,
   0.006,
   0.022
  );
 }
 // ---- hard details: eyes, teeth, hair, lenses
 const V0 = v3(),
  add = (P, N, c, mt, uv, bone) => {
   out.p.push(...P);
   out.nr.push(...N);
   out.c.push(...c);
   out.c2.push(...c, -0.06);
   out.mt.push(...mt);
   out.uv.push(...uv);
   out.w.push(1, 0, 0, 0);
   out.b.push(bone, 0, 0, 0);
   return out.n++;
  },
  hp = (X, Y, f) => [X * hs, hy + Y * hs * ys, -(hf + f * hs)];
 const ball = (X, Y, f, r, rx, mt, c, n = 12, q = 8, flat = 1) => {
  const s0 = out.n;
  for (let j = 0; j <= q; j++)
   for (let i = 0; i <= n; i++) {
    const a = (j / q) * 1.75,
     b = (i / n) * PI * 2,
     sx = sin(a) * cos(b),
     sy = sin(a) * sin(b),
     sz = cos(a);
    let ox = sx * cos(rx) + sz * sin(rx),
     of = sz * cos(rx) - sx * sin(rx);
    add(hp(X + ox * r, Y + sy * r, f + of * r * flat), [ox, sy, -of], c, mt, [sx, sy], HEA);
   }
  for (let j = 0; j < q; j++)
   for (let i = 0; i < n; i++) {
    const a = s0 + j * (n + 1) + i;
    out.i.push(a, a + n + 2, a + n + 1, a, a + 1, a + n + 2);
   }
 };
 if (fc?.eye && !low)
  for (const s of [-1, 1]) {
   if ((HULK(kind) && s > 0) || fc.shut) continue;
   ball(s * fc.eye[0], fc.eye[1] + (s > 0 ? -0.18 : 0.1), fc.eye[2], fc.er, s * (s > 0 ? 0.1 : 0.02), [0, 0.06, 1, 0], [0.5, 0.45, 0.38]);
  }
 if (hum && !bareF)
  for (const s of [-1, 1])
   ball(
    s * (man ? (K.v ? 3.6 : 3.5) : 3.5),
    man ? 0.1 : -0.15,
    man ? (K.v ? 8.2 : 8) : 8.9,
    man ? 2.2 : 2.35,
    s * 0.12,
    [0, 0.05, 2, 0],
    [0.012, 0.014, 0.016],
    low ? 6 : 14,
    low ? 2 : 5,
    0.62
   );
 if (bareF && !low) for (const s of [-1, 1]) ball(s * 3.15, -0.12, 6.95, 1.22, s * 0.03, [0, 0.08, 1.3, 0], [0.5, 0.45, 0.38]);
 const tooth = (X, Y, f, w, h, dr, rot, bone, c) => {
  const s0 = out.n,
   ct = cos(rot),
   st = sin(rot),
   th = w * 0.62,
   pts = [];
  for (let r = 0; r < 3; r++) {
   const k = [1, 1.06, 0.72][r],
    yy = Y + dr * h * [0, 0.55, 1][r],
    t = [1, 0.85, 0.4][r];
   for (const [u, v] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1]
   ])
    pts.push([u * w * 0.5 * k, yy, v * th * 0.5 * t + (r === 2 ? -0.05 : 0)]);
  }
  for (let i = 0; i < 12; i++) {
   const [u, y, v] = pts[i],
    nn = [u * ct + v * st, floor(i / 4) === 2 ? dr * w * 0.5 : 0, -(v * ct - u * st)],
    l = hypot(...nn) || 1,
    g = [1, 0.92, 0.62][2 - floor(i / 4)];
   add(
    hp(X + u * ct + v * st, y, f + v * ct - u * st),
    nn.map(q => q / l),
    c.map((q, j) => q * (floor(i / 4) === 0 ? [0.5, 0.32, 0.25][j] : g)),
    [0, 0.28, 0.3, 0],
    [0, 0],
    bone
   );
  }
  const fl = dr > 0 ? 0 : 1;
  for (let r = 0; r < 2; r++)
   for (let i = 0; i < 4; i++) {
    const a = s0 + r * 4 + i,
     b = s0 + r * 4 + ((i + 1) % 4);
    fl ? out.i.push(a, a + 4, b + 4, a, b + 4, b) : out.i.push(a, b + 4, a + 4, a, b, b + 4);
   }
  const a = s0 + 8;
  fl ? out.i.push(a, a + 2, a + 1, a, a + 3, a + 2) : out.i.push(a, a + 1, a + 2, a, a + 2, a + 3);
 };
 if (fc && !low) {
  const n = fc.teeth,
   w8 = kind === 'watcher';
  for (const up of [1, 0])
   for (let i = 0; i < n; i++) {
    if (R() < 0.09) continue;
    const u = ((i / (n - 1)) * 2 - 1) * 1.2 + (R() - 0.5) * 0.05,
     ca = abs(abs(u) - 0.52) < 0.13,
     W_ = w8 ? 1.25 : fc.mw * 0.74,
     X = sin(u) * W_,
     f = (w8 ? 4.4 : 5.2) + cos(u) * (w8 ? 1.6 : 2.75) - (up ? 0 : 0.35),
     h = (ca ? 1.45 : 1.12) * (0.85 + R() * 0.4) * (w8 ? 0.8 : 1 + (fc.mh - 1.05) * 0.5) * (HULK(kind) ? 0.85 : 1),
     k = 0.55 + R() * 0.5;
    tooth(
     X,
     up ? (w8 ? -4.9 : -6.65 + fc.mh * 0.93 + 0.35) : w8 ? -10.2 : -6.65 - fc.mh * 0.95 - 0.35,
     f,
     w8 ? 0.42 : ((1.95 * W_) / n) * (0.85 + R() * 0.25),
     h,
     up ? -1 : 1,
     u * 0.9 + (R() - 0.5) * 0.35,
     up ? HEA : JAW,
     [0.36 * k, 0.27 * k, 0.14 * k]
    );
   }
 }
 // greasy strands stuck to the skull and hanging in the face
 const strands = (n, len, spread, clear = 0, wide = 1) => {
  for (let q = 0; q < n; q++) {
   const a = (R() * 2 - 1) * spread,
    b = 0.15 + R() * 0.75;
   if (clear && abs(a) < clear && R() < 0.86) continue;
   const X = sin(a) * sin(b) * 7.8,
    f = cos(a) * sin(b) * 9.6 - 1.2,
    Y = 3.4 + cos(b) * 8.2,
    L = len * (0.55 + R() * 0.75),
    W_ = (0.22 + R() * 0.42) * wide,
    jx = (R() - 0.5) * 1.6,
    k = 0.4 + R() * 0.8;
   let P = [X, Y, f],
    s0 = out.n;
   const M = 6;
   for (let j = 0; j <= M; j++) {
    const t = j / M,
     r = W_ * (1 - t * t * 0.8) * (0.55 + 0.45 * min(1, t * 4));
    const out_ = hypot(P[0] / 7.75, (P[1] - 3.4) / 8.4, (P[2] + 1.2) / 9.9);
    const nn = v3(P[0] / 60, (P[1] - 3.4) / 70, -(P[2] + 1.2) / 98).normalize();
    const tx = cos(a),
     tz = sin(a);
    for (let e = 0; e < 3; e++) {
     const c = [-1, 1, 0][e] * r,
      h = e === 2 ? r * 0.35 : 0;
     add(
      hp(P[0] + tx * c + nn.x * h, P[1] + nn.y * h, P[2] - tz * c - nn.z * h),
      e === 2 ? [nn.x, nn.y, nn.z] : [nn.x + tx * (e ? 0.8 : -0.8), nn.y, nn.z + tz * (e ? 0.8 : -0.8)].map(v => v * 0.75),
      [0.026 * k, 0.021 * k, 0.017 * k],
      [0, 0.55, 0.1, 0],
      [0, 0],
      HEA
     );
    }
    if (j < M)
     for (let e = 0; e < 3; e++) {
      const A = s0 + j * 3 + e,
       B = s0 + j * 3 + ((e + 1) % 3);
      out.i.push(A, A + 3, B + 3, A, B + 3, B);
     }
    const st = L / M;
    let nx_ = P[0] / 55,
     ny_ = (P[1] - 3.4) / 70,
     nz_ = (P[2] + 1.2) / 92,
     nl = hypot(nx_, ny_, nz_);
    nx_ /= nl;
    ny_ /= nl;
    nz_ /= nl;
    let g;
    if (P[1] > -0.5) {
     const dx = sin(a) * 0.35 + nx_ * ny_,
      dy = ny_ * ny_ - 1,
      dz = cos(a) * 0.35 + nz_ * ny_,
      dl = hypot(dx, dy, dz) || 1;
     g = [P[0] + (dx / dl) * st + jx * 0.05, P[1] + (dy / dl) * st, P[2] + (dz / dl) * st];
     const ol = 1.012 / hypot(g[0] / 7.75, (g[1] - 3.4) / 8.4, (g[2] + 1.2) / 9.9);
     g = [g[0] * ol, 3.4 + (g[1] - 3.4) * ol, -1.2 + (g[2] + 1.2) * ol];
    } else g = [P[0] * 0.99 + jx * 0.08, P[1] - st, P[2]];
    for (let it = 0; it < 2; it++) {
     const [x, y, z] = hp(...g),
      E = 0.002;
     cull(x, y, z, 0.04);
     const d = ev(x, y, z),
      want = 0.0035 + 0.002 * k;
     if (d < want) {
      const gx = ev(x + E, y, z) - d,
       gy = ev(x, y + E, z) - d,
       gz = ev(x, y, z + E) - d,
       l = hypot(gx, gy, gz) || 1,
       q = (want - d) / hs / l;
      g[0] += gx * q;
      g[1] += max(-0.2, gy * q) / ys;
      g[2] -= gz * q;
     }
    }
    P = g;
   }
  }
 };
 if (!low) {
  if (kind === 'runner') K.hair ? strands(...K.hair) : strands(20, 12, 2.9);
  if (kind === 'crawler') strands(40, 24, 3.14);
  if (kind === 'brute') strands(6, 6, 2.5);
  if (kind === 'lantern') strands(9, 15, 3);
  if (kind === 'caller') strands(26, 20, 2.6);
  if (kind === 'hauler') strands(7, 9, 2.8);
 }
 if (!hum) {
  rags(K, kind, p, low, R, out, armD);
  if (kind === 'hauler') haulKit(K, p, low, out);
 }
 if (man) manParts(K, p, hs, hy, hf, low, out, add, ball, hp);
 const g = new V.BufferGeometry(),
  fa = (k, n, T = Float32Array) => g.setAttribute(k[0], new V.BufferAttribute(new T(out[k[1]]), n));
 fa(['position', 'p'], 3);
 fa(['normal', 'nr'], 3);
 fa(['color', 'c'], 3);
 fa(['aOver', 'c2'], 4);
 fa(['aMt', 'mt'], 4);
 fa(['uv', 'uv'], 2);
 fa(['skinWeight', 'w'], 4);
 fa(['skinIndex', 'b'], 4, Uint8Array);
 g.setIndex(new V.BufferAttribute(new (out.n > 65535 ? Uint32Array : Uint16Array)(out.i), 1));
 DISP = null;
 g.boundingSphere = new V.Sphere(v3(0, K.pel, 0), 2.5);
 return (GEO[key] = {g, J, K, tris: out.i.length / 3, ms: performance.now() - t0, rig: low ? null : rig(J, K, kind)});
}
// ---- gang outfits: a raider body recoloured, filled out by rank, with the gang's gear welded on. Cached, so each look is built once
export const OUTFIT = {
 salt: {top: '#8a3a24', leg: '#b7ab90', chalk: 0.72},
 timber: {top: '#4a3320', leg: '#5c5f62', chalk: 0},
 toll: {top: '#2e3338', leg: '#25272b', chalk: 0}
};
const GGEO = {};
function gangGeo(v, gang, rank, low) {
 const key = v + gang + rank + (low ? '~' : '');
 if (GGEO[key]) return GGEO[key];
 const S = buildKind('raider' + v, low),
  K = S.K,
  J = S.J,
  B = S.g,
  O = OUTFIT[gang],
  A = n => Array.from(B.attributes[n].array),
  P = A('position'),
  N = A('normal'),
  C = A('color'),
  C2 = A('aOver'),
  MT = A('aMt'),
  UV = A('uv'),
  W = A('skinWeight'),
  BI = A('skinIndex'),
  I = Array.from(B.index.array);
 const heavy = rank === 'heavy',
  boss = rank === 'boss',
  bulk = heavy ? 0.024 : boss ? 0.015 : 0,
  top = lin(O.top),
  leg = lin(O.leg),
  ot = lin(K.top),
  n0 = P.length / 3;
 for (let i = 0; i < n0; i++) {
  const j = i * 3,
   y = P[j + 1],
   cl = MT[i * 4];
  if (cl > 0.5) {
   const lum = clamp((C[j] + C[j + 1] + C[j + 2]) / (ot[0] + ot[1] + ot[2]), 0.25, 1.5),
    q = y > K.hem ? top : leg;
   for (let a = 0; a < 3; a++) {
    C[j + a] = lerp(C[j + a], q[a] * lum, 0.85);
    C2[i * 4 + a] = lerp(C2[i * 4 + a], q[a] * lum, 0.6);
   }
  } else if (O.chalk && y > 0.5) {
   const k = O.chalk * (0.55 + 0.45 * n3(P[j] * 38, y * 38, P[j + 2] * 38)),
    dk = C[j] + C[j + 1] + C[j + 2] < 0.12 ? 0.25 : 1;
   for (let a = 0; a < 3; a++) {
    C[j + a] = lerp(C[j + a], [0.62, 0.59, 0.5][a], k * dk);
    C2[i * 4 + a] = lerp(C2[i * 4 + a], [0.62, 0.59, 0.5][a], k * dk);
   }
  }
  if (bulk && y < K.sh[1] + 0.02) {
   const k = bulk * (cl > 0.5 ? 1 : 0.55);
   P[j] += N[j] * k;
   P[j + 2] += N[j + 2] * k;
  }
 }
 const hs = K.hs * 0.01,
  [hy, hf] = K.hd,
  p = J,
  shy = K.sh[1],
  sx = K.sh[0],
  rz = K.rib[2] + K.che[1] + 0.02 + bulk,
  seg = low ? 6 : 10;
 const at = (x, y, f) => [x * hs, hy + y * hs, hf + f * hs],
  M4 = new V.Matrix4(),
  N3 = new V.Matrix3(),
  Q = new V.Quaternion(),
  E = new V.Euler(),
  q = v3(),
  sc = v3(1, 1, 1),
  o = v3(),
  u = v3();
 const put_ = (g, c, met, bone, [x, y, f], rx = 0, ry = 0, rz_ = 0, s = null) => {
  M4.compose(q.set(x, y, -f), Q.setFromEuler(E.set(rx, ry, rz_)), s ? sc.set(...s) : sc.set(1, 1, 1));
  N3.getNormalMatrix(M4);
  const gp = g.attributes.position,
   gn = g.attributes.normal,
   b0 = P.length / 3;
  for (let i = 0; i < gp.count; i++) {
   o.fromBufferAttribute(gp, i).applyMatrix4(M4);
   u.fromBufferAttribute(gn, i).applyMatrix3(N3).normalize();
   const k = 0.7 + 0.55 * n3(o.x * 34, o.y * 34, o.z * 34);
   P.push(o.x, o.y, o.z);
   N.push(u.x, u.y, u.z);
   C.push(c[0] * k, c[1] * k, c[2] * k);
   C2.push(c[0] * k, c[1] * k, c[2] * k, -0.06);
   MT.push(...(met === 1 ? [-1, 0.55, 0, 0] : met === 2 ? [0.45, 0.5, 0, 0] : [1, 0.85, 0, 0]));
   UV.push(0, 0);
   W.push(1, 0, 0, 0);
   BI.push(bone, 0, 0, 0);
  }
  const gi = g.index;
  if (gi) for (let i = 0; i < gi.count; i++) I.push(b0 + gi.getX(i));
  else for (let i = 0; i < gp.count; i++) I.push(b0 + i);
  g.dispose();
 };
 const box = (w, h, d) => new V.BoxGeometry(w, h, d),
  cyl = (a, b, h, n = seg, open = false) => new V.CylinderGeometry(a, b, h, n, 1, open),
  tor = (R, r, arc = PI * 2) => new V.TorusGeometry(R, r, low ? 3 : 5, low ? 8 : 14, arc),
  dome = (r, cut = 0.55) => new V.SphereGeometry(r, seg + 2, low ? 3 : 6, 0, PI * 2, 0, PI * cut),
  cone = (r, h) => new V.ConeGeometry(r, h, low ? 4 : 6);
 const rod = (a, b, r0, r1, c, met, bone) => {
  const d = v3(b[0] - a[0], b[1] - a[1], -(b[2] - a[2])),
   l = d.length();
  Q.setFromUnitVectors(u.set(0, 1, 0), d.normalize());
  const e = new V.Euler().setFromQuaternion(Q);
  put_(cyl(r1, r0, l, low ? 4 : 6), c, met, bone, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], e.x, e.y, e.z);
 };
 const RED = [0.3, 0.035, 0.02],
  WHITE = [0.6, 0.57, 0.48],
  BONE = [0.5, 0.44, 0.3],
  RUB = [0.02, 0.019, 0.018],
  RUST = [0.17, 0.07, 0.03],
  STEEL = [0.2, 0.21, 0.22],
  DARK = [0.012, 0.011, 0.01],
  ORANGE = [0.75, 0.22, 0.015],
  BARK = [0.07, 0.042, 0.022],
  HIDE = [0.16, 0.09, 0.045],
  YEL = [0.65, 0.4, 0.02],
  GREEN = [0.03, 0.2, 0.07],
  AMB = [0.75, 0.32, 0.01],
  LEA = [0.07, 0.04, 0.022],
  GLASS = [0.04, 0.13, 0.07];
 // shoulder: s = -1 left, 1 right
 const tyrePad = (s, big) => {
  for (let i = 0; i < (low ? 1 : 3); i++) put_(tor(0.085 * big, 0.02, PI), RUB, 0, 1, [s * (sx + 0.005), shy + 0.005, -0.055 + i * 0.045], 0, 0, s * -0.35);
 };
 const antler = (s, x, y, f, k) => {
  const a = [x, y, f],
   b = [x + s * 0.11 * k, y + 0.1 * k, f - 0.02],
   c = [x + s * 0.16 * k, y + 0.24 * k, f - 0.04];
  rod(a, b, 0.017 * k, 0.012 * k, BONE, 2, 2);
  rod(b, c, 0.012 * k, 0.003, BONE, 2, 2);
  rod(b, [x + s * 0.22 * k, y + 0.13 * k, f + 0.02], 0.009 * k, 0.002, BONE, 2, 2);
  if (!low) rod([x + s * 0.06 * k, y + 0.055 * k, f - 0.01], [x + s * 0.03 * k, y + 0.17 * k, f + 0.02], 0.009 * k, 0.002, BONE, 2, 2);
 };
 const plate = (w, h, y, f, c, bone = 1, tilt = 0, x = 0) => {
  put_(box(w, h, 0.014), c, 1, bone, [x, y, f], 0, 0, tilt);
  if (!low)
   for (const a of [-1, 1]) for (const b of [-1, 1]) put_(cyl(0.008, 0.008, 0.01, 6), STEEL, 1, bone, [x + a * w * 0.4, y + b * h * 0.4, f + 0.01], PI / 2);
 };
 if (gang === 'salt') {
  // slit goggles of bone, rag scarf with hanging ends, tyre shoulders, salt-white rag wraps
  put_(box(0.14, 0.038, 0.018), BONE, 2, 2, at(0, 0.3, 10.1));
  for (const s of [-1, 1]) {
   put_(box(0.042, 0.006, 0.006), DARK, 0, 2, at(s * 3.5, 0.3, 11.1));
   if (!low) put_(box(0.012, 0.03, 0.11), LEA, 2, 2, at(s * 8.6, 0.3, 4.5));
  }
  put_(cyl(0.085, 0.11, 0.085, seg + 2, true), boss ? RED : WHITE, 0, 1, [0, shy + 0.045, -0.008], 0.1, 0, 0, [1, 1, 1.05]);
  put_(box(0.075, 0.2, 0.012), boss ? RED : WHITE, 0, 1, [0.045, shy - 0.09, rz - 0.012], -0.08, 0, 0.12);
  put_(box(0.055, 0.15, 0.01), WHITE, 0, 1, [-0.06, shy - 0.07, rz - 0.01], -0.06, 0, -0.2);
  tyrePad(-1, boss || heavy ? 1.3 : 1);
  if (boss || heavy) tyrePad(1, 1.3);
  if (!low)
   for (const [a, b, bn] of [
    [4, 5, 5],
    [7, 8, 8]
   ])
    for (let i = 1; i < 4; i++) {
     const c = p[a].clone().lerp(p[b], i * 0.22),
      d = p[b].clone().sub(p[a]).normalize();
     Q.setFromUnitVectors(u.set(0, 0, 1), d);
     const e = new V.Euler().setFromQuaternion(Q);
     put_(tor(0.039 + bulk * 0.5, 0.008), i === 2 ? RED : WHITE, 0, bn, [c.x, c.y, -c.z], e.x, e.y, e.z);
    }
 }
 if (gang === 'timber') {
  // orange hard hat with antlers, coat of bark slabs and hide, a saw
  put_(dome(0.11, 0.5), boss ? RUST : ORANGE, 2, 2, at(0, 4.6, -0.6), -0.12, 0, 0, [1, 0.95, 1.12]);
  put_(cyl(0.128, 0.128, 0.012, seg + 4), boss ? RUST : ORANGE, 2, 2, at(0, 4.7, -0.4), -0.12, 0, 0, [1, 1, 1.14]);
  put_(box(0.022, 0.02, 0.2), ORANGE, 2, 2, at(0, 13.6, -0.8), -0.12);
  for (const s of [-1, 1]) antler(s, s * 0.085, hy + 9 * hs, hf, boss ? 1.55 : heavy ? 1 : 0.75);
  const n = low ? 6 : 11;
  for (let i = 0; i < n; i++) {
   const a = (i / n) * PI * 2 + 0.2,
    w = 0.2 + bulk,
    d = rz - 0.015;
   put_(box(0.085, 0.19 + 0.04 * sin(i * 5), 0.022), i % 3 ? BARK : HIDE, 0, 0, [sin(a) * w * 0.93, K.pel - 0.11, cos(a) * d * 0.92], 0, a, 0);
   if (cos(a) < 0.8) put_(box(0.085, 0.2, 0.02), i % 2 ? BARK : HIDE, 0, 1, [sin(a) * w * 0.95, shy - 0.2 + 0.02 * sin(i * 7), cos(a) * d * 0.88], 0, a, 0);
  }
  for (const s of [-1, 1]) put_(dome(0.092, 0.45), HIDE, 0, 1, [s * (sx - 0.01), shy - 0.005, -0.01], 0, 0, -s * 0.35, [1.15, 0.8, 1.15]);
  if (boss) put_(tor(0.12, 0.05), [0.3, 0.24, 0.15], 0, 1, [0, shy + 0.03, -0.02], PI / 2, 0, 0, [1.25, 1, 0.7]);
  // wide saw slung across the back
  const R = boss ? 0.21 : heavy ? 0.18 : 0.13;
  put_(cyl(R, R, 0.008, seg + 8), STEEL, 1, 1, [0.05, shy - 0.2, -rz - 0.035], PI / 2);
  for (let i = 0; i < (low ? 0 : 18); i++) {
   const a = (i / 18) * PI * 2;
   put_(cone(0.016, 0.045), STEEL, 1, 1, [0.05 + sin(a) * (R + 0.016), shy - 0.2 + cos(a) * (R + 0.016), -rz - 0.035], 0, 0, -a - 0.5, [1, 1, 0.2]);
  }
  put_(cyl(0.04, 0.04, 0.02, 8), RUST, 1, 1, [0.05, shy - 0.2, -rz - 0.045], PI / 2);
 }
 if (gang === 'toll') {
  // number plate mask, traffic lamps on the chest, armour cut from road signs, riot shield for the big ones
  put_(box(0.145, 0.085, 0.012), WHITE, 1, 2, at(0, -4.6, 11.3), 0.12);
  if (!low) for (let i = 0; i < 5; i++) put_(box(0.012, 0.04, 0.004), DARK, 0, 2, at(-4.2 + i * 2.1, -4.6, 12.1), 0.12, 0, (i % 2) * 0.3);
  put_(box(0.15, 0.028, 0.016), DARK, 0, 2, at(0, 0.3, 10.2));
  put_(dome(0.108, 0.48), DARK, 2, 2, at(0, 4, -0.6), -0.1, 0, 0, [1, 1, 1.1]);
  put_(box(0.075, 0.2, 0.02), DARK, 2, 1, [0.075, shy - 0.17, rz - 0.004]);
  [
   [RED, 0.062],
   [AMB, 0],
   [GREEN, -0.062]
  ].forEach(([c, dy]) => put_(cyl(0.026, 0.026, 0.014, seg), c, 2, 1, [0.075, shy - 0.17 + dy, rz + 0.01], PI / 2));
  put_(cyl(0.092, 0.092, 0.012, seg + 6), RED, 1, 1, [-0.075, shy - 0.15, rz - 0.006], PI / 2);
  put_(box(0.11, 0.03, 0.008), WHITE, 1, 1, [-0.075, shy - 0.15, rz + 0.004]);
  plate(0.26, 0.11, shy - 0.34, rz - 0.012, YEL);
  for (let i = -1; i < 2; i++) put_(box(0.026, 0.115, 0.006), DARK, 1, 1, [i * 0.075, shy - 0.34, rz - 0.002], 0, 0, 0.6);
  plate(0.3, 0.34, shy - 0.2, -rz - 0.004, [0.04, 0.12, 0.35]);
  for (const s of [-1, 1])
   if (s < 0 || heavy || boss) {
    put_(cyl(0.11, 0.11, 0.012, 3), s < 0 ? YEL : RED, 1, 1, [s * (sx + 0.015), shy + 0.045, -0.01], 0.0, 0, -s * 0.45);
    put_(cyl(0.07, 0.07, 0.008, 3), WHITE, 1, 1, [s * (sx + 0.013), shy + 0.053, -0.01], 0, 0, -s * 0.45);
   }
  if (heavy || boss) {
   const c = p[4].clone().lerp(p[5], 0.55),
    x = c.x - 0.075,
    y = c.y,
    f = -c.z + 0.02;
   put_(box(0.025, 0.72, 0.44), [0.09, 0.11, 0.13], 2, 5, [x, y, f]);
   put_(box(0.008, 0.13, 0.3), [0.35, 0.45, 0.5], 2, 5, [x - 0.016, y + 0.2, f]);
   for (const dy of [-0.3, 0.02]) put_(box(0.012, 0.06, 0.45), YEL, 1, 5, [x - 0.016, y + dy, f]);
  }
 }
 if (heavy) {
  // thick chest plate, belt of iron, knee plates
  if (gang !== 'toll') {
   plate(0.27, 0.22, shy - 0.19, rz - 0.004, gang === 'salt' ? WHITE : RUST);
   plate(0.2, 0.1, shy - 0.36, rz - 0.012, STEEL);
  }
  put_(tor(0.17 + bulk, 0.022), DARK, 1, 0, [0, K.pel + 0.02, 0], PI / 2, 0, 0, [1.02, 0.86, 1]);
  for (const s of [-1, 1]) {
   const k = p[s < 0 ? 10 : 13];
   put_(dome(0.072, 0.5), STEEL, 1, s < 0 ? 11 : 14, [k.x, k.y, -k.z + 0.035], PI / 2);
  }
 }
 if (boss) {
  // a tall banner on the back that nobody else has, spikes on the shoulders
  const bz = -rz - 0.07,
   y1 = hy + 0.62;
  rod([-0.1, shy - 0.35, bz], [-0.13, y1, bz - 0.08], 0.018, 0.014, gang === 'toll' ? STEEL : BARK, 1, 1);
  for (const s of [-1, 1])
   for (let i = 0; i < 3; i++) put_(cone(0.022, 0.12), STEEL, 1, 1, [s * (sx - 0.03 + i * 0.05), shy + 0.09 - i * 0.015, -0.02], 0, 0, -s * (0.15 + i * 0.3));
  if (gang === 'salt') {
   put_(box(0.36, 0.24, 0.008), RED, 0, 1, [0.06, y1 - 0.14, bz - 0.08], 0, 0, -0.06);
   put_(dome(0.075, 0.62), BONE, 2, 1, [-0.13, y1 + 0.06, bz - 0.08]);
   for (const s of [-1, 1]) put_(box(0.03, 0.028, 0.01), DARK, 0, 1, [-0.13 + s * 0.028, y1 + 0.06, bz - 0.008]);
   for (let i = -3; i <= 3; i++)
    put_(cone(0.016, 0.11 - abs(i) * 0.012), WHITE, 2, 2, at(sin(i * 0.45) * 9, 11.5 - abs(i) * 1.1, cos(i * 0.45) * 4), 0, 0, -i * 0.2);
  }
  if (gang === 'timber') {
   rod([-0.13, y1 - 0.05, bz - 0.08], [0.22, y1 - 0.05, bz - 0.08], 0.014, 0.014, BARK, 0, 1);
   put_(box(0.3, 0.34, 0.01), HIDE, 0, 1, [0.05, y1 - 0.24, bz - 0.08]);
   for (const s of [-1, 1]) antler(s, -0.13 + s * 0.02, y1, bz - 0.08, 1.3);
  }
  if (gang === 'toll') {
   put_(cyl(0.17, 0.17, 0.014, 8), RED, 1, 1, [-0.13, y1, bz - 0.07], PI / 2, PI / 8);
   put_(box(0.19, 0.055, 0.01), WHITE, 1, 1, [-0.13, y1, bz - 0.058]);
   put_(box(0.11, 0.3, 0.09), DARK, 2, 1, [-0.13, y1 - 0.34, bz - 0.07]);
   [
    [RED, 0.09],
    [AMB, 0],
    [GREEN, -0.09]
   ].forEach(([c, dy]) => put_(cyl(0.033, 0.033, 0.02, seg), c, 2, 1, [-0.13, y1 - 0.34 + dy, bz - 0.022], PI / 2));
   put_(dome(0.05, 0.5), AMB, 2, 2, at(0, 13.5, -1));
  }
 }
 if (rank === 'thrower') {
  // bottles with rag wicks on a belt across the chest, and a can at the hip
  rod([sx - 0.06, shy + 0.02, rz - 0.06], [-0.14, K.pel + 0.04, rz - 0.04], 0.018, 0.018, LEA, 2, 1);
  for (let i = 0; i < 4; i++) {
   const t = (i + 0.6) / 4.6,
    x = lerp(sx - 0.06, -0.14, t),
    y = lerp(shy + 0.02, K.pel + 0.04, t);
   put_(cyl(0.028, 0.03, 0.11, low ? 5 : 8), GLASS, 2, 1, [x, y, rz + 0.01], 0, 0, 0.2);
   put_(cyl(0.012, 0.016, 0.04, 6), GLASS, 2, 1, [x - 0.015, y + 0.07, rz + 0.01], 0, 0, 0.2);
   put_(box(0.022, 0.06, 0.012), WHITE, 0, 1, [x - 0.026, y + 0.11, rz + 0.01], 0, 0, 0.45);
  }
  put_(box(0.13, 0.18, 0.075), RED, 1, 0, [0.2, K.pel - 0.07, -0.03]);
 }
 const g = new V.BufferGeometry(),
  fa = (k, a, n, T = Float32Array) => g.setAttribute(k, new V.BufferAttribute(new T(a), n));
 fa('position', P, 3);
 fa('normal', N, 3);
 fa('color', C, 3);
 fa('aOver', C2, 4);
 fa('aMt', MT, 4);
 fa('uv', UV, 2);
 fa('skinWeight', W, 4);
 fa('skinIndex', BI, 4, Uint8Array);
 g.setIndex(new V.BufferAttribute(new Uint16Array(I), 1));
 g.boundingSphere = B.boundingSphere;
 g.userData.tris = I.length / 3;
 return (GGEO[key] = g);
}
/** build every gang look up front (call it while loading) */
export const warmGangs = () => {
 for (const g in OUTFIT)
  ['normal', 'heavy', 'boss', 'thrower'].forEach((r, i) => {
   gangGeo(i, g, r, 0);
   gangGeo(i, g, r, 1);
  });
};
const rz_ = K => max(K.rib[2] + K.che[1], K.belly[2]);
// ---------------------------------------------------------------- skin and cloth shader
const FOLD = `vec4 bS(vec3 p,float s){return textureLod(tN,vec2(p.x,p.y+p.z*.6)*s,4.)*bW.x+textureLod(tN,vec2(p.z,p.y+p.x*.6)*s+.37,4.)*bW.y;}
float rdg(float x,float n){float s=sin(x)*.5+.5;return s*s*(3.-2.*s)*n;}
float hF(vec3 p){float ax=abs(p.x),n=bS(p,1.6).a,n2=bS(p.yxz,2.3).r;float t=(ax-.192)*.47+(1.44-p.y)*.88,s=step(0.,p.x)*2.-1.;float dA=(ax-.192)*.88-(1.44-p.y)*.47;float arm=smoothstep(-.075,-.045,dA)*step(.86,p.y)*smoothstep(-.02,.03,t);float h=0.;
if(arm>0.){float e=exp(-pow((t-.29)/.075,2.)),c=exp(-pow((t-.5)/.05,2.)),u=exp(-pow((t-.07)/.06,2.));h+=arm*(rdg(t*92.+p.z*(24.+18.*n)+n2*9.,.9*e+.12)+rdg(t*120.+p.z*30.+n*7.,.7*c)+rdg(t*50.-dA*60.+n*6.,.6*u));}
if(arm<1.&&p.y>.84){float w=smoothstep(1.24,.98,p.y),a=smoothstep(.06,.16,ax)*smoothstep(1.2,1.4,p.y);h+=(1.-arm)*(rdg(p.y*70.+ax*34.*(.4+n)+p.z*20.+n2*10.,.55*w)+rdg((p.y*.8-ax*.9)*62.+n*8.,.45*a)+(n-.5)*.5);}
if(p.y<=.84){float lx=(ax-.11),k=exp(-pow((p.y-.5)/.075,2.)),c=smoothstep(.34,.14,p.y),q=smoothstep(.66,.84,p.y);h=rdg(p.y*78.+p.z*30.*s+n*9.,.75*k*smoothstep(-.09,.05,p.z)+.15*k)+rdg(p.y*84.+lx*22.+n2*9.,.8*c)+rdg((p.y*.8+lx*1.1)*58.+n*7.,.5*q)+(n-.5)*.5;}
return h;}
float bxl(vec2 p,vec2 c,vec2 h){vec2 q=abs(p-c)-h;return max(q.x,q.y);}float ln(float d,float w){return 1.-smoothstep(w,w+.0016,abs(d));}
float hS(vec3 p){float ax=abs(p.x),f=step(p.z,0.),h=0.;
if(p.y>.87&&ax<.2){float z=f*step(p.y,1.47);h-=z*ln(p.x,.0022)*1.4;h+=z*(ln(ax-.011,.004)*.5);h-=ln(p.y-1.375-ax*.1,.0012)*step(ax,.17);h-=ln(p.y-.9,.0012);if(gK>.5&&gK<1.5||gK>2.5){float d=bxl(vec2(ax,p.y),vec2(.09,1.27),vec2(.042,.055));h+=f*(smoothstep(.001,-.002,d)*1.1-ln(p.y-1.297,.0014)*step(d,0.)*1.6);}}
if(p.y<.84){float d=bxl(p.zy,vec2(.0,.68),vec2(.055,.075));float o=step(.13,ax);h+=o*(smoothstep(.001,-.002,d)*1.3-ln(p.y-.72,.0015)*step(d,0.)*1.6);h-=ln(p.z-.004,.0012)*step(.1,ax)*.8;float kn=bxl(vec2(ax,p.y),vec2(.11,.5),vec2(.05,.075));h+=f*smoothstep(.001,-.002,kn)*.9;}return h;}
`;
const DET = `uniform sampler2D tN;uniform vec3 uTint,uGlow;uniform float uSick;varying vec3 vR,vRn;varying vec4 vOv,vMt;varying vec2 vE;vec2 bW;float gH,gR,gO,gK,gM;
vec4 bT(vec3 p,float s){return texture2D(tN,vec2(p.x,p.y+p.z*.6)*s)*bW.x+texture2D(tN,vec2(p.z,p.y+p.x*.6)*s+.37)*bW.y;}
${FOLD}
float bH(vec3 p,float cl){vec4 a=bT(vec3(p.x+p.y*.45,p.y*.5-p.x*.4,p.z+p.y*.3),2.1),b=bT(p,13.);float skin=(b.a-.5)*.0006+(abs(b.b-.5))*.0006+(a.a-.5)*.0003;float cloth=abs(a.r-.5)*.03+abs(a.g-.5)*.009+(b.a-.5)*.0012;return gK>.5?mix(skin,hF(p)*.0085+hS(p)*.0016+(sin(p.x*1900.+p.y*1500.+p.z*1700.)*.00006+(b.a-.5)*.0004)*(1.-smoothstep(1.2,3.5,length(vViewPosition))),cl):mix(skin,cloth,cl);}`;
function skinMat(tint) {
 const m = new V.MeshStandardMaterial({vertexColors: true, roughness: 0.7, envMapIntensity: 0.9, side: V.DoubleSide, shadowSide: V.BackSide}),
  uTint = {value: new V.Color(1, 1, 1)};
 if (tint >= 0) uTint.value.setRGB(...TINT[tint]).multiplyScalar(1.35);
 const sick = {uSick: {value: tint === -2 ? 1 : 0}, uSwell: {value: 0}, uGlow: {value: new V.Color(0, 0, 0)}};
 m.userData.sick = sick;
 if (tint === -2) uTint.value.setRGB(0, 0, 0);
 m.onBeforeCompile = s => {
  s.uniforms.tN = U.tN;
  Object.assign(s.uniforms, sick);
  s.uniforms.uTint = uTint;
  s.vertexShader = s.vertexShader
   .replace('#include <common>', '#include <common>\nattribute vec4 aOver,aMt;uniform float uSwell;varying vec3 vR,vRn;varying vec4 vOv,vMt;varying vec2 vE;')
   .replace(
    '#include <begin_vertex>',
    '#include <begin_vertex>\nvR=position;vRn=normal;vOv=aOver;vMt=aMt;vE=uv;if(uSwell>0.)transformed+=normal*uSwell*max(0.,-aMt.w)*(1.+.12*sin(position.y*170.));'
   );
  s.fragmentShader = s.fragmentShader
   .replace(
    '#include <opaque_fragment>',
    '{float l=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));if(l>.28)outgoingLight*=pow(l/.28,-.62);}\n#include <opaque_fragment>'
   )
   .replace('#include <common>', '#include <common>\n' + DET)
   .replace(
    '#include <color_fragment>',
    `
bW=pow(abs(vRn.zx),vec2(4.))+1e-4;bW/=bW.x+bW.y;vec4 a=bT(vR,2.6),b=bT(vR,13.);
gK=vMt.z<.9?vE.x:0.;float jk=step(.01,vMt.w)*(1.-uSick);float ed=vOv.a+((a.a-.5)*.022+(b.b-.5)*.016)*(1.-.9*jk),ov=smoothstep(-.0012,.0012,ed);float cl=mix(vMt.x,1.,ov);float met=step(vMt.x,-.5);gM=met;cl=max(cl,0.);vec3 un=vColor+uTint*vMt.w;gR=mix(vMt.y,.9,ov);if(met>.5){float w=smoothstep(.36,.78,a.r*.6+b.g*.4)*.8;un=mix(un,vec3(.09,.04,.02)*(.6+b.a),w*.75);gM=1.-w*.8;gR=mix(.42,.85,w);}
float sk=(1.-cl)*(1.-step(.05,vMt.z))*(1.-met);{float v=1.-smoothstep(.0,.035,abs(a.r-.5+.12*(b.r-.5)));float bl=smoothstep(.52,.75,a.g*.7+b.r*.3);float hm=step(-.5,vE.x)*step(vMt.z,.9);un=mix(un,un*vec3(.62,.6,.8),v*.42*sk*(1.-.85*hm));un=mix(un,un*vec3(1.05,.5,.42),bl*(.5-.3*uSick)*sk*(1.-.75*hm));un*=mix(1.,.72+.56*b.b,sk);gR=mix(gR,gR*.72,bl*sk);
if(uSick>.5&&sk>0.){float fd=1.-.75*smoothstep(3.,12.,length(vViewPosition)),c1=abs(a.r-a.b+.05*(b.g-.5)),c2=abs(b.r-b.b),cr=max(1.-smoothstep(.0,.03,c1),.6*(1.-smoothstep(.0,.05,c2))*fd);float gy=dot(un,vec3(.35,.45,.2));un=mix(un,vec3(gy)*vec3(1.12,1.,.8),.42*(1.-.5*hm));un*=1.-.6*cr*sk*(1.-.6*hm);un*=mix(vec3(1.),vec3(1.16,1.1,.96)*(.72+.6*a.b),sk*.8);float pe=smoothstep(.6,.66,b.g*.55+a.b*.45);un=mix(un,un*1.4+.01,pe*.45*sk*fd);gR=mix(gR,.93,(.55+.45*cr)*sk*step(vMt.z,.6));}}
if(gK>.5){float gr=smoothstep(.38,.72,a.g*.6+b.r*.25+a.a*.2)*.6+smoothstep(.55,.05,vR.y)*.55+smoothstep(.42,.7,a.b)*smoothstep(.12,.0,abs(vR.y-.88))*.4;gr=clamp(gr*(.55+.9*b.g),0.,.85)*cl*(1.-met);un=mix(un,un*vec3(.42,.36,.3)+vec3(.012,.009,.005),gr);float wr=smoothstep(.56,.8,b.a*.6+a.r*.5)*cl*(1.-met);un=mix(un,un*1.35+.012,wr*.45);}
un*=mix(1.,.45,smoothstep(-.02,0.,ed)*step(-.05,vOv.a)*smoothstep(.015,.05,distance(un,vOv.rgb)));
vec3 co=mix(un,vOv.rgb*(1.+.35*smoothstep(.006,0.,ed)*smoothstep(.015,.05,distance(un,vOv.rgb))),ov);
if(gK>.5){float fo=hF(vR),sm=hS(vR);co*=mix(1.,(.9+.2*b.a)*(.86+.28*a.b)*mix(.74,1.12,clamp(fo*.9+.25,0.,1.))*(1.-.45*clamp(-sm,0.,1.))*(1.+.07*max(sm,0.)),cl);
float wr=smoothstep(.55,.95,fo)*smoothstep(.45,.7,b.r);co=mix(co,co*1.5+.006,wr*.35*cl);float gm=smoothstep(.52,.72,a.a*.6+a.g*.45);co=mix(co,co*vec3(.55,.5,.44),gm*.55*cl);if(gK>2.5&&gK<3.5){gR=mix(.5,.82,b.a)-wr*.12;}}
else co*=mix(1.,(.66+.68*b.a)*(.8+.4*a.b),cl);
if(vMt.z>1.5){co=vec3(.006,.008,.009)+vec3(.03,.018,.006)*(b.r);gR=.07+.3*smoothstep(.55,.8,a.r);cl=0.;}
else if(vMt.z>1.1){float r=length(vE),an=atan(vE.y,vE.x);vec3 sc=mix(vec3(.34,.29,.24),vec3(.27,.13,.1),smoothstep(.55,1.,r)*.7);vec3 ir=mix(vec3(.075,.042,.02),vec3(.15,.1,.055),abs(sin(an*19.+b.b*5.))*.6)*(1.-.7*smoothstep(.36,.45,r));co=mix(ir,sc,smoothstep(.4,.45,r));co=mix(vec3(.003),co,smoothstep(.17,.2,r));co*=(1.-.7*smoothstep(.62,1.,r))*mix(1.,.45,smoothstep(.1,.6,vE.y));gR=.1;cl=0.;}
else if(vMt.z>.9){float r=length(vE);float an=atan(vE.y,vE.x);vec3 sc=mix(vec3(.4,.34,.26),vec3(.36,.1,.07),smoothstep(.45,.95,r)*.75);float vn=smoothstep(.07,0.,abs(fract(an*2.9+b.r*.9+r*.7)-.5))*smoothstep(.3,.8,r);sc=mix(sc,vec3(.3,.03,.02),vn*.7);vec3 ir=mix(vec3(.4,.42,.4),vec3(.3,.33,.32),abs(sin(an*17.+b.b*5.))*.6);ir*=1.-.4*smoothstep(.3,.42,r);co=mix(ir,sc,smoothstep(.38,.43,r));co=mix(mix(vec3(.004),co,smoothstep(.085,.125,r)),vec3(.42,.43,.4)*(.8+.4*b.g),uSick*.72);co*=1.-.75*smoothstep(.62,1.,r);co*=mix(1.,.3,smoothstep(.0,.62,vE.y));co=mix(co,vec3(.9,.72,.45),smoothstep(3.,8.,length(vViewPosition))*(1.-smoothstep(.45,.6,r)));gR=.09;cl=0.;}
gO=cl;diffuseColor.rgb=co;`
   )
   .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;')
   .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;')
   .replace(
    '#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\n{float gl=max(0.,vMt.w)*uSick;totalEmissiveRadiance+=uGlow*gl*gl*(.75+.5*b.g)*(1.-.8*cl)*mix(.3,1.,smoothstep(1.,8.,length(vViewPosition)));}'
   )
   .replace(
    '#include <normal_fragment_maps>',
    `if(vMt.z<.9){vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);float h0=bH(vR,gO),hx=bH(vR+dFdx(vR),gO)-h0,hy=bH(vR+dFdy(vR),gO)-h0;vec3 r1=cross(py,normal),r2=cross(normal,px);float det=dot(px,r1)*faceDirection;vec3 gr=sign(det)*(hx*r1+hy*r2)*(1.-smoothstep(9.,24.,length(vViewPosition)));normal=normalize(abs(det)*normal-gr);}`
   );
 };
 return m;
}
const MATS = {};
export const coatMat = c => matFor('human', c);
const matFor = (kind, t) => (MATS[kind === 'human' ? t : kind === 'raider' ? 'x' : 'm'] ??= skinMat(kind === 'human' ? t : kind === 'raider' ? -1 : -2));
// ---------------------------------------------------------------- bones from points
const a1 = v3(),
 a2 = v3(),
 a3 = v3(),
 a4 = v3(),
 a5 = v3(),
 m1 = new V.Matrix4(),
 m2 = new V.Matrix4(),
 q1 = new V.Quaternion(),
 q2 = new V.Quaternion(),
 q3 = new V.Quaternion(),
 q4 = new V.Quaternion(),
 eu = new V.Euler(0, 0, 0, 'YXZ'),
 ID = new V.Matrix4(),
 ONE = v3(1, 1, 1),
 XA = v3(1, 0, 0),
 YA = v3(0, 1, 0);
const LIMB = [
 [3, 4, 5],
 [6, 7, 8],
 [9, 10, 11],
 [12, 13, 14]
];
// y = up the limb, x = its hinge, z = back
function basis(m, o, y, x, oy = 0) {
 const e = m.elements;
 let l = y.length() || 1,
  yx = y.x / l,
  yy = y.y / l,
  yz = y.z / l;
 let d = x.x * yx + x.y * yy + x.z * yz,
  xx = x.x - yx * d,
  xy = x.y - yy * d,
  xz = x.z - yz * d;
 l = hypot(xx, xy, xz);
 if (l < 1e-4) {
  xx = abs(yy) < 0.9 ? -yz : 1;
  xy = 0;
  xz = abs(yy) < 0.9 ? yx : 0;
  l = hypot(xx, xy, xz) || 1;
 }
 xx /= l;
 xy /= l;
 xz /= l;
 e[0] = xx;
 e[1] = xy;
 e[2] = xz;
 e[3] = 0;
 e[4] = yx;
 e[5] = yy;
 e[6] = yz;
 e[7] = 0;
 e[8] = xy * yz - xz * yy;
 e[9] = xz * yx - xx * yz;
 e[10] = xx * yy - xy * yx;
 e[11] = 0;
 e[12] = o.x;
 e[13] = o.y;
 e[14] = o.z;
 e[15] = 1;
}
const mid = (o, a, b) => o.addVectors(a, b).multiplyScalar(0.5),
 turn = (m, ax, an) => {
  m2.makeRotationAxis(ax, an);
  const x = m.elements[12],
   y = m.elements[13],
   z = m.elements[14];
  m.multiply(m2);
  m.elements[12] = x;
  m.elements[13] = y;
  m.elements[14] = z;
 };
function pose(B, p, H, o) {
 // B: 16 matrices, H: hinge per limb, o: head quaternion in the neck frame, jaw, wrists
 mid(a1, p[3], p[6]);
 a2.subVectors(a1, p[0]);
 a3.subVectors(p[12], p[9]);
 basis(B[0], p[0], a2, a3);
 a3.subVectors(p[6], p[3]);
 basis(B[1], p[0], a2, a3);
 a2.subVectors(p[2], a1);
 basis(m1, p[2], a2, a3);
 q1.setFromRotationMatrix(m1).multiply(o.hq);
 B[2].compose(p[2], q1, ONE);
 a4.set(0, o.jy, o.jz).applyMatrix4(B[2]);
 B[3].compose(a4, q1, ONE);
 if (o.jr) turn(B[3], XA, -o.jr);
 if (o.jd) {
  a5.set(0, -o.jd, 0).applyQuaternion(q1);
  B[3].elements[12] += a5.x;
  B[3].elements[13] += a5.y;
  B[3].elements[14] += a5.z;
 }
 for (let l = 0; l < 4; l++) {
  const L = LIMB[l],
   b = l < 2 ? 4 + l * 3 : 10 + (l - 2) * 3,
   h = H[l];
  a2.subVectors(p[L[0]], p[L[1]]);
  basis(B[b], p[L[0]], a2, h);
  a2.subVectors(p[L[1]], p[L[2]]);
  basis(B[b + 1], p[L[1]], a2, h);
  if (l < 2) {
   const s = l ? 1 : -1,
    tw = o.pr[l] * s;
   if (o.hk?.[l]) {
    const y = o.hY[l],
     z = o.hZ[l];
    a3.crossVectors(y, z);
    basis(B[b + 2], p[L[2]], y, a3);
    a4.set(B[b + 2].elements[0], B[b + 2].elements[1], B[b + 2].elements[2]);
    a5.crossVectors(a2, z);
    if (a5.dot(a4) < 0) a5.copy(a4);
    a5.normalize().add(h);
    basis(B[b + 1], p[L[1]], a2, a5.lengthSq() > 0.01 ? a5 : h);
   } else {
    basis(B[b + 2], p[L[2]], a2, h);
    turn(B[b + 1], YA, tw * 0.45);
    turn(B[b + 2], YA, tw);
    turn(B[b + 2], XA, -o.fx[l]);
   }
  } else {
   const t = p[l === 2 ? 15 : 16];
   a4.subVectors(p[L[2]], t);
   a3.set(h.x, h.y, h.z);
   /* foot: z back along the sole */ a5.crossVectors(a4, a3);
   basis(B[b + 2], p[L[2]], a5, a3);
  }
 }
}
// ---------------------------------------------------------------- distances that hold a ragdoll together
function rig(J, K, kind) {
 const D = (a, b) => J[a].distanceTo(J[b]),
  C = [],
  r = (a, b) => C.push([a, b, D(a, b), D(a, b), 1]),
  g = (a, b, lo, hi, k = 0.6) => C.push([a, b, D(a, b) * lo, D(a, b) * hi, k]),
  mn = (a, b, d) => C.push([a, b, min(d, D(a, b) * 0.92), 99, 0.7]),
  k = K.H / 1.78,
  w = K.rib[0] / 0.17;
 for (const [a, b] of [
  [0, 9],
  [0, 12],
  [9, 12],
  [1, 3],
  [1, 6],
  [3, 6],
  [0, 1]
 ])
  r(a, b);
 for (const [a, b] of [
  [3, 9],
  [6, 12],
  [3, 12],
  [6, 9]
 ])
  g(a, b, 0.8, 1.04);
 g(1, 9, 0.86, 1.04);
 g(1, 12, 0.86, 1.04);
 g(2, 3, 0.92, 1.06, 0.9);
 g(2, 6, 0.92, 1.06, 0.9);
 g(2, 1, 0.9, 1.02, 0.9);
 g(2, 0, 0.84, 1.01, 0.5);
 for (const [a, b, c] of LIMB) {
  const s = D(a, b) + D(b, c);
  C.push([a, c, s * 0.42, s * 0.995, 0.8]);
 }
 g(10, 15, 0.93, 1.12);
 g(13, 16, 0.93, 1.12);
 mn(10, 13, 0.15 * k);
 mn(11, 14, 0.13 * k);
 for (const i of [5, 8]) {
  mn(i, 1, 0.19 * w);
  mn(i, 0, 0.18 * w);
  mn(i, 2, 0.17);
 }
 for (const i of [4, 7]) {
  mn(i, 1, 0.2 * w);
  mn(i, 0, 0.22 * w);
 }
 for (const i of [10, 13]) {
  mn(i, 1, 0.4 * k);
  mn(i, 2, 0.36 * k);
 }
 for (const i of [11, 14]) mn(i, 0, 0.34 * k);
 mn(5, 8, 0.1);
 for (const [a, b] of [
  [3, 4],
  [4, 5],
  [6, 7],
  [7, 8],
  [9, 10],
  [10, 11],
  [12, 13],
  [13, 14],
  [11, 15],
  [14, 16]
 ])
  r(a, b);
 const rad = [0.115 * w, 0.13 * w, 0.105 * K.hs, ...Array(6).fill(0), 0.1 * w, 0, 0, 0.1 * w, 0, 0, 0.035, 0.035];
 for (const i of [3, 6]) rad[i] = K.arm[0] * 1.1;
 for (const i of [4, 7]) rad[i] = K.arm[1] * 1.05;
 for (const i of [5, 8]) rad[i] = K.arm[3] + 0.012;
 for (const i of [10, 13]) rad[i] = K.leg[1];
 for (const i of [11, 14]) rad[i] = 0.06;
 const B = Array.from({length: NB}, () => new V.Matrix4()),
  H = [];
 for (const [l, L] of LIMB.entries()) {
  const u = J[L[2]].clone().sub(J[L[0]]).normalize(),
   po = v3(0, 0, l < 2 ? 1 : -1);
  H.push(l < 2 ? v3().crossVectors(po, u).normalize() : v3().crossVectors(u, po).normalize());
 }
 const hs = K.hs * 0.01,
  ys = kind === 'watcher' ? 1.22 : 1,
  o = {hq: new V.Quaternion(), jy: -2.4 * hs * ys, jz: -0.4 * hs, jr: 0, jd: 0, pr: [0, 0], fx: [0, 0]};
 mid(a1, J[3], J[6]);
 a2.subVectors(J[2], a1);
 basis(m1, J[2], a2, XA);
 o.hq.setFromRotationMatrix(m1).invert();
 const hq0 = o.hq.clone();
 pose(B, J, H, o);
 return {C: C.map(c => Float64Array.from(c)), rad, inv: B.map(m => m.clone().invert()), H, hq0, len: LIMB.map(L => [D(L[0], L[1]), D(L[1], L[2])]), o};
}
const IM = [0.45, 0.45, 0.8, 0.8, 1, 1.2, 0.8, 1, 1.2, 0.6, 0.8, 1.1, 0.6, 0.8, 1.1, 1.3, 1.3];
// ---------------------------------------------------------------- how each kind moves
const MV = {
 lantern: {lean: 0.12, sw: 0.3, elb: 0.5, ab: 0.2, bob: 0.03, roll: 0.1, sway: 0.05, lift: 0.09, wid: 0.9, rate: [4.6, 2.6]},
 caller: {lean: -0.06, sw: 0.4, elb: 0.9, ab: 0.12, bob: 0.03, roll: 0.05, sway: 0.03, lift: 0.14, wid: 0.8, rate: [4.8, 2.6]},
 roofer: {lean: 0.3, sw: 0.7, elb: 0.7, ab: 0.3, bob: 0.05, roll: 0.06, sway: 0.02, lift: 0.22, wid: 1.1, rate: [4.6, 2.4]},
 hauler: {lean: 0.16, sw: 0.26, elb: 0.35, ab: 0.26, bob: 0.055, roll: 0.1, sway: 0.09, lift: 0.13, wid: 1.1, rate: [3, 1.9]},
 human: {lean: 0.03, sw: 0.55, elb: 0.32, ab: 0.1, bob: 0.028, roll: 0.03, sway: 0.02, lift: 0.15, wid: 0.9, rate: [5.4, 2.7]},
 runner: {lean: 0.08, sw: 0.85, elb: 0.75, ab: 0.16, bob: 0.04, roll: 0.08, sway: 0.02, lift: 0.27, wid: 0.7, rate: [5, 2.3]},
 crawler: {lean: 0.35, sw: 0.3, elb: 0.35, ab: 0.16, bob: 0.03, roll: 0.12, sway: 0.05, lift: 0.08, wid: 1, rate: [6.5, 4.5]},
 watcher: {lean: 0.02, sw: 0.05, elb: 0.05, ab: 0.05, bob: 0, roll: 0, sway: 0, lift: 0.07, wid: 0.7, rate: [3.6, 2]},
 brute: {lean: 0.12, sw: 0.36, elb: 0.42, ab: 0.3, bob: 0.05, roll: 0.12, sway: 0.075, lift: 0.13, wid: 1.12, rate: [3.8, 2.4]}
};
const asin_ = x => Math.asin(clamp(x, -1, 1)),
 fr = x => x - floor(x),
 pulse = (t, s) => {
  const n = vn(t, s);
  return max(0, n - 0.68) * 3.1 * (vn(t * 0.31 + 7, s + 3) > 0.5 ? 1 : -1);
 };
const gt = {s: 0, lift: 0, pit: 0};
function gait(ph, du) {
 const f = fr(ph / (PI * 2));
 if (f < du) {
  const k = f / du;
  gt.s = 0.5 - k;
  gt.lift = 0;
  gt.pit = k > 0.6 ? -(k - 0.6) * (k - 0.6) * 5 : k < 0.14 ? (0.14 - k) * 1.6 : 0;
 } else {
  const q = (f - du) / (1 - du),
   e = q * q * (3 - 2 * q);
  gt.s = -0.5 + e;
  gt.lift = sin(PI * q) * (1 - 0.35 * q);
  gt.pit = q < 0.55 ? -0.8 * (1 - (q / 0.55) * 0.75) : -0.2 + (q - 0.55) * 0.94;
 }
 return gt;
}
const l = Array.from({length: 17}, () => v3()),
 HL = [v3(), v3(), v3(), v3()],
 W = new V.Matrix4(),
 WI = new V.Matrix4(),
 t1 = v3(),
 t2 = v3(),
 t3 = v3(),
 t4 = v3(),
 t5 = v3(),
 t6 = v3(),
 wv = v3(),
 RS = v3();
// two bones: middle joint bends towards `po`; the end is pulled back when out of reach
function ik(A, M, E, L1, L2, po, hinge, leg) {
 t5.subVectors(E, A);
 let D = t5.length();
 if (D < 1e-4) {
  t5.set(0, -1, 0);
  D = 1e-4;
 }
 t5.multiplyScalar(1 / D);
 const mx = (L1 + L2) * 0.9985,
  mi = abs(L1 - L2) + 0.06 * (L1 + L2);
 if (D > mx || D < mi) {
  D = clamp(D, mi, mx);
  E.copy(A).addScaledVector(t5, D);
 }
 const a = (L1 * L1 - L2 * L2 + D * D) / (2 * D),
  h = sqrt(max(0, L1 * L1 - a * a));
 t6.copy(po).addScaledVector(t5, -po.dot(t5));
 if (t6.lengthSq() < 1e-5) t6.set(1, 0, 0).addScaledVector(t5, -t5.x);
 t6.normalize();
 M.copy(A).addScaledVector(t5, a).addScaledVector(t6, h);
 leg ? hinge.crossVectors(t5, t6) : hinge.crossVectors(t6, t5);
}
let CP = null,
 CT = null,
 CK = 0; // collider callback state (kept outside so ragStep allocates nothing)
function hitCol(w) {
 for (let i = 0; i < 17; i++) {
  const p = CP[i],
   r = CT.rig.rad[i];
  if (!w.tall && p.y > CT.gy[i] + (w.log ? 0.95 : 1.05)) continue;
  let nx, nz, q;
  if (w.box) {
   const cx = clamp(p.x, w.x0, w.x1),
    cz = clamp(p.z, w.z0, w.z1);
   nx = p.x - cx;
   nz = p.z - cz;
   const e = hypot(nx, nz);
   if (e >= r) continue;
   if (e < 1e-4) {
    const a = p.x - w.x0,
     b = w.x1 - p.x,
     c = p.z - w.z0,
     d = w.z1 - p.z,
     m = min(a, b, c, d);
    nx = m === a ? -1 : m === b ? 1 : 0;
    nz = nx ? 0 : m === c ? -1 : 1;
    q = m + r;
   } else {
    nx /= e;
    nz /= e;
    q = r - e;
   }
  } else {
   nx = p.x - w.x;
   nz = p.z - w.z;
   const R = w.r + r;
   if (abs(nx) > R || abs(nz) > R) continue;
   const e = hypot(nx, nz) || 1e-4;
   if (e >= R) continue;
   nx /= e;
   nz /= e;
   q = R - e;
  }
  q = min(q, 0.12);
  p.x += nx * q;
  p.z += nz * q;
  const O = CT.O,
   vn_ = (p.x - O[i * 3]) * nx + (p.z - O[i * 3 + 2]) * nz;
  if (vn_ > 0) {
   O[i * 3] += nx * vn_;
   O[i * 3 + 2] += nz * vn_;
  }
 }
}
// blending two whole poses joint by joint: trunk frames turn, limbs swing inside them, so nothing shrinks or snaps
const CHN = [
  [2, -1, 1],
  [4, 3, 1],
  [5, 4, 1],
  [7, 6, 1],
  [8, 7, 1],
  [10, 9, 0],
  [11, 10, 0],
  [13, 12, 0],
  [14, 13, 0],
  [15, 11, 0],
  [16, 14, 0]
 ],
 TOR = [1, 3, 6, 9, 12],
 mkPose = () => ({
  o: v3(),
  q: [new V.Quaternion(), new V.Quaternion()],
  t: TOR.map(() => v3()),
  d: CHN.map(() => v3()),
  n: new Float64Array(11),
  h: LIMB.map(() => v3())
 }),
 pT = mkPose();
function takePose(P, p, H) {
 mid(t1, p[3], p[6]);
 t2.subVectors(t1, p[0]);
 for (let i = 0; i < 2; i++) {
  t3.subVectors(i ? p[6] : p[12], i ? p[3] : p[9]);
  basis(m1, p[0], t2, t3);
  P.q[i].setFromRotationMatrix(m1);
 }
 P.o.copy(p[0]);
 for (let i = 0; i < 5; i++) P.t[i].subVectors(p[TOR[i]], p[0]).applyQuaternion(q1.copy(P.q[i < 3 ? 1 : 0]).invert());
 for (let i = 0; i < 11; i++) {
  const c = CHN[i],
   d = P.d[i].subVectors(p[c[0]], c[1] < 0 ? t1 : p[c[1]]).applyQuaternion(q1.copy(P.q[c[2]]).invert()),
   n = (P.n[i] = d.length() || 1e-4);
  d.multiplyScalar(1 / n);
 }
 for (let i = 0; i < 4; i++) P.h[i].copy(H[i]).applyQuaternion(q1.copy(P.q[i < 2 ? 1 : 0]).invert());
}
const vslerp = (o, a, b, k) => {
 const c = clamp(a.dot(b), -1, 1);
 if (c > 0.999) return o.lerpVectors(a, b, k).normalize();
 let an = Math.acos(c);
 if (c < -0.995) {
  t6.set(1, 0, 0).addScaledVector(a, -a.x).normalize();
  return o
   .copy(a)
   .multiplyScalar(cos(PI * k))
   .addScaledVector(t6, sin(PI * k));
 }
 const s = 1 / sin(an);
 return o
  .copy(a)
  .multiplyScalar(sin((1 - k) * an) * s)
  .addScaledVector(b, sin(k * an) * s);
};
function blendPose(A, B, k, p, H) {
 p[0].lerpVectors(A.o, B.o, k);
 q3.copy(A.q[0]).slerp(B.q[0], k);
 q4.copy(A.q[1]).slerp(B.q[1], k);
 for (let i = 0; i < 5; i++)
  p[TOR[i]]
   .lerpVectors(A.t[i], B.t[i], k)
   .applyQuaternion(i < 3 ? q4 : q3)
   .add(p[0]);
 mid(t1, p[3], p[6]);
 for (let i = 0; i < 11; i++) {
  const c = CHN[i];
  vslerp(t2, A.d[i], B.d[i], k)
   .multiplyScalar(lerp(A.n[i], B.n[i], k))
   .applyQuaternion(c[2] ? q4 : q3);
  p[c[0]].addVectors(c[1] < 0 ? t1 : p[c[1]], t2);
 }
 for (let i = 0; i < 4; i++) vslerp(H[i], A.h[i], B.h[i], k).applyQuaternion(i < 2 ? q4 : q3);
}
export function makeBody(kind = 'human', {tint = 0, gang = null, rank = 'normal', look = 0, hat = null, col = null} = {}) {
 const man = kind === 'raider',
  own_ = kind === 'human' && hat != null && hat !== tint ? 'human' + tint + '_' + hat : null;
 if (own_) KD[own_] ??= {...KD['human' + tint], hat};
 const key = own_ || (man ? 'raider' + ((tint | 0) % 4) : kind === 'human' ? 'human' + ((tint | 0) % 4) : kind === 'runner' && look ? kind + look : kind);
 if (man) kind = 'human';
 const S = buildKind(key),
  K = S.K,
  A = MV[kind],
  J = S.J,
  R = S.rig,
  jw = JW[kind],
  hum = kind === 'human',
  [UA, FA] = R.len[0],
  [TH, SHN] = R.len[2],
  LEG = TH + SHN,
  k0 = K.H / 1.78;
 const own = kind === 'lantern' || kind === 'caller' ? skinMat(-2) : matFor(man ? 'raider' : kind, col ?? (tint | 0) % 4);
 const mesh = new V.SkinnedMesh(man && OUTFIT[gang] ? gangGeo((tint | 0) % 4, gang, rank, 0) : S.g, own),
  bones = Array.from({length: NB}, () => {
   const b = new V.Bone();
   b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false;
   return b;
  });
 mesh.bindMode = V.DetachedBindMode;
 mesh.bind(new V.Skeleton(bones, R.inv), ID);
 mesh.frustumCulled = false;
 mesh.castShadow = mesh.receiveShadow = true;
 scene.add(mesh);
 const hatM = hum && !man ? hatMesh(hat ?? (tint | 0) % 4, K, (tint | 0) % 4) : null;
 if (hatM) mesh.add(hatM);
 const pack = hum && !man ? gearMesh((tint | 0) % 4, S.g) : null;
 if (pack) mesh.add(pack);
 const B = bones.map(b => b.matrixWorld),
  p = J.map(q => q.clone()),
  rel = J.map(() => v3()),
  H = R.H.map(h => h.clone()),
  HP = H.map(() => v3()),
  o = {hq: R.hq0.clone(), jy: R.o.jy, jz: R.o.jz, jr: 0, jd: 0, pr: [0, 0], fx: [0, 0], hk: [false, false], hY: [v3(), v3()], hZ: [v3(), v3()]};
 const hit = new Float64Array(6),
  gun = {p: v3(), q: new V.Quaternion(), on: false},
  gD = v3(),
  gU = v3(),
  gG = v3(),
  gL = v3(),
  gQ = new V.Quaternion(),
  aT = v3();
 let aY = 0,
  aP = 0;
 const O = new Float64Array(51),
  VL = new Float64Array(51),
  good = new Float64Array(51),
  pins = Array(17).fill(null),
  gy = new Float64Array(17),
  snap = mkPose(),
  sq = new V.Quaternion();
 let rise = 0,
  mode = 0,
  sleep = 0,
  lt = -1,
  lph = 0,
  lx = 0,
  lz = 0,
  perF = 1 / A.rate[1],
  perR = 0,
  fx = 0,
  fz = 0,
  fvx = 0,
  fvz = 0,
  jk = 0,
  seed = (S.used = (S.used || 0) + 1) * 3.7,
  jaw = 0,
  npin = 0;
 const st = {rig: R, O, gy};
 // ---- keeping limbs out of the body: squashed capsules for chest, belly, head, thighs, shins, the other forearm
 const CP_ = Array.from({length: 8}, () => ({a: v3(), u: v3(), s: v3(), L: 0, rs: 0, rf: 0, on: true})),
  pc = v3(),
  pd_ = v3(),
  pf = v3(),
  sw0 = v3(),
  sw1 = v3(),
  eb = v3(),
  sm = v3(),
  sax = v3(),
  TH_ = (K.leg[0] + K.leg[1]) * 0.5,
  swv = [0, 0];
 const set = (n, a, b, side, rs, rf) => {
  const c = CP_[n];
  c.on = true;
  c.a.copy(a);
  c.u.subVectors(b, a);
  c.L = c.u.length();
  if (c.L > 1e-4) {
   c.u.multiplyScalar(1 / c.L);
   c.s.copy(side).addScaledVector(c.u, -side.dot(c.u)).normalize();
  } else {
   c.L = 0;
   c.s.set(1, 0, 0);
   c.u.set(0, 1, 0);
  }
  c.rs = rs;
  c.rf = rf;
 };
 const form = Q => {
  sw0.subVectors(Q[6], Q[3]).normalize();
  sw1.subVectors(Q[12], Q[9]).normalize();
  pc.copy(Q[0]).lerp(Q[1], 0.6);
  pf.copy(Q[0]).lerp(Q[1], 1.15);
  set(0, pc, pf, sw0, K.rib[0], K.rib[2]);
  set(1, Q[0], pc, sw1, K.belly[0], K.belly[2]);
  set(2, Q[2], Q[2], sw0, 0.095 * K.hs, 0.1 * K.hs);
  set(3, Q[9], Q[10], sw1, TH_, TH_);
  set(4, Q[12], Q[13], sw1, TH_, TH_);
  set(5, Q[10], Q[11], sw1, K.leg[2], K.leg[2]);
  set(6, Q[13], Q[14], sw1, K.leg[2], K.leg[2]);
  CP_[7].on = false;
 };
 /** how deep a ball of radius r at P sits in capsule n; moves it out when `move` */
 const out1 = (n, P, r, move) => {
  const c = CP_[n];
  if (!c.on) return 0;
  pd_.subVectors(P, c.a);
  const along = pd_.dot(c.u),
   t = along < 0 ? 0 : along > c.L ? c.L : along,
   g = along - t;
  pd_.addScaledVector(c.u, -t);
  const sv = pd_.dot(c.s);
  pf.copy(pd_).addScaledVector(c.s, -sv).addScaledVector(c.u, -g);
  const A = c.rs + r,
   B = c.rf + r,
   e = hypot(sv / A, pf.length() / B, g / ((c.rs + c.rf) * 0.5 + r));
  if (e >= 1) return 0;
  const l = pd_.length();
  if (e < 0.08) {
   if (move) {
    pf.crossVectors(c.s, c.u);
    P.addScaledVector(pf, B);
   }
   return B;
  }
  const pen = min(B, l * (1 / e - 1));
  if (move) P.addScaledVector(pd_, pen / (l || 1));
  return pen;
 };
 const outAll = (P, r, move, skip = -1) => {
  let m = 0;
  for (let n = 0; n < 8; n++) if (n !== skip) m += out1(n, P, r, move);
  return m;
 };
 const AR = [K.arm[1] + 0.004, K.arm[2] + 0.004, K.arm[2] + 0.004, K.arm[3] + 0.004],
  AT = [0, 0.34, 0.68, 1];
 const armCost = (E, W_) => {
  let c = 0;
  for (let j = 0; j < 4; j++) {
   sm.copy(E).lerp(W_, AT[j]);
   c += outAll(sm, AR[j], false);
  }
  return c;
 };
 /** the elbow swings round the shoulder-wrist line until the arm is clear; bone lengths and the hand stay exactly */
 const swivel = (S0, E, W_, hinge, i) => {
  if (armCost(E, W_) < 0.004 && abs(swv[i]) < 0.05) {
   swv[i] = 0;
   return 0;
  }
  sax.subVectors(W_, S0).normalize();
  let best = 1e9,
   bt = 0;
  for (let k = -10; k <= 10; k++) {
   const th = k * 0.24;
   eb.subVectors(E, S0).applyAxisAngle(sax, th).add(S0);
   const c = armCost(eb, W_) + abs(th) * 0.004 + abs(th - swv[i]) * 0.006 + max(0, eb.y - S0.y) * 0.02;
   if (c < best) {
    best = c;
    bt = th;
   }
  }
  swv[i] = bt;
  E.sub(S0).applyAxisAngle(sax, bt).add(S0);
  hinge.applyAxisAngle(sax, bt);
  return best;
 };
 const armIK = (i, Sp, El, Wr, pole, hinge) => {
  for (let k = 0; k < 3; k++) outAll(Wr, AR[3], true);
  ik(Sp, El, Wr, UA, FA, pole, hinge, false);
  for (let k = 0; k < 3; k++) {
   if (swivel(Sp, El, Wr, hinge, i) < 0.03) break;
   sm.copy(El).lerp(Wr, 0.6);
   pc.copy(sm);
   outAll(sm, AR[2], true);
   sm.sub(pc);
   if (sm.lengthSq() < 1e-6) {
    sm.copy(Wr);
    outAll(sm, AR[3] + 0.05, true);
    sm.sub(Wr);
   }
   Wr.addScaledVector(sm, 1.3);
   ik(Sp, El, Wr, UA, FA, pole, hinge, false);
  }
 };
 // ragdoll: cheap limb-against-body and limb-against-limb
 const selfRag = () => {
  form(p);
  for (let i = 0; i < 2; i++) {
   const E = p[4 + i * 3],
    W_ = p[5 + i * 3],
    r = K.arm[1];
   outAll(E, r, true);
   outAll(W_, K.arm[3], true);
   for (const t of [0.34, 0.68]) {
    sm.copy(E).lerp(W_, t);
    pc.copy(sm);
    outAll(sm, K.arm[2], true);
    sm.sub(pc);
    E.addScaledVector(sm, 1 - t * 0.6);
    W_.addScaledVector(sm, 0.4 + t * 0.6);
   }
   set(7, E, W_, sw0, K.arm[2], K.arm[2]);
  }
  for (let i = 0; i < 2; i++) {
   const k = p[10 + i * 3],
    an = p[11 + i * 3],
    o_ = i ? 3 : 4,
    o2 = i ? 5 : 6;
   out1(o_, k, K.leg[1], true);
   out1(o2, k, K.leg[1], true);
   out1(o_, an, K.leg[3], true);
   out1(o2, an, K.leg[3], true);
   for (const c of [o_, o2])
    for (const t of [0.33, 0.66]) {
     sm.copy(k).lerp(an, t);
     pc.copy(sm);
     out1(c, sm, K.leg[2], true);
     sm.sub(pc);
     k.addScaledVector(sm, 1.3 - t);
     an.addScaledVector(sm, 0.3 + t);
    }
   sm.copy(p[9 + i * 3]).lerp(k, 0.6);
   pc.copy(sm);
   out1(o_, sm, K.leg[1], true);
   sm.sub(pc);
   k.addScaledVector(sm, 1.2);
   const n = 9 + i * 3;
   set(3 + i, p[n], p[n + 1], sw1, TH_, TH_);
   set(5 + i, p[n + 1], p[n + 2], sw1, K.leg[2], K.leg[2]);
  }
 };
 // hold bone lengths and joint limits
 const solve = n => {
  const C = R.C;
  for (let it = 0; it < n; it++)
   for (let c = 0; c < C.length; c++) {
    const e = C[c],
     i = e[0],
     j = e[1],
     a = p[i],
     b = p[j],
     dx = b.x - a.x,
     dy = b.y - a.y,
     dz = b.z - a.z,
     d = sqrt(dx * dx + dy * dy + dz * dz) || 1e-5,
     t = d < e[2] ? e[2] : d > e[3] ? e[3] : d;
    if (t === d) continue;
    const wi = pins[i] ? 0.02 : IM[i],
     wj = pins[j] ? 0.02 : IM[j],
     q = (((d - t) / d) * e[4]) / (wi + wj);
    a.x += dx * q * wi;
    a.y += dy * q * wi;
    a.z += dz * q * wi;
    b.x -= dx * q * wj;
    b.y -= dy * q * wj;
    b.z -= dz * q * wj;
   }
 };
 // knees only bend one way
 const knees = () => {
  for (let s = 0; s < 2; s++) {
   const a = p[9 + s * 3],
    k = p[10 + s * 3],
    c = p[11 + s * 3];
   t1.subVectors(p[12], p[9]);
   mid(t2, p[3], p[6]).sub(p[0]);
   t3.crossVectors(t2, t1).normalize();
   /* forward */ const e = (k.x - (a.x + c.x) * 0.5) * t3.x + (k.y - (a.y + c.y) * 0.5) * t3.y + (k.z - (a.z + c.z) * 0.5) * t3.z;
   t4.subVectors(a, k);
   const straight = abs(t4.dot(t3)) / (t4.length() || 1);
   if (e < 0.012 && straight < 0.8) {
    const q = min(0.06, 0.012 - e) * 0.4;
    k.addScaledVector(t3, q);
    a.addScaledVector(t3, -q * 0.4);
    c.addScaledVector(t3, -q * 0.6);
   }
  }
 };
 const hingeStore = () => {
  for (let i = 0; i < 4; i++) {
   m1.copy(B[i < 2 ? 1 : 0]).transpose();
   const e = m1.elements,
    h = H[i];
   HP[i].set(e[0] * h.x + e[4] * h.y + e[8] * h.z, e[1] * h.x + e[5] * h.y + e[9] * h.z, e[2] * h.x + e[6] * h.y + e[10] * h.z);
  }
 };
 const hingeFree = () => {
  // follow the parent bone, then drift to the real bending plane when the joint is bent
  mid(t1, p[3], p[6]);
  t2.subVectors(t1, p[0]);
  for (let i = 0; i < 4; i++) {
   t3.subVectors(i < 2 ? p[6] : p[12], i < 2 ? p[3] : p[9]);
   basis(m1, p[0], t2, t3);
   const e = m1.elements,
    q = HP[i],
    h = H[i],
    L = LIMB[i];
   h.set(e[0] * q.x + e[4] * q.y + e[8] * q.z, e[1] * q.x + e[5] * q.y + e[9] * q.z, e[2] * q.x + e[6] * q.y + e[10] * q.z);
   t4.subVectors(p[L[1]], p[L[0]]);
   t5.subVectors(p[L[2]], p[L[1]]);
   const n = t4.length() * t5.length() || 1;
   t6.crossVectors(t4, t5).multiplyScalar(1 / n);
   if (i > 1) t6.negate();
   const s = t6.length();
   if (s > 0.12) {
    if (t6.dot(h) < 0) t6.negate();
    h.lerp(t6.multiplyScalar(1 / s), clamp((s - 0.12) * 0.6, 0, 0.3));
   }
   h.normalize();
  }
 };
 const flush = () => {
  if (mode === 1) hingeFree();
  for (let i = 0; i < 17; i++) rel[i].subVectors(p[i], p[0]);
  o.jr = lerp(-jw[0], jw[1], jaw);
  o.jd = jaw * jw[2] * 0.01;
  pose(B, rel, H, o);
  mesh.position.copy(p[0]);
  if (hatM) {
   hatM.matrix.multiplyMatrices(B[HEA], R.inv[HEA]);
   hatM.matrixWorldNeedsUpdate = true;
  }
  if (pack) {
   pack.matrix.multiplyMatrices(B[CHE], R.inv[CHE]);
   pack.matrixWorldNeedsUpdate = true;
  }
  hingeStore();
 };
 const world = mat => {
  for (let i = 0; i < 2; i++)
   if (o.hk[i]) {
    o.hY[i].transformDirection(W);
    o.hZ[i].transformDirection(W);
   }
  if (gun.on) {
   gun.p.copy(gG).applyMatrix4(W);
   gun.q.setFromRotationMatrix(W).multiply(gQ);
  }
  for (let i = 0; i < 17; i++) p[i].copy(l[i]).applyMatrix4(W);
  for (let i = 0; i < 4; i++) H[i].copy(HL[i]).transformDirection(W);
 };
 function anim(a) {
  const now = G.t;
  let dt = a.d ?? clamp(now - lt, 0, 0.05);
  if (lt < 0) dt = 0;
  lt = now;
  const t = now + seed,
   spd = abs(a.spd || 0),
   yaw = a.yaw || 0,
   cr = a.crouch || 0,
   crawl = a.crawl ?? false,
   sit = !!a.sit,
   reach = a.reach || 0,
   mt = a.mat || null,
   fly = !!a.fly;
  let ph = a.ph || 0;
  /* wrong gaits: a lurch, a stutter */ if (kind === 'runner') ph += 0.45 * sin(ph);
  else if (kind === 'crawler') ph -= 0.27 * sin(ph * 3);
  else if (HULK(kind)) ph += 0.55 * sin(ph);
  else if (kind === 'lantern') ph += 0.35 * sin(ph * 2);
  const s = sin(yaw),
   c = cos(yaw),
   amp = smooth(0.05, 0.8, spd);
  // measured travel per radian of phase, so the planted foot really stands still
  const dp = wrap(ph - lph),
   dx = a.x - lx,
   dz = a.z - lz,
   mv = hypot(dx, dz);
  if (abs(dp) > 0.004 && mv > 1e-4 && mv < 1 && abs(dp) < 1.6) {
   const kf = min(1, abs(dp) * 1.6),
    lim = 0.75;
   perF = lerp(perF, clamp((-dx * s - dz * c) / dp, -lim, lim), kf);
   perR = lerp(perR, clamp((dx * c - dz * s) / dp, -lim, lim), kf);
  }
  lph = ph;
  lx = a.x;
  lz = a.z;
  // flinch spring
  if (dt > 0)
   for (let q = dt; q > 0; q -= 0.012) {
    const h = min(q, 0.012);
    fvx += (-150 * fx - 11 * fvx) * h;
    fvz += (-150 * fz - 11 * fvz) * h;
    fx += fvx * h;
    fz += fvz * h;
    jk *= 1 - 3.2 * h;
   }
  const flR = fx * c - fz * s,
   flF = -fx * s - fz * c;
  eu.set(0, yaw, 0);
  W.makeRotationFromEuler(eu);
  W.setPosition(a.x, a.y, a.z);
  if (mt) W.premultiply(mt);
  const run = smooth(1.8, 4.6, spd),
   breath = hum ? sin(t * 1.7) : kind === 'watcher' || (spd < 0.1 && kind === 'runner') ? 0 : sin(t * 2.6),
   L0 = J[0].y,
   jj = jk * 0.12;
  let px = 0,
   py = L0,
   pz = 0,
   lean = (a.lean || 0) + (sit ? 0 : A.lean * (crawl ? 0 : 1)),
   tw = a.twist || 0,
   rollP = 0,
   rollC = 0,
   yawP = 0,
   yawC = 0,
   shL = 0,
   shR = 0,
   hy = a.headYaw || 0,
   hp = a.headPitch || 0,
   hr = a.headRoll || 0;
  const pr = o.pr,
   fxx = o.fx;
  // nervous system of each kind
  if (kind === 'runner') {
   const j1 = pulse(t * 5, seed),
    j2 = pulse(t * 7 + 3, seed + 9);
   hr += j1 * 0.7 + snapTo(t * 1.3, seed) * 1.1;
   hy += snapTo(t * 0.9, seed + 2) * 0.8;
   hy += j2 * 0.55;
   tw += j1 * 0.16;
   shL += j2 * 0.03;
   shR += 0.02 + 0.02 * sin(ph * 2);
   hp += -0.05 + 0.1 * sin(ph * 2) * amp;
  } else if (kind === 'crawler') {
   const j = pulse(t * 6, seed);
   hr += 0.18 + j * 0.8;
   hy += pulse(t * 4, seed + 4) * 0.5;
  } else if (kind === 'lantern') {
   hr += 0.35 + 0.2 * sin(t * 0.9) + pulse(t * 3, seed) * 0.9;
   hp += 0.12;
   tw += pulse(t * 4, seed + 3) * 0.2;
  } else if (kind === 'caller') {
   hy += snapTo(t * 0.7, seed) * 1.6;
   hr += snapTo(t * 0.45, seed + 4) * 0.5;
   hp -= 0.12;
  } else if (kind === 'roofer') {
   hy += snapTo(t * 1.4, seed) * 1.1;
   hr += snapTo(t, seed + 6) * 0.7;
  } else if (HULK(kind)) {
   hr += snapTo(t * 0.8, seed) * 0.45;
   hp -= 0.06;
  } else if (kind === 'watcher') {
   /* stands far too still, the head creeping over, then back in one frame */ const u = (t * 0.11 + seed) % 1;
   hr += u < 0.86 ? u * u * 1.25 : 0;
   hy += u > 0.86 && u < 0.9 ? 0.5 : 0;
  }
  hr += jj * sin(t * 47);
  tw += jj * sin(t * 39);
  o.hk[0] = o.hk[1] = false;
  gun.on = false;
  if (dt > 0) for (let i = 0; i < 6; i++) hit[i] = max(0, hit[i] - dt * (i > 3 ? 1.5 : 2.2));
  const kn = a.kneel || 0,
   upk = a.up || 0;
  if (a.aim && !crawl) {
   WI.copy(W).invert();
   aT.copy(a.aim).applyMatrix4(WI);
   aY = atan2(-aT.x, -aT.z);
   aP = atan2(aT.y - (sit ? 0.62 : J[3].y - cr * 0.3 - kn * 0.42), hypot(aT.x, aT.z));
   aP = clamp(aP, -1.1, 1.1);
   const long = a.long !== false,
    low = a.low || 0;
   tw += clamp(aY - (long ? 0.5 : 0.12) * (1 - low * 0.4), -1.5, 1.35);
   lean += -aP * 0.32 + (long ? 0.07 : 0.03) * (1 - low);
   hy = clamp(aY - tw * 0.0, -1.4, 1.4);
   hp = aP * (1 - low * 0.5) - low * 0.05;
   hr += long ? -0.16 * (1 - low) : 0;
   lean -= (a.rec || 0) * 0.05;
  }
  if (hit[3] > 0) {
   hp += hit[3] * 0.7;
   hr += hit[3] * 0.4;
  }
  if (hit[2] > 0) lean += hit[2] * 0.45;
  if (hit[0] > 0 || hit[1] > 0) {
   tw += (hit[1] - hit[0]) * 0.35;
   shL -= hit[0] * 0.03;
   shR -= hit[1] * 0.03;
  }
  const legH = max(hit[4], hit[5]);
  if (a.quad) {
   quadPose(a, ph, amp, mt, t, hy, hp, hr, flF, flR, dt);
   return;
  }
  if (crawl) {
   crawlPose(a, ph, amp, cr, reach, mt, t, hy, hp, hr, lean, flF, flR, breath, dt);
   return;
  }
  if (sit) {
   py = 0;
   l[0].set(0, 0, 0);
   lean += -0.1;
   rollP = 0;
  } else {
   const SM = LEG * 0.95,
    dut = clamp(min(lerp(kind === 'watcher' ? 0.66 : 0.62, HULK(kind) ? 0.5 : 0.37, run), SM / (hypot(perF, perR) * PI * 2 + 1e-6)), 0.2, 0.7);
   let Sf = perF * dut * PI * 2,
    Sr = perR * dut * PI * 2;
   const sl = hypot(Sf, Sr);
   if (sl > SM) {
    Sf *= SM / sl;
    Sr *= SM / sl;
   }
   Sf *= amp;
   Sr *= amp;
   const S2 = hypot(Sf, Sr);
   py = L0 - 0.012 * k0 - (LEG - sqrt(max(0.1, LEG * LEG - S2 * S2 * 0.13))) * 0.9;
   py -= cr * LEG * 0.42;
   pz = cr * 0.1 - min(0.1, lean * 0.12);
   if (kn > 0) py = lerp(py, LEG * 0.545, kn);
   if (legH > 0) {
    py -= 0.13 * legH * sin(min(1, legH * 1.4) * PI * 0.5);
    rollP += (hit[5] - hit[4]) * 0.16;
   }
   py += A.bob * k0 * amp * cos(ph * 2 - (run > 0.5 ? 1.2 : 0.4)) * (0.4 + 0.6 * run + 0.3 * HULK(kind));
   px = A.sway * amp * sin(ph - 0.5) * -1;
   rollP = A.roll * amp * sin(ph) * 0.6;
   yawP = -0.16 * amp * cos(ph) * (kind === 'watcher' ? 0.3 : 1);
   rollC = -A.roll * amp * sin(ph);
   yawC = 0.2 * amp * cos(ph) * (kind === 'watcher' ? 0 : 1);
   if (!hum && kind !== 'watcher') {
    px += 0.012 * sin(t * 0.8);
    rollC += 0.03 * sin(t * 0.6);
   }
   if (HULK(kind)) {
    shL += 0.05 * amp * sin(ph);
    shR -= 0.05 * amp * sin(ph);
   }
   // ground under each foot first, so the hips can sink on a slope
   let g0 = 0,
    g1 = 0;
   for (let i = 0; i < 2; i++) {
    const sd = i ? 1 : -1,
     g = gait(ph + (i ? PI : 0), dut),
     A0 = 11 + i * 3,
     T = l[15 + i],
     E = l[A0],
     rx = J[A0].x * A.wid * lerp(1, 0.75, run * amp) + (cr * 0.05 + (hum ? 0 : 0.012)) * sd,
     rz = J[A0].z,
     ft = J[15 + i],
     k = amp,
     lf = g.lift * A.lift * k0 * k * (0.55 + 0.45 * run),
     pit = g.pit * k * (kind === 'watcher' ? 0.35 : HULK(kind) ? 0.6 : 1),
     fl = rz - ft.z,
     out = ft.x - J[A0].x,
     h = J[A0].y,
     th = ft.y,
     aimF = a.aim && !mt ? (1 - k) * (1 - kn) : 0,
     x = rx + Sr * g.s + (kn > 0 ? sd * 0.05 * kn : 0) + aimF * sd * 0.03,
     z = rz - Sf * g.s + (i ? 0.03 : -0.03) * (1 - k) * (hum ? 1 : 1.8) + (kn > 0 ? (i ? 0.36 : -0.27) * kn : 0) + aimF * (i ? 0.17 : -0.13);
    let gr = 0;
    if (!mt && !fly) {
     wv.set(x, 0, z - fl * 0.5).applyMatrix4(W);
     gr = clamp(ground(wv.x, wv.z) - a.y, -0.42, 0.42);
    }
    i ? (g1 = gr) : (g0 = gr);
    const pp = atan2(h - th, fl),
     fr_ = hypot(fl, h - th);
    if (pit < 0) {
     const w_ = pp - pit * 1.05;
     T.set(x + out, th + lf + gr, z - fl);
     E.set(x, T.y + sin(w_) * fr_, T.z + cos(w_) * fr_);
    } else {
     const w_ = pp - pit * 0.8;
     E.set(x, h + lf + gr, z);
     T.set(x + out, E.y - sin(w_) * fr_, E.z - cos(w_) * fr_);
    }
    if (kn > 0 && i) {
     E.y += 0.055 * kn;
     T.y = th + gr + 0.0;
     T.z = E.z - fl * 0.72;
    }
    if (fly) {
     E.y += 0.12 + (i ? 0.16 : 0);
     T.y += 0.05 + (i ? 0.2 : 0);
     E.z += 0.1 * (i ? -1 : 1);
     T.z += 0.1 * (i ? -1 : 1);
    }
   }
   py += min(g0, g1) * 0.85 + max(g0, g1) * 0.05;
   l[0].set(px, py, pz);
   const mn = K.leg[2] + 0.014;
   for (let i = 0; i < 2; i++) {
    const sd = i ? 1 : -1,
     gap = (l[11 + i * 3].x - px) * sd;
    if (gap < mn) {
     l[11 + i * 3].x += (mn - gap) * sd;
     l[15 + i].x += (mn - gap) * sd;
    }
   }
  }
  // trunk
  const leanP = lean * 0.4 + cr * 0.25,
   leanC = lean + cr * 0.55 + flF * 0.55 * -1 + (hum ? 0.0 : 0.03 * breath * 0.4);
  q1.setFromEuler(eu.set(-leanP, yawP + tw * 0.3, rollP));
  q2.setFromEuler(eu.set(-leanC, yawP * 0.3 + yawC + tw, rollC - flR * 0.55));
  for (const i of [0, 9, 12]) {
   if (i) l[i].subVectors(J[i], J[0]).applyQuaternion(q1).add(l[0]);
  }
  for (let n = 0; n < 3; n++) {
   const i = n ? n * 3 : 1;
   l[i].subVectors(J[i], J[0]);
   if (n) {
    l[i].y += (n === 1 ? shL : shR) + breath * 0.004 * k0;
    l[i].z -= reach * 0.035 * k0;
   }
   l[i].applyQuaternion(q2).add(l[0]);
  }
  headTo(q2, hy + tw * 0.3 + yawP * 0.2, hp + flF * -0.5, hr + flR * -0.6);
  // legs
  for (let i = 0; i < 2; i++) {
   const hIx = 9 + i * 3,
    sd = i ? 1 : -1;
   if (sit) {
    const F = a.feet;
    t1.set(J[11 + i * 3].x * 1.05, F ? F[0] : -0.36 * k0, F ? F[1] * k0 : -0.55 * k0);
    if (a.pedal && i) t1.set(0.11, F ? F[0] + 0.03 : -0.33 * k0, F ? F[1] * k0 - 0.05 : -0.66 * k0);
    l[11 + i * 3].copy(t1);
    t3.set(sd * 0.12, 0.9, -0.6);
   } else t3.set(sd * (0.12 + (HULK(kind) ? 0.12 : 0)), 0.02, -1);
   ik(l[hIx], l[hIx + 1], l[hIx + 2], TH, SHN, t3, HL[2 + i], true);
   if (sit) {
    l[15 + i]
     .subVectors(J[15 + i], J[11 + i * 3])
     .applyAxisAngle(XA, 0.28)
     .add(l[11 + i * 3]);
   } else {
    t1.subVectors(J[15 + i], J[11 + i * 3]);
    /* keep the foot's length if the leg was pulled short */ const T = l[15 + i],
     E = l[11 + i * 3],
     n = t1.length();
    t2.subVectors(T, E);
    const q = t2.length() || 1;
    T.copy(E).addScaledVector(t2, n / q);
   }
  }
  form(l);
  if (a.aim) holdGun(a, mt);
  else gun.on = false;
  arms(a, ph, amp, run, reach, mt, t, sit, cr, flF);
  if (gun.on) {
   /* the gun sits where the right hand really got to */ const w = l[8];
   gG
    .copy(w)
    .addScaledVector(o.hY[1], -0.082)
    .addScaledVector(gL.set(1, 0, 0).applyQuaternion(gQ), -0.014);
  }
  finish(a, dt);
 }
 const headTo = (qc, yw, pt, rl) => {
  q3.setFromEuler(eu.set(clamp(pt, -1.2, 1.2), clamp(yw, -1.5, 1.5), rl));
  q4.copy(qc).slerp(q3, 0.5);
  mid(t1, J[3], J[6]).sub(J[0]);
  t2.copy(t1).applyQuaternion(qc).add(l[0]);
  t3.copy(J[2]).sub(J[0]).sub(t1).applyQuaternion(q4);
  l[2].copy(t2).add(t3);
  // store the head turn relative to the neck, the ragdoll carries it on
  mid(t2, l[3], l[6]);
  t3.subVectors(l[2], t2);
  t4.subVectors(l[6], l[3]);
  basis(m1, l[2], t3, t4);
  o.hq.setFromRotationMatrix(m1).invert().multiply(q3);
 };
 // where the gun goes: stock in the right shoulder, or both arms out for a pistol; `low` = ready but not on target
 function holdGun(a, mt) {
  const long = a.long !== false,
   low = a.low || 0,
   rec = a.rec || 0,
   rl = a.reload ?? -1,
   rk = rl >= 0 ? smooth(0, 0.16, rl) * (1 - smooth(0.84, 1, rl)) : 0,
   Sp = l[6],
   e = l[2],
   h2 = a.hand2;
  gun.on = true;
  t1.set(aT.x - e.x, aT.y - e.y + 0.08, aT.z - e.z);
  let y = atan2(-t1.x, -t1.z),
   p_ = atan2(t1.y, hypot(t1.x, t1.z));
  p_ = lerp(p_, p_ * 0.3 - (long ? 0.62 : 0.8), low) + rec * (long ? 0.07 : 0.2) + rk * (long ? 0.28 : 0.45);
  y += low * (long ? 0.55 : 0.1) + rk * 0.35;
  gQ.setFromEuler(eu.set(p_, y, long ? -0.06 * low - rk * 0.35 : -rk * 0.5));
  gD.set(0, 0, -1).applyQuaternion(gQ);
  gU.set(0, 1, 0).applyQuaternion(gQ);
  if (long) {
   gG.set(lerp(Sp.x, e.x, 0.42), e.y - 0.13, lerp(Sp.z, e.z, 0.35)).addScaledVector(gD, 0.2);
   t2.copy(Sp).lerp(l[3], 0.22);
   t2.y -= 0.24;
   t2.addScaledVector(t3.set(-sin(aY) * 0.23, 0, -cos(aY) * 0.23), 1);
   gG.lerp(t2, max(low, rk * 0.75));
  } else {
   gG.set(lerp(Sp.x, e.x, 0.75), e.y - 0.1, lerp(Sp.z, e.z, 0.75)).addScaledVector(gD, 0.47);
   t2.copy(Sp).lerp(l[3], 0.35);
   t2.y -= 0.28;
   t2.addScaledVector(t3.set(-sin(aY) * 0.3, 0, -cos(aY) * 0.3), 1);
   gG.lerp(t2, max(low, rk * 0.55));
  }
  gG.addScaledVector(gD, -rec * (long ? 0.045 : 0.05) - (a.pull || 0));
  t1.copy(gG).addScaledVector(gD, -0.082);
  t2.copy(t1);
  for (let k = 0; k < 3; k++) outAll(t1, AR[3], true);
  gG.add(t1.sub(t2));
  if (hit[1] > 0) gG.y -= 0.12 * hit[1];
  o.hk[1] = true;
  o.hY[1].copy(gD).multiplyScalar(-1);
  o.hZ[1].copy(gU).multiplyScalar(-1);
  const one = a.one || (h2 === null && long) || hit[0] > 0.35;
  gL.copy(gG);
  if (!one) {
   if (h2) gL.add(t4.copy(h2).applyQuaternion(gQ));
   else
    gL
     .addScaledVector(gU, -0.022)
     .addScaledVector(gD, 0.012)
     .add(t4.set(-0.022, 0, 0).applyQuaternion(gQ));
  }
  if (rk > 0) {
   const go = smooth(0.14, 0.4, rl) * (1 - smooth(0.52, 0.74, rl));
   t5.copy(l[0]).lerp(l[1], 0.2);
   t5.x -= 0.13;
   t5.z -= 0.2;
   gL.lerp(t5, go);
  }
  gun.two = !one;
 }
 function arms(a, ph, amp, run, reach, mt, t, sit, cr, flF) {
  for (let i = 0; i < 2; i++) {
   const sd = i ? 1 : -1,
    si = 3 + i * 3,
    Sp = l[si],
    E = l[si + 2],
    pf = ph + (i ? PI : 0);
   let th = -A.sw * amp * cos(pf) * (0.45 + 0.55 * run) + 0.06,
    be = A.elb * (0.45 + 0.9 * amp * run) + (1 - cos(pf)) * 0.12 * amp * run,
    ab = A.ab,
    rch = reach,
    pv = 0.35,
    fl = 0.18;
   if (kind === 'runner') {
    if (i) {
     th *= 0.45;
     be = 0.35 + 0.25 * amp;
     ab = 0.12 + 0.05 * sin(ph * 2);
     fl = 0.7;
    } else {
     th = th * 1.15 + 0.35 * run;
     be += 0.35 * run + 0.25 * pulse(t * 4, seed + 2);
     ab = 0.3 + 0.12 * sin(ph);
    }
    pv = 0.7;
   } else if (kind === 'lantern') {
    th = 0.35 + 0.1 * sin(pf);
    be = 0.9 + 0.2 * sin(t * 1.3 + i * 2);
    ab = 0.2;
    pv = 0.9;
    fl = 0.6;
   } else if (kind === 'caller') {
    th = 0.5 + 0.1 * sin(pf) * amp;
    be = 1.9;
    ab = 0.1;
    pv = 0.9;
    fl = 0.5;
   } else if (HULK(kind)) {
    th += 0.18;
    pv = 0.9;
    ab += 0.04 * sin(pf) * amp;
   } else if (kind === 'watcher') {
    th = 0.05;
    pv = 0.15;
    fl = 0.1;
   } else if (hum) be += 0.12 + cr * 0.6;
   if (sit) {
    th = 0.5;
    be = 1;
    ab = 0.08;
   }
   t1.set(sd * sin(ab) * UA, -cos(ab) * cos(th) * UA, -cos(ab) * sin(th) * UA);
   t2.set(sd * sin(ab * 0.6) * FA, -cos(ab * 0.6) * cos(th + be) * FA, -cos(ab * 0.6) * sin(th + be) * FA);
   E.copy(Sp).add(t1).add(t2);
   t3.set(sd * 0.4, -0.15, 1);
   if (rch > 0) {
    const q = kind === 'brute' ? 0.72 : 0.9;
    RS.set(
     sd * (kind === 'brute' ? 0.3 : 0.13) + 0.03 * sin(t * 9 + i * 2) * (hum ? 0.2 : 1),
     Sp.y + (kind === 'brute' ? 0.12 : -0.02) + (i ? 0.05 : -0.06) * (hum ? 0 : 1) + 0.025 * sin(t * 13 + i),
     Sp.z - (UA + FA) * q
    );
    if (kind === 'brute') RS.y += 0.35 * smooth(0.6, 1, rch);
    E.lerp(RS, rch);
    t3.lerp(t4.set(sd * 0.75, -0.7, 0.25), rch);
    pv = lerp(pv, 1.2, rch);
    fl = lerp(fl, -0.55, rch);
   }
   const T = i ? a.handR : a.handL;
   if (sit && a.knees && !T) {
    E.copy(l[9 + i * 3]).lerp(l[10 + i * 3], 0.74);
    E.y += K.leg[1] + 0.035;
    t3.set(sd * 0.8, -0.3, 0.5);
   }
   if (T) {
    t4.copy(T);
    if (!mt) t4.applyMatrix4(WI.copy(W).invert());
    else t4.applyMatrix4(WI.copy(W).premultiply(m2.copy(mt).invert()).invert());
    t2.subVectors(t4, Sp);
    const n = t2.length() || 1;
    E.copy(t4).addScaledVector(t2, (-0.075 * K.hand[0]) / n);
    t3.set(sd * 0.55, -0.85, 0.3);
    pv = hum ? 0.35 : 1;
    fl = hum ? 0 : -0.25;
   }
   if (gun.on && (i || gun.two)) {
    if (i) {
     E.copy(gG)
      .addScaledVector(gD, -0.082)
      .addScaledVector(t4.set(1, 0, 0).applyQuaternion(gQ), 0.014);
     t3.set(a.long === false ? 0.45 : 0.75, -0.7, 0.35);
    } else {
     const lg = a.long !== false && a.hand2;
     t4.set(-0.45, -1, 0.1);
     if (lg) {
      /* palm under the fore-end */ t2.subVectors(gL, Sp);
      t2.addScaledVector(gD, -t2.dot(gD)).normalize().addScaledVector(gU, 0.9).normalize();
      E.copy(gL).addScaledVector(t2, -0.075);
      o.hY[0].copy(t2).multiplyScalar(-1);
      o.hZ[0].copy(gD).multiplyScalar(-1);
     } else {
      E.copy(gL).addScaledVector(gD, -0.08);
      t4.set(-0.5, -0.8, 0.35);
      o.hY[0].copy(gD).multiplyScalar(-1);
      o.hZ[0].copy(gU).multiplyScalar(-1);
     }
     const rl = a.reload ?? -1;
     o.hk[0] = !(rl > 0.16 && rl < 0.72);
     t3.copy(t4);
    }
    fl = 0.1;
    pv = 0.6;
    armIK(i, Sp, l[si + 1], E, t3, HL[i]);
    set(7, l[si + 1], E, sw0, K.arm[2], K.arm[2]);
    o.pr[i] = pv;
    o.fx[i] = fl;
    continue;
   }
   if (a.up > 0) {
    const u = smooth(0, 1, a.up);
    t4.set(sd * 0.33, l[2].y + 0.1 + 0.02 * sin(t * 1.7 + i), l[2].z - 0.1);
    E.lerp(t4, u);
    t3.lerp(t4.set(sd * 1, -0.35, 0.25), u);
    pv = lerp(pv, -0.35, u);
    fl = lerp(fl, -0.35, u);
   }
   if (hit[i] > 0) {
    t4.copy(l[1]);
    t4.x += sd * 0.12;
    t4.y -= 0.12;
    t4.z -= 0.2;
    E.lerp(t4, min(1, hit[i] * 1.2));
   }
   E.z += flF * 0.12;
   E.y += abs(flF) * 0.1;
   armIK(i, Sp, l[si + 1], E, t3, HL[i]);
   set(7, l[si + 1], E, sw0, K.arm[2], K.arm[2]);
   o.pr[i] = clamp(pv, -0.4, 1.25);
   o.fx[i] = fl;
  }
 }
 function crawlPose(a, ph, amp, cr, reach, mt, t, hy, hp, hr, lean, flF, flR, breath, dt) {
  let formed = false; // on the hands, legs trailing; crawlers climb high on the elbows, a wounded person stays flat
  const cw = !hum,
   arm = UA + FA,
   cH = (cw ? 0.44 : 0.3) * k0,
   du = clamp((arm * 0.95) / (abs(perF) * PI * 2 + 1e-6), 0.2, 0.6);
  let Sf = clamp(perF * du * PI * 2, -arm * 1.05, arm * 1.05) * amp;
  const gAt = (x, z) => {
   if (mt) return 0;
   wv.set(x, 0, z).applyMatrix4(W);
   return clamp(ground(wv.x, wv.z) - a.y, -0.6, 0.6);
  };
  const surge = sin(ph * 2) * 0.04 * amp,
   sw = sin(ph) * amp,
   tl = J[3].y - J[0].y,
   pH = (cw ? 0.2 : 0.17) * k0 + 0.02 * sin(ph * 2 + 1) * amp,
   zc = -tl * 0.42,
   gp = gAt(0, tl * 0.5),
   gc = gAt(0, zc);
  l[0].set(-sw * 0.05, pH + gp, tl * 0.55 + surge);
  const dy = cH + gc + 0.05 * amp * abs(sw) - l[0].y,
   pit = PI / 2 - atan2(dy, tl);
  q1.setFromEuler(eu.set(-(pit * 0.94 + 0.06), sw * 0.16, sw * 0.12 + (cw ? 0.12 : 0)));
  q2.setFromEuler(eu.set(-pit, -sw * 0.2 + flR * 0.3, -sw * (cw ? 0.26 : 0.14)));
  for (const i of [9, 12]) l[i].subVectors(J[i], J[0]).applyQuaternion(q1).add(l[0]);
  for (let n = 0; n < 3; n++) {
   const i = n ? n * 3 : 1;
   l[i].subVectors(J[i], J[0]);
   if (n) {
    l[i].y += cw ? 0.05 : 0.02;
    l[i].z += 0.04;
   }
   l[i].applyQuaternion(q2).add(l[0]);
  }
  headTo(q2, hy - sw * 0.12, hp + (cw ? 0.12 : 0.05) + 0.06 * sin(ph * 2) * amp + flF * 0.4, hr);
  l[2].y = max(l[2].y, gc + 0.17 * k0);
  for (let i = 0; i < 2; i++) {
   const sd = i ? 1 : -1,
    si = 3 + i * 3,
    Sp = l[si],
    E = l[si + 2],
    g = gait(ph + (i ? PI : 0) + (cw && i ? 0.35 : 0), du),
    x = sd * (cw ? 0.3 : 0.24) * k0,
    z = -tl * 0.45 - arm * (cw ? 0.38 : 0.34) - Sf * g.s;
   E.set(x, 0.05 * k0 + gAt(x, z) + g.lift * (cw ? 0.2 : 0.09) * amp, z);
   let pv = 1.25,
    fl = -0.95 + g.lift * 1.1;
   t3.set(sd * (cw ? 0.85 : 0.7), cw ? 0.75 : 0.15, 0.55);
   if (reach > 0 && g.lift * amp >= 0) {
    RS.set(sd * 0.12, 0.55 * k0, Sp.z - arm * 0.95);
    if (i || reach > 0.8) E.lerp(RS, reach * (i ? 1 : 0.6));
    fl = lerp(fl, -0.4, reach);
   }
   const T = i ? a.handR : a.handL;
   if (T) {
    t4.copy(T);
    if (mt) t4.applyMatrix4(m2.copy(W).premultiply(m1.copy(mt).invert()).invert());
    else t4.applyMatrix4(WI.copy(W).invert());
    E.copy(t4);
    fl = -0.3;
   }
   if (!formed) {
    form(l);
    /* legs are not placed yet */ CP_[3].on = CP_[4].on = CP_[5].on = CP_[6].on = false;
    formed = true;
   }
   armIK(i, Sp, l[si + 1], E, t3, HL[i]);
   set(7, l[si + 1], E, sw0, K.arm[2], K.arm[2]);
   o.pr[i] = pv;
   o.fx[i] = fl;
   // the legs: one pushes a little, one is dead weight
   const hI = 9 + i * 3,
    dead = cw && i ? 1 : 0,
    kick = dead ? 0 : sin(ph + (i ? PI : 0)),
    An = l[hI + 2],
    bend = dead ? 0.93 : 0.86 - 0.13 * (kick > 0 ? kick : 0) * amp;
   An.set(sd * (dead ? 0.3 : 0.15 + 0.05 * kick) * k0 + sw * (dead ? 0.12 : 0.04), 0, l[0].z + LEG * bend);
   An.y = gAt(An.x, An.z) + 0.055 * k0;
   t3.set(sd * (dead ? -0.5 : 1), dead ? -0.6 : -0.1, -0.5);
   ik(l[hI], l[hI + 1], An, TH, SHN, t3, HL[2 + i], true);
   const kn = l[hI + 1],
    gk = gAt(kn.x, kn.z) + K.leg[1];
   if (kn.y < gk) kn.y = gk;
   t1.subVectors(J[15 + i], J[11 + i * 3]);
   const n = t1.length();
   l[15 + i].set(An.x + sd * (dead ? 0.8 : 0.35) * n * 0.6, 0, An.z + n * 0.8);
   l[15 + i].y = gAt(l[15 + i].x, l[15 + i].z) + 0.03;
   t2.subVectors(l[15 + i], An).setLength(n);
   l[15 + i].addVectors(An, t2);
  }
  finish(a, dt);
 }
 // on hands and feet: hips high, back bent, hands reaching far ahead. `air` 0..1 spreads everything for a leap
 function quadPose(a, ph, amp, mt, t, hy, hp, hr, flF, flR, dt) {
  const air = a.air || 0,
   cl = a.cling || 0,
   gal = smooth(3.2, 5.5, abs(a.spd || 0)),
   arm = UA + FA,
   gAt = (x, z) => {
    if (mt || air > 0.3 || cl) return 0;
    wv.set(x, 0, z).applyMatrix4(W);
    return clamp(ground(wv.x, wv.z) - a.y, -0.5, 0.5);
   };
  const du = 0.46 - 0.12 * gal,
   Sf = clamp(perF * du * PI * 2, -0.95, 0.95) * amp * (1 - air),
   tl = J[1].y - J[0].y,
   bo = sin(ph) * amp,
   pH = (0.62 + 0.05 * bo * gal) * (1 - 0.25 * cl) + gAt(0, 0.25) * 0.8,
   cH = 0.6 + 0.05 * sin(ph + 2) * amp * gal + gAt(0, -0.4) * 0.8,
   pit = PI / 2 - asin_((cH - pH) / tl) - 0.04 + air * -0.35;
  l[0].set(0, pH + air * 0.12, tl * 0.62);
  q1.setFromEuler(eu.set(-(pit - 0.55 + 0.2 * bo * gal), 0, sin(ph) * 0.05 * amp));
  q2.setFromEuler(eu.set(-(pit + 0.22 - 0.16 * bo * gal), flR * 0.3 + 0.06 * sin(ph) * amp, -sin(ph) * 0.06 * amp));
  for (const i of [9, 12]) l[i].subVectors(J[i], J[0]).applyQuaternion(q1).add(l[0]);
  for (let n = 0; n < 3; n++) {
   const i = n ? n * 3 : 1;
   l[i].subVectors(J[i], J[0]).applyQuaternion(q2).add(l[0]);
  }
  headTo(q2, hy, 1.02 + hp + flF * 0.4 - air * 0.25, hr);
  l[2].y = max(l[2].y, 0.2);
  let formed = false;
  for (let i = 0; i < 2; i++) {
   const sd = i ? 1 : -1,
    si = 3 + i * 3,
    Sp = l[si],
    E = l[si + 2],
    off = lerp(i ? PI : 0, i ? 0.55 : 0, gal),
    g = gait(ph + off, du),
    x = sd * (0.25 + 0.05 * air),
    z = Sp.z - 0.16 - Sf * g.s;
   E.set(x, 0.045 + gAt(x, z) + g.lift * 0.2 * amp, z);
   if (air > 0) E.lerp(t4.set(sd * 0.42, Sp.y + 0.12, Sp.z - 0.62), air);
   if (a.reach > 0) E.lerp(t4.set(sd * 0.14, Sp.y + 0.02, Sp.z - arm * 0.93), a.reach * (i ? 1 : 0.75));
   const T = i ? a.handR : a.handL;
   if (T) {
    t4.copy(T);
    if (mt) t4.applyMatrix4(m2.copy(W).premultiply(m1.copy(mt).invert()).invert());
    else t4.applyMatrix4(WI.copy(W).invert());
    E.copy(t4);
   }
   t3.set(sd * 0.75, 0.55, 0.7);
   if (!formed) {
    form(l);
    CP_[3].on = CP_[4].on = CP_[5].on = CP_[6].on = false;
    formed = true;
   }
   armIK(i, Sp, l[si + 1], E, t3, HL[i]);
   set(7, l[si + 1], E, sw0, K.arm[2], K.arm[2]);
   o.pr[i] = 1.1;
   o.fx[i] = -1 + g.lift * 1.2 * amp + air * 0.6;
   const hI = 9 + i * 3,
    gh = gait(ph + PI * 0.85 + lerp(i ? PI : 0, i ? 0.5 : 0, gal), du),
    An = l[hI + 2],
    ax = sd * (0.17 + 0.04 * cl),
    az = l[0].z - 0.02 - Sf * gh.s * 0.95;
   An.set(ax, 0.1 + gAt(ax, az) + gh.lift * 0.22 * amp, az);
   if (air > 0) An.lerp(t4.set(sd * 0.2, l[0].y - 0.32, l[0].z + 0.5), air);
   t3.set(sd * 0.75, 0.3, -1);
   ik(l[hI], l[hI + 1], An, TH, SHN, t3, HL[2 + i], true);
   t1.subVectors(J[15 + i], J[11 + i * 3]);
   const n = t1.length(),
    dn = air > 0 ? -0.8 : -0.38 - gh.lift * 0.7 * amp;
   l[15 + i].set(An.x + sd * 0.03, An.y + sin(dn) * n, An.z - cos(dn) * n * (air > 0.5 ? -0.6 : 1));
  }
  finish(a, dt);
 }
 function finish(a, dt) {
  jaw = clamp(a.jaw || 0, 0, 1);
  world(a.mat);
  mode = 0;
  if (rise > 0) {
   dt = dt || 0.016;
   rise = max(0, rise - dt / 0.7);
   const k = 1 - rise,
    e = k * k * (3 - 2 * k);
   takePose(pT, p, H);
   blendPose(snap, pT, e, p, H);
   q3.copy(o.hq);
   o.hq.copy(sq).slerp(q3, e);
  }
  sleep = 0;
  flush();
 }
 /** `at` = the point that was hit (0-16): arms drop, a leg buckles, the head snaps, the belly folds */
 function flinch(dx, dz, f = 1, at = -1) {
  if (at >= 0) {
   const g = at === 2 ? 3 : at >= 3 && at <= 5 ? 0 : at >= 6 && at <= 8 ? 1 : (at >= 9 && at <= 11) || at === 15 ? 4 : at >= 12 ? 5 : 2;
   hit[g] = min(1.3, max(hit[g], 0.55 + 0.5 * f));
  }
  const n = hypot(dx, dz) || 1;
  fvx += (dx / n) * f * 6.5;
  fvz += (dz / n) * f * 6.5;
  fvx = clamp(fvx, -14, 14);
  fvz = clamp(fvz, -14, 14);
  jk = min(1.5, jk + f);
 }
 function ragStart(vx = 0, vy = 0, vz = 0, hit) {
  if (mode !== 1) {
   hingeStore();
   VL.fill(0);
  }
  mode = 1;
  sleep = 0;
  rise = 0;
  gun.on = false;
  o.hk[0] = o.hk[1] = false;
  for (let i = 0; i < 17; i++) {
   const n = i * 3;
   VL[n] += vx + sin(seed * 7 + i * 3.1) * 0.35;
   VL[n + 1] += vy + cos(seed * 5 + i * 2.3) * 0.35;
   VL[n + 2] += vz + sin(seed * 3 + i * 4.7) * 0.35;
   if (hit) {
    const d = p[hit.i | 0].distanceTo(p[i]),
     k = exp(-d * 3.2);
    VL[n] += (hit.x || 0) * k;
    VL[n + 1] += (hit.y || 0) * k;
    VL[n + 2] += (hit.z || 0) * k;
   }
   good[n] = p[i].x;
   good[n + 1] = p[i].y;
   good[n + 2] = p[i].z;
  }
 }
 const VMAX = 15;
 function ragStep(d, push) {
  if (mode !== 1) ragStart(0, 0, 0);
  if (!(d > 0)) return;
  d = min(d, 0.1);
  let woke = npin > 0;
  if (push && sleep > 0.5) {
   for (let i = 0; i < 17; i++) {
    const q = p[i],
     x = q.x,
     y = q.y,
     z = q.z;
    push(q, R.rad[i]);
    if (hypot(q.x - x, q.y - y, q.z - z) > 0.002) woke = true;
    if (!woke) {
     q.x = x;
     q.y = y;
     q.z = z;
    }
   }
  }
  if (woke) sleep = min(sleep, 0.2);
  if (sleep > 0.5) return;
  const N = Math.ceil(d * 60 - 0.01),
   h = d / N;
  for (let s = 0; s < N; s++) {
   const dm = exp(-0.5 * h);
   let z0 = 1e9,
    z1 = -1e9;
   for (let i = 0; i < 17; i++) {
    const n = i * 3,
     q = p[i];
    O[n] = q.x;
    O[n + 1] = q.y;
    O[n + 2] = q.z;
    VL[n + 1] -= 9.81 * h;
    q.x += VL[n] * h * dm;
    q.y += VL[n + 1] * h * dm;
    q.z += VL[n + 2] * h * dm;
    if (q.z < z0) z0 = q.z;
    if (q.z > z1) z1 = q.z;
   }
   for (let i = 0; i < 17; i++)
    if (pins[i]) {
     const q = p[i],
      T = pins[i],
      x = T.x - q.x,
      y = T.y - q.y,
      z = T.z - q.z,
      e = hypot(x, y, z),
      k = min(1, (VMAX * 0.6 * h) / (e || 1));
     q.x += x * k;
     q.y += y * k;
     q.z += z * k;
    }
   for (let it = 0; it < 7; it++) {
    solve(1);
    if (it % 2 === 0) knees();
    if (it % 3 === 1) selfRag();
    for (let i = 0; i < 17; i++) {
     const q = p[i];
     if (it === 0 || it === 4) gy[i] = ground(q.x, q.z);
     const g = gy[i] + R.rad[i];
     if (q.y < g) q.y = g;
    }
   }
   CP = p;
   CT = st;
   near(z0 - 0.3, z1 + 0.3, hitCol);
   if (push) for (let i = 0; i < 17; i++) push(p[i], R.rad[i]);
   solve(3);
   selfRag();
   solve(1);
   selfRag();
   selfRag();
   let mxv = 0,
    bad = false;
   for (let i = 0; i < 17; i++) {
    const n = i * 3,
     q = p[i];
    gy[i] = ground(q.x, q.z);
    const g = gy[i] + R.rad[i];
    if (q.y < g) q.y = g;
    let vx = (q.x - O[n]) / h,
     vy = (q.y - O[n + 1]) / h,
     vz = (q.z - O[n + 2]) / h;
    if (q.y < g + 0.004) {
     const f = exp(-(i < 3 || i === 9 || i === 12 ? 9 : 6) * h);
     vx *= f;
     vz *= f;
     if (vy > 0) vy *= 0.25;
     if (hypot(vx, vz) < 0.12) {
      vx *= 0.5;
      vz *= 0.5;
      if (!pins[i]) {
       q.x = O[n] + vx * h;
       q.z = O[n + 2] + vz * h;
      }
     }
    }
    const v = hypot(vx, vy, vz);
    if (!(v < 1e6)) {
     bad = true;
     break;
    }
    const k = v > VMAX ? VMAX / v : 1;
    VL[n] = vx * k;
    VL[n + 1] = vy * k;
    VL[n + 2] = vz * k;
    mxv = max(mxv, min(v, VMAX));
   }
   if (bad) {
    for (let i = 0; i < 17; i++) {
     const n = i * 3;
     p[i].set(good[n], good[n + 1], good[n + 2]);
    }
    VL.fill(0);
    break;
   }
   // joints are stiff: calm the spin between neighbours
   const jd = 1 - exp(-5 * h);
   for (let c = 0; c < R.C.length; c++) {
    const e = R.C[c];
    if (e[4] < 1) continue;
    const i = e[0] * 3,
     j = e[1] * 3;
    for (let a = 0; a < 3; a++) {
     const q = (VL[j + a] - VL[i + a]) * 0.5 * jd;
     VL[i + a] += q;
     VL[j + a] -= q;
    }
   }
   sleep = mxv < 0.16 && npin === 0 ? sleep + h : 0;
  }
  for (let i = 0; i < 17; i++) {
   const n = i * 3;
   good[n] = p[i].x;
   good[n + 1] = p[i].y;
   good[n + 2] = p[i].z;
  }
  o.hq.slerp(R.hq0, ease(1.2, d) * 0.5);
  for (let i = 0; i < 2; i++) {
   o.pr[i] = lerp(o.pr[i], 0.5, ease(2, d));
   o.fx[i] = lerp(o.fx[i], 0.35, ease(3, d));
  }
  if (!hum) jaw = lerp(jaw, 0.45, ease(3, d));
  flush();
 }
 const pin = (i, v) => {
  if (!!pins[i] !== !!v) npin += v ? 1 : -1;
  pins[i] = v || null;
  if (v) sleep = 0;
 };
 const riseStart = () => {
  takePose(snap, p, H);
  sq.copy(o.hq);
  rise = 1;
  mode = 0;
  VL.fill(0);
 };
 flush();
 let isFar = false;
 const far = f => {
  f = !!f;
  if (f === isFar) return;
  isFar = f;
  mesh.geometry = man && OUTFIT[gang] ? gangGeo((tint | 0) % 4, gang, rank, f ? 1 : 0) : (f ? buildKind(key, 1) : S).g;
 };
 return {
  kind: man ? 'raider' : kind,
  mesh,
  pack,
  p,
  gun,
  far,
  lowTris: () => buildKind(key, 1).tris,
  anim,
  flinch,
  ragStart,
  ragStep,
  riseStart,
  pin,
  flush,
  height: K.H,
  eye: J[2].y,
  hip: J[0].y,
  tris: S.tris,
  buildMs: S.ms,
  /** infected only: `sick.uGlow` colour, `sick.uSwell` metres */ sick: own.userData.sick,
  show: b => {
   mesh.visible = !!b;
  },
  layer: n => mesh.traverse(o => o.layers.set(n)),
  /** radians of `ph` per metre walked that suits this speed */ phRate: s => lerp(A.rate[0], A.rate[1], smooth(0.8, 5, abs(s))),
  get asleep() {
   return mode === 1 && sleep > 0.5;
  }
 };
}
// build every skin up front (call it while loading)
export const warmBodies = () => {
 let t = 0;
 for (const k in KD) if (k !== 'human') t += buildKind(k).ms;
 for (const k of ['runner1', 'runner2', 'runner3']) t += buildKind(k).ms;
 return t;
};
// ---------------------------------------------------------------- first person hand
const FPG = {};
function fpGeo(side) {
 if (FPG[side]) return FPG[side];
 PR = [];
 const q = (x, y, z) => [x * side, y, -z],
  C = (a, b, ra, rb, o) => cap(q(...a), q(...b), ra, rb, o),
  fy = [0.031, 0.0105, -0.0095, -0.0285];
 const up = side === 2;
 if (up) cap([0, 0, 0], [0, 0, -0.27], 0.06, 0.078, {k: 0.006, mat: CLOTH});
 else {
  for (let i = 0; i < 4; i++) {
   const y = fy[i],
    w = [0.96, 1.03, 1, 0.86][i],
    t = i === 3 ? 0.004 : 0;
   C([0.024, -0.006 + y * 0.3, 0.056], [0.035 - t * 0.5, y, -0.012 + t], 0.0155, 0.0125, {k: 0.014, mat: DARK});
   C([0.035 - t * 0.5, y, -0.012 + t], [0.014, y - 0.001, -0.039 * w], 0.0108 * w, 0.0101 * w, {k: 0.007, mat: DARK});
   C([0.014, y - 0.001, -0.039 * w], [-0.019, y - 0.002, -0.032 * w], 0.0099 * w, 0.009 * w, {k: 0.003, mat: i === 0 ? SKIN : SKIN});
   C([-0.019, y - 0.002, -0.032 * w], [-0.0265, y - 0.003, -0.008], 0.0088 * w, 0.0075 * w, {k: 0.003, mat: NAIL});
  }
  C([0.022, 0.012, 0.045], [0.007, 0.034, 0.036], 0.017, 0.0135, {k: 0.012, mat: DARK});
  C([0.007, 0.034, 0.036], [-0.016, 0.042, 0.02], 0.012, 0.0105, {k: 0.005, mat: SKIN});
  C([-0.016, 0.042, 0.02], [-0.027, 0.041, -0.004], 0.0104, 0.0082, {k: 0.003, mat: NAIL});
  C([0.03, -0.004, 0.02], [0.026, -0.006, 0.05], 1, 1, {s: [0.02, 0.034, 0.03], k: 0.012, mat: DARK});
  C([0.025, -0.008, 0.055], [0.028, -0.022, 0.1], 0.027, 0.027, {s: [0.85, 1.1, 1], k: 0.012, mat: DARK});
  C([0.028, -0.02, 0.093], [0.0285, -0.0235, 0.108], 0.04, 0.041, {k: 0.004, mat: STRAP});
  C([0.029, -0.026, 0.115], [0.05, -0.115, 0.44], 0.046, 0.062, {k: 0.006, mat: CLOTH});
 }
 DISP = (x, y, z, d) =>
  abs(d) > 0.03
   ? d
   : up
     ? d - 0.005 * sin(z * 58 + n3(x * 9, y * 9, z * 9) * 7)
     : z > 0.1
       ? d - 0.0045 * sin(z * 62 + n3(x * 9, y * 9, z * 9) * 7) * smooth(0.12, 0.17, z) * (1 - 0.5 * smooth(0.2, 0.34, z))
       : d - (n3(x * 70, y * 70, z * 70) - 0.5) * 0.0025;
 const skin = lin(KD.human.skin),
  out = {n: 0, p: [], nr: [], c: [], c2: [], mt: [], uv: [], w: [], b: [], i: []},
  paint = (o, x, y, z, mat, ao) => {
   const a = n3(x * 40, y * 40, z * 40),
    b = n3(x * 110, y * 110, z * 110);
   let c = skin,
    cl = 0,
    r = 0.55,
    t = 0;
   if (mat === DARK) {
    c = [0.032, 0.027, 0.022];
    cl = 0.8;
    r = 0.75;
   } else if (mat === CLOTH) {
    c = [0, 0, 0];
    cl = 1;
    r = 0.87;
    t = 0.27;
   } else if (mat === STRAP) {
    c = [0, 0, 0];
    cl = 1;
    r = 0.9;
    t = 0.14;
   } else if (mat === NAIL) c = skin.map((v, i) => v * [0.86, 0.78, 0.72][i]);
   const g = (0.6 + 0.65 * a) * (mat === SKIN || mat === NAIL ? lerp(1, 0.45, smooth(0.55, 0.8, b)) : 1) * ao;
   c = c.map(v => v * g);
   t *= g;
   o.c.push(...c);
   o.c2.push(...c, -0.06);
   o.mt.push(cl, r, 0, t);
   o.uv.push(0, 0);
  };
 if (up)
  net(
   axis(-0.1, 0.1, () => 0.012),
   axis(-0.1, 0.1, () => 0.012),
   axis(-0.08, 0.37, () => 0.014),
   () => true,
   out,
   paint,
   0.01,
   0.02
  );
 else
  net(
   axis(-0.115, 0.125, () => 0.0066),
   axis(-0.2, 0.075, y => (y < -0.055 ? 0.013 : 0.0064)),
   axis(-0.062, 0.52, z => (z < 0.075 ? 0.0066 : z < 0.12 ? 0.01 : 0.022)),
   () => true,
   out,
   paint,
   0.01,
   0.02
  );
 DISP = null;
 const g = new V.BufferGeometry();
 for (const [k, a, n] of [
  ['position', 'p', 3],
  ['normal', 'nr', 3],
  ['color', 'c', 3],
  ['aOver', 'c2', 4],
  ['aMt', 'mt', 4],
  ['uv', 'uv', 2]
 ])
  g.setAttribute(k, new V.BufferAttribute(new Float32Array(out[a]), n));
 g.setIndex(out.i);
 return (FPG[side] = g);
}
/** upper arm in its sleeve: elbow at the origin, shoulder towards +z */
export const fpUpper = (tint = 0) => {
 const m = new V.Mesh(fpGeo(2), matFor('human', (tint | 0) % 4));
 m.castShadow = false;
 m.receiveShadow = true;
 m.frustumCulled = false;
 return m;
};
/** closed fist round a vertical handle at the origin, sleeve towards +z. side -1 left, 1 right */
export function fpHand(side = 1, tint = 0) {
 const g = new V.Group(),
  m = new V.Mesh(fpGeo(side < 0 ? -1 : 1), matFor('human', (tint | 0) % 4));
 m.castShadow = false;
 m.receiveShadow = true;
 m.frustumCulled = false;
 g.add(m);
 return g;
}

/** a skin for something that is not a person: `prims(cap,ell)` lists the flesh (bones 0-15, mat 0 skin, 3 mouth, 9 claw), `grids` = [xs,ys,zs][] , `paint(x,y,z,mat,ao,normal)` gives [r,g,b,rough,wet,glow], `bump(x,y,z,d)` shapes the surface. Returns {out,finish}: push extra hard parts with `part` before finish() */
export function sculpt({prims, grids, paint, bump, tau = 0.014}) {
 PR = [];
 prims(cap, ell);
 DISP = bump || null;
 const out = {n: 0, p: [], nr: [], c: [], c2: [], mt: [], uv: [], w: [], b: [], i: []},
  pa = (o, x, y, z, mat, ao, W, nx, ny, nz) => {
   const q = paint(x, y, z, mat, ao, [nx, ny, nz]);
   o.c.push(q[0] * ao, q[1] * ao, q[2] * ao);
   o.c2.push(q[0] * ao, q[1] * ao, q[2] * ao, -0.06);
   o.mt.push(0, q[3], q[4], q[5]);
   o.uv.push(-1, 0);
  };
 for (const [xs, ys, zs, inc] of grids) net(xs, ys, zs, inc || (() => true), out, pa, tau, 0.06);
 DISP = null;
 return {
  out,
  part: (...a) => lift_(out, ...a),
  finish() {
   const g = new V.BufferGeometry(),
    f = (k, n, q, A = Float32Array) => g.setAttribute(k, new V.BufferAttribute(new A(out[q]), n));
   f('position', 3, 'p');
   f('normal', 3, 'nr');
   f('color', 3, 'c');
   f('aOver', 4, 'c2');
   f('aMt', 4, 'mt');
   f('uv', 2, 'uv');
   f('skinWeight', 4, 'w');
   f('skinIndex', 4, 'b', Uint8Array);
   g.setIndex(new V.BufferAttribute(new (out.n > 65535 ? Uint32Array : Uint16Array)(out.i), 1));
   return g;
  }
 };
}
export const sickSkin = () => matFor('stray'),
 noise3 = n3;
