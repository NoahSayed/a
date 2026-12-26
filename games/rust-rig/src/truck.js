// The truck: rigid body, tyres, damage, doors, winch, the fallen tree, and how it all looks.
// Model space: ground at y 0, nose towards -z. TR.p is the centre of mass, TR.g.position the model origin.
import {V,T,G,sin,cos,atan2,hypot,min,max,abs,PI,sqrt,exp,sign,clamp,lerp,ease,smooth,vn,rng,rnd} from './core.js';
import {ground,normal,surf,near,collide,Kit,ANCH,log,LOG_S,roadX,roadYaw} from './world.js';
import {M,U,scene,spot,beam,puff,burst,DUST} from './look.js';
const v3=(x=0,y=0,z=0)=>new V.Vector3(x,y,z),R=rng(77);
const COM=v3(0,.82,.5),IN=v3(9500,10500,2300),GRAV=9.81,RAD=.5,MOUNT=1,POWER=82000,BRAKE=21000,KEYS=['fl','fr','rl','rr'];
const FREE=MOUNT-RAD+T.mass*GRAV/4/T.spring; // free spring length, so the truck sits at y 0 when parked
export const PARTS=['engine','fl','fr','rl','rr','doorL','doorR','lampL','lampR','bonnet','glass'];
export const TR={g:new V.Group(),p:v3(),q:new V.Quaternion(),v:v3(),w:v3(),spd:0,yaw:0,gas:0,steer:0,hand:false,on:false,fuel:30,batt:100,lights:true,fire:0,mudded:0,
 parts:Object.fromEntries(PARTS.map(k=>[k,100])),door:[0,0],doorA:[0,0],search:{on:false,yaw:0,pitch:-.05},loose:[],geiger:0,x0:-1.3,x1:1.3,z0:-3.62,z1:5.45,
 acc:v3(),rpm:0,crank:0,heat:.1,slip:0,surf:'road',air:0,asleep:false,flame:{x:0,y:0,z:0,k:0}};
export const ev={crash(){},broke(){},hitBreakable(){},sound(){}};
const g=TR.g,P_=TR.parts;scene.add(g);
export const SEATS=[{x:-.5,y:1.2,z:.24,eye:[-.5,1.94,.1],out:[-1.95,-.1],stand:false,side:-1},{x:.5,y:1.2,z:.24,eye:[.5,1.94,.1],out:[1.95,-.1],stand:false,side:1},{x:-.62,y:2.4,z:2.0,eye:[-.62,3.13,1.93],out:[-1.95,2.3],stand:true,side:-1},{x:.62,y:2.4,z:2.0,eye:[.62,3.13,1.93],out:[1.95,2.3],stand:true,side:1}];
const DRUM=v3(0,.8,-3.6),WH=[[-1,-2.3],[1,-2.3],[-1,3.3],[1,3.3]].map(([x,z],i)=>({i,k:KEYS[i],x,z,L:FREE-.1,n:0,sp:0,a:0,slip:0,s:'road',steer:0}));
export const W={fuse:false,st:'stow',by:null,end:v3(),anchor:null,len:0,tension:0,reeling:0};
// ---- rigid body helpers ----
const qi=new V.Quaternion(),ex=v3(),ey=v3(),ez=v3(),org=v3(),t1=v3(),t2=v3(),t3=v3(),t4=v3(),nn=v3(),J=v3(),fw=v3(),sd=v3(),vc=v3(),ra=v3();
export const toWorld=(a,o)=>o.copy(a).sub(COM).applyQuaternion(TR.q).add(TR.p);
export const toLocal=(a,o)=>o.copy(a).sub(TR.p).applyQuaternion(qi.copy(TR.q).conjugate()).add(COM);
const wl=(x,y,z,o)=>toWorld(o.set(x,y,z),o);
const basis=()=>{ex.set(1,0,0).applyQuaternion(TR.q);ey.set(0,1,0).applyQuaternion(TR.q);ez.set(0,0,1).applyQuaternion(TR.q)};
const iinv=a=>{const x=a.dot(ex)/IN.x,y=a.dot(ey)/IN.y,z=a.dot(ez)/IN.z;return a.set(x*ex.x+y*ey.x+z*ez.x,x*ex.y+y*ey.y+z*ez.y,x*ex.z+y*ey.z+z*ez.z)};
const imp=(r,j)=>{TR.v.addScaledVector(j,1/T.mass);TR.w.add(iinv(t1.crossVectors(r,j)))};
const velAt=(r,o)=>o.crossVectors(TR.w,r).add(TR.v);
const effm=(r,n)=>{t1.crossVectors(r,n);iinv(t1);t1.cross(r);return 1/(1/T.mass+t1.dot(n))};
let time=0,sleep=0,steerA=0,drv=0,brk=0,miss=0,crankT=0,lastGas=0,tip=0,acts=0,mudIn=0,grace=0,quiet=false,squeal=0;
const wake=()=>{TR.asleep=false;sleep=0},snd=(n,k=1)=>{if(!quiet)ev.sound(n,k)};
export function shove(at,x,y,z){wake();basis();imp(ra.copy(at).sub(TR.p),J.set(x,y,z))}
// ---- damage ----
const lampX=[-.62,.62];
export function hurt(part,n,at){if(!(n>0)||P_[part]===undefined||P_[part]<=0||quiet)return;const was=P_[part];P_[part]=max(0,was-n);wake();
 if(part==='engine'&&was>=12&&P_.engine<12){TR.fire=max(TR.fire,.25);snd('ignite')}
 if(part==='glass'&&[70,40].some(k=>was>=k&&P_.glass<k))snd('crack');
 if(P_[part]>0)return;const i=KEYS.indexOf(part);
 if(i>=0)wheelOff(i);
 else if(part==='engine'){if(TR.on)snd('stall');TR.on=false;TR.fire=max(TR.fire,.4)}
 else if(part==='glass'){snd('glass');for(let k=0;k<26;k++){wl((rnd()-.5)*1.8,1.6+rnd()*.8,-1.1,t2);puff(t2.x,t2.y,t2.z,{vx:TR.v.x+(rnd()-.5)*3,vy:rnd()*2,vz:TR.v.z+(rnd()-.5)*3,s:.035,g:0,l:.8,a:.9,r:.35,gn:.42,b:.45,gr:9,dr:.3})}}
 else if(part[0]==='l'){const s=part==='lampL'?0:1;wl(lampX[s],1.08,-3.25,t2);burst(10,t2.x,t2.y,t2.z,2.5,{glow:4,r:1,gn:.7,b:.3,s:.03,g:0,l:.5,gr:6});snd('glass',.5)}
 else throwOff(part);
 ev.broke(part)}
export function fix(part,to=100){if(P_[part]===undefined)return;const i=KEYS.indexOf(part),was=P_[part];if(i>=0&&was<=0){let k=TR.loose.findIndex(l=>l.by!=null);if(k<0)k=TR.loose.findIndex(l=>l.i===i);if(k<0&&TR.loose.length)k=0;if(k>=0){TR.loose[k].g.visible=false;TR.loose.splice(k,1)}wheels[i].g.visible=true;TR.v.y+=.6}
 if(deb[part])deb[part].on=deb[part].g.visible=false;P_[part]=max(was,to);if(part==='engine')TR.fire=0;if(part==='bonnet'||part[0]==='d'){undent(part);if(part[0]==='d')TR.door[part==='doorL'?0:1]=0}wake();snd('fixed')}
const zone=(p,n)=>{ // where on the truck (model space) and how hard decides what breaks
 const s=p.x<0,k=n-2.2;if(k<=0)return;
 if(p.z<-2.7){hurt('engine',k*3.6*(P_.bonnet>0?1:1.4));hurt('bonnet',k*5.5);hurt('glass',k*3);if(p.x<.3)hurt('lampL',k*11);if(p.x>-.3)hurt('lampR',k*11)}
 for(const w of WH)if(abs(p.z-w.z)<.85&&(p.x<-.55&&w.x<0||p.x>.55&&w.x>0))hurt(w.k,k*(abs(p.x)>1.1?6:4));
 if(p.z>-1.45&&p.z<1.4&&abs(p.x)>.8){const d=s?0:1;hurt(s?'doorL':'doorR',k*(TR.doorA[d]>.3?22:9));hurt('glass',k*4)}};
const impact=(sp,at)=>{if(sp<2.2||quiet)return;toLocal(at,t4);zone(t4.clone(),sp);dent(at,clamp(sp*.021,.03,.34));ev.crash(sp,at);snd('crash',sp);burst(min(26,sp*2|0),at.x,at.y,at.z,3+sp*.3,{glow:4,r:1,gn:.55,b:.15,s:.03,g:0,l:.6,gr:7,ix:TR.v.x*.5,iz:TR.v.z*.5});burst(5,at.x,at.y,at.z,1.5,{s:.5,a:.25,l:1})};
// ---- wheels and panels that come off ----
const wheels=[],looseG=[],deb={};
function wheelOff(i){const w=WH[i];wl(w.x*1.25,.55,w.z,t2);const l={i,p:t2.clone(),g:looseG.find(q=>!q.visible)||looseG[0],by:null,vx:TR.v.x*1.08+ex.x*w.x*1.6,vy:2.2,vz:TR.v.z*1.08+ex.z*w.x*1.6,h:TR.yaw,a:0,lay:0};l.g.visible=true;TR.loose.push(l);wheels[i].g.visible=false;w.n=0;snd('wheelOff');burst(18,t2.x,t2.y,t2.z,4,{glow:5,r:1,gn:.6,b:.2,s:.035,g:0,l:.7,gr:7})}
const collO={x:0,z:0};
function stepLoose(d){for(const l of TR.loose){if(l.by==null){const sp=hypot(l.vx,l.vz),gy=ground(l.p.x,l.p.z),rest=lerp(RAD,.18,l.lay);l.vy-=GRAV*d;l.p.x+=l.vx*d;l.p.z+=l.vz*d;l.p.y+=l.vy*d;
   if(sp>.05){l.h=atan2(-l.vx,-l.vz);l.a-=sp/RAD*d}if(l.p.y<gy+rest){l.p.y=gy+rest;l.vy=l.vy<-1.5?-l.vy*.42:0;normal(l.p.x,l.p.z,nn);l.vx+=nn.x*7*d*(1-l.lay);l.vz+=nn.z*7*d*(1-l.lay);const k=ease(.32+l.lay*5,d);l.vx-=l.vx*k;l.vz-=l.vz*k}
   if(sp>.3){collO.x=l.p.x;collO.z=l.p.z;if(collide(collO,.45)){const nx=collO.x-l.p.x,nz=collO.z-l.p.z,q=hypot(nx,nz)||1,vn_=(l.vx*nx+l.vz*nz)/q;if(vn_<0){l.vx-=1.5*vn_*nx/q;l.vz-=1.5*vn_*nz/q}l.p.x=collO.x;l.p.z=collO.z}}
   if(sp<1.5)l.lay=min(1,l.lay+d*(l.lay+.25)*2.4)}
  l.g.position.copy(l.p);l.g.rotation.set(0,l.h,l.lay*PI/2*.97,'YXZ');l.g.children[0].rotation.x=l.a}}
