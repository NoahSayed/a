// Loose things as real rigid bodies, and everything about standing on, bumping into and climbing over what is solid.
// Boxes and cylinders, contact patches with friction, a fixed step of 1/60 s, sleep when still. Drawn instanced.
import {V, G, sin, cos, atan2, hypot, min, max, abs, PI, sqrt, floor, clamp, exp, rng, rnd} from './core.js';
import * as WD from './world.js';
import {SPEC, boxOf} from './bodies.js';
import {ground, normal, near, inside, segHit, roadX, root, Kit, BLD, ITEMS, ANCH, GARAGES, CAMPS, INTER, TRAIL, trailD} from './world.js';
import {M, scene, burst} from './look.js';
import {TR} from './truck.js';
import {CARS} from './cars.js';
import {S} from './sound.js';
import {hurtM, noise} from './monsters.js';
import {RA, hurtRaider} from './raiders.js';
import {shards} from './breaks.js';
const v3 = (x = 0, y = 0, z = 0) => new V.Vector3(x, y, z),
 INF = 1e9;
export const LOOSE = [];
/** ground with the floor of buildings on top */
export const floorY = (x, z) => ground(x, z) + (inside(x, z) ? 0.05 : 0);

// ---------------------------------------------------------------- how high is every solid thing? Read once from the drawn shapes
let PT = [],
 GRID = null;
const key = (i, j) => i * 8192 + j,
 addPt = (x, z, o) => {
  const p = {x, z, g: floorY(x, z), y: [], o};
  PT.push(p);
  const k = key(floor(x), floor(z));
  (GRID.get(k) || GRID.set(k, []).get(k)).push(p);
  return p;
 };
const KINDTOP = {crate: 0.72, barrel: 0.9, boom: 0.9, fence: 1.2, fuel: 1.6, bar: 1.3, sign: INF, tree: INF, pane: INF};
const cols = () => {
 const a = new Set();
 for (let z = 480; z > -1720; z -= 12) near(z, z - 11, c => a.add(c));
 return [...a];
};
function raster() {
 root.updateMatrixWorld(true);
 const a = v3(),
  b = v3(),
  c = v3(),
  m = new V.Matrix4(),
  im = new V.Matrix4();
 const mesh = (o, mw) => {
  const P = o.geometry.attributes.position,
   I = o.geometry.index,
   n = I ? I.count : P.count;
  for (let i = 0; i < n; i += 3) {
   const q = I ? [I.getX(i), I.getX(i + 1), I.getX(i + 2)] : [i, i + 1, i + 2];
   a.fromBufferAttribute(P, q[0]).applyMatrix4(mw);
   b.fromBufferAttribute(P, q[1]).applyMatrix4(mw);
   c.fromBufferAttribute(P, q[2]).applyMatrix4(mw);
   const det = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z);
   if (abs(det) < 1e-7) continue;
   const ny = det / (hypot((b.y - a.y) * (c.z - a.z) - (b.z - a.z) * (c.y - a.y), det, (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) || 1);
   if (abs(ny) < 0.35) continue;
   const x0 = min(a.x, b.x, c.x),
    x1 = max(a.x, b.x, c.x),
    z0 = min(a.z, b.z, c.z),
    z1 = max(a.z, b.z, c.z);
   if (x1 - x0 > 90 || z1 - z0 > 90) continue;
   for (let i = floor(x0); i <= floor(x1); i++)
    for (let j = floor(z0); j <= floor(z1); j++) {
     const L = GRID.get(key(i, j));
     if (L)
      for (const p of L) {
       if (p.x < x0 || p.x > x1 || p.z < z0 || p.z > z1) continue;
       const dx = p.x - a.x,
        dz = p.z - a.z,
        u = (dz * (c.x - a.x) - dx * (c.z - a.z)) / det,
        v = ((b.z - a.z) * dx - (b.x - a.x) * dz) / det;
       if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
       const y = a.y + u * (b.y - a.y) + v * (c.y - a.y) - p.g;
       if (y > -0.6 && y < 6) p.y.push(ny > 0 ? y : -y - 20);
      }
    }
  }
 };
 root.traverse(o => {
  if (!o.isMesh || !o.geometry?.attributes.position || o.material?.colorWrite === false || o.geometry.attributes.trail || o.userData.loose) return;
  if (o.isInstancedMesh) {
   if (o.material !== M.rock) return;
   for (let i = 0; i < o.count; i++) {
    o.getMatrixAt(i, m);
    mesh(o, im.multiplyMatrices(o.matrixWorld, m));
   }
  } else mesh(o, o.matrixWorld);
 });
}
// the highest place to stand under 3 m that has room above it. up faces are stored as y, faces looking down as -y-20
const standTop = p => {
 let best = 0;
 for (const y of p.y) {
  if (y < 0.12 || y > 3 || y <= best) continue;
  let ok = true;
  for (const q of p.y)
   if (q < -10) {
    const d = -q - 20;
    if (d > y + 0.02 && d < y + 1.15) {
     ok = false;
     break;
    }
   }
  if (ok) best = y;
 }
 return best;
};
export function readTops() {
 PT = [];
 GRID = new Map();
 const C = cols();
 for (const c of C) {
  if (c.log) {
   c.top = null;
   continue;
  }
  const k = c.brk && KINDTOP[c.brk.kind];
  if (k) {
   c.top = k === INF ? INF : (c.brk.y ?? ground(c.x, c.z)) + k;
   continue;
  }
  c.pt = [];
  if (c.box) {
   const w = c.x1 - c.x0,
    d = c.z1 - c.z0,
    nx = clamp(Math.round(w / 0.6), 1, 9),
    nz = clamp(Math.round(d / 0.6), 1, 9);
   for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) c.pt.push(addPt(c.x0 + ((i + 0.5) * w) / nx, c.z0 + ((j + 0.5) * d) / nz, c));
  } else {
   c.pt.push(addPt(c.x, c.z, c));
   if (c.r > 0.18) for (let i = 0; i < 6; i++) c.pt.push(addPt(c.x + sin(i * 1.047) * c.r * 0.6, c.z + cos(i * 1.047) * c.r * 0.6, c));
  }
 }
 for (const o of INTER) if (o.k === 'door' && o.c) o.c.door = true;
 plan();
 raster();
 for (const c of C)
  if (c.pt) {
   const h = c.pt
    .map(p => [p.g + standTop(p), standTop(p)])
    .filter(q => q[1] > 0)
    .map(q => q[0])
    .sort((a, b) => a - b);
   c.top = c.door || h.length < c.pt.length * 0.62 ? INF : h[floor(h.length * 0.85)];
   c.pt = null;
  }
 place();
 PT = [];
 GRID = null;
 return C;
}
/** world height of the top of a collider. INF = a wall */
export const topOf = c => (c.log ? ground(c.x, c.z) + 0.8 : c.brk?.kind === 'pane' ? (c.top = INF) : (c.top ?? INF));

// ---------------------------------------------------------------- standing on things
// boxes of the truck and the cars in their own space: x0, y0, z0, x1, y1, z1
const TBOX = [
 [-1.28, 0.5, -3.6, 1.28, 1.42, -1.3],
 [-1.15, 0.6, -1.3, 1.15, 2.62, 1.3],
 [-1.27, 0.6, 1.3, 1.27, 1.02, 5.42],
 [-1.05, 1, 1.3, 1.05, 1.47, 2.6],
 [-1.3, 1, 1.3, -1.13, 1.86, 5.42],
 [1.13, 1, 1.3, 1.3, 1.86, 5.42],
 [-1.2, 1, 5.28, 1.2, 1.75, 5.45]
];
const CBOX = {
 buggy: [
  [-0.85, 0.3, -1.9, 0.85, 0.82, 1.7],
  [-0.7, 0.8, -0.4, 0.7, 1.84, 0.95]
 ],
 van: [
  [-1.08, 0.35, -2.43, 1.08, 1.35, -1.75],
  [-1.08, 0.35, -1.8, 1.08, 2.48, 2.73]
 ]
};
const RIDE = [];
const rides = () => {
 RIDE.length = 0;
 if (!TR.ghost) RIDE.push(TR);
 for (const c of CARS) if (c.g.visible) RIDE.push(c);
 return RIDE;
};
for (const t in SPEC) CBOX[t] = boxOf(t);
const boxes = o => (o === TR ? TBOX : CBOX[o.type] || CBOX.sedan),
 L = v3(),
 Wp = v3(),
 rl = v3();
