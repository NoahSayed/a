import {stepChase, CH, resetChase} from './chase.js';
import {V, G, T, smooth, sin, cos, hypot, min, max, abs, floor, clamp, lerp, ease, PI} from './core.js';
import {buildWorld, root, FIRES, LAMPS, roadX, ground, BLD, HOT, log, gate, route, NAV, CHECK, los, inside} from './world.js';
import {stepPuffs, liveBig, glareStart, glareEnd, fireLights} from './fx.js';
import {hangMirrors, drawMirrors} from './mirror.js';
import {
 setWeather,
 scene,
 Q,
 GPU,
 ren,
 U,
 sizeLook,
 setQuality,
 buildShaders,
 drawViews,
 mood,
 useLamps,
 drawFires,
 flashL,
 moon,
 puff,
 burst,
 DUST
} from './look.js';
import './rig.js';
import {notesInit, readCount, NOTES} from './notes.js';
import {stepTracks, clearTracks} from './tracks.js';
import {stepPrints, clearPrints} from './prints.js';
import {HP_, stepHarpoon, drawHarpoon, resetHarpoon} from './harpoon.js';
import {stepHaul, resetHaul, HAUL} from './haul.js';
import {stepEvents, resetEvents} from './events.js';
import {stepDrop, drawDrop, resetDrop, DROP} from './drop.js';
import {stepDog, drawDog, resetDog, dogInit, DOG} from './dog.js';
import {stepTrader, drawTrader, resetTraders, traders} from './trader.js';
import {NIGHTS, setNight, nightLamps} from './nights.js';
import {TR, SEATS, ENG, RIG, showRigs, W, stepTruck, drawTruck, stepLog} from './truck.js';
import {poseCargo, CAN, litres} from './cargo.js';
import {
 dress,
 P,
 ZOOM,
 startGrab,
 enterCar,
 makePlayer,
 stepPlayer,
 posePlayer,
 tally,
 stepMeter,
 stepItems,
 resetPlayer,
 itemsInit,
 items,
 live,
 inCab,
 hurt,
 knock,
 goDown,
 seated
} from './players.js';
import {M, stepM, poolInit, noise, spawn, hurtM, TY} from './monsters.js';
import {smash, stepShards, shards, boom} from './breaks.js';
import {loadStage, stepStory, radio, objective, NAMES, say} from './story.js';
import {stepRide, startRide, setRide, lead} from './ride.js';
TR.onGhostEnd = () => setRide(null);
import {stepSides} from './sides.js';
import {stepWrecks, WR} from './wrecks.js';
import {bag, words, WPN, curGun, magOf, page, stepThrown, stepUse, save as saveKit, loadKit, wipeKit, hasKit, mount, setMount, TH, supply} from './gear.js';
import {CARS, stepCars, drawCars, resetCars, addCar, warmCars, fitGun} from './cars.js';
import {torchGlare, hz, RA, stepRaiders, poolRaiders, clearRaiders, spawnRaider, raidCars, stageRaiders, hurtRaider, boardTruck} from './raiders.js';
import * as World from './world.js';
import {startYard, endYard, stepYard, goal} from './yard.js';
import {beginIntro, stepIntro, end as endIntro, cam as filmCam} from './intro.js';
import {S} from './sound.js';
import {DOOR} from './doors.js';
import {OPT, setOpt, loadOpt, initSettings, stepTab} from './settings.js';
import {read, none, keys, mouse, pads, nm, inp, rumble, NAME} from './input.js';
import {makeBody} from './body.js';
const $ = i => document.getElementById(i),
 v1 = new V.Vector3();
buildWorld();
scene.add(root);
poolInit();
dogInit();
poolRaiders();
itemsInit();
notesInit();
for (const f of FIRES) f.home = 1;
// ---- settings and joining ----
let qual = 1,
 auto = 1,
 stage = 0,
 rigPick = null,
 joined = ['km'],
 W0 = 0,
 H0 = 0;
try {
 const s = JSON.parse(localStorage.getItem('rust-rig-2') || '{}');
 loadOpt(s);
 qual = !location.hash.startsWith('#debug') && (GPU.soft || (GPU.weak && OPT.slow)) ? 0 : OPT.q;
 G.best = s.b || 0;
 G.read = s.n || {};
 G.nights = s.w || 1;
 setNight(s.c || 1);
} catch {
 loadOpt({});
}
const save = () => {
 try {
  localStorage.setItem('rust-rig-2', JSON.stringify({q: OPT.q, b: G.best, v: OPT.vol / 100, n: G.read, w: G.nights, c: G.night}));
 } catch {}
};
G.saveRead = save;
const LAB = {km: 'Keyboard and mouse', ar: 'Arrow keys'},
 label = k => (k ? LAB[k] || 'Controller ' + (+k.slice(1) + 1) : 'Press a button');
// a phone or a tablet: nobody can play with a finger. The start button comes when a controller or a real keyboard says something
const PHONE = matchMedia('(hover: none) and (pointer: coarse)').matches || /Android|iPhone|iPad|iPod/.test(navigator.userAgent);
let hasKeys = false;
const onlyFinger = () => PHONE && !hasKeys && !pads().length;
// one page at a time: the main menu or the pause screen, and the pages that open from them
function goPage(id) {
 for (const i of ['menu', 'pause', 'trip', 'set', 'ctl']) $(i).hidden = i !== id;
 $(id).scrollTop = 0;
 pf && pick_($(id).querySelector('.go'));
 menu();
}
const homePage = () => goPage(G.mode === 'pause' ? 'pause' : 'menu');
function menu() {
 const need = onlyFinger();
 $('go').hidden = need;
 $('need').hidden = $('watch').hidden = !need;
 $('who4').hidden = document.querySelector('#menu [data-p=trip]').hidden = need;
 $('full').hidden = PHONE && !document.fullscreenEnabled;
 $('slots').innerHTML = [0, 1, 2, 3].map(i => `<div class="${joined[i] ? 'in' : ''}"><b>Player ${i + 1}</b>${label(joined[i])}</div>`).join('');
 $('soft').hidden = need || !GPU.soft || location.hash.startsWith('#debug');
 $('info').textContent = inp.padErr
  ? 'Controllers are blocked on this page. Download the game file and open it in Chrome.'
  : 'Press a button on each controller to join. The arrow keys can join too.' +
    (joined.some(k => k[0] === 'p') ? ' Stick or d-pad to choose, A to pick, B to leave.' : '');
 [...$('stage').children].forEach((b, i) => {
  b.setAttribute('aria-pressed', i === stage);
  b.disabled = i > G.best;
 });
 [...$('night').children].forEach((b, i) => {
  b.setAttribute('aria-pressed', i + 1 === G.night);
  b.disabled = i + 1 > G.nights;
 });
 $('nightt').textContent = NIGHTS[G.night - 1].n + '. ' + NIGHTS[G.night - 1].d + (G.nights < NIGHTS.length ? ' Reach the convoy to open the next night.' : '');
 {
  const own = rigPick || TR.rig;
  [...$('rig').children].forEach(b => {
   const k = b.dataset.k;
   b.setAttribute('aria-pressed', k === own);
   if (k === own) $('rigt').textContent = RIG[k].d[0].toUpperCase() + RIG[k].d.slice(1) + '. You can still change your mind in the yard.';
  });
 }
 $('wipeo').hidden = !hasKit();
 for (const b of $('bld').children) b.setAttribute('aria-pressed', +b.dataset.v === OPT.build);
 $('sum').textContent = need ? '' : NAMES[stage] + ', night ' + G.night + ', ' + RIG[rigPick || TR.rig].n.replace(/^the /, '');
 if (!$('wipe').dataset.a) $('wipe').textContent = 'Start with nothing';
}
function joinSrc(k) {
 if (joined.includes(k) || (joined.length > 3 && joined[0] !== 'km')) return;
 if (joined.length === 1 && joined[0] === 'km' && k !== 'ar' && !joined.kept) {
  joined = [k];
  joined.kept = true;
 } else if (joined.length < 4) joined.push(k);
 menu();
}
World.setFog?.(scene.fog);
let roofT = 0;
setTimeout(warmCars, 400);
const carOn = [],
 REV = () => clamp(TR.rpm || 0, 0, 1);
