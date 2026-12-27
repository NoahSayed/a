// Breaking things and blowing them up: every kind breaks into its own pieces that tumble,
// bounce and come to rest, and every explosion is built in stages (flash, fireball, smoke, debris).
import {V,G,T,sin,cos,hypot,min,max,abs,floor,rnd,PI,ease} from './core.js';
import {ground,near,collide} from './world.js';
import {scene,puff,burst,flashL,scorch,shockwave,DUST} from './look.js';
import {TR} from './truck.js';import {CARS} from './cars.js';import {RA,hurtRaider} from './raiders.js';import {S} from './sound.js';
import {hurtM,noise,M as MON} from './monsters.js';import {stepObjects,resetObjects,blastLoose} from "./objects.js";import {hurt,knock,live,addItem,items} from './players.js';

// ---- the pieces: one instanced mesh for each shape ----
const prism=pts=>{const g=new V.ExtrudeGeometry(new V.Shape(pts.map(p=>new V.Vector2(p[0],p[1]))),{depth:1,bevelEnabled:false});g.translate(0,0,-.5);g.rotateX(PI/2);return g};
const bent=()=>{const g=new V.BoxGeometry(1,1,1,5,1,3),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,p.getY(i)+sin(x*5+z*2)*2.2+x*x*7);if(abs(x)>.49)p.setZ(i,z*(.6+.4*sin(z*11+x*9)))}g.computeVertexNormals();return g};
const lump=()=>{const g=new V.DodecahedronGeometry(.62,0),p=g.attributes.position;for(let i=0;i<p.count;i++){const k=1+sin(p.getX(i)*13.1+p.getY(i)*7.7+p.getZ(i)*17.3)*.3;p.setXYZ(i,p.getX(i)*k,p.getY(i)*k,p.getZ(i)*k)}g.computeVertexNormals();return g};
const wheelGeo=()=>{const t=new V.TorusGeometry(.35,.15,8,18);t.rotateX(PI/2);return t};
const std=o=>new V.MeshStandardMaterial({roughness:.75,...o});
const D=new V.Object3D(),col=new V.Color(),v1=new V.Vector3();
// flat: how high above the ground a piece rests, as a share of its height
function pool(n,geo,mat,shadow,flat=.5){const im=new V.InstancedMesh(geo,mat,n);im.frustumCulled=false;im.castShadow=shadow;im.receiveShadow=true;D.scale.setScalar(0);D.position.set(0,-50,0);D.updateMatrix();for(let i=0;i<n;i++){im.setColorAt(i,col.set('#5a4630'));im.setMatrixAt(i,D.matrix)}scene.add(im);return{im,n,i:0,flat,q:Array.from({length:n},()=>({l:0,e:new V.Euler()}))}}
const POOL={
 plank:pool(130,prism([[-.5,-.5],[-.1,-.34],[.15,-.55],[.5,-.42],[.5,.4],[.16,.3],[0,.56],[-.22,.36],[-.5,.5]]),std(),true),
 glass:pool(100,prism([[-.5,-.4],[.55,-.15],[-.1,.6]]),std({roughness:.08,metalness:.5,transparent:true,opacity:.72}),false),
 sheet:pool(100,bent(),std({roughness:.5,metalness:.55,side:V.DoubleSide}),true,1.4),
 chunk:pool(90,lump(),std({roughness:.85}),true),
 curve:pool(36,new V.CylinderGeometry(.5,.5,1,9,1,true,-PI*.4,PI*.8).rotateX(PI/2),std({roughness:.55,metalness:.45,side:V.DoubleSide}),true),
 wheel:pool(10,wheelGeo(),std({roughness:.9}),true),
 rod:pool(60,new V.CylinderGeometry(.5,.5,1,8).rotateX(PI/2),std({roughness:.6,metalness:.25}),true)};
