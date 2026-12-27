// Coachwork: the panel builder, surface shader, baked shading and dents shared by the truck and the cars.
// A Coach collects geometry for one mesh. Every vertex carries colour, edge wear, surface type, roughness, baked shade and a glow slot,
// so a whole vehicle body is one draw call.
import {V, sin, cos, hypot, min, max, abs, PI, clamp, lerp, atan2, sqrt, sign, vn, rng} from './core.js';
import {U, ren} from './look.js';
const v3 = (x = 0, y = 0, z = 0) => new V.Vector3(x, y, z),
 R = rng(303);
// ---- surface types: t = 0 paint, 1 steel, 2 wood, 3 rubber, 4 cloth and leather, 5 bright metal, 6 plastic, 7 lit face ----
const sty = (c, t, ro, w = 0) => ({
 c: new V.Color(c)
  .convertLinearToSRGB()
  .toArray()
  .map(q => (q * 255) | 0),
 t,
 ro,
 w
});
export const ST = {
 paint: sty('#1e6f60', 0, 0.42),
 paint2: sty('#8a8266', 0, 0.5),
 inner: sty('#2f4a44', 0, 0.6, 0.08),
 primer: sty('#5b3a2e', 0, 0.8, 0.12),
 red: sty('#7d2219', 0, 0.42),
 yellow: sty('#9a7322', 0, 0.45),
 olive: sty('#4a4c33', 0, 0.6),
 cream: sty('#a79f86', 0, 0.45),
 steel: sty('#4c4f52', 1, 0.5, 0.1),
 iron: sty('#33312f', 1, 0.68, 0.26),
 black: sty('#17181a', 1, 0.62, 0.06),
 frame: sty('#1b1b1c', 1, 0.7, 0.2),
 rusty: sty('#4a3a30', 1, 0.85, 0.55),
 chrome: sty('#a9adb0', 5, 0.2),
 worn: sty('#8b8d8c', 5, 0.38, 0.1),
 brass: sty('#9a7a3c', 5, 0.35),
 wood: sty('#6b4c30', 2, 0.8),
 wood2: sty('#54402c', 2, 0.85),
 wood3: sty('#7d6247', 2, 0.85),
 rubber: sty('#1b1b1c', 3, 0.86),
 leather: sty('#35241a', 4, 0.5),
 leather2: sty('#241a15', 4, 0.55),
 seam: sty('#7a6a50', 4, 0.85),
 cloth: sty('#4f4b39', 4, 0.95),
 canvas: sty('#5b5641', 4, 0.95),
 rope: sty('#7c6a49', 4, 0.95),
 foam: sty('#8f7338', 4, 1),
 tape: sty('#6d7072', 6, 0.4),
 dash: sty('#1a1b1d', 6, 0.62),
 dash2: sty('#26231f', 6, 0.7),
 plast: sty('#101113', 6, 0.45),
 bone: sty('#b3a88c', 6, 0.6),
 paper: sty('#a49a7c', 4, 0.95),
 bulb: sty('#8a8576', 7, 0.2),
 amber: sty('#8a4a12', 7, 0.25),
 redl: sty('#5a0f0a', 7, 0.25),
 face: sty('#080808', 7, 0.5)
};
export const tint = (s, c) => ({...s, c: sty(c, 0, 0).c});
const A = v3(),
 B = v3(),
 C_ = v3(),
 D_ = v3(),
 E = new V.Euler(),
 Qt = new V.Quaternion(),
 MX = new V.Matrix4(),
 ONE = v3(1, 1, 1);
