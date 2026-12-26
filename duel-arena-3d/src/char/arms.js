// The other weapons: bow and arrow, knife, staff and shield. Built the same way as the swords in weapons.js.
// Origin = middle of the hand that holds it, +Y = up along the weapon, +Z = the edge, the side towards the target, or the face of the shield.
import * as THREE from 'three';
import { toonMaterial, lineMaterial, paletteTexture, figureUniforms } from '../engine/toon.js';
import { Builder, LOOKS, M } from './weapons.js';
const { sin, abs, max, min, pow, sign, PI } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const NOCK = -0.150, TOP = 0.655;                              // where the string rests, and how long the limbs are
const limbZ = u => -0.012 - 0.215 * pow(u, 1.45) + 0.42 * pow(max(0, u - 0.66), 1.5);
const MAKE = {
  bow(b) {
    for (const s of [1, -1]) {
      const pts = []; for (let i = 0; i <= 12; i++) { const u = i / 12; pts.push([s * (0.055 + (TOP - 0.055) * u), limbZ(u), 0.024 * (1 - 0.55 * u), 0.0175 * (1 - 0.5 * u)]); } b.tube(s > 0 ? pts : pts.reverse(), 6, M.dark);
      b.lathe([[s * 0.060, 0.014, 0.018, -0.014], [s * 0.095, 0.022, 0.020, -0.022], [s * 0.135, 0.012, 0.012, -0.036]].sort((p, q) => p[0] - q[0]), 8, M.gold); b.lathe([[s * TOP - 0.012, 0.012, 0.012, limbZ(1)], [s * TOP + 0.012, 0.012, 0.012, limbZ(1)]], 6, M.gold);
    }
    b.lathe([[-0.062, 0.0145, 0.019, -0.012], [0, 0.0165, 0.021, -0.006], [0.062, 0.0145, 0.019, -0.012]], 8, M.grip, false);
  },
  arrow(b) { b.lathe([[0, 0.0065, 0.0065], [0.70, 0.0065, 0.0065]], 5, M.grip); b.lathe([[0.690, 0.007, 0.004], [0.705, 0.024, 0.007], [0.785, 0.0012, 0.001]], 6, M.edge); for (let i = 0; i < 3; i++) { const a = i / 3 * 2 * PI, x = Math.cos(a), z = sin(a); b.quad([x * 0.004, 0.022, z * 0.004], [x * 0.004, 0.155, z * 0.004], [x * 0.030, 0.118, z * 0.030], [x * 0.034, 0.006, z * 0.034], M.gem); } },
  knife(b) {
    b.blade(0.048, 0.335, 0.034, 0.009, { tip: 0.30, taper: 0.12, curve: -0.035, single: true, bevel: 0.42, sharp: 0.8 }); b.box([0, 0.047, 0.004], [0.011, 0.007, 0.030], M.gold);
    b.lathe([[-0.062, 0.0115, 0.0145, 0.004], [0, 0.0125, 0.0155], [0.044, 0.0115, 0.014]], 8, M.grip, false); b.lathe([[-0.082, 0.010, 0.010, 0.006], [-0.070, 0.017, 0.019, 0.005], [-0.058, 0.012, 0.015, 0.004]], 8, M.gold);
  },
  staff(b) {
    b.lathe([[-0.97, 0.009, 0.009], [-0.92, 0.016, 0.016], [-0.5, 0.0145, 0.0145], [0, 0.0155, 0.0155], [0.42, 0.017, 0.017], [0.50, 0.024, 0.024]], 8, M.dark, false); b.lathe([[-0.985, 0.004, 0.004], [-0.955, 0.020, 0.020], [-0.915, 0.018, 0.018]], 8, M.gold); b.lathe([[-0.085, 0.0185, 0.0185], [0.085, 0.0185, 0.0185]], 8, M.grip, false);
    for (const y of [-0.10, 0.10, 0.44]) b.lathe([[y - 0.010, 0.022, 0.022], [y + 0.010, 0.022, 0.022]], 8, M.gold);
    for (const s of [1, -1]) { const pts = []; for (let i = 0; i <= 11; i++) { const a = -0.42 * PI + i / 11 * 0.86 * PI; pts.push([0.615 + 0.115 * sin(a) * 1.05, s * 0.115 * Math.cos(a), 0.017 * (1 - i / 14), 0.017 * (1 - i / 14)]); } b.tube(pts, 6, M.gold); }
    b.lathe([[0.545, 0.004, 0.004], [0.612, 0.044, 0.044], [0.690, 0.004, 0.004]], 6, M.gem);
  },
  shield(b) {                                                  // a pointed shield, curved round the arm
    const W = 0.255, H = 0.40, N = 14, edge = v => v > 0.1 ? W * pow(1 - pow(max(0, v - 0.80) / 0.20, 3) * 0.10, 1) : W * pow(max(0, 1 - pow((0.1 - v) / 1.12, 1.9)), 0.72), face = (x, y) => 0.070 - 1.25 * x * x - 0.16 * y * y, pt = (u, j) => { const v = 1 - 2 * j / N, y = v * H - (v < 0 ? 0.05 * v * v : 0) - 0.02, x = u * edge(v); return [x, y + (v > 0.9 ? 0.03 * (1 - u * u) : 0), face(x, y)]; }, back = p => [p[0], p[1], p[2] - 0.016], U = [-1, -0.84, -0.42, 0, 0.42, 0.84, 1];
    for (let j = 0; j < N; j++) for (let i = 0; i < 6; i++) { const A = pt(U[i], j), B = pt(U[i], j + 1), C = pt(U[i + 1], j + 1), D = pt(U[i + 1], j), rim = i === 0 || i === 5 || j === 0 || j >= N - 1; b.quad(A, B, C, D, rim ? M.gold : i === 2 || i === 3 ? M.steel : M.dark); b.quad(back(D), back(C), back(B), back(A), M.grip); if (i === 0) b.quad(back(A), back(B), B, A, M.gold); if (i === 5) b.quad(D, C, back(C), back(D), M.gold); }
    const s = b.p.length / 3; b.lathe([[-0.012, 0.074, 0.074], [0.006, 0.070, 0.070], [0.022, 0.046, 0.046], [0.040, 0.008, 0.008]], 10, M.gem); for (let i = s; i < b.p.length / 3; i++) { for (const a of [b.p, b.n]) { const y = a[i * 3 + 1], z = a[i * 3 + 2]; a[i * 3 + 1] = -z; a[i * 3 + 2] = y; } b.p[i * 3 + 1] += 0.06; b.p[i * 3 + 2] += 0.070; }   // the boss
    b.lathe([[-0.055, 0.011, 0.011], [0.055, 0.011, 0.011]], 6, M.grip); for (const y of [-0.055, 0.055]) b.box([0, y, 0.025], [0.010, 0.010, 0.030], M.dark);
  },
  quiver(b) { b.lathe([[-0.24, 0.034, 0.030], [-0.22, 0.044, 0.040], [0.20, 0.056, 0.050]], 10, M.grip); b.lathe([[0.17, 0.060, 0.054], [0.205, 0.062, 0.056]], 10, M.gold); b.lathe([[-0.17, 0.050, 0.046], [-0.14, 0.051, 0.047]], 10, M.gold); for (const [x, z, y] of [[0.02, 0.01, 0.30], [-0.022, 0.014, 0.33], [0, -0.022, 0.31], [0.026, -0.016, 0.34], [-0.024, -0.012, 0.28]]) { b.lathe([[0.18, 0.004, 0.004, z, x], [y, 0.004, 0.004, z, x]], 4, M.dark); for (let i = 0; i < 3; i++) { const a = i / 3 * 6.28 + x * 90, c = Math.cos(a) * 0.022, d = sin(a) * 0.022; b.quad([x, y - 0.10, z], [x, y - 0.005, z], [x + c, y, z + d], [x + c, y - 0.075, z + d], M.gem); } } },
};
const WOOD = { ren: ['#8a5a34', '#4a2a22'], sylwen: ['#efe3c6', '#a8896a'], borin: ['#6d5a52', '#3a2c30'], garrok: ['#7a5a3a', '#3c2a22'] }, LEN = { knife: 0.335, staff: 0.69, arrow: 0.785, bow: TOP, shield: 0.4, quiver: 0.3 };
const cache = {};
export class Prop {
  constructor(id, look) {
    const c = LOOKS[look] || LOOKS.ren, w = WOOD[look] || WOOD.ren, wooden = id === 'bow' || id === 'staff', one = () => { const b = new Builder(); MAKE[id](b); return b.done(); }, [G, H] = id === 'bow' ? one() : cache[id] ||= one();
    const pal = ['steel', 'dark', 'gold', 'grip', 'gem', 'edge'].map(k => { const q = k === 'dark' && wooden ? w : k === 'dark' && id === 'shield' ? c.grip : k === 'grip' && id === 'arrow' ? ['#e8d2a8', '#9a7550'] : k === 'grip' && id === 'quiver' ? w : c[k], metal = k === 'steel' || k === 'gold' || k === 'edge' || (k === 'dark' && id === 'knife'); return { c: q[0], s: q[1], kind: metal ? 'metal' : '', gloss: metal ? 1 : 0.15, rim: 0.7, glow: id === 'staff' && k === 'gem' ? q[0] : undefined }; });
    this.id = id; this.length = LEN[id]; this.u = figureUniforms(paletteTexture(pal)); this.group = new THREE.Group(); const a = new THREE.Mesh(G, toonMaterial(this.u, { side: THREE.DoubleSide })), l = new THREE.Mesh(H, lineMaterial(this.u, id === 'arrow' ? 1.3 : 1.9)); a.frustumCulled = l.frustumCulled = false; a.layers.enable(1); this.group.add(a, l); this.mats = [a.material, l.material];
    if (id === 'bow') this.stringUp(G, H);
  }
  // the bow bends: every point of the limbs moves back and in as the string is drawn, and the string runs from tip to fingers to tip
  stringUp(G, H) {
    H.setAttribute('position', G.attributes.position); this.at = G.attributes.position; this.rest = this.at.array.slice(); this.own = [G, H]; this.string = new THREE.Group(); const m = [toonMaterial(this.u), 0]; this.halves = [1, -1].map(() => { const g = new THREE.CylinderGeometry(0.0042, 0.0042, 1, 4, 1); g.setAttribute('aMat', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(M.edge), 1)); const info = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < info.length; i += 3) info[i] = 1; g.setAttribute('aInfo', new THREE.BufferAttribute(info, 3)); const h = new THREE.Mesh(g, m[0]); h.frustumCulled = false; this.string.add(h); return h; }); this.group.add(this.string); this.mats.push(m[0]); this.hum = 0; this.humT = 9; this.nock = V(0, 0.02, NOCK); this.draw(this.nock);
  }
  // p: where the fingers hold the string, in the bow's own space; null = let go
  pull(p, dt) { if (p) { this.nock.copy(p); this.nock.z = min(this.nock.z, NOCK); this.humT = 0; this.hum = NOCK - this.nock.z; } else { this.humT += dt; const w = this.hum * 0.20 * Math.exp(-this.humT * 13) * Math.cos(this.humT * 105); this.nock.set(0, 0.02, NOCK + (this.humT > 0.6 ? 0 : w)); } this.draw(this.nock); }
  draw(n) {
    const d = max(0, NOCK - n.z), A = this.at.array, R = this.rest; if (abs(d - (this.was ?? -1)) > 1e-4) { this.was = d; for (let i = 0; i < R.length; i += 3) { const k = pow(clamp((abs(R[i + 1]) - 0.09) / 0.56, 0, 1.05), 1.5); A[i + 1] = R[i + 1] - sign(R[i + 1]) * d * 0.17 * k; A[i + 2] = R[i + 2] - d * 0.24 * k; } this.at.needsUpdate = true; }
    [1, -1].forEach((s, i) => { const h = this.halves[i], tip = V(0, s * (TOP - d * 0.17), limbZ(1) - d * 0.24), v = V().subVectors(tip, n), l = v.length(); h.position.copy(n).addScaledVector(v, 0.5); h.scale.set(1, l, 1); h.quaternion.setFromUnitVectors(V(0, 1, 0), v.divideScalar(l)); });
  }
  place(q, pos, k = 1) { this.group.position.copy(pos); this.group.quaternion.copy(q); this.group.scale.setScalar(k); }
  ends(a, b, low = 0.3) { const g = this.group; a.set(0, this.length * low, 0).multiplyScalar(g.scale.x).applyQuaternion(g.quaternion).add(g.position); b.set(0, this.length, 0).multiplyScalar(g.scale.x).applyQuaternion(g.quaternion).add(g.position); }
  dispose() { this.group.removeFromParent(); this.u.uPal.value.dispose(); for (const m of this.mats) m.dispose(); if (this.own) for (const g of this.own) g.dispose(); }
}
