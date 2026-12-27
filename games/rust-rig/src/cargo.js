// What is really in the back of the truck: 8 places for fuel cans and loose things. Nothing here is painted on.
import {V, G, sin, cos, hypot, abs, min, PI} from './core.js';
import {TR, ENG} from './truck.js';
import {S} from './sound.js';
import {KIND, LOOSE, addLoose, pin, lift} from './objects.js';
import {addItem, items, canMesh, engineMesh} from './players.js';
export const CAN = 20,
 DECK = 1.02;
export const SLOT = [];
for (const z of [4.12, 4.86]) for (const x of [-0.78, -0.26, 0.26, 0.78]) SLOT.push([x, z, DECK]);
for (const x of [-0.62, 0, 0.62]) SLOT.push([x, 5.72, 0.8]);
const SLOT0 = SLOT.map(a => [...a]);
let nSlot = 0,
 b0 = 2.7,
 b1 = 7.4;
// a car with an open back carries things too. x, z, height of the floor there
const BACK = {
 pickup: [0.9, [-0.6, 2.34], [-0.2, 2.34], [0.2, 2.34], [0.6, 2.34], [-0.62, 0.84], [0.62, 0.84]],
 crew: [0.92, [-0.6, 2.52], [-0.2, 2.52], [0.2, 2.52], [0.6, 2.52], [-0.62, 1.5], [0.62, 1.5]],
 bus: [0.66, [-0.66, 3.22], [-0.22, 3.22], [0.22, 3.22], [0.66, 3.22], [-0.66, 2.7], [-0.22, 2.7], [0.22, 2.7], [0.66, 2.7]],
 box: [1.0, [-0.86, 3.12], [-0.43, 3.12], [0, 3.12], [-0.86, 1.4], [-0.86, 0.9], [-0.43, 0.9]]
};
/** c: the car that is the main ride, or null for the truck */
export function slotsFor(c) {
 const B = c && BACK[c.type];
 nSlot = B ? B.length - 1 : 0;
 b0 = B ? 0.9 : 2.7;
 b1 = B ? c.K.z1 + 1.9 : 7.4;
 for (let i = 0; i < 11; i++) {
  const s = SLOT[i];
  if (B && i < nSlot) {
   s[0] = B[i + 1][0];
   s[1] = B[i + 1][1];
   s[2] = B[0];
  } else if (!c) {
   s[0] = SLOT0[i][0];
   s[1] = SLOT0[i][1];
   s[2] = SLOT0[i][2];
  }
  if (mesh[i]) mesh[i].position.set(s[0], s[2] + 0.215, s[1]);
  for (const e in eng[i] || {}) eng[i][e].position.set(s[0], s[2] + 0.225, s[1]);
 }
}
/** three more places on the rack behind the tailgate, once it is built */
const room = () => (TR.ghost ? nSlot : TR.up?.rack ? 11 : 8);
export const cargo = (TR.cargo = Array(11).fill(null));
const HOLD = {truck: true},
 v = new V.Vector3(),
 w = new V.Vector3(),
 q = new V.Quaternion(),
 up = new V.Vector3(0, 1, 0),
 mesh = [],
 eng = [];
