// What happens when: objectives, checkpoints, lightning, scares and things that are not there.
import {resetChase} from './chase.js';
import {V,G,T,sin,cos,atan2,hypot,min,max,abs,PI,floor,clamp,lerp,smooth,wrap,rnd,pick} from './core.js';
import {ground,los,inside,roadX,roadYaw,roadY,LOG_S,GATE_S,END,CHECK,STN,CAB,CHK,gate,genLamp,LAMPS,log,restore,stationSign} from './world.js';
import {strike,burst,puff,tracer,muzzle} from './look.js';import {TR,W,resetTruck,SEATS,clearRigs,parkRig} from './truck.js';import {S} from './sound.js';import {rumble} from './input.js';
import * as World from './world.js';import {bag,save as saveKit,resetUse,note} from './gear.js';import {CARS,resetCars} from './cars.js';import {RA,clearRaiders,stageRaiders,raidCars,hurtRaider} from './raiders.js';
import {litres} from './cargo.js';import {P,ID4,live,items,resetPlayer,seatFree,startGrab,hurt} from './players.js';import {regrow} from './breaks.js';import {M,spawn,stageM,clearM,noise,watched} from './monsters.js';
const v=new V.Vector3();export const NAMES=['Desert','Forest','Snow','City'],LAST=CHECK.length-1;
// a level place beside the road with nothing standing in it, long enough for a truck
function freeSpot(q,off){let best=null,bs=1e9;for(let i=0;i<60;i++){const s1=q+(i>>2)*(i>>2&1?2.5:-2.5)*.5,o=off+[0,-1.5,1.5,3][i&3],x=roadX(s1)+o,z=-s1,y=roadYaw(s1)+.06;let bad=0;World.near(z-8,z+8,c=>{if(c.off)return;for(let e=-3.6;e<=5.5;e+=1.3){const px=x+sin(y)*e,pz=z+cos(y)*e,dx=c.box?max(c.x0-px,0,px-c.x1):abs(px-c.x)-c.r,dz=c.box?max(c.z0-pz,0,pz-c.z1):0,l=c.box?hypot(dx,dz):hypot(px-c.x,pz-c.z)-c.r;if(l<1.9){bad+=2-l;break}}});let lo=1e9,hi=-1e9;for(const a of[-1.2,1.2])for(const e of[-3.5,0,3,5.3]){const h=ground(x+cos(y)*a+sin(y)*e,z-sin(y)*a+cos(y)*e);lo=min(lo,h);hi=max(hi,h)}const c=bad*10+max(0,hi-lo-.35)*4+i*.01;if(c<bs){bs=c;best={x,z,y};if(c<.3)break}}return best}
export function loadStage(k,fresh){resetChase();const s=CHECK[k];if(fresh){Object.assign(G,{t:0,shots:0,kills:0,rkills:0,cans:0});for(const p of P)p.tal={}}const fuel=fresh?[World.START!==undefined?44:17,60,58,60][k]:max(TR.fuel,45);clearM();clearRaiders();resetCars();G.fires.length=0;Object.assign(G,{stage:k,heat:0,spawnT:26,shake:0,horn:0,gcd:0,second:false,bolt:9,cue:{},over:0,raidT:70+rnd()*50,deal0:null,brute:false,gen:0,power:false,gateK:0,fuse:k>1,logDone:k>1,calm0:8});
 clearRigs();for(const[k,q,off]of[['runner',176,10.5],['breaker',640,9.5],['runner',1218,8.5]]){const o=freeSpot(q,off);parkRig(k===TR.rig?'hauler':k,o.x,o.z,o.y)}shutGate();resetTruck(s+6,{fuel,fuse:k>1});gate.g.position.x=gate.x;gate.c.off=false;if(k>2){G.power=true;G.gateK=1;gate.c.off=true;gate.g.position.x=gate.x-9.6}for(const l of genLamp)l.on=k>2;for(const l of LAMPS)if(l.trail!==undefined)l.on=true;restore(s);regrow();
 for(const i of items){if(i.temp){i.gone=true;i.g.visible=false;continue}if(i.s>s-40){i.gone=false;i.by=null;i.x=i.home.x;i.z=i.home.z;i.y=i.home.y;i.g.visible=true;i.vy=undefined;if(i.L0!==undefined)i.L=i.L0;if(i.e0)i.e=i.e0}}
 let n=0;for(const p of P)if(p.on)resetPlayer(p,n++);stageM(s-10,END+50);stageRaiders(s-10);resetUse(s);
 say(['The convoy leaves from the city bridge at dawn. Drive north','The forest road. Use your scanner to see what is near','The mountain pass. Snow and ice ahead','The city. Raiders hold the bridge'][k],6);G.cue.start=G.t}