const WOODS=['#7a5530','#5f3f22','#96704a'],STEELS=['#6a7178','#3b4046','#8a4a25'],CHAR=['#1d1a18','#35271e','#52301c'];
// [shape, how many, width, height, length, colours]
const REC={
 crate:[['plank',11,.11,.03,.55,WOODS],['plank',3,.05,.03,.3,WOODS],['chunk',3,.07,.07,.07,WOODS],['rod',2,.02,.02,.16,STEELS]],
 fence:[['plank',8,.13,.035,.85,['#6b573c','#4d3e2a']],['rod',2,.09,.09,1.1,['#40301f']],['chunk',2,.06,.06,.06,WOODS]],
 tree:[['rod',3,.24,.24,.95,['#4a3826','#3a2b1d']],['plank',10,.07,.035,.5,['#b08a58','#8a6a40']],['chunk',5,.11,.08,.13,['#3d3023','#2c2219']]],
 pane:[['glass',24,.15,.008,.17,['#b9dbe2','#8fb4c0','#dff0f2']],['rod',3,.05,.05,.8,['#8a8f94','#5a4a38']]],
 barrel:[['curve',4,.56,.56,.75,['#8a4a25','#2f5a66','#4a5054']],['sheet',3,.3,.018,.26,STEELS],['rod',2,.03,.03,.6,STEELS],['chunk',1,.3,.05,.3,['#4a3020']]],
 boom:[['curve',5,.56,.56,.6,['#c22f1e','#8a1f14','#35201a']],['sheet',4,.28,.018,.24,['#c22f1e','#2a1512']],['chunk',1,.34,.05,.34,['#c22f1e']]],
 sign:[['sheet',3,.6,.02,.42,['#40524a','#c9a13a','#8a3a22']],['rod',2,.07,.07,1.2,STEELS],['chunk',2,.06,.04,.08,STEELS]],
 fuel:[['sheet',6,.35,.02,.4,['#a9401f','#30353a','#c9a13a']],['rod',3,.05,.05,.7,['#18181a','#30353a']],['curve',2,.45,.45,.5,['#6a3f29']],['chunk',4,.1,.08,.12,CHAR]],
 part:[['sheet',3,.34,.022,.3,['#46545a','#6b4027','#2c2e31']],['chunk',3,.12,.1,.14,STEELS],['rod',2,.045,.045,.4,STEELS]],
 car:[['sheet',9,.55,.025,.5,['#2e2622','#6b4027','#46545a']],['wheel',2,.62,.62,.62,['#151517']],['chunk',7,.17,.14,.2,CHAR],['glass',12,.09,.008,.1,['#9fc0c8']],['rod',4,.05,.05,.65,STEELS]]};
const HARD=new Set(['chunk','rod','wheel','curve']);
function piece(name,x,y,z,vx,vy,vz,sx,sy,sz,c,o){const p=POOL[name],i=p.i=(p.i+1)%p.n,q=p.q[i];Object.assign(q,{x,y,z,vx,vy,vz,sx,sy,sz,wx:(rnd()-.5)*15,wy:(rnd()-.5)*11,l:18+rnd()*8,rest:false,tr:0,tt:0,hot:false},o);q.e.set(rnd()*6,rnd()*6,rnd()*6);p.im.setColorAt(i,col.set(c));p.im.instanceColor.needsUpdate=true;p.dirty=true;return q}
export function shards(kind,n,x,y,z,vx,vz,k=1,o){const rec=REC[kind]||REC.part,tot=rec.reduce((a,r)=>a+r[1],0);for(const[name,m,sx,sy,sz,cs]of rec){const c=max(1,Math.round(m*n/tot));for(let j=0;j<c;j++){const a=rnd()*6.28,u=(.4+rnd()*2.4)*k,s=.6+rnd()*.7;
   piece(name,x+(rnd()-.5)*.6,y+rnd()*.8,z+(rnd()-.5)*.6,vx*(.35+rnd()*.7)+cos(a)*u,1.5+rnd()*3.4*k,vz*(.35+rnd()*.7)+sin(a)*u,sx*s,sy*(HARD.has(name)?s:1),sz*(.6+rnd()*.7),cs[floor(rnd()*cs.length)],o)}}}
