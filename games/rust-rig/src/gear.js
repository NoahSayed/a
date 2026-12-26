// Guns, the shared bag, searching, making things, garages, throwing, and what is kept between trips.
import {CAN,litres,drain,kept as cargoKept,restore as cargoRestore} from './cargo.js';import {V,G,T,sin,cos,atan2,hypot,min,max,abs,PI,floor,clamp,wrap,rnd,pick} from './core.js';
import * as World from './world.js';
import {scene,puff,burst} from './look.js';import {gunMesh,propMesh,warmGuns,caseSetup,stepCases,drawCases} from './props.js';
import {TR,W,ENG,PNT} from './truck.js';import {CARS,carNear} from './cars.js';import {RA,hurtRaider} from './raiders.js';
import {mapSvg,mapText} from './map.js';import {S} from './sound.js';import {boom} from './breaks.js';import {noise} from './monsters.js';
import {P,addItem,live} from './players.js';
const {ground,collide,inside,LAMPS,lamp}=World,INTER=World.INTER||[],GARAGES=World.GARAGES||[];
// ---- weapons ----
export const WPN={
 sawn:{n:'Double barrel',a:'shells',mag:2,dmg:130,cone:.21,rng:18,rate:.5,rel:1.6,kick:1,loud:62,pel:6},
 shotgun:{n:'Pump shotgun',a:'shells',mag:5,dmg:135,cone:.18,rng:21,rate:.8,rel:2.3,kick:1,loud:64,pel:6,two:1},
 pistol:{n:'Pistol',a:'bullets',mag:10,dmg:38,cone:.07,rng:34,rate:.2,rel:1.3,kick:.42,loud:44},
 revolver:{n:'Revolver',a:'bullets',mag:6,dmg:82,cone:.06,rng:36,rate:.42,rel:2,kick:.75,loud:52},
 smg:{n:'Submachine gun',a:'bullets',mag:28,dmg:22,cone:.09,rng:27,rate:.085,rel:1.9,kick:.24,loud:48,auto:1,two:1},
 rifle:{n:'Rifle',a:'rifle',mag:12,dmg:72,cone:.05,rng:62,rate:.22,rel:2.1,kick:.55,loud:66,two:1},
 sniper:{n:'Hunting rifle',a:'rifle',mag:4,dmg:240,cone:.035,rng:110,rate:1.2,rel:2.7,kick:.95,loud:72,two:1},
 mounted:{n:'Mounted gun',a:'rifle',mag:40,dmg:52,cone:.055,rng:75,rate:.11,rel:3.4,kick:.22,loud:70,auto:1,two:1},
 crossbow:{n:'Crossbow',a:'bolts',mag:1,dmg:210,cone:.05,rng:58,rate:.3,rel:1.8,kick:.3,loud:5,two:1,d:'Silent. Bolts can be picked up again'},
 flaregun:{n:'Flare gun',a:'flares',mag:1,dmg:70,cone:.05,rng:60,rate:.5,rel:1.5,kick:.55,loud:30,d:'Lights up the dark and burns. The infected come to look'},
 lmg:{n:'Heavy machine gun',a:'rifle',mag:60,dmg:50,cone:.08,rng:62,rate:.1,rel:3.6,kick:.34,loud:74,auto:1,two:1,slow:.7,d:'Sixty rounds. Slow to carry'},
 flamer:{n:'Flamethrower',a:'gas',mag:8,dmg:15,cone:.24,rng:8.5,rate:.09,rel:2.6,kick:.12,loud:26,auto:1,two:1,use:.16,d:'Burns petrol. Fill it next to the cans in the truck'},
 wrench:{n:'Wrench',melee:1,dmg:55,rng:2,rate:.5},bat:{n:'Bat',melee:1,dmg:66,rng:2.2,rate:.58},machete:{n:'Machete',melee:1,dmg:92,rng:2.1,rate:.52}};
