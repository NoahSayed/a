// Sky, weather, lights and the film look. Surfaces are in mats.js, smoke and fire in fx.js, the renderer in stage.js.
import {V, G, sin, cos, hypot, min, max, PI, floor, clamp, lerp, smooth, rnd, ease, sqrt} from './core.js';
import {Q, ren, scene, U, GPU, LIT, NL, FOG, FV, HASH, pass, passView} from './stage.js';
import {M, surface, terrainMat, leafMat, grassMat, ready} from './mats.js';
import {puff, burst, DUST, drawFires, flashL, stepPuffs, strike, bolt, boltAt, WX, fxLevel, setFogDensity, drawWall, wall, splash} from './fx.js';
import {roadX, ground} from './world.js';
import {S} from './sound.js';
export {Q, GPU, ren, scene, U, M, surface, terrainMat, leafMat, grassMat, ready, puff, burst, DUST, drawFires, flashL, strike};
export {tracer, muzzle, impact, mark, scorch, splash, wheelDust, shockwave, clearPuffs, clearMarks} from './fx.js';
// ---- sky ----
const MD = new V.Vector3(35, 42, -52).normalize(),
 MDG = `vec3(${MD.x.toFixed(4)},${MD.y.toFixed(4)},${MD.z.toFixed(4)})`;
export const SKY = {
 top: {value: new V.Color()},
 hor: {value: new V.Color()},
 cl: {value: 0.3},
 glow: {value: new V.Color()},
 gd: {value: new V.Vector3(0, 0.05, -1)},
 bd: {value: new V.Vector3(0, 0.3, -1)},
 st: {value: 1},
 lum: {value: new V.Color()}
};
const sky = new V.Mesh(
 new V.SphereGeometry(230, 32, 20),
 new V.ShaderMaterial({
  side: V.BackSide,
  depthWrite: false,
  fog: false,
  uniforms: {...SKY, uF: U.flash, uT: U.t, tN: U.tN},
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;uniform vec3 top,hor,glow,gd,bd,lum;uniform float cl,uF,uT,st;uniform sampler2D tN;${HASH}
float dens(vec2 u){vec2 w=vec2(texture2D(tN,u*.021+uT*.0011).g,texture2D(tN,u*.023-.3).r)-.5;float n=texture2D(tN,u*.036+w*.09+uT*vec2(.0016,.0009)).r*.55+texture2D(tN,u*.11+w*.2-uT*.0012).g*.28+texture2D(tN,u*.33+w*.3+uT*.003).b*.17;return smoothstep(.66-cl*.42,.92-cl*.32,n);}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.75,y),.55));float m=dot(v,${MDG});vec2 u=v.xz/(y+.13);float k=dens(u)*smoothstep(.0,.07,v.y);float clr=1.-k;
// stars: one round point per cell, some brighter, a faint band across the sky
vec3 a=abs(v);vec2 sv=a.y>max(a.x,a.z)?v.xz/a.y:a.x>a.z?v.yz/a.x+3.:v.xy/a.z+7.;vec2 q=sv*62.,id=floor(q),fr=fract(q)-.5;float h=hs(id);vec2 o=(vec2(hs(id+5.),hs(id+9.))-.5)*.7;float mag=pow(h,18.);float sz=.045+.07*mag;float band=exp(-pow(abs(dot(v,normalize(vec3(.75,.35,.5)))),2.)*14.);float star=step(.62-.2*band,h)*(1.-smoothstep(sz*.3,sz,length(fr-o)))*(.1+1.6*mag)*(.8+.2*sin(uT*3.+h*90.));c+=(vec3(.75,.85,1.)*star+vec3(.012,.014,.02)*band*(.5+texture2D(tN,sv*.7).r))*smoothstep(.02,.25,y)*st*clr;
// the moon and the light it spreads
float disc=smoothstep(.99945,.9996,m);vec2 mp=vec2(dot(v,normalize(cross(vec3(0.,1.,0.),${MDG}))),v.y)*30.;float mare=texture2D(tN,mp*.33).r*.6+texture2D(tN,mp*1.1+.2).g*.4;vec3 mc=vec3(.86,.9,1.)*(1.7+1.4*mare);float thin=1.-k*.88;c=mix(c,mc*max(.12,st),disc*thin);c+=(pow(max(m,0.),700.)*.35+pow(max(m,0.),70.)*.05+pow(max(m,0.),9.)*.018)*vec3(.62,.75,1.)*max(.12,st)*(.45+.55*thin);
// clouds: lighter where the moon stands behind them, thick parts dark underneath
if(k>.003){float k2=dens(u+vec2(${(MD.x * 0.6).toFixed(3)},${(MD.z * 0.6).toFixed(3)}));float edge=clamp(k-k2*.75+.3,0.,1.);vec3 cc=lum*(.34+1.15*edge)+hor*.45+pow(max(m,0.),14.)*lum*(1.6-k)*1.6;cc+=glow*pow(max(dot(normalize(vec3(v.x,v.y*.35,v.z)),gd),0.),4.)*.55*(1.-y);c=mix(c,cc,k*.93);}
c=mix(c,hor,smoothstep(.16,-.02,v.y)*.92);c+=glow*(pow(max(dot(normalize(vec3(v.x,v.y*1.9,v.z)),gd),0.),5.)*(1.-smoothstep(0.,.5,y)))*(.3+1.35*smoothstep(.2,.8,texture2D(tN,vec2(v.x/(abs(v.z)+.25)*.55+uT*.0012,v.y*1.1-uT*.004)).r*.65+texture2D(tN,vec2(v.x*1.9-uT*.002,v.y*2.6-uT*.009)).g*.35));
float bm=pow(max(dot(v,normalize(bd)),0.),5.);c+=uF*vec3(.5,.6,.9)*((k*.8+.05)*(.35+2.2*bm)+.05);gl_FragColor=vec4(c,1.);}`
 })
);
sky.renderOrder = -10;
sky.frustumCulled = false;
scene.add(sky);
sky.onBeforeRender = (r, s, cam) => {
 sky.position.setFromMatrixPosition(cam.matrixWorld);
 sky.updateMatrixWorld();
 sky.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, sky.matrixWorld);
};
// reflections: one small night per kind of place
const envs = [
 ['#0b1120', '#1c2230', '#2a1f14', 26],
 ['#0a0f12', '#161e21', '#12140e', 7],
 ['#131a24', '#2a3440', '#56616c', 12],
 ['#100d0e', '#3a2112', '#1a1614', 6]
].map(([t, h, g, mo]) => {
 const e = new V.Scene(),
  m = new V.Mesh(
   new V.SphereGeometry(10, 24, 16),
   new V.ShaderMaterial({
    side: V.BackSide,
    uniforms: {t: {value: new V.Color(t)}, h: {value: new V.Color(h)}, g: {value: new V.Color(g)}},
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 t,h,g;void main(){vec3 v=normalize(d);vec3 c=mix(h*2.2,t*2.2,smoothstep(0.,.6,v.y));c=mix(c,g*.9,smoothstep(.02,-.12,v.y));float m=dot(v,${MDG});c+=vec3(.7,.82,1.)*(smoothstep(.985,.995,m)*${mo.toFixed(1)}+pow(max(m,0.),10.)*.12);gl_FragColor=vec4(c,1.);}`
   })
  );
 e.add(m);
 const p = new V.PMREMGenerator(ren),
  x = p.fromScene(e, 0.02).texture;
 return x;
});
scene.environment = envs[0];
scene.environmentIntensity = 1;
// ---- fixed lights: the count never changes, so shaders never recompile mid-game ----
export const hemi = new V.HemisphereLight('#4a5c7a', '#2a231a', 1),
 moon = new V.DirectionalLight('#8fa6c8', 0.8);
