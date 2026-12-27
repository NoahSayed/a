// Somebody with a cart and a lantern by the road. They stand somewhere else on every trip and swap scrap for what you need.
import {V, G, sin, cos, atan2, hypot, min, max, abs, PI, clamp, lerp, ease, wrap, rnd, pick, floor} from './core.js';
import * as Look from './look.js';
import {puff} from './look.js';
import {scene} from './look.js';
import {Kit, ground, roadX, collide, inside, circ, lamp, LAMPS} from './world.js';
import {GARAGES} from './places.js';
import {makeBody} from './body.js';
import {S} from './sound.js';
import {TR} from './truck.js';
import {M} from './monsters.js';
import {bag, add, giveGun, note, open, cost, can, pay, words, WPN} from './gear.js';
import {addItem} from './players.js';
const AREAS = [
  [-260, -60],
  [26, 112],
  [372, 436],
  [520, 600],
  [694, 784],
  [1080, 1200],
  [1290, 1440]
 ],
 SPOTS = [];
let stall = null,
 man = null,
 hat = null,
 cape = null,
 L = null,
 cur = null,
 T = [];
const w1 = new V.Vector3(),
 w2 = new V.Vector3(),
 q1 = new V.Quaternion();
export const traders = () => T;
// ---- where one can stand: flat, free, a few metres off the road. Found once, used by some trips ----
function findSpots() {
 AREAS.forEach((A, ai) => {
  for (const sd of [-1, 1])
   for (let i = 0; i < 14; i++) {
    const s = A[0] + (A[1] - A[0]) * ((i * 0.381 + (sd > 0 ? 0.21 : 0.05)) % 1),
     off = (ai < 5 ? 7.4 : 9.6) + (i % 3) * 0.8,
     x = roadX(s) + sd * off,
     z = -s,
     h = ground(x, z);
    let ok = !inside(x, z) && abs(h - ground(roadX(s), z)) < 1.3;
    for (const [a, b] of [
     [0, 0],
     [1.6, 0],
     [-1.6, 0],
     [0, 1.6],
     [0, -1.6]
    ]) {
     const o = {x: x + a, z: z + b};
     collide(o, 0.7);
     if (hypot(o.x - x - a, o.z - z - b) > 0.01 || abs(ground(x + a, z + b) - h) > 0.42) ok = false;
    }
    if (ok) {
     const c = [-0.62, 0.62].map(e => circ(x, z + e, 0.72, {tall: false, off: true}));
     SPOTS.push({s, x, z, y: h, ai, c, yaw: sd > 0 ? -PI / 2 : PI / 2, sd});
     break;
    }
   }
 });
}
// ---- the cart ----
function sign() {
 const c = document.createElement('canvas');
 c.width = 512;
 c.height = 150;
 const x = c.getContext('2d');
 x.fillStyle = '#4a3621';
 x.fillRect(0, 0, 512, 150);
 for (let i = 0; i < 70; i++) {
  x.fillStyle = `rgba(${rnd() < 0.5 ? '20,12,5' : '140,105,65'},${0.05 + rnd() * 0.12})`;
  x.fillRect(0, rnd() * 150, 512, 1 + rnd() * 4);
 }
 x.fillStyle = '#e2d3ae';
 x.font = 'bold 118px "Barlow Condensed",sans-serif';
 x.textAlign = 'center';
 x.textBaseline = 'middle';
 x.save();
 x.translate(256, 80);
 x.rotate(-0.02);
 x.fillText('TRADE', 0, 0);
 x.restore();
 x.globalCompositeOperation = 'destination-over';
 const t = new V.CanvasTexture(c);
 t.colorSpace = V.SRGBColorSpace;
 return new V.MeshStandardMaterial({map: t, roughness: 0.9});
}
function build() {
 const m = Look.M,
  k = new Kit(),
  dye = c => {
   const q = m.canvas.clone();
   q.onBeforeCompile = m.canvas.onBeforeCompile;
   q.customProgramCacheKey = m.canvas.customProgramCacheKey;
   q.color.set(c);
   return q;
  },
  RC = dye('#a2402c');
 stall = new V.Group();
 for (let i = 0; i < 6; i++) k.rb(m.plank, 0, 0.86, -0.4 + i * 0.16, 2.1, 0.05, 0.15, 0.012, 0, ((i % 2) - 0.5) * 0.012, 0);
 k.rb(m.wood, 0, 0.74, 0.44, 2.1, 0.2, 0.05, 0.01);
 k.rb(m.wood, 0, 0.74, -0.44, 2.1, 0.2, 0.05, 0.01);
 for (const e of [-1, 1]) k.rb(m.wood, e * 1.03, 0.74, 0, 0.05, 0.2, 0.86, 0.01);
 // two spoked wheels on an axle, two legs, two shafts to pull it by
 k.cyl(m.steel, 0, 0.46, -0.08, 0.022, 0.022, 2.5, 0, 0, PI / 2);
 for (const e of [-1.2, 1.2]) {
  k.put(m.rust, new V.TorusGeometry(0.44, 0.028, 8, 30), e, 0.46, -0.08, 0, PI / 2, 0);
  k.cyl(m.wood, e, 0.46, -0.08, 0.075, 0.075, 0.13, 0, 0, PI / 2);
  for (let i = 0; i < 8; i++) {
   const a = (i * PI) / 8;
   if (i < 4 || 1) k.rb(m.wood, e, 0.46, -0.08, 0.03, 0.86, 0.035, 0.008, a, 0, 0);
  }
 }
 for (const e of [-0.9, 0.9]) k.rb(m.wood, e, 0.33, 0.36, 0.06, 0.7, 0.06, 0.01);
 for (const e of [-0.72, 0.72]) k.rb(m.wood, e + 0.0, 0.7, -1.05, 0.05, 0.06, 1.3, 0.01, 0.12, 0, 0);
 // four posts and an awning of striped cloth that hangs a little
 for (const x of [-1, 1]) for (const z of [-0.42, 0.42]) k.cyl(m.wood, x, 1.5, z, 0.028, 0.024, 1.5 - (z > 0 ? 0.14 : 0));
 for (let i = 0; i < 8; i++) {
  const x = -1.12 + i * 0.32;
  for (let j = 0; j < 4; j++) {
   const u = (j + 0.5) / 4,
    z = -0.66 + u * 1.5,
    y = 2.32 - 0.3 * u - 0.07 * sin(u * PI);
   k.rb(i % 2 ? m.canvas : RC, x, y, z, 0.322, 0.018, 0.4, 0.006, 0.2 - 0.22 * (u - 0.5) * 0.6, 0, 0);
  }
  k.rb(i % 2 ? m.canvas : RC, x, 1.93, 0.86, 0.322, 0.17, 0.014, 0.005, -0.1, 0, 0);
 }
 // goods: shell boxes, tins, bottles, rope, a radio, sacks and pans on hooks
 const g = m.goods;
 for (let i = 0; i < 5; i++)
  k.rb(i % 2 ? m.shell : g[i % 5], -0.86 + (i % 3) * 0.15, 0.93 + floor(i / 3) * 0.09, 0.18 + (i % 2) * 0.02, 0.13, 0.085, 0.1, 0.008, 0, (i - 2) * 0.09, 0);
 for (let i = 0; i < 7; i++) k.cyl(g[(i * 3) % 5], 0.2 + (i % 4) * 0.11, 0.94 + floor(i / 4) * 0.115, 0.14 + floor(i / 4) * 0.02, 0.045, 0.045, 0.11);
 for (let i = 0; i < 4; i++) {
  k.cyl(m.blue, -0.3 + i * 0.1, 0.97, 0.3 - (i % 2) * 0.07, 0.032, 0.032, 0.15);
  k.cyl(m.steel, -0.3 + i * 0.1, 1.07, 0.3 - (i % 2) * 0.07, 0.013, 0.016, 0.06);
 }
 k.rb(m.rust, 0.75, 0.985, -0.12, 0.4, 0.2, 0.24, 0.02, 0, -0.2, 0);
 k.cyl(m.steel, 0.62, 0.99, 0.015, 0.05, 0.05, 0.02, PI / 2, 0, 0);
 k.cyl(m.steel, 0.9, 1.2, -0.16, 0.006, 0.004, 0.34, 0, 0, -0.2);
 k.put(m.leather, new V.TorusGeometry(0.12, 0.03, 8, 20), -0.55, 0.92, -0.18, PI / 2, 0, 0);
 k.put(m.leather, new V.TorusGeometry(0.115, 0.03, 8, 20), -0.55, 0.96, -0.18, PI / 2, 0, 0);
 for (const [x, r] of [
  [-0.82, 0.12],
  [-0.55, 0.1],
  [0.56, 0.11]
 ]) {
  k.cyl(m.steel, x, 1.62, -0.44, r, r * 0.86, 0.045, PI / 2, 0, 0, 20);
  k.rb(m.steel, x, 1.62 + r + 0.1, -0.44, 0.02, 0.2, 0.01, 0.004);
 }
 k.rb(m.wood, 0, 1.93, -0.44, 2.05, 0.045, 0.045, 0.01);
 k.rb(m.wood, 0, 1.86, 0.44, 2.05, 0.045, 0.045, 0.01);
 for (const [x, z, r] of [
  [1.62, 0.15, 0.24],
  [1.55, -0.35, 0.2],
  [-1.6, 0.2, 0.22]
 ])
  k.put(m.canvas, new V.SphereGeometry(r, 14, 10).scale(1, 1.25, 0.9), x, r * 1.05, z, 0, x * 3, 0);
 // the lantern
 k.cyl(m.dark, 0.86, 1.7, 0.5, 0.055, 0.06, 0.03);
 k.cyl(m.dark, 0.86, 1.5, 0.5, 0.06, 0.06, 0.03);
 for (let i = 0; i < 4; i++) k.cyl(m.dark, 0.86 + cos((i * PI) / 2 + 0.7) * 0.052, 1.6, 0.5 + sin((i * PI) / 2 + 0.7) * 0.052, 0.005, 0.005, 0.19);
 k.put(m.dark, new V.TorusGeometry(0.05, 0.006, 6, 16), 0.86, 1.77, 0.5);
 k.rb(m.wood, 0.86, 1.83, 0.47, 0.04, 0.03, 0.2, 0.006);
 k.done(stall);
 const gl = new V.Mesh(new V.SphereGeometry(0.036, 12, 10).scale(1, 1.6, 1), new V.MeshBasicMaterial({color: new V.Color(5, 2.6, 0.9)}));
 gl.position.set(0.86, 1.59, 0.5);
 stall.add(gl);
 const s = new V.Mesh(
  new V.BoxGeometry(1.15, 0.33, 0.025),
  [0, 0, 0, 0, sign(), 0].map((x, i) => (i === 4 ? x : m.wood))
 );
 s.position.set(-0.12, 2.16, 0.92);
 s.rotation.x = -0.08;
 s.castShadow = true;
 stall.add(s);
 stall.traverse(o => {
  if (o.isMesh) {
   o.castShadow = o !== gl;
   o.receiveShadow = true;
  }
 });
 scene.add(stall);
 // the person: a broad hat and a poncho
 man = makeBody('human', {tint: 3});
 man.pack.visible = false;
 man.show(false);
 hat = new V.Group();
 const h = new Kit();
 h.put(
  m.leather,
  new V.LatheGeometry(
   [
    [0.0, 0.15],
    [0.055, 0.155],
    [0.1, 0.135],
    [0.118, 0.07],
    [0.122, 0.02],
    [0.2, 0.0],
    [0.27, 0.022],
    [0.275, 0.012],
    [0.2, -0.012],
    [0.11, -0.005]
   ].map(p => new V.Vector2(...p)),
   26
  ),
  0,
  0,
  0
 );
 h.put(m.dark, new V.TorusGeometry(0.121, 0.012, 6, 26), 0, 0.03, 0, PI / 2, 0, 0);
 h.done(hat);
 scene.add(hat);
 cape = new V.Group();
 const c = new Kit(),
  lg = new V.LatheGeometry(
   [
    [0.085, 0.2],
    [0.15, 0.15],
    [0.235, 0.05],
    [0.29, -0.12],
    [0.335, -0.34],
    [0.35, -0.36],
    [0.33, -0.34],
    [0.28, -0.12],
    [0.22, 0.04],
    [0.08, 0.18]
   ].map(p => new V.Vector2(...p)),
   30
  );
 const pa = lg.attributes.position;
 for (let i = 0; i < pa.count; i++) {
  const x = pa.getX(i),
   y = pa.getY(i),
   z = pa.getZ(i),
   a = atan2(z, x),
   f = 1 + 0.05 * sin(a * 7) * clamp(0.1 - y, 0, 0.5) * 2;
  pa.setXYZ(i, x * f, y, z * f * 0.78);
 }
 lg.computeVertexNormals();
 c.put(dye('#6b5138'), lg, 0, 0, 0);
 for (const [y, r] of [
  [-0.2, 0.309],
  [-0.245, 0.32]
 ])
  c.put(RC, new V.TorusGeometry(r, 0.012, 4, 34).scale(1, 0.79, 1), 0, y, 0, PI / 2, 0, 0);
 c.done(cape);
 scene.add(cape);
 for (const g of [hat, cape])
  g.traverse(o => {
   if (o.isMesh) {
    o.castShadow = true;
    o.receiveShadow = true;
   }
  });
}
// ---- each trip ----
const TIPS = [
 '"Low on a raider car a harpoon takes a wheel. High, it takes the driver."',
 '"The pale thin one only moves when you look away. So look."',
 '"The big ones on the road? Go round. The truck loses that fight."',
 '"Red paint. They take you for one of them. Until you shoot."',
 '"Engine off, lights off, and most of them walk right past."',
 '"There is an engine in every garage. The one with eight cylinders is worth the weight."',
 '"White paint, and the roadblocks ask for half. Do not ask me why."',
 '"If the needle climbs and you see something, it may not be there."',
 '"Never stop on the bridge. Never."',
 '"Raiders lose their nerve when the truck shows teeth."'
];
function offers(ai) {
 const o = [],
  sell = (t, give, n, c, q = 2) =>
   o.push({
    t,
    c,
    n: q,
    go(p) {
     add(give, n);
     S.ui(1.4);
     note(p, 'Bought: ' + t);
    }
   });
 sell('12 shells', 'shells', 12, {scrap: 3}, 3);
 sell('20 bullets', 'bullets', 20, {scrap: 3}, 3);
 sell('A bandage', 'bandage', 1, {scrap: 2}, 3);
 o.push({
  t: 'A fuel can with 15 L',
  c: {scrap: 6},
  n: 2,
  go(p) {
   const s = cur,
    f = 1.25;
   addItem('can', s.x + sin(s.yaw) * f + cos(s.yaw) * (rnd() - 0.5) * 1.4, s.z + cos(s.yaw) * f - sin(s.yaw) * (rnd() - 0.5) * 1.4, {temp: true, L: 15});
   S.thud(s.x, s.z, 0.6);
   note(p, 'The can stands in front of the cart');
  }
 });
 const some = [
  ['A medkit', 'medkit', 1, {scrap: 5}, 1],
  ['An antidote', 'antidote', 1, {scrap: 5}, 1],
  ['A car part', 'part', 1, {scrap: 4}, 3],
  ['2 wires', 'wire', 2, {scrap: 3}, 2],
  ['A pipe bomb', 'pipebomb', 1, {scrap: 4}, 2],
  ['12 rifle rounds', 'rifle', 12, {scrap: 5}, 2],
  ['6 bolts', 'bolts', 6, {scrap: 3}, 2],
  ['2 food tins', 'food', 2, {scrap: 2}, 2],
  ['3 flares', 'flares', 3, {scrap: 4}, 1]
 ].filter(q => words(q[1], 1));
 for (let i = 0; i < 3; i++) sell(...some.splice(floor(rnd() * some.length), 1)[0]);
 const g = pick(
  [
   ['revolver', 'crossbow', 'smg'],
   ['shotgun', 'crossbow', 'smg'],
   ['rifle', 'shotgun', 'flaregun'],
   ['rifle', 'sniper', 'lmg']
  ][ai < 2 ? 0 : ai < 4 ? 1 : ai < 5 ? 2 : 3].filter(id => WPN[id])
 );
 o.push({
  t: WPN[g].n,
  d: 'One only',
  c: {scrap: ai < 2 ? 9 : 12, part: 1},
  n: 1,
  go(p) {
   giveGun(p, g);
   note(p, 'Bought: ' + WPN[g].n);
  }
 });
 o.push(
  {
   t: 'Sell a car part',
   c: {part: 1},
   n: 9,
   say: 'You get 4 scrap for it',
   go(p) {
    add('scrap', 4);
    note(p, 'Got 4 scrap');
   }
  },
  {
   t: 'Ask about the road',
   c: {scrap: 1},
   n: 3,
   go(p) {
    const s = -TR.p.z,
     q = GARAGES.map(g => g.s - s)
      .filter(e => e > 60)
      .sort((a, b) => a - b)[0];
    G.say?.(q && rnd() < 0.35 ? `"There is a garage about ${Math.round(q / 10) * 10} metres up the road. Roof still on."` : pick(TIPS), 7);
   }
  }
 );
 return o;
}
export function resetTraders(k) {
 if (!SPOTS.length && !stall) findSpots();
 if (cur) hide();
 cur = null;
 for (const s of SPOTS) for (const c of s.c) c.off = true;
 const from = [-400, 345, 668, 1040][k] + 40;
 T = [];
 // one in each stretch of the road, not always in the same place, and one stretch stays empty
 const G3 = [[0, 1], [2, 3], [4], [5, 6]],
  skip = k ? -1 : 1 + floor(rnd() * 3);
 G3.forEach((a, i) => {
  if (i === skip) return;
  const l = SPOTS.filter(s => a.includes(s.ai) && s.s > from);
  if (l.length) {
   const s = pick(l);
   for (const c of s.c) c.off = false;
   T.push(Object.assign(s, {o: offers(s.ai), seen: 0, told: 0, hide: 0, shut: false, cr: 0}));
  }
 });
}
function hide() {
 if (stall) stall.visible = hat.visible = cape.visible = false;
 man?.show(false);
 if (L) {
  const i = LAMPS.indexOf(L);
  if (i >= 0) LAMPS.splice(i, 1);
  L = null;
 }
}
export function stepTrader(P, d) {
 if (!T.length) return;
 const s = -TR.p.z;
 let b = null,
  bd = 95;
 for (const t of T) {
  let e = abs(t.s - s);
  for (const p of P) if (p.on) e = min(e, hypot(p.x - t.x, p.z - t.z));
  if (e < bd) {
   bd = e;
   b = t;
  }
 }
 if (b !== cur) {
  hide();
  cur = b;
  if (b) {
   if (!stall) build();
   stall.visible = hat.visible = cape.visible = true;
   stall.position.set(b.x, b.y, b.z);
   stall.rotation.y = b.yaw;
   man.show(true);
   b.my = b.yaw + PI;
   L = lamp(b.x + cos(b.yaw) * 0.86 + sin(b.yaw) * 0.6, b.y + 1.6, b.z - sin(b.yaw) * 0.86 + cos(b.yaw) * 0.6, '#ffb066', 17, 17);
  }
 }
 if (!b) return;
 const near = P.filter(p => p.on && p.mode === 'foot')
  .map(p => [hypot(p.x - b.x, p.z - b.z), p])
  .sort((x, y) => x[0] - y[0])[0];
 if (!b.seen && bd < 62 && abs(TR.p.z - b.z) < 70) {
  b.seen = 1;
  G.say?.('A lantern by the road. Somebody is trading', 5);
 }
 if (near && near[0] < 7 && !b.told) {
  b.told = 1;
  S.tone(1320, 1290, 0.5, 0.12, 0, 'sine', 4000);
  S.tone(1760, 1740, 0.6, 0.08, 0, 'sine', 4000, 0.09);
  G.say?.(
   pick([
    '"Easy. Guns down, scrap up."',
    '"Scrap is good. What do you need?"',
    '"You are still alive. Good. Dead people do not pay."',
    '"Quick. The lamp draws them."'
   ]),
   4
  );
 }
 // shot at, or the infected are close: down behind the cart
 let bad = M.some(m => m.b && m.s === 'hunt' && hypot(m.x - b.x, m.z - b.z) < 15);
 for (const p of P)
  if (p.on && p.mode === 'foot' && p.kick > 0.35) {
   const e = hypot(b.x - p.x, b.z - p.z);
   if (e < 18 && abs(wrap(atan2(-(b.x - p.x), -(b.z - p.z)) - p.wyaw)) < 0.2 + 0.5 / max(1, e) && !bad) {
    if (!b.shut) G.say?.('"That is it. I am closed."', 4);
    b.shut = true;
   }
  }
 b.bad = bad;
 b.cr = lerp(b.cr, bad || b.shut ? 1 : 0, ease(5, d));
}
/** what a player in front of the cart can do */
G.traderHere = p => {
 const b = cur;
 if (!b || p.carry) return null;
 const dx = p.x - b.x,
  dz = p.z - b.z,
  f = dx * sin(b.yaw) + dz * cos(b.yaw);
 if (f < 0 || hypot(dx, dz) > 2.7 || abs(wrap(atan2(dx, dz) - p.yaw)) > 1) return null;
 return b.shut
  ? {k: 'td', t: 'Closed', soft: 1}
  : b.bad
    ? {k: 'td', t: '"Get rid of them first!"', soft: 1}
    : {
       k: 'td',
       t: '{use}: trade',
       do() {
        open(p, 'trade', b);
       }
      };
};
G.tradePage = (p, b) => ({
 h: 'Trade',
 r: [
  ...b.o.map(o => ({
   t: o.t,
   s: o.say || (o.n > 0 ? cost(o.c) + (o.d ? '. ' + o.d : '') : 'Sold out'),
   ok: o.n > 0 && can(o.c) && !b.shut,
   do() {
    pay(o.c);
    o.n--;
    o.go(p);
    S.craft?.();
   }
  })),
  {
   t: 'Done',
   ok: true,
   do() {
    p.menu = null;
   }
  }
 ]
});
const A = {};
export function drawTrader(P, n, d) {
 const b = cur;
 if (!b || !stall?.visible) return;
 let t = null,
  e = 9;
 for (const p of P)
  if (p.on && p.mode === 'foot') {
   const q = hypot(p.x - b.x, p.z - b.z);
   if (q < e) {
    e = q;
    t = p;
   }
  }
 const cy = cos(b.yaw),
  sy = sin(b.yaw),
  bx = b.x - sy * 0.86,
  bz = b.z - cy * 0.86,
  want = t && !b.bad ? atan2(-(t.x - bx), -(t.z - bz)) : b.yaw + PI,
  lim = wrap(want - b.yaw - PI);
 b.my += wrap(b.yaw + PI + clamp(lim, -0.9, 0.9) - b.my) * ease(4, d);
 const at = (v, x, y, z) => v.set(b.x + x * cy + z * sy, b.y + y, b.z - x * sy + z * cy),
  sw = sin(n * 0.0011) * 0.02;
 at(w1, 0.3 + sw, 0.93 - b.cr * 0.12, -0.36);
 at(w2, -0.3 + sw, 0.93 - b.cr * 0.12, -0.36);
 Object.assign(A, {
  x: bx,
  y: ground(bx, bz),
  z: bz,
  yaw: b.my,
  ph: 0,
  spd: 0,
  crouch: b.cr,
  lean: 0.06,
  headPitch: t ? clamp(atan2((t.head?.y ?? b.y + 1.6) - b.y - 1.6, max(e, 1)), -0.4, 0.3) : 0,
  handL: w1,
  handR: w2
 });
 man.anim(A);
 const hd = man.p[2],
  ch = man.p[1];
 hat.position.copy(hd);
 hat.position.y += 0.052;
 hat.rotation.set(0.1 + b.cr * 0.25, b.my, 0, 'YXZ');
 cape.position.copy(ch);
 cape.position.y += 0.09;
 cape.rotation.set(b.cr * 0.4, b.my, 0, 'YXZ');
 if (L) L.i = 17 * (G.calm ? 1 : 0.93 + 0.07 * sin(n * 0.011) * sin(n * 0.0037));
}
