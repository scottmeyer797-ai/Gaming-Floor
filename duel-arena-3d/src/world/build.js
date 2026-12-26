// A small kit for building scenery from code: boxes, turned columns, curved walls, rocks. Everything ends up in one mesh plus its ink outline.
import * as THREE from 'three';
import { toonMaterial, lineMaterial, paletteTexture, figureUniforms } from '../engine/toon.js';
const v = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
export class Build {
  constructor(mats) { this.names = Object.keys(mats); this.pal = Object.values(mats); this.p = []; this.n = []; this.m = []; this.o = []; this.i = []; this.move = null; }
  id(m) { const k = this.names.indexOf(m); if (k < 0) throw new Error('no material ' + m); return k; }
  // draw the following shapes moved and turned: at [x, y, z], turned by yaw, leaning by tilt [x, z]
  place(at, yaw = 0, tilt = [0, 0], fn) { const M = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt[0], yaw, tilt[1], 'YXZ')), new THREE.Vector3(1, 1, 1)), old = this.move; this.move = old ? old.clone().multiply(M) : M; fn(this); this.move = old; return this; }
  vert(q, nn, mat, open = 1) { let P = q, N = nn; if (this.move) { const a = new THREE.Vector3(...q).applyMatrix4(this.move), b = new THREE.Vector3(...nn).transformDirection(this.move); P = [a.x, a.y, a.z]; N = [b.x, b.y, b.z]; } this.p.push(...P); this.n.push(...N); this.m.push(mat); this.o.push(open); return this.p.length / 3 - 1; }
  face(pts, mat, open = 1, nor) { const m = typeof mat === 'string' ? this.id(mat) : mat, n = nor || norm(cross(v(pts[1], pts[0]), v(pts[2], pts[0]))), k = pts.map((q, i) => this.vert(q, n, m, Array.isArray(open) ? open[i] : open)); for (let i = 1; i < k.length - 1; i++) this.i.push(k[0], k[i], k[i + 1]); return this; }
  box([x, y, z], [a, b, c], mat, o = {}) {                    // centre, half sizes; taper shrinks the top; low = how dark the bottom gets
    const t = o.taper ?? 1, lo = o.low ?? 0.72, P = (i, j, k) => [x + i * a * (j > 0 ? t : 1), y + j * b, z + k * c * (j > 0 ? t : 1)], S = (q, op) => this.face(q, mat, op);
    S([P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1)], [lo, lo, 1, 1]); S([P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1)], [lo, lo, 1, 1]); S([P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)], [lo, lo, 1, 1]); S([P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1)], [lo, lo, 1, 1]); S([P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1)], 1); if (o.under) S([P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1)], 0.4); return this;
  }
  lathe([x, y, z], rings, seg, mat, o = {}) {                 // rings: [radius, height, open?]
    const ph = o.phase ?? Math.PI / seg, P = (r, i) => { const a = i / seg * 2 * Math.PI + ph; return [x + Math.cos(a) * r[0], y + r[1], z + Math.sin(a) * r[0]]; };
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < seg; i++) { const A = rings[j], B = rings[j + 1], q = [P(A, i), P(B, i), P(B, i + 1), P(A, i + 1)], oa = A[2] ?? 1, ob = B[2] ?? 1; if (o.smooth) { const s = Math.atan2(A[0] - B[0], B[1] - A[1]), N = k => { const a = (k / seg) * 2 * Math.PI + ph; return [Math.cos(a) * Math.cos(s), Math.sin(s), Math.sin(a) * Math.cos(s)]; }, m = this.id(mat), k = [this.vert(q[0], N(i), m, oa), this.vert(q[1], N(i), m, ob), this.vert(q[2], N(i + 1), m, ob), this.vert(q[3], N(i + 1), m, oa)]; this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]); } else if (A[0] < 1e-4) this.face([q[0], q[1], q[2]], mat, [oa, ob, ob]); else if (B[0] < 1e-4) this.face([q[0], q[1], q[3]], mat, [oa, ob, oa]); else this.face(q, mat, [oa, ob, ob, oa]); }
    return this;
  }
  // a wall profile [[radius, height, open?], ...] swept around the arena. Upright parts face the centre and flat parts face up when the list goes up and outwards
  sweep(prof, a0, a1, seg, mat, o = {}) {
    const P = (q, t, i) => { const a = a0 + (a1 - a0) * t, h = o.cut ? Math.min(q[1], o.cut(a, i)) : q[1]; return [Math.cos(a) * q[0], h, Math.sin(a) * q[0]]; };
    for (let s = 0; s < seg; s++) for (let j = 0; j < prof.length - 1; j++) { const A = prof[j], B = prof[j + 1], q = [P(A, s / seg, j), P(A, (s + 1) / seg, j), P(B, (s + 1) / seg, j + 1), P(B, s / seg, j + 1)]; if (Math.hypot(...v(q[0], q[3])) < 1e-3 && Math.hypot(...v(q[1], q[2])) < 1e-3) continue; this.face(q, A[3] || mat, [A[2] ?? 1, A[2] ?? 1, B[2] ?? 1, B[2] ?? 1]); }
    return this;
  }
  rock([x, y, z], [a, b, c], mat, rnd, o = {}) {              // chipped boulder
    const g = new THREE.IcosahedronGeometry(1, o.detail ?? 1), q = g.attributes.position, key = {}, P = []; for (let i = 0; i < q.count; i++) { const k = [q.getX(i), q.getY(i), q.getZ(i)], id = k.map(t => Math.round(t * 99)).join(), s = key[id] ||= 0.78 + rnd() * 0.38; P.push([x + k[0] * a * s, y + Math.max(-0.55, k[1] * s) * b, z + k[2] * c * s]); }
    for (let i = 0; i < P.length; i += 3) this.face([P[i], P[i + 1], P[i + 2]], mat, [0, 1, 2].map(k => P[i + k][1] < y - b * 0.2 ? 0.7 : 1)); return this;
  }
  spike(at, r, h, mat, o = {}) { const [lx, lz] = o.lean || [0, 0], seg = o.seg || 5, B = [], ph = o.phase || 0; for (let i = 0; i < seg; i++) { const a = ph + i / seg * 2 * Math.PI; B.push([at[0] + Math.cos(a) * r, at[1], at[2] + Math.sin(a) * r]); } const M = B.map(q => [at[0] + (q[0] - at[0]) * 0.52 + lx * 0.35, at[1] + h * 0.45, at[2] + (q[2] - at[2]) * 0.52 + lz * 0.35]), T = [at[0] + lx, at[1] + h, at[2] + lz]; const way = q => h < 0 ? q.reverse() : q; for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; this.face(way([B[i], M[i], M[j], B[j]]), mat, [0.7, 1, 1, 0.7]); this.face(way([M[i], T, M[j]]), mat); } return this; }   // a negative height hangs down
  done(o = {}) {
    const G = new THREE.BufferGeometry(), n = this.p.length / 3, info = new Float32Array(n * 3); for (let i = 0; i < n; i++) info[i * 3] = this.o[i];
    G.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); G.setAttribute('aMat', new THREE.Float32BufferAttribute(this.m, 1)); G.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 3)); G.setIndex(this.i);
    const u = figureUniforms(paletteTexture(this.pal)), g = new THREE.Group(), a = new THREE.Mesh(G, toonMaterial(u, { env: true })); a.layers.enable(1); g.add(a); g.u = u;
    if (o.line !== false) {
      const sum = new Map(), key = i => Math.round(this.p[i * 3] * 500) + ',' + Math.round(this.p[i * 3 + 1] * 500) + ',' + Math.round(this.p[i * 3 + 2] * 500); for (let i = 0; i < n; i++) { const k = key(i), s = sum.get(k) || [0, 0, 0]; for (let c = 0; c < 3; c++) s[c] += this.n[i * 3 + c]; sum.set(k, s); }
      const H = G.clone(), hn = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const s = norm(sum.get(key(i))); hn.set(s, i * 3); } H.setAttribute('normal', new THREE.BufferAttribute(hn, 3)); g.add(new THREE.Mesh(H, lineMaterial(u, o.line ?? 2.2)));
    }
    return g;
  }
}
