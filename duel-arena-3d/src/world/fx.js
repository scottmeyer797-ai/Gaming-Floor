// Everything that flies, flashes or trails: sparks, ink splashes, blood, dust, shards, shockwaves and the ribbon behind a swinging blade.
import * as THREE from 'three';
import { world, FOG_GLSL } from '../engine/toon.js'; import { ELEMENT, RIBBON, shed, smoulder, burst } from './elements.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), hue = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
export const KIND = { spark: 0, star: 1, flare: 2, mote: 3, ring: 4, puff: 5, drop: 6, splash: 7, shard: 8, slash: 9, orb: 10, rune: 11, ward: 12 };
const GLOW = new Set([0, 1, 2, 3, 4, 9, 10, 11, 12]);

const vert = /* glsl */`
attribute vec4 aPos, aVel, aLook; attribute vec4 aCol; varying vec2 q; flat varying float vKind; varying float vAge, vSeed; varying vec3 vC, vW; varying float vSun;
uniform vec3 uSun;
void main(){                                                 // aPos: xyz size, aVel: xyz stretch, aLook: kind age(0..1) spin seed
  q = position.xy * 2.; vKind = aLook.x; vAge = aLook.y; vSeed = aLook.w; vC = aCol.rgb;
  vec3 c = aPos.xyz, r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), w; float s = aPos.w;
  if (vKind > 3.5 && vKind < 4.5) w = c + vec3(position.x, 0., position.y) * 2. * s;                                            // ring lies on the ground
  else if (vKind > 10.5) { vec3 z = normalize(aVel.xyz), x = normalize(cross(abs(z.y) > .9 ? vec3(0., 0., 1.) : vec3(0., 1., 0.), z)), y = cross(z, x); w = c + (x * position.x + y * position.y) * 2. * s; }   // a magic circle or ward faces along its (very small) velocity
  else if (vKind < .5 || (vKind > 5.5 && vKind < 6.5)) {                                                                       // stretched along its flight
    vec3 v = aVel.xyz, e = normalize(cameraPosition - c); float l = length(v); vec3 d = l > .001 ? v / l : u; vec3 x = normalize(cross(d, e)); w = c + x * position.x * s + d * position.y * (s + aVel.w * l);
  } else { float a = aLook.z, cs = cos(a), sn = sin(a); vec2 p = mat2(cs, sn, -sn, cs) * (position.xy * vec2(1., vKind > 8.5 && vKind < 9.5 ? aVel.w : 1.)); w = c + (r * p.x + u * p.y) * s; }
  vSun = dot(r, uSun) * .5; vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`;
