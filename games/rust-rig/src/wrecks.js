// Dead cars that give way. They are drawn as part of the big merged pieces of the world, so moving one means moving just its own
// points there: nothing new to draw. Each one is a flat body with weight, turning and tyres that no longer roll.
import {V, G, sin, cos, hypot, abs, min, max, clamp, rnd, sign} from './core.js';
import {WRK, near, moveCirc, ground, surf} from './world.js';
import {burst, puff} from './look.js';
import {S} from './sound.js';
import {smash} from './breaks.js';
import {M, noise} from './monsters.js';
import {RA} from './raiders.js';
import {P, knock, hurt, hit1} from './players.js';
const KG = {hatch: 950, sedan: 1250, pickup: 1650, van: 1900},
 live = [],
 MU = {ice: 0.12, snow: 0.3, mud: 0.75, sand: 0.7, dirt: 0.62};
export const WR = {live};
let ready = false;
function init() {
 ready = true;
 for (const w of WRK) {
  if (!w.c?.length) {
   w.fixed = 1;
   continue;
  }
  w.m = (KG[w.t] || 1250) * (w.burnt ? 0.8 : 1);
  w.I = (w.m * (w.L * w.L * 4 + w.w * w.w * 4)) / 12;
  w.x0 = w.x;
  w.z0 = w.z = -w.s;
  w.yaw0 = w.yaw;
  w.vx = w.vz = w.w_ = 0;
  w.on = 0;
  w.o = w.c.map(c => [c.x - w.x, c.z - w.z]);
  for (const c of w.c) c.wr = w;
 }
}
/** what the truck and cars push against: gives the same names as every other body */
export const body = w =>
 w.b ||
 (w.b = {
  get x() {
   return w.x;
  },
  get z() {
   return w.z;
  },
  get vx() {
   return w.vx;
  },
  set vx(v) {
   w.vx = v;
   start(w);
  },
  get vz() {
   return w.vz;
  },
  set vz(v) {
   w.vz = v;
  },
  get w() {
   return w.w_;
  },
  set w(v) {
   w.w_ = clamp(v, -5, 5);
  },
  m: w.m,
  I: w.I
 });
