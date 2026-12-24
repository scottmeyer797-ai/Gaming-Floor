// Tiny solid-modelling kit: every shape is a function (x,y,z) -> distance to its surface.
// Shapes blend like clay, which is how the fighters' bodies are sculpted in code.
const { sqrt, abs, max, min, cos, sin } = Math;
export const sphere = (c, r) => (x, y, z) => { const a = x - c[0], b = y - c[1], d = z - c[2]; return sqrt(a * a + b * b + d * d) - r; };
export const ell = (c, r) => (x, y, z) => {
  const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2];
  const k0 = sqrt(a * a + b * b + d * d); if (k0 < 1e-6) return -min(r[0], r[1], r[2]);
  const e = a / r[0], f = b / r[1], g = d / r[2]; return k0 * (k0 - 1) / sqrt(e * e + f * f + g * g);
};
export const cone = (a, b, r1, r2) => {             // capsule whose two ends have different radii
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2], yy = px * bx + py * by + pz * bz, zz = yy - l2;
    const qx = px * l2 - bx * yy, qy = py * l2 - by * yy, qz = pz * l2 - bz * yy;
    const x2 = qx * qx + qy * qy + qz * qz, y2 = yy * yy * l2, z2 = zz * zz * l2, k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zz) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(yy) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
    return (sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
  };
};
export const rotM = (ax, ay, az) => {                // rotation order Y * X * Z
  const cx = cos(ax), sx = sin(ax), cy = cos(ay), sy = sin(ay), cz = cos(az), sz = sin(az);
  return [cy * cz + sy * sx * sz, sz * cx, -sy * cz + cy * sx * sz, -cy * sz + sy * sx * cz, cz * cx, sy * sz + cy * sx * cz, sy * cx, -sx, cy * cx];
};                                                   // columns: x axis, y axis, z axis
export const at = (f, c, rot) => {                   // move (and turn) a shape modelled around the origin
  if (!rot) return (x, y, z) => f(x - c[0], y - c[1], z - c[2]);
  const m = rotM(...rot);
  return (x, y, z) => { const a = x - c[0], b = y - c[1], d = z - c[2]; return f(a * m[0] + b * m[1] + d * m[2], a * m[3] + b * m[4] + d * m[5], a * m[6] + b * m[7] + d * m[8]); };
};
export const box = (h, r = 0) => (x, y, z) => {
  const a = abs(x) - h[0] + r, b = abs(y) - h[1] + r, d = abs(z) - h[2] + r, u = max(a, 0), v = max(b, 0), w = max(d, 0);
  return sqrt(u * u + v * v + w * w) + min(max(a, b, d), 0) - r;
};
export const cyl = (rad, h, r = 0) => (x, y, z) => {  // upright cylinder, half height h
  const a = sqrt(x * x + z * z) - rad + r, b = abs(y) - h + r, u = max(a, 0), v = max(b, 0);
  return sqrt(u * u + v * v) + min(max(a, b), 0) - r;
};
export const torus = (R, r, sx = 1, sz = 1) => (x, y, z) => { const q = sqrt(x * x / (sx * sx) + z * z / (sz * sz)) - R; return sqrt(q * q + y * y) - r; };
export const plane = (n, d) => (x, y, z) => x * n[0] + y * n[1] + z * n[2] - d;
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
export const U = (...f) => (x, y, z) => { let d = 1e9; for (let i = 0; i < f.length; i++) { const v = f[i](x, y, z); if (v < d) d = v; } return d; };
export const S = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = smin(d, f[i](x, y, z), k); return d; };
export const I = (...f) => (x, y, z) => { let d = -1e9; for (let i = 0; i < f.length; i++) { const v = f[i](x, y, z); if (v > d) d = v; } return d; };
export const SI = (k, a, b) => (x, y, z) => -smin(-a(x, y, z), -b(x, y, z), k);
export const cut = (a, b, k) => k ? (x, y, z) => -smin(-a(x, y, z), b(x, y, z), k) : (x, y, z) => max(a(x, y, z), -b(x, y, z));
export const grow = (f, r) => (x, y, z) => f(x, y, z) - r;
export const mirror = f => (x, y, z) => f(abs(x), y, z);
export const flip = f => (x, y, z) => f(-x, y, z);
export const bump = (f, g) => (x, y, z) => f(x, y, z) + g(x, y, z);
export const stretch = (f, s) => (x, y, z) => f(x / s[0], y / s[1], z / s[2]) * min(s[0], s[1], s[2]);
export const add = (a, b, t = 1) => [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t];
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const len = a => sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
export const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const mx = p => [-p[0], p[1], p[2]];
