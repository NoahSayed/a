// Smoke, dust, fire, sparks, flashes, tracers, bullet marks, scorch and falling weather.
import {V, G, sin, cos, hypot, min, max, abs, PI, floor, clamp, lerp, rng, rnd, ease, sqrt} from './core.js';
import {scene, U, LIT, LITFN, COVER, FOG, FOGFN} from './stage.js';
import {loadPic} from './mats.js';
import {ground} from './world.js';
import {S} from './sound.js';
import smokePic from '../assets/smoke.webp';
const R = rng(21),
 tS = new V.Texture();
tS.minFilter = V.LinearMipmapLinearFilter;
tS.colorSpace = V.NoColorSpace;
loadPic(smokePic).then(i => {
 tS.image = i;
 tS.needsUpdate = true;
});
export const flashL = new V.PointLight('#ffc37a', 0, 26, 1.6);
scene.add(flashL);
const fogU = {fogX: {value: FOG}, fcol: {value: scene.fog.color}, fden: {value: 0.03}};
export const setFogDensity = d => {
 fogU.fden.value = d;
};
// ---- particles: camera-facing quads, sorted back to front ----
const NP = 1500,
 qd = new V.InstancedBufferGeometry();
qd.setAttribute('position', new V.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
qd.setIndex([0, 1, 2, 0, 2, 3]);
const mkA = (g, n, k, it = 4) => {
  const a = new V.InstancedBufferAttribute(new Float32Array(n * it), it);
  a.setUsage(V.DynamicDrawUsage);
  g.setAttribute(k, a);
  return a;
 },
 aA = mkA(qd, NP, 'A'),
 aB = mkA(qd, NP, 'B'),
 aC = mkA(qd, NP, 'C'),
 aD = mkA(qd, NP, 'D');
const pt = Array.from({length: NP}, () => ({l: 0})),
 ord = [];
let pi_ = 0;
export const fxLevel = {k: 1};
const pm = new V.Mesh(
 qd,
 new V.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: V.CustomBlending,
  blendSrc: V.OneFactor,
  blendDst: V.OneMinusSrcAlphaFactor,
  blendSrcAlpha: V.ZeroFactor,
  blendDstAlpha: V.OneFactor,
  uniforms: {tN: U.tN, tS: {value: tS}, uF: U.flash, uT: U.t, ...LIT, ...fogU},
  // A: place, size. B: colour, thickness. C: picture, turn, heat, stretch (seconds of movement). D: speed, ground height
  vertexShader: `attribute vec4 A,B,C,D;varying vec4 v;varying vec2 u,uT_;varying vec3 L,W;varying float ht,gy,sz,kd;${LITFN}
void main(){v=B;ht=C.z;gy=D.w;sz=A.w;u=position.xy;kd=C.x<0.?1.:0.;float t=abs(C.x);vec3 c=A.xyz,vd=normalize(cameraPosition-c);vec3 r=normalize(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
vec3 w;float d=length(cameraPosition-c);if(C.w>0.){vec3 a=D.xyz*C.w;float l=length(a);vec3 dir=l>.001?a/l:vec3(0.,1.,0.);vec3 sd=normalize(cross(dir,vd)+1e-5);w=c+sd*position.x*max(A.w*.5,d*.0011)+dir*(position.y*(l+A.w)*.5);}
else{float cs=cos(C.y),sn=sin(C.y);vec2 q=mat2(cs,sn,-sn,cs)*position.xy*A.w*(kd>.5?.5:.72);w=c+r*q.x+up*q.y;}
W=w;float m=mod(floor(t),8.);vec2 at=vec2(mod(m,4.),floor(m/4.)),uv=position.xy*.5+.5;if(fract(t)>.5)uv.x=1.-uv.x;uv=clamp(uv,.01,.99);uT_=vec2((at.x+uv.x)*.25,1.-(at.y+1.-uv.y)*.25);
L=kd>.5?vec3(1.):lit(c);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);v.a*=kd>.5?(A.w<.05?smoothstep(.5,2.6,d):1.):smoothstep(.15,1.1,d);}`,
  fragmentShader: `varying vec4 v;varying vec2 u,uT_;varying vec3 L,W;varying float ht,gy,sz,kd;uniform sampler2D tN,tS;uniform float uF,uT,fden;uniform vec3 fcol,amb,key;${FOGFN}
void main(){if(kd>.5){float r=length(u);if(r>1.)discard;
// a shot: tongues of burning gas of different lengths, torn at the ends, with a small hot heart
if(ht>1.5){vec2 a_=u/max(r,.001);float sd=fract(gy*.37);float t1=texture2D(tN,a_*.15+vec2(sd,sd*3.1)).r,t2=texture2D(tN,a_*.34+vec2(sd*5.,.4+sd)).g,n_=texture2D(tN,u*.35+sd*7.).b;float ln=.2+.95*smoothstep(.42,.78,t1*.6+t2*.45);float q_=r/ln+(n_-.5)*.9*smoothstep(.1,.6,r);float fl=pow(max(0.,1.-q_),1.25),co=pow(max(0.,1.-r/.24),1.5);vec3 c=(mix(vec3(1.,.2,.03),vec3(1.,.55,.16),smoothstep(.1,.7,fl))*fl*4.6+vec3(1.,.8,.5)*co*5.)*v.a;gl_FragColor=vec4(c,0.);return;}
float k=pow(max(0.,1.-r),1.6),hot=smoothstep(.55,1.,1.-r);vec3 c=(v.rgb*k+vec3(1.,.95,.85)*hot*max(v.r,max(v.g,v.b))*.6)*v.a;gl_FragColor=vec4(c*exp(-fden*length(W-cameraPosition)*.6),0.);return;}
float d=texture2D(tS,uT_).r,li=texture2D(tS,uT_-vec2(0.,.5)).r;vec4 n=texture2D(tN,uT_*1.7+uT*.02);float a=smoothstep(.02,.75,d*(.55+.9*n.g)-(1.-v.a)*.12*(1.-d));a*=smoothstep(-.02,.22*min(sz,1.6),W.y-gy);
vec3 c=v.rgb*(amb*(.55+.6*li)+key*li*li*1.6+L*(.45+.55*li)+uF*vec3(1.4,1.7,2.2)*(.3+.7*li));
if(ht>.01){float q=ht*(.35+d*(.35+1.1*n.r)),e=smoothstep(.42,.95,q);vec3 f=mix(vec3(.9,.09,.008),vec3(1.,.42,.08),smoothstep(0.,.55,e));f=mix(f,vec3(1.,.8,.42),smoothstep(.55,1.,e));c+=f*e*(2.+9.*e*ht);}
float al=min(1.,a*v.a);c=fogMix(c,W-cameraPosition,cameraPosition,fcol,fden);gl_FragColor=vec4(c*al,al);}`
 })
);
pm.frustumCulled = false;
pm.renderOrder = 6;
scene.add(pm);
// puff: vx vy vz speed, s size, g growth, l life, a thickness, r gn b colour, gr gravity, dr drag, glow (light, no smoke), heat 0..1 (fire inside the smoke), cool (how fast it dies), st stretch along the movement in seconds, w turn speed
const DEF = {
 vx: 0,
 vy: 0.4,
 vz: 0,
 s: 0.4,
 g: 0.8,
 l: 1,
 a: 0.35,
 r: 0.1,
 gn: 0.1,
 b: 0.1,
 gr: 0,
 dr: 1.2,
 glow: 0,
 heat: 0,
 cool: 2.2,
 st: 0,
 w: 0,
 gy: null,
 wind: 1,
 bounce: 0,
 shot: 0
};
// sparks and smoke from outside stop at the cab, they do not drift through the glass
const inCab = (x, y, z) => {
 const e = U.cab.value.elements,
  Y = e[1] * x + e[5] * y + e[9] * z + e[13];
 if (Y < 1 || Y > 2.6) return false;
 const X = e[0] * x + e[4] * y + e[8] * z + e[12],
  Z = e[2] * x + e[6] * y + e[10] * z + e[14];
 return X > -0.94 && X < 0.94 && Z > -0.72 && Z < 1.3;
};
export function puff(x, y, z, o = {}) {
 for (let k = 0; k < 4 && pt[(pi_ = (pi_ + 1) % NP)].l > 0; k++);
 const q = pt[pi_];
 Object.assign(q, DEF, o);
 q.x = x;
 q.y = y;
 q.z = z;
 q.m = q.l;
 q.cb = inCab(x, y, z);
 q.q = rnd() * 8;
 q.rot = (rnd() - 0.5) * 1.2;
 if (!q.w) q.w = (rnd() - 0.5) * 0.5;
 if (q.gy === null) q.gy = ground(x, z);
 if (q.glow && q.gr > 2 && !q.st) q.st = 0.022;
 return q;
}
export const burst = (n, x, y, z, sp, o) => {
 n = max(1, Math.round(n * (0.35 + 0.65 * fxLevel.k)));
 for (; n--;) {
  const a = rnd() * 6.28,
   u = sqrt(rnd());
  puff(x, y, z, {
   vx: cos(a) * sp * u + (o.ix || 0) * rnd(),
   vz: sin(a) * sp * u + (o.iz || 0) * rnd(),
   vy: sp * (o.up ?? 0.5) * rnd(),
   ...o,
   l: (o.l || 1) * (0.6 + rnd() * 0.7),
   s: (o.s || 0.3) * (0.6 + rnd() * 0.8)
  });
 }
};
export const DUST = {
 road: [0.16, 0.145, 0.13],
 sand: [0.36, 0.26, 0.17],
 dirt: [0.15, 0.115, 0.08],
 duff: [0.13, 0.1, 0.07],
 mud: [0.05, 0.035, 0.025],
 snow: [0.62, 0.68, 0.75],
 ice: [0.55, 0.62, 0.7],
 wood: [0.2, 0.17, 0.14],
 city: [0.2, 0.19, 0.18]
};
export const liveBig = () => pt.filter(q => q.l > 0 && q.glow && q.s > 0.045);
export function stepPuffs(d, eye) {
 ord.length = 0;
 for (let i = 0; i < NP; i++) {
  const q = pt[i];
  if (q.l <= 0) continue;
  q.l -= d;
  if (q.l <= 0) continue;
  const e = ease(q.dr, d);
  if (!q.glow) q.vx += G.wind * 0.8 * q.wind * e;
  q.vx -= q.vx * e;
  q.vz -= q.vz * e;
  q.vy -= q.gr * d + q.vy * e * 0.6;
  q.x += q.vx * d;
  q.y += q.vy * d;
  q.z += q.vz * d;
  q.s += q.g * d;
  q.rot += q.w * d;
  if (!q.cb && inCab(q.x, q.y, q.z)) {
   q.l = 0;
   continue;
  }
  if (q.gr > 2 && q.y < q.gy) {
   q.y = q.gy;
   if (q.glow) {
    q.vy *= -0.35;
    q.vx *= 0.6;
    q.vz *= 0.6;
   } else {
    q.vy = 0;
    q.vx = q.vz = 0;
   }
  }
  q.dd = (q.x - eye.x) ** 2 + (q.y - eye.y) ** 2 + (q.z - eye.z) ** 2;
  ord.push(q);
 }
 ord.sort((a, b) => b.dd - a.dd);
 let i = 0;
 for (const q of ord) {
  const k = max(0, q.l / q.m),
   j = i * 4;
  aA.array[j] = q.x;
  aA.array[j + 1] = q.y;
  aA.array[j + 2] = q.z;
  aA.array[j + 3] = q.s;
  const a = q.glow ? k : q.a * min(1, k * 2) * min(1, (1 - k) * 9 + 0.25),
   b = q.glow || 1;
  aB.array[j] = q.r * b;
  aB.array[j + 1] = q.gn * b;
  aB.array[j + 2] = q.b * b;
  aB.array[j + 3] = a;
  aC.array[j] = q.glow ? -1 : q.q;
  aC.array[j + 1] = q.rot;
  aC.array[j + 2] = q.shot ? 2 : q.heat * Math.exp(-q.cool * (q.m - q.l));
  aC.array[j + 3] = q.st;
  aD.array[j] = q.vx;
  aD.array[j + 1] = q.vy;
  aD.array[j + 2] = q.vz;
  aD.array[j + 3] = q.gy;
  i++;
 }
 qd.instanceCount = i;
 for (const a of [aA, aB, aC, aD]) {
  a.clearUpdateRanges();
  a.addUpdateRange(0, i * 4);
  a.needsUpdate = true;
 }
}
export const clearPuffs = () => {
 for (const q of pt) q.l = 0;
};
// ---- standing fires ----
const NF = 16,
 TG = 3,
 fg = new V.InstancedBufferGeometry();
