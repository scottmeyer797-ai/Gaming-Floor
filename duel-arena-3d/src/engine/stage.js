// Draws a frame: sun shadows, the scene, then glow, speed lines and colour treatment. Also lowers quality when the PC is struggling.
// The scene's alpha channel is not transparency: it says how much a pixel glows.
import * as THREE from 'three';
import { world, depthMaterial } from './toon.js';
const quadVert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (frag, uniforms, o = {}) => new THREE.ShaderMaterial({ vertexShader: quadVert, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...o });
const DEPTH = 'float eyeDepth(vec2 q){ float z = texture2D(tDepth, q).r * 2. - 1.; return 2. * uNearFar.x * uNearFar.y / (uNearFar.y + uNearFar.x - z * (uNearFar.y - uNearFar.x)); }';
const TIERS = [                                             // best first; scale: against the screen's own pixels, max: never more than this many million pixels, over: more pixels than the screen has
  { scale: 1.5, over: 1.35, max: 5, msaa: 4, shadow: 4096 }, { scale: 1.5, max: 5, msaa: 4, shadow: 2048 }, { scale: 1.25, max: 3.7, msaa: 4, shadow: 2048 }, { scale: 1, max: 2.6, msaa: 4, shadow: 2048 }, { scale: 1, max: 2.1, msaa: 2, shadow: 1024 },
  { scale: 0.82, max: 1.5, msaa: 2, shadow: 1024 }, { scale: 0.68, max: 1, msaa: 0, shadow: 1024 }, { scale: 0.55, max: 0.7, msaa: 0, shadow: 512 },
];