export const mount={id:'mounted',n:40,lv:0};
export const curGun=p=>p.mode==='seat'&&p.seat===2&&TR.up?.mount?mount:p.mode==='car'&&p.car?.gun&&p.cs===p.car.gunSeat?p.car.gun:p.guns[p.gi]||p.guns[0];
export const magOf=g=>floor((WPN[g.id].mag||0)*(1+.25*g.lv)),dmgOf=g=>WPN[g.id].dmg*(1+.25*g.lv);
export const newGun=(id,n)=>({id,n:n??WPN[id].mag??0,lv:0}),starter=()=>[newGun('sawn'),newGun('wrench')];
export const gunCopy=(id,lod=0)=>gunMesh(id,lod);
caseSetup(scene,(x,z)=>ground(x,z),(x,y,z,k,s)=>{const[v,q]=S.at(x,z);S.clk(k===2?1300:3600+rnd()*1400,0,min(.1,.05*s)*v,q)});
{const w=()=>warmGuns(Object.keys(WPN))||setTimeout(w,40);setTimeout(w,300)}
export function nextGun(p,k=1){if(p.guns.length<2)return;p.gi=(p.gi+k+p.guns.length)%p.guns.length;p.rel=0;p.sw=.28;S.noise(.09,1500,.2,0,'bandpass',600);note(p,WPN[p.guns[p.gi].id].n,1.4)}
export function giveGun(p,id,n,lv=0){const w=WPN[id],have=p.guns.find(g=>g.id===id);if(have&&!w.melee){const k=n??floor(w.mag/2);add(w.a,k);have.lv=max(have.lv,lv);note(p,w.n+': took the ammo');return}const g=newGun(id,n);g.lv=lv;const same=p.guns.filter(q=>!!WPN[q.id].melee===!!w.melee);if(same.length>=(w.melee?1:3)){const o=same.includes(p.guns[p.gi])?p.guns[p.gi]:same[0],i=p.guns.indexOf(o);dropGun(p,o);p.guns[i]=g;p.gi=i}else{p.guns.push(g);p.gi=p.guns.length-1}p.sw=.35;if(n===undefined&&(w.a==='bolts'||w.a==='flares'))add(w.a,w.a==='bolts'?6:4);note(p,'Took: '+w.n+(w.d?'. '+w.d:''),w.d?5:2.6);S.ratchet()}
function dropGun(p,g){addItem('gun',p.x-sin(p.yaw)*.8,p.z-cos(p.yaw)*.8,{temp:true,gid:g.id,gn:g.n,glv:g.lv})}
// ---- the bag: shared by everyone ----
export const NAME1={scrap:['scrap','scrap'],cloth:['cloth','cloth'],wire:['wire','wire'],powder:['gunpowder','gunpowder'],chem:['spirit','spirit'],part:['car part','car parts'],shells:['shell','shells'],bullets:['bullet','bullets'],bolts:['bolt','bolts'],flares:['flare','flares'],gas:['L of petrol from a can','L of petrol from the cans'],rifle:['rifle round','rifle rounds'],bandage:['bandage','bandages'],medkit:['medkit','medkits'],antidote:['antidote','antidotes'],food:['food tin','food tins'],molotov:['petrol bomb','petrol bombs'],pipebomb:['pipe bomb','pipe bombs'],petrol:['L of petrol','L of petrol']};
const CAP={},EMPTY={scrap:2,cloth:1,wire:0,powder:0,chem:0,part:0,shells:10,bullets:0,bolts:0,flares:0,rifle:0,bandage:1,medkit:0,antidote:0,food:0,molotov:0,pipebomb:0};
export const bag=G.bag={...EMPTY};
// the flamethrower drinks straight from the cans in the back of the truck, when it is held next to them
Object.defineProperty(bag,'gas',{enumerable:false,get:()=>P.some(p=>p.on&&p.guns?.[p.gi]?.id==='flamer'&&(p.mode==='seat'&&p.seat>1||TR.near(p.x,p.z,2)))?floor(litres()):0,set(n){const k=this.gas-n;if(k>0)drain(k)}});
export const add=(k,n)=>{const b=bag[k]||0;bag[k]=min(CAP[k]||999,b+n);return bag[k]-b};
export const words=(k,n)=>n+' '+NAME1[k][n===1?0:1];
export function note(p,t,s=2.6){p.nt=t;p.ntT=s}
const TB={locker:[['scrap',1,3,.8],['cloth',1,2,.5],['bullets',6,12,.35],['shells',2,4,.3],['wire',1,1,.3]],drawer:[['cloth',1,1,.4],['bullets',5,10,.45],['powder',1,2,.4],['wire',1,2,.4],['shells',2,3,.3]],fridge:[['food',1,2,.85],['chem',1,1,.4]],vending:[['food',1,3,1]],crate:[['scrap',2,4,.9],['powder',1,2,.45],['wire',1,2,.4],['shells',2,5,.35],['rifle',4,8,.25]],medbox:[['bandage',1,2,.95],['antidote',1,1,.4],['medkit',1,1,.35],['chem',1,2,.6]],toolbox:[['part',1,1,.75],['scrap',2,4,.9],['wire',1,2,.6]],gunsafe:[['bullets',8,16,.8],['shells',3,6,.7],['rifle',6,10,.6]],raider:[['scrap',1,2,.5],['cloth',1,1,.4],['food',1,1,.3],['bandage',1,1,.25]],car:[['scrap',1,3,.8],['part',1,1,.4],['bullets',5,10,.4],['chem',1,1,.3]],wreck:[['scrap',1,3,.9],['part',1,1,.35],['wire',1,1,.4]]};
export function take(p,k,extra=[]){const got=[...extra];if(k==='raider'&&rnd()<.4){const L=4+floor(rnd()*9);addItem('can',p.x+cos(p.yaw)*.6,p.z-sin(p.yaw)*.6,{temp:true,L});got.push('a can with '+L+' L')}for(const[i,a,b,c]of TB[k]||TB.locker)if(rnd()<c||got.length===0&&i===(TB[k]||TB.locker)[0][0]){const n=add(i,a+floor(rnd()*(b-a+1)));if(n>0)got.push(words(i,n))}note(p,got.length?'Found '+got.join(', '):'Nothing left here',4);S.ui(1.4)}
G.loot=(x,z,k)=>{for(let i=0;i<2;i++)addItem(rnd()<.5?'scrap':'ammo',x+(rnd()-.5),z+(rnd()-.5),{temp:true})};
// ---- making things ----
const cost=c=>Object.entries(c).map(([k,n])=>words(k,n)).join(', '),can=c=>Object.entries(c).every(([k,n])=>(bag[k]||0)>=n),pay=c=>{for(const k in c)bag[k]-=c[k]};
const MAKE=[['bandage',1,{cloth:2}],['shells',4,{scrap:1,powder:1}],['bullets',12,{scrap:1,powder:1}],['bolts',4,{scrap:1,cloth:1}],['flares',2,{powder:1,chem:1}],['molotov',1,{cloth:1,chem:1}],['pipebomb',1,{scrap:2,powder:2,wire:1}]],BENCH=[['rifle',8,{scrap:2,powder:1}],['medkit',1,{cloth:2,chem:2}],['antidote',1,{chem:3,food:1}],['part',1,{scrap:5}]];
export const UPS={armor:[['Steel plates',{scrap:8}],['Welded armour',{scrap:12,part:2}]],engine:[['Tuned engine',{part:2,scrap:4}],['Bigger engine',{part:4,scrap:6}]],tyres:[['Mud tyres',{part:2,scrap:3}]],tank:[['Long-range tank',{scrap:8,part:1}]],ram:[['Steel ram',{scrap:10}]],mount:[['Truck gun',{scrap:8,part:3}]],lights:[['Roof lights',{wire:3,scrap:3}]]};
const PAINTS=[['paint','Paint it ',[[0,'green','As it was'],[1,'sand yellow','Raiders in the desert see you later',{chem:1,cloth:1}],[2,'black','Raiders see you later in the dark',{chem:1,cloth:1}],[3,'raider red','Raiders take you for one of them, until you shoot',{chem:2,cloth:1}],[4,'rescue white','Roadblocks ask for half as much',{chem:1,cloth:1}]]],
 ['front','Front: ',[[0,'no stripes','Plain'],[1,'two long stripes','Only looks fast',{cloth:1}],[2,'reflecting bars','Shine in any light, so friends find the truck',{wire:1,cloth:1}],[3,'warning stripes','Only looks dangerous',{cloth:1}],[4,'teeth','Raiders on foot lose their nerve sooner',{chem:1,cloth:1}]]],
 ['back','Back: ',[[0,'no stripes','Plain'],[1,'two long stripes','Only looks fast',{cloth:1}],[2,'reflecting bars','Shine in any light, so friends find the truck',{wire:1,cloth:1}],[3,'warning stripes','Cars behind you ram less often',{cloth:1}]]]];