fg.setAttribute('position', new V.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
fg.setIndex([0, 1, 2, 0, 2, 3]);
const fA = mkA(fg, NF * TG, 'f'),
 fB = mkA(fg, NF * TG, 'h'),
 fC = mkA(fg, NF * TG, 'lean', 2);
const fm = new V.Mesh(
 fg,
 new V.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: V.CustomBlending,
  blendSrc: V.OneFactor,
  blendDst: V.OneMinusSrcAlphaFactor,
  blendSrcAlpha: V.ZeroFactor,
  blendDstAlpha: V.OneFactor,
  side: V.DoubleSide,
  uniforms: {uT: U.t, tN: U.tN, uW: U.wind, ...fogU},
  vertexShader: `attribute vec4 f,h;attribute vec2 lean;varying vec2 u;varying vec3 W;varying float q;uniform float uW,uT;void main(){u=vec2(position.x,position.y);q=h.z;vec3 d=cameraPosition-f.xyz;vec3 r=normalize(vec3(d.z,0.,-d.x));float g=1.+.18*sin(uT*7.+q*9.)+.1*sin(uT*17.+q*5.);W=f.xyz+r*position.x*f.w*h.x+vec3(uW*.22*u.y*u.y*f.w,position.y*f.w*h.y*g*(1.-.3*min(1.,length(lean)))-.05*f.w,0.)+vec3(lean.x,0.,lean.y)*u.y*(.4+.6*u.y)*f.w*1.9;gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}`,
  fragmentShader: `varying vec2 u;varying vec3 W;varying float q;uniform float uT,fden;uniform vec3 fcol;uniform sampler2D tN;${FOGFN}void main(){float y=u.y,t=uT*(.85+fract(q)*.3);vec2 w=vec2(texture2D(tN,vec2(u.x*.12+q*.37,y*.22-t*.42)).r,texture2D(tN,vec2(u.x*.2-q*.21,y*.4-t*.75)).g)-.5;float x=u.x+w.x*1.5*y+w.y*.7*y;
float n=texture2D(tN,vec2(x*.3+q,y*.42-t*.62)).r*.6+texture2D(tN,vec2(x*.7-q,y*.9-t*1.15)).g*.4;float wd=.62*pow(max(0.,1.-y),.75)*smoothstep(-.1,.18,y)+.05;float b=1.-smoothstep(wd*.25,wd,abs(x));float k=b*(1.25-y*1.05)+ (n-.62)*(.75+1.1*y);k=clamp(k,0.,1.4);float a=smoothstep(.12,.42,k)*smoothstep(0.,.05,y);if(a<.004)discard;
float e=smoothstep(.2,1.1,k);vec3 c=mix(vec3(.75,.07,.006),vec3(1.,.33,.045),smoothstep(0.,.5,e));c=mix(c,vec3(1.,.74,.32),smoothstep(.45,1.,e));c*=(.7+5.5*e*e+1.6*e);c=mix(c,vec3(.1,.25,.8),smoothstep(.09,.0,y)*.35);float ex=exp(-fden*length(W-cameraPosition)*.7);gl_FragColor=vec4(c*a*ex,a*.35*ex);}`
 })
);
fm.frustumCulled = false;
fm.renderOrder = 7;
scene.add(fm);
// fires throw light: those close together count as one, and it flickers softly
const FL = Array.from({length: 12}, () => ({x: 0, y: 0, z: 0, i: 0, d: 0, c: new V.Color('#ffa255'), on: false, s: 0}));
export function fireLights(list, lamps, eyes, n) {
 let k = 0;
 for (const l of FL) l.on = false;
 for (const f of list) {
  if (f.k < 0.12 || f.home) continue;
  let e = 1e9;
  for (const p of eyes) e = min(e, hypot(p.x - f.x, p.z - f.z));
  if (e > 45) continue;
  let q = null;
  for (let i = 0; i < k; i++)
   if (hypot(FL[i].x / FL[i].s - f.x, FL[i].z / FL[i].s - f.z) < 3.2) {
    q = FL[i];
    break;
   }
  if (!q) {
   if (k >= FL.length || lamps.some(l => l.on !== false && hypot(l.x - f.x, l.z - f.z) < 2.5)) continue;
   q = FL[k++];
   q.x = q.y = q.z = q.s = 0;
   q.on = true;
  }
  q.x += f.x * f.k;
  q.y += (f.y + 0.55 + f.k * 0.6) * f.k;
  q.z += f.z * f.k;
  q.s += f.k;
 }
 const o = [];
 for (let i = 0; i < k; i++) {
  const l = FL[i];
  l.x /= l.s;
  l.y /= l.s;
  l.z /= l.s;
  const b = G.calm ? 1 : 0.86 + 0.09 * sin(n * 0.013 + i * 2) + 0.07 * sin(n * 0.031 + i * 5) + 0.05 * sin(n * 0.071);
  l.i = 17 * sqrt(min(3, l.s)) * b;
  l.d = 8 + 4 * min(2, l.s);
  o.push(l);
 }
 return o;
}
// heat shimmer: writes only the spare alpha channel, the film pass bends the picture where it finds it
const hg = new V.InstancedBufferGeometry();
hg.setAttribute('position', new V.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
hg.setIndex([0, 1, 2, 0, 2, 3]);
const NH = 8,
 hA = mkA(hg, NH, 'f'),
 hm = new V.Mesh(
  hg,
  new V.ShaderMaterial({
   transparent: true,
   depthWrite: false,
   blending: V.CustomBlending,
   blendEquation: V.AddEquation,
   blendSrc: V.ZeroFactor,
   blendDst: V.OneFactor,
   blendEquationAlpha: V.MaxEquation,
   blendSrcAlpha: V.OneFactor,
   blendDstAlpha: V.OneFactor,
   vertexShader:
    'attribute vec4 f;varying vec2 u;varying float k;void main(){u=position.xy;k=min(1.,fract(f.w)*1.02);float s=floor(f.w)*.1;vec4 q=viewMatrix*vec4(f.xyz,1.);q.xy+=position.xy*vec2(s,s*1.5);gl_Position=projectionMatrix*q;}',
   fragmentShader: 'varying vec2 u;varying float k;void main(){float r=length(u);if(r>1.)discard;gl_FragColor=vec4(0.,0.,0.,8.+(1.-r)*k);}'
  })
 );
hm.frustumCulled = false;
hm.renderOrder = 30;
scene.add(hm);
const waves = [];
let emb = 0;
const near_ = [];
export function drawFires(list, eyes, d) {
 near_.length = 0;
 for (const f of list) {
  if (f.k <= 0.02) continue;
  let e = 1e9;
  for (const p of eyes) e = min(e, hypot(p.x - f.x, p.z - f.z));
  near_.push([e, f]);
 }
 near_.sort((x, y) => x[0] - y[0]);
 if (near_.length > NF) near_.length = NF;
 let j = 0,
  h = 0;
 for (const [e, f] of near_) {
  const id = f.id ?? ((f.x * 3.7 + f.z * 1.3) % 10) + 10,
   lv = f.vx || f.vz ? Math.min(1, hypot(f.vx, f.vz) * 0.085) / hypot(f.vx, f.vz) : 0;
  for (let t = 0; t < TG; t++) {
   const o = (t - 1) * 0.42 * f.k,
    a = id + t * 2.1;
   fA.setXYZW(j, f.x + cos(a) * o, f.y, f.z + sin(a) * o, f.k * (t === 1 ? 1 : 0.72));
   fB.setXYZW(j, 0.95 - 0.12 * t, 2.1 - 0.35 * t, id + t * 3.3, 0);
   fC.setXY(j, -(f.vx || 0) * lv, -(f.vz || 0) * lv);
   j++;
  }
  if (h < NH - 3 && e < 22 && !G.calm) {
   hA.setXYZW(h++, f.x, f.y + 1.9 * f.k, f.z, floor(f.k * 9) + 0.55 * clamp(1 - e / 22, 0, 0.95));
  }
 }
 for (let i = waves.length; i--;) {
  const w = waves[i];
  w.t += d;
  if (w.t > w.l) {
   waves.splice(i, 1);
   continue;
  }
  if (h < NH) hA.setXYZW(h++, w.x, w.y, w.z, floor(w.r * 10 * (w.t / w.l)) + 0.97 * (1 - w.t / w.l));
 }
 fg.instanceCount = j;
 hg.instanceCount = h;
 fA.needsUpdate = fB.needsUpdate = fC.needsUpdate = hA.needsUpdate = true;
 hm.visible = h > 0;
 fm.visible = j > 0;
 if ((emb -= d) < 0) {
  emb = 0.07;
  for (let i = 0; i < min(6, near_.length); i++) {
   const [e, f] = near_[i];
   if (e > 60) continue;
   const mx = (f.vx || 0) * 0.75,
    mz = (f.vz || 0) * 0.75,
    rx = (rnd() - 0.5) * f.k,
    rz = (rnd() - 0.5) * f.k;
   if (rnd() < 0.75)
    puff(f.x + rx * 0.6, f.y + f.k * 1.5, f.z + rz * 0.6, {
     vx: mx,
     vz: mz,
     vy: 1.7 + rnd() * 0.6,
     s: 0.55 * f.k,
     g: 0.75,
     l: 3.2 + rnd() * 1.4,
     a: 0.34,
     r: 0.05,
     gn: 0.047,
     b: 0.045,
     heat: 0.75,
     cool: 3.4,
     dr: 0.5,
     gy: -999
    });
   if (rnd() < 0.45)
    puff(f.x + rx, f.y + f.k * 0.5, f.z + rz, {
     vx: mx + (rnd() - 0.5) * 1.4,
     vz: mz + (rnd() - 0.5) * 1.4,
     vy: 2.2 + rnd() * 1.6,
     s: 0.03,
     g: 0,
     l: 1.2 + rnd(),
     glow: 6,
     r: 1,
     gn: 0.4,
     b: 0.08,
     dr: 0.5,
     st: 0.03
    });
  }
 }
}
// ---- bullets ----
const v0 = new V.Vector3();
export function tracer(ax, ay, az, bx, by, bz) {
 const dx = bx - ax,
  dy = by - ay,
  dz = bz - az,
  l = hypot(dx, dy, dz);
 if (l < 3) return;
 const sp = 230,
  u = sp / l,
  q = puff(ax + (dx / l) * 2, ay + (dy / l) * 2, az + (dz / l) * 2, {
   vx: dx * u,
   vy: dy * u,
   vz: dz * u,
   s: 0.017,
   g: 0,
   l: (l - 2) / sp,
   glow: 7,
   r: 1,
   gn: 0.62,
   b: 0.25,
   gr: 0,
   dr: 0,
   st: 0.013,
   gy: -999
  });
 q.w = 0;
 // the air it went through: a thin trace that hangs a moment
 for (let i = 0; i < 3; i++)
  puff(ax + dx * (0.1 + i * 0.12), ay + dy * (0.1 + i * 0.12), az + dz * (0.1 + i * 0.12), {
   s: 0.07,
   g: 0.25,
   l: 0.45,
   a: 0.05,
   r: 0.3,
   gn: 0.3,
   b: 0.3,
   vy: 0.05,
   gy: -999
  });
}
// a shot from inside a car or the truck cab lights the metal next to it, so it is kept low
const P_IN = (x, z) => G.P?.some(p => p.on && (p.mode === 'car' || p.mode === 'seat') && Math.hypot(p.head.x - x, p.head.z - z) < 1.6);
/** the flames of the last shot, so they can stay on the barrel */
export const shotQ = [];
export function muzzle(x, y, z, dx, dy, dz, k = 1) {
 flashL.position.set(x + dx * 0.35, y + dy * 0.35 + 0.06, z + dz * 0.35);
 flashL.color.set('#ffbe78');
 flashL.intensity = max(flashL.intensity, (G.calm ? 35 * k : 95 * k) * (P_IN(x, z) ? 0.12 : 1));
 const f = (s, sp, st, g, l) => {
  const a = (rnd() - 0.5) * 0.5,
   b = (rnd() - 0.5) * 0.5;
  puff(x + dx * 0.05, y + dy * 0.05, z + dz * 0.05, {
   vx: (dx + a * 0.6 * (st > 0 ? 1 : 0)) * sp,
   vy: (dy + b * 0.6) * sp,
   vz: (dz + a * 0.6) * sp,
   s,
   g: 0,
   l,
   glow: g,
   r: 1,
   gn: 0.6,
   b: 0.24,
   dr: 8,
   st,
   gy: -999
  });
 };
 shotQ.length = 0;
 for (let i = 0; i < (k > 0.9 ? 2 : 1); i++)
  shotQ.push(
   puff(x + dx * (0.06 + 0.16 * i), y + dy * (0.06 + 0.16 * i), z + dz * (0.06 + 0.16 * i), {
    vx: dx * 2,
    vy: dy * 2,
    vz: dz * 2,
    s: (i ? 0.3 : 0.42) * k,
    g: 1.5 * k,
    l: 0.05,
    glow: G.calm ? 0.4 : 1,
    r: 1,
    gn: 1,
    b: 1,
    dr: 4,
    shot: 1,
    gy: rnd() * 90,
    w: 0
   })
  );
 for (let i = 0; i < 4; i++) f(0.035 * k, (7 + rnd() * 8) * k, 0.028, 7, 0.05);
 for (let i = 0; i < 5; i++)
  puff(x + dx * 0.1 * i, y + dy * 0.1 * i, z + dz * 0.1 * i, {
   vx: dx * (5 - i) + (rnd() - 0.5) * 0.6,
   vy: dy * (5 - i) + 0.25 + rnd() * 0.3,
   vz: dz * (5 - i) + (rnd() - 0.5) * 0.6,
   s: 0.09 * k,
   g: 0.6 * k,
   l: 0.35 + rnd() * 0.35,
   a: 0.15,
   r: 0.34,
   gn: 0.33,
   b: 0.32,
   dr: 4.5,
   gy: -999
  });
 if (k > 0.9)
  for (let i = 0; i < 4; i++)
   puff(x, y, z, {
    vx: dx * 14 + (rnd() - 0.5) * 4,
    vy: dy * 14 + (rnd() - 0.5) * 3,
    vz: dz * 14 + (rnd() - 0.5) * 4,
    s: 0.016,
    g: 0,
    l: 0.22,
    glow: 7,
    r: 1,
    gn: 0.55,
    b: 0.2,
    gr: 9,
    dr: 2,
    gy: -999
   });
}
// ---- marks left on things ----
const ND = 140,
 dg = new V.InstancedBufferGeometry();
dg.setAttribute('position', new V.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
dg.setIndex([0, 1, 2, 0, 2, 3]);
const dA = mkA(dg, ND, 'A'),
 dN = mkA(dg, ND, 'n');
let di = 0,
 dn = 0;
dg.instanceCount = 0;
const DK = {metal: 0, wood: 1, stone: 2, glass: 3, flesh: 4};
const dm = new V.Mesh(
 dg,
 new V.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -2,
  blendSrcAlpha: V.ZeroFactor,
  blendDstAlpha: V.OneFactor,
  blending: V.CustomBlending,
  blendSrc: V.SrcAlphaFactor,
  blendDst: V.OneMinusSrcAlphaFactor,
  side: V.DoubleSide,
  uniforms: {...LIT, ...fogU, tN: U.tN},
  vertexShader: `attribute vec4 A,n;varying vec2 u;varying float k,q;varying vec3 L,W;${LITFN}void main(){u=position.xy;k=n.w;q=A.x*7.+A.z*3.;vec3 N=normalize(n.xyz),t=normalize(abs(N.y)>.9?vec3(1.,0.,0.):cross(vec3(0.,1.,0.),N)),b=cross(N,t);W=A.xyz+N*.006+(t*position.x+b*position.y)*A.w;L=lit(W)*.4+amb*.3;gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}`,
  fragmentShader: `varying vec2 u;varying float k,q;varying vec3 L,W;uniform sampler2D tN;uniform float fden;uniform vec3 fcol;${FOGFN}void main(){float r=length(u),a=atan(u.y,u.x),n=texture2D(tN,vec2(a*.32+q,q*.1)).g,n2=texture2D(tN,u*.2+q).r;vec3 c=vec3(.01);float al=0.;
if(k<.5){al=1.-smoothstep(.22,.27,r);float rim=smoothstep(.2,.3,r)*(1.-smoothstep(.34,.5+n*.2,r));c=mix(c,vec3(.75,.77,.8)*L*2.,rim);al=max(al,rim);}
else if(k<1.5){float q2=length(u*vec2(1.6,.55+n*.3));al=1.-smoothstep(.2,.26,r);float rim=1.-smoothstep(.3,.42+n*.3,q2);c=mix(vec3(.6,.42,.26)*L*1.5,c,al);al=max(al,rim);}
else if(k<2.5){float e=.45+n*.45;al=1.-smoothstep(e-.12,e,r);c=mix(vec3(.02),vec3(.62,.6,.56)*L*1.6*(.6+.6*n2),smoothstep(.12,.4,r));}
else if(k<3.5){float ray=pow(abs(sin(a*4.5+q+n*5.)),40.),rg=(1.-smoothstep(.0,.03,abs(r-.35-n*.12)))+(1.-smoothstep(0.,.03,abs(r-.62-n*.1)));al=clamp(max(ray*(1.-r),rg*.5*(1.-r)),0.,1.)*.8+(1.-smoothstep(.08,.12,r));c=mix(vec3(.8,.9,.95)*L*2.+.03,vec3(.01),1.-smoothstep(.06,.1,r));}
else{float e=.35+n*.65;al=(1.-smoothstep(e-.2,e,r))*.85;c=vec3(.09,.006,.005)*(L*1.5+.05);}
c=fogMix(c,W-cameraPosition,cameraPosition,fcol,fden);gl_FragColor=vec4(c,al);}`
 })
);
dm.frustumCulled = false;
dm.renderOrder = 2;
scene.add(dm);
export function mark(x, y, z, nx, ny, nz, kind, s = 0.05) {
 dA.setXYZW(di, x, y, z, s);
 dN.setXYZW(di, nx, ny, nz, DK[kind] ?? 2);
 di = (di + 1) % ND;
 dn = min(ND, dn + 1);
 dg.instanceCount = dn;
 dA.needsUpdate = dN.needsUpdate = true;
}
// impact(place, kind, wall direction if known). kind: dirt sand snow metal wood stone glass flesh water
export function impact(x, y, z, kind = 'dirt', nx, ny, nz) {
 const has = nx !== undefined;
 if (!has) {
  nx = 0;
  ny = 1;
  nz = 0;
 }
 const o = (n, sp, q) => {
  n = max(1, Math.round(n * (0.4 + 0.6 * fxLevel.k)));
  for (; n--;)
   puff(x + nx * 0.03, y + ny * 0.03, z + nz * 0.03, {
    vx: (nx * (0.4 + rnd() * 0.8) + (rnd() - 0.5) * 1.1) * sp,
    vy: (ny * (0.4 + rnd() * 0.8) + (rnd() - 0.4) * 0.9) * sp,
    vz: (nz * (0.4 + rnd() * 0.8) + (rnd() - 0.5) * 1.1) * sp,
    ...q,
    l: q.l * (0.6 + rnd() * 0.7),
    s: q.s * (0.6 + rnd() * 0.8)
   });
 };
 S.impact?.(kind, x, z);
 if (kind === 'metal') {
  o(9, 6, {s: 0.018, g: 0, l: 0.4, glow: 8, r: 1, gn: 0.62, b: 0.28, gr: 10, dr: 0.8});
  puff(x, y, z, {s: 0.16, g: 0, l: 0.05, glow: 6, r: 1, gn: 0.7, b: 0.4, gy: -999});
  o(2, 0.7, {s: 0.1, g: 0.5, l: 0.6, a: 0.16, r: 0.3, gn: 0.29, b: 0.28});
 } else if (kind === 'wood') {
  o(7, 3.2, {s: 0.035, g: 0, l: 0.8, a: 0.95, r: 0.34, gn: 0.24, b: 0.15, gr: 9, dr: 0.5, st: 0.02});
  o(3, 1.1, {s: 0.14, g: 0.7, l: 0.8, a: 0.3, r: 0.28, gn: 0.22, b: 0.16});
 } else if (kind === 'glass') {
  o(10, 3, {s: 0.025, g: 0, l: 0.7, a: 0.8, r: 0.6, gn: 0.7, b: 0.72, gr: 9, dr: 0.4});
 } else if (kind === 'flesh') {
  o(6, 2, {s: 0.05, g: 0.1, l: 0.5, a: 0.8, r: 0.1, gn: 0.008, b: 0.006, gr: 8, dr: 0.8, st: 0.03});
  o(2, 0.8, {s: 0.14, g: 0.6, l: 0.45, a: 0.3, r: 0.1, gn: 0.012, b: 0.01});
 } else if (kind === 'water') splash(x, y, z, 0.6);
 else {
  const c = DUST[{stone: 'road', dirt: 'dirt', snow: 'snow', sand: 'sand'}[kind] || kind] || DUST.dirt;
  o(7, 2.9, {s: 0.04, g: 0, l: 0.7, a: 0.9, r: c[0] * 0.8, gn: c[1] * 0.8, b: c[2] * 0.8, gr: 9, dr: 0.4});
  for (let i = 0; i < 4; i++)
   puff(x, y, z, {
    vx: nx * 1.5 + (rnd() - 0.5) * 0.5,
    vy: ny * (1 + i * 0.8) + 0.3,
    vz: nz * 1.5 + (rnd() - 0.5) * 0.5,
    s: 0.12 + i * 0.03,
    g: 0.9,
    l: 0.7 + rnd() * 0.5,
    a: 0.42,
    r: c[0],
    gn: c[1],
    b: c[2],
    dr: 3
   });
 }
 if (has && DK[kind] !== undefined) mark(x, y, z, nx, ny, nz, kind, {metal: 0.035, wood: 0.05, stone: 0.07, glass: 0.16, flesh: 0.08}[kind]);
}
export function splash(x, y, z, k = 1) {
 for (let i = 0; i < 9 * k + 3; i++) {
  const a = rnd() * 6.28,
   u = (0.6 + rnd()) * 1.6 * k;
  puff(x, y + 0.03, z, {
   vx: cos(a) * u,
   vz: sin(a) * u,
   vy: 1.4 + rnd() * 2.6 * k,
   s: 0.035 + 0.03 * rnd() * k,
   g: 0,
   l: 0.7,
   a: 0.7,
   r: 0.3,
   gn: 0.33,
   b: 0.36,
   gr: 9.5,
   dr: 0.4,
   st: 0.03,
   wind: 0
  });
 }
 for (let i = 0; i < 3 * k; i++)
  puff(x, y + 0.1, z, {vx: (rnd() - 0.5) * k, vz: (rnd() - 0.5) * k, vy: 1 * k, s: 0.3 * k, g: 1, l: 0.5, a: 0.16, r: 0.4, gn: 0.43, b: 0.46});
}
// what a wheel throws up. surface name from surf(), slip 0..1, speed in m/s
export function wheelDust(x, y, z, surface, slip, v, vx = 0, vz = 0) {
 const c = DUST[surface] || DUST.dirt,
  wet = U.wet.value,
  q = min(1, abs(v) / 14);
 if (surface === 'road' || surface === 'city') {
  if (wet > 0.4 && q > 0.25)
   puff(x, y + 0.08, z, {vx: vx * 0.5, vz: vz * 0.5, vy: 0.7 + q, s: 0.25, g: 1.7, l: 0.55, a: 0.13 * q, r: 0.42, gn: 0.45, b: 0.5, dr: 2.4});
  if (slip > 0.35)
   puff(x, y + 0.08, z, {
    vx: vx * 0.2 + (rnd() - 0.5),
    vz: vz * 0.2 + (rnd() - 0.5),
    vy: 0.6,
    s: 0.3,
    g: 1.6,
    l: 1.5,
    a: 0.3 * slip,
    r: 0.42,
    gn: 0.42,
    b: 0.43,
    dr: 1.6
   });
  return;
 }
 if (surface === 'mud' || (wet > 0.6 && surface === 'dirt')) {
  for (let i = 0; i < 1 + 2 * slip; i++)
   puff(x, y + 0.1, z, {
    vx: vx * 0.4 + (rnd() - 0.5) * 3,
    vz: vz * 0.4 + (rnd() - 0.5) * 3,
    vy: 1.5 + rnd() * 3 * (slip + q),
    s: 0.05 + rnd() * 0.08,
    g: 0,
    l: 0.8,
    a: 0.95,
    r: 0.06,
    gn: 0.042,
    b: 0.03,
    gr: 9,
    dr: 0.3,
    st: 0.02
   });
  return;
 }
 const a = min(0.5, 0.12 + 0.3 * q + 0.35 * slip);
 puff(x, y + 0.1, z, {
  vx: vx * 0.3 + (rnd() - 0.5) * 1.2,
  vz: vz * 0.3 + (rnd() - 0.5) * 1.2,
  vy: 0.5 + rnd() * 0.7,
  s: 0.4,
  g: 1.5 + q * 1.6,
  l: 1.5 + rnd() * 1.6,
  a,
  r: c[0],
  gn: c[1],
  b: c[2],
  dr: 1.6
 });
}
// ---- burnt ground: small grids laid over the terrain ----
const GN = 9,
 SC = Array.from({length: 6}, () => {
  const g = new V.PlaneGeometry(1, 1, GN - 1, GN - 1),
   m = new V.Mesh(g, scMat());
  m.visible = true;
  m.position.y = -500;
  m.frustumCulled = false;
  m.renderOrder = 1;
  scene.add(m);
  return m;
 });
