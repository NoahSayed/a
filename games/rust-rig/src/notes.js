// Papers people left behind. Every one tells a bit of the story and one true thing that helps. Read ones leave a mark on the map.
import {V, G, sin, cos, rng} from './core.js';
import {TOPS, INTER, root} from './world.js';
import {S} from './sound.js';
// at: where along the road its table stands, u: how far along the table, m: [metres, name] for the map
export const NOTES = [
 {
  at: -306,
  u: 0.36,
  h: 'To whoever takes my truck',
  t: 'She pulls to the left and the brakes are honest. The spare engine on the floor runs, and there is a flare gun by the bench. Take both. My sister Ines and I went ahead on foot, north, to the bridge.\nDusty'
 },
 {
  at: -217,
  u: 0.1,
  h: 'Written on the back of a bill',
  t: 'One of them has been lying at the fence for a week. Tonight its hand moved. If a dead one looks too tidy, shoot it once more. Do not go close to check.'
 },
 {
  at: 145,
  u: -0.3,
  h: 'Fuel log, last page',
  t: 'One pump still gives. Bring your own cans, I have none left. Raiders ask for twenty litres. If your tank is nearly dry they take scrap instead. The big truck I could not sell stands up the road, keys in it.',
  m: [176, 'Truck']
 },
 {
  at: 226,
  u: 0.3,
  h: 'Under a coffee cup',
  t: 'Everyone in Redfield left on the same night. The hunting guns are still in the steel safe at the far end of town. It takes a while to open, so have somebody watch the door.\nInes',
  m: [293, 'Gun safe']
 },
 {
  at: 427,
  u: 0.1,
  h: "Ranger's report, day 9",
  t: 'The tall one between the trees never moves while I look at it. So I look at it and walk backwards. It hates a lamp in the face. The dogs are easier: one loud bang and they run.'
 },
 {
  at: 527,
  u: -0.2,
  h: 'Loggers, read this',
  t: 'The road is blocked by a fallen tree. Our winch fuse is in the cabin, on the shelf, where the lanterns lead. And paint your truck red if you can. The gangs take red trucks for their own, until you shoot.'
 },
 {
  at: 837,
  u: 0.1,
  h: 'Rescue post, last shift',
  t: 'Put chains on the wheels before the ice hill, or hook the winch to a yellow post. The V8 from the snow plough is on the floor. It is strong and it drinks. Nothing up here is afraid of us, but all of it burns.',
  m: [760, 'Winch post']
 },
 {
  at: 966,
  u: 0.32,
  h: 'Guest book, Mountain Inn',
  t: 'Two nights, room 4. My brother was bitten on the arm. He sees people who are not there. The pharmacy in the city should still have antidote.\nInes',
  m: [1257, 'Pharmacy']
 },
 {
  at: 1096,
  u: -0.3,
  h: 'Menu, written over',
  t: 'They sit on the balconies and wait for you to stop. Do not park under the tall houses. The one with the swollen throat is worse: it is blind, but when it screams, the whole street comes. Shoot that one first.'
 },
 {
  at: 1117,
  u: -0.36,
  h: 'Gun shop, note to Karl',
  t: 'Karl, I took what I could carry. Both safes at the back are full and I lost the keys. You always said you could open them in two seconds. Show me.'
 },
 {
  at: 1247,
  u: 0.2,
  h: 'Car park, by the ramp',
  t: 'The heavy gun is by the workbench. It is slow to lift, so rest it on something. The van here still has petrol in it. Leave some for the next people. Somebody did it for us.'
 },
 {
  at: 1302.4,
  u: 0.1,
  h: 'Evacuation order',
  t: 'The last convoy waits behind the bridge gate. The gate needs one minute to rise and all of the city will hear it. Load every gun before you ring. Park across the road and keep the bed towards them.',
  m: [1648, 'Gate']
 },
 {
  at: 1301.6,
  u: -0.3,
  h: 'Hotel, room list',
  t: 'Room 12, Ines and Dusty. He is better since the pharmacy. He asked twice today if somebody took the truck. I said yes. I hope I am right.'
 },
 {
  at: 1569,
  u: 0.1,
  h: 'To whoever has my truck',
  t: 'If you read this, she made it all the way. So did we. We hold two seats for you in the last car. Do not stop on the bridge.\nDusty and Ines'
 }
];
let mat = null;
function paperMat() {
 if (mat) return mat;
 const c = document.createElement('canvas');
 c.width = 256;
 c.height = 352;
 const x = c.getContext('2d'),
  r = rng(9);
 x.fillStyle = '#d9ccaa';
 x.fillRect(0, 0, 256, 352);
 for (let i = 0; i < 900; i++) {
  x.fillStyle = `rgba(${r() < 0.5 ? '90,60,30' : '255,245,220'},${r() * 0.07})`;
  x.fillRect(r() * 256, r() * 352, r() * 22, r() * 10);
 }
 const g = x.createRadialGradient(190, 270, 8, 190, 270, 46);
 g.addColorStop(0, 'rgba(110,70,30,.02)');
 g.addColorStop(0.82, 'rgba(110,70,30,.10)');
 g.addColorStop(0.92, 'rgba(96,56,22,.42)');
 g.addColorStop(1, 'rgba(110,70,30,0)');
 x.fillStyle = g;
 x.fillRect(0, 0, 256, 352);
 x.strokeStyle = 'rgba(40,34,52,.85)';
 x.lineWidth = 2;
 x.lineCap = 'round';
 for (let l = 0; l < 13; l++) {
  let u = 24;
  const y = 44 + l * 21,
   e = l === 12 ? 110 : 210 + r() * 24;
  while (u < e) {
   const w = 10 + r() * 30;
   x.beginPath();
   x.moveTo(u, y);
   for (let k = 0; k < w; k += 4) x.lineTo(u + k, y + (r() - 0.5) * 7);
   x.stroke();
   u += w + 7;
  }
 }
 x.fillStyle = 'rgba(70,46,20,.16)';
 x.fillRect(0, 174, 256, 3);
 x.fillRect(127, 0, 2, 352);
 const t = new V.CanvasTexture(c);
 t.colorSpace = V.SRGBColorSpace;
 t.anisotropy = 4;
 return (mat = new V.MeshStandardMaterial({map: t, roughness: 0.95, side: V.DoubleSide, emissive: '#d9ccaa', emissiveMap: t, emissiveIntensity: 0.035}));
}
/** lay the papers on their tables */
export function notesInit() {
 const r = rng(31);
 NOTES.forEach((n, i) => {
  let b = null,
   bd = 9;
  for (const t of TOPS) {
   const e = Math.abs(t.s - n.at) + (t.used ? 20 : 0);
   if (e < bd) {
    bd = e;
    b = t;
   }
  }
  if (!b) return;
  b.used = 1;
  const u = b.w * n.u,
   v = b.d * 0.12,
   x = b.x + cos(b.yaw) * u + sin(b.yaw) * v,
   z = b.z - sin(b.yaw) * u + cos(b.yaw) * v,
   // a sheet that was folded: two soft bends and one lifted corner
   g = new V.PlaneGeometry(0.21, 0.29, 6, 8),
   p = g.attributes.position;
  for (let k = 0; k < p.count; k++) {
   const a = p.getX(k) / 0.105,
    c = p.getY(k) / 0.145;
   p.setZ(k, 0.003 + 0.006 * Math.abs(c) + 0.004 * Math.abs(a) + (a > 0.5 && c > 0.5 ? 0.05 * (a - 0.5) * (c - 0.5) * 4 * 0.35 : 0));
  }
  g.computeVertexNormals();
  const m = new V.Mesh(g, paperMat());
  m.rotation.order = 'YXZ';
  m.rotation.set(-Math.PI / 2, b.yaw + (r() - 0.5) * 0.9, 0);
  m.position.set(x, b.y, z);
  m.receiveShadow = true;
  root.add(m);
  n.i = i;
  INTER.push({k: 'note', x, z, y: b.y, r: 1.25, s: -z, n});
 });
}
export const readCount = () => Object.keys(G.read || {}).length;
export function readNote(n) {
 G.read ??= {};
 if (!G.read[n.i]) {
  G.read[n.i] = 1;
  if (n.m) G.newMark = true;
  G.saveRead?.();
 }
 S.noise(0.22, 3100, 0.14, 0, 'bandpass', 1200);
}
