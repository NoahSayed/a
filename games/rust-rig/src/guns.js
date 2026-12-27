// Weapons for the hand, and the workshop that shapes them (props.js uses it too). Made-up designs, looks only.
// Everything is built from separate parts in one shared material: colour, light in corners and worn edges sit in the
// vertices, and a small stack of surface pictures (steel, wood, cloth, grip, rust, stipple, rope, marks) adds the grain.
// Side view coordinates: f forward along the barrel (-z), u up, x to the right. The grip is at the origin.
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {V, sin, cos, PI, max, min, abs, floor, hypot, clamp, lerp, smooth, rng, rnd} from './core.js';

export const COL = {
 STEEL: '#5b626b',
 DARK: '#2b2e34',
 BLUE: '#373c45',
 BRIGHT: '#a4aab0',
 BRASS: '#b58a35',
 RUST: '#7a4122',
 WOOD: '#74451f',
 WOOD2: '#4a2a12',
 RED: '#b02a1b',
 OLIVE: '#45452f',
 TAPE: '#b9a77c',
 BLACK: '#17171a',
 CLOTH: '#d3c298',
 YEL: '#f0b41c',
 WHITE: '#e9e6da',
 GREEN: '#3f9b46',
 COPPER: '#9a5630'
};
const {STEEL, DARK, BLUE, BRIGHT, BRASS, RUST, WOOD, WOOD2, RED, OLIVE, TAPE, BLACK, CLOTH, YEL, WHITE, COPPER} = COL;

// ---- surface pictures: red light and dark, green gloss and wear, blue and alpha the slope ----
const TS = 256,
 TF = 512;
let tex = null;
function pictures() {
 if (tex) return tex;
 const R = rng(77),
  n = TS,
  A = n * n,
  field = (fx, fy) => {
   const g = Array.from({length: fx * fy}, R),
    a = new Float32Array(A);
   for (let y = 0; y < n; y++) {
    const v = (y / n) * fy,
     j = floor(v),
     j2 = (j + 1) % fy;
    let q = v - j;
    q = q * q * (3 - 2 * q);
    for (let x = 0; x < n; x++) {
     const w = (x / n) * fx,
      i = floor(w),
      i2 = (i + 1) % fx;
     let p = w - i;
     p = p * p * (3 - 2 * p);
     a[y * n + x] = lerp(lerp(g[j * fx + i], g[j * fx + i2], p), lerp(g[j2 * fx + i], g[j2 * fx + i2], p), q);
    }
   }
   return a;
  },
  n4 = field(4, 4),
  n9 = field(9, 9),
  n20 = field(20, 20),
  n50 = field(50, 50),
  n110 = field(110, 110),
  br = field(6, 120),
  gr = field(3, 64),
  po = field(14, 120),
  tri = x => abs((x - floor(x)) * 2 - 1),
  out = new Uint8Array(TF * TF * 4 * 8);
 const scr = new Float32Array(A);
 for (let k = 0; k < 70; k++) {
  let x = R() * n,
   y = R() * n;
  const a = (R() - 0.5) * 1.3 + (R() < 0.2 ? 1.5 : 0),
   l = 8 + R() * 70,
   s = 0.3 + R() * 0.7;
  for (let i = 0; i < l; i++) {
   x += cos(a);
   y += sin(a);
   const j = ((floor(y) + n * 4) % n) * n + ((floor(x) + n * 4) % n);
   scr[j] = max(scr[j], s * (1 - abs(i / l - 0.5) * 1.4));
  }
 }
 // [picture, height, gloss, depth of the slope]
 const L = [
  i => [
   0.5 + (n9[i] - 0.5) * 0.34 + (br[i] - 0.5) * 0.2 + (n110[i] - 0.5) * 0.12 + scr[i] * 0.42,
   (br[i] - 0.5) * 0.22 - scr[i] * 0.35 + (n50[i] > 0.86 ? -0.3 : 0),
   n20[i] * 0.62 + n50[i] * 0.38
  ],
  (i, x, y) => {
   const w = n4[i] * 1.7 + n9[i] * 0.35,
    g = 0.5 + 0.5 * sin(((y / n) * 7 + w) * PI * 2),
    p = smooth(0.66, 0.8, po[i]),
    v = 0.2 + g * 0.46 + (gr[i] - 0.5) * 0.62 - p * 0.34;
   return [v, g * 0.12 - p * 0.7, n20[i] * 0.5 + n9[i] * 0.5];
  },
  (i, x, y) => {
   const a = abs(sin((x / n) * PI * 20)),
    b = abs(sin((y / n) * PI * 20)),
    o = (floor((x / n) * 20) + floor((y / n) * 20)) & 1,
    h = o ? a * 0.9 + b * 0.2 : b * 0.9 + a * 0.2;
   return [0.28 + h * 0.42 + (n20[i] - 0.5) * 0.4 + (n110[i] - 0.5) * 0.2, h, n20[i]];
  },
  (i, x, y) => {
   const u = (x / n) * 12,
    v = (y / n) * 12,
    h = min(tri(u + v), tri(u - v));
   return [0.26 + h * 0.62 + (n20[i] - 0.5) * 0.2, h * 1.5, n20[i]];
  },
  i => {
   const r = smooth(0.3, 0.75, n9[i] * 0.55 + n20[i] * 0.45),
    p = n50[i] * 0.6 + n110[i] * 0.4;
   return [0.2 + r * 0.5 + (p - 0.5) * 0.5, p * 0.9 + r * 0.3, 0.35 + n20[i] * 0.6];
  },
  i => [0.5 + (n110[i] - 0.5) * 0.36 + (n9[i] - 0.5) * 0.3 - (n50[i] > 0.8 ? 0.12 : 0), n110[i] * 0.8 + n50[i] * 0.3, n20[i]],
  (i, x, y) => {
   const h = abs(sin(((x / n) * 8 + (y / n) * 8) * PI));
   return [0.22 + h * 0.55 + (n50[i] - 0.5) * 0.25, h * 1.6, n20[i]];
  }
 ];
 const h = new Float32Array(A),
  dep = [0.55, 1.2, 1.6, 3.2, 1.6, 1, 2];
 L.forEach((fn, l) => {
  const v = [];
  for (let y = 0, i = 0; y < n; y++)
   for (let x = 0; x < n; x++, i++) {
    v[i] = fn(i, x, y);
    h[i] = v[i][1];
   }
  for (let y = 0, i = 0; y < n; y++)
   for (let x = 0; x < n; x++, i++) {
    const dx = h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)],
     dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x],
     c = [v[i][0], v[i][2], 0.5 - dx * 0.35 * dep[l], 0.5 - dy * 0.35 * dep[l]];
    for (let t = 0; t < 4; t++) {
     const o = (l * TF * TF + (y + (t >> 1) * n) * TF + x + (t & 1) * n) * 4;
     for (let k = 0; k < 4; k++) out[o + k] = clamp(c[k], 0, 1) * 255;
    }
   }
 });
 // marks people left on things, four by four
 if (typeof document !== 'undefined') {
  const c = document.createElement('canvas');
  c.width = c.height = TF;
  const x = c.getContext('2d', {willReadFrequently: true}),
   Z = TF / 4;
  x.fillStyle = '#000';
  x.fillRect(0, 0, TF, TF);
  x.fillStyle = x.strokeStyle = '#fff';
  x.lineCap = 'round';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const at = (i, fn) => {
    x.save();
    x.beginPath();
    x.rect((i % 4) * Z + 3, (i >> 2) * Z + 3, Z - 6, Z - 6);
    x.clip();
    x.translate((i % 4) * Z + Z / 2, (i >> 2) * Z + Z / 2);
    fn();
    x.restore();
   },
   ln = (w, ...p) => {
    x.lineWidth = w;
    x.beginPath();
    for (let i = 0; i < p.length; i += 2) x[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]);
    x.stroke();
   },
   tx = (s, z, f = '900') => {
    x.font = `${f} ${z}px sans-serif`;
    x.fillText(s, 0, 4);
   };
  at(0, () => {
   for (let k = 0; k < 4; k++) ln(5, -44 + k * 17, -34 + (k % 2) * 5, -40 + k * 17, 32);
   ln(5, -54, 22, 20, -24);
   ln(5, 36, -32, 40, 34);
  });
  at(1, () => tx('07', 92));
  at(2, () => {
   for (let k = -4; k < 5; k++) ln(15, k * 34 - 40, 70, k * 34 + 40, -70);
  });
  at(3, () => {
   ln(11, -46, 0, 40, 0);
   ln(11, 12, -30, 44, 0, 12, 30);
  });
  at(4, () => {
   tx('KEEP', 42);
   x.translate(0, 40);
   tx('DRY', 36);
  });
  at(5, () => {
   x.lineWidth = 8;
   x.beginPath();
   x.arc(0, 0, 22, 0, 7);
   x.stroke();
   for (let k = 0; k < 8; k++) ln(8, cos((k * PI) / 4) * 34, sin((k * PI) / 4) * 34, cos((k * PI) / 4) * 52, sin((k * PI) / 4) * 52);
  });
  at(6, () => tx('M4-418', 30, '700'));
  at(7, () => {
   for (let k = 0; k < 11; k++) ln(1.5 + (k % 3), -54 + k * 9, -20 + ((k * 31) % 44), -26 + k * 8, -34 + ((k * 17) % 50));
  });
  at(8, () => {
   x.beginPath();
   for (let k = 0; k < 6; k++) {
    x.moveTo(-58 + k * 20, -24);
    x.lineTo(-38 + k * 20, -24);
    x.lineTo(-48 + k * 20, 8);
   }
   x.fill();
   x.beginPath();
   for (let k = 0; k < 5; k++) {
    x.moveTo(-48 + k * 20, 30);
    x.lineTo(-28 + k * 20, 30);
    x.lineTo(-38 + k * 20, 0);
   }
   x.fill();
  });
  at(9, () => {
   for (let k = 0; k < 3; k++) ln(12, -40 + k * 26, -34, -14 + k * 26, 0, -40 + k * 26, 34);
  });
  at(10, () => {
   x.rotate(-0.12);
   x.font = 'italic 700 44px cursive';
   x.fillText('Dora', 0, 0);
   ln(4, -44, 30, 46, 24);
  });
  at(11, () => {
   x.lineWidth = 5;
   x.beginPath();
   x.arc(0, 0, 50, 0, 7);
   x.stroke();
   for (let k = 0; k < 24; k++) {
    const a = (k * PI) / 12,
     l = k % 6 ? 42 : 32;
    ln(4, cos(a) * l, sin(a) * l, cos(a) * 50, sin(a) * 50);
   }
  });
  at(12, () => x.fillRect(-58, -9, 116, 18));
  at(13, () => tx('RIG 12', 34));
  at(14, () => {
   x.beginPath();
   x.arc(0, 0, 40, 0, 7);
   x.fill();
  });
  at(15, () => {
   for (let k = 0; k < 13; k++) ln(4, -54 + k * 9, k % 4 ? -6 : -24, -54 + k * 9, 24);
  });
  const d = x.getImageData(0, 0, TF, TF).data,
   o = 7 * TF * TF * 4;
  for (let i = 0; i < TF * TF; i++) {
   out[o + i * 4] = d[i * 4];
   out[o + i * 4 + 1] = out[o + i * 4 + 2] = out[o + i * 4 + 3] = 128;
  }
 }
 tex = new V.DataArrayTexture(out, TF, TF, 8);
 tex.wrapS = tex.wrapT = V.RepeatWrapping;
 tex.magFilter = V.LinearFilter;
 tex.minFilter = V.LinearMipmapLinearFilter;
 tex.generateMipmaps = true;
 tex.anisotropy = 4;
 tex.needsUpdate = true;
 return tex;
}

// ---- the one material ----
// fill: a little light of its own so shapes can be read in the dark. glow: how strongly lit labels shine
export const gunLight = {value: 0.05},
 gunGlow = {value: 0.3};
function make(fill, glow, dirt) {
 const m = new V.MeshStandardMaterial({roughness: 1, metalness: 1});
 m.onBeforeCompile = s => {
  Object.assign(s.uniforms, {gT: {value: pictures()}, gFill: fill, gGlow: glow, gDirt: {value: dirt}});
  s.vertexShader = s.vertexShader
   .replace(
    '#include <common>',
    '#include <common>\nattribute vec4 aC,aS;attribute vec2 aU;varying vec4 vC;varying vec3 vS;varying vec2 vGu;flat varying vec2 vL;'
   )
   .replace('#include <begin_vertex>', '#include <begin_vertex>\nvC=aC;vS=aS.yzw/255.;vGu=aU;vL=vec2(mod(aS.x,16.),floor(aS.x/16.));');
  s.fragmentShader = s.fragmentShader
   .replace(
    '#include <common>',
    '#include <common>\nuniform sampler2DArray gT;uniform float gFill,gGlow,gDirt;varying vec4 vC;varying vec3 vS;varying vec2 vGu;flat varying vec2 vL;'
   )
   .replace(
    '#include <color_fragment>',
    `vec4 tx=texture(gT,vec3(vGu,vL.x));vec3 gc=pow(vC.rgb,vec3(2.2));float gao=vC.a,wr=0.;
if(vL.x>6.5){if(tx.r<.5)discard;tx.gba=vec3(.5);}else{gc*=.36+tx.r*1.28;wr=smoothstep(.34,.62,vS.z*(.42+tx.g*.62));float mx=max(gc.r,max(gc.g,gc.b)),sa=1.-min(gc.r,min(gc.g,gc.b))/(mx+1e-4);gc=mix(gc,mix(gc*1.5+.03,vec3(.52,.54,.56),vS.x*smoothstep(.75,.4,sa)),wr*.85);if(vL.x<.5&&vS.x<.75){float q=texture(gT,vec3(vGu*.31,4.)).r*.55+texture(gT,vec3(vGu*.11+.3,0.)).g*.5,cp=smoothstep(.6,.66,q)*smoothstep(.25,.5,sa);gc=mix(gc,mix(vec3(.085,.045,.028),vec3(.2,.19,.185),smoothstep(.66,.74,q)),cp*.92);}gc=mix(gc,gc*.5+vec3(.05,.038,.024),(1.-gao)*.55);gc=mix(gc,gc*vec3(.4,.33,.26)+.006,gDirt*smoothstep(.6,.34,texture(gT,vec3(vGu*.07,0.)).g+(gao-1.)*.3));}
diffuseColor.rgb=gc;`
   )
   .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vS.y+(tx.g-.5)*.42-wr*.16+(1.-gao)*.25,.12,1.);')
   .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=clamp(vS.x*(.35+.65*gao),0.,1.);')
   .replace(
    '#include <normal_fragment_maps>',
    `{vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 s0=dFdx(vGu),s1=dFdy(vGu);vec3 c1=cross(q1,normal),c0=cross(normal,q0),T=c1*s0.x+c0*s1.x,B=c1*s0.y+c0*s1.y;float dt=max(dot(T,T),dot(B,B));if(dt>0.){float k=inversesqrt(dt);vec2 b=(tx.ba-.50196)*2.;normal=normalize(normal+(T*b.x+B*b.y)*k);}}`
   )
   .replace(
    '#include <emissivemap_fragment>',
    `totalEmissiveRadiance+=gc*(vL.y<.5?0.:vL.y<1.5?gGlow:1.7)+(gc+.012)*gFill*gao*(.55+.9*max(normal.y,0.)+1.1*pow(max(0.,1.-abs(normalize(vViewPosition).z*normal.z)),3.));`
   )
   .replace(
    '#include <aomap_fragment>',
    'reflectedLight.indirectDiffuse*=gao;reflectedLight.indirectSpecular*=gao*gao;reflectedLight.directDiffuse*=.45+.55*gao;reflectedLight.directSpecular*=.2+.8*gao;{vec3 q=reflectedLight.directDiffuse+reflectedLight.directSpecular;float l=max(q.r,max(q.g,q.b)),k=1./(1.+max(0.,l-.55)*1.15);reflectedLight.directDiffuse*=k;reflectedLight.directSpecular*=k;}'
   );
 };
 m.customProgramCacheKey = () => 'rigguns';
 return m;
}
export const GMAT = make(gunLight, gunGlow, 0.12),
 PMAT = make({value: 0.1}, {value: 0.45}, 0.75);

// ---- the workshop ----
// kinds of surface: [picture, metal, rough, glow, metres per picture]
const KIND = {
 m: [0, 0.62, 0.33, 0, 0.16],
 b: [0, 0.3, 0.46, 0, 0.16],
 n: [4, 0.35, 0.82, 0, 0.12],
 r: [5, 0, 0.72, 0, 0.07],
 w: [1, 0, 0.46, 0, 0.17],
 c: [2, 0, 0.95, 0, 0.04],
 k: [3, 0, 0.62, 0, 0.034],
 q: [3, 0.7, 0.4, 0, 0.026],
 o: [6, 0, 0.85, 0, 0.02],
 g: [5, 0.05, 0.5, 1, 0.07],
 x: [5, 0, 0.3, 2, 0.07],
 d: [7, 0, 0.75, 0, 1]
};
const CC = new V.Color(),
 EU = new V.Euler(),
 QU = new V.Quaternion(),
 MX = new V.Matrix4(),
 PV = new V.Vector3(),
 ONE = new V.Vector3(1, 1, 1),
 CREASE = cos((50 * PI) / 180);