function start(w) {
 if (w.on) return;
 w.on = 1;
 live.push(w);
 if (!w.r0)
  w.r0 = w.r
   .map(([b, a, e]) => {
    const g = b.mesh?.geometry;
    if (!g) return null;
    g.boundingSphere || g.computeBoundingSphere();
    g.boundingSphere.radius += 8;
    const p = g.attributes.position,
     n = g.attributes.normal;
    return {p, n, a, e, P: p.array.slice(a * 3, e * 3), N: n.array.slice(a * 4, e * 4)};
   })
   .filter(Boolean);
}
function place(w) {
 const a = w.yaw - w.yaw0,
  c = cos(a),
  s = sin(a),
  dy = ground(w.x, w.z) - ground(w.x0, w.z0);
 w.dy = dy;
 for (const q of w.r0) {
  const A = q.p.array,
   B = q.n.array,
   n = q.e - q.a;
  for (let i = 0; i < n; i++) {
   const x = q.P[i * 3] - w.x0,
    z = q.P[i * 3 + 2] - w.z0,
    k = (q.a + i) * 3,
    j = (q.a + i) * 4,
    u = q.N[i * 4],
    v = q.N[i * 4 + 2];
   A[k] = w.x + x * c + z * s;
   A[k + 1] = q.P[i * 3 + 1] + dy;
   A[k + 2] = w.z - x * s + z * c;
   B[j] = u * c + v * s;
   B[j + 2] = -u * s + v * c;
  }
  for (const [t, m] of [
   [q.p, 3],
   [q.n, 4]
  ]) {
   if (t.updateRanges.length > 40) t.clearUpdateRanges();
   t.addUpdateRange(q.a * m, n * m);
   t.needsUpdate = true;
  }
 }
 w.c.forEach((q, i) => {
  const [x, z] = w.o[i];
  moveCirc(q, w.x + x * c + z * s, w.z - x * s + z * c);
 });
 for (const o of w.use || []) {
  o.o0 ??= {x: o.x, z: o.z, yaw: o.yaw, y: o.y};
  const x = o.o0.x - w.x0,
   z = o.o0.z - w.z0;
  o.x = w.x + x * c + z * s;
  o.z = w.z - x * s + z * c;
  o.yaw = o.o0.yaw + a;
  o.y = o.o0.y + dy;
  o.s = -o.z;
 }
 for (const o of w.mv || []) {
  const u = (o.userData.o0 ??= {p: o.position.clone(), r: o.rotation.y}),
   x = u.p.x - w.x0,
   z = u.p.z - w.z0;
  o.position.set(w.x + x * c + z * s, u.p.y + dy, w.z - x * s + z * c);
  o.rotation.y = u.r + a;
 }
}
const con = {x: 0, z: 0, nx: 0, nz: 0, pen: 0};
function meets(w, q, r) {
 const c = q;
 let hit = false;
 near(c.z - r - 0.1, c.z + r + 0.1, k => {
  if (k.wr === w || k.log || k.off) return;
  let dx, dz, l, pen;
  if (k.box) {
   const x = clamp(c.x, k.x0, k.x1),
    z = clamp(c.z, k.z0, k.z1);
   dx = c.x - x;
   dz = c.z - z;
   l = hypot(dx, dz);
   if (l >= r || l < 1e-5) return;
   pen = r - l;
   con.x = x;
   con.z = z;
  } else {
   dx = c.x - k.x;
   dz = c.z - k.z;
   l = hypot(dx, dz) || 1e-5;
   pen = r + k.r - l;
   if (pen <= 0) return;
   con.x = k.x + (dx / l) * k.r;
   con.z = k.z + (dz / l) * k.r;
  }
  const nx = dx / l,
   nz = dz / l,
   lx = con.x - w.x,
   lz = con.z - w.z;
  if (k.brk && k.brk.kind !== 'tree') {
   if (hypot(w.vx, w.vz) > 1.2) smash(k.brk, w.vx, w.vz, 1);
   return;
  }
  const o = k.wr;
  let u = (w.vx + w.w_ * lz) * nx + (w.vz - w.w_ * lx) * nz,
   K = 1 / w.m + (lz * nx - lx * nz) ** 2 / w.I,
   ox = 0,
   oz = 0;
  if (o) {
   ox = con.x - o.x;
   oz = con.z - o.z;
   u -= (o.vx + o.w_ * oz) * nx + (o.vz - o.w_ * ox) * nz;
   K += 1 / o.m + (oz * nx - ox * nz) ** 2 / o.I;
  }
  if (u < 0) {
   const j = (-u * 1.15) / K;
   w.vx += (nx * j) / w.m;
   w.vz += (nz * j) / w.m;
   w.w_ += ((lz * nx - lx * nz) * j) / w.I;
   if (o) {
    start(o);
    o.vx -= (nx * j) / o.m;
    o.vz -= (nz * j) / o.m;
    o.w_ -= ((oz * nx - ox * nz) * j) / o.I;
   }
   if (u < -1.5) {
    const [v, p] = S.at(con.x, con.z);
    S.noise(0.22, 520, min(0.6, -u * 0.09) * v, p, 'lowpass', 120);
    burst(min(10, (-u * 2) | 0), con.x, ground(con.x, con.z) + 0.6, con.z, 2.4, {glow: 4, r: 1, gn: 0.55, b: 0.15, s: 0.028, g: 0, l: 0.5, gr: 7});
   }
  }
  const f = o ? 0.5 : 1;
  w.x += nx * pen * 0.6 * f;
  w.z += nz * pen * 0.6 * f;
  if (o && o.on) {
   o.x -= nx * pen * 0.3;
   o.z -= nz * pen * 0.3;
  }
  hit = true;
 });
 return hit;
}
let snd = 0;
export function stepWrecks(d) {
 if (!live.length) return;
 snd -= d;
 for (let i = live.length; i--;) {
  const w = live[i],
   n = max(1, Math.ceil(d * 60)),
   h = d / n;
  let sp = 0;
  for (let k = 0; k < n; k++) {
   sp = hypot(w.vx, w.vz);
   const mu = (MU[surf(w.x, w.z).n] || 0.6) * 9.8 * h,
    f = sp > mu ? 1 - mu / sp : 0;
   if (w.hT >= G.t - 0.05) {
    const a = min(1, h * 3);
    w.vx += (w.hx - w.vx) * a;
    w.vz += (w.hz - w.vz) * a;
    w.w_ += (clamp(w.ht, -0.5, 0.5) - w.w_) * a;
   } else {
    w.vx *= f;
    w.vz *= f;
   }
   const aw = mu * 1.05;
   if (!(w.hT >= G.t - 0.05)) w.w_ = abs(w.w_) > aw ? w.w_ - sign(w.w_) * aw : 0;
   w.x += w.vx * h;
   w.z += w.vz * h;
   w.yaw += w.w_ * h;
   const a = w.yaw - w.yaw0,
    c = cos(a),
    s = sin(a);
   for (let j = 0; j < w.c.length; j++) {
    const q = w.c[j],
     [x, z] = w.o[j];
    moveCirc(q, w.x + x * c + z * s, w.z - x * s + z * c);
   }
   for (const q of w.c) if (meets(w, q, q.r)) break;
  }
  place(w);
  sp = hypot(w.vx, w.vz);
  if (sp > 1 && snd < 0) {
   const [v, p] = S.at(w.x, w.z);
   S.noise(0.2, 700 + sp * 60, min(0.4, sp * 0.05) * v, p, 'bandpass', 420);
   const q = w.c[(rnd() * w.c.length) | 0];
   burst(3, q.x, ground(q.x, q.z) + 0.06, q.z, 2 + sp * 0.2, {glow: 4, r: 1, gn: 0.6, b: 0.2, s: 0.024, g: 0, l: 0.4, gr: 7});
   puff(q.x, ground(q.x, q.z) + 0.1, q.z, {vy: 0.4, s: 0.3, g: 1.2, l: 1, a: 0.2, r: 0.3, gn: 0.27, b: 0.23});
  }
  if (sp > 2.5)
   for (const q of w.c) {
    for (const m of [...M, ...RA])
     if (m.b && m.s !== 'dead' && m.s !== 'off' && !(m.wrT > G.t) && hypot(m.x - q.x, m.z - q.z) < q.r + 0.45) {
      m.wrT = G.t + 0.6;
      hit1(m, sp * 14, w.vx * 0.9, w.vz * 0.9, true);
     }
    for (const p of P)
     if (p.on && p.mode === 'foot' && !(p.wrT > G.t) && hypot(p.x - q.x, p.z - q.z) < q.r + 0.45) {
      p.wrT = G.t + 1;
      hurt(p, min(30, sp * 3), 4);
      knock(p, w.vx * 0.8, 2, w.vz * 0.8, 0.9);
     }
   }
  if (sp < 0.03 && abs(w.w_) < 0.02) {
   w.vx = w.vz = w.w_ = 0;
   w.on = 0;
   live.splice(i, 1);
  }
 }
 if (snd < 0) {
  snd = 0.13;
  const w = live[0];
  if (w && hypot(w.vx, w.vz) > 2) noise(w.x, w.z, 34);
 }
}
/** everything back where it stood, for a new start */
export function resetWrecks() {
 if (!ready) init();
 live.length = 0;
 for (const w of WRK) {
  if (!w.r0) continue;
  w.on = 0;
  w.vx = w.vz = w.w_ = 0;
  if (w.x !== w.x0 || w.z !== w.z0 || w.yaw !== w.yaw0) {
   w.x = w.x0;
   w.z = w.z0;
   w.yaw = w.yaw0;
   place(w);
  }
 }
}
/** a bang at x z: throws dead cars about. J: push in newton seconds for one that is right next to it */
G.wreckBlast = (x, z, R, J) => {
 for (const w of WRK) {
  if (w.fixed || w.m === undefined) continue;
  const dx = w.x - x,
   dz = w.z - z,
   e = hypot(dx, dz);
  if (e > R + 1.5) continue;
  start(w);
  const k = (J * (1 - e / (R + 2))) / w.m,
   l = e || 1;
  w.vx += (dx / l) * k;
  w.vz += (dz / l) * k;
  w.w_ = clamp(w.w_ + (rnd() - 0.5) * k * 0.9, -4, 4);
 }
};
/** a heavy shot along ux uz that ends at x z */
G.wreckShot = (x, z, ux, uz, J) => {
 for (const w of WRK)
  if (!w.fixed && w.m && w.c.some(c => hypot(c.x - x, c.z - z) < c.r + 0.35)) {
   start(w);
   w.vx += (ux * J) / w.m;
   w.vz += (uz * J) / w.m;
   w.w_ = clamp(w.w_ + (((z - w.z) * ux - (x - w.x) * uz) * J) / w.I, -4, 4);
   return;
  }
};
/** the dead car somebody on foot is standing against and looking at. roll: it has tyres. lead: they push along its length */
G.wreckNear = p => {
 const fx = -sin(p.yaw),
  fz = -cos(p.yaw);
 let r = null,
  b = 0.95;
 near(p.z - 3, p.z + 3, c => {
  const w = c.wr;
  if (!w || w.b === 0) return;
  const dx = c.x - p.x,
   dz = c.z - p.z,
   l = hypot(dx, dz) || 1,
   e = l - c.r;
  if (e < b && (dx * fx + dz * fz) / l > 0.55) {
   b = e;
   r = w;
  }
 });
 if (!r) return null;
 r.roll = !r.burnt;
 r.lead = r.roll && abs(fx * sin(r.yaw) + fz * cos(r.yaw)) > 0.7;
 return r;
};
G.wreckHands = w => (w.hT > G.t - 0.2 ? w.hn0 || 1 : 0);
G.wreckPush = (w, p, d) => {
 start(w);
 if (w.hT !== G.t) {
  w.hT = G.t;
  w.hn0 = w.hn1 || 1;
  w.hn1 = 0;
  w.hx = w.hz = w.ht = 0;
 }
 w.hn1++;
 const fx = -sin(p.yaw),
  fz = -cos(p.yaw),
  k = (1250 / w.m) * (w.lead ? 0.85 : w.roll ? 0.3 : 0.2);
 w.hx += fx * k;
 w.hz += fz * k;
 if (!w.lead) w.ht += ((p.z - w.z) * fx - (p.x - w.x) * fz) * k * 0.22;
 p.x += w.vx * d;
 p.z += w.vz * d;
 p.show = undefined;
 if ((p.sawT = (p.sawT || 0) - d) < 0) {
  p.sawT = w.lead ? 0.8 : 0.5;
  S.noise(w.lead ? 0.3 : 0.4, w.lead ? 260 : 520, 0.22, 0, w.lead ? 'lowpass' : 'bandpass', w.lead ? 110 : 260);
  noise(p.x, p.z, w.lead ? 14 : 24);
 }
};
G.resetWrecks = resetWrecks;
G.wreckBody = body;
