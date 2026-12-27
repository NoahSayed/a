// People: walking, seats, getting in and out, tools, the meter, and every way to be grabbed.
import {fling, pass} from './doors.js';
import {feetOf} from './bodies.js';
import * as Cargo from './cargo.js';
import {V, G, T, sin, cos, atan2, hypot, min, max, abs, PI, floor, clamp, lerp, smooth, ease, wrap, rnd, pick} from './core.js';
import {HP_, fireHarpoon} from './harpoon.js';
import {ground, collide, near, segHit, los, surf, inside, root, Kit, ITEMS, GARAGES, ANCH, HOT, gate, log} from './world.js';
import {M, scene, spot, beam, flashL, puff, burst, DUST, U} from './look.js';
import {makeBody, fpHand, fpUpper, coatMat, COLS, COATS, HATS} from './body.js';
import {TR, SEATS, ENG, RIG, PARKED, swapRig, W, winchTake, winchFix, winchStow, reel, anchorNear, logNear, rollLog} from './truck.js';
import {read, none, nm, rumble} from './input.js';
import {
 WPN,
 curGun,
 magOf,
 dmgOf,
 starter,
 gunCopy,
 nextGun,
 giveGun,
 bag,
 add,
 words,
 note,
 take,
 open,
 PAGES,
 stepMenu,
 heal,
 stepHeal,
 toss,
 useHere,
 noteHere,
 save,
 fireFlare,
 lob
} from './gear.js';
import {CARS, pushOutCars} from './cars.js';
import {RA, hurtRaider} from './raiders.js';
import * as Look from './look.js';
import {shotQ} from './fx.js';
import {S} from './sound.js';
import {hurtM, freeM, noise, knockM} from './monsters.js';
import {smash} from './breaks.js';
import {yardHere} from './yard.js';
import {
 support,
 block,
 ledge,
 LED,
 SUP,
 shoveLoose,
 kickLoose,
 reachLoose,
 looseAhead,
 lift,
 carry as carryLoose,
 letGo,
 throwV,
 velOf,
 floorY
} from './objects.js';
import {propMesh, animGun, setMods, spent, REL, relHand, relHold} from './props.js';
const v1 = new V.Vector3(),
 v2 = new V.Vector3(),
 v3 = new V.Vector3(),
 q1 = new V.Quaternion(),
 q2 = new V.Quaternion(),
 e1 = new V.Euler(0, 0, 0, 'YXZ'),
 m1 = new V.Matrix4();
export const P = G.P,
 ID4 = new V.Matrix4();
// ---- things to carry ----
export function canMesh() {
 const g = new V.Group(),
  k = new Kit();
 k.rb(M.red, 0, 0, 0, 0.17, 0.42, 0.34, 0.03);
 k.box(M.red, 0, 0.26, 0.02, 0.04, 0.03, 0.2);
 for (const z of [-0.07, 0.11]) k.box(M.red, 0, 0.235, z, 0.04, 0.06, 0.03);
 k.cyl(M.steel, 0, 0.25, -0.13, 0.028, 0.028, 0.08);
 k.box(M.steel, 0.088, 0, 0, 0.004, 0.3, 0.03, 0.7);
 k.box(M.steel, 0.088, 0, 0, 0.004, 0.3, 0.03, -0.7);
 k.done(g);
 return g;
}
const cap1 = s => s[0].toUpperCase() + s.slice(1);
/** a whole engine: block, heads, pulleys, pipes. Each kind has its own colour and shape */
export function engineMesh(e) {
 const g = new V.Group(),
  k = new Kit(),
  v = e === 'v8',
  s = e === 'van',
  d = e === 'diesel',
  L = s ? 0.42 : d ? 0.66 : 0.54;
 k.rb(d ? M.rust : M.steel, 0, 0, 0, v ? 0.3 : 0.24, 0.26, L, 0.03);
 k.rb(M.dark, 0, -0.17, 0.02, 0.2, 0.1, L * 0.8, 0.03);
 if (v)
  for (const q of [-1, 1]) {
   k.rb(M.red, q * 0.15, 0.17, 0, 0.15, 0.12, L * 0.92, 0.03, 0, 0, -q * 0.75);
   for (let i = 0; i < 4; i++) k.cyl(M.rust, q * 0.25, 0.06, -0.19 + i * 0.125, 0.022, 0.022, 0.14, 0, 0, q * 1.1);
  }
 else {
  k.rb(d ? M.yellow : s ? M.steel : M.red, 0, 0.2, 0, 0.17, 0.13, L * 0.94, 0.03);
  for (let i = 0; i < (s ? 4 : 6); i++) {
   k.cyl(M.steel, 0, 0.275, -L * 0.4 + (i * L * 0.8) / (s ? 3 : 5), 0.014, 0.014, 0.02);
   k.cyl(M.rust, 0.16, 0.08, -L * 0.38 + (i * L * 0.76) / (s ? 3 : 5), 0.02, 0.02, 0.12, 0, 0, 1.2);
  }
 }
 k.cyl(M.dark, 0, v ? 0.3 : 0.33, 0.02, v ? 0.15 : 0.1, v ? 0.15 : 0.1, 0.07, 0, 0, 0, 20);
 k.cyl(M.steel, 0, v ? 0.34 : 0.37, 0.02, 0.05, 0.05, 0.03);
 for (const [x, y, r] of [
  [0, -0.05, 0.1],
  [-0.1, 0.1, 0.055],
  [0.11, 0.08, 0.045]
 ])
  k.cyl(M.steel, x, y, -L / 2 - 0.035, r, r, 0.035, PI / 2, 0, 0, 18);
 k.put(M.rubber, new V.TorusGeometry(0.11, 0.012, 6, 22), 0, 0.03, -L / 2 - 0.045);
 k.cyl(M.steel, 0, -0.02, L / 2 + 0.05, 0.13, 0.15, 0.1, PI / 2, 0, 0, 18);
 k.put(M.steel, new V.TorusGeometry(0.03, 0.009, 6, 14), 0, 0.31, L * 0.38);
 k.put(M.steel, new V.TorusGeometry(0.03, 0.009, 6, 14), 0, 0.31, -L * 0.38);
 k.done(g);
 return g;
}
/** 12 volts, two posts, a rope to carry it by */
export function battMesh() {
 const g = new V.Group(),
  k = new Kit();
 k.rb(M.rubber, 0, 0, 0, 0.2, 0.2, 0.34, 0.012);
 k.rb(M.dark, 0, 0.105, 0, 0.205, 0.03, 0.345, 0.01);
 for (let i = 0; i < 6; i++) k.cyl(M.rubber, 0, 0.125, -0.125 + i * 0.05, 0.014, 0.014, 0.012, 0, 0, 0, 10);
 for (const s of [-1, 1]) {
  k.cyl(s > 0 ? M.red : M.dark, 0.05, 0.128, s * 0.125, 0.024, 0.024, 0.016, 0, 0, 0, 14);
  k.cyl(M.steel, 0.05, 0.15, s * 0.125, 0.011, 0.009, 0.04, 0, 0, 0, 12);
 }
 k.rb(M.yellow, 0.101, 0.01, 0, 0.004, 0.11, 0.24, 0.002);
 k.rb(M.dark, 0.1035, 0.03, 0, 0.002, 0.03, 0.18, 0.001);
 for (const s of [-1, 1]) k.cyl(M.steel, 0, 0.09, s * 0.174, 0.007, 0.007, 0.07, 0, 0, PI / 2, 8);
 k.put(M.canvas, new V.TorusGeometry(0.172, 0.008, 7, 22, PI), 0, 0.09, 0, 0, PI / 2);
 k.done(g);
 return g;
}
/** a headlight on its own: chrome ring, ribbed glass, a dented tin back with a wire */
export function lampMesh(o) {
 const g = new V.Group(),
  k = new Kit(),
  q = new V.Group(),
  lt = (m, a, n = 32) =>
   k.put(
    m,
    new V.LatheGeometry(
     a.map(([x, y]) => new V.Vector2(x, y)),
     n
    ),
    0,
    0,
    0
   );
 lampGl ??= new V.MeshPhysicalMaterial({color: '#dfe4e2', roughness: 0.08, transparent: true, opacity: 0.2, depthWrite: false, side: V.DoubleSide});
 lampMr ??= new V.MeshStandardMaterial({color: '#6f767a', roughness: 0.24, metalness: 1, side: V.DoubleSide});
 lampRb ??= new V.MeshPhysicalMaterial({color: '#f4f6f2', roughness: 0.15, transparent: true, opacity: 0.42, depthWrite: false});
 lt(M.rust, [
  [0, -0.17],
  [0.05, -0.168],
  [0.1, -0.14],
  [0.15, -0.08],
  [0.172, -0.02],
  [0.176, 0]
 ]);
 k.put(M.steel, new V.TorusGeometry(0.18, 0.014, 10, 40), 0, 0.008, 0, PI / 2);
 for (const a of [0.6, 3.74]) k.rb(M.steel, cos(a) * 0.198, 0.004, sin(a) * 0.198, 0.03, 0.022, 0.022, 0.004, 0, -a);
 lt(lampMr, [
  [0.166, 0.004],
  [0.13, -0.055],
  [0.085, -0.1],
  [0.035, -0.125],
  [0, -0.13]
 ]);
 k.cyl(M.steel, 0, -0.105, 0, 0.022, 0.024, 0.05, 0, 0, 0, 14);
 k.sph(M.brass, 0, -0.045, 0, 0.027, 0.034, 0.027);
 k.cyl(M.dark, 0, -0.012, 0, 0.022, 0.024, 0.02, 0, 0, 0, 14);
 k.cyl(M.dark, 0, -0.185, 0, 0.036, 0.04, 0.05, 0, 0, 0, 14);
 k.put(M.red, new V.TorusGeometry(0.055, 0.007, 6, 14, PI * 1.3), 0.035, -0.215, 0.03, PI / 2, 0.3, 0);
 k.put(M.dark, new V.TorusGeometry(0.045, 0.007, 6, 14, PI * 1.2), -0.03, -0.215, -0.02, PI / 2, 0.2, 2);
 k.done(q);
 const Y = (x, z) => -0.346 + Math.sqrt(0.16 - x * x - z * z) - 0.001,
  gl = new V.Mesh(new V.SphereGeometry(0.4, 30, 8, 0, PI * 2, 0, 0.43), lampGl);
 gl.position.y = -0.346;
 q.add(gl);
 const rk = new Kit();
 for (let i = -5; i <= 5; i++) {
  const x = i * 0.028,
   L = Math.sqrt(0.027 - x * x);
  for (let j = 0; j < 6; j++) {
   const z = -L + (L * 2 * (j + 0.5)) / 6;
   rk.box(lampRb, x, Y(x, z) + 0.001, z, 0.011, 0.006, (L / 3) * 1.02, Math.asin(z / 0.4), 0, -Math.asin(x / 0.4));
  }
 }
 rk.done(q);
 q.traverse(m => {
  if (m.material === lampGl || m.material === lampRb) m.castShadow = false;
 });
 q.rotation.x = o?.held ? 0 : 0.92;
 g.add(q);
 return g;
}
let lampMr = null,
 lampRb = null,
 lampGl = null;
const itemMesh = {
 battery: battMesh,
 lamp: lampMesh,
 door(o) {
  const g = new V.Group(),
   d = TR.doorMesh(o.sd || 0),
   q = new V.Group();
  q.add(d);
  q.rotation.z = (PI / 2) * (o.sd ? -1 : 1);
  g.add(q);
  return g;
 },
 engine: o => engineMesh(o.e),
 can: canMesh,
 ammo() {
  const g = new V.Group(),
   k = new Kit();
  k.rb(M.wood, 0, 0, 0, 0.26, 0.13, 0.18, 0.01);
  for (let i = 0; i < 8; i++) {
   k.cyl(M.shell, -0.09 + (i % 4) * 0.06, 0.08, i < 4 ? -0.04 : 0.04, 0.018, 0.018, 0.07);
   k.cyl(M.brass, -0.09 + (i % 4) * 0.06, 0.05, i < 4 ? -0.04 : 0.04, 0.019, 0.019, 0.02);
  }
  k.done(g);
  return g;
 },
 fuse() {
  const g = new V.Group(),
   k = new Kit();
  k.cyl(M.yellow, 0, 0.03, 0, 0.035, 0.035, 0.14, 0, 0, PI / 2);
  for (const s of [-1, 1]) k.cyl(M.brass, s * 0.085, 0.03, 0, 0.038, 0.038, 0.05, 0, 0, PI / 2);
  k.done(g);
  return g;
 },
 scrap() {
  const g = new V.Group(),
   k = new Kit();
  k.rb(M.steel, 0, 0.09, 0, 0.34, 0.16, 0.22, 0.02);
  k.box(M.steel, 0, 0.2, 0, 0.2, 0.02, 0.02);
  k.cyl(M.rust, 0.1, 0.2, 0.05, 0.012, 0.012, 0.36, 1.2, 0, 0.4);
  k.cyl(M.steel, -0.08, 0.2, -0.03, 0.05, 0.05, 0.03, 0.5);
  k.done(g);
  return g;
 }
};
const more = (k, n) => () => {
 const g = propMesh(k);
 return g;
};
for (const k of ['cloth', 'wire', 'powder', 'part', 'medkit', 'bandage', 'antidote', 'shells', 'bullets', 'rifle', 'food']) itemMesh[k] = more(k);
itemMesh.gun = o => {
 const g = new V.Group(),
  m = gunCopy(o.gid, 1);
 m.rotation.set(0, rnd() * 6, PI / 2);
 m.position.y = 0.03;
 g.add(m);
 return g;
};
export const items = [];
// how high the middle of a thing sits when it lies on the ground, and the things carried in both hands
const UPH = {can: 0.22, engine: 0.23, battery: 0.105, door: 0.13, lamp: 0.145},
 TWO = {can: 1, engine: 1, battery: 1, door: 1, lamp: 1};
export function addItem(k, x, z, o = {}) {
 const g = itemMesh[k](o);
 root.add(g);
 const y = o.y ?? (inside(x, z) ? 0.05 : 0) + ground(x, z) + (o.h ?? UPH[k] ?? 0.05);
 const it = {k, x, z, y, home: {x, z, y}, g, by: null, gone: false, temp: o.temp, s: -z, gid: o.gid, gn: o.gn, glv: o.glv};
 if (k === 'can') it.L = it.L0 = o.L ?? [20, 14, 0, 18, 9, 20, 16][abs(Math.round(x * 3 + z)) % 7];
 items.push(it);
 if (k === 'engine') it.e = it.e0 = o.e;
 if (k === 'door') it.sd = o.sd || 0;
 g.position.set(x, y, z);
 g.rotation.y = rnd() * 6;
 return it;
}
/** things that fall or fly. A can thrown into the back of the truck stays there */
export function stepItems(d) {
 for (const it of items) {
  if (it.k === 'engine' && it.e !== (it.em ?? it.e0) && !it.by) {
   it.em = it.e;
   const g = engineMesh(it.e);
   it.g.clear();
   it.g.add(g);
  }
  if (it.by || it.gone || it.vy === undefined) continue;
  it.vy -= 12 * d;
  it.y += it.vy * d;
  it.x += (it.vx || 0) * d;
  it.z += (it.vz || 0) * d;
  if (it.vx || it.vz) {
   const x = it.x,
    z = it.z;
   collide(it, 0.2);
   if (abs(it.x - x) + abs(it.z - z) > 0.001) {
    it.vx *= -0.25;
    it.vz *= -0.25;
    S.thud(it.x, it.z, 0.7);
   }
   if (it.hit)
    for (const m of foes())
     if (!it.hit.has(m) && hypot(m.x - it.x, m.z - it.z) < 0.7) {
      it.hit.add(m);
      hit1(m, 12 + (it.L || 0) * 1.2, it.vx * 0.6, it.vz * 0.6, (it.L || 0) > 8);
      it.vx *= 0.3;
      it.vz *= 0.3;
     }
   if (it.k === 'can' && !TR.ghost) {
    const l = TR.toLocal(v1.set(it.x, it.y, it.z), v1);
    if (abs(l.x) < 1.1 && l.z > 3.7 && l.z < 5.3 && l.y < 1.6 && l.y > 0.8 && it.vy < 0) {
     let b = -1,
      bd = 9;
     Cargo.SLOT.slice(0, 8).forEach((s, i) => {
      const e = hypot(s[0] - l.x, s[1] - l.z);
      if (!Cargo.cargo[i] && e < bd) {
       bd = e;
       b = i;
      }
     });
     if (b >= 0) {
      it.vy = undefined;
      Cargo.putIn(b, it);
      continue;
     }
    }
   }
  }
  const g = floorY(it.x, it.z) + (UPH[it.k] || 0.06);
  if (it.y < g) {
   it.y = g;
   if (it.vy < -2.5 && (it.vx || it.vz)) {
    it.vy *= -0.22;
    it.vx *= 0.5;
    it.vz *= 0.5;
    S.metal(it.x, it.z, 0.35);
    noise(it.x, it.z, 9);
   } else {
    it.vy = undefined;
    it.vx = it.vz = 0;
   }
  }
 }
}
itemMesh.bolts = () => {
 const g = new V.Group(),
  k = new Kit();
 k.cyl(M.wood, 0, 0.05, 0, 0.006, 0.006, 0.36, 1.2);
 k.cyl(M.steel, 0, -0.016, 0.17, 0.011, 0.002, 0.04, 1.2);
 k.box(M.red, 0, 0.11, -0.155, 0.004, 0.03, 0.06, 1.2);
 k.done(g);
 return g;
};
itemMesh.flares = () => {
 const g = new V.Group(),
  k = new Kit();
 for (const s of [-1, 1]) {
  k.cyl(M.red, s * 0.03, 0.03, 0, 0.02, 0.02, 0.13, PI / 2);
  k.cyl(M.brass, s * 0.03, 0.03, 0.07, 0.021, 0.021, 0.02, PI / 2);
 }
 k.done(g);
 return g;
};
// one special gun waits at each garage
const FINDS = ['flaregun', 'crossbow', 'flamer', 'lmg'];
export const itemsInit = () => {
 ITEMS.forEach(o => addItem(o.k, o.x, o.z, {h: o.h}));
 const GS = GARAGES.filter(g => !g.yd);
 GS.forEach((g, i) => {
  const b = g.bench,
   q = g.bay,
   l = hypot(q.x - b.x, q.z - b.z) || 1,
   ux = (q.x - b.x) / l,
   uz = (q.z - b.z) / l;
  addItem('gun', b.x + ux * 0.75 - uz * 1.35, b.z + uz * 0.75 + ux * 1.35, {gid: FINDS[i % 4]});
  addItem(i % 2 ? 'bolts' : 'flares', b.x + ux * 0.8 - uz * 1.9, b.z + uz * 0.8 + ux * 1.9);
 });
 GS.forEach((g, i) => {
  const b = g.bench,
   q = g.bay,
   l = hypot(q.x - b.x, q.z - b.z) || 1;
  addItem('engine', b.x + ((q.x - b.x) / l) * 1.25, b.z + ((q.z - b.z) / l) * 1.25, {e: ['van', 'diesel', 'v8', 'v8'][i] || 'van'});
 });
};
// ---- the radiation meter ----
const dialTex = (() => {
 const c = document.createElement('canvas');
 c.width = 128;
 c.height = 80;
 const x = c.getContext('2d');
 x.fillStyle = '#d8cfae';
 x.fillRect(0, 0, 128, 80);
 x.lineWidth = 9;
 [
  ['#4c6b3a', 0.0, 0.45],
  ['#b3872a', 0.45, 0.72],
  ['#a02c1c', 0.72, 1]
 ].forEach(([k, a, b]) => {
  x.strokeStyle = k;
  x.beginPath();
  x.arc(64, 84, 58, PI * (1.17 + a * 0.66), PI * (1.17 + b * 0.66));
  x.stroke();
 });
 x.strokeStyle = '#221d14';
 x.lineWidth = 2;
 for (let i = 0; i <= 10; i++) {
  const a = PI * (1.17 + i * 0.066);
  x.beginPath();
  x.moveTo(64 + cos(a) * 46, 84 + sin(a) * 46);
  x.lineTo(64 + cos(a) * 53, 84 + sin(a) * 53);
  x.stroke();
 }
 x.fillStyle = '#221d14';
 x.font = '700 13px Arial';
 x.textAlign = 'center';
 x.fillText('RADIATION', 64, 66);
 const t = new V.CanvasTexture(c);
 t.colorSpace = V.SRGBColorSpace;
 return t;
})();
function meter() {
 const g = new V.Group(),
  k = new Kit();
 k.rb(M.yellow, 0, 0, 0, 0.13, 0.15, 0.045, 0.012);
 k.rb(M.rubber, 0, 0.012, 0.02, 0.116, 0.082, 0.012, 0.004);
 k.cyl(M.steel, -0.035, -0.05, 0.024, 0.012, 0.012, 0.012, PI / 2);
 k.cyl(M.steel, 0.045, 0.1, -0.005, 0.008, 0.008, 0.09);
 k.cyl(M.rubber, -0.085, 0.06, -0.02, 0.02, 0.026, 0.13, PI / 2);
 for (const y of [-0.045, 0.045]) {
  k.rb(M.rubber, 0, y, -0.028, 0.158, 0.022, 0.012, 0.004);
  k.cyl(M.steel, 0.074, y, -0.022, 0.006, 0.006, 0.014, PI / 2);
 }
 k.done(g);
 const f = new V.Mesh(
  new V.PlaneGeometry(0.104, 0.065),
  new V.MeshStandardMaterial({map: dialTex, emissive: '#ffffff', emissiveMap: dialTex, emissiveIntensity: 0.32, roughness: 0.4})
 );
 f.position.set(0, 0.014, 0.027);
 g.add(f);
 const n = new V.Group();
 n.position.set(0, -0.017, 0.0285);
 const b = new V.Mesh(new V.BoxGeometry(0.0022, 0.047, 0.001), new V.MeshBasicMaterial({color: '#120805'}));
 b.position.y = 0.0235;
 n.add(b);
 g.add(n);
 const l = new V.Mesh(new V.SphereGeometry(0.007, 8, 6), new V.MeshBasicMaterial({color: '#200'}));
 l.position.set(0.035, -0.05, 0.026);
 g.add(l);
 g.needle = n;
 g.led = l;
 return g;
}
export function oldGun() {
 const g = new V.Group(),
  k = new Kit();
 for (const x of [-0.0175, 0.0175]) {
  k.cyl(M.steel, x, 0.012, -0.22, 0.0165, 0.0165, 0.42, PI / 2, 0, 0, 16);
  k.cyl(M.dark, x, 0.012, -0.431, 0.0125, 0.0125, 0.002, PI / 2);
 }
 k.box(M.steel, 0, 0.03, -0.22, 0.008, 0.006, 0.42);
 k.rb(M.wood, 0, -0.016, -0.17, 0.05, 0.036, 0.2, 0.012);
 k.rb(M.steel, 0, 0.002, 0.03, 0.056, 0.062, 0.12, 0.012);
 k.rb(M.wood, 0, -0.05, 0.115, 0.04, 0.05, 0.09, 0.016, 0.75);
 k.rb(M.wood, 0, -0.1, 0.145, 0.038, 0.09, 0.05, 0.016, 0.35);
 k.put(M.steel, new V.TorusGeometry(0.024, 0.004, 6, 14), 0, -0.042, 0.055, 0, PI / 2);
 k.box(M.steel, 0, -0.036, 0.055, 0.006, 0.022, 0.006, 0.3);
 for (const x of [-0.012, 0.012]) k.rb(M.steel, x, 0.04, 0.075, 0.01, 0.024, 0.016, 0.003, -0.5);
 k.sph(M.brass, 0, 0.038, -0.425, 0.004);
 k.done(g);
 g.traverse(o => (o.castShadow = false));
 return g;
}
// your own legs, seen when you kick, slide and climb: [thigh, shin, boot], each hangs down -y from its joint
let legG = null;
function fpLeg() {
 if (!legG) {
  const mk = f => {
    const g = new V.Group(),
     k = new Kit();
    f(k);
    k.done(g, {cast: false});
    return g;
   },
   lathe = a =>
    new V.LatheGeometry(
     a.map(q => new V.Vector2(...q)),
     18
    );
  legG = [
   mk(k => {
    k.put(
     M.canvas,
     lathe([
      [0.055, -0.47],
      [0.074, -0.45],
      [0.071, -0.4],
      [0.079, -0.36],
      [0.076, -0.3],
      [0.086, -0.22],
      [0.084, -0.16],
      [0.094, -0.08],
      [0.092, 0],
      [0.04, 0.03]
     ]).scale(1, 1, 1.08),
     0,
     0,
     0
    );
    k.rb(M.canvas, 0.075, -0.2, 0.005, 0.03, 0.15, 0.12, 0.01, 0, 0, 0.07);
    k.rb(M.canvas, 0.088, -0.135, 0.005, 0.018, 0.045, 0.125, 0.006);
    k.cyl(M.brass, 0.099, -0.145, 0.005, 0.007, 0.007, 0.005, 0, 0, PI / 2, 8);
   }),
   mk(k => {
    k.put(
     M.canvas,
     lathe([
      [0.052, -0.37],
      [0.066, -0.355],
      [0.062, -0.31],
      [0.07, -0.27],
      [0.067, -0.2],
      [0.073, -0.13],
      [0.069, -0.07],
      [0.076, -0.02],
      [0.06, 0.035],
      [0, 0.05]
     ]).scale(1, 1, 1.06),
     0,
     0,
     0
    );
    k.rb(M.leather, 0, -0.015, -0.062, 0.105, 0.15, 0.04, 0.018);
    for (const y of [-0.06, 0.035]) k.put(M.leather, new V.TorusGeometry(0.072, 0.008, 6, 20), 0, y, -0.004, PI / 2);
    k.cyl(M.leather, 0, -0.375, 0, 0.062, 0.066, 0.1, 0, 0, 0, 16);
    k.put(M.leather, new V.TorusGeometry(0.064, 0.012, 8, 20), 0, -0.33, 0, PI / 2);
   }),
   mk(k => {
    const s = new V.SphereGeometry(1, 20, 14);
    k.put(M.leather, s.clone().scale(0.052, 0.062, 0.075), 0, -0.005, 0.012);
    k.put(M.leather, s.clone().scale(0.063, 0.056, 0.125), 0, -0.03, -0.085);
    k.put(M.leather, s.clone().scale(0.066, 0.056, 0.07), 0, -0.03, -0.165);
    k.put(M.rubber, s.clone().scale(0.0675, 0.045, 0.05), 0, -0.04, -0.192);
    k.rb(M.rubber, 0, -0.075, -0.075, 0.112, 0.026, 0.31, 0.012);
    k.rb(M.rubber, 0, -0.095, 0.045, 0.1, 0.026, 0.085, 0.008);
    for (let i = 0; i < 7; i++) k.rb(M.rubber, 0, -0.092, -0.03 - i * 0.031, 0.108, 0.014, 0.017, 0.004);
    for (let i = 0; i < 5; i++) {
     k.cyl(M.white, 0, 0.036 - i * 0.009, -0.035 - i * 0.024, 0.004, 0.004, 0.075, 0, 0.25 * (i % 2 ? 1 : -1), PI / 2, 6);
     for (const q of [-1, 1]) k.cyl(M.brass, q * 0.036, 0.03 - i * 0.009, -0.035 - i * 0.024, 0.005, 0.005, 0.005, 0, 0, 0, 6);
    }
   })
  ];
 }
 return legG.map(g => {
  const c = g.clone();
  c.matrixAutoUpdate = false;
  c.visible = false;
  return c;
 });
}
const lA = new V.Vector3(),
 lB = new V.Vector3(),
 lK = new V.Vector3(),
 lX = new V.Vector3(),
 lM = new V.Matrix4();
