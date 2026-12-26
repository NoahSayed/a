// The road, terrain, forest, buildings and everything that can break. s = metres driven = -z.
import {V,G,sin,cos,hypot,min,max,abs,PI,floor,clamp,lerp,smooth,fbm,vn,rng,rnd,sqrt} from './core.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {M,terrainMat,leafMat,grassMat} from './look.js';
const R=rng(11);
export const END=1010,LOG_S=482,GATE_S=905,CHECK=[0,345,668];
export const roadX=s=>smooth(20,90,s)*(16*sin(s*.0125)+7*sin(s*.031));
export const roadY=s=>smooth(20,90,s)*(1.6*sin(s*.02)+.7*sin(s*.047))*(1-smooth(830,870,s))+15*smooth(718,790,s);
export const roadYaw=s=>Math.atan2(-(roadX(s+2)-roadX(s-2)),4);
const pad=(x,s,rx,rs,y)=>({x,s,rx,rs,y});
export const STN={x:roadX(150)+23,s:150},CAB={x:roadX(470)-62,s:478},CHK={x:roadX(GATE_S)+15,s:GATE_S};
const PADS=[pad(STN.x-3,150,17,14,roadY(150)),pad(CAB.x,CAB.s,9,8,roadY(474)+1.6),pad(CHK.x-3,CHK.s,14,11,roadY(GATE_S))];
export const TRAIL=[[roadX(474)-4,474],[roadX(474)-20,463],[roadX(474)-38,486],[roadX(474)-50,472],[CAB.x+6,CAB.s]];
export const trailD=(x,s)=>{let b=1e9;for(let i=1;i<TRAIL.length;i++){const[a,c]=TRAIL[i-1],[e,f]=TRAIL[i],u=e-a,v=f-c,t=clamp(((x-a)*u+(s-c)*v)/(u*u+v*v),0,1);b=min(b,hypot(x-a-u*t,s-c-v*t))}return b};
const X0=-116,Z0=70,NX=117,NZ=590,C=2,H=new Float32Array(NX*NZ);
function height(x,s){const f=smooth(325,365,s),w=smooth(650,700,s),d=abs(x-roadX(s)),amp=lerp(lerp(5,7.5,f),10,w),n=(fbm(x*.022+50,s*.022+3,4)-.34)*2*amp+(1-f)*.5*sin(x*.35+s*.12+3*vn(x*.05,s*.05)),k=smooth(5,27,d),ry=roadY(s);
 let y=ry+k*n+smooth(58,100,d)*28-.3*smooth(4.4,5.8,d)*(1-smooth(6,9,d));const t=1-smooth(1.5,6,trailD(x,s));if(t>0)y=lerp(y,ry+k*n*.3+smooth(20,60,d)*1.2,t);
 for(const p of PADS){const e=max(abs(x-p.x)-p.rx,abs(s-p.s)-p.rs),m=1-smooth(0,9,e);if(m>0)y=lerp(y,p.y,m)}return y}
