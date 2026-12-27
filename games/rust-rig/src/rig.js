// Hangs the truck's functions on TR, so the rest of the game talks to one object.
import {hypot, max} from './core.js';
import * as K from './truck.js';
const {TR} = K,
 v = TR.p.clone();
Object.assign(TR, {
 ev: K.ev,
 spots: K.spots || K.TR.spots,
 toWorld: K.toWorld,
 toLocal: K.toLocal,
 shove: K.shove,
 hurt: K.hurt,
 fix: K.fix,
 dent: K.dent,
 pushOut: K.pushOut,
 pushPoint: K.pushPoint,
 partNear: K.partNear,
 setUp: K.setUp,
 near(x, z, r) {
  if (TR.ghost) return false;
  K.toLocal(v.set(x, TR.p.y, z), v);
  return hypot(max(TR.x0 - v.x, 0, v.x - TR.x1), max(TR.z0 - v.z, 0, v.z - TR.z1)) < r;
 }
});
