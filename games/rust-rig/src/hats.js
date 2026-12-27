// Hard hats that sit on a head: shells with a thickness, a rim, straps. Built in the head's own frame, in centimetres, front is -z.
import {V, PI, sin, cos, abs, smooth, lerp} from './core.js';
import {Kit} from './world.js';
import {M} from './look.js';
import {surface} from './mats.js';
// painted shells: scratches down to a grey plastic, dirt in the corners
const pt = (a, b, c3) =>
  surface(a, b, {
   photo: 'green',
   keep: 0.12,
   mix: 0.7,
   h: 0.03,
   cut: 0.87,
   soft: 0.03,
   c3,
   photo2: 'plate',
   keep2: 0.4,
   rough: 0.42,
   rough2: 0.8,
   rv: 0.3,
   metal: 0,
   bump: 0.5,
   streak: 0.3,
   grime: 0.55,
   step: 0.015,
   r: 0.35
  }),
 YEL = pt('#b9821b', '#cb9226', '#6b5a36'),
 CRE = pt('#a99e84', '#bdb296', '#55524a'),
 RED = pt('#7f1d13', '#92261a', '#4a3a34');
// drawn in centimetres, stored in metres, so that the paint and rust have their true size
const U = 0.0113;
class HK extends Kit {
 put(m, g, x, y, z, a, b, c) {
  g.scale(U, U, U);
  return super.put(m, g, x * U, y * U, z * U, a, b, c);
 }
}
const cl = (a, b, o = {}) => surface(a, b, {photo: 'leather', keep: 0, n1: 2, h: 0.06, r: 1.6, rough: 0.95, bump: 0.5, grime: 0.5, ...o}),
 PACKC = cl('#4b4a35', '#5d5a42'),
 PACKD = cl('#3a3830', '#46433a'),
 ROLL = cl('#6b5a42', '#7d6b50'),
 WOOL = [cl('#6e2018', '#842c20'), cl('#28404c', '#34505e'), cl('#5f5434', '#736642'), cl('#6b3a1a', '#7f4a24')];
const LTH = cl('#33241a', '#443021', {n1: 3, h: 0.03, r: 2.4, rough: 0.68, bump: 0.25, grime: 0.4});
/** a closed shell: f(phi,t) gives a point on the outside, t from the crown (0) to the edge (1), phi 0 at the front */
function shell(f, nu, nv, th, c = [0, 2, -1]) {
 const P = [],
  I = [],
  row = (j, k) => {
   for (let i = 0; i < nu; i++) {
    const [x, y, z] = f((i / nu) * PI * 2, j / nv),
     dx = x - c[0],
     dy = y - c[1],
     dz = z - c[2],
     l = 1 - (k * th) / Math.hypot(dx, dy, dz);
    P.push(c[0] + dx * l, c[1] + dy * l, c[2] + dz * l);
   }
  };
 for (let j = 0; j <= nv; j++) row(j, 0);
 row(nv, 0.35);
 row(nv, 0.8);
 for (let j = nv; j >= nv - 8 && j >= 0; j--) row(j, 1);
 const R = P.length / 3 / nu;
 for (let j = 0; j < R - 1; j++)
  for (let i = 0; i < nu; i++) {
   const a = j * nu + i,
    b = j * nu + ((i + 1) % nu),
    d = a + nu,
    e = b + nu;
   I.push(a, b, d, b, e, d);
  }
 const g = new V.BufferGeometry(),
  n = P.length / 3,
  uv = new Float32Array(n * 2);
 for (let i = 0; i < n; i++) {
  uv[i * 2] = P[i * 3] * 0.04 + P[i * 3 + 2] * 0.03;
  uv[i * 2 + 1] = P[i * 3 + 1] * 0.04;
 }
 g.setAttribute('position', new V.Float32BufferAttribute(P, 3));
 g.setAttribute('uv', new V.BufferAttribute(uv, 2));
 g.setIndex(I);
 g.computeVertexNormals();
 return g;
}
const edge = (f, r, seg = 60, lift = 0) =>
 new V.TubeGeometry(
  new V.CatmullRomCurve3(
   Array.from({length: 40}, (_, i) => {
    const p = f((i / 40) * PI * 2, 1);
    return new V.Vector3(p[0], p[1] + lift, p[2]);
   }),
   true
  ),
  seg,
  r,
  7,
  true
 );
