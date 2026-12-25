// "Dawnline": a duelling ring built on the front line. East is home (dawn, white city, cheering stands), west is the demon lord's land.
import * as THREE from 'three';
import { Build } from './build.js'; import { makeSky, skyUniforms } from './sky.js'; import { makeFloor, signSheet, Marks, ELEMENTS } from './floor.js';
import { world, FOG_GLSL } from '../engine/toon.js'; import { seeded } from '../game/duel.js';
const D = Math.PI / 180, sin = Math.sin, cos = Math.cos, at = (r, deg, y = 0) => [cos(deg * D) * r, y, sin(deg * D) * r];
const MATS = {
  stone: { c: '#ead3b8', s: '#9c84a6', kind: 'brick', rim: 0.3 }, block: { c: '#f0dcc2', s: '#a48cac', kind: 'stone', rim: 0.35 }, cope: { c: '#fbeacf', s: '#b49cb8', kind: 'stone', rim: 0.4 }, seat: { c: '#dcc0a8', s: '#85708f', kind: 'stone', rim: 0.2 },
  sand: { c: '#e6be92', s: '#9a7893', kind: 'stone', rim: 0 }, burnt: { c: '#8a6c74', s: '#432f4a', kind: 'brick', rim: 0.8 }, burntCope: { c: '#a08088', s: '#513a56', kind: 'stone', rim: 0.8 }, basalt: { c: '#54404f', s: '#22142a', kind: 'stone', rim: 1 }, land: { c: '#4a2c3a', s: '#22101f', kind: 'stone', rim: 0.3 },
  gold: { c: '#f4c968', s: '#a06a3c', kind: 'metal', gloss: 0.8, rim: 0.5 }, iron: { c: '#7c8296', s: '#3c3f58', kind: 'metal', gloss: 0.7, rim: 0.6 }, wood: { c: '#9a6844', s: '#523448', rim: 0.4 }, rope: { c: '#e2c493', s: '#94708a', rim: 0.4 }, roof: { c: '#5d86d8', s: '#364a98', rim: 0.4 },
  lava: { c: '#ff8a3a', s: '#ff6a2a', glow: '#e0501c', rim: 0 }, slate: { c: '#6a6080', s: '#3a2f54', kind: 'stone', rim: 0.6 }, hollow: { c: '#5a4668', s: '#3a2a4a', rim: 0 },
};
for (const e of ELEMENTS) MATS[e.id] = { c: e.c[1], s: e.c[1], glow: e.c[1], rim: 0 };