const NOISE = `float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }`;
const glowFrag = /* glsl */`
varying vec2 q; flat varying float vKind; varying float vAge, vSeed; varying vec3 vC, vW; uniform float uTime; ${NOISE}
void main(){
  float r = length(q), a = atan(q.y, q.x), t = vAge; vec3 c = vC; float g = .9;
  if (vKind < .5) { if (abs(q.x) > (1. - abs(q.y)) * (1. - t * .5)) discard; c = mix(vec3(1.), vC, smoothstep(.0, .5, t + abs(q.x) * .3)); }
  else if (vKind < 1.5) {                                    // spiky impact star
    float k = 11. + floor(vSeed * 6.), id = floor((a / 6.2832 + .5) * k + vSeed), f = abs(fract((a / 6.2832 + .5) * k + vSeed) - .5) * 2., len = (.45 + .55 * h(vec2(id, vSeed * 9.))) * mix(.55, 1., smoothstep(0., .25, t)); float edge = mix(.20, len, pow(1. - f, 1.6)); if (r > edge * (1. - smoothstep(.55, 1., t) * .7)) discard; if (r < edge * smoothstep(.30, 1., t) * 1.02) discard;
    c = r < edge * .62 ? vec3(1.) : vC; }
  else if (vKind < 2.5) {                                    // four-point glint
    float e = pow(abs(q.x), .55) + pow(abs(q.y), .55); float k = 1. - pow(t * 2. - 1., 2.); if (e > .96 * k) discard; c = mix(vC, vec3(1.), step(e, .72 * k)); g = 1.; }
  else if (vKind < 3.5) { if (r > 1. - t * .8) discard; }
  else if (vKind < 4.5) {                                    // ground shockwave
    float R = .10 + .82 * (1. - pow(1. - t, 2.6)), w = .026 * (1. - t) * (.35 + 1.1 * n(vec2(cos(a), sin(a)) * 3.5 + vSeed * 20.)), d = abs(r - R), d2 = abs(r - R * .80); if (d > w && d2 > w * .35) discard; g = .10 * (1. - t); }
  else if (vKind > 11.5) {                                   // magic shield: a disc of six-sided cells, bright at the rim
    if (r > 1.) discard; vec2 p = q * 5.5, s = vec2(1., 1.7320508), A = mod(p, s) - s * .5, B = mod(p - s * .5, s) - s * .5, G = dot(A, A) < dot(B, B) ? A : B, id = p - G; G = abs(G); float d = max(dot(G, s * .5), G.x), wave = .5 + .5 * sin(length(id) * 1.7 - uTime * 7.); if (d < .455 - .05 * wave && r < .93 && h(floor(id * 3.) + floor(uTime * 5.)) < .90) discard; c = r > .93 ? mix(vC, vec3(1.), .6) : mix(vC, vec3(1.), wave * .4); if (n(q * 5. + vSeed * 9.) < t * 1.4 - .4) discard; g = .20; }
  else if (vKind > 10.5) {                                   // magic circle: rings, a star and marks that turn against each other
    if (r > 1.) discard; float T = uTime * .9, line = 9., W = .022 + fwidth(r) * .6; line = min(line, abs(r - .96)); line = min(line, abs(r - .74)); line = min(line, abs(r - .30) + .004); for (int i = 0; i < 6; i++) { float b = float(i) * 1.0471976 + T * .6; line = min(line, r < .74 ? abs(dot(q, vec2(cos(b), sin(b))) - .37) : 9.); }
    float k = fract((a + T) / 6.2831853 * 18.), m = h(vec2(floor((a + T) / 6.2831853 * 18.), 4.)); if (r > .80 && r < .91 && k > .25 && k < .30 + .5 * m && fract(r * 26. * (1. + m)) > .35) line = 0.; if (line > W || (a / 6.2831853 + .5) > t * 6.) discard; c = line < W * .45 ? mix(vC, vec3(1.), .75) : vC; g = .16; }
  else if (vKind > 9.5) {                                    // ball of magic: flat bands with a boiling edge
    float w = n(q * 2.6 + vec2(vSeed * 40., -uTime * 9.)) * .6 + n(q * 5.5 + vec2(uTime * 7., vSeed * 9.)) * .4, R = .62 + .36 * w; if (r > R) discard; float x = r / R; c = x < .42 ? vec3(1.) : x < .66 ? mix(vC, vec3(1.), .55) : x < .88 ? vC : vC * vec3(.62, .5, .7); g = .22; }
  else {                                                     // cut across the screen: a long thin eye shape
    float w = (1. - q.x * q.x) * (1. - smoothstep(.35, 1., t)) ; if (abs(q.y) > w || q.x > mix(-1., 1.6, smoothstep(0., .35, t))) discard; c = abs(q.y) < w * .5 ? vec3(1.) : vC; g = .30; }
  gl_FragColor = vec4(c, g);
}`;
const softFrag = /* glsl */`
varying vec2 q; flat varying float vKind; varying float vAge, vSeed, vSun; varying vec3 vC, vW; uniform vec3 uKey, uFill; ${NOISE} ${FOG_GLSL}
void main(){
  float r = length(q), a = atan(q.y, q.x), t = vAge, e = fwidth(r) * 1.2, al = 1.; vec3 c = vC;
  if (vKind < 5.5) {                                         // cel dust: a few round lobes that break up
    float d = 9.; for (int i = 0; i < 5; i++) { float f = float(i), an = f * 1.257 + vSeed * 6., R = .34 + .16 * h(vec2(f, vSeed)); d = min(d, length(q - vec2(cos(an), sin(an)) * .42 * (.5 + .5 * smoothstep(0., .4, t))) - R); } d = min(d, r - .45); float hole = n(q * 3.2 + vSeed * 30.) ; d = max(d, (smoothstep(.25, 1., t) * 1.15 - hole) * .5);
    al = smoothstep(e, -e, d) * .92; float l = q.y * .8 + q.x * vSun * 1.2 + .15 * (hole - .5); c = mix(vC * vec3(.74, .64, .80), vC * 1.06, smoothstep(.02, .08, l)); }
  else if (vKind < 6.5) { al = smoothstep(1., .82, length(vec2(q.x, q.y))) ; c = mix(vC, vC * 1.35 + .08, step(.25, -q.x) * step(abs(q.y), .5)); }
  else if (vKind < 7.5) {                                    // brush splash
    float R = .30 + .30 * n(vec2(a * 2.4 + 9., vSeed * 31.)) + .52 * pow(n(vec2(a * 6. + 30., vSeed * 17.)), 3.); R *= smoothstep(0., .18, t) * 1.05; float inner = smoothstep(.22, 1., t) * 1.15 * n(q * 3. + vSeed * 9.) ; al = smoothstep(e, -e, r - R) * step(inner, .62); vec2 gg = q * 4.5 + vSeed * 12.; al = max(al, step(.80, h(floor(gg))) * smoothstep(.34, .28, length(fract(gg) - .5)) * step(r, .95 * smoothstep(0., .2, t)) * step(t, .7)); c = mix(vC * .58, vC, smoothstep(.02, .08, R - r)); }
  else { if (abs(q.x) + abs(q.y) * .7 > .9) discard; c = mix(vC * .55, vC * 1.15, step(0., q.x + q.y * .4)); }
  if (al < .02) discard; gl_FragColor = vec4(airTint(c, vW, cameraPosition, .012), al);
}`;
class Pool {                                                 // one draw call for many particles
  constructor(scene, max, glow) {
    this.max = max; this.list = []; const G = this.g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); G.index = q.index; G.setAttribute('position', q.attributes.position); this.a = {}; for (const n of ['aPos', 'aVel', 'aLook', 'aCol']) { const b = this.a[n] = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); b.setUsage(THREE.DynamicDrawUsage); G.setAttribute(n, b); }
    const m = new THREE.ShaderMaterial({ uniforms: world, vertexShader: vert, fragmentShader: glow ? glowFrag : softFrag, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...(glow ? { blending: THREE.NoBlending } : { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }) });
    this.mesh = new THREE.Mesh(G, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = glow ? 9 : 8; scene.add(this.mesh); G.instanceCount = 0;
  }
  add(p) { if (this.list.length >= this.max) this.list.shift(); this.list.push(p); return p; }
  update(dt, land) {
    let n = 0; const { aPos: P, aVel: S, aLook: L, aCol: C } = this.a;
    for (const p of this.list) {
      if (p.once) { if (p.once > 1 && (p.lived = (p.lived || 0) + dt) >= 0.012) continue; p.once = 2; } p.age += dt; if (p.age >= p.life) continue; const x = p.x, v = p.v;
      if (p.g) v.y -= p.g * dt; if (p.drag) v.multiplyScalar(Math.exp(-p.drag * dt)); x.addScaledVector(v, dt); p.rot += (p.spin || 0) * dt; p.size += (p.grow || 0) * dt;
      if (p.g && x.y < 0.02) { if (p.kind === KIND.drop) { land(p); continue; } x.y = 0.02; v.y *= -0.35; v.x *= 0.6; v.z *= 0.6; if (p.kind === KIND.shard && Math.abs(v.y) < 0.4) { p.spin = 0; p.g = 0; v.set(0, 0, 0); } }
      const i = n * 4; P.array[i] = x.x; P.array[i + 1] = x.y; P.array[i + 2] = x.z; P.array[i + 3] = p.size; S.array[i] = v.x; S.array[i + 1] = v.y; S.array[i + 2] = v.z; S.array[i + 3] = p.stretch || 0; L.array[i] = p.kind; L.array[i + 1] = Math.max(0, p.age / p.life); L.array[i + 2] = p.rot; L.array[i + 3] = p.seed; C.array[i] = p.c[0]; C.array[i + 1] = p.c[1]; C.array[i + 2] = p.c[2]; this.list[n++] = p;
    }
    this.list.length = n; this.g.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const k in this.a) { this.a[k].clearUpdateRanges(); this.a[k].addUpdateRange(0, n * 4); this.a[k].needsUpdate = true; }
  }
}
const SUB = 5, KEEP = 36;
export class Trail {                                                // ribbon between the last positions of the blade, smoothed into a clean arc
  constructor(scene) {
    this.pts = []; const n = KEEP * SUB + 1; const G = this.g = new THREE.BufferGeometry(); this.pos = new THREE.BufferAttribute(new Float32Array(n * 6), 3); this.uv = new THREE.BufferAttribute(new Float32Array(n * 6), 3); this.pos.setUsage(THREE.DynamicDrawUsage); this.uv.setUsage(THREE.DynamicDrawUsage); G.setAttribute('position', this.pos); G.setAttribute('arc', this.uv); const I = []; for (let i = 0; i < n - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); G.setIndex(I);
    this.u = { uC: { value: new THREE.Color('#9fd8ff') }, uD: { value: new THREE.Color('#3f7dff') }, uE: { value: new THREE.Color() }, uKind: { value: 0 }, uTime: world.uTime }; this.life = 0.17; this.reach = 1; this.run = 0;
    this.mesh = new THREE.Mesh(G, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.NoBlending, uniforms: this.u, vertexShader: 'attribute vec3 arc; varying vec3 vA; void main(){ vA = arc; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 vA; uniform vec3 uC, uD, uE; uniform int uKind; uniform float uTime; ${NOISE} ${RIBBON} void main(){ float a = vA.x, v = vA.y; if (uKind > 0) { gl_FragColor = ribbon(uKind, a, v, vA.z, uTime, uC, uD, uE); return; } float st = n(vec2(v * 11., a * 2.2 + 3.)) * .75 + n(vec2(v * 29., a * 3.)) * .25; float cut = smoothstep(.10, 1., a) * 1.05; if (st < cut * (1.25 - v * .45)) discard; if (v < .26 + a * .46) discard; vec3 c = mix(uC, uD, smoothstep(.18, .62, a + (1. - v) * .55)); if (v > .93 - a * .10 || a < .045) c = vec3(1.); gl_FragColor = vec4(c, .13 * (1. - a) + .05); }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; this.mesh.visible = false; scene.add(this.mesh);
  }
  // plain steel in the fighter's two colours, or an element
  dress(id, c) { const E = ELEMENT[id]; this.u.uKind.value = E?.n || 0; this.life = E?.life || 0.17; this.reach = E?.reach || 1; this.u.uC.value.set(E ? E.c[0] : c[0]); this.u.uD.value.set(E ? E.c[1] : c[1]); if (E) this.u.uE.value.set(E.c[2]); }
  push(a, b) { const last = this.pts[0]; this.run += last ? last.b.distanceTo(b) : 0; this.pts.unshift({ a: a.clone(), b: b.clone(), t: 0, s: this.run }); if (this.pts.length > KEEP) this.pts.pop(); }
  update(dt, life = this.life) {
    for (const p of this.pts) p.t += dt; while (this.pts.length && this.pts.at(-1).t > life) this.pts.pop(); const P = this.pts, m = P.length; if (m < 2) { this.mesh.visible = false; if (!m) return; return; }
    const cr = (p0, p1, p2, p3, t, k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t); let n = 0;
    for (let i = 0; i < m - 1; i++) for (let s = 0; s < SUB + (i === m - 2 ? 1 : 0); s++) { const t = s / SUB, q = [P[Math.max(0, i - 1)], P[i], P[i + 1], P[Math.min(m - 1, i + 2)]], age = Math.min(1, (P[i].t + (P[i + 1].t - P[i].t) * t) / life); let j = 0; for (const e of ['a', 'b']) { for (const k of ['x', 'y', 'z']) this.pos.array[n * 6 + j++] = cr(q[0][e], q[1][e], q[2][e], q[3][e], t, k); } { const A = this.pos.array, o = n * 6, L = P[i].a.distanceTo(P[i].b), dx = A[o + 3] - A[o], dy = A[o + 4] - A[o + 1], dz = A[o + 5] - A[o + 2], k = L * this.reach / (Math.hypot(dx, dy, dz) || 1); A[o + 3] = A[o] + dx * k; A[o + 4] = A[o + 1] + dy * k; A[o + 5] = A[o + 2] + dz * k; }   // the blade keeps its length between two pictures, so a fast cut leaves a round arc instead of a flat-sided one
      const far = P[i].s + (P[i + 1].s - P[i].s) * t; this.uv.array.set([age, 0, far, age, this.reach, far], n * 6); n++; }
    this.g.setDrawRange(0, (n - 1) * 6); this.pos.needsUpdate = this.uv.needsUpdate = true; this.mesh.visible = true;
  }
}
export class Effects {
  constructor(scene, arena) { this.arena = arena; this.glow = new Pool(scene, 700, true); this.soft = new Pool(scene, 320, false); this.trails = [0, 1, 2, 3].map(() => new Trail(scene));   // 0, 1: the fighters' main weapons, 2, 3: their left hands
    this.blood = '#b3121f'; this.gore = true; this.pools = []; }
  put(kind, x, o = {}) { return (GLOW.has(kind) ? this.glow : this.soft).add({ kind, x: x.clone(), v: o.v || V(), size: o.size ?? 0.1, life: o.life ?? 0.4, age: -(o.wait || 0), rot: o.rot ?? rnd(6.28), spin: o.spin, grow: o.grow, g: o.g, drag: o.drag, stretch: o.stretch, seed: rnd(), c: hue(o.c || '#ffffff') }); }
  sparks(x, dir, n = 18, o = {}) { for (let i = 0; i < n; i++) { const v = V(rnd(-1, 1), rnd(-0.6, 1.2), rnd(-1, 1)).multiplyScalar(o.spread ?? 3.4).addScaledVector(dir, rnd(1, 6) * (o.push ?? 1)); this.put(KIND.spark, x, { v, size: rnd(0.012, 0.026), stretch: 0.045, life: rnd(0.14, 0.46), g: 13, drag: 1.4, c: o.c || (i % 3 ? '#ffc04a' : '#fff2c0') }); } }
  star(x, size, c = '#ffd257', life = 0.17) { this.put(KIND.star, x, { size, life, c }); }
  flare(x, size, c = '#bfe8ff', life = 0.3) { this.put(KIND.flare, x, { size, life, c, rot: 0 }); this.put(KIND.flare, x, { size: size * 0.55, life: life * 0.8, c, rot: Math.PI / 4 }); }
  slash(x, size, rot, c = '#ffffff', life = 0.22) { this.put(KIND.slash, x, { size, life, c, rot, stretch: size > 3 ? 0.022 : 0.036 }); }
  ring(x, z, size, c = '#ffe9b8', life = 0.45) { this.put(KIND.ring, V(x, 0.03, z), { size, life, c }); }
  dust(x, z, n = 5, o = {}) { for (let i = 0; i < n; i++) { const a = rnd(6.28), s = rnd(0.4, 1.5) * (o.speed ?? 1); this.put(KIND.puff, V(x + Math.cos(a) * 0.1, 0.06, z + Math.sin(a) * 0.1), { v: V(Math.cos(a) * s + (o.dx || 0), rnd(0.25, 0.9), Math.sin(a) * s + (o.dz || 0)), size: rnd(0.14, 0.30) * (o.size ?? 1), grow: 0.55 * (o.size ?? 1), life: rnd(0.35, 0.75), drag: 3.2, spin: rnd(-1, 1), c: o.c || '#efd9c0' }); } }
  wound(x, dir, k = 1) {
    if (!this.gore) { this.sparks(x, dir, 10, { c: '#ffffff', spread: 2 }); return; }
    this.put(KIND.splash, x, { size: 0.62 * k, life: 0.30, c: this.blood, v: dir.clone().multiplyScalar(0.8) });
    for (let i = 0; i < 13 * k; i++) this.put(KIND.drop, x, { v: V(rnd(-1, 1), rnd(0, 2.4), rnd(-1, 1)).multiplyScalar(0.9).addScaledVector(dir, rnd(0.8, 3.8) * Math.sqrt(k)), size: rnd(0.018, 0.05), stretch: 0.02, life: 2, g: 11, c: this.blood });
  }
  shed(id, a, b, w) { if (ELEMENT[id]) shed(this, KIND, id, a, b, w); }
  smoulder(id, a, b, dt) { if (ELEMENT[id]) smoulder(this, KIND, id, a, b, dt); }
  burst(id, x, dir) { if (ELEMENT[id]) burst(this, KIND, id, x, dir); }
  drip(x) { if (this.gore) this.put(KIND.drop, x, { v: V(rnd(-0.2, 0.2), 0, rnd(-0.2, 0.2)), size: rnd(0.016, 0.03), stretch: 0.02, life: 2, g: 10, c: this.blood }); }
  pool(x, z, r = 0.55, grow = 5) { if (this.gore) this.pools.push({ x, z, r, t: 0, grow, next: 0 }); }
  shards(x, dir, n = 12, c = '#c9d2e4') { for (let i = 0; i < n; i++) this.put(KIND.shard, x, { v: V(rnd(-2, 2), rnd(0.5, 3.6), rnd(-2, 2)).addScaledVector(dir, rnd(0.5, 3)), size: rnd(0.03, 0.09), life: rnd(0.8, 1.9), g: 10, spin: rnd(-14, 14), c: i % 3 ? c : '#f0c668' }); }
  motes(x, n, c, up = 1) { for (let i = 0; i < n; i++) this.put(KIND.mote, V(x.x + rnd(-0.4, 0.4), x.y + rnd(-0.5, 0.5), x.z + rnd(-0.4, 0.4)), { v: V(rnd(-0.3, 0.3), rnd(0.5, 1.8) * up, rnd(-0.3, 0.3)), size: rnd(0.012, 0.035), life: rnd(0.5, 1.2), c }); }
  // shows one of everything for a single frame while the game loads, so the graphics card has prepared it all before the first blow
  warm() { for (const k of Object.values(KIND)) this.put(k, V(0, 1, 0), { size: 0.2, life: 9, v: V(0, 0.1, 0) }); for (const t of this.trails) for (let i = 0; i < 4; i++) t.push(V(i * 0.1, 1, 0), V(i * 0.1, 1.5, 0)); this.arena.marks?.add(1, 0, 0, 0.3, 0.3, 0, 1); this.update(1 / 60); }
  clear() { this.glow.list.length = this.soft.list.length = 0; this.pools = []; this.trails.forEach(t => { t.pts = []; t.mesh.visible = false; }); this.arena.marks?.clear(); }
  update(dt) {
    const M = this.arena.marks; const land = p => { if (Math.hypot(p.x.x, p.x.z) < 10.6 && M) M.add(p.size > 0.034 ? 0 : 2, p.x.x, p.x.z, p.size * (p.size > 0.034 ? 3.4 : 1.7), p.size * 1.9, Math.atan2(p.v.z, p.v.x), 1); };
    this.glow.update(dt, land); this.soft.update(dt, land); for (const t of this.trails) t.update(dt);
    for (const p of this.pools) { p.t += dt; if (p.t > p.next && p.t < p.grow) { p.next = p.t + 0.12; const k = 1 - Math.pow(1 - p.t / p.grow, 2); p.seed ??= rnd(60); M?.queue.push([1, p.x, p.z, p.r * k, p.r * k, 0, 1, p.seed]); } }
  }
}