NAV.more.push(add => {
 if (hypot(TR.v?.x || 0, TR.v?.z || 0) < 3)
  for (let z = TR.z0 + 1.1; z < TR.z1; z += 0.95) {
   const w = TR.toWorld(v1.set(0, 1, min(z, TR.z1 - 1.1)), v1);
   add(w.x, w.z, 1.2);
  }
 for (const c of CARS) if (hypot(c.v.x, c.v.z) < 2) for (const k of [-1.35, -0.45, 0.45, 1.35]) add(c.p.x - sin(c.yaw) * k, c.p.z - cos(c.yaw) * k, 0.95);
});
const spots = [];
function people() {
 joined.forEach((k, i) => {
  if (!P[i]) {
   P[i] = makePlayer(i);
   scene.add(P[i].torch);
   spots.push(P[i].torch);
  }
 });
 P.forEach((p, i) => {
  p.on = !!joined[i];
  p.src = joined[i] || null;
  p.torch.visible = p.on;
  if (!p.on) {
   p.mode = 'dead';
   p.seat = -1;
   p.body.show(false);
   p.phan.show(false);
   p.wrong.show(false);
   p.wgun.visible = false;
  }
 });
 setQuality(qual, [...TR.spots, ...spots]);
}
let seen = false,
 goalT = 0;
G.onTrip = () => {
 const g = $('goal');
 g.children[0].textContent = 'Reach the convoy';
 g.children[1].textContent = 'It leaves the city bridge at dawn. ' + ((World.hold.s + 440) / 1000).toFixed(1) + ' km of bad road to the north';
 g.style.opacity = 1;
 goalT = setTimeout(() => (g.style.opacity = 0), 7500);
};
/** k: where the trip starts. again: from there once more. watch: only the film, then back to the menu */
function start(k, again, watch) {
 S.init();
 people();
 TR.onGhostEnd();
 loadKit();
 if (rigPick) TR.setRig(rigPick);
 loadStage(k, true);
 startRide(again ? max(1, k) : k);
 supply(k, P.filter(p => p.on).length);
 nightLamps(LAMPS);
 resetTraders(k);
 resetDog(k);
 resetDrop(k);
 resetHaul(k);
 resetEvents(k);
 resetHarpoon();
 endYard();
 if (k === 0 && !again) startYard(OPT.build > 0);
 (clearTracks(), clearPrints());
 G.fires.push(...FIRES.map(f => ({...f})));
 const film = watch || (k === 0 && !again && (OPT.intro === 2 || (OPT.intro === 1 && !seen)));
 G.mode = film ? 'intro' : 'play';
 for (const i of ['menu', 'trip', 'set', 'ctl', 'end', 'pause']) $(i).hidden = true;
 $('goal').style.opacity = 0;
 clearTimeout(goalT);
 if (film) {
  seen = !watch;
  $('hud').hidden = true;
  beginIntro(() => {
   if (watch) return toMenu();
   G.mode = 'play';
   $('obj').hidden = $('hud').hidden = false;
   G.msgT = 7;
   held();
   lock();
   size();
   if (!G.yard) G.onTrip();
  });
 } else if (k === 0 && !again && !G.yard) G.onTrip();
 document.body.classList.remove('pz');
 $('obj').hidden = film;
 $('fade').style.opacity = 0;
 for (const p of P) p.rect = {x: 0, y: 0, w: 1, h: 1, new: true};
 held();
 lock();
 size();
 readyThen();
}
const lock = () => {
  if (joined.includes('km'))
   try {
    $('gl')
     .requestPointerLock?.()
     ?.catch?.(() => {});
   } catch {}
 },
 unlock = () => {
  try {
   document.exitPointerLock?.();
  } catch {}
 };
