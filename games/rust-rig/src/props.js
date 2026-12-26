// Small things lying about, built with the workshop in guns.js: one mesh each, wear and grain in the shared material.
import {V,sin,cos,PI} from './core.js';
import {B,PMAT,COL} from './guns.js';
export * from './guns.js';
const {STEEL,DARK,BLUE,BRIGHT,BRASS,RUST,WOOD,WOOD2,RED,OLIVE,TAPE,BLACK,CLOTH,YEL,WHITE,GREEN}=COL,SKY='#2f86c8';
const h3=(x,y,z)=>{const s=sin(x*127.1+y*311.7+z*74.7)*43758.5453;return s-Math.floor(s)};
const lump=geo=>{const g=new V.Group(),m=new V.Mesh(geo,PMAT);m.castShadow=m.receiveShadow=true;g.add(m);return g};

// ---- things lying about ----  stand on y 0, a bit oversized so they read in the dark
const lid=(b,x,y,z,r,col)=>b.cy('m',col,x,y,z,r,r,.014,14).ring('m',BRIGHT,x,y+.007,z,r*.92,.005,PI/2);
const cross=(b,c,col,x,y,z,s,flat)=>{if(flat){b.box(c,col,x,y,z,s,.006,s*.32);b.box(c,col,x,y+.001,z,s*.32,.006,s)}else{b.box(c,col,x,y,z,s,s*.32,.006);b.box(c,col,x,y,z+.001,s*.32,s,.006)}};
const round=(b,x,y,z,r,h,tip,shell)=>{b.cy('m',BRASS,x,y+.01,z,r*1.12,r*1.12,.02,9);if(shell){b.cy('g',RED,x,y+h*.5+.012,z,r,r,h,9);b.cy('m',BRASS,x,y+.03,z,r*1.04,r*1.04,.024,9);b.cy('r',BLACK,x,y+h+.014,z,r*.6,r*.6,.004,8)}else{b.cy('m',BRASS,x,y+h*.5+.01,z,r,r,h,9);b.cy('m',tip,x,y+h+.01+r,z,r*.85,.002,r*2.2,9)}};
const tin=(b,x,y,z,col,r=.085,h=.17)=>{b.cy('m',STEEL,x,y+h/2,z,r,r,h,16);b.put('g',col,new V.CylinderGeometry(r*1.02,r*1.02,h*.68,16,1,true),x,y+h/2,z);b.put('c',CLOTH,new V.CylinderGeometry(r*1.03,r*1.03,h*.2,16,1,true),x,y+h/2,z);lid(b,x,y+h,z,r,STEEL);b.ring('m',BRIGHT,x,y+.006,z,r*.95,.006,PI/2);b.ring('m',DARK,x+.012,y+h+.012,z,.022,.005,PI/2)};
const PROPS={
 can(b){b.rb('g','#c0281a',0,.2,0,.17,.4,.32,.035);for(const s of[-1,1]){b.box('r','#7a140c',s*.087,.2,0,.006,.34,.035,.68);b.box('r','#7a140c',s*.087,.2,0,.006,.34,.035,-.68);b.box('g',YEL,s*.089,.09,0,.004,.06,.2)}
  for(const z of[-.075,.01,.095])b.box('m',RED,0,.425,z,.035,.06,.022);b.rb('m',RED,0,.46,.01,.04,.022,.2,.008);b.cy('m',BRIGHT,0,.43,-.11,.035,.035,.07,10,-.35);b.cy('m',BLACK,0,.47,-.124,.044,.044,.028,10,-.35);b.ring('r',BLACK,0,.445,-.08,.05,.005,0,PI/2,0,PI)},
 scrap(b){b.rb('n',RUST,-.04,.03,0,.34,.035,.24,.008,0,.3,.06);b.rb('m',STEEL,.05,.075,.02,.24,.022,.17,.006,.12,-.5,-.2);b.pin('m',BRIGHT,.02,.12,-.05,.026,.36,10);b.put('m',DARK,new V.CylinderGeometry(.026,.026,.02,10),.2,.12,-.05,0,0,PI/2);
  b.ring('m',BRIGHT,-.09,.14,.04,.072,.022,1.2,.3,0);for(let i=0;i<8;i++){const a=i*PI/4;b.box('m',BRIGHT,-.09+cos(a)*.095,.14+sin(a)*.034,.04+sin(a)*.088,.03,.02,.028,1.2,.3,a)}
  b.box('g',YEL,.08,.092,.05,.1,.008,.028,.12,-.5,-.2);b.box('r',BLACK,.05,.095,.05,.02,.009,.029,.12,-.5,-.2);b.ring('n',RUST,.1,.07,.1,.04,.012,PI/2,.2,0,PI*1.5)},
 cloth(b){const c=['#e8dcbc','#c8553a','#e8dcbc','#5a86a8'];for(let i=0;i<4;i++){b.rb('c',c[i],(i%2)*.016-.008,.028+i*.048,0,.3-i*.022,.046,.22-i*.014,.022,0,(i%3-1)*.18,0);for(const x of[-.07,.07])b.box('c',CLOTH,x,.053+i*.048,0,.012,.002,.2-i*.014,0,(i%3-1)*.18)}b.rb('r','#3a2a1a',0,.11,0,.045,.215,.235,.008);b.ring('c',TAPE,.02,.225,0,.03,.006,PI/2)},
 wire(b){for(const s of[-1,1]){b.cy('w',WOOD,0,.1+s*.085,0,.135,.135,.028,18);b.ring('w',WOOD2,0,.1+s*.1,0,.085,.008,PI/2)}b.cy('w',WOOD2,0,.1,0,.05,.05,.16,10);for(let i=0;i<6;i++)b.ring('g',i%2?'#e07b1c':'#c4601a',0,.047+i*.022,0,.095+(i%2)*.006,.0125,PI/2,0,0,PI*2,20);b.ring('g','#e07b1c',.16,.02,.03,.06,.01,PI/2,0,0,PI*1.4);b.cy('m',BRIGHT,0,.205,0,.016,.016,.02,8)},
 powder(b){b.cy('r','#a9301f',0,.13,0,.12,.13,.26,16);for(const y of[.035,.225])b.ring('m',DARK,0,y,0,.127,.012,PI/2,0,0,PI*2,18);b.cy('w',WOOD,0,.263,0,.108,.108,.012,16);b.put('g',CLOTH,new V.CylinderGeometry(.129,.131,.11,16,1,true),0,.13,0);
  b.pro('g',BLACK,[[-.045,.095],[.045,.095],[.055,.13],[.02,.13],[.01,.175],[-.005,.135],[-.028,.16],[-.028,.13],[-.055,.13]],.004,0,.133);b.cy('r',BLACK,.03,.29,0,.018,.022,.045,8);b.ring('c',CLOTH,.06,.3,0,.035,.006,0,0,0,PI)},
 chem(b){const g='#22c46a';b.rb('g',g,0,.13,0,.18,.26,.13,.045);b.rb('g',g,0,.275,0,.11,.05,.085,.022);b.cy('g',g,0,.32,0,.03,.03,.05,10);b.cy('m',BRIGHT,0,.358,0,.038,.038,.03,10);b.put('r',WHITE,new V.BoxGeometry(.13,.11,.134),0,.12,0);
  for(const s of[-1,1]){b.sph('g','#d23a1e',0,.108,s*.069,.028,1,1,.12);b.put('g','#d23a1e',new V.ConeGeometry(.026,.045,10).scale(1,1,.12),0,.142,s*.069)}b.ring('m',STEEL,.09,.19,0,.038,.008,0,0,-PI/2,PI)},
 part(b){b.cy('m',STEEL,0,.09,0,.11,.11,.18,16);for(let i=0;i<5;i++)b.cy('m',DARK,0,.04+i*.026,0,.135,.135,.008,16);b.cy('g',YEL,0,.2,0,.075,.065,.045,14);b.cy('m',BRIGHT,0,.24,0,.028,.028,.05,8);b.cy('r',WHITE,0,.285,0,.018,.018,.045,8);b.cy('m',BRASS,0,.315,0,.012,.012,.018,8);
  b.ring('m',BRIGHT,-.15,.075,0,.055,.02,0,0,0,PI*2,14);b.pin('m',BRIGHT,-.11,.075,0,.014,.08);for(let i=0;i<6;i++){const a=i*PI/3;b.cy('m',BRASS,cos(a)*.092,.186,sin(a)*.092,.012,.012,.016,6)}b.ring('r',BLACK,.1,.19,.0,.075,.014,0,0,-.4,PI*1.2)},
 tyre(b){b.ring('r','#1b1b1e',0,.095,0,.26,.095,PI/2,0,0,PI*2,28);for(let i=0;i<22;i++){const a=i*PI*2/22;b.box('r',BLACK,cos(a)*.352,.095,sin(a)*.352,.024,.14,.052,0,-a)}
  b.cy('m','#d8a21c',0,.095,0,.17,.17,.11,20);b.ring('m',BRIGHT,0,.152,0,.165,.014,PI/2,0,0,PI*2,20);b.cy('m',DARK,0,.155,0,.055,.05,.02,12);for(let i=0;i<5;i++){const a=i*PI*.4;b.cy('r',BLACK,cos(a)*.11,.152,sin(a)*.11,.03,.03,.006,10);b.cy('m',BRIGHT,cos(a+.6)*.045,.172,sin(a+.6)*.045,.01,.01,.018,6)}b.ring('g',WHITE,0,.186,0,.27,.006,PI/2,0,0,PI*2,28)},
 medkit(b){b.rb('g','#d42a20',0,.1,0,.4,.2,.27,.04);b.rb('r','#8c140e',0,.14,0,.41,.016,.28,.007);b.cy('g',WHITE,0,.203,0,.092,.092,.008,20);cross(b,'g','#e0241a',0,.21,0,.13,true);cross(b,'g',WHITE,0,.085,.138,.085);
  for(const x of[-.13,.13]){b.rb('m',BRIGHT,x,.135,.138,.04,.05,.012,.004);b.box('r',BLACK,x,.135,.146,.014,.022,.004)}b.ring('r',BLACK,0,.2,-.09,.07,.014,0,0,0,PI);},
 bandage(b){for(const[x,y,z,r]of[[-.075,.075,0,.075],[.085,.062,.03,.062]]){b.cy('c','#f2ecd8',x,y,z,r,r,.13,16,PI/2,0,0);b.put('c','#cbbf9c',new V.TorusGeometry(r*.6,.004,4,16),x,y,z+.066);b.put('c','#cbbf9c',new V.TorusGeometry(r*.3,.004,4,12),x,y,z+.066);b.put('g','#d8281c',new V.CylinderGeometry(r*1.02,r*1.02,.038,16,1,true),x,y,z,PI/2)}
  b.rb('c','#f2ecd8',.02,.008,.11,.24,.01,.075,.003,0,-.35,0);cross(b,'g','#d8281c',-.075,.153,0,.07,true)},
 antidote(b){b.ring('x','#0f8f78',0,.008,0,.19,.008,PI/2,0,0,PI*2,28);b.cy('m',BRASS,0,.035,0,.105,.085,.07,10);b.cy('m',DARK,0,.08,0,.072,.072,.022,12);
  b.cy('x','#17c9a6',0,.19,0,.052,.052,.2,16);for(let i=0;i<3;i++){b.sph('x','#b8fff0',cos(i*2.4)*.052,.14+i*.05,sin(i*2.4)*.052,.009)}
  for(let i=0;i<4;i++){const a=i*PI/2+PI/4;b.cy('m',BRASS,cos(a)*.068,.19,sin(a)*.068,.008,.008,.22,7)}for(const y of[.14,.24])b.ring('m',BRASS,0,y,0,.068,.007,PI/2,0,0,PI*2,20);
  b.cy('m',BRASS,0,.31,0,.078,.062,.035,10);b.cy('m',DARK,0,.34,0,.028,.028,.03,10);b.cy('m',BRIGHT,0,.385,0,.008,.008,.065,6);b.pin('m',BRIGHT,0,.418,0,.012,.085);for(const s of[-1,1])cross(b,'g',WHITE,0,.035,s*.098,.045)},
 shells(b){b.rb('r','#c4962c',0,.05,0,.28,.1,.18,.008);b.box('g',RED,0,.05,.091,.26,.06,.004);b.box('g',WHITE,0,.05,.094,.09,.024,.002);for(let i=0;i<8;i++)round(b,-.096+(i%4)*.064,.06,i<4?-.04:.04,.028,.095,null,true);
  b.cy('g',RED,.19,.03,.06,.029,.029,.1,9,PI/2,0,.8);b.cy('m',BRASS,.155,.03,.094,.031,.031,.03,9,PI/2,0,.8)},
 bullets(b){b.rb('g','#2f6fb8',0,.05,0,.24,.1,.16,.008);b.box('g',WHITE,0,.052,.081,.2,.045,.004);b.box('g',RED,0,.052,.084,.2,.012,.002);for(let i=0;i<10;i++)round(b,-.088+(i%5)*.044,.09,i<5?-.034:.034,.019,.05,RUST);
  for(const[x,z]of[[.165,.03],[.15,-.045]])round(b,x,0,z,.019,.055,RUST)},
 rifle(b){b.rb('m',OLIVE,0,.075,0,.26,.15,.13,.01);for(const x of[-.09,.09])b.box('m','#3d461f',x,.075,0,.02,.155,.134);b.box('g',YEL,0,.085,.067,.13,.035,.004);b.box('r',BLACK,0,.085,.07,.1,.008,.002);
  for(let i=0;i<5;i++)round(b,-.084+i*.042,.14,0,.018,.13,'#b4552a');b.pro('m',BRASS,[[-.06,.155],[.06,.155],[.06,.175],[-.06,.175]],.21,.003,0,0,0)},
 food(b){tin(b,-.09,0,.02,'#e3661c');tin(b,.095,0,-.01,'#3f8fd0');tin(b,.0,.182,.008,'#d42f24',.08,.15);b.sph('g',GREEN,0,.257,.092,.022,1.4,1,.2)},
 water(b){const g='#2f9be8';b.cy('g',g,0,.17,0,.1,.1,.34,20);for(const y of[.07,.26])b.ring('g','#1c6cb0',0,y,0,.108,.01,PI/2,0,0,PI*2,4*5);b.cy('g',g,0,.355,0,.075,.032,.05,14);b.cy('m',WHITE,0,.4,0,.038,.038,.045,10);b.put('c',WHITE,new V.CylinderGeometry(.1035,.1035,.1,20,1,true),0,.165,0);
  for(const s of[-1,1]){b.sph('g',g,0,.152,s*.104,.024,1,1,.15);b.put('g',g,new V.ConeGeometry(.022,.04,10).scale(1,1,.15),0,.183,s*.104)}},
 tool(b){b.rb('g','#d8611c',0,.085,0,.42,.15,.19,.02);b.pro('m','#a8410e',[[-.095,.16],[.095,.16],[.05,.2],[-.05,.2]],.42,.006);for(const x of[-.14,.14])b.rb('m',BRIGHT,x,.15,.097,.038,.05,.012,.004);b.box('r',BLACK,0,.05,.097,.34,.022,.004);
  for(const s of[-1,1])b.cy('m',DARK,s*.12,.225,0,.012,.012,.07,8);b.pin('r',BLACK,0,.262,0,.022,.27,10);b.rb('m',STEEL,.02,.012,.14,.3,.022,.035,.006,0,.12,0);b.ring('m',STEEL,.19,.012,.12,.032,.013,PI/2,0,.4,PI*1.5);b.pin('g',YEL,-.18,.02,.156,.018,.09)},
 key(b){b.ring('g',YEL,0,.014,0,.055,.015,PI/2);b.rb('g',YEL,.14,.014,0,.17,.022,.026,.006);for(const[x,l]of[[.155,.045],[.19,.03],[.218,.05]])b.box('g',YEL,x,.014,.012+l/2,.02,.02,l);
  b.ring('m',BRIGHT,-.07,.012,0,.035,.006,PI/2);b.rb('g',RED,-.15,.012,.03,.1,.018,.055,.014,0,.5,0);b.cy('g',WHITE,-.155,.022,.033,.014,.014,.004,9)}};