function move(q,d,flat){q.vy-=14*d;const s=1-ease(.35,d);q.vx*=s;q.vz*=s;q.x+=q.vx*d;q.y+=q.vy*d;q.z+=q.vz*d;q.e.x+=q.wx*d;q.e.y+=q.wy*d;
 const g=ground(q.x,q.z);if(q.y<g+2.4&&(q.vx||q.vz)){v1.set(q.x,0,q.z);if(collide(v1,.08)){const nx=v1.x-q.x,nz=v1.z-q.z,l=hypot(nx,nz);if(l>1e-4&&l<1){const vn=(q.vx*nx+q.vz*nz)/l;if(vn<0){q.vx-=1.4*vn*nx/l;q.vz-=1.4*vn*nz/l}q.x=v1.x;q.z=v1.z}}}
 const h=g+q.sy*flat+.008;if(q.y<h){q.y=h;if(q.vy<-1.6){q.vy*=-.34;q.wx*=.55;q.wy*=.6;q.vx*=.75;q.vz*=.75}else{q.vy=0;const e=ease(12,d);q.e.x-=Math.atan2(sin(q.e.x),cos(q.e.x))*e;q.e.z-=Math.atan2(sin(q.e.z),cos(q.e.z))*e;q.wx=0;q.wy*=1-ease(6,d);q.vx*=1-ease(6,d);q.vz*=1-ease(6,d);q.tr=0;if(hypot(q.vx,q.vz)<.08&&abs(sin(q.e.x))<.05&&abs(sin(q.e.z))<.05)q.rest=true}}
 // the trail behind a burning or smoking piece
 if(q.tr>0){q.tr-=d;if((q.tt-=d)<0){q.tt=.045;puff(q.x,q.y,q.z,{vy:.25,s:.09+q.sx*.12,g:.55,l:.55+rnd()*.4,a:.42,r:.07,gn:.06,b:.055,heat:q.hot?.9:0,cool:6,dr:1,gy:-999});if(q.hot&&rnd()<.35)puff(q.x,q.y,q.z,{vx:(rnd()-.5),vy:rnd(),vz:(rnd()-.5),s:.022,g:0,l:.35,glow:7,r:1,gn:.45,b:.1,gr:7,dr:1})}}}
// ---- things that happen a moment later ----
const LATER=[],later=(t,f)=>LATER.push({t,f}),FLY=[];
export function stepShards(d){stepObjects(d);
 for(let i=LATER.length;i--;){const a=LATER[i];if((a.t-=d)<=0){LATER.splice(i,1);a.f()}}
 for(const k in POOL){const p=POOL[k];let dirty=p.dirty;p.dirty=false;for(let i=0;i<p.n;i++){const q=p.q[i];if(q.l<=0)continue;const before=q.l;q.l-=d;if(!q.rest)move(q,d,p.flat);else if(q.l>1)continue;dirty=true;D.position.set(q.x,q.y,q.z);D.rotation.copy(q.e);D.scale.set(q.sx,q.sy,q.sz).multiplyScalar(max(0,min(1,q.l)));if(q.l<=0&&before>0){D.scale.setScalar(0);D.position.y=-50}D.updateMatrix();p.im.setMatrixAt(i,D.matrix)}if(dirty)p.im.instanceMatrix.needsUpdate=true}
 // loose pickups thrown by a blast
 for(let i=FLY.length;i--;){const f=FLY[i],it=f.it;if(it.gone||it.by){FLY.splice(i,1);continue}f.vy-=12*d;it.x+=f.vx*d;it.z+=f.vz*d;it.y+=f.vy*d;v1.set(it.x,0,it.z);if(collide(v1,.15)){it.x=v1.x;it.z=v1.z;f.vx*=-.3;f.vz*=-.3}const g=ground(it.x,it.z)+.05;if(it.y<g){it.y=g;if(f.vy<-2){f.vy*=-.3;f.vx*=.5;f.vz*=.5}else FLY.splice(i,1)}it.g.position.set(it.x,it.y,it.z)}}