function pause(why = '') {
 if (G.mode !== 'play') return;
 $('lost').textContent = why;
 G.mode = 'pause';
 document.body.classList.add('pz');
 $('pause').hidden = false;
 keys.clear();
 mouse.l = mouse.r = false;
 unlock();
 S.engine(false, 0);
 for (const k of ['wind', 'rain', 'roll', 'fire', 'radio']) S.set(k, 0);
}
const held = () => {
 for (const p of P) p.pr = {use: 1, fire: 1, light: 1, alt: 1, seat: 1, crouch: 1, jump: 1, horn: 1, next: 1, toss: 1, winch: 1, reload: 1};
};
function resume() {
 G.mode = 'play';
 document.body.classList.remove('pz');
 for (const i of ['pause', 'set', 'ctl']) $(i).hidden = true;
 held();
 lock();
}
function toMenu() {
 G.mode = 'menu';
 endYard();
 people();
 loadKit();
 loadStage(0, true);
 G.fires.push(...FIRES.map(f => ({...f})));
 document.body.classList.remove('pz');
 $('menu').hidden = false;
 for (const i of ['end', 'pause', 'trip', 'set', 'ctl', 'obj', 'hud']) $(i).hidden = i !== 'hud' ? true : false;
 $('fade').style.opacity = 0;
 unlock();
 S.engine(false, 0);
 menu();
}
// every player gets one line and one title: the thing they did most of
const TITLES = [
 ['k', 'Exterminator', 2],
 ['r', 'Raider hunter', 1],
 ['m', 'Getaway driver', 400],
 ['h', 'Medic', 1],
 ['f', 'Fuel runner', 8],
 ['d', 'Always on the ground', 2]
];
function who() {
 const L = P.filter(p => p.on),
  el = $('who');
 el.innerHTML = '';
 const got = new Map(),
  left = new Set(L);
 const C = [];
 for (const [k, t, need] of TITLES) {
  const all = L.reduce((a, p) => a + (p.tal?.[k] || 0), 0);
  for (const p of L) {
   const v = p.tal?.[k] || 0;
   if (v >= need) C.push([v / all + (k === 'd' ? -0.35 : 0) + (v / need) * 0.004, p, t, k]);
  }
 }
 C.sort((a, b) => b[0] - a[0]);
 const used = new Set();
 for (const [, p, t, k] of C)
  if (left.has(p) && !used.has(k)) {
   got.set(p, t);
   left.delete(p);
   used.add(k);
  }
 for (const p of L) {
  const s = p.tal || {},
   r =
    [
     s.k ? floor(s.k) + ' infected' : '',
     s.r ? floor(s.r) + (s.r > 1 ? ' raiders' : ' raider') : '',
     s.m > 50 ? 'drove ' + (s.m < 950 ? floor(s.m / 10) * 10 + ' m' : (s.m / 1000).toFixed(1) + ' km') : '',
     s.f >= 1 ? floor(s.f) + ' L poured' : '',
     s.h ? 'helped ' + s.h + (s.h > 1 ? ' times' : ' time') : '',
     s.d ? 'down ' + s.d + (s.d > 1 ? ' times' : ' time') : ''
    ]
     .filter(Boolean)
     .join(', ') || 'Kept very quiet';
  const d = document.createElement('div'),
   b = document.createElement('b'),
   i = document.createElement('i'),
   q = document.createElement('span');
  b.textContent = L.length > 1 ? 'Player ' + (p.i + 1) : 'You';
  i.textContent = got.get(p) || 'Along for the ride';
  q.textContent = r;
  d.append(b, i, q);
  el.append(d);
 }
}
G.finish = won => {
 G.mode = 'end';
 unlock();
 G.best = max(G.best, G.stage);
 const was = G.night,
  more = won && was === G.nights && was < NIGHTS.length;
 if (more) G.nights++;
 if (won && was < NIGHTS.length) setNight(was + 1);
 save();
 if (won) saveKit();
 const m = floor(G.t / 60),
  s = floor(G.t % 60),
  n = P.filter(p => p.on).length;
 $('et').textContent = won
  ? n > 1 && G.left < n
    ? `${G.left} of ${n} reached the convoy`
    : 'You reached the convoy'
  : n > 1
    ? 'Nobody made it'
    : 'You did not make it';
 $('ep').textContent =
  `${m} min ${s} s. ${G.shots} shots fired, ${G.kills} infected and ${G.rkills || 0} raiders down.${readCount() ? ` ${readCount()} of ${NOTES.length} notes found.` : ''} ` +
  (won
   ? 'You keep your guns, supplies and truck parts. ' +
     (was < NIGHTS.length ? (more ? 'A new night is open: ' : 'Next: ') + NIGHTS[was].n + '. ' + NIGHTS[was].d : 'That was the hardest night there is.')
   : 'You can start again from the ' + NAMES[G.stage].toLowerCase() + ' with what you had there.');
 who();
 $('again').textContent = won ? (was < NIGHTS.length ? 'Drive the next night' : 'Drive again') : 'Try again';
 $('again').onclick = () => start(won ? 0 : G.stage, !won);
 $('end').hidden = false;
 S.engine(false, 0);
 for (const k of ['wind', 'rain', 'roll', 'fire', 'radio']) S.set(k, 0);
};
// ---- truck events ----
Object.assign(TR.ev, {
 crash(v, p) {
  S.metal(p.x, p.z, min(1.8, v / 6));
  G.shake = max(G.shake, min(1, v / 9));
  noise(p.x, p.z, 40);
  for (const q of live())
   if (q.seat >= 0) {
    rumble(q, 250, min(1, v / 8));
    if (v > 8.5 && q.seat > 1 && q.mode === 'seat') knock(q, TR.v.x + sin(TR.yaw) * -v * 0.7, 3.8, TR.v.z - cos(TR.yaw) * v * 0.7, 1.6);
    else if (v > 7) hurt(q, (v - 6) * 2.6);
   }
 },
 broke(k) {
  S.metal(TR.p.x, TR.p.z, 1.4);
  const w = {
   engine: 'The engine has stopped. Repair it with scrap',
   fl: 'You lost a wheel',
   fr: 'You lost a wheel',
   rl: 'You lost a wheel',
   rr: 'You lost a wheel',
   doorL: 'The left door came off',
   doorR: 'The right door came off',
   lampL: 'A headlight broke',
   lampR: 'A headlight broke',
   bonnet: 'The bonnet came off',
   glass: 'The windscreen broke'
  }[k];
  if (w) say(w, 4);
  if (k === 'glass') S.glass(TR.p.x, TR.p.z);
  else if (k !== 'engine') shards('part', 5, TR.p.x, TR.p.y, TR.p.z, TR.v.x * 0.6, TR.v.z * 0.6);
 },
 hitBreakable(b, vx, vz, s) {
  smash(b, vx, vz, 3);
 },
 sound(n, k = 1) {
  const x = TR.p.x,
   z = TR.p.z;
  n === 'ignite'
   ? S.noise(0.8, 900, 0.5, 0, 'lowpass', 200)
   : n === 'glass' || n === 'crack'
     ? S.glass(x, z)
     : n === 'door'
       ? S.noise(0.12, 1500, 0.3, 0, 'bandpass', 500)
       : n === 'click' || n === 'hook' || n === 'fixed'
         ? S.ratchet()
         : n === 'miss'
           ? S.noise(0.1, 300, 0.4, 0, 'lowpass')
           : n === 'scrape'
             ? S.noise(0.1, 2200, 0.14, 0, 'bandpass')
             : n === 'crank'
               ? S.tone(74, 58, 0.2, 0.32, 0, 'sawtooth', 420)
               : n === 'start'
                 ? S.noise(1, 500, 0.7, 0, 'lowpass', 120)
                 : n === 'boost'
                   ? (S.noise(3.1, 1500, 0.42, 0, 'bandpass', 2600), S.noise(0.35, 420, 0.7, 0, 'lowpass', 140), S.tone(120, 310, 3, 0.13, 0, 'sawtooth', 900))
                   : n === 'bump'
                     ? S.thud(x, z, k)
                     : n === 'rope' || n === 'reel'
                       ? S.ratchet()
                       : n === 'skid'
                         ? S.noise(0.12, 1500, 0.16 * k, 0, 'bandpass')
                         : n === 'shift'
                           ? (S.noise(0.07, 420, 0.22, 0, 'lowpass', 160), S.tone(92, 60, 0.09, 0.1, 0, 'triangle', 300))
                           : n === 'stall'
                             ? S.tone(60, 28, 0.5, 0.35, 0, 'sawtooth', 300)
                             : S.metal(x, z, 0.4 * k);
 }
});
G.RA = RA;
G.CR = CARS;
DOOR.body = (o, vx, vz, s) => {
 S.thud(o.x, o.z, 1.2);
 if (o.t === 'raider') hurtRaider(o, s * 6, vx * 0.9, vz * 0.9, true, 2);
 else hurtM(o, s * 7, vx * 0.9, vz * 0.9, true, 2);
};
DOOR.snd = (n, k, T) => {
 const c = T?.own,
  {x, z} = c ? c.p : TR.p,
  [v, p] = S.at(x, z);
 if (n === 'open') {
  S.noise(0.05, 2600, 0.3 * v * k, p, 'bandpass', 1400);
  S.tone(210, 150, 0.32, 0.05 * v, p, 'sawtooth', 900, 0.05, 21);
 } else if (n === 'shut') {
  S.thud(x, z, 0.7 * k);
  S.noise(0.04, 2400, 0.4 * k * v, p, 'bandpass', 900, 0.02);
 } else if (n === 'rattle') for (let i = 0; i < 4; i++) S.noise(0.03, 2100, 0.4 * v, p, 'bandpass', 900, i * 0.09);
 else if (n === 'stop') S.metal(x, z, 0.4 * k);
 else S.metal(x, z, 0.8 * k);
 if (n === 'hit' || n === 'stop') for (const q of P) if (q.on && (c ? q.car === c : q.mode === 'seat' && q.seat < 2)) rumble(q, 120, min(1, 0.5 * k + 0.2));
};
CARS.ev.door = (c, x, y, z) => shards('part', 5, x, y, z, c.v.x * 0.6, c.v.z * 0.6);
Object.assign(CARS.ev, {
 crash(c, v, at) {
  S.metal(c.p.x, c.p.z, min(1.5, v / 7));
  noise(c.p.x, c.p.z, 36);
  G.shake = max(G.shake, 0.3 * S.at(c.p.x, c.p.z)[0] * min(1, v / 9));
  for (const q of P)
   if (q.car === c) {
    rumble(q, 220, min(1, v / 9));
    if (v > 9) hurt(q, (v - 8) * 2.4);
   }
 },
 boom(x, y, z, k) {
  boom(x, y, z, k, 'car');
 },
 hitBreakable(b, vx, vz, v) {
  smash(b, vx, vz, 3);
 },
 sound(n, x, z, k = 1) {
  n === 'glass'
   ? S.glass(x, z)
   : n === 'flat'
     ? S.noise(0.5, 2600, 0.3 * k * S.at(x, z)[0], 0, 'highpass', 700)
     : n === 'bump'
       ? S.noise(0.16, 170, 0.35 * k * S.at(x, z)[0])
       : n === 'scrape' || n === 'skid'
         ? S.noise(0.1, 2000, 0.1 * k * S.at(x, z)[0], 0, 'bandpass')
         : S.metal(x, z, 0.5 * k);
 },
 ranOver(c, o, v) {
  if (!o) return;
  const vx = c.v.x,
   vz = c.v.z;
  if (o.t === 'raider') hurtRaider(o, v * 16, vx * 0.9, vz * 0.9, true, 3);
  else if (o.t) {
   o.hp -= v * 8;
   hurtM(o, v * 8, vx * 0.9, vz * 0.9, true, 3);
  } else if (o.mode === 'foot') {
   hurt(o, v * 2.2);
   if (o.mode === 'foot') knock(o, vx, 2.8, vz, 1.6);
  }
 }
});
// ---- one tick ----
const CTX = {M, RA, spawn, spawnRaider, say, TY};
let q0 = [];
export function tick(raw, inputs) {
 const n = max(1, Math.ceil(raw / 0.0167)),
  d = raw / n;
 for (const p of P)
  if (p.on) {
   p.q = inputs ? inputs[p.i] || none() : read(p.src, raw);
   p.q.lx /= n;
   p.q.ly /= n;
  }
 for (let i = 0; i < n && G.mode === 'play'; i++) {
  G.t += d;
  if (!P.some(p => p.on && p.seat === 0 && p.mode === 'seat')) {
   TR.gas = 0;
   TR.boost = false;
   TR.steer *= 0.95;
   TR.hand = true;
  }
  if (!P.some(p => p.on && p.seat === 1 && p.mode === 'seat')) TR.search.on = false;
  for (const c of CARS)
   if (!c.who[0]) {
    c.gas = 0;
    c.hand = true;
   }
  for (const p of P) {
   G.by = p;
   stepPlayer(p, d, true);
   if (p.on && p.mode === 'seat' && (p.car ? p.car.who?.[0] === p : p.seat === 0)) tally('m', abs(p.car ? p.car.spd || 0 : TR.spd) * d, p);
  }
  G.by = null;
  stepTruck(d);
  stepHarpoon(d);
  const calm = stepYard(d);
  stepRide(d);
  stepSides(d);
  stepWrecks(d);
  if (!calm) {
   stepTrader(P, d);
   stepDog(P, d);
   stepDrop(P, d);
   stepHaul(P, d);
   stepEvents(d);
  }
  (stepTracks(), stepPrints(P));
  stepLog(d);
  if (!calm) stepRaiders(d);
  stepCars(d);
  if (!calm) for (const m of M) stepM(m, d);
  stepStory(d);
  if (!calm) stepChase(d, CTX);
  stepShards(d);
  stepThrown(d);
  stepUse(d);
  for (const p of P) if (p.on) stepMeter(p, d);
  stepItems(d);
  G.shake = max(0, G.shake - d * 1.5);
 }
}
// ---- who sees what ----
const cab = new V.PerspectiveCamera(66, 1, 0.05, 260);
for (let i = 5; i < 9; i++) cab.layers.enable(i);
const e1 = new V.Euler(0, 0, 0, 'YXZ'),
 qa = new V.Quaternion(),
 qb = new V.Quaternion();