for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++)H[j*NX+i]=height(X0+i*C,-(Z0-j*C));
export function ground(x,z){const u=clamp((x-X0)/C,0,NX-1.001),v=clamp((Z0-z)/C,0,NZ-1.001),i=u|0,j=v|0,f=u-i,g=v-j,o=j*NX+i,b=H[o+1],c=H[o+NX];return f+g<1?H[o]+(b-H[o])*f+(c-H[o])*g:H[o+NX+1]+(c-H[o+NX+1])*(1-f)+(b-H[o+NX+1])*(1-g)}
export function normal(x,z,o){const e=.7,a=ground(x+e,z)-ground(x-e,z),b=ground(x,z+e)-ground(x,z-e);return o.set(-a,2*e,-b).normalize()}
export const MUD=[[392,408],[556,570]],ICE=[738,782];
const S_=(n,mu,roll)=>({n,mu,roll}),SF={road:S_('road',.95,.012),sand:S_('sand',.62,.05),dirt:S_('dirt',.68,.03),mud:S_('mud',.33,.2),snow:S_('snow',.45,.045),ice:S_('ice',.17,.01),wood:S_('wood',.9,.02),duff:S_('dirt',.55,.07)};
export function surf(x,z){const s=-z,d=abs(x-roadX(s));if(inside(x,z))return SF.wood;if(d<4.4){if(s>ICE[0]&&s<ICE[1])return SF.ice;for(const m of MUD)if(s>m[0]&&s<m[1])return SF.mud;return s<345?SF.road:s<672?SF.dirt:SF.snow}return s<345?SF.sand:s<672?SF.duff:SF.snow}
// ---- colliders ----
const BK=new Map();let stamp=0;const cell=z=>floor(z/12);
function reg(c,z0,z1){for(let k=cell(z0);k<=cell(z1);k++){let a=BK.get(k);if(!a)BK.set(k,a=[]);a.push(c)}return c}
export const circ=(x,z,r,o={})=>reg({x,z,r,tall:true,...o},z-r,z+r);
export const rect=(x0,z0,x1,z1,o={})=>reg({x0:min(x0,x1),z0:min(z0,z1),x1:max(x0,x1),z1:max(z0,z1),x:(x0+x1)/2,z:(z0+z1)/2,box:true,tall:true,...o},min(z0,z1),max(z0,z1));
export function near(z0,z1,f){stamp++;for(let k=cell(min(z0,z1));k<=cell(max(z0,z1));k++){const a=BK.get(k);if(a)for(const c of a)if(!c.off&&c.st!==stamp){c.st=stamp;f(c)}}}
export function collide(o,r){let hit=null;near(o.z-r-1,o.z+r+1,w=>{if(w.box){const nx=clamp(o.x,w.x0,w.x1),nz=clamp(o.z,w.z0,w.z1),dx=o.x-nx,dz=o.z-nz,l=hypot(dx,dz);if(l>=r)return;hit=w;if(l<1e-4){const e=[o.x-w.x0,w.x1-o.x,o.z-w.z0,w.z1-o.z],m=e.indexOf(min(...e));if(m===0)o.x=w.x0-r;else if(m===1)o.x=w.x1+r;else if(m===2)o.z=w.z0-r;else o.z=w.z1+r}else{o.x=nx+dx/l*r;o.z=nz+dz/l*r}}else{const dx=o.x-w.x,dz=o.z-w.z,q=w.r+r;if(abs(dx)>q||abs(dz)>q)return;const l=hypot(dx,dz)||1e-4;if(l<q){hit=w;o.x=w.x+dx/l*q;o.z=w.z+dz/l*q}}});const rx=roadX(-o.z);o.x=clamp(o.x,rx-74,rx+74);return hit}
export function segHit(ax,az,bx,bz,w){const dx=bx-ax,dz=bz-az;if(!w.box){const l=dx*dx+dz*dz||1,t=clamp(((w.x-ax)*dx+(w.z-az)*dz)/l,0,1);return hypot(ax+dx*t-w.x,az+dz*t-w.z)<w.r?max(.001,t):0}let a=0,b=1;for(const[o,d,l,h]of[[ax,dx,w.x0,w.x1],[az,dz,w.z0,w.z1]]){if(abs(d)<1e-6){if(o<l||o>h)return 0}else{let u=(l-o)/d,v=(h-o)/d;if(u>v)[u,v]=[v,u];a=max(a,u);b=min(b,v);if(a>b)return 0}}return max(.001,a)}
export function los(ax,az,bx,bz){let ok=true;near(az,bz,w=>{if(ok&&w.tall&&segHit(ax,az,bx,bz,w))ok=false});return ok}
export const BLD=[];export const inside=(x,z)=>BLD.find(b=>x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1);
// walk around and into buildings
export function route(m,g){const a=inside(m.x,m.z),b=inside(g.x,g.z);let to=g;if(a!==b){const q=b||a,o=b?[q.out,q.in]:[q.in,q.out];to=hypot(m.x-o[0].x,m.z-o[0].z)<.75||(hypot(m.x-o[1].x,m.z-o[1].z)<1.3&&abs((o[0].z-m.z)*(o[1].x-m.x)-(o[0].x-m.x)*(o[1].z-m.z))<.7)?o[1]:o[0]}
 for(const w of BLD){if(w===a)continue;if(abs(m.z-w.z0)>40)continue;const r={x0:w.x0-.3,x1:w.x1+.3,z0:w.z0-.3,z1:w.z1+.3,box:true};if(!segHit(m.x,m.z,to.x,to.z,r))continue;if(to===w.in)continue;let q=null,bd=1e9;for(const[x,z]of[[w.x0-1.2,w.z0-1.2],[w.x0-1.2,w.z1+1.2],[w.x1+1.2,w.z0-1.2],[w.x1+1.2,w.z1+1.2]]){if(segHit(m.x,m.z,x,z,r)||hypot(x-m.x,z-m.z)<.7)continue;const d=hypot(x-m.x,z-m.z)+hypot(to.x-x,to.z-z)+(segHit(x,z,to.x,to.z,r)?14:0);if(d<bd){bd=d;q={x,z}}}if(q)to=q}return to}
// ---- building kit: merges boxes per material ----
const E=new V.Euler(),Q=new V.Quaternion(),MX=new V.Matrix4(),ONE=new V.Vector3(1,1,1);
export const projUV=g=>{g=g.index?g.toNonIndexed():g;const p=g.attributes.position,n=g.attributes.normal,u=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){const a=abs(n.getX(i)),b=abs(n.getY(i)),c=abs(n.getZ(i)),x=p.getX(i),y=p.getY(i),z=p.getZ(i);u.set(a>b&&a>c?[z,y]:b>c?[x,z]:[x,y],i*2)}g.setAttribute('uv',new V.BufferAttribute(u,2));for(const k in g.attributes)if(!['position','normal','uv'].includes(k))g.deleteAttribute(k);g.clearGroups();return g};
export class Kit{constructor(){this.m=new Map()}
 put(mat,g,x,y,z,rx=0,ry=0,rz=0){g=projUV(g);g.applyMatrix4(MX.compose(new V.Vector3(x,y,z),Q.setFromEuler(E.set(rx,ry,rz)),ONE));let a=this.m.get(mat);if(!a)this.m.set(mat,a=[]);a.push(g);return this}
 box(mat,x,y,z,w,h,d,rx,ry,rz){return this.put(mat,new V.BoxGeometry(w,h,d),x,y,z,rx,ry,rz)}
 seg(mat,x,y,z,w,h,d,rx,ry,rz){const n=v=>clamp(Math.ceil(v/.16),1,14);return this.put(mat,new V.BoxGeometry(w,h,d,n(w),n(h),n(d)),x,y,z,rx,ry,rz)}
 rb(mat,x,y,z,w,h,d,r=.03,rx,ry,rz){return this.put(mat,new RoundedBoxGeometry(w,h,d,2,min(r,w*.49,h*.49,d*.49)),x,y,z,rx,ry,rz)}
 cyl(mat,x,y,z,r0,r1,h,rx,ry,rz,n=14){return this.put(mat,new V.CylinderGeometry(r1,r0,h,n),x,y,z,rx,ry,rz)}
 sph(mat,x,y,z,r,sy=1){return this.put(mat,new V.SphereGeometry(r,16,12).scale(1,sy,1),x,y,z)}
 done(par,o={}){const out=[];for(const[mat,a]of this.m){const m=new V.Mesh(a.length>1?mergeGeometries(a):a[0],mat);m.castShadow=!mat.transparent&&o.cast!==false;m.receiveShadow=true;par.add(m);out.push(m)}this.m.clear();return out}}