const key = (x, y, z) => ((Math.round(x * 5e4) + 65536) * 131072 + Math.round(y * 5e4) + 65536) * 131072 + Math.round(z * 5e4) + 65536;
const ccw = p => {
 let a = 0;
 for (let i = 0; i < p.length; i++) {
  const q = p[(i + 1) % p.length];
  a += p[i][0] * q[1] - q[0] * p[i][1];
 }
 return a;
};
export class B {
 constructor(lod = 0, L = {}, grid = 0.004) {
  this.hi = !lod;
  this.L = {dmg: 0, mag: 0, rel: 0, ...L};
  this.P = {};
  this.tess = lod ? 0.13 : 0.036;
  this.grid = lod ? 0.006 : grid;
  this.keep = null;
  this.n = 0;
  this.body();
 }
 // following pieces belong to a moving part that turns about pivot [x,y,z] (gun space)
 part(name, piv, parent = null) {
  this.P[name] ??= {v: [], piv, parent};
  this.cur = this.P[name];
  return this;
 }
 body() {
  return this.part('body', [0, 0, 0]);
 }
 // t: nine numbers per triangle. e: worn edge per triangle. o: x y z rx ry rz place, open: do not turn inside out, uv: six numbers per triangle
 add(k, col, t, e, o = {}) {
  const S = KIND[k] || KIND.m,
   nt = t.length / 9;
  if (!nt) return this;
  if (!this.hi && k !== 'x' && !o.must) {
   let d = 0;
   for (let i = 3; i < t.length; i += 3) d = max(d, abs(t[i] - t[0]) + abs(t[i + 1] - t[1]) + abs(t[i + 2] - t[2]));
   if (d < 0.042) return this;
  }
  this.n++;
  if (o.open ? o.flip : 1) {
   let v = o.open ? -1 : 0;
   if (!o.open) {
    const X = t[0],
     Y = t[1],
     Z = t[2];
    for (let i = 0; i < t.length; i += 9) {
     const ax = t[i] - X,
      ay = t[i + 1] - Y,
      az = t[i + 2] - Z,
      bx = t[i + 3] - X,
      by = t[i + 4] - Y,
      bz = t[i + 5] - Z,
      cx = t[i + 6] - X,
      cy = t[i + 7] - Y,
      cz = t[i + 8] - Z;
     v += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
    }
   }
   if (v < 0)
    for (let i = 0; i < t.length; i += 9)
     for (let j = 0; j < 3; j++) {
      const a = t[i + 3 + j];
      t[i + 3 + j] = t[i + 6 + j];
      t[i + 6 + j] = a;
     }
  }
  const F = new Float64Array(nt * 4),
   W = new Map();
  for (let i = 0; i < nt; i++) {
   const a = i * 9,
    ux = t[a + 3] - t[a],
    uy = t[a + 4] - t[a + 1],
    uz = t[a + 5] - t[a + 2],
    vx = t[a + 6] - t[a],
    vy = t[a + 7] - t[a + 1],
    vz = t[a + 8] - t[a + 2],
    x = uy * vz - uz * vy,
    y = uz * vx - ux * vz,
    z = ux * vy - uy * vx,
    l = hypot(x, y, z);
   F[i * 4] = x;
   F[i * 4 + 1] = y;
   F[i * 4 + 2] = z;
   F[i * 4 + 3] = l;
   if (l > 1e-11)
    for (let c = 0; c < 3; c++) {
     const q = key(t[a + c * 3], t[a + c * 3 + 1], t[a + c * 3 + 2]);
     let w = W.get(q);
     if (!w) W.set(q, (w = []));
     w.push(i);
    }
  }
  MX.compose(PV.set(o.x || 0, o.y || 0, o.z || 0), QU.setFromEuler(EU.set(o.rx || 0, o.ry || 0, o.rz || 0)), ONE);
  const m = MX.elements,
   P = this.cur,
   pv = P.piv,
   out = P.v,
   T = (o.tess || this.tess) ** 2,
   sc = 1 / (S[4] * (o.uvs || 1));
  CC.set(col).convertLinearToSRGB();
  const cr = CC.r,
   cg = CC.g,
   cb = CC.b,
   ou = (this.n * 0.37) % 1,
   ov = (this.n * 0.61) % 1,
   kk = S[0] + S[3] * 16,
   me = (o.metal ?? S[1]) * 255,
   ro = (o.rough ?? S[2]) * 255;
  for (let i = 0; i < nt; i++) {
   const l = F[i * 4 + 3];
   if (l <= 1e-11) continue;
   const nx = F[i * 4] / l,
    ny = F[i * 4 + 1] / l,
    nz = F[i * 4 + 2] / l,
    ax = abs(nx),
    ay = abs(ny),
    az = abs(nz),
    tr = [];
   for (let c = 0; c < 3; c++) {
    const a = i * 9 + c * 3,
     x = t[a],
     y = t[a + 1],
     z = t[a + 2];
    let sx = 0,
     sy = 0,
     sz = 0;
    for (const j of W.get(key(x, y, z))) {
     const lj = F[j * 4 + 3];
     if ((F[j * 4] * nx + F[j * 4 + 1] * ny + F[j * 4 + 2] * nz) / lj > CREASE) {
      sx += F[j * 4];
      sy += F[j * 4 + 1];
      sz += F[j * 4 + 2];
     }
    }
    const q = hypot(sx, sy, sz) || 1;
    let u, v;
    if (o.uv) {
     u = o.uv[i * 6 + c * 2];
     v = o.uv[i * 6 + c * 2 + 1];
     if (k !== 'd') {
      u *= sc;
      v *= sc;
     }
    } else if (ax >= ay && ax >= az) {
     u = z * sc + ou;
     v = y * sc + ov;
    } else if (ay >= az) {
     u = z * sc + ou;
     v = x * sc + ov + 0.37;
    } else {
     u = x * sc + ou + 0.2;
     v = y * sc + ov;
    }
    sx /= q;
    sy /= q;
    sz /= q;
    tr.push([
     m[0] * x + m[4] * y + m[8] * z + m[12] - pv[0],
     m[1] * x + m[5] * y + m[9] * z + m[13] - pv[1],
     m[2] * x + m[6] * y + m[10] * z + m[14] - pv[2],
     m[0] * sx + m[4] * sy + m[8] * sz,
     m[1] * sx + m[5] * sy + m[9] * sz,
     m[2] * sx + m[6] * sy + m[10] * sz,
     u,
     v
    ]);
   }
   const ed = (e?.[i] || 0) * 255,
    put = (a, b, c) => out.push([a, b, c, cr, cg, cb, kk, me, ro, ed]),
    D = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2,
    mid = (a, b) => {
     const r = [];
     for (let j = 0; j < 8; j++) r[j] = (a[j] + b[j]) / 2;
     const q = hypot(r[3], r[4], r[5]) || 1;
     r[3] /= q;
     r[4] /= q;
     r[5] /= q;
     return r;
    },
    cut = (a, b, c, d) => {
     if (d > 6) return put(a, b, c);
     const ab = D(a, b) > T,
      bc = D(b, c) > T,
      ca = D(c, a) > T;
     if (!ab && !bc && !ca) return put(a, b, c);
     if (ab && bc && ca) {
      const p = mid(a, b),
       q = mid(b, c),
       r = mid(c, a);
      cut(a, p, r, d + 1);
      cut(p, b, q, d + 1);
      cut(r, q, c, d + 1);
      cut(p, q, r, d + 1);
      return;
     }
     if ((ab && bc) || (bc && ca) || (ca && ab)) {
      if (!(ab && bc)) {
       if (bc && ca) return cut(b, c, a, d);
       return cut(c, a, b, d);
      }
      const p = mid(a, b),
       q = mid(b, c);
      cut(p, b, q, d + 1);
      if (D(a, q) < D(p, c)) {
       cut(a, p, q, d + 1);
       cut(a, q, c, d + 1);
      } else {
       cut(a, p, c, d + 1);
       cut(p, q, c, d + 1);
      }
      return;
     }
     if (bc) return cut(b, c, a, d);
     if (ca) return cut(c, a, b, d);
     const p = mid(a, b);
     cut(a, p, c, d + 1);
     cut(p, b, c, d + 1);
    };
   cut(tr[0], tr[1], tr[2], 0);
  }
  return this;
 }
 // any three.js shape
 put(k, col, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, open) {
  open ??= g.parameters?.openEnded;
  if (g.index) g = g.toNonIndexed();
  return this.add(k, col, Array.from(g.attributes.position.array), null, {x, y, z, rx, ry, rz, open});
 }
 // rings of points joined into a skin
 skin(k, col, R, o = {}, E = null) {
  const t = [],
   e = [],
   n = R[0].length,
   q = (a, b, c, w) => {
    t.push(...a, ...b, ...c);
    e.push(w);
   },
   cl = o.shut ? 0 : 1;
  for (let i = 0; i < R.length - cl; i++) {
   const A = R[i],
    C = R[(i + 1) % R.length];
   for (let j = 0; j < n - (o.strip ? 1 : 0); j++) {
    const j2 = (j + 1) % n,
     w = E ? E(i, j) : 0;
    q(A[j], A[j2], C[j2], w);
    q(A[j], C[j2], C[j], w);
   }
  }
  if (cl && !o.open) for (const r of [R[0].slice().reverse(), R[R.length - 1]]) for (let j = 1; j < n - 1; j++) q(r[0], r[j], r[j + 1], 0);
  return this.add(k, col, t, e, o);
 }
 box(k, col, x, y, z, w, h, d, rx, ry, rz) {
  return this.rb(k, col, x, y, z, w, h, d, min(0.0012, w * 0.2, h * 0.2, d * 0.2), rx, ry, rz);
 }
 // box with cut edges
 rb(k, col, x, y, z, w, h, d, r = 0.004, rx = 0, ry = 0, rz = 0) {
  r = min(r, w * 0.45, h * 0.45, d * 0.45);
  if (this.soft && r > 0.013) return this.put(k, col, new RoundedBoxGeometry(w, h, d, 2, r), x, y, z, rx, ry, rz);
  const a = w / 2,
   b = h / 2,
   c = d / 2,
   t = [],
   e = [],
   q = (p, w) => {
    t.push(...p[0], ...p[1], ...p[2]);
    e.push(w);
    if (p[3]) {
     t.push(...p[0], ...p[2], ...p[3]);
     e.push(w);
    }
   },
   H = [a, b, c];
  if (!this.hi && (max(w, h, d) < 0.05 || [w, h, d].sort((a, b) => a - b)[1] < 0.03)) {
   const p = (s, u, v) => [s * a, u * b, v * c];
   for (let i = 0; i < 3; i++)
    for (const s of [-1, 1]) {
     const f = (u, v) => {
      const o = [0, 0, 0];
      o[i] = s;
      o[(i + 1) % 3] = u * s;
      o[(i + 2) % 3] = v;
      return p(...o);
     };
     q([f(-1, -1), f(1, -1), f(1, 1), f(-1, 1)], 0);
    }
   return this.add(k, col, t, e, {x, y, z, rx, ry, rz});
  }
  const pt = (ax, s) => s.map((v, i) => v * (i === ax ? H[i] : H[i] - r));
  for (let i = 0; i < 3; i++) {
   const j = (i + 1) % 3,
    l = (i + 2) % 3,
    S = (si, sj, sl) => {
     const o = [];
     o[i] = si;
     o[j] = sj;
     o[l] = sl;
     return o;
    };
   for (const s of [-1, 1]) {
    q(
     [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1]
     ].map(([u, v]) => pt(i, S(s, u * s, v))),
     0
    );
    for (const s2 of [-1, 1]) {
     const A = pt(i, S(s, s2, -1)),
      B_ = pt(i, S(s, s2, 1)),
      C = pt(j, S(s, s2, 1)),
      D = pt(j, S(s, s2, -1));
     q(s * s2 > 0 ? [A, D, C, B_] : [A, B_, C, D], 1);
    }
   }
  }
  for (const x of [-1, 1])
   for (const y of [-1, 1])
    for (const z of [-1, 1]) {
     const s = [x, y, z],
      p = [pt(0, s), pt(1, s), pt(2, s)];
     q(x * y * z > 0 ? p : [p[0], p[2], p[1]], 1);
    }
  return this.add(k, col, t, e, {x, y, z, rx, ry, rz, open: 1});
 }
 seg(r, n) {
  return this.hi
   ? this.soft
     ? n && n < 9
       ? n
       : r > 0.05
         ? 20
         : clamp(floor(r * 160) + 7, 8, 14)
     : n || clamp(floor(r * 560) + 8, 8, 20)
   : min(n || 12, clamp(floor(r * 140) + 5, 5, 9));
 }
 // turned on a lathe along the barrel: [f, radius] points. Short slopes count as worn edges
 lat(k, col, pr, x = 0, y = 0, o = {}) {
  const n = this.seg(max(...pr.map(p => p[1])), o.n),
   t = [],
   e = [],
   a0 = o.rot || 0,
   sq = o.sq || 1,
   pts = pr.map(([f, r]) =>
    Array.from({length: n}, (_, j) => {
     const a = a0 + (j * 2 * PI) / n;
     return [cos(a) * r, sin(a) * r * sq, -f];
    })
   ),
   uv = [],
   R = max(...pr.map(p => p[1]));
  const q = (A, b, C, w, u) => {
   t.push(...A, ...b, ...C);
   e.push(w);
   uv.push(...u);
  };
  for (let i = 0; i < pr.length - 1; i++) {
   const [f0, r0] = pr[i],
    [f1, r1] = pr[i + 1],
    w = o.edge ?? (abs(f1 - f0) > 1e-5 && abs(r1 - r0) > 1e-5 && hypot(f1 - f0, r1 - r0) < 0.0065 ? 1 : 0);
   for (let j = 0; j < n; j++) {
    const j2 = (j + 1) % n,
     v0 = (j / n) * 2 * PI * R,
     v1 = ((j + 1) / n) * 2 * PI * R,
     s0 = abs(f1 - f0) < 1e-5 ? r0 : f0,
     s1 = abs(f1 - f0) < 1e-5 ? r1 : f1;
    q(pts[i][j], pts[i + 1][j2], pts[i][j2], w, [s0, v0, s1, v1, s0, v1]);
    q(pts[i][j], pts[i + 1][j], pts[i + 1][j2], w, [s0, v0, s1, v0, s1, v1]);
   }
  }
  if (!o.open)
   for (const i of [0, pr.length - 1])
    if (pr[i][1] > 1e-4) {
     const p = pts[i];
     for (let j = 1; j < n - 1; j++)
      q(
       ...(i ? [p[0], p[j + 1], p[j]] : [p[0], p[j], p[j + 1]]),
       0,
       (i ? [0, j + 1, j] : [0, j, j + 1]).flatMap(h => [p[h][0], p[h][1]])
      );
    }
  return this.add(k, col, t, e, {...o, uv, x: x + (o.x || 0), y: y + (o.y || 0), z: o.z || 0});
 }
 tube(k, col, x, y, f0, f1, r, n, r1 = r, o = {}) {
  const c = o.ch ?? min(0.0022, r * 0.22, r1 * 0.22, abs(f1 - f0) * 0.3);
  return this.lat(
   k,
   col,
   !this.hi && r < 0.03
    ? [
       [f0, r],
       [f1, r1]
      ]
    : [
       [f0, r - c],
       [f0 + c, r],
       [f1 - c, r1],
       [f1, r1 - c]
      ],
   x,
   y,
   {...o, n}
  );
 }
 // open pipe: outside, mouth, dark inside
 barrel(k, col, x, y, f0, f1, r, rb, r1 = r, o = {}) {
  const c = min(0.002, (r1 - rb) * 0.35),
   d = o.deep || 0.05;
  this.lat(
   k,
   col,
   [
    [f0, r],
    [f1 - c, r1],
    [f1, r1 - c],
    [f1, rb + c * 0.7],
    [f1 - c * 0.7, rb]
   ],
   x,
   y,
   {...o, open: 1}
  );
  if (this.hi)
   this.lat(
    k,
    BLACK,
    [
     [f1 - c * 0.7, rb],
     [f1 - d, rb * 0.97],
     [f1 - d, 0]
    ],
    x,
    y,
    {...o, open: 1, rough: 0.6}
   );
  else
   this.lat(
    'r',
    BLACK,
    [
     [f1 - c, rb],
     [f1 - 0.012, 0]
    ],
    x,
    y,
    {...o, open: 1}
   );
  return this;
 }
 // upright: bottom radius, top radius, height, centred
 cy(k, col, x, y, z, r0, r1, h, n, rx = 0, ry = 0, rz = 0) {
  const c = min(0.003, r0 * 0.2, r1 * 0.2, h * 0.25),
   t = new V.Euler().setFromQuaternion(
    new V.Quaternion().setFromEuler(new V.Euler(rx, ry, rz)).multiply(new V.Quaternion().setFromEuler(new V.Euler(PI / 2, 0, 0)))
   );
  return this.lat(
   k,
   col,
   this.hi || r0 > 0.03
    ? [
       [-h / 2, max(1e-5, r0 - c)],
       [-h / 2 + c, r0],
       [h / 2 - c, r1],
       [h / 2, max(1e-5, r1 - c)]
      ]
    : [
       [-h / 2, r0],
       [h / 2, r1]
      ],
   x,
   y,
   {z, rx: t.x, ry: t.y, rz: t.z, n}
  );
 }
 pin(k, col, x, y, z, r, l, n) {
  return this.lat(
   k,
   col,
   [
    [-l / 2, r * 0.8],
    [-l / 2 + r * 0.2, r],
    [l / 2 - r * 0.2, r],
    [l / 2, r * 0.8]
   ],
   x,
   y,
   {z, ry: PI / 2, n: n || (this.hi ? max(10, floor(r * 500)) : 7)}
  );
 }
 ring(k, col, x, y, z, R, r, rx = 0, ry = 0, rz = 0, arc = PI * 2, n = 18) {
  const m = this.hi ? max(6, floor(((n * arc) / (PI * 2)) * (this.soft ? 1 : 1.4))) : max(4, floor(((n * arc) / (PI * 2)) * 0.6)),
   full = arc > PI * 1.99,
   pts = [];
  for (let i = 0; i < (full ? m : m + 1); i++) {
   const a = (i / m) * arc;
   pts.push([cos(a) * R, sin(a) * R, 0]);
  }
  return this.rod(k, col, pts, r, {x, y, z, rx, ry, rz, shut: full, raw: 1});
 }
 sph(k, col, x, y, z, r, sx = 1, sy = 1, sz = 1) {
  const m = this.hi ? 6 : 4;
  return this.put(k, col, new V.SphereGeometry(r, this.hi ? 12 : 7, m).scale(sx, sy, sz), x, y, z);
 }
 // a rod bent along points [x,y,z]. sec: own cross-section [[a,b]..], flat: keep level with the side of the gun
 rod(k, col, pts, r, o = {}) {
  let p = pts;
  if (!o.raw) {
   const m = o.m || (this.hi ? 5 : 2),
    c = new V.CatmullRomCurve3(
     pts.map(q => new V.Vector3(...q)),
     !!o.shut,
     'centripetal'
    ),
    N = (pts.length - (o.shut ? 0 : 1)) * m;
   p = [];
   for (let i = 0; i < (o.shut ? N : N + 1); i++) p.push(c.getPoint(i / N).toArray());
  }
  const n = o.n || (this.hi ? (r < 0.004 ? 6 : this.soft ? (r > 0.03 ? 10 : 6) : 9) : 4),
   S = o.sec || Array.from({length: n}, (_, j) => [cos((j * 2 * PI) / n + PI / 4) * r * (o.sx || 1), sin((j * 2 * PI) / n + PI / 4) * r * (o.sy || 1)]),
   T = new V.Vector3(),
   N = new V.Vector3(),
   K = new V.Vector3(),
   L = p.length,
   R = [],
   lens = [0];
  for (let i = 1; i <= L; i++) {
   const a = p[i - 1],
    b = p[i % L];
   lens.push(lens[i - 1] + hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
  }
  for (let i = 0; i < L; i++) {
   const a = p[o.shut ? (i + L - 1) % L : max(0, i - 1)],
    b = p[o.shut ? (i + 1) % L : min(L - 1, i + 1)];
   T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
   if (o.flat || !i) {
    N.set(1, 0, 0);
    if (!o.flat && abs(T.x) > 0.8) N.set(0, 1, 0);
   }
   K.crossVectors(T, N).normalize();
   N.crossVectors(K, T).normalize();
   const w = o.rf ? o.rf(i / (L - 1)) : 1;
   R.push(S.map(([u, v]) => [p[i][0] + (N.x * u + K.x * v) * w, p[i][1] + (N.y * u + K.y * v) * w, p[i][2] + (N.z * u + K.z * v) * w]));
  }
  const per = S.map((s, j) => {
    const q = S[(j + 1) % S.length];
    return hypot(q[0] - s[0], q[1] - s[1]);
   }),
   big = max(...per),
   ac = [0];
  per.forEach((l, j) => ac.push(ac[j] + l));
  const uv = [];
  if (o.shut || 1)
   for (let i = 0; i < L - (o.shut ? 0 : 1); i++)
    for (let j = 0; j < S.length; j++) {
     const a = lens[i],
      b = lens[i + 1],
      c = ac[j],
      d = ac[j + 1];
     uv.push(a, c, a, d, b, d, a, c, b, d, b, c);
    }
  while (!o.shut && uv.length < ((L - 1) * S.length * 2 + 2 * (S.length - 2)) * 6) uv.push(0, 0, 0.004, 0, 0.004, 0.004);
  return this.skin(k, col, R, {...o, uv}, (i, j) => (o.sec && per[j] < big * 0.45 ? 1 : 0));
 }
 // flat strap bent in the side view
 strip(k, col, pts, w, th, x = 0, o = {}) {
  const c = min(w, th) * 0.28,
   a = w / 2,
   b = th / 2;
  return this.rod(
   k,
   col,
   pts.map(p => [x, p[1], -p[0]]),
   0,
   {
    flat: 1,
    sec: this.hi
     ? [
        [a, -b + c],
        [a, b - c],
        [a - c, b],
        [-a + c, b],
        [-a, b - c],
        [-a, -b + c],
        [-a + c, -b],
        [a - c, -b]
       ]
     : [
        [a, -b],
        [a, b],
        [-a, b],
        [-a, -b]
       ],
    ...o
   }
  );
 }
 // coil spring along the barrel
 spring(k, col, x, y, f0, f1, R, r, turns, o = {}) {
  if (!this.hi) return this.tube(k, DARK, x, y, f0, f1, R * 0.8);
  const p = [],
   m = 9;
  for (let i = 0; i <= turns * m; i++) {
   const a = (i / m) * 2 * PI;
   p.push([cos(a) * R, sin(a) * R, -lerp(f0, f1, i / (turns * m))]);
  }
  return this.rod(k, col, p, r, {raw: 1, n: 5, x, y, ...o});
 }
 outline(pts) {
  const o = [],
   n = pts.length,
   s = this.hi ? 4 : 1;
  for (let i = 0; i < n; i++) {
   const p = pts[i],
    r = p[2];
   if (!r || (!this.hi && r < 0.007)) {
    o.push([p[0], p[1]]);
    continue;
   }
   const a = pts[(i + n - 1) % n],
    b = pts[(i + 1) % n],
    la = hypot(a[0] - p[0], a[1] - p[1]),
    lb = hypot(b[0] - p[0], b[1] - p[1]),
    k = min(r, la * 0.48, lb * 0.48),
    A = [p[0] + ((a[0] - p[0]) / la) * k, p[1] + ((a[1] - p[1]) / la) * k],
    C = [p[0] + ((b[0] - p[0]) / lb) * k, p[1] + ((b[1] - p[1]) / lb) * k];
   for (let j = 0; j <= s; j++) {
    const t = j / s,
     q = 1 - t;
    o.push([q * q * A[0] + 2 * q * t * p[0] + t * t * C[0], q * q * A[1] + 2 * q * t * p[1] + t * t * C[1]]);
   }
  }
  return o;
 }
 // cut from a plate by its side outline [f, u, corner radius], w thick, with rounded rims. o.holes, o.seg steps in the rim, o.wf(f,u) thickness factor
 pro(k, col, pts, w, bev = 0.003, o = {}, yy, zz) {
  if (typeof o === 'number') o = {x: o, y: yy || 0, z: zz || 0};
  let P = this.outline(pts);
  if (ccw(P) < 0) P.reverse();
  const H = (this.hi || o.keep ? o.holes || [] : []).map(h => {
    const q = this.outline(h);
    return ccw(q) > 0 ? q.reverse() : q;
   }),
   ins = (p, d) => {
    const n = p.length,
     q = p.map((c, i) => {
      const a = p[(i + n - 1) % n],
       b = p[(i + 1) % n];
      let ux = c[0] - a[0],
       uy = c[1] - a[1],
       vx = b[0] - c[0],
       vy = b[1] - c[1];
      const lu = hypot(ux, uy) || 1,
       lv = hypot(vx, vy) || 1;
      ux /= lu;
      uy /= lu;
      vx /= lv;
      vy /= lv;
      const mx = -uy - vy,
       my = ux + vx,
       q = max(0.45, (mx * mx + my * my) / 2);
      return [c[0] + (mx * d) / q, c[1] + (my * d) / q];
     });
    const bad = p.map((_, i) => {
      const j = (i + 1) % n;
      return (q[j][0] - q[i][0]) * (p[j][0] - p[i][0]) + (q[j][1] - q[i][1]) * (p[j][1] - p[i][1]) <= 0;
     }),
     st = bad.indexOf(false);
    if (st >= 0)
     for (let a = 1; a <= n; a++) {
      let i = (st + a) % n;
      if (!bad[i]) continue;
      let m = 1;
      while (bad[(i + m) % n] && m < n) m++;
      let x = 0,
       y = 0;
      for (let h = 0; h <= m; h++) {
       const c = q[(i + h) % n];
       x += c[0] / (m + 1);
       y += c[1] / (m + 1);
      }
      for (let h = 0; h <= m; h++) q[(i + h) % n] = [x, y];
      a += m - 1;
     }
    return q;
   },
   slim = a =>
    a.filter((c, i) => {
     const b = a[(i + a.length - 1) % a.length];
     return abs(c[0] - b[0]) + abs(c[1] - b[1]) > 1e-7;
    });
  const s = this.hi ? o.seg || 1 : 1,
   lv = [],
   bd = o.dep ?? bev;
  if (bev > 0)
   for (let i = 0; i <= s; i++) {
    const a = ((i / s) * PI) / 2;
    lv.push([-w / 2 + bd * (1 - cos(a)), bev * (1 - sin(a))]);
   }
  else lv.push([-w / 2, 0]);
  const all = [
    ...lv,
    ...lv
     .slice()
     .reverse()
     .map(([x, d]) => [-x, d])
   ],
   wf = o.wf || (() => 1),
   t = [],
   e = [],
   at = (c, x) => [x * wf(c[0], c[1]), c[1], -c[0]];
  const loops = [P, ...H].map(p => all.map(([x, d]) => (d ? ins(p, d) : p).map(c => at(c, x))));
  for (const R of loops)
   for (let i = 0; i < R.length - 1; i++) {
    const w2 = i !== lv.length - 1 && (o.edge ?? 1);
    for (let j = 0; j < R[0].length; j++) {
     const j2 = (j + 1) % R[0].length;
     t.push(...R[i][j], ...R[i][j2], ...R[i + 1][j2], ...R[i][j], ...R[i + 1][j2], ...R[i + 1][j]);
     e.push(w2, w2);
    }
   }
  const d0 = all[0][1],
   c0 = slim(d0 ? ins(P, d0) : P),
   h0 = H.map(h => slim(d0 ? ins(h, d0) : h)),
   v2 = a => a.map(p => new V.Vector2(p[0], p[1])),
   tri = V.ShapeUtils.triangulateShape(v2(c0), h0.map(v2)),
   fl = [...c0, ...h0.flat()];
  for (const [a, b, c] of tri) {
   const x = all[0][0];
   t.push(...at(fl[a], x), ...at(fl[c], x), ...at(fl[b], x), ...at(fl[a], -x), ...at(fl[b], -x), ...at(fl[c], -x));
   e.push(0, 0);
  }
  return this.add(k, col, t, e, o);
 }
 // cut from a cross-section [x,u] and pushed along the barrel from f0 to f1
 ext(k, col, pts, f0, f1, bev = 0.002, o = {}) {
  return this.pro(
   k,
   col,
   pts.map(p => [-p[0], p[1], p[2]]),
   f1 - f0,
   bev,
   {...o, holes: o.holes?.map(h => h.map(p => [-p[0], p[1], p[2]])), ry: PI / 2, z: -(f0 + f1) / 2}
  );
 }
 // slotted screw heads, both sides or one (s)
 screw(x, y, z, r = 0.006, s0 = 0) {
  for (const s of s0 ? [s0] : [-1, 1]) {
   if (!this.hi) {
    if (r > 0.0075) this.pin('m', BRIGHT, s * x, y, z, r, 0.005, 6);
    continue;
   }
   const a = ((y * 911 + z * 577 + s) * 3) % 3;
   this.lat(
    'm',
    BRIGHT,
    [
     [0, r],
     [0.0016, r],
     [0.0028, r * 0.72],
     [0.0028, 0]
    ],
    s * x,
    y,
    {z, ry: (-s * PI) / 2, n: 11}
   );
   this.box('r', BLACK, s * (x + 0.0027), y, z, 0.0008, r * 0.26, r * 1.35, a);
  }
  return this;
 }
 bolt(x, y, z, r = 0.007, s0 = 0, h = 0.006) {
  for (const s of s0 ? [s0] : [-1, 1]) {
   this.lat(
    'm',
    STEEL,
    [
     [0, r],
     [h * 0.7, r],
     [h, r * 0.8]
    ],
    s * x,
    y,
    {z, ry: (-s * PI) / 2, n: 6}
   );
   if (this.hi)
    this.lat(
     'm',
     DARK,
     [
      [-0.001, r * 1.35],
      [0.0012, r * 1.35],
      [0.0018, r * 1.25]
     ],
     s * x,
     y,
     {z, ry: (-s * PI) / 2, n: 12}
    );
  }
  return this;
 }
 // tape or cloth wound around a handle: rx, ry half sizes, y0 y1 heights at both ends
 wrap(col, x, y, f0, f1, r, n = 5, sq = 1, k = 'c', o = {}) {
  const y1 = o.y1 ?? y;
  if (!this.hi)
   return this.lat(
    k,
    col,
    [
     [f0, r * 1.02],
     [f1, r * 1.02]
    ],
    x,
    (y + y1) / 2,
    {n: 8, sq}
   );
  const S = 14,
   t = [],
   uv = [],
   pit = (f1 - f0) / n,
   W = pit * 1.35,
   pr = [
    [0, 1],
    [0.06, 1.075],
    [0.55, 1.06],
    [1, 1.0]
   ],
   pt = (i, c) => {
    const a = (i / S) * 2 * PI,
     g = i / (S * n),
     f = f0 - W * 0.2 + g * (f1 - f0) + c[0] * W * 0.86,
     w = c[1] + 0.012 * sin(i * 2.3 + c[0] * 4);
    return [x + cos(a) * r * w, lerp(y, y1, clamp((f - f0) / (f1 - f0), 0, 1)) + sin(a) * r * sq * w, -f];
   };
  for (let i = 0; i < S * n; i++)
   for (let j = 0; j < 3; j++) {
    const A = pt(i, pr[j]),
     C = pt(i + 1, pr[j]),
     D = pt(i + 1, pr[j + 1]),
     E = pt(i, pr[j + 1]),
     l = (2 * PI * r) / S,
     u = i * l,
     v = pr[j][0] * W,
     v2 = pr[j + 1][0] * W;
    t.push(...A, ...E, ...D, ...A, ...D, ...C);
    uv.push(u, v, u, v2, u + l, v2, u, v, u + l, v2, u + l, v);
   }
  this.add(k, col, t, null, {...o, open: 1, uv});
  const a = pt(S * n, pr[2]);
  if (o.tail !== 0) this.rb(k, col, a[0] + r * 0.12, a[1] - 0.004, a[2], 0.0035, 0.006 + W * 0.5, W * 0.8, 0.0012, 0.3, 0, 0.25);
  return this;
 }
 // a painted or scratched mark from the sheet. s: side it faces (1 right, -1 left, 0 up)
 mark(i, col, x, y, z, w, h, s = -1, rot = 0) {
  if (!this.hi) return this;
  const cx = (i % 4) / 4,
   cy = (i >> 2) / 4,
   e = 0.004,
   u0 = cx + e,
   u1 = cx + 0.25 - e,
   v0 = cy + e,
   v1 = cy + 0.25 - e,
   a = w / 2,
   b = h / 2,
   p = [
    [-a, -b, 0],
    [a, -b, 0],
    [a, b, 0],
    [-a, b, 0]
   ],
   uv = [u0, v1, u1, v1, u1, v0, u0, v1, u1, v0, u0, v0];
  return this.add('d', col, [...p[0], ...p[1], ...p[2], ...p[0], ...p[2], ...p[3]], null, {
   open: 1,
   uv,
   x,
   y,
   z,
   rx: s ? rot : -PI / 2,
   ry: (s * PI) / 2,
   rz: s ? 0 : rot,
   tess: 0.3
  });
 }
 // ---- light in corners, then pack ----
 geo() {
  const box = [9, 9, 9, -9, -9, -9],
   pos = n => {
    const p = this.P[n];
    let [x, y, z] = p.piv;
    if (p.parent) {
     const q = pos(p.parent);
     x += q[0];
     y += q[1];
     z += q[2];
    }
    return [x, y, z];
   },
   names = Object.keys(this.P),
   off = {};
  for (const n of names) off[n] = this.P[n].piv;
  for (const n of names) {
   const o = off[n];
   for (const t of this.P[n].v)
    for (let c = 0; c < 3; c++)
     for (let j = 0; j < 3; j++) {
      const v = t[c][j] + o[j];
      if (v < box[j]) box[j] = v;
      if (v > box[j + 3]) box[j + 3] = v;
     }
  }
  const g = max(this.grid, max(box[3] - box[0], box[4] - box[1], box[5] - box[2]) / 260),
   nx = floor((box[3] - box[0]) / g) + 3,
   ny = floor((box[4] - box[1]) / g) + 3,
   nz = floor((box[5] - box[2]) / g) + 3,
   vox = new Uint8Array(nx * ny * nz),
   ix = (x, y, z) => {
    const i = floor((x - box[0]) / g) + 1,
     j = floor((y - box[1]) / g) + 1,
     k = floor((z - box[2]) / g) + 1;
    return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? -1 : (k * ny + j) * nx + i;
   };
  for (const n of names) {
   const o = off[n];
   for (const t of this.P[n].v) {
    if (t[6] === 7) continue;
    const [a, b, c] = t,
     s =
      Math.ceil(
       max(hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2])) / (g * 0.8)
      ) + 1;
    for (let i = 0; i <= s; i++)
     for (let j = 0; j <= s - i; j++) {
      const u = i / s,
       v = j / s,
       w = 1 - u - v,
       q = ix(a[0] * w + b[0] * u + c[0] * v + o[0], a[1] * w + b[1] * u + c[1] * v + o[1], a[2] * w + b[2] * u + c[2] * v + o[2]);
      if (q >= 0) vox[q] = 1;
     }
   }
  }
  const DR = Array.from({length: 26}, (_, i) => {
    const y = 1 - (i + 0.5) / 13,
     r = Math.sqrt(1 - y * y),
     a = i * 2.39996;
    return [cos(a) * r, y, sin(a) * r];
   }),
   ST = [1, 2.1, 3.4, 5, 7.2, 10],
   memo = new Map(),
   ao = (v, o) => {
    const x = v[0] + o[0],
     y = v[1] + o[1],
     z = v[2] + o[2],
     k = key(x, y, z) * 8 + (v[3] > 0.3 ? 1 : v[3] < -0.3 ? 2 : 0) + (v[4] > 0.3 ? 3 : v[4] < -0.3 ? 6 : 0);
    let r = memo.get(k);
    if (r !== undefined) return r;
    let s = 0,
     w = 0,
     near = 0;
    const X = x + v[3] * g * 1.7,
     Y = y + v[4] * g * 1.7,
     Z = z + v[5] * g * 1.7;
    for (const d of DR) {
     const c = d[0] * v[3] + d[1] * v[4] + d[2] * v[5];
     if (c < 0.2) continue;
     w += c;
     for (const l of ST) {
      const q = ix(X + d[0] * l * g, Y + d[1] * l * g, Z + d[2] * l * g);
      if (q < 0) break;
      if (vox[q]) {
       if (l < 2) near += c;
       s += c * (1 - l / 13);
       break;
      }
     }
    }
    r = clamp(1.08 - (s / w) * 1.12, 0.06, 1);
    if (!this.hi) r = 0.35 + 0.65 * r;
    if (near > w * 0.6) r = -r;
    memo.set(k, r);
    return r;
   };
  // in the cheap version small parts melt into the body
  const home = n => {
    if (n === 'body' || this.hi || !this.keep || this.keep.includes(n)) return n;
    return this.P[n].parent && this.keep.includes(this.P[n].parent) ? this.P[n].parent : 'body';
   },
   G = {};
  for (const n of names) (G[home(n)] ??= []).push(n);
  const out = {};
  for (const n in G) {
   const nt = G[n].reduce((s, q) => s + this.P[q].v.length, 0);
   if (!nt) continue;
   const p = new Float32Array(nt * 9),
    no = new Int16Array(nt * 12),
    u = new Float32Array(nt * 6),
    c = new Uint8Array(nt * 12),
    s = new Uint8Array(nt * 12);
   let i = 0;
   for (const q of G[n]) {
    const o = off[q],
     h = off[n];
    for (const t of this.P[q].v) {
     const A = [ao(t[0], o), ao(t[1], o), ao(t[2], o)];
     let gs = 0,
      gn = 0;
     for (const a of A)
      if (a > 0) {
       gs += a;
       gn++;
      }
     for (let k = 0; k < 3; k++, i++) {
      const al = A[k] > 0 ? A[k] : gn ? (gs / gn) * 0.75 : -A[k];
      const v = t[k];
      p[i * 3] = v[0] + o[0] - h[0];
      p[i * 3 + 1] = v[1] + o[1] - h[1];
      p[i * 3 + 2] = v[2] + o[2] - h[2];
      no[i * 4] = v[3] * 32767;
      no[i * 4 + 1] = v[4] * 32767;
      no[i * 4 + 2] = v[5] * 32767;
      u[i * 2] = v[6];
      u[i * 2 + 1] = v[7];
      c[i * 4] = t[3] * 255;
      c[i * 4 + 1] = t[4] * 255;
      c[i * 4 + 2] = t[5] * 255;
      c[i * 4 + 3] = al * 255;
      s[i * 4] = t[6];
      s[i * 4 + 1] = t[7];
      s[i * 4 + 2] = t[8];
      s[i * 4 + 3] = t[9];
     }
    }
   }
   const e = new V.BufferGeometry();
   e.setAttribute('position', new V.BufferAttribute(p, 3));
   const nb = new V.InterleavedBuffer(no, 4);
   e.setAttribute('normal', new V.InterleavedBufferAttribute(nb, 3, 0, true));
   e.setAttribute('aU', new V.BufferAttribute(u, 2));
   e.setAttribute('aC', new V.BufferAttribute(c, 4, true));
   e.setAttribute('aS', new V.BufferAttribute(s, 4));
   e.computeBoundingSphere();
   const par = this.P[n].parent,
    h = off[n],
    q = par && G[par] ? off[par] : [0, 0, 0];
   out[n] = {geo: e, at: [h[0] - q[0], h[1] - q[1], h[2] - q[2]], parent: par && G[par] ? par : null};
  }
  return out;
 }
}

// ---- pieces many weapons share ----
const q3 = (f, u, x = 0) => [x, u, -f],
 circ = (x, y, r, n = 12, a0 = 0) => Array.from({length: n}, (_, i) => [x + cos(a0 + (i * 2 * PI) / n) * r, y + sin(a0 + (i * 2 * PI) / n) * r]);
const trig = (b, f, u, col = BRIGHT, s = 1) => {
 b.part('trigger', [0, u, -f]).pro(
  'm',
  col,
  [
   [-0.005, 0.01],
   [0.006, 0.01],
   [0.007, -0.002, 0.004],
   [0.003, -0.013, 0.006],
   [0.009, -0.026, 0.002],
   [0.004, -0.028, 0.002],
   [-0.004, -0.014, 0.006],
   [-0.004, -0.002, 0.004]
  ].map(p => [f + p[0] * s, u + p[1] * s, p[2]]),
  0.009,
  0.002
 );
 if (b.hi) b.pin('m', DARK, 0, u + 0.004, -f, 0.003, 0.016);
 return b.body();
};
const guard = (b, p, w = 0.011, col = DARK) => b.strip('m', col, p, w, 0.0042);
// two spade handles for guns on a post
const spades = b => {
 for (const x of [-0.055, 0.055]) {
  b.lat(
   'w',
   WOOD2,
   [
    [-0.06, 0.013],
    [-0.056, 0.018],
    [-0.03, 0.0215],
    [0.0, 0.02],
    [0.03, 0.0215],
    [0.056, 0.018],
    [0.06, 0.013]
   ],
   x,
   -0.04,
   {rx: PI / 2, z: 0.018, n: b.hi ? 16 : 7}
  );
  for (const y of [0.026, -0.104])
   b.lat(
    'm',
    BRASS,
    [
     [-0.007, 0.018],
     [-0.005, 0.0245],
     [0.005, 0.0245],
     [0.007, 0.018]
    ],
    x,
    y,
    {rx: PI / 2, z: 0.018, n: b.hi ? 16 : 7}
   );
  b.wrap(BLACK, x, 0, -0.022, 0.018, 0.0225, 3, 1, 'r', {rx: PI / 2, y: -0.04, z: 0.018, tail: 0});
  b.rod(
   'm',
   DARK,
   [
    [x, -0.108, 0.018],
    [x * 1.02, -0.118, -0.002],
    [x * 0.8, -0.1, -0.026],
    [x * 0.6, -0.03, -0.03],
    [x * 0.6, 0.02, -0.024]
   ],
   0.0055
  );
 }
};
const post = (b, f, u, h = 0.018, hood = 0) => {
 b.pro(
  'm',
  DARK,
  [
   [f - 0.012, u],
   [f + 0.012, u],
   [f + 0.005, u + h * 0.55, 0.003],
   [f + 0.003, u + h],
   [f - 0.003, u + h],
   [f - 0.006, u + h * 0.5, 0.003]
  ],
  0.0075,
  0.0012,
  {must: 1}
 );
 if (b.hi) b.box('g', YEL, 0, u + h - 0.003, -f + 0.0044, 0.0042, 0.0042, 0.002);
 if (hood) b.ring('m', DARK, 0, u + h * 0.72, -f, 0.0135, 0.0024, 0, 0, 0);
};
const notch = (b, f, u, s = 1) => {
 b.rb('m', DARK, 0, u + 0.003, -f, 0.028 * s, 0.007, 0.02, 0.0015);
 for (const x of [-1, 1]) {
  b.rb('m', DARK, x * 0.0088 * s, u + 0.0105, -f, 0.0085 * s, 0.013, 0.009, 0.0014);
  if (b.hi) b.sph('g', YEL, x * 0.0088 * s, u + 0.0115, -f + 0.0048, 0.002);
 }
};
const loop = (b, f, u, x = 0, r = 0.012, rx = 0, ry = PI / 2) => {
 b.ring('m', DARK, x, u, -f, r, 0.0022, rx, ry, 0);
 if (b.hi) b.pin('m', STEEL, x, u + r, -f, 0.0042, 0.012);
};
const cord = (b, col, p, r = 0.0028) => b.rod('o', col, p, r, {n: b.hi ? 6 : 3});
const wire = (b, col, x, y, f0, f1, R, n, sq = 1) => {
 if (!b.hi)
  return b.lat(
   'o',
   col,
   [
    [f0, R * 1.03],
    [f1, R * 1.03]
   ],
   x,
   y,
   {n: 8, sq}
  );
 const p = [];
 for (let i = 0; i <= n * 11; i++) {
  const a = (i / 11) * 2 * PI;
  p.push([cos(a) * R, sin(a) * R * sq, -lerp(f0, f1, i / (n * 11))]);
 }
 p.push([R * 0.8, R * sq * 0.8, -f1 - 0.002], [R * 0.72, R * sq * 1.02, -f1 - 0.004]);
 b.rod('m', col, p, 0.0013, {raw: 1, n: 4, x, y});
};
const shellAt = (b, x, u, f0, l = 0.05, r = 0.0105, col = RED, o = {}) => {
 b.lat(
  'g',
  col,
  [
   [f0 + 0.012, r],
   [f0 + l - 0.002, r],
   [f0 + l, r * 0.7]
  ],
  x,
  u,
  o
 );
 b.lat(
  'm',
  BRASS,
  [
   [f0, r * 1.02],
   [f0, r * 1.16],
   [f0 + 0.0025, r * 1.16],
   [f0 + 0.0035, r * 1.04],
   [f0 + 0.014, r * 1.04]
  ],
  x,
  u,
  o
 );
 if (b.hi)
  b.lat(
   'm',
   COPPER,
   [
    [f0 - 0.0004, r * 0.34],
    [f0 - 0.0004, 0]
   ],
   x,
   u,
   {...o, open: 1, flip: 1}
  );
};
const cart = (b, x, u, f0, l = 0.055, r = 0.0065, col = COPPER, o = {}) => {
 if (!b.hi) return b.tube('m', BRASS, x, u, f0, f0 + l, r, 6, r * 0.4);
 b.lat(
  'm',
  BRASS,
  [
   [f0, r * 0.9],
   [f0 + 0.0015, r * 1.06],
   [f0 + 0.003, r * 0.86],
   [f0 + 0.005, r],
   [f0 + l * 0.6, r * 0.95],
   [f0 + l * 0.7, r * 0.7],
   [f0 + l * 0.74, r * 0.7]
  ],
  x,
  u,
  {n: 10, ...o}
 );
 b.lat(
  'm',
  col,
  [
   [f0 + l * 0.74, r * 0.62],
   [f0 + l * 0.86, r * 0.5],
   [f0 + l, r * 0.08]
  ],
  x,
  u,
  {n: 10, ...o}
 );
};
// stronger mouth, seen upgrades of power. gives back the new muzzle
const muz = (b, f, u, r, lv, rb) => {
 if (!lv) return f;
 const R = r * 1.42,
  l = 0.034 + lv * 0.014;
 b.tube('m', BRASS, 0, u, f - 0.012, f + 0.002, r * 1.55, b.hi ? 6 : 6);
 b.barrel('b', lv > 2 ? '#5a4a78' : DARK, 0, u, f, f + l, R, rb * 1.15);
 for (let i = 0; i <= lv; i++) {
  const z = f + 0.012 + i * 0.013;
  for (const s of [-1, 1]) {
   b.rb('r', BLACK, s * R * 0.93, u + R * 0.18, -z, R * 0.3, R * 0.75, 0.0062, 0.001);
   if (b.hi) b.rb('r', BLACK, s * R * 0.42, u + R * 0.88, -z, R * 0.62, R * 0.26, 0.0062, 0.001, 0, 0, -s * 0.45);
  }
 }
 if (lv > 1) {
  b.tube('m', STEEL, 0, u, f + l - 0.012, f + l - 0.003, R * 1.14);
  if (b.hi) b.bolt(R * 1.12, u, -(f + l - 0.0075), 0.005, 0, 0.004);
 }
 if (lv > 2) wire(b, COPPER, 0, u, f - 0.05, f - 0.014, r * 1.1, 7);
 return f + l;
};
// a strap of spare rounds, seen upgrades of quick loading
const spare = (b, x, u, f0, n, fn, d = 0.024) => {
 b.rb('r', '#4a2f1c', x * 0.94, u, -(f0 + (n * d) / 2), 0.005, 0.034, n * d + 0.012, 0.002);
 for (let i = 0; i < n; i++) fn(f0 + d * (i + 0.5));
 b.rb('r', '#5c3b22', x * 1.02 + Math.sign(x) * 0.012, u - 0.002, -(f0 + (n * d) / 2), 0.0035, 0.011, n * d + 0.008, 0.0012);
};

