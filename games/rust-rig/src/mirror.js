// The truck's mirrors: one small picture of what is behind, painted 20 times a second and shown in all three.
import {V, G, sin, abs, hypot, min, max, clamp, PI} from './core.js';
import {scene} from './stage.js';
const W = 256,
 H = 128,
 HOR = 50,
 F = 182,
 c = document.createElement('canvas');
c.width = W;
c.height = H;
const g = c.getContext('2d');
const tex = new V.CanvasTexture(c);
tex.colorSpace = V.SRGBColorSpace;
tex.generateMipmaps = false;
tex.minFilter = V.LinearFilter;
const mat = new V.MeshBasicMaterial({map: tex, fog: false, color: new V.Color(1.25, 1.25, 1.25)});
/** rounded glass of w by h metres that shows the part u0..u1, v0..v1 of the picture */
function glass(w, h, r, u0, u1, v0, v1) {
 const s = new V.Shape(),
  x = w / 2,
  y = h / 2;
 s.moveTo(-x + r, -y);
 s.lineTo(x - r, -y);
 s.absarc(x - r, -y + r, r, -PI / 2, 0);
 s.lineTo(x, y - r);
 s.absarc(x - r, y - r, r, 0, PI / 2);
 s.lineTo(-x + r, y);
 s.absarc(-x + r, y - r, r, PI / 2, PI);
 s.lineTo(-x, -y + r);
 s.absarc(-x + r, -y + r, r, PI, PI * 1.5);
 const q = new V.ShapeGeometry(s, 5),
  p = q.attributes.position,
  t = q.attributes.uv;
 for (let i = 0; i < p.count; i++) t.setXY(i, u0 + (p.getX(i) / w + 0.5) * (u1 - u0), v0 + (p.getY(i) / h + 0.5) * (v1 - v0));
 return new V.Mesh(q, mat);
}
export function hangMirrors(truck) {
 for (const e of [-1, 1]) {
  const o = new V.Group(),
   m = glass(0.164, 0.34, 0.03, e < 0 ? 0.26 : 0.5, e < 0 ? 0.5 : 0.74, 0.06, 1);
  o.position.set(1.35 * e, 2.02, -1.04);
  o.rotation.y = -0.24 * e;
  m.position.z = 0.0205;
  o.add(m);
  truck.add(o);
 }
 const o = new V.Group(),
  m = glass(0.23, 0.06, 0.02, 0.04, 0.96, 0.38, 0.86);
 o.position.set(0.34, 2.355, -0.88);
 o.rotation.set(0.15, -0.12, 0);
 m.position.z = 0.0155;
 o.add(m);
 truck.add(o);
}
const L = new V.Vector3(),
 A = [];