// round the corners of a 2D loop
export const rl = (pts, r = 0.04, k = 3) => {
 const o = [],
  n = pts.length;
 for (let i = 0; i < n; i++) {
  const p = pts[i],
   a = pts[(i + n - 1) % n],
   b = pts[(i + 1) % n],
   la = hypot(a[0] - p[0], a[1] - p[1]),
   lb = hypot(b[0] - p[0], b[1] - p[1]),
   q = min(p[2] ?? r, la * 0.45, lb * 0.45);
  if (q < 0.002) {
   o.push([p[0], p[1]]);
   continue;
  }
  const s = [p[0] + ((a[0] - p[0]) / la) * q, p[1] + ((a[1] - p[1]) / la) * q],
   e = [p[0] + ((b[0] - p[0]) / lb) * q, p[1] + ((b[1] - p[1]) / lb) * q];
  for (let j = 0; j <= k; j++) {
   const t = j / k,
    u = 1 - t;
   o.push([u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[1] + t * t * e[1]]);
  }
 }
 return o;
};
export const spl = (pts, k = 4, closed = false) => {
 const n = pts.length,
  o = [],
  g = i => (closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]),
  m = closed ? n : n - 1;
 for (let i = 0; i < m; i++) {
  const a = g(i - 1),
   b = g(i),
   c = g(i + 1),
   d = g(i + 2);
  for (let j = 0; j < k; j++) {
   const t = j / k;
   o.push(
    b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))
   );
  }
 }
 if (!closed) o.push(pts[n - 1].slice());
 return o;
};
export const seq = (a, b, n) => Array.from({length: n + 1}, (_, i) => a + ((b - a) * i) / n);
const rayLoop = (cx, cy, dx, dy, L) => {
 let best = 0;
 for (let i = 0, n = L.length; i < n; i++) {
  const a = L[i],
   b = L[(i + 1) % n],
   ex = b[0] - a[0],
   ey = b[1] - a[1],
   dn = dx * ey - dy * ex;
  if (abs(dn) < 1e-9) continue;
  const t = ((a[0] - cx) * ey - (a[1] - cy) * ex) / dn,
   u = ((a[0] - cx) * dy - (a[1] - cy) * dx) / dn;
  if (t > best && u > -1e-6 && u < 1 + 1e-6) best = t;
 }
 return best;
};
export class Coach {
 constructor() {
  this.P = [];
  this.N = [];
  this.C = [];
  this.M = [];
  this.T = [];
  this.I = [];
  this.D = [];
  this.s = ST.steel;
  this.dn = 1;
  this.gl = 0;
  this.wear = 0;
  this.x = null;
 }
 use(s, o = {}) {
  this.s = s;
  this.gl = o.gl || 0;
  this.wear = o.w || 0;
  return this;
 }
 v(x, y, z, nx, ny, nz, w = 0, u = -1, v = -1) {
  if (this.x) {
   A.set(x, y, z).applyMatrix4(this.x);
   B.set(nx, ny, nz).transformDirection(this.x);
   x = A.x;
   y = A.y;
   z = A.z;
   nx = B.x;
   ny = B.y;
   nz = B.z;
  }
  const s = this.s;
  this.P.push(x, y, z);
  this.N.push(nx, ny, nz);
  this.C.push(s.c[0], s.c[1], s.c[2], (clamp(w + s.w + this.wear, 0, 1) * 255) | 0);
  this.M.push(s.t, (clamp(s.ro, 0, 1) * 255) | 0, 255, this.gl);
  this.T.push(u, v);
  this.D.push(this.dn);
  return this.P.length / 3 - 1;
 }
 t(a, b, c) {
  const p = this.P,
   n = this.N,
   A3 = a * 3,
   B3 = b * 3,
   C3 = c * 3,
   ux = p[B3] - p[A3],
   uy = p[B3 + 1] - p[A3 + 1],
   uz = p[B3 + 2] - p[A3 + 2],
   vx = p[C3] - p[A3],
   vy = p[C3 + 1] - p[A3 + 1],
   vz = p[C3 + 2] - p[A3 + 2],
   x = uy * vz - uz * vy,
   y = uz * vx - ux * vz,
   z = ux * vy - uy * vx;
  if (x * x + y * y + z * z < 1e-16) return;
  if (x * (n[A3] + n[B3] + n[C3]) + y * (n[A3 + 1] + n[B3 + 1] + n[C3 + 1]) + z * (n[A3 + 2] + n[B3 + 2] + n[C3 + 2]) < 0) this.I.push(a, c, b);
  else this.I.push(a, b, c);
 }
 q(a, b, c, d) {
  this.t(a, b, c);
  this.t(a, c, d);
 }
 at(x, y, z, rx, ry, rz, f) {
  const o = this.x,
   m = new V.Matrix4().compose(v3(x, y, z), new V.Quaternion().setFromEuler(new V.Euler(rx || 0, ry || 0, rz || 0)), ONE);
  this.x = o ? m.premultiply(o) : m;
  f(this);
  this.x = o;
  return this;
 }
 // build one side, get the other for free
 mirror(f, gs = 0) {
  const a = this.P.length / 3,
   i0 = this.I.length;
  f(this);
  const b = this.P.length / 3,
   i1 = this.I.length,
   k = b - a;
  for (let i = a; i < b; i++) {
   this.P.push(-this.P[i * 3], this.P[i * 3 + 1], this.P[i * 3 + 2]);
   this.N.push(-this.N[i * 3], this.N[i * 3 + 1], this.N[i * 3 + 2]);
   for (let j = 0; j < 4; j++) {
    this.C.push(this.C[i * 4 + j]);
    this.M.push(this.M[i * 4 + j] + (j === 3 && gs && this.M[i * 4] !== 2 && this.M[i * 4 + 3] ? gs : 0));
   }
   this.T.push(this.T[i * 2], this.T[i * 2 + 1]);
   this.D.push(this.D[i]);
  }
  for (let i = i0; i < i1; i += 3) this.I.push(this.I[i] + k, this.I[i + 2] + k, this.I[i + 1] + k);
  return this;
 }
 // box whose bevels catch the light. Large faces get an inner ring so wear stays near the edges
 bx(x, y, z, w, h, d, r = 0.008, rx = 0, ry = 0, rz = 0) {
  r = min(r, w * 0.4, h * 0.4, d * 0.4);
  return this.at(x, y, z, rx, ry, rz, () => {
   const H = [w / 2, h / 2, d / 2],
    F = [],
    K = [];
   for (let a = 0; a < 3; a++)
    for (const s of [-1, 1]) {
     const b = (a + 1) % 3,
      c = (a + 2) % 3,
      n = [0, 0, 0];
     n[a] = s;
     const e = min(H[b], H[c]) * 2 > 0.09 ? min(0.045, min(H[b], H[c]) * 0.35) : 0,
      mk = (sb, sc, i, wr) => {
       const p = [0, 0, 0];
       p[a] = s * H[a];
       p[b] = sb * (H[b] - r - i);
       p[c] = sc * (H[c] - r - i);
       return this.v(...p, ...n, wr);
      },
      S = [
       [-1, -1],
       [1, -1],
       [1, 1],
       [-1, 1]
      ];
     const f = S.map(([p, q]) => mk(p, q, 0, 0.42)),
      g = S.map(([p, q]) => mk(p, q, 0, 0.85));
     if (e) {
      const i = S.map(([p, q]) => mk(p, q, e, 0));
      for (let j = 0; j < 4; j++) this.q(f[j], f[(j + 1) % 4], i[(j + 1) % 4], i[j]);
      this.q(...i);
     } else this.q(...f);
     F[a * 2 + (s > 0 ? 1 : 0)] = g;
    }
   const at = (a, s, sb, sc) => F[a * 2 + (s > 0 ? 1 : 0)][sb < 0 ? (sc < 0 ? 0 : 3) : sc < 0 ? 1 : 2];
   for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3,
     c = (a + 2) % 3;
    for (const sb of [-1, 1]) for (const sc of [-1, 1]) this.q(at(b, sb, sc, -1), at(b, sb, sc, 1), at(c, sc, 1, sb), at(c, sc, -1, sb));
   }
   for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) this.t(at(0, i, j, k), at(1, j, k, i), at(2, k, i, j));
  });
 }
 // turned parts. pts = [radius, height] from bottom to top, axis y
 lathe(pts, n, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, o = {}) {
  return this.at(x, y, z, rx, ry, rz, () => {
   const m = pts.length,
    sg = [];
   for (let i = 0; i < m - 1; i++) {
    const dr = pts[i + 1][0] - pts[i][0],
     dh = pts[i + 1][1] - pts[i][1],
     l = hypot(dr, dh) || 1;
    sg.push([dh / l, -dr / l]);
   }
   const f = o.flip ? -1 : 1;
   for (let i = 0; i < m - 1; i++) {
    const j = i + 1,
     sm = (a, b) => (a && b && a[0] * b[0] + a[1] * b[1] > (o.cr ?? 0.55) ? [a[0] + b[0], a[1] + b[1]] : null),
     n0 = sm(sg[i - 1], sg[i]) || sg[i],
     n1 = sm(sg[i], sg[j]) || sg[i],
     w0 = pts[i][2] ?? 0,
     w1 = pts[j][2] ?? 0;
    let p0, p1;
    for (let k = 0; k <= n; k++) {
     const a = (k / n) * PI * 2,
      c = cos(a),
      s = sin(a),
      l0 = hypot(...n0),
      l1 = hypot(...n1),
      q0 = this.v(c * pts[i][0], pts[i][1], s * pts[i][0], (f * c * n0[0]) / l0, (f * n0[1]) / l0, (f * s * n0[0]) / l0, w0),
      q1 = this.v(c * pts[j][0], pts[j][1], s * pts[j][0], (f * c * n1[0]) / l1, (f * n1[1]) / l1, (f * s * n1[0]) / l1, w1);
     if (k) this.q(p0, q0, q1, p1);
     p0 = q0;
     p1 = q1;
    }
   }
  });
 }
 cyl(x, y, z, r0, r1, h, rx = 0, ry = 0, rz = 0, n = 12, b = 0.004) {
  b = min(b, h * 0.3, max(r0, r1) * 0.5);
  const g = r => max(0, r - b);
  return this.lathe(
   [
    [0, -h / 2],
    [g(r0), -h / 2, 0.5],
    [r0, -h / 2 + b, 0.9],
    [r1, h / 2 - b, 0.9],
    [g(r1), h / 2, 0.5],
    [0, h / 2]
   ],
   n,
   x,
   y,
   z,
   rx,
   ry,
   rz
  );
 }
 sph(x, y, z, r, sy = 1, n = 10, o = {}) {
  const p = [];
  const m = max(4, n >> 1),
   a0 = o.a0 ?? -PI / 2,
   a1 = o.a1 ?? PI / 2;
  for (let i = 0; i <= m; i++) {
   const a = lerp(a0, a1, i / m);
   p.push([max(0, cos(a) * r), sin(a) * r * sy]);
  }
  return this.lathe(p, n, x, y, z, o.rx || 0, o.ry || 0, o.rz || 0, {cr: -1, ...o});
 }
 // round bar along points
 tube(pts, r, n = 8, o = {}) {
  if (o.sm) pts = spl(pts, o.sm, o.closed);
  const m = pts.length,
   P = pts.map(p => v3(...p)),
   T_ = v3(),
   nr = v3(),
   bn = v3(),
   pt = v3(),
   rows = [];
  for (let i = 0; i < m; i++) {
   const a = P[o.closed ? (i + m - 1) % m : max(0, i - 1)],
    b = P[o.closed ? (i + 1) % m : min(m - 1, i + 1)];
   T_.subVectors(b, a).normalize();
   if (!i) {
    nr
     .set(abs(T_.y) > 0.9 ? 1 : 0, abs(T_.y) > 0.9 ? 0 : 1, 0)
     .cross(T_)
     .normalize();
   } else {
    Qt.setFromUnitVectors(pt, T_);
    nr.applyQuaternion(Qt);
    nr.addScaledVector(T_, -nr.dot(T_)).normalize();
   }
   pt.copy(T_);
   bn.crossVectors(T_, nr);
   const q = typeof r === 'function' ? r(i / (m - 1)) : r,
    row = [];
   for (let j = 0; j <= n; j++) {
    const a = (j / n) * PI * 2,
     c = cos(a),
     s = sin(a);
    row.push(
     this.v(
      P[i].x + (nr.x * c + bn.x * s) * q,
      P[i].y + (nr.y * c + bn.y * s) * q,
      P[i].z + (nr.z * c + bn.z * s) * q,
      nr.x * c + bn.x * s,
      nr.y * c + bn.y * s,
      nr.z * c + bn.z * s,
      o.w ?? 0.25
     )
    );
   }
   rows.push(row);
   if (!o.closed && (i === 0 || i === m - 1)) {
    const sg = i ? 1 : -1,
     c0 = this.v(P[i].x, P[i].y, P[i].z, T_.x * sg, T_.y * sg, T_.z * sg, 0.6),
     cr = [];
    for (let j = 0; j < n; j++) {
     const a = (j / n) * PI * 2,
      c = cos(a),
      s = sin(a);
     cr.push(
      this.v(P[i].x + (nr.x * c + bn.x * s) * q, P[i].y + (nr.y * c + bn.y * s) * q, P[i].z + (nr.z * c + bn.z * s) * q, T_.x * sg, T_.y * sg, T_.z * sg, 0.6)
     );
    }
    for (let j = 0; j < n; j++) this.t(c0, cr[j], cr[(j + 1) % n]);
   }
  }
  for (let i = 0; i < (o.closed ? m : m - 1); i++) {
   const a = rows[i],
    b = rows[(i + 1) % m];
   let sh = 0;
   if (o.closed && i === m - 1) {
    let bd = 1e9;
    for (let s = 0; s < n; s++) {
     const d = hypot(...[0, 1, 2].map(c => this.P[a[0] * 3 + c] - this.P[b[s] * 3 + c]));
     if (d < bd) {
      bd = d;
      sh = s;
     }
    }
   }
   for (let j = 0; j < n; j++) {
    const q = (j + sh) % n;
    this.q(a[j], a[j + 1], b[q + 1], b[q]);
   }
  }
  return this;
 }
 ring(x, y, z, R0, r, rx = 0, ry = 0, rz = 0, n = 20, k = 6, arc = PI * 2) {
  return this.at(x, y, z, rx, ry, rz, () => {
   const rows = [];
   for (let i = 0; i <= n; i++) {
    const a = (i / n) * arc,
     c = cos(a),
     s = sin(a),
     row = [];
    for (let j = 0; j <= k; j++) {
     const b = (j / k) * PI * 2,
      e = cos(b),
      f = sin(b);
     row.push(this.v(c * (R0 + r * e), s * (R0 + r * e), r * f, c * e, s * e, f, 0.25));
    }
    rows.push(row);
    if (i) for (let j = 0; j < k; j++) this.q(rows[i - 1][j], rows[i - 1][j + 1], row[j + 1], row[j]);
   }
  });
 }
 // curved sheet on a grid with real thickness and rolled edges. f(u,v) = [x,y,z]. o.o = a point or direction outside
 sheet(us, vs, f, o = {}) {
  const nu = us.length,
   nv = vs.length,
   t = o.t ?? 0.02,
   b = min(o.b ?? 0.007, t * 0.45),
   eu = (us[nu - 1] - us[0]) * 0.002,
   ev = (vs[nv - 1] - vs[0]) * 0.002,
   hint = o.o || [0, 1, 0],
   P = [],
   Nn = [];
  for (let i = 0; i < nu; i++)
   for (let j = 0; j < nv; j++) {
    const u = us[i],
     v = vs[j],
     p = f(u, v),
     a = f(i < nu - 1 ? u + eu : u, v),
     a2 = f(i ? u - eu : u, v),
     c = f(u, j < nv - 1 ? v + ev : v),
     c2 = f(u, j ? v - ev : v);
    A.set(a[0] - a2[0], a[1] - a2[1], a[2] - a2[2]);
    B.set(c[0] - c2[0], c[1] - c2[1], c[2] - c2[2]);
    C_.crossVectors(A, B);
    if (C_.lengthSq() < 1e-22) C_.set(...(typeof hint === 'function' ? hint(p) : hint));
    C_.normalize();
    const h = typeof hint === 'function' ? hint(p) : hint;
    if (C_.x * h[0] + C_.y * h[1] + C_.z * h[2] < 0) C_.negate();
    P.push(p);
    Nn.push([C_.x, C_.y, C_.z]);
   }
  const id = (i, j) => i * nv + j,
   front = [],
   back = [],
   st = this.s,
   wr = o.wr ?? 1;
  const edge = (i, j) => min(i ? 1e9 : 0, i < nu - 1 ? 1e9 : 0, j ? 1e9 : 0, j < nv - 1 ? 1e9 : 0) === 0;
  const E1 = (i, j) => {
   const p = P[id(i, j)],
    q = [0, 0, 0];
   const ad = a => {
    const l = hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]) || 1;
    for (let c = 0; c < 3; c++) q[c] += (p[c] - a[c]) / l;
   };
   /* where rows run together (a cut arch) look further in for a point that is really elsewhere */ const far = (m, n) => {
    for (let k = 1; k < n; k++) {
     const a = P[m(k)];
     if (abs(a[0] - p[0]) + abs(a[1] - p[1]) + abs(a[2] - p[2]) > 1e-4) return a;
    }
    return P[m(1)];
   };
   if (i === 0) ad(far(k => id(k, j), nu));
   if (i === nu - 1) ad(far(k => id(nu - 1 - k, j), nu));
   if (j === 0) ad(far(k => id(i, k), nv));
   if (j === nv - 1) ad(far(k => id(i, nv - 1 - k), nv));
   const l = hypot(...q) || 1;
   return q.map(c => c / l);
  };
  for (let i = 0; i < nu; i++)
   for (let j = 0; j < nv; j++) {
    const p = P[id(i, j)],
     n = Nn[id(i, j)];
    if (edge(i, j)) {
     const e = E1(i, j);
     front.push(this.v(p[0] - e[0] * b, p[1] - e[1] * b, p[2] - e[2] * b, ...n, 0.55 * wr));
    } else front.push(this.v(...p, ...n, i === 1 || j === 1 || i === nu - 2 || j === nv - 2 ? 0.12 * wr : 0));
   }
  for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv - 1; j++) this.q(front[id(i, j)], front[id(i + 1, j)], front[id(i + 1, j + 1)], front[id(i, j + 1)]);
  if (t > 0) {
   if (o.in) this.s = o.in;
   const inn = this.s;
   for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
     const p = P[id(i, j)],
      n = Nn[id(i, j)],
      e = edge(i, j) ? E1(i, j) : null,
      k = e ? b : 0;
     back.push(
      this.v(p[0] - n[0] * t - (e ? e[0] * k : 0), p[1] - n[1] * t - (e ? e[1] * k : 0), p[2] - n[2] * t - (e ? e[2] * k : 0), -n[0], -n[1], -n[2], e ? 0.4 : 0)
     );
    }
   for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv - 1; j++) this.q(back[id(i, j)], back[id(i + 1, j)], back[id(i + 1, j + 1)], back[id(i, j + 1)]);
   this.s = st;
   const L = [];
   for (let i = 0; i < nu - 1; i++) L.push([i, 0]);
   for (let j = 0; j < nv - 1; j++) L.push([nu - 1, j]);
   for (let i = nu - 1; i > 0; i--) L.push([i, nv - 1]);
   for (let j = nv - 1; j > 0; j--) L.push([0, j]);
   this.rim(
    L.map(([i, j]) => ({p: P[id(i, j)], n: Nn[id(i, j)], e: E1(i, j)})),
    t,
    b,
    wr,
    inn
   );
   this.s = st;
  }
  return this;
 }
 rim(L, t, b, wr = 1) {
  let p0 = null,
   first = null;
  const s = this.s;
  for (let i = 0; i <= L.length; i++) {
   const {p, n, e} = L[i % L.length],
    m = (k, d, nn, w) => this.v(p[0] + e[0] * k - n[0] * d, p[1] + e[1] * k - n[1] * d, p[2] + e[2] * k - n[2] * d, ...nn, w),
    r = [
     m(-b, 0, n, 0.95 * wr),
     m(0, b, e, 1 * wr),
     m(0, t - b, e, 0.7 * wr),
     m(
      -b,
      t,
      n.map(c => -c),
      0.6 * wr
     )
    ];
   if (p0) {
    this.q(p0[0], r[0], r[1], p0[1]);
    this.q(p0[1], r[1], r[2], p0[2]);
    this.q(p0[2], r[2], r[3], p0[3]);
   }
   p0 = r;
  }
 }
 // cut-out panel: a 2D loop (with one optional hole) laid on a surface map(u,v). Both must be star shaped seen from o.c
 panel(map, loop, o = {}) {
  const hole = o.hole,
   t = o.t ?? 0.03,
   b = min(o.b ?? 0.007, t * 0.45),
   src = hole || loop,
   c = o.c || src.reduce((a, p) => [a[0] + p[0] / src.length, a[1] + p[1] / src.length], [0, 0]),
   mx = o.max || 0.17,
   hint = o.o,
   st = this.s;
  let an = [...loop, ...(hole || [])].map(p => atan2(p[1] - c[1], p[0] - c[0])).sort((a, b) => a - b);
  an = an.filter((a, i) => !i || a - an[i - 1] > 0.004);
  const out = [];
  for (let i = 0; i < an.length; i++) {
   const a = an[i],
    e = i < an.length - 1 ? an[i + 1] : an[0] + PI * 2,
    ra = rayLoop(c[0], c[1], cos(a), sin(a), loop),
    n = clamp(Math.ceil(((e - a) * ra) / mx), 1, 8);
   for (let k = 0; k < n; k++) out.push(a + ((e - a) * k) / n);
  }
  an = out;
  const nr = v3(),
   N3 = (u, v) => {
    const e = 0.002,
     a = map(u + e, v),
     a2 = map(u - e, v),
     d = map(u, v + e),
     d2 = map(u, v - e);
    A.set(a[0] - a2[0], a[1] - a2[1], a[2] - a2[2]);
    B.set(d[0] - d2[0], d[1] - d2[1], d[2] - d2[2]);
    nr.crossVectors(A, B).normalize();
    if (nr.x * hint[0] + nr.y * hint[1] + nr.z * hint[2] < 0) nr.negate();
    return [nr.x, nr.y, nr.z];
   };
  const ray = an.map(a => {
    const dx = cos(a),
     dy = sin(a),
     ro = rayLoop(c[0], c[1], dx, dy, loop),
     ri = hole ? rayLoop(c[0], c[1], dx, dy, hole) : 0;
    return {dx, dy, ro, ri};
   }),
   Lm = max(...ray.map(r => r.ro - r.ri)),
   nk = clamp(Math.ceil((Lm - 0.07) / mx), 1, 9),
   fr = [];
  const rows = ray.map(r => {
   const L = r.ro - r.ri,
    b1 = min(b, L * 0.2),
    b2 = min(0.035, L * 0.3),
    D = [b1, b2];
   const e = hole ? L - b2 : L;
   for (let k = 1; k < nk; k++) D.push(lerp(b2, e, k / nk));
   D.push(e);
   if (hole) D.push(L - b1);
   return D.map((d, i) => {
    const q = r.ro - d,
     u = c[0] + r.dx * q,
     v = c[1] + r.dy * q,
     w = i === 0 || (hole && i === D.length - 1) ? 0.55 : i === 1 || (hole && i === D.length - 2) ? 0.1 : 0;
    return {p: map(u, v), n: N3(u, v), w};
   });
  });
  const emit = back => {
   const id = rows.map(r =>
    r.map(q =>
     back ? this.v(q.p[0] - q.n[0] * t, q.p[1] - q.n[1] * t, q.p[2] - q.n[2] * t, -q.n[0], -q.n[1], -q.n[2], q.w * 0.7) : this.v(...q.p, ...q.n, q.w)
    )
   );
   for (let i = 0; i < id.length; i++) {
    const a = id[i],
     d = id[(i + 1) % id.length];
    for (let k = 0; k < a.length - 1; k++) this.q(a[k], a[k + 1], d[k + 1], d[k]);
   }
  };
  emit(false);
  if (t > 0) {
   if (o.in) this.s = o.in;
   if (o.back !== false) emit(true);
   this.s = st;
   const R1 = (k, sg) =>
    ray.map((r, i) => {
     const q = sg > 0 ? r.ro : r.ri,
      u = c[0] + r.dx * q,
      v = c[1] + r.dy * q,
      p = map(u, v),
      n = N3(u, v),
      z = rows[i][k].p,
      e = [p[0] - z[0], p[1] - z[1], p[2] - z[2]],
      dn = e[0] * n[0] + e[1] * n[1] + e[2] * n[2];
     for (let j = 0; j < 3; j++) e[j] -= dn * n[j];
     const l = hypot(...e) || 1;
     return {p, n, e: e.map(q => q / l)};
    });
   this.rim(R1(0, 1), t, b);
   if (hole) this.rim(R1(rows[0].length - 1, -1), t, b);
  }
  return this;
 }
 bolt(x, y, z, nx, ny, nz, r = 0.012, n = 6) {
  A.set(nx, ny, nz).normalize();
  Qt.setFromUnitVectors(B.set(0, 1, 0), A);
  const e = new V.Euler().setFromQuaternion(Qt);
  return this.lathe(
   [
    [r, 0, 0.6],
    [r * 0.92, r * 0.55, 0.9],
    [r * 0.55, r * 0.8, 0.6],
    [0, r * 0.8]
   ],
   n,
   x,
   y,
   z,
   e.x,
   e.y,
   e.z,
   {cr: 0.8}
  );
 }
 rivets(a, b, n, nr, r = 0.011) {
  for (let i = 0; i < n; i++) {
   const t = n > 1 ? i / (n - 1) : 0.5;
   this.lathe(
    [
     [r, 0, 0.5],
     [r * 0.7, r * 0.5, 0.8],
     [0, r * 0.72, 0.5]
    ],
    6,
    lerp(a[0], b[0], t),
    lerp(a[1], b[1], t),
    lerp(a[2], b[2], t),
    ...eul(nr),
    {cr: -1}
   );
  }
  return this;
 }
 // flat picture from the atlas, w x h, facing +z before turning
 pic(x, y, z, w, h, rx, ry, rz, [u0, v0, u1, v1], n = 1) {
  return this.at(x, y, z, rx, ry, rz, () => {
   for (let i = 0; i < n; i++) {
    const a = i / n,
     b = (i + 1) / n,
     q = [
      [a, 0],
      [b, 0],
      [b, 1],
      [a, 1]
     ].map(([s, t]) => this.v((s - 0.5) * w, (t - 0.5) * h, 0, 0, 0, 1, 0, lerp(u0, u1, s), lerp(v1, v0, t)));
    this.q(...q);
   }
  });
 }
 disc(x, y, z, r, rx, ry, rz, [u0, v0, u1, v1], n = 24) {
  return this.at(x, y, z, rx, ry, rz, () => {
   const c = this.v(0, 0, 0, 0, 0, 1, 0, (u0 + u1) / 2, (v0 + v1) / 2);
   let p = null;
   for (let i = 0; i <= n; i++) {
    const a = (i / n) * PI * 2,
     q = this.v(cos(a) * r, sin(a) * r, 0, 0, 0, 1, 0, lerp(u0, u1, 0.5 + 0.5 * cos(a)), lerp(v1, v0, 0.5 + 0.5 * sin(a)));
    if (p !== null) this.t(c, p, q);
    p = q;
   }
  });
 }
 get tris() {
  return this.I.length / 3;
 }
 geo(ox = 0, oy = 0, oz = 0) {
  const g = new V.BufferGeometry(),
   n = this.P.length / 3,
   P = new Float32Array(this.P);
  for (let i = 0; i < n; i++) {
   P[i * 3] -= ox;
   P[i * 3 + 1] -= oy;
   P[i * 3 + 2] -= oz;
  }
  const a = (k, q) => g.setAttribute(k, q);
  a('position', new V.BufferAttribute(P, 3));
  a('normal', new V.BufferAttribute(new Float32Array(this.N), 3));
  a('aC', new V.BufferAttribute(new Uint8Array(this.C), 4, true));
  a('aM', new V.BufferAttribute(new Uint8Array(this.M), 4));
  a('aT', new V.BufferAttribute(new Float32Array(this.T), 2));
  a('aO', new V.BufferAttribute(new Float32Array(this.P), 3));
  g.setIndex(new V.BufferAttribute(n > 65535 ? new Uint32Array(this.I) : new Uint16Array(this.I), 1));
  g.computeBoundingSphere();
  g.boundingSphere.radius += 0.35;
  g.userData.D = new Uint8Array(this.D);
  return g;
 }
}
const eul = n => {
 A.set(...n).normalize();
 Qt.setFromUnitVectors(B.set(0, 1, 0), A);
 const e = new V.Euler().setFromQuaternion(Qt);
 return [e.x, e.y, e.z];
};
// ---- baked shade: march short rays through a coarse grid of the finished vehicle ----
const DIRS = (() => {
 const o = [],
  n = 15;
 for (let i = 0; i < n; i++) {
  const z = sqrt(1 - (i + 0.5) / n),
   r = sqrt(1 - z * z),
   a = i * 2.39996;
  o.push([r * cos(a), r * sin(a), z]);
 }
 return o;
})();
export function bake(list, o = {}) {
 const c = o.cell || 0.075,
  len = o.len || 0.95,
  lo = [1e9, 1e9, 1e9],
  hi = [-1e9, -1e9, -1e9];
 for (const k of list)
  for (let i = 0; i < k.P.length; i++) {
   const a = i % 3;
   lo[a] = min(lo[a], k.P[i]);
   hi[a] = max(hi[a], k.P[i]);
  }
 for (let a = 0; a < 3; a++) {
  lo[a] -= c * 2;
  hi[a] += c * 2;
 }
 const nx = Math.ceil((hi[0] - lo[0]) / c),
  ny = Math.ceil((hi[1] - lo[1]) / c),
  nz = Math.ceil((hi[2] - lo[2]) / c),
  g = new Uint8Array(nx * ny * nz),
  at = (x, y, z) => {
   const i = ((x - lo[0]) / c) | 0,
    j = ((y - lo[1]) / c) | 0,
    k = ((z - lo[2]) / c) | 0;
   return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? -1 : (k * ny + j) * nx + i;
  };
 for (const k of list) {
  if (k.noShade) continue;
  const P = k.P,
   I = k.I;
  for (let i = 0; i < I.length; i += 3) {
   const a = I[i] * 3,
    b = I[i + 1] * 3,
    d = I[i + 2] * 3,
    l = max(
     hypot(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]),
     hypot(P[d] - P[a], P[d + 1] - P[a + 1], P[d + 2] - P[a + 2]),
     hypot(P[d] - P[b], P[d + 1] - P[b + 1], P[d + 2] - P[b + 2])
    ),
    n = max(1, Math.ceil((l / c) * 1.2));
   for (let u = 0; u <= n; u++)
    for (let v = 0; v <= n - u; v++) {
     const s = u / n,
      t = v / n,
      q = 1 - s - t,
      e = at(P[a] * q + P[b] * s + P[d] * t, P[a + 1] * q + P[b + 1] * s + P[d + 1] * t, P[a + 2] * q + P[b + 2] * s + P[d + 2] * t);
     if (e >= 0) g[e] = 1;
    }
  }
 }
 const st = c * 1.15,
  ns = Math.ceil(len / st);
 for (const k of list) {
  const m = k.P.length / 3;
  for (let i = 0; i < m; i++) {
   const x = k.P[i * 3],
    y = k.P[i * 3 + 1],
    z = k.P[i * 3 + 2],
    a = k.N[i * 3],
    b = k.N[i * 3 + 1],
    d = k.N[i * 3 + 2];
   let tx = abs(b) < 0.9 ? -d : 0,
    ty = abs(b) < 0.9 ? 0 : d,
    tz = abs(b) < 0.9 ? a : -b;
   const tl = hypot(tx, ty, tz) || 1;
   tx /= tl;
   ty /= tl;
   tz /= tl;
   const bx = b * tz - d * ty,
    by = d * tx - a * tz,
    bz = a * ty - b * tx,
    x0 = x + a * c * 1.75,
    y0 = y + b * c * 1.75,
    z0 = z + d * c * 1.75;
   let oc = 0;
   for (const q of DIRS) {
    const dx = (tx * q[0] + bx * q[1] + a * q[2]) * st,
     dy = (ty * q[0] + by * q[1] + b * q[2]) * st,
     dz = (tz * q[0] + bz * q[1] + d * q[2]) * st;
    for (let s = 0; s < ns; s++) {
     const X = x0 + dx * s,
      Y = y0 + dy * s,
      Z = z0 + dz * s;
     if (Y < 0.02) {
      oc += 0.55 * (1 - s / ns);
      break;
     }
     const e = at(X, Y, Z);
     if (e < 0) continue;
     if (g[e]) {
      oc += 1 - (0.55 * s) / ns;
      break;
     }
    }
   }
   k.M[i * 4 + 2] = (clamp(1 - (oc / DIRS.length) * 1.02, 0.04, 1) * 255) | 0;
  }
 }
}
// ---- the surface shader ----
let env = null;
const envMap = () => {
 if (env || (!ren?.isWebGLRenderer && !ren?.getContext)) return env;
 const e = new V.Scene();
 e.add(
  new V.Mesh(
   new V.SphereGeometry(10, 32, 24),
   new V.ShaderMaterial({
    side: V.BackSide,
    uniforms: {tN: U.tN},
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform sampler2D tN;void main(){vec3 v=normalize(d);float a=atan(v.x,v.z);float n=texture2D(tN,vec2(a*.16,.3)).r*.6+texture2D(tN,vec2(a*.64,.7)).g*.4;float hill=.02+.16*n;
vec3 c=mix(vec3(.21,.24,.3),vec3(.028,.036,.055),smoothstep(0.,.6,v.y));c+=vec3(.1,.11,.13)*smoothstep(.45,.75,texture2D(tN,v.xz/(abs(v.y)+.25)*.09).r)*smoothstep(.05,.3,v.y);c=mix(c,vec3(.012,.013,.014),smoothstep(hill+.015,hill-.015,v.y));c=mix(c,vec3(.05,.042,.034),smoothstep(-.02,-.3,v.y));
c+=vec3(3.2,3.8,4.8)*smoothstep(.975,.99,dot(v,normalize(vec3(.5,.42,-.75))));gl_FragColor=vec4(c,1.);}`
   })
  )
 );
 const p = new V.PMREMGenerator(ren);
 env = p.fromScene(e, 0.012).texture;
 return env;
};
export const DIRT = {c: {value: new V.Color('#6b5236')}, a: {value: 0.35}, snow: {value: 0}}; // what the road throws up. Shared by every vehicle
export const NG = 16;
const VERT = s =>
 s
  .replace(
   '#include <common>',
   `#include <common>
attribute vec4 aC,aM;attribute vec2 aT;attribute vec3 aO;uniform float uEm[${NG}];varying vec4 vC,vK;varying vec3 vO,vQ;varying vec2 vT;varying float vG;`
  )
  .replace(
   '#include <begin_vertex>',
   `#include <begin_vertex>
vC=vec4(pow(aC.rgb,vec3(2.2)),aC.a);vK=vec4(aM.x,aM.y/255.,aM.z/255.,aM.w);vO=aO;vQ=normal;vT=aT;{int i=int(aM.w+.5);vG=aM.x>1.5&&aM.x<2.5?0.:uEm[i];if(i>0&&vG<-.5)transformed=vec3(0.);}`
  );
const HEAD = `#include <common>
varying vec4 vC,vK;varying vec3 vO,vQ;varying vec2 vT;varying float vG;uniform sampler2D tN,uAt;uniform vec3 uDC,uSeed;uniform float uDA,uSn,uWet,uRust,uChar,uDirt,uIn;uniform vec4 uDash,uEye,uWin,uPw;uniform vec3 uWz;uniform vec3 uKey;uniform vec2 uSt;float cH,cR,cM,cA;vec3 cE;
vec3 bmp(vec3 p,vec3 n,float h,float f){vec3 sx=dFdx(p),sy=dFdy(p),r1=cross(sy,n),r2=cross(n,sx);float d=dot(sx,r1)*f;vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*n-g);}`;
// uEye: whoever sits inside looks through a clear window. Bars and engines in front of the eye are left out, but only for them
const BODY = `if(uEye.w!=0.){vec3 q=vO-uEye.xyz;if(q.z<-.16){vec2 e=vec2(uWin.y-uWin.x,uWz.y-uWz.x);float a=(uEye.z-uWz.x)*e.x-(uEye.y-uWin.x)*e.y,b=(vO.z-uWz.x)*e.x-(vO.y-uWin.x)*e.y,t=a/max(a-b,1e-4);if(b<a&&t>0.&&t<1.35){vec3 h=uEye.xyz+q*t;float v=(h.y-uWin.x)/e.x;if(v>.07&&v<.95&&abs(h.x)<mix(uWin.z,uWin.w,v)-.055&&(vO.z>uWz.x-.12||vO.y>uWz.z))discard;}}}
{vec3 an=abs(vQ),px=dFdx(vO),py=dFdy(vO);vec2 q,dx,dy;if(an.x>an.y&&an.x>an.z){q=vO.zy;dx=px.zy;dy=py.zy;}else if(an.y>an.z){q=vO.xz;dx=px.xz;dy=py.xz;}else{q=vO.xy;dx=px.xy;dy=py.xy;}q+=uSeed.xy;
#define TN(s) textureGrad(tN,q*(s),dx*(s),dy*(s))
#define TA(a,b) textureGrad(tN,q*vec2(a,b),dx*vec2(a,b),dy*vec2(a,b))
vec4 n0=TN(.47),n1=TN(2.6),n2=TN(12.);float ty=floor(vK.x+.5),e=vC.a,ao=vK.z,up=clamp(vQ.y,0.,1.),side=1.-an.y,low=smoothstep(1.25,.45,vO.y);vec3 col=vC.rgb;float ro=vK.y,me=0.,h=0.;cE=vec3(0.);cA=ao;
vec3 rst=mix(vec3(.045,.017,.009),vec3(.23,.082,.028),clamp(n2.g*.75+n1.r*.7-.35,0.,1.));rst=mix(rst,vec3(.3,.15,.06),smoothstep(.6,.8,n1.b)*.5);
float w=e*.62+low*.17*ao+uRust+(n0.r-.5)*.85+(n1.g-.5)*.62+(n2.r-.5)*.3;
if(ty<.5){
 // a new coat of paint over the green, and stripes that follow the shape of the body
 if(uPw.w>.5)col=mix(col,uPw.rgb*(.92+.16*n0.b),step(distance(col,uKey),.07));
 {float fr=step(vO.z,-1.25),bk=step(4.02,vO.z),t=fr*uSt.x+bk*uSt.y;if(t>.5){float top=step(.45,vQ.y),sd=step(.6,an.x)*(1.-top),a=sd>.5?vO.z:vO.x,b=top>.5?vO.z*.9:vO.y,m=0.;vec3 s1=vec3(.62,.58,.47),s2=s1;
  if(t<1.5)m=sd>.5?step(abs(b-1.24),.05):step(abs(abs(a)-.2),.085);
  else if(t<2.5){m=sd+step(.6,an.z)>.5?step(abs(b-(fr>.5?1.02:1.2)),.075):0.;s1=vec3(.8,.8,.78);s2=vec3(.55,.02,.015);if(fract(a*2.2)<.5)s1=s2;}
  else if(t<3.5){m=1.-.0*sd;s1=fract((b+abs(a)*.8)*2.4)<.5?vec3(.62,.36,.03):vec3(.012);m=fr>.5?step(vO.z,-2.7):1.;}
  else{float z=vO.z+3.05,tr=abs(fract(a*3.4)-.5)*2.;m=step(vO.z,-2.7);s1=z+.0<-.34+.5*tr?vec3(.7,.68,.6):vec3(.3,.012,.01);if(top<.5)s1=vO.y>1.02+.12*tr?vec3(.7,.68,.6):vec3(.3,.012,.01);}
  col=mix(col,s1,m*(sd>.5&&fr>.5&&t>2.5?step(vO.z,-2.7):1.));if(t>1.5&&t<2.5)cE+=s1*m*.05;}}
 float d1=vT.x;vec4 tx=vec4(0.);if(d1>=0.){tx=texture2D(uAt,vT);col=mix(col,tx.rgb,tx.a*smoothstep(.95,.6,n1.g+n2.a*.3));}
 float fade=n0.g*.6+n1.r*.4;col*=.72+.5*fade;col=mix(col,vec3(dot(col,vec3(.33)))*1.35+.02,.26*up+.12*n0.b);
 float scr=smoothstep(.016,.004,abs(TA(.55,7.).r-.5))*smoothstep(.55,.7,n0.b+e*.3);col=mix(col,col*1.7+.03,scr*.5);
 float run=smoothstep(.56,.8,TA(4.6,.33).g+(n0.r-.5)*.5)*side;col=mix(col,vec3(.11,.045,.018),run*.42);
 float pr=smoothstep(.55,.57,w),ru=smoothstep(.62,.66,w),br=smoothstep(.93,1.02,e+(n2.b-.5)*.5)*(1.-low*.6);ro=mix(ro+.22*(n1.b-.4)+.1*run,.85,pr);col=mix(col,vec3(.2,.115,.085)*(.7+.6*n2.r),pr);col=mix(col,rst,ru);ro=mix(ro,.93,ru);h=-.0006*pr-.0007*ru+ru*n2.g*.0022+(1.-ru)*(n1.a-.5)*.00018;
 col=mix(col,vec3(.33,.33,.34),br*.75);me=br*.8;ro=mix(ro,.38,br*.8);}
else if(ty<1.5){me=.72;col*=.75+.55*n1.r;float ru=smoothstep(.5,.78,w);col=mix(col,rst,ru);me*=1.-ru;ro=mix(ro+.18*(n1.g-.5),.92,ru);float br=smoothstep(.85,1.05,e+(n2.b-.5)*.5);col=mix(col,vec3(.4,.4,.41),br*.6*(1.-ru*.6));h=ru*n2.g*.0016+n2.r*.0003;}
else if(ty<2.5){float ax=vK.w;vec3 o=vO+uSeed.zxy;vec2 g=ax<.5?vec2(o.x,o.y+o.z):ax<1.5?vec2(o.y,o.x+o.z):vec2(o.z,o.x+o.y);vec4 a=texture2D(tN,g*vec2(.4,6.)),b=texture2D(tN,g*vec2(1.6,21.));float gr=a.r*.55+b.g*.45;col*=.45+1.05*gr;col=mix(col,vec3(dot(col,vec3(.36)))*vec3(1.08,1.04,.96),.5*up+.2);float ck=smoothstep(.33,.24,b.r)*smoothstep(.4,.7,a.g+.15);col*=1.-.75*ck;col*=1.-.45*smoothstep(.5,.75,n0.r)*up;ro=.86;h=gr*.0022-ck*.003;col=mix(col,col*1.5+.02,e*.35);}
else if(ty<3.5){col*=.8+.5*n1.r;col=mix(col,vec3(.075,.072,.068),.35*n0.g+.25*e*n1.b);ro+=.1*n1.g;h=n2.a*.0004;}
else if(ty<4.5){float wv=n2.a;col*=.68+.45*n0.r+.35*(n1.r-.3);col=mix(col,col*.35,smoothstep(.58,.75,n0.b)*.6);if(ro<.8){float cr=smoothstep(.05,.0,abs(n1.g-.5))*.7;col=mix(col,col*1.9+.02,cr*.35+e*.3);h=-cr*.0009+n2.g*.0005;}else h=wv*.0011+n1.r*.002;}
else if(ty<5.5){me=1.;float pit=smoothstep(.6,.8,w+.18);ro+=.16*(n1.r-.3)+.12*(n2.r-.4);col*=.75+.35*n0.g;col=mix(col,rst,pit);me*=1.-pit;ro=mix(ro,.9,pit);h=pit*n2.g*.001;}
else if(ty<6.5){vec4 tx=vec4(0.);if(vT.x>=0.){tx=texture2D(uAt,vT);col=mix(col,tx.rgb,tx.a);}col*=.75+.45*n0.r;ro+=.2*(n1.r-.4);col=mix(col,col*1.8+.015,e*.3);h=n2.a*.00025;}
else{vec3 c=col;if(vT.x>=0.){vec4 tx=texture2D(uAt,vT);c=tx.rgb;col=c*.5;}cE=c*max(0.,vG);}
if(ty<6.5){float o=smoothstep(.16,.5,ao)*uDirt;float da=uDA*o*clamp(.75*low*(.35+n0.r)+.62*up*(.3+n1.r*.8)+.18*n0.g-.05-.35*side*(1.-low)+(ty>2.5&&ty<3.5?.35*n0.g+.1:0.),0.,.93);col=mix(col,uDC*(.6+.7*n1.g),da);ro=mix(ro,.95,da);me*=1.-da;h*=1.-da*.7;
 float mud=smoothstep(.62,.7,low*.62+n1.r*.3+n0.b*.32+uDA*.18-.1)*o*uDA*1.2;mud=min(mud,.95);col=mix(col,uDC*.42*(.6+.8*n2.r),mud);ro=mix(ro,.9,mud);me*=1.-mud;h+=mud*(.0012+.0018*n2.g);
 float sn=uSn*smoothstep(.45,.8,ao)*smoothstep(.55,.85,up*.95+(n0.r-.5)*.7+(n1.g-.5)*.4);if(uIn>.5&&abs(vO.x)<1.06&&vO.z<1.28&&vO.z>(vO.y<1.6?-1.34:-1.27)&&vO.y>.5&&vO.y<2.42)sn=0.;col=mix(col,vec3(.6,.66,.74)*(.85+.2*n2.r),sn);ro=mix(ro,.7,sn);me*=1.-sn;h+=sn*.004;}
if(uChar>0.){float k=uChar*clamp(.55+n0.r*.8,0.,1.);col=mix(col,mix(vec3(.012,.011,.01),vec3(.13,.07,.045),smoothstep(.5,.75,n1.r+.1)),k);ro=mix(ro,.95,k);me*=1.-k;}
float wt=uWet*smoothstep(.25,.6,ao);col*=1.-.35*wt*(ty<2.5||ty>3.5?1.:.3);ro=mix(ro,ro*.45+.03,wt*.8*(.4+up*.6));diffuseColor.rgb=col;cR=clamp(ro,.06,1.);cM=me;cH=h;}`;
const FRAG = s =>
 s
  .replace('#include <common>', HEAD)
  .replace('#include <map_fragment>', BODY)
  .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=cR;')
  .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=cM;')
  .replace('#include <normal_fragment_maps>', 'normal=bmp(-vViewPosition,normal,cH*smoothstep(26.,5.,length(vViewPosition)),faceDirection);')
  .replace(
   '#include <emissivemap_fragment>',
   `totalEmissiveRadiance+=cE;if(uDash.w>0.){vec3 l=uDash.xyz-vO;float d2=dot(l,l);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.66,.36)*uDash.w*max(0.,dot(normalize(vQ),normalize(l))*.7+.3)/(1.+d2*9.)*smoothstep(1.5,.4,sqrt(d2));}`
  )
  .replace(
   '#include <aomap_fragment>',
   'reflectedLight.indirectDiffuse*=cA*.95+.05;reflectedLight.indirectSpecular*=min(1.,cA*cA*1.25);reflectedLight.directDiffuse*=.45+.55*cA;reflectedLight.directSpecular=min(reflectedLight.directSpecular*(.3+.7*cA),vec3(mix(.07,.55,smoothstep(1.2,4.,length(vViewPosition)))));'
  );
let mats = [];
// one material per vehicle, one program for all of them
export function coachMat(o = {}) {
 const u = {
   uEm: {value: new Float32Array(NG)},
   tN: U.tN,
   uAt: {value: o.atlas || BLANK()},
   uDC: DIRT.c,
   uDA: DIRT.a,
   uSn: DIRT.snow,
   uWet: U.wet || {value: 0},
   uSeed: {value: v3(...(o.seed || [0, 0, 0]))},
   uRust: {value: o.rust || 0},
   uChar: {value: 0},
   uDirt: {value: o.dirt ?? 1},
   uIn: {value: o.cab || 0},
   uDash: {value: new V.Vector4(0, 1.4, -0.5, 0)},
   uWin: {value: new V.Vector4(...(o.win || [1, 2, 0.8, 0.7]))},
   uWz: {value: new V.Vector3(...(o.winz || [-0.9, -0.5, 1]))},
   uEye: {value: new V.Vector4(0, 0, 0, 0)},
   uPw: {value: new V.Vector4(0, 0, 0, 0)},
   uSt: {value: new V.Vector2(0, 0)},
   uKey: {value: v3(0.009, 0.16, 0.1165)}
  },
  m = new V.MeshStandardMaterial({color: '#fff', roughness: 1, metalness: 0, envMap: envMap()});
 m.onBeforeCompile = s => {
  Object.assign(s.uniforms, u);
  s.vertexShader = VERT(s.vertexShader);
  s.fragmentShader = FRAG(s.fragmentShader);
 };
 m.customProgramCacheKey = () => 'coach';
 m.u = u;
 mats.push(m);
 return m;
}
let blank;
const BLANK = () =>
 (blank ||= (() => {
  const t = new V.DataTexture(new Uint8Array(4), 1, 1);
  t.needsUpdate = true;
  return t;
 })());
// a lamp is a bulb in a mirror behind ribbed glass: hot in the middle, ribs around it, and dimmer when you stand beside the beam
// dirty glass. Outside it reflects, from the seats only the dirt shows. Slots work as in the body (below 0 = broken out)
export function glassMat(em, o = {}) {
 const u = {
   uEm: em,
   tN: U.tN,
   uAt: {value: BLANK()},
   uDC: DIRT.c,
   uDA: DIRT.a,
   uSn: DIRT.snow,
   uSeed: {value: v3(...(o.seed || [3, 1, 0]))},
   uChar: {value: 0},
   uRn: {value: v3(0, 0, 0)}
  },
  m = new V.MeshStandardMaterial({color: '#fff', roughness: 0.05, metalness: 0, transparent: true, depthWrite: false, side: V.DoubleSide, envMap: envMap()});
 m.onBeforeCompile = s => {
  Object.assign(s.uniforms, u);
  s.vertexShader = VERT(s.vertexShader);
  s.fragmentShader = s.fragmentShader
   .replace(
    '#include <common>',
    `#include <common>
varying vec4 vC,vK;varying vec3 vO,vQ;varying vec2 vT;varying float vG;uniform sampler2D tN;uniform vec3 uDC,uSeed;uniform vec3 uRn;uniform float uDA,uSn,uChar;float gD,gW;float rn_(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}`
   )
   .replace(
    '#include <map_fragment>',
    `{vec2 q=(abs(vQ.x)>.6?vO.zy:vO.xy)+uSeed.xy;vec4 a=texture2D(tN,q*.6),b=texture2D(tN,q*3.1),c=texture2D(tN,q*vec2(5.,.6));float e=vC.a;gD=clamp(.05+e*.55+.5*smoothstep(.45,.85,a.r*.6+b.g*.5+e*.4)*(.35+uDA)+.12*smoothstep(.6,.8,c.r),0.,.92);
if(vT.x>=0.){float g=9.;for(int i=0;i<2;i++){vec2 d=vT-vec2(i==0?.24:.70,-.06);float r=length(d*vec2(1.92,.96)),an=atan(d.x*1.92,d.y*.96);g=min(g,max(abs(r-.52)-.34,abs(an-(i==0?.12:.12))-.78));}gD*=mix(.22,1.35,smoothstep(-.012,.012,g+.01*(b.r-.5)));gD=min(gD+.05,.92);gD+=.25*smoothstep(.02,.0,abs(g-.01))*b.g;}
gD=max(gD,uChar*.85);diffuseColor.rgb=mix(vC.rgb*.12,uDC*.8*(.6+.6*b.r)*(1.-uChar),gD);diffuseColor.a=gl_FrontFacing?gD*.8+.1:gD*.42;gW=0.;
// rain on the pane. uRn: how hard it rains, how fast the wipers go (0 is parked), time. A drop shows again some time after the blade has passed it
if(vT.x>=0.){float full=1.,bl=0.;for(int i=0;i<2;i++){vec2 d=vT-vec2(i==0?.24:.70,-.06);float r=length(d*vec2(1.92,.96)),an=atan(d.x*1.92,d.y*.96),th=uRn.y>.01?.12+.78*cos(uRn.z*4.2):1.22,in_=step(abs(r-.52),.34);
 bl=max(bl,in_*smoothstep(.011,.006,abs(an-th)*r));bl=max(bl,step(r,.2)*smoothstep(.007,.004,abs(an-th)*r));if(in_>.5&&abs(an-.12)<.78&&uRn.y>.01){float ph=acos(clamp((an-.12)/.78,-1.,1.))/6.2832,now=fract(uRn.z*4.2/6.2832),ag=min(fract(now-ph),fract(now+ph));full=min(full,.04+.75*ag);}}
 vec2 w=vec2(vT.x*2.08,vT.y);for(int k=0;k<2;k++){float s=k==0?17.:34.;vec2 g=w*s;float col=floor(g.x);if(k==0)g.y+=uRn.z*(.15+.5*rn_(vec2(col,4.)))*step(.6,rn_(vec2(col,9.)));vec2 i=floor(g),f=fract(g)-.5;float h=rn_(i+float(k)*31.),rr=.12+.2*rn_(i+5.);vec2 o=f-(vec2(rn_(i+1.),rn_(i+2.))-.5)*(.9-2.*rr);float l=length(o*vec2(1.,.8))/rr,on=step(h,uRn.x*full*(k==0?.75:.95));
  float body=on*(1.-smoothstep(.75,1.,l));if(body>0.){float lit=smoothstep(-.6,.9,o.y/rr*-1.)*.9;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.12,.13)+vec3(.75,.8,.85)*pow(lit,2.5),body);diffuseColor.a=max(diffuseColor.a,body*(.22+.4*pow(lit,2.5)));gW=max(gW,body);}}
 if(bl>0.){diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.008),bl);diffuseColor.a=max(diffuseColor.a,bl*.97);gD=mix(gD,.9,bl);}}}`
   )
   .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.04,.8,gD);')
   .replace(
    '#include <emissivemap_fragment>',
    '{float nz=abs(normalize(vQ).z),fc=smoothstep(.45,.97,dot(normalize(vNormal),normalize(vViewPosition))),rib=.72+.28*sin(vO.x*190.),hot=smoothstep(.955,.998,nz),rim=smoothstep(.2,.6,nz);totalEmissiveRadiance+=max(0.,vG)*mix(.16,1.,fc)*(vec3(1.,.72,.4)*rib*(.16+.3*rim)+vec3(1.,.9,.7)*hot*1.1);}diffuseColor.a=min(1.,diffuseColor.a+max(0.,vG)*.4);'
   )
   .replace(
    '#include <opaque_fragment>',
    `if(!gl_FrontFacing)outgoingLight=min(reflectedLight.directDiffuse,vec3(.07))+reflectedLight.indirectDiffuse;else{float f=dot(reflectedLight.indirectSpecular+min(reflectedLight.directSpecular,vec3(.05)),vec3(.33));diffuseColor.a=clamp(diffuseColor.a+f*1.6,0.,1.);outgoingLight=(min(reflectedLight.directDiffuse,vec3(.07))+reflectedLight.indirectDiffuse+totalEmissiveRadiance)*1.+(min(reflectedLight.indirectSpecular,vec3(1.))+min(reflectedLight.directSpecular,vec3(.12)))/max(.2,diffuseColor.a);}