const DOES={armor:'Takes less damage',engine:'More pull',tyres:'More grip in mud and on ice',tank:'Holds 150 L',ram:'Hits harder, bends less',mount:'A gun in the back',lights:'See further'};
const made=(p,k,n)=>{add(k,n);S.craft?.();note(p,'Made '+words(k,n));save()};
const rowMake=(p,[k,n,c])=>({t:words(k,n),s:cost(c),ok:can(c),do(){pay(c);made(p,k,n)}});
const damage=()=>{let n=0;for(const k in TR.parts)n+=max(0,95-TR.parts[k]);return Math.ceil(n/70)};
const inBay=g=>hypot(TR.p.x-g.bay.x,TR.p.z-g.bay.z)<(g.bay.r||5)+2.5;
const CARN={buggy:'buggy',pickup:'pickup',sedan:'car',van:'van'},carIn=g=>g?.bay&&CARS.find(c=>!c.dead&&hypot(c.p.x-g.bay.x,c.p.z-g.bay.z)<(g.bay.r||5)+2.5&&!c.who.some(w=>w?.t==='raider'));
const CUPS=[['ram','Front plough',{scrap:6},'Hits harder and takes less when you ram'],['armor','Side plates',{scrap:8},'Takes far more before it burns'],['engine','Straight pipes and tuning',{part:2,scrap:3},'More pull, higher top speed'],['tyres','Wide tyres',{part:2,scrap:2},'Grip in sand, mud and snow. Harder to burst']];
const PAGES={
 car:(p,g)=>{const c=carIn(g);if(!c)return{h:'No car here',r:[{t:'Back',ok:true,do(){open(p,'bench',g)}}],back:'bench'};return{h:'Improve the '+CARN[c.type],r:[...CUPS.map(([k,t,q,d])=>({t,s:c.up[k]?'Fitted':cost(q)+'. '+d,ok:!c.up[k]&&can(q),do(){pay(q);c.fit(k);S.craft?.();note(p,'Fitted: '+t)}})),...['As it was','Sand yellow','Black','Raider red','Rescue white'].map((t,i)=>({t:i?'Paint it '+t.toLowerCase():'Take the paint off',s:c.look.paint===i?'On the car now':i?cost({cloth:1}):'Free',ok:c.look.paint!==i&&(!i||can({cloth:1})),do(){if(i)pay({cloth:1});c.paint(i,PNT[i]);S.noise(.9,3200,.22,0,'highpass',900)}}))],back:'bench'}},
 map:p=>({h:'Road map',svg:mapSvg(),txt:mapText(),r:[{t:'Fold it up',ok:true,do(){p.menu=null}}],back:'bag'}),
 bag:p=>({h:'Bag',r:[{t:'Look at the map',ok:true,do(){open(p,'map')}},{t:'Use a medkit',s:bag.medkit+' left',ok:bag.medkit>0&&p.hp<100,do(){heal(p,'medkit');p.menu=null}},{t:'Use an antidote',s:p.bite?bag.antidote+' left':'You are not bitten',ok:bag.antidote>0&&p.bite>0,do(){heal(p,'antidote');p.menu=null}},{t:'Use a bandage',s:bag.bandage+' left',ok:bag.bandage>0&&p.hp<100,do(){heal(p,'bandage');p.menu=null}},{t:'Eat',s:bag.food+' left',ok:bag.food>0&&p.hp<100,do(){heal(p,'food');p.menu=null}},...MAKE.map(m=>{const r=rowMake(p,m);r.t='Make '+r.t;return r})]}),
 bench:(p,g)=>({h:g.name||'Workbench',r:[{t:'Make things',ok:true,do(){open(p,'make',g)}},{t:'Improve a gun',ok:true,do(){open(p,'guns',g)}},...(carIn(g)?[{t:'Improve the '+CARN[carIn(g).type],s:'The car in the garage',ok:true,do(){open(p,'car',g)}}]:[]),{t:'Improve the truck',s:inBay(g)?'':'Park the truck inside first',ok:inBay(g),do(){open(p,'truck',g)}},{t:'Paint and stripes',s:inBay(g)?'':'Park the truck inside first',ok:inBay(g),do(){open(p,'paint',g)}},{t:'Repair the whole truck',s:damage()?inBay(g)?cost({scrap:damage()}):'Park the truck inside first':'Nothing is broken',ok:damage()>0&&inBay(g)&&bag.scrap>=damage(),do(){pay({scrap:damage()});for(const k in TR.parts)TR.fix(k,100);TR.fire=0;S.craft?.();note(p,'The truck is as good as it gets')}}]}),
 paint:p=>({h:'Paint and stripes',r:PAINTS.flatMap(([k,name,list])=>list.map(([n,t,d,c])=>{const on=TR.look[k]===n;return{t:name+t,s:on?'On the truck now. '+d:(c?cost(c)+'. ':'Free. ')+d,ok:!on&&(!c||can(c)),do(){if(c)pay(c);TR.setLook({[k]:n});S.noise(.9,3200,.22,0,'highpass',900);save()}}})),back:'bench'}),
 make:p=>({h:'Make things',r:[...MAKE,...BENCH].map(m=>rowMake(p,m)),back:'bench'}),
 guns:p=>({h:'Improve a gun',r:p.guns.map(g=>{const c={part:1+g.lv,scrap:3+g.lv*2};return{t:WPN[g.id].n+(g.lv?' +'+g.lv:''),s:g.lv>1?'Fully improved':cost(c),ok:g.lv<2&&can(c),do(){pay(c);g.lv++;S.craft?.();note(p,WPN[g.id].n+(WPN[g.id].melee?' hits harder':' hits harder and holds more'));save()}}}),back:'bench'}),
 truck:p=>({h:'Improve the truck',r:Object.entries(UPS).map(([k,l])=>{const n=TR.up?.[k]||0,u=l[n];return u?{t:u[0],s:cost(u[1])+'. '+DOES[k],ok:can(u[1]),do(){pay(u[1]);TR.setUp?.(k,n+1);S.craft?.();note(p,'Fitted: '+u[0]);save()}}:{t:l[l.length-1][0],s:'Fitted',ok:false}}),back:'bench'})};