/** hip and ankle in the world, which way the knee points, which way the toes point */
function legAt(p, i, hip, ankle, knee, toe) {
 const g = p.lg[i],
  a = 0.45,
  b = 0.42;
 lA.subVectors(ankle, hip);
 let n = lA.length();
 if (n > a + b - 0.01) {
  n = a + b - 0.01;
  ankle = lB.copy(hip).addScaledVector(lA.normalize(), n);
  lA.subVectors(ankle, hip);
 }
 lA.multiplyScalar(1 / n);
 const x = (a * a - b * b + n * n) / (2 * n),
  h = Math.sqrt(max(0, a * a - x * x));
 lX.copy(knee).addScaledVector(lA, -knee.dot(lA)).normalize();
 lK.copy(hip).addScaledVector(lA, x).addScaledVector(lX, h);
 const seg = (o, f, t, front) => {
  wy.subVectors(f, t).normalize();
  wz.copy(front).negate().addScaledVector(wy, front.dot(wy)).normalize();
  wx.crossVectors(wy, wz);
  lM.makeBasis(wx, wy, wz);
  lM.setPosition(f.x, f.y, f.z);
  o.matrix.copy(lM);
  o.matrixWorldNeedsUpdate = true;
  o.visible = true;
 };
 seg(g[0], hip, lK, lX);
 seg(g[1], lK, ankle, lX);
 wz.copy(toe).negate().normalize();
 wy.subVectors(lK, ankle);
 wy.addScaledVector(wz, -wy.dot(wz)).normalize();
 wx.crossVectors(wy, wz);
 lM.makeBasis(wx, wy, wz);
 lM.setPosition(ankle.x, ankle.y, ankle.z);
 g[2].matrix.copy(lM);
 g[2].matrixWorldNeedsUpdate = true;
 g[2].visible = true;
}
/** a fist at t, the forearm coming from the elbow side, closed round the direction `grip` */
function handAt(p, i, t, elbow, grip) {
 const h = p.dh[i];
 wz.subVectors(elbow, t).normalize();
 wy.copy(grip).addScaledVector(wz, -grip.dot(wz)).normalize();
 wx.crossVectors(wy, wz);
 h.matrix.makeBasis(wx, wy, wz);
 h.matrix.setPosition(t.x - wy.x * 0.045, t.y - wy.y * 0.045, t.z - wy.z * 0.045);
 h.matrixWorldNeedsUpdate = true;
 h.visible = true;
}
const setL = (o, n) =>
 o.traverse(q => {
  if (!q.isLight) q.layers.set(n);
 });
export function makePlayer(i) {
 const p = {i, on: false, src: null, mode: 'dead', q: none(), pr: none()};
 p.body = makeBody('human', {tint: i});
 p.body.layer(5 + i);
 p.body.show(false);
 p.wgun = new V.Group();
 p.wgun.visible = false;
 scene.add(p.wgun);
 p.wg = {};
 p.vg = {};
 p.guns = starter();
 p.gi = 0;
 const c = (p.cam = new V.PerspectiveCamera(72, 1, 0.045, 260));
 c.layers.enable(1 + i);
 for (let j = 0; j < 4; j++) if (j !== i) c.layers.enable(5 + j);
 scene.add(c);
 const vm = (p.vm = new V.Group());
 c.add(vm);
 p.dh = [-1, 1].map(s => {
  const h = fpHand(s, i);
  h.matrixAutoUpdate = false;
  h.visible = false;
  setL(h, 1 + i);
  scene.add(h);
  return h;
 });
 p.gun = new V.Group();
 vm.add(p.gun);
 const hr = (p.hr = fpHand(1, i));
 hr.position.set(0, -0.045, 0.02);
 hr.rotation.set(-0.1, 0, 0);
 p.gun.add(hr);
 p.lh = new V.Group();
 vm.add(p.lh);
 p.met = meter();
 p.wmet = meter();
 setL(p.wmet, 5 + i);
 p.wmet.visible = false;
 scene.add(p.wmet);
 p.met.position.set(0.015, 0.075, -0.035);
 p.met.rotation.set(-0.42, 0.16, 0);
 p.lh.add(p.met);
 const hl = fpHand(-1, i);
 hl.position.set(0, -0.045, 0.0);
 p.lh.add(hl);
 setL(vm, 1 + i);
 vm.traverse(o => {
  o.castShadow = false;
  o.receiveShadow = false;
 });
 p.ua = [0, 1].map(() => {
  const m = fpUpper(i);
  m.matrixAutoUpdate = false;
  m.visible = false;
  setL(m, 1 + i);
  m.layers.set(1 + i);
  scene.add(m);
  return m;
 });
 p.lg = [0, 1].map(() => {
  const l = fpLeg();
  for (const g of l) (setL(g, 1 + i), scene.add(g));
  return l;
 });
 const l = (p.torch = spot('#fff0d6', 44, 0.52, 0.75));
 l.torch = true;
 l.decay = 1.35;
 l.fk = 0.42;
 l.position.set(-0.12, -0.04, -0.42);
 l.target.position.set(0.05, -0.02, -7);
 c.add(l.target);
 p.beam = beam(9, 1.7, 0.12);
 p.beam.layers.set(5 + i);
 p.beam.position.set(0, 0, -0.3);
 c.add(p.beam);
 p.phan = makeBody('runner', {});
 p.phan.layer(1 + i);
 p.phan.show(false);
 p.phan.mesh.castShadow = false;
 p.wrong = makeBody('watcher', {});
 p.wrong.layer(1 + i);
 p.wrong.show(false);
 p.wrong.mesh.castShadow = false;
 p.enterCar = (c, i) => enterCar(p, c, i);
 p.wear = {c: i, h: i, col: i};
 p.skins = [...p.dh, hr, hl, ...p.ua];
 p.fx = new V.Vector4();
 p.rect = {x: 0, y: 0, w: 1, h: 1};
 p.head = new V.Vector3();
 return p;
}
export const live = () => P.filter(p => p.on && p.mode !== 'dead'),
 onFoot = p => p.on && (p.mode === 'foot' || p.mode === 'rag' || p.mode === 'down'),
 seated = p => p.mode === 'seat',
 inCab = p => p.mode === 'seat' && p.seat < 2;
export const seatP = i => P.find(p => p.on && p.seat === i && (p.mode === 'seat' || p.mode === 'move' || p.mode === 'grab'));
export function resetPlayer(p, seat) {
 unfoot(p);
 Object.assign(p, {
  mode: 'seat',
  seat,
  x: 0,
  y: undefined,
  z: 0,
  vx: 0,
  vz: 0,
  yaw: 0,
  pitch: 0,
  look: 0,
  lookP: 0,
  lookT: 9,
  hp: 100,
  rads: 0,
  bite: 0,
  scan: false,
  sv: 0,
  geig: 0,
  menu: null,
  hl: null,
  car: null,
  sw: 0,
  ntT: 0,
  cd: 0,
  rel: 0,
  kick: 0,
  st: T.stamina,
  bob: 0,
  lamp: true,
  carry: null,
  gr: null,
  safe: 2,
  hold: 0,
  key: '',
  lock: true,
  ht: 9,
  bleed: T.bleed,
  sx: 0,
  calm: 14,
  hal: 12 + rnd() * 10,
  pg: 0,
  wr: 0,
  drop: 0,
  ms: '',
  show: 0,
  sc: 0,
  beat: 1,
  clk: 0,
  shove: 0,
  kc: 0,
  rt: 0,
  mt: 0,
  wyaw: 0,
  by: null,
  gcd: 0,
  selfUp: undefined,
  wf: 0,
  beh: 0,
  fake: 0
 });
 p.body.show(true);
 p.phan.show(false);
 p.wrong.show(false);
 const g = TR.ghost;
 if (g) {
  g.who.forEach((q, i) => {
   if (q === p) g.who[i] = undefined;
  });
  p.mode = 'foot';
  p.seat = -1;
  if (seat < g.seats.length && !g.who[seat]) enterCar(p, g, seat);
  else {
   p.x = g.p.x + 2;
   p.z = g.p.z;
  }
 }
}
/** put on what `p.wear` says: a new body, and the same sleeves on the hands in front of you */
export function dress(p, w) {
 if (w) p.wear = {...w};
 const {c, h, col} = p.wear,
  o = p.body,
  on = o.mesh.visible;
 scene.remove(o.mesh);
 o.mesh.skeleton.dispose();
 p.body = makeBody('human', {tint: c, hat: h, col});
 p.body.layer(5 + p.i);
 p.body.show(on);
 for (let i = 0; i < 17; i++) p.body.p[i].copy(o.p[i]);
 for (const g of p.skins)
  g.traverse(q => {
   if (q.isMesh) q.material = coatMat(col);
  });
}
// what clothes do for you
const COAT_ = [
  'Thick: blows and bites hurt a little less',
  'Soft and quiet: they hear your steps from less far away',
  'Nothing in the way: you can run for longer',
  'Warm and padded: you get over a beating better'
 ],
 HAT_ = ['', '', '', '', 'Blows hurt a little less', 'Blows hurt a little less', 'Dust and radiation: you take in less than half'];
PAGES.wear = p => {
 const w = p.wear,
  go = (k, n) => {
   w[k] = (w[k] + 1) % n;
   dress(p);
   S.noise(0.3, 1700, 0.2, 0, 'bandpass', 500);
   save();
  };
 return {
  h: 'Clothes',
  side: 1,
  r: [
   {
    t: 'Coat: ' + COATS[w.c].toLowerCase(),
    s: COAT_[w.c],
    ok: true,
    do() {
     go('c', 4);
    }
   },
   {
    t: 'On the head: ' + HATS[w.h].toLowerCase(),
    s: HAT_[w.h],
    ok: true,
    do() {
     go('h', HATS.length);
    }
   },
   {
    t: 'Colour: ' + COLS[w.col][0].toLowerCase(),
    ok: true,
    do() {
     go('col', COLS.length);
    }
   },
   {
    t: 'Done',
    ok: true,
    do() {
     p.menu = null;
    }
   }
  ]
 };
};
const wearA = p => {
 let b = 0,
  m = 0;
 for (let i = 0; i < 12; i++) {
  const a = p.yaw + PI + ((i * PI) / 6) * (i % 2 ? 1 : -1) * 0.5,
   x = p.x - sin(a) * 2.5,
   z = p.z - cos(a) * 2.5;
  let t = 1;
  near(p.z - 3, p.z + 3, q => {
   if (!q.tall) return;
   const u = segHit(p.x, p.z, x, z, q);
   if (u) t = min(t, u);
  });
  if (t > m + 0.04) {
   m = t;
   b = a;
  }
 }
 p.wm = clamp(m * 2.5 - 0.25, 0.9, 2.2);
 return b;
};
/** forget everything about walking: used when a person sits down, falls or is grabbed */
export function unfoot(p) {
 p.y = undefined;
 p.vy = 0;
 p.gnd = true;
 p.airT = 0;
 p.mo = 0;
 p.cr = false;
 p.sl = p.mv = p.rd = null;
 p.co = p.dp = p.dv = 0;
 p.jb = 0;
 p.eh = 1.64;
 p.bk = 0;
 p.cl = 0;
}
export const seatFree = () =>
 TR.ghost ? (i => (i < 0 || TR.ghost.dead ? undefined : i))(TR.ghost.seats.findIndex((_, i) => !TR.ghost.who[i])) : [0, 1, 2, 3].find(i => !seatP(i));