/** speed of a point fixed to a vehicle */
export const velOf = (o, x, y, z, out) => out.crossVectors(o.w, rl.set(x - o.p.x, y - o.p.y, z - o.p.z)).add(o.v);
export const SUP = {y: 0, o: null, n: ''};
/** the highest thing to stand on at or below `y`. Fills SUP: y, o = truck, car or loose thing, n = kind of surface */
export function support(x, z, y, r = 0.1, loose = true) {
 SUP.y = floorY(x, z);
 SUP.o = null;
 SUP.n = '';
 near(z - r - 1, z + r + 1, c => {
  const t = topOf(c);
  if (t > y || t <= SUP.y) return;
  if (c.box ? x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r : hypot(x - c.x, z - c.z) < c.r + r) {
   SUP.y = t;
   SUP.n = c.brk || c.log ? 'wood' : 'metal';
   SUP.o = null;
  }
 });
 for (const o of rides()) {
  if (abs(o.p.x - x) > 6.5 || abs(o.p.z - z) > 6.5) continue;
  for (const b of boxes(o)) {
   o.toLocal(Wp.set(x, y, z), L);
   if (L.x < b[0] - r || L.x > b[3] + r || L.z < b[2] - r || L.z > b[5] + r) continue;
   L.y = b[4];
   o.toWorld(L, Wp);
   if (Wp.y <= y && Wp.y > SUP.y) {
    SUP.y = Wp.y;
    SUP.o = o;
    SUP.n = 'metal';
   }
  }
 }
 if (loose)
  for (const o of LOOSE) {
   if (o.off || o.by || abs(o.p.x - x) > 1.4 || abs(o.p.z - z) > 1.4 || (o.K.flat > 0.24 && !o.K.stand)) continue;
   const e = ext(o),
    t = o.p.y + e.y;
   if (t > y || t <= SUP.y || e.y < 0.09) continue;
   if (over(o, x, z, r)) {
    SUP.y = t;
    SUP.o = o;
    SUP.n = o.K.snd;
   }
  }
 return SUP;
}
const E = v3();
const ext = o => {
 if (o.K.r) {
  const f = a => abs(a) * o.K.h + o.K.r * sqrt(max(0, 1 - a * a));
  return E.set(f(o.Y.x), f(o.Y.y), f(o.Y.z));
 }
 const h = o.K.s;
 return E.set(
  abs(o.X.x) * h[0] + abs(o.Y.x) * h[1] + abs(o.Z.x) * h[2],
  abs(o.X.y) * h[0] + abs(o.Y.y) * h[1] + abs(o.Z.y) * h[2],
  abs(o.X.z) * h[0] + abs(o.Y.z) * h[1] + abs(o.Z.z) * h[2]
 );
};
const over = (o, x, z, r) => {
 const dx = x - o.p.x,
  dz = z - o.p.z;
 if (o.K.r && abs(o.Y.y) > 0.8) return hypot(dx, dz) < o.K.r + r;
 ext(o);
 if (abs(dx) > E.x + r || abs(dz) > E.z + r) return false;
 if (o.K.r) return true;
 const h = o.K.s;
 for (const [A, k] of [
  [o.X, h[0]],
  [o.Y, h[1]],
  [o.Z, h[2]]
 ]) {
  const l = hypot(A.x, A.z);
  if (l < 0.5) continue;
  if (abs(dx * A.x + dz * A.z) / l > k * l + r) return false;
 }
 return true;
};
/** keep a person (x, y = feet, z) out of everything too tall to step on. Returns what was hit */
export const HIT = {n: 0, nx: 0, nz: 0, o: null, c: null, vx: 0, vz: 0};
const STEP = 0.42;
export function block(p, r, step = STEP, head = 1.6) {
 HIT.n = 0;
 HIT.o = HIT.c = null;
 const out = (nx, nz, q, c, o) => {
  p.x += nx * q;
  p.z += nz * q;
  HIT.n++;
  HIT.nx = nx;
  HIT.nz = nz;
  HIT.c = c;
  HIT.o = o;
 };
 for (let it = 0; it < 2; it++)
  near(p.z - r - 1, p.z + r + 1, c => {
   if (topOf(c) <= p.y + step) return;
   let dx, dz, l;
   if (c.box) {
    dx = p.x - clamp(p.x, c.x0, c.x1);
    dz = p.z - clamp(p.z, c.z0, c.z1);
    l = hypot(dx, dz);
    if (l >= r) return;
    if (l < 1e-4) {
     const e = [p.x - c.x0, c.x1 - p.x, p.z - c.z0, c.z1 - p.z],
      m = min(...e),
      i = e.indexOf(m);
     out(i === 0 ? -1 : i === 1 ? 1 : 0, i === 2 ? -1 : i === 3 ? 1 : 0, m + r, c, null);
     return;
    }
    out(dx / l, dz / l, r - l, c, null);
   } else {
    dx = p.x - c.x;
    dz = p.z - c.z;
    l = hypot(dx, dz) || 1e-4;
    if (l < c.r + r) out(dx / l, dz / l, c.r + r - l, c, null);
   }
  });
 for (const o of rides()) {
  if (abs(o.p.x - p.x) > 6.5 || abs(o.p.z - p.z) > 6.5) continue;
  o.toLocal(Wp.set(p.x, p.y, p.z), L);
  const low = L.y < 0.7;
  let bs = boxes(o);
  if (low) bs = [o === TR ? [TR.x0, 0, TR.z0, TR.x1, 3, TR.z1] : [-o.K.x, 0, o.K.z0, o.K.x, 3, o.K.z1]];
  for (const b of bs) {
   o.toLocal(Wp.set(p.x, p.y, p.z), L);
   if (!low && (b[4] <= L.y + step * 0.8 || b[1] > L.y + head)) continue;
   const a = [L.x - b[0] + r, b[3] + r - L.x, L.z - b[2] + r, b[5] + r - L.z],
    m = min(...a);
   if (m <= 0) continue;
   const i = a.indexOf(m);
   const x0 = L.x,
    z0 = L.z;
   if (i < 2) L.x += (i ? 1 : -1) * m;
   else L.z += (i > 2 ? 1 : -1) * m;
   const y = L.y;
   o.toWorld(L, Wp);
   const dx = Wp.x - p.x,
    dz = Wp.z - p.z,
    l = hypot(dx, dz) || 1;
   out(dx / l, dz / l, l, null, o);
  }
 }
 const rx = roadX(-p.z);
 p.x = clamp(p.x, rx - 74, rx + 74);
 return HIT;
}
/** something ahead to get up on or over. Fills LED and returns it, or null */
export const LED = {top: 0, d: 0, over: false, ex: 0, ez: 0, ey: 0, o: null};
export function ledge(x, y, z, dx, dz, reach, maxUp) {
 const wall = (px, pz, lim) => {
  let w = false;
  near(pz - 1, pz + 1, c => {
   if (!w && topOf(c) > lim && (c.box ? px > c.x0 - 0.05 && px < c.x1 + 0.05 && pz > c.z0 - 0.05 && pz < c.z1 + 0.05 : hypot(px - c.x, pz - c.z) < c.r))
    w = true;
  });
  return w;
 };
 for (let t = 0.3; t <= reach; t += 0.09) {
  const px = x + dx * t,
   pz = z + dz * t;
  if (wall(px, pz, y + maxUp)) return null;
  support(px, pz, y + maxUp, 0.02);
  const top = SUP.y;
  if (top < y + 0.45) continue;
  const so = SUP.o;
  if (so && so !== TR && !so.K?.m) return null;
  if (so && so.K?.flat !== undefined && !so.K.stand) return null;
  LED.top = top;
  LED.d = t;
  LED.o = so === TR || so?.type ? so : null;
  // look past it: a thin thing is jumped over, a deep one is climbed
  LED.over = false;
  let e = t,
   ok = true;
  for (let q = t + 0.1; q <= t + 1.25; q += 0.1) {
   const qx = x + dx * q,
    qz = z + dz * q;
   if (wall(qx, qz, top + 0.45)) {
    ok = q > t + 0.42;
    break;
   }
   support(qx, qz, top + 0.4, 0.02);
   if (SUP.y < top - 0.5) {
    if (top - y < (so ? 2.3 : 1.45) && SUP.y > y - 1.6 && (!SUP.o || SUP.o === so)) {
     const f = q + 0.36,
      fx = x + dx * f,
      fz = z + dz * f;
     if (!wall(fx, fz, SUP.y + 0.5) && support(fx, fz, top - 0.3, 0.05).y < top - 0.4) {
      LED.over = true;
      LED.ex = fx;
      LED.ez = fz;
      LED.ey = SUP.y;
      return LED;
     }
    }
    if (q < t + 0.32) ok = q > t + 0.12;
    break;
   }
   e = q;
  }
  if (!ok) return null;
  const f = min(t + 0.38, max(t + 0.12, e));
  LED.ex = x + dx * f;
  LED.ez = z + dz * f;
  LED.ey = support(LED.ex, LED.ez, top + 0.35, 0.05).y;
  if (LED.ey < top - 0.3) LED.ey = top;
  return LED;
 }
 return null;
}

// ---------------------------------------------------------------- the kinds
// s = half sizes of a box, or r and h = radius and half height of a cylinder. m kg, mu grip, e bounce
const kd = (m, o) => ({m, mu: 0.6, e: 0.18, snd: 'wood', hurt: 1, ...o});
export const KIND = {
 crate: kd(16, {s: [0.3, 0.27, 0.3], stand: 1, n: 'the crate', hurt: 1.5}),
 carton: kd(3.5, {s: [0.27, 0.2, 0.21], n: 'the box', snd: 'soft', mu: 0.5, e: 0.05, hurt: 0.6}),
 plank: kd(6, {s: [0.85, 0.025, 0.1], n: 'the plank', mu: 0.55}),
 pallet: kd(15, {s: [0.55, 0.07, 0.5], stand: 1, n: 'the pallet', hurt: 1.4}),
 barrel: kd(19, {r: 0.29, h: 0.44, stand: 1, n: 'the barrel', snd: 'metal', mu: 0.5, e: 0.22, hurt: 1.8}),
 tyre: kd(11, {r: 0.36, h: 0.11, stand: 1, n: 'the tyre', snd: 'soft', mu: 0.8, e: 0.42, hurt: 1.2}),
 cone: kd(2.6, {r: 0.15, h: 0.28, n: 'the cone', snd: 'soft', mu: 0.7, e: 0.25, hurt: 0.5}),
 tin: kd(1.6, {r: 0.095, h: 0.115, n: 'the paint tin', snd: 'metal', mu: 0.45, e: 0.28, hurt: 0.9}),
 bottle: kd(0.7, {r: 0.042, h: 0.14, n: 'the bottle', snd: 'glass', mu: 0.4, e: 0.25, hurt: 0.9, frag: 1}),
 brick: kd(2.8, {s: [0.11, 0.045, 0.055], n: 'the brick', snd: 'stone', mu: 0.7, e: 0.1, hurt: 1.3}),
 gas: kd(14, {r: 0.15, h: 0.31, stand: 0, n: 'the gas bottle', snd: 'metal', mu: 0.5, e: 0.2, hurt: 1.7})
};
for (const k in KIND) {
 const K = KIND[k];
 K.k = k;
 if (K.r) {
  K.V = PI * K.r * K.r * 2 * K.h;
  const a = (K.m * (3 * K.r * K.r + 4 * K.h * K.h)) / 12;
  K.I = [a, K.m * K.r * K.r * (k === 'tyre' ? 0.8 : 0.55), a];
  K.R = hypot(K.r, K.h);
  K.flat = min(K.r, K.h);
 } else {
  const [a, b, c] = K.s.map(x => x * x * 4);
  K.I = [(K.m * (b + c)) / 12, (K.m * (a + c)) / 12, (K.m * (a + b)) / 12];
  K.R = hypot(...K.s);
  K.flat = min(...K.s);
 }
 K.I = K.I.map(i => 1 / max(i, K.m * 0.004));
}
const CARD = new V.MeshStandardMaterial({color: '#8d6a43', roughness: 0.96}),
 TAPE = new V.MeshStandardMaterial({color: '#b79a62', roughness: 0.5}),
 PAPER = new V.MeshStandardMaterial({color: '#c9c3b0', roughness: 0.9}),
 INK = new V.MeshStandardMaterial({color: '#2b2118', roughness: 0.9});