let sci = 0;
function scMat() {
 return new V.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -4,
  polygonOffsetUnits: -4,
  blending: V.CustomBlending,
  blendSrc: V.SrcAlphaFactor,
  blendDst: V.OneMinusSrcAlphaFactor,
  blendSrcAlpha: V.ZeroFactor,
  blendDstAlpha: V.OneFactor,
  uniforms: {tN: U.tN, q: {value: 0}, t0: {value: -99}, uT: U.t, o: {value: 1}, ...fogU},
  vertexShader:
   'varying vec2 u;varying vec3 W;void main(){u=uv*2.-1.;W=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}',
  fragmentShader: `varying vec2 u;varying vec3 W;uniform float q,t0,uT,fden,o;uniform vec3 fcol;uniform sampler2D tN;${FOGFN}void main(){float r=length(u),a=atan(u.y,u.x);float n=texture2D(tN,vec2(a*.48+q,r*.13)).g,n2=texture2D(tN,u*.4+q).r,n3=texture2D(tN,u*1.5+q).g;float e=.42+n*.5;float al=(1.-smoothstep(e*.35,e,r))*(.75+.35*n2);vec3 c=vec3(.012,.0105,.0095)+.02*n3*n3;float age=max(uT-t0,0.);float em=smoothstep(.62,.8,n3*.7+n2*.4-r*.35)*exp(-age*.22);c+=vec3(1.,.2,.02)*em*2.5;c=mix(fogMix(c,W-cameraPosition,cameraPosition,fcol,fden),c,.2);gl_FragColor=vec4(c,min(al,.93)*o);}`
 });
}
export function scorch(x, z, r = 2.6) {
 const m = SC[(sci = (sci + 1) % SC.length)],
  p = m.geometry.attributes.position,
  y = ground(x, z);
 m.position.set(x, y, z);
 const a = rnd() * 6;
 for (let j = 0; j < GN; j++)
  for (let i = 0; i < GN; i++) {
   const u = ((i / (GN - 1)) * 2 - 1) * r,
    w = ((j / (GN - 1)) * 2 - 1) * r,
    X = u * cos(a) - w * sin(a),
    Z = u * sin(a) + w * cos(a);
   p.setXYZ(j * GN + i, X, ground(x + X, z + Z) - y + 0.02, Z);
  }
 p.needsUpdate = true;
 m.material.uniforms.q.value = rnd() * 9;
 m.material.uniforms.t0.value = U.t.value;
 m.material.side = V.DoubleSide;
}
export const clearMarks = () => {
 dn = di = 0;
 dg.instanceCount = 0;
 for (const m of SC) m.position.y = -500;
};
export const shockwave = (x, y, z, r, l = 0.28) => {
 if (!G.calm) waves.push({x, y, z, r, l, t: 0});
};
// ---- lightning: a crooked ribbon with branches, one mesh ----
const BN = 90,
 bg = new V.BufferGeometry(),
 bp = new V.BufferAttribute(new Float32Array(BN * 12), 3),
 bq = new V.BufferAttribute(new Float32Array(BN * 12), 3),
 bs = new V.BufferAttribute(new Float32Array(BN * 8), 2),
 bi = [];
