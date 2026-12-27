// The mutants that are not people (strays, diggers), and what the new kinds carry: light, throat, lamp post, sign, moving earth.
import {V, G, sin, cos, atan2, hypot, min, max, abs, PI, sqrt, floor, exp, clamp, lerp, smooth, ease, wrap, rng} from './core.js';
import {scene} from './look.js';
import {ground, collide} from './world.js';
import {sculpt, sickSkin, noise3 as n3} from './body.js';
const v3 = (x = 0, y = 0, z = 0) => new V.Vector3(x, y, z),
 NB = 16,
 ID = new V.Matrix4(),
 ax = (a, b, h) => {
  const o = [];
  for (let v = a; v < b + h; v += h) o.push(v);
  return o;
 };
// points: 0 hips 1 chest 2 head 3-5 6-8 front legs 9-11 12-14 back legs to the hock, 15 16 back paws, 17 neck root 18 tail 19 nose. third number is forward
const BK = {
 stray: {
  pts: [
   [0, 0.61, -0.3],
   [0, 0.6, 0.2],
   [0, 0.8, 0.6],
   [-0.105, 0.58, 0.24],
   [-0.125, 0.35, 0.15],
   [-0.12, 0.05, 0.25],
   [0.105, 0.58, 0.24],
   [0.125, 0.35, 0.15],
   [0.12, 0.05, 0.25],
   [-0.085, 0.59, -0.35],
   [-0.12, 0.37, -0.22],
   [-0.11, 0.2, -0.48],
   [0.085, 0.59, -0.35],
   [0.12, 0.37, -0.22],
   [0.11, 0.2, -0.48],
   [-0.11, 0.045, -0.42],
   [0.11, 0.045, -0.42],
   [0, 0.67, 0.36],
   [0, 0.44, -0.68],
   [0, 0.74, 0.84]
  ],
  h: 0.0135,
  low: 0.034,
  box: [0.25, 1.02, -0.95, 0.72],
  rate: [5.2, 2.3],
  rad: [0.11, 0.13, 0.07],
  stride: 0.62,
  lift: 0.13
 },
 digger: {
  pts: [
   [0, 0.34, -0.55],
   [0, 0.4, 0.25],
   [0, 0.36, 0.92],
   [-0.27, 0.36, 0.42],
   [-0.5, 0.36, 0.5],
   [-0.6, 0.09, 0.72],
   [0.27, 0.36, 0.42],
   [0.5, 0.36, 0.5],
   [0.6, 0.09, 0.72],
   [-0.19, 0.28, -0.6],
   [-0.36, 0.26, -0.42],
   [-0.4, 0.12, -0.66],
   [0.19, 0.28, -0.6],
   [0.36, 0.26, -0.42],
   [0.4, 0.12, -0.66],
   [-0.42, 0.05, -0.55],
   [0.42, 0.05, -0.55],
   [0, 0.4, 0.58],
   [0, 0.2, -1.05],
   [0, 0.27, 1.24]
  ],
  h: 0.025,
  low: 0.06,
  box: [0.86, 0.95, -1.42, 1.12],
  rate: [6, 3.4],
  rad: [0.28, 0.32, 0.18],
  stride: 0.4,
  lift: 0.12
 }
};
BK.dog = {...BK.stray, pts: BK.stray.pts.map(q => [...q]), rad: [0.12, 0.14, 0.075]};
BK.dog.pts[2] = [0, 0.86, 0.56];
BK.dog.pts[19] = [0, 0.805, 0.79];
BK.dog.pts[17] = [0, 0.68, 0.35];
BK.dog.pts[18] = [0, 0.62, -0.72];
const SEG = [
 [0, 1],
 [1, 17],
 [2, 19],
 [2, 19],
 [17, 2],
 [3, 4],
 [4, 5],
 [6, 7],
 [7, 8],
 [9, 10],
 [10, 11],
 [11, 15],
 [12, 13],
 [13, 14],
 [14, 16],
 [0, 18]
]; // bone = from point to point
const shapeStray = (K, cap, ell) => {
 const P = K.pts,
  S = {mat: 0};
 ell([0, 0.6, 0.17], [0.108, 0.15, 0.23], {b: 1, b2: 0, m: 0.25, k: 0.05});
 ell([0, 0.52, 0.24], [0.075, 0.1, 0.15], {b: 1, k: 0.05});
 cap([0, 0.63, -0.3], [0, 0.63, 0.05], 0.064, 0.08, {b: 0, b2: 1, m: 0.4, k: 0.06});
 cap([0, 0.58, -0.12], [0, 0.57, -0.3], 0.05, 0.055, {b: 0, k: 0.05});
 ell([0, 0.61, -0.34], [0.095, 0.085, 0.1], {b: 0, k: 0.05});
 // the neck is wrong: thick, lumped, one side worse
 cap(P[17], [0, 0.78, 0.55], 0.092, 0.07, {b: 4, b2: 1, m: 0.25, k: 0.05});
 ell([0.055, 0.69, 0.45], [0.08, 0.1, 0.095], {b: 4, b2: 1, m: 0.3, k: 0.03});
 ell([-0.05, 0.64, 0.42], [0.055, 0.06, 0.07], {b: 4, b2: 1, m: 0.4, k: 0.03});
 ell([0.02, 0.6, 0.38], [0.06, 0.07, 0.06], {b: 1, b2: 4, m: 0.4, k: 0.035});
 ell([0.085, 0.76, 0.5], [0.035, 0.04, 0.045], {b: 4, k: 0.02});
 // skull, muzzle, the lip torn off one side
 ell([0, 0.815, 0.6], [0.066, 0.06, 0.09], {b: 2, k: 0.02});
 cap([0, 0.8, 0.65], [0, 0.765, 0.83], 0.046, 0.029, {b: 2, k: 0.02, s: [0.92, 1, 1]});
 for (const s of [-1, 1]) {
  cap([s * 0.03, 0.845, 0.64], [s * 0.058, 0.835, 0.6], 0.017, 0.02, {b: 2, k: 0.02});
  ell([s * 0.042, 0.825, 0.672], [0.015, 0.013, 0.02], {b: 2, sub: 1, k: 0.012});
  cap([s * 0.05, 0.79, 0.6], [s * 0.03, 0.755, 0.68], 0.024, 0.012, {b: 2, k: 0.02});
  cap([s * 0.047, 0.865, 0.565], [s * 0.078, s < 0 ? 0.93 : 0.9, 0.525], 0.021, 0.006, {b: 2, k: 0.012, s: [0.7, 1, 1]});
  ell([s * 0.013, 0.768, 0.857], [0.008, 0.007, 0.014], {b: 2, sub: 1, k: 0.006, mat: 3});
 }
 ell([0.032, 0.752, 0.78], [0.018, 0.016, 0.07], {b: 2, sub: 1, k: 0.01, mat: 3});
 cap([0, 0.75, 0.6], [0, 0.722, 0.72], 0.034, 0.022, {b: 3, k: 0.012, s: [1, 0.7, 1]});
 cap([0, 0.722, 0.72], [0, 0.708, 0.81], 0.022, 0.014, {b: 3, k: 0.012, s: [1.1, 0.7, 1]});
 cap([0, 0.752, 0.62], [0, 0.735, 0.8], 0.017, 0.012, {b: 3, sub: 1, k: 0.008, mat: 3, s: [1.2, 0.5, 1]});
 cap([0, 0.738, 0.64], [0.012, 0.728, 0.79], 0.011, 0.007, {b: 3, k: 0.006, mat: 3});
 for (const s of [-1, 1]) {
  const i = s < 0 ? 3 : 6,
   b = s < 0 ? 5 : 7,
   j = s < 0 ? 9 : 12,
   c = s < 0 ? 9 : 12,
   [A, B_, C] = [P[i], P[i + 1], P[i + 2]],
   [H, N, O] = [P[j], P[j + 1], P[j + 2]],
   Q = P[s < 0 ? 15 : 16];
  cap([s * 0.05, 0.7, 0.16], [s * 0.1, 0.57, 0.26], 0.04, 0.045, {b: 1, b2: b, m: 0.4, k: 0.03});
  ell([A[0], A[1] - 0.05, A[2] - 0.03], [0.045, 0.1, 0.06], {b, b2: 1, m: 0.35, k: 0.03});
  cap(A, B_, 0.04, 0.027, {b, k: 0.025});
  ell(B_, [0.024, 0.028, 0.026], {b, b2: b + 1, m: 0.5, k: 0.012});
  cap(B_, C, 0.023, 0.0155, {b: b + 1, k: 0.015});
  cap([B_[0], B_[1] - 0.03, B_[2] - 0.015], [C[0], C[1] + 0.04, C[2] - 0.012], 0.007, 0.006, {b: b + 1, k: 0.01});
  ell([H[0] * 1.1, H[1] - 0.05, H[2] + 0.03], [0.05, 0.115, 0.085], {b: c, b2: 0, m: 0.35, k: 0.035});
  cap(H, N, 0.056, 0.032, {b: c, k: 0.03});
  ell(N, [0.03, 0.033, 0.032], {b: c, b2: c + 1, m: 0.5, k: 0.012});
  cap(N, O, 0.03, 0.015, {b: c + 1, k: 0.018});
  cap([N[0], N[1] - 0.05, N[2] - 0.05], O, 0.02, 0.011, {b: c + 1, k: 0.02});
  cap(O, Q, 0.0165, 0.015, {b: c + 2, k: 0.012});
  for (const [q, f] of [
   [C, b + 1],
   [Q, c + 2]
  ]) {
   ell([q[0], 0.028, q[2] + 0.018], [0.03, 0.022, 0.042], {b: f, k: 0.012});
   for (let e = 0; e < 4; e++) {
    const x = q[0] + (e - 1.5) * 0.0145;
    cap([x, 0.024, q[2] + 0.045], [x * 1.01, 0.017, q[2] + 0.068], 0.0095, 0.008, {b: f, k: 0.005});
    cap([x, 0.02, q[2] + 0.07], [x * 1.01, 0.006, q[2] + 0.094], 0.0045, 0.0018, {b: f, k: 0.002, mat: 9});
   }
  }
 }
 cap([0, 0.63, -0.38], [0, 0.52, -0.53], 0.022, 0.012, {b: 15, b2: 0, m: 0.2, k: 0.025});
 cap([0, 0.52, -0.53], [0, 0.44, -0.68], 0.012, 0.005, {b: 15, k: 0.006});
};
// a healthy dog: deep chest, thick coat, ears up, a red cloth round the neck
const shapeDog = (K, cap, ell) => {
 const P = K.pts;
 ell([0, 0.585, 0.17], [0.125, 0.165, 0.24], {b: 1, b2: 0, m: 0.25, k: 0.06});
 cap([0, 0.63, -0.3], [0, 0.635, 0.08], 0.095, 0.11, {b: 0, b2: 1, m: 0.4, k: 0.07});
 ell([0, 0.575, -0.1], [0.1, 0.105, 0.22], {b: 0, b2: 1, m: 0.4, k: 0.06});
 ell([0, 0.61, -0.33], [0.11, 0.105, 0.13], {b: 0, k: 0.06});
 ell([0, 0.57, 0.31], [0.095, 0.12, 0.1], {b: 1, k: 0.06});
 cap([0, 0.64, 0.3], [0, 0.82, 0.5], 0.108, 0.078, {b: 4, b2: 1, m: 0.25, k: 0.06});
 ell([0, 0.72, 0.44], [0.088, 0.1, 0.08], {b: 4, k: 0.05});
 // the cloth: a rolled band and a corner hanging in front
 for (let i = 0; i < 14; i++) {
  const a = (i / 14) * PI * 2,
   c = i => [cos(i) * 0.108, 0.715 - sin(i) * 0.062, 0.405 + sin(i) * 0.088];
  cap(c(a), c(a + PI / 7), 0.021, 0.021, {b: 4, k: 0.008, mat: 5});
 }
 ell([0, 0.6, 0.475], [0.062, 0.075, 0.018], {b: 4, b2: 1, m: 0.3, k: 0.015, mat: 5});
 const hy = 0.045,
  hz = -0.04;
 ell([0, 0.815 + hy, 0.6 + hz], [0.074, 0.066, 0.092], {b: 2, k: 0.025});
 cap([0, 0.8 + hy, 0.65 + hz], [0, 0.772 + hy, 0.82 + hz], 0.05, 0.034, {b: 2, k: 0.03, s: [0.95, 1, 1]});
 ell([0, 0.79 + hy, 0.852 + hz], [0.019, 0.016, 0.014], {b: 2, k: 0.006, mat: 6});
 for (const s of [-1, 1]) {
  cap([s * 0.03, 0.85 + hy, 0.64 + hz], [s * 0.056, 0.842 + hy, 0.6 + hz], 0.018, 0.022, {b: 2, k: 0.02});
  ell([s * 0.041, 0.832 + hy, 0.672 + hz], [0.014, 0.012, 0.018], {b: 2, sub: 1, k: 0.012});
  cap([s * 0.05, 0.79 + hy, 0.6 + hz], [s * 0.034, 0.765 + hy, 0.68 + hz], 0.032, 0.018, {b: 2, k: 0.025});
  cap([s * 0.048, 0.865 + hy, 0.575 + hz], [s * 0.068, 0.972 + hy, 0.55 + hz], 0.034, 0.009, {b: 2, k: 0.016, s: [0.9, 1, 0.55]});
  cap([s * 0.05, 0.875 + hy, 0.6 + hz], [s * 0.064, 0.94 + hy, 0.578 + hz], 0.017, 0.006, {b: 2, sub: 1, k: 0.008, mat: 7});
 }
 ell([0, 0.758 + hy, 0.77 + hz], [0.024, 0.012, 0.07], {b: 2, sub: 1, k: 0.008, mat: 3});
 cap([0, 0.758 + hy, 0.6 + hz], [0, 0.735 + hy, 0.72 + hz], 0.036, 0.026, {b: 3, k: 0.014, s: [1, 0.7, 1]});
 cap([0, 0.735 + hy, 0.72 + hz], [0, 0.728 + hy, 0.8 + hz], 0.026, 0.018, {b: 3, k: 0.014, s: [1.1, 0.7, 1]});
 cap([0, 0.752 + hy, 0.66 + hz], [0, 0.742 + hy, 0.795 + hz], 0.015, 0.012, {b: 3, k: 0.005, mat: 3, s: [1.2, 0.5, 1]});
 for (const s of [-1, 1]) {
  const i = s < 0 ? 3 : 6,
   b = s < 0 ? 5 : 7,
   j = s < 0 ? 9 : 12,
   c = j,
   [A, B_, C] = [P[i], P[i + 1], P[i + 2]],
   [H, N, O] = [P[j], P[j + 1], P[j + 2]],
   Q = P[s < 0 ? 15 : 16];
  ell([A[0] * 0.95, A[1] - 0.02, A[2] - 0.02], [0.055, 0.13, 0.09], {b, b2: 1, m: 0.4, k: 0.045});
  cap(A, B_, 0.052, 0.036, {b, k: 0.03});
  cap(B_, C, 0.033, 0.023, {b: b + 1, k: 0.018});
  ell([H[0] * 1.05, H[1] - 0.05, H[2] + 0.03], [0.06, 0.13, 0.11], {b: c, b2: 0, m: 0.35, k: 0.045});
  cap(H, N, 0.07, 0.04, {b: c, k: 0.035});
  cap(N, O, 0.038, 0.022, {b: c + 1, k: 0.022});
  cap(O, Q, 0.023, 0.021, {b: c + 2, k: 0.014});
  for (const [q, f] of [
   [C, b + 1],
   [Q, c + 2]
  ]) {
   ell([q[0], 0.03, q[2] + 0.02], [0.035, 0.027, 0.048], {b: f, k: 0.014});
   for (let e = 0; e < 4; e++) {
    const x = q[0] + (e - 1.5) * 0.0155;
    cap([x, 0.026, q[2] + 0.05], [x * 1.01, 0.019, q[2] + 0.072], 0.0115, 0.0095, {b: f, k: 0.005});
    cap([x, 0.018, q[2] + 0.076], [x * 1.01, 0.009, q[2] + 0.09], 0.004, 0.002, {b: f, k: 0.002, mat: 9});
   }
  }
 }
 cap([0, 0.655, -0.38], [0, 0.635, -0.55], 0.034, 0.045, {b: 15, b2: 0, m: 0.2, k: 0.03});
 cap([0, 0.635, -0.55], [0, 0.62, -0.74], 0.045, 0.014, {b: 15, k: 0.02});
};
const shapeDigger = (K, cap, ell) => {
 const P = K.pts;
 cap([0, 0.36, -0.62], [0, 0.42, 0.2], 0.23, 0.33, {b: 0, b2: 1, m: 0.3, k: 0.12, s: [1.08, 0.92, 1]});
 ell([0, 0.4, 0.32], [0.36, 0.3, 0.34], {b: 1, k: 0.1});
 cap([0, 0.4, 0.5], [0, 0.37, 0.86], 0.27, 0.185, {b: 4, b2: 1, m: 0.2, k: 0.1});
 ell([0, 0.35, 0.94], [0.17, 0.15, 0.18], {b: 2, k: 0.06});
 cap([0, 0.34, 0.98], [0, 0.28, 1.2], 0.125, 0.062, {b: 2, k: 0.05});
 ell([0, 0.255, 1.13], [0.075, 0.05, 0.12], {b: 2, sub: 1, k: 0.03, mat: 3});
 cap([0, 0.24, 0.95], [0, 0.185, 1.14], 0.095, 0.045, {b: 3, k: 0.03, s: [1, 0.6, 1]});
 ell([0, 0.2, 0.86], [0.13, 0.09, 0.14], {b: 3, b2: 4, m: 0.4, k: 0.06});
 for (let i = 0; i < 9; i++) {
  const a = (i / 9) * PI * 2 + 0.35,
   x = cos(a) * 0.06,
   y = 0.283 + sin(a) * 0.055;
  if (sin(a) < -0.75) continue;
  cap([x * 0.8, y, 1.19], [x * 1.55, 0.283 + sin(a) * 0.1, 1.265 + 0.02 * sin(i * 5)], 0.013, 0.006, {b: 2, k: 0.008, mat: 2});
 }
 for (const s of [-1, 1]) {
  const i = s < 0 ? 3 : 6,
   b = s < 0 ? 5 : 7,
   j = s < 0 ? 9 : 12,
   c = j,
   [A, B_, C] = [P[i], P[i + 1], P[i + 2]],
   [H, N, O] = [P[j], P[j + 1], P[j + 2]],
   Q = P[s < 0 ? 15 : 16];
  ell([s * 0.23, 0.42, 0.4], [0.2, 0.19, 0.21], {b: 1, b2: b, m: 0.45, k: 0.08});
  cap(A, B_, 0.135, 0.105, {b, k: 0.06});
  ell(B_, [0.11, 0.11, 0.11], {b, b2: b + 1, m: 0.5, k: 0.04});
  cap(B_, [C[0], 0.16, C[2] - 0.06], 0.105, 0.082, {b: b + 1, k: 0.05});
  // the spade: a wide flat palm with five long nails
  ell([C[0] + s * 0.01, 0.1, C[2] + 0.0], [0.115, 0.045, 0.12], {b: b + 1, k: 0.04});
  for (let e = 0; e < 5; e++) {
   const u = (e - 2) * 0.047,
    L = 0.2 - 0.022 * (e - 2) ** 2;
   cap([C[0] + u, 0.095, C[2] + 0.07], [C[0] + u * 1.35, 0.08, C[2] + 0.12], 0.028, 0.024, {b: b + 1, k: 0.014});
   cap([C[0] + u * 1.35, 0.078, C[2] + 0.12], [C[0] + u * 1.6, 0.028, C[2] + 0.12 + L], 0.021, 0.007, {b: b + 1, k: 0.004, mat: 9, s: [1, 0.55, 1]});
  }
  ell([H[0] * 1.1, 0.3, -0.55], [0.14, 0.15, 0.17], {b: c, b2: 0, m: 0.4, k: 0.07});
  cap(H, N, 0.1, 0.075, {b: c, k: 0.05});
  cap(N, O, 0.07, 0.045, {b: c + 1, k: 0.04});
  cap(O, Q, 0.045, 0.04, {b: c + 2, k: 0.03});
  ell([Q[0], 0.045, Q[2] + 0.03], [0.06, 0.035, 0.08], {b: c + 2, k: 0.02});
  for (let e = 0; e < 4; e++)
   cap([Q[0] + (e - 1.5) * 0.03, 0.04, Q[2] + 0.09], [Q[0] + (e - 1.5) * 0.036, 0.012, Q[2] + 0.15], 0.012, 0.004, {b: c + 2, k: 0.004, mat: 9});
 }
 cap([0, 0.32, -0.75], [0, 0.2, -1.05], 0.12, 0.03, {b: 15, b2: 0, m: 0.25, k: 0.08});
};
const GEO = {};
function beastGeo(kind, low) {
 const key = kind + (low ? '~' : '');
 if (GEO[key]) return GEO[key];
 const t0 = performance.now(),
  K = BK[kind],
  st = kind !== 'digger',
  dog = kind === 'dog',
  R = rng(41),
  h = low ? K.low : K.h,
  [X, Y, z0, z1] = [K.box[0], K.box[1], -(K.box[3] + (st ? 0.24 : 0.4)), -K.box[2]],
  skin = st ? [0.125, 0.108, 0.098] : [0.36, 0.27, 0.23];
 const bump = (x, y, z, d) => {
  if (abs(d) > 0.05) return d;
  const f = -z;
  if (dog) return d - (n3(x * 46, y * 46, z * 17) - 0.5) * 0.011 * smooth(0.03, 0.14, y) * smooth(0.8, 0.62, f) - (n3(x * 110, y * 110, z * 45) - 0.5) * 0.004;
  let q = d - (n3(x * 34, y * 34, z * 34) - 0.5) * (st ? 0.004 : 0.008);
  if (st) {
   if (f > -0.1 && f < 0.36 && y > 0.47) {
    const w = 0.5 + 0.5 * cos(((f + 0.12 * (0.75 - y)) / 0.036) * PI * 2);
    q -= 0.0075 * (w * w * (3 - 2 * w) - 0.5) * smooth(-0.1, -0.02, f) * smooth(0.36, 0.28, f) * smooth(0.47, 0.53, y) * smooth(0.75, 0.7, y);
   }
   if (abs(x) < 0.03 && y > 0.6 && f < 0.36) q -= 0.009 * smooth(0.022, 0.004, abs(x)) * (0.3 + 0.7 * (0.5 + 0.5 * cos((f / 0.04) * PI * 2)));
  } else if (f > -0.95 && f < 1.02 && d > -0.05) {
   const fr = n3(x * 3, y * 3, z * 5),
    k = abs(sin((f + 0.14 * fr + 0.05 * abs(x)) * (f > 0.45 ? 46 : 31)));
   q += 0.017 * (1 - k) ** 3 * smooth(0.62, 0.4, abs(x)) - 0.004;
  }
  return q;
 };
 const paint = (x, y, z, mat, ao, n) => {
  if (dog) {
   const a = n3(x * 60, y * 60, z * 22),
    f = -z,
    q = n3(x * 9, y * 9, z * 9),
    k = (q - 0.5) * 0.16;
   let c = [0.27, 0.155, 0.07],
    ro = 0.86;
   const to = (t, u) => {
    u = clamp(u, 0, 1);
    for (let i = 0; i < 3; i++) c[i] = lerp(c[i], t[i], u);
   };
   to([0.045, 0.036, 0.03], smooth(0.555 + k, 0.62 + k, y) * smooth(0.46, 0.36, f) * smooth(-0.75, -0.6, f) + smooth(-0.56, -0.66, f));
   to([0.4, 0.3, 0.19], smooth(0.52, 0.46, y) * smooth(-0.35, -0.1, f) * smooth(0.42, 0.36, f) * smooth(0.35, 0.42, y) * 0.8);
   to([0.4, 0.3, 0.19], smooth(0.1, 0.04, y) * 0.5);
   to([0.04, 0.032, 0.027], smooth(0.68, 0.735, f) * smooth(0.7, 0.78, y));
   to([0.06, 0.045, 0.036], smooth(0.91, 0.96, y) * 0.8);
   c = c.map(v => v * (0.6 + 0.75 * a));
   if (mat === 5) {
    c = [0.42, 0.035, 0.025].map(v => v * (0.7 + 0.5 * a));
    ro = 0.9;
   }
   if (mat === 6) return [0.012, 0.011, 0.011, 0.3, 0.5, 0];
   if (mat === 7) c = [0.25, 0.13, 0.1];
   if (mat === 3) return [0.32, 0.09, 0.09, 0.35, 0.5, 0];
   if (mat === 9) c = [0.03, 0.026, 0.022];
   return [...c, ro, 0, 0];
  }
  const a = n3(x * 17, y * 17, z * 17),
   b = n3(x * 50, y * 50, z * 50),
   f = -z;
  let c = skin.map(v => v * (0.62 + 0.75 * a)),
   ro = 0.7,
   wet = 0;
  const mul = (k, q) => {
   for (let i = 0; i < 3; i++) c[i] *= lerp(1, k[i], q);
  };
  if (st) {
   mul([0.45, 0.42, 0.42], smooth(0.55, 0.75, y) * 0.45);
   mul([1.25, 0.7, 0.6], smooth(0.3, 0.5, f) * smooth(0.75, 0.6, y) * 0.8);
   mul([1.3, 0.62, 0.55], smooth(0.72, 0.8, f) * 0.7);
  } else {
   mul([1.12, 0.7, 0.66], smooth(0.86, 1.15, f) * 0.8);
   mul([0.5, 0.42, 0.36], smooth(0.22, 0.02, y) * 0.7);
   mul([0.72, 0.62, 0.6], smooth(0.75, 0.4, abs(sin((f + 0.05 * abs(x)) * 31))) * 0.4);
  }
  const q = n3(x * 13 + 31, y * 13, z * 13 + 9),
   r1 = smooth(0.7, 0.75, q),
   r2 = smooth(0.77, 0.82, q);
  mul([1.2, 1, 0.85], r1 * (1 - r2));
  mul([0.4, 0.12, 0.1], r2);
  if (r2 > 0.4) wet = 0.6;
  if (mat === 3) {
   c = [0.09 * (0.4 + b), 0.014, 0.013];
   ro = 0.35;
   wet = 0.6;
  } else if (mat === 2) {
   c = [0.42, 0.16, 0.14];
   ro = 0.4;
   wet = 0.6;
  } else if (mat === 9) {
   c = st ? [0.05, 0.042, 0.035] : [0.2, 0.16, 0.11].map(v => v * (0.5 + b));
   ro = 0.4;
   wet = 0.6;
  }
  return [...c, ro, wet, 0];
 };
 const s = sculpt({
  prims: (c, e) => (dog ? shapeDog(K, c, e) : st ? shapeStray(K, c, e) : shapeDigger(K, c, e)),
  grids: [[ax(-X, X, h), ax(-0.01, Y, h * 1.1), ax(z0, z1, h * 1.15)]],
  paint,
  bump,
  tau: st ? 0.012 : 0.03
 });
 if (!low) {
  const cone = (x, y, f, r, l, b, rx, rz, c, m) =>
   s.part(new V.ConeGeometry(r, l, 5, 2), c || [0.3, 0.24, 0.14], m || [0, 0.35, 0.3, 0], b, x, y, f, rx, 0, rz);
  if (dog) {
   for (const q of [-1, 1]) {
    for (let i = 0; i < 4; i++) cone(q * (0.03 - 0.004 * i), 0.79 - 0.002 * i, 0.69 + 0.028 * i, 0.0045, i === 3 ? 0.022 : 0.01, 2, PI, 0, [0.62, 0.58, 0.47]);
    s.part(new V.SphereGeometry(0.0125, 12, 10), [0.035, 0.017, 0.008], [0, 0.06, 0.8, 0], 2, q * 0.043, 0.877, 0.632);
   }
  } else if (st) {
   for (const q of [-1, 1])
    for (let i = 0; i < 7; i++) {
     const t = i / 6,
      f = lerp(0.7, 0.845, t),
      x = q * lerp(0.036, 0.016, t * t),
      k = i === 5 ? 2 : 1;
     cone(x, 0.752 - 0.007 * k, f, 0.0055, 0.017 * k, 2, PI, 0);
     if (i < 6) cone(x * 0.82, 0.735 - 0.016 * t + 0.006 * k, f - 0.022, 0.005, 0.014 * k, 3, 0, 0);
    }
   for (const q of [-1, 1]) s.part(new V.SphereGeometry(0.0115, 10, 8), [0.34, 0.34, 0.29], [0, 0.08, 0.7, 0], 2, q * 0.043, 0.826, 0.672);
  } else {
   for (const q of [-1, 1]) {
    const g = new V.BoxGeometry(0.036, 0.13, 0.02, 1, 5, 1),
     P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
     const y = P.getY(i);
     P.setZ(i, P.getZ(i) - (0.065 - y) ** 2 * 3.2);
     P.setX(i, P.getX(i) * (1 - 0.25 * (0.5 - y / 0.13)));
    }
    g.computeVertexNormals();
    s.part(g, [0.42, 0.34, 0.17], [0, 0.32, 0.3, 0], 2, q * 0.021, 0.215, 1.185);
   }
   for (const q of [-1, 1]) cone(q * 0.018, 0.21, 1.12, 0.016, 0.08, 3, 0.2, 0, [0.38, 0.3, 0.15]);
  }
 }
 if (!st)
  for (let i = 0; i < 9; i++) {
   // overlapping plates down the back
   const t = i / 8,
    f = lerp(0.72, -0.86, t),
    w = lerp(0.2, 0.1, abs(t - 0.35) * 1.3),
    r = 0.33 * (1 - 0.35 * smooth(0.55, 1, t)) * (t < 0.2 ? 0.82 + t : 1),
    b = f > 0.5 ? 4 : f > -0.12 ? 1 : 0;
   for (const q of [0, -1, 1]) {
    const g = new V.SphereGeometry(w * (q ? 0.8 : 1), low ? 5 : 10, low ? 3 : 6, 0, PI * 2, 0, PI * 0.5);
    g.scale(1, 0.34, 1.05);
    const an = q * 0.72;
    s.part(
     g,
     (x, y, z) => {
      const k = 0.5 + n3(x * 30, z * 30, i);
      return [0.15 * k, 0.12 * k, 0.095 * k];
     },
     [0, 0.62, 0, 0],
     b,
     sin(an) * (r - 0.0),
     0.4 - 0.02 * t * 3 + cos(an) * (r * 0.86),
     f,
     0.32,
     0,
     -an
    );
   }
  }
 const g = s.finish();
 g.boundingSphere = new V.Sphere(v3(0, 0, 0), 2);
 return (GEO[key] = {g, tris: g.index.count / 3, ms: performance.now() - t0});
}
// ---------------------------------------------------------------- moving it
const a1 = v3(),
 a2 = v3(),
 a3 = v3(),
 a4 = v3(),
 a5 = v3(),
 qa = new V.Quaternion(),
 ea = new V.Euler(0, 0, 0, 'YXZ'),
 t5 = v3(),
 t6 = v3();
