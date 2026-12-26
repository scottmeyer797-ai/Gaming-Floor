// What each element looks like on a sword: the ribbon it leaves, what flies off the blade, what smoulders on it between swings, and the burst when it lands.
// The six elements of the design notes, plus lightning, which Scott asked for.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a);
// c: bright, main, deep. life: seconds a trail hangs in the air. reach: how far past the tip it may lick (1 = not at all)
export const ELEMENT = {
  fire: { n: 1, c: ['#fff0a0', '#ff7a1c', '#c8160c'], life: 0.36, reach: 1.42 }, water: { n: 2, c: ['#eafcff', '#3fb4ff', '#1b4fd0'], life: 0.38, reach: 1.16 },
  wind: { n: 3, c: ['#f4fff4', '#74eca0', '#1f9a70'], life: 0.34, reach: 1.22 }, earth: { n: 4, c: ['#ffd98a', '#b8793a', '#5a3420'], life: 0.40, reach: 1.20 },
  light: { n: 5, c: ['#fff6c8', '#ffe27a', '#ffab2e'], life: 0.42, reach: 1.25 }, dark: { n: 6, c: ['#e58cff', '#7a1fc8', '#140420'], life: 0.46, reach: 1.40 },
  lightning: { n: 7, c: ['#ffffff', '#8fd0ff', '#6a4bff'], life: 0.30, reach: 1.30 },
};
// vA: x = age 0 (just cut) to 1 (gone), y = 0 hilt, 1 tip, more = past the tip, z = metres travelled along the cut
export const RIBBON = /* glsl */`
vec4 ribbon(int k, float a, float v, float s, float T, vec3 B, vec3 M, vec3 D){
  if (k == 1) {                                              // fire: tongues that rise off the arc and are eaten away from the hilt
    float w = n(vec2(s * 5. , v * 2.2 - T * 5.)) * .65 + n(vec2(s * 12. + 7., v * 5. - T * 9.)) * .35, top = 1.02 + .50 * w * smoothstep(.0, .35, a) * (1. - a * .5); if (v > top || v < .30 + a * .55 - w * .25) discard;
    float heat = (1. - a * 1.15) * .58 + w * .62 - max(0., v - .92) * 1.3 - (1. - smoothstep(.3, .75, v)) * .35; if (heat < .20) discard; vec3 c = heat > .92 ? vec3(1., .98, .86) : heat > .68 ? B : heat > .42 ? M : D; return vec4(c, heat > .42 ? .17 * (1. - a) + .06 : .05); }
  if (k == 2) {                                              // water: a rolling wave in flat bands with a foam crest
    float cr = 1. + .07 * sin(s * 9. - T * 11.) + .05 * sin(s * 21. + T * 7.), lo = .34 + a * .50 + .05 * sin(s * 7. + 2.); if (v > cr || v < lo) discard; float x = (v - lo) / (cr - lo), band = x * 3. + .55 * sin(s * 6. - T * 6.) ; float f = fract(band);
    if (a > .55 && n(vec2(s * 9., v * 9.)) < (a - .55) * 2.4) discard; vec3 c = mix(D, M, step(.45, f)); if (f > .86) c = B; float foam = n(vec2(s * 16., v * 14. - T * 2.)); if (x > .80 - .16 * foam) c = vec3(1.); return vec4(c, x > .7 ? .14 * (1. - a) + .03 : .05); }
  if (k == 3) {                                              // wind: several thin blades of air
    float q = v * 7. + .5 * sin(s * 2.4 + T * 3.), id = floor(q), f = abs(fract(q) - .5) * 2., w = (.62 - .55 * a) * (.35 + .75 * h(vec2(id, 3.))) * smoothstep(.22, .6, v) * 1.35, gap = n(vec2(s * 2.6 + id * 5.3, id)); if (f > w || gap < .26 + a * .45) discard; return vec4(f < w * .30 ? vec3(1.) : M, .10 * (1. - a) + .04); }
  if (k == 4) {                                              // earth: the arc breaks into slabs of rock with hot seams
    vec2 g = vec2(s * 3.1, v * 3.4 + .5 * mod(floor(s * 3.1), 2.)), id = floor(g), f = fract(g) - .5; float r = h(id + 3.1), sz = .60 - a * (.18 + .45 * r); if (v < .36 + .2 * a || v > 1.12 + .1 * r || r < a * .7 - .25) discard; f += (vec2(h(id + 1.7), h(id + 9.2)) - .5) * .18; float d = abs(f.x) * .9 + abs(f.y) * .75 + .18 * max(abs(f.x), abs(f.y)); if (d > sz) discard;
    vec3 c = f.x + f.y > .10 ? M * 1.25 : f.y > -.18 ? M : D; if (d > sz - .07) c = a < .5 ? B : D; return vec4(c, d > sz - .07 && a < .5 ? .30 : .03); }
  if (k == 5) {                                              // light: a clean blazing crescent with rays running off it
    float ray = pow(n(vec2(s * 7., 2.)), 3.) * 1.6 * (1. - a), top = 1.02 + .22 * ray, lo = .30 + .72 * a * a + .10 * (1. - ray); if (v > top || v < lo) discard; float x = (v - lo) / (1.02 - lo); vec3 c = x > .80 ? vec3(1.) : x > .52 ? mix(B, vec3(1.), .45) : x > .22 ? M : D; if (a > .75 && x < .5) discard; return vec4(mix(c, M, a * .35), .13 * (1. - a) + .04); }
  if (k == 6) {                                              // dark magic: a torn black rent with a violet rim, smoke curling both ways
    float w = n(vec2(s * 3.2, v * 3. + T * 2.2)) * .6 + n(vec2(s * 9. - T * 1.5, v * 7.)) * .4, top = 1.04 + .42 * (w - .35) * smoothstep(.05, .5, a), lo = .26 + .50 * a + .34 * (w - .5); if (v > top || v < lo) discard; float hole = w - (a * 1.05 - .22); if (hole < 0.) discard; float e = min(min(top - v, v - lo) * 1.6, hole * .8);
    if (e < .035) return vec4(B, .34 * (1. - a) + .10); if (e < .10) return vec4(M, .16); return vec4(D + M * .10 * step(.55, w), 0.); }
  if (k == 7) {                                              // lightning: jagged bolts that jump to a new shape many times a second, over a faint sheet
    float F = floor(T * 26.), best = 9.; for (int i = 0; i < 4; i++) { float o = float(i) * 13.7 + F * 3.1, u = s * 6.5, j = floor(u), y = mix(h(vec2(j, o)), h(vec2(j + 1., o)), fract(u)); y = mix(.50, 1.28, (float(i) + .1 + y * 1.5) / 5.); if (h(vec2(o, 4.)) < a * .85) continue; best = min(best, abs(v - y) / (i == 2 ? 1.6 : 1.)); }
    float w = .034 * (1. - a * .7); if (best < w * .55) return vec4(vec3(1.), .50); if (best < w * 1.35) return vec4(M, .40); if (best < w * 2.3) return vec4(D, .22); if (a < .34 && v < 1. && v > .55 + a) return vec4(v > .95 ? vec3(1.) : mix(M, D, a * 2.2), .14); discard; }
  discard; return vec4(0.);
}`;
// called for every step of a swing: a = low on the blade, b = the tip, w = how the tip moves
export function shed(fx, K, id, a, b, w) {
  const E = ELEMENT[id], at = (lo = 0.4) => V().lerpVectors(a, b, rnd(lo, 1)), go = (k, r) => w.clone().multiplyScalar(k).add(V(rnd(-r, r), rnd(-r, r), rnd(-r, r))), put = (kind, o) => fx.put(kind, o.x || at(), o), some = (n, f) => { for (let i = 0; i < n || (i === Math.floor(n) && Math.random() < n % 1); i++) f(i); };
  if (id === 'fire') { some(2.5, () => put(K.mote, { v: go(0.10, 0.6).add(V(0, rnd(0.8, 2.2), 0)), size: rnd(0.015, 0.045), life: rnd(0.3, 0.8), c: Math.random() < 0.4 ? E.c[0] : E.c[1] })); some(0.5, () => put(K.puff, { v: V(0, rnd(0.8, 1.5), 0), size: rnd(0.10, 0.2), grow: 0.5, life: rnd(0.3, 0.5), wait: 0.16, c: '#5a3038' })); }
  if (id === 'water') some(3, () => put(K.spark, { x: at(0.8), v: go(0.16, 1.1).add(V(0, 0.8, 0)), size: rnd(0.02, 0.045), stretch: 0.03, life: rnd(0.35, 0.7), g: 9, c: Math.random() < 0.5 ? E.c[0] : E.c[1] }));
  if (id === 'wind') some(1.2, () => put(K.spark, { v: go(0.30, 0.4), size: 0.014, stretch: 0.10, life: rnd(0.2, 0.4), drag: 2, c: Math.random() < 0.5 ? E.c[0] : E.c[1] }));
  if (id === 'earth') { some(0.9, () => put(K.shard, { x: at(0.6), v: go(0.14, 1).add(V(0, 1, 0)), size: rnd(0.03, 0.085), life: rnd(0.6, 1.1), g: 10, spin: rnd(-12, 12), c: Math.random() < 0.6 ? E.c[1] : E.c[2] })); some(0.3, () => put(K.puff, { v: go(0.05, 0.4), size: rnd(0.1, 0.22), grow: 0.5, life: 0.5, c: '#c9a27a' })); }
  if (id === 'light') { some(1.6, () => put(K.mote, { v: V(rnd(-0.3, 0.3), rnd(0.1, 0.8), rnd(-0.3, 0.3)), size: rnd(0.012, 0.03), life: rnd(0.4, 0.9), c: Math.random() < 0.5 ? E.c[0] : E.c[1] })); some(0.35, () => put(K.flare, { size: rnd(0.14, 0.34), life: rnd(0.2, 0.4), wait: rnd(0, 0.15), rot: 0, c: E.c[1] })); }
  if (id === 'dark') { some(1.1, () => put(K.puff, { v: go(0.05, 0.4).add(V(0, 0.4, 0)), size: rnd(0.08, 0.2), grow: 0.35, life: rnd(0.35, 0.7), spin: rnd(-2, 2), c: Math.random() < 0.7 ? '#1c0a2c' : '#4a1a78' })); some(1, () => put(K.mote, { v: V(rnd(-0.3, 0.3), rnd(0.3, 1), rnd(-0.3, 0.3)), size: rnd(0.012, 0.028), life: rnd(0.3, 0.8), c: E.c[0] })); }
  if (id === 'lightning') some(2, () => put(K.spark, { v: go(0.08, 4), size: rnd(0.010, 0.02), stretch: 0.05, life: rnd(0.08, 0.2), c: Math.random() < 0.5 ? E.c[0] : E.c[1] }));
}
// the blade between swings
export function smoulder(fx, K, id, a, b, dt) {
  const E = ELEMENT[id], x = V().lerpVectors(a, b, Math.random()), chance = r => Math.random() < r * dt;
  if (id === 'fire') { if (chance(26)) fx.put(K.mote, x, { v: V(rnd(-0.1, 0.1), rnd(0.5, 1.1), rnd(-0.1, 0.1)), size: rnd(0.014, 0.034), life: rnd(0.25, 0.5), c: Math.random() < 0.5 ? E.c[0] : E.c[1] }); }
  else if (id === 'dark') { if (chance(14)) fx.put(K.puff, x, { v: V(0, rnd(0.15, 0.4), 0), size: rnd(0.05, 0.10), grow: 0.12, life: rnd(0.4, 0.7), c: '#2a1040' }); if (chance(9)) fx.put(K.mote, x, { v: V(0, 0.4, 0), size: 0.016, life: 0.5, c: E.c[0] }); }
  else if (id === 'lightning') { if (chance(16)) for (let i = 0; i < 3; i++) fx.put(K.spark, x, { v: V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(2.2), size: 0.011, stretch: 0.05, life: rnd(0.05, 0.12), c: E.c[i % 2] }); }
  else if (id === 'light') { if (chance(5)) fx.put(K.flare, x, { size: rnd(0.08, 0.18), life: 0.35, rot: 0, c: E.c[1] }); }
  else if (id === 'water') { if (chance(9)) fx.put(K.spark, x, { v: V(0, -0.1, 0), size: 0.022, stretch: 0.03, life: 0.5, g: 5, c: E.c[1] }); }
  else if (id === 'wind') { if (chance(8)) fx.put(K.spark, x, { v: V(rnd(-1, 1), rnd(0, 0.6), rnd(-1, 1)), size: 0.010, stretch: 0.09, life: 0.3, c: E.c[1] }); }
  else if (id === 'earth') { if (chance(5)) fx.put(K.shard, x, { v: V(rnd(-0.2, 0.2), 0, rnd(-0.2, 0.2)), size: rnd(0.014, 0.03), life: 0.6, g: 7, spin: 6, c: E.c[1] }); }
}
// where it lands
export function burst(fx, K, id, x, dir) {
  const E = ELEMENT[id], up = V(0, 1, 0); fx.star(x, 0.95, E.c[1], 0.2); fx.ring(x.x, x.z, 2.4, E.c[1], 0.4); const w = dir.clone().multiplyScalar(9), side = V().crossVectors(dir, up).normalize();
  for (let i = 0; i < 9; i++) { const c = x.clone().addScaledVector(side, rnd(-0.28, 0.28)).addScaledVector(up, rnd(-0.3, 0.3)); shed(fx, K, id, c, c, w); }
}