// ---- the weapons ----  each gives [muzzle, eject, left hand]
const GUNS = {
 // Stray: a slab of a pistol. The top of the slide was cut open so it would stop jamming, the owner counts days on it
 pistol(b) {
  const {dmg, mag, rel} = b.L;
  b.pro(
   'm',
   DARK,
   [
    [-0.056, 0.004, 0.004],
    [0.01, -0.002, 0.004],
    [0.06, 0.003, 0.01],
    [0.128, 0.003, 0.004],
    [0.14, 0.013, 0.004],
    [0.14, 0.027],
    [-0.056, 0.027]
   ],
   0.034,
   0.003,
   {holes: [circ(0.112, 0.013, 0.0055, 8)]}
  );
  b.pro(
   'm',
   DARK,
   [
    [-0.052, -0.112, 0.004],
    [-0.004, -0.108, 0.004],
    [0.013, -0.03, 0.012],
    [0.008, 0.008],
    [-0.046, 0.008],
    [-0.04, -0.022, 0.012]
   ],
   0.025,
   0.003
  );
  b.pro(
   'm',
   DARK,
   [
    [-0.04, 0.0],
    [-0.04, 0.024],
    [-0.066, 0.027, 0.005],
    [-0.08, 0.019, 0.004],
    [-0.062, 0.012, 0.012],
    [-0.05, -0.004, 0.006]
   ],
   0.022,
   0.004
  );
  if (b.hi) for (let i = 0; i < 6; i++) b.rb('m', DARK, 0, -0.036 - i * 0.011, -0.0125 + i * 0.0021, 0.018, 0.0045, 0.005, 0.0012);
  for (const s of [-1, 1]) {
   b.pro(
    'w',
    WOOD,
    [
     [-0.054, -0.107, 0.006],
     [-0.007, -0.103, 0.006],
     [0.009, -0.032, 0.014],
     [0.003, 0.0, 0.01],
     [-0.034, -0.002, 0.01],
     [-0.037, -0.024, 0.014]
    ],
    0.011,
    0.005,
    {x: s * 0.0165, seg: 2}
   );
   b.pro(
    'k',
    WOOD2,
    [
     [-0.047, -0.097, 0.006],
     [-0.012, -0.094, 0.006],
     [0.0, -0.04, 0.012],
     [-0.03, -0.03, 0.012]
    ],
    0.004,
    0.0012,
    {x: s * 0.0215}
   );
   b.pin('m', BRASS, s * 0.0228, -0.068, 0.025, 0.0085, 0.004);
   b.screw(0.0216, -0.012, 0.017, 0.0048, s);
   b.screw(0.0216, -0.099, 0.031, 0.0045, s);
  }
  b.mark(5, DARK, -0.0252, -0.068, 0.025, 0.013, 0.013);
  guard(b, [
   [0.068, 0.004],
   [0.066, -0.016],
   [0.052, -0.032],
   [0.03, -0.034],
   [0.012, -0.026]
  ]);
  // barrel and the spring in front of the slide
  b.barrel('m', STEEL, 0, 0.053, 0.03, 0.2, 0.0138, 0.008);
  b.rb('m', BRIGHT, 0, 0.056, -0.046, 0.024, 0.024, 0.03, 0.004);
  b.spring('m', BRIGHT, 0, 0.053, 0.166, 0.196, 0.0165, 0.0017, 5);
  b.tube('m', DARK, 0, 0.032, 0.13, 0.172, 0.0078);
  b.barrel('m', BRIGHT, 0, 0.032, 0.166, 0.178, 0.0062, 0.0035, 0.0062, {deep: 0.01});
  // controls
  b.pro(
   'm',
   STEEL,
   [
    [-0.006, 0.018, 0.003],
    [0.05, 0.017, 0.003],
    [0.052, 0.025, 0.002],
    [0.012, 0.026],
    [0.004, 0.034, 0.003],
    [-0.012, 0.033, 0.003]
   ],
   0.005,
   0.0014,
   {x: -0.0195}
  );
  b.rb('q', DARK, -0.0235, 0.028, 0.005, 0.005, 0.009, 0.015, 0.0014);
  b.pro(
   'm',
   STEEL,
   [
    [-0.05, 0.014, 0.003],
    [-0.03, 0.012, 0.003],
    [-0.024, 0.02, 0.003],
    [-0.046, 0.026, 0.003]
   ],
   0.005,
   0.0014,
   {x: -0.0195}
  );
  b.pin('m', BRIGHT, -0.018, -0.004, -0.004, 0.0055, 0.009);
  b.box('g', RED, -0.0222, 0.0205, 0.028, 0.0012, 0.004, 0.004);
  for (const [f, u] of [
   [0.026, 0.012],
   [0.088, 0.013],
   [-0.03, 0.019]
  ])
   b.pin('m', BRIGHT, 0, u, -f, 0.0032, 0.0365);
  loop(b, -0.04, -0.13, 0, 0.009, 0, 0);
  if (b.hi)
   cord(b, RED, [
    [0, -0.138, 0.042],
    [0.006, -0.16, 0.05],
    [0.0, -0.185, 0.046],
    [-0.004, -0.2, 0.05]
   ]);
  if (b.hi) b.sph('o', RED, -0.004, -0.2, 0.05, 0.0055);
  trig(b, 0.03, 0.0);
  b.part('hammer', [0, 0.036, 0.05])
   .pro(
    'm',
    STEEL,
    [
     [-0.044, 0.03, 0.004],
     [-0.056, 0.03, 0.004],
     [-0.066, 0.054, 0.006],
     [-0.082, 0.066, 0.004],
     [-0.076, 0.074, 0.004],
     [-0.058, 0.066, 0.006],
     [-0.046, 0.052, 0.006]
    ],
    0.011,
    0.0025,
    {holes: [circ(-0.063, 0.0585, 0.0036, 8)]}
   )
   .pin('m', BRIGHT, 0, 0.036, 0.05, 0.0042, 0.03);
  b.part('slide', [0, 0.05, 0]);
  const top = [
   [-0.0235, 0.028],
   [0.0235, 0.028],
   [0.0235, 0.06, 0.005],
   [0.0155, 0.079, 0.005],
   [-0.0155, 0.079, 0.005],
   [-0.0235, 0.06, 0.005]
  ];
  b.ext('b', BLUE, top, -0.06, 0.033, 0.0028);
  b.ext('b', BLUE, top, 0.1, 0.168, 0.0032, {holes: [circ(0, 0.053, 0.0152, 14)]});
  b.ext(
   'b',
   BLUE,
   [
    [-0.0235, 0.028],
    [-0.0155, 0.028],
    [-0.0155, 0.071],
    [-0.0185, 0.071],
    [-0.0235, 0.06, 0.004]
   ],
   0.03,
   0.103,
   0.0012
  );
  b.ext(
   'b',
   BLUE,
   [
    [0.0155, 0.028],
    [0.0235, 0.028],
    [0.0235, 0.044, 0.002],
    [0.0155, 0.044]
   ],
   0.03,
   0.103,
   0.0012
  );
  for (const s of [-1, 1]) {
   for (let i = 0; i < 7; i++) b.rb('m', DARK, s * 0.0232, 0.046, 0.052 - i * 0.0088, 0.003, 0.032, 0.0042, 0.001, 0.22);
   for (let i = 0; i < 4; i++) b.rb('m', DARK, s * 0.0232, 0.046, -0.126 - i * 0.0088, 0.003, 0.03, 0.0042, 0.001, 0.22);
  }
  b.rb('q', DARK, 0, 0.0795, 0.012, 0.013, 0.002, 0.07, 0.0006);
  b.rb('m', STEEL, 0.0232, 0.056, -0.014, 0.003, 0.007, 0.036, 0.001);
  b.pin('m', BRIGHT, 0.0238, 0.056, -0.0, 0.002, 0.004);
  b.lat(
   'm',
   STEEL,
   [
    [-0.0612, 0.0],
    [-0.0612, 0.0045],
    [-0.058, 0.0055]
   ],
   0,
   0.055,
   {n: 10}
  );
  notch(b, -0.046, 0.078);
  post(b, 0.156, 0.078, 0.015);
  b.mark(6, WHITE, -0.0238, 0.0505, -0.066, 0.056, 0.05)
   .mark(0, '#a9b3bd', -0.0238, 0.05, -0.112, 0.024, 0.024)
   .mark(3, YEL, 0.0238, 0.036, -0.066, 0.02, 0.018, 1);
  const g = -0.026 * mag;
  b.part('mag', [0, -0.03, 0.02]).pro(
   'm',
   STEEL,
   [
    [-0.047, -0.114],
    [-0.009, -0.111],
    [0.0055, -0.02, 0.01],
    [0.002, 0.014],
    [-0.034, 0.014],
    [-0.031, -0.03, 0.01]
   ],
   0.0185,
   0.002,
   {holes: []}
  );
  for (const s of [-1, 1]) b.rb('m', STEEL, s * 0.0072, 0.0165, 0.016, 0.0032, 0.006, 0.034, 0.001);
  cart(b, 0, 0.0215, -0.036, 0.036, 0.0058);
  cart(b, 0.002, 0.0125, -0.036, 0.034, 0.0058);
  if (b.hi) for (let i = 0; i < 5; i++) b.pin('m', BRASS, 0, -0.09 + i * 0.018, 0.027 - i * 0.0044, 0.0028, 0.0192);
  if (mag) {
   b.pro(
    'm',
    DARK,
    [
     [-0.056, -0.112 + g],
     [-0.012, -0.108 + g],
     [-0.006, -0.112],
     [-0.048, -0.116]
    ],
    0.026,
    0.003
   );
   b.wrap(TAPE, 0, 0.0, 0.11, 0.114 - g, 0.0205, 1 + mag, 1.15, 'c', {rx: -PI / 2 - 0.27, tail: 0});
  }
  b.rb('r', BLACK, 0, -0.12 + g, 0.03 - g * 0.2, 0.034, 0.013, 0.058, 0.005, -0.06);
  b.rb('m', BRASS, 0, -0.1285 + g, 0.03 - g * 0.2, 0.012, 0.003, 0.02, 0.001);
  if (rel) {
   cord(
    b,
    YEL,
    [
     [-0.008, -0.124 + g, 0.05],
     [-0.012, -0.15 + g, 0.056],
     [0, -0.162 + g, 0.058],
     [0.012, -0.15 + g, 0.056],
     [0.008, -0.124 + g, 0.05]
    ],
    0.0034
   );
   if (rel > 1) b.rb('g', RED, 0, -0.12 + g, 0.03 - g * 0.2, 0.0352, 0.005, 0.0592, 0.001, -0.06);
  }
  b.body();
  if (rel) {
   b.pro(
    'm',
    BRASS,
    [
     [-0.064, -0.123, 0.004],
     [0.004, -0.117, 0.004],
     [0.0, -0.1],
     [-0.053, -0.105]
    ],
    0.043,
    0.006,
    {holes: []}
   );
   if (rel > 2) b.rb('q', BRIGHT, -0.03, 0.028, 0.005, 0.012, 0.011, 0.018, 0.002);
  }
  const m = muz(b, 0.196, 0.053, 0.0138, dmg, 0.008);
  return [[0, 0.053, -m - 0.008], [0.028, 0.062, -0.06], null];
 },

 // Widow: a long heavy six-shot. A bell-hanger's grip, brass inlay, a name scratched under the barrel
 revolver(b) {
  const {dmg, mag, rel} = b.L,
   U = 0.079,
   C = 0.052;
  b.pro(
   'm',
   STEEL,
   [
    [-0.054, -0.004, 0.006],
    [0.064, -0.004, 0.004],
    [0.074, 0.02, 0.01],
    [0.074, 0.103, 0.006],
    [-0.026, 0.107, 0.008],
    [-0.05, 0.078, 0.012],
    [-0.062, 0.05, 0.01]
   ],
   0.03,
   0.005,
   {
    keep: 1,
    seg: 2,
    holes: [
     [
      [-0.0165, 0.006, 0.004],
      [0.0545, 0.006, 0.004],
      [0.0545, 0.097, 0.004],
      [-0.0165, 0.097, 0.004]
     ]
    ]
   }
  );
  b.pro(
   'w',
   WOOD,
   [
    [-0.084, -0.118, 0.01],
    [-0.05, -0.134, 0.016],
    [-0.014, -0.118, 0.018],
    [0.0, -0.07, 0.025],
    [0.013, -0.03, 0.012],
    [0.008, 0.01, 0.006],
    [-0.042, 0.012, 0.008],
    [-0.05, -0.02, 0.02],
    [-0.056, -0.07, 0.03]
   ],
   0.043,
   0.016,
   {dep: 0.017, seg: 3, wf: (f, u) => 0.86 + 0.2 * smooth(-0.03, -0.12, u)}
  );
  b.pro(
   'm',
   DARK,
   [
    [-0.05, 0.012],
    [-0.043, 0.012],
    [-0.052, -0.03, 0.02],
    [-0.058, -0.076, 0.03],
    [-0.085, -0.118],
    [-0.091, -0.112],
    [-0.063, -0.07, 0.03],
    [-0.056, -0.02, 0.02]
   ],
   0.014,
   0.002
  );
  for (const s of [-1, 1]) {
   b.pro(
    'k',
    WOOD2,
    [
     [-0.058, -0.098, 0.008],
     [-0.022, -0.1, 0.01],
     [-0.008, -0.05, 0.012],
     [-0.04, -0.036, 0.012]
    ],
    0.004,
    0.0014,
    {x: s * 0.0198}
   );
   b.pin('m', BRASS, s * 0.0212, -0.012, 0.018, 0.0095, 0.004);
  }
  b.mark(14, RED, -0.0234, -0.012, 0.018, 0.012, 0.012);
  b.pro(
   'm',
   BRASS,
   [
    [-0.088, -0.118, 0.004],
    [-0.05, -0.137, 0.012],
    [-0.014, -0.124, 0.004],
    [-0.016, -0.116],
    [-0.05, -0.127],
    [-0.084, -0.11]
   ],
   0.036,
   0.003
  );
  loop(b, -0.054, -0.145, 0, 0.011, 0, 0);
  guard(
   b,
   [
    [0.056, -0.003],
    [0.056, -0.022],
    [0.044, -0.037],
    [0.026, -0.039],
    [0.008, -0.028]
   ],
   0.012,
   BRASS
  );
  trig(b, 0.03, 0.0, STEEL, 1.1);
  // eight-sided barrel, rib with windows, rod housing
  const oct = circ(0, U, 0.0205, 8, PI / 8);
  b.ext('m', BLUE, oct, 0.072, 0.286, 0.0026, {keep: 1, holes: [circ(0, U, 0.0098, 12)]});
  b.lat(
   'r',
   BLACK,
   [
    [0.27, 0.0102],
    [0.27, 0]
   ],
   0,
   U,
   {open: 1}
  );
  b.pro(
   'm',
   BLUE,
   [
    [0.066, 0.09],
    [0.284, 0.09],
    [0.284, 0.108, 0.003],
    [0.07, 0.108, 0.003]
   ],
   0.012,
   0.0018,
   {
    holes: [0, 1, 2, 3].map(i => [
     [0.092 + i * 0.045, 0.0975, 0.003],
     [0.122 + i * 0.045, 0.0975, 0.003],
     [0.122 + i * 0.045, 0.1035, 0.003],
     [0.092 + i * 0.045, 0.1035, 0.003]
    ])
   }
  );
  b.pro(
   'm',
   BLUE,
   [
    [0.072, 0.036, 0.006],
    [0.19, 0.036, 0.012],
    [0.206, 0.05, 0.01],
    [0.2, 0.064],
    [0.072, 0.064]
   ],
   0.021,
   0.004,
   {seg: 2}
  );
  b.tube('m', BRIGHT, 0, 0.047, 0.185, 0.224, 0.0055);
  b.lat(
   'q',
   BRASS,
   [
    [0.216, 0.007],
    [0.218, 0.0085],
    [0.232, 0.0085],
    [0.234, 0.007]
   ],
   0,
   0.047
  );
  if (b.hi) for (let i = 0; i < 9; i++) b.rb('m', DARK, 0, 0.1085, -0.09 - i * 0.021, 0.009, 0.0016, 0.006, 0.0005);
  post(b, 0.268, 0.107, 0.021);
  notch(b, -0.022, 0.105, 0.9);
  b.mark(10, '#d9dee3', -0.0193, U, -0.17, 0.062, 0.026).mark(6, WHITE, 0.0193, U, -0.17, 0.06, 0.026, 1);
  b.screw(0.0155, 0.02, 0.036, 0.0055);
  b.screw(0.0155, 0.012, -0.062, 0.005);
  b.screw(0.0155, 0.088, 0.02, 0.004);
  b.mark(7, BRIGHT, -0.0153, 0.04, 0.03, 0.03, 0.03);
  b.pro(
   'm',
   STEEL,
   [
    [-0.04, 0.05, 0.004],
    [-0.022, 0.046, 0.004],
    [-0.02, 0.062, 0.003],
    [-0.036, 0.068, 0.003]
   ],
   0.007,
   0.002,
   {x: -0.0175}
  );
  b.rb('q', DARK, -0.0212, 0.058, 0.029, 0.004, 0.014, 0.012, 0.001);
  if (dmg) {
   for (let i = 0; i < 1 + dmg * 2; i++) b.tube('m', i % 2 ? COPPER : BRASS, 0, U, 0.12 + i * 0.024, 0.128 + i * 0.024, 0.0245, 8, 0.0245, {rot: PI / 8});
  }
  if (dmg > 1)
   b.pro(
    'm',
    DARK,
    [
     [0.21, 0.03, 0.006],
     [0.284, 0.03, 0.006],
     [0.284, 0.064],
     [0.21, 0.064]
    ],
    0.026,
    0.005
   );
  b.part('hammer', [0, 0.045, 0.036]).pro(
   'm',
   DARK,
   [
    [-0.03, 0.03, 0.004],
    [-0.048, 0.036, 0.004],
    [-0.056, 0.07, 0.01],
    [-0.086, 0.096, 0.006],
    [-0.08, 0.108, 0.004],
    [-0.058, 0.102, 0.008],
    [-0.034, 0.1, 0.004],
    [-0.03, 0.088],
    [-0.04, 0.07, 0.006]
   ],
   0.012,
   0.003
  );
  if (b.hi) for (let i = 0; i < 4; i++) b.rb('m', BRIGHT, 0, 0.1035 - i * 0.0028, 0.066 + i * 0.0045, 0.0125, 0.002, 0.0022, 0.0006, 0.5);
  b.part('cylinder', [-0.01, 0.01, 0]);
  const fl = Array.from({length: b.hi ? 48 : 18}, (_, i) => {
   const a = (i / (b.hi ? 48 : 18)) * 2 * PI,
    r = 0.0425 - 0.0085 * Math.pow(max(0, cos(6 * a)), 2.2);
   return [cos(a) * r, C + sin(a) * r];
  });
  if (b.hi)
   b.ext('m', BLUE, fl, 0.01, 0.05, 0.0016, {
    holes: [0, 1, 2, 3, 4, 5].map(i => circ(cos((i * PI) / 3 + PI / 6) * 0.027, C + sin((i * PI) / 3 + PI / 6) * 0.027, 0.0088, 10))
   });
  b.tube('m', BLUE, 0, C, -0.012, b.hi ? 0.012 : 0.05, 0.0425, b.hi ? 30 : 10);
  b.tube('m', BRIGHT, 0, C, 0.045, 0.056, 0.011);
  b.lat(
   'm',
   STEEL,
   [
    [-0.0165, 0.009],
    [-0.012, 0.011]
   ],
   0,
   C,
   {n: 6}
  );
  if (mag) for (let i = 0; i < mag; i++) b.tube('m', BRASS, 0, C, -0.006 + i * 0.007, -0.002 + i * 0.007, 0.0437, b.hi ? 30 : 10);
  for (let i = 0; i < 6; i++) {
   const a = (i * PI) / 3 + PI / 6,
    x = cos(a) * 0.027,
    y = C + sin(a) * 0.027;
   b.lat(
    'r',
    BLACK,
    [
     [-0.0124, 0.0088],
     [-0.0124, 0]
    ],
    x,
    y,
    {open: 1, flip: 1, n: 8}
   );
   if (b.hi)
    b.lat(
     'r',
     BLACK,
     [
      [0.022, 0.0088],
      [0.022, 0]
     ],
     x,
     y,
     {open: 1, n: 8}
    );
  }
  b.part('rounds', [0, C, 0], 'cylinder');
  for (let i = 0; i < 6; i++) {
   const a = (i * PI) / 3 + PI / 6,
    x = cos(a) * 0.027,
    y = C + sin(a) * 0.027;
   b.lat(
    'm',
    BRASS,
    [
     [-0.0155, 0.0],
     [-0.0155, 0.0094],
     [-0.0138, 0.0098],
     [-0.0125, 0.009],
     [0.02, 0.0084]
    ],
    x,
    y,
    {n: 10}
   );
   if (b.hi) {
    b.lat(
     'm',
     COPPER,
     [
      [-0.0157, 0.0034],
      [-0.0157, 0]
     ],
     x,
     y,
     {open: 1, flip: 1, n: 8}
    );
    b.sph('m', rel > 1 ? BRIGHT : COPPER, x, y, -0.036, 0.0082, 1, 1, 1.4);
   }
  }
  if (rel)
   b.lat(
    'm',
    rel > 2 ? BRASS : DARK,
    [
     [-0.028, 0.006],
     [-0.024, 0.02],
     [-0.0165, 0.03],
     [-0.0165, 0.0]
    ],
    0,
    C,
    {n: 12}
   );
  b.body();
  return [[0, U, -0.296], [0.04, 0.06, 0], null];
 },

 // The Quarrel: two short barrels cut with a hacksaw, ears like a dog, wire where the wood split
 sawn(b) {
  const {dmg, mag, rel} = b.L;
  b.pro(
   'w',
   WOOD,
   [
    [-0.118, -0.104, 0.016],
    [-0.094, -0.134, 0.02],
    [-0.052, -0.126, 0.02],
    [-0.02, -0.084, 0.03],
    [0.008, -0.03, 0.02],
    [0.044, -0.004, 0.006],
    [0.044, 0.02],
    [-0.03, 0.03, 0.006],
    [-0.054, 0.012, 0.02],
    [-0.07, -0.03, 0.03]
   ],
   0.046,
   0.018,
   {dep: 0.017, seg: 3, wf: (f, u) => 0.9 + 0.12 * smooth(-0.04, -0.11, u)}
  );
  b.wrap(CLOTH, 0, 0, -0.002, 0.044, 0.0258, 4, 1.36, 'c', {rx: -2.2, y: -0.03, z: 0.02});
  b.pro(
   'm',
   BRASS,
   [
    [-0.124, -0.106, 0.012],
    [-0.096, -0.14, 0.012],
    [-0.062, -0.136, 0.004],
    [-0.066, -0.124],
    [-0.092, -0.126],
    [-0.112, -0.1]
   ],
   0.04,
   0.005
  );
  loop(b, -0.1, -0.147, 0, 0.011, 0, 0);
  b.screw(0.0245, -0.1, 0.072, 0.006);
  b.mark(0, '#e0b483', -0.0262, -0.086, 0.054, 0.034, 0.03, -1, -0.5);
  // the box: fences, side plates, lever
  b.pro(
   'm',
   STEEL,
   [
    [-0.046, 0.024, 0.006],
    [-0.03, 0.004, 0.01],
    [0.04, -0.004, 0.004],
    [0.088, -0.004, 0.008],
    [0.094, 0.014, 0.004],
    [0.04, 0.016, 0.004],
    [0.036, 0.062, 0.004],
    [-0.01, 0.066, 0.014],
    [-0.034, 0.05, 0.014]
   ],
   0.068,
   0.007,
   {seg: 2}
  );
  for (const s of [-1, 1]) {
   b.sph('m', STEEL, s * 0.021, 0.049, -0.02, 0.0225, 1, 1, 1.05);
   b.pro(
    'm',
    DARK,
    [
     [-0.04, 0.028, 0.01],
     [-0.012, 0.01, 0.012],
     [0.05, 0.004, 0.008],
     [0.054, 0.022, 0.006],
     [0.022, 0.044, 0.014],
     [-0.02, 0.044, 0.012]
    ],
    0.006,
    0.002,
    {x: s * 0.0345}
   );
   b.screw(0.0372, 0.03, 0.018, 0.0055, s);
   b.screw(0.0372, 0.014, -0.04, 0.005, s);
   b.pin('m', BRIGHT, s * 0.036, 0.027, -0.012, 0.0045, 0.004);
  }
  b.mark(5, BRASS, -0.0379, 0.0275, -0.004, 0.026, 0.026).mark(7, BRIGHT, -0.0379, 0.016, -0.034, 0.022, 0.02);
  b.pro(
   'm',
   BRASS,
   [
    [-0.052, 0.058, 0.003],
    [-0.012, 0.068],
    [0.018, 0.068, 0.004],
    [0.018, 0.074, 0.004],
    [-0.012, 0.0745],
    [-0.054, 0.066, 0.003]
   ],
   0.013,
   0.0022
  );
  b.sph('q', BRASS, 0, 0.063, 0.054, 0.0075);
  guard(
   b,
   [
    [0.07, -0.002],
    [0.07, -0.022],
    [0.054, -0.038],
    [0.026, -0.04],
    [0.0, -0.036],
    [-0.016, -0.05]
   ],
   0.013
  );
  trig(b, 0.044, -0.002, BRIGHT, 0.95);
  trig(b, 0.024, -0.001, BRASS, 0.95);
  b.part('hammer', [0, 0.036, 0.012]);
  for (const s of [-1, 1])
   b.pro(
    'm',
    DARK,
    [
     [-0.004, 0.028, 0.005],
     [-0.02, 0.03, 0.005],
     [-0.026, 0.05, 0.01],
     [-0.05, 0.082, 0.008],
     [-0.044, 0.092, 0.004],
     [-0.026, 0.08, 0.01],
     [-0.006, 0.078, 0.006],
     [0.004, 0.07, 0.003],
     [-0.006, 0.05, 0.006]
    ],
    0.012,
    0.003,
    {x: s * 0.025}
   ).pin('m', BRIGHT, s * 0.032, 0.036, 0.012, 0.0055, 0.006);
  b.part('barrels', [0, 0.006, -0.078]);
  for (const x of [-0.0232, 0.0232]) {
   b.barrel('b', BLUE, x, 0.045, 0.038, 0.334, 0.0245, 0.0165, 0.0222, {n: b.hi ? 22 : 9, deep: 0.09});
   b.lat(
    'r',
    BLACK,
    [
     [0.0376, 0.0165],
     [0.0376, 0]
    ],
    x,
    0.045,
    {open: 1, flip: 1}
   );
   b.lat(
    'm',
    BRIGHT,
    [
     [0.0378, 0.0243],
     [0.0378, 0.0165]
    ],
    x,
    0.045,
    {open: 1, flip: 1, edge: 1}
   );
   b.lat(
    'm',
    BRIGHT,
    [
     [0.3342, 0.0212],
     [0.3342, 0.017]
    ],
    x,
    0.045,
    {open: 1, edge: 1}
   );
  }
  b.ext(
   'm',
   BLUE,
   [
    [-0.02, 0.02],
    [0.02, 0.02],
    [0.013, 0.03],
    [-0.013, 0.03]
   ],
   0.04,
   0.32,
   0.001
  );
  b.ext(
   'm',
   DARK,
   [
    [-0.006, 0.058],
    [0.006, 0.058],
    [0.005, 0.071, 0.001],
    [-0.005, 0.071, 0.001]
   ],
   0.04,
   0.334,
   0.001
  );
  if (b.hi) for (let i = 0; i < 22; i++) b.rb('m', STEEL, 0, 0.0712, -0.05 - i * 0.0125, 0.0085, 0.0014, 0.005, 0.0004);
  b.sph('m', BRASS, 0, 0.075, -0.322, 0.0062);
  b.box('g', YEL, 0, 0.0762, -0.3165, 0.004, 0.004, 0.003);
  b.pro(
   'm',
   DARK,
   [
    [0.04, -0.002, 0.006],
    [0.088, -0.002, 0.008],
    [0.088, 0.022],
    [0.04, 0.022]
   ],
   0.022,
   0.003
  );
  b.pro(
   'w',
   WOOD2,
   [
    [0.098, 0.004, 0.008],
    [0.124, -0.003, 0.02],
    [0.2, 0.003, 0.02],
    [0.226, 0.018, 0.008],
    [0.224, 0.032],
    [0.098, 0.032]
   ],
   0.077,
   0.016,
   {dep: 0.024, seg: 3}
  );
  for (const s of [-1, 1])
   b.pro(
    'k',
    WOOD2,
    [
     [0.118, 0.008, 0.004],
     [0.196, 0.012, 0.006],
     [0.2, 0.024, 0.004],
     [0.116, 0.024, 0.004]
    ],
    0.004,
    0.0012,
    {x: s * 0.0385}
   );
  wire(b, COPPER, 0, 0.032, 0.15, 0.166, 0.0425, 5, 0.78);
  b.tube('n', RUST, -0.0232, 0.045, 0.262, 0.276, 0.0252);
  b.tube('n', RUST, 0.0232, 0.045, 0.262, 0.276, 0.0252);
  b.bolt(0.049, 0.045, -0.269, 0.0052);
  b.mark(8, WHITE, -0.0445, 0.045, -0.24, 0.05, 0.02);
  if (dmg)
   for (const x of [-0.0232, 0.0232]) {
    for (let i = 0; i < dmg; i++) b.tube('m', i % 2 ? COPPER : BRASS, x, 0.045, 0.292 + i * 0.0125, 0.301 + i * 0.0125, 0.0262);
    if (dmg > 1) b.barrel('m', DARK, x, 0.045, 0.33, 0.35, 0.0258, 0.0172);
   }
  b.part('shells', [0, 0.045, -0.04], 'barrels');
  for (const x of [-0.0232, 0.0232]) shellAt(b, x, 0.045, 0.033, 0.05, 0.0158);
  b.body();
  if (mag) spare(b, -0.043, -0.001, 0.01, 1 + mag, f => shellAt(b, -0.052, 0, 0, 0.048, 0.0098, RED, {rx: PI / 2, z: -f, y: -0.026}));
  if (rel) {
   b.rb('m', BRASS, 0.012, 0.076, 0.03, 0.03, 0.006, 0.014, 0.002);
   if (rel > 1)
    cord(b, YEL, [
     [-0.02, 0.07, 0.04],
     [-0.03, 0.085, 0.055],
     [-0.01, 0.09, 0.07],
     [0, 0.07, 0.058]
    ]);
  }
  return [
   [0, 0.045, dmg > 1 ? -0.36 : -0.345],
   [0.04, 0.06, -0.05],
   [0, 0.012, -0.14]
  ];
 },

 // Porch Light: pump gun with a cage over the barrel, splinted stock, shells held on the left cheek
 shotgun(b) {
  const {dmg, mag, rel} = b.L;
  b.pro(
   'w',
   WOOD,
   [
    [-0.054, -0.112, 0.012],
    [-0.008, -0.108, 0.012],
    [0.012, -0.03, 0.014],
    [0.008, 0.012],
    [-0.044, 0.012],
    [-0.042, -0.02, 0.014]
   ],
   0.039,
   0.013,
   {seg: 2}
  );
  for (const s of [-1, 1])
   b.pro(
    'k',
    WOOD2,
    [
     [-0.046, -0.1, 0.006],
     [-0.012, -0.096, 0.006],
     [0.002, -0.034, 0.01],
     [-0.032, -0.028, 0.01]
    ],
    0.004,
    0.0012,
    {x: s * 0.0195}
   );
  b.rb('m', DARK, 0, -0.113, 0.031, 0.034, 0.006, 0.046, 0.002, -0.08);
  b.pro(
   'w',
   WOOD,
   [
    [-0.04, 0.05, 0.004],
    [-0.04, -0.002, 0.006],
    [-0.1, -0.01, 0.04],
    [-0.2, -0.05, 0.05],
    [-0.3, -0.082, 0.012],
    [-0.312, -0.07, 0.006],
    [-0.312, 0.03, 0.01],
    [-0.26, 0.046, 0.03],
    [-0.12, 0.044, 0.03]
   ],
   0.046,
   0.017,
   {dep: 0.017, seg: 3, wf: f => lerp(0.8, 1.06, smooth(-0.08, -0.26, f))}
  );
  b.pro(
   'r',
   BLACK,
   [
    [-0.31, -0.084, 0.01],
    [-0.334, -0.08, 0.01],
    [-0.338, 0.024, 0.012],
    [-0.31, 0.034, 0.006]
   ],
   0.05,
   0.006,
   {seg: 2}
  );
  b.pro(
   'm',
   BRASS,
   [
    [-0.304, -0.084],
    [-0.31, -0.085],
    [-0.31, 0.034],
    [-0.304, 0.034]
   ],
   0.0505,
   0.001
  );
  if (b.hi) for (let i = 0; i < 5; i++) b.rb('r', DARK, 0, -0.066 + i * 0.02, 0.337, 0.036, 0.006, 0.004, 0.0016);
  for (const s of [-1, 1])
   b.pro(
    'w',
    CLOTH,
    [
     [-0.09, 0.022, 0.004],
     [-0.09, 0.008, 0.004],
     [-0.2, -0.012, 0.004],
     [-0.2, 0.006, 0.004]
    ],
    0.006,
    0.002,
    {x: s * 0.0205}
   );
  wire(b, BRIGHT, 0, 0.017, -0.115, -0.103, 0.0262, 4, 0.98);
  wire(b, BRIGHT, 0, 0.0, -0.192, -0.18, 0.03, 4, 1.35);
  b.wrap(TAPE, 0, -0.004, -0.235, -0.205, 0.0265, 2, 1.75);
  b.mark(4, '#f0d9a8', -0.0245, -0.02, 0.262, 0.05, 0.036);
  // the box with its loading gate
  b.pro(
   'm',
   STEEL,
   [
    [-0.052, 0.012, 0.006],
    [-0.02, -0.002, 0.008],
    [0.11, -0.002, 0.004],
    [0.118, 0.01],
    [0.118, 0.084, 0.004],
    [-0.01, 0.086, 0.012],
    [-0.046, 0.068, 0.02]
   ],
   0.054,
   0.007,
   {seg: 2, holes: []}
  );
  b.rb('r', BLACK, 0.0265, 0.056, -0.045, 0.003, 0.028, 0.07, 0.002);
  b.rb('r', BLACK, 0, -0.0022, -0.06, 0.028, 0.003, 0.075, 0.001);
  b.box('m', DARK, 0.0278, 0.072, -0.045, 0.003, 0.0045, 0.076);
  b.pin('m', BRASS, 0.026, 0.022, -0.026, 0.0065, 0.008);
  b.pin('m', DARK, 0, 0.02, 0.02, 0.0055, 0.066);
  for (const [f, u] of [
   [-0.034, 0.022],
   [0.1, 0.012],
   [0.1, 0.074],
   [-0.012, 0.076]
  ])
   b.screw(0.0268, u, -f, 0.0052);
  b.part('bolt', [0, 0.06, -0.045]).tube('m', BRIGHT, 0, 0.058, 0.014, 0.082, 0.0185);
  b.rb('m', BRIGHT, 0.03, 0.056, -0.026, 0.016, 0.008, 0.01, 0.002);
  if (b.hi) for (let i = 0; i < 4; i++) b.tube('m', STEEL, 0, 0.058, 0.05 + i * 0.007, 0.053 + i * 0.007, 0.0192);
  b.body();
  guard(
   b,
   [
    [0.072, -0.002],
    [0.071, -0.022],
    [0.055, -0.037],
    [0.028, -0.039],
    [0.008, -0.028]
   ],
   0.012
  );
  trig(b, 0.034, 0.0);
  b.barrel('b', BLUE, 0, 0.064, 0.115, 0.57, 0.0198, 0.0135, 0.0186, {n: b.hi ? 20 : 8});
  b.barrel('m', DARK, 0, 0.022, 0.115, 0.49, 0.0185, 0.004, 0.0185, {deep: 0.004});
  b.lat(
   'q',
   BRASS,
   [
    [0.486, 0.019],
    [0.488, 0.0215],
    [0.504, 0.0215],
    [0.507, 0.016],
    [0.507, 0]
   ],
   0,
   0.022
  );
  b.pro(
   'm',
   DARK,
   [
    [0.462, 0.006, 0.004],
    [0.482, 0.006, 0.004],
    [0.482, 0.082, 0.006],
    [0.462, 0.082, 0.006]
   ],
   0.018,
   0.003
  );
  // the cage: hoops and bars
  for (let i = 0; i < 7; i += b.hi ? 1 : 3)
   b.rod(
    'm',
    DARK,
    Array.from({length: b.hi ? 9 : 5}, (_, j) => {
     const a = -0.35 + (j / (b.hi ? 8 : 4)) * (PI + 0.7);
     return [cos(a) * 0.0292, 0.064 + sin(a) * 0.0292, -(0.2 + i * 0.036)];
    }),
    0,
    {
     raw: 1,
     sec: [
      [-0.0016, -0.005],
      [0.0016, -0.005],
      [0.0016, 0.005],
      [-0.0016, 0.005]
     ]
    }
   );
  for (const a of [-0.3, 0.35, 1.05, PI - 1.05, PI - 0.35, PI + 0.3])
   b.rb('m', DARK, cos(a) * 0.0295, 0.064 + sin(a) * 0.0295, -0.308, 0.0085, 0.003, 0.232, 0.001, 0, 0, a - PI / 2);
  b.screw(0.0312, 0.056, -0.2, 0.0045);
  b.screw(0.0312, 0.056, -0.416, 0.0045);
  post(b, 0.548, 0.082, 0.02, 1);
  b.ring('m', DARK, 0, 0.094, 0.018, 0.0125, 0.0032, 0, 0, 0);
  b.rb('m', DARK, 0, 0.084, 0.018, 0.02, 0.008, 0.016, 0.002);
  if (b.hi) b.box('g', YEL, 0, 0.106, 0.0155, 0.003, 0.003, 0.002);
  loop(b, 0.475, -0.006);
  loop(b, -0.27, -0.09);
  b.mark(0, WHITE, -0.0276, 0.02, -0.075, 0.03, 0.03).mark(1, YEL, 0.0276, 0.026, -0.075, 0.032, 0.03, 1);
  b.part('pump', [0, 0.02, -0.28]).pro(
   'w',
   WOOD2,
   [
    [0.216, -0.006, 0.008],
    [0.24, -0.014, 0.014],
    [0.33, -0.014, 0.014],
    [0.356, -0.004, 0.008],
    [0.354, 0.034, 0.006],
    [0.218, 0.034, 0.006]
   ],
   0.064,
   0.018,
   {dep: 0.02, seg: 3}
  );
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) b.rb('w', WOOD, s * 0.0315, 0.009, -0.236 - i * 0.0135, 0.0045, 0.03, 0.0062, 0.0018);
  for (const s of [-1, 1]) b.rb('m', DARK, s * 0.021, 0.026, -0.165, 0.004, 0.008, 0.12, 0.001);
  b.tube('m', BRASS, 0, 0.022, 0.208, 0.217, 0.0215);
  b.tube('m', BRASS, 0, 0.022, 0.355, 0.363, 0.0215);
  b.body();
  spare(b, -0.0285, 0.046, -0.028, 4 + (mag > 1 ? 1 : 0), f => shellAt(b, 0, 0, 0, 0.052, 0.0104, RED, {rx: PI / 2, x: -0.038, y: 0.02, z: -f}));
  if (mag) {
   b.tube('m', BRASS, 0, 0.022, 0.49, 0.5, 0.0232);
   b.tube('m', DARK, 0, 0.022, 0.498, 0.52 + mag * 0.018, 0.0195);
   b.lat(
    'q',
    BRASS,
    [
     [0.518 + mag * 0.018, 0.0195],
     [0.522 + mag * 0.018, 0.0225],
     [0.534 + mag * 0.018, 0.0225],
     [0.538 + mag * 0.018, 0.015],
     [0.538 + mag * 0.018, 0]
    ],
    0,
    0.022
   );
  }
  if (rel) {
   for (const s of [-1, 1])
    b.pro(
     'm',
     BRASS,
     [
      [0.03, -0.014, 0.004],
      [0.1, -0.014, 0.004],
      [0.094, 0.002],
      [0.036, 0.002]
     ],
     0.004,
     0.0014,
     {x: s * (0.017 + rel * 0.001)}
    );
   if (rel > 1) b.wrap(RED, 0, 0.011, 0.262, 0.308, 0.0338, 3, 0.72, 'c', {tail: 0});
   if (rel > 2) b.rb('g', YEL, 0.0385, 0.056, -0.026, 0.006, 0.013, 0.014, 0.002);
  }
  b.part('shell', [0, 0.0, -0.055]);
  shellAt(b, 0, 0, 0.03, 0.052, 0.0125);
  b.body();
  const m = muz(b, 0.57, 0.064, 0.0186, dmg, 0.0135);
  return [
   [0, 0.064, -m - 0.02],
   [0.035, 0.06, -0.03],
   [0, 0.01, -0.28]
  ];
 },

 // Sewing Machine: a pipe, a round tin of bullets and a bent-wire stock, all made in one garage
 smg(b) {
  const {dmg, mag, rel} = b.L,
   U = 0.047;
  b.pro(
   'r',
   BLACK,
   [
    [-0.056, -0.114, 0.01],
    [-0.008, -0.112, 0.01],
    [0.012, -0.034, 0.014],
    [0.007, 0.012],
    [-0.046, 0.012],
    [-0.042, -0.022, 0.014]
   ],
   0.036,
   0.009,
   {seg: 2}
  );
  for (const s of [-1, 1])
   b.pro(
    'k',
    '#2a2a2e',
    [
     [-0.047, -0.1, 0.006],
     [-0.013, -0.098, 0.006],
     [0.001, -0.036, 0.01],
     [-0.034, -0.03, 0.01]
    ],
    0.004,
    0.0012,
    {x: s * 0.018}
   );
  b.wrap(TAPE, 0, 0, 0.052, 0.092, 0.0225, 3, 1.25, 'c', {rx: -PI / 2 - 0.27});
  b.mark(9, YEL, -0.0202, -0.04, 0.015, 0.02, 0.02);
  // the pipe, open along the top so the bolt can be seen
  const arc = [],
   a0 = PI * 0.5 + 0.5,
   a1 = PI * 2.5 - 0.12,
   n = b.hi ? 26 : 9;
  for (let i = 0; i <= n; i++) {
   const a = lerp(a0, a1, i / n);
   arc.push([cos(a) * 0.0335, U + sin(a) * 0.0335]);
  }
  for (let i = n; i >= 0; i--) {
   const a = lerp(a0, a1, i / n);
   arc.push([cos(a) * 0.0265, U + sin(a) * 0.0265]);
  }
  b.ext('m', STEEL, arc, -0.05, 0.155, 0.0012, {edge: 1});
  b.tube('m', DARK, 0, U, -0.078, -0.048, 0.0375);
  b.lat(
   'q',
   DARK,
   [
    [-0.09, 0.022],
    [-0.088, 0.03],
    [-0.078, 0.031]
   ],
   0,
   U
  );
  b.tube('m', DARK, 0, U, 0.15, 0.178, 0.0375);
  for (let i = 0; i < 4; i++) b.bolt(0.0365, U - 0.012 + (i % 2) * 0.024, i < 2 ? 0.063 : -0.164, 0.0042);
  b.part('bolt', [0, U, -0.03]).tube('m', BRIGHT, 0, U, -0.0, 0.075, 0.0255);
  b.tube('m', STEEL, 0, U, 0.02, 0.026, 0.0262);
  b.pro(
   'm',
   BRIGHT,
   [
    [0.012, U + 0.02],
    [0.026, U + 0.02],
    [0.024, U + 0.05, 0.003],
    [0.014, U + 0.05, 0.003]
   ],
   0.0085,
   0.0015,
   {x: -0.006}
  ).lat(
   'q',
   BRASS,
   [
    [-0.011, 0.007],
    [-0.009, 0.0085],
    [0.009, 0.0085],
    [0.011, 0.007]
   ],
   -0.006,
   0,
   {rx: PI / 2, y: U + 0.056, z: -0.019}
  );
  b.body();
  b.spring('m', BRIGHT, 0, U, -0.046, 0.002, 0.0195, 0.0022, 6);
  b.pro(
   'm',
   DARK,
   [
    [-0.062, 0.006, 0.006],
    [0.15, 0.006, 0.004],
    [0.15, 0.022],
    [-0.062, 0.022]
   ],
   0.036,
   0.004
  );
  b.rb('r', BLACK, 0.033, 0.052, -0.06, 0.004, 0.02, 0.06, 0.002);
  b.rb('m', DARK, 0.0358, 0.066, -0.06, 0.004, 0.004, 0.07, 0.001);
  guard(b, [
   [0.062, 0.008],
   [0.062, -0.02],
   [0.048, -0.034],
   [0.026, -0.036],
   [0.008, -0.028]
  ]);
  trig(b, 0.032, 0.002);
  b.pin('m', RED, -0.02, 0.014, 0.02, 0.005, 0.008);
  b.rb('m', BRIGHT, -0.02, 0.014, -0.012, 0.005, 0.006, 0.026, 0.0015);
  // barrel in its cooling sleeve
  b.barrel('b', BLUE, 0, U, 0.175, 0.345, 0.0145, 0.008);
  for (let i = 0; i < 6; i++) b.tube('m', i === 2 ? RUST : DARK, 0, U, 0.18 + i * 0.024, 0.192 + i * 0.024, 0.0292);
  for (let i = 0; i < 8; i++) {
   const a = (i * PI) / 4 + PI / 8;
   b.rb('m', DARK, cos(a) * 0.0272, U + sin(a) * 0.0272, -0.246, 0.0095, 0.0032, 0.13, 0.001, 0, 0, a - PI / 2);
  }
  b.lat(
   'm',
   STEEL,
   [
    [0.312, 0.0145],
    [0.314, 0.0225],
    [0.32, 0.0235],
    [0.324, 0.0215],
    [0.324, 0.0145]
   ],
   0,
   U,
   {open: 1}
  );
  notch(b, -0.062, 0.083, 1.05);
  b.rb('m', DARK, 0, 0.084, -0.166, 0.016, 0.012, 0.018, 0.002);
  post(b, 0.166, 0.089, 0.017, 1);
  // front handle whittled from a chair leg
  b.lat(
   'w',
   WOOD,
   [
    [-0.1, 0.0],
    [-0.1, 0.012],
    [-0.094, 0.018],
    [-0.07, 0.0185],
    [-0.052, 0.015],
    [-0.036, 0.0175],
    [-0.022, 0.0185],
    [-0.012, 0.014],
    [-0.004, 0.011],
    [-0.004, 0.0]
   ],
   0,
   0,
   {rx: PI / 2 - 0.12, y: 0.014, z: -0.236, n: b.hi ? 16 : 7}
  );
  b.rb('m', DARK, 0, 0.016, -0.236, 0.034, 0.016, 0.056, 0.003);
  b.lat(
   'm',
   DARK,
   [
    [-0.012, 0.017],
    [-0.004, 0.017],
    [-0.002, 0.015]
   ],
   0,
   0,
   {rx: PI / 2 - 0.12, y: 0.014, z: -0.236}
  );
  b.wrap(RED, 0, 0, -0.066, -0.04, 0.0195, 2, 1, 'c', {rx: PI / 2 - 0.12, y: 0.014, z: -0.236});
  // wire stock
  for (const s of [-1, 1])
   b.rod(
    'm',
    STEEL,
    [
     q3(-0.066, 0.04, s * 0.03),
     q3(-0.12, 0.034, s * 0.029),
     q3(-0.21, 0.025, s * 0.022),
     q3(-0.29, 0.02, s * 0.016),
     q3(-0.308, 0.01, s * 0.016),
     q3(-0.311, -0.03, s * 0.016),
     q3(-0.308, -0.064, s * 0.012),
     q3(-0.306, -0.07, 0)
    ],
    0.0046
   );
  for (const s of [-1, 1]) b.wrap(TAPE, s * 0.0245, 0.0245, -0.215, -0.15, 0.0062, 6, 1, 'c', {y1: 0.033, tail: 0});
  b.rb('r', BLACK, 0, -0.02, 0.312, 0.042, 0.07, 0.012, 0.005);
  b.rb('m', DARK, 0, 0.024, 0.185, 0.05, 0.007, 0.01, 0.002);
  if (b.hi) for (const s of [-1, 1]) b.ring('m', DARK, s * 0.03, U - 0.01, 0.082, 0.0075, 0.002);
  // the tin
  b.part('mag', [0, -0.03, -0.11]);
  const R = 0.072 + mag * 0.006,
   w = 0.05 + mag * 0.008,
   D = -0.044;
  b.rb('m', DARK, 0, 0.006, -0.11, 0.03, 0.04, 0.044, 0.003);
  b.lat(
   'b',
   OLIVE,
   [
    [-w / 2, R * 0.9],
    [-w / 2 + 0.004, R * 0.98],
    [-w / 2 + 0.006, R],
    [w / 2 - 0.006, R],
    [w / 2 - 0.004, R * 0.98],
    [w / 2, R * 0.9]
   ],
   0,
   D,
   {ry: PI / 2, z: -0.11, n: b.hi ? 26 : 10}
  );
  for (const s of [-1, 1]) {
   const x = s * (w / 2);
   b.lat(
    'm',
    STEEL,
    [
     [0, R * 0.93],
     [0.0025, R * 0.92],
     [0.0025, R * 0.8],
     [0, R * 0.78]
    ],
    x,
    D,
    {ry: (-s * PI) / 2, z: -0.11, open: 1, n: b.hi ? 24 : 8}
   );
   b.lat(
    'm',
    STEEL,
    [
     [0, 0.021],
     [0.004, 0.019],
     [0.004, 0.009],
     [0.009, 0.0085],
     [0.009, 0]
    ],
    x,
    D,
    {ry: (-s * PI) / 2, z: -0.11, open: 1, n: 14}
   );
   if (b.hi)
    for (let i = 0; i < 8; i++) {
     const a = (i * PI) / 4;
     b.rb('b', OLIVE, x + s * 0.001, D + sin(a) * R * 0.53, -0.11 + cos(a) * R * 0.53, 0.005, 0.009, 0.028, 0.0018, -a);
     if (i % 2) b.screw(abs(x) + 0.001, D + sin(a + 0.39) * R * 0.86, -0.11 + cos(a + 0.39) * R * 0.86, 0.004, s);
    }
  }
  b.mark(13, WHITE, -w / 2 - 0.0042, D + 0.012, -0.11, 0.05, 0.05).mark(2, YEL, w / 2 + 0.0042, D + 0.0, -0.11, 0.05, 0.05, 1);
  b.rb('m', BRIGHT, -w / 2 - 0.012, D, -0.11, 0.006, 0.007, 0.036, 0.002, 0.6);
  for (let i = 0; i < 2; i++) cart(b, 0, 0.031 + i * 0.006, 0.088, 0.044, 0.0055);
  if (mag) b.tube('m', BRASS, 0, D, 0.0, 0.012, R + 0.002, b.hi ? 34 : 12, R + 0.002, {ry: PI / 2, z: -0.11, x: -0.006});
  if (rel) {
   b.pro(
    'm',
    BRASS,
    [
     [0.082, -0.004, 0.003],
     [0.14, -0.004, 0.003],
     [0.134, 0.012],
     [0.088, 0.012]
    ],
    0.042 + rel * 0.002,
    0.004
   );
   b.strip(
    'c',
    YEL,
    [
     [0.09, D - R + 0.004],
     [0.1, D - R - 0.016],
     [0.124, D - R - 0.016],
     [0.13, D - R + 0.004]
    ],
    0.014,
    0.003
   );
  }
  b.body();
  if (rel > 1) b.rb('q', BRASS, -0.028, 0.004, -0.082, 0.014, 0.018, 0.012, 0.003);
  const m = muz(b, 0.345, U, 0.0145, dmg, 0.008);
  return [
   [0, U, -m - 0.015],
   [0.045, 0.06, -0.03],
   [0, 0.005, -0.23]
  ];
 },

 // Long Sunday: the work rifle. Curved magazine, wood that has been through a fire, stock mended with a door hinge
 rifle(b) {
  const {dmg, mag, rel} = b.L;
  b.pro(
   'w',
   WOOD2,
   [
    [-0.056, -0.114, 0.012],
    [-0.01, -0.112, 0.012],
    [0.012, -0.034, 0.014],
    [0.007, 0.012],
    [-0.046, 0.012],
    [-0.042, -0.022, 0.014]
   ],
   0.036,
   0.012,
   {seg: 2}
  );
  b.wrap(BLACK, 0, 0, 0.034, 0.09, 0.0225, 4, 1.22, 'r', {rx: -PI / 2 - 0.27});
  b.pro(
   'w',
   WOOD,
   [
    [-0.05, 0.06, 0.004],
    [-0.05, 0.008, 0.006],
    [-0.12, -0.002, 0.04],
    [-0.27, -0.062, 0.03],
    [-0.304, -0.07, 0.01],
    [-0.306, 0.036, 0.01],
    [-0.27, 0.044, 0.02],
    [-0.12, 0.054, 0.03]
   ],
   0.042,
   0.015,
   {dep: 0.016, seg: 3, wf: f => lerp(0.84, 1.05, smooth(-0.08, -0.26, f)), holes: []}
  );
  b.pro(
   'm',
   DARK,
   [
    [-0.302, -0.074, 0.006],
    [-0.316, -0.07, 0.006],
    [-0.32, 0.028, 0.008],
    [-0.302, 0.04, 0.004]
   ],
   0.046,
   0.004
  );
  if (b.hi) for (let i = 0; i < 7; i++) b.rb('m', STEEL, 0, -0.056 + i * 0.0135, 0.3185, 0.034, 0.0045, 0.003, 0.001, 0.04);
  for (const f of [-0.142, -0.202]) b.rb('m', BRASS, -0.0215, 0.012 - (f + 0.142) * -0.25, -f, 0.0035, 0.034, 0.05, 0.0012);
  b.pin('m', BRASS, -0.024, 0.004, 0.172, 0.0048, 0.006);
  b.lat(
   'm',
   BRASS,
   [
    [-0.024, 0.005],
    [0.024, 0.005]
   ],
   -0.0245,
   0.004,
   {rx: PI / 2, z: 0.172, n: 8}
  );
  b.screw(0.0232, 0.02, 0.155, 0.0042, -1);
  b.screw(0.0232, -0.002, 0.215, 0.0042, -1);
  b.mark(0, '#e0b483', -0.0232, 0.0, 0.268, 0.04, 0.036);
  b.mark(5, BLACK, 0.0232, 0.0, 0.25, 0.036, 0.036, 1);
  // the steel box and its ribbed lid
  b.pro(
   'm',
   STEEL,
   [
    [-0.056, 0.004, 0.006],
    [0.178, 0.004, 0.004],
    [0.178, 0.05, 0.004],
    [-0.056, 0.056, 0.006]
   ],
   0.043,
   0.0035
  );
  b.rb('r', BLACK, 0.0208, 0.044, -0.062, 0.004, 0.02, 0.08, 0.0015);
  const lid = [
   [-0.0205, 0.05],
   [0.0205, 0.05],
   [0.02, 0.074, 0.008],
   [0.011, 0.088, 0.008],
   [-0.011, 0.088, 0.008],
   [-0.02, 0.074, 0.008]
  ];
  b.ext('b', DARK, lid, -0.052, 0.02, 0.003);
  b.ext('b', DARK, lid, 0.082, 0.146, 0.003);
  b.ext(
   'b',
   DARK,
   [
    [-0.0205, 0.05],
    [-0.013, 0.05],
    [-0.013, 0.082],
    [-0.0145, 0.0845],
    [-0.02, 0.074, 0.006]
   ],
   0.018,
   0.084,
   0.001
  );
  for (const f of [-0.034, -0.012, 0.1, 0.122])
   b.ext(
    'b',
    DARK,
    lid.map(p => [p[0] * 1.05, p[1] > 0.06 ? p[1] + 0.0018 : p[1], p[2]]),
    f,
    f + 0.009,
    0.0018
   );
  for (const [f, u] of [
   [-0.04, 0.02],
   [0.02, 0.012],
   [0.066, 0.016],
   [0.16, 0.03]
  ])
   b.pin('m', BRIGHT, 0, u, -f, 0.0042, 0.0455);
  for (const f of [-0.02, 0.03, 0.15]) b.screw(0.0214, 0.036, -f, 0.0036);
  b.pro(
   'm',
   BRIGHT,
   [
    [-0.03, 0.03, 0.004],
    [0.05, 0.034, 0.004],
    [0.05, 0.042, 0.003],
    [-0.03, 0.046, 0.004]
   ],
   0.004,
   0.0012,
   {x: 0.0235}
  );
  b.mark(6, WHITE, -0.0219, 0.03, -0.05, 0.06, 0.036).mark(3, RED, -0.0219, 0.018, 0.026, 0.018, 0.018);
  b.pro(
   'm',
   STEEL,
   [
    [-0.02, 0.012, 0.004],
    [0.0, 0.01, 0.004],
    [0.002, 0.026, 0.004],
    [-0.016, 0.024, 0.004]
   ],
   0.005,
   0.0014,
   {x: -0.0235}
  );
  b.rb('q', DARK, -0.0268, 0.02, 0.012, 0.004, 0.009, 0.012, 0.001);
  guard(b, [
   [0.062, 0.005],
   [0.062, -0.02],
   [0.048, -0.034],
   [0.026, -0.036],
   [0.008, -0.028]
  ]);
  trig(b, 0.032, 0.002);
  b.part('bolt', [0, 0.065, -0.05]).tube('m', BRIGHT, 0, 0.066, -0.03, 0.095, 0.0125);
  b.rb('m', BRIGHT, 0.004, 0.066, -0.05, 0.018, 0.018, 0.05, 0.003);
  b.rod(
   'm',
   BRIGHT,
   [
    [0.012, 0.064, -0.04],
    [0.03, 0.064, -0.04],
    [0.04, 0.068, -0.036]
   ],
   0.0045
  );
  b.sph('q', DARK, 0.043, 0.069, -0.035, 0.0075);
  b.body();
  b.spring('m', BRIGHT, 0, 0.066, -0.05, -0.03, 0.0105, 0.0014, 4);
  // front: gas tube, wood with cooling slots, bands
  b.pro(
   'w',
   WOOD,
   [
    [0.176, 0.006, 0.008],
    [0.2, -0.004, 0.014],
    [0.29, -0.002, 0.02],
    [0.322, 0.01, 0.008],
    [0.322, 0.052, 0.004],
    [0.176, 0.052, 0.004]
   ],
   0.054,
   0.016,
   {dep: 0.017, seg: 3}
  );
  b.pro(
   'w',
   WOOD2,
   [
    [0.18, 0.058, 0.004],
    [0.314, 0.06, 0.004],
    [0.314, 0.082, 0.01],
    [0.18, 0.084, 0.01]
   ],
   0.04,
   0.012,
   {seg: 2}
  );
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) b.rb('r', BLACK, s * 0.0264, 0.034, -0.2 - i * 0.03, 0.004, 0.0085, 0.019, 0.002);
  for (const f of [0.18, 0.316]) {
   b.pro(
    'm',
    DARK,
    [
     [f - 0.005, -0.002, 0.004],
     [f + 0.007, -0.002, 0.004],
     [f + 0.007, 0.09, 0.008],
     [f - 0.005, 0.09, 0.008]
    ],
    0.056,
    0.01,
    {dep: 0.013, seg: 2}
   );
  }
  b.bolt(0.0265, 0.055, -0.317, 0.0046);
  b.barrel('b', BLUE, 0, 0.044, 0.17, 0.53, 0.0138, 0.0074);
  b.tube('b', BLUE, 0, 0.071, 0.31, 0.42, 0.0095);
  b.pro(
   'm',
   DARK,
   [
    [0.408, 0.03, 0.004],
    [0.436, 0.03, 0.004],
    [0.44, 0.05],
    [0.432, 0.088, 0.006],
    [0.414, 0.088, 0.006],
    [0.406, 0.05]
   ],
   0.026,
   0.005
  );
  post(b, 0.478, 0.056, 0.03, 1);
  b.pro(
   'm',
   DARK,
   [
    [0.462, 0.03, 0.004],
    [0.494, 0.03, 0.004],
    [0.49, 0.06, 0.004],
    [0.466, 0.06, 0.004]
   ],
   0.024,
   0.004
  );
  b.barrel('m', STEEL, 0, 0.044, 0.525, 0.575, 0.0195, 0.009, 0.0175);
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) b.rb('r', BLACK, s * 0.0172, 0.05, -0.541 - i * 0.012, 0.007, 0.016, 0.0055, 0.001, 0, 0, s * 0.3);
  b.tube('m', DARK, 0, 0.018, 0.31, 0.52, 0.0038);
  notch(b, 0.166, 0.082, 1.1);
  b.rb('m', DARK, 0, 0.07, -0.166, 0.04, 0.03, 0.03, 0.004);
  loop(b, 0.33, -0.012);
  loop(b, -0.25, -0.072);
  b.strip(
   'r',
   '#4a2f1c',
   [
    [0.33, -0.026],
    [0.31, -0.05],
    [0.24, -0.075],
    [0.17, -0.066]
   ],
   0.022,
   0.003
  );
  wire(b, COPPER, 0, 0.044, 0.345, 0.36, 0.0148, 5);
  b.part('mag', [0, -0.02, -0.085]);
  const L = mag * 0.03,
   cx = (t, s) => {
    const a = t * (1.02 + mag * 0.12);
    return [0.083 + sin(a) * 0.03 * s + t * t * (0.082 + L * 0.8) + s * 0.026 * cos(a), -0.0 - t * (0.135 + L) + s * 0.026 * sin(a) * 1.0, 0.0];
   },
   ol = [];
  for (let i = 0; i <= 8; i++) ol.push(cx(i / 8, 1));
  for (let i = 8; i >= 0; i--) ol.push(cx(i / 8, -1));
  ol.unshift([0.109, 0.02]);
  ol.push([0.057, 0.02]);
  b.pro('b', mag > 1 ? BLUE : OLIVE, ol, 0.03, 0.004, {seg: 2});
  if (b.hi)
   for (let i = 1; i < 7; i++) {
    const a = cx(i / 7.6, 0.84),
     c = cx(i / 7.6, -0.84);
    for (const s of [-1, 1])
     b.rod(
      'b',
      mag > 1 ? BLUE : OLIVE,
      [
       [s * 0.0148, a[1], -a[0]],
       [s * 0.0148, c[1], -c[0]]
      ],
      0.0024,
      {raw: 1, n: 5}
     );
   }
  {
   const a = cx(1, 1),
    c = cx(1, -1),
    g = atan(a[1] - c[1], a[0] - c[0]);
   b.rb('m', DARK, 0, (a[1] + c[1]) / 2 - 0.001, -(a[0] + c[0]) / 2, 0.036, 0.009, 0.064, 0.003, g);
  }
  cart(b, -0.004, 0.026, 0.06, 0.052, 0.0062);
  cart(b, 0.004, 0.018, 0.06, 0.05, 0.0062);
  if (rel) {
   const a = cx(1, 0);
   b.strip(
    'c',
    rel > 1 ? YEL : TAPE,
    [
     [a[0] - 0.016, a[1]],
     [a[0] - 0.01, a[1] - 0.026],
     [a[0] + 0.014, a[1] - 0.022],
     [a[0] + 0.018, a[1] + 0.006]
    ],
    0.016,
    0.0035
   );
  }
  if (rel > 1) {
   b.wrap(TAPE, 0, 0, 0.0, 0.03, 0.0205, 2, 1.7, 'c', {rx: -PI / 2 + 0.35, y: -0.045, z: -0.092, tail: 0});
  }
  b.body();
  b.pro(
   'm',
   STEEL,
   [
    [0.112, 0.004],
    [0.12, 0.004],
    [0.13, -0.03, 0.004],
    [0.12, -0.032, 0.003]
   ],
   0.012,
   0.002
  );
  if (rel > 2) b.rb('q', BRASS, 0, -0.03, -0.127, 0.026, 0.007, 0.016, 0.002);
  if (dmg)
   b.lat(
    'm',
    BRASS,
    [
     [0.3425, 0.0152],
     [0.3445, 0.0172],
     [0.3445 + dmg * 0.012, 0.0172],
     [0.3465 + dmg * 0.012, 0.0152]
    ],
    0,
    0.044
   );
  const m = muz(b, 0.575, 0.044, 0.0165, dmg, 0.009);
  return [
   [0, 0.044, -m - 0.015],
   [0.035, 0.07, -0.06],
   [0, 0.01, -0.24]
  ];
 },

 // Grandmother: a very long hunting rifle under a ship's brass spyglass
 sniper(b) {
  const {dmg, mag, rel} = b.L,
   U = 0.053;
  b.pro(
   'w',
   WOOD,
   [
    [-0.07, -0.112, 0.014],
    [-0.022, -0.112, 0.016],
    [0.014, -0.034, 0.02],
    [0.05, -0.01, 0.02],
    [0.16, -0.012, 0.03],
    [0.34, 0.002, 0.02],
    [0.352, 0.016, 0.01],
    [0.35, 0.036],
    [-0.03, 0.038, 0.01],
    [-0.08, 0.022, 0.03],
    [-0.13, 0.046, 0.03],
    [-0.29, 0.044, 0.012],
    [-0.312, 0.03, 0.01],
    [-0.31, -0.09, 0.01],
    [-0.285, -0.1, 0.016],
    [-0.15, -0.035, 0.05],
    [-0.098, -0.022, 0.02],
    [-0.082, -0.05, 0.03]
   ],
   0.045,
   0.015,
   {dep: 0.017, seg: 3, wf: (f, u) => (f < -0.08 ? 1.05 : f > 0.05 ? 1.12 : 0.92)}
  );
  b.pro(
   'r',
   BLACK,
   [
    [-0.308, -0.096, 0.008],
    [-0.33, -0.09, 0.01],
    [-0.334, 0.026, 0.012],
    [-0.308, 0.036, 0.006]
   ],
   0.048,
   0.006,
   {seg: 2}
  );
  b.pro(
   'm',
   BRASS,
   [
    [-0.3, -0.097],
    [-0.309, -0.097],
    [-0.309, 0.038],
    [-0.3, 0.041]
   ],
   0.0482,
   0.001
  );
  b.pro(
   'r',
   '#5a3a24',
   [
    [-0.12, 0.034, 0.01],
    [-0.12, 0.06, 0.014],
    [-0.27, 0.062, 0.014],
    [-0.27, 0.03, 0.01]
   ],
   0.05,
   0.013,
   {seg: 2}
  );
  for (const f of [-0.15, -0.235])
   b.pro(
    'r',
    '#2c1c12',
    [
     [f - 0.007, 0.026],
     [f + 0.007, 0.026],
     [f + 0.007, 0.064, 0.004],
     [f - 0.007, 0.064, 0.004]
    ],
    0.0525,
    0.013
   );
  if (b.hi) for (const s of [-1, 1]) for (let i = 0; i < 9; i++) b.rb('c', CLOTH, s * 0.0252, 0.038, 0.132 + i * 0.0145, 0.0016, 0.0022, 0.0085, 0.0005, 0.4);
  for (const s of [-1, 1]) {
   b.pro(
    'k',
    WOOD2,
    [
     [-0.058, -0.1, 0.008],
     [-0.026, -0.1, 0.01],
     [0.0, -0.04, 0.014],
     [-0.034, -0.03, 0.014]
    ],
    0.004,
    0.0012,
    {x: s * 0.0206}
   );
   b.pro(
    'k',
    WOOD2,
    [
     [0.18, -0.002, 0.006],
     [0.31, 0.006, 0.01],
     [0.31, 0.022, 0.006],
     [0.18, 0.022, 0.006]
    ],
    0.004,
    0.0012,
    {x: s * 0.0252}
   );
  }
  b.mark(15, '#e0b483', -0.0236, -0.03, 0.23, 0.07, 0.03).mark(10, '#e0b483', 0.0236, -0.03, 0.24, 0.06, 0.04, 1);
  b.wrap(CLOTH, 0, 0.004, -0.11, -0.074, 0.026, 2, 1.2);
  // action
  b.lat(
   'm',
   STEEL,
   [
    [-0.075, 0.012],
    [-0.07, 0.019],
    [-0.052, 0.0225],
    [-0.0, 0.0225]
   ],
   0,
   U
  );
  const c = [],
   n = b.hi ? 18 : 7;
  for (let i = 0; i <= n; i++) {
   const a = PI * 0.86 + (i / n) * PI * 1.36;
   c.push([cos(a) * 0.0225, U + sin(a) * 0.0225]);
  }
  for (let i = n; i >= 0; i--) {
   const a = PI * 0.86 + (i / n) * PI * 1.36;
   c.push([cos(a) * 0.0155, U + sin(a) * 0.0155]);
  }
  b.ext('m', STEEL, c, -0.004, 0.086, 0.001);
  b.tube('m', STEEL, 0, U, 0.084, 0.15, 0.0245);
  b.rb('m', STEEL, 0, 0.034, -0.04, 0.036, 0.014, 0.19, 0.003);
  b.rb('m', DARK, 0.0, -0.013, -0.09, 0.026, 0.006, 0.12, 0.002);
  b.part('bolt', [0, U, 0.02]).tube('m', BRIGHT, 0, U, -0.07, 0.082, 0.0142);
  b.rod(
   'm',
   BRIGHT,
   [
    [0.012, U, 0.014],
    [0.03, U - 0.004, 0.018],
    [0.048, U - 0.016, 0.026],
    [0.054, U - 0.024, 0.03]
   ],
   0.0052
  );
  b.sph('w', WOOD2, 0.059, U - 0.031, 0.033, 0.0135);
  b.lat(
   'q',
   DARK,
   [
    [-0.1, 0.006],
    [-0.096, 0.0125],
    [-0.076, 0.0142],
    [-0.07, 0.0142]
   ],
   0,
   U
  );
  if (b.hi) for (let i = 0; i < 3; i++) b.tube('m', STEEL, 0, U, 0.0 + i * 0.022, 0.004 + i * 0.022, 0.0147);
  b.body();
  guard(
   b,
   [
    [0.07, -0.012],
    [0.069, -0.03],
    [0.052, -0.043],
    [0.026, -0.044],
    [0.004, -0.034]
   ],
   0.012,
   BRASS
  );
  trig(b, 0.034, -0.006, BRIGHT, 1);
  b.part('clip', [0, 0.06, -0.04]);
  b.rb('m', DARK, 0, 0.052, 0.004, 0.016, 0.004, 0.012, 0.001);
  for (let i = 0; i < 4; i++) cart(b, ((i % 2) - 0.5) * 0.007, 0.05 + i * 0.0105, 0.004, 0.072, 0.0062);
  b.body();
  // barrel: stepped, brass bands, long flash funnel
  b.lat(
   'b',
   BLUE,
   [
    [0.146, 0.024],
    [0.17, 0.0235],
    [0.2, 0.0195],
    [0.36, 0.0182],
    [0.363, 0.0166],
    [0.52, 0.0156],
    [0.523, 0.0142],
    [0.676, 0.0136]
   ],
   0,
   U,
   {edge: 0, n: b.hi ? 18 : 8}
  );
  b.barrel('m', BRASS, 0, U, 0.67, 0.735, 0.0165, 0.0098, 0.0235, {n: b.hi ? 22 : 8});
  b.tube('m', BRASS, 0, U, 0.664, 0.674, 0.0195);
  for (let i = 0; i < 5; i++) {
   const a = i * PI * 0.4;
   b.rb('r', BLACK, cos(a) * 0.0192, U + sin(a) * 0.0192, -0.7, 0.004, 0.0055, 0.026, 0.001, 0, 0, a);
  }
  for (const f of [0.24, 0.338])
   b.pro(
    'm',
    BRASS,
    [
     [f, -0.008, 0.004],
     [f + 0.011, -0.008, 0.004],
     [f + 0.011, 0.072, 0.008],
     [f, 0.072, 0.008]
    ],
    0.055,
    0.012,
    {dep: 0.014, seg: 2}
   );
  post(b, 0.63, 0.064, 0.02);
  // the glass
  const S = 0.124,
   k = b.hi ? 22 : 9;
  b.lat(
   'm',
   BRASS,
   [
    [-0.108, 0.024],
    [-0.104, 0.0265],
    [-0.074, 0.0265],
    [-0.07, 0.0245],
    [-0.05, 0.0185],
    [0.17, 0.0185],
    [0.206, 0.029],
    [0.21, 0.0315],
    [0.262, 0.0315],
    [0.266, 0.029],
    [0.266, 0.0262],
    [0.258, 0.0262]
   ],
   0,
   S,
   {n: k, open: 1}
  );
  b.lat(
   'm',
   BRASS,
   [
    [-0.098, 0.0205],
    [-0.108, 0.0205],
    [-0.108, 0.024]
   ],
   0,
   S,
   {n: k, open: 1}
  );
  b.lat(
   'x',
   '#1d4c78',
   [
    [0.257, 0.0264],
    [0.2585, 0.018],
    [0.2595, 0]
   ],
   0,
   S,
   {n: k, open: 1}
  );
  b.lat(
   'g',
   '#23405c',
   [
    [-0.099, 0.0],
    [-0.1, 0.0208]
   ],
   0,
   S,
   {n: k, open: 1}
  );
  b.tube('r', BLACK, 0, S, -0.1, -0.08, 0.0278, k);
  for (const f of [-0.045, 0.05, 0.158]) b.tube('m', DARK, 0, S, f, f + 0.007, 0.0202, k);
  b.lat(
   'q',
   BRASS,
   [
    [0, 0.0155],
    [0.018, 0.0155],
    [0.021, 0.0135],
    [0.021, 0]
   ],
   0,
   0,
   {rx: PI / 2, y: S + 0.016, z: -0.062, n: 16}
  );
  b.lat(
   'q',
   BRASS,
   [
    [0, 0.0135],
    [0.016, 0.0135],
    [0.019, 0.0115],
    [0.019, 0]
   ],
   0.016,
   S,
   {ry: -PI / 2, z: -0.062, n: 16}
  );
  b.mark(11, BLACK, 0, S + 0.0375, -0.062, 0.026, 0.026, 0);
  for (const f of [-0.012, 0.122]) {
   b.tube('m', DARK, 0, S, f - 0.011, f + 0.011, 0.0235, k);
   b.pro(
    'm',
    DARK,
    [
     [f - 0.011, 0.07],
     [f + 0.011, 0.07],
     [f + 0.007, 0.09, 0.004],
     [f + 0.009, S - 0.014],
     [f - 0.009, S - 0.014],
     [f - 0.007, 0.09, 0.004]
    ],
    0.017,
    0.0025
   );
   b.bolt(0.0235, S - 0.004, -f, 0.0052);
   b.rb('m', DARK, 0, 0.074, -f, 0.036, 0.007, 0.024, 0.002);
  }
  b.rod(
   'r',
   '#3a2618',
   [
    [0, S - 0.027, -0.235],
    [0.012, S - 0.05, -0.225],
    [0.004, S - 0.062, -0.2],
    [-0.012, S - 0.05, -0.19],
    [-0.01, S - 0.02, -0.185]
   ],
   0.0022
  );
  for (const s of [-1, 1]) {
   b.rod('m', DARK, [q3(0.33, -0.006, s * 0.012), q3(0.34, -0.014, s * 0.022), q3(0.52, -0.006, s * 0.022), q3(0.55, -0.002, s * 0.024)], 0.0055, {raw: 1});
   b.rb('r', BLACK, s * 0.0245, -0.001, -0.553, 0.016, 0.016, 0.02, 0.004);
  }
  b.pin('m', STEEL, 0, -0.012, -0.335, 0.0055, 0.054);
  b.spring('m', BRIGHT, -0.022, -0.0125, 0.35, 0.4, 0.0078, 0.0011, 7);
  b.screw(0.0255, 0.012, 0.196 * -1, 0.006);
  b.screw(0.0238, -0.05, 0.28, 0.0055);
  if (dmg) {
   for (let i = 0; i < dmg * 2; i++) b.tube('m', i % 2 ? COPPER : STEEL, 0, U, 0.55 + i * 0.017, 0.56 + i * 0.017, 0.0205, b.hi ? 8 : 6);
   if (dmg > 1) b.barrel('m', DARK, 0, U, 0.73, 0.765, 0.0265, 0.012);
  }
  if (mag)
   b.pro(
    'm',
    mag > 1 ? BRASS : DARK,
    [
     [0.03, -0.012],
     [0.13, -0.012],
     [0.126, -0.028 - mag * 0.012, 0.008],
     [0.05, -0.028 - mag * 0.012, 0.01]
    ],
    0.03,
    0.004,
    {seg: 2}
   );
  if (rel) {
   spare(b, -0.0275, -0.0, 0.09, 2 + rel, f => cart(b, 0, 0, 0, 0.062, 0.0062, COPPER, {rx: PI / 2, x: -0.034, y: -0.024, z: -f}), 0.017);
   if (rel > 1) {
    b.part('bolt').sph('m', BRASS, 0.059, U - 0.031, 0.033, 0.0175);
    b.body();
   }
  }
  return [
   [0, U, dmg > 1 ? -0.785 : -0.755],
   [0.045, 0.065, -0.01],
   [0, 0.006, -0.22]
  ];
 },

 // Junkyard Sermon: a gas bottle with a drainpipe welded on. Eats scrap out of a hopper, one breath at a time
 cannon(b) {
  const {dmg, mag, rel} = b.L,
   n = b.hi ? 22 : 10;
  spades(b);
  b.rb('m', DARK, 0, 0.034, -0.006, 0.152, 0.024, 0.034, 0.006);
  b.part('trigger', [0, 0.03, 0.01]);
  b.pro(
   'm',
   BRIGHT,
   [
    [-0.02, 0.034, 0.004],
    [-0.008, 0.034],
    [-0.006, -0.004, 0.006],
    [-0.014, -0.012, 0.006],
    [-0.022, 0.0, 0.006]
   ],
   0.03,
   0.003
  );
  b.body();
  // bottle, neck collar, barrel with hoops and a flared mouth
  b.lat(
   'b',
   '#8a3320',
   [
    [0.02, 0.0],
    [0.022, 0.036],
    [0.034, 0.062],
    [0.056, 0.079],
    [0.09, 0.085],
    [0.3, 0.085],
    [0.334, 0.078],
    [0.356, 0.062],
    [0.366, 0.05]
   ],
   0,
   0.07,
   {n}
  );
  b.mark(13, WHITE, -0.0862, 0.075, -0.19, 0.1, 0.07).mark(9, YEL, 0.0862, 0.08, -0.2, 0.09, 0.09);
  for (const f of [0.1, 0.29]) b.tube('m', DARK, 0, 0.07, f, f + 0.018, 0.0872, n);
  b.lat(
   'm',
   STEEL,
   [
    [0.352, 0.05],
    [0.352, 0.066],
    [0.366, 0.068],
    [0.384, 0.068],
    [0.39, 0.058]
   ],
   0,
   0.07,
   {open: 1, n}
  );
  for (let i = 0; i < (b.hi ? 8 : 4); i++) {
   const t = (i * PI * 2) / (b.hi ? 8 : 4) + 0.3;
   b.lat(
    'm',
    BRIGHT,
    [
     [0.384, 0.0075],
     [0.392, 0.0075],
     [0.394, 0.005],
     [0.394, 0]
    ],
    cos(t) * 0.0605,
    0.07 + sin(t) * 0.0605,
    {n: 6}
   );
  }
  b.barrel('n', RUST, 0, 0.07, 0.385, 0.9, 0.05, 0.041, 0.05, {n});
  for (const f of [0.45, 0.6, 0.75])
   b.lat(
    'm',
    f === 0.6 ? DARK : STEEL,
    [
     [f, 0.05],
     [f + 0.002, 0.056],
     [f + 0.022, 0.056],
     [f + 0.024, 0.05]
    ],
    0,
    0.07,
    {open: 1, n}
   );
  b.lat(
   'm',
   DARK,
   [
    [0.86, 0.05],
    [0.875, 0.058],
    [0.93, 0.074],
    [0.945, 0.077],
    [0.95, 0.072],
    [0.94, 0.066],
    [0.9, 0.046],
    [0.86, 0.04]
   ],
   0,
   0.07,
   {open: 1, n}
  );
  wire(b, COPPER, 0, 0.07, 0.51, 0.57, 0.0515, 7);
  // hopper with bolts, nuts and a cog in it, and the slide that lets them drop
  b.pro(
   'm',
   OLIVE,
   [
    [0.12, 0.148, 0.006],
    [0.25, 0.148, 0.006],
    [0.285, 0.192, 0.004],
    [0.085, 0.192, 0.004]
   ],
   0.1,
   0.006,
   {seg: 2}
  );
  b.rb('m', DARK, 0, 0.193, -0.185, 0.112, 0.008, 0.212, 0.003);
  b.part('lid', [0, 0.197, -0.085]);
  b.rb('b', OLIVE, 0, 0.2, -0.185, 0.104, 0.006, 0.198, 0.002);
  b.rb('m', BRIGHT, 0, 0.207, -0.255, 0.05, 0.01, 0.012, 0.003);
  b.body();
  if (b.hi)
   for (let i = 0; i < 9; i++) {
    const x = ((i % 3) - 1) * 0.028,
     z = -0.13 - floor(i / 3) * 0.045;
    b.lat(
     'm',
     [STEEL, BRASS, RUST][i % 3],
     [
      [-0.006, 0.0],
      [-0.006, 0.012],
      [0.006, 0.012],
      [0.006, 0]
     ],
     x,
     0.188,
     {z, rx: PI / 2 + 0.3 * (i % 2), n: 6}
    );
   }
  // pressure line, gauge, side braces and a small shield of road sign
  b.rod(
   'm',
   COPPER,
   [
    [0.05, 0.13, -0.06],
    [0.075, 0.17, -0.08],
    [0.092, 0.13, -0.2],
    [0.08, 0.115, -0.33],
    [0.058, 0.1, -0.4]
   ],
   0.0065
  );
  b.lat(
   'm',
   BRASS,
   [
    [-0.012, 0],
    [-0.012, 0.024],
    [0.0, 0.026],
    [0.004, 0.024]
   ],
   -0.075,
   0.15,
   {n: b.hi ? 18 : 9}
  );
  b.lat(
   'g',
   WHITE,
   [
    [-0.0135, 0],
    [-0.0125, 0.021]
   ],
   -0.075,
   0.15,
   {n: 14, open: 1, flip: 1}
  );
  b.mark(11, BLACK, -0.075, 0.15, 0.0142, 0.04, 0.04, 4);
  for (const s of [-1, 1]) {
   b.ext(
    'b',
    s > 0 ? '#735a22' : '#39424a',
    [
     [s * 0.095, -0.08, 0.012],
     [s * 0.24, -0.06, 0.03],
     [s * 0.25, 0.11, 0.03],
     [s * 0.17, 0.2, 0.03],
     [s * 0.075, 0.2, 0.01],
     [s * 0.07, 0.158, 0.01],
     [s * 0.095, 0.12, 0.01]
    ],
    0.4,
    0.41,
    0.003,
    {seg: 1}
   );
   b.rod(
    'm',
    DARK,
    [
     [s * 0.05, 0.03, -0.31],
     [s * 0.12, 0.015, -0.37],
     [s * 0.16, 0.01, -0.4]
    ],
    0.007,
    {raw: 1}
   );
   for (const [x, y] of [
    [0.12, -0.055],
    [0.22, -0.035],
    [0.225, 0.1],
    [0.16, 0.18]
   ])
    b.lat(
     'm',
     BRIGHT,
     [
      [-0.4, 0],
      [-0.4, 0.009],
      [-0.395, 0.009],
      [-0.393, 0]
     ]
      .map(([f, r]) => [-f - 0.007, r])
      .reverse(),
     s * x,
     y,
     {n: 8}
    );
  }
  b.mark(2, BLACK, 0.17, -0.01, -0.3985, 0.1, 0.06, 4).mark(5, WHITE, -0.17, 0.06, -0.4105, 0.12, 0.12, 2);
  post(b, 0.42, 0.185, 0.03, 1);
  b.lat(
   'm',
   DARK,
   [
    [-0.05, 0.034],
    [-0.045, 0.038],
    [0, 0.03],
    [0.045, 0.024]
   ],
   0,
   -0.055,
   {rx: PI / 2, z: -0.22, n: b.hi ? 18 : 8}
  );
  b.pin('m', STEEL, 0, -0.036, -0.22, 0.011, 0.1);
  for (const s of [-1, 1])
   b.pro(
    'm',
    DARK,
    [
     [0.19, -0.07, 0.008],
     [0.25, -0.07, 0.008],
     [0.26, 0.04, 0.004],
     [0.18, 0.04, 0.004]
    ],
    0.008,
    0.002,
    {x: s * 0.036}
   );
  if (dmg) for (let i = 0; i < dmg + 1; i++) b.tube('m', i % 2 ? COPPER : STEEL, 0, 0.07, 0.66 + i * 0.03, 0.68 + i * 0.03, 0.0555, n);
  b.shift = [-0.055, 0, 0];
  return [
   [-0.055, 0.07, -0.96],
   [0.0, 0.2, -0.18],
   [-0.11, -0.04, 0.018]
  ];
 },

 // Postman: fire extinguisher air, a length of sewer pipe, and a drum that hands over pipe bombs
 launcher(b) {
  const {dmg} = b.L,
   n = b.hi ? 22 : 10,
   R_ = '#a8241a';
  spades(b);
  b.rb('m', DARK, 0, 0.034, -0.006, 0.152, 0.024, 0.034, 0.006);
  b.part('trigger', [0, 0.03, 0.01]);
  b.pro(
   'm',
   BRIGHT,
   [
    [-0.02, 0.034, 0.004],
    [-0.008, 0.034],
    [-0.006, -0.004, 0.006],
    [-0.014, -0.012, 0.006],
    [-0.022, 0.0, 0.006]
   ],
   0.03,
   0.003
  );
  b.body();
  b.pro(
   'm',
   DARK,
   [
    [0.0, 0.022, 0.006],
    [0.36, 0.022, 0.006],
    [0.36, 0.05, 0.004],
    [0.0, 0.05, 0.004]
   ],
   0.07,
   0.005,
   {seg: 2}
  );
  // the drum with its bombs
  b.part('drum', [0, 0.105, -0.17]);
  b.lat(
   'm',
   STEEL,
   [
    [0.09, 0.0],
    [0.09, 0.088],
    [0.094, 0.094],
    [0.106, 0.094],
    [0.11, 0.088],
    [0.11, 0.03],
    [0.23, 0.03],
    [0.23, 0.088],
    [0.234, 0.094],
    [0.246, 0.094],
    [0.25, 0.088],
    [0.25, 0]
   ],
   0,
   0.105,
   {n}
  );
  b.body();
  b.part('rounds', [0, 0.105, -0.17]);
  for (let i = 0; i < 5; i++) {
   const t = (i * PI * 2) / 5 + PI / 2,
    x = cos(t) * 0.06,
    y = 0.105 + sin(t) * 0.06;
   b.lat(
    'm',
    i % 2 ? DARK : RUST,
    [
     [0.082, 0.0],
     [0.082, 0.02],
     [0.088, 0.025],
     [0.252, 0.025],
     [0.258, 0.02],
     [0.258, 0.0]
    ],
    x,
    y,
    {n: b.hi ? 14 : 7}
   );
   b.lat(
    'g',
    RED,
    [
     [0.076, 0],
     [0.076, 0.008],
     [0.082, 0.008]
    ],
    x,
    y,
    {n: 8}
   );
  }
  b.body();
  // barrel of ribbed pipe over the top chamber
  b.lat(
   'm',
   DARK,
   [
    [0.254, 0.03],
    [0.256, 0.05],
    [0.285, 0.05],
    [0.3, 0.044]
   ],
   0,
   0.165,
   {open: 1, n}
  );
  b.barrel('b', '#4d5a4a', 0, 0.165, 0.29, 0.72, 0.042, 0.034, 0.042, {n});
  for (let i = 0; i < (b.hi ? 6 : 3); i++) {
   const f = 0.35 + i * (b.hi ? 0.055 : 0.12);
   b.lat(
    'b',
    '#3c473a',
    [
     [f, 0.042],
     [f + 0.004, 0.0475],
     [f + 0.014, 0.0475],
     [f + 0.018, 0.042]
    ],
    0,
    0.165,
    {open: 1, n}
   );
  }
  b.lat(
   'm',
   BRIGHT,
   [
    [0.69, 0.042],
    [0.694, 0.052],
    [0.73, 0.052],
    [0.735, 0.047],
    [0.73, 0.036],
    [0.69, 0.034]
   ],
   0,
   0.165,
   {open: 1, n}
  );
  b.mark(8, YEL, -0.0432, 0.165, -0.64, 0.09, 0.05);
  // the red bottle under the barrel, hose and gauge
  b.lat(
   'b',
   R_,
   [
    [0.27, 0.0],
    [0.272, 0.026],
    [0.284, 0.037],
    [0.3, 0.04],
    [0.56, 0.04],
    [0.59, 0.034],
    [0.606, 0.018],
    [0.625, 0.015],
    [0.63, 0]
   ],
   0,
   0.07,
   {n}
  );
  b.mark(4, WHITE, -0.0412, 0.075, -0.44, 0.09, 0.05);
  b.tube('m', DARK, 0, 0.07, 0.33, 0.345, 0.0415, n);
  b.tube('m', DARK, 0, 0.07, 0.52, 0.535, 0.0415, n);
  b.rod(
   'r',
   BLACK,
   [
    [0, 0.07, -0.625],
    [0.03, 0.075, -0.66],
    [0.062, 0.11, -0.6],
    [0.066, 0.15, -0.42],
    [0.05, 0.165, -0.3]
   ],
   0.0085
  );
  for (const f of [0.345, 0.55]) b.rb('m', DARK, 0, 0.118, -f, 0.02, 0.05, 0.014, 0.003);
  b.lat(
   'm',
   BRASS,
   [
    [-0.012, 0],
    [-0.012, 0.02],
    [0.0, 0.022],
    [0.004, 0.02]
   ],
   -0.062,
   0.03,
   {z: -0.02, n: b.hi ? 18 : 9}
  );
  b.lat(
   'g',
   WHITE,
   [
    [-0.0135, 0],
    [-0.0125, 0.018]
   ],
   -0.062,
   0.03,
   {z: -0.02, n: 14, open: 1, flip: 1}
  );
  b.mark(11, BLACK, -0.062, 0.03, -0.0055, 0.034, 0.034, 4);
  // shield, one plate on each side
  for (const s of [-1, 1]) {
   b.ext(
    'b',
    s > 0 ? OLIVE : '#5a1f17',
    [
     [s * 0.11, -0.07, 0.012],
     [s * 0.235, -0.05, 0.03],
     [s * 0.24, 0.13, 0.03],
     [s * 0.17, 0.235, 0.03],
     [s * 0.075, 0.235, 0.01],
     [s * 0.07, 0.2, 0.01],
     [s * 0.11, 0.15, 0.01]
    ],
    0.262,
    0.271,
    0.003,
    {seg: 1}
   );
   b.rod(
    'm',
    DARK,
    [
     [s * 0.035, 0.035, -0.24],
     [s * 0.12, 0.02, -0.255],
     [s * 0.17, 0.02, -0.262]
    ],
    0.007,
    {raw: 1}
   );
  }
  b.mark(10, WHITE, 0.175, 0.05, -0.2715, 0.12, 0.1, 2).mark(0, WHITE, -0.175, 0.06, -0.2715, 0.09, 0.09, 2);
  // ladder sight for a round that drops
  for (const s of [-1, 1]) b.rb('m', DARK, s * 0.016, 0.25, -0.3, 0.003, 0.09, 0.006, 0.001);
  for (let i = 0; i < 4; i++) b.rb(i === 1 ? 'g' : 'm', i === 1 ? YEL : DARK, 0, 0.225 + i * 0.022, -0.3, 0.034, 0.0025, 0.004, 0.0008);
  b.rb('m', DARK, 0, 0.21, -0.3, 0.04, 0.014, 0.014, 0.002);
  b.lat(
   'm',
   DARK,
   [
    [-0.05, 0.034],
    [-0.045, 0.038],
    [0, 0.03],
    [0.045, 0.024]
   ],
   0,
   -0.045,
   {rx: PI / 2, z: -0.22, n: b.hi ? 18 : 8}
  );
  b.pin('m', STEEL, 0, -0.03, -0.22, 0.011, 0.09);
  for (const s of [-1, 1])
   b.pro(
    'm',
    DARK,
    [
     [0.19, -0.06, 0.008],
     [0.25, -0.06, 0.008],
     [0.26, 0.03, 0.004],
     [0.18, 0.03, 0.004]
    ],
    0.008,
    0.002,
    {x: s * 0.04}
   );
  if (dmg) b.tube('m', COPPER, 0, 0.165, 0.62, 0.65, 0.0475, n);
  b.shift = [-0.055, 0, 0];
  return [
   [-0.055, 0.165, -0.74],
   [0, 0.1, -0.1],
   [-0.11, -0.04, 0.018]
  ];
 },

 // Dinner Bell: the truck gun. Road sign shield, belt out of an oil tin, two spade handles
 mounted(b) {
  const {dmg, mag, rel} = b.L;
  spades(b);
  b.rb('m', DARK, 0, 0.034, -0.006, 0.152, 0.024, 0.034, 0.006);
  b.bolt(0.077, 0.034, -0.006, 0.007);
  b.pro(
   'b',
   OLIVE,
   [
    [0.024, -0.004, 0.008],
    [0.34, -0.004, 0.008],
    [0.36, 0.01, 0.006],
    [0.36, 0.09, 0.006],
    [0.024, 0.09, 0.006]
   ],
   0.112,
   0.007,
   {seg: 2}
  );
  if (b.hi)
   for (let i = 0; i < 6; i++)
    for (const s of [-1, 1]) {
     b.sph('m', BRIGHT, s * 0.0562, 0.012 + (i % 2) * 0.064, -0.05 - i * 0.052, 0.0062, 0.6, 1, 1);
    }
  b.rb('r', BLACK, 0.056, 0.05, -0.15, 0.005, 0.03, 0.1, 0.002);
  b.pro(
   'm',
   DARK,
   [
    [0.03, 0.03, 0.004],
    [0.34, 0.03, 0.004],
    [0.34, 0.04, 0.004],
    [0.03, 0.04, 0.004]
   ],
   0.12,
   0.002
  );
  b.mark(13, WHITE, -0.0572, 0.062, -0.28, 0.09, 0.07).mark(4, WHITE, 0.0572, 0.066, -0.27, 0.05, 0.04, 1).mark(7, BRIGHT, -0.0572, 0.014, -0.09, 0.05, 0.04);
  b.part('trigger', [0, 0.03, 0.01]);
  for (const s of [-1, 1])
   b.pro(
    'm',
    BRIGHT,
    [
     [-0.02, 0.034, 0.004],
     [-0.008, 0.034],
     [-0.006, -0.004, 0.006],
     [-0.014, -0.012, 0.006],
     [-0.022, 0.0, 0.006]
    ],
    0.02,
    0.003,
    {x: s * 0.018}
   );
  b.body();
  b.part('lid', [0, 0.092, -0.035]).pro(
   'b',
   OLIVE,
   [
    [0.03, 0.092],
    [0.31, 0.092],
    [0.306, 0.108, 0.01],
    [0.24, 0.122, 0.02],
    [0.08, 0.122, 0.02],
    [0.03, 0.112, 0.01]
   ],
   0.1,
   0.008,
   {seg: 2}
  );
  for (let i = 0; i < 5; i++) b.rb('m', DARK, 0, 0.123, -0.09 - i * 0.032, 0.07, 0.004, 0.012, 0.0015);
  b.rb('m', BRIGHT, 0, 0.112, -0.31, 0.03, 0.016, 0.01, 0.003);
  b.pin('m', STEEL, 0, 0.095, -0.036, 0.007, 0.108);
  b.rb('m', DARK, 0, 0.132, -0.06, 0.05, 0.016, 0.014, 0.002);
  for (const s of [-1, 1]) b.rb('m', DARK, s * 0.018, 0.144, -0.06, 0.01, 0.02, 0.01, 0.002);
  b.mark(8, WHITE, 0, 0.1256, -0.16, 0.06, 0.06, 0);
  b.body();
  b.part('bolt', [0.06, 0.06, -0.12]);
  b.rb('m', BRIGHT, 0.066, 0.05, -0.12, 0.022, 0.016, 0.02, 0.003);
  b.pin('m', BRIGHT, 0.085, 0.05, -0.12, 0.007, 0.03);
  b.sph('w', WOOD2, 0.108, 0.05, -0.12, 0.0165);
  b.body();
  // jacket with air holes, inner barrel, funnel
  b.barrel('b', BLUE, 0, 0.062, 0.35, 0.86, 0.0225, 0.0125, 0.02, {n: b.hi ? 20 : 8});
  for (let i = 0; i < 8; i += b.hi ? 1 : 2) b.tube('m', i === 5 ? RUST : DARK, 0, 0.062, 0.365 + i * 0.034, 0.381 + i * 0.034, 0.0475, b.hi ? 20 : 8);
  for (let i = 0; i < 8; i++) {
   const a = (i * PI) / 4;
   b.rb('m', DARK, cos(a) * 0.0445, 0.062 + sin(a) * 0.0445, -0.49, 0.017, 0.005, 0.27, 0.0015, 0, 0, a - PI / 2);
  }
  b.tube('m', STEEL, 0, 0.062, 0.35, 0.37, 0.054, b.hi ? 20 : 8);
  b.lat(
   'm',
   STEEL,
   [
    [0.62, 0.044],
    [0.632, 0.03],
    [0.64, 0.023]
   ],
   0,
   0.062,
   {open: 1, n: b.hi ? 20 : 8}
  );
  b.barrel('m', BRASS, 0, 0.062, 0.83, 0.885, 0.0275, 0.0165, 0.0375, {n: b.hi ? 22 : 9});
  b.tube('m', DARK, 0, 0.062, 0.815, 0.832, 0.0265, 6);
  wire(b, COPPER, 0, 0.062, 0.68, 0.72, 0.0232, 8);
  if (b.hi)
   for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2 + PI / 4;
    b.pin('m', BRIGHT, cos(a) * 0.047, 0.062 + sin(a) * 0.047, -0.36, 0.006, 0.02);
   }
  // the shield: halves of a road sign
  for (const s of [-1, 1]) {
   b.ext(
    'b',
    s > 0 ? '#5a1f17' : '#735a22',
    [
     [s * 0.062, -0.092, 0.012],
     [s * 0.215, -0.075, 0.03],
     [s * 0.222, 0.1, 0.03],
     [s * 0.15, 0.19, 0.03],
     [s * 0.03, 0.192, 0.01],
     [s * 0.03, 0.128, 0.01],
     [s * 0.062, 0.118, 0.01]
    ],
    0.346,
    0.355,
    0.003,
    {seg: 1}
   );
   for (const [x, y] of [
    [0.09, -0.07],
    [0.195, -0.055],
    [0.2, 0.09],
    [0.13, 0.17],
    [0.05, 0.17]
   ])
    b.lat(
     'm',
     BRIGHT,
     [
      [-0.346, 0.0],
      [-0.346, 0.009],
      [-0.341, 0.009],
      [-0.339, 0.006],
      [-0.339, 0]
     ]
      .map(([f, r]) => [-f - 0.007, r])
      .reverse(),
     s * x,
     y,
     {n: 8}
    );
   b.rb('m', DARK, s * 0.14, 0.03, -0.343, 0.15, 0.014, 0.01, 0.003, 0, 0, s * 0.5);
   b.rod(
    'm',
    DARK,
    [
     [s * 0.055, 0.03, -0.3],
     [s * 0.11, 0.01, -0.33],
     [s * 0.14, 0.0, -0.345]
    ],
    0.006,
    {raw: 1}
   );
  }
  b.mark(2, BLACK, 0.14, -0.035, -0.3445, 0.1, 0.06, 4)
   .mark(9, WHITE, -0.13, 0.05, -0.3558, 0.13, 0.13, 2)
   .mark(1, WHITE, 0.135, 0.05, -0.3558, 0.13, 0.13, 2)
   .mark(0, DARK, -0.13, 0.13, -0.3445, 0.05, 0.05, 4);
  if (b.hi)
   for (const [x, y] of [
    [-0.17, 0.11],
    [-0.12, -0.03],
    [0.18, 0.02]
   ])
    b.lat(
     'n',
     BLACK,
     [
      [0.3445, 0.007],
      [0.344, 0.0]
     ],
     x,
     y,
     {open: 1, flip: 1, n: 7}
    );
  // oil tin and belt
  b.part('box', [-0.14, 0.0, -0.14]);
  const h = 0.13 + mag * 0.02;
  b.rb('b', '#393a2a', -0.142, 0.062 - h / 2 + 0.005, -0.14, 0.112, h, 0.18, 0.012);
  b.rb('m', DARK, -0.142, 0.074, -0.14, 0.118, 0.012, 0.186, 0.004);
  for (const y of [-0.02, 0.03]) b.rb('b', OLIVE, -0.1985, y, -0.14, 0.003, 0.008, 0.17, 0.001);
  b.rb('m', BRIGHT, -0.2, 0.055, -0.14, 0.006, 0.03, 0.024, 0.002);
  b.ring('m', DARK, -0.142, 0.082, -0.14, 0.034, 0.004, 0, PI / 2, 0, PI);
  b.mark(14, RED, -0.2002, -0.0, -0.14, 0.08, 0.08).mark(5, WHITE, -0.2005, -0.0, -0.14, 0.05, 0.05);
  if (mag) for (let i = 0; i < mag; i++) b.rb('m', BRASS, -0.142, -0.02 - i * 0.03, -0.14, 0.116, 0.006, 0.184, 0.002);
  for (let i = 0; i < 9; i += b.hi ? 1 : 2) {
   const t = i / 8,
    x = -0.135 + t * 0.09,
    y = 0.084 + sin(t * PI) * 0.034,
    s = cos(t * PI) * 0.8;
   cart(b, x, y, 0.095, 0.1, 0.0088, i % 3 ? COPPER : RED);
   if (b.hi && i < 8) {
    b.rb('m', DARK, x + 0.0058, y + cos(t * PI) * 0.006, -0.125, 0.0125, 0.0035, 0.014, 0.001, 0, 0, s);
    b.rb('m', DARK, x + 0.0058, y + cos(t * PI) * 0.006, -0.152, 0.0125, 0.0035, 0.014, 0.001, 0, 0, s);
   }
  }
  if (rel)
   b.strip(
    'c',
    YEL,
    [
     [0.08, 0.085],
     [0.09, 0.12 + rel * 0.006],
     [0.19, 0.12 + rel * 0.006],
     [0.2, 0.085]
    ],
    0.02,
    0.004,
    -0.142
   );
  b.body();
  post(b, 0.4, 0.108, 0.03, 1);
  b.lat(
   'm',
   DARK,
   [
    [-0.05, 0.034],
    [-0.045, 0.038],
    [0, 0.03],
    [0.045, 0.024]
   ],
   0,
   -0.045,
   {rx: PI / 2, z: -0.22, n: b.hi ? 18 : 8}
  );
  b.pin('m', STEEL, 0, -0.03, -0.22, 0.011, 0.09);
  for (const s of [-1, 1])
   b.pro(
    'm',
    DARK,
    [
     [0.19, -0.06, 0.008],
     [0.25, -0.06, 0.008],
     [0.24, 0.012, 0.004],
     [0.2, 0.012, 0.004]
    ],
    0.007,
    0.002,
    {x: s * 0.034}
   );
  b.spring('m', BRIGHT, 0.03, -0.012, 0.05, 0.18, 0.008, 0.0015, 14);
  if (dmg) for (let i = 0; i < dmg * 2 + 1; i++) b.tube('m', i % 2 ? COPPER : STEEL, 0, 0.062, 0.735 + i * 0.012, 0.743 + i * 0.012, 0.0305, b.hi ? 16 : 7);
  if (rel > 1) {
   b.part('bolt').ring('g', YEL, 0.108, 0.05, -0.12, 0.018, 0.003, 0, PI / 2);
   b.body();
  }
  b.shift = [-0.055, 0, 0];
  return [
   [-0.055, 0.062, -0.9],
   [0.015, 0.07, -0.14],
   [-0.11, -0.04, 0.018]
  ];
 },

 // Last Innings: nails, chain and barbed wire on ash wood
 bat(b) {
  const d = b.L.dmg;
  b.lat(
   'w',
   WOOD,
   [
    [-0.09, 0.0],
    [-0.092, 0.02],
    [-0.088, 0.029],
    [-0.08, 0.031],
    [-0.073, 0.026],
    [-0.064, 0.0195],
    [0.0, 0.0185],
    [0.17, 0.0205],
    [0.26, 0.0265],
    [0.36, 0.041],
    [0.45, 0.052],
    [0.56, 0.0585],
    [0.61, 0.0565],
    [0.632, 0.048],
    [0.642, 0.034],
    [0.645, 0]
   ],
   0,
   0,
   {edge: 0, n: b.hi ? 22 : 9}
  );
  b.wrap(TAPE, 0, 0, -0.062, 0.12, 0.0215, b.hi ? 10 : 4);
  b.wrap(RED, 0, 0, 0.262, 0.31, 0.0315, 2);
  b.lat(
   'w',
   WOOD2,
   [
    [0.628, 0.043],
    [0.6455, 0.03],
    [0.6455, 0.018],
    [0.638, 0.0]
   ],
   0,
   0,
   {open: 1, n: b.hi ? 22 : 9}
  );
  if (b.hi)
   for (const [f, a] of [
    [0.4, 0.5],
    [0.42, 3.4]
   ])
    b.rod(
     'r',
     BLACK,
     [0, 1, 2, 3, 4].map(i => [cos(a + ((i % 2) - 0.5) * 0.12) * 0.0485, sin(a + ((i % 2) - 0.5) * 0.12) * 0.0485, -f - i * 0.018]),
     0.0012,
     {raw: 1}
    );
  const nail = (f, a, l = 0.055) => {
   const r = 0.054,
    x = cos(a),
    y = sin(a);
   b.lat(
    'm',
    BRIGHT,
    [
     [-0.004, 0.0],
     [-0.004, 0.0045],
     [l * 0.72, 0.0038],
     [l, 0.0004]
    ],
    x * r,
    y * r,
    {z: -f, rx: ((-y * PI) / 2) * 1.0, ry: 0, edge: 1, n: 6, ...aim(x, y)}
   );
   if (b.hi)
    b.lat(
     'n',
     RUST,
     [
      [-0.0, 0.0085],
      [0.0025, 0.0075]
     ],
     x * (r + 0.0008),
     y * (r + 0.0008),
     {z: -f, n: 8, ...aim(x, y)}
    );
  };
  for (const [f, a] of [
   [0.47, 1.35],
   [0.5, 3.3],
   [0.515, 5.3],
   [0.545, 0.35],
   [0.56, 2.3],
   [0.59, 1.5],
   [0.6, 4.4],
   [0.585, 3.6]
  ])
   nail(f, a);
  if (d > 1) for (let i = 0; i < 6; i++) nail(0.45 + i * 0.028, i * 2.1, 0.07);
  for (const f of [0.445, 0.572])
   b.lat(
    'm',
    STEEL,
    [
     [f, 0.0555],
     [f + 0.002, 0.0605],
     [f + 0.014, 0.0615],
     [f + 0.016, 0.057]
    ],
    0,
    0,
    {open: 1, n: b.hi ? 22 : 9}
   );
  b.bolt(0.0585, 0, -0.453, 0.0055);
  b.bolt(0.0595, 0, -0.58, 0.0055);
  if (b.hi) {
   const p = [];
   for (let i = 0; i <= 60; i++) {
    const a = (i / 12) * 2 * PI;
    p.push([cos(a) * 0.058, sin(a) * 0.058, -(0.475 + (i / 60) * 0.085)]);
   }
   b.rod('m', DARK, p, 0.0014, {raw: 1, n: 4});
   for (let i = 3; i < 58; i += 6)
    for (const s of [-1, 1])
     b.rod(
      'm',
      BRIGHT,
      [
       [p[i][0] * 0.98, p[i][1] * 0.98, p[i][2] - s * 0.005],
       [p[i][0] * 1.2, p[i][1] * 1.2, p[i][2] + s * 0.007]
      ],
      0.001,
      {raw: 1, n: 4}
     );
  }
  // chain hanging off the neck
  for (let i = 0; i < (b.hi ? 6 : 0); i++)
   b.ring('m', i % 2 ? STEEL : DARK, 0.0, -0.034 - i * 0.0155, -0.32 + (i % 2) * 0.0, 0.0095, 0.0024, 0, i % 2 ? PI / 2 : 0, 0);
  if (d)
   for (let i = 0; i < d; i++)
    b.lat(
     'm',
     BRASS,
     [
      [0.33 + i * 0.026, 0.037 + i * 0.004],
      [0.332 + i * 0.026, 0.0415 + i * 0.004],
      [0.344 + i * 0.026, 0.0435 + i * 0.004],
      [0.346 + i * 0.026, 0.04 + i * 0.004]
     ],
     0,
     0,
     {open: 1, n: b.hi ? 22 : 9}
    );
  if (d > 2)
   b.pro(
    'm',
    BRIGHT,
    Array.from({length: 40}, (_, i) => {
     const a = (i * PI) / 20 + (i % 2) * 0.09,
      q = i % 2 ? 0.088 : 0.1;
     return [0.53 + cos(a) * q, sin(a) * q];
    }),
    0.005,
    0.0012,
    {holes: [circ(0.53 + 0.074, 0, 0.007, 8), circ(0.53, 0.074, 0.007, 8), circ(0.53, -0.074, 0.007, 8)]}
   );
  b.mark(0, '#f0d0a0', -0.0545, 0.012, -0.415, 0.034, 0.034);
  return [[0, 0, -0.66], [0, 0, 0], null];
 },

 // Harvest: a blade ground from a leaf spring, teeth filed on its back
 machete(b) {
  const d = b.L.dmg;
  for (const s of [-1, 1])
   b.pro(
    'w',
    WOOD2,
    [
     [-0.088, -0.026, 0.012],
     [-0.06, -0.03, 0.02],
     [-0.01, -0.02, 0.03],
     [0.04, -0.024, 0.02],
     [0.076, -0.022, 0.006],
     [0.076, 0.02, 0.006],
     [0.03, 0.021, 0.02],
     [-0.05, 0.02, 0.02],
     [-0.084, 0.034, 0.01],
     [-0.098, 0.02, 0.012]
    ],
    0.017,
    0.009,
    {x: s * 0.0105, seg: 3}
   );
  b.pro(
   'm',
   STEEL,
   [
    [-0.09, -0.024, 0.01],
    [0.09, -0.02],
    [0.09, 0.018],
    [-0.086, 0.03, 0.008]
   ],
   0.005,
   0.001
  );
  b.wrap(CLOTH, 0, -0.001, -0.045, 0.03, 0.0235, 4, 1.05);
  b.wrap(RED, 0, -0.001, 0.034, 0.052, 0.0235, 1, 1.05);
  for (const f of [-0.068, 0.064]) {
   b.pin('m', BRASS, 0, 0.0, -f, 0.0075, 0.042);
   b.mark(14, DARK, -0.0212, 0, -f, 0.006, 0.006);
  }
  b.ring('m', DARK, 0, 0.012, 0.098, 0.012, 0.0024, 0, PI / 2);
  cord(b, RED, [
   [0, 0.0, 0.104],
   [0.004, -0.03, 0.112],
   [-0.004, -0.06, 0.106],
   [0.002, -0.09, 0.112]
  ]);
  b.pro(
   'm',
   BRASS,
   [
    [0.078, -0.05, 0.008],
    [0.09, -0.054, 0.006],
    [0.096, -0.02],
    [0.096, 0.026],
    [0.09, 0.05, 0.006],
    [0.078, 0.046, 0.008]
   ],
   0.022,
   0.004,
   {seg: 2}
  );
  b.bolt(0.0112, 0.036, -0.087, 0.005);
  b.bolt(0.0112, -0.04, -0.087, 0.005);
  // blade: thick back, thin edge
  const back = [
   [0.545, 0.076, 0.004],
   [0.525, 0.052, 0.01],
   [0.47, 0.04, 0.02],
   [0.44, 0.024, 0.01]
  ];
  for (let i = 0; i < 9; i++) back.push([0.425 - i * 0.021, 0.023], [0.417 - i * 0.021, 0.0315], [0.413 - i * 0.021, 0.023]);
  back.push([0.2, 0.024], [0.092, 0.022]);
  const edge = [
    [0.092, -0.024],
    [0.25, -0.038, 0.05],
    [0.42, -0.066, 0.05],
    [0.505, -0.056, 0.04],
    [0.548, 0.0, 0.03]
   ],
   fz = (f, u) => {
    const lo =
     f < 0.25
      ? lerp(-0.024, -0.038, (f - 0.09) / 0.16)
      : f < 0.42
        ? lerp(-0.038, -0.066, (f - 0.25) / 0.17)
        : f < 0.505
          ? lerp(-0.066, -0.056, (f - 0.42) / 0.085)
          : lerp(-0.056, 0.02, (f - 0.505) / 0.045);
    return u - lo;
   };
  b.pro('m', STEEL, [...edge, ...back], 0.0115, 0.0012, {
   wf: (f, u) => clamp(0.12 + fz(f, u) * 32, 0.12, 1),
   holes: [circ(0.5, 0.012, 0.0085, 12), circ(0.468, -0.006, 0.0055, 10)]
  });
  const low = edge.map(([f, u, r]) => [f, u + 0.0005, r]);
  b.pro('m', BRIGHT, [...low, [0.538, -0.002], [0.496, -0.042, 0.04], [0.418, -0.05, 0.05], [0.25, -0.024, 0.05], [0.1, -0.011]], 0.0072, 0.001, {
   wf: (f, u) => clamp(0.1 + fz(f, u) * 62, 0.1, 1.15),
   edge: 1
  });
  for (const s of [-1, 1])
   b.pro(
    'b',
    DARK,
    [
     [0.12, 0.008, 0.004],
     [0.4, 0.01, 0.006],
     [0.4, 0.017, 0.004],
     [0.12, 0.016, 0.004]
    ],
    0.0014,
    0.0004,
    {x: s * 0.0058}
   );
  b.mark(0, BRIGHT, -0.0066, -0.012, -0.17, 0.05, 0.036)
   .mark(7, BRIGHT, -0.0066, 0.0, -0.35, 0.07, 0.05)
   .mark(7, BRIGHT, 0.0066, -0.01, -0.3, 0.08, 0.05, 1)
   .mark(12, RUST, 0.0066, 0.005, -0.13, 0.05, 0.05, 1)
   .mark(8, '#7a1c14', -0.0066, -0.02, -0.27, 0.06, 0.03);
  if (d) for (let i = 0; i < d; i++) b.rb('m', BRASS, 0, 0.012, -0.115 - i * 0.03, 0.0165, 0.032, 0.01, 0.002);
  if (d > 1)
   for (let i = 0; i < 5; i++)
    b.pro(
     'm',
     BRIGHT,
     [
      [0.21 + i * 0.045, 0.022],
      [0.235 + i * 0.045, 0.022],
      [0.216 + i * 0.045, 0.046]
     ],
     0.006,
     0.001,
     {edge: 1}
    );
  return [[0, 0, -0.56], [0, 0, 0], null];
 },

 // Uncle: the pipe wrench that started the truck once and never left
 wrench(b) {
  const d = b.L.dmg;
  b.pro(
   'b',
   '#93261a',
   [
    [-0.09, -0.02, 0.012],
    [-0.076, -0.031, 0.012],
    [-0.04, -0.028, 0.02],
    [0.1, -0.019, 0.05],
    [0.28, -0.022, 0.006],
    [0.28, 0.024, 0.006],
    [0.1, 0.019, 0.05],
    [-0.04, 0.028, 0.02],
    [-0.076, 0.031, 0.012],
    [-0.09, 0.02, 0.012]
   ],
   0.03,
   0.008,
   {seg: 2, holes: [[...circ(-0.066, 0, 0.0115, 12)]], keep: 0}
  );
  for (const s of [-1, 1])
   b.pro(
    'b',
    '#651a11',
    [
     [0.11, -0.0095, 0.008],
     [0.255, -0.011, 0.008],
     [0.255, 0.012, 0.008],
     [0.11, 0.0095, 0.008]
    ],
    0.003,
    0.001,
    {x: s * 0.0145}
   );
  b.mark(13, WHITE, -0.0168, 0.0, -0.18, 0.1, 0.036).mark(6, WHITE, 0.0168, 0.0, -0.18, 0.09, 0.034, 1);
  b.wrap(BLACK, 0, 0, -0.045, 0.07, 0.0265, 6, 1.12, 'r');
  b.wrap(TAPE, 0, 0, 0.074, 0.096, 0.0215, 1, 1.05);
  b.ring('m', DARK, 0, 0.0, 0.084, 0.015, 0.0024, 0, PI / 2);
  cord(b, TAPE, [
   [0, 0.0, 0.098],
   [-0.004, -0.03, 0.106],
   [0.004, -0.06, 0.1]
  ]);
  // fixed jaw, housing, screw and sliding hook
  b.pro(
   'm',
   STEEL,
   [
    [0.268, -0.032, 0.008],
    [0.34, -0.034, 0.006],
    [0.352, -0.03],
    [0.352, 0.046, 0.003],
    [0.268, 0.05, 0.006]
   ],
   0.042,
   0.006,
   {
    seg: 2,
    holes: [
     [
      [0.292, -0.014, 0.006],
      [0.328, -0.014, 0.006],
      [0.328, 0.02, 0.006],
      [0.292, 0.02, 0.006]
     ]
    ]
   }
  );
  b.pro(
   'm',
   DARK,
   [
    [0.35, -0.036, 0.004],
    [0.374, -0.032, 0.006],
    [0.374, 0.05, 0.004],
    [0.35, 0.052, 0.004]
   ],
   0.035,
   0.003
  );
  b.pro(
   'm',
   STEEL,
   [
    [0.245, 0.05, 0.006],
    [0.38, 0.05],
    [0.4, 0.07, 0.01],
    [0.43, 0.03, 0.03],
    [0.44, -0.02, 0.014],
    [0.468, -0.026, 0.01],
    [0.476, 0.05, 0.04],
    [0.44, 0.102, 0.03],
    [0.38, 0.098, 0.02],
    [0.245, 0.076, 0.008]
   ],
   0.032,
   0.006,
   {seg: 2}
  );
  for (let i = 0; i < 7; i++) {
   b.pro(
    'm',
    BRIGHT,
    [
     [0.372, -0.028 + i * 0.0105],
     [0.381, -0.0225 + i * 0.0105],
     [0.372, -0.019 + i * 0.0105]
    ],
    0.033,
    0.0008,
    {edge: 1}
   );
   b.pro(
    'm',
    BRIGHT,
    [
     [0.442, -0.016 + i * 0.0098],
     [0.431, -0.011 + i * 0.0098],
     [0.442, -0.007 + i * 0.0098]
    ],
    0.03,
    0.0008,
    {edge: 1}
   );
  }
  b.lat(
   'q',
   BRASS,
   [
    [-0.0165, 0.022],
    [-0.014, 0.026],
    [0.014, 0.026],
    [0.0165, 0.022]
   ],
   0,
   0.034,
   {rx: PI / 2, z: -0.31, y: 0.002, n: b.hi ? 20 : 9}
  );
  if (b.hi) for (let i = 0; i < 8; i++) b.rb('m', DARK, 0, 0.062, -0.25 - i * 0.0145, 0.0335, 0.0032, 0.004, 0.0008);
  b.spring('m', BRIGHT, 0, 0.041, 0.27, 0.292, 0.0065, 0.0013, 5);
  b.bolt(0.0215, -0.02, -0.31, 0.0085);
  b.pin('m', BRIGHT, 0, 0.038, -0.28, 0.0045, 0.046);
  b.mark(7, BRIGHT, -0.0168, 0.08, -0.33, 0.09, 0.04).mark(12, RUST, 0.0168, 0.076, -0.38, 0.05, 0.03, 1);
  if (d) {
   b.rb('m', DARK, 0, -0.045, -0.31, 0.046, 0.026, 0.07, 0.006);
   b.bolt(0.0235, -0.045, -0.29, 0.006);
   b.bolt(0.0235, -0.045, -0.33, 0.006);
  }
  if (d > 1) {
   for (let i = 0; i < 3; i++)
    b.lat(
     'm',
     BRIGHT,
     [
      [0, 0.009],
      [0.034, 0.0005]
     ],
     0,
     -0.056,
     {rx: -PI / 2, z: -0.288 - i * 0.022, edge: 1, n: 6}
    );
  }
  if (d > 2) wire(b, COPPER, 0, 0, 0.2, 0.25, 0.0245, 7);
  return [[0, 0.05, -0.47], [0, 0, 0], null];
 },

 molotov(b) {
  const g = '#1e5230';
  b.lat(
   'g',
   g,
   [
    [-0.095, 0.0],
    [-0.09, 0.03],
    [-0.095, 0.043],
    [-0.09, 0.048],
    [0.045, 0.048],
    [0.062, 0.044],
    [0.082, 0.03],
    [0.096, 0.02],
    [0.14, 0.0185],
    [0.142, 0.0215],
    [0.151, 0.0215],
    [0.153, 0.018],
    [0.153, 0.0]
   ],
   0,
   0,
   {rx: PI / 2, edge: 0, n: b.hi ? 22 : 10, rough: 0.12, metal: 0.1}
  );
  b.lat(
   'r',
   '#123a1c',
   [
    [-0.0965, 0.0],
    [-0.0965, 0.041]
   ],
   0,
   0,
   {rx: PI / 2, open: 1}
  );
  if (b.hi)
   for (let i = 0; i < 18; i++) {
    const a = (i * PI) / 9;
    b.rb('g', g, cos(a) * 0.0475, -0.086, sin(a) * 0.0475, 0.003, 0.009, 0.004, 0.001, 0, -a);
   }
  b.lat(
   'c',
   CLOTH,
   [
    [-0.052, 0.0486],
    [-0.052, 0.0498],
    [0.018, 0.0498],
    [0.018, 0.0486]
   ],
   0,
   0,
   {rx: PI / 2, open: 1, n: b.hi ? 22 : 10}
  );
  for (const y of [-0.044, 0.01])
   b.lat(
    'g',
    RED,
    [
     [y, 0.0502],
     [y + 0.007, 0.0502]
    ],
    0,
    0,
    {rx: PI / 2, open: 1, n: b.hi ? 22 : 10}
   );
  b.mark(5, RED, 0, -0.012, 0.0506, 0.05, 0.05, 4).mark(2, RED, -0.0506, -0.012, 0, 0.036, 0.036).mark(5, RED, 0.0506, -0.012, 0, 0.045, 0.045, 1);
  wire(b, COPPER, 0, 0, 0.1, 0.112, 0.0205, 4);
  b.lat(
   'c',
   CLOTH,
   [
    [0.146, 0.017],
    [0.158, 0.0215],
    [0.17, 0.029],
    [0.182, 0.024],
    [0.184, 0.0]
   ],
   0,
   0,
   {rx: PI / 2, edge: 0, n: 9}
  );
  b.strip(
   'c',
   CLOTH,
   [
    [0.01, 0.17],
    [0.03, 0.182],
    [0.05, 0.168],
    [0.058, 0.13],
    [0.054, 0.095]
   ],
   0.024,
   0.0035,
   0.002,
   {ry: 0.7}
  );
  b.strip(
   'c',
   '#b8a880',
   [
    [-0.008, 0.176],
    [-0.024, 0.196],
    [-0.03, 0.212]
   ],
   0.018,
   0.004
  );
  b.strip(
   'c',
   CLOTH,
   [
    [0.004, 0.172],
    [0.008, 0.196],
    [-0.002, 0.216]
   ],
   0.02,
   0.004,
   0,
   {ry: 1.2}
  );
  cord(
   b,
   TAPE,
   [
    [0.02, 0.118, 0.0],
    [0.0, 0.116, 0.021],
    [-0.021, 0.118, 0],
    [0, 0.12, -0.021],
    [0.022, 0.117, 0.004],
    [0.034, 0.095, 0.008]
   ],
   0.0022
  );
  b.sph('x', '#ff8a1e', -0.018, 0.214, 0.022, 0.012, 0.7, 1.7, 0.7);
  b.sph('x', '#ffd050', 0.0, 0.216, 0.004, 0.0085, 1, 1.7, 1);
  b.sph('x', '#ff5a14', 0.004, 0.232, 0.012, 0.005, 0.8, 1.8, 0.8);
  return [[0, 0.2, 0], [0, 0, 0], null];
 },

 pipebomb(b) {
  b.cy('m', STEEL, 0, 0, 0, 0.038, 0.038, 0.2, b.hi ? 20 : 9);
  for (const s of [-1, 1]) {
   b.lat(
    'n',
    RUST,
    [
     [-0.018, 0.043],
     [-0.014, 0.047],
     [0.01, 0.047],
     [0.018, 0.04],
     [0.018, 0.018],
     [0.026, 0.018],
     [0.026, 0]
    ],
    0,
    s * 0.106,
    {rx: (s * PI) / 2, n: b.hi ? 8 : 8}
   );
   if (b.hi) for (let i = 0; i < 3; i++) b.cy('m', BRIGHT, 0, s * (0.074 - i * 0.005), 0, 0.0395, 0.0395, 0.003, 20);
  }
  for (const y of [0.046, -0.052])
   b.lat(
    'r',
    BLACK,
    [
     [y - 0.014, 0.0385],
     [y - 0.013, 0.0415],
     [y + 0.013, 0.0415],
     [y + 0.014, 0.0385]
    ],
    0,
    0,
    {rx: PI / 2, open: 1, n: b.hi ? 20 : 9}
   );
  b.rb('b', '#b3271b', 0, -0.006, 0.049, 0.054, 0.066, 0.028, 0.005);
  b.rb('r', BLACK, -0.006, -0.02, 0.0635, 0.034, 0.018, 0.003, 0.001);
  b.mark(1, GREENLIT, -0.006, -0.02, 0.0655, 0.022, 0.018, 4);
  b.box('x', '#ff2a10', 0.014, 0.012, 0.0645, 0.009, 0.009, 0.005);
  b.cy('m', BRIGHT, -0.012, 0.012, 0.066, 0.005, 0.005, 0.01, 8, PI / 2);
  for (const [c, x] of [
   [YEL, -0.021],
   ['#2f86c8', 0.019],
   [RED, 0.006]
  ])
   b.rod(
    'r',
    c,
    [
     [x, 0.024, 0.05],
     [x * 1.2, 0.05, 0.056],
     [x * 1.4, 0.074, 0.05],
     [x * 1.1, 0.094, 0.046],
     [x * 0.6, 0.12, 0.03],
     [x * 0.3, 0.132, 0.008]
    ],
    0.0026
   );
  for (let i = 0; i < (b.hi ? 18 : 0); i++) {
   const a = (i * PI) / 9;
   b.sph('m', i % 3 ? BRIGHT : RUST, cos(a) * 0.0425, -0.076, sin(a) * 0.0425, 0.0042);
  }
  b.wrap(TAPE, 0, 0, -0.052, -0.03, 0.0435, 1, 1, 'c', {rx: PI / 2, tail: 0});
  b.wrap(TAPE, 0, 0, 0.03, 0.05, 0.0435, 1, 1, 'c', {rx: PI / 2, tail: 0});
  cord(
   b,
   CLOTH,
   [
    [0, 0.13, 0],
    [0.006, 0.15, 0.004],
    [0.026, 0.162, 0.004],
    [0.044, 0.15, 0.0],
    [0.058, 0.148, -0.002]
   ],
   0.0036
  );
  b.sph('x', '#ffb030', 0.062, 0.149, -0.002, 0.008);
  b.mark(8, WHITE, -0.0385, 0.0, 0.0, 0.04, 0.06);
  return [[0, 0.17, 0], [0, 0, 0], null];
 }
};
Object.assign(GUNS, {
 // Whisper: a crossbow bent from a leaf spring, wound back with a door handle
 crossbow(b) {
  const {dmg, rel} = b.L,
   U = 0.052;
  b.pro(
   'w',
   WOOD,
   [
    [-0.07, -0.108, 0.014],
    [-0.022, -0.11, 0.016],
    [0.012, -0.034, 0.02],
    [0.06, -0.006, 0.02],
    [0.36, 0.004, 0.02],
    [0.392, 0.014, 0.008],
    [0.392, 0.044, 0.004],
    [-0.03, 0.044, 0.01],
    [-0.1, 0.03, 0.04],
    [-0.27, 0.036, 0.014],
    [-0.29, 0.02, 0.01],
    [-0.286, -0.082, 0.012],
    [-0.262, -0.09, 0.016],
    [-0.15, -0.03, 0.05],
    [-0.09, -0.02, 0.02]
   ],
   0.044,
   0.015,
   {dep: 0.017, seg: 3, holes: []}
  );
  b.pro(
   'r',
   BLACK,
   [
    [-0.286, -0.088, 0.008],
    [-0.304, -0.08, 0.01],
    [-0.308, 0.02, 0.012],
    [-0.286, 0.034, 0.006]
   ],
   0.046,
   0.006,
   {seg: 2}
  );
  b.wrap(CLOTH, 0, -0.004, -0.13, -0.085, 0.027, 3, 1.2);
  b.pro(
   'm',
   DARK,
   [
    [0.0, 0.042],
    [0.4, 0.042],
    [0.4, 0.05, 0.003],
    [0.0, 0.05, 0.003]
   ],
   0.034,
   0.0025
  );
  for (const s of [-1, 1])
   b.pro(
    'm',
    STEEL,
    [
     [0.03, 0.049],
     [0.392, 0.049],
     [0.388, 0.055, 0.002],
     [0.03, 0.055, 0.002]
    ],
    0.0075,
    0.001,
    {x: s * 0.0085}
   );
  b.pro(
   'm',
   STEEL,
   [
    [-0.036, 0.04],
    [0.05, 0.04],
    [0.05, 0.066, 0.006],
    [0.03, 0.076, 0.008],
    [-0.03, 0.076, 0.008]
   ],
   0.04,
   0.005,
   {seg: 2}
  );
  b.pin('m', BRIGHT, 0, 0.058, -0.03, 0.005, 0.05);
  b.pin('m', BRASS, 0, 0.05, 0.015, 0.004, 0.05);
  // the spring: three leaves, bolted through a clamp
  for (const [k, L] of [
   [0, 0.34],
   [1, 0.23],
   [2, 0.13]
  ])
   for (const s of [-1, 1])
    b.rod(
     'm',
     k ? STEEL : RUST,
     Array.from({length: 7}, (_, i) => {
      const t = i / 6;
      return [s * L * t, 0.03 - k * 0.009, -(0.378 - 0.1 * t * t * (L / 0.34) - k * 0.002)];
     }),
     0,
     {
      flat: 1,
      sec: [
       [-0.004, -0.0135],
       [0.004, -0.0135],
       [0.004, 0.0135],
       [-0.004, 0.0135]
      ].map(([x, y]) => [x, y])
     }
    );
  b.pro(
   'm',
   DARK,
   [
    [0.35, -0.004, 0.006],
    [0.4, -0.004, 0.006],
    [0.41, 0.04, 0.006],
    [0.35, 0.044, 0.004]
   ],
   0.062,
   0.006
  );
  for (const s of [-1, 1]) for (const f of [0.362, 0.392]) b.bolt(0.031, 0.02, -f, 0.006, s);
  for (const s of [-1, 1]) b.wrap('#3a2a1c', s * 0.33, 0.03, 0.276, 0.296, 0.013, 2, 1.4);
  b.ring('m', DARK, 0, 0.018, -0.44, 0.04, 0.0055, PI / 2, 0, 0, PI * 2, 16);
  b.rb('m', DARK, 0, 0.018, -0.405, 0.03, 0.014, 0.024, 0.003);
  // winder: a window crank on the side
  b.cy('m', STEEL, 0.03, 0.02, 0.02, 0.022, 0.022, 0.02, b.hi ? 16 : 8, 0, 0, PI / 2);
  b.rod(
   'm',
   BRIGHT,
   [
    [0.04, 0.02, 0.02],
    [0.05, 0.02, 0.02],
    [0.055, -0.02, 0.04],
    [0.056, -0.046, 0.052]
   ],
   0.006
  );
  b.sph('r', BLACK, 0.066, -0.048, 0.053, 0.013, 1.4, 1, 1);
  for (const s of [-1, 1])
   b.rod(
    'o',
    TAPE,
    [
     [s * 0.018, 0.056, 0.02],
     [s * 0.016, 0.058, -0.04]
    ],
    0.002,
    {raw: 1}
   );
  guard(
   b,
   [
    [0.066, -0.002],
    [0.066, -0.026],
    [0.05, -0.04],
    [0.026, -0.042],
    [0.006, -0.034]
   ],
   0.012,
   BRASS
  );
  trig(b, 0.032, 0.0, BRIGHT, 1);
  notch(b, -0.012, 0.078, 1);
  post(b, 0.386, 0.05, 0.026);
  b.mark(2, '#e0b483', -0.0226, 0.012, -0.2, 0.07, 0.035);
  const N = [
   [-0.335, 0.032, -0.283],
   [-0.012, 0.056, -0.045],
   [0.012, 0.056, -0.045],
   [0.335, 0.032, -0.283]
  ];
  b.part('cocked', [0, 0, 0]).rod('o', '#cfc6ad', N, 0.0034, {raw: 1, n: b.hi ? 6 : 4});
  b.body();
  b.part('slack', [0, 0, 0]).rod('o', '#cfc6ad', [N[0], [0, 0.05, -0.288], N[3]], 0.0034, {raw: 1, n: b.hi ? 6 : 4});
  b.body();
  b.part('bolt', [0, 0.063, -0.05]);
  b.tube('w', '#9a7a4a', 0, 0.063, 0.05, 0.4, 0.0048, b.hi ? 8 : 5);
  b.lat(
   'm',
   BRIGHT,
   [
    [0.4, 0.0055],
    [0.404, 0.011],
    [0.44, 0]
   ],
   0,
   0.063,
   {n: 4}
  );
  for (let i = 0; i < 3; i++) {
   const a = PI / 2 + (i * PI * 2) / 3;
   b.rb('c', i ? YEL : RED, cos(a) * 0.011, 0.063 + sin(a) * 0.011, -0.085, 0.0016, 0.016, 0.06, 0.0005, 0, 0, a - PI / 2);
  }
  b.body();
  if (rel) spare(b, -0.03, 0.004, 0.14, 2 + rel, f => b.tube('w', '#9a7a4a', 0, 0, 0, 0.16, 0.0045, 6, 0.0045, {rx: PI / 2, x: -0.037, y: -0.09, z: -f}), 0.02);
  if (dmg)
   for (let i = 0; i < dmg; i++)
    b.pro(
     'm',
     BRASS,
     [
      [0.33 - i * 0.02, 0.02],
      [0.34 - i * 0.02, 0.02],
      [0.34 - i * 0.02, 0.05],
      [0.33 - i * 0.02, 0.05]
     ],
     0.048,
     0.002
    );
  return [
   [0, 0.063, -0.47],
   [0.04, 0.06, -0.05],
   [0, -0.002, -0.24]
  ];
 },
 // Morning Star: a fat signal pistol
 flaregun(b) {
  const {dmg} = b.L,
   U = 0.06,
   O = '#d1521c';
  b.pro(
   'r',
   '#1d1b1a',
   [
    [-0.064, -0.1, 0.014],
    [-0.014, -0.104, 0.016],
    [0.018, -0.02, 0.012],
    [0.012, 0.022],
    [-0.05, 0.03, 0.012],
    [-0.05, -0.02, 0.016]
   ],
   0.034,
   0.013,
   {seg: 3, dep: 0.014}
  );
  b.ring('m', BRASS, 0, -0.112, 0.036, 0.012, 0.0025, 0, PI / 2, 0);
  cord(
   b,
   TAPE,
   [
    [0, -0.118, 0.036],
    [0.014, -0.16, 0.03],
    [-0.006, -0.19, 0.045],
    [-0.012, -0.15, 0.05],
    [0, -0.122, 0.04]
   ],
   0.0026
  );
  b.pro(
   'm',
   BRASS,
   [
    [-0.05, 0.012],
    [0.05, 0.004],
    [0.05, 0.03, 0.004],
    [-0.005, 0.09, 0.012],
    [-0.035, 0.088, 0.012],
    [-0.056, 0.04, 0.01]
   ],
   0.038,
   0.006,
   {seg: 2}
  );
  b.screw(0.0195, 0.03, 0.0, 0.0055);
  b.screw(0.0195, 0.064, 0.018, 0.004);
  b.pro(
   'm',
   DARK,
   [
    [-0.05, 0.06, 0.004],
    [-0.036, 0.062, 0.004],
    [-0.044, 0.1, 0.006],
    [-0.066, 0.104, 0.006],
    [-0.064, 0.094, 0.004]
   ],
   0.012,
   0.003
  );
  guard(
   b,
   [
    [0.058, 0.006],
    [0.056, -0.026],
    [0.04, -0.038],
    [0.018, -0.034]
   ],
   0.012,
   BRASS
  );
  trig(b, 0.026, 0.0, DARK, 1);
  b.part('barrels', [0, 0.016, -0.05]);
  b.lat(
   'g',
   O,
   [
    [0.0, 0.027],
    [0.004, 0.0295],
    [0.05, 0.0295],
    [0.055, 0.026],
    [0.17, 0.0245],
    [0.175, 0.0285],
    [0.2, 0.0295],
    [0.2, 0.0205],
    [0.12, 0.0205]
   ],
   0,
   U,
   {n: b.hi ? 22 : 9, open: 1}
  );
  b.lat(
   'm',
   BRASS,
   [
    [0.09, 0.0275],
    [0.092, 0.029],
    [0.104, 0.029],
    [0.106, 0.0275]
   ],
   0,
   U,
   {n: b.hi ? 20 : 8}
  );
  b.pro(
   'm',
   DARK,
   [
    [0.045, 0.012],
    [0.07, 0.012],
    [0.075, 0.034],
    [0.045, 0.034]
   ],
   0.024,
   0.003
  );
  b.pin('m', BRIGHT, 0, 0.016, -0.05, 0.0055, 0.036);
  post(b, 0.185, U + 0.026, 0.012);
  b.lat(
   'g',
   RED,
   [
    [-0.001, 0],
    [-0.001, 0.019],
    [0.003, 0.021]
   ],
   0,
   U,
   {n: 14}
  );
  b.mark(9, WHITE, -0.0262, U, -0.13, 0.05, 0.026).mark(9, WHITE, 0.0262, U, -0.13, 0.05, 0.026, 1);
  b.body();
  if (dmg) wire(b, COPPER, 0, U, 0.14, 0.16, 0.0262, 4);
  return [[0, U, -0.225], [0, 0.09, 0.02], null];
 },
 // Last Word: a heavy gun from a fallen helicopter, with a drum and a carrying handle
 lmg(b) {
  const {dmg, mag, rel} = b.L,
   U = 0.05;
  b.pro(
   'r',
   BLACK,
   [
    [-0.056, -0.112, 0.012],
    [-0.012, -0.112, 0.012],
    [0.012, -0.03, 0.014],
    [0.008, 0.01],
    [-0.046, 0.01],
    [-0.042, -0.02, 0.014]
   ],
   0.037,
   0.013,
   {seg: 2}
  );
  b.pro(
   'b',
   OLIVE,
   [
    [-0.07, 0.0, 0.006],
    [0.24, -0.002, 0.006],
    [0.25, 0.03, 0.006],
    [0.25, 0.076, 0.006],
    [-0.07, 0.08, 0.006]
   ],
   0.062,
   0.006,
   {seg: 2}
  );
  b.pro(
   'm',
   DARK,
   [
    [-0.05, 0.076],
    [0.19, 0.074],
    [0.18, 0.096, 0.01],
    [-0.03, 0.1, 0.012]
   ],
   0.054,
   0.006,
   {seg: 2}
  );
  for (let i = 0; i < 5; i++) b.rb('r', BLACK, 0.031, 0.056, -0.02 - i * 0.03, 0.004, 0.012, 0.02, 0.002);
  for (const f of [-0.05, 0.05, 0.15, 0.225]) for (const u of [0.012, 0.066]) b.bolt(0.031, u, -f, 0.0052);
  b.mark(8, WHITE, -0.0318, 0.04, -0.09, 0.08, 0.04).mark(3, YEL, 0.0318, 0.02, -0.18, 0.035, 0.03, 1);
  for (const s of [-1, 1])
   b.rod(
    'm',
    STEEL,
    [
     [s * 0.022, 0.06, 0.06],
     [s * 0.022, 0.056, 0.2],
     [s * 0.022, 0.03, 0.29]
    ],
    0.0085,
    {raw: 1}
   );
  b.pro(
   'r',
   BLACK,
   [
    [-0.276, -0.07, 0.012],
    [-0.3, -0.066, 0.014],
    [-0.304, 0.07, 0.014],
    [-0.276, 0.074, 0.012]
   ],
   0.05,
   0.008,
   {seg: 2}
  );
  b.wrap(CLOTH, 0, 0.057, -0.2, -0.12, 0.03, 5, 0.62);
  b.part('bolt', [0, 0.05, -0.1]);
  b.rod(
   'm',
   BRIGHT,
   [
    [0.03, 0.052, -0.1],
    [0.05, 0.052, -0.1],
    [0.062, 0.056, -0.096]
   ],
   0.0055
  );
  b.sph('q', DARK, 0.066, 0.057, -0.095, 0.0095);
  b.body();
  guard(b, [
   [0.064, 0.0],
   [0.063, -0.024],
   [0.048, -0.036],
   [0.026, -0.037],
   [0.008, -0.03]
  ]);
  trig(b, 0.032, 0.0);
  // barrel in a pierced jacket, two legs folded back
  b.barrel('m', STEEL, 0, U, 0.25, 0.5, 0.027, 0.0145);
  if (b.hi)
   for (let r = 0; r < 7; r++)
    for (let i = 0; i < 6; i++) {
     const a = ((i + (r % 2) * 0.5) * PI) / 3;
     b.rb('r', BLACK, cos(a) * 0.0268, U + sin(a) * 0.0268, -0.275 - r * 0.031, 0.002, 0.011, 0.017, 0.001, 0, 0, a);
    }
  b.barrel('b', BLUE, 0, U, 0.5, 0.6, 0.0145, 0.008);
  b.lat(
   'm',
   DARK,
   [
    [0.6, 0.0145],
    [0.604, 0.019],
    [0.62, 0.021],
    [0.66, 0.0275],
    [0.66, 0.021],
    [0.63, 0.012]
   ],
   0,
   U,
   {n: b.hi ? 18 : 8, open: 1}
  );
  post(b, 0.52, U + 0.012, 0.03, 1);
  notch(b, 0.17, 0.098, 1.1);
  for (const s of [-1, 1]) {
   b.rod(
    'm',
    DARK,
    [
     [s * 0.012, 0.022, -0.5],
     [s * 0.026, 0.004, -0.46],
     [s * 0.03, -0.002, -0.3]
    ],
    0.006,
    {raw: 1}
   );
   b.rb('r', BLACK, s * 0.03, -0.002, -0.29, 0.016, 0.018, 0.022, 0.004);
  }
  b.pro(
   'm',
   DARK,
   [
    [0.49, 0.016],
    [0.512, 0.016],
    [0.512, 0.08, 0.004],
    [0.49, 0.08, 0.004]
   ],
   0.05,
   0.008
  );
  b.rod(
   'm',
   DARK,
   [
    [-0.02, 0.088, -0.17],
    [-0.06, 0.112, -0.165],
    [-0.066, 0.114, -0.12],
    [-0.066, 0.114, -0.06],
    [-0.022, 0.09, -0.05]
   ],
   0.006
  );
  b.wrap(TAPE, -0.066, 0.114, 0.07, 0.155, 0.0125, 6, 1, 'r', {tail: 0});
  b.pro(
   'w',
   WOOD2,
   [
    [0.26, -0.012, 0.012],
    [0.36, -0.014, 0.014],
    [0.36, 0.012, 0.006],
    [0.26, 0.014, 0.006]
   ],
   0.046,
   0.012,
   {seg: 2}
  );
  b.wrap(BLACK, 0, 0.0, 0.275, 0.345, 0.026, 5, 0.7, 'r');
  b.part('mag', [0, -0.02, -0.1]);
  const D = 0.072 + mag * 0.006;
  b.cy('m', DARK, 0, -0.07, -0.1, D, D, 0.075, b.hi ? 28 : 12, 0, 0, PI / 2);
  for (const s of [-1, 1]) {
   b.cy('m', OLIVE, s * 0.039, -0.07, -0.1, D * 0.82, D * 0.86, 0.006, b.hi ? 26 : 12, 0, 0, PI / 2);
   b.cy('m', BRASS, s * 0.0435, -0.07, -0.1, 0.014, 0.016, 0.006, 14, 0, 0, PI / 2);
   if (b.hi)
    for (let i = 0; i < 8; i++) {
     const a = (i * PI) / 4;
     b.rb('m', STEEL, s * 0.0425, -0.07 + sin(a) * D * 0.55, -0.1 + cos(a) * D * 0.55, 0.003, 0.01, D * 0.42, 0.001, -a);
    }
  }
  b.rb('m', DARK, 0, -0.004, -0.1, 0.05, 0.03, 0.07, 0.004);
  if (mag) b.wrap(YEL, 0, -0.07, 0.09, 0.11, D + 0.002, 1, 1, 'c', {ry: PI / 2, x: 0.1, z: -0.1, tail: 0});
  b.body();
  if (rel) {
   b.strip(
    'c',
    rel > 1 ? YEL : TAPE,
    [
     [0.09, -0.13],
     [0.1, -0.165],
     [0.12, -0.165],
     [0.125, -0.13]
    ],
    0.02,
    0.004
   );
  }
  const m = muz(b, 0.66, U, 0.021, dmg, 0.012);
  return [
   [0, U, -m - 0.015],
   [0.036, 0.06, -0.1],
   [0, 0.0, -0.31]
  ];
 },
 // Dragon's Breath: a pressure washer that was taught bad manners. Burns petrol from the truck's cans
 flamer(b) {
  const {dmg, mag} = b.L,
   U = 0.045,
   R_ = '#b3261a';
  b.pro(
   'r',
   BLACK,
   [
    [-0.056, -0.112, 0.012],
    [-0.012, -0.112, 0.012],
    [0.012, -0.03, 0.014],
    [0.008, 0.016],
    [-0.046, 0.016],
    [-0.042, -0.02, 0.014]
   ],
   0.037,
   0.013,
   {seg: 2}
  );
  b.pro(
   'b',
   YEL,
   [
    [-0.12, 0.012, 0.01],
    [0.1, 0.004, 0.008],
    [0.13, 0.03, 0.01],
    [0.12, 0.08, 0.012],
    [-0.09, 0.086, 0.016],
    [-0.13, 0.05, 0.01]
   ],
   0.058,
   0.01,
   {seg: 2}
  );
  b.mark(13, BLACK, -0.0298, 0.046, 0.0, 0.08, 0.05).mark(13, BLACK, 0.0298, 0.046, 0.0, 0.08, 0.05, 1);
  for (const [f, u] of [
   [-0.09, 0.03],
   [0.09, 0.02],
   [0.09, 0.066],
   [-0.07, 0.07]
  ])
   b.screw(0.0292, u, -f, 0.005);
  b.barrel('m', STEEL, 0, U, 0.12, 0.52, 0.0135, 0.009);
  b.tube('m', COPPER, 0.0, U - 0.03, 0.1, 0.53, 0.0065);
  b.rod(
   'm',
   COPPER,
   [
    [0, U - 0.03, -0.53],
    [0, U - 0.026, -0.555],
    [0, U - 0.012, -0.565]
   ],
   0.0055
  );
  wire(b, COPPER, 0, U, 0.38, 0.46, 0.0155, 9);
  for (const f of [0.2, 0.33, 0.48])
   b.pro(
    'm',
    DARK,
    [
     [f, 0.0, 0.004],
     [f + 0.012, 0.0, 0.004],
     [f + 0.012, 0.064, 0.006],
     [f, 0.064, 0.006]
    ],
    0.034,
    0.006
   );
  b.lat(
   'm',
   RUST,
   [
    [0.5, 0.016],
    [0.51, 0.022],
    [0.54, 0.026],
    [0.6, 0.034],
    [0.6, 0.029],
    [0.54, 0.02]
   ],
   0,
   U,
   {n: b.hi ? 20 : 9, open: 1}
  );
  b.lat(
   'x',
   '#4aa8ff',
   [
    [0.566, 0.004],
    [0.575, 0.006],
    [0.6, 0]
   ],
   0,
   U - 0.012,
   {n: 7}
  );
  for (let i = 0; i < 4; i++) {
   const a = (i * PI) / 2 + 0.4;
   b.rb('r', BLACK, cos(a) * 0.029, U + sin(a) * 0.029, -0.565, 0.006, 0.012, 0.022, 0.001, 0, 0, a);
  }
  b.pro(
   'm',
   DARK,
   [
    [0.245, -0.05, 0.01],
    [0.27, -0.05, 0.01],
    [0.272, 0.02],
    [0.243, 0.02]
   ],
   0.03,
   0.01,
   {seg: 2}
  );
  b.wrap('#5c3b22', 0, 0, 0.0, 0.05, 0.018, 4, 1, 'r', {rx: -PI / 2, y: -0.052, z: -0.258, tail: 0});
  b.cy('m', BRASS, 0.034, 0.05, -0.06, 0.02, 0.02, 0.012, b.hi ? 18 : 9, 0, 0, PI / 2);
  b.cy('g', WHITE, 0.041, 0.05, -0.06, 0.0165, 0.0165, 0.002, 16, 0, 0, PI / 2);
  b.rb('g', RED, 0.0425, 0.054, -0.063, 0.0015, 0.011, 0.002, 0.0004, 0.7);
  guard(b, [
   [0.062, 0.006],
   [0.062, -0.02],
   [0.048, -0.034],
   [0.026, -0.036],
   [0.008, -0.028]
  ]);
  trig(b, 0.032, 0.004, RED, 1);
  b.part('mag', [0, -0.03, 0.03]);
  for (const s of [-1, 1]) {
   b.lat(
    'g',
    R_,
    [
     [-0.2, 0],
     [-0.197, 0.018],
     [-0.186, 0.03],
     [-0.06, 0.0335 + mag * 0.002],
     [0.02, 0.0335 + mag * 0.002],
     [0.04, 0.026],
     [0.046, 0.012],
     [0.046, 0]
    ],
    s * 0.036,
    -0.012,
    {n: b.hi ? 18 : 8, z: 0.075}
   );
   b.lat(
    'm',
    BRASS,
    [
     [0.044, 0.01],
     [0.06, 0.01],
     [0.062, 0.006]
    ],
    s * 0.036,
    -0.012,
    {n: 10, z: 0.075}
   );
  }
  for (const f of [0.02, 0.13])
   b.pro(
    'm',
    DARK,
    [
     [-f - 0.012, -0.05, 0.01],
     [-f, -0.05, 0.01],
     [-f, 0.026, 0.01],
     [-f - 0.012, 0.026, 0.01]
    ],
    0.146,
    0.03,
    {dep: 0.032, seg: 2, z: 0.075}
   );
  b.mark(1, WHITE, -0.0705, -0.012, 0.13, 0.05, 0.04);
  b.body();
  b.rod(
   'r',
   BLACK,
   [
    [0.036, -0.012, 0.02],
    [0.05, -0.01, -0.02],
    [0.046, 0.02, -0.07],
    [0.028, 0.034, -0.1]
   ],
   0.0085
  );
  notch(b, 0.02, 0.086, 1);
  post(b, 0.485, U + 0.012, 0.03);
  if (dmg)
   b.lat(
    'm',
    BRASS,
    [
     [0.52, 0.0255],
     [0.523, 0.029],
     [0.53, 0.029]
    ],
    0,
    U,
    {n: 16}
   );
  return [
   [0, U, -0.615],
   [0.04, 0.06, 0],
   [0, -0.055, -0.258]
  ];
 }
});
const GREENLIT = '#7dff9a',
 atan = Math.atan2;