const BUILD = {
 crate(k) {
  for (let i = 0; i < 5; i++) {
   const x = -0.24 + i * 0.12;
   for (const q of [-1, 1]) {
    k.rb(M.plank, x, 0, q * 0.273, 0.112, 0.5, 0.022, 0.006, 0, 0, ((i % 2) - 0.5) * 0.012);
    k.rb(M.plank, x, q * 0.253, 0, 0.112, 0.022, 0.54, 0.006);
   }
   for (const q of [-1, 1]) k.rb(M.plank, q * 0.273, 0, x, 0.022, 0.5, 0.112, 0.006);
  }
  for (const a of [-1, 1])
   for (const b of [-1, 1]) {
    k.rb(M.wood, a * 0.268, 0, b * 0.268, 0.062, 0.54, 0.062, 0.008);
    k.rb(M.wood, 0, a * 0.236, b * 0.288, 0.52, 0.066, 0.024, 0.006);
    k.rb(M.wood, a * 0.288, b * 0.236, 0, 0.024, 0.066, 0.52, 0.006);
    k.cyl(M.steel, a * 0.268, 0.2, b * 0.301, 0.009, 0.009, 0.006, PI / 2, 0, 0, 8);
    k.cyl(M.steel, a * 0.268, -0.2, b * 0.301, 0.009, 0.009, 0.006, PI / 2, 0, 0, 8);
   }
  k.rb(M.wood, 0, 0, 0.29, 0.045, 0.6, 0.018, 0.005, 0, 0, 0.82);
 },
 carton(k) {
  k.rb(CARD, 0, -0.01, 0, 0.53, 0.37, 0.41, 0.01);
  for (const q of [-1, 1]) k.rb(CARD, 0, 0.184, q * 0.104, 0.536, 0.01, 0.203, 0.004, q * 0.045);
  k.box(TAPE, 0, 0.193, 0, 0.54, 0.004, 0.055);
  for (const q of [-1, 1]) {
   k.box(TAPE, q * 0.2665, 0.13, 0, 0.003, 0.12, 0.055);
   k.rb(INK, q * 0.266, 0.06, 0, 0.004, 0.028, 0.1, 0.001);
  }
  k.box(PAPER, 0.13, 0.03, 0.2065, 0.15, 0.1, 0.003);
  for (let i = 0; i < 3; i++) k.box(INK, 0.13 - (i % 2) * 0.015, 0.055 - i * 0.025, 0.2085, 0.11 - (i % 2) * 0.03, 0.008, 0.002);
  for (const q of [-1, 1]) k.box(INK, -0.14 + q * 0.03, -0.02, 0.2065, 0.012, 0.09, 0.002);
  k.box(INK, -0.14, -0.07, 0.2065, 0.1, 0.01, 0.002);
 },
 plank(k) {
  k.rb(M.plank, 0, 0, 0, 1.7, 0.046, 0.19, 0.008);
  for (const x of [-0.7, 0.68]) for (const z of [-0.05, 0.05]) k.cyl(M.steel, x, 0.026, z, 0.007, 0.007, 0.006, 0, 0, 0, 6);
 },
 pallet(k) {
  for (let i = 0; i < 6; i++) k.rb(M.plank, 0, 0.057, -0.45 + i * 0.18, 1.1, 0.022, 0.11, 0.005, 0, ((i % 3) - 1) * 0.012);
  for (const x of [-0.5, 0, 0.5]) {
   for (const z of [-0.42, 0, 0.42]) k.rb(M.wood, x, 0, z, 0.09, 0.09, 0.13, 0.006);
   k.rb(M.wood, x, -0.057, 0, 0.1, 0.022, 1, 0.005);
  }
 },
 barrel(k) {
  k.cyl(M.rust, 0, 0, 0, 0.275, 0.275, 0.84, 0, 0, 0, 22);
  for (const h of [-0.43, -0.14, 0.14, 0.43]) k.put(M.rust, new V.TorusGeometry(0.279, 0.013, 6, 24), 0, h, 0, PI / 2);
  for (const q of [-1, 1]) k.cyl(M.steel, 0, q * 0.42, 0, 0.262, 0.262, 0.012, 0, 0, 0, 20);
  k.cyl(M.dark, 0.15, 0.43, 0.05, 0.035, 0.035, 0.016);
  k.cyl(M.steel, -0.16, 0.43, -0.06, 0.02, 0.02, 0.016);
  k.box(M.white, 0, 0.02, 0.276, 0.18, 0.2, 0.006);
 },
 tyre(k) {
  k.put(M.rubber, new V.TorusGeometry(0.262, 0.098, 10, 26).scale(1, 1, 1.08), 0, 0, 0, PI / 2);
  for (let i = 0; i < 22; i++) {
   const a = (i / 22) * PI * 2;
   for (const q of [-1, 1]) k.box(M.rubber, cos(a + q * 0.05) * 0.352, q * 0.05, sin(a + q * 0.05) * 0.352, 0.022, 0.085, 0.055, 0, -a, q * 0.25);
  }
  for (const q of [-1, 1]) k.put(M.rubber, new V.TorusGeometry(0.2, 0.012, 6, 22), 0, q * 0.09, 0, PI / 2);
 },
 cone(k) {
  k.rb(M.rubber, 0, -0.262, 0, 0.3, 0.035, 0.3, 0.012);
  k.cyl(M.red, 0, 0.01, 0, 0.125, 0.03, 0.53, 0, 0, 0, 18);
  k.cyl(M.white, 0, 0.06, 0, 0.104, 0.077, 0.13, 0, 0, 0, 18);
  k.cyl(M.white, 0, 0.19, 0, 0.069, 0.056, 0.05, 0, 0, 0, 18);
  k.put(M.red, new V.TorusGeometry(0.03, 0.007, 6, 14), 0, 0.272, 0, PI / 2);
 },
 tin(k) {
  k.cyl(M.white, 0, -0.005, 0, 0.09, 0.09, 0.2, 0, 0, 0, 20);
  k.cyl(M.blue, 0, -0.01, 0, 0.0915, 0.0915, 0.12, 0, 0, 0, 20);
  for (const q of [-1, 1]) k.put(M.steel, new V.TorusGeometry(0.09, 0.0055, 6, 20), 0, q * 0.1, 0, PI / 2);
  k.cyl(M.steel, 0, 0.1, 0, 0.08, 0.08, 0.008, 0, 0, 0, 20);
  k.put(M.steel, new V.TorusGeometry(0.086, 0.0025, 5, 16, PI), 0, 0.03, 0, 0.9);
  for (const q of [-1, 1]) k.cyl(M.steel, q * 0.09, 0.05, 0, 0.012, 0.012, 0.012, 0, 0, PI / 2, 8);
 },
 bottle(k) {
  k.put(
   M.bottle || M.green,
   new V.LatheGeometry(
    [
     [0, -0.14],
     [0.036, -0.14],
     [0.041, -0.13],
     [0.041, 0.02],
     [0.034, 0.055],
     [0.017, 0.085],
     [0.014, 0.13],
     [0.018, 0.132],
     [0.018, 0.14],
     [0, 0.14]
    ].map(p => new V.Vector2(...p)),
    16
   ),
   0,
   0,
   0
  );
  k.cyl(M.white, 0, -0.045, 0, 0.0418, 0.0418, 0.075, 0, 0, 0, 16);
 },
 brick(k) {
  k.rb(M.red2 || M.brick, 0, 0, 0, 0.22, 0.088, 0.108, 0.008);
  for (const x of [-0.06, 0, 0.06]) k.cyl(M.dark, x, 0.0441, 0, 0.016, 0.016, 0.001, 0, 0, 0, 10);
 },
 gas(k) {
  k.cyl(M.blue, 0, -0.03, 0, 0.142, 0.142, 0.42, 0, 0, 0, 22);
  k.sph(M.blue, 0, 0.18, 0, 0.142, 0.5);
  k.sph(M.blue, 0, -0.24, 0, 0.142, 0.4);
  k.cyl(M.steel, 0, -0.29, 0, 0.11, 0.11, 0.03, 0, 0, 0, 18);
  k.cyl(M.brass, 0, 0.262, 0, 0.02, 0.016, 0.05);
  k.cyl(M.steel, 0.02, 0.28, 0, 0.008, 0.008, 0.05, 0, 0, PI / 2);
  for (let i = 0; i < 3; i++) {
   const a = i * 2.09;
   k.box(M.steel, cos(a) * 0.082, 0.26, sin(a) * 0.082, 0.012, 0.09, 0.03, 0, -a);
  }
  k.put(M.steel, new V.TorusGeometry(0.083, 0.008, 6, 18), 0, 0.302, 0, PI / 2);
 }
};
const DRAW = {},
 NMAX = 90;
function pool(k) {
 let d = DRAW[k];
 if (d) return d;
 const g = new V.Group(),
  kit = new Kit();
 BUILD[k](kit);
 const ms = kit.done(g);
 d = DRAW[k] = ms.map(m => {
  const im = new V.InstancedMesh(m.geometry, m.material, NMAX);
  im.castShadow = k !== 'bottle';
  im.receiveShadow = true;
  im.frustumCulled = false;
  im.count = 0;
  im.visible = false;
  im.userData.loose = true;
  scene.add(im);
  return im;
 });
 return d;
}

// ---------------------------------------------------------------- putting them in the world
const PR = (() => {
 let r = rng(4242);
 return {
  r: () => r(),
  reset() {
   r = rng(4242);
  }
 };
})();
let PLAN = [],
 slot = 0;
export const BAD = []; // spots that did not fit, for the arrangement check
// groups: [kind, across, along, height of its centre above the floor, turn, tilt]
const Hh = k => (KIND[k].r ? KIND[k].h : KIND[k].s[1]);
const SETS = {
 tyres: [
  ['tyre', 0, 0, 0],
  ['tyre', 0.02, 0.02, 1],
  ['tyre', -0.02, 0.01, 2],
  ['tyre', 0.86, 0.1, 0],
  ['tyre', 0.84, 0.12, 1]
 ],
 oil: [
  ['barrel', 0, 0, 0],
  ['barrel', 0.66, 0.04, 0],
  ['tin', 1.16, 0.1, 0],
  ['tin', 1.4, 0.02, 0],
  ['gas', -0.55, 0.02, 0]
 ],
 crates: [
  ['crate', 0, 0, 0],
  ['crate', 0.66, 0.03, 0],
  ['crate', 0.32, 0.02, 1],
  ['carton', 1.3, 0.04, 0],
  ['carton', 1.28, 0.05, 1],
  ['bottle', -0.5, 0.2, 0]
 ],
 boxes: [
  ['carton', 0, 0, 0],
  ['carton', 0.6, 0.02, 0],
  ['carton', 0.3, 0.01, 1],
  ['bottle', 1.02, 0.05, 0],
  ['bottle', 1.15, 0.12, 0],
  ['tin', -0.45, 0.1, 0]
 ],
 build: [
  ['pallet', 0, 0, 0],
  ['brick', -0.2, -0.1, 'p'],
  ['brick', 0.06, -0.1, 'p'],
  ['brick', -0.2, 0.1, 'p'],
  ['brick', 0.06, 0.1, 'p'],
  ['plank', 0.1, 0.72, 0],
  ['plank', 0.1, 0.72, 1],
  ['plank', 0.1, 0.72, 2],
  ['tin', 1.02, 0.1, 0]
 ],
 pumps: [
  ['cone', 0, 0, 0],
  ['cone', 0.7, 0.1, 0],
  ['tin', 1.1, 0.3, 0]
 ],
 camp: [
  ['crate', 0, 0, 0],
  ['barrel', 0.75, 0.05, 0],
  ['bottle', 0.32, 0.42, 0],
  ['bottle', 0.44, 0.46, 0],
  ['tyre', 1.55, 0.1, 0],
  ['tyre', 1.55, 0.1, 1],
  ['brick', 2.05, 0.1, 0]
 ],
 road: [
  ['cone', 0, 0, 0],
  ['cone', 0.9, 0.15, 0],
  ['tyre', 1.7, 0.05, 0],
  ['barrel', -0.8, 0.1, 0]
 ]
};
const DOOR = (x, z) =>
 BLD.some(b => [b.in, b.out].some(o => o && hypot(o.x - x, o.z - z) < 1.7) || (b.in && b.out && segHit(b.in.x, b.in.z, b.out.x, b.out.z, {x, z, r: 1.25})));