export const root=new V.Group();
// ---- terrain ----
export function buildWorld(){
 for(let j0=0;j0<NZ-1;j0+=20){const n=min(20,NZ-1-j0),P=[],N=[],Tr=[],I=[];const v=new V.Vector3();for(let j=0;j<=n;j++)for(let i=0;i<NX;i++){const x=X0+i*C,z=Z0-(j0+j)*C;P.push(x,H[(j0+j)*NX+i],z);normal(x,z,v);N.push(v.x,v.y,v.z);Tr.push(1-smooth(.6,3,trailD(x,-z)))}for(let j=0;j<n;j++)for(let i=0;i<NX-1;i++){const a=j*NX+i;I.push(a,a+1,a+NX,a+1,a+NX+1,a+NX)}
  const g=new V.BufferGeometry();g.setAttribute('position',new V.Float32BufferAttribute(P,3));g.setAttribute('normal',new V.Float32BufferAttribute(N,3));g.setAttribute('trail',new V.Float32BufferAttribute(Tr,1));g.setIndex(I);const m=new V.Mesh(g,terrainMat);m.receiveShadow=true;root.add(m)}
 plants();station();forest();snow();wrecks()}
const clear=(x,s,r)=>abs(x-roadX(s))>r&&trailD(x,s)>2.6&&!PADS.some(p=>abs(x-p.x)<p.rx+2&&abs(s-p.s)<p.rs+2);
function inst(geo,mat,list,cast=true){const by=new Map();for(const o of list){const k=floor(o.s/70);(by.get(k)||by.set(k,[]).get(k)).push(o)}const D=new V.Object3D();for(const a of by.values()){const m=new V.InstancedMesh(geo,mat,a.length);a.forEach((o,i)=>{D.position.set(o.x,ground(o.x,-o.s)-(o.d||0),-o.s);D.rotation.set(o.rx||0,o.r||0,0);D.scale.setScalar(o.k);D.updateMatrix();m.setMatrixAt(i,D.matrix);o.inst=m;o.id=i});m.castShadow=cast;m.receiveShadow=true;m.computeBoundingSphere();root.add(m)}}
function cards(list){const g=mergeGeometries(list);const n=g.attributes.normal,p=g.attributes.position,v=new V.Vector3();for(let i=0;i<p.count;i++){v.set(p.getX(i),.6+p.getY(i)*.02,p.getZ(i)).normalize();n.setXYZ(i,v.x,v.y,v.z)}return g}
function plants(){
 const leaf=[];for(let L=0;L<15;L++){const y=2+L*.66,len=2.5*(1-L/15.5)+.25;for(let k=0;k<5;k++){const c=new V.PlaneGeometry(len,len*.62);c.rotateX(-PI/2);c.translate(len/2,0,0);c.rotateZ(-.32-.2*R());c.rotateY(k*1.257+L*.9+R()*.4);c.translate(0,y+R()*.2,0);leaf.push(c)}}
 const pine=cards(leaf),trunk=projUV(new V.CylinderGeometry(.03,.24,12,7,4).translate(0,5.8,0));
 const dead=(()=>{const k=new Kit();k.cyl(M.bark,0,2,0,.15,.07,4.2,0,0,.05,6);for(let i=0;i<7;i++){const a=R()*6.3,y=1.5+i*.4,l=1.5-i*.13;k.cyl(M.bark,cos(a)*l*.4,y+l*.3,sin(a)*l*.4,.05,.012,l,.9*sin(a),0,-.9*cos(a),5)}return mergeGeometries(k.m.get(M.bark))})();
 const rk=new V.IcosahedronGeometry(1,2),q=rk.attributes.position;for(let i=0;i<q.count;i++){const x=q.getX(i),y=q.getY(i),z=q.getZ(i),k=.72+.55*fbm(x*1.7+9,y*1.7+z*1.3+4,3);q.setXYZ(i,x*k,y*k*.72,z*k)}rk.computeVertexNormals();const rock=projUV(rk);
 const tuft=[];for(let i=0;i<4;i++)tuft.push(new V.PlaneGeometry(.9,.62).translate(0,.28,0).rotateY(i*.8));const grass=cards(tuft);
 const A=[],B=[],D=[],K=[],GR=[],GD=[],GS=[];
 for(let i=0;i<2300;i++){const s=318+R()*730,x=roadX(s)+(R()-.5)*142;if(!clear(x,s,7.2))continue;if(s>700&&R()<.62)continue;if(s<345&&R()<.6)continue;const o={x,s,k:.65+R()*.65,r:R()*6.3,d:.2};if([...A,...B].slice(-400).some(e=>hypot(e.x-x,e.s-s)<2.1))continue;(s+R()*50>690?B:A).push(o);circ(x,-s,.26*o.k+.06)}
 for(let i=0;i<150;i++){const s=R()*700-20,x=roadX(max(0,s))+(R()-.5)*100;if(clear(x,s,7)&&s!==0){const o={x,s,k:.6+R()*.6,r:R()*6};D.push(o);o.c=circ(x,-s,.16,{tall:false,brk:{kind:'tree',hp:1,o,truck:true}})}}
 for(let i=0;i<560;i++){const s=R()*1080-50,x=roadX(max(0,s))+(R()-.5)*150;if(!clear(x,s,6.4))continue;const k=.2+R()*R()*2.1;K.push({x,s,k,r:R()*6,d:k*.25,rx:R()});if(k>.7)circ(x,-s,k*.75,{tall:k>1.7})}
 for(let i=0;i<5200;i++){const s=R()*1040-30,x=roadX(max(0,s))+(R()-.5)*(R()<.6?44:120);if(!clear(x,s,4.9))continue;const o={x,s,k:.55+R()*.9,r:R()*6};if(s+R()*30<345){if(R()<.4)GD.push(o)}else if(s+R()*40<690)GR.push(o);else if(R()<.25)GS.push(o)}
 inst(trunk,M.bark,[...A,...B]);inst(pine,leafMat.green,A);inst(pine,leafMat.snow,B);inst(dead,M.bark,D);inst(rock,M.rock,K);inst(grass,grassMat.green,GR,false);inst(grass,grassMat.dry,GD,false);inst(grass,grassMat.dry,GS,false)}
