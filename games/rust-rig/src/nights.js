// The same road on another night. Each trip that reaches the convoy opens the next one. You keep your truck and guns,
// so the nights hit harder and pay better. Everything here is a number that the rest of the game multiplies with.
import {G} from './core.js';
const BASE = {hp: 1, cap: 0, spawn: 1, raid: 1, raidN: 0, big: 1, dark: 0, storm: 0, loot: 1};
export const NIGHTS = [
 {n: 'First night', d: 'The road as it is.', m: {}},
 {
  n: 'The long storm',
  d: 'Sand, thunder, snow and smoke all the way. Nobody sees far, not you and not them. More to find.',
  m: {storm: 1, spawn: 0.9, hp: 1.05, loot: 1.3}
 },
 {n: 'Lights out', d: 'No moon and no street lamps. There is only the light you carry. More to find.', m: {dark: 1, spawn: 0.85, hp: 1.1, loot: 1.4}},
 {
  n: 'Raider night',
  d: 'Every gang is out, more cars at once, and little time between them. Much more to find.',
  m: {raid: 0.42, raidN: 1, hp: 1.1, loot: 1.6}
 },
 {
  n: 'The hunt',
  d: 'The huge ones stand on the road twice as often, and more of them run. Much more to find.',
  m: {big: 0.45, cap: 1, spawn: 0.75, hp: 1.15, loot: 1.6}
 },
 {
  n: 'No mercy',
  d: 'Storm, darkness, raiders and huge ones together. Twice as much to find.',
  m: {storm: 1, dark: 1, raid: 0.6, raidN: 1, big: 0.6, cap: 1, spawn: 0.7, hp: 1.3, loot: 2}
 }
];
G.nights = 1;
G.night = 1;
G.mod = {...BASE};
export function setNight(k) {
 G.night = Math.max(1, Math.min(NIGHTS.length, k | 0 || 1));
 G.mod = {...BASE, ...NIGHTS[G.night - 1].m};
}
/** Street lamps go out in the dark nights and come back in the others. Fires and gate lights stay. */
export function nightLamps(lamps) {
 for (const l of lamps) {
  if (!l.mesh) continue;
  if (G.mod.dark) {
   if (l.on !== false) {
    l.on = false;
    l.nOff = true;
   }
  } else if (l.nOff) {
   l.on = true;
   l.nOff = false;
  }
 }
}