const taken = (x, z, r) =>
 abs(x - roadX(-z)) < (WD.CROSS?.some(c => abs(-z - c) < 8) ? 99 : 5.5 + WD.WIDE(-z)) + r ||
 DOOR(x, z) ||
 INTER.some(o => o.k !== 'wreck' && hypot(o.x - x, o.z - z) < 1.05 + r) ||
 GARAGES.some(g => (hypot(g.bay.x - x, g.bay.z - z) < 3.9 + r && inside(x, z)) || hypot(g.bench.x - x, g.bench.z - z) < 1.5 + r) ||
 ITEMS.some(o => hypot(o.x - x, o.z - z) < 0.7 + r) ||
 ANCH.some(o => hypot(o.x - x, o.z - z) < 1.4) ||
 trailD(x, -z) < 1.6;
function group(name, x, z, yaw, tag) {
 const c = cos(yaw),
  s = sin(yaw),
  set = [],
  lev = {};
 for (const [k, a, b, l] of SETS[name]) {
  const j = () => (PR.r() - 0.5) * 0.05,
   K = KIND[k],
   px = x + a * c + b * s + j(),
   pz = z - a * s + b * c + j(),
   y = l === 'p' ? 0.14 + Hh(k) : Hh(k) * (1 + 2 * l);
  set.push({k, x: px, z: pz, y: y + 0.004 * (l === 'p' ? 1 : l || 0), yaw: yaw + (K.r ? PR.r() * 6 : (PR.r() - 0.5) * (k === 'brick' ? 0.1 : 0.16)), l});
 }
 PLAN.push({name, set, tag, slot});
 for (const o of set) {
  const K = KIND[o.k],
   hx = K.r || K.s[0],
   hz = K.r || K.s[2],
   c2 = cos(o.yaw),
   s2 = sin(o.yaw);
  o.pt = [
   [0, 0],
   [1, 1],
   [1, -1],
   [-1, 1],
   [-1, -1],
   [1, 0],
   [-1, 0],
   [0, 1],
   [0, -1]
  ].map(([a, b]) => {
   const u = a * hx * 0.96,
    v = b * hz * 0.96;
   return addPt(o.x + u * c2 + v * s2, o.z - u * s2 + v * c2, o);
  });
 }
}
function plan() {
 PLAN = [];
 slot = 0;
 PR.reset();
 // along the walls of every building, away from its door: outside, and a little inside
 const near1 = (b, l, r) => l.some(g => hypot(g.x - clamp(g.x, b.x0, b.x1), g.z - clamp(g.z, b.z0, b.z1)) < r);
 const far = o => (o.z0 ?? o.z) < 436;
 for (const b of BLD.filter(far)) {
  const gar = near1(b, GARAGES, 6),
   camp = near1(b, CAMPS, 14),
   w = b.x1 - b.x0,
   d = b.z1 - b.z0;
  for (const [sx, sz] of [
   [1, 0],
   [-1, 0],
   [0, 1],
   [0, -1]
  ]) {
   const L = (sx ? d : w) - 1.6;
   if (L < 1) continue;
   for (const out of [1, 0]) {
    const n = out ? 1 + floor(L / 9) : 1;
    for (let i = 0; i < n; i++) {
     if (PR.r() < (out ? 0.15 : 0.45)) continue;
     slot++;
     for (let tr = 0; tr < 3; tr++) {
      const t = 0.8 + PR.r() * L,
       o = out ? 0.62 : -0.62,
       x = sx ? (sx > 0 ? b.x1 : b.x0) + sx * o : b.x0 + t,
       z = sx ? b.z0 + t : (sz > 0 ? b.z1 : b.z0) + sz * o,
       yaw = atan2(sx, sz),
       q = PR.r();
      group(
       gar
        ? q < 0.35
          ? 'tyres'
          : q < 0.65
            ? 'oil'
            : q < 0.85
              ? 'boxes'
              : 'pumps'
        : camp
          ? 'camp'
          : out
            ? q < 0.3
              ? 'crates'
              : q < 0.55
                ? 'build'
                : q < 0.75
                  ? 'oil'
                  : 'boxes'
            : 'boxes',
       x,
       z,
       yaw,
       (out ? 'by ' : 'in ') + (b.id || '')
      );
     }
    }
   }
  }
 }
 for (const c of CAMPS)
  for (let i = 0; i < 5; i++) {
   slot++;
   const a = PR.r() * 6.28,
    r = 4 + PR.r() * 6;
   group(i % 2 ? 'camp' : 'crates', c.x + cos(a) * r, c.z + sin(a) * r, PR.r() * 6.28, 'camp ' + c.id);
  }
 for (const g of GARAGES.filter(far))
  for (let i = 0; i < 4; i++) {
   slot++;
   const a = PR.r() * 6.28,
    r = 6.5 + PR.r() * 5;
   group(['tyres', 'oil', 'pumps', 'build'][i], g.x + cos(a) * r, g.z + sin(a) * r, g.yaw + (floor(PR.r() * 4) * PI) / 2, 'garage ' + g.id);
  }
 for (const o of INTER.filter(far))
  if ((o.k === 'pump' || o.k === 'wreck') && PR.r() < 0.5) {
   slot++;
   const a = PR.r() * 6.28;
   group(o.k === 'pump' ? 'pumps' : PR.r() < 0.5 ? 'tyres' : 'road', o.x + cos(a) * 3, o.z + sin(a) * 3, PR.r() * 6.28, o.k);
  }
 for (let s = -380; s < 1640; s += 38 + PR.r() * 30) {
  slot++;
  const sd = PR.r() < 0.5 ? -1 : 1;
  group('road', roadX(s) + sd * (7 + WD.WIDE(s) + PR.r() * 2), -s, PR.r() * 6.28, 'roadside');
 }
 // the start yard: things to move about, kick over and take along
 for (const [n, x, z, a] of [
  ['oil', 15.6, 30.6, 0.4],
  ['crates', -20.6, 28.9, 1.7],
  ['tyres', 9.6, 24.6, 0.3],
  ['boxes', -20.3, 20.9, 1.6],
  ['build', 4.4, 46.4, 0.2],
  ['camp', -3.4, 9.4, 2.6],
  ['pumps', -4.8, 40.6, 1.2],
  ['oil', -15.4, 36.8, 1.4]
 ]) {
  slot++;
  group(n, x, 444 + z, a, 'yard');
 }
}
let START = [];
function place() {
 START = [];
 BAD.length = 0;
 const done = new Set();
 const nn = v3(),
  q = {x: 0, z: 0},
  put = [];
 for (const g of PLAN) {
  if (done.has(g.slot)) continue;
  let why = '';
  const y0 = floorY(g.set[0].x, g.set[0].z);
  for (const o of g.set) {
   const K = KIND[o.k],
    r = K.r || hypot(K.s[0], K.s[2]);
   if (taken(o.x, o.z, r)) {
    why = 'in the way';
    break;
   }
   normal(o.x, o.z, nn);
   if (!inside(o.x, o.z) && nn.y < 0.985) {
    why = 'too steep';
    break;
   }
   if (o.pt.some(p => p.y.some(y => (y > 0.05 && y < 1.5) || (y < -10 && -y - 20 < 1.5 && -y - 20 > 0.05)) || p.y.some(y => y < -0.05))) {
    why = 'something drawn there';
    break;
   }
   let hit = false;
   near(o.z - 2, o.z + 2, c => {
    const dx = c.box ? o.x - clamp(o.x, c.x0, c.x1) : o.x - c.x,
     dz = c.box ? o.z - clamp(o.z, c.z0, c.z1) : o.z - c.z;
    if (hypot(dx, dz) < r + (c.box ? 0 : c.r)) hit = true;
   });
   if (hit) {
    why = 'touches something solid';
    break;
   }
   if (put.some(p => hypot(p.x - o.x, p.z - o.z) < p.r + r && p.g !== g)) {
    why = 'touches another group';
    break;
   }
   o.g = floorY(o.x, o.z);
   if (abs(o.g - y0) > 0.12 && g.set.some(p => p.l)) {
    why = 'uneven';
    break;
   }
  }
  if (why) {
   BAD.push({why, name: g.name, x: g.set[0].x, z: g.set[0].z});
   continue;
  }
  done.add(g.slot);
  for (const o of g.set) {
   const K = KIND[o.k];
   put.push({x: o.x, z: o.z, r: K.r || hypot(K.s[0], K.s[2]), g});
   let base = o.g;
   if (o.l) {
    base = 0;
    for (const p of g.set) if (p !== o && !p.l && hypot(p.x - o.x, p.z - o.z) < 0.75) base = max(base, p.g);
    base = base || o.g;
   }
   START.push({k: o.k, x: o.x, y: base + o.y + 0.003, z: o.z, yaw: o.yaw, tag: g.tag});
  }
 }
 PLAN = [];
}
export function addLoose(k, x, y, z, yaw = 0, o = {}) {
 const K = KIND[k],
  b = {
   K,
   k,
   p: v3(x, y, z),
   q: new V.Quaternion().setFromAxisAngle(v3(0, 1, 0), yaw),
   v: v3(),
   w: v3(),
   X: v3(),
   Y: v3(),
   Z: v3(),
   im: 1 / K.m,
   pp: v3(x, y, z),
   pq: new V.Quaternion(),
   dp: v3(),
   dw: v3(),
   sl: true,
   st: 0,
   by: null,
   off: false,
   on: null,
   jam: 0,
   thr: null,
   tt: 9,
   snd: 0,
   ky: 0,
   id: LOOSE.length,
   ...o
  };
 b.pq.copy(b.q);
 axes(b);
 LOOSE.push(b);
 reb(b);
 return b;
}
let made = false;
/** put everything back where it was at the start of the trip */
export function resetObjects() {
 if (!made) {
  made = true;
  const t = performance.now();
  readTops();
  G.ob.ms = performance.now() - t;
 }
 for (const l of BUCK.values()) l.length = 0;
 LOOSE.length = 0;
 prevC.clear();
 acc = 0;
 for (const s of START) addLoose(s.k, s.x, s.y, s.z, s.yaw);
}

// ---------------------------------------------------------------- solver
const axes = o => {
 const {x, y, z, w} = o.q;
 o.X.set(1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y));
 o.Y.set(2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x));
 o.Z.set(2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y));
};
const BUCK = new Map(),
 bk = z => floor(z / 4),
 reb = o => {
  const k = bk(o.p.z);
  if (k === o.ky && o.inB) return;
  if (o.inB) {
   const a = BUCK.get(o.ky),
    i = a.indexOf(o);
   if (i >= 0) a.splice(i, 1);
  }
  o.ky = k;
  o.inB = true;
  (BUCK.get(k) || BUCK.set(k, []).get(k)).push(o);
 };