// turn a lathe piece so that it points out sideways
function aim(x, y) {
 const e = new V.Euler().setFromQuaternion(new V.Quaternion().setFromUnitVectors(new V.Vector3(0, 0, -1), new V.Vector3(x, y, 0)));
 return {rx: e.x, ry: e.y, rz: e.z};
}
// parts that still move in the cheap version
const KEEP = {
 pistol: ['slide'],
 revolver: ['cylinder'],
 sawn: ['barrels'],
 shotgun: ['pump'],
 smg: ['mag'],
 rifle: ['mag'],
 sniper: ['bolt'],
 mounted: ['box'],
 cannon: ['lid'],
 launcher: ['drum', 'rounds'],
 crossbow: ['cocked', 'slack', 'bolt'],
 flaregun: ['barrels'],
 lmg: ['mag'],
 flamer: ['mag']
};
const TESS = {
  revolver: 0.045,
  sawn: 0.055,
  shotgun: 0.075,
  smg: 0.06,
  rifle: 0.06,
  sniper: 0.08,
  mounted: 0.14,
  cannon: 0.14,
  launcher: 0.14,
  crossbow: 0.06,
  lmg: 0.075,
  flamer: 0.07,
  machete: 0.045
 },
 cache = {},
 V3 = a => a && new V.Vector3(...a),
 lvs = m => (typeof m === 'number' ? {dmg: m, mag: m, rel: m} : {dmg: 0, mag: 0, rel: 0, ...m});
