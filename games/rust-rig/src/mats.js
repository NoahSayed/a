// Surfaces. Real photos (CC0, see assets/CREDITS.md) are mixed with paint, rust, dirt and wear on the graphics card while loading.
import {V, G, rng, floor, sin, cos, PI} from './core.js';
import {ren, U, pass, FV, HASH, COVER} from './stage.js';
import * as WD from './world.js';
import sand from '../assets/sand.webp';
import gravel from '../assets/gravel.webp';
import moss from '../assets/moss.webp';
import snow from '../assets/snow.webp';
import rock from '../assets/rock.webp';
import cracks from '../assets/cracks.webp';
import bark from '../assets/bark.webp';
import planks from '../assets/planks.webp';
import siding from '../assets/siding.webp';
import wood from '../assets/wood.webp';
import concrete from '../assets/concrete.webp';
import stain from '../assets/stain.webp';
import brick from '../assets/brick.webp';
import brick2 from '../assets/brick2.webp';
import tiles from '../assets/tiles.webp';
import green from '../assets/green.webp';
import plate from '../assets/plate.webp';
import leather from '../assets/leather.webp';
import corr from '../assets/corr.webp';
import stone from '../assets/stone.webp';
const R = rng(9),
 SRC = {sand, gravel, moss, snow, rock, cracks, bark, planks, siding, wood, concrete, stain, brick, brick2, tiles, green, plate, leather},
 PH = Object.keys(SRC),
 mean = PH.map(() => new V.Vector3(0.5, 0.5, 0.5)),
 PS = 1024;
export const loadPic = src =>
 new Promise((ok, no) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = no;
  i.src = src;
 });
// one photo by name, decoded once
const ONE = {};
export const photo = k => (ONE[k] ??= loadPic(SRC[k] || {corr, stone}[k]));
// ---- the mixer ----
const BAKE = `precision highp sampler2DArray;uniform sampler2DArray P;uniform sampler2D tN;varying vec2 u;
uniform vec4 la,lb,sf,ms,ht,x1;uniform vec3 c1,c2,c3,mA,mB;uniform int pat;uniform float e;${HASH}
float lum(vec3 c){return dot(c,vec3(.3,.6,.1));}
vec3 ph(float l,vec2 p){return texture(P,vec3(p,l)).rgb;}
vec2 cell(vec2 p,float n){vec2 i=floor(p*n),f=fract(p*n);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y),q=mod(i+o,n);vec2 r=o+vec2(hs(q+3.1),hs(q+17.7))-f;float d=dot(r,r);if(d<a){b=a;a=d;}else b=min(b,d);}return sqrt(vec2(a,b));}
void surf(vec2 p,out vec3 c,out float h,out float ro,out float me){
 vec4 n=texture2D(tN,p*ms.w),n2=texture2D(tN,p*3.+.37);
 vec3 A=la.x<0.?vec3(1.):ph(la.x,p*la.y)/mA;float a=lum(A);A=mix(vec3(a),A,la.z);
 vec3 B=lb.x<0.?vec3(1.):ph(lb.x,p*lb.y)/mB;float b=lum(B);B=mix(vec3(b),B,lb.z);
 float m1=smoothstep(.25,.75,n.r+(n2.g-.5)*.5);c=mix(c1,c2,m1)*mix(vec3(1.),A,la.w);
 float nb=mix(n.g*.55+n2.r*.3+n2.b*.15,texture2D(tN,vec2(p.x*9.,p.y+.3)).g*.6+n.r*.4,x1.z)+(1.-min(a,1.6))*.12;
 float m=smoothstep(ms.x-ms.y,ms.x+ms.y,nb);vec3 cb=c3*mix(vec3(1.),B,lb.w);
 h=(a-1.)*ht.x;ro=sf.x+(n2.a-.5)*sf.w+(1.-a)*.12;me=sf.z;
 float rim=m*(1.-m)*4.;c=mix(c,cb,m);h=mix(h,(b-1.)*ht.y-ht.z,m);ro=mix(ro,sf.y+(b-1.)*.1,m);me*=1.-m*.85;c*=1.-rim*.25;
 if(pat==1){vec2 q=abs(fract(p*x1.x)-.5);float g=smoothstep(.485,.495,max(q.x,q.y));vec2 id=floor(p*x1.x);c*=(1.-g*.7)*(.82+.36*hs(id));h-=g*.03;ro=mix(ro,.95,g);}
 if(pat==2){float w=sin(p.x*x1.x*6.2832);h+=w*x1.y;c*=.8+.2*w;}
 if(pat==3){float q=0.;for(int i=0;i<5;i++){float an=float(i)*1.26+.3;vec2 dv=vec2(floor(cos(an)*7.+.5),floor(sin(an)*7.+.5));float t=dot(p,dv);float l=abs(fract(t*3.+n.r*.08*0.)-.5);float on=step(.63,texture2D(tN,p*2.+float(i)*.21).g);q=max(q,on*(1.-smoothstep(.0,.012,l)));}c*=1.+q*x1.y;ro=clamp(ro-q*.15,.05,1.);h-=q*.003;}
 if(pat==4){vec2 q=p*x1.x;float w=sin(q.x*6.2832)*sin(q.y*6.2832+3.14159*mod(floor(q.x*2.),2.));h+=w*x1.y;c*=.85+.2*w;}
 if(pat==5){vec2 d=cell(p+(n2.rg-.5)*.03,5.),d2=cell(p+(n.gr-.5)*.05+.31,3.);float k=(1.-smoothstep(.0,.035,d.y-d.x))*smoothstep(.45,.6,n.b*.5+n.r*.5)+(1.-smoothstep(.0,.03,d2.y-d2.x))*smoothstep(.5,.62,n.g);k=min(k,1.);float st=smoothstep(.55,.95,texture2D(tN,p*9.).a)*.8+smoothstep(.6,1.,texture2D(tN,p*13.+.5).b)*.5;c*=(.75+st*.7)*(1.-k*.8);h+=st*.008-k*.03;ro=mix(ro+st*.04-.03,.98,k);}
 if(pat==6){float q=smoothstep(.1,.5,fract(p.y*x1.x))*smoothstep(1.,.6,fract(p.y*x1.x));h+=q*x1.y;}
 c*=1.-x1.w*smoothstep(.45,.85,texture2D(tN,p*2.+.13).r)*(.6+.4*n2.g);}
void main(){vec3 c,t;float h,hx,hy,ro,me,r2,m2;surf(u,c,h,ro,me);surf(u+vec2(e,0.),t,hx,r2,m2);surf(u+vec2(0.,e),t,hy,r2,m2);vec2 g=vec2(hx-h,hy-h)*ht.w/(e*1024.);vec3 n=normalize(vec3(-g*160.,1.));float ao=clamp(1.+h*6.,.35,1.);c=clamp(c*mix(1.,ao,.6),0.,1.);ro=clamp(ro,.04,1.);`;
const uni = () => ({
 P: {value: null},
 tN: U.tN,
 la: {value: new V.Vector4()},
 lb: {value: new V.Vector4()},
 sf: {value: new V.Vector4()},
 ms: {value: new V.Vector4()},
 ht: {value: new V.Vector4()},
 x1: {value: new V.Vector4()},
 c1: {value: new V.Color()},
 c2: {value: new V.Color()},
 c3: {value: new V.Color()},
 mA: {value: new V.Vector3()},
 mB: {value: new V.Vector3()},
 pat: {value: 0},
 e: {value: 1 / 512},
 wh: {value: 0}
});
const bu = uni(),
 mk = (head, tail) =>
  new V.ShaderMaterial({glslVersion: V.GLSL3, uniforms: bu, depthTest: false, depthWrite: false, vertexShader: FV, fragmentShader: head + BAKE + tail});
