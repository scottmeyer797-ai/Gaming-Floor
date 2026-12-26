// The common part of every themed arena: light, painted sky, floor with blood marks and mirror, plus a kit of moving things.
// A theme is a class that extends Venue, gives its colours in look() and builds itself in build(). The game talks to all arenas the same way.
import * as THREE from 'three';
import { Build } from '../build.js'; import { Marks, SIZE } from '../floor.js'; import { world, SHADOW_GLSL, FOG_GLSL, LAMP_GLSL } from '../../engine/toon.js'; import { NOISE, SKY_PAINT } from './glsl.js'; import { seeded } from '../../game/duel.js';
export const D = Math.PI / 180, at = (r, deg, y = 0) => [Math.cos(deg * D) * r, y, Math.sin(deg * D) * r], rgb = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, glv = h => `vec3(${rgb(h).map(v => v.toFixed(4)).join(',')})`;
const HOME = { key: [1.05, 1, 0.93], fill: [0.93, 0.92, 1.06], rimEast: [1, 0.86, 0.56], rimWest: [1, 0.20, 0.22], fog: [0.86, 0.66, 0.60], fogWest: [0.40, 0.10, 0.16], air: [18, 1], under: [0, 0, 0, 0.4], deep: [0, 0, 0, -999, 10], sun: null, lamps: [], bloom: 1, wind: 0.10, hush: null, bed: null };
// sets the light for a place; whatever a theme leaves out goes back to the light of Dawnline
export function light(stage, look = {}) {
  const L = { ...HOME, ...look }, w = world, V3 = (u, a) => u.value.set(...(typeof a === 'string' ? rgb(a) : a));
  for (const [u, k] of [['uKey', 'key'], ['uFill', 'fill'], ['uRimEast', 'rimEast'], ['uRimWest', 'rimWest'], ['uFogColor', 'fog'], ['uFogWest', 'fogWest']]) { const a = typeof L[k] === 'string' ? rgb(L[k]) : L[k]; w[u].value.setRGB(...a); }
  w.uAir.value.set(L.air[0], L.air[1], 0); w.uUnder.value.set(...L.under); w.uDeep.value.set(...L.deep.slice(0, 4)); w.uDeepR.value = L.deep[4]; w.uLamps.value = L.lamps.length; L.lamps.forEach(([p, reach, c, k = 1], i) => { w.uLamp.value[i].set(...p, reach); w.uLampC.value[i].set(...rgb(c)).multiplyScalar(k); });
  stage.sunAt = L.sun; stage.sun(); stage.fx.uBloom.value = L.bloom; return L;
}
const HALO = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };                       // adds light, leaves the glow channel alone
const VEIL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
const RIGHT = 'normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]))', UPV = 'normalize(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]))';
const instanced = (geo, sets, n) => { const G = new THREE.InstancedBufferGeometry(); G.index = geo.index; for (const k in geo.attributes) G.setAttribute(k, geo.attributes[k]); for (const [k, a, s] of sets) G.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(a), s)); G.instanceCount = n; return G; };