export const wake = o => {
 o.sl = false;
 o.st = 0;
};
function wakeNear(o, r = 0.12) {
 for (let k = o.ky - 1; k <= o.ky + 1; k++)
  for (const b of BUCK.get(k) || []) if (b !== o && b.sl && !b.off && b.p.distanceTo(o.p) < b.K.R + o.K.R + r) wake(b);
}
const proj = (o, n) => {
 const K = o.K,
  b = o.Y.dot(n);
 if (K.r) return abs(b) * K.h + K.r * sqrt(max(0, 1 - b * b));
 return abs(o.X.dot(n)) * K.s[0] + abs(b) * K.s[1] + abs(o.Z.dot(n)) * K.s[2];
};
const iw = (o, a) => {
 const I = o.K.I,
  x = a.dot(o.X) * I[0],
  y = a.dot(o.Y) * I[1],
  z = a.dot(o.Z) * I[2];
 return a.set(x * o.X.x + y * o.Y.x + z * o.Z.x, x * o.X.y + y * o.Y.y + z * o.Z.y, x * o.X.z + y * o.Y.z + z * o.Z.z);
};
// separating axes. bn points from B to A
const D = v3(),
 bn = v3(),
 ax = v3(),
 t1 = v3(),
 t2 = v3(),
 t3 = v3();
let bp = 0;
const test = (A, B, x, y, z, bias) => {
 const l = sqrt(x * x + y * y + z * z);
 if (l < 1e-4) return true;
 ax.set(x / l, y / l, z / l);
 const s = D.dot(ax),
  pen = proj(A, ax) + proj(B, ax) - abs(s);
 if (pen <= 0) return false;
 if (pen * bias < bp - 1e-5) {
  bp = pen * bias;
  bn.copy(ax);
  if (s < 0) bn.negate();
 }
 return true;
};
function sat(A, B) {
 D.subVectors(A.p, B.p);
 const R = A.K.R + B.K.R;
 if (D.lengthSq() > R * R) return false;
 bp = INF;
 const T = (v, b = 1) => test(A, B, v.x, v.y, v.z, b);
 if (!T(A.Y) || !T(B.Y)) return false;
 for (const o of [A, B]) {
  if (o.K.r) {
   t1.copy(D).addScaledVector(o.Y, -D.dot(o.Y));
   if (!T(t1)) return false;
  } else if (!T(o.X) || !T(o.Z)) return false;
 }
 const EA = A.K.r ? [A.Y] : [A.X, A.Y, A.Z],
  EB = B.K.r ? [B.Y] : [B.X, B.Y, B.Z];
 for (const a of EA)
  for (const b of EB) {
   t1.crossVectors(a, b);
   if (!T(t1, 1.06)) return false;
  }
 // round sides against a corner: towards the nearest point of the other one
 for (const [c, o, s] of [
  [A, B, -1],
  [B, A, 1]
 ])
  if (c.K.r) {
   const h = c.K.h,
    y = clamp(s * D.dot(c.Y), -h, h);
   t2.copy(c.p).addScaledVector(c.Y, y);
   nearest(o, t2, t3);
   t2.sub(t3);
   t2.addScaledVector(c.Y, -t2.dot(c.Y));
   if (!T(t2, 1.02)) return false;
  }
 return true;
}
const nearest = (o, p, out) => {
 t1.subVectors(p, o.p);
 const K = o.K;
 out.copy(o.p);
 if (K.r) {
  const y = t1.dot(o.Y);
  t1.addScaledVector(o.Y, -y);
  const l = t1.length();
  out.addScaledVector(o.Y, clamp(y, -K.h, K.h));
  if (l > 1e-5) out.addScaledVector(t1, min(l, K.r) / l);
  return out;
 }
 out.addScaledVector(o.X, clamp(t1.dot(o.X), -K.s[0], K.s[0]));
 out.addScaledVector(o.Y, clamp(t1.dot(o.Y), -K.s[1], K.s[1]));
 return out.addScaledVector(o.Z, clamp(t1.dot(o.Z), -K.s[2], K.s[2]));
};
const FA = {n: 0, nr: v3(), v: Array.from({length: 20}, v3)},
 FB = {n: 0, nr: v3(), v: Array.from({length: 20}, v3)},
 TMP = Array.from({length: 20}, v3);
function feature(o, n, F) {
 const K = o.K;
 if (K.r) {
  const a = o.Y.dot(n);
  if (abs(a) > 0.72) {
   const s = a < 0 ? -1 : 1;
   F.nr.copy(o.Y).multiplyScalar(s);
   t1.copy(o.p).addScaledVector(o.Y, s * K.h);
   F.n = 8;
   for (let i = 0; i < 8; i++) {
    const u = ((i * PI) / 4) * s;
    F.v[i]
     .copy(t1)
     .addScaledVector(o.Z, cos(u) * K.r)
     .addScaledVector(o.X, sin(u) * K.r);
   }
  } else {
   F.nr.copy(n).addScaledVector(o.Y, -a).normalize();
   for (const i of [0, 1])
    F.v[i]
     .copy(o.p)
     .addScaledVector(F.nr, K.r)
     .addScaledVector(o.Y, i ? K.h : -K.h);
   F.n = 2;
  }
  return F;
 }
 const a = o.X.dot(n),
  b = o.Y.dot(n),
  c = o.Z.dot(n),
  A = abs(a),
  B = abs(b),
  C = abs(c);
 let N, U, W, hn, hu, hw, s;
 if (A >= B && A >= C) {
  N = o.X;
  U = o.Y;
  W = o.Z;
  [hn, hu, hw] = K.s;
  s = a;
 } else if (B >= C) {
  N = o.Y;
  U = o.Z;
  W = o.X;
  [hw, hn, hu] = K.s;
  s = b;
 } else {
  N = o.Z;
  U = o.X;
  W = o.Y;
  [hu, hw, hn] = K.s;
  s = c;
 }
 s = s < 0 ? -1 : 1;
 F.nr.copy(N).multiplyScalar(s);
 t1.copy(o.p).addScaledVector(N, s * hn);
 const q = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1]
 ];
 for (let i = 0; i < 4; i++) {
  const e = q[s > 0 ? i : 3 - i];
  F.v[i]
   .copy(t1)
   .addScaledVector(U, e[0] * hu)
   .addScaledVector(W, e[1] * hw);
 }
 F.n = 4;
 return F;
}
// contacts live in one pool
const CN = [];
let nc = 0;
const con = () =>
 CN[nc++] ||
 (CN[nc - 1] = {
  A: null,
  B: null,
  n: v3(),
  t: v3(),
  u: v3(),
  x: v3(),
  ra: v3(),
  rb: v3(),
  pen: 0,
  jn: 0,
  jt: 0,
  ju: 0,
  mn: 0,
  mt: 0,
  mu_: 0,
  vb: 0,
  mu: 0,
  jp: 0,
  bv: v3(),
  key: 0
 });
function hold(A, B, x, n, pen, mu, e) {
 const c = con();
 c.A = A;
 c.B = B;
 c.x.copy(x);
 c.n.copy(n);
 c.pen = pen;
 c.mu = mu;
 c.e = e;
 c.jn = c.jt = c.ju = c.jp = 0;
 return c;
}
function manifold(A, B) {
 const mu = sqrt(A.K.mu * (B.K.mu ?? 0.8)),
  e = max(A.K.e, B.K.e || 0),
  n0 = nc;
 t3.copy(bn).negate();
 feature(A, t3, FA);
 feature(B, bn, FB);
 const aA = FA.n > 2 ? -FA.nr.dot(bn) : -1,
  aB = FB.n > 2 ? FB.nr.dot(bn) : -1;
 const pen = bp;
 if (aA < 0 && aB < 0) {
  // two lines
  const p = FA.v[0],
   q = FB.v[0];
  t1.subVectors(FA.v[1], p);
  t2.subVectors(FB.v[1], q);
  t3.subVectors(p, q);
  const a = t1.dot(t1),
   b = t1.dot(t2),
   c = t2.dot(t2),
   d = t1.dot(t3),
   f = t2.dot(t3),
   den = a * c - b * b;
  if (den > 0.02 * a * c) {
   const s = clamp((b * f - c * d) / den, 0, 1);
   hold(A, B, t3.copy(p).addScaledVector(t1, s), bn, pen, mu, e);
  } else {
   let s0 = -d / a,
    s1 = (b - d) / a;
   if (s0 > s1) [s0, s1] = [s1, s0];
   s0 = clamp(s0, 0, 1);
   s1 = clamp(s1, 0, 1);
   hold(A, B, t3.copy(p).addScaledVector(t1, s0), bn, pen, mu, e);
   if (s1 - s0 > 0.02) hold(A, B, t3.copy(p).addScaledVector(t1, s1), bn, pen, mu, e);
  }
  return n0;
 }
 const ref = aB >= aA - 0.001 ? FB : FA,
  inc = ref === FB ? FA : FB,
  rn = ref.nr;
 let P = inc.v,
  n = inc.n,
  O = TMP;
 const c0 = ref.v[0];
 for (let i = 0; i < ref.n && n; i++) {
  const a = ref.v[i],
   b = ref.v[(i + 1) % ref.n];
  ax.subVectors(b, a).cross(rn).normalize();
  const w = ax.dot(a);
  let m = 0;
  if (n === 2) {
   const d0 = ax.dot(P[0]) - w,
    d1 = ax.dot(P[1]) - w;
   if (d0 > 0 && d1 > 0) {
    n = 0;
    break;
   }
   if (d0 > 0) P[0].lerp(P[1], d0 / (d0 - d1));
   else if (d1 > 0) P[1].lerp(P[0], d1 / (d1 - d0));
   continue;
  }
  for (let j = 0; j < n; j++) {
   const p = P[j],
    q = P[(j + 1) % n],
    d0 = ax.dot(p) - w,
    d1 = ax.dot(q) - w;
   if (d0 <= 0 && m < 19) O[m++].copy(p);
   if (d0 < 0 !== d1 < 0 && d0 !== d1 && m < 19) O[m++].copy(p).lerp(q, d0 / (d0 - d1));
  }
  if (P === inc.v) {
   P = O;
   O = SP;
  } else {
   const t = P;
   P = O;
   O = t;
  }
  n = m;
 }
 const put = i => {
  const d = t1.subVectors(c0, P[i]).dot(rn);
  if (d > -0.006) hold(A, B, P[i], bn, min(d, pen + 0.02), mu, e);
 };
 if (n <= 4) for (let i = 0; i < n; i++) put(i);
 else {
  // keep the four that spread widest
  ax.subVectors(ref.v[1], ref.v[0]).normalize();
  t2.crossVectors(ax, rn);
  const u = [0, 0, 0, 0],
   w = [-INF, -INF, -INF, -INF];
  for (let i = 0; i < n; i++) {
   const a = P[i].dot(ax),
    b = P[i].dot(t2);
   for (const [j, q] of [
    [0, a + b],
    [1, a - b],
    [2, -a - b],
    [3, b - a]
   ])
    if (q > w[j] + 1e-4) {
     w[j] = q;
     u[j] = i;
    }
  }
  for (let j = 0; j < 4; j++) if (u.indexOf(u[j]) === j) put(u[j]);
 }
 if (nc === n0) hold(A, B, t1.copy(A.p).addScaledVector(bn, -proj(A, bn)), bn, pen, mu, e);
 return n0;
}
const SP = Array.from({length: 20}, v3);
const nn = v3(),
 gp = v3();