const bm = mk(
  'layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;',
  'o0=vec4(c,1.);o1=vec4(n*.5+.5,1.);o2=vec4(ao,ro,me,1.);}'
 ),
 b1 = mk('uniform int wh;out vec4 o0;', 'o0=wh==0?vec4(c,clamp(h*7.+.5,0.,1.)):vec4(n.xy*.5+.5,ro,ao);}');
const PAT = {none: 0, tile: 1, corr: 2, scratch: 3, tread: 4, asphalt: 5, groove: 6};
const setBake = (a, b, o, size) => {
 const i = PH.indexOf(o.photo),
  j = PH.indexOf(o.photo2);
 bu.la.value.set(i, o.n1 ?? 1, o.keep ?? 0.6, o.mix ?? 1);
 bu.lb.value.set(j, o.n2 ?? 1, o.keep2 ?? 0.6, o.mix2 ?? 1);
 if (i >= 0) bu.mA.value.copy(mean[i]);
 if (j >= 0) bu.mB.value.copy(mean[j]);
 bu.sf.value.set(o.rough ?? 0.92, o.rough2 ?? 0.9, o.metal || 0, o.rv ?? 0.25);
 bu.ms.value.set(o.cut === undefined ? 9 : 0.5 + (o.cut - 0.5) * 1.4, o.soft ?? 0.05, 0, o.s ?? 1);
 bu.ht.value.set(o.h ?? 0.05, o.h2 ?? 0.05, o.step ?? 0, o.bump ?? 1);
 bu.x1.value.set(o.px ?? 4, o.py ?? 0.05, o.streak || 0, o.grime ?? 0.25);
 bu.c1.value.set(a);
 bu.c2.value.set(b);
 bu.c3.value.set(o.c3 || b);
 bu.pat.value = PAT[o.pat] || 0;
 bu.e.value = 1 / size;
};
const jobs = [];
// ---- weather on things: rain darkens and shines, snow lies on top, dust settles ----
const dress = m => {
 m.onBeforeCompile = dressFn;
 return m;
};
function dressFn(s) {
 Object.assign(s.uniforms, {tN: U.tN, uWet: U.wet, cover: U.cover, coverY: U.coverY, cab: U.cab});
 s.vertexShader = s.vertexShader
  .replace('#include <common>', '#include <common>\nvarying vec3 vWP,vOb;')
  .replace(
   '#include <project_vertex>',
   '#include <project_vertex>\n{vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvWP=(modelMatrix*q).xyz;vOb=position;}'
  );
 s.fragmentShader = s.fragmentShader
  .replace('#include <common>', `#include <common>\nvarying vec3 vWP,vOb;uniform sampler2D tN;uniform float uWet;${COVER}`)
  .replace(
   '#include <normal_fragment_maps>',
   `#include <normal_fragment_maps>
{vec3 wn=inverseTransformDirection(normal,viewMatrix);float s=-vWP.z;vec4 q=texture2D(tN,vOb.xz*.13+vOb.y*vec2(.09,.11)),q2=texture2D(tN,vOb.xz*.9+vOb.y*vec2(.7,.83));float op=dry(vWP)?0.:1.;
diffuseColor.rgb*=.8+.4*q.r;roughnessFactor=clamp(roughnessFactor+(q.g-.5)*.16,.04,1.);
float du=(1.-smoothstep(330.,400.,s))*op*smoothstep(.35,.95,wn.y+(q2.r-.5)*.5)*.5*q.b+(smoothstep(1010.,1060.,s))*op*smoothstep(.5,.9,wn.y)*.35*q.g;diffuseColor.rgb=mix(diffuseColor.rgb,s>700.?vec3(.16,.155,.15):vec3(.3,.2,.12),du);roughnessFactor=mix(roughnessFactor,.95,du);metalnessFactor*=1.-du;
float we=uWet*op;diffuseColor.rgb*=1.-.35*we*(1.-metalnessFactor)*(.6+.4*q2.g);roughnessFactor=mix(roughnessFactor,roughnessFactor*mix(.38,.72,smoothstep(.72,.9,roughnessFactor)),we*(.35+.65*q2.a)*smoothstep(-.6,.5,wn.y));
if(s>650.&&s<1045.){vec3 wg=wn;
#ifndef FLAT_SHADED
wg=inverseTransformDirection(normalize(vNormal)*(gl_FrontFacing?1.:-1.),viewMatrix);
#endif
vec4 q4=texture2D(tN,vWP.xz*.31+vWP.y*vec2(.23,.37));float wind_=smoothstep(.6,.95,dot(wg,vec3(.62,.12,.77))+(q4.r-.5)*.55+(q2.g-.5)*.8)*mix(.14,.8,smoothstep(.05,.45,abs(wn.y)));float sn=smoothstep(655.,705.,s)*(1.-smoothstep(1000.,1040.,s))*op*max(wind_,smoothstep(.5,.72,mix(wn.y,wg.y,.75)+(q2.r-.5)*.4+(q.g-.5)*.3));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.6,.66,.74),sn);roughnessFactor=mix(roughnessFactor,.75,sn);metalnessFactor*=1.-sn;{vec4 q3=texture2D(tN,vWP.xz*.55+vWP.y*vec2(.13,-.1));vec3 lump=vec3(q3.r-.5,(q3.b-.5)*.5,q3.g-.5)*1.1;diffuseColor.rgb*=mix(1.,.62+.5*q3.a*smoothstep(-.4,.7,wn.y+lump.x),sn);normal=normalize(mix(mix(normal,nonPerturbedNormal,sn*.8),(viewMatrix*vec4(0.,1.,0.,0.)).xyz,sn*.35)+(viewMatrix*vec4(lump,0.)).xyz*sn*.8);}}
{vec3 nx=dFdx(normal),ny=dFdy(normal);float nv=dot(nx,nx)+dot(ny,ny);roughnessFactor=sqrt(roughnessFactor*roughnessFactor+min(nv*.5,.45));}}`
  );
}
// surface(colour1, colour2, options). Options: photo and photo2 (picture names), keep (0 uses only the light and dark of the photo), n1 n2 (tiles per side), cut and c3 (second layer: where and what colour), streak, step (chip depth), rough rough2 metal, h h2 bump, pat px py, grime, r (repeats per metre), size, side
export function surface(a, b, o = {}) {
 const size = o.size || 512,
  rt = new V.WebGLRenderTarget(size, size, {count: 3, depthBuffer: false, generateMipmaps: true, minFilter: V.LinearMipmapLinearFilter});
 rt.textures.forEach((t, i) => {
  t.wrapS = t.wrapT = V.RepeatWrapping;
  t.repeat.setScalar(o.r || 0.6);
  t.anisotropy = 4;
  t.colorSpace = i ? V.NoColorSpace : V.SRGBColorSpace;
 });
 const m = new V.MeshStandardMaterial({
  map: rt.textures[0],
  normalMap: rt.textures[1],
  roughnessMap: rt.textures[2],
  metalnessMap: rt.textures[2],
  roughness: 1,
  metalness: 1,
  side: o.side || V.FrontSide
 });
 jobs.push(() => {
  setBake(a, b, o, size);
  pass(bm, rt);
 });
 if (G.lookReady) jobs.at(-1)();
 return o.plain ? m : dress(m);
}
const flat = (c, o = {}) => dress(new V.MeshStandardMaterial({color: c, roughness: 0.85, ...o}));
const RUST = {photo2: 'rock', c3: '#6e3a1e', keep2: 0.75, rough2: 0.95, h2: 0.12, step: 0.02},
 metal = (a, b, o = {}) =>
  surface(a, b, {
   photo: 'green',
   keep: 0.25,
   mix: 0.9,
   h: 0.05,
   cut: 0.58,
   soft: 0.035,
   metal: 0.25,
   rough: 0.5,
   rv: 0.3,
   bump: 0.8,
   streak: 0.35,
   grime: 0.45,
   ...RUST,
   ...o
  });