export function open(p,k,g){p.menu={k,g,i:0,rp:0};p.lock=true;S.ui()}
export const page=p=>PAGES[p.menu.k](p,p.menu.g);
export function stepMenu(p,q,hit,d){const m=p.menu,pg=page(p),n=pg.r.length;m.rp-=d;const y=abs(q.my)>.5?Math.sign(q.my):0;if(y&&(y!==m.y||m.rp<0)){m.rp=y!==m.y?.38:.14;m.i=(m.i-y+n)%n;S.ui(.6)}m.y=y;if(hit('light')||hit('bag')){if(pg.back){const g=m.g;open(p,pg.back,g)}else p.menu=null;p.lock=true;S.ui();return}if((hit('use')||hit('fire'))&&!p.lock){const r=pg.r[m.i];p.lock=true;if(r?.ok)r.do();else S.ui(.5)}}
// ---- healing ----
const HEAL={bandage:[35,1.6,0],medkit:[85,2.4,45],food:[18,1.2,0],antidote:[10,2,20]};
export function heal(p,k){k??=p.bite&&bag.antidote&&p.hp>50?'antidote':p.hp<45&&bag.medkit?'medkit':bag.bandage?'bandage':bag.food?'food':bag.medkit?'medkit':null;if(p.hl)return;if(p.hp>=100&&k!=='antidote')return note(p,p.bite?'You need an antidote for the bite':'You are not hurt');if(!k||!bag[k])return note(p,'No bandages or food left');p.hl={k,t:HEAL[k][1]};S.noise(.5,1800,.18,0,'bandpass',700)}
export function stepHeal(p,d){const h=p.hl;if(!h)return;h.t-=d;p.show=1-h.t/HEAL[h.k][1];if(h.t<=0){p.hl=null;if(bag[h.k]>0){bag[h.k]--;p.hp=min(100,p.hp+HEAL[h.k][0]);p.rads=max(0,p.rads-HEAL[h.k][2]);if(h.k==='antidote'){p.bite=0;p.pg=p.wr=p.wf=p.fake=0;p.phan.show(false);p.wrong.show(false)}note(p,{antidote:'Your head clears. What you see is real',bandage:'Bandaged',medkit:'Patched up',food:'That helped'}[h.k])}}}
// ---- throwing ----
const TH=[];
export function toss(p){const k=bag.pipebomb?'pipebomb':bag.molotov?'molotov':null;if(!k)return note(p,'Nothing to throw. Make a petrol bomb or a pipe bomb');if(p.cd>0)return;bag[k]--;p.cd=.6;p.shove=.4;const c=p.cam,f=c.getWorldDirection(new V.Vector3()),g=propMesh2(k);g.position.copy(c.position).addScaledVector(f,.5);scene.add(g);TH.push({k,g,x:g.position.x,y:g.position.y,z:g.position.z,vx:f.x*10.5+(p.vx||0)*.6,vy:f.y*10.5+3,vz:f.z*10.5+(p.vz||0)*.6,t:k==='pipebomb'?2.6:4,b:0});S.noise(.16,900,.3,0,'bandpass',300)}
const pc={};const propMesh2=k=>(pc[k]??=gunMesh(k,1)).clone();
// a flare in the air or on the ground: a lamp, a flame, and something the infected walk towards
const FL=[];export function fireFlare(p,f){const l=lamp(p.x,p.y,p.z,'#ff3a1c',60,34);FL.push({x:p.x,y:p.y,z:p.z,vx:f.x*34,vy:f.y*34+2.2,vz:f.z*34,t:24,l,on:null,fire:null,b:0})}
function stepFlares(d){for(let i=FL.length;i--;){const o=FL[i];o.t-=d;if(!o.down&&!o.m){const ox=o.x,oz=o.z;o.vy-=6.5*d;o.vx*=1-.35*d;o.vz*=1-.35*d;o.x+=o.vx*d;o.y+=o.vy*d;o.z+=o.vz*d;for(const m of[...M_(),...RA])if(m.b&&m.s!=='dead'&&hypot(m.x-o.x,m.z-o.z)<.6&&abs(m.b.p[1].y-o.y)<1.1){o.m=m;S.noise(.4,900,.4,0,'lowpass',200);break}const g=ground(o.x,o.z)+.08,q={x:o.x,z:o.z};if(o.y<g){o.y=g;o.vy=abs(o.vy)*.3;o.vx*=.45;o.vz*=.45;if(hypot(o.vx,o.vz)<1.6||o.vy<.5)o.down=true}else if(o.y<g+2.6&&collide(q,.08)){o.vx*=-.25;o.vz*=-.25;o.x=ox;o.z=oz}}
  if(o.m){const m=o.m;if(m.s==='dead'||m.s==='off'){o.m=null;o.down=true;o.y=ground(o.x,o.z)+.08}else{const c=m.b.p[1];o.x=c.x;o.y=c.y;o.z=c.z;if(m.t==='raider'){if((o.b-=d)<0){o.b=.5;hurtRaider(m,14)}}else m.hp-=30*d}}
  if(o.down&&!o.fire){o.fire={x:o.x,y:o.y-.05,z:o.z,k:.32,l:o.t,hot:true};G.fires.push(o.fire)}
  o.l.x=o.x;o.l.y=o.y+(o.down?.55:.15);o.l.z=o.z;const k=min(1,o.t/3);o.l.i=(o.down?46:70)*k*(G.calm?1:.88+.12*Math.random());
  if(rnd()<.8)puff(o.x,o.y+.05,o.z,{vx:(rnd()-.5)*.6,vy:1.2+rnd(),vz:(rnd()-.5)*.6,s:.12,g:.5,l:1.6,a:.22,r:.35,gn:.1,b:.08});if(rnd()<.9)puff(o.x,o.y+.04,o.z,{vx:(rnd()-.5)*3,vy:1+rnd()*2.5,vz:(rnd()-.5)*3,s:.03,g:0,l:.35,glow:8,r:1,gn:.35,b:.15,gr:6});
  if((o.n=(o.n||0)-d)<0){o.n=3;noise(o.x,o.z,26)}
  if(o.t<=0){const j=LAMPS.indexOf(o.l);if(j>=0)LAMPS.splice(j,1);FL.splice(i,1)}}}
