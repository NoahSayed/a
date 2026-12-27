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
  cab:{zb:-.8,zf:-.6,zr:1.94,ze:2.08,yr:1.86,wr:.79,posts:[.29,.76]},lamp:[[.62,.95,.115]],face:.62,seats:[-.4,.82,.0,.86],eng:-1.36,bump:.66,flare:1,scoop:.012,rackz:[-.3,1.8],spare:1},
 pickup:{belt:[[-2.5,1.0],[-2.43,1.08],[-2.2,1.13],[-1.5,1.18],[-.95,1.22],[.4,1.25],[1.6,1.25],[2.46,1.24],[2.52,1.22]],w:[[-2.5,.85],[-2.38,.91],[-1.9,.94],[-.6,.945],[1.6,.95],[2.52,.93]],sill:.53,wz:[-1.62,1.5],R:[.46,.5],Ra:.6,doors:[[-.86,.42]],square:1,
  cab:{zb:-1.0,zf:-.52,zr:.36,ze:.5,yr:1.86,wr:.73,posts:[]},lamp:[[.66,.88,.12]],face:.6,seats:[-.42,.86,-.1],eng:-1.5,bump:.64,scoop:.05,flare:1,bed:[.6,.9]},
 crew:{belt:[[-2.72,1.02],[-2.65,1.1],[-2.4,1.15],[-1.7,1.2],[-1.1,1.24],[.6,1.27],[1.8,1.28],[2.66,1.27],[2.72,1.25]],w:[[-2.72,.87],[-2.6,.93],[-2.1,.96],[-.6,.965],[1.8,.97],[2.72,.95]],sill:.55,wz:[-1.8,1.72],R:[.47,.5],Ra:.6,doors:[[-1.0,.08],[.1,1.0]],square:1,
  cab:{zb:-1.16,zf:-.72,zr:1.0,ze:1.12,yr:1.9,wr:.75,posts:[.09]},lamp:[[.66,.9,.12]],face:.62,seats:[-.42,.88,-.24,.68],eng:-1.7,bump:.66,scoop:.05,flare:1,bed:[1.22,.92]},
 box:{belt:[[-2.3,1.04],[-2.24,1.13],[-2.05,1.18],[-1.5,1.24],[-1.1,1.3],[-.6,1.33],[.36,1.34]],w:[[-2.3,.84],[-2.18,.9],[-1.8,.93],[-.6,.95],[.36,.95]],sill:.56,wz:[-1.5,1.75],R:[.45,.47],Ra:.57,doors:[[-1.0,.1]],square:1,
  cab:{zb:-1.2,zf:-.72,zr:.12,ze:.24,yr:2.0,wr:.77,posts:[]},lamp:[[.64,.9,.12]],face:.6,seats:[-.44,.96,-.26],eng:-1.55,bump:.64,scoop:.01,cargo:[.46,3.3,.98,1.12,3.2]},
 // a short school bus: rows of seats, a hatch in the roof for the gunner, the back door gone and the last rows out for cargo
 bus:{belt:[[-2.95,1.06],[-2.88,1.15],[-2.6,1.21],[-2.0,1.28],[-1.6,1.36],[-1.34,1.45],[-1.1,1.49],[3.5,1.49],[3.56,1.48]],w:[[-2.95,.84],[-2.82,.9],[-2.3,.94],[-1.5,.97],[-1.1,1.02],[3.4,1.02],[3.56,.99]],sill:.56,wz:[-2.0,1.8],R:[.48,.5],Ra:.6,doors:[[-1.14,-.38]],square:1,
  cab:{zb:-1.36,zf:-1.14,zr:3.42,ze:3.5,yr:2.52,wr:.93,posts:[-.3,.46,1.22,1.98,2.74]},lamp:[[.64,.92,.13]],face:.62,seats:[-.48,1.1,-.56],eng:-2.1,bump:.66,scoop:.02,rz:-.25,load:2.55,bus:1}};
