// The renderer, the scene, shared uniforms, noise and the fog every material uses.
import {V, G, min, clamp, lerp, rng, floor} from './core.js';
const R = rng(5);
// res: render scale. px: never draw more than this many million pixels, whatever the screen (it is stretched to fit). far: how far grass and small plants reach. sh, moon: shadow sizes. aa: samples. ao: contact shading taps. fx: how many particles and drops. lens: drops on the glass
export const Q = [
 {name: 'Low', res: 0.8, px: 0.85, far: 0.6, sh: 512, moon: 0, aa: 0, ao: 0, fx: 0.45, lens: 0, skip: 2},
 {name: 'Medium', res: 1, px: 1.5, far: 0.9, sh: 1024, moon: 1024, aa: 2, ao: 7, fx: 0.8, lens: 1, skip: 2},
 {name: 'High', res: 1.25, px: 3.8, far: 1, sh: 2048, moon: 2048, aa: 4, ao: 14, fx: 1, lens: 1, skip: 1}
];
export const ren = new V.WebGLRenderer({canvas: document.getElementById('gl'), antialias: false, powerPreference: 'high-performance'});
ren.shadowMap.enabled = true;
ren.shadowMap.type = V.PCFShadowMap;
ren.shadowMap.autoUpdate = false;
ren.autoClear = false;
ren.info.autoReset = false;
/** what draws the picture. soft: no graphics card at all, weak: built into the processor or a phone */
export const GPU = (() => {
 let n = '';
 try {
  const g = ren.getContext(),
   x = g.getExtension('WEBGL_debug_renderer_info');
  n = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER) || '');
 } catch {}
 return {
  name: n,
  soft: /swiftshader|llvmpipe|softpipe|basic render|software/i.test(n),
  weak: /intel|mali|adreno|powervr|videocore|radeon(\(tm\))? graphics|vega (3|6|7|8|9|10|11)\b/i.test(n) && !/arc|\brx\b/i.test(n)
 };
})();
export const scene = new V.Scene();
scene.fog = new V.FogExp2('#0a0c11', 0.03);
// lights that smoke, dust, rain and snow can pick up: 7 spots, 4 lamps, 1 flash
export const NL = 12,
 LIT = {
  lp: {value: Array.from({length: NL}, () => new V.Vector4(0, -999, 0, 1))},
  ld: {value: Array.from({length: NL}, () => new V.Vector4(0, -1, 0, -2))},
  lc: {value: Array.from({length: NL}, () => new V.Vector4())},
  amb: {value: new V.Color(0.5, 0.55, 0.65)},
  key: {value: new V.Color(0.2, 0.25, 0.3)}
 };