function throwOff(part){const b=deb[part],src=b.src;src.updateWorldMatrix(true,false);src.matrixWorld.decompose(b.g.position,b.g.quaternion,b.g.scale);const s=part==='doorL'?-1:part==='doorR'?1:0;b.on=b.g.visible=true;b.v.copy(TR.v).multiplyScalar(s?.7:.55).addScaledVector(ex,s*3+(rnd()-.5)).addScaledVector(ey,s?2:5.5);b.w.set((rnd()-.5)*3+(s?0:5),(rnd()-.5)*5,(rnd()-.5)*3+s*2);snd('tear')}
const qa=new V.Quaternion(),qb=new V.Quaternion();
function stepDebris(d){for(const k in deb){const b=deb[k];if(!b.on||b.v.lengthSq()<1e-5&&b.still)continue;b.v.y-=GRAV*d;const o=b.g.position;o.addScaledVector(b.v,d);const a=b.w.length()*d;if(a>1e-5)b.g.quaternion.premultiply(qa.setFromAxisAngle(t1.copy(b.w).normalize(),a));
  t2.copy(b.c).applyQuaternion(b.g.quaternion).add(o);const gy=ground(t2.x,t2.z);if(t2.y<gy+.12){o.y+=gy+.12-t2.y;if(b.v.y<-2)snd('clank',.6);b.v.y=b.v.y<-1?-b.v.y*.28:0;const e=ease(5,d);b.v.x-=b.v.x*e;b.v.z-=b.v.z*e;b.w.multiplyScalar(1-ease(7,d));
   normal(t2.x,t2.z,nn);t3.copy(b.n).applyQuaternion(b.g.quaternion);if(t3.dot(nn)<0)t3.negate();qa.setFromUnitVectors(t3,nn);t4.copy(t2);qb.identity().slerp(qa,ease(6,d));b.g.quaternion.premultiply(qb);t2.copy(b.c).applyQuaternion(b.g.quaternion);o.copy(t4).sub(t2);b.still=hypot(b.v.x,b.v.z)<.05&&t3.dot(nn)>.995;if(b.still)b.v.set(0,0,0)}else b.still=false}}
// ---- dents: push the vertices of the panels in ----
const dentable=[];
const undent=k=>{for(const m of dentable)if(!k||m.k===k){m.a.position.array.set(m.p0);m.a.normal.array.set(m.n0);m.a.position.needsUpdate=m.a.normal.needsUpdate=true}};
const inv=new V.Matrix4();
export function dent(at,depth){if(quiet)return;toLocal(at,t4);const px=t4.x,py=clamp(t4.y,.5,2.5),pz=t4.z,RR=.34+depth*1.9;
 for(const m of dentable){if(m.k&&P_[m.k]<=0)continue;t2.set(px,py,pz);t3.set(px*(pz<-2.4||pz>4.9?.75:.1),1.15,clamp(pz,-1.7,4.2));if(m.grp){m.grp.updateMatrix();inv.copy(m.grp.matrix).invert();t2.applyMatrix4(inv);t3.applyMatrix4(inv)}t3.sub(t2).normalize();
  const p=m.a.position.array,n=m.a.normal.array,o=m.p0;let any=false;
  for(let f=0;f<p.length;f+=9){let hit=false;for(let j=f;j<f+9;j+=3){const l=hypot(o[j]-t2.x,(o[j+1]-t2.y)*.8,o[j+2]-t2.z);if(l>=RR)continue;const k=(1-l/RR)**1.5*depth*(.55+.9*vn(o[j]*6+o[j+1]*9+40,o[j+2]*6+o[j+1]*4+40));for(let c=0;c<3;c++)p[j+c]=clamp(p[j+c]+t3.getComponent(c)*k,o[j+c]-.3,o[j+c]+.3);hit=true}
   if(hit){any=true;const ax=p[f+3]-p[f],ay=p[f+4]-p[f+1],az=p[f+5]-p[f+2],bx=p[f+6]-p[f],by=p[f+7]-p[f+1],bz=p[f+8]-p[f+2];let x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx;const l=hypot(x,y,z);if(l>1e-9)for(let j=f;j<f+9;j+=3){n[j]=x/l;n[j+1]=y/l;n[j+2]=z/l}}}
  if(any)m.a.position.needsUpdate=m.a.normal.needsUpdate=true}}
// ---- collisions in the plane ----
const con={nx:0,nz:0,pen:0,x:0,z:0};let cy=1,sy=0,ox=0,oz=0;
const frame=()=>{fw.set(0,0,-1).applyQuaternion(TR.q);TR.yaw=atan2(-fw.x,-fw.z);cy=cos(TR.yaw);sy=sin(TR.yaw);t1.copy(COM).applyQuaternion(TR.q);ox=TR.p.x-t1.x;oz=TR.p.z-t1.z};
const flatL=(x,z,o)=>{const dx=x-ox,dz=z-oz;o.x=dx*cy-dz*sy;o.z=dx*sy+dz*cy;return o},fl={x:0,z:0};
const flatW=(lx,lz)=>{con.x=ox+lx*cy+lz*sy;con.z=oz-lx*sy+lz*cy};
// truck footprint against a circle; the normal points at the truck
function hitCirc(x,z,r){flatL(x,z,fl);const qx=clamp(fl.x,TR.x0,TR.x1),qz=clamp(fl.z,TR.z0,TR.z1);let dx=qx-fl.x,dz=qz-fl.z,l=hypot(dx,dz);if(l>=r)return false;let px=qx,pz=qz;
 if(l<1e-5){const e=[fl.x-TR.x0,TR.x1-fl.x,fl.z-TR.z0,TR.z1-fl.z],m=e.indexOf(min(...e));dx=m===0?1:m===1?-1:0;dz=m===2?1:m===3?-1:0;con.pen=r+e[m];px=m===0?TR.x0:m===1?TR.x1:fl.x;pz=m===2?TR.z0:m===3?TR.z1:fl.z}else{dx/=l;dz/=l;con.pen=r-l}
 con.nx=dx*cy+dz*sy;con.nz=-dx*sy+dz*cy;flatW(px,pz);return true}
const CX=new Float64Array(4),CZ=new Float64Array(4);
function hitBox(b){let best=1e9,bx=0,bz=0;const mx=(TR.x0+TR.x1)/2,mz=(TR.z0+TR.z1)/2,hx=(TR.x1-TR.x0)/2,hz=(TR.z1-TR.z0)/2,ccx=ox+mx*cy+mz*sy,ccz=oz-mx*sy+mz*cy,hw=(b.x1-b.x0)/2,hd=(b.z1-b.z0)/2,ux=(b.x0+b.x1)/2,uz=(b.z0+b.z1)/2;
 for(let a=0;a<4;a++){const nx=a===0?1:a===1?0:a===2?cy:sy,nz=a===0?0:a===1?1:a===2?-sy:cy,d=(ccx-ux)*nx+(ccz-uz)*nz,e=hw*abs(nx)+hd*abs(nz)+hx*abs(nx*cy-nz*sy)+hz*abs(nx*sy+nz*cy)-abs(d);if(e<=0)return false;if(e<best){best=e;const s=d<0?-1:1;bx=nx*s;bz=nz*s}}
 let n=0,sx=0,sz=0;for(let i=0;i<4;i++){flatW(i&1?TR.x1:TR.x0,i&2?TR.z1:TR.z0);CX[i]=con.x;CZ[i]=con.z;if(con.x>b.x0-.02&&con.x<b.x1+.02&&con.z>b.z0-.02&&con.z<b.z1+.02){n++;sx+=con.x;sz+=con.z}}
 for(let i=0;i<4;i++){const x=i&1?b.x1:b.x0,z=i&2?b.z1:b.z0;flatL(x,z,fl);if(fl.x>TR.x0-.02&&fl.x<TR.x1+.02&&fl.z>TR.z0-.02&&fl.z<TR.z1+.02){n++;sx+=x;sz+=z}}
 if(!n){let m=1e9;for(let i=0;i<4;i++){const q=CX[i]*bx+CZ[i]*bz;if(q<m){m=q;sx=CX[i];sz=CZ[i]}}n=1}
 con.nx=bx;con.nz=bz;con.pen=best;con.x=sx/n;con.z=sz/n;return true}
const wpt=v3();
function resolve(other){const rx=con.x-TR.p.x,rz=con.z-TR.p.z,{nx,nz}=con;let vx=TR.v.x+TR.w.y*rz,vz=TR.v.z-TR.w.y*rx,k=1/T.mass+(rz*nx-rx*nz)**2/IN.y,lx=0,lz=0;
 if(other){lx=con.x-log.x;lz=con.z-log.z;vx-=log.vx+log.w*lz;vz-=log.vz-log.w*lx;k+=1/LM+(lz*nx-lx*nz)**2/LI}
 const vn_=vx*nx+vz*nz;if(vn_<0){const j=-vn_*(other?1:1.12)/k,tx=-nz,tz=nx,vt=vx*tx+vz*tz,jt=-clamp(vt*.6/k,-.3*j,.3*j);J.set(nx*j+tx*jt,0,nz*j+tz*jt);if(other){log.vx-=J.x/LM;log.vz-=J.z/LM;log.w-=(lz*J.x-lx*J.z)/LI}
  imp(ra.set(rx,-.22,rz),J);if(-vn_>2.2)impact(-vn_,wpt.set(con.x,ground(con.x,con.z)+(rnd()*.3+.85),con.z).clone());else if(-vn_>.7)snd('bump',-vn_)}
 const s=max(0,con.pen-.008)*.5;TR.p.x+=nx*s;TR.p.z+=nz*s;return vn_}
const solid=[],LOSS={tree:.09,sign:.015,crate:.03,barrel:.045,boom:.05,fence:.025,fuel:.13,pane:.01};
const gather=c=>{if(!c.log)solid.push(c)};
function planar(){for(let i=0;i<solid.length;i++){const c=solid[i];if(c.off||c.tk>time)continue;if(!(c.box?hitBox(c):hitCirc(c.x,c.z,c.r)))continue;
  const sp=-(TR.v.x+TR.w.y*(con.z-TR.p.z))*con.nx-(TR.v.z-TR.w.y*(con.x-TR.p.x))*con.nz;
  if(c.brk&&sp>1.4&&!quiet){c.tk=time+.7;const L=LOSS[c.brk.kind]??.04,s0=hypot(TR.v.x,TR.v.z);wpt.set(con.x,ground(con.x,con.z)+.8,con.z);const w=wpt.clone(),front=toLocal(w,t4).z<-2.7;ev.hitBreakable(c.brk,TR.v.x,TR.v.z,s0);TR.v.x*=1-L;TR.v.z*=1-L;TR.w.y+=(rnd()-.5)*L*2;imp(ra.set(con.x-TR.p.x,-.3,con.z-TR.p.z),J.set(con.nx,.3,con.nz).multiplyScalar(T.mass*sp*L*.35));if(front&&L>.04){hurt('bonnet',sp*L*8);hurt(con.x*cy-con.z*sy<ox*cy-oz*sy?'lampL':'lampR',sp*L*14)}if(L>.08)dent(w,min(.1,sp*.008));snd('smash',sp);continue}
  resolve()}
 for(const q of log.c||[]){if(q.c.off||abs(q.c.z-oz)>10)continue;if(hitCirc(q.c.x,q.c.z,q.c.r)){resolve(log.free);if(!log.free)continue}}}