export function smash(b,vx,vz,f=1){if(b.c?.off||b.o?.c?.off)return;b.hp-=f;const x=b.x??b.o.x,z=b.z??-b.o.s,y=b.y??ground(x,z);if(b.hp>0){S.metal(x,z,.6);b.g&&(b.g.rotation.z=(rnd()-.5)*.12);shards(b.kind,3,x,y+.5,z,vx*.3,vz*.3,.5);return}
 if(b.kind==='tree'){b.o.c.off=true;if(!b.m0){b.m0=new V.Matrix4();b.o.inst.getMatrixAt(b.o.id,b.m0);TREES.push(b)}D.position.set(0,-60,0);D.scale.setScalar(0);D.updateMatrix();b.o.inst.setMatrixAt(b.o.id,D.matrix);b.o.inst.instanceMatrix.needsUpdate=true;shards('tree',18,x,y+.4,z,vx,vz);
  S.wood(x,z);burst(14,x,y+1.2,z,2.4,{s:.07,g:0,l:1.1,a:.9,r:.16,gn:.2,b:.08,gr:4,dr:1.4});return}
 b.c.off=true;b.g.visible=false;const n={crate:18,fence:12,sign:7,pane:28,barrel:10,boom:11,fuel:15}[b.kind]||8;shards(b.kind,n,x,b.kind==='pane'?y+1:y+.2,z,vx,vz);b.kind==='pane'?S.glass(x,z):b.kind==='crate'||b.kind==='fence'?S.wood(x,z):S.metal(x,z,1);noise(x,z,26);
 const wood=b.kind==='crate'||b.kind==='fence';burst(8,x,y+.4,z,1.6,{s:.4,g:1,l:1.1,a:.3,r:wood?.22:.1,gn:wood?.17:.085,b:wood?.11:.07});
 if(b.kind==='boom')boom(x,y+.4,z,1,'barrel');if(b.kind==='fuel')boom(x,y+.6,z,1,'fuel');
 if(b.kind==='crate'){const r=rnd();addItem(r<.5?'scrap':'ammo',x,z,{temp:true})}}
const TREES=[];export const regrow=()=>{resetObjects();LATER.length=0;FLY.length=0;for(const b of TREES){b.o.c.off=false;b.hp=1;b.o.inst.setMatrixAt(b.o.id,b.m0);b.o.inst.instanceMatrix.needsUpdate=true}};

// ---- explosions ----
// R reach, mon/ppl/car damage, fb fireball, sm how long the black smoke pours, fires left burning, deb pieces
const BOOM={
 barrel:{R:6.5,mon:320,ppl:55,car:55,fb:1,sm:.8,fires:3,deb:'boom',n:8,flash:460},
 car:{R:7.5,mon:380,ppl:65,car:60,fb:1.25,sm:4,fires:4,deb:'car',n:30,flash:600},
 fuel:{R:7,mon:360,ppl:60,car:50,fb:1.5,sm:3,fires:7,deb:'fuel',n:12,flash:620},
 pipebomb:{R:6.5,mon:380,ppl:60,car:45,fb:.5,sm:0,fires:0,deb:'part',n:16,flash:520},
 molotov:{R:3.2,mon:90,ppl:18,car:14,fb:0,sm:0,fires:0,deb:'pane',n:8,flash:160}};
