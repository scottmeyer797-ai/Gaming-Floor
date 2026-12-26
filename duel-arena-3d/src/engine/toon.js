// The anime look: flat two-tone shading, ink outlines, a gold key light from the east and a red rim from the west.
// Colours are chosen as they should appear on screen, so nothing here converts between colour spaces.
import * as THREE from 'three';
THREE.ColorManagement.enabled = false;

export const world = {                       // shared by every material
  uSun: { value: new THREE.Vector3(0.70, 0.62, 0.34).normalize() },
  uKey: { value: new THREE.Color(1.05, 1.0, 0.93) },
  uFill: { value: new THREE.Color(0.93, 0.92, 1.06) },
  uRimEast: { value: new THREE.Color(1.0, 0.86, 0.56) },
  uRimWest: { value: new THREE.Color(1.0, 0.20, 0.22) },
  uFogColor: { value: new THREE.Color(0.86, 0.66, 0.60) },
  uFogWest: { value: new THREE.Color(0.40, 0.10, 0.16) },
  uShadowMap: { value: null }, uShadowMatrix: { value: new THREE.Matrix4() }, uShadowOn: { value: 1 }, uShadowTexel: { value: 1 / 2048 },
  uAir: { value: new THREE.Vector3(18, 1, 0) },                                       // where the haze begins, how thick it is, unused
  uUnder: { value: new THREE.Vector4(0, 0, 0, 0.4) },                                 // light from below (lava, glowing water); w: how fast it fades with height
  uDeep: { value: new THREE.Vector4(0, 0, 0, -999) }, uDeepR: { value: 10 },          // scenery sinks into this colour below height w
  uLamp: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uLampC: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) }, uLamps: { value: 0 },   // small warm or cold lights: xyz, reach
  uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1280, 720) }, uInk: { value: 1 },
};

export const SHADOW_GLSL = /* glsl */`
uniform highp sampler2DShadow uShadowMap; uniform mat4 uShadowMatrix; uniform float uShadowOn, uShadowTexel;
float sunVisible(vec3 wp, float bias){
  if (uShadowOn < .5) return 1.;
  vec4 c = uShadowMatrix * vec4(wp, 1.); vec3 p = c.xyz / c.w * .5 + .5;
  if (p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1. || p.z > 1.) return 1.;
  p.z -= bias; float s = 0., t = uShadowTexel;
  s += texture(uShadowMap, p); s += texture(uShadowMap, p + vec3(t, t*.4, 0.)); s += texture(uShadowMap, p + vec3(-t*.4, t, 0.));
  s += texture(uShadowMap, p + vec3(-t, -t*.4, 0.)); s += texture(uShadowMap, p + vec3(t*.4, -t, 0.));
  return s * .2;
}`;
export const FOG_GLSL = /* glsl */`
uniform vec3 uFogColor, uFogWest, uAir;
vec3 airTint(vec3 col, vec3 wp, vec3 eye, float density){
  vec3 d = wp - eye; float l = length(d); float west = smoothstep(.25, -.75, d.x / max(l, .001));
  return mix(col, mix(uFogColor, uFogWest, west), 1. - exp(-max(0., l - uAir.x) * density * uAir.y));
}`;

export const LAMP_GLSL = /* glsl */`
uniform vec4 uLamp[6]; uniform vec3 uLampC[6]; uniform int uLamps; uniform vec4 uUnder;
vec3 lampLight(vec3 wp, vec3 N){ vec3 s = vec3(0.); for (int i = 0; i < 6; i++) { if (i >= uLamps) break; vec3 d = uLamp[i].xyz - wp; float l = length(d), k = max(0., 1. - l / uLamp[i].w) * (.45 + .55 * dot(N, d / max(l, .01))); s += uLampC[i] * (smoothstep(.10, .13, k) * .35 + smoothstep(.28, .32, k) * .35 + k * .5); }
  return s + uUnder.rgb * smoothstep(.35, -.65, N.y) * exp(-max(0., wp.y) * uUnder.w); }`;