// ---- points of the hull that can touch the ground ----
const HULL=[[-1.1,.52,-3.45,.35],[1.1,.52,-3.45,.35],[-1.15,.62,5.35,.4],[1.15,.62,5.35,.4],[0,.5,.5,.4],[-1.1,.62,.5,.4],[1.1,.62,.5,.4],[-1.05,2.55,-1,.5],[1.05,2.55,-1,.5],[-1.05,2.55,1.2,.5],[1.05,2.55,1.2,.5],[-1.2,1.85,5.3,.5],[1.2,1.85,5.3,.5],[-.8,1.45,-3,.5],[.8,1.45,-3,.5],...WH.map(w=>[w.x*.95,.2,w.z,1.05,w.k])];
let scrape=0;
function hull(h){let deep=0;for(const c of HULL){if(c[4]&&P_[c[4]]>0)continue;ra.set(c[0],c[1],c[2]).sub(COM).applyQuaternion(TR.q);const x=TR.p.x+ra.x,z=TR.p.z+ra.z,pen=ground(x,z)-TR.p.y-ra.y;if(pen<=0)continue;normal(x,z,nn);velAt(ra,vc);const u=vc.dot(nn);
  if(u<.02){const j=(.02-u)*effm(ra,nn)*.8;vc.addScaledVector(nn,-u);const vt=vc.length();J.copy(nn).multiplyScalar(j);if(vt>.01){vc.multiplyScalar(1/vt);J.addScaledVector(vc,-min(c[3]*j,vt*effm(ra,vc)*.6))}imp(ra,J);if(vt>1.5)scrape=max(scrape,vt);if(u<-3.6&&!quiet){t3.set(x,ground(x,z),z);impact(-u*.7,t3.clone())}}
  deep=max(deep,pen-.01)}
 TR.p.y+=min(.009,deep*.25)}
// ---- one physics step ----
function sub(h){const v=TR.v,w=TR.w;v.y-=GRAV*h;basis();if(W.st==='fixed')rope(h);
 const sp=-v.dot(ez),lim=min(T.steer,Math.atan(5.6*10.5/max(1,sp*sp))),want=clamp(TR.steer||0,-1,1)*lim;steerA+=clamp(want-steerA,-1.5*h,1.5*h);let pull=0;for(const q of WH){const m=P_[q.k];if(m<30)pull+=q.x*(m<=0?q.i<2?.07:.045:.018)}
 const roll=abs(ex.y),arm=clamp(1.1-max(0,roll-.16)*2.4,.15,1.1);let touch=0,sl=0;mudIn=0;
 for(const q of WH){q.n=0;if(P_[q.k]<=0)continue;const hp=P_[q.k];ra.set(q.x,MOUNT,q.z).sub(COM).applyQuaternion(TR.q);const mx=TR.p.x+ra.x,my=TR.p.y+ra.y,mz=TR.p.z+ra.z,sf=surf(mx,mz),mud=sf.n==='mud',un=(normal(mx,mz,nn),ey.dot(nn));q.s=sf.n;if(mud)mudIn++;
  if(un<.3){q.L=lerp(q.L,FREE,.1);continue}
  const rough=(sf.n==='road'||sf.n==='wood'?.012:sf.n==='ice'?.006:.038)*(vn(mx*1.1+200,mz*1.1+4000)-.5)*2,gy=ground(mx,mz)+rough-(mud?.2*TR.mudded:0),L=(my-gy)*nn.y/un-RAD;
  if(L>=FREE){q.L=lerp(q.L,FREE,.15);q.sp+=((drv?sign(drv)*T.top:q.sp)-q.sp)*2*h;continue}
  const comp=min(.5,FREE-L);q.L=max(L,.24);ra.addScaledVector(ey,-(L+RAD));velAt(ra,vc);const rate=vc.dot(nn);let N=T.spring*comp-T.damp*rate;if(comp>.25)N+=T.spring*5*(comp-.25)-4000*min(0,rate);N=clamp(N,0,T.mass*30);if(comp>.3&&rate<-2.6&&!quiet){hurt(q.k,-rate*1.5);snd('thud',-rate)}q.n=N;touch++;if(!N)continue;
  const a=(q.i<2?steerA+pull*min(1,sp/3):0)+(hp<45?sin(time*(6+abs(sp)*1.9)+q.i)*.0014*(45-hp)*min(1,abs(sp)/5):0);fw.copy(ez).multiplyScalar(-cos(a)).addScaledVector(ex,sin(a)).addScaledVector(nn,-nn.dot(fw)).normalize();fw.addScaledVector(nn,-nn.dot(fw)).normalize();sd.crossVectors(fw,nn);
  const vl=vc.dot(fw),vs=vc.dot(sd),me=T.mass/max(3,acts),cap=sf.mu*N*(hp<40?.8:1)*(mud?1-.5*TR.mudded:1);
  let bf=brk/max(1,acts)+(TR.hand&&q.i>1?11000:0),Fx=drv/max(1,acts);if(bf)Fx-=clamp((vl+Fx*h/me)*me/h,-bf,bf);let Fy=-vs*min((q.i<2?7:8.5)*N/(abs(vl)+.4),.9*me/h);
  const mag=hypot(Fx,Fy);let slip=0;if(mag>cap){const k=cap/mag*(sf.n==='ice'?.62:.92);slip=min(3,mag/max(1,cap)-1);Fx*=k;Fy*=k}
  const lock=bf&&slip>0&&abs(drv)<1,spin=!lock&&slip>0&&abs(drv/max(1,acts))>cap*.96;q.sp+=((lock?0:spin?vl+sign(drv)*(3+4*slip+7*TR.mudded*mud):vl)-q.sp)*min(1,(spin?5:26)*h);q.slip=lock?abs(vl):spin?abs(q.sp-vl):min(4,abs(vs));sl=max(sl,q.slip);
  const rr=N*(sf.roll+(mud?.38*TR.mudded:0)+(hp<40?.03:0));Fx-=clamp((vl+Fx*h/me)*me/h,-rr,rr);
  imp(ra,J.copy(nn).multiplyScalar(N*h));const c=-ra.dot(ey);imp(t2.copy(ra).addScaledVector(ey,c*(1-arm)),J.copy(sd).multiplyScalar(Fy*h));imp(t2.copy(ra).addScaledVector(ey,-c*1.4),J.copy(fw).multiplyScalar(Fx*h))}
 TR.slip=sl;TR.air=touch?0:TR.air+h;const ac=touch;hull(h);frame();planar();if(log.g)logSub(h);
 v.addScaledVector(v,-h*(.0009*v.length()));w.multiplyScalar(1-h*(touch>1?.55:.25));
 // help it back onto its wheels
 if(ey.y<.62&&v.lengthSq()<6)tip+=h;else if(ey.y>.86||v.lengthSq()>30)tip=max(0,tip-h*2);
 if(tip>1.1&&ey.y<.97){if(abs(ez.y)>.7)t2.set(-ey.z,0,ey.x).normalize();else t2.copy(ez).multiplyScalar(ex.y>.01?-1:1);const k=1.35-t2.dot(w);if(k>0)w.addScaledVector(t2,k*min(1,9*h));v.y=min(.9,v.y+(ey.y<.5&&TR.p.y-ground(TR.p.x,TR.p.z)<1.9?GRAV*.8:0)*h)}else if(ey.y<.93&&ac){t2.set(-ey.z,0,ey.x);w.addScaledVector(t2,2.2*h)}
 const sl2=v.length();if(sl2>40)v.multiplyScalar(40/sl2);if(v.y>7)v.y=7;const wl_=w.length();if(wl_>5)w.multiplyScalar(5/wl_);
 TR.p.addScaledVector(v,h);qa.set(w.x*h/2,w.y*h/2,w.z*h/2,0).multiply(TR.q);TR.q.set(TR.q.x+qa.x,TR.q.y+qa.y,TR.q.z+qa.z,TR.q.w+qa.w).normalize();
 const gy=ground(TR.p.x,TR.p.z)+.32;if(TR.p.y<gy){TR.p.y=gy;v.y=max(0,v.y)}
 const rx=roadX(-TR.p.z);if(abs(TR.p.x-rx)>68){TR.p.x=rx+sign(TR.p.x-rx)*68;v.x*=.5}if(TR.p.z>50){TR.p.z=50;v.z=min(0,v.z)}else if(TR.p.z<-1085){TR.p.z=-1085;v.z=max(0,v.z)}
 if(!(sl2<1e6&&TR.p.lengthSq()<1e9&&TR.q.lengthSq()>.5)){console.warn('truck: bad state, resetting');resetTruck(clamp(safe,0,1000),{keep:true})}}
let safe=0;
// ---- engine, fuel, battery, mud: once per frame ----
function systems(d){const gas=clamp(TR.gas||0,-1,1),press=abs(gas)>.08,e=P_.engine;safe=-TR.p.z||safe;
 if(!TR.on){if(press&&e>0&&TR.fuel>0){if(crankT<=0)snd('crank');const weak=TR.batt<2?3.2:0;crankT+=d;TR.crank=crankT/(.9+(1-e/100)*1.6+weak);TR.batt=max(0,TR.batt-1.3*d);if(TR.crank>=1){TR.on=true;TR.crank=crankT=0;snd('start');wl(1.12,3,1.45,t2);burst(6,t2.x,t2.y,t2.z,.6,{s:.4,a:.4,r:.03,gn:.03,b:.03,l:1.6})}}else{if(press&&lastGas===0)snd('click');TR.crank=crankT=0}}
 else{TR.fuel=max(0,TR.fuel-(abs(TR.spd)*T.fuelPerMetre+.035+.05*abs(gas))*d);TR.batt=min(100,TR.batt+1.6*d);if(TR.fuel<=0||e<=0){TR.on=false;snd('stall')}}
 if(TR.lights&&!TR.on&&TR.batt>5)TR.batt=max(5,TR.batt-(.32+(TR.search.on?.25:0))*d); // the last 5 % is kept for starting
 if(miss>0)miss-=d;else if(TR.on&&e<30&&rnd()<d*(1.1+(30-e)*.07)){miss=.12+rnd()*.35;snd('miss')}
 if(TR.fire>0){TR.fire=min(1,TR.fire+d*.07);if(e>0)hurt('engine',d*(.5+TR.fire*.9));if(TR.fire>.6){hurt('bonnet',d*1.5);hurt('glass',d*1.2)}}
 const s=TR.spd,rev=gas*s<0&&abs(s)>.7;drv=0;brk=0;acts=WH.reduce((a,w)=>a+(P_[w.k]>0),0);
 if(press&&rev)brk=BRAKE*abs(gas);else if(press&&TR.on&&miss<=0){const top=gas>0?T.top+.7:6.5;drv=gas*min(T.drive,POWER/max(1,abs(s)))*clamp((top-abs(s))/1.6,0,1)*(e<45?.72:1)}
 else if(!press){const winching=W.st==='fixed'&&W.reeling>0&&!W.anchor?.log;if(!winching)brk=abs(s)<.9?BRAKE:TR.on?900:1700}
 if(press&&sign(gas)!==lastGas&&lastGas&&TR.mudded>.05){TR.mudded=max(0,TR.mudded-.42);if(TR.mudded<.2)grace=4.5} // rocking back and forth works it loose, then there are a few seconds to drive out
 grace-=d;
 if(press)lastGas=sign(gas);else if(abs(s)<.05)lastGas=0;
 const m=mudIn/4;if(m>0){const slow=1-smooth(4,9,abs(s));if(drv)TR.mudded=min(1,TR.mudded+d*.5*m*slow*abs(gas)*(grace>0?.06:1));TR.mudded=max(0,TR.mudded-d*((W.tension>4000?.35:0)+(1-slow)*.5))}else TR.mudded=max(0,TR.mudded-d*.9);
 for(const w of WH)if(P_[w.k]>0&&P_[w.k]<22&&abs(s)>5)hurt(w.k,d*abs(s)*.28);
 const spin=max(...WH.map(w=>abs(w.sp)));TR.rpm+=((TR.on?.16+.84*clamp(.25*abs(gas)+.75*(spin%7.5+2)/9.5*min(1,spin/2),0,1)*(miss>0?.3:1):TR.crank?.08:0)-TR.rpm)*ease(7,d);
 TR.heat+=((TR.on?.42+.2*abs(gas):.1)+(1-e/100)*.28+TR.fire*.3-TR.heat)*ease(.3,d);
 for(let i=0;i<2;i++){const k=i?'doorR':'doorL';if(TR.doorA[i]>.45&&P_[k]>0&&abs(s)>2.5){wl((i?1:-1)*(1.1+TR.doorA[i]*1.1),1.2,-.4,t2);collO.x=t2.x;collO.z=t2.z;const x=t2.x,z=t2.z;near(z-1,z+1,c=>{if(!c.log&&!c.brk&&(c.box?x>c.x0-.3&&x<c.x1+.3&&z>c.z0-.3&&z<c.z1+.3:hypot(x-c.x,z-c.z)<c.r+.3))hurt(k,60)})}}}