const strap = (k, m, pts, w, t = 0.22) => {
 const c = new V.CatmullRomCurve3(pts.map(p => new V.Vector3(...p))),
  N = 22,
  P = [],
  I = [],
  q = new V.Vector3(),
  d = new V.Vector3(),
  o = new V.Vector3(),
  s = new V.Vector3();
 for (let i = 0; i <= N; i++) {
  c.getPoint(i / N, q);
  c.getTangent(i / N, d);
  o.set(q.x, 0, q.z + 1).normalize();
  s.crossVectors(d, o).normalize();
  for (const [a, b] of [
   [-w, 0],
   [-w, t],
   [w, t],
   [w, 0]
  ])
   P.push(q.x + s.x * a + o.x * b, q.y + s.y * a + o.y * b, q.z + s.z * a + o.z * b);
 }
 for (let i = 0; i < N; i++)
  for (let j = 0; j < 4; j++) {
   const a = i * 4 + j,
    b = i * 4 + ((j + 1) % 4);
   I.push(a, b, a + 4, b, b + 4, a + 4);
  }
 const g = new V.BufferGeometry();
 g.setAttribute('position', new V.Float32BufferAttribute(P, 3));
 g.setAttribute('uv', new V.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2));
 g.setIndex(I);
 g.computeVertexNormals();
 k.put(m, g, 0, 0, 0);
};
const MAKE = {
 // a building site's helmet: ribs over the crown, a peak in front, a lamp somebody taped on
 4(k) {
  const c = YEL,
   dome = (a, t) => {
    const u = (t * PI) / 2,
     s = sin(u),
     e = 1 + 0.012 * cos(a * 2);
    return [sin(a) * 9.7 * Math.pow(s, 0.82) * e, 4.6 + 9.9 * Math.pow(cos(u), 0.86), -cos(a) * 12.1 * Math.pow(s, 0.82) + 0.9];
   };
  k.put(c, shell(dome, 56, 20, 0.35, [0, 3, -1]), 0, 0, 0);
  const brim = (a, t) => {
   const fr = Math.max(0, cos(a)),
    o = 0.9 + 3.4 * Math.pow(fr, 3),
    b = dome(a, 1),
    l = Math.hypot(b[0], b[2]);
   return [b[0] * (1 + (t * o) / l), 4.9 - t * (0.35 + 0.9 * Math.pow(fr, 3)), b[2] * (1 + (t * o) / l)];
  };
  const P = [],
   I = [],
   n = 64;
  for (const [t, dy] of [
   [-0.12, 0],
   [0.5, 0],
   [1, 0],
   [1.03, -0.18],
   [1, -0.36],
   [0.5, -0.34],
   [-0.12, -0.34]
  ])
   for (let i = 0; i < n; i++) {
    const p = brim((i / n) * PI * 2, t);
    P.push(p[0], p[1] + dy, p[2]);
   }
  for (let j = 0; j < 6; j++)
   for (let i = 0; i < n; i++) {
    const a = j * n + i,
     b = j * n + ((i + 1) % n);
    I.push(a, b, a + n, b, b + n, a + n);
   }
  const g = new V.BufferGeometry();
  g.setAttribute('position', new V.Float32BufferAttribute(P, 3));
  g.setAttribute(
   'uv',
   new V.Float32BufferAttribute(
    new Float32Array(n * 14).map((_, i) => P[(i >> 1) * 3 + (i % 2 ? 2 : 0)] * 0.04),
    2
   )
  );
  g.setIndex(I);
  g.computeVertexNormals();
  k.put(c, g, 0, 0, 0);
  for (const [x, r] of [
   [0, 0.75],
   [-3.1, 0.5],
   [3.1, 0.5]
  ]) {
   const L = [];
   for (let i = 0; i <= 14; i++) {
    const u = lerp(-0.86, 0.86, i / 14),
     t = Math.sqrt(u * u + (x / 9.7) ** 2);
    const z = u * 11.4 + 0.9,
     y = 4.6 + 9.9 * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, t), 2.1)), 0.5) - 0.1;
    L.push(new V.Vector3(x, y, z));
   }
   k.put(c, new V.TubeGeometry(new V.CatmullRomCurve3(L), 30, r, 8, false), 0, 0, 0);
  }
  for (const e of [-1, 1])
   strap(
    k,
    M.canvas,
    [
     [e * 9.3, 5, 1],
     [e * 8.7, 0, 2],
     [e * 7, -6, 1],
     [e * 3, -10.6, -4]
    ],
    0.55
   );
  k.cyl(M.dark, 0, 8.2, -11.3, 1.9, 2.1, 1.9, PI / 2 - 0.2, 0, 0, 20);
  k.cyl(M.steel, 0, 8, -12.3, 2.05, 2.05, 0.4, PI / 2 - 0.2, 0, 0, 20);
  k.cyl(M.glass || M.steel, 0, 7.95, -12.5, 1.65, 1.65, 0.2, PI / 2 - 0.2, 0, 0, 20);
  strap(
   k,
   M.dark,
   [
    [-9.6, 7, -2.4],
    [-6, 7.8, -8.2],
    [0, 8, -10.6],
    [6, 7.8, -8.2],
    [9.6, 7, -2.4]
   ],
   0.7,
   0.3
  );
 },
 // an old open-faced motorbike helmet with a stripe and a snap-on peak
 5(k) {
  const c = CRE,
   red = RED,
   top = 2.4,
   f = (a, t, g = 0) => {
    const fr = smooth(0.35, 0.75, cos(a)),
     low = lerp(-8.4 + 1.2 * cos(a), 6.6, fr),
     ry = 11.4 + g,
     cy = (low - top) / ry,
     m = Math.acos(Math.max(-1, cy)),
     u = t * m,
     s = sin(u);
    return [sin(a) * (10.3 + g) * s, top + ry * cos(u), -cos(a) * (12.5 + g) * s + 0.7];
   };
  k.put(
   c,
   shell((a, t) => f(a, t), 64, 26, 0.9, [0, 1.5, -1]),
   0,
   0,
   0
  );
  k.put(
   M.rubber,
   edge((a, t) => f(a, t), 0.42, 110),
   0,
   0,
   0
  );
  const P = [],
   I = [];
  for (const e of [0, 1])
   for (let i = 0; i <= 20; i++) {
    const a = e ? PI : 0;
    for (const x of [-1.5, 1.5]) {
     const p = f(a, (i / 20) * (e ? 0.98 : 0.96), 0.1);
     P.push(x, p[1] - 0.02 * x * x, p[2]);
    }
   }
  for (const o of [0, 42])
   for (let i = 0; i < 20; i++) {
    const a = o + i * 2;
    if (o) I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    else I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
   }
  const g = new V.BufferGeometry();
  g.setAttribute('position', new V.Float32BufferAttribute(P, 3));
  g.setAttribute(
   'uv',
   new V.Float32BufferAttribute(
    new Float32Array((P.length / 3) * 2).map((_, i) => P[(i >> 1) * 3 + (i % 2 ? 2 : 0)] * 0.05),
    2
   )
  );
  g.setIndex(I);
  g.computeVertexNormals();
  k.put(red, g, 0, 0, 0);
  const pk = [],
   pi = [];
  for (let j = 0; j <= 6; j++)
   for (let i = 0; i <= 16; i++) {
    const a = lerp(-1.02, 1.02, i / 16),
     b = f(a, 0.93, 0.25),
     o = (j / 6) * 5.2 * cos(a * 0.9);
    pk.push(b[0] * (1 + o * 0.012), b[1] + 0.2 - (j / 6) * 1.3, b[2] - o);
   }
  for (const s of [0, 1]) {
   const o = pk.length / 3;
   if (s) for (let i = 0; i < 119; i++) pk.push(pk[i * 3], pk[i * 3 + 1] - 0.3, pk[i * 3 + 2]);
   for (let j = 0; j < 6; j++)
    for (let i = 0; i < 16; i++) {
     const a = (s ? 119 : 0) + j * 17 + i;
     if (s) pi.push(a, a + 1, a + 17, a + 1, a + 18, a + 17);
     else pi.push(a, a + 17, a + 1, a + 1, a + 17, a + 18);
    }
  }
  for (let i = 0; i < 16; i++) {
   const a = 102 + i;
   pi.push(a, a + 119, a + 1, a + 1, a + 119, a + 120);
  }
  const h = new V.BufferGeometry();
  h.setAttribute('position', new V.Float32BufferAttribute(pk, 3));
  h.setAttribute('uv', new V.Float32BufferAttribute(new Float32Array((pk.length / 3) * 2), 2));
  h.setIndex(pi);
  h.computeVertexNormals();
  k.put(M.dark, h, 0, 0, 0);
  for (const x of [-4.2, 0, 4.2]) {
   const p = f(Math.asin(x / 10.4), 0.9, 0.3);
   k.cyl(M.steel, p[0], p[1], p[2], 0.42, 0.42, 0.3, PI / 2, 0, 0, 12);
  }
  for (const e of [-1, 1])
   strap(
    k,
    M.leather,
    [
     [e * 9.3, -6.4, 1.4],
     [e * 7.6, -9.4, -1.5],
     [e * 3, -11.4, -4]
    ],
    0.6
   );
 }
};
// what is hard on a gas mask: the tin with its ribs, the brass round the windows, buckles
MAKE[6] = k => {
 const t = -0.12,
  G = PACKC;
 k.cyl(M.dark, 0, -7.1, -11, 2, 2.3, 1.6, PI / 2 + t, 0, 0, 24);
 k.cyl(G, 0, -7.45, -13.2, 3.1, 3.1, 3.4, PI / 2 + t, 0, 0, 30);
 for (const z of [-11.8, -13.2, -14.6]) k.put(G, new V.TorusGeometry(3.12, 0.2, 8, 32), 0, -7.45 + (z + 13.2) * -0.12, z, t, 0, 0);
 k.cyl(M.steel, 0, -7.66, -14.95, 2.7, 2.7, 0.16, PI / 2 + t, 0, 0, 28);
 for (let i = 0; i < 7; i++) {
  const a = (i / 6) * PI * 2,
   r = i ? 1.5 : 0;
  k.cyl(M.dark, cos(a) * r, -7.68 + sin(a) * r, -15.05, 0.42, 0.42, 0.1, PI / 2 + t, 0, 0, 10);
 }
 for (const e of [-1, 1]) {
  k.put(M.steel, new V.TorusGeometry(2.55, 0.32, 10, 34), e * 3.95, 0.2, -11.1, 0, -e * 0.12, 0);
  for (const y of [2.6, -3.8]) k.rb(M.steel, e * 7.6, y, -2.4, 0.5, 1.5, 1.2, 0.15);
 }
};
const C = {};
// a square of cloth folded to a triangle, tied behind the head and pulled up over the nose
function bandana(k, m) {
 const P = [],
  I = [],
  nu = 46,
  nv = 18,
  at = (u, v, o) => {
   const a = u * 2.75,
    ca = cos(a),
    fr = Math.max(0, ca),
    top = -0.9 + 0.9 * Math.exp(-(((u * 2.75) / 0.42) ** 2)) + 1.6 * smooth(1.2, 2.75, abs(a)),
    bot = lerp(-4.2, -13.4, Math.pow(Math.max(0, 1 - abs(u) * 1.35), 1.15)),
    y = lerp(top, bot, v),
    n = Math.exp(-((a / 0.3) ** 2)),
    lo = smooth(-6, -12, y),
    rx = 8.1 - 1.4 * lo + 0.35 * sin(a * 9 + v * 3) * v,
    rz = lerp(9.6, 9.5, fr) - 1.9 * lo * fr + n * 1.7 * (1 - smooth(-1, -6, y) * 0.75),
    pl = 0.28 * sin(v * 13 + abs(a) * 4.5) * (1 - n * 0.6) * smooth(0, 0.25, v) + 0.22 * sin(a * 17) * v * v;
   return [sin(a) * (rx + pl + o), y, -ca * (rz + pl + o) - (ca > 0 ? 0.6 : 0.2)];
  };
 for (const o of [0, 0.35]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(...at((i / nu) * 2 - 1, j / nv, 0.35 - o));
 const n = nu + 1,
  T = n * (nv + 1);
 for (let j = 0; j < nv; j++)
  for (let i = 0; i < nu; i++) {
   const a = j * n + i;
   I.push(a, a + 1, a + n, a + 1, a + n + 1, a + n, T + a, T + a + n, T + a + 1, T + a + 1, T + a + n, T + a + n + 1);
  }
 for (let i = 0; i < nu; i++)
  for (const j of [0, nv]) {
   const a = j * n + i;
   if (j) I.push(a, a + 1, T + a, a + 1, T + a + 1, T + a);
   else I.push(a, T + a, a + 1, a + 1, T + a, T + a + 1);
  }
 k.put(m, mesh_(P, I), 0, 0, 0);
 k.put(m, pillow(2.6, 2, 1.8, {e: 0.8}), 0, -2.2, 10.2);
 for (const e of [-1, 1]) k.put(m, pillow(1.7, 5, 0.6, {e: 0.6, s: e}), e * 1.1, -5, 10.3, 0, 0, e * 0.3);
}
/** what is on the head as a group in the body's bind pose: `K` gives the head's place and size, c the coat it goes with */
export function hatMesh(h, K, c) {
 if (!MAKE[h] && h === 6) return null;
 const g =
   C[h + 'h' + c] ||
   (C[h + 'h' + c] = (() => {
    const k = new HK(),
     q = new V.Group();
    MAKE[h]?.(k);
    if (h !== 6) bandana(k, WOOL[c]);
    k.done(q);
    return q;
   })()),
  o = new V.Group(),
  s = (K.hs * 0.01) / U;
 for (const m of g.children) {
  const q = new V.Mesh(m.geometry, m.material);
  q.castShadow = q.receiveShadow = true;
  o.add(q);
 }
 o.scale.setScalar(s);
 o.position.set(0, K.hd[0], -K.hd[1]);
 o.updateMatrix();
 const r = new V.Group();
 r.matrixAutoUpdate = false;
 r.add(o);
 return r;
}
// ---- what people carry on their body: rucksack, bedroll, satchel, straps, scarf. In metres, in the body's bind pose, front is -z ----
const mesh_ = (P, I, uv) => {
 const g = new V.BufferGeometry();
 g.setAttribute('position', new V.Float32BufferAttribute(P, 3));
 g.setAttribute('uv', new V.Float32BufferAttribute(uv || new Float32Array((P.length / 3) * 2), 2));
 g.setIndex(I);
 g.computeVertexNormals();
 return g;
};
/** a stuffed bag: corners round, sides swollen, cloth pulled into creases near the seams */
function pillow(w, h, d, o = {}) {
 const g = new V.SphereGeometry(1, 44, 30),
  p = g.attributes.position,
  e = o.e ?? 0.42,
  sd = o.s ?? 1,
  pw = (v, k) => Math.sign(v) * Math.pow(abs(v), k);
 for (let i = 0; i < p.count; i++) {
  let x = p.getX(i),
   y = p.getY(i),
   z = p.getZ(i);
  const rh = Math.hypot(x, z) || 1e-6,
   cx = pw(x / rh, e),
   cz = pw(z / rh, e),
   rr = Math.pow(rh, e * 0.8),
   yy = pw(y, e * 1.15);
  const k = 1 - (o.taper || 0) * yy * 0.5 - 0.05 * (o.sag || 0) * (1 - yy),
   cr = 1 + 0.022 * sin(y * 9 + x * 5 * sd + sd) * sin(x * 7 + sd * 3) + 0.012 * sin(y * 23 + z * 9);
  p.setXYZ(i, ((cx * rr * w) / 2) * k * cr, (yy * h) / 2, ((cz * rr * d) / 2) * k * cr);
 }
 g.computeVertexNormals();
 return g;
}
/** a flat strap that follows points with their outward direction */
function ribbon(L, w, t) {
 const N = L.length,
  P = [],
  I = [],
  d = new V.Vector3(),
  s = new V.Vector3(),
  a = new V.Vector3();
 for (let i = 0; i < N; i++) {
  const [q, o] = L[i];
  d.subVectors(L[Math.min(N - 1, i + 1)][0], L[Math.max(0, i - 1)][0]).normalize();
  s.crossVectors(d, o).normalize();
  a.crossVectors(s, d).normalize();
  for (const [u, v] of [
   [-w, -0.001],
   [-w, t * 0.8],
   [-w * 0.8, t],
   [w * 0.8, t],
   [w, t * 0.8],
   [w, -0.001]
  ])
   P.push(q.x + s.x * u + a.x * v, q.y + s.y * u + a.y * v, q.z + s.z * u + a.z * v);
 }
 for (let i = 0; i < N - 1; i++)
  for (let j = 0; j < 6; j++) {
   const p = i * 6 + j,
    q = i * 6 + ((j + 1) % 6);
   I.push(p, q, p + 6, q, q + 6, p + 6);
  }
 return mesh_(P, I);
}
/** a roll of cloth along x, pinched where the straps go round it, the end showing how it is wound */
function roll(k, m, x, y, z, len, r, pin, rx = 0, ry = 0, rz = 0) {
 const P = [],
  I = [],
  nu = 30,
  nv = 34;
 for (let j = 0; j <= nv; j++) {
  const u = (j / nv - 0.5) * len;
  let q = r;
  for (const s of pin) q -= r * 0.17 * Math.exp(-(((u - s) / 0.018) ** 2));
  q *= 1 - 0.12 * Math.pow(abs(u) / (len / 2), 8);
  for (let i = 0; i < nu; i++) {
   const a = (i / nu) * PI * 2,
    f = q * (1 + 0.03 * sin(a * 3 + u * 30) + 0.022 * sin(a * 8 + u * 14) * (1 - 0.3 * cos(u * 40)));
   P.push(u, cos(a) * f * 0.94, sin(a) * f);
  }
 }
 for (let j = 0; j < nv; j++)
  for (let i = 0; i < nu; i++) {
   const a = j * nu + i,
    b = j * nu + ((i + 1) % nu);
   I.push(a, b, a + nu, b, b + nu, a + nu);
  }
 const H = new V.Matrix4().makeRotationFromEuler(new V.Euler(rx, ry, rz)).setPosition(x, y, z);
 k.put(m, mesh_(P, I).applyMatrix4(H), 0, 0, 0);
 for (const e of [-1, 1]) {
  const L = [];
  for (let i = 0; i <= 70; i++) {
   const a = (i / 70) * PI * 7,
    q = r * 0.84 * (1 - i / 76);
   L.push(new V.Vector3(e * (len / 2 - 0.006 + (0.004 * i) / 70), cos(a) * q * 0.94, sin(a) * q));
  }
  k.put(m, new V.TubeGeometry(new V.CatmullRomCurve3(L), 130, r * 0.068, 5, false).applyMatrix4(H), 0, 0, 0);
  k.put(
   m,
   new V.CircleGeometry(r * 0.86, 20)
    .rotateY((e * PI) / 2)
    .translate(e * (len / 2 - 0.012), 0, 0)
    .applyMatrix4(H),
   0,
   0,
   0
  );
 }
 for (const s of pin)
  k.put(
   LTH,
   new V.TorusGeometry(r * 0.86, 0.006, 6, 28)
    .scale(1, 0.94, 1.9)
    .rotateY(PI / 2)
    .translate(s, 0, 0)
    .applyMatrix4(H),
   0,
   0,
   0
  );
}
/** kind of coat, the skinned geometry it goes on: where the cloth really is, so nothing floats or cuts in */
export function gearMesh(c, geo) {
 const g =
   C['g' + c] ||
   (C['g' + c] = (() => {
    const k = new Kit(),
     q = new V.Group(),
     p = geo.attributes.position,
     si = geo.attributes.skinIndex,
     sw = geo.attributes.skinWeight,
     W = [];
    for (let i = 0; i < p.count; i++) {
     let b = 0,
      m = 0;
     for (let j = 0; j < 4; j++) {
      const v = sw.getComponent(i, j);
      if (v > m) {
       m = v;
       b = si.getComponent(i, j);
      }
     }
     if (b < 2 || ((b === 4 || b === 7) && abs(p.getX(i)) < 0.185 && p.getY(i) > 1.36)) W.push(p.getX(i), p.getY(i), p.getZ(i));
    }
    const hit = (ox, oy, oz, dx, dy, dz, w = 0.02) => {
      const l = Math.hypot(dx, dy, dz);
      dx /= l;
      dy /= l;
      dz /= l;
      let t = 0;
      for (let i = 0; i < W.length; i += 3) {
       const x = W[i] - ox,
        y = W[i + 1] - oy,
        z = W[i + 2] - oz,
        s = x * dx + y * dy + z * dz;
       if (s <= t) continue;
       if ((x - dx * s) ** 2 + (y - dy * s) ** 2 + (z - dz * s) ** 2 < w * w) t = s;
      }
      return [new V.Vector3(ox + dx * (t + 0.002), oy + dy * (t + 0.002), oz + dz * (t + 0.002)), new V.Vector3(dx, dy, dz)];
     },
     lay = (L, w, t, m) => {
      const a = new V.CatmullRomCurve3(L.map(q => q[0])),
       b = new V.CatmullRomCurve3(L.map(q => q[1])),
       o = [];
      for (let i = 0; i <= 44; i++) o.push([a.getPoint(i / 44), b.getPoint(i / 44).normalize()]);
      k.put(m, ribbon(o, w, t), 0, 0, 0);
      return o;
     },
     back = y => hit(0, y, 0, 0, 0, 1, 0.05)[0].z,
     wool = WOOL[c];
    // the scarf: two loose turns round the neck and an end that hangs down
    {
     const y0 = 1.512;
     for (const [dy, r, tw, ph] of [
      [0, 0.03, 5, 0],
      [0.03, 0.027, -4, 2]
     ]) {
      const P = [],
       I = [],
       n = 60,
       m = 16;
      for (let i = 0; i <= n; i++) {
       const a = (i / n) * PI * 2,
        s = sin(a),
        o = cos(a),
        R0 = hit(0, y0 + dy, 0, s, 0.25, -o, 0.03)[0],
        rr = Math.min(0.128, Math.max(0.1, Math.hypot(R0.x, R0.z) + 0.006)),
        cx = s * rr * 1.02,
        cz = -o * rr * 1.03,
        yy = y0 + dy - 0.026 * o + 0.012 * sin(a * 2 + ph);
       for (let j = 0; j < m; j++) {
        const b = (j / m) * PI * 2,
         f = r * (1 + 0.16 * sin(b * 4 + a * tw + ph) + 0.07 * sin(b * 7 - a * 9) + 0.05 * sin(a * 13 + ph));
        P.push(cx + s * cos(b) * f * 0.72, yy + sin(b) * f, cz - o * cos(b) * f * 0.72);
       }
      }
      for (let i = 0; i < n; i++)
       for (let j = 0; j < m; j++) {
        const a = i * m + j,
         b = i * m + ((j + 1) % m);
        I.push(a, b, a + m, b, b + m, a + m);
       }
      k.put(wool, mesh_(P, I), 0, 0, 0);
     }
     const E = [],
      x0 = c % 2 ? -0.045 : 0.05,
      s = c % 2 ? -1 : 1;
     for (let i = 0; i <= 9; i++) {
      const y = 1.5 - i * 0.034;
      E.push(hit(x0 + s * i * 0.0035, y, 0, 0.04 * s, 0.05, -1, 0.024));
     }
     E[0][0].z -= 0.012;
     E[1][0].z -= 0.008;
     const a = new V.CatmullRomCurve3(E.map(q => q[0])),
      P = [],
      I = [],
      n = 30,
      m = 15;
     for (let i = 0; i <= n; i++) {
      const q = a.getPoint(i / n),
       w = 0.026 + 0.022 * smooth(0, 1, i / n);
      for (let j = 0; j < m * 2; j++) {
       const f = j < m,
        u = (f ? j / (m - 1) : 1 - (j - m) / (m - 1)) * 2 - 1,
        pl = 0.0065 * sin(u * 8 + i * 0.12) * (1 - (0.3 * i) / n);
       P.push(q.x + u * w, q.y - 0.004 * u * u, q.z - (f ? 0.0085 : 0.001) - pl - 0.004 * (1 - u * u));
      }
     }
     const M2 = m * 2;
     for (let i = 0; i < n; i++)
      for (let j = 0; j < M2; j++) {
       const a = i * M2 + j,
        b = i * M2 + ((j + 1) % M2);
       I.push(a, a + M2, b, b, a + M2, b + M2);
      }
     k.put(wool, mesh_(P, I), 0, 0, 0);
     const q = a.getPoint(1);
     for (let j = 0; j < 13; j++) {
      const u = j / 6 - 1;
      k.cyl(wool, q.x + u * 0.045, q.y - 0.016, q.z - 0.006 - 0.006 * sin(u * 8 + 3.6), 0.0016, 0.0022, 0.034, 0, 0, u * 0.06, 5);
     }
    }
    if (c !== 2) {
     // rucksack: main bag, lid with two buckles, a pocket in front and one at each side
     const z = back(1.25),
      bw = c === 3 ? 0.3 : 0.29,
      m = c === 1 ? PACKD : PACKC,
      Z = z + 0.075;
     k.put(m, pillow(bw, 0.4, 0.17, {taper: 0.1, s: 1 + c}), 0, 1.235, Z);
     k.put(m, pillow(bw * 1.02, 0.12, 0.19, {e: 0.5, s: 2 + c}), 0, 1.425, Z + 0.004);
     k.put(m, pillow(bw * 0.7, 0.19, 0.085, {e: 0.4, s: 3 + c}), 0, 1.17, Z + 0.1);
     k.put(m, pillow(bw * 0.72, 0.055, 0.095, {e: 0.5, s: 5}), 0, 1.262, Z + 0.102);
     for (const e of [-1, 1]) {
      k.put(m, pillow(0.075, 0.2, 0.12, {e: 0.5, s: 4 + e}), e * bw * 0.53, 1.17, Z);
      k.box(LTH, e * 0.062, 1.33, Z + 0.1, 0.022, 0.17, 0.004, -0.1);
      k.rb(M.steel, e * 0.062, 1.335, Z + 0.107, 0.031, 0.024, 0.006, 0.002, -0.1);
      k.box(LTH, e * 0.045, 1.235, Z + 0.152, 0.016, 0.075, 0.003);
      k.rb(M.steel, e * 0.045, 1.232, Z + 0.155, 0.024, 0.018, 0.005, 0.002);
     }
     k.put(LTH, new V.TorusGeometry(0.03, 0.006, 6, 16, PI), 0, 1.475, z + 0.03);
     if (c === 1) roll(k, ROLL, 0, 1.535, Z + 0.0, 0.44, 0.073, [-0.12, 0.12]);
     else roll(k, c ? PACKD : ROLL, 0, 1.0, Z + 0.01, 0.36, 0.055, [-0.1, 0.1]);
     if (c === 3) {
      k.cyl(M.steel, bw * 0.5 + 0.045, 1.16, Z + 0.09, 0.055, 0.062, 0.022, 0, PI / 2, PI / 2, 24);
      k.box(M.dark, bw * 0.5 + 0.05, 1.05, Z + 0.09, 0.012, 0.13, 0.018);
     }
     for (const e of [-1, 1]) {
      const L = [
       [new V.Vector3(e * 0.075, 1.43, z + 0.012), new V.Vector3(0, 0.4, 1).normalize()],
       hit(e * 0.085, 1.42, 0.0, 0, 1, 0.75, 0.024),
       hit(e * 0.09, 1.42, 0, 0, 1, 0.0, 0.024),
       hit(e * 0.092, 1.4, 0, 0, 1, -0.8, 0.024),
       hit(e * 0.09, 1.38, 0, e * 0.1, 0.2, -1, 0.024),
       hit(e * 0.09, 1.3, 0, e * 0.12, 0, -1, 0.024),
       hit(e * 0.09, 1.22, 0, e * 0.35, 0, -1, 0.024),
       hit(e * 0.05, 1.15, 0, e * 1, 0, -0.8, 0.024),
       hit(e * 0.04, 1.1, 0, e, 0, 0, 0.024),
       hit(e * 0.04, 1.07, 0, e, 0, 0.9, 0.024),
       [new V.Vector3(e * bw * 0.42, 1.07, z + 0.03), new V.Vector3(e * 0.6, 0, 0.8)]
      ];
      lay(L, 0.019, 0.006, LTH);
      const b = L[5][0];
      k.rb(M.steel, b.x, b.y, b.z - 0.006, 0.046, 0.024, 0.007, 0.003);
     }
     lay(
      [-1, -0.5, 0, 0.5, 1].map(u => hit(u * 0.09, 1.33, 0, u * 0.14, 0, -1, 0.024)),
      0.01,
      0.005,
      LTH
     );
    } else {
     // a satchel on one long strap, a tin bottle, a blanket rolled across the back
     const zb = back(1.3);
     roll(k, ROLL, -0.0, 1.31, zb + 0.052, 0.46, 0.05, [-0.14, 0.14], 0, 0, 0.72);
     const T = [
      [0.075, 1.42, 0, 0.25, 1, 0],
      [0.08, 1.4, 0, 0.1, 0.6, -1],
      [0.05, 1.32, 0, 0.1, 0, -1],
      [0, 1.23, 0, 0, 0, -1],
      [-0.06, 1.13, 0, -0.35, 0, -1],
      [-0.08, 1.04, 0, -1, 0, -0.5],
      [-0.08, 1.0, 0, -1, 0, 0.25],
      [-0.05, 1.08, 0, -0.4, 0, 1],
      [0.0, 1.2, 0, 0, 0, 1],
      [0.05, 1.33, 0, 0.1, 0, 1],
      [0.075, 1.42, 0, 0.2, 1, 0.5],
      [0.075, 1.42, 0, 0.25, 1, 0]
     ].map(a => hit(...a, 0.026));
     lay(T, 0.017, 0.005, LTH);
     const h = hit(-0.05, 0.93, 0, -1, 0, 0.25, 0.04)[0];
     k.put(PACKC, pillow(0.09, 0.2, 0.24, {e: 0.35, s: 2}), h.x - 0.04, 0.93, h.z);
     k.put(LTH, pillow(0.1, 0.12, 0.25, {e: 0.35, s: 3}), h.x - 0.044, 0.985, h.z);
     k.rb(M.steel, h.x - 0.096, 0.94, h.z, 0.006, 0.022, 0.03, 0.002);
     const b = hit(0.05, 0.95, 0, 1, 0, 0.3, 0.04)[0];
     k.cyl(M.steel, b.x + 0.034, 0.92, b.z, 0.038, 0.038, 0.15, 0, 0, 0, 20);
     k.cyl(M.steel, b.x + 0.034, 1.003, b.z, 0.014, 0.034, 0.02, 0, 0, 0, 18);
     k.cyl(M.dark, b.x + 0.034, 1.022, b.z, 0.015, 0.015, 0.02, 0, 0, 0, 14);
    }
    k.done(q);
    return q;
   })()),
  r = new V.Group();
 r.matrixAutoUpdate = false;
 for (const m of g.children) {
  const q = new V.Mesh(m.geometry, m.material);
  q.castShadow = q.receiveShadow = true;
  r.add(q);
 }
 return r;
}
