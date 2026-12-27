// All sound is synthesised, so there are no files to load.
import {G, sin, cos, hypot, max, min, exp, clamp, rnd, lerp} from './core.js';
let ac,
 B,
 out,
 L = {},
 ECHO,
 MUF,
 SEND = null,
 ringAt = -9;
const CARS_ = [];
const env = (g, t, v, a, d) => {
 g.gain.setValueAtTime(0.0001, t);
 g.gain.linearRampToValueAtTime(v, t + a);
 g.gain.exponentialRampToValueAtTime(0.0001, t + d);
};
export const S = {
 vol: 0.8,
 kw: 1,
 ke: 1,
 kr: 1,
 /** the settings: everything, weather, engines, radio */ mix(v, w, e, r) {
  S.vol = v;
  S.kw = w;
  S.ke = e;
  S.kr = r;
  if (ac && out) out.gain.setTargetAtTime(v, ac.currentTime, 0.05);
 },
 /** 0..1: how much the wind and rain hold their breath before something comes */ hq: 0,
 // ---- the mutants. every kind has a noise you hear before you see it
 bark(x, z) {
  const [v, p] = S.at(x, z),
   f = 0.92 + rnd() * 0.16;
  S.tone(330 * f, 170 * f, 0.13, 0.42 * v, p, 'sawtooth', 1500);
  S.tone(520 * f, 240 * f, 0.1, 0.2 * v, p, 'square', 2100);
  S.noise(0.11, 900, 0.4 * v, p, 'bandpass', 420);
 },
 whine(x, z) {
  const [v, p] = S.at(x, z);
  S.tone(760, 980, 0.18, 0.09 * v, p, 'triangle', 2600);
  S.tone(980, 620, 0.34, 0.1 * v, p, 'triangle', 2600, 0.17);
 },
 stray(x, z, k = 0) {
  const [v, p] = S.at(x, z);
  if (k === 1) {
   S.tone(520, 900, 0.16, 0.2 * v, p, 'sawtooth', 2600);
   S.tone(880, 340, 0.34, 0.24 * v, p, 'triangle', 3000, 0.12);
   return;
  }
  if (k === 2) {
   S.tone(150, 95, 0.17, 0.5 * v, p, 'sawtooth', 900, 0, 40);
   S.noise(0.16, 1500, 0.35 * v, p, 'bandpass', 500);
   return;
  }
  S.tone(70 + rnd() * 20, 58, 1.1, 0.24 * v, p, 'sawtooth', 420, 0, 29);
  S.noise(1, 500, 0.14 * v, p, 'bandpass', 260);
 },
 rasp(x, z, k = 1) {
  const [v, p] = S.at(x, z);
  for (let i = 0; i < 7; i++) S.noise(0.035, 2600 - i * 170, 0.34 * v * k, p, 'bandpass', 1400, i * (0.055 + 0.012 * i));
  S.tone(210, 120, 0.5, 0.1 * v * k, p, 'sawtooth', 900, 0.05, 38);
 },
 swell(x, z) {
  const [v, p] = S.at(x, z);
  S.tone(48, 130, 1.7, 0.42 * v, p, 'sawtooth', 420, 0, 9);
  S.noise(1.7, 300, 0.3 * v, p, 'bandpass', 1500);
  for (let i = 0; i < 5; i++) S.tone(90 + i * 22, 70 + i * 20, 0.12, 0.3 * v, p, 'sine', 700, 0.25 + i * 0.26);
 },
 call(x, z) {
  const [v0, p] = S.at(x, z),
   v = min(1, v0 * 2 + 0.12);
  S.tone(300, 760, 0.5, 0.5 * v, p, 'sawtooth', 3400, 0, 17);
  S.tone(760, 610, 1.7, 0.5 * v, p, 'sawtooth', 3600, 0.42, 23);
  S.tone(1130, 890, 1.6, 0.3 * v, p, 'square', 4200, 0.45, 29);
  S.tone(170, 120, 2.2, 0.4 * v, p, 'sawtooth', 800, 0.3, 11);
  S.noise(2.1, 3000, 0.4 * v, p, 'bandpass', 900, 0.3);
 },
 gurgle(x, z) {
  const [v, p] = S.at(x, z);
  for (let i = 0; i < 6; i++) S.tone(75 + rnd() * 60, 60, 0.1 + rnd() * 0.08, 0.26 * v, p, 'sine', 600, i * 0.13 + rnd() * 0.05);
  S.noise(0.9, 420, 0.12 * v, p, 'bandpass', 240);
 },
 scrape(x, z, k = 1) {
  const [v, p] = S.at(x, z);
  S.noise(0.75, 1500, 0.3 * v * k, p, 'bandpass', 800);
  S.tone(640 + rnd() * 90, 560, 0.6, 0.05 * v * k, p, 'sawtooth', 2400, 0, 47);
  S.noise(0.4, 240, 0.35 * v * k, p, 'lowpass', 90);
 },
 hum(x, z, k = 1) {
  const [v, p] = S.at(x, z);
  S.tone(117, 121, 1.8, 0.16 * v * k, p, 'sine', 500);
  S.tone(176.5, 174, 1.8, 0.1 * v * k, p, 'sine', 700);
  S.noise(1.6, 5200, 0.05 * v * k, p, 'highpass');
  for (let i = 0; i < 5; i++) S.noise(0.008, 5000, 0.3 * v * k, p, 'highpass', 0, rnd() * 1.5);
 },
 burstwet(x, z) {
  const [v, p] = S.at(x, z);
  S.tone(120, 30, 0.9, 0.9 * v, p, 'sine', 300);
  S.noise(0.9, 2400, 0.8 * v, p, 'lowpass', 90);
  S.tone(900, 2600, 0.35, 0.12 * v, p, 'sine', 9000);
  for (let i = 0; i < 14; i++) S.noise(0.01, 5200, 0.4 * v, p, 'highpass', 0, 0.1 + rnd() * 2.4);
 },
 under(x, z, k = 1) {
  const [v, p] = S.at(x, z);
  S.noise(0.9, 130, 0.75 * v * k, p, 'lowpass', 60);
  S.noise(0.6, 700, 0.14 * v * k, p, 'bandpass', 300);
 },
 erupt(x, z) {
  const [v, p] = S.at(x, z);
  S.noise(0.7, 900, 0.9 * v, p, 'lowpass', 110);
  S.tone(60, 150, 0.6, 0.5 * v, p, 'sawtooth', 600, 0.05, 21);
  S.noise(1.4, 2200, 0.3 * v, p, 'bandpass', 500, 0.2);
 },
 // far away, no direction you can trust
 omen(k = 1) {
  const p = rnd() * 1.6 - 0.8;
  S.tone(92, 61, 3.4, 0.13 * k, p, 'sawtooth', 260, 0, 3);
  S.tone(138, 88, 3, 0.07 * k, -p, 'triangle', 420, 0.6, 5);
  S.noise(2.6, 320, 0.1 * k, p, 'bandpass', 160, 0.2);
 },

 init() {
  try {
   ac ??= new AudioContext();
   ac.resume();
   if (B) return;
   const n = ac.sampleRate * 4;
   B = ac.createBuffer(1, n, ac.sampleRate);
   const d = B.getChannelData(0);
   for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
   const c = ac.createDynamicsCompressor();
   c.threshold.value = -14;
   c.ratio.value = 5;
   out = ac.createGain();
   out.gain.value = S.vol;
   MUF = ac.createBiquadFilter();
   MUF.type = 'lowpass';
   MUF.frequency.value = 20000;
   MUF.Q.value = 0.2;
   const ws = ac.createWaveShaper(),
    cv = new Float32Array(1024);
   for (let i = 0; i < 1024; i++) {
    const x = i / 511.5 - 1,
     a = Math.abs(x);
    cv[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28));
   }
   ws.curve = cv;
   out.connect(MUF).connect(c).connect(ws).connect(ac.destination);
   // the echo off far walls and hills: two delays feeding each other, losing the top each time round
   ECHO = ac.createGain();
   {
    const dl = (t, f, k) => {
      const d = ac.createDelay(1),
       l = ac.createBiquadFilter(),
       g = ac.createGain();
      d.delayTime.value = t;
      l.type = 'lowpass';
      l.frequency.value = f;
      g.gain.value = k;
      d.connect(l).connect(g);
      return [d, g];
     },
     [a, ag] = dl(0.23, 1700, 0.45),
     [b, bg] = dl(0.37, 1100, 0.42);
    ECHO.connect(a);
    ag.connect(b);
    bg.connect(a);
    ag.connect(out);
    bg.connect(out);
   }
   const loop = (type, f, q) => {
    const s = ac.createBufferSource(),
     b = ac.createBiquadFilter(),
     g = ac.createGain();
    s.buffer = B;
    s.loop = true;
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    g.gain.value = 0;
    s.connect(b).connect(g).connect(out);
    s.start(0, Math.random() * 3);
    return {g, b};
   };
   L.wind = loop('bandpass', 300, 0.8);
   L.rain = loop('highpass', 2600, 0.4);
   L.roll = loop('lowpass', 240, 0.6);
   L.fire = loop('bandpass', 900, 0.5);
   L.breath = loop('bandpass', 1100, 2);
   L.radio = loop('bandpass', 1900, 3);
   const o1 = ac.createOscillator(),
    o2 = ac.createOscillator(),
    f = ac.createBiquadFilter(),
    g = ac.createGain();
   o1.type = 'sawtooth';
   o2.type = 'square';
   f.type = 'lowpass';
   f.frequency.value = 260;
   g.gain.value = 0;
   o1.connect(f);
   o2.connect(f);
   f.connect(g).connect(out);
   o1.start();
   o2.start();
   L.eng = {o1, o2, f, g};
  } catch {}
 },
 set(k, v, f) {
  const l = L[k];
  if (!l || !ac) return;
  if (k === 'wind' || k === 'rain' || k === 'roll') v *= 1 - S.hq;
  if (k === 'wind' || k === 'rain') v *= S.kw;
  else if (k === 'roll') v *= S.ke;
  else if (k === 'radio') v *= S.kr;
  l.g.gain.setTargetAtTime(v, ac.currentTime, 0.12);
  if (f && l.b) l.b.frequency.setTargetAtTime(f, ac.currentTime, 0.2);
 },
 engine(on, rev, rough, hz = 1, loud = 1) {
  const e = L.eng;
  if (!e) return;
  const t = ac.currentTime,
   f = (34 + rev * 62) * hz + (rough ? Math.random() * 14 * rough : 0);
  e.o1.frequency.setTargetAtTime(f, t, 0.06);
  e.o2.frequency.setTargetAtTime(f * 0.5 + 0.4, t, 0.06);
  e.f.frequency.setTargetAtTime(170 + rev * 520, t, 0.08);
  e.g.gain.setTargetAtTime(on ? (0.13 + rev * 0.09) * (0.6 + 0.4 * loud) * S.ke : 0, t, 0.07);
 },
 node(v, pan) {
  const g = ac.createGain(),
   p = ac.createStereoPanner();
  p.pan.value = clamp(pan, -1, 1);
  g.connect(p).connect(out);
  if (SEND) {
   const e = ac.createGain();
   e.gain.value = SEND;
   p.connect(e).connect(ECHO);
  }
  return g;
 },
 noise(dur, f, v = 0.5, pan = 0, type = 'lowpass', to, wait = 0) {
  if (!ac || !B || ac.state !== 'running') return;
  const s = ac.createBufferSource(),
   b = ac.createBiquadFilter(),
   g = S.node(0, pan),
   t = ac.currentTime + wait;
  s.buffer = B;
  b.type = type;
  b.frequency.setValueAtTime(f, t);
  if (to) b.frequency.exponentialRampToValueAtTime(to, t + dur);
  env(g, t, v, 0.004, dur);
  s.connect(b).connect(g);
  s.start(t, Math.random() * 3);
  s.stop(t + dur + 0.02);
 },
 tone(f0, f1, dur, v = 0.2, pan = 0, type = 'sawtooth', cut = 700, wait = 0, vib = 0) {
  if (!ac || ac.state !== 'running') return;
  const o = ac.createOscillator(),
   b = ac.createBiquadFilter(),
   g = S.node(0, pan),
   t = ac.currentTime + wait;
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(max(20, f1), t + dur);
  if (vib) {
   const l = ac.createOscillator(),
    lg = ac.createGain();
   l.frequency.value = vib;
   lg.gain.value = f0 * 0.14;
   l.connect(lg).connect(o.frequency);
   l.start(t);
   l.stop(t + dur);
  }
  b.type = 'lowpass';
  b.frequency.value = cut;
  env(g, t, v, dur * 0.12, dur);
  o.connect(b).connect(g);
  o.start(t);
  o.stop(t + dur + 0.02);
 },
 at(x, z) {
  let b = null,
   bd = 1e9;
  for (const p of G.P)
   if (p.on && p.mode !== 'dead') {
    const d = hypot(p.x - x, p.z - z);
    if (d < bd) {
     bd = d;
     b = p;
    }
   }
  if (!b) return [0.3, 0];
  return [1 / (1 + bd / 6), clamp(((x - b.x) * cos(b.wyaw || 0) - (z - b.z) * sin(b.wyaw || 0)) / max(bd, 2), -0.9, 0.9)];
 },
 shot(x, z) {
  const [v, p] = S.at(x, z);
  S.noise(0.5, 6500, 0.85 * v, p, 'lowpass', 160);
  S.tone(150, 34, 0.3, 0.7 * v, p, 'sine');
  S.noise(1.6, 900, 0.22 * v, p * 0.5, 'lowpass', 90, 0.05);
 },
 growl(x, z, k = 1) {
  const [v, p] = S.at(x, z);
  S.tone(80 + rnd() * 50, 55, 0.9 * k, 0.3 * v, p, 'sawtooth', 560, 0, 23);
  S.noise(0.8 * k, 800, 0.2 * v, p, 'bandpass', 300);
 },
 scream(x, z, k = 1) {
  const [v, p] = S.at(x, z);
  S.tone(420 * k, 190 * k, 1.2, 0.4 * v, p, 'sawtooth', 2200, 0, 31);
  S.tone(447 * k, 150 * k, 1.1, 0.28 * v, p, 'square', 1500, 0, 27);
  S.noise(1.1, 2600, 0.45 * v, p, 'bandpass', 700);
 },
 // the big one, straight in the ears
 jump(k = 1) {
  S.noise(0.16, 9000, 0.9, 0, 'highpass');
  S.tone(980 * k, 240 * k, 1.3, 0.42, -0.3, 'sawtooth', 5200, 0, 43);
  S.tone(1040 * k, 210 * k, 1.35, 0.42, 0.3, 'sawtooth', 4600, 0, 37);
  S.tone(70, 30, 1.6, 0.75, 0, 'sine');
  S.noise(1.3, 3400, 0.55, 0, 'bandpass', 600);
 },
 whisper(pan) {
  for (let i = 0; i < 6; i++) S.noise(0.13 + rnd() * 0.12, 1500 + rnd() * 2600, 0.1 + rnd() * 0.07, pan, 'bandpass', 0, i * 0.17 + rnd() * 0.06);
 },
 step(x, z, s, k = 1) {
  const [v, p] = S.at(x, z),
   q = {road: [1300, 0.18], sand: [700, 0.13], dirt: [620, 0.16], mud: [380, 0.24], snow: [2400, 0.13], ice: [3000, 0.09], wood: [420, 0.25]}[s] || [900, 0.15];
  S.noise(s === 'snow' ? 0.16 : 0.09, q[0], q[1] * v * k, p, s === 'snow' ? 'bandpass' : 'lowpass', q[0] * 0.4);
 },
 thud(x, z, k = 1) {
  const [v, p] = S.at(x, z);
  S.tone(88, 36, 0.24, 0.6 * v * k, p, 'sine');
  S.noise(0.17, 1100, 0.38 * v * k, p, 'lowpass', 150);
 },
 metal(x, z, k = 1) {
  const [v, p] = S.at(x, z);
  S.thud(x, z, k);
  for (const f of [310, 523, 842]) S.tone(f * (0.9 + rnd() * 0.2), f * 0.8, 0.35 + rnd() * 0.3, 0.09 * v * k, p, 'triangle', 3500);
  S.noise(0.3, 3200, 0.3 * v * k, p, 'bandpass', 900);
 },
 wood(x, z) {
  const [v, p] = S.at(x, z);
  S.noise(0.12, 2200, 0.5 * v, p, 'bandpass', 500);
  S.noise(0.2, 900, 0.35 * v, p, 'lowpass', 200, 0.05);
 },
 glass(x, z) {
  const [v, p] = S.at(x, z);
  for (let i = 0; i < 7; i++) S.tone(1800 + rnd() * 3400, 1500, 0.18 + rnd() * 0.25, 0.07 * v, p, 'sine', 9000, i * 0.03 * rnd() * 3);
  S.noise(0.25, 6000, 0.4 * v, p, 'highpass');
 },
 boom(x, z) {
  const {v, p, d, top, wait} = S.far(x, z);
  if (d < 60) S.noise(0.07, 6000, 1.1 * v * top, p, 'highpass', 0, wait);
  S.tone(95, 19, 1.8, 1.15 * v, p, 'sine', 400, wait);
  S.tone(190, 42, 0.5, 0.6 * v, p, 'triangle', 600, wait);
  SEND = 0.55;
  S.noise(1.9, 3400 * (0.3 + 0.7 * top), 1.1 * v, p, 'lowpass', 55, wait);
  S.noise(0.7, 900, 0.6 * v, p, 'bandpass', 180, wait + 0.04);
  SEND = null;
  S.noise(3.4, 300, 0.45 * v, p * 0.4, 'lowpass', 45, wait + 0.18); // the rumble after
  if (d < 30)
   for (let i = 0; i < 9; i++)
    S.noise(0.03 + rnd() * 0.06, 900 + rnd() * 2800, (0.05 + rnd() * 0.12) * v, p + (rnd() - 0.5), 'bandpass', 300, wait + 0.5 + rnd() * 1.3);
 },
 thunder(k, wait) {
  S.noise(3.6, 420, 0.8 * k, rnd() - 0.5, 'lowpass', 50, wait);
  S.tone(52, 28, 2.6, 0.5 * k, 0, 'sine', 200, wait);
  if (k > 0.8) S.noise(0.35, 5000, 0.5, 0, 'lowpass', 300, wait);
 },
 sting() {
  S.tone(62, 47, 2.6, 0.34, 0, 'sawtooth', 240);
  S.tone(311, 292, 1.8, 0.045, -0.4, 'sine', 2000);
  S.tone(329, 300, 1.8, 0.045, 0.4, 'sine', 2000);
 },
 heart(k) {
  S.tone(58, 40, 0.13, 0.45 * k, 0, 'sine');
  S.tone(52, 38, 0.15, 0.35 * k, 0, 'sine', 400, 0.17);
 },
 click(v) {
  if (!ac || ac.state !== 'running') return;
  S.noise(0.006 + rnd() * 0.004, 5200, 0.16 * v, -0.25, 'bandpass');
 },
 horn() {
  S.tone(233, 230, 0.9, 0.3, 0, 'sawtooth', 1300);
  S.tone(277, 274, 0.9, 0.28, 0, 'sawtooth', 1300);
 },
 ui(k = 1) {
  S.noise(0.045, 3000, 0.25 * k, 0, 'bandpass');
 },
 ratchet() {
  S.noise(0.03, 2600, 0.22, 0, 'bandpass');
  S.tone(140, 120, 0.05, 0.12, 0, 'square', 900);
 },
 // ---- guns ----
 // how a sound arrives from over there: loudness, side, how much top is left, and how late
 far(x, z) {
  if (x === undefined) return {v: 1, p: 0, d: 0, top: 1, wait: 0};
  const [v, p] = S.at(x, z),
   d = max(0, (1 / v - 1) * 6);
  return {v, p, d, top: 1 / (1 + d / 28), wait: min(0.3, d / 340)};
 },
 // one small piece of metal on metal
 clk(f, wait = 0, v = 0.2, pan = 0) {
  S.noise(0.018, f, v, pan, 'bandpass', f * 0.7, wait);
  S.tone(f * 0.21, f * 0.17, 0.045, v * 0.35, pan, 'triangle', f, wait);
 },
 gun(id, x, z) {
  if (id === 'crossbow') {
   const {v, p} = S.far(x, z);
   S.tone(190, 88, 0.16, 0.5 * v, p, 'triangle', 1500);
   S.noise(0.05, 2600, 0.4 * v, p, 'bandpass', 900);
   S.noise(0.16, 700, 0.22 * v, p, 'bandpass', 300, 0.02);
   return;
  }
  if (id === 'flaregun') {
   const {v, p} = S.far(x, z);
   S.noise(0.09, 900, 0.8 * v, p, 'lowpass', 200);
   S.tone(120, 60, 0.12, 0.5 * v, p, 'sine', 500);
   S.noise(1.5, 3200, 0.22 * v, p, 'bandpass', 1600, 0.05);
   return;
  }
  if (id === 'flamer') {
   const {v, p} = S.far(x, z);
   S.noise(0.5, 750 + rnd() * 200, 0.5 * v, p, 'lowpass', 260);
   S.noise(0.42, 2400, 0.16 * v, p, 'bandpass', 1200);
   return;
  }
  const q = GUN[id];
  if (!q) {
   S.noise(0.22, 500, 0.3 * S.far(x, z).v, S.far(x, z).p, 'bandpass', 1600);
   return;
  }
  const {v, p, d, top, wait} = S.far(x, z),
   [vol, crack, body, len, sub, tail, echo, act] = q,
   a = v * vol,
   k = 0.94 + rnd() * 0.12;
  SEND = echo * (0.45 + min(1, d / 30));
  if (d < 45) S.noise(0.035, 5200 * k, a * 1.05 * top, p, 'highpass', 0, wait); // the crack
  S.noise(len, crack * k * (0.25 + 0.75 * top), a * 0.8, p, 'lowpass', 150, wait); // the blast
  S.tone(sub * 2.6 * k, sub * 0.6, len * 0.9, a * 0.85, p, 'sine', 900, wait); // the punch in the chest
  S.noise(len * 0.55, body * k, a * 0.55 * (0.4 + 0.6 * top), p, 'bandpass', body * 0.45, wait + 0.008);
  S.noise(tail, 700 * (0.4 + 0.6 * top), a * 0.2, p * 0.5, 'lowpass', 90, wait + 0.05); // what rolls away
  SEND = null;
  if (d > 18) S.noise(tail * 0.8, 420, a * 0.3, -p * 0.6, 'lowpass', 80, wait + 0.16 + d / 900);
  if (d < 14) for (const [f, t, g] of act || []) S.clk(f, t, g * v, p);
 },
 reload(id) {
  for (const [f, t, g, slide] of RELOAD[id] || RELOAD.pistol) {
   S.clk(f, t, g);
   if (slide) S.noise(0.11, f * 0.5, g * 0.7, 0, 'bandpass', f, t - 0.09);
  }
 },
 empty() {
  S.clk(3400, 0, 0.3);
  S.clk(1900, 0.05, 0.12);
 },
 ricochet(x, z) {
  const {v, p, wait} = S.far(x, z),
   f = 2300 + rnd() * 1900;
  S.noise(0.03, 6000, 0.5 * v, p, 'highpass', 0, wait);
  SEND = 0.3;
  S.tone(f, f * 0.32, 0.35 + rnd() * 0.3, 0.16 * v, p, 'triangle', 7000, wait + 0.01, 18 + rnd() * 20);
  S.tone(f * 1.51, f * 0.55, 0.22, 0.06 * v, p, 'sine', 9000, wait + 0.01);
  SEND = null;
 },
 impact(kind, x, z) {
  if (!ac || (S.iT || 0) > ac.currentTime) return;
  S.iT = ac.currentTime + 0.035;
  const {v, p, wait} = S.far(x, z);
  if (v < 0.08) return;
  if (kind === 'metal') {
   S.noise(0.05, 4200, 0.3 * v, p, 'bandpass', 0, wait);
   S.tone(700 + rnd() * 900, 500, 0.14, 0.1 * v, p, 'triangle', 4000, wait);
  } else if (kind === 'wood') S.noise(0.07, 1500, 0.35 * v, p, 'bandpass', 400, wait);
  else if (kind === 'glass') for (let i = 0; i < 3; i++) S.tone(2600 + rnd() * 3000, 2000, 0.1, 0.06 * v, p, 'sine', 9000, wait + i * 0.02);
  else if (kind === 'flesh') {
   S.noise(0.09, 700, 0.4 * v, p, 'lowpass', 160, wait);
   S.tone(120, 60, 0.08, 0.25 * v, p, 'sine', 400, wait);
  } else if (kind === 'water') S.noise(0.18, 2400, 0.22 * v, p, 'bandpass', 700, wait);
  else S.noise(0.07, kind === 'stone' ? 2600 : 900, 0.28 * v, p, kind === 'stone' ? 'bandpass' : 'lowpass', 300, wait);
 },
 // ears ringing after a blast: everything goes dull and a thin tone hangs on
 ring() {
  if (!ac || ac.state !== 'running' || ac.currentTime - ringAt < 2.5) return;
  const t = ac.currentTime,
   k = G.calm ? 0.3 : 1;
  ringAt = t;
  if (!G.calm) {
   MUF.frequency.cancelScheduledValues(t);
   MUF.frequency.setValueAtTime(20000, t + 0.12);
   MUF.frequency.exponentialRampToValueAtTime(700, t + 0.3);
   MUF.frequency.exponentialRampToValueAtTime(20000, t + 3.2);
  }
  for (const [f, v, pan] of [
   [5150, 0.055, -0.3],
   [5190, 0.05, 0.3],
   [7300, 0.018, 0]
  ]) {
   const o = ac.createOscillator(),
    g = ac.createGain(),
    p = ac.createStereoPanner();
   o.frequency.value = f;
   p.pan.value = pan;
   env(g, t + 0.1, v * k, 0.08, 3.1);
   o.connect(g).connect(p).connect(ac.destination);
   o.start(t + 0.1);
   o.stop(t + 3.3);
  }
 },
 // ---- other engines, up to six ----
 car(i, on, rev, x, z) {
  if (!ac || !L.eng || i < 0 || i > 5) return;
  let e = CARS_[i];
  if (!e) {
   if (!on) return;
   const o1 = ac.createOscillator(),
    o2 = ac.createOscillator(),
    am = ac.createOscillator(),
    ag = ac.createGain(),
    mix = ac.createGain(),
    f = ac.createBiquadFilter(),
    g = ac.createGain(),
    p = ac.createStereoPanner();
   o1.type = 'sawtooth';
   o2.type = 'square';
   am.type = 'square';
   f.type = 'lowpass';
   f.Q.value = 4;
   g.gain.value = 0;
   mix.gain.value = 0.7;
   ag.gain.value = 0.3;
   am.connect(ag).connect(mix.gain);
   o1.connect(mix);
   o2.connect(mix);
   mix.connect(f).connect(g).connect(p).connect(out);
   o1.start();
   o2.start();
   am.start();
   e = CARS_[i] = {o1, o2, am, f, g, p};
  }
  const t = ac.currentTime,
   {v, p, top} = S.far(x, z),
   r = clamp(rev || 0, 0, 1.4),
   hz = 41 + i * 5.3 + r * (78 + i * 4);
  e.o1.frequency.setTargetAtTime(hz, t, 0.07);
  e.o2.frequency.setTargetAtTime(hz * 0.5 + 0.7 + i * 0.2, t, 0.07);
  e.am.frequency.setTargetAtTime(hz * 0.25, t, 0.07);
  e.f.frequency.setTargetAtTime((200 + r * 900) * (0.3 + 0.7 * top), t, 0.09);
  e.g.gain.setTargetAtTime(on ? (0.075 + r * 0.06) * v : 0, t, 0.09);
  e.p.pan.setTargetAtTime(p, t, 0.08);
 },
 // ---- using things ----
 open(k) {
  const creak = (f, t, d, v) => S.tone(f, f * 1.5, d, v, 0, 'sawtooth', f * 5, t, 11 + rnd() * 9);
  if (k === 'drawer') {
   S.noise(0.28, 900, 0.22, 0, 'bandpass', 1700);
   S.clk(1200, 0.27, 0.22);
  } else if (k === 'crate') {
   creak(150, 0, 0.4, 0.1);
   S.noise(0.1, 1800, 0.35, 0, 'bandpass', 500, 0.3);
   S.noise(0.25, 500, 0.3, 0, 'lowpass', 150, 0.42);
  } else if (k === 'fridge') {
   S.noise(0.12, 500, 0.35, 0, 'lowpass', 150);
   S.tone(96, 94, 0.9, 0.07, 0, 'sine', 300, 0.1);
   S.clk(900, 0.14, 0.14);
  } else if (k === 'vending') {
   for (let i = 0; i < 3; i++) {
    S.tone(110, 60, 0.12, 0.3, 0, 'sine', 500, i * 0.19);
    S.noise(0.14, 1400, 0.35, 0, 'bandpass', 500, i * 0.19);
   }
   for (let i = 0; i < 4; i++) S.clk(1600 + rnd() * 900, 0.62 + i * 0.07, 0.2);
  } else if (k === 'radio') {
   S.clk(2000, 0, 0.2);
   S.noise(0.8, 2200, 0.16, 0, 'bandpass', 900, 0.05);
   S.tone(600, 1900, 0.5, 0.04, 0, 'sine', 4000, 0.15);
  } else if (k === 'bed') S.noise(0.45, 600, 0.22, 0, 'lowpass', 200);
  else if (k === 'pump') {
   S.clk(1100, 0, 0.3);
   S.noise(0.6, 700, 0.18, 0, 'bandpass', 1200, 0.08);
  } else if (k === 'medbox' || k === 'toolbox') {
   S.clk(3000, 0, 0.25);
   S.clk(2400, 0.13, 0.2);
   creak(240, 0.2, 0.25, 0.06);
   if (k === 'toolbox') for (let i = 0; i < 4; i++) S.tone(900 + rnd() * 1400, 700, 0.14, 0.05, 0, 'triangle', 5000, 0.3 + i * 0.05);
  } else if (k === 'gunsafe') {
   S.clk(1400, 0, 0.3);
   S.clk(1000, 0.16, 0.35);
   S.tone(90, 55, 0.25, 0.3, 0, 'sine', 300, 0.18);
   creak(120, 0.26, 0.55, 0.09);
  } else {
   S.clk(1500, 0, 0.25);
   creak(k === 'door' ? 130 : k === 'wreck' ? 90 : 190, 0.07, k === 'door' ? 0.7 : 0.45, 0.09);
   S.noise(0.16, 800, 0.25, 0, 'lowpass', 200, k === 'door' ? 0.72 : 0.5);
  }
 },
 craft() {
  for (let i = 0; i < 3; i++) {
   const t = i * 0.19;
   S.noise(0.05, 2400, 0.35, -0.15, 'bandpass', 900, t);
   S.tone(520 + i * 40, 470, 0.16, 0.09, -0.15, 'triangle', 3000, t);
  }
  for (let i = 0; i < 5; i++) S.clk(2100, 0.62 + i * 0.055, 0.16, 0.15);
  S.clk(900, 1, 0.35);
 },
 // a person yelling: a rough buzz pushed through two mouth shapes
 shout(x, z) {
  if (!ac || ac.state !== 'running') return;
  const {v, p, top, wait} = S.far(x, z),
   base = 125 + rnd() * 75;
  SEND = 0.35;
  for (const [t0, dur, up, f1, f2] of [
   [0, 0.2, 1.3, 640, 1150],
   [0.25, 0.42, 0.78, 760, 1350]
  ]) {
   const t = ac.currentTime + wait + t0,
    o = ac.createOscillator(),
    g = S.node(0, p),
    mix = ac.createGain();
   o.type = 'sawtooth';
   o.frequency.setValueAtTime(base * 1.15, t);
   o.frequency.linearRampToValueAtTime(base * up * 1.15, t + dur);
   for (const [f, k] of [
    [f1, 1],
    [f2, 0.7],
    [2600, 0.25 * top]
   ]) {
    const b = ac.createBiquadFilter(),
     bg = ac.createGain();
    b.type = 'bandpass';
    b.frequency.value = f * (0.9 + rnd() * 0.2);
    b.Q.value = 7;
    bg.gain.value = k;
    o.connect(b).connect(bg).connect(mix);
   }
   env(g, t, 1.5 * v, 0.03, dur);
   mix.connect(g);
   o.start(t);
   o.stop(t + dur + 0.05);
   S.noise(dur * 0.6, 1900, 0.07 * v, p, 'bandpass', 900, wait + t0);
  }
  SEND = null;
 },
 storm(level) {
  if (!ac || !B || !L.wind) return;
  if (!L.roar) {
   if (level < 0.01) return;
   const mk = (type, f, q) => {
    const s = ac.createBufferSource(),
     b = ac.createBiquadFilter(),
     g = ac.createGain();
    s.buffer = B;
    s.loop = true;
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    g.gain.value = 0;
    s.connect(b).connect(g).connect(out);
    s.start(0, Math.random() * 3);
    return {g, b};
   };
   L.roar = mk('lowpass', 190, 1.1);
   L.hiss = mk('bandpass', 3400, 0.7);
   L.howl = mk('bandpass', 520, 9);
  }
  const t = ac.currentTime,
   k = clamp(level, 0, 1),
   gust = 0.75 + 0.25 * sin(t * 0.9) * sin(t * 0.37 + 1);
  S.set('roar', k * 0.55 * gust);
  S.set('hiss', k * k * 0.16 * gust, 2800 + 900 * sin(t * 1.7));
  S.set('howl', k * 0.22 * max(0, sin(t * 0.53) + 0.4), 430 + 170 * sin(t * 0.31) + 60 * sin(t * 1.3));
 }
};
// volume, blast top, body, length, punch, tail, echo, action clicks [pitch, when, loudness]
const GUN = {
 pistol: [1, 5200, 1100, 0.28, 62, 0.7, 0.22, [[2600, 0.07, 0.12]]],
 revolver: [0.92, 4600, 800, 0.36, 52, 1.2, 0.34],
 sawn: [1.05, 4200, 520, 0.55, 42, 1.6, 0.42],
 shotgun: [
  1,
  4800,
  600,
  0.45,
  46,
  1.5,
  0.4,
  [
   [1100, 0.34, 0.28],
   [1500, 0.5, 0.3]
  ]
 ],
 smg: [0.8, 5600, 1400, 0.16, 70, 0.45, 0.14, [[3000, 0.045, 0.06]]],
 rifle: [0.82, 6200, 950, 0.28, 56, 1.1, 0.34, [[2400, 0.08, 0.09]]],
 sniper: [
  1.1,
  7000,
  700,
  0.6,
  40,
  2.3,
  0.62,
  [
   [1800, 0.55, 0.24],
   [1200, 0.68, 0.22],
   [1600, 0.86, 0.26]
  ]
 ],
 lmg: [0.95, 4800, 620, 0.22, 46, 0.95, 0.28, [[1500, 0.05, 0.12]]],
 mounted: [0.95, 4400, 520, 0.24, 44, 0.9, 0.28, [[1300, 0.055, 0.14]]],
 cannon: [
  1.25,
  3600,
  320,
  0.7,
  31,
  2.6,
  0.7,
  [
   [2600, 0.12, 0.3],
   [3400, 0.2, 0.2],
   [700, 0.5, 0.3]
  ]
 ],
 launcher: [
  0.7,
  1500,
  240,
  0.3,
  62,
  0.6,
  0.2,
  [
   [900, 0.12, 0.3],
   [1500, 0.3, 0.2]
  ]
 ]
};
// the sounds of loading: [pitch, when, loudness, slides into place]
const RELOAD = {
 pistol: [
  [1900, 0.05, 0.3],
  [1100, 0.62, 0.34, 1],
  [2400, 0.98, 0.3],
  [1700, 1.08, 0.34]
 ],
 revolver: [
  [1500, 0.05, 0.3],
  [3800, 0.35, 0.14],
  [3300, 0.42, 0.14],
  [3600, 0.5, 0.14],
  [2200, 0.9, 0.18],
  [2300, 1.08, 0.18],
  [2200, 1.26, 0.18],
  [2400, 1.44, 0.18],
  [1300, 1.78, 0.36]
 ],
 crossbow: [
  [900, 0.2, 0.25],
  [1500, 0.45, 0.2, 1],
  [1700, 0.65, 0.2, 1],
  [1300, 0.88, 0.4],
  [2400, 1.45, 0.2]
 ],
 flaregun: [
  [900, 0.05, 0.36],
  [1800, 0.6, 0.22, 1],
  [800, 1.2, 0.42]
 ],
 lmg: [
  [900, 0.2, 0.4],
  [700, 1.3, 0.35, 1],
  [900, 2.1, 0.4],
  [1300, 2.9, 0.34, 1],
  [1100, 3.1, 0.36]
 ],
 flamer: [
  [700, 0.2, 0.4, 1],
  [2600, 0.6, 0.12, 1],
  [800, 1.5, 0.4],
  [1900, 2.2, 0.25]
 ],
 sawn: [
  [900, 0.05, 0.4],
  [3200, 0.3, 0.16],
  [2700, 0.36, 0.14],
  [1800, 0.72, 0.25, 1],
  [1800, 1.02, 0.25, 1],
  [800, 1.38, 0.45]
 ],
 shotgun: [
  [1700, 0.15, 0.22, 1],
  [1700, 0.55, 0.22, 1],
  [1700, 0.95, 0.22, 1],
  [1700, 1.35, 0.22, 1],
  [1100, 1.85, 0.34, 1],
  [1500, 2.05, 0.36]
 ],
 smg: [
  [1500, 0.08, 0.3],
  [900, 0.3, 0.2, 1],
  [800, 1.05, 0.4, 1],
  [1900, 1.45, 0.25],
  [1300, 1.62, 0.34]
 ],
 rifle: [
  [1700, 0.1, 0.3],
  [1000, 0.75, 0.32, 1],
  [1300, 1.2, 0.3],
  [1800, 1.65, 0.32, 1],
  [1200, 1.8, 0.36]
 ],
 sniper: [
  [1800, 0.1, 0.3],
  [1200, 0.28, 0.28, 1],
  [3000, 0.8, 0.16],
  [2900, 1.2, 0.16],
  [3100, 1.6, 0.16],
  [2800, 2, 0.16],
  [1500, 2.3, 0.3, 1],
  [1100, 2.5, 0.34]
 ],
 mounted: [
  [800, 0.1, 0.45],
  [1300, 0.8, 0.25, 1],
  [2600, 1.3, 0.14],
  [2700, 1.45, 0.14],
  [900, 2.2, 0.45],
  [1200, 2.85, 0.38, 1],
  [1600, 3.1, 0.4]
 ],
 cannon: [
  [900, 0.12, 0.36],
  [3400, 0.5, 0.2],
  [2800, 0.6, 0.2],
  [3700, 0.72, 0.18],
  [2500, 0.86, 0.2],
  [800, 1.55, 0.44]
 ],
 launcher: [
  [1500, 0.2, 0.3],
  [900, 0.7, 0.32, 1],
  [900, 1.3, 0.32, 1],
  [900, 1.9, 0.32, 1],
  [1200, 2.7, 0.4],
  [1700, 3, 0.32]
 ]
};
