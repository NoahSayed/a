// The infected. They share one step function; each kind has its own rules inside it.
import {wayIn, pull} from './doors.js';
import {V, G, T, sin, cos, atan2, hypot, min, max, abs, PI, floor, clamp, lerp, smooth, ease, wrap, rnd, pick} from './core.js';
import {ground, collide, los, route, inside, near, SPAWN, HOT, LAMPS, roadX, placeAt, WRK} from './world.js';
import {burst, puff, U} from './look.js';
import {makeBody} from './body.js';
import {makeBeast, kit, dress, CHUNKS, chunkPool} from './mutants.js';
import {ENG, TR, SEATS} from './truck.js';
import {S} from './sound.js';
import {rumble} from './input.js';
import {P, live, startGrab, hurt, knock, seatP, tally} from './players.js';
import {smash} from './breaks.js';
import {RA, hurtRaider} from './raiders.js';
import * as Cars from './cars.js';
import {truckHit} from './chase.js';
export const M = G.M;
const v1 = new V.Vector3(),
 v2 = new V.Vector3(),
 hA = new V.Vector3(),
 hB = new V.Vector3();
export const TY = {
 runner: {hp: 110, v: 5, r: 0.3, ph: 2.3, n: 7},
 crawler: {hp: 80, v: 3.7, r: 0.36, ph: 4.8, n: 3},
 watcher: {hp: 420, v: 6.2, r: 0.3, ph: 2.1, n: 1},
 brute: {hp: 1150, v: 4.3, r: 0.62, ph: 2.4, n: 1},
 lantern: {hp: 190, v: 2.1, r: 0.32, ph: 2.7, n: 1},
 caller: {hp: 130, v: 4.4, r: 0.3, ph: 2.6, n: 1},
 roofer: {hp: 150, v: 6.3, r: 0.36, ph: 2.3, n: 2},
 hauler: {hp: 1700, v: 2.5, r: 0.8, ph: 2, n: 1},
 stray: {hp: 62, v: 6.7, r: 0.28, ph: 2.5, n: 4},
 digger: {hp: 340, v: 3.5, r: 0.5, ph: 3.6, n: 1}
};
const HULK = m => m.t === 'brute' || m.t === 'hauler',
 BEAST = m => m.t === 'stray' || m.t === 'digger',
 CAP = 16,
 hub = p => p.mode === 'seat' || p.mode === 'move' || p.mode === 'car';
const pool = {};
export const poolInit = () => {
 for (const t in TY)
  pool[t] = Array.from({length: TY[t].n}, (_, i) => {
   const beast = t === 'stray' || t === 'digger',
    b = beast ? makeBeast(t) : makeBody(t, {look: t === 'runner' ? [0, 1, 2, 3, 1, 0, 2][i % 7] : 0});
   b.look = t === 'runner' ? [0, 1, 2, 3, 1, 0, 2][i % 7] : 0;
   kit(b, t);
   b.mesh.frustumCulled = true;
   b.mesh.boundingSphere = new V.Sphere(new V.Vector3(0, beast ? 0 : 0.2, 0), b.height * 0.95 + 0.5);
   b.far(true);
   b.far(false);
   b.show(false);
   return b;
  });
 chunkPool();
};
export function spawn(t, x, z, yaw = 0, s = 'idle', o = {}) {
 const m = {
  t,
  x,
  z,
  yaw,
  s,
  sw: 0,
  sign: t === 'hauler' ? 420 : 0,
  ang: rnd() * 6.28,
  air: 0,
  hp: TY[t].hp * (G.mod?.hp || 1),
  vx: 0,
  vz: 0,
  ph: rnd() * 6,
  spd: 0,
  lit: 0,
  goal: null,
  gt: 0,
  at: 0,
  jaw: 0,
  wait: 0,
  stuck: 0,
  side: 1,
  voice: rnd() * 3,
  bang: 0,
  seen: 0,
  age: 0,
  b: null,
  tgt: null,
  reach: 0,
  ...o
 };
 M.push(m);
 return m;
}
const used = () => {
  let n = 0;
  for (const m of M) if (m.b) n++;
  for (const o of RA) if (o.b) n++;
  return n;
 },
 eyeD = m => {
  let e = 1e9;
  for (const p of G.P) if (p.on) e = min(e, hypot(p.x - m.x, p.z - m.z));
  return e;
 };
const bind = m => {
  const none = !pool[m.t].some(q => !q.by);
  if (none || used() >= CAP) {
   /* somebody who hunts goes before those asleep far away */ let w = null,
    wd = eyeD(m) + (m.s === 'hunt' ? -18 : 4);
   for (const o of M)
    if (
     o.b &&
     (!none || o.t === m.t) &&
     (o.s !== 'idle' || eyeD(o) > 24 || m.s !== 'hunt') &&
     (o.s === 'idle' || o.s === 'dead' || (o.play && o.s === 'rag'))
    ) {
     const e = eyeD(o) + (o.s === 'dead' ? 25 : o.play ? 12 : 0);
     if (e > wd) {
      wd = e;
      w = o;
     }
    }
   if (!w) return false;
   drop(w);
   if (w.play && w.s === 'rag') w.s = 'idle';
   if (w.s === 'dead') w.s = 'off';
  }
  const a = pool[m.t],
   lk = (m.lk ??= floor((abs(sin(m.x * 12.9 + m.z * 7.82) * 4375.8) % 1) * 4)),
   b = a.find(q => !q.by && q.look === lk) || a.find(q => !q.by);
  if (!b) return false;
  b.by = m;
  m.b = b;
  b.show(true);
  b.anim({x: m.x, y: ground(m.x, m.z), z: m.z, yaw: m.yaw, crawl: m.t === 'crawler'});
  b.isFar = undefined;
  if (m.t === 'digger' && !m.dg) m.dg = {under: 1, up: 0, st: 'under', t: 0};
  return true;
 },
 drop = m => {
  if (m.b) {
   m.b.show(false);
   m.b.pin(11, null);
   m.b.by = null;
   if (m.b.kit?.earth) m.b.kit.earth.visible = false;
   m.b = null;
  }
 };