// ---- breakables ----
export const BRK=[];
function brk(kind,x,z,o={}){const k=new Kit(),g=new V.Group(),r=o.r||0,y=o.y??ground(x,z);g.position.set(x,y,z);g.rotation.y=r;let cr=.4,hp=1,tall=false;
 if(kind==='crate'){const a=.72;k.box(M.wood,0,a/2,0,a-.06,a-.06,a-.06);for(const q of[-1,1])for(const w of[-1,1]){k.box(M.plank,q*a/2.1,a/2,w*a/2.1,.09,a,.09);k.box(M.plank,0,a/2+q*a/2.15,w*a/2.05,a,.09,.05);k.box(M.plank,w*a/2.05,a/2+q*a/2.15,0,.05,.09,a)}cr=.45}
 if(kind==='barrel'||kind==='boom'){const m=kind==='boom'?M.red:M.rust;k.cyl(m,0,.45,0,.29,.29,.88,0,0,0,18);for(const h of[.05,.33,.6,.88])k.put(M.steel,new V.TorusGeometry(.295,.015,6,20),0,h,0,PI/2);cr=.34;hp=kind==='boom'?1:2}
 if(kind==='fence'){for(const h of[.35,.75,1.1])k.box(M.plank,0,h,0,2.5,.13,.04,0,0,(R()-.5)*.06);k.box(M.bark,-1.2,.6,0,.12,1.3,.12);cr=.5}
 if(kind==='sign'){k.cyl(M.steel,0,1.1,0,.04,.04,2.2);k.box(o.mat||M.paint,0,2,.05,1.1,.75,.04);cr=.14}
 if(kind==='pane'){k.box(M.glass,0,1.65,0,.03,1.5,o.w||2.2);hp=1;cr=0}
 if(kind==='fuel'){k.rb(M.rust,0,.8,0,.62,1.6,.9,.05);k.box(M.dark,-.32,1.25,0,.02,.35,.5);cr=.55;hp=3;tall=true}
 const ms=k.done(g);root.add(g);const b={kind,x,z,y,g,hp,hp0:hp,truck:true,...o};b.c=kind==='pane'?rect(x-.06,z-(o.w||2.2)/2,x+.06,z+(o.w||2.2)/2,{tall:false,brk:b}):circ(x,z,cr,{tall,brk:b});b.ms=ms;BRK.push(b);return b}