const eyeW = (i, o) => TR.toWorld(o.set(...SEATS[i].eye), o);
// ---- damage ----
export function hurt(p, n, rad = 0) {
 if (G.yard || !p.on || p.mode === 'dead' || p.mode === 'down') return;
 const cw = p.wear;
 n *= (cw.c === 0 ? 0.88 : 1) * (cw.h === 4 || cw.h === 5 ? 0.93 : 1);
 if (cw.h === 6) rad *= 0.4;
 p.menu = null;
 p.hl = null;
 /* knocked over: no pounding somebody who cannot move */ if (p.mode === 'rag') n *= 0.3;
 if (P.filter(q => q.on).length < 2) n *= G.stage ? 0.62 : 0.45;
 else if (!G.stage) n *= 0.5;
 if (P.some(q => q.on && q !== p && q.mode === 'down')) n *= 0.6;
 p.hp -= n;
 p.rads = min(100, p.rads + rad);
 p.ht = 0;
 p.kick = max(p.kick, 0.35);
 rumble(p, 260, 0.9);
 S.thud(p.x, p.z, 0.9);
 if (p.hp <= 0) {
  p.hp = 0;
  goDown(p);
 }
}
export function goDown(p) {
 leaveCar(p);
 dropCarry(p);
 if (p.gr) endGrab(p, true);
 if (p.mode !== 'rag') knock(p, 0, 0, 0, 9);
 p.mode = 'down';
 p.bleed = T.bleed;
 tally('d', 1, p);
 G.onDown?.(p);
}
export function knock(p, vx, vy, vz, t = 1.3) {
 if (p.mode === 'dead') return;
 leaveCar(p);
 dropCarry(p);
 unfoot(p);
 const s = p.mode === 'seat' || (p.mode === 'grab' && p.seat >= 0);
 if (s) {
  const w = TR.toWorld(v1.set(SEATS[p.seat].out[0], 1.1, SEATS[p.seat].out[1]), v1);
  p.x = w.x;
  p.z = w.z;
  for (const q of p.body.p) q.add(v2.set(w.x - p.body.p[0].x, 0, w.z - p.body.p[0].z));
 }
 p.seat = -1;
 p.body.ragStart(vx, vy, vz);
 if (p.mode !== 'down') p.mode = 'rag';
 p.rt = t;
 rumble(p, 350, 1);
}
export function dropCarry(p, thrown) {
 const c = p.carry;
 if (!c) return;
 p.carry = null;
 if (c.ob) {
  letGo(c.ob, p, p.vx * 0.5 || 0, 0, p.vz * 0.5 || 0, 0);
  return;
 }
 if (c.hook) {
  winchStow();
  return;
 }
 c.by = null;
 const x = p.x - sin(p.yaw) * 0.7,
  z = p.z - cos(p.yaw) * 0.7;
 if (c.p) {
  c.p.set(x, ground(x, z) + 0.5, z);
  if (c.g) c.g.visible = true;
 } else {
  c.x = x;
  c.z = z;
  c.y = (p.y ?? ground(x, z)) + (thrown ? 1.25 : 0.5);
  c.vy = 0;
  c.vx = c.vz = 0;
  c.hit = null;
  if (thrown) {
   const f = p.cam.getWorldDirection(v2),
    u = 8.4 - (c.L || 0) * 0.16;
   c.vx = f.x * u + (p.vx || 0) * 0.7;
   c.vz = f.z * u + (p.vz || 0) * 0.7;
   c.vy = f.y * u + 1.9;
   c.hit = new Set();
   p.shove = 0.4;
   p.cd = max(p.cd, 0.35);
   S.noise(0.18, 700, 0.32, 0, 'bandpass', 240);
  }
 }
 S.thud(p.x, p.z, 0.5);
}
// bitten: from now on this person sees things that are not there, until they get an antidote
export function biteP(p) {
 if (p.mode === 'dead') return;
 const first = !p.bite;
 p.bite = max(p.bite, 0.3);
 if (first) {
  p.calm = min(p.calm, 7);
  note(p, 'You were bitten. Find an antidote, and do not trust your eyes', 6);
  S.sting();
 }
}
// ---- shotgun: wide, loud, forgiving ----
function swing(p, g, w) {
 if (p.st < 0.5) return;
 p.cd = w.rate;
 p.st -= 0.55;
 p.swg = 0.32;
 S.noise(0.15, 1300, 0.28, 0, 'bandpass', 400);
 const y = p.wyaw ?? p.yaw,
  fx = -sin(y),
  fz = -cos(y);
 let n = 0;
 for (const m of foes()) {
  const dx = m.x - p.x,
   dz = m.z - p.z,
   d = hypot(dx, dz);
  if (d > w.rng + (m.t === 'brute' ? 0.4 : 0) || (dx * fx + dz * fz) / max(d, 0.1) < 0.55 || n > 1) continue;
  n++;
  hit1(m, dmgOf(g), fx * 4.5, fz * 4.5, m.hp <= dmgOf(g));
  p.kick = 0.4;
  S.thud(m.x, m.z, 1.1);
  rumble(p, 90, 0.7);
 }
 if (!n)
  near(p.z - 2.4, p.z + 2.4, b => {
   if (b.brk && b.brk.kind !== 'tree' && !n) {
    const cx = b.box ? clamp(p.x, b.x0, b.x1) : b.x,
     cz = b.box ? clamp(p.z, b.z0, b.z1) : b.z,
     dx = cx - p.x,
     dz = cz - p.z,
     d = hypot(dx, dz);
    if (d < 1.9 && (dx * fx + dz * fz) / max(d, 0.1) > 0.4) {
     n = 1;
     smash(b.brk, fx * 4, fz * 4, 1);
     rumble(p, 90, 0.7);
    }
   }
  });
}
const FO = [];
function foes() {
 FO.length = 0;
 for (const m of G.M) if (m.b && m.s !== 'off' && m.s !== 'dead') FO.push(m);
 for (const r of RA) if (r.b && r.s !== 'off' && r.s !== 'dead') FO.push(r);
 return FO;
}
export const hit1 = (m, n, ix, iz, heavy) => (m.t === 'raider' ? hurtRaider(m, n, ix, iz, heavy) : hurtM(m, n, ix, iz, heavy));
// a tongue of burning petrol: hurts what is in front, leaves small fires where it lands
function flame(p, w, g) {
 p.kick = max(p.kick, w.kick);
 p.cam.getWorldPosition(v1);
 p.cam.getWorldDirection(v2);
 const l = hypot(v2.x, v2.z) || 1,
  ux = v2.x / l,
  uz = v2.z / l,
  yaw = atan2(-ux, -uz),
  sl = v2.y / l,
  DM = dmgOf(g);
 G.shots += 0.1;
 if ((p.fl9 = (p.fl9 || 0) - 1) < 0) {
  p.fl9 = 3;
  S.gun('flamer', v1.x, v1.z);
  noise(v1.x, v1.z, w.loud);
  rumble(p, 300, 0.25, 0.4);
 }
 flashL.position.copy(v1).addScaledVector(v2, 2.2);
 flashL.intensity = max(flashL.intensity, 85);
 let R = w.rng;
 near(v1.z, v1.z + uz * R, q => {
  const t = segHit(v1.x, v1.z, v1.x + ux * R, v1.z + uz * R, q);
  if (t) R = min(R, t * w.rng);
 });
 const ox = v1.x + cos(yaw) * 0.16 + ux * 0.75,
  oy = v1.y - 0.14 + v2.y * 0.75,
  oz = v1.z - sin(yaw) * 0.16 + uz * 0.75;
 for (let i = 0; i < 5; i++) {
  const v = 12 + rnd() * 7,
   j = (rnd() - 0.5) * 0.17,
   vx = (ux - uz * j) * v,
   vz = (uz + ux * j) * v,
   k = i * 0.016;
  puff(ox + vx * k, oy + sl * v * k, oz + vz * k, {
   vx,
   vy: (sl + (rnd() - 0.4) * 0.09) * v + 0.5,
   vz,
   s: 0.07 + rnd() * 0.05,
   g: 1.25 + rnd() * 0.7,
   l: min(0.72, (R / v) * 1.3) * (0.75 + rnd() * 0.5),
   a: 0.62,
   r: 0.03,
   gn: 0.026,
   b: 0.024,
   heat: 1,
   cool: 2.1,
   dr: 1.5,
   gr: -1.6
  });
 }
 for (let i = 0; i < 3; i++) {
  const v = 16 + rnd() * 8,
   j = (rnd() - 0.5) * 0.1;
  puff(ox, oy, oz, {
   vx: (ux - uz * j) * v,
   vy: (sl + (rnd() - 0.5) * 0.08) * v,
   vz: (uz + ux * j) * v,
   s: 0.028,
   g: 0.25,
   l: 0.12 + rnd() * 0.14,
   glow: 2.4,
   r: 1,
   gn: 0.5,
   b: 0.12,
   dr: 1.5,
   st: 0.03
  });
 }
 if (rnd() < 0.6)
  puff(ox + ux * R * 0.7, oy + sl * R * 0.7 + 0.6, oz + uz * R * 0.7, {
   vy: 1.6,
   s: 0.5,
   g: 1.1,
   l: 1.7,
   a: 0.3,
   r: 0.05,
   gn: 0.047,
   b: 0.045,
   heat: 0.6,
   cool: 3
  });
 for (const m of foes()) {
  const dx = m.x - v1.x,
   dz = m.z - v1.z,
   e = hypot(dx, dz);
  if (e < R + 0.4 && abs(wrap(atan2(-dx, -dz) - yaw)) < w.cone + 0.3 / max(e, 0.5) && los(v1.x, v1.z, m.x, m.z)) {
   hit1(m, DM * (1 - (0.4 * e) / R), ux * 0.6, uz * 0.6, false);
   if (rnd() < 0.12) G.fires.push({x: m.x, y: ground(m.x, m.z), z: m.z, k: 0.45, l: 4 + rnd() * 3, hot: true});
  }
 }
 for (const c of CARS)
  if (!c.who.some(q => P.includes(q)) && segHit(v1.x, v1.z, v1.x + ux * R, v1.z + uz * R, {x: c.p.x, z: c.p.z, r: 1.35}))
   c.hurt?.(DM * 0.35, v3.set(c.p.x, c.p.y, c.p.z));
 if (rnd() < 0.16 && G.fires.length < 60) {
  const k = R * (0.55 + rnd() * 0.42),
   x = v1.x + ux * k,
   z = v1.z + uz * k;
  if (v1.y + sl * k < ground(x, z) + 1.7) G.fires.push({x, y: ground(x, z), z, k: 0.3 + rnd() * 0.35, l: 3.5 + rnd() * 4, hot: true});
 }
}
const mzP = new V.Vector3();
export function shoot(p) {
 if (RA.some(r => r.s !== 'dead' && hypot(r.x - p.x, r.z - p.z) < 70)) TR.hot = true;
 const g = curGun(p),
  w = WPN[g.id];
 if (p.cd > 0 || p.rel > 0 || p.sw > 0) return;
 if (w.melee) return swing(p, g, w);
 if (g.n < (w.use || 1) * 0.99) return void (g.n = w.use ? 0 : g.n);
 g.n -= w.use || 1;
 p.cd = w.rate;
 if (g.id === 'flamer') return flame(p, w, g);
 p.kick = max(p.kick, w.kick);
 G.shots++;
 p.cam.getWorldPosition(v1);
 p.cam.getWorldDirection(v2);
 const fx = v2.x,
  fz = v2.z,
  l = hypot(fx, fz) || 1,
  ux = fx / l,
  uz = fz / l,
  yaw = atan2(-ux, -uz);
 if (g.id === 'launcher') {
  v3.copy(v1).addScaledVector(v2, 0.9);
  lob(v3, v2, p.mode === 'car' ? p.car.v : p.mode === 'seat' ? TR.v : null);
  S.gun(g.id, v1.x, v1.z);
  rumble(p, 220, 0.7);
  noise(v1.x, v1.z, w.loud);
  for (let i = 0; i < 6; i++)
   puff(v3.x, v3.y, v3.z, {
    vx: v2.x * 4 + rnd() - 0.5,
    vy: 0.5 + rnd() * 0.5,
    vz: v2.z * 4 + rnd() - 0.5,
    s: 0.18,
    g: 1.6,
    l: 1.1,
    a: 0.24,
    r: 0.5,
    gn: 0.49,
    b: 0.46,
    dr: 3
   });
  return;
 }
 if (g.id === 'flaregun') {
  v3.copy(v1).addScaledVector(v2, 0.6);
  fireFlare(v3, v2);
  S.gun(g.id, v1.x, v1.z);
  rumble(p, 150, 0.5);
  noise(v1.x, v1.z, w.loud);
  return;
 }
 const quiet = g.id === 'crossbow';
 if (!quiet) flashL.position.copy(v1).addScaledVector(v2, 0.9);
 if (!quiet) flashL.intensity = (w.pel ? 110 : 60) * (p.mode === 'car' || p.mode === 'seat' ? 0.22 : 1);
 S.gun ? S.gun(g.id, v1.x, v1.z) : S.shot(v1.x, v1.z);
 rumble(p, w.auto ? 60 : 150, w.kick);
 noise(v1.x, v1.z, w.loud);
 const DM = dmgOf(g),
  Rg = w.rng * (1 + 0.25 * (p.aim || 0)),
  cone = w.cone,
  sl = v2.y / l;
 if (!quiet) {
  const e = p.vg[g.id],
   u = e?.userData.muzzle;
  if (u && p.vm.visible) {
   e.updateWorldMatrix(true, false);
   mzP.copy(u).applyMatrix4(e.matrixWorld);
   if (mzP.distanceTo(v1) > 1.6) mzP.copy(v1).addScaledVector(v2, 0.8);
  } else mzP.set(v1.x + v2.x * 0.7 + cos(yaw) * 0.12, v1.y + v2.y * 0.7 - 0.1, v1.z + v2.z * 0.7 - sin(yaw) * 0.12);
  Look.muzzle?.(mzP.x, mzP.y, mzP.z, v2.x, v2.y, v2.z);
  p.shQ = shotQ.slice();
 }
 for (let i = 0; i < (quiet || (w.auto && rnd() < 0.6) ? 0 : w.pel ? 4 : 1); i++)
  puff(v1.x + v2.x * 0.75, v1.y + v2.y * 0.75 - 0.08, v1.z + v2.z * 0.75, {
   vx: v2.x * 3 + rnd() - 0.5,
   vy: 0.4,
   vz: v2.z * 3 + rnd() - 0.5,
   s: 0.12,
   g: 1.1,
   l: 0.9,
   a: 0.16,
   r: 0.12,
   gn: 0.115,
   b: 0.11,
   dr: 3
  });
 if (p.pg > 0) {
  const d = atan2(-(p.gx - p.x), -(p.gz - p.z));
  if (abs(wrap(d - yaw)) < 0.35) p.pg = 0;
 }
 let best = null,
  ba = 9;
 for (const m of foes()) {
  const dx = m.x - v1.x,
   dz = m.z - v1.z,
   d = hypot(dx, dz),
   off = abs(wrap(atan2(-dx, -dz) - yaw));
  if (d > Rg || off > cone + (w.pel ? 0.4 : 0.3) / max(d, 0.5)) continue;
  if (!los(v1.x, v1.z, m.x, m.z)) continue;
  if (w.pel) {
   const k = 1 - d / (Rg * 1.3);
   hit1(m, DM * k, ux * 7 * k, uz * 7 * k, true);
  } else if (off * d < ba) {
   ba = off * d;
   best = m;
   best.sd = d;
  }
 }
 if (best) {
  const hy = v1.y + sl * best.sd,
   head = best.b.p[2].y,
   hs = abs(hy - head) < 0.2 && best.sd > 1.2,
   k = (hs ? 1.8 : 1) * (quiet && (best.s === 'idle' || best.s === 'stalk') ? 1.6 : 1);
  hit1(best, DM * k * (1 - (0.35 * best.sd) / Rg), ux * 3.2 * w.kick * k, uz * 3.2 * w.kick * k, hs || w.kick > 0.7);
  if (w.kick > 0.9 && best.t !== 'raider') S.thud(best.x, best.z, 1);
 }
 for (const c of CARS) {
  const t = !c.who.some(q => P.includes(q)) && segHit(v1.x, v1.z, v1.x + ux * Rg, v1.z + uz * Rg, {x: c.p.x, z: c.p.z, r: 1.35});
  if (t && los(v1.x, v1.z, c.p.x, c.p.z)) {
   v3.set(v1.x + ux * Rg * t, v1.y + sl * Rg * t, v1.z + uz * Rg * t);
   c.hurt?.(DM * (w.pel ? 0.3 : 0.22), v3);
   if (w.big) {
    const k = (6 * (1 - t * 0.6) * 1100) / (c.K?.m || 1100);
    c.v.x += ux * k;
    c.v.z += uz * k;
    c.asleep = false;
   }
   Look.impact?.(v3.x, v3.y, v3.z, 'metal');
  }
 }
 for (let i = 0; i < (w.pel || 1); i++) {
  const a = yaw + (rnd() - 0.5) * (w.pel ? cone * 1.3 * (1 - 0.5 * (p.aim || 0)) : 0.012),
   ex = v1.x - sin(a) * Rg,
   ez = v1.z - cos(a) * Rg;
  let b = 1,
   hit = null;
  near(v1.z, ez, w => {
   const t = segHit(v1.x, v1.z, ex, ez, w);
   if (t && t < b) {
    b = t;
    hit = w;
   }
  });
  if (best && best.sd / Rg < b) {
   b = best.sd / Rg;
   hit = {};
  }
  const pt = b * Rg,
   y = v1.y + sl * pt;
  if (quiet) {
   const bx = v1.x - sin(a) * (pt - 0.25),
    bz = v1.z - cos(a) * (pt - 0.25),
    gt = sl < -0.02 ? min(1, (v1.y - ground(v1.x, v1.z)) / (-sl * Rg)) : 1;
   if (rnd() < 0.8) {
    const k = min(pt - 0.25, gt * Rg);
    addItem('bolts', v1.x - sin(a) * k, v1.z - cos(a) * k, {temp: true});
   }
  }
  if (w.big && hit && hit.wr && !i) G.wreckShot?.(v1.x + (hit.x - v1.x) * 0.98, v1.z + (hit.z - v1.z) * 0.98, ux, uz, 5200);
  if (!w.pel && !quiet) Look.tracer?.(v1.x + cos(yaw) * 0.14, v1.y - 0.12, v1.z - sin(yaw) * 0.14, v1.x - sin(a) * pt, y, v1.z - cos(a) * pt);
  if (!hit) {
   const gt = sl < -0.02 ? min(1, (v1.y - ground(v1.x, v1.z)) / (-sl * Rg)) : 1;
   if (gt < 1) {
    const x = v1.x - sin(a) * Rg * gt,
     z = v1.z - cos(a) * Rg * gt,
     c = DUST[surf(x, z).n];
    burst(2, x, ground(x, z) + 0.05, z, 1.4, {s: 0.16, g: 0.9, l: 0.7, a: 0.4, r: c[0], gn: c[1], b: c[2], up: 1.4});
   }
   continue;
  }
  const x = v1.x - sin(a) * pt,
   z = v1.z - cos(a) * pt;
  if (hit.brk) smash(hit.brk, ux * 5, uz * 5, 1);
  if (rnd() < 0.8) burst(2, x, y, z, 1.6, {s: 0.1, g: 0.6, l: 0.5, a: 0.4, r: 0.12, gn: 0.11, b: 0.1});
  if (rnd() < 0.4) puff(x, y, z, {vx: (rnd() - 0.5) * 4, vy: 2, vz: (rnd() - 0.5) * 4, s: 0.03, g: 0, l: 0.4, glow: 6, r: 1, gn: 0.6, b: 0.2, gr: 9});
 }
}
// ---- a kick: opens distance, breaks things, sends what is loose flying ----
function push(p) {
 if (p.shove > 0 || p.mv) return;
 const tired = p.st < T.shoveCost * 0.6;
 p.st -= T.shoveCost * 0.75;
 p.shove = 0.45;
 p.kc = 0.42;
 p.kh = false;
 p.kr = clearAhead(p, 1);
 p.kp = (tired ? 0.6 : 1) * (p.gnd ? 1 + 0.25 * (p.mo || 0) : 1.45);
 S.noise(0.16, 800, 0.3, 0, 'bandpass', 260);
}
// how far the foot can go before it meets something
function clearAhead(p, l) {
 const fx = -sin(p.yaw),
  fz = -cos(p.yaw);
 let e = looseAhead(p.x, p.y ?? 0, p.z, fx, fz, l + 0.3);
 near(p.z - 2, p.z + 2, w => {
  const t = segHit(p.x, p.z, p.x + fx * (l + 0.3), p.z + fz * (l + 0.3), w);
  if (t) e = min(e, t * (l + 0.3));
 });
 for (const m of foes()) {
  const dx = m.x - p.x,
   dz = m.z - p.z,
   a = dx * fx + dz * fz;
  if (a > 0 && a < l + 0.6 && abs(dx * fz - dz * fx) < 0.4) e = min(e, a - 0.18);
 }
 return e - 0.02;
}
function kickHit(p) {
 const fx = -sin(p.yaw),
  fz = -cos(p.yaw),
  y = p.y ?? ground(p.x, p.z),
  k = p.kp,
  R = T.shoveRange + (p.gnd ? 0 : 0.35);
 let n = 0;
 for (const m of foes()) {
  const dx = m.x - p.x,
   dz = m.z - p.z,
   d = hypot(dx, dz);
  if (d < R && (dx * fx + dz * fz) / max(d, 0.1) > 0.45) {
   hit1(m, (p.gnd ? 12 : 22) * k, fx * 6.5 * k, fz * 6.5 * k, !p.gnd);
   S.thud(m.x, m.z, 1.1);
   n++;
  }
 }
 for (const o of live())
  if (o !== p && o.mode === 'foot') {
   const dx = o.x - p.x,
    dz = o.z - p.z,
    d = hypot(dx, dz);
   if (d < 1.7 && (dx * fx + dz * fz) / max(d, 0.1) > 0.5) {
    knock(o, fx * 4.8, 2.4, fz * 4.8, 0.9);
    n++;
   }
  }
 n += kickLoose(p, p.x, y, p.z, fx, fz, 1.35, k);
 near(p.z - 2, p.z + 2, w => {
  if (w.brk && w.brk.kind !== 'tree') {
   const dx = (w.box ? clamp(p.x, w.x0, w.x1) : w.x) - p.x,
    dz = (w.box ? clamp(p.z, w.z0, w.z1) : w.z) - p.z,
    d = hypot(dx, dz);
   if (d < 1.5 && dx * fx + dz * fz > 0.3 * d) {
    smash(w.brk, fx * 4, fz * 4, 1);
    n++;
   }
  }
 });
 if (n) {
  p.kick = max(p.kick, 0.35);
  rumble(p, 110, 0.8);
  S.thud(p.x, p.z, 0.9);
  p.vx -= fx * 1.2;
  p.vz -= fz * 1.2;
 } else {
  let wall = false;
  near(p.z - 2, p.z + 2, w => {
   if (w.tall && segHit(p.x, p.z, p.x + fx * 1.05, p.z + fz * 1.05, w)) wall = true;
  });
  if (wall) {
   S.thud(p.x, p.z, 0.7);
   p.vx -= fx * 2;
   p.vz -= fz * 2;
   noise(p.x, p.z, 12);
  }
 }
}
// ---- being grabbed: every kind needs something different ----
const knockAny = (m, x, y, z, t) => (m.t === 'raider' ? hurtRaider(m, 12, x, z, true, y) : knockM(m, x, y, z, t)),
 freeAny = m => {
  if (m.t === 'raider') {
   m.s = 'hunt';
   m.tgt = null;
   m.wait = 1.6;
  } else freeM(m, false);
 };
export function startGrab(p, m, k) {
 if (!p.on || p.gr || !m.b || !(p.mode === 'foot' || p.mode === 'seat') || (p.mode === 'foot' && (p.mv || p.y - ground(p.x, p.z) > 1.35))) return false;
 p.gr = {m, k, t: 0, n: k === 'match' ? 0 : k === 'mash' || k === 'seat' ? 0.4 : 0.35, key: '', kt: 0, side: 0, step: 0, back: p.mode};
 p.mode = 'grab';
 p.sc = 1;
 p.calm = 26 + rnd() * 16;
 m.s = 'grab';
 m.tgt = p;
 m.jaw = 1;
 if (p.carry) dropCarry(p);
 if (k === 'still') {
  S.tone(48, 46, 3, 0.5, 0, 'sawtooth', 160);
  S.whisper(0.2);
 } else if (m.t === 'raider') S.shout?.(m.x, m.z);
 else S.jump(m.t === 'brute' ? 0.6 : m.t === 'watcher' ? 1.25 : 0.85 + rnd() * 0.3);
 rumble(p, 500, 1);
 G.shake = max(G.shake, 0.5);
 if (k === 'match') nextKey(p.gr);
 p.aim = 0;
 return true;
}
const nextKey = g => {
 let k;
 do k = pick(['use', 'light', 'alt']);
 while (k === g.key);
 g.key = k;
 g.kt = 1.35 - g.step * 0.12;
};
function endGrab(p, won) {
 const g = p.gr;
 if (!g) return;
 p.gr = null;
 const m = g.m;
 p.safe = 2.6;
 if (p.mode === 'grab') p.mode = g.back;
 p.gcd = g.back === 'seat' ? 16 : 12;
 G.gcd = 5;
 p.pr = none();
 if (m.s === 'grab') {
  if (won) {
   m.hp = max(1, m.hp - (g.k === 'seat' ? 60 : 35));
   const a = atan2(-(m.x - p.x), -(m.z - p.z));
   if (g.k === 'still') freeM(m, true);
   else {
    knockAny(m, -sin(a) * 6, 2.6, -cos(a) * 6, 1.7);
    S.thud(p.x, p.z, 1.2);
   }
  } else freeAny(m);
 }
}
function stepGrab(p, d) {
 const g = p.gr,
  m = g.m,
  q = p.q;
 g.t += d;
 p.sc = max(p.sc, 0.75);
 if (m.s !== 'grab' || m.tgt !== p || !m.b) {
  if (m.s === 'grab' && m.tgt === p) freeAny(m);
  p.gr = null;
  p.mode = g.back;
  p.safe = 2;
  return;
 }
 const any = q.use || q.fire || q.light || q.alt || hypot(q.mx, q.my) > 0.45,
  hit = k => q[k] && !p.pr[k];
 if (g.k === 'mash' || g.k === 'seat') {
  if (hit('use')) {
   g.n += T.mash * (g.k === 'seat' && TR.parts['door' + (p.seat ? 'R' : 'L')] <= 0 ? 0.75 : 1);
   p.kick = 0.25;
   S.noise(0.06, 700, 0.25, 0, 'lowpass');
  }
  g.n -= T.mashDecay * d * (g.k === 'seat' ? 1.25 : 1);
 }
 if (g.k === 'wiggle') {
  const s = abs(q.mx) > 0.5 ? Math.sign(q.mx) : 0;
  if (s && s !== g.side) {
   g.side = s;
   g.n += 0.125;
   p.kick = 0.2;
   S.noise(0.06, 700, 0.25, s * 0.5, 'lowpass');
  }
  g.n -= 0.2 * d;
  const a = atan2(-(m.x - p.x), -(m.z - p.z));
  p.x -= sin(a) * 1.1 * d;
  p.z -= cos(a) * 1.1 * d;
  m.x -= sin(a) * 1.1 * d;
  m.z -= cos(a) * 1.1 * d;
  collide(p, 0.3);
 }
 if (g.k === 'match') {
  g.kt -= d;
  for (const k of ['use', 'light', 'alt'])
   if (hit(k)) {
    if (k === g.key) {
     g.step++;
     g.n = g.step / 3;
     p.kick = 0.5;
     S.thud(p.x, p.z, 0.7);
     if (g.step < 3) nextKey(g);
     else g.n = 1;
    } else {
     g.kt -= 0.4;
     S.ui(0.8);
    }
   }
  if (g.kt < 0) g.n = -1;
 }
 if (g.k === 'still') {
  if (g.t < 0.7) g.n = 0.35;
  else {
   g.n += 0.24 * d;
   if (any || hypot(q.lx, q.ly) > 0.03) {
    g.bad = (g.bad || 0) + d;
    if (g.bad > 0.22) g.n = -1;
   }
  }
  if (rnd() < d * 0.9) S.whisper(rnd() - 0.5);
 }
 if (g.n >= 1) {
  endGrab(p, true);
  return;
 }
 if ((g.k === 'match' ? g.n < 0 : g.n <= 0) || g.t > 8) {
  const k = g.k,
   seat = p.seat;
  if (k === 'seat') {
   p.gr = null;
   p.gcd = 25;
   dragOut(p, m, seat);
   return;
  }
  if (k === 'still') S.jump(1.3);
  endGrab(p, false);
  const a = atan2(-(p.x - m.x), -(p.z - m.z));
  m.wait = 2.2;
  hurt(p, k === 'still' ? 30 : 24, k === 'wiggle' ? 6 : 12);
  if (m.t !== 'raider') biteP(p);
  if (p.mode === 'foot') knock(p, -sin(a) * 3.4, 2, -cos(a) * 3.4, 1.2);
 }
}
// ---- pulled out of the truck ----
function dragOut(p, m, seat) {
 const s = SEATS[seat],
  w = TR.toWorld(v1.set(s.out[0], 1.2, s.out[1]), v1),
  sd = TR.toWorld(v2.set(s.out[0] * 2, 1.2, s.out[1]), v2)
   .sub(w)
   .setY(0)
   .normalize();
 if (seat < 2) {
  fling(TR, seat);
  TR.hurt?.('door' + (seat ? 'R' : 'L'), 30);
 }
 p.mode = 'seat';
 knock(p, sd.x * 3.4, 1.6, sd.z * 3.4, 20);
 p.mode = 'drag';
 p.dr = {m, t: 0, n: 0.25, yaw: atan2(-sd.x, -sd.z)};
 m.s = 'drag';
 m.tgt = p;
 S.scream(p.x, p.z, 1.3);
 G.say?.(live().length > 1 ? 'Player ' + (p.i + 1) + ' was dragged out!' : m.t === 'raider' ? 'They are dragging you out!' : 'It is dragging you away!', 4);
}
function stepDrag(p, d) {
 const g = p.dr,
  m = g.m,
  q = p.q;
 g.t += d;
 if (m.s !== 'drag' || m.tgt !== p || !m.b) {
  release(p);
  return;
 }
 if (q.use && !p.pr.use) {
  g.n += T.mash * 0.75;
  S.noise(0.05, 700, 0.2, 0, 'lowpass');
 }
 g.n = max(0.02, g.n - 0.12 * d);
 p.sc = max(p.sc, 0.4);
 p.hp -= 4.5 * d;
 if (g.t > 3 && m.t !== 'raider' && !p.bite) biteP(p);
 p.ht = min(p.ht, 0.3);
 if (p.hp <= 0) {
  p.hp = 0;
  release(p);
  goDown(p);
  return;
 }
 if (g.n >= 1 || g.t > 14) {
  release(p);
  knockAny(m, -sin(g.yaw) * 4, 2, -cos(g.yaw) * 4, 1.6);
 }
}
function release(p) {
 p.body.pin(11, null);
 p.body.pin(14, null);
 const m = p.dr?.m;
 p.dr = null;
 if (p.mode === 'drag') {
  p.mode = 'rag';
  p.rt = 0.8;
 }
 if (m?.s === 'drag') freeAny(m);
 p.safe = 3;
}
// ---- what can this person do right here ----
const near2 = (p, x, z, r) => hypot(x - p.x, z - p.z) < r,
 facing = (p, x, z, a = 1.15) => abs(wrap(atan2(-(x - p.x), -(z - p.z)) - p.yaw)) < a;