const BUSC={'#7a4326':{a:'#c78a14',b:'#c9bfa2',d:'#1b1a18'},'#cfc6ad':{a:'#d8d0b8',b:'#8a2e1c',d:'#6a2a1a'}},got={};
/** measured surfaces of one kind */
export function form(t){if(got[t])return got[t];const S=SPEC[t],belt=cur(S.belt),wid=cur(S.w),z0=S.belt[0][0],z1=S.belt[S.belt.length-1][0],sill=S.sill,cr=S.crease??.66,sq=S.square?.35:1;
 const arch=z=>{let y=sill;S.wz.forEach((w,i)=>{const d=abs(z-w);if(d<S.Ra)y=max(y,S.R[i]+Math.sqrt(S.Ra*S.Ra-d*d))});return y};
 const X=(y,z)=>{const b=belt(z),q=min(1,max(0,(y-sill)/(b-sill)));let x=wid(z)-(q<cr?.085*sq*((cr-q)/cr)**1.8:.06*sq*((q-cr)/(1-cr))**1.5);S.wz.forEach((w,i)=>{const d=hypot(z-w,y-S.R[i])-S.Ra;if(d>-.03&&d<.2)x+=.028*Math.exp(-((d/.055)**2))});return x};
 const C=S.cab;C.yb=belt((C.zb+C.ze)/2)+.03;S.end=S.cargo?S.cargo[1]:z1;C.wb=X(belt(.2),.2)-.012;return got[t]={S,belt,wid,arch,X,z0,z1,sill}}
export const winOf=t=>{const C=form(t).S.cab;return{win:[C.yb,C.yr,C.wb,C.wr],winz:[C.zb,C.zf,C.yb+.01+form(t).S.scoop]}};
/** where feet rest, measured from the seat: low cars are sat in with the legs out in front */
export const feetOf=(t,s)=>{const S=SPEC[t];return S?[S.sill+.055-s.y+.075,s.z<.4?-.74:-.5]:null};
export const lampOf=t=>{const F=form(t);return F.S.lamp.slice(0,1).map(([x,y])=>[x,y,F.z0-.1])};
export const boxOf=t=>{const{S,z0,z1,sill,belt}=form(t),C=S.cab,w=max(...S.w.map(q=>q[1]))+.02;
 if(S.bed){const[b,f]=S.bed,y=belt(b)+.02;return[[-w,sill,z0-.08,w,belt(-1)+.03,b],[-C.wr-.06,.9,lerp(C.zb,C.zf,.5),C.wr+.06,C.yr+.08,C.ze+.03],[-w,sill,b,w,f+.01,z1+.08],[-w,f,b,-w+.12,y,z1],[w-.12,f,b,w,y,z1],[-w,f,z1-.06,w,y,z1+.05]]}
 if(S.cargo){const[a,b,f,q,h]=S.cargo;return[[-w,sill,z0-.08,w,belt(-1)+.03,a],[-C.wr-.06,.9,lerp(C.zb,C.zf,.5),C.wr+.06,C.yr+.08,C.ze+.05],[-q,f-.2,a,q,f+.01,b],[-q,f,a,-q+.06,h,b],[q-.06,f,a,q,h,b],[-q,f,a,q,h,a+.06],[-q,h-.05,a,q,h+.02,b]]}
 return[[-w,sill,z0-.08,w,belt(-1)+.03,z1+.08],[-C.wr-.06,.9,lerp(C.zb,C.zf,.5),C.wr+.06,C.yr+.08,lerp(C.zr,C.ze,.5)]]};