export {brk as addBreakable};
export function restore(s0){for(const b of BRK){if(-b.z<s0-30)continue;b.hp=b.hp0;b.c.off=false;b.g.visible=true}}
// ---- places ----
const LAMPS=[];export {LAMPS};export const lamp=(x,y,z,c,i,d,o={})=>{const l={x,y,z,c:new V.Color(c),i,d,on:true,...o};LAMPS.push(l);return l};
export const FIRES=[];const fire=(x,z,k,y=ground(x,z),o={})=>FIRES.push({x,y,z,k,...o});
export const SPAWN=[],ITEMS=[],HOT=[],ANCH=[];
export const signTex=(t,bg,fg,w=256,h=128,px=70)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle=bg;x.fillRect(0,0,w,h);x.fillStyle=fg;x.font=`700 ${px}px "Arial Narrow",Arial,sans-serif`;x.textAlign='center';t.split('\n').forEach((l,i,a)=>x.fillText(l,w/2,h/2+px*.36+(i-(a.length-1)/2)*px));for(let i=0;i<700;i++){x.fillStyle=`rgba(20,14,8,${R()*.35})`;x.fillRect(R()*w,R()*h,R()*7,R()*3)}const q=new V.CanvasTexture(c);q.colorSpace=V.SRGBColorSpace;return q};
const board=(x,y,z,w,h,ry,tex,glow)=>{const m=new V.Mesh(new V.PlaneGeometry(w,h),glow?new V.MeshBasicMaterial({map:tex}):new V.MeshStandardMaterial({map:tex,roughness:.8}));m.position.set(x,y,z);m.rotation.y=ry;root.add(m);const b=new V.Mesh(new V.BoxGeometry(w+.1,h+.1,.12),M.steel);b.position.set(x-sin(ry)*.08,y,z-cos(ry)*.08);b.rotation.y=ry;b.castShadow=true;root.add(b);return m};
export let stationSign,tube;
function station(){const k=new Kit(),X=STN.x,Z=-150,Y=roadY(150),g=new V.Group();g.position.set(X,Y,Z);root.add(g);const wl=(a,b,c,d,o)=>rect(X+a,Z+b,X+c,Z+d,o);
 // shop 12 x 14, door faces the road
 const x0=-1,x1=11,z0=-7,z1=7,h=3.1;k.box(M.floor,5,.02,0,12,.06,14);k.box(M.conc,5,h+.08,0,12.6,.16,14.6);k.box(M.steel,5,h+.25,0,12.7,.22,14.7);
 k.box(M.wall,5,h/2,z0,12.2,h,.2);k.box(M.wall,5,h/2,z1,12.2,h,.2);k.box(M.wall,x1,h/2,0,.2,h,14);wl(x0,z0-.1,x1,z0+.1);wl(x0,z1-.1,x1,z1+.1);wl(x1-.1,z0,x1+.1,z1);
 k.box(M.wall,x0,.45,-2.6,.2,.9,7);k.box(M.wall,x0,2.75,0,.2,.7,14);k.box(M.wall,x0,h/2,-6.6,.2,h,.9);k.box(M.wall,x0,h/2,4.6,.2,h,4.8);wl(x0-.1,z0,x0+.1,.9,{tall:false});wl(x0-.1,2.3,x0+.1,z1);
 for(const z of[-5,-2.6,-.2])brk('pane',X+x0,Z+z,{y:Y,w:2.3});for(const z of[-3.8,-1.4,.95])k.box(M.steel,x0,1.65,z,.1,1.5,.08);
 k.box(M.steel,x0-.55,1.15,2.35,1,2.3,.06,0,.25);
 for(const x of[2.6,5.4]){for(const y of[.25,.85,1.45])k.box(M.steel,x,y,-2,.75,.04,5);k.box(M.steel,x,.9,-2,.04,1.8,5);wl(x-.4,-4.5,x+.4,.5,{tall:false});for(let i=0;i<46;i++)if(R()<.6)k.box(M.goods[i%5],x+(i%2?.2:-.2),.25+.6*(i%3)+.13,-4.3+i*.105,.16+R()*.1,.18+R()*.12,.12,0,R()*.6)}
 for(let i=0;i<16;i++)k.box(M.goods[i%5],R()*9,.1,-5+R()*11,.14,.12,.2,R()*3,R()*3);k.rb(M.wood,3,.5,5.2,3.6,1,.7,.03);k.box(M.steel,4,1.12,5.2,.4,.25,.35);wl(1.2,4.85,4.8,5.55,{tall:false});k.rb(M.steel,10.4,1,-1,.7,2,2.6);wl(10,-2.3,10.8,.3);
 // forecourt
 for(const[x,z]of[[-11,-5],[-11,5],[-4.6,-5],[-4.6,5]]){k.box(M.paint,x,2.1,z,.3,4.2,.3);circ(X+x,Z+z,.22)}k.rb(M.conc,-7.8,4.4,0,9.4,.45,13,.05);k.box(M.rust,-7.8,4.4,0,9.5,.22,13.1);for(const z of[-2.6,2.6]){k.rb(M.conc,-7.8,.09,z,1.2,.18,2.8,.05);brk('fuel',X-7.8,Z+z,{y:Y+.12})}
 k.box(M.steel,-14.2,2.8,7.5,.2,5.6,.2);circ(X-14.2,Z+7.5,.2);k.done(g);
 stationSign=board(X-14.2,Y+5.4,Z+7.62,3,1.4,0,signTex('LAST FUEL','#2b0f0b','#ff9b6b',256,120,50),true);
 tube=new V.Mesh(new V.BoxGeometry(.12,.05,1.3),new V.MeshBasicMaterial({color:'#cfe0d2'}));tube.position.set(X+4,Y+3.02,Z+1);root.add(tube);
 lamp(X+4,Y+2.7,Z+1,'#bcd6c4',14,13,{flick:.6,mesh:tube});lamp(X-9,Y+4,Z+3,'#ffb27a',26,17,{flick:.72,mesh:stationSign});
 BLD.push({x0:X+x0,x1:X+x1,z0:Z+z0,z1:Z+z1,y:Y+h,out:{x:X+x0-1.2,z:Z+1.6},in:{x:X+x0+1.2,z:Z+1.6}});
 ITEMS.push({k:'can',x:X+9.6,z:Z+4.6},{k:'can',x:X+4,z:Z+13},{k:'ammo',x:X+2.2,z:Z+5.2,h:1.08},{k:'scrap',x:X+9.4,z:Z-5.8});
 SPAWN.push({t:'runner',x:X+9.2,z:Z-3.8,yaw:.5,cue:0},{t:'crawler',x:X+1.8,z:Z+13.4,yaw:1.5},{t:'runner',x:X-3,z:Z-9.5,yaw:2.6});
 for(const[x,z]of[[7.5,5.9],[8.3,6],[-2.4,5.8],[-2.6,4.8],[2,8.4],[2.9,8.7]])brk('crate',X+x,Z+z,{y:x>x0&&z<7?Y+.05:undefined,r:R()});for(const[x,z]of[[-12.4,-3],[1,9.9],[-2.2,-6.2]])brk('boom',X+x,Z+z);for(const[x,z]of[[6.5,8.2],[-5.2,-8]])brk('barrel',X+x,Z+z);HOT.push({x:X+4,z:Z+13,r:5});for(let i=0;i<5;i++)brk('fence',X-2-i*2.6,Z-10.6,{r:0})}