const toonVert = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
attribute float aMat; attribute vec3 aInfo;
flat varying float vMat; varying vec3 vN, vW, vInfo, vBind;
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vMat = aMat; vInfo = aInfo; vBind = position;
  vec4 w = modelMatrix * vec4(transformed, 1.);
  vN = normalize(mat3(modelMatrix) * objectNormal); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
// palette rows: 0 base+gloss, 1 shade+rim, 2 glow+kind (kind 1 = metal, 2 = hair, 3 = skin)
const toonFrag = /* glsl */`
#include <common>
uniform sampler2D uPal, uFace, uFaceFar; uniform vec3 uSun, uKey, uFill, uRimEast, uRimWest, uHeadPos, uFlash; uniform vec4 uFaceBox; uniform vec2 uFaceCell;
uniform float uTime, uGlow, uFade; uniform mat3 uHeadInv; uniform vec4 uAura; uniform sampler2D uCrest; uniform vec4 uCrestBox, uCrestCol; uniform float uCrestMat;
flat varying float vMat; varying vec3 vN, vW, vInfo, vBind;
${SHADOW_GLSL}
${FOG_GLSL}
${LAMP_GLSL}
#ifdef ENV
uniform vec4 uDeep; uniform float uDeepR;
#endif
float hash3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
  ivec2 m = ivec2(int(vMat + .5), 0);
  vec4 A = texelFetch(uPal, m, 0), B = texelFetch(uPal, m + ivec2(0,1), 0), C = texelFetch(uPal, m + ivec2(0,2), 0);
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  if (!gl_FrontFacing) N = -N;
  float kind = C.a * 255. / 40.;
  vec3 base = A.rgb, shade = B.rgb; float gloss = A.a, rimK = B.a;
  bool hair = kind > 1.5 && kind < 2.5, metal = kind > .5 && kind < 1.5, skin = kind > 2.5;
  float ink = 0.;
#ifdef ENV
  skin = false; metal = kind > .5 && kind < 1.5; float px = length(fwidth(vW));
  if (kind > 3.5) {                                          // painted stone: flat brush patches, strokes, chipped joints
    bool side_ = abs(N.y) < .62; float far = smoothstep(.10, .02, px);
    float big = noise3(vW * .85), str = noise3(side_ ? vec3(vW.x * 1.3, vW.y * 8., vW.z * 1.3) : vec3(vW.x * 1.6, 0., vW.z * 7.));
    float tone = 1. + .075 * (smoothstep(.54, .57, big) - smoothstep(.45, .42, big)) + .05 * (smoothstep(.62, .66, str) - smoothstep(.36, .32, str)) * far;
    if (kind < 4.5 && side_) { float sx = atan(vW.z, vW.x) * length(vW.xz), row = floor(vW.y / .46), u = sx / 1.05 + .5 * mod(row, 2.) + .13 * hash3(vec3(row)), id = floor(u); float dx = min(fract(u), 1. - fract(u)) * 1.05, dy = min(fract(vW.y / .46), 1. - fract(vW.y / .46)) * .46, d = min(dx, dy) - .010 * noise3(vW * 9.); float h = hash3(vec3(id, row, 3.)); tone *= .95 + .10 * h; float ln = (1. - smoothstep(.006, .010 + px, d)) * min(1., .03 / max(px, .001)); base = mix(base, shade * .72, ln * .75); shade *= 1. - .28 * ln; }
    base *= tone; shade *= mix(1., tone, .7);
  }
#endif
  if (skin && vInfo.y > .5) {                               // painted face, projected from the front
    vec2 q = (vBind.xy - uFaceBox.xy) / uFaceBox.zw;
    if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) {
      vec2 cell = (q + uFaceCell) * vec2(.25, .5); float px = 1. / max(length(dFdx(q)), length(dFdy(q)));   // how many pixels wide the face is
      vec4 f = mix(texture2D(uFaceFar, cell), texture2D(uFace, cell), smoothstep(95., 175., px));
      float front = smoothstep(.55, .75, vInfo.y);
      base = mix(base, f.rgb, f.a * front); shade = mix(shade, f.rgb * vec3(.80,.74,.88), f.a * front); ink = f.a * front;
    }
  }
#ifndef ENV
  bool cloth = !hair && !metal && !skin;
  if (cloth || metal) {                                      // painted by hand: soft brush patches along the folds, a fine weave up close, colour that cools towards the ground
    float near = smoothstep(.0045, .0012, length(fwidth(vBind)));
    float n = noise3(vec3(vBind.x * 9., vBind.y * 3.6, vBind.z * 9.) + vMat * 7.), s = noise3(vec3(vBind.x * 34., vBind.y * 7., vBind.z * 34.) + vMat * 3.);
    float tone = 1. + .070 * (smoothstep(.56, .60, n) - smoothstep(.42, .38, n)) + .040 * near * (smoothstep(.62, .66, s) - smoothstep(.34, .30, s));
    if (cloth) tone *= 1. + .030 * near * sin(vBind.y * 1500.) * sin((vBind.x + vBind.z) * 1500.) * smoothstep(.0011, .0004, length(fwidth(vBind)));
    base *= tone; shade *= mix(1., tone, .8); float low = smoothstep(1.05, .05, vBind.y); base *= mix(vec3(1.03, 1.02, 1.0), vec3(.80, .80, .90), low); shade *= mix(vec3(1.0), vec3(.80, .82, .96), low);
  }
#endif
  float crest = 0.;
  if (abs(vMat - uCrestMat) < .5 && vBind.z < uCrestBox.w) { // one brushed sign on the back
    vec2 q = vec2(uCrestBox.x - vBind.x, vBind.y - uCrestBox.y) / uCrestBox.z + .5; if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) { crest = smoothstep(.42, .58, texture2D(uCrest, q).a); base = mix(base, uCrestCol.rgb, crest); shade = mix(shade, uCrestCol.rgb * vec3(.66, .58, .76), crest); }
  }
  float ndl = dot(N, uSun), sun = sunVisible(vW + N * .02, .0016);
  float open = vInfo.x;                                      // baked: how open to the sky this spot is
  float edge = hair ? .05 : skin ? .035 : .03;
  float t = ndl * .5 + .5 - (1. - open) * .34;
  float lit = smoothstep(.50 - edge, .50 + edge, t) * smoothstep(.35, .65, sun);
  vec3 lo = shade * uFill, hi = base * uKey;
#ifndef ENV
  lo = lo * (skin ? 1.20 : 1.06) + uFill * vec3(.040, .046, .066);      // black cloth and shaded faces must still read at night
#endif
  float deep = smoothstep(.10, .16, t + .10 * open);
  vec3 col = mix(mix(lo * vec3(.80,.78,.88), lo, deep), hi, lit);
#ifndef ENV
  float open_ = smoothstep(.35, .65, sun);
  if (!metal) {                                              // a third tone where light turns away, and the warm line anime paints between light and shadow
    col = mix(col, mix(lo, hi, .80), lit * (1. - smoothstep(.60, .60 + edge, t)) * (hair ? .5 : .75));
    float rim_ = smoothstep(.50 - edge * 3.2, .50 - edge * .4, t) * (1. - lit) * open_; col = mix(col, skin ? shade * vec3(1.16, .74, .70) : base * base * 1.08, rim_ * (skin ? .62 : .42) * (1. - ink));
  }
#endif
  vec3 H = normalize(uSun + V);
  if (metal) {                                               // anime metal: hard bands that slide with the view
    vec3 R = reflect(-V, N); float b = R.y * .5 + .5 + R.x * .08;
    vec3 dark = shade * .62, mid = mix(shade, base, .55);
    vec3 mt = mix(dark, mid, smoothstep(.30, .33, b)); mt = mix(mt, base, smoothstep(.52, .55, b));
    mt = mix(mt, dark * 1.25, smoothstep(.66, .675, b) * (1. - smoothstep(.71, .725, b)));
    mt = mix(mt, vec3(1.), smoothstep(.80, .83, b) * gloss);
    col = mix(mt * uFill * .86, mt * uKey, .35 + .65 * lit);
    float s = pow(max(dot(N, H), 0.), 46.); col += smoothstep(.35, .55, s) * gloss * lit * .8;
  } else if (hair) {                                         // the shining ring on anime hair
    vec3 D = normalize(uHeadInv * (vW - uHeadPos)); vec3 S = normalize(uHeadInv * normalize(uSun * .5 + V * .8 + vec3(0., .75, 0.)));
    float r = dot(D, S) + (vInfo.z - .5) * .07 + abs(vInfo.y - .5) * .02;
    float saw = abs(fract(vInfo.z * 7. + vInfo.y) - .5) * .05;                       // jagged edge, a little different on every lock
    float band = smoothstep(.862 + saw, .872 + saw, r) * (1. - smoothstep(.905, .918, r));
    col = mix(col, C.rgb * uKey, band * gloss * (.25 + .75 * lit));
  } else if (gloss > .01) {
    float s = pow(max(dot(N, H), 0.), 26.); col += smoothstep(.45, .6, s) * gloss * lit * .55;
  }
  float fr = 1. - max(dot(N, V), 0.);
  float side = N.x;
  float rw = smoothstep(.60, .70, fr) * smoothstep(-.05, -.45, side), re = smoothstep(.66, .74, fr) * smoothstep(.0, .5, side);
  col = mix(col, uRimWest * 1.15 + base * .25, rw * rimK * .85 * (1. - ink)); col = mix(col, uRimEast * 1.2, re * rimK * .6 * (.35 + .65 * sun) * (1. - ink));
  col += base * lampLight(vW, N);
  col += uCrestCol.rgb * crest * uCrestCol.a * (.8 + .2 * sin(uTime * 3.));
  if (!hair) col += C.rgb * uGlow * (1. + .25 * sin(uTime * 5. + vBind.y * 9.));
  col = mix(col, uAura.rgb, uAura.a * (smoothstep(.45, .8, fr) * .9 + .10));
  col = airTint(col, vW, cameraPosition, .012);
#ifdef ENV
  col = mix(col, uDeep.rgb, smoothstep(0., uDeepR, uDeep.w - vW.y));
#endif
  col = mix(col, uFlash, step(.001, uFlash.r + uFlash.g + uFlash.b));
  if (uFade < 1. && fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) > uFade) discard;
  float shine = hair ? 0. : max(C.r, max(C.g, C.b)) * 1.1 * uGlow; shine += uAura.a * .35 * smoothstep(.5, .85, fr);
  if (metal) shine += smoothstep(.55, .9, pow(max(dot(N, H), 0.), 60.)) * gloss * lit * .45;
  gl_FragColor = vec4(col, clamp(shine, 0., 1.));            // alpha = how much this pixel glows
}`;
const lineVert = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
attribute float aMat; attribute vec3 aInfo;
uniform float uWidth, uInk; uniform vec2 uRes; uniform sampler2D uPal; varying vec3 vCol; varying vec3 vW;
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4(transformed, 1.); vec4 mv = viewMatrix * w;
  vec3 n = normalize(mat3(viewMatrix) * mat3(modelMatrix) * objectNormal);
  float dist = max(.2, -mv.z);
  // about the same thickness on screen at any distance, a little thinner far away
  float px = uWidth * uInk * mix(1., .55, smoothstep(4., 16., dist)) * (.55 + .45 * aInfo.x);
  float world = px * dist / (projectionMatrix[1][1] * uRes.y * .5);
  mv.xyz += n * min(world, .012); mv.z -= min(world, .012) * .35;
  gl_Position = projectionMatrix * mv; vW = w.xyz;
  ivec2 m = ivec2(int(aMat + .5), 1); vec3 s = texelFetch(uPal, m, 0).rgb;
  vCol = s * s * .42 + vec3(.035, .02, .05);
}`;
const lineFrag = /* glsl */`
uniform vec3 uFlash; uniform vec4 uAura, uDeep; uniform float uFade, uDeepR; varying vec3 vCol, vW;
${FOG_GLSL}
void main(){
  if (distance(vW, cameraPosition) < .42) discard;           // no thick inside-out lines on an arm right in front of the eye
  if (uFade < 1. && fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) > uFade) discard;
  vec3 c = mix(vCol, uAura.rgb * 1.6, uAura.a); c = airTint(c, vW, cameraPosition, .012); c = mix(c, uDeep.rgb, smoothstep(0., uDeepR, uDeep.w - vW.y));
  gl_FragColor = vec4(mix(c, uFlash * .0, step(.001, uFlash.r + uFlash.g + uFlash.b)), uAura.a * .5); }`;
const depthVert = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
void main(){
  #include <skinbase_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #ifdef USE_INSTANCING
  transformed = (instanceMatrix * vec4(transformed, 1.)).xyz;
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.);
}`;

