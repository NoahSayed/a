// The car as your main ride. The rest of the game asks one object, TR, where the party's vehicle is. When that vehicle is a car,
// TR has no body of its own: it rides along with the car (TR.ghost), so raids, story, checkpoints and the finish work as they do with the truck.
import {V, G, hypot, abs} from './core.js';
import {TR, setGhost, parkRig, resetTruck, PNT} from './truck.js';
import {CARS, addCar, fitGun} from './cars.js';
import {P, live, enterCar} from './players.js';
import {slotsFor, cargo} from './cargo.js';
import {save, keptRide} from './gear.js';
const NAME = {
 buggy: 'the buggy',
 pickup: 'the pickup',
 crew: 'the double cab',
 box: 'the box truck',
 bus: 'the bus',
 sedan: 'the car',
 muscle: 'the muscle car',
 estate: 'the estate car',
 hatch: 'the little car',
 jeep: 'the four by four',
 van: 'the van',
 tanker: 'the tanker'
};
G.rideName = c => rideName(c);
export const rideName = c => NAME[c.type] || 'the car';
const crew = c => c.who.filter(p => p && P.includes(p) && p.on).length;
/** the car somebody of us is driving, the fullest one first */
export const lead = () => CARS.filter(c => !c.dead && c.who[0] && P.includes(c.who[0]) && c.who[0].on).sort((a, b) => crew(b) - crew(a))[0] || null;
const inTruck = () => P.some(p => p.on && !p.car && (p.mode === 'seat' || p.mode === 'move' || (p.mode === 'grab' && p.seat >= 0)));
export function setRide(c) {
 cargo.fill(null);
 setGhost(c);
 slotsFor(c);
 if (c) {
  c.raider = false;
  c.looted = true;
  if (!c.mine) {
   c.mine = true;
   /* it has to last a whole trip */ const k = c.hp / c.hp0;
   c.hp0 *= 2.4;
   c.hp = c.hp0 * Math.max(k, 0.5);
  }
 }
}
let away = 0;
/** once per step on the road */
export function stepRide(d) {
 if (G.yard) return;
 const g = TR.ghost,
  c = lead();
 if (g) {
  if (g.dead && !g.told) {
   g.told = 1;
   G.say?.('Your ride is wrecked. Find another car, or a truck at a garage', 7);
  }
  if (c && c !== g && (g.dead || (!crew(g) && hypot(c.p.x - g.p.x, c.p.z - g.p.z) > 25))) {
   setRide(c);
   G.say?.('You go on in ' + rideName(c), 4);
   save();
  }
  away = 0;
  return;
 }
 // everybody drove off in a car and the truck stands far behind: that car is the ride now
 const far = c ? hypot(c.p.x - TR.p.x, c.p.z - TR.p.z) : 0;
 if (!c || inTruck() || live().some(p => p.mode === 'foot' && hypot(p.x - TR.p.x, p.z - TR.p.z) < 60) || far < 80) {
  away = 0;
  return;
 }
 if (!away) {
  away = 0.01;
  G.say?.('The truck stays behind. Turn round now, or go on in ' + rideName(c), 6);
 }
 away += d;
 if (far > 170 && away > 5) {
  const o = {x: TR.p.x, z: TR.p.z, yaw: TR.yaw, k: TR.rig, look: {...TR.look}};
  setRide(c);
  parkRig(o.k, o.x, o.z, o.yaw, o.look);
  away = 0;
  save();
 }
}
/** at a new start: put the party back in the car they had */
export function startRide(k) {
 setRide(null);
 const r = k > 0 ? keptRide() : null;
 if (!r) return;
 const c = addCar(r.t, TR.p.x, TR.p.z, TR.yaw, {gang: r.g, fuel: Math.max(r.f || 0, 30)});
 if (!c) return;
 for (const u in r.u || {}) if (r.u[u]) c.fit(u);
 if (r.l?.paint) c.paint(r.l.paint, PNT[r.l.paint]);
 if (r.m) fitGun(c, r.m);
 setRide(c);
 c.on = true;
 let i = 0;
 for (const p of P)
  if (p.on) {
   p.seat = -1;
   p.mode = 'foot';
   if (i < c.seats.length) enterCar(p, c, i++);
   else {
    p.x = c.p.x + 2;
    p.z = c.p.z + 1;
    p.y = undefined;
   }
  }
}
