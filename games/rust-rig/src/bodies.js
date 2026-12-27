// Real car bodies: one curved skin with cut wheel arches, shut lines, a crease along the side, lids and wheel tubs.
// Every kind is a short list of real measurements (metres, ground y 0, nose at -z). Boxes, windows, hinges and lamps come from the same list.
import {sin, cos, hypot, PI, lerp, min, max, abs, smooth} from './core.js';
import {ST, tint, seq, spl, PIC} from './coach.js';
const cur = pts => {
 const S = spl(pts, 8);
 return z => {
  if (z <= S[0][0]) return S[0][1];
  for (let i = 1; i < S.length; i++)
   if (z <= S[i][0]) {
    const a = S[i - 1],
     b = S[i];
    return lerp(a[1], b[1], (z - a[0]) / (b[0] - a[0] || 1));
   }
  return S[S.length - 1][1];
 };
};
/* belt = height of the shoulder line, w = half width, cab = windows and roof, doors = [front edge, back edge] */
export const SPEC = {
 sedan: {
  belt: [
   [-2.44, 0.74],
   [-2.36, 0.83],
   [-2.1, 0.89],
   [-1.4, 0.94],
   [-0.95, 0.98],
   [0.4, 0.99],
   [1.4, 0.98],
   [2.0, 0.96],
   [2.32, 0.9],
   [2.42, 0.8]
  ],
  w: [
   [-2.44, 0.79],
   [-2.3, 0.88],
   [-1.9, 0.92],
   [-0.6, 0.935],
   [1.2, 0.935],
   [2.1, 0.905],
   [2.42, 0.82]
  ],
  sill: 0.31,
  wz: [-1.5, 1.42],
  R: [0.37, 0.39],
  Ra: 0.455,
  doors: [
   [-0.84, 0.28],
   [0.3, 1.0]
  ],
  cab: {zb: -0.98, zf: -0.4, zr: 0.86, ze: 1.36, yr: 1.47, wr: 0.66, posts: [0.29]},
  lamp: [
   [0.64, 0.71, 0.1],
   [0.42, 0.71, 0.1]
  ],
  face: 0.5,
  seats: [-0.38, 0.5, -0.05, 0.86],
  eng: -1.45,
  bump: 0.5,
  scoop: 0.02
 },
 muscle: {
  belt: [
   [-2.5, 0.7],
   [-2.42, 0.79],
   [-2.1, 0.86],
   [-1.4, 0.9],
   [-0.7, 0.93],
   [0.4, 0.94],
   [0.95, 1.0],
   [1.5, 1.03],
   [2.0, 1.0],
   [2.25, 0.93],
   [2.34, 0.84]
  ],
  w: [
   [-2.5, 0.8],
   [-2.36, 0.89],
   [-1.8, 0.94],
   [-0.6, 0.945],
   [0.4, 0.93],
   [1.35, 0.975],
   [2.0, 0.95],
   [2.34, 0.86]
  ],
  sill: 0.27,
  wz: [-1.55, 1.35],
  R: [0.37, 0.42],
  Ra: 0.47,
  doors: [[-0.62, 0.62]],
  cab: {zb: -0.72, zf: -0.14, zr: 0.74, ze: 1.5, yr: 1.36, wr: 0.64, posts: []},
  lamp: [
   [0.66, 0.66, 0.09],
   [0.46, 0.66, 0.09]
  ],
  face: 0.42,
  seats: [-0.38, 0.4, 0.12, 0.72],
  eng: -1.5,
  bump: 0.44,
  scoop: 0.1,
  black: 1,
  stripes: 1
 },
 estate: {
  belt: [
   [-2.4, 0.75],
   [-2.32, 0.84],
   [-2.05, 0.9],
   [-1.4, 0.95],
   [-0.95, 0.99],
   [0.4, 1.0],
   [1.6, 1.0],
   [2.3, 0.99],
   [2.42, 0.96]
  ],
  w: [
   [-2.4, 0.79],
   [-2.26, 0.88],
   [-1.85, 0.92],
   [-0.6, 0.93],
   [1.6, 0.93],
   [2.2, 0.915],
   [2.42, 0.87]
  ],
  sill: 0.33,
  wz: [-1.48, 1.4],
  R: [0.37, 0.39],
  Ra: 0.455,
  doors: [
   [-0.84, 0.24],
   [0.26, 0.97]
  ],
  cab: {zb: -0.98, zf: -0.42, zr: 2.08, ze: 2.36, yr: 1.5, wr: 0.7, posts: [0.25, 1.0]},
  lamp: [[0.6, 0.73, 0.115]],
  face: 0.5,
  seats: [-0.38, 0.52, -0.05, 0.82],
  eng: -1.45,
  bump: 0.52,
  wood: 1,
  scoop: 0.015,
  rackz: [0, 1.9]
 },
 hatch: {
  belt: [
   [-1.95, 0.74],
   [-1.87, 0.84],
   [-1.6, 0.91],
   [-1.1, 0.95],
   [-0.7, 0.98],
   [0.6, 0.99],
   [1.4, 0.98],
   [1.68, 0.93],
   [1.76, 0.85]
  ],
  w: [
   [-1.95, 0.72],
   [-1.8, 0.8],
   [-1.4, 0.85],
   [-0.4, 0.86],
   [0.9, 0.86],
   [1.5, 0.83],
   [1.76, 0.77]
  ],
  sill: 0.33,
  wz: [-1.2, 1.15],
  R: [0.36, 0.37],
  Ra: 0.43,
  doors: [[-0.6, 0.56]],
  cab: {zb: -0.72, zf: -0.26, zr: 1.22, ze: 1.7, yr: 1.5, wr: 0.64, posts: [0.6]},
  lamp: [[0.58, 0.74, 0.115]],
  face: 0.46,
  seats: [-0.34, 0.52, 0.06, 0.8],
  eng: -1.12,
  bump: 0.48,
  scoop: 0.02
 },
 jeep: {
  belt: [
   [-2.12, 1.08],
   [-2.07, 1.13],
   [-1.9, 1.16],
   [-1.2, 1.18],
   [-0.7, 1.19],
   [0.6, 1.19],
   [1.9, 1.19],
   [2.14, 1.18]
  ],
  w: [
   [-2.12, 0.84],
   [-2.02, 0.88],
   [-1.6, 0.9],
   [0.5, 0.9],
   [2.0, 0.9],
   [2.14, 0.88]
  ],
  sill: 0.56,
  wz: [-1.38, 1.32],
  R: [0.46, 0.48],
  Ra: 0.58,
  doors: [
   [-0.68, 0.28],
   [0.3, 0.74]
  ],
  square: 1,
  cab: {zb: -0.8, zf: -0.6, zr: 1.94, ze: 2.08, yr: 1.86, wr: 0.79, posts: [0.29, 0.76]},
  lamp: [[0.62, 0.95, 0.115]],
  face: 0.62,
  seats: [-0.4, 0.82, 0.0, 0.86],
  eng: -1.36,
  bump: 0.66,
  flare: 1,
  scoop: 0.012,
  rackz: [-0.3, 1.8],
  spare: 1
 },
 pickup: {
  belt: [
   [-2.5, 1.0],
   [-2.43, 1.08],
   [-2.2, 1.13],
   [-1.5, 1.18],
   [-0.95, 1.22],
   [0.4, 1.25],
   [1.6, 1.25],
   [2.46, 1.24],
   [2.52, 1.22]
  ],
  w: [
   [-2.5, 0.85],
   [-2.38, 0.91],
   [-1.9, 0.94],
   [-0.6, 0.945],
   [1.6, 0.95],
   [2.52, 0.93]
  ],
  sill: 0.53,
  wz: [-1.62, 1.5],
  R: [0.46, 0.5],
  Ra: 0.6,
  doors: [[-0.86, 0.42]],
  square: 1,
  cab: {zb: -1.0, zf: -0.52, zr: 0.36, ze: 0.5, yr: 1.86, wr: 0.73, posts: []},
  lamp: [[0.66, 0.88, 0.12]],
  face: 0.6,
  seats: [-0.42, 0.86, -0.1],
  eng: -1.5,
  bump: 0.64,
  scoop: 0.05,
  flare: 1,
  bed: [0.6, 0.9]
 },
 crew: {
  belt: [
   [-2.72, 1.02],
   [-2.65, 1.1],
   [-2.4, 1.15],
   [-1.7, 1.2],
   [-1.1, 1.24],
   [0.6, 1.27],
   [1.8, 1.28],
   [2.66, 1.27],
   [2.72, 1.25]
  ],
  w: [
   [-2.72, 0.87],
   [-2.6, 0.93],
   [-2.1, 0.96],
   [-0.6, 0.965],
   [1.8, 0.97],
   [2.72, 0.95]
  ],
  sill: 0.55,
  wz: [-1.8, 1.72],
  R: [0.47, 0.5],
  Ra: 0.6,
  doors: [
   [-1.0, 0.08],
   [0.1, 1.0]
  ],
  square: 1,
  cab: {zb: -1.16, zf: -0.72, zr: 1.0, ze: 1.12, yr: 1.9, wr: 0.75, posts: [0.09]},
  lamp: [[0.66, 0.9, 0.12]],
  face: 0.62,
  seats: [-0.42, 0.88, -0.24, 0.68],
  eng: -1.7,
  bump: 0.66,
  scoop: 0.05,
  flare: 1,
  bed: [1.22, 0.92]
 },
 box: {
  belt: [
   [-2.3, 1.04],
   [-2.24, 1.13],
   [-2.05, 1.18],
   [-1.5, 1.24],
   [-1.1, 1.3],
   [-0.6, 1.33],
   [0.36, 1.34]
  ],
  w: [
   [-2.3, 0.84],
   [-2.18, 0.9],
   [-1.8, 0.93],
   [-0.6, 0.95],
   [0.36, 0.95]
  ],
  sill: 0.56,
  wz: [-1.5, 1.75],
  R: [0.45, 0.47],
  Ra: 0.57,
  doors: [[-1.0, 0.1]],
  square: 1,
  cab: {zb: -1.2, zf: -0.72, zr: 0.12, ze: 0.24, yr: 2.0, wr: 0.77, posts: []},
  lamp: [[0.64, 0.9, 0.12]],
  face: 0.6,
  seats: [-0.44, 0.96, -0.26],
  eng: -1.55,
  bump: 0.64,
  scoop: 0.01,
  cargo: [0.46, 3.3, 0.98, 1.12, 3.2]
 },
 // a short school bus: rows of seats, a hatch in the roof for the gunner, the back door gone and the last rows out for cargo
 bus: {
  belt: [
   [-2.95, 1.06],
   [-2.88, 1.15],
   [-2.6, 1.21],
   [-2.0, 1.28],
   [-1.6, 1.36],
   [-1.34, 1.45],
   [-1.1, 1.49],
   [3.5, 1.49],
   [3.56, 1.48]
  ],
  w: [
   [-2.95, 0.84],
   [-2.82, 0.9],
   [-2.3, 0.94],
   [-1.5, 0.97],
   [-1.1, 1.02],
   [3.4, 1.02],
   [3.56, 0.99]
  ],
  sill: 0.56,
  wz: [-2.0, 1.8],
  R: [0.48, 0.5],
  Ra: 0.6,
  doors: [[-1.14, -0.38]],
  square: 1,
  cab: {zb: -1.36, zf: -1.14, zr: 3.42, ze: 3.5, yr: 2.52, wr: 0.93, posts: [-0.3, 0.46, 1.22, 1.98, 2.74]},
  lamp: [[0.64, 0.92, 0.13]],
  face: 0.62,
  seats: [-0.48, 1.1, -0.56],
  eng: -2.1,
  bump: 0.66,
  scoop: 0.02,
  rz: -0.25,
  load: 2.55,
  bus: 1
 }
};
const BUSC = {'#7a4326': {a: '#c78a14', b: '#c9bfa2', d: '#1b1a18'}, '#cfc6ad': {a: '#d8d0b8', b: '#8a2e1c', d: '#6a2a1a'}},
 got = {};
