// The harpoon on the right side of the bed. The person standing there shoots a hook on a steel rope into a raider car
// and rips off a wheel or the driver, pulls a huge one off its feet, or drags a small one away.
import {V, G, sin, cos, atan2, hypot, min, max, abs, PI, clamp, lerp, ease, wrap, rnd} from './core.js';
import {scene, burst, puff} from './look.js';
import * as Look from './look.js';
import {ground, los} from './world.js';
import {TR} from './truck.js';
import {CARS} from './cars.js';
import {S} from './sound.js';
import {rumble} from './input.js';
import {M, hurtM, knockM, noise} from './monsters.js';
import {RA, yankDriver, hurtRaider} from './raiders.js';
import {note} from './gear.js';
const v3 = () => new V.Vector3(),
 PIV = new V.Vector3(1.14, 2.16, 2.62),
 REACH = 36,
 a = v3(),
 b = v3(),
 c = v3(),
 d0 = v3(),
 ZF = new V.Vector3(0, 0, 1),
 qa = new V.Quaternion(),
 HUGE = new Set(['brute', 'hauler']);
export const HP_ = {k: 'ready', t: 0, p: null, pos: v3(), vel: v3(), tg: null, yaw: 0, pitch: 0, used: 0};
const H = HP_;
// ---- the model ----
const mt = () => Look.M,
 mk = (geo, m, p) => {
  const o = new V.Mesh(geo, m);
  o.castShadow = true;
  p.add(o);
  return o;
 },
 cyl = (r0, r1, h, n = 10) => new V.CylinderGeometry(r0, r1, h, n);
const post = new V.Group(),
 head = new V.Group(),
 spear = new V.Group();