const M_=()=>G.M||[];
export function stepThrown(d){stepFlares(d);stepCases(d);drawCases();for(let i=TH.length;i--;){const o=TH[i];o.t-=d;o.vy-=13*d;const ox=o.x,oz=o.z;o.x+=o.vx*d;o.y+=o.vy*d;o.z+=o.vz*d;let hit=false;const g=ground(o.x,o.z)+.06;if(o.y<g){o.y=g;hit=true;o.vy=abs(o.vy)*.25;o.vx*=.3;o.vz*=.3}const q={x:o.x,z:o.z};if(o.y<g+2.6&&collide(q,.1)){hit=true;o.vx*=-.3;o.vz*=-.3;o.x=ox;o.z=oz}o.g.position.set(o.x,o.y,o.z);o.g.rotation.x+=d*9;
  if(o.k==='pipebomb'){puff(o.x,o.y+.1,o.z,{s:.05,g:.4,l:.4,a:.4,glow:rnd()<.4?5:0,r:.6,gn:.4,b:.2});if((o.b-=d)<0){o.b=.35;S.ui(.8);noise(o.x,o.z,34)}}
  if(o.k==='molotov'&&hit||o.t<=0){o.g.removeFromParent();TH.splice(i,1);boom(o.x,o.y+.2,o.z,o.k==='pipebomb'?1:.45,o.k);if(o.k==='molotov'){S.glass(o.x,o.z);for(let j=0;j<5;j++){const a=rnd()*6.3,r=rnd()*1.7,x=o.x+cos(a)*r,z=o.z+sin(a)*r;G.fires.push({x,y:ground(x,z),z,k:.7+rnd()*.5,l:9+rnd()*4,hot:true})}}}}}