const menuCam = new V.PerspectiveCamera(46, 1, 0.1, 260);
function groups() {
 const c = P.filter(p => p.on && inCab(p)),
  dead = P.filter(p => p.on && p.mode === 'dead'),
  a = [];
 if (c.length > 1) a.push([...c, ...dead]);
 else if (c.length) a.push([c[0], ...dead]);
 for (const p of P) if (p.on && !c.includes(p) && !dead.includes(p)) a.push([p]);
 if (!c.length) for (const p of dead) a.push([p]);
 return a.sort((x, y) => min(...x.map(p => p.i)) - min(...y.map(p => p.i)));
}
const LAY = [
 [],
 [[0, 0, 1, 1]],
 [
  [0, 0, 0.5, 1],
  [0.5, 0, 0.5, 1]
 ],
 [
  [0, 0, 0.5, 0.5],
  [0.5, 0, 0.5, 0.5],
  [0, 0.5, 1, 0.5]
 ],
 [
  [0, 0, 0.5, 0.5],
  [0.5, 0, 0.5, 0.5],
  [0, 0.5, 0.5, 0.5],
  [0.5, 0.5, 0.5, 0.5]
 ]
];
let vis = [];
function layout(d) {
 const g = groups(),
  L = LAY[g.length] || LAY[4],
  tall = H0 > W0,
  k = ease(G.calm ? 60 : 8, d);
 vis = g.map((ps, i) => {
  const p = ps[0];
  let [x, y, w, h] = L[i];
  if ((tall || OPT.split) && g.length === 2) [x, y, w, h] = [0, i * 0.5, 1, 0.5];
  else if (g.length === 2 && g[0].length > 1 !== g[1].length > 1) {
   const k = g[0].length > 1 ? 0.6 : 0.4;
   x = i ? k : 0;
   w = i ? 1 - k : k;
  }
  const r = p.rect;
  p.view = g.length;
  if (r.new) {
   Object.assign(r, {x, y, w, h, new: false, gone: false});
  }
  if (r.gone) {
   r.x = x > 0 ? 1 : x;
   r.y = y > 0 ? 1 : y;
   r.w = x > 0 ? 0 : w;
   r.h = y > 0 ? 0 : h;
   r.gone = false;
  }
  r.x = lerp(r.x, x, k);
  r.y = lerp(r.y, y, k);
  r.w = lerp(r.w, w, k);
  r.h = lerp(r.h, h, k);
  for (const c of ['x', 'y', 'w', 'h']) {
   const t = {x, y, w, h}[c];
   if (abs(r[c] - t) < 0.002) r[c] = t;
  }
  for (let j = 1; j < ps.length; j++) ps[j].rect.gone = true;
  return ps;
 });
 for (const p of P) if (!p.on) p.rect.gone = true;
}
// nobody ever looks out from inside a head: any body whose head is right at the eye is left out of that view
const inHead = [];
function clearEye(cam) {
 for (const m of inHead) m.visible = true;
 inHead.length = 0;
 const c = cam.position,
  see = b => {
   const m = b?.mesh;
   if (m?.visible && b.p[2].distanceToSquared(c) < 0.075) {
    m.visible = false;
    inHead.push(m);
   }
  };
 for (const p of P) {
  see(p.body);
  see(p.phan);
  see(p.wrong);
 }
 for (const m of M) see(m.b);
 for (const r of RA) see(r.b);
}
function cabView(ps) {
 const c = ps.filter(p => inCab(p));
 if (c.length < 2) return c[0]?.cam || ps[0].cam;
 const near_ = clamp((1.4 - (ps[0].rect.w * W0) / max(1, ps[0].rect.h * H0)) / 0.4, 0, 1);
 cab.near_ = near_;
 TR.toWorld(cab.position.set(0, 2.12 + 0.05 * near_, 1.12 - 0.13 * near_), cab.position);
 const l = c.find(p => p.seat === 0) || c[0],
  j = G.calm ? 0 : (G.shake * 0.022 * OPT.shake) / 100;
 cab.quaternion
  .copy(TR.q)
  .multiply(qa.setFromEuler(e1.set(-0.14 + 0.02 * near_ + l.lookP * 0.7 + (Math.random() - 0.5) * j, l.look * 0.75 + (Math.random() - 0.5) * j, 0)));
 cab.updateMatrixWorld(true);
 return cab;
}
const fxM = new V.Vector4();
const esc = t => String(t).replace(/[&<>]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;'})[c]);
const kc = (p, k) => {
  const t = nm(p, k),
   pad = /^(A|B|X|Y|LB|RB|LT|RT|D-pad.*|.*stick)$/.test(t) && /^p/.test(p.src || 'p');
  return `<span class="k${pad ? ' pad ' + (t.length < 2 ? t : '') : ''}">${esc(t)}</span>`;
 },
 keyed = (p, t) =>
  esc(t)
   .replace(/Hold \{(\w+)\}: /g, 'Hold {$1} to ')
   .replace(/[.,;] (?=\{)/g, '\u2003')
   .replace(/(\{\w+\}): (\w)/g, (_, k, c) => k + c.toUpperCase())
   .replace(/\{(\w+)\}:?/g, (_, k) => kc(p, k));
function menuHtml(p) {
 const g = page(p),
  m = p.menu,
  sm = p.rect.h * H0 < 430,
  n = g.r.length,
  show = clamp(floor((((p.rect.h * H0) / clamp(min((p.rect.w * W0) / 640, (p.rect.h * H0) / 360), 0.55, 1.5)) * 0.94 - 150) / 40), 3, 9),
  from = clamp(m.i - floor(show / 2), 0, max(0, n - show));
 return `<h3>${esc(g.h)}</h3>${g.svg ? g.svg.replace('<svg ', `<svg style="height:${Math.round(min(236, p.rect.h * H0 * 0.94 - (sm ? 118 : 150)))}px" `) + '<p>' + esc(g.txt) + '</p>' : ''}${g.note ? '<div class="pap">' + esc(g.note).replace(/\n(.*)$/, '<b>$1</b>') + '</div>' : ''}<ul>${g.r
  .slice(from, from + show)
  .map((r, i) => `<li class="${i + from === m.i ? 'on' : ''}${r.ok ? '' : ' no'}"><b>${esc(r.t)}</b><span>${esc(r.s || '')}</span></li>`)
  .join(
   ''
  )}</ul>${n > show ? `<div class="more">${n - from - show > 0 ? n - from - show + ' more below' : from + ' more above'}</div>` : ''}${p.ntT > 0 ? `<div class="nw">${keyed(p, p.nt)}</div>` : ''}${
  g.svg || g.note || g.h.startsWith('Notes')
   ? ''
   : `<div class="have">You have: ${
      ['scrap', 'cloth', 'wire', 'powder', 'chem', 'part']
       .filter(k => bag[k] > 0)
       .map(k => words(k, bag[k]))
       .concat(litres() > 0.5 ? [Math.round(litres()) + ' L of petrol in cans'] : [])
       .join(', ') || 'nothing to work with yet'
     }</div>`
 }<div class="keys">${kc(p, 'use')}Choose ${kc(p, 'light')}${g.back ? 'Back' : 'Close'}</div>`;
}
function hud() {
 const el = $('hud').children;
 for (let i = 0; i < 4; i++) {
  const v = el[i],
   ps = vis[i];
  if (!ps || G.mode === 'end') {
   v.hidden = true;
   continue;
  }
  const r = ps[0].rect;
  v.hidden = r.w * W0 < 120 || r.h * H0 < 90;
  if (v.hidden) continue;
  v.style.left = r.x * 100 + '%';
  v.style.top = r.y * 100 + '%';
  v.style.width = r.w * 100 + '%';
  v.style.height = r.h * 100 + '%';
  v.style.setProperty('--z', ((clamp(min((r.w * W0) / 640, (r.h * H0) / 360), 0.55, 1.5) * OPT.text) / 100).toFixed(2));
  const c = v.children,
   p = ps.find(q => q.ms) || ps[0],
   fmt = keyed;
  const set = (e, t) => {
   if (e.tx !== t) {
    e.tx = t;
    e.innerHTML = t;
   }
  };
  c[0].hidden = !((p.mode === 'foot' || (p.mode === 'seat' && p.seat > 1) || (p.mode === 'car' && p.cs > 0)) && !p.gr && !p.menu && !p.scan);
  set(c[1], p.gr ? '' : fmt(p, p.ms || ''));
  c[1].className = p.mode === 'seat' || p.mode === 'car' ? 'say low' : 'say';
  if (p.menu) set(c[1], '');
  c[2].hidden = !(p.show > 0);
  c[2].firstElementChild.style.width = clamp(p.show, 0, 1) * 100 + '%';
  const gun = (p.mode === 'foot' || (p.mode === 'seat' && p.seat > 1) || (p.mode === 'car' && p.cs > 0)) && !p.carry,
   cg = curGun(p),
   cw = WPN[cg.id];
  c[3].classList.toggle('drv', (p.mode === 'seat' && p.seat < 2) || (p.mode === 'car' && !p.cs));
  set(
   c[3],
   p.menu
    ? ''
    : gun && p.scan
      ? '<b>Scanner</b>' + kc(p, 'scan') + 'gun'
      : gun
        ? '<b>' +
          cw.n +
          '</b>' +
          (cw.melee ? '' : p.rel > 0 ? 'Reloading' : `<em class="${cg.n < 0.05 ? 'e' : ''}">${Math.ceil(cg.n - 0.01)}</em> / ${floor(bag[cw.a])}`)
        : p.carry?.k === 'can'
          ? `<b>Fuel can</b><em>${Math.round(p.carry.L)}</em> / ${CAN} L`
          : p.mode === 'seat'
            ? cabText()
            : p.mode === 'car'
              ? floor(p.car.fuel) + ' of ' + p.car.K.tank + ' L petrol' + (p.car.hp < 60 ? '\nCar damaged' : '')
              : ''
  );
  const mh = p.menu ? menuHtml(p) : '';
  if (c[5].mh !== mh) {
   c[5].mh = mh;
   c[5].innerHTML = mh;
  }
  c[5].hidden = !p.menu;
  c[5].classList.toggle('side', p.menu?.k === 'wear');
  const who = ps.find(q => q.ntT > 0);
  set(c[6], who && !p.menu ? keyed(who, who.nt) : '');
  set(
   c[7],
   p.mode === 'dead' || p.gr || p.menu
    ? ''
    : 'Health ' +
       Math.ceil(p.hp) +
       `<i><i style="width:${Math.ceil(clamp(p.hp, 0, 100))}%"></i></i>` +
       (p.bite ? '\nBitten' : '') +
       (p.rads > 25 ? '\nRadiation ' + Math.ceil(p.rads) : '')
  );
  c[7].className = 'hp' + (p.hp < 35 || p.bite ? ' low' : '');
  {
   const A = gun ? p.aim || 0 : 0,
    sc = cg.id === 'sniper' && A > 0.8;
   c[0].className = sc ? 'dot scope' : A > 0.5 ? 'dot off' : 'dot';
  }
  const g = p.gr,
   q = c[4],
   dr = p.dr;
  q.hidden = !(g || dr);
  if (g || dr) {
   const k = dr ? 'mash' : g.k,
    key = k === 'wiggle' ? nm(p, 'move') : k === 'still' ? 'Hands off' : nm(p, k === 'match' ? g.key : 'use');
   set(q.children[0], key);
   q.children[0].className = k === 'still' ? 'no' : k === 'match' ? 'hit' : 'mash';
   set(
    q.children[1],
    dr
     ? 'Tap to break free'
     : {
        mash: 'Tap fast to push it off',
        seat: 'Tap fast to stay in the truck',
        match: 'Press it now',
        wiggle: 'Left, right, left, right',
        still: 'Do not move or press anything'
       }[k]
   );
   q.children[2].firstElementChild.style.width = clamp(dr ? dr.n : k === 'match' ? g.kt / 1.35 : g.n, 0, 1) * 100 + '%';
  }
 }
 const o = G.msgT > 0 && G.msg ? G.msg : objective(),
  ob = $('obj');
 if (ob.textContent !== o) {
  ob.textContent = o;
  ob.t0 = performance.now();
 }
 ob.style.zoom = OPT.text / 100;
 ob.style.opacity = P.some(p => p.on && p.menu) ? 0 : OPT.goal || G.msgT > 0 || performance.now() - (ob.t0 || 0) < 9000 ? 1 : 0;
 $('obj').className = (G.msgT > 0 ? 'big' : '') + (vis.length > 1 ? ' split' : '');
}
const PN = {fl: 'Front left wheel', fr: 'Front right wheel', rl: 'Rear left wheel', rr: 'Rear right wheel'};
function cabText() {
 const a = [Math.ceil(TR.fuel) + ' of ' + (TR.tank || 100) + ' L petrol'];
 if (TR.up.boost) a.push(TR.bOn ? 'Boost!' : TR.bot > 0.3 ? 'Boost ready' : 'Boost ' + Math.floor(TR.bot * 100) + '%');
 for (const i of [0, 1]) if (TR.parts[i ? 'doorR' : 'doorL'] > 0 && TR.doorA[i] > 0.1) a.push((i ? 'Right' : 'Left') + ' door open');
 if (TR.lock[0] && TR.lock[1]) a.push('Doors locked');
 if (TR.batt < 35) a.push('Battery ' + Math.ceil(TR.batt) + '%');
 if (TR.fire > 0.05) a.push('Engine on fire');
 else if (TR.parts.engine < 55) a.push('Engine ' + Math.ceil(TR.parts.engine) + '%');
 for (const k in PN)
  if (TR.parts[k] <= 0) a.push(PN[k] + ' missing');
  else if (TR.parts[k] < 42) a.push(PN[k] + ' loose');
 return a.slice(0, 4).join('\n');
}
/* Surfaces are built ahead: once in the menu, again when the number of players changes, always before the trip starts */
const QUIET = location.hash.startsWith('#debug');
let built = 0,
 hold = null,
 joinT = 0;
function build(n) {
 if (built === n) return Promise.resolve();
 built = n;
 return buildShaders(n);
}
function readyThen(f) {
 if (QUIET || (built === joined.length && !hold)) {
  f?.();
  return;
 }
 $('wait').hidden = false;
 const h = (hold = build(joined.length).then(() => {
  if (hold === h) hold = null;
  $('wait').hidden = true;
  last = performance.now();
  f?.();
 }));
}
if (!QUIET) {
 G.building = true;
 const go = () =>
  G.lookReady
   ? (size(),
     (hold = build(1)).then(() => {
      hold = null;
      G.building = false;
      $('wait').hidden = true;
     }))
   : setTimeout(go, 30);
 $('wait').hidden = false;
 setTimeout(go, 30);
 setInterval(() => {
  if (G.mode !== 'menu' || hold || G.building || built === joined.length) {
   joinT = 0;
   return;
  }
  if (++joinT > 1) build(joined.length);
 }, 500);
}
/* Keeps the game smooth: measures real frame times and changes the number of pixels at once, by as much as is needed.
   When fewer pixels stop helping it drops the graphics level. When there is room again it goes back up, carefully */
const PACE = {a: [], t: 0, skip: 0, good: 0, bad: 0, top: 1, age: 0, lift: 0, wait: 25};
let fN = 0,
 fT = 0,
 fW = 0;
function speed(raw) {
 const e = $('fps');
 if (e.hidden === !!OPT.fps) e.hidden = !OPT.fps;
 if (!OPT.fps) return;
 fN++;
 fT += raw;
 fW = max(fW, raw);
 if (fT < 500) return;
 e.textContent =
  Math.round((fN * 1000) / fT) +
  ' per second, slowest ' +
  Math.round(fW) +
  ' ms, ' +
  G.inner +
  ' drawn, ' +
  ren.domElement.width +
  ' x ' +
  ren.domElement.height +
  ' shown, ' +
  Q[qual].name +
  ', ' +
  GPU.name.replace(/^ANGLE \(|Direct3D.*$|\(0x.*$/g, '').slice(0, 60);
 fN = fT = fW = 0;
}
function pace(raw) {
 speed(raw);
 if (!OPT.slow || (G.mode !== 'play' && G.mode !== 'intro') || document.hidden || raw > 1500) {
  PACE.a.length = PACE.t = 0;
  PACE.skip = 20;
  return;
 }
 if (PACE.skip-- > 0) return;
 PACE.a.push(raw);
 PACE.t += raw;
 if (PACE.t < 700 || PACE.a.length < (PACE.t > 2200 ? 3 : 8)) return;
 // the middle frame counts, so one long frame while something loads changes nothing
 const ms = PACE.a.sort((a, b) => a - b)[PACE.a.length >> 1],
  lo = qual ? 0.7 : 0.68;
 PACE.a.length = PACE.t = 0;
 PACE.ms = ms;
 PACE.age += 0.7;
 if (ms > 21.5) {
  PACE.good = 0;
  if (PACE.up) {
   PACE.top = auto * 0.93;
   PACE.up = 0;
  }
  if (PACE.lift && PACE.age - PACE.lift < 14) {
   /* the better level was too much after all: back, and wait longer before the next try */ PACE.lift = 0;
   PACE.wait *= 3;
   drop();
   return;
  }
  if (auto > lo + 0.01) {
   auto = max(lo, auto * clamp(Math.sqrt(17 / ms), 0.7, 0.94));
   PACE.skip = 6;
   PACE.bad = 0;
   size();
  } else if (qual > 0 && ms > 27 && ++PACE.bad > 3) drop();
 } else {
  PACE.bad = 0;
  if (ms < 18) {
   PACE.good++;
   if (auto < PACE.top - 0.02) {
    if (PACE.good > 4) {
     PACE.good = 0;
     PACE.up = 1;
     auto = min(PACE.top, auto * 1.1);
     PACE.skip = 6;
     size();
    }
   } else if (PACE.good > 4) {
    PACE.up = 0;
    if (PACE.top < 1 && PACE.good > 40) {
     PACE.top = 1;
     PACE.good = 0;
    } else if (qual < OPT.q && !GPU.soft && PACE.good * 0.7 > PACE.wait) {
     PACE.good = 0;
     PACE.lift = PACE.age;
     level(qual + 1, 0.75);
    }
   }
  } else PACE.good = 0;
 }
}
const level = (q, a) => {
  qual = q;
  auto = a;
  PACE.top = 1;
  PACE.skip = 25;
  PACE.bad = 0;
  setQuality(q, [...TR.spots, ...spots]);
  size();
 },
 drop = () => level(qual - 1, 0.9);
function size() {
 W0 = innerWidth;
 H0 = innerHeight;
 sizeLook(W0, H0, qual, (auto * OPT.res) / 100);
 $('cut').hidden = true;
}
export function render(n, d) {
 const eyes = [];
 TR.geiger = 0;
 glareStart();
 showRigs(d);
 drawTruck(n, d);
 drawHarpoon(P, d);
 drawTrader(P, n, d);
 drawDog(P, n, d);
 drawDrop(n, d);
 poseCargo();
 drawCars(n, d);
 torchGlare();
 glareEnd();
 drawMirrors(n, TR, CARS, G.M, RA, P);
 for (const p of P) {
  if (p.on) TR.geiger = max(TR.geiger, p.geig || 0);
  posePlayer(p, n, d);
  if (p.on && G.mode !== 'intro') eyes.push(p.cam.position);
 }
 if (G.mode === 'intro') eyes.push(filmCam.position);
 if (!eyes.length) eyes.push(TR.p);
 World.cull?.(eyes);
 for (const i of items) {
  i.g.visible = !i.gone && !i.by;
  if (i.g.visible) i.g.position.set(i.x, i.y, i.z);
 }
 flashL.intensity *= Math.exp(-20 * d);
 mood(G.mode === 'intro' ? -filmCam.position.z : -TR.p.z, n, d);
 for (const l of LAMPS)
  if (l.mesh) {
   const m = l.mesh.material;
   l.c0 ??= m.color.clone();
   const f = l.on === false ? 0.04 : l.flick && !G.calm ? (sin(n * 0.011 + l.x) * sin(n * 0.0027 + l.z) > l.flick ? 0.2 : 1) : 1;
   m.color.copy(l.c0).multiplyScalar(f * 1.7);
  }
 const fl = [...G.fires];
 if (TR.flame && TR.fire > 0.03) {
  TR.flame.id = 3;
  TR.flame.vx = TR.v.x;
  TR.flame.vz = TR.v.z;
  fl.push(TR.flame);
 }
 for (const h of hz.HZ) if (h.fl) fl.push(h.fl);
 for (const c of CARS) if (c.fire > 0.03 && c.flame) fl.push(c.flame);
 drawFires(fl, eyes, d);
 {
  const q = fireLights(fl, LAMPS, eyes, n);
  useLamps(q.length ? [...LAMPS, ...q] : LAMPS, eyes, n);
 }
 let fd = 99;
 for (const f of G.fires) for (const e of eyes) fd = min(fd, hypot(f.x - e.x, f.z - e.z));
 // roofs that keep the rain out: the three nearest buildings and the cab
 if ((roofT -= d) < 0) {
  roofT = 0.25;
  const at = b => {
   let m = 1e9;
   for (const p of P) if (p.on) m = min(m, hypot(max(b.x0 - p.x, 0, p.x - b.x1), max(b.z0 - p.z, 0, p.z - b.z1)));
   return m;
  };
  for (const b of BLD) b.nd = at(b);
  [...BLD]
   .sort((a, b) => a.nd - b.nd)
   .slice(0, 3)
   .forEach((b, i) => {
    U.cover.value[i].set(b.x0, b.x1, b.z0, b.z1);
    U.coverY.value.setComponent(i, b.y);
   });
 }
 U.cab.value.copy(TR.g.matrixWorld).invert();
 const c = eyes[0];
 moon.target.position.set(c.x, c.y, c.z);
 if (eyes.length > 1 && eyes.every(e => hypot(e.x - c.x, e.z - c.z) < 44)) {
  let x = 0,
   z = 0;
  for (const e of eyes) {
   x += e.x;
   z += e.z;
  }
  moon.target.position.set(x / eyes.length, c.y, z / eyes.length);
 }
 const st = (64 / moon.shadow.mapSize.x) * 8;
 moon.target.position.x = Math.round(moon.target.position.x / st) * st;
 moon.target.position.z = Math.round(moon.target.position.z / st) * st;
 moon.position.copy(moon.target.position).add(v1.set(35, 42, -52));
 if (G.mode === 'menu') {
  // the words stand on the left, on a phone held upright on top. The truck goes where they are not
  const tall = W0 < H0 * 1.15,
   a = (tall ? 0.34 : 0.72) + (G.calm ? 0 : sin(n / 9000) * 0.07),
   t = TR.p,
   R_ = tall ? 11.5 : 12.4,
   x = t.x - sin(a) * R_,
   z = t.z - cos(a) * R_;
  menuCam.position.set(x, ground(x, z) + 1.5, z);
  menuCam.fov = tall ? 52 : 36;
  menuCam.aspect = W0 / H0;
  const side = tall ? 0 : clamp(Math.tan((menuCam.fov * PI) / 360) * R_ * menuCam.aspect - 4.4, 0, 4.2);
  v1.set(cos(a), 0, -sin(a)).multiplyScalar(side);
  menuCam.lookAt(t.x + v1.x, t.y + (tall ? 3.6 : 1.25), t.z + v1.z);
  menuCam.updateProjectionMatrix();
  for (let i = 5; i < 9; i++) menuCam.layers.enable(i);
  drawViews([{cam: menuCam, x: 0, y: 0, cw: W0, ch: H0, fx: fxM.set(0, 0, 0, 0)}]);
  return;
 }
 if (G.mode === 'intro') {
  filmCam.aspect = W0 / H0;
  filmCam.updateProjectionMatrix();
  S.set('wind', 0.09, 300 + 70 * sin(n * 0.0007));
  for (let i = 0; i < 6; i++) {
   const c = CARS[i],
    on = !!c && c.on;
   if (on || carOn[i]) S.car(i, on, c?.gb?.r || 0, c ? c.p.x : 0, c ? c.p.z : 0);
   carOn[i] = on;
  }
  drawViews([{cam: filmCam, x: 0, y: 0, cw: W0, ch: H0, fx: fxM.set(0, 0, 0, 0)}]);
  return;
 }
 layout(d);
 const in0 = p => inCab(p) || p.mode === 'move';
 const muff = P.some(p => p.on) && P.every(p => !p.on || in0(p)) ? 0.45 + 0.35 * clamp(max(TR.doorA[0], TR.doorA[1]) * 2, 0, 1) : 1;
 S.set('wind', 0.05 * G.wind * muff, 240 + G.wind * 110 + 90 * sin(n * 0.0006));
 S.set('rain', G.rain * 0.2 * muff, muff < 1 ? 1500 : 2600);
 S.set('roll', min(0.32, abs(TR.spd) * 0.02), 130 + abs(TR.spd) * 22);
 S.set('fire', 0.12 / (1 + fd * 0.35));
 if (G.mode === 'play') radio(P.filter(p => p.on));
 S.engine(TR.on, REV(), TR.parts.engine < 40 ? 0.7 : 0, ENG[TR.eng].hz, ENG[TR.eng].loud);
 S.storm(G.mode === 'play' ? G.storm || 0 : 0);
 for (let i = 0; i < 6; i++) {
  const c = CARS[i],
   on = !!c && c.on && !c.dead && G.mode === 'play';
  if (on || carOn[i]) S.car(i, on, c?.gb?.r || 0, c ? c.p.x : 0, c ? c.p.z : 0);
  carOn[i] = on;
 }
 if (!(S.skT > n)) {
  const sl = max(...TR.wh.map(w => abs(w.slip || 0)));
  if (sl > 0.5 && abs(TR.spd) > 2) {
   S.skT = n + 140;
   S.noise(0.22, 1100, min(0.16, sl * 0.09) * muff, 0, 'bandpass', 800);
  }
 }
 const vw = vis
  .filter(ps => ps[0].rect.w > 0.02 && ps[0].rect.h > 0.02)
  .map(ps => {
   const r = ps[0].rect,
    cam = cabView(ps);
   cam.aspect = max(0.2, (r.w * W0) / (r.h * H0));
   cam.fov = clamp((2 * Math.atan(Math.tan(0.7) / max(cam.aspect, 0.75)) * 180) / PI, 56, 88) + OPT.fov;
   {
    const p = ps[0],
     A = p.mode === 'seat' && p.seat < 2 ? 0 : p.aim || 0,
     sv = G.calm
      ? 0
      : p.mode === 'seat' && p.mode !== 'foot'
        ? smooth(7, 21, abs(TR.spd))
        : p.mode === 'car' && p.car
          ? smooth(7, 24, hypot(p.car.v.x, p.car.v.z))
          : 0;
    p.sv = (p.sv || 0) + (sv - (p.sv || 0)) * 0.05;
    cam.fov += 7 * p.sv;
    if (p.mode === 'seat' && p.seat < 2) ((p.bv = (p.bv || 0) + ((TR.bOn && !G.calm ? 1 : 0) - (p.bv || 0)) * 0.09), (cam.fov += 9 * p.bv));
    if (A > 0) {
     const g = curGun(p).id,
      u = g === 'sniper' ? smooth(0.55, 1, A) : A;
     cam.fov = (2 * Math.atan(Math.tan((cam.fov * PI) / 360) / (1 + ((ZOOM[g] || 1) - 1) * u)) * 180) / PI;
    }
   }
   if (cam === cab) cam.fov *= 0.92 - 0.04 * (cam.near_ || 0);
   else if (((ps[0].mode === 'seat' && ps[0].seat < 2) || (ps[0].mode === 'car' && !ps[0].cs)) && cam.aspect > 1.2) cam.fov *= 1.21;
   cam.updateProjectionMatrix();
   const f = ps.length > 1 && cam === cab ? fxM.set(max(...ps.map(p => p.sc || 0)) * 0.6, 0, 0, 0).clone() : ps[0].fx;
   return {
    cam,
    pre: () => {
     clearEye(cam);
     const p = ps[0];
     for (const c of CARS) {
      const e = c.mt.u.uEye.value,
       s = p.mode === 'car' && p.car === c ? c.seats[p.cs] : null;
      if (s) e.set(...s.eye, s.x > 0.05 ? -1 : 1);
      else e.w = 0;
     }
    },
    x: r.x * W0,
    y: r.y * H0,
    cw: r.w * W0,
    ch: r.h * H0,
    fx: f
   };
  });
 if (vw.length) {
  drawViews(vw);
  for (const m of inHead) m.visible = true;
  inHead.length = 0;
 }
 hud();
}
// ---- loop ----
hangMirrors(TR.g);
let last = 0;
const was = {};
// ---- menus with a controller: stick or d-pad moves, A picks, B leaves ----
let pf = null,
 endT = 0;
const panel = () => ['trip', 'set', 'ctl', 'menu', 'end', 'pause'].map($).find(e => !e.hidden);
function pick_(e) {
 pf?.classList.remove('pf');
 pf = e;
 if (e) {
  e.classList.add('pf');
  e.scrollIntoView?.({block: 'nearest'});
 }
}
function padNav(pn, x, y) {
 const L = [...pn.querySelectorAll('button,summary,input')].filter(e => e.id !== 'full' && !e.disabled && e.offsetParent);
 if (!pf || !L.includes(pf)) return pick_(pn.querySelector('.go'));
 const m = e => {
   const r = e.getBoundingClientRect();
   return [r.x + r.width / 2, r.y + r.height / 2];
  },
  [cx, cy] = m(pf);
 let b = null,
  bd = 1e9;
 for (const e of L) {
  if (e === pf) continue;
  const [ex, ey] = m(e),
   dx = ex - cx,
   dy = ey - cy,
   a = dx * x + dy * y,
   o = x ? abs(dy) : abs(dx);
  if (a < 6 || (x && o > 16)) continue;
  const c = a + (y ? o * 0.12 : 0);
  if (c < bd) {
   bd = c;
   b = e;
  }
 }
 if (b) pick_(b);
 else if (y) pn.scrollBy(0, y * 140);
}
function poll() {
 const pn = G.mode === 'play' ? null : panel();
 if (!pn && pf) pick_(null);
 if (G.mode !== 'end') endT = last;
 for (const p of pads()) {
  const k = 'p' + p.index,
   b = i => !!p.buttons[i]?.pressed,
   w = was[k] || {},
   ax = p.axes[0] || 0,
   ay = p.axes[1] || 0,
   o = {
    any: p.buttons.some(q => q.pressed),
    a: b(0),
    b: b(1),
    lb: b(4),
    rb: b(5),
    st: b(9),
    x: b(15) || ax > 0.6 ? 1 : b(14) || ax < -0.6 ? -1 : 0,
    y: b(13) || ay > 0.6 ? 1 : b(12) || ay < -0.6 ? -1 : 0,
    t: w.t || 0
   },
   on = q => o[q] && !w[q];
  was[k] = o;
  if (G.mode === 'play') {
   if (on('st') && joined.includes(k)) pause();
   continue;
  }
  if (G.mode === 'intro') {
   if (o.any && !w.any) {
    endIntro();
    return;
   }
   continue;
  }
  if (G.mode === 'menu' && !joined.includes(k)) {
   if (on('any') && !w.any) {
    joinSrc(k);
    if (!pf) pick_($('go'));
   }
   continue;
  }
  if ((G.mode === 'end' && last - endT < 1300) || !pn) continue;
  if (!pf || !pn.contains(pf)) pick_(pn.querySelector('.go'));
  if (o.x || o.y) {
   if (o.x !== w.x || o.y !== w.y || last > o.t) {
    o.t = last + (o.x !== w.x || o.y !== w.y ? 380 : 150);
    if (o.y) padNav(pn, 0, o.y);
    else if (pf?.type === 'range') {
     pf.value = +pf.value + o.x * pf.step;
     pf.dispatchEvent(new Event('input', {bubbles: true}));
    } else padNav(pn, o.x, 0);
    S.tick?.();
   }
  }
  if (on('st')) {
   if (G.mode === 'pause') resume();
   else if (G.mode === 'menu') $('go').click();
   else pn.querySelector('.go').click();
   return;
  }
  if (pn.id === 'set' && (on('lb') || on('rb'))) {
   stepTab(on('rb') ? 1 : -1);
   pick_($('opts').querySelector('button,input'));
   return;
  }
  if (on('a')) {
   pf?.click();
   return;
  }
  if (on('b')) {
   if (pn.id === 'trip' || pn.id === 'set' || pn.id === 'ctl') {
    homePage();
    return;
   }
   if (G.mode === 'pause') {
    resume();
    return;
   }
   if (G.mode === 'menu' && joined.length > 1) {
    joined = joined.filter(q => q !== k);
    menu();
   }
  }
 }
}
function loop(n) {
 const raw = n - last;
 last = n;
 if (hold && G.mode !== 'menu') {
  requestAnimationFrame(loop);
  return;
 }
 poll();
 const d = clamp(raw / 1000 || 0, 0, 0.05);
 if (G.mode === 'play') tick(d);
 else if (G.mode === 'intro') {
  stepIntro(d);
  stepCars(d);
 }
 render(n, d);
 pace(raw);
 requestAnimationFrame(loop);
}
$('go').onclick = () => start(stage);
$('watch').onclick = () => start(0, false, true);
$('bld').onclick = e => {
 const b = e.target.closest('button');
 if (b) {
  setOpt('build', +b.dataset.v);
  menu();
 }
};
$('wipe').onclick = () => {
 if ($('wipe').dataset.a) {
  wipeKit();
  loadKit();
  delete $('wipe').dataset.a;
  menu();
 } else {
  $('wipe').dataset.a = 1;
  $('wipe').textContent = 'Press again to delete it all';
 }
};
$('back').onclick = $('quit').onclick = toMenu;
$('cont').onclick = () => resume();
[...$('stage').children].forEach(
 (b, i) =>
  (b.onclick = () => {
   stage = i;
   menu();
  })
);
[...$('night').children].forEach(
 (b, i) =>
  (b.onclick = () => {
   setNight(i + 1);
   save();
   menu();
  })
);
[...$('rig').children].forEach(
 b =>
  (b.onclick = () => {
   rigPick = b.dataset.k;
   TR.setRig(rigPick);
   menu();
  })
);
initSettings(k => {
 if (k === 'q' || k === '*') {
  qual = OPT.q;
  auto = 1;
  setQuality(qual, [...TR.spots, ...spots]);
 }
 if (['q', '*', 'res', 'lens'].includes(k)) size();
});
for (const b of document.querySelectorAll('[data-p]')) b.onclick = () => goPage(b.dataset.p);
for (const b of document.querySelectorAll('.bk')) b.onclick = homePage;
$('full').onclick = () => {
 try {
  (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.catch?.(() => {
   $('info').textContent = 'Full screen is blocked here. Press F11, or open the downloaded file.';
  });
 } catch {}
};
addEventListener('keydown', e => {
 if (G.mode === 'intro') {
  if (!e.repeat) endIntro();
  return;
 }
 if (G.mode === 'menu') {
  if (PHONE && !hasKeys) {
   hasKeys = true;
   menu();
  }
  if (e.code === 'Escape') {
   homePage();
   return;
  }
  if (/^Arrow/.test(e.code) && e.target === document.body) joinSrc('ar');
  return;
 }
 if (e.code === 'Escape' || e.code === 'KeyP') {
  G.mode === 'pause' && $('pause').hidden ? homePage() : G.mode === 'play' ? pause() : G.mode === 'pause' && resume();
  return;
 }
 if (G.mode === 'play') {
  keys.add(e.code);
  if (!e.metaKey && !e.ctrlKey && !/^F\d/.test(e.code)) e.preventDefault();
 }
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => {
 keys.clear();
 mouse.l = mouse.r = false;
});
let locked = false;
document.addEventListener('pointerlockchange', () => {
 if (!document.pointerLockElement && G.mode === 'play' && locked) pause();
 locked = !!document.pointerLockElement;
});
addEventListener('mousemove', e => {
 if (G.mode === 'play') {
  mouse.x += e.movementX;
  mouse.y += e.movementY;
 }
});
addEventListener('mousedown', e => {
 if (G.mode === 'intro') {
  endIntro();
  return;
 }
 if (G.mode === 'play') {
  if (joined.includes('km') && !document.pointerLockElement) lock();
  if (e.button === 0) mouse.l = true;
  if (e.button === 2) mouse.r = true;
 }
});
addEventListener('mouseup', e => {
 if (e.button === 0) mouse.l = false;
 if (e.button === 2) mouse.r = false;
});
addEventListener('contextmenu', e => G.mode === 'play' && e.preventDefault());
addEventListener('gamepadconnected', () => {
 menu();
 $('lost').textContent = '';
});
addEventListener('gamepaddisconnected', e => {
 const i = joined.indexOf('p' + e.gamepad?.index);
 delete was['p' + e.gamepad?.index];
 if (i < 0) return;
 if (G.mode === 'play') pause(`Player ${i + 1} lost their controller. Plug it back in, then continue.`);
 else if (G.mode === 'menu' && joined.length > 1) {
  joined.splice(i, 1);
  menu();
 }
});
addEventListener('resize', size);
size();
toMenu();
$('go').disabled = $('watch').disabled = false;
$('go').textContent = 'Start the trip';
if (location.hash.startsWith('#debug')) {
 G.best = 3;
 menu();
 G.dress = dress;
 window.rig = {
  WR,
  level,
  qual: () => qual,
  stepSides,
  setMount,
  mount,
  fitGun,
  TH,
  WPN,
  enterCar,
  buildShaders,
  setRide,
  lead,
  PACE,
  pace,
  GPU,
  makeBody,
  dress,
  startYard,
  YARD: World.YARD,
  HAUL,
  liveBig,
  DROP,
  stepPuffs,
  DOG,
  traders,
  NAV,
  HP_,
  knock,
  goDown,
  hz,
  hurtM,
  setNight,
  mood,
  boardTruck,
  poll(n) {
   last = n;
   poll();
  },
  joined: () => joined,
  SEATS,
  setWeather,
  setQuality,
  scene,
  CH,
  resetChase,
  grab: startGrab,
  bag,
  CARS,
  RA,
  World,
  addCar,
  spawnRaider,
  raidCars,
  hurtRaider,
  wipeKit,
  settle() {
   for (let i = 0; i < 60; i++) layout(0.05);
  },
  pose(n, d) {
   drawTruck(n, d);
   drawHarpoon(P, d);
   drawTrader(P, n, d);
   drawDog(P, n, d);
   drawDrop(n, d);
   for (const p of P) posePlayer(p, n, d);
  },
  los,
  inside,
  V,
  G,
  P,
  M,
  TR,
  W,
  T,
  tick,
  render,
  startFilm() {
   seen = false;
   start(0);
  },
  filmTick(d) {
   stepIntro(d);
   stepCars(d);
  },
  filmCam,
  start: (k, road = true) => {
   seen = true;
   start(k, road);
  },
  items,
  route,
  log,
  gate,
  spawn,
  none,
  live,
  ground,
  roadX,
  LAMPS,
  ren,
  boom,
  smash,
  join: a => {
   joined = a;
   joined.kept = true;
   menu();
  },
  get vis() {
   return vis;
  }
 };
}
if (!location.hash.includes('still')) requestAnimationFrame(loop);