function shape(id, lod, L) {
 const k = `${id}|${lod}|${L.dmg}${L.mag}${L.rel}`;
 if (cache[k]) return cache[k];
 const b = new B(lod, L);
 b.keep = KEEP[id] || [];
 if (!lod) b.tess = TESS[id] || 0.036;
 const r = GUNS[id](b);
 return (cache[k] = {g: b.geo(), r, shift: b.shift || [0, 0, 0], n: b.n});
}
// lod 0: in the hand. lod 1: in other people's hands and on the ground. mods: 0 to 3, or {dmg,mag,rel}
export function gunMesh(id, lod = 0, mods = 0) {
 if (!GUNS[id]) id = 'pistol';
 const g = new V.Group(),
  u = {id, lod, mods: lvs(mods), muzzle: new V.Vector3(), eject: new V.Vector3(), hand2: null};
 Object.defineProperty(u, 'parts', {value: {}, writable: true});
 g.userData = u;
 fit(g);
 g.clone = () => gunMesh(id, lod, u.mods);
 return g;
}
function fit(g) {
 const u = g.userData,
  s = shape(u.id, u.lod, u.mods),
  [mz, ej, h2] = s.r;
 u.muzzle.set(...mz);
 u.eject.set(...ej);
 u.hand2 = h2 ? (u.hand2 || new V.Vector3()).set(...h2) : null;
 u.still = false;
 const P = partsOf(g);
 for (const n in s.g) {
  const q = s.g[n];
  let m = P[n];
  if (!m) {
   m = P[n] = new V.Mesh(q.geo, GMAT);
   m.name = n;
   m.castShadow = m.receiveShadow = true;
   (q.parent ? P[q.parent] : g).add(m);
  }
  m.geometry = q.geo;
  const a = q.parent ? q.at : q.at.map((v, i) => v + s.shift[i]);
  m.position.set(...a);
  m.rotation.set(0, 0, 0);
  m.userData.at = a;
 }
 return g;
}
const find = (g, o) => {
 for (const c of g.children) {
  if (c.isMesh && c.name) o[c.name] = c;
  find(c, o);
 }
 return o;
};
export const partsOf = g => (g.userData.parts ??= find(g, {}));
// show improvements as added parts. Shapes are made once per set of levels
export function setMods(g, m) {
 m = lvs(m);
 const u = g.userData,
  o = u.mods;
 if (o && o.dmg === m.dmg && o.mag === m.mag && o.rel === m.rel) return g;
 u.mods = m;
 return fit(g);
}
export const gunInfo = (id, lod = 0, m = 0) => {
 const s = shape(id, lod, lvs(m));
 return {pieces: s.n, meshes: Object.keys(s.g).length, tris: Object.values(s.g).reduce((a, q) => a + q.geo.attributes.position.count / 3, 0)};
};
// make shapes ahead of time so nothing stutters later: call with a list of names, one is made per call, true when done
export function warmGuns(ids, lod = 0) {
 for (const id of ids)
  if (!cache[`${id}|${lod}|000`]) {
   shape(id, lod, lvs(0));
   return false;
  }
 return true;
}