for (let i = 0; i < BN; i++) bi.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
bg.setAttribute('position', bp);
bg.setAttribute('e', bq);
bg.setAttribute('s', bs);
bg.setIndex(bi);
export const bolt = new V.Mesh(
 bg,
 new V.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: V.CustomBlending,
  blendSrc: V.OneFactor,
  blendDst: V.OneFactor,
  blendSrcAlpha: V.ZeroFactor,
  blendDstAlpha: V.OneFactor,
  side: V.DoubleSide,
  uniforms: {uF: U.flash},
  vertexShader:
   'attribute vec3 e;attribute vec2 s;varying float x;varying float k;void main(){x=s.x;k=s.y;vec4 a=modelViewMatrix*vec4(position,1.),b=modelViewMatrix*vec4(e,1.);vec2 d=normalize(b.xy/b.z-a.xy/a.z+1e-6);a.xy+=vec2(-d.y,d.x)*s.x*s.y*max(1.2,-a.z*.02);gl_Position=projectionMatrix*a;}',
  fragmentShader:
   'varying float x,k;uniform float uF;void main(){float r=abs(x);float c=smoothstep(.12,.0,r)*9.+pow(max(0.,1.-r),3.)*1.1;gl_FragColor=vec4(vec3(.62,.72,1.)*c*uF*(.3+.7*k),0.);}'
 })
);
bolt.frustumCulled = false;
bolt.visible = false;
bolt.renderOrder = -5;
scene.add(bolt);
export function strike(x, z, y0 = 0) {
 let n = 0;
 const seg = (a, b, k) => {
  if (n >= BN) return;
  for (let j = 0; j < 4; j++) {
   const p = j < 2 ? a : b,
    q = j < 2 ? b : [b[0] * 2 - a[0], b[1] * 2 - a[1], b[2] * 2 - a[2]];
   bp.setXYZ(n * 4 + j, ...p);
   bq.setXYZ(n * 4 + j, ...q);
   bs.setXY(n * 4 + j, j % 2 ? 1 : -1, k);
  }
  n++;
 };
 const run = (a, ty, m, sp, k, br) => {
  const h = (a[1] - ty) / m;
  let dx = 0,
   dz = 0;
  for (let i = 0; i < m; i++) {
   dx = dx * 0.4 + (rnd() - 0.5) * sp;
   dz = dz * 0.4 + (rnd() - 0.5) * sp;
   const b = [a[0] + dx, a[1] - h * (0.6 + rnd() * 0.8), a[2] + dz];
   if (i === m - 1) b[1] = ty;
   seg(a, b, k);
   if (br && rnd() < 0.22) run(b, b[1] - 8 - rnd() * 22, 5 + floor(rnd() * 4), sp * 1.5, k * 0.4, false);
   a = b;
  }
 };
 run([x + (rnd() - 0.5) * 20, y0 + 85, z + (rnd() - 0.5) * 20], y0, 34, 6, 1, true);
 bg.setDrawRange(0, n * 6);
 bp.needsUpdate = bq.needsUpdate = bs.needsUpdate = true;
 bolt.visible = true;
 G.flash = 1;
 boltAt.set(x, y0, z);
}
export const boltAt = new V.Vector3();
// ---- falling and blowing weather, wrapped round whichever camera draws ----
function weather(n, kind, box, vel, col, size, o = {}) {
 const g = new V.InstancedBufferGeometry();
 g.setAttribute('position', new V.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
 g.setIndex([0, 1, 2, 0, 2, 3]);
 const a = new Float32Array(n * 4);
 for (let i = 0; i < n; i++) a.set([R() * box, R() * box * 0.6, R() * box, R()], i * 4);
 g.setAttribute('b', new V.InstancedBufferAttribute(a, 4));
 const by = (box * 0.6).toFixed(1),
  bx = box.toFixed(1);
 const u = {
  a: {value: 0},
  mv: {value: new V.Vector3()},
  ...LIT,
  uF: U.flash,
  uT: U.t,
  uW: U.wind,
  cover: U.cover,
  coverY: U.coverY,
  cab: U.cab,
  c: {value: new V.Color(col)},
  uH: U.h
 };
 const far = o.far ? 'float fr=step(.68,fract(b.w*7.31));bx*=1.+fr*2.;' : 'float fr=0.;';
 const m = new V.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: V.CustomBlending,
  blendSrc: V.SrcAlphaFactor,
  blendDst: V.OneMinusSrcAlphaFactor,
  blendSrcAlpha: V.ZeroFactor,
  blendDstAlpha: V.OneFactor,
  uniforms: u,
  vertexShader: `attribute vec4 b;uniform float uT,uW,uF,uH;uniform vec3 mv,c;varying float f;varying vec3 col;varying vec2 u;${COVER}${LITFN}
void main(){u=position.xy;float px=1./uH;vec3 bx=vec3(${bx},${by},${bx}),v=vec3(${vel});v.xz*=uW;${far}vec3 p=b.xyz*(1.+fr*2.)+mv*vec3(1.)+vec3(0.,v.y*uT*(.8+.4*b.w),0.);${o.wob ? `p.x+=sin(uT*1.3+b.y*5.)*${o.wob};p.z+=cos(uT*1.1+b.x*4.)*${o.wob};p.y+=sin(uT*.9+b.x*3.)*${o.wob}*.5;` : ''}
p=mod(p-cameraPosition,bx)-bx*.5+cameraPosition;float d=distance(p,cameraPosition);f=1.-smoothstep(${(box * 0.3).toFixed(1)}*(1.+fr*2.),${(box * 0.5).toFixed(1)}*(1.+fr*2.),d);f*=mix(1.,smoothstep(7.,13.,d),fr);f*=smoothstep(.6,${kind === 'streak' ? '3.4' : '.9'},d);if(dry(p))f=0.;
vec3 L=lit(p);col=c*(amb*.8+key*.5+L*${(o.lk || 1.1).toFixed(2)}${o.dim ? '+vec3(.05,.058,.07)' : ''}+uF*vec3(1.6,1.9,2.4));${o.ember ? 'float em=step(.86,b.w);col=mix(col,vec3(3.2,.75,.09)*(.6+.4*sin(uT*9.+b.x*40.)),em);' : ''}
vec3 vd=normalize(cameraPosition-p);float w0=${size}*(.6+.8*b.w)*(1.+fr*1.6),w=max(w0,d*px*${(o.minpx || 1).toFixed(2)});f*=clamp(w0/w,${(o.floor || 0.28).toFixed(2)},1.);${kind === 'streak' ? `vec3 dir=normalize(v),sd=normalize(cross(dir,vd));p+=sd*position.x*w+dir*position.y*(length(v)*${o.len || 0.016}*(1.+fr*1.2)+w);` : `vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);p+=(r*position.x+up*position.y${o.flat ? '*(.35+.65*abs(sin(uT*2.+b.w*30.)))' : ''})*w;`}
gl_Position=f<=0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader: `varying float f;varying vec3 col;varying vec2 u;uniform float a;void main(){${kind === 'streak' ? `float k=(1.-u.y*u.y)*(1.-u.x*u.x);${o.soft ? 'k*=k;' : ''}` : 'float k=1.-smoothstep(.35,1.,length(u));'}gl_FragColor=vec4(col,min(1.,a)*f*k);}`
 });
 const me = new V.Mesh(g, m);
 me.frustumCulled = false;
 me.renderOrder = 5;
 scene.add(me);
 const vv = vel.split(',').map(Number);
 return {
  set(k, d) {
   u.a.value = min(1, k * (o.al || 1) * 1.3);
   g.instanceCount = floor(n * min(1, k * 1.15) * fxLevel.k);
   me.visible = k > 0.01;
   const w = U.wind.value;
   u.mv.value.x = (u.mv.value.x + vv[0] * w * d) % (box * 64);
   u.mv.value.z = (u.mv.value.z + vv[2] * w * d) % (box * 64);
  },
  u
 };
}
export const WX = {
 rain: weather(5200, 'streak', 26, '1.1,-19.,.5', '#aebccb', '.0045', {len: 0.02, al: 0.62, lk: 1.7, far: 1, minpx: 1.9, floor: 0.36}),
 snow: weather(8200, 'streak', 20, '2.2,-1.7,.9', '#e6edf5', '.0115', {len: 0.0065, wob: '.45', lk: 1.35, soft: 1, far: 1, minpx: 1.7, floor: 0.75, dim: 1}),
 dust: weather(900, 'dot', 26, '1.6,-.12,.5', '#b99b72', '.006', {wob: '.5', al: 0.55}),
 sand: weather(4200, 'streak', 22, '-1.4,-.8,7.', '#c79c68', '.007', {len: 0.05, al: 0.5, wob: '.3'}),
 ash: weather(1500, 'dot', 26, '.5,-.75,.35', '#8f8a86', '.013', {wob: '.7', ember: true, flat: true})
};
// ---- the sandstorm's front: tall curtains of rolling dust you can see coming ----
const wg = new V.PlaneGeometry(1, 1, 48, 1),
 WL = 4,
 wallU = {uT: U.t, tN: U.tN, cl: {value: new V.Color()}, k: {value: 0}, uF: U.flash};
export const wall = Array.from({length: WL}, (_, i) => {
 const m = new V.Mesh(
  wg,
  new V.ShaderMaterial({
   transparent: true,
   depthWrite: false,
   side: V.DoubleSide,
   blending: V.CustomBlending,
   blendSrc: V.SrcAlphaFactor,
   blendDst: V.OneMinusSrcAlphaFactor,
   blendSrcAlpha: V.ZeroFactor,
   blendDstAlpha: V.OneFactor,
   uniforms: {...wallU, q: {value: i}},
   vertexShader:
    'varying vec2 u;varying vec3 W;void main(){u=uv;vec3 p=position;p.x*=520.;p.y=uv.y*74.-6.;p.z+=p.x*p.x*.0009;W=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}',
   fragmentShader: `varying vec2 u;varying vec3 W;uniform float uT,k,q,uF;uniform vec3 cl;uniform sampler2D tN;void main(){vec2 p=vec2(u.x*3.4+q*.37,u.y*.62-uT*(.006+.002*q));vec2 w=vec2(texture2D(tN,p*.7+uT*.004).r,texture2D(tN,p*.9+.4).g)-.5;float a=texture2D(tN,p*1.1+w*.35).r,b=texture2D(tN,p*3.1+w*.5).g,c=texture2D(tN,p*7.3+w).b;float n=a*.55+b*.3+c*.15;float top=.42+.11*(3.-q)+.34*(texture2D(tN,vec2(u.x*2.1+q*.3,.3+uT*.002)).r-.5);float al=smoothstep(top+.16,top-.14,u.y+(n-.5)*.55);float li=.45+1.5*(n-.28)+.35*u.y;al*=smoothstep(0.,.06,u.x)*smoothstep(1.,.94,u.x)*smoothstep(4.,30.,distance(W.xz,cameraPosition.xz));vec3 f=cl*max(li,.12);f+=uF*vec3(.4,.42,.5)*n;gl_FragColor=vec4(f,al*k*(.92-.12*q));}`
  })
 );
 m.frustumCulled = false;
 m.renderOrder = -4 + i * 0.1;
 m.visible = false;
 scene.add(m);
 return m;
});
export function drawWall(x, y, z, yaw, k, col) {
 wallU.k.value = k;
 wallU.cl.value.copy(col);
 wall.forEach((m, i) => {
  m.visible = k > 0.01;
  m.position.set(x - sin(yaw) * i * -9, y, z - cos(yaw) * i * -9);
  m.rotation.y = yaw;
 });
}

// ---- glare: a lamp that points at you. Soft, no rings, and only as bright as it faces you ----
const NG = 48,
 gq = new V.InstancedBufferGeometry();
gq.setAttribute('position', new V.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
gq.setIndex([0, 1, 2, 0, 2, 3]);
const gA = mkA(gq, NG, 'A'),
 gB = mkA(gq, NG, 'B'),
 gC = mkA(gq, NG, 'C', 3);
gq.instanceCount = 0;
const glareM = new V.Mesh(
 gq,
 new V.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: V.CustomBlending,
  blendSrc: V.OneFactor,
  blendDst: V.OneFactor,
  blendSrcAlpha: V.ZeroFactor,
  blendDstAlpha: V.OneFactor,
  uniforms: {hz: U.haze},
  vertexShader: `attribute vec4 A,B;attribute vec3 C;varying vec2 q;varying vec3 c;uniform float hz;
void main(){vec3 t=cameraPosition-A.xyz;float e=max(length(t),.01),f=dot(t/e,B.xyz),k=smoothstep(.35,.98,f)*smoothstep(1.2,4.,e)*exp(-e*.006);k=k*k;q=position.xy;c=C*k*B.w;float s=A.w*(1.+e*.04)*(.45+.75*k)*(1.+hz*.5);vec4 m=viewMatrix*vec4(A.xyz,1.);m.xyz*=1.-min(.35,e*.5)/e;m.xy+=position.xy*s;gl_Position=k<.003?vec4(2.,2.,2.,1.):projectionMatrix*m;}`,
  fragmentShader: `varying vec2 q;varying vec3 c;void main(){float r=dot(q,q);if(r>1.)discard;float e=(1.-r)*(1.-r);gl_FragColor=vec4(c*(exp(-r*90.)*3.2+exp(-r*16.)*.5+exp(-r*4.)*.1)*e,0.);}`
 })
);
glareM.frustumCulled = false;
glareM.renderOrder = 7;
scene.add(glareM);
let gn_ = 0;
export const glareStart = () => {
  gn_ = 0;
 },
 glareEnd = () => {
  gq.instanceCount = gn_;
  for (const a of [gA, gB, gC]) a.needsUpdate = true;
 };
/** a lamp at x,y,z that shines along dx,dy,dz (length 1), size in metres, strength k */
export const glare = (x, y, z, dx, dy, dz, s, k, r = 1, g = 0.86, b = 0.62) => {
 if (gn_ >= NG || k < 0.02) return;
 gA.setXYZW(gn_, x, y, z, s);
 gB.setXYZW(gn_, dx, dy, dz, k);
 gC.setXYZ(gn_++, r, g, b);
};