const NAMES = {
 engine: 'the engine',
 doorL: 'the left door',
 doorR: 'the right door',
 lampL: 'the left light',
 lampR: 'the right light',
 bonnet: 'the bonnet',
 glass: 'the windscreen'
};
function context(p) {
 if (RA.deal && !p.carry) return {k: 'deal', t: 'Someone in the truck cab can answer the raiders', soft: 1};
 const o = P.find(q => q !== p && q.on && q.mode === 'down' && near2(p, q.x, q.z, 1.9));
 if (o)
  return {
   k: 'rev',
   t: 'Hold {use}: help them up',
   h: T.revive,
   do() {
    o.mode = 'rag';
    o.rt = 0.1;
    o.hp = 45;
    o.safe = 4;
    tally('h', 1, p);
   }
  };
 const c = p.carry;
 if (c?.ob && p.fast > 3) return null;
 if (c?.k === 'engine' && !TR.ghost && abs(TR.spd) < 0.6) {
  const l = TR.toLocal(v1.set(p.x, TR.p.y, p.z), v1);
  if (l.z < -1.9 && l.z > -5.4 && abs(l.x) < 2.2)
   return {
    k: 'fe',
    t: 'Hold {use}: fit ' + ENG[c.e].n + ' in the truck',
    h: G.yard ? 4 : 6,
    snd: 1,
    do() {
     const o = TR.eng,
      none = TR.gone.engine;
     TR.setEngine(c.e);
     TR.fix('engine', 100);
     TR.on = false;
     if (none) {
      p.carry = null;
      c.by = null;
      c.gone = true;
      c.g.visible = false;
     } else c.e = o;
     S.metal(p.x, p.z, 1);
     note(p, 'Fitted. ' + cap1(ENG[TR.eng].d), 5);
     save();
    }
   };
 }
 if (G.yard) {
  const u = yardHere(p);
  if (u) return u;
 }
 if (!c)
  for (const o of PARKED) {
   if (abs(o.x - p.x) > 7 || abs(o.z - p.z) > 7) continue;
   const dx = p.x - o.x,
    dz = p.z - o.z,
    lz = dx * sin(o.yaw) + dz * cos(o.yaw),
    lx = dx * cos(o.yaw) - dz * sin(o.yaw);
   if (abs(lx) > 2.6 || lz < -4.4 || lz > 6) continue;
   const R = RIG[o.k];
   if (P.some(q => q.on && q.seat >= 0 && q.mode !== 'foot'))
    return {k: 'sw', t: cap1(R.n) + ': ' + R.d + ', ' + R.tank + ' L tank. Everyone must get out of your truck first', soft: 1};
   return {
    k: 'sw',
    t: 'Hold {use}: take ' + R.n + ', ' + R.tank + ' L tank. ' + cap1(R.d),
    h: G.yard ? 1.2 : 5,
    snd: 1,
    do() {
     swapRig(o);
     G.rigs = [...new Set([...(G.rigs || []), TR.rig])];
     S.metal(p.x, p.z, 0.6);
     G.say?.(G.yard ? 'You take ' + RIG[TR.rig].n + '. ' + cap1(RIG[TR.rig].d) : 'You moved your things into ' + RIG[TR.rig].n, 4);
     save();
    }
   };
  }
 if (Cargo.atBed(p) && !p.rd) {
  if (!c || c.k === 'can' || c.k === 'engine' || c.ob) {
   if (c) {
    if (Cargo.fits(c)) {
     const i = Cargo.look(p, true, 1.1);
     if (i >= 0)
      return {
       k: 'st',
       t: '{use}: put it in the ' + (TR.ghost ? 'back' : 'truck'),
       do() {
        p.carry = null;
        Cargo.putIn(i, c);
        save();
       }
      };
     if (Cargo.full()) return {k: 'sf', t: (TR.ghost ? 'The back' : 'The truck') + ' is full. {fire}: throw. {alt}: put down', soft: 1};
    }
   } else {
    const i = Cargo.look(p, false, 0.42);
    if (i >= 0)
     return {
      k: 'tk' + i,
      t: '{use}: take ' + Cargo.nameOf(Cargo.cargo[i]),
      do() {
       p.carry = Cargo.takeOut(i, p);
      }
     };
   }
  }
 }
 if (c?.k === 'can') {
  const u = useHere(p, c);
  if (u) return u;
 }
 if (!c) {
  let b = null,
   bd = 1.8;
  for (const i of items) {
   if (i.gone || i.by) continue;
   const d = hypot(i.x - p.x, i.z - p.z);
   if (d < bd && (d < 0.7 || facing(p, i.x, i.z))) {
    bd = d;
    b = i;
   }
  }
  if (b) {
   const u = noteHere(p, bd);
   if (u) return u;
  }
  if (b)
   return {
    k: 'get',
    t:
     {
      can: '{use}: pick up the fuel can, ' + (b.L < 0.5 ? 'empty' : Math.round(b.L) + ' of ' + Cargo.CAN + ' L'),
      ammo: '{use}: take the shells',
      engine: '{use}: lift ' + (b.k === 'engine' ? ENG[b.e].n + '. ' + cap1(ENG[b.e].d) : ''),
      battery: '{use}: lift the battery',
      door: '{use}: lift the cab door',
      lamp: '{use}: pick up the headlight',
      fuse: '{use}: take the winch fuse',
      scrap: '{use}: take the scrap',
      gun: '{use}: take the ' + (WPN[b.gid]?.n || '').toLowerCase()
     }[b.k] || '{use}: take the ' + words(b.k, 1).slice(2),
    do() {
     if (TWO[b.k]) {
      b.by = p;
      p.carry = b;
      S.thud(p.x, p.z, 0.4);
     } else {
      b.gone = true;
      b.g.visible = false;
      S.ui(1.4);
      if (b.k === 'gun') giveGun(p, b.gid, b.gn, b.glv);
      else if (b.k === 'ammo') {
       let w = WPN[curGun(p).id].a || 'shells';
       if (w === 'gas') w = 'rifle';
       const n = w === 'bullets' ? 12 : w === 'rifle' ? 6 : w === 'bolts' ? 4 : w === 'flares' ? 2 : 5;
       add(w, n);
       note(p, 'Took ' + words(w, n));
      } else if (b.k === 'bolts' || b.k === 'flares') {
       const n = b.k === 'flares' ? 2 : 1;
       add(b.k, n);
       note(p, 'Took ' + words(b.k, n));
      } else if (b.k === 'scrap') {
       add('scrap', 2);
       if (rnd() < 0.5) add('powder', 1);
       note(p, 'Took 2 scrap');
      } else if (b.k !== 'fuse') {
       add(b.k, 1);
       note(p, 'Took ' + words(b.k, 1));
      }
      if (b.k === 'fuse') {
       G.fuse = true;
       G.onFuse?.();
      }
     }
    }
   };
  for (const l of TR.loose)
   if (!l.by && near2(p, l.p.x, l.p.z, 1.7))
    return {
     k: 'wh',
     t: '{use}: pick up the wheel',
     do() {
      l.by = p;
      p.carry = l;
      l.g.visible = false;
      S.thud(p.x, p.z, 0.6);
     }
    };
 }
 if (c?.hook) {
  for (const q of log.c)
   if (abs(q.o) > 3 && near2(p, q.c.x, q.c.z, 1.8))
    return {
     k: 'hk',
     t: '{use}: hook this end of the tree',
     do() {
      const a = anchorNear(p.x, p.z, 3.2);
      if (!a || !winchFix(a)) return;
      p.carry = null;
      S.metal(p.x, p.z, 0.6);
      G.onHook?.(true);
     }
    };
  for (const a of ANCH)
   if (near2(p, a.x, a.z, 1.8))
    return {
     k: 'hk',
     t: '{use}: hook it here',
     do() {
      if (!winchFix(a)) {
       G.say?.('The rope is too short from here', 3);
       return;
      }
      p.carry = null;
      S.metal(p.x, p.z, 0.6);
      G.onHook?.(false);
     }
    };
 }
 if (gate.gen && !G.power && near2(p, gate.gen.x, gate.gen.z, 1.9) && !c)
  return {
   k: 'gen',
   t: 'Hold {use}: start the generator',
   h: 99,
   tick(d) {
    G.gen = min(1, G.gen + d / 7);
    p.show = G.gen;
    if ((p.gs = (p.gs || 0) - d) < 0) {
     p.gs = 0.34;
     S.ratchet();
     S.tone(60, 48, 0.26, 0.3, 0, 'sawtooth', 300);
     noise(p.x, p.z, 50);
     G.shake = max(G.shake, 0.08);
    }
    if (G.gen >= 1) G.onPower?.();
   }
  };
 if (W.st === 'fixed' && !c) {
  const e = W.end;
  if (near2(p, e.x, e.z, 1.7))
   return {
    k: 'uh',
    t: '{use}: unhook the winch',
    do() {
     winchStow();
     S.metal(p.x, p.z, 0.5);
    }
   };
 }
 for (const n of TR.partNear(p.x, p.z)) {
  const nm1 = NAMES[n.part];
  if (TR.gone[n.part]) continue;
  if (n.need === 'fire' && !c)
   return {
    k: 'ex',
    t: 'Hold {use}: put the fire out',
    h: 2.2,
    do() {
     TR.fire = 0;
     burst(14, p.x - sin(p.yaw), ground(p.x, p.z) + 1.4, p.z - cos(p.yaw), 1.5, {s: 0.5, g: 1.6, l: 1.6, a: 0.4, r: 0.3, gn: 0.3, b: 0.3});
    }
   };
  if (n.need === 'wheel') {
   if (c?.p && !c.hook)
    return {
     k: 'fw',
     t: 'Hold {use}: fit the wheel',
     h: 2.8,
     snd: 1,
     do() {
      p.carry = null;
      c.fit = 1;
      TR.fix(n.part);
      S.metal(p.x, p.z, 0.7);
     }
    };
   if (!c) return {k: 'nw', t: 'This wheel is gone. Find it and bring it back'};
  }
  if (n.need === 'fuel' && c?.k === 'can') {
   if (c.L < 0.05) return {k: 'pe', t: 'This can is empty', soft: 1};
   if (TR.fuel < (TR.tank || 100) - 0.3)
    return {
     k: 'po',
     t: 'Hold {use}: pour the petrol in. ' + Math.ceil(c.L) + ' L left',
     h: 99,
     snd: 2,
     tick(d) {
      const n = min(c.L, 8 * d, (TR.tank || 100) - TR.fuel);
      if (c.L > 0 && c.L - n <= 0) G.cans++;
      c.L -= n;
      TR.fuel += n;
      tally('f', n, p);
      p.show = TR.fuel / (TR.tank || 100);
     }
    };
  }
  if (n.need === 'fuel' && !c && TR.fuel < (TR.tank || 100) - 8 && Cargo.litres() >= 1)
   return {k: 'pb', t: 'The filler cap. Bring a can from the back of the truck', soft: 1};
  if (n.need === 'fuse' && G.fuse && !W.fuse && !c)
   return {
    k: 'fu',
    t: 'Hold {use}: fit the winch fuse',
    h: 1.2,
    do() {
     W.fuse = true;
     S.ui(2);
     S.metal(p.x, p.z, 0.4);
    }
   };
  if (n.need === 'tighten' && !c)
   return {
    k: 'ti',
    t: 'Hold {use}: tighten the wheel',
    h: 1.8,
    snd: 1,
    do() {
     TR.fix(n.part);
    }
   };
  if (n.need === 'scrap' && !c)
   return bag.scrap > 0
    ? {
       k: 'sc' + n.part,
       t: 'Hold {use}: repair ' + nm1,
       h: 2.4,
       snd: 1,
       do() {
        if (bag.scrap > 0) {
         bag.scrap--;
         TR.fix(n.part);
         S.metal(p.x, p.z, 0.6);
        }
       }
      }
    : {k: 'ns', t: 'You need scrap to repair ' + nm1, soft: 1};
  if (n.need === 'winch') {
   if (c?.hook)
    return {
     k: 'ws',
     t: '{use}: put the hook back',
     do() {
      winchStow();
      p.carry = null;
     }
    };
   if (!c && W.st === 'stow' && W.fuse)
    return {
     k: 'wt',
     t: '{use}: take the winch hook',
     do() {
      winchTake(p);
      p.carry = {hook: true};
      S.metal(p.x, p.z, 0.4);
     }
    };
   if (!c && W.st === 'fixed')
    return {
     k: 'wr',
     t: 'Hold {use}: run the winch',
     h: 99,
     tick(d) {
      reel(d, 1);
      p.show = 0;
     }
    };
  }
 }
 if (TR.ghost && !c && logNear(p.x, p.z)) {
  const n = P.filter(q => q.on && q.mode === 'foot' && logNear(q.x, q.z)).length;
  return {
   k: 'log',
   t: 'Hold {use}: saw through the tree and roll it aside' + (live().length > 1 ? '. Faster together' : ''),
   h: n > 2 ? 5 : n > 1 ? 7 : 11,
   tick() {
    p.show = p.hold / this.h;
    if ((p.sawT = (p.sawT || 0) - 1 / 60) < 0) {
     p.sawT = 0.42;
     S.noise(0.3, 1500, 0.5, 0, 'bandpass', 700);
     noise(p.x, p.z, 38);
    }
   },
   do() {
    rollLog();
    S.thud(p.x, p.z, 1.8);
    S.noise(0.9, 420, 0.6, 0, 'lowpass', 90);
    G.shake = max(G.shake, 0.25);
    G.say?.('The road is clear', 4);
   }
  };
 }
 if (!c) {
  const u = useHere(p);
  if (u) return u;
 }
 if (!TR.ghost && (!c || c.k === 'can')) {
  let b = -1,
   bd = 1.75;
  const l = TR.toLocal(v1.set(p.x, ground(p.x, p.z), p.z), v1);
  SEATS.forEach((s, i) => {
   const d = hypot(l.x - s.out[0], l.z - s.out[1]);
   if (!seatP(i) && d < bd) {
    bd = d;
    b = i;
   }
  });
  if (b >= 0 && abs(TR.spd) < 4)
   return {
    k: 'in',
    t: '{use}: ' + ['drive', 'get in', TR.up?.mount ? 'use the truck gun' : 'climb in the back', 'climb in the back'][b],
    do() {
     getIn(p, b);
    }
   };
 }
 if (!c && TR.near(p.x, p.z, 0.9) && abs(TR.spd) < 3 && TR.toLocal(v1.set(p.x, 0, p.z), v1).z > 4.6)
  return {
   k: 'pu',
   t: 'Hold {use}: push the truck',
   h: 99,
   tick(d) {
    const f = 4200 * d;
    TR.shove(v2.set(p.x, TR.p.y, p.z), -sin(p.yaw) * f, 0, -cos(p.yaw) * f);
   }
  };
 if (!c && !(p.fast > 3.8)) {
  const w = G.wreckNear?.(p);
  if (w) {
   const n = G.wreckHands(w);
   return {
    k: 'pw',
    t:
     'Hold {use}: ' +
     (w.roll
      ? w.lead
        ? 'push the car' + (live().length > 1 && n < 2 ? '. Faster together' : '')
        : 'push the car aside' + (n < 2 ? '. Slow work alone' : '')
      : 'drag the burnt car aside'),
    h: 1e9,
    tick(d) {
     G.wreckPush(w, p, d);
    }
   };
  }
  const k = CARS.find(
   q =>
    !q.dead &&
    !(abs(q.spd) > 2) &&
    !q.who.some(o => o?.t === 'raider') &&
    abs(q.p.x - p.x) < 5 &&
    abs(q.p.z - p.z) < 6 &&
    (q.toLocal(v1.set(p.x, q.p.y, p.z), v2),
    abs(v2.x) < q.K.x * 0.8 && ((v2.z > q.K.z1 - 0.2 && v2.z < q.K.z1 + 1) || (v2.z < q.K.z0 + 0.2 && v2.z > q.K.z0 - 1)))
  );
  if (k) {
   const fx = -sin(p.yaw),
    fz = -cos(p.yaw);
   if (fx * (k.p.x - p.x) + fz * (k.p.z - p.z) > 0.6)
    return {
     k: 'pc',
     t: 'Hold {use}: push ' + (G.rideName?.(k) || 'the car'),
     h: 1e9,
     tick(d) {
      G.carPush(k);
      const f = min(2, 2600 / k.K.m) * d;
      if (abs(k.spd) < 2.2) {
       k.v.x += fx * f;
       k.v.z += fz * f;
      }
      if ((p.sawT = (p.sawT || 0) - d) < 0) {
       p.sawT = 0.7;
       S.noise(0.25, 300, 0.2, 0, 'lowpass', 120);
      }
     }
    };
  }
 }
 if (!c && !(p.fast > 3.8)) {
  const o = reachLoose(p);
  if (o)
   return {
    k: 'lo',
    t: '{use}: pick up ' + o.K.n,
    do() {
     lift(o, p);
     p.carry = {ob: o};
     S.thud(p.x, p.z, 0.3);
    }
   };
 }
 if (c?.ob) return {k: 'c', t: '{fire}: throw. {alt}: put down', soft: 1};
 return c
  ? {
     k: 'c',
     t: c.hook
      ? 'Hook it to a yellow post, a stump or the tree. {fire}: let go'
      : c.p || c.k !== 'can'
        ? '{fire}: put it down'
        : '{fire}: throw. {alt}: put down',
     soft: 1
    }
  : null;
}
// ---- climbing in, out and across ----
function beginMove(p, t, fin) {
 p.cam.getWorldPosition(p.m0 || (p.m0 = new V.Vector3()));
 p.cam.getWorldQuaternion(p.mq || (p.mq = new V.Quaternion()));
 p.mode = 'move';
 p.mt = 0;
 p.mT = t;
 p.fin = fin;
}
export function getIn(p, i) {
 if (p.carry) dropCarry(p);
 unfoot(p);
 p.seat = i;
 p.look = p.lookP = 0;
 p.lock = true;
 if (i < 2) TR.door[i] = 1;
 S.noise(0.12, 1500, 0.3, 0, 'bandpass', 500);
 beginMove(p, i < 2 ? 0.95 : 0.8, () => {
  p.mode = 'seat';
  if (i < 2) TR.door[i] = 0;
  S.thud(p.x, p.z, 0.8);
 });
 p.dir = 1;
}
/** out of a moving truck: you keep its speed and roll */
function jumpOut(p) {
 const s = SEATS[p.seat],
  w = TR.toWorld(v1.set(s.out[0], 1, s.out[1]), v1),
  v = abs(TR.spd),
  a = TR.toWorld(v2.set(s.out[0] * 2, 1, s.out[1]), v2)
   .sub(w)
   .setY(0)
   .normalize();
 p.opT = 0;
 p.x = w.x;
 p.z = w.z;
 p.mode = 'seat';
 knock(p, TR.v.x * 0.85 + a.x * 2.6, 1.5, TR.v.z * 0.85 + a.z * 2.6, 0.9 + v * 0.06);
 p.seat = -1;
 hurt(p, max(4, (v - 3) * 3.2), 2);
 p.safe = max(p.safe, 1.5);
 S.step(p.x, p.z, 'dirt', 2.4);
}
export function getOut(p) {
 const i = p.seat,
  s = SEATS[i];
 if (i < 2) TR.door[i] = 1;
 S.noise(0.12, 1500, 0.3, 0, 'bandpass', 500);
 const w = TR.toWorld(v1.set(s.out[0], 0, s.out[1]), v1);
 p.x = w.x;
 p.z = w.z;
 collide(p, 0.33);
 p.yaw = wrap(TR.yaw + (p.look || 0) * 0.6 + (s.side || 0) * -0.5);
 p.pitch = 0;
 p.dir = -1;
 beginMove(p, i < 2 ? 0.85 : 0.7, () => {
  p.mode = 'foot';
  p.seat = -1;
  p.vx = p.vz = 0;
  unfoot(p);
  p.lock = true;
  if (i < 2) TR.door[i] = abs(TR.spd) > 2.5 ? null : 0;
  S.step(p.x, p.z, surf(p.x, p.z).n, 2);
 });
}
// ---- raider cars, once they are yours ----
export function leaveCar(p) {
 const c = p.car;
 if (!c) return;
 const i = c.who.indexOf(p);
 if (i >= 0) c.who[i] = null;
 p.car = null;
 if (p.mode === 'car') p.mode = 'foot';
}
export function enterCar(p, c, i) {
 if (p.carry) dropCarry(p);
 unfoot(p);
 p.car = c;
 p.cs = i;
 c.who[i] = p;
 p.lookP = 0;
 p.look = p.bY = c.seats[i].back ? PI : 0;
 p.lock = true;
 p.mode = 'car';
 p.seat = -1;
 c.toWorld(v1.set(c.seats[i].x, 0, c.seats[i].z), v1);
 p.x = v1.x;
 p.z = v1.z;
 if (c.dr && i < 2) pass(c.dr, i, true);
 else S.noise(0.12, 1500, 0.3, 0, 'bandpass', 500);
 if (!i) {
  c.on = c.fuel > 0;
  c.lights = true;
 }
 if (i && c.gun && i === c.gunSeat) note(p, 'You are on the car gun. {fire}: shoot', 4);
}
function stepCarSeat(p, q, d, hit) {
 const c = p.car,
  s = c.seats[p.cs];
 if (c.dead || c.who[p.cs] !== p) {
  const x = p.x;
  leaveCar(p);
  knock(p, c.v.x * 0.5 + (rnd() - 0.5) * 3, 4, c.v.z * 0.5, 1.6);
  return;
 }
 c.toWorld(v1.set(...s.eye), v1);
 p.x = v1.x;
 p.z = v1.z;
 p.vx = c.v.x;
 p.vz = c.v.z;
 if (p.cs > 0)
  assist(p, q, d, c.yaw + p.look, a => {
   p.look = wrap(p.look + a);
  });
 p.look = s.stand ? wrap(p.look + q.lx) : clamp(p.look + (q.tank && !p.cs ? 0 : q.lx), -2.6, 2.6);
 p.lookP = clamp(p.lookP + q.ly, -0.8, 0.7);
 if (abs(q.lx) + abs(q.ly) > 0.0015) p.lookT = 0;
 if (p.lookT > 1.3 && !p.cs && abs(c.spd) > 2) {
  p.look *= 1 - ease(2.5, d);
  p.lookP *= 1 - ease(2.5, d);
 }
 if (!p.cs) {
  c.gas = c.fuel > 0 ? q.gas : 0;
  c.steer = q.mx;
  c.hand = q.hand;
  c.on = c.fuel > 0;
  if (hit('light')) {
   c.lights = !c.lights;
   S.ui();
  }
  if (hit('horn') && G.horn <= 0) {
   G.horn = 1.2;
   S.horn();
   noise(p.x, p.z, 70);
  }
  if (c.fuel <= 0) p.ms = 'No petrol in the tank';
  else if (abs(c.spd) < 1) p.ms = '{use}: get out';
 } else gunHands(p, q, hit);
 if (hit('use') && !p.lock) {
  if (abs(c.spd) < 6) {
   const o = c.toWorld(v1.set(s.out[0], 0, s.out[1]), v1),
    x = o.x,
    z = o.z;
   if (!p.cs) {
    c.gas = 0;
    c.hand = true;
   }
   if (c.dr && p.cs < 2) pass(c.dr, p.cs, false);
   leaveCar(p);
   p.mode = 'foot';
   p.x = x;
   p.z = z;
   p.vx = p.vz = 0;
   unfoot(p);
   p.yaw = c.yaw + p.look;
   p.pitch = 0;
   p.lock = true;
   collide(p, 0.33);
   S.thud(x, z, 0.6);
  } else if (p.cs < 2 && ((p.opT || 0) > G.t || !c.dr || c.dr.parts[p.cs ? 'doorR' : 'doorL'] <= 0)) {
   const sd = p.cs ? 1 : -1,
    cx = cos(c.yaw) * sd,
    cz = -sin(c.yaw) * sd,
    sp = abs(c.spd);
   p.opT = 0;
   const w = c.toWorld(v1.set(s.out[0], 1, s.out[1]), v1),
    x = w.x,
    z = w.z,
    vx = c.v.x,
    vz = c.v.z;
   if (!p.cs) c.gas = 0;
   leaveCar(p);
   p.x = x;
   p.z = z;
   knock(p, vx * 0.85 + cx * 2.6, 1.5, vz * 0.85 + cz * 2.6, 0.9 + sp * 0.06);
   hurt(p, max(4, (sp - 3) * 3.2), 2);
   p.safe = max(p.safe, 1.5);
  } else if (p.cs < 2) {
   fling(c.dr, p.cs, 0.7);
   p.opT = G.t + 2.4;
   note(p, '{use} again: jump out', 2);
  } else note(p, 'Slow down first', 1.6);
 }
}
function swap(p) {
 for (let k = 1; k < 4; k++) {
  const i = (p.seat + k) % 4;
  if (seatP(i)) continue;
  p.seat = i;
  p.look = p.lookP = 0;
  p.dir = 0;
  beginMove(p, 0.75, () => {
   p.mode = 'seat';
   S.thud(p.x, p.z, 0.4);
  });
  S.noise(0.3, 500, 0.25, 0, 'lowpass');
  return;
 }
}
// raiders at a roadblock ask for something first
function dealHere(p, hit) {
 const q = RA.deal;
 if (!q) return false;
 p.ms = '{use}: pay ' + words(q.want.k, q.want.n) + '. {light}: refuse';
 if (hit('use') && !p.lock) {
  p.lock = true;
  if (RA.pay()) note(p, 'Paid');
  else note(p, 'You do not have that');
 } else if (hit('light')) {
  RA.refuse?.();
  G.say?.('You said no', 2);
 }
 return true;
}
// ---- one step for one person ----
// looking down the sights. It pulls you onto the enemy nearest to where you look, once, when the gun comes up
export const ZOOM = {
 crossbow: 1.7,
 flaregun: 1.3,
 lmg: 1.4,
 flamer: 1.15,
 sawn: 1.25,
 shotgun: 1.25,
 pistol: 1.35,
 revolver: 1.4,
 smg: 1.35,
 rifle: 1.6,
 sniper: 3.4,
 mounted: 1.4,
 cannon: 1.15,
 launcher: 1.3
};
function stepAim(p, q, d, hit) {
 if (p.mode !== 'foot') p.runT = false;
 else if (p.src[0] === 'p') {
  if (hit('run')) p.runT = !p.runT;
  if (hypot(q.mx, q.my) < 0.45 || q.aim) p.runT = false;
  q.run = !!p.runT;
 }
 const w = WPN[curGun(p).id],
  can =
   ((p.mode === 'foot' && !p.mv) || (p.mode === 'seat' && p.seat > 1) || (p.mode === 'car' && p.cs > 0)) &&
   !p.carry &&
   !p.menu &&
   !p.gr &&
   !p.hl &&
   !w.melee &&
   p.rel <= 0 &&
   p.sw <= 0;
 if (can && q.aim && p.scan) setScan(p, false);
 const on = can && q.aim && !p.scan;
 if (on) q.run = false;
 if (on && !p.aimOn) {
  p.snap = null;
  const yaw = p.wyaw ?? p.yaw;
  let a0 = p.src === 'km' ? 0.1 : 0.3;
  for (const m of foes()) {
   if (m.s === 'surrender' || m.s === 'away') continue;
   const dx = m.x - p.x,
    dz = m.z - p.z,
    e = hypot(dx, dz);
   if (e < 0.5 || e > w.rng * 1.2) continue;
   const a = abs(wrap(atan2(-dx, -dz) - yaw));
   if (a < a0 && los(p.x, p.z, m.x, m.z)) {
    a0 = a;
    p.snap = {m, t: 0.22};
   }
  }
  S.noise(0.05, 1900, 0.12, 0, 'bandpass', 900);
 }
 p.aimOn = on;
 if (!on) p.snap = null;
 p.aim = clamp((p.aim || 0) + (on ? d / 0.2 : -d / 0.16), 0, 1);
 if (p.aim > 0) {
  const k = 1 / (1 + (ZOOM[curGun(p).id] - 1) * p.aim);
  q.lx *= k;
  q.ly *= k;
 }
 const s = p.snap;
 if (s && (s.t -= d) > 0) {
  const e = p.cam.position,
   h = s.m.b?.p?.[1],
   dx = s.m.x - e.x,
   dz = s.m.z - e.z,
   base = p.mode === 'foot' ? 0 : p.mode === 'car' ? p.car.yaw : TR.yaw,
   cur = p.mode === 'foot' ? p.yaw : base + p.look,
   k = ease(16, d);
  q.lx += wrap(atan2(-dx, -dz) - cur) * k;
  if (h) {
   const t = atan2(h.y - e.y, hypot(dx, dz)),
    c = p.mode === 'foot' ? p.pitch : p.lookP;
   q.ly += (t - c) * k;
  }
 } else p.snap = null;
}
// who did what on this trip, for the end screen. `G.by` is whoever is acting now; with nobody acting it was the truck
export const tally = (k, n = 1, q = G.by || P.find(o => o.on && o.mode === 'seat' && o.seat === 0 && !o.car && abs(TR.spd) > 2.5)) => {
 if (q) {
  q.tal ||= {};
  q.tal[k] = (q.tal[k] || 0) + n;
 }
};
export function stepPlayer(p, d, act) {
 if (!p.on) return;
 const q = p.q;
 p.cd -= d;
 p.ht += d;
 p.safe -= d;
 p.shove -= d;
 p.gcd -= d;
 p.kick = max(0, p.kick - d * 3.2);
 p.sc = max(0, p.sc - d * 0.9);
 p.show = 0;
 p.ms = '';
 p.calm -= d;
 if (p.ht > 9 && p.hp < (p.wear.c === 3 ? 70 : 55) && p.hp > 0 && p.mode !== 'dead' && p.mode !== 'down' && !p.gr) p.hp += 1.6 * d;
 if (p.bite) p.bite = min(1, p.bite + d / 260);
 if (p.rads > 70 && p.mode !== 'dead' && p.mode !== 'down' && p.hp > 12) p.hp -= 1.1 * d;
 p.rads = max(0, p.rads - 0.12 * d);
 p.lookT += d;
 p.sw = max(0, (p.sw || 0) - d);
 p.swg = max(0, (p.swg || 0) - d);
 if (!q.use && !q.fire) p.lock = false;
 const hit = k => q[k] && !p.pr[k];
 stepAim(p, q, d, hit);
 if (p.mode === 'dead') {
  p.x = TR.p.x;
  p.z = TR.p.z;
  p.ms = 'You are gone. You come back at the next stop';
  fin(p);
  return;
 }
 if (p.rel > 0) {
  p.rel -= d;
  if (p.rel <= 0) {
   const g = curGun(p),
    w = WPN[g.id];
   if (w.a) {
    const a = min(magOf(g) - g.n, floor(bag[w.a]));
    g.n += a;
    bag[w.a] -= a;
   }
   S.noise(0.08, 1800, 0.3, 0, 'bandpass');
  }
 }
 stepHeal(p, d);
 if (p.mode === 'down') {
  p.yaw = wrap(p.yaw + (q.lx || 0));
  p.pitch = clamp((p.pitch || 0) + (q.ly || 0), -0.5, 0.7);
  p.bleed -= d;
  p.x = p.body.p[0].x;
  p.z = p.body.p[0].z;
  p.ms = 'Down. ' + Math.ceil(max(0, p.bleed)) + ' seconds left';
  if (p.selfUp === undefined) {
   /* nobody left standing: a bandage gets you up again */ const lone = !P.some(o => o.on && o.mode !== 'down' && o.mode !== 'dead');
   if (lone && bag.bandage > 0) {
    p.sb = q.use ? (p.sb || 0) + d : 0;
    p.ms = p.sb > 0 ? 'Bandaging yourself, ' + Math.round(min(1, p.sb / 2.4) * 100) + '%' : p.ms + '. Hold {use}: bandage yourself, ' + bag.bandage + ' left';
    if (p.sb > 2.4) {
     p.sb = 0;
     bag.bandage--;
     p.mode = 'rag';
     p.rt = 0.1;
     p.hp = 45;
     p.safe = 5;
     p.gcd = 8;
     for (const m of G.M) if (m.s === 'hunt' && hypot(m.x - p.x, m.z - p.z) < 12) m.wait = max(m.wait || 0, 3);
     S.noise(0.4, 2400, 0.2, 0, 'highpass');
     fin(p);
     return;
    }
   } else if (lone && !G.over) G.onDead?.(p);
  }
  if (p.selfUp !== undefined && (p.selfUp -= d) < 0) {
   p.selfUp = undefined;
   p.mode = 'rag';
   p.rt = 0.1;
   p.hp = 50;
   p.safe = 5;
   p.gcd = 20;
   G.say?.('You force yourself up. Next time you need a bandage', 5);
   fin(p);
   return;
  }
  if (p.bleed <= 0) {
   p.mode = 'dead';
   G.onDead?.(p);
  }
  fin(p);
  return;
 }
 if (p.mode === 'rag') {
  p.rt -= d;
  p.x = p.body.p[0].x;
  p.z = p.body.p[0].z;
  if (p.rt <= 0 && p.hp > 0) {
   p.mode = 'foot';
   p.safe = max(p.safe, 1.5);
   /* time to get away */ p.vx = p.vz = 0;
   unfoot(p);
   p.y = p.body.p[0].y;
   collide(p, 0.33);
   p.body.riseStart();
   p.up = 0.7;
  }
  fin(p);
  return;
 }
 if (p.mode === 'drag') {
  p.x = p.body.p[0].x;
  p.z = p.body.p[0].z;
  stepDrag(p, d);
  fin(p);
  return;
 }
 if (p.mode === 'grab') {
  stepGrab(p, d);
  if (p.seat >= 0 && p.mode === 'grab') {
   eyeW(p.seat, v1);
   p.x = v1.x;
   p.z = v1.z;
  }
  fin(p);
  return;
 }
 if (p.mode === 'move') {
  p.mt += d / p.mT;
  if (p.seat >= 0 && p.dir >= 0) {
   eyeW(p.seat, v1);
   p.x = v1.x;
   p.z = v1.z;
  }
  if (p.mt >= 1) p.fin();
  fin(p);
  return;
 }
 if (!act) return fin(p);
 if (p.menu) {
  stepMenu(p, q, hit, d);
  if (p.mode === 'foot') {
   for (const k in q) if (k !== 'lx' && k !== 'ly') q[k] = typeof q[k] === 'number' ? 0 : false;
   q.lx = q.ly = 0;
   walk(p, q, d, k => false);
   fin(p);
   return;
  }
  for (const k in q) q[k] = k in {mx: 1, my: 1, gas: 1, lx: 1, ly: 1} ? 0 : false;
 }
 if (hit('bag') && !p.gr) {
  open(p, 'bag');
  fin(p);
  return;
 }
 if (hit('heal')) heal(p);
 if (p.mode === 'car') {
  stepCarSeat(p, q, d, hit);
  fin(p);
  return;
 }
 if (p.mode === 'seat') {
  const s = p.seat;
  eyeW(s, v1);
  p.x = v1.x;
  p.z = v1.z;
  const lx = q.tank && s === 0 ? 0 : q.lx;
  if (abs(lx) + abs(q.ly) > 0.0015) p.lookT = 0;
  if (s < 2) {
   p.look = clamp(p.look + lx, -2.1, 2.1);
   p.lookP = clamp(p.lookP + q.ly, -0.7, 0.6);
   if (p.lookT > 1.3 && s === 0 && abs(TR.spd) > 2) {
    p.look *= 1 - ease(2.5, d);
    p.lookP *= 1 - ease(2.5, d);
   }
  } else {
   assist(p, q, d, TR.yaw + p.look, a => {
    p.look = wrap(p.look + a);
   });
   p.look = wrap(p.look + q.lx);
   p.lookP = clamp(p.lookP + q.ly, -1.1, 1.1);
  }
  if (s === 0) {
   const g = q.gas;
   TR.gas = g;
   TR.steer = q.mx;
   TR.hand = q.hand;
   TR.boost = !!q.run;
   if (TR.bOn) {
    rumble(p, 120, 0.7);
    p.sc = max(p.sc || 0, 0.22);
    if ((p.bn = (p.bn || 0) - d) < 0) {
     p.bn = 0.5;
     noise(p.x, p.z, 75);
    }
   }
   if (TR.up?.fire) {
    if (hit('crouch') && !(TR.spill > 0)) {
     if (TR.fuel < 3) note(p, 'Not enough petrol to drop fire');
     else {
      TR.fuel -= 2;
      TR.spill = 1.3;
      S.noise(0.9, 900, 0.4, 0, 'lowpass', 300);
      rumble(p, 300, 0.6);
      noise(p.x, p.z, 50);
     }
    }
   }
   // the controller tells the driver what the wheels are doing
   if ((p.rbT = (p.rbT || 0) - d) < 0) {
    p.rbT = 0.12;
    const v = abs(TR.spd),
     r = {road: 0.02, wood: 0.12, sand: 0.1, dirt: 0.17, mud: 0.26, snow: 0.08, ice: 0.01}[TR.surf] ?? 0.05,
     sl = min(1, TR.slip * 0.12);
    if (v > 1.5 && (r > 0.05 || sl > 0.2)) rumble(p, 150, min(0.5, r * min(1, v / 12) + sl * 0.3), min(0.7, r * 0.9 + sl * 0.6));
   }
  }
  if (s === 1) {
   TR.search.yaw = p.look;
   TR.search.pitch = p.lookP;
   TR.search.on = TR.lights && TR.batt > 0;
  }
  if (s < 2) {
   if (hit('light')) {
    TR.lights = !TR.lights;
    S.ui();
   }
   if ((hit('horn') || (s === 1 && hit('fire'))) && G.horn <= 0) {
    G.horn = 1.3;
    TR.batt = max(0, TR.batt - 2);
    S.horn();
    noise(p.x, p.z, 80);
   }
   if (q.horn && TR.up?.pipes) G.blow?.(p);
   if (W.st === 'fixed') {
    p.ms = 'Hold {winch}: run the winch';
    if (q.winch) reel(d, 1);
   }
  } else {
   if (s === 3 && TR.up?.harp) {
    if (hit('alt')) fireHarpoon(p);
    if (HP_.k === 'ready' && HP_.used < 3) p.ms = '{alt}: fire the harpoon';
   }
   gunHands(p, q, hit);
  }
  if (s < 2 && dealHere(p, hit)) {
   fin(p);
   return;
  }
  if (!p.ms && (abs(TR.spd) < 1 || G.t < 20))
   p.ms =
    (s === 1 ? 'You aim the roof light. ' : s === 2 && TR.up?.mount ? 'You are on the truck gun. ' : '') +
    '{use}: get out, {seat}: change seat' +
    (s < 2 ? ', {scan}: ' + (TR.lock[0] && TR.lock[1] ? 'unlock' : 'lock the doors') : '') +
    (s === 0 && TR.up?.fire ? ', {crouch}: drop fire behind' : '') +
    (s === 0 && TR.up?.boost ? ', {run}: boost' : '') +
    (s < 2 && TR.up?.pipes ? ', hold {horn}: fire from the sides' : '');
  const dn = s ? 'doorR' : 'doorL',
   ajar_ = s < 2 && TR.parts[dn] > 0 && TR.doorA[s] > 0.12 && TR.door[s] !== 0,
   leap = s < 2 && abs(TR.spd) >= 4.5 && ((p.opT || 0) > G.t || TR.parts[dn] <= 0);
  if (s < 2) {
   if (leap) p.ms = '{use}: jump out';
   else if (ajar_) p.ms = '{use}: shut the door';
   if (hit('scan')) {
    const l = !(TR.lock[0] && TR.lock[1]);
    for (const i of [0, 1]) TR.lock[i] = l && TR.parts[i ? 'doorR' : 'doorL'] > 0 && TR.doorA[i] < 0.05;
    S.ratchet();
    S.thud(p.x, p.z, 0.25);
    G.say?.(l ? 'Doors locked' : 'Doors unlocked', 1.6);
   }
  }
  if (hit('use') && !p.lock) {
   if (leap) jumpOut(p);
   else if (ajar_) TR.door[s] = 0;
   else if (abs(TR.spd) < 4.5) getOut(p);
   else if (s < 2) {
    fling(TR, s, 0.7);
    p.opT = G.t + 2.4;
   } else G.say?.('Slow down first', 2);
  } else if (hit('seat')) swap(p);
  fin(p);
  return;
 }
 walk(p, q, d, hit);
 fin(p);
}
// ---- on foot: weight, momentum, jumping, sliding, getting over things ----
const JUMP = 5.5,
 FALL = 17,
 EYE = 1.64,
 mvA = new V.Vector3(),
 mvE = new V.Vector3(),
 mvB = new V.Vector3(),
 pvl = new V.Vector3();