scene.add(hemi, moon, moon.target);
moon.shadow.camera.left = moon.shadow.camera.bottom = -32;
moon.shadow.camera.right = moon.shadow.camera.top = 32;
moon.shadow.camera.near = 5;
moon.shadow.camera.far = 130;
moon.shadow.bias = -0.0008;
moon.shadow.normalBias = 0.06;
moon.shadow.radius = 1.5;
const SP = [];
export const spot = (c, d, a, p) => {
 const l = new V.SpotLight(c, 0, d, a, p, 1.2);
 l.shadow.bias = -0.0015;
 l.shadow.normalBias = 0.03;
 l.shadow.camera.near = 0.25;
 l.shadow.radius = 1.6;
 l.castShadow = true;
 l.shadow.autoUpdate = false;
 {
  const u = l.shadow.updateMatrices;
  l.shadow.updateMatrices = function (o) {
   const d = o.distance;
   o.distance = min(d, l.reach || 18);
   u.call(this, o);
   o.distance = d;
  };
 }
 l.shadow.needsUpdate = true;
 SP.push(l);
 return l;
};
export const pool = Array.from({length: 4}, () => {
 const l = new V.PointLight('#fff', 0, 14, 1.7);
 scene.add(l);
 return l;
});
export function useLamps(list, eyes, n) {
 const a = [];
 for (const l of list) {
  if (l.on === false) continue;
  let d = 1e9;
  for (const e of eyes) d = min(d, hypot(e.x - l.x, e.z - l.z));
  if (d < l.d * 2.6 + 12) a.push([d / l.d, l]);
 }
 a.sort((x, y) => x[0] - y[0]);
 pool.forEach((p, i) => {
  const l = a[i]?.[1];
  if (!l) {
   p.intensity = 0;
   return;
  }
  const f = l.flick && !G.calm ? (sin(n * 0.011 + l.x) * sin(n * 0.0027 + l.z) > l.flick ? 0.18 : 0.92 + 0.08 * sin(n * 0.02 + l.x)) : 1;
  p.position.set(l.x, l.y, l.z);
  p.color.copy(l.c);
  p.intensity = l.i * f;
  p.distance = l.d;
 });
}
// light shafts for torches and headlights: brighter in fog, rain and blown sand
export const beam = (len, r, op, c = '#ffe2b0') => {
 const g = new V.ConeGeometry(r, len, 32, 1, true);
 g.translate(0, -len / 2, 0);
 g.rotateX(PI / 2);
 const m = new V.Mesh(
  g,
  new V.ShaderMaterial({
   transparent: true,
   depthWrite: false,
   blending: V.CustomBlending,
   blendSrc: V.OneFactor,
   blendDst: V.OneFactor,
   blendSrcAlpha: V.ZeroFactor,
   blendDstAlpha: V.OneFactor,
   side: V.DoubleSide,
   uniforms: {c: {value: new V.Color(c)}, o: {value: op}, tN: U.tN, uT: U.t, hz: U.haze},
   vertexShader: `varying vec3 w;varying vec3 n;varying vec3 e;varying float k;void main(){k=-position.z/${len.toFixed(1)};vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;n=normalize(mat3(modelMatrix)*normal);e=cameraPosition-w;gl_Position=projectionMatrix*viewMatrix*q;}`,
   fragmentShader:
    'varying vec3 w,n,e;varying float k;uniform vec3 c;uniform float o,uT,hz;uniform sampler2D tN;void main(){float f=pow(abs(dot(normalize(n),normalize(e))),2.6)*pow(max(0.,1.-k),1.8+hz*.5)*smoothstep(0.,.12,k)*smoothstep(.4,5.,length(e));f*=.4+1.1*texture2D(tN,w.xz*.09+vec2(uT*.04,w.y*.13)).r;gl_FragColor=vec4(c*f*o*hz,0.);}'
  })
 );
 m.frustumCulled = false;
 return m;
};
// ---- film look ----
const mkRT = (w, h, o = {}) => new V.WebGLRenderTarget(max(2, w), max(2, h), {type: V.HalfFloatType, depthBuffer: false, ...o});
let rt,
 b1,
 b2,
 b3,
 b4,
 ao,
 ao2,
 ld,
 W = 1,
 H = 1,
 PR = 1,
 ql = Q[1];