const fireball=(x,y,z,k,n,sp,heat)=>{for(let i=0;i<n;i++){const a=rnd()*6.28,u=Math.sqrt(rnd()),up=rnd();puff(x+cos(a)*u*.4*k,y+rnd()*.5*k,z+sin(a)*u*.4*k,{vx:cos(a)*u*sp,vz:sin(a)*u*sp,vy:(.3+up)*sp*.8,s:(.45+rnd()*.45)*k,g:(1.4+rnd())*k,l:1.3+rnd()*1.1,a:.92,r:.055,gn:.048,b:.044,heat:heat*(.75+rnd()*.5),cool:1.9,dr:2.8,gr:-1.1,gy:-999})}};
export function boom(x,y,z,k=1,kind='barrel'){const B=BOOM[kind]||BOOM.barrel,mol=kind==='molotov',s=mol?k/.45:k,R=B.R*s,gy=ground(x,z),low=y-gy<2,calm=G.calm,at=new V.Vector3(x,y,z),sand=DUST.dirt;
 flashL.position.set(x,y+1.2,z);flashL.color.set(kind==='pipebomb'?'#ffe0b0':'#ffac55');flashL.intensity=B.flash*min(1,s)*(calm?.25:1);noise(x,z,mol?40:90);if(!mol)G.wreckBlast?.(x,z,R*.8,7500*s);
 if(mol){S.noise(.9,500,.5*S.at(x,z)[0],S.at(x,z)[1],'bandpass',2200);
  fireball(x,y,z,.7*s,9,2.2,.95);for(let i=0;i<26;i++){const a=rnd()*6.28,u=2+rnd()*4.5;puff(x,gy+.15,z,{vx:cos(a)*u*s,vz:sin(a)*u*s,vy:.4+rnd(),s:.22*s,g:.9,l:.5+rnd()*.6,a:.85,r:.06,gn:.05,b:.045,heat:1.1,cool:2.4,dr:3.0})}
  burst(16,x,y,z,4,{s:.035,g:0,l:.9,glow:7,r:1,gn:.45,b:.1,gr:9,dr:1,up:.9,st:.02})}
 else{S.boom(x,z);
  // the flash itself, then a ring of dust racing out along the ground
  if(!calm){puff(x,y+.3,z,{vy:0,s:1.1*s,g:13*s,l:.09,glow:1.7,r:1,gn:.72,b:.38,wind:0,gy:-999});shockwave(x,y+.6,z,6.5*s,.38)}
  if(low){const m=34;for(let i=0;i<m;i++){const a=i/m*6.28+rnd()*.15,u=(13+rnd()*4)*s;puff(x+cos(a)*.6,ground(x+cos(a)*.6,z+sin(a)*.6)+.18,z+sin(a)*.6,{vx:cos(a)*u,vz:sin(a)*u,vy:.25,s:.28,g:1.7*s,l:.9+rnd()*.6,a:.5,r:sand[0]*1.3,gn:sand[1]*1.3,b:sand[2]*1.3,dr:3.6})}
   scorch(x,z,(kind==='pipebomb'?2:2.9)*s)}
  fireball(x,y,z,s*B.fb,kind==='pipebomb'?10:24,6.5*s,kind==='pipebomb'?.9:1.12);
  burst(14,x,y,z,3.5*s,{s:.6*s,g:1.5,l:2.4,a:.55,r:.1,gn:.092,b:.085,up:1.1,dr:1.8});
  // sparks and hot grit
  burst(kind==='pipebomb'?44:26,x,y,z,13*s,{s:.025,g:0,l:.8,glow:7,r:1,gn:.55,b:.18,up:.9,gr:12,dr:.8,st:.03});
  if(low)burst(14,x,gy+.2,z,4*s,{s:.07,g:0,l:1.3,a:.95,r:sand[0],gn:sand[1],b:sand[2],up:2.2,gr:11,dr:.4,st:.02});
  // the column that rolls up after it
  if(B.fb>=1)for(let i=1;i<6;i++)later(i*.11,()=>fireball(x,y+i*.65*s,z,s*(.75+i*.05),5,1.6,1.05-i*.14));
  if(kind==='pipebomb')for(let i=1;i<4;i++)later(i*.12,()=>burst(5,x,y+i*.4,z,1.4,{s:.55,g:1.4,l:2.2,a:.45,r:.2,gn:.19,b:.18,up:1.2,dr:1.6}));
  for(let t=.6;t<B.sm;t+=.16)later(t,()=>puff(x+(rnd()-.5)*.8,y+.6,z+(rnd()-.5)*.8,{vy:2.2+rnd(),s:.55*s,g:.8,l:3.4,a:.6,r:.028,gn:.026,b:.025,heat:max(0,.8-t*.3),cool:2.5,dr:.45,gy:-999}))}
 // pieces thrown out, the biggest ones trailing smoke
 const up=mol?.4:1;shards(B.deb,B.n,x,y,z,0,0,mol?.8:2.6*s,{});
 if(!mol)for(let i=0;i<7;i++){const a=rnd()*6.28,u=4+rnd()*6,c=CHAR[i%3];piece(i%2?'sheet':'chunk',x,y+.3,z,cos(a)*u*s,(5+rnd()*6)*up*s,sin(a)*u*s,.1+rnd()*.14,i%2?.018:.09,.12+rnd()*.14,c,{tr:.7+rnd()*.7,hot:kind!=='pipebomb'})}
 if(kind==='barrel')piece('chunk',x,y+.4,z,(rnd()-.5)*3,11+rnd()*3,(rnd()-.5)*3,.55,.06,.55,'#c22f1e',{tr:1.1,hot:true});
 for(let i=0;i<B.fires;i++){const a=rnd()*6.28,u=rnd()*(kind==='fuel'?3.4:1.7)*s,fx=x+cos(a)*u,fz=z+sin(a)*u;G.fires.push({x:fx,y:ground(fx,fz),z:fz,k:.5+rnd()*.55,l:(kind==='car'?18:9)+rnd()*9,hot:kind==='fuel'})}
 hurtAll(x,y,z,R,B,s,at,mol);kickAll(x,z,s,mol)}