export const log={};
function forest(){const k=new Kit(),X=CAB.x,Z=-CAB.s,Y=roadY(474)+1.6,g=new V.Group();g.position.set(X,Y,Z);root.add(g);const wl=(a,b,c,d,o)=>rect(X+a,Z+b,X+c,Z+d,o),w=4,e=3,h=2.6;
 const logs=(x,z,len,ry)=>{for(let i=0;i<10;i++)k.cyl(M.bark,x,.14+i*.26,z,.15,.15,len,0,ry,PI/2,8)};
 logs(0,-e,8.6,0);logs(0,e,8.6,0);logs(-w,0,6.6,PI/2);logs(w,-2,2.4,PI/2);logs(w,1.95,2.5,PI/2);k.box(M.plank,w,2.4,0,.24,.5,2);k.box(M.floorw,0,.02,0,8,.06,6);wl(-w,-e-.15,w,-e+.15);wl(-w,e-.15,w,e+.15);wl(-w-.15,-e,-w+.15,e);wl(w-.15,-e,w+.15,-.75);wl(w-.15,.75,w+.15,e);
 for(const q of[-1,1])k.box(M.plank,0,3.35,q*1.85,9.4,.1,4.3,q*.45);k.box(M.plank,-w,3,0,.12,1.6,4);k.box(M.plank,w,3,0,.12,1.6,4);
 k.rb(M.plank,-1.4,.75,1.9,1.8,.07,.9,.02);for(const a of[-2.2,-.6])for(const b of[1.55,2.25])k.box(M.plank,a,.37,b,.07,.75,.07);wl(-2.3,1.45,-.5,2.35,{tall:false});k.rb(M.canvas,-2.6,.35,-2,2.1,.3,1.2,.08);k.box(M.plank,-2.6,.15,-2,2.2,.25,1.3);wl(-3.7,-2.7,-1.5,-1.4,{tall:false});
 k.box(M.rock,-3.5,1.2,.6,.8,2.4,1.5);k.box(M.dark,-3.08,.55,.6,.05,.8,.9);wl(-4,-.2,-3,1.4);k.box(M.wood,2.9,1,-2.5,1.4,2,.7);wl(2.2,-2.9,3.6,-2.1);k.rb(M.wood,w+.75,1.05,1.05,1.05,2.05,.07,.02,0,.5);k.done(g);fire(X-2.85,Z+.6,.55,Y+.15,{home:1});
 BLD.push({x0:X-w,x1:X+w,z0:Z-e,z1:Z+e,y:Y+h,out:{x:X+w+1.2,z:Z},in:{x:X+w-1.2,z:Z}});ITEMS.push({k:'can',x:roadX(608)-7,z:-608},{k:'antidote',x:X-2.9,z:Z-1.6,h:.55},{k:'can',x:roadX(708)+6.4,z:-708},{k:'fuse',x:X-1.5,z:Z+1.8,h:.83},{k:'ammo',x:X-.8,z:Z+2,h:.83},{k:'can',x:X-3.2,z:Z-.9},{k:'scrap',x:X+2.6,z:Z+2.4});
 for(let i=0;i<9;i++){const u=(i+.5)/9*(TRAIL.length-1),a=u|0,f=u-a,x=lerp(TRAIL[a][0],TRAIL[a+1][0],f)+(i%2?1.7:-1.7),s=lerp(TRAIL[a][1],TRAIL[a+1][1],f),y=ground(x,-s);const kk=new Kit();kk.cyl(M.bark,0,.9,0,.05,.04,1.9);kk.box(M.steel,.18,1.75,0,.4,.03,.03);kk.box(M.steel,.34,1.42,0,.14,.03,.14);kk.box(M.steel,.34,1.66,0,.16,.03,.16);const q=new V.Group();q.position.set(x,y,-s);kk.done(q);const gl=new V.Mesh(new V.BoxGeometry(.09,.18,.09),new V.MeshBasicMaterial({color:'#ffb35c'}));gl.position.set(.34,1.54,0);q.add(gl);root.add(q);lamp(x+.34,y+1.55,-s,'#ff9a3c',9,11,{flick:.9,mesh:gl,trail:i})}
 SPAWN.push({t:'watcher',x:TRAIL[2][0]-6,z:-TRAIL[2][1]-12,yaw:0},{t:'runner',x:X+1.8,z:Z-1.6,yaw:-1.2},{t:'crawler',x:roadX(400)+7,z:-402,yaw:1.5},{t:'crawler',x:roadX(565)-7,z:-566,yaw:-1.5},{t:'runner',x:roadX(520)+12,z:-524,yaw:1},{t:'runner',x:roadX(520)+10,z:-527,yaw:1.4});
 // fallen tree across the road
 const lk=new Kit();lk.cyl(M.bark,0,0,0,.42,.3,10.5,0,0,PI/2,12);for(let i=0;i<9;i++){const a=R()*6,x=(R()-.4)*8;lk.cyl(M.bark,x,cos(a)*.6,sin(a)*.6,.07,.02,1.1,a,0,.3,5)}log.g=new V.Group();lk.done(log.g);root.add(log.g);Object.assign(log,{c:[-4.6,-3.1,-1.5,0,1.5,3.1,4.6].map(o=>({o,...{}}))});for(const q of log.c)q.c=circ(0,-LOG_S,.42,{tall:false,log:true});
 // keep the log collider findable while it moves
 for(const q of log.c)for(let z=-LOG_S-36;z<-LOG_S+48;z+=12){const k2=cell(z);let a=BK.get(k2);if(!a)BK.set(k2,a=[]);if(!a.includes(q.c))a.push(q.c)}
 for(const q of[-1,1])for(let i=0;i<4;i++){const x=roadX(LOG_S)+q*(6.6+i*1.7),s=LOG_S+(R()-.5)*1.4,m=new V.Mesh(new V.IcosahedronGeometry(1.25,1),M.rock);m.position.set(x,ground(x,-s)+.3,-s);m.rotation.set(R()*3,R()*3,0);m.castShadow=m.receiveShadow=true;root.add(m);circ(x,-s,1.15,{tall:false})}
 for(const s of[418,440,584]){const x=roadX(s)+5.8,m=new Kit();m.cyl(M.bark,0,.4,0,.4,.34,.9);m.cyl(M.yellow,0,.5,0,.4,.39,.16);const q=new V.Group();q.position.set(x,ground(x,-s),-s);m.done(q);root.add(q);circ(x,-s,.4,{tall:false});ANCH.push({x,z:-s,y:ground(x,-s)+.5})}
 for(const[s,x]of[[372,-6],[374,-6.6],[432,7],[540,-7],[541,-6.2],[600,6.5]])brk('crate',roadX(s)+x,-s,{r:R()});for(const s of[436,536])brk('boom',roadX(s)-6.4,-s);HOT.push({x:roadX(400),z:-400,r:9})}
