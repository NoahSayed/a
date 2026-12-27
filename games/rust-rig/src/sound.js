// All sound is synthesised, so there are no files to load.
import {G,sin,cos,hypot,max,min,exp,clamp,rnd,lerp} from './core.js';
let ac,B,out,L={},ECHO,MUF,SEND=null,ringAt=-9;const CARS_=[];
const env=(g,t,v,a,d)=>{g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+d)};
export const S={vol:.8,kw:1,ke:1,kr:1,/** the settings: everything, weather, engines, radio */ mix(v,w,e,r){S.vol=v;S.kw=w;S.ke=e;S.kr=r;if(ac&&out)out.gain.setTargetAtTime(v,ac.currentTime,.05)},/** 0..1: how much the wind and rain hold their breath before something comes */hq:0,
 // ---- the mutants. every kind has a noise you hear before you see it
 bark(x,z){const[v,p]=S.at(x,z),f=.92+rnd()*.16;S.tone(330*f,170*f,.13,.42*v,p,'sawtooth',1500);S.tone(520*f,240*f,.1,.2*v,p,'square',2100);S.noise(.11,900,.4*v,p,'bandpass',420)},whine(x,z){const[v,p]=S.at(x,z);S.tone(760,980,.18,.09*v,p,'triangle',2600);S.tone(980,620,.34,.1*v,p,'triangle',2600,.17)},
stray(x,z,k=0){const[v,p]=S.at(x,z);if(k===1){S.tone(520,900,.16,.2*v,p,'sawtooth',2600);S.tone(880,340,.34,.24*v,p,'triangle',3000,.12);return}if(k===2){S.tone(150,95,.17,.5*v,p,'sawtooth',900,0,40);S.noise(.16,1500,.35*v,p,'bandpass',500);return}S.tone(70+rnd()*20,58,1.1,.24*v,p,'sawtooth',420,0,29);S.noise(1,500,.14*v,p,'bandpass',260)},
 rasp(x,z,k=1){const[v,p]=S.at(x,z);for(let i=0;i<7;i++)S.noise(.035,2600-i*170,.34*v*k,p,'bandpass',1400,i*(.055+.012*i));S.tone(210,120,.5,.1*v*k,p,'sawtooth',900,.05,38)},
 swell(x,z){const[v,p]=S.at(x,z);S.tone(48,130,1.7,.42*v,p,'sawtooth',420,0,9);S.noise(1.7,300,.3*v,p,'bandpass',1500);for(let i=0;i<5;i++)S.tone(90+i*22,70+i*20,.12,.3*v,p,'sine',700,.25+i*.26)},
 call(x,z){const[v0,p]=S.at(x,z),v=min(1,v0*2+.12);S.tone(300,760,.5,.5*v,p,'sawtooth',3400,0,17);S.tone(760,610,1.7,.5*v,p,'sawtooth',3600,.42,23);S.tone(1130,890,1.6,.3*v,p,'square',4200,.45,29);S.tone(170,120,2.2,.4*v,p,'sawtooth',800,.3,11);S.noise(2.1,3000,.4*v,p,'bandpass',900,.3)},
 gurgle(x,z){const[v,p]=S.at(x,z);for(let i=0;i<6;i++)S.tone(75+rnd()*60,60,.1+rnd()*.08,.26*v,p,'sine',600,i*.13+rnd()*.05);S.noise(.9,420,.12*v,p,'bandpass',240)},
 scrape(x,z,k=1){const[v,p]=S.at(x,z);S.noise(.75,1500,.3*v*k,p,'bandpass',800);S.tone(640+rnd()*90,560,.6,.05*v*k,p,'sawtooth',2400,0,47);S.noise(.4,240,.35*v*k,p,'lowpass',90)},
 hum(x,z,k=1){const[v,p]=S.at(x,z);S.tone(117,121,1.8,.16*v*k,p,'sine',500);S.tone(176.5,174,1.8,.1*v*k,p,'sine',700);S.noise(1.6,5200,.05*v*k,p,'highpass');for(let i=0;i<5;i++)S.noise(.008,5000,.3*v*k,p,'highpass',0,rnd()*1.5)},
 burstwet(x,z){const[v,p]=S.at(x,z);S.tone(120,30,.9,.9*v,p,'sine',300);S.noise(.9,2400,.8*v,p,'lowpass',90);S.tone(900,2600,.35,.12*v,p,'sine',9000);for(let i=0;i<14;i++)S.noise(.01,5200,.4*v,p,'highpass',0,.1+rnd()*2.4)},
 under(x,z,k=1){const[v,p]=S.at(x,z);S.noise(.9,130,.75*v*k,p,'lowpass',60);S.noise(.6,700,.14*v*k,p,'bandpass',300)},
 erupt(x,z){const[v,p]=S.at(x,z);S.noise(.7,900,.9*v,p,'lowpass',110);S.tone(60,150,.6,.5*v,p,'sawtooth',600,.05,21);S.noise(1.4,2200,.3*v,p,'bandpass',500,.2)},
 // far away, no direction you can trust
 omen(k=1){const p=rnd()*1.6-.8;S.tone(92,61,3.4,.13*k,p,'sawtooth',260,0,3);S.tone(138,88,3,.07*k,-p,'triangle',420,.6,5);S.noise(2.6,320,.1*k,p,'bandpass',160,.2)},

 init(){try{ac??=new AudioContext();ac.resume();if(B)return;const n=ac.sampleRate*4;B=ac.createBuffer(1,n,ac.sampleRate);const d=B.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;const c=ac.createDynamicsCompressor();c.threshold.value=-14;c.ratio.value=5;out=ac.createGain();out.gain.value=S.vol;MUF=ac.createBiquadFilter();MUF.type='lowpass';MUF.frequency.value=20000;MUF.Q.value=.2;const ws=ac.createWaveShaper(),cv=new Float32Array(1024);for(let i=0;i<1024;i++){const x=i/511.5-1,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.7?a:.7+.28*Math.tanh((a-.7)/.28))}ws.curve=cv;
  out.connect(MUF).connect(c).connect(ws).connect(ac.destination);
  // the echo off far walls and hills: two delays feeding each other, losing the top each time round
  ECHO=ac.createGain();{const dl=(t,f,k)=>{const d=ac.createDelay(1),l=ac.createBiquadFilter(),g=ac.createGain();d.delayTime.value=t;l.type='lowpass';l.frequency.value=f;g.gain.value=k;d.connect(l).connect(g);return[d,g]},[a,ag]=dl(.23,1700,.45),[b,bg]=dl(.37,1100,.42);ECHO.connect(a);ag.connect(b);bg.connect(a);ag.connect(out);bg.connect(out)}
  const loop=(type,f,q)=>{const s=ac.createBufferSource(),b=ac.createBiquadFilter(),g=ac.createGain();s.buffer=B;s.loop=true;b.type=type;b.frequency.value=f;b.Q.value=q;g.gain.value=0;s.connect(b).connect(g).connect(out);s.start(0,Math.random()*3);return{g,b}};
  L.wind=loop('bandpass',300,.8);L.rain=loop('highpass',2600,.4);L.roll=loop('lowpass',240,.6);L.fire=loop('bandpass',900,.5);L.breath=loop('bandpass',1100,2);L.radio=loop('bandpass',1900,3);
  const o1=ac.createOscillator(),o2=ac.createOscillator(),f=ac.createBiquadFilter(),g=ac.createGain();o1.type='sawtooth';o2.type='square';f.type='lowpass';f.frequency.value=260;g.gain.value=0;o1.connect(f);o2.connect(f);f.connect(g).connect(out);o1.start();o2.start();L.eng={o1,o2,f,g}}catch{}},
 set(k,v,f){const l=L[k];if(!l||!ac)return;if(k==='wind'||k==='rain'||k==='roll')v*=1-S.hq;if(k==='wind'||k==='rain')v*=S.kw;else if(k==='roll')v*=S.ke;else if(k==='radio')v*=S.kr;l.g.gain.setTargetAtTime(v,ac.currentTime,.12);if(f&&l.b)l.b.frequency.setTargetAtTime(f,ac.currentTime,.2)},
 engine(on,rev,rough,hz=1,loud=1){const e=L.eng;if(!e)return;const t=ac.currentTime,f=(34+rev*62)*hz+(rough?Math.random()*14*rough:0);e.o1.frequency.setTargetAtTime(f,t,.06);e.o2.frequency.setTargetAtTime(f*.5+.4,t,.06);e.f.frequency.setTargetAtTime(170+rev*520,t,.08);e.g.gain.setTargetAtTime(on?(.13+rev*.09)*(.6+.4*loud)*S.ke:0,t,.07)},
 node(v,pan){const g=ac.createGain(),p=ac.createStereoPanner();p.pan.value=clamp(pan,-1,1);g.connect(p).connect(out);if(SEND){const e=ac.createGain();e.gain.value=SEND;p.connect(e).connect(ECHO)}return g},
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
 boom(x,z){const{v,p,d,top,wait}=S.far(x,z);if(d<60)S.noise(.07,6000,1.1*v*top,p,'highpass',0,wait);
  S.tone(95,19,1.8,1.15*v,p,'sine',400,wait);S.tone(190,42,.5,.6*v,p,'triangle',600,wait);SEND=.55;S.noise(1.9,3400*(.3+.7*top),1.1*v,p,'lowpass',55,wait);S.noise(.7,900,.6*v,p,'bandpass',180,wait+.04);SEND=null;
  S.noise(3.4,300,.45*v,p*.4,'lowpass',45,wait+.18);                                  // the rumble after
  if(d<30)for(let i=0;i<9;i++)S.noise(.03+rnd()*.06,900+rnd()*2800,(.05+rnd()*.12)*v,p+(rnd()-.5),'bandpass',300,wait+.5+rnd()*1.3)},
 thunder(k,wait){S.noise(3.6,420,.8*k,rnd()-.5,'lowpass',50,wait);S.tone(52,28,2.6,.5*k,0,'sine',200,wait);if(k>.8)S.noise(.35,5000,.5,0,'lowpass',300,wait)},
 sting(){S.tone(62,47,2.6,.34,0,'sawtooth',240);S.tone(311,292,1.8,.045,-.4,'sine',2000);S.tone(329,300,1.8,.045,.4,'sine',2000)},
 heart(k){S.tone(58,40,.13,.45*k,0,'sine');S.tone(52,38,.15,.35*k,0,'sine',400,.17)},
 click(v){if(!ac||ac.state!=='running')return;S.noise(.006+rnd()*.004,5200,.16*v,-.25,'bandpass')},
 horn(){S.tone(233,230,.9,.3,0,'sawtooth',1300);S.tone(277,274,.9,.28,0,'sawtooth',1300)},
 ui(k=1){S.noise(.045,3000,.25*k,0,'bandpass')},ratchet(){S.noise(.03,2600,.22,0,'bandpass');S.tone(140,120,.05,.12,0,'square',900)},
 // ---- guns ----
 // how a sound arrives from over there: loudness, side, how much top is left, and how late
 far(x,z){if(x===undefined)return{v:1,p:0,d:0,top:1,wait:0};const[v,p]=S.at(x,z),d=max(0,(1/v-1)*6);return{v,p,d,top:1/(1+d/28),wait:min(.3,d/340)}},
 // one small piece of metal on metal
 clk(f,wait=0,v=.2,pan=0){S.noise(.018,f,v,pan,'bandpass',f*.7,wait);S.tone(f*.21,f*.17,.045,v*.35,pan,'triangle',f,wait)},
 gun(id,x,z){if(id==='crossbow'){const{v,p}=S.far(x,z);S.tone(190,88,.16,.5*v,p,'triangle',1500);S.noise(.05,2600,.4*v,p,'bandpass',900);S.noise(.16,700,.22*v,p,'bandpass',300,.02);return}if(id==='flaregun'){const{v,p}=S.far(x,z);S.noise(.09,900,.8*v,p,'lowpass',200);S.tone(120,60,.12,.5*v,p,'sine',500);S.noise(1.5,3200,.22*v,p,'bandpass',1600,.05);return}if(id==='flamer'){const{v,p}=S.far(x,z);S.noise(.5,750+rnd()*200,.5*v,p,'lowpass',260);S.noise(.42,2400,.16*v,p,'bandpass',1200);return}const q=GUN[id];if(!q){S.noise(.22,500,.3*S.far(x,z).v,S.far(x,z).p,'bandpass',1600);return}
  const{v,p,d,top,wait}=S.far(x,z),[vol,crack,body,len,sub,tail,echo,act]=q,a=v*vol,k=.94+rnd()*.12;
  SEND=echo*(.45+min(1,d/30));
  if(d<45)S.noise(.035,5200*k,a*1.05*top,p,'highpass',0,wait);                          // the crack
  S.noise(len,crack*k*(.25+.75*top),a*.8,p,'lowpass',150,wait);                        // the blast
  S.tone(sub*2.6*k,sub*.6,len*.9,a*.85,p,'sine',900,wait);                             // the punch in the chest
  S.noise(len*.55,body*k,a*.55*(.4+.6*top),p,'bandpass',body*.45,wait+.008);
  S.noise(tail,700*(.4+.6*top),a*.2,p*.5,'lowpass',90,wait+.05);                       // what rolls away
  SEND=null;if(d>18)S.noise(tail*.8,420,a*.3,-p*.6,'lowpass',80,wait+.16+d/900);
  if(d<14)for(const[f,t,g]of act||[])S.clk(f,t,g*v,p)},
 reload(id){for(const[f,t,g,slide]of RELOAD[id]||RELOAD.pistol){S.clk(f,t,g);if(slide)S.noise(.11,f*.5,g*.7,0,'bandpass',f,t-.09)}},
 empty(){S.clk(3400,0,.3);S.clk(1900,.05,.12)},
 ricochet(x,z){const{v,p,wait}=S.far(x,z),f=2300+rnd()*1900;S.noise(.03,6000,.5*v,p,'highpass',0,wait);SEND=.3;S.tone(f,f*.32,.35+rnd()*.3,.16*v,p,'triangle',7000,wait+.01,18+rnd()*20);S.tone(f*1.51,f*.55,.22,.06*v,p,'sine',9000,wait+.01);SEND=null},
 impact(kind,x,z){if(!ac||(S.iT||0)>ac.currentTime)return;S.iT=ac.currentTime+.035;const{v,p,wait}=S.far(x,z);if(v<.08)return;
  if(kind==='metal'){S.noise(.05,4200,.3*v,p,'bandpass',0,wait);S.tone(700+rnd()*900,500,.14,.1*v,p,'triangle',4000,wait)}
  else if(kind==='wood')S.noise(.07,1500,.35*v,p,'bandpass',400,wait);
  else if(kind==='glass')for(let i=0;i<3;i++)S.tone(2600+rnd()*3000,2000,.1,.06*v,p,'sine',9000,wait+i*.02);
  else if(kind==='flesh'){S.noise(.09,700,.4*v,p,'lowpass',160,wait);S.tone(120,60,.08,.25*v,p,'sine',400,wait)}
  else if(kind==='water')S.noise(.18,2400,.22*v,p,'bandpass',700,wait);
  else S.noise(.07,kind==='stone'?2600:900,.28*v,p,kind==='stone'?'bandpass':'lowpass',300,wait)},
 // ears ringing after a blast: everything goes dull and a thin tone hangs on
 ring(){if(!ac||ac.state!=='running'||ac.currentTime-ringAt<2.5)return;const t=ac.currentTime,k=G.calm?.3:1;ringAt=t;
  if(!G.calm){MUF.frequency.cancelScheduledValues(t);MUF.frequency.setValueAtTime(20000,t+.12);MUF.frequency.exponentialRampToValueAtTime(700,t+.3);MUF.frequency.exponentialRampToValueAtTime(20000,t+3.2)}
  for(const[f,v,pan]of[[5150,.055,-.3],[5190,.05,.3],[7300,.018,0]]){const o=ac.createOscillator(),g=ac.createGain(),p=ac.createStereoPanner();o.frequency.value=f;p.pan.value=pan;env(g,t+.1,v*k,.08,3.1);o.connect(g).connect(p).connect(ac.destination);o.start(t+.1);o.stop(t+3.3)}},
 // ---- other engines, up to six ----
 car(i,on,rev,x,z){if(!ac||!L.eng||i<0||i>5)return;let e=CARS_[i];if(!e){if(!on)return;const o1=ac.createOscillator(),o2=ac.createOscillator(),am=ac.createOscillator(),ag=ac.createGain(),mix=ac.createGain(),f=ac.createBiquadFilter(),g=ac.createGain(),p=ac.createStereoPanner();o1.type='sawtooth';o2.type='square';am.type='square';f.type='lowpass';f.Q.value=4;g.gain.value=0;mix.gain.value=.7;ag.gain.value=.3;am.connect(ag).connect(mix.gain);o1.connect(mix);o2.connect(mix);mix.connect(f).connect(g).connect(p).connect(out);o1.start();o2.start();am.start();e=CARS_[i]={o1,o2,am,f,g,p}}
  const t=ac.currentTime,{v,p,top}=S.far(x,z),r=clamp(rev||0,0,1.4),hz=(41+i*5.3)+r*(78+i*4);e.o1.frequency.setTargetAtTime(hz,t,.07);e.o2.frequency.setTargetAtTime(hz*.5+.7+i*.2,t,.07);e.am.frequency.setTargetAtTime(hz*.25,t,.07);e.f.frequency.setTargetAtTime((200+r*900)*(.3+.7*top),t,.09);e.g.gain.setTargetAtTime(on?(.075+r*.06)*v:0,t,.09);e.p.pan.setTargetAtTime(p,t,.08)},
 // ---- using things ----
 open(k){const creak=(f,t,d,v)=>S.tone(f,f*1.5,d,v,0,'sawtooth',f*5,t,11+rnd()*9);
  if(k==='drawer'){S.noise(.28,900,.22,0,'bandpass',1700);S.clk(1200,.27,.22)}
  else if(k==='crate'){creak(150,0,.4,.1);S.noise(.1,1800,.35,0,'bandpass',500,.3);S.noise(.25,500,.3,0,'lowpass',150,.42)}
  else if(k==='fridge'){S.noise(.12,500,.35,0,'lowpass',150);S.tone(96,94,.9,.07,0,'sine',300,.1);S.clk(900,.14,.14)}
  else if(k==='vending'){for(let i=0;i<3;i++){S.tone(110,60,.12,.3,0,'sine',500,i*.19);S.noise(.14,1400,.35,0,'bandpass',500,i*.19)}for(let i=0;i<4;i++)S.clk(1600+rnd()*900,.62+i*.07,.2)}
  else if(k==='radio'){S.clk(2000,0,.2);S.noise(.8,2200,.16,0,'bandpass',900,.05);S.tone(600,1900,.5,.04,0,'sine',4000,.15)}
  else if(k==='bed')S.noise(.45,600,.22,0,'lowpass',200);
  else if(k==='pump'){S.clk(1100,0,.3);S.noise(.6,700,.18,0,'bandpass',1200,.08)}
  else if(k==='medbox'||k==='toolbox'){S.clk(3000,0,.25);S.clk(2400,.13,.2);creak(240,.2,.25,.06);if(k==='toolbox')for(let i=0;i<4;i++)S.tone(900+rnd()*1400,700,.14,.05,0,'triangle',5000,.3+i*.05)}
  else if(k==='gunsafe'){S.clk(1400,0,.3);S.clk(1000,.16,.35);S.tone(90,55,.25,.3,0,'sine',300,.18);creak(120,.26,.55,.09)}
  else{S.clk(1500,0,.25);creak(k==='door'?130:k==='wreck'?90:190,.07,k==='door'?.7:.45,.09);S.noise(.16,800,.25,0,'lowpass',200,k==='door'?.72:.5)}},
 craft(){for(let i=0;i<3;i++){const t=i*.19;S.noise(.05,2400,.35,-.15,'bandpass',900,t);S.tone(520+i*40,470,.16,.09,-.15,'triangle',3000,t)}for(let i=0;i<5;i++)S.clk(2100,.62+i*.055,.16,.15);S.clk(900,1,.35)},
 // a person yelling: a rough buzz pushed through two mouth shapes
 shout(x,z){if(!ac||ac.state!=='running')return;const{v,p,top,wait}=S.far(x,z),base=125+rnd()*75;SEND=.35;
  for(const[t0,dur,up,f1,f2]of[[0,.2,1.3,640,1150],[.25,.42,.78,760,1350]]){const t=ac.currentTime+wait+t0,o=ac.createOscillator(),g=S.node(0,p),mix=ac.createGain();o.type='sawtooth';o.frequency.setValueAtTime(base*1.15,t);o.frequency.linearRampToValueAtTime(base*up*1.15,t+dur);
   for(const[f,k]of[[f1,1],[f2,.7],[2600,.25*top]]){const b=ac.createBiquadFilter(),bg=ac.createGain();b.type='bandpass';b.frequency.value=f*(.9+rnd()*.2);b.Q.value=7;bg.gain.value=k;o.connect(b).connect(bg).connect(mix)}
   env(g,t,1.5*v,.03,dur);mix.connect(g);o.start(t);o.stop(t+dur+.05);S.noise(dur*.6,1900,.07*v,p,'bandpass',900,wait+t0)}SEND=null},
 storm(level){if(!ac||!B||!L.wind)return;if(!L.roar){if(level<.01)return;const mk=(type,f,q)=>{const s=ac.createBufferSource(),b=ac.createBiquadFilter(),g=ac.createGain();s.buffer=B;s.loop=true;b.type=type;b.frequency.value=f;b.Q.value=q;g.gain.value=0;s.connect(b).connect(g).connect(out);s.start(0,Math.random()*3);return{g,b}};L.roar=mk('lowpass',190,1.1);L.hiss=mk('bandpass',3400,.7);L.howl=mk('bandpass',520,9)}
  const t=ac.currentTime,k=clamp(level,0,1),gust=.75+.25*sin(t*.9)*sin(t*.37+1);S.set('roar',k*.55*gust);S.set('hiss',k*k*.16*gust,2800+900*sin(t*1.7));S.set('howl',k*.22*max(0,sin(t*.53)+.4),430+170*sin(t*.31)+60*sin(t*1.3))}};