export const say=G.say=(t,k=5)=>{G.msg=t;G.msgT=k};
// ---- the last stand: the convoy's gate needs a minute, and everything on the bridge heard you coming ----
const STAND=60,BR0=1552,hold=World.hold,back_=new V.Vector3();
function shutGate(){G.stand=null;hold.g.position.y=hold.y;hold.c.off=false;hold.lamp.c.set('#ff3a20');hold.red.material.color.set('#ff2a14')}
function standBy(s,d,L){let t=G.stand;if(!t){if(G.stage<3||s<hold.s-34)return;t=G.stand={t:0,k:0,w:2.5,g:4,n:0};say('"We see you! Keep them off while the gate comes up!"',6);S.noise(1.2,260,.6,0,'lowpass',90);S.scream(0,-(s-60),.6);G.spawnT=99;return}
 const n=L.length;t.t+=d;const k=clamp((t.t-3)/(STAND-3),0,1),u=t.t%2.4;
 if(t.k<1){t.k=k;hold.g.position.y=hold.y+smooth(0,1,k)*6.1;if((t.r=(t.r||0)-d)<0){t.r=.42;S.ratchet?.();S.metal(0,-hold.s,.2)}hold.lamp.i=u<1.2?30:4;hold.red.visible=u<1.2;
  if(k>=1){hold.c.off=true;hold.red.visible=true;hold.red.material.color.set('#4aff7a');hold.lamp.c.set('#5aff8a');hold.lamp.i=26;S.metal(0,-hold.s,1.6);S.thud(0,-hold.s,1.5);say('"It is up! Drive! Drive!"',5)}}
 // they come over the bridge from the city side, faster as the minute runs out
 G.spawnT=9;if((t.w-=d)<0){t.w=max(1.9,5.4-n*.6-t.t*.035)+rnd()*1.4;if(M.filter(m=>m.s==='hunt'&&m.b).length<6+n*2){const z=-(s-46-rnd()*14),q=pick(L);if(q&&-z>BR0)spawn(rnd()<.22?'crawler':'runner',(rnd()-.5)*11,z,0,'hunt',{goal:{x:q.x,z:q.z},gt:40});if(rnd()<.6)S.growl(0,z,1.5)}}
 if(!t.big&&t.t>22){t.big=1;const z=-(s-58);if(-z>BR0){spawn('brute',(rnd()-.5)*5,z,0,'hunt',{goal:{x:TR.p.x,z:TR.p.z},gt:60});S.scream(0,z,.42);G.shake=max(G.shake,.3);say('Something huge is on the bridge',4)}}
 // the guards on the gate shoot now and then
 if((t.g-=d)<0){t.g=2.2+rnd()*1.6;let b=null,bd=48;for(const m of M)if(m.b&&m.s==='hunt'){const e=hypot(m.x,m.z+hold.s);if(e<bd&&e>5){bd=e;b=m}}if(b){const e=rnd()<.5?-1:1;back_.set(e*3.4,hold.y+8.7,-hold.s+.6);muzzle(back_.x,back_.y,back_.z,(b.x-back_.x)/bd,-.18,(b.z-back_.z)/bd);tracer(back_.x,back_.y,back_.z,b.x,(b.y??hold.y)+1.1,b.z);S.gun('rifle',back_.x,back_.z);b.hp-=b.t==='brute'?70:45;b.lit=.3}}}