/** stand on a vehicle: keep the place on it, so it carries you along */
function ride(p, o) {
 if (!o) {
  p.rd = null;
  return;
 }
 const r = p.rd && p.rd.o === o ? p.rd : (p.rd = {o, l: new V.Vector3(), v: new V.Vector3(), yaw: o.yaw});
 o.toLocal(v1.set(p.x, p.y, p.z), r.l);
 r.yaw = o.yaw;
 velOf(o, p.x, p.y, p.z, r.v);
}
function leaveRide(p) {
 if (!p.rd) return;
 p.vx += p.rd.v.x;
 p.vz += p.rd.v.z;
 p.vy += max(0, p.rd.v.y);
 p.rd = null;
}
function startMove(p, L, dx, dz) {
 const h = L.top - p.y,
  v = hypot(p.vx, p.vz),
  k = L.over && h < 1.45 ? 'vault' : 'climb',
  T_ = (k === 'vault' ? clamp(0.66 - v * 0.035, 0.4, 0.6) : 0.42 + 0.3 * max(0, h - 0.6)) * (p.st <= 0 ? 1.35 : 1);
 leaveRide(p);
 const o = L.o,
  m = (p.mv = {
   k,
   t: 0,
   T: T_,
   o,
   a: new V.Vector3(p.x, p.y, p.z),
   e: new V.Vector3(p.x + dx * L.d, L.top, p.z + dz * L.d),
   b: new V.Vector3(L.ex, L.ey, L.ez),
   v: k === 'vault' ? max(2.6, v * 0.95) : min(1.4, v * 0.4),
   dx,
   dz,
   h,
   s: 0,
   yaw: o?.yaw || 0
  });
 if (o) for (const q of [m.a, m.e, m.b]) o.toLocal(q, q);
 p.st -= k === 'vault' ? 0.35 : 0.35 + h * 0.35;
 p.sl = null;
 p.cr = false;
 p.gnd = false;
 p.airT = 0;
 p.vy = 0;
 p.jb = 0;
 p.bk = 0;
 S.noise(0.14, 700, 0.26, 0, 'bandpass', 240);
 rumble(p, 70, 0.4);
}
function stepMove(p, d) {
 const m = p.mv;
 m.t += d / m.T;
 const u = min(1, m.t);
 mvA.copy(m.a);
 mvE.copy(m.e);
 mvB.copy(m.b);
 if (m.o) {
  m.o.toWorld(mvA, mvA);
  m.o.toWorld(mvE, mvE);
  m.o.toWorld(mvB, mvB);
 }
 const top = mvE.y;
 if (m.k === 'vault') {
  const f = smooth(-0.35, 1.1, u) * 1.12 - 0.115;
  p.x = lerp(mvA.x, mvB.x, clamp(f, 0, 1));
  p.z = lerp(mvA.z, mvB.z, clamp(f, 0, 1));
  p.y = u < 0.5 ? lerp(mvA.y, top + 0.04, smooth(0, 0.44, u)) : lerp(top + 0.04, mvB.y, smooth(0.56, 1, u));
 } else {
  const hx = mvE.x - m.dx * 0.33,
   hz = mvE.z - m.dz * 0.33,
   a = smooth(0, 0.28, u),
   b = smooth(0.5, 1, u);
  p.x = lerp(lerp(mvA.x, hx, a), mvB.x, b);
  p.z = lerp(lerp(mvA.z, hz, a), mvB.z, b);
  p.y = lerp(lerp(mvA.y, top, smooth(0.04, 0.74, u)), mvB.y, smooth(0.74, 1, u));
  if (!m.s && u > 0.22) {
   m.s = 1;
   S.thud(p.x, p.z, 0.35);
  }
 }
 if (u < 1) return;
 p.mv = null;
 p.x = mvB.x;
 p.y = mvB.y;
 p.z = mvB.z;
 p.vx = m.dx * m.v;
 p.vz = m.dz * m.v;
 p.vy = 0;
 p.gnd = true;
 p.co = 0;
 support(p.x, p.z, p.y + 0.3, 0.1);
 if (SUP.o?.toWorld) ride(p, SUP.o);
 p.dv = -0.9;
 S.step(p.x, p.z, SUP.n === 'metal' ? 'road' : surf(p.x, p.z).n, 1.4);
 noise(p.x, p.z, 7);
}
function land(p, v, q) {
 p.gnd = true;
 p.vy = 0;
 const roll = (q.crouch || (q.light && p.src[0] === 'p')) && hypot(p.vx, p.vz) > 2,
  soft = surf(p.x, p.z).n === 'snow' && !SUP.o ? 0.75 : 1;
 v *= soft;
 p.dv = -min(4.6, v * 0.42) * (G.calm ? 0.45 : 1);
 const n = surf(p.x, p.z).n;
 if (p.airT > 0.12) {
  S.step(p.x, p.z, SUP.n === 'metal' ? 'road' : n, min(2.4, 0.8 + v * 0.14));
  if (SUP.n === 'metal' && v > 3) S.metal(p.x, p.z, 0.3);
  noise(p.x, p.z, 4 + v * 1.4);
  if (v > 3.5 && !SUP.o) {
   const c = DUST[n] || DUST.dirt;
   burst(min(8, v | 0), p.x, p.y + 0.05, p.z, 1.1, {s: 0.14, g: 0.7, l: 0.6, a: 0.3, r: c[0], gn: c[1], b: c[2]});
  }
 }
 if (v > 5) rumble(p, 120, min(1, v / 13));
 if (v > 9.8) {
  const n1 = (v - 9.8) * 11 * (roll ? 0.35 : 1);
  S.thud(p.x, p.z, 1.2);
  hurt(p, n1);
  if (p.mode === 'foot' && v > 13.5 && !roll) knock(p, p.vx * 0.6, 1, p.vz * 0.6, 1.2);
  else if (roll) note(p, 'Rolled out of the fall', 1.5);
 } else if (v > 7 && !roll) {
  p.vx *= 0.55;
  p.vz *= 0.55;
 }
}
function walk(p, q, d, hit) {
 assist(p, q, d, p.yaw, a => {
  p.yaw += a;
 });
 p.yaw = wrap(p.yaw + q.lx);
 p.pitch = clamp(p.pitch + q.ly, -1.35, 1.3);
 if (q.tank) p.pitch *= 1 - ease(2, d);
 p.sx = lerp(p.sx, q.lx / max(d, 0.001), ease(9, d));
 if (p.y === undefined || !isFinite(p.y + p.x + p.z)) {
  unfoot(p);
  if (!isFinite(p.x + p.z)) {
   p.x = TR.p.x + 3;
   p.z = TR.p.z;
  }
  p.y = support(p.x, p.z, floorY(p.x, p.z) + 0.45).y;
  p.gnd = true;
  p.vy = 0;
 } else if (p.gnd === undefined) unfoot(p);
 // carried along by what you stand on. Hard jerks shift your feet
 if (p.rd) {
  const r = p.rd,
   o = r.o;
  if (o !== TR && (!CARS.includes(o) || !o.g.visible)) p.rd = null;
  else {
   o.toWorld(r.l, v1);
   p.x = v1.x;
   p.y = v1.y;
   p.z = v1.z;
   p.yaw = wrap(p.yaw + wrap(o.yaw - r.yaw));
   r.yaw = o.yaw;
   velOf(o, p.x, p.y, p.z, pvl);
   const ax = pvl.x - r.v.x,
    az = pvl.z - r.v.z,
    j = hypot(ax, az);
   r.v.copy(pvl);
   if (j > 5) {
    knock(p, pvl.x - ax * 0.8, 2.6, pvl.z - az * 0.8, 1.4);
    return;
   }
   if (j > 7 * d) {
    p.vx -= ax * 0.4;
    p.vz -= az * 0.4;
   }
  }
 }
 p.kc = max(0, (p.kc || 0) - d);
 if (p.kc > 0 && p.kc < 0.27 && !p.kh) {
  p.kh = true;
  p.kr = min(1, p.kr + 0.25);
  kickHit(p);
  if (p.mode !== 'foot') return;
 }
 // springs: dip after landing, eye height, steps
 p.dv += (-165 * p.dp - 19 * p.dv) * d;
 p.dp = clamp(p.dp + p.dv * d, -0.5, 0.12);
 p.co *= 1 - ease(13, d);
 p.eh = lerp(p.eh, p.sl ? 0.74 : p.cr ? 1.02 : EYE, ease(p.sl ? 13 : 10, d));
 p.jb -= d;
 p.up = max(0, (p.up || 0) - d);
 const v0 = hypot(p.vx, p.vz),
  pad = p.src[0] === 'p';
 p.fast = v0;
 if (p.mv) {
  p.hold = 0;
  stepMove(p, d);
  if (hit('light')) p.lamp = !p.lamp;
  return;
 }
 const cy_ = p.carry,
  ob = cy_?.ob,
  heavy = cy_ && !cy_.hook && !(ob && ob.K.m < 9);
 let mx = q.tank ? 0 : q.mx,
  my = q.my,
  n = hypot(mx, my);
 if (n > 1) {
  mx /= n;
  my /= n;
  n = 1;
 }
 const sf = surf(p.x, p.z),
  onG = p.gnd && !SUP.o,
  ice = sf.n === 'ice' && !p.rd,
  slow = p.rd ? 1 : sf.n === 'mud' ? 0.62 : sf.n === 'snow' ? 0.86 : 1;
 let run = q.run && p.st > 0 && my > 0.3 && !heavy && !p.hl && !p.sl;
 if (run && p.cr) p.cr = false;
 p.st = clamp(p.st + (run && n > 0.3 ? -d * (p.wear.c === 2 ? 0.6 : 0.8) : d * (p.gnd ? 0.9 : 0.3)), -0.5, T.stamina);
 if (q.run && p.st <= 0) p.st = -0.5;
 p.mo = clamp(p.mo + (run && n > 0.6 && p.gnd ? d / 1.9 : p.gnd ? -d * 1.7 : 0), 0, 1);
 // slide: crouch while running (B on a controller)
 const duck = hit('crouch') || (pad && hit('light') && run && v0 > 4);
 if (hit('light') && !duck) {
  p.lamp = !p.lamp;
  S.ui();
 }
 if (duck) {
  if (p.gnd && v0 > 3.9 && my > 0 && !heavy) {
   const b = max(v0 * 1.16, 6.6) * (p.st < 0.4 ? 0.85 : 1) * (sf.n === 'mud' ? 0.75 : 1);
   p.sl = {t: 0, x: p.vx / v0, z: p.vz / v0};
   p.vx *= b / v0;
   p.vz *= b / v0;
   p.st -= 0.45;
   p.dv = -0.8;
   S.noise(0.35, 900, 0.3, 0, 'bandpass', 300);
   noise(p.x, p.z, 8);
   p.slh = new Set();
  } else if (p.gnd && !p.sl) {
   p.cr = !p.cr;
  }
 }
 const sy = sin(p.yaw),
  cy = cos(p.yaw);
 if (p.sl) {
  const s = p.sl,
   v = v0 || 0.01;
  s.t += d;
  const ux = p.vx / v,
   uz = p.vz / v,
   down = p.rd ? 0 : ground(p.x - ux * 0.5, p.z - uz * 0.5) - ground(p.x + ux * 0.5, p.z + uz * 0.5);
  const mu = p.rd ? 5 : ({road: 4.3, wood: 4.2, dirt: 4, sand: 5.2, mud: 6.5, snow: 2.1, ice: 0.35}[sf.n] ?? 4),
   a = clamp(down, -0.8, 0.8) * 13 - mu,
   nv = max(0, min(v + a * d, 13));
  p.vx = ux * nv;
  p.vz = uz * nv;
  const st = cy * mx * 3.2 * d,
   sz = -sy * mx * 3.2 * d;
  p.vx += st;
  p.vz += sz;
  if ((s.g = (s.g || 0) - d) < 0) {
   s.g = 0.07;
   S.noise(0.09, sf.n === 'snow' ? 1500 : sf.n === 'road' ? 1900 : 800, min(0.2, nv * 0.024), 0, 'bandpass', 400);
   const c = DUST[sf.n] || DUST.dirt;
   if (!p.rd) burst(2, p.x + ux * 0.5, p.y + 0.05, p.z + uz * 0.5, 1, {s: 0.13, g: 0.7, l: 0.5, a: 0.3, r: c[0], gn: c[1], b: c[2]});
  }
  for (const m of foes())
   if (!p.slh.has(m) && nv > 3) {
    const dx = m.x - p.x,
     dz = m.z - p.z,
     e = hypot(dx, dz);
    if (e < 1.15 && dx * ux + dz * uz > 0) {
     p.slh.add(m);
     hit1(m, 14, ux * 6, uz * 6, true);
     rumble(p, 120, 0.8);
     p.vx *= 0.75;
     p.vz *= 0.75;
    }
   }
  if (nv < 2 || (s.t > 0.25 && my < -0.5) || (s.t > 0.3 && hit('crouch'))) {
   p.sl = null;
   p.cr = nv < 2.6 && !(q.run && my > 0.3);
  }
 } else {
  const m = ob ? clamp(1 - ob.K.m / 62, 0.68, 1) : 1,
   sp =
    (run ? lerp(T.run * 0.9, T.run * 1.2, p.mo) : p.cr ? 1.7 : T.walk) *
    (1 - 0.42 * (p.aim || 0)) *
    (p.carry ? 1 : WPN[curGun(p).id].slow || 1) *
    (heavy && !ob ? T.carry : m) *
    slow *
    (p.up > 0 ? 0.2 : 1),
   tx = (-sy * my + cy * mx) * sp,
   tz = (-cy * my - sy * mx) * sp;
  if (p.gnd) {
   const more = tx * p.vx + tz * p.vz > 0 && hypot(tx, tz) >= v0,
    k = ease(T.accel * (more ? (v0 > 3 ? 0.42 : 0.8) : v0 > 4 ? 0.62 : 1) * (ice ? 0.12 : 1), d);
   p.vx += (tx - p.vx) * k;
   p.vz += (tz - p.vz) * k;
  } else if (n > 0.1) {
   const k = ease(1.7, d),
    av = max(v0, 2.6);
   p.vx += ((tx / sp) * min(av, sp) - p.vx) * k;
   p.vz += ((tz / sp) * min(av, sp) - p.vz) * k;
  }
 }
 if (G.wind > 2.2 && !inside(p.x, p.z)) p.vx += (G.wind - 2.2) * (p.gnd ? 0.9 : 1.6) * d;
 const ox = p.x,
  oz = p.z;
 p.x += p.vx * d;
 p.z += p.vz * d;
 const H = block(p, 0.33);
 let stop = 0;
 if (H.n) {
  velv(H.o, p);
  const rn = (p.vx - hv.x) * H.nx + (p.vz - hv.z) * H.nz,
   on = hv.x * H.nx + hv.z * H.nz;
  if (H.o && !p.rd && on > 4.2) {
   hurt(p, on * 2.4);
   if (p.mode === 'foot') knock(p, hv.x * 1.15, 2.8, hv.z * 1.15, 1.6);
   return;
  }
  if (rn < 0) {
   stop = -rn;
   p.vx -= H.nx * rn;
   p.vz -= H.nz * rn;
  }
  if (p.sl && stop > 3) {
   p.sl = null;
   p.dv = -1;
   S.thud(p.x, p.z, 0.6);
  }
 }
 for (const o of P)
  if (o !== p && o.on && o.mode === 'foot' && abs((o.y ?? p.y) - p.y) < 1.5) {
   const dx = p.x - o.x,
    dz = p.z - o.z,
    e = hypot(dx, dz);
   if (e < 0.62 && e > 0.01) {
    p.x += (dx / e) * (0.62 - e) * 0.5;
    p.z += (dz / e) * (0.62 - e) * 0.5;
   }
  }
 const B = shoveLoose(p, p.x, p.y, p.z, 0.3, p.vx, p.vz, true);
 if (B.n) {
  p.x += B.x;
  p.z += B.z;
  const l = hypot(B.x, B.z);
  if (l > 0.001) {
   const nx = B.x / l,
    nz = B.z / l,
    rn = p.vx * nx + p.vz * nz;
   if (rn < 0) {
    stop = max(stop, -rn * 0.6);
    p.vx -= nx * rn * 0.5;
    p.vz -= nz * rn * 0.5;
   }
  }
  block(p, 0.33);
 }
 if (W.st === 'carried' && p.carry?.hook) {
  const e = TR.toWorld(v1.set(0, 0.9, -3.6), v1),
   dd = hypot(p.x - e.x, p.z - e.z);
  if (dd > T.rope - 1) {
   p.x = ox;
   p.z = oz;
   p.ms = 'The rope will not reach any further';
  }
 }
 p.bk = stop > 0.5 || (H.n && my > 0.5) ? p.bk + d : 0;
 // up and down
 if (p.gnd) {
  support(p.x, p.z, p.y + 0.45);
  const dy = SUP.y - p.y;
  if (dy > -(run || p.sl ? 0.32 : 0.5)) {
   p.co -= dy;
   p.co = clamp(p.co, -0.5, 0.5);
   p.y = SUP.y;
   p.airT = 0;
   ride(p, SUP.o?.toWorld ? SUP.o : null);
  } else {
   leaveRide(p);
   p.gnd = false;
   p.airT = 0;
   p.vy = min(p.vy || 0, 0);
  }
 }
 if (!p.gnd) {
  p.airT += d;
  p.vy -= FALL * d;
  p.y += p.vy * d;
  support(p.x, p.z, p.y + 0.1 + max(0, -p.vy) * d * 1.2);
  if (p.vy <= 0 && p.y <= SUP.y) {
   let vv = -p.vy;
   p.y = SUP.y;
   const o = SUP.o?.toWorld ? SUP.o : null;
   if (o) {
    velOf(o, p.x, p.y, p.z, v2);
    p.vx -= v2.x;
    p.vz -= v2.z;
    vv += v2.y;
    ride(p, o);
   }
   p.cr = p.cr && !run;
   land(p, max(0, vv), q);
   if (p.mode !== 'foot') return;
  } else if (p.sl && p.airT > 0.25) p.sl = null;
 }
 // over and up: run at it, or jump at it
 const c = p.carry && q.fire ? null : context(p),
  free = !c || (!c.do && !c.h) || (p.fast > 4 && !!c.h);
 if (hit('jump') || (free && pad && hit('use') && !p.lock) || (free && p.src === 'ar' && hit('use') && !p.lock)) {
  p.jb = 0.15;
 }
 if (!heavy && (p.jb > 0 || (my > 0.35 && ((run && (v0 > 2.5 || p.bk > 0.14)) || (!p.gnd && p.airT > 0.06) || p.sl)))) {
  const mvx = v0 > 1.5 && p.jb <= 0 ? p.vx / v0 : -sy,
   mvz = v0 > 1.5 && p.jb <= 0 ? p.vz / v0 : -cy,
   ahead = -sy * mvx - cy * mvz;
  if (ahead > 0.75) {
   const L = ledge(p.x, p.y, p.z, mvx, mvz, (p.jb > 0 ? 1.15 : 0.5) + min(0.5, v0 * 0.065), p.gnd ? 2.25 : 1.95);
   if (L && (p.jb > 0 || !p.gnd || !L.o || p.bk > 0.14)) {
    startMove(p, L, mvx, mvz);
    return;
   }
  }
 }
 if (p.jb > 0 && (p.gnd || (p.airT < 0.11 && p.vy <= 0))) {
  p.jb = 0;
  p.st -= 0.5;
  const k = heavy ? 0.72 : p.st <= 0 ? 0.85 : 1;
  leaveRide(p);
  p.gnd = false;
  p.airT = 0.12;
  p.vy = JUMP * k;
  p.y += 0.02;
  if (p.sl) {
   p.vx *= 1.04;
   p.vz *= 1.04;
   p.sl = null;
  } else if (run) {
   p.vx *= 1.05;
   p.vz *= 1.05;
  }
  p.cr = false;
  p.dv = 1.2;
  S.step(p.x, p.z, sf.n, 1.2);
  S.noise(0.1, 600, 0.16, 0, 'bandpass', 300);
  if (free) p.lock = true;
 }
 const v = hypot(p.vx, p.vz),
  ob_ = p.bob;
 if (p.gnd && !p.sl) {
  p.bob += v * d * (v > 4 ? 1.62 : 1.9);
  p.gait = (p.gait || 0) + v * d * p.body.phRate(v);
  if (floor(ob_ / PI) !== floor(p.bob / PI) && v > 0.6) {
   S.step(p.x, p.z, p.rd ? 'road' : sf.n, p.cr ? 0.35 : run ? 1.4 : 0.9);
   noise(p.x, p.z, (p.cr ? 1.5 : run ? 11 : 4) * (p.wear.c === 1 ? 0.65 : 1));
   if (!p.rd && (sf.n === 'snow' || sf.n === 'sand')) {
    const c = DUST[sf.n];
    burst(3, p.x, p.y + 0.04, p.z, 0.7, {s: 0.12, g: 0.4, l: 0.5, a: 0.3, r: c[0], gn: c[1], b: c[2]});
   }
  }
 }
 if (p.carry && !p.carry.hook && p.carry.home) {
  p.carry.x = p.x;
  p.carry.z = p.z;
 }
 // hands
 if (p.carry) {
  if (ob) {
   if (hit('fire') && !p.lock) {
    p.lock = true;
    p.carry = null;
    p.shove = 0.4;
    p.cd = max(p.cd, 0.35);
    p.st -= 0.4;
    const f = p.cam.getWorldDirection(v2),
     u = throwV(ob),
     up = ob.K.m > 12 ? 1.2 : 1.7;
    letGo(ob, p, f.x * u + p.vx * 0.7 + (p.rd?.v.x || 0), f.y * u + up, f.z * u + p.vz * 0.7 + (p.rd?.v.z || 0), 1);
    S.noise(0.18, 700, 0.32, 0, 'bandpass', 240);
   } else if (hit('alt')) {
    p.carry = null;
    letGo(ob, p, p.vx * 0.6 - sy * 0.6, 0, p.vz * 0.6 - cy * 0.6, 0);
   }
  } else if (hit('fire') && !p.lock) {
   p.lock = true;
   dropCarry(p, p.carry.k === 'can');
  } else if (hit('alt') && p.carry.home) dropCarry(p);
 } else {
  gunHands(p, q, hit);
  if (hit('next') && !p.swN) nextGun(p);
  p.swN = false;
  if (hit('toss')) toss(p);
 }
 if (hit('alt') && !heavy && !ob) push(p);
 if (c && p.gnd) {
  if (!p.ms) p.ms = c.t;
  if (c.h) {
   if (q.use && !p.lock) {
    if (p.key !== c.k) {
     p.key = c.k;
     p.hold = 0;
    }
    p.hold += d;
    if (c.tick) c.tick(d);
    else p.show = p.hold / c.h;
    if (c.snd && (p.gs = (p.gs || 0) - d) < 0) {
     p.gs = 0.28;
     c.snd === 1 ? S.ratchet() : S.noise(0.22, 500 + rnd() * 300, 0.16, 0, 'bandpass');
    }
    if (p.hold >= c.h) {
     p.hold = 0;
     p.lock = true;
     c.do();
    }
   } else p.hold = 0;
  } else if (c.do && hit('use') && !p.lock) {
   p.lock = true;
   c.do();
  }
 } else {
  p.hold = 0;
  p.key = '';
 }
 if (p.ht > 7 && p.hp < 75) p.hp = min(75, p.hp + 4 * d);
}
const hv = new V.Vector3(),
 velv = (o, p) => (o?.toWorld ? velOf(o, p.x, p.y + 0.5, p.z, hv) : hv.set(0, 0, 0));