export class Venue {
  constructor(scene, stage) { this.scene = scene; this.stage = stage; this.cheer = 0.1; this.want = 0.1; this.pop = 0; this.time = 0; this.tick = []; this.unmirrored = []; this.rnd = seeded(this.constructor.seed || 41); this.sky = { uSkyT: { value: null }, uFlash: { value: 0 } }; this.ready = this.make(); }
  async make() { this.group = new THREE.Group(); this.scene.add(this.group); this.settings = light(this.stage, this.look()); this.marks = new Marks(this.stage); await this.build(this.group, this.rnd); }
  look() { return {}; }
  add(o, mirrored = true) { this.group.add(o); if (!mirrored) this.unmirrored.push(o); return o; }
  every(fn) { this.tick.push(fn); }
  kit(mats) { return new Build(mats); }
  solid(b, line = 2) { const m = b.done({ line }); return this.add(m); }
  roar(k = 1) { this.pop = Math.max(this.pop, k); }
  update(dt, time) { this.time = time; world.uTime.value = time; this.pop = Math.max(0, this.pop - dt * 0.55); this.cheer += (Math.max(this.want, this.pop) - this.cheer) * (1 - Math.exp(-5 * dt)); this.sky.uFlash.value = Math.max(0, this.sky.uFlash.value - dt * 2.4); for (const f of this.tick) f(dt, time); this.marks.flush(); }
  dispose() {
    this.scene.remove(this.group); this.stage.before = null; this.mirrorRT?.dispose(); this.skyRT?.dispose(); this.marks.rt.dispose(); this.marks.m.dispose(); const seen = new Set();
    this.group.traverse(o => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } for (const m of [o.material].flat()) if (m && !seen.has(m)) { seen.add(m); for (const u of Object.values(m.uniforms || {})) if (u?.value?.isTexture && !Object.values(world).includes(u)) u.value.dispose(); m.dispose(); } });
  }

  // ---- sky. paint: fills vec3 c and float glow from q (degrees), drawn once. live: every frame, for sharp discs and moving light; has d (direction) and q
  makeSky(paint, live = '') {
    const s = this.stage, max = s.r.capabilities.maxTextureSize, W = Math.min(max, s.tier > 3 ? 4096 : 8192), H = W / 4, rt = this.skyRT = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping }); rt.texture.anisotropy = 4; this.sky.uSkyT.value = rt.texture;
    const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `varying vec2 vUv; ${NOISE} ${SKY_PAINT} void main(){ vec2 q = vec2(vUv.x * 360. - 180., vUv.y * 120. - 30.); vec3 c = vec3(0.); float glow = 0.; ${paint} gl_FragColor = vec4(c, clamp(glow, 0., 1.)); }` });
    s.draw(m, rt); s.r.setRenderTarget(null); m.dispose();
    const S = new THREE.ShaderMaterial({ depthWrite: false, side: THREE.BackSide, uniforms: { ...world, ...this.sky }, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = (projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.)).xyww; }',
      fragmentShader: `varying vec3 vD; uniform float uTime, uFlash; ${NOISE} ${SKY_PAINT} ${this.skyGlsl()} void main(){ vec3 d = normalize(vD); vec4 t = skyAt(d); vec3 c = t.rgb; float glow = t.a; vec2 q = vec2(degrees(atan(d.z, d.x)), degrees(asin(clamp(d.y, -1., 1.)))); ${live} gl_FragColor = vec4(c, clamp(glow, 0., 1.)); }` });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), S); mesh.frustumCulled = false; mesh.renderOrder = 5; return this.add(mesh);
  }
  skyGlsl() { return `uniform sampler2D uSkyT; vec2 skyUv(vec3 d){ return vec2(atan(d.z, d.x) / 6.2831853 + .5, clamp((degrees(asin(clamp(d.y, -1., 1.))) + 30.) / 120., .002, .998)); }
    vec4 skyAt(vec3 d){ vec2 uv = skyUv(d), gx = dFdx(uv), gy = dFdy(uv); gx.x -= floor(gx.x + .5); gy.x -= floor(gy.x + .5); return textureGrad(uSkyT, uv, gx, gy); }`; }

  // ---- floor. glsl changes: base, sh (lit and shadow colour), glow (0..1), wet (how much of a mirror), ripple (bends the mirror), emit (own light)
  makeFloor(glsl, o = {}) {
    const r = o.r || 10.72, mirror = o.mirror && this.stage.tier < 4; if (mirror) this.makeMirror(); const none = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); none.needsUpdate = true;
    const m = new THREE.ShaderMaterial({ defines: mirror ? { MIRROR: 1 } : {}, uniforms: { ...world, ...this.sky, uMarks: { value: this.marks.rt.texture }, uBlood: { value: new THREE.Color('#a80f20') }, uAwake: { value: 0 }, uMirror: { value: this.mirrorRT?.texture || none }, uMirrorM: { value: this.mirrorM || new THREE.Matrix4() }, ...o.uniforms },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 vW; uniform sampler2D uMarks, uMirror; uniform mat4 uMirrorM; uniform vec3 uKey, uFill, uBlood, uSun; uniform float uTime, uAwake; ${SHADOW_GLSL} ${FOG_GLSL} ${LAMP_GLSL} ${NOISE} ${this.skyGlsl()} ${o.head || ''}
      #define LINE(d, w) ((1. - smoothstep(w, w + px, abs(d))) * min(1., (w) * 2.5 / px))
      #define IN(d) clamp(.5 + (d) / px, 0., 1.)
      void main(){
        vec2 p = vW.xz; float r = length(p), a = atan(p.y, p.x), px = length(fwidth(p)) * .7, glow = 0., wet = 0., fres = .10; vec2 ripple = vec2(0.); vec3 V = normalize(cameraPosition - vW), base = vec3(.6), sh = vec3(.3), emit = vec3(0.);
        ${glsl}
        vec4 mk = texture2D(uMarks, vec2(p.x, -p.y) / ${SIZE.toFixed(1)} + .5); float bl = mk.r + (n2(p * 13.) - .5) * .16, on = smoothstep(.40, .40 + max(.04, px * 3.), bl) * step(r, 10.9);
        base *= 1. + .16 * smoothstep(.25, .6, mk.g + (n2(p * vec2(22., 9.)) - .5) * .5) * (1. - on) * step(r, 10.9);
        vec3 bc = mix(uBlood * .62, uBlood, smoothstep(.52, .56, bl)); base = mix(base, bc, on * .94); sh = mix(sh, bc * vec3(.50, .40, .62), on * .94); emit *= 1. - on; glow *= 1. - on * .8;
        float lit = smoothstep(.35, .65, sunVisible(vW + vec3(0., .015, 0.), .0012)); vec3 col = mix(sh * uFill, base * uKey, lit); col += base * lampLight(vW, vec3(0., 1., 0.));
        if (wet > .001) { float f = fres + (1. - fres) * pow(1. - max(V.y, 0.), 4.); vec3 R = vec3(-V.x + ripple.x * 1.5, V.y, -V.z + ripple.y * 1.5), sk;
          #ifdef MIRROR
          vec4 mc = uMirrorM * vec4(vW, 1.); vec4 m4_ = textureLod(uMirror, mc.xy / mc.w + ripple, 0.); sk = m4_.rgb; glow = max(glow, m4_.a * f * wet * .7);
          #else
          sk = textureLod(uSkyT, skyUv(normalize(R)), 2.).rgb;
          #endif
          col = mix(col, sk, clamp(f * wet, 0., 1.) * (1. - on * .6)); }
        col += emit; col += vec3(.95, .55, .55) * on * smoothstep(.70, .74, n2(p * 9. + V.xz * 1.5)) * .22 * smoothstep(.55, .62, bl);
        gl_FragColor = vec4(airTint(col, vW, cameraPosition, .012), clamp(glow, 0., 1.));
      }` });
    const g = new THREE.CircleGeometry(r, o.seg || 128); g.rotateX(-Math.PI / 2); this.floor = new THREE.Mesh(g, m); this.floor.renderOrder = 2; this.every(() => { m.uniforms.uAwake.value = this.pop; }); return this.add(this.floor, false);
  }
  // a second, upside-down look at the whole scene, half size, shown on wet floors
  makeMirror() {
    const s = this.stage; this.mirrorRT = new THREE.WebGLRenderTarget(4, 4, { samples: 2, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.mirrorM = new THREE.Matrix4(); const cam = new THREE.PerspectiveCamera(), t = new THREE.Vector3(), pl = new THREE.Plane(), cp = new THREE.Vector4(), q = new THREE.Vector4();
    s.before = eye => {
      const W = Math.max(2, s.W >> 1), H = Math.max(2, s.H >> 1), rt = this.mirrorRT; if (rt.width !== W || rt.height !== H) rt.setSize(W, H);
      eye.updateMatrixWorld(); cam.position.setFromMatrixPosition(eye.matrixWorld); eye.getWorldDirection(t).add(cam.position); cam.up.set(0, 1, 0).applyQuaternion(eye.quaternion); cam.up.y *= -1; cam.position.y *= -1; t.y *= -1; cam.lookAt(t); cam.updateMatrixWorld(); cam.projectionMatrix.copy(eye.projectionMatrix);
      this.mirrorM.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      pl.set(t.set(0, 1, 0), -0.004).applyMatrix4(cam.matrixWorldInverse); cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const P = cam.projectionMatrix, e = P.elements;   // nothing below the water may show up in it
      q.set((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(q)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; cam.projectionMatrixInverse.copy(P).invert();
      const was = this.unmirrored.map(o => o.visible); this.unmirrored.forEach(o => { o.visible = false; }); s.r.setRenderTarget(rt); s.r.clear(); s.r.render(s.scene, cam); this.unmirrored.forEach((o, i) => { o.visible = was[i]; });
    };
  }

  // ---- kit
  // a shaded sheet: lava, cloud sea, water. glsl sets vec3 c, float glow, float al; rise (optional) lifts the points: float y(vec2 p)
  sheet(geo, glsl, o = {}) {
    const m = new THREE.ShaderMaterial({ side: o.side ?? THREE.DoubleSide, uniforms: { ...world, ...this.sky, ...o.uniforms }, ...(o.veil ? VEIL : o.halo ? HALO : {}), vertexShader: `varying vec3 vW, vN; varying vec2 vUv; uniform float uTime; ${NOISE} ${o.vert || ''} void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); ${o.rise ? 'w.y += rise(w.xz);' : ''} ${o.move || ''} vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `varying vec3 vW, vN; varying vec2 vUv; uniform vec3 uKey, uFill, uSun; uniform float uTime, uFlash; ${NOISE} ${FOG_GLSL} ${this.skyGlsl()} ${o.head || ''} void main(){ vec3 V = normalize(cameraPosition - vW), N = normalize(vN), c = vec3(1.); float glow = 0., al = 1., px = length(fwidth(vW)) * .7; ${glsl} ${o.fog === false ? '' : `c = airTint(c, vW, cameraPosition, ${(o.fog || 0.012).toFixed(4)});`} gl_FragColor = vec4(${o.halo ? 'c * al, 0.' : o.veil ? 'c, al' : 'c, clamp(glow, 0., 1.)'}); }` });
    const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.renderOrder = o.order ?? (o.veil || o.halo ? 6 : 0); return this.add(mesh, o.mirrored ?? true);
  }
  // drifting bits: s = four random numbers per bit, t = time. fly sets w (where), sz (width, height), an (turn), k (colour), al (0 hides it)
  motes(n, fly, o = {}) {
    const A = []; for (let i = 0; i < n * 4; i++) A.push(this.rnd()); const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.NoBlending, uniforms: world, vertexShader: `attribute vec4 aS; uniform float uTime; varying vec2 q; varying vec4 vC; flat varying float vF; ${NOISE}
      void main(){ vec4 s = aS; float t = uTime, an = 0., al = 1., flip = 1.; vec3 w = vec3(0.), k = vec3(1.); vec2 sz = vec2(.05); ${fly} q = position.xy; vec2 p = q * sz; p.y *= flip; p = mat2(cos(an), sin(an), -sin(an), cos(an)) * p; w += (${RIGHT} * p.x + ${UPV} * p.y) * smoothstep(.7, 2.4, distance(w, cameraPosition)) * step(.01, al); vC = vec4(k, al); vF = s.x; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `varying vec2 q; varying vec4 vC; flat varying float vF; void main(){ float r = length(q); ${o.shape || 'if (r > .5) discard;'} gl_FragColor = vec4(vC.rgb * (.88 + .12 * step(0., q.x)), ${(o.glow ?? 0).toFixed(2)}); }` });
    const q = new THREE.PlaneGeometry(1, 1), mesh = new THREE.Mesh(instanced(q, [['aS', A, 4]], n), m); mesh.frustumCulled = false; mesh.renderOrder = 7; return this.add(mesh, o.mirrored ?? false);
  }
  // soft round light around a lamp, sun, crystal: [x, y, z, size, colour, strength]
  halos(list, o = {}) {
    const P = list.flatMap(h => h.slice(0, 4)), C = list.flatMap(h => [...rgb(h[4]).map(v => v * (h[5] ?? 0.5)), this.rnd() * 6.28]), m = new THREE.ShaderMaterial({ ...HALO, uniforms: world, vertexShader: `attribute vec4 aP, aC; uniform float uTime; varying vec2 q; varying vec3 vC; void main(){ q = position.xy * 2.; vC = aC.rgb * (.88 + .12 * sin(uTime * ${(o.beat || 3).toFixed(1)} + aC.w)); vec3 w = aP.xyz; ${o.move || ''} w += (${RIGHT} * position.x + ${UPV} * position.y) * aP.w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, fragmentShader: 'varying vec2 q; varying vec3 vC; void main(){ float r = length(q); float k = max(0., 1. - r); gl_FragColor = vec4(vC * (k * k * .8 + smoothstep(.52, .50, r) * .05), 0.); }' });
    const mesh = new THREE.Mesh(instanced(new THREE.PlaneGeometry(1, 1), [['aP', P, 4], ['aC', C, 4]], list.length), m); mesh.frustumCulled = false; mesh.renderOrder = 8; return this.add(mesh, o.mirrored ?? true);
  }
  // flat banks of mist that always face the viewer sideways: [x, y, z, width, height, colour, strength]
  mist(list, o = {}) {
    const P = list.flatMap(h => [h[0], h[1], h[2], this.rnd() * 50]), S = list.flatMap(h => [h[3], h[4]]), C = list.flatMap(h => [...rgb(h[5]), h[6] ?? 0.5]), m = new THREE.ShaderMaterial({ ...VEIL, uniforms: world, side: THREE.DoubleSide, vertexShader: `attribute vec4 aP, aC; attribute vec2 aS; varying vec2 q; varying vec4 vC; varying float ph; void main(){ q = position.xy * 2.; ph = aP.w; vec3 e = cameraPosition - aP.xyz; vC = aC; vC.a *= smoothstep(3., 11., length(e)); e.y = 0.; vec3 x = normalize(cross(vec3(0., 1., 0.), e)); vec3 w = aP.xyz + x * position.x * aS.x + vec3(0., position.y * aS.y, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `varying vec2 q; varying vec4 vC; varying float ph; uniform float uTime; ${NOISE} void main(){ float e = 1. - smoothstep(.35, 1., length(q)); float n = fbm(vec2(q.x * 2.2 + uTime * ${(o.speed ?? 0.05).toFixed(3)} + ph, q.y * 1.3 + ph)); float k = smoothstep(.30, .72, n * .75 + e * .55) * e; gl_FragColor = vec4(vC.rgb * (.94 + .10 * smoothstep(.5, .54, n)), k * vC.a); }` });
    const mesh = new THREE.Mesh(instanced(new THREE.PlaneGeometry(1, 1), [['aP', P, 4], ['aS', S, 2], ['aC', C, 4]], list.length), m); mesh.frustumCulled = false; mesh.renderOrder = 6; return this.add(mesh, false);
  }
  // beams of light through air: [x, y, z of the foot, height, width, lean x, lean z, colour, strength]
  shafts(list) {
    const A = list.flatMap(s => [s[0], s[1], s[2], s[3]]), B = list.flatMap(s => [s[4], s[5], s[6], this.rnd() * 9]), C = list.flatMap(s => rgb(s[7]).map(v => v * (s[8] ?? 0.2))), m = new THREE.ShaderMaterial({ ...HALO, side: THREE.DoubleSide, uniforms: world, vertexShader: `attribute vec4 aA, aB; attribute vec3 aC; varying vec2 q; varying vec3 vC; varying float ph; void main(){ q = position.xy + .5; ph = aB.w; vec3 ax = vec3(aB.y, aA.w, aB.z), c = aA.xyz + ax * q.y, e = cameraPosition - c, x = normalize(cross(ax, e)); vC = aC * smoothstep(2., 7., length(e)); vec3 w = c + x * position.x * aB.x * (1.35 - .35 * q.y); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `varying vec2 q; varying vec3 vC; varying float ph; uniform float uTime; ${NOISE} void main(){ float x = abs(q.x - .5) * 2., s = .55 + .45 * smoothstep(.35, .65, n2(vec2(q.x * 7. + ph * 5., uTime * .12 + ph))); gl_FragColor = vec4(vC * s * smoothstep(1., .55, x) * smoothstep(0., .22, q.y) * smoothstep(1., .75, q.y), 0.); }` });
    const mesh = new THREE.Mesh(instanced(new THREE.PlaneGeometry(1, 1), [['aA', A, 4], ['aB', B, 4], ['aC', C, 3]], list.length), m); mesh.frustumCulled = false; mesh.renderOrder = 8; return this.add(mesh, false);
  }
  // cel flames: [x, y, z, width, height, hot, mid, edge]
  fires(list) {
    const h = i => list.flatMap(f => rgb(f[i])), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NoBlending, uniforms: world, vertexShader: `attribute vec3 aP, c0, c1, c2; attribute vec2 aS; varying vec2 q; varying vec3 a0, a1, a2; varying float ph; void main(){ q = position.xy + vec2(0., .5); a0 = c0; a1 = c1; a2 = c2; ph = aP.x * 7. + aP.z * 3.; vec3 r = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); vec3 w = aP + r * position.x * aS.x + vec3(0., (position.y + .5) * aS.y, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `varying vec2 q; varying vec3 a0, a1, a2; varying float ph; uniform float uTime; ${NOISE} void main(){ float t = floor(uTime * 15.) / 15.; vec2 p = q; p.x += (n2(vec2(p.y * 3. - t * 3.4, ph)) - .5) * .34 * p.y; float y = p.y, w = .32 * pow(max(0., 1. - y), .62) * (1. - pow(max(0., 1. - y * 4.), 2.) * .55); float lick = (n2(vec2(p.x * 9. + ph, y * 4. - t * 5.)) - .42) * .34 * y, d = abs(p.x) - w + lick; if (d > 0.) discard; vec3 c = mix(a2, a1, step(d, -.075 - y * .02)); float core = step(d, -.150 - y * .05) * step(y, .55); gl_FragColor = vec4(mix(c, a0, core), .5 + .3 * core); }` });
    const mesh = new THREE.Mesh(instanced(new THREE.PlaneGeometry(1, 1), [['aP', list.flatMap(f => f.slice(0, 3)), 3], ['aS', list.flatMap(f => [f[3], f[4]]), 2], ['c0', h(5), 3], ['c1', h(6), 3], ['c2', h(7), 3]], list.length), m); mesh.frustumCulled = false; mesh.renderOrder = 6; return this.add(mesh);
  }
  // leaves on balls: blobs [x, y, z, radius], painted as clumps that face the viewer but take their light from the round shape
  foliage(blobs, c, o = {}) {
    const P = [], N = [], K = []; for (const [x, y, z, r, tone = 0] of blobs) { const n = Math.round((o.dense || 9) * r * r + 6); for (let i = 0; i < n; i++) { const u = 1 - 2 * (i + 0.5) / n, f = i * 2.39996 + this.rnd() * 0.5, s = Math.sqrt(1 - u * u), d = [Math.cos(f) * s, u, Math.sin(f) * s], k = 0.80 + this.rnd() * 0.24; P.push(x + d[0] * r * k, y + d[1] * r * k * (o.flat || 0.72), z + d[2] * r * k, (o.size || 1.3) * (0.7 + this.rnd() * 0.6) * Math.sqrt(r) * 0.75); N.push(...d, this.rnd()); K.push(tone); } }
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...world, cA: { value: new THREE.Color(c[0]) }, cB: { value: new THREE.Color(c[1]) }, cC: { value: new THREE.Color(c[2]) }, cD: { value: new THREE.Color(c[3] || c[2]) } }, vertexShader: `attribute vec4 aP, aN; attribute float aK; uniform float uTime; varying vec2 q; varying vec3 vN, vW; varying float vS, vK; void main(){ q = position.xy * 2.; vN = aN.xyz; vS = aN.w; vK = aK; vec3 w = aP.xyz; float g = sin(uTime * 1.1 + w.x * .35 + w.z * .2) + .5 * sin(uTime * 2.7 + w.x + aN.w * 6.); float an = aN.w * 6.28 + g * .06; vec2 p = mat2(cos(an), sin(an), -sin(an), cos(an)) * position.xy * aP.w; w += ${RIGHT} * (p.x + g * .035) + ${UPV} * p.y; w += normalize(cameraPosition - w) * aP.w * .2; vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `varying vec2 q; varying vec3 vN, vW; varying float vS, vK; uniform vec3 cA, cB, cC, cD, uSun, uKey, uFill; ${NOISE} ${FOG_GLSL} ${LAMP_GLSL} void main(){ float hole = 9.; for (int i = 0; i < 9; i++) { float f = float(i), a = f * 2.399 + vS * 9., R = sqrt((f + .5) / 9.) * .74; vec2 o = q - vec2(cos(a), sin(a)) * R; float b = a * 1.7 + f; o = mat2(cos(b), sin(b), -sin(b), cos(b)) * o; hole = min(hole, length(o * vec2(1., ${(o.leaf || 1.7).toFixed(2)})) - .27 - .06 * sin(f * 4.)); } if (hole > 0.) discard;
        vec3 N = normalize(vN); float l = dot(N, uSun) * .5 + .5 + (vS - .5) * .16 + q.y * .05; vec3 c = mix(cC * uFill * .82, cC * uFill * 1.1, smoothstep(.30, .33, l)); c = mix(c, cB * mix(uFill, uKey, .6), smoothstep(.50, .53, l)); c = mix(c, mix(cA, cD, vK) * uKey, smoothstep(.70, .73, l)); c += cB * lampLight(vW, N) * .8; gl_FragColor = vec4(airTint(c, vW, cameraPosition, .012), 0.); }` });
    const mesh = new THREE.Mesh(instanced(new THREE.PlaneGeometry(1, 1), [['aP', P, 4], ['aN', N, 4], ['aK', K, 1]], K.length), m); mesh.frustumCulled = false; this.add(mesh);
    const b = this.kit({ x: { c: '#000000', s: '#000000' } }); for (const [x, y, z, r] of blobs) b.rock([x, y, z], [r * 0.9, r * 0.62, r * 0.9], 'x', () => 0.55); const s = b.done({ line: false }); s.children[0].layers.set(1); this.group.add(s); return mesh;   // only the sun sees these: they throw the shadow
  }
  // plants that bend in the wind. geo: small Build in one colour set; list [x, y, z, yaw, scale]
  plants(b, list, o = {}) {
    const src = b.done({ line: false }), geo = src.children[0].geometry, A = list.flatMap(p => p.slice(0, 4)), S = list.flatMap(p => [p[4], this.rnd()]), m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...world, uPal: src.u.uPal }, vertexShader: `attribute float aMat; attribute vec3 aInfo; attribute vec4 aA; attribute vec2 aS; uniform float uTime; uniform sampler2D uPal; varying vec3 vN, vW, vA, vB, vG; varying float vH; void main(){ float c = cos(aA.w), s = sin(aA.w); mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c); vec3 w = R * position * aS.x + aA.xyz; float h = position.y; vH = h; float g = sin(uTime * 1.6 - w.x * .33 - w.z * .21) * .5 + .5 * sin(uTime * 3.3 + aS.y * 6. + w.x); w.xz += vec2(.8, .5) * (g * ${(o.sway ?? 0.10).toFixed(3)} + ${(o.lean ?? 0.05).toFixed(3)}) * h * h * aS.x; vN = R * normal; vW = w; ivec2 m = ivec2(int(aMat + .5), 0); vA = texelFetch(uPal, m, 0).rgb * (.88 + .24 * aS.y); vB = texelFetch(uPal, m + ivec2(0, 1), 0).rgb; vG = texelFetch(uPal, m + ivec2(0, 2), 0).rgb; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `varying vec3 vN, vW, vA, vB, vG; varying float vH; uniform vec3 uSun, uKey, uFill; ${SHADOW_GLSL} ${FOG_GLSL} ${LAMP_GLSL} void main(){ vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; float l = smoothstep(.42, .50, dot(N, uSun) * .35 + .42 + vH * ${(o.tip ?? 0.25).toFixed(2)}) * sunVisible(vW, .002); vec3 c = mix(vB * uFill, vA * uKey, l) + vA * lampLight(vW, vec3(0., 1., 0.)); c += vG; gl_FragColor = vec4(airTint(c, vW, cameraPosition, .012), max(vG.r, max(vG.g, vG.b)) * .9); }` });
    const mesh = new THREE.Mesh(instanced(geo, [['aA', A, 4], ['aS', S, 2]], list.length), m); mesh.frustumCulled = false; return this.add(mesh, o.mirrored ?? true);
  }
  // banners: cells [ground, trim, ink, sign, torn], list [x, y, z, yaw, width, height, cell, swing]
  banners(cells, list) {
    const n = cells.length, cv = document.createElement('canvas'); cv.width = 256 * n; cv.height = 512; const c = cv.getContext('2d');
    cells.forEach(([ground, trim, ink, sign, torn], i) => { c.save(); c.translate(i * 256, 0); c.beginPath(); c.rect(0, 0, 256, 512); c.clip(); c.fillStyle = ground; c.beginPath(); c.moveTo(0, 0); c.lineTo(256, 0); if (torn) { c.lineTo(256, 400); for (let k = 0; k <= 9; k++) c.lineTo(256 - k * 28.5, k % 2 ? 508 - (k * 37 % 50) : 330 + (k * 53 % 110)); } else { c.lineTo(256, 430); c.lineTo(128, 508); } c.lineTo(0, 430); c.closePath(); c.fill(); c.clip(); c.fillStyle = trim; c.fillRect(0, 0, 256, 40); c.fillRect(0, 50, 256, 8); if (!torn) { c.strokeStyle = trim; c.lineWidth = 14; c.beginPath(); c.moveTo(10, 0); c.lineTo(10, 424); c.lineTo(128, 494); c.lineTo(246, 424); c.lineTo(246, 0); c.stroke(); } if (sign) { c.fillStyle = ink; c.font = '190px "Brush", serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(sign, 128, 236); } c.restore(); });
    const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4;
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...world, uTex: { value: tex } }, vertexShader: `attribute vec4 aAt, aSize; attribute float aPh; uniform float uTime; varying vec2 vUv; varying vec3 vW, vN; varying float vCell; vec3 bend(vec2 q){ float v = .5 - q.y, k = v * v * .5 + v * .3, w = aSize.w * min(aSize.x, 1.); float z = (sin(v * 5. - uTime * 2.6 + aPh + q.x * 1.4) * .16 + sin(v * 9. - uTime * 4.1 + aPh * 2.) * .05 + .10) * k * w * aSize.y * .6; return vec3(q.x * aSize.x, -v * aSize.y, z); }
      void main(){ vec2 q = position.xy; vec3 a = bend(q), dx = bend(q + vec2(.02, 0.)) - a, dy = bend(q + vec2(0., .02)) - a, n = normalize(cross(dx, dy)); float c = cos(aAt.w), s = sin(aAt.w); mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c); vec3 w = R * a + aAt.xyz; vN = R * n; vW = w; vUv = q + .5; vCell = aSize.z; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `uniform sampler2D uTex; uniform vec3 uSun, uKey, uFill; varying vec2 vUv; varying vec3 vW, vN; varying float vCell; ${FOG_GLSL} ${LAMP_GLSL} void main(){ vec4 t = textureGrad(uTex, vec2((clamp(vUv.x, .01, .99) + vCell) / ${n}., vUv.y), dFdx(vUv) / vec2(${n}., 1.), dFdy(vUv) / vec2(${n}., 1.)); if (t.a < .5) discard; vec3 c = t.rgb / max(t.a, .01), N = normalize(vN); if (!gl_FrontFacing) N = -N; float l = smoothstep(.50, .54, dot(N, uSun) * .5 + .5 + .036 * sin(vUv.y * 9.)); vec3 col = mix(c * uFill * vec3(.66, .58, .76), c * uKey, l) + c * lampLight(vW, N); gl_FragColor = vec4(airTint(col, vW, cameraPosition, .012), 0.); }` });
    const mesh = new THREE.Mesh(instanced(new THREE.PlaneGeometry(1, 1, 3, 8), [['aAt', list.flatMap(i => i.slice(0, 4)), 4], ['aSize', list.flatMap(i => i.slice(4, 8)), 4], ['aPh', list.map(() => this.rnd() * 6.28), 1]], list.length), m); mesh.frustumCulled = false; return this.add(mesh);
  }
}