/** small enough for one place in the truck */
export const fits = o => o.k === 'can' || o.k === 'engine' || (!!o.ob && (o.ob.K.r || Math.max(o.ob.K.s[0], o.ob.K.s[2])) <= 0.37);
export const full = () => cargo.every((c, i) => c || i >= room());
export const litres = () => cargo.reduce((n, c) => n + (c?.k === 'can' ? c.L : 0), 0);
/** take petrol out of the cans in the truck, for trades. Gives back how much there was */
export function drain(n) {
 let g = 0;
 for (const c of cargo)
  if (c?.k === 'can') {
   const a = min(c.L, n - g);
   c.L -= a;
   g += a;
  }
 return g;
}
const local = p => TR.toLocal(v.set(p.x, p.y ?? 0, p.z), v);
export const atBed = p => {
 const l = local(p);
 return abs(TR.spd) < 2.5 && abs(l.x) < 2.3 && (!TR.ghost || nSlot > 0) && l.z > b0 && l.z < b1;
};
/** the place the player looks at: an empty one, or one with something in it */
export function look(p, empty, lim) {
 let b = -1,
  ba = lim;
 const c = p.cam.position,
  f = p.cam.getWorldDirection(w).clone();
 for (let i = 0, n = room(); i < n; i++) {
  if (!cargo[i] !== empty) continue;
  TR.toWorld(v.set(SLOT[i][0], SLOT[i][2] + 0.2, SLOT[i][1]), v).sub(c);
  const d = v.length();
  if (d > 2.6) continue;
  const a = v.angleTo(f) + d * 0.05;
  if (a < ba) {
   ba = a;
   b = i;
  }
 }
 return b;
}
export function putIn(i, o) {
 if (o.k === 'can' || o.k === 'engine') {
  o.by = null;
  o.gone = true;
  o.g.visible = false;
  cargo[i] = o.k === 'can' ? {k: 'can', L: o.L || 0} : {k: 'engine', e: o.e};
 } else {
  const b = o.ob;
  b.by = HOLD;
  cargo[i] = {k: 'ob', o: b.k, ob: b};
 }
 S.thud(TR.p.x, TR.p.z, 0.7);
}
/** out of the truck and into the hands: gives back the thing to carry */
export function takeOut(i, p) {
 const c = cargo[i];
 cargo[i] = null;
 S.thud(TR.p.x, TR.p.z, 0.4);
 if (c.k === 'can' || c.k === 'engine') {
  const it = items.find(o => o.k === c.k && o.gone && o.temp && !o.by && (c.k === 'can' || o.e0 === c.e)) || addItem(c.k, p.x, p.z, {temp: true, e: c.e});
  it.gone = false;
  it.L = c.L;
  it.e = c.e;
  it.by = p;
  it.g.visible = false;
  return it;
 }
 live(c);
 lift(c.ob, p);
 return {ob: c.ob};
}
function live(c) {
 if (!c.ob || LOOSE[c.ob.id] !== c.ob) {
  if (!KIND[c.o]) return false;
  c.ob = addLoose(c.o, TR.p.x, TR.p.y, TR.p.z);
  c.ob.by = HOLD;
 }
 return true;
}
export const nameOf = c =>
 c.k === 'can' ? 'the fuel can, ' + (c.L < 0.5 ? 'empty' : Math.round(c.L) + ' of ' + CAN + ' L') : c.k === 'engine' ? ENG[c.e].n : KIND[c.o].n;
export const kept = () =>
 cargo.map(c => c && (c.k === 'can' ? {k: 'can', L: Math.round(c.L * 10) / 10} : c.k === 'engine' ? {k: 'engine', e: c.e} : {k: 'ob', o: c.o}));
export function restore(a) {
 a ??= [
  {k: 'can', L: 12},
  {k: 'can', L: 0}
 ];
 for (let i = 0; i < 11; i++) {
  const c = a[i];
  cargo[i] = c && (c.k === 'can' || (c.k === 'engine' && ENG[c.e]) || KIND[c.o]) ? {...c} : null;
 }
}
/** draw: everything rides with the truck */
export function poseCargo() {
 for (let i = 0; i < 11; i++) {
  const c = cargo[i],
   [x, z, DECK] = SLOT[i];
  if (c?.k === 'can' && !mesh[i]) {
   const g = (mesh[i] = canMesh());
   g.userData.cg = 1;
   g.position.set(x, DECK + 0.215, z);
   g.rotation.y = [0.06, -0.05, 0.03, -0.08, -0.04, 0.07, -0.03, 0.05][i % 8];
   TR.g.add(g);
  }
  if (mesh[i]) mesh[i].visible = c?.k === 'can';
  const E = (eng[i] ??= {});
  if (c?.k === 'engine' && !E[c.e]) {
   const g = (E[c.e] = engineMesh(c.e));
   g.userData.cg = 1;
   g.position.set(x, DECK + 0.225, z);
   g.rotation.y = 0.08 * ((i % 3) - 1);
   TR.g.add(g);
  }
  for (const e in E) E[e].visible = c?.k === 'engine' && c.e === e;
  if (c?.k === 'ob' && live(c)) {
   const K = c.ob.K,
    h = K.r ? K.h : K.s[1];
   TR.toWorld(v.set(x, DECK + h, z), v);
   pin(c.ob, v, w.set(0, 0, 0), q.copy(TR.q));
  }
 }
}