const basis = (m, o, y, x) => {
 a4.copy(y).normalize();
 a5.copy(x).addScaledVector(a4, -x.dot(a4)).normalize();
 a3.crossVectors(a5, a4);
 m.makeBasis(a5, a4, a3);
 m.setPosition(o);
};
const ik = (A, M, E, L1, L2, po) => {
 t5.subVectors(E, A);
 let D = t5.length() || 1e-4;
 t5.multiplyScalar(1 / D);
 const mx = (L1 + L2) * 0.998,
  mi = abs(L1 - L2) * 1.05 + 0.01;
 if (D > mx || D < mi) {
  D = clamp(D, mi, mx);
  E.copy(A).addScaledVector(t5, D);
 }
 const a = (L1 * L1 - L2 * L2 + D * D) / (2 * D),
  h = sqrt(max(0, L1 * L1 - a * a));
 t6.copy(po).addScaledVector(t5, -po.dot(t5)).normalize();
 M.copy(A).addScaledVector(t5, a).addScaledVector(t6, h);
};
export function makeBeast(kind) {
 const K = BK[kind],
  S = beastGeo(kind),
  J = K.pts.map(q => v3(q[0], q[1], -q[2])),
  N = J.length,
  st = kind !== 'digger',
  dog = kind === 'dog',
  D = (a, b) => J[a].distanceTo(J[b]),
  XR = v3(1, 0, 0);
 const inv = [],
  mk = () => new V.Matrix4();
 const boneM = (B, p, o, hd, jaw) => {
   const rx = a1.subVectors(p[12], p[9]),
    fx = a2.subVectors(p[6], p[3]);
   for (let b = 0; b < NB; b++) {
    const [i, j] = SEG[b];
    t5.subVectors(p[j], p[i]);
    basis(B[b], b === 3 ? p[2] : p[i], t5, b === 0 || b > 8 ? rx : fx);
    if (b === 3 && jaw) {
     t6.set(0, st ? -0.045 : -0.09, 0);
     B[b].multiply(m_.makeRotationX(-jaw));
    }
    B[b].elements[12] -= o.x;
    B[b].elements[13] -= o.y;
    B[b].elements[14] -= o.z;
   }
  },
  m_ = mk(),
  O0 = v3();
 {
  const B = Array.from({length: NB}, mk);
  boneM(B, J, O0);
  for (const m of B) inv.push(m.clone().invert());
 }
 const mesh = new V.SkinnedMesh(S.g, sickSkin()),
  bones = inv.map(() => {
   const b = new V.Bone();
   b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false;
   return b;
  });
 mesh.bindMode = V.DetachedBindMode;
 mesh.bind(new V.Skeleton(bones, inv), ID);
 mesh.frustumCulled = false;
 mesh.castShadow = mesh.receiveShadow = true;
 scene.add(mesh);
 const B = bones.map(b => b.matrixWorld),
  p = J.map(q => q.clone()),
  l = J.map(q => q.clone()),
  W = mk(),
  VL = J.map(() => v3()),
  O = J.map(() => v3()),
  old = J.map(() => v3()),
  pins = Array(N).fill(null),
  C = [],
  seed = (S.used = (S.used || 0) + 1) * 2.7;
 let mode = 0,
  rise = 0,
  jaw = 0,
  sleep = 0,
  fx = 0,
  fvx = 0,
  isFar = false;
 for (const [a, b] of [
  [0, 1],
  [1, 17],
  [0, 9],
  [0, 12],
  [9, 12],
  [1, 3],
  [1, 6],
  [3, 6],
  [3, 9],
  [6, 12],
  [3, 12],
  [6, 9],
  [17, 2],
  [17, 3],
  [17, 6],
  [2, 19],
  [0, 18],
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
  C.push([a, b, D(a, b) * ((b === 12 && a === 3) || (a === 6 && b === 9) ? 0.9 : 1), D(a, b), 1]);
 for (const [a, b, c, d] of [
  [1, 2, 0.7, 1.05],
  [17, 19, 0.55, 1.02],
  [3, 5, 0.4, 1],
  [6, 8, 0.4, 1],
  [9, 11, 0.5, 1.05],
  [12, 14, 0.5, 1.05],
  [5, 8, 0.5, 3],
  [15, 16, 0.5, 3],
  [1, 18, 0.7, 1.05],
  [5, 0, 0.6, 2],
  [8, 0, 0.6, 2]
 ])
  C.push([a, b, D(a, b) * c, D(a, b) * d, 0.6]);
 const flush = () => {
  boneM(B, p, p[0], 0, jaw);
  mesh.position.copy(p[0]);
 };
 /** a: x y z yaw ph spd jaw, headYaw headPitch, reach 0..1 (snap forward), air 0..1 (leap), up 0..1 (digger rears out of the ground), down (metres under), crouch, lie 0..1 */
 function anim(a) {
  const t = G.t + seed,
   ph = a.ph || 0,
   v = abs(a.spd || 0),
   amp = smooth(0.05, 0.7, v),
   run = smooth(2.2, 5, v),
   air = a.air || 0,
   up = a.up || 0,
   lie = a.lie || 0,
   s = sin(a.yaw || 0),
   c = cos(a.yaw || 0),
   dt = a.d ?? 1 / 60;
  fvx += (-150 * fx - 11 * fvx) * dt;
  fx += fvx * dt;
  const bo = sin(ph) * amp,
   g0 = a.flat ? 0 : ground(a.x + s * -0.35, a.z - c * 0.35) - a.y,
   g1 = a.flat ? 0 : ground(a.x + s * 0.35, a.z + c * 0.35) - a.y,
   slope = clamp((g0 - g1) / 0.7, -0.6, 0.6) * (1 - up);
  ea.set(slope * 0.8, a.yaw || 0, 0);
  W.makeRotationFromEuler(ea);
  W.setPosition(a.x, a.y - (a.down || 0) + (g0 + g1) * 0.5 * (1 - up), a.z);
  const drop = (a.crouch || 0) * (st ? 0.14 : 0.05) + lie * (st ? 0.42 : 0.12),
   bob = (st ? 0.035 : 0.02) * bo * (1 + run),
   pit = (st ? 0.09 : 0.04) * sin(ph + 1) * run * amp + up * 0.95 + air * 0.18 + (a.reach || 0) * 0.1,
   cp = cos(pit),
   sp = sin(pit),
   piv = st ? -0.1 : -0.45,
   sway = (st ? 0.012 : 0.05) * sin(ph * 0.5 + 1) * amp * (1 - run) + fx * 0.1;
  const tw = st ? 0 : 0.16 * sin(ph) * amp;
  for (let i = 0; i < N; i++) {
   const q = J[i],
    z = q.z - -piv;
   let y = q.y - 0.4;
   l[i].set(
    q.x + sway * (i === 0 ? 0 : 1) - tw * z,
    0.4 + y * cp - z * sp - drop + bob * (i === 0 || (i > 8 && i < 15) ? -1 : 1) + (1 - lie) * 0.006 * sin(t * 3) * (i === 1),
    -piv + z * cp + y * sp
   );
  }
  // head: own turn, snap, sniffing
  const hy = (a.headYaw || 0) + (st ? 0.25 * sin(t * 0.7) * (1 - run) : 0.35 * sin(t * 1.9) * sin(t * 0.43)),
   hp = (a.headPitch || 0) - (st ? 0.1 * run - 0.05 : 0) + up * -0.5 + 0.05 * sin(ph * 2) * amp - lie * 0.35;
  for (const i of [2, 19]) {
   a1.subVectors(l[i], l[17]);
   qa.setFromEuler(ea.set(hp * (i === 2 ? 0.7 : 1), hy * (i === 2 ? 0.6 : 1), fx * 0.3));
   a1.applyQuaternion(qa);
   l[i].copy(l[17]).add(a1);
   if (a.reach) l[i].z -= a.reach * (st ? 0.12 : 0.1);
  }
  if (st) l[2].addScaledVector(a1.subVectors(l[2], l[17]).setLength(1), D(17, 2) - l[2].distanceTo(l[17]));
  l[18].x += (st ? 0.09 : 0.12) * sin(t * (2 + v) + 1);
  l[18].y += st ? 0.1 * run - 0.05 : 0;
  if (a.wag) ((l[18].x += a.wag * 0.2 * sin(t * 17)), (l[18].y += a.wag * 0.1));
  // legs
  const gal = st ? smooth(3.4, 5.6, v) : 0,
   du = 0.55 - 0.2 * gal,
   L = K.stride * (st ? 0.75 + 0.5 * run : 1) * 0.5,
   gt = o => {
    const f = ((ph + o) / (PI * 2)) % 1,
     q = f < 0 ? f + 1 : f;
    return q < du ? [lerp(-L, L, q / du), 0, 0] : [lerp(L, -L, smooth(0, 1, (q - du) / (1 - du))), sin(((q - du) / (1 - du)) * PI), 1];
   };
  for (let i = 0; i < 2; i++) {
   const f0 = 3 + i * 3,
    h0 = 9 + i * 3,
    sd = i ? 1 : -1,
    fo = lerp(i ? PI : 0, i ? 0.7 : 0, gal),
    ho = lerp(i ? 0 : PI, PI + (i ? 0.7 : 0), gal);
   let [z, li] = gt(fo),
    P = l[f0 + 2],
    q = J[f0 + 2];
   P.set(q.x, q.y + li * K.lift * amp, q.z + z * amp - (st ? 0.04 * run : 0));
   if (!st && up) {
    P.lerp(a1.set(sd * (0.5 + 0.06 * sin(t * 7 + i)), l[1].y + 0.16 + 0.09 * sin(t * 8 + i * 2), l[1].z - 0.42), smooth(0.1, 0.7, up));
   }
   if (a.reach) P.lerp(a1.set(sd * 0.13, l[1].y - 0.02, l[17].z - 0.42), a.reach * (st ? 0.5 * i + 0.2 : 0.8));
   if (air) P.lerp(a1.set(sd * 0.1, l[1].y - 0.16, l[1].z - 0.4), air);
   if (lie) {
    P.y = lerp(P.y, 0.05, lie);
    P.z = lerp(P.z, l[1].z - 0.22, lie);
   }
   a2.set(sd * (st ? 0.12 : 0.9), st ? -0.1 : 0.7, st ? 1 : 0.3);
   ik(l[f0], l[f0 + 1], P, D(f0, f0 + 1), D(f0 + 1, f0 + 2), a2);
   [z, li] = gt(ho);
   const pw = l[15 + i],
    hk = l[h0 + 2],
    jp = J[15 + i],
    jh = J[h0 + 2];
   pw.set(jp.x, jp.y + li * K.lift * 0.8 * amp, jp.z + z * amp);
   const bend = li * 0.7 * amp + (z > 0 ? (z / L) * 0.5 * amp : 0) + air * 0.7;
   a1.subVectors(jh, jp);
   const cy = cos(bend),
    sy = sin(bend);
   hk.set(pw.x + a1.x, pw.y + a1.y * cy - a1.z * 0 + 0 * sy, pw.z + a1.z + a1.y * sy * 0.6);
   if (air) {
    a3.set(jp.x, l[0].y - 0.3, l[0].z + 0.42);
    a3.sub(pw).multiplyScalar(air);
    pw.add(a3);
    hk.add(a3);
   }
   a1.subVectors(hk, pw).setLength(D(11, 15));
   hk.copy(pw).add(a1);
   a2.set(sd * (st ? 0.15 : 0.8), st ? 0 : 0.5, -1);
   ik(l[h0], l[h0 + 1], hk, D(h0, h0 + 1), D(h0 + 1, h0 + 2), a2);
   a1.subVectors(pw, hk).setLength(D(11, 15));
   pw.copy(hk).add(a1);
  }
  jaw = clamp(a.jaw || 0, 0, 1) * (st ? 0.62 : 0.5);
  mode = 0;
  for (let i = 0; i < N; i++) {
   O[i].copy(p[i]);
   p[i].copy(l[i]).applyMatrix4(W);
   if (rise > 0) p[i].lerp(old[i], smooth(0, 1, rise));
  }
  rise = max(0, rise - dt / 0.6);
  flush();
 }
 function flinch(dx, dz, f = 1) {
  fvx = clamp(fvx + (dx + dz > 0 ? 1 : -1) * f * 8, -16, 16);
 }
 function ragStart(vx = 0, vy = 0, vz = 0, hit) {
  if (mode !== 1) for (const q of VL) q.set(0, 0, 0);
  mode = 1;
  sleep = 0;
  rise = 0;
  for (let i = 0; i < N; i++) {
   const u = 1 + 0.12 * sin(i * 3.1 + seed);
   VL[i].x += vx * u;
   VL[i].y += vy * (1 + 0.2 * cos(i * 2.3 + seed));
   VL[i].z += vz * u;
   if (hit) {
    const k = exp(-p[min(hit.i | 0, 1)].distanceTo(p[i]) * 3);
    VL[i].x += (hit.x || 0) * k;
    VL[i].y += (hit.y || 0) * k;
    VL[i].z += (hit.z || 0) * k;
   }
  }
 }
 const cw = {x: 0, z: 0};
 function ragStep(d, push) {
  if (mode !== 1) ragStart();
  if (!(d > 0)) return;
  d = min(d, 0.1);
  if (sleep > 0.5 && !push && !pins.some(q => q)) {
   flush();
   return;
  }
  const n = Math.ceil(d * 60 - 0.01),
   h = d / n;
  for (let s = 0; s < n; s++) {
   for (let i = 0; i < N; i++) {
    O[i].copy(p[i]);
    VL[i].y -= 9.8 * h;
    p[i].addScaledVector(VL[i], h);
   }
   for (let it = 0; it < 8; it++) {
    for (const e of C) {
     const a = p[e[0]],
      b = p[e[1]];
     t5.subVectors(b, a);
     const L = t5.length() || 1e-4,
      w = clamp(L, e[2], e[3]);
     if (w === L) continue;
     const k = ((L - w) / L) * 0.5 * e[4];
     a.addScaledVector(t5, k);
     b.addScaledVector(t5, -k);
    }
    for (let i = 0; i < N; i++) {
     const r = i < 3 ? K.rad[i] : i === 17 ? K.rad[1] * 0.7 : i === 3 || i === 6 || i === 9 || i === 12 ? K.rad[0] * 0.5 : 0.03,
      g = ground(p[i].x, p[i].z) + r;
     if (p[i].y < g) p[i].y = g;
     if (pins[i]) p[i].lerp(pins[i], 0.6);
    }
   }
   if (push) for (let i = 0; i < 3; i++) push(p[i], K.rad[i]);
   cw.x = p[1].x;
   cw.z = p[1].z;
   collide(cw, K.rad[1]);
   const ex = cw.x - p[1].x,
    ez = cw.z - p[1].z;
   if (ex || ez)
    for (const q of p) {
     q.x += ex;
     q.z += ez;
    }
   let mv = 0;
   for (let i = 0; i < N; i++) {
    const q = VL[i];
    q.subVectors(p[i], O[i]).multiplyScalar(1 / h);
    const r = i < 3 ? K.rad[i] : 0.05,
     gr = p[i].y < ground(p[i].x, p[i].z) + r + 0.03;
    q.multiplyScalar(gr ? 0.86 : 0.992);
    const L = q.length();
    if (L > 14) q.multiplyScalar(14 / L);
    mv = max(mv, L);
   }
   sleep = mv < 0.25 ? sleep + h : 0;
  }
  jaw = lerp(jaw, 0.25, 0.05);
  flush();
 }
 flush();
 return {
  kind,
  mesh,
  p,
  gun: {on: false},
  far: f => {
   f = !!f;
   if (f !== isFar) {
    isFar = f;
    mesh.geometry = beastGeo(kind, f).g;
   }
  },
  lowTris: () => beastGeo(kind, 1).tris,
  anim,
  flinch,
  ragStart,
  ragStep,
  riseStart() {
   for (let i = 0; i < N; i++) old[i].copy(p[i]);
   rise = 1;
   mode = 0;
  },
  pin: (i, v) => {
   pins[i] = v || null;
   if (v) sleep = 0;
  },
  flush,
  height: st ? 0.95 : 0.75,
  eye: J[2].y,
  hip: J[0].y,
  tris: S.tris,
  buildMs: S.ms,
  show: b => {
   mesh.visible = !!b;
  },
  phRate: v => lerp(K.rate[0], K.rate[1], smooth(0.8, 5, abs(v))),
  get asleep() {
   return mode === 1 && sleep > 0.5;
  }
 };
}
// ---------------------------------------------------------------- what they carry
let halo = null;
const haloTex = () => {
 if (halo) return halo;
 const c = document.createElement('canvas');
 c.width = c.height = 128;
 const g = c.getContext('2d'),
  r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
 r.addColorStop(0, 'rgba(255,255,255,.75)');
 r.addColorStop(0.12, 'rgba(255,255,255,.42)');
 r.addColorStop(0.35, 'rgba(255,255,255,.13)');
 r.addColorStop(0.7, 'rgba(255,255,255,.03)');
 r.addColorStop(1, 'rgba(255,255,255,0)');
 g.fillStyle = r;
 g.fillRect(0, 0, 128, 128);
 return (halo = new V.CanvasTexture(c));
};
const std = (c, o) => new V.MeshStandardMaterial({color: c, roughness: 0.8, ...o}),
 merge = L => {
  // one coloured mesh out of many small shapes
  const p = [],
   n = [],
   c = [],
   ix = [];
  let s = 0;
  for (const [g, col, m] of L) {
   g.applyMatrix4(m);
   const P = g.attributes.position,
    N = g.attributes.normal,
    k = new V.Color(col);
   for (let i = 0; i < P.count; i++) {
    const w = n3(P.getX(i) * 7 + 4, P.getY(i) * 7, P.getZ(i) * 7),
     q = (0.45 + 0.7 * n3(P.getX(i) * 13, P.getY(i) * 13, P.getZ(i) * 13)) * (w > 0.62 ? 0.45 : 1);
    p.push(P.getX(i), P.getY(i), P.getZ(i));
    n.push(N.getX(i), N.getY(i), N.getZ(i));
    c.push(k.r * q, k.g * q, k.b * q);
   }
   if (g.index) for (const i of g.index.array) ix.push(s + i);
   else for (let i = 0; i < P.count; i++) ix.push(s + i);
   s += P.count;
  }
  const g = new V.BufferGeometry();
  g.setAttribute('position', new V.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new V.Float32BufferAttribute(n, 3));
  g.setAttribute('color', new V.Float32BufferAttribute(c, 3));
  g.setIndex(ix);
  return g;
 },
 at = (x, y, z, rx = 0, ry = 0, rz = 0) => new V.Matrix4().compose(v3(x, y, z), new V.Quaternion().setFromEuler(new V.Euler(rx, ry, rz)), v3(1, 1, 1));
const rustM = () => (rustM.m ??= new V.MeshStandardMaterial({vertexColors: true, roughness: 0.72, metalness: 0.25, side: V.DoubleSide}));
// a street lamp torn out by the root: grip at the origin, the lamp end at +z, the concrete root at -z
const postGeo = () => {
 const L = [],
  bend = z => -0.05 * (z - 0.6) ** 2 * 0.35;
 for (let i = 0; i < 9; i++) {
  const z = -0.75 + i * 0.36;
  L.push([new V.CylinderGeometry(0.052 - 0.0022 * i, 0.054 - 0.0022 * i, 0.375, 10, 1), '#4d5348', at(0, bend(z), z, PI / 2 + (z - 0.6) * 0.035)]);
 }
 for (const z of [-0.5, 0.9, 1.7]) L.push([new V.CylinderGeometry(0.066, 0.066, 0.05, 10), '#33372f', at(0, bend(z), z, PI / 2)]);
 L.push([new V.TorusGeometry(0.26, 0.034, 7, 12, PI * 0.55), '#4d5348', at(0.0, -0.32, 2.3, 0, PI / 2, PI * 0.02)]);
 L.push(
  [new V.CylinderGeometry(0.07, 0.17, 0.22, 10, 1, true), '#2c302a', at(0, -0.42, 2.52)],
  [new V.SphereGeometry(0.07, 8, 6), '#8a8776', at(0, -0.47, 2.52)],
  [new V.CylinderGeometry(0.035, 0.09, 0.1, 8), '#2c302a', at(0, -0.28, 2.52)]
 );
 for (const [r, x, y, z] of [
  [0.17, 0, 0.02, -0.86],
  [0.13, 0.09, -0.07, -0.95],
  [0.12, -0.1, 0.06, -0.93],
  [0.09, 0.02, 0.13, -1.03]
 ]) {
  const g = new V.IcosahedronGeometry(r, 1),
   P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
   const q = 0.8 + 0.45 * n3(P.getX(i) * 14 + x * 50, P.getY(i) * 14, P.getZ(i) * 14);
   P.setXYZ(i, P.getX(i) * q, P.getY(i) * q, P.getZ(i) * q);
  }
  g.computeVertexNormals();
  L.push([g, '#6d6860', at(x, y, z)]);
 }
 for (const [x, y] of [
  [0.05, 0.05],
  [-0.06, -0.03],
  [0.02, -0.1]
 ])
  L.push([new V.CylinderGeometry(0.009, 0.009, 0.34, 5), '#5a2c18', at(x, y, -1.1, PI / 2 + x * 4, 0, y * 5)]);
 return merge(L);
};
// a sign cut from a road gantry, worn on the left arm
const signGeo = () => {
 const g = new V.PlaneGeometry(1.02, 1.18, 12, 14),
  P = g.attributes.position;
 for (let i = 0; i < P.count; i++) {
  const x = P.getX(i),
   y = P.getY(i);
  P.setZ(i, x * x * 0.34 + 0.035 * sin(x * 7 + y * 5) + 0.05 * smooth(0.3, 0.6, x + y));
 }
 g.computeVertexNormals();
 const L = [[g, '#1c3527', at(0, 0, 0)]];
 for (const y of [-0.4, 0.42]) L.push([new V.BoxGeometry(1.0, 0.05, 0.035), '#5b5f58', at(0, y, -0.05)]);
 for (const [x, y, w] of [
  [-0.05, 0.24, 0.62],
  [-0.12, 0.05, 0.48],
  [0.02, -0.16, 0.56]
 ])
  L.push([new V.PlaneGeometry(w, 0.075, 4, 1), '#7f8273', at(x, y, 0.035)]);
 const a = new V.Shape();
 a.moveTo(0, 0.1);
 a.lineTo(0.09, -0.02);
 a.lineTo(0.03, -0.02);
 a.lineTo(0.03, -0.12);
 a.lineTo(-0.03, -0.12);
 a.lineTo(-0.03, -0.02);
 a.lineTo(-0.09, -0.02);
 const s = new V.ShapeGeometry(a);
 L.push([s, '#7f8273', at(0.37, 0.05, 0.09)]);
 for (const [x, y] of [
  [-0.4, 0.45],
  [0.4, 0.45],
  [-0.4, -0.45],
  [0.4, -0.45]
 ])
  L.push([new V.CylinderGeometry(0.024, 0.024, 0.03, 6), '#4b2a1b', at(x, y, 0.07, PI / 2)]);
 return merge(L);
};
const rubble = (r, s, dt = 2) => {
 let g = new V.IcosahedronGeometry(r, dt),
  P = g.attributes.position;
 for (let i = 0; i < P.count; i++) {
  const x = P.getX(i),
   y = P.getY(i),
   z = P.getZ(i),
   q = 0.72 + 0.5 * n3((x / r) * 2.1 + s, (y / r) * 2.1, (z / r) * 2.1) + (dt > 2 ? 0.16 * n3((x / r) * 6, (y / r) * 6 + s, (z / r) * 6) : 0);
  P.setXYZ(i, x * q, y * q, z * q);
 }
 g.computeVertexNormals();
 if (dt > 2) {
  const N = g.attributes.normal;
  for (let i = 0; i < P.count; i++) {
   const l = hypot(P.getX(i), P.getY(i), P.getZ(i)) || 1;
   N.setXYZ(i, lerp(N.getX(i), P.getX(i) / l, 0.75), lerp(N.getY(i), P.getY(i) / l, 0.75), lerp(N.getZ(i), P.getZ(i) / l, 0.75));
  }
 }
 return g;
};
const EARTH = 26;
/** give a body what its kind carries; the parts hide with the body */
export function kit(b, kind) {
 const K = (b.kit = {kind}),
  add = (m, s = true) => {
   m.castShadow = s;
   m.receiveShadow = true;
   m.visible = false;
   scene.add(m);
   return m;
  };
 if (kind === 'lantern') {
  K.halo = new V.Sprite(
   new V.SpriteMaterial({map: haloTex(), color: '#8fffc0', blending: V.AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: 0})
  );
  K.halo.material.onBeforeCompile = q => {
   q.vertexShader = q.vertexShader
    .replace('#include <project_vertex>', '#include <project_vertex>')
    .replace('void main() {', 'varying float vNr;\nvoid main() {')
    .replace('#include <fog_vertex>', '#include <fog_vertex>\nvNr=smoothstep(1.,9.,-mvPosition.z);');
   q.fragmentShader = q.fragmentShader
    .replace('void main() {', 'varying float vNr;\nvoid main() {')
    .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a*=.18+.82*vNr;');
  };
  K.halo.visible = false;
  scene.add(K.halo);
 }
 if (kind === 'hauler') {
  K.post = add(new V.Mesh(postGeo(), rustM()));
  K.sign = add(new V.Mesh(signGeo(), rustM()));
 }
 if (kind === 'digger') {
  K.earth = new V.InstancedMesh(rubble(0.5, 3, 5), std('#6f5c40', {roughness: 1}), EARTH);
  K.earth.frustumCulled = false;
  K.earth.castShadow = true;
  K.earth.receiveShadow = true;
  K.earth.visible = false;
  scene.add(K.earth);
  K.tr = [];
  K.n = 0;
  const z = new V.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < EARTH; i++) {
   K.earth.setMatrixAt(i, z);
   K.tr.push({t: -99, x: 0, z: 0, r: 0, k: 1});
  }
 }
 const sh = b.show;
 b.show = f => {
  sh(f);
  for (const k of ['post', 'sign', 'halo']) if (K[k]) K[k].visible = !!f && !(k === 'sign' && K.off);
  if (K.earth && !f) K.gone = true;
 };
 return b;
}
const kv = v3(),
 kw = v3(),
 km = new V.Matrix4(),
 kq = new V.Quaternion(),
 UP = v3(0, 1, 0);