// ---- moving parts ----
const bump = (t, a, b, c, d) => smooth(a, b, t) * (1 - smooth(c, d, t)),
 go = (m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  if (!m) return;
  const a = m.userData.at;
  m.position.set(a[0] + x, a[1] + y, a[2] + z);
  m.rotation.set(rx, ry, rz);
 },
 vis = (m, v) => {
  if (m) m.visible = v;
 };
// a magazine that drops, stays away and comes back in the hand
const magIn = (m, r, out, back, seat, tilt = 0.35) => {
 if (!m) return;
 if (r < 0 || r >= seat || r < out) return (go(m), vis(m, true));
 const a = clamp((r - out) / 0.14, 0, 1);
 if (r < back) {
  vis(m, a < 1);
  return go(m, 0, -0.02 - a * a * 0.42, a * 0.03, a * 0.5);
 }
 const k = 1 - smooth(back, seat, r);
 vis(m, true);
 go(m, -k * 0.05, -k * 0.24, k * 0.09, -k * tilt, 0, k * 0.25);
};
const ANIM = {
 pistol(p, r, k, c, e) {
  let s = r >= 0 ? (e ? 1 - smooth(0.76, 0.8, r) : bump(r, 0.68, 0.74, 0.76, 0.8)) : e ? 1 : smooth(0.3, 0.75, k);
  go(p.slide, 0, 0, s * 0.052);
  go(p.hammer, 0, 0, 0, r < 0 && k > 0.75 ? 0.35 : -0.55 - s * 0.25);
  magIn(p.mag, r, 0.1, 0.4, 0.6);
 },
 revolver(p, r, k, c) {
  const o = r >= 0 ? bump(r, 0.05, 0.17, 0.8, 0.9) : 0;
  go(p.cylinder, 0, 0, 0, 0, 0, o * 1.45);
  const q = p.rounds;
  if (q) {
   const a = r < 0 ? 0 : bump(r, 0.24, 0.3, 0.32, 0.36),
    fly = r >= 0.3 && r < 0.44 ? (r - 0.3) / 0.14 : 0,
    inn = r >= 0.44 && r < 0.66 ? 1 - smooth(0.46, 0.64, r) : 0;
   vis(q, !(r >= 0.42 && r < 0.46));
   go(q, 0, -fly * fly * 0.3, a * 0.03 * (fly ? 0 : 1) + fly * 0.09 + inn * 0.1, fly * 0.8, 0, 0);
  }
  u_roll(p, c, r);
  go(p.hammer, 0, 0, 0, r < 0 ? (k > 0.8 ? 0.12 : -0.62 * bump(c, 0.3, 0.65, 0.96, 1)) : 0);
 },
 sawn(p, r, k, c, e) {
  const o = r >= 0 ? bump(r, 0.05, 0.17, 0.82, 0.92) : 0;
  go(p.barrels, 0, 0, 0, -o * 0.78);
  const q = p.shells;
  if (q) {
   const f = r >= 0.2 && r < 0.36 ? (r - 0.2) / 0.16 : 0,
    n = r >= 0.57 && r < 0.68 ? 1 - smooth(0.57, 0.66, r) : 0;
   vis(q, !(r >= 0.35 && r < 0.58));
   go(q, 0, f * 0.05 - f * f * 0.1 + n * 0.02, f * 0.19 + n * 0.07, f * 1.2 + n * 0.1);
  }
  go(p.hammer, 0, 0, 0, r < 0 ? (e || k > 0.8 ? 0.42 : 0) : 0.42 * (1 - smooth(0.92, 1, r)));
 },
 shotgun(p, r, k, c) {
  const s = r >= 0 ? bump(r, 0.85, 0.9, 0.92, 0.97) : bump(c, 0.3, 0.52, 0.6, 0.85);
  go(p.pump, 0, 0, s * 0.085);
  go(p.bolt, 0, 0, s * 0.06);
  const q = p.shell;
  if (q) {
   if (r < 0.06 || r > 0.84) vis(q, false);
   else {
    const n = ((r - 0.06) / 0.26) % 1,
     a = smooth(0.25, 0.65, n),
     b = smooth(0.65, 0.9, n);
    vis(q, n > 0.12 && n < 0.92);
    go(q, -(1 - a) * 0.06, -0.03 - (1 - a) * 0.2 + b * 0.034, (1 - a) * 0.08 - b * 0.03, -0.35 * (1 - b));
   }
  }
 },
 crossbow(p, r, k, c, e) {
  const on = r < 0 ? !e : r > 0.5;
  vis(p.cocked, on);
  vis(p.slack, !on);
  vis(p.bolt, r < 0 ? !e : r > 0.76);
 },
 flaregun(p, r) {
  go(p.barrels, 0, 0, 0, -(r >= 0 ? bump(r, 0.08, 0.22, 0.8, 0.92) : 0) * 0.85);
 },
 lmg(p, r, k, c, e, t) {
  go(p.bolt, 0, 0, r >= 0 ? bump(r, 0.8, 0.87, 0.9, 0.95) * 0.07 : k > 0.1 ? (0.5 + 0.5 * sin(t * 60)) * 0.03 : 0);
  magIn(p.mag, r, 0.1, 0.42, 0.62, -0.2);
 },
 flamer(p, r) {
  magIn(p.mag, r, 0.1, 0.42, 0.62, 0.3);
 },
 smg(p, r, k, c, e, t) {
  const s = r >= 0 ? (r < 0.72 ? (e ? 1 : 0) : bump(r, 0.7, 0.8, 0.86, 0.89)) : e ? 0 : k > 0.12 ? 0.5 + 0.5 * sin(t * 75) : 0;
  go(p.bolt, 0, 0, s * 0.045);
  magIn(p.mag, r, 0.1, 0.38, 0.6, -0.2);
 },
 rifle(p, r, k) {
  const s = r >= 0 ? bump(r, 0.7, 0.78, 0.82, 0.86) : smooth(0.35, 0.8, k);
  go(p.bolt, 0, 0, s * 0.06);
  if (p.mag && r >= 0) {
   magIn(p.mag, r, 0.12, 0.38, 0.6, -0.55);
  } else (go(p.mag), vis(p.mag, true));
 },
 sniper(p, r, k, c) {
  const up = r >= 0 ? bump(r, 0.05, 0.12, 0.9, 0.96) : bump(c, 0.22, 0.34, 0.8, 0.92),
   b = r >= 0 ? bump(r, 0.12, 0.2, 0.78, 0.88) : bump(c, 0.34, 0.5, 0.58, 0.76);
  go(p.bolt, 0, 0, b * 0.085, 0, 0, up * 1.05);
  const q = p.clip;
  if (q) {
   const v = r >= 0.34 && r < 0.76;
   vis(q, v);
   if (v) {
    const n = 1 - smooth(0.36, 0.5, r),
     d = smooth(0.54, 0.7, r);
    go(q, -n * 0.05, 0.012 + n * 0.12 - d * 0.05, n * 0.05, 0, 0, n * 0.3);
   }
  }
 },
 cannon(p, r, k) {
  go(p.lid, 0, 0, 0, (r >= 0 ? bump(r, 0.06, 0.18, 0.78, 0.9) : 0) * 1.5);
 },
 launcher(p, r, k, c, e) {
  const a = r >= 0 ? smooth(0.1, 0.9, r) * PI * 2 : smooth(0.2, 0.7, c) * PI * 0.4;
  if (p.drum) p.drum.rotation.z = a;
  if (p.rounds) {
   p.rounds.rotation.z = a;
   vis(p.rounds, r >= 0 ? r > 0.45 : !e);
  }
 },
 mounted(p, r, k, c, e, t) {
  const o = r >= 0 ? bump(r, 0.04, 0.13, 0.76, 0.84) : 0;
  go(p.lid, 0, 0, 0, o * 1.15);
  go(p.bolt, 0, 0, r >= 0 ? bump(r, 0.86, 0.91, 0.93, 0.97) * 0.08 : k > 0.1 ? (0.5 + 0.5 * sin(t * 65)) * 0.02 : 0);
  const q = p.box;
  if (q) {
   const a = r < 0 ? 0 : r < 0.4 ? smooth(0.2, 0.34, r) : 1 - smooth(0.44, 0.64, r);
   vis(q, !(r > 0.35 && r < 0.43));
   go(q, -a * 0.14, -a * 0.22 - (r < 0 && k > 0.1 ? 0.001 : 0), a * 0.06, 0, 0, a * 0.4);
  }
 }
};
const u_roll = (p, c, r) => {
 const m = p.cylinder;
 if (!m || r >= 0) return;
 m.rotation.z = 0;
 const a = (smooth(0.35, 0.8, c) * PI) / 3,
  x = 0.01,
  y = 0.042;
 /* turn about its own middle, not the hinge */ m.rotation.z = a;
 const at = m.userData.at;
 m.position.x = at[0] + x - (cos(a) * x - sin(a) * y);
 m.position.y = at[1] + y - (sin(a) * x + cos(a) * y);
};
// rel: -1, or 0 to 1 through a reload. kick: 1 to 0 just after a shot. cyc: 0 to 1 while the next round is loaded. empty: nothing left. t: seconds
export function animGun(g, {rel = -1, kick = 0, cyc = 1, empty = false, t = 0} = {}) {
 const u = g.userData,
  p = partsOf(g),
  still = rel < 0 && kick < 0.02 && (cyc <= 0 || cyc >= 1);
 if (still && u.still === (empty ? 2 : 1)) return;
 u.still = still ? (empty ? 2 : 1) : 0;
 ANIM[u.id]?.(p, rel, kick, clamp(cyc, 0, 1), empty, t);
 if (p.trigger) p.trigger.rotation.x = -0.32 * smooth(0.2, 0.7, kick);
}

