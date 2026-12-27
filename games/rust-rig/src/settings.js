// Everything a player can set, in one list. Each line changes something real; `use()` hands the values to the rest of the game.
import {G, T} from './core.js';
import {S} from './sound.js';
const DEF = {
 q: 1,
 res: 100,
 slow: 1,
 bright: 100,
 sat: 100,
 fov: 0,
 grain: 1,
 lens: 1,
 vol: 80,
 wx: 100,
 eng: 100,
 rad: 100,
 mouse: 100,
 stick: 100,
 inv: 0,
 aim: 2,
 rum: 100,
 text: 100,
 dot: 1,
 goal: 1,
 split: 0,
 shake: 100,
 calm: 0,
 fps: 0,
 scare: 1,
 build: 1,
 intro: 1
};
const LIST = [
 [
  'Picture',
  [
   ['q', 'Graphics', ['Low', 'Medium', 'High'], 'High needs a strong graphics card'],
   ['res', 'Sharpness', [50, 100, 5, '%'], 'Lower is faster and softer'],
   ['slow', 'When the game runs slowly', ['Leave it', 'Make it faster'], 'It lowers sharpness first, then graphics'],
   ['bright', 'Brightness', [60, 160, 5, '%']],
   ['sat', 'Colour', [0, 140, 10, '%']],
   ['fov', 'Wide view', [-10, 20, 2, '°'], 'How much you see to the sides'],
   ['grain', 'Film grain', ['Off', 'On']],
   ['lens', 'Raindrops on the lens', ['Off', 'On']]
  ]
 ],
 [
  'Sound',
  [
   ['vol', 'Everything', [0, 100, 5, '%']],
   ['wx', 'Wind and rain', [0, 150, 10, '%']],
   ['eng', 'Engines', [0, 150, 10, '%']],
   ['rad', 'Radio', [0, 150, 10, '%']]
  ]
 ],
 [
  'Controls',
  [
   ['mouse', 'Mouse speed', [20, 300, 10, '%']],
   ['stick', 'Stick speed', [30, 250, 10, '%']],
   ['inv', 'Look up and down', ['Normal', 'Flipped']],
   ['aim', 'Aim help on controllers', ['Off', 'A little', 'Normal', 'A lot'], 'Pulls your aim towards what is close to it'],
   ['rum', 'Vibration', [0, 100, 10, '%']]
  ]
 ],
 [
  'Screen',
  [
   ['text', 'Text size', [80, 150, 5, '%']],
   ['dot', 'Dot in the middle', ['Off', 'On']],
   ['goal', 'Goal at the top', ['Only when it changes', 'Always']],
   ['split', 'Two players', ['Side by side', 'Top and bottom']],
   ['shake', 'Camera shake', [0, 150, 10, '%']],
   ['fps', 'Show speed', ['Off', 'On'], 'Pictures per second, sharpness and your graphics card, in the corner'],
   ['calm', 'Less movement', ['Off', 'On'], 'No shake, no flicker, no speed stretch']
  ]
 ],
 [
  'Game',
  [
   ['intro', 'Opening film', ['Never', 'Once each time you play', 'Every trip']],
   ['scare', 'Sudden scares', ['Off', 'On'], 'Faces and noises nobody can shoot. Enemies stay']
  ]
 ]
];
const KEY = 'rust-rig-set',
 $ = i => document.getElementById(i);
export const OPT = (G.opt = {...DEF});
let tab = 0,
 on = () => {};
if (matchMedia('(prefers-reduced-motion:reduce)').matches) OPT.calm = DEF.calm = 1;
/** old: what the save from before this list knew */
export function loadOpt(old) {
 OPT.q = old.q ?? 1;
 OPT.vol = Math.round((old.v ?? 0.8) * 100);
 try {
  const s = JSON.parse(localStorage.getItem(KEY) || '{}');
  for (const k in DEF) if (typeof s[k] === 'number' && isFinite(s[k])) OPT[k] = s[k];
 } catch {}
 use();
}
const save = () => {
 try {
  localStorage.setItem(KEY, JSON.stringify(OPT));
 } catch {}
};
export function setOpt(k, v) {
 OPT[k] = v;
 use();
 save();
 on(k);
 show();
}
function use() {
 G.calm = !!OPT.calm;
 T.mouse = (0.0021 * OPT.mouse) / 100;
 T.turn = (2.7 * OPT.stick) / 100;
 T.assist = [0, 0.15, 0.26, 0.4][OPT.aim];
 T.assistPull = [0, 1.6, 2.6, 4][OPT.aim];
 S.mix(OPT.vol / 100, OPT.wx / 100, OPT.eng / 100, OPT.rad / 100);
 document.body.classList.toggle('nodot', !OPT.dot);
}
export function initSettings(changed) {
 on = changed;
 const T_ = $('tabs'),
  B = $('opts');
 T_.innerHTML = LIST.map((l, i) => `<button data-t="${i}">${l[0]}</button>`).join('');
 T_.onclick = e => {
  const b = e.target.closest('button');
  if (b) {
   tab = +b.dataset.t;
   show();
  }
 };
 B.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.k) setOpt(b.dataset.k, +b.dataset.v);
  else if (b.id === 'reset') {
   Object.assign(OPT, DEF);
   use();
   save();
   on('*');
   show();
  }
 });
 B.addEventListener('input', e => {
  const k = e.target.dataset.k;
  if (k) setOpt(k, +e.target.value);
 });
 show();
}
let drawn = -1;
function show() {
 const L = LIST[tab],
  B = $('opts');
 [...$('tabs').children].forEach((b, i) => b.setAttribute('aria-pressed', i === tab));
 if (drawn !== tab) {
  drawn = tab;
  B.innerHTML =
   L[1]
    .map(([k, n, r, d]) =>
     typeof r[0] === 'string'
      ? `<div class="op" role="group" aria-label="${n}"><b>${n}</b><div class="ch${r.join('').length > 22 ? ' wide' : ''}">${r.map((t, i) => `<button data-k="${k}" data-v="${i}">${t}</button>`).join('')}</div>${d ? `<small>${d}</small>` : ''}</div>`
      : `<label class="op"><b>${n}</b><div class="rg"><input type="range" data-k="${k}" min="${r[0]}" max="${r[1]}" step="${r[2]}"><output></output></div>${d ? `<small>${d}</small>` : ''}</label>`
    )
    .join('') +
   (tab === LIST.length - 1 ? '<div class="op"><b>All settings</b><div class="ch"><button id="reset">Back to how they were</button></div></div>' : '');
 }
 for (const e of B.querySelectorAll('[data-k]')) {
  const k = e.dataset.k;
  if (e.tagName === 'INPUT') {
   if (+e.value !== OPT[k]) e.value = OPT[k];
   const r = L[1].find(q => q[0] === k);
   e.style.setProperty('--p', ((OPT[k] - r[2][0]) / (r[2][1] - r[2][0])) * 100 + '%');
   e.nextElementSibling.textContent = (r[2][3] === '°' && OPT[k] > 0 ? '+' : '') + OPT[k] + r[2][3];
  } else e.setAttribute('aria-pressed', +e.dataset.v === OPT[k]);
 }
}
export const stepTab = k => {
 tab = (tab + k + LIST.length) % LIST.length;
 show();
};