let rope = null;
function build() {
 const st = mt().steel,
  rs = mt().rust,
  dk = mt().dark;
 mk(cyl(0.035, 0.045, 0.62), rs, post).position.set(PIV.x, PIV.y - 0.33, PIV.z);
 mk(new V.BoxGeometry(0.2, 0.05, 0.24), st, post).position.set(PIV.x + 0.02, PIV.y - 0.64, PIV.z);
 for (const s of [-1, 1]) mk(new V.BoxGeometry(0.015, 0.16, 0.07), st, post).position.set(PIV.x + s * 0.065, PIV.y - 0.02, PIV.z);
 // the launcher: a tube in a frame, a drum of rope below, a crank and two handles behind
 mk(cyl(0.042, 0.042, 0.8, 14).rotateX(PI / 2), st, head).position.set(0, 0.03, -0.16);
 for (const z of [-0.5, -0.16, 0.16]) mk(new V.TorusGeometry(0.048, 0.01, 6, 14), rs, head).position.set(0, 0.03, z);
 const dr = mk(cyl(0.095, 0.095, 0.12, 18).rotateZ(PI / 2), rs, head);
 dr.position.set(0, -0.12, 0.02);
 for (const s of [-1, 1]) mk(cyl(0.125, 0.125, 0.012, 18).rotateZ(PI / 2), st, head).position.set(s * 0.066, -0.12, 0.02);
 const co = mk(new V.TorusGeometry(0.1, 0.014, 6, 18).rotateY(PI / 2), mt().wood || rs, head);
 co.position.set(-0.03, -0.12, 0.02);
 const c2 = mk(new V.TorusGeometry(0.1, 0.014, 6, 18).rotateY(PI / 2), mt().wood || rs, head);
 c2.position.set(0.02, -0.12, 0.02);
 mk(cyl(0.01, 0.01, 0.16, 6).rotateZ(PI / 2), st, head).position.set(0.13, -0.12, 0.02);
 mk(cyl(0.016, 0.016, 0.09, 8).rotateX(PI / 2), dk, head).position.set(0.2, -0.12, 0.06);
 for (const s of [-1, 1]) {
  mk(cyl(0.012, 0.012, 0.2, 6).rotateX(PI / 2.4), st, head).position.set(s * 0.05, 0.0, 0.33);
  mk(cyl(0.018, 0.018, 0.13, 8), dk, head).position.set(s * 0.05, -0.03, 0.44);
 }
 // the spear: shaft, point, two barbs that fold out
 mk(cyl(0.014, 0.014, 0.78, 8).rotateX(PI / 2), st, spear);
 mk(new V.ConeGeometry(0.034, 0.17, 4).rotateX(-PI / 2), st, spear).position.z = -0.46;
 for (const s of [-1, 1]) {
  const w = mk(new V.BoxGeometry(0.012, 0.014, 0.17), st, spear);
  w.position.set(s * 0.045, 0, -0.33);
  w.rotation.y = s * 0.5;
 }
 rope = new V.Mesh(cyl(0.011, 0.011, 1, 6).rotateX(PI / 2), mt().wood || rs);
 rope.frustumCulled = false;
 rope.castShadow = true;
 head.position.copy(PIV);
 TR.g.add(post, head);
 scene.add(rope, spear);
 H.built = true;
}
export function resetHarpoon() {
 H.k = 'ready';
 H.t = 0;
 H.tg = null;
 H.p = null;
 H.used = 0;
}
// ---- who gets it ----
// easy to aim: the hook goes for whatever is nearest to where you look
function pickTarget(p) {
 p.cam.getWorldPosition(a);
 p.cam.getWorldDirection(d0);
 let best = null,
  bs = 0.24;
 const tryT = (x, y, z, o, w = 1) => {
  b.set(x - a.x, y - a.y, z - a.z);
  const e = b.length();
  if (e > REACH || e < 2.4) return;
  const an = b.angleTo(d0) * w - min(0.09, 1.1 / e);
  if (an < bs && los(a.x, a.z, x, z)) {
   bs = an;
   best = o;
  }
 };
 for (const o of CARS) if (o.on !== false && !o.dead && o.who.some(r => r?.t === 'raider')) tryT(o.p.x, o.p.y + 0.3, o.p.z, {car: o});
 for (const m of M)
  if (m.b && (m.s === 'hunt' || m.s === 'idle' || m.s === 'stand' || m.s === 'stalk') && m.t !== 'watcher')
   tryT(m.x, ground(m.x, m.z) + 1.1, m.z, {m}, HUGE.has(m.t) ? 1 : 1.35);
 for (const r of RA) if (r.b && !r.car && !r.on && r.s !== 'dead' && r.s !== 'off' && r.s !== 'surrender') tryT(r.x, ground(r.x, r.z) + 1.1, r.z, {r}, 1.35);
 return best;
}
/** where on the car: high at the driver's side takes the driver, low takes the nearest wheel */
function part(o, p) {
 const near = [...o.wh]
  .filter(w => !w.off)
  .map(w => {
   o.toWorld(c.set(w.x, w.R0, w.z), c);
   return [c.distanceTo(H.pos), w];
  })
  .sort((x, y) => x[0] - y[0])[0];
 p.cam.getWorldPosition(a);
 p.cam.getWorldDirection(d0);
 b.copy(o.p).sub(a);
 const high = d0.y - b.y / b.length() > 0.035,
  dr = o.who[0];
 return dr && dr.b && (high || !near) ? {dr} : near ? {w: near[1]} : {};
}
function tpos(t, o) {
 if (t.car) {
  if (t.w) return t.car.toWorld(o.set(t.w.x, t.w.R0, t.w.z), o);
  if (t.dr) {
   const s = t.car.seats[0];
   return t.car.toWorld(o.set(s.x, s.y + 0.35, s.z), o);
  }
  return o.copy(t.car.p).setY(t.car.p.y + 0.2);
 }
 const q = t.m || t.r;
 return q.b ? o.copy(q.b.p[1]) : o.set(q.x, ground(q.x, q.z) + 1.1, q.z);
}
const alive = t => (t.car ? !t.car.dead || t.k0 : (t.m || t.r).b && !['off'].includes((t.m || t.r).s)),
 muz = o => TR.toWorld(o.set(PIV.x - sin(H.yaw) * 0.6 * cos(H.pitch), PIV.y + 0.04 + 0.6 * sin(H.pitch), PIV.z - cos(H.yaw) * 0.6 * cos(H.pitch)), o);