export const gate={};export let genLamp=[];
function snow(){const k=new Kit(),X=CHK.x,Z=-CHK.s,Y=roadY(GATE_S),g=new V.Group();g.position.set(X,Y,Z);root.add(g);const wl=(a,b,c,d,o)=>rect(X+a,Z+b,X+c,Z+d,o),h=3;
 // guard house 7 x 7, door faces the road
 k.box(M.conc,2,.02,0,7,.06,7);k.box(M.conc,2,h+.1,0,7.6,.2,7.6);k.box(M.snow,2,h+.27,0,7.6,.18,7.6);k.box(M.conc,2,h/2,-3.5,7.2,h,.2);k.box(M.conc,2,h/2,3.5,7.2,h,.2);k.box(M.conc,5.5,h/2,0,.2,h,7);k.box(M.conc,-1.5,h/2,-2.1,.2,h,2.8);k.box(M.conc,-1.5,h/2,2.1,.2,h,2.8);k.box(M.conc,-1.5,2.65,0,.2,.7,1.6);wl(-1.5,-3.6,5.5,-3.4);wl(-1.5,3.4,5.5,3.6);wl(5.4,-3.5,5.6,3.5);wl(-1.6,-3.5,-1.4,-.7);wl(-1.6,.7,-1.4,3.5);
 k.rb(M.yellow,3.6,.7,0,1.1,1.1,2,.08);k.cyl(M.steel,3.6,1.5,.6,.09,.09,.6);k.cyl(M.steel,3,.75,-.5,.3,.3,.12,0,0,PI/2);k.rb(M.steel,1.5,1,-3.1,1.8,2,.5);wl(3,-1,4.2,1,{tall:false});wl(.6,-3.35,2.4,-2.85);k.done(g);gate.gen={x:X+2.6,z:Z};
 BLD.push({x0:X-1.5,x1:X+5.5,z0:Z-3.5,z1:Z+3.5,y:Y+h,out:{x:X-2.7,z:Z},in:{x:X-.3,z:Z}});
 const rx=roadX(GATE_S),f=new Kit();for(const q of[-1,1])for(let i=0;i<9;i++){const x=q*(5.2+i*3);if(q>0&&i>1&&i<5)continue;f.cyl(M.steel,x,1.5,0,.05,.05,3.2);f.box(M.mesh,x+q*1.5,1.5,0,3,2.8,.03);rect(rx+x,Z-6.1,rx+x+q*3,Z-5.9,{tall:false})}const fg=new V.Group();fg.position.set(rx,Y,Z-6);f.done(fg);root.add(fg);rect(X-4,Z-6.1,X+6,Z-5.9,{tall:false});const f2=new Kit();for(let i=0;i<4;i++)f2.box(M.mesh,X-4+i*2.6+1.3,Y+1.5,Z-6,2.6,2.8,.03);f2.done(root);
 const gk=new Kit();gk.box(M.steel,0,.3,0,9.4,.12,.12);gk.box(M.steel,0,2.4,0,9.4,.12,.12);for(let i=0;i<9;i++)gk.box(M.steel,-4.6+i*1.15,1.35,0,.08,2.2,.08);gk.box(M.yellow,0,1.3,.07,9.2,.3,.04);gate.g=new V.Group();gk.done(gate.g);gate.g.position.set(rx,Y,Z-6);root.add(gate.g);gate.c=rect(rx-4.9,Z-6.25,rx+4.9,Z-5.75,{tall:false});gate.x=rx;gate.y=Y;gate.z=Z-6;
 for(const q of[-1,1]){const t=new Kit();t.cyl(M.steel,0,3.5,0,.12,.09,7);t.box(M.steel,0,6.9,.3,1.4,.4,.3);const tg=new V.Group();tg.position.set(rx+q*6.6,Y,Z-7);t.done(tg);root.add(tg);const gl=new V.Mesh(new V.PlaneGeometry(1.3,.3),new V.MeshBasicMaterial({color:'#fff'}));gl.position.set(0,6.9,.47);tg.add(gl);genLamp.push(lamp(rx+q*6,Y+6,Z-4.5,'#dfeaff',90,30,{on:false,mesh:gl}))}
 lamp(X+.5,Y+2.6,Z,'#ff5a3c',8,9,{flick:.95});ITEMS.push({k:'can',x:X+4.7,z:Z+2.7},{k:'ammo',x:X+.4,z:Z+2.8},{k:'ammo',x:X+4.8,z:Z-2.7},{k:'scrap',x:X+.2,z:Z-2.6});
 for(const[s,q]of[[776,5.6],[800,-5.4],[752,-5.8],[728,5.6]]){const x=roadX(s)+q,m=new Kit();m.box(M.steel,0,.7,0,.22,1.5,.22);m.box(M.yellow,0,1.1,0,.26,.25,.26);const e=new V.Group();e.position.set(x,ground(x,-s),-s);m.done(e);root.add(e);circ(x,-s,.2,{tall:false});ANCH.push({x,z:-s,y:ground(x,-s)+1})}
 // bus wreck, on fire
 const bs=700,bx=roadX(bs)-9,by=ground(bx,-bs),b=new Kit();b.seg(M.busy,0,1.65,0,2.5,2.3,9);for(let i=0;i<6;i++)for(const q of[-1,1])b.box(M.dark,q*1.26,2.05,-3.4+i*1.35,.02,.75,1.05);b.box(M.dark,0,2,-4.51,2.1,1,.02);for(const q of[-1,1])for(const z of[-2.9,2.8])b.cyl(M.rubber,q*1.1,.45,z,.45,.45,.3,0,0,PI/2);b.box(M.snow,0,2.86,0,2.4,.14,8.8);const bg=new V.Group();bg.position.set(bx,by,-bs);bg.rotation.set(0,.5,.12);b.done(bg);root.add(bg);for(let i=-3;i<=3;i++)circ(bx+sin(.5)*i*1.4,-bs+cos(.5)*i*1.4,1.35);fire(bx+2.2,-bs-2,1.2,undefined,{home:1});fire(bx-1.5,-bs+4,.8,undefined,{home:1});
 SPAWN.push({t:'runner',x:bx+4,z:-bs-5,yaw:1},{t:'runner',x:bx+5,z:-bs+4,yaw:2},{t:'crawler',x:roadX(806)+6,z:-806,yaw:1},{t:'runner',x:X+4.5,z:Z+2,yaw:-1},{t:'runner',x:roadX(850)-10,z:-851,yaw:0});HOT.push({x:X+3.6,z:Z,r:5});
 for(const[s,q]of[[690,5.6],[812,6],[813,6.8],[880,-6],[881,-6.8],[896,6.4]])brk('crate',roadX(s)+q,-s,{r:R()});for(const s of[815,884])brk('boom',roadX(s)-5.6,-s);
 lamp(bx+2.2,by+1.2,-bs-2,'#ff7a2a',34,20,{flick:.85})}