const pv=v3();
export function stepTruck(d){d=min(d,.1);if(!(d>0))return;systems(d);const busy=drv||abs(TR.gas)>.08||W.st==='fixed'&&(W.reeling||W.tension>300)||TR.fire>.9||(log.free&&hypot(log.vx,log.vz)>.05);if(busy)wake();
 if(TR.asleep){TR.v.set(0,0,0);TR.w.set(0,0,0);TR.slip=0;time+=d;basis();frame();if(log.g)logSub(d)}
 else{solid.length=0;near(TR.p.z-9,TR.p.z+9,gather);const n=max(1,Math.ceil(d*120-.01)),h=d/n;pv.copy(TR.v);for(let i=0;i<n;i++){time+=h;sub(h)}basis();
  t2.copy(TR.v).sub(pv).multiplyScalar(1/d);TR.acc.lerp(t3.set(t2.dot(ex),t2.dot(ey),t2.dot(ez)),ease(18,d));
  if(!busy&&TR.v.lengthSq()<.004&&TR.w.lengthSq()<.003&&tip<=0&&(ey.y>.6)){sleep+=d;if(sleep>.45)TR.asleep=true}else sleep=0}
 TR.spd=-TR.v.dot(ez);TR.surf=WH[0].s;W.reeling=0;logDone=true;frame();place();stepLoose(d);stepDebris(d);
 if(scrape>0){if((squeal-=d)<0){squeal=.12;snd('scrape',scrape);const w=WH.find(q=>P_[q.k]<=0);if(w){wl(w.x,.22,w.z,t2);burst(4,t2.x,t2.y,t2.z,3,{glow:5,r:1,gn:.6,b:.2,s:.03,g:0,l:.5,gr:6})}}scrape=0}}
const place=()=>{g.quaternion.copy(TR.q);g.position.copy(COM).applyQuaternion(TR.q).negate().add(TR.p);g.updateMatrix();g.updateMatrixWorld(false);if(TR.g.children.length)U.cab.value.copy(g.matrixWorld).invert()};
export function resetTruck(s=0,o={}){if(!o.keep){for(const k of PARTS)P_[k]=100;TR.fire=0;TR.fuel=o.fuel??30;TR.batt=o.batt??100;TR.lights=true;undent();for(const l of TR.loose)l.g.visible=false;TR.loose.length=0;for(const w of wheels)w.g.visible=true;for(const k in deb)deb[k].on=deb[k].g.visible=false;winchStow();W.fuse=o.fuse??s>LOG_S;if(log.g)resetLog();TR.search.on=false;TR.search.yaw=0}
 TR.on=false;TR.mudded=TR.crank=TR.rpm=crankT=miss=tip=grace=steerA=lastGas=0;TR.gas=TR.steer=0;TR.hand=false;TR.door[0]=TR.door[1]=TR.doorA[0]=TR.doorA[1]=0;TR.v.set(0,0,0);TR.w.set(0,0,0);TR.acc.set(0,0,0);TR.heat=.1;
 const x=roadX(max(0,s)),y=roadYaw(s),z=-s,f=(k,q)=>ground(x-sin(y)*k,z-cos(y)*k),a=f(2.3),b=f(-3.3);TR.q.setFromEuler(new V.Euler(atan2(a-b,5.6),y,0,'YXZ'));TR.p.set(x,lerp(a,b,.41)+.02,z).add(t1.copy(COM).applyQuaternion(TR.q));quiet=true;wake();for(const q of WH){q.L=FREE-.1;q.sp=q.a=0}for(let i=0;i<50;i++)stepTruck(1/40);quiet=false;TR.asleep=true;TR.spd=0}
// ---- winch ----
const dw=v3(),hookOf=(a,o)=>{if(a.log){const c=cos(log.r),s=sin(log.r);return o.set(log.x+c*a.o,ground(log.x+c*a.o,log.z-s*a.o)+.45,log.z-s*a.o)}return o.set(a.x,a.y,a.z)};
export function winchTake(p){W.st='carried';W.by=p;W.anchor=null;W.tension=0;toWorld(DRUM,W.end);W.len=.5;snd('hook')}
export function winchFix(a){hookOf(a,W.end);const l=W.end.distanceTo(toWorld(DRUM,dw));if(l>T.rope)return false;W.st='fixed';W.anchor=a;W.by=null;W.len=min(T.rope,l+.25);W.tension=0;wake();snd('hook');return true}
export function winchStow(){W.st='stow';W.by=W.anchor=null;W.len=W.tension=W.reeling=0;toWorld(DRUM,W.end)}
export const canReel=()=>W.st==='fixed'&&W.fuse&&(TR.on||TR.batt>5);
export function reel(d,dir=1){if(!canReel())return false;if(!TR.on)TR.batt=max(5,TR.batt-1.4*d);W.reeling=dir;const l=toWorld(DRUM,dw).distanceTo(W.end);if(dir>0){if(l-W.len<T.winchForce/KR)W.len=max(1.1,W.len-T.winch*d)}else W.len=min(T.rope,W.len+T.winch*1.4*d);wake();return true}
// hook points within reach of somebody at x,z
export function anchorNear(x,z,r=1.7){let b=null,bd=r;for(const a of ANCH){const l=hypot(a.x-x,a.z-z);if(l<bd){bd=l;b=a}}if(log.g)for(const o of[-4.5,4.5]){const l=hypot(log.x+cos(log.r)*o-x,log.z-sin(log.r)*o-z);if(l<bd){bd=l;b=LOGA[o<0?0:1]}}return b}
const LOGA=[{log:true,o:-4.5},{log:true,o:4.5}],KR=120000;
function rope(h){hookOf(W.anchor,W.end);toWorld(DRUM,dw);const l=t3.copy(W.end).sub(dw).length();W.tension=0;if(l<=W.len)return;t3.multiplyScalar(1/l);ra.copy(dw).sub(TR.p);velAt(ra,vc);let rate=-vc.dot(t3);const lg=W.anchor.log,lx=W.end.x-log.x,lz=W.end.z-log.z;if(lg)rate+=(log.vx+log.w*lz)*t3.x+(log.vz-log.w*lx)*t3.z;
 let F=KR*(l-W.len)+9000*rate;const hard=W.len>=T.rope-.01;if(F>T.winchForce&&!hard){W.len=min(T.rope,max(W.len,l-T.winchForce/KR));F=T.winchForce}F=clamp(F,0,T.winchForce*(hard?2.5:1));W.tension=F;J.copy(t3).multiplyScalar(F*h);imp(ra,J);
 if(lg){if(F>3500)log.free=true;if(log.free){log.vx-=J.x/LM;log.vz-=J.z/LM;log.w-=(lz*J.x-lx*J.z)/LI}}}
// ---- the fallen tree: a rod in the plane. Wedged until somebody pulls it with the rope ----
const LM=1200,LI=LM*10.5*10.5/12,LMU=.72;let logDone=false,logWait=0;const rocks=[];
export function resetLog(){Object.assign(log,{x:roadX(LOG_S),z:-LOG_S,r:0,vx:0,vz:0,w:0,free:false});logPlace()}
function logPlace(){const c=cos(log.r),s=sin(log.r);for(const q of log.c){q.c.x=log.x+c*q.o;q.c.z=log.z-s*q.o}const a=ground(log.x+c*4,log.z-s*4),b=ground(log.x-c*4,log.z+s*4);log.y=max((a+b)/2,ground(log.x,log.z))+.36;log.g.position.set(log.x,log.y,log.z);log.g.rotation.set(0,log.r,atan2(a-b,8),'YXZ')}
function logSub(h){if(!log.free)return;const pull=W.st==='fixed'&&W.anchor?.log&&W.tension>0,m=hypot(log.vx,log.vz)+abs(log.w)*4;if(m<.01&&!pull)return;const c=cos(log.r),s=sin(log.r);
 for(const o of[-4,0,4]){const lx=c*o,lz=-s*o,vx=log.vx+log.w*lz,vz=log.vz-log.w*lx,sp=hypot(vx,vz);if(sp<1e-4)continue;const nx=vx/sp,nz=vz/sp,me=1/(1/LM+(lz*nx-lx*nz)**2/LI),j=min(LMU*LM*GRAV/3*h,sp*me*.5);log.vx-=nx*j/LM;log.vz-=nz*j/LM;log.w-=(lz*nx-lx*nz)*j/LI}
 if((logWait-=h)<0){logWait=.1;rocks.length=0;near(log.z-8,log.z+8,q=>{if(!q.log&&!q.box)rocks.push(q)})}
 for(const q of log.c)for(const k of rocks){if(k.off)continue;const dx=q.c.x-k.x,dz=q.c.z-k.z,l=hypot(dx,dz)||1,pen=k.r+.38-l;if(pen<=0)continue;const nx=dx/l,nz=dz/l,lx=q.c.x-log.x,lz=q.c.z-log.z,u=(log.vx+log.w*lz)*nx+(log.vz-log.w*lx)*nz;if(k.brk&&u<-1){k.off=true;ev.hitBreakable(k.brk,log.vx,log.vz,-u);k.off=k.brk.hp>0?false:k.off}if(u<0){const j=-u/(1/LM+(lz*nx-lx*nz)**2/LI);log.vx+=nx*j/LM;log.vz+=nz*j/LM;log.w+=(lz*nx-lx*nz)*j/LI}log.x+=nx*pen*.3;log.z+=nz*pen*.3}
 log.w=clamp(log.w,-2,2);const v=hypot(log.vx,log.vz);if(v>9){log.vx*=9/v;log.vz*=9/v}log.x+=log.vx*h;log.z=clamp(log.z+log.vz*h,-LOG_S-34,-LOG_S+42);log.r+=log.w*h;logPlace()}