export function clearM() {
 for (const m of M) drop(m);
 M.length = 0;
 for (const c of CHUNKS) {
  c.on = 0;
  c.g.visible = false;
 }
 calmNow(34);
}
export const stageM = (a, b) => {
 for (const s of [...SPAWN, ...extra()]) if (-s.z >= a && -s.z < b) spawn(s.t, s.x, s.z, s.yaw, s.t === 'watcher' ? 'stalk' : 'idle', s.o);
};
/** a sound at x,z heard r metres away. Bangs (r 40 and up) scare strays, wake callers; diggers go for any of them */
export function noise(x, z, r) {
 if (G.yard) return;
 for (const m of M) {
  const e = hypot(m.x - x, m.z - z);
  if (e > r || m.s === 'dead' || m.s === 'off') continue;
  if (m.t === 'digger') {
   if (m.b && e < min(r, 46)) {
    m.goal = {x, z};
    m.gt = 9;
    m.lure = 6;
   }
   continue;
  }
  if (m.t === 'stray' && r >= 40 && e < 17 && m.s !== 'grab' && m.s !== 'rag' && !(m.brave > 0) && m.b) {
   m.s = 'flee';
   m.ft = 4 + rnd() * 3;
   m.brave = 13;
   m.fx = x;
   m.fz = z;
   S.stray(m.x, m.z, 1);
   continue;
  }
  if (m.t === 'caller') {
   if (m.b && (m.s === 'idle' || m.s === 'hunt') && !m.goal && (m.cd || 0) <= 0) {
    m.s = 'hunt';
    m.goal = {x, z};
    m.gt = 12;
   }
   continue;
  }
  if (m.s !== 'idle' && m.s !== 'hunt') continue;
  if (m.s === 'idle') {
   if (!m.b) continue;
   wake(m, false);
  }
  m.goal = {x, z};
  m.gt = 9;
 }
}
export function wake(m, loud) {
 m.s = 'hunt';
 m.gt = 9;
 if (loud) cry(m, 1);
 else cry(m, 0.8);
}
// each kind has its own voice
function cry(m, k) {
 const t = m.t;
 t === 'stray'
  ? S.stray(m.x, m.z, k >= 1 ? 2 : 0)
  : t === 'roofer'
    ? S.rasp(m.x, m.z, k * 1.3)
    : t === 'lantern'
      ? S.hum(m.x, m.z, k)
      : t === 'caller'
        ? S.gurgle(m.x, m.z)
        : t === 'hauler'
          ? (S.scream(m.x, m.z, 0.34 * k + 0.02), S.scrape(m.x, m.z))
          : k >= 1
            ? S.scream(m.x, m.z, t === 'brute' ? 0.5 : 1)
            : S.growl(m.x, m.z, k);
}
const blood = (m, n) => {
 const y = m.b.p[1].y;
 burst(n, m.x, y, m.z, 1.8, {s: 0.16, g: 0.7, l: 0.55, a: 0.55, r: 0.075, gn: 0.008, b: 0.006, up: 0.7, gr: 4});
};
export function hurtM(m, n, ix, iz, heavy, up = 1.6) {
 if (m.s === 'off' || !m.b || m.dg?.under > 0.6) return;
 if (m.cl > 0) m.cl = n > 30 ? 0 : max(0.01, m.cl - 0.5);
 const il = hypot(ix, iz) || 1,
  front = -(-sin(m.yaw) * ix - cos(m.yaw) * iz) / il; // 1 = hit from straight ahead
 if (m.t === 'hauler' && m.s !== 'dead') {
  if (m.sign > 0 && front > 0.3 && n < 400) {
   m.sign -= n;
   S.metal(m.x, m.z, 1.1);
   burst(6, m.x - (ix / il) * 0.7, m.b.p[1].y - 0.1, m.z - (iz / il) * 0.7, 3, {s: 0.06, g: 3, l: 0.3, a: 1, r: 1, gn: 0.6, b: 0.25, up: 0.8, gr: 6, glow: 1});
   m.b.flinch(ix, iz, 0.35);
   m.gt = 9;
   if (m.s === 'idle') m.s = 'hunt';
   if (m.sign <= 0) {
    S.metal(m.x, m.z, 1.7);
    m.b.flinch(ix, iz, 1.3);
    m.wait = 1.3;
   }
   return;
  }
  if (front < -0.2) n *= 1.7;
 }
 if (m.t === 'roofer' && m.air > 0.2 && m.s !== 'dead') {
  n *= 2.2;
  m.air = 0;
  m.lp = null;
  m.hp -= n;
  blood(m, 6);
  if (m.hp > 0) {
   S.rasp(m.x, m.z, 1.5);
   knockM(m, ix * 1.1, 1, iz * 1.1, 2.6);
   return;
  }
  m.hp += n;
 }
 if (m.t === 'roofer' && m.s === 'ride' && m.hp > n) {
  m.hp -= n;
  blood(m, 4);
  knockM(m, ix, 2.4, iz, 2);
  return;
 }
 if (m.t === 'caller' && m.s !== 'dead') {
  if (m.sw > 0.05 || heavy) n *= 1.9;
  if (m.sw > 0) {
   m.sw = 0;
   m.cd = 9;
   m.st = 'run';
   m.rt2 = 5;
   S.gurgle(m.x, m.z);
  }
 }
 if (m.play === 2) {
  m.play = 0;
  m.s = 'dead';
  m.age = 0;
  m.b.ragStart(ix * 0.5, 1.2, iz * 0.5);
  blood(m, 2);
  S.thud(m.x, m.z, 0.6);
  return;
 }
 if (m.play) {
  m.play = 0;
  m.rt = 0.1;
  n *= 2.5;
  S.scream(m.x, m.z, 0.7);
 }
 m.hp -= n;
 blood(m, heavy ? 7 : 2);
 S.thud(m.x, m.z, 0.6);
 const held = m.s === 'grab' || m.s === 'drag';
 if (m.s === 'idle' || m.s === 'hold' || m.s === 'lurk' || (m.s === 'stalk' && m.t !== 'watcher')) m.s = 'hunt';
 m.gt = 9;
 const big = HULK(m),
  f = hypot(ix, iz);
 if (m.hp <= 0 && m.s !== 'dead') {
  m.s = 'dead';
  m.age = 0;
  m.tgt = null;
  G.kills++;
  tally('k');
  if (m.t === 'lantern') {
   popLantern(m);
   ix *= 0.4;
   iz *= 0.4;
  }
  m.sw = 0;
  if (m.dg) m.dg.under = 0;
  m.b.ragStart(m.vx + ix * (big ? 0.35 : 0.8), big ? 0.4 : up, m.vz + iz * (big ? 0.35 : 0.8), {
   i: rnd() < 0.5 ? 1 : rnd() < 0.5 ? 3 : 6,
   x: ix * 0.9,
   y: 1.5,
   z: iz * 0.9
  });
  cry(m, 0.7);
  return;
 }
 if (m.s === 'dead') {
  m.b.ragStart(ix * 0.5, 1.2, iz * 0.5);
  return;
 }
 if (m.t === 'watcher') {
  m.b.flinch(ix, iz, 0.8);
  if (!held) flee(m);
  else {
   m.tgt = null;
   flee(m);
  }
  return;
 }
 if (!big && (held || (f > 3.4 && rnd() < 0.75))) knockM(m, ix * 0.75, up, iz * 0.75, heavy ? 1.5 : 1);
 else if (m.t === 'digger' && !held) m.b.flinch(ix, iz, 1);
 else {
  m.b.flinch(ix, iz, big ? 0.5 : 1);
  m.wait = max(m.wait, big ? 0.25 : 0.45);
  if (held && big) m.s = 'hunt';
 }
}
export function knockM(m, vx, vy, vz, t) {
 if (!m.b || m.s === 'dead' || m.s === 'off' || m.dg?.under > 0.6) return;
 m.lp = null;
 m.air = 0;
 if (m.dg) m.dg.up = 0;
 m.b.pin(11, null);
 m.s = 'rag';
 m.tgt = null;
 m.rt = t * (HULK(m) ? 0.8 : 1);
 m.b.ragStart(vx, vy, vz);
}
export function freeM(m, gone) {
 if (m.s === 'grab' || m.s === 'drag') {
  m.s = 'hunt';
  m.tgt = null;
  m.wait = 1.6;
  m.jaw = 0.3;
 }
 if (gone || m.t === 'watcher') flee(m);
}
// the watcher never dies easily: it leaves, and comes back later
function flee(m) {
 m.s = 'away';
 m.away = 24 + rnd() * 18;
 S.scream(m.x, m.z, 1.4);
 m.b.show(false);
 burst(10, m.x, ground(m.x, m.z) + 1.2, m.z, 0.7, {s: 0.7, g: 0.6, l: 1.2, a: 0.3, r: 0.02, gn: 0.022, b: 0.022});
}
const seesM = (p, m) => {
 const dx = m.x - p.x,
  dz = m.z - p.z,
  e = hypot(dx, dz);
 if (e > min(42, (G.vis || 60) * 0.9)) return false;
 if (abs(wrap(atan2(-dx, -dz) - p.wyaw)) > (p.view ? 0.62 : 0.7)) return false;
 return (p.lamp || e < 13 || U.flash.value > 0.1 || p.mode === 'seat') && los(p.x, p.z, m.x, m.z);
};
export const watched = m => P.some(p => p.on && p.mode !== 'dead' && p.mode !== 'down' && seesM(p, m));
export function moveTo(m, g, v, d) {
 if (!g) return 99;
 const to = route(m, g);
 let dx = to.x - m.x,
  dz = to.z - m.z,
  e = hypot(dx, dz);
 if (e < 0.12) return 0;
 dx /= e;
 dz /= e;
 if (m.stuck > 0) {
  m.stuck -= d;
  const s = m.side;
  [dx, dz] = [dx * 0.25 - dz * s, dz * 0.25 + dx * s];
 }
 for (const o of M)
  if (o !== m && o.b && o.s === 'hunt') {
   const ax = m.x - o.x,
    az = m.z - o.z,
    l = hypot(ax, az);
   if (l < 1 && l > 0.01) {
    dx += (ax / l) * 0.6;
    dz += (az / l) * 0.6;
   }
  }
 const ox = m.x,
  oz = m.z;
 m.x += dx * v * d;
 m.z += dz * v * d;
 const w = collide(m, TY[m.t].r);
 if (w?.brk && (HULK(m) || (w.brk.kind === 'pane' && m.s === 'hunt'))) smash(w.brk, dx * 4, dz * 4, HULK(m) ? 3 : 1);
 m.yaw += wrap(atan2(-dx, -dz) - m.yaw) * ease(8, d);
 const real = hypot(m.x - ox, m.z - oz);
 if (real < v * d * 0.35 && m.stuck <= 0) {
  m.stuck = 0.75;
  m.side = rnd() < 0.5 ? 1 : -1;
 }
 m.spd = v;
 return e;
}
const side = (i, o) => TR.toWorld(o.set(SEATS[i].out[0] * 1.02, 0, SEATS[i].out[1]), o);
// nobody stands inside anybody: monsters stop an arm's length from the player
const NOPUSH = new Set(['lurk', 'grab', 'drag', 'ride', 'rag', 'dead', 'away', 'off', 'stand']);
export function stepM(m, d) {
 if (lastT !== G.t) {
  lastT = G.t;
  stepHunt(d);
  stepChunks(d);
 }
 if (m.s === 'off') return;
 const Y = m.Y || TY[m.t];
 stepM1(m, d, Y);
 if (m.b && !NOPUSH.has(m.s) && m.t !== 'digger')
  for (const p of G.P) {
   if (!p.on || p.mode !== 'foot' || p.gr) continue;
   const x = m.x - p.x,
    z = m.z - p.z,
    e = hypot(x, z),
    r = Y.r + 0.6;
   if (e < r && abs((m.y ?? p.y ?? 0) - (p.y ?? 0)) < 1.6) {
    const k = e > 0.01 ? (r - e) / e : 0;
    m.x += e > 0.01 ? x * k : r;
    m.z += z * k;
   }
  }
 if (m.b) {
  const q = m.b;
  if (m.t !== 'digger' || m.dg) dress(q, m.t, m, d);
  m.lk = (m.lk || rnd() * 0.3) - d;
  if (m.lk < 0) {
   m.lk = 0.3;
   const f = eyeD(m) > (q.isFar ? 14 : 17);
   if (f !== q.isFar) {
    q.isFar = f;
    q.far(f);
   }
  }
 }
}
let lastT = -1;
// how far somebody stands above the ground: on a car, a crate, the bed
const high = p => (p.mode === 'foot' ? (p.y ?? 0) - ground(p.x, p.z) : 0);
// those with hands climb after you and pull you down; the others claw at your feet
function reachUp(m, p, e, d) {
 const h = high(p);
 if (h <= 1 || e > 2.6 || (!(m.cl > 0) && e > 1.45 && !(m.stuck > 0 && e < 2.4))) {
  m.cl = 0;
  return false;
 }
 m.yaw += wrap(atan2(-(p.x - m.x), -(p.z - m.z)) - m.yaw) * ease(9, d);
 m.reach = 1;
 m.spd = 0;
 if (m.cl > 0) {
  m.cl += d;
  m.yc = max(0, h - 0.95) * smooth(0.1, 1.1, m.cl);
  m.jaw = 0.9;
  if (e > 1.05) {
   const k = min(0.9 * d, e - 1.05) / e;
   m.x += (p.x - m.x) * k;
   m.z += (p.z - m.z) * k;
   collide(m, TY[m.t].r);
  }
  if (m.cl > 1.55) {
   m.cl = 0;
   m.at = 2.6;
   if (e < 2.1 && p.safe <= 0) {
    m.wait = 0.7;
    hurt(p, 9, 4);
    S.growl(m.x, m.z, 0.9);
    p.sc = 1;
    rumble(p, 500, 0.9);
    knock(p, (m.x - p.x) * 1.7, 1.7, (m.z - p.z) * 1.7, 1.1);
    G.say?.('It pulled you down', 2);
   }
  }
 } else if (m.at <= 0 && h < 2.6 && m.t !== 'crawler' && M.filter(o => o.cl > 0).length < 2 && (m.t === 'runner' || rnd() < 0.35)) {
  m.cl = 0.01;
  S.growl(m.x, m.z, 0.7);
  S.metal(m.x, m.z, 0.5);
 } else if (m.at <= 0) {
  m.at = 1.3 + rnd() * 0.6;
  m.jaw = 1;
  S.metal(m.x, m.z, 0.35);
  if (h < 1.7 && e < 1.7) {
   hurt(p, 6, 2);
   p.body.flinch(p.x - m.x, p.z - m.z, 0.6);
  }
 }
 pose(m, d);
 return true;
}
const layDown = m => {
 m.s = 'rag';
 m.rt = 1e9;
 m.age = 0;
 m.b.ragStart(rnd() - 0.5, 0.2, rnd() - 0.5, {i: 1, x: (rnd() - 0.5) * 3, y: 0, z: (rnd() - 0.5) * 3});
};
function stepM1(m, d, Y) {
 if (m.yc && !(m.cl > 0)) m.yc = max(0, m.yc - d * 5);
 if (!m.b) {
  let e = 1e9;
  for (const p of live()) e = min(e, hypot(p.x - m.x, p.z - m.z));
  if (e < (M.length > 40 ? 60 : 72) && m.s !== 'away') bind(m);
  if (m.s === 'away' && (m.away -= d) < 0) m.s = 'stalk';
  return;
 }
 m.wait -= d;
 m.at -= d;
 m.age += d;
 m.voice -= d;
 const spd0 = m.spd;
 m.spd = 0;
 let nearP = null,
  nd = 1e9;
 for (const p of live()) {
  if (p.mode === 'down') continue;
  const e = hypot(p.x - m.x, p.z - m.z);
  if (e < nd) {
   nd = e;
   nearP = p;
  }
 }
 if (nd > 95 && m.s !== 'grab' && m.s !== 'drag') {
  drop(m);
  if (m.play && m.s === 'rag') m.s = 'idle';
  else if (m.s === 'dead' || m.s === 'hunt' || m.s === 'dash' || m.s === 'rag' || m.s === 'hold' || m.s === 'flee' || m.s === 'ride') {
   m.s = 'off';
  }
  return;
 }
 // lying under the parked truck: story.js moves it, here it only crawls and looks
 if (m.s === 'lurk') {
  m.ph += m.spd2 * d * 4;
  m.b.anim({
   x: m.x,
   y: ground(m.x, m.z) - 0.04,
   z: m.z,
   yaw: m.yaw,
   ph: m.ph,
   spd: m.spd2,
   crawl: true,
   jaw: 0.25 + 0.2 * sin(G.t * 5),
   headRoll: 0.3 * sin(G.t * 1.7)
  });
  return;
 }
 // the truck hits whatever is in its way
 if (m.s !== 'dead' && m.s !== 'rag' && m.s !== 'grab' && m.s !== 'drag' && m.s !== 'away' && m.s !== 'ride' && !(m.air > 0.3) && !(m.dg?.under > 0.5)) {
  let v = TR.pushOut(m, Y.r),
   byCar = false;
  if (!v) {
   v = Cars.pushOutCars?.(m, Y.r);
   if (v && !('x' in v)) v = null;
   byCar = !!v;
  }
  if (v) {
   const s = hypot(v.x, v.z),
    into = byCar || (m.x - TR.p.x) * v.x + (m.z - TR.p.z) * v.z > 0;
   if (s > 3.6 && into) {
    const big = HULK(m);
    if (!byCar && big) {
     if ((m.rh || 0) > G.t) return;
     m.rh = G.t + 0.7;
     m.hp -= truckHit(m, v, true);
     blood(m, 8);
     m.b.flinch(v.x, v.z, 1.4);
     m.wait = max(m.wait, 1.1);
     m.s = m.s === 'idle' ? 'hunt' : m.s;
     m.gt = 20;
     if (m.hp <= 0) {
      m.hp = 1;
      hurtM(m, 5, v.x * 0.5, v.z * 0.5, true, 1.2);
     }
     return;
    }
    if (!byCar) {
     m.hp -= truckHit(m, v) * (m.ch ? 1.4 : 1);
     blood(m, 12);
     if (m.hp <= 0) {
      m.hp = 1;
      const f = TR.front?.fling || 1;
      hurtM(m, 5, v.x * 1.35 * f, v.z * 1.35 * f, true, (2.6 + s * 0.12) * f);
     } else knockM(m, v.x * 1.15 * (TR.front?.fling || 1), 2.8, v.z * 1.15 * (TR.front?.fling || 1), 2.2);
    } else {
     S.thud(m.x, m.z, 1.6);
     G.shake = max(G.shake, 0.45);
     for (const p of live()) if (p.seat >= 0) rumble(p, 200, 0.9);
     m.hp -= s * (big ? 22 : 17);
     blood(m, 10);
     if (m.hp <= 0) {
      m.hp = 1;
      hurtM(m, 5, v.x * 1.35, v.z * 1.35, true, 3.4);
     } else knockM(m, v.x * 1.15, 2.8, v.z * 1.15, 2.2);
    }
    return;
   }
  }
 }
 if (m.s === 'dead') {
  m.b.ragStep(d, TR.pushPoint);
  m.x = m.b.p[0].x;
  m.z = m.b.p[0].z;
  m.lift = 0;
  if (m.t === 'lantern') m.glow = max(0, 1 - m.age * 1.1);
  if (m.age > 45 && nd > 16) {
   drop(m);
   m.s = 'off';
  }
  return;
 }
 if (m.play && m.s === 'idle') layDown(m);
 // playing dead: it lies there like the others until somebody is close enough, or looks away
 if (m.play && m.s === 'rag') {
  m.b.ragStep(d, TR.pushPoint);
  m.x = m.b.p[0].x;
  m.z = m.b.p[0].z;
  if (m.play === 2 || m.age < 3) return;
  const p = nearP;
  if (!p || p.mode !== 'foot' || p.safe > 0) return;
  const away = abs(wrap(atan2(-(m.x - p.x), -(m.z - p.z)) - p.wyaw)) > 1.3;
  if (nd < 4.5 && !m.tw && !away && rnd() < d * 0.5) {
   m.tw = 1;
   m.b.ragStart(0, 0, 0, {i: rnd() < 0.5 ? 6 : 9, x: rnd() - 0.5, y: 1.7, z: rnd() - 0.5});
   S.gurgle(m.x, m.z);
  } // a hand moves: the only warning
  if (nd < (away ? 3.6 : 1.7)) {
   m.play = 0;
   m.rt = 0;
   S.sting();
   S.scream(m.x, m.z, 0.9);
   for (const q of live())
    if (q.mode === 'foot' && hypot(q.x - m.x, q.z - m.z) < 6) {
     q.sc = max(q.sc, 0.6);
     rumble(q, 260, 1);
    }
  }
  return;
 }
 // runs across the edge of the light and is gone
 if (m.s === 'dash') {
  if ((m.dt -= d) < 0 || moveTo(m, m.goal, TY.runner.v * 1.35, d) < 1.2) {
   if (nd < 11) {
    m.s = 'hunt';
    m.gt = 6;
   } else {
    drop(m);
    m.s = 'off';
   }
   return;
  }
  m.jaw = 0.2;
  pose(m, d);
  return;
 }
 if (m.s === 'rag') {
  m.b.ragStep(d, TR.pushPoint);
  m.x = m.b.p[0].x;
  m.z = m.b.p[0].z;
  if ((m.rt -= d) <= 0) {
   m.s = 'hunt';
   m.gt = 8;
   m.wait = 0.7;
   m.b.riseStart();
   collide(m, Y.r);
  }
  return;
 }
 if (m.s === 'away') {
  if ((m.away -= d) < 0) {
   const p = nearP;
   if (!p) {
    return;
   }
   for (let k = 0; k < 20; k++) {
    const a = rnd() * 6.28,
     r = 22 + rnd() * 10,
     x = p.x + cos(a) * r,
     z = p.z + sin(a) * r;
    if (inside(x, z) || -z < 345 || -z > 668) continue;
    m.x = x;
    m.z = z;
    if (watched(m)) continue;
    m.s = 'stalk';
    m.b.show(true);
    m.jaw = 0;
    break;
   }
   if (m.s === 'away') m.away = 4;
  }
  return;
 }
 if (m.s === 'grab') {
  poseGrab(m, d);
  return;
 }
 if (m.s === 'drag') {
  const p = m.tgt;
  if (!p?.dr) {
   m.s = 'hunt';
   return;
  }
  const a = p.dr.yaw + sin(m.age * 0.7) * 0.3;
  const ox = m.x,
   oz = m.z;
  m.x -= sin(a) * 1.7 * d;
  m.z -= cos(a) * 1.7 * d;
  const w = collide(m, 0.3);
  TR.pushOut(m, 0.4);
  if (w || hypot(m.x - ox, m.z - oz) < d * 0.4) p.dr.yaw += 1.6 * d;
  m.yaw = a + PI;
  m.ph += 3.6 * d;
  hB.set(m.x, ground(m.x, m.z) + 0.55, m.z);
  hB.x -= sin(m.yaw) * 0.42;
  hB.z -= cos(m.yaw) * 0.42;
  m.b.anim({x: m.x, y: ground(m.x, m.z), z: m.z, yaw: m.yaw, ph: -m.ph, spd: 1.7, lean: 0.55, handR: hB, handL: hB, jaw: 0.6});
  if (m.voice < 0) {
   m.voice = 1.2;
   S.growl(m.x, m.z);
  }
  return;
 }
 // ---- choosing what to do ----
 if (m.s === 'hold') {
  if (m.t !== 'digger' && nearP && nd > 19) moveTo(m, nearP, min(3, Y.v), d);
  if (nd < 8 || m.age > 25) m.s = 'hunt';
  m.jaw = 0.1;
  pose(m, d);
  return;
 }
 if (KIND[m.t] && KIND[m.t](m, d, nearP, nd)) return;
 if (m.t === 'watcher') {
  stepWatcher(m, d, nearP, nd);
  return;
 }
 let see = null,
  sd = 1e9;
 for (const p of live()) {
  if (p.mode === 'down' || p.mode === 'grab' || p.mode === 'drag') continue;
  const e = hypot(p.x - m.x, p.z - m.z),
   tr = p.mode === 'seat' || p.mode === 'move' || p.mode === 'car';
  const r = min((G.vis || 60) * 0.75, (tr ? (TR.on || TR.lights ? 32 : 14) : p.lamp ? 22 : p.cr ? 5.5 : 9) * haze() + (tr ? 0 : 0.9 * (1 - haze()) + 0.3));
  if (e > r || e >= sd || (p.safe > 1.2 && e < 3)) continue;
  if (!los(p.x, p.z, m.x, m.z)) continue;
  if (m.s === 'idle') {
   const lit = !tr && p.lamp && e < 16 && abs(wrap(atan2(-(m.x - p.x), -(m.z - p.z)) - p.wyaw)) < 0.3;
   if (lit) m.lit += d;
   if (!(lit && m.lit > 1) && e > (m.t === 'crawler' ? 4.2 : 2.7) && !(tr && e < 16)) continue;
  }
  see = p;
  sd = e;
 }
 if (m.s === 'idle') {
  m.lit = max(0, m.lit - d * 0.15);
  if (m.lit > 0.35 && nearP) m.yaw += wrap(atan2(-(nearP.x - m.x), -(nearP.z - m.z)) - m.yaw) * ease(5, d);
  if (see) {
   wake(m, true);
   if (sd < 9) {
    S.sting();
    see.sc = max(see.sc, 0.35);
   }
  }
  pose(m, d);
  return;
 }
 if (!HULK(m) && (!see || sd > 6)) {
  let r = null,
   rd = 13;
  for (const o of RA) {
   if (!o.b || o.s === 'dead' || o.s === 'off' || o.s === 'drive' || o.s === 'ride') continue;
   const e = hypot(o.x - m.x, o.z - m.z);
   if (e < rd && los(o.x, o.z, m.x, m.z)) {
    rd = e;
    r = o;
   }
  }
  if (r) {
   m.gt = 5;
   if (rd < 1.4) {
    if (m.at <= 0) {
     m.at = 1.3;
     m.reach = 1;
     m.jaw = 1;
     hurtRaider(r, 22, (r.x - m.x) * 2, (r.z - m.z) * 2, false);
     S.growl(m.x, m.z, 0.6);
    }
   } else moveTo(m, r, Y.v, d);
   pose(m, d);
   return;
  }
 }
 if (see) {
  m.goal = {x: see.x, z: see.z};
  m.gt = 7;
 }
 m.gt -= d;
 if (m.voice < 0) {
  m.voice = 1.6 + rnd() * 3;
  cry(m, 0.8);
  m.jaw = 1;
 }
 m.jaw = max(0.15, m.jaw - d * 0.9);
 if (m.wait > 0) {
  pose(m, d);
  return;
 }
 if (HULK(m)) {
  stepBrute(m, d, see, sd);
  pose(m, d);
  return;
 }
 // someone in the truck and it is slow: go for the doors
 if (see?.mode === 'car') {
  if (sd < 2.3) {
   m.reach = 1;
   m.yaw = atan2(-(see.x - m.x), -(see.z - m.z));
   if (m.at <= 0) {
    m.at = 1.2;
    const dr_ = see.car?.dr,
     op = !dr_ || see.cs > 1 || wayIn(dr_, see.cs);
    hurt(see, op ? 10 : 4, 4);
    if (dr_ && see.cs < 2 && !op) dr_.hurt(see.cs ? 'doorR' : 'doorL', 9);
    S.metal(m.x, m.z, 0.7);
    see.car?.hurt?.(3, v1.set(m.x, 1, m.z));
   }
  } else moveTo(m, see, Y.v, d);
  pose(m, d);
  return;
 }
 const seat = see && see.mode === 'seat' ? see.seat : -1;
 if (seat >= 0 && abs(TR.spd) < 3.2) {
  side(seat, v1);
  const e = hypot(v1.x - m.x, v1.z - m.z);
  if (e > 0.75) {
   goTruck(m, v1, Y.v, d);
   m.reach = 0.3;
  } else {
   m.yaw += wrap(atan2(-(see.x - m.x), -(see.z - m.z)) - m.yaw) * ease(10, d);
   m.reach = 1;
   m.bang -= d;
   if (m.bang < 0) {
    m.bang = 0.75 + rnd() * 0.5;
    const k = 'door' + (seat ? 'R' : 'L');
    if (seat < 2 && !wayIn(TR, seat) && rnd() < ((m.hits || 0) < 1 ? 0.45 : 0.3) && !TR.lock[seat]) {
     pull(TR, seat);
     m.hits = max(m.hits || 0, 2);
     m.bang = 0.8;
    } else if (seat < 2 && !wayIn(TR, seat)) {
     TR.hurt(k, TR.lock[seat] ? 6 : 9, v2.set(m.x, TR.p.y, m.z));
     S.metal(m.x, m.z, 0.9);
     G.shake = max(G.shake, 0.3);
     rumble(see, 120, 0.8);
     m.hits = (m.hits || 0) + 1;
     if (TR.up?.spikes) m.hp -= 13;
    } else {
     m.hits = 9;
     if (see.gcd > 0) {
      hurt(see, 5, 3);
      see.body.flinch(see.x - m.x, see.z - m.z, 0.8);
     }
    }
    if (
     (seat < 2 ? wayIn(TR, seat) && (m.hits > 2 + see.safe || m.hits >= 9) : m.hits > 3 + see.safe || m.hits >= 9) &&
     see.safe <= 0 &&
     see.gcd <= 0 &&
     G.gcd <= 0 &&
     !M.some(o => o !== m && (o.s === 'grab' || o.s === 'drag'))
    ) {
     m.hits = 0;
     if (startGrab(see, m, 'seat')) return;
    }
   }
  }
  pose(m, d);
  return;
 }
 if (see && seat < 0 && see.mode === 'foot') {
  if (reachUp(m, see, sd, d)) return;
 } else m.cl = 0;
 if (see && seat < 0 && see.mode === 'foot' && sd < 1.45 && m.at <= 0 && see.safe <= 0) {
  m.at = 1.5;
  const bh = abs(wrap(atan2(-(m.x - see.x), -(m.z - see.z)) - see.wyaw)) > 1.6;
  const can = see.gcd <= 0;
  if (can && m.t === 'crawler') startGrab(see, m, 'wiggle');
  else if (can && (see.calm <= 0 || (bh && rnd() < 0.6) || rnd() < 0.3)) startGrab(see, m, bh || rnd() < 0.4 ? 'match' : 'mash');
  else {
   hurt(see, 16, 7);
   S.growl(m.x, m.z, 0.5);
   m.jaw = 1;
   m.reach = 1;
   m.wait = 0.55;
   see.body.flinch(see.x - m.x, see.z - m.z, 1.2);
  }
  pose(m, d);
  return;
 }
 if (see && seat < 0 && m.t === 'runner' && sd > 3 && sd < 13 && crowd(m, see)) {
  orbit(m, see, d, 6.2, Y.v * 0.62);
  pose(m, d);
  return;
 }
 // lost them: look round the last place before giving up
 if (!see && m.gt <= 0 && (m.lost = (m.lost || 0) + 1) < 3 && m.goal) {
  const a = rnd() * 6.28;
  m.goal = {x: m.x + cos(a) * 6, z: m.z + sin(a) * 6};
  m.gt = 2.6;
  pose(m, d);
  return;
 }
 if (see) m.lost = 0;
 if (!see && m.gt <= 0) {
  m.lost = 0;
  m.goal = null;
  m.s = 'idle';
  m.lit = 0;
  pose(m, d);
  return;
 }
 if (m.goal) {
  const v = Y.v * (m.t === 'runner' ? 0.8 + 0.3 * sin(m.ph * 0.5) + 0.1 * sin(m.ph * 1.7) : 1) * (see ? 1 : 0.7);
  m.reach = lerp(m.reach, see && sd < 5 ? 0.9 : 0.15, ease(4, d));
  let g = m.goal;
  if (see && sd > 4.5 && m.ang !== undefined) {
   const q = ((m.ang % 2) - 1) * min((sd - 4) * 0.5, 7),
    k = q / sd,
    x = see.x + (see.z - m.z) * k,
    z = see.z - (see.x - m.x) * k;
   if (inside(x, z) === inside(see.x, see.z)) g = {x, z};
  }
  if (moveTo(m, g, v, d) < 0.5 && !see) m.gt = min(m.gt, 1);
 }
 pose(m, d);
}
// walk round the truck instead of through it
function goTruck(m, t, v, d) {
 const a = TR.toLocal(v2.set(m.x, TR.p.y, m.z), v2),
  ax = a.x,
  az = a.z,
  b = TR.toLocal(hA.set(t.x, TR.p.y, t.z), hA),
  bx = b.x,
  bz = b.z;
 let g = {x: t.x, z: t.z};
 if ((ax * bx < 0 && abs(ax) > 0.2 && az > TR.z0 - 0.6 && az < TR.z1 + 0.6) || (ax * bx < 0 && (az <= TR.z0 - 0.6 || az >= TR.z1 + 0.6) && abs(ax) < 1.8)) {
  const end = az < 1 ? TR.z0 - 1 : TR.z1 + 1,
   w = TR.toWorld(hA.set((abs(az - end) < 0.6 ? Math.sign(bx) : Math.sign(ax) || 1) * 1.9, 0, end), hA);
  g = {x: w.x, z: w.z};
 }
 moveTo(m, g, v, d);
}
function stepBrute(m, d, see, sd) {
 const hl = m.t === 'hauler',
  RC = hl ? 3.7 : 2.7;
 if (hl) {
  if (haulerThrow(m, d, see, sd)) return;
  m.lift = m.wind > 0 ? smooth(0.95, 0.4, m.wind) : max(0, min(1, m.lift || 0) - d * 2);
  if (m.sl > 0) {
   m.sl -= d;
   m.lift = 2;
  }
 }
 const tr = TR.near(m.x, m.z, hl ? 3 : 2.4),
  hunt = live().some(p => p.mode === 'seat');
 m.reach = max(0, m.reach - d * 1.5);
 if (m.wind > 0) {
  m.wind -= d;
  m.reach = 1;
  m.jaw = 1;
  if (m.wind <= 0) {
   if (hl) {
    m.sl = 0.4;
    S.scrape(m.x, m.z, 1.4);
    puff(m.x - sin(m.yaw) * 2.6, ground(m.x, m.z) + 0.2, m.z - cos(m.yaw) * 2.6, {s: 1.4, g: 1.4, l: 1.1, a: 0.4, r: 0.2, gn: 0.17, b: 0.13});
   }
   const fx = -sin(m.yaw),
    fz = -cos(m.yaw);
   G.shake = max(G.shake, 0.8);
   if (tr) {
    TR.shove(v1.set(m.x + fx, TR.p.y + 0.4, m.z + fz), fx * 3600, 1300, fz * 3600);
    const c = v1.set(m.x + fx * 1.2, TR.p.y + 0.2, m.z + fz * 1.2);
    TR.dent(c, 0.16);
    for (const n of TR.partNear(m.x, m.z)) if (n.part && TR.parts[n.part] !== undefined) TR.hurt(n.part, 24, c);
    TR.hurt(pick(['engine', 'doorL', 'doorR', 'glass', 'lampL', 'lampR', 'fl', 'fr', 'rl', 'rr']), 20, c);
    S.metal(m.x, m.z, 1.6);
    for (const p of live())
     if (p.seat >= 0) {
      rumble(p, 350, 1);
      if (p.seat > 1 && rnd() < 0.4 && p.mode === 'seat') knock(p, fx * 5, 3.4, fz * 5, 1.5);
     }
   }
   for (const p of live())
    if (p.mode === 'foot') {
     const dx = p.x - m.x,
      dz = p.z - m.z,
      e = hypot(dx, dz);
     if (e < RC && p.safe <= 0 && dx * fx + dz * fz > e * 0.35) {
      hurt(p, 34, 10);
      p.sc = 1;
      if (p.mode === 'foot') knock(p, fx * 8.5, 4.2, fz * 8.5, 1.9);
     }
    }
   near(m.z - 3, m.z + 3, w => {
    if (w.brk && hypot(w.x - m.x - fx * 1.2, w.z - m.z - fz * 1.2) < 1.9) smash(w.brk, fx * 6, fz * 6, 3);
   });
   m.wait = 0.9;
   m.at = 2.2;
  }
  return;
 }
 if (m.at <= 0 && ((tr && hunt) || (see && sd < (hl ? 3.3 : 2.4) && see.mode === 'foot'))) {
  m.wind = hl ? 1.05 : 0.75;
  const x = tr && hunt ? TR.p.x : see.x,
   z = tr && hunt ? TR.p.z : see.z;
  m.yaw = atan2(-(x - m.x), -(z - m.z));
  S.scream(m.x, m.z, hl ? 0.3 : 0.42);
  return;
 }
 const g = see || (hunt ? {x: TR.p.x, z: TR.p.z} : m.goal);
 if (g) {
  m.gt = 5;
  const v = Y_(m).v * (hypot(g.x - m.x, g.z - m.z) > 14 ? 1.75 : 1);
  moveTo(m, g, v, d);
  m.stp = (m.stp || 0) + v * d;
  if (m.stp > 1.7) {
   m.stp = 0;
   S.thud(m.x, m.z, 1.3);
   if (hl) S.scrape(m.x, m.z, 0.9);
   G.shake = max(G.shake, 0.16 * S.at(m.x, m.z)[0] * 2);
  }
 }
}
function stepWatcher(m, d, p, nd) {
 const w = watched(m),
  t = p;
 if (!t) {
  pose(m, d);
  return;
 }
 m.look = w;
 if (w) {
  m.seen += d;
  m.jaw = lerp(m.jaw, nd < 8 ? 1 : 0.2, ease(1.5, d));
  m.fr = true;
  m.b.flush?.();
  if (nd < 15 && t.lamp && abs(wrap(atan2(-(m.x - t.x), -(m.z - t.z)) - t.wyaw)) < 0.17) {
   m.glare = (m.glare || 0) + d;
   m.jaw = min(1, m.glare / 2.4);
   if (m.glare > 2.4) {
    m.glare = 0;
    flee(m);
    return;
   }
  } else m.glare = max(0, (m.glare || 0) - d);
  if (!m.told && nd < 34) {
   m.told = true;
   S.sting();
   t.sc = max(t.sc, 0.3);
   G.onWatcher?.();
  }
  if (m.seen > 6 && nd > 12) {
   m.seen = 0;
   m.fr = false;
  } else return;
 }
 m.seen = max(0, m.seen - d * 0.5);
 if (t.mode === 'seat' || t.mode === 'move') {
  if (nd > 9) moveTo(m, t, 2.4, d);
  pose(m, d);
  return;
 }
 if (nd < 1.75 && t.safe <= 0 && t.gcd <= 0 && t.mode === 'foot') {
  const bh = abs(wrap(atan2(-(m.x - t.x), -(m.z - t.z)) - t.wyaw)) > 1.2;
  if (startGrab(t, m, bh && rnd() < 0.5 ? 'match' : 'still')) return;
 }
 moveTo(m, t, TY.watcher.v * (nd < 9 ? 0.55 : 1) * (t.calm > 0 ? 0.45 : 1), d);
 if (rnd() < d * 0.35) S.step(m.x, m.z, 'dirt', 1.6);
 pose(m, d);
}
function pose(m, d) {
 if (BEAST(m) || m.t === 'roofer') {
  pose4(m, d);
  return;
 }
 m.ph += m.spd * d * TY[m.t].ph;
 const idle = m.s === 'idle' || m.spd < 0.1;
 m.b.anim({
  x: m.x,
  y: ground(m.x, m.z) + (inside(m.x, m.z) ? 0.05 : 0) + (m.yc || 0),
  z: m.z,
  yaw: m.yaw,
  ph: m.ph,
  spd: m.spd,
  reach: m.reach,
  jaw: m.jaw,
  crawl: m.t === 'crawler',
  lean: m.t === 'caller' ? -0.12 * m.sw : m.t === 'lantern' ? 0.16 : m.t === 'runner' ? (idle ? 0.18 : 0.32) : HULK(m) ? 0.25 : 0.05,
  headRoll: idle ? 0 : 0.18 * sin(m.ph * 1.3),
  headYaw: 0,
  twist: idle ? 0 : 0.14 * sin(m.ph)
 });
}
// face to face
function poseGrab(m, d) {
 const p = m.tgt;
 if (!p?.gr) {
  m.s = 'hunt';
  return;
 }
 const g = p.gr,
  c = p.cam.position,
  b = m.b;
 if (m.voice < 0) {
  m.voice = 0.55 + rnd() * 0.5;
  if (g.k !== 'still') S.growl(m.x, m.z, 0.6);
 }
 if (p.seat >= 0) {
  side(p.seat, v1);
  m.x = v1.x;
  m.z = v1.z;
  const lean = TR.toWorld(
   v2.set(SEATS[p.seat].eye[0] + (SEATS[p.seat].out[0] > 0 ? 0.56 : -0.56), SEATS[p.seat].eye[1] - 0.04, SEATS[p.seat].eye[2] - 0.05),
   v2
  );
  const a = atan2(-(c.x - lean.x), -(c.z - lean.z));
  m.yaw = a;
  hA.copy(c);
  hA.y -= 0.25;
  hB.copy(hA);
  b.anim({x: m.x, y: ground(m.x, m.z), z: m.z, yaw: a, lean: 0.35, handL: hA, handR: hB, jaw: 0.65 + 0.35 * sin(G.t * 17), headRoll: 0.25 * sin(G.t * 9)});
  snap(b, lean);
  return;
 }
 const a = (g.a ??= atan2(-(m.x - p.x), -(m.z - p.z)));
 if (g.k === 'wiggle' && BEAST(m)) {
  const dg = m.t === 'digger',
   q = (dg ? 1.5 : 0.95) + 0.06 * sin(G.t * 13);
  m.x = p.x - sin(p.yaw) * q;
  m.z = p.z - cos(p.yaw) * q;
  m.yaw = p.yaw + PI;
  if (dg) {
   m.dg.st = 'hold';
   m.dg.under = lerp(m.dg.under, 0.3, ease(8, d));
   m.dg.up = 0.35 + 0.08 * sin(G.t * 9);
  }
  b.anim({
   x: m.x,
   y: ground(m.x, m.z),
   z: m.z,
   yaw: m.yaw + 0.16 * sin(G.t * 11),
   ph: (m.ph += 6 * d),
   spd: 0.4,
   jaw: 0.35 + 0.3 * sin(G.t * 15),
   reach: dg ? 0.9 : 0.5,
   up: dg ? m.dg.up : 0,
   down: dg ? 0.45 : 0,
   headPitch: -0.1 + 0.2 * sin(G.t * 17),
   headYaw: 0.3 * sin(G.t * 14),
   crouch: 0.6,
   d
  });
  if (dg && rnd() < d * 9) earth(m, 0.7);
  return;
 }
 if (g.k === 'wiggle') {
  m.x = p.x - sin(p.yaw) * 1.25;
  m.z = p.z - cos(p.yaw) * 1.25;
  m.yaw = p.yaw + PI;
  m.ph += 5 * d;
  hA.set(p.x - sin(p.yaw) * 0.55 - cos(p.yaw) * 0.1, ground(p.x, p.z) + 0.16, p.z - cos(p.yaw) * 0.55 + sin(p.yaw) * 0.1);
  hB.copy(hA);
  b.anim({x: m.x, y: ground(m.x, m.z), z: m.z, yaw: m.yaw, ph: m.ph, spd: 1, crawl: true, handL: hA, handR: hB, jaw: 0.6 + 0.4 * sin(G.t * 15)});
  return;
 }
 const still = g.k === 'still',
  dist = still ? lerp(0.95, 0.52, smooth(0, 2.4, g.t)) : 0.55 + 0.05 * sin(G.t * 13);
 m.x = p.x - sin(a) * (dist + 0.25);
 m.z = p.z - cos(a) * (dist + 0.25);
 m.yaw = a + PI;
 v2.set(p.x - sin(a) * dist, c.y + (still ? 0.02 : -0.02) + (still ? 0 : 0.03 * sin(G.t * 19)), p.z - cos(a) * dist);
 if (still) {
  hA.set(m.x, ground(m.x, m.z) + 0.7, m.z);
  b.anim({x: m.x, y: ground(m.x, m.z), z: m.z, yaw: m.yaw, lean: 0.75, jaw: smooth(1, 3, g.t) * 0.9, headRoll: 0.55 * sin(G.t * 0.9)});
 } else {
  hA.set(p.x - sin(a) * 0.12 - cos(a) * 0.2, c.y - 0.3, p.z - cos(a) * 0.12 + sin(a) * 0.2);
  hB.set(p.x - sin(a) * 0.12 + cos(a) * 0.2, c.y - 0.3, p.z - cos(a) * 0.12 - sin(a) * 0.2);
  b.anim({x: m.x, y: ground(m.x, m.z), z: m.z, yaw: m.yaw, lean: 0.3, handL: hB, handR: hA, jaw: 0.7 + 0.3 * sin(G.t * 21), headRoll: 0.2 * sin(G.t * 15)});
 }
 snap(b, v2);
}
export const snap = (b, h) => {
 v1.subVectors(h, b.p[2]);
 for (const q of b.p) q.add(v1);
 b.flush();
};