const mDown = new V.ShaderMaterial({
 uniforms: {t: {value: null}, p: {value: new V.Vector2()}, k: {value: 0}},
 vertexShader: FV,
 fragmentShader:
  'varying vec2 u;uniform sampler2D t;uniform vec2 p;uniform float k;vec3 ok(vec3 c){return all(lessThan(abs(c),vec3(900.)))?c:vec3(0.);}void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)c+=min(ok(texture2D(t,u+vec2(float(x),float(y))*p*1.4).rgb),vec3(9.))*(2.-abs(float(x)))*(2.-abs(float(y)));c/=16.;if(k>0.)c*=smoothstep(k,k*2.8,max(c.r,max(c.g,c.b)));gl_FragColor=vec4(c,1.);}',
 depthTest: false,
 depthWrite: false
});
// contact shading from the depth picture, half size, then one blur that respects edges
const mAO = new V.ShaderMaterial({
 depthTest: false,
 depthWrite: false,
 defines: {N: 7},
 uniforms: {d: {value: null}, r: {value: new V.Vector4()}, ip: {value: new V.Matrix4()}, sc: {value: 1}, px: {value: new V.Vector2()}},
 vertexShader: FV,
 fragmentShader: `varying vec2 u;uniform sampler2D d;uniform vec4 r;uniform mat4 ip;uniform float sc;uniform vec2 px;${HASH}
vec3 at(vec2 l){l=clamp(l,.002,.998);vec4 p=ip*vec4(l*2.-1.,texture2D(d,r.xy+l*r.zw).r*2.-1.,1.);return p.xyz/p.w;}
void main(){vec3 p=at(u);float z=-p.z;if(z>45.){gl_FragColor=vec4(1.,1.,0.,1.);return;}vec2 e=px*2.;vec3 a=at(u+vec2(e.x,0.))-p,b=p-at(u-vec2(e.x,0.)),c=at(u+vec2(0.,e.y))-p,g=p-at(u-vec2(0.,e.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(g.z)?c:g));float R=.55+z*.02,s=0.,an=hs(gl_FragCoord.xy)*6.283;vec2 k=vec2(r.w/r.z*px.y/px.x,1.)*0.+vec2(1.);
for(int i=0;i<N;i++){float f=(float(i)+.6)/float(N);an+=2.4;vec2 o=vec2(cos(an),sin(an))*sqrt(f)*R*sc/max(z,.35);o.x*=px.x/px.y;vec3 v=at(u+o)-p;float vv=dot(v,v);s+=max(0.,dot(v,n)-.025-z*.0022)/(vv+.03)*smoothstep(R*R*2.6,R*R*.3,vv);}
float q=clamp(1.-s*1.25*R/float(N)*2.,0.,1.);gl_FragColor=vec4(mix(q,1.,smoothstep(20.,45.,z)),fract(z*.25),floor(z*.25)/64.,1.);}`
});
const mBl = new V.ShaderMaterial({
 depthTest: false,
 depthWrite: false,
 uniforms: {t: {value: null}, p: {value: new V.Vector2()}},
 vertexShader: FV,
 fragmentShader:
  'varying vec2 u;uniform sampler2D t;uniform vec2 p;float z(vec4 c){return (floor(c.b*64.+.5)+c.g)*4.;}void main(){vec4 c=texture2D(t,u);float d=z(c),s=0.,w=0.;for(int x=-2;x<=1;x++)for(int y=-2;y<=1;y++){vec4 q=texture2D(t,u+(vec2(x,y)+.5)*p);float k=exp(-abs(z(q)-d)*(5./(1.+d*.2)))+1e-4;s+=q.r*k;w+=k;}gl_FragColor=vec4(s/w,0.,0.,1.);}'
});
export const VW = Array.from({length: 4}, () => ({rect: new V.Vector4(0, 0, 0, 0), fx: new V.Vector4(), x: new V.Vector4()}));
const mOut = new V.ShaderMaterial({
 depthTest: false,
 depthWrite: false,
 defines: {LENS: 1, AO: 1},
 uniforms: {
  t: {value: null},
  b: {value: null},
  b2: {value: null},
  ao: {value: null},
  uT: U.t,
  tN: U.tN,
  ex: {value: 1.35},
  tint: {value: new V.Color(1, 1, 1)},
  lift: {value: new V.Color(0.02, 0.024, 0.03)},
  sat: {value: 1},
  hz: {value: new V.Color()},
  r: {value: VW.map(v => v.rect)},
  fx: {value: VW.map(v => v.fx)},
  vx: {value: VW.map(v => v.x)},
  px: {value: new V.Vector2()},
  gr: {value: 0.02}
 },
 vertexShader: FV,
 fragmentShader: `varying vec2 u;uniform sampler2D t,b,b2,ao,tN;uniform float uT,ex,gr,sat;uniform vec4 r[4],fx[4],vx[4];uniform vec2 px;uniform vec3 tint,lift,hz;${HASH}
// one curve for all channels keeps colours honest: soft shoulder, open shadows
vec3 film(vec3 x){vec3 y=max(x,0.);return clamp((y*(2.35*y+.06))/(y*(2.2*y+.62)+.13),0.,1.);}
vec3 drops(vec2 p,float am,float sp){vec2 g=vec2(9.,5.);p.y+=uT*sp;vec2 q=p*g;float s0=hs(vec2(floor(q.x),3.));q.y+=s0*7.;vec2 i=floor(q),f=fract(q)-.5;float h=hs(i);float t=fract(uT*(.12+.2*h)+h);float x=(h-.5)*.6+sin(q.y*3.+h*20.)*.06;float y=.42-t*.84;vec2 d=(f-vec2(x,y))/vec2(1.,g.y/g.x*1.6);float on=step(h,am);float m=(1.-smoothstep(.05,.1+.05*h,length(d)))*on;float tr=(1.-smoothstep(.0,.035,abs(f.x-x)))*step(y,f.y)*(1.-smoothstep(0.,.5,f.y-y))*on*.35;
vec2 q2=p*vec2(34.,22.)*vec2(1.,1.)-vec2(0.,uT*sp*22.);vec2 j=floor(q2);float h2=hs(j+9.);vec2 d2=fract(q2)-.5-(vec2(hs(j+1.),hs(j+2.))-.5)*.6;float m2=(1.-smoothstep(.08,.22*h2+.09,length(d2)))*step(h2,am*.55)*smoothstep(1.,.3,fract(uT*.13+h2*7.));return vec3(d*m*3.+d2*m2*1.1,max(max(m,m2),tr));}
void main(){vec4 q=vec4(0.,0.,1.,1.),f=vec4(0.),x=vec4(0.);for(int i=0;i<4;i++){vec4 a=r[i];if(a.z>0.&&u.x>=a.x&&u.y>=a.y&&u.x<=a.x+a.z&&u.y<=a.y+a.w){q=a;f=fx[i];x=vx[i];}}
vec2 l=(u-q.xy)/q.zw,c=l-.5,e=q.xy+px,g=q.xy+q.zw-px;l+=f.y*.012*vec2(sin(l.y*9.+uT*1.7),cos(l.x*8.+uT*1.3))*(1.-2.*dot(c,c));
float as=q.z/q.w*px.y/px.x;float sh=max(0.,texture2D(t,clamp(q.xy+l*q.zw,e,g)).a-8.);if(sh>.0){vec2 w=texture2D(tN,vec2(l.x*as,l.y)*1.7+vec2(0.,-uT*.55)).rg-.5;l+=w*.02*min(sh,1.)*vec2(1./as,1.);}
float dr=0.;
#if LENS
if(x.x>.01){vec3 d=drops(vec2(l.x*as,l.y),x.x*.55,.05);l-=d.xy*.16*vec2(1./as,1.);dr=d.z;}
#endif
float ca=.0007+f.x*.012+f.y*.004;vec3 o;o.r=texture2D(t,clamp(q.xy+(l+c*ca)*q.zw,e,g)).r;o.g=texture2D(t,clamp(q.xy+l*q.zw,e,g)).g;o.b=texture2D(t,clamp(q.xy+(l-c*ca)*q.zw,e,g)).b;if(!all(lessThan(abs(o),vec3(900.))))o=texture2D(b,u).rgb;o=min(o,vec3(40.));
#if AO
float a=texture2D(ao,clamp(q.xy+l*q.zw,e,g)).r;o*=mix(a,1.,.12+.5*smoothstep(.6,3.,max(o.r,o.g)));
#endif
vec3 bl=texture2D(b,u).rgb,bw=texture2D(b2,u).rgb;o+=bl*.16+bw*.2;o+=dr*bw*.5;
// grit and frost creeping in from the edges
float ve=length(c*vec2(1.15,1.));if(x.y>.01){float n=texture2D(tN,vec2(l.x*as,l.y)*1.3+vec2(uT*.1,0.)).g*.6+texture2D(tN,vec2(l.x*as,l.y)*4.).a*.4;o=mix(o,hz*(.7+.8*n),clamp(smoothstep(.25,.95,ve+n*.45-.2)*x.y,0.,.85));}
float v=1.-smoothstep(.35,1.05,ve*1.25)*(.5+f.x*.5);o*=v;float L=dot(o,vec3(.3,.59,.11));o=mix(vec3(L),o,sat);o=mix(o,vec3(L)*vec3(1.1,.75,.7),f.z*.75);o=film(o*tint*ex);
o=pow(o,vec3(1./2.2));o=o+lift*(1.-o)*(1.-o);o=mix(o,o*o*(3.-2.*o),.12);o=mix(o,vec3(.28,.015,.01),f.w*smoothstep(.2,.75,length(c)));
float n=hs(floor(u/px)+fract(uT)*vec2(91.,57.))-.5;o+=n*(gr*(1.2-dot(o,vec3(.33)))+f.x*.07);gl_FragColor=vec4(o,dot(o,vec3(.3,.59,.11)));}`
});
// the last pass smooths stair-steps that are left: wires, poles, gun edges
const mFX = new V.ShaderMaterial({
 depthTest: false,
 depthWrite: false,
 uniforms: {t: {value: null}, p: {value: new V.Vector2()}},
 vertexShader: FV,
 fragmentShader: `varying vec2 u;uniform sampler2D t;uniform vec2 p;void main(){vec4 m=texture2D(t,u);float a=texture2D(t,u+vec2(-1.,-1.)*p).a,b=texture2D(t,u+vec2(1.,-1.)*p).a,c=texture2D(t,u+vec2(-1.,1.)*p).a,d=texture2D(t,u+p).a;float lo=min(m.a,min(min(a,b),min(c,d))),hi=max(m.a,max(max(a,b),max(c,d)));if(hi-lo<max(.03,hi*.1)){gl_FragColor=vec4(m.rgb,1.);return;}
vec2 v=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float k=max((a+b+c+d)*.03125,.0078);v=clamp(v/(min(abs(v.x),abs(v.y))+k),-8.,8.)*p;vec4 A=.5*(texture2D(t,u-v*.1667)+texture2D(t,u+v*.1667)),B=A*.5+.25*(texture2D(t,u-v*.5)+texture2D(t,u+v*.5));gl_FragColor=vec4(B.a<lo||B.a>hi?A.rgb:B.rgb,1.);}`
});
/* The last step: a small picture is brought up to the size of the screen along its edges, not across them (the idea of AMD's FSR 1, written fresh):
   twelve points around, a kernel that turns with the edge and gets long and thin on it, no ringing, and a little sharpening */