/** measured surfaces of one kind */
export function form(t) {
 if (got[t]) return got[t];
 const S = SPEC[t],
  belt = cur(S.belt),
  wid = cur(S.w),
  z0 = S.belt[0][0],
  z1 = S.belt[S.belt.length - 1][0],
  sill = S.sill,
  cr = S.crease ?? 0.66,
  sq = S.square ? 0.35 : 1;
 const arch = z => {
  let y = sill;
  S.wz.forEach((w, i) => {
   const d = abs(z - w);
   if (d < S.Ra) y = max(y, S.R[i] + Math.sqrt(S.Ra * S.Ra - d * d));
  });
  return y;
 };
 const X = (y, z) => {
  const b = belt(z),
   q = min(1, max(0, (y - sill) / (b - sill)));
  let x = wid(z) - (q < cr ? 0.085 * sq * ((cr - q) / cr) ** 1.8 : 0.06 * sq * ((q - cr) / (1 - cr)) ** 1.5);
  S.wz.forEach((w, i) => {
   const d = hypot(z - w, y - S.R[i]) - S.Ra;
   if (d > -0.03 && d < 0.2) x += 0.028 * Math.exp(-((d / 0.055) ** 2));
  });
  return x;
 };
 const C = S.cab;
 C.yb = belt((C.zb + C.ze) / 2) + 0.03;
 S.end = S.cargo ? S.cargo[1] : z1;
 C.wb = X(belt(0.2), 0.2) - 0.012;
 return (got[t] = {S, belt, wid, arch, X, z0, z1, sill});
}
export const winOf = t => {
 const C = form(t).S.cab;
 return {win: [C.yb, C.yr, C.wb, C.wr], winz: [C.zb, C.zf, C.yb + 0.01 + form(t).S.scoop]};
};
/** where feet rest, measured from the seat: low cars are sat in with the legs out in front */
export const feetOf = (t, s) => {
 const S = SPEC[t];
 return S ? [S.sill + 0.055 - s.y + 0.075, s.z < 0.4 ? -0.74 : -0.5] : null;
};
export const lampOf = t => {
 const F = form(t);
 return F.S.lamp.slice(0, 1).map(([x, y]) => [x, y, F.z0 - 0.1]);
};
export const boxOf = t => {
 const {S, z0, z1, sill, belt} = form(t),
  C = S.cab,
  w = max(...S.w.map(q => q[1])) + 0.02;
 if (S.bed) {
  const [b, f] = S.bed,
   y = belt(b) + 0.02;
  return [
   [-w, sill, z0 - 0.08, w, belt(-1) + 0.03, b],
   [-C.wr - 0.06, 0.9, lerp(C.zb, C.zf, 0.5), C.wr + 0.06, C.yr + 0.08, C.ze + 0.03],
   [-w, sill, b, w, f + 0.01, z1 + 0.08],
   [-w, f, b, -w + 0.12, y, z1],
   [w - 0.12, f, b, w, y, z1],
   [-w, f, z1 - 0.06, w, y, z1 + 0.05]
  ];
 }
 if (S.cargo) {
  const [a, b, f, q, h] = S.cargo;
  return [
   [-w, sill, z0 - 0.08, w, belt(-1) + 0.03, a],
   [-C.wr - 0.06, 0.9, lerp(C.zb, C.zf, 0.5), C.wr + 0.06, C.yr + 0.08, C.ze + 0.05],
   [-q, f - 0.2, a, q, f + 0.01, b],
   [-q, f, a, -q + 0.06, h, b],
   [q - 0.06, f, a, q, h, b],
   [-q, f, a, q, h, a + 0.06],
   [-q, h - 0.05, a, q, h + 0.02, b]
  ];
 }
 return [
  [-w, sill, z0 - 0.08, w, belt(-1) + 0.03, z1 + 0.08],
  [-C.wr - 0.06, 0.9, lerp(C.zb, C.zf, 0.5), C.wr + 0.06, C.yr + 0.08, lerp(C.zr, C.ze, 0.5)]
 ];
};
export const hingeOf = t => {
 const {S, X, belt, sill} = form(t),
  [a, b] = S.doors[0];
 let x = 9;
 for (const z of [a, (a + b) / 2, b]) x = min(x, X(sill, z), X(belt(z), z));
 return [a, b, sill + 0.05, max(belt(a), belt(b)), x - 0.03];
};
export const dimOf = t => {
 const {S, belt, z0, z1, wid, sill} = form(t),
  C = S.cab;
 return {
  f: z0 - 0.06,
  r: S.end + 0.04,
  x: wid(0) - 0.045,
  ry: C.yr + 0.09,
  rz: S.rz ?? (C.zf + C.zr) / 2 - 0.1,
  py: sill + (belt(0) - sill) * 0.42,
  door: (S.doors[0][0] + S.doors[0][1]) / 2,
  eng: [belt(S.eng) + 0.07 + S.scoop, S.eng],
  load: S.load
   ? [0, C.yr + 0.13, S.load]
   : S.bed
     ? [0.1, S.bed[1] + 0.02, z1 - 0.5]
     : S.cargo
       ? [0, S.cargo[4] + 0.03, 1.7]
       : t === 'hatch'
         ? [0, C.yr + 0.1, 0.42]
         : [0, S.rackz ? C.yr + 0.17 : belt(1.9) + 0.07, S.rackz ? 1 : 1.85],
  rack: S.rackz,
  post: S.bed ? [C.yr + 0.02, S.bed[0] + 0.14] : S.cargo ? [S.cargo[4], 1.1] : null
 };
};
export const kitOf = t => {
 const {S, belt, z0, z1, wid, sill} = form(t);
 return [
  z0 - 0.12,
  wid(z0 + 0.3) + 0.06,
  wid(0) + 0.05,
  sill + 0.08,
  belt(0) - 0.02,
  S.doors[0][0] - 0.02,
  min(z1 - 0.02, S.wz[1] - S.Ra - 0.03),
  sill + 0.14,
  S.end + 0.05
 ];
};
export function bodies(H) {
 const {cab, lamp, chair, grille, plate, spikes, under, handle} = H,
  out = {};
 const make = t => (k, g, Q) => {
  if (SPEC[t].bus) Q = {...Q, ...BUSC[Q.a]};
  const F = form(t),
   {S, belt, wid, arch, X, z0, z1, sill} = F,
   C = S.cab,
   A = tint(ST.paint, Q.a),
   B2 = tint(ST.paint, Q.b),
   D = tint(ST.paint, Q.d),
   B = ST.black,
   yb = C.yb;
  under(k, z0 + 0.2, S.end - 0.1, [S.wz[0], S.R[0], 0.62], [S.wz[1], S.R[1], 0.62], sill + 0.05);
  const zs = (a, b, st = 0.11) => {
   const L = seq(a, b, max(2, Math.round((b - a) / st)));
   S.wz.forEach(w => {
    for (let i = 0; i <= 12; i++) {
     const z = w - S.Ra * cos((i / 12) * PI);
     if (z > a + 0.008 && z < b - 0.008) L.push(z);
    }
    for (const e of [-1, 1]) {
     const z = w + e * (S.Ra + 0.008);
     if (z > a + 0.008 && z < b - 0.008) L.push(z);
    }
   });
   L.sort((p, q) => p - q);
   return L.filter((z, i) => !i || i === L.length - 1 || (z - L[i - 1] > 0.006 && L[L.length - 1] - z > 0.004));
  };
  const VS = [0, 0.12, 0.28, 0.42, 0.54, 0.62, 0.67, 0.74, 0.86, 1],
   ys = (q, z, lo) => max(lo, lerp(sill, belt(z), q));
  // the sides, one panel between two shut lines at a time
  const cuts = [z0, ...S.doors.flat(), z1],
   G = 0.006;
  k.mirror(() => {
   for (let i = 0; i < cuts.length - 1; i++) {
    let a = cuts[i],
     b = cuts[i + 1];
    if (b - a < 0.05) continue;
    const door = S.doors.some(d => d[0] === a && d[1] === b);
    a += i ? G : 0;
    b -= i < cuts.length - 2 ? G : 0;
    k.use(A);
    k.sheet(
     door ? seq(a, b, 9) : zs(a, b),
     VS,
     (z, q) => {
      const y = door ? lerp(sill + 0.055, belt(z), q) : ys(q, z, arch(z));
      return [X(y, z), y, z];
     },
     {t: 0.028, o: [1, 0, 0], in: ST.inner}
    );
    if (door) {
     k.use(A);
     k.sheet(
      seq(a, b, 3),
      [0, 1],
      (z, q) => {
       const y = lerp(sill - 0.01, sill + 0.045, q);
       return [X(y, z) - 0.004, y, z];
      },
      {t: 0.028, o: [1, 0, 0], in: B}
     );
     k.use(ST.chrome);
     handle(k, X(belt(b) - 0.14, b - 0.16) + 0.012, belt(b) - 0.14, b - 0.16);
    }
   }
   // dark behind the shut lines
   k.use(B);
   for (const z of S.doors.flat()) k.bx(X((sill + belt(z)) / 2, z) - 0.075, (sill + belt(z)) / 2, z, 0.03, belt(z) - sill - 0.06, 0.09, 0.005);
   // rolled lip and tub over every wheel
   S.wz.forEach((w, i) => {
    if (w > z1) return;
    const R = S.Ra,
     c = S.R[i],
     p = a => {
      const y = max(sill, c + sin(a) * R),
       z = w - cos(a) * R;
      return [X(y, z) + 0.004, y, z];
     };
    k.use(S.flare ? B : A);
    k.tube(seq(-0.12, PI + 0.12, 20).map(p), S.flare ? 0.034 : 0.014, 6);
    k.use(B);
    k.sheet(
     seq(0, PI, 14),
     seq(0, 1, 2),
     (a, v) => [lerp(X(c + sin(a) * R, w - cos(a) * R) - 0.03, 0.44, v), c + sin(a) * (R + 0.004), w - cos(a) * (R + 0.004)],
     {t: 0, o: q => [0, c - q[1], w - q[2]]}
    );
    if (S.flare)
     k.sheet(
      seq(0.05, PI - 0.05, 14),
      seq(0, 1, 3),
      (a, v) => {
       const [x, y, z] = p(a);
       return [x + 0.1 * v, y + 0.012 - 0.04 * v * v, z - cos(a) * 0.0];
      },
      {t: 0.014, o: [0, 1, 0]}
     );
   });
   // a bright strip along the shoulder
   k.use(S.black ? B : ST.chrome);
   k.tube(
    seq(S.doors[0][0] - 0.1, S.bed ? z1 - 0.04 : C.ze + 0.06, 10).map(z => [X(belt(z), z) - 0.004, belt(z) + 0.006, z]),
    0.011,
    5
   );
  });
  /* an open bed: rolled rails, inner walls, planks, wheel boxes, a tailgate with its chains */
  const bedOf = () => {
   const [b, f] = S.bed,
    L = seq(b, z1 - 0.03, 9),
    y = z => belt(z);
   k.use(A);
   k.mirror(() => {
    k.sheet(L, [0, 0.5, 1], (z, v) => [X(y(z), z) - 0.085 * v, y(z) + 0.018 * sin(v * PI), z], {t: 0, o: [0, 1, 0]});
    k.sheet(L, [0, 1], (z, v) => [X(y(z), z) - 0.085, lerp(y(z), f - 0.03, v), z], {t: 0, o: [-1, 0, 0]});
    const w = S.wz[1],
     c = S.R[1],
     R = S.Ra + 0.03;
    k.use(B2);
    k.sheet(seq(0.2, PI - 0.2, 12), seq(0, 1, 2), (a, v) => [lerp(X(y(w), w) - 0.08, 0.43, v), c + sin(a) * R, w - cos(a) * R], {
     t: 0,
     o: q => [0, q[1] - c, q[2] - w]
    });
    k.sheet(seq(0.2, PI - 0.2, 12), [0, 1], (a, v) => [0.43, lerp(c + sin(a) * R, f - 0.02, v), w - cos(a) * R], {t: 0, o: [-1, 0, 0]});
    k.use(ST.rusty);
    for (const z of [b + 0.3, z1 - 0.3]) k.bx(X(y(z), z) - 0.1, y(z) - 0.06, z, 0.03, 0.1, 0.08, 0.008);
    k.use(ST.iron);
    k.tube(
     [
      [X(y(z1), z1) - 0.1, y(z1) - 0.03, z1 - 0.24],
      [X(y(z1), z1) - 0.14, y(z1) - 0.13, z1 - 0.14],
      [X(y(z1), z1) - 0.12, y(z1) - 0.1, z1 - 0.03]
     ],
     0.009,
     5
    );
   });
   k.use(A);
   k.bx(0, (f + y(b)) / 2, b, X(y(b), b) * 1.86, y(b) - f + 0.06, 0.035, 0.008);
   k.use(ST.wood);
   for (let i = 0; i < 8; i++) k.bx(-0.75 + i * 0.2143, f, (b + z1) / 2, 0.198, 0.04, z1 - b - 0.03, 0.008);
   k.use(B);
   k.bx(0, f - 0.04, (b + z1) / 2, 1.78, 0.03, z1 - b - 0.02, 0.004);
   k.use(A);
   k.bx(0, (f + y(z1)) / 2 + 0.03, z1 - 0.02, X(y(z1), z1) * 1.9, y(z1) - f + 0.05, 0.035, 0.012);
   k.use(ST.chrome);
   k.bx(0, y(z1) - 0.08, z1 + 0.055, 0.2, 0.045, 0.03, 0.01);
   // the hoop behind the cab with its lamps, spare wheel, can
   const h = C.yr,
    x = C.wr + 0.02,
    z = b + 0.12;
   k.use(ST.iron);
   k.tube(
    [
     [-x, f, z],
     [-x, h - 0.05, z],
     [-x + 0.14, h + 0.13, z],
     [x - 0.14, h + 0.13, z],
     [x, h - 0.05, z],
     [x, f, z]
    ],
    0.04,
    9,
    {sm: 3}
   );
   k.mirror(() => {
    k.tube(
     [
      [x - 0.02, h - 0.05, z + 0.02],
      [x + 0.02, f + 0.04, z + 0.75]
     ],
     0.028,
     7
    );
    lamp(k, 0.4, h + 0.24, z - 0.02, 0.095, 1);
    lamp(k, 0.14, h + 0.24, z - 0.02, 0.095, 1);
   }, 1);
   H.jerry(k, -0.6, f + 0.02, z1 - 0.22);
  };
  /* a goods box on the frame: ribbed sheet, wooden floor, rolled door pushed up, light lamps at the back */
  const cargoOf = () => {
   const [a, b, f, w, h] = S.cargo,
    L = b - a,
    m = (a + b) / 2,
    V = ST.canvas;
   k.use(ST.frame);
   for (const x of [-0.42, 0.42]) k.bx(x, f - 0.16, m - 0.1, 0.1, 0.2, L + 0.1, 0.01);
   for (let i = 0; i < 5; i++) k.bx(0, f - 0.06, a + 0.15 + (i * (L - 0.3)) / 4, w * 1.9, 0.08, 0.08, 0.01);
   k.use(ST.wood);
   for (let i = 0; i < 9; i++) k.bx(-w + 0.14 + (i * (w * 2 - 0.28)) / 8, f, m, (w * 2 - 0.28) / 8 - 0.012, 0.045, L - 0.04, 0.006);
   k.mirror(() => {
    k.use(B2);
    k.bx(w - 0.02, (f + h) / 2, m, 0.025, h - f, L, 0.006);
    for (let i = 0; i < 9; i++) k.bx(w, (f + h) / 2, a + 0.18 + (i * (L - 0.36)) / 8, 0.03, h - f - 0.16, 0.05, 0.01);
    k.use(A);
    k.bx(w + 0.005, f + 0.03, m, 0.05, 0.12, L, 0.012);
    k.bx(w + 0.005, h - 0.03, m, 0.05, 0.1, L, 0.012);
    for (const z of [a + 0.02, b - 0.02]) k.bx(w, (f + h) / 2, z, 0.06, h - f + 0.06, 0.07, 0.015);
    k.use(D);
    k.bx(w + 0.012, f + (h - f) * 0.36, m, 0.012, 0.24, L - 0.12, 0.003);
    k.use(B);
    k.sheet(seq(0.15, PI - 0.15, 12), seq(0, 1, 2), (q, v) => [lerp(w - 0.02, w - 0.42, v), min(f - 0.03, S.R[1] + sin(q) * S.Ra), S.wz[1] - cos(q) * S.Ra], {
     t: 0.012,
     o: q => [0, q[1] - S.R[1], q[2] - S.wz[1]]
    });
    k.bx(w - 0.2, 0.5, S.wz[1] + 0.66, 0.36, 0.5, 0.02, 0.004);
    k.use(ST.iron);
    k.bx(w - 0.04, f - 0.3, (a + S.wz[1] - S.Ra) / 2, 0.03, 0.05, S.wz[1] - S.Ra - a - 0.1, 0.008);
    k.bx(w - 0.04, f - 0.45, (a + S.wz[1] - S.Ra) / 2, 0.03, 0.05, S.wz[1] - S.Ra - a - 0.1, 0.008);
    k.use(B);
    k.bx(w - 0.16, f - 0.22, b + 0.02, 0.26, 0.12, 0.04, 0.01);
    k.use(ST.redl, {gl: 3});
    k.bx(w - 0.16, f - 0.22, b + 0.045, 0.2, 0.08, 0.02, 0.006);
   }, 1);
   k.use(B2);
   k.bx(0, (f + h) / 2, a + 0.01, w * 2, h - f, 0.03, 0.006);
   k.bx(0, h, m, w * 2, 0.03, L, 0.008);
   k.use(A);
   k.bx(0, h - 0.02, a, w * 2, 0.09, 0.06, 0.015);
   k.bx(0, h - 0.05, b - 0.02, w * 2, 0.13, 0.07, 0.015);
   k.use(ST.steel);
   k.cyl(0, h - 0.17, b - 0.16, 0.1, 0.1, w * 1.86, 0, 0, PI / 2, 12);
   k.bx(0, h - 0.2, b - 0.05, w * 1.9, 0.1, 0.03, 0.012);
   k.use(ST.rope);
   k.tube(
    [
     [0.3, h - 0.24, b - 0.05],
     [0.31, h - 0.6, b - 0.04],
     [0.3, h - 0.95, b - 0.05]
    ],
    0.008,
    5
   );
   k.use(ST.steel);
   k.bx(0, 0.62, b + 0.1, w * 1.8, 0.12, 0.1, 0.02);
   for (const x of [-0.5, 0.5]) k.bx(x, 0.76, b + 0.04, 0.07, 0.3, 0.06, 0.01);
   k.use(ST.wood);
   k.bx(0, f + 0.2, a + 0.3, 1.1, 0.36, 0.4, 0.02);
   k.use(V);
   k.bx(0.5, f + 0.16, a + 0.75, 0.5, 0.28, 0.5, 0.08);
  };
  // lids: wing tops, the bonnet and the boot, with gaps you can see
  const crown = S.square ? 0.03 : 0.05,
   top = (u, z) => {
    const e = z < 0 ? smooth(z0, z0 + 0.35, z) : 1 - smooth(z1 - 0.3, z1, z);
    return belt(z) + crown * (1 - abs(u) ** 2.6) * (0.35 + 0.65 * e) + (z < 0 ? S.scoop * Math.exp(-((u / 0.34) ** 4)) * smooth(z0 + 0.25, z0 + 0.75, z) : 0);
   },
   lid = (a, b, n, u0, u1, m) => k.sheet(seq(u0, u1, m), seq(a, b, n), (u, z) => [u * X(belt(z), z), top(u, z), z], {t: 0.024, o: [0, 1, 0], in: ST.inner});
  const lids = (a, b, n) => {
   if (b - a < 0.06) return;
   k.use(A);
   lid(a, b, n, -1, -0.795, 3);
   lid(a, b, n, 0.795, 1, 3);
   lid(a, b, n, -0.783, 0.783, 12);
   k.use(B);
   for (const e of [-1, 1])
    k.tube(
     seq(a + 0.02, b - 0.02, 6).map(z => [e * 0.789 * X(belt(z), z), top(0.789, z) - 0.018, z]),
     0.012,
     4
    );
  };
  lids(z0, C.zb + 0.02, 16);
  if (S.bed) bedOf();
  else if (S.cargo) cargoOf();
  else if (!S.bus) lids(C.ze - 0.02, z1, 8);
  k.use(B);
  k.bx(0, belt(C.zb) + 0.025, C.zb + 0.03, C.wb * 1.86, 0.03, 0.1, 0.01);
  if (S.stripes) {
   k.use(B2);
   for (const e of [-1, 1]) {
    k.sheet(seq(0.07, 0.25, 2), seq(z0 + 0.03, C.zb - 0.04, 14), (u, z) => [e * u * 0.86, top(e * u, z) + 0.004, z], {t: 0, o: [0, 1, 0]});
    k.sheet(seq(0.07, 0.25, 2), seq(C.ze + 0.04, z1 - 0.03, 6), (u, z) => [e * u * 0.86, top(e * u, z) + 0.004, z], {t: 0, o: [0, 1, 0]});
   }
  } else if (S.wood) {
   k.mirror(() => {
    for (let i = 0; i < cuts.length - 1; i++) {
     const a = cuts[i] + 0.02,
      b = cuts[i + 1] - 0.02;
     if (b - a < 0.1) continue;
     k.use(ST.wood2);
     const lo = z => max(arch(z) + 0.03, lerp(sill, belt(z), 0.3));
     k.sheet(
      zs(a, b),
      [0, 0.5, 1],
      (z, q) => {
       const y = lerp(min(lo(z), lerp(sill, belt(z), 0.68)), lerp(sill, belt(z), 0.7), q);
       return [X(y, z) + 0.006, y, z];
      },
      {t: 0, o: [1, 0, 0]}
     );
    }
   });
  } else
   k.mirror(() => {
    k.use(D);
    for (let i = 0; i < cuts.length - 1; i++) {
     const a = cuts[i] + 0.02,
      b = cuts[i + 1] - 0.02;
     if (b - a < 0.1) continue;
     k.sheet(
      zs(a, b),
      [0, 1],
      (z, q) => {
       const y = max(arch(z) + 0.02, lerp(sill, belt(z), lerp(0.5, 0.6, q)));
       return [X(y, z) + 0.005, y, z];
      },
      {t: 0, o: [1, 0, 0]}
     );
    }
   });
  // ---- the bus: a tail with an open doorway, the door swung round to the side, warning lamps, rub rails, a stop arm, rows of seats, the hatch ----
  const busBack = () => {
   const w = X(1.2, z1),
    y0 = sill + 0.06,
    Y = C.yr,
    d = 0.5,
    fl = sill + 0.06;
   k.mirror(() => {
    k.use(A);
    k.sheet([d, (d + w) / 2, w], seq(y0, C.yb, 4), (x, y) => [x, y, z1 + 0.03 * (1 - (x / w) ** 4)], {t: 0.03, o: [0, 0, 1], in: ST.inner});
    k.use(B);
    k.tube(
     [
      [d, fl, z1 + 0.02],
      [d, Y - 0.08, z1 - 0.02]
     ],
     0.028,
     6
    );
    k.use(B);
    for (const [y, r, m, gl] of [
     [1.16, 0.085, ST.redl, 3],
     [0.94, 0.07, ST.amber, 4]
    ]) {
     k.use(B);
     k.cyl((d + w) / 2, y, z1 + 0.035, r + 0.02, r + 0.02, 0.03, PI / 2, 0, 0, 14);
     k.use(m, {gl});
     k.cyl((d + w) / 2, y, z1 + 0.055, r, r, 0.025, PI / 2, 0, 0, 14);
    }
    // four round warning lamps on every end, up under the roof
    for (const [z, s] of [
     [C.zf - 0.02, -1],
     [C.zr + 0.06, 1]
    ]) {
     k.use(A);
     k.bx(0.62, Y + 0.02, z, 0.6, 0.2, 0.12, 0.04);
     for (const [x, m] of [
      [0.76, ST.redl],
      [0.5, ST.amber]
     ]) {
      k.use(B);
      k.ring(x, Y + 0.02, z + s * 0.07, 0.08, 0.016, 0, 0, 0, 14, 5);
      k.use(m, {gl: 3});
      k.sph(x, Y + 0.02, z + s * 0.05, 0.07, 0.6, 10);
     }
    }
    // black rub rails along the whole side
    k.use(B);
    for (const y of [0.86, 1.12, 1.4])
     for (const [a, b] of [[-1.12 + 0.78, z1 - 0.02]]) {
      const L = seq(a, b, 16).filter(z => y > arch(z) + 0.03);
      if (L.length > 1) k.sheet(L, [0, 0.5, 1], (z, v) => [X(y, z) + 0.004 + 0.016 * sin(v * PI), y - 0.03 + 0.06 * v, z], {t: 0, o: [1, 0, 0]});
     }
   }, 1);
   // the back door, swung all the way round on its hinges
   k.use(A);
   k.bx(X(1.2, z1) + 0.05, 1.5, z1 - 0.44, 0.045, 1.7, 0.84, 0.02);
   k.use(B);
   k.bx(X(1.2, z1) + 0.075, 1.95, z1 - 0.44, 0.02, 0.6, 0.62, 0.01);
   k.use(ST.iron);
   for (const y of [0.9, 1.5, 2.1])
    k.tube(
     [
      [d, y, z1 + 0.04],
      [X(1.2, z1), y, z1 + 0.07],
      [X(1.2, z1) + 0.05, y, z1 - 0.05]
     ],
     0.016,
     6
    );
   k.use(ST.chrome);
   k.bx(X(1.2, z1) + 0.09, 1.45, z1 - 0.76, 0.03, 0.05, 0.14, 0.01);
   // the stop arm on the driver's side
   k.use(ST.iron);
   k.bx(-1.05, 1.24, -0.2, 0.04, 0.14, 0.1, 0.01);
   k.use(tint(ST.paint, '#a3170f'));
   k.cyl(-1.075, 1.24, 0.08, 0.22, 0.22, 0.016, 0, 0, PI / 2, 8);
   k.use(tint(ST.paint, '#d8d4c4'));
   k.bx(-1.088, 1.24, 0.08, 0.008, 0.07, 0.27, 0.003);
   // the floor, its middle strip, steps at the door
   k.use(ST.dash);
   k.bx(0, fl, (C.zb + z1) / 2, 1.86, 0.05, z1 - C.zb - 0.06, 0.006);
   k.use(B);
   k.bx(0, fl + 0.03, (C.zb + z1) / 2 + 0.3, 0.34, 0.012, z1 - C.zb - 0.9, 0.003);
   // boxes over the back wheels
   k.use(D);
   k.mirror(() => {
    const w = S.wz[1],
     c = S.R[1],
     R = S.Ra + 0.04;
    k.sheet(seq(0.2, PI - 0.2, 12), seq(0, 1, 2), (a, v) => [lerp(0.98, 0.42, v), c + sin(a) * R, w - cos(a) * R], {t: 0, o: q => [0, q[1] - c, q[2] - w]});
    k.sheet(seq(0.2, PI - 0.2, 12), [0, 1], (a, v) => [0.42, lerp(c + sin(a) * R, fl - 0.02, v), w - cos(a) * R], {t: 0, o: [-1, 0, 0]});
   });
   // the driver's guard rail, rows of seats
   k.use(ST.chrome);
   k.tube(
    [
     [-0.86, fl, -0.12],
     [-0.86, 1.55, -0.12],
     [-0.24, 1.55, -0.12],
     [-0.24, fl, -0.12]
    ],
    0.02,
    7,
    {sm: 2}
   );
   for (const z of [0.42, 1.1])
    for (const e of [-1, 1]) {
     if (z > 0.9 && 0) continue;
     const s = e > 0 ? ST.leather2 : ST.leather;
     k.use(s);
     k.bx(e * 0.56, 1.0, z, 0.66, 0.16, 0.44, 0.05, 0.05);
     k.bx(e * 0.56, 1.34, z + 0.26, 0.66, 0.62, 0.1, 0.05, 0.12);
     k.use(ST.chrome);
     k.tube(
      [
       [e * 0.24, 1.0, z + 0.22],
       [e * 0.24, 1.66, z + 0.3],
       [e * 0.86, 1.66, z + 0.3]
      ],
      0.016,
      6,
      {sm: 2}
     );
     k.use(ST.iron);
     for (const q of [-0.16, 0.16]) k.bx(e * 0.32, fl + 0.16, z + q, 0.04, 0.3, 0.04, 0.006);
    }
   // the gunner's stand: a crate on an iron frame under the hatch
   k.use(ST.iron);
   for (const x of [-0.3, 0.3])
    for (const q of [-0.28, 0.28])
     k.tube(
      [
       [x, fl, 1.86 + q],
       [x * 0.92, 1.5, 1.86 + q * 0.92]
      ],
      0.022,
      6
     );
   k.use(ST.wood);
   for (let i = 0; i < 4; i++) k.bx(-0.24 + i * 0.16, 1.52, 1.86, 0.145, 0.045, 0.66, 0.006);
   k.use(ST.steel);
   k.tube(
    [
     [0.34, fl, 1.5],
     [0.34, 1.5, 1.5]
    ],
    0.016,
    6
   );
   for (let i = 0; i < 3; i++)
    k.tube(
     [
      [0.34, 0.85 + i * 0.25, 1.5],
      [0.12, 0.85 + i * 0.25, 1.5],
      [0.12, fl, 1.5]
     ].slice(0, 2),
     0.014,
     5
    );
   k.use(ST.steel);
   for (const e of [-1, 1]) {
    k.bx(e * 0.43, Y + 0.12, 1.86, 0.06, 0.1, 0.92, 0.015);
    k.bx(0, Y + 0.12, 1.86 + e * 0.43, 0.92, 0.1, 0.06, 0.015);
   }
   k.use(ST.rubber || B);
   k.at(0, Y + 0.15, 1.4, 0.04, 0, 0, () => {
    k.use(A);
    k.bx(0, 0, -0.42, 0.84, 0.035, 0.8, 0.015);
    k.use(ST.iron);
    k.tube(
     [
      [-0.2, 0.03, -0.5],
      [-0.2, 0.08, -0.46],
      [-0.2, 0.08, -0.34],
      [-0.2, 0.03, -0.3]
     ],
     0.012,
     5
    );
   });
  };
  // nose and tail
  const end = (z, s, lo) => {
   k.use(A);
   k.sheet(
    seq(-1, 1, 12),
    seq(0, 1, 6),
    (u, v) => {
     const y = lerp(lo, top(u, z), v);
     return [u * X(max(sill, y), z), y, z + s * (0.035 * (1 - u * u) + 0.02 * sin(v * PI))];
    },
    {t: 0.028, o: [0, 0, s], in: ST.inner}
   );
  };
  end(z0, -1, sill + 0.06);
  if (S.bus) busBack();
  else end(z1, 1, S.cargo ? sill + 0.3 : sill + 0.06);
  const ly = S.lamp[0][1],
   gw = S.lamp[S.lamp.length - 1][0] - S.lamp[0][2] - 0.05,
   zf = z0 - 0.045;
  k.use(B);
  k.bx(0, ly, zf - 0.004, S.lamp[0][0] * 2 + S.lamp[0][2] * 2.7, S.lamp[0][2] * 2.6, 0.05, 0.02);
  k.use(S.square ? A : ST.chrome);
  if (S.square) for (let i = 0; i < 7; i++) k.bx(-0.36 + i * 0.12, ly - 0.04, zf - 0.03, 0.045, 0.3, 0.03, 0.012);
  else for (let i = 0; i < 5; i++) k.bx(0, ly - S.lamp[0][2] + 0.02 + (i * (S.lamp[0][2] * 2 - 0.04)) / 4, zf - 0.034, gw * 2, 0.012, 0.02, 0.004);
  k.mirror(() => {
   for (const [x, y, r] of S.lamp) lamp(k, x, y, zf - 0.03, r, 1);
  }, 1);
  if (!S.cargo && !S.bus)
   k.mirror(() => {
    const y = belt(z1) - 0.13,
     h = S.wood || S.square ? 0.22 : 0.1,
     w = S.wood || S.square ? 0.1 : 0.32;
    k.use(B);
    k.bx(X(y, z1) - w / 2 - 0.06, y - h * 0.1, z1 + 0.045, w + 0.03, h + 0.03, 0.03, 0.01);
    k.use(ST.redl, {gl: 3});
    k.bx(X(y, z1) - w / 2 - 0.06, y - h * 0.1, z1 + 0.062, w, h, 0.02, 0.006);
   }, 1);
  // bumpers wrap round the corners
  const bump = (z, s, y) => {
   k.use(S.black || S.square ? ST.iron : ST.chrome);
   const w = wid(z) + 0.03;
   if (S.square) {
    k.bx(0, y, z + s * 0.16, w * 2, 0.15, 0.1, 0.02);
   } else
    for (const dy of [-0.035, 0.035])
     k.tube(
      [
       [-w - 0.03, y + dy, z - s * 0.28],
       [-w + 0.03, y + dy, z + s * 0.02],
       [-w * 0.72, y + dy, z + s * 0.13],
       [w * 0.72, y + dy, z + s * 0.13],
       [w - 0.03, y + dy, z + s * 0.02],
       [w + 0.03, y + dy, z - s * 0.28]
      ],
      0.048,
      8,
      {sm: 4}
     );
   k.use(ST.iron);
   for (const x of [-0.42, 0.42]) k.bx(x, y, z + s * 0.05, 0.07, 0.09, 0.2, 0.01);
  };
  bump(z0, -1, S.bump - 0.02);
  if (!S.cargo) bump(z1, 1, S.bump + 0.02);
  plate(k, 'p1', S.cargo ? 0.3 : 0, S.bump + 0.17, S.end + (S.cargo ? 0.13 : 0.05), 0);
  // cabin
  cab(k, g, {...C, pr: 0.68, s: A, ...(S.bus ? {hatch: [0, 1.86, 0.42], gap: 0.5} : {}), roof: S.wood || S.stripes ? A : B2});
  k.use(B);
  k.bx(0, sill + 0.03, (C.zb + C.ze) / 2, wid(0) * 1.7, 0.05, C.ze - C.zb + 0.2, 0.01);
  const [sx, sy, sz, bz] = S.seats;
  chair(k, sx, sy - 0.04, sz + 0.02);
  chair(k, -sx, sy - 0.04, sz + 0.02, ST.canvas);
  if (!S.stripes && bz !== undefined) {
   k.use(ST.leather2);
   k.bx(0, sy - 0.08, bz + 0.03, 1.24, 0.2, 0.5, 0.06);
   k.bx(0, sy + 0.26, bz + 0.31, 1.24, 0.52, 0.16, 0.06, 0.2);
  }
  // the wall behind the pedals, the tunnel, three pedals, door pockets
  k.use(B);
  k.bx(0, (sill + yb) / 2, C.zb + 0.04, C.wb * 1.88, yb - sill, 0.04, 0.01);
  k.bx(0, sill + 0.12, C.zb + 0.12, C.wb * 1.84, 0.05, 0.34, 0.01, 0.75);
  k.use(ST.cloth);
  k.bx(0, sill + 0.12, (C.zb + S.seats[2]) / 2 + 0.15, 0.24, 0.18, S.seats[2] - C.zb + 0.5, 0.05);
  k.use(ST.iron);
  for (const x of [-0.1, 0.02, 0.14]) k.bx(sx + x, sill + 0.2, C.zb + 0.2, 0.06, 0.09, 0.02, 0.006, 0.5);
  k.tube(
   [
    [0, sill + 0.2, sz - 0.32],
    [0.01, sill + 0.42, sz - 0.36]
   ],
   0.011,
   6
  );
  k.use(B);
  k.sph(0.01, sill + 0.44, sz - 0.36, 0.03);
  const dz = C.zb + 0.26;
  k.use(ST.dash);
  k.bx(0, yb - 0.05, dz, C.wb * 1.84, 0.19, 0.3, 0.06);
  k.use(ST.face, {gl: 6});
  k.pic(sx, yb - 0.02, dz + 0.155, 0.15, 0.15, -0.2, 0, 0, PIC.g2);
  k.pic(sx + 0.18, yb - 0.02, dz + 0.155, 0.12, 0.12, -0.2, 0, 0, PIC.g0);
  k.mirror(() => {
   k.use(B);
   k.tube(
    [
     [C.wb - 0.01, yb + 0.05, C.zb + 0.12],
     [C.wb + 0.13, yb + 0.1, C.zb + 0.1]
    ],
    0.012,
    6
   );
   k.bx(C.wb + 0.16, yb + 0.13, C.zb + 0.1, 0.15, 0.1, 0.05, 0.02);
  });
  if (S.rackz) {
   const [a, b] = S.rackz,
    y = C.yr + 0.17;
   k.use(ST.iron);
   k.mirror(() =>
    k.tube(
     [
      [C.wr - 0.06, y - 0.1, a],
      [C.wr - 0.06, y, a + 0.05],
      [C.wr - 0.06, y, b - 0.05],
      [C.wr - 0.06, y - 0.1, b]
     ],
     0.016,
     6,
     {sm: 2}
    )
   );
   for (let i = 0; i < 5; i++)
    k.tube(
     [
      [-C.wr + 0.06, y, lerp(a + 0.1, b - 0.1, i / 4)],
      [C.wr - 0.06, y, lerp(a + 0.1, b - 0.1, i / 4)]
     ],
     0.012,
     5
    );
  }
  if (S.spare) k.at(0.18, 0.98, z1 + 0.2, 0, PI / 2, 0, () => H.wheel(k, 0.42, 0.24, {rim: 0.22, lug: 2, n: 22, nuts: 5}));
  return {sw: [sx, yb - 0.02, dz + 0.2], swr: -0.98, lampY: S.lamp[0][1]};
 };
 for (const t in SPEC) out[t] = make(t);
 return out;
}
