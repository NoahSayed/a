// The raiders' fuel tanker. It drives ahead of you with a gunner on the back. Stop it in one piece and it is a petrol station.
import {V, G, sin, cos, min, max, abs, hypot, PI, rnd, pick, floor} from './core.js';
import {ground, laneX, roadX, roadYaw} from './world.js';
import {RA, spawnRaider, dropRaider} from './raiders.js';
import {addCar, dropCar} from './cars.js';
import {TR} from './truck.js';
import {S} from './sound.js';
import {fuelFrom} from './gear.js';
import {boom} from './breaks.js';
export const HAUL = {s: 'no'};
const H = HAUL,
 WIN = [
  [160, 435],
  [500, 860],
  [1084, 1490]
 ],
 v = new V.Vector3(),
 w = new V.Vector3();
const say = (t, s) => G.say?.(t, s);
/** k: the area the trip starts in. One tanker at least, two at most */
export function resetHaul(k) {
 Object.assign(H, {s: 'no', c: null, e: null, t: 0, seen: 0});
 const a = WIN.map((q, i) => (i < k - 1 ? null : rnd()));
 const m = max(...a.filter(q => q !== null));
 H.at = WIN.map((q, i) => (a[i] === null || (a[i] < m && a[i] < 0.6) ? null : q[0] + rnd() * (q[1] - q[0] - 190)));
}
function crew(c, list) {
 c.who ??= [];
 for (const [seat, o] of list) spawnRaider(c.p.x, c.p.z, {car: c, seat, ...o});
}
function start(i) {
 const s = -TR.p.z + 74,
  x = laneX(s, 1, 1.3),
  yaw = roadYaw(s),
  n = G.P.filter(p => p.on).length,
  c = addCar('tanker', x, -s, yaw, {raider: true});
 if (!c) return;
 c.on = true;
 c.fuel = 110 + floor(rnd() * 60);
 c.v.set(-sin(yaw), 0, -cos(yaw)).multiplyScalar(9);
 c.hand = false;
 crew(c, [
  [0, {gun: 'pistol'}],
  [2, {gun: n > 1 ? 'shotgun' : 'pistol', rank: n > 1 ? 'heavy' : 'normal'}],
  ...(n > 1 ? [[3, {gun: 'rifle'}]] : []),
  ...(n > 2 ? [[1, {gun: 'smg'}]] : [])
 ]);
 c.ai = {t: 0, job: 'haul', lim: WIN[i][1], lane: i === 2 ? -0.4 : 1.2, side: 1, stuck: 0, rev: 0, ram: 99, by: 0, want: 0};
 Object.assign(H, {s: 'run', c, e: null, t: 0, seen: 0, still: 0, boom: 0, fuel0: c.fuel});
 if (n > 1 && G.stage > 0) {
  const s2 = s - 15,
   y = roadYaw(s2),
   e = addCar('buggy', laneX(s2, -1, 1.2), -s2, y, {raider: true, gang: 'scrap'});
  if (e) {
   e.on = true;
   e.fuel = 20;
   e.hand = false;
   e.v.copy(c.v);
   crew(e, [
    [0, {gun: 'pistol'}],
    [1, {gun: 'smg'}]
   ]);
   e.ai = {t: 0, job: 'haul', lim: 0, lead: c, lane: -1.4, side: -1, stuck: 0, rev: 0, ram: 99, by: 0, want: 0};
   H.e = e;
  }
 }
}
const clearCar = c => {
 if (!c) return;
 for (const r of RA)
  if (r.car === c || c.who?.includes(r)) {
   dropRaider(r);
   r.s = 'off';
  }
 dropCar(c);
};
export function stepHaul(P, d) {
 const s = -TR.p.z;
 H.t += d;
 if (H.s === 'no') {
  if (!H.at || G.mode !== 'play') return;
  for (let i = 0; i < 3; i++) {
   const a = H.at[i];
   if (a === null || s < a) continue;
   if (s > WIN[i][1] - 150) {
    H.at[i] = null;
    continue;
   }
   if (
    TR.spd > 5 &&
    !RA.chase &&
    !RA.deal &&
    !RA.camps.some(c => c.st === 'fight' || c.st === 'warn') &&
    !P.some(p => p.on && (p.mode === 'down' || p.mode === 'foot'))
   ) {
    H.at[i] = null;
    start(i);
    return;
   }
  }
  return;
 }
 const c = H.c;
 if (!c || H.s === 'gone') return;
 const e = hypot(c.p.x - TR.p.x, c.p.z - TR.p.z);
 G.raidT = max(G.raidT || 0, 18);
 if (H.e && (H.e.dead || (hypot(H.e.p.x - TR.p.x, H.e.p.z - TR.p.z) > 170 && !H.e.who?.some(r => r && r.nd < 90)))) {
  if (!H.e.dead) clearCar(H.e);
  H.e = null;
 }
 if (c.dead) {
  if (!H.boom) {
   H.boom = 1;
   H.bt = 0;
   say(c.fuel > 20 ? 'The tanker blew up, with all the petrol' : 'The tanker blew up', 4);
  }
  H.bt += d;
  if (H.boom < 4 && H.bt > H.boom * 0.24) {
   const q = H.boom++;
   c.toWorld(v.set(q % 2 ? 0.6 : -0.6, 1.6, q * 1.1 - 1.2), v);
   boom(v.x, v.y, v.z, 1.15, 'car');
  }
  c.fuel = 0;
  if (H.bt > 2) H.s = 'gone';
  return;
 }
 if (e > 185 || (H.s === 'run' && s > -c.p.z + 120)) {
  say('The tanker is gone', 3);
  clearCar(c);
  if (H.e && !H.e.dead) clearCar(H.e);
  H.s = 'no';
  H.c = H.e = null;
  return;
 }
 if (H.s === 'run') {
  if (!H.seen && e < 72) {
   H.seen = 1;
   S.tone(98, 92, 1.6, 0.22 * max(0.3, S.at(c.p.x, c.p.z)[0]), 0, 'sawtooth', 500);
   S.tone(147, 139, 1.6, 0.16 * max(0.3, S.at(c.p.x, c.p.z)[0]), 0, 'sawtooth', 500);
   say('A raider fuel tanker! Shoot its tyres or its driver. If the tank burns, the petrol is lost', 6);
  }
  const dr = c.who?.[0]?.s === 'drive',
   off = c.wh.filter(q => q.off).length;
  if (!dr) {
   c.gas = 0;
   c.steer *= 1 - min(1, d);
   c.hand = abs(c.spd) < 6;
  }
  if (off > 1 && dr) c.gas = min(c.gas, 0.25);
  H.still = abs(c.spd) < 1 && H.t > 3 ? H.still + d : 0;
  if (H.still > (dr && off < 2 && -c.p.z < c.ai.lim - 14 && e < 90 ? 5 : 0.9)) {
   H.s = 'stop';
   c.bail = true;
   c.on = false;
   c.hand = true;
   c.gas = 0;
   if (H.e) H.e.bail = true;
   say('The tanker stands still. Clear it out, then park next to it and pump the petrol over', 6);
  }
  return;
 }
 if (H.s === 'stop') {
  c.gas = 0;
  c.hand = true;
  if (c.fuel <= 0 && !H.dry) {
   H.dry = 1;
   say('The tanker is empty', 3);
  }
  if (e > 120) {
   H.s = 'gone';
  }
 }
}
G.haulHere = (p, can) => {
 const c = H.c;
 if (H.s !== 'stop' || !c || c.dead || (p.carry && !can)) return null;
 const l = c.toLocal(v.set(p.x, ground(p.x, p.z), p.z), w);
 if (l.z < -0.3 || l.z > 4.9 || abs(l.x) > 2.4 || (abs(l.x) < c.K.x && l.z < c.K.z1)) return null;
 const o = (H.pump ??= {k: 'pump'});
 c.toLocal(v.set(TR.p.x, c.p.y, TR.p.z), w);
 w.x = max(-c.K.x, min(c.K.x, w.x));
 w.z = max(c.K.z0, min(c.K.z1, w.z));
 c.toWorld(w, v);
 o.x = v.x;
 o.z = v.z;
 o.fuel = c.fuel;
 const u = fuelFrom(p, o, 'fill the can from the tanker', 'The tanker is empty');
 if (!u) return null;
 u.k = 'tk' + u.k;
 u.t = u.t.replace('Bring a can, or park the truck here', 'Bring a can, or park the truck next to it');
 if (u.tick) {
  const t = u.tick;
  u.tick = q => {
   t(q);
   c.fuel = max(0, o.fuel);
  };
 }
 return u;
};