const mUp = new V.ShaderMaterial({
 depthTest: false,
 depthWrite: false,
 uniforms: {t: {value: null}, s: {value: new V.Vector2()}},
 vertexShader: FV,
 fragmentShader: `varying vec2 u;uniform sampler2D t;uniform vec2 s;
float L(vec3 c){return dot(c,vec3(.3,.59,.11));}
void main(){vec2 P=u*s-.5,B=floor(P),f=P-B;ivec2 b=ivec2(B),m=ivec2(s)-1;vec3 C[16];float l[16];
for(int y=0;y<4;y++)for(int x=0;x<4;x++){int i=y*4+x;if((x==0||x==3)&&(y==0||y==3)){C[i]=vec3(0.);l[i]=0.;continue;}C[i]=texelFetch(t,clamp(b+ivec2(x-1,y-1),ivec2(0),m),0).rgb;l[i]=L(C[i]);}
vec2 g=vec2(0.);float E=0.;
for(int y=1;y<3;y++)for(int x=1;x<3;x++){int i=y*4+x;float k=(x==1?1.-f.x:f.x)*(y==1?1.-f.y:f.y);vec2 d=vec2(l[i+1]-l[i-1],l[i+4]-l[i-4]);float ex=abs(d.x)/(max(abs(l[i+1]-l[i]),abs(l[i]-l[i-1]))+1e-4),ey=abs(d.y)/(max(abs(l[i+4]-l[i]),abs(l[i]-l[i-4]))+1e-4);g+=d*k;E+=(min(ex*ex,1.)+min(ey*ey,1.))*k;}
float q=dot(g,g);vec2 D=q<1e-6?vec2(1.,0.):g/sqrt(q);E=q<1e-6?0.:E*.5;E*=E;
float st=1./max(abs(D.x),abs(D.y)),lob=.5-.29*E,cl=1./lob;vec2 Z=vec2(1.+(st-1.)*E,1.-.5*E);
vec3 a=vec3(0.),lo=min(min(C[5],C[6]),min(C[9],C[10])),hi=max(max(C[5],C[6]),max(C[9],C[10]));float w=0.;
for(int y=0;y<4;y++)for(int x=0;x<4;x++){if((x==0||x==3)&&(y==0||y==3))continue;vec2 o=vec2(x-1,y-1)-f;vec2 v=vec2(dot(o,D),dot(o,vec2(-D.y,D.x)))*Z;float r=min(dot(v,v),cl),p=.4*r-1.,n=lob*r-1.;p*=p;n*=n;float k=(1.5625*p-.5625)*n;a+=C[y*4+x]*k;w+=k;}
vec3 c=clamp(a/w,lo,hi);vec3 av=(C[5]+C[6]+C[9]+C[10])*.25;float ct=L(hi-lo);c+=(c-av)*.35*(1.-smoothstep(.25,.7,ct));gl_FragColor=vec4(clamp(c,0.,1.),1.);}`
});
let ld2 = null,
 up = false;