function wrecks(){const car=(s,q,r,mat)=>{const x=roadX(s)+q,z=-s,g=new V.Group();g.position.set(x,ground(x,z),z);g.rotation.y=r;const sh=new V.Shape();[[-2.2,.35],[-2.2,.85],[-1.2,.98],[-.55,1.45],[.75,1.45],[1.35,1],[2.15,.92],[2.2,.35]].forEach((p,i)=>i?sh.lineTo(...p):sh.moveTo(...p));const e=new V.ExtrudeGeometry(sh,{depth:1.6,bevelSize:.08,bevelThickness:.08,bevelSegments:3});e.translate(0,-.05,-.8);const k=new Kit();k.put(mat,e,0,0,0);for(const t of[-.9,.9]){k.box(M.dark,.05,1.17,t,1.1,.36,.02);for(const w of[-1.35,1.4]){k.cyl(M.rubber,w,.3,t*.93,.33,.33,.2,PI/2);k.cyl(M.steel,w,.3,t*.98,.2,.2,.21,PI/2)}}k.box(M.dark,-.88,1.2,0,.02,.42,1.4,0,0,-.95);k.done(g);root.add(g);for(const i of[-1.3,0,1.3])circ(x+cos(r)*i,z-sin(r)*i,.95,{tall:false})};
 car(62,6,.4,M.rust);car(104,-6.2,1.9,M.paint);car(205,2.6,1.1,M.rust);car(262,-2.8,-.5,M.paint);car(268,5.6,.3,M.rust);car(350,-6,1.5,M.rust);car(625,2.7,1.9,M.paint);car(840,-3,1.2,M.rust);car(163,31,.5,M.rust);
 for(let i=0;i<21;i++){const s=15+i*48,x=roadX(s)-9.6,y=ground(x,-s),k=new Kit();k.cyl(M.bark,0,3.6,0,.14,.1,7.6);k.box(M.bark,0,6.7,0,1.8,.12,.12);const g=new V.Group();g.position.set(x,y,-s);k.done(g);root.add(g);circ(x,-s,.17)}
 const wire=[];for(let i=0;i<20;i++)for(const o of[-.75,.75]){const a=s=>[roadX(s)-9.6+o,ground(roadX(s)-9.6,-s)+6.75,-s],p=a(15+i*48),q=a(63+i*48);for(let j=0;j<8;j++)for(const t of[j/8,(j+1)/8])wire.push(lerp(p[0],q[0],t),lerp(p[1],q[1],t)-6*t*(1-t),lerp(p[2],q[2],t))}const wg=new V.BufferGeometry();wg.setAttribute('position',new V.Float32BufferAttribute(wire,3));root.add(new V.LineSegments(wg,new V.LineBasicMaterial({color:'#0b0b0d'})));
 const sg=(s,q,t)=>{brk('sign',roadX(s)+q,-s,{r:roadYaw(s),mat:new V.MeshStandardMaterial({map:signTex(t,'#24402f','#d7dccb',256,176,48),roughness:.7})})};sg(48,5.6,'FUEL\n100 M');sg(318,5.8,'FOREST\nROAD');sg(655,-5.8,'PASS\nCLOSED');sg(712,5.8,'ICE');sg(872,-5.8,'BORDER\nSTOP');
 for(const s of[80,82,84,228,230,300,302,304])brk('fence',roadX(s)+6.4,-s*1,{r:PI/2});for(const[s,q]of[[70,-5.8],[232,5.8],[240,-3.2],[296,-6]])brk('barrel',roadX(s)+q,-s);for(const[s,q]of[[238,-5.6],[290,6]])brk('boom',roadX(s)+q,-s);for(const[s,q]of[[88,6],[215,-5.6],[285,-6]])brk('crate',roadX(s)+q,-s,{r:R()});
 SPAWN.push({t:'runner',x:roadX(212)+9,z:-214,yaw:1},{t:'runner',x:roadX(272)-9,z:-275,yaw:-1})}