/** keep what is carried in place. m: {x,z,yaw, glow 0..1, sw 0..1 throat, sign, lift 0..1 post raised, dg {under}} */
export function dress(b, kind, m, d) {
 const K = b.kit;
 if (kind === 'caller') {
  b.sick.uSwell.value = 0.075 * (m.sw || 0) + 0.004 * sin(G.t * 3);
  b.sick.uGlow.value.setRGB(0.05 * (m.sw || 0), 0.008 * (m.sw || 0), 0);
  return;
 }
 if (kind === 'lantern') {
  const g = m.glow ?? 1,
   f = g * (G.calm ? 1 : 0.86 + 0.14 * sin(G.t * 2.1) + 0.05 * sin(G.t * 13.7) * sin(G.t * 3.1));
  b.sick.uGlow.value.setRGB(0.8 * f, 2.3 * f, 1.35 * f);
  if (K) {
   K.halo.position.copy(b.p[1]);
   K.halo.position.y -= 0.08;
   K.halo.scale.setScalar(3.4 + 0.2 * sin(G.t * 1.3));
   K.halo.material.opacity = 0.34 * f;
  }
  return;
 }
 if (!K) return;
 if (kind === 'hauler') {
  const h = b.p[8],
   s = sin(m.yaw),
   c = cos(m.yaw),
   up = m.lift || 0;
  K.post.position.copy(h);
  kv.set(h.x + s * 2.3 - c * -0.25, 0, h.z + c * 2.3 + s * -0.25);
  kv.y = ground(kv.x, kv.z) + 0.42;
  kv.sub(h).normalize();
  if (up) {
   kw.set(-s * 0.25, 0.95, -c * 0.25).normalize();
   if (m.lift > 1) kw.set(-s * 0.95, -0.12, -c * 0.95).normalize();
   kv.lerp(kw, up > 1 ? 1 : up).normalize();
  }
  km.lookAt(kv, O_, UP);
  K.post.quaternion.setFromRotationMatrix(km);
  K.off = m.sign !== undefined && m.sign <= 0;
  K.sign.visible = b.mesh.visible && !K.off;
  kv.lerpVectors(b.p[4], b.p[5], 0.62);
  K.sign.position.set(kv.x - s * 0.16, kv.y + 0.1, kv.z - c * 0.16);
  K.sign.quaternion.setFromAxisAngle(UP, m.yaw + PI);
  K.sign.rotateX(-0.1);
 }
 if (kind === 'digger') {
  const E = K.earth;
  if (!m.dg) {
   E.visible = false;
   return;
  }
  E.visible = true;
  const u = m.dg.under;
  if (u > 0.35 && (K.lx === undefined || hypot(m.x - K.lx, m.z - K.lz) > 0.34)) {
   K.lx = m.x;
   K.lz = m.z;
   const q = K.tr[(K.n = (K.n + 1) % EARTH)];
   q.t = G.t;
   q.x = m.x + 0.16 * sin(K.n * 7);
   q.z = m.z + 0.16 * cos(K.n * 5);
   q.r = K.n * 2.4;
   q.k = 1 + 0.35 * sin(K.n * 3.3);
  }
  for (let i = 0; i < EARTH; i++) {
   const q = K.tr[i],
    a = G.t - q.t,
    h = a > 6 ? 0 : smooth(0, 0.22, a) * (1 - smooth(2.4, 6, a) * 0.85),
    fl = u > 0.5 ? 1 : 0.4,
    shk = a < 0.4 ? 0.03 * sin(G.t * 60 + i) : 0;
   kq.setFromAxisAngle(UP, q.r);
   kv.set(q.x, ground(q.x, q.z) - 0.17 + 0.13 * h + shk, q.z);
   kw.set(1.05 * q.k, 0.62 * h * q.k * fl, 1.05 * q.k);
   km.compose(kv, kq, h ? kw : kw.setScalar(1e-4));
   E.setMatrixAt(i, km);
  }
  E.instanceMatrix.needsUpdate = true;
 }
}
const O_ = v3();
// lumps a hauler throws
export const CHUNKS = [];
export function chunkPool() {
 if (CHUNKS.length) return;
 const m = std('#7d776c', {roughness: 0.95});
 for (let i = 0; i < 3; i++) {
  const g = new V.Mesh(rubble(0.3, i * 9), m);
  g.castShadow = true;
  g.visible = false;
  scene.add(g);
  CHUNKS.push({g, on: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0});
 }
}