const Y_ = m => TY[m.t],
 earth = (m, k) =>
  burst(Math.ceil(6 * k), m.x, ground(m.x, m.z) + 0.15, m.z, 2.2 * k, {s: 0.45, g: 1, l: 0.9, a: 0.6, r: 0.2, gn: 0.15, b: 0.09, up: 1.5, gr: 6});
// ---------------------------------------------------------------- the four-legged and the roofer
function pose4(m, d) {
 const Y = TY[m.t];
 m.ph += m.spd * d * Y.ph;
 const gy = ground(m.x, m.z) + (inside(m.x, m.z) ? 0.05 : 0),
  a = {x: m.x, y: m.y0 ?? gy, z: m.z, yaw: m.yaw, ph: m.ph, spd: m.spd, reach: m.snapT > 0 ? 1 : 0, jaw: m.jaw, d};
 if (m.t === 'roofer') {
  m.b.anim({...a, quad: true, air: m.air, cling: m.s === 'ride' ? 1 : 0, reach: m.air > 0.5 ? 0.5 : m.reach > 0.8 ? m.reach * 0.6 : 0, headYaw: m.hy || 0});
  return;
 }
 if (m.t === 'stray') {
  a.crouch = m.cr || 0;
  a.lie = m.s === 'idle' ? 0.0 : 0;
  a.headPitch = m.s === 'idle' ? -0.5 : m.cr > 0.3 ? -0.3 : 0;
  a.reach = m.snapT > 0 ? sin(min(1, m.snapT / 0.3) * PI) : 0;
  m.b.anim(a);
  return;
 }
 const q = m.dg;
 a.up = q.up;
 a.down = q.under * 1.15;
 a.reach = 0;
 a.jaw = max(m.jaw, q.up * 0.7);
 m.b.mesh.visible = q.under < 0.97;
 m.b.anim(a);
}
const legal = (x, z) => (-z > 345 || -z < -460 ? false : abs(x - roadX(-z)) > 5 && !inside(x, z)); // sand it can dig through
const foes = m => {
 let a = null,
  e = 1e9;
 for (const p of live()) {
  if (p.mode !== 'foot') continue;
  const q = hypot(p.x - m.x, p.z - m.z);
  if (q < e) {
   e = q;
   a = p;
  }
 }
 return [a, e];
};
// where others press in already, wait your turn
const crowd = (m, p) => {
 let n = 0,
  k = 0;
 for (const o of M)
  if (o !== m && o.b && o.s === 'hunt' && !HULK(o) && o.t === m.t) {
   const e = hypot(o.x - p.x, o.z - p.z);
   if (e < 14) k++;
   if (e < hypot(m.x - p.x, m.z - p.z) - 0.2) n++;
  }
 return k > 0 && n >= (live().length > 2 ? 2 : 1) + (p.calm <= 0 ? 1 : 0);
};
function orbit(m, p, d, r, v) {
 m.od ??= rnd() < 0.5 ? 1 : -1;
 const a = atan2(m.x - p.x, m.z - p.z) + m.od * 0.75;
 m.goal = {x: p.x + sin(a) * r, z: p.z + cos(a) * r};
 m.gt = 6;
 const w = hypot(m.x - p.x, m.z - p.z) < r - 1.2 ? v * 1.15 : v;
 if (moveTo(m, m.goal, w, d) < 0.4 || m.stuck > 0.7) m.od *= -1;
}
// thick air hides people from them too: 1 on a clear night, about a quarter in heavy fog
const haze = () => clamp((G.vis || 44) / 40, 0.24, 1);
const canSee = (m, p, r) => {
 r *= haze();
 const tr = hub(p),
  e = hypot(p.x - m.x, p.z - m.z);
 return (
  e <
   min(
    (G.vis || 60) * 0.75,
    tr ? (TR.on || TR.lights ? r * (TR.on ? 0.85 + 0.35 * ENG[TR.eng].loud : 1) : r * 0.6) : p.lamp ? r : max(2.4, p.cr ? r * 0.3 : r * 0.5)
   ) && los(p.x, p.z, m.x, m.z)
 );
};
const KIND = {
 // ---- strays: circle, one goes in, the rest close the ring
 stray(m, d, p, nd) {
  m.brave = (m.brave || 0) - d;
  m.snapT = (m.snapT || 0) - d;
  m.jaw = max(0.12, m.jaw - d * 2);
  const pack = M.filter(o => o.t === 'stray' && o.b && o.s !== 'dead' && o.s !== 'off');
  if (m.s === 'flee') {
   m.ft -= d;
   const a = atan2(m.x - m.fx, m.z - m.fz);
   moveTo(m, {x: m.x + sin(a) * 6, z: m.z + cos(a) * 6}, TY.stray.v * 1.1, d);
   m.cr = 0;
   if (m.ft < 0) ((m.s = pack.length < 2 ? 'idle' : 'hunt'), (m.gt = 8));
   pose(m, d);
   return true;
  }
  if (m.s === 'idle') {
   m.cr = 0.35;
   if (p && (canSee(m, p, 17) || nd < 5)) {
    for (const o of pack)
     if (hypot(o.x - m.x, o.z - m.z) < 24) {
      o.s = 'hunt';
      o.gt = 14;
      o.wait = rnd() * 0.8;
     }
    S.stray(m.x, m.z, 2);
    S.stray(m.x, m.z, 0);
   } else if (m.voice < 0) {
    m.voice = 5 + rnd() * 8;
    S.stray(m.x, m.z, 0);
   }
   pose(m, d);
   return true;
  }
  const [f, e] = foes(m);
  if (m.voice < 0) {
   m.voice = 1.4 + rnd() * 2.4;
   S.stray(m.x, m.z, e < 6 && rnd() < 0.5 ? 2 : 0);
   m.jaw = 0.6;
  }
  if (!f) {
   // everyone is in the truck: worry the tyres, then lose interest
   m.gt -= d;
   const w = p && hub(p) ? p : null;
   if (w && m.gt > 0 && abs(TR.spd) < 9 && !w.car) {
    const h = TR.toWorld(hA.set((m.ang > 3.1 ? 1 : -1) * 1.7, 0, m.ang % 2 > 1 ? -2.4 : 2.6), hA);
    if (moveTo(m, {x: h.x, z: h.z}, TY.stray.v, d) < 0.9 && m.at <= 0 && abs(TR.spd) < 3) {
     m.at = 1.4 + rnd();
     m.snapT = 0.3;
     m.jaw = 1;
     S.stray(m.x, m.z, 2);
     const k = (m.ang % 2 > 1 ? 'f' : 'r') + (m.ang > 3.1 ? 'r' : 'l');
     if (TR.parts[k] !== undefined) TR.hurt(k, 3, v2.set(m.x, TR.p.y, m.z));
    }
   } else if (m.gt <= 0) {
    m.s = 'idle';
    m.goal = null;
   }
   pose(m, d);
   return true;
  }
  const sees = canSee(m, f, 24) || e < 4;
  if (sees) {
   m.gt = 9;
   m.goal = {x: f.x, z: f.z};
  } else if ((m.gt -= d) <= 0) {
   m.s = 'idle';
   pose(m, d);
   return true;
  }
  if (m.wait > 0) {
   m.cr = 0.8;
   m.yaw += wrap(atan2(-(f.x - m.x), -(f.z - m.z)) - m.yaw) * ease(6, d);
   pose(m, d);
   return true;
  }
  if (!sees) {
   moveTo(m, m.goal, TY.stray.v * 0.6, d);
   pose(m, d);
   return true;
  }
  if (e > 12) {
   m.cr = 0;
   moveTo(m, f, TY.stray.v, d);
   pose(m, d);
   return true;
  }
  // whose turn is it
  const go = pack.filter(o => o.rush > 0).length,
   mx = pack.length < 2 ? 1 : live().length > 2 ? 2 : 1;
  if (!(m.rush > 0) && m.at <= 0 && go < mx && f.safe <= 0 && high(f) < 1 && rnd() < d * (pack.length > 1 ? 0.9 : 0.45)) {
   m.rush = 2.6;
   S.stray(m.x, m.z, 2);
  }
  if (m.rush > 0) {
   m.rush -= d;
   m.cr = e > 3 ? 0.1 : 0.5;
   moveTo(m, f, TY.stray.v * 1.05, d);
   if (e < 1.25) {
    m.rush = 0;
    m.at = 2.4 + rnd() * 1.6;
    m.snapT = 0.3;
    m.jaw = 1;
    S.stray(m.x, m.z, 2);
    if (f.gcd <= 0 && G.gcd <= 0 && pack.length > 1 && rnd() < 0.4) startGrab(f, m, 'wiggle');
    else {
     hurt(f, 11, 2);
     f.body.flinch(f.x - m.x, f.z - m.z, 1);
     m.od = -(m.od || 1);
    }
   }
  } else {
   m.cr = 0.55;
   orbit(m, f, d, 5.2 + 1.2 * sin(m.ang), TY.stray.v * 0.5);
  }
  pose(m, d);
  return true;
 },
 // ---- digger: you only see the earth move. Stand still, stand on the road, or throw something
 digger(m, d, p, nd) {
  const q = (m.dg ??= {under: 1, up: 0, st: 'under', t: 0}),
   [f, e] = foes(m);
  q.t -= d;
  m.lure = (m.lure || 0) - d;
  m.jaw = 0.2;
  if (m.s === 'idle') m.s = 'hunt';
  if (q.st === 'hold') ((q.st = 'out'), (q.t = 2.2));
  if (q.st === 'under') {
   q.under = min(1, q.under + d * 1.6);
   q.up = max(0, q.up - d * 2);
   let g = m.lure > 0 ? m.goal : null;
   if (!g && f && e < 30 && hypot(f.vx || 0, f.vz || 0) > 1.1) {
    m.goal = {x: f.x, z: f.z};
    m.gt = 4;
   }
   m.gt -= d;
   g = g || (m.gt > 0 ? m.goal : null);
   if (!g) {
    m.wp ??= {x: m.x, z: m.z};
    if (!m.g2 || hypot(m.g2.x - m.x, m.g2.z - m.z) < 1 || (m.g2.t -= d) < 0) {
     const a = rnd() * 6.28;
     m.g2 = {x: m.wp.x + cos(a) * 9, z: m.wp.z + sin(a) * 9, t: 9};
    }
    g = m.g2;
   }
   const v = TY.digger.v * (g === m.g2 ? 0.35 : 1.25),
    dx = g.x - m.x,
    dz = g.z - m.z,
    l = hypot(dx, dz) || 1,
    nx = m.x + (dx / l) * v * d,
    nz = m.z + (dz / l) * v * d;
   if (l > 0.3) {
    if (legal(nx, nz)) {
     m.x = nx;
     m.z = nz;
     m.spd = v;
     m.off = 0;
    } else {
     m.off = (m.off || 0) + d;
     const s = (m.od ??= 1);
     if (legal(m.x - (dz / l) * v * d * s, m.z + (dx / l) * v * d * s)) {
      m.x -= (dz / l) * v * d * s;
      m.z += (dx / l) * v * d * s;
      m.spd = v;
     } else m.od = -s;
     if (m.off > 3) {
      m.gt = 0;
      m.lure = 0;
      m.off = 0;
      m.g2 = null;
     }
    }
    m.yaw += wrap(atan2(-dx, -dz) - m.yaw) * ease(5, d);
   }
   collide(m, 0.4);
   if (m.voice < 0 && g !== m.g2) {
    m.voice = 0.7;
    S.under(m.x, m.z, 1);
    for (const o of live()) if (hypot(o.x - m.x, o.z - m.z) < 9) rumble(o, 140, 0.25);
   }
   const near_ = f && e < 1.7 && legal(f.x, f.z) && f.safe <= 0 && high(f) < 0.8;
   if ((near_ || (m.lure > 0 && l < 1.1)) && m.at <= 0) {
    q.st = 'tell';
    q.t = 0.7;
    S.under(m.x, m.z, 1.7);
    m.lure = 0;
    if (near_) rumble(f, 650, 0.6);
   }
   pose(m, d);
   return true;
  }
  if (q.st === 'tell') {
   if (rnd() < d * 16) earth(m, 0.35);
   G.shake = max(G.shake, 0.12 * S.at(m.x, m.z)[0] * 2);
   if (q.t <= 0) {
    q.st = 'out';
    q.t = 3.6;
    S.erupt(m.x, m.z);
    earth(m, 3);
    m.at = 6;
    if (f && e < 2.1 && f.safe <= 0) {
     m.yaw = atan2(-(f.x - m.x), -(f.z - m.z));
     f.sc = 1;
     if ((f.gcd <= 0 && !startGrab(f, m, 'wiggle')) || f.gcd > 0) {
      hurt(f, 24, 3);
      if (f.mode === 'foot') knock(f, sin(rnd() * 6) * 3, 4.4, cos(rnd() * 6) * 3, 1.4);
     }
    }
   }
   pose(m, d);
   return true;
  }
  // out in the open and easy to hurt
  q.under = max(0, q.under - d * 5);
  q.up = lerp(q.up, q.t > 1.4 ? 1 : 0.1, ease(q.t > 1.4 ? 9 : 3, d));
  if (m.voice < 0) {
   m.voice = 1.1;
   S.growl(m.x, m.z, 0.5);
  }
  if (f && e < 2 && m.at2 <= 0) {
   m.at2 = 1.2;
   hurt(f, 14, 2);
   f.body.flinch(f.x - m.x, f.z - m.z, 1);
  }
  m.at2 = (m.at2 || 0) - d;
  if (f) m.yaw += wrap(atan2(-(f.x - m.x), -(f.z - m.z)) - m.yaw) * ease(1.5, d);
  if (q.t <= 0) {
   if (legal(m.x, m.z)) {
    q.st = 'under';
    m.at = 4.5;
    earth(m, 1.5);
    S.under(m.x, m.z, 1.5);
   } else {
    q.up = 0;
    const a = atan2(m.x - roadX(-m.z), 0);
    moveTo(m, {x: m.x + (a > 0 ? 4 : -4), z: m.z}, 1.6, d);
   }
  }
  pose(m, d);
  return true;
 },
 // ---- caller: blind. It hears you, fills its throat, and then everything knows
 caller(m, d, p, nd) {
  m.cd = (m.cd || 0) - d;
  m.jaw = max(0.06, m.jaw - d);
  if (m.st === 'run') {
   m.rt2 -= d;
   m.sw = 0;
   if (p) {
    const a = atan2(m.x - p.x, m.z - p.z);
    moveTo(m, {x: m.x + sin(a) * 7, z: m.z + cos(a) * 7}, TY.caller.v, d);
   }
   if (m.rt2 < 0 || nd > 34) {
    m.st = null;
    m.s = 'idle';
    m.goal = null;
   }
   pose(m, d);
   return true;
  }
  if (m.s === 'idle' || !m.goal) {
   m.sw = max(0, m.sw - d);
   if (m.voice < 0) {
    m.voice = 4 + rnd() * 6;
    S.gurgle(m.x, m.z);
   }
   if (m.cd <= 0)
    for (const o of live()) {
     if (o.mode === 'down') continue;
     const e = hypot(o.x - m.x, o.z - m.z),
      v = hypot(o.vx || 0, o.vz || 0);
     if (hub(o) ? !o.car && TR.on && e < 20 : e < 2.4 || (v > 4.2 && e < 13) || (v > 2 && e < 6)) {
      m.s = 'hunt';
      m.goal = {x: o.x, z: o.z};
      m.gt = 12;
      break;
     }
    }
   pose(m, d);
   return true;
  }
  if (nd < 1.7 && p && p.mode === 'foot' && m.at <= 0 && p.safe <= 0) {
   m.at = 1.6;
   m.reach = 1;
   hurt(p, 14, 3);
   S.gurgle(m.x, m.z);
  }
  m.reach = max(0, m.reach - d * 2);
  m.yaw += wrap(atan2(-(m.goal.x - m.x), -(m.goal.z - m.z)) - m.yaw) * ease(4, d);
  if (!(m.sw > 0)) {
   S.swell(m.x, m.z);
   m.sw = 0.02;
  }
  m.sw += d / 2.1;
  m.jaw = smooth(0.75, 1, m.sw) * 1;
  if (m.sw >= 1 && !m.done) {
   m.done = true;
   S.call(m.x, m.z);
   if (!G.calm) G.shake = max(G.shake, 0.5 * min(1, 2 * S.at(m.x, m.z)[0]));
   for (const o of live())
    if (hypot(o.x - m.x, o.z - m.z) < 9) {
     o.sc = max(o.sc, 0.7);
     hurt(o, 5, 0);
    }
   const g = {...m.goal};
   for (const o of M)
    if (o !== m && o.b && (o.s === 'idle' || o.s === 'hunt') && hypot(o.x - m.x, o.z - m.z) < 70) {
     if (o.s === 'idle') o.s = 'hunt';
     o.goal = {...g};
     o.gt = 16;
    }
   const n = min(4, 1 + live().length);
   bring(-m.z > 1010 || -m.z > 345 ? 'runner' : 'stray', n, p || g, g);
   if (G.raidT !== undefined) G.raidT = min(G.raidT, 24);
   HU.t = max(HU.t, 45);
   G.say?.('It called the others', 3);
  }
  if (m.sw > 1.9) {
   m.sw = 0;
   m.done = false;
   m.goal = null;
   m.cd = 26;
   m.st = 'run';
   m.rt2 = 7;
  }
  pose(m, d);
  return true;
 },
 // ---- lantern: walks into you, and you glow for it
 lantern(m, d, p, nd) {
  m.glow = lerp(m.glow ?? 1, m.hp < 80 ? 1.7 : 1, ease(2, d));
  m.jaw = 0.5 + 0.2 * sin(G.t * 2);
  m.reach = max(0, m.reach - d);
  for (const o of live()) {
   const e = hypot(o.x - m.x, o.z - m.z);
   if (e < 7 && o.mode !== 'down') o.rads = min(100, o.rads + (1 - e / 7) * (hub(o) ? 1.6 : 6.5) * d);
  }
  if (m.voice < 0) {
   m.voice = 1.7;
   S.hum(m.x, m.z, 1);
  }
  if (rnd() < d * 5) puff(m.x, m.b.p[1].y + 0.2, m.z, {s: 0.5, g: 0.7, l: 1.6, a: 0.13, r: 0.25, gn: 0.5, b: 0.36, up: 0.9, vy: 0.5});
  if (!p) {
   pose(m, d);
   return true;
  }
  if (m.s === 'idle') {
   if (nd < 15 && los(p.x, p.z, m.x, m.z)) {
    m.s = 'hunt';
    S.hum(m.x, m.z, 2);
   }
   pose(m, d);
   return true;
  }
  if (m.wait > 0) {
   pose(m, d);
   return true;
  }
  if (nd < 26) m.gt = 8;
  else if ((m.gt -= d) < 0) {
   m.s = 'idle';
   pose(m, d);
   return true;
  }
  if (hub(p) && nd < 3.2) {
   m.reach = 0.9;
   pose(m, d);
   return true;
  }
  if (nd < 1.4 && p.mode === 'foot' && m.at <= 0 && p.safe <= 0) {
   m.at = 2;
   if (p.gcd <= 0) startGrab(p, m, 'mash');
   else {
    hurt(p, 12, 14);
    m.reach = 1;
   }
   pose(m, d);
   return true;
  }
  moveTo(m, p, TY.lantern.v * (m.hp < 80 ? 2 : nd < 6 ? 1.25 : 1), d);
  pose(m, d);
  return true;
 },
 // ---- roofer: keeps away, then comes through the air
 roofer(m, d, p, nd) {
  m.jaw = max(0.1, m.jaw - d);
  m.reach = 0;
  const g0 = ground(m.x, m.z);
  if (m.s === 'ride') {
   rideTruck(m, d);
   return true;
  }
  if (m.lp) {
   const L = m.lp;
   L.t += d;
   const k = min(1, L.t / L.T);
   m.x = lerp(L.x0, L.x1, k);
   m.z = lerp(L.z0, L.z1, k);
   m.y0 = lerp(L.y0, L.y1, k) + L.h * 4 * k * (1 - k);
   m.air = smooth(0, 0.18, k) * (1 - smooth(0.86, 1, k));
   m.spd = 0;
   m.jaw = 1;
   if (k > 0.55 && L.p && !hub(L.p) && L.p.mode === 'foot' && L.p.safe <= 0 && hypot(L.p.x - m.x, L.p.z - m.z) < 1.25) {
    const o = L.p;
    m.lp = null;
    m.air = 0;
    m.y0 = undefined;
    m.at = 3.4;
    S.rasp(m.x, m.z, 1.6);
    if (o.gcd <= 0) {
     o.sc = 1;
     startGrab(o, m, 'mash');
    } else {
     hurt(o, 18, 4);
     knock(o, ((L.x1 - L.x0) / L.T) * 0.35, 2.4, ((L.z1 - L.z0) / L.T) * 0.35, 1.2);
     m.wait = 0.8;
    }
    return true;
   }
   if (k >= 1) {
    m.lp = null;
    m.air = 0;
    m.y0 = undefined;
    if (L.tr && TR.near(m.x, m.z, 2.2)) {
     m.s = 'ride';
     m.rd = 0;
     m.lv = TR.spd;
     m.ly = TR.yaw;
     m.bang = 1;
     m.thr = 0;
     S.metal(m.x, m.z, 1.3);
     S.rasp(m.x, m.z, 1.4);
     G.shake = max(G.shake, 0.4);
     TR.shove(v1.set(m.x, TR.p.y + 1, m.z), 0, -1400, 0);
     for (const o of live())
      if (o.seat >= 0) {
       rumble(o, 300, 0.8);
       o.sc = max(o.sc, 0.6);
      }
    } else {
     S.thud(m.x, m.z, 0.8);
     collide(m, 0.36);
     m.wait = 0.75;
     m.at = 2.6 + rnd() * 2;
    }
   }
   pose(m, d);
   return true;
  }
  if (m.s === 'idle') {
   if (p && (canSee(m, p, 20) || nd < 5)) {
    m.s = 'hunt';
    m.gt = 12;
    S.rasp(m.x, m.z, 1.2);
    m.at = 1.5;
   } else if (m.voice < 0) {
    m.voice = 5 + rnd() * 7;
    S.rasp(m.x, m.z, 0.8);
   }
   pose(m, d);
   return true;
  }
  if (m.crT > 0) {
   m.crT -= d;
   m.yaw += wrap(atan2(-(m.tx.x - m.x), -(m.tx.z - m.z)) - m.yaw) * ease(14, d);
   m.spd = 0;
   m.jaw = 0.9;
   if (m.crT <= 0) leap(m, m.tx);
   pose(m, d);
   return true;
  }
  if (m.wait > 0) {
   pose(m, d);
   return true;
  }
  if (!p) {
   pose(m, d);
   return true;
  }
  const sees = canSee(m, p, 30);
  if (sees) {
   m.gt = 9;
   m.goal = {x: p.x, z: p.z};
  } else if ((m.gt -= d) < 0) {
   m.s = 'idle';
   pose(m, d);
   return true;
  }
  if (m.voice < 0) {
   m.voice = 2 + rnd() * 3;
   S.rasp(m.x, m.z, 0.9);
  }
  const tr = p.mode === 'seat' || p.mode === 'move';
  if (
   sees &&
   m.at <= 0 &&
   nd > 4 &&
   nd < (tr ? 12 : 10.5) &&
   (tr || (p.mode === 'foot' && p.safe <= 0)) &&
   !M.some(o => o !== m && (o.crT > 0 || o.lp || o.s === 'grab')) &&
   !(tr && M.some(o => o.s === 'ride'))
  ) {
   m.crT = 0.62;
   m.tx = p;
   S.rasp(m.x, m.z, 1.7);
   pose(m, d);
   return true;
  }
  if (!sees) moveTo(m, m.goal, TY.roofer.v * 0.75, d);
  else if (nd > 11.5 || (tr && nd > 8)) moveTo(m, p, TY.roofer.v * (tr ? 1.35 : 1), d);
  else orbit(m, p, d, 8.5, TY.roofer.v * 0.72);
  pose(m, d);
  return true;
 }
};
function leap(m, p, o = {}) {
 const tr = hub(p),
  T = o.T || 0.72,
  vx = tr ? TR.v.x : (p.vx || 0) * 0.55,
  vz = tr ? TR.v.z : (p.vz || 0) * 0.55;
 let x = p.x + vx * T,
  z = p.z + vz * T,
  y1 = ground(x, z);
 if (tr) {
  const w = TR.toWorld(hB.set(0, 1.45, -2.2), hB);
  x = w.x + vx * T;
  z = w.z + vz * T;
  y1 = w.y;
 }
 m.lp = {t: 0, T, x0: m.x, z0: m.z, y0: m.y0 ?? ground(m.x, m.z), x1: x, z1: z, y1, h: o.h ?? 1.5, p, tr};
 m.s = 'hunt';
 m.yaw = atan2(-(x - m.x), -(z - m.z));
}
// on the bonnet: beats on the glass until it is shaken off, braked off or shot off
function rideTruck(m, d) {
 m.rd += d;
 const w = TR.toWorld(hA.set(0.12 * sin(G.t * 0.7), 1.42, -2.15), hA);
 m.x = w.x;
 m.z = w.z;
 m.y0 = w.y - 0.02;
 m.yaw = TR.yaw + PI;
 m.spd = 0.0;
 const ac = abs(TR.spd - m.lv) / d + (abs(wrap(TR.yaw - m.ly)) / d) * abs(TR.spd);
 m.lv = TR.spd;
 m.ly = TR.yaw;
 m.thr = lerp(m.thr, ac, ease(7, d));
 m.bang -= d;
 if (m.bang < 0) {
  m.bang = 0.85 + rnd() * 0.5;
  m.jaw = 1;
  S.metal(m.x, m.z, 0.8);
  G.shake = max(G.shake, 0.25);
  if (TR.parts.glass > 0) TR.hurt('glass', 7, v2.copy(w));
  for (const o of live())
   if (o.seat >= 0 && o.seat < 2) {
    rumble(o, 120, 0.7);
    if (TR.parts.glass <= 0 && o.gcd > 0) hurt(o, 6, 2);
   }
 }
 const v = m.b.mesh,
  off = (m.rd > 0.8 && m.thr > 6.2) || m.rd > 13;
 if (off) {
  m.y0 = undefined;
  const s = TR.v;
  S.rasp(m.x, m.z, 1.3);
  knockM(m, s.x * 0.9 + (rnd() - 0.5) * 3, 2.6, s.z * 0.9 + (rnd() - 0.5) * 3, 1.9);
  m.at = 6;
  return;
 }
 if (m.rd > 4.5 && TR.parts.glass <= 0) {
  const o = live().find(q => q.mode === 'seat' && q.seat < 2 && q.gcd <= 0 && q.safe <= 0);
  if (o && G.gcd <= 0) {
   m.y0 = undefined;
   if (startGrab(o, m, 'seat')) return;
  }
 }
 pose(m, d);
}
// ---- hauler: what is loose, it throws
function haulerThrow(m, d, see, sd) {
 if (m.th > 0) {
  m.th -= d;
  m.lift = 0;
  m.reach = 0.95;
  m.jaw = 0.8;
  const t = see || m.tgT;
  if (t) m.yaw += wrap(atan2(-(t.x - m.x), -(t.z - m.z)) - m.yaw) * ease(6, d);
  const c = m.ck;
  if (c && m.th > 0.12) {
   const h = m.b.p[5];
   c.g.visible = true;
   c.x = h.x;
   c.y = h.y + 0.25;
   c.z = h.z;
   c.g.position.set(c.x, c.y, c.z);
  } else if (c && !c.on) {
   const tx = t ? t.x + (t.vx || TR.v.x * hub(t)) * 0.7 : m.x,
    tz = t ? t.z + (t.vz || TR.v.z * hub(t)) * 0.7 : m.z,
    e = hypot(tx - c.x, tz - c.z),
    T = clamp(e / 15, 0.55, 1.3);
   c.vx = (tx - c.x) / T;
   c.vz = (tz - c.z) / T;
   c.vy = (ground(tx, tz) + 1 - c.y) / T + 4.9 * T;
   c.on = 1;
   c.t = 4;
   c.by = m;
   m.ck = null;
   S.wood(m.x, m.z);
   m.wait = 0.5;
  }
  return true;
 }
 if (see && sd > 8 && sd < 25 && m.at <= 0 && !(m.wind > 0) && (m.ttt = (m.ttt ?? 2) - d) < 0) {
  const c = CHUNKS.find(q => !q.on && !M.some(o => o.ck === q));
  if (c) {
   m.ttt = 4.5 + rnd() * 3;
   m.th = 1.15;
   m.ck = c;
   m.tgT = see;
   S.scream(m.x, m.z, 0.3);
   return true;
  }
 }
 return false;
}
function stepChunks(d) {
 for (const c of CHUNKS) {
  if (!c.on) continue;
  c.vy -= 9.8 * d;
  c.x += c.vx * d;
  c.y += c.vy * d;
  c.z += c.vz * d;
  c.g.position.set(c.x, c.y, c.z);
  c.g.rotation.x += 5 * d;
  c.g.rotation.z += 3 * d;
  if ((c.t -= d) < 0) {
   c.on = 0;
   c.g.visible = false;
   continue;
  }
  if (c.on > 1) {
   const g = ground(c.x, c.z) + 0.2;
   if (c.y < g) {
    c.y = g;
    c.vy = abs(c.vy) * 0.25;
    c.vx *= 0.6;
    c.vz *= 0.6;
   }
   continue;
  }
  const near_ = TR.near(c.x, c.z, 0.3) && c.y < TR.p.y + 2.2;
  let hit = c.y < ground(c.x, c.z) + 0.2 || near_;
  for (const p of live())
   if (p.mode === 'foot' && hypot(p.x - c.x, p.z - c.z) < 0.75 && c.y < ground(p.x, p.z) + 1.9) {
    hit = true;
    hurt(p, 26, 2);
    knock(p, c.vx * 0.35, 2.6, c.vz * 0.35, 1.4);
   }
  if (near_) {
   const a = v1.set(c.x, c.y, c.z);
   TR.shove(a, c.vx * 230, 0, c.vz * 230);
   TR.dent(a, 0.12);
   TR.hurt(pick(['doorL', 'doorR', 'glass', 'engine']), 12, a);
   S.metal(c.x, c.z, 1.4);
   for (const p of live()) if (p.seat >= 0) rumble(p, 250, 0.8);
  }
  if (hit) {
   c.on = 2;
   c.t = min(c.t, 2.5);
   c.vx *= 0.25;
   c.vz *= 0.25;
   c.vy = 1.5;
   S.thud(c.x, c.z, 1.3);
   burst(8, c.x, c.y, c.z, 2, {s: 0.5, g: 1, l: 0.8, a: 0.5, r: 0.2, gn: 0.18, b: 0.15, up: 0.8, gr: 3});
   noise(c.x, c.z, 20);
  }
 }
}
function popLantern(m) {
 const y = m.b.p[1].y;
 S.burstwet(m.x, m.z);
 if (!G.calm) G.shake = max(G.shake, 0.5 * min(1, 3 * S.at(m.x, m.z)[0]));
 burst(26, m.x, y, m.z, 5, {s: 0.8, g: 2.4, l: 1.1, a: 0.5, r: 0.3, gn: 0.95, b: 0.6, up: 0.7, gr: 1.2, glow: 1});
 burst(12, m.x, y, m.z, 1.4, {s: 1.6, g: 1.6, l: 3.4, a: 0.22, r: 0.16, gn: 0.3, b: 0.22, up: 0.5});
 for (const p of live()) {
  const e = hypot(p.x - m.x, p.z - m.z);
  if (e < 5.5 && !hub(p) && p.mode !== 'grab') {
   hurt(p, 38 * (1 - e / 6.5), 26);
   if (e < 3 && p.mode === 'foot') knock(p, (p.x - m.x) * 2.2, 3, (p.z - m.z) * 2.2, 1.3);
  }
 }
 for (const o of [...M]) if (o !== m && o.b && o.s !== 'dead' && hypot(o.x - m.x, o.z - m.z) < 4.5) hurtM(o, 140, (o.x - m.x) * 2, (o.z - m.z) * 2, true, 2.5);
 noise(m.x, m.z, 55);
}
// ---------------------------------------------------------------- where they live
// strays and diggers in the sand, roofers and callers among houses, the lit ones where the ground is hot, one hauler per big place
let EX = null;
function extra() {
 if (EX) return EX;
 EX = [];
 const put = (t, s, x, n = 1, o) => {
  for (let i = 0; i < n; i++) {
   let X = roadX(s) + x + (i % 2 ? 1.6 : -1.6) * (i > 0),
    Z = -s - 1.7 * floor(i / 2 + 0.5);
   for (let k = 0; k < 12 && inside(X, Z); k++) X += Math.sign(x) * 2;
   EX.push({t, x: X, z: Z, yaw: rnd() * 6, o});
  }
 };
 // bodies by the wrecks. Most are dead. Some are only waiting
 WRK.forEach((w, i) => {
  if (i % 3 || w.s < -330 || w.s > 1500) return;
  const e = i % 2 ? 1 : -1,
   c = cos(w.yaw),
   n = sin(w.yaw),
   lx = e * (w.w + 0.75),
   lz = (((i * 7) % 5) - 2) * 0.35,
   x = w.x + c * lx + n * lz,
   z = -w.s - n * lx + c * lz;
  if (!inside(x, z)) EX.push({t: 'runner', x, z, yaw: i, o: {play: ((i / 3) | 0) % 5 < 2 ? 1 : 2}});
 });
 put('stray', -215, 16, 3);
 put('stray', 62, -15, 4);
 put('stray', 330, 13, 3);
 put('stray', 566, -12, 3);
 put('digger', -70, 17);
 put('digger', 38, 14);
 put('digger', 186, -16);
 for (const h of HOT) if (-h.z > 180) EX.push({t: 'lantern', x: h.x + 2, z: h.z + 1.5, yaw: rnd() * 6});
 put('lantern', 1345, -11);
 put('caller', 262, -10);
 put('caller', 1180, 11);
 put('caller', 1395, -10);
 put('roofer', 428, 11);
 put('roofer', 622, -12);
 put('roofer', 1100, -10);
 put('roofer', 1272, 10);
 put('roofer', 1425, 11);
 put('hauler', 1312, 8);
 put('hauler', 1478, -7);
 return EX;
}
const KINDS = s => {
 const n = placeAt(s) || '';
 if (s < 330) return /Redfield|station/i.test(n) ? ['stray', 'runner'] : ['stray', 'stray', 'runner', 'digger'];
 if (s < 668) return ['roofer', 'stray', 'runner', 'crawler'];
 if (s < 1010) return ['runner', 'crawler', 'runner'];
 return ['roofer', 'runner', 'runner', 'lantern'];
};
/** n of a kind arrive out of sight, r metres from p, and head for `goal` */
function bring(t, n, p, goal, r0 = 27) {
 let a0 = rnd() * 6.28,
  made = 0;
 const L = live();
 for (let i = 0; i < 30 && made < n; i++) {
  const a = a0 + (rnd() - 0.5) * (i < 12 ? 1 : 5),
   e = r0 + rnd() * 9,
   x = p.x + cos(a) * e,
   z = p.z + sin(a) * e;
  if (inside(x, z) || abs(x - roadX(-z)) > 60 || (t === 'digger' && !legal(x, z)) || L.some(q => hypot(q.x - x, q.z - z) < 21)) continue;
  spawn(t, x, z, 0, 'hunt', {goal: {x: goal.x, z: goal.z}, gt: 20, hu: 1});
  made++;
 }
 return made;
}
// ---------------------------------------------------------------- the hunt: long quiet, signs, silence, then all at once
export const HU = (G.hunt = {ph: 'calm', t: 40, n: 0, kind: ''});
function calmNow(t) {
 HU.ph = 'calm';
 HU.t = t;
 HU.lampOff?.();
 HU.lampOff = null;
 S.hq = 0;
 if (HU.fl) {
  TR.flick = false;
  HU.fl = false;
 }
}
function stepHunt(d) {
 // raiders take bodies without asking, so the farthest of ours give theirs back
 for (let k = used() - CAP; k > 0; k--) {
  let w = null,
   wd = 14;
  for (const o of M)
   if (o.b && !['grab', 'drag', 'ride', 'stand'].includes(o.s) && !o.lp) {
    const e = eyeD(o) + (o.s === 'dead' ? 25 : o.s === 'idle' ? 8 : 0);
    if (e > wd) {
     wd = e;
     w = o;
    }
   }
  if (!w) break;
  drop(w);
  if (w.play && w.s === 'rag') w.s = 'idle';
  if (w.s === 'dead') w.s = 'off';
 }
 const L = live(),
  n = L.length;
 if (!n || G.over) return;
 HU.t -= d;
 const s = -TR.p.z;
 S.hq = lerp(S.hq, HU.ph === 'quiet' ? 0.92 : HU.ph === 'sign' ? 0.35 : 0, ease(HU.ph === 'quiet' ? 2.5 : 1, d));
 if (HU.ph === 'calm') {
  if (HU.t <= 0) {
   const busy = M.filter(m => m.b && m.s === 'hunt' && m.t !== 'digger').length;
   if (busy > 1 || G.gcd > 0 || L.some(p => p.gr || p.mode === 'down') || RA.some(r => r.b && (r.s === 'hunt' || r.s === 'cover' || r.s === 'drive'))) {
    HU.t = 9;
    return;
   }
   HU.ph = 'sign';
   HU.t = HU.len = 6.5;
   HU.kind = pick(KINDS(s));
   HU.p = pick(L);
   S.omen(1);
   const near_ = LAMPS.filter(l => l.on !== false && L.some(p => hypot(p.x - l.x, p.z - l.z) < 26)),
    old = near_.map(l => l.flick);
   for (const l of near_) l.flick = 0.12;
   HU.lampOff = () => near_.forEach((l, i) => (l.flick = old[i]));
   // they are really out there from the first sign, so the meter tells the truth
   const base = {stray: 2, runner: 2, roofer: 1, crawler: 2, digger: 1, lantern: 1}[HU.kind],
    k =
     HU.kind === 'stray'
      ? min(4, base + floor(n / 2) + (n > 1))
      : HU.kind === 'runner' || HU.kind === 'crawler'
        ? base + floor(n * 0.75)
        : HU.kind === 'roofer' && n > 2
          ? 2
          : 1;
   HU.ids = M.length;
   const p = HU.p;
   const got = bring(HU.kind, k, p, p, 33);
   if ((HU.kind === 'roofer' || HU.kind === 'lantern') && n > 1) bring('runner', n - 1, p, p, 34);
   if (!got) {
    calmNow(20);
    return;
   }
   for (const m of M)
    if (m.hu === 1) {
     m.hu = 2;
     m.s = 'hold';
    }
  }
  return;
 }
 if (HU.ph === 'sign') {
  if (!G.man) {
   const f = !G.calm && sin(G.t * 9) + sin(G.t * 23.7) > 0.75;
   TR.flick = f || (G.calm && sin(G.t * 1.6) > 0.6);
   HU.fl = true;
  }
  if (HU.t < 3 && !HU.om) {
   HU.om = 1;
   const m = M.find(q => q.hu === 2);
   if (m) cry(m, 0.7);
  }
  if (HU.t <= 0) {
   HU.ph = 'quiet';
   HU.t = 3 + rnd() * 1.6;
   HU.om = 0;
   if (HU.fl) {
    TR.flick = false;
    HU.fl = false;
   }
   HU.lampOff?.();
   HU.lampOff = null;
  }
  return;
 }
 if (HU.ph === 'quiet') {
  if (HU.t <= 0) {
   HU.ph = 'attack';
   HU.t = 38 + n * 5;
   let i = 0;
   for (const m of M)
    if (m.hu === 2 && m.s === 'hold') {
     const p = pick(L);
     m.s = 'hunt';
     m.gt = 18;
     m.goal = {x: p.x, z: p.z};
     m.wait = i++ * (n > 2 ? 0.5 : 1.1);
     if (i === 1) cry(m, 1.2);
    }
  }
  return;
 }
 // attack: over when they are dead, lost, or time is up
 const left = M.filter(m => m.hu === 2 && m.s !== 'dead' && m.s !== 'off' && m.s !== 'away').length;
 if (!left || HU.t <= 0) {
  for (const m of M)
   if (m.hu === 2 && m.s !== 'dead') {
    m.hu = 0;
    if (HU.t <= 0 && m.s === 'hunt') m.gt = min(m.gt, 3);
   }
  calmNow((95 + rnd() * 55) * [1.3, 1.3, 1, 0.88, 0.76][n]);
  if (G.spawnT !== undefined) G.spawnT = max(G.spawnT, 24);
 }
}