export function sizeLook(w, h, q, k) {
 W = w;
 H = h;
 ql = Q[q];
 fxLevel.k = ql.fx;
 PR = min(min(devicePixelRatio || 1, 2) * ql.res, Math.sqrt((ql.px * 1e6) / max(1, w * h))) * k;
 G.farK = ql.far;
 const x = max(2, floor(w * PR)),
  y = max(2, floor(h * PR));
 for (const r of [rt, b1, b2, b3, b4, ao, ao2, ld]) {
  r?.depthTexture?.dispose();
  r?.dispose();
 }
 /* the screen itself: real points, but no more than 3.7 million (a million without a graphics card) */ const o = min(
  min(devicePixelRatio || 1, 2),
  Math.sqrt(((GPU.soft ? 1 : 3.7) * 1e6) / max(1, w * h))
 );
 up = PR < o * 0.96 && !G.flat;
 ld2?.dispose();
 ld2 = null;
 ren.setPixelRatio(1);
 if (up) ren.setSize(floor(w * o), floor(h * o), false);
 else ren.setSize(x, y, false);
 G.inner = x + ' x ' + y;
 if (up) ld2 = mkRT(x, y, {type: V.UnsignedByteType});
 rt = mkRT(x, y, {samples: ql.aa, depthBuffer: true});
 if (ql.ao) {
  rt.depthTexture = new V.DepthTexture(x, y, V.UnsignedIntType);
  ao = mkRT(x >> 1, y >> 1, {type: V.UnsignedByteType});
  ao2 = mkRT(x >> 1, y >> 1, {type: V.UnsignedByteType});
 } else ao = ao2 = null;
 ld = mkRT(x, y, {type: V.UnsignedByteType});
 b1 = mkRT(x >> 2, y >> 2);
 b2 = mkRT(x >> 3, y >> 3);
 b3 = mkRT(x >> 4, y >> 4);
 b4 = mkRT(x >> 5, y >> 5);
 if (mAO.defines.N !== ql.ao && ql.ao) {
  mAO.defines.N = ql.ao;
  mAO.needsUpdate = true;
 }
 for (const [k, v] of [
  ['LENS', G.opt?.lens === 0 ? 0 : ql.lens],
  ['AO', ql.ao ? 1 : 0]
 ])
  if (mOut.defines[k] !== v) {
   mOut.defines[k] = v;
   mOut.needsUpdate = true;
  }
}
export function setQuality(q, spots) {
 for (const l of spots) {
  l.shadow.map?.dispose();
  l.shadow.map = null;
  l.shadow.mapSize.setScalar(Q[q].sh);
  l.shadow.needsUpdate = true;
 }
 moon.shadow.intensity = Q[q].moon ? 1 : 0;
 moon.castShadow = true;
 if (Q[q].moon) {
  moon.shadow.map?.dispose();
  moon.shadow.map = null;
  moon.shadow.mapSize.setScalar(Q[q].moon);
  moon.shadow.needsUpdate = true;
 }
}
// everything that lights smoke, rain and snow, gathered once per frame
const v1 = new V.Vector3(),
 v2 = new V.Vector3(),
 v3 = new V.Vector3(),
 v4 = new V.Vector3();
let lit0 = 0,
 lit1 = 0; // lamp shadows reach 18 m (headlights 34) and take turns when more than two lamps are on