// one thing in the hands: the scanner or a gun. Pressing fire with the scanner out draws the gun
export function setScan(p, on) {
 if (!!p.scan === on) return;
 p.scan = on;
 p.rel = 0;
 p.cd = max(p.cd, 0.3);
 S.noise(0.08, on ? 2400 : 1500, 0.16, 0, 'bandpass', 700);
}
function gunHands(p, q, hit) {
 if (p.scan) {
  if (hit('scan') || hit('fire') || hit('next') || hit('reload')) {
   setScan(p, false);
   p.swN = true;
  }
  return;
 }
 if (hit('scan')) {
  setScan(p, true);
  return;
 }
 if (p.hl || (p.lock && q.fire)) return;
 const g = curGun(p),
  w = WPN[g.id];
 if (hit('fire') || (w.auto && q.fire)) {
  if (w.melee || g.n >= (w.use || 1) * 0.99) shoot(p);
  else if (hit('fire') && bag[w.a] < 1) {
   S.empty ? S.empty() : S.ui(0.8);
   if (w.a === 'gas') note(p, Cargo.litres() < 1 ? 'No petrol in the cans' : 'Fill it next to the cans in the truck', 3);
   else note(p, 'No ' + words(w.a, 2).slice(2) + ' left');
  }
 }
 if (!w.melee && p.rel <= 0 && bag[w.a] >= 1 && p.cd <= 0 && (g.n < (w.use || 1) * 0.99 || (hit('reload') && g.n < magOf(g) && p.mode === 'foot'))) {
  p.rel = w.rel;
  S.reload ? S.reload(g.id) : S.noise(0.07, 2500, 0.25, 0, 'bandpass');
 }
 if (p.mode !== 'foot' && hit('next') && !w.mnt) nextGun(p);
}
function assist(p, q, d, yaw, turn) {
 if (p.carry || p.src === 'km') return;
 let a0 = T.assist,
  t = null;
 const far = min(WPN[curGun(p).id].rng || 15, 34);
 for (const m of foes()) {
  if ((m.s === 'idle' && m.t !== 'raider') || m.s === 'stalk' || m.s === 'away' || m.s === 'surrender') continue;
  const dx = m.x - p.x,
   dz = m.z - p.z,
   e = hypot(dx, dz);
  if (e > far || e < 0.3) continue;
  const a = wrap(atan2(-dx, -dz) - yaw);
  if (abs(a) < a0 && los(p.x, p.z, m.x, m.z)) {
   a0 = abs(a);
   t = {a, e};
  }
 }
 if (t) {
  q.lx *= 0.55;
  turn(t.a * min(1, T.assistPull * d));
 }
}
function fin(p) {
 for (const k in p.q) p.pr[k] = p.q[k];
}
// ---- meter reading: only what is really there ----
const i0 = p => p.i;
const STR = {runner: 0.8, crawler: 0.66, watcher: 1, brute: 1.15, lantern: 1.5, caller: 0.7, roofer: 0.85, hauler: 1.1, stray: 0.5, digger: 0.75};
export function stepMeter(p, d) {
 let r = 0.03;
 const yaw = p.wyaw,
  fx = -sin(yaw),
  fz = -cos(yaw);
 for (const m of G.M) {
  if (m.s === 'off' || m.s === 'dead') continue;
  const dx = m.x - p.x,
   dz = m.z - p.z,
   e = hypot(dx, dz);
  if (e > 48) continue;
  const c = max(0, (dx * fx + dz * fz) / max(e, 0.5));
  r = max(r, (STR[m.t] * (0.32 + 0.68 * c * c)) / (1 + (e / 11) ** 2));
 }
 for (const h of HOT) {
  const e = hypot(h.x - p.x, h.z - p.z);
  if (e < h.r * 2.2) {
   const k = 1 - smooth(h.r * 0.4, h.r * 2.2, e);
   r = max(r, k * 0.62);
   if (e < h.r && p.mode === 'foot') p.rads = min(100, p.rads + (p.wear.h === 6 ? 0.65 : 1.6) * d);
  }
 }
 p.geig = lerp(p.geig, clamp(r + (rnd() - 0.5) * 0.05, 0, 1), ease(5, d));
 p.clk -= d;
 if (p.clk <= 0) {
  p.clk = -Math.log(rnd() + 0.001) / (1.2 + p.geig * p.geig * 42);
  S.click(p.scan ? 1 : inCab(p) ? (p.seat === 1 ? 0.5 : 0.25) : 0.22);
 }
}
// ---- cameras, bodies, first-person hands ----
const hL = new V.Vector3(),
 hR = new V.Vector3(),
 fw = new V.Vector3(),
 rt = new V.Vector3();
// hands on the steering wheel: it is found once in the truck and followed as it turns
let wheelNode = null;
const aimV = new V.Vector3(),
 h2v = new V.Vector3(),
 qH = new V.Quaternion(),
 qG = new V.Quaternion(),
 qMet = new V.Quaternion().setFromEuler(new V.Euler(-0.42, 0.16, 0)),
 mH = new V.Matrix4(),
 gripQ = (() => {
  const z = new V.Vector3(-0.5, -0.55, 0.66).normalize(),
   y = new V.Vector3(0, 0, -1);
  y.addScaledVector(z, -y.dot(z)).normalize();
  return new V.Quaternion().setFromRotationMatrix(new V.Matrix4().makeBasis(new V.Vector3().crossVectors(y, z), y, z));
 })();
function wheelHands(l, r) {
 if (!wheelNode)
  TR.g.traverse(o => {
   if (
    !wheelNode &&
    o.children.length &&
    abs(o.position.x + 0.5) < 0.06 &&
    abs(o.position.y - 1.44) < 0.08 &&
    abs(o.position.z + 0.6) < 0.1 &&
    o.rotation.x < -0.6
   )
    wheelNode = o;
  });
 const w = wheelNode?.position || h2v.set(-0.5, 1.44, -0.6),
  tilt = wheelNode?.rotation.x ?? -1,
  turn = clamp(wheelNode ? wheelNode.children[0].rotation.z : -TR.steer * 2, -0.85, 0.85);
 for (const [o, th] of [
  [l, -1],
  [r, 1]
 ]) {
  const x = sin(th) * 0.2,
   y = cos(th) * 0.2,
   rx = x * cos(turn) - y * sin(turn),
   ry = x * sin(turn) + y * cos(turn);
  o.set(w.x + rx, w.y + ry * cos(tilt) + 0.012, w.z + ry * sin(tilt) + 0.035);
 }
}
// height of the sight line above the gun's origin, and how far in front of the eye the gun is held
const SIGHT = {
 crossbow: [0.094, -0.34],
 flaregun: [0.098, -0.42],
 lmg: [0.112, -0.36],
 flamer: [0.1, -0.38],
 sawn: [0.088, -0.34],
 shotgun: [0.112, -0.36],
 pistol: [0.096, -0.42],
 revolver: [0.129, -0.42],
 smg: [0.118, -0.34],
 rifle: [0.101, -0.34],
 sniper: [0.115, -0.3],
 mounted: [0.15, -0.4],
 cannon: [0.232, -0.44],
 launcher: [0.26, -0.44]
};
const holds = p => {
 const g = curGun(p),
  w = WPN[g.id];
 return w.melee || p.carry || p.menu || p.scan ? null : w;
};
function aimArgs(p, a, pull) {
 const w = holds(p);
 if (!w) return false;
 aimV.set(0, 0, -20).applyQuaternion(p.cam.quaternion).add(p.cam.position);
 a.aim = aimV;
 a.long = !!w.two || p.gid === 'sawn';
 a.hand2 = w.two ? p.h2?.[p.gid] : null;
 a.rec = p.kick;
 a.reload = p.rel > 0 ? clamp(1 - p.rel / (w.rel || 1), 0, 1) : -1;
 a.pull = pull;
 // the others see the gun lowered until you aim, shoot, reload or something is close
 if ((p.ltk = (p.ltk || 0) - 1) < 0) {
  p.ltk = 12;
  p.foeN = false;
  for (const m of foes())
   if (hypot(m.x - p.x, m.z - p.z) < 15) {
    p.foeN = true;
    break;
   }
 }
 if (p.aim > 0.2 || p.kick > 0.15 || p.q?.fire || p.rel > 0) p.rdy = 90;
 else if (p.rdy > 0) p.rdy--;
 p.lowg = lerp(p.lowg ?? 1, p.rdy > 0 || p.foeN ? 0 : w.two || p.gid === 'sawn' ? 0.92 : 0.8, 0.11);
 a.low = w.melee || w.mnt ? 0 : p.lowg;
 return true;
}
/** how far the muzzle would be inside a wall */
function muzzlePull(p) {
 if (p.mode !== 'foot' || !holds(p)) return 0;
 const L = 0.36 - (p.mz?.[p.gid] ?? -0.5),
  px = p.cam.position.x,
  pz = p.cam.position.z,
  sx = -sin(p.yaw) * cos(p.pitch),
  sz = -cos(p.yaw) * cos(p.pitch),
  ex = px + sx * L,
  ez = pz + sz * L;
 let t = 1;
 near(min(pz, ez) - 1, max(pz, ez) + 1, w => {
  if (!w.tall) return;
  const q = segHit(px, pz, ex, ez, w);
  if (q && q < t) t = q;
 });
 return clamp((1 - t) * L, 0, 0.4);
}
// what the driver sees: their own fists closed round the rim, forearms coming back towards them
const wx = new V.Vector3(),
 wy = new V.Vector3(),
 wz = new V.Vector3(),
 wM = new V.Matrix4();
function driverHands(p, mat, l, r, cx, cy, cz) {
 for (let i = 0; i < 2; i++) {
  const h = p.dh[i],
   t = i ? r : l,
   sd = i ? 1 : -1;
  wy.set(cx - t.x, cy - t.y, cz - t.z);
  wx.set(0, 0.84, 0.54);
  wy.cross(wx).normalize();
  if (wy.y < 0) wy.negate();
  wz.set(cx + sd * 0.34 - t.x, cy - 0.2 - t.y, cz + 0.5 - t.z).normalize();
  wy.addScaledVector(wz, -wy.dot(wz)).normalize();
  wx.crossVectors(wy, wz);
  wM.makeBasis(wx, wy, wz);
  wM.setPosition(t.x - wy.x * 0.045, t.y - wy.y * 0.045, t.z - wy.z * 0.045);
  h.matrix.multiplyMatrices(mat, wM);
  h.matrixWorldNeedsUpdate = true;
  h.visible = true;
 }
}
// what your own hands and feet do while climbing, sliding, kicking and carrying (seen by you and by the others)
const aH = new V.Vector3(),
 aF = new V.Vector3(),
 aE = new V.Vector3(),
 aK = new V.Vector3(),
 aT = new V.Vector3(),
 aU = new V.Vector3(0, 1, 0);
// a can by its handle, a wheel by its rim, an engine by its lifting rings: one real thing in the world, seen by everyone
const hQ = new V.Quaternion(),
 hQ2 = new V.Quaternion(),
 UPV = new V.Vector3(0, 1, 0);
