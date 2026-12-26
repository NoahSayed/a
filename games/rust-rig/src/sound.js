// All sound is synthesised, so there are no files to load.
import {G,sin,cos,hypot,max,min,exp,clamp,rnd,lerp} from './core.js';
let ac,B,out,L={};
const env=(g,t,v,a,d)=>{g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+d)};
export const S={vol:.8,
 init(){try{ac??=new AudioContext();ac.resume();if(B)return;const n=ac.sampleRate*4;B=ac.createBuffer(1,n,ac.sampleRate);const d=B.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;const c=ac.createDynamicsCompressor();c.threshold.value=-14;c.ratio.value=5;out=ac.createGain();out.gain.value=S.vol;out.connect(c).connect(ac.destination);
  const loop=(type,f,q)=>{const s=ac.createBufferSource(),b=ac.createBiquadFilter(),g=ac.createGain();s.buffer=B;s.loop=true;b.type=type;b.frequency.value=f;b.Q.value=q;g.gain.value=0;s.connect(b).connect(g).connect(out);s.start(0,Math.random()*3);return{g,b}};
  L.wind=loop('bandpass',300,.8);L.rain=loop('highpass',2600,.4);L.roll=loop('lowpass',240,.6);L.fire=loop('bandpass',900,.5);L.breath=loop('bandpass',1100,2);
  const o1=ac.createOscillator(),o2=ac.createOscillator(),f=ac.createBiquadFilter(),g=ac.createGain();o1.type='sawtooth';o2.type='square';f.type='lowpass';f.frequency.value=260;g.gain.value=0;o1.connect(f);o2.connect(f);f.connect(g).connect(out);o1.start();o2.start();L.eng={o1,o2,f,g}}catch{}},
 set(k,v,f){const l=L[k];if(!l||!ac)return;l.g.gain.setTargetAtTime(v,ac.currentTime,.12);if(f&&l.b)l.b.frequency.setTargetAtTime(f,ac.currentTime,.2)},
 engine(on,rev,rough){const e=L.eng;if(!e)return;const t=ac.currentTime,f=34+rev*62+(rough?Math.random()*14*rough:0);e.o1.frequency.setTargetAtTime(f,t,.06);e.o2.frequency.setTargetAtTime(f*.5+.4,t,.06);e.f.frequency.setTargetAtTime(170+rev*520,t,.08);e.g.gain.setTargetAtTime(on?.13+rev*.09:0,t,.07)},
 node(v,pan){const g=ac.createGain(),p=ac.createStereoPanner();p.pan.value=clamp(pan,-1,1);g.connect(p).connect(out);return g},
 noise(dur,f,v=.5,pan=0,type='lowpass',to,wait=0){if(!ac||!B||ac.state!=='running')return;const s=ac.createBufferSource(),b=ac.createBiquadFilter(),g=S.node(0,pan),t=ac.currentTime+wait;s.buffer=B;b.type=type;b.frequency.setValueAtTime(f,t);if(to)b.frequency.exponentialRampToValueAtTime(to,t+dur);env(g,t,v,.004,dur);s.connect(b).connect(g);s.start(t,Math.random()*3);s.stop(t+dur+.02)},
 tone(f0,f1,dur,v=.2,pan=0,type='sawtooth',cut=700,wait=0,vib=0){if(!ac||ac.state!=='running')return;const o=ac.createOscillator(),b=ac.createBiquadFilter(),g=S.node(0,pan),t=ac.currentTime+wait;o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(max(20,f1),t+dur);if(vib){const l=ac.createOscillator(),lg=ac.createGain();l.frequency.value=vib;lg.gain.value=f0*.14;l.connect(lg).connect(o.frequency);l.start(t);l.stop(t+dur)}b.type='lowpass';b.frequency.value=cut;env(g,t,v,dur*.12,dur);o.connect(b).connect(g);o.start(t);o.stop(t+dur+.02)},
 at(x,z){let b=null,bd=1e9;for(const p of G.P)if(p.on&&p.mode!=='dead'){const d=hypot(p.x-x,p.z-z);if(d<bd){bd=d;b=p}}if(!b)return[.3,0];return[1/(1+bd/6),clamp(((x-b.x)*cos(b.wyaw||0)-(z-b.z)*sin(b.wyaw||0))/max(bd,2),-.9,.9)]},
 shot(x,z){const[v,p]=S.at(x,z);S.noise(.5,6500,.85*v,p,'lowpass',160);S.tone(150,34,.3,.7*v,p,'sine');S.noise(1.6,900,.22*v,p*.5,'lowpass',90,.05)},
 growl(x,z,k=1){const[v,p]=S.at(x,z);S.tone(80+rnd()*50,55,.9*k,.3*v,p,'sawtooth',560,0,23);S.noise(.8*k,800,.2*v,p,'bandpass',300)},
 scream(x,z,k=1){const[v,p]=S.at(x,z);S.tone(420*k,190*k,1.2,.4*v,p,'sawtooth',2200,0,31);S.tone(447*k,150*k,1.1,.28*v,p,'square',1500,0,27);S.noise(1.1,2600,.45*v,p,'bandpass',700)},
 // the big one, straight in the ears
 jump(k=1){S.noise(.16,9000,.9,0,'highpass');S.tone(980*k,240*k,1.3,.42,-.3,'sawtooth',5200,0,43);S.tone(1040*k,210*k,1.35,.42,.3,'sawtooth',4600,0,37);S.tone(70,30,1.6,.75,0,'sine');S.noise(1.3,3400,.55,0,'bandpass',600)},
 whisper(pan){for(let i=0;i<6;i++)S.noise(.13+rnd()*.12,1500+rnd()*2600,.1+rnd()*.07,pan,'bandpass',0,i*.17+rnd()*.06)},
 step(x,z,s,k=1){const[v,p]=S.at(x,z),q={road:[1300,.18],sand:[700,.13],dirt:[620,.16],mud:[380,.24],snow:[2400,.13],ice:[3000,.09],wood:[420,.25]}[s]||[900,.15];S.noise(s==='snow'?.16:.09,q[0],q[1]*v*k,p,s==='snow'?'bandpass':'lowpass',q[0]*.4)},
 thud(x,z,k=1){const[v,p]=S.at(x,z);S.tone(88,36,.24,.6*v*k,p,'sine');S.noise(.17,1100,.38*v*k,p,'lowpass',150)},
 metal(x,z,k=1){const[v,p]=S.at(x,z);S.thud(x,z,k);for(const f of[310,523,842])S.tone(f*(.9+rnd()*.2),f*.8,.35+rnd()*.3,.09*v*k,p,'triangle',3500);S.noise(.3,3200,.3*v*k,p,'bandpass',900)},
 wood(x,z){const[v,p]=S.at(x,z);S.noise(.12,2200,.5*v,p,'bandpass',500);S.noise(.2,900,.35*v,p,'lowpass',200,.05)},
 glass(x,z){const[v,p]=S.at(x,z);for(let i=0;i<7;i++)S.tone(1800+rnd()*3400,1500,.18+rnd()*.25,.07*v,p,'sine',9000,i*.03*rnd()*3);S.noise(.25,6000,.4*v,p,'highpass')},
 boom(x,z){const[v,p]=S.at(x,z);S.tone(80,22,1.4,1*v,p,'sine');S.noise(1.8,3000,1*v,p,'lowpass',60)},
 thunder(k,wait){S.noise(3.6,420,.8*k,rnd()-.5,'lowpass',50,wait);S.tone(52,28,2.6,.5*k,0,'sine',200,wait);if(k>.8)S.noise(.35,5000,.5,0,'lowpass',300,wait)},
 sting(){S.tone(62,47,2.6,.34,0,'sawtooth',240);S.tone(311,292,1.8,.045,-.4,'sine',2000);S.tone(329,300,1.8,.045,.4,'sine',2000)},
 heart(k){S.tone(58,40,.13,.45*k,0,'sine');S.tone(52,38,.15,.35*k,0,'sine',400,.17)},
 click(v){if(!ac||ac.state!=='running')return;S.noise(.006+rnd()*.004,5200,.16*v,-.25,'bandpass')},
 horn(){S.tone(233,230,.9,.3,0,'sawtooth',1300);S.tone(277,274,.9,.28,0,'sawtooth',1300)},
 ui(k=1){S.noise(.045,3000,.25*k,0,'bandpass')},ratchet(){S.noise(.03,2600,.22,0,'bandpass');S.tone(140,120,.05,.12,0,'square',900)}};