export const M = {
 rust: surface('#6b3a20', '#8a4f2a', {
  photo: 'rock',
  keep: 0.8,
  n1: 1,
  h: 0.12,
  cut: 0.6,
  c3: '#4a5054',
  photo2: 'plate',
  rough2: 0.6,
  metal: 0.25,
  rough: 0.88,
  bump: 0.9,
  grime: 0.5
 }),
 paint: metal('#3f4d50', '#4f5f60'),
 steel: surface('#3a3c3f', '#5b5e61', {
  photo: 'plate',
  keep: 0.1,
  mix: 0.7,
  h: 0.03,
  metal: 0.85,
  rough: 0.42,
  rv: 0.35,
  cut: 0.74,
  ...RUST,
  pat: 'scratch',
  py: 0.5,
  bump: 0.6,
  grime: 0.5
 }),
 busy: metal('#7a6326', '#8f762e', {cut: 0.52}),
 wall: surface('#8f8674', '#a89d86', {
  photo: 'stain',
  keep: 0.8,
  h: 0.05,
  r: 0.3,
  size: 1024,
  cut: 0.72,
  c3: '#6d6456',
  photo2: 'concrete',
  step: 0.05,
  rough: 0.93,
  bump: 1.2,
  grime: 0.45
 }),
 conc: surface('#5f5f5e', '#7d7c78', {
  photo: 'concrete',
  keep: 1,
  mix: 1.1,
  h: 0.12,
  r: 0.35,
  size: 1024,
  photo2: 'stain',
  cut: 0.63,
  soft: 0.12,
  c3: '#4b463e',
  streak: 0.6,
  rough: 0.9,
  bump: 1.1,
  grime: 0.5
 }),
 floor: surface('#6e6a62', '#8a8478', {
  photo: 'tiles',
  keep: 1,
  h: 0.03,
  r: 0.5,
  size: 1024,
  rough: 0.42,
  rv: 0.4,
  photo2: 'gravel',
  cut: 0.64,
  soft: 0.1,
  c3: '#3b352c',
  grime: 0.6
 }),
 floorw: surface('#5a412b', '#6d5036', {photo: 'planks', keep: 0.9, h: 0.1, r: 0.5, rough: 0.68, grime: 0.5, size: 1024}),
 wood: surface('#4f3420', '#6b4a2e', {photo: 'wood', keep: 0.8, h: 0.05, rough: 0.6, r: 0.8, grime: 0.4}),
 plank: surface('#5b4a38', '#756049', {photo: 'planks', keep: 0.9, h: 0.12, r: 0.7, bump: 1.2, grime: 0.4}),
 siding: surface('#6a6259', '#857b70', {photo: 'siding', keep: 0.9, h: 0.14, r: 0.45, bump: 1.3, size: 1024, grime: 0.4}),
 bark: surface('#4a4035', '#62574a', {
  photo: 'bark',
  keep: 1,
  h: 0.075,
  r: 0.42,
  size: 1024,
  bump: 1.1,
  grime: 0.35,
  rough: 0.94,
  photo2: 'moss',
  c3: '#3c4426',
  cut: 0.7,
  soft: 0.14,
  h2: 0.05
 }),
 rock: surface('#5b564f', '#7a736a', {
  photo: 'rock',
  keep: 0.55,
  h: 0.18,
  r: 0.4,
  size: 1024,
  bump: 1.6,
  cut: 0.66,
  soft: 0.1,
  photo2: 'moss',
  c3: '#3d4128',
  grime: 0.4
 }),
 snow: surface('#b9c4d0', '#d5dde6', {photo: 'snow', keep: 0.8, h: 0.12, r: 0.4, rough: 0.72, bump: 1.2, grime: 0.05}),
 rubber: surface('#151517', '#1f1f21', {
  photo: 'leather',
  keep: 0,
  n1: 3,
  h: 0.05,
  rough: 0.88,
  bump: 0.8,
  photo2: 'gravel',
  cut: 0.68,
  soft: 0.12,
  c3: '#3a3128'
 }),
 canvas: surface('#544f3b', '#6a644b', {photo: 'leather', keep: 0, n1: 2, h: 0.05, r: 1.2, rough: 0.95, bump: 0.7, grime: 0.5}),
 leather: surface('#3a2618', '#4c3322', {photo: 'leather', keep: 0.6, n1: 2, h: 0.06, r: 1.2, rough: 0.62, grime: 0.4}),
 red: metal('#7d221a', '#942c21', {cut: 0.6, metal: 0.15}),
 yellow: metal('#92701f', '#ab8629', {cut: 0.6, metal: 0.15}),
 blue: metal('#27415a', '#33526c', {cut: 0.6, metal: 0.15}),
 white: metal('#8f9089', '#a5a69e', {cut: 0.58, metal: 0.1}),
 green: metal('#39482f', '#47583a', {cut: 0.6, metal: 0.15}),
 brick: surface('#7a4a38', '#8c5a45', {
  photo: 'brick',
  keep: 0.9,
  h: 0.14,
  r: 0.45,
  size: 1024,
  bump: 1.4,
  photo2: 'concrete',
  cut: 0.72,
  soft: 0.1,
  c3: '#57524b',
  grime: 0.5
 }),
 brick2: surface('#5f3a2a', '#71452f', {photo: 'brick2', keep: 0.9, h: 0.12, r: 0.3, size: 1024, bump: 1.4, grime: 0.5}),
 plaster: surface('#94897a', '#a89c8a', {
  photo: 'concrete',
  keep: 0.6,
  h: 0.05,
  r: 0.3,
  size: 1024,
  photo2: 'brick',
  c3: '#75493a',
  cut: 0.68,
  soft: 0.03,
  step: 0.09,
  h2: 0.14,
  rough: 0.95,
  bump: 1.1,
  grime: 0.5
 }),
 asphalt: surface('#26272a', '#34353a', {pat: 'asphalt', r: 0.4, size: 1024, rough: 0.88, rv: 0.1, bump: 1, grime: 0.3}),
 corr: metal('#5d6162', '#767a7a', {pat: 'corr', px: 12, py: 0.05, r: 0.55, cut: 0.54, streak: 0.85, metal: 0.5, size: 1024}),
 tread: surface('#4a4d50', '#606468', {photo: 'plate', keep: 0.1, pat: 'tread', px: 14, py: 0.04, metal: 0.8, rough: 0.45, cut: 0.68, ...RUST, r: 0.9}),
 dark: flat('#070707', {roughness: 0.3}),
 glass: dress(new V.MeshStandardMaterial({color: '#9fb2b6', transparent: true, opacity: 0.17, roughness: 0.06, metalness: 0.5, depthWrite: false})),
 mesh: new V.MeshStandardMaterial({color: '#5a5e63', transparent: true, opacity: 0.35, roughness: 0.5, metalness: 0.6, side: V.DoubleSide, depthWrite: false}),
 goods: ['#6d2c22', '#39525c', '#7a6a3a', '#4a5a3b', '#57504a'].map(c => flat(c, {roughness: 0.6})),
 shell: flat('#b03524', {roughness: 0.45}),
 brass: flat('#b08d3e', {metalness: 0.9, roughness: 0.3})
};
// the fence mesh: real wires instead of a grey sheet
{
 const c = document.createElement('canvas');
 c.width = c.height = 128;
 const x = c.getContext('2d');
 x.lineWidth = 5;
 for (const [a, b] of [
  ['#3a3d40', 2],
  ['#9a9fa3', 0]
 ]) {
  x.strokeStyle = a;
  x.lineWidth = b ? 7 : 3;
  for (let i = -4; i < 8; i++) {
   x.beginPath();
   x.moveTo(i * 32, 0);
   x.lineTo(i * 32 + 128, 128);
   x.moveTo(i * 32 + 128, 0);
   x.lineTo(i * 32, 128);
   x.stroke();
  }
 }
 const t = new V.CanvasTexture(c);
 t.colorSpace = V.SRGBColorSpace;
 t.wrapS = t.wrapT = V.RepeatWrapping;
 t.repeat.setScalar(2.4);
 t.anisotropy = 4;
 Object.assign(M.mesh, {map: t, alphaTest: 0.35, transparent: false, depthWrite: true, opacity: 1, color: new V.Color('#b8bcc0'), alphaToCoverage: true});
}
// ---- terrain: six ground layers in two array textures ----
const GL_ = [
 ['#8a6e4c', '#a5875f', {photo: 'sand', keep: 0.5, h: 0.1, rough: 0.95, rv: 0.1, bump: 1.1, grime: 0.15}],
 ['#4d4031', '#655540', {photo: 'gravel', keep: 0.9, h: 0.16, rough: 0.93, rv: 0.15, bump: 1.5, grime: 0.2}],
 ['#4a4a2c', '#5c5834', {photo: 'moss', keep: 0.8, h: 0.2, rough: 0.95, rv: 0.1, bump: 1.6, photo2: 'gravel', cut: 0.52, soft: 0.12, c3: '#46382a', h2: 0.16}],
 ['#c3ccd6', '#d6dde5', {photo: 'snow', keep: 0.8, h: 0.14, rough: 0.7, rv: 0.2, bump: 1.3, grime: 0}],
 ['#2e2f32', '#3d3e42', {pat: 'asphalt', rough: 0.86, rv: 0.1, bump: 1.1, grime: 0.3}],
 ['#7c6650', '#92785c', {photo: 'cracks', keep: 0.6, h: 0.16, rough: 0.93, rv: 0.1, bump: 1.6, grime: 0.25}]
];
const arr = s => {
  const t = new V.WebGLArrayRenderTarget(1024, 1024, GL_.length, {
   depthBuffer: false,
   minFilter: V.LinearMipmapLinearFilter,
   magFilter: V.LinearFilter,
   generateMipmaps: false
  });
  t.texture.wrapS = t.texture.wrapT = V.RepeatWrapping;
  t.texture.anisotropy = 8;
  t.texture.colorSpace = s;
  t.texture.format = V.RGBAFormat;
  return t;
 },
 tA = arr(V.SRGBColorSpace),
 tB = arr(V.NoColorSpace);