export const hingeOf=t=>{const{S,X,belt,sill}=form(t),[a,b]=S.doors[0];let x=9;for(const z of[a,(a+b)/2,b])x=min(x,X(sill,z),X(belt(z),z));return[a,b,sill+.05,max(belt(a),belt(b)),x-.03]};
export const dimOf=t=>{const{S,belt,z0,z1,wid,sill}=form(t),C=S.cab;return{f:z0-.06,r:S.end+.04,x:wid(0)-.045,ry:C.yr+.09,rz:S.rz??(C.zf+C.zr)/2-.1,py:sill+(belt(0)-sill)*.42,door:(S.doors[0][0]+S.doors[0][1])/2,eng:[belt(S.eng)+.07+S.scoop,S.eng],load:S.load?[0,C.yr+.13,S.load]:S.bed?[.1,S.bed[1]+.02,z1-.5]:S.cargo?[0,S.cargo[4]+.03,1.7]:t==='hatch'?[0,C.yr+.1,.42]:[0,S.rackz?C.yr+.17:belt(1.9)+.07,S.rackz?1:1.85],rack:S.rackz,post:S.bed?[C.yr+.02,S.bed[0]+.14]:S.cargo?[S.cargo[4],1.1]:null}};
export const kitOf=t=>{const{S,belt,z0,z1,wid,sill}=form(t);return[z0-.12,wid(z0+.3)+.06,wid(0)+.05,sill+.08,belt(0)-.02,S.doors[0][0]-.02,min(z1-.02,S.wz[1]-S.Ra-.03),sill+.14,S.end+.05]};
export function bodies(H){const{cab,lamp,chair,grille,plate,spikes,under,handle}=H,out={};
 const make=t=>(k,g,Q)=>{if(SPEC[t].bus)Q={...Q,...BUSC[Q.a]};const F=form(t),{S,belt,wid,arch,X,z0,z1,sill}=F,C=S.cab,A=tint(ST.paint,Q.a),B2=tint(ST.paint,Q.b),D=tint(ST.paint,Q.d),B=ST.black,yb=C.yb;
  under(k,z0+.2,S.end-.1,[S.wz[0],S.R[0],.62],[S.wz[1],S.R[1],.62],sill+.05);
  const zs=(a,b,st=.11)=>{const L=seq(a,b,max(2,Math.round((b-a)/st)));S.wz.forEach(w=>{for(let i=0;i<=12;i++){const z=w-S.Ra*cos(i/12*PI);if(z>a+.008&&z<b-.008)L.push(z)}for(const e of[-1,1]){const z=w+e*(S.Ra+.008);if(z>a+.008&&z<b-.008)L.push(z)}});L.sort((p,q)=>p-q);return L.filter((z,i)=>!i||i===L.length-1||z-L[i-1]>.006&&L[L.length-1]-z>.004)};
  const VS=[0,.12,.28,.42,.54,.62,.67,.74,.86,1],ys=(q,z,lo)=>max(lo,lerp(sill,belt(z),q));
  // the sides, one panel between two shut lines at a time
  const cuts=[z0,...S.doors.flat(),z1],G=.006;k.mirror(()=>{for(let i=0;i<cuts.length-1;i++){let a=cuts[i],b=cuts[i+1];if(b-a<.05)continue;const door=S.doors.some(d=>d[0]===a&&d[1]===b);a+=i?G:0;b-=i<cuts.length-2?G:0;k.use(A);
    k.sheet(door?seq(a,b,9):zs(a,b),VS,(z,q)=>{const y=door?lerp(sill+.055,belt(z),q):ys(q,z,arch(z));return[X(y,z),y,z]},{t:.028,o:[1,0,0],in:ST.inner});
    if(door){k.use(A);k.sheet(seq(a,b,3),[0,1],(z,q)=>{const y=lerp(sill-.01,sill+.045,q);return[X(y,z)-.004,y,z]},{t:.028,o:[1,0,0],in:B});k.use(ST.chrome);handle(k,X(belt(b)-.14,b-.16)+.012,belt(b)-.14,b-.16)}}
   // dark behind the shut lines
   k.use(B);for(const z of S.doors.flat())k.bx(X((sill+belt(z))/2,z)-.075,(sill+belt(z))/2,z,.03,belt(z)-sill-.06,.09,.005);
   // rolled lip and tub over every wheel
   S.wz.forEach((w,i)=>{if(w>z1)return;const R=S.Ra,c=S.R[i],p=a=>{const y=max(sill,c+sin(a)*R),z=w-cos(a)*R;return[X(y,z)+.004,y,z]};k.use(S.flare?B:A);k.tube(seq(-.12,PI+.12,20).map(p),S.flare?.034:.014,6);k.use(B);k.sheet(seq(0,PI,14),seq(0,1,2),(a,v)=>[lerp(X(c+sin(a)*R,w-cos(a)*R)-.03,.44,v),c+sin(a)*(R+.004),w-cos(a)*(R+.004)],{t:0,o:q=>[0,c-q[1],w-q[2]]})
    if(S.flare)k.sheet(seq(.05,PI-.05,14),seq(0,1,3),(a,v)=>{const[x,y,z]=p(a);return[x+.1*v,y+.012-.04*v*v,z-cos(a)*.0]},{t:.014,o:[0,1,0]})});
   // a bright strip along the shoulder
   k.use(S.black?B:ST.chrome);k.tube(seq(S.doors[0][0]-.1,S.bed?z1-.04:C.ze+.06,10).map(z=>[X(belt(z),z)-.004,belt(z)+.006,z]),.011,5)});
  /* an open bed: rolled rails, inner walls, planks, wheel boxes, a tailgate with its chains */
  const bedOf=()=>{const[b,f]=S.bed,L=seq(b,z1-.03,9),y=z=>belt(z);k.use(A);k.mirror(()=>{k.sheet(L,[0,.5,1],(z,v)=>[X(y(z),z)-.085*v,y(z)+.018*sin(v*PI),z],{t:0,o:[0,1,0]});k.sheet(L,[0,1],(z,v)=>[X(y(z),z)-.085,lerp(y(z),f-.03,v),z],{t:0,o:[-1,0,0]});
    const w=S.wz[1],c=S.R[1],R=S.Ra+.03;k.use(B2);k.sheet(seq(.2,PI-.2,12),seq(0,1,2),(a,v)=>[lerp(X(y(w),w)-.08,.43,v),c+sin(a)*R,w-cos(a)*R],{t:0,o:q=>[0,q[1]-c,q[2]-w]});k.sheet(seq(.2,PI-.2,12),[0,1],(a,v)=>[.43,lerp(c+sin(a)*R,f-.02,v),w-cos(a)*R],{t:0,o:[-1,0,0]});
    k.use(ST.rusty);for(const z of[b+.3,z1-.3])k.bx(X(y(z),z)-.1,y(z)-.06,z,.03,.1,.08,.008);k.use(ST.iron);k.tube([[X(y(z1),z1)-.1,y(z1)-.03,z1-.24],[X(y(z1),z1)-.14,y(z1)-.13,z1-.14],[X(y(z1),z1)-.12,y(z1)-.1,z1-.03]],.009,5)});
   k.use(A);k.bx(0,(f+y(b))/2,b,X(y(b),b)*1.86,y(b)-f+.06,.035,.008);k.use(ST.wood);for(let i=0;i<8;i++)k.bx(-.75+i*.2143,f,(b+z1)/2,.198,.04,z1-b-.03,.008);k.use(B);k.bx(0,f-.04,(b+z1)/2,1.78,.03,z1-b-.02,.004);
   k.use(A);k.bx(0,(f+y(z1))/2+.03,z1-.02,X(y(z1),z1)*1.9,y(z1)-f+.05,.035,.012);k.use(ST.chrome);k.bx(0,y(z1)-.08,z1+.055,.2,.045,.03,.01);
   // the hoop behind the cab with its lamps, spare wheel, can
   const h=C.yr,x=C.wr+.02,z=b+.12;k.use(ST.iron);k.tube([[-x,f,z],[-x,h-.05,z],[-x+.14,h+.13,z],[x-.14,h+.13,z],[x,h-.05,z],[x,f,z]],.04,9,{sm:3});k.mirror(()=>{k.tube([[x-.02,h-.05,z+.02],[x+.02,f+.04,z+.75]],.028,7);lamp(k,.4,h+.24,z-.02,.095,1);lamp(k,.14,h+.24,z-.02,.095,1)},1);H.jerry(k,-.6,f+.02,z1-.22)};
  /* a goods box on the frame: ribbed sheet, wooden floor, rolled door pushed up, light lamps at the back */
  const cargoOf=()=>{const[a,b,f,w,h]=S.cargo,L=b-a,m=(a+b)/2,V=ST.canvas;k.use(ST.frame);for(const x of[-.42,.42])k.bx(x,f-.16,m-.1,.1,.2,L+.1,.01);for(let i=0;i<5;i++)k.bx(0,f-.06,a+.15+i*(L-.3)/4,w*1.9,.08,.08,.01);
   k.use(ST.wood);for(let i=0;i<9;i++)k.bx(-w+.14+i*(w*2-.28)/8,f,m,(w*2-.28)/8-.012,.045,L-.04,.006);
   k.mirror(()=>{k.use(B2);k.bx(w-.02,(f+h)/2,m,.025,h-f,L,.006);for(let i=0;i<9;i++)k.bx(w,(f+h)/2,a+.18+i*(L-.36)/8,.03,h-f-.16,.05,.01);k.use(A);k.bx(w+.005,f+.03,m,.05,.12,L,.012);k.bx(w+.005,h-.03,m,.05,.1,L,.012);for(const z of[a+.02,b-.02])k.bx(w,(f+h)/2,z,.06,h-f+.06,.07,.015);k.use(D);k.bx(w+.012,f+(h-f)*.36,m,.012,.24,L-.12,.003);
    k.use(B);k.sheet(seq(.15,PI-.15,12),seq(0,1,2),(q,v)=>[lerp(w-.02,w-.42,v),min(f-.03,S.R[1]+sin(q)*S.Ra),S.wz[1]-cos(q)*S.Ra],{t:.012,o:q=>[0,q[1]-S.R[1],q[2]-S.wz[1]]});k.bx(w-.2,.5,S.wz[1]+.66,.36,.5,.02,.004);
    k.use(ST.iron);k.bx(w-.04,f-.3,(a+S.wz[1]-S.Ra)/2,.03,.05,S.wz[1]-S.Ra-a-.1,.008);k.bx(w-.04,f-.45,(a+S.wz[1]-S.Ra)/2,.03,.05,S.wz[1]-S.Ra-a-.1,.008);k.use(B);k.bx(w-.16,f-.22,b+.02,.26,.12,.04,.01);k.use(ST.redl,{gl:3});k.bx(w-.16,f-.22,b+.045,.2,.08,.02,.006)},1);
   k.use(B2);k.bx(0,(f+h)/2,a+.01,w*2,h-f,.03,.006);k.bx(0,h,m,w*2,.03,L,.008);k.use(A);k.bx(0,h-.02,a,w*2,.09,.06,.015);k.bx(0,h-.05,b-.02,w*2,.13,.07,.015);k.use(ST.steel);k.cyl(0,h-.17,b-.16,.1,.1,w*1.86,0,0,PI/2,12);k.bx(0,h-.2,b-.05,w*1.9,.1,.03,.012);k.use(ST.rope);k.tube([[.3,h-.24,b-.05],[.31,h-.6,b-.04],[.3,h-.95,b-.05]],.008,5);
   k.use(ST.steel);k.bx(0,.62,b+.1,w*1.8,.12,.1,.02);for(const x of[-.5,.5])k.bx(x,.76,b+.04,.07,.3,.06,.01);k.use(ST.wood);k.bx(0,f+.2,a+.3,1.1,.36,.4,.02);k.use(V);k.bx(.5,f+.16,a+.75,.5,.28,.5,.08)};
  // lids: wing tops, the bonnet and the boot, with gaps you can see
  const crown=S.square?.03:.05,top=(u,z)=>{const e=z<0?smooth(z0,z0+.35,z):1-smooth(z1-.3,z1,z);return belt(z)+crown*(1-abs(u)**2.6)*(.35+.65*e)+(z<0?S.scoop*Math.exp(-((u/.34)**4))*smooth(z0+.25,z0+.75,z):0)},lid=(a,b,n,u0,u1,m)=>k.sheet(seq(u0,u1,m),seq(a,b,n),(u,z)=>[u*X(belt(z),z),top(u,z),z],{t:.024,o:[0,1,0],in:ST.inner});
  const lids=(a,b,n)=>{if(b-a<.06)return;k.use(A);lid(a,b,n,-1,-.795,3);lid(a,b,n,.795,1,3);lid(a,b,n,-.783,.783,12);k.use(B);for(const e of[-1,1])k.tube(seq(a+.02,b-.02,6).map(z=>[e*.789*X(belt(z),z),top(.789,z)-.018,z]),.012,4)};
  lids(z0,C.zb+.02,16);if(S.bed)bedOf();else if(S.cargo)cargoOf();else if(!S.bus)lids(C.ze-.02,z1,8);k.use(B);k.bx(0,belt(C.zb)+.025,C.zb+.03,C.wb*1.86,.03,.1,.01);
  if(S.stripes){k.use(B2);for(const e of[-1,1]){k.sheet(seq(.07,.25,2),seq(z0+.03,C.zb-.04,14),(u,z)=>[e*u*.86,top(e*u,z)+.004,z],{t:0,o:[0,1,0]});k.sheet(seq(.07,.25,2),seq(C.ze+.04,z1-.03,6),(u,z)=>[e*u*.86,top(e*u,z)+.004,z],{t:0,o:[0,1,0]})}}
  else if(S.wood){k.mirror(()=>{for(let i=0;i<cuts.length-1;i++){const a=cuts[i]+.02,b=cuts[i+1]-.02;if(b-a<.1)continue;k.use(ST.wood2);const lo=z=>max(arch(z)+.03,lerp(sill,belt(z),.3));k.sheet(zs(a,b),[0,.5,1],(z,q)=>{const y=lerp(min(lo(z),lerp(sill,belt(z),.68)),lerp(sill,belt(z),.7),q);return[X(y,z)+.006,y,z]},{t:0,o:[1,0,0]})}})}
  else k.mirror(()=>{k.use(D);for(let i=0;i<cuts.length-1;i++){const a=cuts[i]+.02,b=cuts[i+1]-.02;if(b-a<.1)continue;k.sheet(zs(a,b),[0,1],(z,q)=>{const y=max(arch(z)+.02,lerp(sill,belt(z),lerp(.5,.6,q)));return[X(y,z)+.005,y,z]},{t:0,o:[1,0,0]})}});
  // ---- the bus: a tail with an open doorway, the door swung round to the side, warning lamps, rub rails, a stop arm, rows of seats, the hatch ----
  const busBack=()=>{const w=X(1.2,z1),y0=sill+.06,Y=C.yr,d=.5,fl=sill+.06;k.mirror(()=>{k.use(A);k.sheet([d,(d+w)/2,w],seq(y0,C.yb,4),(x,y)=>[x,y,z1+.03*(1-(x/w)**4)],{t:.03,o:[0,0,1],in:ST.inner});k.use(B);k.tube([[d,fl,z1+.02],[d,Y-.08,z1-.02]],.028,6);
     k.use(B);for(const[y,r,m,gl]of[[1.16,.085,ST.redl,3],[.94,.07,ST.amber,4]]){k.use(B);k.cyl((d+w)/2,y,z1+.035,r+.02,r+.02,.03,PI/2,0,0,14);k.use(m,{gl});k.cyl((d+w)/2,y,z1+.055,r,r,.025,PI/2,0,0,14)}
     // four round warning lamps on every end, up under the roof
     for(const[z,s]of[[C.zf-.02,-1],[C.zr+.06,1]]){k.use(A);k.bx(.62,Y+.02,z,.6,.2,.12,.04);for(const[x,m]of[[.76,ST.redl],[.5,ST.amber]]){k.use(B);k.ring(x,Y+.02,z+s*.07,.08,.016,0,0,0,14,5);k.use(m,{gl:3});k.sph(x,Y+.02,z+s*.05,.07,.6,10)}}
     // black rub rails along the whole side
     k.use(B);for(const y of[.86,1.12,1.4])for(const[a,b]of[[-1.12+.78,z1-.02]]){const L=seq(a,b,16).filter(z=>y>arch(z)+.03);if(L.length>1)k.sheet(L,[0,.5,1],(z,v)=>[X(y,z)+.004+.016*sin(v*PI),y-.03+.06*v,z],{t:0,o:[1,0,0]})}},1);
    // the back door, swung all the way round on its hinges
    k.use(A);k.bx(X(1.2,z1)+.05,1.5,z1-.44,.045,1.7,.84,.02);k.use(B);k.bx(X(1.2,z1)+.075,1.95,z1-.44,.02,.6,.62,.01);k.use(ST.iron);for(const y of[.9,1.5,2.1])k.tube([[d,y,z1+.04],[X(1.2,z1),y,z1+.07],[X(1.2,z1)+.05,y,z1-.05]],.016,6);k.use(ST.chrome);k.bx(X(1.2,z1)+.09,1.45,z1-.76,.03,.05,.14,.01);
    // the stop arm on the driver's side
    k.use(ST.iron);k.bx(-1.05,1.24,-.2,.04,.14,.1,.01);k.use(tint(ST.paint,'#a3170f'));k.cyl(-1.075,1.24,.08,.22,.22,.016,0,0,PI/2,8);k.use(tint(ST.paint,'#d8d4c4'));k.bx(-1.088,1.24,.08,.008,.07,.27,.003);
    // the floor, its middle strip, steps at the door
    k.use(ST.dash);k.bx(0,fl,(C.zb+z1)/2,1.86,.05,z1-C.zb-.06,.006);k.use(B);k.bx(0,fl+.03,(C.zb+z1)/2+.3,.34,.012,z1-C.zb-.9,.003);
    // boxes over the back wheels
    k.use(D);k.mirror(()=>{const w=S.wz[1],c=S.R[1],R=S.Ra+.04;k.sheet(seq(.2,PI-.2,12),seq(0,1,2),(a,v)=>[lerp(.98,.42,v),c+sin(a)*R,w-cos(a)*R],{t:0,o:q=>[0,q[1]-c,q[2]-w]});k.sheet(seq(.2,PI-.2,12),[0,1],(a,v)=>[.42,lerp(c+sin(a)*R,fl-.02,v),w-cos(a)*R],{t:0,o:[-1,0,0]})});
    // the driver's guard rail, rows of seats
    k.use(ST.chrome);k.tube([[-.86,fl,-.12],[-.86,1.55,-.12],[-.24,1.55,-.12],[-.24,fl,-.12]],.02,7,{sm:2});
    for(const z of[.42,1.1])for(const e of[-1,1]){if(z>.9&&0)continue;const s=e>0?ST.leather2:ST.leather;k.use(s);k.bx(e*.56,1.0,z,.66,.16,.44,.05,.05);k.bx(e*.56,1.34,z+.26,.66,.62,.1,.05,.12);k.use(ST.chrome);k.tube([[e*.24,1.0,z+.22],[e*.24,1.66,z+.3],[e*.86,1.66,z+.3]],.016,6,{sm:2});k.use(ST.iron);for(const q of[-.16,.16])k.bx(e*.32,fl+.16,z+q,.04,.3,.04,.006)}
    // the gunner's stand: a crate on an iron frame under the hatch
    k.use(ST.iron);for(const x of[-.3,.3])for(const q of[-.28,.28])k.tube([[x,fl,1.86+q],[x*.92,1.5,1.86+q*.92]],.022,6);k.use(ST.wood);for(let i=0;i<4;i++)k.bx(-.24+i*.16,1.52,1.86,.145,.045,.66,.006);k.use(ST.steel);k.tube([[.34,fl,1.5],[.34,1.5,1.5]],.016,6);for(let i=0;i<3;i++)k.tube([[.34,.85+i*.25,1.5],[.12,.85+i*.25,1.5],[.12,fl,1.5]].slice(0,2),.014,5);
    k.use(ST.steel);for(const e of[-1,1]){k.bx(e*.43,Y+.12,1.86,.06,.1,.92,.015);k.bx(0,Y+.12,1.86+e*.43,.92,.1,.06,.015)}k.use(ST.rubber||B);k.at(0,Y+.15,1.4,.04,0,0,()=>{k.use(A);k.bx(0,0,-.42,.84,.035,.8,.015);k.use(ST.iron);k.tube([[-.2,.03,-.5],[-.2,.08,-.46],[-.2,.08,-.34],[-.2,.03,-.3]],.012,5)})};
  // nose and tail
  const end=(z,s,lo)=>{k.use(A);k.sheet(seq(-1,1,12),seq(0,1,6),(u,v)=>{const y=lerp(lo,top(u,z),v);return[u*X(max(sill,y),z),y,z+s*(.035*(1-u*u)+.02*sin(v*PI))]},{t:.028,o:[0,0,s],in:ST.inner})};end(z0,-1,sill+.06);if(S.bus)busBack();else end(z1,1,S.cargo?sill+.3:sill+.06);
  const ly=S.lamp[0][1],gw=S.lamp[S.lamp.length-1][0]-S.lamp[0][2]-.05,zf=z0-.045;k.use(B);k.bx(0,ly,zf-.004,S.lamp[0][0]*2+S.lamp[0][2]*2.7,S.lamp[0][2]*2.6,.05,.02);
  k.use(S.square?A:ST.chrome);if(S.square)for(let i=0;i<7;i++)k.bx(-.36+i*.12,ly-.04,zf-.03,.045,.3,.03,.012);else for(let i=0;i<5;i++)k.bx(0,ly-S.lamp[0][2]+.02+i*(S.lamp[0][2]*2-.04)/4,zf-.034,gw*2,.012,.02,.004);
  k.mirror(()=>{for(const[x,y,r]of S.lamp)lamp(k,x,y,zf-.03,r,1)},1);
  if(!S.cargo&&!S.bus)k.mirror(()=>{const y=belt(z1)-.13,h=S.wood||S.square?.22:.1,w=S.wood||S.square?.1:.32;k.use(B);k.bx(X(y,z1)-w/2-.06,y-h*.1,z1+.045,w+.03,h+.03,.03,.01);k.use(ST.redl,{gl:3});k.bx(X(y,z1)-w/2-.06,y-h*.1,z1+.062,w,h,.02,.006)},1);
  // bumpers wrap round the corners
  const bump=(z,s,y)=>{k.use(S.black||S.square?ST.iron:ST.chrome);const w=wid(z)+.03;if(S.square){k.bx(0,y,z+s*.16,w*2,.15,.1,.02)}else for(const dy of[-.035,.035])k.tube([[-w-.03,y+dy,z-s*.28],[-w+.03,y+dy,z+s*.02],[-w*.72,y+dy,z+s*.13],[w*.72,y+dy,z+s*.13],[w-.03,y+dy,z+s*.02],[w+.03,y+dy,z-s*.28]],.048,8,{sm:4});k.use(ST.iron);for(const x of[-.42,.42])k.bx(x,y,z+s*.05,.07,.09,.2,.01)};bump(z0,-1,S.bump-.02);if(!S.cargo)bump(z1,1,S.bump+.02);plate(k,'p1',S.cargo?.3:0,S.bump+.17,S.end+(S.cargo?.13:.05),0);
  // cabin
  cab(k,g,{...C,pr:.68,s:A,...(S.bus?{hatch:[0,1.86,.42],gap:.5}:{}),roof:S.wood||S.stripes?A:B2});k.use(B);k.bx(0,sill+.03,(C.zb+C.ze)/2,wid(0)*1.7,.05,C.ze-C.zb+.2,.01);
  const[sx,sy,sz,bz]=S.seats;chair(k,sx,sy-.04,sz+.02);chair(k,-sx,sy-.04,sz+.02,ST.canvas);if(!S.stripes&&bz!==undefined){k.use(ST.leather2);k.bx(0,sy-.08,bz+.03,1.24,.2,.5,.06);k.bx(0,sy+.26,bz+.31,1.24,.52,.16,.06,.2)}
  // the wall behind the pedals, the tunnel, three pedals, door pockets
  k.use(B);k.bx(0,(sill+yb)/2,C.zb+.04,C.wb*1.88,yb-sill,.04,.01);k.bx(0,sill+.12,C.zb+.12,C.wb*1.84,.05,.34,.01,.75);k.use(ST.cloth);k.bx(0,sill+.12,(C.zb+S.seats[2])/2+.15,.24,.18,S.seats[2]-C.zb+.5,.05);k.use(ST.iron);for(const x of[-.1,.02,.14])k.bx(sx+x,sill+.2,C.zb+.2,.06,.09,.02,.006,.5);k.tube([[0,sill+.2,sz-.32],[.01,sill+.42,sz-.36]],.011,6);k.use(B);k.sph(.01,sill+.44,sz-.36,.03);
  const dz=C.zb+.26;k.use(ST.dash);k.bx(0,yb-.05,dz,C.wb*1.84,.19,.3,.06);k.use(ST.face,{gl:6});k.pic(sx,yb-.02,dz+.155,.15,.15,-.2,0,0,PIC.g2);k.pic(sx+.18,yb-.02,dz+.155,.12,.12,-.2,0,0,PIC.g0);
  k.mirror(()=>{k.use(B);k.tube([[C.wb-.01,yb+.05,C.zb+.12],[C.wb+.13,yb+.1,C.zb+.1]],.012,6);k.bx(C.wb+.16,yb+.13,C.zb+.1,.15,.1,.05,.02)});
  if(S.rackz){const[a,b]=S.rackz,y=C.yr+.17;k.use(ST.iron);k.mirror(()=>k.tube([[C.wr-.06,y-.1,a],[C.wr-.06,y,a+.05],[C.wr-.06,y,b-.05],[C.wr-.06,y-.1,b]],.016,6,{sm:2}));for(let i=0;i<5;i++)k.tube([[-C.wr+.06,y,lerp(a+.1,b-.1,i/4)],[C.wr-.06,y,lerp(a+.1,b-.1,i/4)]],.012,5)}
  if(S.spare)k.at(.18,.98,z1+.2,0,PI/2,0,()=>H.wheel(k,.42,.24,{rim:.22,lug:2,n:22,nuts:5}));
  return{sw:[sx,yb-.02,dz+.2],swr:-.98,lampY:S.lamp[0][1]}};
 for(const t in SPEC)out[t]=make(t);return out}