function hurtAll(x,y,z,R,B,s,at,mol){
 const hit=(px,pz,reach=R)=>{const dx=px-x,dz=pz-z,d=hypot(dx,dz)||.1;return d<reach?[1-d/reach,dx/d,dz/d]:null};
 for(const m of MON)if(m.b&&m.s!=='off'){const h=hit(m.x,m.z);if(h){const[f,nx,nz]=h;hurtM(m,B.mon*f,nx*13*f,nz*13*f,!mol,(mol?1:6)*f)}}
 for(const r of RA)if(r.b&&r.s!=='off'){const h=hit(r.x,r.z);if(h){const[f,nx,nz]=h;hurtRaider(r,B.mon*f,nx*13*f,nz*13*f,!mol,(mol?1:6)*f)}}
 for(const p of live()){const h=hit(p.x,p.z);if(h&&p.mode==='foot'){const[f,nx,nz]=h;hurt(p,B.ppl*f);if(!mol)knock(p,nx*8*f,4*f+1.5,nz*8*f,1.8)}p.sc=max(p.sc,.5*max(0,1-hypot(p.x-x,p.z-z)/25))}
 // cars go a moment later, so one car blowing up can set off the next
 for(const c of CARS){const h=hit(c.p.x,c.p.z,R+2.2);if(h)later(.07+rnd()*.1,()=>{const[f,nx,nz]=h;c.hurt?.(B.car*f*1.6,at);if(!mol)c.shove?.(at,nx*5200*f,3200*f,nz*5200*f)})}
 if(!mol){const l=TR.near(x,z,4);if(l){TR.shove(at,(TR.p.x-x)*800,2200,(TR.p.z-z)*800);TR.blast?.(x,y,z)}}
 near(z-R,z+R,w=>{if(w.brk&&!w.off&&hypot(w.x-x,w.z-z)<R*.62){const b=w.brk;later(.06+rnd()*.22,()=>smash(b,(w.x-x)*1.5,(w.z-z)*1.5,3))}});
 // wreckage already lying about, and loose things, get thrown again
 if(!mol){blastLoose(x,y,z,R);for(const k in POOL)for(const q of POOL[k].q)if(q.l>0){const h=hit(q.x,q.z);if(h){const[f,nx,nz]=h;q.rest=false;q.vx+=nx*9*f;q.vz+=nz*9*f;q.vy+=3+5*f*rnd();q.wx=(rnd()-.5)*16;q.wy=(rnd()-.5)*10}}
  for(const it of items)if(!it.by&&!it.gone){const h=hit(it.x,it.z);if(h&&FLY.length<24&&!FLY.some(f=>f.it===it)){const[f,nx,nz]=h;FLY.push({it,vx:nx*6*f,vz:nz*6*f,vy:2+4*f})}}}}
function kickAll(x,z,s,mol){let near1=1e9;for(const p of live()){const d=hypot(p.x-x,p.z-z);near1=min(near1,d);const f=min(1,max(0,1-d/(22*s)));if(!G.calm&&!mol)p.kick=max(p.kick||0,f*.9)}
 if(near1<1e9){if(!mol)G.shake=max(G.shake,min(1.35,13*s/(near1+5))*(G.calm?.2:1));if(!mol&&near1<9*s)S.ring?.()}}