const roadTex = () => {
 const n = 1024,
  d = new Float32Array(n);
 const s0 = (WD['START'] ?? 0) - 80,
  s1 = WD.END + 80;
 for (let i = 0; i < n; i++) d[i] = WD.roadX(s0 + ((s1 - s0) * i) / (n - 1));
 const t = new V.DataTexture(d, n, 1, V.RedFormat, V.FloatType);
 t.needsUpdate = true;
 return {t, v: new V.Vector3(s0, (n - 1) / (s1 - s0), n)};
};
export const terrainMat = new V.MeshStandardMaterial({roughness: 1});
terrainMat.onBeforeCompile = s => {
 const rt = roadTex();
 Object.assign(s.uniforms, {
  tN: U.tN,
  uWet: U.wet,
  uT: U.t,
  tA: {value: tA.texture},
  tB: {value: tB.texture},
  tR: {value: rt.t},
  rR: {value: rt.v},
  cover: U.cover,
  coverY: U.coverY,
  cab: U.cab
 });
 s.vertexShader = s.vertexShader
  .replace('#include <common>', '#include <common>\nattribute float trail;varying vec3 vP,vN;varying float vTr;')
  .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;vN=normal;vTr=trail;');
 s.fragmentShader = s.fragmentShader
  .replace(
   '#include <common>',
   `#include <common>
precision highp sampler2DArray;varying vec3 vP,vN;varying float vTr;uniform sampler2D tN,tR;uniform sampler2DArray tA,tB;uniform vec3 rR;uniform float uWet,uT;float gR;vec3 gN;${COVER}
float rdX(float s){float x=clamp((s-rR.x)*rR.y,0.,rR.z-1.01);int i=int(x);return mix(texelFetch(tR,ivec2(i,0),0).r,texelFetch(tR,ivec2(i+1,0),0).r,fract(x));}
float band(float a,float b,float e,float s){return smoothstep(a-e,a+e,s)*(1.-smoothstep(b-e,b+e,s));}`
  )
  .replace(
   '#include <map_fragment>',
   `float s=-vP.z,dist=length(vViewPosition);vec4 n0=texture2D(tN,vP.xz*.011),n1=texture2D(tN,vP.xz*.09),n2=texture2D(tN,vP.xz*.47),n3=texture2D(tN,vP.xz*1.9);
float f=smoothstep(325.,365.,s+(n0.r-.5)*50.),w=smoothstep(650.,695.,s+(n0.g-.5)*60.)*(1.-smoothstep(985.,1030.,s+(n0.g-.5)*40.)),ct=smoothstep(990.,1030.,s+(n0.r-.5)*30.);f*=1.-ct;
float ox=vP.x-rdX(s),aw=abs(ox),hw=5.6*smoothstep(-6.,16.,s)*(1.-smoothstep(108.,130.,s)),wd=smoothstep(3.,5.,hw),ax=max(min(aw,2.),aw-hw),rd=ax+((n1.r-.5)*.55+(n2.g-.5)*.5+(n3.b-.5)*.3)*(1.-ct),road=1.-smoothstep(3.5,4.7,rd),edge=smoothstep(3.2,4.4,rd)*(1.-smoothstep(4.6,6.5,rd));road=mix(road,1.,ct*(1.-smoothstep(5.,6.,ax)));
float steep=1.-smoothstep(.78,.93,normalize(vN).y+(n1.g-.5)*.12),rut=mix(exp(-pow((ax-1.05)*2.6,2.)),exp(-pow((abs(abs(aw-4.85)-1.85)-.78)*2.8,2.)),wd);
float mud=max(band(392.,408.,2.,s),band(556.,570.,2.,s)),ice=band(736.,784.,4.,s);
// how much of each layer: sand gravel moss snow asphalt cracked
float W[6];W[0]=(1.-f)*(1.-w)*(1.-ct);W[1]=edge*.8*(1.-w)+vTr*1.5*f+f*smoothstep(.55,.75,n1.g)*.8;W[2]=f*(1.-w)*1.05*(1.-vTr);W[3]=w*(1.1-steep*.9);W[4]=0.;W[5]=steep*1.3+(1.-f)*(1.-w)*smoothstep(.56,.72,n0.b*.6+n1.b*.4)*.95;
float tar=(1.-f)*(1.-w);W[1]+=ct*(.12+.5*smoothstep(.5,.75,n1.r));W[4]=ct*(.45+.5*smoothstep(.35,.55,n1.b));
float sandy=smoothstep(.5,.98,n1.g*.42+n1.r*.18+smoothstep(1.8,4.2,rd)*.42+rut*-.12)*(1.-ct);
float Z=1.-road;for(int i=0;i<6;i++)W[i]*=Z;W[4]+=road*tar*(1.-sandy*.85);W[0]+=road*tar*sandy*.8;W[1]+=road*f*(1.-w);W[3]+=road*w*1.1;
int a=0,b=1;float wa=-1.,wb=-1.;for(int i=0;i<6;i++){if(W[i]>wa){b=a;wb=wa;a=i;wa=W[i];}else if(W[i]>wb){b=i;wb=W[i];}}
vec2 p=vP.xz*.42;p+=(n1.rg-.5)*.03;vec2 dx=dFdx(vP.xz)*.42,dy=dFdy(vP.xz)*.42;
vec4 A=textureGrad(tA,vec3(p,float(a)),dx,dy),An=textureGrad(tB,vec3(p,float(a)),dx,dy);
// further off a second, larger scale hides the repeat
float far=smoothstep(7.,30.,dist);if(far>.02){vec2 q=vP.zx*.097;A=mix(A,textureGrad(tA,vec3(q,float(a)),dx.yx*.23,dy.yx*.23),far*.65);}
if(wb>.03){vec4 B=textureGrad(tA,vec3(p,float(b)),dx,dy),Bn=textureGrad(tB,vec3(p,float(b)),dx,dy);float ka=wa+A.a*.7,kb=wb+B.a*.7,t=max(ka,kb)-mix(.16,.42,edge),x=max(ka-t,0.),y=max(kb-t,0.);float k=y/(x+y);A=mix(A,B,k);An=mix(An,Bn,k);}
vec3 c=A.rgb;float h=A.a;vec2 g=An.xy*2.-1.;g*=mix(.62,.3,smoothstep(3.,16.,dist))/(1.+1.9*length(g))*mix(1.,.4,clamp(W[4],0.,1.));gR=An.z;c*=.72+.56*n0.r*.5+.28*n1.r;c=mix(c,c*vec3(1.08,.97,.86),n0.a*.5);
// wind ripples on open sand and drifted snow, long and soft
float rk=(1.-road)*(1.-steep)*(W[0]>.4||W[3]>.4?1.:0.)*smoothstep(55.,12.,dist),ra=(vP.x*.5+vP.z*1.2)*(s>500.?2.1:4.6)+n0.r*24.+n1.r*5.,rs=sin(ra+.6*sin(ra));g-=normalize(vec2(.5,1.2))*cos(ra+.6*sin(ra))*mix(.105,.12,w)*rk*mix(1.,.3,smoothstep(5.,20.,dist))*(1.-ct)*(1.-f*(1.-w));c*=1.+rs*.085*rk;
// worn tar is grey, not black: lamps have to show on it
c*=1.+.75*max(road,ct)*tar*(1.-sandy);
// slopes are rock: beds that dip a little, darker and mossy in the forest, blue-grey under the snow
if(steep>.02&&road<.5){float yb=vP.y+vP.x*.11+n0.r*5.+n1.g*1.1,b1=texture2D(tN,vec2(yb*.075,(vP.x+vP.z)*.0045)).r,b2=texture2D(tN,vec2(yb*.31,(vP.x-vP.z)*.013)).g,bd=(b1-.5)*.95+(b2-.5)*.5,cr=smoothstep(.12,0.,abs(b1-.47)*2.)*smoothstep(.35,.6,n1.b);float sl=steep*(1.-road)*(1.-ct);vec3 tn=mix(mix(vec3(1.05,.92,.8),vec3(.5,.54,.5),f),vec3(.62,.7,.82),w);c=mix(c,c*tn*(1.+bd)*(1.-.45*cr),sl);float ms=f*(1.-w)*smoothstep(.44,.66,n1.a*.6+n2.g*.25+.2*(1.-b2));c=mix(c,vec3(.032,.05,.017)*(.6+.9*n2.r),ms*sl*.85);g+=(vec2(b2,b1)-.5)*sl*.35;}
// painted lines, tyre ruts, mud, ice
float ln=(1.-smoothstep(.055,.075,mix(aw,abs(aw-4.85),step(.5,wd))))*step(.5,fract(s/6.)),eg=1.-smoothstep(.05,.08,min(abs(ax-3.35+wd*.35),mix(9.,abs(aw-1.),step(.5,wd))));float worn=smoothstep(.38,.62,n2.g*.5+n3.b*.5+.08);c=mix(c,vec3(.42,.33,.12)*(.6+.6*n3.a),ln*tar*road*worn*(1.-sandy));c=mix(c,vec3(.4,.4,.38)*(.6+.6*n3.a),eg*tar*road*worn*(1.-sandy)*.8);
if(ct>.5&&s<1512.){float e=min(min(abs(s-1085.),abs(s-1175.)),min(abs(s-1290.),abs(s-1400.))),fw=fwidth(ox)*.7+.012,zz=abs(fract((ox+.525)/1.05)-.5)*1.05,bar=(1.-smoothstep(.275-fw,.275+fw,zz))*(1.-smoothstep(1.28,1.34,abs(e-8.4)))*(1.-smoothstep(5.55,5.62,ax)),mid=(1.-smoothstep(.08-fw*.5,.08+fw*.5,ax))*step(fract((s-1044.8)/5.),.48)*step(9.,e);
 // tyres wear the paint away first where the wheels run, cracks and grit do the rest
 float wr=smoothstep(.3,.62,n2.g*.42+n3.b*.34+n1.r*.3-A.a*.12-.16*exp(-pow((ax-1.6)*1.5,2.)));vec3 pc=mix(vec3(.36,.35,.32),vec3(.42,.32,.1),mid)*(.55+.5*n3.a)*(.8+.4*A.a);float pk=max(bar,mid)*wr*.9;c=mix(c,pc,pk);g*=1.-pk*.5;}
c*=1.-rut*road*(.16+.3*f+.22*w);g*=1.-rut*road*.4;c=mix(c,vec3(.045,.03,.018)*(.6+n2.r),mud*road);gR=mix(gR,.35,mud*road);g=mix(g,(n2.rg-.5)*.5+(n3.rg-.5)*.16*smoothstep(12.,3.,dist),mud*road*.88);
c=mix(c,vec3(.1,.17,.22)*(.6+.8*n1.r)+smoothstep(.45,.95,n2.b)*.07+(1.-smoothstep(0.,.02,abs(n1.b-n0.g*.5-.25)))*.09,ice*road*.88);gR=mix(gR,.1+.25*n1.b,ice*road);g*=1.-ice*road*.85;
c=mix(c,vec3(.2,.19,.185)*(.7+.5*n2.r),ct*smoothstep(.4,.75,n1.r+n2.g*.3-.1)*.6);
// water: everything darkens, low places fill
float op=dry(vP+vec3(0.,.3,0.))?0.:1.,wet=uWet*(1.-w)*op;float low=smoothstep(.52,.72,(n3.a-.5)*.1+n1.a*.55+n0.b*.4+rut*.08*f+mud*.14-h*.1+.02)*smoothstep(.93,.985,normalize(vN).y+road*.06);float pud=low*(road*.95+(1.-road)*.55*f)*(1.-w);pud*=max(wet,mud*.8*road);c*=1.-mix(.42,.56,f)*wet;gR=mix(gR,gR*mix(.5,.86,f),wet);g*=1.-.45*wet*max(road,ct);c=mix(c,c*.3+vec3(.004,.005,.006),pud);gR=mix(gR,.03,pud);g*=1.-pud*.97;
if(pud>.02){vec2 r1=fract(vP.xz*2.3)-.5,ri=floor(vP.xz*2.3);float t=fract(uT*1.3+hash_(ri)),rr=length(r1-(vec2(hash_(ri+3.),hash_(ri+7.))-.5)*.5);g+=normalize(r1+1e-4)*sin(rr*70.-t*30.)*exp(-abs(rr-t*.4)*18.)*(1.-t)*.35*pud*wet*smoothstep(25.,6.,dist);}
// snow glitters when a light moves over it
if(w>.4){vec2 q=floor(vP.xz*90.);float sp=step(.9965,hash_(q))*smoothstep(9.,2.,dist);gR=mix(gR,.12,sp*w);g+=(vec2(hash_(q+1.),hash_(q+2.))-.5)*1.6*sp*w;}
{vec2 fx=dFdx(vP.xz),fy=dFdy(vP.xz);float fp=sqrt(max(dot(fx,fx),dot(fy,fy)));float kf=1.-.88*smoothstep(.02,.22,fp);gN=vec3(g.x,0.,g.y)*kf*(1.-smoothstep(25.,70.,dist)*.7);gR=mix(max(gR,.62*(1.-pud)),gR,kf);}diffuseColor.rgb=c;`
  )
  .replace('float gR;', 'float gR;float hash_(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}')
  .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gR,.03,1.);')
  .replace(
   '#include <normal_fragment_maps>',
   `{vec3 wn=inverseTransformDirection(normal,viewMatrix);vec3 n0_=normal;normal=normalize((viewMatrix*vec4(normalize(wn+gN),0.)).xyz);
// small bumps the screen cannot show become roughness instead of sparkle
{vec3 nx=dFdx(normal),ny=dFdy(normal);float nv=dot(nx,nx)+dot(ny,ny);roughnessFactor=sqrt(roughnessFactor*roughnessFactor+min(nv*.6,.45));normal=normalize(mix(normal,n0_,clamp(nv*1.1-.05,0.,.8)));}}`
  );
};
// ---- plants that move in the wind ----
const sway = (m, k) => {
 m.onBeforeCompile = s => {
  s.uniforms.uT = U.t;
  s.uniforms.uW = U.wind;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT,uW;').replace(
   '#include <begin_vertex>',
   `#include <begin_vertex>
#ifdef USE_INSTANCING
float sp=instanceMatrix[3].x*.7+instanceMatrix[3].z*.4;float a=(sin(uT*1.4+sp)+.5*sin(uT*3.7+sp*2.+position.x*2.)+.25*sin(uT*9.+sp*5.+position.z*3.))*min(uW,3.5)*${k}*position.y;transformed.x+=a;transformed.z+=a*.6;
#endif`
  );
 };
 return m;
};
const leafTex = (c1, c2, w, h, draw) => {
 const c = document.createElement('canvas');
 c.width = w * 2;
 c.height = h * 2;
 const x = c.getContext('2d');
 x.scale(2, 2);
 const a = new V.Color(c1),
  b = new V.Color(c2),
  q = new V.Color();
 draw(
  x,
  k =>
   '#' +
   q
    .copy(a)
    .lerp(b, k === undefined ? R() : k * 0.7 + R() * 0.3)
    .getHexString()
 );
 const t = new V.CanvasTexture(c);
 t.colorSpace = V.SRGBColorSpace;
 t.anisotropy = 4;
 return t;
};
// a fir branch: side twigs hung with needles, dark inside and lighter at the tips
const needles = (x, col) => {
 x.lineCap = 'round';
 const twig = (x0, y0, a, l, d) => {
  const x1 = x0 + cos(a) * l,
   y1 = y0 + sin(a) * l;
  x.strokeStyle = '#241a12';
  x.lineWidth = 2.4 - d * 0.8;
  x.beginPath();
  x.moveTo(x0, y0);
  x.lineTo(x1, y1);
  x.stroke();
  const n = floor(l * 2.2);
  for (let i = 0; i < n; i++) {
   const u = i / n,
    px = x0 + (x1 - x0) * u,
    py = y0 + (y1 - y0) * u;
   for (const q of [-1, 1]) {
    const na = a + q * (0.75 + R() * 0.5),
     nl = (5 + R() * 5) * (1 - u * 0.35);
    x.strokeStyle = col(u * 0.6 + 0.2 * d);
    x.lineWidth = 0.9 + R() * 0.6;
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(px + cos(na) * nl, py + sin(na) * nl);
    x.stroke();
   }
  }
 };
 twig(0, 64, 0, 236, 0);
 for (let i = 0; i < 15; i++) {
  const u = i / 15,
   l = (1 - u) * 52 + 10;
  for (const q of [-1, 1]) twig(8 + u * 215, 64, q * (0.75 - 0.1 * R()), l * (0.8 + R() * 0.3), 1);
 }
};
const blades = (x, col) => {
 for (let i = 0; i < 95; i++) {
  const px = 14 + R() * 100,
   l = 30 + R() * 85,
   b = (R() - 0.5) * 62;
  x.fillStyle = col(1 - (i / 95) * 0.0 - R() * 0.6);
  const w = 0.9 + R() * 1.3;
  x.beginPath();
  x.moveTo(px - w, 128);
  x.quadraticCurveTo(px - w * 0.6 + b * 0.25, 128 - l * 0.6, px + b, 128 - l);
  x.quadraticCurveTo(px + w * 0.8 + b * 0.25, 128 - l * 0.6, px + w, 128);
  x.fill();
 }
};
const card = (t, k) => sway(new V.MeshStandardMaterial({map: t, alphaTest: 0.3, alphaToCoverage: true, side: V.DoubleSide, roughness: 0.85}), k);
const cut = m => {
 const f = m.onBeforeCompile;
 m.onBeforeCompile = (q, r) => {
  f(q, r);
  q.fragmentShader = q.fragmentShader.replace(
   '#include <clipping_planes_fragment>',
   '#include <clipping_planes_fragment>\nif(length(vViewPosition)<1.7+.9*fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453))discard;'
  );
 };
 const c = m.customProgramCacheKey();
 m.customProgramCacheKey = () => c + 'cut';
 return m;
};
export const leafMat = {
  green: cut(card(leafTex('#16200f', '#3f4f2a', 256, 128, needles), 0.0035)),
  snow: cut(card(leafTex('#48555a', '#dfe7ee', 256, 128, needles), 0.003))
 },
 grassMat = {green: card(leafTex('#1f2814', '#56632f', 128, 128, blades), 0.09), dry: card(leafTex('#594a2e', '#a08a5a', 128, 128, blades), 0.07)};
