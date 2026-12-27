// What sticks out of the sides of the truck: blades on the wheel hubs, and pipes that blow fire while a front seat holds the horn.
import {V, G, sin, cos, hypot, abs, PI, min, max, rnd} from './core.js';
import * as Look from './look.js';
import {burst, puff} from './look.js';
import {ground} from './world.js';
import {TR} from './truck.js';
import {CARS} from './cars.js';
import {S} from './sound.js';
import {rumble} from './input.js';
import {M, noise} from './monsters.js';
import {P, hurt, hit1} from './players.js';
import {RA} from './raiders.js';
import {Kit} from './world.js';
const v = new V.Vector3(),
 w1 = new V.Vector3(),
 n0 = new V.Vector3();
let blades = null,
 pipes = null;
// one hub: a turned cone, three twisted blades with teeth filed into them, and a ring of bolts. It points out along +x
function hub() {
 const pos = [],
  tri = (a, b, c) => pos.push(...a, ...b, ...c),
  quad = (a, b, c, d) => {
   tri(a, b, c);
   tri(a, c, d);
  },
  N = 10,
  T = 0.007;
 for (let f = 0; f < 3; f++) {
  const at = (i, r, o) => {
    const t = i / N,
     a = (f * PI * 2) / 3 + t * 1.5;
    return [0.24 + t * 0.4, cos(a) * r - sin(a) * o, sin(a) * r + cos(a) * o];
   },
   R = i => {
    const t = i / N;
    return 0.27 * (1 - t * 0.8) + (i % 2 ? 0.032 : 0);
   };
  for (let i = 0; i < N; i++) {
   const r0 = 0.03,
    a = R(i),
    b = R(i + 1);
   quad(at(i, r0, T), at(i, a, T * 0.3), at(i + 1, b, T * 0.3), at(i + 1, r0, T));
   quad(at(i, r0, -T), at(i + 1, r0, -T), at(i + 1, b, -T * 0.3), at(i, a, -T * 0.3));
   quad(at(i, a, T * 0.3), at(i, a, -T * 0.3), at(i + 1, b, -T * 0.3), at(i + 1, b, T * 0.3));
  }
  quad(at(0, 0.03, T), at(0, 0.03, -T), at(0, R(0), -T * 0.3), at(0, R(0), T * 0.3));
 }
 const g = new V.BufferGeometry();
 g.setAttribute('position', new V.Float32BufferAttribute(pos, 3));
 g.computeVertexNormals();
 const uv = [];
 for (let i = 0; i < pos.length; i += 3) uv.push(pos[i] * 2, pos[i + 1] * 2 + pos[i + 2]);
 g.setAttribute('uv', new V.Float32BufferAttribute(uv, 2));
 return g;
}
function build() {
 const m = Look.M,
  fin = hub(),
  o = [];
 for (const w of TR.wheels) {
  const k = new Kit(),
   g = new V.Group();
  k.cyl(m.rust, 0.22, 0, 0, 0.15, 0.17, 0.1, 0, 0, PI / 2, 16);
  k.cyl(m.steel, 0.47, 0, 0, 0.066, 0.01, 0.42, 0, 0, -PI / 2, 12);
  k.cyl(m.dark, 0.275, 0, 0, 0.1, 0.085, 0.03, 0, 0, -PI / 2, 14);
  for (let i = 0; i < 5; i++) k.cyl(m.steel, 0.28, cos(i * 1.257) * 0.115, sin(i * 1.257) * 0.115, 0.014, 0.014, 0.03, 0, 0, PI / 2, 6);
  k.done(g);
  const q = new V.Mesh(fin, Look.M.steel);
  q.castShadow = true;
  g.add(q);
  w.s.add(g);
  o.push(g);
 }
 blades = o;
 // the pipes: up from the frame, along the sill, and out through a cut-off cone, two on each side, with a pilot burner
 const k = new Kit(),
  p = new V.Group();
 for (const s of [-1, 1])
  for (const z of PZ) {
   k.cyl(m.rust, s * 1.2, 0.92, z, 0.045, 0.045, 0.36, 0, 0, 0, 12);
   k.cyl(m.rust, s * 1.24, 1.1, z, 0.05, 0.05, 0.16, 0, 0, PI / 2, 12);
   k.cyl(m.dark, s * 1.34, 1.1, z, s > 0 ? 0.05 : 0.085, s > 0 ? 0.085 : 0.05, 0.12, 0, 0, -PI / 2, 14);
   k.cyl(m.steel, s * 1.2, 1.0, z, 0.056, 0.056, 0.03, 0, 0, 0, 12);
   k.cyl(m.steel, s * 1.34, 1.2, z, 0.012, 0.012, 0.1, 0, 0, 0.4 * s, 6);
  }
 for (const s of [-1, 1]) {
  k.cyl(m.rust, s * 1.2, 0.76, (PZ[0] + PZ[1]) / 2, 0.04, 0.04, PZ[1] - PZ[0] + 0.1, PI / 2, 0, 0, 10);
  k.rb(m.yellow, s * 1.2, 0.62, PZ[0] - 0.32, 0.12, 0.3, 0.2, 0.03);
 }
 k.done(p);
 TR.g.add(p);
 pipes = p;
}
const PZ = [0.35, 1.35];
G.sides = () => {
 if (!blades) build();
 for (const b of blades) b.visible = TR.up.hub > 0;
 pipes.visible = TR.up.pipes > 0;
};
let cut = 0,
 fire = 0,
 snd = 0;