export function stepLog(d){if(logDone){logDone=false;return}const n=Math.ceil(d*120);for(let i=0;i<n;i++)logSub(d/n)} // stepTruck already moves it
// ---- other things meeting the truck ----
const sv={x:0,z:0};
export function pushOut(o,r){flatL(o.x,o.z,fl);const x0=TR.x0-r,x1=TR.x1+r,z0=TR.z0-r,z1=TR.z1+r;if(fl.x<=x0||fl.x>=x1||fl.z<=z0||fl.z>=z1)return null;const a=fl.x-x0,b=x1-fl.x,c=fl.z-z0,e=z1-fl.z,m=min(a,b,c,e);let x=fl.x,z=fl.z;if(m===a)x=x0;else if(m===b)x=x1;else if(m===c)z=z0;else z=z1;o.x=ox+x*cy+z*sy;o.z=oz-x*sy+z*cy;sv.x=TR.v.x+TR.w.y*(o.z-TR.p.z);sv.z=TR.v.z-TR.w.y*(o.x-TR.p.x);return sv}
const BOX=[[-.95,.5,-3.6,.95,1.42,-1.3],[-1.3,.5,-3.1,1.3,1.1,-1.5],[-1.12,.6,-1.3,1.12,2.62,1.3],[-1.2,.6,1.3,1.2,1.02,5.4],[-1.05,1.1,1.5,1.05,1.47,2.6],[-1.27,1,1.4,-1.13,1.86,5.4],[1.13,1,1.4,1.27,1.86,5.4],[-1.2,1,5.28,1.2,1.75,5.42]];
export function pushPoint(p,r){let hit=false;toLocal(p,t4);if(t4.x<-1.4-r||t4.x>1.4+r||t4.z<-3.7-r||t4.z>5.5+r||t4.y<.4-r||t4.y>2.7+r)return false;for(const b of BOX){const e0=t4.x-b[0]+r,e1=b[3]+r-t4.x,e2=t4.y-b[1]+r,e3=b[4]+r-t4.y,e4=t4.z-b[2]+r,e5=b[5]+r-t4.z;if(e0<=0||e1<=0||e2<=0||e3<=0||e4<=0||e5<=0)continue;hit=true;const m=min(e0,e1,e2,e3,e4,e5),k=min(m,.09);if(m===e3)t4.y+=k;else if(m===e0)t4.x-=k;else if(m===e1)t4.x+=k;else if(m===e4)t4.z-=k;else if(m===e5)t4.z+=k;else t4.y-=k}if(hit)toWorld(t4,p);return hit}
const SPOTS=[['engine',0,1.1,-3.6],['fl',-1.35,.6,-2.3],['fr',1.35,.6,-2.3],['rl',-1.35,.6,3.3],['rr',1.35,.6,3.3],['doorL',-1.3,1.2,-.2],['doorR',1.3,1.2,-.2],['lampL',-.75,1.05,-3.6],['lampR',.75,1.05,-3.6],['bonnet',0,1.3,-3.5],['glass',-1.2,1.6,-1.3],['fuel',-1.35,.9,1.75],['winch',0,.8,-3.7]];
export function partNear(x,z){flatL(x,z,fl);const out=[],lx=fl.x,lz=fl.z;for(const[k,px,py,pz]of SPOTS){const front=pz<-3.4,d=front?hypot(max(0,abs(lx-px)-.7),lz-pz):hypot(lx-px,lz-pz);if(d>(front?1.5:1.45))continue;const add=(need,part=k,b=0)=>out.push({part,need,p:wl(px,py,pz,v3()),d:d+b}),h=P_[k];
  if(k==='engine'){if(TR.fire>0)add('fire',k,-5);else if(h<70)add('scrap',k,-1)}else if(k==='fuel'){if(TR.fuel<99)add('fuel')}else if(k==='winch'){if(!W.fuse)add('fuse','winch',.4);if(W.st!=='carried')add('winch',k,.3)}else if(KEYS.includes(k)){if(h<=0)add('wheel',k,-2);else if(h<70)add('tighten')}else if(h<=(k==='glass'?40:k==='bonnet'?0:10))add('scrap',k,.2)}
 return out.sort((a,b)=>a.d-b.d)}
// =====================================================================================
// ---- how it looks ----
const std=(c,o)=>new V.MeshStandardMaterial({color:c,roughness:.6,...o}),chrome=std('#8d9499',{metalness:.95,roughness:.16}),lens=[0,1].map(()=>new V.MeshBasicMaterial({color:'#000'})),tail=new V.MeshBasicMaterial({color:'#200'}),leather=std('#2b1d15',{roughness:.55}),dashM=std('#15161a',{roughness:.7}),seam=std('#0d0b0a',{roughness:.9});
const cv=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new V.CanvasTexture(c);t.colorSpace=V.SRGBColorSpace;t.anisotropy=8;return t};
const bodyG=new V.Group(),doorG=[],bonG=new V.Group(),glassG=new V.Group(),engG=new V.Group(),cabG=new V.Group(),axles=[],needles=[],warn=[];
const cracks=[0,1,2].map(q=>cv(512,256,(x,w,h)=>{x.clearRect(0,0,w,h);const line=(a,b,c,d,o)=>{x.strokeStyle=`rgba(205,220,225,${o})`;x.lineWidth=.6+R()*1.3;x.beginPath();x.moveTo(a,b);for(let i=1;i<5;i++)x.lineTo(lerp(a,c,i/5)+(R()-.5)*9,lerp(b,d,i/5)+(R()-.5)*9);x.lineTo(c,d);x.stroke()};
 if(q<2)for(const[cx,cy_,n]of q?[[150,120,22],[395,170,20],[300,40,12]]:[[395,175,15]]){for(let i=0;i<n;i++){const a=i/n*6.28+R()*.25,l=(q?70:40)+R()*(q?190:100);line(cx,cy_,cx+cos(a)*l,cy_+sin(a)*l,.75);for(let k=1;k<(q?5:3);k++){const b=a+6.28/n,r=l*k*.17;line(cx+cos(a)*r,cy_+sin(a)*r,cx+cos(b)*r,cy_+sin(b)*r,.5)}}x.fillStyle='rgba(220,232,236,.55)';x.beginPath();x.arc(cx,cy_,6,0,7);x.fill()}
 else{x.fillStyle='rgba(150,172,178,.42)';x.strokeStyle='rgba(225,236,240,.9)';for(let i=0;i<54;i++){const t=i/54*(w+h)*2,e=t<w?[t,0,0,1]:t<w+h?[w,t-w,-1,0]:t<w*2+h?[2*w+h-t,h,0,-1]:[0,2*(w+h)-t,1,0],l=12+R()*R()*85,s=9+R()*16;x.beginPath();x.moveTo(e[0]-e[3]*s,e[1]-e[2]*s);x.lineTo(e[0]+e[2]*l+(R()-.5)*20,e[1]+e[3]*l+(R()-.5)*20);x.lineTo(e[0]+e[3]*s,e[1]+e[2]*s);x.fill();x.stroke()}}}));
let pane,crack,headL,searchL,beams,sBeam,searchG,dashL,swheel,hookM,ropeM,charm,antenna,ropeP;export const spots=[];const LAMP_DECAY=1; // softer than real falloff, so things close to the truck are not burnt out