function holdPose(p, c, at) {
 const wh = !!c.p,
  k = wh ? 'wheel' : c.k === 'can' ? 'can' : c.k === 'battery' ? 'bat' : c.k === 'lamp' ? 'lamp' : c.k === 'door' ? 'd' + TR.rig + c.sd : 'e' + c.e,
  H = (p.hm ??= {});
 p.hk = k;
 let g = H[k];
 if (!g) {
  g = H[k] = wh
   ? new V.Group()
   : k === 'can'
     ? canMesh()
     : k === 'bat'
       ? battMesh()
       : k === 'lamp'
         ? lampMesh({held: 1})
         : c.k === 'door'
           ? TR.doorMesh(c.sd)
           : engineMesh(c.e);
  if (wh) g.add(new V.Mesh(c.g.children[0].geometry, c.g.children[0].material));
  g.traverse(o => {
   o.castShadow = true;
   o.layers.set(0);
  });
  scene.add(g);
 }
 if (wh && g.children[0].geometry !== c.g.children[0].geometry) g.children[0].geometry = c.g.children[0].geometry;
 if (c.g) c.g.visible = false;
 const can = k === 'can',
  f0 = can ? 0.6 : wh ? 0.74 : 0.7,
  pc = clamp(p.pitch, -0.6, 0.7),
  bob = sin(p.bob * 2) * 0.012 * (G.calm ? 0 : 1);
 let f = f0;
 near(p.z - 2, p.z + 2, q => {
  if (!q.tall) return;
  const t = segHit(p.x, p.z, p.x + fw.x * (f0 + 0.4), p.z + fw.z * (f0 + 0.4), q);
  if (t) f = min(f, max(0.3, t * (f0 + 0.4) - 0.35));
 });
 f *= cos(pc * 0.6);
 if (can) {
  at(hR, f, 0.27, -0.27 + pc * 0.4 + bob);
  const sw = sin(p.bob) * 0.07 + (p.vx || 0) * 0.0;
  hQ.setFromAxisAngle(UPV, p.yaw);
  hQ2.setFromAxisAngle(aH.set(1, 0, 0), sw - 0.06);
  g.quaternion.copy(hQ).multiply(hQ2);
  aH.set(0, -0.285, -0.02).applyQuaternion(g.quaternion);
  g.position.copy(hR).add(aH);
  at(aE, 0.16, 0.5, -0.2);
  handAt(p, 1, hR, aE, aT.copy(fw));
  hL.copy(p.body.p[5]);
  return;
 }
 if (wh) {
  const R = 0.5;
  at(g.position, f, 0, -0.78 + pc * 0.42 + bob);
  hQ.setFromAxisAngle(UPV, p.yaw + PI / 2);
  hQ2.setFromAxisAngle(aH.set(0, 0, 1), -0.22);
  g.quaternion.copy(hQ).multiply(hQ2);
  for (let i = 0; i < 2; i++) {
   const s = i ? 1 : -1,
    h = i ? hR : hL;
   h.copy(g.position)
    .addScaledVector(rt, s * R * 0.6)
    .addScaledVector(aU, R * 0.92)
    .addScaledVector(fw, -0.1);
   at(aE, 0, s * 0.5, -0.6);
   aT
    .copy(rt)
    .multiplyScalar(-s * 0.5)
    .addScaledVector(fw, 0.8);
   handAt(p, i, h, aE, aT);
  }
  return;
 }
 if (c.k === 'door') {
  at(g.position, f * 0.92, 0.0, -0.86 + pc * 0.42 + bob);
  hQ.setFromAxisAngle(UPV, p.yaw + (PI / 2) * (c.sd ? -1 : 1));
  hQ2.setFromAxisAngle(aH.set(0, 0, 1), (c.sd ? 1 : -1) * 0.16);
  g.quaternion.copy(hQ).multiply(hQ2);
  const s2 = g.size;
  for (let i = 0; i < 2; i++) {
   const s = i ? 1 : -1,
    h = i ? hR : hL;
   h.copy(g.position)
    .addScaledVector(rt, s * 0.27)
    .addScaledVector(aU, s2.y * 0.5 - 0.05)
    .addScaledVector(fw, -0.03);
   at(aE, -0.05, s * 0.46, -0.6);
   handAt(p, i, h, aE, aT.copy(rt).multiplyScalar(-s));
  }
  return;
 }
 if (k === 'lamp') {
  at(g.position, f * 0.88, 0, -0.44 + pc * 0.42 + bob);
  hQ.setFromAxisAngle(UPV, p.yaw);
  hQ2.setFromAxisAngle(aH.set(1, 0, 0), 0.62);
  g.quaternion.copy(hQ).multiply(hQ2);
  for (let i = 0; i < 2; i++) {
   const s = i ? 1 : -1,
    h = i ? hR : hL;
   h.copy(g.position)
    .addScaledVector(rt, s * 0.185)
    .addScaledVector(aU, -0.03)
    .addScaledVector(fw, -0.03);
   at(aE, -0.02, s * 0.44, -0.55);
   handAt(p, i, h, aE, aT.copy(rt).multiplyScalar(-s));
  }
  return;
 }
 if (k === 'bat') {
  at(g.position, f * 0.9, 0, -0.52 + pc * 0.42 + bob);
  g.quaternion.setFromAxisAngle(UPV, p.yaw + PI / 2);
  for (let i = 0; i < 2; i++) {
   const s = i ? 1 : -1,
    h = i ? hR : hL;
   h.copy(g.position)
    .addScaledVector(rt, s * 0.062)
    .addScaledVector(aU, 0.235);
   at(aE, -0.02, s * 0.44, -0.55);
   handAt(p, i, h, aE, aT.copy(rt).multiplyScalar(-s));
  }
  return;
 }
 at(g.position, f, 0, -0.66 + pc * 0.42 + bob);
 g.quaternion.setFromAxisAngle(UPV, p.yaw + PI / 2);
 const L = (c.e === 'van' ? 0.42 : c.e === 'diesel' ? 0.66 : 0.54) * 0.38;
 for (let i = 0; i < 2; i++) {
  const s = i ? 1 : -1,
   h = i ? hR : hL;
  h.copy(g.position)
   .addScaledVector(rt, s * L)
   .addScaledVector(aU, 0.335);
  at(aE, -0.02, s * 0.42, -0.5);
  handAt(
   p,
   i,
   h,
   aE,
   aT
    .copy(rt)
    .multiplyScalar(-s * 0.4)
    .addScaledVector(fw, 0.9)
  );
 }
}
function hookPose(p, at) {
 at(hR, 0.52, 0.2, -0.27 + clamp(p.pitch, -0.6, 0.7) * 0.42 + sin(p.bob * 2) * 0.012);
 at(aE, 0.0, 0.42, -0.62);
 handAt(p, 1, hR, aE, aT.copy(aU).addScaledVector(fw, 0.4));
 hL.copy(p.body.p[5]);
}
function actPose(p, c, gy, d) {
 const mv = p.mv,
  ob = p.carry?.ob;
 let hid = 0,
  lh = false;
 const run = p.gnd && !p.sl && p.fast > 4.4 && p.shove <= 0 && p.cd <= -0.25 && p.kick < 0.05;
 p.lowr = lerp(p.lowr || 0, run ? 0.36 : 0, ease(run ? 5 : 12, d));
 // a point from the eye: forward, right, up
 const at = (o, f, r, u) => o.copy(c.position).addScaledVector(fw, f).addScaledVector(rt, r).addScaledVector(aU, u);
 if (mv) {
  mvE.copy(mv.e);
  if (mv.o) mv.o.toWorld(mvE, mvE);
  const u = mv.t,
   sx = -mv.dz,
   sz = mv.dx;
  if (mv.k === 'climb') {
   hid = u < 0.84 ? 1 : 0;
   for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1,
     h = i ? hR : hL,
     late = smooth(0.6, 0.84, u);
    h.set(
     mvE.x + mv.dx * (0.05 + late * 0.02) + sx * s * (0.23 + late * 0.06),
     mvE.y + 0.035 - late * 0.05,
     mvE.z + mv.dz * (0.05 + late * 0.02) + sz * s * (0.23 + late * 0.06)
    );
    if (u < 0.12) h.lerp(at(aH, 0.45, s * 0.25, -0.1), 1 - u / 0.12);
    if (u < 0.84) {
     aE.set(p.x - mv.dx * 0.18 + sx * s * 0.42, max(gy + 0.7, mvE.y - 0.62 + late * 0.75), p.z - mv.dz * 0.18 + sz * s * 0.42);
     aT.set(sx * s, 0.12, sz * s).multiplyScalar(-s);
     handAt(p, i, h, aE, aT);
    }
   }
   // the knee that comes up over the edge
   if (u > 0.42 && u < 0.93) {
    const k = sin(((u - 0.42) / 0.51) * PI);
    at(aH, -0.05, 0.13, -0.74);
    aF.set(mvE.x + mv.dx * (0.22 * k) + sx * 0.16, mvE.y + 0.1 + (1 - k) * -0.35, mvE.z + mv.dz * (0.22 * k) + sz * 0.16);
    aK.copy(fw).addScaledVector(aU, 1.1);
    legAt(p, 1, aH, aF, aK, fw);
   }
  } else {
   lh = true;
   const k = sin(u * PI);
   hL.set(mvE.x + mv.dx * 0.08 - sx * 0.3, mvE.y + 0.05, mvE.z + mv.dz * 0.08 - sz * 0.3);
   if (u < 0.78) {
    aE.copy(c.position).addScaledVector(rt, -0.38).addScaledVector(aU, -0.2).addScaledVector(fw, -0.12);
    aT.set(sx, 0.1, sz);
    handAt(p, 0, hL, aE, aT);
   }
   // both legs swing over to the right
   for (let i = 0; i < 2; i++) {
    at(aH, -0.02, 0.1 + i * 0.14, -0.72);
    at(aF, 0.32 + 0.42 * k + i * 0.09, 0.34 + i * 0.17, -0.86 + 0.36 * k - i * 0.05);
    aK.copy(fw).addScaledVector(aU, 0.9);
    aT.copy(fw).addScaledVector(aU, 0.35);
    if (k > 0.3) legAt(p, i, aH, aF, aK, aT);
   }
  }
 } else if (p.sl) {
  const w = sin(p.sl.t * 19) * 0.012 * (G.calm ? 0 : 1);
  at(aH, -0.14, -0.03, -0.66);
  at(aF, 0.88, -0.05, -0.56 + w);
  aF.y = max(aF.y, p.y + 0.13);
  aK.copy(aU).addScaledVector(rt, -0.25);
  aT.copy(fw).multiplyScalar(0.45).addScaledVector(aU, 0.9);
  legAt(p, 0, aH, aF, aK, aT);
  at(aH, -0.14, 0.17, -0.66);
  at(aF, 0.6, 0.19, -0.58 - w);
  aF.y = max(aF.y, p.y + 0.12);
  aK.copy(aU).addScaledVector(rt, 0.3);
  aT.copy(fw).addScaledVector(aU, 0.45).addScaledVector(rt, 0.15);
  legAt(p, 1, aH, aF, aK, aT);
 } else if (p.kc > 0) {
  const u = 1 - p.kc / 0.42,
   k = u < 0.32 ? smooth(0, 0.32, u) : 1 - smooth(0.42, 1, u),
   tl = clamp(p.pitch, -0.7, 0.5) * 0.7;
  at(aH, 0.02, 0.13, -0.72);
  at(aF, 0.2 + (clamp(p.kr ?? 1, 0.5, 1) - 0.34) * k, 0.13 - 0.09 * k, -1.02 + (0.82 + tl) * k);
  aK.copy(aU).addScaledVector(fw, 0.7);
  aT.copy(aU).addScaledVector(fw, 1.1 - k * 0.6);
  if (k > 0.12) legAt(p, 1, aH, aF, aK, aT);
 }
 if (ob) {
  hid = 1;
  const K = ob.K,
   w = K.r || K.s[0] > 0.6 ? K.r || 0.3 : K.s[0],
   small = w < 0.13,
   f0 = 0.5 + (small ? 0 : max(K.r || K.s[2], 0.1) * 0.8);
  let f = f0;
  near(p.z - 2, p.z + 2, q => {
   if (!q.tall) return;
   const t = segHit(p.x, p.z, p.x + fw.x * (f0 + 0.4), p.z + fw.z * (f0 + 0.4), q);
   if (t) f = min(f, max(0.28, t * (f0 + 0.4) - 0.35));
  });
  const pc = clamp(p.pitch, -0.6, 0.7);
  at(aH, f * cos(pc * 0.6), small ? 0.2 : 0, -0.37 + (small ? 0.09 : 0) + pc * 0.42 - (K.r === 0.36 ? 0.05 : 0) + sin(p.bob * 2) * 0.012 * (G.calm ? 0 : 1));
  carryLoose(ob, aH.x, aH.y, aH.z, p.yaw);
  for (let i = 0; i < 2; i++) {
   const s = i ? 1 : -1,
    h = i ? hR : hL;
   if (small && !i) {
    hL.copy(p.body.p[5]);
    continue;
   }
   h.copy(aH)
    .addScaledVector(rt, small ? 0.0 : s * (w + 0.015))
    .addScaledVector(aU, small ? -0.02 : K.r ? 0.02 : K.s[1] * 0.45)
    .addScaledVector(fw, small ? -0.02 : -0.09);
   at(aE, -0.05, s * 0.36, -0.62);
   aT.copy(aU).addScaledVector(fw, small ? 0.1 : 0.5);
   handAt(p, i, h, aE, aT);
  }
 } else if (p.carry) {
  hid = 1;
  if (p.carry.hook) hookPose(p, at);
  else holdPose(p, p.carry, at);
 }
 p.lhid = lh;
 p.hid = hid ? min(1, (p.hid || 0) + d * 14) : max(0, (p.hid || 0) - d * 7);
}
/** the body the others see: a kicking leg, legs stretched out in a slide */
function bodyLegs(p, b) {
 const B = b.p,
  leg = (i, kx, ky, ax_, ay) => {
   const h = B[9 + i * 3],
    k = B[10 + i * 3],
    a = B[11 + i * 3],
    t = B[15 + i],
    T1 = h.distanceTo(k),
    T2 = k.distanceTo(a),
    T3 = a.distanceTo(t);
   const mk = (o, from, f, u, l) => {
    v1.set(0, 0, 0).addScaledVector(fw, f).addScaledVector(aU, u).normalize().multiplyScalar(l);
    o.copy(from).add(v1);
   };
   mk(k, h, kx, ky, T1);
   mk(a, k, ax_, ay, T2);
   mk(t, a, p.sl ? 0.5 : 0.3, 0.9, T3);
  };
 if (p.sl) {
  leg(0, 1, -0.08, 1, -0.14);
  leg(1, 0.8, 0.55, 0.6, -0.95);
 } else {
  const u = 1 - p.kc / 0.42,
   k = u < 0.32 ? smooth(0, 0.32, u) : 1 - smooth(0.42, 1, u);
  if (k > 0.05) leg(1, lerp(0.1, 1, k), lerp(-1, 0.12, k), lerp(-0.2, 1, k), lerp(-1, 0.05, k));
 }
 b.flush();
}
// sitting down you see your own legs, and upper arms that join the sleeves to the shoulders
const lK0 = new V.Vector3();
function sitBody(p, arms, back = 0) {
 const B = p.body.p;
 for (let i = 0; i < 2; i++) {
  const h = B[9 + i * 3],
   k = B[10 + i * 3],
   f = B[11 + i * 3];
  if (!h || !f) return;
  aK.copy(k).multiplyScalar(2).sub(h).sub(f);
  aT.copy(f).sub(k);
  aT.y = 0;
  if (back) {
   aT.set(-sin(p.yaw), 0, -cos(p.yaw));
   lK0.copy(h).addScaledVector(aT, -back);
   aE.copy(f).addScaledVector(aT, -back);
  } else {
   aT.set(-sin(p.yaw - p.look), 0, -cos(p.yaw - p.look));
   lK0.copy(h);
   aE.copy(f);
  }
  legAt(p, i, lK0, aE, aK, aT);
  if (arms && p.dh[i].visible) {
   const e = aH.set((i ? 1 : -1) * 0.05, -0.115, 0.44).applyMatrix4(p.dh[i].matrix),
    m = p.ua[i],
    S = B[3 + i * 3];
   wz.subVectors(S, e);
   const L = wz.length();
   wz.normalize();
   wx.set(1, 0, 0).addScaledVector(wz, -wz.x).normalize();
   wy.crossVectors(wz, wx);
   m.matrix.makeBasis(wx, wy, wz);
   wz.multiplyScalar(clamp(L / 0.27, 0.5, 1.5));
   m.matrix.elements[8] = wz.x;
   m.matrix.elements[9] = wz.y;
   m.matrix.elements[10] = wz.z;
   m.matrix.setPosition(e.x, e.y, e.z);
   m.matrixWorldNeedsUpdate = true;
   m.visible = true;
  }
 }
}
// where a thing in the hands would fly, shown as a row of dots while the aim button is held
const ARC = 14,
 arcs = [];