export const FLAME = {
 get on() {
  return fire > 0;
 }
};
/** the horn is held in one of the front seats */
export const blow = (G.blow = p => {
 if (!(TR.up.pipes > 0) || TR.fuel < 1) return false;
 fire = 0.12;
 p.sc = max(p.sc || 0, 0.12);
 return true;
});
// the wild cars carry long spikes on their hubs. Wheel to wheel they eat tyres: yours, and in a car of your own theirs
const KEY = ['fl', 'fr', 'rl', 'rr'];
let sp = 0,
 told = 0;
const sparks = (a, b, y) => {
 burst(4, (a.x + b.x) / 2, y, (a.z + b.z) / 2, 3.2, {glow: 5, r: 1, gn: 0.6, b: 0.2, s: 0.028, g: 0, l: 0.45, gr: 6});
 S.crash?.(a.x, a.z, 0.16);
};
function spikes(d) {
 if ((sp -= d) > 0) return;
 sp = 0.15;
 for (const c of CARS) {
  const his = c.who[0]?.t === 'raider',
   mine = !!c.who[0] && !his;
  if (c.dead || !(his || mine) || abs(c.spd) < 4) continue;
  if (his && !TR.ghost && hypot(c.p.x - TR.p.x, c.p.z - TR.p.z) < 7.5)
   for (const w of c.wh) {
    if (w.off) continue;
    c.toWorld(w1.set(w.x + Math.sign(w.x) * 0.4, 0.42, w.z), w1);
    for (let i = 0; i < 4; i++) {
     const k = KEY[i];
     if (!(TR.parts[k] > 0)) continue;
     TR.toWorld(v.set((i % 2 ? 1 : -1) * 1.12, 0.56, i < 2 ? -2.3 : 3.3), v);
     if (hypot(v.x - w1.x, v.z - w1.z) > 0.62) continue;
     TR.hurt(k, 2.4, v);
     sparks(v, w1, w1.y);
     if (G.t - told > 25) {
      told = G.t;
      G.say?.('Their hub spikes are eating your tyre. Shake them off or ram them', 3);
     }
    }
   }
  for (const o of CARS)
   if (o !== c && !o.dead && (o.who[0]?.t === 'raider') !== his && o.who[0] && hypot(o.p.x - c.p.x, o.p.z - c.p.z) < 6)
    for (const w of c.wh) {
     if (w.off) continue;
     c.toWorld(w1.set(w.x + Math.sign(w.x) * 0.4, 0.42, w.z), w1);
     for (const q of o.wh) {
      if (q.off || q.hp <= 0) continue;
      o.toWorld(v.set(q.x, 0.4, q.z), v);
      if (hypot(v.x - w1.x, v.z - w1.z) < 0.55) {
       o.tyreHurt(q, 4);
       sparks(v, w1, w1.y);
      }
     }
    }
 }
}
export function stepSides(d) {
 cut -= d;
 spikes(d);
 if (TR.ghost) return;
 if (TR.up.hub > 0 && abs(TR.spd) > 3) {
  for (let i = 0; i < 4; i++) {
   const q = TR.wheels[i],
    sx = i % 2 ? 1 : -1;
   if (!q.g.visible) continue;
   TR.toWorld(v.set(sx * 1.5, 0.56, i < 2 ? -2.3 : 3.3), v);
   for (const c of CARS) {
    if (c.dead || hypot(c.p.x - v.x, c.p.z - v.z) > 3.4 || abs(c.p.y - v.y) > 1.6) continue;
    for (const w of c.wh) {
     if (w.off || w.hp <= 0) continue;
     c.toWorld(w1.set(w.x, 0.3, w.z), w1);
     if (hypot(w1.x - v.x, w1.z - v.z) > 0.85) continue;
     const b = w.hp;
     c.tyreHurt(w, 95 * d);
     if (rnd() < 0.6) burst(3, (v.x + w1.x) / 2, v.y, (v.z + w1.z) / 2, 3.4, {glow: 5, r: 1, gn: 0.6, b: 0.2, s: 0.03, g: 0, l: 0.5, gr: 6});
     if ((w.sn = (w.sn || 0) - d) < 0) {
      w.sn = 0.16;
      S.crash?.(v.x, v.z, 0.2);
      G.shake = max(G.shake, 0.1);
     }
     if (b >= 30 && w.hp < 30) G.say?.('The hub blades cut a tyre open', 2.5);
    }
   }
   if (cut < 0) {
    for (const m of [...M, ...RA]) {
     if (!m.b || m.s === 'dead' || m.s === 'off' || m.s === 'grab' || hypot(m.x - v.x, m.z - v.z) > 0.75) continue;
     cut = 0.35;
     n0.set(sx, 0, 0).applyQuaternion(TR.q);
     hit1(m, 75, n0.x * 5 + TR.v.x * 0.3, n0.z * 5 + TR.v.z * 0.3, true);
     S.thud(m.x, m.z, 1);
     rumble(P[0], 120, 0.4);
    }
    for (const p of P)
     if (p.on && p.mode === 'foot' && hypot(p.x - v.x, p.z - v.z) < 0.6) {
      cut = 0.8;
      hurt(p, 14, 6);
     }
   }
  }
 }
 if (fire <= 0) return;
 fire -= d;
 TR.fuel = max(0, TR.fuel - 0.9 * d);
 if ((snd -= d) < 0) {
  snd = 0.12;
  S.gun('flamer', TR.p.x, TR.p.z);
  noise(TR.p.x, TR.p.z, 60);
 }
 for (const s of [-1, 1])
  for (const z of PZ) {
   TR.toWorld(v.set(s * 1.42, 1.1, z), v);
   n0.set(s, 0.04, 0.12).normalize().applyQuaternion(TR.q);
   for (let i = 0; i < (rnd() < 0.5 ? 2 : 1); i++) {
    const u = 11 + rnd() * 7;
    puff(v.x, v.y, v.z, {
     vx: n0.x * u + TR.v.x + (rnd() - 0.5) * 2,
     vy: n0.y * u + 0.6 + rnd(),
     vz: n0.z * u + TR.v.z + (rnd() - 0.5) * 2,
     s: 0.06 + rnd() * 0.04,
     g: 1.7 + rnd() * 0.7,
     l: 0.3 + rnd() * 0.24,
     a: 0.42,
     r: 0.04,
     gn: 0.034,
     b: 0.03,
     heat: 0.72,
     cool: 3.4,
     dr: 1.6,
     gr: -1.6
    });
   }
   if (rnd() < 0.8)
    puff(v.x, v.y, v.z, {
     vx: n0.x * 15 + TR.v.x,
     vy: 0.5,
     vz: n0.z * 15 + TR.v.z,
     s: 0.03,
     g: 0.25,
     l: 0.14,
     glow: 1.5,
     r: 1,
     gn: 0.5,
     b: 0.12,
     dr: 1.5,
     st: 0.03
    });
  }
 if ((snd2 -= d) < 0) {
  snd2 = 0.1;
  for (const m of [...M, ...RA]) {
   if (!m.b || m.s === 'dead' || m.s === 'off') continue;
   TR.toLocal(w1.set(m.x, TR.p.y, m.z), w1);
   if (abs(w1.x) < 1.1 || abs(w1.x) > 5.2 || w1.z < -1.1 || w1.z > 2.9) continue;
   hit1(m, 17 * (1.2 - abs(w1.x) / 7), Math.sign(w1.x) * cos(TR.yaw) * 0.8, -Math.sign(w1.x) * sin(TR.yaw) * 0.8, false);
   if (rnd() < 0.12 && G.fires.length < 60) G.fires.push({x: m.x, y: ground(m.x, m.z), z: m.z, k: 0.45, l: 4 + rnd() * 3, hot: true});
  }
  for (const c of CARS) {
   if (c.dead || c.who.some(q => P.includes(q))) continue;
   TR.toLocal(w1.set(c.p.x, TR.p.y, c.p.z), w1);
   if (abs(w1.x) < 5 && w1.z > -2.6 && w1.z < 4.2) c.hurt?.(5.5, w1.set(c.p.x, c.p.y, c.p.z));
  }
  for (const p of P)
   if (p.on && p.mode === 'foot') {
    TR.toLocal(w1.set(p.x, TR.p.y, p.z), w1);
    if (abs(w1.x) > 1.1 && abs(w1.x) < 4 && w1.z > -0.6 && w1.z < 2.3) hurt(p, 5, 4);
   }
 }
}
let snd2 = 0;