// volume, blast top, body, length, punch, tail, echo, action clicks [pitch, when, loudness]
const GUN={
 pistol:[1,5200,1100,.28,62,.7,.22,[[2600,.07,.12]]],
 revolver:[.92,4600,800,.36,52,1.2,.34],
 sawn:[1.05,4200,520,.55,42,1.6,.42],
 shotgun:[1,4800,600,.45,46,1.5,.4,[[1100,.34,.28],[1500,.5,.3]]],
 smg:[.8,5600,1400,.16,70,.45,.14,[[3000,.045,.06]]],
 rifle:[.82,6200,950,.28,56,1.1,.34,[[2400,.08,.09]]],
 sniper:[1.1,7000,700,.6,40,2.3,.62,[[1800,.55,.24],[1200,.68,.22],[1600,.86,.26]]],
 lmg:[.95,4800,620,.22,46,.95,.28,[[1500,.05,.12]]],
 mounted:[.95,4400,520,.24,44,.9,.28,[[1300,.055,.14]]],
 cannon:[1.25,3600,320,.7,31,2.6,.7,[[2600,.12,.3],[3400,.2,.2],[700,.5,.3]]],
 launcher:[.7,1500,240,.3,62,.6,.2,[[900,.12,.3],[1500,.3,.2]]]};