function groundHit(o, ins) {
 const K = o.K;
 ins ? nn.set(0, 1, 0) : normal(o.p.x, o.p.z, nn);
 const add = (x, y, z) => {
  const g = ground(x, z) + ins,
   d = g - y;
  if (d > -0.004) {
   hold(o, null, gp.set(x, y, z), nn, d * nn.y, sqrt(K.mu * 0.9) * (ICE(z, x) ? 0.25 : 1), K.e);
  }
 };
 if (K.r) {
  t2.copy(nn).addScaledVector(o.Y, -o.Y.dot(nn));
  const l = t2.length();
  if (l < 0.04) t2.copy(o.X);
  else t2.multiplyScalar(1 / l);
  const f = l < 0.3 ? 1 : 0;
  t3.crossVectors(o.Y, t2);
  for (const s of [-1, 1])
   for (let i = 0; i < 4; i++) {
    if (!f && i > 0 && l > 0.75) continue;
    const a = i & 1 ? t3 : t2,
     q = (i > 1 ? 1 : -1) * K.r;
    add(o.p.x + o.Y.x * s * K.h + a.x * q, o.p.y + o.Y.y * s * K.h + a.y * q, o.p.z + o.Y.z * s * K.h + a.z * q);
   }
 } else
  for (let i = 0; i < 8; i++) {
   const a = (i & 1 ? 1 : -1) * K.s[0],
    b = (i & 2 ? 1 : -1) * K.s[1],
    c = (i & 4 ? 1 : -1) * K.s[2];
   add(o.p.x + o.X.x * a + o.Y.x * b + o.Z.x * c, o.p.y + o.X.y * a + o.Y.y * b + o.Z.y * c, o.p.z + o.X.z * a + o.Y.z * b + o.Z.z * c);
  }
}
const ICE = (z, x) => -z > 738 && -z < 782 && abs(x - roadX(-z)) < 4.4;
// solid things as shapes
const UP = v3(0, 1, 0),
 UX = v3(1, 0, 0),
 UZ = v3(0, 0, 1),
 ST = {p: v3(), X: UX, Y: UP, Z: UZ, K: {mu: 0.7, e: 0, s: [0, 0, 0], r: 0, h: 0, R: 0}};