function drawArc(p) {
 let m = arcs[p.i];
 const c = p.carry,
  on = p.on && p.mode === 'foot' && p.q?.aim && c && (c.ob || c.k === 'can') && !p.mv;
 if (!on) {
  if (m) m.visible = false;
  return;
 }
 if (!m) {
  m = arcs[p.i] = new V.InstancedMesh(
   new V.SphereGeometry(1, 8, 6),
   new V.MeshBasicMaterial({color: '#e9e2d3', transparent: true, opacity: 0.75, fog: false, toneMapped: false}),
   ARC
  );
  m.frustumCulled = false;
  m.layers.set(1 + i0(p));
  m.castShadow = false;
  scene.add(m);
 }
 const f = p.cam.getWorldDirection(v2),
  ob = c.ob,
  u = ob ? throwV(ob) : 8.4 - (c.L || 0) * 0.16,
  g = ob ? 14 : 12;
 let x, y, z;
 if (ob) {
  x = ob.p.x;
  y = ob.p.y;
  z = ob.p.z;
 } else {
  x = p.x - sin(p.yaw) * 0.7;
  y = (p.y ?? 0) + 1.25;
  z = p.z - cos(p.yaw) * 0.7;
 }
 let vx = f.x * u + (p.vx || 0) * 0.7,
  vy = f.y * u + (ob ? (ob.K.m > 12 ? 1.2 : 1.7) : 1.9),
  vz = f.z * u + (p.vz || 0) * 0.7,
  down = false;
 const M4 = wM;
 for (let i = 0; i < ARC; i++) {
  for (let k = 0; k < 5 && !down; k++) {
   const h = 0.02;
   vy -= g * h;
   x += vx * h;
   y += vy * h;
   z += vz * h;
   if (y < ground(x, z) + 0.04) {
    y = ground(x, z) + 0.04;
    down = true;
   }
  }
  const s = down ? (i && m.dn === undefined ? 0.13 : 0) : 0.014 + 0.005 * i;
  if (down && m.dn === undefined) m.dn = i;
  M4.makeScale(s, down ? s * 0.15 : s, s);
  M4.setPosition(x, y, z);
  m.setMatrixAt(i, M4);
 }
 m.dn = undefined;
 m.instanceMatrix.needsUpdate = true;
 m.visible = true;
}
export function posePlayer(p, n, d) {
 drawArc(p);
 p.dh[0].visible = p.dh[1].visible = p.ua[0].visible = p.ua[1].visible = false;
 for (const l of p.lg) for (const g of l) g.visible = false;
 const b = p.body;
 if (!p.on) {
  b.show(false);
  p.wgun.visible = p.wmet.visible = false;
  return;
 }
 const c = p.cam,
  j = G.calm ? 0 : (G.shake * 0.022 * (G.opt?.shake ?? 100)) / 100 + (p.gr ? 0.012 : 0),
  bb = G.calm ? 0 : 1,
  k = p.kick * p.kick;
 if (p.mode === 'foot' && p.rd) {
  p.rd.o.toWorld(p.rd.l, v1);
  p.x = v1.x;
  p.y = v1.y;
  p.z = v1.z;
 }
 const gy = p.mode === 'foot' || (p.mode === 'grab' && p.seat < 0) ? (p.y ?? floorY(p.x, p.z)) : ground(p.x, p.z);
 let foot = p.mode === 'foot' || (p.mode === 'grab' && p.seat < 0);
 const v = foot ? hypot(p.vx, p.vz) : 0;
 b.show(p.mode !== 'dead');
 if (b.pack) b.pack.visible = !((p.mode === 'seat' && p.seat < 2) || p.mode === 'car' || (p.mode === 'grab' && p.seat >= 0 && p.seat < 2));
 p.pull = lerp(p.pull || 0, muzzlePull(p), ease(14, d));
 if (p.mode === 'rag' || p.mode === 'drag' || p.mode === 'down') {
  if (p.dr?.m.b) {
   const h = p.dr.m.b.p[8];
   b.pin(11, h);
  }
  b.ragStep(d, TR.pushPoint);
  const B = b.p;
  v1.subVectors(B[2], B[0]).normalize();
  rt.subVectors(B[6], B[3]).normalize();
  fw.crossVectors(v1, rt).normalize();
  // flat on your face you still look along the ground, not into it
  {
   const lo = p.mode === 'rag' ? smooth(1.05, 0.45, B[2].y - ground(B[2].x, B[2].z)) : 0;
   if (lo > 0 && fw.y < -0.2) {
    v3.copy(fw).setY(0).add(v2.copy(v1).setY(0));
    if (v3.lengthSq() > 0.01) {
     v3.normalize().setY(-0.2);
     fw.lerp(v3, lo).normalize();
     v1.lerp(UPV, lo);
     rt.crossVectors(fw, v1).normalize();
     v1.crossVectors(rt, fw).normalize();
    }
   }
  }
  m1.makeBasis(rt.crossVectors(v1, v2.copy(fw).negate()), v1, v2);
  q1.setFromRotationMatrix(m1);
  c.position.lerp(v3.copy(B[2]).addScaledVector(fw, 0.12), 0.6);
  const g = ground(c.position.x, c.position.z) + 0.16;
  if (c.position.y < g) c.position.y = g;
  if (p.mode === 'down') {
   v3.copy(B[2]);
   v3.y = max(v3.y + 0.3, g + 0.3);
   c.position.lerp(v3, ease(8, d));
   q1.setFromEuler(e1.set(p.pitch * 0.7 + 0.05, p.yaw, 0.24));
  }
  c.quaternion.slerp(q1, ease(9, d));
 } else if (p.mode === 'seat' || (p.mode === 'grab' && p.seat >= 0)) {
  const s = p.seat;
  eyeW(s, c.position);
  const g = p.gr;
  let look = p.look,
   lp = p.lookP;
  if (g?.m.b) {
   const h = g.m.b.p[2];
   TR.toLocal(v1.copy(h), v1);
   v1.sub(v2.set(...SEATS[s].eye));
   look = atan2(-v1.x, -v1.z);
   lp = atan2(v1.y, hypot(v1.x, v1.z));
   p.look = lerp(p.look, look, ease(14, d));
   p.lookP = lerp(p.lookP, lp, ease(14, d));
   look = p.look;
   lp = p.lookP;
  }
  p.bend = (p.bend || 0) + ((s === 0 && !G.calm && TR.spd > 2 ? -clamp(TR.steer || 0, -1, 1) * 0.17 * smooth(2, 9, TR.spd) : 0) - (p.bend || 0)) * ease(3.2, d);
  look += p.bend;
  q1.copy(TR.q);
  c.quaternion
   .copy(q1)
   .multiply(
    q2.setFromEuler(e1.set(lp - (s ? 0 : 0.13) + k * T.kick * (s > 1 ? 1 : 0.3) + (rnd() - 0.5) * j, look + (rnd() - 0.5) * j, g ? sin(n * 0.03) * 0.05 : 0))
   );
  p.yaw = wrap(TR.yaw + look);
  const A = TR.acc,
   sk = p.sk || (p.sk = {x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0}),
   dd = min(d, 0.033);
  for (const k of ['x', 'y', 'z']) {
   const f = clamp(-(A[k] || 0), -26, 26) * (s > 1 ? 1.15 : 0.9);
   sk['v' + k] += (f - sk[k] * 190 - sk['v' + k] * 15) * dd;
   sk[k] = clamp(sk[k] + sk['v' + k] * dd, -0.16, 0.16);
  }
  if (TR.nod && s === 0) {
   for (const q of P) if (q.on && q.sk && q.mode === 'seat') q.sk.vz += TR.nod * 0.55;
   TR.nod = 0;
  }
  if (!G.calm) {
   v1.set(sk.x * 0.6, sk.y * 0.5, sk.z * 0.6).applyQuaternion(TR.q);
   c.position.add(v1);
   c.rotateZ(-sk.x * 0.35);
   c.rotateX(sk.z * 0.3);
  }
  c.rotateX((G.calm ? 0.3 : 1) * (G.jx || 0));
  if (abs(sk.vx) + abs(sk.vz) > 1.6 && (p.fl || 0) < 0) {
   p.fl = 0.35;
   b.flinch(-sk.x * 3, -sk.z * 3, 0.9);
  }
  p.fl = (p.fl || 0) - d;
  const S1 = SEATS[s];
  if (S1.stand) {
   const a = {
    x: S1.x,
    y: S1.y - 0.96,
    z: S1.z,
    yaw: look,
    ph: 0,
    spd: 0,
    crouch: 0.16 + clamp(-sk.y * 1.5, 0, 0.25),
    lean: clamp(sk.z * 2, -0.3, 0.3),
    headRoll: clamp(-sk.x * 2, -0.4, 0.4),
    headPitch: lp,
    mat: TR.g.matrixWorld
   };
   if (!aimArgs(p, a, 0)) {
    a.reach = 0.6;
   }
   b.anim(a);
  } else {
   const a = {
    x: S1.x,
    y: S1.y,
    z: S1.z,
    yaw: 0,
    sit: true,
    lean: clamp(sk.z * 2.2, -0.35, 0.35),
    headRoll: clamp(-sk.x * 2.5, -0.45, 0.45),
    headYaw: look * 0.8,
    headPitch: lp + clamp(-sk.z * 1.5, -0.3, 0.3),
    mat: TR.g.matrixWorld
   };
   if (s === 0) {
    wheelHands(hL, hR);
    a.handL = hL;
    a.handR = hR;
    a.z -= 0.17;
    a.lean += 0.2;
    a.pedal = true;
    if (!g) driverHands(p, TR.g.matrixWorld, hL, hR, -0.5, 1.44, -0.6);
   } else a.knees = true;
   b.anim(a);
   if (!g) sitBody(p, s === 0);
  }
 } else if (p.mode === 'move') {
  const u = smooth(0, 1, p.mt);
  if (p.dir >= 0) {
   eyeW(p.seat, v1);
   q1.copy(TR.q);
  } else {
   v1.set(p.x, gy + 1.64, p.z);
   q1.setFromEuler(e1.set(0, p.yaw, 0));
  }
  c.position.lerpVectors(p.m0, v1, u);
  c.position.y += sin(u * PI) * (p.dir ? -0.1 : 0.22);
  c.quaternion
   .copy(p.mq)
   .slerp(q1, u)
   .multiply(q2.setFromEuler(e1.set(-sin(u * PI) * 0.28, 0, sin(u * PI) * 0.16 * (p.seat % 2 ? -1 : 1))));
  b.anim({
   x: c.position.x,
   y: c.position.y - b.eye * (1 - 0.28 * sin(u * PI)) - 0.02,
   z: c.position.z,
   yaw: atan2(-(v1.x - p.m0.x), -(v1.z - p.m0.z)),
   ph: u * 6,
   spd: 1.2,
   crouch: 0.35 * sin(u * PI),
   lean: 0.45 * sin(u * PI),
   reach: 0.7,
   mat: ID4
  });
 } else if (p.mode === 'car') {
  const C = p.car,
   s = C.seats[p.cs];
  c.position.set(...s.eye);
  if (!p.cs) c.position.z += 0.07;
  C.toWorld(c.position, c.position);
  c.quaternion
   .setFromRotationMatrix(C.mat)
   .multiply(
    q2.setFromEuler(
     e1.set(p.lookP - (p.cs ? 0 : 0.15) + (G.calm ? 0.3 : 1) * (G.jx || 0) + k * T.kick * 0.6 + (rnd() - 0.5) * j, p.look + (rnd() - 0.5) * j, 0)
    )
   );
  p.yaw = wrap(C.yaw + p.look);
  /* standing up, the feet follow when the head turns far */ if (s.stand) {
   const w = wrap(p.look - (p.bY || 0));
   if (abs(w) > 0.5) p.bY = wrap((p.bY || 0) + (w - Math.sign(w) * 0.5) * ease(6, d));
  } else p.bY = 0;
  const a = {
   x: s.x,
   y: s.stand ? s.y - 0.96 : s.y,
   z: s.z,
   yaw: p.bY,
   sit: !s.stand,
   feet: s.ft === undefined ? (s.ft = feetOf(C.type, s)) : s.ft,
   headYaw: wrap(p.look - p.bY) * 0.8,
   headPitch: p.lookP,
   mat: C.mat
  };
  if (!p.cs) {
   const w = C.sw.position,
    tl = C.sw.rotation.x,
    tn = clamp(C.swm.rotation.z, -0.8, 0.8);
   for (const [o, th] of [
    [hL, -1.05],
    [hR, 1.05]
   ]) {
    const x = sin(th) * 0.185,
     y = cos(th) * 0.185,
     rx = x * cos(tn) - y * sin(tn),
     ry = x * sin(tn) + y * cos(tn);
    o.set(w.x + rx, w.y + ry * cos(tl) + 0.012, w.z + ry * sin(tl) + 0.035);
   }
   a.handL = hL;
   a.handR = hR;
   driverHands(p, C.mat, hL, hR, w.x, w.y, w.z);
  } else if (!aimArgs(p, a, 0)) a.knees = true;
  b.anim(a);
  if (!s.stand) sitBody(p, !p.cs);
 } else if (p.mode === 'dead') {
  TR.toWorld(c.position.set(0, 3.5, 2.2), c.position);
  c.quaternion.copy(TR.q).multiply(q2.setFromEuler(e1.set(-0.16, sin(n * 0.0002) * 0.5, 0)));
 } else {
  const g = p.gr;
  if (g?.m.b) {
   if (g.k === 'wiggle') {
    v1.copy(g.m.b.p[2]);
    c.position.set(p.x, lerp(c.position.y, gy + 0.5, ease(9, d)), p.z);
   } else {
    v1.copy(g.m.b.p[2]);
    c.position.set(p.x, gy + 1.62, p.z);
   }
   const a = atan2(-(v1.x - c.position.x), -(v1.z - c.position.z)),
    pt = atan2(v1.y - c.position.y, hypot(v1.x - c.position.x, v1.z - c.position.z));
   p.yaw += wrap(a - p.yaw) * ease(16, d);
   p.pitch = lerp(p.pitch, pt, ease(16, d));
   c.quaternion.setFromEuler(e1.set(p.pitch + k * 0.1 + (rnd() - 0.5) * j, p.yaw + (rnd() - 0.5) * j, sin(n * 0.021) * 0.07 * bb));
  } else {
   const up = p.up > 0 ? p.up / 0.7 : 0,
    cm = G.calm ? 0.35 : 1,
    mv = p.mv,
    mu = mv ? sin(PI * mv.t) : 0,
    sl = p.sl ? 1 : 0,
    bo = p.gnd ? bb * (p.cr ? 0.6 : 1) : 0;
   p.slk = lerp(p.slk || 0, sl, ease(10, d));
   p.rol = lerp(p.rol || 0, (mv ? mu * (mv.k === 'vault' ? -0.13 : 0.05) : 0) + p.slk * 0.07 - (p.q?.mx || 0) * clamp(v / 7, 0, 1) * 0.018, ease(12, d));
   const run = clamp((v - 3) / 4, 0, 1);
   c.position.set(
    p.x + cos(p.yaw) * sin(p.bob) * (0.02 + 0.018 * run) * bo,
    gy +
     (p.co || 0) +
     (p.eh || 1.64) +
     (p.dp || 0) -
     up * up * 1.1 +
     abs(cos(p.bob)) * (0.032 + 0.022 * run) * bo * clamp(v / 3, 0, 1) -
     (mv ? mu * (mv.k === 'vault' ? 0.42 : 0.22) : 0),
    p.z - sin(p.yaw) * sin(p.bob) * (0.02 + 0.018 * run) * bo
   );
   c.quaternion.setFromEuler(
    e1.set(
     p.pitch +
      k * T.kick -
      up * 0.5 +
      (rnd() - 0.5) * j +
      ((p.dp || 0) * 1.1 - (mv ? mu * 0.16 : 0) - p.slk * 0.1 + (p.kc > 0 ? 0.05 * sin((PI * p.kc) / 0.42) : 0)) * cm,
     p.yaw + (rnd() - 0.5) * j,
     sin(p.bob) * (0.004 + 0.009 * run) * bo + up * 0.3 + p.rol * cm
    )
   );
  }
  fw.set(-sin(p.yaw), 0, -cos(p.yaw));
  rt.set(cos(p.yaw), 0, -sin(p.yaw));
  const y = gy + 1.28 + p.pitch * 0.4;
  hR.set(p.x, y, p.z).addScaledVector(fw, 0.48).addScaledVector(rt, 0.14);
  hL
   .set(p.x, y - 0.04, p.z)
   .addScaledVector(fw, 0.42)
   .addScaledVector(rt, -0.2);
  if (p.carry && !p.carry.hook && !p.carry.ob)
   hR
    .set(p.x, gy + 0.72, p.z)
    .addScaledVector(rt, 0.3)
    .addScaledVector(fw, 0.1);
  if (!p.gr) actPose(p, c, gy, d);
  const mv = p.mv,
   a = {
    x: p.x,
    y: gy + (p.sl ? 0.3 : 0),
    z: p.z,
    yaw: p.yaw,
    ph: p.gait || 0,
    spd: mv || (!p.gnd && foot && !p.gr) ? 0 : v,
    headPitch: p.pitch,
    crouch: p.gr?.k === 'wiggle' ? 0.8 : clamp((1.64 - (p.eh || 1.64) - (p.dp || 0)) / 0.62, 0, 1),
    fly: !p.gr && (!!mv || !p.gnd),
    lean: mv ? 0.35 * sin(PI * mv.t) : 0
   };
  if (p.sl && !p.gr) {
   a.sit = true;
   a.lean = -0.32;
   a.crouch = 0;
  }
  if (p.gr || p.up > 0 || (mv && mv.k === 'climb') || (p.carry && !p.carry.hook) || !aimArgs(p, a, p.pull)) {
   a.handL = hL;
   if (!p.scan || p.gr || p.carry || mv) a.handR = hR;
  }
  const wr = p.menu?.k === 'wear';
  if (wr) {
   p.wa ??= wearA(p);
   a.yaw = p.wa;
   a.headPitch = 0;
   a.spd = 0;
   delete a.handL;
   delete a.handR;
   delete a.gun;
   c.position.set(p.x - sin(p.wa) * p.wm, gy + 1.32, p.z - cos(p.wa) * p.wm);
   c.quaternion.setFromEuler(e1.set(-0.14, p.wa + PI - 0.3, 0));
   c.layers.enable(5 + i0(p));
   c.layers.disable(1 + i0(p));
  } else if (p.wa != null) {
   p.wa = null;
   c.layers.disable(5 + i0(p));
   c.layers.enable(1 + i0(p));
  }
  b.anim(a);
  if (wr);
  else if (p.kc > 0 || p.sl) bodyLegs(p, b);
  else if (p.gnd && !p.gr && !p.mv && p.pitch < -0.45 && (p.eh || 1.64) > 1.3) sitBody(p, false, 0.16);
 }
 if (p.carry?.ob);
 else if (p.carry?.hook) W.end.copy(hR);
 else if (p.carry?.p) p.carry.p.copy(b.p[8]);
 c.updateMatrixWorld(true);
 p.cam.getWorldDirection(fw);
 p.wyaw = atan2(-fw.x, -fw.z);
 p.head.copy(c.position);
 const free = p.mode === 'foot' || (p.mode === 'seat' && p.seat > 1) || (p.mode === 'car' && p.cs > 0),
  armed = free && !p.carry && !p.menu && !p.scan;
 p.sv = clamp((p.sv || 0) + (p.scan ? d : -d) / 0.32, 0, 1);
 const sg = p.sv < 0.5,
  sq = sg ? p.sv * 2 : (1 - p.sv) * 2;
 p.wmet.visible = free && !p.carry && !sg && p.mode !== 'dead';
 if (p.wmet.visible) {
  p.wmet.position.copy(b.p[5]);
  p.wmet.rotation.set(-0.35, p.yaw, 0);
  p.wmet.position.y += 0.09;
 }
 p.wgun.visible = armed;
 const gid = curGun(p).id;
 if (p.gid !== gid) {
  p.gid = gid;
  for (const k in p.wg) p.wg[k].visible = k === gid;
  for (const k in p.vg) p.vg[k].visible = k === gid;
  if (!p.wg[gid]) {
   const a = (p.wg[gid] = gunCopy(gid, 1)),
    e = (p.vg[gid] = gunCopy(gid));
   setL(a, 5 + i0(p));
   setL(e, 1 + i0(p));
   e.traverse(o => {
    o.castShadow = false;
    o.receiveShadow = false;
   });
   p.wgun.add(a);
   p.gun.add(e);
  }
  if (!p.h2?.[gid]) {
   const u = p.wg[gid].userData;
   (p.h2 ??= {})[gid] = u.hand2 ? new V.Vector3().copy(u.hand2) : new V.Vector3(0, -0.01, -0.22);
   (p.mz ??= {})[gid] = u.muzzle?.z ?? -0.5;
  }
 }
 if (armed) {
  if (b.gun.on) {
   p.wgun.position.copy(b.gun.p);
   p.wgun.quaternion.copy(b.gun.q);
  } else {
   p.wgun.position.copy(b.p[8]);
   p.wgun.quaternion.setFromEuler(e1.set(p.mode === 'seat' ? p.lookP : p.pitch, p.yaw, 0));
   p.wgun.position.y += 0.05;
  }
 }
 // hands
 const vis = free;
 p.vm.visible = vis && !(p.mode === 'foot' && p.hid > 0.5);
 const W0 = WPN[gid],
  g0 = curGun(p),
  ga = {
   rel: p.rel > 0 ? clamp(1 - p.rel / (W0.rel || 1), 0, 1) : -1,
   kick: p.cd > 0 && W0.kick ? clamp(p.kick / W0.kick, 0, 1) : 0,
   cyc: p.cd > 0 ? 1 - clamp(p.cd / W0.rate, 0, 1) : 1,
   empty: g0.n < 1,
   t: n / 1000
  },
  tl = ga.rel >= 0 && REL[gid] ? REL[gid].tilt : null,
  rh = tl ? relHold(ga.rel) : 0,
  r = tl
   ? 0
   : p.rel > 0
     ? sin(clamp(1 - p.rel / (W0.rel || 1), 0, 1) * PI)
     : p.sw > 0
       ? sin(clamp(p.sw / 0.3, 0, 1) * PI * 0.5) * 1.3
       : p.hl || p.menu
         ? 1.2
         : p.mode === 'foot'
           ? max((p.hid || 0) * 2, p.lowr || 0)
           : 0,
  mw = p.swg > 0 ? sin((1 - p.swg / 0.32) * PI) : 0,
  sh = p.shove > 0 ? sin((1 - p.shove / 0.45) * PI) : 0,
  sw = clamp(p.sx, -3, 3),
  bx = sin(p.bob) * 0.009 * bb,
  by = abs(cos(p.bob)) * 0.012 * bb;
 setMods(p.vg[gid], g0.lv || 0);
 setMods(p.wg[gid], g0.lv || 0);
 animGun(p.vg[gid], ga);
 animGun(p.wg[gid], ga);
 p.gun.visible = !p.carry && sg;
 if (W0.melee) {
  p.hr.position.set(0, 0, 0);
  p.hr.rotation.set(-PI / 2, 0, 0);
 } else {
  p.hr.position.set(0, -0.045, 0.02);
  p.hr.rotation.set(-0.1, 0, 0);
 }
 p.gun.position.set(0.165 + sw * 0.012 + bx, -0.15 - r * 0.13 - by + sh * 0.03, -0.33 + k * 0.1 - sh * 0.16);
 p.gun.rotation.set(k * 0.32 - r * 0.8 + sh * 0.3 + (W0.melee ? 0.9 - mw * 1.9 : 0), 0.045 + sw * 0.02 + mw * 0.5, r * 0.5 + (W0.melee ? -0.25 + mw * 0.6 : 0));
 if (mw) p.gun.position.z -= mw * 0.16;
 if (tl) {
  p.gun.position.x += tl[3] * rh;
  p.gun.position.y += tl[4] * rh;
  p.gun.position.z += tl[5] * rh;
  p.gun.rotation.x += tl[0] * rh;
  p.gun.rotation.y += tl[1] * rh;
  p.gun.rotation.z += tl[2] * rh;
 }
 p.gun.position.y -= sq * 0.34;
 p.gun.rotation.x -= sq * 0.7;
 p.lh.position.set(-0.115 + sw * 0.012 + bx - sh * 0.02, -0.165 - by - r * 0.02 - (sg ? 0 : sq * 0.34), -0.4 - sh * 0.12 + (p.gr ? 0.05 : 0));
 p.lh.rotation.set(0.05 + sin(n * 0.002) * 0.01, 0.1 + sw * 0.015, 0);
 if (p.pull > 0.005 && !W0.melee) {
  p.gun.position.z += min(0.17, p.pull * 0.6);
  p.gun.rotation.x += p.pull * 1.7;
 }
 // down the sights: the line over the rear and front sight goes through the middle of the view
 const AM = sg && !W0.melee ? max(W0.mnt && p.rel <= 0 ? 1 : 0, smooth(0, 1, p.aim || 0)) * (1 - min(1, (p.pull || 0) * 8)) : 0;
 if (AM > 0) {
  const st = SIGHT[gid] || SIGHT.pistol;
  v1.set((W0.mnt ? 0.055 : 0) + bx * 0.12 + sw * 0.0015, -st[0] - by * 0.12 - k * 0.004, st[1] + k * 0.07);
  p.gun.position.lerp(v1, AM);
  p.gun.rotation.x = lerp(p.gun.rotation.x, k * 0.055, AM);
  p.gun.rotation.y = lerp(p.gun.rotation.y, sw * 0.004, AM);
  p.gun.rotation.z = lerp(p.gun.rotation.z, 0, AM);
 }
 p.gun.visible = p.gun.visible && !(gid === 'sniper' && (p.aim || 0) > 0.8);
 // two-handed guns: the left hand is on the gun and the meter rides on the back of that wrist
 const twoH = W0.two && p.h2?.[gid] && sg && !p.carry && !p.menu && !p.hl;
 p.lh.visible = !(p.mode === 'foot' && p.lhid) && (!sg || !!p.carry || !!twoH || !!tl);
 if (W0.two && sg && p.h2?.[gid] && !p.lhid && !p.carry && !p.menu && !p.hl && vis) {
  qG.copy(p.gun.quaternion);
  h2v.copy(p.h2[gid]);
  const rk = p.rel > 0 ? sin(clamp(1 - p.rel / (W0.rel || 1), 0, 1) * PI) : 0;
  h2v.y -= 0.012 + rk * 0.16;
  h2v.z += rk * 0.12;
  h2v.applyQuaternion(qG).add(p.gun.position);
  p.lh.quaternion.copy(qG).multiply(gripQ);
  p.lh.position.set(0, 0.045, 0).applyQuaternion(p.lh.quaternion).add(h2v);
  if (!tl) {
   qH.copy(p.lh.quaternion).invert();
   p.met.position
    .set(-0.035, 0.062, 0.11)
    .applyQuaternion(p.lh.quaternion)
    .add(v1.set(-0.055, 0.066, 0.0))
    .applyQuaternion(qH);
   p.met.quaternion.copy(qH).multiply(qMet);
   p.met.scale.setScalar(0.78);
  }
 } else {
  p.met.position.set(0.015, 0.075, -0.035);
  p.met.quaternion.copy(qMet);
  p.met.scale.setScalar(1);
 }
 p.met.visible = !sg;
 if (tl && vis && !p.carry) {
  const two = W0.two ? 1 : min(1, rh * 1.4);
  qG.copy(p.gun.quaternion);
  relHand(gid, ga.rel, h2v);
  h2v.y -= 0.012;
  h2v.applyQuaternion(qG).add(p.gun.position);
  qH.copy(qG).multiply(gripQ);
  v1.set(0, 0.045, 0).applyQuaternion(qH).add(h2v);
  p.lh.position.lerp(v1, two);
  p.lh.quaternion.slerp(qH, two);
 }
 if (p.shQ) {
  const e = p.vg[gid],
   u = e?.userData.muzzle;
  if (!u || !p.vm.visible || !p.shQ.some(q => q.shot && q.l > 0)) p.shQ = null;
  else {
   e.updateWorldMatrix(true, false);
   p.cam.getWorldDirection(v2);
   mzP.copy(u).applyMatrix4(e.matrixWorld);
   p.shQ.forEach((q, i) => {
    if (q.shot && q.l > 0) {
     q.x = mzP.x + v2.x * (0.06 + 0.16 * i);
     q.y = mzP.y + v2.y * (0.06 + 0.16 * i);
     q.z = mzP.z + v2.z * (0.06 + 0.16 * i);
    }
   });
  }
 }
 if (vis && !p.carry) spent(p.vg[gid], ga, d, p.mode === 'seat' ? TR.v : null);
 p.met.needle.rotation.z = 1.02 - clamp(p.geig + (p.geig > 0.4 ? (rnd() - 0.5) * 0.05 : 0), 0, 1) * 2.04;
 p.met.led.material.color.setRGB(p.geig > 0.5 && sin(n * 0.03) > 0 ? 3 : 0.15, 0.02, 0.02);
 if (p.hm) for (const k in p.hm) p.hm[k].visible = k === p.hk && p.mode === 'foot' && !!p.carry && !p.gr;
 // torch
 const on =
  p.lamp &&
  (p.mode === 'foot' ||
   p.mode === 'car' ||
   (p.mode === 'grab' && p.seat < 0) ||
   (p.mode === 'seat' && p.seat > 1) ||
   p.mode === 'rag' ||
   p.mode === 'drag' ||
   (p.mode === 'move' && p.seat !== 0 && p.seat !== 1));
 const fl = p.gr && !G.calm ? (sin(n * 0.05) * sin(n * 0.013) > 0.55 ? 0.25 : 1) : p.geig > 0.86 && !G.calm && sin(n * 0.041) * sin(n * 0.017) > 0.8 ? 0.2 : 1;
 const lit = on || !!p.gr;
 if ((p.adT = (p.adT || 0) - d) < 0) {
  p.adT = 0.12;
  let near1 = 9;
  const px = p.head.x,
   pz = p.head.z,
   sx = -sin(p.wyaw),
   sz = -cos(p.wyaw);
  const face = (x, z) => {
   const dx = x - px,
    dz = z - pz,
    e = hypot(dx, dz);
   if (e < near1 && e > 0.05 && (dx * sx + dz * sz) / e > 0.85) near1 = e;
  };
  for (const m of G.M) if (m.b && m.s !== 'off') face(m.x, m.z);
  for (const r of RA) if (r.b && r.s !== 'off') face(r.x, r.z);
  for (const q of P) if (q !== p && q.on && q.mode !== 'dead') face(q.x, q.z);
  near(pz, pz + sz * 8, w => {
   if (!w.tall) return;
   const t = segHit(px, pz, px + sx * 8, pz + sz * 8, w);
   if (t && t * 8 < near1) near1 = t * 8;
  });
  if (p.mode === 'seat' && abs(p.look) < 0.8) near1 = min(near1, 1.2);
  {
   p.cam.getWorldDirection(v3);
   if (v3.y < -0.08) near1 = min(near1, (max(0.4, p.head.y - ground(px, pz) - 0.25) * 0.75) / -v3.y);
  }
  p.adG = near1;
 }
 if (p.mode === 'car' && p.cs) p.adG = min(p.adG, abs(p.look) < 1.3 ? 1.5 : 2.6);
 p.ad = lerp(p.ad ?? 1, clamp((max(p.adG, 0.5) / 8) ** 1.7, 0.02, 1), ease(9, d));
 p.torch.intensity = lit ? (p.gr ? 6 : p.mode === 'car' && !p.cs ? (p.car.lights && p.car !== TR.ghost ? 520 : 0) : 135 * p.ad) * fl : 0;
 if (p.lampF > 0) {
  p.lampF -= d;
  p.torch.intensity *= rnd() < 0.5 ? 0.03 : 0.7;
 }
 if (p.mode === 'car' && !p.cs) p.car.toWorld(p.torch.position.set(0, 0.95, -2.9), p.torch.position);
 else
  c.localToWorld(
   p.torch.position.set(
    -0.14,
    p.gr ? 0.12 : -0.04,
    p.gr
     ? 0.05
     : -(p.tz = lerp(
        p.tz ?? 0.74,
        p.mode === 'foot' ? clamp((p.adG || 9) - 1.1, -0.12, p.carry && !p.carry.hook && p.carry.k !== 'can' ? 1.05 : 0.74) : 0.74,
        ease(12, d)
       ))
   )
  );
 p.beam.visible = on && !(p.mode === 'car' && !p.cs);
 p.torch.shadow.autoUpdate = lit;
 // private things only this person sees
 p.fx.set(
  p.sc * (G.calm ? 0.4 : 1),
  clamp((p.bite || 0) * 0.55 + (p.bite && (p.pg > 0 || p.wr > 0) ? 0.3 : 0), 0, 1) * (G.calm ? 0.3 : 1),
  clamp(1 - p.hp / 55, 0, 1) + (p.mode === 'down' ? 0.6 : 0),
  (p.ht < 0.5 ? 0.6 * (1 - p.ht * 2) : 0) + clamp(0.5 - p.hp / 90, 0, 0.5)
 );
 if (p.pg > 0) {
  p.pg -= d;
  if (p.face1) {
   p.gx = p.x - sin(p.wyaw) * 1.05;
   p.gz = p.z - cos(p.wyaw) * 1.05;
  }
  const dx = p.x - p.gx,
   dz = p.z - p.gz,
   e = hypot(dx, dz) || 1;
  let sp = 0;
  if (p.pr0) {
   sp = 6;
   p.gx += (dx / e) * sp * d;
   p.gz += (dz / e) * sp * d;
   if (e < 1.2) {
    p.pg = 0;
    p.sc = 0.8;
    S.noise(0.3, 1800, 0.35, 0, 'bandpass', 300);
   }
  }
  p.phan.show(p.pg > 0);
  p.gp = (p.gp || 0) + sp * d * 2.3;
  p.phan.anim({
   x: p.gx,
   y: ground(p.gx, p.gz),
   z: p.gz,
   yaw: atan2(-dx, -dz),
   ph: p.gp,
   spd: sp,
   jaw: p.pr0 || p.face1 ? 1 : 0.2,
   reach: p.pr0 ? 0.8 : p.face1 ? 0.5 : 0
  });
 } else p.phan.show(false);
}