export function objective(){const s=-TR.p.z;if(RA.deal)return RA.deal.t>0?'Raiders want '+RA.deal.want.n+(RA.deal.want.k==='petrol'?' L of petrol':' '+RA.deal.want.k)+'. Pay, refuse, or drive through them':'The raiders are losing patience';
 if(TR.fuel<=0)return litres()>=1?'The tank is empty. Take a can from the back and pour it in on the left side':'The tank is empty. Look for petrol in cans, pumps and wrecks';
 if(s>CHECK[2]&&s<GATE_S+30&&(G.gateK>=1||G.power))return G.gateK>=1?'The gate is open. Drive through':'The gate is opening. Get back in the truck';
 if(s>112&&s<215&&TR.fuel<26)return'Fill the tank at the petrol station';
 if(CHECK[3]&&s>=CHECK[3]-40)return G.stand?G.stand.k>=1?'The gate is up. Drive to the convoy':'Hold them off. The gate is up in '+Math.ceil(STAND-G.stand.t)+' seconds':s>END-170?'Cross the bridge':'Drive through the city to the bridge';
 if(s<LOG_S-55)return'Drive north';if(!G.logDone&&s<LOG_S+8){if(!G.cue.log)return'Drive north';if(!G.fuse&&!W.fuse)return'The winch needs a fuse. Follow the lanterns to the cabin';if(!W.fuse)return'Fit the fuse to the winch at the front of the truck';return W.st==='fixed'?'Run the winch or reverse to pull the tree away':'Hook the winch to one end of the tree'}
 if(s>700&&s<792)return W.st==='fixed'?'Run the winch to pull the truck up':'Ice hill. Take a run at it, or hook the winch to a yellow post';if(s>GATE_S-70)return'The gate has no power. Start the generator in the guard house';return'Drive north'}
G.onFuse=()=>{say('You have the fuse. Go back to the truck',5);G.fuse=true;G.cue.back=G.t;for(const l of LAMPS)if(l.trail!==undefined)setTimeout(()=>{l.on=false;S.ui(.6)},(8-l.trail)*420+900);const p=live().find(q=>inside(q.x,q.z));if(p){const a=p.wyaw+PI;G.bolt=1.6}};
G.onHook=t=>say(t?'Hooked. Run the winch from the cab or the bumper':'Hooked. Run the winch',4);
G.onPower=()=>{G.power=true;for(const l of genLamp)l.on=true;S.noise(1.5,300,.6,0,'lowpass',90);noise(gate.gen.x,gate.gen.z,120);say('The power is on, and something heard it',5);const x=roadX(GATE_S-42)-16,z=-(GATE_S-42);spawn('brute',x,z,PI,'hunt',{goal:{x:gate.x,z:gate.z+8},gt:60});G.brute=true;S.scream(x,z,.42);G.spawnT=2;G.heat=9};
G.onDown=p=>{say(live().filter(q=>q.mode!=='down').length?'Player '+(p.i+1)+' is down. Hold use next to them to help':'',4);check()};G.onDead=()=>check();
function check(){const on=P.filter(p=>p.on);if(on.length===1&&on[0].mode==='down'&&!G.second){G.second=true;on[0].selfUp=3.6;for(const m of M)if(m.s==='hunt')m.wait=5;return}if(!G.over&&!P.some(p=>p.on&&p.mode!=='down'&&p.mode!=='dead')){G.over=1;G.overT=2.6;S.sting()}}
// ---- scares nobody can shoot ----
// not bitten: only real things. Bitten: anything goes, and more often as it spreads
function scare(p){const a=[],foot=p.mode==='foot',out=foot&&!inside(p.x,p.z);if(out&&M.some(q=>realNear(p,q)))a.push('behind');if(p.bite){if(out)a.push('behind','rustle');if(p.mode==='seat'&&p.seat<2)a.push('knock','face','face','meter');a.push('whisper','phantom','phantom','friend')}if(!a.length){p.calm=6;return}const k=pick(a);
 if(k==='whisper'){S.whisper(rnd()<.5?-.9:.9)}else if(k==='rustle'){const r=rnd()*6.28;S.step(p.x+cos(r)*7,p.z+sin(r)*7,'dirt',2.4);setTimeout(()=>S.step(p.x+cos(r)*5,p.z+sin(r)*5,'dirt',2.4),380)}
 else if(k==='knock'){[0,300,600].forEach(q=>setTimeout(()=>{S.metal(TR.p.x+1,TR.p.z,.9);rumble(p,80,.5)},q))}else if(k==='meter')p.fake=2.2;
 else if(k==='phantom'){const r=p.wyaw+(rnd()-.5)*.8,e=9+rnd()*6,x=p.head.x-sin(r)*e,z=p.head.z-cos(r)*e;if(los(p.x,p.z,x,z)){p.gx=x;p.gz=z;p.pg=3.2;p.face1=false;p.pr0=rnd()<.6;if(p.pr0)S.scream(x,z,1.1)}}
 else if(k==='friend')p.wr=5;else if(k==='face')p.wf=1.6;else if(k==='behind'){p.beh=7;if(p.bite)S.whisper(0);S.step(p.x+sin(p.yaw)*2,p.z+cos(p.yaw)*2,'dirt',2.6)}
 p.calm=(18+rnd()*22)*(p.bite?1.15-.6*p.bite:1.5)}
