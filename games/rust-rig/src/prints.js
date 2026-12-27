// Footprints: boots of people, bare feet of the infected, drag marks of those who crawl. They tell who went where.
import {V, G, hypot, sin, cos, atan2} from './core.js';
import {scene} from './look.js';
import {ground, surf, inside} from './world.js';
import {M} from './monsters.js';
import {RA} from './raiders.js';
const N = 1400,
 LIFE = 260;
// how deep a foot goes into each ground, and what light is left in the hole
const KIND = {snow: [1, [0.46, 0.53, 0.66]], sand: [1, [0.4, 0.35, 0.31]], mud: [0.95, [0.36, 0.34, 0.32]], dirt: [0.6, [0.42, 0.39, 0.36]]};
const pos = new Float32Array(N * 12),
 uv = new Float32Array(N * 8),
 tint = new Float32Array(N * 16),
 inf = new Float32Array(N * 8),
 ix = new Uint32Array(N * 6);
for (let i = 0; i < N; i++) {
 const b = i * 4;
 ix.set([b, b + 1, b + 2, b, b + 2, b + 3], i * 6);
 uv.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8);
}
const geo = new V.BufferGeometry(),
 A = (n, a, k) => {
  const t = new V.BufferAttribute(a, k);
  t.setUsage(V.DynamicDrawUsage);
  geo.setAttribute(n, t);
  return t;
 },
 aP = A('position', pos, 3),
 aT = A('tint', tint, 4),
 aI = A('inf', inf, 2);
A('uv', uv, 2);
geo.setIndex(new V.BufferAttribute(ix, 1));
const uT = {value: 0};
const mat = new V.ShaderMaterial({
 transparent: true,
 depthWrite: false,
 blending: V.MultiplyBlending,
 polygonOffset: true,
 polygonOffsetFactor: -2,
 polygonOffsetUnits: -4,
 side: V.DoubleSide,
 toneMapped: false,
 uniforms: {uT},
 vertexShader:
  'attribute vec4 tint;attribute vec2 inf;varying vec4 vT;varying vec3 vU;varying float vD,vA;uniform float uT;void main(){vT=tint;vU=vec3(uv*2.-1.,inf.x);vA=inf.y>0.?1.-smoothstep(' +
  (LIFE * 0.6).toFixed(1) +
  ',' +
  LIFE.toFixed(1) +
  ',uT-inf.y):0.;vec4 m=modelViewMatrix*vec4(position,1.);vD=length(m.xyz);gl_Position=projectionMatrix*m;}',
 // kind 0: boot with a heel and tread. 1: bare foot with toes. 2: a drag mark
 fragmentShader: `varying vec4 vT;varying vec3 vU;varying float vD,vA;
float el(vec2 p,vec2 c,vec2 r){return length((p-c)/r);}
void main(){if(vA<=0.||vD>42.)discard;vec2 p=vU.xy;float d;
if(vU.z<.5){d=min(el(p,vec2(0.,.28),vec2(.5,.62)),el(p,vec2(0.,-.62),vec2(.4,.3)));}
else if(vU.z<1.5){d=min(el(p,vec2(.05,.2),vec2(.42,.42)),el(p,vec2(-.05,-.55),vec2(.33,.36)));for(int i=0;i<5;i++){float f=float(i)-2.;d=min(d,el(p,vec2(f*.2+.04,.76-.05*f*f+.04*f),vec2(.1,.13)));}}
else d=max(abs(p.x+.18*sin(p.y*5.))/.8,abs(p.y)*.96);
float hole=1.-smoothstep(.72,1.02,d),rim=smoothstep(.95,1.12,d)*(1.-smoothstep(1.15,1.5,d));
if(vU.z<.5&&vD<7.)hole*=.82+.18*step(.4,fract(p.y*5.+abs(p.x)*1.2));
float side=clamp(.5+.6*p.x,0.,1.),a=vT.a*vA*(1.-smoothstep(26.,42.,vD));
vec3 c=mix(vec3(1.),vT.rgb*(.8+.4*side),hole*a);c*=1.+rim*a*.3*(1.-side*.6);gl_FragColor=vec4(c,1.);}`
});
const mesh = new V.Mesh(geo, mat);
mesh.frustumCulled = false;
mesh.renderOrder = 1;
scene.add(mesh);
let n = 0,
 dirty = false;
function lay(x, z, yaw, w, l, kind, K, k) {
 const fx = -sin(yaw),
  fz = -cos(yaw),
  rx = cos(yaw),
  rz = -sin(yaw),
  o = n * 4;
 [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1]
 ].forEach(([a, b], j) => {
  const px = x + rx * w * a + fx * l * b,
   pz = z + rz * w * a + fz * l * b,
   q = o + j;
  pos[q * 3] = px;
  pos[q * 3 + 1] = ground(px, pz) + 0.035;
  pos[q * 3 + 2] = pz;
  tint.set([K[1][0], K[1][1], K[1][2], K[0] * k], q * 4);
  inf[q * 2] = kind;
  inf[q * 2 + 1] = G.t + 0.01;
 });
 n = (n + 1) % N;
 dirty = true;
}
// `e` keeps where its last step was. gap: metres between two steps
function walk(e, x, z, kind, gap, big = 1) {
 if (e.px0 === undefined || hypot(x - e.px0, z - e.pz0) > 4) {
  e.px0 = x;
  e.pz0 = z;
  return;
 }
 const dx = x - e.px0,
  dz = z - e.pz0,
  l = hypot(dx, dz);
 if (l < gap) return;
 e.px0 = x;
 e.pz0 = z;
 const K = KIND[surf(x, z).n];
 if (!K || inside(x, z)) return;
 const a = atan2(-dx, -dz);
 if (kind === 2) {
  lay(x, z, a, 0.2 * big, l * 0.62, 2, K, 0.7);
  return;
 }
 e.pfs = -(e.pfs || 1);
 const s = e.pfs * 0.11 * big;
 lay(x + cos(a) * s, z - sin(a) * s, a - e.pfs * 0.12, 0.085 * big * (kind ? 1.05 : 1.15), 0.175 * big * (kind ? 0.95 : 1), kind, K, 1);
}
const HUGE = new Set(['brute', 'hauler']),
 SKIP = new Set(['digger', 'watcher']);
export function stepPrints(P) {
 uT.value = G.t;
 for (const p of P)
  if (p.on && p.mode === 'foot' && p.gnd !== false && !p.mv && !p.gr && !((p.y ?? 0) - ground(p.x, p.z) > 0.3))
   walk(p, p.x, p.z, p.sl ? 2 : 0, p.sl ? 0.3 : p.cr ? 0.48 : 0.72);
 for (const m of M) {
  if (!m.b || SKIP.has(m.t) || m.air > 0.2 || m.s === 'dead' || m.s === 'off' || m.s === 'rag' || m.s === 'ride' || m.s === 'lurk' || m.yc > 0.2) continue;
  walk(m, m.x, m.z, m.t === 'crawler' ? 2 : 1, m.t === 'crawler' ? 0.34 : HUGE.has(m.t) ? 1.15 : 0.7, HUGE.has(m.t) ? 2.1 : m.t === 'crawler' ? 0.9 : 1);
 }
 for (const r of RA) if (r.b && !r.car && !r.on && r.s !== 'dead' && r.s !== 'off') walk(r, r.x, r.z, 0, 0.72);
 if (dirty) {
  dirty = false;
  aP.needsUpdate = aT.needsUpdate = aI.needsUpdate = true;
 }
}
export function clearPrints() {
 inf.fill(0);
 aI.needsUpdate = true;
 n = 0;
}