// the sounds of loading: [pitch, when, loudness, slides into place]
const RELOAD={
 pistol:[[1900,.05,.3],[1100,.62,.34,1],[2400,.98,.3],[1700,1.08,.34]],
 revolver:[[1500,.05,.3],[3800,.35,.14],[3300,.42,.14],[3600,.5,.14],[2200,.9,.18],[2300,1.08,.18],[2200,1.26,.18],[2400,1.44,.18],[1300,1.78,.36]],
 crossbow:[[900,.2,.25],[1500,.45,.2,1],[1700,.65,.2,1],[1300,.88,.4],[2400,1.45,.2]],
 flaregun:[[900,.05,.36],[1800,.6,.22,1],[800,1.2,.42]],lmg:[[900,.2,.4],[700,1.3,.35,1],[900,2.1,.4],[1300,2.9,.34,1],[1100,3.1,.36]],flamer:[[700,.2,.4,1],[2600,.6,.12,1],[800,1.5,.4],[1900,2.2,.25]],
 sawn:[[900,.05,.4],[3200,.3,.16],[2700,.36,.14],[1800,.72,.25,1],[1800,1.02,.25,1],[800,1.38,.45]],
 shotgun:[[1700,.15,.22,1],[1700,.55,.22,1],[1700,.95,.22,1],[1700,1.35,.22,1],[1100,1.85,.34,1],[1500,2.05,.36]],
 smg:[[1500,.08,.3],[900,.3,.2,1],[800,1.05,.4,1],[1900,1.45,.25],[1300,1.62,.34]],
 rifle:[[1700,.1,.3],[1000,.75,.32,1],[1300,1.2,.3],[1800,1.65,.32,1],[1200,1.8,.36]],
 sniper:[[1800,.1,.3],[1200,.28,.28,1],[3000,.8,.16],[2900,1.2,.16],[3100,1.6,.16],[2800,2,.16],[1500,2.3,.3,1],[1100,2.5,.34]],
 mounted:[[800,.1,.45],[1300,.8,.25,1],[2600,1.3,.14],[2700,1.45,.14],[900,2.2,.45],[1200,2.85,.38,1],[1600,3.1,.4]],
 cannon:[[900,.12,.36],[3400,.5,.2],[2800,.6,.2],[3700,.72,.18],[2500,.86,.2],[800,1.55,.44]],
 launcher:[[1500,.2,.3],[900,.7,.32,1],[900,1.3,.32,1],[900,1.9,.32,1],[1200,2.7,.4],[1700,3,.32]]};