export const clearThrown=()=>{for(const o of FL){const j=LAMPS.indexOf(o.l);if(j>=0)LAMPS.splice(j,1)}FL.length=0;for(const o of TH)o.g.removeFromParent();TH.length=0};
// ---- things in the world to use ----
const LINE={locker:'search the locker',fridge:'open the fridge',drawer:'search the drawer',crate:'open the crate',medbox:'open the first aid box',gunsafe:'open the gun cabinet',vending:'force the vending machine',toolbox:'search the toolbox'},near=(p,x,z,r)=>hypot(x-p.x,z-p.z)<r;
const TALK=['A voice on the radio: "Convoy leaves from the bridge at dawn. We will not wait."','A voice on the radio: "Stay off the road after dark. They follow the engine noise."','A voice on the radio: "If the needle climbs, turn round. If it does not, look again."','A voice on the radio: "Raiders on the bridge. They want petrol. Pay them or run them down."'];
/** can: the fuel can in the hands. Then only things that give or take petrol count */
export function useHere(p,can){let b=null,bd=1.9;for(const o of INTER){if(o.off||can&&o.k!=='pump'&&!(o.k==='wreck'&&o.fuel>0))continue;const e=hypot(o.x-p.x,o.z-p.z);if(e<min(bd,(o.r||1.6)+.3)&&(e<.6||abs(wrap(atan2(-(o.x-p.x),-(o.z-p.z))-p.yaw))<1.1)){if(o.used&&o.k!=='door'&&o.k!=='bed'&&o.k!=='radio')continue;b=o;bd=e}}
 if(!can)for(const g of GARAGES)if(near(p,g.bench.x,g.bench.z,1.9))return{k:'bn',t:'{use}: use the workbench',do(){open(p,'bench',g)}};
 if(b){const o=b;
  if(o.k==='door')return{k:'dr',t:o.isOpen?'{use}: close the door':'{use}: open the door',do(){o.isOpen=!o.isOpen;S.open?.('door');if(o.c)o.c.off=o.isOpen}};
  if(o.k==='radio')return{k:'ra',t:'{use}: turn on the radio',do(){S.noise(1.2,2400,.2,0,'bandpass');G.say(TALK[o.n=((o.n??floor(rnd()*4))+1)%4],7)}};
  if(o.k==='bed')return o.used?null:{k:'bd',t:'Hold {use}: rest a moment',h:3,do(){o.used=true;p.hp=100;p.rads=max(0,p.rads-30);note(p,'You feel better')}};
  if(o.k==='pump')return fuelFrom(p,o,'fill up from the pump','This pump is empty');
  if(o.k==='wreck'){if(o.fuel>0)return fuelFrom(p,o,'siphon the tank','The tank is dry');return{k:'wk',t:'Hold {use}: strip the wreck',h:1.6,snd:1,do(){o.used=true;const q=abs(Math.sin(o.x*12.9+o.z*7.82)*4375.8)%1;if(q<.14){const e=-o.z>640?'v8':-o.z>200?'diesel':'van',yx=sin(p.yaw),yz=cos(p.yaw);addItem('engine',p.x-yx*.9+yz*.7,p.z-yz*.9-yx*.7,{temp:true,e});take(p,'wreck',['an engine that still turns: '+ENG[e].n])}else take(p,'wreck')}}}
  return{k:'se'+o.x.toFixed(1)+o.z.toFixed(1),t:'Hold {use}: '+(LINE[o.k]||'search'),h:o.k==='gunsafe'?2.4:.8,snd:o.k==='gunsafe'?1:0,do(){o.used=true;o.isOpen=true;S.open?.(o.k);if(o.k==='gunsafe'){giveGun(p,o.gun||pick(['pistol','revolver','smg','rifle','shotgun','sniper','crossbow','flaregun','lmg','flamer']));const n=p.nt;take(p,o.k,[n.replace('Took: ','')])}else take(p,o.k)}}}
 if(!can)for(const r of RA)if(r.s==='dead'&&!r.looted&&r.b&&near(p,r.x,r.z,1.5))return{k:'ry',t:'Hold {use}: search the body',h:1,do(){r.looted=true;const g=r.gun;if(g&&WPN[g]){const w=WPN[g];if(!w.melee)add(w.a,4+floor(rnd()*6));giveGun(p,g);const n=p.nt;take(p,'raider',[n.replace('Took: ','').replace(': took the ammo',' ammo')])}else take(p,'raider')}};
 const c=(!p.carry||can)&&carNear(p.x,p.z,1.5);if(c&&!c.dead){const l=c.toLocal(v.set(p.x,ground(p.x,p.z),p.z),v);
  if(can)return l.z>-.6?can.L>.05&&(c.fuel<=0||p.cfill===c)&&c.fuel<40?{k:'cp',t:'Hold {use}: pour the petrol in. '+Math.ceil(can.L)+' L left',h:99,snd:2,tick(d){p.cfill=c;const n=min(can.L,8*d,40-c.fuel);can.L-=n;c.fuel+=n;p.show=c.fuel/40}}:c.fuel>0?can.L<CAN?{k:'cs',t:'Hold {use}: siphon petrol. '+floor(c.fuel)+' L left',h:99,snd:2,tick(d){p.cfill=null;const n=min(c.fuel,4*d,CAN-can.L);c.fuel-=n;can.L+=n;if(c.fuel<=.01){c.fuel=0;p.lock=true}p.show=can.L/CAN}}:{k:'cl2',t:'This can is full',soft:1}:null:null;
  if(abs(c.spd)<1){const w=c.wh.find(w=>w.off&&hypot(l.x-w.x*1.5,l.z-w.z)<1.15);if(w)return bag.part>0?{k:'cw',t:'Hold {use}: fit a new wheel. Uses 1 part',h:3,snd:1,do(){if(bag.part>0&&w.off){bag.part--;c.fixWheel(w);note(p,'The wheel is on')}}}:{k:'cn',t:'You need a part to fit a wheel',soft:1};
   if(l.z<0&&abs(l.x)<c.K.x+.25&&c.hp<c.hp0*.8)return bag.scrap>0?{k:'cf',t:'Hold {use}: repair the car. '+Math.round(c.hp/c.hp0*100)+' of 100. Uses 1 scrap',h:2.4,snd:1,do(){if(bag.scrap>0){bag.scrap--;c.fixBody();note(p,'Repaired')}}}:{k:'cn',t:'You need scrap to repair the car',soft:1}}
  let s=-1,sd=1.5;c.seats.forEach((q,i)=>{const e=hypot(l.x-q.out[0],l.z-q.out[1]);if(e<sd&&!c.who[i]){sd=e;s=i}});if(s>=0&&abs(c.spd)<3)return{k:'ci',t:'{use}: '+(s?'get in':'drive'),do(){p.enterCar(c,s)}};if(l.z>c.K.z*.55)return c.fuel>0?{k:'cs',t:floor(c.fuel)+' L of petrol. Bring a can to siphon it',soft:1}:{k:'cp',t:'The tank is empty. Bring a can to fill it',soft:1};if(!c.looted)return{k:'cl',t:'Hold {use}: search the car',h:1.2,do(){c.looted=true;take(p,'car')}}}
 return null}
