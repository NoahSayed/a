// The yard: a safe place where every trip begins. Nothing hunts you here and no clock runs, however long you wait.
// Choose a truck, carry its parts to it and fit them, take guns and clothes, then drive out through the gate.
import {V, G, sin, cos, hypot, min, max, abs, PI, rnd, smooth, wrap, atan2} from './core.js';
import {YARD, YZ, INTER, ground} from './world.js';
import {TR, W, RIG, ENG, PNT, parkRig, resetTruck, strip} from './truck.js';
import {S} from './sound.js';
import {P, items, addItem, resetPlayer} from './players.js';
import {bag, note, newGun, hasKit, save, open} from './gear.js';
import {cargo} from './cargo.js';
import {addCar} from './cars.js';
import {lead, setRide, rideName} from './ride.js';
const at = q => ({x: q.x, z: q.z}),
 Z = z => YZ + z,
 WHEEL = ['fl', 'fr', 'rl', 'rr'],
 v = new V.Vector3();
export const goal = 'Reach the convoy at the city bridge before dawn';
/** build: the truck still has to be put together */
export function startYard(build) {
 const L = P.filter(p => p.on),
  n = L.length,
  gt = YARD.gate,
  y = (G.yard = {n, build, t: 0, k: 0, w: 0, on: 0, left: false, new: !hasKit(), gift: 1});
 for (const o of INTER)
  if (o.z > YZ) {
   o.f0 ??= o.fuel;
   o.used = o.isOpen = false;
   o.fuel = o.f0;
   if (o.c) o.c.off = false;
  }
 let mine = null;
 ['runner', 'hauler', 'breaker'].forEach((r, i) => {
  const [x, z] = YARD.rigs[i];
  if (r === TR.rig) mine = {x, z: Z(z), yaw: 0};
  else parkRig(r, x, Z(z), 0).bare = build;
 });
 resetTruck(0, {keep: true, at: mine});
 const put = (k, q, o = {}) => {
  const it = addItem(k, q.x, q.z, {temp: true, y: q.y, ...o});
  if (o.ry !== undefined) it.g.rotation.y = o.ry;
  return it;
 };
 if (build) {
  const w = n > 2 ? WHEEL : n > 1 ? ['fl', 'fr', 'rr'] : ['fl', 'rr'];
  strip(w, YARD.wheels, n > 2 ? ['doorL', 'doorR'] : ['doorL']);
  put('engine', YARD.eng, {e: TR.eng, y: YARD.eng.y + 0.15 + 0.23, ry: 0.1});
  put('battery', YARD.batt, {ry: YARD.batt.yaw});
  YARD.lamps.slice(0, n > 2 ? 2 : 1).forEach((q, i) => put('lamp', q, {ry: i}));
  (n > 2 ? ['lampL', 'lampR'] : ['lampL']).forEach(k => {
   TR.parts[k] = 0;
   TR.gone[k] = 1;
  });
  YARD.doors.slice(0, n > 2 ? 2 : 1).forEach((q, i) => put('door', q, {sd: i, ry: 0.4 + i}));
 } else TR.fuel = max(TR.fuel, 44);
 YARD.cans.slice(0, n > 2 ? 4 : 3).forEach((q, i) => put('can', q, {L: [20, 14, 0, 8][i]}));
 if (y.new) {
  cargo.fill(null);
  for (const p of L) {
   p.guns = [newGun('wrench')];
   p.gi = 0;
  }
 }
 // the counter in the gun house: a shotgun for each, then things to argue about
 const g = [...L.map(() => 'sawn'), 'pistol', 'crossbow', 'machete', 'bat', 'revolver'].slice(0, 6);
 g.forEach((id, i) => put('gun', YARD.guns[i], {gid: id, ry: 0}));
 [
  ['bullets', 0.5],
  ['shells', 1.6],
  ['shells', 2.7],
  ['bullets', 3.8]
 ].forEach(([k, i]) => {
  const a = YARD.guns[0],
   b = YARD.guns[1];
  put(k, {x: a.x + (b.x - a.x) * i, z: a.z + (b.z - a.z) * i + 0, y: a.y - 0.02}, {ry: rnd()});
 });
 // not everyone wants a truck: a pickup and a four by four stand here too, ready to go
 for (const [t, x, g, n] of [
  ['pickup', 5.6, 'scrap', 4],
  ['jeep', 9.3, 'timber', 1],
  ['bus', -6.4, 'scrap', -1]
 ]) {
  const c = addCar?.(t, x, Z(21.5), 0, {fuel: 26, gang: g});
  if (c) {
   c.looted = true;
   if (n >= 0) c.paint(n, PNT[n]);
  }
 }
 L.forEach((p, i) => {
  resetPlayer(p, 0);
  const [x, z] = YARD.spawn[i];
  Object.assign(p, {mode: 'foot', seat: -1, x, z: Z(z), yaw: PI, wyaw: PI, pitch: -0.03, vx: 0, vz: 0, lock: true});
 });
 gt.k = 0;
 gateAt(0);
 gt.lamp.c.set('#ff3a20');
 gt.bulb.material.color.set('#ff3a20');
 G.msgT = 0;
 G.say?.(
  build
   ? 'Put a truck together, or take the pickup, the four by four or the bus. Take your time, nothing gets in here'
   : 'The truck is ready. Take what you need, then drive out through the gate',
  7
 );
}
const gateAt = k => {
 const g = YARD.gate;
 g.k = k;
 g.g.position.x = k * 8.7;
 g.g.updateMatrix();
 g.c.off = k > 0.95;
};
export function endYard() {
 G.yard = null;
 gateAt(0);
}
const missing = () => {
 const a = [],
  w = WHEEL.filter(k => TR.parts[k] <= 0).length;
 if (w) a.push(w > 1 ? w + ' wheels' : 'a wheel');
 if (TR.gone.engine) a.push('the engine');
 if (TR.noB) a.push('the battery');
 for (const [k, t] of [
  ['doorL', 'the left door'],
  ['doorR', 'the right door']
 ])
  if (TR.gone[k]) a.push(t);
 {
  const l = ['lampL', 'lampR'].filter(k => TR.gone[k]).length;
  if (l) a.push(l > 1 ? 'both headlights' : 'a headlight');
 }
 if (TR.fuel < 8) a.push('petrol');
 return a;
};
const and = a => (a.length < 2 ? a[0] || '' : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));
/** the line at the top of the screen while you are here */
export function yardGoal() {
 const y = G.yard,
  m = missing(),
  c = lead();
 if (c && !inTruck()) {
  if (YARD.gate.k < 0.95) return 'Drive up to the gate';
  const w = waiting();
  return w.length && c.p.z < YZ - 6 ? 'Wait for ' + and(w.map(p => 'player ' + (p.i + 1))) : 'Drive out through the gate';
 }
 if (m.length) return RIG[TR.rig].n.replace(/^t/, 'T') + ' still needs ' + and(m) + (y.t < 40 ? '. Or take one of the cars' : '');
 if (YARD.gate.k > 0.95) {
  const w = waiting();
  return w.length && TR.p.z < YZ - 6 ? 'Wait for ' + and(w.map(p => 'player ' + (p.i + 1))) : 'Drive out through the gate';
 }
 return TR.on ? 'Drive up to the gate' : 'Load what you need, get in and start the engine';
}
const waiting = () =>
 P.filter(p => (p.on && p.mode !== 'dead' && p.z > YZ - 1.5 && !(p.mode === 'seat' || p.mode === 'move')) || (p.on && p.car && p.car.p.z > YZ - 1.5));