{ // chassis, cab and bed: everything here can dent
 const k=new Kit(),S=M.steel,A=M.rust,B=M.paint,D=M.dark;
 for(const q of[-1,1]){k.box(S,q*.45,.7,.9,.12,.2,8.4);k.rb(S,q*1.12,.62,.45,.24,.07,2.1,.02);k.box(S,q*1.12,.75,-.45,.03,.24,.05);k.box(S,q*1.12,.75,1.3,.03,.24,.05)}
 for(const z of[-3,-1.2,.6,2.2,4.2,5.1])k.box(S,0,.7,z,.95,.14,.12);
 // nose
 for(const q of[-1,1]){k.seg(B,q*.8,1.06,-2.2,.05,.62,1.75);k.seg(A,q*.825,.92,-1.65,.03,.3,.5,0,0,.03);for(let i=0;i<4;i++)k.box(D,q*.83,1.2,-2.75+i*.1,.015,.2,.035,.25);k.rb(B,q*.6,1.08,-3.1,.42,.46,.16,.05);k.put(S,new V.TorusGeometry(.165,.028,8,24),q*.62,1.08,-3.2);k.cyl(S,q*.62,1.08,-3.16,.16,.16,.1,PI/2);
  // wheel arches
  for(const[z,r,m]of[[-2.3,.67,A],[3.3,.66,M.steel]])for(let i=0;i<13;i++){const a=-1.38+i*.23;k.seg(m,q*1.06,.5+cos(a)*r,z+sin(a)*r,.46,.03,.17,a);k.box(S,q*1.29,.5+cos(a)*(r-.015),z+sin(a)*(r-.015),.025,.07,.17,a);if(i%3===1)k.sph(S,q*1.31,.5+cos(a)*(r-.015),z+sin(a)*(r-.015),.014)}}
 k.rb(S,0,1.37,-3.08,1.6,.07,.14,.03);k.rb(S,0,.8,-3.08,1.6,.07,.14,.03);for(let i=0;i<9;i++)k.rb(chrome,-.32+i*.08,1.08,-3.1,.025,.5,.05,.01);k.box(D,0,1.08,-3.02,.8,.5,.02);
 // bumper, winch frame, bull bar with spikes and a plate
 k.rb(A,0,.66,-3.42,2.4,.24,.2,.04);k.seg(S,-.86,.68,-3.53,.52,.3,.02,0,0,.03);k.seg(B,.87,.67,-3.53,.5,.27,.02,0,0,-.05);for(const q of[-1,1]){k.rb(S,q*.3,.82,-3.6,.05,.26,.24,.01);k.cyl(S,q*.72,1.05,-3.5,.045,.045,.78,.08);k.cyl(S,q*.36,1.08,-3.52,.032,.032,.68,.08);k.cyl(S,q*1.0,.98,-3.42,.04,.04,.6,.06,0,q*-.42);k.cyl(S,q*1.16,.82,-3.46,.0,.035,.32,-1.35,0,q*.35,8);k.cyl(M.red,q*1.12,.66,-3.53,.05,.05,.03,PI/2)}
 k.cyl(S,0,1.42,-3.48,.045,.045,1.5,0,0,PI/2);k.cyl(S,0,1.18,-3.51,.03,.03,1.46,0,0,PI/2);for(let i=0;i<5;i++)k.cyl(S,-.56+i*.28,1.5,-3.5,.022,.002,.16,-.5,0,0,8);
 // cab shell
 k.seg(B,0,1.08,-1.29,1.98,.72,.05);k.rb(B,0,1.47,-1.3,2.02,.08,.22,.03);
 for(const q of[-1,1]){k.rb(B,q*1.0,2.0,-1.1,.075,1.04,.09,.02,.37);k.rb(B,q*1.05,.86,-.2,.13,.14,2.0,.03);k.seg(B,q*1.06,1.2,.94,.06,.74,.66);k.rb(S,q*1.07,1.585,.94,.09,.05,.68,.015);k.rb(B,q*1.04,2.02,.6,.07,.9,.08,.02);k.rb(B,q*1.04,1.66,1.24,.09,1.66,.09,.02);k.box(S,q*1.05,1.86,.92,.025,.025,.6,.25);k.box(S,q*1.05,2.1,.92,.025,.025,.6,.25);
  k.rb(B,q*1.04,2.46,.1,.08,.08,2.35,.02);k.rb(S,q*1.36,1.98,-1.02,.2,.34,.05,.02,0,q*.25);k.rb(chrome,q*1.35,1.98,-.99,.16,.29,.02,.005,0,q*.25);k.cyl(S,q*1.18,2.08,-1.05,.014,.014,.36,0,0,PI/2);k.cyl(S,q*1.18,1.88,-1.05,.014,.014,.36,0,0,PI/2)}
 k.seg(B,0,2.53,.12,2.12,.06,2.4);k.rb(S,0,2.52,-1.07,2.1,.09,.08,.03);for(let i=0;i<5;i++)k.box(A,-.8+i*.4,2.57,.15,.05,.03,2.2);k.seg(A,0,1.24,1.29,2.1,.92,.05);k.rb(B,0,2.4,1.28,2.1,.18,.06,.02);k.rb(S,0,1.72,1.28,2.1,.06,.08,.02);for(const q of[-.55,0,.55])k.cyl(S,q,2.02,1.29,.014,.014,.62);
 k.seg(A,-.62,1.1,-1.33,.5,.3,.02,0,0,.1);
 // roof rack and low cargo, so people in the bed can see over it
 for(const q of[-1,1])k.cyl(S,q*.98,2.63,.2,.018,.018,2,PI/2);for(const z of[-.75,.2,1.15])k.cyl(S,0,2.63,z,.018,.018,1.96,0,0,PI/2);for(const q of[-1,1])for(const z of[-.75,1.15])k.cyl(S,q*.98,2.6,z,.015,.015,.08);
 k.cyl(M.canvas,-.25,2.665,.72,.09,.09,1.2,0,0,PI/2);for(const q of[-.6,.1])k.cyl(seam,q,2.665,.72,.094,.094,.04,0,0,PI/2);k.rb(M.red,.62,2.645,.55,.34,.13,.46,.04);k.rb(M.wood,-.3,2.65,.25,.7,.1,.4,.02,0,.12);
 // exhaust stacks
 for(const q of[-1,1]){k.cyl(S,q*1.13,1.95,1.45,.06,.06,2.1);k.cyl(A,q*1.13,1.75,1.45,.085,.085,1.1);for(let i=0;i<5;i++)k.put(S,new V.TorusGeometry(.088,.008,5,16),q*1.13,1.35+i*.2,1.45,PI/2);k.cyl(S,q*1.13,3.06,1.49,.06,.06,.2,.5);k.cyl(S,q*1.05,.8,1.45,.05,.05,.35,0,0,PI/2)}
 // fuel tank left, battery box right
 k.cyl(chrome,-1.0,.82,1.95,.24,.24,1,PI/2,0,0,20);for(const z of[1.6,2.3])k.cyl(S,-1,.82,z,.247,.247,.05,PI/2,0,0,20);k.cyl(M.red,-1.19,1.0,1.75,.05,.05,.08,0,0,.7);k.rb(S,1.02,.82,1.95,.4,.4,.7,.03);k.box(M.yellow,1.225,.86,1.95,.01,.12,.3);
 // bed
 k.box(S,0,.92,3.35,2.24,.1,3.95);for(let i=0;i<8;i++)k.rb(M.wood,-.97+i*.277,.995,3.35,.262,.05,3.9,.012);
 for(const q of[-1,1]){for(const y of[1.22,1.52])k.seg(y<1.4?A:B,q*1.18,y,3.36,.035,.25,3.9);k.seg(S,q*1.205,1.36,4.4,.02,.6,.9,0,0,.02);k.seg(M.yellow,q*1.205,1.33,2.75,.02,.42,.7,.06);k.rb(S,q*1.18,1.74,3.36,.07,.07,4,.02);for(let i=0;i<6;i++)k.rb(S,q*1.215,1.33,1.45+i*.76,.06,.86,.07,.01);for(let i=0;i<4;i++)k.cyl(S,q*1.28,1.76,2.2+i*.85,.02,.002,.22,0,0,-q*1.1,7)}
 k.seg(A,0,1.33,5.32,2.36,.72,.05);k.rb(S,0,1.72,5.33,2.4,.07,.08,.02);for(const q of[-.8,0,.8])k.rb(S,q,1.33,5.37,.07,.74,.05,.01);k.rb(S,0,.66,5.32,2.2,.16,.12,.03);for(const q of[-.45,.45])k.rb(S,q,.72,5.18,.1,.16,.3,.02);k.seg(B,.4,1.35,5.36,.6,.4,.02,0,0,.12);
 k.cyl(S,0,2.6,1.52,.028,.028,1.96,0,0,PI/2);for(const q of[-1,1]){k.cyl(S,q*.98,1.8,1.52,.028,.028,1.6);k.cyl(S,q*.98,2.25,1.72,.02,.02,.8,.55)}for(let i=0;i<7;i++)k.rb(M.wood,-.9+i*.3,1.45,2.06,.285,.045,1.06,.012);for(const z of[1.62,2.5])k.box(A,0,1.38,z,2.1,.08,.08);for(const q of[-.98,0,.98])for(const z of[1.62,2.5])k.box(S,q,1.18,z,.07,.34,.07);k.seg(A,0,1.2,2.56,2.08,.34,.02);for(const q of[-1,1])k.rb(tail,q*1.02,.68,5.39,.18,.09,.02,.005);
 for(const m of k.done(bodyG))dentable.push({m,k:null,grp:null})}
{ // loose cargo in the back half of the bed, engine, cab interior: never dented
 const k=new Kit(),S=M.steel;k.rb(M.wood,-.68,1.3,4.65,.72,.56,.8,.02,0,.08);for(const q of[-.27,.27])k.box(M.plank,-.68+q,1.3,4.65,.07,.6,.84,0,.08);k.cyl(M.rust,.72,1.42,4.75,.27,.27,.8,0,0,0,20);for(const y of[1.05,1.3,1.55,1.8])k.put(S,new V.TorusGeometry(.275,.014,6,20),.72,y,4.75,PI/2);k.rb(M.canvas,.1,1.16,4.8,.6,.3,.55,.13,0,.4);k.rb(M.red,.12,1.2,4.12,.17,.36,.3,.04,0,.25);k.rb(M.yellow,.4,1.2,4.08,.17,.36,.3,.04,0,-.1);for(const[x,m]of[[.12,S],[.4,S]])k.cyl(m,x,1.42,4.02,.025,.025,.07);k.put(M.rubber,new V.TorusGeometry(.3,.12,10,24),-.62,1.12,3.72,PI/2,0,0);k.done(cabG);
 k.rb(S,0,.95,-2.2,.55,.42,1.05,.05);for(const q of[-1,1]){k.rb(M.red,q*.27,1.2,-2.2,.16,.12,.95,.03,0,0,q*-.5);for(let i=0;i<4;i++)k.cyl(M.rust,q*.42,1.02,-2.55+i*.23,.035,.035,.3,0,0,q*.9)}k.cyl(chrome,0,1.27,-2.15,.17,.17,.1,0,0,0,20);k.cyl(S,0,1,-2.82,.2,.2,.03,PI/2);for(let i=0;i<5;i++)k.box(S,0,1,-2.86,.06,.42,.01,0,0,i*.63);k.box(M.rubber,.15,1.08,-2.76,.03,.3,.02,0,0,.4);k.rb(S,.55,1.12,-1.65,.3,.22,.24,.02);k.cyl(M.rubber,-.3,1.22,-2.5,.03,.03,.6,1.2,0,.3);k.done(engG,{cast:false});
 // interior
 k.box(S,0,.81,0,2.05,.06,2.5);k.box(M.rubber,0,.85,-.1,1.9,.02,2.2);k.rb(S,0,.95,-.2,.3,.24,1.9,.06);
 k.rb(dashM,0,1.32,-1.06,1.96,.34,.36,.06);k.rb(leather,0,1.5,-1.12,1.98,.07,.34,.03,-.06);k.rb(dashM,.12,1.5,-.93,1.12,.24,.12,.04,-.4);for(const q of[-1,1])k.rb(dashM,q*.72,1.17,-.86,.5,.06,.1,.02);
 for(const q of[-1,1]){const x=q*.5;k.rb(leather,x,1.04,.2,.56,.16,.58,.06);k.rb(leather,x,1.42,.52,.54,.66,.13,.055,.14);k.rb(M.canvas,x,1.43,.44,.4,.5,.05,.025,.14);k.rb(M.canvas,x,1.125,.18,.4,.03,.44,.012);for(const e of[-.2,.2])k.box(S,x+e,.9,.2,.04,.16,.5);k.box(M.rubber,x-q*.05,1.3,.42,.04,.62,.02,.14,0,q*.55);k.rb(leather,x,2.4,-.87,.5,.13,.025,.01,-.85)}
 k.cyl(S,.0,1.2,-.42,.014,.014,.42,.16);k.sph(M.dark,0,1.42,-.39,.035);k.cyl(S,.13,1.08,-.05,.016,.016,.34,.9);k.cyl(M.red,.13,1.2,.07,.022,.022,.1,.9);k.cyl(S,-.5,1.26,-.78,.025,.025,.5,1.0);
 for(const x of[-.62,-.5,-.36])k.rb(M.rubber,x,.98,-1.0,.08,.12,.02,.01,-.5);k.rb(dashM,.74,1.45,-.96,.3,.13,.1,.02,-.25);for(let i=0;i<3;i++)k.cyl(S,.65+i*.09,1.46,-.9,.014,.014,.03,1.3);k.rb(M.wood,-.88,1.55,-1.05,.13,.05,.2,.01,0,.3);k.cyl(M.red,.95,1.06,-.75,.06,.06,.34,0,0,0,16);k.cyl(S,.95,1.26,-.75,.02,.02,.08);
 k.rb(S,.34,2.36,-.9,.26,.08,.03,.02,.15,-.12);k.rb(chrome,.34,2.36,-.882,.23,.06,.012,.004,.15,-.12);k.cyl(S,.34,2.44,-.92,.008,.008,.1);k.box(M.rust,0,1.24,1.25,2,.8,.02);for(const q of[-1,1])k.cyl(S,q*.96,1.7,1.18,.025,.025,1.7);k.cyl(S,0,2.45,.1,.022,.022,1.9,0,0,PI/2);
 k.done(cabG,{cast:false});
 // gauges
 const names=[['FUEL','E','F'],['VOLT','-','+'],['KM/H','0','70'],['TEMP','C','H'],['RAD','','!']];names.forEach(([n,a,b],i)=>{const G1=new V.Group(),x=-.3+i*.205;G1.position.set(x,1.515,-.868);G1.rotation.x=-.4;const t=cv(256,256,c=>{c.fillStyle=i===4?'#0c1206':'#0d0c0a';c.beginPath();c.arc(128,128,124,0,7);c.fill();const col=i===4?'#a6d64a':'#e9c48a';for(let q=0;q<=20;q++){const u=2.25-q*.225-PI/2,s=q%5?100:88,red=(i===0&&q<4)||((i===3||i===4)&&q>14);c.strokeStyle=red?'#ff4a2a':col;c.lineWidth=q%5?4:8;c.beginPath();c.moveTo(128-cos(u+PI/2-PI/2)*0+Math.sin(-(2.25-q*.225))*s,128-Math.cos(2.25-q*.225)*s);c.lineTo(128+Math.sin(-(2.25-q*.225))*116,128-Math.cos(2.25-q*.225)*116);c.stroke()}c.fillStyle=col;c.font='700 34px Arial Narrow,Arial';c.textAlign='center';c.fillText(n,128,188);c.font='700 30px Arial';c.fillText(a,56,214);c.fillText(b,200,214);if(i===4){for(let q=0;q<3;q++){c.beginPath();c.moveTo(128,86);c.arc(128,86,24,q*2.094-.52,q*2.094+.52);c.fill()}c.fillStyle='#0c1206';c.beginPath();c.arc(128,86,7,0,7);c.fill()}});
  const f=new V.Mesh(new V.CircleGeometry(.088,28),new V.MeshBasicMaterial({map:t}));f.position.z=.062;const rim=new V.Mesh(new V.TorusGeometry(.091,.009,8,28),chrome);rim.position.z=.064;const nd=new V.Group(),m=new V.Mesh(new V.BoxGeometry(.006,.076,.003).translate(0,.028,0),new V.MeshBasicMaterial({color:'#ff6a2a'})),hub=new V.Mesh(new V.CylinderGeometry(.011,.011,.008,12).rotateX(PI/2),M.dark);nd.add(m,hub);nd.position.z=.07;G1.add(f,rim,nd);cabG.add(G1);needles.push({n:nd,k:0,v:0,f:f.material,m:m.material})});
 for(let i=0;i<3;i++){const m=new V.MeshBasicMaterial({color:'#200'}),b=new V.Mesh(new V.BoxGeometry(.035,.02,.01),m);b.position.set(-.1+i*.1,1.622,-.86);b.rotation.x=-.4;cabG.add(b);warn.push(m)}
 swheel=new V.Group();swheel.position.set(-.5,1.44,-.6);swheel.rotation.x=-1.0;const sg=new V.Group(),kk=new Kit();kk.put(M.rubber,new V.TorusGeometry(.2,.018,10,30),0,0,0);for(const a of[0,2.09,4.19])kk.box(S,sin(a)*.1,cos(a)*.1,0,.03,.2,.012,0,0,-a);kk.cyl(M.rust,0,0,.01,.05,.045,.04,PI/2);kk.done(sg);swheel.add(sg);cabG.add(swheel);
 // a little skull on a string, swinging from the mirror
 charm=new V.Group();charm.position.set(.34,2.31,-.88);const c2=new Kit();c2.cyl(seam,0,-.06,0,.002,.002,.12);c2.sph(M.goods[4],0,-.135,0,.022,1.1);c2.box(M.goods[4],0,-.158,-.004,.024,.018,.024);for(const q of[-1,1])c2.sph(M.dark,q*.008,-.136,.019,.0055);c2.done(charm);charm.a=0;charm.b=0;charm.va=0;charm.vb=0;cabG.add(charm)}
{ // doors, bonnet
 for(const q of[-1,1]){const d=new V.Group(),k=new Kit(),n=q<0?'doorL':'doorR';d.position.set(q*1.07,0,-1.08);k.seg(M.paint,0,1.2,.81,.055,.72,1.6);k.seg(q<0?M.rust:M.steel,q*.035,1.06,.95,.02,.36,.9,.05);k.rb(M.steel,0,1.575,.81,.09,.05,1.6,.015);k.rb(M.paint,0,2.02,1.59,.055,.88,.06,.015);k.rb(M.paint,0,2.43,.98,.055,.05,1.2,.015);k.rb(M.paint,0,2.02,.2,.05,.95,.05,.015,.37);
  for(const y of[1,1.4])k.cyl(M.steel,q*.03,y,0,.028,.028,.12);k.rb(chrome,q*.05,1.38,1.42,.03,.035,.16,.012);for(let i=0;i<5;i++)k.sph(M.steel,q*.047,1.2,.58+i*.18,.012);k.rb(M.canvas,-q*.04,1.22,.85,.03,.5,1.3,.012);k.rb(leather,-q*.07,1.38,.9,.06,.05,.42,.02);k.cyl(M.steel,0,1.95,1.05,.012,.012,1.15,PI/2-.55);
  const ms=k.done(d);g.add(d);doorG.push(d);for(const m of ms)dentable.push({m,k:n,grp:d});reg(n,d,v3(0,1.3,.8),v3(1,0,0))}
 const k=new Kit();k.seg(M.paint,0,0,-.88,1.62,.045,1.74);k.seg(M.rust,-.38,.03,-.7,.5,.015,.8,0,.05);for(const q of[-1,1])k.rb(M.steel,q*.8,-.03,-.88,.05,.09,1.74,.015);k.rb(M.steel,.34,.06,-.95,.42,.12,.5,.04);k.box(M.dark,.34,.065,-1.205,.34,.08,.01);for(let i=0;i<4;i++)k.box(M.dark,-.45,.045,-1.2-i*.09,.42,.012,.03);k.cyl(chrome,0,.09,-1.68,.012,.03,.14);
 bonG.position.set(0,1.42,-1.36);bonG.rotation.x=-.035;for(const m of k.done(bonG))dentable.push({m,k:'bonnet',grp:bonG});reg('bonnet',bonG,v3(0,0,-.88),v3(0,1,0));
 function reg(n,src,c,nr){const o=new V.Group();for(const m of src.children){const q=new V.Mesh(m.geometry,m.material);q.castShadow=q.receiveShadow=true;q.frustumCulled=false;o.add(q)}o.visible=false;scene.add(o);deb[n]={g:o,src,c,n:nr,v:v3(),w:v3(),on:false,still:false}}}
