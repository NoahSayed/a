// A supply drop: the convoy throws a crate out of a plane. Good things inside, but the smoke and the noise bring others.
import {V, G, sin, cos, min, max, abs, hypot, PI, clamp, lerp, ease, atan2, wrap, rnd, pick, floor} from './core.js';
import * as Look from './look.js';
import {scene, puff} from './look.js';
import {Kit, ground, WIDE, roadX, collide, inside, circ, lamp, LAMPS} from './world.js';
import {M, spawn, noise} from './monsters.js';
import {spawnRaider} from './raiders.js';
import {TR} from './truck.js';
import {S} from './sound.js';
import {add, giveGun, note, WPN} from './gear.js';
import {addItem} from './players.js';
export const DROP = {s: 'no'};
const D = DROP,
 WIN = [
  [-190, 40],
  [410, 560],
  [690, 745],
  [1090, 1380]
 ];
let box = null,
 chute = null,
 lines = null,
 L = null,
 col = null;
function build() {
 const m = Look.M,
  k = new Kit();
 box = new V.Group();
 k.rb(m.plank, 0, 0.45, 0, 1.15, 0.8, 0.85, 0.03);
 for (const e of [-1, 1]) {
  k.rb(m.steel, e * 0.36, 0.45, 0, 0.06, 0.83, 0.88, 0.01);
  k.rb(m.wood, 0, 0.07, e * 0.3, 1.2, 0.1, 0.12, 0.01);
  for (const z of [-1, 1]) k.rb(m.wood, e * 0.56, 0.45, z * 0.41, 0.08, 0.86, 0.08, 0.01);
 }
 k.rb(m.yellow, 0, 0.88, 0, 0.5, 0.02, 0.4, 0.005);
 k.cyl(m.red, 0.42, 0.93, 0.25, 0.035, 0.035, 0.16);
 k.cyl(m.dark, 0.42, 1.02, 0.25, 0.02, 0.03, 0.03);
 for (const e of [-1, 1]) k.put(m.steel, new V.TorusGeometry(0.05, 0.012, 6, 14), e * 0.36, 0.9, 0, 0, PI / 2, 0);
 k.done(box);
 scene.add(box);
 // sixteen gores that bulge between the seams
 const P = [],
  C = [],
  I = [],
  n = 64,
  r = 9,
  a = new V.Color('#8d8a78'),
  b = new V.Color('#a5442c'),
  q = new V.Color();
 for (let j = 0; j <= r; j++)
  for (let i = 0; i <= n; i++) {
   const u = (i / n) * PI * 2,
    t = 0.06 + (j / r) * 1.42,
    g = abs(sin(u * 8)),
    R = 2.5 * sin(t) * (1 + 0.05 * g * t),
    y = 1.75 * cos(t) - (1 - g) * 0.1 * t;
   P.push(cos(u) * R, y, sin(u) * R);
   q.copy(floor((i / n) * 16) % 4 === 0 ? b : a).multiplyScalar(0.75 + 0.25 * g);
   C.push(q.r, q.g, q.b);
  }
 for (let j = 0; j < r; j++)
  for (let i = 0; i < n; i++) {
   const x = j * (n + 1) + i,
    y = x + n + 1;
   I.push(x, x + 1, y, y, x + 1, y + 1);
  }
 const g = new V.BufferGeometry();
 g.setAttribute('position', new V.Float32BufferAttribute(P, 3));
 g.setAttribute('color', new V.Float32BufferAttribute(C, 3));
 g.setIndex(I);
 g.computeVertexNormals();
 chute = new V.Mesh(g, new V.MeshStandardMaterial({vertexColors: true, side: V.DoubleSide, roughness: 0.95}));
 chute.castShadow = true;
 scene.add(chute);
 const lp = [];
 for (let i = 0; i < 16; i++) {
  const u = ((i + 0.5) / 16) * PI * 2;
  lp.push(cos(u) * 2.5, 0.1, sin(u) * 2.5, cos(u) * 0.3, -3.6, sin(u) * 0.25);
 }
 const lg = new V.BufferGeometry();
 lg.setAttribute('position', new V.Float32BufferAttribute(lp, 3));
 lines = new V.LineSegments(lg, new V.LineBasicMaterial({color: '#3a372f'}));
 chute.add(lines);
 for (const o of [box, chute])
  o.traverse(e => {
   if (e.isMesh) e.castShadow = e.receiveShadow = true;
  });
}
// the cloth sinks to one side and lies there in folds, on the ground as it is
let folded = 0,
 dome = null;