let next = 0;
const blob = (x, y, r, a, col) => {
 const q = g.createRadialGradient(x, y, 0, x, y, r);
 q.addColorStop(0, `rgba(${col},${a})`);
 q.addColorStop(0.25, `rgba(${col},${a * 0.55})`);
 q.addColorStop(1, `rgba(${col},0)`);
 g.fillStyle = q;
 g.fillRect(x - r, y - r, r * 2, r * 2);
};
function man(x, y, h, d, t, big) {
 const w = h * (big ? 0.34 : 0.2),
  s = sin(t) * h * 0.13;
 g.lineWidth = max(0.8, h * (big ? 0.16 : 0.1));
 g.lineCap = 'round';
 g.beginPath();
 g.moveTo(x - w * 0.3, y - h * 0.45);
 g.lineTo(x - w * 0.35 + s, y);
 g.moveTo(x + w * 0.3, y - h * 0.45);
 g.lineTo(x + w * 0.35 - s, y);
 g.moveTo(x - w * 0.45, y - h * 0.78);
 g.lineTo(x - w * 0.8, y - h * 0.55 - s);
 g.moveTo(x + w * 0.45, y - h * 0.78);
 g.lineTo(x + w * 0.8, y - h * 0.55 + s);
 g.stroke();
 g.beginPath();
 g.ellipse(x, y - h * 0.63, w * 0.5, h * 0.22, 0, 0, 7);
 g.ellipse(x, y - h * 0.92, h * 0.075, h * 0.09, 0, 0, 7);
 g.fill();
}
export function drawMirrors(n, TR, cars, mon, raiders, P) {
 if ((n < next && next - n < 1000) || !P.some(p => p.on && p.mode === 'seat' && p.seat < 2)) return;
 next = n + 50;
 const k = scene.fog.color.clone().convertLinearToSRGB(),
  col = (m, a) => `rgb(${(k.r * 255 * m + a) | 0},${(k.g * 255 * m + a) | 0},${(k.b * 255 * m + a * 1.2) | 0})`,
  j = min(1.5, abs(TR.spd) * 0.08),
  y0 = HOR + sin(n * 0.05) * j;
 let q = g.createLinearGradient(0, 0, 0, y0);
 q.addColorStop(0, col(0.55, 6));
 q.addColorStop(1, col(1.05, 10));
 g.fillStyle = q;
 g.fillRect(0, 0, W, y0 + 1);
 q = g.createLinearGradient(0, y0, 0, H);
 q.addColorStop(0, col(0.8, 6));
 q.addColorStop(1, col(0.35, 5));
 g.fillStyle = q;
 g.fillRect(0, y0, W, H - y0);
 g.fillStyle = col(0.45, 4);
 g.beginPath();
 g.moveTo(W / 2 - 1, y0);
 g.lineTo(W / 2 + 1, y0);
 g.lineTo(W / 2 + F * 1.1, H);
 g.lineTo(W / 2 - F * 1.1, H);
 g.fill();
 if (TR.on || TR.lights) blob(W / 2, H, 90, TR.gas < 0 ? 0.5 : 0.22, '190,24,10');
 A.length = 0;
 const add = (x, y, z, t, o) => {
  L.set(x, y, z);
  TR.toLocal(L, L);
  const d = L.z + 1;
  if (d > 4.5 && d < 95 && abs(L.x) < d * 0.8) A.push({x: W / 2 + (L.x / d) * F, y: y0 + ((2 - L.y) / d) * F, d, t, o});
 };
 for (const m of mon) if (m.b && m.s !== 'off' && m.s !== 'dead') add(m.x, m.y || TR.p.y - 0.8, m.z, 'm', m);
 for (const r of raiders) if (r.b && r.s !== 'dead' && !r.car) add(r.x, r.y || TR.p.y - 0.8, r.z, 'r', r);
 for (const a of cars) add(a.p.x, a.p.y + 0.3, a.p.z, 'c', a);
 A.sort((a, b) => b.d - a.d);
 for (const a of A) {
  const u = F / a.d,
   near = clamp(1 - a.d / 22, 0, 1),
   see = clamp(1 - a.d / 80, 0, 1),
   o = a.o;
  g.globalAlpha = see;
  if (a.t === 'c') {
   g.fillStyle = `rgb(${(10 + 70 * near) | 0},${(9 + 8 * near) | 0},${(11 + 6 * near) | 0})`;
   g.beginPath();
   g.roundRect(a.x - u * 0.95, a.y - u * 0.85, u * 1.9, u * 0.95, u * 0.2);
   g.roundRect(a.x - u * 0.7, a.y - u * 1.45, u * 1.4, u * 0.7, u * 0.25);
   g.fill();
   if (o.lights && !o.dead && o.on) {
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'lighter';
    for (const e of [-1, 1]) {
     blob(a.x + e * u * 0.66, a.y - u * 0.45, max(5, u * 1.5), 0.5, '255,226,170');
     blob(a.x + e * u * 0.66, a.y - u * 0.45, max(1.8, u * 0.34), 1, '255,248,225');
    }
    g.globalCompositeOperation = 'source-over';
   }
  } else {
   const big = o.t === 'brute' || o.t === 'watcher',
    h = u * (big ? 2.7 : o.t === 'crawler' || o.t === 'stray' ? 0.75 : 1.75);
   g.fillStyle = g.strokeStyle = `rgb(${(8 + 150 * near) | 0},${(7 + 26 * near) | 0},${(8 + 18 * near) | 0})`;
   man(a.x, a.y, h, a.d, n * 0.014 + a.x, big);
  }
 }
 g.globalAlpha = 1;
 if (TR.on && abs(TR.spd) > 6) {
  g.fillStyle = `rgba(${(k.r * 255 + 30) | 0},${(k.g * 255 + 26) | 0},${(k.b * 255 + 22) | 0},${min(0.3, abs(TR.spd) * 0.012)})`;
  g.fillRect(0, y0 - 3, W, 16);
 }
 // dirt and a crack
 g.fillStyle = 'rgba(60,44,26,.2)';
 for (let i = 0; i < 9; i++) g.fillRect((i * 53) % W, (i * 37) % H, 14 + i * 3, 2);
 tex.needsUpdate = true;
}