for(const m of dentable){m.a=m.m.geometry.attributes;m.p0=m.a.position.array.slice();m.n0=m.a.normal.array.slice();m.m.frustumCulled=false}
{ // wheels and axles
 const k=new Kit(),pr=new V.Group(),pts=[[.27,-.15],[.4,-.175],[.465,-.16],[.485,-.12],[.485,.12],[.465,.16],[.4,.175],[.27,.15]].map(a=>new V.Vector2(a[0],a[1]));k.put(M.rubber,new V.LatheGeometry(pts,30),0,0,0,0,0,PI/2);for(let i=0;i<20;i++)for(const q of[-1,1]){const a=(i+(q>0?.5:0))/20*PI*2;k.box(M.rubber,q*.088,cos(a)*.488,sin(a)*.488,.16,.03,.075,a,q*.35)}
 k.cyl(M.steel,.06,0,0,.285,.285,.06,0,0,PI/2,24);k.put(M.steel,new V.TorusGeometry(.275,.022,8,28),.15,0,0,0,PI/2);for(let i=0;i<6;i++){const a=i*PI/3;k.rb(M.steel,.105,cos(a)*.17,sin(a)*.17,.035,.2,.07,.012,a);k.cyl(chrome,.14,cos(a+.5)*.075,sin(a+.5)*.075,.012,.012,.03,0,0,PI/2,6)}k.cyl(M.rust,.13,0,0,.06,.045,.09,0,0,PI/2);k.cyl(M.dark,-.12,0,0,.24,.24,.04,0,0,PI/2);k.done(pr);
 const mk=()=>{const o=new V.Group(),s=pr.clone();o.add(s);return o};for(const w of WH){const o=mk();o.children[0].scale.x=w.x;g.add(o);wheels.push({g:o,s:o.children[0]})}for(const m of pr.children)if(m.material.side!==V.DoubleSide);
 for(let i=0;i<4;i++){const o=mk();o.visible=false;scene.add(o);looseG.push(o)}
 for(const z of[-2.3,3.3]){const o=new V.Group(),q=new Kit();q.cyl(M.steel,0,0,0,.055,.055,1.75,0,0,PI/2);q.sph(M.rust,0,0,0,.17);for(const s of[-1,1]){q.cyl(M.steel,s*.88,0,0,.12,.12,.05,0,0,PI/2);q.cyl(M.rust,s*.95,0,0,.05,.05,.1,0,0,PI/2);for(let i=0;i<5;i++)q.put(M.steel,new V.TorusGeometry(.075,.013,6,14),s*.6,.12+i*.055,0,PI/2)}q.done(o);o.position.z=z;g.add(o);axles.push(o)}}
{ // glass, lamps, search light, winch, antenna
 pane=new V.Mesh(new V.PlaneGeometry(1.92,.96),Object.assign(M.glass.clone(),{side:V.BackSide}));crack=new V.Mesh(new V.PlaneGeometry(1.92,.96),new V.MeshStandardMaterial({map:cracks[0],transparent:true,roughness:.7,metalness:0,side:V.DoubleSide,depthWrite:false}));for(const m of[pane,crack]){m.position.set(0,1.995,-1.1);m.rotation.x=.37;m.renderOrder=4;glassG.add(m)}crack.visible=false; // the pane only shows from outside: from the seats it would mirror the dash light

 lampX.forEach((x,i)=>{const m=new V.Mesh(new V.SphereGeometry(.15,18,10,0,PI*2,0,1.1).scale(1,.45,1).rotateX(-PI/2),lens[i]);m.position.set(x,1.08,-3.14);bodyG.add(m)});
 headL=spot('#ffe0ae',95,.62,.75);headL.position.set(0,1.2,-3.75);headL.target.position.set(0,.05,-24);g.add(headL,headL.target);headL.decay=LAMP_DECAY;
 beams=lampX.map(x=>{const b=beam(15,3,.055);b.position.set(x,1.08,-3.3);b.rotation.x=-.05;g.add(b);return b});
 searchG=new V.Group();searchG.position.set(.55,2.6,-.82);searchG.rotation.order='YXZ';const k=new Kit();k.cyl(M.steel,0,.17,.02,.13,.09,.2,PI/2,0,0,20);k.put(M.steel,new V.TorusGeometry(.13,.014,8,24),0,.17,-.08);k.done(searchG);const lm=new V.Mesh(new V.CircleGeometry(.115,20).rotateY(PI),new V.MeshBasicMaterial({color:'#111'}));lm.position.set(0,.17,-.082);searchG.add(lm);searchG.lm=lm.material;const base=new Kit();base.cyl(M.steel,.55,2.63,-.82,.05,.04,.1);base.rb(M.steel,.55,2.59,-.82,.2,.04,.2,.01);base.done(g);
 searchL=spot('#e8f0ff',110,.3,.6);searchL.position.set(0,.17,-.3);searchL.target.position.set(0,.17,-12);sBeam=beam(22,3.2,.06,'#d5e2ff');sBeam.position.set(0,.17,-.1);searchL.decay=LAMP_DECAY;searchG.add(searchL,searchL.target,sBeam);g.add(searchG);spots.push(headL,searchL);
 dashL=new V.PointLight('#e8b070',0,2.6,1.6);dashL.position.set(.05,1.78,-.62);g.add(dashL);
 const w=new Kit(),wg=new V.Group();w.cyl(M.steel,0,0,0,.05,.05,.6,0,0,PI/2);w.cyl(M.canvas,0,0,0,.105,.105,.46,0,0,PI/2,18);for(let i=0;i<11;i++)w.put(M.plank,new V.TorusGeometry(.108,.011,5,18),-.2+i*.04,0,0,0,PI/2);for(const q of[-1,1])w.cyl(M.steel,q*.25,0,0,.13,.13,.02,0,0,PI/2,20);w.rb(M.red,.42,.02,0,.2,.2,.2,.03);w.done(wg);wg.position.copy(DRUM);g.add(wg);W.g=wg;
 hookM=new V.Group();const h=new Kit();h.put(M.red,new V.TorusGeometry(.055,.014,8,16,4.6),0,-.05,0);h.cyl(M.steel,0,.03,0,.02,.02,.07);h.done(hookM);scene.add(hookM);
 antenna=new V.Group();const an=new Kit();for(let i=0;i<5;i++)an.cyl(M.steel,0,.14+i*.28,0,.008-i*.001,.007-i*.001,.28);an.box(M.red,.09,1.3,0,.18,.11,.006);an.done(antenna);antenna.position.set(-1.0,2.5,1.15);antenna.a=antenna.va=0;g.add(antenna)}