// ---- the left hand through a reload ----  [time, x, y, z] of the palm in gun space; tilt: how the gun is held up to be worked on [x turn, y turn, z turn, right, up, back]
const S = [-0.035, -0.06, 0.0],
 HIP = [-0.14, -0.34, 0.12];
export const REL = {
 pistol: {
  tilt: [0.42, 0.3, -0.5, -0.05, 0.05, 0],
  path: [
   [0, ...S],
   [0.08, -0.03, -0.09, 0.03],
   [0.2, -0.06, -0.22, 0.06],
   [0.32, ...HIP],
   [0.4, -0.06, -0.36, 0.12],
   [0.6, -0.005, -0.135, 0.035],
   [0.66, -0.03, -0.1, 0.03],
   [0.72, -0.012, 0.09, 0.0],
   [0.78, -0.014, 0.095, 0.05],
   [0.86, -0.04, 0.02, 0.05],
   [1, ...S]
  ]
 },
 revolver: {
  tilt: [0.5, 0.25, -0.35, -0.06, 0.05, 0],
  path: [
   [0, ...S],
   [0.08, -0.05, 0.05, 0.0],
   [0.18, -0.09, 0.03, -0.02],
   [0.27, -0.075, 0.03, -0.075],
   [0.31, -0.075, 0.03, -0.05],
   [0.38, ...HIP],
   [0.46, -0.09, 0.06, 0.15],
   [0.64, -0.085, 0.03, 0.045],
   [0.7, -0.1, 0.04, 0.03],
   [0.82, -0.09, 0.03, 0.0],
   [0.9, -0.045, 0.045, 0.0],
   [1, ...S]
  ]
 },
 sawn: {
  tilt: [0.3, 0.32, -0.3, -0.05, 0.05, 0],
  path: [
   [0, 0, 0.012, -0.14],
   [0.1, -0.02, -0.02, -0.13],
   [0.2, -0.03, -0.09, -0.11],
   [0.32, -0.06, 0.02, 0.02],
   [0.4, ...HIP],
   [0.48, -0.12, -0.02, 0.04],
   [0.57, -0.07, 0.1, 0.0],
   [0.66, -0.005, 0.105, -0.04],
   [0.72, -0.05, 0.04, -0.06],
   [0.8, -0.02, -0.09, -0.12],
   [0.92, 0, 0.0, -0.14],
   [1, 0, 0.012, -0.14]
  ]
 },
 shotgun: {
  tilt: [0.32, 0.26, -0.75, -0.04, 0.07, 0],
  path: [
   [0, 0, 0.01, -0.28],
   [0.07, ...HIP],
   ...[0, 1, 2].flatMap(i => [
    [0.125 + i * 0.26, -0.07, -0.24, 0.03],
    [0.23 + i * 0.26, -0.005, -0.045, -0.05],
    [0.29 + i * 0.26, -0.005, -0.035, -0.08],
    ...(i < 2 ? [[0.33 + i * 0.26, ...HIP]] : [])
   ]),
   [0.85, 0, 0.01, -0.28],
   [0.91, 0, 0.01, -0.195],
   [0.97, 0, 0.01, -0.28],
   [1, 0, 0.01, -0.28]
  ]
 },
 smg: {
  tilt: [0.3, 0.34, -0.45, -0.05, 0.05, 0],
  path: [
   [0, 0, 0.005, -0.23],
   [0.1, -0.01, -0.13, -0.11],
   [0.22, -0.05, -0.3, 0.0],
   [0.32, ...HIP],
   [0.38, -0.06, -0.34, -0.02],
   [0.6, -0.01, -0.125, -0.11],
   [0.68, -0.03, 0.0, -0.08],
   [0.72, -0.02, 0.11, -0.02],
   [0.8, -0.02, 0.11, 0.03],
   [0.88, -0.02, 0.1, -0.03],
   [1, 0, 0.005, -0.23]
  ]
 },
 rifle: {
  tilt: [0.3, 0.34, -0.45, -0.05, 0.05, 0],
  path: [
   [0, 0, 0.01, -0.24],
   [0.12, -0.01, -0.13, -0.13],
   [0.24, -0.05, -0.3, -0.03],
   [0.32, ...HIP],
   [0.38, -0.06, -0.36, -0.02],
   [0.6, -0.01, -0.14, -0.14],
   [0.68, -0.02, -0.02, -0.1],
   [0.72, 0.045, 0.075, -0.035],
   [0.8, 0.045, 0.075, 0.03],
   [0.86, 0.03, 0.06, -0.04],
   [1, 0, 0.01, -0.24]
  ]
 },
 sniper: {
  tilt: [0.12, 0.22, -0.25, -0.05, 0.02, 0],
  path: [
   [0, 0, 0.006, -0.22],
   [0.14, -0.04, -0.05, -0.1],
   [0.26, ...HIP],
   [0.36, -0.055, 0.2, 0.0],
   [0.5, -0.01, 0.11, -0.03],
   [0.7, -0.01, 0.075, -0.03],
   [0.78, -0.05, 0.05, -0.06],
   [1, 0, 0.006, -0.22]
  ]
 },
 mounted: {
  tilt: [0, 0, 0, 0, 0, 0],
  path: [
   [0, -0.11, -0.04, 0.018],
   [0.06, -0.055, 0.13, -0.3],
   [0.14, -0.06, 0.22, -0.12],
   [0.22, -0.2, 0.03, -0.14],
   [0.34, -0.3, -0.18, -0.08],
   [0.44, -0.3, -0.18, -0.08],
   [0.64, -0.19, 0.05, -0.14],
   [0.7, -0.07, 0.12, -0.14],
   [0.76, -0.055, 0.25, -0.1],
   [0.84, -0.055, 0.14, -0.25],
   [0.91, -0.09, 0.05, 0.0],
   [1, -0.11, -0.04, 0.018]
  ]
 }
};
REL.cannon = REL.launcher = REL.mounted;
REL.lmg = REL.rifle;
REL.flamer = REL.rifle;
REL.flaregun = REL.sawn;
REL.crossbow = {
 tilt: [0.3, 0.12, -0.1, -0.03, 0.05, 0],
 path: [
  [0, 0, -0.002, -0.24],
  [0.14, 0, 0.09, -0.29],
  [0.2, 0, 0.075, -0.28],
  [0.5, 0, 0.075, -0.03],
  [0.56, -0.05, 0.05, 0.02],
  [0.66, ...HIP],
  [0.74, -0.01, 0.1, -0.2],
  [0.82, 0, 0.075, -0.12],
  [1, 0, -0.002, -0.24]
 ]
};
// palm place at time k of a reload, written into out. False when this weapon has none
export function relHand(id, k, out) {
 const p = REL[id]?.path;
 if (!p) return false;
 k = clamp(k, 0, 1);
 let i = 1;
 while (i < p.length - 1 && p[i][0] < k) i++;
 const a = p[i - 1],
  b = p[i],
  s = smooth(a[0], b[0], k);
 out.set(lerp(a[1], b[1], s), lerp(a[2], b[2], s), lerp(a[3], b[3], s));
 return true;
}
// how far the gun is held up at time k: 0 at both ends, 1 in the middle
export const relHold = k => (k < 0 ? 0 : smooth(0, 0.12, k) * (1 - smooth(0.88, 1, k)));

