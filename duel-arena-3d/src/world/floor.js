// The duelling floor: paved rings around a compass emblem, one medallion per element, burnt and cracked towards the demon side.
// Joints and lines are computed, not painted, so they stay sharp up close. A second small texture remembers blood and scuffs.
import * as THREE from 'three';
import { world, SHADOW_GLSL, FOG_GLSL } from '../engine/toon.js';
import { SKY_GLSL, skyUniforms } from './sky.js';
export const ELEMENTS = [                                    // opposite elements face each other; the west gap stays open
  { id: 'light', at: 330, sign: '光', c: ['#fffbe0', '#ffd95a', '#f09a2a'] }, { id: 'water', at: 30, sign: '水', c: ['#e8fbff', '#58c8ff', '#2766d8'] },
  { id: 'earth', at: 90, sign: '土', c: ['#fff0c8', '#e0a040', '#8a4a20'] }, { id: 'dark', at: 150, sign: '闇', c: ['#f0c8ff', '#a040e0', '#3a1470'] },
  { id: 'fire', at: 210, sign: '火', c: ['#fff2b0', '#ff8a28', '#e02a18'] }, { id: 'wind', at: 270, sign: '風', c: ['#f0fff0', '#66e08a', '#1f8f68'] },
];
const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }`;
export const SIZE = 22;                                      // metres covered by the marks texture
export function signSheet() {                                // the six brush signs in a row
  const c = document.createElement('canvas'); c.width = 1536; c.height = 256; const q = c.getContext('2d'); q.fillStyle = '#000'; q.fillRect(0, 0, 1536, 256); q.fillStyle = '#fff'; q.font = '216px "Brush", serif'; q.textAlign = 'center'; q.textBaseline = 'middle';
  ELEMENTS.forEach((e, i) => q.fillText(e.sign, i * 256 + 128, 138)); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
export class Marks {                                         // blood, scuffs
  constructor(stage) {
    this.stage = stage; this.rt = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.rt.texture.anisotropy = 4; this.queue = []; this.blank = true;
    this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uAt: { value: new THREE.Vector4() }, uDir: { value: new THREE.Vector2(1, 0) }, uKind: { value: 0 }, uSeed: { value: 0 }, uK: { value: 1 } },
      vertexShader: 'uniform vec4 uAt; uniform vec2 uDir; varying vec2 q; void main(){ q = position.xy; vec2 o = position.xy * uAt.zw; o = vec2(o.x * uDir.x - o.y * uDir.y, o.x * uDir.y + o.y * uDir.x); gl_Position = vec4((uAt.xy + o) / ' + (SIZE / 2).toFixed(1) + ', 0., 1.); }',
      fragmentShader: `varying vec2 q; uniform float uKind, uSeed, uK; ${NOISE}
      void main(){
        float r = length(q), a = atan(q.y, q.x), v = 0.;
        if (uKind < .5) { float e = .34 + .22 * n2(vec2(a * 2.2 + 40., uSeed)) + .40 * pow(n2(vec2(a * 5.5 + 60., uSeed + 3.)), 3.); v = smoothstep(e + .16, e - .16, r); vec2 g = q * 5. + uSeed; float d = h21(floor(g)); vec2 f = fract(g) - .5; v = max(v, step(.80, d) * smoothstep(.36, .06, length(f) / (.35 + d * .6)) * step(r, .95)); }   // splash
        else if (uKind < 1.5) { float e = .80 + .16 * (n2(vec2(a * 1.6 + 30., uSeed)) - .5) * 2.; v = smoothstep(e + .12, e - .12, r); }                    // pool
        else if (uKind < 2.5) { v = smoothstep(1., .35, r); }                                                                                              // drop
        else { float w = abs(q.y + .5 * (n2(vec2(q.x * 3., uSeed)) - .5)); v = smoothstep(.55, .1, w) * smoothstep(1., .5, abs(q.x)) * (.55 + .45 * n2(vec2(q.x * 14., q.y * 5. + uSeed))); }
        gl_FragColor = uKind < 2.5 ? vec4(v * uK, 0., 0., 1.) : vec4(0., v * uK, 0., 1.);
      }` });
  }
  add(kind, x, z, w, h = w, dir = 0, k = 1) { if (this.queue.length < 60) this.queue.push([kind, x, z, w, h, dir, k, Math.random() * 60]); }
  clear() { this.queue = []; this.wipe = true; }
  flush() {
    if (!this.queue.length && !this.wipe && !this.blank) return; const r = this.stage.r, u = this.m.uniforms;
    if (this.wipe || this.blank) { r.setRenderTarget(this.rt); r.setClearColor(0, 1); r.clear(); r.setClearColor(0, 0); this.wipe = this.blank = false; }
    for (const [k, x, z, w, h, d, s, seed] of this.queue.splice(0, 8)) { u.uAt.value.set(x, -z, w, h); u.uDir.value.set(Math.cos(d), -Math.sin(d)); u.uKind.value = k; u.uSeed.value = seed; u.uK.value = s; this.stage.draw(this.m, this.rt); }
  }
}
export function makeFloor(signs, marks) {
  const m = new THREE.ShaderMaterial({ uniforms: { ...world, ...skyUniforms, uSigns: { value: signs }, uMarks: { value: marks }, uBlood: { value: new THREE.Color('#a80f20') }, uElem: { value: ELEMENTS.map(e => new THREE.Color(e.c[1])) }, uAwake: { value: 0.35 } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vW; uniform sampler2D uSigns, uMarks; uniform vec3 uKey, uFill, uBlood, uSun, uElem[6]; uniform float uTime, uAwake; ${SHADOW_GLSL} ${FOG_GLSL} ${SKY_GLSL} ${NOISE}
    float shatter(vec2 x){ vec2 n = floor(x), f = fract(x), mg, mr; float md = 8.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), o = vec2(h21(n + g), h21(n + g + 31.)) * .9, r = g + o - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; } } md = 8.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = mg + vec2(i, j), o = vec2(h21(n + g), h21(n + g + 31.)) * .9, r = g + o - f; if (dot(mr - r, mr - r) > 1e-5) md = min(md, dot(.5 * (mr + r), normalize(r - mr))); } return md; }   // distance to the nearest crack between broken pieces
    void main(){
      vec2 p = vW.xz; float r = length(p), a = atan(p.y, p.x), px = length(fwidth(p)) * .7, glow = 0.; vec3 V = normalize(cameraPosition - vW);
      #define LINE(d, w) ((1. - smoothstep(w, w + px, abs(d))) * min(1., (w) * 2.5 / px))
      // paving stones
      float r0 = r < 6.9 ? 2.16 : 8.16, w = r < 6.9 ? .937 : .885, rr = (r - r0) / w, row = floor(rr) + (r < 6.9 ? 0. : 20.); if (r > 9.94) { row = 40.; w = .78; rr = (r - 9.94) / w; }
      float n = floor(6.28318 * (floor(rr) + .5 + r0 / w) * w / 1.35) + (row > 39. ? 30. : 0.), t = (a / 6.28318 + .5) * n + h21(vec2(row, 3.)), id = floor(t), h = h21(vec2(id, row)), h2 = h21(vec2(id + 7., row + 5.));
      float fx = fract(t), fy = fract(rr), dx = min(fx, 1. - fx) * 6.28318 * r / n, dy = min(fy, 1. - fy) * w, d = min(dx, dy);
      vec2 rad = p / max(r, .001), tan_ = vec2(-rad.y, rad.x), en = dx < dy ? (fx < .5 ? -tan_ : tan_) : (fy < .5 ? -rad : rad);
      float west = smoothstep(1.5, -8.5, p.x + (n2(p * .55) - .5) * 6.);
      vec3 base = mix(vec3(.925, .815, .690), vec3(.965, .870, .755), step(.36, h)); base = mix(base, vec3(.860, .735, .650), step(.78, h)); base = mix(base, vec3(.925, .770, .715), step(.72, h2) * .7);
      vec3 sh = mix(vec3(.560, .455, .600), vec3(.610, .500, .635), step(.5, h));
      base = mix(base, base * vec3(.70, .56, .60), west * .85); sh = mix(sh, vec3(.310, .200, .330), west * .8);
      float br = n2(vec2(dot(p, vec2(.8, .6)) * 1.1, dot(p, vec2(-.6, .8)) * 6.5) + h * 40.); base *= 1. + .035 * (smoothstep(.60, .64, br) - smoothstep(.38, .34, br)) * smoothstep(.05, .01, px);
      float bevel = smoothstep(.030 + px, .030, d) * smoothstep(.05, .015, px); base = mix(base, dot(en, uSun.xz) > .15 ? base * 1.13 : base * .87, bevel * .8);
      float cm = smoothstep(.60, .70, n2(p * .42 + 11.) + west * .32), crack = cm > .01 ? shatter(p * 1.25 + .16 * vec2(n2(p * 5.), n2(p * 5. + 9.))) / 1.25 : 9.; float cw = .004 + .012 * n2(p * 2.6);
      float ink = max(LINE(d, .0085), cm * (1. - smoothstep(cw, cw + .004 + px, crack)) * .85);
      bool inlay = false; vec3 gold = mix(vec3(.96, .78, .42), vec3(1., .92, .62), step(.62, n2(p * 3.1))), goldS = vec3(.62, .38, .36); float ln;
      // element medallions and the engraved band
      if (r > 6.9 && r < 8.16) {
        float k = floor(mod(a + 6.28318, 6.28318) / 1.0471976), ca = (k + .5) * 1.0471976; vec2 c = vec2(cos(ca), sin(ca)); vec2 o = p - c * 7.53; float dd = length(o); vec2 ct = vec2(-c.y, c.x);
        base = mix(vec3(.55, .47, .60), vec3(.45, .34, .44), west); sh = vec3(.30, .22, .38); ink = LINE(crack, .003) * .5;
        float tick = abs(fract(a * 23.873) - .5) * r / 23.873; ln = min(tick, 9.); float b1 = max(LINE(ln, .010) * step(abs(r - 7.53), .20), max(LINE(r - 7.30, .012), LINE(r - 7.76, .012))) * step(.66, dd);
        if (dd < .58) { base = mix(vec3(.24, .18, .32), vec3(.17, .10, .20), west); sh = base * .62; ink = 0.; }
        float g = max(b1, max(LINE(dd - .60, .030), LINE(dd - .50, .008)));
        vec2 gu = vec2(dot(o, ct), dot(o, c)) / .82 + .5; float idx = mod(k + 1., 6.), sg = 0.; if (all(greaterThan(gu, vec2(.02))) && all(lessThan(gu, vec2(.98)))) sg = smoothstep(.42, .58, textureGrad(uSigns, vec2((gu.x + idx) / 6., gu.y), vec2(px * .5 / 6., 0.), vec2(0., px * .5)).r);
        if (g > .5) { base = mix(base, gold, g); sh = mix(sh, goldS, g); inlay = true; }
        int e = int(idx + .5); vec3 ec = e == 0 ? uElem[0] : e == 1 ? uElem[1] : e == 2 ? uElem[2] : e == 3 ? uElem[3] : e == 4 ? uElem[4] : uElem[5]; float pulse = uAwake * (.8 + .2 * sin(uTime * 2.2 + idx)); base = mix(base, ec, sg); sh = mix(sh, ec * .75, sg); glow = sg * pulse;
      }
      // the emblem: a compass with one point for each element; in the middle the sun, golden to the east and eclipsed to the west
      if (r < 2.16) {                                          // every edge fades over one pixel, or it would show as stairs
        #define IN(d) clamp(.5 + (d) / px, 0., 1.)
        base = mix(vec3(.50, .43, .57), vec3(.56, .48, .62), step(.5, n2(p * 1.8))); sh = vec3(.29, .22, .38); ink = LINE(crack, .003) * .4;
        float ka = (floor(mod(a + 6.28318, 6.28318) / 1.0471976) + .5) * 1.0471976; vec2 u = vec2(cos(ka), sin(ka)); float al = dot(p, u), ac = dot(p, vec2(-u.y, u.x));
        float kite = min((al < 1.08 ? mix(.06, .19, (al - .84) / .24) : mix(.19, 0., (al - 1.08) / .68)) - abs(ac), al - .84), point = IN(kite), rays = abs(fract(a * 5.7296) - .5) * r / 5.7296, disc = IN(.80 - r);
        ln = max(max(LINE(r - 1.80, .030), LINE(r - .86, .020)), LINE(rays, .010) * step(1.86, r) * step(r, 2.0)); ln = max(ln, max(LINE(r - 1.32, .009), LINE(r - 1.40, .009)) * (1. - point)); ln = max(ln, max(LINE(kite, .012), IN(min(kite, ac))));
        base = mix(base, vec3(.27, .20, .36), point); sh = mix(sh, vec3(.17, .12, .24), point);
        if (r < .84) {
          float east = IN(p.x), q = fract(a * 2.5465 + .25), ray = (.25 - abs(q - .75)) / 2.5465 * r, sun = max(IN(.50 - r), IN(min(.66 - r, ray))) * east, c = fract(a * 2.5465 + (r - .5) * 1.6), thorn = (.42 * (1. - (r - .48) / .24) - abs(c - .5)) / 2.5465 * r, fire = max(IN(min(.51 - r, r - .40)), IN(min(thorn, r - .45))) * (1. - east);
          vec3 half_ = mix(vec3(.25, .13, .25), vec3(.36, .42, .68), east); half_ = mix(half_, vec3(.09, .04, .11), IN(.41 - r) * (1. - east)); base = mix(mix(base, half_, disc), vec3(.80, .14, .20), fire); sh = mix(mix(sh, half_ * .6, disc), vec3(.46, .07, .18), fire); ink *= 1. - disc; ln = max(ln * (1. - disc), max(sun, LINE(p.x, .010) * disc));
        }
        if (ln > .02) { base = mix(base, gold, ln); sh = mix(sh, goldS, ln); inlay = ln > .5; ink *= 1. - ln; }
      }
      float rings = max(max(LINE(r - 2.10, .045), LINE(r - 6.90, .035)), max(LINE(r - 8.14, .035), LINE(r - 9.92, .055))); if (rings > .02) { base = mix(base, gold, rings); sh = mix(sh, goldS, rings); inlay = rings > .5; ink *= 1. - rings; }
      float rim = max(max(LINE(abs(r - 2.10) - .052, .007), LINE(abs(r - 6.90) - .042, .007)), max(LINE(abs(r - 8.14) - .042, .007), LINE(abs(r - 9.92) - .062, .008))); ink = max(ink, rim);
      vec3 inkc = mix(vec3(.30, .19, .30), vec3(.13, .05, .13), west); base = mix(base, inkc, ink * .80); sh = mix(sh, inkc * .7, ink * .80);
      float lava = west * smoothstep(.62, .80, west) * cm * (1. - smoothstep(cw * 1.6, cw * 1.6 + .012 + px, crack)); base = mix(base, vec3(1., .42, .16), lava); sh = mix(sh, vec3(1., .34, .12), lava); glow = max(glow, lava * (.55 + .25 * sin(uTime * 1.7 + p.x)));
      // blood and scuffs
      vec4 mk = texture2D(uMarks, vec2(p.x, -p.y) / ${SIZE.toFixed(1)} + .5); float bl = mk.r + (n2(p * 13.) - .5) * .16, on = smoothstep(.40, .40 + max(.04, px * 3.), bl);
      base *= 1. + .16 * smoothstep(.25, .6, mk.g + (n2(p * vec2(22., 9.)) - .5) * .5) * (1. - on);
      vec3 bc = mix(uBlood * .62, uBlood, smoothstep(.52, .56, bl)); base = mix(base, bc, on * .94); sh = mix(sh, bc * vec3(.50, .40, .62), on * .94);
      // light
      float lit = smoothstep(.35, .65, sunVisible(vW + vec3(0., .015, 0.), .0012)); vec3 col = mix(sh * uFill, base * uKey, lit);
      if (inlay) { float b = fract(dot(V.xz, vec2(.9, .7)) * 1.6 + dot(p, vec2(.11, .07))); col += vec3(.30, .24, .12) * smoothstep(.42, .46, b) * smoothstep(.60, .56, b) * (.35 + .65 * lit); }
      col += vec3(.95, .55, .55) * on * smoothstep(.70, .74, n2(p * 9. + V.xz * 1.5)) * .22 * smoothstep(.55, .62, bl);
      float fr = pow(1. - abs(V.y), 3.); vec3 R = vec3(-V.x, V.y, -V.z); vec3 sk = textureLod(uSky, skyUv(R), 4.).rgb; float wet = smoothstep(.56, .60, n2(p * .34 + 7.)); col = mix(col, sk, fr * (.14 + .20 * wet) * (1. - west * .35) * (inlay ? 1.6 : 1.));
      col += vec3(.55, .05, .05) * west * .10;
      gl_FragColor = vec4(airTint(col, vW, cameraPosition, .012), clamp(glow, 0., 1.));
    }` });
  const g = new THREE.CircleGeometry(10.72, 96); g.rotateX(-Math.PI / 2); const f = new THREE.Mesh(g, m); f.renderOrder = 2; return f;
}
