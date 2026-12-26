// Shapes that the simple kit in ../build.js lacks: bent tubes, lofted forms, chains, crystals, columns.
const sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
// points on a smooth curve through the given points
export const curve = (P, n) => { const o = [], m = P.length - 1; for (let i = 0; i <= n; i++) { const t = i / n * m, k = Math.min(m - 1, Math.floor(t)), f = t - k, q = [P[Math.max(0, k - 1)], P[k], P[k + 1], P[Math.min(m, k + 2)]]; o.push(P[0].map((_, j) => 0.5 * (2 * q[1][j] + (q[2][j] - q[0][j]) * f + (2 * q[0][j] - 5 * q[1][j] + 4 * q[2][j] - q[3][j]) * f * f + (3 * q[1][j] - q[0][j] - 3 * q[2][j] + q[3][j]) * f * f * f))); } return o; };
// a tube along points; R(t) gives the radius, wide squeezes it sideways, dark the shade at its start
export function tube(b, pts, R, mat, { seg = 7, up = [0, 1, 0], flat = 1, open = () => 1, twist = 0 } = {}) {
  let side = null;                                         // carried along the curve, so the tube never twists or pinches
  const rings = pts.map((p, i) => { const d = unit(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)])); let x = side ? sub(side, d.map(v => v * dot(side, d))) : cross(up, d); if (Math.hypot(...x) < 0.05) x = cross([1, 0, 0.1], d); x = side = unit(x); const y = cross(d, x), r = typeof R === 'function' ? R(i / (pts.length - 1)) : R; return Array.from({ length: seg }, (_, k) => { const a = k / seg * 2 * Math.PI + twist * i, c = Math.cos(a) * r, s = Math.sin(a) * r * flat; return p.map((v, j) => v + x[j] * c + y[j] * s); }); });
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < seg; k++) { const n = (k + 1) % seg, o0 = open(i / (pts.length - 1)), o1 = open((i + 1) / (pts.length - 1)); b.face([rings[i][k], rings[i][n], rings[i + 1][n], rings[i + 1][k]], mat, [o0, o0, o1, o1]); }
  return b;
}
// a form given by cross-sections: each [z, half width, top, bottom, squareness]
export function loft(b, S, mat, seg = 12) {
  const ring = ([z, w, t, l, q = 1]) => Array.from({ length: seg }, (_, i) => { const a = i / seg * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), f = v => Math.sign(v) * Math.pow(Math.abs(v), q); return [f(c) * w, (t + l) / 2 + f(s) * (t - l) / 2, z]; }), R = S.map(ring);
  for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < seg; k++) { const n = (k + 1) % seg; b.face([R[i][k], R[i][n], R[i + 1][n], R[i + 1][k]], mat, k > seg / 2 ? 0.72 : 1); } b.face(R[0].slice().reverse(), mat); b.face(R.at(-1), mat); return b;
}
export function chain(b, A, B, sag, size, mat) {
  const n = Math.max(4, Math.round(Math.hypot(...sub(B, A)) / (size * 1.45))), P = i => { const t = i / n; return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - sag * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t]; };
  for (let i = 0; i < n; i++) { const p = P(i + 0.5), d = unit(sub(P(i + 1), P(i))); let x = unit(cross([0, 1, 0], d)); if (i % 2) x = cross(d, x); const loop = []; for (let k = 0; k <= 10; k++) { const a = k / 10 * 2 * Math.PI, u = Math.cos(a) * size, v = Math.sin(a) * size * 0.55; loop.push(p.map((c, j) => c + d[j] * u + x[j] * v)); } tube(b, loop, size * 0.17, mat, { seg: 5 }); }
}
// a six-sided crystal: foot, direction, length, thickness
export function crystal(b, p, d, l, w, mat, tip = mat, seg = 6) { d = unit(d); let x = unit(cross([0.1, 0.2, 1], d)); const y = cross(d, x), R = (h, r) => Array.from({ length: seg }, (_, i) => { const a = i / seg * 2 * Math.PI, k = i % 2 ? 1 : 0.82; return p.map((v, j) => v + d[j] * h + (x[j] * Math.cos(a) + y[j] * Math.sin(a)) * r * k); }), A = R(0, w * 1.05), B = R(l * 0.66, w * 0.80), T = p.map((v, j) => v + d[j] * l + x[j] * w * 0.2); for (let i = 0; i < seg; i++) { const n = (i + 1) % seg; b.face([A[i], A[n], B[n], B[i]], i % 3 ? mat : tip, [0.7, 0.7, 1, 1]); b.face([B[i], B[n], T], tip); } }
export const prism = (b, [x, y, z], r, h, mat, top = mat, turn = 0, seg = 6) => { const P = (i, k, s = 1) => { const a = i / seg * 2 * Math.PI + turn; return [x + Math.cos(a) * r * s, k, z + Math.sin(a) * r * s]; }, c = Math.min(0.08, r * 0.15); for (let i = 0; i < seg; i++) { b.face([P(i, y - h), P(i, y - c), P(i + 1, y - c), P(i + 1, y - h)], mat, [0.7, 1, 1, 0.7]); b.face([P(i, y - c), P(i, y, 1 - c / r), P(i + 1, y, 1 - c / r), P(i + 1, y - c)], top); } b.face(Array.from({ length: seg }, (_, i) => P(-i, y, 1 - c / r)), top); };