// ---- empty cases ----
const NC = 40,
 CK = {small: 0, rifle: 1, shell: 2},
 KC = {pistol: 'small', revolver: 'small', smg: 'small', lmg: 'rifle', rifle: 'rifle', sniper: 'rifle', mounted: 'rifle', sawn: 'shell', shotgun: 'shell'},
 cases = [],
 inst = [];
let next = 0,
 floorAt = () => 0,
 onHit = null;
export const caseKind = id => KC[id] || null;
// once at the start: where to draw, height of the ground at x z, and what to do when a case lands (x,y,z,kind,speed)
export function caseSetup(scene, ground, hit) {
 floorAt = ground || floorAt;
 onHit = hit;
 if (inst.length) return;
 const mk = fn => {
   const b = new B(1);
   b.tess = 1;
   b.hi = true;
   fn(b);
   return b.geo().body.geo;
  },
  G = [
   b =>
    b.lat(
     'm',
     BRASS,
     [
      [-0.013, 0.0],
      [-0.013, 0.0062],
      [-0.0115, 0.0062],
      [-0.0105, 0.0052],
      [-0.0095, 0.006],
      [0.013, 0.0056],
      [0.013, 0.0045],
      [-0.004, 0.004]
     ],
     0,
     0,
     {n: 8}
    ),
   b =>
    b.lat(
     'm',
     BRASS,
     [
      [-0.03, 0.0],
      [-0.03, 0.0076],
      [-0.028, 0.0076],
      [-0.0268, 0.0062],
      [-0.0255, 0.0074],
      [0.014, 0.007],
      [0.02, 0.0052],
      [0.029, 0.0052],
      [0.029, 0.004],
      [0.0, 0.0035]
     ],
     0,
     0,
     {n: 8}
    ),
   b => {
    b.lat(
     'g',
     RED,
     [
      [-0.016, 0.0128],
      [0.033, 0.0128],
      [0.035, 0.0115],
      [0.035, 0.0105],
      [-0.004, 0.01]
     ],
     0,
     0,
     {n: 9}
    );
    b.lat(
     'm',
     BRASS,
     [
      [-0.035, 0.0],
      [-0.035, 0.0152],
      [-0.0322, 0.0152],
      [-0.0315, 0.0132],
      [-0.014, 0.0134]
     ],
     0,
     0,
     {n: 9}
    );
   }
  ];
 for (const fn of G) {
  const m = new V.InstancedMesh(mk(fn), GMAT, NC);
  m.count = 0;
  m.visible = false;
  m.frustumCulled = false;
  m.receiveShadow = true;
  scene?.add(m);
  inst.push(m);
 }
}
// p: where, dir: which way out (gun's right side, world space), kind: small, rifle or shell, v: speed of the truck if standing on it
export function ejectCase(p, dir, kind = 'small', v = null) {
 const c = (cases[next] ||= {p: new V.Vector3(), v: new V.Vector3(), q: new V.Quaternion(), w: new V.Vector3()});
 next = (next + 1) % (NC * 2);
 const s = 1.5 + rnd() * 1.1;
 c.k = CK[kind] ?? 0;
 c.p.set(p.x, p.y, p.z);
 c.v.set(dir.x * s + (rnd() - 0.5) * 0.5, dir.y * s + 1.3 + rnd() * 0.7, dir.z * s + (rnd() - 0.5) * 0.5);
 if (v) c.v.add(v);
 c.q.setFromUnitVectors(PV.set(1, 0, 0), new V.Vector3(dir.x, dir.y, dir.z).normalize());
 c.w.set((rnd() - 0.5) * 30, (rnd() - 0.5) * 36, (rnd() - 0.5) * 22);
 c.t = 26;
 c.n = 0;
 c.rest = false;
 c.g = -1e9;
 live = true;
}
let live = false,
 dirty = false;
const dq = new V.Quaternion(),
 ax = new V.Vector3();
export function stepCases(d) {
 if (!live) return;
 live = false;
 for (const c of cases) {
  if (!c || c.t <= 0) continue;
  live = true;
  dirty = true;
  c.t -= d;
  if (c.rest) continue;
  const r = c.k === 2 ? 0.014 : 0.0065;
  c.v.y -= 9.8 * d;
  c.p.addScaledVector(c.v, d);
  const w = c.w.length();
  if (w > 0.01) c.q.premultiply(dq.setFromAxisAngle(ax.copy(c.w).divideScalar(w), w * d));
  if ((c.v.y < 0 && c.p.y < c.g + 0.6) || c.g < -1e8) c.g = floorAt(c.p.x, c.p.z);
  if (c.p.y < c.g + r && c.v.y < 0) {
   const s = -c.v.y;
   c.p.y = c.g + r;
   c.n++;
   if (c.n < 4) onHit?.(c.p.x, c.p.y, c.p.z, c.k, s);
   c.v.y = s * 0.38;
   c.v.x *= 0.62;
   c.v.z *= 0.62;
   c.w.multiplyScalar(-0.55);
   if (s < 0.55) {
    c.rest = true;
    ax.set(0, 0, -1).applyQuaternion(c.q);
    ax.y = 0;
    if (ax.lengthSq() < 0.01) ax.set(1, 0, 0);
    c.q.setFromUnitVectors(PV.set(0, 0, -1), ax.normalize());
   }
  }
 }
}
export function drawCases() {
 if (!dirty) return;
 dirty = false;
 const n = [0, 0, 0];
 for (const c of cases) {
  if (!c || c.t <= 0 || n[c.k] >= NC) continue;
  const s = min(1, c.t * 2);
  MX.compose(c.p, c.q, ax.set(s, s, s));
  inst[c.k]?.setMatrixAt(n[c.k]++, MX);
 }
 inst.forEach((m, i) => {
  m.count = n[i];
  m.visible = n[i] > 0;
  m.instanceMatrix.needsUpdate = true;
 });
}
// throws out empties for a gun held somewhere: call every frame with the same values as animGun. v: speed of the truck if standing on it
const LATE = {lmg: 0.02, pistol: 0.03, smg: 0.02, rifle: 0.03, mounted: 0.02, shotgun: 0.36, sniper: 0.55},
 TIP = {sawn: 2, revolver: 6},
 ej = new V.Vector3(),
 ed = new V.Vector3();
export function spent(g, {rel = -1, kick = 0}, d, v = null) {
 const u = g.userData,
  k = KC[u.id];
 if (!k) return;
 let n = 0;
 if (TIP[u.id]) {
  if (rel >= 0.33 && u.r0 >= 0 && u.r0 < 0.33) n = TIP[u.id];
 } else {
  if (kick > 0.5 && kick > (u.k0 || 0) + 0.2) u.ej = LATE[u.id];
  if (u.ej > 0 && (u.ej -= d) <= 0) n = 1;
 }
 u.k0 = kick;
 u.r0 = rel;
 if (!n) return;
 g.updateWorldMatrix(true, false);
 for (let i = 0; i < n; i++) {
  ej.copy(u.eject);
  if (n > 1) ej.set((rnd() - 0.5) * 0.06 - (n > 2 ? 0.06 : 0), 0.08, 0.12);
  ej.applyMatrix4(g.matrixWorld);
  ed.set(n > 1 ? (rnd() - 0.5) * 0.6 : 1, 0.3, n > 1 ? 0.9 : 0.25).transformDirection(g.matrixWorld);
  ejectCase(ej, ed, k, v);
 }
}
export const caseCount = () => cases.filter(c => c && c.t > 0).length;
export function clearCases() {
 for (const c of cases) if (c) c.t = 0;
 dirty = live = true;
 drawCases();
}