function gather() {
 let i = 0;
 lit0 = lit1;
 lit1 = 0;
 const {lp, ld, lc} = LIT;
 for (const l of SP) {
  if (i >= NL - 5) break;
  let on = l.intensity > 0.01;
  for (let o = l; o && on; o = o.parent) on = o.visible;
  if (on) lit1++;
  l.shadow.autoUpdate = on && (lit0 < 3 || l.fresh !== true || (frame + lit1) % 2 === 0);
  l.fresh = on;
  if (!on) continue;
  l.getWorldPosition(v1);
  l.target.getWorldPosition(v2).sub(v1).normalize();
  lp.value[i].set(v1.x, v1.y, v1.z, l.distance || 40);
  ld.value[i].set(v2.x, v2.y, v2.z, cos(l.angle));
  const k = l.intensity * 0.06 * (l.fk || 1);
  lc.value[i].set(l.color.r * k, l.color.g * k, l.color.b * k, lerp(cos(l.angle), 1, 0.25 + 0.6 * l.penumbra));
  i++;
 }
 for (const l of [...pool, flashL]) {
  if (l.intensity < 0.5) continue;
  const k = l.intensity * 0.045;
  lp.value[i].set(l.position.x, l.position.y, l.position.z, l.distance);
  ld.value[i].set(0, -1, 0, -3);
  lc.value[i].set(l.color.r * k, l.color.g * k, l.color.b * k, -2);
  i++;
 }
 for (; i < NL; i++) lp.value[i].w = 0;
}
let frame = 0;
const expo = p => {
 for (let i = 0; i < 3; i++) {
  const c = U.cover.value[i];
  if (p.x > c.x && p.x < c.y && p.z > c.z && p.z < c.w && p.y < U.coverY.value.getComponent(i)) return 0;
 }
 v1.copy(p).applyMatrix4(U.cab.value);
 return Math.abs(v1.x) < 1.05 && v1.z > -1.35 && v1.z < 1.3 && v1.y < 2.55 && v1.y > 0.2 ? 0 : 1;
};
/** build every surface for n players beside the game, so that nothing has to be built in the middle of a drive. Says when it is done */
export function buildShaders(n) {
 let on = 0;
 scene.traverseVisible(o => {
  if (o.isSpotLight && o.torch) on++;
 });
 const T = [];
 for (let i = on; i < n; i++) {
  const l = spot('#fff', 10, 0.4, 0.8);
  SP.pop();
  l.position.y = -99;
  scene.add(l);
  T.push(l);
 }
 const cam = new V.PerspectiveCamera(60, 1, 0.1, 50);
 ren.setRenderTarget(rt);
 let p;
 try {
  p = ren.compileAsync(scene, cam);
 } catch {
  p = Promise.resolve();
 }
 ren.setRenderTarget(null);
 for (const l of T) {
  scene.remove(l);
  l.dispose();
 }
 return Promise.race([p, new Promise(r => setTimeout(r, 20000))]);
}
export function drawViews(views) {
 if (!G.lookReady || G.building) {
  ren.setRenderTarget(null);
  ren.setClearColor('#000', 1);
  ren.clear();
  return;
 }
 const w = rt.width,
  h = rt.height;
 frame++;
 ren.info.reset();
 gather();
 moon.shadow.autoUpdate = false;
 if (ql.moon && (frame % ql.skip === 0 || frame < 4)) moon.shadow.needsUpdate = true;
 ren.shadowMap.needsUpdate = true;
 let i = 0;
 for (const v of VW) v.rect.set(0, 0, 0, 0);
 for (const {cam, x, y, cw, ch, fx, pre} of views) {
  const X = floor((x * w) / W),
   Y = floor(h - ((y + ch) * h) / H),
   CW = max(2, floor((cw * w) / W)),
   CH = max(2, floor((ch * h) / H));
  rt.scissorTest = true;
  rt.viewport.set(X, Y, CW, CH);
  rt.scissor.set(X, Y, CW, CH);
  ren.setRenderTarget(rt);
  U.h.value = CH / (2 * Math.tan((cam.fov * PI) / 360));
  ren.setClearColor(scene.fog.color, 1);
  ren.clear();
  pre?.();
  ren.render(scene, cam);
  const v = VW[i++];
  v.rect.set(X / w, Y / h, CW / w, CH / h);
  v.fx.copy(fx);
  v.cam = cam;
  v.px = [X, Y, CW, CH];
  v1.setFromMatrixPosition(cam.matrixWorld);
  const e = expo(v1);
  v.x.set(e * G.rain, e * max((G.storm || 0) * 0.75, G.snow > 0.7 ? (G.snow - 0.7) * 1.3 : 0), e, 0);
 }
 if (ql.ao) {
  mAO.uniforms.d.value = rt.depthTexture;
  for (let j = 0; j < i; j++) {
   const v = VW[j],
    [X, Y, CW, CH] = v.px;
   mAO.uniforms.r.value.copy(v.rect);
   mAO.uniforms.ip.value.copy(v.cam.projectionMatrixInverse);
   mAO.uniforms.sc.value = 0.5 / Math.tan((v.cam.fov * PI) / 360);
   mAO.uniforms.px.value.set(1 / CW, 1 / CH);
   passView(mAO, ao, X >> 1, Y >> 1, CW >> 1, CH >> 1);
  }
  ao.scissorTest = false;
  mBl.uniforms.t.value = ao.texture;
  mBl.uniforms.p.value.set(1 / ao.width, 1 / ao.height);
  pass(mBl, ao2);
  mOut.uniforms.ao.value = ao2.texture;
 }
 const chain = [
  [rt, b1, 1],
  [b1, b2, 0],
  [b2, b3, 0],
  [b3, b4, 0]
 ];
 for (const [a, b, k] of chain) {
  mDown.uniforms.t.value = a.texture;
  mDown.uniforms.p.value.set(1 / a.width, 1 / a.height);
  mDown.uniforms.k.value = k;
  pass(mDown, b);
 }
 mOut.uniforms.t.value = rt.texture;
 mOut.uniforms.b.value = b2.texture;
 mOut.uniforms.b2.value = b4.texture;
 mOut.uniforms.px.value.set(1 / w, 1 / h);
 mOut.uniforms.gr.value = G.opt?.grain === 0 ? 0 : G.calm ? 0.008 : 0.018;
 pass(mOut, ld);
 mFX.uniforms.t.value = ld.texture;
 mFX.uniforms.p.value.set(1 / w, 1 / h);
 if (!up) {
  pass(mFX, null);
  return;
 }
 pass(mFX, ld2);
 mUp.uniforms.t.value = ld2.texture;
 mUp.uniforms.s.value.set(w, h);
 pass(mUp, null);
}
// ---- places and weather ----
const C = c => new V.Color(c),
 PL = [
  {
   fog: C('#10131c'),
   top: C('#050912'),
   hor: C('#171c29'),
   lum: C('#2a3448'),
   d: 0.024,
   hm: C('#6078a0'),
   hg: C('#46362a'),
   hi: 0.95,
   mi: 1.35,
   ex: 1.5,
   sat: 1.02,
   tint: C('#fffaf4'),
   lift: C('#1c222c')
  },
  {
   fog: C('#0e1517'),
   top: C('#050a0d'),
   hor: C('#111a1c'),
   lum: C('#222c30'),
   d: 0.043,
   hm: C('#587480'),
   hg: C('#262d20'),
   hi: 1.15,
   mi: 0.85,
   ex: 1.6,
   sat: 0.9,
   tint: C('#f4fffb'),
   lift: C('#182224')
  },
  {
   fog: C('#1a2129'),
   top: C('#090d13'),
   hor: C('#1d252f'),
   lum: C('#2b353f'),
   d: 0.04,
   hm: C('#7f97b4'),
   hg: C('#505f70'),
   hi: 0.68,
   mi: 0.75,
   ex: 1.3,
   sat: 0.72,
   tint: C('#f7faff'),
   lift: C('#1c242e')
  },
  {
   fog: C('#1d1917'),
   top: C('#0b0a0c'),
   hor: C('#2b211c'),
   lum: C('#33291f'),
   d: 0.045,
   hm: C('#8a8078'),
   hg: C('#3a3029'),
   hi: 1.05,
   mi: 0.7,
   ex: 1.45,
   sat: 0.92,
   tint: C('#fff6ec'),
   lift: C('#221d1c')
  }
 ],
 DAWN = {fog: C('#4b4a50'), top: C('#26344a'), hor: C('#8f6a58'), lum: C('#6b625f'), hm: C('#a8a6ac'), hg: C('#5a4c44')};
// fog: times the usual thickness. bolt: seconds between strikes on average
const WT = {
 clear: {fog: 0.75, cloud: 0.12, wind: 0.8, dust: 0.2},
 haze: {fog: 1.25, cloud: 0.35, wind: 2, dust: 1},
 dry: {fog: 1, cloud: 0.8, wind: 1.7, dust: 0.5, bolt: 7},
 sandstorm: {fog: 1.1, cloud: 0.45, wind: 3.2, dust: 0.6, storm: 1},
 drizzle: {fog: 1.1, cloud: 0.8, wind: 1, rain: 0.3, wet: 0.75},
 rain: {fog: 1.15, cloud: 0.92, wind: 1.6, rain: 0.62, wet: 1},
 thunder: {fog: 1.35, cloud: 1, wind: 2.8, rain: 1, wet: 1, bolt: 9, dark: 0.85},
 mist: {fog: 2.1, cloud: 0.6, wind: 0.4, wet: 0.7},
 still: {fog: 0.7, cloud: 0.15, wind: 0.5, snow: 0.06},
 flurry: {fog: 0.9, cloud: 0.6, wind: 1.2, snow: 0.4},
 snow: {fog: 1.1, cloud: 0.9, wind: 2, snow: 0.8},
 blizzard: {fog: 2.15, cloud: 1, wind: 4.2, snow: 1},
 fog: {fog: 2.1, cloud: 0.8, wind: 0.5, ash: 0.3, wet: 0.25},
 ash: {fog: 1, cloud: 0.7, wind: 1.1, ash: 1},
 smoke: {fog: 1.5, cloud: 0.9, wind: 1.4, ash: 0.7}
};
export const WEATHER = Object.keys(WT);
const PLAN = [
 ['clear', 'clear', 'haze', 'dry'],
 ['rain', 'thunder', 'rain', 'mist', 'thunder', 'drizzle'],
 ['flurry', 'snow', 'blizzard', 'still', 'snow'],
 ['fog', 'ash', 'smoke', 'ash']
];
const now = {fog: 0.75, cloud: 0.12, wind: 0.8, dust: 0.2, rain: 0, snow: 0, ash: 0, wet: 0, dark: 1, bolt: 0},
 stm = {k: 0, on: false, f: 0, a: 0.35, t: 0, done: false};