outgoingLight=min(outgoingLight-totalEmissiveRadiance,vec3(.04))+totalEmissiveRadiance;
#include <opaque_fragment>`
   );
 };
 m.customProgramCacheKey = () => 'coachglass';
 m.u = u;
 mats.push(m);
 return m;
}
// keep the reflections as bright as the place we are in. Once per frame
export const envLevel = k => {
 for (const m of mats) m.envMapIntensity = k;
};
// ---- dents: push the skin in and crumple it, then mend the normals of what moved ----
const dn = new Float32Array(3);
export function dentGeo(m, at, to, depth, o = {}) {
 const a = m.geometry.attributes,
  g = m.geometry,
  p = a.position.array,
  n = a.normal.array,
  p0 = m.p0,
  D = g.userData.D,
  RR = (o.r || 0.34) + depth * 1.9,
  cap = o.cap || 0.3;
 let any = false;
 const nv_ = p.length / 3,
  mv = m.mv || (m.mv = new Uint8Array(nv_));
 mv.fill(0);
 let dx = to.x - at.x,
  dy = to.y - at.y,
  dz = to.z - at.z;
 const l0 = hypot(dx, dy, dz) || 1;
 dx /= l0;
 dy /= l0;
 dz /= l0;
 for (let i = 0; i < nv_; i++) {
  if (!D[i]) continue;
  const j = i * 3,
   x = p0[j] - at.x,
   y = (p0[j + 1] - at.y) * 0.8,
   z = p0[j + 2] - at.z,
   l = x * x + y * y + z * z;
  if (l >= RR * RR) continue;
  const u = 1 - sqrt(l) / RR,
   k = u * sqrt(u) * depth * (0.5 + 1 * vn(p0[j] * 7 + p0[j + 1] * 10 + 40, p0[j + 2] * 7 + p0[j + 1] * 4 + 40));
  p[j] = clamp(p[j] + dx * k, p0[j] - cap, p0[j] + cap);
  p[j + 1] = clamp(p[j + 1] + dy * k, p0[j + 1] - cap, p0[j + 1] + cap);
  p[j + 2] = clamp(p[j + 2] + dz * k, p0[j + 2] - cap, p0[j + 2] + cap);
  mv[i] = 1;
  any = true;
 }
 if (!any) return false;
 const I = g.index.array,
  s = m.ns || (m.ns = new Float32Array(p.length));
 s.fill(0);
 for (let i = 0; i < I.length; i += 3) {
  const A = I[i],
   B = I[i + 1],
   C = I[i + 2];
  if (!(mv[A] | mv[B] | mv[C])) continue;
  const a3 = A * 3,
   b3 = B * 3,
   c3 = C * 3,
   ux = p[b3] - p[a3],
   uy = p[b3 + 1] - p[a3 + 1],
   uz = p[b3 + 2] - p[a3 + 2],
   vx = p[c3] - p[a3],
   vy = p[c3 + 1] - p[a3 + 1],
   vz = p[c3 + 2] - p[a3 + 2],
   x = uy * vz - uz * vy,
   y = uz * vx - ux * vz,
   z = ux * vy - uy * vx;
  for (const q of [a3, b3, c3]) {
   s[q] += x;
   s[q + 1] += y;
   s[q + 2] += z;
  }
 }
 for (let i = 0; i < nv_; i++)
  if (mv[i]) {
   const j = i * 3,
    l = hypot(s[j], s[j + 1], s[j + 2]);
   if (l < 1e-12) continue;
   const w = 0.75,
    x = lerp(m.n0[j], s[j] / l, w),
    y = lerp(m.n0[j + 1], s[j + 1] / l, w),
    z = lerp(m.n0[j + 2], s[j + 2] / l, w),
    k = hypot(x, y, z) || 1;
   n[j] = x / k;
   n[j + 1] = y / k;
   n[j + 2] = z / k;
  }
 a.position.needsUpdate = a.normal.needsUpdate = true;
 m.dented = true;
 return true;
}
export const dentable = m => {
 const a = m.geometry.attributes;
 m.p0 = a.position.array.slice();
 m.n0 = a.normal.array.slice();
 return m;
};
export const undentGeo = m => {
 if (!m.dented) return;
 const a = m.geometry.attributes;
 a.position.array.set(m.p0);
 a.normal.array.set(m.n0);
 a.position.needsUpdate = a.normal.needsUpdate = true;
 m.dented = false;
};
// ---- pictures: dials, plates, labels in one 1024 sheet ----
export const PIC = {};
export function atlas() {
 const S = 1024,
  c = document.createElement('canvas');
 c.width = c.height = S;
 const x = c.getContext('2d');
 x.clearRect(0, 0, S, S);
 const put = (n, px, py, w, h, f) => {
  x.save();
  x.translate(px, py);
  x.beginPath();
  x.rect(0, 0, w, h);
  x.clip();
  f(w, h);
  x.restore();
  PIC[n] = [px / S, py / S, (px + w) / S, (py + h) / S];
 };
 const names = [
  ['FUEL', 'E', 'F'],
  ['VOLT', '-', '+'],
  ['KM/H', '0', '70'],
  ['TEMP', 'C', 'H'],
  ['RAD', '', '!']
 ];
 names.forEach(([n, a, b], i) =>
  put('g' + i, 2 + i * 204, 2, 200, 200, w => {
   x.fillStyle = i === 4 ? '#0c1206' : '#0d0c0a';
   x.fillRect(0, 0, w, w);
   const m = w / 2,
    col = i === 4 ? '#a6d64a' : '#e9c48a';
   const gr = x.createRadialGradient(m, m, 10, m, m, m);
   gr.addColorStop(0, 'rgba(255,230,180,.10)');
   gr.addColorStop(1, 'rgba(0,0,0,.5)');
   x.fillStyle = gr;
   x.fillRect(0, 0, w, w);
   for (let q = 0; q <= 20; q++) {
    const t = 2.25 - q * 0.225,
     s = q % 5 ? 0.8 : 0.7,
     red = (i === 0 && q < 4) || ((i === 3 || i === 4) && q > 14);
    x.strokeStyle = red ? '#ff4a2a' : col;
    x.lineWidth = q % 5 ? 2.6 : 5.5;
    x.beginPath();
    x.moveTo(m - sin(t) * s * m, m - cos(t) * s * m);
    x.lineTo(m - sin(t) * 0.92 * m, m - cos(t) * 0.92 * m);
    x.stroke();
   }
   x.fillStyle = col;
   x.textAlign = 'center';
   x.font = '700 25px "Arial Narrow",Arial';
   x.fillText(n, m, w * 0.74);
   x.font = '700 23px Arial';
   x.fillText(a, w * 0.23, w * 0.85);
   x.fillText(b, w * 0.77, w * 0.85);
   if (i === 2) {
    x.font = '700 17px Arial';
    for (const [q, s] of [
     [0.286, 20],
     [0.571, 40],
     [0.857, 60]
    ]) {
     const t = 2.25 - q * 4.5;
     x.fillText(s, m - sin(t) * 0.55 * m, m - cos(t) * 0.55 * m + 6);
    }
   }
   if (i === 4) {
    for (let q = 0; q < 3; q++) {
     x.beginPath();
     x.moveTo(m, m * 0.66);
     x.arc(m, m * 0.66, 19, q * 2.094 - 0.52, q * 2.094 + 0.52);
     x.fill();
    }
    x.fillStyle = '#0c1206';
    x.beginPath();
    x.arc(m, m * 0.66, 5.5, 0, 7);
    x.fill();
   }
  })
 );
 const plate = (n, px, py, t, bg, fg) =>
  put(n, px, py, 250, 72, (w, h) => {
   x.fillStyle = bg;
   x.fillRect(0, 0, w, h);
   x.strokeStyle = fg;
   x.lineWidth = 4;
   x.strokeRect(6, 6, w - 12, h - 12);
   x.fillStyle = fg;
   x.font = '700 50px "Arial Narrow",Arial';
   x.textAlign = 'center';
   x.fillText(t, w / 2, h * 0.74);
   for (let i = 0; i < 160; i++) {
    x.fillStyle = `rgba(40,26,14,${R() * 0.6})`;
    x.beginPath();
    x.arc(R() * w, R() * h, R() * 4, 0, 7);
    x.fill();
   }
  });
 plate('p0', 2, 208, 'RR 4171', '#b9ac86', '#26231d');
 plate('p1', 256, 208, 'K 82 LTO', '#b7b9b2', '#1c2438');
 plate('p2', 510, 208, 'NVA 306', '#b3a67c', '#3a1512');
 plate('p3', 764, 208, 'D 1947', '#a9aca6', '#1e1e1e');
 const st = (n, px, py, w, h, t, c1, f) =>
  put(n, px, py, w, h, () => {
   x.fillStyle = c1;
   x.font = f;
   x.textAlign = 'center';
   t.split('\n').forEach((l, i, a) => x.fillText(l, w / 2, h / 2 + (((i - (a.length - 1) / 2) * h) / a.length) * 0.9 + (h / a.length) * 0.3));
   x.globalCompositeOperation = 'destination-out';
   for (let i = 0; i < 500; i++) {
    x.fillStyle = `rgba(0,0,0,${R()})`;
    x.beginPath();
    x.arc(R() * w, R() * h, R() * R() * 5, 0, 7);
    x.fill();
   }
   x.globalCompositeOperation = 'source-over';
  });
 st('stencil', 2, 290, 320, 120, 'NO RIDERS\nON STEPS', '#c9bfa0', '700 48px "Arial Narrow",Arial');
 st('num', 330, 290, 180, 120, '17', '#d3c7a4', '700 118px Impact,"Arial Narrow",Arial');
 st('fuelt', 520, 290, 240, 70, 'DIESEL ONLY', '#e0d6b4', '700 40px "Arial Narrow",Arial');
 st('x', 780, 290, 220, 220, 'X', '#8e1d12', '700 230px Impact,Arial');
 st('teeth', 2, 520, 480, 150, 'WWWWW', '#c8bda0', '700 170px Impact,Arial');
 st('van', 500, 520, 500, 150, 'BAKERY', '#8a4a22', 'italic 700 120px Georgia,serif');
 st('tally', 2, 680, 300, 120, '|||| |||| ||', '#c9bfa0', '700 90px Arial');
 put('radio', 320, 680, 300, 120, (w, h) => {
  x.fillStyle = '#0b0b0c';
  x.fillRect(0, 0, w, h);
  x.fillStyle = '#28220f';
  x.fillRect(70, 18, 160, 40);
  x.fillStyle = '#d8a94a';
  for (let i = 0; i < 15; i++) x.fillRect(78 + i * 10, 24, 2, i % 5 ? 9 : 18);
  x.fillRect(150, 22, 3, 32);
  x.font = '15px Arial';
  x.fillText('88  94  100  106', 88, 54);
  x.fillStyle = '#2f2f31';
  for (let i = 0; i < 5; i++) x.fillRect(78 + i * 30, 72, 24, 26);
  for (const q of [36, 264]) {
   x.beginPath();
   x.arc(q, 60, 24, 0, 7);
   x.fill();
  }
 });
 put('maw', 640, 850, 380, 150, (w, h) => {
  const lip = o => {
   x.beginPath();
   x.moveTo(6 + o, h * 0.34);
   x.quadraticCurveTo(w / 2, -6 + o * 1.2, w - 6 - o, h * 0.34);
   x.quadraticCurveTo(w * 0.9, h * 0.98 - o, w / 2, h - 4 - o);
   x.quadraticCurveTo(w * 0.1, h * 0.98 - o, 6 + o, h * 0.34);
   x.closePath();
  };
  lip(0);
  x.fillStyle = '#14100d';
  x.fill();
  lip(9);
  x.fillStyle = '#5a0f0b';
  x.fill();
  x.save();
  lip(9);
  x.clip();
  x.fillStyle = '#e2d6b4';
  for (let i = 0; i < 9; i++) {
   const a = 8 + (i * (w - 16)) / 9,
    b = a + (w - 16) / 9,
    m = (a + b) / 2,
    y = q => h * 0.34 - (1 - ((q - w / 2) / (w / 2)) ** 2) * h * 0.2,
    z = q => h - 10 - ((q - w / 2) / (w / 2)) ** 2 * h * 0.42;
   x.beginPath();
   x.moveTo(a + 1, y(a) - 12);
   x.lineTo(m + (R() - 0.5) * 10, y(m) + h * (0.3 + R() * 0.08));
   x.lineTo(b - 1, y(b) - 12);
   x.fill();
   x.beginPath();
   x.moveTo(a + 1, z(a) + 14);
   x.lineTo(m + (R() - 0.5) * 10, z(m) - h * (0.26 + R() * 0.08));
   x.lineTo(b - 1, z(b) + 14);
   x.fill();
  }
  x.restore();
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 260; i++) {
   x.fillStyle = `rgba(0,0,0,${R()})`;
   x.beginPath();
   x.arc(R() * w, R() * h, R() * R() * 6, 0, 7);
   x.fill();
  }
  x.globalCompositeOperation = 'source-over';
 });
 put('map', 2, 810, 260, 200, (w, h) => {
  x.fillStyle = '#b5a987';
  x.fillRect(0, 0, w, h);
  x.strokeStyle = 'rgba(60,70,50,.5)';
  for (let i = 0; i < 14; i++) {
   x.beginPath();
   x.moveTo(0, i * 16);
   for (let q = 0; q < 9; q++) x.lineTo(q * 33, i * 16 + sin(q * 1.3 + i * 0.7) * 14);
   x.stroke();
  }
  x.strokeStyle = '#8a2316';
  x.lineWidth = 4;
  x.beginPath();
  x.moveTo(20, 180);
  x.bezierCurveTo(90, 150, 90, 70, 240, 24);
  x.stroke();
  x.strokeStyle = 'rgba(0,0,0,.25)';
  x.lineWidth = 2;
  for (const q of [87, 173]) {
   x.beginPath();
   x.moveTo(q, 0);
   x.lineTo(q, h);
   x.stroke();
  }
 });
 put('photo', 270, 810, 120, 150, (w, h) => {
  x.fillStyle = '#c9c2ae';
  x.fillRect(0, 0, w, h);
  x.fillStyle = '#6d7a80';
  x.fillRect(10, 10, 100, 100);
  x.fillStyle = '#5b5038';
  x.fillRect(10, 78, 100, 32);
  x.fillStyle = '#2a2420';
  for (const [a, b, s] of [
   [42, 50, 11],
   [68, 56, 9],
   [84, 68, 6]
  ]) {
   x.beginPath();
   x.arc(a, b, s * 0.6, 0, 7);
   x.fill();
   x.fillRect(a - s * 0.7, b + s * 0.5, s * 1.4, s * 2.6);
  }
 });
 st('numd', 430, 830, 180, 120, '17', '#26221c', '700 112px Impact,"Arial Narrow",Arial');
 const t = new V.CanvasTexture(c);
 t.colorSpace = V.SRGBColorSpace;
 t.anisotropy = 8;
 t.flipY = false;
 return t;
}