const hex = (h, a = 1) => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255, Math.round(a * 255)]; };
// list: [{ c: base, s: shade, gloss, rim, glow, kind }]
export function paletteTexture(list) {
  const w = 32, d = new Uint8Array(w * 3 * 4);
  list.forEach((p, i) => {
    d.set(hex(p.c, p.gloss || 0), i * 4); d.set(hex(p.s, p.rim ?? 0.8), (w + i) * 4);
    const g = hex(p.glow || '#000000'); g[3] = ({ metal: 1, hair: 2, skin: 3, brick: 4, stone: 5 }[p.kind] || 0) * 40; d.set(g, (2 * w + i) * 4);
  });
  const t = new THREE.DataTexture(d, w, 3); t.needsUpdate = true; return t;
}
export function figureUniforms(pal, face) {   // one set per fighter, shared by its body and outline
  return {
    uPal: { value: pal }, uFace: { value: face || null }, uFaceFar: { value: face?.far || face || null }, uFaceBox: { value: new THREE.Vector4(-0.1, 1.5, 0.2, 0.2) }, uFaceCell: { value: new THREE.Vector2(0, 0) },
    uHeadPos: { value: new THREE.Vector3(0, 1.65, 0) }, uHeadInv: { value: new THREE.Matrix3() },
    uCrest: { value: null }, uCrestBox: { value: new THREE.Vector4(0, 0, 1, -99) }, uCrestCol: { value: new THREE.Vector4(1, 1, 1, 0) }, uCrestMat: { value: -9 },
    uFlash: { value: new THREE.Color(0, 0, 0) }, uAura: { value: new THREE.Vector4(1, 0.3, 0.1, 0) }, uGlow: { value: 1 }, uFade: { value: 1 },
  };
}
export const toonMaterial = (own, o = {}) => new THREE.ShaderMaterial({ vertexShader: toonVert, fragmentShader: toonFrag, uniforms: { ...world, ...own }, side: o.side ?? THREE.FrontSide, defines: o.env ? { ENV: 1 } : {} });
export const lineMaterial = (own, width = 2.4) => new THREE.ShaderMaterial({ vertexShader: lineVert, fragmentShader: lineFrag, uniforms: { ...world, ...own, uWidth: { value: width } }, side: THREE.BackSide });
export const depthMaterial = () => new THREE.ShaderMaterial({ vertexShader: depthVert, fragmentShader: 'void main(){ gl_FragColor = vec4(1.); }', side: THREE.DoubleSide, colorWrite: false });