let wn = 'clear',
 wt = 0,
 wp = -1,
 forced = false,
 lastN = 0,
 bT = 5,
 splT = 0;
// setWeather(name): hold one kind of weather (tests, story). setWeather(null) gives control back. fast=true skips the fade
export function setWeather(k, fast = true) {
 forced = !!k;
 if (!k) {
  wt = 0;
  return;
 }
 wn = k;
 const w = WT[k];
 if (!w) return;
 if (fast) {
  for (const i in now) now[i] = w[i] ?? (i === 'dark' ? 1 : 0);
  stm.on = stm.k = w.storm ? 1 : 0;
  stm.f = w.storm ? 9999 : -9999;
 } else if (w.storm) stormIn();
}
// the front starts far ahead and rolls towards the truck
export function stormIn(dist = 230) {
 stm.on = true;
 stm.k = 0.02;
 stm.t = 0;
 stm.a = (rnd() - 0.5) * 0.7;
 stm.d = -dist;
}
G.vis = 60;
G.storm = 0;
G.weather = 'clear';
const col = C('#000'),
 mix4 = (o, k, f, w, c, dn) => {
  o.copy(PL[0][k]).lerp(PL[1][k], f).lerp(PL[2][k], w).lerp(PL[3][k], c);
  if (dn && DAWN[k]) o.lerp(DAWN[k], dn);
  return o;
 };