function fixed(c, o) {
 const g = min(ground(c.x, c.z), o.p.y) - 1.2,
  t0 = topOf(c),
  t = t0 > 1e8 ? max(g, o.p.y) + 4 : t0,
  K = ST.K;
 ST.K.h = (t - g) / 2;
 ST.p.set(c.x, (t + g) / 2, c.z);
 if (c.box) {
  K.r = 0;
  K.s[0] = (c.x1 - c.x0) / 2;
  K.s[1] = (t - g) / 2;
  K.s[2] = (c.z1 - c.z0) / 2;
  K.R = hypot(...K.s);
 } else {
  K.r = c.r;
  K.R = hypot(c.r, K.h);
 }
 return ST;
}
const RB = [];
let nrb = 0;
function rideBoxes() {
 nrb = 0;
 for (const o of rides()) {
  for (const b of boxes(o)) {
   const r =
    RB[nrb] || (RB[nrb] = {p: v3(), X: v3(), Y: v3(), Z: v3(), q: null, K: {mu: 0.75, e: 0.05, s: [0, 0, 0], r: 0, h: 0, R: 0}, ride: null, kin: true});
   nrb++;
   r.ride = o;
   r.K.s[0] = (b[3] - b[0]) / 2;
   r.K.s[1] = (b[4] - b[1]) / 2;
   r.K.s[2] = (b[5] - b[2]) / 2;
   r.K.R = hypot(...r.K.s);
   o.toWorld(L.set((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2), r.p);
   r.q = o.q;
   axes(r);
   r.mv = o.v.lengthSq() + o.w.lengthSq() > 0.004;
  }
 }
}
const AW = [],
 ov = v3(),
 rel = v3(),
 pk = v3();
let acc = 0,
 now = 0;
const prevC = new Map();
const vAt = (o, r, out) => out.crossVectors(o.w, r).add(o.v);
function step(h) {
 now += h;
 AW.length = 0;
 rideBoxes();
 for (const o of LOOSE) {
  if (o.off || o.by) continue;
  if (o.sl && o.on && (o.on.v.lengthSq() + o.on.w.lengthSq() > 0.01 || (o.on.asleep === undefined && false))) wake(o);
  if (!o.sl) AW.push(o);
 }
 // too many at once: the slowest ones are put to rest
 if (AW.length > 120) {
  AW.sort((a, b) => b.v.lengthSq() - a.v.lengthSq());
  for (const o of AW.splice(120)) if (o.jam || o.v.lengthSq() < 1) o.sl = true;
 }
 // vehicles about to touch something that sleeps
 for (let i = 0; i < nrb; i++) {
  const r = RB[i];
  if (!r.mv) continue;
  const a = bk(r.p.z - r.K.R),
   b = bk(r.p.z + r.K.R);
  for (let k = a; k <= b; k++)
   for (const o of BUCK.get(k) || [])
    if (o.sl && !o.off && !o.by && sat(o, r)) {
     wake(o);
     if (!AW.includes(o) && AW.length < 140) AW.push(o);
    }
 }
 nc = 0;
 for (const o of AW) {
  o.pp.copy(o.p);
  o.pq.copy(o.q);
  o.v.y -= 14 * h;
  const dl = exp(-0.12 * h),
   da = exp(-0.6 * h);
  o.v.multiplyScalar(dl);
  o.w.multiplyScalar(da);
  o.hs = 0;
  o.on = null;
  o.gr = false;
  o.tt += h;
  // contacts
  const ins = inside(o.p.x, o.p.z) ? 0.05 : 0,
   z0 = o.p.z - o.K.R,
   z1 = o.p.z + o.K.R;
  if (o.p.y - o.K.R < ground(o.p.x, o.p.z) + 0.5) groundHit(o, ins);
  near(z0, z1, c => {
   if (c.box ? o.p.x < c.x0 - o.K.R || o.p.x > c.x1 + o.K.R || o.p.z < c.z0 - o.K.R || o.p.z > c.z1 + o.K.R : hypot(o.p.x - c.x, o.p.z - c.z) > c.r + o.K.R)
    return;
   const s = fixed(c, o);
   if (sat(o, s)) {
    const n0 = manifold(o, s);
    for (let i = n0; i < nc; i++) CN[i].B = null;
    if (abs(bn.y) < 0.5) o.hs = 1;
    if (c.brk && c.brk.kind === 'pane' && o.v.length() > 3.5) c.hitBy = o;
   }
  });
  for (let i = 0; i < nrb; i++) {
   const r = RB[i];
   if (sat(o, r)) {
    manifold(o, r);
    if (bn.y > 0.7) o.on = r.ride;
    else if (bp > 0.12) {
     o.jam += h * 3;
    }
   }
  }
  for (let k = o.ky - 1; k <= o.ky + 1; k++) {
   const l = BUCK.get(k);
   if (l)
    for (const b of l) {
     if (b === o || b.off || b.by || (!b.sl && b.id < o.id)) continue;
     if (sat(o, b)) {
      if (b.sl) {
       vAt(b, rel.set(0, 0, 0), rel);
       if (ov.copy(o.v).dot(bn) < -0.45 || (o.K.m > b.K.m * 1.5 && abs(bn.y) < 0.5 && o.v.lengthSq() > 0.05)) {
        wake(b);
        if (!AW.includes(b)) {
         b.pp.copy(b.p);
         b.pq.copy(b.q);
         AW.push(b);
        }
       }
      }
      manifold(o, b);
      if (bn.y > 0.7 && b.on) o.on = b.on;
     }
    }
  }
 }
 // prepare
 for (let i = 0; i < nc; i++) {
  const c = CN[i],
   A = c.A,
   B = c.B,
   dyn = B && !B.kin && !B.sl;
  c.dyn = dyn;
  c.ra.subVectors(c.x, A.p);
  let k = A.im + iw(A, t1.crossVectors(c.ra, c.n)).cross(c.ra).dot(c.n);
  if (dyn) {
   c.rb.subVectors(c.x, B.p);
   k += B.im + iw(B, t1.crossVectors(c.rb, c.n)).cross(c.rb).dot(c.n);
  }
  c.mn = 1 / k;
  if (B?.kin) velOf(B.ride, c.x.x, c.x.y, c.x.z, c.bv);
  else c.bv.set(0, 0, 0);
  vAt(A, c.ra, rel).sub(c.bv);
  if (dyn) rel.sub(vAt(B, c.rb, t2));
  const vn = rel.dot(c.n);
  c.vb = vn < -1.1 ? -vn * c.e : 0;
  if (-vn > (A.hit || 0)) {
   A.hit = -vn;
   A.hb = c;
  }
  c.t.copy(rel).addScaledVector(c.n, -vn);
  if (c.t.lengthSq() < 1e-6) {
   c.t.set(1, 0, 0).addScaledVector(c.n, -c.n.x);
   if (c.t.lengthSq() < 0.1) c.t.set(0, 0, 1).addScaledVector(c.n, -c.n.z);
  }
  c.t.normalize();
  c.u.crossVectors(c.n, c.t);
  for (const [q, m] of [
   [c.t, 'mt'],
   [c.u, 'mu_']
  ]) {
   let f = A.im + iw(A, t1.crossVectors(c.ra, q)).cross(c.ra).dot(q);
   if (dyn) f += B.im + iw(B, t1.crossVectors(c.rb, q)).cross(c.rb).dot(q);
   c[m] = 1 / f;
  }
  if (c.n.y > 0.6) A.gr = true;
  if (dyn && c.n.y < -0.6) B.gr = true;
 }
 // start from what held it up a step ago (only after every speed above was read)
 for (let i = 0; i < nc; i++) {
  const c = CN[i],
   A = c.A,
   B = c.B,
   w = prevC.get(A.id * 4096 + (B ? (B.kin ? 4000 : B.id + 1) : 0));
  if (w)
   for (let j = 0; j < w.length; j += 4)
    if (abs(w[j] - c.x.x) < 0.05 && abs(w[j + 1] - c.x.y) < 0.05 && abs(w[j + 2] - c.x.z) < 0.05) {
     c.jn = w[j + 3] * 0.85;
     ap(c, c.n, c.jn);
     w[j] = INF;
     break;
    }
 }
 const IT = nc > 480 ? 4 : nc > 240 ? 6 : 10;
 for (let it = 0; it < IT; it++)
  for (let i = 0; i < nc; i++) {
   const c = CN[it & 1 ? nc - 1 - i : i],
    A = c.A,
    B = c.B;
   rv(c);
   let j = -(rel.dot(c.n) - c.vb - (c.pen < 0 ? c.pen / h : 0)) * c.mn;
   const n0 = c.jn;
   c.jn = max(0, n0 + j);
   ap(c, c.n, c.jn - n0);
   rv(c);
   const m = c.mu * c.jn;
   let a = c.jt - rel.dot(c.t) * c.mt;
   a = clamp(a, -m, m);
   ap(c, c.t, a - c.jt);
   c.jt = a;
   rv(c);
   a = clamp(c.ju - rel.dot(c.u) * c.mu_, -m, m);
   ap(c, c.u, a - c.ju);
   c.ju = a;
  }
 // push apart without adding speed
 for (const o of AW) {
  o.dp.set(0, 0, 0);
  o.dw.set(0, 0, 0);
 }
 for (let it = 0; it < IT * 0.6; it++)
  for (let i = 0; i < nc; i++) {
   const c = CN[i];
   if (c.pen < 0.004) continue;
   const A = c.A,
    B = c.B;
   t1.crossVectors(A.dw, c.ra).add(A.dp);
   let m = t1.dot(c.n);
   if (c.dyn) {
    t1.crossVectors(B.dw, c.rb).add(B.dp);
    m -= t1.dot(c.n);
   }
   const j0 = c.jp;
   c.jp = max(0, j0 + (min(0.12, (c.pen - 0.003) * 0.6) - m) * c.mn);
   const j = c.jp - j0;
   if (!j) continue;
   A.dp.addScaledVector(c.n, j * A.im);
   A.dw.add(iw(A, t1.crossVectors(c.ra, t2.copy(c.n).multiplyScalar(j))));
   if (c.dyn) {
    B.dp.addScaledVector(c.n, -j * B.im);
    B.dw.sub(iw(B, t1.crossVectors(c.rb, t2)));
   }
  }
 prevC.clear();
 for (let i = 0; i < nc; i++) {
  const c = CN[i];
  if (c.jn <= 0) continue;
  const k = c.A.id * 4096 + (c.B ? (c.B.kin ? 4000 : c.B.id + 1) : 0),
   w = prevC.get(k);
  w ? w.push(c.x.x, c.x.y, c.x.z, c.jn) : prevC.set(k, [c.x.x, c.x.y, c.x.z, c.jn]);
 }
 // move
 for (const o of AW) {
  const v = o.v,
   w = o.w;
  if (!(v.lengthSq() + w.lengthSq() + o.dp.lengthSq() + o.dw.lengthSq() < 1e6)) {
   v.set(0, 0, 0);
   w.set(0, 0, 0);
   o.p.copy(o.pp);
   o.q.copy(o.pq);
   o.sl = true;
   continue;
  }
  v.clampLength(0, 18);
  w.clampLength(0, 22);
  if (o.K.r && o.gr) w.multiplyScalar(exp(-0.7 * h));
  ov.copy(o.p);
  o.p.addScaledVector(v, h).add(o.dp);
  turn(o.q, w, h);
  if (o.dw.lengthSq() > 1e-10) turn(o.q, o.dw.clampLength(0, 0.12), 1);
  // nothing fast goes through a wall
  const mv = hypot(o.p.x - ov.x, o.p.z - ov.z);
  if (mv > o.K.flat * 0.8) {
   let b = 1;
   near(ov.z, o.p.z, c => {
    if (topOf(c) < o.p.y || o.hs) return;
    const t = segHit(ov.x, ov.z, o.p.x, o.p.z, c);
    if (t && t < b && t > 0.002) b = t;
   });
   if (b < 1) {
    o.p.x = ov.x + (o.p.x - ov.x) * b;
    o.p.z = ov.z + (o.p.z - ov.z) * b;
   }
  }
  const g = ground(o.p.x, o.p.z);
  if (o.p.y < g - 0.3) {
   o.p.y = g + o.K.flat;
   v.set(0, 0, 0);
  }
  axes(o);
  reb(o);
  const hit = o.hit || 0;
  o.hit = 0;
  if (hit > 1.6 && now > o.snd) {
   o.snd = now + 0.12;
   bang(o, hit);
  }
  if (o.jam > 0) {
   o.jam -= h;
   if (o.jam > 0.9 && o.K.k !== 'tyre') {
    breakUp(o);
    continue;
   }
  }
  const e = v.lengthSq() + w.lengthSq() * o.K.R * o.K.R;
  if (e < 0.012 && o.gr && !(o.on && o.on.v.lengthSq() > 0.01)) {
   o.st += h;
   if (o.st > 0.45) {
    o.sl = true;
    v.set(0, 0, 0);
    w.set(0, 0, 0);
    o.pp.copy(o.p);
    o.pq.copy(o.q);
   }
  } else o.st = 0;
 }
}
const rv = c => {
 vAt(c.A, c.ra, rel).sub(c.bv);
 if (c.dyn) rel.sub(vAt(c.B, c.rb, t2));
};
const ap = (c, n, j) => {
 const A = c.A,
  B = c.B;
 A.v.addScaledVector(n, j * A.im);
 t3.copy(n).multiplyScalar(j);
 A.w.add(iw(A, t1.crossVectors(c.ra, t3)));
 if (c.dyn) {
  B.v.addScaledVector(n, -j * B.im);
  B.w.sub(iw(B, t1.crossVectors(c.rb, t3)));
 }
};
const dq = new V.Quaternion(),
 turn = (q, w, h) => {
  dq.set((w.x * h) / 2, (w.y * h) / 2, (w.z * h) / 2, 0).multiply(q);
  q.x += dq.x;
  q.y += dq.y;
  q.z += dq.z;
  q.w += dq.w;
  q.normalize();
 };
function bang(o, v) {
 const k = min(1.4, v / 7),
  {x, z} = o.p,
  s = o.K.snd,
  heavy = min(1.3, 0.35 + o.K.m / 22);
 if (o.K.frag && v > 5) {
  breakUp(o);
  return;
 }
 const [l, pn] = S.at(x, z);
 if (l < 0.02) return;
 if (s === 'metal') S.metal(x, z, k * 0.55 * heavy);
 else if (s === 'wood') S.noise(0.09, 900 + rnd() * 500, 0.4 * l * k * heavy, pn, 'bandpass', 320);
 else if (s === 'glass') S.noise(0.05, 4200, 0.2 * l * k, pn, 'bandpass', 3000);
 else S.noise(0.1, 420, 0.4 * l * k * heavy, pn, 'lowpass', 140);
 if (o.thr && o.tt < 6) noise(x, z, min(34, 8 + v * 2.6 + (s === 'metal' || s === 'glass' ? 8 : 0)));
}
export function breakUp(o) {
 if (o.off) return;
 o.off = true;
 const {x, y, z} = o.p;
 wakeNear(o, 0.3);
 const k = o.K.k;
 shards(
  {bottle: 'pane', crate: 'crate', carton: 'crate', plank: 'crate', pallet: 'fence', barrel: 'barrel', tin: 'part', brick: 'part', cone: 'part', gas: 'barrel'}[
   k
  ] || 'part',
  k === 'bottle' ? 7 : k === 'plank' ? 4 : 8,
  x,
  y,
  z,
  o.v.x * 0.4,
  o.v.z * 0.4,
  k === 'bottle' ? 0.5 : 0.8
 );
 if (k === 'bottle') {
  S.glass(x, z);
  if (o.thr) noise(x, z, 30);
 } else if (o.K.snd === 'metal') S.metal(x, z, 0.8);
 else S.wood(x, z);
}

// ---------------------------------------------------------------- people, monsters and loose things
const PB = {p: v3(), X: UX, Y: UP, Z: UZ, K: {r: 0.3, h: 0.8, R: 0.86, mu: 0.3, e: 0}};
/** one body standing at x, z walks into loose things. Returns how far it must step back (out.x, out.z); share 0 = it never does */
const BO = {x: 0, z: 0, n: 0};
export function shoveLoose(p, x, y, z, r, vx, vz, mine) {
 BO.x = BO.z = BO.n = 0;
 PB.K.r = r;
 PB.K.h = 0.66;
 PB.K.R = hypot(r, 0.66);
 const k0 = bk(z);
 for (let k = k0 - 1; k <= k0 + 1; k++) {
  const l = BUCK.get(k);
  if (l)
   for (const o of l) {
    if (o.off || o.by || abs(o.p.x - x) > o.K.R + r || abs(o.p.z - z) > o.K.R + r || (o.thr === p && o.tt < 0.35)) continue;
    if (o.p.y + ext(o).y < y + (mine ? 0.3 : 0.05) || o.p.y - E.y > y + 1.75) continue;
    PB.p.set(x + BO.x, y + (mine ? 0.98 : 0.7), z + BO.z);
    if (!sat(o, PB)) continue;
    let nx = bn.x,
     nz = bn.z,
     q = hypot(nx, nz);
    if (q < 0.25) {
     nx = o.p.x - x;
     nz = o.p.z - z;
     q = hypot(nx, nz) || 1;
    }
    nx /= q;
    nz /= q;
    const pen = bp;
    if (pen < 0.002) continue;
    const m = o.K.m,
     into = max(0, vx * nx + vz * nz),
     want = into * clamp(34 / (m + 16), 0.25, 1);
    wake(o);
    const has = o.v.x * nx + o.v.z * nz;
    if (has < want) {
     const j = (want - has) * m;
     o.v.x += nx * j * o.im;
     o.v.z += nz * j * o.im;
     const hy = clamp(y + 0.5 - o.p.y, -E.y, E.y) * 0.5;
     t1.set(-nz * 0, hy, 0);
     o.w.add(iw(o, t2.crossVectors(t1, t3.set(nx * j, 0, nz * j))).multiplyScalar(0.6));
    }
    if (mine) {
     const sh = o.hs ? 1 : clamp(m / (m + 22), 0.15, 0.6);
     BO.x -= nx * pen * sh;
     BO.z -= nz * pen * sh;
     BO.n++;
     BO.o = o;
     if (!o.hs) {
      o.p.x += nx * pen * (1 - sh);
      o.p.z += nz * pen * (1 - sh);
      reb(o);
     }
    } else if (o.hs) {
     o.v.y = max(o.v.y, 2.2);
    } else {
     o.p.x += nx * min(pen, 0.05);
     o.p.z += nz * min(pen, 0.05);
     reb(o);
    }
   }
 }
 return BO;
}
/** a kick or a blow: everything loose in front of x, z flies */
export function kickLoose(p, x, y, z, fx, fz, reach, pow) {
 let n = 0;
 for (let k = bk(z) - 1; k <= bk(z) + 1; k++)
  for (const o of [...(BUCK.get(k) || [])]) {
   if (o.off || o.by) continue;
   const dx = o.p.x - x,
    dz = o.p.z - z,
    d = hypot(dx, dz);
   if (d > reach + min(0.5, o.K.R) || (dx * fx + dz * fz) / max(d, 0.1) < 0.35 || o.p.y - ext(o).y > y + 1.5 || o.p.y + E.y < y - 0.2) continue;
   wake(o);
   wakeNear(o);
   const q = ((pow * min(o.K.m, 26) ** 0.55) / o.K.m) * 11,
    s = min(q, 13);
   o.v.x += fx * s + (dx / max(d, 0.2)) * s * 0.15;
   o.v.z += fz * s + (dz / max(d, 0.2)) * s * 0.15;
   o.v.y += s * 0.3 + 0.8;
   o.w.set((rnd() - 0.5) * 5 + fz * s * 0.9, (rnd() - 0.5) * 5, (rnd() - 0.5) * 5 - fx * s * 0.9);
   o.thr = p;
   o.tt = 0;
   o.hitN = 0;
   n++;
   bang(o, 4);
  }
 return n;
}
export function looseAhead(x, y, z, fx, fz, l) {
 let e = l;
 for (let k = bk(z) - 1; k <= bk(z) + 1; k++)
  for (const o of BUCK.get(k) || []) {
   if (o.off || o.by) continue;
   const dx = o.p.x - x,
    dz = o.p.z - z,
    a = dx * fx + dz * fz;
   ext(o);
   if (a <= 0 || a - E.x > l || o.p.y + E.y < y + 0.35 || abs(dx * fz - dz * fx) > max(E.x, E.z) + 0.08) continue;
   e = min(e, a - min(E.x, E.z));
  }
 return max(0.3, e);
}
/** nearest loose thing this person could lift */
export function reachLoose(p) {
 let b = null,
  bd = 1.75;
 const fx = -sin(p.yaw),
  fz = -cos(p.yaw);
 for (let k = bk(p.z) - 1; k <= bk(p.z) + 1; k++)
  for (const o of BUCK.get(k) || []) {
   if (o.off || o.by) continue;
   const dx = o.p.x - p.x,
    dz = o.p.z - p.z,
    d = hypot(dx, dz);
   if (d > 1.75 || o.p.y > p.y + 1.9 || o.p.y < p.y - 0.5 || (d > 0.5 && (dx * fx + dz * fz) / d < 0.72)) continue;
   const s = d - (o.p.y - p.y) * 0.25 + (d > 0.5 ? (1 - (dx * fx + dz * fz) / d) * 2 : 0);
   if (s < bd) {
    bd = s;
    b = o;
   }
  }
 return b;
}
export function lift(o, p) {
 o.by = p;
 o.on = null;
 wakeNear(o);
}
/** keep a carried thing in somebody's hands */
export function carry(o, x, y, z, yaw) {
 o.p.set(x, y, z);
 dq.setFromAxisAngle(UP, yaw);
 o.q.slerp(o.K.k === 'plank' || o.K.k === 'pallet' ? dq : o.K.k === 'tyre' ? dq.multiply(qT) : dq, 0.35);
 axes(o);
 o.pp.copy(o.p);
 o.pq.copy(o.q);
 o.v.set(0, 0, 0);
 o.w.set(0, 0, 0);
 reb(o);
}
const qT = new V.Quaternion().setFromAxisAngle(v3(1, 0, 0), 1.25);
/** held exactly here, turned like the truck it rides in */
export function pin(o, p, _, q) {
 o.p.copy(p);
 o.q.copy(q);
 axes(o);
 o.pp.copy(o.p);
 o.pq.copy(o.q);
 o.v.set(0, 0, 0);
 o.w.set(0, 0, 0);
 reb(o);
}
export function letGo(o, p, vx, vy, vz, thrown) {
 o.by = null;
 o.thr = thrown ? p : null;
 o.tt = 0;
 o.hitN = 0;
 o.v.set(vx, vy, vz);
 o.w.set((rnd() - 0.5) * 3 + vz * 0.5 * thrown, (rnd() - 0.5) * 3, (rnd() - 0.5) * 3 - vx * 0.5 * thrown);
 wake(o);
 // never leave it inside something
 for (let i = 0; i < 6; i++) {
  let hit = false;
  axes(o);
  near(o.p.z - 1.5, o.p.z + 1.5, c => {
   const s = fixed(c, o);
   if (sat(o, s)) {
    hit = true;
    o.p.addScaledVector(bn, bp + 0.01);
   }
  });
  for (const b of LOOSE)
   if (b !== o && !b.off && !b.by && abs(b.p.z - o.p.z) < 2 && sat(o, b)) {
    hit = true;
    o.p.y += min(0.3, bp + 0.02);
   }
  const g = floorY(o.p.x, o.p.z) + ext(o).y;
  if (o.p.y < g) {
   o.p.y = g + 0.005;
   hit = true;
  }
  if (!hit) break;
 }
 o.pp.copy(o.p);
 reb(o);
}
export const throwV = o => clamp(15.5 - sqrt(o.K.m) * 1.75, 6.2, 14);
/** a blast throws everything loose about */
export function blastLoose(x, y, z, R) {
 for (const o of LOOSE) {
  if (o.off || o.by) continue;
  const dx = o.p.x - x,
   dz = o.p.z - z,
   d = hypot(dx, dz) || 0.1;
  if (d > R * 1.25) continue;
  const f = 1 - d / (R * 1.25);
  if (f > 0.72 && (o.K.k === 'carton' || o.K.k === 'crate' || o.K.frag)) {
   breakUp(o);
   continue;
  }
  wake(o);
  const s = f * min(16, 60 / sqrt(o.K.m));
  o.v.x += (dx / d) * s;
  o.v.z += (dz / d) * s;
  o.v.y += s * 0.6 + 1.5;
  o.w.set((rnd() - 0.5) * 14, (rnd() - 0.5) * 14, (rnd() - 0.5) * 14);
 }
}
// what flies or rolls fast knocks people over
function strikes(o) {
 const v = o.v.length();
 if (v < 4 || (o.hitN || 0) > 2) return;
 const fly = (m, r) => {
  if (m.s === 'off' || m.s === 'dead' || !m.b) return;
  const dx = m.x - o.p.x,
   dz = m.z - o.p.z;
  if (abs(dx) > 1.2 || abs(dz) > 1.2 || hypot(dx, dz) > r + min(0.35, o.K.R) || m === o.thr) return;
  const g = ground(m.x, m.z);
  if (o.p.y > g + 2 || o.v.x * dx + o.v.z * dz < 0) return;
  const n = min(70, ((6 + sqrt(o.K.m) * 3.2) * o.K.hurt * v) / 9),
   hv = o.K.m * v > 70,
   ix = o.v.x * min(1, 0.25 + o.K.m / 22),
   iz = o.v.z * min(1, 0.25 + o.K.m / 22);
  o.hitN = (o.hitN || 0) + 1;
  if (m.t === 'raider') hurtRaider(m, n, ix, iz, hv);
  else hurtM(m, n, ix, iz, hv);
  bang(o, v);
  if (!o.off) {
   o.v.x *= -0.22;
   o.v.z *= -0.22;
   o.v.y = max(o.v.y * 0.3, 1);
  }
 };
 for (const m of G.M) fly(m, m.t === 'brute' ? 0.6 : 0.34);
 for (const r of RA) fly(r, 0.34);
}
export function stepObjects(d) {
 if (!made) return;
 acc = min(acc + d, 2.02 / 60);
 for (const l of [G.M, RA])
  for (const m of l)
   if (m.b && m.s !== 'off' && m.s !== 'dead' && m.s !== 'rag') {
    const vx = (m.x - (m.lx_ ?? m.x)) / max(d, 0.004),
     vz = (m.z - (m.lz_ ?? m.z)) / max(d, 0.004);
    m.lx_ = m.x;
    m.lz_ = m.z;
    if (abs(vx) + abs(vz) > 0.05 && abs(vx) + abs(vz) < 20) shoveLoose(m, m.x, ground(m.x, m.z), m.z, m.t === 'brute' ? 0.55 : 0.3, vx, vz, false);
   }
 while (acc >= 1 / 60) {
  acc -= 1 / 60;
  step(1 / 60);
  for (const o of AW) if (!o.off && !o.sl) strikes(o);
 }
 draw();
}
const mt4 = new V.Matrix4(),
 one = v3(1, 1, 1),
 qd = new V.Quaternion(),
 cnt = {};
function draw() {
 for (const k in KIND) cnt[k] = 0;
 const a = acc * 60;
 for (const o of LOOSE) {
  if (o.off || cnt[o.k] >= NMAX) continue;
  let nr = 99;
  for (const p of G.P) if (p.on) nr = min(nr, hypot(p.x - o.p.x, p.z - o.p.z));
  if (nr > (o.K.R > 0.3 ? 62 : 34)) continue;
  if (o.sl || o.by) mt4.compose(o.p, o.q, one);
  else mt4.compose(pk.lerpVectors(o.pp, o.p, a), qd.copy(o.pq).slerp(o.q, a), one);
  const i = cnt[o.k]++;
  for (const m of pool(o.k)) m.setMatrixAt(i, mt4);
 }
 for (const k in KIND)
  if (DRAW[k] || cnt[k])
   for (const m of pool(k)) {
    m.count = cnt[k];
    m.visible = cnt[k] > 0;
    if (cnt[k]) m.instanceMatrix.needsUpdate = true;
   }
}
export const awake = () => AW.length;
/** test: the deepest overlap between any two loose things, or a loose thing and something solid */
export function worst() {
 let w = 0,
  what = '';
 for (let i = 0; i < LOOSE.length; i++) {
  const o = LOOSE[i];
  if (o.off || o.by) continue;
  for (let j = i + 1; j < LOOSE.length; j++) {
   const b = LOOSE[j];
   if (!b.off && !b.by && abs(o.p.z - b.p.z) < 2 && sat(o, b) && bp > w) {
    w = bp;
    what = o.k + ' ' + b.k;
   }
  }
  near(o.p.z - 1, o.p.z + 1, c => {
   if (sat(o, fixed(c, o)) && bp > w) {
    w = bp;
    what = o.k + ' solid ' + (c.brk?.kind || '') + ' ' + c.x.toFixed(1) + ' ' + c.z.toFixed(1);
   }
  });
  rideBoxes();
  for (let k = 0; k < nrb; k++)
   if (sat(o, RB[k]) && bp > w) {
    w = bp;
    what = o.k + ' vehicle';
   }
 }
 return [+w.toFixed(3), what];
}
Object.assign(G, {
 ob: {
  LOOSE,
  BAD,
  KIND,
  addLoose,
  resetObjects,
  worst,
  awake,
  stepObjects,
  support,
  SUP,
  ledge,
  LED,
  topOf,
  kickLoose,
  letGo,
  lift,
  wake,
  step,
  probe(l) {
   PT = [];
   GRID = new Map();
   const o = l.map(p => addPt(p.x, p.z, p));
   raster();
   PT = [];
   GRID = null;
   return o.map(p => ({g: p.g, y: p.y}));
  }
 }
});