function fold(c) {
 const p = chute.geometry.attributes.position;
 dome ??= p.array.slice();
 folded = c;
 const cy = cos(D.yaw),
  sy = sin(D.yaw),
  ox = cos(D.yaw + 1) * 2.95,
  oz = sin(D.yaw + 1) * 2.95,
  k = c * c * (3 - 2 * c);
 for (let i = 0; i < p.count; i++) {
  const x0 = dome[i * 3],
   y0 = dome[i * 3 + 1],
   z0 = dome[i * 3 + 2];
  if (!c) {
   p.setXYZ(i, x0, y0, z0);
   continue;
  }
  const x = x0 * cy + z0 * sy,
   z = -x0 * sy + z0 * cy,
   r = hypot(x, z),
   a = atan2(z, x),
   q = 0.62 + 0.16 * sin(a * 3 + D.w) + 0.09 * sin(a * 7 + 1),
   tx = ox + x * q,
   tz = oz + z * q,
   w = 0.5 + 0.5 * sin(r * 5 + sin(a * 5) * 1.7),
   ty = ground(D.x + tx, D.z + tz) - D.y + 0.03 + 0.2 * w * (1 - r / 2.9) + 0.07 * abs(sin(a * 8 + r * 2));
  p.setXYZ(i, lerp(x + ox * k * 0.8, tx, k), lerp(y0 + 4.5 * (1 - k), ty, k), lerp(z + oz * k * 0.8, tz, k));
 }
 p.needsUpdate = true;
 chute.geometry.computeVertexNormals();
 chute.geometry.boundingSphere = null;
}
const off = () => {
 if (box) box.visible = chute.visible = false;
 if (L) {
  const i = LAMPS.indexOf(L);
  if (i >= 0) LAMPS.splice(i, 1);
  L = null;
 }
 if (col) col.off = true;
};
/** k: the area the trip starts in. One drop in every area, each time somewhere else */
export function resetDrop(k) {
 off();
 Object.assign(D, {
  s: 'no',
  at: WIN.map((w, i) => (i < k ? null : (i === k ? max(w[0], [-400, 345, 668, 1040][k] + 30 + rnd() * 50) : w[0]) + rnd() * (w[1] - w[0]) * 0.8)),
  t: 0
 });
}
function place(s) {
 for (let i = 0; i < 40; i++) {
  const q = s + rnd() * 34,
   sd = rnd() < 0.5 ? -1 : 1,
   x = roadX(q) + sd * (WIDE(q) + 6.6 + rnd() * (s < 1000 ? 7 : 3)),
   z = -q,
   h = ground(x, z),
   o = {x, z};
  if (inside(x, z) || abs(h - ground(roadX(q), z)) > 2.2 || abs(ground(x + 1, z) - h) > 0.45 || abs(ground(x, z + 1) - h) > 0.45) continue;
  collide(o, 1.1);
  if (hypot(o.x - x, o.z - z) < 0.01) return {x, z, y: h};
 }
 return null;
}
export function stepDrop(P, d) {
 const s = -TR.p.z;
 if (D.s === 'no' || D.s === 'gone') {
  const i = D.at?.findIndex(a => a !== null && s > a) ?? -1;
  if (i >= 0) {
   const late = s > D.at[i] + 90;
   D.at[i] = null;
   if (late) return;
   const q = place(s + 95);
   if (!q) return;
   off();
   if (!box) build();
   Object.assign(D, q, {s: 'fall', t: 0, a: i, got: false, yaw: rnd() * 6, h: 68, cl: 0, heard: 0, w: rnd() * 6});
   box.visible = chute.visible = true;
   S.radio?.();
   S.noise(1.6, 2300, 0.16, 0, 'bandpass');
   G.say?.('Radio: "Supply crate coming down ahead of you. Red smoke. Everything near it heard the plane."', 7);
   for (let j = 0; j < 3; j++) {
    S.tone(62 + j * 5, 48, 7, 0.16, (rnd() - 0.5) * 0.8, 'sawtooth', 240, j * 0.4);
   }
  }
  return;
 }
 D.t += d;
 const e = abs(s + D.z);
 if (e > 190 && s > -D.z) {
  off();
  D.s = 'gone';
  return;
 }
 if (D.s === 'fall') {
  D.h -= d * (D.h > 1.2 ? 4.6 : 3.4);
  if (D.h <= 0) {
   D.h = 0;
   D.s = 'down';
   D.t = 0;
   S.thud(D.x, D.z, 1.3);
   for (let i = 0; i < 10; i++)
    puff(D.x + (rnd() - 0.5), D.y + 0.1, D.z + (rnd() - 0.5), {
     vx: (rnd() - 0.5) * 3,
     vz: (rnd() - 0.5) * 3,
     vy: 0.5,
     s: 0.4,
     g: 1,
     l: 1.6,
     a: 0.3,
     r: 0.4,
     gn: 0.35,
     b: 0.28
    });
   col = circ(D.x, D.z, 0.72, {tall: false});
  }
 } else {
  D.cl = min(1, D.cl + d / 2.6);
  if (D.s === 'down' && !D.heard && D.t > 5) {
   D.heard = 1;
   noise(D.x, D.z, 55);
   const n = 1 + min(3, G.P.filter(p => p.on).length);
   for (let i = 0; i < n; i++) come('runner');
  }
 }
 if (D.s !== 'open' && (D.pf = (D.pf || 0) - d) < 0) {
  D.pf = 0.085;
  const y = D.y + D.h + 1.02;
  puff(D.x + cos(D.yaw) * 0.4, y, D.z - sin(D.yaw) * 0.4, {
   vx: (rnd() - 0.5) * 0.5,
   vz: (rnd() - 0.5) * 0.5,
   vy: 2.1 + rnd() * 0.7,
   s: 0.22,
   g: 0.75,
   l: 6 + rnd() * 2.5,
   a: 0.4,
   r: 0.62,
   gn: 0.045,
   b: 0.03,
   dr: 0.22,
   gy: -999
  });
 }
}
function come(t) {
 for (let i = 0; i < 12; i++) {
  const a = rnd() * 6.28,
   x = D.x + sin(a) * (26 + rnd() * 10),
   z = D.z + cos(a) * (26 + rnd() * 10),
   q = {x, z};
  collide(q, 0.5);
  if (inside(q.x, q.z) || G.P.some(p => p.on && hypot(p.x - q.x, p.z - q.z) < 17)) continue;
  if (t === 'raider') {
   const r = spawnRaider(q.x, q.z, {s: 'hunt'});
   if (r) r.tgt = G.P.filter(p => p.on && p.mode === 'foot').sort((a, b) => hypot(a.x - D.x, a.z - D.z) - hypot(b.x - D.x, b.z - D.z))[0] || null;
   return;
  }
  const m = spawn(t, q.x, q.z, a, 'hunt');
  m.goal = {x: D.x, z: D.z};
  m.gt = 14;
  return;
 }
}
G.dropHere = p => {
 if (D.s !== 'down' || p.carry) return null;
 const x = D.x - p.x,
  z = D.z - p.z;
 if (hypot(x, z) > 1.95 || abs(wrap(atan2(-x, -z) - p.yaw)) > 1.1) return null;
 return {
  k: 'dp',
  t: 'Hold {use}: break the crate open',
  h: 1.8,
  snd: 1,
  do() {
   D.s = 'open';
   D.t = 0;
   const n = G.P.filter(q => q.on).length;
   S.open?.('crate');
   S.thud(D.x, D.z, 0.8);
   add('shells', 6 + 4 * n);
   add('bullets', 14 + 10 * n);
   add('bandage', n);
   add('medkit', 1);
   if (D.a > 0) add('rifle', 10);
   const g = pick(
    ['revolver', 'smg', 'shotgun', 'rifle', 'crossbow', 'lmg', 'flamer', 'sniper'].filter(i => WPN[i] && (D.a > 0 || !/lmg|sniper|flamer/.test(i)))
   );
   giveGun(p, g);
   addItem('can', D.x + cos(D.yaw) * 1.25, D.z - sin(D.yaw) * 1.25, {temp: true, L: 20});
   note(p, 'Ammo, bandages, a medkit, petrol and a ' + WPN[g].n.toLowerCase());
   for (let i = 0; i < n; i++) come(D.a === 1 || D.a === 2 ? 'runner' : rnd() < 0.5 ? 'raider' : 'runner');
   G.say?.('They heard that. Get back to the truck', 4);
  }
 };
};
export function drawDrop(n, d) {
 if (!box?.visible || D.s === 'no' || D.s === 'gone') return;
 const f = D.h > 0 ? 1 : 0,
  sw = f * sin(n * 0.0011 + D.w) * 0.13,
  sx = f * cos(n * 0.0009 + D.w) * 0.1;
 box.position.set(D.x, D.y + D.h, D.z);
 box.rotation.set(sx, D.yaw + f * D.h * 0.02, sw);
 const c = D.cl;
 chute.visible = c < 1 || D.s === 'down' || D.s === 'open';
 if (!c) {
  chute.position.set(D.x + sin(sw) * -4 * f, D.y + D.h + 4.5, D.z);
  chute.rotation.set(sx * 0.6, D.yaw, sw * 0.6);
  chute.scale.setScalar(1);
  if (folded) fold(0);
 } else if (folded < 1) {
  chute.rotation.set(0, 0, 0);
  chute.position.set(D.x, D.y, D.z);
  fold(c);
 }
 lines.visible = c < 0.3;
 if (!L) L = lamp(D.x, D.y + D.h + 1.3, D.z, '#ff3a22', 10, 15);
 L.x = box.position.x;
 L.y = D.y + D.h + 1.35;
 L.z = box.position.z;
 L.i = D.s === 'open' ? max(0, (L.i || 0) - d * 30) : G.calm ? 9 : 9 + 2.5 * sin(n * 0.021) * sin(n * 0.013);
}