export function mood(s, n, d) {
 const f = smooth(300, 370, s),
  w = smooth(640, 700, s),
  c = smooth(975, 1050, s),
  dn = smooth(1360, 1650, s) * 0.8,
  mx = k => lerp(lerp(lerp(PL[0][k], PL[1][k], f), PL[2][k], w), PL[3][k], c),
  pl = s < 340 ? 0 : s < 665 ? 1 : s < 1010 ? 2 : 3,
  play = G.mode === 'play',
  NK = play ? G.mod.dark : 0;
 // which weather now
 if (!forced) {
  if (pl !== wp || s < lastN - 60) {
   wp = pl;
   wt = 0;
   if (s < lastN - 60) {
    stm.done = false;
    stm.on = false;
    stm.k = 0;
   }
   wn = PLAN[pl][0];
  } else if (play && G.mod.storm) wn = ['dry', 'thunder', 'blizzard', 'smoke'][pl];
  else if (play && (wt += d) > 38 + 18 * sin(s)) {
   wt = 0;
   const o = PLAN[pl].filter(k => k !== wn);
   wn = o[floor(rnd() * o.length)];
  }
  if (play && pl === 0 && !stm.done && s > (G.mod.storm ? -370 : -235) && s < 30 && G.t > (G.mod.storm ? 4 : 10)) {
   stm.done = true;
   stormIn();
  }
  if (play && pl === 2 && s > 885 && s < 960 && wn !== 'blizzard') {
   wn = 'blizzard';
   wt = 0;
  }
 }
 lastN = s;
 const T = WT[wn],
  e = k => ease(k, d);
 for (const k in now) {
  const t = T[k] ?? (k === 'dark' ? 1 : 0);
  now[k] += (t - now[k]) * e(k === 'wet' ? (t > now.wet ? 0.12 : 0.03) : 0.16);
 }
 // sandstorm: the front rolls in at 13 m/s, stays, then thins out
 const here = () => -s * cos(stm.a) + roadX(s) * sin(stm.a);
 if (stm.on && !(forced && stm.f > 9000)) {
  stm.t += d;
  if (stm.d) {
   stm.f = here() + stm.d;
   stm.d = 0;
  }
  stm.f += 13 * d;
  const out = G.mod.storm ? s > 325 : s > 105 || stm.t > 150;
  stm.k = clamp(stm.k + (out ? -0.09 : 0.12) * d, 0, 1);
  if (out && stm.k <= 0) {
   stm.on = false;
   wn = 'haze';
  }
 } else if (!stm.on) {
  stm.k = max(0, stm.k - d * 0.2);
  if (stm.k <= 0) stm.f = -9999;
 }
 const inside = stm.k * smooth(-4, 16, stm.f - here());
 G.storm = inside;
 G.flash = max(0, G.flash - d * (G.flash > 0.6 ? 4.5 : 1.5));
 const age = 1 - G.flash,
  fl = G.flash > 0.02 ? (G.calm ? G.flash * 0.3 : G.flash * G.flash * (sin(n * 0.09) > -0.35 ? 1 : 0.3) * (age > 0.25 && age < 0.42 ? 0.35 : 1)) : 0;
 if (G.flash < 0.35) bolt.visible = false;
 U.flash.value = fl;
 if (fl > 0.02) SKY.bd.value.set(boltAt.x - roadX(s), 30, boltAt.z + s);
 const fg = scene.fog;
 mix4(fg.color, 'fog', f, w, c, dn);
 const st = now.cloud;
 fg.color.multiplyScalar(1 + 0.35 * G.snow - 0.1 * st);
 fg.color.r += fl * 0.09;
 fg.color.g += fl * 0.11;
 fg.color.b += fl * 0.16;
 const dens = mx('d') * now.fog * (1 + 0.1 * sin(n * 0.0004)) * (1 - dn * 0.35);
 fg.density = dens;
 setFogDensity(dens);
 mix4(SKY.top.value, 'top', f, w, c, dn);
 mix4(SKY.hor.value, 'hor', f, w, c, dn);
 SKY.hor.value.r += fl * 0.05;
 SKY.hor.value.g += fl * 0.06;
 SKY.hor.value.b += fl * 0.09;
 mix4(SKY.lum.value, 'lum', f, w, c, dn);
 if (inside > 0.01) {
  const q = min(1, inside * 1.1);
  SKY.top.value.lerp(col.setRGB(0.02, 0.013, 0.0075), q);
  SKY.hor.value.lerp(col.setRGB(0.04, 0.026, 0.0145), q);
  SKY.lum.value.lerp(col.setRGB(0.045, 0.029, 0.016), q);
 }
 SKY.cl.value = st;
 SKY.st.value = max(0, 1 - st * 0.8) * (1 - dn) * (1 - inside);
 // the city burns behind the towers, and later the sun
 const gl = c * (1 - dn) * (0.8 + (G.calm ? 0 : 0.12 * sin(n * 0.0021) + 0.08 * sin(n * 0.0057))),
  gv = SKY.glow.value.setRGB(0.17 * gl + 0.4 * dn, 0.058 * gl + 0.22 * dn, 0.016 * gl + 0.1 * dn);
 SKY.gd.value.set(lerp(-0.55, 0.12, dn), 0.06, -1).normalize();
 const oc = 1 - inside,
  gk = smooth(0.035, 0.085, dens) * (1 - dn);
 FOG.set(
  [gv.r * (0.15 + 0.13 * gk) * oc, gv.g * (0.16 + 0.13 * gk) * oc, gv.b * (0.2 + 0.12 * gk) * oc, 0, SKY.gd.value.x, SKY.gd.value.y, SKY.gd.value.z, 0],
  8
 );
 gv.multiplyScalar(1 - 0.52 * gk);
 const sc = SKY.lum.value;
 FOG.set([sin(stm.a), cos(stm.a), stm.f, stm.k * 0.13, 0.04 + fl * 0.2, 0.026 + fl * 0.2, 0.0145 + fl * 0.24, 0.035], 0);
 const wd = stm.f - here();
 if (stm.k > 0 && wd < 25 && stm.f < 9000) {
  const x0 = roadX(s),
   z0 = -s;
  drawWall(
   x0 + sin(stm.a) * (wd - 14),
   ground(x0, z0) - 2,
   z0 + cos(stm.a) * (wd - 14),
   stm.a,
   min(1, stm.k * 3) * smooth(25, 2, wd),
   col.set('#5a4430').multiplyScalar(0.62)
  );
 } else if (wall[0].visible) drawWall(0, -900, 0, 0, 0, sc);
 mix4(hemi.color, 'hm', f, w, c, dn);
 mix4(hemi.groundColor, 'hg', f, w, c, dn);
 hemi.intensity = mx('hi') * 1.3 * now.dark * (1 + dn * 1.6) * (1 - 0.25 * inside) * (1 - 0.62 * NK) + fl * 2.2;
 moon.intensity = mx('mi') * (1 - st * 0.62) * (1 - dn * 0.5) * (1 - inside * 0.92) * (1 - 0.85 * NK) + fl * 11;
 moon.color.set(fl > 0.05 ? '#cfe0ff' : '#9fb6da');
 if (inside > 0.02) hemi.color.lerp(col.set('#c08a55'), inside * 0.6);
 scene.environment = envs[s < 335 ? 0 : s < 660 ? 1 : s < 1010 ? 2 : 3];
 scene.environmentIntensity = (1.05 - 0.3 * st) * (1 - 0.5 * inside) * (1 - 0.5 * NK) + fl * 5 + dn * 1.4;
 const gust = 1 + 0.4 * sin(n * 0.0007) * sin(n * 0.00023 + 1) + 0.18 * sin(n * 0.0019);
 G.wind = (now.wind + inside * 3.2) * gust;
 U.wind.value += (G.wind - U.wind.value) * ease(0.6, d);
 U.wet.value = now.wet * (1 - w * (1 - c));
 G.rain = now.rain * (1 - w);
 G.snow = now.snow * w * (1 - c);
 G.dust = now.dust * (1 - f) * (1 - inside);
 G.ash = now.ash * c;
 G.weather = inside > 0.3 ? 'sandstorm' : wn;
 WX.rain.set(G.rain, d);
 WX.snow.set(G.snow, d);
 WX.dust.set(G.dust, d);
 WX.sand.set(inside, d);
 WX.ash.set(G.ash, d);
 U.t.value = (n / 1000) % 3600;
 U.haze.value = lerp(U.haze.value, clamp(0.55 + dens * 13 + inside * 1.1 + G.rain * 0.5, 0.6, 2.4), ease(1, d));
 LIT.amb.value
  .copy(hemi.color)
  .lerp(hemi.groundColor, 0.35)
  .multiplyScalar(hemi.intensity * 0.28);
 LIT.key.value.copy(moon.color).multiplyScalar(moon.intensity * 0.2);
 const o = mOut.uniforms;
 o.ex.value = (mx('ex') * (1 + 0.12 * inside) * (G.opt?.bright ?? 100)) / 100;
 o.sat.value = (mx('sat') * (1 - 0.1 * inside) * (G.opt?.sat ?? 100)) / 100;
 mix4(o.tint.value, 'tint', f, w, c);
 mix4(o.lift.value, 'lift', f, w, c);
 {
  const b = ((G.opt?.bright ?? 100) - 100) / 100;
  if (b > 0) o.lift.value.addScalar(b * 0.05);
 }
 o.hz.value.set(G.snow > 0.5 ? '#8fa0b2' : '#8a6238').multiplyScalar(G.snow > 0.5 ? 0.35 : 0.3);
 const q = 2.8,
  sw = stm.k * 0.13 * smooth(-4, 16, stm.f - here()),
  d2 = dens * dens;
 G.vis = clamp(((-sw + sqrt(sw * sw + 4 * d2 * q)) / (2 * d2)) * 0.74 * (1 - 0.22 * G.rain) * (1 - 0.3 * G.snow) * (1 - 0.2 * G.dust), 6, 44 + 30 * dn);
 // lightning outside the forest (the story aims the forest ones)
 if (play && now.bolt > 0.5 && pl !== 1 && (bT -= d) < 0) {
  bT = now.bolt * (0.4 + 1.3 * rnd());
  const a = (rnd() - 0.5) * 1.9,
   e = 70 + rnd() * 110,
   x = roadX(s) - sin(a) * e,
   z = -s - cos(a) * e;
  strike(x, z, ground(x, z));
  S.thunder(clamp(1.2 - e / 170, 0.3, 1), e / 170);
 }
 const eye = VW[0].cam ? v3.setFromMatrixPosition(VW[0].cam.matrixWorld) : v3.set(roadX(s), 2, -s);
 if (G.rain > 0.15 && (splT -= d) < 0) {
  splT = 0.03;
  for (const v of VW) {
   if (!v.cam || !v.rect.z) continue;
   v4.setFromMatrixPosition(v.cam.matrixWorld);
   const e = v.cam.matrixWorld.elements;
   for (let i = 0; i < 3 * G.rain + 1; i++) {
    const r = 1.5 + rnd() * 9,
     a = (rnd() - 0.5) * 1.8,
     fx = -e[8],
     fz = -e[10],
     l = hypot(fx, fz) || 1,
     x = v4.x + ((fx * cos(a) - fz * sin(a)) / l) * r,
     z = v4.z + ((fx * sin(a) + fz * cos(a)) / l) * r,
     y = ground(x, z);
    if (!expo(v2.set(x, y + 0.4, z))) continue;
    puff(x, y + 0.03, z, {vy: 0.9, s: 0.04, g: 0.5, l: 0.13, a: 0.55, r: 0.5, gn: 0.55, b: 0.6, wind: 0, gy: -999});
   }
  }
 }
 stepPuffs(d, eye);
}