const realNear=(p,q)=>q.b&&(q.s==='hunt'||q.s==='stalk')&&q.t!=='brute'&&hypot(q.x-p.x,q.z-p.z)<30;
function private_(p,d){if(p.wr>0){p.wr-=d;const o=P.find(q=>q!==p&&q.on&&(q.mode==='foot'||q.mode==='seat'));if(o&&p.wr>0){for(let i=0;i<17;i++)p.wrong.p[i].copy(o.body.p[i]);p.wrong.flush();p.wrong.show(true);p.cam.layers.disable(5+o.i);p.hid=o.i}else p.wr=0;if(p.wr<=0){p.wrong.show(false);if(p.hid!==undefined)p.cam.layers.enable(5+p.hid)}}
 // someone sits beside you, or looks in through the windscreen
 else if(p.wf>0){p.wf-=d;if(p.mode!=='seat'||p.seat>1){p.wf=0}else{const o=p.seat?0:1,emp=!P.some(q=>q.on&&q.seat===o);if(emp)p.wrong.anim({x:SEATS[o].x,y:SEATS[o].y-.1,z:SEATS[o].z,yaw:0,sit:true,headYaw:p.seat?-1.5:1.5,jaw:.2,mat:TR.g.matrixWorld});else{TR.toWorld(v.set(0,.75,-2.2),v);p.wrong.anim({x:v.x,y:v.y,z:v.z,yaw:TR.yaw+PI,crawl:true,jaw:.8,mat:ID4})}p.wrong.show(p.wf>0);if(!p.wfs){p.wfs=true;S.whisper(p.seat?-.8:.8)}}if(p.wf<=0){p.wrong.show(false);p.wfs=false}}
 // turn round and it is there
 if(p.beh>0){p.beh-=d;if(p.mode!=='foot'||p.gr)p.beh=0;else{p.by0??=p.wyaw;if(abs(wrap(p.wyaw-p.by0))>1.25){const m=M.find(q=>realNear(p,q));p.beh=0;if(!m&&!p.bite){}else if(p.bite&&rnd()<.5||!m){p.pg=.8;p.face1=true;p.gx=p.x-sin(p.wyaw)*1.1;p.gz=p.z-cos(p.wyaw)*1.1;p.pr0=false;p.sc=1;S.jump(1.1);rumble(p,300,1)}else{m.x=p.x-sin(p.wyaw)*.9;m.z=p.z-cos(p.wyaw)*.9;m.b.show(true);startGrab(p,m,m.t==='watcher'?(rnd()<.5?'still':'match'):m.t==='crawler'?'wiggle':'match')}}}if(p.beh<=0)p.by0=undefined}
 if(p.fake>0){p.fake-=d;p.geig=max(p.geig,.9*min(1,p.fake))}}