const RS=22,RN=6;{const geo=new V.BufferGeometry(),I=[];ropeP=new Float32Array((RS+1)*RN*3);const N=new Float32Array(ropeP.length),uv=new Float32Array((RS+1)*RN*2);for(let i=0;i<=RS;i++)for(let j=0;j<RN;j++){const a=j/RN*PI*2;N.set([0,cos(a),sin(a)],(i*RN+j)*3);uv.set([j/RN,i*3],(i*RN+j)*2);if(i<RS){const b=i*RN+j,c=i*RN+(j+1)%RN;I.push(b,b+RN,c,c,b+RN,c+RN)}}geo.setAttribute('position',new V.BufferAttribute(ropeP,3));geo.setAttribute('normal',new V.BufferAttribute(N,3));geo.setAttribute('uv',new V.BufferAttribute(uv,2));geo.setIndex(I);ropeM=new V.Mesh(geo,new V.MeshStandardMaterial({color:'#8a7a5c',roughness:.8,side:V.DoubleSide}));ropeM.frustumCulled=false;ropeM.castShadow=true;ropeM.visible=false;scene.add(ropeM)}
g.add(bodyG,cabG,engG,glassG,bonG);
const rp=Array.from({length:RS+1},()=>v3());
function drawRope(n){const vis=W.st!=='stow';ropeM.visible=vis;toWorld(DRUM,dw);if(!vis){wl(-.42,.72,-3.72,hookM.position);hookM.quaternion.copy(TR.q);return}if(W.anchor)hookOf(W.anchor,W.end);const l=dw.distanceTo(W.end),slack=W.st==='carried'?.02*l:max(0,W.len-l);if(W.st==='carried')W.len=min(T.rope,l);const sag=min(1.6,.61*sqrt(slack*l)),hum=W.tension>8000?.012*sin(n*.21):0;
 for(let i=0;i<=RS;i++){const t=i/RS,o=rp[i].lerpVectors(dw,W.end,t);o.y-=sag*4*t*(1-t)+hum*sin(t*PI);if(i&&i<RS)o.y=max(o.y,ground(o.x,o.z)+.03)}
 for(let i=0;i<=RS;i++){t2.copy(rp[min(RS,i+1)]).sub(rp[max(0,i-1)]).normalize();t3.set(t2.z,0,-t2.x).normalize();t1.crossVectors(t2,t3);for(let j=0;j<RN;j++){const a=j/RN*PI*2,c=cos(a)*.016,s=sin(a)*.016,b=(i*RN+j)*3,o=rp[i];ropeP[b]=o.x+t3.x*c+t1.x*s;ropeP[b+1]=o.y+t3.y*c+t1.y*s;ropeP[b+2]=o.z+t3.z*c+t1.z*s}}
 ropeM.geometry.attributes.position.needsUpdate=true;hookM.position.copy(W.end);hookM.rotation.set(0,atan2(dw.x-W.end.x,dw.z-W.end.z),0)}
let smokeT=0,dustT=0,exT=0;
export function drawTruck(n,d){const s=TR.spd,ac=TR.acc,on=TR.lights&&(TR.on||TR.batt>5),volt=TR.crank?.45+.2*sin(n*.05):1;
 for(const w of WH){const o=wheels[w.i],hp=P_[w.k];w.a=(w.a-w.sp/RAD*d)%(PI*2);w.y=MOUNT-w.L;o.g.position.set(w.x,w.y,w.z);const wob=hp<45?(45-hp)/45*.13*sin(w.a*1.0)*min(1,abs(s)+.4):0;o.g.rotation.set(0,w.i<2?-steerA:0,wob+(hp<45?(45-hp)*.0016*w.x:0),'YXZ');o.s.rotation.x=w.a}
 axles.forEach((o,i)=>{const a=P_[KEYS[i*2]]>0?WH[i*2].y:.42,b=P_[KEYS[i*2+1]]>0?WH[i*2+1].y:.42;o.position.y=(a+b)/2;o.rotation.z=atan2(b-a,2)});
 swheel.children[0].rotation.z=-steerA*5.5;
 for(let i=0;i<2;i++){const k=i?'doorR':'doorL',side=i?1:-1,hp=P_[k];doorG[i].visible=hp>0;let a=TR.doorA[i];const tgt=clamp(TR.door[i],0,1),e=ease(tgt>a?7:9,d);let v_=doorG[i].v||0;v_+=((tgt-a)*70-v_*11+(tgt>.1?-ac.z*1.4+side*ac.x*.9:0))*d;a+=v_*d;if(a<0){a=0;if(v_<-1)snd('door');v_=0}if(a>1.08){a=1.08;v_*=-.2}doorG[i].v=v_;TR.doorA[i]=a;const loose_=hp<40&&a<.04?(40-hp)*.0012*(1+sin(n*.03+i)*min(1,abs(s)*.2)):0;doorG[i].rotation.y=side*(a*1.15+loose_)}
 {const hp=P_.bonnet;bonG.visible=hp>0;bonG.rotation.x=-.035+(hp<50?(50-hp)*.0022*(1+.7*sin(n*.045)*min(1,abs(s)/8)):0)}
 // windscreen
 const gl=P_.glass;pane.visible=gl>0;crack.visible=gl<70;const cm=cracks[gl<=0?2:gl<40?1:0];if(crack.material.map!==cm)crack.material.map=cm;
 // lights
 const L=P_.lampL>0?1:0,Rr=P_.lampR>0?1:0,flick=TR.batt<14&&!TR.on?.45+.25*sin(n*.013)*sin(n*.031):1,sick=(l,i)=>l&&P_[i?'lampR':'lampL']<35&&sin(n*.017+i*3)*sin(n*.0043)>.55?.2:l,a=sick(L,0)*on*volt*flick,b=sick(Rr,1)*on*volt*flick;
 headL.intensity=23*(a+b)*.5*(a&&b?1:1.15);headL.position.x=(b-a)*.4;lens[0].color.set('#ffe6b8').multiplyScalar(a*2.2+.02);lens[1].color.set('#ffe6b8').multiplyScalar(b*2.2+.02);beams[0].visible=a>.05;beams[1].visible=b>.05;beams[0].material.uniforms.o.value=.055*a;beams[1].material.uniforms.o.value=.055*b;
 tail.color.setRGB((brk>5000&&abs(s)>.3?2.2:.35)*on+.03,.012,.008);const se=TR.search.on&&(TR.on||TR.batt>5)?volt*flick:0;searchL.intensity=11*se;sBeam.visible=se>0;searchG.lm.color.setRGB(se*2.4+.02,se*2.5+.02,se*2.8+.02);searchG.rotation.set(TR.search.pitch,TR.search.yaw,0);
 dashL.intensity=on?.85*volt*flick:TR.on?.12:0;const glow=on?.8*volt*flick:.06;
 const val=[TR.fuel/100,(TR.on?.72:0)+TR.batt/100*(TR.on?.2:.62)*volt*(on&&!TR.on?.92:1),abs(s)*3.6/70,TR.heat,clamp(TR.geiger+(TR.geiger>.03?(rnd()-.5)*.12*TR.geiger+.02*rnd():0),0,1)];needles.forEach((q,i)=>{q.v+=((clamp(val[i],0,1.02)-q.k)*(i===4?160:60)-q.v*(i===4?14:9))*min(d,.03);q.k=clamp(q.k+q.v*min(d,.03),-.03,1.05);q.n.rotation.z=lerp(2.25,-2.25,q.k)+(TR.on?sin(n*.09+i)*.008:0);q.f.color.setScalar(glow);q.m.color.setRGB(1.6*glow+.05,.5*glow,.15*glow)});
 const bl=sin(n*.012)>0,live=on||TR.on;warn[0].color.setRGB(live&&P_.engine<45&&bl?2.5:.05,.02,.01);warn[1].color.setRGB(live&&!TR.on?1.8:.05,live&&!TR.on?.5:.02,.01);warn[2].color.setRGB(live&&TR.fuel<15&&bl?2.2:.05,live&&TR.fuel<15&&bl?1:.03,.01);
 // engine shake, swinging skull, antenna
 const q=TR.on?(.0018+.002*TR.rpm)*(miss>0?3:1):TR.crank?.004:0;engG.position.set(sin(n*.11)*q*2,sin(n*.137)*q*2,0);
 for(let i=0,h=min(d,.05)/2;i<2;i++){charm.va+=(-90*charm.a+ac.z*5.5+sin(n*.004)*.5-charm.va*1.1)*h;charm.a=clamp(charm.a+charm.va*h,-1.2,1.2);charm.vb+=(-90*charm.b-ac.x*5.5-charm.vb*1.1)*h;charm.b=clamp(charm.b+charm.vb*h,-1.2,1.2);antenna.va+=(-210*antenna.a-ac.z*7-s*.8-antenna.va*2.2+(rnd()-.5)*abs(s)*6)*h;antenna.a=clamp(antenna.a+antenna.va*h,-.7,.7)}charm.rotation.set(-charm.a,0,-charm.b);antenna.rotation.x=-antenna.a;
 W.g.rotation.x=W.len*8;drawRope(n);
 // smoke, exhaust, dust
 const e=P_.engine,vx=TR.v.x,vz=TR.v.z,F=TR.flame;wl(0,1.3,-2.3,t4);F.x=t4.x;F.y=t4.y-.05;F.z=t4.z;F.k=TR.fire>.02?.45+TR.fire*.75:0;
 if(e<45&&(TR.on||TR.fire>0||e<=0)&&(smokeT-=d)<0){smokeT=.045+.0016*e;const dk=e<25||TR.fire>0?.025:.12;wl((rnd()-.5)*1.1,1.4,-2.2-rnd()*.8,t2);puff(t2.x,t2.y,t2.z,{vx:vx*.35,vz:vz*.35,vy:1.5+rnd(),s:.35,g:1.2,l:1.8+rnd(),a:.22+(45-e)*.006,r:dk,gn:dk,b:dk*1.05})}
 if(TR.fire>.02&&rnd()<d*50*(.3+TR.fire)){wl((rnd()-.5)*1.2,1.35,-1.6-rnd()*1.4,t2);puff(t2.x,t2.y,t2.z,{vx:vx*.8,vz:vz*.8,vy:1.6+rnd()*1.4,s:.1+.16*TR.fire*rnd(),g:-.1,l:.4,glow:1.6,r:1,gn:.36,b:.05})}
 if(TR.on&&(exT-=d)<0){exT=lerp(.22,.07,abs(TR.gas));for(const x of[-1.13,1.13]){wl(x,3.14,1.55,t2);puff(t2.x,t2.y,t2.z,{vx:vx*.5,vz:vz*.5,vy:.9+TR.rpm,s:.16,g:.6,l:.9,a:.1+.14*abs(TR.gas)+(e<30?.2:0),r:.05,gn:.05,b:.052});if(miss>0&&rnd()<.3)puff(t2.x,t2.y,t2.z,{vx,vz,vy:2.5,s:.22,g:.2,l:.14,glow:5,r:1,gn:.5,b:.12})}}
 if((dustT-=d)<0){dustT=.05;for(const w of WH){if(!w.n)continue;const sl=w.slip,k=abs(s)*.045+sl*.16;if(rnd()>k*1.3)continue;const c=DUST[w.s]||DUST.road;wl(w.x,.08,w.z+.35,t2);if(w.s==='mud'&&sl>1.5){for(let i=0;i<3;i++)puff(t2.x,t2.y+.1,t2.z,{vx:vx+fw.x*0+ez.x*sign(w.sp)*(3+3*rnd())+(rnd()-.5)*1.5,vz:vz+ez.z*sign(w.sp)*(3+3*rnd())+(rnd()-.5)*1.5,vy:2+rnd()*3,s:.09+rnd()*.1,g:0,l:.8,a:.95,r:c[0],gn:c[1],b:c[2],gr:9,dr:.3})}else puff(t2.x,t2.y,t2.z,{vx:vx*.25+(rnd()-.5),vz:vz*.25+(rnd()-.5),vy:.5+rnd()*.5+sl*.1,s:.4,g:1.5,l:1.5,a:min(.34,.08+k*.3)*(w.s==='road'?.45:1),r:c[0],gn:c[1],b:c[2]})}}}
place();
