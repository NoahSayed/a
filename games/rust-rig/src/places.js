// Buildings, garages, raider camps, the city and everything you can use. Built once, baked per 40 m of road and per material.
// A place is drawn with At: local x along the front, +z out of the front, y up. All sizes in metres.
import {V, G, sin, cos, hypot, min, max, abs, PI, floor, clamp, lerp, smooth, rng, sqrt} from './core.js';
import {M, U} from './look.js';
import {photo} from './mats.js';
import {
 ground,
 circ,
 rect,
 root,
 lamp,
 FIRES,
 SPAWN,
 ITEMS,
 HOT,
 ANCH,
 LAMPS,
 BLD,
 HK,
 addBreakable as brk,
 roadX,
 roadY,
 roadYaw,
 CROSS,
 BRIDGE,
 STN,
 YZ,
 rside,
 roadHW,
 WIDE,
 near,
 tube as bent
} from './world.js';
let R = rng(77);
const cR = rng(5),
 PI2 = PI / 2,
 pk = a => a[floor(R() * a.length)],
 rr = (a, b) => a + R() * (b - a);
export const GARAGES = [],
 CAMPS = [],
 INTER = [];
// ---- chunks: one group per 40 m, hidden when nobody is near ----
const CH = 40,
 CK = new Map();
export const chunk = z => {
 const k = floor(-z / CH);
 let c = CK.get(k);
 if (!c) {
  c = {k, s0: k * CH, s1: k * CH + CH, g: new V.Group(), m: new Map()};
  root.add(c.g);
  CK.set(k, c);
 }
 return c;
};
export const put = (o, z) => {
 chunk(z).g.add(o);
 return o;
};
// XC = other things to hide when far away (trees, ground); small() = small loose things, hidden sooner
export const XC = [];
const SM = new Map();
export const small = (o, s, d = 58) => {
 const k = floor(s / 20),
  q = k + '_' + d;
 let g = SM.get(q);
 if (!g) {
  g = new V.Group();
  root.add(g);
  SM.set(q, g);
  XC.push({g, s0: k * 20, s1: k * 20 + 20, d});
 }
 g.add(o);
 return o;
};
let fogRef = null;
export const setFog = f => {
 fogRef = f;
};
export function cull(eyes) {
 const fk = (G.farK || 1) * (eyes.length > 2 ? 0.75 : eyes.length > 1 ? 0.9 : 1),
  D = clamp(2.25 / max(0.008, fogRef?.density || 0.03), 46, 190);
 for (const c of CK.values()) {
  let v = false;
  for (let i = 0; i < eyes.length && !v; i++) {
   const s = -eyes[i].z;
   v = s > c.s0 - D && s < c.s1 + D;
  }
  c.g.visible = v;
  if (c.far) {
   let n = false;
   if (!v) for (const e of eyes) if (-e.z > 1000 && -e.z > c.s0 - 430 && -e.z < c.s1 + 430) n = true;
   c.far.visible = n;
  }
 }
 for (const c of XC) {
  const d = min(c.far_ ? min(D * 1.9, 170) : D, (c.d || 999) * fk);
  let v = false;
  if (c.w) {
   for (const e of eyes) {
    const s = -e.z;
    if (s > c.s0 - c.w && s < c.s1 + c.w && Math.abs(e.x - roadX(s)) > c.o) v = true;
   }
   if (c.far_) {
    if (v) {
     c.g.visible = false;
     continue;
    }
   } else {
    c.g.visible = v;
    continue;
   }
  }
  for (let i = 0; i < eyes.length && !v; i++) {
   const s = -eyes[i].z;
   v = s > c.s0 - d && s < c.s1 + d;
  }
  c.g.visible = v;
 }
 return D;
}
// ---- textures: colour in rgb, how much paint tint applies in alpha, plus a normal map from height ----
const NF = 256,
 noise = (f0, oct) => {
  const a = new Float32Array(NF * NF);
  let amp = 1,
   sum = 0;
  for (let o = 0, f = f0; o < oct; o++, f *= 2, amp *= 0.55) {
   const g = new Float32Array(f * f).map(R);
   sum += amp;
   for (let y = 0; y < NF; y++) {
    const v = (y / NF) * f,
     j = v | 0,
     j2 = ((j + 1) % f) * f;
    let q = v - j;
    q = q * q * (3 - 2 * q);
    for (let x = 0; x < NF; x++) {
     const u = (x / NF) * f,
      i = u | 0,
      i2 = (i + 1) % f;
     let p = u - i;
     p = p * p * (3 - 2 * p);
     const A = g[j * f + i],
      B = g[j2 + i];
     a[y * NF + x] += amp * (A + (g[j * f + i2] - A) * p + (B + (g[j2 + i2] - B) * p - A - (g[j * f + i2] - A) * p) * q);
    }
   }
  }
  for (let i = 0; i < a.length; i++) a[i] = clamp((a[i] / sum - 0.5) * 1.8 + 0.5, 0, 1);
  return a;
 };
const N1 = noise(4, 6),
 N2 = noise(9, 5),
 N3 = noise(32, 3),
 N4 = noise(3, 3),
 sm = (a, b, x) => {
  x = (x - a) / (b - a);
  x = x < 0 ? 0 : x > 1 ? 1 : x;
  return x * x * (3 - 2 * x);
 };
function tex(n, tile, f, bump = 1) {
 const d = new Uint8Array(n * n * 4),
  h = new Float32Array(n * n),
  o = [0, 0, 0, 1, 0],
  q = NF / n;
 for (let j = 0; j < n; j++)
  for (let i = 0; i < n; i++) {
   const k = ((j * q) | 0) * NF + ((i * q) | 0);
   f(i / n, j / n, k, o);
   const t = (j * n + i) * 4,
    g = 0.94 + R() * 0.12;
   d[t] = min(255, o[0] * g * 255);
   d[t + 1] = min(255, o[1] * g * 255);
   d[t + 2] = min(255, o[2] * g * 255);
   d[t + 3] = o[3] * 255;
   h[j * n + i] = o[4];
  }
 const m = new Uint8Array(n * n * 4),
  e = (bump * n) / tile / 2;
 for (let j = 0; j < n; j++)
  for (let i = 0; i < n; i++) {
   const dx = (h[j * n + ((i + 1) % n)] - h[j * n + ((i + n - 1) % n)]) * e,
    dy = (h[((j + 1) % n) * n + i] - h[((j + n - 1) % n) * n + i]) * e,
    l = 127 / sqrt(dx * dx + dy * dy + 1),
    t = (j * n + i) * 4;
   m[t] = 128 - dx * l;
   m[t + 1] = 128 - dy * l;
   m[t + 2] = 128 + l;
   m[t + 3] = 255;
  }
 return [d, m].map((a, i) => {
  const t = new V.DataTexture(a, n, n);
  t.wrapS = t.wrapT = V.RepeatWrapping;
  t.magFilter = V.LinearFilter;
  t.minFilter = V.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.repeat.setScalar(1 / tile);
  if (!i) t.colorSpace = V.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
 });
}
const crack = (a, w) => {
 const v = abs(a - 0.5);
 return v < w ? 1 - v / w : 0;
};
// ---- weathering: every surface gets grime, dirt splashed near the ground, and sand, moss, snow or ash on top by place ----
const REG = `float ws=-vW.z,wf=smoothstep(325.,365.,ws),ww=smoothstep(650.,695.,ws),wc=smoothstep(1002.,1060.,ws);`;
const weather = m => {
 m.onBeforeCompile = s => {
  Object.assign(s.uniforms, {tN: U.tN, uWet: U.wet});
  s.vertexShader = s.vertexShader
   .replace('#include <common>', '#include <common>\nattribute vec4 tint;attribute float gh;varying vec4 vT;varying vec3 vW;varying float vG,vUp;')
   .replace(
    '#include <begin_vertex>',
    '#include <begin_vertex>\nvT=vec4(tint.rgb*tint.rgb,tint.a);vW=(modelMatrix*vec4(position,1.)).xyz;vG=gh;vUp=(mat3(modelMatrix)*normal).y;'
   );
  s.fragmentShader = s.fragmentShader
   .replace(
    '#include <common>',
    '#include <common>\nvarying vec4 vT;varying vec3 vW;varying float vG,vUp;uniform sampler2D tN;uniform float uWet;float gDep,gWet;'
   )
   .replace(
    '#include <map_fragment>',
    `
#ifdef USE_MAP
vec4 mc=texture2D(map,vMapUv);diffuseColor.rgb*=mix(mc.rgb,mc.rgb*vT.rgb,mc.a);
#else
diffuseColor.rgb*=vT.rgb;
#endif
${REG}vec4 wa=texture2D(tN,vW.xz*.061+vW.y*.043),wb=texture2D(tN,vec2(vW.x+vW.z,vW.y*.09)*.23);
float ex=vT.a,side=1.-abs(vUp);diffuseColor.rgb*=1.-(.12+.5*ex)*smoothstep(.45,.8,wb.g*.65+wa.r*.45)*side;diffuseColor.rgb*=.86+.28*wa.g;
vec3 dep=mix(mix(mix(vec3(.25,.165,.09),vec3(.045,.045,.026),wf),vec3(.42,.47,.54),ww),vec3(.12,.115,.108),wc);
float low=exp(-max(vG,0.)*2.6)*(.35+.9*wa.g)*.75*ex*side,amt=mix(mix(mix(.62,.5,wf),1.,ww),.42,wc),tp=smoothstep(.45,.8,vUp+(wa.b-.5)*.3)*ex*amt*smoothstep(1.02-amt,1.3-amt,wa.r*.6+wb.a*.25+.45);
gDep=clamp(max(low,tp),0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,dep*(.8+.4*wa.a),gDep);gWet=ex*uWet*wf*(1.-ww*(1.-wc))*(1.-gDep*.6);diffuseColor.rgb*=1.-.3*gWet;`
   )
   .replace(
    '#include <roughnessmap_fragment>',
    '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(roughnessFactor,.95,gDep),roughnessFactor*.45,gWet*(.3+.7*step(.3,vUp)));'
   )
   .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-gDep;');
 };
 return m;
};
// `gl`: how much of a lamp or the moon a flat window may throw back; without it a whole pane goes white
const mat = (t, o = {}, gl) => {
 const m = weather(new V.MeshStandardMaterial({map: t?.[0] || null, normalMap: t?.[1] || null, roughness: 0.9, ...o}));
 if (gl) {
  const pre = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
   pre.call(m, s, r);
   const a = '#include <lights_fragment_end>';
   if (!s.fragmentShader.includes(a)) console.warn('glare: no hook');
   s.fragmentShader = s.fragmentShader.replace(a, a + '\nreflectedLight.directSpecular*=' + gl.toFixed(2) + ';');
  };
 }
 return m;
};
const planks = (n, gap) => (u, v, k, o) => {
 const p = v * n,
  i = p | 0,
  f = p - i,
  e = min(f, 1 - f),
  g = N1[((i * 37) % NF) * NF + (((u * NF + i * 61) | 0) % NF)],
  w = N3[((v * NF * 1.0) | 0) * NF + (((u * NF * 0.12 + i * 29) | 0) % NF)],
  c = 0.5 + 0.28 * (w - 0.5) + 0.3 * (g - 0.5) + (((i * 7919) % 13) / 13 - 0.5) * 0.18,
  s = sm(0, gap, e);
 o[0] = c * 1.06 * s;
 o[1] = c * 0.92 * s;
 o[2] = c * 0.74 * s;
 o[3] = 0.85;
 o[4] = s * 0.012 + w * 0.004;
 const nail = abs(((u * 2) % 1) - 0.06) < 0.006 && abs(f - 0.5) < 0.22 && abs(abs(f - 0.5) - 0.2) < 0.03;
 if (nail) {
  o[0] = o[1] = o[2] = 0.15;
 }
};
// Rooms behind the windows without building them: for each pane the shader follows your line of sight into a box and paints the wall it meets.
// The idea is "interior mapping" (Joost van Dongen, 2008), used the same way in three.js's SkyscraperGenerator. Lamps light the room because it is the pane's colour.
const rooms = m => {
 const pre = m.onBeforeCompile;
 m.onBeforeCompile = (s, r) => {
  pre.call(m, s, r);
  s.vertexShader = s.vertexShader
   .replace('#include <common>', '#include <common>\nvarying vec3 vRp,vRn;')
   .replace('#include <project_vertex>', '#include <project_vertex>\nvRp=(modelMatrix*vec4(transformed,1.)).xyz;vRn=mat3(modelMatrix)*normal;');
  s.fragmentShader = s.fragmentShader
   .replace(
    '#include <common>',
    `#include <common>
varying vec3 vRp,vRn;vec3 rGlow;float rh_(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
vec3 room_(vec3 P,vec3 N,vec3 R,out float lit){vec3 T=normalize(vec3(N.z,0.,-N.x)),S=vec3(3.3,2.95,4.2);vec3 p=vec3(dot(P,T),P.y,0.),r=vec3(dot(R,T),R.y,-dot(R,N));r.z=max(r.z,.02);vec3 id=vec3(floor(p.xy/S.xy),floor(dot(P,N)*.2));float a=rh_(id+3.1),b=rh_(id+7.7);
 vec2 q=fract(p.xy/S.xy)*S.xy;vec2 tt=(mix(vec2(0.),S.xy,step(0.,r.xy))-q)/(r.xy+sign(r.xy)*1e-4+1e-6);float tz=S.z/r.z,t=min(tz,min(tt.x,tt.y));vec3 h=vec3(q,0.)+r*t;vec3 w=mix(vec3(.30,.27,.22),b<.5?vec3(.20,.27,.26):vec3(.33,.22,.17),a);vec3 c;
 if(t==tt.y)c=r.y>0.?vec3(.34,.33,.30):vec3(.17,.12,.08)*(.8+.4*step(.5,fract(h.x*3.)));else{c=w*(.75+.25*step(.9,h.y));c=mix(c,vec3(.14,.1,.07),step(h.y,.14));
  if(t==tz){float d=abs(h.x-S.x*(.3+.4*a));c=mix(c,vec3(.09,.06,.045),step(d,.45)*step(h.y,2.05));c=mix(c,vec3(.42,.4,.34)*(.4+.6*b),step(abs(h.x-S.x*(.75-.4*a)),.3)*step(abs(h.y-1.6),.22));}}
 // something dark standing in the room, half way in
 float ty=(1.3+1.5*b)/r.z;vec2 f=q+r.xy*ty;if(ty<t){float fw=.4+.5*a,fx=S.x*(.2+.6*b);if(abs(f.x-fx)<fw&&f.y<.55+1.2*a*b)c=mix(vec3(.10,.075,.055),vec3(.13,.13,.12),a),h=vec3(f,ty*r.z);}
 // curtains and boards hang just behind the glass
 float cu=b>.55?.5+1.1*fract(a*7.):0.,e=min(q.x,S.x-q.x);if(e<cu){c=mix(vec3(.30,.26,.2),vec3(.26,.1,.08),step(.6,a))*(.65+.35*sin(q.x*34.));h.z=.1;}
 lit=step(.952,rh_(id+1.3));return c*(1.-.16*h.z);}`
   )
   .replace(
    '#include <color_fragment>',
    `#include <color_fragment>
 {vec3 N_=normalize(vRn);rGlow=vec3(0.);if(abs(N_.y)<.5){vec3 V_=normalize(vRp-cameraPosition);if(dot(V_,N_)>0.)N_=-N_;float lit;vec3 c_=room_(vRp-N_*.02,N_,V_,lit);float dst=distance(vRp,cameraPosition);diffuseColor.rgb=mix(c_*.8,diffuseColor.rgb,.25);rGlow=c_*lit*vec3(1.,.55,.22)*1.1;}}`
   )
   .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=rGlow;');
 };
 m.customProgramCacheKey = () => 'rooms';
 return m;
};
const blank = () =>
 [0, 1].map(i => {
  const t = new V.DataTexture(new Uint8Array([140, 140, 140, 255]), 1, 1);
  t.wrapS = t.wrapT = V.RepeatWrapping;
  t.magFilter = V.LinearFilter;
  t.minFilter = V.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  if (!i) t.colorSpace = V.SRGBColorSpace;
  return t;
 });
export const X = {
 plaster: mat(
  tex(512, 4, (u, v, k, o) => {
   const a = N1[k],
    b = N2[k],
    c = N3[k],
    ch = sm(0.735, 0.775, b * 0.4 + a * 0.42 + c * 0.17 + N4[k] * 0.1),
    cr = crack(N4[k], 0.004) * (a > 0.5);
   const g = 0.78 + 0.16 * (a - 0.5) + 0.1 * (c - 0.5) - cr * 0.4;
   o[0] = lerp(g, 0.46, ch);
   o[1] = lerp(g * 0.985, 0.4, ch);
   o[2] = lerp(g * 0.95, 0.33, ch);
   o[3] = 1 - ch;
   o[4] = c * 0.003 - ch * 0.012 - cr * 0.006;
  }),
  {roughness: 0.93}
 ),
 brick: mat(
  tex(512, 2, (u, v, k, o) => {
   const r = v * 26,
    j = r | 0,
    x = u * 8 + (j % 2) * 0.5,
    i = (x | 0) % 8,
    fx = x - (x | 0),
    fy = r - j,
    e = min(min(fx, 1 - fx) * 3, min(fy, 1 - fy)),
    b = sm(0.06, 0.13, e + 0.06 * (N3[k] - 0.5)),
    q = ((i * 73 + j * 151) % 17) / 17,
    c = 0.62 + 0.3 * (q - 0.5) + 0.25 * (N2[k] - 0.5);
   o[0] = lerp(0.42, c * 1.02, b);
   o[1] = lerp(0.4, c * 0.86, b);
   o[2] = lerp(0.37, c * 0.78, b);
   o[3] = b;
   o[4] = b * 0.008 + N3[k] * 0.003;
  }),
  {roughness: 0.95}
 ),
 conc: mat(
  tex(512, 3.2, (u, v, k, o) => {
   const a = N1[k],
    c = N3[k],
    e = min(u % 0.5, 0.5 - (u % 0.5), v % 0.5, 0.5 - (v % 0.5)) * 2,
    s = sm(0.004, 0.012, e),
    pit = c > 0.86 && N2[k] > 0.55 ? 1 : 0,
    st = sm(0.55, 0.85, N2[k]);
   const g = (0.6 + 0.24 * (a - 0.5) + 0.08 * (c - 0.5)) * (1 - 0.3 * st) * (0.55 + 0.45 * s) * (1 - pit * 0.35);
   o[0] = g * 1.0;
   o[1] = g * 0.985;
   o[2] = g * 0.95;
   o[3] = 1;
   o[4] = s * 0.006 + c * 0.002 - pit * 0.006 - crack(N4[k], 0.004) * 0.006;
  }),
  {roughness: 0.92}
 ),
 metal: mat(
  tex(512, 2.2, (u, v, k, o) => {
   const a = N1[k],
    b = N2[k],
    c = N3[k],
    ru = sm(0.66, 0.72, a * 0.62 + b * 0.42),
    ed = sm(0.6, 0.66, a * 0.62 + b * 0.42) - ru,
    g = 0.74 + 0.12 * (b - 0.5);
   o[0] = lerp(g, 0.3 + 0.25 * c, ru);
   o[1] = lerp(g, 0.16 + 0.12 * c, ru);
   o[2] = lerp(g, 0.08 + 0.06 * c, ru);
   o[3] = 1 - ru;
   if (ed > 0) {
    o[0] *= 1 - ed * 0.35;
    o[1] *= 1 - ed * 0.5;
    o[2] *= 1 - ed * 0.55;
   }
   o[4] = -ru * 0.002 + ru * c * 0.003 + b * 0.0015;
  }),
  {roughness: 0.52, metalness: 0.35}
 ),
 corr: mat(
  tex(256, 1.2, (u, v, k, o) => {
   const w = sin(u * PI * 2 * 14),
    a = N1[k],
    b = N2[((v * NF * 0.25) | 0) * NF + ((u * NF) | 0)],
    ru = sm(0.57, 0.76, a * 0.5 + b * 0.55),
    g = 0.62 + 0.14 * w + 0.1 * (a - 0.5);
   o[0] = lerp(g, 0.36 + 0.1 * w, ru);
   o[1] = lerp(g, 0.19 + 0.06 * w, ru);
   o[2] = lerp(g, 0.095 + 0.03 * w, ru);
   o[3] = 1 - ru * 0.9;
   const lap = v < 0.02 ? 1 : 0;
   if (lap) {
    o[0] *= 0.4;
    o[1] *= 0.4;
    o[2] *= 0.4;
   }
   o[4] = w * 0.011;
  }),
  {roughness: 0.62, metalness: 0.4, side: V.DoubleSide}
 ),
 wood: mat(tex(512, 1.4, planks(8, 0.05), 1.4), {roughness: 0.85}),
 tar: mat(
  tex(512, 5, (u, v, k, o) => {
   const a = N1[k],
    b = N2[k],
    c = N3[k],
    cr = max(crack(N4[k], 0.0035), crack(b, 0.006) * (a > 0.55)),
    pa = sm(0.62, 0.63, N4[(k + 9000) % 65536]);
   let g = 0.215 + 0.1 * (c - 0.5) + 0.07 * (a - 0.5) - pa * 0.05;
   g *= 1 - cr * 0.7;
   o[0] = g;
   o[1] = g * 1.0;
   o[2] = g * 1.02;
   o[3] = 1;
   o[4] = c * 0.004 - cr * 0.012 - pa * 0.002;
  }),
  {roughness: 0.86}
 ),
 slab: mat(
  tex(512, 2.4, (u, v, k, o) => {
   const x = u * 4,
    y = v * 4 + ((x | 0) % 2) * 0.5,
    e = min(x % 1, 1 - (x % 1), y % 1, 1 - (y % 1)),
    s = sm(0.012, 0.04, e),
    q = (((x | 0) * 5 + (y | 0) * 3) % 7) / 7,
    g = (0.46 + 0.12 * (q - 0.5) + 0.16 * (N1[k] - 0.5) + 0.08 * (N3[k] - 0.5)) * (0.4 + 0.6 * s) * (1 - 0.5 * crack(N2[k], 0.005) * (q > 0.5));
   o[0] = g;
   o[1] = g * 0.98;
   o[2] = g * 0.93;
   o[3] = 1;
   o[4] = s * 0.008 + q * 0.003 + N3[k] * 0.002;
  }),
  {roughness: 0.9}
 ),
 tile: mat(
  tex(256, 1.2, (u, v, k, o) => {
   const x = u * 4,
    y = v * 4,
    e = min(x % 1, 1 - (x % 1), y % 1, 1 - (y % 1)),
    s = sm(0.015, 0.045, e),
    q = (((x | 0) * 3 + (y | 0) * 5) % 4) / 4,
    g = (0.7 + 0.08 * (q - 0.5) - 0.35 * sm(0.5, 0.85, N1[k]) + 0.05 * (N3[k] - 0.5)) * (0.35 + 0.65 * s);
   o[0] = g;
   o[1] = g * 0.98;
   o[2] = g * 0.92;
   o[3] = 1;
   o[4] = s * 0.003;
  }),
  {roughness: 0.5}
 ),
 cloth: mat(
  tex(256, 1, (u, v, k, o) => {
   const w = sin(u * PI * 2 * 48) * sin(v * PI * 2 * 48),
    g = 0.72 + 0.07 * w + 0.24 * (N1[k] - 0.5);
   o[0] = g;
   o[1] = g * 0.98;
   o[2] = g * 0.94;
   o[3] = 1;
   o[4] = w * 0.001 + N1[k] * 0.02;
  }),
  {roughness: 0.97, side: V.DoubleSide}
 ),
 stone: mat(blank(), {roughness: 0.95}),
 bone: mat(blank(), {roughness: 0.8}),
 plain: mat(null, {roughness: 0.8}),
 gloss: mat(null, {roughness: 0.32, metalness: 0.08}),
 chrome: mat(null, {roughness: 0.3, metalness: 0.85}),
 glass: rooms(mat(null, {roughness: 0.12, metalness: 0}, 0.3)),
 // car windows: you can see the seats through them
 carGlass: mat(null, {roughness: 0.42, metalness: 0.1, transparent: true, opacity: 0.42, depthWrite: false, side: V.DoubleSide}, 0.12),
 rubber: mat(null, {roughness: 0.88})
 // ground slabs in the city take more dirt than walls
};
// ---- real photos on the walls (CC0, assets/CREDITS.md): they replace the drawn bricks and boards, or lie under our own seams, cracks and rust ----
// [photo, pixels, metres per picture, how much of its own colour stays, depth, 1 = photo only, brightness]
const SHOTS = {
 plaster: ['stain', 1024, 3.6, 0.5, 0.006, 1, 0.74],
 brick: ['brick2', 1024, 2.6, 0.55, 0.016, 1, 0.7],
 conc: ['concrete', 1024, 3.2, 0.2, 0.006, 0, 1],
 metal: ['green', 512, 2.2, 0, 0.003, 0, 1],
 corr: ['corr', 512, 1.5, 0.25, 0.02, 1, 0.62],
 wood: ['planks', 1024, 2.1, 0.5, 0.012, 1, 0.62],
 tar: ['gravel', 512, 2.5, 0.2, 0.01, 0, 1],
 slab: ['concrete', 512, 2.4, 0.3, 0.006, 0, 1],
 tile: ['tiles', 512, 1.6, 0.6, 0.004, 1, 0.62],
 stone: ['stone', 768, 2.4, 0.6, 0.03, 1, 0.6],
 bone: ['stain', 512, 2.6, 0.6, 0.02, 1, 0.7]
};
export const dressed = Promise.all(
 Object.entries(SHOTS).map(async ([k, [src, n, tile, keep, dep, only, br]]) => {
  const im = await photo(src),
   c = document.createElement('canvas');
  c.width = c.height = n;
  const x = c.getContext('2d', {willReadFrequently: true});
  x.setTransform(1, 0, 0, -1, 0, n);
  x.drawImage(im, 0, 0, n, n);
  const p = x.getImageData(0, 0, n, n).data,
   m = [0, 0, 0],
   N = n * n;
  for (let i = 0; i < N * 4; i += 16) for (let j = 0; j < 3; j++) m[j] += (p[i + j] * 4) / N;
  const lm = m[0] * 0.3 + m[1] * 0.6 + m[2] * 0.1;
  const t = X[k].map,
   q = X[k].normalMap,
   old = t.image.data,
   on = t.image.width,
   oq = q.image.data,
   d = new Uint8Array(N * 4),
   h = new Float32Array(N),
   nm = new Uint8Array(N * 4);
  for (let j = 0; j < n; j++)
   for (let i = 0; i < n; i++) {
    const a = (j * n + i) * 4,
     l = (p[a] * 0.3 + p[a + 1] * 0.6 + p[a + 2] * 0.1) / lm,
     o = ((((j * on) / n) | 0) * on + (((i * on) / n) | 0)) * 4;
    h[j * n + i] = min(1.5, l);
    for (let e = 0; e < 3; e++) {
     const r = (l + (p[a + e] / m[e] - l) * 0.6) * (1 + (m[e] / lm - 1) * keep);
     d[a + e] = min(255, (only ? br * 255 : old[o + e]) * r);
    }
    d[a + 3] = only ? 255 : old[o + 3];
   }
  const e = (dep * n) / tile / 2;
  for (let j = 0; j < n; j++)
   for (let i = 0; i < n; i++) {
    const a = (j * n + i) * 4,
     o = ((((j * on) / n) | 0) * on + (((i * on) / n) | 0)) * 4,
     z = only ? 0 : max(0.2, oq[o + 2] / 127.5 - 1);
    let dx = (h[j * n + ((i + 1) % n)] - h[j * n + ((i + n - 1) % n)]) * e,
     dy = (h[((j + 1) % n) * n + i] - h[((j + n - 1) % n) * n + i]) * e;
    if (!only) {
     dx -= (oq[o] / 127.5 - 1) / z;
     dy -= (oq[o + 1] / 127.5 - 1) / z;
    }
    const w = 127 / sqrt(dx * dx + dy * dy + 1);
    nm[a] = 128 - dx * w;
    nm[a + 1] = 128 - dy * w;
    nm[a + 2] = 128 + w;
    nm[a + 3] = 255;
   }
  for (const [u, v] of [
   [t, d],
   [q, nm]
  ]) {
   u.dispose();
   u.image = {data: v, width: n, height: n};
   if (only) u.repeat.setScalar(1 / tile);
   u.needsUpdate = true;
  }
 })
);
const pane = new V.MeshStandardMaterial({
 color: '#7f9298',
 transparent: true,
 opacity: 0.2,
 roughness: 0.07,
 metalness: 0.4,
 depthWrite: false,
 side: V.DoubleSide
});
const netTex = (() => {
 const c = document.createElement('canvas');
 c.width = c.height = 128;
 const x = c.getContext('2d');
 x.strokeStyle = '#8b9095';
 x.lineWidth = 5;
 for (let i = -128; i <= 128; i += 32)
  for (const q of [1, -1]) {
   x.beginPath();
   x.moveTo(q > 0 ? i : 128 - i, 0);
   x.lineTo(q > 0 ? i + 128 : -i, 128);
   x.stroke();
  }
 const t = new V.CanvasTexture(c);
 t.wrapS = t.wrapT = V.RepeatWrapping;
 t.repeat.setScalar(4);
 t.colorSpace = V.SRGBColorSpace;
 return t;
})();
X.net = new V.MeshStandardMaterial({map: netTex, alphaTest: 0.3, transparent: false, side: V.DoubleSide, roughness: 0.5, metalness: 0.6});
X.pane = pane;
X.pane.nc = X.net.nc = true;
// ---- one picture sheet for every sign, label and poster ----
const AT = 1024,
 AH = 2048,
 AC = document.createElement('canvas');
AC.width = AT;
AC.height = AH;
const ax = AC.getContext('2d'),
 AU = {};
let px = 0,
 py = 0,
 ph = 0;
function art(n, w, h, f) {
 if (px + w > AT) {
  px = 0;
  py += ph + 2;
  ph = 0;
 }
 const x = ax;
 x.save();
 x.translate(px, py);
 x.beginPath();
 x.rect(0, 0, w, h);
 x.clip();
 f(x, w, h);
 x.restore();
 AU[n] = [(px + 0.5) / AT, 1 - (py + h - 0.5) / AH, (px + w - 0.5) / AT, 1 - (py + 0.5) / AH, w / h];
 px += w + 2;
 ph = max(ph, h);
 if (py + h > AH) console.warn('sign sheet full', n);
}
const wear = (x, w, h, k = 1) => {
 for (let i = 0; i < ((w * h) / 160) * k; i++) {
  x.fillStyle = R() < 0.5 ? `rgba(24,16,9,${R() * 0.4})` : `rgba(190,170,140,${R() * 0.16})`;
  x.fillRect(R() * w, R() * h, 1 + R() * 6, 1 + R() * 3);
 }
 for (let i = 0; i < 7 * k; i++) {
  x.fillStyle = `rgba(50,28,14,${0.1 + R() * 0.25})`;
  const a = R() * w;
  x.fillRect(a, R() * h * 0.5, 1 + R() * 3, h);
 }
};
const txt = (x, t, cx, y, p, c, f = '"Arial Narrow",Arial,sans-serif', wt = 700, mw = 0) => {
 x.fillStyle = c;
 x.font = `${wt} ${p}px ${f}`;
 x.textAlign = 'center';
 x.fillText(t, cx, y, mw || 999);
};
const board = (n, w, h, bg, fg, lines, p, o = {}) =>
 art(n, w, h, x => {
  x.fillStyle = bg;
  x.fillRect(0, 0, w, h);
  if (o.edge) {
   x.strokeStyle = fg;
   x.lineWidth = o.edge;
   x.strokeRect(o.edge + 2, o.edge + 2, w - o.edge * 2 - 4, h - o.edge * 2 - 4);
  }
  lines.forEach((l, i) => txt(x, l, w / 2, h / 2 + p * 0.36 + (i - (lines.length - 1) / 2) * p * 1.08, p, fg, o.font, 700, w - 26));
  wear(x, w, h, o.wear ?? 1);
 });
function sheet() {
 board('dusty', 384, 96, '#6b1f16', '#e6d3a8', ["DUSTY'S REPAIRS"], 50, {edge: 4});
 board('fuel', 256, 96, '#8a2416', '#f2dcb4', ['LAST FUEL'], 54, {edge: 4});
 board('diner', 256, 96, '#17393d', '#f0d9a0', ['DINER'], 72, {font: 'Georgia,serif'});
 board('motel', 128, 256, '#1d2d4a', '#f3c27a', ['M', 'O', 'T', 'E', 'L'], 46);
 board('store', 384, 72, '#2d4a2c', '#e9e2c6', ['GENERAL STORE'], 50);
 board('pharm', 256, 72, '#e2e4dc', '#1f6a45', ['PHARMACY'], 48);
 board('cafe', 256, 72, '#3a2318', '#e8cf9f', ['Corner Cafe'], 44, {font: 'Georgia,serif'});
 board('guns', 256, 72, '#22252a', '#d2b36a', ['HUNTING & ARMS'], 36);
 board('park', 256, 96, '#1b3f7a', '#f1f1ea', ['P  CAR PARK'], 44);
 board('police', 256, 64, '#152a52', '#e8ecf2', ['POLICE'], 46);
 board('hotel', 256, 72, '#4a1d22', '#ecd7a5', ['GRAND HOTEL'], 40, {font: 'Georgia,serif'});
 board('inn', 256, 96, '#2c2016', '#e3c48b', ['MOUNTAIN INN'], 38, {font: 'Georgia,serif'});
 board('rescue', 256, 96, '#a3231c', '#f3efe6', ['MOUNTAIN', 'RESCUE'], 38);
 board('mill', 256, 96, '#3b2c1a', '#e0cda0', ['HOLLOW CREEK', 'SAWMILL'], 34);
 board('ranger', 256, 72, '#2c3d22', '#e6d9a6', ['FOREST RANGER'], 36);
 board('laundry', 256, 64, '#d5d9d6', '#2b5c86', ['LAUNDRY'], 44);
 board('book', 256, 64, '#5d1f2c', '#ead9b4', ['BOOKS & NEWS'], 36);
 board('bank', 256, 64, '#c9c2ae', '#2a2c30', ['CITY BANK'], 42, {font: 'Georgia,serif'});
 board('keep', 128, 96, '#d9d3bd', '#a01d14', ['KEEP', 'OUT'], 42, {edge: 4});
 board('stop', 192, 96, '#b5a98c', '#7d1710', ['STOP AND PAY'], 28, {font: 'Impact,sans-serif'});
 board('turn', 192, 96, '#8d8168', '#1d1712', ['TURN BACK'], 34, {font: 'Impact,sans-serif'});
 board('bridge', 192, 96, '#24402f', '#d7dccb', ['BRIDGE', '200 M'], 36, {edge: 3});
 board('city', 192, 96, '#24402f', '#d7dccb', ['CITY', 'CENTRE'], 38, {edge: 3});
 board('evac', 192, 96, '#1d4d8f', '#e8ecf2', ['EVACUATION', 'ROUTE'], 30, {edge: 3});
 board('convoy', 192, 96, '#3f5a48', '#e8ecd8', ['CONVOY', 'WAIT HERE'], 32, {edge: 3});
 board('ice', 128, 64, '#dfe8ee', '#1d5c96', ['ICE'], 54);
 board('open', 96, 48, '#15110f', '#ff6a4a', ['OPEN'], 32);
 board('air', 96, 64, '#29486b', '#eef0ea', ['AIR', 'WATER'], 24);
 board('work', 128, 48, '#1a1a1a', '#e0b23a', ['WORKSHOP'], 24);
 board('low', 128, 48, '#d8a528', '#17140f', ['4.6 M'], 36, {edge: 3});
 art('price', 160, 224, (x, w, h) => {
  x.fillStyle = '#e3dcc8';
  x.fillRect(0, 0, w, h);
  x.fillStyle = '#8a2416';
  x.fillRect(0, 0, w, 56);
  txt(x, 'LAST FUEL', 80, 37, 27, '#f2dcb4');
  ['UNLEADED', 'DIESEL', 'KEROSENE'].forEach((t, i) => {
   txt(x, t, 80, 76 + i * 52, 15, '#2b2a28');
   x.fillStyle = '#15140f';
   x.fillRect(22, 82 + i * 52, 116, 28);
   txt(x, ['SOLD OUT', '9.99', '- . - -'][i], 80, 103 + i * 52, 20, '#ffb04a', '"Courier New",monospace');
  });
  wear(x, w, h);
 });
 art('pump', 96, 128, (x, w, h) => {
  x.fillStyle = '#d8d2c2';
  x.fillRect(0, 0, w, h);
  x.fillStyle = '#10150f';
  x.fillRect(10, 10, 76, 46);
  txt(x, '00.00', 48, 30, 20, '#8fae72', '"Courier New",monospace');
  txt(x, '00.0 L', 48, 50, 16, '#8fae72', '"Courier New",monospace');
  x.fillStyle = '#8a2416';
  x.fillRect(0, 66, 96, 22);
  txt(x, 'DIESEL', 48, 83, 17, '#f2dcb4');
  for (let i = 0; i < 3; i++) {
   x.fillStyle = '#3a3a38';
   x.fillRect(14 + i * 25, 97, 18, 18);
  }
  wear(x, w, h, 1.4);
 });
 art('vend', 128, 224, (x, w, h) => {
  x.fillStyle = '#16282f';
  x.fillRect(0, 0, w, h);
  for (let j = 0; j < 5; j++)
   for (let i = 0; i < 4; i++)
    if (R() < 0.72) {
     x.fillStyle = pk(['#b2452f', '#c9a23c', '#4d7a52', '#5a7fa0', '#c8c0ae']);
     x.fillRect(10 + i * 20, 14 + j * 34, 13, 24);
    }
  x.strokeStyle = '#7c8a8e';
  for (let j = 0; j < 5; j++) {
   x.fillStyle = '#7c8a8e';
   x.fillRect(6, 40 + j * 34, 84, 3);
  }
  x.fillStyle = '#b8b4a8';
  x.fillRect(96, 0, 32, h);
  x.fillStyle = '#222';
  x.fillRect(102, 60, 20, 30);
  x.fillRect(102, 104, 20, 8);
  x.fillRect(12, 190, 72, 26);
  wear(x, w, h);
 });
 art('missing', 72, 96, (x, w, h) => {
  x.fillStyle = '#cfc7b0';
  x.fillRect(0, 0, w, h);
  txt(x, 'MISSING', 36, 16, 15, '#7d1710');
  x.fillStyle = '#6b665a';
  x.fillRect(18, 22, 36, 40);
  x.fillStyle = '#a39a86';
  x.beginPath();
  x.arc(36, 38, 10, 0, 7);
  x.fill();
  x.fillRect(24, 50, 24, 12);
  for (let i = 0; i < 4; i++) {
   x.fillStyle = '#5a564c';
   x.fillRect(10, 68 + i * 6, 52 - R() * 16, 2);
  }
  wear(x, w, h, 2);
 });
 art('evacp', 72, 96, (x, w, h) => {
  x.fillStyle = '#d9b23a';
  x.fillRect(0, 0, w, h);
  txt(x, 'STAY', 36, 24, 20, '#1a1712');
  txt(x, 'INSIDE', 36, 42, 18, '#1a1712');
  for (let i = 0; i < 6; i++) {
   x.fillStyle = '#4a4018';
   x.fillRect(8, 52 + i * 6, 56 - R() * 18, 2);
  }
  wear(x, w, h, 2);
 });
 art('map', 128, 96, (x, w, h) => {
  x.fillStyle = '#c4c3a0';
  x.fillRect(0, 0, w, h);
  x.strokeStyle = '#8a9870';
  for (let i = 0; i < 9; i++) {
   x.beginPath();
   x.ellipse(40 + i * 3, 40, 12 + i * 9, 8 + i * 7, 0.4, 0, 7);
   x.stroke();
  }
  x.strokeStyle = '#a33022';
  x.lineWidth = 2.5;
  x.beginPath();
  x.moveTo(8, 90);
  x.bezierCurveTo(40, 60, 70, 80, 120, 6);
  x.stroke();
  wear(x, w, h);
 });
 art('graf1', 192, 96, (x, w, h) => {
  x.fillStyle = '#77736a';
  x.fillRect(0, 0, w, h);
  txt(x, 'NO GODS', 96, 42, 34, '#8a1c14', 'Impact,sans-serif');
  txt(x, 'NO FUEL', 96, 82, 36, '#8a1c14', 'Impact,sans-serif');
  for (let i = 0; i < 8; i++) {
   x.fillStyle = 'rgba(138,28,20,.8)';
   x.fillRect(20 + R() * 150, 40 + R() * 40, 2, 10 + R() * 24);
  }
  wear(x, w, h);
 });
 art('graf2', 192, 96, (x, w, h) => {
  x.fillStyle = '#6f6a62';
  x.fillRect(0, 0, w, h);
  txt(x, 'THEY HEAR', 96, 42, 32, '#d6d2c4', 'Impact,sans-serif');
  txt(x, 'ENGINES', 96, 82, 36, '#d6d2c4', 'Impact,sans-serif');
  wear(x, w, h);
 });
 art('gauge', 64, 64, (x, w, h) => {
  x.fillStyle = '#22262a';
  x.fillRect(0, 0, w, h);
  x.fillStyle = '#d8d4c6';
  x.beginPath();
  x.arc(32, 32, 24, 0, 7);
  x.fill();
  x.strokeStyle = '#a01d14';
  x.lineWidth = 3;
  x.beginPath();
  x.moveTo(32, 32);
  x.lineTo(18, 20);
  x.stroke();
 });
 art('cross', 64, 64, (x, w, h) => {
  x.fillStyle = '#e6e3da';
  x.fillRect(0, 0, w, h);
  x.fillStyle = '#a3231c';
  x.fillRect(25, 10, 14, 44);
  x.fillRect(10, 25, 44, 14);
  wear(x, w, h, 0.6);
 });
 art('chev', 192, 48, (x, w, h) => {
  x.fillStyle = '#d8a528';
  x.fillRect(0, 0, w, h);
  x.fillStyle = '#17140f';
  for (let i = -1; i < 8; i++) {
   x.beginPath();
   x.moveTo(i * 32, 48);
   x.lineTo(i * 32 + 24, 0);
   x.lineTo(i * 32 + 40, 0);
   x.lineTo(i * 32 + 16, 48);
   x.fill();
  }
  wear(x, w, h);
 });
 art('bill', 256, 128, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#5f8797');
  g.addColorStop(0.6, '#c7a878');
  g.addColorStop(1, '#7a5a3a');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
  x.fillStyle = '#4a3a2c';
  x.beginPath();
  x.moveTo(0, 92);
  x.lineTo(60, 58);
  x.lineTo(110, 86);
  x.lineTo(170, 50);
  x.lineTo(256, 90);
  x.lineTo(256, 128);
  x.lineTo(0, 128);
  x.fill();
  txt(x, 'LAKE HOLLOW', 128, 40, 32, '#f2e7cd', 'Georgia,serif');
  txt(x, 'Families start here', 128, 64, 15, '#f2e7cd', 'Georgia,serif');
  x.fillStyle = '#9c9485';
  x.beginPath();
  x.moveTo(170, 0);
  x.lineTo(256, 0);
  x.lineTo(256, 70);
  x.lineTo(215, 52);
  x.lineTo(196, 24);
  x.fill();
  wear(x, w, h, 2);
 });
 art('books', 128, 48, (x, w, h) => {
  x.fillStyle = '#17120d';
  x.fillRect(0, 0, w, h);
  for (let i = 0; i < 128;) {
   const q = 3 + R() * 5;
   x.fillStyle = pk(['#5a2a22', '#2f4a3c', '#6b5a34', '#28384f', '#7b7462', '#40303c']);
   x.fillRect(i, 4 + R() * 14, q, 48);
   i += q + 0.6;
  }
 });
 art('screen', 64, 48, (x, w, h) => {
  x.fillStyle = '#0a0f0c';
  x.fillRect(0, 0, w, h);
  for (let i = 0; i < 6; i++) {
   x.fillStyle = '#3f7a52';
   x.fillRect(5, 6 + i * 6, 10 + R() * 40, 2);
  }
 });
 for (const [k, c] of [
  ['plateA', '#d9d6c8'],
  ['plateB', '#d8b63c']
 ])
  art(k, 64, 20, (x, w, h) => {
   x.fillStyle = c;
   x.fillRect(0, 0, w, h);
   txt(x, k === 'plateA' ? 'HC 4471' : 'RX 2093', 32, 16, 15, '#1b1a18');
   wear(x, w, h);
  });
 {
  const r0 = R;
  R = rng(311);
  board('yard', 384, 64, '#2a2621', '#d8b25a', ['LAST SAFE YARD'], 44, {edge: 4, font: 'Impact,sans-serif'});
  board('hwA', 256, 112, '#1c4a34', '#e4e8dc', ['BORDER   2 KM', 'REDFIELD   1/4 KM'], 25, {edge: 4});
  board('hwB', 256, 112, '#1d4d8f', '#e8ecf2', ['EVACUATION ROUTE', 'ALL LANES OUT'], 27, {edge: 4});
  board('hwC', 256, 112, '#17140f', '#ffb43a', ['BORDER CLOSED', 'STAY IN YOUR CAR'], 27, {edge: 4});
  R = r0;
 }
 const t = new V.CanvasTexture(AC);
 t.colorSpace = V.SRGBColorSpace;
 t.anisotropy = 8;
 return t;
}
const ATEX = sheet();
X.sign = weather(new V.MeshStandardMaterial({map: ATEX, roughness: 0.75}));
X.lit = new V.MeshBasicMaterial({map: ATEX, color: new V.Color(1.7, 1.6, 1.5)});
X.lit.nc = true;
X.bulb = new V.MeshBasicMaterial({vertexColors: false, color: new V.Color(1.5, 1.25, 0.9)});
X.bulb.nc = true;
// ---- mesh buffers ----
const TC = new Map(),
 tcol = h => {
  let c = TC.get(h);
  if (!c) {
   const q = new V.Color(h);
   c = [sqrt(q.r) * 255, sqrt(q.g) * 255, sqrt(q.b) * 255];
   TC.set(h, c);
  }
  return c;
 };
class Buf {
 constructor() {
  this.n = 0;
  this.i = 0;
  this.cap = 1024;
  this.ic = 1536;
  this.P = new Float32Array(3072);
  this.N = new Int8Array(4096);
  this.U = new Float32Array(2048);
  this.T = new Uint8Array(4096);
  this.G = new Float32Array(1024);
  this.I = new Uint32Array(1536);
 }
 room(v, t) {
  if (this.n + v > this.cap) {
   while (this.n + v > this.cap) this.cap *= 2;
   for (const [k, w] of [
    ['P', 3],
    ['N', 4],
    ['U', 2],
    ['T', 4],
    ['G', 1]
   ]) {
    const a = new this[k].constructor(this.cap * w);
    a.set(this[k]);
    this[k] = a;
   }
  }
  if (this.i + t > this.ic) {
   while (this.i + t > this.ic) this.ic *= 2;
   const a = new Uint32Array(this.ic);
   a.set(this.I);
   this.I = a;
  }
 }
 geo(nc) {
  const g = new V.BufferGeometry(),
   n = this.n;
  g.setAttribute('position', new V.BufferAttribute(this.P.slice(0, n * 3), 3));
  g.setAttribute('normal', new V.BufferAttribute(this.N.slice(0, n * 4), 4, true));
  g.setAttribute('uv', new V.BufferAttribute(this.U.slice(0, n * 2), 2));
  if (!nc) {
   g.setAttribute('tint', new V.BufferAttribute(this.T.slice(0, n * 4), 4, true));
   g.setAttribute('gh', new V.BufferAttribute(this.G.slice(0, n), 1));
  }
  g.setIndex(new V.BufferAttribute(n < 65536 ? new Uint16Array(this.I.subarray(0, this.i)) : this.I.slice(0, this.i), 1));
  return g;
 }
}
export const meshes = (m, par) => {
 const o = [];
 for (const [mt, b] of m) {
  if (!b.n) continue;
  const q = new V.Mesh(b.geo(mt.nc), mt);
  q.castShadow = !mt.transparent && ![X.lit, X.bulb, X.gloss, X.chrome, X.sign, X.slab, X.tile].includes(mt);
  q.receiveShadow = true;
  q.matrixAutoUpdate = false;
  par.add(q);
  o.push(q);
  b.mesh = q;
 }
 return o;
};
// Buildings too far off to be drawn keep their outline: only the big faces of the real ones, in one dark mesh a block, that melts into the haze.
// So nothing pops up in the street; houses come out of the haze instead.
const farMat = new V.MeshBasicMaterial({color: '#15100d'});
farMat.onBeforeCompile = q => {
 q.fragmentShader = q.fragmentShader.replace(
  '#include <fog_fragment>',
  `#include <fog_fragment>
{float l=length(vFogV);gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*2.3+fogX[2].rgb*.6,smoothstep(60.,330.,l)*.85);}`
 );
};
farMat.customProgramCacheKey = () => 'far';
function outline(c) {
 const P = [];
 for (const [mt, b] of c.m) {
  if (mt.transparent || mt === X.bulb || mt === X.lit) continue;
  const p = b.P,
   I = b.I;
  for (let i = 0; i < b.i; i += 3) {
   const a = I[i] * 3,
    e = I[i + 1] * 3,
    g = I[i + 2] * 3;
   if (max(p[a + 1], p[e + 1], p[g + 1]) < CY + 3.5) continue;
   const ux = p[e] - p[a],
    uy = p[e + 1] - p[a + 1],
    uz = p[e + 2] - p[a + 2],
    vx = p[g] - p[a],
    vy = p[g + 1] - p[a + 1],
    vz = p[g + 2] - p[a + 2],
    A = hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) * 0.5,
    top = min(p[a + 1], p[e + 1], p[g + 1]) > CY + 13;
   if (A < (top ? 0.55 : 1.6)) continue;
   P.push(p[a], p[a + 1], p[a + 2], p[e], p[e + 1], p[e + 2], p[g], p[g + 1], p[g + 2]);
  }
 }
 if (!P.length) return;
 const g = new V.BufferGeometry();
 g.setAttribute('position', new V.BufferAttribute(new Float32Array(P), 3));
 c.far = new V.Mesh(g, farMat);
 c.far.matrixAutoUpdate = false;
 c.far.visible = false;
 root.add(c.far);
}
export function bake() {
 for (const c of CK.values()) {
  if (c.s1 > 1040 && c.s0 < 1720) outline(c);
  for (const q of meshes(c.m, c.g)) q.updateMatrix();
  for (const b of c.m.values()) b.P = b.N = b.U = b.T = b.G = b.I = null;
  c.m.clear();
 }
}
const CR = [
  [-1, -1, 1],
  [1, -1, 1],
  [1, 1, 1],
  [-1, 1, 1],
  [1, -1, -1],
  [-1, -1, -1],
  [-1, 1, -1],
  [1, 1, -1],
  [1, -1, 1],
  [1, -1, -1],
  [1, 1, -1],
  [1, 1, 1],
  [-1, -1, -1],
  [-1, -1, 1],
  [-1, 1, 1],
  [-1, 1, -1],
  [-1, 1, 1],
  [1, 1, 1],
  [1, 1, -1],
  [-1, 1, -1],
  [-1, -1, -1],
  [1, -1, -1],
  [1, -1, 1],
  [-1, -1, 1]
 ],
 FN = [
  [0, 0, 1],
  [0, 0, -1],
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0]
 ],
 EU = new V.Euler(),
 M4 = new V.Matrix4(),
 ID = [1, 0, 0, 0, 1, 0, 0, 0, 1];
export class At {
 constructor(x, y, z, yaw = 0, o = {}) {
  this.x = x;
  this.y = y;
  this.z = z;
  this.yaw = yaw;
  this.c = Math.round(cos(yaw) * 1e6) / 1e6;
  this.s = Math.round(sin(yaw) * 1e6) / 1e6;
  this.ex = o.ex ?? 1;
  this.gy = o.gy ?? y;
  this.m = o.m || null;
  this.uo = o.uo ?? R() * 7;
  this.wp = o.wp || null;
 }
 // same place, moved and turned; keeps drawing into the same chunk or mover
 at(x, y, z, yaw = 0, o = {}) {
  return new At(this.wx(x, z), this.y + y, this.wz(x, z), this.yaw + yaw, {ex: this.ex, gy: this.gy, m: this.m, wp: this.wp, ...o});
 }
 crook(a = 0.03, f = 0.02, z = -4, r = 9) {
  this.wp = {r, a: (R() - 0.5) * 2 * a, b: (R() - 0.5) * 2 * a, f, x: this.wx(0, z), z: this.wz(0, z), y: this.y};
  return this;
 }
 in() {
  const k = this.at(0, 0, 0);
  k.ex = 0;
  return k;
 }
 wx(x, z) {
  return this.x + x * this.c + z * this.s;
 }
 wz(x, z) {
  return this.z - x * this.s + z * this.c;
 }
 buf(mt) {
  const m = this.m || (this.ck ??= chunk(this.z)).m;
  let b = m.get(mt);
  if (!b) m.set(mt, (b = new Buf()));
  return b;
 }
 vtx(b, x, y, z, nx, ny, nz, u, v, t, g) {
  if (this.rollM) {
   const c = cos(this.rollM),
    e = sin(this.rollM),
    x0 = x,
    n0 = nx;
   x = x * c - y * e;
   y = y * c + x0 * e;
   nx = nx * c - ny * e;
   ny = ny * c + n0 * e;
  }
  if (this.tiltM) {
   const c = cos(this.tiltM),
    e = sin(this.tiltM),
    y0 = y,
    n0 = ny;
   y = y * c - z * e;
   z = z * c + y0 * e;
   ny = ny * c - nz * e;
   nz = nz * c + n0 * e;
  }
  const i = b.n++;
  b.P[i * 3] = this.x + x * this.c + z * this.s;
  b.P[i * 3 + 1] = this.y + y;
  b.P[i * 3 + 2] = this.z - x * this.s + z * this.c;
  if (this.wp) {
   const w = this.wp,
    h = this.y + y - w.y;
   if (h > 0) {
    b.P[i * 3] += (w.a + clamp(b.P[i * 3] - w.x, -w.r, w.r) * w.f) * h;
    b.P[i * 3 + 2] += (w.b + clamp(b.P[i * 3 + 2] - w.z, -w.r, w.r) * w.f) * h;
   }
  }
  b.N[i * 4] = (nx * this.c + nz * this.s) * 127;
  b.N[i * 4 + 1] = ny * 127;
  b.N[i * 4 + 2] = (-nx * this.s + nz * this.c) * 127;
  b.U[i * 2] = u;
  b.U[i * 2 + 1] = v;
  b.T[i * 4] = min(255, t[0] * g);
  b.T[i * 4 + 1] = min(255, t[1] * g);
  b.T[i * 4 + 2] = min(255, t[2] * g);
  b.T[i * 4 + 3] = this.ex * 255;
  b.G[i] = this.y + y - this.gy;
  return i;
 }
 rot(rx, ry, rz) {
  if (!rx && !ry && !rz) return ID;
  const e = M4.makeRotationFromEuler(EU.set(rx || 0, ry || 0, rz || 0)).elements;
  return [e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]];
 }
 box(mt, col, x, y, z, w, h, d, rx, ry, rz, skip = 0) {
  const b = this.buf(mt),
   t = tcol(col),
   q = this.rot(rx, ry, rz),
   g = 0.95 + R() * 0.1,
   uo = q === ID ? this.uo : R() * 9;
  b.room(24, 36);
  w /= 2;
  h /= 2;
  d /= 2;
  for (let f = 0; f < 6; f++) {
   if ((skip >> f) & 1) continue;
   const n = FN[f],
    nx = n[0] * q[0] + n[1] * q[3] + n[2] * q[6],
    ny = n[0] * q[1] + n[1] * q[4] + n[2] * q[7],
    nz = n[0] * q[2] + n[1] * q[5] + n[2] * q[8],
    i = b.n;
   for (let k = 0; k < 4; k++) {
    const c = CR[f * 4 + k],
     a = c[0] * w,
     e = c[1] * h,
     l = c[2] * d,
     U_ =
      f < 2
       ? [a + (q === ID ? x : 0), e + (q === ID ? y : 0)]
       : f < 4
         ? [l + (q === ID ? z : 0), e + (q === ID ? y : 0)]
         : [a + (q === ID ? x : 0), l + (q === ID ? z : 0)];
    this.vtx(
     b,
     x + a * q[0] + e * q[3] + l * q[6],
     y + a * q[1] + e * q[4] + l * q[7],
     z + a * q[2] + e * q[5] + l * q[8],
     nx,
     ny,
     nz,
     U_[0] + uo,
     U_[1] + uo,
     t,
     g
    );
   }
   const I = b.I,
    j = b.i;
   I[j] = i;
   I[j + 1] = i + 1;
   I[j + 2] = i + 2;
   I[j + 3] = i;
   I[j + 4] = i + 2;
   I[j + 5] = i + 3;
   b.i += 6;
  }
  return this;
 }
 // bevelled box for anything you see close up
 cb(mt, col, x, y, z, w, h, d, r = 0.02, rx, ry, rz) {
  const t = tcol(col),
   g = 0.95 + R() * 0.1,
   q = this.rot(rx, ry, rz),
   b = this.buf(mt),
   uo = R() * 9;
  r = min(r, w * 0.45, h * 0.45, d * 0.45);
  w /= 2;
  h /= 2;
  d /= 2;
  b.room(120, 132);
  const id = [],
   V_ = (a, e, l, n) => {
    const nx = n[0],
     ny = n[1],
     nz = n[2],
     A = abs(nx),
     B = abs(ny),
     C = abs(nz);
    return this.vtx(
     b,
     x + a * q[0] + e * q[3] + l * q[6],
     y + a * q[1] + e * q[4] + l * q[7],
     z + a * q[2] + e * q[5] + l * q[8],
     nx * q[0] + ny * q[3] + nz * q[6],
     nx * q[1] + ny * q[4] + nz * q[7],
     nx * q[2] + ny * q[5] + nz * q[8],
     (A > B && A > C ? l : a) + uo,
     (B > A && B > C ? l : e) + uo,
     t,
     g
    );
   };
  for (let k = 0; k < 8; k++) {
   const X_ = k & 1 ? 1 : -1,
    Y = k & 2 ? 1 : -1,
    Z = k & 4 ? 1 : -1,
    s = 0.577;
   id.push([
    V_(X_ * w, Y * (h - r), Z * (d - r), [X_ * 0.95, Y * 0.22, Z * 0.22]),
    V_(X_ * (w - r), Y * h, Z * (d - r), [X_ * 0.22, Y * 0.95, Z * 0.22]),
    V_(X_ * (w - r), Y * (h - r), Z * d, [X_ * 0.22, Y * 0.22, Z * 0.95])
   ]);
  }
  const T3 = (A, B, C) => {
    const I = b.I,
     j = b.i;
    I[j] = A;
    I[j + 1] = B;
    I[j + 2] = C;
    b.i += 3;
   },
   Q = (A, B, C, D) => {
    T3(A, B, C);
    T3(A, C, D);
   };
  Q(id[1][0], id[3][0], id[7][0], id[5][0]);
  Q(id[0][0], id[4][0], id[6][0], id[2][0]);
  Q(id[2][1], id[6][1], id[7][1], id[3][1]);
  Q(id[0][1], id[1][1], id[5][1], id[4][1]);
  Q(id[4][2], id[5][2], id[7][2], id[6][2]);
  Q(id[0][2], id[2][2], id[3][2], id[1][2]);
  const E = (a, c, i, j) => {
   const A = id[a][i],
    B = id[c][i],
    C = id[c][j],
    D = id[a][j];
   const P = b.P,
    v = (m, k) => P[m * 3 + k],
    ux = v(B, 0) - v(A, 0),
    uy = v(B, 1) - v(A, 1),
    uz = v(B, 2) - v(A, 2),
    wx = v(D, 0) - v(A, 0),
    wy = v(D, 1) - v(A, 1),
    wz = v(D, 2) - v(A, 2),
    nx = uy * wz - uz * wy,
    ny = uz * wx - ux * wz,
    nz = ux * wy - uy * wx,
    N = b.N;
   nx * N[A * 4] + ny * N[A * 4 + 1] + nz * N[A * 4 + 2] > 0 ? Q(A, B, C, D) : Q(A, D, C, B);
  };
  for (const [a, c] of [
   [0, 4],
   [1, 5],
   [2, 6],
   [3, 7]
  ])
   E(a, c, 0, 1);
  for (const [a, c] of [
   [0, 2],
   [1, 3],
   [4, 6],
   [5, 7]
  ])
   E(a, c, 0, 2);
  for (const [a, c] of [
   [0, 1],
   [2, 3],
   [4, 5],
   [6, 7]
  ])
   E(a, c, 1, 2);
  return this;
 }
 cyl(mt, col, x, y, z, r0, r1, h, rx, ry, rz, n = 10, cap = true) {
  const b = this.buf(mt),
   t = tcol(col),
   q = this.rot(rx, ry, rz),
   g = 0.95 + R() * 0.1,
   uo = R() * 9;
  b.room(n * 4 + 6, n * 12);
  const v = (a, e, l, nx, ny, nz, u, w) =>
   this.vtx(
    b,
    x + a * q[0] + e * q[3] + l * q[6],
    y + a * q[1] + e * q[4] + l * q[7],
    z + a * q[2] + e * q[5] + l * q[8],
    nx * q[0] + ny * q[3] + nz * q[6],
    nx * q[1] + ny * q[4] + nz * q[7],
    nx * q[2] + ny * q[5] + nz * q[8],
    u + uo,
    w + uo,
    t,
    g
   );
  const i0 = b.n,
   I = b.I,
   sl = (r0 - r1) / h;
  for (let k = 0; k <= n; k++) {
   const a = (k / n) * PI * 2,
    c = cos(a),
    s = sin(a);
   v(c * r0, -h / 2, s * r0, c, sl, s, a * r0, 0);
   v(c * r1, h / 2, s * r1, c, sl, s, a * r0, h);
   if (k < n) {
    const m = i0 + k * 2;
    I[b.i++] = m;
    I[b.i++] = m + 1;
    I[b.i++] = m + 3;
    I[b.i++] = m;
    I[b.i++] = m + 3;
    I[b.i++] = m + 2;
   }
  }
  if (cap)
   for (const e of [-1, 1]) {
    const r = e < 0 ? r0 : r1;
    if (r < 0.004) continue;
    const c0 = b.n;
    for (let k = 0; k < n; k++) {
     const a = (k / n) * PI * 2;
     v(cos(a) * r, (e * h) / 2, sin(a) * r, 0, e, 0, cos(a) * r, sin(a) * r);
    }
    for (let k = 1; k < n - 1; k++) {
     I[b.i++] = c0;
     I[b.i++] = e < 0 ? c0 + k : c0 + k + 1;
     I[b.i++] = e < 0 ? c0 + k + 1 : c0 + k;
    }
   }
  return this;
 }
 // a bar between two points
 bar(mt, col, x0, y0, z0, x1, y1, z1, r = 0.02, n = 6) {
  const dx = x1 - x0,
   dy = y1 - y0,
   dz = z1 - z0,
   l = hypot(dx, dy, dz) || 0.01,
   Q = new V.Quaternion().setFromUnitVectors(UPV, DV.set(dx / l, dy / l, dz / l)),
   e = new V.Euler().setFromQuaternion(Q);
  return this.cyl(mt, col, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, r, r, l, e.x, e.y, e.z, n);
 }
 geo(mt, col, g, x = 0, y = 0, z = 0, rx, ry, rz, k = 1) {
  const b = this.buf(mt),
   t = tcol(col),
   q = this.rot(rx, ry, rz),
   p = g.attributes.position,
   n = g.attributes.normal,
   uv = g.attributes.uv,
   ix = g.index,
   g0 = 0.95 + R() * 0.1,
   i0 = b.n,
   uo = R() * 5;
  b.room(p.count, ix ? ix.count : p.count);
  for (let i = 0; i < p.count; i++) {
   const a = p.getX(i) * k,
    e = p.getY(i) * k,
    l = p.getZ(i) * k,
    nx = n.getX(i),
    ny = n.getY(i),
    nz = n.getZ(i);
   this.vtx(
    b,
    x + a * q[0] + e * q[3] + l * q[6],
    y + a * q[1] + e * q[4] + l * q[7],
    z + a * q[2] + e * q[5] + l * q[8],
    nx * q[0] + ny * q[3] + nz * q[6],
    nx * q[1] + ny * q[4] + nz * q[7],
    nx * q[2] + ny * q[5] + nz * q[8],
    (uv ? uv.getX(i) : 0) + uo,
    (uv ? uv.getY(i) : 0) + uo,
    t,
    g0
   );
  }
  const c = ix ? ix.count : p.count;
  for (let i = 0; i < c; i++) b.I[b.i++] = i0 + (ix ? ix.getX(i) : i);
  return this;
 }
 quad(mt, col, p, uv) {
  const b = this.buf(mt),
   t = tcol(col),
   [A, B, C, D] = p,
   ux = B[0] - A[0],
   uy = B[1] - A[1],
   uz = B[2] - A[2],
   vx = D[0] - A[0],
   vy = D[1] - A[1],
   vz = D[2] - A[2];
  let nx = uy * vz - uz * vy,
   ny = uz * vx - ux * vz,
   nz = ux * vy - uy * vx;
  const l = hypot(nx, ny, nz) || 1;
  nx /= l;
  ny /= l;
  nz /= l;
  b.room(4, 6);
  const i = b.n,
   ax_ = abs(nx),
   ay = abs(ny),
   az = abs(nz);
  p.forEach((q, k) => {
   const u = uv ? uv[k] : ay > ax_ && ay > az ? [q[0], q[2]] : ax_ > az ? [q[2], q[1]] : [q[0], q[1]];
   this.vtx(b, q[0], q[1], q[2], nx, ny, nz, u[0] + (uv ? 0 : this.uo), u[1] + (uv ? 0 : this.uo), t, 1);
  });
  b.I.set([i, i + 1, i + 2, i, i + 2, i + 3], b.i);
  b.i += 6;
  return this;
 }
 sign(n, x, y, z, w, h, o = {}) {
  const a = AU[n],
   W = w / 2,
   H = (h ?? w / a[4]) / 2,
   e = o.ry || 0,
   c = cos(e),
   s = sin(e),
   t = o.rz || 0,
   ct = cos(t),
   st = sin(t),
   P = (i, j) => {
    const a = i * ct - j * st,
     b = i * st + j * ct;
    return [x + a * c, y + b, z - a * s];
   };
  this.quad(
   o.lit ? X.lit : X.sign,
   o.col || '#ffffff',
   [P(-W, -H), P(W, -H), P(W, H), P(-W, H)],
   [
    [a[0], a[1]],
    [a[2], a[1]],
    [a[2], a[3]],
    [a[0], a[3]]
   ]
  );
  if (o.back !== false) this.box(X.metal, '#3a3d40', x - s * 0.035, y, z - c * 0.035, w + 0.06, H * 2 + 0.06, 0.05, 0, e, t);
  return this;
 }
 // colliders: boxes when square to the world, rows of circles when not
 col(x0, z0, x1, z1, o = {}) {
  if (abs(this.c) > 0.999 || abs(this.s) > 0.999) return rect(this.wx(x0, z0), this.wz(x0, z0), this.wx(x1, z1), this.wz(x1, z1), o);
  const w = abs(x1 - x0),
   d = abs(z1 - z0),
   lx = w > d,
   L = lx ? w : d,
   r = max(0.12, (lx ? d : w) / 2),
   n = max(1, Math.ceil((L - 2 * r) / (r * 1.3)) + 1);
  let c;
  for (let i = 0; i < n; i++) {
   const t = n > 1 ? lerp(r, L - r, i / (n - 1)) : L / 2;
   c = this.circ(lx ? min(x0, x1) + t : (x0 + x1) / 2, lx ? (z0 + z1) / 2 : min(z0, z1) + t, r, o);
  }
  return c;
 }
 circ(x, z, r, o) {
  return circ(this.wx(x, z), this.wz(x, z), r, o);
 }
 brk(k, x, z, o = {}) {
  return brk(k, this.wx(x, z), this.wz(x, z), {r: this.yaw + (o.ry || 0), ...o});
 }
 item(k, x, z, o = {}) {
  ITEMS.push({k, x: this.wx(x, z), z: this.wz(x, z), ...o});
 }
 spawn(t, x, z, yaw = 0) {
  SPAWN.push({t, x: this.wx(x, z), z: this.wz(x, z), yaw: this.yaw + yaw});
 }
 lamp(x, y, z, c, i, d, o) {
  return lamp(this.wx(x, z), this.y + y, this.wz(x, z), c, i, d, o);
 }
 fire(x, z, k, y = 0) {
  const X = this.wx(x, z),
   Z = this.wz(x, z),
   w = this.wp,
   h = y > 2 && w ? this.y + y - w.y : 0;
  FIRES.push({
   x: X + (h ? (w.a + clamp(X - w.x, -w.r, w.r) * w.f) * h : 0),
   y: this.y + y,
   z: Z + (h ? (w.b + clamp(Z - w.z, -w.r, w.r) * w.f) * h : 0),
   k,
   home: 1
  });
 }
}
// the same lean for loose meshes
const SH = new V.Matrix4(),
 leanTo = (m, k) => {
  const w = k.wp;
  if (!w) return m;
  m.updateMatrix();
  const A = w.a + clamp(m.position.x - w.x, -w.r, w.r) * w.f,
   B = w.b + clamp(m.position.z - w.z, -w.r, w.r) * w.f;
  SH.set(1, A, 0, -A * w.y, 0, 1, 0, 0, 0, B, 1, -B * w.y, 0, 0, 0, 1);
  m.matrix.premultiply(SH);
  m.matrixAutoUpdate = false;
  return m;
 };
const UPV = new V.Vector3(0, 1, 0),
 DV = new V.Vector3();
// a glowing thing with its own material, so a lamp can make it flicker
export const glowBox = (k, x, y, z, w, h, d, c) => {
 const m = new V.Mesh(new V.BoxGeometry(w, h, d), new V.MeshBasicMaterial({color: c}));
 m.position.set(k.wx(x, z), k.y + y, k.wz(x, z));
 m.rotation.y = k.yaw;
 return put(leanTo(m, k), k.z);
};
export const glowSign = (k, n, x, y, z, w, o = {}) => {
 const a = AU[n],
  h = w / a[4],
  g = new V.PlaneGeometry(w, h),
  u = g.attributes.uv;
 for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) ? a[2] : a[0], u.getY(i) ? a[3] : a[1]);
 const m = new V.Mesh(g, new V.MeshBasicMaterial({map: ATEX, color: '#ffffff'}));
 m.position.set(k.wx(x, z), k.y + y, k.wz(x, z));
 m.rotation.y = k.yaw + (o.ry || 0);
 leanTo(m, k);
 k.at(x, y, z, o.ry || 0)
  .box(X.metal, '#2d3033', 0, 0, -0.09, w + 0.3, h + 0.3, 0.24)
  .box(X.metal, '#8a6a3a', 0, 0, -0.05, w + 0.16, h + 0.16, 0.24);
 m.translateZ(0.1);
 if (!m.matrixAutoUpdate) {
  m.matrixAutoUpdate = true;
  leanTo(m, k);
 }
 return put(m, k.z);
};
// ---- things that move: doors, lids, drawers. Geometry is shared by kind and colour ----
const MG = new Map();
function mover(k, key, x, y, z, yaw, build) {
 let ms = MG.get(key);
 if (!ms) {
  const m = new Map(),
   a = new At(0, 0, 0, 0, {ex: 0.0, m, gy: -1});
  build(a);
  ms = [...m].map(([mt, b]) => [mt, b.geo(mt.nc)]);
  MG.set(key, ms);
 }
 const o = new V.Group();
 for (const [mt, g] of ms) {
  const q = new V.Mesh(g, mt);
  q.castShadow = !mt.transparent;
  q.receiveShadow = true;
  o.add(q);
 }
 const p = new V.Group();
 p.position.set(k.wx(x, z), k.y + y, k.wz(x, z));
 p.rotation.y = k.yaw + yaw;
 p.add(o);
 small(leanTo(p, k), -p.position.z, 46);
 MV.push(p);
 return o;
}
const use = (k, kind, x, z, y, r, open, o = {}) => {
 const it = {
  k: kind,
  x: k.wx(x, z),
  z: k.wz(x, z),
  y: k.y + y,
  yaw: k.yaw,
  r,
  t: 0,
  s: -k.wz(x, z),
  open(t) {
   this.t = t;
   open(t);
  },
  ...o
 };
 INTER.push(it);
 return it;
};
// ---- cars nobody drives any more ----
const loft = (st, rows) => {
 const p = [],
  ix = [];
 const n = rows(st[0]).length;
 for (const s of st) for (const [x, y] of rows(s)) p.push(x, y, s[0]);
 for (let i = 0; i < st.length - 1; i++)
  for (let j = 0; j < n - 1; j++) {
   const a = i * n + j;
   ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
  }
 for (const [e, f] of [
  [0, 1],
  [st.length - 1, 0]
 ])
  for (let j = 1; j < n - 1; j++) {
   const o = e * n;
   f ? ix.push(o, o + j, o + j + 1) : ix.push(o, o + j + 1, o + j);
  }
 const g = new V.BufferGeometry();
 g.setAttribute('position', new V.Float32BufferAttribute(p, 3));
 g.setIndex(ix);
 return crease(g, 0.62);
};
// flat shading across sharp folds, smooth elsewhere
function crease(g, ang) {
 if (g.index) g = g.toNonIndexed();
 const p = g.attributes.position,
  n = p.count,
  fn = [],
  mp = new Map(),
  A = new V.Vector3(),
  B = new V.Vector3(),
  C = new V.Vector3(),
  key = i => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
 for (let i = 0; i < n; i += 3) {
  A.fromBufferAttribute(p, i);
  B.fromBufferAttribute(p, i + 1).sub(A);
  C.fromBufferAttribute(p, i + 2).sub(A);
  const f = B.clone().cross(C);
  fn.push(f);
  for (let k = 0; k < 3; k++) {
   const q = key(i + k);
   (mp.get(q) || mp.set(q, []).get(q)).push(f);
  }
 }
 const N = new Float32Array(n * 3),
  U2 = new Float32Array(n * 2),
  cs = cos(ang);
 for (let i = 0; i < n; i++) {
  const f = fn[(i / 3) | 0],
   l = f.length() || 1;
  A.set(0, 0, 0);
  for (const q of mp.get(key(i))) if (q.dot(f) >= cs * l * q.length()) A.add(q);
  A.normalize();
  N.set([A.x, A.y, A.z], i * 3);
  const a = abs(f.x) / l,
   b = abs(f.y) / l,
   c = abs(f.z) / l;
  U2.set(a > b && a > c ? [p.getZ(i), p.getY(i)] : b > c ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)], i * 2);
 }
 g.setAttribute('normal', new V.BufferAttribute(N, 3));
 g.setAttribute('uv', new V.BufferAttribute(U2, 2));
 return g;
}
const side = s => {
 const [, b, t, w] = s,
  r = [
   [w * 0.84, b],
   [w * 0.99, b + 0.1],
   [w * 1.065, lerp(b, t, 0.45)],
   [w * 1.03, t - 0.13],
   [w * 0.9, t - 0.01],
   [w * 0.5, t + 0.05]
  ];
 return [...r, ...r.map(([x, y]) => [-x, y]).reverse(), r[0]].map(q => q);
};
const CAR = {
  sedan: {
   L: 4.5,
   wb: [1.38, -1.32],
   w: 0.88,
   st: [
    [2.24, 0.42, 0.62, 0.7],
    [2.16, 0.3, 0.72, 0.8],
    [1.75, 0.26, 0.82, 0.87],
    [1, 0.26, 0.93, 0.88],
    [0, 0.25, 0.95, 0.89],
    [-1.3, 0.26, 0.97, 0.88],
    [-1.95, 0.28, 0.95, 0.86],
    [-2.16, 0.34, 0.88, 0.8],
    [-2.22, 0.46, 0.72, 0.74]
   ],
   cab: [1.02, -1.5, 0.22, -1.02, 0.95, 1.42]
  },
  hatch: {
   L: 3.9,
   wb: [1.22, -1.2],
   w: 0.83,
   st: [
    [1.95, 0.42, 0.62, 0.66],
    [1.86, 0.3, 0.76, 0.76],
    [1.45, 0.26, 0.88, 0.82],
    [0.95, 0.26, 0.98, 0.83],
    [-1.2, 0.26, 1, 0.83],
    [-1.75, 0.28, 1, 0.8],
    [-1.92, 0.42, 0.8, 0.74]
   ],
   cab: [1, -1.86, 0.3, -1.55, 0.98, 1.5]
  },
  pickup: {
   L: 5.1,
   wb: [1.6, -1.6],
   w: 0.94,
   st: [
    [2.55, 0.5, 0.8, 0.8],
    [2.47, 0.38, 0.95, 0.88],
    [2, 0.36, 1.06, 0.94],
    [1.1, 0.34, 1.12, 0.94],
    [-0.35, 0.34, 1.12, 0.94]
   ],
   cab: [1.12, -0.4, 0.5, -0.32, 1.12, 1.74]
  },
  van: {
   L: 5,
   wb: [1.6, -1.55],
   w: 0.97,
   st: [
    [2.48, 0.45, 0.75, 0.82],
    [2.4, 0.32, 0.95, 0.9],
    [2.05, 0.3, 1.12, 0.95],
    [1.6, 0.3, 1.2, 0.97],
    [-2.4, 0.3, 1.2, 0.97],
    [-2.48, 0.4, 1.1, 0.92]
   ],
   cab: [1.72, -2.46, 0.98, -2.42, 1.2, 2.12]
  }
 },
 CG = {};
const WB = [1, 1];
export const WRK = [];
/** how a dead car really lies: it comes to rest on three of the things under it (tyres, bare drums, the sills) with its weight between them */
function lie(C, R1, lost, up, g) {
 const P = [];
 C.wb.forEach((z, i) => [-1, 1].forEach((e, j) => P.push((lost >> (i * 2 + j)) & 1 ? [e * (C.w - 0.15), R1 - 0.15, z] : [e * (C.w - 0.1), 0, z])));
 for (const [z, b, , w] of C.st) for (const e of [-1, 1]) P.push([e * w * 0.84, b + up, z]);
 const Q = P.map(p => g(p[0], p[2]) - p[1]),
  n = P.length,
  cz = 0.18;
 let best = null;
 for (let i = 0; i < n; i++)
  for (let j = i + 1; j < n; j++)
   for (let k = j + 1; k < n; k++) {
    const x1 = P[j][0] - P[i][0],
     z1 = P[j][2] - P[i][2],
     q1 = Q[j] - Q[i],
     x2 = P[k][0] - P[i][0],
     z2 = P[k][2] - P[i][2],
     q2 = Q[k] - Q[i],
     D = x1 * z2 - x2 * z1;
    if (abs(D) < 0.05) continue;
    const b = (q1 * z2 - q2 * z1) / D,
     a = (x1 * q2 - x2 * q1) / D,
     h = Q[i] - b * P[i][0] - a * P[i][2];
    if ((best && h + a * cz >= best.e - 1e-6) || P.some((p, m) => h + b * p[0] + a * p[2] < Q[m] - 0.002)) continue;
    best = {h, a, b, e: h + a * cz};
   }
 return best || {h: 0, a: 0, b: 0};
}
// which points of the merged pieces belong to one car: counted before and after it is drawn
const MV = [],
 marks = q => {
  const o = new Map(),
   k = floor(-q.z / CH);
  for (let i = k - 1; i <= k + 1; i++) {
   const c = CK.get(i);
   if (c) for (const b of c.m.values()) o.set(b, b.n);
  }
  return o;
 },
 marked = (o, q) => {
  const r = [],
   k = floor(-q.z / CH);
  for (let i = k - 1; i <= k + 1; i++) {
   const c = CK.get(i);
   if (c)
    for (const b of c.m.values()) {
     const a = o.get(b) || 0;
     if (b.n > a) r.push([b, a, b.n]);
    }
  }
  return r;
 };
export function car(k, type, x, z, yaw, o = {}) {
 const C = CAR[type],
  q = k.at(x, 0, z, yaw),
  y = ground(q.x, q.z),
  nx = q.wx(0, 1.5),
  nz = q.wz(0, 1.5);
 q.y = o.y ?? y;
 q.gy = q.y;
 const tilt = o.tilt ?? Math.atan2(ground(q.wx(0, -1.5), q.wz(0, -1.5)) - ground(nx, nz), 3),
  col = o.burnt ? '#2a211c' : o.col || pk(['#6d7a80', '#7a2f26', '#8d8a7c', '#39506a', '#a08c4c', '#4c5a43', '#b9b6aa', '#54301f']),
  lost = o.lost ?? ((R() * 16) | 0) & ((R() * 16) | 0),
  dr = o.flat ?? -0.05;
 const mk0 = marks(q),
  us0 = INTER.length,
  mv0 = MV.length;
 const kp = q.m;
 q.m = new Map();
 const g = (CG[type] ??= loft(C.st, side)),
  bm = X.metal,
  ca = q.at(0, -dr, 0);
 ca.ex = 1;
 ca.geo(bm, col, g, 0, 0, 0);
 const [f0, b0, f1, b1, y0, y1] = C.cab,
  w0 = C.w * 0.93,
  w1 = C.w * 0.76,
  dark = '#0b0d0f',
  gl = o.burnt ? null : '#1b2226';
 // greenhouse: pillars, roof, glass
 const P = [
   [w0, y0 - 0.03, f0],
   [w1, y1, f1],
   [w1, y1, b1],
   [w0, y0 - 0.03, b0]
  ],
  van = type === 'van',
  Lf = ([a, b, c]) => [-a, b, c];
 ca.cb(bm, col, 0, y1, (f1 + b1) / 2, w1 * 2 + 0.05, 0.07, f1 - b1 + 0.08, 0.03);
 for (const m of [p => p, Lf]) {
  const [A, B, C1, D] = P.map(m);
  ca.bar(bm, col, ...A, ...B, 0.035);
  ca.bar(bm, col, ...C1, ...D, 0.045);
  if (!van) {
   const mz = (f0 + b0) / 2 - 0.02,
    mt = (f1 + b1) / 2;
   ca.bar(bm, col, m([w0, 0, 0])[0], y0, mz, m([w1, 0, 0])[0], y1, mt, 0.035);
  }
  const u = (p, k2) => p.map((e, i) => lerp(e, [0, (y0 + y1) / 2, (f0 + b0) / 2][i], k2));
  const sideQ = m === Lf ? [A, D, C1, B] : [A, B, C1, D].reverse().reverse();
  const face = (a, b, c, d, c2, mt) => {
   m === Lf ? ca.quad(mt, c2, [b, a, d, c]) : ca.quad(mt, c2, [a, b, c, d]);
  };
  if (van) {
   const s = 0.62,
    E = [lerp(A[0], D[0], 0), A[1], 1],
    F = [B[0], B[1], 0.75];
   if (gl && R() < 0.6) face(E, A, B, F, gl, X.glass);
   face(D, E, F, C1, col, bm);
  } else if (gl && R() < 0.72) face(D, A, B, C1, gl, X.glass);
  else face(D, A, B, C1, '#040404', X.plain);
 }
 {
  const a = P[0],
   b = P[1];
  if (gl && !o.noscreen) ca.quad(X.glass, gl, [[-a[0], a[1], a[2]], a, b, [-b[0], b[1], b[2]]]);
  else ca.quad(X.plain, '#040404', [[-a[0], a[1], a[2]], a, b, [-b[0], b[1], b[2]]]);
  const c = P[2],
   d = P[3];
  ca.quad(van ? bm : X.glass, van ? col : gl || dark, [d, [-d[0], d[1], d[2]], [-c[0], c[1], c[2]], c]);
 }
 if (type === 'pickup') {
  ca.box(bm, col, 0, 0.55, -1.45, 1.76, 0.08, 2.2);
  for (const e of [-1, 1]) {
   ca.cb(bm, col, e * 0.88, 0.82, -1.45, 0.1, 0.6, 2.2, 0.03);
  }
  ca.cb(bm, col, 0, 0.82, -2.52, 1.8, 0.58, 0.08, 0.03);
  if (R() < 0.6) ca.cyl(X.metal, '#39434a', 0.4, 0.98, -1.9, 0.28, 0.28, 0.8);
  ca.cb(X.wood, '#8a7050', -0.35, 0.82, -1.2, 0.7, 0.4, 0.6, 0.02);
 }
 // lights, bumpers, grille, trims, handles
 const zf = C.st[0][0],
  zb = type === 'pickup' ? -2.56 : C.st.at(-1)[0],
  yl = C.st[1][2] - 0.12;
 ca.cb(X.gloss, '#1c1e20', 0, 0.42, zf - 0.03, C.w * 1.78, 0.2, 0.18, 0.05);
 ca.cb(X.gloss, '#1c1e20', 0, 0.45, zb + 0.04, C.w * 1.74, 0.2, 0.18, 0.05);
 ca.box(X.plain, dark, 0, yl, zf - 0.045, C.w * 0.9, 0.13, 0.03);
 for (let i = 0; i < 3; i++) ca.box(X.chrome, '#75797c', 0, yl - 0.04 + i * 0.04, zf - 0.03, C.w * 0.88, 0.008, 0.03);
 for (const e of [-1, 1]) {
  if (!o.burnt) {
   R() < 0.7 && ca.cb(X.chrome, '#a9aca8', e * C.w * 0.66, yl + 0.01, zf - 0.07, 0.3, 0.15, 0.1, 0.03);
   ca.cb(X.gloss, '#5a120d', e * C.w * 0.72, yl + 0.12, zb + 0.05, 0.2, 0.16, 0.08, 0.02);
  }
  ca.box(X.plain, dark, e * (C.w * 0.985), 0.62, C.wb[0] - 0.72, 0.02, 0.5, 0.012);
  ca.box(X.plain, dark, e * (C.w * 0.99), 0.7, -0.12, 0.012, 0.5, 0.012);
  ca.cb(X.chrome, '#3a3d40', e * C.w * 1.0, 0.86, 0.02, 0.03, 0.03, 0.16, 0.01);
  if (R() < 0.7) ca.cb(X.gloss, col, e * (C.w + 0.1), 1, C.cab[0] - 0.18, 0.18, 0.12, 0.09, 0.03);
 }
 ca.sign(R() < 0.5 ? 'plateA' : 'plateB', 0, 0.43, zb - 0.07, 0.42, 0.13, {ry: PI, back: false});
 ca.sign('plateA', 0, 0.42, zf + 0.07, 0.42, 0.13, {back: false});
 C.wb.forEach((wz, i) =>
  [-1, 1].forEach((e, j) => {
   const id = i * 2 + j,
    x1 = e * (C.w - 0.13),
    R1 = type === 'pickup' || van ? 0.43 : 0.375;
   ca.cyl(X.plain, '#050505', e * (C.w - 0.1), R1 + 0.05, wz, R1 + 0.07, R1 + 0.07, 0.235, 0, 0, PI2, 16);
   if (!((lost >> id) & 1)) {
    ca.cyl(X.rubber, '#17181a', x1 + e * 0.07, R1, wz, R1, R1, 0.2, 0, 0, PI2, 14);
    ca.cyl(X.rubber, '#1c1d1f', x1 + e * 0.07, R1, wz, R1 * 0.9, R1 * 0.9, 0.31, 0, 0, PI2, 14);
    ca.cyl(X.chrome, o.burnt ? '#3a2a20' : '#6f7375', x1 + e * 0.1, R1, wz, R1 * 0.55, R1 * 0.5, 0.28, 0, 0, PI2, 10);
    ca.cyl(X.plain, '#141414', x1 + e * 0.13, R1, wz, R1 * 0.2, R1 * 0.2, 0.26, 0, 0, PI2, 6);
   } else ca.cyl(X.metal, '#4a3a30', x1, R1 * 0.9, wz, 0.09, 0.09, 0.24, 0, 0, PI2, 8);
  })
 );
 q.m = kp;
 {
  const r0 = R;
  R = cR;
  const L = o.nocol
   ? {h: 0, a: -Math.tan(clamp(tilt, -0.22, 0.22)), b: 0}
   : lie(C, type === 'pickup' || van ? 0.43 : 0.375, lost, -dr, o.y !== undefined ? () => 0 : (u, v) => ground(q.wx(u, v), q.wz(u, v)) - y);
  q.y += L.h - (o.nocol ? 0 : 0.012);
  q.tiltM = -Math.atan(clamp(L.a, -0.3, 0.3));
  q.rollM = Math.atan(clamp(L.b, -0.3, 0.3));
  carShell(q, type, C, col, o, lost, -dr);
  if (q.rollM) q.lie = [q.rollM, q.tiltM, L.a, L.b];
  else q.lie = [0, q.tiltM, L.a, 0];
  R = r0;
 }
 const wk = {x: q.x, s: -q.z, yaw: q.yaw, L: C.L / 2 + 0.08, w: C.w + 0.04, t: type, burnt: o.burnt, c: []};
 WRK.push(wk);
 const cr = C.w + 0.02;
 if (!o.nocol) for (const e of [-1, -0.33, 0.33, 1]) wk.c.push(k.at(x, 0, z, yaw).circ(0, e * (C.L / 2 - cr), cr, {tall: van}));
 if (o.fuel !== undefined || o.use) wreckUse(q, C, o.fuel ?? floor(R() * 14), col);
 if (o.y !== undefined || kp) wk.c = [];
 wk.r = marked(mk0, q);
 wk.use = INTER.slice(us0);
 wk.mv = MV.slice(mv0);
 q.tiltM = q.rollM = 0;
 return q;
}
// ---- the shell of a dead car: one skin with wheel arches, door lines, seats behind real glass ----
const skin_ = (k, mt, col, f, nu, nv, flip) => {
 const p = [],
  ix = [];
 for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) p.push(...f(i / nu, j / nv));
 for (let i = 0; i < nu; i++)
  for (let j = 0; j < nv; j++) {
   const a = i * (nv + 1) + j,
    b = a + nv + 1;
   flip ? ix.push(a, b, a + 1, a + 1, b, b + 1) : ix.push(a, a + 1, b, a + 1, b + 1, b);
  }
 const g = new V.BufferGeometry();
 g.setAttribute('position', new V.Float32BufferAttribute(p, 3));
 g.setIndex(ix);
 k.geo(mt, col, crease(g, 0.6));
};
function carShell(q, type, C, col, o, lost, up) {
 const van = type === 'van',
  pick = type === 'pickup',
  burnt = o.burnt,
  R1 = pick || van ? 0.43 : 0.375,
  Ra = R1 + 0.075,
  [f0, b0, f1, b1, y0_, y1_] = C.cab,
  y0 = y0_ + up,
  y1 = y1_ + up,
  w0 = C.w * 0.94,
  w1 = C.w * 0.77,
  bm = X.metal,
  dk = '#090a0b',
  st = C.st,
  zf = st[0][0],
  zb = st.at(-1)[0],
  zr = pick ? -2.56 : zb;
 const at = z => {
  let i = 0;
  while (i < st.length - 2 && z < st[i + 1][0]) i++;
  const a = st[i],
   b = st[i + 1],
   t = clamp((a[0] - z) / (a[0] - b[0]), 0, 1);
  return [lerp(a[1], b[1], t) + up, lerp(a[2], b[2], t) + up, lerp(a[3], b[3], t)];
 };
 const dents = [0, 1, 2].map(() => [lerp(zr, zf, R()), R() < 0.5 ? -1 : 1, 0.02 + R() * R() * 0.09, 0.25 + R() * 0.3]),
  bash = R() < 0.4 ? R() * 0.09 : 0;
 const low = (z, b) => {
  for (const w of C.wb) {
   const d = z - w;
   if (abs(d) < Ra) b = max(b, R1 + Math.sqrt(Ra * Ra - d * d));
  }
  return b;
 };
 const flare = (z, y) => {
  let k = 0;
  for (const w of C.wb) k = max(k, 1 - abs(hypot(z - w, y - R1) - Ra - 0.02) / 0.07);
  return max(0, k) * 0.026;
 };
 const rows = (z, e) => {
  const [b, t, w] = at(z),
   l = low(z, b),
   h = t - l,
   P = [
    [w * 0.95, l],
    [w * 1.015, l + min(0.05, h * 0.2)],
    [w * 1.05, l + h * 0.42],
    [w * 1.058, l + h * 0.6],
    [w * 1.03, l + h * 0.65],
    [w * 1.0, l + h * 0.86],
    [w * 0.955, t - min(0.03, h * 0.05)],
    [w * 0.87, t + 0.004],
    [w * 0.5, t + 0.034],
    [0, t + 0.044]
   ];
  return P.map(([x, y], j) => {
   x += flare(z, y);
   for (const [dz, s, a, r] of dents) if (s === e && j < 7) x -= a * max(0, 1 - ((z - dz) ** 2 + (y - 0.6) ** 2) / (r * r));
   if (bash && z > 0.9) y -= bash * max(0, (z - 0.9) / 1.4) * (1 + sin(z * 9 + j) * 0.6);
   return [x * e, y, z];
  });
 };
 const S = (z, j, e) => {
  const P = rows(z, e),
   i = min(8, floor(j)),
   t = j - i;
  return [lerp(P[i][0], P[i + 1][0], t), lerp(P[i][1], P[i + 1][1], t), z];
 };
 const zs = new Set([zf, zb]);
 for (const a of st) zs.add(a[0]);
 for (let i = 1; i < 18; i++) zs.add(lerp(zf, zb, i / 18));
 for (const w of C.wb)
  for (let i = 0; i <= 10; i++) {
   const z = w + cos((i / 10) * PI) * Ra * 0.999;
   if (z < zf && z > zb) zs.add(z);
  }
 const Z = [...zs].sort((a, b) => b - a);
 for (const e of [-1, 1]) skin_(q, bm, col, (u, v) => rows(Z[Math.round(u * (Z.length - 1))], e)[Math.round(v * 9)], Z.length - 1, 9, e > 0);
 // the two ends, the floor and the dark round the wheels
 for (const [z, f] of [
  [zf, 1],
  [zb, -1]
 ])
  for (const e of [-1, 1])
   skin_(
    q,
    bm,
    col,
    (u, v) => {
     const P = rows(z, e),
      j = Math.round(v * 9),
      p = P[j];
     return [u * p[0], u ? p[1] : lerp(P[0][1], P[9][1], v), z];
    },
    1,
    9,
    e * f > 0
   );
 const x0 = q.ex;
 q.ex = 0;
 q.box(X.plain, '#060606', 0, st[3][1] + up + 0.08, (zf + zr) / 2, C.w * 1.7, 0.1, (zf - zr) * 0.93);
 for (const w of C.wb)
  for (const e of [-1, 1]) {
   q.box(X.plain, '#040404', e * (C.w - 0.4), R1 + Ra * 0.5, w, 0.34, Ra * 1.04, Ra * 2.04);
  }
 q.ex = x0;
 // seams
 const seam = (z, j0, j1, e, c = dk) => {
   for (let j = j0; j < j1 - 0.01; j += 0.5) {
    const a = S(z - 0.006, j, e),
     b = S(z + 0.006, j, e),
     c1 = S(z + 0.006, min(j1, j + 0.5), e),
     d = S(z - 0.006, min(j1, j + 0.5), e),
     ox = j < 6.5 ? e * 0.004 : 0,
     oy = j < 6.5 ? 0 : 0.005;
    const L = [a, b, c1, d].map(p => [p[0] + ox, p[1] + oy, p[2]]);
    q.quad(X.plain, c, e > 0 ? L.reverse() : L);
   }
  },
  run = (zA, zB, j, e, h, c, mt = X.plain, off = 0.004) => {
   const n = max(2, Math.ceil(abs(zA - zB) / 0.22));
   for (let i = 0; i < n; i++) {
    const a = S(lerp(zA, zB, i / n), j, e),
     b = S(lerp(zA, zB, (i + 1) / n), j, e),
     t = j > 6.5,
     L = t
      ? [
         [a[0] - h, a[1] + off, a[2]],
         [a[0] + h, a[1] + off, a[2]],
         [b[0] + h, b[1] + off, b[2]],
         [b[0] - h, b[1] + off, b[2]]
        ]
      : [
         [a[0] + e * off, a[1] - h, a[2]],
         [a[0] + e * off, a[1] + h, a[2]],
         [b[0] + e * off, b[1] + h, b[2]],
         [b[0] + e * off, b[1] - h, b[2]]
        ];
    q.quad(mt, c, (t || e < 0) === (t && zA < zB) ? L.reverse() : L);
   }
  };
 const mz = van ? 0.55 : pick ? b0 + 0.05 : (f0 + b0) / 2 - 0.05,
  dA = min(f0 - 0.03, C.wb[0] - Ra - 0.05),
  dB = pick ? b0 + 0.04 : van ? -0.5 : max(b0 + 0.25, C.wb[1] + Ra + 0.03);
 for (const e of [-1, 1]) {
  for (const z of pick ? [dA, dB] : [dA, mz, dB]) seam(z, 0.8, 7, e);
  run(dA, dB, 0.9, e, 0.005, dk);
  for (const z of pick ? [dB] : van ? [mz] : [mz, dB]) {
   const p = S(z + 0.15, 5.2, e);
   q.cb(X.chrome, burnt ? '#2a211c' : '#7d807f', p[0] + e * 0.012, p[1], p[2], 0.03, 0.028, 0.15, 0.01);
  }
  if (!burnt) run(dA + 0.25, dB - 0.1, 3.3, e, 0.016, '#17191a', X.rubber, 0.008);
  // bonnet and boot
  run(f0 + 0.02, zf - 0.1, 7.25, e, 0.006, dk);
  seam(f0 + 0.05, 7.2, 9, e);
  if (type === 'sedan') {
   seam(b0 - 0.03, 7.2, 9, e);
   run(b0 - 0.03, zb + 0.05, 7.25, e, 0.006, dk);
  }
  for (let i = 0; i < 4; i++) {
   const p = S(f0 + 0.1 + i * 0.035, 8.2, e);
   q.box(X.plain, dk, p[0], p[1] + 0.004, p[2], 0.26, 0.006, 0.012);
  }
 }
 // bonnet up on some of them, with the engine showing
 if (!burnt && !van && !o.noscreen && R() < 0.2) {
  const zA = f0 + 0.08,
   zE = zf - 0.22,
   l = zA - zE,
   a = 0.95,
   yh = at(zA)[1] + 0.05;
  q.box(X.plain, '#060606', 0, at(zA)[1] + 0.03, (zA + zE) / 2, C.w * 1.45, 0.05, -l * 0.95);
  q.cb(X.metal, '#4a4640', 0, yh + 0.05, (zA + zE) / 2, 0.5, 0.18, 0.6, 0.04);
  q.cyl(X.metal, '#2a2826', 0.05, yh + 0.16, (zA + zE) / 2, 0.17, 0.17, 0.07, 0, 0, 0, 14);
  q.cb(X.gloss, '#1a1c1d', -0.42, yh + 0.04, (zA + zE) / 2 + 0.1, 0.22, 0.16, 0.3, 0.02);
  for (let i = 0; i < 3; i++) q.bar(X.rubber, '#141414', -0.2 + i * 0.2, yh + 0.1, zA + 0.12, 0.3 - i * 0.25, yh + 0.08, zE - 0.1, 0.018, 5);
  skin_(
   q,
   bm,
   col,
   (u, v) => {
    const x = (v * 2 - 1) * C.w * 0.86,
     d = u * -l;
    return [x, yh + sin(a) * d + 0.02 * (1 - (v * 2 - 1) ** 2), zA + cos(a) * d];
   },
   6,
   6,
   true
  );
  skin_(
   q,
   X.plain,
   '#14110f',
   (u, v) => {
    const x = (v * 2 - 1) * C.w * 0.85,
     d = u * -l;
    return [x, yh + sin(a) * d - 0.02, zA + cos(a) * d + 0.012];
   },
   1,
   1,
   false
  );
  q.bar(X.chrome, '#6a6d6e', C.w * 0.6, yh, zE - 0.05, C.w * 0.6, yh + sin(a) * -l * 0.8, zA + cos(a) * -l * 0.8, 0.012, 5);
 }
 // cabin
 q.ex = 0;
 q.box(X.plain, '#070707', 0, y0, (f0 + b0) / 2, w0 * 1.9, 0.1, f0 - b0 - 0.04);
 q.ex = x0 * 0.35;
 if (!burnt) {
  const sc = pk(['#3c3029', '#2c2f33', '#4a3a2c', '#35383a']);
  q.cb(X.gloss, '#121314', 0, y0 + 0.07, f0 - 0.2, w0 * 1.75, 0.13, 0.3, 0.05);
  const seat = (x, z, w) => {
   q.cb(X.cloth, sc, x, y0 + 0.18, z, w, 0.44, 0.13, 0.05, -0.2);
   for (const h of w > 0.6 ? [-0.32, 0.32] : [0]) q.cb(X.cloth, sc, x + h, y0 + 0.45, z - 0.06, 0.24, 0.14, 0.09, 0.03, -0.15);
  };
  for (const e of [-1, 1]) seat(e * 0.36, mz + (pick ? 0.18 : 0.12), 0.46);
  if (!pick && !van) seat(0, b0 + 0.32, 1.15);
  const sg = (CG.sw ??= new V.TorusGeometry(0.17, 0.015, 6, 18));
  q.geo(X.gloss, '#0e0f10', sg, 0.36, y0 + 0.2, f0 - 0.42, -0.5);
  q.bar(X.gloss, '#0e0f10', 0.36, y0 + 0.2, f0 - 0.42, 0.36, y0 + 0.08, f0 - 0.24, 0.02, 5);
 } else
  for (const e of [-1, 1]) for (const x of [-0.18, 0.18]) q.bar(X.metal, '#2e221a', e * 0.36 + x, y0, mz + 0.12, e * 0.36 + x, y0 + 0.42, mz + 0.02, 0.012, 5);
 q.ex = x0;
 // roof and pillars
 const rb = van ? b1 + 0.02 : b1 - 0.02;
 skin_(
  q,
  bm,
  col,
  (u, v) => {
   const x = v * 2 - 1,
    z = u * 2 - 1,
    a = max(0, abs(x) - 0.82) / 0.18,
    b = max(0, abs(z) - 0.9) / 0.1;
   return [x * (w1 + 0.035), y1 + 0.055 * (1 - x * x) + 0.02 - 0.055 * a * a - 0.03 * b * b, lerp(f1 + 0.05, rb - 0.03, u)];
  },
  10,
  12,
  false
 );
 q.box(X.plain, '#0d0c0b', 0, y1 - 0.03, (f1 + rb) / 2, w1 * 1.94, 0.02, f1 - rb - 0.02);
 const A = e => [e * w0, y0 - 0.02, f0],
  B = e => [e * w1, y1, f1],
  E = e => [e * w1, y1, b1],
  F = e => [e * w0, y0 - 0.02, b0],
  mt = (f1 + b1) / 2,
  mid = (p, s, t) => p.map((v, i) => lerp(v, s[i], t));
 const glass = (P, k = 0.62, big) => {
  // four corners: bottom left, bottom right, top right, top left
  const c0 = [0, 1, 2].map(i => (P[0][i] + P[1][i] + P[2][i] + P[3][i]) / 4),
   L = P.map(p => mid(p, c0, 0.03));
  if (burnt) return;
  const pt = (u, v) => mid(mid(L[0], L[1], u), mid(L[3], L[2], u), v);
  if (R() < k) {
   q.quad(X.carGlass, pk(['#26302f', '#1c2426', '#343a34']), L);
   if (R() < 0.62) {
    const u0 = 0.2 + R() * 0.6,
     v0 = 0.25 + R() * 0.5,
     n = 8 + floor(R() * 5);
    const W = 0.0035,
     line = (a, b) => {
      const p = pt(...a),
       s = pt(...b),
       d = [s[0] - p[0], s[1] - p[1], s[2] - p[2]],
       l = hypot(...d) || 1;
      q.bar(X.gloss, '#b9c4c0', ...p, ...s, W, 3);
     };
    const ra = big ? 0.45 : 0.5,
     pr = [];
    for (let i = 0; i < n; i++) {
     const a = (i / n) * 6.283 + R() * 0.4;
     let u = u0,
      v = v0;
     const r = ra * (0.5 + R() * 0.8),
      e1 = [clamp(u0 + cos(a) * r * 0.45 + (R() - 0.5) * 0.06, 0.02, 0.98), clamp(v0 + sin(a) * r * 0.7 + (R() - 0.5) * 0.06, 0.02, 0.98)],
      e2 = [clamp(u0 + cos(a) * r, 0.01, 0.99), clamp(v0 + sin(a) * r * 1.4, 0.01, 0.99)];
     line([u, v], e1);
     line(e1, e2);
     pr.push(e1);
    }
    for (let i = 0; i < n; i++) if (R() < 0.7) line(pr[i], pr[(i + 1) % n]);
   }
  } else
   for (let i = 0; i < 5; i++) {
    const u = i / 5,
     a = pt(u, 0),
     b = pt(u + 0.2, 0),
     c = pt(u + 0.1 + R() * 0.08, 0.06 + R() * R() * 0.3);
    q.quad(X.carGlass, '#2a3432', [a, b, c, c]);
   }
 };
 const N = (a, b) => q.bar(bm, col, ...a, ...b, 0.036, 8);
 for (const e of [-1, 1]) {
  N(A(e), B(e));
  N(B(e), E(e));
  if (!van) N(F(e), E(e));
  const fl = P => (e > 0 ? [P[1], P[0], P[3], P[2]] : P),
   bm0 = [e * w0, y0 - 0.02, mz],
   bt = [e * w1, y1, mz - 0.03];
  if (van) {
   N([e * w0, y0 - 0.02, mz], bt);
   glass(fl([bm0, A(e), B(e), bt]), 0.6);
   skin_(
    q,
    bm,
    col,
    (u, v) => {
     const z = lerp(mz, b0, u);
     return [e * (lerp(w0 + 0.015, w1 + 0.02, v) + 0.02 * sin(v * PI)), lerp(y0 - 0.04, y1 + 0.02, v), z];
    },
    8,
    4,
    e > 0
   );
   for (let i = 0; i < 4; i++) q.bar(bm, col, e * (w0 + 0.02), y0 + 0.1, mz - 0.5 - i * 0.62, e * (w1 + 0.05), y1 - 0.12, mz - 0.5 - i * 0.62, 0.014, 5);
  } else if (pick) glass(fl([F(e), A(e), B(e), E(e)]), 0.6);
  else {
   q.bar(X.gloss, '#141516', ...bm0, ...bt, 0.03, 6);
   glass(fl([bm0, A(e), B(e), bt]), 0.6);
   glass(fl([F(e), bm0, bt, E(e)]), 0.6);
  }
  // mirror
  if (!burnt && R() < 0.7) {
   const zz = f0 - 0.2;
   q.bar(X.gloss, '#1a1b1c', e * w0, y0 + 0.04, zz, e * (w0 + 0.15), y0 + 0.1, zz, 0.014, 5);
   q.cb(X.gloss, col, e * (w0 + 0.2), y0 + 0.12, zz, 0.2, 0.13, 0.09, 0.035);
   q.box(X.chrome, '#a8b0b2', e * (w0 + 0.2), y0 + 0.12, zz - 0.047, 0.165, 0.098, 0.006);
  }
 }
 if (!o.noscreen) glass([A(-1), A(1), B(1), B(-1)], 0.72, 1);
 if (van) {
  skin_(q, bm, col, (u, v) => [(v * 2 - 1) * lerp(w0 + 0.01, w1 + 0.03, u), lerp(y0 - 0.04, y1 + 0.02, u), lerp(b0, b1, u) - 0.03], 3, 4, true);
  q.box(X.plain, dk, 0, (y0 + y1) / 2, b0 - 0.03, 0.012, y1 - y0 - 0.05, 0.05);
 } else glass([F(1), F(-1), E(-1), E(1)], 0.6, 1);
 if (!burnt) for (const x of [-0.42, 0.18]) q.bar(X.rubber, '#0c0d0e', x, y0 + 0.03, f0 + 0.03, x + 0.4, y0 + 0.1, f0 - 0.02, 0.009, 4);
 // bed of the pickup
 if (pick) {
  for (const e of [-1, 1]) {
   skin_(
    q,
    bm,
    col,
    (u, v) => {
     const z = lerp(-0.4, -2.54, u),
      b = low(z, 0.34 + up);
     return [e * (C.w * 1.04 + flare(z, lerp(b, 1.12 + up, v))), lerp(b, 1.12 + up, v), z];
    },
    24,
    5,
    e > 0
   );
   q.box(bm, col, e * (C.w * 0.95), 0.86 + up, -1.47, 0.02, 0.5, 2.14);
   q.cb(bm, col, e * C.w * 0.99, 1.12 + up, -1.47, 0.13, 0.05, 2.2, 0.02);
  }
  q.box(bm, col, 0, 0.6 + up, -1.47, C.w * 1.95, 0.05, 2.14);
  for (let i = 0; i < 7; i++) q.box(bm, col, -0.72 + i * 0.24, 0.635 + up, -1.47, 0.07, 0.03, 2.1);
  q.cb(bm, col, 0, 0.84 + up, -2.54, C.w * 2.05, 0.6, 0.06, 0.02);
  q.cb(X.chrome, '#5a5c5c', 0, 1 + up, -2.58, 0.26, 0.05, 0.02, 0.01);
  q.cb(bm, col, 0, 0.86 + up, -0.44, C.w * 1.98, 0.56, 0.05, 0.02);
  if (R() < 0.6) q.cyl(X.metal, '#39434a', 0.4, 1.06 + up, -1.9, 0.28, 0.28, 0.8, 0, 0, 0, 16);
  else tyre(q, -0.3, 0.74 + up, -1.3);
  q.cb(X.wood, '#8a7050', -0.35, 0.85 + up, -2, 0.6, 0.38, 0.5, 0.02);
 }
 // nose and tail
 const yl = st[1][2] - 0.13 + up,
  yb = 0.42 + up,
  bc = burnt ? '#2a201a' : pk(['#6f7270', '#1d1f20', '#83857f']),
  bM = bc === '#1d1f20' ? X.gloss : X.chrome,
  lens = (x, y, z, w, h, c, on, f) => {
   q.cb(X.chrome, burnt ? '#2a201a' : '#6d706e', x, y, z, w, h, 0.09, 0.025);
   q.cb(X.gloss, burnt || !on ? '#0a0a0a' : c, x, y, z + f * 0.03, w - 0.045, h - 0.045, 0.07, 0.02);
  };
 q.cb(X.plain, '#070808', 0, yl, zf - 0.045, C.w * 0.98, 0.17, 0.1, 0.03);
 for (let i = 0; i < 5; i++) q.box(X.chrome, burnt ? '#2a201a' : '#5d6163', 0, yl - 0.06 + i * 0.03, zf + 0.008, C.w * 0.92, 0.009, 0.014);
 q.cb(X.chrome, burnt ? '#2a201a' : '#7a7d7c', 0, yl, zf + 0.012, 0.09, 0.09, 0.02, 0.02);
 for (const e of [-1, 1]) {
  lens(e * C.w * 0.66, yl, zf - 0.03, 0.31, 0.17, '#b7bdb2', R() < 0.65, 1);
  q.cb(X.gloss, burnt ? '#1a1410' : '#8a4a14', e * (C.w * 0.86), yl - 0.01, zf - 0.1, 0.06, 0.09, 0.14, 0.02);
  lens(e * C.w * 0.7, yl + 0.14, zr + (pick ? -0.01 : 0.05), van || pick ? 0.14 : 0.32, van || pick ? 0.3 : 0.14, '#5a120d', R() < 0.75, -1);
 }
 for (const [z, f] of [
  [zf, 1],
  [zr, -1]
 ]) {
  if (R() < 0.12 && !burnt) continue;
  const dp = R() < 0.25 ? (R() - 0.5) * 0.1 : 0;
  q.cb(bM, bc, 0, yb, z + f * 0.05, C.w * 1.96, 0.15, 0.13, 0.04, 0, 0, dp);
  for (const e of [-1, 1]) {
   q.cb(bM, bc, e * (C.w * 0.99), yb + dp * e, z - f * 0.13, 0.07, 0.14, 0.36, 0.03, 0, -e * f * 0.12);
   q.cb(X.rubber, '#101112', e * 0.42, yb, z + f * 0.12, 0.07, 0.18, 0.05, 0.02);
  }
  q.cb(X.plain, dk, 0, yb - 0.13, z - f * 0.02, C.w * 1.7, 0.12, 0.1, 0.03);
 }
 q.sign(R() < 0.5 ? 'plateA' : 'plateB', 0, yb + 0.0, zr - 0.125, 0.42, 0.13, {ry: PI, back: false});
 q.sign('plateA', 0, yb, zf + 0.125, 0.42, 0.13, {back: false});
 q.cyl(X.metal, '#3a3028', -0.45, st.at(-2)[1] + up - 0.04, zr + 0.05, 0.03, 0.03, 0.3, PI2, 0, 0, 8);
 if (R() < 0.5 && !burnt) q.bar(X.chrome, '#50535a', C.w * 0.8, at(f0 + 0.3)[1], f0 + 0.3, C.w * 0.86, at(f0 + 0.3)[1] + 0.75, f0 + 0.1, 0.004, 4);
 // wheels: tyres stay inside the arches; some are flat, some are gone
 const tg = (CG.wt ??= (() => {
  const L = [
    new V.Vector2(0.56, -0.26),
    new V.Vector2(0.72, -0.27),
    new V.Vector2(0.9, -0.26),
    new V.Vector2(0.975, -0.218),
    new V.Vector2(1, -0.156),
    new V.Vector2(1, 0.156),
    new V.Vector2(0.975, 0.218),
    new V.Vector2(0.9, 0.26),
    new V.Vector2(0.72, 0.27),
    new V.Vector2(0.56, 0.26)
   ],
   g = new V.LatheGeometry(L, 22);
  g.rotateZ(-PI2);
  return crease(g, 0.6);
 })());
 C.wb.forEach((wz, i) =>
  [-1, 1].forEach((e, j) => {
   const x = e * (C.w - 0.1);
   if ((lost >> (i * 2 + j)) & 1) {
    q.cyl(X.metal, '#4a3a30', e * (C.w - 0.17), R1, wz, 0.15, 0.15, 0.09, 0, 0, PI2, 20);
    q.cyl(X.metal, '#7a6a5c', e * (C.w - 0.122), R1, wz, 0.118, 0.118, 0.012, 0, 0, PI2, 20);
    for (let s = 0; s < 5; s++)
     q.cyl(X.chrome, '#6a6460', e * (C.w - 0.1), R1 + cos(s * 1.2566) * 0.075, wz + sin(s * 1.2566) * 0.075, 0.011, 0.011, 0.05, 0, 0, PI2, 6);
    q.cyl(X.chrome, '#6a6460', e * (C.w - 0.13), R1, wz, 0.045, 0.045, 0.08, 0, 0, PI2, 8);
    return;
   }
   const fl = R() < 0.45 ? 0.06 : 0;
   q.geo(X.rubber, burnt ? '#1a1512' : '#191a1b', tg, x, R1 - fl * 0.5, wz, R() * 6, 0, 0, R1);
   const rc = burnt ? '#33251c' : pk(['#6f7375', '#5a5d5f', '#8a8d8c']),
    z = wz,
    y = R1 - fl * 0.5;
   q.cyl(X.metal, '#17181a', x + e * 0.0, y, z, R1 * 0.6, R1 * 0.6, 0.17, 0, 0, PI2, 18);
   q.cyl(X.chrome, rc, x + e * 0.07, y, z, R1 * 0.58, R1 * 0.5, 0.045, 0, 0, PI2, 18, true);
   q.cyl(X.plain, '#0c0d0e', x + e * 0.088, y, z, R1 * 0.42, R1 * 0.42, 0.012, 0, 0, PI2, 16);
   for (let s = 0; s < 5; s++) {
    const a = s * 1.2566 + wz;
    q.bar(X.chrome, rc, x + e * 0.09, y, z, x + e * 0.095, y + cos(a) * R1 * 0.46, z + sin(a) * R1 * 0.46, 0.03, 5);
   }
   q.cyl(X.chrome, rc, x + e * 0.1, y, z, R1 * 0.17, R1 * 0.13, 0.04, 0, 0, PI2, 10);
  })
 );
}
const wreckUse = (q, C, fuel, col) => {
 const e = C.w + 0.012,
  zc = C.wb[1] + 0.62,
  [lr, lt, la, lb] = q.lie || [0, 0, 0, 0],
  m = mover(q, 'flap' + col, e, 0.82 - 0.05 + la * zc + lb * e, zc - 0.08, 0, a => a.cb(X.metal, col, 0, 0, 0.08, 0.02, 0.17, 0.16, 0.006));
 m.parent.rotation.order = 'YXZ';
 m.parent.rotation.x = lt;
 m.parent.rotation.z = lr;
 q.cyl(X.plain, '#0a0a0a', e - 0.03, 0.77, zc, 0.06, 0.06, 0.05, 0, 0, PI2, 10);
 use(
  q,
  'wreck',
  C.w + 0.35,
  zc,
  0.8,
  1.5,
  t => {
   m.rotation.y = t * 1.9;
  },
  {fuel}
 );
};
export function tyre(k, x, y, z, o = {}) {
 const r = o.r || 0.36,
  w = 0.2,
  g = (CG.ty ??= (() => {
   const t = new V.TorusGeometry(0.27, 0.095, 8, 18);
   t.rotateX(PI2);
   t.scale(1, 1.12, 1);
   return t;
  })());
 k.geo(X.rubber, pk(['#17181a', '#1d1d1c', '#141516']), g, x, y, z, o.rx || 0, R() * 6, o.rz || 0, r / 0.365);
}
export const stack = (k, x, z, n) => {
 for (let i = 0; i < n; i++) tyre(k, x + (R() - 0.5) * 0.07, 0.11 + i * 0.2, z + (R() - 0.5) * 0.07);
 k.circ(x, z, 0.36, {tall: false});
};
// a real bus: thin walls with wheel arches, windows you can see through, seats, poles, a folded door
function busBody(q, col, W) {
 const L = 5.2,
  WB = [3.1, -3],
  Ra = 0.6,
  dk = '#0a0b0c',
  in_ = '#3a3f3c',
  bands = ['#d8cfb4', '#2b2d30'][(R() * 2) | 0],
  y1 = 1.46,
  y2 = 2.5;
 const xs = [];
 for (let i = 0; i <= 18; i++) xs.push(lerp(L, -L, i / 18));
 for (const w of WB) for (let i = 0; i <= 10; i++) xs.push(w + cos((i / 10) * PI) * Ra * 0.999);
 xs.sort((a, b) => b - a);
 const n = xs.length - 1,
  at = u => xs[Math.round(u * n)],
  end = z => max(0, 1 - (L - abs(z)) / 0.35) ** 2 * 0.09;
 const low = z => {
   let y = 0.36;
   for (const w of WB) {
    const d = z - w;
    if (abs(d) < Ra) y = max(y, 0.5 + Math.sqrt(Ra * Ra - d * d));
   }
   return y;
  },
  dents = [0, 1, 2, 3].map(() => [lerp(-L, L, R()), R() < 0.5 ? -1 : 1, 0.02 + R() * R() * 0.12, 0.4 + R() * 0.5]);
 const X_ = (z, y, e) => {
  let x = W - end(z) - max(0, 0.6 - y) * 0.12;
  for (const w of WB) x += max(0, 1 - abs(hypot(z - w, y - 0.5) - Ra - 0.03) / 0.08) * 0.03;
  for (const [dz, s, a, r] of dents) if (s === e) x -= a * max(0, 1 - ((z - dz) ** 2 + (y - 0.95) ** 2) / (r * r));
  return e * x;
 };
 for (const e of [-1, 1]) {
  skin_(
   q,
   X.metal,
   col,
   (u, v) => {
    const z = at(u),
     y = lerp(low(z), y1, v);
    return [X_(z, y, e), y, z];
   },
   n,
   6,
   e > 0
  );
  skin_(
   q,
   X.metal,
   in_,
   (u, v) => {
    const z = lerp(L - 0.05, -L + 0.05, u),
     y = lerp(0.8, y1, v);
    return [e * (W - 0.06), y, z];
   },
   6,
   1,
   e < 0
  );
  // pressed ribs, a painted band, the sill
  for (const y of [0.72, 1.3])
   for (let i = 0; i < 18; i++) {
    const a = lerp(L - 0.1, -L + 0.1, i / 18),
     b = lerp(L - 0.1, -L + 0.1, (i + 1) / 18);
    if (low(a) > y || low(b) > y || low((a + b) / 2) > y) continue;
    q.bar(X.metal, y > 1 ? bands : dk, X_(a, y, e) + e * 0.004, y, a, X_(b, y, e) + e * 0.004, y, b, y > 1 ? 0.022 : 0.014, 5);
   }
  q.box(X.metal, dk, e * (W - 0.03), y1 + 0.01, 0, 0.09, 0.05, L * 2 - 0.2);
  q.box(X.metal, col, e * (W - 0.03), y2, 0, 0.08, 0.07, L * 2 - 0.15);
  // the wall of windows. The door is at the front on the right
  for (let i = 0; i <= 8; i++) {
   const z = -5.05 + i * 1.2;
   q.cb(X.metal, col, e * (W - 0.035), (y1 + y2) / 2, z, 0.07, y2 - y1, i % 8 ? 0.09 : 0.16, 0.02);
  }
  q.cb(X.metal, col, e * (W - 0.035), (y1 + y2) / 2, L - 0.09, 0.07, y2 - y1, 0.13, 0.02);
  for (let i = 0; i < 8; i++) {
   const z = -4.45 + i * 1.2,
    r = R(),
    A = [e * (W - 0.04), y1 + 0.03, z - 0.55],
    B = [e * (W - 0.04), y1 + 0.03, z + 0.55],
    C = [e * (W - 0.04), y2 - 0.03, z + 0.55],
    D = [e * (W - 0.04), y2 - 0.03, z - 0.55];
   if (r < 0.6) {
    q.quad(X.carGlass, '#8fa3a6', e > 0 ? [B, A, D, C] : [A, B, C, D]);
    q.box(X.metal, '#2a2c2e', e * (W - 0.03), y2 - 0.36, z, 0.03, 0.025, 1.1);
    if (R() < 0.45) {
     const cy = lerp(y1 + 0.2, y2 - 0.3, R()),
      cz = z + (R() - 0.5) * 0.6;
     for (let j = 0; j < 7; j++) {
      const a = j * 0.9 + R() * 0.5,
       l = 0.12 + R() * 0.3;
      q.bar(
       X.plain,
       '#c9d2d2',
       e * (W - 0.032),
       cy,
       cz,
       e * (W - 0.032),
       clamp(cy + sin(a) * l, y1 + 0.04, y2 - 0.04),
       clamp(cz + cos(a) * l, z - 0.54, z + 0.54),
       0.0025,
       3
      );
     }
    }
   } else if (r < 0.75) q.box(X.wood, '#6f5a40', e * (W - 0.02), 2, z, 0.03, 0.5, 1.16, (R() - 0.5) * 0.2);
   else
    for (let j = 0; j < 4; j++) {
     const h = 0.06 + R() * 0.2,
      zz = z - 0.45 + j * 0.3;
     q.quad(X.carGlass, '#8fa3a6', [
      [e * (W - 0.04), y1 + 0.02, zz - 0.1],
      [e * (W - 0.04), y1 + 0.02, zz + 0.1],
      [e * (W - 0.04), y1 + 0.02 + h, zz + 0.03],
      [e * (W - 0.04), y1 + 0.02 + h, zz]
     ]);
    }
  }
  for (const w of WB) {
   q.box(X.plain, '#040404', e * (W - 0.42), 0.62, w, 0.36, 0.98, 1.14);
   if (R() < 0.85) {
    q.cyl(X.rubber, '#161718', e * (W - 0.19), 0.48, w, 0.48, 0.48, 0.28, 0, 0, PI2, 20);
    q.cyl(X.rubber, '#1b1c1e', e * (W - 0.17), 0.48, w, 0.41, 0.41, 0.29, 0, 0, PI2, 20);
    q.cyl(X.metal, '#6e7172', e * (W - 0.17), 0.48, w, 0.27, 0.25, 0.3, 0, 0, PI2, 14);
    q.cyl(X.metal, '#3a2c24', e * (W - 0.13), 0.48, w, 0.12, 0.1, 0.3, 0, 0, PI2, 10);
    for (let j = 0; j < 8; j++) {
     const a = (j * PI) / 4;
     q.box(X.metal, '#2a2624', e * (W - 0.022), 0.48 + sin(a) * 0.18, w + cos(a) * 0.18, 0.02, 0.035, 0.035, a);
    }
   } else q.cyl(X.metal, '#4a3a30', e * (W - 0.3), 0.46, w, 0.14, 0.14, 0.24, 0, 0, PI2, 10);
  }
 }
 // roof, floor, both ends
 for (const e of [-1, 1])
  skin_(
   q,
   X.metal,
   '#b9b3a0',
   (u, v) => {
    const z = lerp(L, -L, u),
     a = v * PI2,
     k = 1 - end(z);
    return [e * (W - end(z)) * cos(a) ** 0.55, y2 + 0.02 + 0.42 * sin(a) ** 0.8 * k, z];
   },
   10,
   7,
   e > 0
  );
 skin_(q, X.plain, '#23221f', (u, v) => [lerp(-W + 0.05, W - 0.05, v), y2 + 0.03 + 0.3 * sin(v * PI) ** 0.5, lerp(L - 0.05, -L + 0.05, u)], 2, 6, true);
 q.box(X.metal, '#2e302f', 0, 0.78, 0, W * 2 - 0.12, 0.06, L * 2 - 0.15);
 q.box(X.rubber, '#1d1e1f', 0, 0.815, 0, 0.5, 0.012, L * 2 - 0.6);
 q.cb(X.metal, '#a39d8c', 0, 2.98, -1.4, 0.8, 0.08, 0.9, 0.03);
 q.cb(X.metal, '#a39d8c', 0.1, 2.98, 1.9, 0.8, 0.08, 0.9, 0.03, 0, 0, 0.05);
 for (const f of [1, -1]) {
  const z = f * L;
  skin_(
   q,
   X.metal,
   col,
   (u, v) => {
    const x = lerp(-1, 1, u) * (W - 0.09),
     y = lerp(0.42, y1 + 0.02, v);
    return [x, y, z - f * 0.09 * abs(lerp(-1, 1, u)) ** 4];
   },
   10,
   3,
   f > 0
  );
  skin_(
   q,
   X.metal,
   f > 0 ? dk : col,
   (u, v) => {
    const w = lerp(-1, 1, u);
    return [w * (W - 0.09), lerp(y2 - 0.06, y2 + 0.42 * (1 - abs(w) ** 3), v), z - f * 0.09 * w ** 4];
   },
   10,
   1,
   f > 0
  );
  q.cb(X.metal, '#26282a', 0, 0.44, z + f * 0.05, W * 2 - 0.05, 0.24, 0.16, 0.05);
  for (const e of [-1, 1]) q.cb(X.metal, col, e * (W - 0.12), (y1 + y2) / 2, z - f * 0.06, 0.1, y2 - y1, 0.1, 0.03);
  q.box(X.metal, dk, 0, (y1 + y2) / 2, z - f * 0.01, 0.05, y2 - y1, 0.04);
  for (const e of [-1, 1]) {
   if (f > 0 || R() < 0.6) {
    const a = e < 0 ? -W + 0.17 : 0.03,
     b = e < 0 ? -0.03 : W - 0.17,
     Q = [
      [a, y1 + 0.02, z - f * 0.02],
      [b, y1 + 0.02, z - f * 0.02],
      [b, y2 - 0.05, z - f * 0.02],
      [a, y2 - 0.05, z - f * 0.02]
     ];
    q.quad(X.carGlass, '#8fa3a6', f > 0 ? Q : Q.reverse());
    if (f > 0 && R() < 0.6) {
     const cx = (a + b) / 2,
      cy = 2;
     for (let j = 0; j < 11; j++) {
      const t = j * 0.57,
       l = 0.15 + R() * 0.4;
      q.bar(X.plain, '#c9d2d2', cx, cy, z - 0.012, clamp(cx + cos(t) * l, a, b), clamp(cy + sin(t) * l, y1 + 0.04, y2 - 0.07), z - 0.012, 0.003, 3);
     }
    }
   }
  }
  if (f > 0) {
   for (const e of [-1, 1]) {
    q.cyl(X.chrome, '#9a9b95', e * 0.92, 0.86, z - 0.01, 0.15, 0.15, 0.08, PI2, 0, 0, 16);
    q.cyl(X.carGlass, '#c8cfca', e * 0.92, 0.86, z + 0.035, 0.125, 0.125, 0.02, PI2, 0, 0, 16);
    q.cb(X.gloss, '#8a4a14', e * 1.06, 1.18, z - 0.03, 0.12, 0.08, 0.05, 0.02);
    q.bar(X.metal, dk, e * 0.12, y1 + 0.03, z + 0.02, e * 0.62, y1 + 0.42, z + 0.015, 0.01, 4);
    q.bar(X.metal, dk, e * (W - 0.05), 2.1, z - 0.05, e * (W + 0.24), 2.2, z + 0.12, 0.014, 5);
    q.cb(X.metal, dk, e * (W + 0.24), 2, z + 0.12, 0.05, 0.36, 0.2, 0.02);
   }
   for (let i = 0; i < 5; i++) q.box(X.metal, '#17181a', 0, 0.7 + i * 0.09, z + 0.004, 1.3, 0.035, 0.03);
   q.box(X.plain, '#0c0d0e', 0, y2 + 0.13, z + 0.004, 1.5, 0.22, 0.03);
  } else
   for (const e of [-1, 1]) {
    q.cb(X.gloss, '#5a120d', e * (W - 0.24), 1, z - 0.03, 0.14, 0.34, 0.06, 0.02);
    q.cb(X.metal, '#17181a', e * 0.4, 1, z - 0.01, 0.6, 0.5, 0.03, 0.01);
   }
 }
 // the folded door, half open, and its dark step
 {
  const e = 1,
   z0 = 4.45;
  q.box(X.plain, '#050606', e * (W + 0.004), 1.42, z0, 0.02, 1.9, 0.86);
  for (const g of [-1, 1]) {
   const d = q.at(e * (W + 0.02), 0, z0 + g * 0.2, g * 0.75);
   d.cb(X.metal, col, 0, 1.42, 0, 0.03, 1.84, 0.42, 0.01);
   d.box(X.plain, '#0b0e10', 0.018, 1.8, 0, 0.006, 0.9, 0.3);
  }
 }
 // seats in rows, some torn out, rails and hanging straps, what people left
 const cl = ['#5a2f2a', '#2f4650', '#4d4a34'][(R() * 3) | 0];
 for (let i = 0; i < 8; i++)
  for (const e of [-1, 1])
   for (const g of [0, 1]) {
    if (R() < 0.16 || (e > 0 && i > 6)) continue;
    const z = -4.3 + i * 1.08,
     x = e * (0.92 - g * 0.42);
    q.cb(X.leather || X.rubber, cl, x, 1.18, z, 0.38, 0.1, 0.4, 0.03);
    q.cb(X.leather || X.rubber, cl, x, 1.52, z - 0.2, 0.38, 0.62, 0.09, 0.03, -0.12);
    q.box(X.metal, '#6a6d6c', x, 0.98, z, 0.04, 0.36, 0.3);
   }
 for (const e of [-1, 1]) {
  q.bar(X.chrome, '#8d9090', e * 0.5, 2.42, -4.7, e * 0.5, 2.42, 4.2, 0.014, 5);
  for (const z of [-3, -0.4, 2.2]) q.bar(X.chrome, '#8d9090', e * 0.5, 0.8, z, e * 0.5, 2.42, z, 0.015, 5);
  for (let i = 0; i < 6; i++) {
   const z = -4 + i * 1.4 + R() * 0.5;
   q.bar(X.plain, '#1a1a1a', e * 0.5, 2.4, z, e * 0.5, 2.2, z + (R() - 0.5) * 0.08, 0.006, 3);
  }
 }
 q.cb(X.wood, '#5c4a38', -0.3, 0.92, R() * 3 - 2, 0.5, 0.2, 0.34, 0.04, 0, 0.6);
 q.cyl(X.plain, '#151515', -0.62, 1.42, 4.55, 0.2, 0.2, 0.03, -1, 0, 0, 16);
 q.cb(X.metal, '#26282a', 0, 1.2, 4.85, 2.2, 0.5, 0.3, 0.06);
}
export function bus(k, x, z, yaw, o = {}) {
 const q = k.at(x, 0, z, yaw),
  W = 1.27,
  col = o.col || '#a07a28';
 q.y = ground(q.x, q.z) + (o.dy || 0);
 q.gy = q.y;
 const kp = q.m;
 q.m = new Map();
 q.cb(X.metal, col, 0, 0.85, 0, W * 2, 1.05, 10.4, 0.1);
 q.cb(X.metal, col, 0, 2.78, 0, W * 2, 0.34, 10.4, 0.14);
 q.box(X.metal, '#1d2022', 0, 1.45, 0, W * 2 + 0.02, 0.09, 10.3);
 q.box(X.metal, '#1d2022', 0, 0.62, 0, W * 2 + 0.02, 0.07, 10.3);
 for (const e of [-1, 1]) {
  for (let i = 0; i < 8; i++) {
   const zc = -4.5 + i * 1.28;
   q.cb(X.metal, col, e * (W - 0.05), 2.02, zc - 0.64 + 0.05, 0.1, 1.2, 0.12, 0.02);
   const b = R();
   if (b < 0.62) q.box(X.glass, '#161d21', e * (W - 0.06), 2.02, zc, 0.02, 1.12, 1.16);
   else q.box(X.plain, '#030303', e * (W - 0.2), 2.02, zc, 0.02, 1.12, 1.16);
  }
  q.box(X.metal, col, e * (W - 0.05), 2.02, 4.9, 0.1, 1.2, 0.6);
  for (const w of [-3, 3.1]) {
   q.cyl(X.plain, '#050505', e * (W - 0.1), 0.5, w, 0.6, 0.6, 0.215, 0, 0, PI2, 16);
   if (R() < 0.8) {
    q.cyl(X.rubber, '#161718', e * (W - 0.1), 0.48, w, 0.48, 0.48, 0.26, 0, 0, PI2, 16);
    q.cyl(X.metal, '#7a7d7e', e * (W - 0.08), 0.48, w, 0.27, 0.27, 0.26, 0, 0, PI2, 10);
   }
  }
 }
 q.box(X.glass, '#161d21', 0, 2, 5.19, W * 1.86, 1.1, 0.03);
 q.box(X.glass, '#161d21', 0, 2.05, -5.19, W * 1.7, 0.9, 0.03);
 for (const e of [-1, 1]) {
  q.cb(X.chrome, '#b0b0a8', e * 0.95, 0.72, 5.2, 0.28, 0.2, 0.08, 0.03);
  q.cb(X.gloss, '#5a120d', e * 1, 0.9, -5.2, 0.16, 0.3, 0.05, 0.02);
 }
 q.cb(X.gloss, '#222426', 0, 0.42, 5.2, 2.5, 0.24, 0.2, 0.05);
 q.m = kp;
 {
  const r0 = R;
  R = cR;
  busBody(q, col, W);
  R = r0;
 }
 q.sign('plateB', 0, 0.45, 5.33, 0.5, 0.15, {back: false});
 if (!o.nocol) for (let i = -3; i <= 3; i++) k.at(x, 0, z, yaw).circ(0, i * 1.32, W);
 if (o.use) wreckUse(q, {w: W, wb: [0, -3.9]}, o.fuel ?? 20, col);
 return q;
}
export function container(k, x, z, yaw, col, o = {}) {
 const q = k.at(x, o.y || 0, z, yaw),
  L = o.L || 6.06,
  W = 1.22,
  H = 2.59;
 if (o.gnd) {
  q.y = ground(q.x, q.z) + (o.y || 0);
  q.gy = ground(q.x, q.z);
 }
 const op = o.open;
 for (const e of [-1, 1]) {
  q.box(X.corr, col, e * (W - 0.04), H / 2, 0, 0.05, H - 0.2, L - 0.2);
  for (const y of [0.08, H - 0.08]) q.box(X.metal, col, e * (W - 0.05), y, 0, 0.1, 0.16, L);
  for (const g of [-1, 1]) q.cb(X.metal, col, e * (W - 0.07), H / 2, g * (L / 2 - 0.07), 0.16, H, 0.16, 0.02);
 }
 q.box(X.corr, col, 0, H / 2, -L / 2 + 0.05, W * 2 - 0.2, H - 0.2, 0.05);
 q.box(X.metal, col, 0, H - 0.05, 0, W * 2 - 0.1, 0.06, L - 0.1);
 q.box(X.wood, '#6a5a48', 0, 0.14, 0, W * 2 - 0.1, 0.05, L - 0.1);
 for (const e of [-1, 1]) {
  const d = op ? q.at(e * (W - 0.06), 0, L / 2 - 0.03, e * (op * 1.9)) : q.at(e * (W - 0.06), 0, L / 2 - 0.03);
  d.box(X.corr, col, -e * 0.58, H / 2, 0, 1.14, H - 0.2, 0.05);
  for (const b of [0.35, 0.8]) {
   d.cyl(X.chrome, '#6f7375', -e * b, H / 2, 0.05, 0.018, 0.018, H - 0.15, 0, 0, 0, 6);
   d.cb(X.chrome, '#6f7375', -e * b + 0.1, 1.05, 0.07, 0.26, 0.04, 0.02, 0.005);
  }
 }
 if (!o.nocol) {
  q.col(-W, -L / 2, -W + 0.12, L / 2);
  q.col(W - 0.12, -L / 2, W, L / 2);
  q.col(-W, -L / 2, W, -L / 2 + 0.12);
  if (!op) q.col(-W, L / 2 - 0.12, W, L / 2);
 }
 return q;
}
function lorryCab(q, c) {
 const W = 1.2,
  F = 4.85,
  B = 2.95,
  yB = 0.72,
  yS = 1.86,
  yT = 2.72,
  wz = 3.7,
  Ra = 0.64,
  dk = '#0a0b0c',
  gl = '#8fa3a6',
  cr = ['#cfc6ae', '#2c2f33'][(R() * 2) | 0],
  xs = [];
 for (let i = 0; i <= 10; i++) xs.push(lerp(F, B, i / 10));
 for (let i = 0; i <= 10; i++) xs.push(wz + cos((i / 10) * PI) * Ra * 0.999);
 xs.sort((a, b) => b - a);
 const n = xs.length - 1;
 const low = z => (abs(z - wz) < Ra ? max(yB, 0.5 + Math.sqrt(Ra * Ra - (z - wz) ** 2)) : yB),
  fz = y => F - max(0, y - yS) * 0.16,
  sx = (z, y) => W - max(0, y - yS) * 0.07 - max(0, z - F + 0.16) ** 2 * 3.2 - max(0, 0.95 - y) * 0.06,
  dent = [lerp(B, F, R()), R() < 0.5 ? -1 : 1, R() * 0.09, 0.35];
 for (const e of [-1, 1]) {
  skin_(
   q,
   X.metal,
   c,
   (u, v) => {
    const z = xs[Math.round(u * n)],
     y = lerp(low(z), yS, v),
     k = e === dent[1] ? dent[2] * max(0, 1 - ((z - dent[0]) ** 2 + (y - 1.4) ** 2) / dent[3] ** 2) : 0;
    return [e * (sx(z, y) - k), y, z];
   },
   n,
   6,
   e > 0
  );
  for (const [z, w] of [
   [F - 0.1, 0.16],
   [3.62, 0.09],
   [B + 0.06, 0.12]
  ])
   q.cb(X.metal, c, e * (W - 0.06), (yS + yT) / 2, z - (z > 4.5 ? 0.06 : 0), 0.08, yT - yS, w, 0.02, z > 4.5 ? -0.14 : 0);
  q.box(X.metal, c, e * (W - 0.06), yT - 0.03, (F + B) / 2 - 0.05, 0.08, 0.09, F - B - 0.12);
  q.box(X.metal, dk, e * (W - 0.03), yS + 0.01, (F + B) / 2, 0.05, 0.03, F - B - 0.1);
  const P = (a, b2) => {
   const x = e * (W - 0.05),
    Q = [
     [x, yS + 0.02, a],
     [x, yS + 0.02, b2],
     [x, yT - 0.06, b2 - (b2 > 4.5 ? 0.1 : 0)],
     [x, yT - 0.06, a]
    ];
   q.quad(X.carGlass, gl, e > 0 ? [Q[1], Q[0], Q[3], Q[2]] : Q);
  };
  if (R() < 0.7) P(3.67, F - 0.16);
  if (R() < 0.7) P(B + 0.12, 3.57);
  // door lines, handle, a painted band, step, mirror, wheel arch lip
  for (const z of [4.62, 3.62])
   for (let y = max(low(z) + 0.02, 0.8); y < yS - 0.05; y += 0.12) q.box(X.plain, dk, e * (sx(z, y) + 0.003), y + 0.06, z, 0.006, 0.121, 0.012);
  q.cb(X.chrome, '#85888a', e * (W + 0.012), 1.7, 3.78, 0.03, 0.035, 0.17, 0.01);
  for (const y of [1.42, 1.5]) q.bar(X.metal, cr, e * (sx(F - 0.3, y) + 0.004), y, F - 0.3, e * (W + 0.004), y, B + 0.05, y < 1.45 ? 0.03 : 0.01, 5);
  for (let i = 0; i < 9; i++) {
   const a = (i / 9) * PI,
    b2 = ((i + 1) / 9) * PI;
   q.bar(X.rubber, '#141516', e * (W + 0.01), 0.5 + sin(a) * Ra, wz + cos(a) * Ra, e * (W + 0.01), 0.5 + sin(b2) * Ra, wz + cos(b2) * Ra, 0.026, 5);
  }
  q.box(X.plain, '#040404', e * (W - 0.42), 0.78, wz, 0.3, 0.76, 1.24);
  q.cb(X.metal, '#3a3c3e', e * (W - 0.08), 0.52, 4.5, 0.24, 0.05, 0.36, 0.01);
  q.bar(X.metal, dk, e * (W - 0.04), 2.5, F - 0.2, e * (W + 0.3), 2.5, F + 0.06, 0.014, 5);
  q.bar(X.metal, dk, e * (W - 0.04), 1.95, F - 0.12, e * (W + 0.3), 2.02, F + 0.06, 0.014, 5);
  q.cb(X.metal, dk, e * (W + 0.31), 2.26, F + 0.06, 0.17, 0.5, 0.05, 0.02);
  q.box(X.chrome, '#6d777a', e * (W + 0.31), 2.26, F + 0.03, 0.14, 0.44, 0.006);
  // lamps set into the bumper, chimney of the engine, tank under the frame
  q.cyl(X.chrome, '#9a9b95', e * 0.86, 0.98, F + 0.01, 0.14, 0.14, 0.07, PI2, 0, 0, 16);
  if (R() < 0.75) q.cyl(X.carGlass, '#c8cfca', e * 0.86, 0.98, F + 0.05, 0.12, 0.12, 0.02, PI2, 0, 0, 16);
  q.cb(X.gloss, '#8a4a14', e * 1.07, 0.98, F - 0.01, 0.1, 0.16, 0.05, 0.02);
  q.cyl(X.metal, e < 0 ? '#6a7274' : '#54402f', e * 0.86, 0.62, 1.55, 0.3, 0.3, 1.3, PI2, 0, 0, 16);
  for (const z of [1.15, 1.95]) q.cyl(X.metal, dk, e * 0.86, 0.62, z, 0.31, 0.31, 0.05, PI2, 0, 0, 16);
  q.cb(X.rubber, '#131415', e * 1.02, 0.5, -4.85, 0.42, 0.62, 0.02, 0.005);
  q.cb(X.gloss, '#5a120d', e * 0.9, 0.82, -4.92, 0.3, 0.12, 0.05, 0.02);
 }
 // front: skin, grille, two panes with wipers, sun shield, roof lamps
 skin_(
  q,
  X.metal,
  c,
  (u, v) => {
   const x = lerp(-1, 1, u) * (W - 0.075),
    y = lerp(yB, yS, v);
   return [x, y, F - 0.06 * abs(lerp(-1, 1, u)) ** 4];
  },
  12,
  4,
  true
 );
 q.box(X.plain, dk, 0, 1.3, F + 0.004, 1.36, 0.52, 0.03);
 for (let i = 0; i < 6; i++) q.cb(X.chrome, i % 2 ? '#77797a' : '#5c5f60', 0, 1.08 + i * 0.088, F + 0.024, 1.38, 0.03, 0.03, 0.008);
 q.cb(X.chrome, '#9a9b95', 0, 1.7, F + 0.012, 0.5, 0.07, 0.02, 0.01);
 for (const e of [-1, 1]) {
  const a = e < 0 ? -W + 0.17 : 0.03,
   b2 = e < 0 ? -0.03 : W - 0.17,
   za = F - 0.02,
   zb = F - 0.15,
   Q = [
    [a, yS + 0.03, za],
    [b2, yS + 0.03, za],
    [b2, yT - 0.07, zb],
    [a, yT - 0.07, zb]
   ];
  if (R() < 0.8) q.quad(X.carGlass, gl, Q);
  if (R() < 0.7) {
   const t0 = R(),
    cx = lerp(a, b2, 0.3 + t0 * 0.4),
    cy = 2.3;
   for (let j = 0; j < 10; j++) {
    const t = j * 0.63 + t0,
     l = 0.12 + R() * 0.32,
     x2 = clamp(cx + cos(t) * l, a, b2),
     y2 = clamp(cy + sin(t) * l, yS + 0.04, yT - 0.08),
     Z = y => lerp(za, zb, (y - yS) / (yT - yS)) + 0.008;
    q.bar(X.plain, '#c9d2d2', cx, cy, Z(cy), x2, y2, Z(y2), 0.003, 3);
   }
  }
  q.bar(X.metal, dk, e * 0.2, yS + 0.02, F + 0.01, e * 0.72, yS + 0.38, F - 0.03, 0.011, 4);
 }
 q.box(X.metal, c, 0, (yS + yT) / 2, F - 0.08, 0.06, yT - yS, 0.05, -0.15);
 q.cb(X.metal, '#17191b', 0, yT + 0.03, F + 0.02, W * 1.8, 0.03, 0.34, 0.01, 0.35);
 q.cb(X.metal, c, 0, yT + 0.08, (F + B) / 2 - 0.06, W * 2 - 0.16, 0.22, F - B - 0.08, 0.09);
 for (let i = 0; i < 5; i++) q.cb(X.gloss, '#8a4a14', (i - 2) * 0.42, yT + 0.22, F - 0.3, 0.1, 0.06, 0.06, 0.02);
 q.cyl(X.chrome, '#7d7f7c', 0.9, 2.35, B - 0.16, 0.07, 0.07, 2.5, 0, 0, 0, 10);
 q.cyl(X.metal, '#2a2320', 0.9, 1.9, B - 0.16, 0.11, 0.11, 0.9, 0, 0, 0, 10);
 q.cyl(X.chrome, '#7d7f7c', 0.9, 3.62, B - 0.2, 0.07, 0.07, 0.2, -0.5, 0, 0, 10);
 // back wall, inside: seats, wheel, dash
 skin_(q, X.metal, c, (u, v) => [lerp(-1, 1, u) * (W - 0.02), lerp(yB, yT + 0.02, v), B], 2, 2, false);
 skin_(q, X.plain, '#2b2a27', (u, v) => [lerp(-1, 1, u) * (W - 0.08), lerp(yB, yT, v), B + 0.03], 2, 2, true);
 q.box(X.metal, '#26282a', 0, 1.18, (F + B) / 2, W * 2 - 0.12, 0.06, F - B - 0.1);
 q.cb(X.plain, '#1a1b1c', 0, 1.62, F - 0.32, W * 2 - 0.16, 0.3, 0.4, 0.06);
 for (const e of [-1, 1]) {
  q.cb(X.rubber, '#4a382c', e * 0.6, 1.45, 3.5, 0.55, 0.16, 0.5, 0.05);
  q.cb(X.rubber, '#4a382c', e * 0.6, 1.86, 3.2, 0.55, 0.74, 0.14, 0.05, -0.12);
 }
 q.cyl(X.plain, '#141414', -0.6, 1.84, F - 0.6, 0.23, 0.23, 0.03, -0.95, 0, 0, 18);
 q.cb(X.metal, '#2b2d2f', 0, 0.6, F + 0.03, W * 2 + 0.04, 0.32, 0.18, 0.05);
 q.sign('plateA', 0, 0.6, F + 0.13, 0.5, 0.15, {back: false});
 q.cb(X.metal, '#2b2d2f', 0, 0.72, -4.95, 2.2, 0.12, 0.1, 0.03);
}
export function lorry(k, x, z, yaw, o = {}) {
 const q = k.at(x, 0, z, yaw);
 q.y = ground(q.x, q.z);
 q.gy = q.y;
 const c = o.col || '#7c2f22',
  kp = q.m;
 q.m = new Map();
 q.cb(X.metal, c, 0, 1.75, 3.9, 2.4, 2.3, 1.9, 0.12);
 q.box(X.glass, '#151b1f', 0, 2.25, 4.86, 2.1, 0.85, 0.03);
 for (const e of [-1, 1]) {
  q.box(X.glass, '#151b1f', e * 1.205, 2.2, 4.1, 0.02, 0.75, 0.9);
  q.cb(X.chrome, '#a9aca8', e * 0.85, 0.95, 4.88, 0.3, 0.2, 0.08, 0.03);
 }
 q.box(X.plain, '#0b0c0d', 0, 1.3, 4.86, 1.5, 0.6, 0.04);
 for (let i = 0; i < 5; i++) q.box(X.chrome, '#606466', 0, 1.08 + i * 0.11, 4.89, 1.45, 0.02, 0.02);
 q.cb(X.gloss, '#1f2123', 0, 0.6, 4.85, 2.45, 0.35, 0.25, 0.06);
 q.m = kp;
 {
  const r0 = R;
  R = cR;
  lorryCab(q, c);
  R = r0;
 }
 q.box(X.metal, '#26282a', 0, 0.75, -0.6, 0.9, 0.22, 8.6);
 for (const w of [3.7, -3, -4.1])
  for (const e of [-1, 1]) {
   q.cyl(X.rubber, '#161718', e * 1.02, 0.5, w, 0.5, 0.5, 0.34, 0, 0, PI2, 16);
   q.cyl(X.metal, '#6a6c6c', e * 1.04, 0.5, w, 0.27, 0.27, 0.34, 0, 0, PI2, 10);
   const r0 = R,
    x0 = q.ex,
    m0 = q.m;
   R = cR;
   q.ex = 0.45;
   const xo = e * 1.19;
   for (let j = 0; j < 20; j++) {
    const a = (j / 20) * PI * 2;
    q.box(X.rubber, '#0f1011', e * 1.02, 0.5 + sin(a) * 0.5, w + cos(a) * 0.5, 0.35, 0.03, 0.05, -a);
   }
   q.cyl(X.rubber, '#1d1e20', e * 1.03, 0.5, w, 0.44, 0.44, 0.345, 0, 0, PI2, 24);
   q.cyl(X.plain, '#08090a', e * 1.03, 0.5, w, 0.31, 0.31, 0.352, 0, 0, PI2, 24);
   q.cyl(X.metal, '#7d7a70', e * 1.03, 0.5, w, 0.29, 0.27, 0.36, 0, 0, PI2, 24);
   q.cyl(X.plain, '#101112', e * 1.03, 0.5, w, 0.2, 0.2, 0.363, 0, 0, PI2, 18);
   q.cyl(X.metal, '#5d5a52', xo + e * 0.02, 0.5, w, 0.12, 0.1, 0.08, 0, 0, PI2, 12);
   for (let j = 0; j < 8; j++) {
    const a = (j * PI) / 4;
    q.box(X.metal, '#3a3733', xo + e * 0.02, 0.5 + sin(a) * 0.235, w + cos(a) * 0.235, 0.03, 0.035, 0.035, a);
   }
   R = r0;
   q.ex = x0;
  }
 if (o.box) container(q, 0, -1.75, 0, o.box, {y: 0.95, L: 7.2, open: o.open, nocol: true});
 if (!o.nocol) {
  for (let i = -4; i <= 4; i++) q.circ(0, i, 1.25);
 }
 if (o.use) wreckUse(q, {w: 1.05, wb: [0, 1.6]}, o.fuel ?? 30, '#5a5c5e');
 return q;
}
// ---- street and yard furniture ----
export const jersey = (k, x, z, yaw, o = {}) => {
 const q = k.at(x, 0, z, yaw),
  g = (CG.je ??= (() => {
   const s = new V.Shape();
   [
    [-0.3, 0],
    [-0.3, 0.08],
    [-0.2, 0.28],
    [-0.1, 0.85],
    [0.1, 0.85],
    [0.2, 0.28],
    [0.3, 0.08],
    [0.3, 0]
   ].forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p)));
   const e = new V.ExtrudeGeometry(s, {depth: 2, bevelEnabled: false});
   e.translate(0, 0, -1);
   e.rotateY(PI2);
   return crease(e, 0.3);
  })());
 if (!o.flat) ((q.y = ground(q.x, q.z)), (q.gy = q.y));
 q.geo(X.conc, '#c9c6bd', g, 0, 0, 0, o.rx || 0);
 if (o.chev) q.sign('chev', 0, 0.55, 0.17, 1.7, 0.3, {back: false});
 q.col(-1, -0.24, 1, 0.24, {tall: false});
};
export const sandbags = (k, x, z, yaw, n, h = 3) => {
 const q = k.at(x, 0, z, yaw);
 q.y = ground(q.x, q.z);
 q.gy = q.y;
 for (let j = 0; j < h; j++)
  for (let i = 0; i < n - (j % 2); i++)
   q.cb(
    X.cloth,
    pk(['#8b7d5e', '#7d7054', '#978867']),
    (i - (n - 1 - (j % 2)) / 2) * 0.52,
    0.1 + j * 0.19,
    (R() - 0.5) * 0.06,
    0.54,
    0.21,
    0.34,
    0.09,
    0,
    (R() - 0.5) * 0.2
   );
 q.col(-n * 0.26, -0.18, n * 0.26, 0.18, {tall: false});
};
export const barrel = (k, x, z, col = '#5a4a3c', o = {}) => {
 const q = k.at(x, o.y || 0, z);
 q.cyl(X.metal, col, 0, 0.45, 0, 0.29, 0.29, 0.88, 0, 0, 0, 16);
 for (const h of [0.04, 0.33, 0.6, 0.88]) q.cyl(X.metal, col, 0, h, 0, 0.305, 0.305, 0.03, 0, 0, 0, 16);
 if (!o.nocol) q.circ(0, 0, 0.32, {tall: false});
};
export const fireBarrel = (k, x, z) => {
 barrel(k, x, z, '#4a2c1e');
 k.cyl(X.plain, '#0a0604', x, 0.885, z, 0.26, 0.26, 0.02);
 k.fire(x, z, 0.62, 0.72);
 k.lamp(x, 1.5, z, '#ff8a3a', 16, 13, {flick: 0.93});
};
export const pallet = (k, x, y, z, ry = 0) => {
 const q = k.at(x, y, z, ry);
 for (let i = 0; i < 5; i++) q.box(X.wood, '#a58d68', 0, 0.12, -0.45 + i * 0.225, 1.15, 0.022, 0.12);
 for (const e of [-0.52, 0, 0.52]) q.box(X.wood, '#8d7655', e, 0.055, 0, 0.1, 0.09, 1);
};
const cardbox = (k, x, y, z, s = 1) => k.cb(X.cloth, pk(['#8a6d48', '#7a5f3e', '#967a54']), x, y + 0.17 * s, z, 0.45 * s, 0.34 * s, 0.36 * s, 0.01, 0, R() * 3);
export const litter = (k, x0, z0, x1, z1, n) => {
 for (let i = 0; i < n; i++) {
  const x = rr(x0, x1),
   z = rr(z0, z1),
   b = R();
  if (b < 0.35) k.box(X.cloth, pk(['#b8b2a0', '#a39c88', '#8e8672']), x, 0.012 + R() * 0.01, z, 0.2 + R() * 0.1, 0.004, 0.28, 0, R() * 6);
  else if (b < 0.55) k.cyl(X.gloss, pk(['#3b5a3a', '#5a3a22', '#7d8a8c']), x, 0.035, z, 0.033, 0.033, 0.2, PI2, R() * 6, 0, 7);
  else if (b < 0.75) k.cyl(X.chrome, pk(['#8a2f26', '#7f8486', '#3d5f7d']), x, 0.032, z, 0.03, 0.03, 0.11, PI2, R() * 6, 0, 7);
  else k.box(X.plain, pk(['#6d675b', '#4d463c', '#7a7264']), x, 0.03, z, 0.05 + R() * 0.14, 0.05, 0.06 + R() * 0.1, 0, R() * 6);
 }
};
export const rubble = (k, x, z, r, h, n = 40) => {
 for (let i = 0; i < n; i++) {
  const a = R() * 6.28,
   u = sqrt(R()) * r,
   y = max(0.03, h * (1 - u / r) * R()),
   s = 0.12 + R() * R() * 0.7;
  k.box(
   R() < 0.6 ? X.conc : X.brick,
   pk(['#b5aea1', '#9c948a', '#a06a52', '#c4beb2']),
   x + cos(a) * u,
   y,
   z + sin(a) * u,
   s,
   s * (0.35 + R() * 0.5),
   s * (0.5 + R() * 0.6),
   R() * 2,
   R() * 6,
   R() * 2
  );
 }
 for (let i = 0; i < n / 8; i++) {
  const a = R() * 6;
  k.bar(
   X.metal,
   '#5a3a28',
   x + cos(a) * r * 0.4,
   h * 0.2,
   z + sin(a) * r * 0.4,
   x + cos(a + 1) * r * 0.7,
   h * (0.6 + R() * 0.8),
   z + sin(a + 1) * r * 0.7,
   0.012,
   4
  );
 }
 k.geo(X.conc, '#8f887c', (CG.mo ??= new V.SphereGeometry(1, 12, 6, 0, 6.3, 0, 1.45)), x, -0.05, z, 0, 0, 0, 1);
};
const mound = (k, x, z, r, h, mt, col) => {
 const g = new V.SphereGeometry(1, 16, 6, 0, PI * 2, 0, PI / 2);
 g.scale(r, h, r);
 const p = g.attributes.position;
 for (let i = 0; i < p.count; i++) {
  const j = 0.85 + R() * 0.3;
  p.setXYZ(i, p.getX(i) * j, p.getY(i) * j - 0.04, p.getZ(i) * j);
 }
 k.geo(mt, col, crease(g, 1.2), x, 0, z);
};
export const streetLamp = (k, x, z, yaw, on) => {
 const q = k.at(x, 0, z, yaw);
 q.cyl(X.metal, '#4a5154', 0, 0.35, 0, 0.12, 0.1, 0.7, 0, 0, 0, 10);
 q.cyl(X.metal, '#4a5154', 0, 3.6, 0, 0.075, 0.05, 6.6, 0, 0, 0, 8);
 q.bar(X.metal, '#4a5154', 0, 6.85, 0, 0, 7.15, 1.5, 0.04);
 q.cb(X.metal, '#3b4043', 0, 7.14, 1.75, 0.3, 0.12, 0.72, 0.04);
 if (on) {
  const g = glowBox(q, 0, 7.065, 1.78, 0.2, 0.03, 0.5, '#ffc58a');
  q.lamp(0, 6.7, 1.8, '#ffb270', 40, 20, {flick: on === 2 ? 0.6 : undefined, mesh: g});
 } else q.box(X.gloss, '#8b8a80', 0, 7.07, 1.78, 0.2, 0.03, 0.5);
 q.circ(0, 0, 0.13);
};
export const trafficLight = (k, x, z, yaw, o = {}) => {
 const q = k.at(x, 0, z, yaw);
 q.cyl(X.metal, '#3a4043', 0, 1.8, 0, 0.07, 0.055, 3.6, 0, 0, 0, 8);
 if (o.arm) (q.bar(X.metal, '#3a4043', 0, 5, 0, o.arm, 5.3, 0, 0.05), q.cyl(X.metal, '#3a4043', 0, 4, 0, 0.06, 0.06, 2.4));
 const h = (x, y) => {
  q.cb(X.gloss, '#15181a', x, y, 0.12, 0.3, 0.85, 0.2, 0.03);
  ['#4a120d', '#4d3a10', '#123a22'].forEach((c, i) => {
   q.cyl(X.gloss, c, x, y + 0.27 - i * 0.27, 0.235, 0.1, 0.1, 0.03, PI2, 0, 0, 12);
   q.box(X.plain, '#0c0e0f', x, y + 0.39 - i * 0.27, 0.3, 0.24, 0.02, 0.16);
  });
 };
 h(0, 3.05);
 if (o.arm) h(o.arm, 4.85);
 q.circ(0, 0, 0.12, {tall: false});
};
export const pole = (k, x, z, h = 7.8) => {
 const q = k.at(x, 0, z);
 q.y = ground(q.x, q.z);
 q.gy = q.y;
 q.cyl(X.wood, '#5c4a38', 0, h / 2 - 0.3, 0, 0.15, 0.1, h, 0, 0, 0, 8);
 q.box(X.wood, '#54432f', 0, h - 1.1, 0, 2, 0.12, 0.1);
 q.bar(X.metal, '#4a4e50', -0.6, h - 1.1, 0.06, 0, h - 1.8, 0.06, 0.02, 4);
 q.bar(X.metal, '#4a4e50', 0.6, h - 1.1, 0.06, 0, h - 1.8, 0.06, 0.02, 4);
 for (const e of [-0.85, 0.85, -0.3]) q.cyl(X.gloss, '#4d5c58', e, h - 0.96, 0, 0.05, 0.035, 0.16, 0, 0, 0, 7);
 q.circ(0, 0, 0.17);
};
export const bin = (k, x, z, ry = 0) => {
 const q = k.at(x, 0, z, ry),
  c = pk(['#2f4434', '#2d3a44', '#3b3b3a']);
 q.cb(X.gloss, c, 0, 0.52, 0, 0.56, 0.95, 0.6, 0.06);
 q.cb(X.gloss, c, 0, 1.03, 0.03, 0.6, 0.07, 0.7, 0.03, R() < 0.4 ? -0.5 : 0);
 for (const e of [-1, 1]) q.cyl(X.rubber, '#141414', e * 0.24, 0.1, -0.26, 0.1, 0.1, 0.06, 0, 0, PI2, 10);
 q.circ(0, 0, 0.36, {tall: false});
};
export const skip = (k, x, z, ry = 0) => {
 const q = k.at(x, 0, z, ry),
  c = pk(['#4e6a44', '#3f5a70', '#8a6a2a']);
 for (const e of [-1, 1]) {
  q.box(X.metal, c, 0, 0.65, e * 0.75, 2.4, 1.1, 0.06, e * 0.12);
  q.box(X.metal, c, e * 1.2, 0.65, 0, 0.06, 1.1, 1.5);
 }
 q.box(X.metal, c, 0, 0.12, 0, 2.3, 0.08, 1.4);
 q.cb(X.metal, '#2f3330', 0, 1.2, 0.8, 2.5, 0.1, 0.1, 0.02);
 q.cb(X.metal, '#2f3330', 0, 1.2, -0.8, 2.5, 0.1, 0.1, 0.02);
 for (let i = 0; i < 12; i++)
  q.cb(
   X.plain,
   pk(['#23262a', '#3a342c', '#1b1d20', '#50483a']),
   (R() - 0.5) * 1.9,
   0.9 + R() * 0.3,
   (R() - 0.5) * 1.1,
   0.5,
   0.35,
   0.45,
   0.12,
   R(),
   R() * 3,
   R()
  );
 q.col(-1.25, -0.85, 1.25, 0.85, {tall: false});
};
export const bench = (k, x, z, ry = 0) => {
 const q = k.at(x, 0, z, ry);
 for (let i = 0; i < 4; i++) q.box(X.wood, '#7a6042', 0, 0.45, -0.18 + i * 0.12, 1.7, 0.035, 0.095);
 for (let i = 0; i < 3; i++) q.box(X.wood, '#7a6042', 0, 0.62 + i * 0.13, -0.26 - i * 0.02, 1.7, 0.1, 0.03);
 for (const e of [-0.7, 0.7]) {
  q.box(X.metal, '#2c3032', e, 0.22, 0, 0.05, 0.45, 0.4);
  q.box(X.metal, '#2c3032', e, 0.65, -0.28, 0.05, 0.5, 0.04);
 }
 q.col(-0.85, -0.3, 0.85, 0.25, {tall: false});
};
export const busStop = (k, x, z, yaw) => {
 const q = k.at(x, 0, z, yaw);
 for (const e of [-1.7, 1.7]) for (const g of [-0.6, 0.6]) q.box(X.metal, '#42484b', e, 1.2, g, 0.07, 2.4, 0.07);
 q.cb(X.metal, '#42484b', 0, 2.42, 0, 3.7, 0.1, 1.5, 0.03);
 q.box(X.pane, '#fff', 0, 1.25, -0.6, 3.3, 1.7, 0.02);
 q.sign('evacp', -1.72, 1.4, 0, 0.8, 1.1, {ry: -PI2, back: false});
 q.sign('map', 1.2, 1.45, -0.57, 0.8, 0.6, {back: false});
 bench(q, 0, -0.25);
 q.col(-1.75, -0.66, 1.75, -0.54, {tall: false});
};
export const hydrant = (k, x, z) => {
 k.cyl(X.metal, '#8a2a1e', x, 0.32, z, 0.11, 0.1, 0.6, 0, 0, 0, 10);
 k.cyl(X.metal, '#8a2a1e', x, 0.66, z, 0.12, 0.03, 0.14);
 k.cyl(X.metal, '#8a2a1e', x, 0.42, z, 0.05, 0.05, 0.36, 0, 0, PI2, 8);
 k.circ(x, z, 0.16, {tall: false});
};
export const cone = (k, x, z) => {
 k.cyl(X.gloss, '#b5441c', x, 0.3, z, 0.14, 0.03, 0.55, 0, 0, 0, 10);
 k.cyl(X.gloss, '#c9c5b8', x, 0.34, z, 0.095, 0.075, 0.12, 0, 0, 0, 10);
 k.box(X.rubber, '#1b1b1b', x, 0.02, z, 0.36, 0.04, 0.36, 0, R());
};
export const wire = (k, x0, z0, x1, z1, r = 0.42) => {
 const L = hypot(x1 - x0, z1 - z0),
  n = Math.ceil(L / 0.3) * 10;
 let p = null;
 for (let i = 0; i <= n; i++) {
  const t = i / n,
   a = ((t * L) / 0.3) * PI * 2,
   w = [lerp(x0, x1, t) + ((cos(a) * r * (z1 - z0)) / L) * 0 + ((x1 - x0) / L) * sin(a * 0.5) * 0.1, r + sin(a) * r, lerp(z0, z1, t) + cos(a) * r];
  if (p) k.bar(X.chrome, '#6f6a66', ...p, ...w, 0.007, 3);
  p = w;
 }
};
const scrap = (k, x, z, ry, w, h = 2.4) => {
 const q = k.at(x, 0, z, ry);
 q.y = ground(q.x, q.z);
 q.gy = q.y;
 let u = -w / 2;
 while (u < w / 2 - 0.1) {
  const g = min(w / 2 - u, 0.8 + R() * 0.7),
   hh = h * (0.75 + R() * 0.4),
   t = R();
  q.box(
   t < 0.7 ? X.corr : t < 0.85 ? X.wood : X.metal,
   pk(['#8c9296', '#7a5a44', '#5d6a70', '#98806a', '#6a7a5a']),
   u + g / 2,
   hh / 2,
   (R() - 0.5) * 0.08,
   g + 0.12,
   hh,
   0.04,
   (R() - 0.5) * 0.04,
   0,
   (R() - 0.5) * 0.07
  );
  u += g;
 }
 for (let i = 0; i <= w / 1.8; i++) {
  const e = -w / 2 + i * 1.8;
  q.box(X.wood, '#5c4a38', e, h * 0.55, -0.12, 0.12, h * 1.1, 0.12);
  q.bar(X.wood, '#5c4a38', e, h * 0.7, -0.15, e, 0, -1, 0.05, 5);
 }
 q.box(X.wood, '#6a563e', 0, h * 0.35, -0.07, w, 0.12, 0.05);
 q.box(X.wood, '#6a563e', 0, h * 0.75, -0.07, w, 0.12, 0.05);
 if (R() < 0.6) q.sign(pk(['keep', 'stop', 'turn', 'graf2']), (R() - 0.5) * w * 0.4, h * 0.55, 0.09, 1.3, null, {rz: (R() - 0.5) * 0.1});
 for (let i = 0; i < 4; i++) q.bar(X.metal, '#5a3a28', rr(-w / 2, w / 2), h * 0.6, 0.05, rr(-w / 2, w / 2), h * 1.2, 0.5, 0.02, 4);
 q.col(-w / 2, -0.15, w / 2, 0.12);
};
const tent = (k, x, z, ry, col = '#5d5e44') => {
 const q = k.at(x, 0, z, ry);
 q.y = ground(q.x, q.z);
 q.gy = q.y;
 const L = 1.7,
  W = 1.35,
  H = 1.75,
  m = 6;
 for (const e of [-1, 1])
  for (let i = 0; i < m; i++) {
   const a = i / m,
    b = (i + 1) / m,
    f = t => H * (1 - t) + 0.12 * sin(t * PI) * -1,
    z0 = -L,
    z1 = L;
   const A = [e * W * a, f(a), z1],
    B = [e * W * b, f(b), z1],
    C = [e * W * b, f(b), z0],
    D = [e * W * a, f(a), z0];
   q.quad(X.cloth, col, e > 0 ? [A, B, C, D] : [B, A, D, C]);
  }
 q.quad(X.cloth, col, [
  [W, 0, -L],
  [-W, 0, -L],
  [0, H, -L + 0.01],
  [0, H, -L]
 ]);
 q.quad(X.cloth, col, [
  [-W, 0, L],
  [-0.5, 0, L + 0.25],
  [-0.18, H * 0.8, L + 0.02],
  [0, H, L]
 ]);
 for (const e of [-1, 1]) q.cyl(X.wood, '#6a563e', 0, H / 2, e * L, 0.03, 0.03, H, 0, 0, 0, 6);
 q.cb(X.cloth, '#5a4638', 0, 0.09, 0, 0.75, 0.14, 1.9, 0.06);
 q.cb(X.cloth, '#8d8672', 0, 0.2, -0.75, 0.45, 0.12, 0.3, 0.05);
 q.col(-W * 0.8, -L, -W * 0.6, L, {tall: false});
 q.col(W * 0.6, -L, W * 0.8, L, {tall: false});
 q.col(-W * 0.8, -L - 0.1, W * 0.8, -L + 0.1, {tall: false});
};
const watch = (k, x, z, ry, h = 3.6) => {
 const q = k.at(x, 0, z, ry);
 q.y = ground(q.x, q.z);
 q.gy = q.y;
 for (const e of [-1, 1])
  for (const g of [-1, 1]) {
   q.box(X.wood, '#5c4a38', e * 1.1, h / 2 + 0.6, g * 1.1, 0.16, h + 3.1, 0.16);
   q.bar(X.wood, '#5c4a38', e * 1.1, 0.4, g * 1.1, -e * 1.1, h - 0.3, g * 1.1, 0.045, 5);
  }
 q.box(X.wood, '#7a6448', 0, h, 0, 2.7, 0.1, 2.7);
 for (const [a, b, c, d] of [
  [0, 1.3, 2.7, 0.06],
  [0, -1.3, 2.7, 0.06],
  [1.3, 0, 0.06, 2.7],
  [-1.3, 0, 0.06, 2.7]
 ])
  q.box(X.corr, pk(['#7a5a44', '#5d6a70']), a, h + 0.55, b, c, 0.95, d);
 q.box(X.corr, '#6d4e3a', 0, h + 2.1, 0, 3.1, 0.05, 3.1, 0.09);
 for (let i = 0; i < 9; i++) q.box(X.wood, '#7a6448', 0, 0.35 + i * 0.42, 1.32, 0.5, 0.05, 0.06);
 for (const e of [-0.25, 0.25]) q.box(X.wood, '#6a563e', e, h / 2, 1.28, 0.06, h, 0.06);
 const m = glowBox(q, 0.9, h + 1.55, 1.38, 0.34, 0.24, 0.1, '#ffe0b0');
 q.lamp(0.9, h + 1.5, 1.8, '#ffd9a0', 34, 20, {mesh: m});
 for (const e of [-1, 1]) for (const g of [-1, 1]) q.circ(e * 1.1, g * 1.1, 0.14);
};
// ---- furniture ----
const shelf = (k, x, z, ry, w, o = {}) => {
  const q = k.at(x, 0, z, ry),
   h = o.h || 1.8,
   n = o.n || 4,
   c = o.col || '#6a6e70';
  for (const e of [-1, 1]) for (const g of [-1, 1]) q.box(X.metal, c, (e * w) / 2, h / 2, g * 0.2, 0.035, h, 0.035);
  for (let j = 0; j < n; j++) {
   const y = 0.12 + (j * (h - 0.2)) / (n - 1);
   q.box(o.wood ? X.wood : X.metal, o.wood ? '#7a6448' : c, 0, y, 0, w, 0.03, 0.44);
   if (o.empty) continue;
   let u = -w / 2 + 0.1;
   while (u < w / 2 - 0.15) {
    const t = R();
    if (t < 0.45) {
     u += 0.12 + R() * 0.3;
     continue;
    }
    const s = 0.07 + R() * 0.1;
    if (t < 0.7) q.cyl(X.gloss, pk(GOODS), u, y + 0.09, (R() - 0.5) * 0.2, 0.045, 0.045, 0.14, 0, 0, 0, 8);
    else if (t < 0.9) q.cb(X.cloth, pk(GOODS), u + s / 2, y + 0.02 + s * 0.7, (R() - 0.5) * 0.15, s, s * 1.4, 0.16, 0.006, 0, (R() - 0.5) * 0.4);
    else (cardbox(q, u + 0.2, y + 0.015, 0, 0.7), (u += 0.3));
    u += s + 0.03;
   }
  }
  q.col(-w / 2, -0.24, w / 2, 0.24, {tall: h > 1.7});
 },
 GOODS = ['#7a2f26', '#3f5e6c', '#8d7a42', '#55694a', '#8b8577', '#5c4a38', '#b5ac94', '#33414f'];
/** every table and counter top, for things that are laid on them later */
export const TOPS = [];
const top_ = (q, y, w, d) => TOPS.push({x: q.wx(0, 0), z: q.wz(0, 0), y: q.y + y, yaw: q.yaw, w, d, s: -q.wz(0, 0)});
const table = (k, x, z, ry, w = 1.2, d = 0.75, o = {}) => {
 const q = k.at(x, 0, z, ry);
 top_(q, 0.767, w, d);
 q.cb(X.wood, o.col || '#6e5338', 0, 0.74, 0, w, 0.05, d, 0.012);
 for (const e of [-1, 1])
  for (const g of [-1, 1]) q.box(o.metal ? X.metal : X.wood, o.metal ? '#4a4e50' : '#5c452e', e * (w / 2 - 0.07), 0.36, g * (d / 2 - 0.07), 0.055, 0.72, 0.055);
 if (o.clutter !== 0)
  for (let i = 0; i < 3; i++) q.cyl(X.gloss, pk(GOODS), rr(-w / 2 + 0.1, w / 2 - 0.1), 0.82, rr(-d / 3, d / 3), 0.04, 0.035, 0.11, 0, 0, 0, 8);
 q.col(-w / 2, -d / 2, w / 2, d / 2, {tall: false});
};
const chair = (k, x, z, ry, o = {}) => {
 const q = k.at(x, 0, z, ry),
  fl = o.down ?? R() < 0.25;
 if (fl) {
  q.cb(X.wood, '#5f4630', 0, 0.22, 0, 0.42, 0.42, 0.04, 0.01);
  q.cb(X.wood, '#5f4630', 0, 0.03, 0.24, 0.42, 0.04, 0.46, 0.01);
  for (const e of [-0.18, 0.18]) q.box(X.wood, '#50392a', e, 0.4, -0.2, 0.04, 0.04, 0.44);
 } else {
  q.cb(X.wood, '#5f4630', 0, 0.45, 0, 0.42, 0.04, 0.42, 0.01);
  q.cb(X.wood, '#5f4630', 0, 0.8, -0.2, 0.42, 0.35, 0.03, 0.01);
  for (const e of [-0.18, 0.18]) {
   q.box(X.wood, '#50392a', e, 0.23, 0.18, 0.04, 0.44, 0.04);
   q.box(X.wood, '#50392a', e, 0.48, -0.19, 0.04, 0.96, 0.04);
  }
 }
};
const counter = (k, x, z, ry, w, o = {}) => {
 const q = k.at(x, 0, z, ry);
 top_(q, 1.012, w, 0.64);
 q.box(o.mat || X.wood, o.col || '#6b5138', 0, 0.48, 0, w, 0.96, 0.6);
 q.cb(X.gloss, o.top || '#3b3733', 0, 0.985, 0, w + 0.06, 0.05, 0.68, 0.015);
 for (let i = 0; i < w / 0.6 - 1; i++) q.box(X.plain, '#241a12', -w / 2 + 0.6 * (i + 1), 0.48, 0.302, 0.012, 0.9, 0.004);
 if (o.till) {
  q.cb(X.gloss, '#33373a', o.till === 1 ? 0 : o.till, 1.1, -0.05, 0.38, 0.2, 0.4, 0.03);
  q.sign('screen', o.till === 1 ? 0 : o.till, 1.32, -0.1, 0.26, 0.18, {ry: PI});
 }
 q.col(-w / 2, -0.32, w / 2, 0.32, {tall: false});
};
const bench2 = (k, x, z, ry, w = 2.4) => {
 const q = k.at(x, 0, z, ry);
 q.cb(X.wood, '#6d5238', 0, 0.92, 0, w, 0.09, 0.75, 0.015);
 for (const e of [-1, 1]) for (const g of [-0.28, 0.28]) q.box(X.metal, '#4b5256', e * (w / 2 - 0.1), 0.44, g, 0.08, 0.88, 0.08);
 q.box(X.wood, '#5c452e', 0, 0.3, 0, w - 0.2, 0.04, 0.6);
 q.box(X.wood, '#7b6446', 0, 1.65, -0.4, w, 1, 0.03);
 q.cb(X.metal, '#3d5a6a', w / 2 - 0.35, 1.05, 0.2, 0.16, 0.18, 0.3, 0.03);
 q.cyl(X.chrome, '#8c8f91', w / 2 - 0.35, 1.08, 0.42, 0.02, 0.02, 0.24, PI2);
 for (let i = 0; i < 9; i++) {
  const u = -w / 2 + 0.2 + (i * (w - 0.4)) / 8,
   l = 0.16 + R() * 0.2;
  q.cb(X.chrome, '#85898b', u, 1.75 + R() * 0.12, -0.37, 0.028, l, 0.015, 0.005);
  q.cb(R() < 0.5 ? X.gloss : X.chrome, pk(['#8a2a1e', '#c0962e', '#6f7375']), u, 1.75 - l * 0.5, -0.37, 0.04, 0.1, 0.03, 0.01);
 }
 for (let i = 0; i < 6; i++) q.cyl(X.gloss, pk(GOODS), -w / 2 + 0.2 + R() * (w * 0.55), 1.02, -0.2 + R() * 0.15, 0.05, 0.05, 0.12);
 q.cb(X.chrome, '#7a7d7f', -0.2, 0.98, 0.15, 0.3, 0.03, 0.05, 0.01, 0, 0.4);
 q.cb(X.cloth, '#5a3630', 0.15, 0.98, 0.1, 0.3, 0.03, 0.22, 0.01, 0, 0.7);
 for (let i = 0; i < 3; i++) cardbox(q, -w / 2 + 0.4 + i * 0.6, 0.32, 0, 0.8);
 q.col(-w / 2, -0.4, w / 2, 0.38, {tall: false});
};
const engine = (k, x, z) => {
 const q = k.at(x, 0, z, R() * 6);
 for (const e of [-1, 1]) {
  q.bar(X.metal, '#a8842a', e * 0.5, 0.05, -0.6, e * 0.45, 0.05, 0.8, 0.035);
 }
 q.bar(X.metal, '#a8842a', 0, 0.05, -0.6, 0, 1.9, -0.55, 0.05);
 q.bar(X.metal, '#a8842a', 0, 1.9, -0.55, 0, 2.05, 0.6, 0.045);
 q.bar(X.chrome, '#707476', 0, 2.05, 0.55, 0, 1.35, 0.55, 0.012);
 q.cb(X.metal, '#5a5d5f', 0, 1.05, 0.55, 0.5, 0.45, 0.62, 0.05);
 q.cb(X.metal, '#3f4245', 0, 1.35, 0.55, 0.38, 0.16, 0.5, 0.04);
 for (let i = 0; i < 4; i++) q.cyl(X.metal, '#6b4a34', 0.3, 1.15, 0.34 + i * 0.14, 0.03, 0.03, 0.22, 0, 0, 0.8, 6);
 q.cyl(X.chrome, '#77797b', 0, 1, 0.88, 0.12, 0.12, 0.05, PI2);
 q.circ(0, 0.3, 0.55, {tall: false});
};
const sofa = (k, x, z, ry, c = '#5a4a40') => {
 const q = k.at(x, 0, z, ry);
 q.cb(X.cloth, c, 0, 0.27, 0, 1.9, 0.3, 0.8, 0.06);
 q.cb(X.cloth, c, 0, 0.65, -0.33, 1.9, 0.6, 0.2, 0.08);
 for (const e of [-1, 1]) q.cb(X.cloth, c, e * 0.88, 0.45, 0, 0.2, 0.45, 0.8, 0.07);
 for (const e of [-0.42, 0.42]) q.cb(X.cloth, c, e, 0.45, 0.06, 0.8, 0.16, 0.62, 0.06);
 q.col(-0.95, -0.42, 0.95, 0.42, {tall: false});
};
const stove = (k, x, z, ry) => {
 const q = k.at(x, 0, z, ry);
 q.cb(X.metal, '#2b2c2d', 0, 0.5, 0, 0.6, 0.75, 0.55, 0.04);
 q.cb(X.metal, '#37383a', 0, 0.45, 0.28, 0.36, 0.36, 0.03, 0.02);
 q.cyl(X.metal, '#2b2c2d', 0, 1.9, -0.1, 0.075, 0.075, 2.1, 0, 0, 0, 10);
 for (const e of [-0.22, 0.22]) q.box(X.metal, '#2b2c2d', e, 0.07, 0, 0.05, 0.14, 0.4);
 q.box(X.lit, '#ffffff', 0, 0.45, 0.299, 0.001, 0.001, 0.001);
 q.col(-0.32, -0.3, 0.32, 0.3, {tall: false});
};
const sink = (k, x, z, ry) => {
 const q = k.at(x, 0, z, ry);
 q.cb(X.gloss, '#c9c6ba', 0, 0.82, 0, 0.5, 0.16, 0.42, 0.05);
 q.cyl(X.gloss, '#c9c6ba', 0, 0.4, -0.05, 0.08, 0.07, 0.75);
 q.bar(X.chrome, '#9a9da0', 0, 0.9, -0.16, 0, 1.05, -0.08, 0.015);
 q.box(X.glass, '#3a4448', 0, 1.5, -0.2, 0.5, 0.7, 0.02);
 q.cb(X.gloss, '#c5c2b6', 0.75, 0.22, 0.02, 0.36, 0.42, 0.5, 0.08);
 q.cb(X.gloss, '#c5c2b6', 0.75, 0.6, -0.2, 0.4, 0.4, 0.18, 0.04);
 q.col(-0.25, -0.22, 1, 0.25, {tall: false});
};
const lampHang = (k, x, y, z, on, o = {}) => {
 k.bar(X.plain, '#151515', x, y + 0.5, z, x, y + 0.05, z, 0.008, 4);
 k.cyl(X.metal, '#39443c', x, y + 0.03, z, 0.2, 0.05, 0.12, 0, 0, 0, 12, false);
 if (on) {
  const m = glowBox(k, x, y - 0.02, z, 0.09, 0.07, 0.09, '#ffd29a');
  k.lamp(x, y - 0.15, z, o.c || '#ffc98a', o.i || 11, o.d || 10, {flick: o.flick, mesh: m});
 } else k.cyl(X.gloss, '#8c897c', x, y - 0.02, z, 0.04, 0.04, 0.07);
};
const lathe = p =>
 new V.LatheGeometry(
  p.map(q => new V.Vector2(...q)),
  24
 );
// a coat on a wire hanger: shoulders, a body that falls in folds, two sleeves hanging from the seams, a collar. x is along the rail
const coat_ = (len, seed) => {
 const P = [],
  I = [],
  n = 22,
  ring = (L, close) => {
   const i0 = P.length / 3;
   for (const q of L) P.push(...q);
   return i0;
  },
  tube = R_ => {
   const a = R_.map(r => ring(r));
   for (let j = 0; j < a.length - 1; j++)
    for (let i = 0; i < n; i++) {
     const p = a[j] + i,
      q = a[j] + ((i + 1) % n),
      r = a[j + 1] + i,
      s = a[j + 1] + ((i + 1) % n);
     I.push(p, q, r, q, s, r);
    }
  };
 // [down from the rail, half width, half depth]
 const B = [
  [0.1, 0.055, 0.05],
  [0.115, 0.075, 0.055],
  [0.15, 0.15, 0.062],
  [0.19, 0.205, 0.07],
  [0.25, 0.222, 0.078],
  [0.4, 0.225, 0.085],
  [0.6, 0.228, 0.088],
  [0.1 + len * 0.92, 0.24, 0.092],
  [0.1 + len, 0.238, 0.09],
  [0.1 + len - 0.02, 0.215, 0.07]
 ];
 tube(
  B.map(([y, w, d], j) =>
   Array.from({length: n}, (_, i) => {
    const a = (i / n) * PI * 2,
     f = 1 + (j > 4 ? (0.13 * (j - 4)) / 5 : 0.0) * sin(a * 7 + seed * 2.1 + y * 2.5),
     c = cos(a),
     s = sin(a);
    return [
     s * d * f * (abs(s) > 0.96 && s < 0 ? 0.8 : 1),
     -y + (j < 4 ? -0.0 : 0.008 * sin(a * 3 + seed)),
     Math.sign(c) * Math.pow(abs(c), 0.75) * w * (j > 4 ? 1 + 0.02 * sin(a * 5 + seed) : 1)
    ];
   })
  )
 );
 for (const e of [-1, 1]) {
  const S = [
   [0.165, 0.185, 0.05, 0.03],
   [0.2, 0.222, 0.062, 0.04],
   [0.3, 0.25, 0.062, 0.052],
   [0.44, 0.262, 0.056, 0.05],
   [0.56, 0.262, 0.05, 0.047],
   [0.68, 0.258, 0.047, 0.044],
   [0.7, 0.257, 0.046, 0.043],
   [0.69, 0.257, 0.034, 0.032]
  ];
  tube(
   S.map(([y, z, dx, dz], j) =>
    Array.from({length: n}, (_, i) => {
     const a = ((-e * i) / n) * PI * 2 * -1 * e,
      w = 1 + 0.1 * sin(y * 38 + a * 2 + seed) * (j > 1 ? 1 : 0);
     return [sin(a) * dx * w + 0.012 * sin(y * 6 + seed), -y, e * z + cos(a) * dz * w];
    })
   )
  );
 }
 const g = new V.BufferGeometry();
 g.setAttribute('position', new V.Float32BufferAttribute(P, 3));
 g.setIndex(I);
 g.setAttribute(
  'uv',
  new V.Float32BufferAttribute(
   new Float32Array((P.length / 3) * 2).map((_, i) => (i % 2 ? P[(i >> 1) * 3 + 1] : P[(i >> 1) * 3] + P[(i >> 1) * 3 + 2])),
   2
  )
 );
 g.computeVertexNormals();
 return g;
};
const jacket = (k, x, y, z, ry, c, len, seed) => {
 const q = k.at(x, y, z, ry);
 q.geo(X.cloth, c, coat_(len, seed), 0, 0, 0);
 // the hanger's hook over the rail, its shoulders, a zip and two pockets
 q.bar(X.chrome, '#8a8d8f', 0, -0.02, 0, 0, -0.11, 0, 0.004, 6);
 q.geo(X.chrome, '#8a8d8f', new V.TorusGeometry(0.026, 0.0035, 6, 14, PI * 1.3), 0, 0.005, 0, 0, PI2, 0);
 q.cb(X.cloth, c, 0.0, -0.115, 0, 0.105, 0.05, 0.15, 0.02);
 q.cb(X.metal, '#6f6a5c', 0.092, -0.16 - len * 0.42, 0.012, 0.006, len * 0.74, 0.012, 0.002);
 for (const e of [-1, 1]) q.cb(X.cloth, c, 0.09, -0.1 - len * 0.68, e * 0.115, 0.02, 0.15, 0.12, 0.008);
};
const tubeL = (k, x, y, z, ry, on, o = {}) => {
 const q = k.at(x, y, z, ry);
 q.box(X.metal, '#a3a59c', 0, 0.06, 0, 0.16, 0.05, 1.4);
 if (on) {
  const m = glowBox(q, 0, 0, 0, 0.07, 0.05, 1.25, '#d3e2d6');
  q.lamp(0, -0.25, 0, '#c4d8c8', o.i || 13, o.d || 13, {flick: o.flick, mesh: m});
 } else q.box(X.gloss, '#8d9088', 0, 0, 0, 0.07, 0.05, 1.25);
};
// ---- things you can use. Each stands with its back to -z; you use it from +z ----
export const I = {
 locker(k, x, z, ry, o = {}) {
  const q = k.at(x, 0, z, ry),
   c = o.col || pk(['#5a6a62', '#56646e', '#6d6a5a']);
  q.box(X.metal, c, 0, 0.95, -0.24, 0.46, 1.86, 0.02);
  for (const e of [-1, 1]) q.box(X.metal, c, e * 0.23, 0.95, 0, 0.02, 1.86, 0.48);
  for (const y of [0.03, 0.9, 1.45, 1.87]) q.box(X.metal, c, 0, y, 0, 0.46, 0.02, 0.48);
  q.cb(X.cloth, pk(GOODS), 0.03, 0.12, -0.02, 0.3, 0.18, 0.3, 0.03);
  q.cb(X.cloth, pk(GOODS), 0, 1.53, -0.02, 0.26, 0.14, 0.26, 0.03);
  const m = mover(q, 'lk' + c, -0.23, 0, 0.245, 0, a => {
   a.cb(X.metal, c, 0.23, 0.95, 0, 0.45, 1.84, 0.022, 0.006);
   for (let i = 0; i < 5; i++) a.box(X.plain, '#0c0d0d', 0.23, 1.6 - i * 0.04, 0.012, 0.24, 0.012, 0.004);
   a.cb(X.chrome, '#8a8d8e', 0.39, 1, 0.022, 0.03, 0.14, 0.025, 0.006);
  });
  q.col(-0.24, -0.25, 0.24, 0.25);
  return use(q, 'locker', 0, 0.45, 1, 1.3, t => {
   m.rotation.y = -t * 1.9;
  });
 },
 fridge(k, x, z, ry) {
  const q = k.at(x, 0, z, ry),
   c = '#c6c4b8';
  q.box(X.metal, c, 0, 0.88, -0.31, 0.68, 1.72, 0.05);
  for (const e of [-1, 1]) q.box(X.metal, c, e * 0.32, 0.88, 0, 0.05, 1.72, 0.62);
  for (const y of [0.05, 1.72]) q.box(X.metal, c, 0, y, 0, 0.68, 0.06, 0.62);
  for (const y of [0.55, 0.95, 1.3]) {
   q.box(X.chrome, '#8a8f90', 0, y, 0, 0.58, 0.012, 0.5);
   for (let i = 0; i < 3; i++) q.cyl(X.gloss, pk(GOODS), -0.2 + i * 0.18, y + 0.09, (R() - 0.5) * 0.2, 0.04, 0.035, 0.16, 0, 0, 0, 8);
  }
  const m = mover(q, 'fr', -0.34, 0, 0.315, 0, a => {
   a.cb(X.metal, c, 0.34, 0.62, 0.03, 0.68, 1.12, 0.07, 0.025);
   a.cb(X.metal, c, 0.34, 1.47, 0.03, 0.68, 0.5, 0.07, 0.025);
   for (const y of [1, 1.32]) a.cb(X.chrome, '#8a8d8e', 0.62, y, 0.09, 0.03, 0.2, 0.04, 0.01);
  });
  q.col(-0.35, -0.33, 0.35, 0.33);
  return use(q, 'fridge', 0, 0.6, 1, 1.4, t => {
   m.rotation.y = -t * 1.8;
  });
 },
 drawer(k, x, z, ry, o = {}) {
  const q = k.at(x, 0, z, ry),
   c = o.metal ? '#6d7371' : pk(['#6b5138', '#5c452e', '#7a6448']),
   mt = o.metal ? X.metal : X.wood;
  q.box(mt, c, 0, 0.4, -0.23, 0.84, 0.8, 0.02);
  for (const e of [-1, 1]) q.box(mt, c, e * 0.42, 0.4, 0, 0.03, 0.8, 0.48);
  q.cb(mt, c, 0, 0.815, 0, 0.9, 0.04, 0.52, 0.01);
  q.box(mt, c, 0, 0.04, 0, 0.84, 0.08, 0.46);
  for (const y of [0.2, 0.42]) q.cb(mt, c, 0, y, 0.235, 0.79, 0.19, 0.025, 0.008);
  for (const y of [0.2, 0.42]) q.cb(X.chrome, '#7d7a6a', 0, y, 0.26, 0.14, 0.02, 0.02, 0.006);
  const m = mover(q, 'dr' + c, 0, 0.65, 0.02, 0, a => {
   a.cb(mt, c, 0, 0, 0.215, 0.79, 0.2, 0.025, 0.008);
   a.cb(X.chrome, '#7d7a6a', 0, 0, 0.24, 0.14, 0.02, 0.02, 0.006);
   a.box(mt, '#4a3a29', 0, -0.08, 0, 0.74, 0.012, 0.42);
   for (const e of [-0.37, 0.37]) a.box(mt, '#4a3a29', e, -0.02, 0, 0.012, 0.13, 0.42);
   a.box(mt, '#4a3a29', 0, -0.02, -0.2, 0.74, 0.13, 0.012);
   a.cb(X.cloth, '#8b8577', 0.12, -0.05, 0.05, 0.2, 0.05, 0.16, 0.01);
  });
  if (o.top) k.at(x, 0, z, ry).cyl(X.gloss, pk(GOODS), 0.2, 0.92, 0, 0.05, 0.04, 0.18);
  q.col(-0.44, -0.26, 0.44, 0.26, {tall: false});
  return use(q, 'drawer', 0, 0.5, 0.65, 1.4, t => {
   m.position.z = t * 0.36;
  });
 },
 crate(k, x, z, ry, o = {}) {
  const q = k.at(x, 0, z, ry),
   c = o.col || '#6b6a44';
  for (const e of [-1, 1]) {
   q.box(X.wood, c, 0, 0.24, e * 0.26, 0.95, 0.44, 0.035);
   q.box(X.wood, c, e * 0.46, 0.24, 0, 0.035, 0.44, 0.5);
  }
  q.box(X.wood, c, 0, 0.03, 0, 0.92, 0.04, 0.5);
  for (const e of [-0.38, 0.38]) q.cb(X.metal, '#3f4438', e, 0.24, 0.285, 0.06, 0.46, 0.02, 0.005);
  q.cb(X.cloth, '#59503c', 0, 0.16, 0, 0.8, 0.14, 0.42, 0.04);
  for (let i = 0; i < 4; i++) q.cyl(X.gloss, pk(GOODS), -0.3 + i * 0.2, 0.28, (R() - 0.5) * 0.2, 0.05, 0.05, 0.13, 0, 0, 0, 8);
  const m = mover(q, 'cr' + c, 0, 0.465, -0.28, 0, a => {
   a.cb(X.wood, c, 0, 0.03, 0.28, 0.99, 0.06, 0.58, 0.01);
   for (const e of [-0.38, 0.38]) a.cb(X.metal, '#3f4438', e, 0.032, 0.28, 0.06, 0.066, 0.59, 0.005);
   a.cb(X.chrome, '#7a7d70', 0, 0, 0.575, 0.1, 0.09, 0.02, 0.005);
  });
  q.col(-0.48, -0.29, 0.48, 0.29, {tall: false});
  return use(q, 'crate', 0, 0.5, 0.4, 1.4, t => {
   m.rotation.x = -t * 1.75;
  });
 },
 medbox(k, x, z, ry, o = {}) {
  const q = k.at(x, o.y ?? 1.45, z, ry),
   c = '#d5d2c6';
  q.box(X.metal, c, 0, 0, -0.08, 0.44, 0.52, 0.02);
  for (const e of [-1, 1]) {
   q.box(X.metal, c, e * 0.22, 0, 0, 0.02, 0.52, 0.16);
   q.box(X.metal, c, 0, e * 0.25, 0, 0.44, 0.02, 0.16);
  }
  q.box(X.metal, c, 0, 0, 0, 0.42, 0.012, 0.13);
  for (let i = 0; i < 4; i++) q.cyl(X.gloss, pk(['#b5612c', '#c9c6ba', '#5a7d8c']), -0.14 + i * 0.09, 0.065, -0.01, 0.028, 0.028, 0.1, 0, 0, 0, 8);
  q.cb(X.cloth, '#c9c4b2', -0.05, -0.17, 0, 0.22, 0.1, 0.1, 0.02);
  const m = mover(q, 'md', -0.22, 0, 0.085, 0, a => {
   a.cb(X.metal, c, 0.22, 0, 0, 0.43, 0.51, 0.02, 0.005);
   a.sign('cross', 0.22, 0, 0.013, 0.24, 0.24, {back: false});
  });
  return use(q, 'medbox', 0, 0.35, 0, 1.6, t => {
   m.rotation.y = -t * 2;
  });
 },
 gunsafe(k, x, z, ry) {
  const q = k.at(x, 0, z, ry),
   c = '#2f3b36';
  q.box(X.metal, c, 0, 0.8, -0.27, 0.8, 1.6, 0.05);
  for (const e of [-1, 1]) q.box(X.metal, c, e * 0.38, 0.8, 0, 0.06, 1.6, 0.55);
  for (const y of [0.04, 1.57]) q.box(X.metal, c, 0, y, 0, 0.8, 0.07, 0.55);
  q.box(X.cloth, '#4a2f2c', 0, 0.12, 0, 0.68, 0.06, 0.46);
  for (const e of [-0.18, 0, 0.18]) {
   q.cb(X.wood, '#5a3a24', e, 0.42, -0.12, 0.05, 0.42, 0.09, 0.015, -0.12);
   q.cyl(X.chrome, '#3d4042', e, 0.98, -0.2, 0.012, 0.012, 0.8, -0.05, 0, 0, 6);
  }
  const m = mover(q, 'gs', -0.4, 0, 0.28, 0, a => {
   a.cb(X.metal, c, 0.4, 0.8, 0.035, 0.8, 1.6, 0.08, 0.015);
   a.cyl(X.chrome, '#8e9294', 0.52, 0.95, 0.1, 0.035, 0.035, 0.08, PI2, 0, 0, 8);
   for (let i = 0; i < 3; i++) a.box(X.chrome, '#8e9294', 0.52, 0.95, 0.14, 0.26, 0.022, 0.022, 0, 0, (i * PI) / 3);
   a.cyl(X.chrome, '#a9a48e', 0.3, 0.95, 0.085, 0.05, 0.045, 0.05, PI2, 0, 0, 14);
  });
  q.col(-0.41, -0.3, 0.41, 0.33);
  return use(q, 'gunsafe', 0, 0.6, 1, 1.5, t => {
   m.rotation.y = -t * 1.8;
  });
 },
 vending(k, x, z, ry, o = {}) {
  const q = k.at(x, 0, z, ry),
   c = o.col || '#5c1f1a';
  q.box(X.metal, c, 0, 0.92, -0.36, 0.98, 1.82, 0.05);
  for (const e of [-1, 1]) q.box(X.metal, c, e * 0.47, 0.92, 0, 0.05, 1.82, 0.72);
  for (const y of [0.06, 1.8]) q.box(X.metal, c, 0, y, 0, 0.98, 0.08, 0.72);
  for (let j = 0; j < 5; j++) {
   const y = 0.42 + j * 0.27;
   q.box(X.chrome, '#6d7375', 0, y, -0.02, 0.86, 0.014, 0.5);
   for (let i = 0; i < 5; i++) if (R() < 0.4) q.cyl(X.gloss, pk(GOODS), -0.36 + i * 0.16, y + 0.09, 0.1, 0.04, 0.04, 0.16, 0, 0, 0, 8);
  }
  const m = mover(q, 'vd' + c, -0.49, 0, 0.36, 0, a => {
   a.cb(X.metal, c, 0.49, 0.92, 0.03, 0.98, 1.8, 0.05, 0.012);
   a.sign('vend', 0.49, 1.02, 0.058, 0.86, 1.45, {back: false});
  });
  if (o.on) {
   const g = glowBox(q, 0, 1.72, 0.43, 0.8, 0.1, 0.02, '#b9d6e0');
   q.lamp(0, 1.6, 1, '#b9d2e0', 7, 8, {flick: 0.7, mesh: g});
  }
  q.col(-0.5, -0.39, 0.5, 0.42);
  return use(q, 'vending', 0, 0.75, 1, 1.5, t => {
   m.rotation.y = -t * 1.7;
  });
 },
 toolbox(k, x, z, ry, o = {}) {
  const q = k.at(x, o.y || 0, z, ry),
   c = o.col || '#8a2a1e';
  q.cb(X.metal, c, 0, 0.09, 0, 0.5, 0.17, 0.24, 0.012);
  q.box(X.plain, '#101010', 0, 0.172, 0, 0.46, 0.01, 0.2);
  for (let i = 0; i < 4; i++) q.cb(X.chrome, '#85898b', -0.15 + i * 0.1, 0.185, (R() - 0.5) * 0.08, 0.02, 0.012, 0.16, 0.004, 0, (R() - 0.5) * 0.6);
  const m = mover(q, 'tb' + c, 0, 0.175, -0.12, 0, a => {
   a.cb(X.metal, c, 0, 0.035, 0.12, 0.5, 0.07, 0.24, 0.015);
   a.cb(X.chrome, '#77797a', 0, 0.085, 0.12, 0.2, 0.02, 0.03, 0.006);
   for (const e of [-0.09, 0.09]) a.box(X.chrome, '#77797a', e, 0.07, 0.12, 0.02, 0.04, 0.02);
  });
  return use(q, 'toolbox', 0, 0.35, 0.1, 1.5, t => {
   m.rotation.x = -t * 1.8;
  });
 },
 radio(k, x, z, ry, o = {}) {
  const q = k.at(x, o.y ?? 0.77, z, ry);
  q.cb(X.metal, '#4b5443', 0, 0.15, 0, 0.46, 0.28, 0.24, 0.015);
  q.cb(X.plain, '#15171a', -0.1, 0.16, 0.122, 0.2, 0.2, 0.01, 0.004);
  for (let i = 0; i < 5; i++) q.box(X.metal, '#3a3f36', -0.1, 0.09 + i * 0.035, 0.13, 0.18, 0.008, 0.006);
  q.sign('gauge', 0.13, 0.2, 0.127, 0.1, 0.1, {back: false});
  q.bar(X.chrome, '#85898b', 0.2, 0.28, -0.08, 0.3, 1.1, -0.12, 0.006, 4);
  q.cb(X.gloss, '#17191a', 0.34, 0.03, 0.12, 0.07, 0.05, 0.13, 0.015, 0, 0.4);
  const g = glowBox(q, 0.06, 0.08, 0.128, 0.03, 0.02, 0.01, '#ff5a3a'),
   m = mover(q, 'rk', 0.16, 0.09, 0.13, 0, a => {
    a.cyl(X.gloss, '#1a1a1a', 0, 0, 0.012, 0.025, 0.022, 0.025, PI2, 0, 0, 10);
    a.box(X.gloss, '#c9c6ba', 0, 0.014, 0.026, 0.004, 0.016, 0.003);
   });
  return use(q, 'radio', 0, 0.45, 0.15, 1.5, t => {
   m.rotation.z = -t * 4;
   g.material.color.setRGB(1 + t, 0.35 + t * 0.8, 0.23);
  });
 },
 bed(k, x, z, ry, o = {}) {
  const q = k.at(x, 0, z, ry),
   c = o.col || pk(['#5f6a58', '#6a4f44', '#55606e']);
  const fr = o.wood ? X.wood : X.metal,
   fc = o.wood ? '#5c452e' : '#565b5c';
  for (const e of [-1, 1]) {
   q.cb(fr, fc, 0, 0.55, e * 0.98, 0.92, o.wood ? 0.6 : 0.04, 0.05, 0.012);
   for (const g of [-1, 1]) q.box(fr, fc, g * 0.45, 0.4, e * 0.98, 0.05, 0.8, 0.05);
   q.box(fr, fc, e * 0.45, 0.32, 0, 0.04, 0.08, 1.95);
  }
  q.cb(X.cloth, '#a8a08c', 0, 0.44, 0, 0.88, 0.2, 1.9, 0.06);
  q.cb(X.cloth, '#b9b29e', 0, 0.59, -0.72, 0.6, 0.13, 0.36, 0.06, 0.08);
  const m = mover(q, 'bd' + c, 0, 0.555, 0.94, 0, a => {
   a.cb(X.cloth, c, 0, 0, -0.62, 0.94, 0.06, 1.25, 0.025);
   a.cb(X.cloth, c, 0, -0.13, -0.02, 0.92, 0.24, 0.04, 0.02);
   for (const e of [-1, 1]) a.cb(X.cloth, c, e * 0.465, -0.12, -0.6, 0.03, 0.22, 1.2, 0.012);
  });
  q.col(-0.47, -1, 0.47, 1, {tall: false});
  return use(q, 'bed', o.side || 0.75, 0, 0.5, 1.5, t => {
   m.scale.z = 1 - t * 0.72;
   m.position.y = t * 0.03;
  });
 },
 pump(k, x, z, ry, o = {}) {
  const q = k.at(x, o.y || 0, z, ry),
   mv = mover(q, 'nz', 0.36, 1.02, 0.02, 0, a => {
    a.cb(X.gloss, '#17191a', 0.02, 0.05, 0, 0.05, 0.2, 0.09, 0.02);
    a.bar(X.chrome, '#8a8d8e', 0.03, -0.02, 0, 0.09, -0.16, 0.0, 0.014);
    a.box(X.gloss, '#8a2416', 0.05, 0.05, 0.0, 0.02, 0.12, 0.03);
   });
  return use(
   q,
   'pump',
   0,
   o.z ?? 0.75,
   1,
   1.6,
   t => {
    mv.position.set(t * 0.12, t * 0.18, t * 0.35);
    mv.rotation.z = t * 0.7;
   },
   {fuel: o.fuel ?? 12, brk: o.brk || null}
  );
 },
 door(k, x, z, ry, o = {}) {
  const q = k.at(x, 0, z, ry),
   w = o.w || 0.95,
   h = o.h || 2.08,
   c = o.col || pk(['#5e4a36', '#4c5a4c', '#6a3a2c', '#56616a']),
   mt = o.metal ? X.metal : X.wood,
   m = mover(q, 'do' + c + w + h + (o.metal || 0) + (o.glass || 0), -w / 2, 0, 0, 0, a => {
    if (o.glass) {
     a.cb(X.metal, c, w / 2, 0.45, 0, w, 0.9, 0.045, 0.008);
     a.cb(X.metal, c, w / 2, h - 0.08, 0, w, 0.16, 0.045, 0.008);
     for (const e of [0.05, w - 0.05]) a.cb(X.metal, c, e, h / 2, 0, 0.1, h, 0.045, 0.008);
     a.box(X.pane, '#fff', w / 2, 1.4, 0, w - 0.2, 1, 0.01);
    } else {
     a.cb(mt, c, w / 2, h / 2, 0, w, h, 0.045, 0.008);
     for (const y of [0.5, 1.5]) for (const e of [-1, 1]) a.cb(mt, c, w / 2, y, e * 0.024, w - 0.26, y < 1 ? 0.65 : 0.85, 0.012, 0.005);
    }
    for (const e of [-1, 1]) {
     a.cb(X.chrome, '#8b8570', w - 0.1, 1.02, e * 0.055, 0.12, 0.025, 0.025, 0.008);
     a.cb(X.chrome, '#8b8570', w - 0.07, 1.02, e * 0.03, 0.05, 0.16, 0.015, 0.004);
    }
   });
  const cl = q.col(-w / 2, -0.08, w / 2, 0.08, {tall: !o.glass});
  return use(
   q,
   'door',
   0,
   0,
   1,
   1.7,
   t => {
    m.rotation.y = (o.dir || 1) * t * 1.65;
    cl.off = t > 0.5;
   },
   {c: cl}
  );
 }
};
// ---- walls with real holes in them ----
function deco(q, o, t, trim) {
 const {w, y, h} = o,
  k = o.kind || 'win',
  z = -t * 0.55,
  F = (a, b, c, d, e) => q.box(X.wood, trim, a, b, z, c < 0.1 ? c * 1.9 : c, d < 0.1 ? d * 1.9 : d, (e || 0.07) * 1.6);
 if (k === 'gap') return;
 if (k === 'roller') {
  const n = q.at(0, 0, 0);
  n.box(X.metal, '#3c4245', 0, y + h + 0.18, -t - 0.2, w + 0.3, 0.42, 0.42);
  const s = o.shut ?? 0.3;
  if (s > 0) n.box(X.corr, o.col || '#7f868a', 0, y + h - (h * s) / 2, -t - 0.06, w - 0.02, h * s, 0.04, 0, 0, PI2 * 0);
  n.cb(X.metal, '#3c4245', 0, y + h - h * s, -t - 0.06, w, 0.09, 0.07, 0.02);
  for (const e of [-1, 1]) n.box(X.metal, '#3c4245', (e * w) / 2, y + h / 2, -t - 0.05, 0.1, h, 0.12);
  return;
 }
 if (k === 'door') {
  for (const e of [-1, 1]) F(e * (w / 2 - 0.035), y + h / 2, 0.07, h, 0.13);
  F(0, y + h - 0.035, w, 0.07, 0.13);
  q.box(X.conc, '#a8a298', 0, y - 0.03 + 0.05, -t / 2 + 0.1, w + 0.1, 0.06, t + 0.3);
  for (const e of [-1, 1]) q.cb(X.wood, trim, e * (w / 2 + 0.1), y + h / 2 + 0.02, 0.03, 0.24, h, 0.14, 0.04);
  q.cb(X.wood, trim, 0, y + h + 0.14, 0.05, w + 0.6, 0.3, 0.2, 0.05, 0, 0, (R() - 0.5) * 0.05);
  if (o.leaf !== false) {
   const p = o.metal,
    c = o.col,
    it = I.door(q, 0, z, 0, {w: w - 0.15, h: h - 0.08, metal: p, glass: o.glass, col: c, dir: o.dir});
   if (o.ajar) (it.open(1), (it.ajar = true));
  }
  return;
 }
 // window: frame, sill, bars, then what is left of the glass
 for (const e of [-1, 1]) F(e * (w / 2 - 0.03), y + h / 2, 0.06, h);
 F(0, y + h - 0.03, w, 0.06);
 F(0, y + 0.03, w, 0.06);
 q.cb(X.conc, '#b3ada0', 0, y - 0.08, 0.05, w + 0.34, 0.17, 0.38, 0.04);
 q.cb(X.wood, trim, 0, y + h + 0.1, 0.05, w + 0.4, 0.24, 0.16, 0.04, 0, 0, (R() - 0.5) * 0.05);
 if (w > 1 && k !== 'shop') for (let i = 1; i < Math.round(w / 0.8); i++) F(-w / 2 + (i * w) / Math.round(w / 0.8), y + h / 2, 0.045, h);
 if (h > 1.1 && k !== 'shop') F(0, y + h * 0.68, w, 0.04);
 if (k === 'shop' && w > 1.7)
  for (let i = 1; i < Math.round(w / 1.5); i++) q.box(X.metal, trim, -w / 2 + (i * w) / Math.round(w / 1.5), y + h / 2, z, 0.06, h, 0.08);
 if (k === 'board' || (k === 'shop' && o.board)) {
  for (let i = 0; i < h / 0.26; i++)
   if (R() < 0.88)
    q.box(
     X.wood,
     pk(['#8a7352', '#7b6547', '#9a8260']),
     (R() - 0.5) * 0.1,
     y + 0.14 + i * 0.26,
     0.03 + R() * 0.02,
     w + 0.2,
     0.2,
     0.025,
     0,
     0,
     (R() - 0.5) * 0.1
    );
 } else if (k === 'glass') {
  const mv = brk('pane', q.wx(0, z), q.wz(0, z), {y: q.y + y - 0.9, w: w - 0.1, h: h - 0.08, ax: abs(q.c) > 0.5, yc: 0.9 + h / 2});
 } else shards(q, 0, y, z, w, h, k === 'shop' ? 0.55 : 0.75);
}
function shards(q, x, y, z, w, h, f) {
 const n = Math.max(4, floor((w + h) * 3));
 for (let i = 0; i < n; i++) {
  if (R() > f) continue;
  const e = (R() * 4) | 0,
   a = 0.12 + R() * 0.3,
   b = 0.1 + R() * 0.35,
   u = (R() - 0.5) * (w - a),
   v = R() * (h - a),
   X0 = e < 2 ? u : (e === 2 ? -1 : 1) * (w / 2 - 0.05),
   Y0 = e === 0 ? 0.05 : e === 1 ? h - 0.05 : v,
   d = e === 0 ? [a * 0.5, b] : e === 1 ? [a * 0.4, -b] : e === 2 ? [b, a * 0.5] : [-b, a * 0.5],
   p2 = e < 2 ? [a, 0] : [0, a];
  const P = [
   [x + X0, y + Y0, z],
   [x + X0 + p2[0], y + Y0 + p2[1], z],
   [x + X0 + d[0], y + Y0 + d[1], z],
   [x + X0 + d[0] * 0.98, y + Y0 + d[1] * 0.98, z]
  ];
  q.quad(X.pane, '#fff', P);
 }
}
export function wall(k, mt, col, ax, az, bx, bz, h, ops = [], o = {}) {
 const L = hypot(bx - ax, bz - az),
  t = o.t || 0.24,
  y0 = o.y0 || 0,
  q = k.at(ax, 0, az, Math.atan2(-(bz - az), bx - ax), {uo: k.uo}),
  qi = q.in(),
  inn = o.in,
  trim = o.trim || '#5c5040',
  P = (a, b, c, d) => {
   if (b - a < 0.01 || d - c < 0.01) return;
   const m = (a + b) / 2,
    y = (c + d) / 2;
   if (inn) {
    q.box(mt, col, m, y, -t * 0.3, b - a, d - c, t * 0.6);
    qi.box(inn[0], inn[1], m, y, -t * 0.8, b - a, d - c, t * 0.4);
   } else q.box(mt, col, m, y, -t / 2, b - a, d - c, t);
  };
 ops = ops.map(p => ({...p, y: p.y ?? 0, h: p.h ?? (p.kind === 'door' ? 2.15 : 1.3)})).sort((a, b) => a.u - b.u);
 let u = 0;
 for (const p of ops) {
  const a = p.u - p.w / 2,
   b = p.u + p.w / 2;
  P(u, a, y0, h);
  if (a - u > 0.05) q.col(u, -t, a, 0);
  P(a, b, y0, p.y);
  P(a, b, p.y + p.h, h);
  if (p.y > 0.3) q.col(a, -t, b, 0, {tall: p.kind === 'board' || p.y > 1.5});
  deco(q.at(p.u, 0, 0), p, t, trim);
  u = b;
 }
 P(u, L, y0, h);
 if (L - u > 0.05) q.col(u, -t, L, 0);
 if (o.base)
  for (let v = 0, i = 0; i <= ops.length; i++) {
   const p = ops[i],
    e = p ? (p.y > 0.4 ? null : p.u - p.w / 2) : L;
   if (e === null) continue;
   if (e - v > 0.05) q.box(o.stone ? X.stone : X.conc, o.stone ? '#a8a090' : o.base, (v + e) / 2, 0.2, 0.02, e - v, 0.4, 0.06);
   v = p ? p.u + p.w / 2 : L;
  }
 return q;
}
// a building you can walk into. Front is z 0, it runs back to -d
export function house(k, o) {
 if (!k.wp && o.crook !== 0) k.crook(o.crook ?? 0.035, o.flare ?? 0.022, -o.d / 2, max(o.w, o.d) / 2);
 const {w, d, h, mt, col} = o,
  W = w / 2,
  inn = o.in || [X.plaster, '#a39a84'],
  fl = o.floor || [X.tile, '#8f8a7d'],
  opt = {in: inn, trim: o.trim, base: o.base};
 k.uo = R() * 9;
 const doors = [],
  add = (ops, ax, az, dx, dz) => {
   for (const p of ops || []) if (p.main) doors.push([ax + dx * p.u, az + dz * p.u, -dz, dx]);
  };
 wall(k, mt, o.fcol || col, -W, 0, W, 0, h, o.front, opt);
 wall(k, mt, col, W, 0, W, -d, h, o.right, opt);
 wall(k, mt, col, W, -d, -W, -d, h, o.back, opt);
 wall(k, mt, col, -W, -d, -W, 0, h, o.left, opt);
 add(o.front, -W, 0, 1, 0);
 add(o.right, W, 0, 0, -1);
 add(o.back, W, -d, -1, 0);
 add(o.left, -W, -d, 0, 1);
 const f = k.in();
 f.box(fl[0], fl[1], 0, -0.02, -d / 2, w - 0.3, 0.14, d - 0.3);
 if (o.ceil !== false) f.box(X.plaster, o.cc || '#8b8576', 0, h - 0.04, -d / 2, w - 0.3, 0.08, d - 0.3);
 else {
  for (let i = 0; i <= w / 2.4; i++)
   f.box(o.beam || X.wood, o.beam ? '#4d5255' : '#5c4730', -W + 0.3 + (i * (w - 0.6)) / floor(w / 2.4), h - 0.12, -d / 2, 0.14, 0.24, d - 0.3);
 }
 litter(f.at(0, 0.05, 0), -W + 0.5, -d + 0.5, W - 0.5, -0.5, floor(w * d * (o.dirt ?? 0.3)));
 // heavy corner posts and rough footing stones
 if (o.posts !== 0)
  for (const [a, b] of [
   [-W, 0],
   [W, 0],
   [W, -d],
   [-W, -d]
  ]) {
   const s = o.stone;
   if (s)
    for (let y = 0.18, i = 0; y < h; y += 0.36, i++)
     k.cb(X.stone, pk(['#9a9284', '#857c6e', '#aaa190']), a, y, b, i % 2 ? 0.56 : 0.44, 0.34, i % 2 ? 0.44 : 0.56, 0.06, 0, (R() - 0.5) * 0.08);
   else k.cb(o.pmt || X.wood, o.trim || '#5c5040', a, h / 2, b, 0.38, h + 0.1, 0.38, 0.06);
  }
 if (o.stone)
  for (const [ops, ax, az, dx, dz, L] of [
   [o.front, -W, 0, 1, 0, w],
   [o.right, W, 0, 0, -1, d],
   [o.back, W, -d, -1, 0, w],
   [o.left, -W, -d, 0, 1, d]
  ])
   for (let u = 0.3; u < L - 0.2;) {
    const g = 0.4 + R() * 0.5;
    if (!(ops || []).some(p => (p.y ?? 0) < 0.5 && abs(p.u - u - g / 2) < p.w / 2 + g / 2 + 0.1))
     k.cb(
      X.stone,
      pk(['#9a9284', '#857c6e', '#aaa190', '#746c60']),
      ax + dx * (u + g / 2) - dz * 0.06 * 0,
      0.2 + R() * 0.08,
      az + dz * (u + g / 2),
      dx ? g : 0.4,
      0.44 + R() * 0.16,
      dx ? 0.4 : g,
      0.08,
      0,
      (R() - 0.5) * 0.1
     );
    u += g;
   }
 const [x, z, nx, nz] = doors[0] || [0, 0, 0, 1],
  x0 = k.wx(-W, 0),
  z0 = k.wz(-W, 0),
  x1 = k.wx(W, -d),
  z1 = k.wz(W, -d),
  b = {
   x0: min(x0, x1),
   x1: max(x0, x1),
   z0: min(z0, z1),
   z1: max(z0, z1),
   y: k.y + h,
   name: o.name,
   floor: 0.05,
   out: {x: k.wx(x + nx * 1.25, z + nz * 1.25), z: k.wz(x + nx * 1.25, z + nz * 1.25)},
   in: {x: k.wx(x - nx * 1.25, z - nz * 1.25), z: k.wz(x - nx * 1.25, z - nz * 1.25)},
   id: o.id
  };
 if (o.bld !== false) BLD.push(b);
 roof(k, o);
 return f;
}
function roof(k, o) {
 const {w, d, h} = o,
  W = w / 2,
  r = o.roof || 'flat',
  rc = o.rc || '#6a6d6c',
  e = 0.35;
 if (r === 'flat') {
  k.box(X.conc, '#8a867c', 0, h + 0.06, -d / 2, w + 0.1, 0.14, d + 0.1);
  for (const [a, b, c, q] of [
   [0, -0.1, w + 0.1, 0.2],
   [0, -d + 0.1, w + 0.1, 0.2],
   [-W + 0.05, -d / 2, 0.2, d],
   [W - 0.05, -d / 2, 0.2, d]
  ])
   k.box(o.pm || o.mt, o.col, a, h + 0.38, b, c, 0.6, q);
  for (const [a, b, c, q] of [
   [0, -0.1, w + 0.24, 0.3],
   [0, -d + 0.1, w + 0.24, 0.3],
   [-W + 0.05, -d / 2, 0.3, d + 0.2],
   [W - 0.05, -d / 2, 0.3, d + 0.2]
  ]) {
   k.box(X.conc, '#a5a094', a, h + 0.72, b, c + 0.12, 0.17, q + 0.12);
   k.box(X.conc, '#958f82', a, h + 0.12, b, c + 0.2, 0.14, q + 0.2);
  }
  if (o.clutter !== false) clutter(k.at(0, h + 0.13, 0), w, d);
 }
 if (r === 'gable') {
  const al = o.pitch || 0.5,
   rise = (d / 2 + e) * Math.tan(al) * 1,
   sl = (d / 2 + e) / cos(al);
  {
   const n = 7,
    A = W + e + 0.25,
    sag = x => -0.055 * rise * (1.6 - (x / A) ** 2 * 2.6) + (R() - 0.5) * 0.05,
    X_ = [],
    T = 0.16;
   for (let i = 0; i <= n; i++) {
    const x = -A + (i * 2 * A) / n;
    X_.push([x, sag(x), (R() - 0.5) * 0.16, (R() - 0.5) * 0.16]);
   }
   const slab = (mt, c, up, th, z0, ext) => {
    for (let i = 0; i < n; i++)
     for (const s of [1, -1]) {
      const [a, b] = [X_[i], X_[i + 1]],
       yR = h + rise + 0.05 + up,
       D = d / 2 + e + 0.1 + ext,
       yE = h - 0.12 + up,
       P = (q, m, dy) => [
        q[0] * (1 + (ext > 0 ? 0.012 : 0)),
        lerp(yR + q[1], yE + q[m ? 2 : 2] * 0.5, m) + dy,
        -d / 2 + s * m * (D + (m ? q[s > 0 ? 2 : 3] : 0))
       ];
      const Q = (a, b, c1, d1) => k.quad(mt, c, s > 0 ? [a, b, c1, d1] : [b, a, d1, c1]);
      Q(P(a, 1, th), P(b, 1, th), P(b, 0, th), P(a, 0, th));
      Q(P(a, 0, 0), P(b, 0, 0), P(b, 1, 0), P(a, 1, 0));
      Q(P(a, 1, 0), P(b, 1, 0), P(b, 1, th), P(a, 1, th));
      if (i === 0) k.quad(mt, c, s > 0 ? [P(a, 0, 0), P(a, 1, 0), P(a, 1, th), P(a, 0, th)] : [P(a, 1, 0), P(a, 0, 0), P(a, 0, th), P(a, 1, th)]);
      if (i === n - 1) k.quad(mt, c, s > 0 ? [P(b, 1, 0), P(b, 0, 0), P(b, 0, th), P(b, 1, th)] : [P(b, 0, 0), P(b, 1, 0), P(b, 1, th), P(b, 0, th)]);
     }
   };
   slab(o.rm || X.corr, rc, 0, T, 0, 0);
   if (o.snow) slab(X.plain, '#dfe8ee', T, 0.34, 0, 0.14);
   for (let i = 0; i < n; i++)
    k.bar(
     X.wood,
     o.trim || '#5c5040',
     X_[i][0],
     h + rise + T + X_[i][1] + (o.snow ? 0.3 : 0),
     -d / 2,
     X_[i + 1][0],
     h + rise + T + X_[i + 1][1] + (o.snow ? 0.3 : 0),
     -d / 2,
     0.13,
     6
    );
   for (let i = 0; i <= n; i++)
    for (const s of [1, -1]) k.cb(X.wood, o.trim || '#5c5040', X_[i][0] * 0.97, h - 0.16, -d / 2 + s * (d / 2 + 0.2), 0.16, 0.2, 0.7, 0.03);
   if (o.snow)
    for (let i = 0; i < w * 2.2; i++) {
     const l = 0.15 + R() * 0.6;
     k.cyl(X.gloss, '#b9d3e2', -W + R() * w, h - 0.1 - l / 2, e + 0.05, 0.004, 0.05, l, 0, 0, 0, 5);
    }
  }
  for (const s of [1, -1]) {
   const x = s * (W - 0.02),
    g = (d / 2) * Math.tan(al);
   for (const i of [0, 1]) {
    const xx = x - i * s * 0.12;
    k.quad(
     o.gm || o.mt,
     o.col,
     s > 0 !== !!i
      ? [
         [xx, h - 0.01, 0],
         [xx, h - 0.01, -d],
         [xx, h + g, -d / 2],
         [xx, h + g, -d / 2]
        ]
      : [
         [xx, h - 0.01, -d],
         [xx, h - 0.01, 0],
         [xx, h + g, -d / 2],
         [xx, h + g, -d / 2]
        ]
    );
   }
   for (const m of [1, -1]) k.box(X.wood, o.trim || '#5c5040', s * (W + e - 0.02), h + rise / 2 - 0.1, -d / 2 + (m * (d / 2 + e)) / 2, 0.05, 0.22, sl, m * al);
  }
  for (const s of [0, 1]) {
   const z = s ? -d - e : e;
   k.cyl(X.metal, '#54595b', 0, h - 0.16, z, 0.07, 0.07, w + e * 2, 0, 0, PI2, 8);
   k.cyl(X.metal, '#54595b', W + 0.02, h / 2 - 0.1, s ? -d - 0.08 : 0.08, 0.045, 0.045, h - 0.1, 0, 0, 0, 7);
  }
  if (o.chim) {
   for (let i = 0; i < 5; i++)
    k.cb(
     X.brick,
     '#8c6a5c',
     W * 0.5 + i * i * 0.02,
     h + rise - 0.5 + i * 0.52,
     -d / 2 - 0.7,
     1 - i * 0.03,
     0.56,
     0.95 - i * 0.03,
     0.05,
     0,
     i * 0.05,
     -0.02 * i
    );
   k.cb(X.conc, '#8a867c', W * 0.5 + 0.4, h + rise + 2, -d / 2 - 0.7, 1.2, 0.2, 1.15, 0.05, 0, 0.2, -0.08);
   k.cyl(X.brick, '#7a4434', W * 0.5 + 0.4, h + rise + 2.35, -d / 2 - 0.7, 0.26, 0.2, 0.6, 0, 0, -0.1, 8);
  }
 }
 if (r === 'shed') {
  const al = 0.09;
  k.box(X.corr, rc, 0, h + 0.25, -d / 2, w + 0.8, 0.05, d + 1, al);
  k.box(X.metal, '#4a4d4e', 0, h + 0.36, 0.45, w + 0.8, 0.3, 0.05);
  for (const s of [1, -1]) k.box(X.corr, o.sc || rc, s * (W - 0.03), h + 0.18, -d / 2, 0.04, 0.6, d, al);
 }
}
const acUnit = q => {
 q.cb(X.metal, '#a9a698', 0, 0, 0.2, 0.8, 0.55, 0.34, 0.02);
 q.cyl(X.plain, '#101213', -0.14, 0, 0.375, 0.2, 0.2, 0.01, PI2, 0, 0, 14);
 for (let i = 0; i < 3; i++) q.box(X.metal, '#6f716c', -0.14, 0, 0.383, 0.4, 0.012, 0.008, 0, 0, (i * PI) / 3);
 for (const e of [-0.3, 0.3]) q.box(X.metal, '#4d5052', e, -0.33, 0.18, 0.04, 0.05, 0.36);
 q.bar(X.plain, '#c4c0b2', 0.32, 0.2, 0.05, 0.32, 1.1, 0.03, 0.02, 5);
};
const clutter = (k, w, d) => {
 const n = floor((w * d) / 45) + 1;
 for (let i = 0; i < n; i++) {
  const x = (R() - 0.5) * (w - 2.4),
   z = -1.4 - R() * (d - 2.8),
   t = R();
  if (t < 0.3) acUnit(k.at(x, 0.4, z, R() * 6));
  else if (t < 0.5) {
   k.cyl(X.metal, '#6d7072', x, 0.45, z, 0.16, 0.16, 0.9);
   k.cyl(X.metal, '#5a5d5f', x, 0.95, z, 0.26, 0.05, 0.16);
  } else if (t < 0.66) {
   k.bar(X.metal, '#55595b', x, 0, z, x, 2.6, z, 0.025, 5);
   for (let j = 0; j < 4; j++) k.bar(X.metal, '#55595b', x - 0.5 + j * 0.05, 1.6 + j * 0.3, z, x + 0.5 - j * 0.05, 1.6 + j * 0.3, z, 0.01, 4);
  } else if (t < 0.8) {
   k.cyl(X.wood, '#6a563e', x, 1.7, z, 0.8, 0.8, 1.5, 0, 0, 0, 14);
   k.cyl(X.metal, '#4d5153', x, 2.65, z, 0.9, 0.05, 0.4, 0, 0, 0, 14);
   for (const a of [0, 1, 2, 3]) k.box(X.metal, '#4d5153', x + cos(a * PI2 + 0.8) * 0.6, 0.5, z + sin(a * PI2 + 0.8) * 0.6, 0.07, 1, 0.07);
  } else k.cb(X.metal, '#7d8180', x, 0.35, z, 1.4, 0.7, 1, 0.03);
 }
};
// ---- blocks of flats: every window has depth; what is behind the glass varies ----
function face(q, w, y0, floors, fh, o) {
 const {mt, col, style = 'brick'} = o,
  cols = max(1, Math.round(w / (o.cw || 2.6))),
  cw = w / cols,
  ww = o.ww || 1.25,
  wh = o.wh || 1.45,
  sy = o.sy || 0.95,
  D = 0.2,
  fr = o.trim || '#8d897d',
  b0 = o.balc;
 q.uo = o.uo;
 for (let f = 0; f < floors; f++) {
  const y = y0 + f * fh,
   near_ = f < 3;
  q.box(mt, col, 0, y + sy / 2, -0.15, w, sy, 0.3, 0, 0, 0, 2 | (f ? 32 : 0));
  q.box(mt, col, 0, y + (sy + wh + fh) / 2, -0.15, w, fh - sy - wh, 0.3, 0, 0, 0, 2);
  for (let i = 0; i <= cols; i++) {
   const a = i ? i * cw - cw / 2 + ww / 2 - w / 2 : -w / 2,
    b = i < cols ? i * cw + cw / 2 - ww / 2 - w / 2 : w / 2;
   q.box(mt, col, (a + b) / 2, y + sy + wh / 2, -0.15, b - a, wh, 0.3, 0, 0, 0, 2 | 16 | 32);
  }
  if (o.band && f % o.band === 0) q.box(X.conc, '#aaa497', 0, y - 0.02, 0.05, w, 0.18, 0.12);
  for (let i = 0; i < cols; i++) {
   const x = -w / 2 + cw * (i + 0.5),
    yc = y + sy + wh / 2,
    t = R(),
    brkn = t < 0.24,
    brd = t > 0.9;
   if (brd && near_) {
    for (let j = 0; j < 5; j++) q.box(X.wood, '#8a7352', x, y + sy + 0.16 + j * 0.29, -0.02, ww + 0.1, 0.24, 0.03, 0, 0, (R() - 0.5) * 0.08);
   }
   q.quad(brkn ? X.plain : X.glass, brkn ? '#020203' : t < 0.4 ? '#4b463c' : t < 0.5 ? '#3a4a50' : '#12181c', [
    [x - ww / 2, y + sy, -D - (brkn ? 0.08 : 0)],
    [x + ww / 2, y + sy, -D - (brkn ? 0.08 : 0)],
    [x + ww / 2, y + sy + wh, -D - (brkn ? 0.08 : 0)],
    [x - ww / 2, y + sy + wh, -D - (brkn ? 0.08 : 0)]
   ]);
   if (near_ || f < 6) {
    const fz = -D + 0.02;
    q.box(X.wood, fr, x, yc, fz, 0.05, wh, 0.05, 0, 0, 0, 2);
    q.box(X.wood, fr, x, y + sy + wh * 0.7, fz, ww, 0.045, 0.045, 0, 0, 0, 2);
    for (const e of [-1, 1]) q.box(X.wood, fr, x + e * (ww / 2 - 0.03), yc, fz, 0.06, wh, 0.07, 0, 0, 0, 2);
   }
   if (!b0 || !b0(i, f)) q.box(X.conc, '#a8a295', x, y + sy - 0.05, 0.05, ww + 0.2, 0.09, 0.2, 0, 0, 0, 2);
   if (brkn && near_) shards(q, x, y + sy, -D, ww, wh, 0.6);
   if (o.lintel) q.box(X.conc, '#9d978a', x, y + sy + wh + 0.1, 0.01, ww + 0.3, 0.2, 0.06, 0, 0, 0, 2);
   if (b0 && b0(i, f)) {
    q.box(X.conc, '#989285', x, y - 0.02, 0.62, cw * 0.92, 0.16, 1.24);
    const s = R();
    if (o.solid) {
     q.box(X.plaster, o.bc || '#8d8a7c', x, y + 0.5, 1.2, cw * 0.92, 0.95, 0.07);
     for (const e of [-1, 1]) q.box(X.plaster, o.bc || '#8d8a7c', x + e * cw * 0.45, y + 0.5, 0.6, 0.07, 0.95, 1.2);
    } else {
     q.box(X.metal, '#3a3e3f', x, y + 1.02, 1.2, cw * 0.92, 0.05, 0.05);
     for (const e of [-1, 1]) q.box(X.metal, '#3a3e3f', x + e * cw * 0.45, y + 1.02, 0.6, 0.05, 0.05, 1.2);
     const nb = near_ ? 9 : 5;
     for (let j = 0; j <= nb; j++) q.box(X.metal, '#3a3e3f', x - cw * 0.46 + (j * cw * 0.92) / nb, y + 0.52, 1.2, 0.025, 1, 0.025);
    }
    if (s < 0.4) q.box(X.cloth, pk(GOODS), x + (R() - 0.5) * 0.6, y + 0.75, 1.25, 0.8, 0.8, 0.02, 0, 0, 0.03);
    else if (s < 0.6) cardbox(q, x + 0.4, y + 0.06, 0.8);
   } else if (R() < 0.09) acUnit(q.at(x + 0.1, y + sy - 0.42, 0));
  }
 }
}
// the top of a tower seen against the sky, and bays on its front. It has its own row of chances, so the rest of the town stays where it is
const tR = rng(41);
let crownN = 0;
function crown(k, o, H, y0, fh) {
 const r0 = R;
 R = tR;
 const {w, d, floors, mt, col} = o,
  u = (a, b) => a + (b - a) * R(),
  kind = o.top ?? crownN++ % 5,
  rust = '#4a3a30',
  n = max(3, Math.round(w / 2.6)),
  cw = w / n;
 if (kind === 0 || kind === 3) {
  // one or two storeys torn open: ragged walls with window holes, a tilted slab, bare steel
  const e = R() < 0.5 ? -1 : 1,
   up = kind ? 2 : 1;
  for (let f = 0; f < up; f++) {
   const y = H + f * fh,
    keep = 1 - 0.42 * f - u(0.12, 0.3);
   for (let i = 0; i < n; i++) {
    const t = (e > 0 ? i : n - 1 - i) / n;
    if (t > keep) continue;
    const x = -w / 2 + (i + 0.5) * cw,
     q = t > keep - 1 / n ? u(0.25, 0.6) : 1;
    for (const z of [-0.2, -d + 0.2]) {
     k.box(mt, col, x, y + 0.45 * q, z, cw, 0.9 * q, 0.34);
     if (q === 1) {
      k.box(mt, col, x - cw * 0.36, y + 1.7, z, cw * 0.28, 1.6, 0.34);
      k.box(mt, col, x + cw * 0.36, y + 1.7 - (R() < 0.3 ? 0.4 : 0), z, cw * 0.28, 1.6, 0.34);
      if (R() < 0.8) k.box(mt, col, x, y + 2.75, z, cw, 0.55, 0.34, 0, 0, R() < 0.2 ? u(-0.06, 0.06) : 0);
     } else k.box(mt, col, x - e * cw * 0.3, y + 1.1, z, cw * 0.36, u(0.6, 1.9), 0.34);
    }
   }
   k.box(mt, col, -e * (w / 2 - 0.17), y + fh / 2, -d / 2, 0.34, fh, d * u(0.75, 1));
   k.box(X.conc, '#6f6b63', (-e * w * (1 - keep)) / 2, y + fh - 0.1, -d / 2, w * keep, 0.26, d - 0.3, 0, 0, e * -0.012 * (f + 1));
   k.box(
    X.conc,
    '#6f6b63',
    e * (w / 2 - w * (1 - keep) * 0.62),
    y + fh * 0.42,
    -d / 2,
    w * (1 - keep) * 1.15,
    0.24,
    d * 0.72,
    u(-0.05, 0.05),
    0,
    -e * u(0.5, 0.72)
   );
   for (let i = 0; i < 9; i++) {
    const x = e * (w * keep - w / 2) + u(-0.3, 0.5) * e,
     z = -u(0.4, d - 0.5);
    k.bar(X.metal, rust, x - e * 0.5, y + fh - 0.1, z, x + e * u(0.5, 1.5), y + fh + u(-0.9, 0.5), z + u(-0.4, 0.4), 0.022, 4);
   }
  }
  for (let i = 0; i < 8; i++)
   k.box(
    i % 2 ? mt : X.conc,
    i % 2 ? col : '#7d786d',
    e * u(0.05, 0.45) * w,
    H + 0.35,
    -u(0.5, d - 0.6),
    u(0.4, 1.2),
    u(0.2, 0.6),
    u(0.4, 1),
    R(),
    R() * 6,
    R()
   );
 } else if (kind === 1) {
  const x = u(-0.28, 0.28) * w,
   z = -u(3, d * 0.6),
   r = u(1.15, 1.6);
  for (const a of [-1, 1])
   for (const b of [-1, 1]) k.bar(X.metal, '#3a3430', x + a * r * 0.8, H, z + b * r * 0.8, x + a * r * 0.62, H + 2.7, z + b * r * 0.62, 0.09, 5);
  for (const s of [-1, 1])
   k.bar(X.metal, '#3a3430', x - r * 0.76, H + (s > 0 ? 0.3 : 2.4), z + r * 0.72, x + r * 0.76, H + (s > 0 ? 2.4 : 0.3), z + r * 0.72, 0.04, 4);
  k.cyl(X.wood, '#5a4836', x, H + 4.1, z, r, r * 0.95, 2.9, 0, 0, 0, 18);
  k.cyl(X.metal, '#3f4448', x, H + 6, z, r * 1.08, 0.08, 1, 0, 0, 0, 18);
  for (const y of [3, 3.9, 4.8, 5.4]) k.cyl(X.metal, '#2a2522', x, H + y, z, r * 1.015, r * 1.015, 0.07, 0, 0, 0, 18);
  k.box(mt, col, -x * 0.9, H + 1.5, -d * 0.65, 3.2, 3, 2.6);
  k.box(X.conc, '#77736a', -x * 0.9, H + 3.05, -d * 0.65, 3.6, 0.16, 3);
 } else if (kind === 2) {
  k.box(mt, col, w * 0.18, H + 1.7, -d * 0.45, 4.2, 3.4, 4);
  k.box(X.conc, '#77736a', w * 0.18, H + 3.45, -d * 0.45, 4.6, 0.18, 4.4);
  const x = -w * 0.22,
   z = -d * 0.35,
   h = u(8, 12);
  for (const a of [0, 2.09, 4.19])
   k.bar(X.metal, '#4a2f28', x + Math.cos(a) * 0.45, H, z + Math.sin(a) * 0.45, x + Math.cos(a) * 0.1, H + h, z + Math.sin(a) * 0.1, 0.045, 4);
  for (let y = 0.8; y < h; y += 0.9) {
   const q = 0.45 - (0.35 * y) / h;
   for (const a of [0, 2.09, 4.19])
    k.bar(X.metal, '#4a2f28', x + Math.cos(a) * q, H + y, z + Math.sin(a) * q, x + Math.cos(a + 2.09) * q, H + y + 0.45, z + Math.sin(a + 2.09) * q, 0.022, 4);
  }
  for (const [a, b] of [
   [-0.45, -0.1],
   [0.3, -0.05],
   [-0.1, -0.95]
  ])
   k.bar(X.metal, '#26282a', x, H + h * 0.8, z, a * w, H + 0.3, b * d, 0.014, 3);
  for (const [y, s] of [
   [h * 0.55, 1],
   [h * 0.7, -1]
  ])
   k.cyl(X.metal, '#8b8f8e', x + s * 0.45, H + y, z + 0.1, 0.5, 0.12, 0.24, 1.2, 0, -s * 0.6, 12);
 } else {
  const L = w * u(0.62, 0.8),
   h = u(3, 4),
   yb = H + 1.5;
  for (let i = 0; i <= 5; i++) {
   const x = -L / 2 + (i * L) / 5;
   k.bar(X.metal, '#33302d', x, H, -0.7, x, yb + h, -0.5, 0.055, 5);
   k.bar(X.metal, '#33302d', x, yb + h * 0.6, -0.55, x, H, -2.6, 0.045, 4);
  }
  for (const y of [0, h * 0.5, h]) k.bar(X.metal, '#33302d', -L / 2, yb + y, -0.5, L / 2, yb + y, -0.5, 0.05, 4);
  const m = 9;
  for (let i = 0; i < m; i++)
   if (R() < 0.76)
    k.box(
     X.corr,
     pk(['#7a6a52', '#5a6468', '#6f4a38', '#85795f']),
     -L / 2 + ((i + 0.5) * L) / m,
     yb + h / 2 - (R() < 0.2 ? 0.5 : 0),
     -0.42,
     (L / m) * 0.97,
     h,
     0.05,
     0,
     0,
     R() < 0.22 ? u(-0.16, 0.16) : 0
    );
  for (let i = 0; i < 4; i++) k.bar(X.metal, '#33302d', -L * 0.4 + i * L * 0.27, yb + h, -0.5, -L * 0.4 + i * L * 0.27, yb + h + 0.35, 0.6, 0.025, 4);
 }
 // bays: two columns of windows step out of the wall and carry on over several floors
 if (!o.balc && !o.esc && floors > 5 && o.style !== 'flat') {
  const c = max(1, Math.round(w / (o.cw || 2.6))),
   q = w / c,
   cs = c > 5 ? [1, c - 2] : [c >> 1],
   f1 = floors - 1;
  for (const i of cs) {
   const x = -w / 2 + q * (i + 0.5),
    W = q * 0.8,
    B = y0 + fh + 0.35,
    T = y0 + f1 * fh + 0.2;
   k.box(X.conc, '#8f897c', x, B - 0.12, 0.45, W + 0.12, 0.24, 0.92);
   k.box(X.conc, '#8f897c', x, B - 0.4, 0.28, W * 0.6, 0.36, 0.5);
   for (let f = 1; f < f1; f++) {
    const y = y0 + f * fh + 0.35;
    k.box(mt, col, x, y + 0.4, 0.42, W, 0.8, 0.84);
    k.box(mt, col, x, y + fh - 0.24, 0.42, W, 0.48, 0.84);
    for (const e of [-1, 1]) k.box(mt, col, x + e * (W / 2 - 0.1), y + fh / 2, 0.42, 0.2, fh, 0.84);
    const t = R();
    k.box(X.glass, t < 0.25 ? '#030303' : t < 0.34 ? '#4b463c' : '#12181c', x, y + 1.64, 0.7, W - 0.4, fh - 1.28, 0.05);
    if (f < 5) {
     k.box(X.wood, '#8d897d', x, y + 1.64, 0.76, 0.06, fh - 1.28, 0.05);
     k.box(X.wood, '#8d897d', x, y + 2.05, 0.76, W - 0.4, 0.05, 0.05);
     k.box(X.conc, '#a39d90', x, y + 0.82, 0.5, W + 0.12, 0.08, 0.9);
    }
   }
   k.box(X.conc, '#8f897c', x, T + 0.2, 0.46, W + 0.2, 0.2, 1);
   k.box(X.metal, '#4a4d4c', x, T + 0.4, 0.36, W * 0.8, 0.22, 0.7);
  }
 }
 R = r0;
}
export function tower(k, o) {
 const {w, d, floors, fh = 2.95, mt, col} = o,
  y0 = o.y0 || 0,
  H = y0 + floors * fh,
  uo = R() * 9,
  a = {...o, uo};
 face(k.at(0, 0, 0), w, y0, floors, fh, a);
 const bl = (q, ww, win) => (win ? face(q, ww, y0, floors, fh, {...a, balc: null, cw: 3.6}) : q.box(mt, col, 0, (y0 + H) / 2, -0.15, ww, H - y0, 0.3));
 bl(k.at(w / 2, 0, -d / 2, PI2), d, o.rw ?? 1);
 bl(k.at(-w / 2, 0, -d / 2, -PI2), d, o.lw ?? 1);
 bl(k.at(0, 0, -d, PI), w, 0);
 k.box(X.plain, '#030303', 0, (y0 + H) / 2, -d / 2, w - 1.1, H - y0 - 0.1, d - 1.1);
 k.box(X.conc, '#7d7a71', 0, H + 0.05, -d / 2, w + 0.1, 0.14, d + 0.1);
 for (const [x, z, c, q] of [
  [0, -0.05, w + 0.3, 0.34],
  [0, -d + 0.05, w + 0.3, 0.34],
  [-w / 2 + 0.05, -d / 2, 0.34, d + 0.2],
  [w / 2 - 0.05, -d / 2, 0.34, d + 0.2]
 ]) {
  k.box(mt, col, x, H + 0.4, z, c - 0.1, 0.75, q - 0.1);
  k.box(X.conc, '#a39d90', x, H + 0.8, z, c, 0.1, q);
 }
 if (floors < 6) clutter(k.at(0, H + 0.12, 0), w, d);
 // more shape on the front: brackets under the roof edge, a ledge, corner piers, a broken parapet with its rubble
 {
  const br = max(3, Math.round(w / 1.5));
  for (let i = 0; i <= br; i++) k.box(X.conc, '#958f82', -w / 2 + 0.15 + (i * (w - 0.3)) / br, H - 0.16, 0.2, 0.16, 0.34, 0.36);
  k.box(X.conc, '#a39d90', 0, H + 0.05, 0.26, w + 0.24, 0.12, 0.5);
  if (floors > 2) k.box(X.conc, '#958f82', 0, y0 + fh * (floors - 1) - 0.12, 0.09, w + 0.12, 0.14, 0.24);
  if (floors < 7 && uo > 3)
   for (const e of [-1, 1])
    for (let y = y0 + 0.3, i = 0; y < H - 0.5; y += 0.62, i++)
     k.box(X.conc, i % 2 ? '#8d877a' : '#9a9487', e * (w / 2 - 0.2), y, 0.06, i % 2 ? 0.62 : 0.46, 0.54, 0.16);
  if (uo > 5.4) {
   const e = uo > 7 ? 1 : -1;
   for (let i = 0; i < 6; i++)
    k.box(mt, col, e * (w / 2 - 0.4 - i * 0.36), H + 0.9 + 0.42 * (1 - i / 6), 0.0, 0.34, 0.75 * (1 - i / 6), 0.28, 0, 0, e * 0.04 * ((i % 3) - 1));
   for (let i = 0; i < 7; i++)
    k.box(mt, col, e * (w / 2 - 0.5 - ((i * 0.37) % 2.2)), H + 0.2, -0.55 - ((i * 0.53) % 1.1), 0.3 + 0.1 * (i % 3), 0.18, 0.24, 0.3 * i, 0.8 * i, 0.2 * i);
  }
 }
 for (const e of [-1, 1]) if (R() < 0.8) k.cyl(X.metal, '#5b5f60', e * (w / 2 - 0.18), (y0 + H) / 2 + 0.2, 0.07, 0.055, 0.055, H - y0 + 0.3, 0, 0, 0, 7);
 if (o.top !== -1) crown(k, o, H, y0, fh);
 if (o.esc) {
  const x = o.esc;
  for (let f = 1; f < min(floors, 6); f++) {
   const y = y0 + f * fh;
   k.box(X.metal, '#3a3030', x, y, 0.75, 3, 0.05, 1.1);
   k.box(X.metal, '#3a3030', x, y + 1, 1.28, 3, 0.04, 0.04);
   for (let j = 0; j < 7; j++) k.box(X.metal, '#3a3030', x - 1.5 + j * 0.5, y + 0.5, 1.28, 0.025, 1, 0.025);
   if (f > 1) k.box(X.metal, '#3a3030', x, y - fh / 2, 0.95, 0.5, 0.04, 3.7, 0, PI2, 0.0 + 0, 0);
  }
 }
 return H;
}
// the ground floor round the corner: a wall with a side door, a bricked-up window, a pipe and what people wrote on it
function wallSide(k, o) {
 const {w, d} = o,
  h = 3.6,
  c = o.scol || o.col,
  mt = o.smt || o.mt;
 for (const e of [-1, 1, 0]) {
  const q = e ? k.at((e * w) / 2, 0, -d / 2, e * PI2) : k.at(0, 0, -d, PI),
   L = e ? d : w,
   r = (abs(sin(k.x * 3.1 + k.z * 1.7 + e * 2.3)) * 9.7) % 1;
  q.box(mt, c, 0, h / 2, -0.15, L, h, 0.3);
  q.box(X.conc, '#77736a', 0, 0.26, 0.03, L, 0.52, 0.08);
  q.box(X.conc, '#aaa497', 0, h, 0.05, L, 0.16, 0.14);
  if (!e) continue;
  const x = (r - 0.5) * L * 0.35 - L * 0.18;
  q.box(X.conc, '#8d877a', x, 1.12, 0.01, 1.36, 2.24, 0.06);
  q.cb(X.metal, '#4a4f4c', x, 1.05, 0.03, 1.1, 2.1, 0.05, 0.01);
  q.box(X.metal, '#8a8f90', x + 0.42, 1.0, 0.075, 0.05, 0.16, 0.05);
  q.box(X.metal, '#3c4245', x, 2.42, 0.32, 1.6, 0.05, 0.6, 0.16);
  const y = x + L * 0.38;
  q.box(X.conc, '#9d978a', y, 2.62, 0.02, 1.7, 0.16, 0.08);
  q.box(X.conc, '#a8a295', y, 1.18, 0.05, 1.7, 0.1, 0.16);
  q.box(X.conc, '#6f6a62', y, 1.9, 0.0, 1.45, 1.34, 0.05);
  if (r < 0.6) for (let j = 0; j < 4; j++) q.box(X.wood, '#7a664a', y, 1.42 + j * 0.32, 0.045, 1.6, 0.24, 0.03, 0, 0, ((j % 2) - 0.5) * 0.06);
  q.cyl(X.metal, '#5b5f60', y + 1.25, h / 2, 0.08, 0.05, 0.05, h, 0, 0, 0, 7);
  if (r > 0.35) q.sign(r > 0.7 ? 'graf1' : 'graf2', x + (r > 0.5 ? -1.9 : 1.75), 1.4, 0.02, 1.7, null, {back: false});
 }
}
const shell = (k, o) => {
 if (!o.y0) {
  const w = o.w,
   ops = o.front || [];
  wallFront(k, o);
  wallSide(k, o);
 }
 const H = tower(k, {...o, y0: o.y0 || 3.6});
 return H;
};
function wallFront(k, o) {
 const {w, d} = o,
  h = 3.6,
  c = o.scol || o.col,
  mt = o.smt || o.mt,
  n = max(1, Math.round(w / 4.5)),
  cw = w / n;
 k.box(mt, c, 0, h - 0.35, -0.15, w, 0.7, 0.3);
 for (let i = 0; i <= n; i++) k.box(mt, c, clamp(-w / 2 + i * cw, -w / 2 + 0.25, w / 2 - 0.25), (h - 0.7) / 2, -0.12, 0.5, h - 0.7, 0.36);
 for (let i = 0; i < n; i++) {
  const x = -w / 2 + cw * (i + 0.5),
   W = cw - 0.5,
   t = o.plainG ? 0.99 : R();
  if (t < 0.45) {
   k.box(X.corr, pk(['#7f868a', '#6a7a70', '#8a7a66']), x, (h - 0.7) / 2, -0.22, h - 0.7, W, 0.05, 0, 0, PI2);
   k.cb(X.metal, '#3c4245', x, 0.05, -0.2, W, 0.1, 0.08);
   if (R() < 0.7) k.sign(pk(['graf1', 'graf2', 'keep']), x + (R() - 0.5), 1.35, -0.17, 1.9, null, {back: false});
  } else if (t < 0.8) {
   k.box(X.plain, '#030303', x, (h - 0.7) / 2, -0.9, W, h - 0.7, 0.05);
   k.box(mt, c, x, 0.25, -0.15, W, 0.5, 0.25);
   for (const e of [-1, 0, 1]) k.box(X.metal, '#4a4e50', x + e * (W / 2 - 0.03), (h - 0.2) / 2, -0.15, 0.06, h - 1.2, 0.08);
   k.box(X.metal, '#4a4e50', x, h - 0.75, -0.15, W, 0.08, 0.08);
   shards(k, x, 0.5, -0.14, W, h - 1.3, 0.6);
   for (let j = 0; j < 3; j++) cardbox(k, x + (R() - 0.5) * W * 0.6, 0.5, -0.6, 1);
  } else {
   for (const e of [-1, 1]) k.box(X.plain, '#030303', x + e * W * 0.3, 1.7, -0.32, W * 0.32, 2.2, 0.03);
   k.box(mt, c, x, 2.55, -0.2, W, 0.7, 0.2);
   k.cb(X.wood, '#4d3a2a', x, 1.05, -0.2, 1.3, 2.1, 0.07, 0.01);
   for (const e of [-1, 1]) k.box(mt, c, x + e * (W / 4 + 0.32), 1.1, -0.15, W / 2 - 0.64, 2.2, 0.3);
  }
  if (o.signs && o.signs[i]) {
   k.box(X.wood, '#3b3630', x, h - 0.42, 0.06, W + 0.3, 0.72, 0.12);
   k.sign(o.signs[i], x, h - 0.42, 0.13, min(W, 2.9), null, {back: false});
  }
  if (o.awn && R() < 0.7) {
   const a = pk(['#6d3a30', '#3d5348', '#7a6a42']);
   k.box(X.cloth, a, x, h - 1.02, 0.62, W, 0.03, 1.25, 0.38);
   k.box(X.cloth, a, x, h - 1.4, 1.2, W, 0.24, 0.02);
  }
 }
 k.col(-w / 2, -d, w / 2, 0);
 k.box(X.conc, '#77736a', 0, 0.12, 0.02, w, 0.24, 0.06);
 k.box(X.conc, '#aaa497', 0, h, 0.06, w + 0.1, 0.16, 0.2);
}
// ---- where things stand ----
export const siteAt = (s, off, sd, o = {}) => {
 const x = roadX(s) + sd * off,
  z = -s;
 return new At(x, o.y ?? ground(x, z), z, sd > 0 ? -PI2 : PI2);
};
const roadAt = (s, off = 0) => {
 const x = roadX(s) + off,
  k = new At(x, ground(x, -s), -s, roadYaw(s));
 return k;
};
const garage = (id, name, k, bx, bz, ax_, az) =>
 GARAGES.push({
  id,
  name,
  s: -k.wz(bx, bz),
  x: k.wx(bx, bz),
  z: k.wz(bx, bz),
  yaw: k.yaw,
  bay: {x: k.wx(bx, bz), z: k.wz(bx, bz), r: 5},
  bench: {x: k.wx(ax_, az), z: k.wz(ax_, az), y: k.y + 0.05}
 });
const bayMarks = (k, x, z, w = 4.4, l = 10) => {
 k.box(X.conc, '#8f8b81', x, 0.02, z, w + 3.4, 0.05, l + 1);
 for (const e of [-1, 1]) k.box(X.plain, '#a8842a', x + (e * w) / 2, 0.05, z, 0.12, 0.006, l);
 for (let i = 0; i < 7; i++) k.box(X.plain, '#0b0a09', x + (R() - 0.5) * 3, 0.049, z + (R() - 0.5) * 6, 0.5 + R(), 0.004, 0.4 + R() * 0.7, 0, R() * 6);
};
// workshop fittings shared by every garage
const workshop = (f, w, d) => {
 bench2(f, -w / 2 + 1.7, -d + 0.75, 0, 2.8);
 I.toolbox(f, -w / 2 + 1.1, -d + 0.72, 0, {y: 0.97});
 I.locker(f, w / 2 - 0.8, -d + 0.6, 0);
 I.locker(f, w / 2 - 1.32, -d + 0.6, 0);
 I.crate(f, w / 2 - 0.7, -d + 2.2, -PI2);
 shelf(f, 0, -d + 0.55, 0, 1.9);
 engine(f, w / 2 - 1.6, -d + 4.2);
 stack(f, -w / 2 + 0.75, -d + 2.4, 4);
 stack(f, -w / 2 + 0.75, -d + 3.3, 3);
 barrel(f, -w / 2 + 0.7, -d + 4.2, '#3f5a70');
 for (let i = 0; i < 3; i++) tyre(f, -w / 2 + 0.42, 0.5 + i * 0.02, -d + 5.2 + i * 0.3, {rz: PI2 - 0.1});
 f.cb(X.metal, '#8a2a1e', w / 2 - 0.7, 0.45, -d + 3.3, 0.5, 0.85, 0.7, 0.02);
};
// ---- raider places ----
const camp = (id, kind, k, o) => {
 const p = (a, b, yaw, cover) => ({x: k.wx(a, b), z: k.wz(a, b), yaw: k.yaw + yaw, cover});
 CAMPS.push({
  id,
  kind,
  s: -k.z,
  x: k.x,
  z: k.z,
  posts: o.posts.map(q => p(...q)),
  cars: (o.cars || []).map(([type, a, b, y]) => ({type, x: k.wx(a, b), z: k.wz(a, b), yaw: k.yaw + y})),
  bar: o.bar || null
 });
};
const bar = (k, x, z, w) => brk('bar', k.wx(x, z), k.wz(x, z), {r: k.yaw, w});
// a wall of junk with a pole across the gap. Traffic comes from local +z
function roadblock(id, s, o = {}) {
 const k = roadAt(s),
  g = o.gap || 5.6,
  h = g / 2;
 const b = bar(k, 0, 0, g);
 car(k, 'van', -h - 2.3, 0.4, PI2 + 0.12, {col: '#6b6458', burnt: o.burnt});
 car(k, 'sedan', h + 2.2, -0.3, -PI2 + 0.2, {col: '#5a3a2c'});
 if (!o.city) {
  container(k, -h - 8.2, -1.2, PI2, '#7a4a34', {gnd: 1});
  scrap(k, h + 7.2, -0.8, -0.08, 5.6);
  scrap(k, -h - 13.6, -1.6, 0.1, 4.6);
  scrap(k, h + 12.4, -1.6, -0.2, 5);
 } else {
  scrap(k, -h - 6, -0.6, 0.05, 3);
  scrap(k, h + 6, -0.8, -0.08, 3.2);
 }
 watch(k, h + 5.4, -6.2, PI + 0.1);
 fireBarrel(k.at(-h - 2.6, ground(k.wx(-h - 2.6, 4), k.wz(-h - 2.6, 4)) - k.y, 4), 0, 0);
 fireBarrel(k.at(h + 2.6, ground(k.wx(h + 2.6, -4.4), k.wz(h + 2.6, -4.4)) - k.y, -4.4), 0, 0);
 sandbags(k, -h - 1.1, -3.4, 0.05, 5);
 sandbags(k, h + 1.4, -9, -0.1, 5);
 sandbags(k, -h - 2.4, 5.6, PI, 4);
 for (const [a, c] of [
  [-h - 0.4, 1.6],
  [h + 0.4, 1.5],
  [-h - 0.5, -1.8],
  [h + 0.5, -1.6]
 ])
  stack(k.at(a, ground(k.wx(a, c), k.wz(a, c)) - k.y, c), 0, 0, (2 + R() * 3) | 0);
 wire(k, -h - 5, 2.4, -h - 1, 2.4);
 wire(k, h + 1, 2.2, h + 5, 2.2);
 if (!o.city) {
  tent(k, h + 8.4, -11, -0.4);
  tent(k, -h - 7, -9, 0.5, '#6a5a44');
  const y = ground(k.wx(-h - 3.6, -9.5), k.wz(-h - 3.6, -9.5)) - k.y,
   q = k.at(-h - 3.6, y, -9.5);
  I.crate(q, 0, 0, 0.4);
  cardbox(q, 1.1, 0, 0.2);
 }
 const q = k.at(h + 3.2, ground(k.wx(h + 3.2, -7.5), k.wz(h + 3.2, -7.5)) - k.y, -7.5);
 I.crate(q, 0, -0.6, PI);
 I.toolbox(q, -1.2, -0.3, 0.4);
 const sg = k.at(-h - 0.2, ground(k.wx(-h - 0.2, 26), k.wz(-h - 0.2, 26)) - k.y, 26);
 if (!o.city) {
  sg.box(X.wood, '#5c4a38', -1.2, 1, 0, 0.1, 2, 0.1);
  sg.sign('stop', -1.2, 1.7, 0.08, 1.7, null, {rz: 0.05});
 } else k.sign('stop', -h - 2.2, 1.4, 1.62, 1.7, null, {rz: -0.06, back: false});
 camp(id, 'block', k, {
  bar: b,
  posts: [
   [-h - 1.1, -4.3, PI, true],
   [h + 1.4, -9.9, PI, true],
   [h + 2.1, -2.4, PI, true],
   [-h - 2.3, -1.8, PI, true],
   [1.6, -2.2, PI, false],
   [-h - 5.6, -6.4, PI + 0.5, false],
   [h + 4.2, -6.8, PI, false]
  ],
  cars: o.city
   ? [['pickup', 2.4, -15, PI - 0.1]]
   : [
      ['buggy', -h - 3.4, -15, PI],
      ['pickup', h + 3.2, -17, PI + 0.2]
     ]
 });
 return k;
}
function campSite(id, k, o = {}) {
 for (const [a, c, y] of [
  [-5, -4, 0.5],
  [4.8, -5, -0.5],
  [-6.5, 2.4, 1.2]
 ])
  tent(k, a, c, y, o.col);
 const y0 = (a, c) => ground(k.wx(a, c), k.wz(a, c)) - k.y;
 for (let i = 0; i < 9; i++) {
  const a = (i / 9) * 6.28;
  k.geo(M.rock, '#ffffff', (CG.st ??= new V.IcosahedronGeometry(0.17, 1)), cos(a) * 0.62, y0(cos(a) * 0.6, sin(a) * 0.6) + 0.07, sin(a) * 0.62, R() * 3);
 }
 for (let i = 0; i < 4; i++) k.bar(X.wood, '#1c120c', cos(i * 1.6) * 0.42, 0.05, sin(i * 1.6) * 0.42, -cos(i * 1.6) * 0.1, 0.34, 0, 0.05, 6);
 k.fire(0, 0, 0.75, y0(0, 0) + 0.02);
 k.lamp(0, y0(0, 0) + 1.2, 0, '#ff8a3a', 22, 16, {flick: 0.94});
 for (const a of [0.7, 2.6, 4.4]) {
  const q = k.at(cos(a) * 2.1, y0(cos(a) * 2.1, sin(a) * 2.1), sin(a) * 2.1, -a + PI2);
  q.cyl(M.bark, '#fff', 0, 0.22, 0, 0.22, 0.2, 1.7, 0, 0, PI2, 9);
  q.col(-0.85, -0.2, 0.85, 0.2, {tall: false});
 }
 const q = k.at(3.2, y0(3.2, 2.6), 2.6, -0.6);
 table(q, 0, 0, 0, 1.5, 0.8);
 I.radio(q, -0.3, -0.1, 0);
 I.crate(k.at(-3.2, y0(-3.2, -5.4), -5.4), 0, 0, 0.2, {col: '#59603f'});
 I.crate(k.at(1.4, y0(1.4, -6), -6), 0, 0, -0.1);
 watch(k, 8.6, 2, -PI2 * 0.5);
 scrap(k, -1, -8.6, 0, 7);
 scrap(k, 8, -6.4, -0.8, 4.5);
 sandbags(k, 2.4, 7, 0, 5);
 sandbags(k, -4.4, 6.8, 0.3, 4);
 barrel(k.at(6.2, y0(6.2, -1.4), -1.4), 0, 0, '#5a3a2c');
 pallet(k, -3, y0(-3, 6), 6 - 0.2, 0.4);
 camp(id, 'camp', k, {
  posts: [
   [2.4, 6, PI, true],
   [-4.4, 5.9, PI, true],
   [1.8, -1.8, -0.8, false],
   [-2, 1.6, 1.5, false],
   [7.2, 0.8, 0, false],
   [-4.4, -1.6, 0.6, false]
  ],
  cars: o.cars || [['pickup', 10, 6.6, 0.4]]
 });
}
// ---- the desert ----
function desert() {
 // old barriers in front of the yard gate, opened just wide enough for a truck
 {
  const k = roadAt(-436);
  for (let i = -9; i <= 9; i++) {
   const n = abs(i) < 3;
   jersey(k, n ? (i < 1 ? -5.1 : 5.1) : i * 2.1, n ? [4.3, 6.3, 1.6, 6.3, 4.3][i + 2] : 3 + (i % 2) * 0.5, (R() - 0.5) * 0.25 + (n ? PI2 : 0), {
    chev: i % 3 === 0
   });
  }
  rect(-80, 438.4, -5.4, 440, {tall: false});
  rect(5.4, 438.4, 80, 440, {tall: false});
  lorry(k, -13, -5, 1.35, {box: '#5a6a72'});
  car(k, 'sedan', 11.5, -4.6, 0.7);
  k.at(0, 0, 2.6).sign('keep', 7.4, 0.9, -0.1, 1.3);
 }
 // Dusty's garage: workshop with a pit and an office, truck bay under the canopy outside
 {
  const k = siteAt(-300, 15, 1),
   W = 17,
   D = 11;
  const f = house(k, {
   name: "Dusty's garage",
   w: W,
   d: D,
   h: 4.6,
   mt: X.corr,
   col: '#8f7a62',
   in: [X.corr, '#7f8386'],
   floor: [X.conc, '#8d8a82'],
   ceil: false,
   beam: X.metal,
   roof: 'gable',
   pitch: 0.3,
   rc: '#7a5a48',
   trim: '#5a3a2c',
   base: '#8d877a',
   front: [
    {u: 4.6, w: 5, y: 0, h: 3.7, kind: 'roller', shut: 0.16, main: 1, col: '#8a8f90'},
    {u: 9.6, w: 1.05, kind: 'door', col: '#7a3a28', ajar: 1},
    {u: 12, w: 1.9, y: 1, h: 1.3},
    {u: 14.9, w: 1.9, y: 1, h: 1.3, kind: 'board'}
   ],
   right: [
    {u: 3, w: 1.4, y: 1.4, h: 1},
    {u: 7.4, w: 1.4, y: 1.4, h: 1}
   ],
   left: [{u: 5, w: 1.4, y: 1.4, h: 1}],
   back: [
    {u: 4, w: 1.4, y: 1.6, h: 0.9},
    {u: 12, w: 1.4, y: 1.6, h: 0.9, kind: 'board'}
   ]
  });
  workshop(f, W, D);
  f.box(X.plain, '#080808', -3.9, 0.055, -5, 1, 0.01, 4.6);
  for (const e of [-1, 1]) f.box(X.metal, '#a8842a', -3.9 + e * 0.6, 0.07, -5, 0.12, 0.05, 4.6);
  car(f, 'hatch', 3.4, -4.2, 0.3, {lost: 5, y: k.y + 0.05, use: 1, fuel: 9});
  counter(f, 5.8, -1.6, PI2, 2.2, {till: 0.5});
  tubeL(f, -3.9, 4.2, -4, PI2, 1, {flick: 0.55, i: 18, d: 14});
  tubeL(f, 4, 4.2, -7, PI2, 0);
  f.sign('map', 7, 1.8, -10.7, 1.2);
  bayMarks(k.at(0, 0, 5.6, PI2), 0, 0, 4.6, 11);
  for (const x of [-6.6, 6.6]) {
   k.cyl(X.metal, '#6a4a38', x, 2.5, 8.9, 0.09, 0.09, 5, 0, 0, 0, 10);
   k.circ(x, 8.9, 0.13);
  }
  k.box(X.corr, '#7a5a48', 0, 5, 4.7, 14.2, 0.06, 9.6, -0.07);
  for (const z of [1, 4.7, 8.9]) k.box(X.metal, '#4a4e50', 0, 4.86, z, 14, 0.16, 0.1);
  bench2(k, 4.6, 0.55, 0, 2.6);
  I.toolbox(k, 5.6, 0.5, 0, {y: 0.97, col: '#3d5a6a'});
  garage('dusty', "Dusty's garage", k, 0, 5.6, 4.6, 1.45);
  const gs = glowSign(k, 'dusty', 0, 4.15, 0.14, 5.6);
  k.lamp(0, 3.7, 2.6, '#ffb476', 30, 17, {mesh: gs});
  stack(k, 7.6, 1, 5);
  stack(k, 8.3, 1.5, 3);
  barrel(k, -7.9, 1, '#7a3a28');
  skip(k, -11, 3, PI2);
  car(k, 'pickup', 12.4, 3, 0.3, {lost: 9, use: 1, fuel: 14});
  pole(k, -9.6, 10);
  I.vending(k, -0.2 + 1.4, 0.5, 0, {on: 1});
  k.item('scrap', -6, -9.8, {h: 0.1});
  k.item('can', 6.6, -8.6);
  k.item('ammo', 5.8, -1.6, {h: 1.02});
  k.spawn('runner', 5, -6.5, 2);
 }
 // caravan someone lived in
 {
  const k = siteAt(-212, 15, -1);
  const f = house(k, {
   name: 'Caravan',
   w: 6.4,
   d: 2.7,
   h: 2.35,
   mt: X.metal,
   col: '#b6b09c',
   in: [X.wood, '#8b7656'],
   floor: [X.wood, '#6b5842'],
   roof: 'none',
   front: [
    {u: 4.2, w: 0.95, h: 2, kind: 'door', main: 1, metal: 1, col: '#a39d8a', ajar: 1},
    {u: 1.9, w: 1.5, y: 1.05, h: 0.8}
   ],
   right: [{u: 1.35, w: 1.6, y: 1.05, h: 0.8}],
   back: [{u: 3.2, w: 1.7, y: 1.05, h: 0.8}],
   left: [{u: 1.35, w: 1.6, y: 1.05, h: 0.8}]
  });
  k.cb(X.metal, '#a39d8a', 0, 2.44, -1.35, 6.6, 0.24, 2.9, 0.1);
  k.box(X.metal, '#6d3a2c', 0, 0.9, 0.012, 6.4, 0.12, 0.01);
  for (const z of [-0.2, -2.5]) k.cyl(X.rubber, '#161718', -0.6, 0.12, z + 0.05, 0.33, 0.33, 0.2, PI2, 0, 0, 14);
  I.bed(f, -2.55, -1.35, 0, {col: '#6a4f44', side: 0.8});
  I.drawer(f, 2.5, -2.25, 0);
  I.radio(f, 2.5, -2.3, 0, {y: 0.84});
  lampHang(f, 0.6, 2.1, -1.3, 1, {i: 7, d: 8});
  table(k, -4.6, 2.4, 0.2);
  chair(k, -5.5, 2.6, 1.4);
  chair(k, -3.7, 3, -1, {down: true});
  k.box(X.cloth, '#7a6a4a', -1, 2.35, 1.4, 4.4, 0.03, 2.6, 0.14);
  for (const x of [-3, 1]) k.cyl(X.metal, '#6a6e70', x, 1.1, 2.65, 0.025, 0.025, 2.2);
  k.item('ammo', 2.2, -0.6);
  barrel(k, 4.2, -1, '#5a4a3c');
 }
 // pumpjack, dead for years
 {
  const k = siteAt(-236, 30, 1);
  k.y -= 0.05;
  const c = '#6a4030';
  k.box(X.conc, '#8f897c', 0, 0.1, 0, 3, 0.4, 8);
  for (const e of [-1, 1]) {
   k.bar(X.metal, c, e * 0.9, 0.3, 1.6, 0, 4.6, 0.2, 0.12, 6);
   k.bar(X.metal, c, e * 0.9, 0.3, -1.2, 0, 4.6, 0.2, 0.12, 6);
  }
  k.box(X.metal, c, 0, 4.75, 0.3, 0.4, 0.55, 7.6, 0.2);
  k.cb(X.metal, c, 0, 5.5, 4.3, 0.45, 2.2, 0.9, 0.12, 0.2);
  k.bar(X.chrome, '#55595b', 0, 4.7, 4.6, 0, 0.3, 4.6, 0.03);
  for (const e of [-1, 1]) {
   k.bar(X.metal, c, e * 0.5, 4, -3.1, e * 0.5, 1.4, -3.3, 0.05);
   k.cb(X.metal, c, e * 0.55, 1.3, -3.2, 0.22, 2, 1, 0.06, 0.4);
  }
  k.cb(X.metal, '#4d5153', 0, 0.9, -2.8, 0.8, 1.1, 1.3, 0.05);
  k.col(-1.2, -3.8, 1.2, 2, {tall: false});
 }
 // crashed light aircraft
 {
  const k = siteAt(-58, 27, -1);
  const q = k.at(0, 0.4, 0, 0.7);
  q.cyl(X.metal, '#a5a294', 0, 0.75, 0, 0.68, 0.62, 4, PI2, 0, 0.06, 14);
  q.cyl(X.metal, '#a5a294', 0, 0.85, -3.9, 0.22, 0.62, 4, PI2, 0, 0.02, 14);
  q.cyl(X.metal, '#8f4a34', 0, 0.7, 2.5, 0.5, 0.66, 1.1, PI2, 0, 0, 14);
  q.box(X.glass, '#1b2226', 0, 1.35, 0.7, 1, 0.5, 1.5, -0.1);
  q.box(X.metal, '#a5a294', -2.9, 1.35, 0.5, 4.4, 0.12, 1.4, 0, 0.1, -0.12);
  q.box(X.metal, '#a5a294', 3.6, 0.2, -1.6, 4, 0.12, 1.4, 0, 0.7, 0.1);
  q.box(X.metal, '#8f4a34', 0, 1.9, -5.6, 0.1, 1.7, 1, -0.2);
  q.box(X.metal, '#a5a294', 0, 1.1, -5.5, 3, 0.08, 0.8);
  q.bar(X.chrome, '#55595b', -0.7, 0.9, 3.1, 0.8, 0.4, 3.1, 0.05);
  q.col(-0.8, -5.6, 0.8, 3, {tall: false});
  I.crate(k.at(2.6, ground(k.wx(2.6, 2.4), k.wz(2.6, 2.4)) - k.y, 2.4), 0, 0, 0.6, {col: '#59603f'});
  I.medbox(q, 0.78, 1.0, PI2, {y: 0.95});
  k.item('antidote', 2.6, 3.2, {h: 0.12});
 }
 roadblock('highway', -120);
 // lattice pylons far off, billboards, wrecks along the straight
 for (let i = 0; i < 7; i++) {
  const k = siteAt(-395 + i * 92, 44, 1);
  for (const [a, b] of [
   [-1, -1],
   [1, -1],
   [1, 1],
   [-1, 1]
  ])
   k.bar(X.metal, '#5a5f61', a * 2.2, -0.5, b * 2.2, a * 0.5, 17, b * 0.5, 0.09, 4);
  for (let j = 0; j < 5; j++) {
   const y = j * 3.4,
    r = 2.2 - (1.7 * y) / 17,
    y2 = y + 3.4,
    r2 = 2.2 - (1.7 * y2) / 17;
   for (const [a, b, c, d] of [
    [-1, -1, 1, -1],
    [1, -1, 1, 1],
    [1, 1, -1, 1],
    [-1, 1, -1, -1]
   ])
    k.bar(X.metal, '#5a5f61', a * r, y, b * r, c * r2, y2, d * r2, 0.045, 3);
  }
  for (const y of [12.5, 16]) k.box(X.metal, '#5a5f61', 0, y, 0, 0.3, 0.25, 9);
 }
 for (const [s, sd, n] of [
  [-352, -1, 'bill'],
  [-20, 1, 'evac'],
  [118, -1, 'bill']
 ]) {
  const k = siteAt(s, 12 + WIDE(s), sd).at(0, 0, 0, sd * 0.9);
  for (const x of [-2.4, 0, 2.4]) {
   k.box(X.wood, '#5c4a38', x, 2.1, -0.2, 0.18, 4.6, 0.18);
   k.bar(X.wood, '#5c4a38', x, 2.8, -0.25, x, -0.2, -2, 0.07, 5);
  }
  k.sign(n, 0, 3.6, 0, n === 'bill' ? 6.4 : 4.6);
  k.col(-2.6, -0.4, 2.6, 0, {tall: false});
 }
 for (const [t, s, x, y, o] of [
  ['sedan', -376, -6.2, 0.4],
  ['pickup', -340, 7.4, 2.6, {use: 1}],
  ['sedan', -268, -3.6, 0.5, {burnt: 1}],
  ['van', -252, 6.8, 1.9, {use: 1, fuel: 16}],
  ['hatch', -182, 2.9, 0.9],
  ['sedan', -172, -6.4, 1.7, {use: 1}],
  ['pickup', -92, -7, 2.9],
  ['hatch', -66, 6.4, 0.3, {burnt: 1}],
  ['van', -14, -6.6, 1.2],
  ['sedan', 22, -6.2, 2.2, {use: 1, fuel: 8}],
  ['sedan', 62, 6, 1.9],
  ['hatch', 104, -6.2, 3.4],
  ['sedan', 205, 3.4, 2.7],
  ['pickup', 281, -5.6, 0.5],
  ['sedan', 310, 6, 1.9, {use: 1}]
 ])
  car(new At(roadX(s), 0, -s), t, x + Math.sign(x) * WIDE(s) * 1.35, 0, y, o);
 for (const [s, x, y] of [
  [-206, -9.5, 0.35],
  [86, 10.5, 2.5]
 ])
  s < 0
   ? bus(new At(roadX(s), 0, -s), x, 0, y, {col: '#a07a28', use: 1})
   : lorry(new At(roadX(s), 0, -s), x + WIDE(s) * 1.5, 0, y, {box: '#7a4a34', open: 0.7, use: 1});
 for (const s of [-388, -330, -244, -160, -84, -30]) brk('barrel', roadX(s) + (s % 4 ? 6.2 : -6), -s);
 for (const [s, x] of [
  [-318, -6],
  [-196, 6.4],
  [-74, -5.8],
  [4, 6]
 ])
  brk('crate', rside(s, x), -s, {r: R()});
 for (const [s, x] of [
  [-224, 5.8],
  [-50, -6.4]
 ])
  brk('boom', roadX(s) + x, -s);
 for (let i = 0; i < 14; i++) brk('fence', roadX(0) - 8.4, 412 - i * 2.55, {r: PI2});
 for (let i = 0; i < 9; i++) brk('fence', 8.4, 60 + i * 2.55, {r: PI2});
 const g = (s, x, t) => brk('sign', roadX(s) + x, -s, {r: roadYaw(s), art: t});
 g(-390, 5.8, 'evac');
 g(-318, 5.8, 'work');
 g(-152, -5.8, 'turn');
 // riverbed: cracked mud, a culvert and what the water left
 {
  const k = new At(0, ground(0, 46), 46);
  for (const e of [-1, 1]) {
   const q = k.at(e * 6.1, ground(e * 9, 46) - k.y, 0);
   q.cyl(X.conc, '#9a9488', e * 0.6, 0.7, 0, 0.9, 0.9, 3, 0, 0, PI2, 16, false);
   q.cyl(X.plain, '#030303', e * 2.05, 0.7, 0, 0.76, 0.76, 0.1, 0, 0, PI2, 16);
   for (const g2 of [-1, 1]) q.box(X.conc, '#9a9488', e * 1.5, 0.6, g2 * 1.7, 1.2, 2.2, 0.3);
   tyre(k, e * 13, ground(e * 13, 48) - k.y + 0.1, 2);
   for (let i = 0; i < 5; i++) {
    const x = e * (14 + i * 6),
     z = 46 + rr(-4, 4);
    k.at(x, ground(x, z) - k.y, z - 46, R() * 6).cyl(X.wood, '#8d8370', 0, 0.1, 0, 0.12, 0.05, 2.4, PI2 - 0.1, 0, 0, 6);
   }
  }
 }
}
// ---- petrol station and the strip ----
export let stationSign, tube;
function station() {
 const X0 = STN.x,
  Y = ground(X0, -150),
  k = new At(X0 - 1, Y, -150, -PI2);
 const f = house(k, {
  name: 'Petrol station',
  w: 14,
  d: 12,
  h: 3.3,
  mt: X.plaster,
  col: '#b5ab94',
  in: [X.plaster, '#a9a08a'],
  base: '#6d2a20',
  trim: '#3d4244',
  cc: '#9a968a',
  roof: 'flat',
  pm: X.metal,
  front: [
   {u: 2.6, w: 2.6, y: 0.7, h: 1.95, kind: 'glass'},
   {u: 5.4, w: 2.6, y: 0.7, h: 1.95, kind: 'glass'},
   {u: 8.6, w: 1.4, kind: 'door', main: 1, metal: 1, glass: 1, h: 2.3, col: '#4a5053', ajar: 1},
   {u: 11.6, w: 2.6, y: 0.7, h: 1.95, kind: 'shop'}
  ],
  back: [{u: 3, w: 1, y: 1.7, h: 0.7}],
  right: [{u: 8, w: 1.2, y: 1.5, h: 0.9, kind: 'board'}]
 });
 // local x runs along the shop front: +x is towards the start of the road
 k.box(X.metal, '#8a2416', 0, 3.36, 0.12, 14.3, 0.62, 0.1);
 k.box(X.metal, '#d8ceb0', 0, 3.36, 0.175, 14.3, 0.1, 0.01);
 stationSign = glowSign(k, 'fuel', -3.6, 3.38, 0.2, 1.9);
 k.sign('open', 3, 1.95, 0.02, 0.6, null, {back: false, lit: 1});
 for (const [x, z, r, w] of [
  [-3.6, -4.4, PI2, 4.6],
  [-1.1, -4.8, PI2, 4.6],
  [1.4, -4.8, PI2, 4.4]
 ])
  shelf(f, x, z, r, w, {h: 1.5, n: 4});
 counter(f, 4.6, -3, PI2, 3.4, {till: 0.6});
 shelf(f, 6.55, -3.6, -PI2, 3, {h: 2.1, n: 5});
 I.fridge(f, -6.3, -11.4, 0);
 I.fridge(f, -5.4, -11.4, 0);
 I.fridge(f, -4.5, -11.4, 0);
 I.vending(f, -6.45, -4.6, PI2, {col: '#1d4a5c', on: 1});
 I.drawer(f, 6.3, -7.4, -PI2, {top: 1});
 I.medbox(f, 6.72, -9, -PI2);
 sink(f, 5.6, -11.5, 0);
 f.sign('missing', 6.7, 1.7, -6, 0.5, null, {ry: -PI2, back: false});
 f.sign('map', -6.7, 1.7, -2.4, 1.2, null, {ry: PI2, back: false});
 tubeL(f, -2, 3.02, -5, PI2, 0);
 tubeL(f, 2.6, 3.02, -8, 0, 0);
 tube = glowBox(f, -1, 3.02, -4, 0.1, 0.05, 1.3, '#cfe0d2');
 f.lamp(-1, 2.7, -4, '#bcd6c4', 14, 13, {flick: 0.6, mesh: tube});
 // forecourt: concrete apron, islands, canopy with lamps
 const Z = 8.8;
 k.box(X.conc, '#a19b8e', 0, 0.015, Z, 17, 0.06, 15.5);
 for (const e of [-1, 1]) {
  const x = e * 2.6;
  k.cb(X.conc, '#b8b2a4', x, 0.12, Z - 2, 3.1, 0.2, 1.25, 0.05);
  k.cb(X.metal, '#a8842a', x - 1.7, 0.45, Z - 2, 0.12, 0.9, 0.9, 0.04);
  k.cb(X.metal, '#a8842a', x + 1.7, 0.45, Z - 2, 0.12, 0.9, 0.9, 0.04);
  const b = brk('fuel', k.wx(x, Z - 2), k.wz(x, Z - 2), {y: Y + 0.22, r: k.yaw});
  I.pump(k, x, Z - 2, 0, {y: 0.22, fuel: e < 0 ? 22 : 0, brk: b, z: 0.55});
  bin(k, x + 1.25, Z - 2, 0);
 }
 for (const [x, z] of [
  [-5, Z - 4.8 + 1.2],
  [5, Z - 3.6],
  [-5, Z + 2.4],
  [5, Z + 2.4]
 ]) {
  k.cb(X.metal, '#c9c0a6', x, 2.3, z, 0.34, 4.6, 0.34, 0.04);
  k.cb(X.conc, '#a8842a', x, 0.45, z, 0.5, 0.9, 0.5, 0.05);
  k.circ(x, z, 0.27);
 }
 k.cb(X.metal, '#c4bca4', 0, 4.85, Z - 0.6, 13.4, 0.66, 8.6, 0.05);
 k.box(X.metal, '#8a2416', 0, 4.8, Z - 0.6, 13.46, 0.26, 8.66);
 k.box(X.metal, '#8f8c80', 0, 4.5, Z - 0.6, 13, 0.03, 8.2);
 for (const x of [-4, 0, 4])
  for (const z of [Z - 2.8, Z + 1.4]) {
   const on = (x === 4 && z > Z) || (x === 0 && z < Z);
   if (on) {
    const m = glowBox(k, x, 4.46, z, 0.7, 0.05, 0.7, '#ffd9a8');
    k.lamp(x, 4.1, z, '#ffc98c', 30, 16, {flick: 0.72, mesh: m});
   } else k.cb(X.gloss, '#a5a294', x, 4.46, z, 0.7, 0.05, 0.7, 0.01);
  }
 // price sign, air and water, tyres, ice, bench
 {
  const p = k.at(7.6, 0, Z + 4.6);
  for (const x of [-0.7, 0.7]) p.box(X.metal, '#5a5f61', x, 2.9, 0, 0.16, 5.8, 0.16);
  p.cb(X.metal, '#4a4e50', 0, 4.6, 0, 1.9, 2.7, 0.3, 0.04);
  p.sign('price', 0, 4.6, 0.17, 1.75, 2.5, {lit: 1, back: false, ry: 0});
  p.sign('price', 0, 4.6, -0.17, 1.75, 2.5, {back: false, ry: PI});
  p.at(0, 0, 0, PI2).sign('fuel', 0, 6.4, 0, 2.6);
  p.col(-0.8, -0.12, 0.8, 0.12);
 }
 {
  const a = k.at(-7.4, 0, Z + 2);
  a.cb(X.metal, '#29486b', 0, 0.65, 0, 0.5, 1.3, 0.4, 0.04);
  a.sign('air', 0, 1, 0.21, 0.4, null, {back: false});
  a.sign('gauge', 0, 0.62, 0.21, 0.24, 0.24, {back: false});
  for (let i = 0; i < 4; i++) a.geo(X.rubber, '#141414', (CG.hs ??= new V.TorusGeometry(0.18, 0.018, 6, 18)), 0.3, 0.7, -0.05 + i * 0.035, 0, PI2);
  a.circ(0, 0, 0.33, {tall: false});
 }
 {
  const t = k.at(5.8, 0, 0.55);
  for (const y of [0.3, 1.1]) t.box(X.metal, '#4d5254', 0, y, 0.1, 1.7, 0.05, 0.5);
  for (const x of [-0.85, 0.85]) t.box(X.metal, '#4d5254', x, 0.8, 0.1, 0.05, 1.6, 0.5);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) tyre(t, -0.65 + i * 0.25, 0.68 + j * 0.8, 0.1, {rz: PI2});
  t.col(-0.9, -0.2, 0.9, 0.4, {tall: false});
 }
 {
  const i = k.at(-6, 0, 0.6);
  i.cb(X.metal, '#c9d2d6', 0, 0.75, 0, 1.5, 1.5, 0.8, 0.04);
  i.sign('ice', 0, 1.05, 0.41, 1.2, null, {back: false});
  for (const x of [-0.37, 0.37]) {
   i.box(X.plain, '#4d6a7a', x * 0, 0.45, 0.405, 0.012, 0.6, 0.004);
   i.cb(X.chrome, '#8a8d8e', x, 0.75, 0.42, 0.2, 0.03, 0.03, 0.006);
  }
  i.col(-0.76, -0.4, 0.76, 0.42, {tall: false});
 }
 bench(k, 0.2 - 3.6 + 0.0, 0.7);
 bin(k, 3.4, 0.7);
 for (let i = 0; i < 6; i++) k.box(X.plain, '#0c0b0a', rr(-6, 6), 0.047, Z + rr(-3, 4), 0.4 + R(), 0.004, 0.4 + R(), 0, R() * 3);
 litter(k, -8, 1, 8, 15, 26);
 BLD.at(-1).id = 'stn';
 const it = (kk, x, z, o) => ITEMS.push({k: kk, x: X0 + x, z: -150 + z, ...o});
 it('can', 9.7, 1.6);
 it('can', 4, 13);
 it('ammo', 2.2, 4.6, {h: 1.05});
 it('scrap', 9.4, -4.6);
 SPAWN.push(
  {t: 'runner', x: X0 + 9.2, z: -152.6, yaw: 0.5, cue: 0},
  {t: 'crawler', x: X0 + 1.8, z: -136.6, yaw: 1.5},
  {t: 'runner', x: X0 - 3, z: -159.5, yaw: 2.6}
 );
 for (const [x, z] of [
  [9.4, 3.6],
  [8.5, 3.4],
  [-2.4, 7.9],
  [2, 8.4],
  [2.9, 8.7]
 ])
  brk('crate', X0 + x, -150 + z, {y: x > 3 && z < 7 ? Y + 0.05 : undefined, r: R()});
 for (const [x, z] of [
  [-15, -8],
  [1, 9.9],
  [-2.2, -8.2]
 ])
  brk('boom', X0 + x, -150 + z);
 for (const [x, z] of [
  [6.5, 8.2],
  [-5.2, -9.4]
 ])
  brk('barrel', X0 + x, -150 + z);
 HOT.push({x: X0 + 4, z: -137, r: 5});
 for (let i = 0; i < 5; i++) brk('fence', X0 - 2 - i * 2.6, -161.6, {r: 0});
 car(new At(X0, 0, -137.4), 'sedan', 9, 0, 0.5, {lost: 15, use: 1, fuel: 11});
 skip(k, -9.4, -4, PI2);
}
function strip() {
 {
  const k = siteAt(226, 14, 1),
   f = house(k, {
    name: 'Diner',
    w: 15,
    d: 8,
    h: 3.3,
    mt: X.metal,
    col: '#a9a99c',
    in: [X.plaster, '#9a8a6e'],
    trim: '#8a8d8e',
    base: '#7a2f26',
    floor: [X.tile, '#a08a80'],
    front: [
     {u: 7.5, w: 1.2, kind: 'door', main: 1, metal: 1, glass: 1, col: '#6d3a30'},
     {u: 3.4, w: 5, y: 0.85, h: 1.5, kind: 'shop'},
     {u: 11.8, w: 5, y: 0.85, h: 1.5, kind: 'shop'}
    ],
    right: [{u: 4, w: 3, y: 0.85, h: 1.5, kind: 'shop'}],
    left: [{u: 4, w: 3, y: 0.85, h: 1.5, kind: 'shop', board: 1}],
    back: [{u: 3, w: 1, kind: 'door', metal: 1, col: '#56616a'}]
   });
  k.box(X.metal, '#7a2f26', 0, 3.35, 0.1, 15.3, 0.55, 0.12);
  k.box(X.metal, '#c9c0a6', 0, 3.35, 0.165, 15.3, 0.08, 0.01);
  const g = glowSign(k, 'diner', 0, 4.5, 0.1, 3);
  k.lamp(0, 4, 2.4, '#ffc27a', 22, 16, {flick: 0.5, mesh: g});
  counter(f, 0, -4.9, 0, 9, {top: '#8a8d8e', col: '#8b3a2e', mat: X.metal, till: 3});
  for (let i = 0; i < 7; i++) {
   f.cyl(X.chrome, '#8a8d8e', -3.6 + i * 1.2, 0.35, -4, 0.03, 0.03, 0.7);
   f.cyl(X.gloss, '#6d2a20', -3.6 + i * 1.2, 0.74, -4, 0.19, 0.19, 0.09, 0, 0, 0, 14);
   f.cyl(X.chrome, '#8a8d8e', -3.6 + i * 1.2, 0.07, -4, 0.2, 0.2, 0.04);
  }
  for (const x of [-5.8, -3.4, 3.4, 5.8]) {
   table(f, x, -1.3, 0, 0.8, 1.1);
   for (const e of [-1, 1]) {
    f.cb(X.cloth, '#6d2a20', x + e * 0.78, 0.3, -1.3, 0.5, 0.5, 1.2, 0.05);
    f.cb(X.cloth, '#6d2a20', x + e * 1, 0.75, -1.3, 0.14, 0.75, 1.2, 0.05);
   }
  }
  I.fridge(f, -6.4, -7.4, 0);
  I.fridge(f, -5.5, -7.4, 0);
  stove(f, -3.6, -7.4, 0);
  shelf(f, 0.6, -7.55, 0, 3, {h: 1.9});
  sink(f, 3.2, -7.5, 0);
  I.drawer(f, 5.4, -7.5, 0);
  I.medbox(f, 6.4, -7.65, 0);
  lampHang(f, -4.6, 2.7, -1.3, 1, {flick: 0.8});
  lampHang(f, 4.6, 2.7, -1.3, 0);
  k.item('ammo', 4.4, -4.9, {h: 1.05});
  k.item('scrap', -6.4, -3);
  k.item('antidote', 3.9, -6.2, {h: 0.08});
  k.spawn('runner', 2, -6.4, 1);
  bin(k, 8, 1);
  bench(k, -9, 1.4);
  I.vending(k, 5.5, 0.55, 0);
 }
 {
  const k = siteAt(262, 15, -1),
   W = 27;
  const mk = (x, n, d) => {
   const q = k.at(x, 0, 0);
   const f = house(q, {
    name: 'Motel room ' + n,
    w: 5.2,
    d: 6.4,
    h: 2.9,
    mt: X.plaster,
    col: '#b39a7c',
    in: [X.plaster, '#8f9484'],
    floor: [X.cloth, '#6a5042'],
    trim: '#4d6a6a',
    base: '#6d5a48',
    roof: 'x',
    front: [
     {u: 1.2, w: 1, kind: 'door', main: 1, col: '#3d6a6a', ajar: d},
     {u: 3.4, w: 1.9, y: 0.9, h: 1.3, kind: d ? 'win' : 'board'}
    ],
    back: [{u: 1.4, w: 0.7, y: 1.6, h: 0.6}]
   });
   I.bed(f, 1.1, -4.9, 0, {side: -0.8});
   I.drawer(f, -0.1, -6, 0);
   lampHang(f, 0, 2.45, -3, d, {flick: 0.7, c: '#ffbd80'});
   sink(f, -2.1, -5.9, 0);
   if (n > 2) I.radio(f, -0.1, -6.05, 0, {y: 0.84});
   else sofa(f, 2.1, -1.9, -PI2);
   chair(f, -1.9, -3, 0.5);
  };
  mk(-10.6, 1, 1);
  mk(-5.3, 2, 0);
  mk(0, 3, 1);
  {
   const q = k.at(8.2, 0, 0);
   wallFrontSmall(q, 11, 6.4);
  }
  k.box(X.corr, '#7a5a48', -1.2 + 0.4, 3.15, -2.6, W + 0.8, 0.08, 8.4, 0.05);
  k.box(X.wood, '#5c4730', -0.8, 3, 1.5, W + 0.6, 0.22, 0.12);
  for (let i = 0; i < 8; i++) {
   k.box(X.wood, '#6a563e', -13.6 + i * 3.7, 1.5, 1.5, 0.12, 3, 0.12);
   k.circ(-13.6 + i * 3.7, 1.5, 0.1, {tall: false});
  }
  k.box(X.conc, '#9a9488', -0.8, 0.03, 0.8, W, 0.08, 1.8);
  const s = k.at(11, 0, 8.5, -PI2);
  s.box(X.metal, '#4a4e50', 0, 3, 0, 0.3, 6, 0.3);
  const g = glowSign(s, 'motel', 0, 5, 0.26, 1.5);
  s.lamp(0, 4.5, 2, '#ffb27a', 26, 17, {flick: 0.62, mesh: g});
  s.circ(0, 0, 0.24);
  I.vending(k, 3.6, 0.35, 0, {col: '#1d4a5c', on: 1});
  car(k, 'sedan', -6, 6.5, 0.2, {use: 1, fuel: 6});
  car(k, 'hatch', 1, 6.8, 2.9, {lost: 3});
  k.item('scrap', 0.6, -3.4);
  k.spawn('runner', -9.6, -3.6, 0);
  k.spawn('crawler', 4, 5, 1);
 }
 {
  const k = siteAt(288, 14, 1),
   f = house(k, {
    name: 'General store',
    w: 11,
    d: 9,
    h: 3.4,
    mt: X.wood,
    col: '#8c8066',
    in: [X.wood, '#8d7b5c'],
    floor: [X.wood, '#6b5842'],
    trim: '#4d5a48',
    base: '#7a7266',
    roof: 'gable',
    rc: '#6a5a50',
    chim: 1,
    front: [
     {u: 5.5, w: 1.2, kind: 'door', main: 1, col: '#4c5a4c', ajar: 1},
     {u: 2.4, w: 2.6, y: 0.8, h: 1.7, kind: 'shop'},
     {u: 8.6, w: 2.6, y: 0.8, h: 1.7, kind: 'shop', board: 1}
    ],
    left: [{u: 4, w: 1.2, y: 1, h: 1.3}],
    right: [{u: 4, w: 1.2, y: 1, h: 1.3, kind: 'board'}]
   });
  k.box(X.wood, '#8c8066', 0, 4.3, 0.06, 11.2, 1.9, 0.12);
  k.sign('store', 0, 4.35, 0.14, 6.6, null, {back: false});
  k.box(X.corr, '#6a5a50', 0, 3.1, 1.1, 11.4, 0.05, 2.4, 0.14);
  for (const x of [-5.4, -1.9, 1.9, 5.4]) {
   k.box(X.wood, '#6a563e', x, 1.5, 2.1, 0.13, 3, 0.13);
   k.circ(x, 2.1, 0.1, {tall: false});
  }
  k.box(X.wood, '#7a6448', 0, 0.03, 1, 11.2, 0.1, 2.3);
  counter(f, 3.6, -3, PI2, 3, {till: 0.5});
  for (const x of [-3.6, -1.2]) shelf(f, x, -4.6, PI2, 4.4, {wood: 1});
  shelf(f, 0, -8.6, 0, 5, {wood: 1, h: 2.2, n: 5});
  I.crate(f, 4.6, -7.6, -PI2);
  I.drawer(f, 4.8, -3, -PI2);
  I.gunsafe(f, -4.8, -8.4, 0);
  lampHang(f, 0, 2.9, -4, 1);
  k.item('ammo', 3.6, -2.2, {h: 1.05});
  barrel(k, -4.7, 1.2, '#6a4a34');
  I.crate(k, 4.4, 1.1, 0);
  k.item('can', 7.2, -4);
 }
 // water tower
 {
  const k = siteAt(306, 24, -1),
   c = '#6a5a4c';
  for (const [a, b] of [
   [-1, -1],
   [1, -1],
   [1, 1],
   [-1, 1]
  ]) {
   k.bar(X.metal, c, a * 2.3, -0.3, b * 2.3, a * 1.7, 9, b * 1.7, 0.12, 8);
   k.circ(a * 2.3, b * 2.3, 0.2, {tall: false});
   k.bar(X.metal, c, a * 2.2, 1, b * 2.2, -b * 1.95, 5, a * 1.95, 0.035, 4);
   k.bar(X.metal, c, a * 1.95, 5, b * 1.95, -b * 1.7, 9, a * 1.7, 0.035, 4);
  }
  k.cyl(X.wood, '#7d6c54', 0, 11.2, 0, 2.7, 2.7, 4.4, 0, 0, 0, 20);
  for (const y of [9.6, 11, 12.6]) k.cyl(X.metal, '#4d5153', 0, y, 0, 2.74, 2.74, 0.1, 0, 0, 0, 20);
  k.cyl(X.metal, c, 0, 14.1, 0, 3, 0.1, 1.5, 0, 0, 0, 20);
  k.cyl(X.metal, c, 0, 4.5, 0, 0.12, 0.12, 9);
 }
 {
  const k = siteAt(246, 13, 1);
  wallFrontSmall(k, 9, 6, '#9a8468');
  k.sign('laundry', 0, 3.1, 0.1, 3);
 }
}
const wallFrontSmall = (k, w, d, col = '#b39a7c') => {
 k.uo = 2;
 k.box(X.plaster, col, 0, 1.5, -d / 2, w, 3, d);
 for (let i = 0; i < w / 3 - 1; i++) {
  const x = -w / 2 + 1.8 + i * 3;
  if (i === 1) {
   k.cb(X.wood, '#4d5a5a', x, 1.05, 0.02, 1, 2.1, 0.06, 0.01);
   k.box(X.wood, '#5c5040', x, 2.14, 0.03, 1.16, 0.08, 0.1);
  } else {
   k.box(X.glass, '#11171a', x, 1.55, 0.012, 1.5, 1.2, 0.02);
   for (const e of [-1, 0, 1]) k.box(X.wood, '#5c5040', x + e * 0.74, 1.55, 0.03, 0.07, 1.26, 0.07);
   for (const e of [-1, 1]) k.box(X.wood, '#5c5040', x, 1.55 + e * 0.6, 0.03, 1.6, 0.07, 0.09);
   if (R() < 0.6) for (let j = 0; j < 4; j++) k.box(X.wood, '#8a7352', x, 1.1 + j * 0.3, 0.06, 1.7, 0.2, 0.025, 0, 0, (R() - 0.5) * 0.12);
  }
 }
 k.box(X.conc, '#8a867c', 0, 3.06, -d / 2, w + 0.3, 0.14, d + 0.3);
 k.col(-w / 2, -d, w / 2, 0);
};
// ---- landmarks of the desert ----
const hangY = (k, x, z) => ground(k.wx(x, z), k.wz(x, z)) - k.y,
 arc = (k, mt, col, f, r, n = 8, s = 7) => {
  let p = f(0);
  for (let i = 1; i <= n; i++) {
   const q = f(i / n);
   k.bar(mt, col, ...p, ...q, typeof r === 'function' ? r(i / n) : r, s);
   p = q;
  }
 };
function giants() {
 // a cargo ship the sea left behind
 {
  const k = siteAt(24, 42, -1).at(0, -1.2, 0, 0.55),
   L = 22,
   hw = t => 5.4 * (1 - max(0, t) ** 2.6) * (1 - max(0, -t) ** 7 * 0.45),
   st = [-1, -0.9, -0.6, -0.2, 0.2, 0.5, 0.72, 0.88, 0.97, 1].map(t => [t * L * (t > 0.9 ? 1.03 : 1), t]),
   g = loft(st, ([, t]) => {
    const w = max(0.12, hw(t)),
     up = 8 + 3.4 * max(0, t) ** 3 + (t < -0.7 ? 1 : 0),
     r = [
      [w * 0.25, 0],
      [w * 0.62, 1.1],
      [w * 0.86, 3.2],
      [w * (1 + 0.12 * max(0, t)), up * 0.72],
      [w * (1.06 + 0.3 * max(0, t)), up]
     ];
    return [...r, ...r.map(([x, y]) => [-x, y]).reverse(), r[0]];
   });
  k.wp = {r: 99, a: 0.1, b: 0.03, f: 0, x: k.x, z: k.z, y: k.y};
  k.geo(X.metal, '#8a3f2a', g);
  for (const e of [-1, 1]) {
   for (let i = 0; i < 13; i++) {
    const t = -0.85 + i * 0.115,
     w = hw(t);
    k.cb(X.metal, '#3a4650', e * (w * 1.05 + 0.02), 8.15, t * L, 0.3, 1.1, 2.9, 0.05, 0, -e * max(0, t) ** 2 * 0.35);
    if (i % 2) k.cyl(X.glass, '#0c1114', e * (w * 1.0 + 0.06), 6.2, t * L, 0.34, 0.34, 0.2, 0, 0, PI2, 10);
    k.bar(X.chrome, '#75797c', e * w * 0.98, 8.6, t * L, e * w * 0.98, 9.6, t * L, 0.05, 4);
   }
   k.cb(X.metal, '#26282a', e * 3.9, 7.4, 17.2, 0.5, 1.5, 1, 0.15, 0.2);
   for (let i = 0; i < 8; i++)
    k.geo(X.metal, '#3a3029', (CG.lk ??= new V.TorusGeometry(0.26, 0.08, 5, 9)), e * (4.1 + i * 0.05), 6.6 - i * 0.62, 17.4 + i * 0.1, 0, i % 2 ? PI2 : 0, 0);
   k.sign('keep', e * 0, -9, 0, 0.1);
  }
  k.box(X.wood, '#7a6448', 0, 8.3, -2, 9.6, 0.2, 36);
  k.cb(X.metal, '#cfc8b4', 0, 10.4, -15, 8.6, 4.2, 7, 0.3);
  k.cb(X.metal, '#cfc8b4', 0, 13.8, -15.4, 7, 2.8, 5, 0.3);
  k.cb(X.metal, '#8a3f2a', 0, 15.5, -15.2, 8.4, 0.4, 6.2, 0.12);
  for (let i = -3; i < 4; i++) k.cb(X.glass, '#10171b', i * 0.95, 14, -12.86, 0.75, 1.1, 0.1, 0.04);
  for (let i = -3; i < 4; i++) k.cyl(X.glass, '#10171b', i * 1.1, 10.8, -11.46, 0.32, 0.32, 0.16, PI2, 0, 0, 10);
  k.cyl(X.metal, '#a8842a', 0, 18, -17, 1.5, 1.2, 5, -0.1, 0, 0, 14);
  k.cyl(X.metal, '#26282a', 0, 19.6, -17.15, 1.4, 1.33, 1, -0.1, 0, 0, 14);
  for (const z of [-6, 6]) {
   k.cyl(X.metal, '#a8842a', 0, 14, z, 0.42, 0.26, 11.6, 0, 0, 0.05, 9);
   k.bar(X.metal, '#a8842a', 0, 10, z, 4.8, 17, z + 3, 0.2, 6);
   k.bar(X.chrome, '#3a3d40', 0, 19, z, 4.8, 17, z + 3, 0.04, 4);
   k.bar(X.chrome, '#3a3d40', 4.8, 17, z + 3, 5.4, 11.5, z + 3.2, 0.03, 4);
  }
  container(k, -1.8, 0, PI2, '#4a6a5a', {y: 8.4, nocol: 1});
  container(k, 1, 2.9, PI2 + 0.2, '#8a5a2a', {y: 8.4, nocol: 1});
  for (let i = 0; i < 9; i++)
   k.quad(X.plain, '#020202', [
    [5.52, 1 + i * 0.3, -6 + R()],
    [5.52, 1 + i * 0.3, -1 - R()],
    [5.6, 1.3 + i * 0.3, -1.4 - R()],
    [5.6, 1.3 + i * 0.3, -6 + R()]
   ]);
  for (let i = -5; i <= 5; i++) k.circ(0, i * 3.6, 4.6);
  const q = siteAt(24, 18, -1);
  I.crate(q.at(8, hangY(q, 8, 0), 0), 0, 0, 0.3, {col: '#59603f'});
  I.toolbox(q.at(6.5, hangY(q, 6.5, 0.6), 0.6), 0, 0, -0.2);
 }
 // bones of something huge
 {
  const k = siteAt(-165, 31, 1).at(0, -0.4, 0, 0.35),
   c = '#b9ab8c',
   B = X.bone,
   sp = t => [sin(t * 3) * 1.1, 2.2 + 3 * sin(t * 2.4), -15 + t * 30];
  arc(
   k,
   B,
   c,
   t => [sin(t * 3) * 1.1, 2.2 + 3 * sin(t * 2.4), -15 + t * 30],
   t => 0.62 - 0.4 * t,
   16,
   12
  );
  arc(
   k,
   B,
   c,
   t => [0.15 + 0.75 * t, 4.23 - 1.5 * t * t, 15 + 1.7 * t],
   t => 0.24 + 0.1 * t,
   5,
   10
  );
  for (let i = 0; i < 22; i++) {
   const t = 0.015 + i * 0.044,
    a = sp(t),
    b = sp(t + 0.02),
    r = 0.62 - 0.4 * t;
   k.bar(B, c, a[0], a[1], a[2], b[0], b[1], b[2], r * 1.32, 12);
   k.bar(B, c, a[0], a[1] + r * 0.8, a[2], b[0] + (R() - 0.5) * 0.2, b[1] + r * 2.5, b[2] + 0.35, r * 0.3, 7);
  }
  for (let i = 0; i < 9; i++)
   for (const e of [-1, 1]) {
    const u = i / 8,
     z = -10 + u * 18,
     h = 2.2 + 3 * sin(((z + 15) / 30) * 2.4),
     x0 = sin((z + 15) / 10) * 1.1,
     w = 5.2 * sin(0.6 + u * 2.1);
    arc(
     k,
     B,
     c,
     t => [x0 + e * w * sin(t * 2.5), h * (1 - t) + 1.8 * sin(t * PI) - t * 0.5, z - t * t * 1.6],
     t => 0.36 - 0.2 * t,
     9,
     9
    );
   }
  const ball = (x, y, z, a, b, d, rx = 0) => {
   const g = new V.SphereGeometry(1, 22, 16);
   g.scale(a, b, d);
   k.geo(B, c, g, x, y, z, rx);
  };
  ball(0.9, 2.35, 17.3, 1.75, 1.45, 2.3, 0.1);
  ball(0.9, 1.75, 20.6, 1.15, 0.8, 2.9, 0.14);
  for (const e of [-1, 1]) {
   ball(0.9 + e * 1.35, 3, 18.5, 0.6, 0.42, 0.95, 0.2);
   ball(0.9 + e * 1.15, 1.35, 17.2, 0.6, 0.5, 2);
   for (let i = 0; i < 7; i++) k.cyl(B, '#d8ccb0', 0.9 + e * (1.02 - i * 0.05), 1.02 - i * 0.03, 19.4 + i * 0.55, 0.02, 0.11, 0.42, PI, 0, 0, 6);
  }
  k.cb(B, '#a39473', 0.9, 0.4, 20, 2.6, 0.6, 6, 0.25, 0.06);
  for (const e of [-1, 1]) k.cyl(X.plain, '#100c08', 0.9 + e * 1.55, 2.5, 18.4, 0.62, 0.5, 0.6, 0, 0, PI2, 10);
  for (let i = -4; i <= 5; i++) k.circ(i > 3 ? 0.9 : 0, i * 3.8, i > 3 ? 1.7 : 0.7, {tall: false});
 }
 // a digging wheel from the mine
 {
  const k = siteAt(190, 34, -1).at(0, 0, 0, 0.5),
   c = '#a8752a';
  k.geo(X.metal, c, new V.TorusGeometry(7, 0.7, 8, 26), 0, 5.4, 0);
  k.geo(X.metal, '#5a4a3c', new V.TorusGeometry(4.6, 0.3, 6, 20), 0, 5.4, 0);
  k.cyl(X.metal, '#3a3d40', 0, 5.4, 0, 1.3, 1.3, 2.6, PI2);
  for (let i = 0; i < 10; i++) {
   const a = i * 0.628;
   k.bar(X.metal, c, cos(a) * 1, 5.4 + sin(a), 0, cos(a) * 6.6, 5.4 + sin(a) * 6.6, 0, 0.24, 6);
   k.cb(X.metal, '#6a4a34', cos(a) * 7.9, 5.4 + sin(a) * 7.9, 0, 2, 2.2, 2.2, 0.25, 0, 0, a);
   for (let j = -1; j < 2; j++) k.cyl(X.chrome, '#75797c', cos(a + 0.17) * 8.8, 5.4 + sin(a + 0.17) * 8.8, j * 0.7, 0.22, 0.05, 0.9, 0, 0, a + 0.4, 5);
  }
  k.cb(X.metal, c, 3, 5.8, -6, 3, 2.2, 13, 0.3, 0.12);
  k.cb(X.metal, '#cfc8b4', 4, 4.2, -13, 4, 3.6, 4, 0.3);
  k.cb(X.glass, '#10171b', 4, 5, -10.95, 3, 1.4, 0.1, 0.04);
  for (const e of [-1, 1]) k.cb(X.metal, '#3a3d40', 4 + e * 2.6, 1, -13, 1.5, 2.4, 8, 0.7);
  for (let i = -3; i <= 3; i++) k.circ(i * 2.2, 0, 1.5);
  for (let i = 0; i < 4; i++) k.circ(4, -9 - i * 2, 2.8);
 }
}
// ---- forest ----
const logPile = (k, x, z, ry, L = 6) => {
 const q = k.at(x, 0, z, ry);
 q.y = ground(q.x, q.z);
 for (let j = 0; j < 3; j++)
  for (let i = 0; i < 4 - j; i++) {
   const r = 0.36 + R() * 0.09;
   q.cyl(M.bark, '#fff', (R() - 0.5) * 0.4, 0.38 + j * 0.66, (i - (3 - j) / 2) * 0.8, r, r * 0.92, L, 0, 0, PI2, 10, false);
   for (const e of [-1, 1]) q.cyl(X.wood, '#c9a26a', (e * L) / 2, 0.38 + j * 0.66, (i - (3 - j) / 2) * 0.8, r * 0.95, r * 0.95, 0.04, 0, 0, PI2, 10);
  }
 for (const e of [-1, 1]) for (const g of [-1, 1]) q.bar(X.wood, '#5c4a38', e * L * 0.3, -0.3, g * 1.8, e * L * 0.3, 1.6, g * 1.95, 0.1, 6);
 q.col(-L / 2, -1.6, L / 2, 1.6, {tall: false});
};
function woods() {
 // a giant that fell long ago; the road runs under it
 {
  const k = roadAt(382);
  k.geo(
   M.bark,
   '#ffffff',
   bent(
    (t, o) => o.set(-15 + t * 32, -1.2 + 8.6 * sin(0.12 + t * 2.55), sin(t * 5) * 1.4),
    t => 1.75 - 0.7 * t + 0.9 * Math.exp(-t * 14),
    12,
    18,
    0.14,
    9
   )
  );
  for (let i = 0; i < 7; i++) {
   const t = 0.3 + i * 0.1,
    x = -15 + t * 32,
    y = -1.2 + 8.6 * sin(0.12 + t * 2.55);
   k.geo(
    M.bark,
    '#ffffff',
    bent(
     (u, o) => o.set(x + u * (i % 2 ? 1.5 : 3), y + 1 + u * (2 + (i % 3)), sin(t * 5) * 1.4 + (i % 2 ? 1 : -1) * u * 3),
     u => 0.42 * (1 - u) + 0.03,
     6,
     5,
     0.12,
     3
    )
   );
  }
  for (let i = 0; i < 12; i++) {
   const t = 0.2 + i * 0.055,
    x = -15 + t * 32,
    y = -1.2 + 8.6 * sin(0.12 + t * 2.55);
   k.cb(X.cloth, '#3f4a24', x, y + 1.25 - 0.5 * t, sin(t * 5) * 1.4 + (R() - 0.5), 1.7, 0.5, 1.5, 0.2, 0, R(), (R() - 0.5) * 0.4);
   if (i % 2) k.bar(X.plain, '#2c3518', x, y - 1, sin(t * 5) * 1.4, x + 0.1, y - 1.8 - R() * 0.9, sin(t * 5) * 1.4, 0.03, 3);
  }
  k.circ(-13.2, 0.6, 2.4);
  k.circ(15.2, -1, 1.5);
 }
 // ranger's house on a stone foot
 {
  const k = siteAt(425, 15, 1),
   f = house(k, {
    name: "Ranger's house",
    w: 8.4,
    d: 7,
    h: 3,
    mt: X.wood,
    col: '#7a5a3a',
    in: [X.wood, '#8d7b5c'],
    floor: [X.wood, '#6b5842'],
    trim: '#38402a',
    stone: 1,
    roof: 'gable',
    pitch: 0.82,
    rc: '#4a3a2a',
    rm: X.wood,
    chim: 1,
    front: [
     {u: 4.2, w: 1.1, kind: 'door', main: 1, col: '#38402a', ajar: 1},
     {u: 1.7, w: 1.4, y: 1, h: 1.2},
     {u: 6.7, w: 1.4, y: 1, h: 1.2, kind: 'board'}
    ],
    right: [{u: 3.5, w: 1.3, y: 1, h: 1.2}],
    left: [{u: 3.5, w: 1.3, y: 1, h: 1.2}]
   });
  I.bed(f, -3.2, -5.4, 0, {wood: 1});
  I.locker(f, 3.7, -2.4, -PI2);
  I.gunsafe(f, 3.55, -6, -PI2);
  stove(f, 0.6, -6.5, 0);
  table(f, -2, -1.5, 0);
  chair(f, -2, -2.3, 0);
  bench2(f, 1.8, -6.4, 0, 1.6);
  I.radio(f, -2, -1.5, 0.3, {y: 0.77});
  I.drawer(f, -1.3, -6.6, 0, {top: 1});
  f.sign('map', -4.05, 1.7, -1.6, 1.1, null, {ry: PI2, back: false});
  lampHang(f, 0, 2.5, -3.4, 1);
  k.sign('ranger', 0, 3.5, 0.42, 3.2, null, {rz: -0.03});
  I.crate(k, -3, 1, 0.1);
  k.item('ammo', 3.1, -4.6);
  logPile(k, 8, -3, 0.2, 4);
  barrel(k, 3.4, 0.9, '#3f5a40');
 }
 // raiders among the logs
 {
  const k = siteAt(530, 24, 1);
  campSite('loggers', k, {col: '#4a4a30', cars: [['pickup', 11, 7.5, PI2]]});
  logPile(k, -11, -3, 0.3);
  logPile(k, -11.5, 4, -0.15);
  logPile(k, 3, -10.5, 0, 8);
  k.item('antidote', 1.4, -7, {h: 0.1});
  for (let i = 0; i < 6; i++) {
   const x = -9 + i * 3.4;
   k.cyl(M.bark, '#fff', x, 0.35 + hangY(k, x, 9.5), 9.5 + (i % 2), 0.62, 0.45, 0.9, 0, 0, 0, 9);
  }
 }
 // sawmill: the forest garage
 {
  const k = siteAt(610, 16, 1),
   W = 22,
   D = 12;
  const f = house(k, {
   name: 'Hollow Creek sawmill',
   w: W,
   d: D,
   h: 4.8,
   mt: X.wood,
   col: '#8a6a44',
   in: [X.wood, '#7d6a4c'],
   floor: [X.wood, '#5f4d38'],
   ceil: false,
   trim: '#4a2c1c',
   stone: 1,
   roof: 'gable',
   pitch: 0.62,
   rc: '#6a4436',
   front: [
    {u: 6, w: 5.4, y: 0, h: 3.8, kind: 'roller', shut: 0.12, main: 1, col: '#6a7a70'},
    {u: 11.6, w: 1.1, kind: 'door', col: '#4c5a4c', ajar: 1},
    {u: 15, w: 2, y: 1.1, h: 1.4},
    {u: 18.8, w: 2, y: 1.1, h: 1.4, kind: 'board'}
   ],
   left: [{u: 6, w: 2, y: 1.3, h: 1.3}],
   right: [{u: 6, w: 2, y: 1.3, h: 1.3}]
  });
  workshop(f, W, D);
  f.cb(X.metal, '#4a5a4a', 3, 0.5, -4.2, 5.5, 0.9, 1.3, 0.06);
  f.cyl(X.chrome, '#a5a9ab', 3, 1.05, -4.2, 0.85, 0.85, 0.03, PI2, 0, 0, 22);
  f.cyl(M.bark, '#fff', 5.2, 1.25, -4.2, 0.36, 0.3, 3.4, 0, 0, PI2, 10);
  f.col(0.2, -4.9, 5.8, -3.5, {tall: false});
  I.drawer(f, 8.6, -7.4, -PI2, {metal: 1});
  I.medbox(f, 10.7, -4.6, -PI2);
  lampHang(f, -5, 3.7, -5, 1, {i: 18, d: 15, flick: 0.7});
  lampHang(f, 5, 3.7, -6, 1, {i: 12, d: 12});
  bayMarks(k.at(0, 0, 6, PI2), 0, 0, 4.6, 11);
  bench2(k, 2.6, 0.6, 0, 2.6);
  I.toolbox(k, 3.5, 0.5, 0, {y: 0.97});
  garage('mill', 'Hollow Creek sawmill', k, 0, 6, 2.6, 1.5);
  const g = glowSign(k, 'mill', -5, 4.75, 0.4, 3.8);
  k.lamp(-4, 4, 3, '#ffbd80', 30, 17, {mesh: g});
  logPile(k, -15, -3, PI2 * 0.9);
  logPile(k, 15, 1, PI2);
  k.cyl(X.metal, '#5a4a3c', 8.6, 7.5, -9, 0.55, 0.42, 9, 0, 0, 0.04, 12);
  k.cyl(X.metal, '#3a3029', 8.4, 12.2, -9, 0.8, 0.3, 0.7, 0, 0, 0, 12);
  stack(k, 5.4, 0.9, 4);
  k.item('scrap', -8.5, -4, {h: 0.1});
  k.item('ammo', 8.4, -8.6);
  k.spawn('runner', 7, -9, 2);
  k.spawn('crawler', -13, 6, 1);
 }
}
// ---- snow ----
function pass() {
 const S = {snow: 1};
 {
  const k = siteAt(835, 15, -1),
   W = 20,
   D = 11,
   f = house(k, {
    name: 'Mountain rescue',
    w: W,
    d: D,
    h: 4.4,
    mt: X.wood,
    col: '#8a2f24',
    in: [X.wood, '#a58a62'],
    floor: [X.conc, '#8d8a82'],
    ceil: false,
    trim: '#d8d2c2',
    stone: 1,
    roof: 'gable',
    pitch: 0.72,
    rc: '#3a3d40',
    chim: 1,
    ...S,
    front: [
     {u: 5.4, w: 5, y: 0, h: 3.6, kind: 'roller', shut: 0.1, main: 1, col: '#a8842a'},
     {u: 10.4, w: 1.1, kind: 'door', col: '#d8d2c2', ajar: 1},
     {u: 13.6, w: 1.8, y: 1.1, h: 1.3},
     {u: 17.2, w: 1.8, y: 1.1, h: 1.3}
    ],
    left: [{u: 5.5, w: 1.6, y: 1.2, h: 1.2}],
    right: [{u: 5.5, w: 1.6, y: 1.2, h: 1.2}]
   });
  workshop(f, W, D);
  I.bed(f, 4.4, -9.5, 0, {side: -0.8});
  I.bed(f, 6.3, -9.5, 0, {side: -0.8, col: '#6a4f44'});
  I.radio(f, 2.2, -1.1, PI, {y: 0.77});
  table(f, 2.2, -1.1, 0);
  stove(f, 3, -5.6, 0);
  sofa(f, 5.4, -4.4, PI, '#4a5a44');
  I.medbox(f, 9.75, -3, -PI2);
  f.item('antidote', 9.1, -3.2, {h: 0.1});
  lampHang(f, -5, 3.4, -5, 1, {i: 18, d: 15});
  lampHang(f, 5, 3.4, -5, 1, {i: 12, d: 12, c: '#ff9a50'});
  f.sign('map', 7, 1.8, -10.7, 1.4);
  bayMarks(k.at(0, 0, 5.6, PI2), 0, 0, 4.6, 11);
  bench2(k, 2.2, 0.6, 0, 2.6);
  I.toolbox(k, 3, 0.5, 0, {y: 0.97});
  garage('rescue', 'Mountain rescue', k, 0, 5.6, 2.2, 1.5);
  const g = glowSign(k, 'rescue', -4.6, 4.75, 1.28, 3.2);
  k.lamp(-3, 3.8, 3, '#ffb070', 30, 17, {mesh: g});
  k.bar(X.metal, '#a3231c', 11.6, 0, -4, 11.6, 11, -4, 0.16, 6);
  for (let i = 0; i < 4; i++) k.bar(X.metal, '#d8d2c2', 11.6, 1.5 + i * 2.5, -4, 11.6, 2.6 + i * 2.5, -4, 0.18, 6);
  for (const e of [-1, 1]) k.bar(X.chrome, '#55595b', 11.6, 10.6, -4, 11.6 + e * 3, 0, -4 + e * 2, 0.02, 3);
  const m = glowBox(k, 11.6, 11.2, -4, 0.3, 0.3, 0.3, '#ff4a30');
  k.lamp(11.6, 11, -4, '#ff4a30', 14, 16, {flick: 0.6, mesh: m});
  k.item('can', 8.8, -1.4);
  barrel(k, 6.4, 0.9, '#8a2f24');
 }
 {
  const k = siteAt(962, 14, 1),
   f = house(k, {
    name: 'Mountain inn',
    w: 14,
    d: 9,
    h: 3.5,
    mt: X.plaster,
    col: '#c9b48c',
    in: [X.wood, '#7d5f40'],
    floor: [X.wood, '#5f4530'],
    trim: '#4a2c1c',
    stone: 1,
    roof: 'gable',
    pitch: 0.98,
    gm: X.wood,
    rc: '#3d4a4a',
    chim: 1,
    ...S,
    front: [
     {u: 7, w: 1.3, kind: 'door', main: 1, col: '#3d5a4a', ajar: 1},
     {u: 2.8, w: 2, y: 1, h: 1.4},
     {u: 11.2, w: 2, y: 1, h: 1.4}
    ],
    left: [{u: 4.5, w: 1.5, y: 1, h: 1.3}],
    right: [{u: 4.5, w: 1.5, y: 1, h: 1.3, kind: 'board'}]
   });
  counter(f, -3.6, -6.6, 0, 4.4, {till: 1});
  shelf(f, -3.6, -8.6, 0, 4, {wood: 1, h: 2.2, n: 5});
  I.fridge(f, -0.6, -8.4, 0);
  for (const x of [-4.6, 3.8]) (table(f, x, -2.6, 0, 1.6, 0.9), chair(f, x, -3.6, 0), chair(f, x + 0.3, -1.6, PI));
  k.box(X.brick, '#7a4434', 6.4, 1.5, -6, 1, 3, 2.4);
  f.col(5.9, -7.2, 6.9, -4.8);
  k.fire(5.6, -6, 0.5, 0.1);
  f.lamp(5, 1.2, -6, '#ff8a3a', 14, 12, {flick: 0.92});
  I.drawer(f, 3.4, -8.5, 0, {top: 1});
  I.locker(f, 5, -8.4, 0);
  lampHang(f, 0, 3, -4, 1, {flick: 0.8});
  sofa(f, 3.6, -6.2, PI2);
  k.sign('inn', 0, 4.9, 0.42, 3.4, null, {rz: 0.03});
  k.item('scrap', -6, -8);
  k.item('can', 6, -1.4);
  k.spawn('runner', -5.6, -7.6, 2);
  // three snowmen that face the door
  for (const [x, z] of [
   [-8.6, 4],
   [-10.4, 2.6],
   [-9.4, 6]
  ]) {
   const q = k.at(x, hangY(k, x, z), z, Math.atan2(-x, -z + 0)),
    g = (CG.sn ??= new V.SphereGeometry(1, 18, 14));
   q.geo(X.plain, '#8f9aa6', g, 0, 0.5, 0, 0, 0, 0, 0.75);
   q.geo(X.plain, '#98a3ae', g, 0.05, 1.45, 0, 0, 0, 0, 0.52);
   q.geo(X.plain, '#98a3ae', g, 0, 2.15, 0.05, 0, 0, 0, 0.36);
   for (const e of [-1, 1]) {
    q.cyl(X.plain, '#050505', e * 0.13, 2.22, 0.37, 0.06, 0.05, 0.08, PI2);
    q.bar(M.bark, '#fff', e * 0.4, 1.6, 0, e * 1.3, 2.3 + e * 0.2, 0.3, 0.035, 4);
   }
   for (let i = -3; i < 4; i++) q.box(X.plain, '#050505', i * 0.05, 2.02 - abs(i) * -0.012, 0.39, 0.03, 0.05, 0.03);
   q.circ(0, 0, 0.7, {tall: false});
  }
 }
 for (const [s, o, y, c] of [
  [878, 9.5, 0.2, '#4a6a5a'],
  [792, -9.8, 2.9, '#8a5a2a']
 ])
  lorry(new At(roadX(s), 0, -s), o, 0, y, {box: c, open: 0.8, use: 1});
 {
  const k = siteAt(884, 17, -1);
  k.spawn('runner', 2, 0, 1);
 }
}
// ---- the dead city ----
const CY = 15.13,
 FR = 10.2;
const cityShop = (k, o) => {
 const {w, d} = o;
 const f = house(k, {
  h: 3.7,
  roof: 'x',
  in: [X.plaster, o.ic || '#9a917c'],
  floor: [X.tile, o.fc || '#8f8a7d'],
  posts: 0,
  crook: 0.012,
  flare: 0.004,
  trim: o.trim || '#3d4244',
  front: [
   {u: w / 2, w: 1.4, kind: 'door', main: 1, glass: 1, metal: 1, h: 2.4, ajar: 1, col: o.dc || '#3d4a50'},
   {u: (w / 2 - 0.9) / 2 + 0.1, w: w / 2 - 1.6, y: 0.6, h: 2.1, kind: 'shop'},
   {u: w - (w / 2 - 0.9) / 2 - 0.1, w: w / 2 - 1.6, y: 0.6, h: 2.1, kind: 'shop', board: o.board}
  ],
  back: [{u: 2, w: 1, kind: 'door', metal: 1, col: '#56616a'}],
  ...o
 });
 const c = o.sc || '#5d3a2c';
 k.cb(X.wood, c, 0, 3.3, 0.25, w + 0.1, 0.95, 0.5, 0.08);
 k.sign(o.sign, 0, 3.32, 0.52, min(w - 1.5, 5.4), null, {back: false});
 for (const e of [-1, 1]) k.cb(X.conc, '#9d978a', e * (w / 2 - 0.22), 1.85, 0.1, 0.5, 3.7, 0.5, 0.08);
 const a = o.aw || '#6d3a30';
 if (o.awn !== 0) {
  const n = max(3, Math.round(w / 1.3));
  for (let i = 0; i < n; i++) {
   const x = -w / 2 + 0.3 + ((i + 0.5) * (w - 0.6)) / n;
   k.box(X.cloth, i % 2 ? a : '#c9bfa4', x, 2.62, 1.05, (w - 0.6) / n, 0.05, 1.7, 0.42 + (R() - 0.5) * 0.05);
   k.box(X.cloth, i % 2 ? a : '#c9bfa4', x, 2.12, 1.82, (w - 0.6) / n, 0.34, 0.03, 0, 0, (R() - 0.5) * 0.08);
  }
 }
 tower(k, {w, d, y0: 3.7, floors: o.floors || 4, mt: o.mt, col: o.col, band: 2, lintel: 1, ...o.tw});
 return f;
};
function ruin(k, w, d, floors, col) {
 k.crook(0.03, 0.004);
 for (let f = 0; f < floors; f++) {
  const u = 1 - (f / floors) * 0.75,
   y = f * 3.1;
  k.box(X.conc, '#8a857a', (-w / 2) * (1 - u), y + 3, -d / 2, w * u, 0.3, d * u, 0.02 * f, 0, 0.03 * f);
  for (let i = 0; i <= 4; i++) {
   const x = -w / 2 + 0.4 + (i * (w - 0.8)) / 4;
   if (x > -w / 2 + w * u) break;
   k.box(X.brick, col, x, y + 1.5, -0.3, 0.8, 3, 0.6);
   k.box(X.conc, '#9d978a', x, y + 1.5, -d * 0.6, 0.6, 3, 0.6);
   if (R() < 0.6) k.box(X.brick, col, x + (w - 0.8) / 8, y + 0.6, -0.3, (w - 0.8) / 4 - 0.7, 1.2 + R(), 0.4);
  }
  for (let i = 0; i < 6; i++) {
   const x = -w / 2 + w * u - 0.2,
    z = -R() * d * u;
   k.bar(X.metal, '#5a3a28', x - 0.6, y + 3, z, x + 0.5 + R(), y + 2.4 + R(), z + (R() - 0.5), 0.03, 4);
  }
 }
 k.box(X.brick, col, -w / 2 + 0.2, floors * 1.5, -d / 2, 0.4, floors * 3, d);
 k.box(X.brick, col, 0, 2, -d + 0.2, w, 4, 0.4);
 rubble(k, w * 0.2, -2.5, 5.5, 2.2, 60);
 k.col(-w / 2, -d, w / 2, -0.2);
}
function skyline(s, sd, w, h, col) {
 const k = siteAt(s, 40, sd, {y: 15}),
  d = 14;
 k.crook(0.045, 0.0015, -7);
 k.box(X.conc, col, 0, h / 2, -d / 2, w - 1, h, d - 1);
 const n = Math.round(w / 2.4);
 for (let i = 0; i <= n; i++) k.box(X.conc, col, -w / 2 + (i * w) / n, h / 2, -0.1, 0.7, h, 0.9);
 for (let y = 4; y < h; y += 3.6) {
  k.box(X.conc, '#8a857a', 0, y, -d / 2, w + 0.3, 0.9, d + 0.3);
  k.box(X.glass, R() < 0.1 ? '#4b463c' : '#10151a', 0, y + 1.8, -0.4, w - 1.2, 2.6, 0.1);
 }
 k.box(X.conc, '#77736a', (R() - 0.5) * w * 0.4, h + 1.6, -d / 2, w * 0.4, 3.4, d * 0.5);
 k.bar(X.metal, '#3a3d40', w * 0.2, h, -4, w * 0.2, h + 9, -4, 0.14, 4);
 k.col(-w / 2, -d, w / 2, 0);
 // what makes an outline: broken walls on the roof, bare steel, tanks, balconies, a lamp left on
 const r0 = R;
 R = cR;
 const u = (a, b) => a + (b - a) * R(),
  kind = R();
 for (let i = 0; i < n; i++)
  for (const z of [-0.5, -d + 0.6]) {
   const q = u(0.4, 1) * (kind < 0.45 ? u(0.5, 4.2) : 1.1);
   k.box(X.conc, col, -w / 2 + ((i + 0.5) * w) / n, h + q / 2, z, (w / n) * (q > 2 ? 0.62 : 1), q, 0.7);
  }
 if (kind < 0.35) {
  const f = 1 + floor(R() * 3),
   W = w * u(0.55, 0.95),
   x0 = (R() - 0.5) * (w - W);
  for (let j = 0; j <= f; j++) {
   const y = h + j * 3.3;
   for (const z of [-1, -d + 1]) k.box(X.metal, '#4a3a30', x0, y, z, W, 0.35, 0.35);
   if (j < f)
    for (let i = 0; i <= 3; i++)
     for (const z of [-1, -d + 1]) {
      if (j === f - 1 && R() < 0.35) continue;
      k.box(X.metal, '#4a3a30', x0 - W / 2 + (i * W) / 3, y + 1.65, z, 0.32, 3.3, 0.32, 0, 0, j === f - 1 ? u(-0.08, 0.08) : 0);
     }
   for (let i = 0; i <= 3; i++) k.box(X.metal, '#4a3a30', x0 - W / 2 + (i * W) / 3, y, -d / 2, 0.28, 0.28, d - 2);
  }
 } else if (kind < 0.75) {
  const x = u(-0.3, 0.3) * w,
   z = -u(4, d - 3),
   r = u(1.3, 1.9);
  for (const a of [-1, 1])
   for (const b of [-1, 1]) k.bar(X.metal, '#3a3430', x + a * r * 0.75, h, z + b * r * 0.75, x + a * r * 0.6, h + 2.6, z + b * r * 0.6, 0.12, 5);
  k.cyl(X.wood, '#5a4836', x, h + 4.1, z, r, r * 0.94, 3, 0, 0, 0, 16);
  k.cyl(X.metal, '#3f4448', x, h + 6.1, z, r * 1.08, 0.1, 1.1, 0, 0, 0, 16);
  for (const y of [3.1, 4.2, 5.2]) k.cyl(X.metal, '#2a2522', x, h + y, z, r * 1.02, r * 1.02, 0.09, 0, 0, 0, 16);
 } else {
  const x = u(-0.25, 0.25) * w,
   L = w * 0.6;
  for (let i = 0; i <= 4; i++) {
   k.bar(X.metal, '#33302d', x - L / 2 + (i * L) / 4, h, -1.4, x - L / 2 + (i * L) / 4, h + 5.6, -1.1, 0.1, 5);
   k.bar(X.metal, '#33302d', x - L / 2 + (i * L) / 4, h + 3.6, -1.2, x - L / 2 + (i * L) / 4, h, -3.4, 0.07, 4);
  }
  for (let i = 0; i < 9; i++)
   if (R() < 0.72)
    k.box(
     X.corr,
     pk(['#7a6a52', '#5a6468', '#6f4a38']),
     x - L / 2 + ((i + 0.5) * L) / 9,
     h + 3.7,
     -1,
     (L / 9) * 0.96,
     3.4,
     0.08,
     0,
     0,
     R() < 0.2 ? u(-0.2, 0.2) : 0
    );
 }
 {
  const c = R() < 0.5 ? -1 : 1,
   x = c * w * 0.27;
  for (let y = 5.8; y < h - 3; y += 3.6)
   if (R() < 0.8) {
    k.box(X.conc, '#6f6b63', x, y - 1.2, 0.75, 3, 0.16, 1.5);
    k.box(X.conc, col, x, y - 0.7, 1.45, 3, 0.85, 0.1);
    for (const e of [-1, 1]) k.box(X.conc, col, x + e * 1.45, y - 0.7, 0.75, 0.1, 0.85, 1.5);
   }
 }
 for (let i = 0; i < 3; i++)
  if (R() < 0.5) {
   const y = 4 + floor(R() * max(1, (h - 6) / 3.6)) * 3.6 + 1.8;
   k.box(X.bulb, pk(['#6a4218', '#573814', '#34464e']), -w / 2 + ((floor(R() * n) + 0.5) * w) / n, y, -0.33, w / n - 0.9, 1.7, 0.05);
  }
 for (let i = 0; i < 4; i++) k.box(X.metal, '#6a6d6c', u(-0.4, 0.4) * w, h + 0.5, -u(2, d - 2), u(1, 2), 1, u(0.8, 1.6));
 R = r0;
}
function city() {
 const sl = (x0, s0, x1, s1) => {
   const k = chunkAt((s0 + s1) / 2);
   k.quad(X.slab, '#a9a498', [
    [x0, 0.02, -s0 - k.z],
    [x1, 0.02, -s0 - k.z],
    [x1, 0.02, -s1 - k.z],
    [x0, 0.02, -s1 - k.z]
   ]);
  },
  chunkAt = s => new At(0, CY, -s, 0, {ex: 0.7, uo: 0}),
  ED = [1043, ...CROSS.flatMap(c => [c - 6.2, c + 6.2]), 1503];
 // pavements, kerbs, lines on the road
 for (let i = 0; i < ED.length; i += 2)
  for (let s = ED[i]; s < ED[i + 1] - 0.1;) {
   const e = min(ED[i + 1], s + 20, (floor(s / CH) + 1) * CH);
   for (const q of [-1, 1]) {
    sl(q > 0 ? 6.3 : -FR - 16, s, q > 0 ? FR + 16 : -6.3, e);
    const k = chunkAt((s + e) / 2);
    for (let u = s; u < e - 0.3; u += 2.5)
     if (R() < 0.94)
      k.cb(X.conc, pk(['#b8b2a4', '#a59f92', '#c4beb0']), q * 6.2, -0.02 + (R() - 0.5) * 0.03, -(u + 1.25) - k.z, 0.36, 0.34, 2.4, 0.06, 0, (R() - 0.5) * 0.02);
    for (let u = s + 1; u < e; u += 2.2)
     if (R() < 0.4)
      k.geo(
       X.cloth,
       pk(['#3f4a24', '#4d5228']),
       (CG.wd ??= new V.IcosahedronGeometry(1, 0)),
       q * (6.6 + R() * 3.4),
       0.02,
       -u - k.z,
       R(),
       R() * 6,
       0,
       0.08 + R() * 0.14
      );
   }
   s = e;
  }
 for (let s = 1046; s < 1500; s += 5) if (!CROSS.some(c => abs(c - s) < 9) && R() < 0.85) R();
 for (let i = 0; i < CROSS.length * 22; i++)
  if (R() < 0.85) R(); /* street paint is drawn by the ground itself (mats.js); the row of chances must stay as long as it was */
 const at = (s, sd, off = FR) => siteAt(s, off, sd, {y: CY}),
  twk = {},
  tw = (s, sd, w, floors, o = {}) => {
   const k = at(s, sd);
   twk[s * sd] = k;
   k.crook(0.018, 0.003, -7);
   shell(k, {w, d: 14, floors, mt: X.brick, col: '#8c6a5c', band: 3, lintel: 1, awn: 1, signs: [], ...o});
  },
  BR = '#8c6a5c',
  BR2 = '#7c6e62',
  PL = '#b0a286',
  GR = '#8a8f88';
 const balc = (i, f) => (i + f) % 3 === 0;
 // right-hand side
 {
  const k = at(1052, 1);
  ruin(k, 15, 13, 4, BR2);
 }
 tw(1070, 1, 16, 7, {mt: X.plaster, col: PL, balc, signs: ['laundry', null, 'cafe']});
 tw(1100, 1, 17, 8, {col: BR, esc: 3, signs: ['book', null, 'store']});
 {
  const k = at(1117, 1),
   f = cityShop(k, {name: 'Gun shop', sign: 'guns', w: 12, d: 11, mt: X.brick, col: BR2, sc: '#22252a', aw: '#3d4a38', floors: 5, ic: '#7d7460', board: 1});
  counter(f, 0, -6.8, 0, 7, {till: -2});
  I.gunsafe(f, -4.6, -10.4, 0);
  I.gunsafe(f, -3.5, -10.4, 0);
  I.locker(f, 3, -10.4, 0);
  I.crate(f, 5, -9.8, -PI2);
  shelf(f, 5.5, -4, -PI2, 4);
  shelf(f, -5.5, -4, PI2, 4);
  for (let i = 0; i < 6; i++) f.cb(X.wood, '#5a3a24', -1.8 + i * 0.7, 1.7, -10.7, 0.07, 1.2, 0.08, 0.02, 0, 0, 0.12);
  lampHang(f, 0, 3.1, -4, 1, {flick: 0.75});
  f.item('ammo', 1.6, -6.8, {h: 1.05});
  f.item('ammo', 4, -8.8, {h: 0.1});
  k.spawn('runner', -2, -8.6, 1);
 }
 tw(1148, 1, 18, 6, {mt: X.conc, col: GR, signs: ['bank'], style: 'flat'});
 tw(1163, 1, 10, 9, {mt: X.plaster, col: '#a58a6a', balc});
 tw(1189, 1, 14, 9, {col: BR2, esc: 0, signs: ['pharm']});
 // car park: the city garage
 {
  const k = at(1231, 1, 21),
   w = 36,
   d = 17;
  k.crook(0.012, 0.003, -8);
  const c = '#a39d90';
  for (let f = 0; f < 4; f++) {
   const y = 4.9 + f * 3.4;
   k.cb(X.conc, c, 0, y, -d / 2, w, 0.55, d, 0.08);
   if (f)
    for (const [a, b, e, g] of [
     [0, 0, w, 0.3],
     [0, -d, w, 0.3],
     [-w / 2, -d / 2, 0.3, d],
     [w / 2, -d / 2, 0.3, d]
    ])
     if (R() < 0.9) k.box(X.conc, '#8f8a7e', a, y - 2.35, b, e, 0.95, g);
   if (f < 3)
    for (let i = 0; i < 3; i++)
     car(k, pk(['sedan', 'hatch', 'van']), -12 + i * 10 + R() * 3, -5.1 + R() * 0.7, R() * 6, {y: k.y + y + 0.27, nocol: 1, flat: 0});
  }
  for (let i = 0; i < 5; i++)
   for (const z of [-1, -8.5, -16]) {
    const x = -w / 2 + 1.2 + (i * (w - 2.4)) / 4;
    k.cb(X.conc, c, x, 8, z, 0.95, 16, 0.95, 0.12);
    for (const y of [0.6, 1.1]) if (z === -1) k.cb(X.metal, '#d8a528', x, y, z, 1.02, 0.24, 1.02, 0.05);
    k.circ(x, z, 0.62);
   }
  k.box(X.conc, '#8a857a', 0, 2.4, -d, w, 4.9, 0.3);
  k.box(X.conc, '#8a857a', w / 2, 2.4, -d / 2, 0.3, 4.9, d);
  k.box(X.conc, '#8a857a', -w / 2, 2.4, -d / 2, 0.3, 4.9, d);
  k.col(-w / 2, -d - 0.1, w / 2, -d + 0.2);
  k.col(-w / 2 - 0.15, -d, -w / 2 + 0.15, 0);
  k.col(w / 2 - 0.15, -d, w / 2 + 0.15, 0);
  k.box(X.conc, '#77736a', 0, -0.02, -d / 2, w, 0.1, d);
  bench2(k, 4, -15.9, 0, 3);
  workshop(k.at(-7, 0, -1.2), 17, 14);
  car(k, 'van', 12, -9, 0.4, {use: 1, fuel: 22, y: k.y + 0.05});
  car(k, 'sedan', 5, -9, 2.9, {use: 1, fuel: 5, y: k.y + 0.05});
  tubeL(k, -6, 4.3, -6, 0, 1, {i: 18, d: 15});
  tubeL(k, 8, 4.3, -6, 0, 1, {flick: 0.5, i: 14, d: 14});
  bayMarks(k.at(-4, 0, 4.6, PI2), 0, 0, 4.6, 11);
  bench2(k, 1.2, 0.7, 0, 2.6);
  I.toolbox(k, 2.1, 0.6, 0, {y: 0.97});
  garage('park', 'City car park', k, -4, 4.6, 1.2, 1.6);
  const g = glowSign(k, 'park', -10, 5.3, 0.3, 5);
  k.lamp(-8, 4.4, 3, '#cfe0ff', 34, 18, {mesh: g});
  k.sign('low', 4, 4.9, 0.32, 2);
  I.vending(k, 16.6, -1.8, -PI2, {on: 1});
  k.item('scrap', 8, -14, {h: 0.1});
  k.item('can', 15, -14.6);
  k.item('fuse', 4.4, -15.7, {h: 1});
  k.spawn('watcher', 14, -15, 2);
  k.spawn('runner', 0, -13, 1);
  skip(k, 14.6, 3.6, 0.2);
  for (let i = 0; i < 5; i++) cone(k, -14 + i * 0.9, 2.6 + i * 0.3);
 }
 {
  const k = at(1257, 1),
   f = cityShop(k, {name: 'Pharmacy', sign: 'pharm', w: 11, d: 11, mt: X.plaster, col: '#a9b0a4', sc: '#e2e4dc', aw: '#1f6a45', floors: 5, ic: '#a9ada4'});
  counter(f, 1.5, -7.4, 0, 5, {till: -1, mat: X.gloss, col: '#c9c6ba'});
  for (const x of [-3, 0, 3]) shelf(f, x, -4, PI2, 3.6, {h: 1.5});
  shelf(f, 1.5, -10.5, 0, 5, {h: 2.3, n: 5});
  I.medbox(f, -5.2, -6, PI2);
  I.medbox(f, -5.2, -7.2, PI2);
  I.drawer(f, -3.4, -10.6, 0, {metal: 1});
  I.fridge(f, -4.6, -10.4, 0);
  tubeL(f, 0, 3.3, -5, PI2, 1, {flick: 0.45});
  f.item('antidote', 4.4, -9.4, {h: 0.1});
  f.item('scrap', -1.4, -9, {h: 0.1});
  k.spawn('runner', 3, -9.2, 2);
  k.spawn('crawler', -3.8, -3, 2);
  HOT.push({x: k.wx(0, -6), z: k.wz(0, -6), r: 7});
 }
 tw(1274, 1, 16, 11, {mt: X.conc, col: '#94908a', balc, solid: 1});
 tw(1307, 1, 20, 7, {col: BR, signs: ['hotel', null, null], esc: -4});
 tw(1326, 1, 14, 9, {mt: X.plaster, col: '#a08c70', balc});
 tw(1364, 1, 18, 8, {col: BR2, signs: [null, 'book']});
 {
  const k = at(1383, 1),
   f = cityShop(k, {name: 'Launderette', sign: 'laundry', w: 12, d: 10, mt: X.brick, col: BR, sc: '#d5d9d6', aw: '#2b5c86', floors: 4, ic: '#8fa0a4'});
  for (let i = 0; i < 6; i++) {
   const x = -4.6 + i * 1;
   f.cb(X.gloss, '#c9ccc8', x, 0.5, -9.4, 0.9, 1, 0.8, 0.05);
   f.cyl(X.chrome, '#8a8d8e', x, 0.52, -8.98, 0.3, 0.3, 0.06, PI2, 0, 0, 14);
   f.cyl(X.glass, '#10171b', x, 0.52, -8.95, 0.24, 0.24, 0.06, PI2, 0, 0, 14);
  }
  f.col(-5.1, -9.9, 0.9, -8.95, {tall: false});
  bench(f, 0, -5.4);
  I.vending(f, 5.4, -6, -PI2, {on: 1, col: '#1d4a5c'});
  I.locker(f, 2.6, -9.4, 0);
  I.locker(f, 3.1, -9.4, 0);
  I.drawer(f, -5.4, -4, PI2);
  lampHang(f, 0, 3.1, -5, 1, {flick: 0.8});
  f.item('scrap', 4.6, -9);
  k.spawn('crawler', 3, -3.4, 1);
 }
 tw(1417, 1, 18, 6, {mt: X.plaster, col: PL, signs: ['cafe', null]});
 tw(1437, 1, 18, 9, {col: BR2, balc});
 {
  const k = at(1455, 1);
  ruin(k, 14, 13, 3, BR);
 }
 tw(1476, 1, 20, 7, {mt: X.conc, col: GR, signs: ['bank']});
 tw(1493, 1, 12, 5, {col: BR});
 // left-hand side
 tw(1053, -1, 18, 9, {col: BR2, balc, signs: ['store']});
 tw(1071, -1, 14, 6, {mt: X.plaster, col: '#a58a6a', signs: ['book']});
 {
  const k = at(1099, -1),
   f = cityShop(k, {
    name: 'Corner cafe',
    sign: 'cafe',
    w: 13,
    d: 10,
    mt: X.brick,
    col: BR,
    sc: '#3a2318',
    aw: '#6d3a30',
    floors: 5,
    ic: '#8a7458',
    fc: '#a08a80'
   });
  counter(f, -2.6, -7, 0, 6, {till: 1});
  shelf(f, -2.6, -9.5, 0, 5, {wood: 1, h: 2.2, n: 4});
  I.fridge(f, 1.4, -9.4, 0);
  I.drawer(f, 2.5, -9.6, 0);
  for (const [x, z] of [
   [-4, -3],
   [2.5, -3.2],
   [4.8, -6]
  ]) {
   table(f, x, z, 0, 1, 1);
   chair(f, x - 0.8, z, PI2);
   chair(f, x + 0.8, z, -PI2);
  }
  lampHang(f, -2, 3, -4, 1);
  lampHang(f, 3.6, 3, -5, 0);
  I.radio(f, -4.6, -7, 0, {y: 1.02});
  I.medbox(f, 6.3, -8, -PI2);
  f.item('ammo', 5.4, -9);
  k.spawn('runner', 4, -8.6, 1);
 }
 tw(1116, -1, 17, 8, {mt: X.conc, col: GR, balc, solid: 1});
 tw(1147, -1, 16, 7, {col: BR2, esc: 2, signs: ['laundry']});
 tw(1161, -1, 11, 10, {mt: X.plaster, col: PL});
 {
  const k = at(1192, -1),
   f = cityShop(k, {
    name: 'Book shop',
    sign: 'book',
    w: 12,
    d: 11,
    mt: X.plaster,
    col: '#9a7a6a',
    sc: '#5d1f2c',
    aw: '#5d1f2c',
    floors: 6,
    ic: '#6d5a44',
    fc: '#7a6a5a'
   });
  for (const x of [-4, -1.3, 1.6, 4.2])
   for (const z of [-3.2, -7]) {
    const q = f.at(x, 0, z, PI2);
    q.box(X.wood, '#5c4530', 0, 1.1, 0, 2.4, 2.2, 0.4);
    for (let j = 0; j < 4; j++) for (const e of [-1, 1]) q.sign('books', 0, 0.35 + j * 0.52, e * 0.215, 2.2, 0.42, {ry: e > 0 ? 0 : PI, back: false});
    if (x < 1 || z > -5) q.col(-1.2, -0.22, 1.2, 0.22);
    else q.col(-1.2, -0.22, 1.2, 0.22);
   }
  counter(f, 0.2, -9.8, 0, 3, {till: 1});
  I.drawer(f, -4.8, -10.5, 0);
  I.drawer(f, 3.6, -10.5, 0, {top: 1});
  I.crate(f, 5.2, -9.4, -PI2);
  lampHang(f, 0, 3, -5, 1, {flick: 0.85, i: 9});
  f.item('scrap', 5.2, -1.2);
  f.item('ammo', -5.2, -8.8);
  k.spawn('runner', -2.6, -9, 2);
 }
 tw(1210, -1, 18, 9, {col: BR, balc, signs: ['guns', null]});
 tw(1229, -1, 16, 12, {mt: X.conc, col: '#94908a', signs: ['bank']});
 // police station: heavy stone, blue lamps, cells at the back
 {
  const k = at(1253, -1),
   w = 18,
   d = 13,
   f = house(k, {
    name: 'Police station',
    w,
    d,
    h: 4.2,
    mt: X.conc,
    col: '#a5a49a',
    in: [X.plaster, '#8f9a94'],
    floor: [X.tile, '#7d8480'],
    stone: 1,
    crook: 0.012,
    flare: 0.004,
    roof: 'x',
    trim: '#1d2f50',
    front: [
     {u: 9, w: 1.6, kind: 'door', main: 1, metal: 1, h: 2.5, col: '#1d2f50', ajar: 1},
     {u: 3, w: 1.8, y: 1.1, h: 1.8},
     {u: 6, w: 1.8, y: 1.1, h: 1.8},
     {u: 12.4, w: 1.8, y: 1.1, h: 1.8, kind: 'board'},
     {u: 15.4, w: 1.8, y: 1.1, h: 1.8}
    ],
    back: [{u: 4, w: 1.1, kind: 'door', metal: 1}]
   });
  tower(k, {w, d, y0: 4.2, floors: 3, fh: 3.4, mt: X.conc, col: '#a5a49a', band: 1, lintel: 1, ww: 1.5, wh: 1.9});
  for (const e of [-1, 1]) {
   k.cyl(X.conc, '#b8b2a4', e * 1.9, 2, 1.6, 0.42, 0.34, 4, 0, 0, 0, 12);
   k.cb(X.conc, '#b8b2a4', e * 1.9, 0.15, 1.6, 1.1, 0.3, 1.1, 0.06);
   k.circ(e * 1.9, 1.6, 0.45);
   const m = glowBox(k, e * 1.9, 3.1, 2.05, 0.3, 0.5, 0.3, '#5a8cff');
   if (e > 0) k.lamp(1.9, 3.1, 2.4, '#5a8cff', 18, 14, {flick: 0.7, mesh: m});
  }
  k.cb(X.conc, '#b8b2a4', 0, 4.3, 1.1, 5.6, 0.6, 2.4, 0.1);
  k.quad(X.conc, '#a5a49a', [
   [-2.8, 4.6, 2.2],
   [2.8, 4.6, 2.2],
   [0, 6, 2.2],
   [0, 6, 2.2]
  ]);
  k.sign('police', 0, 4.3, 2.32, 3.6, null, {back: false});
  counter(f, 0, -4.6, 0, 6, {till: 1.5});
  for (const x of [-6.4, -3.6]) (table(f, x, -7.4, 0, 1.6, 0.8), chair(f, x, -8.3, 0));
  I.drawer(f, -8.5, -6, PI2, {metal: 1});
  I.drawer(f, -8.5, -7.2, PI2, {metal: 1});
  for (let i = 0; i < 4; i++) I.locker(f, -7.8 + i * 0.52, -12.6, 0, {col: '#3f5266'});
  I.gunsafe(f, -1, -12.4, 0);
  I.radio(f, -6.4, -7.4, 0, {y: 0.77});
  I.medbox(f, -8.83, -3, PI2);
  for (let c = 0; c < 2; c++) {
   const x = 3.6 + c * 3.2;
   for (let i = 0; i < 10; i++) if (i < 2 || i > 5) f.cyl(X.chrome, '#4a4e50', x - 1.5 + i * 0.32, 1.5, -9, 0.035, 0.035, 3, 0, 0, 0, 6);
   f.box(X.metal, '#4a4e50', x, 3, -9, 3.2, 0.12, 0.12);
   f.box(X.plaster, '#8f9a94', x + 1.6, 1.6, -10.9, 0.16, 3.2, 3.8);
   f.col(x + 1.5, -12.8, x + 1.7, -9);
   f.col(x - 1.6, -9.06, x - 0.85, -8.94, {tall: false});
   f.col(x + 0.45, -9.06, x + 1.6, -8.94, {tall: false});
   I.bed(f, x - 0.9, -11.6, 0, {side: 0.85});
  }
  f.item('antidote', 6.9, -10.6, {h: 0.1});
  f.item('ammo', -1, -11.4);
  f.item('ammo', 0.8, -4.6, {h: 1.05});
  tubeL(f, -4, 3.9, -6, PI2, 1, {flick: 0.6});
  tubeL(f, 5, 3.9, -10, PI2, 1, {flick: 0.35, i: 8});
  k.spawn('runner', 2, -10.4, 1);
  k.spawn('brute', 5, 4, 1);
 }
 tw(1273, -1, 18, 8, {col: BR, signs: ['pharm', null]});
 // hotel with a lobby
 {
  const k = at(1307, -1),
   w = 20,
   d = 13,
   f = cityShop(k, {
    name: 'Grand Hotel',
    sign: 'hotel',
    w,
    d,
    mt: X.plaster,
    col: '#b39a86',
    sc: '#4a1d22',
    aw: '#4a1d22',
    floors: 9,
    ic: '#8a6a58',
    fc: '#8a6f60',
    tw: {balc, bc: '#a08c78'}
   });
  counter(f, -5, -9.6, 0, 6, {till: 1, top: '#8a8378'});
  for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) f.box(X.wood, '#5c4530', -7 + i * 0.55, 1.3 + j * 0.36, -12.7, 0.48, 0.3, 0.2);
  for (let i = 0; i < 9; i++) f.box(X.wood, '#6b4a34', 6.5, 0.16 + i * 0.36, -3.4 - i * 0.62, 3.2, 0.34 + i * 0.0, 0.66);
  f.box(X.cloth, '#5d1f2c', 6.5, 1.9, -6, 1.6, 0.05, 6.1, 0.525);
  f.col(4.9, -9, 8.1, -3);
  sofa(f, -6, -3.4, 0.2, '#5d3a34');
  sofa(f, -3, -2.4, -PI2, '#5d3a34');
  table(f, -5, -1.8, 0, 1, 0.6);
  for (const x of [-2.2, 2.6]) {
   f.cyl(X.conc, '#b8a890', x, 1.85, -6.6, 0.4, 0.34, 3.7, 0, 0, 0, 12);
   f.circ(x, -6.6, 0.42);
  }
  I.locker(f, 1, -12.4, 0);
  I.vending(f, 3, -12.4, 0, {on: 1});
  I.drawer(f, -1.4, -12.6, 0);
  I.radio(f, -6.6, -9.6, 0, {y: 1.02});
  I.crate(f, 8.8, -11, -PI2);
  lampHang(f, -3, 2.9, -5, 1, {i: 14, d: 13, flick: 0.8});
  lampHang(f, 3, 2.9, -9, 0);
  f.item('can', 8.8, -1.2);
  f.item('scrap', 9, -12);
  k.spawn('runner', 1, -11, 2);
  k.spawn('runner', -8, -11.6, 1);
 }
 tw(1326, -1, 14, 10, {mt: X.conc, col: GR, balc, solid: 1});
 tw(1363, -1, 16, 7, {mt: X.plaster, col: PL, signs: ['laundry']});
 tw(1382, -1, 19, 9, {col: BR2, esc: 4});
 tw(1416, -1, 17, 8, {col: BR, balc, signs: ['guns']});
 {
  const k = at(1433, -1);
  ruin(k, 14, 13, 4, BR2);
 }
 tw(1452, -1, 18, 6, {mt: X.plaster, col: '#a58a6a', signs: ['store', null]});
 tw(1472, -1, 18, 10, {mt: X.conc, col: '#94908a', balc});
 tw(1491, -1, 15, 6, {col: BR});
 // floors that still burn, high up: landmarks through the haze. Soot over the windows above
 for (const [s, sd, i, n, w, f] of [
  [1163, 1, 0, 4, 10, 5],
  [1229, -1, 3, 6, 16, 6],
  [1363, -1, 1, 6, 16, 4],
  [1476, 1, 5, 8, 20, 5],
  [1274, 1, 2, 6, 16, 7]
 ]) {
  const k = twk[s * sd],
   cw = w / n,
   x = -w / 2 + cw * (i + 0.5),
   y = 3.9 + f * 2.95;
  k.fire(x, 0.1, 2.3, y + 0.9);
  k.fire(x + (i < n / 2 ? cw : -cw), -0.05, 1.5, y + 0.95);
  const r0 = R;
  R = tR;
  for (let j = 0; j < 11; j++)
   k.box(
    X.plain,
    pk(['#0b0908', '#120e0c', '#1a1410']),
    x + (R() - 0.5) * 1.7 + (i < n / 2 ? 1 : -1) * R() * cw * 0.6,
    y + 2.6 + R() * 2.3 * (j % 3 ? 0.55 : 1),
    0.012 + j * 0.002,
    0.5 + R() * 0.7,
    0.5 + R() * 1.1,
    0.02,
    0,
    0,
    (R() - 0.5) * 0.25
   );
  R = r0;
 }
 // far rows close the view and the side streets
 for (let i = 0; i < 22; i++)
  for (const q of [-1, 1]) skyline(1040 + i * 22 + (q > 0 ? 6 : 0), q, 14 + R() * 6, 24 + R() * 34, pk(['#6f6a62', '#7d776c', '#5f6468', '#74685a']));
 for (const q of [-1, 1]) {
  if (q < 0) rect(-36, -1010, -38, -1512);
  else {
   rect(36, -1010, 38, -1211);
   rect(36, -1251, 38, -1512);
  }
  for (const c of CROSS) {
   const k = siteAt(c, 24, q, {y: CY - 0.13});
   container(k, -3, 0, PI2 + 0.1, pk(['#4a6a5a', '#7a4a34', '#3f5a70']));
   container(k, 2.6, -3.4, PI2 - 0.2, '#8a5a2a');
   container(k, -0.5, -0.6, PI2 + 0.2, '#5a6a72', {y: 2.6, nocol: 1});
   rubble(k, 3, 4, 3.4, 1.4, 34);
   car(k, 'van', -3, 6, 1.1, {burnt: 1});
   I.crate(k, 0, 7.4, R());
  }
 }
 // broken flyover with a bus hanging over the edge
 {
  const k = new At(0, 15, -1345);
  k.crook(0.004, 0, 0);
  const c = '#9d978a';
  k.cb(X.conc, c, -19, 6.9, 0, 58, 1.1, 12, 0.15);
  k.cb(X.conc, c, 20, 6.9, 0.2, 18, 1.1, 12, 0.15, 0, 0.01, -0.035);
  k.cb(X.conc, c, 38, 4.6, 0, 20, 1.1, 12, 0.15, 0, 0, -0.3);
  for (const x of [-40, -24, -8.6, 8.6, 25]) {
   k.cb(X.conc, '#8f897c', x, 3.2, 0, 1.7, 6.6, 2.6, 0.3);
   k.cb(X.conc, c, x, 6, 0, 2.6, 0.9, 10.5, 0.25);
   k.circ(x, -0.5, 1.15);
   k.circ(x, 0.5, 1.15);
  }
  for (const e of [-1, 1]) {
   for (let i = 0; i < 13; i++) if (R() < 0.85) k.cb(X.conc, '#aaa497', -46 + i * 4.4, 7.95, e * 5.7, 4.2, 1, 0.4, 0.08, (R() - 0.5) * 0.1);
   for (let i = 0; i < 4; i++) k.cb(X.conc, '#aaa497', 13 + i * 4.4, 7.9 - i * 0.15, e * 5.7, 4.2, 1, 0.4, 0.08);
   k.cb(X.conc, '#6f6a62', 0, 6.1, e * 6.1, 56, 0.35, 0.3, 0.05);
  }
  for (let i = 0; i < 14; i++) k.bar(X.metal, '#5a3a28', 10, 6.6 + R() * 0.6, -5 + i * 0.8, 11.4 + R(), 5.6 + R() * 0.8, -5 + i * 0.8 + R() * 0.4, 0.035, 4);
  bus(k, -17, 1.2, PI2 + 0.25, {dy: 7.5, nocol: 1, col: '#3f6a70'});
  k.sign('city', -4, 6.95, 6.15, 3.4);
  k.sign('bridge', 4, 6.95, 6.15, 3.4);
  k.lamp(0, 5.4, 0, '#ffb270', 22, 16, {flick: 0.4});
  rubble(k, 13, 4, 3, 1.4, 30);
  k.spawn('watcher', -12, 5, 1);
 }
 // lamps, signals, parked and burnt cars, things on the pavement
 for (let s = 1056, i = 0; s < 1500; s += 23, i++) {
  const sd = i % 2 ? 1 : -1;
  if (CROSS.some(c => abs(c - s) < 8) || abs(s - 1345) < 9) continue;
  streetLamp(at(s, sd, 7), 0, 0, 0, i % 3 === 0 ? 1 : i % 5 === 0 ? 2 : 0);
 }
 for (const c of CROSS) for (const e of [-1, 1]) trafficLight(new At(e * 7.2, CY, -(c + e * 7.4), e > 0 ? 0 : PI), 0, 0, 0, {arm: c % 2 ? -4.4 : 0});
 const PK = [
  ['sedan', 1050, 4.9],
  ['hatch', 1062, -4.9],
  ['van', 1074, -4.8, 1],
  ['sedan', 1096, -5],
  ['pickup', 1104, 4.8, 1],
  ['sedan', 1154, -4.9, 1],
  ['hatch', 1160, 4.9],
  ['van', 1186, 4.8],
  ['sedan', 1198, -4.9, 1],
  ['sedan', 1206, -2.6],
  ['hatch', 1246, 4.9],
  ['pickup', 1262, -4.8, 1],
  ['sedan', 1270, 4.4],
  ['hatch', 1282, -2.2],
  ['sedan', 1300, 4.9, 1],
  ['van', 1316, -4.8],
  ['sedan', 1330, 4.9],
  ['hatch', 1358, 2.4],
  ['sedan', 1368, -4.9, 1],
  ['pickup', 1380, 4.8],
  ['sedan', 1410, -4.4],
  ['van', 1418.5, 4.8, 1],
  ['hatch', 1440, -4.9],
  ['sedan', 1446, 1.9],
  ['sedan', 1464, 4.9, 1],
  ['hatch', 1478, -4.9],
  ['pickup', 1490, 4.8]
 ];
 for (const [t, s, x, u] of PK)
  car(
   new At(0, 0, -s),
   t,
   x,
   0,
   abs(x) < 4 ? R() * 6 : (R() < 0.5 ? 0 : PI) + (R() - 0.5) * 0.25,
   u ? {use: 1, fuel: 5 + floor(R() * 16)} : {burnt: R() < 0.4}
  );
 bus(new At(0, 0, -1218), -4.6, 0, 0.12, {use: 1, col: '#7a3a28'});
 bus(new At(0, 0, -1430), 3.9, 0, 3.0, {col: '#a07a28'});
 for (let s = 1048, i = 0; s < 1498; s += 8.5, i++)
  for (const sd of [-1, 1]) {
   if (CROSS.some(c => abs(c - s) < 9) || abs(s - 1345) < 9 || abs(s - 1130) < 8 || (sd > 0 && abs(s - 1231) < 20)) continue;
   const k = at(s, sd, 8.6),
    r = R();
   if (r < 0.14) bin(k, 0, -0.7);
   else if (r < 0.22) hydrant(k, 0, 1.2);
   else if (r < 0.3) bench(k, 0, 0);
   else if (r < 0.36) busStop(k, 0, 0.4, 0);
   else if (r < 0.46)
    for (let j = 0; j < 4; j++)
     k.cb(X.plain, pk(['#23262a', '#1b1d20', '#3a342c']), (R() - 0.5) * 1.4, 0.2, -0.8 + R() * 0.5, 0.5, 0.42, 0.45, 0.14, R(), R() * 3);
   else if (r < 0.52) brk('crate', k.wx(0, -0.5), k.wz(0, -0.5), {r: R(), y: CY});
   else if (r < 0.56) brk('barrel', k.wx(0, 0), k.wz(0, 0), {y: CY});
   else if (r < 0.59) brk('boom', k.wx(0, 0.6), k.wz(0, 0.6), {y: CY});
   else if (r < 0.68) rubble(k, 0, -0.6, 1.2, 0.6, 16);
   litter(k, -4, -1.2, 4, 2, 3);
  }
 // cables sag from house to house
 for (let s = 1060; s < 1496; s += 17) {
  const y = 9 + R() * 5,
   k = new At(0, 15, -s),
   a = (R() - 0.5) * 8;
  let p = null;
  for (let i = 0; i <= 9; i++) {
   const t = i / 9,
    q = [-10.2 + 20.4 * t, y - 5 * t * (1 - t), a * t];
   if (p) k.bar(X.plain, '#0d0e10', ...p, ...q, 0.03, 3);
   p = q;
   if (i > 1 && i < 8 && R() < 0.25) k.box(X.cloth, pk(GOODS), q[0], q[1] - 0.45, q[2], 0.7, 0.8, 0.03, 0, 0, (R() - 0.5) * 0.2);
  }
 }
 roadblock('market', 1130, {city: 1});
 const hot = (s, x, r) => HOT.push({x, z: -s, r});
 hot(1450, 8, 8);
 for (const [s, x, t] of [
  [1078, 9, 'runner'],
  [1168, -9, 'crawler'],
  [1205, 8, 'runner'],
  [1288, 20, 'runner'],
  [1372, -8.6, 'crawler'],
  [1402, -20, 'runner'],
  [1405, -18, 'runner'],
  [1446, 9, 'brute'],
  [1470, -8.4, 'runner'],
  [1486, 8, 'runner']
 ])
  SPAWN.push({t, x, z: -s, yaw: R() * 6});
 for (const [s, x, kk] of [
  [1085, 30, 'can'],
  [1175, -30, 'scrap'],
  [1290, 29, 'ammo'],
  [1400, 30, 'can'],
  [1455, 10.5, 'scrap'],
  [1488, -9, 'ammo']
 ])
  ITEMS.push({k: kk, x: x > 0 ? min(x, 31.5) : max(x, -31.5), z: -s - 4.6 * (abs(x) > 20 ? 1 : 0)});
}
// ---- the bridge: raider fort, steel arches, and the convoy that waits ----
function bridge() {
 const [s0, s1] = BRIDGE,
  B = (s, x = 0) => new At(x, 15, -s);
 {
  const g = new V.PlaneGeometry(230, s1 - s0 + 60, 1, 1);
  g.rotateX(-PI2);
  const m = new V.Mesh(g, new V.MeshStandardMaterial({color: '#0d1a1c', roughness: 0.12, metalness: 0.55}));
  m.position.set(0, 5.4, -(s0 + s1) / 2);
  m.receiveShadow = true;
  m.matrixAutoUpdate = false;
  m.updateMatrix();
  root.add(m);
  XC.push({g: m, s0: s0 - 20, s1: s1 + 20});
 }
 for (let s = s0 - 6; s < s1 + 6; s += 8) {
  const k = B(s + 4);
  for (const e of [-1, 1]) {
   k.cb(X.conc, pk(['#8f897c', '#9d978a']), e * 9.1, -5.2, 0, 2.6, 10.6, 7.9, 0.12);
   k.cb(X.conc, '#aaa497', e * 8.4, 0.1, 0, 1.5, 0.5, 7.9, 0.08);
   k.box(X.plain, '#07090a', e * 10.42, -6.5, 0, 0.04, 6, 4.4);
   k.cyl(X.plain, '#07090a', e * 10.42, -3.5, 0, 2.2, 2.2, 0.04, 0, 0, PI2, 14);
   for (let j = 0; j < 4; j++) k.cb(X.metal, '#3f5a50', e * 8.4, 0.75, -3 + j * 2, 0.2, 1.1, 0.2, 0.04);
   k.bar(X.metal, '#3f5a50', e * 8.4, 1.35, -4, e * 8.4, 1.35, 4, 0.12, 6);
   k.bar(X.metal, '#3f5a50', e * 8.4, 0.8, -4, e * 8.4, 0.8, 4, 0.06, 5);
  }
  k.box(X.conc, '#77736a', 0, 0.0, -4, 15, 0.03, 0.3);
 }
 for (const e of [-1, 1]) rect(e * 8.1, -s0 + 8, e * 8.8, -s1 - 10, {tall: false});
 // two fat steel arches with hangers and cross beams
 {
  const a = 1586,
   b = 1708,
   n = 16,
   Y = t => 0.6 + 17 * sin(t * PI) ** 0.8,
   c = '#6a3a2c';
  for (let i = 0; i < n; i++) {
   const t0 = i / n,
    t1 = (i + 1) / n,
    sA = lerp(a, b, t0),
    sB = lerp(a, b, t1),
    k = B((sA + sB) / 2),
    h = (sB - sA) / 2;
   for (const e of [-1, 1]) {
    k.bar(X.metal, c, e * 8.4, Y(t0), h, e * 8.4, Y(t1), -h, 0.62, 7);
    k.bar(X.metal, c, e * 8.4, Y(t0) - 1.5, h, e * 8.4, Y(t1) - 1.5, -h, 0.26, 5);
    k.bar(X.metal, c, e * 8.4, Y(t0), h, e * 8.4, max(0.4, Y(t1) - 1.5), -h, 0.13, 4);
    if (Y(t0) > 2.5) k.bar(X.chrome, '#4a4e50', e * 8.4, Y(t0) - 1.5, h, e * 8.4, 1, h, 0.07, 5);
   }
   if (Y(t0) > 7.2) {
    k.bar(X.metal, c, -8.4, Y(t0), h, 8.4, Y(t0), h, 0.3, 6);
    if (Y(t1) > 7.2) k.bar(X.metal, c, -8.4, Y(t0), h, 8.4, Y(t1), -h, 0.13, 4);
   }
  }
 }
 for (const s of [1518, 1584])
  for (const e of [-1, 1]) {
   const k = B(s, e * 9.6);
   for (let i = 0; i < 8; i++)
    k.cb(X.conc, pk(['#8f897c', '#a39d90', '#7d776c']), (R() - 0.5) * 0.1, 0.8 + i * 1.5, 0, 2.6 - i * 0.08, 1.55, 2.6 - i * 0.08, 0.16, 0, (R() - 0.5) * 0.06);
   k.cb(X.conc, '#b8b2a4', 0, 12.9, 0, 3.2, 0.6, 3.2, 0.12);
   k.cyl(X.conc, '#8f897c', 0, 14.2, 0, 1.7, 0.1, 2.2, 0, PI / 4, 0, 4);
   k.circ(0, 0, 1.3);
   const m = glowBox(k, 0, 11.4, 1.35, 0.6, 0.8, 0.1, '#ffb060');
   if (s === 1518) k.lamp(-e * 2, 10, 2.5, '#ffb060', 26, 20, {flick: 0.8, mesh: m});
  }
 // the fort: a gate of stacked containers with a walkway over it
 {
  const k = B(1546),
   g = 5.8,
   b = bar(k, 0, 0, g);
  for (const e of [-1, 1]) {
   container(k, e * 5.4, -1.6, 0, e > 0 ? '#7a4a34' : '#3f5a70', {open: e > 0 ? 0.8 : 0});
   container(k, e * 5.4, -1.8, 0.04 * e, e > 0 ? '#4a5a44' : '#8a5a2a', {y: 2.62, nocol: 1});
   for (let i = 0; i < 5; i++) k.bar(X.metal, '#5a3a28', e * (3.4 + i * 0.8), 4.6, 1.6, e * (3.2 + i * 0.9), 5.4 + R(), 3.2, 0.07, 4);
   scrap(k, e * 7.2, 2.4, 0, 1.8, 3);
   scrap(k, e * 3.55, 1.7, 0, 1.3, 3.4);
  }
  k.cb(X.metal, '#4a4e50', 0, 5.5, -1.4, 8.6, 0.3, 2.4, 0.05);
  for (const z of [-0.3, -2.5]) {
   k.box(X.corr, '#6d4e3a', 0, 6.1, z, 8.4, 0.95, 0.06);
  }
  for (let i = 0; i < 9; i++) {
   k.cb(X.wood, '#6a563e', -3.6 + i * 0.9, 6.9, -0.3, 0.2, 1.5 + R(), 0.12, 0.03, 0, 0, (R() - 0.5) * 0.3);
  }
  k.sign('stop', 0, 6.1, -0.2, 3.4, null, {back: false, rz: 0.04});
  for (const e of [-1, 1]) {
   k.cb(X.metal, '#26282a', e * 3.6, 7.6, -1, 0.5, 0.5, 0.5, 0.06);
   const m = glowBox(k, e * 3.6, 7.6, -0.72, 0.4, 0.4, 0.05, '#ffe0b0');
   k.lamp(e * 3.2, 7, 1.4, '#ffd9a0', 46, 24, {mesh: m});
  }
  fireBarrel(k, -6.8, 4.6);
  fireBarrel(k, 5.9, -8.4);
  sandbags(k, -4.6, -8, 0, 5);
  sandbags(k, 4.2, -13, 0, 5);
  sandbags(k, -4.8, 5.6, PI, 4);
  sandbags(k, 4.8, 5.8, PI, 4);
  for (const [x, z] of [
   [-3.6, 9],
   [3.8, 10.5]
  ])
   jersey(k, x, z, 0.2, {flat: 1, chev: 1});
  stack(k, -7.3, -6, 4);
  stack(k, 6.9, 3.6, 3);
  tent(k, -5.9, -17, 0.1, '#5a3a30');
  tent(k, 5.8, -20, -0.1);
  I.gunsafe(k, 6.8, -15.4, -PI2);
  I.crate(k, -6.8, -11, PI2);
  I.crate(k, -6.8, -12.4, PI2, {col: '#59603f'});
  I.toolbox(k, 6.8, -11, -PI2);
  const q = k.at(-6.4, 0, -23);
  table(q, 0, 0, 0, 1.6, 0.8);
  I.radio(q, 0, 0, 0.2);
  I.medbox(k.at(7.6, 0, -24, -PI2), 0, -0.3, 0, {y: 1.1});
  k.cb(X.wood, '#5c4a38', 7.75, 0.7, -24, 0.2, 1.6, 0.6, 0.03);
  k.item('antidote', -6.8, -13.6, {h: 0.1});
  k.item('ammo', 6.4, -14, {h: 0.1});
  k.item('can', -6.9, -26);
  k.item('scrap', 6.6, -26);
  camp('fort', 'fort', k, {
   bar: b,
   posts: [
    [-4.6, -8.9, PI, true],
    [4.2, -13.9, PI, true],
    [-3.3, -4.6, PI, true],
    [3.3, -4.6, PI, true],
    [0, -6, PI, false],
    [-5.6, -20.5, PI, false],
    [5.2, -23, PI + 0.4, false],
    [1.6, -18, PI, false]
   ],
   cars: [
    ['van', 2.6, -28, PI - 0.1],
    ['buggy', -2.8, -31, PI]
   ]
  });
 }
 for (const [s, x, t] of [
  [1610, -5, 'sedan'],
  [1636, 5.2, 'van']
 ])
  car(B(s), t, x, 0, R() * 0.6, {burnt: 1});
 for (const s of [1600, 1625, 1650])
  for (const e of [-1, 1]) {
   const on = s === 1650 || (s === 1600 && e > 0);
   streetLamp(B(s, e * 7.6), 0, 0, e > 0 ? -PI2 : PI2, on ? 1 : 0);
  }
 // people who got out: lorries, a bus, flags and warm light
 {
  lorry(B(1680), -4.6, 0, PI, {col: '#3f5a48', box: '#5a6a4a'});
  lorry(B(1684), 4.4, 0, PI + 0.05, {col: '#3f5a48', box: '#4a5a44', open: 0.9});
  bus(B(1700), 0, 0, PI2 + 0.08, {col: '#c9c0a6'});
  const k = B(1670);
  for (const e of [-1, 1]) {
   sandbags(k, e * 5.6, 0, 0, 6);
   k.bar(X.metal, '#8a8d8e', e * 7.4, 0, 0, e * 7.4, 6.4, 0, 0.06, 6);
   for (let i = 0; i < 5; i++)
    k.quad(X.cloth, e > 0 ? '#2c6a5a' : '#c98a3a', [
     [e * 7.4 - e * i * 0.45, 5.1 + sin(i) * 0.1, sin(i * 1.3) * 0.12],
     [e * 7.4 - e * (i + 1) * 0.45, 5.1 + sin(i + 1) * 0.1, sin(i * 1.3 + 1.3) * 0.12],
     [e * 7.4 - e * (i + 1) * 0.45, 6.3 + sin(i + 1) * 0.1, sin(i * 1.3 + 1.3) * 0.12],
     [e * 7.4 - e * i * 0.45, 6.3 + sin(i) * 0.1, sin(i * 1.3) * 0.12]
    ]);
   const m = glowBox(k, e * 4.4, 3.4, -4.9, 0.7, 0.3, 0.1, '#fff0d0');
   k.lamp(e * 3.4, 3.6, -2, '#fff0d0', 70, 30, {mesh: m});
  }
  k.sign('evac', 0, 4.6, -8, 5);
  for (const x of [-2.7, 2.7]) k.cyl(X.metal, '#4a4e50', x, 2.4, -8.2, 0.1, 0.1, 4.8);
  fireBarrel(k, 2.4, -3.4);
 }
}
// the last gate: the convoy's own steel door across the bridge. It lifts slowly, and `story.js` decides when
export const hold = {s: 1648, x: 0, y: 15};
export function finale() {
 const k = new At(0, 15, -hold.s),
  g = new V.Group(),
  m = new Map(),
  a = new At(0, 0, 0, 0, {m, ex: 0.5, gy: -1});
 for (const e of [-1, 1]) {
  k.cb(X.conc, '#8f897c', e * 7.75, 3.4, 0, 1.5, 6.8, 1.8, 0.1);
  k.cb(X.conc, '#aaa497', e * 7.75, 0.3, 0, 1.9, 0.6, 2.2, 0.08);
  for (let i = 0; i < 7; i++) k.box(X.plain, i % 2 ? '#a8842a' : '#15130f', e * 7.75, 0.85 + i * 0.42, 0.93, 1.4, 0.3, 0.03, 0, 0, 0.35 * e);
  for (let i = 0; i < 5; i++) k.bar(X.metal, '#4a4e50', e * 7, 1 + i * 1.2, 1, e * 6.88, 1 + i * 1.2, 1, 0.05, 6);
  k.box(X.metal, '#2c2f31', e * 6.92, 3.4, 0, 0.12, 6.8, 0.5);
  k.col(e * 7 - (e < 0 ? 1.6 : 0), -0.95, e * 7 + (e < 0 ? 0 : 1.6), 0.95);
  sandbags(k, e * 5.4, 5.2, 0.12 * e, 4);
 }
 k.cb(X.metal, '#4a4e50', 0, 7.1, 0, 17.4, 0.6, 2.1, 0.05);
 for (const z of [-0.98, 0.98]) {
  k.bar(X.metal, '#6a5a3a', -8.5, 8.4, z, 8.5, 8.4, z, 0.035, 6);
  for (let i = 0; i <= 10; i++) k.bar(X.metal, '#6a5a3a', -8.5 + i * 1.7, 7.4, z, -8.5 + i * 1.7, 8.4, z, 0.03, 6);
 }
 k.cb(X.metal, '#3a3e40', 0, 7.75, -0.2, 1.5, 0.8, 0.9, 0.05);
 for (const e of [-1, 1]) k.cyl(X.metal, '#2c2f31', e * 2.4, 7.62, -0.2, 0.42, 0.42, 0.3, 0, 0, PI2, 14);
 k.sign('evac', -4.6, 7.12, 1.08, 2.5, null, {back: false});
 k.sign('keep', 4.8, 7.12, 1.08, 0.8, null, {back: false});
 for (const e of [-1, 1]) {
  glowBox(k, e * 4.4, 7.75, 1.1, 0.7, 0.45, 0.2, '#dfe8ff');
  k.lamp(e * 4.4, 7.2, 5.5, '#d6e2ff', 46, 27);
 }
 hold.red = glowBox(k, 0, 8.5, 0.2, 0.34, 0.34, 0.34, '#ff2a14');
 hold.lamp = k.lamp(0, 6.4, 3, '#ff3a20', 26, 16);
 for (const y of [0.12, 2.1, 4.1, 5.9]) a.cb(X.metal, '#4a4338', 0, y, 0, 13.7, 0.22, 0.3, 0.03);
 for (let i = 0; i < 9; i++) a.cb(X.corr, ['#6f5a48', '#5d6664', '#7a5a3c', '#55605c'][i % 4], -6.05 + i * 1.51, 3, -0.04, 1.48, 5.8, 0.1, 0.02);
 for (let i = 0; i < 4; i++) a.bar(X.metal, '#5a4a38', -6.7 + i * 3.4, 0.2, 0.16, -3.4 + i * 3.4, 5.8, 0.16, 0.07, 6);
 for (let i = 0; i < 10; i++) a.cyl(X.metal, '#3a3e40', -6.3 + i * 1.4, 2.1, 0.18, 0.05, 0.05, 0.04, PI2, 0, 0, 8);
 a.sign('convoy', 0, 3.1, 0.2, 2.7, null, {back: false});
 for (const e of [-1, 1]) a.bar(X.metal, '#2c2f31', e * 2.4, 5.9, -0.1, e * 2.4, 7.5, -0.1, 0.03, 5);
 meshes(m, g).forEach(q => q.updateMatrix());
 g.position.set(0, 15, -hold.s);
 root.add(g);
 XC.push({g, s0: hold.s - 3, s1: hold.s + 3});
 hold.g = g;
 hold.c = rect(-7, -hold.s - 0.3, 7, -hold.s + 0.3);
 k.item('ammo', -6.2, 6.6, {h: 0.1});
 k.item('ammo', 6.3, 7.4, {h: 0.1});
 for (const [x, z] of [
  [-5.8, 24],
  [5.4, 31],
  [-4.9, 44]
 ])
  k.brk('fuel', x, z);
 bake();
}
// everything in this file, called once by buildWorld
// ---- the yard: where every trip begins. A walled breaker's yard across the end of the road, square to the world, gate to the north ----
export const YARD = {
 rigs: [
  [-8.4, 32.6],
  [0, 33.4],
  [8.4, 32.6]
 ],
 spawn: [
  [-1.2, 17.4],
  [1.2, 17],
  [-2.9, 18],
  [3, 18.2]
 ],
 wheels: [],
 guns: [],
 wear: null,
 cans: [],
 doors: [],
 lamps: [],
 batt: null,
 eng: null,
 gate: {x: 0, z: 444, k: 0, g: null, c: null, lamp: null, bulb: null}
};
function yard() {
 const r0 = R;
 R = rng(9090);
 const k = new At(0, 0, YZ, 0),
  Y = YARD,
  G_ = Y.gate,
  abs_ = (x, z) => ({x, z: YZ + z});
 // the ground: big cast slabs, cracked and stained
 k.quad(X.conc, '#3a3833', [
  [-26.4, 0.012, 56],
  [26.4, 0.012, 56],
  [26.4, 0.012, -0.5],
  [-26.4, 0.012, -0.5]
 ]);
 for (let i = 0; i < 8; i++)
  for (let j = 0; j < 9; j++) {
   const x = -26 + i * 6.5,
    z = j * 6.3 - 0.4;
   k.quad(X.slab, pk(['#9a958a', '#a29c90', '#8f8a80', '#969186']), [
    [x + 0.03, 0.022, z + 6.27],
    [x + 6.47, 0.022, z + 6.27],
    [x + 6.47, 0.022, z + 0.03],
    [x + 0.03, 0.022, z + 0.03]
   ]);
  }
 for (let i = 0; i < 34; i++) {
  const x = rr(-20, 20),
   z = rr(3, 52);
  k.box(X.plain, pk(['#17140f', '#1e1a14', '#0e0c0a']), x, 0.026, z, 0.3 + R() * 1.3, 0.004, 0.3 + R() * 1.2, 0, R() * 6);
 }
 litter(k.at(0, 0.03, 0), -22, 2, 22, 50, 90);
 // walls: patched sheet metal on posts, then containers two high at the back
 scrap(k, -15.3, 0.1, 0, 22, 3.3);
 scrap(k, 15.3, 0.1, 0, 22, 3.3);
 for (const e of [-1, 1]) for (let i = 0; i < 4; i++) scrap(k, e * 25.9, 3.9 + i * 7.4, -e * PI2, 7.4, 3.3);
 const cc = ['#6a3a28', '#2f4a56', '#6b6a44', '#54606a', '#7a4a2c', '#3f5444'];
 for (const e of [-1, 1]) for (let i = 0; i < 4; i++) container(k, e * 24.7, 35.1 + i * 6.14, 0, cc[(i * 2 + (e > 0 ? 1 : 0)) % 6], {L: 6.06});
 for (let i = 0; i < 7; i++) container(k, -18.4 + i * 6.14, 56.4, PI2, cc[(i * 5 + 2) % 6], {L: 6.06});
 for (const [x, z, y, c] of [
  [-24.7, 38, 0, 3],
  [24.7, 50, 0, 0],
  [24.7, 43.9, 0, 5]
 ])
  container(k, x, z, y, cc[c], {y: 2.6, nocol: 1});
 for (const i of [0, 1, 4, 5]) container(k, -18 + i * 6.14, 56.5, PI2 + (R() - 0.5) * 0.03, cc[(i + 3) % 6], {y: 2.6, nocol: 1});
 for (let i = 0; i < 5; i++)
  wire(k.at(0, 2.9, 0), i < 2 ? -26 + i * 10.5 : 4.6 + (i - 2) * 7.1, -0.1, i < 2 ? -15.6 + i * 10.5 : 11.7 + (i - 2) * 7.1, -0.1, 0.3);
 // gate posts, a beam with the name of the place, a lamp that turns green
 for (const e of [-1, 1]) {
  k.cb(X.metal, '#4a4e50', e * 4.35, 2.6, 0, 0.36, 5.2, 0.36, 0.04);
  k.cb(X.conc, '#8f897c', e * 4.35, 0.35, 0, 0.8, 0.7, 0.8, 0.06);
  k.bar(X.metal, '#4a4e50', e * 4.35, 3.6, 0, e * 6.4, 0.2, -1.9, 0.06, 6);
  for (let i = 0; i < 4; i++) k.box(X.plain, i % 2 ? '#a8842a' : '#15130f', e * 4.35, 0.9 + i * 0.3, 0.19, 0.34, 0.2, 0.02, 0, 0, 0.4 * e);
  k.circ(e * 4.35, 0, 0.42);
 }
 k.cb(X.metal, '#4a4338', 0, 5.1, 0, 9.6, 0.34, 0.3, 0.04);
 for (const e of [-1, 1]) k.bar(X.chrome, '#55595b', e * 2.4, 5.1, 0.05, e * 2.4, 4.55, 0.05, 0.012, 5);
 k.sign('yard', 0, 4.1, 0.1, 5.4, null, {});
 k.box(X.metal, '#3a3d40', 4.4, 0.045, 0.46, 17.6, 0.05, 0.1);
 k.cb(X.metal, '#33373a', -5.1, 1.5, 0.32, 0.5, 0.8, 0.24, 0.03);
 k.cb(X.metal, '#33373a', -4.35, 5.45, 0.1, 0.3, 0.4, 0.3, 0.04);
 G_.bulb = glowBox(k, -4.35, 5.78, 0.1, 0.24, 0.24, 0.24, '#ff3a20');
 G_.lamp = k.lamp(-4.35, 5.6, 1, '#ff3a20', 14, 11);
 k.bar(X.rubber, '#15130f', -4.6, 1.8, 0.2, -4.45, 5.4, 0.2, 0.02, 5);
 {
  const g = new V.Group(),
   m = new Map(),
   a = new At(0, 0, 0, 0, {m, ex: 0.6, gy: -1});
  for (const y of [0.2, 1.75, 3.3]) a.cb(X.metal, '#4a4338', 0, y, 0, 8.3, 0.16, 0.16, 0.02);
  for (let i = 0; i < 8; i++) a.cb(X.corr, pk(['#6f5a48', '#5d6664', '#7a5a3c', '#55605c']), -3.62 + i * 1.035, 1.75, -0.06, 1.02, 3.1, 0.05, 0.01);
  for (const e of [-1, 1]) {
   a.cb(X.metal, '#4a4338', e * 4.08, 1.75, 0, 0.16, 3.3, 0.16, 0.02);
   a.bar(X.metal, '#4a4338', -4 * e, 0.25, 0.08, 0, 3.2, 0.08, 0.045, 6);
  }
  for (const x of [-3.4, -1.2, 1.2, 3.4]) {
   a.cyl(X.metal, '#2c2f31', x, 0.1, -0.02, 0.1, 0.1, 0.06, PI2, 0, 0, 12);
  }
  for (let i = 0; i < 14; i++) {
   const x = -3.9 + i * 0.6;
   a.cyl(X.metal, '#6a6e70', x, 3.55, 0, 0.02, 0.002, 0.4, 0, 0, (R() - 0.5) * 0.3, 5);
  }
  a.sign('keep', -1.6, 1.9, 0.1, 1, null, {back: false});
  meshes(m, g).forEach(q => q.updateMatrix());
  g.position.set(0, 0, YZ + 0.46);
  root.add(g);
  XC.push({g, s0: -YZ - 10, s1: -YZ + 10});
  G_.g = g;
  G_.c = rect(-4.4, YZ + 0.3, 4.4, YZ + 0.62);
 }
 // the workshop, open to the yard
 {
  const q = k.at(11.6, 0, 14, -PI2),
   W = 15,
   D = 11,
   f = house(q, {
    name: 'The workshop',
    w: W,
    d: D,
    h: 4.4,
    mt: X.corr,
    col: '#6f7a72',
    in: [X.corr, '#7f8386'],
    floor: [X.conc, '#8d8a82'],
    ceil: false,
    beam: X.metal,
    roof: 'gable',
    crook: 0.006,
    flare: 0.002,
    pitch: 0.26,
    rc: '#7a5a48',
    trim: '#3f4a44',
    base: '#8d877a',
    front: [
     {u: 5.2, w: 6.4, y: 0, h: 3.6, kind: 'roller', shut: 0.1, main: 1, col: '#8a8f90'},
     {u: 11.6, w: 2.2, y: 1, h: 1.3}
    ],
    left: [{u: 5, w: 1.4, y: 1.5, h: 1}],
    right: [{u: 6, w: 1.4, y: 1.5, h: 1}]
   });
  bench2(f, -W / 2 + 2.2, -D + 0.75, 0, 3.4);
  I.toolbox(f, -W / 2 + 1.2, -D + 0.72, 0, {y: 0.97});
  shelf(f, 0.6, -D + 0.55, 0, 2.2);
  shelf(f, 3.1, -D + 0.55, 0, 2.2);
  engine(f, W / 2 - 2, -D + 3.4);
  bench2(f, W / 2 - 0.75, -4, -PI2, 2.6);
  stack(f, -W / 2 + 0.8, -D + 2.6, 4);
  stack(f, -W / 2 + 0.85, -D + 3.5, 3);
  barrel(f, -W / 2 + 0.7, -D + 4.6, '#3f5a70');
  barrel(f, -W / 2 + 0.75, -D + 5.3, '#7a3a28');
  f.cb(X.metal, '#8a2a1e', 4.9, 0.45, -D + 0.6, 0.7, 0.85, 0.5, 0.02);
  for (let i = 0; i < 4; i++) f.cb(X.chrome, '#8d9092', 4.9, 0.2 + i * 0.2, -D + 0.86, 0.5, 0.02, 0.02, 0.004);
  tubeL(f, -3.2, 3.9, -5, PI2, 1, {i: 20, d: 15});
  tubeL(f, 3.6, 3.9, -6, PI2, 1, {i: 18, d: 14, flick: 0.93});
  f.sign('map', -4.6, 1.9, -D + 0.26, 1.2);
  const b = f.at(W / 2 - 1.1, 0, -4, 0);
  Y.batt = {x: f.wx(W / 2 - 0.8, -4.3), z: f.wz(W / 2 - 0.8, -4.3), y: 0.965 + 0.02, yaw: 0.3};
  k.y = 0;
  f.cb(X.gloss, '#8a2a1e', W / 2 - 0.72, 1.08, -3.4, 0.3, 0.22, 0.24, 0.02);
  f.bar(X.rubber, '#8a1c14', W / 2 - 0.8, 1.1, -3.5, W / 2 - 0.85, 1.18, -4.15, 0.012, 5);
  f.bar(X.rubber, '#111', W / 2 - 0.7, 1.1, -3.5, W / 2 - 0.68, 1.18, -4.15, 0.012, 5);
  Y.lamps.push(
   {x: f.wx(-W / 2 + 2.6, -D + 0.75), z: f.wz(-W / 2 + 2.6, -D + 0.75), y: 1.085},
   {x: f.wx(-W / 2 + 3.05, -D + 0.78), z: f.wz(-W / 2 + 3.05, -D + 0.78), y: 1.085}
  );
  Y.eng = {x: f.wx(0.4, -5.6), z: f.wz(0.4, -5.6), y: 0.05};
  pallet(f, 0.4, 0.05, -5.6, 0.1);
  GARAGES.push({
   id: 'yard',
   yd: 1,
   name: 'The yard workshop',
   s: -(YZ + 14),
   x: 0,
   z: YZ + 33,
   yaw: 0,
   bay: {x: 0, z: YZ + 33, r: 16},
   bench: {x: f.wx(-W / 2 + 2.2, -D + 1.7), z: f.wz(-W / 2 + 2.2, -D + 1.7), y: 0.1}
  });
  q.sign('work', -2.3, 4.05, 0.1, 2.2);
  q.lamp(-2.3, 3.9, 1.6, '#ffd2a0', 18, 13);
 }
 // the gun house: a counter across the back, clothes on a rail
 {
  const q = k.at(-12.4, 0, 14, PI2),
   W = 13,
   D = 8,
   f = house(q, {
    name: 'The gun house',
    crook: 0.01,
    flare: 0.003,
    w: W,
    d: D,
    h: 3.1,
    mt: X.wood,
    col: '#7d6a50',
    in: [X.wood, '#8b7656'],
    floor: [X.wood, '#6b5842'],
    roof: 'flat',
    trim: '#4a3a2a',
    base: '#6d675c',
    cc: '#6f614a',
    front: [
     {u: 6.5, w: 3, y: 0, h: 2.5, kind: 'gap', main: 1},
     {u: 2.4, w: 1.9, y: 1, h: 1.2},
     {u: 10.6, w: 1.9, y: 1, h: 1.2}
    ],
    right: [{u: 4, w: 1.3, y: 1.1, h: 1}]
   });
  counter(f, -2.4, -D + 1.9, 0, 6.6, {col: '#5a4632'});
  for (let j = 0; j < 2; j++) f.box(X.wood, '#5c452e', -2.4, 1.35 + j * 0.62, -D + 0.3, 6.4, 0.09, 0.05);
  for (let i = 0; i < 10; i++) f.cyl(X.metal, '#3a3d40', -5.3 + i * 0.65, 1.9 + (i % 2) * 0.1, -D + 0.38, 0.012, 0.012, 0.12, PI2, 0, 0, 5);
  for (let i = 0; i < 6; i++) Y.guns.push({x: f.wx(-5.1 + i * 1.08, -D + 1.95), z: f.wz(-5.1 + i * 1.08, -D + 1.95), y: 1.03});
  for (const x of [-3.1, -1.7]) k.uo = 0;
  I.crate(f, 4.9, -D + 0.6, 0, {col: '#59603f'});
  f.cb(X.wood, '#6a5a3a', -6, 0.2, -D + 3.2, 0.6, 0.36, 0.5, 0.02);
  // the rail: coats, vests, helmets on a shelf
  const rx = 3.4,
   rz = -2.6;
  for (const e of [-1, 1]) {
   f.cyl(X.metal, '#5a5f61', rx + e * 1.5, 0.9, rz, 0.025, 0.025, 1.8);
   f.box(X.metal, '#5a5f61', rx + e * 1.5, 0.03, rz, 0.06, 0.05, 0.6);
   f.circ(rx + e * 1.5, rz, 0.12, {tall: false});
  }
  f.cyl(X.metal, '#6a6e70', rx, 1.8, rz, 0.02, 0.02, 3.05, 0, 0, PI2);
  ['#4a4438', '#5a3a2a', '#3b4a3c', '#6a6048', '#2f3438', '#7a4a2a', '#8a7a5a', '#33505c', '#59602f'].forEach((c, i) =>
   jacket(f, rx - 1.25 + i * 0.31, 1.8, rz, (R() - 0.5) * 0.34, c, i % 3 === 1 ? 0.98 : 0.72, i)
  );
  // hats and masks on a shelf by the wall
  {
   const sx = W / 2 - 0.28;
   f.box(X.wood, '#5c452e', sx, 1.55, rz - 1.1, 0.36, 0.04, 2);
   f.box(X.wood, '#5c452e', sx, 1.95, rz - 1.1, 0.36, 0.04, 2);
   const H = (z, y, n) => {
    if (n === 0) {
     f.geo(
      X.cloth,
      '#3a2f24',
      lathe([
       [0, 0.13],
       [0.06, 0.13],
       [0.1, 0.1],
       [0.11, 0.02],
       [0.2, 0.0],
       [0.235, 0.02],
       [0.2, -0.006],
       [0.1, -0.004]
      ]),
      sx,
      y,
      z
     );
    } else if (n === 1) {
     f.geo(
      X.gloss,
      '#b07f14',
      lathe([
       [0, 0.15],
       [0.05, 0.145],
       [0.1, 0.11],
       [0.125, 0.05],
       [0.13, 0],
       [0.155, -0.004],
       [0.13, -0.01]
      ]),
      sx,
      y,
      z
     );
     f.cb(X.gloss, '#b07f14', sx, y + 0.145, z, 0.2, 0.02, 0.03, 0.008);
    } else {
     f.geo(
      X.gloss,
      '#b3a688',
      lathe([
       [0, 0.24],
       [0.06, 0.232],
       [0.11, 0.19],
       [0.135, 0.11],
       [0.13, 0.02],
       [0.11, 0]
      ]),
      sx,
      y,
      z
     );
     f.cb(X.plain, '#0b0b0c', sx - 0.1, y + 0.1, z, 0.08, 0.09, 0.17, 0.02);
    }
   };
   [
    [0.6, 1],
    [0.1, 0],
    [-0.45, 2]
   ].forEach(([z, n]) => H(rz - 1.1 + z, 1.575, n));
   [
    [0.4, 0],
    [-0.3, 1]
   ].forEach(([z, n]) => H(rz - 1.1 + z, 1.975, n));
  }
  Y.wear = {x: f.wx(rx, rz + 0.9), z: f.wz(rx, rz + 0.9)};
  lampHang(f, -2.4, 2.6, -D + 2.6, 1, {i: 15, d: 12});
  lampHang(f, 3, 2.6, -3.4, 1, {i: 13, d: 11, flick: 0.94});
  sofa(f, 4.6, -D + 3.2, -PI2, '#5a4a40');
 }
 // the bays, work lamps on stands, and bulbs on a wire across everything
 for (const [x, z] of Y.rigs) bayMarks(k, x, z + 0.9, 4.6, 10);
 for (const [x, z, w] of [
  [-13, 23.6, 0.95],
  [13, 23.6, -0.95]
 ]) {
  const q = k.at(x, 0, z, w);
  for (let i = 0; i < 3; i++) {
   const a = i * 2.09;
   q.bar(X.metal, '#a8842a', 0, 1.1, 0, cos(a) * 0.6, 0.02, sin(a) * 0.6, 0.02, 5);
  }
  q.cyl(X.metal, '#8c8f91', 0, 1.7, 0, 0.025, 0.025, 1.5);
  q.box(X.metal, '#3a3d40', 0, 2.45, 0, 1, 0.05, 0.05);
  for (const e of [-1, 1]) {
   q.cb(X.metal, '#a8842a', e * 0.34, 2.6, 0.04, 0.36, 0.26, 0.12, 0.02, 0.2);
   glowBox(q, e * 0.34, 2.6, 0.115, 0.3, 0.2, 0.02, '#fff2d8');
  }
  q.lamp(0, 2.7, 1.2, '#ffe2b8', 46, 24);
  q.circ(0, 0, 0.3, {tall: false});
 }
 const P = [
  [-10.4, 2.4],
  [10.4, 2.4],
  [-10.4, 27.4],
  [10.4, 27.4],
  [-13.4, 49],
  [13.4, 49]
 ];
 for (const [x, z] of P) {
  k.cyl(X.wood, '#5c4a38', x, 2.7, z, 0.09, 0.07, 5.4, 0, 0, 0, 8);
  k.circ(x, z, 0.14);
 }
 for (const [a, b] of [
  [0, 3],
  [1, 2],
  [2, 3],
  [2, 5],
  [3, 4],
  [0, 1]
 ]) {
  const [x0, z0] = P[a],
   [x1, z1] = P[b],
   L = hypot(x1 - x0, z1 - z0),
   n = Math.round(L / 1.5);
  let p = null;
  for (let i = 0; i <= n; i++) {
   const t = i / n,
    w = [lerp(x0, x1, t), 5.25 - L * 0.045 * 4 * t * (1 - t), lerp(z0, z1, t)];
   if (p) k.bar(X.rubber, '#121212', ...p, ...w, 0.009, 3);
   if (i && i < n) {
    k.cyl(X.plain, '#17150f', w[0], w[1] - 0.05, w[2], 0.018, 0.022, 0.07, 0, 0, 0, 6);
    k.geo(X.bulb, '#ffffff', (CG.bulb ??= new V.SphereGeometry(0.042, 8, 6)), w[0], w[1] - 0.115, w[2]);
   }
   p = w;
  }
 }
 for (const [x, z] of [
  [0, 14.5],
  [-6, 44],
  [7, 46.5]
 ])
  k.lamp(x, 4.4, z, '#ffbe7a', 15, 17);
 // somewhere to sit
 fireBarrel(k, -6.6, 14.6);
 bench(k, -6.6, 12.3, 0);
 bench(k, -8.6, 16.4, 2.3);
 tyre(k, -4.4, 15.4, 0.12);
 k.cb(X.cloth, '#6a4a34', -4.8, 0.13, 13.2, 0.55, 0.24, 0.55, 0.08);
 // what people working here left standing: tool wagons, a crane on wheels, cable drums, planks, crates of parts
 const wagon = (x, z, a, c) => {
  const q = k.at(x, 0, z, a);
  q.cb(X.metal, c, 0, 0.52, 0, 0.68, 0.78, 0.44, 0.02);
  for (let i = 0; i < 4; i++) {
   q.cb(X.metal, c, 0, 0.24 + i * 0.18, 0.225, 0.62, 0.15, 0.02, 0.006);
   q.cb(X.chrome, '#8d9092', 0, 0.28 + i * 0.18, 0.245, 0.34, 0.02, 0.02, 0.005);
  }
  for (const e of [-1, 1]) for (const g of [-1, 1]) q.cyl(X.rubber, '#161718', e * 0.28, 0.07, g * 0.16, 0.07, 0.07, 0.04, 0, 0, PI2, 12);
  q.cb(X.plain, '#101010', 0, 0.915, 0, 0.62, 0.01, 0.38, 0.002);
  for (let i = 0; i < 7; i++)
   q.cb(
    R() < 0.6 ? X.chrome : X.gloss,
    pk(['#85898b', '#8a2a1e', '#c0962e']),
    -0.24 + i * 0.08,
    0.93,
    (R() - 0.5) * 0.16,
    0.022,
    0.018,
    0.2 + R() * 0.1,
    0.004,
    0,
    (R() - 0.5) * 0.5
   );
  q.col(-0.35, -0.23, 0.35, 0.23, {tall: false});
 };
 wagon(-4.4, 31.6, PI2, '#8a2a1e');
 wagon(4.5, 35.2, -PI2 - 0.2, '#3d5a6a');
 wagon(12.6, 30.4, -PI2 + 0.3, '#4a5a3a');
 {
  const q = k.at(13.4, 0, 34.4, -2.2),
   c = '#a8842a';
  for (const e of [-1, 1]) {
   q.bar(X.metal, c, e * 0.45, 0.1, -0.7, e * 0.62, 0.1, 1.3, 0.045);
   for (const g of [-0.7, 1.3]) q.cyl(X.rubber, '#161718', e * (g > 0 ? 0.62 : 0.45), 0.07, g, 0.07, 0.07, 0.05, 0, 0, PI2, 12);
  }
  q.bar(X.metal, c, -0.45, 0.1, -0.7, 0.45, 0.1, -0.7, 0.045);
  q.bar(X.metal, c, 0, 0.1, -0.6, 0, 1.7, -0.45, 0.06, 8);
  q.bar(X.metal, c, 0, 1.7, -0.45, 0, 2.25, 1.25, 0.05, 8);
  q.bar(X.chrome, '#8d9092', 0, 0.6, -0.5, 0, 1.9, 0.25, 0.03, 8);
  q.bar(X.chrome, '#707476', 0, 2.22, 1.2, 0, 1.3, 1.2, 0.009, 5);
  q.cb(X.metal, '#2c2f31', 0, 1.24, 1.2, 0.05, 0.14, 0.03, 0.01);
  q.col(-0.6, -0.7, 0.6, 1.3, {tall: false});
 }
 for (const [x, z, r] of [
  [-14.6, 27.6, 0.7],
  [-15.9, 28.6, 0.55]
 ]) {
  for (const y of [0.05, r * 0.95]) k.cyl(X.wood, '#7a6448', x, y, z, r, r, 0.05, 0, 0, 0, 18);
  k.cyl(X.rubber, '#17181a', x, r * 0.5, z, r * 0.62, r * 0.62, r * 0.86, 0, 0, 0, 18);
  k.circ(x, z, r, {tall: false});
 }
 for (let i = 0; i < 9; i++)
  k.cb(X.wood, pk(['#8a7352', '#7b6547', '#9a8260']), 21.6 + (i % 3) * 0.26, 0.06 + ((i / 3) | 0) * 0.06, 27.4, 0.23, 0.05, 3.6, 0.006, 0, (R() - 0.5) * 0.04);
 k.col(21.4, 25.6, 22.4, 29.2, {tall: false});
 pallet(k, -21.4, 0.02, 24.6, 0.1);
 pallet(k, -21.4, 0.15, 24.6, 0.16);
 pallet(k, -21.35, 0.28, 24.6, 0.05);
 for (const [x, z, h] of [
  [-21.7, 0.35, 0.5],
  [-21, 0.9, 0.42]
 ])
  k.cb(X.wood, '#7a6a48', x, 0.42 + h / 2, 24.2 + z, 0.62, h, 0.6, 0.012, 0, R() * 0.3);
 k.col(-22, 24, -20.7, 25.4, {tall: false});
 barrel(k, 10.7, 4.2, '#3f5a70');
 barrel(k, 11.4, 3.7, '#5a4a3c');
 barrel(k, -13.2, 4.4, '#7a3a28');
 stack(k, -14.4, 3.6, 4);
 tent(k, 17.4, 4.2, -0.5, '#5d5e44');
 // fuel, wheels, the wrecks nobody finished taking apart
 {
  const q = k.at(-19.6, 0, 42.5, PI2);
  q.cb(X.conc, '#979186', 0, 0.09, 0.1, 2.6, 0.18, 1.7, 0.04);
  for (const e of [-1, 1]) for (const g of [-1, 1]) q.box(X.metal, '#4b5256', e * 0.8, 1.1, g * 0.42 - 0.5, 0.08, 2, 0.08);
  q.cyl(X.metal, '#8a3a28', 0, 2.55, -0.5, 0.6, 0.6, 2.3, 0, 0, PI2, 18);
  for (const e of [-0.8, 0.8]) q.cyl(X.metal, '#6a2c1e', e, 2.55, -0.5, 0.615, 0.615, 0.06, 0, 0, PI2, 18);
  q.bar(X.rubber, '#15130f', 0.6, 2, -0.4, 0.42, 1.2, 0.1, 0.025, 6);
  q.col(-1, -1, 1, 0.05, {tall: false});
 }
 I.pump(k, -18.9, 42.5, PI2, {y: 0.18, fuel: 160});
 for (let i = 0; i < 4; i++) Y.cans.push(abs_(-19.4 + (i % 2) * 0.7, 39 + i * 0.55));
 barrel(k, -20.6, 45.6, '#7a3a28');
 barrel(k, -20.1, 46.4, '#3f5a70');
 barrel(k, -20.9, 46.6, '#5a4a3c');
 stack(k, 20.4, 40.4, 5);
 stack(k, 20.6, 41.3, 4);
 stack(k, 20.3, 42.3, 5);
 for (const [x, z] of [
  [17.6, 40.2],
  [18.3, 42.2],
  [16.9, 43.6],
  [18.6, 44.6]
 ])
  Y.wheels.push(abs_(x, z));
 car(k, 'sedan', -13.2, 50.4, 1.9, {lost: 15, use: 1, fuel: 3, col: '#6d7a80'});
 car(k, 'van', 11.6, 51.2, 1.35, {lost: 15, use: 1, fuel: 4});
 car(k, 'hatch', 18.6, 49.6, 0.4, {lost: 15, burnt: 1});
 pallet(k, 3.2, 0.02, 50.6, 0.3);
 pallet(k, 3.25, 0.15, 50.6, 0.36);
 skip(k, -2.4, 51.6, 0);
 Y.doors.push(abs_(-9.6, 46.8), abs_(14.9, 46.6));
 watch(k, -22.6, 4.2, 0.5, 4);
 streetLamp(k, 22.8, 28.6, -PI2, 1);
 streetLamp(k, -22.8, 29.4, PI2, 2);
 cone(k, -5.4, 2.4);
 cone(k, 5.6, 2.6);
 jersey(k, 8.8, 2, 0.1, {chev: 1});
 R = r0;
}
// ---- the old motorway: everybody tried to leave on the same day ----
// lanes 3.7 m, a concrete barrier 0.81 m high in the middle, gantries 5.6 m clear
function motorway() {
 const r0 = R;
 R = rng(907);
 const at = (s, x = 0, o) => {
  const X = roadX(s) + x;
  return new At(X, ground(X, -s), -s, roadYaw(s), o);
 };
 // barrier: 3 m pieces with the real sloped foot. Some were hit, two gaps let you change sides
 {
  const pr = [
    [0.3, 0],
    [0.3, 0.08],
    [0.13, 0.33],
    [0.085, 0.81],
    [-0.085, 0.81],
    [-0.13, 0.33],
    [-0.3, 0.08],
    [-0.3, 0]
   ],
   gap = s => (s > 41 && s < 50) || (s > 69 && s < 77);
  for (let s = 17; s < 110; s += 3.04) {
   if (gap(s)) continue;
   const hit = R() < 0.14,
    k = at(s, hit ? rr(-0.35, 0.35) : rr(-0.03, 0.03)).at(0, -0.04, 0, hit ? rr(-0.3, 0.3) : rr(-0.012, 0.012)),
    c = pk(['#a7a195', '#9d978a', '#b0aa9d']);
   for (let i = 0; i < pr.length - 1; i++) {
    const [a, b] = pr[i],
     [e, f] = pr[i + 1];
    k.quad(X.conc, c, [
     [a, b, 1.5],
     [a, b, -1.5],
     [e, f, -1.5],
     [e, f, 1.5]
    ]);
   }
   for (const z of [1.5, -1.5]) {
    const q = z > 0 ? 1 : -1;
    for (const e of [
     [0, 1, 6, 7],
     [1, 2, 5, 6],
     [2, 3, 4, 5]
    ])
     k.quad(
      X.conc,
      '#8f897c',
      (q > 0 ? e : [...e].reverse()).map(i => [pr[i][0], pr[i][1], z])
     );
   }
   k.cb(X.plain, s % 2 < 1 ? '#c23a22' : '#c9a13a', 0, 0.86, 0, 0.07, 0.09, 0.05, 0.01);
   k.col(-0.24, -1.52, 0.24, 1.52, {tall: false});
  }
  // the start of it is dressed with drums full of sand
  for (const [s, x] of [
   [14.6, 0],
   [12.9, -0.45],
   [12.9, 0.45]
  ]) {
   const k = at(s, x);
   k.cyl(X.plain, '#c9771f', 0, 0.48, 0, 0.42, 0.46, 0.96, 0, 0, 0, 16);
   for (const y of [0.35, 0.68]) k.cyl(X.plain, '#e2dcc8', 0, y, 0, 0.452, 0.452, 0.13, 0, 0, 0, 16);
   k.circ(0, 0, 0.45, {tall: false});
  }
 }
 // gantries across all lanes
 const gantry = (s, L, R_, o = {}) => {
  const w = roadHW(s) + 1.3,
   k = at(s),
   y0 = ground(k.wx(-w, 0), k.wz(-w, 0)) - k.y,
   y1 = ground(k.wx(w, 0), k.wz(w, 0)) - k.y,
   H = 6.1,
   g = '#6d7476';
  for (const [e, y] of [
   [-1, y0],
   [1, y1]
  ]) {
   for (const z of [-0.45, 0.45]) k.bar(X.metal, g, e * w, y - 0.3, z, e * w, H + 1.2, z, 0.13, 8);
   for (let i = 0; i < 5; i++) {
    const a = y + i * 1.35,
     b = a + 1.35;
    k.bar(X.metal, g, e * w, a, i % 2 ? 0.45 : -0.45, e * w, min(H, b), i % 2 ? -0.45 : 0.45, 0.045, 5);
   }
   k.cb(X.conc, '#8f897c', e * w, y + 0.1, 0, 0.9, 0.8, 1.5, 0.06);
   k.circ(e * w, -0.35, 0.5);
   k.circ(e * w, 0.35, 0.5);
  }
  for (const y of [H, H + 1.2]) for (const z of [-0.45, 0.45]) k.bar(X.metal, g, -w, y, z, w, y, z, 0.075, 6);
  const n = 14;
  for (let i = 0; i < n; i++) {
   const a = lerp(-w, w, i / n),
    b = lerp(-w, w, (i + 1) / n);
   for (const z of [-0.45, 0.45]) k.bar(X.metal, g, a, i % 2 ? H : H + 1.2, z, b, i % 2 ? H + 1.2 : H, z, 0.035, 5);
   k.bar(X.metal, g, a, H, -0.45, a, H, 0.45, 0.03, 4);
  }
  for (const [t, x, rz] of [
   [L, -5.2, 0],
   [R_, 5.2, o.fall || 0]
  ]) {
   k.sign(t, x, H + 0.45 - (rz ? 0.35 : 0), 0.62, 5.2, null, {rz});
   k.cb(X.metal, '#3a3d40', x, H - 0.95, 1.15, 4.6, 0.06, 0.5, 0.02);
   for (const e of [-1.7, 0, 1.7]) {
    k.cb(X.metal, '#4a4e50', x + e, H - 0.86, 1.35, 0.5, 0.12, 0.2, 0.03);
   }
  }
 };
 gantry(20, 'hwB', 'hwA');
 gantry(94, 'hwB', 'hwC', {fall: -0.13});
 {
  const k = at(20);
  k.lamp(5.2, 5.3, 1.9, '#dfe6ff', 13, 13, {flick: 0.75});
 }
 // the cars. They all face the border: this was the way out
 const C = (s, t, x, o = {}) => car(new At(roadX(s), 0, -s), t, x, 0, PI + roadYaw(s) + (o.tw ?? rr(-0.07, 0.07)), o);
 C(24.5, 'sedan', 6.9, {use: 1, fuel: 6});
 C(31, 'hatch', 7.1, {tw: 0.14});
 C(37.5, 'pickup', 7.0);
 C(29, 'van', 10.6, {tw: -0.18});
 C(52, 'sedan', 3.1, {tw: -0.1});
 C(58.4, 'hatch', 2.9, {use: 1, fuel: 4});
 C(64.6, 'sedan', 3.2, {burnt: 1, tw: 0.2});
 C(55, 'sedan', 10.7, {tw: 0.3});
 C(79.5, 'van', 6.8, {use: 1, fuel: 11});
 C(86, 'sedan', 6.7, {tw: -0.12});
 C(67.5, 'hatch', 10.7, {tw: -0.35, burnt: 1});
 C(102, 'pickup', 2.8, {tw: 0.12, use: 1, fuel: 7});
 C(108.5, 'sedan', 2.9);
 C(105, 'hatch', 9.8, {tw: 0.5});
 // wrong way round for the side that is left of the barrier in our direction: the same jam, other gaps
 C(27, 'hatch', -6.9, {use: 1, fuel: 5});
 C(33.5, 'sedan', -6.8, {tw: 0.1});
 C(40, 'sedan', -7.1, {burnt: 1, tw: -0.25});
 C(35.5, 'pickup', -10.7, {tw: 0.12});
 C(56, 'sedan', -2.8);
 C(62, 'van', -2.9, {tw: 0.08});
 C(68, 'hatch', -3.0, {use: 1, fuel: 3, tw: -0.16});
 C(59, 'sedan', -10.6, {tw: -0.3});
 lorry(new At(roadX(88), 0, -88), -7.7, 0, PI + roadYaw(88) - 0.13, {col: '#39506a', box: '#a29b88', open: 0.8, use: 1});
 C(103, 'sedan', -2.6, {tw: -0.1});
 bus(new At(roadX(106), 0, -106), -9.7, 0, PI + roadYaw(106) + 0.06, {col: '#b9b6aa', use: 1});
 // what people carried and dropped: cases, bags, a pram, coats on the tar
 const cols = ['#6a2f28', '#2d4a5a', '#7a6a42', '#3a3f3c', '#59603f', '#8a5a2a'];
 for (let i = 0; i < 46; i++) {
  const s = rr(20, 112),
   x = pk([-1, 1]) * (R() < 0.5 ? rr(4.6, 5.2) : R() < 0.5 ? rr(8.6, 10.2) : rr(1, 1.5)),
   q = at(s, x).at(0, 0, 0, R() * 6.3),
   t = R(),
   c = pk(cols);
  if (t < 0.4) {
   const h = rr(0.42, 0.62);
   if (R() < 0.4) q.cb(X.cloth, c, 0, h / 2, 0, h * 0.72, h, 0.24, 0.05);
   else q.cb(X.cloth, c, 0, 0.13, 0, h * 0.72, 0.24, h, 0.05);
   q.bar(X.metal, '#2c2f31', -0.08, R() < 0.5 ? 0.27 : 0.25, 0.1, 0.08, 0.27, 0.1, 0.012, 4);
  } else if (t < 0.7) q.cb(X.cloth, c, 0, 0.13, 0, 0.5, 0.26, 0.3, 0.11);
  else {
   q.cb(X.cloth, c, 0, 0.03, 0, 0.8, 0.05, 0.55, 0.02, 0, 0, 0.03);
   q.cb(X.cloth, c, 0.35, 0.04, 0.2, 0.5, 0.06, 0.16, 0.02, 0, 0.7, 0);
  }
 }
 {
  const q = at(47, -1.6).at(0, 0, 0, 0.8);
  q.cb(X.cloth, '#2d3a4a', 0, 0.62, 0, 0.4, 0.3, 0.72, 0.12);
  q.geo(X.cloth, '#2d3a4a', new V.SphereGeometry(0.24, 10, 7, 0, PI, 0, PI2 + 0.2), 0, 0.78, -0.2, 0, 0, 0);
  for (const e of [-0.2, 0.2]) {
   for (const z of [-0.3, 0.3]) q.cyl(X.rubber, '#161718', e, 0.13, z, 0.13, 0.13, 0.04, 0, 0, PI2, 12);
   q.bar(X.chrome, '#8a8d8e', e, 0.13, -0.3, e, 0.5, 0.3, 0.014, 5);
   q.bar(X.chrome, '#8a8d8e', e, 0.13, 0.3, e, 1.02, -0.52, 0.014, 5);
  }
  q.bar(X.chrome, '#8a8d8e', -0.2, 1.02, -0.52, 0.2, 1.02, -0.52, 0.016, 5);
 }
 for (const [s, x] of [
  [45, 4.8],
  [72, -8.9],
  [96.5, 8.8]
 ])
  brk('crate', rside(s, 0) + x, -s, {r: R()});
 for (const [s, x] of [
  [49.5, -9.8],
  [73.5, 9.6]
 ])
  brk('barrel', roadX(s) + x, -s);
 R = r0;
}
// ---- the avenue: the last cars of the city, all pointing at the bridge. One lane in the middle was pushed free ----
function avenue() {
 const r0 = R;
 R = rng(4411);
 const cols = ['#6a2f28', '#2d4a5a', '#7a6a42', '#3a3f3c', '#59603f', '#8a5a2a'],
  busy = (s, x, hw, hl) => {
   const X = roadX(s) + x;
   let b = CROSS.some(c => abs(c - s) < 9) || CAMPS.some(c => abs(c.s - s) < 24);
   if (!b)
    near(-s - hl - 2, -s + hl + 2, c => {
     if (c.off) return;
     const x0 = c.box ? c.x0 : c.x - c.r,
      x1 = c.box ? c.x1 : c.x + c.r,
      z0 = c.box ? c.z0 : c.z - c.r,
      z1 = c.box ? c.z1 : c.z + c.r;
     if (x1 > X - hw && x0 < X + hw && z1 > -s - hl && z0 < -s + hl) b = true;
    });
   return b;
  };
 const kind = () => pk(['sedan', 'sedan', 'hatch', 'hatch', 'van', 'pickup']);
 for (const [a, b, dens] of [
  [1186, 1250, 0.86],
  [1272, 1300, 0.6],
  [1336, 1440, 0.8],
  [1464, 1500, 0.7]
 ])
  for (const sd of [-1, 1]) {
   let s = a + rr(0, 3);
   while (s < b) {
    const t = kind(),
     l = CAR[t].L,
     go = R() < dens,
     tw = rr(-0.08, 0.08) + (R() < 0.16 ? rr(-0.25, 0.25) : 0),
     x = sd * rr(4.75, 5.1),
     o = {tw},
     u = R(),
     v = R(),
     curb = R() < 0.2;
    if (go && !busy(s, x, 1.15, l / 2 + 0.25)) {
     if (u < 0.16) o.burnt = 1;
     else if (u < 0.34) {
      o.use = 1;
      o.fuel = 2 + Math.round(v * 7);
     }
     car(new At(roadX(s), 0, -s), t, x, 0, PI + roadYaw(s) + tw, o);
     if (curb && !busy(s + 1, sd * 8.3, 1.2, l / 2 + 0.3))
      car(new At(roadX(s + 1), 0, -s - 1), pk(['sedan', 'hatch']), sd * 8.3, 0, PI + roadYaw(s) + rr(-0.4, 0.4), {burnt: v < 0.4 ? 1 : 0});
     for (let i = 0; i < 2; i++) {
      const c = pk(cols),
       bx = sd * rr(3.3, 3.7),
       bs = s + rr(-2, 2),
       q = new At(roadX(bs) + bx, ground(roadX(bs) + bx, -bs), -bs, 0).at(0, 0, 0, R() * 6.3),
       w = R();
      if (w < 0.45) {
       const h = rr(0.42, 0.6);
       q.cb(X.cloth, c, 0, 0.13, 0, h * 0.72, 0.24, h, 0.05);
      } else if (w < 0.75) q.cb(X.cloth, c, 0, 0.13, 0, 0.5, 0.26, 0.3, 0.11);
      else q.cb(X.cloth, c, 0, 0.03, 0, 0.8, 0.05, 0.55, 0.02, 0, 0, 0.03);
     }
    }
    s += l + rr(0.7, 2.2);
   }
  }
 R = r0;
}
// ---- the ones who did not make it to the city: crashes to shove or squeeze past, a queue that ran dry, cars in the ditch ----
function stranded() {
 const r0 = R;
 R = rng(9127);
 const cols = ['#6a2f28', '#2d4a5a', '#7a6a42', '#3a3f3c', '#59603f'],
  put = (t, s, x, a, o = {}) => car(new At(roadX(s), 0, -s), t, x, 0, PI + roadYaw(s) + a, {tw: a, ...o}),
  lost = (s, x, n) => {
   for (let i = 0; i < n; i++) {
    const c = pk(cols),
     bx = x + rr(-1.6, 1.6),
     bs = s + rr(-2.4, 2.4),
     q = new At(roadX(bs) + bx, ground(roadX(bs) + bx, -bs), -bs, 0).at(0, 0, 0, R() * 6.3),
     w = R();
    if (w < 0.4) {
     const h = rr(0.42, 0.6);
     q.cb(X.cloth, c, 0, 0.13, 0, h * 0.72, 0.24, h, 0.05);
    } else if (w < 0.7) q.cb(X.cloth, c, 0, 0.13, 0, 0.5, 0.26, 0.3, 0.11);
    else q.cb(X.cloth, c, 0, 0.03, 0, 0.8, 0.05, 0.55, 0.02, 0, 0, 0.03);
   }
  },
  // a warning triangle on its little feet, some way before the crash
  tri = (s, x) => {
   const X_ = roadX(s) + x,
    q = new At(X_, ground(X_, -s), -s, PI + roadYaw(s) + rr(-0.3, 0.3));
   for (let i = 0; i < 3; i++) {
    const a = PI / 2 + i * 2.0944,
     b = a + 2.0944;
    q.bar(X.plain, '#c8321c', cos(a) * 0.27, 0.24 + sin(a) * 0.27, 0, cos(b) * 0.27, 0.24 + sin(b) * 0.27, 0, 0.028, 4);
   }
   q.bar(X.metal, '#24262a', -0.2, 0.02, -0.14, 0.2, 0.02, 0.14, 0.012, 4);
   q.bar(X.metal, '#24262a', -0.2, 0.02, 0.14, 0.2, 0.02, -0.14, 0.012, 4);
  };
 // forest: a van slewed across the road, a car in its side. Room for a careful driver on the left
 tri(404, 1.4);
 put('van', 428, 1.9, 1.28);
 put('sedan', 423.7, 0.7, 0.16, {use: 1, fuel: 9});
 lost(425, -0.6, 4);
 // forest, after the tree: three that were waved off the road, and one that found a trunk
 put('hatch', 531, 3.5, 0.12);
 put('sedan', 537, 3.7, -0.08, {use: 1, fuel: 6});
 put('pickup', 543.6, 3.6, 0.05);
 lost(540, 2, 4);
 put('hatch', 602, -4.4, 0.95, {burnt: 1});
 // mountain, over the top: a pile-up right across. Somebody has to push
 tri(792, -1.2);
 put('pickup', 815, -2.8, 1.42);
 put('hatch', 811.6, 3.1, -0.5, {use: 1, fuel: 5});
 put('sedan', 818.4, 4.3, 2.5, {burnt: 1});
 lost(810, 0, 5);
 // the long queue in the snow, still in its lane, doors open, nobody in it
 {
  let s = 940;
  for (const t of ['sedan', 'hatch', 'van', 'sedan', 'pickup', 'hatch', 'sedan']) {
   put(t, s, 2.5 + rr(-0.25, 0.25), rr(-0.07, 0.07), s > 958 && s < 964 ? {use: 1, fuel: 11} : {});
   if (R() < 0.7) lost(s, 0.6, 1);
   s += CAR[t].L + rr(1.2, 3);
  }
 }
 R = r0;
}
export function buildPlaces() {
 HK.art = n => {
  const g = new V.Group(),
   m = new Map(),
   a = new At(0, 0, 0, 0, {m, ex: 0.5, gy: 0});
  a.sign(n, 0, 2.05, 0.09, 1.7, null, {rz: 0.05, back: false});
  a.cb(X.wood, '#5c4a38', 0, 2.05, 0.02, 1.86, 1, 0.12, 0.05, 0, 0, 0.05);
  meshes(m, g).forEach(q => q.updateMatrix());
  return g;
 };
 desert();
 giants();
 station();
 strip();
 woods();
 pass();
 city();
 bridge();
 yard();
 motorway();
 avenue();
 stranded();
 bake();
}
