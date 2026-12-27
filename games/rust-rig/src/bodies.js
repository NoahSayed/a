// Real car bodies: one curved skin with cut wheel arches, shut lines, a crease along the side, lids and wheel tubs.
// Every kind is a short list of real measurements (metres, ground y 0, nose at -z). Boxes, windows, hinges and lamps come from the same list.
import {sin,cos,hypot,PI,lerp,min,max,abs,smooth} from './core.js';
import {ST,tint,seq,spl,PIC} from './coach.js';
const cur=pts=>{const S=spl(pts,8);return z=>{if(z<=S[0][0])return S[0][1];for(let i=1;i<S.length;i++)if(z<=S[i][0]){const a=S[i-1],b=S[i];return lerp(a[1],b[1],(z-a[0])/((b[0]-a[0])||1))}return S[S.length-1][1]}};
/* belt = height of the shoulder line, w = half width, cab = windows and roof, doors = [front edge, back edge] */
export const SPEC={
 sedan:{belt:[[-2.44,.74],[-2.36,.83],[-2.1,.89],[-1.4,.94],[-.95,.98],[.4,.99],[1.4,.98],[2.0,.96],[2.32,.9],[2.42,.8]],w:[[-2.44,.79],[-2.3,.88],[-1.9,.92],[-.6,.935],[1.2,.935],[2.1,.905],[2.42,.82]],sill:.31,wz:[-1.5,1.42],R:[.37,.39],Ra:.455,doors:[[-.84,.28],[.3,1.0]],
  cab:{zb:-.98,zf:-.4,zr:.86,ze:1.36,yr:1.47,wr:.66,posts:[.29]},lamp:[[.64,.71,.1],[.42,.71,.1]],face:.5,seats:[-.38,.5,-.05,.86],eng:-1.45,bump:.5,scoop:.02},
 muscle:{belt:[[-2.5,.7],[-2.42,.79],[-2.1,.86],[-1.4,.9],[-.7,.93],[.4,.94],[.95,1.0],[1.5,1.03],[2.0,1.0],[2.25,.93],[2.34,.84]],w:[[-2.5,.8],[-2.36,.89],[-1.8,.94],[-.6,.945],[.4,.93],[1.35,.975],[2.0,.95],[2.34,.86]],sill:.27,wz:[-1.55,1.35],R:[.37,.42],Ra:.47,doors:[[-.62,.62]],
  cab:{zb:-.72,zf:-.14,zr:.74,ze:1.5,yr:1.36,wr:.64,posts:[]},lamp:[[.66,.66,.09],[.46,.66,.09]],face:.42,seats:[-.38,.4,.12,.72],eng:-1.5,bump:.44,scoop:.1,black:1,stripes:1},
 estate:{belt:[[-2.4,.75],[-2.32,.84],[-2.05,.9],[-1.4,.95],[-.95,.99],[.4,1.0],[1.6,1.0],[2.3,.99],[2.42,.96]],w:[[-2.4,.79],[-2.26,.88],[-1.85,.92],[-.6,.93],[1.6,.93],[2.2,.915],[2.42,.87]],sill:.33,wz:[-1.48,1.4],R:[.37,.39],Ra:.455,doors:[[-.84,.24],[.26,.97]],
  cab:{zb:-.98,zf:-.42,zr:2.08,ze:2.36,yr:1.5,wr:.7,posts:[.25,1.0]},lamp:[[.6,.73,.115]],face:.5,seats:[-.38,.52,-.05,.82],eng:-1.45,bump:.52,wood:1,scoop:.015,rackz:[0,1.9]},
 hatch:{belt:[[-1.95,.74],[-1.87,.84],[-1.6,.91],[-1.1,.95],[-.7,.98],[.6,.99],[1.4,.98],[1.68,.93],[1.76,.85]],w:[[-1.95,.72],[-1.8,.8],[-1.4,.85],[-.4,.86],[.9,.86],[1.5,.83],[1.76,.77]],sill:.33,wz:[-1.2,1.15],R:[.36,.37],Ra:.43,doors:[[-.6,.56]],
  cab:{zb:-.72,zf:-.26,zr:1.22,ze:1.7,yr:1.5,wr:.64,posts:[.6]},lamp:[[.58,.74,.115]],face:.46,seats:[-.34,.52,.06,.8],eng:-1.12,bump:.48,scoop:.02},
 jeep:{belt:[[-2.12,1.08],[-2.07,1.13],[-1.9,1.16],[-1.2,1.18],[-.7,1.19],[.6,1.19],[1.9,1.19],[2.14,1.18]],w:[[-2.12,.84],[-2.02,.88],[-1.6,.9],[.5,.9],[2.0,.9],[2.14,.88]],sill:.56,wz:[-1.38,1.32],R:[.46,.48],Ra:.58,doors:[[-.68,.28],[.3,.74]],square:1,
  cab:{zb:-.8,zf:-.6,zr:1.94,ze:2.08,yr:1.86,wr:.79,posts:[.29,.76]},lamp:[[.62,.95,.115]],face:.62,seats:[-.4,.82,.0,.86],eng:-1.36,bump:.66,flare:1,scoop:.012,rackz:[-.3,1.8],spare:1}};