// ---- every step ----
export function stepStory(d){const s=-TR.p.z,L=live();if(G.over){G.overT-=d;if(G.overT<=0)G.finish(G.over===2);return}G.msgT-=d;G.horn-=d;G.gcd-=d;G.heat=max(0,G.heat-d*.05);
 for(let k=G.stage+1;k<CHECK.length;k++)if(s>CHECK[k]&&G.stage<k){G.stage=k;G.second=false;for(const p of P)if(p.on&&(p.mode==='dead'||p.mode==='down'||p.mode==='foot'&&hypot(p.x-TR.p.x,p.z-TR.p.z)>70)){const i=seatFree();if(i!==undefined){resetPlayer(p,i);p.hp=70}}saveKit();say(['','Forest. Progress saved','Mountain pass. Progress saved','City. Progress saved'][k],5)}
 if(!G.cue.log&&s>LOG_S-50&&!G.logDone&&s<LOG_S){G.cue.log=G.t;say('A tree has fallen across the road',5)}if(s>LOG_S+9)G.logDone=true;
 if(!G.cue.stn&&s>112&&G.stage===0){G.cue.stn=1;say('A petrol station. There may be fuel left in the pumps',6)}
 // first fright: the headlights drop out and there is someone on the road
 if(G.stage===0&&!G.cue.man&&s>34&&s<120){G.cue.man=G.t;const x=roadX(s+34);G.man=spawn('runner',x,-(s+34),PI,'stand')}
 if(G.man){const m=G.man,e=hypot(m.x-TR.p.x,m.z-TR.p.z),u=G.t-G.cue.man;TR.flick=e<21&&u<9;if(e<15||u>9||m.s!=='stand'){if(m.s==='stand'){m.s='hunt';m.gt=14;S.scream(m.x,m.z,1)}G.man=null;TR.flick=false;G.cue.f2=G.t}}
 if(G.cue.back&&G.t-G.cue.back>5&&!G.cue.w2){G.cue.w2=1;const w=M.find(m=>m.t==='watcher'),p=L.find(q=>q.mode==='foot');if(w&&p&&w.s!=='grab'){w.s='stalk';w.x=lerp(p.x,roadX(474),.45)+3;w.z=lerp(p.z,-474,.45)-4;G.bolt=0}}
 // lightning, sometimes with something standing in it
 if(G.rain>.2||G.stage===1||G.storm>.35){G.bolt-=d;if(G.bolt<=0){G.bolt=7+rnd()*13;const p=pick(L);if(p){const r=(p.wyaw||0)+(rnd()-.5)*1.1,e=55+rnd()*60,x=p.x-sin(r)*e,z=p.z-cos(r)*e;strike(x,z,ground(x,z));S.thunder(clamp(1.25-e/130,.3,1),e/170);if(p.bite&&p.mode==='foot'&&rnd()<.5&&p.pg<=0){const a=p.wyaw+(rnd()-.5)*.7,q=11+rnd()*7,gx=p.x-sin(a)*q,gz=p.z-cos(a)*q;if(los(p.x,p.z,gx,gz)){p.gx=gx;p.gz=gz;p.pg=.55;p.pr0=false}}}}}
 standBy(s,d,L);
 // more of them come when it is loud
 const n=L.length,cap=min(7,(G.power?3+n:G.stage?1:0)+floor(G.heat/3)+(n>1?1:0)+(TR.on&&abs(TR.spd)<1.5?1:0))-(G.chase?.on&&!G.power?1:0);G.spawnT-=d*(G.power?2:1);if(G.spawnT<=0){G.spawnT=(G.stage?n>1?12:16:n>2?16:21)+rnd()*9;if(M.filter(m=>m.s==='hunt'&&m.t==='runner').length<cap){const p=pick(L);for(let i=0;i<18&&p;i++){const a=rnd()*6.28,e=30+rnd()*10,x=p.x+cos(a)*e,z=p.z+sin(a)*e;if(inside(x,z)||abs(x-roadX(-z))>62||L.some(q=>hypot(q.x-x,q.z-z)<26||q.lamp&&hypot(q.x-x,q.z-z)<34&&abs(wrap(atan2(-(x-q.x),-(z-q.z))-q.wyaw))<.5))continue;spawn(rnd()<.2?'crawler':'runner',x,z,0,'hunt',{goal:{x:p.x,z:p.z},gt:16});if(rnd()<.7)S.growl(x,z,1.4);break}}}
 for(let i=M.length;i--;)if(M[i].s==='off'&&!M[i].b)M.splice(i,1);
 if(G.power&&G.gateK<1){G.gateK=min(1,G.gateK+d/9);gate.g.position.x=gate.x-G.gateK*9.6;if((G.gs=(G.gs||0)-d)<0){G.gs=.3;S.metal(gate.x,gate.z,.35)}if(G.gateK>=1){gate.c.off=true;say('The gate is open',4)}}
 for(const p of L){private_(p,d);if(p.calm<=0&&!p.gr&&p.mode!=='down'&&G.t>14)scare(p);if((p.hb=(p.hb||0)-d)<0){const e=min(99,...M.filter(m=>m.b&&m.s==='hunt').map(m=>hypot(m.x-p.x,m.z-p.z)));if(e<11){rumble(p,80,.2+.5*(1-e/11));p.hb=.4+e*.06}else p.hb=.4;if(p.hp<35)S.heart(.6)}}
 // the fire dropper: a burning line on the road behind the truck
 if(TR.spill>0){TR.spill-=d;const w=TR.toWorld(v.set((rnd()-.5)*1.1,.3,5.9),v),l=TR.spillAt;if((!l||hypot(w.x-l.x,w.z-l.z)>.55)&&G.fires.length<70){TR.spillAt={x:w.x,z:w.z};G.fires.push({x:w.x,y:World.ground(w.x,w.z),z:w.z,k:.55+rnd()*.35,l:6.5+rnd()*3.5,hot:true,oil:true});if(!l)S.noise(.8,900,.5,0,'lowpass',200)}if(TR.spill<=0)TR.spillAt=null}
 for(let i=G.fires.length;i--;){const f=G.fires[i];if(f.l!==undefined&&(f.l-=d)<2){f.k*=1-d;if(f.l<=0){G.fires.splice(i,1);continue}}for(const p of L)if(p.mode==='foot'&&hypot(p.x-f.x,p.z-f.z)<.55*f.k+.25&&(f.b=(f.b||0)-d)<0){f.b=.5;hurt(p,8)}if(f.oil){for(const r of RA)if(r.b&&r.s!=='dead'&&r.s!=='off'&&!r.car&&!r.on&&hypot(r.x-f.x,r.z-f.z)<1&&(r.brn=(r.brn||0)-d)<0){r.brn=.5;hurtRaider(r,16)}for(const c of CARS)if(!c.dead&&c.oilT!==G.t&&hypot(c.p.x-f.x,c.p.z-f.z)<1.9){c.oilT=G.t;c.hurt(d*15);for(const w of c.wh)c.tyreHurt(w,d*55);if(c.hp<45&&!(c.fire>0))c.fire=.12;if(c.who[0]?.t==='raider')c.w.y+=(rnd()-.5)*d*5}}if(f.hot)for(const m of M)if(m.b&&m.s!=='dead'&&m.s!=='off'&&hypot(m.x-f.x,m.z-f.z)<1)m.hp-=70*d}
 // raiders come for the truck now and then
 if(G.stage!==1&&(G.raidT-=d*(abs(TR.spd)>3?1:.35))<0&&!RA.deal&&s<END-220){G.raidT=95+rnd()*70;if(!CARS.some(c=>c.who.some(w=>w?.t==='raider')))raidCars(n>2?2:1)}
 if(s>END-6&&!G.over){const left=L.filter(p=>hypot(p.x-TR.p.x,p.z-TR.p.z)<45).length;G.over=2;G.overT=2.2;G.left=left}}