export class Arena {
  constructor(scene, stage) { this.scene = scene; this.stage = stage; this.cheer = 0.12; this.want = 0.12; this.pop = 0; this.nextBolt = 6; this.bolt = 0; this.time = 0; this.ready = this.make(); }
  async make() {
    const g = this.group = new THREE.Group(), rnd = seeded(41); this.scene.add(g);
    this.signs = signSheet(); if (this.stage) this.marks = new Marks(this.stage); this.floor = makeFloor(this.signs, this.marks?.rt.texture || new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)); g.add(this.floor, makeSky());
    this.solid(g, rnd); this.cloths(g, rnd); this.flames(g); this.crowd(g, rnd); this.air(g, rnd); this.lightning(g);
  }
  solid(g, rnd) {
    const b = new Build(MATS), PI = Math.PI;
    // the platform: a rim and two steps down to the sand
    b.lathe([0, 0, 0], [[11.75, -0.52, 0.55], [11.75, -0.29], [11.25, -0.27, 0.8], [11.25, -0.02], [10.70, 0.0]], 96, 'cope', { phase: 0 });
    b.sweep([[11.6, -0.5, 0.7], [15.2, -0.5, 0.6]], 0, 2 * PI, 72, 'sand');
    // stands: whole in the north, east and south, crumbling towards the west
    const end = 108 * D, jag = i => 0.55 * sin(i * 12.9) + 0.45 * sin(i * 4.7), cut = a => { const k = (Math.abs(a) - 84 * D) / (24 * D); return k < 0 ? 99 : 7.2 - 7.4 * k + 0.5 * jag(Math.round(a * 14)); };
    b.sweep([[14.6, -0.5, 0.55], [14.6, 1.66, 1]], -end, end, 88, 'stone', { cut }); b.sweep([[14.6, 1.66], [14.46, 1.68], [14.46, 1.92], [14.92, 1.94], [14.92, 1.5, 0.7]], -end, end, 88, 'cope', { cut });
    const T = [[14.92, 1.5, 0.75], [16.0, 1.5]]; for (let i = 0; i < 7; i++) { const r = 16.0 + i * 0.95, y = 1.5 + i * 0.60; T.push([r, y, 0.6], [r, y + 0.60, 1], [r + 0.95, y + 0.60, 0.85]); } b.sweep(T, -end, end, 88, 'seat', { cut });
    b.sweep([[22.65, 5.70, 0.7], [22.65, 6.1, 1]], -end, end, 88, 'stone', { cut }); b.sweep([[23.9, 6.1], [23.9, 9.6]], -100 * D, 100 * D, 80, 'hollow', { cut }); b.sweep([[22.65, 6.1], [23.9, 6.1, 0.7]], -end, end, 80, 'cope', { cut });
    b.sweep([[22.5, 9.35, 0.7], [22.5, 9.9], [22.3, 9.95], [22.3, 10.35], [23.4, 10.4]], -88 * D, 88 * D, 80, 'cope');
    for (let a = -88; a <= 88; a += 8) b.place(at(22.9, a, 6.1), -a * D, [0, 0], q => { q.box([0, 1.62, 0], [0.30, 1.62, 0.30], 'block', { low: 0.8 }); q.box([0, 3.12, 0], [0.42, 0.16, 0.42], 'cope'); q.box([0, 0.12, 0], [0.40, 0.12, 0.40], 'cope'); });
    for (const a of [-60, -30, 30, 60]) for (let i = 0; i < 14; i++) b.place(at(15.7 + i * 0.475, a, 1.5 + i * 0.30), -a * D, [0, 0], q => q.box([0.24, 0.15, 0], [0.24, 0.15, 0.62], 'cope', { low: 0.8 }));   // stairs
    // the box of honour, due east
    b.place(at(16.6, 0, 1.5), 0, [0, 0], q => { q.box([1.6, 1.0, 0], [2.4, 1.1, 2.6], 'block'); q.box([1.5, 2.15, 0], [2.6, 0.10, 2.8], 'cope'); for (const z of [-2.4, 2.4]) for (const x of [-0.6, 3.6]) { q.lathe([x, 2.2, z], [[0.13, 0], [0.11, 3.1]], 8, 'gold', { smooth: true }); } q.face([[-1.2, 5.1, 3.0], [1.5, 6.5, 0], [1.5, 6.5, 0], [-1.2, 5.1, -3.0]], 'roof'); q.face([[4.2, 5.1, -3.0], [1.5, 6.5, 0], [4.2, 5.1, 3.0]], 'roof'); q.face([[-1.2, 5.1, 3.0], [4.2, 5.1, 3.0], [1.5, 6.5, 0]], 'roof'); q.face([[4.2, 5.1, -3.0], [-1.2, 5.1, -3.0], [1.5, 6.5, 0]], 'roof'); q.lathe([1.5, 6.4, 0], [[0.05, 0], [0.16, 0.18], [0.05, 0.36], [0.0, 0.7]], 6, 'gold'); q.box([2.0, 2.9, 0], [0.42, 0.75, 0.5], 'gold'); });
    // element pillars
    for (const e of ELEMENTS) {
      const bad = e.id === 'dark' || e.id === 'fire', s = bad ? 'burntCope' : 'block', p = at(13.15, e.at, -0.5);
      b.place(p, -e.at * D, [0, 0], q => {
        q.box([0, 0.22, 0], [0.86, 0.22, 0.86], s); q.box([0, 0.56, 0], [0.70, 0.14, 0.70], bad ? 'basalt' : 'cope');
        q.lathe([0, 0.70, 0], [[0.50, 0, 0.7], [0.50, 0.16], [0.42, 0.28], [0.36, 3.75, 0.9]], 8, s); for (const y of [1.15, 3.55, 4.25]) q.lathe([0, y, 0], [[0.40, 0], [0.47, 0.05], [0.47, 0.15], [0.39, 0.20]], 8, 'gold');
        q.lathe([0, 4.45, 0], [[0.38, 0, 0.6], [0.52, 0.14], [0.80, 0.42], [0.86, 0.60], [0.76, 0.60, 0.8], [0.45, 0.42, 0.6], [0, 0.40, 0.5]], 8, bad ? 'basalt' : 'cope'); q.lathe([0, 4.97, 0], [[0.84, 0], [0.90, 0.04], [0.88, 0.10], [0.76, 0.10]], 8, 'gold'); q.lathe([0, 4.88, 0], [[0.70, 0], [0, 0.06]], 8, e.id);
        q.box([-0.50, 0.56, 0], [0.012, 0.09, 0.30], e.id);
      });
    }
    // ropes between the pillars; the one across the west gap has snapped
    this.ties = []; const rope = (A, B, sag, n = 22, cutAt = 1) => { let last = null; for (let i = 0; i <= n; i++) { const t = i / n; if (t > cutAt) break; const p = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - sag * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t]; if (last) { const dir = [p[0] - last[0], 0, p[2] - last[2]], l = Math.hypot(...dir), n2 = [-dir[2] / l, 0, dir[0] / l], R = 0.055; const ring = (c, k) => [[c[0], c[1] + R, c[2]], [c[0] + n2[0] * R, c[1], c[2] + n2[2] * R], [c[0], c[1] - R, c[2]], [c[0] - n2[0] * R, c[1], c[2] - n2[2] * R]][k]; for (let k = 0; k < 4; k++) b.face([ring(last, k), ring(p, k), ring(p, (k + 1) % 4), ring(last, (k + 1) % 4)], 'rope', k === 2 || k === 1 ? 0.8 : 1); if (i % 2) this.ties.push([p, Math.atan2(dir[0], dir[2])]); } last = p; } };
    const E = [30, 90, 150, 210, 270, 330], top = d => at(12.86, d, 3.40); for (let i = 0; i < 6; i++) if (i === 2) { rope(top(150), [...at(11.9, 178, -0.45)], 0.5, 22, 0.52); rope(top(210), [...at(12.2, 184, -0.45)], 0.4, 22, 0.44); } else rope(top(E[i]), top(E[(i + 1) % 6]), 1.15);
    // west: broken wall, rubble, the shattered causeway and spikes of the demon land
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const a = s * (109 + i * 5.2), h = [2.6, 1.9, 2.3, 1.2, 1.7, 0.8, 1.1, 0.5, 0.7][i]; b.place(at(15.2 + (i % 3) * 0.12, a, -0.5), -a * D, [0, s * 0.02 * (i % 4)], q => { q.box([0, h / 2, 0], [0.55, h / 2, 0.66], 'burnt', { low: 0.6 }); if (i % 2 === 0) q.box([0.05, h + 0.10, 0.1 * s], [0.62, 0.13, 0.5], 'burntCope'); }); }
    for (let i = 0; i < 46; i++) { const s = i % 2 ? 1 : -1, a = s * (100 + rnd() * 66), r = 13.4 + rnd() * 7, k = 0.16 + rnd() * rnd() * 0.75; if (r < 14 && Math.abs(((a + 360) % 360) - 180) < 40) continue; b.rock(at(r, a, -0.42), [k * 1.1, k * 0.8, k], rnd() < 0.5 ? 'burntCope' : 'basalt', rnd, { detail: k > 0.5 ? 1 : 0 }); }
    for (let i = 0; i < 9; i++) b.place([-12.6 - i * 2.05, -0.62 - i * 0.05 - (i > 3 ? rnd() * 0.4 : 0), (rnd() - 0.5) * 0.35], (rnd() - 0.5) * 0.06 * i, [(rnd() - 0.5) * 0.05 * i, (rnd() - 0.5) * 0.05 * i], q => { q.box([0, 0, 0], [0.95, 0.24, 1.75 - (i > 5 ? 0.4 : 0)], 'burntCope'); if (i % 2) for (const z of [-1.62, 1.62]) if (rnd() < 0.75) q.box([0, 0.55, z], [0.18, 0.42 * (0.5 + rnd()), 0.16], 'burnt'); });
    const land = []; for (let j = 0; j <= 9; j++) for (let i = 0; i <= 30; i++) { const a = (112 + i / 30 * 136) * D, r = 15 + Math.pow(j / 9, 1.6) * 62; land.push([cos(a) * r, -0.75 - (j ? 0.6 : 0) + (j > 1 ? (sin(a * 23 + j) * 0.5 + sin(a * 51 + j * 3.1) * 0.35) * (0.4 + j * 0.28) : 0), sin(a) * r]); }
    for (let j = 0; j < 9; j++) for (let i = 0; i < 30; i++) { const k = j * 31 + i; b.face([land[k], land[k + 1], land[k + 31]], 'land'); b.face([land[k + 1], land[k + 32], land[k + 31]], 'land'); }
    b.sweep([[15.2, -0.5], [15.6, -0.9]], 108 * D, 252 * D, 30, 'land');
    for (let i = 0; i < 54; i++) { const a = 122 + rnd() * 116, r = 18 + rnd() * 44, h = (1.4 + rnd() * 4.6) * (r / 34 + 0.3); if (Math.abs(a - 180) < 9 && r < 36) continue; b.spike(at(r, a, -1.6), 0.3 + h * 0.11, h, 'basalt', { lean: [(rnd() - 0.5) * h * 0.5, (rnd() - 0.5) * h * 0.5], phase: rnd() * 6 }); }
    for (const s of [-1, 1]) for (const [r, a, h] of [[17.5, 24, 6.5], [21, 31, 9], [27, 22, 12]]) for (let k = 0; k < 3; k++) { const p = at(r, 180 + s * (a + k * 2.4), -1.6); b.spike(p, 0.55 - k * 0.1, h * (1 - k * 0.25), 'basalt', { seg: 6, lean: [1.4 + k * 0.5, -s * (0.8 + k * 0.7)], phase: k }); }
    let lx = -17, lz = 5; for (const s of [-1, 1]) { let x = -16.5, z = s * 4.6, pr = null; for (let i = 0; i < 16; i++) { const w = 0.14 + 0.10 * rnd() + i * 0.02, p = [x, -1.02, z, w]; if (pr) b.face([[pr[0], pr[1], pr[2] - pr[3]], [pr[0], pr[1], pr[2] + pr[3]], [x, p[1], z + w], [x, p[1], z - w]], 'lava'); pr = p; x -= 1.4 + rnd(); z += (rnd() - 0.45) * 2.4 * s; } }
    // iron chains and poles for the torn banners
    this.poles = []; for (const [r, a, h] of [[14.9, 112, 4.6], [15.0, 128, 3.7], [15.0, 232, 3.9], [14.9, 247, 4.8]]) { const p = at(r, a, -0.5); b.place(p, -a * D, [0.03, (rnd() - 0.5) * 0.16], q => { q.lathe([0, 0, 0], [[0.07, 0], [0.05, h]], 6, 'iron'); q.box([0, h - 0.12, 0], [0.04, 0.04, 0.62], 'iron'); q.spike([0, h, 0], 0.07, 0.34, 'iron', { seg: 4 }); }); this.poles.push([p, h, a]); }
    const mesh = b.done({ line: 2.0 }); this.env = mesh; g.add(mesh);
  }
  // banners, ribbons on the ropes, pennants: one instanced cloth that waves in the wind
  cloths(g, rnd) {
    const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 512; const c = cv.getContext('2d'); const cell = (i, a, b, trim, sign, ink, torn) => { c.save(); c.translate(i * 256, 0); c.beginPath(); c.rect(0, 0, 256, 512); c.clip(); c.clearRect(0, 0, 256, 512); c.fillStyle = a; c.beginPath(); c.moveTo(0, 0); c.lineTo(256, 0); c.lineTo(256, 430); if (torn) { for (let k = 0; k <= 8; k++) c.lineTo(256 - k * 32, k % 2 ? 505 - (k * 37 % 60) : 380 + (k * 53 % 70)); } else c.lineTo(128, 508); c.lineTo(0, 430); c.closePath(); c.fill(); c.save(); c.clip(); c.fillStyle = b; c.fillRect(0, 0, 256, 46); c.fillRect(0, 52, 256, 8); c.strokeStyle = trim; c.lineWidth = 16; if (!torn) { c.beginPath(); c.moveTo(12, 0); c.lineTo(12, 424); c.lineTo(128, 494); c.lineTo(244, 424); c.lineTo(244, 0); c.stroke(); } c.restore(); if (sign) { c.fillStyle = ink; c.font = '190px "Brush", serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(sign, 128, 236); } c.restore(); };
    const looks = { light: ['#fff6df', '#f0c050', '#f0c050', '#d98a24'], water: ['#3f86dc', '#dff4ff', '#bfe6ff', '#f2fbff'], earth: ['#b9783a', '#ffe0a0', '#ffe0a0', '#fff0cc'], dark: ['#3a1c5a', '#b060f0', '#8a48c8', '#d8a0ff'], fire: ['#d83a28', '#ffd070', '#ffc060', '#ffe9b0'], wind: ['#3fae7c', '#eafff0', '#d0ffe0', '#f4fff6'] };
    ELEMENTS.forEach((e, i) => cell(i, looks[e.id][0], looks[e.id][1], looks[e.id][2], e.sign, looks[e.id][3])); cell(6, '#f8f2ea', '#4a78d0', '#4a78d0', '暁', '#3a62b8'); cell(7, '#8a1828', '#2a0a18', '#2a0a18', '魔', '#1c0612', true);
    const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4;
    const I = []; const put = (x, y, z, yaw, w, h, cellId, swing = 1) => I.push([x, y, z, yaw, w, h, cellId, swing, rnd() * 6.28]);
    ELEMENTS.forEach((e, i) => { const p = at(13.15 - 0.47, e.at, 3.38); put(p[0], p[1], p[2], Math.PI / 2 - e.at * D + Math.PI, 0.86, 1.95, i, 0.55); });
    for (let a = -84, k = 0; a <= 84; a += 8, k++) { const p = at(22.75, a, 9.2); put(p[0], p[1], p[2], -Math.PI / 2 - a * D, 1.25, 2.5, k % 3 === 1 ? 6 : [0, 1, 2, 5][k % 4], 0.5); }
    for (const [p, h, a] of this.poles) put(p[0], p[1] + h - 0.16, p[2], -Math.PI / 2 - a * D, 1.15, 2.3, 7, 1.5);
    for (const [p, yaw] of this.ties) put(p[0], p[1] - 0.04, p[2], yaw + Math.PI / 2, 0.13, 0.46, 8, 1.6);
    const G = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1, 3, 8); G.index = q.index; G.setAttribute('position', q.attributes.position); G.instanceCount = I.length;
    G.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(I.flatMap(i => i.slice(0, 4))), 4)); G.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(I.flatMap(i => i.slice(4, 8))), 4)); G.setAttribute('aPh', new THREE.InstancedBufferAttribute(new Float32Array(I.map(i => i[8])), 1));
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...world, uTex: { value: tex } }, vertexShader: `attribute vec4 aAt, aSize; attribute float aPh; uniform float uTime; varying vec2 vUv; varying vec3 vW, vN; varying float vCell;
      vec3 bend(vec2 q){ float v = .5 - q.y, k = v * v * .5 + v * .3, w = aSize.w * min(aSize.x, 1.); float z = (sin(v * 5. - uTime * 2.6 + aPh + q.x * 1.4) * .16 + sin(v * 9. - uTime * 4.1 + aPh * 2.) * .05 + .10) * k * w * aSize.y * .6; return vec3(q.x * aSize.x, -v * aSize.y, z); }
      void main(){ vec2 q = position.xy; vec3 a = bend(q), dx = bend(q + vec2(.02, 0.)) - a, dy = bend(q + vec2(0., .02)) - a, n = normalize(cross(dx, dy)); float c = cos(aAt.w), s = sin(aAt.w); mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c); vec3 w = R * a + aAt.xyz; vN = R * n; vW = w; vUv = q + .5; vCell = aSize.z; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `uniform sampler2D uTex; uniform vec3 uSun, uKey, uFill; varying vec2 vUv; varying vec3 vW, vN; varying float vCell; ${FOG_GLSL}
      void main(){ vec4 t = vCell > 7.5 ? vec4(.98, .95, .92, 1.) : textureGrad(uTex, vec2((clamp(vUv.x, .01, .99) + vCell) / 8., vUv.y), dFdx(vUv) / vec2(8., 1.), dFdy(vUv) / vec2(8., 1.)); if (t.a < .5) discard; vec3 c = t.rgb / max(t.a, .01); vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; float l = dot(N, uSun) * .5 + .5; l = smoothstep(.50, .54, l + .12 * sin(vUv.y * 9.) * .3); vec3 col = mix(c * uFill * vec3(.66, .58, .76), c * uKey, l); gl_FragColor = vec4(airTint(col, vW, cameraPosition, .012), 0.); }` });
    const mesh = new THREE.Mesh(G, m); mesh.frustumCulled = false; g.add(mesh);
  }
  flames(g) {
    const G = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); G.index = q.index; G.setAttribute('position', q.attributes.position); const A = [], c0 = [], c1 = [], c2 = [];
    for (const e of ELEMENTS) { const p = at(13.15, e.at, 4.36); A.push(p[0], p[1], p[2], e.at); const h = s => { const c = new THREE.Color(s); return [c.r, c.g, c.b]; }; c0.push(...h(e.c[0])); c1.push(...h(e.c[1])); c2.push(...h(e.c[2])); }
    G.instanceCount = 6; const set = (n, a, k) => G.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(a), k)); set('aAt', A, 4); set('c0', c0, 3); set('c1', c1, 3); set('c2', c2, 3);
    this.fireM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...world, uBurst: { value: 0 } }, vertexShader: `attribute vec4 aAt; attribute vec3 c0, c1, c2; uniform float uBurst; varying vec2 q; varying vec3 a0, a1, a2; varying float ph; void main(){ q = position.xy + vec2(0., .5); a0 = c0; a1 = c1; a2 = c2; ph = aAt.w; vec3 r = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); vec3 w = aAt.xyz + r * position.x * 1.9 + vec3(0., (position.y + .5) * (2.1 + uBurst * 1.4), 0.); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `varying vec2 q; varying vec3 a0, a1, a2; varying float ph; uniform float uTime;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
      void main(){ float t = floor(uTime * 15.) / 15.; vec2 p = q; p.x += (n(vec2(p.y * 3. - t * 3.4, ph)) - .5) * .34 * p.y; float y = p.y, w = .32 * pow(max(0., 1. - y), .62) * (1. - pow(max(0., 1. - y * 4.), 2.) * .55); float lick = (n(vec2(p.x * 9. + ph, y * 4. - t * 5.)) - .42) * .34 * y; float d = abs(p.x) - w + lick;
        float body = step(d, 0.), mid = step(d, -.075 - y * .02), core = step(d, -.150 - y * .05) * step(y, .55); if (body < .5) { float sp = step(.93, n(vec2(p.x * 26. + ph, y * 15. - t * 9.))) * step(abs(p.x), .22) * step(.35, y) * step(y, .98); if (sp < .5) discard; gl_FragColor = vec4(a1, .9); return; }
        vec3 c = mix(a2, a1, mid); c = mix(c, a0, core); gl_FragColor = vec4(c, .55 + .3 * core); }`, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor });
    const f = new THREE.Mesh(G, this.fireM); f.frustumCulled = false; f.renderOrder = 6; g.add(f);
  }
  crowd(g, rnd) {
    const P = [], N = [], K = [], I = []; const add = (geo, k, m) => { const s = P.length / 3; geo.applyMatrix4(m); const p = geo.attributes.position, n = geo.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); K.push(k); } for (const i of geo.index.array) I.push(i + s); }, M = (x, y, z, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z);
    add(new THREE.CylinderGeometry(0.15, 0.24, 0.66, 6, 1, true), 0, M(0, 0.33, 0)); add(new THREE.SphereGeometry(0.135, 7, 5), 1, M(0, 0.82, 0)); add(new THREE.SphereGeometry(0.155, 7, 4, 0, 7, 0, 1.75), 2, M(0, 0.845, 0.018)); for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.05, 0.045, 0.40, 4, 1, false), 3 + (s > 0 ? 1 : 0), M(0, -0.18, 0));
    const G = new THREE.InstancedBufferGeometry(); G.setIndex(I); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1));
    const A = [], C = [], H = [], cloth = ['#c94f4a', '#3f6fb8', '#e8b04a', '#4f9a72', '#f2e6d4', '#8a5ea8', '#d9824a', '#5aa0b8', '#b84a6e', '#f6d27a', '#6f7fa8', '#a8c4e8'], hair = ['#3a2a30', '#6a4030', '#c89a50', '#2a2a40', '#a84a34', '#e8dcc8', '#58606e'], col = (l, o) => { const c = new THREE.Color(l[Math.floor(rnd() * l.length)]); o.push(c.r, c.g, c.b); };
    for (let i = 0; i < 7; i++) { const r = 16.42 + i * 0.95, step = 0.60 / r / D; for (let a = -99; a < 99; a += step) { if ([-60, -30, 30, 60].some(s => Math.abs(a - s) < 3.0 - i * 0.12) || (Math.abs(a) < 11 && i < 6) || rnd() < 0.10 + Math.max(0, Math.abs(a) - 82) * 0.05 || Math.abs(a) > 86 + rnd() * 10 - i * 0.6) continue; const p = at(r + (rnd() - 0.5) * 0.16, a + (rnd() - 0.5) * 0.3, 2.1 + i * 0.60); A.push(p[0], p[1], p[2], 0.86 + rnd() * 0.30); col(cloth, C); C.push(rnd() * 6.28); col(hair, H); H.push(rnd()); } }
    G.instanceCount = this.people = A.length / 4; G.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); G.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(C), 4)); G.setAttribute('aH', new THREE.InstancedBufferAttribute(new Float32Array(H), 4));
    this.crowdU = { ...world, uCheer: { value: 0.1 } };
    const m = new THREE.ShaderMaterial({ uniforms: this.crowdU, vertexShader: `attribute float aK; attribute vec4 aAt, aC, aH; uniform float uTime, uCheer; varying vec3 vC, vN, vW; varying float vO;
      void main(){ vec3 p = position, n = normal; float ph = aC.w, on = smoothstep(aH.w * .85, aH.w * .85 + .15, uCheer), beat = abs(sin(uTime * (4.2 + aH.w * 1.6) + ph)); vC = aC.rgb; vO = p.y;
        if (aK > .5 && aK < 1.5) vC = vec3(.98, .80, .68); else if (aK > 1.5 && aK < 2.5) vC = aH.rgb; else if (aK > 2.5) { float s = aK > 3.5 ? 1. : -1., up = mix(.28, 2.75 + .35 * sin(uTime * 9. + ph + s), on), c = cos(up), q = sin(up); if (p.y < -.30) vC = vec3(.98, .80, .68); p.xy = vec2(p.x * c - p.y * q * s, p.x * q * s + p.y * c); n.xy = vec2(n.x * c - n.y * q * s, n.x * q * s + n.y * c); p += vec3(s * .165, .62, 0.); }
        p.y += on * beat * .16; p.x += sin(uTime * 1.1 + ph) * .012 * p.y; float yaw = atan(-aAt.x, -aAt.z) + sin(ph * 3.) * .2 , c = cos(yaw), s = sin(yaw); mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c); vec3 w = R * (p * aAt.w) + aAt.xyz; vN = R * n; vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `varying vec3 vC, vN, vW; varying float vO; uniform vec3 uSun, uKey, uFill; ${FOG_GLSL} void main(){ vec3 N = normalize(vN); float l = smoothstep(.50, .54, dot(N, uSun) * .5 + .5) * smoothstep(-.05, .02, vO - .10); vec3 c = mix(vC * uFill * vec3(.62, .54, .74), vC * uKey, l); gl_FragColor = vec4(airTint(c, vW, cameraPosition, .016), 0.); }` });
    const mesh = new THREE.Mesh(G, m); mesh.frustumCulled = false; g.add(mesh);
  }
  // drifting petals from the east, embers from the west; moved entirely by the graphics card, and shrinking away before they cover the lens
  air(g, rnd) {
    const G = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); G.index = q.index; G.setAttribute('position', q.attributes.position); const n = 300, A = []; for (let i = 0; i < n; i++) A.push(rnd(), rnd(), rnd(), i % 5 < 3 ? 0 : 1); G.instanceCount = n; G.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(A), 4));
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: world, vertexShader: `attribute vec4 aS; uniform float uTime; varying vec2 q; varying vec4 vC;
      void main(){ q = position.xy; vec3 w; float t = uTime * (.035 + aS.y * .03) + aS.x; vec3 r1 = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0])), u1 = normalize(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]));
        if (aS.w < .5) { float k = fract(t); w = vec3(15. - k * 25., 7.5 - 8. * fract(t * .8 + aS.z * 7.) + sin(uTime + aS.x * 40.) * .3, (aS.z - .5) * 26. + sin(uTime * .7 + aS.y * 30.) * .8); float an = uTime * (1.5 + aS.y * 2.) + aS.x * 60., f = cos(an * 1.7); vec2 p = mat2(cos(an), sin(an), -sin(an), cos(an)) * (q * vec2(.085, .055)); p.y *= .25 + .75 * abs(f); w += (r1 * p.x + u1 * p.y) * smoothstep(.8, 2.6, distance(w, cameraPosition)); vC = vec4(mix(vec3(1., .74, .80), vec3(1., .93, .93), step(0., f)), smoothstep(0., .08, k) * smoothstep(1., .8, k)); }
        else { float k = fract(t * 1.7); w = vec3(-15. + k * 15. * (.4 + aS.z) , -.4 + k * k * 9. + aS.z * 2., (aS.y - .5) * 26. + sin(uTime * 1.3 + aS.x * 50.) * .7); w += (r1 * q.x + u1 * q.y) * (.03 + .035 * aS.z) * (1. - k * .6) * smoothstep(.6, 2., distance(w, cameraPosition)); vC = vec4(mix(vec3(1., .85, .45), vec3(1., .25, .12), k), 2.); }
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `varying vec2 q; varying vec4 vC; void main(){ float r = length(q * vec2(1., 1. + .6 * step(vC.a, 1.5))); if (r > .5) discard; if (vC.a > 1.5) gl_FragColor = vec4(vC.rgb, .9); else { if (vC.a < .5) discard; gl_FragColor = vec4(vC.rgb * (.86 + .14 * step(0., q.x)), 0.); } }`, blending: THREE.NoBlending });
    this.petals = new THREE.Mesh(G, m); this.petals.frustumCulled = false; this.petals.renderOrder = 7; g.add(this.petals);
  }
  lightning(g) {
    const G = new THREE.BufferGeometry(); this.boltPos = new THREE.BufferAttribute(new Float32Array(3 * 6 * 40), 3); G.setAttribute('position', this.boltPos); this.boltM = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uA: { value: 0 } }, vertexShader: 'void main(){ gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float uA; void main(){ if (uA < .05) discard; gl_FragColor = vec4(mix(vec3(.75,.45,1.), vec3(1.), uA), 1.); }' });
    this.boltMesh = new THREE.Mesh(G, this.boltM); this.boltMesh.frustumCulled = false; this.boltMesh.visible = false; g.add(this.boltMesh);
  }
  strikeSky() {
    const a = (180 + (Math.random() - 0.5) * 60) * D, r = 120, p = this.boltPos.array; let i = 0; p.fill(0); const seg = (x0, y0, x1, y1, w0, w1) => { if (i > p.length - 18) return; const f = (x, y) => { const b = a + x / r; return [cos(b) * r, y, sin(b) * r]; }; for (const v of [f(x0 - w0, y0), f(x0 + w0, y0), f(x1 + w1, y1), f(x0 - w0, y0), f(x1 + w1, y1), f(x1 - w1, y1)]) { p[i++] = v[0]; p[i++] = v[1]; p[i++] = v[2]; } };
    const run = (x, y, n, w, lean) => { for (let k = 0; k < n; k++) { const nx = x + (Math.random() - 0.5) * 9 + lean, ny = y - 3.4 - Math.random() * 3.4, w1 = w * 0.9; seg(x, y, nx, ny, w, w1); if (n > 6 && Math.random() < 0.28) run(nx, ny, 3 + Math.random() * 3 | 0, w * 0.5, (Math.random() - 0.5) * 9); x = nx; y = ny; w = w1; } }; run(0, 74, 13, 0.55, 0); this.boltPos.needsUpdate = true; this.bolt = 1; skyUniforms.uBolt.value.set(sin(a), 0, 1); this.onThunder?.();
  }
  roar(k = 1) { this.pop = Math.max(this.pop, k); }
  update(dt, time) {
    this.time = time; world.uTime.value = time; this.pop = Math.max(0, this.pop - dt * 0.55); this.cheer += (Math.max(this.want, this.pop) - this.cheer) * (1 - Math.exp(-5 * dt)); this.crowdU.uCheer.value = this.cheer; this.fireM.uniforms.uBurst.value = Math.max(0, this.pop - 0.4) * 0.6; this.floor.material.uniforms.uAwake.value = 0.32 + this.pop * 0.5;
    if ((this.nextBolt -= dt) < 0) { this.nextBolt = 7 + Math.random() * 11; this.strikeSky(); }
    if (this.bolt > 0) { this.bolt = Math.max(0, this.bolt - dt * 3.2); const f = this.bolt * (Math.sin(this.bolt * 34) > -0.2 ? 1 : 0.25); skyUniforms.uBolt.value.z = f * 0.6; this.boltM.uniforms.uA.value = f; } this.boltMesh.visible = this.bolt > 0; this.marks?.flush();
  }
}
