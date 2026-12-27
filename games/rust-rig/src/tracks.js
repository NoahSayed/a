// Marks that tyres leave: pressed lines in sand, mud and snow, black rubber on the road when a wheel slides.
// Each wheel owns a ring of strips. They darken what is under them, so they follow the light of the place by themselves.
import {V, G, hypot, abs, min, max, clamp} from './core.js';
import {scene} from './look.js';
import {ground, surf} from './world.js';
import {TR, ENG} from './truck.js';
import {CARS} from './cars.js';
const N = 170,
 WHEELS = 4 + 6 * 2,
 STEP = 0.42;
// how strong a rolling wheel marks each ground, how strong a sliding one does, and how much light stays in each colour
const KIND = {
 road: [0, 0.8, [0.2, 0.2, 0.21]],
 wood: [0, 0.5, [0.3, 0.28, 0.26]],
 sand: [0.62, 0.95, [0.5, 0.47, 0.44]],
 dirt: [0.5, 0.85, [0.42, 0.4, 0.38]],
 mud: [0.95, 1, [0.3, 0.29, 0.28]],
 snow: [0.8, 1, [0.5, 0.56, 0.66]],
 ice: [0.12, 0.3, [0.72, 0.76, 0.82]]
};
const pos = new Float32Array(WHEELS * N * 4 * 3),
 uv = new Float32Array(WHEELS * N * 4 * 2),
 col = new Float32Array(WHEELS * N * 4 * 4),
 ix = new Uint32Array(WHEELS * N * 6);
for (let i = 0; i < WHEELS * N; i++) {
 const b = i * 4;
 ix.set([b, b + 1, b + 2, b, b + 2, b + 3], i * 6);
}
const geo = new V.BufferGeometry(),
 A = (n, a, k) => {
  const t = new V.BufferAttribute(a, k);
  t.setUsage(V.DynamicDrawUsage);
  geo.setAttribute(n, t);
  return t;
 },
 aP = A('position', pos, 3),
 aU = A('uv', uv, 2),
 aC = A('tint', col, 4);
geo.setIndex(new V.BufferAttribute(ix, 1));
const mat = new V.ShaderMaterial({
 transparent: true,
 depthWrite: false,
 blending: V.MultiplyBlending,
 polygonOffset: true,
 polygonOffsetFactor: -2,
 polygonOffsetUnits: -4,
 side: V.DoubleSide,
 toneMapped: false,
 vertexShader:
  'attribute vec4 tint;varying vec4 vT;varying vec2 vU;varying float vD;void main(){vT=tint;vU=uv;vec4 m=modelViewMatrix*vec4(position,1.);vD=length(m.xyz);gl_Position=projectionMatrix*m;}',
 // tread blocks close by, a plain band further off
 fragmentShader:
  'varying vec4 vT;varying vec2 vU;varying float vD;void main(){float x=abs(vU.x*2.-1.),e=smoothstep(1.,.72,x),q=fract(vU.y*5.+x*.7),t=smoothstep(.0,.12,q)*smoothstep(.62,.5,q)*smoothstep(.04,.14,x);t=mix(t,.55,smoothstep(5.,16.,vD));float a=vT.a*e*(.5+.75*t)*smoothstep(75.,40.,vD);gl_FragColor=vec4(mix(vec3(1.),vT.rgb,clamp(a,0.,1.)),1.);}'
});
const mesh = new V.Mesh(geo, mat);
mesh.frustumCulled = false;
mesh.renderOrder = 1;
scene.add(mesh);
const W = Array.from({length: WHEELS}, () => ({n: 0, x: 0, y: 0, z: 0, on: false, d: 0, l: null}));
let dirty = false;
function lay(i, x, z, w, k, c) {
 const q = W[i];
 if (!q.on) {
  q.x = x;
  q.z = z;
  q.on = true;
  q.l = null;
  return;
 }
 const dx = x - q.x,
  dz = z - q.z,
  l = hypot(dx, dz);
 if (l > 4) {
  q.on = false;
  return;
 }
 if (l < STEP) return;
 const nx = (-dz / l) * w,
  nz = (dx / l) * w,
  L = q.l && q.lk > 0 ? q.l : [q.x + nx, q.z + nz, q.x - nx, q.z - nz],
  R = [x + nx, z + nz, x - nx, z - nz],
  b = (i * N + q.n) * 4;
 q.d += l;
 const k0 = q.l ? q.lk : 0;
 if (k > 0.02 || k0 > 0.02) {
  const P = [
   [L[0], L[1], 0, q.d - l, k0],
   [L[2], L[3], 1, q.d - l, k0],
   [R[2], R[3], 1, q.d, k],
   [R[0], R[1], 0, q.d, k]
  ];
  for (let j = 0; j < 4; j++) {
   const [a, e, u, v, s] = P[j],
    o = b + j;
   pos[o * 3] = a;
   pos[o * 3 + 1] = ground(a, e) + 0.022;
   pos[o * 3 + 2] = e;
   uv[o * 2] = u;
   uv[o * 2 + 1] = v;
   col.set([c[0], c[1], c[2], s], o * 4);
  }
  q.n = (q.n + 1) % N;
  dirty = true;
 }
 q.l = R;
 q.lk = k;
 q.x = x;
 q.z = z;
}
const T3 = new V.Vector3();
export function stepTracks() {
 for (let i = 0; i < 4; i++) {
  const w = TR.wh[i];
  if (!w) continue;
  if (TR.ghost || !(w.n > 0) || TR.parts[w.k] <= 0) {
   W[i].on = false;
   continue;
  }
  TR.toWorld(T3.set(w.x, 0, w.z), T3);
  const K = KIND[w.s] || KIND.dirt,
   sl = w.lock || w.spin ? 1 : clamp((w.slip - 1.1) * 0.6, 0, 1);
  lay(i, T3.x, T3.z, 0.17, K[0] + (K[1] - K[0]) * sl, K[2]);
 }
 for (let c = 0; c < 6; c++) {
  const o = CARS[c];
  for (let j = 0; j < 2; j++) {
   const i = 4 + c * 2 + j;
   if (!o || !o.on || !o.wh) {
    W[i].on = false;
    continue;
   }
   const w = o.wh[o.wh.length - 2 + j] || o.wh[0];
   if (w.off || !(w.n > 0)) {
    W[i].on = false;
    continue;
   }
   T3.set(w.x - o.K.C.x, 0, w.z - o.K.C.z).applyQuaternion(o.q);
   const x = o.p.x + T3.x,
    z = o.p.z + T3.z,
    K = KIND[surf(x, z).n] || KIND.dirt,
    sl = w.lock || w.spin ? 1 : 0;
   lay(i, x, z, 0.12, K[0] + (K[1] - K[0]) * sl, K[2]);
  }
 }
 if (dirty) {
  dirty = false;
  aP.needsUpdate = aU.needsUpdate = aC.needsUpdate = true;
 }
}
export function clearTracks() {
 col.fill(0);
 for (const q of W) {
  q.on = false;
  q.l = null;
 }
 dirty = true;
}