export const U = {
 t: {value: 0},
 wind: {value: 1},
 wet: {value: 0},
 flash: {value: 0},
 tN: {value: null},
 h: {value: 600},
 cover: {value: Array.from({length: 3}, () => new V.Vector4())},
 coverY: {value: new V.Vector3(-99, -99, -99)},
 cab: {value: new V.Matrix4()},
 haze: {value: 1}
};
// ---- fog: distance, height, a sandstorm wall and a glow on the horizon ----
// FOG[0..3] storm direction xz, front position, thickness. [4..7] storm colour, height falloff. [8..10] glow colour. [12..14] glow direction
export const FOG = new Float32Array(16);
FOG.set([0, -1, -9999, 0, 0.2, 0.13, 0.07, 0.03, 0, 0, 0, 0, 0, 0, -1, 0]);
export const FOGFN = `uniform vec4 fogX[4];
float stormIn(float a){return smoothstep(-4.,16.,a);}
vec3 fogMix(vec3 c,vec3 w,vec3 cam,vec3 fcol,float dens){float l=length(w)+1e-4,k=w.y*fogX[1].w,hf=abs(k)<.02?1.:clamp((1.-exp(-k))/k,.06,2.5),od=dens*l;od=od*od*hf;
float a0=fogX[0].z-dot(cam.xz,fogX[0].xy),a1=a0-dot(w.xz,fogX[0].xy),so=fogX[0].w*l*(stormIn(a0)+2.*stormIn((a0+a1)*.5)+stormIn(a1))*.25;
vec3 fc=mix(fcol,fogX[1].rgb,so/(so+od+1e-4));fc+=fogX[2].rgb*pow(max(dot(w/l,fogX[3].xyz),0.),3.);return mix(fc,c,exp(-od-so));}`;
// how lamps throw light. Flashlights: small hot centre, wide dim spill, faint ring. Lamps with penumbra 1 are headlights:
// (people and things in the beam get less than the road, or they would burn out white)
// a low flat-topped beam, brightest just under the edge so the far road is lit and the near road is not burnt out
{
 const c = V.ShaderChunk.lights_pars_begin,
  a = 'float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );';
 if (!c.includes(a)) throw Error('light chunk changed');
 V.ShaderChunk.lights_pars_begin = c.replace(
  a,
  `float spotAttenuation = 0.;
if(angleCos>spotLight.coneCos){if(spotLight.penumbraCos>.99999){vec3 up=viewMatrix[1].xyz,ax=-spotLight.direction,dd=-light.direction,sd=normalize(cross(ax,up));float uu=smoothstep(.45,1.,dot(lVector,up)),h=dot(dd,up)-dot(ax,up),x=dot(dd,sd),b=max(0.,-h);
spotAttenuation=((1.-smoothstep(mix(-.09,-.012,uu),mix(.3,.03,uu),h))*(.94/(1.+b*b*190.)+.06*exp(-b*3.))*(1.+.35*exp(-pow(abs(abs(x)-.13)*13.,2.)))+.115*exp(-max(0.,h)*3.6)*(.55+.45*smoothstep(.02,.2,abs(x)))+.012)*exp(-x*x*4.2)*smoothstep(spotLight.coneCos,mix(spotLight.coneCos,1.,.4),angleCos)*mix(.17,1.,uu);
}else{float r=sqrt(max(0.,(1.-angleCos)/(1.-spotLight.coneCos)));spotAttenuation=exp(-r*r*8.)+.17*(1.-smoothstep(.62,1.,r))+.045*exp(-pow(abs(r-.6)*13.,2.));}}`
 );
}
// a lamp held close must not burn things white: light above this level is pressed down
// (headlights, penumbra 1, may go much higher: they have to light the far road)
{
 const K = (k, s) =>
  `{float l_=max(directLight.color.r,max(directLight.color.g,directLight.color.b)),k_=${s ? `spotLight.penumbraCos>.99999?34.:${k}.` : k + '.'};directLight.color/=1.+max(0.,l_-k_)/(k_+3.);}`;
 for (const [n, k] of [
  ['Spot', 7],
  ['Point', 9]
 ]) {
  const a = `get${n}LightInfo( ${n.toLowerCase()}Light, geometryPosition, directLight );`,
   c = V.ShaderChunk.lights_fragment_begin;
  if (!c.includes(a)) throw Error('light chunk changed');
  V.ShaderChunk.lights_fragment_begin = c.replace(a, a + K(k, n === 'Spot'));
 }
}
V.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogV;\n#endif';
V.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogV=mvPosition.xyz;\n#endif';
V.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\nuniform vec3 fogColor;varying vec3 vFogV;uniform float fogDensity;\n${FOGFN}\n#endif`;
V.ShaderChunk.fog_fragment =
 '#ifdef USE_FOG\ngl_FragColor.rgb=fogMix(gl_FragColor.rgb,(vec4(vFogV,0.)*viewMatrix).xyz,cameraPosition,fogColor,fogDensity);\n#endif';
// a typed array is shared, not copied, when three clones uniforms, so one write reaches every material
for (const k in V.ShaderLib) if (V.ShaderLib[k].uniforms?.fogDensity) V.ShaderLib[k].uniforms.fogX = {value: FOG};
// Speed. A lamp that is off, too far away or behind the surface costs nothing: no shadow look-up, no shine
{
 const c0 = V.ShaderChunk.lights_fragment_begin,
  RE = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );',
  facing = 'directLight.visible=directLight.visible&&dot(geometryNormal,directLight.direction)>0.;';
 let c = c0.split(RE).join('if(directLight.visible){' + RE + '}');
 for (const a of ['spotLightShadow = spotLightShadows[ i ];', 'directionalLightShadow = directionalLightShadows[ i ];']) {
  if (!c.includes(a)) throw Error('light chunk changed');
  c = c.replace(a, facing + a);
 }
 c = c.replace(
  '( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap',
  '( directLight.visible && receiveShadow && directionalLightShadow.shadowIntensity>0. ) ? getShadow( directionalShadowMap'
 );
 V.ShaderChunk.lights_fragment_begin = c;
 // the light shadow filter (Low and Medium): four samples, blended, in place of sixteen
 const p = V.ShaderChunk.shadowmap_pars_fragment,
  i = p.indexOf('#if defined( SHADOWMAP_TYPE_PCF )'),
  j = p.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )', i);
 if (i < 0 || j < 0) throw Error('shadow chunk changed');
 V.ShaderChunk.shadowmap_pars_fragment =
  p.slice(0, i) +
  `#if defined( SHADOWMAP_TYPE_PCF )
vec2 tx_=vec2(1.)/shadowMapSize,uv_=shadowCoord.xy,f_=fract(uv_*shadowMapSize+.5);uv_-=f_*tx_;
shadow=mix(mix(texture2DCompare(shadowMap,uv_,shadowCoord.z),texture2DCompare(shadowMap,uv_+vec2(tx_.x,0.),shadowCoord.z),f_.x),mix(texture2DCompare(shadowMap,uv_+vec2(0.,tx_.y),shadowCoord.z),texture2DCompare(shadowMap,uv_+tx_,shadowCoord.z),f_.x),f_.y);
` +
  p.slice(j);
}
// spread the shadow filter a little wider: softer edges at the same cost
V.ShaderChunk.shadowmap_pars_fragment = V.ShaderChunk.shadowmap_pars_fragment
 .replace('float dx = texelSize.x;', 'float dx = texelSize.x*max(1.,shadowRadius);')
 .replace('float dy = texelSize.y;', 'float dy = texelSize.y*max(1.,shadowRadius);');
