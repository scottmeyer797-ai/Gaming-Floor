// Swords, built point by point. Origin = middle of the right hand, +Y = towards the tip, +Z = cutting edge.
import * as THREE from 'three';
import { toonMaterial, lineMaterial, paletteTexture, figureUniforms } from '../engine/toon.js';
export const M = { steel: 0, dark: 1, gold: 2, grip: 3, gem: 4, edge: 5 };
export class Builder {
  constructor() { this.p = []; this.n = []; this.m = []; this.i = []; }
  quad(a, b, c, d, mat, nor) {
    const u = [0, 1, 2].map(k => b[k] - a[k]), v = [0, 1, 2].map(k => d[k] - a[k]); let n = nor || [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map(x => x / l);
    const s = this.p.length / 3; for (const q of [a, b, c, d]) { this.p.push(...q); this.n.push(...n); this.m.push(mat); } this.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  // stacked rings: list of [y, radiusX, radiusZ, offsetZ, offsetX]
  lathe(rings, k, mat, cap = true) {
    const pt = (r, a) => [Math.cos(a) * r[1] + (r[4] || 0), r[0], Math.sin(a) * r[2] + (r[3] || 0)], s = this.p.length / 3;
    rings.forEach((r, j) => { for (let q = 0; q < k; q++) { const a = q / k * 2 * Math.PI, p = pt(r, a), up = rings[Math.min(j + 1, rings.length - 1)], dn = rings[Math.max(j - 1, 0)], sl = (dn[1] - up[1]) / Math.max(1e-4, up[0] - dn[0]); const n = new THREE.Vector3(Math.cos(a) / (r[1] || 1e-3), 0, Math.sin(a) / (r[2] || 1e-3)).normalize(); n.y = sl; n.normalize(); this.p.push(...p); this.n.push(n.x, n.y, n.z); this.m.push(mat); } });
    for (let j = 0; j < rings.length - 1; j++) for (let q = 0; q < k; q++) { const a = s + j * k + q, b = s + j * k + (q + 1) % k; this.i.push(a, a + k, b, b, a + k, b + k); }
    if (cap) for (const [j, f] of [[0, 1], [rings.length - 1, -1]]) { const c = this.p.length / 3; this.p.push(rings[j][4] || 0, rings[j][0], rings[j][3] || 0); this.n.push(0, -f, 0); this.m.push(mat); for (let q = 0; q < k; q++) { const a = s + j * k + q, b = s + j * k + (q + 1) % k; f > 0 ? this.i.push(c, a, b) : this.i.push(c, b, a); } }
  }
  // blade: two faces with a raised ridge and a bright bevel along the edges
  blade(y0, y1, w, th, o = {}) {
    const N = 14, at = t => { const y = y0 + (y1 - y0) * t, tip = o.tip || 0.12, k = t > 1 - tip ? Math.pow((1 - t) / tip, o.sharp || 0.8) : 1, z = (o.curve || 0) * t * t, W = w * (1 - (o.taper || 0.2) * t); return { y, zf: z + W * 0.5 * (o.single ? k * 2 - 1 + (1 - k) * 0 : k), zb: z - W * 0.5 * (o.single ? 1 : k), th: th * (1 - 0.45 * t) * Math.max(0.12, k), z }; };
    for (let j = 0; j < N; j++) {
      const A = at(j / N), B = at((j + 1) / N), bev = o.bevel || 0.26;
      for (const s of [1, -1]) {
        const mid = q => q.z, L = (q, k) => k > 0 ? q.zf - (q.zf - mid(q)) * bev : q.zb + (mid(q) - q.zb) * bev;
        const f = (a, b, c, d, m) => s > 0 ? this.quad(a, b, c, d, m) : this.quad(d, c, b, a, m), x = q => s * q.th * 0.5;
        f([x(A), A.y, L(A, -1)], [x(B), B.y, L(B, -1)], [x(B), B.y, L(B, 1)], [x(A), A.y, L(A, 1)], M.dark);
        f([x(A), A.y, L(A, 1)], [x(B), B.y, L(B, 1)], [0, B.y, B.zf], [0, A.y, A.zf], M.edge);
        if (o.single) f([0, A.y, A.zb], [0, B.y, B.zb], [x(B), B.y, L(B, -1)], [x(A), A.y, L(A, -1)], M.dark); else f([0, A.y, A.zb], [0, B.y, B.zb], [x(B), B.y, L(B, -1)], [x(A), A.y, L(A, -1)], M.edge);
      }
    }
  }
  // a bent bar in the y-z plane: list of [y, z, half width in x, half thickness]
  tube(pts, k, mat) {
    const s = this.p.length / 3; pts.forEach((p, j) => { const a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ty = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l; for (let q = 0; q < k; q++) { const g = q / k * 2 * Math.PI + Math.PI / 4, c = Math.cos(g), n = Math.sin(g); this.p.push(c * p[2], p[0] - tz * n * p[3], p[1] + ty * n * p[3]); this.n.push(c, -tz * n, ty * n); this.m.push(mat); } });
    for (let j = 0; j < pts.length - 1; j++) for (let q = 0; q < k; q++) { const a = s + j * k + q, b = s + j * k + (q + 1) % k; this.i.push(a, a + k, b, b, a + k, b + k); }
  }
  box(c, h, mat, sh = 0) { const [x, y, z] = c, [a, b, d] = h, P = (i, j, k) => [x + i * a, y + j * b + sh * Math.abs(k), z + k * d]; this.quad(P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), P(1, -1, 1), mat); this.quad(P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), P(-1, -1, -1), mat); this.quad(P(-1, 1, -1), P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), mat); this.quad(P(-1, -1, 1), P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), mat); this.quad(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), mat); this.quad(P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), mat); }
  done() {
    const G = new THREE.BufferGeometry(), n = this.p.length / 3, info = new Float32Array(n * 3); for (let i = 0; i < n; i++) info[i * 3] = 1;
    G.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); G.setAttribute('aMat', new THREE.Float32BufferAttribute(this.m, 1)); G.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 3)); G.setIndex(this.i);
    // outline hull: same shape with normals averaged where corners meet, so the ink line has no gaps
    const sum = new Map(), key = i => [0, 1, 2].map(k => Math.round(this.p[i * 3 + k] * 2e4)).join(); for (let i = 0; i < n; i++) { const k = key(i), s = sum.get(k) || [0, 0, 0]; for (let c = 0; c < 3; c++) s[c] += this.n[i * 3 + c]; sum.set(k, s); }
    const H = G.clone(), hn = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const s = sum.get(key(i)), l = Math.hypot(...s) || 1; for (let c = 0; c < 3; c++) hn[i * 3 + c] = s[c] / l; } H.setAttribute('normal', new THREE.BufferAttribute(hn, 3));
    return [G, H];
  }
}
const SHAPES = {
  long(L) {
    const b = new Builder(); b.blade(0.075, L, 0.054, 0.013, { tip: 0.14, taper: 0.28 });
    b.box([0, 0.062, 0], [0.013, 0.013, 0.045], M.gold); for (const s of [1, -1]) b.lathe([[0.050, 0.004, 0.004, s * 0.098], [0.062, 0.013, 0.015, s * 0.098], [0.090, 0.011, 0.012, s * 0.108], [0.106, 0.002, 0.002, s * 0.114]], 6, M.gold); for (const s of [1, -1]) b.box([0, 0.064, s * 0.070], [0.010, 0.010, 0.032], M.gold);
    b.lathe([[0.046, 0.011, 0.017, 0], [0.062, 0.017, 0.022, 0], [0.080, 0.010, 0.014, 0]], 8, M.gem); b.lathe([[-0.160, 0.0135, 0.016], [-0.05, 0.0125, 0.0145], [0.052, 0.0135, 0.016]], 8, M.grip, false);
    for (const y of [-0.130, -0.052, 0.040]) b.lathe([[y - 0.006, 0.0155, 0.018], [y + 0.006, 0.0155, 0.018]], 8, M.gold); b.lathe([[-0.202, 0.008, 0.009], [-0.190, 0.020, 0.022], [-0.172, 0.021, 0.023], [-0.158, 0.011, 0.012]], 8, M.gold); return b;
  },
  thin(L) {
    const b = new Builder(); b.blade(0.066, L, 0.032, 0.009, { tip: 0.10, taper: 0.22, curve: -0.075, single: true, bevel: 0.42, sharp: 0.9 });
    b.lathe([[0.050, 0.030, 0.036], [0.056, 0.036, 0.042], [0.062, 0.030, 0.036]], 10, M.gold); b.lathe([[-0.140, 0.012, 0.0145, 0.010], [-0.03, 0.0115, 0.0135, 0], [0.052, 0.0125, 0.015, 0]], 8, M.grip, false); b.lathe([[0.062, 0.010, 0.017], [0.082, 0.009, 0.016]], 8, M.gold);
    b.lathe([[-0.162, 0.006, 0.007, 0.013], [-0.152, 0.015, 0.017, 0.012], [-0.136, 0.013, 0.016, 0.010]], 8, M.gold); for (const y of [-0.095, -0.045, 0.005]) b.lathe([[y - 0.0035, 0.0135, 0.016, y < -0.03 ? 0.004 : 0], [y + 0.0035, 0.0135, 0.016, y < -0.03 ? 0.004 : 0]], 8, M.gem); return b;
  },
  great(L) {
    const b = new Builder(); b.blade(0.10, L, 0.155, 0.024, { tip: 0.17, taper: 0.06, bevel: 0.30, sharp: 0.62 });
    b.box([0, 0.082, 0], [0.022, 0.020, 0.088], M.gold); for (const s of [1, -1]) { b.box([0, 0.082, s * 0.118], [0.017, 0.026, 0.032], M.dark); b.lathe([[0.070, 0.004, 0.004, s * 0.162], [0.084, 0.014, 0.018, s * 0.158], [0.120, 0.003, 0.003, s * 0.176]], 6, M.gold); }
    b.lathe([[0.058, 0.014, 0.022], [0.082, 0.026, 0.030], [0.108, 0.013, 0.020]], 8, M.gem); b.lathe([[-0.200, 0.016, 0.019], [-0.06, 0.0145, 0.017], [0.066, 0.016, 0.019]], 8, M.grip, false); for (const y of [-0.165, -0.055, 0.055]) b.lathe([[y - 0.008, 0.0185, 0.0215], [y + 0.008, 0.0185, 0.0215]], 8, M.dark);
    b.lathe([[-0.258, 0.007, 0.008], [-0.240, 0.026, 0.029], [-0.214, 0.026, 0.029], [-0.196, 0.013, 0.015]], 8, M.gold); return b;
  },
};
export const LOOKS = {
  ren:     { steel: ['#dfe8f5', '#8b98b8'], dark: ['#b9c6dc', '#66739a'], edge: ['#f6fbff', '#a3b2d2'], gold: ['#f0c668', '#a9713a'], grip: ['#2b3a78', '#171c47'], gem: ['#e2363f', '#7c1535'] },
  sylwen:  { steel: ['#eafff6', '#8fb9b4'], dark: ['#c9ece2', '#6f9ea3'], edge: ['#ffffff', '#a9d6d0'], gold: ['#f7e3a1', '#b18a4e'], grip: ['#f4f1ea', '#a79dbb'], gem: ['#2fbf8f', '#146a62'] },
  borin:   { steel: ['#e8ddd0', '#8f7f86'], dark: ['#b9a99a', '#6a5a66'], edge: ['#fff6e6', '#b6a5a0'], gold: ['#d98b3f', '#8a4a2e'], grip: ['#5b3522', '#2f1a22'], gem: ['#38a6d8', '#1b5688'] },
  garrok:  { steel: ['#aab0b6', '#565a6c'], dark: ['#6d7280', '#3a3c4e'], edge: ['#dfe6ea', '#858ca2'], gold: ['#8d6a45', '#4b3130'], grip: ['#4a2f22', '#271620'], gem: ['#c8d23a', '#6d7a1e'] },
  alden:   { steel: ['#d6dbe0', '#7f889c'], dark: ['#a9b0ba', '#5c6580'], edge: ['#f2f5f8', '#99a3b8'], gold: ['#b9a27a', '#6f5a4a'], grip: ['#6b4a30', '#38222a'], gem: ['#4f7d5b', '#24453f'] },
  herald:  { steel: ['#4a3a55', '#241a33'], dark: ['#2d2238', '#150e20'], edge: ['#ff5a4f', '#c0202f'], gold: ['#7d2a38', '#3c1024'], grip: ['#1f1826', '#0f0a16'], gem: ['#ff4a3a', '#ff2a2a'] },
};
SHAPES.arm = SHAPES.long;                                   // the one-handed sword that goes with the shield
const cache = {}, shades = {};
function shade(L, curve) { const y0 = 0.05, G = new THREE.CylinderGeometry(0.021, 0.027, L - y0, 6, 5).translate(0, (L + y0) / 2, 0), p = G.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + curve * ((p.getY(i) - y0) / (L - y0)) ** 2); return G; }
export class Sword {
  constructor(weapon, id, look) {
    const c = LOOKS[look] || LOOKS.ren, glow = look === 'herald';
    const [G, H] = cache[id] ||= SHAPES[id](weapon.blade).done(), pal = ['steel', 'dark', 'gold', 'grip', 'gem', 'edge'].map(k => ({ c: c[k][0], s: c[k][1], kind: k === 'grip' || k === 'gem' ? '' : 'metal', gloss: k === 'grip' ? 0.1 : 1, rim: 0.7, glow: glow && (k === 'edge' || k === 'gem') ? '#c81e28' : undefined }));
    this.u = figureUniforms(paletteTexture(pal)); this.group = new THREE.Group(); this.length = weapon.blade; this.id = id;
    const a = new THREE.Mesh(G, toonMaterial(this.u, { side: THREE.DoubleSide })), l = new THREE.Mesh(H, lineMaterial(this.u, 1.9)); a.frustumCulled = l.frustumCulled = false; this.group.add(a, l);
    // the shadow comes from a slightly thicker blade that only the sun sees: a real edge is too thin for the shadow picture and breaks into dots
    a.layers.enable(1); const k = new THREE.Mesh(shades[id] ||= shade(weapon.blade, id === 'thin' ? -0.075 : 0), a.material); k.layers.set(1); k.frustumCulled = false; this.group.add(k);
  }
}