const v=new V.Vector3();
function fuelFrom(p,o,t,no){if(o.fuel<=0)return{k:'em',t:no,soft:1};const hose=o.k==='pump'&&TR.near(o.x,o.z,5.5)&&TR.fuel<(TR.tank||100)-1;const can=p.carry?.k==='can'?p.carry:null;if(!hose&&!can)return{k:'fl',t:Math.ceil(o.fuel)+' L of petrol. Bring a can'+(o.k==='pump'?', or park the truck here':' to siphon it'),soft:1};if(!hose&&can.L>=CAN)return{k:'fl',t:'This can is full',soft:1};return{k:'fu2',t:'Hold {use}: '+(hose?'pump petrol into the truck. ':t+'. ')+Math.ceil(o.fuel)+' L left',h:99,snd:2,tick(d){const n=min(o.fuel,(hose?9:5)*d);if(hose){TR.fuel=min(TR.tank||100,TR.fuel+n);o.fuel-=n}else{const m=min(n,CAN-can.L);can.L+=m;o.fuel-=m}G.cans=max(G.cans,1);p.show=hose?TR.fuel/(TR.tank||100):can.L/CAN;if((o.nz=(o.nz||0)-d)<0){o.nz=1;noise(p.x,p.z,18)}}}}
export function stepUse(d){for(const o of INTER){const t=o.isOpen?1:0;if(o.tv===undefined)o.tv=0;if(abs(o.tv-t)>.002){o.tv+=(t-o.tv)*(1-Math.exp(-7*d));o.open?.(o.tv)}}for(const p of P)if(p.ntT>0)p.ntT-=d}
export function resetUse(s0){for(const o of INTER){o.f0??=o.fuel;if(-o.z>s0-40){o.used=o.isOpen=false;o.fuel=o.f0;if(o.c)o.c.off=false}}clearThrown()}
// ---- keeping things ----
const KEY='rust-rig-kit';let kept=null;try{kept=JSON.parse(localStorage.getItem(KEY)||'null')}catch{}
export const hasKit=()=>!!kept;
export function save(){kept={cargo:cargoKept(),bag:{...bag},up:{...TR.up},eng:TR.eng,rig:TR.rig,rigs:G.rigs||[],look:{...TR.look},guns:[0,1,2,3].map(i=>P[i]?.guns?.map(g=>({...g}))||kept?.guns?.[i]||null)};try{localStorage.setItem(KEY,JSON.stringify(kept))}catch{}}
export function loadKit(){Object.assign(bag,EMPTY,kept?.bag||{});delete bag.petrol;cargoRestore(kept?.cargo);bag.shells=max(bag.shells,8);if(TR.setUp)for(const k in UPS)TR.setUp(k,kept?.up?.[k]||0);TR.setRig(kept?.rig||'hauler');G.rigs=[...(kept?.rigs||[])];TR.setEngine(kept?.eng||'old');TR.setLook({paint:0,front:0,back:0,...kept?.look});TR.hot=false;for(const p of P){const g=kept?.guns?.[p.i];p.guns=g?.length?g.filter(q=>WPN[q.id]).map(q=>({...q})):starter();if(!p.guns.length)p.guns=starter();p.gi=0;p.menu=null;p.hl=null}mount.n=40}
export function wipeKit(){kept=null;try{localStorage.removeItem(KEY)}catch{}}
