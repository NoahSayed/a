// Controllers first, then keyboard and mouse, then arrow keys for a second person.
import {G, T, abs, sign} from './core.js';
export const keys = new Set(),
 mouse = {x: 0, y: 0, l: false, r: false};
export const inp = {padErr: false};
export const pads = () => {
 try {
  return [...(navigator.getGamepads?.() || [])].filter(p => p && p.connected);
 } catch {
  inp.padErr = true;
  return [];
 }
};
export const NAME = {
 km: {
  use: 'E',
  light: 'F',
  alt: 'V',
  fire: 'Click',
  seat: 'Q',
  move: 'A and D',
  winch: 'R',
  horn: 'H',
  next: 'Q',
  toss: 'G',
  heal: 'T',
  bag: 'Tab',
  jump: 'Space',
  crouch: 'C',
  scan: 'X',
  aim: 'Right click',
  run: 'Shift'
 },
 ar: {
  use: '/',
  light: ',',
  alt: "'",
  fire: '.',
  seat: ';',
  move: 'Left and right',
  winch: "'",
  horn: '.',
  next: ';',
  toss: 'J',
  heal: 'I',
  bag: 'U',
  jump: 'N',
  crouch: 'K',
  scan: 'O',
  aim: 'Y',
  run: 'M'
 },
 pad: {
  use: 'A',
  light: 'B',
  alt: 'X',
  fire: 'RT',
  seat: 'Y',
  move: 'Left stick',
  winch: 'X',
  horn: 'RB',
  next: 'LB',
  toss: 'RB',
  heal: 'D-pad up',
  bag: 'D-pad down',
  jump: 'A',
  crouch: 'Right stick click',
  scan: 'D-pad left',
  aim: 'LT',
  run: 'Left stick click'
 }
};
export const nm = (p, k) => (NAME[p.src] || NAME.pad)[k];
export const none = () => ({
 mx: 0,
 my: 0,
 lx: 0,
 ly: 0,
 gas: 0,
 fire: false,
 use: false,
 light: false,
 alt: false,
 seat: false,
 run: false,
 horn: false,
 hand: false,
 reload: false,
 winch: false,
 next: false,
 toss: false,
 heal: false,
 bag: false,
 jump: false,
 crouch: false,
 scan: false,
 aim: false
});
export function read(src, d) {
 const k = c => keys.has(c),
  r = none();
 if (src === 'km') {
  r.mx = k('KeyD') - k('KeyA');
  r.my = k('KeyW') - k('KeyS');
  r.gas = r.my;
  r.lx = -mouse.x * T.mouse;
  r.ly = -mouse.y * T.mouse * (G.opt?.inv ? -1 : 1);
  mouse.x = mouse.y = 0;
  Object.assign(r, {
   fire: mouse.l,
   use: k('KeyE'),
   light: k('KeyF'),
   aim: mouse.r,
   alt: k('KeyV'),
   seat: k('KeyQ'),
   run: k('ShiftLeft'),
   horn: k('KeyH'),
   hand: k('Space'),
   reload: k('KeyR'),
   winch: k('KeyR'),
   next: k('KeyQ') || k('Digit1'),
   toss: k('KeyG'),
   heal: k('KeyT'),
   bag: k('Tab') || k('KeyB'),
   jump: k('Space'),
   crouch: k('KeyC'),
   scan: k('KeyX')
  });
  return r;
 }
 if (src === 'ar') {
  r.my = k('ArrowUp') - k('ArrowDown');
  r.gas = r.my;
  r.mx = k('ArrowRight') - k('ArrowLeft');
  r.lx = -r.mx * T.turn * 0.8 * d;
  r.tank = true;
  Object.assign(r, {
   fire: k('Period'),
   use: k('Slash'),
   light: k('Comma'),
   alt: k('Quote'),
   seat: k('Semicolon'),
   run: k('KeyM'),
   horn: k('Period'),
   hand: k('KeyN'),
   reload: k('KeyL'),
   winch: k('Quote'),
   next: k('Semicolon'),
   toss: k('KeyJ'),
   heal: k('KeyI'),
   bag: k('KeyU'),
   jump: k('KeyN'),
   crouch: k('KeyK'),
   scan: k('KeyO'),
   aim: k('KeyY')
  });
  return r;
 }
 const p = pads().find(q => 'p' + q.index === src);
 if (!p) return r;
 const z = v => {
   v = v || 0;
   const a = abs(v);
   return a < 0.16 ? 0 : (sign(v) * (a - 0.16)) / 0.84;
  },
  c = v => sign(v) * v * v,
  b = i => !!p.buttons[i]?.pressed,
  a = i => p.buttons[i]?.value || +b(i);
 r.mx = z(p.axes[0]);
 r.my = -z(p.axes[1]);
 r.lx = -c(z(p.axes[2])) * T.turn * d;
 r.ly = -c(z(p.axes[3])) * T.turn * 0.62 * d * (G.opt?.inv ? -1 : 1);
 r.gas = a(7) - a(6);
 Object.assign(r, {
  fire: b(7),
  use: b(0),
  light: b(1),
  alt: b(2),
  seat: b(3),
  aim: b(6),
  run: b(10),
  horn: b(5),
  hand: b(4),
  reload: b(3),
  winch: b(2),
  next: b(4) || b(15),
  scan: b(14),
  toss: b(5),
  heal: b(12),
  bag: b(13) || b(8),
  crouch: b(11)
 });
 return r;
}
export function rumble(p, ms, s, w = s) {
 const u = (G.opt?.rum ?? 100) / 100;
 if (!u) return;
 s *= u;
 w *= u;
 const q = pads().find(k => 'p' + k.index === p.src);
 try {
  q?.vibrationActuator?.playEffect('dual-rumble', {duration: ms, strongMagnitude: Math.min(1, s), weakMagnitude: Math.min(1, w)})?.catch?.(() => {});
 } catch {}
}