export function fireHarpoon(p) {
 if (H.k !== 'ready') {
  S.ui(0.7);
  return;
 }
 const t = pickTarget(p);
 H.p = p;
 H.tg = t;
 H.k = 'fly';
 H.t = 0;
 H.used++;
 muz(H.pos);
 p.cam.getWorldPosition(a);
 p.cam.getWorldDirection(d0);
 c.copy(a).addScaledVector(d0, 26);
 H.vel.copy(c).sub(H.pos).normalize().multiplyScalar(62);
 if (t?.car) Object.assign(t, part(t.car, p));
 S.noise(0.16, 900, 0.8, 0, 'lowpass', 160);
 S.metal(p.x, p.z, 0.9);
 S.noise(0.5, 2600, 0.25, 0, 'bandpass', 900, 0.03);
 rumble(p, 180, 0.9);
 p.kick = max(p.kick, 0.7);
 noise(p.x, p.z, 45);
 for (let i = 0; i < 8; i++)
  puff(H.pos.x, H.pos.y, H.pos.z, {
   vx: d0.x * (4 + rnd() * 4) + TR.v.x,
   vy: d0.y * 4 + rnd(),
   vz: d0.z * (4 + rnd() * 4) + TR.v.z,
   s: 0.07,
   g: 0.8,
   l: 0.5,
   a: 0.3,
   r: 0.4,
   gn: 0.39,
   b: 0.37,
   dr: 4
  });
}
// ---- the pull ----
function yank(t) {
 const p = H.p;
 muz(a);
 tpos(t, b);
 const dx = a.x - b.x,
  dz = a.z - b.z,
  l = hypot(dx, dz) || 1,
  ux = dx / l,
  uz = dz / l;
 G.shake = max(G.shake, 0.35);
 if (p) rumble(p, 320, 1);
 S.metal(b.x, b.z, 1.8);
 S.noise(0.3, 700, 0.7, 0, 'lowpass', 90);
 TR.shove(a.setY(TR.p.y + 0.4), -ux * 2600, 0, -uz * 2600);
 if (t.car) {
  const o = t.car;
  if (t.w && !t.w.off) {
   o.loseWheel(t.w);
   if (t.w.fl) {
    t.w.fl.v.x += ux * 7;
    t.w.fl.v.z += uz * 7;
    t.w.fl.v.y = 4.4;
   }
   o.shove(b, ux * o.K.m * 2.2, o.K.m * 0.9, uz * o.K.m * 2.2);
   o.w.y += (rnd() < 0.5 ? -1 : 1) * 1.6;
   o.hurt(16, b);
   if (p) note(p, 'Ripped a wheel off', 2.5);
  } else if (t.dr && o.who[0] === t.dr) {
   yankDriver(o, TR.v.x * 0.4 + ux * 7, TR.v.z * 0.4 + uz * 7);
   o.w.y += (rnd() < 0.5 ? -1 : 1) * 1.1;
   if (p) note(p, 'Pulled the driver out', 2.5);
  } else {
   o.shove(b, ux * o.K.m * 3, o.K.m * 0.5, uz * o.K.m * 3);
   o.hurt(22, b);
  }
 } else if (t.r) hurtRaider(t.r, 95, ux * 8, uz * 8, true, 3);
 else if (t.m) {
  const m = t.m;
  if (HUGE.has(m.t)) {
   hurtM(m, 120, ux * 2, uz * 2, true, 0.8);
   if (m.s !== 'dead') {
    m.wait = max(m.wait, 3);
    m.b?.flinch(ux * 3, uz * 3, 1.6);
    m.x += ux * 0.9;
    m.z += uz * 0.9;
    if (p) note(p, 'Hooked it. It is off balance', 2.5);
   }
  } else hurtM(m, 140, ux * 8, uz * 8, true, 3);
 }
 burst(10, b.x, b.y, b.z, 4, {s: 0.03, g: 0, l: 0.6, glow: 6, r: 1, gn: 0.6, b: 0.25, gr: 9, st: 0.02});
}
export function stepHarpoon(d) {
 if (!TR.up?.harp) return;
 H.t += d;
 if (H.k === 'ready') return;
 const t = H.tg && alive(H.tg) ? H.tg : null;
 if (H.k === 'fly') {
  if (t) {
   tpos(t, b);
   c.copy(b).sub(H.pos);
   const e = c.length();
   c.normalize();
   H.vel.lerp(c.multiplyScalar(62), min(1, d * 16));
   if (t.car) b.addScaledVector(t.car.v, 0);
   if (e < 62 * d + 0.5) {
    H.pos.copy(b);
    H.k = 'hook';
    H.t = 0;
    S.metal(b.x, b.z, 1.3);
    S.noise(0.12, 1800, 0.5, 0, 'bandpass', 500);
    if (H.p) rumble(H.p, 140, 0.8);
    if (t.car) t.car.hurt(4, b);
    return;
   }
  } else H.vel.y -= 9 * d;
  H.pos.addScaledVector(H.vel, d);
  muz(a);
  if (H.pos.y < ground(H.pos.x, H.pos.z) + 0.05 || H.pos.distanceTo(a) > REACH + 6 || H.t > 1.1) {
   if (H.pos.y < ground(H.pos.x, H.pos.z) + 0.1) burst(6, H.pos.x, H.pos.y + 0.1, H.pos.z, 2, {s: 0.1, g: 0.6, l: 0.6, a: 0.4, r: 0.35, gn: 0.3, b: 0.24});
   H.k = 'reel';
   H.t = 0;
   H.tg = null;
  }
  return;
 }
 if (H.k === 'hook') {
  if (!t) {
   H.k = 'reel';
   H.t = 0;
   return;
  }
  tpos(t, H.pos);
  muz(a);
  const e = a.distanceTo(H.pos);
  if ((H.sn = (H.sn || 0) - d) < 0) {
   H.sn = 0.16;
   S.tone(150 + H.t * 260, 190 + H.t * 280, 0.18, 0.1, 0, 'sawtooth', 900);
   if (H.p) rumble(H.p, 140, 0.35 + H.t * 0.5);
  }
  if (e > REACH + 14) {
   H.k = 'reel';
   H.t = 0;
   H.tg = null;
   S.metal(a.x, a.z, 0.8);
   return;
  }
  if (t.car && !t.car.dead) {
   const o = t.car,
    k = o.K.m * 2.4 * d;
   b.copy(a).sub(H.pos).setY(0).normalize();
   o.shove(H.pos, b.x * k, 0, b.z * k);
  }
  if (H.t > 0.6) {
   yank(t);
   H.k = 'reel';
   H.t = 0;
   H.tg = null;
  }
  return;
 }
 // back on the drum, with a rattle, then it is loaded again
 muz(a);
 const u = clamp(H.t / 1.5, 0, 1);
 H.pos.lerp(a, min(1, d * (2 + u * 7)));
 H.pos.y = max(H.pos.y, ground(H.pos.x, H.pos.z) + 0.06);
 if ((H.sn = (H.sn || 0) - d) < 0) {
  H.sn = 0.13;
  S.ratchet?.();
 }
 if (H.t > 2.6) {
  H.k = 'ready';
  H.t = 0;
  H.p = null;
  S.metal(a.x, a.z, 0.5);
 }
}
export function drawHarpoon(P, d) {
 const on = !!TR.up?.harp;
 if (!on) {
  if (H.built) {
   post.visible = head.visible = spear.visible = rope.visible = false;
  }
  return;
 }
 if (!H.built) build();
 post.visible = head.visible = spear.visible = true;
 const p = P.find(q => q.on && q.mode === 'seat' && q.seat === 3);
 let ty = H.k === 'ready' && !p ? PI * 0.86 : H.yaw,
  tp = p ? 0 : -0.12;
 if (H.k !== 'ready' && H.k !== 'reel') {
  a.copy(H.pos);
  TR.toLocal(a, b);
  b.sub(PIV);
  ty = atan2(-b.x, -b.z);
  tp = atan2(b.y, hypot(b.x, b.z));
 } else if (p) {
  p.cam.getWorldPosition(a);
  p.cam.getWorldDirection(d0);
  a.addScaledVector(d0, 14);
  TR.toLocal(a, b);
  b.sub(PIV);
  ty = atan2(-b.x, -b.z);
  tp = atan2(b.y, hypot(b.x, b.z));
 }
 H.yaw += wrap(ty - H.yaw) * ease(14, d);
 H.pitch = lerp(H.pitch, clamp(tp, -0.7, 0.7), ease(14, d));
 head.rotation.set(H.pitch, H.yaw, 0, 'YXZ');
 if (H.k === 'ready') {
  TR.g.updateMatrixWorld();
  head.localToWorld(spear.position.set(0, 0.03, -0.3));
  head.getWorldQuaternion(spear.quaternion);
  rope.visible = false;
 } else {
  muz(a);
  spear.position.copy(H.pos);
  b.copy(H.pos).sub(a);
  const l = b.length();
  if (l > 0.05) {
   spear.quaternion.setFromUnitVectors(ZF, c.copy(b).normalize().negate());
   rope.visible = true;
   rope.position.copy(a).addScaledVector(b, 0.5);
   rope.quaternion.setFromUnitVectors(ZF, c.negate());
   rope.scale.set(1, 1, l);
  } else rope.visible = false;
 }
}