const got={};
/** measured surfaces of one kind */
export function form(t){if(got[t])return got[t];const S=SPEC[t],belt=cur(S.belt),wid=cur(S.w),z0=S.belt[0][0],z1=S.belt[S.belt.length-1][0],sill=S.sill,cr=S.crease??.66,sq=S.square?.35:1;
 const arch=z=>{let y=sill;S.wz.forEach((w,i)=>{const d=abs(z-w);if(d<S.Ra)y=max(y,S.R[i]+Math.sqrt(S.Ra*S.Ra-d*d))});return y};
 const X=(y,z)=>{const b=belt(z),q=min(1,max(0,(y-sill)/(b-sill)));let x=wid(z)-(q<cr?.085*sq*((cr-q)/cr)**1.8:.06*sq*((q-cr)/(1-cr))**1.5);S.wz.forEach((w,i)=>{const d=hypot(z-w,y-S.R[i])-S.Ra;if(d>-.03&&d<.2)x+=.028*Math.exp(-((d/.055)**2))});return x};
 const C=S.cab;C.yb=belt((C.zb+C.ze)/2)+.03;C.wb=X(belt(.2),.2)-.012;return got[t]={S,belt,wid,arch,X,z0,z1,sill}}
export const winOf=t=>{const C=form(t).S.cab;return{win:[C.yb,C.yr,C.wb,C.wr],winz:[C.zb,C.zf,C.yb+.01+form(t).S.scoop]}};
/** where feet rest, measured from the seat: low cars are sat in with the legs out in front */
export const feetOf=(t,s)=>{const S=SPEC[t];return S?[S.sill+.055-s.y+.075,s.z<.4?-.74:-.5]:null};
export const lampOf=t=>{const F=form(t);return F.S.lamp.slice(0,1).map(([x,y])=>[x,y,F.z0-.1])};
export const boxOf=t=>{const{S,z0,z1,sill,belt}=form(t),C=S.cab,w=max(...S.w.map(q=>q[1]))+.02;return[[-w,sill,z0-.08,w,belt(-1)+.03,z1+.08],[-C.wr-.06,.9,lerp(C.zb,C.zf,.5),C.wr+.06,C.yr+.08,lerp(C.zr,C.ze,.5)]]};
export const hingeOf=t=>{const{S,X,belt,sill}=form(t),[a,b]=S.doors[0];let x=9;for(const z of[a,(a+b)/2,b])x=min(x,X(sill,z),X(belt(z),z));return[a,b,sill+.05,max(belt(a),belt(b)),x-.03]};
export const dimOf=t=>{const{S,belt,z0,z1,wid,sill}=form(t),C=S.cab;return{f:z0-.06,r:z1+.04,x:wid(0)-.045,ry:C.yr+.09,rz:(C.zf+C.zr)/2-.1,py:sill+(belt(0)-sill)*.42,door:(S.doors[0][0]+S.doors[0][1])/2,eng:[belt(S.eng)+.07+S.scoop,S.eng],load:t==='hatch'?[0,C.yr+.1,.42]:[0,S.rackz?C.yr+.17:belt(1.9)+.07,S.rackz?1:1.85],rack:S.rackz}};
export const kitOf=t=>{const{S,belt,z0,wid,sill}=form(t);return[z0-.12,wid(z0+.3)+.06,wid(0)+.05,sill+.08,belt(0)-.02,S.doors[0][0]-.02,S.wz[1]-S.Ra-.03,sill+.14]};
export function bodies(H){const{cab,lamp,chair,grille,plate,spikes,under,handle}=H,out={};
 const make=t=>(k,g,Q)=>{const F=form(t),{S,belt,wid,arch,X,z0,z1,sill}=F,C=S.cab,A=tint(ST.paint,Q.a),B2=tint(ST.paint,Q.b),D=tint(ST.paint,Q.d),B=ST.black,yb=C.yb;
  under(k,z0+.2,z1-.1,[S.wz[0],S.R[0],.62],[S.wz[1],S.R[1],.62],sill+.05);
  const zs=(a,b,st=.11)=>{const L=seq(a,b,max(2,Math.round((b-a)/st)));S.wz.forEach(w=>{for(let i=0;i<=12;i++){const z=w-S.Ra*cos(i/12*PI);if(z>a+.008&&z<b-.008)L.push(z)}for(const e of[-1,1]){const z=w+e*(S.Ra+.008);if(z>a+.008&&z<b-.008)L.push(z)}});L.sort((p,q)=>p-q);return L.filter((z,i)=>!i||i===L.length-1||z-L[i-1]>.006&&L[L.length-1]-z>.004)};
  const VS=[0,.12,.28,.42,.54,.62,.67,.74,.86,1],ys=(q,z,lo)=>max(lo,lerp(sill,belt(z),q));
  // the sides, one panel between two shut lines at a time
  const cuts=[z0,...S.doors.flat(),z1],G=.006;k.mirror(()=>{for(let i=0;i<cuts.length-1;i++){let a=cuts[i],b=cuts[i+1];if(b-a<.05)continue;const door=S.doors.some(d=>d[0]===a&&d[1]===b);a+=i?G:0;b-=i<cuts.length-2?G:0;k.use(A);
    k.sheet(door?seq(a,b,9):zs(a,b),VS,(z,q)=>{const y=door?lerp(sill+.055,belt(z),q):ys(q,z,arch(z));return[X(y,z),y,z]},{t:.028,o:[1,0,0],in:ST.inner});
    if(door){k.use(A);k.sheet(seq(a,b,3),[0,1],(z,q)=>{const y=lerp(sill-.01,sill+.045,q);return[X(y,z)-.004,y,z]},{t:.028,o:[1,0,0],in:B});k.use(ST.chrome);handle(k,X(belt(b)-.14,b-.16)+.012,belt(b)-.14,b-.16)}}
   // dark behind the shut lines
   k.use(B);for(const z of S.doors.flat())k.bx(X((sill+belt(z))/2,z)-.075,(sill+belt(z))/2,z,.03,belt(z)-sill-.06,.09,.005);
   // rolled lip and tub over every wheel
   S.wz.forEach((w,i)=>{const R=S.Ra,c=S.R[i],p=a=>{const y=max(sill,c+sin(a)*R),z=w-cos(a)*R;return[X(y,z)+.004,y,z]};k.use(S.flare?B:A);k.tube(seq(-.12,PI+.12,20).map(p),S.flare?.034:.014,6);k.use(B);k.sheet(seq(0,PI,14),seq(0,1,2),(a,v)=>[lerp(X(c+sin(a)*R,w-cos(a)*R)-.03,.44,v),c+sin(a)*(R+.004),w-cos(a)*(R+.004)],{t:0,o:q=>[0,c-q[1],w-q[2]]})
    if(S.flare)k.sheet(seq(.05,PI-.05,14),seq(0,1,3),(a,v)=>{const[x,y,z]=p(a);return[x+.1*v,y+.012-.04*v*v,z-cos(a)*.0]},{t:.014,o:[0,1,0]})});
   // a bright strip along the shoulder
   k.use(S.black?B:ST.chrome);k.tube(seq(S.doors[0][0]-.1,C.ze+.06,10).map(z=>[X(belt(z),z)-.004,belt(z)+.006,z]),.011,5)});
  // lids: wing tops, the bonnet and the boot, with gaps you can see
  const crown=S.square?.03:.05,top=(u,z)=>{const e=z<0?smooth(z0,z0+.35,z):1-smooth(z1-.3,z1,z);return belt(z)+crown*(1-abs(u)**2.6)*(.35+.65*e)+(z<0?S.scoop*Math.exp(-((u/.34)**4))*smooth(z0+.25,z0+.75,z):0)},lid=(a,b,n,u0,u1,m)=>k.sheet(seq(u0,u1,m),seq(a,b,n),(u,z)=>[u*X(belt(z),z),top(u,z),z],{t:.024,o:[0,1,0],in:ST.inner});
  const lids=(a,b,n)=>{if(b-a<.06)return;k.use(A);lid(a,b,n,-1,-.795,3);lid(a,b,n,.795,1,3);lid(a,b,n,-.783,.783,12);k.use(B);for(const e of[-1,1])k.tube(seq(a+.02,b-.02,6).map(z=>[e*.789*X(belt(z),z),top(.789,z)-.018,z]),.012,4)};
  lids(z0,C.zb+.02,16);lids(C.ze-.02,z1,8);k.use(B);k.bx(0,belt(C.zb)+.025,C.zb+.03,C.wb*1.86,.03,.1,.01);
  if(S.stripes){k.use(B2);for(const e of[-1,1]){k.sheet(seq(.07,.25,2),seq(z0+.03,C.zb-.04,14),(u,z)=>[e*u*.86,top(e*u,z)+.004,z],{t:0,o:[0,1,0]});k.sheet(seq(.07,.25,2),seq(C.ze+.04,z1-.03,6),(u,z)=>[e*u*.86,top(e*u,z)+.004,z],{t:0,o:[0,1,0]})}}
  else if(S.wood){k.mirror(()=>{for(let i=0;i<cuts.length-1;i++){const a=cuts[i]+.02,b=cuts[i+1]-.02;if(b-a<.1)continue;k.use(ST.wood2);const lo=z=>max(arch(z)+.03,lerp(sill,belt(z),.3));k.sheet(zs(a,b),[0,.5,1],(z,q)=>{const y=lerp(min(lo(z),lerp(sill,belt(z),.68)),lerp(sill,belt(z),.7),q);return[X(y,z)+.006,y,z]},{t:0,o:[1,0,0]})}})}
  else k.mirror(()=>{k.use(D);for(let i=0;i<cuts.length-1;i++){const a=cuts[i]+.02,b=cuts[i+1]-.02;if(b-a<.1)continue;k.sheet(zs(a,b),[0,1],(z,q)=>{const y=max(arch(z)+.02,lerp(sill,belt(z),lerp(.5,.6,q)));return[X(y,z)+.005,y,z]},{t:0,o:[1,0,0]})}});
  // nose and tail
  const end=(z,s,lo)=>{k.use(A);k.sheet(seq(-1,1,12),seq(0,1,6),(u,v)=>{const y=lerp(lo,top(u,z),v);return[u*X(max(sill,y),z),y,z+s*(.035*(1-u*u)+.02*sin(v*PI))]},{t:.028,o:[0,0,s],in:ST.inner})};end(z0,-1,sill+.06);end(z1,1,sill+.06);
  const ly=S.lamp[0][1],gw=S.lamp[S.lamp.length-1][0]-S.lamp[0][2]-.05,zf=z0-.045;k.use(B);k.bx(0,ly,zf-.004,S.lamp[0][0]*2+S.lamp[0][2]*2.7,S.lamp[0][2]*2.6,.05,.02);
  k.use(S.square?A:ST.chrome);if(S.square)for(let i=0;i<7;i++)k.bx(-.36+i*.12,ly-.04,zf-.03,.045,.3,.03,.012);else for(let i=0;i<5;i++)k.bx(0,ly-S.lamp[0][2]+.02+i*(S.lamp[0][2]*2-.04)/4,zf-.034,gw*2,.012,.02,.004);
  k.mirror(()=>{for(const[x,y,r]of S.lamp)lamp(k,x,y,zf-.03,r,1)},1);
  k.mirror(()=>{const y=belt(z1)-.13,h=S.wood||S.square?.22:.1,w=S.wood||S.square?.1:.32;k.use(B);k.bx(X(y,z1)-w/2-.06,y-h*.1,z1+.045,w+.03,h+.03,.03,.01);k.use(ST.redl,{gl:3});k.bx(X(y,z1)-w/2-.06,y-h*.1,z1+.062,w,h,.02,.006)},1);
  // bumpers wrap round the corners
  const bump=(z,s,y)=>{k.use(S.black||S.square?ST.iron:ST.chrome);const w=wid(z)+.03;if(S.square){k.bx(0,y,z+s*.16,w*2,.15,.1,.02)}else for(const dy of[-.035,.035])k.tube([[-w-.03,y+dy,z-s*.28],[-w+.03,y+dy,z+s*.02],[-w*.72,y+dy,z+s*.13],[w*.72,y+dy,z+s*.13],[w-.03,y+dy,z+s*.02],[w+.03,y+dy,z-s*.28]],.048,8,{sm:4});k.use(ST.iron);for(const x of[-.42,.42])k.bx(x,y,z+s*.05,.07,.09,.2,.01)};bump(z0,-1,S.bump-.02);bump(z1,1,S.bump+.02);plate(k,'p1',0,S.bump+.17,z1+.05,0);
  // cabin
  cab(k,g,{...C,pr:.68,s:A,roof:S.wood||S.stripes?A:B2});k.use(B);k.bx(0,sill+.03,(C.zb+C.ze)/2,wid(0)*1.7,.05,C.ze-C.zb+.2,.01);
  const[sx,sy,sz,bz]=S.seats;chair(k,sx,sy-.04,sz+.02);chair(k,-sx,sy-.04,sz+.02,ST.canvas);if(!S.stripes){k.use(ST.leather2);k.bx(0,sy-.08,bz+.03,1.24,.2,.5,.06);k.bx(0,sy+.26,bz+.31,1.24,.52,.16,.06,.2)}
  // the wall behind the pedals, the tunnel, three pedals, door pockets
  k.use(B);k.bx(0,(sill+yb)/2,C.zb+.04,C.wb*1.88,yb-sill,.04,.01);k.bx(0,sill+.12,C.zb+.12,C.wb*1.84,.05,.34,.01,.75);k.use(ST.cloth);k.bx(0,sill+.12,(C.zb+S.seats[2])/2+.15,.24,.18,S.seats[2]-C.zb+.5,.05);k.use(ST.iron);for(const x of[-.1,.02,.14])k.bx(sx+x,sill+.2,C.zb+.2,.06,.09,.02,.006,.5);k.tube([[0,sill+.2,sz-.32],[.01,sill+.42,sz-.36]],.011,6);k.use(B);k.sph(.01,sill+.44,sz-.36,.03);
  const dz=C.zb+.26;k.use(ST.dash);k.bx(0,yb-.05,dz,C.wb*1.84,.19,.3,.06);k.use(ST.face,{gl:6});k.pic(sx,yb-.02,dz+.155,.15,.15,-.2,0,0,PIC.g2);k.pic(sx+.18,yb-.02,dz+.155,.12,.12,-.2,0,0,PIC.g0);
  k.mirror(()=>{k.use(B);k.tube([[C.wb-.01,yb+.05,C.zb+.12],[C.wb+.13,yb+.1,C.zb+.1]],.012,6);k.bx(C.wb+.16,yb+.13,C.zb+.1,.15,.1,.05,.02)});
  if(S.rackz){const[a,b]=S.rackz,y=C.yr+.17;k.use(ST.iron);k.mirror(()=>k.tube([[C.wr-.06,y-.1,a],[C.wr-.06,y,a+.05],[C.wr-.06,y,b-.05],[C.wr-.06,y-.1,b]],.016,6,{sm:2}));for(let i=0;i<5;i++)k.tube([[-C.wr+.06,y,lerp(a+.1,b-.1,i/4)],[C.wr-.06,y,lerp(a+.1,b-.1,i/4)]],.012,5)}
  if(S.spare)k.at(.18,.98,z1+.2,0,PI/2,0,()=>H.wheel(k,.42,.24,{rim:.22,lug:2,n:22,nuts:5}));
  return{sw:[sx,yb-.02,dz+.2],swr:-.98,lampY:S.lamp[0][1]}};
 for(const t in SPEC)out[t]=make(t);return out}