// ---- fir and fern, drawn needle by needle. Own random row, so the rest of the world stays where it is ----
{
 const min = Math.min,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
 let sd = 11;
 const Q = () => {
   sd = (sd * 16807) % 2147483647;
   return sd / 2147483647;
  },
  leaf = (w, h, draw, back, z = 2) => {
   const c = document.createElement('canvas');
   c.width = w * z;
   c.height = h * z;
   const x = c.getContext('2d');
   x.scale(z, z);
   x.lineCap = 'round';
   draw(x);
   // colour runs on under the see-through part, so far leaves get no black rim
   const d = x.getImageData(0, 0, c.width, c.height),
    q = d.data,
    b = new V.Color(back).getHex(V.SRGBColorSpace),
    B = [b >> 16, (b >> 8) & 255, b & 255];
   for (let i = 0; i < q.length; i += 4) {
    const k = q[i + 3] / 255;
    for (let j = 0; j < 3; j++) q[i + j] = q[i + j] * k + B[j] * (1 - k);
    if (q[i + 3] < 3) q[i + 3] = 2;
   }
   x.putImageData(d, 0, 0);
   const t = new V.CanvasTexture(c);
   t.colorSpace = V.SRGBColorSpace;
   t.anisotropy = 4;
   return t;
  },
  rgb = (a, b, k) => '#' + new V.Color(a).lerp(new V.Color(b), clamp(k, 0, 1)).getHexString(),
  line = (x, x0, y0, x1, y1, w, c) => {
   x.strokeStyle = c;
   x.lineWidth = w;
   x.beginPath();
   x.moveTo(x0, y0);
   x.lineTo(x1, y1);
   x.stroke();
  },
  fir = snow => x => {
   const tw = [],
    add = (x0, y0, a, l, d) => {
     tw.push([x0, y0, a, l, d]);
     if (d < 2) {
      const n = d ? floor(l / 10) : 14;
      for (let i = 1; i < n; i++) {
       const u = i / n,
        m = d ? l * 0.42 * (1 - u) + 4 : (1 - u) ** 0.8 * 58 * min(1, u * 5) + 8;
       for (const s of [-1, 1]) add(x0 + cos(a) * l * u, y0 + sin(a) * l * u, a + s * (0.82 - 0.15 * Q() + (d ? 0.05 : 0)), m * (0.8 + Q() * 0.35), d + 1);
      }
     }
    };
   add(0, 64, 0, 240, 0);
   // from the bottom up: shadow needles, then twig by twig its wood, its dark needles and the light ones on top, so every twig stands out from the one below
   const ndl = (x0, y0, a, l, n, ln, w, f) => {
    for (let i = 0; i < n; i++) {
     const u = i / n,
      e = a + (i & 1 ? -1 : 1) * (0.5 + Q() * 0.5),
      m = ln * (0.6 + Q() * 0.55) * (1 - u * 0.3),
      px = x0 + cos(a) * l * u,
      py = y0 + sin(a) * l * u;
     line(x, px, py, px + cos(e) * m, py + sin(e) * m, w, f(min(1, px / 240), u));
    }
   };
   for (const [x0, y0, a, l, d] of tw) if (d) ndl(x0, y0 + 1.5, a, l, floor(l * 1.1), 7.5, 1.5, () => rgb('#0b130b', '#16230f', Q()));
   for (const [x0, y0, a, l, d] of [...tw].sort((p, q) => q[4] - p[4] || q[0] - p[0])) {
    const lv = 0.35 + Q() * 0.65;
    line(x, x0, y0, x0 + cos(a) * l, y0 + sin(a) * l, d ? 1.5 - d * 0.35 : 3, rgb('#2a1c12', '#5a4128', Q()));
    if (!d) ndl(x0, y0, a, l, 120, 7, 1, () => rgb('#16240f', '#2f4522', Q()));
    else {
     ndl(x0, y0, a, l, floor(l * 1.7), 6.4, 0.95, (o, u) => rgb('#1a2c17', '#35502a', lv * 0.6 + Q() * 0.4));
     ndl(x0, y0, a, l, floor(l * 1.2), 5.2, 0.6, (o, u) => rgb('#33502b', '#8a9a5c', (o * 0.45 + u * 0.4) * lv + Q() * 0.28));
    }
   }
   // snow: thousands of small grains, blue and loose at the rim, white and close in the middle, with gaps where it slid off
   if (snow)
    for (let k = 0; k < 3; k++)
     for (const [x0, y0, a, l, d] of tw) {
      if (d > 1 && k > 1) continue;
      const n = floor(l * [9, 5, 2.2][d] * [1, 1.1, 0.9][k]),
       R = [7, 4.6, 2.4][d] * [1, 0.72, 0.42][k],
       f = x0 * 0.21 + y0 * 0.13;
      for (let i = 0; i < n; i++) {
       const u = 0.04 + Q() * 0.96,
        c = 0.5 + 0.32 * sin(u * l * 0.31 + f) + 0.18 * sin(u * l * 0.83 + f * 3);
       if (Q() > c * 1.5 - 0.12) continue;
       const t = (Q() + Q() - 1) * R * (1 - u * 0.4) * (0.6 + c * 0.7),
        r = (0.55 + Q() * 0.9) * (k ? 1 : 1.15);
       x.fillStyle = k < 1 ? rgb('#8193a8', '#aab9c9', Q()) : k < 2 ? rgb('#b3c1cf', '#d8e1ea', Q()) : rgb('#dfe7ee', '#fafcfe', Q());
       x.beginPath();
       x.arc(x0 + cos(a) * l * u - sin(a) * t, y0 + sin(a) * l * u + cos(a) * t, r, 0, 7);
       x.fill();
      }
     }
  },
  frond = x => {
   for (let i = 0; i < 38; i++) {
    const u = i / 38,
     l = (sin(min(1, u * 1.25 + 0.12) * PI) * 0.75 + 0.25 * (1 - u)) * 56 * (1 - u * u * 0.5),
     X = 6 + u * 240;
    for (const s of [-1, 1]) {
     const a = s * (1.25 - 0.35 * u),
      n = floor(l / 3.2);
     for (let j = 0; j < n; j++) {
      const v = j / n,
       px = X + cos(a) * l * v,
       py = 64 + sin(a) * l * v,
       r = (1 - v * 0.8) * 4.2 + 0.6;
      for (const t of [-1, 1]) {
       x.fillStyle = rgb('#1f2e18', '#66763f', 0.25 + v * 0.45 + Q() * 0.35);
       x.beginPath();
       x.ellipse(px + cos(a + t * 1.1) * r * 0.6, py + sin(a + t * 1.1) * r * 0.6, r, 1.25, a + t * 1.0, 0, 7);
       x.fill();
      }
     }
     line(x, X, 64, X + cos(a) * l, 64 + sin(a) * l, 0.8, '#5a6b35');
    }
   }
   line(x, 0, 64, 250, 64, 2.2, '#6b5a34');
  },
  side = (m, k) => {
   const f = m.onBeforeCompile;
   m.onBeforeCompile = (q, r) => {
    f(q, r);
    q.fragmentShader = q.fragmentShader
     .replace(
      '#include <map_fragment>',
      `#include <map_fragment>
if(!gl_FrontFacing)diffuseColor.rgb*=vec3(${k});`
     )
     .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\nnormal*=faceDirection;\n#endif');
   };
   const c = m.customProgramCacheKey();
   m.customProgramCacheKey = () => c + k;
   m.vertexColors = true;
   return m;
  };
 // needles have a thickness: the picture itself is the height, and light runs over it
 const relief = m => {
  const f = m.onBeforeCompile;
  m.onBeforeCompile = (q, r) => {
   f(q, r);
   q.fragmentShader = q.fragmentShader.replace(
    '#include <normal_fragment_maps>',
    `#include <normal_fragment_maps>
{vec2 e=vec2(1./768.,1./384.);vec2 w_=fwidth(vMapUv);float k_=1.-smoothstep(.0015,.008,max(w_.x,w_.y*.5));if(k_>.01){vec3 l3=vec3(.33);float h0=dot(texture2D(map,vMapUv).rgb,l3),hx=dot(texture2D(map,vMapUv+vec2(e.x,0.)).rgb,l3)-h0,hy=dot(texture2D(map,vMapUv+vec2(0.,e.y)).rgb,l3)-h0;vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 s0=dFdx(vMapUv),s1=dFdy(vMapUv);vec3 c1=cross(q1,normal),c0=cross(normal,q0),T=c1*s0.x+c0*s1.x,B=c1*s0.y+c0*s1.y;float dt=max(dot(T,T),dot(B,B));if(dt>0.)normal=normalize(normal-(T*hx+B*hy)*inversesqrt(dt)*7.*k_);}}`
   );
  };
  const c = m.customProgramCacheKey();
  m.customProgramCacheKey = () => c + 'rel';
  return m;
 };
 // small pictures of a branch lose their needles: the further away, the fuller the cut-out
 const full = m => {
  const f = m.onBeforeCompile;
  m.onBeforeCompile = (q, r) => {
   f(q, r);
   q.fragmentShader = q.fragmentShader
    .replace(
     '#include <alphatest_fragment>',
     '{vec2 q=vMapUv*vec2(textureSize(map,0)),a=dFdx(q),b=dFdy(q);float D_=length(vViewPosition);diffuseColor.a*=1.+max(0.,.5*log2(max(dot(a,a),dot(b,b))))*.5*smoothstep(4.,14.,D_);diffuseColor.rgb*=mix(.45,1.,smoothstep(1.5,8.,D_));}\n#include <alphatest_fragment>'
    )
    .replace(
     '#include <lights_physical_fragment>',
     '#include <lights_physical_fragment>\nmaterial.specularColor*=.12;material.specularF90=.06;material.roughness=1.;'
    );
  };
  const c = m.customProgramCacheKey();
  m.customProgramCacheKey = () => c + 'full';
  return m;
 };
 leafMat.fir = relief(side(cut(card(leaf(256, 128, fir(0), '#22331a', 3), 0.0035)), '.5,.52,.45'));
 full(leafMat.fir);
 leafMat.firS = relief(side(cut(card(leaf(256, 128, fir(1), '#76858c', 3), 0.003)), '.3,.36,.33'));
 full(leafMat.firS);
 leafMat.blade = side(cut(sway(new V.MeshStandardMaterial({side: V.DoubleSide, roughness: 0.9}), 0.09)), '.72,.7,.62');
 leafMat.fern = side(cut(card(leaf(256, 128, frond, '#3d5226'), 0.02)), '.6,.65,.5');
}
// ---- load the photos, bake, let the big pictures go ----
export const ready = (async () => {
 const pics = await Promise.all(PH.map(photo)),
  data = new Uint8Array(PS * PS * 4 * PH.length),
  c = document.createElement('canvas');
 c.width = c.height = PS;
 const x = c.getContext('2d', {willReadFrequently: true});
 x.setTransform(1, 0, 0, -1, 0, PS);
 const lin = v => Math.pow(v / 255, 2.2);
 pics.forEach((p, i) => {
  x.drawImage(p, 0, 0, PS, PS);
  const d = x.getImageData(0, 0, PS, PS).data;
  data.set(d, i * d.length);
  let r = 0,
   g = 0,
   b = 0,
   n = 0;
  for (let j = 0; j < d.length; j += 4 * 97) {
   r += lin(d[j]);
   g += lin(d[j + 1]);
   b += lin(d[j + 2]);
   n++;
  }
  mean[i].set(r / n, g / n, b / n);
 });
 const P = new V.DataArrayTexture(data, PS, PS, PH.length);
 P.colorSpace = V.SRGBColorSpace;
 P.wrapS = P.wrapT = V.RepeatWrapping;
 P.minFilter = V.LinearMipmapLinearFilter;
 P.magFilter = V.LinearFilter;
 P.generateMipmaps = true;
 P.needsUpdate = true;
 bu.P.value = P;
 for (const j of jobs) j();
 const gl = ren.getContext();
 GL_.forEach(([a, b, o], i) => {
  setBake(a, b, o, 1024);
  bu.wh.value = 0;
  pass(b1, tA, i);
  bu.wh.value = 1;
  pass(b1, tB, i);
 });
 for (const t of [tA, tB]) {
  ren.state.bindTexture(gl.TEXTURE_2D_ARRAY, ren.properties.get(t.texture).__webglTexture);
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
 }
 ren.state.unbindTexture();
 ren.setRenderTarget(null);
 P.dispose();
 P.image.data = null;
 bu.P.value = null;
 G.lookReady = true;
})();