// ---- tiling noise, four different channels ----
const field = (n, oct, f0) => {
 const a = new Float32Array(n * n);
 let amp = 1,
  sum = 0;
 for (let o = 0, f = f0; o < oct; o++, f *= 2, amp *= 0.55) {
  const g = Array.from({length: f * f}, R);
  sum += amp;
  for (let y = 0; y < n; y++) {
   const v = (y / n) * f,
    j = v | 0,
    j2 = (j + 1) % f;
   let q = v - j;
   q = q * q * (3 - 2 * q);
   for (let x = 0; x < n; x++) {
    const u = (x / n) * f,
     i = u | 0,
     i2 = (i + 1) % f;
    let p = u - i;
    p = p * p * (3 - 2 * p);
    a[y * n + x] += amp * lerp(lerp(g[j * f + i], g[j * f + i2], p), lerp(g[j2 * f + i], g[j2 * f + i2], p), q);
   }
  }
 }
 for (let i = 0; i < a.length; i++) a[i] /= sum;
 return a;
};
{
 const n = 256,
  c = [field(n, 6, 4), field(n, 5, 8), field(n, 4, 16), field(n, 3, 48)],
  d = new Uint8Array(n * n * 4);
 for (let i = 0; i < n * n; i++) for (let k = 0; k < 4; k++) d[i * 4 + k] = clamp((c[k][i] - 0.5) * 1.9 + 0.5, 0, 1) * 255;
 const t = new V.DataTexture(d, n, n);
 t.wrapS = t.wrapT = V.RepeatWrapping;
 t.magFilter = V.LinearFilter;
 t.minFilter = V.LinearMipmapLinearFilter;
 t.generateMipmaps = true;
 t.anisotropy = 2;
 t.needsUpdate = true;
 U.tN.value = t;
}
// ---- one full-screen triangle for every picture pass ----
const fs = new V.Mesh(new V.PlaneGeometry(2, 2)),
 fc = new V.OrthographicCamera(-1, 1, 1, -1, 0, 1),
 fsS = new V.Scene();
fs.frustumCulled = false;
fsS.add(fs);
export const FV = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export const pass = (m, to, layer) => {
 fs.material = m;
 ren.setRenderTarget(to, layer || 0);
 ren.setScissorTest(false);
 if (to) {
  to.viewport.set(0, 0, to.width, to.height);
  to.scissorTest = false;
 }
 ren.render(fsS, fc);
};
export const passView = (m, to, x, y, w, h) => {
 fs.material = m;
 to.viewport.set(x, y, w, h);
 to.scissor.set(x, y, w, h);
 to.scissorTest = true;
 ren.setRenderTarget(to);
 ren.render(fsS, fc);
};
export const HASH = 'float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}';
// GLSL that says if a point is under a roof or in the cab
export const COVER =
 'uniform vec4 cover[3];uniform vec3 coverY;uniform mat4 cab;bool dry(vec3 p){for(int i=0;i<3;i++)if(p.x>cover[i].x&&p.x<cover[i].y&&p.z>cover[i].z&&p.z<cover[i].w&&p.y<(i==0?coverY.x:i==1?coverY.y:coverY.z))return true;vec3 q=(cab*vec4(p,1.)).xyz;return abs(q.x)<1.05&&q.z>-1.35&&q.z<1.3&&q.y<2.55&&q.y>.2;}';
export const LITFN = `uniform vec4 lp[${NL}],ld[${NL}],lc[${NL}];uniform vec3 amb,key;vec3 lit(vec3 p){vec3 c=vec3(0.);for(int i=0;i<${NL};i++){vec3 d=p-lp[i].xyz;float l=length(d);if(l>lp[i].w)continue;float s=smoothstep(ld[i].w,lc[i].w,dot(d/max(l,.01),ld[i].xyz));float e=1.-pow(l/lp[i].w,4.);c+=lc[i].rgb*s*e*e/(1.+l*l*.6);}return c;}`;