export class Stage {
  constructor(canvas, o = {}) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.keep });
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.autoClear = false; r.setClearColor(0, 0); r.info.autoReset = false;
    r.debug.onShaderError = (gl, p, v, f) => { const t = [v, f].map(x => gl.getShaderInfoLog(x)).join(' ') + gl.getProgramInfoLog(p); console.error('shader', t); window.trouble?.('shader: ' + t); };
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = true; this.camera = new THREE.PerspectiveCamera(50, 1, 0.06, 400);
    this.sunCam = new THREE.OrthographicCamera(-13.5, 13.5, 13.5, -13.5, 1, 60); this.sunCam.layers.set(1); this.sun();
    this.depthMat = depthMaterial(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.quadScene = new THREE.Scene(); this.quadScene.add(this.quad); this.quadCam = new THREE.Camera();
    this.tier = o.tier ?? 0; this.auto = o.auto ?? true; this.rest();
    this.fx = {                                               // everything a fight can do to the whole picture
      tScene: { value: null }, tBloom: { value: null }, uRes: { value: new THREE.Vector2() }, uTime: world.uTime, uBloom: { value: 1 }, uSpeed: { value: 0 }, uFocus: { value: new THREE.Vector2(0.5, 0.5) }, uSpeedInk: { value: new THREE.Color(1, 1, 1) },
      uVignette: { value: 0.32 }, uVigCol: { value: new THREE.Color(0.10, 0.03, 0.10) }, uSat: { value: 1 }, uTint: { value: new THREE.Vector4(1, 0.1, 0.1, 0) }, uFlash: { value: new THREE.Vector4(1, 1, 1, 0) },
      uImpact: { value: 0 }, uImpactCol: { value: new THREE.Color(0.86, 0.07, 0.14) }, uZoom: { value: 0 }, tDepth: { value: null }, tFar: { value: null }, tRays: { value: null }, tAo: { value: null }, uAo: { value: 0 }, uLens: { value: new THREE.Vector4(8, 14, 0, 0) }, uNearFar: { value: new THREE.Vector2(0.06, 400) }, uRayCol: { value: new THREE.Vector4(0.6, 0.75, 1, 0) }, uBlack: { value: 0 }, uBars: { value: 0 },
    };
    this.brightMat = pass(`varying vec2 vUv; uniform sampler2D t; void main(){ vec4 c = texture2D(t, vUv); gl_FragColor = vec4(c.rgb * c.a, 1.); }`, { t: { value: null } });
    this.downMat = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec4 s = texture2D(t, vUv) * 4.; s += texture2D(t, vUv + px) + texture2D(t, vUv - px) + texture2D(t, vUv + vec2(px.x, -px.y)) + texture2D(t, vUv + vec2(-px.x, px.y)); gl_FragColor = s / 8.; }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.upMat = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec4 s = texture2D(t, vUv + vec2(px.x * 2., 0.)) + texture2D(t, vUv - vec2(px.x * 2., 0.)) + texture2D(t, vUv + vec2(0., px.y * 2.)) + texture2D(t, vUv - vec2(0., px.y * 2.));
      s += 2. * (texture2D(t, vUv + px) + texture2D(t, vUv - px) + texture2D(t, vUv + vec2(px.x, -px.y)) + texture2D(t, vUv + vec2(-px.x, px.y))); gl_FragColor = s / 12. * k; }`, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    // the far part of the picture alone, then blurred: how a lens draws what stands behind the fighters
    const lens = { tDepth: this.fx.tDepth, uLens: this.fx.uLens, uNearFar: this.fx.uNearFar };
    this.farMat = pass(`varying vec2 vUv; uniform sampler2D t, tDepth; uniform vec4 uLens; uniform vec2 uNearFar, px; ${DEPTH}
      void main(){ vec4 s = vec4(0.); for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) { vec2 q = vUv + (vec2(float(x), float(y)) - .5) * px; float w = smoothstep(uLens.x, mix(uLens.x, uLens.y, .35), eyeDepth(q)) + .0005; vec3 c = texture2D(t, q).rgb; w *= 1. + 2.5 * smoothstep(.72, 1., max(c.r, max(c.g, c.b))); s += vec4(c * w, w); } gl_FragColor = s * .25; }`, { t: { value: null }, px: { value: new THREE.Vector2() }, ...lens });
    this.discMat = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec4 s = texture2D(t, vUv); for (int i = 0; i < 18; i++) { float a = float(i) * 2.39996, r = sqrt((float(i) + .6) / 18.); s += texture2D(t, vUv + vec2(cos(a), sin(a)) * r * px); } gl_FragColor = s; }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    // the soft dark where things meet: under feet, in folds, between the stones. Read from the depth alone
    this.aoMat = pass(`varying vec2 vUv; uniform sampler2D tDepth; uniform vec2 uNearFar, tanF, px; ${DEPTH}
      vec3 at(vec2 q){ float z = eyeDepth(q); return vec3((q * 2. - 1.) * tanF * z, z); }
      void main(){ vec3 p = at(vUv); if (p.z > 40.) { gl_FragColor = vec4(1., p.z, 0., 1.); return; }
        vec3 r = at(vUv + vec2(px.x, 0.)) - p, l = p - at(vUv - vec2(px.x, 0.)), u = at(vUv + vec2(0., px.y)) - p, d = p - at(vUv - vec2(0., px.y)); vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d)); if (n.z > 0.) n = -n;
        float R = .42, s = 0., t = 6.28318 * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))); vec2 k = R / (p.z * tanF) * .5; k *= min(1., .16 / k.y);
        for (int i = 0; i < 14; i++) { float a = float(i) * 2.39996 + t, m = (float(i) + .5) / 14.; vec3 v = at(vUv + vec2(cos(a), sin(a)) * m * k) - p; float e = length(v) + 1e-4; s += max(0., dot(v, n) / e - .12) * smoothstep(R * 1.25, R * .35, e); }
        gl_FragColor = vec4(clamp(1. - s / 14. * 2.6, 0., 1.), p.z, 0., 1.); }`, { tDepth: this.fx.tDepth, uNearFar: this.fx.uNearFar, tanF: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() } });
    this.aoSoft = pass(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ float z = texture2D(t, vUv).g, s = 0., w = 0.; for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec4 q = texture2D(t, vUv + (vec2(float(x), float(y)) - 1.5) * px); float k = 1. / (1. + 40. * abs(q.g - z) / z); s += q.r * k; w += k; } gl_FragColor = vec4(s / w, z, 0., 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    // shafts of light: the bright sky smeared away from the moon or the sun
    this.rayMat = pass(`varying vec2 vUv; uniform sampler2D t, tDepth; uniform vec2 uAt, uNearFar; uniform float aspect; ${DEPTH}
      void main(){ vec2 d = (uAt - vUv) / 20. * .92; float j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))), k = 1., s = 0.; vec2 q = vUv + d * j; for (int i = 0; i < 20; i++) { vec2 e = (q - uAt) * vec2(aspect, 1.); float l = dot(texture2D(t, q).rgb, vec3(.3, .5, .2)); s += k * smoothstep(.45, .95, l) * smoothstep(60., 120., eyeDepth(q)) * exp(-dot(e, e) * 7.); k *= .945; q += d; } gl_FragColor = vec4(vec3(s / 13.), 1.); }`, { t: { value: null }, tDepth: this.fx.tDepth, uNearFar: this.fx.uNearFar, uAt: { value: new THREE.Vector2() }, aspect: { value: 1 } });
    this.lens = 0; this.focusAt = 8; this.shaft = null;       // lens: how strongly the background blurs, focusAt: metres that must stay sharp, shaft: { dir, color, k }
    this.finalMat = pass(FINAL, this.fx);
    this.resize(o.w || innerWidth, o.h || innerHeight);
  }
  dispose() { this.r.dispose(); }
  // where the light comes from; menus turn it so faces are lit
  sun(x = this.sunAt?.[0] ?? 0.70, y = this.sunAt?.[1] ?? 0.62, z = this.sunAt?.[2] ?? 0.34) { world.uSun.value.set(x, y, z).normalize(); this.sunCam.position.copy(world.uSun.value).multiplyScalar(30); this.sunCam.lookAt(0, 0, 0); this.sunCam.updateMatrixWorld(true); }
  get quality() { return TIERS[this.tier]; }
  setTier(n) { n = Math.max(0, Math.min(TIERS.length - 1, n)); this.rest(); if (n === this.tier) return; this.tier = n; this.resize(this.w, this.h); }
  // picture size of a quality step on this screen
  pixels(n) { const q = TIERS[n], k = Math.min(q.scale < 1 ? q.scale : Math.max(q.over || 0, Math.min(window.devicePixelRatio || 1, q.scale)), Math.sqrt(q.max * 1e6 / (this.w * this.h))); return [Math.max(2, Math.round(this.w * k)), Math.max(2, Math.round(this.h * k))]; }
  // the next step down that really changes something here (on an ordinary screen the first ones are all the same)
  lower(n) { const id = i => this.pixels(i).join() + TIERS[i].msaa + TIERS[i].shadow, now = id(n); while (n < TIERS.length - 1 && id(n) === now) n++; return n; }
  resize(w, h) {
    this.w = w; this.h = h; const q = this.quality, [W, H] = this.pixels(this.tier); this.r.setPixelRatio(1); this.r.setSize(W, H, false); this.W = W; this.H = H;
    this.r.domElement.style.width = w + 'px'; this.r.domElement.style.height = h + 'px';
    this.main?.dispose(); this.main = new THREE.WebGLRenderTarget(W, H, { samples: q.msaa, depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) }); this.fx.tDepth.value = this.main.depthTexture;
    for (const t of [this.farRT, this.farRT2, this.rayRT, this.aoRT, this.aoRT2]) t?.dispose(); const soft = d => new THREE.WebGLRenderTarget(Math.max(2, W / d | 0), Math.max(2, H / d | 0), { type: THREE.HalfFloatType, depthBuffer: false }); this.farRT = soft(3); this.farRT2 = soft(3); this.rayRT = soft(4); this.aoRT = soft(2); this.aoRT2 = soft(2); this.fx.tAo.value = this.aoRT2.texture; this.fx.tFar.value = this.farRT2.texture; this.fx.tRays.value = this.rayRT.texture;
    this.chain?.forEach(t => t.dispose()); this.chain = [2, 4, 8, 16, 32].map(d => new THREE.WebGLRenderTarget(Math.max(2, W / d | 0), Math.max(2, H / d | 0), { type: THREE.HalfFloatType, depthBuffer: false }));
    if (this.shadowSize !== q.shadow) {
      this.sunRT?.dispose(); const d = new THREE.DepthTexture(q.shadow, q.shadow); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
      this.sunRT = new THREE.WebGLRenderTarget(q.shadow, q.shadow, { depthTexture: d }); this.shadowSize = q.shadow; this.r.initRenderTarget(this.sunRT); world.uShadowMap.value = d; world.uShadowTexel.value = 1 / q.shadow;
    }
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); world.uRes.value.set(W, H); this.fx.uRes.value.set(W, H); this.fx.tScene.value = this.main.texture; this.fx.tBloom.value = this.chain[0].texture;
  }
  draw(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.quadScene, this.quadCam); }
  render() {
    const { r, scene, camera } = this; r.info.reset();
    scene.updateMatrixWorld();
    const auto = scene.matrixWorldAutoUpdate; scene.matrixWorldAutoUpdate = false;
    world.uShadowMatrix.value.multiplyMatrices(this.sunCam.projectionMatrix, this.sunCam.matrixWorldInverse); world.uShadowOn.value = 0;
    scene.overrideMaterial = this.depthMat; r.setRenderTarget(this.sunRT); r.clear(); r.render(scene, this.sunCam); scene.overrideMaterial = null; world.uShadowOn.value = 1;
    this.before?.(camera);                                    // an arena may draw its reflection here
    r.setRenderTarget(this.main); r.clear(); r.render(scene, camera); scene.matrixWorldAutoUpdate = auto; this.polys = r.info.render.triangles;
    const c = this.chain; this.brightMat.uniforms.t.value = this.main.texture; this.draw(this.brightMat, c[0]);
    for (let i = 1; i < c.length; i++) { this.downMat.uniforms.t.value = c[i - 1].texture; this.downMat.uniforms.px.value.set(1 / c[i - 1].width, 1 / c[i - 1].height); this.draw(this.downMat, c[i]); }
    for (let i = c.length - 1; i > 0; i--) { this.upMat.uniforms.t.value = c[i].texture; this.upMat.uniforms.px.value.set(0.5 / c[i].width, 0.5 / c[i].height); this.upMat.uniforms.k.value = 0.8; this.draw(this.upMat, c[i - 1]); }
    this.optics(); this.draw(this.finalMat, null);
  }
  optics() {
    const fx = this.fx, cheap = this.tier > 5, L = cheap ? 0 : this.lens; fx.uLens.value.set(this.focusAt + 1.2, this.focusAt + 16, L, 0); fx.uNearFar.value.set(this.camera.near, this.camera.far);
    if (L > 0.01) { const u = this.farMat.uniforms, v = this.discMat.uniforms; u.t.value = this.main.texture; u.px.value.set(2 / this.W, 2 / this.H); this.draw(this.farMat, this.farRT); v.t.value = this.farRT.texture; const R = 0.0125 * (0.4 + 0.6 * L); v.px.value.set(R / this.camera.aspect, R); this.draw(this.discMat, this.farRT2); }
    fx.uAo.value = cheap ? 0 : this.ao ?? 0.85; if (!cheap) { const u = this.aoMat.uniforms, v = this.aoSoft.uniforms, y = Math.tan(this.camera.fov * Math.PI / 360) / this.camera.zoom, w = this.aoRT.width, h = this.aoRT.height; u.tanF.value.set(y * this.camera.aspect, y); u.px.value.set(1 / w, 1 / h); this.draw(this.aoMat, this.aoRT); v.t.value = this.aoRT.texture; v.px.value.set(1 / w, 1 / h); this.draw(this.aoSoft, this.aoRT2); }
    let k = 0; const s = this.shaft; if (s && !cheap) { const p = this.tmp ||= new THREE.Vector3(), f = this.tmp2 ||= new THREE.Vector3(); this.camera.getWorldDirection(f); const d = this.toLight ||= new THREE.Vector3(); d.set(...s.dir).normalize(); if (d.dot(f) > 0.2) { p.copy(this.camera.position).addScaledVector(d, 100).project(this.camera); const out = Math.max(Math.abs(p.x), Math.abs(p.y)); k = s.k * Math.max(0, Math.min(1, (1.7 - out) / 0.6)); if (k > 0.01) { const u = this.rayMat.uniforms; u.t.value = this.main.texture; u.uAt.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5); u.aspect.value = this.camera.aspect; this.draw(this.rayMat, this.rayRT); fx.uRayCol.value.set(...s.color, k); } } } if (k <= 0.01) fx.uRayCol.value.w = 0;
  }
  // forget the measured frames; the first ones after a change are slow and do not count
  rest() { this.times = []; this.sum = 0; this.skip = 6; this.slow = 0; }
  // call once per frame with the real time since the last one; steps quality down while frames stay slow
  watch(ms) {
    if (!this.auto || this.settled || ms > 400) return; if (this.skip > 0) { this.skip--; return; }
    this.times.push(ms); this.sum += ms; if (this.times.length < 45 && (this.sum < 1000 || this.times.length < 8)) return;
    const m = this.times.sort((a, b) => a - b)[this.times.length >> 1]; this.times = []; this.sum = 0; this.ms = m;
    if (m < 21.5) { this.slow = 0; this.tried = null; return; } if (++this.slow < 2 && m < 34) return;
    this.tried ||= { tier: this.tier, ms: m, steps: 0 };                                  // a battery saver or a slow processor also lowers the frame rate; then a worse picture is no help
    if (this.tried.steps === 2 && m > this.tried.ms * 0.88) { this.settled = true; return this.setTier(this.tried.tier); } if (this.tried.steps === 2) this.tried = { tier: this.tier, ms: m, steps: 0 };
    const n = this.lower(this.tier); if (n === this.tier) return; this.tried.steps++; this.setTier(m > 50 ? this.lower(n) : n);
  }
}

const FINAL = /* glsl */`
varying vec2 vUv; uniform sampler2D tScene, tBloom, tDepth, tFar, tRays, tAo; uniform float uAo; uniform vec4 uLens, uRayCol; uniform vec2 uRes, uFocus; uniform float uTime, uBloom, uSpeed, uVignette, uSat, uImpact, uZoom, uBlack, uBars; uniform vec3 uVigCol, uSpeedInk, uImpactCol; uniform vec4 uTint, uFlash;
uniform vec2 uNearFar;
${DEPTH}
float h1(float n){ return fract(sin(n * 91.345) * 47453.5453); }
void main(){
  vec2 uv = vUv, d = uv - uFocus; vec3 col;
  if (uZoom > .001) { col = vec3(0.); float j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))); for (int i = 0; i < 8; i++) col += texture2D(tScene, uv - d * uZoom * (float(i) + j) / 8.).rgb; col *= .125; }
  else col = texture2D(tScene, uv).rgb;
  if (uAo > .001 && uZoom <= .001) { float o = (1. - texture2D(tAo, uv).r) * uAo * (1. - smoothstep(24., 38., eyeDepth(uv))) * (1. - smoothstep(.75, 1., max(col.r, max(col.g, col.b))) * .7); vec3 dark = col * mix(vec3(.30, .26, .46), normalize(col + .05) * .62, .35); col = mix(col, dark, smoothstep(.04, .9, o)); }
  if (uLens.z > .01) { float blur = smoothstep(uLens.x, uLens.y, eyeDepth(uv)) * uLens.z; vec4 f = texture2D(tFar, uv); col = mix(col, f.rgb / max(f.a, .0001), min(1., blur * 1.6)); }
  if (uRayCol.w > .001) col += uRayCol.rgb * uRayCol.w * texture2D(tRays, uv).r * (1. - col * .6);
  col += texture2D(tBloom, uv).rgb * uBloom;
  col = mix(col, clamp(col * col * (3. - 2. * col), 0., 1.), .14 * step(max(col.r, max(col.g, col.b)), 1.));
  vec2 p = d * vec2(uRes.x / uRes.y, 1.); float r = length(p), a = atan(p.y, p.x) / 6.2831853 + .5;
  if (uSpeed > .001) {                                       // manga speed lines, redrawn about twelve times a second
    float f = floor(uTime * 14.), ink = 0.;
    for (int k = 0; k < 2; k++) { float n = k == 0 ? 74. : 121., q = a * n + h1(f + float(k)) * n, id = mod(floor(q), n), s = h1(id * 1.7 + f * 3.1 + float(k) * 17.), w = abs(fract(q) - .5) * 2., st = mix(1.02, .42, uSpeed) + s * .42; float t = smoothstep(st, st + .55, r); ink = max(ink, step(.45, s) * smoothstep(t + .015, t - .015, w) * step(.001, t)); }
    col = mix(col, uSpeedInk, ink * min(1., uSpeed * 1.4) * .92);
  }
  float l = dot(col, vec3(.30, .55, .15));
  col = mix(vec3(l), col, uSat); col = mix(col, uTint.rgb * (l * 1.35 + .02), uTint.a);
  float v = smoothstep(.38, 1.08, length((uv - .5) * vec2(1.25, 1.05)) * 1.25); col = mix(col, col * uVigCol, v * uVignette * 1.6);
  if (uImpact > .001) {                                      // impact frame: two inks only
    float t = l + (h1(floor(a * 190.)) - .5) * .10 * smoothstep(.1, .6, r); vec3 two = mix(vec3(.05, .01, .05), vec3(1.), smoothstep(.40, .43, t)); two = mix(two, uImpactCol, smoothstep(.17, .19, t) * (1. - smoothstep(.40, .43, t)));
    col = mix(col, uImpact > 1.5 ? 1. - two : two, min(uImpact, 1.));
  }
  col = mix(col, uFlash.rgb, uFlash.a);
  col *= step(uBars * .115, uv.y) * step(uv.y, 1. - uBars * .115); col *= 1. - uBlack;
  col += (h1(dot(gl_FragCoord.xy, vec2(.137, .371)) + fract(uTime)) - .5) * .012;
  gl_FragColor = vec4(col, 1.);
}`;