const propC={};
export function propMesh(id){if(!PROPS[id])id='scrap';let c=propC[id];if(!c){const b=new B(0,{},.005);b.tess=.09;b.soft=1;PROPS[id](b);c=propC[id]=b.geo().body.geo}const g=lump(c);g.clone=()=>propMesh(id);return g}

let heap;
export function scrapPile(){if(!heap){const b=new B(0,{},.008);b.tess=.2;b.soft=1;const r=(i,k)=>h3(i,k,7),cols=[RUST,STEEL,'#6d3a22',BLUE,OLIVE,'#7a2a1c'];
  for(let i=0;i<22;i++){const a=r(i,1)*6.3,d=r(i,2)*.55,y=.03+(1-d/.6)*r(i,3)*.3;b.rb('m',cols[i%6],cos(a)*d,y,sin(a)*d,.14+r(i,4)*.3,.015+r(i,5)*.025,.09+r(i,6)*.2,.006,(r(i,7)-.5)*1.1,r(i,8)*6,(r(i,9)-.5)*1.1)}
  for(let i=0;i<6;i++)b.pin('m',i%2?BRIGHT:RUST,(r(i,11)-.5)*.6,.12+r(i,12)*.22,(r(i,13)-.5)*.6,.02+r(i,14)*.014,.4+r(i,15)*.3,9);
  b.ring('r','#1b1b1e',.25,.2,.1,.2,.075,1.15,.4,0,PI*2,22).cy('m','#d8a21c',.25,.2,.1,.12,.12,.05,14,1.15-PI/2,.4);b.ring('m',BRIGHT,-.22,.28,-.05,.12,.035,.4,.3,0,PI*2,16);b.box('g',YEL,-.1,.3,.2,.28,.02,.08,.3,.6,.2);heap=b.geo().body.geo}
 return lump(heap)}
