// Turns a distance-function shape into a triangle mesh ("surface nets"), then thins it out.
import { MeshoptSimplifier } from 'meshoptimizer';
await MeshoptSimplifier.ready;

export function gradient(f, x, y, z, e) {
  const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e);
  const l = Math.sqrt(a * a + b * b + c * c) || 1; return [a / l, b / l, c / l, l / (2 * e)];
}

export function mesh(f, lo, hi, h, opt = {}) {
  const B = 6, n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / h / B) * B), [nx, ny, nz] = n;
  const sx = nx + 1, sy = ny + 1, val = new Float32Array(sx * sy * (nz + 1)).fill(1);
  const id = (i, j, k) => i + sx * (j + sy * k), rad = B * h * 0.8661 * (opt.safety || 1.5);
  const live = [];
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f(lo[0] + (i + B / 2) * h, lo[1] + (j + B / 2) * h, lo[2] + (k + B / 2) * h);
    if (Math.abs(c) > rad) { if (c < 0) for (let c2 = k; c2 <= k + B; c2++) for (let b = j; b <= j + B; b++) for (let a = i; a <= i + B; a++) if (val[id(a, b, c2)] === 1) val[id(a, b, c2)] = -1; continue; }
    live.push(i, j, k);
  }
  const done = new Uint8Array(val.length);
  for (let q = 0; q < live.length; q += 3) for (let k = live[q + 2]; k <= live[q + 2] + B; k++) for (let j = live[q + 1]; j <= live[q + 1] + B; j++) for (let i = live[q]; i <= live[q] + B; i++) {
    const w = id(i, j, k); if (!done[w]) { done[w] = 1; val[w] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h); }
  }
  const cell = new Int32Array(val.length).fill(-1), pos = [], quads = [];
  for (let q = 0; q < live.length; q += 3) for (let k = live[q + 2]; k < live[q + 2] + B; k++) for (let j = live[q + 1]; j < live[q + 1] + B; j++) for (let i = live[q]; i < live[q] + B; i++) {
    let m = 0, cnt = 0, px = 0, py = 0, pz = 0;
    const v = [];
    for (let c = 0; c < 8; c++) { const s = val[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; v.push(s); if (s < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    for (let a = 0; a < 8; a++) for (let ax = 1; ax < 8; ax <<= 1) {
      const b = a | ax; if (b === a || (v[a] < 0) === (v[b] < 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      px += (a & 1) + (ax === 1 ? t : 0); py += (a >> 1 & 1) + (ax === 2 ? t : 0); pz += (a >> 2) + (ax === 4 ? t : 0); cnt++;
    }
    cell[id(i, j, k)] = pos.length / 3;
    let x = lo[0] + (i + px / cnt) * h, y = lo[1] + (j + py / cnt) * h, z = lo[2] + (k + pz / cnt) * h;
    for (let it = 0; it < 3; it++) { const g = gradient(f, x, y, z, h * 0.3), d = Math.max(-h * 0.5, Math.min(h * 0.5, f(x, y, z) / Math.max(g[3], 0.4))); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; }
    pos.push(x, y, z);
  }
  const quad = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (fl) quads.push(a, c, b, a, d, c); else quads.push(a, b, c, a, c, d); };
  for (let q = 0; q < live.length; q += 3) for (let k = live[q + 2]; k < live[q + 2] + B; k++) for (let j = live[q + 1]; j < live[q + 1] + B; j++) for (let i = live[q]; i < live[q] + B; i++) {
    const s = val[id(i, j, k)] < 0;
    if (j && k && (val[id(i + 1, j, k)] < 0) !== s) quad(cell[id(i, j - 1, k - 1)], cell[id(i, j, k - 1)], cell[id(i, j, k)], cell[id(i, j - 1, k)], !s);
    if (i && k && (val[id(i, j + 1, k)] < 0) !== s) quad(cell[id(i - 1, j, k - 1)], cell[id(i - 1, j, k)], cell[id(i, j, k)], cell[id(i, j, k - 1)], !s);
    if (i && j && (val[id(i, j, k + 1)] < 0) !== s) quad(cell[id(i - 1, j - 1, k)], cell[id(i, j - 1, k)], cell[id(i, j, k)], cell[id(i - 1, j, k)], !s);
  }
  let P = new Float32Array(pos), X = new Uint32Array(quads);
  const N = new Float32Array(P.length), nf = opt.normalFrom || f, ne = opt.normalEps || h * 0.5;
  for (let i = 0; i < P.length; i += 3) { const g = gradient(nf, P[i], P[i + 1], P[i + 2], ne); N[i] = g[0]; N[i + 1] = g[1]; N[i + 2] = g[2]; }
  if (opt.tris && X.length / 3 > opt.tris) {
    const [ix] = MeshoptSimplifier.simplifyWithAttributes(X, P, 3, N, 3, [0.35, 0.35, 0.35], null, Math.floor(opt.tris) * 3, opt.error || 0.02, []);
    X = ix;
  }
  const map = new Map(), P2 = [], N2 = [], X2 = new Uint32Array(X.length);
  for (let i = 0; i < X.length; i++) {
    let m = map.get(X[i]);
    if (m === undefined) { m = map.size; map.set(X[i], m); for (let c = 0; c < 3; c++) { P2.push(P[X[i] * 3 + c]); N2.push(N[X[i] * 3 + c]); } }
    X2[i] = m;
  }
  return { pos: P2, nor: N2, idx: Array.from(X2) };
}
