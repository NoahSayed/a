// Guns and small things, built from separate parts. Each model is merged into at most four meshes
// (one per material); colour and wear live in the vertices, so there are no textures.
import {V,sin,cos,PI,max,min,abs} from './core.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// ---- materials: 'm' metal, 'r' wood/cloth/rubber, 'g' lit label, 'x' strong glow ----
const mat=(o,self=0)=>{const m=new V.MeshStandardMaterial({vertexColors:true,...o});if(self){m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vColor.rgb*${self.toFixed(3)};`)};m.customProgramCacheKey=()=>'self'+self}return m};
const GUN={m:mat({metalness:.62,roughness:.4}),r:mat({roughness:.74}),g:mat({roughness:.5},.3),x:mat({roughness:.3},1.6)},
 PROP={m:mat({metalness:.5,roughness:.42},.05),r:mat({roughness:.72},.08),g:mat({roughness:.45},.55),x:GUN.x};

// ---- colours ----
const STEEL='#59606a',DARK='#24272c',BLUE='#425877',BRIGHT='#aab0b6',BRASS='#c59a3e',RUST='#8a4a25',WOOD='#8b4f24',WOOD2='#6a3818',RED='#c22f1e',OLIVE='#5e6b32',TAPE='#b9a77c',BLACK='#141416',CLOTH='#d8c9a0',YEL='#f0b41c',WHITE='#e9e6da',TEAL='#27f0c8',GREEN='#3f9b46',SKY='#2f86c8';

// ---- the builder ----
const h3=(x,y,z)=>{const s=sin(x*127.1+y*311.7+z*74.7)*43758.5453;return s-Math.floor(s)};
const C=new V.Color(),E=new V.Euler(),Q=new V.Quaternion(),MX=new V.Matrix4(),ONE=new V.Vector3(1,1,1),P=new V.Vector3();
class B{
 constructor(){this.a={m:[],r:[],g:[],x:[]}}
 put(c,col,g,x=0,y=0,z=0,rx=0,ry=0,rz=0){if(g.index)g=g.toNonIndexed();g.deleteAttribute('uv');g.applyMatrix4(MX.compose(P.set(x,y,z),Q.setFromEuler(E.set(rx,ry,rz)),ONE));
  const p=g.attributes.position,a=new Float32Array(p.count*3),wear=c==='x'||c==='g'?.08:c==='m'?.34:.26;C.set(col);
  for(let i=0;i<p.count;i++){const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i),n=h3(Math.round(X*260),Math.round(Y*260),Math.round(Z*260));let k=1+(n-.5)*wear,w=c==='m'&&n>.9?.12:0;a[i*3]=C.r*k+w;a[i*3+1]=C.g*k+w;a[i*3+2]=C.b*k+w}
  g.setAttribute('color',new V.BufferAttribute(a,3));this.a[c].push(g);return this}
 box(c,col,x,y,z,w,h,d,rx,ry,rz){return this.put(c,col,new V.BoxGeometry(w,h,d),x,y,z,rx,ry,rz)}
 rb(c,col,x,y,z,w,h,d,r=.01,rx,ry,rz){return this.put(c,col,new RoundedBoxGeometry(w,h,d,1,min(r,w*.45,h*.45,d*.45)),x,y,z,rx,ry,rz)}
 // upright cylinder (bottom r0, top r1)
 cy(c,col,x,y,z,r0,r1,h,n=12,rx,ry,rz){return this.put(c,col,new V.CylinderGeometry(r1,r0,h,n),x,y,z,rx,ry,rz)}
 // cylinder lying along the barrel from forward f0 to f1 (forward is -z)
 tube(c,col,x,y,f0,f1,r,n=12,r1=r){return this.put(c,col,new V.CylinderGeometry(r1,r,f1-f0,n),x,y,-(f0+f1)/2,-PI/2)}
 // across, along x
 pin(c,col,x,y,z,r,l,n=8){return this.put(c,col,new V.CylinderGeometry(r,r,l,n),x,y,z,0,0,PI/2)}
 ring(c,col,x,y,z,R,r,rx,ry,rz,arc=PI*2,n=14){return this.put(c,col,new V.TorusGeometry(R,r,6,n,arc),x,y,z,rx,ry,rz)}
 sph(c,col,x,y,z,r,sx=1,sy=1,sz=1){return this.put(c,col,new V.SphereGeometry(r,10,7).scale(sx,sy,sz),x,y,z)}
 // side outline [forward,up] pushed out to thickness w, with a bevel
 pro(c,col,pts,w,bev=.004,x=0,y=0,z=0){const s=new V.Shape(pts.map(p=>new V.Vector2(p[0],p[1]))),d=max(.001,w-bev*2),g=new V.ExtrudeGeometry(s,{depth:d,bevelEnabled:bev>0,bevelThickness:bev,bevelSize:bev,bevelOffset:-bev,bevelSegments:1,curveSegments:5});g.translate(0,0,-d/2);g.rotateY(PI/2);return this.put(c,col,g,x,y,z)}
 // screw head on both sides
 screw(x,y,z,r=.006){for(const s of[-1,1]){this.pin('m',BRIGHT,s*x,y,z,r,.004,7);this.box('r',BLACK,s*(x+.0022),y,z,.001,r*.35,r*1.6,h3(y,z,s)*3)}return this}
 // wrapped tape or cloth around a handle lying along the barrel
 wrap(col,x,y,f0,f1,r,n=5,sq=1){const st=(f1-f0)/n;for(let i=0;i<n;i++){const g=new V.CylinderGeometry(r*(1+(i%2)*.07),r*(1+(i%2)*.07),st*1.12,9,1,true).scale(1,1,sq);this.put('r',col,g,x,y,-(f0+st*(i+.5)),-PI/2+(i%2?.09:-.09))}return this}
 geo(){const o={};for(const k in this.a)if(this.a[k].length){const g=mergeGeometries(this.a[k]);g.computeBoundingSphere();o[k]=g}return o}}
const group=(geo,mats)=>{const g=new V.Group();for(const k in geo){const m=new V.Mesh(geo[k],mats[k]);m.castShadow=k!=='x';m.receiveShadow=true;g.add(m)}return g};

// ---- guns ----  grip at the origin (the fist sits round y -0.045, z 0.02), barrel to -z
const guard=(b,f=.028,y=-.008)=>b.ring('m',DARK,0,y,-f,.024,.0042,0,PI/2,PI,PI*1.15).pro('m',BRIGHT,[[f-.004,y+.006],[f+.004,y+.006],[f-.006,y-.018],[f-.012,y-.014]],.007,.001);
const grip=(b,col=WOOD,wr=null)=>{b.pro('r',col,[[-.052,-.118],[-.002,-.114],[.012,-.03],[.006,.012],[-.046,.012],[-.04,-.02]],.038,.009);b.rb('m',DARK,0,-.12,.027,.044,.012,.062,.004,-.1);b.screw(.0195,-.035,.02,.0065);b.screw(.0195,-.088,.028,.0065);if(wr)b.wrap(wr,0,-.07,-.03,.0,.001)};
const GUNS={
 pistol(b){grip(b,WOOD2);guard(b);
  b.pro('m',STEEL,[[-.05,.008],[.13,.008],[.138,.026],[-.05,.026]],.036);
  b.pro('m',BLUE,[[-.062,.026],[.166,.026],[.176,.04],[.168,.076],[-.05,.076],[-.064,.062]],.046,.008);
  for(let i=0;i<5;i++)for(const s of[-1,1])b.box('m',BLACK,s*.0232,.052,.04-i*.009,.002,.036,.0038,.25);
  b.box('r',BLACK,.0232,.058,-.062,.002,.022,.05);b.box('m',BRASS,.0238,.066,-.062,.002,.004,.044);
  b.tube('m',BRIGHT,0,.051,.17,.202,.0155).tube('r',BLACK,0,.051,.2,.204,.009).tube('m',DARK,0,.03,.14,.176,.008);
  b.box('m',DARK,0,.085,-.152,.009,.018,.016).box('g',YEL,0,.092,.146,.005,.005,.003);for(const s of[-1,1])b.box('m',DARK,s*.012,.084,.048,.009,.016,.016);
  b.ring('m',DARK,0,.07,.068,.011,.005,0,PI/2);b.pin('m',BRIGHT,.024,.018,-.01,.007,.006);
  return[[0,.051,-.21],[.028,.062,-.06],null]},
 revolver(b){b.pro('r',WOOD,[[-.072,-.118],[-.028,-.124],[-.004,-.09],[.012,-.03],[.006,.014],[-.04,.02],[-.038,-.03],[-.054,-.075]],.042,.012);b.screw(.0215,-.04,.02,.008);b.ring('m',BRASS,0,-.128,.052,.012,.003,0,PI/2);guard(b,.03,-.008);
  b.pro('m',STEEL,[[-.05,.0],[.06,.0],[.06,.096],[-.03,.096],[-.056,.05]],.03,.006);
  b.tube('m',BRIGHT,0,.052,-.014,.05,.043,14);for(let i=0;i<6;i++){const a=i*PI/3+PI/6,x=cos(a),y=sin(a);b.tube('m',DARK,x*.04,.052+y*.04,-.002,.038,.0095,7);b.tube('m',BRASS,x*.028,.052+y*.028,-.019,-.013,.0085,8)}
  b.pro('m',STEEL,[[.058,.058],[.27,.064],[.27,.092],[.058,.096]],.03,.005).tube('m',BLUE,0,.08,.06,.272,.018,10).tube('r',BLACK,0,.08,.268,.275,.01);b.tube('m',BLUE,0,.046,.058,.17,.011,8).tube('m',BRASS,0,.046,.165,.18,.013,8);
  for(let i=0;i<5;i++)b.box('r',BLACK,0,.1,-.09-i*.034,.012,.004,.018);b.pro('m',DARK,[[.232,.096],[.262,.096],[.258,.12],[.25,.12]],.008,.001);
  b.pro('m',DARK,[[-.078,.09],[-.064,.112],[-.05,.104],[-.04,.07],[-.056,.07]],.012,.003);b.pin('m',BRIGHT,.016,.03,.02,.008,.006);
  return[[0,.08,-.285],[.04,.06,0],null]},
 sawn(b){b.pro('r',WOOD,[[-.11,-.118],[-.058,-.128],[-.022,-.085],[.004,-.03],[.04,-.002],[.04,.018],[-.04,.024],[-.066,-.02]],.044,.012);b.wrap(TAPE,0,-.092,-.068,-.03,.027,4,.9);b.screw(.0225,-.03,.0,.007);guard(b,.034,-.006);b.pro('m',BRIGHT,[[.02,.0],[.03,.0],[.02,-.022],[.012,-.016]],.006,.001);
  b.rb('m',STEEL,0,.028,-.02,.074,.058,.115,.014);b.screw(.038,.028,-.03,.009);b.box('m',BRASS,0,.059,.008,.01,.006,.06,0,.35);for(const x of[-.02,.02]){b.pro('m',DARK,[[-.052,.052],[-.036,.078],[-.02,.072],[-.02,.05]],.01,.002,x)}
  for(const x of[-.024,.024]){b.tube('m',BLUE,x,.045,.072,.33,.0235,12);b.tube('m',BRASS,x,.045,.31,.338,.0275,12);b.tube('r',BLACK,x,.045,.332,.3395,.0175,10);b.tube('m',RUST,x,.045,.19,.202,.0245,12)}
  b.box('m',DARK,0,.069,-.2,.012,.006,.25).sph('g',YEL,0,.075,-.315,.0065);
  b.pro('r',WOOD2,[[.042,.0],[.2,.008],[.2,.028],[.042,.028]],.07,.012);b.wrap(RED,0,.04,.105,.135,.05,3,.62);
  return[[0,.045,-.345],[.04,.06,-.05],[0,.012,-.14]]},
 shotgun(b){grip(b,WOOD);guard(b);
  b.pro('r',WOOD,[[-.044,.04],[-.044,.002],[-.13,-.012],[-.29,-.066],[-.31,-.06],[-.31,.028],[-.27,.042],[-.12,.038]],.04,.01);b.rb('r',BLACK,0,-.017,.318,.044,.1,.022,.008,.04);b.wrap(TAPE,0,.006,-.16,-.115,.03,3,.75);
  b.rb('m',STEEL,0,.04,-.03,.054,.078,.17,.012);b.box('r',BLACK,.028,.052,-.035,.002,.026,.06);b.pin('m',BRASS,.029,.052,-.06,.008,.006);b.screw(.028,.018,.02);b.screw(.028,.018,-.08);
  b.tube('m',BLUE,0,.062,.11,.56,.02,12).tube('m',BRASS,0,.062,.54,.572,.026,12).tube('r',BLACK,0,.062,.565,.574,.015);
  b.tube('m',DARK,0,.022,.11,.48,.018,10).tube('m',BRASS,0,.022,.478,.498,.021,10);b.box('m',DARK,0,.04,-.47,.018,.06,.022);
  b.pro('r',WOOD2,[[.21,-.012],[.35,-.006],[.355,.036],[.21,.036]],.062,.012);for(let i=0;i<6;i++)b.rb('r',WOOD2,0,.008,-.225-i*.022,.069,.034,.01,.004);
  b.sph('g',YEL,0,.09,-.555,.0065);b.box('m',DARK,0,.086,.02,.022,.012,.012);
  for(let i=0;i<4;i++){b.pin('r',RED,-.034,.052,-.075+i*.03,.011,.012,9);b.pin('m',BRASS,-.043,.052,-.075+i*.03,.012,.007,9)}b.box('r',BLACK,-.029,.052,-.03,.006,.012,.13);
  return[[0,.062,-.59],[.035,.06,-.03],[0,.01,-.28]]},
 smg(b){grip(b,BLACK);guard(b);
  b.tube('m',STEEL,0,.045,-.07,.17,.038,14).tube('m',BRIGHT,0,.045,-.09,-.07,.03,12).tube('r',BLACK,0,.045,-.096,-.09,.014,8);b.rb('m',DARK,0,.01,-.03,.036,.03,.14,.006);
  b.tube('m',BLUE,0,.045,.17,.3,.024,10);for(let i=0;i<4;i++)b.tube('m',STEEL,0,.045,.18+i*.028,.196+i*.028,.031,12);for(let i=0;i<4;i++)for(const s of[-1,1])b.sph('r',BLACK,s*.023,.045,-.208-i*.028,.006);
  b.tube('m',DARK,0,.045,.3,.34,.018).tube('r',BLACK,0,.045,.335,.343,.011);
  // the pan magazine underneath
  b.pin('m',OLIVE,0,-.038,-.11,.072,.046,20);b.pin('m',STEEL,0,-.038,-.11,.05,.052,16);b.pin('m',BRIGHT,0,-.038,-.11,.014,.062,8);for(let i=0;i<6;i++){const a=i*PI/3;b.pin('r',BLACK,.027,-.038+sin(a)*.033,-.11+cos(a)*.033,.008,.002,7)}
  b.pro('m',DARK,[[-.07,.02],[-.09,.02],[-.17,.016],[-.17,-.022],[-.152,-.022],[-.152,-.0],[-.09,.0],[-.07,.0]],.014,.003);b.wrap(TAPE,0,.01,-.145,-.1,.014,3);
  b.pin('m',BRIGHT,.042,.06,-.02,.007,.026);b.box('r',BLACK,.037,.045,-.06,.004,.018,.06);b.box('m',DARK,0,.094,.05,.008,.028,.012).ring('m',DARK,0,.108,-.29,.011,.0032,0,0,0);b.box('m',DARK,0,.085,-.29,.006,.02,.01);b.screw(.037,.03,-.09);
  return[[0,.045,-.36],[.045,.06,-.03],[0,.005,-.23]]},
 rifle(b){grip(b,WOOD2,BLACK);guard(b,.03);
  b.pro('r',WOOD,[[-.046,.046],[-.046,.008],[-.11,.0],[-.28,-.064],[-.305,-.058],[-.3,.03],[-.11,.046]],.034,.01);b.rb('m',DARK,0,-.015,.308,.038,.095,.014,.004,.05);b.screw(.018,-.005,.24,.007);
  b.pro('m',STEEL,[[-.055,.008],[.17,.008],[.17,.052],[.14,.078],[-.05,.072]],.044,.006);b.pro('m',DARK,[[-.05,.072],[.13,.077],[.12,.092],[-.04,.09]],.036,.012);
  b.pro('m',OLIVE,[[.055,.012],[.11,.012],[.128,-.05],[.165,-.108],[.212,-.142],[.182,-.165],[.132,-.13],[.09,-.066],[.066,-.02]],.03,.006);for(let i=0;i<3;i++)b.box('m',DARK,0,-.035-i*.032,-.105-i*.024-i*i*.008,.033,.005,.038,-.5-i*.18);
  b.pro('r',WOOD,[[.17,.006],[.31,.012],[.31,.052],[.17,.05]],.05,.012);b.pro('r',WOOD2,[[.175,.058],[.3,.062],[.3,.085],[.175,.085]],.036,.01);for(const f of[.19,.29])b.rb('m',DARK,0,.046,-f,.055,.082,.014,.006);
  b.tube('m',BLUE,0,.043,.31,.52,.0135,10).tube('m',BLUE,0,.07,.31,.42,.009,8).rb('m',DARK,0,.062,-.425,.028,.05,.028,.006);b.tube('m',STEEL,0,.043,.52,.57,.02,10);for(const s of[-1,1])b.box('r',BLACK,s*.019,.043,-.545,.004,.008,.022);b.tube('r',BLACK,0,.043,.567,.573,.01);
  b.ring('m',DARK,0,.1,-.425,.012,.0035);b.box('m',DARK,0,.099,-.13,.022,.018,.02);b.pin('m',BRIGHT,.03,.062,-.02,.0065,.028);b.box('r',BLACK,.0228,.05,-.08,.002,.02,.07);b.screw(.023,.022,-.01);
  return[[0,.043,-.59],[.035,.07,-.06],[0,.01,-.24]]},
 sniper(b){guard(b,.03);
  b.pro('r',WOOD,[[-.05,-.108],[-.004,-.098],[.016,-.028],[.09,-.006],[.33,.004],[.335,.038],[-.02,.04],[-.09,.03],[-.14,.04],[-.29,.038],[-.32,.02],[-.315,-.085],[-.29,-.092],[-.13,-.02],[-.06,-.012],[-.04,-.034]],.042,.012);
  b.rb('r',BLACK,0,-.025,.325,.046,.12,.022,.008);b.wrap(CLOTH,0,.012,-.11,-.065,.03,4,.8);b.screw(.022,-.03,.25,.007);b.screw(.022,.018,-.2,.007);
  b.tube('m',STEEL,0,.052,-.07,.14,.024,12);b.tube('m',BLUE,0,.052,.14,.68,.019,10,.013);b.tube('m',BRASS,0,.052,.66,.72,.022,10);b.tube('r',BLACK,0,.052,.715,.723,.01);for(const f of[.3,.36])b.tube('m',BRASS,0,.04,f,f+.014,.027,10);
  // bolt
  b.pin('m',BRIGHT,.038,.056,.02,.007,.034,8).sph('r',BLACK,.062,.047,.02,.015);
  // the big brass scope
  b.tube('m',BRASS,0,.12,-.08,.17,.018,14);b.tube('m',BRASS,0,.12,.17,.24,.018,14,.03);b.tube('m',DARK,0,.12,.235,.26,.033,14);b.tube('m',DARK,0,.12,-.12,-.08, .025,14);b.tube('g','#3fa8ff',0,.12,.255,.262,.027,14);b.tube('g','#1a3550',0,.12,-.123,-.118, .018,12);
  b.cy('m',DARK,0,.148,-.06,.012,.012,.022,9);b.pin('m',DARK,.028,.12,-.06,.012,.016,9);for(const f of[-.02,.13]){b.tube('m',DARK,0,.12,f,f+.022,.022,12);b.box('m',DARK,0,.087,-f-.011,.016,.038,.018)}
  b.tube('m',DARK,0,.008,.3,.36,.008,6);for(const s of[-1,1])b.put('m',DARK,new V.CylinderGeometry(.006,.006,.2,6),s*.022,-.008,-.44,PI/2-.04,s*.06);
  return[[0,.052,-.745],[.045,.065,-.01],[0,.006,-.22]]},
 mounted(b){for(const x of[-.055,.055]){b.cy('r',BLACK,x,-.04,.018,.02,.02,.12,10);b.cy('m',BRASS,x,.026,.018,.024,.024,.012,10);b.cy('m',BRASS,x,-.104,.018,.024,.024,.012,10)}
  b.rb('m',DARK,0,.03,-.008,.15,.022,.03,.006);b.rb('m',BRIGHT,0,.03,.012,.016,.04,.012,.004);
  b.rb('m',OLIVE,0,.05,-.19,.11,.11,.34,.018);b.rb('m',DARK,0,.112,-.2,.09,.02,.26,.008);for(let i=0;i<4;i++)for(const s of[-1,1])b.pin('m',BRIGHT,s*.056,.05,-.07-i*.08,.009,.006,7);
  b.tube('m',STEEL,0,.062,.36,.62,.042,14);for(let i=0;i<6;i++)b.tube('m',DARK,0,.062,.385+i*.038,.402+i*.038,.051,14);b.tube('m',BLUE,0,.062,.62,.84,.022,10);b.tube('m',BRASS,0,.062,.82,.885,.033,12,.042);b.tube('r',BLACK,0,.062,.88,.888,.024);
  // shield plates with a gap for the barrel
  for(const s of[-1,1]){b.pro('m',RUST,[[0,-.09],[.022,-.09],[.022,.16],[0,.2]],.15,.004,s*.135,0,-.35);for(const[y,x]of[[.17,.075],[-.065,.075],[.17,.19],[-.065,.19]])b.sph('m',BRIGHT,s*x,y,-.348,.01);b.box('g',YEL,s*.135,.02,-.347,.13,.016,.004,0,0,s*.5)}
  // ammo box and belt
  b.rb('m',OLIVE,-.14,.0,-.14,.11,.13,.18,.012);b.box('g',YEL,-.197,.0,-.14,.003,.03,.1);b.rb('m',DARK,-.14,.072,-.14,.115,.016,.185,.005);for(let i=0;i<8;i++){const t=i/7,x=-.13+t*.085,y=.085+sin(t*PI)*.035+t*.012;b.tube('m',BRASS,x,y,.1,.17,.0095,7);b.tube('m',RUST,x,y,.17,.192,.0095,7,.003)}
  b.pin('m',BRIGHT,.075,.06,-.12,.008,.04).sph('r',BLACK,.098,.06,-.12,.016);b.box('m',DARK,0,.14,-.06,.05,.02,.012).box('m',DARK,0,.15,-.34,.008,.06,.012);b.cy('m',DARK,0,-.04,-.22,.028,.022,.09,10);
  for(const k in b.a)for(const g of b.a[k])g.translate(-.055,0,0);return[[-.055,.062,-.9],[.015,.07,-.14],[-.11,-.04,.018]]},
 bat(b){b.tube('r',BLACK,0,0,-.09,-.066,.032,10,.028);b.tube('r',WOOD,0,0,-.07,.17,.019,10,.021);b.wrap(TAPE,0,0,-.062,.11,.0225,9);
  b.tube('r',WOOD,0,0,.17,.42,.021,14,.052);b.tube('r',WOOD,0,0,.42,.62,.052,14,.06);b.sph('r',WOOD,0,0,-.62,.06,1,1,.55);
  for(const f of[.43,.45])b.tube('r',WOOD2,0,0,f,f+.008,.0555,14);b.wrap(RED,0,0,.3,.34,.038,2);
  const nail=(f,a)=>{const r=.056,x=cos(a),y=sin(a);b.put('m',BRIGHT,new V.CylinderGeometry(.0045,.0045,.06,6),x*(r+.022),y*(r+.022),-f,0,0,a-PI/2);b.put('m',BRIGHT,new V.ConeGeometry(.0065,.022,6),x*(r+.062),y*(r+.062),-f,0,0,a-PI/2)};
  nail(.49,1.4);nail(.53,3.3);nail(.575,.2);nail(.55,2.2);nail(.6,4.6);nail(.5,5.4);for(const f of[.47,.59])b.tube('m',STEEL,0,0,f,f+.014,.0615,14);
  return[[0,0,-.66],[0,0,0],null]},
 machete(b){b.pro('r',BLACK,[[-.07,-.028],[.075,-.022],[.075,.022],[-.05,.02],[-.078,.03],[-.085,-.02]],.036,.01);b.wrap(CLOTH,0,-.001,-.05,.05,.026,6,.8);for(const f of[-.06,.062])b.screw(.019,0,-f,.008);
  b.ring('r',RED,0,-.045,.088,.02,.004,0,PI/2);b.rb('m',BRASS,0,0,-.084,.05,.085,.018,.006);
  b.pro('m',STEEL,[[.09,-.026],[.26,-.038],[.42,-.062],[.5,-.05],[.545,.0],[.555,.07],[.515,.045],[.47,.04],[.45,.022],[.09,.022]],.011,.002);
  b.pro('m',BRIGHT,[[.1,-.028],[.26,-.04],[.42,-.064],[.5,-.052],[.548,.0],[.53,-.002],[.49,-.038],[.42,-.048],[.26,-.026],[.1,-.014]],.014,.0055);
  b.box('m',DARK,0,.01,-.27,.0125,.008,.3);for(const[f,y]of[[.2,-.004],[.32,-.012],[.47,.0]])b.pin('r',BLACK,0,y,-f,.008,.0122,8);b.box('m',RUST,0,.0,-.14,.0115,.026,.035,.4);
  return[[0,0,-.56],[0,0,0],null]},
 wrench(b){b.pro('m',RED,[[-.085,-.028],[.27,-.02],[.27,.02],[-.085,.028]],.026,.007);b.wrap(BLACK,0,0,-.07,.06,.028,6,.62);b.ring('m',DARK,0,0,.108,.026,.01,0,PI/2);
  b.box('m',DARK,0,0,-.17,.028,.018,.14);
  // the heavy head: fixed hook jaw and sliding lower jaw
  b.pro('m',STEEL,[[.265,-.028],[.335,-.03],[.335,.075],[.43,.092],[.438,.132],[.39,.15],[.29,.122],[.27,.04]],.038,.007);b.pro('m',DARK,[[.355,-.042],[.41,-.042],[.414,.042],[.385,.052],[.355,.042]],.034,.006);
  for(let i=0;i<4;i++){b.pro('m',BRIGHT,[[.338+i*.022,.082],[.348+i*.022,.066],[.358+i*.022,.086]],.034,.001);b.pro('m',BRIGHT,[[.356+i*.013,.048],[.362+i*.013,.064],[.368+i*.013,.048]],.03,.001)}
  b.pin('m',BRASS,0,-.012,-.3,.026,.046,12);for(let i=0;i<7;i++)b.box('r',BLACK,0,-.012+sin(i*.9)*.027,-.3+cos(i*.9)*.027,.048,.005,.005,i*.9);b.screw(.02,.02,-.29,.01);
  return[[0,.08,-.44],[0,0,0],null]},
 molotov(b){const g='#2f7a3a';b.cy('m',g,0,-.02,.0,.048,.048,.15,14);b.cy('m',g,0,.072,.0,.048,.02,.036,14);b.cy('m',g,0,.118,.0,.019,.019,.058,10);b.ring('m',g,0,.148,0,.019,.005,PI/2);b.cy('m','#1d5427',0,-.1,0,.043,.048,.012,14);
  b.put('r',CLOTH,new V.CylinderGeometry(.0495,.0495,.066,14,1,true),0,-.028,0);b.put('g',RED,new V.CylinderGeometry(.0502,.0502,.016,14,1,true),0,-.012,0);b.pro('g',YEL,[[-.012,-.056],[.012,-.056],[.016,-.04],[0,-.02],[-.016,-.04]],.002,0,.0505);
  b.cy('r',CLOTH,0,.165,0,.02,.027,.032,8);b.rb('r',CLOTH,.022,.175,.006,.045,.016,.026,.006,0,.3,-.55);b.rb('r','#b8a880',.048,.145,.01,.014,.06,.022,.005,0,.4,.35);b.rb('r',CLOTH,-.012,.19,-.004,.022,.04,.018,.006,.2,0,.3);
  b.sph('x','#ff8a1e',-.018,.212,-.006,.013,.8,1.5,.8);b.sph('x','#ffd050',.012,.198,.006,.009,1,1.4,1);b.box('r',BLACK,0,.03,.0,.1,.012,.004);
  return[[0,.2,0],[0,0,0],null]},
 pipebomb(b){b.cy('m',STEEL,0,0,0,.038,.038,.2,14);for(const s of[-1,1]){b.cy('m',RUST,0,s*.108,0,.047,.047,.036,8);b.cy('m',DARK,0,s*.13,0,.02,.02,.012,8);b.cy('m',BRIGHT,0,s*.086,0,.041,.041,.01,14)}
  b.put('r',BLACK,new V.CylinderGeometry(.041,.041,.032,14,1,true),0,.035,0);b.put('r',BLACK,new V.CylinderGeometry(.041,.041,.026,14,1,true),0,-.05,0);
  b.rb('g',RED,0,-.006,.047,.05,.058,.026,.006);b.box('x','#ff2a10',.012,.008,.062,.009,.009,.004);b.box('r',BLACK,-.006,-.016,.061,.026,.012,.003);
  for(const[c,x]of[[YEL,-.02],[SKY,.018]]){b.ring('g',c,x,.06,.038,.042,.0045,0,PI/2,0,PI,10)}
  b.put('r',CLOTH,new V.TorusGeometry(.032,.005,5,10,PI*.9),.032,.138,0);b.sph('x','#ffb030',.064,.142,0,.01);
  return[[0,.17,0],[0,0,0],null]}};
const gunC={};
export function gunMesh(id){if(!GUNS[id])id='pistol';let c=gunC[id];if(!c){const b=new B(),r=GUNS[id](b);c=gunC[id]={geo:b.geo(),r}}
 const g=group(c.geo,GUN),[mz,ej,h2]=c.r,v=a=>a&&new V.Vector3(...a);g.userData={muzzle:v(mz),eject:v(ej),hand2:v(h2)};g.clone=()=>gunMesh(id);return g}

// ---- things lying about ----  stand on y 0, a bit oversized so they read in the dark
const lid=(b,x,y,z,r,col)=>b.cy('m',col,x,y,z,r,r,.014,14).ring('m',BRIGHT,x,y+.007,z,r*.92,.005,PI/2);
const cross=(b,c,col,x,y,z,s,flat)=>{if(flat){b.box(c,col,x,y,z,s,.006,s*.32);b.box(c,col,x,y+.001,z,s*.32,.006,s)}else{b.box(c,col,x,y,z,s,s*.32,.006);b.box(c,col,x,y,z+.001,s*.32,s,.006)}};
const round=(b,x,y,z,r,h,tip,shell)=>{b.cy('m',BRASS,x,y+.01,z,r*1.12,r*1.12,.02,9);if(shell){b.cy('g',RED,x,y+h*.5+.012,z,r,r,h,9);b.cy('m',BRASS,x,y+.03,z,r*1.04,r*1.04,.024,9);b.cy('r',BLACK,x,y+h+.014,z,r*.6,r*.6,.004,8)}else{b.cy('m',BRASS,x,y+h*.5+.01,z,r,r,h,9);b.cy('m',tip,x,y+h+.01+r,z,r*.85,.002,r*2.2,9)}};
const tin=(b,x,y,z,col,r=.085,h=.17)=>{b.cy('m',STEEL,x,y+h/2,z,r,r,h,16);b.put('g',col,new V.CylinderGeometry(r*1.02,r*1.02,h*.68,16,1,true),x,y+h/2,z);b.put('r',CLOTH,new V.CylinderGeometry(r*1.03,r*1.03,h*.2,16,1,true),x,y+h/2,z);lid(b,x,y+h,z,r,STEEL);b.ring('m',BRIGHT,x,y+.006,z,r*.95,.006,PI/2);b.ring('m',DARK,x+.012,y+h+.012,z,.022,.005,PI/2)};
const PROPS={
 can(b){b.rb('g','#c0281a',0,.2,0,.17,.4,.32,.035);for(const s of[-1,1]){b.box('r','#7a140c',s*.087,.2,0,.006,.34,.035,.68);b.box('r','#7a140c',s*.087,.2,0,.006,.34,.035,-.68);b.box('g',YEL,s*.089,.09,0,.004,.06,.2)}
  for(const z of[-.075,.01,.095])b.box('m',RED,0,.425,z,.035,.06,.022);b.rb('m',RED,0,.46,.01,.04,.022,.2,.008);b.cy('m',BRIGHT,0,.43,-.11,.035,.035,.07,10,-.35);b.cy('m',BLACK,0,.47,-.124,.044,.044,.028,10,-.35);b.ring('r',BLACK,0,.445,-.08,.05,.005,0,PI/2,0,PI)},
 scrap(b){b.rb('m',RUST,-.04,.03,0,.34,.035,.24,.008,0,.3,.06);b.rb('m',STEEL,.05,.075,.02,.24,.022,.17,.006,.12,-.5,-.2);b.pin('m',BRIGHT,.02,.12,-.05,.026,.36,10);b.put('m',DARK,new V.CylinderGeometry(.026,.026,.02,10),.2,.12,-.05,0,0,PI/2);
  b.ring('m',BRIGHT,-.09,.14,.04,.072,.022,1.2,.3,0);for(let i=0;i<8;i++){const a=i*PI/4;b.box('m',BRIGHT,-.09+cos(a)*.095,.14+sin(a)*.034,.04+sin(a)*.088,.03,.02,.028,1.2,.3,a)}
  b.box('g',YEL,.08,.092,.05,.1,.008,.028,.12,-.5,-.2);b.box('r',BLACK,.05,.095,.05,.02,.009,.029,.12,-.5,-.2);b.ring('m',RUST,.1,.07,.1,.04,.012,PI/2,.2,0,PI*1.5)},
 cloth(b){const c=['#e8dcbc','#c8553a','#e8dcbc','#5a86a8'];for(let i=0;i<4;i++){b.rb('g',c[i],(i%2)*.016-.008,.028+i*.048,0,.3-i*.022,.046,.22-i*.014,.022,0,(i%3-1)*.18,0);for(const x of[-.07,.07])b.box('r',CLOTH,x,.053+i*.048,0,.012,.002,.2-i*.014,0,(i%3-1)*.18)}b.rb('r','#3a2a1a',0,.11,0,.045,.215,.235,.008);b.ring('r',TAPE,.02,.225,0,.03,.006,PI/2)},
 wire(b){for(const s of[-1,1]){b.cy('r',WOOD,0,.1+s*.085,0,.135,.135,.028,18);b.ring('r',WOOD2,0,.1+s*.1,0,.085,.008,PI/2)}b.cy('r',WOOD2,0,.1,0,.05,.05,.16,10);for(let i=0;i<6;i++)b.ring('g',i%2?'#e07b1c':'#c4601a',0,.047+i*.022,0,.095+(i%2)*.006,.0125,PI/2,0,0,PI*2,20);b.ring('g','#e07b1c',.16,.02,.03,.06,.01,PI/2,0,0,PI*1.4);b.cy('m',BRIGHT,0,.205,0,.016,.016,.02,8)},
 powder(b){b.cy('r','#a9301f',0,.13,0,.12,.13,.26,16);for(const y of[.035,.225])b.ring('m',DARK,0,y,0,.127,.012,PI/2,0,0,PI*2,18);b.cy('r',WOOD,0,.263,0,.108,.108,.012,16);b.put('g',CLOTH,new V.CylinderGeometry(.129,.131,.11,16,1,true),0,.13,0);
  b.pro('g',BLACK,[[-.045,.095],[.045,.095],[.055,.13],[.02,.13],[.01,.175],[-.005,.135],[-.028,.16],[-.028,.13],[-.055,.13]],.004,0,.133);b.cy('r',BLACK,.03,.29,0,.018,.022,.045,8);b.ring('r',CLOTH,.06,.3,0,.035,.006,0,0,0,PI)},
 chem(b){const g='#22c46a';b.rb('g',g,0,.13,0,.18,.26,.13,.045);b.rb('g',g,0,.275,0,.11,.05,.085,.022);b.cy('g',g,0,.32,0,.03,.03,.05,10);b.cy('m',BRIGHT,0,.358,0,.038,.038,.03,10);b.put('r',WHITE,new V.BoxGeometry(.13,.11,.134),0,.12,0);
  for(const s of[-1,1]){b.sph('g','#d23a1e',0,.108,s*.069,.028,1,1,.12);b.put('g','#d23a1e',new V.ConeGeometry(.026,.045,10).scale(1,1,.12),0,.142,s*.069)}b.ring('m',STEEL,.09,.19,0,.038,.008,0,0,-PI/2,PI)},
 part(b){b.cy('m',STEEL,0,.09,0,.11,.11,.18,16);for(let i=0;i<5;i++)b.cy('m',DARK,0,.04+i*.026,0,.135,.135,.008,16);b.cy('g',YEL,0,.2,0,.075,.065,.045,14);b.cy('m',BRIGHT,0,.24,0,.028,.028,.05,8);b.cy('r',WHITE,0,.285,0,.018,.018,.045,8);b.cy('m',BRASS,0,.315,0,.012,.012,.018,8);
  b.ring('m',BRIGHT,-.15,.075,0,.055,.02,0,0,0,PI*2,14);b.pin('m',BRIGHT,-.11,.075,0,.014,.08);for(let i=0;i<6;i++){const a=i*PI/3;b.cy('m',BRASS,cos(a)*.092,.186,sin(a)*.092,.012,.012,.016,6)}b.ring('r',BLACK,.1,.19,.0,.075,.014,0,0,-.4,PI*1.2)},
 tyre(b){b.ring('r','#1b1b1e',0,.095,0,.26,.095,PI/2,0,0,PI*2,28);for(let i=0;i<22;i++){const a=i*PI*2/22;b.box('r',BLACK,cos(a)*.352,.095,sin(a)*.352,.024,.14,.052,0,-a)}
  b.cy('m','#d8a21c',0,.095,0,.17,.17,.11,20);b.ring('m',BRIGHT,0,.152,0,.165,.014,PI/2,0,0,PI*2,20);b.cy('m',DARK,0,.155,0,.055,.05,.02,12);for(let i=0;i<5;i++){const a=i*PI*.4;b.cy('r',BLACK,cos(a)*.11,.152,sin(a)*.11,.03,.03,.006,10);b.cy('m',BRIGHT,cos(a+.6)*.045,.172,sin(a+.6)*.045,.01,.01,.018,6)}b.ring('g',WHITE,0,.186,0,.27,.006,PI/2,0,0,PI*2,28)},
 medkit(b){b.rb('g','#d42a20',0,.1,0,.4,.2,.27,.04);b.rb('r','#8c140e',0,.14,0,.41,.016,.28,.007);b.cy('g',WHITE,0,.203,0,.092,.092,.008,20);cross(b,'g','#e0241a',0,.21,0,.13,true);cross(b,'g',WHITE,0,.085,.138,.085);
  for(const x of[-.13,.13]){b.rb('m',BRIGHT,x,.135,.138,.04,.05,.012,.004);b.box('r',BLACK,x,.135,.146,.014,.022,.004)}b.ring('r',BLACK,0,.2,-.09,.07,.014,0,0,0,PI);for(const x of[-.195,.195])for(const z of[-.128,.128])b.sph('m',BRIGHT,x,.19,z,.014)},
 bandage(b){for(const[x,y,z,r]of[[-.075,.075,0,.075],[.085,.062,.03,.062]]){b.cy('g','#f2ecd8',x,y,z,r,r,.13,16,PI/2,0,0);b.put('r','#cbbf9c',new V.TorusGeometry(r*.6,.004,4,16),x,y,z+.066);b.put('r','#cbbf9c',new V.TorusGeometry(r*.3,.004,4,12),x,y,z+.066);b.put('g','#d8281c',new V.CylinderGeometry(r*1.02,r*1.02,.038,16,1,true),x,y,z,PI/2)}
  b.rb('g','#f2ecd8',.02,.008,.11,.24,.01,.075,.003,0,-.35,0);cross(b,'g','#d8281c',-.075,.153,0,.07,true)},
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
 water(b){const g='#2f9be8';b.rb('g',g,0,.17,0,.2,.34,.2,.06);for(const y of[.07,.26])b.ring('g','#1c6cb0',0,y,0,.108,.01,PI/2,0,0,PI*2,4*5);b.cy('g',g,0,.355,0,.075,.032,.05,14);b.cy('m',WHITE,0,.4,0,.038,.038,.045,10);b.put('r',WHITE,new V.BoxGeometry(.204,.09,.204),0,.165,0);
  for(const s of[-1,1]){b.sph('g',g,0,.152,s*.104,.024,1,1,.15);b.put('g',g,new V.ConeGeometry(.022,.04,10).scale(1,1,.15),0,.183,s*.104)}},
 tool(b){b.rb('g','#d8611c',0,.085,0,.42,.15,.19,.02);b.pro('m','#a8410e',[[-.095,.16],[.095,.16],[.05,.2],[-.05,.2]],.42,.006);for(const x of[-.14,.14])b.rb('m',BRIGHT,x,.15,.097,.038,.05,.012,.004);b.box('r',BLACK,0,.05,.097,.34,.022,.004);
  for(const s of[-1,1])b.cy('m',DARK,s*.12,.225,0,.012,.012,.07,8);b.pin('r',BLACK,0,.262,0,.022,.27,10);b.rb('m',STEEL,.02,.012,.14,.3,.022,.035,.006,0,.12,0);b.ring('m',STEEL,.19,.012,.12,.032,.013,PI/2,0,.4,PI*1.5);b.pin('g',YEL,-.18,.02,.156,.018,.09)},
 key(b){b.ring('g',YEL,0,.014,0,.055,.015,PI/2);b.rb('g',YEL,.14,.014,0,.17,.022,.026,.006);for(const[x,l]of[[.155,.045],[.19,.03],[.218,.05]])b.box('g',YEL,x,.014,.012+l/2,.02,.02,l);
  b.ring('m',BRIGHT,-.07,.012,0,.035,.006,PI/2);b.rb('g',RED,-.15,.012,.03,.1,.018,.055,.014,0,.5,0);b.cy('g',WHITE,-.155,.022,.033,.014,.014,.004,9)}};
const propC={};
export function propMesh(id){if(!PROPS[id])id='scrap';let c=propC[id];if(!c){const b=new B();PROPS[id](b);c=propC[id]=b.geo()}const g=group(c,PROP);g.clone=()=>propMesh(id);return g}

let heap;
export function scrapPile(){if(!heap){const b=new B(),r=(i,k)=>h3(i,k,7),cols=[RUST,STEEL,'#6d3a22',BLUE,OLIVE,'#7a2a1c'];
  for(let i=0;i<22;i++){const a=r(i,1)*6.3,d=r(i,2)*.55,y=.03+(1-d/.6)*r(i,3)*.3;b.rb('m',cols[i%6],cos(a)*d,y,sin(a)*d,.14+r(i,4)*.3,.015+r(i,5)*.025,.09+r(i,6)*.2,.006,(r(i,7)-.5)*1.1,r(i,8)*6,(r(i,9)-.5)*1.1)}
  for(let i=0;i<6;i++)b.pin('m',i%2?BRIGHT:RUST,(r(i,11)-.5)*.6,.12+r(i,12)*.22,(r(i,13)-.5)*.6,.02+r(i,14)*.014,.4+r(i,15)*.3,9);
  b.ring('r','#1b1b1e',.25,.2,.1,.2,.075,1.15,.4,0,PI*2,22).cy('m','#d8a21c',.25,.2,.1,.12,.12,.05,14,1.15-PI/2,.4);b.ring('m',BRIGHT,-.22,.28,-.05,.12,.035,.4,.3,0,PI*2,16);b.box('g',YEL,-.1,.3,.2,.28,.02,.08,.3,.6,.2);heap=b.geo()}
 return group(heap,PROP)}