const inTruck = () => P.some(p => p.on && !p.car && (p.mode === 'seat' || p.mode === 'move'));
/** things to do with a part in the hands, or with nothing in them, at the truck */
export function yardHere(p) {
 if (abs(TR.spd) > 0.6) return null;
 const c = p.carry;
 if (!c && hypot(p.x - YARD.wear.x, p.z - YARD.wear.z) < 1.7)
  return {
   k: 'we',
   t: '{use}: change clothes',
   do() {
    open(p, 'wear');
   }
  };
 TR.toLocal(v.set(p.x, TR.p.y, p.z), v);
 const x = v.x,
  z = v.z,
  nose = z < -1.9 && z > -5.2 && abs(x) < 2.2;
 if (c?.k === 'battery')
  return TR.noB && nose
   ? {
      k: 'fb',
      t: 'Hold {use}: fit the battery',
      h: 2.4,
      snd: 1,
      do() {
       used(p, c);
       TR.noB = false;
       TR.batt = 100;
       S.ui(2);
       S.metal(p.x, p.z, 0.5);
       say_(p, 'The battery is in');
      }
     }
   : null;
 if (c?.k === 'door') {
  for (const i of [0, 1]) {
   const s = i ? 1 : -1,
    k = i ? 'doorR' : 'doorL';
   if (TR.gone[k] && x * s > 0.9 && x * s < 3 && z > -1.9 && z < 1.6)
    return {
     k: 'fd' + i,
     t: 'Hold {use}: hang the ' + (i ? 'right' : 'left') + ' door on its hinges',
     h: 3,
     snd: 1,
     do() {
      used(p, c);
      TR.fix(k, 100);
      S.metal(p.x, p.z, 0.9);
      say_(p, 'The door is on');
     }
    };
  }
  return null;
 }
 if (c?.k === 'lamp') {
  if (nose)
   for (const i of x < 0 ? [0, 1] : [1, 0]) {
    const k = i ? 'lampR' : 'lampL';
    if (TR.gone[k] && abs(x - (i ? 0.8 : -0.8)) < 1.3)
     return {
      k: 'fl' + i,
      t: 'Hold {use}: fit the ' + (i ? 'right' : 'left') + ' headlight',
      h: 2,
      snd: 1,
      do() {
       used(p, c);
       TR.fix(k, 100);
       S.metal(p.x, p.z, 0.3);
       say_(p, 'The headlight is in');
      }
     };
   }
  return null;
 }
 if (c) return null;
 if (nose && (TR.gone.engine || TR.noB))
  return {
   k: 'nn',
   t: TR.gone.engine
    ? 'No engine in here. One stands in the workshop' + (TR.noB ? ', and the battery too' : '')
    : 'No battery. Look on the bench in the workshop',
   soft: 1
  };
 for (const i of [0, 1]) {
  const s = i ? 1 : -1;
  if (TR.gone[i ? 'doorR' : 'doorL'] && x * s > 1 && x * s < 2.4 && z > -1.3 && z < 1)
   return seatOK() ? null : {k: 'nd', t: 'This door is off. It lies somewhere at the back of the yard', soft: 1};
 }
 return null;
}
const seatOK = () => !TR.stand;
const used = (p, c) => {
 p.carry = null;
 c.by = null;
 c.gone = true;
 c.g.visible = false;
};
const say_ = (p, t) => {
 note(p, t);
 save();
};
/** once per step. True while the yard keeps the world outside asleep */
export function stepYard(d) {
 const y = G.yard,
  g = YARD.gate;
 if (!y) {
  if (g.k > 0 && g.g) gateAt(max(0, g.k - d / 3.4));
  return false;
 }
 y.t += d;
 for (const p of P)
  if (p.on) {
   p.hp = max(p.hp, min(100, p.hp + 8 * d));
   p.rads = 0;
   p.calm = max(p.calm, 20);
  }
 if (TR.stand && WHEEL.every(k => TR.parts[k] > 0)) {
  TR.stand = false;
  S.thud(TR.p.x, TR.p.z, 1.6);
  S.metal(TR.p.x, TR.p.z, 1);
  G.shake = max(G.shake, 0.18);
  if (missing().length === 0) G.say('She is whole again', 3);
 }
 const c = inTruck() ? null : lead(),
  dz = (c ? c.p.z : TR.p.z) - YZ,
  open = y.open || (c ? c.on && dz < 27 : !TR.stand && TR.on && dz < 34);
 if (open && !y.open) {
  y.open = 1;
  g.lamp.c.set('#5aff8a');
  g.bulb.material.color.set('#4aff7a');
  S.metal(0, YZ, 1.2);
  S.noise(1.2, 260, 0.4, 0, 'lowpass', 90);
  const bare = P.filter(p => p.on && !p.guns.some(q => q.id !== 'wrench'));
  if (bare.length && y.new)
   G.say(
    y.n > 1
     ? and(bare.map((p, i) => (i ? 'player ' : 'Player ') + (p.i + 1))) + (bare.length > 1 ? ' have' : ' has') + ' no gun yet'
     : 'You have no gun yet. The gun house is on the left',
    5
   );
 }
 if (open && g.k < 1) {
  gateAt(min(1, g.k + d / 3.6));
  if ((y.w -= d) < 0) {
   y.w = 0.3;
   S.metal(4 * g.k, YZ, 0.25);
   S.ratchet?.();
  }
 }
 if (dz < -10.5 && !waiting().length) {
  if (c) setRide(c);
  leave();
 }
 return true;
}
/** out on the road: now it counts */
function leave() {
 G.yard = null;
 G.t = 0;
 G.cue.start = 0;
 G.calm0 = 8;
 for (const p of P)
  if (p.on) {
   p.safe = 2;
   p.calm = 14;
  }
 S.metal(0, YZ, 1.4);
 S.sting?.();
 save();
 G.onTrip?.();
}
